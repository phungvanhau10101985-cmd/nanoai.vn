import { randomBytes } from 'node:crypto'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import {
  allocateNextPartnerShopOrderCodeFromPg,
  fetchPartnerPaymentSettingsFromPg,
  insertPartnerOrderDraftFromPg,
  insertPartnerOrderEventFromPg,
  replacePartnerOrderLinesFromPg,
  updatePartnerOrderCartCheckoutFromPg,
} from '@/lib/db/messaging-partner-orders-pg'
import { ensureConversationPg } from '@/lib/db/customer-care-pg'
import { buildSePayQrImgUrl, type SePayTemplate } from '@/lib/sepay-qr'

export type PartnerQuotationStatus =
  | 'rfq_new'
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'converted_order'
  | 'rejected'
  | 'expired'

export type PartnerQuotationSource =
  | 'storefront_rfq'
  | 'pdp_rfq'
  | 'cart_rfq'
  | 'chat_ai'
  | 'admin_manual'

export type PartnerQuotationItemInput = {
  inventoryId?: string | null
  sku?: string | null
  productName: string
  specSummary?: string | null
  unitLabel?: string | null
  imageUrl?: string | null
  quantity: number
  unitPrice?: number | null
  discountAmount?: number | null
  warrantyMonths?: number | null
  note?: string | null
}

export type PartnerQuotationItemRow = {
  id: string
  quotationId: string
  partnerId: string
  inventoryId: string | null
  sortOrder: number
  sku: string
  productName: string
  specSummary: string
  unitLabel: string
  imageUrl: string
  quantity: number
  unitPrice: number
  discountAmount: number
  lineTotal: number
  warrantyMonths: number | null
  note: string
}

export type PartnerQuotationRow = {
  id: string
  partnerId: string
  quoteNumber: string
  publicToken: string
  status: PartnerQuotationStatus
  source: PartnerQuotationSource
  customerName: string
  customerPhone: string
  customerEmail: string
  companyName: string
  companyTaxCode: string
  companyAddress: string
  customerNote: string
  adminNote: string
  currency: string
  subtotalAmount: number
  discountAmount: number
  vatPercent: number
  vatAmount: number
  shippingFeeAmount: number
  totalAmount: number
  depositPercent: number
  paymentTerms: string
  deliveryTerms: string
  warrantyTerms: string
  validUntil: string | null
  convertedOrderId: string | null
  createdAt: string
  updatedAt: string
}

export type PartnerQuotationDetail = PartnerQuotationRow & {
  items: PartnerQuotationItemRow[]
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function money(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0
}

function pct(v: unknown, fallback: number): number {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Number(n.toFixed(2)))) : fallback
}

function iso(v: unknown): string {
  if (v instanceof Date) return v.toISOString()
  const t = Date.parse(String(v ?? ''))
  return Number.isFinite(t) ? new Date(t).toISOString() : new Date().toISOString()
}

