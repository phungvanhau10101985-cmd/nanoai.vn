/**
 * Đồng bộ kho từ REST danh sách SP khách (GET products_list_url) + bảng map trường.
 * GET job: mã đã có → không ghi đè nội dung kho; mã mới → insert; xóa chỉ khi API khách đánh dấu xóa.
 * Cột `image_consult_context` là ngoại lệ: mã đã có vẫn được cập nhật khi payload có chữ trên ảnh.
 * Trường `source_info` (thông tin trang nguồn) cũng vậy.
 * Không nạp full dòng kho — chỉ id + remarketing_id.
 */

import { externalCatalogSyncMark } from '@/lib/messaging/partner-inventory-external-catalog-get-plan'
import { parseExternalProductSource } from '@/lib/messaging/product-source-info/external-source'
import { normalizeExternalImageConsultContext } from '@/lib/messaging/image-localization/image-consult-context'
import { readSafeOutboundBuffer, safeOutboundFetch } from '@/lib/security/safe-outbound-url'
import { validateInventoryHttpUrl } from '@/lib/messaging/inventory-http-url'
import { catalogFieldsFromExternalProduct } from '@/lib/messaging/partner-inventory-catalog-188'
import type { InventoryExcelInsert, InventoryRow } from '@/lib/messaging/partner-inventory-excel'
import {
  inventoryRemarketingMatchKey,
  validateInventoryImageUrl,
  validateInventoryProductUrl,
} from '@/lib/messaging/partner-inventory-excel'
import type { InventoryExternalSyncMapKey } from '@/lib/messaging/partner-inventory-external-sync-defaults'
import { DEFAULT_188_INVENTORY_FIELD_MAPPING } from '@/lib/messaging/partner-inventory-external-sync-defaults'
import {
  fetchSapoCatalogFeedProducts,
  isSapoFeedCatalogUrl,
} from '@/lib/messaging/partner-inventory-sapo-feed'
import { applyPartnerInventoryCatalogPatchFromPg, fetchPartnerInventoryRemarketingKeysFromPg } from '@/lib/db/messaging-partner-inventory-pg'
import { getPgPool } from '@/lib/db/pool'
import {
  fetchMessagingPartnerOwnerUserIdFromPg,
  fetchMessagingPartnersByIdsFromPg,
} from '@/lib/db/messaging-partners-pg'
import {
  fetchPartnerIdsDueForExternalCatalogSyncFromPg,
  fetchPartnerIdsDueForIncrementalCatalogCatchupFromPg,
  fetchPartnerInventoryExternalSyncSettingsFromPg,
  updatePartnerExternalCatalogInitialSyncProgressFromPg,
  updatePartnerExternalCatalogSyncMetaFromPg,
} from '@/lib/db/messaging-partner-inventory-external-sync-pg'
import { DEFAULT_WEB_LOCALE, type WebLocale } from '@/lib/i18n/config'
import { syncPartnerInventoryEmbeddings } from '@/lib/messaging/partner-inventory-embedding'
import {
  notifyPartnerExternalCatalogSyncReport,
  type ExternalCatalogSyncReportStats,
} from '@/lib/messaging/partner-inventory-external-catalog-sync-notify'
import { linkImportedInventoryToCatalogCategoriesBatch } from '@/lib/messaging/partner-inventory-import-categories'
import { syncPartnerInventoryTextEmbeddings } from '@/lib/messaging/partner-inventory-text-embedding'
import { applyPartnerInventoryExternalCatalogGetBatch } from '@/lib/messaging/partner-inventory-upsert-batch'

/**
 * Snapshot GET kho khách: khóa là remarketing_id (sau trim).
 * - Mã đã có trong kho → không tạo dòng (không cập nhật nội dung).
 * - Mã mới → insert payload hiện tại.
 * - Mã có trong kho mà không còn trong feed → removeFromInventory cho tất cả dòng mang mã đó.
 * Dòng kho không có remarketing_id không bị xóa bởi snapshot; sản phẩm feed không map được mã không vào snapshot.
 */
export function buildExternalCatalogRemarketingSnapshotRows(
  incomingRows: InventoryExcelInsert[],
  existingRows: InventoryRow[]
): InventoryExcelInsert[] {
  const byRemarketing = new Map<string, InventoryRow[]>()
  for (const row of existingRows) {
    const k = inventoryRemarketingMatchKey(row.remarketing_id)
    if (!k) continue
    const arr = byRemarketing.get(k) ?? []
    arr.push(row)
    byRemarketing.set(k, arr)
  }

  const seenIncoming = new Map<string, InventoryExcelInsert>()
  for (const row of incomingRows) {
    const k = inventoryRemarketingMatchKey(row.remarketing_id)
    if (!k) continue
    if (!seenIncoming.has(k)) seenIncoming.set(k, row)
  }
  const incomingKeys = new Set(seenIncoming.keys())

  const out: InventoryExcelInsert[] = []
  for (const row of seenIncoming.values()) {
    const k = inventoryRemarketingMatchKey(row.remarketing_id)!
    if (byRemarketing.has(k)) continue
    out.push({ ...row, removeFromInventory: false })
  }

  for (const [k, list] of byRemarketing) {
    if (!incomingKeys.has(k)) {
      const sample = list[0]
      out.push({
        sort_order: sample.sort_order,
        name: sample.name,
        sku: sample.sku,
        description: sample.description ?? '',
        stock_note: sample.stock_note ?? '',
        stock_qty: Math.max(0, Number(sample.stock_qty ?? 0)),
        price_hint: sample.price_hint ?? '',
        image_url: sample.image_url ?? '',
        product_url: sample.product_url ?? '',
        product_video_url: sample.product_video_url ?? '',
        consult_note: sample.consult_note ?? '',
        remarketing_id: k,
        is_active: sample.is_active,
        removeFromInventory: true,
      })
    }
  }

  return out
}
function countDistinctRemarketingIds(rows: InventoryExcelInsert[]): number {
  const s = new Set<string>()
  for (const r of rows) {
    const k = inventoryRemarketingMatchKey(r.remarketing_id)
    if (k) s.add(k)
  }
  return s.size
}

