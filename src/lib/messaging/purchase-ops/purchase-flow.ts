/**
 * Luồng Quản lý đơn đặt và gửi (port 1:1 từ 188-com-vn/backend/app/services/purchase_flow.py + crud/order.py).
 * Multi-tenant: MỌI query / mutation / lock đều lọc theo partner_id.
 */
import { getPgPool } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import {
  buildSearchText,
  ensurePartnerOrderLinesSearchText,
  likeGroups,
  partialMinScore,
} from './order-item-search'
import type {
  AdminOrderListResponse,
  AdminOrderSearchMode,
  DepositedNoEmsReceivable,
  PurchaseAdminOrder,
  PurchaseAdminOrderItem,
  PurchaseOrderTagsResponse,
  PurchaseScanItemMatch,
  PurchaseScanResponse,
  PurchaseStage,
  ReceivablePeriodStat,
} from './types'

export const PURCHASE_STAGES: PurchaseStage[] = [
  'all_orders',
  'need_purchase',
  'purchased',
  'has_tq_order',
  'no_tq_order',
  'no_tracking',
  'has_tracking',
  'waiting_arrival',
  'ready_to_ship',
  'shipped',
  'out_of_stock',
  'returned',
]

export const DEFAULT_TAG_OPTIONS = ['Sửa COD', 'Đã xác nhận', 'Đang đóng hàng', 'Chưa đủ thông tin', 'Hàng kho'] as const
export const COD_EDITED_TAG_NAME = 'Sửa COD'
export const COD_EDITED_TAG_KEY = COD_EDITED_TAG_NAME.toLowerCase()
export const PACKING_TAG_NAME = 'Đang đóng hàng'
export const PACKING_TAG_KEY = PACKING_TAG_NAME.toLowerCase()
export const INCOMPLETE_INFO_TAG_NAME = 'Chưa đủ thông tin'
export const INCOMPLETE_INFO_TAG_KEY = INCOMPLETE_INFO_TAG_NAME.toLowerCase()
export const WAREHOUSE_TAG_NAME = 'Hàng kho'
export const WAREHOUSE_TAG_KEY = WAREHOUSE_TAG_NAME.toLowerCase()

const INACTIVE_PURCHASE_STATUSES = ['out_of_stock', 'cancelled'] as const
const ITEM_PURCHASE_STATUSES = new Set(['', 'out_of_stock', 'defect', 'cancelled'])
const MAX_TAGS = 10
const MAX_TAG_LEN = 30
const EMS_RETURN_MARKERS = [
  'phát hoàn',
  'chuyển hoàn',
  'hoàn cho người gửi',
  'từ chối nhận hàng',
  'return to sender',
  'returned',
]

export class PurchaseFlowError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PurchaseFlowError'
  }
}

export function normalizeCode(raw: string | null | undefined): string {
  return String(raw || '').replace(/\s+/g, '').toUpperCase()
}

export function tagsFromDb(raw: string | null | undefined): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of String(raw).split(',')) {
    const t = part.trim()
    if (!t) continue
    const key = t.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(t)
  }
  return out
}

export function tagsToDb(tags: string[]): string | null {
  const clean: string[] = []
  const seen = new Set<string>()
  for (const raw of tags) {
    const t = raw.trim().replace(/,/g, ' ').slice(0, MAX_TAG_LEN)
    if (!t) continue
    const key = t.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    clean.push(t)
    if (clean.length >= MAX_TAGS) break
  }
  return clean.length > 0 ? `,${clean.join(',')},` : null
}

export function parseWeightToGrams(raw: string | null | undefined): number | null {
  const text = String(raw || '').trim()
  if (!text) return null
  const matches = text.match(/\d+(?:[.,]\d+)?/g)
  if (!matches || matches.length === 0) return null
  const nums = matches.map((m) => Number(m.replace(',', '.'))).filter((n) => Number.isFinite(n) && n > 0)
  if (nums.length === 0) return null
  const val = Math.max(...nums)
  if (/(?:kg|ki[\s-]*lo|kilogram|千克|公斤)/i.test(text)) return Math.max(1, Math.round(val * 1000))
  if (/(?:\bg\b|\bgr\b|gram|gam|克)/i.test(text)) return Math.max(1, Math.round(val))
  if (val < 20) return Math.max(1, Math.round(val * 1000))
  return Math.max(1, Math.round(val))
}

export function isIncompleteOrderInfo(phone: string | null | undefined, address: string | null | undefined): boolean {
  const p = String(phone || '').replace(/\D/g, '')
  const a = String(address || '').trim()
  return p.length < 8 || a.length < 5
}

export function vnTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now)
}

function vnDayRangeUtc(isoDate: string): { start: string; end: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
  if (!m) return null
  const start = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00+07:00`)
  const end = new Date(`${m[1]}-${m[2]}-${m[3]}T23:59:59.999+07:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null
  return { start: start.toISOString(), end: end.toISOString() }
}

function parseDateBound(raw: string | null | undefined, isEnd: boolean): string | null {
  if (!raw) return null
  const s = raw.trim()
  if (!s) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const r = vnDayRangeUtc(s)
    return r ? (isEnd ? r.end : r.start) : null
  }
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Điều kiện SQL khớp đơn sẵn sàng xử lý (đã cọc hoặc không cần cọc hoặc ngoại lệ cọc). */
export function readyToFulfillSql(alias = 'o'): string {
  return `(
    ${alias}.status <> 'cancelled'
    and coalesce(${alias}.shipping_status, 'pending') <> 'cancelled'
    and (
      ${alias}.status = 'paid_verified'
      or ${alias}.verified_at is not null
      or coalesce(${alias}.paid_amount, 0) > 0
      or coalesce(${alias}.required_amount, 0) <= 0
      or coalesce(${alias}.deposit_exception, false) = true
    )
  )`
}

function hasEmsCodeSql(alias = 'o'): string {
  return `exists (
    select 1 from public.messaging_partner_ems_shipping_records r
    where r.partner_id = ${alias}.partner_id
      and nullif(btrim(coalesce(r.ems_tracking_code, '')), '') is not null
      and (
        r.order_id = ${alias}.id
        or (
          nullif(btrim(coalesce(${alias}.payment_reference, '')), '') is not null
          and upper(btrim(coalesce(r.order_code, ''))) = upper(btrim(${alias}.payment_reference))
        )
        or (
          nullif(btrim(coalesce(${alias}.tracking_number, '')), '') is not null
          and upper(btrim(coalesce(r.reference_code, ''))) = upper(btrim(${alias}.tracking_number))
        )
      )
  )`
}

function shippedSql(alias = 'o'): string {
  return `(
    ${readyToFulfillSql(alias)}
    and (
      ${alias}.shipped_at is not null
      or nullif(btrim(coalesce(${alias}.tracking_number, '')), '') is not null
      or ${hasEmsCodeSql(alias)}
      or coalesce(${alias}.shipping_status, 'pending') in ('shipping', 'delivered')
    )
  )`
}

function awaitingShipSql(alias = 'o'): string {
  return `(
    ${readyToFulfillSql(alias)}
    and coalesce(${alias}.shipping_status, 'pending') in ('pending', 'confirmed', 'packing')
    and ${alias}.shipped_at is null
    and nullif(btrim(coalesce(${alias}.tracking_number, '')), '') is null
    and not ${hasEmsCodeSql(alias)}
  )`
}

function activeItemSql(alias = 'l'): string {
  return `coalesce(${alias}.purchase_status, '') not in ('out_of_stock', 'cancelled')`
}

function purchasedItemSql(alias = 'l'): string {
  return `(${alias}.purchased_at is not null or nullif(btrim(coalesce(${alias}.tq_order_no, '')), '') is not null)`
}

