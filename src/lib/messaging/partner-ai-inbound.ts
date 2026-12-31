import type { Database, Json } from '@/types/database.types'
import type { GuestProfileGender } from '@/lib/db/messaging-guest-pg'
import type { PartnerAiProductCard } from '@/lib/messaging/partner-ai-product-cards'
import {
  fetchConversationUiLocaleFromPg,
  fetchCustomerCareConversationByIdPg,
  fetchCustomerCareMessageByIdPg,
  fetchCustomerCareTranscriptLinesFromPg,
  fetchLastOutboundCustomerCareMessageBodyPg,
  fetchOutboundPayloadsAndBodiesNewestFirstPg,
  fetchRecentInboundCustomerCareMessageBodiesPg,
  fetchTwoCareMessagesImmediatelyBeforePg,
  mergeCustomerCareMessageRawPayloadPatchPg,
} from '@/lib/db/customer-care-pg'
import { fetchGuestGenderForPartnerConsultCachePg } from '@/lib/db/partner-product-consult-cache-pg'
import { fetchMessagingPartnerAiSettingsFullFromPg } from '@/lib/db/messaging-partner-ai-settings-pg'
import {
  fetchMessagingPartnerByIdFromPg,
  fetchMessagingPartnerShopTrackingExtrasFromPg,
} from '@/lib/db/messaging-partners-pg'
import { resolvePartnerShopZaloClickUrl } from '@/lib/partner-website/shop/partner-shop-chat-widgets'
import {
  classifyHumanZaloHandoff,
  HUMAN_ZALO_HANDOFF_SOURCE,
  humanZaloButtonFromPayload,
  humanZaloHandoffCopy,
} from '@/lib/messaging/partner-ai-human-zalo-handoff'
import { notifyPartnerOwnerChatNeedsReply } from '@/lib/messaging/partner-admin-notifications'
import {
  cancelPendingAiJobsForConversationPg,
  insertPartnerAiJobPg,
} from '@/lib/db/messaging-partner-ai-jobs-pg'
import { isPgConfigured } from '@/lib/db/pool'
import type { CustomerCareChannel } from '@/lib/customer-care/types'
import {
  inboundBodyHasCustomerUploadedImage,
  inboundTextHasVisionSelectionHint,
  previousInboundHasCustomerUploadedImage,
} from '@/lib/messaging/guest-chat-image'
import {
  inboundTextLooksLikeAskSkuOfThisPhotoItem,
  inboundTextLooksLikeConsultThisPhotoItem,
} from '@/lib/messaging/partner-ai-photo-item-consult'
import { deliverAutomatedPartnerMessage } from '@/lib/messaging/partner-ai-deliver'
import { runMessagingPartnerAiJobBatch } from '@/lib/messaging/partner-ai-run-jobs'
import { DEFAULT_WEB_LOCALE, normalizeWebLocale } from '@/lib/i18n/config'
import {
  inboundTextLooksLikeOrderStatusAsk,
  inboundTextLooksLikePurchasePickListIntent,
  inboundTextLooksLikeShopPolicyAsk,
} from '@/lib/messaging/partner-ai-purchase-intent'
import { inboundTextLooksLikeFollowUpConsultHeuristic } from '@/lib/messaging/partner-inventory-ai-search'
import {
  extractBareProductSku,
  extractConsultCallbackPhone,
  inheritBareProductSkuFromPriorInbounds,
} from '@/lib/messaging/partner-ai-bare-code-consult'
import {
  addFoundOrderToPhoneLeadEmail,
  emailShopAdminsCustomerPhoneLead,
  emailShopAdminsOrderRequest,
  emailShopAdminsUnreachable,
  type PhoneLeadTopic,
  extractCustomerVnMobiles,
  formatCustomerPhoneLeadReply,
  phoneLeadShouldTakeConsultReply,
  zaloContactFromShopGuidance,
} from '@/lib/messaging/partner-ai-phone-lead'
import {
  buildOrderChangeAnswer,
  buildShopOwnerAnswer,
  classifyShopOwnerAnswer,
  inboundTextAsksToChangePlacedOrder,
  productOriginFromRow,
  shopLeadDaysFromGuidance,
  withShopLeadDays,
} from '@/lib/messaging/partner-ai-shop-answer-rules'
import { inboundAsksDiscount } from '@/lib/messaging/partner-ai-web-member'
import { inboundTextAsksShopZalo, shopZaloAskReply } from '@/lib/messaging/partner-ai-shop-policy'
import { holdForStaff } from '@/lib/messaging/partner-ai-staff-hold-run'
import { sayStaffShipping, staffShippingForOrder, staffWordsFromChat } from '@/lib/messaging/partner-ai-staff-words'
import { inboundTextDoubtsDeposit } from '@/lib/messaging/partner-ai-order-ask-scope'
import { resolveOrderTimingReply } from '@/lib/messaging/partner-order-late-notice'
import {
  formatOrderWaitReply,
  inboundTextAsksHowLongForPlacedOrder,
  orderLooksFinished,
} from '@/lib/messaging/partner-order-lateness'
import {
  findLatestBoundOrderSnapshot,
  firstBoundOrderSku,
  formatBoundOrderDepositConfirmReply,
  formatBoundOrderRecapReply,
  inboundTextFollowsBoundOrder,
  inboundTextLooksLikeBoundOrderVariantFollowUp,
  inboundTextLooksLikeDepositConfirmAsk,
  inboundTextSwitchesOffBoundOrder,
  snapshotFromShippingHit,
  extractOrderCodesFromText,
} from '@/lib/messaging/partner-ai-bound-order'
import {
  buildOrderRequestWithoutProductReply,
  customerAddressWord,
  inboundTextAsksShopToOrder,
  parseOrderRequest,
  planOrderRequest,
  recentCustomerLines,
  type OrderRequest,
} from '@/lib/messaging/partner-ai-order-request'
import { inboundTextOnlySaysOrderPlaced } from '@/lib/messaging/partner-ai-order-placed'
import { classifyNotOrderAsk } from '@/lib/messaging/partner-ai-order-ask-scope'
import {
  emailPlacedOrderVariantChange,
  resolvePlacedOrderCare,
} from '@/lib/messaging/partner-ai-placed-order-care-run'
import {
  buildShopUnreachableReply,
  dropUnreachableShopDial,
  inboundTextSaysShopUnreachable,
  planShopUnreachable,
  shopReportedUnreachable,
} from '@/lib/messaging/partner-ai-shop-unreachable'
import { fetchOrderPhoneHistoryPg } from '@/lib/db/messaging-order-phone-ask-pg'
import { fetchLastConsultedInventoryRowFromConversationPg } from '@/lib/messaging/partner-ai-last-consulted-inventory'
import { fetchPartnerInventoryRowByComparableSkuFromPg } from '@/lib/db/messaging-partner-inventory-pg'
import { fetchInventoryRowsByExplicitSku } from '@/lib/messaging/partner-inventory-ai-search'
import {
  buildPhotoPickBeforeBuyReply,
  lastShopLineAwaitingPhotoPick,
} from '@/lib/messaging/partner-ai-customer-order-choice'
import { shopOrdersOnWeb } from '@/lib/messaging/partner-ai-web-checkout'
import { applyCustomerAddress, resolveCustomerAddress } from '@/lib/messaging/partner-ai-reply-consistency'
import { buildPhoneLeadReply, textIsOnlyPhoneContact } from '@/lib/messaging/partner-ai-thread-product'
import { textConfirmsClosestPhoto } from '@/lib/messaging/partner-ai-shop-photo'
import {
  phoneLeadStaffTold,
  planThreadProductTurn,
  resolveThreadProduct,
  type ThreadProductTurn,
} from '@/lib/messaging/partner-ai-thread-product-run'
import {
  buildPurchasePickListCardsFromConversation,
  purchasePickListMessageBody,
} from '@/lib/messaging/partner-ai-purchase-pick-list'
import { classifyInboundForShopIndustry } from '@/lib/messaging/partner-ai-industry-intent'
import { getPublicAppUrlForServer } from '@/lib/auth/public-app-url'
import {
  absoluteSharedFeatureHref,
  isFeatureChatPause,
  resolveSharedFeatureOpen,
  resolveStudyHelpMenu,
} from '@/lib/hub-chat/shared-feature-open'
import {
  composeItFeatureConsultMessage,
  loadItFeatureProductContext,
  loadItFeatureProducts,
} from '@/lib/messaging/partner-ai-it-feature-product'
import { getDictionary } from '@/lib/i18n/dictionaries'
import {
  createPartnerAiRouteDecision,
  partnerAiIntentAllowsProductContext,
  partnerAiRouteDecisionToPayload,
  resolvePartnerAiFinalRouteDecision,
  type PartnerAiRouteDecision,
  type PartnerAiRouteIntent,
} from '@/lib/messaging/partner-ai-intent-router'
import { enforceConfiguredGenderAddressing } from '@/lib/messaging/partner-ai-gender-addressing'
import {
  chatOrderFollowupGuideMessageNeutral,
  inboundTextLooksLikeCannotOrderOnWebIntent,
  precedingPairHasFashionProductAdvice,
  resolveChatOrderFollowupCards,
} from '@/lib/messaging/partner-ai-chat-order-followup'
import {
  extractShippingLookupQuery,
  extractShippingLookupQueryFromThread,
  formatShippingLookupCustomerReply,
  formatShippingLookupMissReply,
  formatShippingLookupNeedIdReply,
  lookupPartnerShippingFromPg,
} from '@/lib/messaging/partner-shipping-lookup'

type SettingsRow = Database['public']['Tables']['messaging_partner_ai_settings']['Row']

/** Bỏ dòng gợi ý hệ thống / tiền tố 📷 — dùng cho phân loại ý định (khớp tin khách thuần). */
export function stripInboundBodyForIntentClassify(body: string): string {
  const lines = body.split('\n').map((l) => l.trimEnd())
  const kept: string[] = []
  for (const line of lines) {
    const t = line.trim()
    if (!t) continue
    if (
      new RegExp(
        '^\\[(?:Customer product (?:SKU|URL|inventory id|image|gender intent|type intent)|Addressing hint):',
        'i'
      ).test(t)
    ) {
      continue
    }
    kept.push(line)
  }
  return kept.join('\n').replace(/^📷\s*/u, '').trim()
}

