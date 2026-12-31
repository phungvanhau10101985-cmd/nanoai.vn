import { createHash } from 'node:crypto'
import type { Database, Json } from '@/types/database.types'
import {
  SHOP_FACET_TTL_SEC,
  SHOP_ID_LIST_TTL_SEC,
  SHOP_ITEM_TTL_SEC,
  SHOP_LIST_TTL_SEC,
  SHOP_SITEMAP_TTL_SEC,
  bumpInventoryCacheLater,
  hashShopCachePayload,
  withInventoryShopCache,
} from '@/lib/cache/partner-shop-cache'
import { getPgPool, isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { catalogContentId } from '@/lib/messaging/catalog-content-id'
import { inventoryVectorReadySql } from '@/lib/messaging/inventory-image-embedding-gate'
import {
  computePartnerCategoryFacetSnapshotFromPg,
  computePartnerDependentFacetsFromPg,
  computePartnerTextSearchFacetSnapshotFromPg,
  emptyFacetCounts,
  loadPartnerFacetSnapshotCachedLayerFromPg,
  type PartnerCategoryFacetCounts,
  type PartnerListingFacetScope,
} from '@/lib/db/messaging-partner-facet-snapshot-pg'
import { loadPartnerIdListCachedLayerFromPg } from '@/lib/db/messaging-partner-id-list-cache-pg'
import {
  scheduleBunnyCleanupForDeletedInventory,
  type InventoryBunnyDeleteSnapshot,
} from '@/lib/messaging/inventory-bunny-delete'
import { removePartnerVisitorInventoryIdsFromPg } from '@/lib/db/messaging-partner-visitor-personalization-pg'
import { deletePartnerOutfitPicksFromPg } from '@/lib/db/messaging-partner-outfit-picks-pg'
import { deleteSingleProductLandingsForInventoryFromPg } from '@/lib/db/messaging-partner-ladipage-on-view-pg'
import { normalizeProductUrlKey } from '@/lib/messaging/normalize-product-url-key'
import { PARTNER_PUBLIC_INVENTORY_SEARCH_MAX } from '@/lib/messaging/partner-public-search-limits'
import { parseVndFromPriceHint } from '@/lib/partner-website/shop/cart-line-utils'
import type { InventoryCatalog188Fields } from '@/lib/messaging/partner-inventory-catalog-188'
import type { PartnerInventoryShopCardRow } from '@/lib/partner-website/shop/inventory-to-shop-product'
import {
  appendPartnerListingPriceFilter,
  appendPartnerListingSizeColorFilters,
  appendPartnerListingStyleTagFilter,
  appendPartnerSizeOrColorJsonFilter,
  partnerListingFacetFiltersActive,
  partnerListingIdListCachePayload,
  PARTNER_CATEGORY_DIRECT_IN_SQL,
  PARTNER_CATEGORY_SUBTREE_IN_SQL,
  PARTNER_SHOP_WAREHOUSE_SQL,
  SEARCH_ID_LIST_MAX,
  SITEMAP_PRODUCT_PAGE_SIZE,
  slicePartnerInventoryIdListPage,
  type PartnerInventoryIdList,
  type PartnerListingFacetFilters,
} from '@/lib/partner-website/shop/partner-catalog-scale'
import {
  escapeIlikeToken,
  PARTNER_SEARCH_DOCUMENT_HAYSTACK_SQL,
  PARTNER_TEXT_SEARCH_DOCUMENT_SQL_FALLBACK,
  tokenizePartnerTextSearch,
} from '@/lib/partner-website/shop/partner-site-text-search'

/**
 * W4.10 — giá dạng số tự tính từ `price_hint` mỗi lần ghi (tạo/sửa/import). Dòng cũ chưa
 * từng ghi lại giữ `price_amount = null` cho tới lần sửa kế tiếp — không backfill hàng loạt
 * để tránh đổi hành vi hiển thị giá hiện có (additive, xem docs/188_BEHAVIOR_SPEC.md mục A.4).
 */
function computePriceAmountForWrite(priceHint: string | null | undefined): number | null {
  const amount = parseVndFromPriceHint(priceHint ?? undefined)
  return amount > 0 ? amount : null
}

export type MessagingPartnerInventoryRow = Database['public']['Tables']['messaging_partner_inventory']['Row']
export type MessagingPartnerInventoryInsert = Database['public']['Tables']['messaging_partner_inventory']['Insert']

const INVENTORY_FULL_LIST_PAGE = 1000

function tsIso(v: unknown): string | null {
  if (v == null || v === '') return null
  if (v instanceof Date) return v.toISOString()
  const s = String(v)
  return s || null
}

function tsIsoReq(v: unknown): string {
  if (v instanceof Date) return v.toISOString()
  return String(v ?? '')
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v)
  return fallback
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v)
  return null
}

function parseEmbeddingJson(v: unknown): number[] | null {
  if (v == null) return null
  if (!Array.isArray(v)) return null
  const out: number[] = []
  for (const x of v) {
    const n = Number(x)
    if (Number.isFinite(n)) out.push(n)
  }
  return out.length ? out : null
}

function isMissingInventoryTableError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const code = (e as { code?: unknown }).code
  if (code !== '42P01') return false
  const msg = String((e as { message?: unknown }).message ?? '')
  return /messaging_partner_inventory/i.test(msg)
}

function isMissingInventoryStockQtyColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return msg.includes('stock_qty') && msg.includes('messaging_partner_inventory')
}

function isMissingRemarketingIdColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return msg.includes('remarketing_id') && msg.includes('messaging_partner_inventory')
}

/** W4.10 — DB chưa áp migration `price_amount`/`price_currency`. */
function isMissingPriceAmountColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return msg.includes('price_amount') && msg.includes('messaging_partner_inventory')
}

function isMissingSourceStockStatusColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return msg.includes('messaging_partner_inventory') && msg.includes('source_stock_status')
}

/** Bản địa hóa ảnh — DB chưa áp migration `image_localization_*`. */
function isMissingImageLocalizationColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return (
    msg.includes('messaging_partner_inventory') &&
    (msg.includes('image_localization_status') ||
      msg.includes('image_localization_language') ||
      msg.includes('image_localized_at') ||
      msg.includes('image_localization_error'))
  )
}

function isMissingImportCostColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return msg.includes('cost_cny') || msg.includes('cost_vnd')
}

/** Catalog 188 — DB chưa áp migration `catalog_json` / brand / deposit… */
function isMissingCatalog188ColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return (
    msg.includes('messaging_partner_inventory') &&
    (msg.includes('catalog_json') ||
      msg.includes('brand_name') ||
      msg.includes('source_origin') ||
      msg.includes('deposit_required') ||
      msg.includes('category_l1') ||
      msg.includes('likes_count') ||
      msg.includes('catalog_slug') ||
      msg.includes('product_info_json') ||
      msg.includes('features_json') ||
      msg.includes('rating_group_id') ||
      msg.includes('question_group_id') ||
      msg.includes('cost_cny') ||
      msg.includes('cost_vnd') ||
      msg.includes('mpi.style') ||
      msg.includes('.style'))
  )
}

/** PS.1 — DB chưa áp migration Product Studio (colors_json/sizes_json/gallery_urls/...). */
function isMissingProductStudioColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  const msg = String(err.message ?? '').toLowerCase()
  return (
    msg.includes('messaging_partner_inventory') &&
    (msg.includes('colors_json') ||
      msg.includes('sizes_json') ||
      msg.includes('gallery_urls') ||
      msg.includes('detail_image_urls') ||
      msg.includes('product_studio_meta') ||
      msg.includes('origin') ||
      msg.includes('product_studio_job_id'))
  )
}

type PgInventoryRaw = {
  id: string
  partner_id: string
  sort_order: number | null
  sku: string | null
  name: string
  description: string
  stock_note: string
  stock_qty: number | null
  price_hint: string
  image_url: string
  product_url: string
  product_video_url: string
  consult_note: string
  remarketing_id: string
  material_note: string
  material_detail_image_url: string
  real_use_image_url: string
  real_use_image_url_2: string
  is_active: boolean | null
  is_clearance?: boolean | null
  price_amount: number | string | null
  price_currency: string
  sale_price_amount: number | string | null
  sale_starts_at: unknown
  sale_ends_at: unknown
  image_embedding_json: unknown
  image_embedding_vec: string | null
  image_embedding_model: string | null
  image_embedding_dims: number | null
  image_embedding_fingerprint: string | null
  image_embedding_updated_at: unknown
  image_embedding_error: string | null
  text_embedding_json: unknown
  text_embedding_vec: string | null
  text_embedding_model: string | null
  text_embedding_dims: number | null
  text_embedding_fingerprint: string | null
  text_embedding_updated_at: unknown
  text_embedding_error: string | null
  vision_catalog_checksum: string | null
  vision_catalog_synced_at: unknown
  vision_catalog_excluded: boolean | null
  consult_link_opening_text: string | null
  consult_link_opening_input_fingerprint: string | null
  colors_json?: unknown
  sizes_json?: unknown
  gallery_urls?: unknown
  detail_image_urls?: unknown
  product_studio_meta?: unknown
  origin?: string | null
  product_studio_job_id?: string | null
  catalog_json?: unknown
  brand_name?: string | null
  source_origin?: string | null
  chinese_name?: string | null
  deposit_required?: boolean | null
  category_l1?: string | null
  category_l2?: string | null
  category_l3?: string | null
  likes_count?: number | string | null
  purchases_count?: number | string | null
  reviews_count?: number | string | null
  questions_count?: number | string | null
  rating_score?: number | string | null
  catalog_slug?: string | null
  style?: string | null
  color_summary?: string | null
  occasion?: string | null
  weight?: string | null
  features_json?: unknown
  product_info_json?: unknown
  source_shop_name?: string | null
  source_shop_id?: string | null
  source_shop_name_chinese?: string | null
  price_low_hint?: string | null
  price_high_hint?: string | null
  cost_cny?: number | string | null
  cost_vnd?: number | string | null
  rating_group_id?: number | string | null
  question_group_id?: number | string | null
  image_localization_status?: string | null
  image_localization_language?: string | null
  image_localized_at?: unknown
  image_localization_error?: string | null
  source_stock_status?: string | null
  created_at: unknown
  updated_at: unknown
}

/** PS.1 — jsonb đã được node-postgres parse thành array/object JS sẵn; chỉ cần validate hình dạng. */
function parseJsonArrayColumn(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function jsonArrayColumnPresent(raw: unknown): boolean {
  if (Array.isArray(raw)) return true
  return typeof raw === 'string' && raw.trim().startsWith('[')
}

function parseColorsJsonColumn(raw: unknown): { name: string; img: string; price?: number; price_cny?: number; sku?: string; sku_code?: string }[] | null {
  if (!jsonArrayColumnPresent(raw)) return null
  const arr = parseJsonArrayColumn(raw)
  const out: { name: string; img: string; price?: number; price_cny?: number; sku?: string; sku_code?: string }[] = []
  for (const item of arr) {
    if (typeof item === 'string' && item.trim()) {
      out.push({ name: item.trim(), img: '' })
      continue
    }
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const name = typeof o.name === 'string' ? o.name.trim() : typeof o.label === 'string' ? o.label.trim() : ''
    const img = typeof o.img === 'string' ? o.img.trim() : typeof o.image_url === 'string' ? o.image_url.trim() : ''
    if (!name) continue
    const price = Number(o.price)
    const priceCny = Number(o.price_cny)
    const sku = typeof o.sku === 'string' ? o.sku.trim() : ''
    const skuCode = typeof o.sku_code === 'string' ? o.sku_code.trim() : ''
    out.push({
      name,
      img,
      ...(Number.isFinite(price) && price > 0 ? { price: Math.round(price) } : {}),
      ...(Number.isFinite(priceCny) && priceCny > 0 ? { price_cny: priceCny } : {}),
      ...(sku ? { sku } : {}),
      ...(skuCode ? { sku_code: skuCode } : {}),
    })
  }
  return out
}

function parseSizesJsonColumn(raw: unknown): string[] | null {
  if (!jsonArrayColumnPresent(raw)) return null
  return parseJsonArrayColumn(raw)
    .map((x) => String(x ?? '').trim())
    .filter(Boolean)
}

function parseStringArrayColumn(raw: unknown): string[] {
  return parseJsonArrayColumn(raw)
    .map((x) => String(x ?? '').trim())
    .filter(Boolean)
}

function parseJsonObjectColumn(raw: unknown): Json | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Json
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Json
    } catch {
      return null
    }
  }
  return null
}

function mapPgInventoryRow(r: PgInventoryRaw): MessagingPartnerInventoryRow {
  return {
    id: r.id,
    partner_id: r.partner_id,
    sort_order: num(r.sort_order, 0),
    sku: r.sku ?? null,
    name: String(r.name ?? ''),
    description: String(r.description ?? ''),
    stock_note: String(r.stock_note ?? ''),
    stock_qty: num(r.stock_qty, 0),
    price_hint: String(r.price_hint ?? ''),
    image_url: String(r.image_url ?? ''),
    product_url: String(r.product_url ?? ''),
    product_video_url: String(r.product_video_url ?? ''),
    consult_note: String(r.consult_note ?? ''),
    remarketing_id: String(r.remarketing_id ?? ''),
    material_note: String(r.material_note ?? ''),
    material_detail_image_url: String(r.material_detail_image_url ?? ''),
    real_use_image_url: String(r.real_use_image_url ?? ''),
    real_use_image_url_2: String(r.real_use_image_url_2 ?? ''),
    is_active: r.is_active !== false,
    is_clearance: r.is_clearance === true,
    price_amount: numOrNull(r.price_amount),
    price_currency: String(r.price_currency ?? 'VND').trim() || 'VND',
    sale_price_amount: numOrNull(r.sale_price_amount),
    sale_starts_at: tsIso(r.sale_starts_at),
    sale_ends_at: tsIso(r.sale_ends_at),
    image_embedding_json: parseEmbeddingJson(r.image_embedding_json),
    image_embedding_vec: r.image_embedding_vec ?? null,
    image_embedding_model: r.image_embedding_model ?? null,
    image_embedding_dims: numOrNull(r.image_embedding_dims),
    image_embedding_fingerprint: r.image_embedding_fingerprint ?? null,
    image_embedding_updated_at: tsIso(r.image_embedding_updated_at),
    image_embedding_error: r.image_embedding_error ?? null,
    text_embedding_json: parseEmbeddingJson(r.text_embedding_json),
    text_embedding_vec: r.text_embedding_vec ?? null,
    text_embedding_model: r.text_embedding_model ?? null,
    text_embedding_dims: numOrNull(r.text_embedding_dims),
    text_embedding_fingerprint: r.text_embedding_fingerprint ?? null,
    text_embedding_updated_at: tsIso(r.text_embedding_updated_at),
    text_embedding_error: r.text_embedding_error ?? null,
    vision_catalog_checksum: r.vision_catalog_checksum ?? null,
    vision_catalog_synced_at: tsIso(r.vision_catalog_synced_at),
    vision_catalog_excluded: r.vision_catalog_excluded !== false,
    consult_link_opening_text: r.consult_link_opening_text != null ? String(r.consult_link_opening_text) : null,
    consult_link_opening_input_fingerprint: r.consult_link_opening_input_fingerprint ?? null,
    colors_json: parseColorsJsonColumn(r.colors_json),
    sizes_json: parseSizesJsonColumn(r.sizes_json),
    gallery_urls: parseStringArrayColumn(r.gallery_urls),
    detail_image_urls: parseStringArrayColumn(r.detail_image_urls),
    product_studio_meta:
      r.product_studio_meta && typeof r.product_studio_meta === 'object' ? (r.product_studio_meta as Json) : null,
    origin: r.origin ?? null,
    product_studio_job_id: r.product_studio_job_id ?? null,
    catalog_json: parseJsonObjectColumn(r.catalog_json),
    brand_name: r.brand_name != null ? String(r.brand_name) : null,
    source_origin: r.source_origin != null ? String(r.source_origin) : null,
    chinese_name: r.chinese_name != null ? String(r.chinese_name) : null,
    deposit_required: r.deposit_required === true,
    category_l1: r.category_l1 != null ? String(r.category_l1) : null,
    category_l2: r.category_l2 != null ? String(r.category_l2) : null,
    category_l3: r.category_l3 != null ? String(r.category_l3) : null,
    likes_count: num(r.likes_count, 0),
    purchases_count: num(r.purchases_count, 0),
    reviews_count: num(r.reviews_count, 0),
    questions_count: num(r.questions_count, 0),
    rating_score: num(r.rating_score, 0),
    catalog_slug: r.catalog_slug != null ? String(r.catalog_slug) : null,
    style: r.style != null ? String(r.style) : null,
    color_summary: r.color_summary != null ? String(r.color_summary) : null,
    occasion: r.occasion != null ? String(r.occasion) : null,
    weight: r.weight != null ? String(r.weight) : null,
    features_json: (() => {
      const arr = parseStringArrayColumn(r.features_json)
      return arr.length ? arr : null
    })(),
    product_info_json: parseJsonObjectColumn(r.product_info_json),
    source_shop_name: r.source_shop_name != null ? String(r.source_shop_name) : null,
    source_shop_id: r.source_shop_id != null ? String(r.source_shop_id) : null,
    source_shop_name_chinese: r.source_shop_name_chinese != null ? String(r.source_shop_name_chinese) : null,
    price_low_hint: r.price_low_hint != null ? String(r.price_low_hint) : null,
    price_high_hint: r.price_high_hint != null ? String(r.price_high_hint) : null,
    cost_cny: numOrNull(r.cost_cny),
    cost_vnd: numOrNull(r.cost_vnd),
    rating_group_id: numOrNull(r.rating_group_id),
    question_group_id: numOrNull(r.question_group_id),
    image_localization_status: r.image_localization_status != null ? String(r.image_localization_status) : undefined,
    image_localization_language:
      r.image_localization_language != null ? String(r.image_localization_language) : undefined,
    image_localized_at: tsIso(r.image_localized_at) ?? undefined,
    image_localization_error: r.image_localization_error != null ? String(r.image_localization_error) : undefined,
    source_stock_status: r.source_stock_status != null ? String(r.source_stock_status) : undefined,
    created_at: tsIsoReq(r.created_at),
    updated_at: tsIsoReq(r.updated_at),
  }
}

type PgInventoryCardRaw = {
  id: string
  partner_id: string
  sort_order: number | string | null
  sku: string | null
  name: string | null
  stock_qty: number | string | null
  price_hint: string | null
  image_url: string | null
  product_url: string | null
  remarketing_id: string | null
  is_active: boolean | null
  is_clearance: boolean | null
  price_amount: number | string | null
  price_currency: string | null
  sale_price_amount: number | string | null
  sale_starts_at: unknown
  sale_ends_at: unknown
  category_l1: string | null
  category_l2: string | null
  category_l3: string | null
  likes_count: number | string | null
  purchases_count: number | string | null
  reviews_count: number | string | null
  questions_count: number | string | null
  rating_score: number | string | null
  created_at: unknown
  updated_at: unknown
  tiered_prices?: boolean | null
  pricing_mode?: string | null
  unit_label?: string | null
}

function mapPgInventoryCardRow(r: PgInventoryCardRaw): PartnerInventoryShopCardRow {
  return {
    id: String(r.id),
    partner_id: String(r.partner_id),
    sort_order: num(r.sort_order, 0),
    sku: r.sku == null ? null : String(r.sku),
    name: String(r.name ?? ''),
    stock_qty: num(r.stock_qty, 0),
    price_hint: String(r.price_hint ?? ''),
    image_url: String(r.image_url ?? ''),
    product_url: String(r.product_url ?? ''),
    remarketing_id: String(r.remarketing_id ?? ''),
    is_active: r.is_active !== false,
    is_clearance: r.is_clearance === true,
    price_amount: numOrNull(r.price_amount),
    price_currency: String(r.price_currency ?? 'VND').trim() || 'VND',
    sale_price_amount: numOrNull(r.sale_price_amount),
    sale_starts_at: tsIso(r.sale_starts_at),
    sale_ends_at: tsIso(r.sale_ends_at),
    category_l1: r.category_l1 == null ? null : String(r.category_l1),
    category_l2: r.category_l2 == null ? null : String(r.category_l2),
    category_l3: r.category_l3 == null ? null : String(r.category_l3),
    likes_count: num(r.likes_count, 0),
    purchases_count: num(r.purchases_count, 0),
    reviews_count: num(r.reviews_count, 0),
    questions_count: num(r.questions_count, 0),
    rating_score: num(r.rating_score, 0),
    created_at: tsIsoReq(r.created_at),
    updated_at: tsIsoReq(r.updated_at),
    tiered_prices: r.tiered_prices === true,
    pricing_mode: r.pricing_mode == null ? null : String(r.pricing_mode),
    unit_label: r.unit_label == null ? null : String(r.unit_label),
  }
}

/** CARD + style/occasion/color/material — chỉ PDP phối đồ, không listing. */
export type PartnerOutfitMatchRow = PartnerInventoryShopCardRow & {
  style: string | null
  occasion: string | null
  color_summary: string | null
  material_note: string | null
}

type PgOutfitMatchRaw = PgInventoryCardRaw & {
  style?: string | null
  occasion?: string | null
  color_summary?: string | null
  material_note?: string | null
}

function mapPgOutfitMatchRow(r: PgOutfitMatchRaw): PartnerOutfitMatchRow {
  return {
    ...mapPgInventoryCardRow(r),
    style: r.style != null ? String(r.style) : null,
    occasion: r.occasion != null ? String(r.occasion) : null,
    color_summary: r.color_summary != null ? String(r.color_summary) : null,
    material_note: r.material_note != null ? String(r.material_note) : null,
  }
}

const INVENTORY_OUTFIT_MATCH_SELECT = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.is_active, true) as is_active,
  coalesce(mpi.is_clearance, false) as is_clearance,
  mpi.price_amount,
  coalesce(mpi.price_currency, 'VND') as price_currency,
  mpi.sale_price_amount,
  mpi.sale_starts_at,
  mpi.sale_ends_at,
  mpi.category_l1,
  mpi.category_l2,
  mpi.category_l3,
  coalesce(mpi.likes_count, 0) as likes_count,
  coalesce(mpi.purchases_count, 0) as purchases_count,
  coalesce(mpi.reviews_count, 0) as reviews_count,
  coalesce(mpi.questions_count, 0) as questions_count,
  coalesce(mpi.rating_score, 0) as rating_score,
  mpi.created_at,
  mpi.updated_at,
  mpi.style,
  mpi.color_summary,
  mpi.occasion,
  coalesce(mpi.material_note, '') as material_note
from public.messaging_partner_inventory mpi`

async function runOutfitMatchSelectWithFallback(
  sqlFromSelect: string,
  params: unknown[]
): Promise<PartnerOutfitMatchRow[]> {
  try {
    const rows = await pgQuery<PgOutfitMatchRaw>(`${INVENTORY_OUTFIT_MATCH_SELECT}\n${sqlFromSelect}`, params)
    return rows.map(mapPgOutfitMatchRow)
  } catch (e) {
    const code = e && typeof e === 'object' ? String((e as { code?: string }).code ?? '') : ''
    if (code !== '42703') throw e
    const rows = await runInventoryCardSelectWithFallback(sqlFromSelect, params)
    return rows.map((row) => ({
      ...mapPgInventoryCardRow(row),
      style: null,
      occasion: null,
      color_summary: null,
      material_note: null,
    }))
  }
}

/** Storefront cards only: no descriptions, PDP media, catalog blobs, or embeddings. */
const INVENTORY_CARD_SELECT = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.is_active, true) as is_active,
  coalesce(mpi.is_clearance, false) as is_clearance,
  mpi.price_amount,
  coalesce(mpi.price_currency, 'VND') as price_currency,
  mpi.sale_price_amount,
  mpi.sale_starts_at,
  mpi.sale_ends_at,
  mpi.category_l1,
  mpi.category_l2,
  mpi.category_l3,
  coalesce(mpi.likes_count, 0) as likes_count,
  coalesce(mpi.purchases_count, 0) as purchases_count,
  coalesce(mpi.reviews_count, 0) as reviews_count,
  coalesce(mpi.questions_count, 0) as questions_count,
  coalesce(mpi.rating_score, 0) as rating_score,
  mpi.created_at,
  mpi.updated_at,
  mpi.pricing_mode,
  mpi.unit_label,
  case
    when coalesce(mpi.is_clearance, false) then false
    when jsonb_typeof(coalesce(mpi.price_tiers_json, '[]'::jsonb)) = 'array'
      and jsonb_array_length(coalesce(mpi.price_tiers_json, '[]'::jsonb)) > 0 then true
    else (
      select count(distinct round((elem->>'price')::numeric)) > 1
      from jsonb_array_elements(
        case when jsonb_typeof(coalesce(mpi.colors_json, '[]'::jsonb)) = 'array'
          then coalesce(mpi.colors_json, '[]'::jsonb) else '[]'::jsonb end
      ) elem
      where coalesce(elem->>'price', '') ~ '^[0-9]+(\\.[0-9]+)?$'
    )
  end as tiered_prices
from public.messaging_partner_inventory mpi`

/** Old-schema fallback keeps the projection small instead of falling back to the full row SELECT. */
const INVENTORY_CARD_SELECT_LEGACY = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  0 as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  ''::text as remarketing_id,
  coalesce(mpi.is_active, true) as is_active,
  false as is_clearance,
  null::numeric as price_amount,
  'VND'::text as price_currency,
  null::numeric as sale_price_amount,
  null::timestamptz as sale_starts_at,
  null::timestamptz as sale_ends_at,
  null::text as category_l1,
  null::text as category_l2,
  null::text as category_l3,
  0 as likes_count,
  0 as purchases_count,
  0 as reviews_count,
  0 as questions_count,
  0 as rating_score,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

