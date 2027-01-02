import { getPgPool, isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import {
  mergeProductSourceInfo,
  parseProductSourceInfo,
  type ProductSourceInfo,
} from '@/lib/messaging/product-source-info/source-info'
import type { ExternalProductSource } from '@/lib/messaging/product-source-info/external-source'
import { productSourceKey, sourceKeyFromUrl } from '@/lib/messaging/product-source-info/source-url'

export type ProductSourceState = {
  source_info_json: unknown
  rescanned_at: string | null
  /** Được quét ngay bây giờ: chưa lưu đủ, chưa từng quét xong, không có lượt đang chạy, lần hỏng trước đã qua 24 giờ. */
  can_rescan: boolean
  /** Một lượt quét đang chạy, ở tiến trình này hoặc tiến trình khác. */
  rescan_running: boolean
  link_default: string
  product_url: string
  remarketing_id: string
}

/** Hai dấu «đã lưu đủ». Có cả hai thì không quét lại nữa; thiếu dấu nào thì lượt quét chỉ làm phần đó. */
export type ProductSourceMarks = {
  /** Đủ thông số của trang nguồn. */
  specsDone?: boolean
  /** Đã đọc hết chữ trên mọi ảnh gốc. */
  ocrDone?: boolean
  /** Chat đã quét lại xong: không quét lần nữa dù trang nguồn thiếu thông số. */
  rescanned?: boolean
}

export type ClaimedProductSource = { specs_done: boolean; ocr_done: boolean; source_info_json: unknown }

/**
 * Chưa lưu đủ và chưa quét xong lần nào; lượt đang chạy quá 10 phút coi như tiến trình đã chết.
 */
const CAN_RESCAN_SQL = `(
  source_rescanned_at is null
  and (source_specs_done_at is null or source_ocr_done_at is null)
  and (
    source_rescan_attempted_at is null
    or (source_rescan_status = 'running' and source_rescan_attempted_at < now() - interval '10 minutes')
    or (source_rescan_status = 'failed' and source_rescan_attempted_at < now() - interval '24 hours')
  )
)`

const RESCAN_RUNNING_SQL = `coalesce(
  source_rescan_status = 'running' and source_rescan_attempted_at >= now() - interval '10 minutes', false
)`

const CLAIMED_SQL = `source_specs_done_at is not null as specs_done, source_ocr_done_at is not null as ocr_done, source_info_json`

/** Web chạy bản mã mới trước khi migration xong: coi như chưa có dữ liệu nguồn. */
export function isMissingSourceInfoColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as { code?: string; message?: string }
  return err.code === '42703' && /source_(?:info_json|rescan|specs_done|ocr_done)/i.test(String(err.message || ''))
}

export async function fetchProductSourceStateFromPg(
  partnerId: string,
  inventoryId: string
): Promise<ProductSourceState | null> {
  if (!isPgConfigured()) return null
  try {
    const state = await pgQueryOne<ProductSourceState>(
      `select source_info_json,
              source_rescanned_at::text as rescanned_at,
              ${CAN_RESCAN_SQL} as can_rescan,
              ${RESCAN_RUNNING_SQL} as rescan_running,
              coalesce(catalog_json->>'link_default', '') as link_default,
              coalesce(product_url, '') as product_url,
              coalesce(remarketing_id, '') as remarketing_id
         from public.messaging_partner_inventory
        where partner_id = $1::uuid and id = $2::uuid
        limit 1`,
      [partnerId, inventoryId]
    )
    if (!state || !sourceChanged(state.source_info_json, productSourceKey(state))) return state
    await clearProductSourceInfoPg(partnerId, inventoryId)
    return { ...state, source_info_json: null, rescanned_at: null, can_rescan: true, rescan_running: false }
  } catch (error) {
    if (isMissingSourceInfoColumnError(error)) return null
    throw error
  }
}