const FETCH_TIMEOUT_MS = Math.max(
  10_000,
  Math.min(120_000, parseInt(process.env.EXTERNAL_CATALOG_FETCH_TIMEOUT_MS || '45000', 10) || 45_000)
)
/** 188 giới hạn cứng 1000 SP/trang — mặc định dùng luôn mức tối đa để giảm số trang cần gọi. */
const PAGE_LIMIT = Math.min(
  1000,
  Math.max(50, parseInt(process.env.EXTERNAL_CATALOG_PAGE_LIMIT || '1000', 10) || 1000)
)
const MAX_PRODUCTS = Math.min(
  200_000,
  Math.max(1_000, parseInt(process.env.EXTERNAL_CATALOG_MAX_PRODUCTS || '50000', 10) || 50_000)
)
/** Số trang gọi song song — giúp job ~100 trang (100k SP) chạy trong vài phút thay vì tuần tự ~50 phút. */
const FETCH_CONCURRENCY = Math.max(
  1,
  Math.min(8, parseInt(process.env.EXTERNAL_CATALOG_FETCH_CONCURRENCY || '4', 10) || 4)
)
/** API incremental của 188 quy định `limit=500`. */
const INCREMENTAL_PAGE_LIMIT = 500
/** Một lượt đêm: đủ trang để kéo hết SP mới (500/trang). Checkpoint nếu hết giờ route. */
const INITIAL_SYNC_PAGES_PER_RUN = Math.max(
  1,
  Math.min(200, parseInt(process.env.EXTERNAL_CATALOG_INITIAL_SYNC_PAGES_PER_RUN || '80', 10) || 80)
)
/**
 * Ngưỡng an toàn cho toàn bộ vòng lặp tải trang — phải nhỏ hơn `maxDuration` của route gọi hàm này
 * (hiện route cron/manual set 600s) để job tự dừng gọn (trả FETCH_TIMEOUT) thay vì bị nền tảng
 * (Vercel) cắt giữa chừng. Không cấu hình vượt quá thời lượng route cho phép.
 */
const JOB_TIMEOUT_MS = Math.max(
  60_000,
  Math.min(3_500_000, parseInt(process.env.EXTERNAL_CATALOG_JOB_TIMEOUT_MS || '540000', 10) || 540_000)
)

function cellStr(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'string') return v.trim()
  try {
    return JSON.stringify(v)
  } catch {
    return String(v)
  }
}

/** Tránh SSRF cơ bản: chỉ HTTPS, không localhost / RFC1918. */
export function assertPublicHttpsCatalogListUrl(urlStr: string): URL | null {
  let u: URL
  try {
    u = new URL(urlStr.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost')) return null
  if (/^127\./.test(host) || host === '0.0.0.0') return null
  if (/^10\./.test(host)) return null
  if (/^192\.168\./.test(host)) return null
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return null
  return u
}

function getValueByPath(obj: unknown, path: string): unknown {
  const p = path.trim()
  if (!p || obj == null) return undefined
  const parts = p.split('.').filter(Boolean)
  let cur: unknown = obj
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[part]
  }
  return cur
}

function formatStockPiece(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'string') return v.trim()
  if (Array.isArray(v) || typeof v === 'object') {
    try {
      return JSON.stringify(v)
    } catch {
      return ''
    }
  }
  return String(v)
}

