import {
  fetchInventoryIdByRemarketingFromPg,
  fetchInventoryIdForListingParserIdFromPg,
  fetchListingImportDraftFromPg,
  updateListingImportDraftFromPg,
} from '@/lib/db/messaging-partner-listing-import-pg'
import { isListingDraftPublishReady, getListingDraftPublishBlockers } from '@/lib/messaging/listing-import/listing-draft-publish-validation'
import { productDataToInventoryExcelInsert } from '@/lib/messaging/listing-import/product-data-to-inventory'
import { buildProductSourceInfo, sourceSpecsComplete } from '@/lib/messaging/product-source-info/source-info'
import { saveProductSourceInfoPg } from '@/lib/db/messaging-partner-source-info-pg'
import { syncPartnerInventoryEmbeddings } from '@/lib/messaging/partner-inventory-embedding'
import { syncPartnerInventoryTextEmbeddings } from '@/lib/messaging/partner-inventory-text-embedding'
import { upsertPartnerInventoryBatch } from '@/lib/messaging/partner-inventory-upsert-batch'
import {
  CATEGORY_AUTO_CREATE_DISABLED,
  CATEGORY_AUTO_CREATE_DISABLED_MESSAGE,
} from '@/lib/partner-website/category/partner-category-auto-create-copy'

export async function publishListingImportDraft(input: {
  partnerId: string
  draftId: string
}): Promise<{
  success: true
  action: 'created' | 'skipped'
  product_id: string
  inventory_id: string
}> {
  const draft = await fetchListingImportDraftFromPg(input.partnerId, input.draftId)
  if (!draft) {
    throw Object.assign(new Error('Không tìm thấy draft.'), { status: 404 })
  }
  const pd = (draft.product_data || {}) as Record<string, unknown>
  if (!isListingDraftPublishReady(pd)) {
    const blockers = getListingDraftPublishBlockers(pd)
    throw Object.assign(new Error(blockers[0] || 'Nháp chưa đủ dữ liệu để đăng.'), {
      status: 400,
      blockers,
    })
  }
  if (String(pd._taxonomy_error || '') === CATEGORY_AUTO_CREATE_DISABLED) {
    throw Object.assign(new Error(CATEGORY_AUTO_CREATE_DISABLED_MESSAGE), {
      status: 409,
      blockers: [CATEGORY_AUTO_CREATE_DISABLED, CATEGORY_AUTO_CREATE_DISABLED_MESSAGE],
    })
  }
  const row = productDataToInventoryExcelInsert(pd)
  if (!row) {
    throw Object.assign(new Error('product_data thiếu tên hoặc product_id.'), { status: 400 })
  }
  const existingId = await fetchInventoryIdForListingParserIdFromPg(input.partnerId, row.remarketing_id)
  if (existingId) {
    return {
      success: true,
      action: 'skipped',
      product_id: row.remarketing_id,
      inventory_id: existingId,
    }
  }
  const upserted = await upsertPartnerInventoryBatch(input.partnerId, [row], { deferEmbeddings: true })
  if (!upserted.ok) {
    throw Object.assign(new Error(upserted.error), { status: 500 })
  }
  const inventoryId =
    (await fetchInventoryIdByRemarketingFromPg(input.partnerId, row.remarketing_id)) || existingId
  if (!inventoryId) {
    throw Object.assign(new Error('Đã ghi kho nhưng không đọc lại được id tồn kho.'), { status: 500 })
  }
  if (row.sku && String(pd.code || '').trim() !== row.sku) pd.code = row.sku
  await updateListingImportDraftFromPg(input.partnerId, draft.id, {
    status: 'published',
    publishedInventoryId: inventoryId,
    productData: pd,
    message: 'Đã đăng lên kho.',
    finished: true,
  })
  // Lưu hết thông số trang nguồn vào sản phẩm cho AI tư vấn. Hỏng thì hàng vẫn đăng bình thường.
  try {
    const sourceInfo = buildProductSourceInfo({
      platform: draft.source === 'pandamall' ? 'pandamall' : 'vipomall',
      raw: draft.raw_payload,
      productData: pd,
      sourceUrl: draft.source_url || '',
      origin: 'import',
    })
    if (sourceInfo) {
      await saveProductSourceInfoPg(input.partnerId, inventoryId, sourceInfo, { specsDone: sourceSpecsComplete(sourceInfo) })
    }
  } catch (error) {
    console.warn('[publishListingImportDraft] không lưu được thông tin nguồn', error)
  }
  void syncPartnerInventoryEmbeddings(input.partnerId, {
    inventoryIds: [inventoryId],
    force: false,
  }).catch((err) => {
    console.warn('[publishListingImportDraft] image embedding warmup failed', err)
  })
  void syncPartnerInventoryTextEmbeddings(input.partnerId, {
    inventoryIds: [inventoryId],
    force: false,
  }).catch((err) => {
    console.warn('[publishListingImportDraft] text embedding warmup failed', err)
  })
  return {
    success: true,
    action: 'created',
    product_id: row.remarketing_id,
    inventory_id: inventoryId,
  }
}
