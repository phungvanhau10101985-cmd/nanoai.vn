/**
 * Đơn ngoài (Zalo / Facebook / khác) & Kết nối nguồn đơn ngoài (cổng xuất deposited-orders-export-v1).
 * Multi-tenant theo partner_id, chống SSRF cho URL nguồn ngoài.
 */
import crypto from 'node:crypto'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { buildSearchText } from './order-item-search'
import {
  INCOMPLETE_INFO_TAG_KEY,
  INCOMPLETE_INFO_TAG_NAME,
  fetchSinglePurchaseOrder,
  isIncompleteOrderInfo,
  parseWeightToGrams,
  tagsToDb,
} from './purchase-flow'
import type {
  ExternalOrderChannel,
  ExternalOrderSourceOut,
  ExternalProductLookupResult,
  PurchaseAdminOrder,
} from './types'

export class ExternalOrderError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ExternalOrderError'
  }
}

function assertSafeHttpUrl(raw: string): string {
  const s = raw.trim()
  let parsed: URL
  try {
    parsed = new URL(s)
  } catch {
    throw new ExternalOrderError('URL nguồn không hợp lệ.')
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ExternalOrderError('Chỉ chấp nhận URL http:// hoặc https://.')
  }
  const host = parsed.hostname.toLowerCase()
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === '169.254.169.254'
  ) {
    throw new ExternalOrderError('Không cho phép kết nối địa chỉ nội bộ (SSRF guard).')
  }
  return parsed.toString()
}

function maskUrl(raw: string): string {
  try {
    const u = new URL(raw)
    const parts = u.pathname.split('/').filter(Boolean)
    if (parts.length > 0) {
      const last = parts[parts.length - 1]!
      parts[parts.length - 1] = last.length > 8 ? `${last.slice(0, 4)}…${last.slice(-4)}` : '••••'
    }
    return `${u.origin}/${parts.join('/')}`
  } catch {
    return '***'
  }
}

function platformFromUrl(url: string | null | undefined): '1688' | 'taobao' | 'tmall' | null {
  const s = String(url || '').toLowerCase()
  if (/(^|\/\/|\.)1688\.com([/:?]|$)/.test(s)) return '1688'
  if (/(^|\/\/|\.)taobao\.com([/:?]|$)/.test(s)) return 'taobao'
  if (/(^|\/\/|\.)tmall\.com([/:?]|$)/.test(s)) return 'tmall'
  return null
}

function parseColorNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((x) => (typeof x === 'string' ? x.trim() : x && typeof x === 'object' ? String((x as Record<string, unknown>).name || '').trim() : ''))
    .filter(Boolean)
}

function parseSizeNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((x) => (typeof x === 'string' ? x.trim() : x && typeof x === 'object' ? String((x as Record<string, unknown>).name || (x as Record<string, unknown>).size || '').trim() : ''))
    .filter(Boolean)
}

export async function lookupExternalProduct(
  partnerId: string,
  rawQuery: string,
): Promise<ExternalProductLookupResult | null> {
  const q = rawQuery.trim()
  if (!q) return null
  const baseCode = q.split('/')[0]?.trim() || q
  const rows = await pgQuery<Record<string, unknown>>(
    `select id, name, sku, price_amount, sale_price_amount, image_url, product_url,
            source_shop_name_chinese, category_l3, category_l2, category_l1, weight,
            is_clearance, colors_json, sizes_json
     from public.messaging_partner_inventory
     where partner_id = $1
       and (
         lower(btrim(coalesce(sku, ''))) = lower($2)
         or lower(btrim(coalesce(sku, ''))) = lower($3)
         or lower(coalesce(product_url, '')) like '%' || lower($2) || '%'
         or name ilike '%' || $2 || '%'
       )
     order by
       case when lower(btrim(coalesce(sku, ''))) = lower($2) then 0
            when lower(btrim(coalesce(sku, ''))) = lower($3) then 1
            else 2 end,
       updated_at desc
     limit 1`,
    [partnerId, q, baseCode],
  )
  const r = rows[0]
  if (!r) return null
  const url = r.product_url ? String(r.product_url) : null
  const isWh = Boolean(r.is_clearance)
  const sale = Number(r.sale_price_amount || 0)
  const price = sale > 0 ? sale : Number(r.price_amount || 0)
  return {
    product_id: String(r.id),
    name: String(r.name || ''),
    sku: r.sku ? String(r.sku) : null,
    price,
    product_image: r.image_url ? String(r.image_url) : null,
    product_url: url,
    shop_name_chinese: r.source_shop_name_chinese ? String(r.source_shop_name_chinese) : null,
    short_ems_name:
      String(r.category_l3 || r.category_l2 || r.category_l1 || r.name || '').trim() || null,
    weight_grams: parseWeightToGrams(r.weight as string | null),
    fulfillment_source: isWh ? 'vietnam' : platformFromUrl(url) ? 'china' : 'vietnam',
    is_warehouse_item: isWh,
    colors: parseColorNames(r.colors_json),
    sizes: parseSizeNames(r.sizes_json),
    source_site: 'nanoai',
  }
}

