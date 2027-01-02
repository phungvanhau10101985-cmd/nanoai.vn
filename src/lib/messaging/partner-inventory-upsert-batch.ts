import { randomUUID } from 'node:crypto'
import type { Database } from '@/types/database.types'
import {
  applyPartnerInventoryCatalogPatchFromPg,
  deletePartnerInventoryByIdsForPartnerFromPg,
  fetchPartnerInventoryFullListOrderedCreatedFromPg,
  fetchPartnerInventoryImportMatchListFromPg,
  fetchPartnerInventoryWriteCompareFromPg,
  type PartnerInventoryImportMatchRow,
  insertPartnerInventoryChunkFromPg,
  markExternalCatalogInventoryVectorReadyFromPg,
  upsertPartnerInventoryChunkFromPg,
  type InventoryCatalogPatchRow,
} from '@/lib/db/messaging-partner-inventory-pg'
import {
  planExternalCatalogGetWrites,
  type InventoryRemarketingKeyRow,
} from '@/lib/messaging/partner-inventory-external-catalog-get-plan'
import { emptyInventoryCatalogRowFields } from '@/lib/messaging/partner-inventory-catalog-188'
import { linkImportedInventoryToCatalogCategoriesBatch } from '@/lib/messaging/partner-inventory-import-categories'
import { importedInventoryInsertIdsBlockedByAutoCreate } from '@/lib/partner-website/category/partner-category-place-product'
import { patchInventoryImageConsultContextsFromPg } from '@/lib/db/messaging-partner-image-localization-pg'
import { saveSyncedProductSourceInfosPg } from '@/lib/db/messaging-partner-source-info-pg'
import { isPgConfigured } from '@/lib/db/pool'
import { parseVndFromPriceHint } from '@/lib/partner-website/shop/cart-line-utils'
import type { InventoryExcelInsert } from '@/lib/messaging/partner-inventory-excel'
import {
  inventoryNameMatchKey,
  inventoryRemarketingMatchKey,
  inventorySkuMatchKey,
} from '@/lib/messaging/partner-inventory-excel'
import { syncPartnerInventoryEmbeddings } from '@/lib/messaging/partner-inventory-embedding'
import { syncPartnerInventoryTextEmbeddings } from '@/lib/messaging/partner-inventory-text-embedding'
import {
  catalogWithInternalSku,
  resolvePartnerImportSku,
  skuBlockKey,
} from '@/lib/messaging/partner-inventory-internal-sku'
import {
  ensurePartnerInventorySkuPrefix,
  listOtherShopInternalSkusForPrefix,
} from '@/lib/messaging/partner-inventory-sku-prefix-pg'
import { claimExcelSourceProductId, listingSourceProductIdKey } from '@/lib/messaging/listing-import/import-source-ids'

type InventoryRow = Database['public']['Tables']['messaging_partner_inventory']['Row']
type InventoryInsert = Database['public']['Tables']['messaging_partner_inventory']['Insert']
const WRITE_CHUNK_SIZE = 500

export type CategoryAutoCreateSkipRow = { sku: string; name: string }

type InventoryUpsertOk = {
  ok: true
  inserted: number
  updated: number
  deleted: number
  embeddingsDeferred: boolean
  categoryAutoCreateSkipped?: CategoryAutoCreateSkipRow[]
  /** Mã cột A (1688 A… / Tmall T…) đã có — không cập nhật, không tạo mới. */
  sourceIdSkipped?: number
}

type InventoryUpsertBase = {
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
  updated_at: string
}

function sameInventoryData(row: InventoryRow, base: InventoryUpsertBase): boolean {
  return (
    row.name === base.name &&
    row.sku === base.sku &&
    row.description === base.description &&
    row.stock_note === base.stock_note &&
    row.stock_qty === base.stock_qty &&
    row.price_hint === base.price_hint &&
    row.image_url === base.image_url &&
    row.product_url === base.product_url &&
    row.product_video_url === base.product_video_url &&
    row.consult_note === base.consult_note &&
    (row.remarketing_id ?? '') === base.remarketing_id &&
    row.sort_order === base.sort_order &&
    row.is_active === base.is_active
  )
}

function indexExistingBySku(rows: InventoryRow[]) {
  const m = new Map<string, InventoryRow[]>()
  for (const r of rows) {
    const k = inventorySkuMatchKey(r.sku)
    if (!k) continue
    const arr = m.get(k) ?? []
    arr.push(r)
    m.set(k, arr)
  }
  return m
}

function indexExistingByRemarketing(rows: InventoryRow[]) {
  const m = new Map<string, InventoryRow[]>()
  for (const r of rows) {
    const k = inventoryRemarketingMatchKey(r.remarketing_id)
    if (!k) continue
    const arr = m.get(k) ?? []
    arr.push(r)
    m.set(k, arr)
  }
  return m
}

function indexExistingNoSkuByName(rows: InventoryRow[]) {
  const m = new Map<string, InventoryRow[]>()
  for (const r of rows) {
    if (inventorySkuMatchKey(r.sku)) continue
    const nk = inventoryNameMatchKey(r.name)
    const arr = m.get(nk) ?? []
    arr.push(r)
    m.set(nk, arr)
  }
  return m
}

function chunked<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return []
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