function mapProductToInventoryRow(
  product: unknown,
  fieldMapping: Record<string, string>
): InventoryExcelInsert | null {
  if (!product || typeof product !== 'object' || Array.isArray(product)) return null
  const p = product as Record<string, unknown>
  const get = (key: InventoryExternalSyncMapKey): unknown => {
    const path = fieldMapping[key]?.trim()
    if (!path) return undefined
    return getValueByPath(p, path)
  }
  /** Giữ tương thích API 188 cũ (`code`, `product_id`, `available`) và contract incremental mới (`sku`, `id`, `stock`). */
  const getWithFallback = (key: InventoryExternalSyncMapKey, fallbackKeys: string[]): unknown => {
    const mapped = get(key)
    if (mapped != null && mapped !== '') return mapped
    for (const fallbackKey of fallbackKeys) {
      const value = p[fallbackKey]
      if (value != null && value !== '') return value
    }
    return mapped
  }

  const name = cellStr(getWithFallback('name', ['name']))
  if (!name) return null

  const skuRaw = cellStr(getWithFallback('sku', ['code', 'sku'])).slice(0, 120)
  const sku = skuRaw || null

  const description = cellStr(get('description')).slice(0, 4000)

  const priceRaw = getWithFallback('price', ['price'])
  let price_hint = ''
  if (typeof priceRaw === 'number' && Number.isFinite(priceRaw)) {
    price_hint = `${Math.round(priceRaw).toLocaleString('vi-VN')}đ`
  } else {
    price_hint = cellStr(priceRaw).slice(0, 500)
  }

  let stock_qty = 0
  const qtyRaw = getWithFallback('stock_qty', ['available', 'stock', 'stock_qty'])
  if (typeof qtyRaw === 'number' && Number.isFinite(qtyRaw)) {
    stock_qty = Math.max(0, Math.floor(qtyRaw))
  } else {
    stock_qty = Math.max(0, parseInt(cellStr(qtyRaw).replace(/[^\d-]/g, ''), 10) || 0)
  }

  const catalog = catalogFieldsFromExternalProduct(p)
  /** Cột `stock_note` (NanoAI) lưu JSON màu [{name,img}] — ưu tiên catalog đã parse, fallback map `colors_json`. */
  const cj = get('colors_json')
  const stock_note = (
    catalog?.colors?.length ? JSON.stringify(catalog.colors) : cj != null ? formatStockPiece(cj) : ''
  ).slice(0, 20000)

  const image_url = validateInventoryImageUrl(cellStr(get('image')))
  const product_url = validateInventoryProductUrl(cellStr(get('slug')))
  const product_video_url = validateInventoryHttpUrl(cellStr(get('video'))).slice(0, 2000)

  let consult_note = ''
  const cRaw = get('consult_note')
  if (cRaw != null && cRaw !== '') {
    if (typeof cRaw === 'object') {
      try {
        consult_note = JSON.stringify(cRaw)
      } catch {
        consult_note = cellStr(cRaw)
      }
    } else {
      consult_note = cellStr(cRaw)
    }
    consult_note = consult_note.slice(0, 2000)
  }

  const imageConsultRaw = get('image_consult_context')
  const image_consult_context =
    imageConsultRaw == null || imageConsultRaw === ''
      ? undefined
      : normalizeExternalImageConsultContext(imageConsultRaw) ?? undefined

  const remarketing_id = cellStr(getWithFallback('remarketing_id', ['product_id', 'id'])).slice(0, 500)

  let sort_order = 100
  const so = get('sort_order')
  if (typeof so === 'number' && Number.isFinite(so)) sort_order = Math.floor(so)
  else {
    const n = parseInt(cellStr(so), 10)
    if (Number.isFinite(n)) sort_order = n
  }

  let is_active = true
  const ia = get('is_active')
  if (typeof ia === 'boolean') is_active = ia
  else if (cellStr(ia).toLowerCase() === 'false' || cellStr(ia) === '0') is_active = false

  return {
    sort_order,
    name: name.slice(0, 500),
    sku,
    description,
    stock_note,
    stock_qty,
    price_hint,
    image_url,
    product_url,
    product_video_url,
    consult_note,
    image_consult_context,
    source_info: parseExternalProductSource(p.source_info) ?? undefined,
    remarketing_id,
    is_active,
    removeFromInventory: false,
    catalog,
    catalogFormat: catalog ? '188' : undefined,
  }
}

function productIsSoftDeleted(product: unknown): boolean {
  if (!product || typeof product !== 'object' || Array.isArray(product)) return false
  const value = (product as Record<string, unknown>).is_deleted
  return value === true || value === 1 || String(value ?? '').trim().toLowerCase() === 'true'
}

function productRemarketingId(product: unknown, fieldMapping: Record<string, string>): string {
  if (!product || typeof product !== 'object' || Array.isArray(product)) return ''
  const path = fieldMapping.remarketing_id?.trim()
  const mapped = path ? getValueByPath(product, path) : undefined
  if (mapped != null && mapped !== '') return cellStr(mapped).slice(0, 500)
  const raw = product as Record<string, unknown>
  return cellStr(raw.product_id ?? raw.id).slice(0, 500)
}

const INCREMENTAL_LIST_FULL_HOSTS = new Set([
  '188.com.vn',
  'www.188.com.vn',
  'vp8.vn',
  'www.vp8.vn',
])

export function incrementalCatalogEndpoint(listUrl: string): URL | null {
  const base = assertPublicHttpsCatalogListUrl(listUrl)
  if (!base) return null
  const host = base.hostname.toLowerCase()
  const cleanPath = base.pathname.replace(/\/+$/, '')
  /** Chuyển cấu hình 188 / vp8 cũ (`/list/full`) sang endpoint incremental `/api/v1/products`. */
  if (INCREMENTAL_LIST_FULL_HOSTS.has(host) && cleanPath === '/api/v1/products/list/full') {
    base.pathname = '/api/v1/products'
    base.search = ''
  }
  return base
}

function lastSuccessfulSyncOrEpoch(timestamp: string | null | undefined): string {
  const parsed = Date.parse(String(timestamp ?? ''))
  return Number.isNaN(parsed) ? '1970-01-01T00:00:00Z' : new Date(parsed).toISOString()
}

const EXTERNAL_CATALOG_MAX_JSON_BYTES = 40 * 1024 * 1024

async function fetchJson(url: URL, signal: AbortSignal): Promise<unknown> {
  const res = await safeOutboundFetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
    requireHttps: true,
    maxRedirects: 0,
    timeoutMs: 30_000,
  })
  if (res.status >= 300 && res.status < 400) {
    await res.body?.cancel().catch(() => undefined)
    throw new Error(`HTTP ${res.status}: Redirect không được phép`)
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined)
    throw new Error(`HTTP ${res.status}`)
  }
  const buf = await readSafeOutboundBuffer(res, EXTERNAL_CATALOG_MAX_JSON_BYTES)
  return JSON.parse(buf.toString('utf8')) as unknown
}

function extractProductsBatch(data: unknown): unknown[] | null {
  const root = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null
  if (!root) return null
  const batch = Array.isArray(root.products)
    ? root.products
    : Array.isArray(root.items)
      ? root.items
      : Array.isArray(root.data)
        ? root.data
        : null
  return batch
}

function extractTotal(data: unknown): number | null {
  const root = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null
  if (!root) return null
  const t = Number(root.total)
  return Number.isFinite(t) && t > 0 ? t : null
}

async function fetchOnePage(
  base: URL,
  skip: number,
  jobSignal: AbortSignal,
  extraParams?: Record<string, string>
): Promise<unknown> {
  const u = new URL(base.toString())
  u.searchParams.set('skip', String(skip))
  u.searchParams.set('limit', String(PAGE_LIMIT))
  if (!u.searchParams.has('is_active')) u.searchParams.set('is_active', 'true')
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) u.searchParams.set(k, v)
  }

  const pageAc = new AbortController()
  const pageTo = setTimeout(() => pageAc.abort(), FETCH_TIMEOUT_MS)
  const onJobAbort = () => pageAc.abort()
  jobSignal.addEventListener('abort', onJobAbort)
  try {
    return await fetchJson(u, pageAc.signal)
  } finally {
    clearTimeout(pageTo)
    jobSignal.removeEventListener('abort', onJobAbort)
  }
}

