/**
 * Bộ xử lý đồng bộ đơn đã gửi & trạng thái xử lý từ kho/đối tác (188.com.vn → shop NanoAI).
 * Dùng chung cho cả:
 * - Push tức thời (POST /api/shop-orders/export/[token]/fulfillment-sync)
 * - Pull định kỳ / thủ công từ cổng xuất ngược trên 188 (GET .../partner-fulfillment/export/[token])
 *
 * Hợp đồng: contracts/partner-fulfillment-sync-v1.md
 */
import {
  fetchPartnerOrderByIdForPartnerFromPg,
  fetchPartnerOrderByPaymentReferenceForPartnerFromPg,
  insertPartnerOrderEventFromPg,
  type PartnerOrderRow,
} from '@/lib/db/messaging-partner-orders-pg'
import {
  persistPartnerEmsImportBatchFromPg,
  upsertPartnerEmsRecordFromPg,
  fetchPartnerEmsRecordByReferenceFromPg,
} from '@/lib/db/messaging-partner-ems-shipping-pg'
import {
  deductPartnerOrderWarehouseStockFromPg,
  fetchPartnerOrderFulfillmentContextFromPg,
  fetchPartnerOrderShipmentEventsFromPg,
  replacePartnerOrderShipmentEventsFromPg,
  seedPartnerOrderShipmentTimelineFromPg,
} from '@/lib/db/messaging-partner-order-shipment-pg'
import {
  fetchPartnerFulfillmentSyncSettingsFromPg,
  hasPartnerFulfillmentEventKeyFromPg,
  listDuePartnerFulfillmentSyncSettingsFromPg,
  recordPartnerFulfillmentPullResultFromPg,
  updatePartnerOrderFromFulfillmentSyncFromPg,
} from '@/lib/db/messaging-partner-fulfillment-sync-pg'
import {
  PARTNER_FULFILLMENT_SYNC_CONTRACT,
  advanceShipmentEventsForFulfillmentStage,
  buildFulfillmentPortalPageUrl,
  parseFulfillmentSyncPayload,
  shouldAdvanceShippingStatus,
  targetShippingStatusForStage,
  validateFulfillmentPortalUrl,
  type FulfillmentOrderSyncItem,
  type FulfillmentStage,
  type FulfillmentSyncStats,
} from '@/lib/messaging/partner-fulfillment-sync-core'
import {
  emailCustomerOrderCancelled,
  emailCustomerShippingStatusChanged,
} from '@/lib/messaging/partner-order-customer-email'
import { notifyPartnerCustomerEmsUpdateWebApp } from '@/lib/messaging/partner-customer-webapp-notify'
import { runPartnerOrderDeliveredHook } from '@/lib/messaging/fulfillment/order-delivered-hook'
import { isValidUuidString } from '@/lib/validate-uuid'

const PULL_TIMEOUT_MS = 25_000
const PULL_PAGE_LIMIT = 100
const PULL_MAX_PAGES = 100

function stageEventCopy(item: FulfillmentOrderSyncItem, hubName: string): { title: string; detail: string } {
  const hubTag = item.hub_order_code ? `${hubName} (${item.hub_order_code})` : hubName
  const tracking = (item.ems?.ems_tracking_code || item.ems?.reference_code || '').trim()
  const tqOrders = [...new Set(item.items.map((i) => i.tq_order_no).filter(Boolean))]
  const tqTracks = [...new Set(item.items.map((i) => i.tq_tracking_no).filter(Boolean))]

  switch (item.fulfillment_stage) {
    case 'purchased':
      return {
        title: 'Kho đã đặt hàng Trung Quốc',
        detail: [hubTag, tqOrders.length ? `Mã đơn TQ: ${tqOrders.join(', ')}` : ''].filter(Boolean).join(' · '),
      }
    case 'in_transit_cn':
      return {
        title: 'Đã có mã vận chuyển Trung Quốc',
        detail: [hubTag, tqTracks.length ? `Mã VC TQ: ${tqTracks.join(', ')}` : ''].filter(Boolean).join(' · '),
      }
    case 'arrived_vn':
      return {
        title: 'Hàng đã về kho Việt Nam',
        detail: `${hubTag} đã nhận đủ hàng tại kho VN, chuẩn bị đóng gói gửi khách.`,
      }
    case 'packing':
      return {
        title: 'Kho đang đóng hàng gửi khách',
        detail: `${hubTag} đang đóng gói chuẩn bị bàn giao EMS.`,
      }
    case 'shipping':
      return {
        title: 'Đơn hàng đã được gửi EMS',
        detail: [hubTag, tracking ? `Mã vận đơn: ${tracking}` : '', item.ems?.ems_status || '']
          .filter(Boolean)
          .join(' · '),
      }
    case 'delivered':
      return {
        title: 'EMS giao hàng thành công',
        detail: [hubTag, tracking ? `Mã vận đơn: ${tracking}` : ''].filter(Boolean).join(' · '),
      }
    case 'returned':
      return {
        title: 'Đơn hàng hoàn về kho',
        detail: [hubTag, tracking ? `Mã vận đơn: ${tracking}` : '', item.ems?.ems_status || '']
          .filter(Boolean)
          .join(' · '),
      }
    case 'cancelled':
      return {
        title: 'Đơn bị huỷ từ kho xử lý',
        detail: [hubTag, item.cancelled_reason || ''].filter(Boolean).join(' · '),
      }
    case 'out_of_stock':
      return {
        title: 'Cảnh báo: Kho báo hết hàng',
        detail: `${hubTag} đánh dấu hết hàng — shop cần liên hệ khách đổi mẫu hoặc hoàn cọc.`,
      }
    default:
      return {
        title: 'Cập nhật trạng thái xử lý đơn',
        detail: hubTag,
      }
  }
}

