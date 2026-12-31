/**
 * Gửi hàng EMS & xuất Excel (port 1:1 từ 188-com-vn/backend/app/services/purchase_ems_dispatch.py).
 * Multi-tenant theo partner_id; COD luôn xuất dạng số nguyên liền không dấu phẩy.
 */
import * as XLSX from 'xlsx'
import { getPgPool } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import {
  PACKING_TAG_KEY,
  fetchSinglePurchaseOrder,
  maxReservedPackingSeq,
  tagsFromDb,
  tagsToDb,
  vnTodayIso,
} from './purchase-flow'
import type {
  EmsDispatchBatchItem,
  EmsDispatchBatchSummary,
  EmsDispatchDateGroup,
  EmsDispatchGroupInput,
  EmsDispatchResult,
  PurchaseAdminOrder,
} from './types'

const DEFAULT_SERVICE_NAME = 'DVT-Dịch vụ thường'
const DEFAULT_WEIGHT_PER_ITEM_GRAMS = 500
const NOTE_HAS_DEPOSIT = 'Cho khách xem hàng khách đã cọc 30% đơn hàng'
const NOTE_NO_DEPOSIT = 'Cho kiểm hàng. Khách chưa cọc thu phí vận chuyển 30k'

export const EMS_EXPORT_HEADERS = [
  'STT',
  'DICH_VU',
  'DICH_VU_CONG_THEM',
  'MA_DON_HANG',
  'TEN_SAN_PHAM',
  'KHOI_LUONG',
  'SO_LUONG',
  'TONG_TIEN_HANG',
  'GHI_CHU',
  'TEN_NGUOI_NHAN',
  'DIEN_THOAI',
  'TINH_THANH',
  'QUAN_HUYEN',
  'BUU_CHINH',
  'SO_NHA_TEN_DUONG',
  'TONG_TIEN_THU_HO',
]

export const SHIPPING_IMPORT_HEADERS = [
  'MA_VAN_DON',
  'TEN_SP',
  'TRONG_LUONG',
  'TEN_KH',
  'DIA_CHI_KH',
  'SDT_KH',
  'COD',
  'MA_SP',
  'DON_HANG',
]

export class EmsDispatchError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EmsDispatchError'
  }
}

export function formatEmsPhone(raw: string | null | undefined): string {
  let digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('84') && digits.length >= 10) digits = digits.slice(2)
  return digits.replace(/^0+/, '')
}

function buildRefCode(dateIso: string, seq: number): string {
  const [y, m, d] = dateIso.split('-')
  const dd = (d || '01').padStart(2, '0')
  const mm = (m || '01').padStart(2, '0')
  const yy = (y || '2026').slice(-2)
  const stt = seq < 100 ? String(seq).padStart(2, '0') : String(seq)
  return `H${dd}${mm}${yy}${stt}`
}

function buildRecipientName(customerName: string, shopSlug: string, orderCodes: string[]): string {
  const base = customerName.trim()
  const lower = base.toLowerCase()
  const shopTag = shopSlug ? `shop${shopSlug.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}` : 'shop'
  const parts: string[] = base ? [base] : []
  if (!lower.includes(shopTag)) parts.push(shopTag)
  for (const code of orderCodes) {
    const c = code.trim()
    if (c && !lower.includes(c.toLowerCase())) parts.push(c)
  }
  return parts.join(' ').trim()
}

function splitAddressSimple(addr: string): { province: string; district: string; street: string } {
  const parts = addr
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
  if (parts.length >= 3) {
    return {
      province: parts[parts.length - 1]!,
      district: parts[parts.length - 2]!,
      street: parts.slice(0, -2).join(', '),
    }
  }
  if (parts.length === 2) {
    return { province: parts[1]!, district: '', street: parts[0]! }
  }
  return { province: '', district: '', street: addr.trim() }
}

function orderEffectiveWeight(o: PurchaseAdminOrder): number {
  if (o.shipping_weight_grams && o.shipping_weight_grams > 0) return o.shipping_weight_grams
  if (o.auto_weight_grams && o.auto_weight_grams > 0) return o.auto_weight_grams
  const qty = o.items
    .filter((it) => !['out_of_stock', 'defect', 'cancelled'].includes(String(it.purchase_status || '')))
    .reduce((acc, it) => acc + Math.max(1, it.quantity || 1), 0)
  return (qty || 1) * DEFAULT_WEIGHT_PER_ITEM_GRAMS
}