async function runInventoryCardSelectWithFallback(
  sqlFromSelect: string,
  params: unknown[]
): Promise<PgInventoryCardRaw[]> {
  try {
    return await pgQuery<PgInventoryCardRaw>(`${INVENTORY_CARD_SELECT}\n${sqlFromSelect}`, params)
  } catch (e) {
    const code = e && typeof e === 'object' ? String((e as { code?: string }).code ?? '') : ''
    if (code !== '42703') throw e
    return pgQuery<PgInventoryCardRaw>(`${INVENTORY_CARD_SELECT_LEGACY}\n${sqlFromSelect}`, params)
  }
}

/** PS.1 — tầng cao nhất, gồm cột Product Studio. Fallback xuống `INVENTORY_PAGE_SELECT_PRE_PRODUCT_STUDIO` nếu DB chưa migration. */
const INVENTORY_PAGE_SELECT_WITH_PRODUCT_STUDIO = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  mpi.price_amount,
  coalesce(mpi.price_currency, 'VND') as price_currency,
  mpi.sale_price_amount,
  mpi.sale_starts_at,
  mpi.sale_ends_at,
  mpi.image_embedding_json,
  mpi.image_embedding_vec::text as image_embedding_vec,
  mpi.image_embedding_model,
  mpi.image_embedding_dims,
  mpi.image_embedding_fingerprint,
  mpi.image_embedding_updated_at,
  mpi.image_embedding_error,
  mpi.text_embedding_json,
  mpi.text_embedding_vec::text as text_embedding_vec,
  mpi.text_embedding_model,
  mpi.text_embedding_dims,
  mpi.text_embedding_fingerprint,
  mpi.text_embedding_updated_at,
  mpi.text_embedding_error,
  mpi.vision_catalog_checksum,
  mpi.vision_catalog_synced_at,
  coalesce(mpi.vision_catalog_excluded, false) as vision_catalog_excluded,
  mpi.consult_link_opening_text,
  mpi.consult_link_opening_input_fingerprint,
  mpi.colors_json,
  mpi.sizes_json,
  mpi.gallery_urls,
  mpi.detail_image_urls,
  mpi.product_studio_meta,
  mpi.origin,
  mpi.product_studio_job_id::text as product_studio_job_id,
  mpi.catalog_json,
  mpi.brand_name,
  mpi.source_origin,
  mpi.chinese_name,
  coalesce(mpi.deposit_required, false) as deposit_required,
  mpi.category_l1,
  mpi.category_l2,
  mpi.category_l3,
  coalesce(mpi.likes_count, 0) as likes_count,
  coalesce(mpi.purchases_count, 0) as purchases_count,
  coalesce(mpi.reviews_count, 0) as reviews_count,
  coalesce(mpi.questions_count, 0) as questions_count,
  coalesce(mpi.rating_score, 0) as rating_score,
  mpi.catalog_slug,
  mpi.style,
  mpi.color_summary,
  mpi.occasion,
  mpi.weight,
  mpi.features_json,
  mpi.product_info_json,
  mpi.source_shop_name,
  mpi.source_shop_id,
  mpi.source_shop_name_chinese,
  mpi.price_low_hint,
  mpi.price_high_hint,
  mpi.cost_cny,
  mpi.cost_vnd,
  mpi.rating_group_id,
  mpi.question_group_id,
  mpi.image_localization_status,
  mpi.image_localization_language,
  mpi.image_localized_at,
  mpi.image_localization_error,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

const INVENTORY_PAGE_SELECT = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  mpi.price_amount,
  coalesce(mpi.price_currency, 'VND') as price_currency,
  mpi.sale_price_amount,
  mpi.sale_starts_at,
  mpi.sale_ends_at,
  mpi.image_embedding_json,
  mpi.image_embedding_vec::text as image_embedding_vec,
  mpi.image_embedding_model,
  mpi.image_embedding_dims,
  mpi.image_embedding_fingerprint,
  mpi.image_embedding_updated_at,
  mpi.image_embedding_error,
  mpi.text_embedding_json,
  mpi.text_embedding_vec::text as text_embedding_vec,
  mpi.text_embedding_model,
  mpi.text_embedding_dims,
  mpi.text_embedding_fingerprint,
  mpi.text_embedding_updated_at,
  mpi.text_embedding_error,
  mpi.vision_catalog_checksum,
  mpi.vision_catalog_synced_at,
  coalesce(mpi.vision_catalog_excluded, false) as vision_catalog_excluded,
  mpi.consult_link_opening_text,
  mpi.consult_link_opening_input_fingerprint,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

/** DB chưa migration `price_amount`/`price_currency` (W4.10) — giữ đủ cột khác. */
const INVENTORY_PAGE_SELECT_PRE_PRICE_AMOUNT = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  null::numeric as price_amount,
  'VND'::text as price_currency,
  mpi.image_embedding_json,
  mpi.image_embedding_vec::text as image_embedding_vec,
  mpi.image_embedding_model,
  mpi.image_embedding_dims,
  mpi.image_embedding_fingerprint,
  mpi.image_embedding_updated_at,
  mpi.image_embedding_error,
  mpi.text_embedding_json,
  mpi.text_embedding_vec::text as text_embedding_vec,
  mpi.text_embedding_model,
  mpi.text_embedding_dims,
  mpi.text_embedding_fingerprint,
  mpi.text_embedding_updated_at,
  mpi.text_embedding_error,
  mpi.vision_catalog_checksum,
  mpi.vision_catalog_synced_at,
  coalesce(mpi.vision_catalog_excluded, false) as vision_catalog_excluded,
  mpi.consult_link_opening_text,
  mpi.consult_link_opening_input_fingerprint,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

/** DB chưa migration `remarketing_id` — giữ đủ cột khác (gồm stock_qty). */
const INVENTORY_PAGE_SELECT_PRE_REMARKETING = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  ''::text as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  null::numeric as price_amount,
  'VND'::text as price_currency,
  mpi.image_embedding_json,
  mpi.image_embedding_vec::text as image_embedding_vec,
  mpi.image_embedding_model,
  mpi.image_embedding_dims,
  mpi.image_embedding_fingerprint,
  mpi.image_embedding_updated_at,
  mpi.image_embedding_error,
  mpi.text_embedding_json,
  mpi.text_embedding_vec::text as text_embedding_vec,
  mpi.text_embedding_model,
  mpi.text_embedding_dims,
  mpi.text_embedding_fingerprint,
  mpi.text_embedding_updated_at,
  mpi.text_embedding_error,
  mpi.vision_catalog_checksum,
  mpi.vision_catalog_synced_at,
  coalesce(mpi.vision_catalog_excluded, false) as vision_catalog_excluded,
  mpi.consult_link_opening_text,
  mpi.consult_link_opening_input_fingerprint,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

const INVENTORY_PAGE_SELECT_LEGACY = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  0 as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  ''::text as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  null::numeric as price_amount,
  'VND'::text as price_currency,
  mpi.image_embedding_json,
  mpi.image_embedding_vec::text as image_embedding_vec,
  mpi.image_embedding_model,
  mpi.image_embedding_dims,
  mpi.image_embedding_fingerprint,
  mpi.image_embedding_updated_at,
  mpi.image_embedding_error,
  mpi.text_embedding_json,
  mpi.text_embedding_vec::text as text_embedding_vec,
  mpi.text_embedding_model,
  mpi.text_embedding_dims,
  mpi.text_embedding_fingerprint,
  mpi.text_embedding_updated_at,
  mpi.text_embedding_error,
  mpi.vision_catalog_checksum,
  mpi.vision_catalog_synced_at,
  coalesce(mpi.vision_catalog_excluded, false) as vision_catalog_excluded,
  mpi.consult_link_opening_text,
  mpi.consult_link_opening_input_fingerprint,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

/** Storefront/listing — display columns only. Never pull embedding vectors. */
const INVENTORY_SHOP_SELECT_WITH_PRODUCT_STUDIO = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  mpi.price_amount,
  coalesce(mpi.price_currency, 'VND') as price_currency,
  mpi.sale_price_amount,
  mpi.sale_starts_at,
  mpi.sale_ends_at,
  null::jsonb as image_embedding_json,
  null::text as image_embedding_vec,
  null::text as image_embedding_model,
  null::int as image_embedding_dims,
  null::text as image_embedding_fingerprint,
  null::timestamptz as image_embedding_updated_at,
  null::text as image_embedding_error,
  null::jsonb as text_embedding_json,
  null::text as text_embedding_vec,
  null::text as text_embedding_model,
  null::int as text_embedding_dims,
  null::text as text_embedding_fingerprint,
  null::timestamptz as text_embedding_updated_at,
  null::text as text_embedding_error,
  null::text as vision_catalog_checksum,
  null::timestamptz as vision_catalog_synced_at,
  false as vision_catalog_excluded,
  null::text as consult_link_opening_text,
  null::text as consult_link_opening_input_fingerprint,
  mpi.colors_json,
  mpi.sizes_json,
  mpi.gallery_urls,
  mpi.detail_image_urls,
  mpi.product_studio_meta,
  mpi.origin,
  mpi.product_studio_job_id::text as product_studio_job_id,
  mpi.catalog_json,
  mpi.brand_name,
  mpi.source_origin,
  mpi.chinese_name,
  coalesce(mpi.deposit_required, false) as deposit_required,
  mpi.category_l1,
  mpi.category_l2,
  mpi.category_l3,
  coalesce(mpi.likes_count, 0) as likes_count,
  coalesce(mpi.purchases_count, 0) as purchases_count,
  coalesce(mpi.reviews_count, 0) as reviews_count,
  coalesce(mpi.questions_count, 0) as questions_count,
  coalesce(mpi.rating_score, 0) as rating_score,
  mpi.catalog_slug,
  mpi.style,
  mpi.color_summary,
  mpi.occasion,
  mpi.weight,
  mpi.features_json,
  mpi.product_info_json,
  mpi.source_shop_name,
  mpi.source_shop_id,
  mpi.source_shop_name_chinese,
  mpi.price_low_hint,
  mpi.price_high_hint,
  mpi.cost_cny,
  mpi.cost_vnd,
  mpi.rating_group_id,
  mpi.question_group_id,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

/**
 * Dashboard Kho hàng: cùng cột shop nhưng không kéo mô tả HTML / catalog_json / product_info
 * (payload server action dễ vượt hạn → UI hiện 0 sản phẩm trong khi web khách vẫn có hàng).
 */
const INVENTORY_ADMIN_LIST_SELECT = INVENTORY_SHOP_SELECT_WITH_PRODUCT_STUDIO.replace(
  "  coalesce(mpi.description, '') as description,\n",
  "  ''::text as description,\n"
)
  .replace('  mpi.catalog_json,\n', '  null::jsonb as catalog_json,\n')
  .replace('  mpi.product_info_json,\n', '  null::jsonb as product_info_json,\n')
  .replace(
    '  mpi.created_at,\n  mpi.updated_at\nfrom public.messaging_partner_inventory mpi',
    `  mpi.image_localization_status,
  mpi.image_localization_language,
  mpi.image_localized_at,
  mpi.image_localization_error,
  mpi.source_stock_status,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`
  )

const INVENTORY_ADMIN_LIST_SELECT_PRE_SOURCE_STOCK = INVENTORY_ADMIN_LIST_SELECT.replace(
  '\n  mpi.source_stock_status,',
  ''
)

const INVENTORY_ADMIN_LIST_SELECT_PRE_IMAGE_LOC = INVENTORY_ADMIN_LIST_SELECT_PRE_SOURCE_STOCK.replace(
  '\n  mpi.image_localization_status,\n  mpi.image_localization_language,\n  mpi.image_localized_at,\n  mpi.image_localization_error,',
  ''
)

const INVENTORY_SHOP_SELECT = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  mpi.price_amount,
  coalesce(mpi.price_currency, 'VND') as price_currency,
  mpi.sale_price_amount,
  mpi.sale_starts_at,
  mpi.sale_ends_at,
  null::jsonb as image_embedding_json,
  null::text as image_embedding_vec,
  null::text as image_embedding_model,
  null::int as image_embedding_dims,
  null::text as image_embedding_fingerprint,
  null::timestamptz as image_embedding_updated_at,
  null::text as image_embedding_error,
  null::jsonb as text_embedding_json,
  null::text as text_embedding_vec,
  null::text as text_embedding_model,
  null::int as text_embedding_dims,
  null::text as text_embedding_fingerprint,
  null::timestamptz as text_embedding_updated_at,
  null::text as text_embedding_error,
  null::text as vision_catalog_checksum,
  null::timestamptz as vision_catalog_synced_at,
  false as vision_catalog_excluded,
  null::text as consult_link_opening_text,
  null::text as consult_link_opening_input_fingerprint,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

const INVENTORY_SHOP_SELECT_PRE_PRICE_AMOUNT = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  coalesce(mpi.stock_qty, 0) as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  coalesce(mpi.remarketing_id, '') as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  null::numeric as price_amount,
  'VND'::text as price_currency,
  null::numeric as sale_price_amount,
  null::timestamptz as sale_starts_at,
  null::timestamptz as sale_ends_at,
  null::jsonb as image_embedding_json,
  null::text as image_embedding_vec,
  null::text as image_embedding_model,
  null::int as image_embedding_dims,
  null::text as image_embedding_fingerprint,
  null::timestamptz as image_embedding_updated_at,
  null::text as image_embedding_error,
  null::jsonb as text_embedding_json,
  null::text as text_embedding_vec,
  null::text as text_embedding_model,
  null::int as text_embedding_dims,
  null::text as text_embedding_fingerprint,
  null::timestamptz as text_embedding_updated_at,
  null::text as text_embedding_error,
  null::text as vision_catalog_checksum,
  null::timestamptz as vision_catalog_synced_at,
  false as vision_catalog_excluded,
  null::text as consult_link_opening_text,
  null::text as consult_link_opening_input_fingerprint,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

const INVENTORY_SHOP_SELECT_LEGACY = `select
  mpi.id::text as id,
  mpi.partner_id::text as partner_id,
  mpi.sort_order,
  mpi.sku,
  coalesce(mpi.name, '') as name,
  coalesce(mpi.description, '') as description,
  coalesce(mpi.stock_note, '') as stock_note,
  0 as stock_qty,
  coalesce(mpi.price_hint, '') as price_hint,
  coalesce(mpi.image_url, '') as image_url,
  coalesce(mpi.product_url, '') as product_url,
  coalesce(mpi.product_video_url, '') as product_video_url,
  coalesce(mpi.consult_note, '') as consult_note,
  ''::text as remarketing_id,
  coalesce(mpi.material_note, '') as material_note,
  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,
  coalesce(mpi.real_use_image_url, '') as real_use_image_url,
  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,
  coalesce(mpi.is_active, true) as is_active,
  null::numeric as price_amount,
  'VND'::text as price_currency,
  null::numeric as sale_price_amount,
  null::timestamptz as sale_starts_at,
  null::timestamptz as sale_ends_at,
  null::jsonb as image_embedding_json,
  null::text as image_embedding_vec,
  null::text as image_embedding_model,
  null::int as image_embedding_dims,
  null::text as image_embedding_fingerprint,
  null::timestamptz as image_embedding_updated_at,
  null::text as image_embedding_error,
  null::jsonb as text_embedding_json,
  null::text as text_embedding_vec,
  null::text as text_embedding_model,
  null::int as text_embedding_dims,
  null::text as text_embedding_fingerprint,
  null::timestamptz as text_embedding_updated_at,
  null::text as text_embedding_error,
  null::text as vision_catalog_checksum,
  null::timestamptz as vision_catalog_synced_at,
  false as vision_catalog_excluded,
  null::text as consult_link_opening_text,
  null::text as consult_link_opening_input_fingerprint,
  mpi.created_at,
  mpi.updated_at
from public.messaging_partner_inventory mpi`

const INVENTORY_PAGE_SELECT_PRE_CATALOG = INVENTORY_PAGE_SELECT_WITH_PRODUCT_STUDIO.replace(
  /\n  mpi\.catalog_json,[\s\S]*mpi\.question_group_id,/,
  ''
)
const INVENTORY_PAGE_SELECT_PRE_IMAGE_LOC = INVENTORY_PAGE_SELECT_WITH_PRODUCT_STUDIO.replace(
  /\n  mpi\.image_localization_status,\n  mpi\.image_localization_language,\n  mpi\.image_localized_at,\n  mpi\.image_localization_error,/,
  ''
)
const INVENTORY_SHOP_SELECT_PRE_CATALOG = INVENTORY_SHOP_SELECT_WITH_PRODUCT_STUDIO.replace(
  /\n  mpi\.catalog_json,[\s\S]*mpi\.question_group_id,/,
  ''
)

/** Add-to-cart / variant modal — sizes/colors/price, not description/gallery/catalog blob. */
const INVENTORY_BUY_SELECT = INVENTORY_SHOP_SELECT_WITH_PRODUCT_STUDIO.replace(
  "  coalesce(mpi.description, '') as description,\n",
  "  ''::text as description,\n"
)
  .replace("  coalesce(mpi.consult_note, '') as consult_note,\n", "  ''::text as consult_note,\n")
  .replace("  coalesce(mpi.material_note, '') as material_note,\n", "  ''::text as material_note,\n")
  .replace(
    "  coalesce(mpi.material_detail_image_url, '') as material_detail_image_url,\n",
    "  ''::text as material_detail_image_url,\n"
  )
  .replace("  coalesce(mpi.real_use_image_url, '') as real_use_image_url,\n", "  ''::text as real_use_image_url,\n")
  .replace(
    "  coalesce(mpi.real_use_image_url_2, '') as real_use_image_url_2,\n",
    "  ''::text as real_use_image_url_2,\n"
  )
  .replace("  coalesce(mpi.product_video_url, '') as product_video_url,\n", "  ''::text as product_video_url,\n")
  .replace(
    "  coalesce(mpi.is_active, true) as is_active,\n",
    "  coalesce(mpi.is_active, true) as is_active,\n  coalesce(mpi.is_clearance, false) as is_clearance,\n"
  )
  .replace('  mpi.gallery_urls,\n', '  null::jsonb as gallery_urls,\n')
  .replace('  mpi.detail_image_urls,\n', '  null::jsonb as detail_image_urls,\n')
  .replace('  mpi.product_studio_meta,\n', '  null::jsonb as product_studio_meta,\n')
  .replace(
    '  mpi.catalog_json,\n',
    `  (
    select jsonb_build_object(
      'colors',
      coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'name', c->>'name',
          'img', c->>'img',
          'price', nullif(c->>'price', '')::numeric,
          'price_cny', nullif(c->>'price_cny', '')::numeric,
          'sku', nullif(c->>'sku', ''),
          'sku_code', nullif(c->>'sku_code', '')
        )))
        from jsonb_array_elements(
          case when jsonb_typeof(mpi.catalog_json->'colors') = 'array'
            then mpi.catalog_json->'colors' else '[]'::jsonb end
        ) c
      ), '[]'::jsonb)
    )
  ) as catalog_json,\n`
  )
  .replace('  mpi.product_info_json,\n', '  null::jsonb as product_info_json,\n')
  .replace('  mpi.features_json,\n', '  null::jsonb as features_json,\n')

async function runInventoryShopSelectWithFallback(
  sqlFromSelect: string,
  params: unknown[]
): Promise<PgInventoryRaw[]> {
  try {
    return await pgQuery<PgInventoryRaw>(`${INVENTORY_SHOP_SELECT_WITH_PRODUCT_STUDIO}\n${sqlFromSelect}`, params)
  } catch (e0) {
    if (isMissingCatalog188ColumnError(e0)) {
      try {
        return await pgQuery<PgInventoryRaw>(`${INVENTORY_SHOP_SELECT_PRE_CATALOG}\n${sqlFromSelect}`, params)
      } catch (e1) {
        if (!isMissingProductStudioColumnError(e1)) throw e1
      }
    } else if (!isMissingProductStudioColumnError(e0)) {
      throw e0
    }
  }
  try {
    return await pgQuery<PgInventoryRaw>(`${INVENTORY_SHOP_SELECT}\n${sqlFromSelect}`, params)
  } catch (e) {
    if (isMissingPriceAmountColumnError(e)) {
      return await pgQuery<PgInventoryRaw>(`${INVENTORY_SHOP_SELECT_PRE_PRICE_AMOUNT}\n${sqlFromSelect}`, params)
    }
    if (isMissingRemarketingIdColumnError(e) || isMissingInventoryStockQtyColumnError(e)) {
      return await pgQuery<PgInventoryRaw>(`${INVENTORY_SHOP_SELECT_LEGACY}\n${sqlFromSelect}`, params)
    }
    throw e
  }
}

async function runInventoryAdminListSelectWithFallback(
  sqlFromSelect: string,
  params: unknown[]
): Promise<PgInventoryRaw[]> {
  try {
    return await pgQuery<PgInventoryRaw>(`${INVENTORY_ADMIN_LIST_SELECT}\n${sqlFromSelect}`, params)
  } catch (e0) {
    let next: unknown = e0
    if (isMissingSourceStockStatusColumnError(next)) {
      try {
        return await pgQuery<PgInventoryRaw>(
          `${INVENTORY_ADMIN_LIST_SELECT_PRE_SOURCE_STOCK}\n${sqlFromSelect}`,
          params
        )
      } catch (e1) {
        next = e1
      }
    }
    if (isMissingImageLocalizationColumnError(next)) {
      try {
        return await pgQuery<PgInventoryRaw>(
          `${INVENTORY_ADMIN_LIST_SELECT_PRE_IMAGE_LOC}\n${sqlFromSelect}`,
          params
        )
      } catch (e2) {
        next = e2
      }
    }
    if (!isMissingCatalog188ColumnError(next) && !isMissingProductStudioColumnError(next)) {
      throw next
    }
  }
  return runInventoryShopSelectWithFallback(sqlFromSelect, params)
}

