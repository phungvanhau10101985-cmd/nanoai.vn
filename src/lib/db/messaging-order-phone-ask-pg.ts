import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery } from '@/lib/db/pg-query'

/** Cả cuộc chat: các tin khách có dãy số dài, và đã từng xin số chưa. Không đọc được thì null, khi đó không xin. */
export async function fetchOrderPhoneHistoryPg(
  conversationId: string
): Promise<{ asked: boolean; inboundWithDigits: string[] } | null> {
  if (!isPgConfigured()) return null
  try {
    const rows = await pgQuery<{ direction: string; body: string | null }>(
      `select direction, body from public.customer_care_messages
        where conversation_id = $1::uuid
          and ((direction = 'outbound' and raw_payload @> '{"order_phone_asked": true}'::jsonb)
            or (direction = 'inbound' and body ~ '[0-9]([ .-]*[0-9]){8}'))
        order by created_at desc
        limit 100`,
      [conversationId]
    )
    return {
      asked: rows.some((row) => row.direction === 'outbound'),
      inboundWithDigits: rows.filter((row) => row.direction === 'inbound').map((row) => row.body ?? ''),
    }
  } catch (e) {
    console.warn('[order-phone-ask] history', e instanceof Error ? e.message : e)
    return null
  }
}