export async function dispatchOrdersToEms(input: {
  partnerId: string
  userId: string
  dispatchDate?: string | null
  groups: EmsDispatchGroupInput[]
}): Promise<EmsDispatchResult> {
  if (!input.groups || input.groups.length === 0) {
    throw new EmsDispatchError('Chưa chọn đơn hàng nào để gửi EMS.')
  }
  const dispatchDate = input.dispatchDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dispatchDate) ? input.dispatchDate : vnTodayIso()
  const partnerRow = await pgQueryOne<{ slug: string | null }>(
    `select slug from public.messaging_partners where id = $1::uuid`,
    [input.partnerId],
  )
  const shopSlug = partnerRow?.slug || ''

  const allOrderIds = Array.from(new Set(input.groups.flatMap((g) => g.order_ids)))
  const loaded = new Map<string, PurchaseAdminOrder>()
  for (const oid of allOrderIds) {
    const o = await fetchSinglePurchaseOrder(input.partnerId, oid)
    if (!o) throw new EmsDispatchError(`Không tìm thấy đơn hàng ${oid}.`)
    loaded.set(oid, o)
  }

  const pool = getPgPool()
  const client = await pool.connect()
  const records: EmsDispatchBatchItem[] = []
  let batchId = ''
  let totalCod = 0
  let totalOrders = 0

  try {
    await client.query('BEGIN')
    await client.query(`select pg_advisory_xact_lock(hashtext($1))`, [`purchase_pkg_${input.partnerId}`])

    const usedSeqRes = await client.query(
      `select distinct substring(reference_code from 8)::int as seq
       from public.messaging_partner_ems_shipping_records
       where partner_id = $1
         and reference_code ~ ('^H' || to_char($2::date, 'DDMMYY') || '[0-9]+$')`,
      [input.partnerId, dispatchDate],
    )
    const usedSeqs = new Set<number>(usedSeqRes.rows.map((r) => Number(r.seq)))
    let nextSeq = (await maxReservedPackingSeq(client, input.partnerId, dispatchDate)) + 1

    const srcFile = `EMS_${dispatchDate.replace(/-/g, '')}_${Date.now().toString().slice(-4)}.xlsx`
    const batchRes = await client.query(
      `insert into public.messaging_partner_ems_import_batches (
         partner_id, source_filename, imported_by_user_id,
         file_rows_processed, order_count, created_count, updated_count,
         skipped_no_reference_count, orders_synced_count, total_cod_amount
       ) values ($1, $2, $3::uuid, $4, $5, $4, 0, 0, $5, 0)
       returning id`,
      [input.partnerId, srcFile, input.userId || null, input.groups.length, allOrderIds.length],
    )
    batchId = String(batchRes.rows[0]!.id)

    for (let i = 0; i < input.groups.length; i += 1) {
      const grp = input.groups[i]!
      const orders = grp.order_ids.map((id) => loaded.get(id)!).filter(Boolean)
      if (orders.length === 0) continue
      const primary = orders[0]!
      const codes = orders.map((o) => o.order_code)

      // Ưu tiên số gói đã đóng sẵn trên đơn nếu chưa trùng trong ngày
      let seq: number
      const presetSeq = primary.packing_seq && primary.packing_seq_date === dispatchDate ? primary.packing_seq : null
      if (presetSeq && !usedSeqs.has(presetSeq)) {
        seq = presetSeq
      } else {
        while (usedSeqs.has(nextSeq)) nextSeq += 1
        seq = nextSeq
        nextSeq += 1
      }
      usedSeqs.add(seq)
      const refCode = buildRefCode(dispatchDate, seq)

      const recipient = (grp.recipient_name || buildRecipientName(primary.customer_name, shopSlug, codes)).trim()
      const codAmount =
        grp.cod_amount !== undefined && grp.cod_amount !== null
          ? Math.max(0, Math.round(Number(grp.cod_amount)))
          : Math.max(0, Math.round(orders.reduce((acc, o) => acc + o.remaining_amount, 0)))
      const weightGrams =
        grp.weight_grams && grp.weight_grams > 0
          ? Math.round(grp.weight_grams)
          : orders.reduce((acc, o) => acc + orderEffectiveWeight(o), 0)
      const qty =
        grp.quantity && grp.quantity > 0
          ? Math.round(grp.quantity)
          : orders.reduce(
              (acc, o) =>
                acc +
                o.items
                  .filter((it) => !['out_of_stock', 'defect', 'cancelled'].includes(String(it.purchase_status || '')))
                  .reduce((s, it) => s + Math.max(1, it.quantity || 1), 0),
              0,
            ) || 1
      const productName =
        (grp.product_name || '').trim() ||
        orders
          .flatMap((o) =>
            o.items
              .filter((it) => !['out_of_stock', 'defect', 'cancelled'].includes(String(it.purchase_status || '')))
              .map((it) => it.short_ems_name || it.product_name),
          )
          .filter(Boolean)
          .join(', ')
          .slice(0, 180) ||
        'Quần áo thời trang'

      const recRes = await client.query(
        `insert into public.messaging_partner_ems_shipping_records (
           partner_id, reference_code, product_code, recipient_label, order_code, order_id,
           excel_row_number, order_status, sync_status, sync_message, cod_amount, import_source_filename, imported_by_user_id
         ) values ($1, $2, $3, $4, $5, $6::uuid, $7, 'shipping', 'pending', 'Đã tạo lô gửi EMS', $8, $9, $10::uuid)
         on conflict (partner_id, reference_code) do update set
           recipient_label = excluded.recipient_label,
           order_code = excluded.order_code,
           order_id = excluded.order_id,
           cod_amount = excluded.cod_amount,
           product_code = excluded.product_code,
           updated_at = now()
         returning id`,
        [
          input.partnerId,
          refCode,
          orders.flatMap((o) => o.items.map((it) => it.product_sku || '')).filter(Boolean).join(', ').slice(0, 120) || null,
          recipient,
          codes.join(', ').slice(0, 120),
          primary.id,
          i + 1,
          codAmount,
          srcFile,
          input.userId || null,
        ],
      )
      const recId = String(recRes.rows[0]!.id)

      await client.query(
        `insert into public.messaging_partner_ems_import_batch_rows (
           batch_id, ems_shipping_record_id, excel_row_number, reference_code,
           recipient_label, order_code, order_id, cod_amount, import_action, sync_status, sync_message
         ) values ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::uuid, $8, 'created', 'pending', 'Đã tạo từ Quản lý đơn đặt và gửi')`,
        [batchId, recId, i + 1, refCode, recipient, codes.join(', ').slice(0, 120), primary.id, codAmount],
      )

      for (const o of orders) {
        const nextTags = tagsFromDb(o.admin_tags?.join(',')).filter((t) => t.toLowerCase() !== PACKING_TAG_KEY)
        const nextStamps = o.admin_tag_stamps ? { ...o.admin_tag_stamps } : {}
        delete nextStamps[PACKING_TAG_KEY]
        await client.query(
          `update public.messaging_partner_orders
           set tracking_number = $3,
               shipping_provider = 'EMS',
               shipping_status = 'shipping',
               shipped_at = coalesce(shipped_at, now()),
               packing_seq = null,
               packing_seq_date = null,
               admin_tags = $4,
               admin_tag_stamps = $5::jsonb,
               updated_at = now()
           where partner_id = $1 and id = $2::uuid`,
          [input.partnerId, o.id, refCode, tagsToDb(nextTags), JSON.stringify(nextStamps)],
        )
        totalOrders += 1
      }

      totalCod += codAmount
      records.push({
        id: recId,
        reference_code: refCode,
        order_code: codes.join(', '),
        recipient_label: recipient,
        cod_amount: codAmount,
        weight_grams: weightGrams,
        product_name: productName,
        quantity: qty,
      })
    }

    await client.query(
      `update public.messaging_partner_ems_import_batches set total_cod_amount = $2 where id = $1::uuid`,
      [batchId, totalCod],
    )
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }

  return {
    ok: true,
    batch_id: batchId,
    parcel_count: records.length,
    order_count: totalOrders,
    total_cod_amount: totalCod,
    records,
    message: `Đã gửi ${records.length} gói hàng (${totalOrders} đơn) sang Vận chuyển EMS.`,
  }
}