/** Đọc mã SP gắn sẵn từ `page_context` trong `inboundBody` (vd. bấm chip «Tư vấn mẫu này» trên trang SP). */
export function extractAnchoredPageContextSku(inboundBody: string): string | null {
  const match = String(inboundBody ?? '').match(/^\[Customer product SKU:\s*([^\]]+)\]/im)
  const sku = match?.[1]?.trim() ?? ''
  if (sku.length >= 2 && sku.length <= 64) return sku
  const idMatch = String(inboundBody ?? '').match(/^\[Customer product inventory id:\s*([^\]]+)\]/im)
  const invId = idMatch?.[1]?.trim() ?? ''
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(invId) ? invId : null
}

/** Tin shop ngay trước đó có đang xin mã đơn hoặc SĐT đặt hàng để tra cứu đơn không. */
export function shopMessageAskedForOrderLookupId(lastShopBody: string | null | undefined): boolean {
  const s = String(lastShopBody ?? '').trim()
  if (!s) return false
  return /(?:mã\s*đơn.{0,36}(?:số\s*điện\s*thoại|sđt)|(?:số\s*điện\s*thoại|sđt).{0,28}(?:lúc\s*đặt|đặt\s*hàng|kiểm\s*tra\s*đơn|tra\s*đơn|mã\s*đơn))/i.test(
    s
  )
}

