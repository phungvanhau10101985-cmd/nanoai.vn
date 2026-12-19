/**
 * Cổng xuất đơn đã cọc: link bí mật theo shop + truy vấn trang đơn.
 * Hợp đồng: contracts/deposited-orders-export-v1.md
 */
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { openNullableSecret, sealStoredSecret, vaultMasterConfigured } from '@/lib/security/secret-vault'
import {
  generateOrderExportToken,
  hashOrderExportToken,
  orderExportTokenHint,
  type ExportLineSource,
  type ExportOrderSource,
} from '@/lib/messaging/partner-order-export'

export type OrderExportSettings = {
  partner_id: string
  is_enabled: boolean
  token_hint: string
  token: string | null
  rotated_at: string | null
  last_access_at: string | null
}

export type OrderExportPartner = {
  partner_id: string
  is_enabled: boolean
  display_name: string
  partner_active: boolean
}

function isoOrNull(v: unknown): string | null {
  if (!v) return null
  const d = v instanceof Date ? v : new Date(String(v))
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export async function fetchOrderExportSettingsFromPg(partnerId: string): Promise<OrderExportSettings | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `select partner_id::text, is_enabled, token_hint, token_sealed, rotated_at, last_access_at
       from public.messaging_partner_order_export_settings where partner_id = $1::uuid`,
      [partnerId]
    )
    if (!row) return null
    let token: string | null = null
    try {
      token = openNullableSecret(row.token_sealed, 'order-export')
    } catch {
      token = null
    }
    return {
      partner_id: String(row.partner_id),
      is_enabled: Boolean(row.is_enabled),
      token_hint: String(row.token_hint ?? ''),
      token,
      rotated_at: isoOrNull(row.rotated_at),
      last_access_at: isoOrNull(row.last_access_at),
    }
  } catch (e) {
    console.warn('[fetchOrderExportSettingsFromPg]', e)
    return null
  }
}

/** Tạo link mới (link cũ hết hiệu lực ngay). Trả token thô — chỉ để hiện cho chủ shop. */
export async function rotateOrderExportTokenFromPg(partnerId: string): Promise<string | null> {
  if (!isPgConfigured()) return null
  const token = generateOrderExportToken()
  let sealed: string | null = null
  if (vaultMasterConfigured()) {
    try {
      sealed = sealStoredSecret(token, 'order-export')
    } catch {
      sealed = null
    }
  }
  try {
    await pgQuery(
      `insert into public.messaging_partner_order_export_settings
         (partner_id, is_enabled, token_hash, token_sealed, token_hint, rotated_at, updated_at)
       values ($1::uuid, true, $2, $3, $4, now(), now())
       on conflict (partner_id) do update
         set token_hash = excluded.token_hash, token_sealed = excluded.token_sealed,
             token_hint = excluded.token_hint, rotated_at = now(), updated_at = now()`,
      [partnerId, hashOrderExportToken(token), sealed, orderExportTokenHint(token)]
    )
    return token
  } catch (e) {
    console.warn('[rotateOrderExportTokenFromPg]', e)
    return null
  }
}

export async function setOrderExportEnabledFromPg(partnerId: string, enabled: boolean): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    const rows = await pgQuery(
      `update public.messaging_partner_order_export_settings
       set is_enabled = $2, updated_at = now() where partner_id = $1::uuid returning partner_id`,
      [partnerId, enabled]
    )
    return rows.length > 0
  } catch (e) {
    console.warn('[setOrderExportEnabledFromPg]', e)
    return false
  }
}

export async function deleteOrderExportFromPg(partnerId: string): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    await pgQuery(`delete from public.messaging_partner_order_export_settings where partner_id = $1::uuid`, [
      partnerId,
    ])
    return true
  } catch (e) {
    console.warn('[deleteOrderExportFromPg]', e)
    return false
  }
}

/** Tra shop theo token (so khớp hash). null = không có link này. */
export async function resolveOrderExportTokenFromPg(token: string): Promise<OrderExportPartner | null> {
  const row = await pgQueryOne<Record<string, unknown>>(
    `select s.partner_id::text, s.is_enabled, coalesce(p.display_name, '') as display_name,
            (coalesce(p.is_active, false) and p.purge_at is null) as partner_active
     from public.messaging_partner_order_export_settings s
     join public.messaging_partners p on p.id = s.partner_id
     where s.token_hash = $1`,
    [hashOrderExportToken(token)]
  )
  if (!row) return null
  return {
    partner_id: String(row.partner_id),
    is_enabled: Boolean(row.is_enabled),
    display_name: String(row.display_name ?? ''),
    partner_active: Boolean(row.partner_active),
  }
}

