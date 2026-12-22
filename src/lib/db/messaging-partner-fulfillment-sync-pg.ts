/**
 * Lưu & truy vấn cấu hình cổng nhận đồng bộ đơn đã gửi từ đối tác (vd 188.com.vn → NanoAI).
 * Hợp đồng: contracts/partner-fulfillment-sync-v1.md
 */
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import {
  maskFulfillmentPortalUrl,
  type FulfillmentSyncStats,
} from '@/lib/messaging/partner-fulfillment-sync-core'

export type PartnerFulfillmentSyncSettings = {
  partner_id: string
  is_enabled: boolean
  source_name: string
  source_url: string
  source_url_masked: string
  cursor: string | null
  last_synced_at: string | null
  last_ok: boolean | null
  last_error: string | null
  last_stats: FulfillmentSyncStats | null
  last_push_at: string | null
  last_push_ok: boolean | null
  last_push_error: string | null
}

let tableEnsured = false

async function ensureFulfillmentSyncTable(): Promise<void> {
  if (tableEnsured || !isPgConfigured()) return
  try {
    await pgQuery(
      `create table if not exists public.messaging_partner_fulfillment_sync_settings (
         partner_id uuid primary key references public.messaging_partners (id) on delete cascade,
         is_enabled boolean not null default true,
         source_name text not null default '188.com.vn',
         source_url text not null default '',
         source_url_masked text not null default '',
         cursor text,
         last_synced_at timestamptz,
         last_ok boolean,
         last_error text,
         last_stats jsonb,
         last_push_at timestamptz,
         last_push_ok boolean,
         last_push_error text,
         created_at timestamptz not null default now(),
         updated_at timestamptz not null default now()
       )`
    )
    tableEnsured = true
  } catch (e) {
    console.warn('[ensureFulfillmentSyncTable]', e)
  }
}

function isoOrNull(v: unknown): string | null {
  if (!v) return null
  const d = v instanceof Date ? v : new Date(String(v))
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function mapRow(r: Record<string, unknown>): PartnerFulfillmentSyncSettings {
  return {
    partner_id: String(r.partner_id),
    is_enabled: Boolean(r.is_enabled),
    source_name: String(r.source_name || '188.com.vn'),
    source_url: String(r.source_url || ''),
    source_url_masked: String(r.source_url_masked || ''),
    cursor: r.cursor != null ? String(r.cursor) : null,
    last_synced_at: isoOrNull(r.last_synced_at),
    last_ok: r.last_ok == null ? null : Boolean(r.last_ok),
    last_error: r.last_error != null ? String(r.last_error) : null,
    last_stats: (r.last_stats && typeof r.last_stats === 'object'
      ? (r.last_stats as FulfillmentSyncStats)
      : null),
    last_push_at: isoOrNull(r.last_push_at),
    last_push_ok: r.last_push_ok == null ? null : Boolean(r.last_push_ok),
    last_push_error: r.last_push_error != null ? String(r.last_push_error) : null,
  }
}

export async function fetchPartnerFulfillmentSyncSettingsFromPg(
  partnerId: string
): Promise<PartnerFulfillmentSyncSettings | null> {
  if (!isPgConfigured()) return null
  await ensureFulfillmentSyncTable()
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `select partner_id::text, is_enabled, source_name, source_url, source_url_masked,
              cursor, last_synced_at, last_ok, last_error, last_stats,
              last_push_at, last_push_ok, last_push_error
       from public.messaging_partner_fulfillment_sync_settings
       where partner_id = $1::uuid`,
      [partnerId]
    )
    return row ? mapRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerFulfillmentSyncSettingsFromPg]', e)
    return null
  }
}

