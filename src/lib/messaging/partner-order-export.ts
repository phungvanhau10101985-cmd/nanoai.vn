/**
 * Cổng xuất đơn đã cọc — phần thuần (không DB) để test được.
 * Hợp đồng: contracts/deposited-orders-export-v1.md (giống hệt bản bên 188-com-vn).
 */
import { createHash, randomBytes } from 'node:crypto'

export const ORDER_EXPORT_CONTRACT = 'deposited-orders-export'
export const ORDER_EXPORT_VERSION = 1
export const ORDER_EXPORT_DEFAULT_LIMIT = 100
export const ORDER_EXPORT_MAX_LIMIT = 200
export const ORDER_EXPORT_TOKEN_RE = /^[A-Za-z0-9_-]{32,80}$/

export function generateOrderExportToken(): string {
  return `ox_${randomBytes(24).toString('base64url')}`
}

export function hashOrderExportToken(token: string): string {
  return createHash('sha256').update(token.trim(), 'utf8').digest('hex')
}

export function orderExportTokenHint(token: string): string {
  const t = token.trim()
  return t.length > 10 ? `${t.slice(0, 5)}…${t.slice(-4)}` : ''
}

export function buildOrderExportUrl(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/api/shop-orders/export/${token}`
}

export type OrderExportQuery = {
  updatedSince: string | null
  page: number
  limit: number
}

export function parseOrderExportQuery(
  params: URLSearchParams
): { ok: true; query: OrderExportQuery } | { ok: false; error: string } {
  const sinceRaw = (params.get('updated_since') ?? '').trim()
  let updatedSince: string | null = null
  if (sinceRaw) {
    const ms = Date.parse(sinceRaw)
    if (!/[zZ]|[+-]\d\d:?\d\d$/.test(sinceRaw) || !Number.isFinite(ms)) {
      return { ok: false, error: 'updated_since phải là ISO-8601 có múi giờ, vd 2026-12-17T09:00:00Z' }
    }
    updatedSince = new Date(ms).toISOString()
  }
  const page = params.has('page') ? Number(params.get('page')) : 1
  const limit = params.has('limit') ? Number(params.get('limit')) : ORDER_EXPORT_DEFAULT_LIMIT
  if (!Number.isInteger(page) || page < 1 || page > 100_000) return { ok: false, error: 'page không hợp lệ' }
  if (!Number.isInteger(limit) || limit < 1 || limit > ORDER_EXPORT_MAX_LIMIT) {
    return { ok: false, error: `limit phải từ 1 đến ${ORDER_EXPORT_MAX_LIMIT}` }
  }
  return { ok: true, query: { updatedSince, page, limit } }
}

/** Các cột đơn mà trang xuất cần (tên giống bảng messaging_partner_orders). */
export type ExportOrderSource = {
  id: string
  payment_reference: string
  status: string
  shipping_status: string
  created_at: string | Date
  updated_at: string | Date
  verified_at: string | Date | null
  customer_name: string
  customer_phone: string
  shipping_address: string
  note: string
  subtotal_amount: unknown
  amount_after_discount: unknown
  shipping_fee_amount: unknown
  paid_amount: unknown
  required_amount: unknown
  wallet_amount_used: unknown
  fulfillment_source: string
  // Đơn cũ 1 sản phẩm (trước khi có bảng lines)
  product_name: string
  product_image_url: string
  product_url: string
  unit_price: unknown
  quantity: unknown
  variant_color: string
  variant_size: string
}

export type ExportLineSource = {
  id: string
  order_id: string
  product_name: string
  product_image_url: string
  product_url: string
  unit_price: unknown
  quantity: unknown
  line_subtotal: unknown
  variant_color: string
  variant_size: string
  source_url: string
  product_sku_snapshot: string
  inventory_sku: string
  shop_name_chinese?: string | null
  weight?: string | null
  category_l3?: string | null
}

export type ExportOrderItem = {
  id: string
  sku: string | null
  name: string
  image: string | null
  color: string | null
  size: string | null
  quantity: number
  unit_price: number
  total_price: number
  source_url: string | null
  shop_name_chinese?: string | null
  weight?: string | null
  category_l3?: string | null
}

export type ExportOrder = {
  id: string
  order_code: string
  status: 'deposit_paid' | 'confirmed' | 'shipping' | 'delivered' | 'returned' | 'cancelled'
  created_at: string | null
  updated_at: string | null
  deposit_paid_at: string | null
  customer: { name: string; phone: string; address: string | null; note: string | null }
  currency: 'VND'
  subtotal: number
  shipping_fee: number
  discount_amount: number
  total_amount: number
  deposit_paid: number
  remaining_amount: number
  fulfillment_source: 'china' | 'vietnam'
  items: ExportOrderItem[]
}

function money(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0
}

function iso(v: string | Date | null | undefined): string | null {
  if (!v) return null
  const d = v instanceof Date ? v : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString().replace(/\.\d{3}Z$/, 'Z')
}

function text(v: unknown): string | null {
  const s = String(v ?? '').trim()
  return s || null
}

const CN_SOURCE_RE = /(^|\.)((detail\.)?1688\.com|taobao\.com|tmall\.com)$/i

function chinaSourceUrl(...candidates: unknown[]): string | null {
  for (const c of candidates) {
    const s = String(c ?? '').trim()
    if (!s) continue
    try {
      if (CN_SOURCE_RE.test(new URL(s).hostname)) return s
    } catch {
      /* bỏ qua link hỏng */
    }
  }
  return null
}

/**
 * Đơn sẵn sàng xử lý — cùng quy tắc với seedPartnerOrderTimelineIfReady:
 * đã xác nhận cọc, hoặc đơn không cần cọc (required_amount = 0), hoặc đã trả đủ số cọc.
 */
export function isOrderReadyForExport(o: { status: string; required_amount: unknown; paid_amount: unknown }): boolean {
  if (String(o.status ?? '') === 'cancelled') return false
  const required = money(o.required_amount)
  return String(o.status ?? '') === 'paid_verified' || required <= 0 || money(o.paid_amount) >= required
}

export function exportOrderStatus(
  status: string,
  shippingStatus: string,
  depositPaid = true
): ExportOrder['status'] {
  if (status === 'cancelled' || shippingStatus === 'cancelled') return 'cancelled'
  if (shippingStatus === 'shipping') return 'shipping'
  if (shippingStatus === 'delivered') return 'delivered'
  if (shippingStatus === 'returned') return 'returned'
  return depositPaid ? 'deposit_paid' : 'confirmed'
}

export function mapOrderForExport(o: ExportOrderSource, lines: ExportLineSource[]): ExportOrder {
  const items: ExportOrderItem[] = lines.map((l) => {
    const qty = Math.max(1, money(l.quantity) || 1)
    const unit = money(l.unit_price)
    const total = money(l.line_subtotal) || unit * qty
    return {
      id: l.id,
      sku: text(l.product_sku_snapshot) ?? text(l.inventory_sku),
      name: String(l.product_name ?? '').trim() || 'Sản phẩm',
      image: text(l.product_image_url),
      color: text(l.variant_color),
      size: text(l.variant_size),
      quantity: qty,
      unit_price: unit || Math.round(total / qty),
      total_price: total,
      source_url: text(l.source_url) ?? chinaSourceUrl(l.product_url),
      shop_name_chinese: text(l.shop_name_chinese),
      weight: text(l.weight),
      category_l3: text(l.category_l3),
    }
  })
  if (items.length === 0 && String(o.product_name ?? '').trim()) {
    const qty = Math.max(1, money(o.quantity) || 1)
    const unit = money(o.unit_price)
    items.push({
      id: `${o.id}:0`,
      sku: null,
      name: o.product_name.trim(),
      image: text(o.product_image_url),
      color: text(o.variant_color),
      size: text(o.variant_size),
      quantity: qty,
      unit_price: unit,
      total_price: unit * qty,
      source_url: chinaSourceUrl(o.product_url),
    })
  }

  const subtotal = items.reduce((s, it) => s + it.total_price, 0) || money(o.subtotal_amount)
  const ship = money(o.shipping_fee_amount)
  const afterDiscount = money(o.amount_after_discount) || money(o.subtotal_amount) || subtotal
  const total = afterDiscount + ship
  const discount = Math.max(0, subtotal + ship - total)
  // Tiền ví khách dùng cũng là tiền shop đã thu trước.
  const paid = Math.min(total, money(o.paid_amount) + money(o.wallet_amount_used))

  return {
    id: o.id,
    order_code: String(o.payment_reference ?? '').trim().toUpperCase() || o.id.slice(0, 8).toUpperCase(),
    status: exportOrderStatus(
      String(o.status ?? ''),
      String(o.shipping_status ?? ''),
      String(o.status ?? '') === 'paid_verified' || paid > 0
    ),
    created_at: iso(o.created_at),
    updated_at: iso(o.updated_at),
    deposit_paid_at: iso(o.verified_at),
    customer: {
      name: String(o.customer_name ?? '').trim(),
      phone: String(o.customer_phone ?? '').trim(),
      address: text(o.shipping_address),
      note: text(o.note),
    },
    currency: 'VND',
    subtotal,
    shipping_fee: ship,
    discount_amount: discount,
    total_amount: total,
    deposit_paid: paid,
    remaining_amount: Math.max(0, total - paid),
    fulfillment_source: o.fulfillment_source === 'vietnam' ? 'vietnam' : 'china',
    items,
  }
}