function isoOrNull(v: unknown): string | null {
  if (!v) return null
  if (v instanceof Date) return v.toISOString()
  const t = Date.parse(String(v))
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

function generateQuoteNumber(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const rand = randomBytes(2).toString('hex').toUpperCase()
  return `BG-${ymd}-${rand}`
}

function generatePublicToken(): string {
  return randomBytes(18).toString('hex')
}

export function computePartnerQuotationTotals(input: {
  items: PartnerQuotationItemInput[]
  orderDiscountAmount?: number
  vatPercent?: number
  shippingFeeAmount?: number
}) {
  const normalizedItems = input.items.map((item, idx) => {
    const qty = Math.max(1, Math.min(99999, Math.floor(Number(item.quantity) || 1)))
    const unitPrice = money(item.unitPrice)
    const lineDiscount = Math.min(unitPrice * qty, money(item.discountAmount))
    const lineTotal = Math.max(0, unitPrice * qty - lineDiscount)
    return {
      sortOrder: idx,
      inventoryId: item.inventoryId && UUID_RE.test(item.inventoryId.trim()) ? item.inventoryId.trim() : null,
      sku: String(item.sku ?? '').trim().slice(0, 120),
      productName: String(item.productName ?? '').trim().slice(0, 300) || 'Sản phẩm cơ khí',
      specSummary: String(item.specSummary ?? '').trim().slice(0, 500),
      unitLabel: String(item.unitLabel ?? '').trim().slice(0, 60) || 'Cái',
      imageUrl: String(item.imageUrl ?? '').trim().slice(0, 600),
      quantity: qty,
      unitPrice,
      discountAmount: lineDiscount,
      lineTotal,
      warrantyMonths:
        item.warrantyMonths != null && Number.isFinite(Number(item.warrantyMonths))
          ? Math.max(0, Math.floor(Number(item.warrantyMonths)))
          : null,
      note: String(item.note ?? '').trim().slice(0, 500),
    }
  })

  const subtotalAmount = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0)
  const discountAmount = Math.min(subtotalAmount, money(input.orderDiscountAmount))
  const taxableBase = Math.max(0, subtotalAmount - discountAmount)
  const vatPercent = pct(input.vatPercent, 8)
  const vatAmount = Math.round((taxableBase * vatPercent) / 100)
  const shippingFeeAmount = money(input.shippingFeeAmount)
  const totalAmount = taxableBase + vatAmount + shippingFeeAmount

  return {
    items: normalizedItems,
    subtotalAmount,
    discountAmount,
    vatPercent,
    vatAmount,
    shippingFeeAmount,
    totalAmount,
  }
}

function mapQuotationRow(r: Record<string, unknown>): PartnerQuotationRow {
  return {
    id: String(r.id),
    partnerId: String(r.partner_id),
    quoteNumber: String(r.quote_number ?? ''),
    publicToken: String(r.public_token ?? ''),
    status: (String(r.status ?? 'rfq_new') as PartnerQuotationStatus) || 'rfq_new',
    source: (String(r.source ?? 'storefront_rfq') as PartnerQuotationSource) || 'storefront_rfq',
    customerName: String(r.customer_name ?? ''),
    customerPhone: String(r.customer_phone ?? ''),
    customerEmail: String(r.customer_email ?? ''),
    companyName: String(r.company_name ?? ''),
    companyTaxCode: String(r.company_tax_code ?? ''),
    companyAddress: String(r.company_address ?? ''),
    customerNote: String(r.customer_note ?? ''),
    adminNote: String(r.admin_note ?? ''),
    currency: String(r.currency ?? 'VND'),
    subtotalAmount: money(r.subtotal_amount),
    discountAmount: money(r.discount_amount),
    vatPercent: Number(r.vat_percent ?? 8) || 0,
    vatAmount: money(r.vat_amount),
    shippingFeeAmount: money(r.shipping_fee_amount),
    totalAmount: money(r.total_amount),
    depositPercent: Number(r.deposit_percent ?? 30) || 0,
    paymentTerms: String(r.payment_terms ?? ''),
    deliveryTerms: String(r.delivery_terms ?? ''),
    warrantyTerms: String(r.warranty_terms ?? ''),
    validUntil: isoOrNull(r.valid_until),
    convertedOrderId: r.converted_order_id ? String(r.converted_order_id) : null,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  }
}

function mapQuotationItemRow(r: Record<string, unknown>): PartnerQuotationItemRow {
  return {
    id: String(r.id),
    quotationId: String(r.quotation_id),
    partnerId: String(r.partner_id),
    inventoryId: r.inventory_id ? String(r.inventory_id) : null,
    sortOrder: Math.floor(Number(r.sort_order ?? 0) || 0),
    sku: String(r.sku ?? ''),
    productName: String(r.product_name ?? ''),
    specSummary: String(r.spec_summary ?? ''),
    unitLabel: String(r.unit_label ?? 'Cái'),
    imageUrl: String(r.image_url ?? ''),
    quantity: Math.max(1, Math.floor(Number(r.quantity ?? 1) || 1)),
    unitPrice: money(r.unit_price),
    discountAmount: money(r.discount_amount),
    lineTotal: money(r.line_total),
    warrantyMonths: r.warranty_months != null ? Math.floor(Number(r.warranty_months)) : null,
    note: String(r.note ?? ''),
  }
}