/** Thông tin đã lưu là của mã nguồn khác (shop đổi link nguồn cho sản phẩm). Không biết mã thì coi như không đổi. */
function sourceChanged(saved: unknown, currentKey: string | null): boolean {
  const savedKey = sourceKeyFromUrl(parseProductSourceInfo(saved)?.source_url)
  return Boolean(savedKey && currentKey && savedKey !== currentKey)
}

async function clearProductSourceInfoPg(partnerId: string, inventoryId: string): Promise<void> {
  await pgQuery(
    `update public.messaging_partner_inventory
        set source_info_json = null, source_specs_done_at = null, source_ocr_done_at = null,
            source_rescanned_at = null, source_rescan_status = null, source_rescan_attempted_at = null,
            source_rescan_error = null
      where partner_id = $1::uuid and id = $2::uuid`,
    [partnerId, inventoryId]
  )
}

/** Giành lượt quét. Web và tiến trình nền cùng hỏi thì chỉ một bên được. */
export async function claimProductSourceRescanPg(
  partnerId: string,
  inventoryId: string
): Promise<ClaimedProductSource | null> {
  if (!isPgConfigured()) return null
  try {
    return await pgQueryOne<ClaimedProductSource>(
      `update public.messaging_partner_inventory
          set source_rescan_status = 'running', source_rescan_attempted_at = now(), source_rescan_error = null
        where partner_id = $1::uuid and id = $2::uuid and ${CAN_RESCAN_SQL}
        returning ${CLAIMED_SQL}`,
      [partnerId, inventoryId]
    )
  } catch (error) {
    if (isMissingSourceInfoColumnError(error)) return null
    throw error
  }
}

export async function setProductSourceRescanFailedPg(
  partnerId: string,
  inventoryId: string,
  status: 'failed' | 'queued',
  error: string
): Promise<void> {
  if (!isPgConfigured()) return
  await pgQuery(
    `update public.messaging_partner_inventory
        set source_rescan_status = $3, source_rescan_attempted_at = now(), source_rescan_error = $4
      where partner_id = $1::uuid and id = $2::uuid and source_rescanned_at is null`,
    [partnerId, inventoryId, status, error.slice(0, 500)]
  )
}

/** Phần thông số của bản mới để trống, khi gộp sẽ giữ bản đang có. */
function withoutSpecs(info: ProductSourceInfo): ProductSourceInfo {
  return { ...info, platform: null, title: '', title_src: '', sizes: [], attributes: [], skus: [], description: [] }
}

/**
 * Gộp dữ liệu nguồn vào sản phẩm và gắn dấu. Dấu đã có không bị gỡ, trừ khi dữ liệu mới là của mã nguồn khác.
 * Xóa câu tư vấn mẫu đã nhớ của mã này, vì câu đó viết khi chưa có thông tin mới.
 */
export async function saveProductSourceInfoPg(
  partnerId: string,
  inventoryId: string,
  next: ProductSourceInfo,
  marks: ProductSourceMarks
): Promise<ProductSourceInfo | null> {
  if (!isPgConfigured()) return null
  const client = await getPgPool().connect()
  try {
    await client.query('begin')
    const { rows } = await client.query<ClaimedProductSource>(
      `select ${CLAIMED_SQL} from public.messaging_partner_inventory
        where partner_id = $1::uuid and id = $2::uuid for update`,
      [partnerId, inventoryId]
    )
    if (!rows.length) {
      await client.query('rollback')
      return null
    }
    const changed = sourceChanged(rows[0].source_info_json, sourceKeyFromUrl(next.source_url))
    // Đang có bản đủ thông số thì bản mới thiếu thông số chỉ được thêm chữ trên ảnh.
    const keepSpecs = !changed && rows[0].specs_done && !marks.specsDone
    const merged = mergeProductSourceInfo(changed ? null : rows[0].source_info_json, keepSpecs ? withoutSpecs(next) : next)
    const mark = (column: string, done: boolean | undefined) =>
      done ? [`${column} = ${changed ? 'now()' : `coalesce(${column}, now())`}`] : changed ? [`${column} = null`] : []
    const sets = [
      'source_info_json = $3::jsonb',
      ...mark('source_specs_done_at', marks.specsDone),
      ...mark('source_ocr_done_at', marks.ocrDone),
      ...mark('source_rescanned_at', marks.rescanned),
      ...(marks.rescanned
        ? [`source_rescan_status = 'done'`, 'source_rescan_attempted_at = now()', 'source_rescan_error = null']
        : []),
    ]
    await client.query(
      `update public.messaging_partner_inventory set ${sets.join(', ')} where partner_id = $1::uuid and id = $2::uuid`,
      [partnerId, inventoryId, JSON.stringify(merged)]
    )
    await client.query(
      `delete from public.messaging_partner_product_consult_cache
        where partner_id = $1::uuid and inventory_id = $2::uuid`,
      [partnerId, inventoryId]
    )
    await client.query('commit')
    return merged
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    if (isMissingSourceInfoColumnError(error)) return null
    throw error
  } finally {
    client.release()
  }
}