async function runInventorySelectWithStockQtyFallback(
  sqlFromSelect: string,
  params: unknown[]
): Promise<PgInventoryRaw[]> {
  try {
    return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT_WITH_PRODUCT_STUDIO}\n${sqlFromSelect}`, params)
  } catch (e0) {
    if (isMissingImageLocalizationColumnError(e0)) {
      try {
        return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT_PRE_IMAGE_LOC}\n${sqlFromSelect}`, params)
      } catch (eLoc) {
        if (isMissingCatalog188ColumnError(eLoc)) {
          try {
            return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT_PRE_CATALOG}\n${sqlFromSelect}`, params)
          } catch (e1) {
            if (!isMissingProductStudioColumnError(e1)) throw e1
          }
        } else if (!isMissingProductStudioColumnError(eLoc)) {
          throw eLoc
        }
      }
    } else if (isMissingCatalog188ColumnError(e0)) {
      try {
        return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT_PRE_CATALOG}\n${sqlFromSelect}`, params)
      } catch (e1) {
        if (!isMissingProductStudioColumnError(e1)) throw e1
      }
    } else if (!isMissingProductStudioColumnError(e0)) {
      throw e0
    }
  }
  try {
    return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT}\n${sqlFromSelect}`, params)
  } catch (e) {
    if (isMissingPriceAmountColumnError(e)) {
      return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT_PRE_PRICE_AMOUNT}\n${sqlFromSelect}`, params)
    }
    if (isMissingRemarketingIdColumnError(e)) {
      try {
        return await pgQuery<PgInventoryRaw>(
          `${INVENTORY_PAGE_SELECT_PRE_REMARKETING}\n${sqlFromSelect}`,
          params
        )
      } catch (e2) {
        if (!isMissingInventoryStockQtyColumnError(e2)) throw e2
        return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT_LEGACY}\n${sqlFromSelect}`, params)
      }
    }
    if (isMissingInventoryStockQtyColumnError(e)) {
      return await pgQuery<PgInventoryRaw>(`${INVENTORY_PAGE_SELECT_LEGACY}\n${sqlFromSelect}`, params)
    }
    throw e
  }
}

export type PartnerInventoryShopListQuery = {
  offset: number
  limit: number
  /** Text search on sku/name/description/price_hint. */
  q?: string
  /** Collection/tag keyword (same ILIKE fields as q). */
  collection?: string
  /** Prefer items that look discounted in price_hint / name. */
  sale?: boolean
  /** Hàng hoàn / thanh lý kho — remarketing_id kiểu 188 (`BASE/size`). */
  warehouse?: boolean
  /** Explicit inventory UUID list (collection curated). */
  ids?: string[]
  sort?: 'default' | 'newest' | 'name' | 'oldest' | 'views_desc' | 'random' | 'price_asc' | 'price_desc'
  randomSeed?: string
  minPrice?: number
  maxPrice?: number
  size?: string
  color?: string
  styleTag?: string
}

export type PartnerCategoryInventoryQuery = {
  offset: number
  limit: number
  categoryId: string
  sort?: 'newest' | 'oldest' | 'views_desc' | 'name' | 'price_asc' | 'price_desc' | 'random'
  /** Seed cho sort=random — ổn định khi phân trang. */
  randomSeed?: string
  /** W4.14 — gộp SP nhánh con (mặc định true, khớp 188 listing). */
  includeDescendants?: boolean
  /** W4.11 — khoảng giá (VND). Sản phẩm chưa có `price_amount` (chưa từng sửa/import lại từ W4.10) bị loại khỏi kết quả lọc giá — xem docs/188_BEHAVIOR_SPEC.md mục A.7. */
  minPrice?: number
  maxPrice?: number
  /** W4.11 fashion facets — match option JSON stored in description / stock_note. */
  size?: string
  color?: string
  /** Tag kiểu chuẩn 188 (`style_tag`) — ILIKE alias trên tên / style / catalog. */
  styleTag?: string
  /** L3 — lọc chất liệu (material_note), giống 188 category ladipage. */
  material?: string
}

const CATEGORY_SUBTREE_EXISTS_SQL = PARTNER_CATEGORY_SUBTREE_IN_SQL

const CATEGORY_DIRECT_EXISTS_SQL = PARTNER_CATEGORY_DIRECT_IN_SQL

async function selectPartnerInventoryIdsWithCountFromPg(
  whereSql: string,
  params: unknown[],
  orderBy: string,
  limit: number
): Promise<{ ids: string[]; count: number }> {
  const rows = await pgQuery<{ id: string; total: string | number }>(
    `select mpi.id::text as id, count(*) over() as total
     from public.messaging_partner_inventory mpi
     where ${whereSql}
     order by ${orderBy}
     limit $${params.length + 1}`,
    [...params, limit]
  )
  return {
    ids: rows.map((r) => String(r.id)),
    count: rows.length ? Number(rows[0]?.total) || 0 : 0,
  }
}

function asIdOnlyRows(ids: string[]): MessagingPartnerInventoryRow[] {
  return ids.map((id) => ({ id }) as MessagingPartnerInventoryRow)
}

function listingFacetFromQuery(query: {
  minPrice?: number
  maxPrice?: number
  size?: string
  color?: string
  styleTag?: string
}): PartnerListingFacetFilters {
  return {
    minPrice: typeof query.minPrice === 'number' && Number.isFinite(query.minPrice) ? query.minPrice : null,
    maxPrice: typeof query.maxPrice === 'number' && Number.isFinite(query.maxPrice) ? query.maxPrice : null,
    size: String(query.size ?? '').trim(),
    color: String(query.color ?? '').trim(),
    styleTag: String(query.styleTag ?? '').trim(),
  }
}

function appendListingFacetFilters(
  params: unknown[],
  conditions: string[],
  query: { minPrice?: number; maxPrice?: number; size?: string; color?: string; styleTag?: string }
): void {
  const f = listingFacetFromQuery(query)
  appendPartnerListingPriceFilter({
    params,
    conditions,
    minPrice: f.minPrice,
    maxPrice: f.maxPrice,
  })
  appendPartnerListingSizeColorFilters({
    params,
    conditions,
    size: f.size,
    color: f.color,
  })
  appendPartnerListingStyleTagFilter({
    params,
    conditions,
    styleTag: f.styleTag,
  })
}

/**
 * Trang sản phẩm theo danh mục (W4.9/W4.11/W4.14). Mặc định gộp nhánh con + sort mới nhất.
 * `null` = không pool hoặc lỗi — caller xử lý khi không có PG.
 */
export async function fetchPartnerInventoryPageByCategoryFromPg(
  partnerId: string,
  query: PartnerCategoryInventoryQuery
): Promise<{ rows: MessagingPartnerInventoryRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  const page = await fetchPartnerInventoryCategoryPageViaIdList(partnerId, query, false)
  return page as { rows: MessagingPartnerInventoryRow[]; count: number } | null
}

export async function fetchPartnerInventoryCardPageByCategoryFromPg(
  partnerId: string,
  query: PartnerCategoryInventoryQuery
): Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  return fetchPartnerInventoryCategoryPageViaIdList(partnerId, query, true) as Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null>
}

async function fetchPartnerInventoryCategoryPageViaIdList(
  partnerId: string,
  query: PartnerCategoryInventoryQuery,
  cardProjection: boolean
): Promise<{ rows: Array<MessagingPartnerInventoryRow | PartnerInventoryShopCardRow>; count: number } | null> {
  const off = Math.max(0, Math.floor(query.offset))
  const lim = Math.max(1, Math.min(96, Math.floor(query.limit)))
  const scopeKey = `cat:${query.categoryId.trim()}:${hashShopCachePayload(
    partnerListingIdListCachePayload({
      kind: 'cat',
      categoryId: query.categoryId,
      sort: query.sort ?? 'newest',
      minPrice: query.minPrice ?? null,
      maxPrice: query.maxPrice ?? null,
      size: query.size ?? '',
      color: query.color ?? '',
      styleTag: query.styleTag ?? '',
      material: query.material ?? '',
      descendants: query.includeDescendants !== false,
    })
  )}`
  const list = await withInventoryShopCache({
    partnerId,
    kind: 'ids',
    suffix: scopeKey,
    ttlSec: SHOP_ID_LIST_TTL_SEC,
    load: () =>
      loadPartnerIdListCachedLayerFromPg(partnerId, 'category', scopeKey, () =>
        fetchPartnerInventoryIdListByCategoryFromPgUncached(partnerId, query)
      ),
  })
  if (!list) return null
  const sliced = slicePartnerInventoryIdListPage(list, off, lim)
  if (sliced.beyondCachedIds) {
    return fetchPartnerInventoryPageByCategoryFromPgUncached(partnerId, query, cardProjection, false, sliced.count)
  }
  if (!sliced.ids.length) return { rows: [], count: sliced.count }
  const rows = cardProjection
    ? await fetchPartnerInventoryCardsByIdsInOrderFromPg(partnerId, sliced.ids)
    : await fetchPartnerInventoryRowsByIdsInOrderFromPg(partnerId, sliced.ids)
  if (!rows) return fetchPartnerInventoryPageByCategoryFromPgUncached(partnerId, query, cardProjection)
  return { rows, count: sliced.count }
}

async function fetchPartnerInventoryPageByCategoryFromPgUncached(
  partnerId: string,
  query: PartnerCategoryInventoryQuery,
  cardProjection = false,
  idsOnly = false,
  knownCount?: number
): Promise<{ rows: Array<MessagingPartnerInventoryRow | PartnerInventoryShopCardRow>; count: number } | null> {
  const off = idsOnly ? 0 : Math.max(0, Math.floor(query.offset))
  const cap = idsOnly ? SEARCH_ID_LIST_MAX : 96
  const lim = Math.max(1, Math.min(cap, Math.floor(query.limit)))
  const categoryId = query.categoryId.trim()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(categoryId)) {
    return { rows: [], count: 0 }
  }
  const params: unknown[] = [partnerId, categoryId]
  let orderBy = 'mpi.created_at desc nulls last, mpi.sort_order asc'
  if (query.sort === 'name') {
    orderBy = 'lower(mpi.name) asc, mpi.sort_order asc'
  } else if (query.sort === 'price_asc') {
    orderBy = 'mpi.price_amount asc nulls last, mpi.sort_order asc'
  } else if (query.sort === 'price_desc') {
    orderBy = 'mpi.price_amount desc nulls last, mpi.sort_order asc'
  } else if (query.sort === 'oldest') {
    orderBy = 'mpi.created_at asc nulls last, mpi.sort_order asc'
  } else if (query.sort === 'views_desc') {
    orderBy = 'coalesce(mpi.reviews_count, 0) desc, mpi.created_at desc nulls last'
  } else if (query.sort === 'random') {
    params.push(String(query.randomSeed || '0'))
    orderBy = `md5(mpi.id::text || $${params.length})`
  }

  const conditions = [
    'mpi.partner_id = $1::uuid',
    'coalesce(mpi.is_active, true) = true',
    query.includeDescendants === false ? CATEGORY_DIRECT_EXISTS_SQL : CATEGORY_SUBTREE_EXISTS_SQL,
  ]
  const minPrice = typeof query.minPrice === 'number' && Number.isFinite(query.minPrice) ? Math.max(0, query.minPrice) : null
  const maxPrice = typeof query.maxPrice === 'number' && Number.isFinite(query.maxPrice) ? Math.max(0, query.maxPrice) : null
  if (minPrice !== null) {
    params.push(minPrice)
    conditions.push(`mpi.price_amount >= $${params.length}::numeric`)
  }
  if (maxPrice !== null) {
    params.push(maxPrice)
    conditions.push(`mpi.price_amount <= $${params.length}::numeric`)
  }
  const size = String(query.size ?? '').trim().slice(0, 40)
  const color = String(query.color ?? '').trim().slice(0, 40)
  appendPartnerSizeOrColorJsonFilter({
    params,
    conditions,
    column: 'sizes_json',
    value: size,
    legacyColumn: 'description',
  })
  appendPartnerSizeOrColorJsonFilter({
    params,
    conditions,
    column: 'colors_json',
    value: color,
    legacyColumn: 'stock_note',
  })
  const material = String(query.material ?? '').trim().slice(0, 200)
  if (material) {
    params.push(material.toLowerCase())
    conditions.push(`lower(trim(coalesce(mpi.material_note, ''))) = $${params.length}`)
  }
  const styleTag = String(query.styleTag ?? '').trim().slice(0, 40)
  const { styleTagFilterAliases } = await import('@/lib/partner-website/shop/partner-shop-style-tags')
  const styleAliases = styleTagFilterAliases(styleTag).map((a) => `%${a.toLowerCase()}%`).filter(Boolean)
  const applyStyleHaystack = (includeCatalog: boolean) => {
    if (!styleAliases.length) return
    params.push(styleAliases)
    const haystack = includeCatalog
      ? `lower(
          coalesce(mpi.name, '') || ' ' ||
          coalesce(mpi.description, '') || ' ' ||
          coalesce(mpi.material_note, '') || ' ' ||
          coalesce(mpi.style, '') || ' ' ||
          coalesce(mpi.catalog_json::text, '') || ' ' ||
          coalesce(mpi.product_info_json::text, '') || ' ' ||
          coalesce(mpi.features_json::text, '') || ' ' ||
          coalesce(mpi.category_l1, '') || ' ' ||
          coalesce(mpi.category_l2, '') || ' ' ||
          coalesce(mpi.category_l3, '')
        )`
      : `lower(
          coalesce(mpi.name, '') || ' ' ||
          coalesce(mpi.description, '') || ' ' ||
          coalesce(mpi.material_note, '')
        )`
    conditions.push(`${haystack} like any($${params.length}::text[])`)
  }
  applyStyleHaystack(true)
  const where = conditions.join(' and ')

  try {
    if (idsOnly) {
      const counted = await selectPartnerInventoryIdsWithCountFromPg(where, params, orderBy, lim)
      return { count: counted.count, rows: asIdOnlyRows(counted.ids) }
    }
    const count =
      knownCount == null
        ? Number(
            (
              await pgQueryOne<{ c: number }>(
                `select count(*)::int as c from public.messaging_partner_inventory mpi where ${where}`,
                params
              )
            )?.c
          ) || 0
        : knownCount
    const limitIdx = params.length + 1
    const offsetIdx = params.length + 2
    const rows = await (cardProjection ? runInventoryCardSelectWithFallback : runInventoryShopSelectWithFallback)(
      `where ${where}
       order by ${orderBy}
       limit $${limitIdx} offset $${offsetIdx}`,
      [...params, lim, off]
    )
    return {
      count,
      rows: cardProjection
        ? (rows as PgInventoryCardRaw[]).map(mapPgInventoryCardRow)
        : (rows as PgInventoryRaw[]).map(mapPgInventoryRow),
    }
  } catch (e) {
    if (isMissingInventoryTableError(e)) return { rows: [], count: 0 }
    if (styleAliases.length && isMissingCatalog188ColumnError(e)) {
      conditions.pop()
      params.pop()
      applyStyleHaystack(false)
      const fallbackWhere = conditions.join(' and ')
      try {
        if (idsOnly) {
          const counted = await selectPartnerInventoryIdsWithCountFromPg(fallbackWhere, params, orderBy, lim)
          return { count: counted.count, rows: asIdOnlyRows(counted.ids) }
        }
        const count =
          knownCount == null
            ? Number(
                (
                  await pgQueryOne<{ c: number }>(
                    `select count(*)::int as c from public.messaging_partner_inventory mpi where ${fallbackWhere}`,
                    params
                  )
                )?.c
              ) || 0
            : knownCount
        const limitIdx = params.length + 1
        const offsetIdx = params.length + 2
        const rows = await (cardProjection ? runInventoryCardSelectWithFallback : runInventoryShopSelectWithFallback)(
          `where ${fallbackWhere}
           order by ${orderBy}
           limit $${limitIdx} offset $${offsetIdx}`,
          [...params, lim, off]
        )
        return {
          count,
          rows: cardProjection
            ? (rows as PgInventoryCardRaw[]).map(mapPgInventoryCardRow)
            : (rows as PgInventoryRaw[]).map(mapPgInventoryRow),
        }
      } catch (e2) {
        if (isMissingInventoryTableError(e2)) return { rows: [], count: 0 }
        console.warn('[fetchPartnerInventoryPageByCategoryFromPg]', e2)
        return null
      }
    }
    console.warn('[fetchPartnerInventoryPageByCategoryFromPg]', e)
    return null
  }
}

async function fetchPartnerInventoryIdListByCategoryFromPgUncached(
  partnerId: string,
  query: PartnerCategoryInventoryQuery
): Promise<PartnerInventoryIdList | null> {
  const page = await fetchPartnerInventoryPageByCategoryFromPgUncached(
    partnerId,
    { ...query, offset: 0, limit: SEARCH_ID_LIST_MAX, randomSeed: query.sort === 'random' ? '' : query.randomSeed },
    false,
    true
  )
  if (!page) return null
  return { ids: page.rows.map((r) => r.id), count: page.count }
}

export type PartnerCategoryMaterialCount = { material: string; count: number }

/** L3 — chất liệu có trong danh mục (giống 188 GET /admin/ladipages/materials). */
export async function listPartnerCategoryMaterialsFromPg(
  partnerId: string,
  categoryId: string
): Promise<PartnerCategoryMaterialCount[]> {
  if (!isPgConfigured()) return []
  const cid = categoryId.trim()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cid)) return []
  try {
    const rows = await pgQuery<{ material: string; count: number }>(
      `select trim(mpi.material_note) as material, count(*)::int as count
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and trim(coalesce(mpi.material_note, '')) <> ''
         and ${PARTNER_CATEGORY_DIRECT_IN_SQL}
       group by 1
       order by count desc, material asc
       limit 80`,
      [partnerId, cid]
    )
    return rows
      .map((r) => ({ material: String(r.material ?? '').trim(), count: Number(r.count) || 0 }))
      .filter((r) => r.material)
  } catch (e) {
    console.warn('[listPartnerCategoryMaterialsFromPg]', e)
    return []
  }
}

export type { PartnerCategoryFacetCounts }

async function fetchPartnerCategoryL1NameFromPg(partnerId: string, categoryId: string): Promise<string> {
  try {
    const row = await pgQueryOne<{ name: string; path: string; depth: number }>(
      `select name, path, depth from public.messaging_partner_categories
       where id = $1::uuid`,
      [categoryId]
    )
    if (!row) return ''
    if ((row.depth ?? 1) <= 1) return String(row.name ?? '').trim()
    const l1Path = String(row.path ?? '').split('/').filter(Boolean)[0] || ''
    if (!l1Path) return String(row.name ?? '').trim()
    const l1 = await pgQueryOne<{ name: string }>(
      `select name from public.messaging_partner_categories
       where path = $1
       limit 1`,
      [l1Path]
    )
    return String(l1?.name ?? row.name ?? '').trim()
  } catch {
    return ''
  }
}

/** Facet gốc danh mục — SQL aggregate toàn bộ nhánh, Redis L1 + PG L2. Không LIMIT 500. */
export async function fetchPartnerCategoryFacetCountsFromPg(
  partnerId: string,
  categoryId: string,
  filters?: PartnerListingFacetFilters | null
): Promise<PartnerCategoryFacetCounts | null> {
  if (!isPgConfigured()) return null
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(categoryId)) {
    return emptyFacetCounts()
  }
  try {
    if (partnerListingFacetFiltersActive(filters)) {
      const listingL1 = await fetchPartnerCategoryL1NameFromPg(partnerId, categoryId)
      return computePartnerDependentFacetsFromPg(
        partnerId,
        { kind: 'category', categoryId, listingL1 },
        filters || {}
      )
    }
    return await withInventoryShopCache({
      partnerId,
      kind: 'facet',
      suffix: `cat:${categoryId}`,
      ttlSec: SHOP_FACET_TTL_SEC,
      load: async () => {
        const listingL1 = await fetchPartnerCategoryL1NameFromPg(partnerId, categoryId)
        return loadPartnerFacetSnapshotCachedLayerFromPg(partnerId, 'category', categoryId, () =>
          computePartnerCategoryFacetSnapshotFromPg(partnerId, categoryId, listingL1)
        )
      },
    })
  } catch (e) {
    console.warn('[fetchPartnerCategoryFacetCountsFromPg]', e)
    return null
  }
}

/** W4.11 — min/max `price_amount` trong 1 danh mục, cho UI hiển thị khoảng giá gợi ý. */
export async function fetchPartnerCategoryPriceRangeFromPg(
  partnerId: string,
  categoryId: string
): Promise<{ min: number; max: number } | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ min_price: string | number | null; max_price: string | number | null }>(
      `select min(mpi.price_amount) as min_price, max(mpi.price_amount) as max_price
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and mpi.price_amount is not null
         and ${CATEGORY_SUBTREE_EXISTS_SQL}`,
      [partnerId, categoryId]
    )
    if (!row || row.min_price == null || row.max_price == null) return null
    return { min: Number(row.min_price), max: Number(row.max_price) }
  } catch (e) {
    if (isMissingInventoryTableError(e)) return null
    console.warn('[fetchPartnerCategoryPriceRangeFromPg]', e)
    return null
  }
}

/**
 * Trang inventory active + tổng số (Postgres). `null` = không pool hoặc lỗi — caller xử lý khi không có PG.
 */
export async function fetchPartnerInventoryActivePageWithCountFromPg(
  partnerId: string,
  offset: number,
  limit: number
): Promise<{ rows: MessagingPartnerInventoryRow[]; count: number } | null> {
  return fetchPartnerInventoryShopPageFromPg(partnerId, { offset, limit, sort: 'default' })
}

/** COUNT kho active — không kéo hàng, dùng badge dashboard. */
export async function fetchPartnerInventoryActiveCountFromPg(partnerId: string): Promise<number | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ c: number }>(
      `select count(*)::int as c
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true`,
      [partnerId]
    )
    return Math.max(0, Number(row?.c) || 0)
  } catch (e) {
    if (isMissingInventoryTableError(e)) return 0
    console.warn('[fetchPartnerInventoryActiveCountFromPg]', e)
    return null
  }
}

const ADMIN_LIST_PAGE_MAX = 120

/**
 * Trang Kho hàng dashboard: COUNT + hàng gọn (không mô tả/catalog). Không dùng trần 48 của listing shop.
 */
export async function fetchPartnerInventoryAdminListPageFromPg(
  partnerId: string,
  offset: number,
  limit: number
): Promise<{ rows: MessagingPartnerInventoryRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  const off = Math.max(0, Math.floor(offset))
  const lim = Math.max(1, Math.min(ADMIN_LIST_PAGE_MAX, Math.floor(limit)))
  try {
    const counted = await pgQueryOne<{ c: number }>(
      `select count(*)::int as c
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true`,
      [partnerId]
    )
    const count = Math.max(0, Number(counted?.c) || 0)
    if (count === 0) return { rows: [], count: 0 }
    const idRows = await pgQuery<{ id: string }>(
      `select mpi.id::text as id
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
       order by mpi.sort_order asc, mpi.created_at desc nulls last
       limit $2::int offset $3::int`,
      [partnerId, lim, off]
    )
    const ids = idRows.map((r) => r.id).filter(Boolean)
    if (!ids.length) return { rows: [], count }
    const rows = await runInventoryAdminListSelectWithFallback(
      `where mpi.partner_id = $1::uuid and mpi.id = any($2::uuid[])
       order by array_position($2::uuid[], mpi.id)`,
      [partnerId, ids]
    )
    return { rows: rows.map(mapPgInventoryRow), count }
  } catch (e) {
    if (isMissingInventoryTableError(e)) return { rows: [], count: 0 }
    console.warn('[fetchPartnerInventoryAdminListPageFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryActiveCardPageWithCountFromPg(
  partnerId: string,
  offset: number,
  limit: number
): Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null> {
  return fetchPartnerInventoryShopCardPageFromPg(partnerId, { offset, limit, sort: 'default' })
}

function shopListHasExplicitIds(query: PartnerInventoryShopListQuery): boolean {
  return (query.ids ?? []).some((id) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.trim())
  )
}

/**
 * Shop catalog page with optional filters (search / collection / sale / ids / sort).
 */
export async function fetchPartnerInventoryShopPageFromPg(
  partnerId: string,
  query: PartnerInventoryShopListQuery
): Promise<{ rows: MessagingPartnerInventoryRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  if (shopListHasExplicitIds(query)) {
    const off = Math.max(0, Math.floor(query.offset))
    const lim = Math.max(1, Math.min(48, Math.floor(query.limit)))
    const cached = await withInventoryShopCache({
      partnerId,
      kind: 'shop',
      suffix: hashShopCachePayload({
        off,
        lim,
        q: query.q ?? '',
        collection: query.collection ?? '',
        sale: Boolean(query.sale),
        warehouse: Boolean(query.warehouse),
        ids: query.ids ?? [],
        sort: query.sort ?? 'default',
        minPrice: query.minPrice ?? null,
        maxPrice: query.maxPrice ?? null,
        size: query.size ?? '',
        color: query.color ?? '',
        styleTag: query.styleTag ?? '',
      }),
      ttlSec: SHOP_LIST_TTL_SEC,
      load: () => fetchPartnerInventoryShopPageFromPgUncached(partnerId, query),
    })
    return cached as { rows: MessagingPartnerInventoryRow[]; count: number } | null
  }
  return fetchPartnerInventoryShopPageViaIdList(partnerId, query, false) as Promise<{
    rows: MessagingPartnerInventoryRow[]
    count: number
  } | null>
}

export async function fetchPartnerInventoryShopCardPageFromPg(
  partnerId: string,
  query: PartnerInventoryShopListQuery
): Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  if (shopListHasExplicitIds(query)) {
    const off = Math.max(0, Math.floor(query.offset))
    const lim = Math.max(1, Math.min(48, Math.floor(query.limit)))
    return withInventoryShopCache({
      partnerId,
      kind: 'shop',
      suffix: `card:${hashShopCachePayload({
        off,
        lim,
        q: query.q ?? '',
        collection: query.collection ?? '',
        sale: Boolean(query.sale),
        warehouse: Boolean(query.warehouse),
        ids: query.ids ?? [],
        sort: query.sort ?? 'default',
        minPrice: query.minPrice ?? null,
        maxPrice: query.maxPrice ?? null,
        size: query.size ?? '',
        color: query.color ?? '',
        styleTag: query.styleTag ?? '',
      })}`,
      ttlSec: SHOP_LIST_TTL_SEC,
      load: () => fetchPartnerInventoryShopCardPageFromPgUncached(partnerId, query),
    })
  }
  return fetchPartnerInventoryShopPageViaIdList(partnerId, query, true) as Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null>
}

async function fetchPartnerInventoryShopPageViaIdList(
  partnerId: string,
  query: PartnerInventoryShopListQuery,
  cardProjection: boolean
): Promise<{ rows: Array<MessagingPartnerInventoryRow | PartnerInventoryShopCardRow>; count: number } | null> {
  const off = Math.max(0, Math.floor(query.offset))
  const lim = Math.max(1, Math.min(48, Math.floor(query.limit)))
  const scopeKey = `shop:${hashShopCachePayload(
    partnerListingIdListCachePayload({
      kind: 'shop',
      q: query.q,
      collection: query.collection,
      sort: query.sort ?? 'default',
      sale: Boolean(query.sale),
      warehouse: Boolean(query.warehouse),
      minPrice: query.minPrice ?? null,
      maxPrice: query.maxPrice ?? null,
      size: query.size ?? '',
      color: query.color ?? '',
      styleTag: query.styleTag ?? '',
    })
  )}`
  const list = await withInventoryShopCache({
    partnerId,
    kind: 'ids',
    suffix: scopeKey,
    ttlSec: SHOP_ID_LIST_TTL_SEC,
    load: () =>
      loadPartnerIdListCachedLayerFromPg(partnerId, 'shop', scopeKey, () =>
        fetchPartnerInventoryIdListByShopFromPgUncached(partnerId, query)
      ),
  })
  if (!list) return null
  const sliced = slicePartnerInventoryIdListPage(list, off, lim)
  if (sliced.beyondCachedIds) {
    return fetchPartnerInventoryShopPageFromPgUncached(partnerId, query, cardProjection, false, sliced.count)
  }
  if (!sliced.ids.length) return { rows: [], count: sliced.count }
  const rows = cardProjection
    ? await fetchPartnerInventoryCardsByIdsInOrderFromPg(partnerId, sliced.ids)
    : await fetchPartnerInventoryRowsByIdsInOrderFromPg(partnerId, sliced.ids)
  if (!rows) return fetchPartnerInventoryShopPageFromPgUncached(partnerId, query, cardProjection)
  return { rows, count: sliced.count }
}

async function fetchPartnerInventoryIdListByShopFromPgUncached(
  partnerId: string,
  query: PartnerInventoryShopListQuery
): Promise<PartnerInventoryIdList | null> {
  const page = await fetchPartnerInventoryShopPageFromPgUncached(
    partnerId,
    { ...query, offset: 0, limit: SEARCH_ID_LIST_MAX, ids: undefined },
    false,
    true
  )
  if (!page) return null
  return { ids: page.rows.map((r) => r.id), count: page.count }
}

async function fetchPartnerInventoryShopCardPageFromPgUncached(
  partnerId: string,
  query: PartnerInventoryShopListQuery
): Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null> {
  const page = await fetchPartnerInventoryShopPageFromPgUncached(partnerId, query, true)
  return page as { rows: PartnerInventoryShopCardRow[]; count: number } | null
}

async function fetchPartnerInventoryShopPageFromPgUncached(
  partnerId: string,
  query: PartnerInventoryShopListQuery,
  cardProjection = false,
  idsOnly = false,
  knownCount?: number
): Promise<{ rows: Array<MessagingPartnerInventoryRow | PartnerInventoryShopCardRow>; count: number } | null> {
  const off = idsOnly ? 0 : Math.max(0, Math.floor(query.offset))
  const cap = idsOnly ? SEARCH_ID_LIST_MAX : 48
  const lim = Math.max(1, Math.min(cap, Math.floor(query.limit)))
  const q = String(query.q ?? '').trim().slice(0, 80)
  const collection = String(query.collection ?? '').trim().slice(0, 80)
  const ids = (query.ids ?? [])
    .map((id) => id.trim())
    .filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    .slice(0, 48)
  const sort =
    query.sort === 'newest' ||
    query.sort === 'name' ||
    query.sort === 'oldest' ||
    query.sort === 'views_desc' ||
    query.sort === 'random' ||
    query.sort === 'price_asc' ||
    query.sort === 'price_desc'
      ? query.sort
      : 'default'

  const conditions = ['mpi.partner_id = $1::uuid', 'coalesce(mpi.is_active, true) = true']
  const filterParams: unknown[] = [partnerId]

  if (ids.length) {
    filterParams.push(ids)
    conditions.push(`mpi.id = any($${filterParams.length}::uuid[])`)
  }

  const textToken = (q || collection).replace(/[%_]/g, '')
  if (textToken) {
    filterParams.push(`%${textToken}%`)
    const p = `$${filterParams.length}`
    conditions.push(
      `(coalesce(mpi.sku, '') ilike ${p}
        or coalesce(mpi.name, '') ilike ${p}
        or coalesce(mpi.description, '') ilike ${p}
        or coalesce(mpi.price_hint, '') ilike ${p}
        or coalesce(mpi.consult_note, '') ilike ${p})`
    )
  }

  if (query.sale) {
    conditions.push(
      `(coalesce(mpi.price_hint, '') ~* '(%|sale|giảm|giam|-\\s*\\d)'
        or coalesce(mpi.name, '') ~* '(sale|giảm|giam|flash)')`
    )
  }

  if (query.warehouse) {
    conditions.push(PARTNER_SHOP_WAREHOUSE_SQL)
  }

  appendListingFacetFilters(filterParams, conditions, query)

  const where = conditions.join(' and ')
  let orderBy = 'mpi.sort_order asc'
  const selectParams = [...filterParams]
  if (sort === 'newest') {
    orderBy = 'mpi.created_at desc nulls last, mpi.sort_order asc'
  } else if (sort === 'name') {
    orderBy = 'lower(mpi.name) asc, mpi.sort_order asc'
  } else if (sort === 'oldest') {
    orderBy = 'mpi.created_at asc nulls last, mpi.sort_order asc'
  } else if (sort === 'views_desc') {
    orderBy = 'coalesce(mpi.reviews_count, 0) desc, mpi.created_at desc nulls last'
  } else if (sort === 'price_asc') {
    orderBy = 'mpi.price_amount asc nulls last, mpi.sort_order asc'
  } else if (sort === 'price_desc') {
    orderBy = 'mpi.price_amount desc nulls last, mpi.sort_order asc'
  } else if (sort === 'random') {
    selectParams.push(String(query.randomSeed || '0'))
    orderBy = `md5(mpi.id::text || $${selectParams.length})`
  } else if (ids.length) {
    selectParams.push(ids)
    orderBy = `array_position($${selectParams.length}::uuid[], mpi.id) nulls last, mpi.sort_order asc`
  }

  try {
    if (idsOnly) {
      const counted = await selectPartnerInventoryIdsWithCountFromPg(where, selectParams, orderBy, lim)
      return { count: counted.count, rows: asIdOnlyRows(counted.ids) }
    }
    const count =
      knownCount == null
        ? Number(
            (
              await pgQueryOne<{ c: number }>(
                `select count(*)::int as c
                 from public.messaging_partner_inventory mpi
                 where ${where}`,
                filterParams
              )
            )?.c
          ) || 0
        : knownCount

    const limitIdx = selectParams.length + 1
    const offsetIdx = selectParams.length + 2
    const rows = await (cardProjection ? runInventoryCardSelectWithFallback : runInventoryShopSelectWithFallback)(
      `where ${where}
       order by ${orderBy}
       limit $${limitIdx} offset $${offsetIdx}`,
      [...selectParams, lim, off]
    )
    return {
      count,
      rows: cardProjection
        ? (rows as PgInventoryCardRaw[]).map(mapPgInventoryCardRow)
        : (rows as PgInventoryRaw[]).map(mapPgInventoryRow),
    }
  } catch (e) {
    if (isMissingInventoryTableError(e)) {
      return { rows: [], count: 0 }
    }
    console.warn('[fetchPartnerInventoryShopPageFromPg]', e)
    return null
  }
}

export type PartnerTextSearchInventoryQuery = {
  offset: number
  limit: number
  q: string
  sort?: PartnerCategoryInventoryQuery['sort']
  randomSeed?: string
  minPrice?: number
  maxPrice?: number
  size?: string
  color?: string
  styleTag?: string
}

/**
 * Listing `/?q=` kiểu 188: mọi từ ILIKE trên search_document (không mô tả).
 * `null` = không pool / lỗi.
 */
export async function fetchPartnerInventoryPageByTextSearchFromPg(
  partnerId: string,
  query: PartnerTextSearchInventoryQuery
): Promise<{ rows: MessagingPartnerInventoryRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  const words = tokenizePartnerTextSearch(query.q)
  if (!words.length) return { rows: [], count: 0 }
  return fetchPartnerInventoryTextSearchPageViaIdList(partnerId, query, words, false) as Promise<{
    rows: MessagingPartnerInventoryRow[]
    count: number
  } | null>
}

export async function fetchPartnerInventoryCardPageByTextSearchFromPg(
  partnerId: string,
  query: PartnerTextSearchInventoryQuery
): Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  const words = tokenizePartnerTextSearch(query.q)
  if (!words.length) return { rows: [], count: 0 }
  return fetchPartnerInventoryTextSearchPageViaIdList(partnerId, query, words, true) as Promise<{ rows: PartnerInventoryShopCardRow[]; count: number } | null>
}

async function fetchPartnerInventoryTextSearchPageViaIdList(
  partnerId: string,
  query: PartnerTextSearchInventoryQuery,
  words: string[],
  cardProjection: boolean
): Promise<{ rows: Array<MessagingPartnerInventoryRow | PartnerInventoryShopCardRow>; count: number } | null> {
  const off = Math.max(0, Math.floor(query.offset))
  const lim = Math.max(1, Math.min(96, Math.floor(query.limit)))
  const list = await withInventoryShopCache({
    partnerId,
    kind: 'ids',
    suffix: `text:${hashShopCachePayload(
      partnerListingIdListCachePayload({
        kind: 'text',
        q: words.join(' '),
        sort: query.sort ?? 'random',
        minPrice: query.minPrice ?? null,
        maxPrice: query.maxPrice ?? null,
        size: query.size ?? '',
        color: query.color ?? '',
        styleTag: query.styleTag ?? '',
      })
    )}`,
    ttlSec: SHOP_ID_LIST_TTL_SEC,
    load: () => fetchPartnerInventoryIdListByTextSearchFromPgUncached(partnerId, query, words),
  })
  if (!list) return null
  const sliced = slicePartnerInventoryIdListPage(list, off, lim)
  if (sliced.beyondCachedIds) {
    return fetchPartnerInventoryPageByTextSearchFromPgUncached(partnerId, query, words, cardProjection, false, sliced.count)
  }
  if (!sliced.ids.length) return { rows: [], count: sliced.count }
  const rows = cardProjection
    ? await fetchPartnerInventoryCardsByIdsInOrderFromPg(partnerId, sliced.ids)
    : await fetchPartnerInventoryRowsByIdsInOrderFromPg(partnerId, sliced.ids)
  if (!rows) return fetchPartnerInventoryPageByTextSearchFromPgUncached(partnerId, query, words, cardProjection)
  return { rows, count: sliced.count }
}

async function fetchPartnerInventoryIdListByTextSearchFromPgUncached(
  partnerId: string,
  query: PartnerTextSearchInventoryQuery,
  words: string[]
): Promise<PartnerInventoryIdList | null> {
  const page = await fetchPartnerInventoryPageByTextSearchFromPgUncached(
    partnerId,
    { ...query, offset: 0, limit: SEARCH_ID_LIST_MAX, randomSeed: query.sort === 'random' || !query.sort ? '' : query.randomSeed },
    words,
    false,
    true
  )
  if (!page) return null
  return { ids: page.rows.map((r) => r.id), count: page.count }
}

async function fetchPartnerInventoryPageByTextSearchFromPgUncached(
  partnerId: string,
  query: PartnerTextSearchInventoryQuery,
  words: string[],
  cardProjection = false,
  idsOnly = false,
  knownCount?: number
): Promise<{ rows: Array<MessagingPartnerInventoryRow | PartnerInventoryShopCardRow>; count: number } | null> {
  const off = idsOnly ? 0 : Math.max(0, Math.floor(query.offset))
  const cap = idsOnly ? SEARCH_ID_LIST_MAX : 96
  const lim = Math.max(1, Math.min(cap, Math.floor(query.limit)))
  const params: unknown[] = [partnerId]
  const useRandomSort = query.sort === 'random' || !query.sort
  let orderBy = 'mpi.created_at desc nulls last, mpi.sort_order asc'
  if (query.sort === 'name') {
    orderBy = 'lower(mpi.name) asc, mpi.sort_order asc'
  } else if (query.sort === 'price_asc') {
    orderBy = 'mpi.price_amount asc nulls last, mpi.sort_order asc'
  } else if (query.sort === 'price_desc') {
    orderBy = 'mpi.price_amount desc nulls last, mpi.sort_order asc'
  } else if (query.sort === 'oldest') {
    orderBy = 'mpi.created_at asc nulls last, mpi.sort_order asc'
  } else if (query.sort === 'views_desc') {
    orderBy = 'coalesce(mpi.reviews_count, 0) desc, mpi.created_at desc nulls last'
  } else if (query.sort === 'newest') {
    orderBy = 'mpi.created_at desc nulls last, mpi.sort_order asc'
  }

  const conditions = ['mpi.partner_id = $1::uuid', 'coalesce(mpi.is_active, true) = true']

  const pushWordFilters = (haystack: string) => {
    for (const w of words) {
      params.push(`%${escapeIlikeToken(w.toLowerCase())}%`)
      conditions.push(`${haystack} ilike $${params.length} escape chr(92)`)
    }
  }
  pushWordFilters(PARTNER_SEARCH_DOCUMENT_HAYSTACK_SQL)

  const minPrice = typeof query.minPrice === 'number' && Number.isFinite(query.minPrice) ? Math.max(0, query.minPrice) : null
  const maxPrice = typeof query.maxPrice === 'number' && Number.isFinite(query.maxPrice) ? Math.max(0, query.maxPrice) : null
  if (minPrice !== null) {
    params.push(minPrice)
    conditions.push(`mpi.price_amount >= $${params.length}::numeric`)
  }
  if (maxPrice !== null) {
    params.push(maxPrice)
    conditions.push(`mpi.price_amount <= $${params.length}::numeric`)
  }
  const size = String(query.size ?? '').trim().slice(0, 40)
  const color = String(query.color ?? '').trim().slice(0, 40)
  appendPartnerSizeOrColorJsonFilter({
    params,
    conditions,
    column: 'sizes_json',
    value: size,
    legacyColumn: 'description',
  })
  appendPartnerSizeOrColorJsonFilter({
    params,
    conditions,
    column: 'colors_json',
    value: color,
    legacyColumn: 'stock_note',
  })
  const styleTag = String(query.styleTag ?? '').trim().slice(0, 40)
  const { styleTagFilterAliases } = await import('@/lib/partner-website/shop/partner-shop-style-tags')
  const styleAliases = styleTagFilterAliases(styleTag).map((a) => `%${a.toLowerCase()}%`).filter(Boolean)
  const applyStyleHaystack = (includeCatalog: boolean) => {
    if (!styleAliases.length) return
    params.push(styleAliases)
    const haystack = includeCatalog
      ? `lower(
          coalesce(mpi.name, '') || ' ' ||
          coalesce(mpi.material_note, '') || ' ' ||
          coalesce(mpi.style, '') || ' ' ||
          coalesce(mpi.catalog_json::text, '') || ' ' ||
          coalesce(mpi.product_info_json::text, '') || ' ' ||
          coalesce(mpi.features_json::text, '') || ' ' ||
          coalesce(mpi.category_l1, '') || ' ' ||
          coalesce(mpi.category_l2, '') || ' ' ||
          coalesce(mpi.category_l3, '')
        )`
      : `lower(coalesce(mpi.name, '') || ' ' || coalesce(mpi.material_note, ''))`
    conditions.push(`${haystack} like any($${params.length}::text[])`)
  }
  applyStyleHaystack(true)

  const run = async (whereSql: string, bind: unknown[]) => {
    const selectBind = [...bind]
    let selectOrder = orderBy
    if (useRandomSort) {
      selectBind.push(String(query.randomSeed || '0'))
      selectOrder = `md5(mpi.id::text || $${selectBind.length})`
    }
    if (idsOnly) {
      const counted = await selectPartnerInventoryIdsWithCountFromPg(whereSql, selectBind, selectOrder, lim)
      return { count: counted.count, rows: asIdOnlyRows(counted.ids) }
    }
    const count =
      knownCount == null
        ? Number(
            (
              await pgQueryOne<{ c: number }>(
                `select count(*)::int as c from public.messaging_partner_inventory mpi where ${whereSql}`,
                bind
              )
            )?.c
          ) || 0
        : knownCount
    const limitIdx = selectBind.length + 1
    const offsetIdx = selectBind.length + 2
    const rows = await (cardProjection ? runInventoryCardSelectWithFallback : runInventoryShopSelectWithFallback)(
      `where ${whereSql}
       order by ${selectOrder}
       limit $${limitIdx} offset $${offsetIdx}`,
      [...selectBind, lim, off]
    )
    return {
      count,
      rows: cardProjection
        ? (rows as PgInventoryCardRaw[]).map(mapPgInventoryCardRow)
        : (rows as PgInventoryRaw[]).map(mapPgInventoryRow),
    }
  }

  try {
    return await run(conditions.join(' and '), params)
  } catch (e) {
    if (isMissingInventoryTableError(e)) return { rows: [], count: 0 }
    const pgCode = e && typeof e === 'object' ? String((e as { code?: string }).code ?? '') : ''
    const missingSearchColumn =
      isMissingCatalog188ColumnError(e) ||
      isMissingProductStudioColumnError(e) ||
      isMissingRemarketingIdColumnError(e) ||
      pgCode === '42703'
    if (missingSearchColumn) {
      const fallbackParams: unknown[] = [partnerId]
      const fallbackConditions = ['mpi.partner_id = $1::uuid', 'coalesce(mpi.is_active, true) = true']
      for (const w of words) {
        fallbackParams.push(`%${escapeIlikeToken(w.toLowerCase())}%`)
        fallbackConditions.push(`${PARTNER_TEXT_SEARCH_DOCUMENT_SQL_FALLBACK} ilike $${fallbackParams.length} escape chr(92)`)
      }
      try {
        return await run(fallbackConditions.join(' and '), fallbackParams)
      } catch (e2) {
        if (isMissingInventoryTableError(e2)) return { rows: [], count: 0 }
        console.warn('[fetchPartnerInventoryPageByTextSearchFromPg]', e2)
        return null
      }
    }
    if (styleAliases.length && isMissingCatalog188ColumnError(e)) {
      conditions.pop()
      params.pop()
      applyStyleHaystack(false)
      try {
        return await run(conditions.join(' and '), params)
      } catch (e2) {
        console.warn('[fetchPartnerInventoryPageByTextSearchFromPg]', e2)
        return null
      }
    }
    console.warn('[fetchPartnerInventoryPageByTextSearchFromPg]', e)
    return null
  }
}

/**
 * Facet size/màu/kiểu cho tập kết quả `q` — SQL aggregate toàn bộ hit, Redis L1 + PG L2.
 */
export async function fetchPartnerTextSearchFacetCountsFromPg(
  partnerId: string,
  q: string,
  filters?: PartnerListingFacetFilters | null
): Promise<PartnerCategoryFacetCounts | null> {
  if (!isPgConfigured()) return null
  const words = tokenizePartnerTextSearch(q)
  if (!words.length) return emptyFacetCounts()
  const scopeKey = words.join(' ').toLowerCase()
  try {
    if (partnerListingFacetFiltersActive(filters)) {
      return computePartnerDependentFacetsFromPg(partnerId, { kind: 'search_q', q }, filters || {})
    }
    return await withInventoryShopCache({
      partnerId,
      kind: 'facet',
      suffix: `q:${hashShopCachePayload(scopeKey)}`,
      ttlSec: SHOP_FACET_TTL_SEC,
      load: () =>
        loadPartnerFacetSnapshotCachedLayerFromPg(partnerId, 'search_q', scopeKey, () =>
          computePartnerTextSearchFacetSnapshotFromPg(partnerId, q)
        ),
    })
  } catch (e) {
    if (isMissingInventoryTableError(e)) return emptyFacetCounts()
    console.warn('[fetchPartnerTextSearchFacetCountsFromPg]', e)
    return null
  }
}

export async function fetchPartnerShopListFacetCountsFromPg(
  partnerId: string,
  query: Pick<PartnerInventoryShopListQuery, 'warehouse' | 'sale' | 'collection' | 'q' | 'minPrice' | 'maxPrice' | 'size' | 'color' | 'styleTag'>
): Promise<PartnerCategoryFacetCounts | null> {
  if (!isPgConfigured()) return null
  const scope: PartnerListingFacetScope = {
    kind: 'shop',
    warehouse: Boolean(query.warehouse),
    sale: Boolean(query.sale),
    collection: String(query.collection || query.q || '').trim(),
  }
  const filters = listingFacetFromQuery(query)
  try {
    if (partnerListingFacetFiltersActive(filters)) {
      return computePartnerDependentFacetsFromPg(partnerId, scope, filters)
    }
    return await withInventoryShopCache({
      partnerId,
      kind: 'facet',
      suffix: `shop:${hashShopCachePayload({
        warehouse: Boolean(query.warehouse),
        sale: Boolean(query.sale),
        collection: String(query.collection || query.q || '').trim(),
      })}`,
      ttlSec: SHOP_FACET_TTL_SEC,
      load: () => computePartnerDependentFacetsFromPg(partnerId, scope, {}),
    })
  } catch (e) {
    if (isMissingInventoryTableError(e)) return emptyFacetCounts()
    console.warn('[fetchPartnerShopListFacetCountsFromPg]', e)
    return null
  }
}

/**
 * `id` → `price_hint` cho các dòng inventory của partner (Postgres).
 * `null` = không pool hoặc lỗi — caller caller xử lý khi không có PG.
 */
export async function fetchPartnerInventoryPriceHintsByIdsFromPg(
  partnerId: string,
  inventoryIds: string[]
): Promise<Map<string, string> | null> {
  if (!isPgConfigured() || inventoryIds.length === 0) return null
  try {
    const rows = await pgQuery<{ id: string; price_hint: string | null }>(
      `select id::text, coalesce(price_hint, '') as price_hint
       from public.messaging_partner_inventory
       where partner_id = $1::uuid and id = any($2::uuid[])`,
      [partnerId, inventoryIds]
    )
    const m = new Map<string, string>()
    for (const r of rows) {
      m.set(r.id, String(r.price_hint ?? ''))
    }
    return m
  } catch (e) {
    console.warn('[fetchPartnerInventoryPriceHintsByIdsFromPg]', e)
    return null
  }
}

/** Dữ liệu giá + ảnh phụ (chi tiết / màu) cho API tìm kho; một query theo nhiều id. */
export type PartnerInventorySearchEnrichment = {
  price_hint: string
  /** Có thể chứa JSON màu [{name,img}] (Excel «Màu sắc») hoặc ghi chú tồn dạng chữ (Open Catalog). */
  stock_note: string
  material_detail_image_url: string
  real_use_image_url: string
  real_use_image_url_2: string
}

/**
 * Các URL ảnh phụ từ kho (trừ trùng ảnh chính) — dùng cho trường `color_image_urls` trong API tìm.
 * @deprecated Import from `@/lib/messaging/inventory-extra-image-urls` (client-safe).
 */
export { colorImageUrlsForInventorySearch } from '@/lib/messaging/inventory-extra-image-urls'

export async function fetchPartnerInventorySearchEnrichmentByIdsFromPg(
  partnerId: string,
  inventoryIds: string[]
): Promise<Map<string, PartnerInventorySearchEnrichment> | null> {
  if (!isPgConfigured() || inventoryIds.length === 0) return null
  try {
    const rows = await pgQuery<{
      id: string
      price_hint: string | null
      stock_note: string | null
      material_detail_image_url: string | null
      real_use_image_url: string | null
      real_use_image_url_2: string | null
    }>(
      `select id::text,
              coalesce(price_hint, '') as price_hint,
              coalesce(stock_note, '') as stock_note,
              coalesce(material_detail_image_url, '') as material_detail_image_url,
              coalesce(real_use_image_url, '') as real_use_image_url,
              coalesce(real_use_image_url_2, '') as real_use_image_url_2
       from public.messaging_partner_inventory
       where partner_id = $1::uuid and id = any($2::uuid[])`,
      [partnerId, inventoryIds]
    )
    const m = new Map<string, PartnerInventorySearchEnrichment>()
    for (const r of rows) {
      m.set(r.id, {
        price_hint: String(r.price_hint ?? ''),
        stock_note: String(r.stock_note ?? ''),
        material_detail_image_url: String(r.material_detail_image_url ?? ''),
        real_use_image_url: String(r.real_use_image_url ?? ''),
        real_use_image_url_2: String(r.real_use_image_url_2 ?? ''),
      })
    }
    return m
  } catch (e) {
    console.warn('[fetchPartnerInventorySearchEnrichmentByIdsFromPg]', e)
    return null
  }
}

/** Giống `sanitizeInventorySearchToken` trong partner-inventory-ai-search (tránh import vòng). */
function sanitizeTokenForInventoryLike(raw: string): string {
  return raw.replace(/[%_,().]/g, '').trim().slice(0, 64)
}

/**
 * Danh sách mặc định cho ngữ cảnh AI: active, sort_order, giới hạn N dòng.
 * `null` = lỗi / chưa cấu hình PG — caller xử lý khi không có PG.
 */
export async function fetchPartnerInventoryDefaultForAiFromPg(
  partnerId: string,
  limit: number
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(1, Math.floor(limit))
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid and coalesce(mpi.is_active, true) = true
       order by mpi.sort_order asc
       limit $2`,
      [partnerId, lim]
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    console.warn('[fetchPartnerInventoryDefaultForAiFromPg]', e)
    return null
  }
}