export async function createPartnerQuotationFromPg(input: {
  partnerId: string
  source?: PartnerQuotationSource
  status?: PartnerQuotationStatus
  customerName: string
  customerPhone: string
  customerEmail?: string
  companyName?: string
  companyTaxCode?: string
  companyAddress?: string
  customerNote?: string
  adminNote?: string
  vatPercent?: number
  discountAmount?: number
  shippingFeeAmount?: number
  depositPercent?: number
  paymentTerms?: string
  deliveryTerms?: string
  warrantyTerms?: string
  validDays?: number
  items: PartnerQuotationItemInput[]
}): Promise<PartnerQuotationDetail | null> {
  if (!isPgConfigured()) return null
  const pid = input.partnerId.trim()
  if (!UUID_RE.test(pid) || input.items.length === 0) return null

  // Hydrate missing prices/images from inventory when inventoryId or sku is passed
  type InvLookupRow = {
    id: string
    name: string
    sku: string | null
    image_url: string
    price_amount: number | null
    unit_label: string | null
    warranty_months: number | null
    pricing_mode: string | null
  }
  const hydratedItems: PartnerQuotationItemInput[] = []
  for (const rawItem of input.items.slice(0, 50)) {
    let inv: InvLookupRow | null = null
    if (rawItem.inventoryId && UUID_RE.test(rawItem.inventoryId.trim())) {
      inv = await pgQueryOne<InvLookupRow>(
        `select id::text, name, sku, image_url, price_amount, unit_label, warranty_months, pricing_mode
         from public.messaging_partner_inventory
         where partner_id = $1::uuid and id = $2::uuid limit 1`,
        [pid, rawItem.inventoryId.trim()]
      ).catch(() => null)
    } else if (rawItem.sku?.trim()) {
      inv = await pgQueryOne<InvLookupRow>(
        `select id::text, name, sku, image_url, price_amount, unit_label, warranty_months, pricing_mode
         from public.messaging_partner_inventory
         where partner_id = $1::uuid and lower(sku) = lower($2) limit 1`,
        [pid, rawItem.sku.trim()]
      ).catch(() => null)
    }
    const defaultPrice =
      rawItem.unitPrice != null
        ? money(rawItem.unitPrice)
        : inv && inv.pricing_mode !== 'quote_only'
          ? money(inv.price_amount)
          : 0
    hydratedItems.push({
      inventoryId: inv?.id ?? rawItem.inventoryId ?? null,
      sku: rawItem.sku?.trim() || inv?.sku || '',
      productName: rawItem.productName?.trim() || inv?.name || 'Thiết bị / Vật tư',
      specSummary: rawItem.specSummary ?? '',
      unitLabel: rawItem.unitLabel?.trim() || inv?.unit_label || 'Cái',
      imageUrl: rawItem.imageUrl?.trim() || inv?.image_url || '',
      quantity: rawItem.quantity,
      unitPrice: defaultPrice,
      discountAmount: rawItem.discountAmount ?? 0,
      warrantyMonths: rawItem.warrantyMonths ?? inv?.warranty_months ?? null,
      note: rawItem.note ?? '',
    })
  }

  const totals = computePartnerQuotationTotals({
    items: hydratedItems,
    orderDiscountAmount: input.discountAmount,
    vatPercent: input.vatPercent ?? 8,
    shippingFeeAmount: input.shippingFeeAmount ?? 0,
  })
  const quoteNumber = generateQuoteNumber()
  const publicToken = generatePublicToken()
  const validDays = Math.max(1, Math.min(90, Math.floor(Number(input.validDays ?? 14) || 14)))
  const validUntil = new Date(Date.now() + validDays * 86400_000).toISOString()
  const depositPct = pct(input.depositPercent, 30)

  const header = await pgQueryOne<Record<string, unknown>>(
    `insert into public.messaging_partner_quotations (
       partner_id, quote_number, public_token, status, source,
       customer_name, customer_phone, customer_email,
       company_name, company_tax_code, company_address,
       customer_note, admin_note,
       subtotal_amount, discount_amount, vat_percent, vat_amount,
       shipping_fee_amount, total_amount, deposit_percent,
       payment_terms, delivery_terms, warranty_terms, valid_until
     ) values (
       $1::uuid, $2, $3, $4, $5,
       $6, $7, $8,
       $9, $10, $11,
       $12, $13,
       $14::numeric, $15::numeric, $16::numeric, $17::numeric,
       $18::numeric, $19::numeric, $20::numeric,
       $21, $22, $23, $24::timestamptz
     )
     returning *`,
    [
      pid,
      quoteNumber,
      publicToken,
      input.status ?? 'rfq_new',
      input.source ?? 'storefront_rfq',
      String(input.customerName ?? '').trim().slice(0, 180),
      String(input.customerPhone ?? '').trim().slice(0, 40),
      String(input.customerEmail ?? '').trim().slice(0, 180),
      String(input.companyName ?? '').trim().slice(0, 240),
      String(input.companyTaxCode ?? '').trim().slice(0, 60),
      String(input.companyAddress ?? '').trim().slice(0, 400),
      String(input.customerNote ?? '').trim().slice(0, 2000),
      String(input.adminNote ?? '').trim().slice(0, 2000),
      totals.subtotalAmount,
      totals.discountAmount,
      totals.vatPercent,
      totals.vatAmount,
      totals.shippingFeeAmount,
      totals.totalAmount,
      depositPct,
      String(input.paymentTerms ?? `Đặt cọc ${depositPct}% khi xác nhận đơn hàng, thanh toán phần còn lại khi bàn giao nghiệm thu.`).trim(),
      String(input.deliveryTerms ?? 'Giao hàng toàn quốc; hỗ trợ vận tải hàng nặng / chành xe / bàn giao tận xưởng.').trim(),
      String(input.warrantyTerms ?? 'Bảo hành điện tử chính hãng theo số Serial máy; hỗ trợ kỹ thuật trực tiếp.').trim(),
      validUntil,
    ]
  )
  if (!header) return null
  const mappedHeader = mapQuotationRow(header)
  const insertedItems: PartnerQuotationItemRow[] = []
  for (const item of totals.items) {
    const row = await pgQueryOne<Record<string, unknown>>(
      `insert into public.messaging_partner_quotation_items (
         quotation_id, partner_id, inventory_id, sort_order,
         sku, product_name, spec_summary, unit_label, image_url,
         quantity, unit_price, discount_amount, line_total, warranty_months, note
       ) values (
         $1::uuid, $2::uuid, $3::uuid, $4,
         $5, $6, $7, $8, $9,
         $10, $11::numeric, $12::numeric, $13::numeric, $14, $15
       ) returning *`,
      [
        mappedHeader.id,
        pid,
        item.inventoryId,
        item.sortOrder,
        item.sku,
        item.productName,
        item.specSummary,
        item.unitLabel,
        item.imageUrl,
        item.quantity,
        item.unitPrice,
        item.discountAmount,
        item.lineTotal,
        item.warrantyMonths,
        item.note,
      ]
    )
    if (row) insertedItems.push(mapQuotationItemRow(row))
  }

  return { ...mappedHeader, items: insertedItems }
}

