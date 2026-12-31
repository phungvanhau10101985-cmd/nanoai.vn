/**
 * Kết nối Google Sheet cho bảng Quản lý đơn đặt và gửi — tái sử dụng messaging_partner_google_sheets_settings
 * và hàm syncPartnerOrderToGoogleSheets sẵn có trong nanoai.vn.
 */
import { pgQuery } from '@/lib/db/pg-query'
import { fetchPartnerGoogleSheetsSettingsFromPg } from '@/lib/db/messaging-partner-google-sheets-pg'
import { syncPartnerOrderToGoogleSheets } from '@/lib/messaging/partner-order-google-sheets-sync'
import type { PurchaseGoogleSheetStatus, PurchaseGoogleSheetSyncResult } from './types'

export function buildSheetUrl(spreadsheetId: string | null | undefined, sheetGid?: string | null): string | null {
  const id = (spreadsheetId || '').trim()
  if (!id) return null
  if (/^https?:\/\//i.test(id)) return id
  const gid = (sheetGid || '').trim()
  return gid
    ? `https://docs.google.com/spreadsheets/d/${id}/edit#gid=${gid}`
    : `https://docs.google.com/spreadsheets/d/${id}/edit`
}

export async function getPartnerPurchaseSheetStatus(partnerId: string): Promise<PurchaseGoogleSheetStatus> {
  const s = await fetchPartnerGoogleSheetsSettingsFromPg(partnerId)
  if (!s) {
    return {
      enabled: false,
      sheet_url: null,
      sheet_title: null,
      last_synced_at: null,
      last_order_count: 0,
      last_row_count: 0,
      last_error: null,
    }
  }
  const url = buildSheetUrl(s.spreadsheet_id, null)
  const counts = await pgQuery<{ orders: string; rows: string; last_at: string | null }>(
    `select
       count(*)::text as orders,
       coalesce(sum(coalesce(google_sheet_row_count, 1)), 0)::text as rows,
       max(updated_at)::text as last_at
     from public.messaging_partner_orders
     where partner_id = $1 and google_sheet_row is not null`,
    [partnerId],
  )
  const c = counts[0]
  return {
    enabled: Boolean(s.enabled && url),
    sheet_url: url,
    sheet_title: s.sheet_name || 'Đồng bộ từ web',
    last_synced_at: c?.last_at ?? null,
    last_order_count: Number(c?.orders ?? 0),
    last_row_count: Number(c?.rows ?? 0),
    last_error: null,
  }
}

export async function triggerPartnerPurchaseSheetSync(partnerId: string): Promise<PurchaseGoogleSheetSyncResult> {
  const s = await fetchPartnerGoogleSheetsSettingsFromPg(partnerId)
  const sheetUrl = buildSheetUrl(s?.spreadsheet_id, null)
  if (!s || !s.enabled || !sheetUrl) {
    return {
      ok: false,
      synced_orders: 0,
      synced_rows: 0,
      failed_orders: 0,
      sheet_url: sheetUrl,
      message: 'Chưa cấu hình hoặc chưa bật đồng bộ Google Sheet cho shop này.',
    }
  }
  const rows = await pgQuery<{ id: string }>(
    `select o.id
     from public.messaging_partner_orders o
     where o.partner_id = $1
       and o.status <> 'cancelled'
       and coalesce(o.shipping_status, 'pending') <> 'cancelled'
       and (
         o.status = 'paid_verified'
         or o.verified_at is not null
         or coalesce(o.paid_amount, 0) > 0
         or coalesce(o.required_amount, 0) <= 0
         or coalesce(o.deposit_exception, false) = true
       )
     order by coalesce(o.verified_at, o.created_at) desc
     limit 100`,
    [partnerId],
  )
  let okCount = 0
  let failCount = 0
  for (const r of rows) {
    try {
      await syncPartnerOrderToGoogleSheets(partnerId, r.id)
      okCount += 1
    } catch {
      failCount += 1
    }
  }
  return {
    ok: failCount === 0,
    synced_orders: okCount,
    synced_rows: okCount,
    failed_orders: failCount,
    sheet_url: sheetUrl,
    message:
      failCount > 0
        ? `Đã đồng bộ ${okCount} đơn, lỗi ${failCount} đơn.`
        : `Đã đồng bộ ${okCount} đơn lên Google Sheet.`,
  }
}
