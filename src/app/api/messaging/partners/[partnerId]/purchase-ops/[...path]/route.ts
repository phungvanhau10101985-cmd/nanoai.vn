import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { assertPartnerDashboardAccess } from '@/lib/partner-website/partner-website-auth'
import {
  PurchaseFlowError,
  addPurchaseTagOption,
  bulkTrackingByTqOrder,
  fetchSinglePurchaseOrder,
  getPurchaseStageCounts,
  getPurchaseTagOptions,
  listPurchaseOrders,
  lookupOrderByCode,
  receivePurchaseItems,
  scanPurchaseCode,
  setOrderTags,
  updateOrderPacking,
  updatePurchaseItems,
} from '@/lib/messaging/purchase-ops/purchase-flow'
import {
  EmsDispatchError,
  dispatchOrdersToEms,
  exportEmsDispatchExcel,
  exportPurchaseOrdersExcelBuffer,
  listEmsDispatchDateGroups,
} from '@/lib/messaging/purchase-ops/purchase-ems-dispatch'
import {
  ExternalOrderError,
  createExternalOrder,
  createOrderSource,
  deleteOrderSource,
  listOrderSources,
  lookupExternalProduct,
  pushOrderSourceFulfillment,
  rotateOrderSourceOutboundToken,
  syncOrderSourceNow,
  updateOrderSource,
} from '@/lib/messaging/purchase-ops/external-orders'
import {
  fullEditPurchaseOrder,
  getOrderRevisions,
  getOrderShipmentTimeline,
  performOrderShipmentAction,
  quickUpdatePurchaseOrder,
} from '@/lib/messaging/purchase-ops/order-edit'
import {
  isOrderImageSearchConfigured,
  visualSearchPartnerOrderItems,
} from '@/lib/messaging/purchase-ops/order-image-search'
import {
  getPartnerPurchaseSheetStatus,
  triggerPartnerPurchaseSheetSync,
} from '@/lib/messaging/purchase-ops/purchase-sheet-sync'
import type { EmsDispatchGroupInput, ExternalOrderChannel } from '@/lib/messaging/purchase-ops/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ partnerId: string; path: string[] }> }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function authorize(partnerId: string) {
  if (!isPgConfigured()) return { ok: false as const, status: 503, error: 'Database not configured', userId: '', userLabel: '' }
  if (!UUID_RE.test(partnerId)) return { ok: false as const, status: 400, error: 'partnerId không hợp lệ', userId: '', userLabel: '' }
  const auth = await getUserForCreditAction()
  if ('error' in auth) return { ok: false as const, status: 401, error: auth.error, userId: '', userLabel: '' }
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders_profit')
  if (!access.ok) return { ok: false as const, status: access.status, error: access.error, userId: '', userLabel: '' }
  const label = (auth.user.email || auth.user.id || 'Admin').slice(0, 120)
  return { ok: true as const, userId: auth.user.id, userLabel: label }
}

function jsonErr(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message, detail: message }, { status })
}

function parseUuidList(raw: string | null): string[] | null {
  if (!raw) return null
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => UUID_RE.test(s))
  return list.length > 0 ? Array.from(new Set(list)) : null
}

function originFromReq(req: NextRequest): string {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || ''
  const proto = req.headers.get('x-forwarded-proto') || 'https'
  return host ? `${proto}://${host}` : ''
}

function xlsxRes(buf: Buffer, filename: string) {
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}

