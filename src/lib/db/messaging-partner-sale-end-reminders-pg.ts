/** Nhắc cọc khi sắp hết sale — truy vấn riêng, không đụng các hàm nhắc giỏ / nhắc cọc đang chạy. */
import { pgQuery } from '@/lib/db/pg-query'
import { SALE_END_SUBJECT_PREFIX } from '@/lib/messaging/partner-sale-end-reminder-rules'

export type SaleEndReminderOrder = {
  id: string
  conversationId: string | null
  email: string
  paymentReference: string
  paymentQrUrl: string
  requiredAmount: number
  paidAmount: number
  createdAt: Date
  boughtLater: boolean
}

/** Đơn đặt TRONG đợt sale, còn chờ cọc (cùng bộ lọc với luồng nhắc cọc, bỏ điều kiện "đặt trên 1 giờ"). */
export async function listSaleEndReminderOrdersFromPg(input: {
  partnerId: string
  startAt: Date
  endAt: Date
}): Promise<SaleEndReminderOrder[]> {
  const rows = await pgQuery<Record<string, unknown>>(
    `select o.id::text, o.conversation_id::text,
            lower(trim(o.customer_email)) as email,
            coalesce(o.payment_reference, '') as payment_reference,
            coalesce(o.payment_qr_url, '') as payment_qr_url,
            coalesce(o.required_amount, 0)::float8 as required_amount,
            coalesce(o.paid_amount, 0)::float8 as paid_amount,
            o.created_at,
            exists (
              select 1 from public.messaging_partner_orders later
              where later.partner_id = o.partner_id and later.created_at > o.created_at
                and lower(trim(later.customer_email)) = lower(trim(o.customer_email))
                and later.status <> 'cancelled'
                and (o.checkout_group_id is null or later.checkout_group_id is distinct from o.checkout_group_id)
                and (later.status = 'paid_verified' or coalesce(later.required_amount, 0) <= 0)
            ) as bought_later
     from public.messaging_partner_orders o
     where o.partner_id = $1::uuid and o.status = 'awaiting_payment'
       and coalesce(o.shipping_status, 'pending') = 'pending'
       and coalesce(o.required_amount, 0) > 0 and coalesce(o.paid_amount, 0) <= 0
       and coalesce(o.deposit_exception, false) = false
       and position('@' in coalesce(o.customer_email, '')) > 1
       and o.created_at >= $2::timestamptz and o.created_at <= $3::timestamptz
     order by o.created_at desc, coalesce(o.split_index, 1) asc
     limit 2000`,
    [input.partnerId, input.startAt, input.endAt]
  )
  const num = (value: unknown) => Math.max(0, Number(value) || 0)
  return rows.map((row) => ({
    id: String(row.id),
    conversationId: row.conversation_id ? String(row.conversation_id) : null,
    email: String(row.email),
    paymentReference: String(row.payment_reference),
    paymentQrUrl: String(row.payment_qr_url),
    requiredAmount: num(row.required_amount),
    paidAmount: num(row.paid_amount),
    createdAt: new Date(row.created_at as string),
    boughtLater: row.bought_later === true,
  }))
}

export async function fetchSaleEndReminderLogsFromPg(
  partnerId: string,
  subjectKeys: string[]
): Promise<Array<{ subjectKey: string; step: number; status: string; attempts: number }>> {
  if (!subjectKeys.length) return []
  return pgQuery(
    `select subject_key as "subjectKey", step::int as step, status, attempts::int as attempts
     from public.messaging_partner_reminder_log
     where partner_id = $1::uuid and flow = 'deposit' and subject_key = any($2::text[])`,
    [partnerId, subjectKeys]
  )
}

/**
 * Người nhận vừa được gửi mail nhắc từ `since`.
 * saleEnd = true: chỉ mail nhắc sắp hết sale; false: mọi mail nhắc khác (giỏ / cọc).
 */
export async function listRecentReminderRecipientsFromPg(input: {
  partnerId: string
  since: Date
  saleEnd: boolean
}): Promise<string[]> {
  const rows = await pgQuery<{ email: string }>(
    `select distinct lower(recipient_email) as email
     from public.messaging_partner_reminder_log
     where partner_id = $1::uuid and status = 'sent' and sent_at >= $2::timestamptz
       and (subject_key like $3) = $4`,
    [input.partnerId, input.since, `${SALE_END_SUBJECT_PREFIX}%`, input.saleEnd]
  )
  return rows.map((row) => row.email)
}