export async function fetchPartnerQuotationByTokenFromPg(
  partnerId: string,
  publicToken: string
): Promise<PartnerQuotationDetail | null> {
  if (!isPgConfigured()) return null
  const pid = partnerId.trim()
  const tok = publicToken.trim()
  if (!UUID_RE.test(pid) || !tok) return null
  const header = await pgQueryOne<Record<string, unknown>>(
    `select * from public.messaging_partner_quotations
     where partner_id = $1::uuid and public_token = $2 limit 1`,
    [pid, tok]
  )
  if (!header) return null
  const mapped = mapQuotationRow(header)
  const items = await pgQuery<Record<string, unknown>>(
    `select * from public.messaging_partner_quotation_items
     where quotation_id = $1::uuid order by sort_order asc, created_at asc`,
    [mapped.id]
  )
  return { ...mapped, items: items.map(mapQuotationItemRow) }
}

export async function fetchPartnerQuotationByIdForPartnerFromPg(
  partnerId: string,
  quotationId: string
): Promise<PartnerQuotationDetail | null> {
  if (!isPgConfigured()) return null
  const pid = partnerId.trim()
  const qid = quotationId.trim()
  if (!UUID_RE.test(pid) || !UUID_RE.test(qid)) return null
  const header = await pgQueryOne<Record<string, unknown>>(
    `select * from public.messaging_partner_quotations
     where partner_id = $1::uuid and id = $2::uuid limit 1`,
    [pid, qid]
  )
  if (!header) return null
  const mapped = mapQuotationRow(header)
  const items = await pgQuery<Record<string, unknown>>(
    `select * from public.messaging_partner_quotation_items
     where quotation_id = $1::uuid order by sort_order asc, created_at asc`,
    [mapped.id]
  )
  return { ...mapped, items: items.map(mapQuotationItemRow) }
}

