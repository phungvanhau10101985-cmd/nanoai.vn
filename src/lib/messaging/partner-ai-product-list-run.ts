import { fetchCustomerCareMessageByIdPg, fetchCustomerCareTranscriptLinesFromPg } from '@/lib/db/customer-care-pg'
import { fetchPartnerInventoryRowByComparableSkuFromPg } from '@/lib/db/messaging-partner-inventory-pg'
import { fetchMessagingPartnerByIdFromPg } from '@/lib/db/messaging-partners-pg'
import { fetchInventoryRowsSimilarToAnchorProductImage } from '@/lib/messaging/partner-gemini-image-search'
import type { PartnerAiRouteIntent } from '@/lib/messaging/partner-ai-intent-router'
import { fetchLastConsultedInventoryRowFromConversationPg } from '@/lib/messaging/partner-ai-last-consulted-inventory'
import { deepseekPartnerChat } from '@/lib/messaging/partner-ai-llm'
import {
  asksAboutListJustSent,
  buildProductNeedPrompt,
  buildProductPickPrompt,
  listCandidates,
  missingProductReply,
  needWithoutGuessedGender,
  parseProductNeed,
  parseProductPick,
  sentProductSkus,
  textIsBareProductType,
} from '@/lib/messaging/partner-ai-product-list'
import { aiProductCardsFromPayload } from '@/lib/messaging/partner-ai-product-cards'
import { customerRequiresCombinationLock } from '@/lib/messaging/partner-ai-purchase-intent'
import { resolveCustomerAddress, type CustomerAddress } from '@/lib/messaging/partner-ai-reply-consistency'
import { recentTalkedSku } from '@/lib/messaging/partner-ai-thread-product'
import {
  fetchInventoryRowsByExplicitSku,
  fetchInventoryRowsForPartnerAi,
} from '@/lib/messaging/partner-inventory-ai-search'
import { fetchInventoryRowsBySemanticTextForPartnerAi } from '@/lib/messaging/partner-inventory-text-embedding'
import type { Database } from '@/types/database.types'

type InvRow = Database['public']['Tables']['messaging_partner_inventory']['Row']

export type ProductListReply = {
  rows: InvRow[]
  message: string
  address: CustomerAddress | null
  /** Ghi vào tin gửi đi để xem lại shop đã hiểu khách cần gì. */
  note: Record<string, unknown>
}

const CALL_TIMEOUT_MS = 20_000

async function ask(prompt: { system: string; user: string }, feature: string, maxTokens: number): Promise<string | null> {
  const res = await Promise.race([
    deepseekPartnerChat(prompt.system, prompt.user, { feature, userId: null, temperature: 0.1, maxTokens }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), CALL_TIMEOUT_MS)),
  ])
  return res && !res.error && res.text ? res.text : null
}

function wrongGender(row: InvRow, gender: string): boolean {
  const name = row.name.normalize('NFC')
  const male = /(?<!\p{L})nam(?!\p{L})/iu.test(name.replace(/miền\s+nam|việt\s+nam/giu, ''))
  const female = /(?<!\p{L})nữ(?!\p{L})/iu.test(name)
  return gender === 'nam' ? female && !male : gender === 'nữ' ? male && !female : false
}

async function searchRows(partnerId: string, query: string, gender: string): Promise<InvRow[]> {
  const rows = await fetchInventoryRowsBySemanticTextForPartnerAi(partnerId, query, 50)
  const found = rows.length ? rows : await fetchInventoryRowsForPartnerAi(partnerId, query)
  return found.filter((row) => !wrongGender(row, gender))
}

/**
 * Khách xin mẫu khác hoặc tìm loại hàng: danh sách mẫu đúng điều kiện, chưa gửi lần nào, kèm câu trả lời.
 * Trả null thì dùng cách gửi danh sách cũ.
 */
