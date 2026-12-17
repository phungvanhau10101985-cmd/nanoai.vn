/**
 * Autofill sheet «Hàng Đặt Mới» chạy ĐỘC LẬP phía NanoAI (nanoai.vn),
 * cùng nguyên lý và cùng file với `188-com-vn/backend/app/services/google_sheets_hang_dat_moi_autofill.py`:
 *
 * Khi cột Q (Mã đặt) khớp dạng SKU có dấu `/`:
 *   - SKU shop SaaS NanoAI (2 chữ + 4 số: `Cp4928/`, `Qa0001/XL/2`): NanoAI xử lý trọn vẹn
 *     (ghi đè khi Q đổi; xóa S/T/U/W/AB nếu Q đổi sang mã không tồn tại).
 *   - SKU 1 chữ + 4 số (`A3239/`, `C0156/XL/2`): chỉ điền bổ sung vào các ô trống/lỗi
 *     nếu có trong kho NanoAI; KHÔNG bao giờ ghi đè hay xóa dữ liệu do 188.com.vn đã điền.
 *
 * Cột ghi ra (giống hệt 188.com.vn):
 *   S  = Tên sản phẩm (`messaging_partner_inventory.name`)
 *   T  = Mã đơn hàng gần nhất (`messaging_partner_orders.payment_reference`, bỏ đơn hủy)
 *        CHỈ khi SĐT khách của đơn khớp SĐT ở cột M cùng hàng; không khớp/M trống → không điền T.
 *   U  = Giá (`price_amount` hoặc trích từ `price_hint`)
 *   W  = Link TQ (`product_url` hoặc `catalog_json.link_default`)
 *   AB = Tên shop TQ (`source_shop_name_chinese` hoặc `source_shop_name`)
 *
 * Worker nền poll cột Q (mặc định 2s); chỉ đọc/ghi hàng khi Q đổi hoặc lần đầu backfill.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { google, type sheets_v4 } from 'googleapis'

import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery } from '@/lib/db/pg-query'
import { escapeSheetNameForRange } from '@/lib/messaging/partner-order-google-sheets-sync'
import { displayShopOrderCode } from '@/lib/messaging/shop-payment-reference'
import { parseVndFromPriceHint } from '@/lib/partner-website/shop/cart-line-utils'

const SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets']
const SERVICE_TTL_MS = 600_000

// SKU shop NanoAI (2 chữ + 4 số: Cp4928/, Qa0001/XL/2) và SKU 188 (1 chữ + 4 số: A3239/).
// Bắt buộc có dấu `/` sau mã gốc.
const ORDER_SKU_RE = /^([A-Za-z]{1,2}[0-9]{4})\/.*$/
const NANOAI_TWO_LETTER_SKU_RE = /^[A-Z]{2}[0-9]{4}$/

export const HANG_DAT_MOI_DEFAULT_SPREADSHEET_ID = '1oO9uvoKKrD1jzvfCg9ZxxnoJT843lJ0oZM75077nQOI'
export const HANG_DAT_MOI_DEFAULT_SHEET_GID = 303565523

export const HANG_DAT_MOI_COL_M = 'M' // Số điện thoại khách
export const HANG_DAT_MOI_COL_Q = 'Q' // Mã đặt
export const HANG_DAT_MOI_COL_S = 'S' // Tên sản phẩm
export const HANG_DAT_MOI_COL_T = 'T' // Mã đơn hàng gần nhất
export const HANG_DAT_MOI_COL_U = 'U' // GIÁ
export const HANG_DAT_MOI_COL_W = 'W' // Link TQ
export const HANG_DAT_MOI_COL_AB = 'AB' // TÊN TQ

const BLANK_ERROR_CELLS = new Set([
  '#N/A',
  '#NA',
  '#REF!',
  '#VALUE!',
  '#NULL!',
  '#DIV/0!',
  '#NAME?',
  'N/A',
])

const DISABLED_FLAGS = new Set(['0', 'false', 'no', 'off', 'disabled', ''])

export type HangDatMoiSkuLookupItem = {
  sku: string
  partner_id: string
  name: string
  /** Mã đơn gần nhất (không hủy) theo SĐT khách đã chuẩn hóa (`normalizeHangDatMoiPhone`). */
  order_codes_by_phone: Record<string, string>
  price: string
  link_tq: string
  shop_name_tq: string
}