async function handle(req: NextRequest, ctx: Ctx) {
  const { partnerId, path: parts } = await ctx.params
  const auth = await authorize(partnerId)
  if (!auth.ok) return jsonErr(auth.error, auth.status)

  const segs = (parts || []).map((p) => decodeURIComponent(p))
  const joined = segs.join('/')
  const sp = req.nextUrl.searchParams
  const method = req.method.toUpperCase()

  try {
    // ===== ORDERS LIST / COUNTS / TAGS =====
    if (method === 'GET' && joined === 'orders') {
      const data = await listPurchaseOrders({
        partnerId,
        preset: sp.get('preset'),
        purchaseStage: sp.get('purchase_stage'),
        tag: sp.get('tag'),
        shopNameChinese: sp.get('shop_name_chinese'),
        orderChannel: sp.get('order_channel'),
        externalSourceId: sp.get('external_source_id'),
        dateFrom: sp.get('date_from'),
        dateTo: sp.get('date_to'),
        dateBasis: sp.get('date_basis'),
        q: sp.get('q'),
        matchItemIds: parseUuidList(sp.get('match_item_ids')),
        skip: Number(sp.get('skip') ?? 0),
        limit: Number(sp.get('limit') ?? 50),
      })
      return NextResponse.json(data)
    }

    if (method === 'GET' && joined === 'counts') {
      const counts = await getPurchaseStageCounts(partnerId, {
        orderChannel: sp.get('order_channel'),
        externalSourceId: sp.get('external_source_id'),
      })
      return NextResponse.json(counts)
    }

    if (method === 'GET' && joined === 'tag-options') {
      const data = await getPurchaseTagOptions(partnerId)
      return NextResponse.json(data)
    }

    if (method === 'POST' && joined === 'tag-options') {
      const body = (await req.json().catch(() => ({}))) as { name?: string }
      const data = await addPurchaseTagOption(partnerId, String(body.name || ''))
      return NextResponse.json(data)
    }

    if (method === 'GET' && joined === 'orders/lookup') {
      const code = sp.get('code') || ''
      const order = await lookupOrderByCode(partnerId, code)
      if (!order) return jsonErr(`Không tìm thấy đơn ${code}.`, 404)
      return NextResponse.json(order)
    }

    // ===== SINGLE ORDER & ACTIONS =====
    if (segs[0] === 'orders' && segs[1] && UUID_RE.test(segs[1])) {
      const orderId = segs[1]
      const sub = segs.slice(2).join('/')

      if (method === 'GET' && sub === '') {
        const order = await fetchSinglePurchaseOrder(partnerId, orderId)
        if (!order) return jsonErr('Không tìm thấy đơn hàng.', 404)
        return NextResponse.json(order)
      }
      if (method === 'PATCH' && sub === '') {
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
        const updated = await quickUpdatePurchaseOrder({
          partnerId,
          orderId,
          userId: auth.userId,
          userLabel: auth.userLabel,
          patch: body as Parameters<typeof quickUpdatePurchaseOrder>[0]['patch'],
        })
        return NextResponse.json(updated)
      }
      if (method === 'PUT' && sub === 'edit') {
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
        const updated = await fullEditPurchaseOrder({
          partnerId,
          orderId,
          userId: auth.userId,
          userLabel: auth.userLabel,
          payload: body as Parameters<typeof fullEditPurchaseOrder>[0]['payload'],
        })
        return NextResponse.json(updated)
      }
      if (method === 'GET' && sub === 'revisions') {
        const revisions = await getOrderRevisions(partnerId, orderId)
        return NextResponse.json({ items: revisions })
      }
      if (method === 'GET' && sub === 'shipment-timeline') {
        const timeline = await getOrderShipmentTimeline(partnerId, orderId)
        if (!timeline) return jsonErr('Không tìm thấy đơn hàng.', 404)
        return NextResponse.json(timeline)
      }
      if (method === 'POST' && sub === 'shipment-action') {
        const body = (await req.json().catch(() => ({}))) as {
          action?: 'start-vn-packing' | 'clear-customs' | 'out-for-confirm' | 'approve-return' | 'refund-deposit'
          note?: string
          refund_amount?: number
        }
        if (!body.action) return jsonErr('Thiếu action.', 400)
        const updated = await performOrderShipmentAction({
          partnerId,
          orderId,
          userId: auth.userId,
          userLabel: auth.userLabel,
          action: body.action,
          note: body.note,
          refundAmount: body.refund_amount,
        })
        return NextResponse.json(updated)
      }
      if (method === 'PATCH' && sub === 'tags') {
        const body = (await req.json().catch(() => ({}))) as { tags?: string[] }
        const updated = await setOrderTags(partnerId, orderId, Array.isArray(body.tags) ? body.tags : [])
        return NextResponse.json(updated)
      }
      if (method === 'PATCH' && sub === 'packing') {
        const body = (await req.json().catch(() => ({}))) as { packing?: boolean }
        const updated = await updateOrderPacking(partnerId, orderId, Boolean(body.packing))
        return NextResponse.json(updated)
      }
    }

    // ===== PURCHASE ITEMS / SCAN / RECEIVE / BULK TRACKING =====
    if (method === 'PATCH' && joined === 'items/purchase') {
      const body = (await req.json().catch(() => ({}))) as {
        item_ids?: string[]
        tq_order_no?: string | null
        tq_tracking_no?: string | null
        purchased?: boolean | null
        received?: boolean | null
        packing?: boolean | null
        purchase_status?: string | null
        product_sku?: string | null
        product_url?: string | null
        shop_name_chinese?: string | null
        weight_grams?: number | null
      }
      const itemIds = Array.isArray(body.item_ids) ? body.item_ids.filter((id) => UUID_RE.test(id)) : []
      if (itemIds.length === 0) return jsonErr('Thiếu danh sách dòng sản phẩm.', 400)
      const orders = await updatePurchaseItems({
        partnerId,
        itemIds,
        tqOrderNo: body.tq_order_no,
        tqTrackingNo: body.tq_tracking_no,
        purchased: body.purchased,
        received: body.received,
        packing: body.packing,
        purchaseStatus: body.purchase_status,
        productSku: body.product_sku,
        productUrl: body.product_url,
        shopNameChinese: body.shop_name_chinese,
        weightGrams: body.weight_grams,
      })
      return NextResponse.json({ ok: true, orders })
    }

    if (method === 'POST' && joined === 'scan') {
      const body = (await req.json().catch(() => ({}))) as { code?: string }
      const res = await scanPurchaseCode(partnerId, String(body.code || ''))
      return NextResponse.json(res)
    }

    if (method === 'POST' && joined === 'receive') {
      const body = (await req.json().catch(() => ({}))) as { item_ids?: string[] }
      const itemIds = Array.isArray(body.item_ids) ? body.item_ids.filter((id) => UUID_RE.test(id)) : []
      const orders = await receivePurchaseItems(partnerId, itemIds)
      return NextResponse.json({ ok: true, orders })
    }

    if (method === 'POST' && joined === 'bulk-tracking') {
      const body = (await req.json().catch(() => ({}))) as {
        pairs?: Array<{ tq_order_no: string; tq_tracking_no: string }>
      }
      const res = await bulkTrackingByTqOrder(partnerId, Array.isArray(body.pairs) ? body.pairs : [])
      return NextResponse.json({ ok: true, ...res })
    }

    // ===== VISUAL / SEMANTIC AI SEARCH =====
    if (method === 'POST' && joined === 'visual-search') {
      if (!isOrderImageSearchConfigured()) {
        return jsonErr('Chưa cấu hình GEMINI_API_KEY trên server.', 503)
      }
      const form = await req.formData().catch(() => null)
      if (!form) return jsonErr('Dữ liệu tìm kiếm không hợp lệ.', 400)
      const file = form.get('file')
      const q = String(form.get('q') || '').trim()
      let fileBytes: Buffer | undefined
      if (file instanceof File && file.size > 0) {
        if (file.size > 10 * 1024 * 1024) return jsonErr('Ảnh vượt quá 10 MB.', 400)
        fileBytes = Buffer.from(await file.arrayBuffer())
      }
      if (!fileBytes && q.length < 2) {
        return jsonErr('Cần gửi ảnh hoặc mô tả sản phẩm.', 400)
      }
      const result = await visualSearchPartnerOrderItems({ partnerId, fileBytes, queryText: q })
      return NextResponse.json(result)
    }

    // ===== EMS DISPATCH & EXCEL EXPORTS =====
    if (method === 'GET' && joined === 'ems-batches') {
      const groups = await listEmsDispatchDateGroups(partnerId)
      return NextResponse.json({ dates: groups })
    }

    if (method === 'POST' && joined === 'ems-dispatch') {
      const body = (await req.json().catch(() => ({}))) as {
        dispatch_date?: string
        groups?: EmsDispatchGroupInput[]
      }
      const res = await dispatchOrdersToEms({
        partnerId,
        userId: auth.userId,
        dispatchDate: body.dispatch_date,
        groups: Array.isArray(body.groups) ? body.groups : [],
      })
      return NextResponse.json(res)
    }

    if (method === 'GET' && joined === 'ems-export') {
      const format = sp.get('format') === 'shipping-import' ? 'shipping-import' : 'ems'
      const { buffer, filename } = await exportEmsDispatchExcel({
        partnerId,
        format,
        batchId: sp.get('batch_id'),
        dispatchDate: sp.get('dispatch_date'),
      })
      return xlsxRes(buffer, filename)
    }

    if (method === 'GET' && joined === 'purchase-export') {
      const list = await listPurchaseOrders({
        partnerId,
        preset: sp.get('preset'),
        purchaseStage: sp.get('purchase_stage'),
        tag: sp.get('tag'),
        shopNameChinese: sp.get('shop_name_chinese'),
        orderChannel: sp.get('order_channel'),
        externalSourceId: sp.get('external_source_id'),
        dateFrom: sp.get('date_from'),
        dateTo: sp.get('date_to'),
        dateBasis: sp.get('date_basis'),
        q: sp.get('q'),
        matchItemIds: parseUuidList(sp.get('match_item_ids')),
        skip: 0,
        limit: 5000,
      })
      const buffer = exportPurchaseOrdersExcelBuffer(list.items)
      return xlsxRes(buffer, `don_dat_gui_${Date.now()}.xlsx`)
    }

    // ===== EXTERNAL ORDERS (ZALO/FB) & PRODUCT LOOKUP =====
    if (method === 'GET' && joined === 'external-products/lookup') {
      const q = sp.get('q') || ''
      const product = await lookupExternalProduct(partnerId, q)
      return NextResponse.json({ product })
    }

    if (method === 'POST' && joined === 'external-orders') {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
      const order = await createExternalOrder({
        partnerId,
        order_channel: (String(body.order_channel || 'zalo') as ExternalOrderChannel),
        customer_name: String(body.customer_name || ''),
        customer_phone: body.customer_phone ? String(body.customer_phone) : null,
        customer_email: body.customer_email ? String(body.customer_email) : null,
        customer_address: body.customer_address ? String(body.customer_address) : null,
        customer_note: body.customer_note ? String(body.customer_note) : null,
        purchase_note: body.purchase_note ? String(body.purchase_note) : null,
        shipping_fee: Number(body.shipping_fee ?? 0),
        discount_amount: Number(body.discount_amount ?? 0),
        deposit_amount: Number(body.deposit_amount ?? 0),
        deposit_paid: Number(body.deposit_paid ?? 0),
        mark_deposit_paid: Boolean(body.mark_deposit_paid),
        requires_deposit: body.requires_deposit !== false,
        items: Array.isArray(body.items) ? (body.items as Parameters<typeof createExternalOrder>[0]['items']) : [],
      })
      return NextResponse.json(order, { status: 201 })
    }

    // ===== ORDER SOURCES (EXTERNAL SYNC) =====
    if (method === 'GET' && joined === 'sources') {
      const sources = await listOrderSources(partnerId, originFromReq(req))
      return NextResponse.json({ items: sources })
    }

    if (method === 'POST' && joined === 'sources') {
      const body = (await req.json().catch(() => ({}))) as {
        name?: string
        url?: string
        shop_name?: string
        enabled?: boolean
      }
      const source = await createOrderSource(
        partnerId,
        {
          name: String(body.name || ''),
          url: String(body.url || ''),
          shop_name: body.shop_name,
          enabled: body.enabled,
        },
        originFromReq(req),
      )
      return NextResponse.json(source, { status: 201 })
    }

    if (segs[0] === 'sources' && segs[1] && UUID_RE.test(segs[1])) {
      const sourceId = segs[1]
      const sub = segs.slice(2).join('/')
      if (method === 'PATCH' && sub === '') {
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
        const source = await updateOrderSource(partnerId, sourceId, body, originFromReq(req))
        return NextResponse.json(source)
      }
      if (method === 'DELETE' && sub === '') {
        await deleteOrderSource(partnerId, sourceId)
        return NextResponse.json({ ok: true })
      }
      if (method === 'POST' && sub === 'sync') {
        const res = await syncOrderSourceNow(partnerId, sourceId)
        return NextResponse.json(res)
      }
      if (method === 'POST' && sub === 'push-fulfillment') {
        const res = await pushOrderSourceFulfillment(partnerId, sourceId)
        return NextResponse.json(res)
      }
      if (method === 'POST' && sub === 'rotate-outbound') {
        const source = await rotateOrderSourceOutboundToken(partnerId, sourceId, originFromReq(req))
        return NextResponse.json(source)
      }
    }

    // ===== GOOGLE SHEET SYNC =====
    if (method === 'GET' && joined === 'sheet-config') {
      const status = await getPartnerPurchaseSheetStatus(partnerId)
      return NextResponse.json(status)
    }

    if (method === 'POST' && joined === 'sheet-sync') {
      const res = await triggerPartnerPurchaseSheetSync(partnerId)
      return NextResponse.json(res)
    }

    return jsonErr(`Không hỗ trợ endpoint: ${method} ${joined}`, 404)
  } catch (err) {
    if (err instanceof PurchaseFlowError || err instanceof EmsDispatchError || err instanceof ExternalOrderError || err instanceof RangeError) {
      return jsonErr(err.message, 400)
    }
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ nội bộ'
    console.error('[purchase-ops]', method, joined, msg)
    return jsonErr(msg, 500)
  }
}

export const GET = handle
export const POST = handle
export const PUT = handle
export const PATCH = handle
export const DELETE = handle