/**
 * ILIKE trên sku / name / description / price_hint (một token đã làm sạch).
 * `null` = lỗi / chưa cấu hình PG.
 */
export async function fetchPartnerInventoryRowsByTokenIlikeFromPg(
  partnerId: string,
  token: string,
  limit: number
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured()) return null
  const clean = sanitizeTokenForInventoryLike(token).replace(/[%_]/g, '')
  if (clean.length < 2) return []
  const lim = Math.max(1, Math.floor(limit))
  const pattern = `%${clean}%`
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and (
           coalesce(mpi.sku, '') ilike $2
           or coalesce(mpi.name, '') ilike $2
           or coalesce(mpi.description, '') ilike $2
           or coalesce(mpi.price_hint, '') ilike $2
         )
       limit $3`,
      [partnerId, pattern, lim]
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowsByTokenIlikeFromPg]', e)
    return null
  }
}

/** Catalog 188 L1 — `category_l1` / `catalog_json.category` giống listing 188. */
export async function fetchPartnerInventoryRowsByCategoryL1FromPg(
  partnerId: string,
  categoryL1Names: string[],
  limit: number
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured()) return null
  const names = [...new Set(categoryL1Names.map((name) => String(name || '').trim()).filter(Boolean))]
  if (!names.length) return []
  const lim = Math.min(80, Math.max(8, Math.floor(limit)))
  const lowered = names.map((name) => name.toLowerCase())
  const prefixes = names.map((name) => `${name}%`)
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and (
           lower(trim(coalesce(mpi.category_l1, ''))) = any($2::text[])
           or exists (
             select 1 from unnest($3::text[]) as q(prefix)
             where coalesce(mpi.category_l1, '') ilike q.prefix
           )
           or exists (
             select 1 from unnest($3::text[]) as q(prefix)
             where coalesce(mpi.catalog_json->>'category', '') ilike q.prefix
           )
         )
       order by mpi.updated_at desc nulls last
       limit $4`,
      [partnerId, lowered, prefixes, lim]
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    if (isMissingCatalog188ColumnError(e)) {
      return fetchPartnerInventoryRowsByTokensIlikeAnyFromPg(partnerId, names, lim)
    }
    console.warn('[fetchPartnerInventoryRowsByCategoryL1FromPg]', e)
    return null
  }
}

/**
 * Một lần query: hàng nào khớp **bất kỳ** pattern ILIKE nào (sku/name/description/price_hint).
 * Dùng cho AI inbox — thay vì N vòng gọi theo từng token.
 */