export async function listPartnerQuotationsForAdminFromPg(
  partnerId: string,
  opts?: { status?: string; limit?: number }
): Promise<PartnerQuotationDetail[]> {
  if (!isPgConfigured()) return []
  const pid = partnerId.trim()
  if (!UUID_RE.test(pid)) return []
  const limit = Math.max(1, Math.min(100, Math.floor(Number(opts?.limit ?? 50) || 50)))
  const statusFilter = String(opts?.status ?? '').trim()
  const headers = statusFilter
    ? await pgQuery<Record<string, unknown>>(
        `select * from public.messaging_partner_quotations
         where partner_id = $1::uuid and status = $2
         order by created_at desc limit $3`,
        [pid, statusFilter, limit]
      )
    : await pgQuery<Record<string, unknown>>(
        `select * from public.messaging_partner_quotations
         where partner_id = $1::uuid
         order by created_at desc limit $2`,
        [pid, limit]
      )
  if (headers.length === 0) return []
  const mappedHeaders = headers.map(mapQuotationRow)
  const qIds = mappedHeaders.map((h) => h.id)
  const itemRows = await pgQuery<Record<string, unknown>>(
    `select * from public.messaging_partner_quotation_items
     where quotation_id = any($1::uuid[])
     order by sort_order asc, created_at asc`,
    [qIds]
  )
  const itemsByQuote = new Map<string, PartnerQuotationItemRow[]>()
  for (const row of itemRows) {
    const item = mapQuotationItemRow(row)
    const list = itemsByQuote.get(item.quotationId) ?? []
    list.push(item)
    itemsByQuote.set(item.quotationId, list)
  }
  return mappedHeaders.map((h) => ({
    ...h,
    items: itemsByQuote.get(h.id) ?? [],
  }))
}