export async function listEmsDispatchDateGroups(partnerId: string): Promise<EmsDispatchDateGroup[]> {
  const rows = await pgQuery<{
    id: string
    source_filename: string | null
    order_count: number
    total_cod_amount: string
    file_rows_processed: number
    created_at: string
  }>(
    `select id, source_filename, order_count, total_cod_amount::text, file_rows_processed, created_at
     from public.messaging_partner_ems_import_batches
     where partner_id = $1
     order by created_at desc
     limit 120`,
    [partnerId],
  )
  const map = new Map<string, EmsDispatchDateGroup>()
  for (const r of rows) {
    const dt = new Date(r.created_at)
    const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(dt)
    const [y, m, d] = dateKey.split('-')
    const timeLabel = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt)
    const summary: EmsDispatchBatchSummary = {
      id: r.id,
      batch_label: `${timeLabel} · ${r.file_rows_processed} gói`,
      created_at: r.created_at,
      dispatch_date: dateKey,
      order_count: Number(r.order_count || 0),
      total_cod_amount: Math.round(Number(r.total_cod_amount || 0)),
      source_filename: r.source_filename || '',
      items_count: Number(r.file_rows_processed || 0),
    }
    const existing = map.get(dateKey) ?? {
      date: dateKey,
      label: `${d}/${m}/${y}`,
      parcel_count: 0,
      batches: [],
    }
    existing.parcel_count += summary.items_count
    existing.batches.push(summary)
    map.set(dateKey, existing)
  }
  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date))
}