export type CreateExternalOrderItemInput = {
  product_id?: string | null
  product_name: string
  product_image?: string | null
  product_url?: string | null
  product_sku?: string | null
  shop_name_chinese?: string | null
  short_ems_name?: string | null
  weight_grams?: number | null
  unit_price: number
  quantity: number
  selected_color?: string | null
  selected_size?: string | null
  is_warehouse_item?: boolean
  note?: string | null
}

export type CreateExternalOrderInput = {
  partnerId: string
  order_channel: ExternalOrderChannel
  customer_name: string
  customer_phone?: string | null
  customer_email?: string | null
  customer_address?: string | null
  customer_note?: string | null
  purchase_note?: string | null
  shipping_fee?: number
  discount_amount?: number
  deposit_amount?: number
  deposit_paid?: number
  mark_deposit_paid?: boolean
  requires_deposit?: boolean
  items: CreateExternalOrderItemInput[]
}

export async function createExternalOrder(input: CreateExternalOrderInput): Promise<PurchaseAdminOrder> {
  if (!input.items || input.items.length === 0) {
    throw new ExternalOrderError('Cần ít nhất 1 sản phẩm trong đơn.')
  }
  const channel = ['zalo', 'facebook', 'other'].includes(input.order_channel) ? input.order_channel : 'zalo'
  const custName = (input.customer_name || '').trim()
  if (!custName) throw new ExternalOrderError('Cần nhập tên khách hàng.')

  // Sinh mã đơn tuần tự cho shop
  const partnerRow = await pgQueryOne<{ slug: string | null }>(
    `select slug from public.messaging_partners where id = $1::uuid`,
    [input.partnerId],
  )
  const prefix = (partnerRow?.slug || 'DH').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'DH'
  const seqRes = await pgQueryOne<{ next_seq: number }>(
    `update public.messaging_partners
     set shop_order_seq = coalesce(shop_order_seq, 0) + 1
     where id = $1::uuid
     returning shop_order_seq as next_seq`,
    [input.partnerId],
  )
  const orderCode = `${prefix}${seqRes?.next_seq ?? Date.now().toString().slice(-5)}`

  const subtotal = Math.round(
    input.items.reduce((acc, it) => acc + Math.max(0, Number(it.unit_price || 0)) * Math.max(1, Math.round(it.quantity || 1)), 0),
  )
  const shipFee = Math.max(0, Math.round(Number(input.shipping_fee || 0)))
  const discount = Math.max(0, Math.round(Number(input.discount_amount || 0)))
  const afterDiscount = Math.max(0, subtotal - discount)
  const reqDeposit = input.requires_deposit !== false ? Math.max(0, Math.round(Number(input.deposit_amount ?? 0))) : 0
  const paidDeposit = input.mark_deposit_paid ? Math.max(reqDeposit, Math.round(Number(input.deposit_paid ?? reqDeposit))) : Math.max(0, Math.round(Number(input.deposit_paid ?? 0)))
  const isPaid = paidDeposit > 0 || reqDeposit <= 0 || Boolean(input.mark_deposit_paid)
  const depositPct = afterDiscount > 0 && reqDeposit > 0 ? Math.min(100, Math.round((reqDeposit / afterDiscount) * 100)) : 0

  const hasChina = input.items.some((it) => !it.is_warehouse_item && Boolean(platformFromUrl(it.product_url)))
  const firstItem = input.items[0]!
  const phone = (input.customer_phone || '').trim()
  const address = (input.customer_address || '').trim()
  const incomplete = isIncompleteOrderInfo(phone, address)
  const tags = incomplete ? [INCOMPLETE_INFO_TAG_NAME] : []
  const stamps = incomplete ? { [INCOMPLETE_INFO_TAG_KEY]: new Date().toISOString() } : {}

  const created = await pgQueryOne<{ id: string }>(
    `insert into public.messaging_partner_orders (
       partner_id, conversation_id, order_channel, status, shipping_status,
       customer_name, customer_email, customer_phone, shipping_address, note, purchase_note,
       product_inventory_id, product_name, product_image_url, product_url,
       variant_color, variant_size, unit_price, quantity, subtotal_amount,
       total_discount_amount, amount_after_discount, shipping_fee_amount,
       deposit_percent, required_amount, paid_amount, payment_reference,
       fulfillment_source, source_platform, admin_tags, admin_tag_stamps,
       verified_at, payment_method
     ) values (
       $1::uuid, null, $2, $3, 'pending',
       $4, $5, $6, $7, $8, $9,
       $10::uuid, $11, $12, $13,
       $14, $15, $16, $17, $18,
       $19, $20, $21,
       $22, $23, $24, $25,
       $26, $27, $28, $29::jsonb,
       $30::timestamptz, 'bank_transfer'
     ) returning id`,
    [
      input.partnerId,
      channel,
      isPaid ? 'paid_verified' : 'awaiting_payment',
      custName,
      (input.customer_email || '').trim(),
      phone,
      address,
      (input.customer_note || '').trim(),
      (input.purchase_note || '').trim() || null,
      firstItem.product_id || null,
      firstItem.product_name.trim(),
      (firstItem.product_image || '').trim(),
      (firstItem.product_url || '').trim(),
      (firstItem.selected_color || '').trim(),
      (firstItem.selected_size || '').trim(),
      Math.max(0, Number(firstItem.unit_price || 0)),
      Math.max(1, Math.min(99, Math.round(firstItem.quantity || 1))),
      subtotal,
      discount,
      afterDiscount,
      shipFee,
      depositPct,
      reqDeposit,
      paidDeposit,
      orderCode,
      hasChina ? 'china' : 'vietnam',
      platformFromUrl(firstItem.product_url),
      tagsToDb(tags),
      JSON.stringify(stamps),
      isPaid ? new Date().toISOString() : null,
    ],
  )
  const orderId = String(created!.id)

  for (let i = 0; i < input.items.length; i += 1) {
    const it = input.items[i]!
    const qty = Math.max(1, Math.min(99, Math.round(it.quantity || 1)))
    const price = Math.max(0, Number(it.unit_price || 0))
    const url = (it.product_url || '').trim()
    const isWh = Boolean(it.is_warehouse_item)
    const searchText = buildSearchText({
      productName: it.product_name,
      selectedColor: it.selected_color,
      selectedSize: it.selected_size,
      extraText: it.note,
    })
    await pgQuery(
      `insert into public.messaging_partner_order_lines (
         order_id, product_inventory_id, product_name, product_image_url, product_url,
         unit_price, quantity, line_subtotal, variant_color, variant_size, variant_image_urls,
         note, sort_order, fulfillment_source, source_platform, source_url,
         product_sku_snapshot, shop_name_chinese_snapshot, short_ems_name_snapshot, weight_grams_snapshot,
         is_warehouse_item, search_text
       ) values (
         $1::uuid, $2::uuid, $3, $4, $5,
         $6, $7, $8, $9, $10, '',
         $11, $12, $13, $14, $15,
         $16, $17, $18, $19,
         $20, $21
       )`,
      [
        orderId,
        it.product_id || null,
        it.product_name.trim(),
        (it.product_image || '').trim(),
        url,
        price,
        qty,
        price * qty,
        (it.selected_color || '').trim(),
        (it.selected_size || '').trim(),
        (it.note || '').trim(),
        i,
        isWh ? 'vietnam' : platformFromUrl(url) ? 'china' : 'vietnam',
        platformFromUrl(url),
        url,
        (it.product_sku || '').trim() || null,
        (it.shop_name_chinese || '').trim() || null,
        (it.short_ems_name || '').trim() || null,
        it.weight_grams && it.weight_grams > 0 ? Math.round(it.weight_grams) : null,
        isWh,
        searchText,
      ],
    )
  }

  const order = await fetchSinglePurchaseOrder(input.partnerId, orderId)
  if (!order) throw new ExternalOrderError('Không tải lại được đơn vừa tạo.')
  return order
}