async function resolvePartnerOrder(
  partnerId: string,
  item: FulfillmentOrderSyncItem
): Promise<PartnerOrderRow | null> {
  if (item.external_order_id && isValidUuidString(item.external_order_id)) {
    const byId = await fetchPartnerOrderByIdForPartnerFromPg(partnerId, item.external_order_id)
    if (byId) return byId
  }
  if (item.partner_order_code) {
    const byCode = await fetchPartnerOrderByPaymentReferenceForPartnerFromPg(partnerId, item.partner_order_code)
    if (byCode) return byCode
  }
  return null
}

type SingleApplyResult = {
  status: 'updated' | 'unchanged' | 'skipped'
  emsRecord?: {
    id: string
    created: boolean
    referenceCode: string
    recipientLabel: string | null
    orderCode: string | null
    orderId: string
    codAmount: number | null
    syncStatus: string
    syncMessage: string
  }
  notified: boolean
}

export async function applyPartnerFulfillmentOrderUpdate(input: {
  partnerId: string
  item: FulfillmentOrderSyncItem
  hubName?: string
  rowNumber?: number
}): Promise<SingleApplyResult> {
  const hubName = (input.hubName || '188.com.vn').trim() || '188.com.vn'
  const { partnerId, item } = input
  const beforeOrder = await resolvePartnerOrder(partnerId, item)
  if (!beforeOrder) {
    return { status: 'skipped', notified: false }
  }

  let changed = false
  let notified = false

  // 1. Upsert bản ghi Vận chuyển EMS trên NanoAI (giống hệt luồng import EMS)
  let emsResult: SingleApplyResult['emsRecord']
  const refCode = (item.ems?.reference_code || item.ems?.ems_tracking_code || '').trim().toUpperCase()
  const trackingToSave = (item.ems?.ems_tracking_code || item.ems?.reference_code || '').trim().toUpperCase()
  const beforeEms = refCode ? await fetchPartnerEmsRecordByReferenceFromPg(partnerId, refCode) : null

  if (item.ems && refCode) {
    const isDelivered = item.fulfillment_stage === 'delivered' || item.ems.ems_phase === 'delivered'
    const isReturned = item.fulfillment_stage === 'returned' || item.ems.ems_phase === 'returned'
    const emsPhase = item.ems.ems_phase || (isDelivered ? 'delivered' : isReturned ? 'returned' : 'posted')
    const emsStatusText =
      item.ems.ems_status ||
      (isDelivered
        ? 'EMS giao thành công'
        : isReturned
          ? 'EMS hoàn hàng'
          : `Đã tạo đơn gửi EMS từ ${hubName} (${refCode})`)
    const syncMessage = `Đồng bộ từ ${hubName}${item.hub_order_code ? ` (${item.hub_order_code})` : ''} · ${
      isDelivered ? 'Đã giao' : isReturned ? 'Đơn hoàn' : 'Đã gửi EMS'
    }`
    const sourceFilename =
      item.ems.source_filename || `${hubName} · Đồng bộ đơn gửi (${new Date().toISOString().slice(0, 10)})`

    const existingBelongsToOtherOrder = Boolean(
      beforeEms?.order_id && beforeEms.order_id !== beforeOrder.id
    )
    const saved = await upsertPartnerEmsRecordFromPg({
      partnerId,
      referenceCode: refCode,
      productCode: item.ems.product_code || item.items[0]?.sku || null,
      recipientLabel: item.ems.recipient_label || beforeOrder.customer_name || '',
      orderCode: existingBelongsToOtherOrder
        ? beforeEms?.order_code || beforeOrder.payment_reference || item.partner_order_code || null
        : beforeOrder.payment_reference || item.partner_order_code || null,
      orderId: existingBelongsToOtherOrder ? beforeEms?.order_id || beforeOrder.id : beforeOrder.id,
      excelRowNumber: input.rowNumber ?? null,
      orderStatus: isDelivered ? 'delivered' : isReturned ? 'returned' : 'shipping',
      trackingNumberSaved: trackingToSave || refCode,
      emsTrackingCode: item.ems.ems_tracking_code || null,
      emsReferenceCode: item.ems.ems_reference_code || refCode,
      emsStatus: emsStatusText,
      emsPhase,
      syncStatus: isDelivered ? 'matched' : 'in_progress',
      syncMessage,
      codAmount: item.ems.cod_amount ?? item.cod_amount ?? null,
      sourceFilename,
      hasEmsPayload: true,
    })
    if (saved) {
      if (
        saved.created ||
        beforeEms?.ems_phase !== emsPhase ||
        beforeEms?.ems_tracking_code !== (item.ems.ems_tracking_code || beforeEms?.ems_tracking_code)
      ) {
        changed = true
      }
      emsResult = {
        id: saved.record.id,
        created: saved.created,
        referenceCode: refCode,
        recipientLabel: saved.record.recipient_label,
        orderCode: saved.record.order_code,
        orderId: beforeOrder.id,
        codAmount: saved.record.cod_amount,
        syncStatus: saved.record.sync_status,
        syncMessage,
      }
    }
  }

  // 2. Tiến tới trạng thái shipping_status + mã vận đơn trên messaging_partner_orders
  const targetShipping = targetShippingStatusForStage(item.fulfillment_stage)
  const nextShipping = shouldAdvanceShippingStatus(beforeOrder.shipping_status, targetShipping)
  const trackingChanged =
    Boolean(trackingToSave) &&
    trackingToSave.toUpperCase() !== String(beforeOrder.tracking_number || '').trim().toUpperCase()

  if (nextShipping === 'shipping' || nextShipping === 'delivered') {
    await deductPartnerOrderWarehouseStockFromPg({ partnerId, orderId: beforeOrder.id })
  }

  if (nextShipping || trackingChanged) {
    const ok = await updatePartnerOrderFromFulfillmentSyncFromPg({
      partnerId,
      orderId: beforeOrder.id,
      shippingStatus: nextShipping,
      shippingProvider: item.ems?.shipping_provider || (trackingToSave ? 'EMS' : null),
      trackingNumber: trackingToSave || null,
    })
    if (ok) changed = true
  }

  // 3. Cập nhật lộ trình vận chuyển (tự qua bước thông quan at_customs khi kho 188 báo về kho VN / gửi EMS)
  const ctx = await fetchPartnerOrderFulfillmentContextFromPg(beforeOrder.id)
  if (ctx) {
    let events = await fetchPartnerOrderShipmentEventsFromPg(beforeOrder.id)
    if (events.length === 0 && item.fulfillment_stage !== 'cancelled') {
      events = await seedPartnerOrderShipmentTimelineFromPg({
        orderId: beforeOrder.id,
        source: ctx.fulfillmentSource,
        shopName: ctx.shopName,
      })
    }
    if (events.length > 0) {
      const advanced = advanceShipmentEventsForFulfillmentStage(
        events,
        item.fulfillment_stage,
        ctx.fulfillmentSource
      )
      if (advanced.changed) {
        await replacePartnerOrderShipmentEventsFromPg(beforeOrder.id, advanced.events)
        changed = true
      }
    }
  }

  // 4. Ghi sự kiện vào lịch sử đơn (chống ghi trùng theo fulfillment_sync_key)
  const syncKey = `${item.fulfillment_stage}:${trackingToSave || item.items.map((i) => i.tq_tracking_no || i.tq_order_no || '').join(',')}`
  const alreadyLogged = await hasPartnerFulfillmentEventKeyFromPg(beforeOrder.id, syncKey)
  if (!alreadyLogged && (changed || item.fulfillment_stage === 'out_of_stock')) {
    const copy = stageEventCopy(item, hubName)
    await insertPartnerOrderEventFromPg({
      orderId: beforeOrder.id,
      eventType:
        item.fulfillment_stage === 'shipping' ||
        item.fulfillment_stage === 'delivered' ||
        item.fulfillment_stage === 'returned'
          ? 'shipping_status'
          : 'shipment',
      title: copy.title,
      detail: copy.detail,
      source: 'shop',
      metadata: {
        fulfillment_sync_key: syncKey,
        hub_name: hubName,
        hub_order_code: item.hub_order_code,
        fulfillment_stage: item.fulfillment_stage,
        reference_code: refCode || null,
        ems_tracking_code: item.ems?.ems_tracking_code || null,
      },
    })
    changed = true
  }

  // 5. Thông báo khách hàng (Email + Web-App / Chat) khi đơn chuyển sang Đã gửi / Đã giao / Huỷ
  const afterOrder = (await fetchPartnerOrderByIdForPartnerFromPg(partnerId, beforeOrder.id)) || beforeOrder
  try {
    if (nextShipping === 'delivered') {
      await runPartnerOrderDeliveredHook({ order: afterOrder, trigger: 'ems' })
      notified = true
    } else if (nextShipping === 'shipping') {
      await emailCustomerShippingStatusChanged({ order: afterOrder })
      notified = true
    } else if (nextShipping === 'cancelled') {
      await emailCustomerOrderCancelled({
        order: afterOrder,
        reason: item.cancelled_reason || undefined,
      })
      notified = true
    } else if (
      afterOrder.shipping_status === 'shipping' &&
      (trackingChanged || (item.ems?.ems_phase && item.ems.ems_phase !== beforeEms?.ems_phase))
    ) {
      await notifyPartnerCustomerEmsUpdateWebApp({
        order: afterOrder,
        before: {
          shippingStatus: beforeOrder.shipping_status,
          trackingNumber: beforeOrder.tracking_number,
          emsPhase: beforeEms?.ems_phase,
          emsStatus: beforeEms?.ems_status,
        },
        after: {
          shippingStatus: afterOrder.shipping_status,
          trackingNumber: trackingToSave || afterOrder.tracking_number,
          emsPhase: item.ems?.ems_phase,
          emsStatus: item.ems?.ems_status,
        },
      })
      notified = true
    }
  } catch (e) {
    console.warn('[applyPartnerFulfillmentOrderUpdate] customer notify', beforeOrder.id, e)
  }

  return {
    status: changed ? 'updated' : 'unchanged',
    emsRecord: emsResult,
    notified,
  }
}