async function pruneInsertsBlockedByCategoryAutoCreate(
  partnerId: string,
  plannedInserts: Map<string, InventoryInsert>,
  catalogPatches: Map<string, InventoryCatalogPatchRow>,
  changedIds: Set<string>
): Promise<CategoryAutoCreateSkipRow[]> {
  const insertIds = new Set<string>()
  for (const row of plannedInserts.values()) {
    if (row.id) insertIds.add(row.id)
  }
  const items: Array<{
    id: string
    categoryL1?: string | null
    categoryL2?: string | null
    categoryL3?: string | null
    ratingGroupId?: number | null
  }> = []
  for (const [id, patch] of catalogPatches) {
    if (!insertIds.has(id)) continue
    items.push({
      id,
      categoryL1: patch.catalog.category_l1,
      categoryL2: patch.catalog.category_l2,
      categoryL3: patch.catalog.category_l3,
      ratingGroupId: patch.catalog.rating_group_id,
    })
  }
  const blocked = await importedInventoryInsertIdsBlockedByAutoCreate(partnerId, items)
  const skipped: CategoryAutoCreateSkipRow[] = []
  for (const id of blocked) {
    catalogPatches.delete(id)
    changedIds.delete(id)
    for (const [key, row] of plannedInserts) {
      if (row.id === id) {
        plannedInserts.delete(key)
        skipped.push({ sku: row.sku || '', name: row.name || '' })
        break
      }
    }
  }
  return skipped
}

function dedupeExistingBySku(rows: InventoryRow[]): { canonical: InventoryRow[]; duplicateIds: string[] } {
  const bySku = new Map<string, InventoryRow[]>()
  const noSku: InventoryRow[] = []
  for (const row of rows) {
    const skuKey = inventorySkuMatchKey(row.sku)
    if (!skuKey) {
      noSku.push(row)
      continue
    }
    const bucket = bySku.get(skuKey) ?? []
    bucket.push(row)
    bySku.set(skuKey, bucket)
  }

  const canonical: InventoryRow[] = [...noSku]
  const duplicateIds: string[] = []
  for (const bucket of bySku.values()) {
    bucket.sort((a, b) => {
      const u = (b.updated_at ?? '').localeCompare(a.updated_at ?? '')
      if (u !== 0) return u
      const c = (b.created_at ?? '').localeCompare(a.created_at ?? '')
      if (c !== 0) return c
      return a.id.localeCompare(b.id)
    })
    canonical.push(bucket[0])
    for (let i = 1; i < bucket.length; i++) duplicateIds.push(bucket[i].id)
  }
  return { canonical, duplicateIds }
}

function toInventoryRow(id: string, partnerId: string, base: InventoryUpsertBase, createdAt: string): InventoryRow {
  return {
    id,
    partner_id: partnerId,
    sort_order: base.sort_order,
    sku: base.sku,
    name: base.name,
    description: base.description,
    stock_note: base.stock_note,
    stock_qty: base.stock_qty,
    price_hint: base.price_hint,
    image_url: base.image_url,
    product_url: base.product_url,
    product_video_url: base.product_video_url,
    consult_note: base.consult_note,
    remarketing_id: base.remarketing_id,
    material_note: '',
    material_detail_image_url: '',
    real_use_image_url: '',
    real_use_image_url_2: '',
    is_active: base.is_active,
    price_amount: (() => {
      const amount = parseVndFromPriceHint(base.price_hint)
      return amount > 0 ? amount : null
    })(),
    price_currency: 'VND',
    sale_price_amount: null,
    sale_starts_at: null,
    sale_ends_at: null,
    image_embedding_json: null,
    image_embedding_fingerprint: null,
    image_embedding_model: null,
    image_embedding_dims: null,
    image_embedding_vec: null,
    image_embedding_updated_at: null,
    image_embedding_error: null,
    text_embedding_json: null,
    text_embedding_fingerprint: null,
    text_embedding_model: null,
    text_embedding_dims: null,
    text_embedding_vec: null,
    text_embedding_updated_at: null,
    text_embedding_error: null,
    vision_catalog_checksum: null,
    vision_catalog_synced_at: null,
    vision_catalog_excluded: false,
    consult_link_opening_text: null,
    consult_link_opening_input_fingerprint: null,
    colors_json: null,
    sizes_json: null,
    gallery_urls: [],
    detail_image_urls: [],
    product_studio_meta: null,
    origin: 'import',
    product_studio_job_id: null,
    ...emptyInventoryCatalogRowFields(),
    created_at: createdAt,
    updated_at: base.updated_at,
  }
}

/**
 * Upsert nhiều dòng kho theo cùng quy tắc import Excel (SKU → khớp SKU; không SKU → khớp tên).
 * Dùng cho import Excel và cổng Open Catalog (JSON).
 */
export async function listPartnerInventoryRows(
  partnerId: string
): Promise<{ ok: true; rows: InventoryRow[] } | { ok: false; error: string }> {
  if (!isPgConfigured()) {
    return { ok: false, error: 'Postgres (DATABASE_URL) is not configured.' }
  }
  const fromPg = await fetchPartnerInventoryFullListOrderedCreatedFromPg(partnerId)
  if (fromPg === null) {
    return { ok: false, error: 'Could not load inventory from Postgres.' }
  }
  return { ok: true, rows: fromPg as InventoryRow[] }
}

function importMatchToInventoryRow(row: PartnerInventoryImportMatchRow): InventoryRow {
  return toInventoryRow(
    row.id,
    row.partner_id,
    {
      name: row.name,
      sku: row.sku,
      description: '',
      stock_note: '',
      stock_qty: Number(row.stock_qty) || 0,
      price_hint: row.price_hint,
      image_url: '',
      product_url: '',
      product_video_url: '',
      consult_note: '',
      remarketing_id: row.remarketing_id,
      sort_order: Number(row.sort_order) || 0,
      is_active: row.is_active !== false,
      updated_at: row.updated_at,
    },
    row.created_at
  )
}