function mapSourceRow(r: Record<string, unknown>, baseOrigin: string): ExternalOrderSourceOut {
  let stats: Record<string, unknown> | null = null
  if (r.last_stats) {
    try {
      stats = JSON.parse(String(r.last_stats)) as Record<string, unknown>
    } catch {
      stats = null
    }
  }
  const token = r.outbound_token ? String(r.outbound_token) : null
  return {
    id: String(r.id),
    name: String(r.name || ''),
    kind: String(r.kind || 'nanoai'),
    url_masked: maskUrl(String(r.url || '')),
    enabled: Boolean(r.enabled),
    shop_name: r.shop_name ? String(r.shop_name) : null,
    last_synced_at: r.last_synced_at ? new Date(String(r.last_synced_at)).toISOString() : null,
    last_ok: r.last_ok === null || r.last_ok === undefined ? null : Boolean(r.last_ok),
    last_error: r.last_error ? String(r.last_error) : null,
    last_stats: stats,
    outbound_enabled: Boolean(r.outbound_enabled),
    outbound_url: token ? `${baseOrigin}/api/shop-orders/export/${token}/fulfillment-sync` : null,
    outbound_rotated_at: r.outbound_rotated_at ? new Date(String(r.outbound_rotated_at)).toISOString() : null,
    outbound_last_access_at: r.outbound_last_access_at ? new Date(String(r.outbound_last_access_at)).toISOString() : null,
    last_push_at: r.last_push_at ? new Date(String(r.last_push_at)).toISOString() : null,
    last_push_ok: r.last_push_ok === null || r.last_push_ok === undefined ? null : Boolean(r.last_push_ok),
    last_push_error: r.last_push_error ? String(r.last_push_error) : null,
    created_at: new Date(String(r.created_at)).toISOString(),
  }
}

