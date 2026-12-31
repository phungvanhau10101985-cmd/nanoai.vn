import { fetchCustomerCareTranscriptLinesFromPg, fetchOutboundPayloadsAndBodiesNewestFirstPg } from '@/lib/db/customer-care-pg'
import { recentCustomerLines } from '@/lib/messaging/partner-ai-order-request'
import { emailShopAdminsLateOrder, extractCustomerVnMobiles, zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import type { ShopLeadDays } from '@/lib/messaging/partner-ai-shop-answer-rules'
import { activeOrderTiming, formatOrderTimingLine } from '@/lib/messaging/partner-order-lateness'
import type { PartnerShippingLookupHit } from '@/lib/messaging/partner-shipping-lookup'

export type OrderTimingReply = {
  line: string
  /** Gắn vào tin gửi khách để cùng ngày không gửi lại mail báo shop. */
  payload: { late_order_notified?: string }
}

function payloadNoticeKey(raw: unknown): string {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ''
  const value = (raw as { late_order_notified?: unknown }).late_order_notified
  return typeof value === 'string' ? value : ''
}

/** Câu ngày đặt / đơn chậm. Đơn quá hạn thì báo mail shop trước, mỗi đơn một lần mỗi ngày trong hội thoại. */
export async function resolveOrderTimingReply(input: {
  partnerId: string
  conversationId: string
  hit: PartnerShippingLookupHit
  lead: ShopLeadDays | null
  guidance: string | null | undefined
  customerText: string
}): Promise<OrderTimingReply | null> {
  const timing = activeOrderTiming(input.hit, input.lead)
  if (!timing) return null
  if (!timing.late) return { line: formatOrderTimingLine(timing), payload: {} }
  const code = input.hit.orderCode
  const vnDate = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)
  const key = `${code}@${vnDate}`
  const recent = await fetchOutboundPayloadsAndBodiesNewestFirstPg(input.conversationId, 40)
  const already = recent.some((row) => payloadNoticeKey(row.raw_payload) === key)
  const shopDial = zaloContactFromShopGuidance(input.guidance).dial
  const customerLines = already
    ? []
    : recentCustomerLines((await fetchCustomerCareTranscriptLinesFromPg(input.conversationId, 40)) ?? [])
  if (!customerLines.length) customerLines.push(input.customerText)
  const phones = [...new Set(customerLines.flatMap(extractCustomerVnMobiles))].filter((phone) => phone !== shopDial)
  const shopNotified =
    already ||
    (await emailShopAdminsLateOrder({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      orderCode: code,
      orderedLabel: timing.orderedLabel,
      daysSinceOrder: timing.daysSinceOrder,
      statusLabel: input.hit.statusLabel || input.hit.status,
      phones,
      customerLines,
      noticeKey: key,
    }))
  return {
    line: formatOrderTimingLine(timing, {
      shopNotified,
      zaloDial: shopDial,
    }),
    payload: shopNotified ? { late_order_notified: key } : {},
  }
}