export async function planProductListReply(input: {
  partnerId: string
  conversationId: string
  messageId: string
  text: string
  rawPayload: unknown
  intent: PartnerAiRouteIntent | null
  profileGender: string | null
}): Promise<ProductListReply | null> {
  const maybeAboutList = input.intent === 'follow_up_current_product'
  const bareType = input.intent === 'clarify' && textIsBareProductType(input.text)
  if (input.intent !== 'similar_alternatives' && input.intent !== 'new_product_search' && !bareType && !maybeAboutList) {
    return null
  }
  if (!input.text.trim() || customerRequiresCombinationLock(input.text)) return null
  try {
    const partner = await fetchMessagingPartnerByIdFromPg(input.partnerId)
    if (partner?.industry_key !== 'fashion') return null
    const pageContext = (input.rawPayload as { page_context?: { sku?: unknown } } | null)?.page_context
    const named = await fetchInventoryRowsByExplicitSku(input.partnerId, input.text)
    /** Đã rõ một mẫu thì tư vấn mẫu đó, không gửi danh sách. */
    if (input.intent !== 'similar_alternatives' && (pageContext || named.length)) return null

    const [stored, current] = await Promise.all([
      fetchCustomerCareTranscriptLinesFromPg(input.conversationId, 40),
      fetchCustomerCareMessageByIdPg(input.messageId),
    ])
    const lines = (stored ?? []).filter((line) => !current || line.created_at < current.created_at)
    if (maybeAboutList && !asksAboutListJustSent(lines, input.text)) return null
    const sent = sentProductSkus(lines)
    const pageSku = typeof pageContext?.sku === 'string' ? pageContext.sku : null
    const talkedSku = pageSku ?? recentTalkedSku(lines)
    const anchor =
      named[0] ??
      (talkedSku ? await fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, talkedSku) : null) ??
      (sent.lastList.length
        ? null
        : await fetchLastConsultedInventoryRowFromConversationPg(input.partnerId, input.conversationId))

    const address = resolveCustomerAddress({ messages: lines, latestCustomerMessage: input.text, product: anchor })
    const needText = await ask(
      buildProductNeedPrompt({ anchor, lines, text: input.text, profileGender: input.profileGender }),
      'messaging-product-need',
      500
    )
    const read = needText ? parseProductNeed(needText) : null
    if (!read) return null
    if (maybeAboutList) read.amongSent = true
    const need = needWithoutGuessedGender(read, [
      input.profileGender ? 'nam nữ' : '',
      input.text,
      anchor?.name ?? '',
      ...lines.flatMap((line) =>
        line.direction === 'inbound' ? [line.body] : aiProductCardsFromPayload(line.raw_payload).map((c) => c.name)
      ),
    ])
    if (need.kind === 'missing') {
      return anchor || sent.lastList.length
        ? null
        : { rows: [], message: missingProductReply(), address, note: { kind: 'missing' } }
    }

    const [alike, listed, searched] = await Promise.all([
      input.intent === 'similar_alternatives' && anchor && !need.amongSent
        ? fetchInventoryRowsSimilarToAnchorProductImage(input.partnerId, anchor, { limit: 20 })
        : ([] as InvRow[]),
      need.amongSent
        ? Promise.all(
            sent.lastList.slice(0, 20).map((sku) => fetchPartnerInventoryRowByComparableSkuFromPg(input.partnerId, sku))
          )
        : ([] as Array<InvRow | null>),
      Promise.all(need.queries.map((query) => searchRows(input.partnerId, query, need.gender))),
    ])
    const candidates = listCandidates<InvRow>({
      groups: [
        listed.filter((row): row is InvRow => Boolean(row)),
        ...searched,
        alike.filter((row) => !wrongGender(row, need.gender)),
      ],
      sent: sent.all,
      anchorId: anchor?.id ?? null,
      need,
      text: input.text,
    })
    if (!candidates.length) return null
    const picked = await ask(
      buildProductPickPrompt({ need, anchor, candidates, lines, text: input.text }),
      'messaging-product-pick',
      700
    )
    const pick = picked ? parseProductPick(picked, candidates) : null
    if (!pick) return null
    return {
      rows: pick.rows,
      message: pick.message,
      address,
      note: { kind: 'list', found: pick.found, conditions: need.conditions, queries: need.queries },
    }
  } catch (e) {
    console.warn('[product-list] plan', e)
    return null
  }
}