/**
 * Tải danh sách SP từ URL (định dạng kiểu 188: `products` + `total`, tham số skip/limit, tối đa
 * 1000 SP/trang). Trang đầu gọi riêng để biết `total`, các trang còn lại gọi song song theo lô
 * (`FETCH_CONCURRENCY`) để rút ngắn tổng thời gian job (~100 trang cho 100k SP).
 */
export async function fetchExternalCatalogProducts(
  listUrl: string
): Promise<
  | { ok: true; products: unknown[] }
  | {
      ok: false
      code: 'INVALID_LIST_URL' | 'NOT_JSON_OBJECT' | 'NO_PRODUCTS_ARRAY' | 'FETCH_TIMEOUT' | 'FETCH_FAILED'
      detail?: string
    }
> {
  const base = assertPublicHttpsCatalogListUrl(listUrl)
  if (!base) {
    return { ok: false, code: 'INVALID_LIST_URL' as const }
  }

  const ac = new AbortController()
  const to = setTimeout(() => ac.abort(), JOB_TIMEOUT_MS)

  try {
    // Trang đầu: đọc total + batch đầu tiên.
    const firstData = await fetchOnePage(base, 0, ac.signal)
    const firstBatch = extractProductsBatch(firstData)
    if (!firstBatch) return { ok: false, code: 'NO_PRODUCTS_ARRAY' as const }

    const products: unknown[] = [...firstBatch]
    const total = extractTotal(firstData) ?? (firstBatch.length < PAGE_LIMIT ? firstBatch.length : Number.POSITIVE_INFINITY)

    if (firstBatch.length > 0 && total > PAGE_LIMIT) {
      // Danh sách các skip còn lại cần tải, giới hạn theo MAX_PRODUCTS.
      const remainingSkips: number[] = []
      for (let skip = PAGE_LIMIT; skip < total && skip < MAX_PRODUCTS; skip += PAGE_LIMIT) {
        remainingSkips.push(skip)
      }

      let cursor = 0
      let stopEarly = false
      const results: unknown[][] = new Array(remainingSkips.length)
      const workers = Array.from({ length: Math.min(FETCH_CONCURRENCY, remainingSkips.length) }, async () => {
        while (!stopEarly) {
          const idx = cursor
          cursor += 1
          if (idx >= remainingSkips.length) return
          const data = await fetchOnePage(base, remainingSkips[idx], ac.signal)
          const batch = extractProductsBatch(data)
          if (!batch) {
            stopEarly = true
            throw new Error('NO_PRODUCTS_ARRAY')
          }
          results[idx] = batch
          if (batch.length === 0) stopEarly = true
        }
      })
      await Promise.all(workers)

      for (const batch of results) {
        if (!batch) continue
        for (const row of batch) {
          products.push(row)
          if (products.length >= MAX_PRODUCTS) break
        }
        if (products.length >= MAX_PRODUCTS) break
      }
    }

    return { ok: true, products: products.slice(0, MAX_PRODUCTS) }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === 'NO_PRODUCTS_ARRAY') return { ok: false, code: 'NO_PRODUCTS_ARRAY' as const }
    if (msg.includes('abort')) return { ok: false, code: 'FETCH_TIMEOUT' as const }
    return { ok: false, code: 'FETCH_FAILED' as const, detail: msg.slice(0, 500) }
  } finally {
    clearTimeout(to)
  }
}

/**
 * Tải danh sách SP mới/thay đổi từ web khách bằng filter incremental do khách xác nhận hỗ trợ
 * theo hợp đồng 188: `updated_since`, `page`, `limit`, `data`, `pagination.total_pages`.
 */
export async function fetchExternalCatalogIncrementalProducts(
  listUrl: string,
  updatedSince: string,
  options?: { startPage?: number; maxPages?: number }
): Promise<
  | { ok: true; products: unknown[]; totalPages: number; nextPage: number; completed: boolean }
  | {
      ok: false
      code: 'INVALID_LIST_URL' | 'NOT_JSON_OBJECT' | 'NO_PRODUCTS_ARRAY' | 'FETCH_TIMEOUT' | 'FETCH_FAILED'
      detail?: string
    }
