/**
 * Xuất nháp cào hàng ra Excel rồi nhập lại kho thì tệp Excel không mang theo thông số trang nguồn.
 * Tìm lại đúng nháp cùng mã của chính shop đó để lưu vào sản phẩm.
 */

import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery } from '@/lib/db/pg-query'
import { isMissingSourceInfoColumnError, saveProductSourceInfoPg } from '@/lib/db/messaging-partner-source-info-pg'
import { listingSourceProductIdKey } from '@/lib/messaging/listing-import/import-source-ids'
import { buildProductSourceInfo, sourceSpecsComplete } from './source-info'

type DraftRow = {
  inventory_id: string
  source: string
  source_url: string
  raw_payload: unknown
  product_data: unknown
}

const CHUNK = 200

export async function saveDraftSourceInfoForImportedRows(
  partnerId: string,
  remarketingIds: readonly string[]
): Promise<number> {
  if (!isPgConfigured()) return 0
  const imported = [...new Set(remarketingIds)].flatMap((id) => {
    const key = listingSourceProductIdKey(id)
    return key ? [{ id, key }] : []
  })
  let saved = 0
  for (let at = 0; at < imported.length; at += CHUNK) {
    const chunk = imported.slice(at, at + CHUNK)
    let rows: DraftRow[]
    try {
      rows = await pgQuery<DraftRow>(
        `select distinct on (mpi.id)
                mpi.id::text as inventory_id, d.source, d.source_url, d.raw_payload, d.product_data
           from unnest($2::text[], $3::text[]) as v(remarketing_id, source_key)
           join public.messaging_partner_inventory mpi
             on mpi.partner_id = $1::uuid and mpi.remarketing_id = v.remarketing_id
           join public.messaging_partner_listing_import_drafts d
             on d.partner_id = mpi.partner_id
            and d.source_offer_id = substr(v.source_key, 2)
            and left(d.product_data->>'product_id', 1) = left(v.source_key, 1)
          where d.raw_payload is not null
            and mpi.source_specs_done_at is null
          order by mpi.id, d.created_at desc`,
        [partnerId, chunk.map((row) => row.id), chunk.map((row) => row.key)]
      )
    } catch (error) {
      if (isMissingSourceInfoColumnError(error)) return saved
      throw error
    }
    for (const row of rows) {
      const info = buildProductSourceInfo({
        platform: row.source === 'pandamall' ? 'pandamall' : 'vipomall',
        raw: row.raw_payload,
        productData: row.product_data,
        sourceUrl: row.source_url || '',
        origin: 'import',
      })
      if (!info) continue
      await saveProductSourceInfoPg(partnerId, row.inventory_id, info, { specsDone: sourceSpecsComplete(info) })
      saved += 1
    }
  }
  return saved
}