async function classifyPartnerInboundIntent(input: {
  partnerId: string
  conversationId: string
  inboundBody: string
  intentClassifyText?: string | null
  industryKey?: string | null
}): Promise<PartnerAiRouteDecision | null> {
  if (process.env.PARTNER_AI_WIDGET_INTENT_CLASSIFIER === '0') return null
  const raw = (input.intentClassifyText ?? stripInboundBodyForIntentClassify(input.inboundBody)).trim()
  if (raw.length < 1) return null
  try {
    const lastShop = await fetchLastOutboundCustomerCareMessageBodyPg(input.conversationId)
    const decision = await classifyInboundForShopIndustry({
      industryKey: input.industryKey,
      partnerId: input.partnerId,
      customerText: raw,
      lastShopMessage: lastShop,
    })
    return decision
  } catch (e) {
    console.warn('[partner-ai-inbound] classifyPartnerInboundIntent', e)
    return null
  }
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

function typingDelayMs(settings: SettingsRow): number {
  const a = Math.min(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
  const b = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
  return a + Math.floor(Math.random() * Math.max(1, b - a + 1))
}

function burstMergeDelaySec(channel: CustomerCareChannel): number {
  // Chỉ gộp burst cho widget: khách có thể gửi nhiều tin liên tục.
  if (channel !== 'widget') return 0
  const n = Number.parseInt(process.env.MESSAGING_PARTNER_AI_BURST_MERGE_SECONDS || '2', 10)
  if (!Number.isFinite(n)) return 2
  return Math.max(0, Math.min(10, n))
}

/** Hủy job AI đang chờ hoặc đang xử lý (tránh tin cũ «ăn» job mới). */
export async function cancelPendingAiJobsForConversation(conversationId: string) {
  try {
    if (!isPgConfigured()) return
    await cancelPendingAiJobsForConversationPg(conversationId)
  } catch (e) {
    console.error('[partner-ai] cancel jobs', e)
  }
}

async function runInstantPurchasePickList(ctx: {
  partnerId: string
  conversationId: string
  settings: SettingsRow
  body: string
  cards: PartnerAiProductCard[]
}) {
  let conv: Database['public']['Tables']['customer_care_conversations']['Row'] | null = null
  try {
    conv = await fetchCustomerCareConversationByIdPg(ctx.conversationId)
  } catch (e) {
    console.warn('[partner-ai] runInstantPurchasePickList PG conv failed', e)
  }
  if (!conv) return
  await sleep(typingDelayMs(ctx.settings))
  const rawPayload = {
    source: 'ai_purchase_pick_list',
    ai_product_cards: ctx.cards,
  } as unknown as Json
  const err = await deliverAutomatedPartnerMessage({
    conversation: conv,
    settings: ctx.settings,
    body: ctx.body,
    rawPayload,
  })
  if (err.error) console.error('[partner-ai] instant purchase pick list deliver', err.error)
}

async function runInstantChatOrderFollowup(ctx: {
  partnerId: string
  conversationId: string
  settings: SettingsRow
  cards: PartnerAiProductCard[]
  uiLocale: string | null | undefined
}) {
  let conv: Database['public']['Tables']['customer_care_conversations']['Row'] | null = null
  try {
    conv = await fetchCustomerCareConversationByIdPg(ctx.conversationId)
  } catch (e) {
    console.warn('[partner-ai] runInstantChatOrderFollowup PG conv failed', e)
  }
  if (!conv) return
  await sleep(typingDelayMs(ctx.settings))
  const neutral = chatOrderFollowupGuideMessageNeutral(normalizeWebLocale(ctx.uiLocale ?? null))
  let gender: GuestProfileGender | null = null
  try {
    gender = await fetchGuestGenderForPartnerConsultCachePg(conv.linked_user_id)
  } catch (e) {
    console.warn('[partner-ai] runInstantChatOrderFollowup gender', e)
  }
  const body = enforceConfiguredGenderAddressing(neutral, gender ?? null)
  const rawPayload = {
    source: 'ai_chat_order_guidance',
    ai_product_cards: ctx.cards,
  } as unknown as Json
  const err = await deliverAutomatedPartnerMessage({
    conversation: conv,
    settings: ctx.settings,
    body,
    rawPayload,
  })
  if (err.error) console.error('[partner-ai] instant chat order follow-up deliver', err.error)
}

async function runInstantHumanZaloHandoff(ctx: {
  conversationId: string
  settings: SettingsRow
  body: string
  href: string
  buttonLabel: string
  /** Khách gửi liền hai tin cùng ý: đã trả lời trong 45 giây thì không gửi lại. */
  onceKey?: string
  /** Tin khách, để báo thêm quản trị khi khách đã nói số shop không liên lạc được. */
  trigger?: { partnerId: string; messageId: string; text: string; widgetUiLocale?: string | null }
}) {
  if (ctx.trigger) {
    try {
      const body = await resolveShopUnreachable({
        ...ctx.trigger,
        conversationId: ctx.conversationId,
        settings: ctx.settings,
        needsStaff: true,
      })
      if (body) return runShopUnreachableReply({ conversationId: ctx.conversationId, settings: ctx.settings, body })
    } catch (e) {
      console.warn('[partner-ai] handoff after unreachable', e)
    }
  }
  let conv: Database['public']['Tables']['customer_care_conversations']['Row'] | null = null
  try {
    conv = await fetchCustomerCareConversationByIdPg(ctx.conversationId)
  } catch (e) {
    console.warn('[partner-ai] runInstantHumanZaloHandoff PG conv failed', e)
  }
  if (!conv) return
  await sleep(typingDelayMs(ctx.settings))
  if (ctx.onceKey) {
    const recent = await fetchOutboundPayloadsAndBodiesNewestFirstPg(ctx.conversationId, 4)
    const justSent = recent.some((row) => {
      const payload = row.raw_payload as { once_key?: unknown; once_at?: unknown } | null
      return payload?.once_key === ctx.onceKey && Date.now() - Date.parse(String(payload?.once_at ?? '')) < 45_000
    })
    if (justSent) return
  }
  let gender: GuestProfileGender | null = null
  try {
    gender = await fetchGuestGenderForPartnerConsultCachePg(conv.linked_user_id)
  } catch (e) {
    console.warn('[partner-ai] human zalo gender', e)
  }
  const err = await deliverAutomatedPartnerMessage({
    conversation: conv,
    settings: ctx.settings,
    body: enforceConfiguredGenderAddressing(ctx.body, gender),
    rawPayload: {
      source: HUMAN_ZALO_HANDOFF_SOURCE,
      zalo_personal_open: { href: ctx.href, button_label: ctx.buttonLabel },
      ...(ctx.onceKey ? { once_key: ctx.onceKey, once_at: new Date().toISOString() } : {}),
    } as unknown as Json,
  })
  if (err.error) console.error('[partner-ai] human zalo handoff deliver', err.error)
}

/** Khách ngại cọc, sợ lừa hoặc hỏi xuất xứ khi chưa mua: trả lời ngay trong chat, không đẩy qua Zalo. */
function answeredInChatInsteadOfHandoff(reason: string, text: string): boolean {
  return (
    (reason === 'order_unreachable' && inboundTextDoubtsDeposit(text)) ||
    (reason === 'spec_needs_human' && classifyShopOwnerAnswer(text) === 'origin')
  )
}

/** Câu chủ shop đã chốt cho: không đặt được, cần email, xin ảnh thật, hỏi nguồn hàng, hỏi Zalo. */
async function resolveShopOwnerAnswer(input: {
  partnerId: string
  conversationId: string
  messageId: string
  settings: SettingsRow
  inboundBody: string
  probe: string
  widgetUiLocale?: string | null
}) {
  const locale = normalizeWebLocale(input.widgetUiLocale ?? null)
  if (locale && locale !== 'vi') return null
  const stuck =
    classifyHumanZaloHandoff({ inbound: input.probe }) === 'checkout_stuck' ||
    inboundTextLooksLikeCannotOrderOnWebIntent(input.probe)
  /** «đặt qua Zalo có được giảm không» là hỏi giảm giá, AI trả lời. */
  if (!stuck && inboundTextAsksShopZalo(input.probe) && !inboundAsksDiscount(input.probe)) {
    const { zalo_personal_url: zaloPersonalUrl } = await fetchMessagingPartnerShopTrackingExtrasFromPg(input.partnerId)
    const href =
      resolvePartnerShopZaloClickUrl({ zaloOpen: 'personal', zaloPersonalUrl }) ||
      zaloContactFromShopGuidance(input.settings.product_consultation_context).href
    return href ? { kind: 'zalo' as const, body: shopZaloAskReply(href), zaloHref: href } : null
  }
  let origin: string | null = null
  if (!stuck && classifyShopOwnerAnswer(input.probe) === 'origin') {
    const pageSku = extractAnchoredPageContextSku(input.inboundBody)
    const row =
      (pageSku ? await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, pageSku) : null) ??
      (await fetchInventoryRowsByExplicitSku(input.partnerId, input.probe))[0] ??
      (await resolveThreadProduct({ ...input, text: input.probe })).product?.row
    /** Hàng thanh lý nằm sẵn trong kho Việt Nam: để AI trả lời theo ghi chú riêng. */
    if (row?.sku?.includes('/')) return null
    origin = productOriginFromRow(row?.product_info_json)
  }
  const base = {
    text: input.probe,
    origin,
    guidance: input.settings.product_consultation_context,
    loginRequired: input.settings.shop_checkout_login_required !== false,
    checkoutStuck: stuck,
  }
  const answer = buildShopOwnerAnswer(base)
  if (!answer) return null
  if (
    (answer.kind === 'origin' || answer.kind === 'real_photo') &&
    inboundBodyHasCustomerUploadedImage(input.inboundBody)
  ) {
    return null
  }
  if (!answer.zaloHref) return answer
  const extras = await fetchMessagingPartnerShopTrackingExtrasFromPg(input.partnerId)
  const personal = resolvePartnerShopZaloClickUrl({
    zaloOpen: 'personal',
    zaloPersonalUrl: extras.zalo_personal_url,
  })
  return personal ? buildShopOwnerAnswer({ ...base, zaloHref: personal }) : answer
}

function customerAsksShopToOrder(
  input: { inboundBody: string; intentClassifyText?: string | null; widgetUiLocale?: string | null },
  settings: SettingsRow
): boolean {
  const locale = normalizeWebLocale(input.widgetUiLocale ?? null)
  if (locale && locale !== 'vi') return false
  const text = stripInboundBodyForIntentClassify(input.intentClassifyText?.trim() ? input.intentClassifyText : input.inboundBody)
  return inboundTextAsksShopToOrder({
    text,
    shopDial: zaloContactFromShopGuidance(settings.product_consultation_context).dial,
    cannotOrderOnWeb:
      classifyHumanZaloHandoff({ inbound: text }) === 'checkout_stuck' || inboundTextLooksLikeCannotOrderOnWebIntent(text),
  })
}

const ORDER_EMAIL_WAIT_MS = 10_000

/**
 * Khách chốt mua và để số: gửi email cho quản trị rồi mới ghi vào tin khách, để AI chỉ hẹn
 * nhân viên gọi khi email đã đi. Không đủ điều kiện thì null, giữ luồng cũ.
 */
async function recordOrderRequest(ctx: {
  partnerId: string
  conversationId: string
  messageId: string
  settings: SettingsRow
  text: string
  eligible: boolean
  productSku: string | null
  widgetUiLocale?: string | null
}): Promise<{ request: OrderRequest; hasProduct: boolean } | null> {
  const locale = normalizeWebLocale(ctx.widgetUiLocale ?? null)
  if (!ctx.eligible || (locale && locale !== 'vi') || !isPgConfigured()) return null
  try {
    const lines = (await fetchCustomerCareTranscriptLinesFromPg(ctx.conversationId, 40)) ?? []
    const current = await fetchCustomerCareMessageByIdPg(ctx.messageId)
    const prior = current ? lines.filter((line) => line.created_at < current.created_at) : lines
    const named = await fetchInventoryRowsByExplicitSku(ctx.partnerId, `${ctx.text} ${ctx.productSku ?? ''}`)
    const plan = planOrderRequest({
      text: ctx.text,
      prior,
      shopDial: zaloContactFromShopGuidance(ctx.settings.product_consultation_context).dial,
      namesProduct: named.length > 0,
    })
    if (!plan) return null
    const row =
      named[0] ??
      (lastShopLineAwaitingPhotoPick(prior)
        ? null
        : await fetchLastConsultedInventoryRowFromConversationPg(ctx.partnerId, ctx.conversationId))
    const done = parseOrderRequest(current?.raw_payload)
    if (done) return { request: done, hasProduct: Boolean(row) }
    const emailed = await Promise.race([
      emailShopAdminsOrderRequest({
        partnerId: ctx.partnerId,
        conversationId: ctx.conversationId,
        messageId: ctx.messageId,
        phones: plan.phones,
        product: row
          ? { sku: row.sku, name: row.name, price: row.price_hint, url: row.product_url }
          : null,
        customerLines: [...recentCustomerLines(prior), ctx.text],
      }),
      sleep(ORDER_EMAIL_WAIT_MS).then(() => false),
    ])
    const request: OrderRequest = { phones: plan.phones, has_address: plan.hasAddress, emailed, has_product: Boolean(row) }
    await mergeCustomerCareMessageRawPayloadPatchPg(ctx.messageId, { order_request: request })
    return { request, hasProduct: Boolean(row) }
  } catch (e) {
    console.warn('[partner-ai-inbound] order request', e)
    return null
  }
}

/** Khách không gọi, không nhắn được cho shop: báo quản trị, soạn câu trả lời. Tin khác thì null. */
async function resolveShopUnreachable(ctx: {
  partnerId: string
  conversationId: string
  messageId: string
  settings: SettingsRow
  text: string
  widgetUiLocale?: string | null
  /** Việc phải có nhân viên: chỉ trả lời ở đây nếu khách đã báo số shop không liên lạc được. */
  needsStaff?: boolean
}): Promise<string | null> {
  const locale = normalizeWebLocale(ctx.widgetUiLocale ?? null)
  if ((locale && locale !== 'vi') || !isPgConfigured()) return null
  if (!ctx.needsStaff && !inboundTextSaysShopUnreachable(ctx.text) && !extractCustomerVnMobiles(ctx.text).length) return null
  const lines = (await fetchCustomerCareTranscriptLinesFromPg(ctx.conversationId, 40)) ?? []
  const current = await fetchCustomerCareMessageByIdPg(ctx.messageId)
  const prior = current ? lines.filter((line) => line.created_at < current.created_at) : lines
  const customerLines = [...recentCustomerLines(prior), ctx.text]
  const orderCode =
    [...customerLines].reverse().flatMap((line) => extractOrderCodesFromText(line))[0] ??
    findLatestBoundOrderSnapshot(prior)?.order_code ??
    null
  const plan = planShopUnreachable({
    text: ctx.text,
    prior,
    inboundWithDigits: (await fetchOrderPhoneHistoryPg(ctx.conversationId))?.inboundWithDigits ?? [],
    shopDial: zaloContactFromShopGuidance(ctx.settings.product_consultation_context).dial,
    orderCode,
    needsStaff: ctx.needsStaff,
  })
  if (!plan) return null
  const row =
    orderCode || lastShopLineAwaitingPhotoPick(prior)
      ? null
      : await fetchLastConsultedInventoryRowFromConversationPg(ctx.partnerId, ctx.conversationId)
  const emailed = await Promise.race([
    emailShopAdminsUnreachable({
      partnerId: ctx.partnerId,
      conversationId: ctx.conversationId,
      messageId: ctx.messageId,
      phones: plan.phones,
      orderCode,
      product: row ? { sku: row.sku, name: row.name, price: row.price_hint, url: row.product_url } : null,
      customerLines,
      phoneReply: plan.phoneReply,
    }),
    sleep(ORDER_EMAIL_WAIT_MS).then(() => false),
  ])
  const reply = buildShopUnreachableReply({
    plan,
    emailed,
    lastShopBody: [...prior].reverse().find((line) => line.direction === 'outbound')?.body ?? null,
  })
  const conv = await fetchCustomerCareConversationByIdPg(ctx.conversationId)
  const gender = await fetchGuestGenderForPartnerConsultCachePg(conv?.linked_user_id)
  return enforceConfiguredGenderAddressing(reply, gender)
}

function runShopUnreachableReply(ctx: { conversationId: string; settings: SettingsRow; body: string }) {
  return runInstantConsultPhoneReply({
    ...ctx,
    source: 'shop_unreachable_reply',
    extraPayload: { shop_unreachable: true },
  })
}

/** Email báo khách để số: kèm mẫu khách đang xem và các câu khách vừa nhắn. */
async function emailPhoneLead(ctx: {
  partnerId: string
  conversationId: string
  messageId: string
  text: string
  phones: string[]
  topic: PhoneLeadTopic
  productSku: string | null
}): Promise<void> {
  let earlierLines: string[] = []
  let row: { sku: string | null; name: string | null; price_hint: string | null; product_url: string | null } | null = null
  try {
    const lines = (await fetchCustomerCareTranscriptLinesFromPg(ctx.conversationId, 40)) ?? []
    const current = await fetchCustomerCareMessageByIdPg(ctx.messageId)
    const prior = current ? lines.filter((line) => line.created_at < current.created_at) : []
    earlierLines = recentCustomerLines(prior)
    if (ctx.topic === 'consult') {
      const named = await fetchInventoryRowsByExplicitSku(ctx.partnerId, `${ctx.text} ${ctx.productSku ?? ''}`)
      row =
        named[0] ??
        (lastShopLineAwaitingPhotoPick(prior)
          ? null
          : await fetchLastConsultedInventoryRowFromConversationPg(ctx.partnerId, ctx.conversationId))
    }
  } catch (e) {
    console.warn('[partner-ai-inbound] phone lead context', e)
  }
  await emailShopAdminsCustomerPhoneLead({
    partnerId: ctx.partnerId,
    conversationId: ctx.conversationId,
    messageId: ctx.messageId,
    customerText: ctx.text,
    phones: ctx.phones,
    topic: ctx.topic,
    product: row ? { sku: row.sku, name: row.name, price: row.price_hint, url: row.product_url } : null,
    earlierLines,
  })
}

async function runInstantConsultPhoneReply(ctx: {
  conversationId: string
  settings: SettingsRow
  body: string
  source?: string
  extraPayload?: Record<string, unknown>
}) {
  let conv: Database['public']['Tables']['customer_care_conversations']['Row'] | null = null
  try {
    conv = await fetchCustomerCareConversationByIdPg(ctx.conversationId)
  } catch (e) {
    console.warn('[partner-ai] runInstantConsultPhoneReply PG conv failed', e)
  }
  if (!conv) return
  await sleep(typingDelayMs(ctx.settings))
  const err = await deliverAutomatedPartnerMessage({
    conversation: conv,
    settings: ctx.settings,
    body: ctx.body,
    rawPayload: { ...(ctx.extraPayload ?? {}), source: ctx.source || 'consult_phone_need_sample' } as unknown as Json,
  })
  if (err.error) console.error('[partner-ai] consult phone reply deliver', err.error)
}

async function runInstantShippingLookupReply(ctx: {
  conversationId: string
  settings: SettingsRow
  body: string
  boundOrder?: Record<string, unknown> | null
  extraPayload?: Record<string, unknown>
}) {
  let conv: Database['public']['Tables']['customer_care_conversations']['Row'] | null = null
  try {
    conv = await fetchCustomerCareConversationByIdPg(ctx.conversationId)
  } catch (e) {
    console.warn('[partner-ai] runInstantShippingLookupReply PG conv failed', e)
  }
  if (!conv) return
  await sleep(typingDelayMs(ctx.settings))
  let gender: GuestProfileGender | null = null
  try {
    gender = await fetchGuestGenderForPartnerConsultCachePg(conv.linked_user_id)
  } catch (e) {
    console.warn('[partner-ai] shipping lookup gender', e)
  }
  /** Khách chưa khai giới tính: shop đang gọi «anh» thì gọi tiếp «anh». */
  if (!gender) {
    try {
      const last = (await fetchOutboundPayloadsAndBodiesNewestFirstPg(ctx.conversationId, 1))[0]?.body ?? ''
      if (customerAddressWord(last) === 'anh') gender = 'male'
    } catch (e) {
      console.warn('[partner-ai] shipping lookup address', e)
    }
  }
  const err = await deliverAutomatedPartnerMessage({
    conversation: conv,
    settings: ctx.settings,
    // Mẫu câu viết sẵn «chị». Không đổi chiều nữ: tên hàng có thể chứa chữ «Anh».
    body: gender === 'male' ? enforceConfiguredGenderAddressing(ctx.body, gender) : ctx.body,
    rawPayload: {
      source: 'guest_shipping_lookup_reply',
      ...(ctx.extraPayload ?? {}),
      ...(ctx.boundOrder ? { bound_order: ctx.boundOrder } : {}),
    } as unknown as Json,
  })
  if (err.error) console.error('[partner-ai] instant shipping lookup deliver', err.error)
}

/** Việc trên đơn đã đặt cần nhân viên. Trả true khi đã trả lời khách. */
async function replyPlacedOrderCare(
  input: Parameters<typeof handlePartnerInboundForAi>[0],
  settings: SettingsRow
): Promise<boolean> {
  const text = stripInboundBodyForIntentClassify(
    typeof input.intentClassifyText === 'string' && input.intentClassifyText.trim()
      ? input.intentClassifyText
      : input.inboundBody
  )
  if (!text.trim()) return false
  /** Khách đòi gặp người, than không liên lạc được hoặc kẹt đặt hàng: giữ luồng mời Zalo. */
  const handoff = classifyHumanZaloHandoff({ inbound: text })
  if (handoff === 'human_requested' || handoff === 'order_unreachable' || handoff === 'checkout_stuck') return false
  const locale =
    normalizeWebLocale(input.widgetUiLocale ?? null) ??
    (input.channel === 'widget'
      ? normalizeWebLocale((await fetchConversationUiLocaleFromPg(input.conversationId)) ?? null)
      : null)
  if (locale && locale !== 'vi') return false
  const care = await resolvePlacedOrderCare({
    partnerId: input.partnerId,
    conversationId: input.conversationId,
    messageId: input.messageId,
    text,
    guidance: settings.product_consultation_context,
    askedForOrderId: shopMessageAskedForOrderLookupId,
    hasImage: inboundBodyHasCustomerUploadedImage(input.inboundBody),
  })
  if (!care) return false
  await cancelPendingAiJobsForConversation(input.conversationId)
  await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, {
    ...partnerAiRouteDecisionToPayload(
      createPartnerAiRouteDecision('policy_or_order_support', {
        source: 'hard_rule',
        reason: 'placed_order_care',
        confidence: 1,
      })
    ),
    ...(care.boundOrder ? { bound_order: care.boundOrder } : {}),
  })
  /** Khách để số mà lượt này chưa có thư nào: vẫn báo quản trị như trước. */
  const phones = extractCustomerVnMobiles(text)
  if (phones.length > 0 && !care.emailed) {
    const mail = emailPhoneLead({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      text,
      phones,
      topic: 'order',
      productSku: null,
    })
    if (care.boundOrder) {
      const { order_code: orderCode, status_label: statusLabel } = care.boundOrder
      void mail.then(() => addFoundOrderToPhoneLeadEmail({ messageId: input.messageId, orderCode, statusLabel }))
    }
  }
  if (care.needsZalo) {
    const extras = await fetchMessagingPartnerShopTrackingExtrasFromPg(input.partnerId)
    const href =
      resolvePartnerShopZaloClickUrl({ zaloOpen: 'personal', zaloPersonalUrl: extras.zalo_personal_url }) ||
      zaloContactFromShopGuidance(settings.product_consultation_context).href
    if (href) {
      void runInstantHumanZaloHandoff({
        conversationId: input.conversationId,
        settings,
        body: `${care.body.replace(/(?<!\p{L})([Cc])hị(?!\p{L})/gu, (_, c: string) => (c === 'C' ? 'Anh/chị' : 'anh/chị'))} ${href}`,
        href,
        buttonLabel: 'Nhắn Zalo',
        trigger: { ...input, text },
      })
      return true
    }
  }
  void runInstantShippingLookupReply({
    conversationId: input.conversationId,
    settings,
    body: care.body,
    boundOrder: care.boundOrder,
    extraPayload: care.payload,
  })
  return true
}