export async function listOrderSources(partnerId: string, baseOrigin = ''): Promise<ExternalOrderSourceOut[]> {
  const rows = await pgQuery<Record<string, unknown>>(
    `select * from public.messaging_partner_external_order_sources
     where partner_id = $1::uuid
     order by created_at desc`,
    [partnerId],
  )
  return rows.map((r) => mapSourceRow(r, baseOrigin))
}

export async function createOrderSource(
  partnerId: string,
  input: { name: string; url: string; shop_name?: string | null; enabled?: boolean },
  baseOrigin = '',
): Promise<ExternalOrderSourceOut> {
  const safeUrl = assertSafeHttpUrl(input.url)
  const token = crypto.randomBytes(24).toString('hex')
  const row = await pgQueryOne<Record<string, unknown>>(
    `insert into public.messaging_partner_external_order_sources (
       partner_id, name, kind, url, enabled, shop_name, outbound_token, outbound_enabled, outbound_rotated_at
     ) values ($1::uuid, $2, 'nanoai', $3, $4, $5, $6, true, now())
     returning *`,
    [partnerId, input.name.trim().slice(0, 120) || 'Nguồn đơn ngoài', safeUrl, input.enabled !== false, (input.shop_name || '').trim() || null, token],
  )
  return mapSourceRow(row!, baseOrigin)
}

export async function updateOrderSource(
  partnerId: string,
  sourceId: string,
  patch: { name?: string; url?: string; shop_name?: string | null; enabled?: boolean; outbound_enabled?: boolean },
  baseOrigin = '',
): Promise<ExternalOrderSourceOut> {
  const sets: string[] = ['updated_at = now()']
  const params: unknown[] = [partnerId, sourceId]
  if (patch.name !== undefined) {
    params.push(patch.name.trim().slice(0, 120))
    sets.push(`name = $${params.length}`)
  }
  if (patch.url !== undefined && patch.url.trim()) {
    params.push(assertSafeHttpUrl(patch.url))
    sets.push(`url = $${params.length}`)
  }
  if (patch.shop_name !== undefined) {
    params.push((patch.shop_name || '').trim() || null)
    sets.push(`shop_name = $${params.length}`)
  }
  if (patch.enabled !== undefined) {
    params.push(Boolean(patch.enabled))
    sets.push(`enabled = $${params.length}`)
  }
  if (patch.outbound_enabled !== undefined) {
    params.push(Boolean(patch.outbound_enabled))
    sets.push(`outbound_enabled = $${params.length}`)
  }
  const row = await pgQueryOne<Record<string, unknown>>(
    `update public.messaging_partner_external_order_sources
     set ${sets.join(', ')}
     where partner_id = $1::uuid and id = $2::uuid
     returning *`,
    params,
  )
  if (!row) throw new ExternalOrderError('Không tìm thấy nguồn đơn.')
  return mapSourceRow(row, baseOrigin)
}