export async function updatePartnerQuotationForAdminFromPg(input: {
  partnerId: string
  quotationId: string
  status?: PartnerQuotationStatus
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  companyName?: string
  companyTaxCode?: string
  companyAddress?: string
  adminNote?: string
  discountAmount?: number
  vatPercent?: number
  shippingFeeAmount?: number
  depositPercent?: number
  paymentTerms?: string
  deliveryTerms?: string
  warrantyTerms?: string
  validUntil?: string | null
  items?: PartnerQuotationItemInput[]
}): Promise<PartnerQuotationDetail | null> {
  const existing = await fetchPartnerQuotationByIdForPartnerFromPg(input.partnerId, input.quotationId)
  if (!existing) return null

  const itemsToCompute: PartnerQuotationItemInput[] =
    input.items && input.items.length > 0
      ? input.items
      : existing.items.map((it) => ({
          inventoryId: it.inventoryId,
          sku: it.sku,
          productName: it.productName,
          specSummary: it.specSummary,
          unitLabel: it.unitLabel,
          imageUrl: it.imageUrl,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountAmount: it.discountAmount,
          warrantyMonths: it.warrantyMonths,
          note: it.note,
        }))

  const totals = computePartnerQuotationTotals({
    items: itemsToCompute,
    orderDiscountAmount: input.discountAmount ?? existing.discountAmount,
    vatPercent: input.vatPercent ?? existing.vatPercent,
    shippingFeeAmount: input.shippingFeeAmount ?? existing.shippingFeeAmount,
  })

  await pgQueryOne(
    `update public.messaging_partner_quotations
     set status = $3,
         customer_name = $4,
         customer_phone = $5,
         customer_email = $6,
         company_name = $7,
         company_tax_code = $8,
         company_address = $9,
         admin_note = $10,
         subtotal_amount = $11::numeric,
         discount_amount = $12::numeric,
         vat_percent = $13::numeric,
         vat_amount = $14::numeric,
         shipping_fee_amount = $15::numeric,
         total_amount = $16::numeric,
         deposit_percent = $17::numeric,
         payment_terms = $18,
         delivery_terms = $19,
         warranty_terms = $20,
         valid_until = $21::timestamptz,
         updated_at = now()
     where partner_id = $1::uuid and id = $2::uuid
     returning id`,
    [
      existing.partnerId,
      existing.id,
      input.status ?? existing.status,
      input.customerName ?? existing.customerName,
      input.customerPhone ?? existing.customerPhone,
      input.customerEmail ?? existing.customerEmail,
      input.companyName ?? existing.companyName,
      input.companyTaxCode ?? existing.companyTaxCode,
      input.companyAddress ?? existing.companyAddress,
      input.adminNote ?? existing.adminNote,
      totals.subtotalAmount,
      totals.discountAmount,
      totals.vatPercent,
      totals.vatAmount,
      totals.shippingFeeAmount,
      totals.totalAmount,
      pct(input.depositPercent, existing.depositPercent),
      input.paymentTerms ?? existing.paymentTerms,
      input.deliveryTerms ?? existing.deliveryTerms,
      input.warrantyTerms ?? existing.warrantyTerms,
      input.validUntil !== undefined ? input.validUntil : existing.validUntil,
    ]
  )

  if (input.items && input.items.length > 0) {
    await pgQuery(`delete from public.messaging_partner_quotation_items where quotation_id = $1::uuid`, [
      existing.id,
    ])
    for (const item of totals.items) {
      await pgQueryOne(
        `insert into public.messaging_partner_quotation_items (
           quotation_id, partner_id, inventory_id, sort_order,
           sku, product_name, spec_summary, unit_label, image_url,
           quantity, unit_price, discount_amount, line_total, warranty_months, note
         ) values (
           $1::uuid, $2::uuid, $3::uuid, $4,
           $5, $6, $7, $8, $9,
           $10, $11::numeric, $12::numeric, $13::numeric, $14, $15
         ) returning id`,
        [
          existing.id,
          existing.partnerId,
          item.inventoryId,
          item.sortOrder,
          item.sku,
          item.productName,
          item.specSummary,
          item.unitLabel,
          item.imageUrl,
          item.quantity,
          item.unitPrice,
          item.discountAmount,
          item.lineTotal,
          item.warrantyMonths,
          item.note,
        ]
      )
    }
  }

  return fetchPartnerQuotationByIdForPartnerFromPg(existing.partnerId, existing.id)
}