type InventoryLookupRow = {
  id: string
  partner_id: string
  sku: string | null
  name: string | null
  price_amount: number | string | null
  price_hint: string | null
  product_url: string | null
  source_shop_name_chinese: string | null
  source_shop_name: string | null
  catalog_link_default: string | null
  catalog_product_url: string | null
  catalog_shop_name_chinese: string | null
  catalog_shop_name: string | null
}

type LatestOrderRow = {
  sku_upper: string
  phone_norm: string | null
  payment_reference: string | null
}

// Trạng thái giữ giữa các vòng poll (giống `_last_q_by_row`, `_cached_service`, `_cached_title` bên 188)
// Khóa theo hàng = Q + SĐT cột M (chuẩn hóa) → nhập/sửa SĐT sau khi đã có Q vẫn kích hoạt điền T.
let lastQByRow = new Map<number, string>()
let cachedService: sheets_v4.Sheets | null = null
let cachedServiceAt = 0
let cachedTitle: string | null = null
let headersEnsured = false
let runInFlight = false

export function resetHangDatMoiCacheForError(): void {
  cachedService = null
  cachedServiceAt = 0
  cachedTitle = null
}

export function isHangDatMoiAutofillEnabled(): boolean {
  const raw = (process.env.GOOGLE_SHEETS_HANG_DAT_MOI_AUTOFILL_ENABLED ?? 'false').trim().toLowerCase()
  return !DISABLED_FLAGS.has(raw)
}

export function getHangDatMoiPollMs(): number {
  const sec = Number((process.env.GOOGLE_SHEETS_HANG_DAT_MOI_POLL_SECONDS ?? '2').trim())
  const clamped = Number.isFinite(sec) ? Math.max(1, sec) : 2
  return Math.round(clamped * 1000)
}

function getTargetConfig(): {
  spreadsheetId: string
  sheetGid: number
  headerRows: number
} {
  const spreadsheetId =
    (process.env.GOOGLE_SHEETS_HANG_DAT_MOI_SPREADSHEET_ID ?? '').trim() ||
    HANG_DAT_MOI_DEFAULT_SPREADSHEET_ID
  const gidRaw = Number(
    (process.env.GOOGLE_SHEETS_HANG_DAT_MOI_SHEET_GID ?? '').trim() || HANG_DAT_MOI_DEFAULT_SHEET_GID
  )
  const sheetGid =
    Number.isFinite(gidRaw) && gidRaw > 0 ? Math.trunc(gidRaw) : HANG_DAT_MOI_DEFAULT_SHEET_GID
  const headerRaw = Number((process.env.GOOGLE_SHEETS_HANG_DAT_MOI_HEADER_ROWS ?? '1').trim())
  const headerRows = Number.isFinite(headerRaw) && headerRaw >= 0 ? Math.trunc(headerRaw) : 1
  return { spreadsheetId, sheetGid, headerRows }
}

/**
 * Trả mã gốc (UPPERCASE, vd `CP4928`, `A3239`) nếu ô cột Q khớp dạng cho phép; ngược lại `null`.
 */
export function parseHangDatMoiOrderSkuBase(raw: string | null | undefined): string | null {
  const s = String(raw ?? '').trim()
  if (!s) return null
  const m = ORDER_SKU_RE.exec(s)
  if (!m?.[1]) return null
  return m[1].toUpperCase()
}

/**
 * Chuẩn hóa SĐT để so khớp cột M với `customer_phone` của đơn:
 * chỉ giữ chữ số, bỏ tiền tố 84 (nếu là số quốc tế) và các số 0 đầu.
 * Vd: `0913 284 582`, `+84913284582`, `913284582` → `913284582`.
 * Phải giữ khớp với biểu thức SQL `PHONE_NORM_SQL`.
 */
export function normalizeHangDatMoiPhone(raw: string | null | undefined): string {
  let d = String(raw ?? '').replace(/[^0-9]/g, '')
  const intl = /^84([0-9]{9,10})$/.exec(d)
  if (intl?.[1]) d = intl[1]
  return d.replace(/^0+/, '')
}

