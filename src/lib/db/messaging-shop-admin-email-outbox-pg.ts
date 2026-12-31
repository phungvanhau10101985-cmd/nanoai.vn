import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'

export type ShopAdminEmailOutboxRow = {
  id: string
  partnerId: string
  conversationId: string | null
  messageId: string | null
  groupKey: string | null
  dedupeKey: string
  toEmail: string
  fromName: string
  subject: string
  text: string
  html: string
  sentMark: string[] | null
  othersDelivered: boolean
  /** Thư gộp các tin khách nhắn thêm. */
  isFollowup: boolean
  /** Lỗi của lần gửi trước, trống nếu chưa từng lỗi. */
  lastError: string
  /** Số lần gửi lại, tính cả lần vừa nhận. */
  attempts: number
  createdAt: Date
}

/** Chờ bao nhiêu phút sau mỗi lần gửi lại bị lỗi. Hết danh sách thì thôi (khoảng 22 giờ). */
export const SHOP_ADMIN_EMAIL_RETRY_MINUTES = [5, 15, 60, 180, 360, 720]

function warn(where: string, e: unknown): void {
  console.warn(`[shop-admin-email-outbox] ${where}`, e instanceof Error ? e.message : e)
}

/** Đã có thư cùng việc đang chờ thì thay bằng nội dung mới nhất, giữ giờ gửi. */
export async function enqueueShopAdminEmailPg(
  input: Omit<ShopAdminEmailOutboxRow, 'id' | 'attempts' | 'createdAt'> & { sendAt?: Date | null }
): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    const row = await pgQueryOne<{ id: string }>(
      `insert into public.messaging_shop_admin_email_outbox
         (partner_id, conversation_id, message_id, dedupe_key, to_email, from_name, subject,
          body_text, body_html, sent_mark, others_delivered, last_error, group_key, is_followup, next_retry_at)
       values ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9, $10::text[], $11, $12, $13, $14,
               coalesce($15::timestamptz, now() + interval '1 minute'))
       on conflict (dedupe_key, to_email) do update
         set message_id = excluded.message_id, subject = excluded.subject, body_text = excluded.body_text,
             body_html = excluded.body_html, last_error = excluded.last_error, updated_at = now()
         where messaging_shop_admin_email_outbox.status = 'pending'
       returning id::text`,
      [
        input.partnerId,
        input.conversationId,
        input.messageId,
        input.dedupeKey,
        input.toEmail,
        input.fromName,
        input.subject,
        input.text,
        input.html,
        input.sentMark,
        input.othersDelivered,
        input.lastError.slice(0, 500),
        input.groupKey,
        input.isFollowup,
        input.sendAt ?? null,
      ]
    )
    return Boolean(row?.id)
  } catch (e) {
    warn('enqueue', e)
    return false
  }
}

/** Thư này đã được gửi lại thành công trước đó chưa. */
export async function shopAdminEmailWasResentPg(dedupeKey: string): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    const row = await pgQueryOne<{ id: string }>(
      `select id::text from public.messaging_shop_admin_email_outbox
       where dedupe_key = $1 and status = 'sent' limit 1`,
      [dedupeKey]
    )
    return Boolean(row?.id)
  } catch (e) {
    warn('lookup', e)
    return false
  }
}

/**
 * Nhận các thư tới hạn. Hẹn luôn lần sau ngay khi nhận, nên hai tiến trình không gửi trùng
 * và tiến trình bị tắt giữa chừng thì thư vẫn còn lượt.
 */
export async function claimDueShopAdminEmailsPg(limit: number): Promise<ShopAdminEmailOutboxRow[]> {
  if (!isPgConfigured()) return []
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `update public.messaging_shop_admin_email_outbox o
       set attempts = o.attempts + 1,
           next_retry_at = now() + make_interval(mins => coalesce(($2::int[])[o.attempts + 1], 720)),
           updated_at = now()
       where o.id in (
         select id from public.messaging_shop_admin_email_outbox
         where status = 'pending' and next_retry_at <= now()
         order by next_retry_at asc
         limit $1
         for update skip locked
       )
       returning o.id::text, o.partner_id::text, o.conversation_id::text, o.message_id::text, o.dedupe_key,
                 o.group_key, o.is_followup, o.last_error,
                 o.to_email, o.from_name, o.subject, o.body_text, o.body_html, o.sent_mark,
                 o.others_delivered, o.attempts, o.created_at`,
      [limit, SHOP_ADMIN_EMAIL_RETRY_MINUTES]
    )
    return rows.map((r) => ({
      id: String(r.id),
      partnerId: String(r.partner_id),
      conversationId: r.conversation_id == null ? null : String(r.conversation_id),
      messageId: r.message_id == null ? null : String(r.message_id),
      groupKey: r.group_key == null ? null : String(r.group_key),
      dedupeKey: String(r.dedupe_key),
      isFollowup: r.is_followup === true,
      lastError: String(r.last_error ?? ''),
      toEmail: String(r.to_email),
      fromName: String(r.from_name ?? ''),
      subject: String(r.subject ?? ''),
      text: String(r.body_text ?? ''),
      html: String(r.body_html ?? ''),
      sentMark: Array.isArray(r.sent_mark) ? r.sent_mark.map(String) : null,
      othersDelivered: r.others_delivered === true,
      attempts: Number(r.attempts) || 0,
      createdAt: new Date(r.created_at as string | Date),
    }))
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== '42P01') warn('claim', e)
    return []
  }
}

