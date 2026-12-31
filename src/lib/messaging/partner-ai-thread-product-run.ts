import {
  fetchCustomerCareMessageByIdPg,
  fetchCustomerCareTranscriptLinesFromPg,
} from '@/lib/db/customer-care-pg'
import { fetchPartnerInventoryRowByComparableSkuFromPg } from '@/lib/db/messaging-partner-inventory-pg'
import { lastShopLineAwaitingPhotoPick } from '@/lib/messaging/partner-ai-customer-order-choice'
import {
  closestPhotoAwaitingAnswer,
  textConfirmsClosestPhoto,
  textRejectsClosestPhoto,
  unansweredShapePhoto,
  type ClosestPhotoRef,
} from '@/lib/messaging/partner-ai-shop-photo'
import {
  createPartnerAiRouteDecision,
  type PartnerAiRouteDecision,
  type PartnerAiRouteIntent,
} from '@/lib/messaging/partner-ai-intent-router'
import { customerMessageWantsSimilarCatalogVersusLastConsulted } from '@/lib/messaging/partner-inventory-ai-search'
import { fetchLastConsultedInventoryRowFromConversationPg } from '@/lib/messaging/partner-ai-last-consulted-inventory'
import { deepseekPartnerChat } from '@/lib/messaging/partner-ai-llm'
import { productByWrittenName } from '@/lib/messaging/partner-ai-shop-photo-run'
import {
  applyThreadProductRecheck,
  buildThreadProductRecheckPrompt,
  intentWorthRecheck,
  linesWithSamePhone,
  listedSkuByOrdinal,
  pageProductAnchorsIntent,
  pageSkuFromLandingUrl,
  parseThreadProductRecheck,
  phoneLeadReachedStaff,
  photoSentAfterTalkedProduct,
  recentTalkedSku,
  spacedProductSku,
  threadHasOtherProductHints,
  threadProductPayload,
  type ThreadLine,
  type ThreadProduct,
} from '@/lib/messaging/partner-ai-thread-product'

export async function resolveThreadProduct(input: {
  partnerId: string
  conversationId: string
  messageId: string
  text?: string
  before?: PartnerAiRouteIntent | null
}): Promise<{ product: ThreadProduct | null; prior: ThreadLine[]; closest?: ClosestPhotoRef }> {
  const lines = (await fetchCustomerCareTranscriptLinesFromPg(input.conversationId, 40)) ?? []
  const current = await fetchCustomerCareMessageByIdPg(input.messageId)
  /** Tin này đã đợi đọc xong ảnh gửi trước đó, nên câu trả lời cho ảnh có thể ra sau tin này. */
  const photoReplied = (line: ThreadLine) =>
    line.direction === 'outbound' &&
    (line.raw_payload as { vision_pick_required?: unknown } | null)?.vision_pick_required === true
  const prior = current ? lines.filter((line) => line.created_at < current.created_at || photoReplied(line)) : []
  const saved = textRejectsClosestPhoto(input.text ?? '') ? null : closestPhotoAwaitingAnswer(prior)
  /** Chưa đủ giống mà khách đòi mua: hỏi khách chọn mẫu nào, không tự chốt thay. */
  const closest = saved && (saved.asked || input.before !== 'purchase_or_order') ? saved : null
  const closestRow = closest ? await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, closest.sku) : null
  if (closest && closestRow) return { product: { row: closestRow, from: 'photo' }, prior, closest }
  if (lastShopLineAwaitingPhotoPick(prior) || photoSentAfterTalkedProduct(prior)) return { product: null, prior }
  const talkedSku = recentTalkedSku(prior)
  const talked =
    (talkedSku ? await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, talkedSku) : null) ??
    (await fetchLastConsultedInventoryRowFromConversationPg(input.partnerId, input.conversationId))
  if (talked) return { product: { row: talked, from: 'talk' }, prior }
  const pageSku = threadHasOtherProductHints(prior) ? null : pageSkuFromLandingUrl(current?.landing_source_url)
  const page = pageSku ? await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, pageSku) : null
  return { product: page ? { row: page, from: 'page' } : null, prior }
}

export async function recheckIntentWithThreadProduct(input: {
  before: PartnerAiRouteIntent | null
  product: ThreadProduct
  prior: ThreadLine[]
  text: string
}): Promise<PartnerAiRouteDecision | null> {
  if (!intentWorthRecheck(input.before, input.product.from)) return null
  /** «mẫu khác», «thêm mẫu» đã rõ ý. */
  if (input.before === 'similar_alternatives' && customerMessageWantsSimilarCatalogVersusLastConsulted(input.text)) return null
  if (process.env.PARTNER_AI_WIDGET_INTENT_CLASSIFIER === '0' || !process.env.DEEPSEEK_API_KEY?.trim()) return null
  const { system, user } = buildThreadProductRecheckPrompt(input)
  const res = await deepseekPartnerChat(system, user, { feature: 'messaging-thread-product-intent', userId: null })
  return applyThreadProductRecheck(input.before, res.error || !res.text ? null : parseThreadProductRecheck(res.text))
}