export async function exportEmsDispatchExcel(input: {
  partnerId: string
  format: 'ems' | 'shipping-import'
  batchId?: string | null
  dispatchDate?: string | null
}): Promise<{ buffer: Buffer; filename: string }> {
  const params: unknown[] = [input.partnerId]
  let whereExtra = ''
  if (input.batchId) {
    params.push(input.batchId)
    whereExtra = `and br.batch_id = $${params.length}::uuid`
  } else if (input.dispatchDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dispatchDate)) {
    params.push(input.dispatchDate)
    whereExtra = `and (b.created_at at time zone 'Asia/Ho_Chi_Minh')::date = $${params.length}::date`
  }

  const rows = await pgQuery<{
    reference_code: string
    recipient_label: string | null
    order_code: string | null
    order_id: string | null
    cod_amount: string | null
    customer_phone: string | null
    shipping_address: string | null
    subtotal_amount: string | null
    amount_after_discount: string | null
    shipping_fee_amount: string | null
    required_amount: string | null
    shipping_weight_grams: number | null
    product_code: string | null
    product_name: string | null
    quantity: number | null
  }>(
    `select distinct on (r.reference_code)
            r.reference_code,
            r.recipient_label,
            r.order_code,
            r.order_id,
            r.cod_amount::text,
            o.customer_phone,
            o.shipping_address,
            o.subtotal_amount::text,
            o.amount_after_discount::text,
            o.shipping_fee_amount::text,
            o.required_amount::text,
            o.shipping_weight_grams,
            r.product_code,
            o.product_name,
            o.quantity
     from public.messaging_partner_ems_shipping_records r
     left join public.messaging_partner_ems_import_batch_rows br on br.ems_shipping_record_id = r.id
     left join public.messaging_partner_ems_import_batches b on b.id = br.batch_id
     left join public.messaging_partner_orders o on o.id = r.order_id
     where r.partner_id = $1 ${whereExtra}
     order by r.reference_code asc`,
    params,
  )

  const wb = XLSX.utils.book_new()
  if (input.format === 'shipping-import') {
    const aoa: (string | number)[][] = [SHIPPING_IMPORT_HEADERS]
    for (const r of rows) {
      const cod = Math.max(0, Math.round(Number(r.cod_amount || 0)))
      const weight = r.shipping_weight_grams && r.shipping_weight_grams > 0 ? r.shipping_weight_grams : DEFAULT_WEIGHT_PER_ITEM_GRAMS
      aoa.push([
        '',
        r.product_name || 'Quần áo thời trang',
        weight,
        r.recipient_label || '',
        r.shipping_address || '',
        formatEmsPhone(r.customer_phone),
        cod,
        r.product_code || '',
        r.reference_code,
      ])
    }
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    XLSX.utils.book_append_sheet(wb, ws, 'Gui EMS')
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
    return { buffer, filename: `gui_ems_import_${input.dispatchDate || vnTodayIso()}.xlsx` }
  }

  const aoa: (string | number)[][] = [EMS_EXPORT_HEADERS]
  rows.forEach((r, idx) => {
    const cod = Math.max(0, Math.round(Number(r.cod_amount || 0)))
    const after = Math.max(0, Number(r.amount_after_discount || 0))
    const sub = Math.max(0, Number(r.subtotal_amount || 0))
    const goodsTotal = Math.round((after > 0 ? after : sub) + Math.max(0, Number(r.shipping_fee_amount || 0)))
    const hasDeposit = Number(r.required_amount || 0) > 0
    const weight = r.shipping_weight_grams && r.shipping_weight_grams > 0 ? r.shipping_weight_grams : DEFAULT_WEIGHT_PER_ITEM_GRAMS
    const addr = splitAddressSimple(r.shipping_address || '')
    aoa.push([
      idx + 1,
      DEFAULT_SERVICE_NAME,
      '',
      r.reference_code,
      r.product_name || 'Quần áo thời trang',
      weight,
      Math.max(1, Number(r.quantity || 1)),
      goodsTotal,
      hasDeposit ? NOTE_HAS_DEPOSIT : NOTE_NO_DEPOSIT,
      r.recipient_label || '',
      formatEmsPhone(r.customer_phone),
      addr.province,
      addr.district,
      '',
      addr.street,
      cod,
    ])
  })
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  XLSX.utils.book_append_sheet(wb, ws, 'EMS')
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
  return { buffer, filename: `file_gui_ems_${input.dispatchDate || vnTodayIso()}.xlsx` }
}