/** Khớp import: khóa SKU/tên. Thân dòng (mô tả/ảnh) chỉ đọc lại cho id sắp sửa. */
async function listPartnerInventoryRowsForUpsert(
  partnerId: string
): Promise<{ ok: true; rows: InventoryRow[] } | { ok: false; error: string }> {
  if (!isPgConfigured()) {
    return { ok: false, error: 'Postgres (DATABASE_URL) is not configured.' }
  }
  const fromPg = await fetchPartnerInventoryImportMatchListFromPg(partnerId)
  if (fromPg === null) {
    return { ok: false, error: 'Could not load inventory from Postgres.' }
  }
  return { ok: true, rows: fromPg.map(importMatchToInventoryRow) }
}

async function dropUnchangedCoreUpdates(
  partnerId: string,
  plannedUpdates: Map<string, InventoryInsert>,
  catalogPatches: Map<string, InventoryCatalogPatchRow>,
  changedIds: Set<string>
): Promise<number> {
  const ids: string[] = []
  for (const id of plannedUpdates.keys()) {
    if (!catalogPatches.has(id)) ids.push(id)
  }
  if (ids.length === 0) return 0
  const bodies = await fetchPartnerInventoryWriteCompareFromPg(partnerId, ids)
  if (!bodies) return 0
  const byId = new Map(bodies.map((row) => [row.id, row]))
  let skipped = 0
  for (const id of ids) {
    const planned = plannedUpdates.get(id)
    const current = byId.get(id)
    if (!planned || !current) continue
    if (
      sameInventoryData(
        {
          id,
          partner_id: partnerId,
          name: current.name,
          sku: current.sku,
          description: current.description,
          stock_note: current.stock_note,
          stock_qty: current.stock_qty,
          price_hint: current.price_hint,
          image_url: current.image_url,
          product_url: current.product_url,
          product_video_url: current.product_video_url,
          consult_note: current.consult_note,
          remarketing_id: current.remarketing_id,
          sort_order: current.sort_order,
          is_active: current.is_active,
          created_at: '',
          updated_at: '',
        } as InventoryRow,
        {
          name: planned.name,
          sku: planned.sku ?? null,
          description: planned.description ?? '',
          stock_note: planned.stock_note ?? '',
          stock_qty: planned.stock_qty ?? 0,
          price_hint: planned.price_hint ?? '',
          image_url: planned.image_url ?? '',
          product_url: planned.product_url ?? '',
          product_video_url: planned.product_video_url ?? '',
          consult_note: planned.consult_note ?? '',
          remarketing_id: planned.remarketing_id ?? '',
          sort_order: planned.sort_order ?? 0,
          is_active: planned.is_active !== false,
          updated_at: planned.updated_at ?? '',
        }
      )
    ) {
      plannedUpdates.delete(id)
      changedIds.delete(id)
      skipped += 1
    }
  }
  return skipped
}

/**
 * Snapshot chỉ theo remarketing_id: đã có mã → không đụng DB; mã mới → insert; mã có trong DB mà không còn trong payload → xóa mọi dòng có mã đó.
 * Không khớp SKU/tên; dòng kho không có remarketing_id không tham gia reconcile này.
 */
async function upsertPartnerInventoryRemarketingSnapshotBatch(
  partnerId: string,
  rows: InventoryExcelInsert[],
  options: { existingRows: InventoryRow[]; deferEmbeddings?: boolean }
): Promise<InventoryUpsertOk | { ok: false; error: string }> {
  const now = new Date().toISOString()
  const resolvedExistingRows = options.existingRows
  const existingById = new Map(resolvedExistingRows.map((r) => [r.id, r]))

  const byRemarketing = new Map<string, InventoryRow[]>()
  for (const row of resolvedExistingRows) {
    const rk = inventoryRemarketingMatchKey(row.remarketing_id)
    if (!rk) continue
    const arr = byRemarketing.get(rk) ?? []
    arr.push(row)
    byRemarketing.set(rk, arr)
  }

  const plannedDeletes = new Set<string>()
  const plannedInserts = new Map<string, InventoryInsert>()
  const pendingNewRemarketingKeys = new Set<string>()
  let inserted = 0
  let deleted = 0
  const changedIds = new Set<string>()

  for (const r of rows) {
    if (r.removeFromInventory) {
      const rk = inventoryRemarketingMatchKey(r.remarketing_id)
      if (!rk) continue
      const targets = byRemarketing.get(rk) ?? []
      for (const t of targets) {
        if (existingById.has(t.id) && !plannedDeletes.has(t.id)) {
          plannedDeletes.add(t.id)
          deleted += 1
          changedIds.add(t.id)
          existingById.delete(t.id)
        }
      }
      byRemarketing.delete(rk)
      continue
    }

    const rk = inventoryRemarketingMatchKey(r.remarketing_id)
    if (!rk) continue
    if (byRemarketing.has(rk) || pendingNewRemarketingKeys.has(rk)) continue

    const base: InventoryUpsertBase = {
      name: r.name,
      sku: r.sku,
      description: r.description,
      stock_note: r.stock_note,
      stock_qty: r.stock_qty,
      price_hint: r.price_hint,
      image_url: r.image_url,
      product_url: r.product_url,
      product_video_url: r.product_video_url,
      consult_note: r.consult_note,
      remarketing_id: rk,
      sort_order: r.sort_order,
      is_active: r.is_active,
      updated_at: now,
    }

    const newId = randomUUID()
    pendingNewRemarketingKeys.add(rk)
    plannedInserts.set(newId, {
      id: newId,
      partner_id: partnerId,
      ...base,
      created_at: now,
    })
    inserted += 1
    changedIds.add(newId)
  }

  for (const ids of chunked(Array.from(plannedDeletes), WRITE_CHUNK_SIZE)) {
    const ok = await deletePartnerInventoryByIdsForPartnerFromPg(partnerId, ids)
    if (!ok) {
      return { ok: false, error: 'Inventory delete failed (Postgres).' }
    }
  }

  for (const rowsChunk of chunked(Array.from(plannedInserts.values()), WRITE_CHUNK_SIZE)) {
    const ok = await insertPartnerInventoryChunkFromPg(rowsChunk)
    if (!ok) {
      return { ok: false, error: 'Inventory insert failed (Postgres).' }
    }
  }

  const deferEmbeddings = Boolean(options.deferEmbeddings)
  if (changedIds.size > 0 && !deferEmbeddings) {
    const ids = Array.from(changedIds)
    await syncPartnerInventoryEmbeddings(partnerId, {
      inventoryIds: ids,
      force: false,
    })
    await syncPartnerInventoryTextEmbeddings(partnerId, {
      inventoryIds: ids,
      force: false,
    })
  }

  return { ok: true, inserted, updated: 0, deleted, embeddingsDeferred: deferEmbeddings }
}