async function replyForItShopFeatureIntent(input: {
  partnerId: string
  conversationId: string
  messageId: string
  inboundBody: string
  intentClassifyText?: string | null
  widgetUiLocale?: string | null
  channel: CustomerCareChannel
  settings: SettingsRow
}): Promise<PartnerInboundShopTypingHint> {
  const probe = stripInboundBodyForIntentClassify(
    typeof input.intentClassifyText === 'string' && input.intentClassifyText.trim()
      ? input.intentClassifyText
      : input.inboundBody
  )
  let locale = normalizeWebLocale(input.widgetUiLocale ?? null) ?? DEFAULT_WEB_LOCALE
  if (input.channel === 'widget' && !input.widgetUiLocale && isPgConfigured()) {
    try {
      const raw = await fetchConversationUiLocaleFromPg(input.conversationId)
      locale = normalizeWebLocale(raw ?? null) ?? locale
    } catch {
      /* keep default */
    }
  }
  const dict = getDictionary(locale)
  const shared = resolveSharedFeatureOpen(probe, locale)
  const study = shared ? null : resolveStudyHelpMenu(probe, locale)
  let intent: PartnerAiRouteIntent = 'clarify'
  let body = dict.partnerGuestChat.itFeatureLinkClarify
  let featureOpen: {
    kind: 'feature_page' | 'hub'
    href: string
    label: string
    button_label: string
  } | null = null
  let featureOpens: Array<{
    kind: 'feature_page' | 'hub'
    href: string
    label: string
    button_label: string
  }> | null = null
  if (shared) {
    body = shared.message
    intent = 'explicit_sku_consult'
    featureOpen = {
      kind: shared.open.kind,
      href: absoluteSharedFeatureHref(shared.open.href, getPublicAppUrlForServer()),
      label: shared.open.label,
      button_label: shared.open.buttonLabel,
    }
  } else if (study) {
    body = study.message
    intent = 'explicit_sku_consult'
    const origin = getPublicAppUrlForServer()
    featureOpens = study.opens.map((open) => ({
      kind: open.kind,
      href: absoluteSharedFeatureHref(open.href, origin),
      label: open.label,
      button_label: open.buttonLabel,
    }))
  } else if (isFeatureChatPause(probe)) {
    body = dict.partnerGuestChat.itFeatureLinkPause
    intent = 'pause_or_close'
  }
  let gender: GuestProfileGender | null = null
  try {
    const conv = await fetchCustomerCareConversationByIdPg(input.conversationId)
    gender = await fetchGuestGenderForPartnerConsultCachePg(conv?.linked_user_id)
  } catch (e) {
    console.warn('[partner-ai-inbound] it feature gender', e)
  }
  const decision = createPartnerAiRouteDecision(intent, {
    source: 'hard_rule',
    reason: 'it_feature_link',
    confidence: featureOpen || featureOpens ? 0.9 : 0.7,
    salesStage: 'browsing',
    ctaStrategy: 'no_cta',
  })
  try {
    await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, {
      ...partnerAiRouteDecisionToPayload(decision),
      partner_ai_industry_branch: 'it',
    })
  } catch (e) {
    console.warn('[partner-ai-inbound] it feature payload', e)
  }
  await cancelPendingAiJobsForConversation(input.conversationId)
  void (async () => {
    let conv: Database['public']['Tables']['customer_care_conversations']['Row'] | null = null
    try {
      conv = await fetchCustomerCareConversationByIdPg(input.conversationId)
    } catch (e) {
      console.warn('[partner-ai-inbound] it feature conv', e)
    }
    if (!conv) return
    const product = featureOpen
      ? await loadItFeatureProductContext({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          sourceMessageId: input.messageId,
          href: featureOpen.href,
        })
      : null
    const studyProducts = featureOpens?.length
      ? await loadItFeatureProducts({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          sourceMessageId: input.messageId,
          hrefs: featureOpens.map((open) => open.href),
        })
      : []
    const consultBody = composeItFeatureConsultMessage({
      products: product ? [product] : studyProducts,
      fallback: body,
      many: Boolean(featureOpens?.length),
      copy: {
        includes: dict.partnerGuestChat.itFeatureConsultIncludes,
        tap: dict.partnerGuestChat.itFeatureConsultTap,
      },
    })
    await sleep(typingDelayMs(input.settings))
    const err = await deliverAutomatedPartnerMessage({
      conversation: conv,
      settings: input.settings,
      body: enforceConfiguredGenderAddressing(consultBody, gender),
      rawPayload: {
        source: 'it_feature_link',
        ai_product_cards: [],
        ...(product ? { feature_product: product } : {}),
        partner_ai_industry_branch: 'it',
        ...partnerAiRouteDecisionToPayload(decision),
        ...(featureOpen ? { feature_open: featureOpen } : {}),
        ...(featureOpens ? { feature_opens: featureOpens } : {}),
      } as unknown as Json,
    })
    if (err.error) console.error('[partner-ai-inbound] it feature deliver', err.error)
  })()
  const typingHi = Math.max(input.settings.typing_pause_min_ms, input.settings.typing_pause_max_ms)
  return { show: true, maxWaitMs: typingHi + 10_000 }
}