> {
  const base = incrementalCatalogEndpoint(listUrl)
  if (!base) return { ok: false, code: 'INVALID_LIST_URL' as const }

  const ac = new AbortController()
  const to = setTimeout(() => ac.abort(), JOB_TIMEOUT_MS)

  try {
    const products: unknown[] = []
    let page = Math.max(1, Math.floor(options?.startPage ?? 1) || 1)
    const maxPages = Math.max(1, Math.floor(options?.maxPages ?? Number.MAX_SAFE_INTEGER) || 1)
    let pagesFetched = 0
    let totalPages = Number.POSITIVE_INFINITY
    while (page <= totalPages && pagesFetched < maxPages && products.length < MAX_PRODUCTS) {
      const u = new URL(base)
      u.searchParams.delete('is_active')
      u.searchParams.set('updated_since', updatedSince)
      u.searchParams.set('page', String(page))
      u.searchParams.set('limit', String(INCREMENTAL_PAGE_LIMIT))
      const pageAc = new AbortController()
      const pageTo = setTimeout(() => pageAc.abort(), FETCH_TIMEOUT_MS)
      const onJobAbort = () => pageAc.abort()
      ac.signal.addEventListener('abort', onJobAbort)
      let data: unknown
      try {
        data = await fetchJson(u, pageAc.signal)
      } finally {
        clearTimeout(pageTo)
        ac.signal.removeEventListener('abort', onJobAbort)
      }
      const root = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null
      const batch = root && Array.isArray(root.data) ? root.data : null
      if (!batch) return { ok: false, code: 'NO_PRODUCTS_ARRAY' as const }
      if (root?.success === false) {
        return { ok: false, code: 'FETCH_FAILED' as const, detail: 'Incremental API returned success=false.' }
      }
      const pagination = root?.pagination
      if (!pagination || typeof pagination !== 'object') {
        return {
          ok: false,
          code: 'FETCH_FAILED' as const,
          detail: 'Incremental API response must include pagination.total_pages.',
        }
      }
      const pages = Number((pagination as Record<string, unknown>).total_pages)
      if (Number.isInteger(pages) && pages >= 0) totalPages = pages
      else {
        return {
          ok: false,
          code: 'FETCH_FAILED' as const,
          detail: 'Incremental API pagination.total_pages must be a non-negative integer.',
        }
      }
      for (const row of batch) {
        products.push(row)
        if (products.length >= MAX_PRODUCTS) break
      }
      page += 1
      pagesFetched += 1
    }
    return {
      ok: true,
      products,
      totalPages: Number.isFinite(totalPages) ? totalPages : 0,
      nextPage: page,
      completed: Number.isFinite(totalPages) && page > totalPages,
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('abort')) return { ok: false, code: 'FETCH_TIMEOUT' as const }
    return { ok: false, code: 'FETCH_FAILED' as const, detail: msg.slice(0, 500) }
  } finally {
    clearTimeout(to)
  }
}

export type ExternalCatalogSyncErrorCode =
  | 'NO_PARTNER_ID'
  | 'MISSING_LIST_URL'
  | 'INVALID_LIST_URL'
  | 'NOT_JSON_OBJECT'
  | 'NO_PRODUCTS_ARRAY'
  | 'FETCH_TIMEOUT'
  | 'FETCH_FAILED'
  | 'NO_VALID_ROWS'
  | 'LIST_INVENTORY_FAILED'
  | 'UPSERT_FAILED'

export function formatExternalCatalogSyncErrorForStorage(code: ExternalCatalogSyncErrorCode, detail?: string): string {
  const d = detail?.trim().slice(0, 3900)
  return d ? `${code}\n${d}` : code
}

export type ExternalCatalogSyncOutcome =
  | {
      ok: true
      fetched: number
      inserted: number
      updated: number
      deleted: number
      embeddingsDeferred: boolean
    }
  | { ok: false; code: ExternalCatalogSyncErrorCode; detail?: string }

/**
 * Chạy một vòng đồng bộ đầy đủ (reconcile) cho một shop — dùng nút tay hoặc cron.
 * Luôn gửi báo cáo chi tiết tới chủ shop (thông báo + email + push) sau khi kết thúc.
 */