export async function upsertPartnerFulfillmentSyncSourceFromPg(input: {
  partnerId: string
  sourceUrl: string
  sourceName?: string
}): Promise<PartnerFulfillmentSyncSettings | null> {
  if (!isPgConfigured()) return null
  await ensureFulfillmentSyncTable()
  const cleanUrl = input.sourceUrl.trim()
  const masked = maskFulfillmentPortalUrl(cleanUrl)
  const name = (input.sourceName || '').trim().slice(0, 120) || '188.com.vn'
  await pgQuery(
    `insert into public.messaging_partner_fulfillment_sync_settings (
       partner_id, is_enabled, source_name, source_url, source_url_masked, cursor, updated_at
     ) values ($1::uuid, true, $2, $3, $4, null, now())
     on conflict (partner_id) do update
       set is_enabled = true,
           source_name = excluded.source_name,
           source_url = excluded.source_url,
           source_url_masked = excluded.source_url_masked,
           cursor = case
             when public.messaging_partner_fulfillment_sync_settings.source_url <> excluded.source_url then null
             else public.messaging_partner_fulfillment_sync_settings.cursor
           end,
           updated_at = now()`,
    [input.partnerId, name, cleanUrl, masked]
  )
  return fetchPartnerFulfillmentSyncSettingsFromPg(input.partnerId)
}

export async function setPartnerFulfillmentSyncEnabledFromPg(
  partnerId: string,
  enabled: boolean
): Promise<boolean> {
  if (!isPgConfigured()) return false
  await ensureFulfillmentSyncTable()
  const rows = await pgQuery(
    `update public.messaging_partner_fulfillment_sync_settings
     set is_enabled = $2, updated_at = now()
     where partner_id = $1::uuid
     returning partner_id`,
    [partnerId, enabled]
  )
  return rows.length > 0
}

export async function deletePartnerFulfillmentSyncSourceFromPg(partnerId: string): Promise<boolean> {
  if (!isPgConfigured()) return false
  await ensureFulfillmentSyncTable()
  await pgQuery(
    `update public.messaging_partner_fulfillment_sync_settings
     set source_url = '', source_url_masked = '', cursor = null, is_enabled = false, updated_at = now()
     where partner_id = $1::uuid`,
    [partnerId]
  )
  return true
}

export async function recordPartnerFulfillmentPullResultFromPg(input: {
  partnerId: string
  ok: boolean
  cursor?: string | null
  error?: string | null
  stats?: FulfillmentSyncStats | null
}): Promise<void> {
  if (!isPgConfigured()) return
  await ensureFulfillmentSyncTable()
  await pgQuery(
    `update public.messaging_partner_fulfillment_sync_settings
     set last_synced_at = now(),
         last_ok = $2,
         last_error = $3,
         cursor = coalesce($4, cursor),
         last_stats = coalesce($5::jsonb, last_stats),
         updated_at = now()
     where partner_id = $1::uuid`,
    [
      input.partnerId,
      input.ok,
      input.error ? input.error.slice(0, 1000) : null,
      input.cursor ?? null,
      input.stats ? JSON.stringify(input.stats) : null,
    ]
  )
}

export async function recordPartnerFulfillmentPushResultFromPg(input: {
  partnerId: string
  ok: boolean
  error?: string | null
  stats?: FulfillmentSyncStats | null
}): Promise<void> {
  if (!isPgConfigured()) return
  await ensureFulfillmentSyncTable()
  try {
    await pgQuery(
      `insert into public.messaging_partner_fulfillment_sync_settings (
         partner_id, is_enabled, source_name, source_url, source_url_masked,
         last_push_at, last_push_ok, last_push_error, last_stats, updated_at
       ) values ($1::uuid, true, '188.com.vn', '', '', now(), $2, $3, $4::jsonb, now())
       on conflict (partner_id) do update
         set last_push_at = now(),
             last_push_ok = excluded.last_push_ok,
             last_push_error = excluded.last_push_error,
             last_stats = coalesce(excluded.last_stats, public.messaging_partner_fulfillment_sync_settings.last_stats),
             updated_at = now()`,
      [
        input.partnerId,
        input.ok,
        input.error ? input.error.slice(0, 1000) : null,
        input.stats ? JSON.stringify(input.stats) : null,
      ]
    )
  } catch (e) {
    console.warn('[recordPartnerFulfillmentPushResultFromPg]', e)
  }
}

