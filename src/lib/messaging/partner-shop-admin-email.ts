import {
  claimDueShopAdminEmailsPg,
  enqueueShopAdminEmailPg,
  markCustomerMessageShopEmailedPg,
  mergePendingShopAdminEmailsPg,
  openShopAdminEmailWindowPg,
  purgeOldShopAdminEmailsPg,
  recordShopAdminEmailFailurePg,
  recordShopAdminEmailSentPg,
  settleShopAdminEmailSentPg,
  SHOP_ADMIN_EMAIL_RETRY_MINUTES,
  type ShopAdminEmailOutboxRow,
} from '@/lib/db/messaging-shop-admin-email-outbox-pg'
import { listMessagingPartnerNotifyUserIdsFromPg } from '@/lib/db/messaging-partners-pg'
import { hasRecentUserNotificationFromPg } from '@/lib/db/notifications-repo'
import { isSmtpConfigured, sendSmtpMail } from '@/lib/email/smtp'
import { deliverUserNotificationPg } from '@/lib/notifications/deliver-user-notification-pg'

/**
 * Email báo quản trị shop từ chat: chỉ tính là đã báo khi thư đã đi. Thư lỗi thì xếp hàng,
 * tiến trình nền gửi lại sau 1, 5, 15 phút rồi thưa dần.
 * Cùng khách, cùng việc: thư đầu đi ngay, các tin trong 30 phút sau gộp thành một thư.
 */

/** Thư đầu đi ngay, các tin sau trong khoảng này gộp thành một thư. */
export const SHOP_ADMIN_EMAIL_MERGE_MINUTES = 30
const HOLD_MS = 60_000
const QUICK_RETRY_MS = 1_500
const SWEEP_LIMIT = 8
const SWEEP_GAP_MS = 30_000
/** Gửi lại tới lần này vẫn lỗi (khoảng 6 phút) thì báo trên trang quản trị, vì email đang hỏng. */
const ALERT_AT_ATTEMPT = 2

/** Lỗi đường truyền thoáng qua. Bị hộp thư từ chối hay quá hạn mức thì gửi lại ngay chỉ tệ hơn. */
export function isQuickRetryMailError(error: string): boolean {
  return /ECONNRESET|ECONNREFUSED|EPIPE|EAI_AGAIN|ENOTFOUND|socket/i.test(error)
}

type SendMail = (mail: {
  to: string
  subject: string
  text: string
  html?: string
  fromName?: string
}) => Promise<{ ok: true } | { ok: false; error: string }>

type DeliverDeps = {
  send: SendMail
  enqueue: typeof enqueueShopAdminEmailPg
  mark: typeof markCustomerMessageShopEmailedPg
  window: typeof openShopAdminEmailWindowPg
  recordSent: typeof recordShopAdminEmailSentPg
  mergePending: typeof mergePendingShopAdminEmailsPg
  wait: (ms: number) => Promise<void>
}

