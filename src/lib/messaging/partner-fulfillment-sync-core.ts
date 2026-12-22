/**
 * Phần thuần (không DB) cho cổng đồng bộ đơn đã gửi & trạng thái xử lý (188.com.vn → NanoAI).
 * Hợp đồng: contracts/partner-fulfillment-sync-v1.md
 */
import type { PartnerFulfillmentSource } from '@/lib/messaging/fulfillment/fulfillment-routing'
import { FULFILLMENT_CHINA } from '@/lib/messaging/fulfillment/fulfillment-routing'
import type { PartnerOrderShipmentEvent, ShipmentStepKey } from '@/lib/messaging/fulfillment/order-shipment-timeline'
import { skipRemainingShipmentEvents } from '@/lib/messaging/fulfillment/order-shipment-timeline'
import type { PartnerOrderShippingStatus } from '@/lib/messaging/fulfillment/order-lifecycle-transition'

export const PARTNER_FULFILLMENT_SYNC_CONTRACT = 'partner-fulfillment-sync'
export const PARTNER_FULFILLMENT_SYNC_VERSION = 1

export type FulfillmentStage =
  | 'need_purchase'
  | 'purchased'
  | 'in_transit_cn'
  | 'arrived_vn'
  | 'packing'
  | 'shipping'
  | 'delivered'
  | 'returned'
  | 'cancelled'
  | 'out_of_stock'

const VALID_STAGES = new Set<FulfillmentStage>([
  'need_purchase',
  'purchased',
  'in_transit_cn',
  'arrived_vn',
  'packing',
  'shipping',
  'delivered',
  'returned',
  'cancelled',
  'out_of_stock',
])

export type FulfillmentEmsPayload = {
  reference_code: string | null
  ems_tracking_code: string | null
  ems_reference_code: string | null
  shipping_provider: string
  ems_status: string | null
  ems_phase: string | null
  cod_amount: number | null
  weight_grams: number | null
  recipient_label: string | null
  product_code: string | null
  source_filename: string | null
  dispatched_at: string | null
  shop_return_received_at: string | null
}

export type FulfillmentItemPayload = {
  sku: string | null
  product_name: string
  color: string | null
  size: string | null
  quantity: number
  tq_order_no: string | null
  tq_tracking_no: string | null
  purchase_status: string | null
  purchased_at: string | null
  received_at: string | null
}

export type FulfillmentOrderSyncItem = {
  external_order_id: string
  partner_order_code: string | null
  hub_order_code: string | null
  fulfillment_stage: FulfillmentStage
  order_status: string
  updated_at: string | null
  shipped_at: string | null
  delivered_at: string | null
  returned_at: string | null
  cancelled_at: string | null
  cancelled_reason: string | null
  shipping_weight_grams: number | null
  total_amount: number | null
  deposit_paid: number | null
  cod_amount: number | null
  admin_tags: string[]
  ems: FulfillmentEmsPayload | null
  items: FulfillmentItemPayload[]
}

export type FulfillmentSyncStats = {
  received: number
  updated: number
  unchanged: number
  ems_imported: number
  notified: number
  skipped: number
  errors: string[]
}

function str(v: unknown, max = 500): string | null {
  if (v == null) return null
  const s = String(v).trim()
  return s ? s.slice(0, max) : null
}

function intOrNull(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null
}

