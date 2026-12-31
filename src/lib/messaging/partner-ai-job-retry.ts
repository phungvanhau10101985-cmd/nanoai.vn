import { fetchCustomerCareTranscriptLinesFromPg } from '@/lib/db/customer-care-pg'
import { retryPartnerAiJobOncePg, updatePartnerAiJobStatusPg, type PartnerAiJobRow } from '@/lib/db/messaging-partner-ai-jobs-pg'
import { fetchMessagingPartnersByIdsFromPg } from '@/lib/db/messaging-partners-pg'
import { isSmtpConfigured } from '@/lib/email/smtp'
import { recentCustomerLines } from '@/lib/messaging/partner-ai-order-request'
import { composeShopChatEmail, extractCustomerVnMobiles, listShopAdminEmails } from '@/lib/messaging/partner-ai-phone-lead'
import { deliverShopAdminEmail } from '@/lib/messaging/partner-shop-admin-email'
import { partnerShopEmailBrandName, shopEmailSubject } from '@/lib/messaging/partner-shop-email-brand'

/** AI trả lời lỗi: tự thử lại một lần sau 1 phút. Vẫn lỗi thì báo quản trị qua email để nhân viên trả lời khách. */
export const PARTNER_AI_RETRY_MARK = '[retry 1]'

export function isRetriedPartnerAiJob(job: Pick<PartnerAiJobRow, 'error'>): boolean {
  return Boolean(job.error?.startsWith(PARTNER_AI_RETRY_MARK))
}

type Deps = {
  retry: typeof retryPartnerAiJobOncePg
  setStatus: typeof updatePartnerAiJobStatusPg
  notify: (job: PartnerAiJobRow) => Promise<unknown>
}

const DEPS: Deps = {
  retry: retryPartnerAiJobOncePg,
  setStatus: updatePartnerAiJobStatusPg,
  notify: emailShopAdminsAiFailed,
}

export async function failOrRetryPartnerAiJob(
  job: PartnerAiJobRow,
  error: string,
  deps: Deps = DEPS
): Promise<'retry' | 'failed'> {
  if (!isRetriedPartnerAiJob(job) && (await deps.retry(job.id, `${PARTNER_AI_RETRY_MARK} ${error}`))) return 'retry'
  await deps.setStatus(job.id, { status: 'failed', error })
  /** Chưa từng thử lại nghĩa là lượt này đã bị huỷ: khách nhắn tin mới hoặc nhân viên đã trả lời. */
  if (isRetriedPartnerAiJob(job)) {
    console.error('[partner-ai] job failed twice', job.id, error)
    await deps.notify(job)
  }
  return 'failed'
}

async function emailShopAdminsAiFailed(job: PartnerAiJobRow): Promise<void> {
  if (!isSmtpConfigured()) return
  try {
    const recipients = await listShopAdminEmails(job.partner_id)
    if (!recipients.length) return
    const partners = await fetchMessagingPartnersByIdsFromPg([job.partner_id])
    const shopName = partnerShopEmailBrandName(partners?.[0])
    const customerLines = recentCustomerLines((await fetchCustomerCareTranscriptLinesFromPg(job.conversation_id, 40)) ?? [])
    const phones = [...new Set(customerLines.flatMap(extractCustomerVnMobiles))]
    const mail = composeShopChatEmail({
      shopName,
      partnerId: job.partner_id,
      conversationId: job.conversation_id,
      intro: [
        'AI bị lỗi hai lần liền nên khách này chưa được trả lời. Cần nhân viên trả lời trong chat.',
        ...(phones.length ? [`Số khách: ${phones.join(', ')}`] : []),
      ],
      customerLines,
      outro: [],
    })
    await deliverShopAdminEmail({
      partnerId: job.partner_id,
      conversationId: job.conversation_id,
      messageId: job.trigger_message_id,
      groupKey: `ai_failed:${job.conversation_id}`,
      dedupeKey: `ai_failed:${job.trigger_message_id}`,
      recipients,
      fromName: shopName,
      subject: shopEmailSubject(shopName, 'AI lỗi, khách chưa được trả lời'),
      ...mail,
      sentMark: ['ai_failed_emailed'],
    })
  } catch (e) {
    console.warn('[partner-ai] failed job email', e instanceof Error ? e.message : e)
  }
}