/**
 * GET kho khách: không nạp full dòng. Mã đã có → bỏ qua tên/giá/tồn; mã mới → insert; xóa theo cờ API khách.
 * Có `image_consult_context` thì ghi riêng cột đó, kể cả mã đã có. Không embed cột này.
 * `source_info` (thông tin trang nguồn) cũng ghi riêng như vậy.
 */
export async function applyPartnerInventoryExternalCatalogGetBatch(
  partnerId: string,
  incoming: InventoryExcelInsert[],
  options: {
    existingKeys: InventoryRemarketingKeyRow[]
    deferEmbeddings?: boolean
    deleteRemarketingIds?: string[]
  }
): Promise<InventoryUpsertOk | { ok: false; error: string }> {
  if (!isPgConfigured()) {
    return { ok: false, error: 'Postgres (DATABASE_URL) is not configured.' }
  }
  const now = new Date().toISOString()
  const plan = planExternalCatalogGetWrites({
    incoming,
    existingKeys: options.existingKeys,
    deleteRemarketingIds: options.deleteRemarketingIds ?? [],
  })

  let inserted = 0
  const deleted = plan.deleteIds.length
  const changedIds = new Set<string>(plan.deleteIds)
  const plannedInserts = new Map<string, InventoryInsert>()
  const catalogPatches = new Map<string, InventoryCatalogPatchRow>()
  const consultByNewId = new Map<string, NonNullable<InventoryExcelInsert['image_consult_context']>>()
  const sourceByNewId = new Map<string, NonNullable<InventoryExcelInsert['source_info']>>()

  for (const r of plan.insertRows) {
    const rk = inventoryRemarketingMatchKey(r.remarketing_id)
    if (!rk) continue
    const base: InventoryUpsertBase = {
      name: r.name,
      sku: r.sku,
      description: r.description,
      stock_note: r.stock_note,
      stock_qty: r.stock_qty,
      price_hint: r.price_hint,
      image_url: r.image_url,
      product_url: r.product_url,
      product_video_url: r.product_video_url,
      consult_note: r.consult_note,
      remarketing_id: rk,
      sort_order: r.sort_order,
      is_active: r.is_active,
      updated_at: now,
    }
    const newId = randomUUID()
    plannedInserts.set(rk, { id: newId, partner_id: partnerId, ...base, created_at: now })
    if (r.image_consult_context?.images?.length) consultByNewId.set(newId, r.image_consult_context)
    if (r.source_info) sourceByNewId.set(newId, r.source_info)
    if (r.catalog) catalogPatches.set(newId, { id: newId, partnerId, catalog: r.catalog })
    inserted += 1
    changedIds.add(newId)
  }

  for (const ids of chunked(plan.deleteIds, WRITE_CHUNK_SIZE)) {
    const ok = await deletePartnerInventoryByIdsForPartnerFromPg(partnerId, ids)
    if (!ok) return { ok: false, error: 'Inventory delete failed (Postgres).' }
  }
  const categoryAutoCreateSkipped = await pruneInsertsBlockedByCategoryAutoCreate(
    partnerId,
    plannedInserts,
    catalogPatches,
    changedIds
  )
  inserted = Math.max(0, inserted - categoryAutoCreateSkipped.length)
  for (const rowsChunk of chunked(Array.from(plannedInserts.values()), WRITE_CHUNK_SIZE)) {
    const ok = await insertPartnerInventoryChunkFromPg(rowsChunk)
    if (!ok) return { ok: false, error: 'Inventory insert failed (Postgres).' }
  }

  const liveInsertIds = new Set(
    Array.from(plannedInserts.values())
      .map((row) => String(row.id ?? '').trim())
      .filter(Boolean)
  )
  if (liveInsertIds.size > 0) {
    await markExternalCatalogInventoryVectorReadyFromPg(
      partnerId,
      Array.from(liveInsertIds),
      'external-catalog-sync'
    )
  }
  const consultWrites = [
    ...plan.consultContextPatches.map((patch) => ({
      id: patch.inventoryId,
      context: patch.imageConsultContext,
    })),
    ...Array.from(consultByNewId.entries())
      .filter(([id]) => liveInsertIds.has(id))
      .map(([id, context]) => ({ id, context })),
  ]
  let consultUpdated = 0
  if (consultWrites.length > 0) {
    const wrote = await patchInventoryImageConsultContextsFromPg(partnerId, consultWrites)
    if (wrote > 0) consultUpdated = plan.consultContextPatches.length
  }
  await saveSyncedProductSourceInfosPg(partnerId, [
    ...plan.sourceInfoPatches.map((patch) => ({ id: patch.inventoryId, source: patch.source })),
    ...Array.from(sourceByNewId.entries())
      .filter(([id]) => liveInsertIds.has(id))
      .map(([id, source]) => ({ id, source })),
  ])

  const patches = Array.from(catalogPatches.values())
  if (patches.length > 0) {
    const patched = await applyPartnerInventoryCatalogPatchFromPg(patches)
    if (!patched) return { ok: false, error: 'Inventory catalog update failed (Postgres).' }
    const linked = await linkImportedInventoryToCatalogCategoriesBatch(
      partnerId,
      patches.map((p) => ({
        inventoryId: p.id,
        categoryL1: p.catalog.category_l1,
        categoryL2: p.catalog.category_l2,
        categoryL3: p.catalog.category_l3,
        productName: p.catalog.catalog_json?.name,
        ratingGroupId: p.catalog.rating_group_id,
      }))
    )
    if (!linked.ok) {
      return { ok: false, error: `Category link failed (${linked.error}). Import stopped.` }
    }
  }

  const deferEmbeddings = Boolean(options.deferEmbeddings)
  if (changedIds.size > 0 && !deferEmbeddings) {
    const ids = Array.from(changedIds)
    await syncPartnerInventoryEmbeddings(partnerId, { inventoryIds: ids, force: false })
    await syncPartnerInventoryTextEmbeddings(partnerId, { inventoryIds: ids, force: false })
  }

  return {
    ok: true,
    inserted,
    updated: consultUpdated,
    deleted,
    embeddingsDeferred: deferEmbeddings,
    categoryAutoCreateSkipped,
  }
}