export type ThreadProductTurn = {
  product: ThreadProduct | null
  prior: ThreadLine[]
  /** Quyết định sau khi biết mẫu; null khi giữ quyết định cũ. */
  decision: PartnerAiRouteDecision | null
  /** Ghi vào tin khách để bước trả lời dùng. */
  payload: Record<string, unknown>
}

/** Một lượt khách nhắn: tìm mẫu đang nói, xét lại ý khách nếu cần, và phần ghi vào tin. */
export async function planThreadProductTurn(input: {
  partnerId: string
  conversationId: string
  messageId: string
  text: string
  before: PartnerAiRouteIntent | null
  /** Tin có số điện thoại hoặc nhờ lên đơn: chỉ cần biết mẫu. */
  keepDecision: boolean
}): Promise<ThreadProductTurn> {
  const spaced = input.keepDecision ? null : spacedProductSku(input.text)
  const named = spaced ? await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, spaced) : null
  if (named) {
    return {
      product: { row: named, from: 'page' },
      prior: [],
      decision: createPartnerAiRouteDecision('explicit_sku_consult', { source: 'hard_rule', reason: 'spaced_product_sku' }),
      payload: { page_context: { sku: named.sku, source: 'widget_page' } },
    }
  }
  /** Khách dán nguyên tên mẫu trên web: tư vấn đúng mẫu đó, không gửi danh sách. */
  const pasted =
    !input.keepDecision && input.before !== 'pause_or_close'
      ? await productByWrittenName(input.partnerId, input.text, [])
      : null
  if (pasted?.sku) {
    const row = await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, pasted.sku)
    if (row) {
      return {
        product: { row, from: 'page' },
        prior: [],
        decision:
          input.before !== null && pageProductAnchorsIntent(input.before) && input.before !== 'similar_alternatives'
            ? null
            : createPartnerAiRouteDecision('explicit_sku_consult', { source: 'hard_rule', reason: 'pasted_product_name' }),
        payload: { page_context: { sku: row.sku, source: 'widget_page' } },
      }
    }
  }
  const { product, prior, closest } = await resolveThreadProduct(input)
  /** Tin kết thúc chỉ được xét ở đây khi là câu xác nhận đúng mẫu trong ảnh. */
  if (input.before === 'pause_or_close') {
    if (product?.from !== 'photo' || !textConfirmsClosestPhoto(input.text)) return { product: null, prior, decision: null, payload: {} }
    return {
      product,
      prior,
      decision: createPartnerAiRouteDecision('follow_up_current_product', { source: 'hard_rule', reason: 'photo_confirmed' }),
      payload: { page_context: { sku: product.row.sku, source: 'widget_page' }, photo_closest: closest },
    }
  }
  const listedSku = listedSkuByOrdinal(prior, input.text)
  const listed = listedSku ? await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, listedSku) : null
  if (listed) {
    return {
      product: { row: listed, from: 'page' },
      prior,
      decision:
        input.keepDecision || (input.before !== null && pageProductAnchorsIntent(input.before))
          ? null
          : createPartnerAiRouteDecision('follow_up_current_product', { source: 'hard_rule', reason: 'listed_product' }),
      payload: { page_context: { sku: listed.sku, source: 'widget_page' } },
    }
  }
  if (!product) return { product, prior, decision: null, payload: {} }
  const decision = input.keepDecision
    ? null
    : await recheckIntentWithThreadProduct({ before: input.before, product, prior, text: input.text })
  const intent = decision?.intent ?? input.before
  const payload =
    intent === null || intent === 'clarify'
      ? threadProductPayload(product)
      : product.from !== 'talk' && pageProductAnchorsIntent(intent)
        ? {
            page_context: { sku: product.row.sku, source: 'widget_page' },
            ...(closest ? { photo_closest: closest } : {}),
          }
        : product.from === 'talk' && unansweredShapePhoto(prior)
          ? { photo_match: 'shape' }
          : {}
  return { product, prior, decision, payload }
}

/** Đợi thư báo số khách xong (tối đa 10 giây) để chỉ nói «đã chuyển cho nhân viên» khi đúng là vậy. */
export async function phoneLeadStaffTold(input: {
  mail: Promise<void> | null
  messageId: string
  phone: string
  prior: ThreadLine[]
}): Promise<boolean> {
  try {
    if (input.mail) await Promise.race([input.mail, new Promise<void>((resolve) => setTimeout(resolve, 10_000))])
    const current = await fetchCustomerCareMessageByIdPg(input.messageId)
    const samePhone = linesWithSamePhone(input.prior, input.phone)
    return phoneLeadReachedStaff([current?.raw_payload ?? null, ...samePhone.map((line) => line.raw_payload)])
  } catch (e) {
    console.warn('[thread-product] phone lead mark', e)
    return false
  }
}