export async function deleteOrderSource(partnerId: string, sourceId: string): Promise<void> {
  await pgQuery(
    `delete from public.messaging_partner_external_order_sources where partner_id = $1::uuid and id = $2::uuid`,
    [partnerId, sourceId],
  )
}

export async function rotateOrderSourceOutboundToken(
  partnerId: string,
  sourceId: string,
  baseOrigin = '',
): Promise<ExternalOrderSourceOut> {
  const token = crypto.randomBytes(24).toString('hex')
  const row = await pgQueryOne<Record<string, unknown>>(
    `update public.messaging_partner_external_order_sources
     set outbound_token = $3, outbound_rotated_at = now(), updated_at = now()
     where partner_id = $1::uuid and id = $2::uuid
     returning *`,
    [partnerId, sourceId, token],
  )
  if (!row) throw new ExternalOrderError('Không tìm thấy nguồn đơn.')
  return mapSourceRow(row, baseOrigin)
}

export async function syncOrderSourceNow(
  partnerId: string,
  sourceId: string,
): Promise<{ ok: boolean; imported: number; updated: number; message: string }> {
  const src = await pgQueryOne<{ id: string; url: string; cursor: string | null }>(
    `select id, url, cursor from public.messaging_partner_external_order_sources
     where partner_id = $1::uuid and id = $2::uuid`,
    [partnerId, sourceId],
  )
  if (!src) throw new ExternalOrderError('Không tìm thấy nguồn đơn.')
  const safeUrl = assertSafeHttpUrl(src.url)
  try {
    const fetchUrl = new URL(safeUrl)
    if (src.cursor) fetchUrl.searchParams.set('updated_since', src.cursor)
    const res = await fetch(fetchUrl.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'nanoai-order-sync/1' },
      signal: AbortSignal.timeout(20_000),
      redirect: 'manual',
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = (await res.json()) as {
      orders?: Array<Record<string, unknown>>
      items?: Array<Record<string, unknown>>
      server_time?: string
    }
    const list = Array.isArray(data.orders) ? data.orders : Array.isArray(data.items) ? data.items : []
    let imported = 0
    let updated = 0

    for (const remote of list) {
      const extRef = String(remote.id ?? remote.order_code ?? remote.payment_reference ?? '').trim().slice(0, 64)
      if (!extRef) continue
      const orderCode = String(remote.order_code ?? remote.payment_reference ?? extRef).trim().slice(0, 64)
      const custName = String(remote.customer_name ?? '').trim() || 'Khách ngoài'
      const custPhone = String(remote.customer_phone ?? '').trim()
      const custEmail = String(remote.customer_email ?? '').trim()
      const custAddr = String(remote.shipping_address ?? remote.customer_address ?? '').trim()
      const note = String(remote.customer_note ?? remote.note ?? '').trim()
      const subtotal = Math.max(0, Math.round(Number(remote.subtotal_amount ?? remote.subtotal ?? remote.total_amount ?? 0)))
      const total = Math.max(0, Math.round(Number(remote.amount_after_discount ?? remote.total_amount ?? subtotal)))
      const shipFee = Math.max(0, Math.round(Number(remote.shipping_fee_amount ?? remote.shipping_fee ?? 0)))
      const reqDeposit = Math.max(0, Math.round(Number(remote.deposit_amount ?? remote.required_amount ?? 0)))
      const paidDeposit = Math.max(0, Math.round(Number(remote.deposit_paid ?? remote.paid_amount ?? 0)))
      const remoteItems = Array.isArray(remote.items)
        ? (remote.items as Array<Record<string, unknown>>)
        : Array.isArray(remote.lines)
          ? (remote.lines as Array<Record<string, unknown>>)
          : []
      const first = remoteItems[0] ?? {}
      const firstName = String(first.product_name ?? remote.product_name ?? 'Sản phẩm ngoài').trim()
      const firstImg = String(first.product_image ?? first.product_image_url ?? remote.product_image_url ?? '').trim()
      const firstUrl = String(first.product_url ?? first.source_url ?? remote.product_url ?? '').trim()
      const hasChina =
        remoteItems.some((it) => !it.is_warehouse_item && Boolean(platformFromUrl(String(it.product_url ?? it.source_url ?? '')))) ||
        Boolean(platformFromUrl(firstUrl))
      const existing = await pgQueryOne<{ id: string }>(
        `select id from public.messaging_partner_orders
         where partner_id = $1::uuid and external_source_id = $2::uuid and external_ref = $3
         limit 1`,
        [partnerId, sourceId, extRef],
      )

      let orderId: string
      if (existing) {
        orderId = existing.id
        await pgQuery(
          `update public.messaging_partner_orders
           set customer_name = $2, customer_phone = $3, customer_email = $4, shipping_address = $5,
               note = coalesce(nullif($6, ''), note), subtotal_amount = $7, amount_after_discount = $8,
               shipping_fee_amount = $9, required_amount = $10, paid_amount = greatest(paid_amount, $11),
               updated_at = now()
           where id = $1::uuid`,
          [orderId, custName, custPhone, custEmail, custAddr, note, subtotal, total, shipFee, reqDeposit, paidDeposit],
        )
        updated += 1
      } else {
        const incomplete = isIncompleteOrderInfo(custPhone, custAddr)
        const tags = incomplete ? [INCOMPLETE_INFO_TAG_NAME] : []
        const stamps = incomplete ? { [INCOMPLETE_INFO_TAG_KEY]: new Date().toISOString() } : {}
        const ins = await pgQueryOne<{ id: string }>(
          `insert into public.messaging_partner_orders (
             partner_id, conversation_id, order_channel, external_source_id, external_ref,
             status, shipping_status, customer_name, customer_email, customer_phone, shipping_address, note,
             product_name, product_image_url, product_url, unit_price, quantity,
             subtotal_amount, amount_after_discount, shipping_fee_amount, required_amount, paid_amount,
             payment_reference, fulfillment_source, source_platform, admin_tags, admin_tag_stamps,
             verified_at, payment_method
           ) values (
             $1::uuid, null, 'other', $2::uuid, $3,
             'paid_verified', 'pending', $4, $5, $6, $7, $8,
             $9, $10, $11, $12, $13,
             $14, $15, $16, $17, $18,
             $19, $20, $21, $22, $23::jsonb,
             coalesce($24::timestamptz, now()), 'bank_transfer'
           ) returning id`,
          [
            partnerId,
            sourceId,
            extRef,
            custName,
            custEmail,
            custPhone,
            custAddr,
            note,
            firstName,
            firstImg,
            firstUrl,
            Math.max(0, Math.round(Number(first.unit_price ?? 0))),
            Math.max(1, Math.min(99, Math.round(Number(first.quantity ?? 1)))),
            subtotal,
            total,
            shipFee,
            reqDeposit,
            paidDeposit,
            orderCode,
            hasChina ? 'china' : 'vietnam',
            platformFromUrl(firstUrl),
            tagsToDb(tags),
            JSON.stringify(stamps),
            remote.deposit_paid_at ? String(remote.deposit_paid_at) : null,
          ],
        )
        orderId = String(ins!.id)
        imported += 1
      }

      // Chỉ đồng bộ dòng hàng nếu chưa có dòng nào đang xử lý TQ / đã về kho
      const lockedLines = await pgQueryOne<{ cnt: string }>(
        `select count(*)::text as cnt
         from public.messaging_partner_order_lines
         where order_id = $1::uuid
           and (
             nullif(btrim(coalesce(tq_order_no, '')), '') is not null
             or nullif(btrim(coalesce(tq_tracking_no, '')), '') is not null
             or received_at is not null
           )`,
        [orderId],
      )
      if (Number(lockedLines?.cnt ?? 0) === 0 && remoteItems.length > 0) {
        await pgQuery(`delete from public.messaging_partner_order_lines where order_id = $1::uuid`, [orderId])
        for (let i = 0; i < remoteItems.length; i += 1) {
          const it = remoteItems[i]!
          const name = String(it.product_name ?? 'Sản phẩm').trim()
          const qty = Math.max(1, Math.min(99, Math.round(Number(it.quantity ?? 1))))
          const price = Math.max(0, Number(it.unit_price ?? 0))
          const url = String(it.product_url ?? it.source_url ?? '').trim()
          const color = String(it.selected_color ?? it.variant_color ?? '').trim()
          const size = String(it.selected_size ?? it.variant_size ?? '').trim()
          const isWh = Boolean(it.is_warehouse_item)
          const searchText = buildSearchText({
            productName: name,
            selectedColor: color,
            selectedSize: size,
            extraText: String(it.note ?? ''),
          })
          await pgQuery(
            `insert into public.messaging_partner_order_lines (
               order_id, product_name, product_image_url, product_url, source_url,
               unit_price, quantity, line_subtotal, variant_color, variant_size, variant_image_urls,
               note, sort_order, fulfillment_source, source_platform,
               product_sku_snapshot, shop_name_chinese_snapshot, short_ems_name_snapshot, weight_grams_snapshot,
               is_warehouse_item, search_text
             ) values (
               $1::uuid, $2, $3, $4, $4,
               $5, $6, $7, $8, $9, '',
               $10, $11, $12, $13,
               $14, $15, $16, $17,
               $18, $19
             )`,
            [
              orderId,
              name,
              String(it.product_image ?? it.product_image_url ?? '').trim(),
              url,
              price,
              qty,
              price * qty,
              color,
              size,
              String(it.note ?? '').trim(),
              i,
              isWh ? 'vietnam' : platformFromUrl(url) ? 'china' : 'vietnam',
              platformFromUrl(url),
              String(it.product_sku ?? it.sku ?? '').trim() || null,
              String(it.shop_name_chinese ?? '').trim() || null,
              String(it.short_ems_name ?? '').trim() || null,
              it.weight_grams ? Math.round(Number(it.weight_grams)) : null,
              isWh,
              searchText,
            ],
          )
        }
      }
    }

    const stats = { fetched: list.length, imported, updated, synced_at: new Date().toISOString() }
    await pgQuery(
      `update public.messaging_partner_external_order_sources
       set last_synced_at = now(), last_ok = true, last_error = null,
           last_stats = $3, cursor = coalesce($4, cursor), updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, sourceId, JSON.stringify(stats), data.server_time || null],
    )
    return {
      ok: true,
      imported,
      updated,
      message: `Đã đồng bộ xong: thêm mới ${imported} đơn, cập nhật ${updated} đơn (tổng ${list.length} đơn từ cổng xuất).`,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await pgQuery(
      `update public.messaging_partner_external_order_sources
       set last_synced_at = now(), last_ok = false, last_error = $3, updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, sourceId, msg.slice(0, 500)],
    )
    return { ok: false, imported: 0, updated: 0, message: `Lỗi đồng bộ: ${msg}` }
  }
}