/**
 * Đồng bộ nhanh (incremental) theo remarketing_id: payload chỉ chứa SP mới/đã thay đổi (do web khách
 * lọc sẵn bằng filter kiểu `updated_after`/`min_id`) — khớp remarketing_id đã có thì CẬP NHẬT nội dung
 * (khác snapshot đầy đủ — nơi mã đã có bị bỏ qua để tránh ghi đè ngoài ý muốn khi so toàn bộ kho).
 * Xóa theo `deleteRemarketingIds` tường minh (do web khách trả kèm), không suy luận từ việc "vắng mặt".
 */
export async function upsertPartnerInventoryRemarketingIncrementalBatch(
  partnerId: string,
  rows: InventoryExcelInsert[],
  options: { existingRows: InventoryRow[]; deferEmbeddings?: boolean; deleteRemarketingIds?: string[] }
): Promise<InventoryUpsertOk | { ok: false; error: string }> {
  const now = new Date().toISOString()
  const existingById = new Map(options.existingRows.map((r) => [r.id, r]))
  const byRemarketing = new Map<string, InventoryRow[]>()
  for (const row of options.existingRows) {
    const rk = inventoryRemarketingMatchKey(row.remarketing_id)
    if (!rk) continue
    const arr = byRemarketing.get(rk) ?? []
    arr.push(row)
    byRemarketing.set(rk, arr)
  }

  let inserted = 0
  let updated = 0
  let deleted = 0
  const changedIds = new Set<string>()
  const plannedDeletes = new Set<string>()
  const plannedUpdates = new Map<string, InventoryInsert>()
  const plannedInserts = new Map<string, InventoryInsert>()
  const catalogPatches = new Map<string, InventoryCatalogPatchRow>()

  for (const delId of options.deleteRemarketingIds ?? []) {
    const rk = inventoryRemarketingMatchKey(delId)
    if (!rk) continue
    const targets = byRemarketing.get(rk) ?? []
    for (const t of targets) {
      if (existingById.has(t.id) && !plannedDeletes.has(t.id)) {
        plannedDeletes.add(t.id)
        deleted += 1
        changedIds.add(t.id)
        existingById.delete(t.id)
      }
    }
    byRemarketing.delete(rk)
  }

  for (const r of rows) {
    const rk = inventoryRemarketingMatchKey(r.remarketing_id)
    if (!rk) continue
    const base: InventoryUpsertBase = {
      name: r.name,
      sku: r.sku,
      description: r.description,
      stock_note: r.stock_note,
      stock_qty: r.stock_qty,
      price_hint: r.price_hint,
      image_url: r.image_url,
      product_url: r.product_url,
      product_video_url: r.product_video_url,
      consult_note: r.consult_note,
      remarketing_id: rk,
      sort_order: r.sort_order,
      is_active: r.is_active,
      updated_at: now,
    }

    const targets = (byRemarketing.get(rk) ?? []).filter((t) => existingById.has(t.id))
    if (targets.length === 0) {
      if (plannedInserts.has(rk)) {
        plannedInserts.set(rk, { ...plannedInserts.get(rk)!, ...base })
        if (r.catalog) {
          const existingNewId = plannedInserts.get(rk)!.id
          if (existingNewId) catalogPatches.set(existingNewId, { id: existingNewId, partnerId, catalog: r.catalog })
        }
        continue
      }
      const newId = randomUUID()
      plannedInserts.set(rk, { id: newId, partner_id: partnerId, ...base, created_at: now })
      if (r.catalog) catalogPatches.set(newId, { id: newId, partnerId, catalog: r.catalog })
      inserted += 1
      changedIds.add(newId)
      continue
    }
    const target = targets[0]
    const current = existingById.get(target.id)
    if (current && sameInventoryData(current, base)) {
      if (r.catalog) catalogPatches.set(target.id, { id: target.id, partnerId, catalog: r.catalog })
      continue
    }
    plannedUpdates.set(target.id, {
      id: target.id,
      partner_id: partnerId,
      created_at: current?.created_at ?? now,
      ...base,
    })
    if (r.catalog) catalogPatches.set(target.id, { id: target.id, partnerId, catalog: r.catalog })
    updated += 1
    changedIds.add(target.id)
  }

  for (const ids of chunked(Array.from(plannedDeletes), WRITE_CHUNK_SIZE)) {
    const ok = await deletePartnerInventoryByIdsForPartnerFromPg(partnerId, ids)
    if (!ok) return { ok: false, error: 'Inventory delete failed (Postgres).' }
  }
  for (const rowsChunk of chunked(Array.from(plannedUpdates.values()), WRITE_CHUNK_SIZE)) {
    const ok = await upsertPartnerInventoryChunkFromPg(rowsChunk)
    if (!ok) return { ok: false, error: 'Inventory update failed (Postgres).' }
  }
  const categoryAutoCreateSkipped = await pruneInsertsBlockedByCategoryAutoCreate(
    partnerId,
    plannedInserts,
    catalogPatches,
    changedIds
  )
  inserted = Math.max(0, inserted - categoryAutoCreateSkipped.length)
  for (const rowsChunk of chunked(Array.from(plannedInserts.values()), WRITE_CHUNK_SIZE)) {
    const ok = await insertPartnerInventoryChunkFromPg(rowsChunk)
    if (!ok) return { ok: false, error: 'Inventory insert failed (Postgres).' }
  }
  const incrementalInsertIds = Array.from(plannedInserts.values())
    .map((row) => String(row.id ?? '').trim())
    .filter(Boolean)
  if (incrementalInsertIds.length > 0) {
    await markExternalCatalogInventoryVectorReadyFromPg(
      partnerId,
      incrementalInsertIds,
      'external-catalog-sync'
    )
  }

  const patches = Array.from(catalogPatches.values())
  if (patches.length > 0) {
    const patched = await applyPartnerInventoryCatalogPatchFromPg(patches)
    if (!patched) return { ok: false, error: 'Inventory catalog update failed (Postgres).' }
    const linked = await linkImportedInventoryToCatalogCategoriesBatch(
      partnerId,
      patches.map((p) => ({
        inventoryId: p.id,
        categoryL1: p.catalog.category_l1,
        categoryL2: p.catalog.category_l2,
        categoryL3: p.catalog.category_l3,
        productName: p.catalog.catalog_json?.name,
        ratingGroupId: p.catalog.rating_group_id,
      }))
    )
    if (!linked.ok) {
      return { ok: false, error: `Category link failed (${linked.error}). Import stopped.` }
    }
  }

  const deferEmbeddings = Boolean(options.deferEmbeddings)
  if (changedIds.size > 0 && !deferEmbeddings) {
    const ids = Array.from(changedIds)
    await syncPartnerInventoryEmbeddings(partnerId, { inventoryIds: ids, force: false })
    await syncPartnerInventoryTextEmbeddings(partnerId, { inventoryIds: ids, force: false })
  }

  return { ok: true, inserted, updated, deleted, embeddingsDeferred: deferEmbeddings, categoryAutoCreateSkipped }
}