export function normalizeFulfillmentOrderItem(raw: unknown): FulfillmentOrderSyncItem | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const externalOrderId = str(obj.external_order_id ?? obj.order_id, 64) || ''
  const partnerOrderCode = str(obj.partner_order_code ?? obj.order_code, 64)?.toUpperCase() || null
  if (!externalOrderId && !partnerOrderCode) return null

  const stageRaw = (str(obj.fulfillment_stage, 32) || '').toLowerCase() as FulfillmentStage
  const orderStatus = (str(obj.order_status, 32) || '').toLowerCase()
  let stage: FulfillmentStage = VALID_STAGES.has(stageRaw) ? stageRaw : 'need_purchase'
  if (!VALID_STAGES.has(stageRaw)) {
    if (orderStatus === 'cancelled') stage = 'cancelled'
    else if (orderStatus === 'returned') stage = 'returned'
    else if (orderStatus === 'delivered' || orderStatus === 'completed') stage = 'delivered'
    else if (orderStatus === 'shipping') stage = 'shipping'
  }

  let ems: FulfillmentEmsPayload | null = null
  if (obj.ems && typeof obj.ems === 'object') {
    const e = obj.ems as Record<string, unknown>
    const refCode = str(e.reference_code, 64)?.toUpperCase() || null
    const emsTrack = str(e.ems_tracking_code, 64)?.toUpperCase() || null
    if (refCode || emsTrack) {
      ems = {
        reference_code: refCode || emsTrack,
        ems_tracking_code: emsTrack,
        ems_reference_code: str(e.ems_reference_code, 64)?.toUpperCase() || refCode,
        shipping_provider: str(e.shipping_provider, 64) || 'EMS',
        ems_status: str(e.ems_status, 300),
        ems_phase: str(e.ems_phase, 40)?.toLowerCase() || null,
        cod_amount: intOrNull(e.cod_amount),
        weight_grams: intOrNull(e.weight_grams),
        recipient_label: str(e.recipient_label, 300),
        product_code: str(e.product_code, 120),
        source_filename: str(e.source_filename, 260),
        dispatched_at: str(e.dispatched_at, 40),
        shop_return_received_at: str(e.shop_return_received_at, 40),
      }
    }
  }

  const itemsRaw = Array.isArray(obj.items) ? obj.items : []
  const items: FulfillmentItemPayload[] = []
  for (const it of itemsRaw) {
    if (!it || typeof it !== 'object') continue
    const r = it as Record<string, unknown>
    items.push({
      sku: str(r.sku, 100),
      product_name: str(r.product_name, 500) || '',
      color: str(r.color, 200),
      size: str(r.size, 100),
      quantity: Math.max(1, intOrNull(r.quantity) || 1),
      tq_order_no: str(r.tq_order_no, 64),
      tq_tracking_no: str(r.tq_tracking_no, 64),
      purchase_status: str(r.purchase_status, 32)?.toLowerCase() || null,
      purchased_at: str(r.purchased_at, 40),
      received_at: str(r.received_at, 40),
    })
  }

  const adminTags = Array.isArray(obj.admin_tags)
    ? obj.admin_tags.map((t) => String(t ?? '').trim()).filter(Boolean)
    : []

  return {
    external_order_id: externalOrderId,
    partner_order_code: partnerOrderCode,
    hub_order_code: str(obj.hub_order_code, 64)?.toUpperCase() || null,
    fulfillment_stage: stage,
    order_status: orderStatus,
    updated_at: str(obj.updated_at, 40),
    shipped_at: str(obj.shipped_at, 40),
    delivered_at: str(obj.delivered_at, 40),
    returned_at: str(obj.returned_at, 40),
    cancelled_at: str(obj.cancelled_at, 40),
    cancelled_reason: str(obj.cancelled_reason, 500),
    shipping_weight_grams: intOrNull(obj.shipping_weight_grams),
    total_amount: intOrNull(obj.total_amount),
    deposit_paid: intOrNull(obj.deposit_paid),
    cod_amount: intOrNull(obj.cod_amount),
    admin_tags: adminTags,
    ems,
    items,
  }
}

export function parseFulfillmentSyncPayload(
  body: unknown
): { ok: true; hubName: string; items: FulfillmentOrderSyncItem[] } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Dữ liệu JSON không hợp lệ.' }
  }
  const obj = body as Record<string, unknown>
  if (obj.contract != null && obj.contract !== PARTNER_FULFILLMENT_SYNC_CONTRACT) {
    return { ok: false, error: 'Sai contract đồng bộ (yêu cầu partner-fulfillment-sync).' }
  }
  if (!Array.isArray(obj.data)) {
    return { ok: false, error: 'Thiếu danh sách đơn trong trường data.' }
  }
  const items: FulfillmentOrderSyncItem[] = []
  for (const raw of obj.data) {
    const parsed = normalizeFulfillmentOrderItem(raw)
    if (parsed) items.push(parsed)
  }
  const hubName = str(obj.hub_name ?? (obj.hub as Record<string, unknown> | undefined)?.name, 120) || '188.com.vn'
  return { ok: true, hubName, items }
}

function isPrivateOrLoopbackHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '')
  if (!host) return true
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '::1' ||
    host === '0:0:0:0:0:0:0:1' ||
    host === '::' ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:')
  ) {
    return true
  }
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!m) return false
  const [a, b] = [Number(m[1]), Number(m[2])]
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

export function validateFulfillmentPortalUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const s = (raw || '').trim()
  if (!s) return { ok: false, error: 'Chưa nhập link cổng đơn đã gửi.' }
  if (s.length > 2000) return { ok: false, error: 'Link quá dài.' }
  let u: URL
  try {
    u = new URL(s)
  } catch {
    return { ok: false, error: 'Link không hợp lệ.' }
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    return { ok: false, error: 'Link phải bắt đầu bằng https://' }
  }
  if (u.username || u.password) {
    return { ok: false, error: 'Link không được chứa tài khoản/mật khẩu.' }
  }
  const host = u.hostname.toLowerCase()
  const isPrivate = isPrivateOrLoopbackHost(host)
  const allowLocal =
    (process.env.PARTNER_FULFILLMENT_SYNC_ALLOW_LOCAL || '').trim().toLowerCase() === 'true' ||
    process.env.NODE_ENV !== 'production'
  if (u.protocol !== 'https:' && !(allowLocal && isPrivate)) {
    return { ok: false, error: 'Link phải dùng https://' }
  }
  if (!allowLocal && isPrivate) {
    return { ok: false, error: 'Link phải là địa chỉ công khai trên internet.' }
  }
  return { ok: true, url: s }
}

export function maskFulfillmentPortalUrl(raw: string): string {
  try {
    const u = new URL(raw.trim())
    const segs = u.pathname.split('/')
    let bestIdx = -1
    let bestLen = 0
    for (let i = 0; i < segs.length; i += 1) {
      if (segs[i].length > bestLen) {
        bestLen = segs[i].length
        bestIdx = i
      }
    }
    if (bestIdx >= 0 && bestLen >= 16) {
      const s = segs[bestIdx]
      segs[bestIdx] = `${s.slice(0, 4)}…${s.slice(-4)}`
    }
    return `${u.origin}${segs.join('/')}`
  } catch {
    return ''
  }
}

export function buildFulfillmentPortalPageUrl(
  baseUrl: string,
  opts: { updatedSince?: string | null; page: number; limit?: number }
): string {
  const u = new URL(baseUrl)
  u.searchParams.delete('updated_since')
  u.searchParams.delete('page')
  u.searchParams.delete('limit')
  if (opts.updatedSince) u.searchParams.set('updated_since', opts.updatedSince)
  u.searchParams.set('page', String(opts.page))
  u.searchParams.set('limit', String(opts.limit ?? 100))
  return u.toString()
}

/**
 * Link báo đơn thay đổi sang kho (188): `<link cổng đơn đã gửi>/notify`, bỏ query/hash.
 * Chỉ áp dụng cho link cổng partner-fulfillment/export của 188 — link khác trả null.
 */