function phoneNormSql(col: string): string {
  return `ltrim(regexp_replace(regexp_replace(coalesce(${col}, ''), '[^0-9]', '', 'g'), '^84([0-9]{9,10})$', '\\1'), '0')`
}

export function isNanoaiOwnedSkuBase(baseSku: string): boolean {
  return NANOAI_TWO_LETTER_SKU_RE.test(baseSku.trim().toUpperCase())
}

export function formatHangDatMoiPriceCell(
  priceAmount: number | string | null | undefined,
  priceHint?: string | null
): string {
  if (priceAmount != null && String(priceAmount).trim() !== '') {
    const n = Number(priceAmount)
    if (Number.isFinite(n) && n > 0) {
      if (Math.abs(n - Math.trunc(n)) < 1e-9) return String(Math.trunc(n))
      return String(n)
    }
  }
  const hint = String(priceHint ?? '').trim()
  if (!hint) return ''
  const parsed = parseVndFromPriceHint(hint)
  if (parsed > 0) return String(Math.trunc(parsed))
  return hint
}

export function isBlankOrErrorCell(val: string | null | undefined): boolean {
  const s = String(val ?? '').trim()
  if (!s) return true
  return BLANK_ERROR_CELLS.has(s.toUpperCase())
}

function cellsEqual(a: string, b: string): boolean {
  return a.trim() === b.trim()
}

function normalizeLookupCodes(baseSkus: string[]): string[] {
  const seen = new Set<string>()
  for (const raw of baseSkus) {
    const t = String(raw ?? '').trim().toUpperCase()
    if (!t) continue
    if (/^[A-Z]{1,2}[0-9]{4}$/.test(t)) {
      seen.add(t)
    }
  }
  return [...seen].sort()
}

/**
 * Tra cứu hàng loạt mã SKU trong kho NanoAI (`messaging_partner_inventory`)
 * và mã đơn gần nhất không bị hủy (`messaging_partner_orders` / `messaging_partner_order_lines`).
 */
