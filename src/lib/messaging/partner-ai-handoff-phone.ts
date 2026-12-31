import type { Json } from '@/types/database.types'
import { fetchOrderPhoneHistoryPg } from '@/lib/db/messaging-order-phone-ask-pg'
import { fetchMessagingPartnerByIdFromPg } from '@/lib/db/messaging-partners-pg'
import { customerAddressWord } from '@/lib/messaging/partner-ai-order-request'
import { extractCustomerVnMobiles, zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'

export const ASKS_PHONE_RE = /(?:để\s+lại|cho\s+(?:em|shop)(?:\s+xin)?|xin|gửi)[^.!?\n]{0,24}(?:số|sđt)|0\d{9}[^.!?\n]{0,40}(?:gọi|liên\s*hệ)|(?:gọi|liên\s*hệ|nhận)[^.!?\n]{0,16}số\s+0\d{9}/iu

/** Tin đang giao việc cho nhân viên: có nút Zalo, hoặc nói nhân viên sẽ xem, sẽ trả lời. */
export function replyHandsToStaff(body: string, rawPayload: Json): boolean {
  if ((rawPayload as { zalo_personal_open?: unknown } | null)?.zalo_personal_open) return true
  return /báo\s+(?:lại\s+)?(?:cho\s+)?nhân\s+viên|nhân\s+viên(?:\s+shop)?\s+(?:sẽ|xem|kiểm\s+tra|đo|tìm|trả\s+lời|liên\s+hệ|gọi|lên\s+đơn|đối\s+chiếu|hỗ\s+trợ|tư\s+vấn)/iu.test(body)
}

type Deps = {
  history: typeof fetchOrderPhoneHistoryPg
  industry: (partnerId: string) => Promise<string | null | undefined>
  email: () => Promise<string | null>
}

/**
 * AI giao việc cho nhân viên mà khách chưa có số lẫn email: xin số ngay, đúng một lần.
 * Khách gửi số thì luồng sẵn có báo quản trị qua email kèm câu khách hỏi.
 */
export async function withHandoffPhoneAsk(input: {
  partnerId: string
  conversationId: string
  body: string
  rawPayload: Json
  guidance: string | null | undefined
  email: Deps['email']
  deps?: Partial<Pick<Deps, 'history' | 'industry'>>
}): Promise<{ body: string; rawPayload: Json }> {
  const { body, rawPayload } = input
  const keep = { body, rawPayload }
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) return keep
  if ((rawPayload as { order_phone_asked?: unknown }).order_phone_asked === true) return keep
  /** Có mã đơn thì nhân viên đã có số trong đơn. */
  if (!replyHandsToStaff(body, rawPayload) || ASKS_PHONE_RE.test(body) || /DH\s?\d{3,}/u.test(body)) return keep
  try {
    const industry = input.deps?.industry ?? (async (id: string) => (await fetchMessagingPartnerByIdFromPg(id))?.industry_key)
    if ((await industry(input.partnerId)) !== 'fashion') return keep
    const history = await (input.deps?.history ?? fetchOrderPhoneHistoryPg)(input.conversationId)
    if (!history || history.asked) return keep
    const dial = zaloContactFromShopGuidance(input.guidance).dial
    if (history.inboundWithDigits.some((text) => extractCustomerVnMobiles(text).some((phone) => phone !== dial))) return keep
    if (await input.email()) return keep
    const who = customerAddressWord(body)
    return {
      body: `${body.trimEnd()}\n\n${who.charAt(0).toUpperCase() + who.slice(1)} để lại số điện thoại ở đây giúp em, em báo nhân viên gọi lại ạ.`,
      rawPayload: { ...rawPayload, order_phone_asked: true } as Json,
    }
  } catch (e) {
    console.warn('[handoff-phone] ask', e instanceof Error ? e.message : e)
    return keep
  }
}