/** Persist additive VAT invoice & Heavy Freight fields onto created order(s). */
export async function updatePartnerOrdersB2bCheckoutFieldsFromPg(input: {
  partnerId: string
  orderIds: string[]
  vatInvoiceRequested?: boolean
  vatCompanyName?: string
  vatTaxCode?: string
  vatCompanyAddress?: string
  vatInvoiceEmail?: string
  freightDeliveryMode?: string
  freightCarrierNote?: string
  sourceQuotationId?: string | null
}): Promise<void> {
  if (!isPgConfigured() || input.orderIds.length === 0) return
  const validIds = input.orderIds.filter((id) => UUID_RE.test(id))
  if (validIds.length === 0) return
  const vatReq = input.vatInvoiceRequested === true
  const hasFreight = Boolean(input.freightDeliveryMode?.trim() || input.freightCarrierNote?.trim())
  if (!vatReq && !hasFreight && !input.sourceQuotationId) return
  try {
    await pgQuery(
      `update public.messaging_partner_orders
       set vat_invoice_requested = $3,
           vat_company_name = $4,
           vat_tax_code = $5,
           vat_company_address = $6,
           vat_invoice_email = $7,
           freight_delivery_mode = $8,
           freight_carrier_note = $9,
           source_quotation_id = coalesce($10::uuid, source_quotation_id)
       where partner_id = $1::uuid and id = any($2::uuid[])`,
      [
        input.partnerId,
        validIds,
        vatReq,
        vatReq ? String(input.vatCompanyName ?? '').trim().slice(0, 240) : null,
        vatReq ? String(input.vatTaxCode ?? '').trim().slice(0, 60) : null,
        vatReq ? String(input.vatCompanyAddress ?? '').trim().slice(0, 400) : null,
        vatReq ? String(input.vatInvoiceEmail ?? '').trim().slice(0, 180) : null,
        input.freightDeliveryMode ? String(input.freightDeliveryMode).trim().slice(0, 60) : null,
        input.freightCarrierNote ? String(input.freightCarrierNote).trim().slice(0, 500) : null,
        input.sourceQuotationId && UUID_RE.test(input.sourceQuotationId) ? input.sourceQuotationId : null,
      ]
    )
  } catch (e) {
    console.warn('[updatePartnerOrdersB2bCheckoutFieldsFromPg]', e)
  }
}

/**
 * 1-Click converts an official B2B Quotation (`sent` / `accepted`) into an actionable Shop Order
 * with official Order Code & SePay QR Deposit URL.
 */