export async function fetchPartnerInventoryRowsByTokensIlikeAnyFromPg(
  partnerId: string,
  tokens: string[],
  limit: number
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured()) return null
  const patterns: string[] = []
  for (const raw of tokens) {
    const clean = sanitizeTokenForInventoryLike(raw).replace(/[%_]/g, '')
    if (clean.length >= 2) patterns.push(`%${clean}%`)
  }
  if (!patterns.length) return []
  const lim = Math.min(500, Math.max(80, Math.floor(limit)))
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and exists (
           select 1
           from unnest($2::text[]) as q(pattern)
           where coalesce(mpi.sku, '') ilike q.pattern
              or coalesce(mpi.name, '') ilike q.pattern
              or coalesce(mpi.description, '') ilike q.pattern
              or coalesce(mpi.price_hint, '') ilike q.pattern
         )
       limit $3`,
      [partnerId, patterns, lim]
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowsByTokensIlikeAnyFromPg]', e)
    return null
  }
}

function isMissingSearchDocumentColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42703') return false
  return String(err.message ?? '').toLowerCase().includes('search_document')
}

/**
 * PDP «Phối đồ» — thẻ + cột style/occasion/color/material theo `category_l1`.
 * Không kéo mô tả / gallery / catalog_json. Sort lượt mua như 188.
 */
export async function fetchPartnerInventoryCardsForOutfitSlotFromPg(
  partnerId: string,
  input: {
    categoryL1Names: string[]
    namePatterns?: string[]
    excludeId?: string | null
    limit: number
  }
): Promise<PartnerOutfitMatchRow[] | null> {
  if (!isPgConfigured()) return null
  const names = [...new Set(input.categoryL1Names.map((name) => String(name || '').trim()).filter(Boolean))]
  if (!names.length) return []
  const lowered = names.map((name) => name.toLowerCase())
  const prefixes = lowered.map((name) => `${name}%`)
  const patterns = [...new Set((input.namePatterns ?? []).map((p) => String(p || '').trim()).filter((p) => p.length >= 3))]
  const excludeId = String(input.excludeId || '').trim()
  const excludeUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(excludeId)
    ? excludeId
    : null
  const lim = Math.min(40, Math.max(8, Math.floor(input.limit)))
  const fastPatternSql =
    patterns.length > 0
      ? `and (${patterns.map((_, idx) => `mpi.search_document ilike $${6 + idx}`).join(' or ')})`
      : ''
  const fastWhereSql = `where mpi.partner_id = $1::uuid
       and coalesce(mpi.is_active, true) = true
       and ($4::uuid is null or mpi.id <> $4::uuid)
       and (
         lower(trim(coalesce(mpi.category_l1, ''))) = any($2::text[])
         or lower(trim(coalesce(mpi.category_l1, ''))) like any($3::text[])
       )
       ${fastPatternSql}
     order by coalesce(mpi.purchases_count, 0) desc, mpi.updated_at desc nulls last
     limit $5`
  const fastParams = [partnerId, lowered, prefixes, excludeUuid, lim, ...patterns]
  const legacyWhereSql = `where mpi.partner_id = $1::uuid
       and coalesce(mpi.is_active, true) = true
       and ($5::uuid is null or mpi.id <> $5::uuid)
       and (
         lower(trim(coalesce(mpi.category_l1, ''))) = any($2::text[])
         or lower(trim(coalesce(mpi.category_l1, ''))) like any($3::text[])
       )
       and (
         cardinality($4::text[]) = 0
         or exists (
           select 1
           from unnest($4::text[]) as q(pattern)
           where coalesce(mpi.name, '') ilike q.pattern
              or coalesce(mpi.category_l2, '') ilike q.pattern
              or coalesce(mpi.category_l3, '') ilike q.pattern
         )
       )
     order by coalesce(mpi.purchases_count, 0) desc, mpi.updated_at desc nulls last
     limit $6`
  const legacyParams = [partnerId, lowered, prefixes, patterns, excludeUuid, lim]
  try {
    return await runOutfitMatchSelectWithFallback(fastWhereSql, fastParams)
  } catch (e) {
    if (isMissingSearchDocumentColumnError(e)) {
      try {
        return await runOutfitMatchSelectWithFallback(legacyWhereSql, legacyParams)
      } catch (e2) {
        if (isMissingCatalog188ColumnError(e2)) return []
        console.warn('[fetchPartnerInventoryCardsForOutfitSlotFromPg]', e2)
        return null
      }
    }
    if (isMissingCatalog188ColumnError(e)) return []
    console.warn('[fetchPartnerInventoryCardsForOutfitSlotFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryOutfitMatchByIdsFromPg(
  partnerId: string,
  ids: string[]
): Promise<PartnerOutfitMatchRow[] | null> {
  if (!isPgConfigured() || !ids.length) return null
  const clean = ids.map((x) => x.trim()).filter(Boolean)
  if (!clean.length) return null
  try {
    return await runOutfitMatchSelectWithFallback(
      `where mpi.partner_id = $1::uuid and mpi.id = any($2::uuid[])
       order by array_position($2::uuid[], mpi.id)`,
      [partnerId, clean]
    )
  } catch (e) {
    console.warn('[fetchPartnerInventoryOutfitMatchByIdsFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryRowByProductUrlFromPg(
  partnerId: string,
  productUrl: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  const u = String(productUrl ?? '').trim()
  if (!u) return null
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and coalesce(mpi.product_url, '') = $2
       order by mpi.sort_order asc
       limit 1`,
      [partnerId, u]
    )
    const row = rows[0] ?? null
    return row ? mapPgInventoryRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowByProductUrlFromPg]', e)
    return null
  }
}

export type PartnerInventoryPurchaseOptionsRow = {
  sku: string | null
  name: string
  image_url: string
  product_url: string
  price_hint: string
  sizes_json: string[] | null
  colors_json: Array<{ name: string; img: string; price?: number; price_cny?: number; sku?: string; sku_code?: string }> | null
  catalog_colors?: unknown
  description: string
  stock_note: string
  deposit_required?: boolean | null
  is_clearance?: boolean | null
}

/** Variant modal query: structured options first; legacy text is read only when still needed. */
export async function fetchPartnerInventoryPurchaseOptionsByProductUrlFromPg(
  partnerId: string,
  productUrl: string
): Promise<PartnerInventoryPurchaseOptionsRow | null> {
  if (!isPgConfigured()) return null
  const u = productUrl.trim()
  if (!u) return null
  const where =
    `from public.messaging_partner_inventory
     where partner_id = $1::uuid
       and coalesce(is_active, true) = true
       and coalesce(product_url, '') = $2
     order by sort_order asc
     limit 1`
  try {
    const row = await pgQueryOne<Omit<PartnerInventoryPurchaseOptionsRow, 'description' | 'stock_note'>>(
      `select sku, coalesce(name, '') as name, coalesce(image_url, '') as image_url,
              coalesce(product_url, '') as product_url, coalesce(price_hint, '') as price_hint,
              sizes_json, colors_json,
              case when jsonb_typeof(catalog_json->'colors') = 'array'
                then catalog_json->'colors' else '[]'::jsonb end as catalog_colors,
              coalesce(deposit_required, false) as deposit_required,
              coalesce(is_clearance, false) as is_clearance
       ${where}`,
      [partnerId, u]
    )
    if (!row) return null
    if (Array.isArray(row.sizes_json) && Array.isArray(row.colors_json)) {
      return { ...row, description: '', stock_note: '' }
    }
    const legacy = await pgQueryOne<{ description: string | null; stock_note: string | null }>(
      `select coalesce(description, '') as description, coalesce(stock_note, '') as stock_note ${where}`,
      [partnerId, u]
    )
    return {
      ...row,
      description: String(legacy?.description ?? ''),
      stock_note: String(legacy?.stock_note ?? ''),
    }
  } catch (e) {
    const code = e && typeof e === 'object' ? String((e as { code?: string }).code ?? '') : ''
    if (code !== '42703') {
      console.warn('[fetchPartnerInventoryPurchaseOptionsByProductUrlFromPg]', e)
      return null
    }
    try {
      const legacy = await pgQueryOne<{
        sku: string | null
        name: string
        image_url: string
        product_url: string
        price_hint: string
        description: string
        stock_note: string
      }>(
        `select sku, coalesce(name, '') as name, coalesce(image_url, '') as image_url,
                coalesce(product_url, '') as product_url, coalesce(price_hint, '') as price_hint,
                coalesce(description, '') as description, coalesce(stock_note, '') as stock_note
         ${where}`,
        [partnerId, u]
      )
      return legacy ? { ...legacy, sizes_json: null, colors_json: null } : null
    } catch (fallbackError) {
      console.warn('[fetchPartnerInventoryPurchaseOptionsByProductUrlFromPg:fallback]', fallbackError)
      return null
    }
  }
}

/** Khớp dòng kho theo `normalizeProductUrlKey` (URL trên kho có thể khác dấu `/` cuối). */
export async function fetchPartnerInventoryRowByProductUrlNormKeyFromPg(
  partnerId: string,
  productUrlKey: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  const want = normalizeProductUrlKey(productUrlKey.trim())
  if (!want) return null
  const exact = await fetchPartnerInventoryRowByProductUrlFromPg(partnerId, want)
  if (exact) return exact
  const alt = want.endsWith('/') ? want.replace(/\/+$/, '') : `${want}/`
  const exact2 = await fetchPartnerInventoryRowByProductUrlFromPg(partnerId, alt)
  if (exact2) return exact2
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and trim(coalesce(mpi.product_url, '')) <> ''
       order by mpi.sort_order asc`,
      [partnerId]
    )
    for (const raw of rows) {
      const row = mapPgInventoryRow(raw)
      const pu = row.product_url.trim()
      if (!pu) continue
      if (normalizeProductUrlKey(pu) === want) return row
    }
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowByProductUrlNormKeyFromPg]', e)
  }
  return null
}

function normalizeComparableSkuToken(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s._-]+/g, '')
    .replace(/[^a-z0-9]/g, '')
}

/** Khớp SKU truy vấn với SKU chính, mảng `variant_skus` (Sapo/đa biến thể) hoặc mã gốc bỏ hậu tố số (`m220-1` → `m220`). */
export function comparableSkuMatchesVariantOrBase(
  rowSku: string | null | undefined,
  variantSkus: string[] | null | undefined,
  querySku: string
): boolean {
  const norm = normalizeComparableSkuToken(querySku)
  if (!norm) return false
  const rowNorm = normalizeComparableSkuToken(rowSku)
  if (rowNorm && rowNorm === norm) return true
  if (Array.isArray(variantSkus)) {
    for (const v of variantSkus) {
      if (normalizeComparableSkuToken(v) === norm) return true
    }
  }
  if (norm.length >= 3) {
    const trimmedRow = String(rowSku ?? '').trim()
    if (/[-_/][0-9]+$/.test(trimmedRow)) {
      const baseNorm = normalizeComparableSkuToken(trimmedRow.replace(/[-_/][0-9]+$/, ''))
      if (baseNorm && baseNorm === norm) return true
    }
  }
  return false
}

/** Khớp SKU đã chuẩn hoá (bỏ khoảng trắng, dấu gạch…) — dùng với mã trên thẻ sản phẩm AI. */
export async function fetchPartnerInventoryRowByComparableSkuFromPg(
  partnerId: string,
  skuRaw: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  const norm = normalizeComparableSkuToken(skuRaw)
  if (!norm) return null
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true)
         and regexp_replace(lower(trim(coalesce(mpi.sku,''))), '[^a-z0-9]', '', 'g') = $2
       limit 1`,
      [partnerId, norm]
    )
    if (rows[0]) return mapPgInventoryRow(rows[0])

    const fallbackVariantExpr = `exists (
      select 1
        from jsonb_array_elements_text(
          coalesce(
            case when jsonb_typeof(mpi.product_info_json->'variant_skus') = 'array' then mpi.product_info_json->'variant_skus' end,
            case when jsonb_typeof(mpi.catalog_json->'product_info'->'variant_skus') = 'array' then mpi.catalog_json->'product_info'->'variant_skus' end,
            '[]'::jsonb
          )
        ) as vs(val)
       where regexp_replace(lower(trim(vs.val)), '[^a-z0-9]', '', 'g') = $2
    )`
    const fallbackRows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true)
         and (
           ${fallbackVariantExpr}
           or (
             length($2) >= 3
             and trim(coalesce(mpi.sku, '')) ~ '[-_/][0-9]+$'
             and regexp_replace(lower(regexp_replace(trim(coalesce(mpi.sku, '')), '[-_/][0-9]+$', '')), '[^a-z0-9]', '', 'g') = $2
           )
         )
       order by case when ${fallbackVariantExpr} then 0 else 1 end, mpi.sort_order asc
       limit 1`,
      [partnerId, norm]
    )
    const fallbackRow = fallbackRows[0] ?? null
    return fallbackRow ? mapPgInventoryRow(fallbackRow) : null
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowByComparableSkuFromPg]', e)
    return null
  }
}

/** Khớp đúng URL ảnh sản phẩm trên kho (thẻ AI thường trùng `image_url`). */
export async function fetchPartnerInventoryRowByImageUrlFromPg(
  partnerId: string,
  imageUrl: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  const u = String(imageUrl ?? '').trim()
  if (!u || !/^https?:\/\//i.test(u)) return null
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true)
         and trim(coalesce(mpi.image_url, '')) = $2
       limit 1`,
      [partnerId, u]
    )
    const row = rows[0] ?? null
    return row ? mapPgInventoryRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowByImageUrlFromPg]', e)
    return null
  }
}

const INVENTORY_DETAIL_OMIT_COLUMNS = [
  'image_embedding_vec',
  'text_embedding_vec',
  'image_embedding_json',
  'text_embedding_json',
] as const

/** One product, every column except embedding vectors (pgvector has no jsonb cast, and the payload is not a readable field). */
export async function fetchPartnerInventoryAdminDetailFromPg(
  partnerId: string,
  inventoryId: string
): Promise<Record<string, unknown> | null> {
  if (!isPgConfigured()) return null
  const id = inventoryId.trim()
  if (!id) return null
  try {
    const columns = await pgQuery<{ column_name: string }>(
      `select column_name
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'messaging_partner_inventory'
         and column_name <> all ($1::text[])
       order by ordinal_position`,
      [INVENTORY_DETAIL_OMIT_COLUMNS]
    )
    const names = columns
      .map((column) => column.column_name)
      .filter((name) => /^[a-z_][a-z0-9_]*$/.test(name))
    if (names.length === 0) return null
    const selectList = names.map((name) => `mpi.${name}`).join(', ')
    const row = await pgQueryOne<{ fields: unknown }>(
      `select to_jsonb(s) as fields
       from (
         select ${selectList}
         from public.messaging_partner_inventory mpi
         where mpi.partner_id = $1::uuid
           and mpi.id = $2::uuid
         limit 1
       ) s`,
      [partnerId, id]
    )
    const fields = row?.fields
    if (fields && typeof fields === 'object' && !Array.isArray(fields)) {
      return fields as Record<string, unknown>
    }
    return null
  } catch (e) {
    console.warn('[fetchPartnerInventoryAdminDetailFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryRowByIdForPartnerFromPg(
  partnerId: string,
  inventoryId: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  return withInventoryShopCache({
    partnerId,
    kind: 'item',
    suffix: inventoryId.trim(),
    ttlSec: SHOP_ITEM_TTL_SEC,
    load: async () => {
      try {
        const rows = await runInventoryShopSelectWithFallback(
          `where mpi.partner_id = $1::uuid and mpi.id = $2::uuid
           limit 1`,
          [partnerId, inventoryId]
        )
        const row = rows[0] ?? null
        return row ? mapPgInventoryRow(row) : null
      } catch (e) {
        console.warn('[fetchPartnerInventoryRowByIdForPartnerFromPg]', e)
        return null
      }
    },
  })
}

async function runInventoryBuySelectWithFallback(
  sqlFromSelect: string,
  params: unknown[]
): Promise<PgInventoryRaw[]> {
  try {
    return await pgQuery<PgInventoryRaw>(`${INVENTORY_BUY_SELECT}\n${sqlFromSelect}`, params)
  } catch (e) {
    const code = e && typeof e === 'object' ? String((e as { code?: string }).code ?? '') : ''
    if (code !== '42703') throw e
    return runInventoryShopSelectWithFallback(sqlFromSelect, params)
  }
}

/** Variant modal / add-to-cart — same mapper as PDP, without description/gallery/catalog blobs. */
export async function fetchPartnerInventoryBuyRowByIdForPartnerFromPg(
  partnerId: string,
  inventoryId: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  return withInventoryShopCache({
    partnerId,
    kind: 'item',
    suffix: `buy:${inventoryId.trim()}`,
    ttlSec: SHOP_ITEM_TTL_SEC,
    load: async () => {
      try {
        const rows = await runInventoryBuySelectWithFallback(
          `where mpi.partner_id = $1::uuid and mpi.id = $2::uuid
           limit 1`,
          [partnerId, inventoryId]
        )
        const row = rows[0] ?? null
        return row ? mapPgInventoryRow(row) : null
      } catch (e) {
        console.warn('[fetchPartnerInventoryBuyRowByIdForPartnerFromPg]', e)
        return null
      }
    },
  })
}

export type PartnerInventoryReviewQuestionLookup = {
  ratingGroupId: number | null
  questionGroupId: number | null
}

/** Review/Q&A endpoints need only existence and their two grouping scalars. */
export async function fetchPartnerInventoryReviewQuestionLookupFromPg(
  partnerId: string,
  inventoryId: string
): Promise<PartnerInventoryReviewQuestionLookup | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{
      rating_group_id: number | string | null
      question_group_id: number | string | null
    }>(
      `select rating_group_id, question_group_id
       from public.messaging_partner_inventory
       where partner_id = $1::uuid and id = $2::uuid
       limit 1`,
      [partnerId, inventoryId]
    )
    return row
      ? {
          ratingGroupId: numOrNull(row.rating_group_id),
          questionGroupId: numOrNull(row.question_group_id),
        }
      : null
  } catch (e) {
    if (isMissingCatalog188ColumnError(e)) {
      const exists = await fetchPartnerInventoryExistsFromPg(partnerId, inventoryId)
      return exists ? { ratingGroupId: null, questionGroupId: null } : null
    }
    console.warn('[fetchPartnerInventoryReviewQuestionLookupFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryExistsFromPg(
  partnerId: string,
  inventoryId: string
): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    const row = await pgQueryOne<{ ok: boolean }>(
      `select true as ok from public.messaging_partner_inventory
       where partner_id = $1::uuid and id = $2::uuid limit 1`,
      [partnerId, inventoryId]
    )
    return row?.ok === true
  } catch (e) {
    console.warn('[fetchPartnerInventoryExistsFromPg]', e)
    return false
  }
}

/** Purchase-options endpoint only needs the canonical external product URL. */
export async function fetchPartnerInventoryProductUrlFromPg(
  partnerId: string,
  inventoryId: string
): Promise<string | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ product_url: string | null }>(
      `select product_url from public.messaging_partner_inventory
       where partner_id = $1::uuid and id = $2::uuid limit 1`,
      [partnerId, inventoryId]
    )
    return row ? String(row.product_url ?? '').trim() : null
  } catch (e) {
    console.warn('[fetchPartnerInventoryProductUrlFromPg]', e)
    return null
  }
}

/** Resolve `/products/{name-slug}-{uuid8}` via id text prefix (first 8 hex of UUID). */
export async function fetchPartnerInventoryRowByIdPrefixForPartnerFromPg(
  partnerId: string,
  idPrefix: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  const prefix = idPrefix.trim().toLowerCase()
  if (!/^[0-9a-f]{8}$/.test(prefix)) return null
  try {
    const rows = await runInventoryShopSelectWithFallback(
      `where mpi.partner_id = $1::uuid
         and mpi.id::text like $2
       order by mpi.updated_at desc nulls last
       limit 1`,
      [partnerId, `${prefix}-%`]
    )
    const row = rows[0] ?? null
    return row ? mapPgInventoryRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowByIdPrefixForPartnerFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryRowBySkuForPartnerFromPg(
  partnerId: string,
  sku: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  const normalizedSku = sku.trim()
  if (!normalizedSku) return null
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and lower(trim(coalesce(mpi.sku, ''))) = lower($2)
       limit 1`,
      [partnerId, normalizedSku]
    )
    const row = rows[0] ?? null
    return row ? mapPgInventoryRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowBySkuForPartnerFromPg]', e)
    return null
  }
}

/** Khớp `remarketing_id` (mã A/T 1688 trên thẻ chat) — không đoán SKU đã strip `/`. */
export async function fetchPartnerInventoryRowByRemarketingIdForPartnerFromPg(
  partnerId: string,
  remarketingId: string
): Promise<MessagingPartnerInventoryRow | null> {
  if (!isPgConfigured()) return null
  const key = remarketingId.trim()
  if (!key) return null
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
         and coalesce(mpi.is_active, true) = true
         and lower(trim(coalesce(mpi.remarketing_id, ''))) = lower($2)
       limit 1`,
      [partnerId, key]
    )
    const row = rows[0] ?? null
    return row ? mapPgInventoryRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowByRemarketingIdForPartnerFromPg]', e)
    return null
  }
}

/** Fingerprint đầu vào tin mở đầu link tư vấn — khớp với `productName` + `extraContext` + SKU dùng trong prompt. */
export function computeConsultLinkOpeningInputFingerprint(
  productName: string,
  extraContext: string,
  skuLine: string
): string {
  const p = `${String(productName)}\x1e${String(extraContext)}\x1e${String(skuLine)}`
  return createHash('sha256').update(p, 'utf8').digest('hex')
}

/** Lưu cache tin mở đầu (sau khi AI hoặc fallback tạo xong). */
export async function savePartnerInventoryConsultLinkOpeningCacheFromPg(
  partnerId: string,
  inventoryId: string,
  messageText: string,
  inputFingerprint: string
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const text = messageText.trim()
  if (!text || text.length < 12) return false
  if (!inputFingerprint.trim()) return false
  try {
    const r = await getPgPool().query(
      `update public.messaging_partner_inventory
       set consult_link_opening_text = $3,
           consult_link_opening_input_fingerprint = $4,
           updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, inventoryId, text, inputFingerprint]
    )
    return (r.rowCount ?? 0) > 0
  } catch (e) {
    console.warn('[savePartnerInventoryConsultLinkOpeningCacheFromPg]', e)
    return false
  }
}

/** Kết quả RPC `match_messaging_partner_inventory_by_embedding` (pgvector). */
export type MatchPartnerInventoryEmbeddingRow = {
  inventory_id: string
  name: string
  sku: string | null
  image_url: string
  product_url: string | null
  score: number
}

/**
 * ANN search embedding ảnh (gọi cùng function SQL đã có trong DB).
 * `null` = không pool / lỗi — caller xử lý khi không có PG.
 */
export async function matchPartnerInventoryByEmbeddingFromPg(
  partnerId: string,
  queryVectorLiteral: string,
  limit: number,
  minScore: number
): Promise<MatchPartnerInventoryEmbeddingRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(1, Math.min(PARTNER_PUBLIC_INVENTORY_SEARCH_MAX, Math.floor(limit)))
  try {
    const rows = await pgQuery<{
      inventory_id: string
      name: string
      sku: string | null
      image_url: string
      product_url: string | null
      score: string | number
    }>(
      `select * from public.match_messaging_partner_inventory_by_embedding(
        $1::uuid,
        $2::vector(768),
        $3::int,
        $4::double precision
      )`,
      [partnerId, queryVectorLiteral, lim, minScore]
    )
    return rows.map((r) => ({
      inventory_id: String(r.inventory_id),
      name: String(r.name ?? ''),
      sku: r.sku ?? null,
      image_url: String(r.image_url ?? ''),
      product_url: r.product_url ?? null,
      score: typeof r.score === 'number' ? r.score : Number(r.score),
    }))
  } catch (e) {
    console.warn('[matchPartnerInventoryByEmbeddingFromPg]', e)
    return null
  }
}

/** ANN theo embedding văn bản (tên + giá + ghi chú tư vấn). */
export async function matchPartnerInventoryByTextEmbeddingFromPg(
  partnerId: string,
  queryVectorLiteral: string,
  limit: number,
  minScore: number
): Promise<MatchPartnerInventoryEmbeddingRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(1, Math.min(PARTNER_PUBLIC_INVENTORY_SEARCH_MAX, Math.floor(limit)))
  try {
    const rows = await pgQuery<{
      inventory_id: string
      name: string
      sku: string | null
      image_url: string
      product_url: string | null
      score: string | number
    }>(
      `select * from public.match_messaging_partner_inventory_by_text_embedding(
        $1::uuid,
        $2::vector(768),
        $3::int,
        $4::double precision
      )`,
      [partnerId, queryVectorLiteral, lim, minScore]
    )
    return rows.map((r) => ({
      inventory_id: String(r.inventory_id),
      name: String(r.name ?? ''),
      sku: r.sku ?? null,
      image_url: String(r.image_url ?? ''),
      product_url: r.product_url ?? null,
      score: typeof r.score === 'number' ? r.score : Number(r.score),
    }))
  } catch (e) {
    console.warn('[matchPartnerInventoryByTextEmbeddingFromPg]', e)
    return null
  }
}

/**
 * Nhiều id inventory của partner (đồng bộ embedding).
 * `null` = lỗi — caller xử lý khi không có PG.
 */
export async function fetchPartnerInventoryRowsByIdsForEmbeddingSyncFromPg(
  partnerId: string,
  ids: string[]
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured() || ids.length === 0) return null
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid and mpi.id = any($2::uuid[])`,
      [partnerId, ids]
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowsByIdsForEmbeddingSyncFromPg]', e)
    return null
  }
}

/**
 * Trang theo `updated_at` tăng dần (quét cần sync embedding).
 * `null` = lỗi — caller xử lý khi không có PG.
 */