export async function runPartnerExternalCatalogSyncJob(params: {
  partnerId: string
  deferEmbeddings?: boolean
  reportLocale?: WebLocale
  reportSource?: 'manual' | 'cron'
  /** Bỏ gửi thông báo/email cho các lần đẩy tự động tần suất cao (webhook / catch-up 5 phút). */
  silentReport?: boolean
}): Promise<ExternalCatalogSyncOutcome> {
  const partnerId = String(params.partnerId ?? '').trim()
  if (!partnerId) {
    return { ok: false, code: 'NO_PARTNER_ID' }
  }

  const reportLocale = params.reportLocale ?? DEFAULT_WEB_LOCALE
  const reportSource = params.reportSource ?? 'cron'
  const silentReport = Boolean(params.silentReport)
  const stats: ExternalCatalogSyncReportStats = {
    fetched: 0,
    mappedRows: 0,
    remarketingInFeed: 0,
    skippedEmptyApi: false,
  }

  const [ownerUserId, shopPack] = await Promise.all([
    silentReport ? Promise.resolve(null) : fetchMessagingPartnerOwnerUserIdFromPg(partnerId),
    silentReport ? Promise.resolve(null) : fetchMessagingPartnersByIdsFromPg([partnerId]),
  ])
  const shopLabel = shopPack?.[0]?.display_name?.trim() || partnerId

  const sendReport = async (outcome: ExternalCatalogSyncOutcome) => {
    if (silentReport || !ownerUserId) return
    try {
      await notifyPartnerExternalCatalogSyncReport({
        userId: ownerUserId,
        partnerId,
        shopLabel,
        locale: reportLocale,
        source: reportSource,
        outcome,
        stats,
      })
    } catch (e) {
      console.warn('[runPartnerExternalCatalogSyncJob] notify', e)
    }
  }

  const settings = await fetchPartnerInventoryExternalSyncSettingsFromPg(partnerId)
  const listUrl = settings?.products_list_url?.trim() ?? ''
  if (!listUrl) {
    await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, {
      error: formatExternalCatalogSyncErrorForStorage('MISSING_LIST_URL'),
    })
    const out: ExternalCatalogSyncOutcome = { ok: false, code: 'MISSING_LIST_URL' }
    await sendReport(out)
    return out
  }

  const fm = settings?.field_mapping ?? {}
  const isSapoFeed = isSapoFeedCatalogUrl(listUrl)
  const effectiveFm = isSapoFeed ? DEFAULT_188_INVENTORY_FIELD_MAPPING : fm
  const initialSync = settings?.catalog_initial_sync_status !== 'completed'
  /**
   * Full sync khởi tạo luôn bắt đầu từ epoch và resume bằng trang checkpoint.
   * Khi đã hoàn tất, API có thể trả item đúng mốc; UPSERT theo product_id vẫn idempotent.
   */
  const updatedSince = initialSync ? '1970-01-01T00:00:00Z' : lastSuccessfulSyncOrEpoch(settings?.catalog_last_sync_at)
  /** Ghi mốc đầu lượt kéo, không phải cuối lượt: hàng đổi trong lúc đang kéo thì lượt sau vẫn lấy. */
  const syncedFrom = externalCatalogSyncMark(Date.now())
  const pulled = isSapoFeed
    ? await fetchSapoCatalogFeedProducts(
        listUrl,
        initialSync
          ? {
              startPage: settings?.catalog_initial_sync_next_page ?? 1,
              maxPages: INITIAL_SYNC_PAGES_PER_RUN,
            }
          : { startPage: 1, maxPages: INITIAL_SYNC_PAGES_PER_RUN }
      )
    : await fetchExternalCatalogIncrementalProducts(
        listUrl,
        updatedSince,
        initialSync
          ? {
              startPage: settings?.catalog_initial_sync_next_page ?? 1,
              maxPages: INITIAL_SYNC_PAGES_PER_RUN,
            }
          : undefined
      )
  if (!pulled.ok) {
    const persistCode = pulled.code as ExternalCatalogSyncErrorCode
    await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, {
      error: formatExternalCatalogSyncErrorForStorage(persistCode, pulled.detail),
    })
    const out: ExternalCatalogSyncOutcome = {
      ok: false,
      code: persistCode,
      detail: pulled.detail,
    }
    await sendReport(out)
    return out
  }

  stats.fetched = pulled.products.length
  const persistInitialCheckpoint = async (): Promise<boolean> => {
    if (!initialSync) return true
    const ok = await updatePartnerExternalCatalogInitialSyncProgressFromPg(partnerId, {
      nextPage: pulled.nextPage,
      totalPages: pulled.totalPages,
      completed: pulled.completed,
    })
    if (!ok) {
      await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, {
        error: formatExternalCatalogSyncErrorForStorage('UPSERT_FAILED', 'Could not save initial sync checkpoint.'),
      })
    }
    return ok
  }

  const rows: InventoryExcelInsert[] = []
  const deletedRemarketingIds: string[] = []
  for (const raw of pulled.products) {
    if (productIsSoftDeleted(raw)) {
      const remarketingId = productRemarketingId(raw, effectiveFm)
      if (remarketingId) deletedRemarketingIds.push(remarketingId)
      continue
    }
    const row = mapProductToInventoryRow(raw, effectiveFm)
    if (row) rows.push(row)
  }

  stats.mappedRows = rows.length
  stats.remarketingInFeed = countDistinctRemarketingIds(rows)

  if (pulled.products.length > 0 && rows.length === 0 && deletedRemarketingIds.length === 0) {
    await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, {
      error: formatExternalCatalogSyncErrorForStorage('NO_VALID_ROWS'),
    })
    const out: ExternalCatalogSyncOutcome = { ok: false, code: 'NO_VALID_ROWS' }
    await sendReport(out)
    return out
  }

  /** Phản hồi rỗng (0 sản phẩm): không reconcile — giữ nguyên kho. */
  if (pulled.products.length === 0) {
    const deferEmbeddings = params.deferEmbeddings !== false
    stats.skippedEmptyApi = true
    stats.mappedRows = 0
    stats.remarketingInFeed = 0
    if (initialSync) {
      if (!(await persistInitialCheckpoint())) {
        const out: ExternalCatalogSyncOutcome = {
          ok: false,
          code: 'UPSERT_FAILED',
          detail: 'Could not save initial sync checkpoint.',
        }
        await sendReport(out)
        return out
      }
    } else {
      await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, { success: true, syncedFrom })
    }
    const out: ExternalCatalogSyncOutcome = {
      ok: true,
      fetched: 0,
      inserted: 0,
      updated: 0,
      deleted: 0,
      embeddingsDeferred: deferEmbeddings,
    }
    await sendReport(out)
    return out
  }

  const existingKeys = await fetchPartnerInventoryRemarketingKeysFromPg(partnerId)
  if (existingKeys === null) {
    await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, {
      error: formatExternalCatalogSyncErrorForStorage(
        'LIST_INVENTORY_FAILED',
        'Could not load inventory remarketing keys from Postgres.'
      ),
    })
    const out: ExternalCatalogSyncOutcome = {
      ok: false,
      code: 'LIST_INVENTORY_FAILED',
      detail: 'Could not load inventory remarketing keys from Postgres.',
    }
    await sendReport(out)
    return out
  }

  const deferEmbeddings = params.deferEmbeddings !== false
  /** Mã đã có → bỏ qua (không ghi đè). Chỉ insert mã mới + xóa theo cờ xóa của web khách. */
  const batch = await applyPartnerInventoryExternalCatalogGetBatch(partnerId, rows, {
    existingKeys,
    deferEmbeddings,
    deleteRemarketingIds: deletedRemarketingIds,
  })
  if (!batch.ok) {
    await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, {
      error: formatExternalCatalogSyncErrorForStorage('UPSERT_FAILED', batch.error),
    })
    const out: ExternalCatalogSyncOutcome = {
      ok: false,
      code: 'UPSERT_FAILED',
      detail: batch.error,
    }
    await sendReport(out)
    return out
  }

  if (initialSync) {
    if (!(await persistInitialCheckpoint())) {
      const out: ExternalCatalogSyncOutcome = {
        ok: false,
        code: 'UPSERT_FAILED',
        detail: 'Could not save initial sync checkpoint.',
      }
      await sendReport(out)
      return out
    }
  } else {
    await updatePartnerExternalCatalogSyncMetaFromPg(partnerId, { success: true, syncedFrom })
  }

  if (batch.inserted > 0 && batch.embeddingsDeferred) {
    const warmupLimit = Math.max(20, Math.min(200, batch.inserted))
    void syncPartnerInventoryEmbeddings(partnerId, { force: false, limit: warmupLimit }).catch((err) => {
      console.warn('[runPartnerExternalCatalogSyncJob] image embedding warmup failed', { partnerId, err })
    })
    void syncPartnerInventoryTextEmbeddings(partnerId, { force: false, limit: warmupLimit }).catch((err) => {
      console.warn('[runPartnerExternalCatalogSyncJob] text embedding warmup failed', { partnerId, err })
    })
  }

  const out: ExternalCatalogSyncOutcome = {
    ok: true,
    fetched: pulled.products.length,
    inserted: batch.inserted,
    updated: batch.updated,
    deleted: batch.deleted,
    embeddingsDeferred: batch.embeddingsDeferred,
  }
  await sendReport(out)
  return out
}