export async function pushOrderSourceFulfillment(
  partnerId: string,
  sourceId: string,
): Promise<{ ok: boolean; message: string }> {
  const src = await pgQueryOne<{ id: string; url: string }>(
    `select id, url from public.messaging_partner_external_order_sources
     where partner_id = $1::uuid and id = $2::uuid`,
    [partnerId, sourceId],
  )
  if (!src) throw new ExternalOrderError('Không tìm thấy nguồn đơn.')
  const pushUrl = assertSafeHttpUrl(`${src.url.replace(/\/+$/, '')}/fulfillment-sync`)
  try {
    const res = await fetch(pushUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'nanoai-order-sync/1' },
      body: JSON.stringify({ event: 'fulfillment_updated', source_id: sourceId }),
      signal: AbortSignal.timeout(15_000),
      redirect: 'manual',
    })
    const ok = res.ok
    await pgQuery(
      `update public.messaging_partner_external_order_sources
       set last_push_at = now(), last_push_ok = $3, last_push_error = $4, updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, sourceId, ok, ok ? null : `HTTP ${res.status}`],
    )
    return { ok, message: ok ? 'Đã đẩy tín hiệu đồng bộ ngược.' : `Nguồn phản hồi HTTP ${res.status}.` }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await pgQuery(
      `update public.messaging_partner_external_order_sources
       set last_push_at = now(), last_push_ok = false, last_push_error = $3, updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, sourceId, msg.slice(0, 500)],
    )
    return { ok: false, message: `Lỗi đẩy đồng bộ: ${msg}` }
  }
}