export async function ingestPartnerFulfillmentBatch(input: {
  partnerId: string
  items: FulfillmentOrderSyncItem[]
  hubName?: string
  sourceFilename?: string | null
}): Promise<FulfillmentSyncStats> {
  const stats: FulfillmentSyncStats = {
    received: input.items.length,
    updated: 0,
    unchanged: 0,
    ems_imported: 0,
    notified: 0,
    skipped: 0,
    errors: [],
  }
  const batchRows: Parameters<typeof persistPartnerEmsImportBatchFromPg>[0]['reportRows'] = []
  let emsCreated = 0
  let emsUpdated = 0
  let totalCod = 0

  for (let i = 0; i < input.items.length; i += 1) {
    const item = input.items[i]
    try {
      const res = await applyPartnerFulfillmentOrderUpdate({
        partnerId: input.partnerId,
        item,
        hubName: input.hubName,
        rowNumber: i + 1,
      })
      if (res.status === 'updated') stats.updated += 1
      else if (res.status === 'unchanged') stats.unchanged += 1
      else stats.skipped += 1
      if (res.notified) stats.notified += 1

      if (res.emsRecord) {
        stats.ems_imported += 1
        if (res.emsRecord.created) emsCreated += 1
        else emsUpdated += 1
        totalCod += Math.max(0, Math.round(Number(res.emsRecord.codAmount || 0)))
        batchRows.push({
          recordId: res.emsRecord.id,
          excelRowNumber: i + 1,
          referenceCode: res.emsRecord.referenceCode,
          recipientLabel: res.emsRecord.recipientLabel,
          orderCode: res.emsRecord.orderCode,
          orderId: res.emsRecord.orderId,
          codAmount: res.emsRecord.codAmount,
          importAction: res.emsRecord.created ? 'created' : 'updated',
          syncStatus: res.emsRecord.syncStatus,
          syncMessage: res.emsRecord.syncMessage,
        })
      }
    } catch (err) {
      const label = item.partner_order_code || item.hub_order_code || item.external_order_id || `#${i + 1}`
      const msg = err instanceof Error ? err.message : String(err)
      if (stats.errors.length < 30) stats.errors.push(`${label}: ${msg}`)
    }
  }

  // Chỉ ghi lịch sử lô import EMS khi có ít nhất 1 vận đơn EMS mới được nhập
  if (emsCreated > 0 && batchRows.length > 0) {
    try {
      const hub = (input.hubName || '188.com.vn').trim()
      await persistPartnerEmsImportBatchFromPg({
        partnerId: input.partnerId,
        sourceFilename:
          input.sourceFilename ||
          `${hub} · Đồng bộ đơn đã gửi (${new Date().toISOString().slice(0, 10)}, ${emsCreated} đơn mới)`,
        fileRowsProcessed: batchRows.length,
        created: emsCreated,
        updated: emsUpdated,
        skippedNoReference: 0,
        ordersSynced: batchRows.length,
        totalCodAmount: totalCod,
        reportRows: batchRows,
      })
    } catch (e) {
      console.warn('[ingestPartnerFulfillmentBatch] persist batch', e)
    }
  }

  return stats
}