export const EXTERNAL_CATALOG_CRON_PARTNERS_PER_RUN = Math.max(
  1,
  Math.min(
    20,
    parseInt(process.env.MESSAGING_EXTERNAL_CATALOG_CRON_PARTNERS_PER_RUN || '6', 10) || 6
  )
)

/** Ngân sách thời gian cho một lượt cron (< timeout 600s). */
export const EXTERNAL_CATALOG_CRON_TIME_BUDGET_MS = 560_000

export type DueExternalCatalogSyncRunResult = {
  ok: true
  partners_run: number
  partners_deferred_next_run: number
  results: Array<{ partnerId: string; outcome: ExternalCatalogSyncOutcome }>
}

/**
 * Chạy các shop tới hạn auto-sync (cùng luật cron HTTP). Dùng CLI ngoài process Next.js.
 */
export async function runDuePartnerExternalCatalogSyncJobs(options?: {
  partnersPerRun?: number
  timeBudgetMs?: number
}): Promise<DueExternalCatalogSyncRunResult> {
  const partnersPerRun = Math.max(
    1,
    Math.min(20, Math.floor(options?.partnersPerRun ?? EXTERNAL_CATALOG_CRON_PARTNERS_PER_RUN) || 6)
  )
  const timeBudgetMs = Math.max(
    10_000,
    Math.floor(options?.timeBudgetMs ?? EXTERNAL_CATALOG_CRON_TIME_BUDGET_MS) ||
      EXTERNAL_CATALOG_CRON_TIME_BUDGET_MS
  )
  const partnerIds = await fetchPartnerIdsDueForExternalCatalogSyncFromPg(partnersPerRun)
  const results: Array<{ partnerId: string; outcome: ExternalCatalogSyncOutcome }> = []
  const startedAt = Date.now()
  let skippedForBudget = 0

  for (const partnerId of partnerIds) {
    if (Date.now() - startedAt > timeBudgetMs) {
      skippedForBudget += 1
      continue
    }
    const outcome = await runPartnerExternalCatalogSyncJob({
      partnerId,
      deferEmbeddings: true,
      reportSource: 'cron',
    })
    results.push({ partnerId, outcome })
  }

  return {
    ok: true,
    partners_run: results.length,
    partners_deferred_next_run: skippedForBudget,
    results,
  }
}

type ImmediateCatalogSyncGlobal = typeof globalThis & {
  __nanoaiExternalCatalogRunningPartners?: Set<string>
  __nanoaiExternalCatalogRerunPartners?: Set<string>
}

function immediateSyncSets(): { running: Set<string>; rerun: Set<string> } {
  const g = globalThis as ImmediateCatalogSyncGlobal
  if (!g.__nanoaiExternalCatalogRunningPartners) {
    g.__nanoaiExternalCatalogRunningPartners = new Set<string>()
  }
  if (!g.__nanoaiExternalCatalogRerunPartners) {
    g.__nanoaiExternalCatalogRerunPartners = new Set<string>()
  }
  return {
    running: g.__nanoaiExternalCatalogRunningPartners,
    rerun: g.__nanoaiExternalCatalogRerunPartners,
  }
}

async function drainImmediateExternalCatalogSyncForPartner(partnerId: string): Promise<void> {
  const { running, rerun } = immediateSyncSets()
  try {
    for (;;) {
      rerun.delete(partnerId)
      try {
        await runPartnerExternalCatalogSyncJob({
          partnerId,
          deferEmbeddings: true,
          reportSource: 'cron',
          silentReport: true,
        })
      } catch (e) {
        console.warn('[drainImmediateExternalCatalogSyncForPartner] failed', { partnerId, e })
      }
      if (!rerun.has(partnerId)) break
    }
  } finally {
    running.delete(partnerId)
  }
}

/**
 * Xếp hàng đồng bộ gia tăng tức thời cho một hoặc nhiều shop (gộp chống chồng job trên cùng `partnerId`).
 */
export function enqueueImmediateExternalCatalogSync(partnerIds: string[]): string[] {
  const { running, rerun } = immediateSyncSets()
  const accepted: string[] = []
  const seen = new Set<string>()
  for (const raw of partnerIds) {
    const pid = String(raw ?? '').trim()
    if (!pid || seen.has(pid)) continue
    seen.add(pid)
    accepted.push(pid)
    if (running.has(pid)) {
      rerun.add(pid)
      continue
    }
    running.add(pid)
    void drainImmediateExternalCatalogSyncForPartner(pid)
  }
  return accepted
}

/**
 * Vòng quét bù incremental nhẹ mỗi 5 phút (không gửi mail định kỳ khi không có lỗi/spam) để tự kéo
 * sản phẩm mới từ 188.com.vn / vp8.vn / web khách ngay cả khi webhook bị lỡ.
 */