export function buildPartnerHubNotifyUrl(sourceUrl: string): string | null {
  let u: URL
  try {
    u = new URL((sourceUrl || '').trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  const path = u.pathname.replace(/\/+$/, '')
  if (!/\/partner-fulfillment\/export\/[A-Za-z0-9_-]{24,80}(\/notify)?$/.test(path)) return null
  return `${u.origin}${path.endsWith('/notify') ? path : `${path}/notify`}`
}

export function targetShippingStatusForStage(stage: FulfillmentStage): PartnerOrderShippingStatus | null {
  switch (stage) {
    case 'need_purchase':
    case 'purchased':
    case 'in_transit_cn':
      return 'confirmed'
    case 'arrived_vn':
    case 'packing':
      return 'packing'
    case 'shipping':
      return 'shipping'
    case 'delivered':
      return 'delivered'
    case 'returned':
      return 'returned'
    case 'cancelled':
      return 'cancelled'
    case 'out_of_stock':
      return null
  }
}

const SHIPPING_STATUS_RANK: Record<PartnerOrderShippingStatus, number> = {
  pending: 0,
  confirmed: 1,
  packing: 2,
  shipping: 3,
  delivered: 4,
  returned: 5,
  cancelled: 6,
}

export function shouldAdvanceShippingStatus(
  currentRaw: string | null | undefined,
  target: PartnerOrderShippingStatus | null
): PartnerOrderShippingStatus | null {
  if (!target) return null
  const current = (String(currentRaw || 'pending').trim().toLowerCase() || 'pending') as PartnerOrderShippingStatus
  if (!(current in SHIPPING_STATUS_RANK)) return target
  if (current === target) return null
  // Không lùi trạng thái đã kết thúc (trừ delivered → returned khi hoàn hàng)
  if (current === 'cancelled' || current === 'returned') return null
  if (current === 'delivered') return target === 'returned' ? 'returned' : null
  if (target === 'cancelled') {
    return ['pending', 'confirmed', 'packing', 'shipping'].includes(current) ? 'cancelled' : null
  }
  if (target === 'returned') {
    return ['pending', 'confirmed', 'packing', 'shipping', 'delivered'].includes(current) ? 'returned' : null
  }
  return SHIPPING_STATUS_RANK[target] > SHIPPING_STATUS_RANK[current] ? target : null
}

/**
 * Đẩy lộ trình vận chuyển tương ứng với trạng thái xử lý từ kho đối tác (188.com.vn).
 * Kho đối tác là đơn vị thực thi thông quan + đóng gói + gửi EMS thay shop → tự qua bước at_customs khi hàng đã về kho VN / gửi EMS.
 */
export function advanceShipmentEventsForFulfillmentStage(
  events: PartnerOrderShipmentEvent[],
  stage: FulfillmentStage,
  source: PartnerFulfillmentSource,
  now = new Date()
): { events: PartnerOrderShipmentEvent[]; changed: boolean } {
  if (events.length === 0) return { events, changed: false }
  const nowIso = now.toISOString()

  if (stage === 'cancelled') {
    const next = skipRemainingShipmentEvents(events, now)
    return { events: next, changed: JSON.stringify(next) !== JSON.stringify(events) }
  }

  if (stage === 'delivered') {
    const next = events.map((ev) =>
      ev.status === 'completed'
        ? ev
        : {
            ...ev,
            status: 'completed' as const,
            completedAt: ev.completedAt || nowIso,
            updatedBy: 'partner_hub',
          }
    )
    return { events: next, changed: JSON.stringify(next) !== JSON.stringify(events) }
  }

  let targetActive: ShipmentStepKey | null = null
  if (stage === 'shipping') {
    targetActive = 'awaiting_confirm'
  } else if (stage === 'arrived_vn' || stage === 'packing') {
    targetActive = source === FULFILLMENT_CHINA ? 'domestic_shipping' : 'vn_packed'
  } else if (stage === 'in_transit_cn' && source === FULFILLMENT_CHINA) {
    targetActive = 'international_shipping'
  } else if (stage === 'purchased' && source === FULFILLMENT_CHINA) {
    targetActive = 'tq_warehouse'
  }

  if (!targetActive) return { events, changed: false }

  const targetIdx = events.findIndex((e) => e.stepKey === targetActive)
  if (targetIdx < 0) return { events, changed: false }

  const currentActiveIdx = events.findIndex((e) => e.status === 'active')
  const allCompleted = events.every((e) => e.status === 'completed')
  if (allCompleted) return { events, changed: false }
  if (currentActiveIdx >= 0 && currentActiveIdx >= targetIdx) {
    return { events, changed: false }
  }

  const next: PartnerOrderShipmentEvent[] = events.map((ev, idx) => {
    if (idx < targetIdx) {
      return {
        ...ev,
        status: 'completed',
        completedAt: ev.completedAt || nowIso,
        updatedBy: ev.status === 'completed' ? ev.updatedBy : 'partner_hub',
      }
    }
    if (idx === targetIdx) {
      return {
        ...ev,
        status: 'active',
        updatedBy: 'partner_hub',
      }
    }
    return ev
  })
  return { events: next, changed: JSON.stringify(next) !== JSON.stringify(events) }
}