/** Gợi ý UI phía khách: hiện “đang trả lời” trong khoảng maxWaitMs (poll nhanh hơn). */
export type PartnerInboundShopTypingHint = { show: false } | { show: true; maxWaitMs: number }

/**
 * Sau mỗi tin inbound từ khách (FB/Zalo/widget/hosted): nhánh tức thì (mua / hướng dẫn trong chat) hoặc lên lịch job AI.
 * Luôn await đến khi job đã insert (hoặc bỏ qua) để serverless không cắt giữa chừng.
 * Chỉ Postgres — cần `DATABASE_URL` để lên lịch job.
 */
export async function handlePartnerInboundForAi(input: {
  partnerId: string
  conversationId: string
  messageId: string
  inboundBody: string
  channel: CustomerCareChannel
  capReplyDelaySeconds?: number
  scheduleAiAfterSeconds?: number
  skipEagerBatchRun?: boolean
  /** Widget: locale vừa merge (vi/en/…) — chọn văn bản nhánh tức thì (mua trong chat, v.v.). */
  widgetUiLocale?: string | null
  /** Tin thuần để phân loại ý định (khác `inboundBody` khi có dòng [Customer product …]). */
  intentClassifyText?: string | null
}): Promise<PartnerInboundShopTypingHint> {
  if (input.channel === 'internal') return { show: false }

  try {
    const partnerGate = await fetchMessagingPartnerByIdFromPg(input.partnerId)
    if (partnerGate?.industry_key === 'hotel') {
      return { show: false }
    }
    const settings = await fetchMessagingPartnerAiSettingsFullFromPg(input.partnerId)

    if (!settings?.enabled) {
      const conv = await fetchCustomerCareConversationByIdPg(input.conversationId).catch(() => null)
      void notifyPartnerOwnerChatNeedsReply({
        partnerId: input.partnerId,
        conversationId: input.conversationId,
        customerName: conv?.customer_name,
        preview: input.inboundBody,
      })
      return { show: false }
    }

    if (partnerGate?.industry_key === 'it') {
      return replyForItShopFeatureIntent({
        partnerId: input.partnerId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        inboundBody: input.inboundBody,
        intentClassifyText: input.intentClassifyText,
        widgetUiLocale: input.widgetUiLocale,
        channel: input.channel,
        settings,
      })
    }

    // Hủy ngay job cũ đang chờ hoặc đang sleep giữa các bong bóng continuation trước khi gọi LLM phân loại (tránh chunk cũ chen sau tin mới).
    await cancelPendingAiJobsForConversation(input.conversationId)

    /** Nhân viên vừa nhắn trong chat: AI nhường 10 phút. Khách để số thì vẫn báo quản trị ngay. */
    if (
      partnerGate?.industry_key === 'fashion' &&
      isPgConfigured() &&
      (await holdForStaff({
        partnerId: input.partnerId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        note: { kind: 'message', input: { ...input } },
      }))
    ) {
      const heldText = stripInboundBodyForIntentClassify(input.intentClassifyText?.trim() || input.inboundBody)
      const phones = extractCustomerVnMobiles(heldText)
      if (phones.length > 0) {
        await emailPhoneLead({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          messageId: input.messageId,
          text: heldText,
          phones,
          topic: inboundTextLooksLikeOrderStatusAsk(heldText) ? 'order' : 'consult',
          productSku: extractAnchoredPageContextSku(input.inboundBody),
        })
      }
      return { show: false }
    }

    /** Khách nhờ shop lên đơn ngay trong tin (số kèm địa chỉ, hoặc bấm mua không được): đi luồng ghi lại, báo nhân viên. */
    const shopOrderAsk =
      partnerGate?.industry_key === 'fashion' && shopOrdersOnWeb(settings) && customerAsksShopToOrder(input, settings)

    if (partnerGate?.industry_key === 'fashion' && !shopOrderAsk) {
      try {
        const unreachable = await resolveShopUnreachable({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          messageId: input.messageId,
          settings,
          text: stripInboundBodyForIntentClassify(
            typeof input.intentClassifyText === 'string' && input.intentClassifyText.trim()
              ? input.intentClassifyText
              : input.inboundBody
          ),
          widgetUiLocale: input.widgetUiLocale,
        })
        if (unreachable) {
          void runShopUnreachableReply({ conversationId: input.conversationId, settings, body: unreachable })
          const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
          return { show: true, maxWaitMs: typingHi + 10_000 }
        }
      } catch (e) {
        console.warn('[partner-ai-inbound] shop unreachable', e)
      }
    }

    /** Đơn đã đặt cần nhân viên: sửa size, đơn ghi khác lời khách, giao hụt, chờ cọc, không thấy đơn. */
    if (partnerGate?.industry_key === 'fashion' && !shopOrderAsk && isPgConfigured()) {
      try {
        const handled = await replyPlacedOrderCare(input, settings)
        if (handled) {
          const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
          return { show: true, maxWaitMs: typingHi + 10_000 }
        }
      } catch (e) {
        console.warn('[partner-ai-inbound] placed order care', e)
      }
    }

    let lastShopOutboundBody: string | null = null
    if (isPgConfigured()) {
      try {
        const outbound = await fetchOutboundPayloadsAndBodiesNewestFirstPg(input.conversationId, 8)
        lastShopOutboundBody = outbound[0]?.body ?? null
        const alreadyHanded = outbound.some((row) => humanZaloButtonFromPayload(row.raw_payload))
        if (!alreadyHanded) {
          const probe = stripInboundBodyForIntentClassify(
            typeof input.intentClassifyText === 'string' && input.intentClassifyText.trim()
              ? input.intentClassifyText
              : input.inboundBody
          )
          const recentInbound = await fetchRecentInboundCustomerCareMessageBodiesPg(input.conversationId, 8)
          const reason = classifyHumanZaloHandoff({
            inbound: probe,
            priorInbound: recentInbound.slice(1),
            lastOutboundBody: outbound[0]?.body ?? null,
          })
          if (
            reason &&
            !(reason === 'checkout_stuck' && shopOrderAsk) &&
            !(partnerGate?.industry_key === 'fashion' && answeredInChatInsteadOfHandoff(reason, probe))
          ) {
            const extras = await fetchMessagingPartnerShopTrackingExtrasFromPg(input.partnerId)
            const href = resolvePartnerShopZaloClickUrl({
              zaloOpen: 'personal',
              zaloPersonalUrl: extras.zalo_personal_url,
            })
            if (href) {
              let phoneLocale = normalizeWebLocale(input.widgetUiLocale ?? null)
              if (input.channel === 'widget' && phoneLocale === null) {
                try {
                  phoneLocale = normalizeWebLocale(
                    (await fetchConversationUiLocaleFromPg(input.conversationId)) ?? null
                  )
                } catch {
                  phoneLocale = null
                }
              }
              const copy = humanZaloHandoffCopy(phoneLocale, href)
              await cancelPendingAiJobsForConversation(input.conversationId)
              void runInstantHumanZaloHandoff({
                conversationId: input.conversationId,
                settings,
                body: copy.body,
                href,
                buttonLabel: copy.buttonLabel,
                trigger: partnerGate?.industry_key === 'fashion' ? { ...input, text: probe } : undefined,
              })
              const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
              return { show: true, maxWaitMs: typingHi + 10_000 }
            }
          }
        }
      } catch (e) {
        console.warn('[partner-ai-inbound] human zalo handoff', e)
      }
    }

    if (partnerGate?.industry_key === 'fashion' && !shopOrderAsk) {
      try {
        const answer = await resolveShopOwnerAnswer({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          messageId: input.messageId,
          settings,
          inboundBody: input.inboundBody,
          probe: stripInboundBodyForIntentClassify(
            typeof input.intentClassifyText === 'string' && input.intentClassifyText.trim()
              ? input.intentClassifyText
              : input.inboundBody
          ),
          widgetUiLocale: input.widgetUiLocale,
        })
        if (answer) {
          await cancelPendingAiJobsForConversation(input.conversationId)
          if (answer.zaloHref) {
            void runInstantHumanZaloHandoff({
              conversationId: input.conversationId,
              settings,
              body: answer.body,
              href: answer.zaloHref,
              buttonLabel: 'Nhắn Zalo',
              trigger: { ...input, text: input.intentClassifyText?.trim() || input.inboundBody },
            })
          } else {
            void runInstantConsultPhoneReply({
              conversationId: input.conversationId,
              settings,
              body: answer.body,
              source: `shop_owner_answer_${answer.kind}`,
            })
          }
          const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
          return { show: true, maxWaitMs: typingHi + 10_000 }
        }
      } catch (e) {
        console.warn('[partner-ai-inbound] shop owner answer', e)
      }
    }

    let routeDecision = await classifyPartnerInboundIntent({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      inboundBody: input.inboundBody,
      intentClassifyText: input.intentClassifyText,
      industryKey: partnerGate?.industry_key,
    })
    const probeForLookup = stripInboundBodyForIntentClassify(
      typeof input.intentClassifyText === 'string' && input.intentClassifyText.trim()
        ? input.intentClassifyText
        : input.inboundBody
    )
    const customerPhones = extractCustomerVnMobiles(probeForLookup)
    /** «mình đặt hàng rồi nhé» bị xếp vào nhánh mua: tra đơn cho khách, không mời đặt lại. */
    const saysOrderPlaced =
      partnerGate?.industry_key === 'fashion' &&
      routeDecision?.intent !== 'policy_or_order_support' &&
      inboundTextOnlySaysOrderPlaced(probeForLookup)
    /** «đổi size có mất phí k», «size L như áo đã mua»: không phải hỏi đơn đã đặt. */
    const notOrderAsk = partnerGate?.industry_key === 'fashion' ? classifyNotOrderAsk(probeForLookup) : null
    if (notOrderAsk === 'product' && routeDecision?.intent === 'policy_or_order_support') {
      routeDecision = createPartnerAiRouteDecision('follow_up_current_product', {
        source: 'hard_rule',
        reason: 'not_order_ask',
        confidence: 1,
      })
    }
    const rawOrderStatusAsk =
      !shopOrderAsk && !notOrderAsk && (saysOrderPlaced || inboundTextLooksLikeOrderStatusAsk(probeForLookup))
    const policyWithoutTrack =
      !shopOrderAsk &&
      (notOrderAsk === 'policy' || inboundTextLooksLikeShopPolicyAsk(probeForLookup)) && !rawOrderStatusAsk
    const orderLookupPhoneReply =
      !rawOrderStatusAsk &&
      !policyWithoutTrack &&
      !shopOrderAsk &&
      customerPhones.length > 0 &&
      shopMessageAskedForOrderLookupId(lastShopOutboundBody)
    const orderStatusAsk = rawOrderStatusAsk || orderLookupPhoneReply
    const bareSku = extractBareProductSku(probeForLookup)
    const consultPhone = bareSku ? null : extractConsultCallbackPhone(probeForLookup)
    let inheritedSku: string | null = null
    if (consultPhone && isPgConfigured()) {
      try {
        const recentInbound = await fetchRecentInboundCustomerCareMessageBodiesPg(
          input.conversationId,
          4
        )
        inheritedSku = inheritBareProductSkuFromPriorInbounds(recentInbound)
      } catch (e) {
        console.warn('[partner-ai-inbound] inherit bare sku', e)
      }
    }
    const explicitProductSku = bareSku || inheritedSku
    /** Chưa rõ ý khách, hoặc chưa nói mẫu nào mà khách đang mở trang một mẫu: xét lại khi đã biết mẫu. */
    let threadTurn: ThreadProductTurn | null = null
    if (
      partnerGate?.industry_key === 'fashion' &&
      isPgConfigured() &&
      (normalizeWebLocale(input.widgetUiLocale ?? null) ?? 'vi') === 'vi' &&
      !orderStatusAsk &&
      !policyWithoutTrack &&
      !explicitProductSku &&
      !extractAnchoredPageContextSku(input.inboundBody) &&
      !inboundBodyHasCustomerUploadedImage(input.inboundBody) &&
      !inboundTextHasVisionSelectionHint(input.inboundBody) &&
      routeDecision?.intent !== 'policy_or_order_support' &&
      (routeDecision?.intent !== 'pause_or_close' || textConfirmsClosestPhoto(probeForLookup))
    ) {
      try {
        threadTurn = await planThreadProductTurn({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          messageId: input.messageId,
          text: probeForLookup,
          before: routeDecision?.intent ?? null,
          keepDecision: customerPhones.length > 0 || shopOrderAsk,
        })
        if (threadTurn.decision) routeDecision = threadTurn.decision
      } catch (e) {
        console.warn('[partner-ai-inbound] thread product', e)
      }
    }
    const pageProductSku =
      threadTurn?.product && threadTurn.product.from !== 'talk' ? threadTurn.product.row.sku : null
    const classifiedIntent = routeDecision?.intent ?? null
    const replacesClarifyOnly = classifiedIntent === 'clarify' || routeDecision == null
    const purchaseAsk = inboundTextLooksLikePurchasePickListIntent(probeForLookup)
    /** Bộ phân loại có thể chưa nhận ra, nhất là khi khách hỏi kèm «bao lâu có hàng». */
    if (shopOrderAsk && classifiedIntent !== 'purchase_or_order') {
      routeDecision = createPartnerAiRouteDecision('purchase_or_order', {
        source: 'hard_rule',
        reason: 'asks_shop_to_order',
        confidence: 1,
      })
    }
    const orderRequest = await recordOrderRequest({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      settings,
      text: probeForLookup,
      eligible:
        partnerGate?.industry_key === 'fashion' &&
        shopOrdersOnWeb(settings) &&
        routeDecision?.intent === 'purchase_or_order' &&
        !orderStatusAsk &&
        !policyWithoutTrack,
      productSku: explicitProductSku || extractAnchoredPageContextSku(input.inboundBody) || pageProductSku,
      widgetUiLocale: input.widgetUiLocale,
    })
    let phoneLeadMail: Promise<void> | null = null
    if (customerPhones.length > 0 && !orderRequest) {
      phoneLeadMail = emailPhoneLead({
        partnerId: input.partnerId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        text: probeForLookup,
        phones: customerPhones,
        topic: orderStatusAsk
          ? 'order'
          : policyWithoutTrack || routeDecision?.intent === 'policy_or_order_support'
            ? 'support'
            : 'consult',
        productSku: explicitProductSku || extractAnchoredPageContextSku(input.inboundBody) || pageProductSku,
      })
    }
    const phoneConsultReply = phoneLeadShouldTakeConsultReply({
      hasPhone: customerPhones.length > 0 && !orderRequest,
      orderStatusAsk,
      policyAsk: policyWithoutTrack,
      purchaseAsk,
      clarifyOnly:
        replacesClarifyOnly ||
        (partnerGate?.industry_key === 'fashion' &&
          routeDecision?.intent !== 'policy_or_order_support' &&
          textIsOnlyPhoneContact(probeForLookup)),
    })
    const anchoredPageContextSku = extractAnchoredPageContextSku(input.inboundBody)
    const bareSkuBranch =
      Boolean(explicitProductSku) && replacesClarifyOnly && !orderStatusAsk && !policyWithoutTrack && !phoneConsultReply
    const pageContextSkuBranch =
      !bareSkuBranch &&
      Boolean(anchoredPageContextSku) &&
      replacesClarifyOnly &&
      !orderStatusAsk &&
      !policyWithoutTrack &&
      !phoneConsultReply
    if (phoneConsultReply) {
      routeDecision = createPartnerAiRouteDecision('clarify', {
        source: 'hard_rule',
        reason: 'consult_phone_zalo',
        confidence: 1,
        ctaStrategy: 'no_cta',
      })
    } else {
      routeDecision = resolvePartnerAiFinalRouteDecision({
        classified: routeDecision,
        orderStatusAsk,
        policyAsk: policyWithoutTrack,
        followUpHeuristic: inboundTextLooksLikeFollowUpConsultHeuristic(probeForLookup),
        explicitProductSku: bareSkuBranch ? explicitProductSku : null,
        anchoredPageContextSku: pageContextSkuBranch ? anchoredPageContextSku : null,
      })
    }
    const shopZalo =
      customerPhones.length > 0 && !orderStatusAsk && !policyWithoutTrack && !purchaseAsk
        ? zaloContactFromShopGuidance(settings.product_consultation_context)
        : null
    try {
      await mergeCustomerCareMessageRawPayloadPatchPg(
        input.messageId,
        { ...partnerAiRouteDecisionToPayload(routeDecision), ...(threadTurn?.payload ?? {}) }
      )
      if (bareSkuBranch && inheritedSku) {
        await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, {
          page_context: { sku: inheritedSku, source: 'explicit_sku_consult' },
          ...(consultPhone ? { consult_callback_phone: consultPhone } : {}),
        })
      }
      if (shopZalo && !phoneConsultReply) {
        await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, {
          phone_lead_zalo: {
            customer_phone: customerPhones[0],
            zalo_dial: shopZalo.dial,
            zalo_href: shopZalo.href,
          },
        })
      }
    } catch (e) {
      console.warn('[partner-ai-inbound] final route payload', e)
    }
    if (phoneConsultReply) {
      let phoneLocale = normalizeWebLocale(input.widgetUiLocale ?? null)
      if (input.channel === 'widget' && phoneLocale === null && isPgConfigured()) {
        try {
          const raw = await fetchConversationUiLocaleFromPg(input.conversationId)
          phoneLocale = normalizeWebLocale(raw ?? null)
        } catch {
          phoneLocale = null
        }
      }
      let phoneGender: GuestProfileGender | null = null
      try {
        const conv = await fetchCustomerCareConversationByIdPg(input.conversationId)
        phoneGender = await fetchGuestGenderForPartnerConsultCachePg(conv?.linked_user_id)
      } catch (e) {
        console.warn('[partner-ai-inbound] consult phone gender', e)
      }
      await cancelPendingAiJobsForConversation(input.conversationId)
      if (partnerGate?.industry_key === 'fashion' && (phoneLocale ?? 'vi') === 'vi' && isPgConfigured()) {
        const prior = threadTurn?.prior ?? []
        const threadAddress = resolveCustomerAddress({
          messages: prior,
          latestCustomerMessage: probeForLookup,
          product: threadTurn?.product?.row,
        })
        void phoneLeadStaffTold({ mail: phoneLeadMail, messageId: input.messageId, phone: customerPhones[0] || '', prior }).then((staffTold) => {
          const reply = buildPhoneLeadReply({
            phone: customerPhones[0] || '',
            staffTold,
            sku: explicitProductSku || extractAnchoredPageContextSku(input.inboundBody) || threadTurn?.product?.row.sku || null,
            shopDial: shopReportedUnreachable(prior)
              ? null
              : zaloContactFromShopGuidance(settings.product_consultation_context).dial,
          })
          return runInstantConsultPhoneReply({
            conversationId: input.conversationId,
            settings,
            source: 'consult_phone_zalo',
            body: phoneGender ? enforceConfiguredGenderAddressing(reply, phoneGender) : applyCustomerAddress(reply, threadAddress),
          })
        })
        const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
        return { show: true, maxWaitMs: typingHi + 20_000 }
      }
      void runInstantConsultPhoneReply({
        conversationId: input.conversationId,
        settings,
        source: 'consult_phone_zalo',
        body: enforceConfiguredGenderAddressing(
          formatCustomerPhoneLeadReply({
            phone: customerPhones[0] || '',
            zaloDial: shopZalo?.dial,
            zaloHref: shopZalo?.href,
            sku: inheritedSku,
            locale: phoneLocale,
          }),
          phoneGender
        ),
      })
      const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
      return { show: true, maxWaitMs: typingHi + 10_000 }
    }

    /** Chưa rõ mẫu nào (vừa gửi ảnh, chưa chọn): ghi số, xin mã mẫu, không để AI tự nhận một mẫu. */
    if (orderRequest && !orderRequest.hasProduct) {
      await cancelPendingAiJobsForConversation(input.conversationId)
      void runInstantConsultPhoneReply({
        conversationId: input.conversationId,
        settings,
        source: 'order_request_need_product',
        body: buildOrderRequestWithoutProductReply({
          request: orderRequest.request,
          guidance: settings.product_consultation_context,
          lastShopBody: lastShopOutboundBody,
          shopDial: zaloContactFromShopGuidance(settings.product_consultation_context).dial,
        }),
      })
      const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
      return { show: true, maxWaitMs: typingHi + 10_000 }
    }

    const skipFaq = inboundTextHasVisionSelectionHint(input.inboundBody)
    let faqLocale = normalizeWebLocale(input.widgetUiLocale ?? null)
    if (input.channel === 'widget' && faqLocale === null && isPgConfigured()) {
      try {
        const raw = await fetchConversationUiLocaleFromPg(input.conversationId)
        faqLocale = normalizeWebLocale(raw ?? null)
      } catch {
        faqLocale = null
      }
    }

    /** Shop thời trang: «không đặt được trên web» ngay sau tư vấn SP — hướng dẫn Mua trong chat + thẻ (ưu tiên trước FAQ). */
    if (
      partnerGate?.industry_key === 'fashion' &&
      !skipFaq &&
      isPgConfigured()
    ) {
      const probeForCantOrder = stripInboundBodyForIntentClassify(
        typeof input.intentClassifyText === 'string' && input.intentClassifyText.trim()
          ? input.intentClassifyText
          : input.inboundBody
      )
      if (probeForCantOrder.trim().length > 0 && inboundTextLooksLikeCannotOrderOnWebIntent(probeForCantOrder)) {
        try {
          const twoBefore = await fetchTwoCareMessagesImmediatelyBeforePg(
            input.conversationId,
            input.messageId
          )
          if (twoBefore && precedingPairHasFashionProductAdvice(twoBefore)) {
            const cards = await resolveChatOrderFollowupCards(input.partnerId, input.conversationId, twoBefore)
            if (cards.length > 0) {
              await cancelPendingAiJobsForConversation(input.conversationId)
              void runInstantChatOrderFollowup({
                partnerId: input.partnerId,
                conversationId: input.conversationId,
                settings,
                cards,
                uiLocale: faqLocale ? String(faqLocale) : input.widgetUiLocale ?? null,
              })
              const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
              return { show: true, maxWaitMs: typingHi + 10_000 }
            }
          }
        } catch (e) {
          console.warn('[partner-ai-inbound] fashion chat order follow-up', e)
        }
      }
    }

    const skipPurchasePickBranch = skipFaq
    let pickUiLocale = normalizeWebLocale(input.widgetUiLocale ?? null)
    if (input.channel === 'widget' && pickUiLocale === null && isPgConfigured()) {
      try {
        const raw = await fetchConversationUiLocaleFromPg(input.conversationId)
        pickUiLocale = normalizeWebLocale(raw ?? null)
      } catch {
        pickUiLocale = null
      }
    }
    /** Ảnh khách + ý mua: chỉ carousel vector theo ảnh (`widget-guest-post`), không gộp list «đã bấm Tư vấn». */
    const skipPurchasePickForCustomerImage =
      input.channel === 'widget' && inboundBodyHasCustomerUploadedImage(input.inboundBody)
    let boundOrder = null as ReturnType<typeof findLatestBoundOrderSnapshot>
    let transcriptLines: Awaited<ReturnType<typeof fetchCustomerCareTranscriptLinesFromPg>> = null
    if (isPgConfigured()) {
      try {
        transcriptLines = await fetchCustomerCareTranscriptLinesFromPg(input.conversationId, 16)
        boundOrder = findLatestBoundOrderSnapshot(transcriptLines ?? [])
      } catch (e) {
        console.warn('[partner-ai-inbound] bound order transcript', e)
      }
    }
    const photoConsultAfterGuestImage =
      previousInboundHasCustomerUploadedImage(transcriptLines ?? []) &&
      (inboundTextLooksLikeConsultThisPhotoItem(probeForLookup) ||
        inboundTextLooksLikeAskSkuOfThisPhotoItem(probeForLookup))
    const switchOffBound = Boolean(
      boundOrder &&
        (inboundTextSwitchesOffBoundOrder(probeForLookup, boundOrder) ||
          inboundBodyHasCustomerUploadedImage(input.inboundBody) ||
          photoConsultAfterGuestImage)
    )
    const activeBound = boundOrder && !switchOffBound ? boundOrder : null
    const depositAsk = inboundTextLooksLikeDepositConfirmAsk(probeForLookup)
    const variantAsk = Boolean(activeBound && !notOrderAsk && inboundTextLooksLikeBoundOrderVariantFollowUp(probeForLookup))
    const followsBound = Boolean(activeBound && !notOrderAsk && inboundTextFollowsBoundOrder(probeForLookup, activeBound))
    const boundProductFollowUp =
      Boolean(activeBound) &&
      !policyWithoutTrack &&
      !notOrderAsk &&
      inboundTextLooksLikeFollowUpConsultHeuristic(probeForLookup) &&
      !depositAsk &&
      !variantAsk &&
      !orderStatusAsk

    if (
      activeBound &&
      boundProductFollowUp &&
      partnerAiIntentAllowsProductContext(routeDecision.intent)
    ) {
      const sku = firstBoundOrderSku(activeBound)
      try {
        await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, {
          bound_order: activeBound,
          ...(sku
            ? { page_context: { sku, source: 'product_card_consult' } }
            : {}),
        })
      } catch (e) {
        console.warn('[partner-ai-inbound] bound order product follow-up payload', e)
      }
    }

    const orderLeadDays =
      partnerGate?.industry_key === 'fashion'
        ? shopLeadDaysFromGuidance(settings.product_consultation_context)
        : null
    const orderTimingFor = (hit: Parameters<typeof resolveOrderTimingReply>[0]['hit']) =>
      pickUiLocale && pickUiLocale !== 'vi'
        ? Promise.resolve(null)
        : resolveOrderTimingReply({
            partnerId: input.partnerId,
            conversationId: input.conversationId,
            hit,
            lead: orderLeadDays,
            guidance: settings.product_consultation_context,
            customerText: probeForLookup,
          })
    /** Nhân viên đã báo ngày gửi thì câu tra đơn theo lời đó, không đọc khoảng ngày chung. */
    const followStaffShipping = async (
      body: string,
      hit: Parameters<typeof resolveOrderTimingReply>[0]['hit'],
      timingPayload: Record<string, unknown> | undefined
    ): Promise<string> => {
      if (partnerGate?.industry_key !== 'fashion' || (pickUiLocale && pickUiLocale !== 'vi')) return body
      const said = staffShippingForOrder(
        staffWordsFromChat((await fetchCustomerCareTranscriptLinesFromPg(input.conversationId, 60)) ?? []),
        { ...hit, finished: orderLooksFinished(`${hit.status} ${hit.statusLabel} ${hit.emsStatus}`) }
      )
      return said ? sayStaffShipping(body, said, { emailed: Boolean(timingPayload?.late_order_notified) }) : body
    }
    /** «Còn phải chờ lâu ko» sau khi đã tra đơn: trả đúng ngày đặt, khoảng dự kiến, không đọc lại cả đơn. */
    if (activeBound && orderLeadDays && inboundTextAsksHowLongForPlacedOrder(probeForLookup)) {
      try {
        const live = await lookupPartnerShippingFromPg(input.partnerId, {
          type: 'order_code',
          value: activeBound.order_code,
        })
        const timing = live?.ok ? await orderTimingFor(live.hit) : null
        if (live?.ok && timing) {
          await cancelPendingAiJobsForConversation(input.conversationId)
          void runInstantShippingLookupReply({
            conversationId: input.conversationId,
            settings,
            body: await followStaffShipping(formatOrderWaitReply(live.hit, timing.line), live.hit, timing.payload),
            boundOrder: snapshotFromShippingHit(live.hit, activeBound.source),
            extraPayload: timing.payload,
          })
          const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
          return { show: true, maxWaitMs: typingHi + 10_000 }
        }
      } catch (e) {
        console.warn('[partner-ai-inbound] order wait reply', e)
      }
    }

    /** Đổi màu, đổi mẫu cho đơn đã đặt: chuyển Zalo để nhân viên kiểm tra. Đơn đã nhận hoặc hủy giữ luồng cũ. */
    const orderChangeAllowed =
      partnerGate?.industry_key === 'fashion' && (!pickUiLocale || pickUiLocale === 'vi')
    if (
      orderChangeAllowed &&
      inboundTextAsksToChangePlacedOrder(probeForLookup, Boolean(boundOrder)) &&
      !(boundOrder && orderLooksFinished(`${boundOrder.status} ${boundOrder.status_label}`))
    ) {
      try {
        const extras = await fetchMessagingPartnerShopTrackingExtrasFromPg(input.partnerId)
        const change = buildOrderChangeAnswer({
          guidance: settings.product_consultation_context,
          zaloHref: resolvePartnerShopZaloClickUrl({
            zaloOpen: 'personal',
            zaloPersonalUrl: extras.zalo_personal_url,
          }),
          orderCode: boundOrder?.order_code,
        })
        if (change) {
          await cancelPendingAiJobsForConversation(input.conversationId)
          const emailed = await emailPlacedOrderVariantChange({
            partnerId: input.partnerId,
            conversationId: input.conversationId,
            messageId: input.messageId,
            text: probeForLookup,
            guidance: settings.product_consultation_context,
            order: boundOrder,
          })
          void runInstantHumanZaloHandoff({
            conversationId: input.conversationId,
            settings,
            body: emailed ? `Dạ em đã ghi lại và báo nhân viên shop ạ. ${change.body.replace(/^Dạ đơn/u, 'Đơn')}` : change.body,
            href: change.zaloHref,
            buttonLabel: 'Nhắn Zalo',
            onceKey: 'order_change',
            trigger: { ...input, text: probeForLookup },
          })
          const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
          return { show: true, maxWaitMs: typingHi + 10_000 }
        }
      } catch (e) {
        console.warn('[partner-ai-inbound] order change', e)
      }
    }

    const skipPurchasePickForAfterSales =
      routeDecision?.intent === 'policy_or_order_support' ||
      orderStatusAsk ||
      policyWithoutTrack ||
      followsBound ||
      variantAsk ||
      depositAsk ||
      Boolean(activeBound && boundProductFollowUp)
    const allowPhoneLookup =
      !activeBound && !policyWithoutTrack && (orderStatusAsk || followsBound || depositAsk)
    let shippingQuery = extractShippingLookupQuery(probeForLookup, {
      allowPhone: allowPhoneLookup,
    })
    if (
      activeBound &&
      !boundProductFollowUp &&
      !policyWithoutTrack &&
      (followsBound || orderStatusAsk || depositAsk || variantAsk)
    ) {
      shippingQuery = { type: 'order_code', value: activeBound.order_code }
    }
    if (!shippingQuery && allowPhoneLookup && isPgConfigured()) {
      try {
        const recentInbound = await fetchRecentInboundCustomerCareMessageBodiesPg(
          input.conversationId,
          8
        )
        shippingQuery = extractShippingLookupQueryFromThread(recentInbound, {
          allowPhone: true,
        })
      } catch (e) {
        console.warn('[partner-ai-inbound] shipping lookup thread phone', e)
      }
    }
    if (
      !boundProductFollowUp &&
      !policyWithoutTrack &&
      shippingQuery &&
      (orderStatusAsk || depositAsk || variantAsk || followsBound) &&
      (allowPhoneLookup || shippingQuery.type !== 'phone')
    ) {
      try {
        const live = await lookupPartnerShippingFromPg(input.partnerId, shippingQuery)
        if (live) {
          await cancelPendingAiJobsForConversation(input.conversationId)
          const snap = live.ok
            ? snapshotFromShippingHit(live.hit, activeBound?.source ?? 'shipping_lookup')
            : null
          /** Thư báo khách để số đang chờ 1 phút: ghi mã đơn vừa tra ra vào tiêu đề. */
          if (phoneLeadMail) {
            await Promise.race([phoneLeadMail, sleep(2_000)])
            if (live.ok) {
              void addFoundOrderToPhoneLeadEmail({
                messageId: input.messageId,
                orderCode: live.hit.orderCode,
                statusLabel: live.hit.statusLabel || live.hit.status,
              })
            }
          }
          if (snap) {
            try {
              await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, { bound_order: snap })
            } catch (e) {
              console.warn('[partner-ai-inbound] bind order after lookup', e)
            }
          }
          let body: string
          let timingPayload: Record<string, unknown> = {}
          if (!live.ok) {
            body = formatShippingLookupMissReply(shippingQuery, live, pickUiLocale)
          } else if (
            depositAsk &&
            (activeBound?.source === 'bank_transfer_receipt' || snap?.source === 'bank_transfer_receipt')
          ) {
            body = withShopLeadDays(
              formatBoundOrderDepositConfirmReply(live.hit, { uiLocale: pickUiLocale }),
              orderLeadDays
            )
          } else if (variantAsk) {
            body = formatBoundOrderRecapReply(live.hit, { uiLocale: pickUiLocale })
          } else {
            const timing = await orderTimingFor(live.hit)
            timingPayload = timing?.payload ?? {}
            body = withShopLeadDays(
              formatShippingLookupCustomerReply(live.hit, pickUiLocale, timing?.line),
              orderLeadDays
            )
          }
          if (live.ok && !variantAsk) body = await followStaffShipping(body, live.hit, timingPayload)
          /** Khách vừa xin đổi màu, mẫu rồi mới gửi mã đơn: nhắc lại đúng việc đó, không chỉ đọc tình trạng. */
          if (
            live.ok &&
            orderChangeAllowed &&
            !orderLooksFinished(`${live.hit.status} ${live.hit.statusLabel} ${live.hit.emsStatus}`) &&
            (transcriptLines ?? [])
              .filter((line) => line.direction === 'inbound')
              .slice(-4)
              .some((line) => inboundTextAsksToChangePlacedOrder(line.body, false))
          ) {
            const change = buildOrderChangeAnswer({
              guidance: settings.product_consultation_context,
              orderCode: live.hit.orderCode,
            })
            if (change && !activeBound) {
              await emailPlacedOrderVariantChange({
                partnerId: input.partnerId,
                conversationId: input.conversationId,
                messageId: input.messageId,
                text: probeForLookup,
                guidance: settings.product_consultation_context,
                order: snap,
              })
            }
            if (change) body = `${body}\n${dropUnreachableShopDial(change.body.replace(/^Dạ đơn/u, 'Đơn').replace(/anh\/chị/giu, (m) => (m[0] === 'A' ? 'Chị' : 'chị')), shopReportedUnreachable(transcriptLines ?? []), zaloContactFromShopGuidance(settings.product_consultation_context).dial)}`
          }
          void runInstantShippingLookupReply({
            conversationId: input.conversationId,
            settings,
            body,
            boundOrder: snap,
            extraPayload: timingPayload,
          })
          const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
          return { show: true, maxWaitMs: typingHi + 10_000 }
        }
      } catch (e) {
        console.warn('[partner-ai-inbound] shipping lookup', e)
      }
    }
    if (orderStatusAsk && !shippingQuery && !activeBound) {
      await cancelPendingAiJobsForConversation(input.conversationId)
      void runInstantShippingLookupReply({
        conversationId: input.conversationId,
        settings,
        body: formatShippingLookupNeedIdReply(pickUiLocale),
      })
      const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
      return { show: true, maxWaitMs: typingHi + 10_000 }
    }
    const skipPurchasePickForConsultFollowUp =
      routeDecision?.source === 'ai_classifier' &&
      routeDecision.intent === 'follow_up_current_product' &&
      routeDecision.salesStage !== 'purchase_ready'
    if (
      !skipPurchasePickBranch &&
      !skipPurchasePickForCustomerImage &&
      !skipPurchasePickForAfterSales &&
      !skipPurchasePickForConsultFollowUp &&
      /** Shop đặt trên web: AI đọc câu khách chốt rồi trả lời, không gửi câu mẫu kèm 30 thẻ cũ. */
      !shopOrdersOnWeb(settings) &&
      inboundTextLooksLikePurchasePickListIntent(input.inboundBody)
    ) {
      const cards = await buildPurchasePickListCardsFromConversation(input.partnerId, input.conversationId)
      if (cards.length > 0) {
        await cancelPendingAiJobsForConversation(input.conversationId)
        void runInstantPurchasePickList({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          settings,
          body: purchasePickListMessageBody(pickUiLocale),
          cards,
        })
        const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
        return { show: true, maxWaitMs: typingHi + 10_000 }
      }
    }

    /** Gửi ảnh, chưa chọn mẫu gần giống nào mà nhắn «mua đôi này»: hỏi mẫu nào, AI không tự chọn thay. */
    const awaitingPhotoPick =
      !skipPurchasePickBranch &&
      !skipPurchasePickForCustomerImage &&
      !skipPurchasePickForAfterSales &&
      shopOrdersOnWeb(settings) &&
      routeDecision?.intent === 'purchase_or_order' &&
      !explicitProductSku &&
      !anchoredPageContextSku &&
      !pageProductSku &&
      (pickUiLocale === null || pickUiLocale === 'vi') &&
      inboundTextLooksLikePurchasePickListIntent(input.inboundBody)
        ? lastShopLineAwaitingPhotoPick(transcriptLines)
        : null
    if (awaitingPhotoPick) {
      await cancelPendingAiJobsForConversation(input.conversationId)
      void runInstantConsultPhoneReply({
        conversationId: input.conversationId,
        settings,
        body: buildPhotoPickBeforeBuyReply(awaitingPhotoPick.body),
        source: 'photo_pick_before_buy',
      })
      const typingHi = Math.max(settings.typing_pause_min_ms, settings.typing_pause_max_ms)
      return { show: true, maxWaitMs: typingHi + 10_000 }
    }

    // Gộp burst: nếu khách nhắn dày trong thời gian ngắn, chỉ giữ job mới nhất.
    const mergeDelay = burstMergeDelaySec(input.channel)
    if (mergeDelay > 0) {
      await cancelPendingAiJobsForConversation(input.conversationId)
    }
    const configuredDelay =
      input.channel === 'widget'
        ? 0
        : Math.max(5, Math.min(30, settings.reply_delay_seconds ?? 20))
    const exactSchedule =
      input.scheduleAiAfterSeconds != null && Number.isFinite(input.scheduleAiAfterSeconds)
    let delaySec: number
    let visionFastFallback: boolean
    if (exactSchedule) {
      delaySec = Math.max(0, Math.min(120, Math.floor(Number(input.scheduleAiAfterSeconds))))
      visionFastFallback = delaySec === 0
    } else {
      visionFastFallback = input.capReplyDelaySeconds !== undefined
      delaySec = visionFastFallback
        ? Math.min(configuredDelay, Math.max(0, input.capReplyDelaySeconds ?? 0))
        : configuredDelay
      if (mergeDelay > 0) {
        delaySec = Math.max(delaySec, mergeDelay)
      }
    }
    const runAt = new Date(Date.now() + delaySec * 1000).toISOString()
    let scheduled = false
    if (isPgConfigured()) {
      try {
        const ins = await insertPartnerAiJobPg({
          partnerId: input.partnerId,
          conversationId: input.conversationId,
          triggerMessageId: input.messageId,
          runAtIso: runAt,
        })
        scheduled = Boolean(ins?.id)
      } catch (e) {
        console.warn('[partner-ai] schedule job PG failed', e)
      }
    }
    if (!scheduled) {
      console.error('[partner-ai] schedule job: Postgres insert failed')
      return { show: false }
    }

    if (!input.skipEagerBatchRun) {
      try {
        await runMessagingPartnerAiJobBatch(15)
      } catch (e) {
        console.error('[partner-ai] eager batch after schedule', e)
      }
    }

    const scheduledWake =
      process.env.MESSAGING_PARTNER_AI_INLINE_WAKE !== '0' &&
      (process.env.NODE_ENV === 'development' ||
        process.env.MESSAGING_PARTNER_AI_DEV_WAKE === '1' ||
        process.env.MESSAGING_PARTNER_AI_INLINE_WAKE === '1' ||
        process.env.NODE_ENV === 'production')
    if (scheduledWake) {
      const ms = Math.min(delaySec * 1000 + 2500, 900_000)
      setTimeout(() => {
        void (async () => {
          try {
            await runMessagingPartnerAiJobBatch(15)
          } catch (e) {
            console.error('[partner-ai] scheduled wake batch', e)
          }
        })()
      }, ms)
    }

    const maxWaitMs = visionFastFallback
      ? Math.min(Math.max(delaySec * 1000 + 52_000, 72_000), 4 * 60 * 1000)
      : Math.min(Math.max(delaySec * 1000 + 35_000, 60_000), 6 * 60 * 1000)
    return { show: true, maxWaitMs }
  } catch (e) {
    console.error('[partner-ai] inbound hook', e)
    return { show: false }
  }
}