export async function runIncrementalExternalCatalogCatchupJobs(options?: {
  minAgeMinutes?: number
  partnersPerRun?: number
  timeBudgetMs?: number
}): Promise<DueExternalCatalogSyncRunResult> {
  const minAgeMinutes = Math.max(1, Math.min(1440, Math.floor(options?.minAgeMinutes ?? 4) || 4))
  const partnersPerRun = Math.max(1, Math.min(20, Math.floor(options?.partnersPerRun ?? 6) || 6))
  const timeBudgetMs = Math.max(15_000, Math.floor(options?.timeBudgetMs ?? 120_000) || 120_000)
  const partnerIds = await fetchPartnerIdsDueForIncrementalCatalogCatchupFromPg(
    minAgeMinutes,
    partnersPerRun
  )
  const { running } = immediateSyncSets()
  const results: Array<{ partnerId: string; outcome: ExternalCatalogSyncOutcome }> = []
  const startedAt = Date.now()
  let skippedForBudget = 0

  for (const partnerId of partnerIds) {
    if (running.has(partnerId)) continue
    if (Date.now() - startedAt > timeBudgetMs) {
      skippedForBudget += 1
      continue
    }
    running.add(partnerId)
    try {
      const outcome = await runPartnerExternalCatalogSyncJob({
        partnerId,
        deferEmbeddings: true,
        reportSource: 'cron',
        silentReport: true,
      })
      results.push({ partnerId, outcome })
    } finally {
      running.delete(partnerId)
    }
  }

  return {
    ok: true,
    partners_run: results.length,
    partners_deferred_next_run: skippedForBudget,
    results,
  }
}

function chunked<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return []
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/**
 * Lấp cột catalog 188 (size/màu/gallery/danh mục/…) cho kho đã có remarketing_id.
 * Không tải embedding, không gửi báo cáo email — dùng khi kho đã đủ mã nhưng thiếu trường.
 */
export async function runPartnerExternalCatalogFieldFillJob(params: {
  partnerId: string
}): Promise<
  | { ok: true; fetched: number; patched: number; skipped: number }
  | { ok: false; code: ExternalCatalogSyncErrorCode; detail?: string }
> {
  const partnerId = String(params.partnerId ?? '').trim()
  if (!partnerId) return { ok: false, code: 'NO_PARTNER_ID' }

  const settings = await fetchPartnerInventoryExternalSyncSettingsFromPg(partnerId)
  const listUrl = settings?.products_list_url?.trim() ?? ''
  if (!listUrl) return { ok: false, code: 'MISSING_LIST_URL' }

  const fm = settings?.field_mapping ?? {}
  const isSapoFeed = isSapoFeedCatalogUrl(listUrl)
  const effectiveFm = isSapoFeed ? DEFAULT_188_INVENTORY_FIELD_MAPPING : fm
  const pulled = isSapoFeed
    ? await fetchSapoCatalogFeedProducts(listUrl)
    : await fetchExternalCatalogIncrementalProducts(listUrl, '1970-01-01T00:00:00Z')
  if (!pulled.ok) {
    return { ok: false, code: pulled.code as ExternalCatalogSyncErrorCode, detail: pulled.detail }
  }

  let existing: Map<string, string>
  try {
    const res = await getPgPool().query<{ id: string; remarketing_id: string | null }>(
      `select id::text as id, remarketing_id
         from public.messaging_partner_inventory
        where partner_id = $1::uuid
          and coalesce(trim(remarketing_id), '') <> ''`,
      [partnerId]
    )
    existing = new Map<string, string>()
    for (const row of res.rows) {
      const k = String(row.remarketing_id ?? '').trim()
      const id = String(row.id ?? '').trim()
      if (k && id && !existing.has(k)) existing.set(k, id)
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { ok: false, code: 'LIST_INVENTORY_FAILED', detail: msg.slice(0, 500) }
  }

  const patches: Array<{ id: string; partnerId: string; catalog: NonNullable<InventoryExcelInsert['catalog']> }> = []
  let skipped = 0
  for (const raw of pulled.products) {
    if (productIsSoftDeleted(raw)) {
      skipped += 1
      continue
    }
    const row = mapProductToInventoryRow(raw, effectiveFm)
    const rk = inventoryRemarketingMatchKey(row?.remarketing_id)
    const inventoryId = rk ? existing.get(rk) : undefined
    if (!row?.catalog || !inventoryId) {
      skipped += 1
      continue
    }
    patches.push({ id: inventoryId, partnerId, catalog: row.catalog })
  }

  for (const chunk of chunked(patches, 200)) {
    const ok = await applyPartnerInventoryCatalogPatchFromPg(chunk)
    if (!ok) return { ok: false, code: 'UPSERT_FAILED', detail: 'Catalog field patch failed.' }
    const linked = await linkImportedInventoryToCatalogCategoriesBatch(
      partnerId,
      chunk.map((p) => ({
        inventoryId: p.id,
        categoryL1: p.catalog.category_l1,
        categoryL2: p.catalog.category_l2,
        categoryL3: p.catalog.category_l3,
        productName: p.catalog.catalog_json?.name,
        ratingGroupId: p.catalog.rating_group_id,
      }))
    )
    if (!linked.ok) {
      return { ok: false, code: 'UPSERT_FAILED', detail: `Category link failed (${linked.error}). Sync stopped.` }
    }
    const priceIds: string[] = []
    const priceAmounts: number[] = []
    for (const p of chunk) {
      const amount = Math.round(Number(p.catalog.catalog_json.price) || 0)
      if (amount > 0) {
        priceIds.push(p.id)
        priceAmounts.push(amount)
      }
    }
    if (priceIds.length > 0) {
      await getPgPool().query(
        `update public.messaging_partner_inventory as mpi
            set price_amount = v.amount, price_currency = 'VND'
           from unnest($1::uuid[], $2::numeric[]) as v(id, amount)
          where mpi.id = v.id and mpi.partner_id = $3::uuid`,
        [priceIds, priceAmounts, partnerId]
      )
    }
  }

  return { ok: true, fetched: pulled.products.length, patched: patches.length, skipped }
}
