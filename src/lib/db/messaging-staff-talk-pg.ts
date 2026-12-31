import type { Json } from '@/types/database.types'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'

/** Tin nhân viên tự gõ. Tin chiến dịch gửi hàng loạt cũng mang tên người gửi nhưng không phải nhân viên đang chat. */
export const STAFF_MESSAGE_SQL = `m.direction = 'outbound' and m.sender_admin_id is not null
  and not (coalesce(m.raw_payload, '{}'::jsonb) ? 'marketing_campaign_id')`

/** Tin nhân viên gần nhất và tin khách đầu tiên sau đó. */
export async function fetchStaffTalkTimesPg(
  conversationId: string
): Promise<{ staffAt: number; firstInboundAt: number | null } | null> {
  if (!isPgConfigured()) return null
  const row = await pgQueryOne<{ staff_at: string | Date | null; inbound_at: string | Date | null }>(
    `with staff as (
       select max(m.created_at) as at from public.customer_care_messages m
       where m.conversation_id = $1::uuid and ${STAFF_MESSAGE_SQL}
     )
     select staff.at as staff_at,
            (select min(i.created_at) from public.customer_care_messages i
              where i.conversation_id = $1::uuid and i.direction = 'inbound' and i.created_at > staff.at) as inbound_at
     from staff`,
    [conversationId]
  )
  if (!row?.staff_at) return null
  return {
    staffAt: new Date(row.staff_at).getTime(),
    firstInboundAt: row.inbound_at ? new Date(row.inbound_at).getTime() : null,
  }
}

/** Các tin khách AI đang nhường, sau tin nhân viên gần nhất. Cũ trước mới sau. */
export async function fetchHeldInboundPg(
  conversationId: string
): Promise<Array<{ id: string; raw_payload: Json | null }>> {
  if (!isPgConfigured()) return []
  const rows = await pgQuery<{ id: string; raw_payload: Json | null }>(
    `select id::text, raw_payload from public.customer_care_messages
     where conversation_id = $1::uuid and direction = 'inbound'
       and raw_payload->'staff_hold'->>'kind' is not null
       and created_at > (select max(m.created_at) from public.customer_care_messages m
                          where m.conversation_id = $1::uuid and ${STAFF_MESSAGE_SQL})
     order by created_at asc, id asc`,
    [conversationId]
  )
  return rows
}
