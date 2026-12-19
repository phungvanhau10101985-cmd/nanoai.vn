import { NextRequest, NextResponse } from 'next/server'
import { isPgConfigured } from '@/lib/db/pool'
import {
  resolveOrderExportTokenFromPg,
  touchOrderExportAccessFromPg,
} from '@/lib/db/messaging-partner-order-export-pg'
import { ORDER_EXPORT_TOKEN_RE } from '@/lib/messaging/partner-order-export'
import { parseFulfillmentSyncPayload } from '@/lib/messaging/partner-fulfillment-sync-core'
import { ingestPartnerFulfillmentBatch } from '@/lib/messaging/partner-fulfillment-sync'
import { recordPartnerFulfillmentPushResultFromPg } from '@/lib/db/messaging-partner-fulfillment-sync-pg'
import {
  getClientIpFromRequest,
  getRateLimitRetryAfterSec,
  isRateLimited,
} from '@/lib/api/simple-ip-rate-limit'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }

function fail(status: number, error: string, extra?: HeadersInit) {
  return NextResponse.json({ success: false, error }, { status, headers: { ...NO_STORE, ...extra } })
}

/**
 * Cổng nhận đẩy tức thời đơn đã gửi EMS & trạng thái xử lý từ kho/đối tác (vd 188.com.vn).
 * Dùng chung token bí mật của cổng xuất đơn shop (contracts/partner-fulfillment-sync-v1.md).
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params
  const ip = getClientIpFromRequest(req)
  const rlKey = `order-fulfillment-push:${ip}`
  if (isRateLimited(rlKey, 180, 60_000)) {
    const retry = getRateLimitRetryAfterSec(rlKey)
    return fail(429, 'Gọi quá nhiều, thử lại sau.', { 'Retry-After': String(retry) })
  }
  if (!ORDER_EXPORT_TOKEN_RE.test(token ?? '')) return fail(404, 'Link không tồn tại hoặc đã bị thay.')
  if (!isPgConfigured()) return fail(503, 'Máy chủ chưa cấu hình cơ sở dữ liệu.')

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return fail(400, 'Thân yêu cầu không phải JSON hợp lệ.')
  }

  const parsed = parseFulfillmentSyncPayload(body)
  if (!parsed.ok) return fail(400, parsed.error)
  if (parsed.items.length > 500) {
    return fail(400, 'Mỗi lần đẩy tối đa 500 đơn.')
  }

  try {
    const shop = await resolveOrderExportTokenFromPg(token)
    if (!shop) return fail(404, 'Link không tồn tại hoặc đã bị thay.')
    if (!shop.partner_active) return fail(403, 'Shop đang ngừng hoạt động.')
    if (!shop.is_enabled) return fail(403, 'Shop đang tắt cổng đồng bộ đơn.')

    void touchOrderExportAccessFromPg(shop.partner_id)
    const stats = await ingestPartnerFulfillmentBatch({
      partnerId: shop.partner_id,
      items: parsed.items,
      hubName: parsed.hubName,
    })
    await recordPartnerFulfillmentPushResultFromPg({
      partnerId: shop.partner_id,
      ok: stats.errors.length === 0,
      error: stats.errors.length ? stats.errors.slice(0, 5).join('; ') : null,
      stats,
    })
    return NextResponse.json(
      {
        success: true,
        shop: { id: shop.partner_id, name: shop.display_name },
        stats,
      },
      { headers: NO_STORE }
    )
  } catch (e) {
    console.warn('[shop-orders/export/fulfillment-sync]', e)
    return fail(500, 'Lỗi máy chủ khi nhận đồng bộ đơn đã gửi.')
  }
}