export async function fetchPartnerInventorySliceByUpdatedAtAscFromPg(
  partnerId: string,
  limit: number,
  offset: number
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(1, Math.floor(limit))
  const off = Math.max(0, Math.floor(offset))
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
       order by mpi.updated_at asc nulls last
       limit $2 offset $3`,
      [partnerId, lim, off]
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    console.warn('[fetchPartnerInventorySliceByUpdatedAtAscFromPg]', e)
    return null
  }
}

export type EmbeddingSyncPendingSqlFilter = {
  model: string
  dims: number
  errorCooldownCutoffIso: string
}

/**
 * Trang ưu tiên mục chưa embed (`*_embedding_updated_at` null) trước — tránh bỏ sót
 * khi kho > GEMINI_*_EMBED_SCAN_MAX_ROWS và các SP mới import có `updated_at` mới hơn.
 * Khi truyền `pendingFilter`, lọc thẳng trong Postgres các dòng chưa có vector / đổi model /
 * đổi ảnh (với image) / hết cooldown lỗi để không kéo hàng chục nghìn dòng đã có vector.
 */
export async function fetchPartnerInventorySliceForEmbeddingSyncFromPg(
  partnerId: string,
  limit: number,
  offset: number,
  kind: 'image' | 'text',
  pendingFilter?: EmbeddingSyncPendingSqlFilter
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(1, Math.floor(limit))
  const off = Math.max(0, Math.floor(offset))
  const updatedCol = kind === 'image' ? 'image_embedding_updated_at' : 'text_embedding_updated_at'
  const errorCol = kind === 'image' ? 'image_embedding_error' : 'text_embedding_error'
  const vecCol = kind === 'image' ? 'image_embedding_vec' : 'text_embedding_vec'
  const jsonCol = kind === 'image' ? 'image_embedding_json' : 'text_embedding_json'
  const modelCol = kind === 'image' ? 'image_embedding_model' : 'text_embedding_model'
  const dimsCol = kind === 'image' ? 'image_embedding_dims' : 'text_embedding_dims'
  const eligibleFilter =
    kind === 'image'
      ? `and coalesce(mpi.is_active, true)
         and (
           trim(coalesce(mpi.image_url, '')) ~* '^https?://'
           or trim(coalesce(mpi.image_url, '')) like '//%'
         )
         and ${inventoryVectorReadySql()}`
      : `and coalesce(mpi.is_active, true)
         and (
           trim(coalesce(mpi.name, '')) <> ''
           or trim(coalesce(mpi.price_hint, '')) <> ''
           or trim(coalesce(mpi.consult_note, '')) <> ''
         )
         and ${inventoryVectorReadySql()}`
  const params: unknown[] = [partnerId, lim, off]
  let pendingWhere = ''
  if (pendingFilter) {
    const modelParam = `$${params.length + 1}::text`
    const dimsParam = `$${params.length + 2}::int`
    const cutoffParam = `$${params.length + 3}::timestamptz`
    params.push(pendingFilter.model, pendingFilter.dims, pendingFilter.errorCooldownCutoffIso)
    const imageFpExpr = `(case when trim(coalesce(mpi.image_url, '')) like '//%' then 'https:' || trim(coalesce(mpi.image_url, '')) else trim(coalesce(mpi.image_url, '')) end || E'\\n' || trim(coalesce(mpi.name, '')))`
    const fpMismatchOr =
      kind === 'image' ? `or coalesce(mpi.image_embedding_fingerprint, '') <> ${imageFpExpr}` : ''
    const fpSameCooldown =
      kind === 'image' ? `and coalesce(mpi.image_embedding_fingerprint, '') = ${imageFpExpr}` : ''
    pendingWhere = `
       and (
         mpi.${vecCol} is null
         or mpi.${jsonCol} is null
         or mpi.${updatedCol} is null
         or coalesce(mpi.${modelCol}, '') <> ${modelParam}
         or coalesce(mpi.${dimsCol}, 0) <> ${dimsParam}
         ${fpMismatchOr}
         or (
           trim(coalesce(mpi.${errorCol}, '')) <> ''
           and (mpi.${updatedCol} is null or mpi.${updatedCol} < ${cutoffParam})
         )
       )
       and not (
         trim(coalesce(mpi.${errorCol}, '')) <> ''
         and mpi.${updatedCol} is not null
         and mpi.${updatedCol} >= ${cutoffParam}
         and coalesce(mpi.${modelCol}, '') = ${modelParam}
         and coalesce(mpi.${dimsCol}, 0) = ${dimsParam}
         ${fpSameCooldown}
       )`
  }
  try {
    const rows = await runInventorySelectWithStockQtyFallback(
      `where mpi.partner_id = $1::uuid
       ${eligibleFilter}
       ${pendingWhere}
       order by (
         case
           when mpi.${updatedCol} is null then 0
           when trim(coalesce(mpi.${errorCol}, '')) = '' then 1
           else 2
         end
       ),
                mpi.${updatedCol} asc nulls first,
                mpi.updated_at asc nulls last
       limit $2 offset $3`,
      params
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    console.warn('[fetchPartnerInventorySliceForEmbeddingSyncFromPg]', e)
    return null
  }
}

export type PartnerInventoryEmbeddingUpdatePatch = {
  image_embedding_json: number[] | null
  image_embedding_fingerprint: string
  image_embedding_model: string
  image_embedding_dims: number
  image_embedding_vec: string | null
  image_embedding_updated_at: string
  image_embedding_error: string | null
}

export type PartnerInventoryTextEmbeddingUpdatePatch = {
  text_embedding_json: number[] | null
  text_embedding_fingerprint: string
  text_embedding_model: string
  text_embedding_dims: number
  text_embedding_vec: string | null
  text_embedding_updated_at: string
  text_embedding_error: string | null
}

/**
 * Cập nhật các cột embedding sau khi gọi Gemini. `true` nếu có đúng 1 dòng đổi.
 * `false` = không pool hoặc lỗi — caller cập nhật bằng đường khác nếu còn hỗ trợ.
 */
export async function updatePartnerInventoryEmbeddingFieldsFromPg(
  partnerId: string,
  inventoryId: string,
  patch: PartnerInventoryEmbeddingUpdatePatch
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const jsonPayload =
    patch.image_embedding_json == null ? null : JSON.stringify(patch.image_embedding_json)
  try {
    const rows = await pgQuery<{ id: string }>(
      `update public.messaging_partner_inventory set
        image_embedding_json = $3::jsonb,
        image_embedding_fingerprint = $4,
        image_embedding_model = $5,
        image_embedding_dims = $6,
        image_embedding_vec = $7::vector(768),
        image_embedding_updated_at = $8::timestamptz,
        image_embedding_error = $9
      where partner_id = $1::uuid and id = $2::uuid
      returning id::text as id`,
      [
        partnerId,
        inventoryId,
        jsonPayload,
        patch.image_embedding_fingerprint,
        patch.image_embedding_model,
        patch.image_embedding_dims,
        patch.image_embedding_vec,
        patch.image_embedding_updated_at,
        patch.image_embedding_error,
      ]
    )
    return rows.length > 0
  } catch (e) {
    console.warn('[updatePartnerInventoryEmbeddingFieldsFromPg]', e)
    return false
  }
}

export async function updatePartnerInventoryTextEmbeddingFieldsFromPg(
  partnerId: string,
  inventoryId: string,
  patch: PartnerInventoryTextEmbeddingUpdatePatch
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const jsonPayload =
    patch.text_embedding_json == null ? null : JSON.stringify(patch.text_embedding_json)
  try {
    const rows = await pgQuery<{ id: string }>(
      `update public.messaging_partner_inventory set
        text_embedding_json = $3::jsonb,
        text_embedding_fingerprint = $4,
        text_embedding_model = $5,
        text_embedding_dims = $6,
        text_embedding_vec = $7::vector(768),
        text_embedding_updated_at = $8::timestamptz,
        text_embedding_error = $9
      where partner_id = $1::uuid and id = $2::uuid
      returning id::text as id`,
      [
        partnerId,
        inventoryId,
        jsonPayload,
        patch.text_embedding_fingerprint,
        patch.text_embedding_model,
        patch.text_embedding_dims,
        patch.text_embedding_vec,
        patch.text_embedding_updated_at,
        patch.text_embedding_error,
      ]
    )
    return rows.length > 0
  } catch (e) {
    console.warn('[updatePartnerInventoryTextEmbeddingFieldsFromPg]', e)
    return false
  }
}

/**
 * Lấy đủ dòng inventory theo thứ tự `ids` (giữ thứ tự để merge với điểm ANN).
 */
export async function fetchExistingPartnerInventoryIdsInOrderFromPg(
  partnerId: string,
  ids: string[]
): Promise<string[] | null> {
  if (!isPgConfigured()) return null
  const clean = [
    ...new Set(
      ids
        .map((id) => id.trim())
        .filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    ),
  ]
  if (!clean.length) return []
  try {
    const rows = await pgQuery<{ id: string }>(
      `select mpi.id::text as id
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and mpi.id = any($2::uuid[])
       order by array_position($2::uuid[], mpi.id)`,
      [partnerId, clean]
    )
    return rows.map((row) => row.id)
  } catch (e) {
    console.warn('[fetchExistingPartnerInventoryIdsInOrderFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryCardsByIdsInOrderFromPg(
  partnerId: string,
  ids: string[]
): Promise<PartnerInventoryShopCardRow[] | null> {
  if (!isPgConfigured() || ids.length === 0) return null
  const clean = ids.map((x) => x.trim()).filter(Boolean)
  if (!clean.length) return null
  try {
    const rows = await runInventoryCardSelectWithFallback(
      `where mpi.partner_id = $1::uuid and mpi.id = any($2::uuid[])
       order by array_position($2::uuid[], mpi.id)`,
      [partnerId, clean]
    )
    return rows.map(mapPgInventoryCardRow)
  } catch (e) {
    console.warn('[fetchPartnerInventoryCardsByIdsInOrderFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryRowsByIdsInOrderFromPg(
  partnerId: string,
  ids: string[]
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured() || ids.length === 0) return null
  const clean = ids.map((x) => x.trim()).filter(Boolean)
  if (!clean.length) return null
  try {
    const rows = await runInventoryShopSelectWithFallback(
      `where mpi.partner_id = $1::uuid and mpi.id = any($2::uuid[])
       order by array_position($2::uuid[], mpi.id)`,
      [partnerId, clean]
    )
    return rows.map(mapPgInventoryRow)
  } catch (e) {
    console.warn('[fetchPartnerInventoryRowsByIdsInOrderFromPg]', e)
    return null
  }
}

export type PartnerInventorySitemapRow = {
  id: string
  name: string
  updatedAt: string | null
}

export async function fetchPartnerInventorySitemapPageFromPg(
  partnerId: string,
  page: number,
  options?: { skipTotal?: boolean }
): Promise<{ rows: PartnerInventorySitemapRow[]; total: number } | null> {
  if (!isPgConfigured()) return null
  const p = Math.max(1, Math.floor(Number(page) || 0))
  const skipTotal = options?.skipTotal ?? p > 1
  const off = (p - 1) * SITEMAP_PRODUCT_PAGE_SIZE
  return withInventoryShopCache({
    partnerId,
    kind: 'sitemap',
    suffix: `p:${p}:${skipTotal ? 'n' : 't'}`,
    ttlSec: SHOP_SITEMAP_TTL_SEC,
    load: async () => {
      try {
        if (skipTotal) {
          const rows = await pgQuery<{ id: string; name: string | null; updated_at: unknown }>(
            `select id::text as id, coalesce(name, '') as name, updated_at
             from public.messaging_partner_inventory
             where partner_id = $1::uuid and coalesce(is_active, true) = true
             order by created_at asc nulls last, id asc
             limit $2 offset $3`,
            [partnerId, SITEMAP_PRODUCT_PAGE_SIZE, off]
          )
          return {
            rows: rows.map((row) => ({
              id: String(row.id),
              name: String(row.name ?? ''),
              updatedAt: tsIso(row.updated_at),
            })),
            total: 0,
          }
        }
        const rows = await pgQuery<{
          id: string
          name: string | null
          updated_at: unknown
          total: string | number
        }>(
          `select id::text as id, coalesce(name, '') as name, updated_at, count(*) over() as total
           from public.messaging_partner_inventory
           where partner_id = $1::uuid and coalesce(is_active, true) = true
           order by created_at asc nulls last, id asc
           limit $2 offset $3`,
          [partnerId, SITEMAP_PRODUCT_PAGE_SIZE, off]
        )
        return {
          rows: rows.map((row) => ({
            id: String(row.id),
            name: String(row.name ?? ''),
            updatedAt: tsIso(row.updated_at),
          })),
          total: rows.length ? Number(rows[0]?.total) || 0 : 0,
        }
      } catch (e) {
        if (isMissingInventoryTableError(e)) return { rows: [], total: 0 }
        console.warn('[fetchPartnerInventorySitemapPageFromPg]', e)
        return null
      }
    },
  })
}

/** Sitemap projection: no website project, product bodies, catalog JSON, or embeddings. */
export async function fetchPartnerInventorySitemapRowsFromPg(
  partnerId: string,
  limit: number
): Promise<PartnerInventorySitemapRow[] | null> {
  const page = await fetchPartnerInventorySitemapPageFromPg(partnerId, 1, { skipTotal: true })
  if (!page) return null
  const lim = Math.max(1, Math.min(SITEMAP_PRODUCT_PAGE_SIZE, Math.floor(limit)))
  return page.rows.slice(0, lim)
}

/**
 * Toàn bộ dòng inventory của partner, `created_at` / `id` tăng (giống import batch).
 * `null` = lỗi — caller xử lý khi không có PG.
 */
export async function fetchPartnerInventoryFullListOrderedCreatedFromPg(
  partnerId: string
): Promise<MessagingPartnerInventoryRow[] | null> {
  if (!isPgConfigured()) return null
  const all: MessagingPartnerInventoryRow[] = []
  let from = 0
  try {
    while (true) {
      const rows = await runInventorySelectWithStockQtyFallback(
        `where mpi.partner_id = $1::uuid
         order by mpi.created_at asc nulls last, mpi.id asc
         limit $2 offset $3`,
        [partnerId, INVENTORY_FULL_LIST_PAGE, from]
      )
      if (rows.length === 0) break
      all.push(...rows.map(mapPgInventoryRow))
      if (rows.length < INVENTORY_FULL_LIST_PAGE) break
      from += INVENTORY_FULL_LIST_PAGE
    }
    return all
  } catch (e) {
    console.warn('[fetchPartnerInventoryFullListOrderedCreatedFromPg]', e)
    return null
  }
}

export type PartnerInventoryImportMatchRow = {
  id: string
  partner_id: string
  sku: string | null
  name: string
  stock_qty: number
  price_hint: string
  remarketing_id: string
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

const INVENTORY_IMPORT_MATCH_PAGE = 8000

/**
 * Khóa để khớp SKU/tên lúc import. Không kéo mô tả, ảnh, gallery, catalog, embedding.
 */
export async function fetchPartnerInventoryImportMatchListFromPg(
  partnerId: string
): Promise<PartnerInventoryImportMatchRow[] | null> {
  if (!isPgConfigured()) return null
  const all: PartnerInventoryImportMatchRow[] = []
  let from = 0
  try {
    while (true) {
      const rows = await pgQuery<PartnerInventoryImportMatchRow>(
        `select
           mpi.id::text as id,
           mpi.partner_id::text as partner_id,
           mpi.sku,
           coalesce(mpi.name, '') as name,
           coalesce(mpi.stock_qty, 0)::int as stock_qty,
           coalesce(mpi.price_hint, '') as price_hint,
           coalesce(mpi.remarketing_id, '') as remarketing_id,
           coalesce(mpi.sort_order, 0)::int as sort_order,
           coalesce(mpi.is_active, true) as is_active,
           mpi.created_at::text as created_at,
           mpi.updated_at::text as updated_at
         from public.messaging_partner_inventory mpi
         where mpi.partner_id = $1::uuid
         order by mpi.created_at asc nulls last, mpi.id asc
         limit $2 offset $3`,
        [partnerId, INVENTORY_IMPORT_MATCH_PAGE, from]
      )
      if (rows.length === 0) break
      all.push(...rows)
      if (rows.length < INVENTORY_IMPORT_MATCH_PAGE) break
      from += INVENTORY_IMPORT_MATCH_PAGE
    }
    return all
  } catch (e) {
    console.warn('[fetchPartnerInventoryImportMatchListFromPg]', e)
    return null
  }
}

export type PartnerInventoryWriteCompareRow = {
  id: string
  name: string
  sku: string | null
  description: string
  stock_note: string
  stock_qty: number
  price_hint: string
  image_url: string
  product_url: string
  product_video_url: string
  consult_note: string
  remarketing_id: string
  sort_order: number
  is_active: boolean
}

/** Cột thân dòng chỉ cho id sắp ghi đè — bỏ dòng không đổi trước khi UPDATE. */
export async function fetchPartnerInventoryWriteCompareFromPg(
  partnerId: string,
  ids: string[]
): Promise<PartnerInventoryWriteCompareRow[] | null> {
  if (!isPgConfigured()) return null
  if (ids.length === 0) return []
  const out: PartnerInventoryWriteCompareRow[] = []
  try {
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200)
      const rows = await pgQuery<PartnerInventoryWriteCompareRow>(
        `select
           mpi.id::text as id,
           coalesce(mpi.name, '') as name,
           mpi.sku,
           coalesce(mpi.description, '') as description,
           coalesce(mpi.stock_note, '') as stock_note,
           coalesce(mpi.stock_qty, 0)::int as stock_qty,
           coalesce(mpi.price_hint, '') as price_hint,
           coalesce(mpi.image_url, '') as image_url,
           coalesce(mpi.product_url, '') as product_url,
           coalesce(mpi.product_video_url, '') as product_video_url,
           coalesce(mpi.consult_note, '') as consult_note,
           coalesce(mpi.remarketing_id, '') as remarketing_id,
           coalesce(mpi.sort_order, 0)::int as sort_order,
           coalesce(mpi.is_active, true) as is_active
         from public.messaging_partner_inventory mpi
         where mpi.partner_id = $1::uuid
           and mpi.id = any($2::uuid[])`,
        [partnerId, chunk]
      )
      out.push(...rows)
    }
    return out
  } catch (e) {
    console.warn('[fetchPartnerInventoryWriteCompareFromPg]', e)
    return null
  }
}

export type InventoryRemarketingKeyRow = {
  id: string
  remarketing_id: string | null
}

const INVENTORY_REMARKETING_KEY_PAGE = 8000

/**
 * Chỉ id + remarketing_id — đối soát GET kho khách. Không kéo mô tả/gallery/catalog_json/embedding.
 * `null` = lỗi pool/SQL.
 */
export async function fetchPartnerInventoryRemarketingKeysFromPg(
  partnerId: string
): Promise<InventoryRemarketingKeyRow[] | null> {
  if (!isPgConfigured()) return null
  const pid = String(partnerId ?? '').trim()
  if (!pid) return []
  const all: InventoryRemarketingKeyRow[] = []
  let from = 0
  try {
    while (true) {
      const rows = await pgQuery<{ id: string; remarketing_id: string | null }>(
        `select mpi.id::text as id, mpi.remarketing_id
         from public.messaging_partner_inventory mpi
         where mpi.partner_id = $1::uuid
         order by mpi.id asc
         limit $2 offset $3`,
        [pid, INVENTORY_REMARKETING_KEY_PAGE, from]
      )
      if (rows.length === 0) break
      for (const r of rows) {
        all.push({
          id: String(r.id ?? '').trim(),
          remarketing_id: r.remarketing_id == null ? null : String(r.remarketing_id),
        })
      }
      if (rows.length < INVENTORY_REMARKETING_KEY_PAGE) break
      from += INVENTORY_REMARKETING_KEY_PAGE
    }
    return all.filter((r) => r.id)
  } catch (e) {
    console.warn('[fetchPartnerInventoryRemarketingKeysFromPg]', e)
    return null
  }
}

const CATALOG_CONTENT_ID_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** `remarketing_id` theo vài UUID kho — content id feed, không kéo gallery. */
export async function fetchPartnerRemarketingIdsByInventoryIdsFromPg(
  partnerId: string,
  inventoryIds: string[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!isPgConfigured()) return out
  const pid = String(partnerId ?? '').trim()
  const ids = [
    ...new Set(
      inventoryIds
        .map((id) => String(id ?? '').trim())
        .filter((id) => CATALOG_CONTENT_ID_UUID_RE.test(id))
    ),
  ]
  if (!pid || ids.length === 0) return out
  try {
    const rows = await pgQuery<{ id: string; remarketing_id: string | null }>(
      `select mpi.id::text as id, mpi.remarketing_id
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid and mpi.id = any($2::uuid[])`,
      [pid, ids]
    )
    for (const row of rows) {
      const id = String(row.id ?? '').trim()
      const contentId = catalogContentId({ remarketingId: row.remarketing_id, inventoryId: id })
      if (id && contentId && contentId !== id) out.set(id, contentId)
    }
  } catch (e) {
    console.warn('[fetchPartnerRemarketingIdsByInventoryIdsFromPg]', e)
  }
  return out
}

const INVENTORY_DELETE_CHUNK = 200

const INVENTORY_BUNNY_DELETE_RETURNING = `id, partner_id, image_url, gallery_urls, detail_image_urls,
         material_detail_image_url, real_use_image_url, real_use_image_url_2,
         product_video_url, colors_json, catalog_json, product_info_json, description, stock_note`

const INVENTORY_BUNNY_DELETE_RETURNING_SLIM = `id, partner_id, image_url, product_video_url,
         catalog_json, product_info_json, description, stock_note`

function mapInventoryBunnyDeleteSnapshot(r: Record<string, unknown>): InventoryBunnyDeleteSnapshot {
  return {
    id: r.id == null ? null : String(r.id),
    partner_id: r.partner_id == null ? null : String(r.partner_id),
    image_url: r.image_url,
    gallery_urls: r.gallery_urls,
    detail_image_urls: r.detail_image_urls,
    material_detail_image_url: r.material_detail_image_url,
    real_use_image_url: r.real_use_image_url,
    real_use_image_url_2: r.real_use_image_url_2,
    product_video_url: r.product_video_url,
    colors_json: r.colors_json,
    catalog_json: r.catalog_json,
    product_info_json: r.product_info_json,
    description: r.description,
    stock_note: r.stock_note,
  }
}

async function deleteInventoryChunkReturningSnapshots(
  partnerId: string,
  ids: string[],
  returning: string
): Promise<InventoryBunnyDeleteSnapshot[]> {
  const rows = await pgQuery<Record<string, unknown>>(
    `delete from public.messaging_partner_inventory
     where partner_id = $1::uuid and id = any($2::uuid[])
     returning ${returning}`,
    [partnerId, ids]
  )
  return rows.map(mapInventoryBunnyDeleteSnapshot)
}

/** `true` nếu chạy xong; `false` = không pool hoặc lỗi. */
export async function deletePartnerInventoryByIdsForPartnerFromPg(
  partnerId: string,
  ids: string[]
): Promise<boolean> {
  if (!isPgConfigured()) return false
  if (ids.length === 0) return true
  const snapshots: InventoryBunnyDeleteSnapshot[] = []
  try {
    for (let i = 0; i < ids.length; i += INVENTORY_DELETE_CHUNK) {
      const chunk = ids.slice(i, i + INVENTORY_DELETE_CHUNK)
      let deletedSnapshots: InventoryBunnyDeleteSnapshot[]
      try {
        deletedSnapshots = await deleteInventoryChunkReturningSnapshots(
          partnerId,
          chunk,
          INVENTORY_BUNNY_DELETE_RETURNING
        )
      } catch (e) {
        const err = e as { code?: string }
        if (err.code !== '42703') throw e
        deletedSnapshots = await deleteInventoryChunkReturningSnapshots(
          partnerId,
          chunk,
          INVENTORY_BUNNY_DELETE_RETURNING_SLIM
        )
      }
      snapshots.push(...deletedSnapshots)
      await deletePartnerOutfitPicksFromPg(partnerId, chunk)
      await deleteSingleProductLandingsForInventoryFromPg(partnerId, chunk).catch((error) => {
        console.warn('[deletePartnerInventoryByIdsForPartnerFromPg] ladipage cleanup failed', error)
      })
      const personalizationCleaned = await removePartnerVisitorInventoryIdsFromPg({
        partnerId,
        inventoryIds: chunk,
      })
      if (!personalizationCleaned) {
        console.warn('[deletePartnerInventoryByIdsForPartnerFromPg] visitor personalization cleanup failed', {
          partnerId,
          inventoryIds: chunk,
        })
      }
    }
    bumpInventoryCacheLater(partnerId)
    scheduleBunnyCleanupForDeletedInventory(snapshots)
    return true
  } catch (e) {
    console.warn('[deletePartnerInventoryByIdsForPartnerFromPg]', e)
    return false
  }
}

function inventoryInsertRowParams(r: MessagingPartnerInventoryInsert): unknown[] | null {
  const id = r.id
  const partnerId = r.partner_id
  if (!id || !partnerId) return null
  const nowIso = new Date().toISOString()
  return [
    id,
    partnerId,
    r.sort_order ?? 0,
    r.sku ?? null,
    r.name ?? '',
    r.description ?? '',
    r.stock_note ?? '',
    r.stock_qty ?? 0,
    r.price_hint ?? '',
    r.image_url ?? '',
    r.product_url ?? '',
    r.product_video_url ?? '',
    r.consult_note ?? '',
    r.remarketing_id ?? '',
    r.is_active !== false,
    r.created_at ?? nowIso,
    r.updated_at ?? nowIso,
    computePriceAmountForWrite(r.price_hint),
  ]
}

/**
 * Insert một chunk (import mới). Chỉ các cột nghiệp vụ + timestamp — không đụng embedding/vision.
 * `false` = không pool, thiếu id, hoặc lỗi SQL.
 */
export async function insertPartnerInventoryChunkFromPg(
  rows: MessagingPartnerInventoryInsert[]
): Promise<boolean> {
  if (!isPgConfigured() || rows.length === 0) return false
  try {
    const params: unknown[] = []
    const valuesSql: string[] = []
    let p = 1
    for (const r of rows) {
      const rowParams = inventoryInsertRowParams(r)
      if (!rowParams) return false
      valuesSql.push(
        `($${p++}::uuid, $${p++}::uuid, $${p++}::int, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::int, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::bool, $${p++}::timestamptz, $${p++}::timestamptz, $${p++}::numeric)`
      )
      params.push(...rowParams)
    }
    await getPgPool().query(
      `insert into public.messaging_partner_inventory (
        id, partner_id, sort_order, sku, name, description, stock_note, stock_qty, price_hint,
        image_url, product_url, product_video_url, consult_note, remarketing_id, is_active, created_at, updated_at, price_amount
      ) values ${valuesSql.join(', ')}`,
      params
    )
    for (const id of new Set(rows.map((r) => String(r.partner_id ?? '').trim()).filter(Boolean))) {
      bumpInventoryCacheLater(id)
    }
    return true
  } catch (e) {
    console.warn('[insertPartnerInventoryChunkFromPg]', e)
    return false
  }
}

/**
 * Đánh dấu các dòng kho mới đồng bộ từ web đối tác (GET catalog / Open Catalog API) sẵn sàng tạo vector
 * ngay mà không phải chờ job bản địa hóa hay kiểm hàng giả nội bộ NanoAI.
 * Chỉ tác động khi `image_localization_status` đang trống/'pending' hoặc `counterfeit_risk` đang null.
 */
export async function markExternalCatalogInventoryVectorReadyFromPg(
  partnerId: string,
  inventoryIds: string[],
  source = 'external-catalog-sync'
): Promise<number> {
  if (!isPgConfigured()) return 0
  const ids = Array.from(new Set(inventoryIds.map((id) => String(id || '').trim()).filter(Boolean)))
  if (ids.length === 0) return 0
  const nowIso = new Date().toISOString()
  try {
    const row = await pgQueryOne<{ count: string | number }>(
      `with updated as (
         update public.messaging_partner_inventory
         set image_localization_status = case
               when coalesce(nullif(trim(image_localization_status), ''), 'pending') = 'pending' then 'skipped'
               else image_localization_status
             end,
             counterfeit_risk = case
               when counterfeit_risk is null then jsonb_build_object(
                 'checked', true,
                 'risk', false,
                 'brands', '[]'::jsonb,
                 'source', $3::text,
                 'checked_at', $4::text
               )
               else counterfeit_risk
             end
         where partner_id = $1::uuid
           and id = any($2::uuid[])
           and (
             coalesce(nullif(trim(image_localization_status), ''), 'pending') = 'pending'
             or counterfeit_risk is null
           )
         returning 1
       )
       select count(*)::bigint as count from updated`,
      [partnerId, ids, source, nowIso]
    )
    return Math.max(0, Math.floor(Number(row?.count ?? 0)))
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? String((e as { code?: string }).code) : ''
    if (code === '42703') return 0
    console.warn('[markExternalCatalogInventoryVectorReadyFromPg]', e)
    return 0
  }
}

/**
 * Upsert chunk (`on conflict (id)`) — tương đương upsert REST trước đây; không ghi đè embedding nếu không gửi.
 * `false` = không pool hoặc lỗi.
 */
export async function upsertPartnerInventoryChunkFromPg(
  rows: MessagingPartnerInventoryInsert[]
): Promise<boolean> {
  if (!isPgConfigured() || rows.length === 0) return false
  try {
    const params: unknown[] = []
    const valuesSql: string[] = []
    let p = 1
    for (const r of rows) {
      const rowParams = inventoryInsertRowParams(r)
      if (!rowParams) return false
      valuesSql.push(
        `($${p++}::uuid, $${p++}::uuid, $${p++}::int, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::int, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::text, $${p++}::bool, $${p++}::timestamptz, $${p++}::timestamptz, $${p++}::numeric)`
      )
      params.push(...rowParams)
    }
    await getPgPool().query(
      `insert into public.messaging_partner_inventory (
        id, partner_id, sort_order, sku, name, description, stock_note, stock_qty, price_hint,
        image_url, product_url, product_video_url, consult_note, remarketing_id, is_active, created_at, updated_at, price_amount
      ) values ${valuesSql.join(', ')}
      on conflict (id) do update set
        partner_id = excluded.partner_id,
        sort_order = excluded.sort_order,
        sku = excluded.sku,
        name = excluded.name,
        description = excluded.description,
        stock_note = excluded.stock_note,
        stock_qty = excluded.stock_qty,
        price_hint = excluded.price_hint,
        image_url = excluded.image_url,
        product_url = excluded.product_url,
        product_video_url = excluded.product_video_url,
        consult_note = excluded.consult_note,
        remarketing_id = excluded.remarketing_id,
        is_active = excluded.is_active,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        price_amount = excluded.price_amount
      where public.messaging_partner_inventory.partner_id = excluded.partner_id`,
      params
    )
    for (const id of new Set(rows.map((r) => String(r.partner_id ?? '').trim()).filter(Boolean))) {
      bumpInventoryCacheLater(id)
    }
    return true
  } catch (e) {
    console.warn('[upsertPartnerInventoryChunkFromPg]', e)
    return false
  }
}

export type InventoryCatalogPatchRow = {
  id: string
  partnerId: string
  catalog: InventoryCatalog188Fields
  materialNote?: string
}

/** Ghi cột catalog 188 + sizes/colors/gallery có cấu trúc sau upsert core. */
const CATALOG_PATCH_CHUNK = 200

function finiteIntOrNull(value: unknown): number | null {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  return Math.round(n)
}

function catalogPatchJsonRow(r: InventoryCatalogPatchRow): Record<string, unknown> {
  return {
    id: r.id,
    catalog_json: r.catalog.catalog_json ?? {},
    brand_name: r.catalog.brand_name || null,
    source_origin: r.catalog.source_origin || null,
    chinese_name: r.catalog.chinese_name || null,
    deposit_required: r.catalog.deposit_required === true,
    category_l1: r.catalog.category_l1 || null,
    category_l2: r.catalog.category_l2 || null,
    category_l3: r.catalog.category_l3 || null,
    likes_count: Math.max(0, Math.round(Number(r.catalog.likes_count) || 0)),
    purchases_count: Math.max(0, Math.round(Number(r.catalog.purchases_count) || 0)),
    reviews_count: Math.max(0, Math.round(Number(r.catalog.reviews_count) || 0)),
    questions_count: Math.max(0, Math.round(Number(r.catalog.questions_count) || 0)),
    rating_score: Number(r.catalog.rating_score) || 0,
    catalog_slug: r.catalog.catalog_slug || null,
    style: r.catalog.style || null,
    color_summary: r.catalog.color_summary || null,
    occasion: r.catalog.occasion || null,
    weight: r.catalog.weight || null,
    features_json: r.catalog.features_json ?? [],
    product_info_json: r.catalog.product_info_json ?? null,
    source_shop_name: r.catalog.source_shop_name || null,
    source_shop_id: r.catalog.source_shop_id || null,
    source_shop_name_chinese: r.catalog.source_shop_name_chinese || null,
    price_low_hint: r.catalog.price_low_hint || null,
    price_high_hint: r.catalog.price_high_hint || null,
    rating_group_id: finiteIntOrNull(r.catalog.rating_group_id),
    question_group_id: finiteIntOrNull(r.catalog.question_group_id),
    colors: r.catalog.colors ?? [],
    sizes: r.catalog.sizes ?? [],
    gallery_urls: r.catalog.gallery_urls ?? [],
    detail_image_urls: r.catalog.detail_image_urls ?? [],
    material_note: (r.materialNote ?? r.catalog.material_note ?? '').trim(),
    cost_cny: r.catalog.cost_cny ?? null,
    cost_vnd: r.catalog.cost_vnd ?? null,
    write_cost_cny: r.catalog.write_cost_cny === true,
    write_cost_vnd: r.catalog.write_cost_vnd === true,
  }
}

const CATALOG_PATCH_SQL = `update public.messaging_partner_inventory as mpi set
  catalog_json = v.catalog_json,
  brand_name = v.brand_name,
  source_origin = v.source_origin,
  chinese_name = v.chinese_name,
  deposit_required = v.deposit_required,
  category_l1 = v.category_l1,
  category_l2 = v.category_l2,
  category_l3 = v.category_l3,
  likes_count = v.likes_count,
  purchases_count = v.purchases_count,
  reviews_count = v.reviews_count,
  questions_count = v.questions_count,
  rating_score = v.rating_score,
  catalog_slug = v.catalog_slug,
  style = v.style,
  color_summary = v.color_summary,
  occasion = v.occasion,
  weight = v.weight,
  features_json = v.features_json,
  product_info_json = v.product_info_json,
  source_shop_name = v.source_shop_name,
  source_shop_id = v.source_shop_id,
  source_shop_name_chinese = v.source_shop_name_chinese,
  price_low_hint = v.price_low_hint,
  price_high_hint = v.price_high_hint,
  rating_group_id = v.rating_group_id,
  question_group_id = v.question_group_id,
  colors_json = v.colors,
  sizes_json = v.sizes,
  gallery_urls = v.gallery_urls,
  detail_image_urls = v.detail_image_urls,
  material_note = case
    when coalesce(trim(v.material_note), '') = '' then mpi.material_note
    else v.material_note
  end,
  cost_cny = case when v.write_cost_cny then v.cost_cny else mpi.cost_cny end,
  cost_vnd = case when v.write_cost_vnd then v.cost_vnd else mpi.cost_vnd end
from jsonb_to_recordset($1::jsonb) as v(
  id uuid,
  catalog_json jsonb,
  brand_name text,
  source_origin text,
  chinese_name text,
  deposit_required boolean,
  category_l1 text,
  category_l2 text,
  category_l3 text,
  likes_count int,
  purchases_count int,
  reviews_count int,
  questions_count int,
  rating_score numeric,
  catalog_slug text,
  style text,
  color_summary text,
  occasion text,
  weight text,
  features_json jsonb,
  product_info_json jsonb,
  source_shop_name text,
  source_shop_id text,
  source_shop_name_chinese text,
  price_low_hint text,
  price_high_hint text,
  rating_group_id int,
  question_group_id int,
  colors jsonb,
  sizes jsonb,
  gallery_urls jsonb,
  detail_image_urls jsonb,
  material_note text,
  cost_cny double precision,
  cost_vnd double precision,
  write_cost_cny boolean,
  write_cost_vnd boolean
)
where mpi.id = v.id and mpi.partner_id = $2::uuid`

/** Đồng bộ nhóm đánh giá trên kho sau khi danh mục cấp 3 nhận mã riêng. */
export async function patchInventoryRatingGroupsFromPg(
  partnerId: string,
  rows: Array<{ inventoryId: string; ratingGroupId: number }>
): Promise<boolean> {
  if (!isPgConfigured() || rows.length === 0) return true
  const payload = rows
    .map((row) => ({
      id: row.inventoryId,
      gid: Math.round(Number(row.ratingGroupId) || 0),
    }))
    .filter((row) => row.id && row.gid > 0)
  if (payload.length === 0) return true
  try {
    await getPgPool().query(
      `update public.messaging_partner_inventory as mpi
       set rating_group_id = v.gid,
           catalog_json = jsonb_set(
             coalesce(mpi.catalog_json, '{}'::jsonb),
             '{group_rating}',
             to_jsonb(v.gid),
             true
           )
       from jsonb_to_recordset($2::jsonb) as v(id uuid, gid int)
       where mpi.id = v.id and mpi.partner_id = $1::uuid`,
      [partnerId, JSON.stringify(payload)]
    )
    return true
  } catch (e) {
    console.warn('[patchInventoryRatingGroupsFromPg]', e)
    return false
  }
}

export async function applyPartnerInventoryCatalogPatchFromPg(
  rows: InventoryCatalogPatchRow[]
): Promise<boolean> {
  if (!isPgConfigured() || rows.length === 0) return true
  try {
    const byPartner = new Map<string, InventoryCatalogPatchRow[]>()
    for (const row of rows) {
      const list = byPartner.get(row.partnerId) ?? []
      list.push(row)
      byPartner.set(row.partnerId, list)
    }
    for (const [partnerId, partnerRows] of byPartner) {
      for (let i = 0; i < partnerRows.length; i += CATALOG_PATCH_CHUNK) {
        const chunk = partnerRows.slice(i, i + CATALOG_PATCH_CHUNK)
        await getPgPool().query(CATALOG_PATCH_SQL, [JSON.stringify(chunk.map(catalogPatchJsonRow)), partnerId])
      }
      bumpInventoryCacheLater(partnerId)
    }
    return true
  } catch (e) {
    if (isMissingCatalog188ColumnError(e) || isMissingProductStudioColumnError(e)) {
      console.warn('[applyPartnerInventoryCatalogPatchFromPg] catalog columns missing — skip patch')
      return true
    }
    console.warn('[applyPartnerInventoryCatalogPatchFromPg]', e)
    return false
  }
}

export type PartnerInventoryEmbeddingStatsAgg = {
  total: number
  eligible: number
  done: number
  pending: number
  failed: number
}

/** Thống kê embedding (cùng logic vòng lặp dashboard). `null` = lỗi / không pool. */
export async function fetchPartnerInventoryEmbeddingStatsFromPg(
  partnerId: string
): Promise<PartnerInventoryEmbeddingStatsAgg | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{
      total: string | number
      eligible: string | number
      done: string | number
      pending: string | number
      failed: string | number
    }>(
      `with inv as (
         select *
         from public.messaging_partner_inventory
         where partner_id = $1::uuid
       ),
       el as (
         select *
         from inv
         where coalesce(is_active, true)
           and (
             trim(coalesce(image_url, '')) ~* '^https?://'
             or trim(coalesce(image_url, '')) like '//%'
           )
           and ${inventoryVectorReadySql('')}
       )
       select
         (select count(*)::bigint from inv) as total,
         (select count(*)::bigint from el) as eligible,
         (select count(*)::bigint from el where image_embedding_updated_at is not null) as done,
         (select count(*)::bigint from el where image_embedding_updated_at is null) as pending,
         (select count(*)::bigint from el where trim(coalesce(image_embedding_error, '')) <> ''
           and not (
             image_embedding_json is not null
             and nullif(trim(coalesce(image_embedding_vec::text, '')), '') is not null
           )) as failed`,
      [partnerId]
    )
    if (!row) return null
    const n = (v: string | number) => Math.max(0, Math.floor(Number(v)))
    return {
      total: n(row.total),
      eligible: n(row.eligible),
      done: n(row.done),
      pending: n(row.pending),
      failed: n(row.failed),
    }
  } catch (e) {
    if (isMissingInventoryTableError(e)) {
      return { total: 0, eligible: 0, done: 0, pending: 0, failed: 0 }
    }
    console.warn('[fetchPartnerInventoryEmbeddingStatsFromPg]', e)
    return null
  }
}

export type PartnerInventoryEmbeddingErrorRow = {
  id: string
  sku: string | null
  name: string
  image_url: string
  image_embedding_error: string | null
  image_embedding_updated_at: string | null
  text_embedding_error: string | null
  text_embedding_updated_at: string | null
}

const INVENTORY_EMBEDDING_ERROR_WHERE = `coalesce(mpi.is_active, true)
  and (
    (
      trim(coalesce(mpi.image_embedding_error, '')) <> ''
      and not (
        mpi.image_embedding_json is not null
        and nullif(trim(coalesce(mpi.image_embedding_vec::text, '')), '') is not null
      )
    )
    or (
      trim(coalesce(mpi.text_embedding_error, '')) <> ''
      and not (
        mpi.text_embedding_json is not null
        and nullif(trim(coalesce(mpi.text_embedding_vec::text, '')), '') is not null
      )
    )
  )`

const INVENTORY_IMAGE_EMBED_STALE_ERROR_WHERE = `trim(coalesce(image_embedding_error, '')) <> ''
  and image_embedding_json is not null
  and nullif(trim(coalesce(image_embedding_vec::text, '')), '') is not null`

const INVENTORY_TEXT_EMBED_STALE_ERROR_WHERE = `trim(coalesce(text_embedding_error, '')) <> ''
  and text_embedding_json is not null
  and nullif(trim(coalesce(text_embedding_vec::text, '')), '') is not null`

/** Xóa lỗi embedding ảnh cũ khi vector đã có đủ — tránh đếm lỗi ảo sau retry thành công. */
export async function clearStalePartnerInventoryImageEmbeddingErrorsFromPg(
  partnerId: string
): Promise<number | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ count: string | number }>(
      `with cleared as (
         update public.messaging_partner_inventory
         set image_embedding_error = '',
             updated_at = now()
         where partner_id = $1::uuid
           and ${INVENTORY_IMAGE_EMBED_STALE_ERROR_WHERE}
         returning 1
       )
       select count(*)::bigint as count from cleared`,
      [partnerId]
    )
    return Math.max(0, Math.floor(Number(row?.count ?? 0)))
  } catch (e) {
    if (isMissingInventoryTableError(e)) return 0
    console.warn('[clearStalePartnerInventoryImageEmbeddingErrorsFromPg]', e)
    return null
  }
}

/** Xóa lỗi embedding văn bản cũ khi vector đã có đủ. */
export async function clearStalePartnerInventoryTextEmbeddingErrorsFromPg(
  partnerId: string
): Promise<number | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ count: string | number }>(
      `with cleared as (
         update public.messaging_partner_inventory
         set text_embedding_error = '',
             updated_at = now()
         where partner_id = $1::uuid
           and ${INVENTORY_TEXT_EMBED_STALE_ERROR_WHERE}
         returning 1
       )
       select count(*)::bigint as count from cleared`,
      [partnerId]
    )
    return Math.max(0, Math.floor(Number(row?.count ?? 0)))
  } catch (e) {
    if (isMissingInventoryTableError(e)) return 0
    console.warn('[clearStalePartnerInventoryTextEmbeddingErrorsFromPg]', e)
    return null
  }
}

function mapPartnerInventoryEmbeddingErrorRow(r: {
  id: string
  sku: string | null
  name: string
  image_url: string
  image_embedding_error: string | null
  image_embedding_updated_at: string | null
  text_embedding_error: string | null
  text_embedding_updated_at: string | null
}): PartnerInventoryEmbeddingErrorRow {
  return {
    id: r.id,
    sku: r.sku,
    name: r.name ?? '',
    image_url: r.image_url ?? '',
    image_embedding_error: r.image_embedding_error,
    image_embedding_updated_at: r.image_embedding_updated_at,
    text_embedding_error: r.text_embedding_error,
    text_embedding_updated_at: r.text_embedding_updated_at,
  }
}

/** Số sản phẩm active có ít nhất một lỗi vector ảnh hoặc văn bản. */
export async function fetchPartnerInventoryEmbeddingErrorCountFromPg(
  partnerId: string
): Promise<number | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{ count: string | number }>(
      `select count(*)::bigint as count
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and ${INVENTORY_EMBEDDING_ERROR_WHERE}`,
      [partnerId]
    )
    if (!row) return 0
    return Math.max(0, Math.floor(Number(row.count)))
  } catch (e) {
    if (isMissingInventoryTableError(e)) return 0
    console.warn('[fetchPartnerInventoryEmbeddingErrorCountFromPg]', e)
    return null
  }
}

/** Trang danh sách lỗi vector — mới nhất trước. */
export async function fetchPartnerInventoryEmbeddingErrorsPageFromPg(
  partnerId: string,
  offset: number,
  limit: number
): Promise<PartnerInventoryEmbeddingErrorRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(1, Math.min(500, Math.floor(limit)))
  const off = Math.max(0, Math.floor(offset))
  try {
    const rows = await pgQuery<{
      id: string
      sku: string | null
      name: string
      image_url: string
      image_embedding_error: string | null
      image_embedding_updated_at: string | null
      text_embedding_error: string | null
      text_embedding_updated_at: string | null
    }>(
      `select
         mpi.id::text as id,
         mpi.sku,
         coalesce(mpi.name, '') as name,
         coalesce(mpi.image_url, '') as image_url,
         nullif(trim(coalesce(mpi.image_embedding_error, '')), '') as image_embedding_error,
         mpi.image_embedding_updated_at::text as image_embedding_updated_at,
         nullif(trim(coalesce(mpi.text_embedding_error, '')), '') as text_embedding_error,
         mpi.text_embedding_updated_at::text as text_embedding_updated_at
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and ${INVENTORY_EMBEDDING_ERROR_WHERE}
       order by greatest(
         coalesce(mpi.image_embedding_updated_at, '1970-01-01'::timestamptz),
         coalesce(mpi.text_embedding_updated_at, '1970-01-01'::timestamptz)
       ) desc,
       mpi.id asc
       limit $2 offset $3`,
      [partnerId, lim, off]
    )
    return rows.map(mapPartnerInventoryEmbeddingErrorRow)
  } catch (e) {
    if (isMissingInventoryTableError(e)) return []
    console.warn('[fetchPartnerInventoryEmbeddingErrorsPageFromPg]', e)
    return null
  }
}

/** Toàn bộ lỗi vector để export CSV (giới hạn an toàn). */
export async function fetchPartnerInventoryEmbeddingErrorsAllFromPg(
  partnerId: string,
  maxRows = 15000
): Promise<PartnerInventoryEmbeddingErrorRow[] | null> {
  if (!isPgConfigured()) return null
  const cap = Math.max(1, Math.min(50000, Math.floor(maxRows)))
  try {
    const rows = await pgQuery<{
      id: string
      sku: string | null
      name: string
      image_url: string
      image_embedding_error: string | null
      image_embedding_updated_at: string | null
      text_embedding_error: string | null
      text_embedding_updated_at: string | null
    }>(
      `select
         mpi.id::text as id,
         mpi.sku,
         coalesce(mpi.name, '') as name,
         coalesce(mpi.image_url, '') as image_url,
         nullif(trim(coalesce(mpi.image_embedding_error, '')), '') as image_embedding_error,
         mpi.image_embedding_updated_at::text as image_embedding_updated_at,
         nullif(trim(coalesce(mpi.text_embedding_error, '')), '') as text_embedding_error,
         mpi.text_embedding_updated_at::text as text_embedding_updated_at
       from public.messaging_partner_inventory mpi
       where mpi.partner_id = $1::uuid
         and ${INVENTORY_EMBEDDING_ERROR_WHERE}
       order by greatest(
         coalesce(mpi.image_embedding_updated_at, '1970-01-01'::timestamptz),
         coalesce(mpi.text_embedding_updated_at, '1970-01-01'::timestamptz)
       ) desc,
       mpi.id asc
       limit $2`,
      [partnerId, cap]
    )
    return rows.map(mapPartnerInventoryEmbeddingErrorRow)
  } catch (e) {
    if (isMissingInventoryTableError(e)) return []
    console.warn('[fetchPartnerInventoryEmbeddingErrorsAllFromPg]', e)
    return null
  }
}

/**
 * Thống kê embedding văn bản (tên + giá + ghi chú tư vấn). `eligible` = dòng active có ít nhất một trường để embed.
 */
export async function fetchPartnerInventoryTextEmbeddingStatsFromPg(
  partnerId: string
): Promise<PartnerInventoryEmbeddingStatsAgg | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<{
      total: string | number
      eligible: string | number
      done: string | number
      pending: string | number
      failed: string | number
    }>(
      `with inv as (
         select *
         from public.messaging_partner_inventory
         where partner_id = $1::uuid
       ),
       el as (
         select *
         from inv
         where coalesce(is_active, true)
           and (
             trim(coalesce(name, '')) <> ''
             or trim(coalesce(price_hint, '')) <> ''
             or trim(coalesce(consult_note, '')) <> ''
           )
       )
       select
         (select count(*)::bigint from inv) as total,
         (select count(*)::bigint from el) as eligible,
         (select count(*)::bigint from el where text_embedding_updated_at is not null) as done,
         (select count(*)::bigint from el where text_embedding_updated_at is null) as pending,
         (select count(*)::bigint from el where trim(coalesce(text_embedding_error, '')) <> ''
           and not (
             text_embedding_json is not null
             and nullif(trim(coalesce(text_embedding_vec::text, '')), '') is not null
           )) as failed`,
      [partnerId]
    )
    if (!row) return null
    const n = (v: string | number) => Math.max(0, Math.floor(Number(v)))
    return {
      total: n(row.total),
      eligible: n(row.eligible),
      done: n(row.done),
      pending: n(row.pending),
      failed: n(row.failed),
    }
  } catch (e) {
    if (isMissingInventoryTableError(e)) {
      return { total: 0, eligible: 0, done: 0, pending: 0, failed: 0 }
    }
    console.warn('[fetchPartnerInventoryTextEmbeddingStatsFromPg]', e)
    return null
  }
}

/** Ghi chất liệu suy từ ảnh / shop — dùng lại cho lượt hỏi sau. */
export async function updatePartnerInventoryMaterialNoteFromPg(
  partnerId: string,
  inventoryId: string,
  materialNote: string
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const note = String(materialNote ?? '').trim().slice(0, 2000)
  if (!note) return false
  try {
    const r = await getPgPool().query(
      `update public.messaging_partner_inventory
       set material_note = $3,
           updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, inventoryId, note]
    )
    return (r.rowCount ?? 0) > 0
  } catch (e) {
    console.warn('[updatePartnerInventoryMaterialNoteFromPg]', e)
    return false
  }
}

