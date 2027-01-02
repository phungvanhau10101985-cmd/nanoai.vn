import type { ImageConsultContext } from '@/lib/messaging/image-localization/image-consult-context'
import type { InventoryExcelInsert } from '@/lib/messaging/partner-inventory-excel'
import type { ExternalProductSource } from '@/lib/messaging/product-source-info/external-source'
import { inventoryRemarketingMatchKey } from '@/lib/messaging/partner-inventory-excel'

export type InventoryRemarketingKeyRow = {
  id: string
  remarketing_id: string | null
}

/**
 * GET kho khách: mã đã có → không ghi đè nội dung kho; mã mới → insert; xóa chỉ theo cờ xóa của API khách.
 * `image_consult_context` trên mã đã có → `consultContextPatches` (chỉ cột chữ tư vấn).
 * `source_info` trên mã đã có → `sourceInfoPatches` (chỉ các cột thông tin trang nguồn).
 * Chỉ cần id + remarketing_id — không nạp full dòng kho.
 */
export type ExternalCatalogConsultContextPatch = {
  inventoryId: string
  imageConsultContext: ImageConsultContext
}

export type ExternalCatalogSourceInfoPatch = { inventoryId: string; source: ExternalProductSource }

export function planExternalCatalogGetWrites(input: {
  incoming: InventoryExcelInsert[]
  existingKeys: InventoryRemarketingKeyRow[]
  deleteRemarketingIds: string[]
}): {
  insertRows: InventoryExcelInsert[]
  deleteIds: string[]
  consultContextPatches: ExternalCatalogConsultContextPatch[]
  sourceInfoPatches: ExternalCatalogSourceInfoPatch[]
} {
  const idsByKey = new Map<string, string[]>()
  const existingKeys = new Set<string>()
  for (const row of input.existingKeys) {
    const id = String(row.id ?? '').trim()
    if (!id) continue
    const k = inventoryRemarketingMatchKey(row.remarketing_id)
    if (!k) continue
    existingKeys.add(k)
    const arr = idsByKey.get(k) ?? []
    arr.push(id)
    idsByKey.set(k, arr)
  }

  const deleteIds: string[] = []
  const seenDelete = new Set<string>()
  for (const raw of input.deleteRemarketingIds) {
    const k = inventoryRemarketingMatchKey(raw)
    if (!k) continue
    for (const id of idsByKey.get(k) ?? []) {
      if (seenDelete.has(id)) continue
      seenDelete.add(id)
      deleteIds.push(id)
    }
  }

  const insertRows: InventoryExcelInsert[] = []
  const seenInsert = new Set<string>()
  for (const row of input.incoming) {
    const k = inventoryRemarketingMatchKey(row.remarketing_id)
    if (!k || existingKeys.has(k) || seenInsert.has(k)) continue
    seenInsert.add(k)
    insertRows.push(row)
  }

  const consultContextPatches: ExternalCatalogConsultContextPatch[] = []
  const seenConsult = new Set<string>()
  for (const row of input.incoming) {
    const context = row.image_consult_context
    if (!context?.images?.length) continue
    const k = inventoryRemarketingMatchKey(row.remarketing_id)
    if (!k || !existingKeys.has(k)) continue
    for (const id of idsByKey.get(k) ?? []) {
      if (seenDelete.has(id) || seenConsult.has(id)) continue
      seenConsult.add(id)
      consultContextPatches.push({ inventoryId: id, imageConsultContext: context })
    }
  }

  const sourceInfoPatches: ExternalCatalogSourceInfoPatch[] = []
  const seenSource = new Set<string>()
  for (const row of input.incoming) {
    const k = row.source_info ? inventoryRemarketingMatchKey(row.remarketing_id) : ''
    if (!row.source_info || !k) continue
    for (const id of idsByKey.get(k) ?? []) {
      if (seenDelete.has(id) || seenSource.has(id)) continue
      seenSource.add(id)
      sourceInfoPatches.push({ inventoryId: id, source: row.source_info })
    }
  }

  return { insertRows, deleteIds, consultContextPatches, sourceInfoPatches }
}

/** Trừ 1 phút cho thay đổi bên web nguồn chưa kịp ghi xong và lệch đồng hồ giữa hai máy. */
const SYNC_MARK_OVERLAP_MS = 60_000

/** Mốc cho lượt đồng bộ sau, tính từ lúc bắt đầu kéo. Hàng gửi lại hai lần không sao vì ghi theo mã. */
export function externalCatalogSyncMark(pullStartedAtMs: number): string {
  return new Date(pullStartedAtMs - SYNC_MARK_OVERLAP_MS).toISOString()
}