async function fetchJsonFromPortal(url: string): Promise<Record<string, unknown>> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PULL_TIMEOUT_MS)
  try {
    const { readSafeOutboundBuffer, safeOutboundFetch } = await import('@/lib/security/safe-outbound-url')
    const resp = await safeOutboundFetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'nanoai-fulfillment-sync/1',
      },
      requireHttps: process.env.NODE_ENV === 'production',
      maxRedirects: 0,
      timeoutMs: PULL_TIMEOUT_MS,
      signal: controller.signal,
    })
    let body: unknown = null
    try {
      const buf = await readSafeOutboundBuffer(resp, 10 * 1024 * 1024)
      body = JSON.parse(buf.toString('utf8')) as unknown
    } catch {
      body = null
    }
    if (!resp.ok) {
      const errDetail =
        body && typeof body === 'object'
          ? String((body as Record<string, unknown>).detail || (body as Record<string, unknown>).error || '')
          : ''
      if (resp.status >= 300 && resp.status < 400) {
        throw new Error('Link cổng bị chuyển hướng (3xx) — dùng đúng link https:// trực tiếp từ 188.com.vn.')
      }
      if (resp.status === 404) {
        throw new Error(errDetail || 'Link cổng không đúng hoặc 188 đã tạo link mới (404).')
      }
      if (resp.status === 403) {
        throw new Error(errDetail || '188 đang tạm tắt cổng đồng bộ này (403).')
      }
      throw new Error(errDetail || `Cổng đối tác trả lỗi HTTP ${resp.status}.`)
    }
    if (!body || typeof body !== 'object') {
      throw new Error('Cổng đối tác không trả JSON hợp lệ.')
    }
    return body as Record<string, unknown>
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Hết thời gian kết nối tới cổng đối tác.')
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

