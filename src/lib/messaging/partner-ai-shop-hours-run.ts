import type { Json } from '@/types/database.types'
import { fetchOrderPhoneHistoryPg } from '@/lib/db/messaging-order-phone-ask-pg'
import { ASKS_PHONE_RE } from '@/lib/messaging/partner-ai-handoff-phone'
import { customerAddressWord } from '@/lib/messaging/partner-ai-order-request'
import { extractCustomerVnMobiles, zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import { sayWhenShopReopens } from '@/lib/messaging/partner-ai-shop-hours'

/**
 * Tin tự động gửi ngoài giờ làm việc: nói rõ lúc có người, và mời khách để lại số một lần
 * nếu chat chưa có số. Khách gửi số thì luồng sẵn có báo quản trị qua email.
 */
export async function withShopReopenTime(input: {
  conversationId: string
  body: string
  rawPayload: Json
  guidance: string | null | undefined
  now?: number
  history?: typeof fetchOrderPhoneHistoryPg
}): Promise<{ body: string; rawPayload: Json }> {
  const said = sayWhenShopReopens(input.body, input.guidance, input.now)
  if (!said.changed) return { body: input.body, rawPayload: input.rawPayload }
  const keep = { body: said.message, rawPayload: input.rawPayload }
  const payload = input.rawPayload
  if (ASKS_PHONE_RE.test(said.message) || !payload || typeof payload !== 'object' || Array.isArray(payload)) return keep
  try {
    const history = await (input.history ?? fetchOrderPhoneHistoryPg)(input.conversationId)
    if (!history || history.asked) return keep
    const dial = zaloContactFromShopGuidance(input.guidance).dial
    if (history.inboundWithDigits.some((body) => extractCustomerVnMobiles(body).some((phone) => phone !== dial))) return keep
    const who = customerAddressWord(said.message)
    return {
      body: `${said.message.trimEnd()}\n\n${who.charAt(0).toUpperCase() + who.slice(1)} để lại số điện thoại ở đây cũng được, em báo nhân viên gọi lại ạ.`,
      rawPayload: { ...payload, order_phone_asked: true } as Json,
    }
  } catch (e) {
    console.warn('[shop-hours] phone history', e instanceof Error ? e.message : e)
    return keep
  }
}