export async function lookupHangDatMoiSkusInNanoai(
  baseSkus: string[],
  phones: string[] = []
): Promise<Record<string, HangDatMoiSkuLookupItem>> {
  const codes = normalizeLookupCodes(baseSkus)
  const phoneNorms = [...new Set(phones.map((p) => normalizeHangDatMoiPhone(p)).filter(Boolean))]
  if (!codes.length || !isPgConfigured()) return {}

  const invRows = await pgQuery<InventoryLookupRow>(
    `SELECT DISTINCT ON (upper(trim(inv.sku)))
            inv.id::text AS id,
            inv.partner_id::text AS partner_id,
            inv.sku,
            inv.name,
            inv.price_amount,
            inv.price_hint,
            inv.product_url,
            inv.source_shop_name_chinese,
            inv.source_shop_name,
            inv.catalog_json->>'link_default' AS catalog_link_default,
            inv.catalog_json->>'product_url' AS catalog_product_url,
            inv.catalog_json->>'shop_name_chinese' AS catalog_shop_name_chinese,
            inv.catalog_json->>'shop_name' AS catalog_shop_name
     FROM public.messaging_partner_inventory inv
     WHERE inv.sku IS NOT NULL
       AND upper(trim(inv.sku)) = ANY($1::text[])
     ORDER BY upper(trim(inv.sku)),
              inv.is_active DESC,
              inv.updated_at DESC NULLS LAST,
              inv.created_at DESC NULLS LAST,
              inv.id DESC`,
    [codes]
  )

  if (!invRows.length) return {}

  const matchedCodes = invRows
    .map((r) => String(r.sku ?? '').trim().toUpperCase())
    .filter(Boolean)

  // sku → (sđt chuẩn hóa → mã đơn gần nhất)
  const orderMap = new Map<string, Record<string, string>>()
  if (matchedCodes.length > 0 && phoneNorms.length > 0) {
    try {
      const orderRows = await pgQuery<LatestOrderRow>(
        `SELECT DISTINCT ON (sku_upper, phone_norm)
                sku_upper,
                phone_norm,
                payment_reference
         FROM (
           SELECT upper(trim(inv.sku)) AS sku_upper,
                  ${phoneNormSql('o.customer_phone')} AS phone_norm,
                  o.payment_reference,
                  o.created_at,
                  o.id
           FROM public.messaging_partner_inventory inv
           JOIN public.messaging_partner_order_lines ol
             ON ol.product_inventory_id = inv.id
           JOIN public.messaging_partner_orders o
             ON o.id = ol.order_id
           WHERE inv.sku IS NOT NULL
             AND upper(trim(inv.sku)) = ANY($1::text[])
             AND o.status <> 'cancelled'
             AND o.shipping_status <> 'cancelled'

           UNION ALL

           SELECT upper(trim(inv.sku)) AS sku_upper,
                  ${phoneNormSql('o.customer_phone')} AS phone_norm,
                  o.payment_reference,
                  o.created_at,
                  o.id
           FROM public.messaging_partner_inventory inv
           JOIN public.messaging_partner_orders o
             ON o.product_inventory_id = inv.id
           WHERE inv.sku IS NOT NULL
             AND upper(trim(inv.sku)) = ANY($1::text[])
             AND o.status <> 'cancelled'
             AND o.shipping_status <> 'cancelled'
         ) sub
         WHERE phone_norm = ANY($2::text[])
         ORDER BY sku_upper, phone_norm, created_at DESC NULLS LAST, id DESC`,
        [matchedCodes, phoneNorms]
      )
      for (const row of orderRows) {
        const key = String(row.sku_upper ?? '').trim().toUpperCase()
        const phone = String(row.phone_norm ?? '').trim()
        if (!key || !phone) continue
        const code = displayShopOrderCode(String(row.payment_reference ?? ''))
        if (!code) continue
        const byPhone = orderMap.get(key) ?? {}
        byPhone[phone] = code
        orderMap.set(key, byPhone)
      }
    } catch (e) {
      console.warn('[HANG_DAT_MOI_NANOAI] lookup latest order codes failed:', e)
    }
  }

  const out: Record<string, HangDatMoiSkuLookupItem> = {}
  for (const row of invRows) {
    const skuRaw = String(row.sku ?? '').trim()
    const key = skuRaw.toUpperCase()
    if (!key) continue
    const linkTq = String(
      row.product_url || row.catalog_link_default || row.catalog_product_url || ''
    ).trim()
    const shopTq = String(
      row.source_shop_name_chinese ||
        row.source_shop_name ||
        row.catalog_shop_name_chinese ||
        row.catalog_shop_name ||
        ''
    ).trim()
    out[key] = {
      sku: skuRaw,
      partner_id: String(row.partner_id ?? '').trim(),
      name: String(row.name ?? '').trim(),
      order_codes_by_phone: orderMap.get(key) ?? {},
      price: formatHangDatMoiPriceCell(row.price_amount, row.price_hint),
      link_tq: linkTq,
      shop_name_tq: shopTq,
    }
  }

  return out
}

function readCredentialsRaw(): string {
  const inline = (
    process.env.GOOGLE_SHEETS_HANG_DAT_MOI_SERVICE_ACCOUNT_JSON ??
    process.env.GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON ??
    ''
  ).trim()
  if (inline) return inline

  // Cùng thứ tự fallback file JSON như 188-com-vn/backend/app/services/google_sheets_client.py
  const pathCandidates = [
    process.env.GOOGLE_SHEETS_HANG_DAT_MOI_CREDENTIALS_PATH,
    process.env.GOOGLE_SHEETS_CREDENTIALS_PATH,
    process.env.GOOGLE_SHEETS_SKU_CREDENTIALS_PATH,
    'runtime/image_localization/gcp-vision-service-account.json',
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    process.env.IMAGE_LOCALIZATION_GCP_KEY_FILE,
  ]
  for (const candidate of pathCandidates) {
    const p = (candidate ?? '').trim()
    if (!p) continue
    const abs = resolve(process.cwd(), p)
    if (existsSync(abs)) {
      try {
        return readFileSync(abs, 'utf8').trim()
      } catch {
        continue
      }
    }
  }
  return ''
}

function getSheetsServiceCached(): sheets_v4.Sheets | null {
  const now = Date.now()
  if (cachedService && now - cachedServiceAt < SERVICE_TTL_MS) {
    return cachedService
  }
  const rawJson = readCredentialsRaw()
  if (!rawJson) return null
  try {
    const credentials = JSON.parse(rawJson) as Record<string, unknown>
    if (!credentials.client_email || !credentials.private_key) return null
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: SHEETS_SCOPES,
    })
    cachedService = google.sheets({ version: 'v4', auth })
    cachedServiceAt = now
    return cachedService
  } catch {
    return null
  }
}