export async function testPartnerFulfillmentPortalUrl(rawUrl: string): Promise<{
  ok: true
  url: string
  hubName: string
  shopName: string | null
  totalOrders: number
}> {
  const valid = validateFulfillmentPortalUrl(rawUrl)
  if (!valid.ok) throw new Error(valid.error)
  const pageUrl = buildFulfillmentPortalPageUrl(valid.url, { page: 1, limit: 1 })
  const body = await fetchJsonFromPortal(pageUrl)
  if (body.success !== true) {
    throw new Error(String(body.error || 'Cổng báo lỗi.'))
  }
  if (body.contract && body.contract !== PARTNER_FULFILLMENT_SYNC_CONTRACT) {
    throw new Error('Link này không phải cổng đơn đã gửi (partner-fulfillment-sync).')
  }
  const hub = body.hub && typeof body.hub === 'object' ? (body.hub as Record<string, unknown>) : {}
  const shop = body.shop && typeof body.shop === 'object' ? (body.shop as Record<string, unknown>) : {}
  const pag = body.pagination && typeof body.pagination === 'object' ? (body.pagination as Record<string, unknown>) : {}
  return {
    ok: true,
    url: valid.url,
    hubName: String(hub.name || '188.com.vn'),
    shopName: shop.name ? String(shop.name) : null,
    totalOrders: Number(pag.total_records || 0) || 0,
  }
}