export async function upsertPartnerInventoryBatch(
  partnerId: string,
  rows: InventoryExcelInsert[],
  options?: {
    existingRows?: InventoryRow[]
    deferEmbeddings?: boolean
    remarketingIdSnapshot?: boolean
    /** Excel: cột id A…/T… đã có thì bỏ qua, không ghi đè. */
    skipExistingSourceProductIds?: boolean
    /** Open Catalog API từ web đối tác: đánh dấu SP mới sẵn sàng tạo vector ngay. */
    markExternalVectorReady?: boolean
  }
): Promise<InventoryUpsertOk | { ok: false; error: string }> {
  if (!isPgConfigured()) {
    return { ok: false, error: 'Postgres (DATABASE_URL) is not configured.' }
  }

  if (options?.remarketingIdSnapshot) {
    if (!options.existingRows) {
      const listed = await listPartnerInventoryRowsForUpsert(partnerId)
      if (!listed.ok) return { ok: false, error: listed.error }
      return upsertPartnerInventoryRemarketingSnapshotBatch(partnerId, rows, {
        existingRows: listed.rows,
        deferEmbeddings: options.deferEmbeddings,
      })
    }
    return upsertPartnerInventoryRemarketingSnapshotBatch(partnerId, rows, {
      existingRows: options.existingRows,
      deferEmbeddings: options.deferEmbeddings,
    })
  }

  const now = new Date().toISOString()

  let resolvedExistingRows: InventoryRow[]
  if (options?.existingRows) {
    resolvedExistingRows = options.existingRows
  } else {
    const listed = await listPartnerInventoryRowsForUpsert(partnerId)
    if (!listed.ok) return { ok: false, error: listed.error }
    resolvedExistingRows = listed.rows
  }
  const deduped = dedupeExistingBySku(resolvedExistingRows)
  resolvedExistingRows = deduped.canonical
  const existingById = new Map(resolvedExistingRows.map((r) => [r.id, r]))
  const bySku = indexExistingBySku(resolvedExistingRows)
  const byNameNoSku = indexExistingNoSkuByName(resolvedExistingRows)

  const skuResolvedId = new Map<string, string>()
  const nameNoSkuResolvedId = new Map<string, string>()
  const remarketingResolvedId = new Map<string, string>()
  const blockedSkus = new Set<string>()
  for (const row of resolvedExistingRows) {
    const key = skuBlockKey(row.sku)
    if (key) blockedSkus.add(key)
  }
  let shopSkuPrefix = ''
  if (rows.some((row) => row.catalogFormat === '188' && !row.removeFromInventory)) {
    try {
      shopSkuPrefix = await ensurePartnerInventorySkuPrefix(partnerId)
      const foreignSkus = await listOtherShopInternalSkusForPrefix(partnerId, shopSkuPrefix)
      for (const sku of foreignSkus) {
        const key = skuBlockKey(sku)
        if (key) blockedSkus.add(key)
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Không cấp được chữ cái đầu SKU.',
      }
    }
  }
  const byRemarketing = indexExistingByRemarketing(resolvedExistingRows)
  const catalogPatches = new Map<string, InventoryCatalogPatchRow>()
  const existingSourceIds = new Set<string>()
  const claimedSourceIds = new Set<string>()
  if (options?.skipExistingSourceProductIds) {
    for (const row of resolvedExistingRows) {
      const key = listingSourceProductIdKey(row.remarketing_id)
      if (key) existingSourceIds.add(key)
    }
  }

  let inserted = 0
  let updated = 0
  let deleted = 0
  let sourceIdSkipped = 0
  const changedIds = new Set<string>()
  const plannedDeletes = new Set<string>(deduped.duplicateIds)
  const plannedUpdates = new Map<string, InventoryInsert>()
  const plannedInserts = new Map<string, InventoryInsert>()
  const countedUpdatedIds = new Set<string>()

  const dropFromSkuIndex = (skuKey: string, invId: string) => {
    const arr = bySku.get(skuKey)
    if (!arr) return
    const i = arr.findIndex((x) => x.id === invId)
    if (i >= 0) arr.splice(i, 1)
    if (arr.length === 0) bySku.delete(skuKey)
  }

  const dropFromNameNoSkuIndex = (nk: string, invId: string) => {
    const arr = byNameNoSku.get(nk)
    if (!arr) return
    const i = arr.findIndex((x) => x.id === invId)
    if (i >= 0) arr.splice(i, 1)
    if (arr.length === 0) byNameNoSku.delete(nk)
  }

  for (const r of rows) {
    if (!r.removeFromInventory && options?.skipExistingSourceProductIds) {
      const decision = claimExcelSourceProductId(r.remarketing_id, existingSourceIds, claimedSourceIds)
      if (decision === 'skip') {
        sourceIdSkipped += 1
        continue
      }
    }
    const skuKey = inventorySkuMatchKey(r.sku)
    const rk = inventoryRemarketingMatchKey(r.remarketing_id)
    let targetId: string | null = null

    if (rk) {
      targetId = remarketingResolvedId.get(rk) ?? null
      if (!targetId) {
        const first = byRemarketing.get(rk)?.[0]
        if (first) targetId = first.id
      }
    }
    if (!targetId && skuKey) {
      targetId = skuResolvedId.get(skuKey) ?? null
      if (!targetId) {
        const first = bySku.get(skuKey)?.[0]
        if (first) targetId = first.id
      }
    }
    if (!targetId && !rk) {
      const nk = inventoryNameMatchKey(r.name)
      targetId = nameNoSkuResolvedId.get(nk) ?? null
      if (!targetId) {
        const list = (byNameNoSku.get(nk) ?? []).filter((x) => !inventorySkuMatchKey(x.sku))
        if (list.length === 1) {
          targetId = list[0].id
        } else if (list.length > 1) {
          targetId = (list.find((x) => x.sort_order === r.sort_order) ?? list[0]).id
        }
      }
    }

    if (r.removeFromInventory) {
      if (!targetId) continue
      // Nếu target là dòng mới vừa phát sinh trong cùng payload, bỏ insert plan là đủ.
      if (plannedInserts.has(targetId)) {
        plannedInserts.delete(targetId)
        existingById.delete(targetId)
        inserted = Math.max(0, inserted - 1)
        changedIds.delete(targetId)
      } else if (existingById.has(targetId) && !plannedDeletes.has(targetId)) {
        plannedDeletes.add(targetId)
        plannedUpdates.delete(targetId)
        existingById.delete(targetId)
        deleted += 1
        changedIds.add(targetId)
      }
      if (rk) remarketingResolvedId.delete(rk)
      catalogPatches.delete(targetId)
      if (skuKey) {
        skuResolvedId.delete(skuKey)
        dropFromSkuIndex(skuKey, targetId)
      } else {
        const nk = inventoryNameMatchKey(r.name)
        nameNoSkuResolvedId.delete(nk)
        dropFromNameNoSkuIndex(nk, targetId)
      }
      continue
    }

    const currentForSku = targetId ? existingById.get(targetId) : undefined
    let resolvedSku: string | null
    try {
      resolvedSku = resolvePartnerImportSku({
        proposed: r.sku,
        existingSku: currentForSku?.sku,
        assignIfEmpty: r.catalogFormat === '188',
        shopPrefix: shopSkuPrefix,
        blocked: blockedSkus,
      })
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Không cấp được mã SKU.',
      }
    }
    r.sku = resolvedSku
    if (r.catalog) r.catalog = catalogWithInternalSku(r.catalog, resolvedSku) ?? r.catalog
    const resolvedSkuKey = inventorySkuMatchKey(resolvedSku)

    const base: InventoryUpsertBase = {
      name: r.name,
      sku: resolvedSku,
      description: r.description,
      stock_note: r.stock_note,
      stock_qty: r.stock_qty,
      price_hint: r.price_hint,
      image_url: r.image_url,
      product_url: r.product_url,
      product_video_url: r.product_video_url,
      consult_note: r.consult_note,
      remarketing_id: r.remarketing_id ?? '',
      sort_order: r.sort_order,
      is_active: r.is_active,
      updated_at: now,
    }

    if (targetId) {
      const current = existingById.get(targetId)
      if (current && sameInventoryData(current, base) && !r.catalog) {
        // Dòng không đổi dữ liệu => không update DB, tránh trigger đồng bộ Vision không cần thiết.
        if (rk) remarketingResolvedId.set(rk, targetId)
        if (resolvedSkuKey) skuResolvedId.set(resolvedSkuKey, targetId)
        else nameNoSkuResolvedId.set(inventoryNameMatchKey(r.name), targetId)
        if (r.catalog) {
          catalogPatches.set(targetId, { id: targetId, partnerId, catalog: r.catalog })
        }
        continue
      }
      if (current && resolvedSku) current.sku = resolvedSku
      if (plannedInserts.has(targetId)) {
        const prev = plannedInserts.get(targetId)
        if (prev) plannedInserts.set(targetId, { ...prev, ...base })
      } else {
        const existing = existingById.get(targetId)
        plannedUpdates.set(targetId, {
          id: targetId,
          partner_id: partnerId,
          created_at: existing?.created_at ?? now,
          ...base,
        })
        if (!countedUpdatedIds.has(targetId)) {
          countedUpdatedIds.add(targetId)
          updated += 1
        }
      }
      changedIds.add(targetId)
      existingById.set(targetId, {
        ...(current ?? toInventoryRow(targetId, partnerId, base, now)),
        ...base,
      })
      if (rk) remarketingResolvedId.set(rk, targetId)
      if (resolvedSkuKey) skuResolvedId.set(resolvedSkuKey, targetId)
      else nameNoSkuResolvedId.set(inventoryNameMatchKey(r.name), targetId)
      if (r.catalog) {
        catalogPatches.set(targetId, { id: targetId, partnerId, catalog: r.catalog })
      }
    } else {
      const newId = randomUUID()
      plannedInserts.set(newId, {
        id: newId,
        partner_id: partnerId,
        ...base,
        created_at: now,
      })
      inserted += 1
      changedIds.add(newId)
      existingById.set(newId, toInventoryRow(newId, partnerId, base, now))
      if (rk) remarketingResolvedId.set(rk, newId)
      if (resolvedSkuKey) skuResolvedId.set(resolvedSkuKey, newId)
      else nameNoSkuResolvedId.set(inventoryNameMatchKey(r.name), newId)
      if (r.catalog) {
        catalogPatches.set(newId, { id: newId, partnerId, catalog: r.catalog })
      }
    }
  }

  const unchangedSkipped = await dropUnchangedCoreUpdates(
    partnerId,
    plannedUpdates,
    catalogPatches,
    changedIds
  )
  updated = Math.max(0, updated - unchangedSkipped)

  for (const ids of chunked(Array.from(plannedDeletes), WRITE_CHUNK_SIZE)) {
    const ok = await deletePartnerInventoryByIdsForPartnerFromPg(partnerId, ids)
    if (!ok) {
      return { ok: false, error: 'Inventory delete failed (Postgres).' }
    }
  }

  for (const rowsChunk of chunked(Array.from(plannedUpdates.values()), WRITE_CHUNK_SIZE)) {
    const ok = await upsertPartnerInventoryChunkFromPg(rowsChunk)
    if (!ok) {
      return { ok: false, error: 'Inventory update failed (Postgres).' }
    }
  }

  const categoryAutoCreateSkipped = await pruneInsertsBlockedByCategoryAutoCreate(
    partnerId,
    plannedInserts,
    catalogPatches,
    changedIds
  )
  inserted = Math.max(0, inserted - categoryAutoCreateSkipped.length)

  for (const rowsChunk of chunked(Array.from(plannedInserts.values()), WRITE_CHUNK_SIZE)) {
    const ok = await insertPartnerInventoryChunkFromPg(rowsChunk)
    if (!ok) {
      return { ok: false, error: 'Inventory insert failed (Postgres).' }
    }
  }
  if (options?.markExternalVectorReady) {
    const externalInsertIds = Array.from(plannedInserts.values())
      .map((row) => String(row.id ?? '').trim())
      .filter(Boolean)
    if (externalInsertIds.length > 0) {
      await markExternalCatalogInventoryVectorReadyFromPg(
        partnerId,
        externalInsertIds,
        'external-open-sync'
      )
    }
  }

  const patches = Array.from(catalogPatches.values())
  if (patches.length > 0) {
    const patched = await applyPartnerInventoryCatalogPatchFromPg(patches)
    if (!patched) {
      return { ok: false, error: 'Inventory catalog update failed (Postgres).' }
    }
    const linked = await linkImportedInventoryToCatalogCategoriesBatch(
      partnerId,
      patches.map((p) => ({
        inventoryId: p.id,
        categoryL1: p.catalog.category_l1,
        categoryL2: p.catalog.category_l2,
        categoryL3: p.catalog.category_l3,
        productName: p.catalog.catalog_json?.name,
        ratingGroupId: p.catalog.rating_group_id,
      }))
    )
    if (!linked.ok) {
      return { ok: false, error: `Category link failed (${linked.error}). Import stopped.` }
    }
  }

  const deferEmbeddings = Boolean(options?.deferEmbeddings)
  if (changedIds.size > 0 && !deferEmbeddings) {
    const ids = Array.from(changedIds)
    await syncPartnerInventoryEmbeddings(partnerId, {
      inventoryIds: ids,
      force: false,
    })
    await syncPartnerInventoryTextEmbeddings(partnerId, {
      inventoryIds: ids,
      force: false,
    })
  }

  return {
    ok: true,
    inserted,
    updated,
    deleted,
    embeddingsDeferred: deferEmbeddings,
    categoryAutoCreateSkipped,
    sourceIdSkipped,
  }
}