/** URL ảnh collage chi tiết chất liệu (public HTTPS) — cache theo mặt hàng. */
export async function updatePartnerInventoryMaterialDetailImageUrlFromPg(
  partnerId: string,
  inventoryId: string,
  materialDetailImageUrl: string
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const u = String(materialDetailImageUrl ?? '').trim().slice(0, 2000)
  if (!u || !/^https?:\/\//i.test(u)) return false
  try {
    const r = await getPgPool().query(
      `update public.messaging_partner_inventory
       set material_detail_image_url = $3,
           updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, inventoryId, u]
    )
    return (r.rowCount ?? 0) > 0
  } catch (e) {
    console.warn('[updatePartnerInventoryMaterialDetailImageUrlFromPg]', e)
    return false
  }
}

/** Ảnh minh họa khách dùng/mặc sản phẩm (public HTTPS) — cache theo mặt hàng; slot 1 hoặc 2. */
export async function updatePartnerInventoryRealUseImageUrlAtSlotFromPg(
  partnerId: string,
  inventoryId: string,
  realUseImageUrl: string,
  slot: 1 | 2
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const u = String(realUseImageUrl ?? '').trim().slice(0, 2000)
  if (!u || !/^https?:\/\//i.test(u)) return false
  const col = slot === 1 ? 'real_use_image_url' : 'real_use_image_url_2'
  try {
    const r = await getPgPool().query(
      `update public.messaging_partner_inventory
       set ${col} = $3,
           updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, inventoryId, u]
    )
    return (r.rowCount ?? 0) > 0
  } catch (e) {
    console.warn('[updatePartnerInventoryRealUseImageUrlAtSlotFromPg]', e)
    return false
  }
}

