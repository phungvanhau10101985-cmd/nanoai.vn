import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { STAFF_MESSAGE_SQL } from '@/lib/db/messaging-staff-talk-pg'

/** Shop thời trang đang bật AI. */
export async function listFashionAiPartnerIdsPg(): Promise<string[]> {
  if (!isPgConfigured()) return []
  const rows = await pgQuery<{ id: string }>(
    `select p.id::text from public.messaging_partners p
     join public.messaging_partner_ai_settings s on s.partner_id = p.id
     where s.enabled and coalesce(p.industry_key, 'fashion') = 'fashion'`
  )
  return rows.map((row) => row.id)
}

/** Thư này đã gửi hoặc đang chờ gửi lại. */
export async function shopAdminEmailKnownPg(dedupeKey: string): Promise<boolean> {
  const row = await pgQueryOne<{ ok: number }>(
    `select 1 as ok from public.messaging_shop_admin_email_outbox where dedupe_key = $1 limit 1`,
    [dedupeKey]
  )
  return Boolean(row)
}

export type DigestMessageRow = {
  conversationId: string
  customerName: string
  at: number
  inbound: boolean
  staff: boolean
  body: string
  intent: string
  sku: string
}

export async function fetchDigestMessagesPg(partnerId: string, since: Date): Promise<DigestMessageRow[]> {
  const rows = await pgQuery<Record<string, unknown>>(
    `select m.conversation_id::text, c.customer_name, m.created_at, m.direction, left(m.body, 1000) as body,
            (${STAFF_MESSAGE_SQL}) as staff,
            m.raw_payload->>'partner_ai_route_intent' as intent,
            m.raw_payload->'page_context'->>'sku' as sku
     from public.customer_care_conversations c
     join public.customer_care_messages m on m.conversation_id = c.id
     where c.partner_id = $1::uuid and c.channel <> 'internal'
       and c.last_message_at >= $2 and m.created_at >= $2
     order by m.created_at asc, m.id asc
     limit 8000`,
    [partnerId, since]
  )
  return rows.map((row) => ({
    conversationId: String(row.conversation_id),
    customerName: String(row.customer_name ?? '').trim(),
    at: new Date(row.created_at as string | Date).getTime(),
    inbound: row.direction === 'inbound',
    staff: row.staff === true,
    body: String(row.body ?? ''),
    intent: String(row.intent ?? ''),
    sku: String(row.sku ?? '').trim(),
  }))
}

export type DigestReportRow = { conversationId: string; at: number; subject: string }

/** Các việc đã báo quản trị qua email. */
export async function fetchDigestReportsPg(partnerId: string, since: Date): Promise<DigestReportRow[]> {
  const rows = await pgQuery<Record<string, unknown>>(
    `select conversation_id::text, min(created_at) as at, subject
     from public.messaging_shop_admin_email_outbox
     where partner_id = $1::uuid and created_at >= $2 and conversation_id is not null
       and not is_followup and status <> 'merged'
     group by conversation_id, subject
     order by min(created_at) asc
     limit 500`,
    [partnerId, since]
  )
  return rows.map((row) => ({
    conversationId: String(row.conversation_id),
    at: new Date(row.at as string | Date).getTime(),
    subject: String(row.subject ?? ''),
  }))
}