/**
 * Dữ liệu nguồn web shop gửi sang khi đồng bộ. Web shop gửi lại cả khi chỉ đổi giá, nên mã nào đang có bản
 * không cũ hơn và đủ dấu rồi thì bỏ qua. Một mã hỏng không làm dừng việc đồng bộ kho.
 */
export async function saveSyncedProductSourceInfosPg(
  partnerId: string,
  patches: { id: string; source: ExternalProductSource }[]
): Promise<number> {
  if (!isPgConfigured() || !patches.length) return 0
  let rows: { id: string; captured_at: string | null; specs_done: boolean; ocr_done: boolean }[]
  try {
    rows = await pgQuery(
      `select id::text as id, source_info_json->>'captured_at' as captured_at,
              source_specs_done_at is not null as specs_done, source_ocr_done_at is not null as ocr_done
         from public.messaging_partner_inventory
        where partner_id = $1::uuid and id = any($2::uuid[])`,
      [partnerId, patches.map((patch) => patch.id)]
    )
  } catch (error) {
    if (isMissingSourceInfoColumnError(error)) return 0
    throw error
  }
  const current = new Map(rows.map((row) => [row.id, row]))
  let saved = 0
  for (const { id, source } of patches) {
    const row = current.get(id)
    if (!row) continue
    const upToDate = Date.parse(row.captured_at || '') >= Date.parse(source.info.captured_at)
    if (upToDate && (row.specs_done || !source.specsDone) && (row.ocr_done || !source.ocrDone)) continue
    try {
      if (await saveProductSourceInfoPg(partnerId, id, source.info, { specsDone: source.specsDone, ocrDone: source.ocrDone })) saved += 1
    } catch (error) {
      console.warn('[external-catalog] không lưu được thông tin nguồn', error instanceof Error ? error.message : error)
    }
  }
  return saved
}

/** Lấy một mã đang chờ mở PandaMall. Mã đang chạy dở quá 10 phút không tính ở đây, chat sẽ tự xin lại. */
export async function takeQueuedProductSourceRescanPg(): Promise<
  | (ClaimedProductSource & {
      partner_id: string
      id: string
      link_default: string
      product_url: string
      remarketing_id: string
    })
  | null
> {
  if (!isPgConfigured()) return null
  try {
    return await pgQueryOne(
      `update public.messaging_partner_inventory as mpi
          set source_rescan_status = 'running', source_rescan_attempted_at = now()
        where mpi.id = (
          select id from public.messaging_partner_inventory
           where source_rescan_status = 'queued'
           order by source_rescan_attempted_at
           limit 1
           for update skip locked
        )
        returning mpi.partner_id::text as partner_id, mpi.id::text as id,
                  coalesce(mpi.catalog_json->>'link_default', '') as link_default,
                  coalesce(mpi.product_url, '') as product_url,
                  coalesce(mpi.remarketing_id, '') as remarketing_id,
                  ${CLAIMED_SQL}`
    )
  } catch (error) {
    if (isMissingSourceInfoColumnError(error)) return null
    throw error
  }
}