function emsReturnSql(alias = 'o'): string {
  const likes = EMS_RETURN_MARKERS.map((m) => `lower(coalesce(r.ems_status, '')) like '%${m}%'`).join(' or ')
  return `(
    coalesce(${alias}.shipping_status, 'pending') = 'returned'
    or exists (
      select 1 from public.messaging_partner_ems_shipping_records r
      where r.partner_id = ${alias}.partner_id
        and (
          r.order_id = ${alias}.id
          or (
            nullif(btrim(coalesce(${alias}.payment_reference, '')), '') is not null
            and upper(btrim(coalesce(r.order_code, ''))) = upper(btrim(${alias}.payment_reference))
          )
        )
        and (r.shop_return_received_at is not null or ${likes})
    )
  )`
}

function stageSql(stage: string, alias = 'o'): string {
  const open = awaitingShipSql(alias)
  switch (stage) {
    case 'all_orders':
      return readyToFulfillSql(alias)
    case 'need_purchase':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and not coalesce(l.is_warehouse_item, false)
            and not ${purchasedItemSql('l')}
        )
      )`
    case 'purchased':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and ${purchasedItemSql('l')}
        )
      )`
    case 'has_tq_order':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and nullif(btrim(coalesce(l.tq_order_no, '')), '') is not null
        )
      )`
    case 'no_tq_order':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and l.purchased_at is not null
            and nullif(btrim(coalesce(l.tq_order_no, '')), '') is null
        )
      )`
    case 'no_tracking':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and ${purchasedItemSql('l')}
            and l.received_at is null
            and nullif(btrim(coalesce(l.tq_tracking_no, '')), '') is null
        )
      )`
    case 'has_tracking':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and nullif(btrim(coalesce(l.tq_tracking_no, '')), '') is not null
        )
      )`
    case 'waiting_arrival':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and ${purchasedItemSql('l')}
            and l.received_at is null
        )
      )`
    case 'ready_to_ship':
      return `(
        ${open}
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id and ${activeItemSql('l')}
        )
        and not exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and ${activeItemSql('l')}
            and not coalesce(l.is_warehouse_item, false)
            and l.received_at is null
        )
      )`
    case 'shipped':
      return shippedSql(alias)
    case 'out_of_stock':
      return `(
        ${alias}.status <> 'cancelled'
        and coalesce(${alias}.shipping_status, 'pending') <> 'cancelled'
        and exists (
          select 1 from public.messaging_partner_order_lines l
          where l.order_id = ${alias}.id
            and coalesce(l.purchase_status, '') = 'out_of_stock'
        )
      )`
    case 'returned':
      return `(${readyToFulfillSql(alias)} and ${emsReturnSql(alias)})`
    default:
      throw new PurchaseFlowError(`Giai đoạn không hợp lệ: ${stage}`)
  }
}

function tagMatchSql(tag: string, params: unknown[], alias = 'o'): string {
  const key = tag.trim().toLowerCase()
  params.push(`%,${key},%`)
  const pIdx = `$${params.length}`
  const base = `lower(coalesce(${alias}.admin_tags, '')) like ${pIdx}`
  if (key === COD_EDITED_TAG_KEY) {
    return `(
      ${base}
      or exists (
        select 1 from public.messaging_partner_ems_shipping_records r
        where r.partner_id = ${alias}.partner_id
          and r.cod_edited_at is not null
          and (
            r.order_id = ${alias}.id
            or (
              nullif(btrim(coalesce(${alias}.payment_reference, '')), '') is not null
              and upper(btrim(coalesce(r.order_code, ''))) = upper(btrim(${alias}.payment_reference))
            )
          )
      )
    )`
  }
  if (key === WAREHOUSE_TAG_KEY) {
    return `(
      ${base}
      or exists (
        select 1 from public.messaging_partner_order_lines l
        left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
        where l.order_id = ${alias}.id
          and ${activeItemSql('l')}
          and (coalesce(l.is_warehouse_item, false) = true or coalesce(i.is_clearance, false) = true)
      )
    )`
  }
  return base
}

function unifiedOrderStatus(row: Record<string, unknown>): string {
  const paySt = String(row.status || '')
  const shipSt = String(row.shipping_status || 'pending')
  if (paySt === 'cancelled' || shipSt === 'cancelled') return 'cancelled'
  if (shipSt === 'returned') return 'returned'
  if (shipSt === 'delivered') return 'delivered'
  if (shipSt === 'shipping') return 'shipping'
  if (shipSt === 'packing') return 'processing'
  if (shipSt === 'confirmed') return 'confirmed'
  if (paySt === 'paid_verified' || Number(row.paid_amount || 0) > 0) return 'deposit_paid'
  if (Number(row.required_amount || 0) > 0) return 'waiting_deposit'
  return 'pending'
}

function unifiedPaymentStatus(row: Record<string, unknown>, totalAmount: number): string {
  const paySt = String(row.status || '')
  const paid = Math.max(0, Number(row.paid_amount || 0))
  if (String(row.refund_status || '') === 'refunded') return 'refunded'
  if (paid >= totalAmount && totalAmount > 0) return 'paid'
  if (paySt === 'paid_verified' || paid > 0) return 'deposit_paid'
  return 'pending'
}

function mapOrderLine(r: Record<string, unknown>): PurchaseAdminOrderItem {
  const invWeight = parseWeightToGrams(r.inv_weight as string | null)
  const snapWeight = Number(r.weight_grams_snapshot || 0)
  const weightGrams = invWeight ?? (snapWeight > 0 ? Math.round(snapWeight) : null)
  const invSku = String(r.inv_sku || '').trim()
  const snapSku = String(r.product_sku_snapshot || '').trim()
  const shopCn = String(r.shop_name_chinese_snapshot || '').trim() || String(r.inv_shop_cn || '').trim() || null
  const shortEms =
    String(r.inv_cat_l3 || '').trim() ||
    String(r.inv_cat_l2 || '').trim() ||
    String(r.inv_cat_l1 || '').trim() ||
    String(r.short_ems_name_snapshot || '').trim() ||
    String(r.product_name || '').trim() ||
    null
  const isWarehouse = Boolean(r.is_warehouse_item) || Boolean(r.inv_is_clearance)
  return {
    id: String(r.id),
    order_id: String(r.order_id),
    product_id: r.product_inventory_id ? String(r.product_inventory_id) : null,
    product_name: String(r.product_name || ''),
    product_slug: r.inv_catalog_slug ? String(r.inv_catalog_slug) : null,
    product_code: invSku || snapSku || null,
    product_sku: snapSku || invSku || null,
    product_url: String(r.source_url || r.product_url || r.inv_product_url || '').trim() || null,
    shop_name_chinese: shopCn,
    short_ems_name: shortEms,
    product_weight_grams: weightGrams,
    product_image: r.product_image_url ? String(r.product_image_url) : null,
    unit_price: Number(r.unit_price || 0),
    quantity: Math.max(1, Number(r.quantity || 1)),
    total_price: Number(r.line_subtotal || Number(r.unit_price || 0) * Math.max(1, Number(r.quantity || 1))),
    selected_size: r.variant_size ? String(r.variant_size) : null,
    selected_color: r.variant_color ? String(r.variant_color) : null,
    selected_color_name: r.variant_color ? String(r.variant_color) : null,
    variant_image_urls: r.variant_image_urls ? String(r.variant_image_urls) : null,
    note: r.note ? String(r.note) : null,
    fulfillment_source: isWarehouse ? 'vietnam' : String(r.fulfillment_source || 'vietnam'),
    source_platform: r.source_platform ? String(r.source_platform) : null,
    source_url: r.source_url ? String(r.source_url) : null,
    is_warehouse_item: isWarehouse,
    tq_order_no: r.tq_order_no ? String(r.tq_order_no) : null,
    tq_tracking_no: r.tq_tracking_no ? String(r.tq_tracking_no) : null,
    tq_order_at: r.tq_order_at ? new Date(String(r.tq_order_at)).toISOString() : null,
    tq_tracking_at: r.tq_tracking_at ? new Date(String(r.tq_tracking_at)).toISOString() : null,
    out_of_stock_at: r.out_of_stock_at ? new Date(String(r.out_of_stock_at)).toISOString() : null,
    purchase_status: r.purchase_status ? String(r.purchase_status) : '',
    purchased_at: r.purchased_at ? new Date(String(r.purchased_at)).toISOString() : null,
    received_at: r.received_at ? new Date(String(r.received_at)).toISOString() : null,
    packing_at: r.packing_at ? new Date(String(r.packing_at)).toISOString() : null,
    created_at: r.created_at ? new Date(String(r.created_at)).toISOString() : null,
  }
}

function mapOrderRow(row: Record<string, unknown>, items: PurchaseAdminOrderItem[]): PurchaseAdminOrder {
  const after = Math.max(0, Number(row.amount_after_discount || 0))
  const sub = Math.max(0, Number(row.subtotal_amount || 0))
  const merchTotal = after > 0 ? after : sub
  const shipFee = Math.max(0, Number(row.shipping_fee_amount || 0))
  const totalAmount = merchTotal + shipFee
  const depositAmount = Math.max(0, Number(row.required_amount || 0))
  const depositPaid = Math.max(0, Number(row.paid_amount || 0))
  const offerAmt = row.deposit_offer_applied_at ? Math.max(0, Number(row.deposit_offer_amount || 0)) : 0
  const remainingAmount = Math.max(0, Math.round(totalAmount - depositPaid - offerAmt))
  const depositPct = Math.max(0, Math.min(100, Number(row.deposit_percent || 0)))
  const autoWeight = items.reduce((acc, it) => {
    if (INACTIVE_PURCHASE_STATUSES.includes((it.purchase_status || '') as never)) return acc
    if ((it.purchase_status || '') === 'defect') return acc
    return it.product_weight_grams ? acc + it.product_weight_grams * Math.max(1, it.quantity) : acc
  }, 0)

  const orderCode = String(row.payment_reference || '').trim() || String(row.id)
  const adminTags = tagsFromDb(row.admin_tags as string | null)
  const stampsRaw = row.admin_tag_stamps
  const adminTagStamps =
    stampsRaw && typeof stampsRaw === 'object' && !Array.isArray(stampsRaw)
      ? (stampsRaw as Record<string, string>)
      : null

  return {
    id: String(row.id),
    order_code: orderCode,
    payment_reference: String(row.payment_reference || ''),
    customer_name: String(row.customer_name || ''),
    customer_phone: String(row.customer_phone || ''),
    customer_email: row.customer_email ? String(row.customer_email) : null,
    customer_address: String(row.shipping_address || ''),
    customer_note: row.note ? String(row.note) : null,
    subtotal: sub,
    shipping_fee: shipFee,
    discount_amount: Math.max(0, Number(row.total_discount_amount || 0)),
    wallet_amount_used: 0,
    total_amount: totalAmount,
    requires_deposit: depositAmount > 0,
    deposit_type: depositAmount <= 0 ? 'none' : depositPct >= 100 ? 'percent_100' : 'percent_30',
    deposit_percentage: depositPct,
    deposit_amount: depositAmount,
    deposit_paid: depositPaid,
    remaining_amount: remainingAmount,
    status: unifiedOrderStatus(row),
    payment_method: String(row.payment_method || 'bank_transfer'),
    payment_status: unifiedPaymentStatus(row, totalAmount),
    shipping_provider: row.shipping_provider ? String(row.shipping_provider) : null,
    tracking_number: row.tracking_number ? String(row.tracking_number) : null,
    admin_notes: row.admin_notes ? String(row.admin_notes) : null,
    purchase_note: row.purchase_note ? String(row.purchase_note) : null,
    admin_tags: adminTags,
    admin_tag_stamps: adminTagStamps,
    shipping_weight_grams: row.shipping_weight_grams != null ? Number(row.shipping_weight_grams) : null,
    auto_weight_grams: autoWeight > 0 ? autoWeight : null,
    packing_seq: row.packing_seq != null ? Number(row.packing_seq) : null,
    packing_seq_date: row.packing_seq_date ? String(row.packing_seq_date).slice(0, 10) : null,
    fulfillment_source: String(row.fulfillment_source || 'vietnam'),
    fulfillment_needs_review: Boolean(row.fulfillment_needs_review),
    order_channel: String(row.order_channel || 'web'),
    external_source_id: row.external_source_id ? String(row.external_source_id) : null,
    external_source_name: row.external_source_name ? String(row.external_source_name) : null,
    external_ref: row.external_ref ? String(row.external_ref) : null,
    deposit_paid_at: row.verified_at ? new Date(String(row.verified_at)).toISOString() : null,
    confirmed_at: row.verified_at ? new Date(String(row.verified_at)).toISOString() : null,
    shipped_at: row.shipped_at ? new Date(String(row.shipped_at)).toISOString() : null,
    delivered_at: row.delivered_at ? new Date(String(row.delivered_at)).toISOString() : null,
    returned_at: row.returned_at ? new Date(String(row.returned_at)).toISOString() : null,
    cancelled_at: row.cancelled_at ? new Date(String(row.cancelled_at)).toISOString() : null,
    cancelled_reason: row.cancelled_reason ? String(row.cancelled_reason) : null,
    created_at: new Date(String(row.created_at)).toISOString(),
    updated_at: row.updated_at ? new Date(String(row.updated_at)).toISOString() : null,
    deposit_exception: Boolean(row.deposit_exception),
    deposit_exception_note: row.deposit_exception_note ? String(row.deposit_exception_note) : null,
    staff_consultation_contacted: Boolean(row.staff_consultation_contacted),
    deposit_hold_overdue: Boolean(row.deposit_hold_overdue),
    ems_tracking_code: row.ems_tracking_code ? String(row.ems_tracking_code) : null,
    ems_status: row.ems_status ? String(row.ems_status) : null,
    ems_reference_code: row.ems_reference_code ? String(row.ems_reference_code) : null,
    cod_edited_at: row.cod_edited_at ? new Date(String(row.cod_edited_at)).toISOString() : null,
    has_deposit_offer: Boolean(row.deposit_offer_applied_at && Number(row.deposit_offer_amount || 0) > 0),
    deposit_offer_amount: offerAmt,
    items,
  }
}

export async function ensureDefaultTagOptions(partnerId: string): Promise<void> {
  for (let i = 0; i < DEFAULT_TAG_OPTIONS.length; i += 1) {
    await pgQuery(
      `insert into public.messaging_partner_order_tag_options (partner_id, name, sort_order, is_deleted)
       values ($1, $2, $3, false)
       on conflict (partner_id, lower(name)) do nothing`,
      [partnerId, DEFAULT_TAG_OPTIONS[i], i + 1],
    )
  }
}

export async function fetchOrderItemsMap(orderIds: string[]): Promise<Map<string, PurchaseAdminOrderItem[]>> {
  const map = new Map<string, PurchaseAdminOrderItem[]>()
  if (orderIds.length === 0) return map
  const rows = await pgQuery<Record<string, unknown>>(
    `select l.*,
            i.sku as inv_sku,
            i.catalog_slug as inv_catalog_slug,
            i.product_url as inv_product_url,
            i.source_shop_name_chinese as inv_shop_cn,
            i.category_l1 as inv_cat_l1,
            i.category_l2 as inv_cat_l2,
            i.category_l3 as inv_cat_l3,
            i.weight as inv_weight,
            i.is_clearance as inv_is_clearance
     from public.messaging_partner_order_lines l
     left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
     where l.order_id = any($1::uuid[])
     order by l.sort_order asc, l.created_at asc, l.id asc`,
    [orderIds],
  )
  for (const r of rows) {
    const oid = String(r.order_id)
    const list = map.get(oid) ?? []
    list.push(mapOrderLine(r))
    map.set(oid, list)
  }
  return map
}

export async function fetchSinglePurchaseOrder(partnerId: string, orderId: string): Promise<PurchaseAdminOrder | null> {
  const row = await pgQueryOne<Record<string, unknown>>(
    `select o.*,
            s.name as external_source_name,
            ems.ems_tracking_code,
            ems.ems_status,
            ems.reference_code as ems_reference_code,
            ems.cod_edited_at
     from public.messaging_partner_orders o
     left join public.messaging_partner_external_order_sources s on s.id = o.external_source_id and s.partner_id = o.partner_id
     left join lateral (
       select r.ems_tracking_code, r.ems_status, r.reference_code, r.cod_edited_at
       from public.messaging_partner_ems_shipping_records r
       where r.partner_id = o.partner_id
         and (
           r.order_id = o.id
           or (nullif(btrim(coalesce(o.payment_reference, '')), '') is not null
               and upper(btrim(coalesce(r.order_code, ''))) = upper(btrim(o.payment_reference)))
           or (nullif(btrim(coalesce(o.tracking_number, '')), '') is not null
               and upper(btrim(coalesce(r.reference_code, ''))) = upper(btrim(o.tracking_number)))
         )
       order by r.updated_at desc
       limit 1
     ) ems on true
     where o.partner_id = $1 and o.id = $2::uuid`,
    [partnerId, orderId],
  )
  if (!row) return null
  const itemsMap = await fetchOrderItemsMap([orderId])
  return mapOrderRow(row, itemsMap.get(orderId) ?? [])
}

function buildDateBasisSql(
  basisRaw: string | null | undefined,
  fromIso: string | null,
  toIso: string | null,
  params: unknown[],
): string {
  if (!fromIso && !toIso) return 'true'
  const rangeExpr = (col: string): string => {
    const conds: string[] = []
    if (fromIso) {
      params.push(fromIso)
      conds.push(`${col} >= $${params.length}::timestamptz`)
    }
    if (toIso) {
      params.push(toIso)
      conds.push(`${col} <= $${params.length}::timestamptz`)
    }
    return conds.length > 0 ? `(${conds.join(' and ')})` : 'true'
  }
  const basis = (basisRaw || 'confirmed').trim()
  if (basis.startsWith('tag:')) {
    const tagKey = basis.slice(4).trim().toLowerCase()
    params.push(tagKey)
    const pKey = `$${params.length}`
    return `(
      coalesce(o.admin_tag_stamps->>${pKey}, '') <> ''
      and ${rangeExpr(`(o.admin_tag_stamps->>${pKey})::timestamptz`)}
    )`
  }
  switch (basis) {
    case 'purchased':
      return `exists (select 1 from public.messaging_partner_order_lines l where l.order_id = o.id and l.purchased_at is not null and ${rangeExpr('l.purchased_at')})`
    case 'tq_order':
      return `exists (select 1 from public.messaging_partner_order_lines l where l.order_id = o.id and l.tq_order_at is not null and ${rangeExpr('l.tq_order_at')})`
    case 'tq_tracking':
      return `exists (select 1 from public.messaging_partner_order_lines l where l.order_id = o.id and l.tq_tracking_at is not null and ${rangeExpr('l.tq_tracking_at')})`
    case 'out_of_stock':
      return `exists (select 1 from public.messaging_partner_order_lines l where l.order_id = o.id and l.out_of_stock_at is not null and ${rangeExpr('l.out_of_stock_at')})`
    case 'received_full':
      return `exists (select 1 from public.messaging_partner_order_lines l where l.order_id = o.id and l.received_at is not null and ${rangeExpr('l.received_at')})`
    case 'shipped':
      return rangeExpr('coalesce(o.shipped_at, o.updated_at)')
    case 'returned':
      return rangeExpr('coalesce(o.returned_at, o.updated_at)')
    case 'confirmed':
    default:
      return rangeExpr('coalesce(o.verified_at, o.created_at)')
  }
}

function buildDescriptionClauseSql(
  mode: 'exact' | 'prefix' | 'loose' | 'partial',
  q: string,
  params: unknown[],
  minScore: number | null,
): string | null {
  const groups = likeGroups(q, {
    prefixLast: mode !== 'exact',
    ignoreAccents: mode === 'loose' || mode === 'partial',
  })
  if (groups.length === 0) return null
  const groupSqls = groups.map((pats) => {
    const ors = pats.map((pat) => {
      params.push(pat)
      return `(' ' || coalesce(l.search_text, '') || ' ') like $${params.length}`
    })
    return `(${ors.join(' or ')})`
  })
  if (mode !== 'partial') return `(${groupSqls.join(' and ')})`
  if (minScore === null) return null
  const scoreExpr = groupSqls.map((g) => `(case when ${g} then 1 else 0 end)`).join(' + ')
  params.push(minScore)
  return `((${scoreExpr}) >= $${params.length})`
}

function buildSearchScoreExpr(q: string, params: unknown[]): string {
  const groups = likeGroups(q, { prefixLast: true, ignoreAccents: true })
  if (groups.length === 0) return '0'
  return groups
    .map((pats) => {
      const ors = pats.map((pat) => {
        params.push(pat)
        return `(' ' || coalesce(l.search_text, '') || ' ') like $${params.length}`
      })
      return `(case when (${ors.join(' or ')}) then 1 else 0 end)`
    })
    .join(' + ')
}

export type ListPurchaseOrdersParams = {
  partnerId: string
  preset?: string | null
  purchaseStage?: string | null
  tag?: string | null
  shopNameChinese?: string | null
  orderChannel?: string | null
  externalSourceId?: string | null
  dateFrom?: string | null
  dateTo?: string | null
  dateBasis?: string | null
  q?: string | null
  matchItemIds?: string[] | null
  skip?: number
  limit?: number
}

function buildFilterWhere(
  p: ListPurchaseOrdersParams,
  params: unknown[],
  opts: { q?: string | null; searchMode?: 'exact' | 'prefix' | 'loose' | 'partial'; minScore?: number | null },
): string {
  const conds: string[] = ['o.partner_id = $1']
  params.push(p.partnerId)

  if (p.orderChannel) {
    if (p.orderChannel === 'external') {
      conds.push(`coalesce(o.order_channel, 'web') in ('zalo', 'facebook', 'other')`)
    } else if (p.orderChannel === 'nanoai') {
      conds.push(`o.external_source_id is not null`)
    } else {
      params.push(p.orderChannel)
      conds.push(`coalesce(o.order_channel, 'web') = $${params.length}`)
    }
  }
  if (p.externalSourceId) {
    params.push(p.externalSourceId)
    conds.push(`o.external_source_id = $${params.length}::uuid`)
  }
  if (p.shopNameChinese?.trim()) {
    params.push(p.shopNameChinese.trim().toLowerCase())
    const idx = `$${params.length}`
    conds.push(`exists (
      select 1 from public.messaging_partner_order_lines l
      left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
      where l.order_id = o.id
        and (
          lower(btrim(coalesce(l.shop_name_chinese_snapshot, ''))) = ${idx}
          or lower(btrim(coalesce(i.source_shop_name_chinese, ''))) = ${idx}
        )
    )`)
  }

  const stageList = String(p.purchaseStage || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (stageList.length > 0) {
    conds.push(`(${stageList.map((s) => stageSql(s, 'o')).join(' and ')})`)
  } else if (p.preset === 'awaiting_ship' || p.preset === 'deposited_no_ems') {
    conds.push(awaitingShipSql('o'))
  }

  if (p.tag) {
    for (const raw of String(p.tag).split(',')) {
      const t = raw.trim()
      if (!t) continue
      conds.push(tagMatchSql(t, params, 'o'))
    }
  }

  const fromIso = parseDateBound(p.dateFrom, false)
  const toIso = parseDateBound(p.dateTo, true)
  if (fromIso || toIso) {
    conds.push(buildDateBasisSql(p.dateBasis, fromIso, toIso, params))
  }

  if (p.matchItemIds && p.matchItemIds.length > 0) {
    params.push(p.matchItemIds)
    conds.push(`exists (
      select 1 from public.messaging_partner_order_lines l
      where l.order_id = o.id and l.id = any($${params.length}::uuid[])
    )`)
  }

  const term = (opts.q || '').trim()
  if (term) {
    const tokens = term.split(/\s+/).filter(Boolean)
    const wordsOnly = tokens.length > 1 && !/\d{3,}/.test(term)
    const codeClauses: string[] = []
    for (const tok of tokens) {
      params.push(`%${tok}%`)
      const likeIdx = `$${params.length}`
      const compact = tok.replace(/[-\s]+/g, '')
      params.push(`%${compact}%`)
      const compactIdx = `$${params.length}`
      const orderMatch = `(
        o.payment_reference ilike ${likeIdx}
        or o.id::text ilike ${likeIdx}
        or o.customer_name ilike ${likeIdx}
        or o.customer_phone ilike ${likeIdx}
        or regexp_replace(coalesce(o.customer_phone, ''), '\\s+', '', 'g') ilike ${compactIdx}
        or coalesce(o.tracking_number, '') ilike ${likeIdx}
      )`
      if (wordsOnly) {
        codeClauses.push(orderMatch)
        continue
      }
      const hasDigit = /\d/.test(tok)
      const urlCheck = hasDigit ? `or coalesce(l.source_url, '') ilike ${likeIdx} or coalesce(i.product_url, '') ilike ${likeIdx}` : ''
      codeClauses.push(`(
        ${orderMatch}
        or exists (
          select 1 from public.messaging_partner_order_lines l
          left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
          where l.order_id = o.id
            and (
              coalesce(l.tq_tracking_no, '') ilike ${likeIdx}
              or regexp_replace(coalesce(l.tq_tracking_no, ''), '\\s+', '', 'g') ilike ${compactIdx}
              or coalesce(l.tq_order_no, '') ilike ${likeIdx}
              or regexp_replace(coalesce(l.tq_order_no, ''), '\\s+', '', 'g') ilike ${compactIdx}
              or coalesce(l.product_sku_snapshot, '') ilike ${likeIdx}
              or coalesce(i.sku, '') ilike ${likeIdx}
              ${urlCheck}
            )
        )
        or exists (
          select 1 from public.messaging_partner_ems_shipping_records r
          where r.partner_id = o.partner_id
            and (r.order_id = o.id or upper(btrim(coalesce(r.order_code, ''))) = upper(btrim(coalesce(o.payment_reference, ''))))
            and (
              coalesce(r.ems_tracking_code, '') ilike ${likeIdx}
              or coalesce(r.reference_code, '') ilike ${likeIdx}
              or coalesce(r.tracking_number_saved, '') ilike ${likeIdx}
            )
        )
      )`)
    }
    const mode = opts.searchMode ?? 'exact'
    const descClause = buildDescriptionClauseSql(mode, term, params, opts.minScore ?? null)
    if (descClause) {
      let itemMatch = descClause
      if (p.matchItemIds && p.matchItemIds.length > 0) {
        params.push(p.matchItemIds)
        itemMatch = `${descClause} and l.id = any($${params.length}::uuid[])`
      }
      conds.push(`((${codeClauses.join(' and ')}) or exists (
        select 1 from public.messaging_partner_order_lines l
        where l.order_id = o.id and ${itemMatch}
      ))`)
    } else {
      conds.push(`(${codeClauses.join(' and ')})`)
    }
  }

  return conds.join(' and ')
}

export async function summarizeDepositedWithoutEms(
  partnerId: string,
  opts?: { orderChannel?: string | null; externalSourceId?: string | null },
): Promise<DepositedNoEmsReceivable> {
  const params: unknown[] = [partnerId]
  const extra: string[] = []
  if (opts?.orderChannel) {
    if (opts.orderChannel === 'external') {
      extra.push(`and coalesce(o.order_channel, 'web') in ('zalo', 'facebook', 'other')`)
    } else if (opts.orderChannel === 'nanoai') {
      extra.push(`and o.external_source_id is not null`)
    } else {
      params.push(opts.orderChannel)
      extra.push(`and coalesce(o.order_channel, 'web') = $${params.length}`)
    }
  }
  if (opts?.externalSourceId) {
    params.push(opts.externalSourceId)
    extra.push(`and o.external_source_id = $${params.length}::uuid`)
  }
  const today = vnTodayIso()
  const [y, m, d] = today.split('-').map(Number)
  const utc = new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1))
  const wd = utc.getUTCDay()
  const monOffset = wd === 0 ? 6 : wd - 1
  const monday = new Date(utc)
  monday.setUTCDate(utc.getUTCDate() - monOffset)
  const weekStart = monday.toISOString().slice(0, 10)
  const monthStart = `${today.slice(0, 8)}01`

  const rows = await pgQuery<{
    deposited_on: string
    total: string
    paid: string
    due: string
    cnt: string
  }>(
    `select
       (coalesce(o.verified_at, o.created_at) at time zone 'Asia/Ho_Chi_Minh')::date::text as deposited_on,
       sum((case when coalesce(o.amount_after_discount, 0) > 0 then o.amount_after_discount else o.subtotal_amount end) + coalesce(o.shipping_fee_amount, 0))::text as total,
       sum(coalesce(o.paid_amount, 0))::text as paid,
       sum(greatest(0,
         (case when coalesce(o.amount_after_discount, 0) > 0 then o.amount_after_discount else o.subtotal_amount end)
         + coalesce(o.shipping_fee_amount, 0)
         - coalesce(o.paid_amount, 0)
         - case when o.deposit_offer_applied_at is not null then coalesce(o.deposit_offer_amount, 0) else 0 end
       ))::text as due,
       count(*)::text as cnt
     from public.messaging_partner_orders o
     where o.partner_id = $1
       and ${awaitingShipSql('o')}
       ${extra.join(' ')}
     group by 1`,
    params,
  )

  const add = (acc: ReceivablePeriodStat, r: { cnt: string; total: string; paid: string; due: string }) => {
    acc.order_count += Number(r.cnt || 0)
    acc.order_total += Number(r.total || 0)
    acc.deposit_collected += Number(r.paid || 0)
    acc.amount_due += Number(r.due || 0)
  }

  const all: ReceivablePeriodStat = { key: 'all', label: 'Tất cả', order_count: 0, order_total: 0, deposit_collected: 0, amount_due: 0 }
  const day: ReceivablePeriodStat = { key: 'day', label: 'Ngày', order_count: 0, order_total: 0, deposit_collected: 0, amount_due: 0 }
  const week: ReceivablePeriodStat = { key: 'week', label: 'Tuần', order_count: 0, order_total: 0, deposit_collected: 0, amount_due: 0 }
  const month: ReceivablePeriodStat = { key: 'month', label: 'Tháng', order_count: 0, order_total: 0, deposit_collected: 0, amount_due: 0 }

  for (const r of rows) {
    add(all, r)
    if (r.deposited_on === today) add(day, r)
    if (r.deposited_on >= weekStart && r.deposited_on <= today) add(week, r)
    if (r.deposited_on >= monthStart && r.deposited_on <= today) add(month, r)
  }

  return {
    order_count: all.order_count,
    order_total: all.order_total,
    deposit_collected: all.deposit_collected,
    amount_due: all.amount_due,
    periods: [all, day, week, month],
  }
}

export async function listPurchaseOrders(p: ListPurchaseOrdersParams): Promise<AdminOrderListResponse> {
  const skip = Math.max(0, Math.floor(p.skip ?? 0))
  const limit = Math.min(200, Math.max(1, Math.floor(p.limit ?? 50)))
  const term = (p.q || '').trim()
  if (term) {
    await ensurePartnerOrderLinesSearchText(p.partnerId, 400).catch(() => 0)
  }

  let searchMode: 'exact' | 'prefix' | 'loose' | 'partial' = 'exact'
  let minScore: number | null = null
  let whereParams: unknown[] = []
  let whereSql = buildFilterWhere(p, whereParams, { q: term, searchMode: 'exact', minScore: null })
  const countRow = await pgQueryOne<{ cnt: string }>(
    `select count(*)::text as cnt from public.messaging_partner_orders o where ${whereSql}`,
    whereParams,
  )
  let filteredTotal = Number(countRow?.cnt ?? 0)

  if (term && filteredTotal === 0) {
    const groupCount = likeGroups(term).length
    for (const mode of groupCount > 0 ? (['prefix', 'loose', 'partial'] as const) : []) {
      if (mode === 'partial') {
        const ms = partialMinScore(groupCount)
        if (ms === null) break
        const scopeParams: unknown[] = []
        const scopeWhere = buildFilterWhere(p, scopeParams, { q: null })
        const scoreExpr = buildSearchScoreExpr(term, scopeParams)
        let matchCond = ''
        if (p.matchItemIds && p.matchItemIds.length > 0) {
          scopeParams.push(p.matchItemIds)
          matchCond = `and l.id = any($${scopeParams.length}::uuid[])`
        }
        const bestRow = await pgQueryOne<{ best: string | null }>(
          `select max(${scoreExpr})::text as best
           from public.messaging_partner_order_lines l
           join public.messaging_partner_orders o on o.id = l.order_id
           where ${scopeWhere} ${matchCond}`,
          scopeParams,
        )
        const best = Number(bestRow?.best ?? 0)
        if (best < ms) break
        minScore = Math.max(ms, best - 1)
      }
      const tryParams: unknown[] = []
      const tryWhere = buildFilterWhere(p, tryParams, { q: term, searchMode: mode, minScore })
      const tryCountRow = await pgQueryOne<{ cnt: string }>(
        `select count(*)::text as cnt from public.messaging_partner_orders o where ${tryWhere}`,
        tryParams,
      )
      const tryTotal = Number(tryCountRow?.cnt ?? 0)
      if (tryTotal > 0) {
        whereParams = tryParams
        whereSql = tryWhere
        filteredTotal = tryTotal
        searchMode = mode
        break
      }
    }
  }

  const stageList = String(p.purchaseStage || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  let baseOrderBy = `coalesce(o.verified_at, o.created_at) desc nulls last, o.created_at desc, o.id desc`
  if (stageList.includes('shipped')) {
    baseOrderBy = `o.shipped_at desc nulls last, o.updated_at desc, o.id desc`
  } else if (stageList.includes('returned')) {
    baseOrderBy = `o.returned_at desc nulls last, o.updated_at desc, o.id desc`
  }

  const queryParams = [...whereParams]
  const orderParts: string[] = []
  if (searchMode === 'partial' && term) {
    const scoreExpr = buildSearchScoreExpr(term, queryParams)
    orderParts.push(
      `(select coalesce(max(${scoreExpr}), 0) from public.messaging_partner_order_lines l where l.order_id = o.id) desc`,
    )
  }
  if (p.matchItemIds && p.matchItemIds.length > 0) {
    queryParams.push(p.matchItemIds)
    orderParts.push(
      `(select coalesce(min(array_position($${queryParams.length}::uuid[], l.id)), 999999) from public.messaging_partner_order_lines l where l.order_id = o.id) asc`,
    )
  }
  orderParts.push(baseOrderBy)
  queryParams.push(limit, skip)

  const rows = await pgQuery<Record<string, unknown>>(
    `select o.*,
            s.name as external_source_name,
            ems.ems_tracking_code,
            ems.ems_status,
            ems.reference_code as ems_reference_code,
            ems.cod_edited_at
     from public.messaging_partner_orders o
     left join public.messaging_partner_external_order_sources s on s.id = o.external_source_id and s.partner_id = o.partner_id
     left join lateral (
       select r.ems_tracking_code, r.ems_status, r.reference_code, r.cod_edited_at
       from public.messaging_partner_ems_shipping_records r
       where r.partner_id = o.partner_id
         and (
           r.order_id = o.id
           or (nullif(btrim(coalesce(o.payment_reference, '')), '') is not null
               and upper(btrim(coalesce(r.order_code, ''))) = upper(btrim(o.payment_reference)))
           or (nullif(btrim(coalesce(o.tracking_number, '')), '') is not null
               and upper(btrim(coalesce(r.reference_code, ''))) = upper(btrim(o.tracking_number)))
         )
       order by r.updated_at desc
       limit 1
     ) ems on true
     where ${whereSql}
     order by ${orderParts.join(', ')}
     limit $${queryParams.length - 1} offset $${queryParams.length}`,
    queryParams,
  )

  const orderIds = rows.map((r) => String(r.id))
  const itemsMap = await fetchOrderItemsMap(orderIds)
  const items = rows.map((r) => mapOrderRow(r, itemsMap.get(String(r.id)) ?? []))

  const res: AdminOrderListResponse = {
    items,
    pagination: { skip, limit, filtered_total: filteredTotal },
  }

  if (term || (p.matchItemIds && p.matchItemIds.length > 0)) {
    const matchedItemIds: string[] = []
    if (orderIds.length > 0) {
      const mParams: unknown[] = [orderIds]
      const itemConds: string[] = ['l.order_id = any($1::uuid[])']
      if (p.matchItemIds && p.matchItemIds.length > 0) {
        mParams.push(p.matchItemIds)
        itemConds.push(`l.id = any($${mParams.length}::uuid[])`)
      }
      if (term) {
        const desc = buildDescriptionClauseSql(searchMode, term, mParams, minScore)
        if (desc) itemConds.push(desc)
      }
      if (itemConds.length > 1) {
        const mRows = await pgQuery<{ id: string }>(
          `select l.id from public.messaging_partner_order_lines l where ${itemConds.join(' and ')}`,
          mParams,
        )
        for (const r of mRows) matchedItemIds.push(r.id)
      }
    }
    res.search = {
      mode: searchMode === 'prefix' ? 'exact' : (searchMode as AdminOrderSearchMode),
      matched_item_ids: matchedItemIds,
    }
  }

  if (!term && (p.preset === 'awaiting_ship' || p.preset === 'deposited_no_ems' || Boolean(p.purchaseStage))) {
    res.receivable = await summarizeDepositedWithoutEms(p.partnerId, {
      orderChannel: p.orderChannel,
      externalSourceId: p.externalSourceId,
    })
  }

  return res
}

export async function getPurchaseStageCounts(
  partnerId: string,
  opts?: { orderChannel?: string | null; externalSourceId?: string | null },
): Promise<Record<PurchaseStage | 'awaiting_ship', number>> {
  const params: unknown[] = [partnerId]
  const extra: string[] = []
  if (opts?.orderChannel) {
    if (opts.orderChannel === 'external') {
      extra.push(`and coalesce(o.order_channel, 'web') in ('zalo', 'facebook', 'other')`)
    } else if (opts.orderChannel === 'nanoai') {
      extra.push(`and o.external_source_id is not null`)
    } else {
      params.push(opts.orderChannel)
      extra.push(`and coalesce(o.order_channel, 'web') = $${params.length}`)
    }
  }
  if (opts?.externalSourceId) {
    params.push(opts.externalSourceId)
    extra.push(`and o.external_source_id = $${params.length}::uuid`)
  }
  const selectParts = [
    `count(*) filter (where ${awaitingShipSql('o')})::text as awaiting_ship`,
    ...PURCHASE_STAGES.map((st) => `count(*) filter (where ${stageSql(st, 'o')})::text as "${st}"`),
  ]
  const row = await pgQueryOne<Record<string, string>>(
    `select ${selectParts.join(', ')} from public.messaging_partner_orders o where o.partner_id = $1 ${extra.join(' ')}`,
    params,
  )
  const out = {} as Record<PurchaseStage | 'awaiting_ship', number>
  out.awaiting_ship = Number(row?.awaiting_ship ?? 0)
  for (const st of PURCHASE_STAGES) {
    out[st] = Number(row?.[st] ?? 0)
  }
  return out
}

export async function getPurchaseTagOptions(partnerId: string): Promise<PurchaseOrderTagsResponse> {
  await ensureDefaultTagOptions(partnerId)
  const rows = await pgQuery<{ id: string; name: string; sort_order: number }>(
    `select id, name, sort_order
     from public.messaging_partner_order_tag_options
     where partner_id = $1 and is_deleted = false
     order by sort_order asc, created_at asc`,
    [partnerId],
  )
  const counts: Record<string, number> = {}
  const options = []
  for (const r of rows) {
    const cParams: unknown[] = [partnerId]
    const match = tagMatchSql(r.name, cParams, 'o')
    const cntRow = await pgQueryOne<{ cnt: string }>(
      `select count(*)::text as cnt from public.messaging_partner_orders o where o.partner_id = $1 and ${match}`,
      cParams,
    )
    const cnt = Number(cntRow?.cnt ?? 0)
    counts[r.name] = cnt
    options.push({ id: r.id, name: r.name, sort_order: r.sort_order, count: cnt })
  }
  return { options, counts }
}

export async function addPurchaseTagOption(partnerId: string, rawName: string): Promise<PurchaseOrderTagsResponse> {
  await ensureDefaultTagOptions(partnerId)
  const name = rawName.trim().replace(/,/g, ' ').slice(0, MAX_TAG_LEN)
  if (!name) throw new PurchaseFlowError('Tên tag không được để trống.')
  const maxRow = await pgQueryOne<{ m: number | null }>(
    `select max(sort_order) as m from public.messaging_partner_order_tag_options where partner_id = $1`,
    [partnerId],
  )
  const nextSort = (maxRow?.m ?? 0) + 1
  await pgQuery(
    `insert into public.messaging_partner_order_tag_options (partner_id, name, sort_order, is_deleted)
     values ($1, $2, $3, false)
     on conflict (partner_id, lower(name)) do update set is_deleted = false`,
    [partnerId, name, nextSort],
  )
  return getPurchaseTagOptions(partnerId)
}

export async function setOrderTags(
  partnerId: string,
  orderId: string,
  tags: string[],
): Promise<PurchaseAdminOrder> {
  const existing = await pgQueryOne<{ admin_tags: string | null; admin_tag_stamps: Record<string, string> | null }>(
    `select admin_tags, admin_tag_stamps from public.messaging_partner_orders where partner_id = $1 and id = $2::uuid`,
    [partnerId, orderId],
  )
  if (!existing) throw new PurchaseFlowError('Không tìm thấy đơn hàng.')
  const cleanTags = tagsFromDb(tagsToDb(tags))
  const nowIso = new Date().toISOString()
  const prevStamps =
    existing.admin_tag_stamps && typeof existing.admin_tag_stamps === 'object' ? { ...existing.admin_tag_stamps } : {}
  const nextStamps: Record<string, string> = {}
  for (const t of cleanTags) {
    const key = t.toLowerCase()
    nextStamps[key] = prevStamps[key] || nowIso
  }
  await pgQuery(
    `update public.messaging_partner_orders
     set admin_tags = $3, admin_tag_stamps = $4::jsonb, updated_at = now()
     where partner_id = $1 and id = $2::uuid`,
    [partnerId, orderId, tagsToDb(cleanTags), JSON.stringify(nextStamps)],
  )
  const updated = await fetchSinglePurchaseOrder(partnerId, orderId)
  if (!updated) throw new PurchaseFlowError('Không tải lại được đơn hàng.')
  return updated
}

export async function maxReservedPackingSeq(client: { query: (sql: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> }, partnerId: string, today: string): Promise<number> {
  const emsMax = await client.query(
    `select coalesce(max(substring(reference_code from 8)::int), 0) as m
     from public.messaging_partner_ems_shipping_records
     where partner_id = $1
       and reference_code ~ ('^H' || to_char($2::date, 'DDMMYY') || '[0-9]+$')`,
    [partnerId, today],
  )
  const packMax = await client.query(
    `select coalesce(max(packing_seq), 0) as m
     from public.messaging_partner_orders
     where partner_id = $1 and packing_seq is not null and packing_seq_date = $2::date`,
    [partnerId, today],
  )
  return Math.max(Number(emsMax.rows[0]?.m ?? 0), Number(packMax.rows[0]?.m ?? 0))
}

export async function updateOrderPacking(
  partnerId: string,
  orderId: string,
  packing: boolean,
): Promise<PurchaseAdminOrder> {
  const pool = getPgPool()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`select pg_advisory_xact_lock(hashtext($1))`, [`purchase_pkg_${partnerId}`])
    const res = await client.query(
      `select id, admin_tags, admin_tag_stamps, packing_seq, packing_seq_date
       from public.messaging_partner_orders
       where partner_id = $1 and id = $2::uuid for update`,
      [partnerId, orderId],
    )
    const row = res.rows[0]
    if (!row) throw new PurchaseFlowError('Không tìm thấy đơn hàng.')
    const tags = tagsFromDb(row.admin_tags as string | null)
    const stamps =
      row.admin_tag_stamps && typeof row.admin_tag_stamps === 'object' ? { ...(row.admin_tag_stamps as Record<string, string>) } : {}

    if (packing) {
      const today = vnTodayIso()
      let seq = row.packing_seq != null ? Number(row.packing_seq) : null
      let seqDate = row.packing_seq_date ? String(row.packing_seq_date).slice(0, 10) : null
      if (!seq) {
        seq = (await maxReservedPackingSeq(client, partnerId, today)) + 1
        seqDate = today
      }
      if (!tags.some((t) => t.toLowerCase() === PACKING_TAG_KEY)) {
        tags.push(PACKING_TAG_NAME)
        stamps[PACKING_TAG_KEY] = new Date().toISOString()
      }
      await client.query(
        `update public.messaging_partner_orders
         set packing_seq = $3, packing_seq_date = $4::date, admin_tags = $5, admin_tag_stamps = $6::jsonb, updated_at = now()
         where partner_id = $1 and id = $2::uuid`,
        [partnerId, orderId, seq, seqDate, tagsToDb(tags), JSON.stringify(stamps)],
      )
    } else {
      const filtered = tags.filter((t) => t.toLowerCase() !== PACKING_TAG_KEY)
      delete stamps[PACKING_TAG_KEY]
      await client.query(
        `update public.messaging_partner_orders
         set packing_seq = null, packing_seq_date = null, admin_tags = $3, admin_tag_stamps = $4::jsonb, updated_at = now()
         where partner_id = $1 and id = $2::uuid`,
        [partnerId, orderId, tagsToDb(filtered), JSON.stringify(stamps)],
      )
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
  const updated = await fetchSinglePurchaseOrder(partnerId, orderId)
  if (!updated) throw new PurchaseFlowError('Không tải lại được đơn hàng.')
  return updated
}

export type UpdatePurchaseItemsInput = {
  partnerId: string
  itemIds: string[]
  tqOrderNo?: string | null
  tqTrackingNo?: string | null
  purchased?: boolean | null
  received?: boolean | null
  packing?: boolean | null
  purchaseStatus?: string | null
  productSku?: string | null
  productUrl?: string | null
  shopNameChinese?: string | null
  weightGrams?: number | null
}

export async function updatePurchaseItems(input: UpdatePurchaseItemsInput): Promise<PurchaseAdminOrder[]> {
  if (!input.itemIds.length) return []
  const rows = await pgQuery<{
    id: string
    order_id: string
    tq_order_no: string | null
    tq_tracking_no: string | null
    purchase_status: string | null
    product_name: string
    variant_color: string
    variant_size: string
    note: string
    category: string | null
  }>(
    `select l.id, l.order_id, l.tq_order_no, l.tq_tracking_no, l.purchase_status,
            l.product_name, l.variant_color, l.variant_size, l.note,
            coalesce(nullif(btrim(i.category_l3), ''), nullif(btrim(i.category_l2), ''), nullif(btrim(i.category_l1), '')) as category
     from public.messaging_partner_order_lines l
     join public.messaging_partner_orders o on o.id = l.order_id
     left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
     where o.partner_id = $1 and l.id = any($2::uuid[])`,
    [input.partnerId, input.itemIds],
  )
  if (rows.length === 0) throw new PurchaseFlowError('Không tìm thấy dòng sản phẩm.')

  if (input.purchaseStatus !== undefined && input.purchaseStatus !== null) {
    if (!ITEM_PURCHASE_STATUSES.has(input.purchaseStatus)) {
      throw new PurchaseFlowError(`Trạng thái không hợp lệ: ${input.purchaseStatus}`)
    }
  }

  const affectedOrders = new Set<string>()
  for (const r of rows) {
    affectedOrders.add(r.order_id)
    const sets: string[] = ['updated_at = now()']
    const params: unknown[] = []
    const push = (expr: string, val?: unknown) => {
      if (val !== undefined) {
        params.push(val)
        sets.push(`${expr} = $${params.length}`)
      } else {
        sets.push(expr)
      }
    }

    if (input.tqOrderNo !== undefined) {
      const next = normalizeCode(input.tqOrderNo) || null
      push('tq_order_no', next)
      if (next && next !== normalizeCode(r.tq_order_no)) {
        sets.push(`tq_order_at = now()`)
        sets.push(`purchased_at = coalesce(purchased_at, now())`)
      } else if (!next) {
        sets.push(`tq_order_at = null`)
      }
    }
    if (input.tqTrackingNo !== undefined) {
      const next = normalizeCode(input.tqTrackingNo) || null
      push('tq_tracking_no', next)
      if (next && next !== normalizeCode(r.tq_tracking_no)) {
        sets.push(`tq_tracking_at = now()`)
      } else if (!next) {
        sets.push(`tq_tracking_at = null`)
      }
    }
    if (input.purchased === true) {
      sets.push(`purchased_at = coalesce(purchased_at, now())`)
    } else if (input.purchased === false) {
      sets.push(`purchased_at = null`)
    }
    if (input.received === true) {
      sets.push(`received_at = coalesce(received_at, now())`)
    } else if (input.received === false) {
      sets.push(`received_at = null`)
    }
    if (input.packing === true) {
      sets.push(`packing_at = coalesce(packing_at, now())`)
    } else if (input.packing === false) {
      sets.push(`packing_at = null`)
    }
    if (input.purchaseStatus !== undefined && input.purchaseStatus !== null) {
      push('purchase_status', input.purchaseStatus)
      if (input.purchaseStatus === 'out_of_stock' && r.purchase_status !== 'out_of_stock') {
        sets.push(`out_of_stock_at = now()`)
      } else if (input.purchaseStatus !== 'out_of_stock') {
        sets.push(`out_of_stock_at = null`)
      }
    }
    if (input.productSku !== undefined) {
      push('product_sku_snapshot', (input.productSku || '').trim().slice(0, 100) || null)
    }
    if (input.productUrl !== undefined) {
      const cleanUrl = (input.productUrl || '').trim()
      push('source_url', cleanUrl)
      push('product_url', cleanUrl)
    }
    if (input.shopNameChinese !== undefined) {
      push('shop_name_chinese_snapshot', (input.shopNameChinese || '').trim().slice(0, 255) || null)
    }
    if (input.weightGrams !== undefined) {
      push('weight_grams_snapshot', input.weightGrams && input.weightGrams > 0 ? Math.round(input.weightGrams) : null)
    }

    const searchText = buildSearchText({
      productName: r.product_name,
      selectedColor: r.variant_color,
      selectedSize: r.variant_size,
      productCategory: r.category,
      extraText: r.note,
    })
    push('search_text', searchText)

    params.push(r.id)
    await pgQuery(`update public.messaging_partner_order_lines set ${sets.join(', ')} where id = $${params.length}::uuid`, params)
  }

  const out: PurchaseAdminOrder[] = []
  for (const oid of affectedOrders) {
    const o = await fetchSinglePurchaseOrder(input.partnerId, oid)
    if (o) out.push(o)
  }
  return out
}

export async function scanPurchaseCode(partnerId: string, rawCode: string): Promise<PurchaseScanResponse> {
  const code = normalizeCode(rawCode)
  if (!code) return { code: '', matched_by: 'none', items: [], order_count: 0 }

  const run = async (sql: string): Promise<PurchaseScanItemMatch[]> => {
    const rows = await pgQuery<Record<string, unknown>>(sql, [partnerId, code])
    return rows.map((r) => ({
      id: String(r.id),
      order_id: String(r.order_id),
      order_code: String(r.payment_reference || r.order_id),
      customer_name: String(r.customer_name || ''),
      customer_phone: String(r.customer_phone || ''),
      product_name: String(r.product_name || ''),
      product_image: r.product_image_url ? String(r.product_image_url) : null,
      product_sku: r.product_sku_snapshot ? String(r.product_sku_snapshot) : null,
      selected_color: r.variant_color ? String(r.variant_color) : null,
      selected_size: r.variant_size ? String(r.variant_size) : null,
      quantity: Math.max(1, Number(r.quantity || 1)),
      tq_order_no: r.tq_order_no ? String(r.tq_order_no) : null,
      tq_tracking_no: r.tq_tracking_no ? String(r.tq_tracking_no) : null,
      purchased_at: r.purchased_at ? new Date(String(r.purchased_at)).toISOString() : null,
      received_at: r.received_at ? new Date(String(r.received_at)).toISOString() : null,
      purchase_status: r.purchase_status ? String(r.purchase_status) : null,
    }))
  }

  const baseSelect = `
    select l.*, o.payment_reference, o.customer_name, o.customer_phone
    from public.messaging_partner_order_lines l
    join public.messaging_partner_orders o on o.id = l.order_id
    where o.partner_id = $1
  `

  let items = await run(`${baseSelect} and upper(regexp_replace(coalesce(l.tq_tracking_no, ''), '\\s+', '', 'g')) = $2`)
  if (items.length > 0) {
    return { code, matched_by: 'tq_tracking_no', items, order_count: new Set(items.map((x) => x.order_id)).size }
  }
  items = await run(`${baseSelect} and upper(regexp_replace(coalesce(l.tq_order_no, ''), '\\s+', '', 'g')) = $2`)
  if (items.length > 0) {
    return { code, matched_by: 'tq_order_no', items, order_count: new Set(items.map((x) => x.order_id)).size }
  }
  items = await run(`${baseSelect} and upper(regexp_replace(coalesce(o.payment_reference, ''), '\\s+', '', 'g')) = $2`)
  if (items.length > 0) {
    return { code, matched_by: 'order_code', items, order_count: new Set(items.map((x) => x.order_id)).size }
  }
  return { code, matched_by: 'none', items: [], order_count: 0 }
}

export async function receivePurchaseItems(partnerId: string, itemIds: string[]): Promise<PurchaseAdminOrder[]> {
  return updatePurchaseItems({ partnerId, itemIds, received: true })
}

export async function bulkTrackingByTqOrder(
  partnerId: string,
  pairs: Array<{ tq_order_no: string; tq_tracking_no: string }>,
): Promise<{ updated_items: number; unmatched_orders: string[] }> {
  let updated = 0
  const unmatched: string[] = []
  for (const p of pairs) {
    const orderNo = normalizeCode(p.tq_order_no)
    const trackNo = normalizeCode(p.tq_tracking_no)
    if (!orderNo || !trackNo) continue
    const rows = await pgQuery<{ id: string }>(
      `update public.messaging_partner_order_lines l
       set tq_tracking_no = $3,
           tq_tracking_at = case when coalesce(l.tq_tracking_no, '') <> $3 then now() else l.tq_tracking_at end,
           purchased_at = coalesce(l.purchased_at, now()),
           updated_at = now()
       from public.messaging_partner_orders o
       where o.id = l.order_id
         and o.partner_id = $1
         and upper(regexp_replace(coalesce(l.tq_order_no, ''), '\\s+', '', 'g')) = $2
       returning l.id`,
      [partnerId, orderNo, trackNo],
    )
    if (rows.length === 0) unmatched.push(orderNo)
    else updated += rows.length
  }
  return { updated_items: updated, unmatched_orders: unmatched }
}

export async function lookupOrderByCode(partnerId: string, rawCode: string): Promise<PurchaseAdminOrder | null> {
  const code = normalizeCode(rawCode)
  if (!code) return null
  const row = await pgQueryOne<{ id: string }>(
    `select id from public.messaging_partner_orders
     where partner_id = $1
       and (upper(regexp_replace(coalesce(payment_reference, ''), '\\s+', '', 'g')) = $2 or id::text = $3)
     limit 1`,
    [partnerId, code, rawCode.trim()],
  )
  if (!row) return null
  return fetchSinglePurchaseOrder(partnerId, row.id)
}