async function resolveSheetTitleCached(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  gid: number
): Promise<string> {
  if (cachedTitle) return cachedTitle
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties(sheetId,title)',
  })
  const list = meta.data.sheets ?? []
  const hit = list.find((s) => Number(s.properties?.sheetId) === gid)
  const title = hit?.properties?.title?.trim()
  if (!title) {
    throw new Error(`Không tìm thấy tab có gid=${gid} trong spreadsheet ${spreadsheetId}`)
  }
  cachedTitle = title
  return title
}

async function ensureHeadersOnce(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tEsc: string,
  headerRows: number
): Promise<void> {
  if (headersEnsured || headerRows < 1) return
  const wanted: Array<[string, string]> = [
    [HANG_DAT_MOI_COL_S, 'Tên sản phẩm'],
    [HANG_DAT_MOI_COL_T, 'Đơn hàng gần nhất'],
  ]
  try {
    const cur = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: wanted.map(([col]) => `${tEsc}!${col}1`),
      majorDimension: 'ROWS',
    })
    const vrs = cur.data.valueRanges ?? []
    const data: Array<{ range: string; values: string[][] }> = []
    wanted.forEach(([col, label], idx) => {
      const vals = vrs[idx]?.values ?? []
      const have = String(vals[0]?.[0] ?? '').trim()
      if (have !== label) {
        data.push({ range: `${tEsc}!${col}1`, values: [[label]] })
      }
    })
    if (data.length > 0) {
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: { valueInputOption: 'USER_ENTERED', data },
      })
    }
    headersEnsured = true
  } catch (e) {
    console.warn('[HANG_DAT_MOI_NANOAI] Không cập nhật được header cột S/T:', e)
  }
}

/** Đọc cột Q (mã đặt) và cột M (SĐT) của toàn tab. */
async function readQAndMColumns(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tEsc: string,
  startRow: number
): Promise<{ qMap: Map<number, string>; mMap: Map<number, string> }> {
  const resp = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: [
      `${tEsc}!${HANG_DAT_MOI_COL_Q}${startRow}:${HANG_DAT_MOI_COL_Q}`,
      `${tEsc}!${HANG_DAT_MOI_COL_M}${startRow}:${HANG_DAT_MOI_COL_M}`,
    ],
    majorDimension: 'ROWS',
  })
  const toMap = (values: unknown[][] | null | undefined): Map<number, string> => {
    const out = new Map<number, string>()
    const rows = values ?? []
    for (let i = 0; i < rows.length; i++) {
      out.set(startRow + i, String(rows[i]?.[0] ?? '').trim())
    }
    return out
  }
  const vrs = resp.data.valueRanges ?? []
  return { qMap: toMap(vrs[0]?.values), mMap: toMap(vrs[1]?.values) }
}

/** Khóa phát hiện thay đổi theo hàng: Q + SĐT M (chuẩn hóa). */
function rowChangeKey(q: string, m: string): string {
  if (!q && !m) return ''
  return `${q}\u0001${normalizeHangDatMoiPhone(m)}`
}

// Độ rộng range M:AB (M=0 … AB=15)
const ROW_WIDTH_M_TO_AB = 16

async function readRowsMToAB(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tEsc: string,
  rowNums: number[]
): Promise<Map<number, string[]>> {
  const out = new Map<number, string[]>()
  if (!rowNums.length) return out

  const sorted = [...new Set(rowNums)].sort((a, b) => a - b)
  const ranges: string[] = []
  let segStart = sorted[0]
  let prev = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    const r = sorted[i]
    if (r === prev + 1) {
      prev = r
      continue
    }
    ranges.push(`${tEsc}!${HANG_DAT_MOI_COL_M}${segStart}:${HANG_DAT_MOI_COL_AB}${prev}`)
    segStart = prev = r
  }
  ranges.push(`${tEsc}!${HANG_DAT_MOI_COL_M}${segStart}:${HANG_DAT_MOI_COL_AB}${prev}`)

  const resp = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges,
    majorDimension: 'ROWS',
  })
  for (const vr of resp.data.valueRanges ?? []) {
    const rng = String(vr.range ?? '')
    const m = /![A-Z]+(\d+):/.exec(rng)
    if (!m?.[1]) continue
    const start = parseInt(m[1], 10)
    const rows = vr.values ?? []
    for (let i = 0; i < rows.length; i++) {
      const cells = (rows[i] ?? []).map((c) => (c != null ? String(c) : ''))
      while (cells.length < ROW_WIDTH_M_TO_AB) cells.push('')
      out.set(start + i, cells)
    }
  }
  return out
}