export async function pullPartnerFulfillmentFromPortal(input: {
  partnerId: string
  full?: boolean
}): Promise<{ ok: true; stats: FulfillmentSyncStats } | { ok: false; error: string }> {
  const settings = await fetchPartnerFulfillmentSyncSettingsFromPg(input.partnerId)
  if (!settings || !settings.source_url.trim()) {
    return { ok: false, error: 'Chưa kết nối link cổng đơn đã gửi.' }
  }
  const valid = validateFulfillmentPortalUrl(settings.source_url)
  if (!valid.ok) {
    await recordPartnerFulfillmentPullResultFromPg({
      partnerId: input.partnerId,
      ok: false,
      error: valid.error,
    })
    return { ok: false, error: valid.error }
  }

  const since = input.full ? null : settings.cursor
  const totalStats: FulfillmentSyncStats = {
    received: 0,
    updated: 0,
    unchanged: 0,
    ems_imported: 0,
    notified: 0,
    skipped: 0,
    errors: [],
  }
  let serverTime: string | null = null

  try {
    let page = 1
    let totalPages = 1
    while (page <= totalPages && page <= PULL_MAX_PAGES) {
      const pageUrl = buildFulfillmentPortalPageUrl(valid.url, {
        updatedSince: since,
        page,
        limit: PULL_PAGE_LIMIT,
      })
      const body = await fetchJsonFromPortal(pageUrl)
      if (body.success !== true) {
        throw new Error(String(body.error || 'Cổng báo lỗi.'))
      }
      if (page === 1 && typeof body.server_time === 'string' && body.server_time.trim()) {
        serverTime = body.server_time.trim()
      }
      const parsed = parseFulfillmentSyncPayload(body)
      if (!parsed.ok) throw new Error(parsed.error)
      const pag = body.pagination && typeof body.pagination === 'object' ? (body.pagination as Record<string, unknown>) : {}
      totalPages = Math.max(1, Number(pag.total_pages || 1) || 1)

      if (parsed.items.length > 0) {
        const pageStats = await ingestPartnerFulfillmentBatch({
          partnerId: input.partnerId,
          items: parsed.items,
          hubName: parsed.hubName || settings.source_name,
        })
        totalStats.received += pageStats.received
        totalStats.updated += pageStats.updated
        totalStats.unchanged += pageStats.unchanged
        totalStats.ems_imported += pageStats.ems_imported
        totalStats.notified += pageStats.notified
        totalStats.skipped += pageStats.skipped
        for (const e of pageStats.errors) {
          if (totalStats.errors.length < 30) totalStats.errors.push(e)
        }
      }
      page += 1
    }

    await recordPartnerFulfillmentPullResultFromPg({
      partnerId: input.partnerId,
      ok: true,
      cursor: serverTime,
      error: totalStats.errors.length ? totalStats.errors.slice(0, 5).join('; ') : null,
      stats: totalStats,
    })
    return { ok: true, stats: totalStats }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi đồng bộ từ cổng đối tác.'
    await recordPartnerFulfillmentPullResultFromPg({
      partnerId: input.partnerId,
      ok: false,
      error: msg,
      stats: totalStats,
    })
    return { ok: false, error: msg }
  }
}

export async function runDuePartnerFulfillmentPulls(): Promise<{ synced: number; updatedOrders: number }> {
  const due = await listDuePartnerFulfillmentSyncSettingsFromPg(8)
  let synced = 0
  let updatedOrders = 0
  for (const s of due) {
    try {
      const res = await pullPartnerFulfillmentFromPortal({ partnerId: s.partner_id, full: false })
      if (res.ok) {
        synced += 1
        updatedOrders += res.stats.updated
      }
    } catch (e) {
      console.warn('[runDuePartnerFulfillmentPulls]', s.partner_id, e)
    }
  }
  return { synced, updatedOrders }
}

export type { FulfillmentStage, FulfillmentOrderSyncItem, FulfillmentSyncStats }