export async function updatePartnerInventoryRealUseImageUrlFromPg(
  partnerId: string,
  inventoryId: string,
  realUseImageUrl: string
): Promise<boolean> {
  return updatePartnerInventoryRealUseImageUrlAtSlotFromPg(partnerId, inventoryId, realUseImageUrl, 1)
}

export async function updatePartnerInventoryDashboardItemFromPg(
  partnerId: string,
  itemId: string,
  fields: {
    name: string
    sku: string | null
    description: string
    stock_note: string
    stock_qty: number
    price_hint: string
    image_url: string
    product_url: string
    product_video_url: string
    consult_note: string
    material_note: string
    material_detail_image_url: string
    real_use_image_url: string
    real_use_image_url_2: string
    remarketing_id: string | null
    sort_order: number
    updated_at: string
    sale_price_amount?: number | null
    sale_starts_at?: string | null
    sale_ends_at?: string | null
    cost_cny?: number | null
    cost_vnd?: number | null
  }
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const writeCosts = fields.cost_cny !== undefined || fields.cost_vnd !== undefined
  const params: unknown[] = [
    partnerId,
    itemId,
    fields.name,
    fields.sku,
    fields.description,
    fields.stock_note,
    fields.stock_qty,
    fields.price_hint,
    fields.image_url,
    fields.product_url,
    fields.product_video_url,
    fields.consult_note,
    fields.material_note,
    fields.material_detail_image_url,
    fields.real_use_image_url,
    fields.real_use_image_url_2,
    fields.remarketing_id,
    fields.sort_order,
    fields.updated_at,
    computePriceAmountForWrite(fields.price_hint),
    fields.sale_price_amount == null ? null : Math.max(0, Number(fields.sale_price_amount)),
    fields.sale_starts_at || null,
    fields.sale_ends_at || null,
  ]
  if (writeCosts) params.push(fields.cost_cny ?? null, fields.cost_vnd ?? null)
  const sqlHead = `update public.messaging_partner_inventory set
        name = $3,
        sku = $4,
        description = $5,
        stock_note = $6,
        stock_qty = $7,
        price_hint = $8,
        image_url = $9,
        product_url = $10,
        product_video_url = $11,
        consult_note = $12,
        material_note = $13,
        material_detail_image_url = $14,
        real_use_image_url = $15,
        real_use_image_url_2 = $16,
        remarketing_id = $17,
        sort_order = $18,
        is_active = true,
        price_amount = $20::numeric,
        sale_price_amount = $21::numeric,
        sale_starts_at = $22::timestamptz,
        sale_ends_at = $23::timestamptz,
        updated_at = $19::timestamptz`
  const sqlCosts = `,
        cost_cny = $24::double precision,
        cost_vnd = $25::double precision`
  const sqlWhere = `
       where partner_id = $1::uuid and id = $2::uuid`
  try {
    const r = await getPgPool().query(
      sqlHead + (writeCosts ? sqlCosts : '') + sqlWhere,
      params
    )
    if ((r.rowCount ?? 0) > 0) bumpInventoryCacheLater(partnerId)
    return (r.rowCount ?? 0) > 0
  } catch (e) {
    if (
      writeCosts &&
      isMissingImportCostColumnError(e) &&
      fields.cost_cny == null &&
      fields.cost_vnd == null
    ) {
      try {
        const r = await getPgPool().query(sqlHead + sqlWhere, params.slice(0, -2))
        if ((r.rowCount ?? 0) > 0) bumpInventoryCacheLater(partnerId)
        return (r.rowCount ?? 0) > 0
      } catch (e2) {
        console.warn('[updatePartnerInventoryDashboardItemFromPg]', e2)
        return false
      }
    }
    console.warn('[updatePartnerInventoryDashboardItemFromPg]', e)
    return false
  }
}

export async function insertPartnerInventoryDashboardItemFromPg(
  partnerId: string,
  fields: {
    name: string
    sku: string | null
    description: string
    stock_note: string
    stock_qty: number
    price_hint: string
    image_url: string
    product_url: string
    product_video_url: string
    consult_note: string
    material_note: string
    material_detail_image_url: string
    real_use_image_url: string
    real_use_image_url_2: string
    remarketing_id: string | null
    sort_order: number
    created_at: string
    updated_at: string
    cost_cny?: number | null
    cost_vnd?: number | null
  }
): Promise<string | null> {
  if (!isPgConfigured()) return null
  const writeCosts = fields.cost_cny !== undefined || fields.cost_vnd !== undefined
  const params: unknown[] = [
    partnerId,
    fields.name,
    fields.sku,
    fields.description,
    fields.stock_note,
    fields.stock_qty,
    fields.price_hint,
    fields.image_url,
    fields.product_url,
    fields.product_video_url,
    fields.consult_note,
    fields.material_note,
    fields.material_detail_image_url,
    fields.real_use_image_url,
    fields.real_use_image_url_2,
    fields.remarketing_id,
    fields.sort_order,
    fields.created_at,
    fields.updated_at,
    computePriceAmountForWrite(fields.price_hint),
  ]
  if (writeCosts) params.push(fields.cost_cny ?? null, fields.cost_vnd ?? null)
  const sqlHead = `insert into public.messaging_partner_inventory (
        partner_id, name, sku, description, stock_note, stock_qty, price_hint, image_url, product_url, product_video_url, consult_note,
        material_note, material_detail_image_url, real_use_image_url, real_use_image_url_2, remarketing_id,
        sort_order, is_active, price_amount, created_at, updated_at`
  const sqlCostsCols = `, cost_cny, cost_vnd`
  const sqlValues = `) values (
        $1::uuid, $2, $3, $4, $5, $6::int, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, true, $20::numeric, $18::timestamptz, $19::timestamptz`
  const sqlCostVals = `, $21::double precision, $22::double precision`
  const sqlTail = `
      )
      returning id::text as id`
  try {
    const row = await pgQueryOne<{ id: string }>(
      sqlHead + (writeCosts ? sqlCostsCols : '') + sqlValues + (writeCosts ? sqlCostVals : '') + sqlTail,
      params
    )
    if (row?.id) bumpInventoryCacheLater(partnerId)
    return row?.id ?? null
  } catch (e) {
    if (
      writeCosts &&
      isMissingImportCostColumnError(e) &&
      fields.cost_cny == null &&
      fields.cost_vnd == null
    ) {
      try {
        const row = await pgQueryOne<{ id: string }>(
          sqlHead + sqlValues + sqlTail,
          params.slice(0, -2)
        )
        if (row?.id) bumpInventoryCacheLater(partnerId)
        return row?.id ?? null
      } catch (e2) {
        console.warn('[insertPartnerInventoryDashboardItemFromPg]', e2)
        return null
      }
    }
    console.warn('[insertPartnerInventoryDashboardItemFromPg]', e)
    return null
  }
}

/**
 * PS.9 — tạo dòng kho từ Product Studio (thủ công hoặc AI). Khác `insertPartnerInventoryDashboardItemFromPg`:
 * dùng cột structured `colors_json`/`sizes_json` làm nguồn thật (không giấu trong `description`/`stock_note`
 * như quy ước cũ) — `description` giữ đúng vai trò mô tả sản phẩm thật, `stock_note` để trống.
 */
export async function insertPartnerInventoryFromProductStudioFromPg(
  partnerId: string,
  fields: {
    name: string
    description: string
    priceAmount: number
    colors: { name: string; img: string }[]
    sizes: string[]
    mainImage: string
    galleryUrls: string[]
    detailImageUrls: string[]
    material: string
    /** Ảnh collage chất liệu (Studio) — cột `material_detail_image_url`, tách khỏi gallery/chi tiết như 188. */
    materialDetailImageUrl?: string | null
    stockQty: number
    origin: 'manual' | 'manual_ai'
    productStudioJobId: string | null
    productStudioMeta: Record<string, unknown> | null
    sku?: string | null
    remarketingId?: string | null
  }
): Promise<string | null> {
  if (!isPgConfigured()) return null
  try {
    const now = new Date().toISOString()
    const priceHint = formatVndForInventoryWrite(fields.priceAmount)
    const nextSortOrderRow = await pgQueryOne<{ next: number }>(
      `select coalesce(max(sort_order), 0) + 1 as next from public.messaging_partner_inventory where partner_id = $1::uuid`,
      [partnerId]
    )
    const sortOrder = nextSortOrderRow?.next ?? 0
    const row = await pgQueryOne<{ id: string }>(
      `insert into public.messaging_partner_inventory (
         partner_id, name, description, stock_note, stock_qty, price_hint, image_url, material_note,
         material_detail_image_url,
         sort_order, is_active, price_amount, colors_json, sizes_json, gallery_urls, detail_image_urls,
         product_studio_meta, origin, product_studio_job_id, sku, remarketing_id, created_at, updated_at
       ) values (
         $1::uuid, $2, $3, '', $4::int, $5, $6, $7, $8,
         $9::int, true, $10::numeric, $11::jsonb, $12::jsonb, $13::jsonb, $14::jsonb,
         $15::jsonb, $16, $17::uuid, $19, $20, $18::timestamptz, $18::timestamptz
       )
       returning id::text as id`,
      [
        partnerId,
        fields.name.trim().slice(0, 500),
        fields.description.trim(),
        Math.max(0, Math.round(fields.stockQty)),
        priceHint,
        fields.mainImage.trim(),
        fields.material.trim().slice(0, 2000),
        (fields.materialDetailImageUrl || '').trim() || null,
        sortOrder,
        fields.priceAmount > 0 ? fields.priceAmount : null,
        JSON.stringify(fields.colors),
        JSON.stringify(fields.sizes),
        JSON.stringify(fields.galleryUrls),
        JSON.stringify(fields.detailImageUrls),
        fields.productStudioMeta ? JSON.stringify(fields.productStudioMeta) : null,
        fields.origin,
        fields.productStudioJobId,
        now,
        (fields.sku || '').trim() || null,
        (fields.remarketingId || '').trim() || null,
      ]
    )
    if (row?.id) bumpInventoryCacheLater(partnerId)
    return row?.id ?? null
  } catch (e) {
    console.error('[insertPartnerInventoryFromProductStudioFromPg]', e)
    return null
  }
}

export async function fetchPartnerInventoryByStudioJobFromPg(
  partnerId: string,
  jobId: string
): Promise<{ id: string; sku: string; remarketingId: string } | null> {
  if (!isPgConfigured()) return null
  const row = await pgQueryOne<{ id: string; sku: string | null; remarketing_id: string | null }>(
    `select id::text as id, sku, remarketing_id
     from public.messaging_partner_inventory
     where partner_id = $1::uuid and product_studio_job_id = $2::uuid
     limit 1`,
    [partnerId, jobId]
  )
  if (!row?.id) return null
  return { id: row.id, sku: (row.sku || '').trim(), remarketingId: (row.remarketing_id || '').trim() }
}

export async function listPartnerInventorySkuCodesFromPg(partnerId: string): Promise<string[]> {
  if (!isPgConfigured()) return []
  const rows = await pgQuery<{ sku: string | null }>(
    `select sku from public.messaging_partner_inventory
     where partner_id = $1::uuid and coalesce(sku, '') <> ''`,
    [partnerId]
  )
  return rows.map((row) => (row.sku || '').trim()).filter(Boolean)
}

export async function updatePartnerInventoryFromProductStudioFromPg(
  partnerId: string,
  inventoryId: string,
  fields: {
    name: string
    description: string
    priceAmount: number
    colors: { name: string; img: string }[]
    sizes: string[]
    mainImage: string
    galleryUrls: string[]
    detailImageUrls: string[]
    material: string
    materialDetailImageUrl?: string | null
    stockQty: number
    origin: 'manual' | 'manual_ai'
    productStudioMeta: Record<string, unknown> | null
    sku?: string | null
    remarketingId?: string | null
  }
): Promise<string | null> {
  if (!isPgConfigured()) return null
  try {
    const now = new Date().toISOString()
    const row = await pgQueryOne<{ id: string }>(
      `update public.messaging_partner_inventory set
         name = $3,
         description = $4,
         stock_qty = $5::int,
         price_hint = $6,
         image_url = $7,
         material_note = $8,
         material_detail_image_url = $9,
         price_amount = $10::numeric,
         colors_json = $11::jsonb,
         sizes_json = $12::jsonb,
         gallery_urls = $13::jsonb,
         detail_image_urls = $14::jsonb,
         product_studio_meta = $15::jsonb,
         origin = $16,
         sku = coalesce($17, sku),
         remarketing_id = coalesce($18, remarketing_id),
         updated_at = $19::timestamptz
       where partner_id = $1::uuid and id = $2::uuid
       returning id::text as id`,
      [
        partnerId,
        inventoryId,
        fields.name.trim().slice(0, 500),
        fields.description.trim(),
        Math.max(0, Math.round(fields.stockQty)),
        formatVndForInventoryWrite(fields.priceAmount),
        fields.mainImage.trim(),
        fields.material.trim().slice(0, 2000),
        (fields.materialDetailImageUrl || '').trim() || null,
        fields.priceAmount > 0 ? fields.priceAmount : null,
        JSON.stringify(fields.colors),
        JSON.stringify(fields.sizes),
        JSON.stringify(fields.galleryUrls),
        JSON.stringify(fields.detailImageUrls),
        fields.productStudioMeta ? JSON.stringify(fields.productStudioMeta) : null,
        fields.origin,
        (fields.sku || '').trim() || null,
        (fields.remarketingId || '').trim() || null,
        now,
      ]
    )
    if (row?.id) bumpInventoryCacheLater(partnerId)
    return row?.id ?? null
  } catch (e) {
    console.error('[updatePartnerInventoryFromProductStudioFromPg]', e)
    return null
  }
}

export async function updatePartnerInventoryDescriptionFromPg(
  partnerId: string,
  inventoryId: string,
  description: string
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const row = await pgQueryOne<{ id: string }>(
    `update public.messaging_partner_inventory
     set description = $3, updated_at = now()
     where partner_id = $1::uuid and id = $2::uuid
     returning id::text as id`,
    [partnerId, inventoryId, description.trim()]
  )
  if (row?.id) bumpInventoryCacheLater(partnerId)
  return Boolean(row?.id)
}

function formatVndForInventoryWrite(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return ''
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}đ`
}

export async function countPartnerInventoryFromPg(partnerId: string): Promise<number> {
  if (!isPgConfigured()) return 0
  try {
    const row = await pgQueryOne<{ cnt: number }>(
      `select count(*)::int as cnt from public.messaging_partner_inventory where partner_id = $1::uuid`,
      [partnerId]
    )
    return row?.cnt ?? 0
  } catch (e) {
    console.warn('[countPartnerInventoryFromPg]', e)
    return 0
  }
}

export async function fetchPartnerInventorySkusFromPg(
  partnerId: string,
  skus: string[]
): Promise<Set<string>> {
  const out = new Set<string>()
  if (!isPgConfigured() || skus.length === 0) return out
  try {
    const rows = await pgQuery<{ sku: string }>(
      `select sku from public.messaging_partner_inventory
       where partner_id = $1::uuid and sku = any($2::text[])`,
      [partnerId, skus]
    )
    for (const r of rows) {
      const sku = String(r.sku ?? '').trim()
      if (sku) out.add(sku)
    }
  } catch (e) {
    console.warn('[fetchPartnerInventorySkusFromPg]', e)
  }
  return out
}

/**
 * Insert sản phẩm demo shop (fashion) — đủ cột Product Studio + SKU/consult/ảnh thực tế.
 * `description` là mô tả thật; màu/size nằm ở `colors_json`/`sizes_json`.
 * Cột catalog 188 (brand / origin / product_info…) ghi sau bằng `applyPartnerInventoryCatalogPatchFromPg`.
 */
export async function insertPartnerInventoryShopDemoFromPg(
  partnerId: string,
  fields: {
    sku: string
    name: string
    description: string
    priceAmount: number
    colors: { name: string; img: string }[]
    sizes: string[]
    mainImage: string
    galleryUrls: string[]
    detailImageUrls: string[]
    material: string
    materialDetailImageUrl?: string | null
    realUseImageUrl?: string | null
    realUseImageUrl2?: string | null
    consultNote: string
    remarketingId: string
    stockQty: number
    sortOrder: number
    productUrl?: string
    productVideoUrl?: string
    productStudioMeta: Record<string, unknown>
  }
): Promise<string | null> {
  if (!isPgConfigured()) return null
  try {
    const now = new Date().toISOString()
    const priceHint = formatVndForInventoryWrite(fields.priceAmount)
    const row = await pgQueryOne<{ id: string }>(
      `insert into public.messaging_partner_inventory (
         partner_id, name, sku, description, stock_note, stock_qty, price_hint, image_url,
         product_url, product_video_url,
         consult_note, material_note, material_detail_image_url, real_use_image_url, real_use_image_url_2,
         remarketing_id, sort_order, is_active, price_amount, colors_json, sizes_json,
         gallery_urls, detail_image_urls, product_studio_meta, origin, created_at, updated_at
       ) values (
         $1::uuid, $2, $3, $4, '', $5::int, $6, $7,
         $8, $9,
         $10, $11, $12, $13, $14,
         $15, $16::int, true, $17::numeric, $18::jsonb, $19::jsonb,
         $20::jsonb, $21::jsonb, $22::jsonb, 'import', $23::timestamptz, $23::timestamptz
       )
       returning id::text as id`,
      [
        partnerId,
        fields.name.trim().slice(0, 500),
        fields.sku.trim().slice(0, 80),
        fields.description.trim(),
        Math.max(0, Math.round(fields.stockQty)),
        priceHint,
        fields.mainImage.trim(),
        (fields.productUrl || '').trim().slice(0, 2000),
        (fields.productVideoUrl || '').trim().slice(0, 2000),
        fields.consultNote.trim().slice(0, 4000),
        fields.material.trim().slice(0, 2000),
        (fields.materialDetailImageUrl || '').trim(),
        (fields.realUseImageUrl || '').trim(),
        (fields.realUseImageUrl2 || '').trim(),
        fields.remarketingId.trim().slice(0, 120),
        fields.sortOrder,
        fields.priceAmount > 0 ? fields.priceAmount : null,
        JSON.stringify(fields.colors),
        JSON.stringify(fields.sizes),
        JSON.stringify(fields.galleryUrls),
        JSON.stringify(fields.detailImageUrls),
        JSON.stringify(fields.productStudioMeta),
        now,
      ]
    )
    if (row?.id) bumpInventoryCacheLater(partnerId)
    return row?.id ?? null
  } catch (e) {
    console.error('[insertPartnerInventoryShopDemoFromPg]', e)
    return null
  }
}

export async function deletePartnerInventoryItemForPartnerFromPg(
  partnerId: string,
  itemId: string
): Promise<boolean> {
  return deletePartnerInventoryByIdsForPartnerFromPg(partnerId, [itemId])
}

const INVENTORY_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Toggle favorite trên shop — +1 / −1 `likes_count`, không âm. */
export async function incrementPartnerInventoryLikesCountFromPg(
  partnerId: string,
  inventoryId: string,
  delta: 1 | -1
): Promise<number | null> {
  if (!isPgConfigured()) return null
  const pid = partnerId.trim()
  const id = inventoryId.trim()
  if (!INVENTORY_UUID_RE.test(pid) || !INVENTORY_UUID_RE.test(id)) return null
  try {
    const row = await pgQueryOne<{ likes_count: unknown }>(
      `update public.messaging_partner_inventory
       set likes_count = greatest(0, coalesce(likes_count, 0) + $3::int),
           updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid
       returning coalesce(likes_count, 0) as likes_count`,
      [pid, id, delta]
    )
    if (!row) return null
    bumpInventoryCacheLater(pid)
    return Math.max(0, Math.round(Number(row.likes_count) || 0))
  } catch (e) {
    console.warn('[incrementPartnerInventoryLikesCountFromPg]', e)
    return null
  }
}

/**
 * Các dòng kho đang active, `updated_at` mới nhất trước — dùng cron embed để ưu tiên partner vừa cập nhật.
 */
export async function fetchActivePartnerInventoryScanRowsFromPg(
  limit: number
): Promise<Array<{ partner_id: string; updated_at: string }> | null> {
  if (!isPgConfigured()) return null
  const cap = Math.max(1, Math.min(100_000, limit))
  try {
    const rows = await pgQuery<{ partner_id: string; updated_at: unknown }>(
      `select partner_id::text, max(updated_at) as updated_at
       from public.messaging_partner_inventory
       where coalesce(is_active, true) = true
       group by partner_id
       order by max(updated_at) desc nulls last
       limit $1::int`,
      [cap]
    )
    return rows.map((r) => ({
      partner_id: r.partner_id,
      updated_at: tsIsoReq(r.updated_at),
    }))
  } catch (e) {
    console.error('[messaging-partner-inventory-pg] fetchActivePartnerInventoryScanRowsFromPg', e)
    return null
  }
}

export type PartnerRatingGroupPhraseRow = {
  ratingGroupId: number
  categoryL1: string
  categoryL2: string
  categoryL3: string
  productCount?: number
}

function uniqPositiveGroupIds(raw: number[]): number[] {
  return [...new Set(raw.map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n) && n > 0 && n !== 888))]
}

/** Nhóm đánh giá đã gán trên kho (Excel 41 cột / cào trước) — whitelist ngữ cảnh giống 188. */
export async function fetchPartnerAssignedRatingGroupIdsFromPg(partnerId: string): Promise<number[]> {
  const id = String(partnerId || '').trim()
  if (!id || !isPgConfigured()) return []
  try {
    const rows = await pgQuery<{ gid: number }>(
      `select distinct rating_group_id as gid
       from public.messaging_partner_inventory
       where coalesce(is_active, true) = true
         and rating_group_id > 0
         and rating_group_id <> 888
       order by 1`
    )
    return uniqPositiveGroupIds(rows.map((r) => Number(r.gid)))
  } catch (e) {
    console.warn('[fetchPartnerAssignedRatingGroupIdsFromPg]', e)
    return []
  }
}

/** Nhóm câu hỏi đã gán trên kho — 88 nữ / 99 unisex / 100 nam như 188. */
export async function fetchPartnerAssignedQuestionGroupIdsFromPg(partnerId: string): Promise<number[]> {
  const id = String(partnerId || '').trim()
  if (!id || !isPgConfigured()) return []
  try {
    const rows = await pgQuery<{ gid: number }>(
      `select distinct question_group_id as gid
       from public.messaging_partner_inventory
       where coalesce(is_active, true) = true
         and question_group_id in (88, 99, 100)
       order by 1`
    )
    return uniqPositiveGroupIds(rows.map((r) => Number(r.gid)))
  } catch (e) {
    console.warn('[fetchPartnerAssignedQuestionGroupIdsFromPg]', e)
    return []
  }
}

/** Nhãn nhóm đánh giá dùng chung: L1/L2/L3 của mọi SP đã gán rating_group_id. */
export async function fetchPartnerRatingGroupPhraseRowsFromPg(
  partnerId: string,
  groupIds: number[]
): Promise<PartnerRatingGroupPhraseRow[]> {
  const id = String(partnerId || '').trim()
  const ids = uniqPositiveGroupIds(groupIds)
  if (!id || ids.length === 0 || !isPgConfigured()) return []
  try {
    const rows = await pgQuery<{ gid: number; l1: string; l2: string; l3: string; n: number }>(
      `select rating_group_id as gid,
              coalesce(category_l1, '') as l1,
              coalesce(category_l2, '') as l2,
              coalesce(category_l3, '') as l3,
              count(*)::int as n
       from public.messaging_partner_inventory
       where coalesce(is_active, true) = true
         and rating_group_id = any($1::int[])
         and rating_group_id > 0
         and rating_group_id <> 888
       group by 1, 2, 3, 4`,
      [ids]
    )
    return rows.map((r) => ({
      ratingGroupId: Math.round(Number(r.gid)) || 0,
      categoryL1: String(r.l1 || ''),
      categoryL2: String(r.l2 || ''),
      categoryL3: String(r.l3 || ''),
      productCount: Math.round(Number(r.n)) || 0,
    }))
  } catch (e) {
    console.warn('[fetchPartnerRatingGroupPhraseRowsFromPg]', e)
    return []
  }
}
