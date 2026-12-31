import { getPublicAppUrlForServer } from '@/lib/auth/public-app-url'
import { fetchMessagingPartnerAiSettingsFullFromPg } from '@/lib/db/messaging-partner-ai-settings-pg'
import { fetchMessagingPartnersByIdsFromPg } from '@/lib/db/messaging-partners-pg'
import {
  fetchDigestMessagesPg,
  fetchDigestReportsPg,
  listFashionAiPartnerIdsPg,
  shopAdminEmailKnownPg,
} from '@/lib/db/messaging-shop-digest-pg'
import { isSmtpConfigured } from '@/lib/email/smtp'
import { composeMorningDigest, morningDigestWindow, pickDigestItems } from '@/lib/messaging/partner-ai-morning-digest'
import { listShopAdminEmails, zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import { shopHoursFromGuidance } from '@/lib/messaging/partner-ai-shop-hours'
import { shopOrdersOnWeb } from '@/lib/messaging/partner-ai-web-checkout'
import { deliverShopAdminEmail } from '@/lib/messaging/partner-shop-admin-email'
import { partnerShopEmailBrandName, shopEmailSubject } from '@/lib/messaging/partner-shop-email-brand'

/** Shop đã xem xong hôm nay trong tiến trình này, kể cả khi không có việc nào. */
const doneToday = new Set<string>()
let running = false

async function sendForShop(partnerId: string, now: number): Promise<boolean> {
  const settings = await fetchMessagingPartnerAiSettingsFullFromPg(partnerId)
  if (!settings?.enabled || !shopOrdersOnWeb(settings)) return false
  const guidance = settings.product_consultation_context
  const window = morningDigestWindow(shopHoursFromGuidance(guidance), now)
  if (!window) return false
  const key = `digest:${partnerId}:${window.dayKey}`
  if (doneToday.has(key)) return false
  if (await shopAdminEmailKnownPg(key)) {
    doneToday.add(key)
    return false
  }
  const recipients = await listShopAdminEmails(partnerId)
  const shopName = partnerShopEmailBrandName((await fetchMessagingPartnersByIdsFromPg([partnerId]))?.[0])
  const items = recipients.length
    ? pickDigestItems({
        messages: await fetchDigestMessagesPg(partnerId, window.since),
        reports: await fetchDigestReportsPg(partnerId, window.since),
        shopDial: zaloContactFromShopGuidance(guidance).dial,
        shopName,
      })
    : []
  doneToday.add(key)
  if (!items.length) return false
  const mail = composeMorningDigest({ items, partnerId, shopName, origin: getPublicAppUrlForServer() })
  const result = await deliverShopAdminEmail({
    partnerId,
    conversationId: null,
    messageId: null,
    groupKey: `digest:${partnerId}`,
    dedupeKey: key,
    timing: 'now',
    recipients,
    fromName: shopName,
    subject: shopEmailSubject(shopName, mail.subject),
    text: mail.text,
    html: mail.html,
    sentMark: null,
  })
  return result.sent
}

/** Gọi mỗi phút từ tiến trình nền. */
export async function sendDueMorningDigests(now = Date.now()): Promise<number> {
  /** Ngoài khung 8h–11h thì không đọc cơ sở dữ liệu. Ngày nghỉ của từng shop xét sau. */
  if (running || !isSmtpConfigured() || !morningDigestWindow({ openMin: 0, closeMin: 1440, fromDay: 1, toDay: 7 }, now)) return 0
  running = true
  let sent = 0
  try {
    for (const partnerId of await listFashionAiPartnerIdsPg()) {
      try {
        if (await sendForShop(partnerId, now)) sent += 1
      } catch (e) {
        console.warn('[morning-digest]', partnerId, e instanceof Error ? e.message : e)
      }
    }
  } finally {
    running = false
  }
  return sent
}