export async function convertPartnerQuotationToOrderFromPg(input: {
  partnerId: string
  shopDisplayName: string
  publicToken: string
  shippingAddressOverride?: string
}): Promise<{ ok: true; orderId: string; depositRequired: boolean } | { ok: false; error: string }> {
  const quote = await fetchPartnerQuotationByTokenFromPg(input.partnerId, input.publicToken)
  if (!quote) return { ok: false, error: 'Quotation not found' }
  if (quote.convertedOrderId) {
    return { ok: true, orderId: quote.convertedOrderId, depositRequired: quote.depositPercent > 0 }
  }
  if (quote.totalAmount <= 0) {
    return { ok: false, error: 'Báo giá đang chờ cập nhật đơn giá chính thức từ bộ phận Kinh doanh.' }
  }
  if (quote.validUntil && Date.parse(quote.validUntil) < Date.now()) {
    return { ok: false, error: 'Báo giá đã hết thời hạn hiệu lực. Vui lòng liên hệ shop để gia hạn.' }
  }

  const settings = await fetchPartnerPaymentSettingsFromPg(input.partnerId)
  const externalThreadId = `quote-${quote.id}`
  const conv = await ensureConversationPg({
    partnerId: input.partnerId,
    channel: 'widget',
    externalThreadId,
    customerName: quote.companyName || quote.customerName || 'B2B Customer',
    metadata: { source: 'b2b_quotation', quote_number: quote.quoteNumber },
  })
  if (!conv?.conversationId) return { ok: false, error: 'Could not initialize order thread' }

  const firstItem = quote.items[0]
  if (!firstItem) return { ok: false, error: 'Quotation has no line items' }

  const depositPercent = Math.max(0, Math.min(100, Math.round(quote.depositPercent)))
  const payableBeforeShip = Math.max(0, quote.totalAmount - quote.shippingFeeAmount)
  const requiredAmount =
    depositPercent > 0 ? Math.max(0, Math.round((quote.totalAmount * depositPercent) / 100)) : 0

  const draft = await insertPartnerOrderDraftFromPg({
    partnerId: input.partnerId,
    conversationId: conv.conversationId,
    externalThreadId,
    productInventoryId: firstItem.inventoryId,
    productName: firstItem.productName,
    productImageUrl: firstItem.imageUrl || 'https://placehold.co/600x600/f1f5f9/0f172a?text=B2B',
    productUrl: `https://shop.local/quote/${quote.publicToken}`,
    unitPrice: payableBeforeShip,
    depositPercent,
    requiredAmount,
    customerEmail: quote.customerEmail,
  })
  if (!draft) return { ok: false, error: 'Could not create order draft' }

  const paymentReference =
    (await allocateNextPartnerShopOrderCodeFromPg(input.partnerId, input.shopDisplayName)) ||
    quote.quoteNumber.replace(/[^A-Z0-9]/gi, '')
  const paymentQrUrl =
    requiredAmount > 0 && settings?.sepay_enabled && settings.sepay_bank_code && settings.sepay_account_number
      ? buildSePayQrImgUrl({
          bank: settings.sepay_bank_code,
          acc: settings.sepay_account_number,
          amount: requiredAmount,
          des: paymentReference,
          template: (settings.sepay_qr_template || 'compact') as SePayTemplate,
        })
      : ''

  const orderLines = quote.items.map((it, idx) => ({
    productInventoryId: it.inventoryId,
    productName: it.productName,
    productImageUrl: it.imageUrl || 'https://placehold.co/600x600/f1f5f9/0f172a?text=B2B',
    productUrl: `https://shop.local/quote/${quote.publicToken}`,
    unitPrice: it.unitPrice,
    quantity: it.quantity,
    variantColor: it.unitLabel,
    variantSize: it.specSummary.slice(0, 120),
    variantImageUrlsJson: '[]',
    note: it.note,
    sortOrder: idx,
    fulfillmentSource: 'vietnam' as const,
    productSkuSnapshot: it.sku,
    depositRequired: depositPercent > 0,
  }))

  await replacePartnerOrderLinesFromPg(draft.id, orderLines)
  await updatePartnerOrderCartCheckoutFromPg({
    orderId: draft.id,
    partnerId: input.partnerId,
    conversationId: conv.conversationId,
    externalThreadId,
    customerName: quote.companyName ? `${quote.customerName} (${quote.companyName})` : quote.customerName,
    customerEmail: quote.customerEmail,
    customerPhone: quote.customerPhone,
    shippingAddress:
      input.shippingAddressOverride?.trim() ||
      quote.companyAddress ||
      'Giao theo địa chỉ trên Báo giá B2B',
    note: `Chốt từ Báo giá ${quote.quoteNumber} (VAT ${quote.vatPercent}%: ${quote.vatAmount.toLocaleString('vi-VN')}đ)`,
    subtotalAmount: payableBeforeShip,
    depositPercent,
    requiredAmount,
    paymentReference,
    paymentQrUrl,
    primaryLine: orderLines[0]!,
    paymentMethod: depositPercent > 0 ? 'bank_transfer' : 'cod',
    shippingFeeAmount: quote.shippingFeeAmount,
  })

  await updatePartnerOrdersB2bCheckoutFieldsFromPg({
    partnerId: input.partnerId,
    orderIds: [draft.id],
    vatInvoiceRequested: Boolean(quote.companyTaxCode || quote.vatPercent > 0),
    vatCompanyName: quote.companyName,
    vatTaxCode: quote.companyTaxCode,
    vatCompanyAddress: quote.companyAddress,
    vatInvoiceEmail: quote.customerEmail,
    sourceQuotationId: quote.id,
  })

  await pgQueryOne(
    `update public.messaging_partner_quotations
     set status = 'converted_order',
         converted_order_id = $3::uuid,
         updated_at = now()
     where partner_id = $1::uuid and id = $2::uuid
     returning id`,
    [input.partnerId, quote.id, draft.id]
  )

  await insertPartnerOrderEventFromPg({
    orderId: draft.id,
    eventType: 'checkout_submitted',
    title: `Đơn hàng tạo từ Báo giá B2B ${quote.quoteNumber}`,
    detail: `Tổng thanh toán (gồm VAT): ${quote.totalAmount.toLocaleString('vi-VN')}đ · Cần đặt cọc: ${requiredAmount.toLocaleString('vi-VN')}đ`,
    source: 'customer',
  })

  return { ok: true, orderId: draft.id, depositRequired: requiredAmount > 0 }
}