const DELIVER_DEPS: DeliverDeps = {
  send: sendSmtpMail,
  enqueue: enqueueShopAdminEmailPg,
  mark: markCustomerMessageShopEmailedPg,
  window: openShopAdminEmailWindowPg,
  recordSent: recordShopAdminEmailSentPg,
  mergePending: mergePendingShopAdminEmailsPg,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

export type ShopAdminEmail = {
  partnerId: string
  /** Thư gom nhiều khách thì null. */
  conversationId: string | null
  /** Tin khách đã gây ra email này, để đặt dấu khi thư đi. */
  messageId: string | null
  /** Cùng khách, cùng việc thì cùng nhóm để gộp. */
  groupKey: string
  /** Mỗi lần báo một khoá, để không xếp hàng hai lần. */
  dedupeKey: string
  /** `now`: thư gấp, không gộp vào thư trước. `hold`: chờ 1 phút, có thư gấp cùng việc thì bỏ thư này. */
  timing?: 'now' | 'hold'
  /** Khách chỉ gửi lại đúng điều đã nằm trong thư trước. */
  nothingNew?: boolean
  recipients: string[]
  fromName: string
  subject: string
  text: string
  html: string
  sentMark: string[] | null
}

/** Hai tin nhắn liền nhau: tin sau đợi thư của tin trước đi xong mới biết có phải gộp không. */
const groupTail = new Map<string, Promise<unknown>>()

/** `sent`: ít nhất một quản trị đã nhận thư về việc này. `queued`: còn thư đang chờ gửi. */
export async function deliverShopAdminEmail(
  input: ShopAdminEmail,
  deps: DeliverDeps = DELIVER_DEPS
): Promise<{ sent: boolean; queued: boolean }> {
  const run = (groupTail.get(input.groupKey) ?? Promise.resolve()).then(() => deliverInOrder(input, deps))
  const tail = run.catch(() => undefined)
  groupTail.set(input.groupKey, tail)
  try {
    return await run
  } finally {
    if (groupTail.get(input.groupKey) === tail) groupTail.delete(input.groupKey)
  }
}

async function enqueueForAll(
  input: ShopAdminEmail,
  deps: DeliverDeps,
  extra: { dedupeKey: string; subject: string; sendAt: Date; followup: boolean }
): Promise<boolean> {
  const saved = await Promise.all(
    input.recipients.map((toEmail) =>
      deps.enqueue({
        partnerId: input.partnerId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        groupKey: input.groupKey,
        dedupeKey: extra.dedupeKey,
        toEmail,
        fromName: input.fromName,
        subject: extra.subject,
        text: input.text,
        html: input.html,
        sentMark: input.sentMark,
        othersDelivered: extra.followup,
        isFollowup: extra.followup,
        lastError: '',
        sendAt: extra.sendAt,
      })
    )
  )
  return saved.length > 0 && saved.every(Boolean)
}

async function deliverInOrder(input: ShopAdminEmail, deps: DeliverDeps): Promise<{ sent: boolean; queued: boolean }> {
  if (input.timing !== 'now') {
    const open = await deps.window(input.groupKey, SHOP_ADMIN_EMAIL_MERGE_MINUTES)
    if (open && input.nothingNew) return { sent: true, queued: false }
    if (
      open &&
      (await enqueueForAll(input, deps, {
        dedupeKey: `followup:${open.id}`,
        subject: `${input.subject} (khách nhắn thêm)`,
        sendAt: new Date(open.sentAt.getTime() + SHOP_ADMIN_EMAIL_MERGE_MINUTES * 60_000),
        followup: true,
      }))
    ) {
      return { sent: true, queued: true }
    }
    if (
      !open &&
      input.timing === 'hold' &&
      (await enqueueForAll(input, deps, {
        dedupeKey: input.dedupeKey,
        subject: input.subject,
        sendAt: new Date(Date.now() + HOLD_MS),
        followup: false,
      }))
    ) {
      await Promise.all(input.recipients.map((to) => deps.mergePending(input.groupKey, input.dedupeKey, to)))
      return { sent: false, queued: true }
    }
  }
  const mail = { subject: input.subject, text: input.text, html: input.html, fromName: input.fromName }
  const results = await Promise.all(
    input.recipients.map(async (to) => {
      let res = await deps.send({ to, ...mail })
      if (!res.ok && isQuickRetryMailError(res.error)) {
        await deps.wait(QUICK_RETRY_MS)
        res = await deps.send({ to, ...mail })
      }
      return { to, error: res.ok ? null : res.error }
    })
  )
  const failed = results.filter((row) => row.error !== null)
  const sent = failed.length < results.length
  if (sent && input.messageId && input.sentMark) await deps.mark(input.messageId, input.sentMark)
  let queued = false
  for (const row of failed) {
    console.warn('[shop-admin-email] send failed', input.dedupeKey, row.error)
    const saved = await deps.enqueue({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      /** Thư gấp không để thư khác thay thế. */
      groupKey: input.timing === 'now' ? null : input.groupKey,
      dedupeKey: input.dedupeKey,
      toEmail: row.to,
      fromName: input.fromName,
      subject: input.subject,
      text: input.text,
      html: input.html,
      sentMark: input.sentMark,
      othersDelivered: sent,
      isFollowup: false,
      lastError: row.error || 'error',
    })
    if (saved && input.timing !== 'now') await deps.mergePending(input.groupKey, input.dedupeKey, row.to)
    queued = queued || saved
  }
  for (const row of results) {
    if (row.error !== null) continue
    await deps.recordSent({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      groupKey: input.groupKey,
      dedupeKey: input.dedupeKey,
      toEmail: row.to,
      subject: input.subject,
    })
  }
  return { sent, queued }
}

/** Nhân viên cần biết thư tới muộn, kẻo tưởng khách vừa nhắn. */
export function lateMailNote(createdAt: Date): string {
  const at = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(createdAt)
  const part = (type: string) => at.find((row) => row.type === type)?.value ?? ''
  return `Thư này tới muộn vì lần gửi đầu bị lỗi. Việc xảy ra lúc ${part('hour')}:${part('minute')} ngày ${part('day')}/${part('month')}.`
}

function resendNote(row: ShopAdminEmailOutboxRow): string {
  if (row.lastError) return lateMailNote(row.createdAt)
  return row.isFollowup ? 'Khách nhắn thêm sau thư trước. Thư này gộp các tin trong 30 phút.' : ''
}

async function alertOnDashboard(row: ShopAdminEmailOutboxRow): Promise<void> {
  const type = 'messaging_partner_admin_email_failed'
  const userIds = await listMessagingPartnerNotifyUserIdsFromPg(row.partnerId)
  for (const user_id of userIds) {
    const seen = await hasRecentUserNotificationFromPg({
      userId: user_id,
      type,
      metaKey: 'idempotency_key',
      metaValue: row.dedupeKey,
      withinMinutes: 24 * 60,
    })
    if (seen) continue
    await deliverUserNotificationPg({
      user_id,
      type,
      title: 'Email báo shop chưa gửi được',
      body: `${row.subject}. Hệ thống vẫn đang gửi lại, bạn mở cuộc chat để xem trước.`,
      meta: {
        push_url: `/dashboard/messaging/inbox?partner=${encodeURIComponent(row.partnerId)}${
          row.conversationId ? `&conversation=${encodeURIComponent(row.conversationId)}` : ''
        }`,
        partner_id: row.partnerId,
        skip_platform_push: true,
        skip_email: true,
        idempotency_key: row.dedupeKey,
      },
    })
  }
}

type RetryDeps = {
  claim: typeof claimDueShopAdminEmailsPg
  send: SendMail
  settle: typeof settleShopAdminEmailSentPg
  mark: typeof markCustomerMessageShopEmailedPg
  fail: typeof recordShopAdminEmailFailurePg
  alert: (row: ShopAdminEmailOutboxRow) => Promise<void>
}

const RETRY_DEPS: RetryDeps = {
  claim: claimDueShopAdminEmailsPg,
  send: sendSmtpMail,
  settle: settleShopAdminEmailSentPg,
  mark: markCustomerMessageShopEmailedPg,
  fail: recordShopAdminEmailFailurePg,
  alert: alertOnDashboard,
}

export async function resendDueShopAdminEmails(deps: RetryDeps = RETRY_DEPS): Promise<{ sent: number; failed: number }> {
  const stats = { sent: 0, failed: 0 }
  /** Gửi lần lượt để không dồn thư lên máy chủ mail vừa lỗi. */
  for (const row of await deps.claim(SWEEP_LIMIT)) {
    const note = resendNote(row)
    const res = await deps.send({
      to: row.toEmail,
      subject: row.subject,
      text: note ? `${note}\n\n${row.text}` : row.text,
      ...(row.html ? { html: note ? `<p><i>${note}</i></p>${row.html}` : row.html } : {}),
      fromName: row.fromName || undefined,
    })
    if (res.ok) {
      stats.sent += 1
      await deps.settle(row.dedupeKey, row.toEmail)
      if (row.messageId && row.sentMark) await deps.mark(row.messageId, row.sentMark)
      continue
    }
    stats.failed += 1
    const dead = row.attempts > SHOP_ADMIN_EMAIL_RETRY_MINUTES.length
    if (dead) console.error('[shop-admin-email] gave up', row.dedupeKey, res.error)
    await deps.fail(row.id, res.error, dead)
    if (row.attempts === ALERT_AT_ATTEMPT && !row.othersDelivered) {
      try {
        await deps.alert(row)
      } catch (e) {
        console.warn('[shop-admin-email] dashboard alert', e instanceof Error ? e.message : e)
      }
    }
  }
  return stats
}

let sweeping = false
let lastSweepAt = 0
let lastPurgeAt = 0

/** Gọi từ tiến trình nền chạy mỗi phút. Không chờ, không làm chậm trả lời khách. */
export function kickShopAdminEmailRetry(): void {
  const now = Date.now()
  if (sweeping || now - lastSweepAt < SWEEP_GAP_MS || !isSmtpConfigured()) return
  sweeping = true
  lastSweepAt = now
  void (async () => {
    try {
      await resendDueShopAdminEmails()
      if (now - lastPurgeAt > 24 * 3_600_000) {
        lastPurgeAt = now
        await purgeOldShopAdminEmailsPg()
      }
    } catch (e) {
      console.warn('[shop-admin-email] retry', e instanceof Error ? e.message : e)
    } finally {
      sweeping = false
    }
  })()
}
