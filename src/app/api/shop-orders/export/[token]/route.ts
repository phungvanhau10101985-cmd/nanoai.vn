import { NextRequest, NextResponse } from 'next/server'
import { isPgConfigured } from '@/lib/db/pool'
import {
  fetchDepositedOrdersExportPageFromPg,
  resolveOrderExportTokenFromPg,
  touchOrderExportAccessFromPg,
} from '@/lib/db/messaging-partner-order-export-pg'
import {
  ORDER_EXPORT_CONTRACT,
  ORDER_EXPORT_TOKEN_RE,
  ORDER_EXPORT_VERSION,
  mapOrderForExport,
  parseOrderExportQuery,
  type ExportLineSource,
} from '@/lib/messaging/partner-order-export'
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
 * Cổng xuất đơn đã cọc của shop — link bí mật, không cần header.
 * Hợp đồng: contracts/deposited-orders-export-v1.md
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params
  const ip = getClientIpFromRequest(req)
  const rlKey = `order-export:${ip}`
  if (isRateLimited(rlKey, 120, 60_000)) {
    const retry = getRateLimitRetryAfterSec(rlKey)
    return fail(429, 'Gọi quá nhiều, thử lại sau.', { 'Retry-After': String(retry) })
  }
  if (!ORDER_EXPORT_TOKEN_RE.test(token ?? '')) return fail(404, 'Link không tồn tại hoặc đã bị thay.')
  if (!isPgConfigured()) return fail(503, 'Máy chủ chưa cấu hình cơ sở dữ liệu.')

  const parsed = parseOrderExportQuery(req.nextUrl.searchParams)
  if (!parsed.ok) return fail(400, parsed.error)
  const { updatedSince, page, limit } = parsed.query

  try {
    const shop = await resolveOrderExportTokenFromPg(token)
    if (!shop) return fail(404, 'Link không tồn tại hoặc đã bị thay.')
    if (!shop.partner_active) return fail(403, 'Shop đang ngừng hoạt động.')
    if (!shop.is_enabled) return fail(403, 'Shop đang tắt cổng xuất đơn.')

    const serverTime = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
    const { total, orders, lines } = await fetchDepositedOrdersExportPageFromPg({
      partnerId: shop.partner_id,
      updatedSince,
      offset: (page - 1) * limit,
      limit,
    })
    const byOrder = new Map<string, ExportLineSource[]>()
    for (const l of lines) {
      const list = byOrder.get(l.order_id) ?? []
      list.push(l)
      byOrder.set(l.order_id, list)
    }
    void touchOrderExportAccessFromPg(shop.partner_id)
    return NextResponse.json(
      {
        success: true,
        contract: ORDER_EXPORT_CONTRACT,
        version: ORDER_EXPORT_VERSION,
        server_time: serverTime,
        shop: { id: shop.partner_id, name: shop.display_name },
        pagination: {
          page,
          limit,
          total_records: total,
          total_pages: Math.max(1, Math.ceil(total / limit)),
        },
        data: orders.map((o) => mapOrderForExport(o, byOrder.get(o.id) ?? [])),
      },
      { headers: NO_STORE }
    )
  } catch (e) {
    console.warn('[shop-orders/export]', e)
    return fail(500, 'Lỗi máy chủ khi xuất đơn.')
  }
}