export type ApplyRowUpdateStats = {
  matched: number
  skipped_format: number
  filled: number
  cleared: number
  unchanged: number
  not_found: number
}

export function applyHangDatMoiRowUpdate(input: {
  tEsc: string
  rnum: number
  qRaw: string
  /** SĐT cột M cùng hàng — điều kiện thứ 2 để điền mã đơn cột T. */
  phoneRaw?: string
  curS: string
  curT: string
  curU: string
  curW: string
  curAB: string
  firstPass: boolean
  lookupMap: Record<string, HangDatMoiSkuLookupItem>
  updates: Array<{ range: string; values: string[][] }>
  stats: ApplyRowUpdateStats
}): void {
  const base = parseHangDatMoiOrderSkuBase(input.qRaw)
  if (!base) {
    input.stats.skipped_format += 1
    return
  }
  input.stats.matched += 1

  const ownedByNanoai = isNanoaiOwnedSkuBase(base)
  const item = input.lookupMap[base]

  if (!item) {
    input.stats.not_found += 1
    // Với mã 1 chữ (thuộc 188.com.vn) hoặc lần backfill đầu: KHÔNG xóa để tránh đụng dữ liệu 188.
    if (input.firstPass || !ownedByNanoai) {
      return
    }
    const needClear = [input.curS, input.curT, input.curU, input.curW, input.curAB].some(
      (x) => !isBlankOrErrorCell(x)
    )
    if (!needClear) {
      input.stats.unchanged += 1
      return
    }
    input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_S}${input.rnum}`, values: [['']] })
    input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_T}${input.rnum}`, values: [['']] })
    input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_U}${input.rnum}`, values: [['']] })
    input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_W}${input.rnum}`, values: [['']] })
    input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_AB}${input.rnum}`, values: [['']] })
    input.stats.cleared += 1
    return
  }

  const newS = item.name
  // Điều kiện 2: chỉ điền T khi có đơn của đúng SĐT ở cột M; không khớp → không đụng cột T.
  const phoneNorm = normalizeHangDatMoiPhone(input.phoneRaw)
  const newT = phoneNorm ? item.order_codes_by_phone[phoneNorm] ?? '' : ''
  const writeT = Boolean(newT)
  const newU = item.price
  const newW = item.link_tq
  const newAB = item.shop_name_tq

  // Lần đầu backfill HOẶC mã 1 chữ (nhường ưu tiên 188): chỉ điền các ô đang trống/lỗi
  const backfillOnly = input.firstPass || !ownedByNanoai
  if (backfillOnly) {
    const willS = isBlankOrErrorCell(input.curS) && Boolean(newS)
    const willT = isBlankOrErrorCell(input.curT) && Boolean(newT)
    const willU = isBlankOrErrorCell(input.curU) && Boolean(newU)
    const willW = isBlankOrErrorCell(input.curW) && Boolean(newW)
    const willAB = isBlankOrErrorCell(input.curAB) && Boolean(newAB)
    if (!(willS || willT || willU || willW || willAB)) {
      input.stats.unchanged += 1
      return
    }
    if (willS) input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_S}${input.rnum}`, values: [[newS]] })
    if (willT) input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_T}${input.rnum}`, values: [[newT]] })
    if (willU) input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_U}${input.rnum}`, values: [[newU]] })
    if (willW) input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_W}${input.rnum}`, values: [[newW]] })
    if (willAB) input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_AB}${input.rnum}`, values: [[newAB]] })
    input.stats.filled += 1
    return
  }

  // Mã 2 chữ thuộc NanoAI và cột Q/M vừa đổi → ghi đè đồng bộ S/U/W/AB (+ T nếu SĐT khớp)
  const same =
    cellsEqual(input.curS, newS) &&
    (!writeT || cellsEqual(input.curT, newT)) &&
    cellsEqual(input.curU, newU) &&
    cellsEqual(input.curW, newW) &&
    cellsEqual(input.curAB, newAB)
  if (same) {
    input.stats.unchanged += 1
    return
  }
  input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_S}${input.rnum}`, values: [[newS]] })
  if (writeT) {
    input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_T}${input.rnum}`, values: [[newT]] })
  }
  input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_U}${input.rnum}`, values: [[newU]] })
  input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_W}${input.rnum}`, values: [[newW]] })
  input.updates.push({ range: `${input.tEsc}!${HANG_DAT_MOI_COL_AB}${input.rnum}`, values: [[newAB]] })
  input.stats.filled += 1
}