export function exportPurchaseOrdersExcelBuffer(orders: PurchaseAdminOrder[]): Buffer {
  const headers = [
    'Mã đơn',
    'Kênh',
    'Khách hàng',
    'SĐT',
    'Địa chỉ',
    'Sản phẩm',
    'Ghi chú đơn',
    'Màu',
    'Size',
    'SL',
    'Mã SP',
    'Link nguồn',
    'Shop TQ',
    'Mã đơn TQ',
    'Mã VC TQ',
    'Trạng thái mua',
    'Đã đặt',
    'Đã về kho',
    'KL (g)',
    'Tổng tiền',
    'Đã cọc',
    'Cần thu COD',
    'Mã EMS',
    'Tag',
    'Ngày tạo',
  ]
  const aoa: (string | number)[][] = [headers]
  for (const o of orders) {
    const items = o.items.length > 0 ? o.items : [null]
    for (const it of items) {
      aoa.push([
        o.order_code,
        o.order_channel || 'web',
        o.customer_name,
        o.customer_phone,
        o.customer_address,
        it?.product_name || '',
        o.purchase_note || o.customer_note || '',
        it?.selected_color_name || it?.selected_color || '',
        it?.selected_size || '',
        it?.quantity ?? 0,
        it?.product_sku || '',
        it?.product_url || '',
        it?.shop_name_chinese || '',
        it?.tq_order_no || '',
        it?.tq_tracking_no || '',
        it?.purchase_status || '',
        it?.purchased_at ? 'Đã đặt' : 'Chưa đặt',
        it?.received_at ? 'Đã về' : '',
        o.shipping_weight_grams || o.auto_weight_grams || 500,
        Math.round(o.total_amount),
        Math.round(o.deposit_paid),
        Math.round(o.remaining_amount),
        o.ems_tracking_code || o.tracking_number || '',
        (o.admin_tags || []).join(', '),
        o.created_at,
      ])
    }
  }
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  XLSX.utils.book_append_sheet(wb, ws, 'Don dat va gui')
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}