export async function touchOrderExportAccessFromPg(partnerId: string): Promise<void> {
  try {
    await pgQuery(
      `update public.messaging_partner_order_export_settings set last_access_at = now()
       where partner_id = $1::uuid and (last_access_at is null or last_access_at < now() - interval '1 minute')`,
      [partnerId]
    )
  } catch {
    /* không chặn trang xuất */
  }
}

// Đơn sẵn sàng xử lý (cùng quy tắc isOrderReadyForExport / seedPartnerOrderTimelineIfReady):
// đã xác nhận cọc, hoặc không cần cọc (required_amount = 0), hoặc đã trả đủ số cọc.
// Đơn huỷ vẫn trả nếu trước đó đã đủ điều kiện, để bên kéo huỷ theo.
const EXPORT_WHERE = `o.partner_id = $1::uuid
  and (
    (o.status <> 'cancelled'
      and (o.status = 'paid_verified'
           or coalesce(o.required_amount, 0) <= 0
           or coalesce(o.paid_amount, 0) >= coalesce(o.required_amount, 0)))
    or (o.status = 'cancelled'
      and (o.verified_at is not null or coalesce(o.paid_amount, 0) > 0 or coalesce(o.required_amount, 0) <= 0))
  )
  and ($2::timestamptz is null or o.updated_at >= $2::timestamptz)`

export async function fetchDepositedOrdersExportPageFromPg(input: {
  partnerId: string
  updatedSince: string | null
  offset: number
  limit: number
}): Promise<{ total: number; orders: ExportOrderSource[]; lines: ExportLineSource[] }> {
  const countRow = await pgQueryOne<{ n: string | number }>(
    `select count(*)::bigint as n from public.messaging_partner_orders o where ${EXPORT_WHERE}`,
    [input.partnerId, input.updatedSince]
  )
  const total = Number(countRow?.n ?? 0) || 0
  if (total === 0 || input.offset >= total) return { total, orders: [], lines: [] }

  const orders = await pgQuery<ExportOrderSource & Record<string, unknown>>(
    `select o.id::text, coalesce(o.payment_reference, '') as payment_reference, o.status,
            coalesce(o.shipping_status, 'pending') as shipping_status,
            o.created_at, o.updated_at, o.verified_at,
            coalesce(o.customer_name, '') as customer_name, coalesce(o.customer_phone, '') as customer_phone,
            coalesce(o.shipping_address, '') as shipping_address, coalesce(o.note, '') as note,
            o.subtotal_amount, o.amount_after_discount, coalesce(o.shipping_fee_amount, 0) as shipping_fee_amount,
            o.paid_amount, coalesce(o.required_amount, 0) as required_amount,
            coalesce(o.wallet_amount_used, 0) as wallet_amount_used,
            coalesce(o.fulfillment_source, 'china') as fulfillment_source,
            coalesce(o.product_name, '') as product_name, coalesce(o.product_image_url, '') as product_image_url,
            coalesce(o.product_url, '') as product_url, o.unit_price, o.quantity,
            coalesce(o.variant_color, '') as variant_color, coalesce(o.variant_size, '') as variant_size
     from public.messaging_partner_orders o
     where ${EXPORT_WHERE}
     order by o.updated_at asc, o.id asc
     limit $3 offset $4`,
    [input.partnerId, input.updatedSince, input.limit, input.offset]
  )
  if (orders.length === 0) return { total, orders: [], lines: [] }

  const lines = await pgQuery<ExportLineSource & Record<string, unknown>>(
    `select l.id::text, l.order_id::text, coalesce(l.product_name, '') as product_name,
            coalesce(l.product_image_url, '') as product_image_url, coalesce(l.product_url, '') as product_url,
            l.unit_price, l.quantity, l.line_subtotal,
            coalesce(l.variant_color, '') as variant_color, coalesce(l.variant_size, '') as variant_size,
            coalesce(l.source_url, '') as source_url, coalesce(l.product_sku_snapshot, '') as product_sku_snapshot,
            coalesce(i.sku, '') as inventory_sku,
            coalesce(nullif(trim(i.source_shop_name_chinese), ''), nullif(trim(i.source_shop_name), ''), '') as shop_name_chinese,
            coalesce(i.weight, '') as weight,
            coalesce(i.category_l3, '') as category_l3
     from public.messaging_partner_order_lines l
     left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
     where l.order_id = any($1::uuid[])
     order by l.order_id, l.sort_order asc, l.created_at asc, l.id asc`,
    [orders.map((o) => o.id)]
  )
  return { total, orders, lines }
}