export type HangDatMoiAutofillRunResult = {
  ok: boolean
  skipped?: boolean
  reason?: string
  error?: string
  spreadsheet_id?: string
  sheet_gid?: number
  sheet_title?: string
  rows_scanned?: number
  matched_sku_rows?: number
  skipped_format_rows?: number
  filled_rows?: number
  cleared_rows?: number
  unchanged_rows?: number
  not_found_rows?: number
  cells_updated?: number
  q_changed_rows?: number
  first_pass?: boolean
  idle?: boolean
}

/**
 * Một vòng poll độc lập phía NanoAI (cùng nguyên lý với `process_hang_dat_moi_autofill` bên 188):
 * - Đọc cột Q
 * - Lần đầu (hoặc `forceFullScan=true`): đọc Q:AB toàn tab, backfill ô trống/#N/A
 * - Sau đó: nếu Q không đổi → bỏ qua (idle); nếu đổi → chỉ xử lý các hàng Q mới/đổi
 */
export async function processHangDatMoiAutofillFromNanoai(options?: {
  forceFullScan?: boolean
  ignoreEnabledFlag?: boolean
}): Promise<HangDatMoiAutofillRunResult> {
  if (!options?.ignoreEnabledFlag && !isHangDatMoiAutofillEnabled()) {
    return { ok: true, skipped: true, reason: 'disabled' }
  }
  if (!isPgConfigured()) {
    return { ok: false, error: 'database_unavailable' }
  }
  if (runInFlight) {
    return { ok: true, skipped: true, reason: 'busy' }
  }

  runInFlight = true
  try {
    const { spreadsheetId, sheetGid, headerRows } = getTargetConfig()
    if (!spreadsheetId || sheetGid <= 0) {
      return { ok: false, error: 'Thiếu GOOGLE_SHEETS_HANG_DAT_MOI_SPREADSHEET_ID / SHEET_GID' }
    }
    const sheets = getSheetsServiceCached()
    if (!sheets) {
      return {
        ok: false,
        error:
          'Thiếu Google Sheets Service Account (GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON hoặc GOOGLE_SHEETS_CREDENTIALS_PATH)',
      }
    }

    const title = await resolveSheetTitleCached(sheets, spreadsheetId, sheetGid)
    const tEsc = escapeSheetNameForRange(title)
    const startRow = headerRows + 1
    await ensureHeadersOnce(sheets, spreadsheetId, tEsc, headerRows)

    const { qMap, mMap } = await readQAndMColumns(sheets, spreadsheetId, tEsc, startRow)
    const keyMap = new Map<number, string>()
    for (const rnum of new Set<number>([...qMap.keys(), ...mMap.keys()])) {
      keyMap.set(rnum, rowChangeKey(qMap.get(rnum) ?? '', mMap.get(rnum) ?? ''))
    }
    const firstPass = Boolean(options?.forceFullScan) || lastQByRow.size === 0

    let changedRows: number[] = []
    if (firstPass) {
      changedRows = [...keyMap.keys()].sort((a, b) => a - b)
    } else {
      const allRows = new Set<number>([...keyMap.keys(), ...lastQByRow.keys()])
      for (const rnum of [...allRows].sort((a, b) => a - b)) {
        if ((keyMap.get(rnum) ?? '') !== (lastQByRow.get(rnum) ?? '')) {
          changedRows.push(rnum)
        }
      }
    }

    if (!firstPass && changedRows.length === 0) {
      return {
        ok: true,
        spreadsheet_id: spreadsheetId,
        sheet_gid: sheetGid,
        sheet_title: title,
        rows_scanned: qMap.size,
        matched_sku_rows: 0,
        skipped_format_rows: 0,
        filled_rows: 0,
        cleared_rows: 0,
        unchanged_rows: 0,
        not_found_rows: 0,
        cells_updated: 0,
        q_changed_rows: 0,
        first_pass: false,
        idle: true,
      }
    }

    let rowData = new Map<number, string[]>()
    if (firstPass) {
      const resp = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${tEsc}!${HANG_DAT_MOI_COL_M}${startRow}:${HANG_DAT_MOI_COL_AB}`,
        majorDimension: 'ROWS',
      })
      const rows = resp.data.values ?? []
      for (let i = 0; i < rows.length; i++) {
        const cells = (rows[i] ?? []).map((c) => (c != null ? String(c) : ''))
        while (cells.length < ROW_WIDTH_M_TO_AB) cells.push('')
        rowData.set(startRow + i, cells)
      }
    } else {
      rowData = await readRowsMToAB(sheets, spreadsheetId, tEsc, changedRows)
    }

    // Trong range M:AB: M=0, Q=4, R=5, S=6, T=7, U=8, W=10, AB=15
    const idxM = 0
    const idxQ = 4
    const idxS = 6
    const idxT = 7
    const idxU = 8
    const idxW = 10
    const idxAB = 15

    const targetRows = firstPass ? [...rowData.keys()].sort((a, b) => a - b) : changedRows
    const basesNeeded: string[] = []
    const phonesNeeded: string[] = []
    for (const rnum of targetRows) {
      const cells = rowData.get(rnum) ?? []
      const qRaw = qMap.get(rnum) || String(cells[idxQ] ?? '').trim()
      const base = parseHangDatMoiOrderSkuBase(qRaw)
      if (base) {
        basesNeeded.push(base)
        phonesNeeded.push(mMap.get(rnum) || String(cells[idxM] ?? ''))
      }
    }

    const lookupMap = await lookupHangDatMoiSkusInNanoai(basesNeeded, phonesNeeded)
    const updates: Array<{ range: string; values: string[][] }> = []
    const stats: ApplyRowUpdateStats = {
      matched: 0,
      skipped_format: 0,
      filled: 0,
      cleared: 0,
      unchanged: 0,
      not_found: 0,
    }

    for (const rnum of targetRows) {
      const cells = rowData.get(rnum) ?? []
      const qRaw = qMap.get(rnum) || String(cells[idxQ] ?? '').trim()
      applyHangDatMoiRowUpdate({
        tEsc,
        rnum,
        qRaw,
        phoneRaw: mMap.get(rnum) || String(cells[idxM] ?? ''),
        curS: cells[idxS] ?? '',
        curT: cells[idxT] ?? '',
        curU: cells[idxU] ?? '',
        curW: cells[idxW] ?? '',
        curAB: cells[idxAB] ?? '',
        firstPass,
        lookupMap,
        updates,
        stats,
      })
    }

    if (updates.length > 0) {
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: {
          valueInputOption: 'USER_ENTERED',
          data: updates,
        },
      })
    }

    lastQByRow = new Map(keyMap)

    if (stats.filled > 0 || stats.cleared > 0) {
      console.log(
        `[HANG_DAT_MOI_NANOAI] tab=${title} filled=${stats.filled} cleared=${stats.cleared} not_found=${stats.not_found} cells=${updates.length}`
      )
    }

    return {
      ok: true,
      spreadsheet_id: spreadsheetId,
      sheet_gid: sheetGid,
      sheet_title: title,
      rows_scanned: qMap.size,
      matched_sku_rows: stats.matched,
      skipped_format_rows: stats.skipped_format,
      filled_rows: stats.filled,
      cleared_rows: stats.cleared,
      unchanged_rows: stats.unchanged,
      not_found_rows: stats.not_found,
      cells_updated: updates.length,
      q_changed_rows: firstPass ? 0 : changedRows.length,
      first_pass: firstPass,
      idle: false,
    }
  } catch (e) {
    resetHangDatMoiCacheForError()
    throw e
  } finally {
    runInFlight = false
  }
}