export type ShopAdminEmailWindow = { id: string; sentAt: Date }

/** Thư cùng khách, cùng việc đã đi trong khoảng `minutes` phút vừa qua. */
export async function openShopAdminEmailWindowPg(groupKey: string, minutes: number): Promise<ShopAdminEmailWindow | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ id: string; sent_at: string | Date }>(
      `select id::text, sent_at from public.messaging_shop_admin_email_outbox
       where group_key = $1 and status = 'sent' and sent_at > now() - make_interval(mins => $2)
       order by sent_at desc, id limit 1`,
      [groupKey, minutes]
    )
    return row ? { id: row.id, sentAt: new Date(row.sent_at) } : null
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== '42P01') warn('window', e)
    return null
  }
}

/** Thư vừa đi thẳng: ghi dấu để biết có cần gộp thư sau, và bỏ các thư cùng việc còn chờ vì thư này mới hơn. */
export async function recordShopAdminEmailSentPg(input: {
  partnerId: string
  conversationId: string | null
  groupKey: string
  dedupeKey: string
  toEmail: string
  subject: string
}): Promise<void> {
  if (!isPgConfigured()) return
  try {
    await pgQuery(
      `insert into public.messaging_shop_admin_email_outbox
         (partner_id, conversation_id, group_key, dedupe_key, to_email, subject, status, sent_at)
       values ($1::uuid, $2::uuid, $3, $4, $5, $6, 'sent', now())
       on conflict (dedupe_key, to_email) do update
         set status = 'sent', sent_at = now(), updated_at = now(), last_error = '', body_text = '', body_html = ''`,
      [input.partnerId, input.conversationId, input.groupKey, input.dedupeKey, input.toEmail, input.subject]
    )
    await mergePendingShopAdminEmailsPg(input.groupKey, input.dedupeKey, input.toEmail)
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== '42P01') warn('record sent', e)
  }
}

export async function mergePendingShopAdminEmailsPg(groupKey: string, keepDedupeKey: string, toEmail: string): Promise<void> {
  if (!isPgConfigured()) return
  try {
    await pgQuery(
      `update public.messaging_shop_admin_email_outbox
       set status = 'merged', updated_at = now(), body_text = '', body_html = ''
       where group_key = $1 and to_email = $3 and dedupe_key <> $2 and status = 'pending'`,
      [groupKey, keepDedupeKey, toEmail]
    )
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== '42P01') warn('merge', e)
  }
}

/** Tra ra đơn trong lúc thư còn chờ: ghi thêm mã đơn vào tiêu đề và đầu thư. */
export async function addOrderToPendingShopAdminEmailPg(input: {
  dedupeKey: string
  /** Tiêu đề không kèm tên shop. */
  subject: string
  line: string
  lineHtml: string
}): Promise<void> {
  if (!isPgConfigured()) return
  try {
    await pgQuery(
      `update public.messaging_shop_admin_email_outbox
       set subject = from_name || ' — ' || $2, body_text = $3 || E'\n\n' || body_text,
           body_html = $4 || body_html, updated_at = now()
       where dedupe_key = $1 and status = 'pending' and not is_followup`,
      [input.dedupeKey, input.subject, input.line, input.lineHtml]
    )
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== '42P01') warn('add order', e)
  }
}

/** Gửi xong thì xoá nội dung thư: trong đó có số điện thoại, địa chỉ khách. */
export async function settleShopAdminEmailSentPg(dedupeKey: string, toEmail: string): Promise<void> {
  if (!isPgConfigured()) return
  try {
    await pgQuery(
      `update public.messaging_shop_admin_email_outbox
       set status = 'sent', sent_at = now(), updated_at = now(), last_error = '', body_text = '', body_html = ''
       where dedupe_key = $1 and to_email = $2 and status <> 'sent'`,
      [dedupeKey, toEmail]
    )
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== '42P01') warn('settle', e)
  }
}

export async function recordShopAdminEmailFailurePg(id: string, error: string, dead: boolean): Promise<void> {
  if (!isPgConfigured()) return
  try {
    await pgQuery(
      `update public.messaging_shop_admin_email_outbox
       set last_error = $2, updated_at = now(), status = case when $3 then 'dead' else status end
       where id = $1::uuid and status = 'pending'`,
      [id, error.slice(0, 500), dead]
    )
  } catch (e) {
    warn('failure', e)
  }
}

/** Chỉ đặt dấu khi thư đã đi. Nhánh cha chưa có trong raw_payload thì không tạo mới. */
export async function markCustomerMessageShopEmailedPg(messageId: string, path: string[]): Promise<void> {
  if (!isPgConfigured() || !path.length) return
  try {
    await pgQuery(
      `update public.customer_care_messages
       set raw_payload = jsonb_set(coalesce(raw_payload, '{}'::jsonb), $2::text[], 'true'::jsonb, true)
       where id = $1::uuid`,
      [messageId, path]
    )
  } catch (e) {
    warn('mark message', e)
  }
}

export async function purgeOldShopAdminEmailsPg(): Promise<void> {
  if (!isPgConfigured()) return
  try {
    await pgQuery(
      `delete from public.messaging_shop_admin_email_outbox
       where status <> 'pending' and updated_at < now() - interval '30 days'`
    )
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== '42P01') warn('purge', e)
  }
}