export async function listDuePartnerFulfillmentSyncSettingsFromPg(
  minIntervalMinutes = 8
): Promise<PartnerFulfillmentSyncSettings[]> {
  if (!isPgConfigured()) return []
  await ensureFulfillmentSyncTable()
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select s.partner_id::text, s.is_enabled, s.source_name, s.source_url, s.source_url_masked,
              s.cursor, s.last_synced_at, s.last_ok, s.last_error, s.last_stats,
              s.last_push_at, s.last_push_ok, s.last_push_error
       from public.messaging_partner_fulfillment_sync_settings s
       join public.messaging_partners p on p.id = s.partner_id
       where s.is_enabled = true
         and trim(coalesce(s.source_url, '')) <> ''
         and coalesce(p.is_active, false) = true
         and p.purge_at is null
         and (s.last_synced_at is null or s.last_synced_at < now() - make_interval(mins => $1))
       order by s.last_synced_at asc nulls first
       limit 40`,
      [Math.max(1, Math.floor(minIntervalMinutes))]
    )
    return rows.map(mapRow)
  } catch (e) {
    console.warn('[listDuePartnerFulfillmentSyncSettingsFromPg]', e)
    return []
  }
}

/** Kho cần báo khi đơn thay đổi: shop bật cổng xuất đơn + đã dán link cổng đơn đã gửi của kho (188). */
export async function fetchPartnerHubNotifyTargetFromPg(
  orderId: string
): Promise<{ partner_id: string; source_url: string } | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ partner_id: string; source_url: string }>(
      `select o.partner_id::text as partner_id, f.source_url
       from public.messaging_partner_orders o
       join public.messaging_partner_fulfillment_sync_settings f on f.partner_id = o.partner_id
       join public.messaging_partner_order_export_settings x on x.partner_id = o.partner_id
       where o.id = $1::uuid
         and f.is_enabled = true
         and x.is_enabled = true
         and trim(coalesce(f.source_url, '')) <> ''
       limit 1`,
      [orderId]
    )
    return row ? { partner_id: String(row.partner_id), source_url: String(row.source_url) } : null
  } catch {
    // Bảng cấu hình chưa được tạo (shop chưa từng kết nối kho) → không cần báo.
    return null
  }
}

export async function hasPartnerFulfillmentEventKeyFromPg(
  orderId: string,
  syncKey: string
): Promise<boolean> {
  if (!isPgConfigured() || !syncKey.trim()) return false
  try {
    const row = await pgQueryOne<{ hit: number }>(
      `select 1 as hit
       from public.messaging_partner_order_events
       where order_id = $1::uuid
         and metadata->>'fulfillment_sync_key' = $2
       limit 1`,
      [orderId, syncKey]
    )
    return Boolean(row?.hit)
  } catch {
    return false
  }
}

export async function updatePartnerOrderFromFulfillmentSyncFromPg(input: {
  partnerId: string
  orderId: string
  shippingStatus: string | null
  shippingProvider?: string | null
  trackingNumber?: string | null
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const tracking = (input.trackingNumber || '').trim()
  const provider = (input.shippingProvider || '').trim()
  const nextStatus = input.shippingStatus ? input.shippingStatus.trim() : null
  const rows = await pgQuery<{ id: string }>(
    `update public.messaging_partner_orders o
     set shipping_status = case
           when $3::text is null then o.shipping_status
           when coalesce(o.shipping_status, 'pending') in ('cancelled', 'returned') then o.shipping_status
           when coalesce(o.shipping_status, 'pending') = 'delivered' and $3::text <> 'returned' then o.shipping_status
           when coalesce(o.shipping_status, 'pending') = 'shipping' and $3::text in ('pending', 'confirmed', 'packing') then o.shipping_status
           when coalesce(o.shipping_status, 'pending') = 'packing' and $3::text in ('pending', 'confirmed') then o.shipping_status
           when coalesce(o.shipping_status, 'pending') = 'confirmed' and $3::text = 'pending' then o.shipping_status
           else $3::text
         end,
         shipping_provider = case
           when $4 <> '' then $4
           when $5 <> '' and coalesce(o.shipping_provider, '') = '' then 'EMS'
           else o.shipping_provider
         end,
         tracking_number = case
           when $5 <> '' then $5
           else o.tracking_number
         end,
         delivered_at = case
           when $3::text = 'delivered' then coalesce(o.delivered_at, now())
           else o.delivered_at
         end,
         updated_at = now()
     where o.partner_id = $1::uuid
       and o.id = $2::uuid
       and o.status <> 'cancelled'
     returning o.id::text as id`,
    [input.partnerId, input.orderId, nextStatus, provider, tracking]
  )
  return rows.length > 0
}
