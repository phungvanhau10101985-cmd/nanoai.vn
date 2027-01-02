/**
 * Thông tin trang nguồn do web shop (188.com.vn, vp8.vn) gửi kèm khi đồng bộ kho, ở trường `source_info`.
 * Web shop gửi dữ liệu đã cào và ô chữ OCR kèm vị trí; việc lọc, đổi jin ra kg, xếp hàng bảng size làm ở đây
 * để ba nơi không lệch nhau.
 *
 * {
 *   v: 1, platform: 'vipomall' | 'pandamall' | null, source_url, captured_at,
 *   raw: dữ liệu cào đã bỏ giá và tên xưởng, sizes: [...],
 *   images: [[url, [[chữ, x0, y0, x1, y1], ...]], ...],
 *   specs_done: boolean, ocr_done: boolean
 * }
 */

import type { SourceOcrBlock } from './ocr-rows'
import {
  buildProductSourceInfo,
  emptyProductSourceInfo,
  sourceImageLines,
  sourceSpecsComplete,
  type ProductSourceInfo,
} from './source-info'

export type ExternalProductSource = { info: ProductSourceInfo; specsDone: boolean; ocrDone: boolean }

const MAX_IMAGES = 80
const MAX_BLOCKS = 400

function blocksOf(raw: unknown): SourceOcrBlock[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, MAX_BLOCKS).flatMap((item) => {
    if (!Array.isArray(item) || item.length < 5) return []
    const bbox = item.slice(1, 5).map(Number)
    if (!bbox.every(Number.isFinite)) return []
    return [{ text: String(item[0] ?? '').slice(0, 600), bbox: bbox as SourceOcrBlock['bbox'] }]
  })
}

export function parseExternalProductSource(raw: unknown): ExternalProductSource | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (o.v !== 1) return null
  const time = Date.parse(String(o.captured_at || ''))
  if (!Number.isFinite(time)) return null
  const capturedAt = new Date(time).toISOString()
  const sourceUrl = String(o.source_url || '').slice(0, 500)
  const platform = o.platform === 'vipomall' || o.platform === 'pandamall' ? o.platform : null
  const specs = platform
    ? buildProductSourceInfo({ platform, raw: o.raw, productData: { sizes: o.sizes }, sourceUrl, origin: 'import', capturedAt })
    : null
  const info = specs ?? { ...emptyProductSourceInfo('localization', capturedAt), source_url: sourceUrl }
  info.images = (Array.isArray(o.images) ? o.images : []).slice(0, MAX_IMAGES).flatMap((item) => {
    if (!Array.isArray(item)) return []
    const url = String(item[0] ?? '').trim()
    const lines = /^https?:\/\//i.test(url) ? sourceImageLines(blocksOf(item[1])) : []
    return lines.length ? [{ url: url.slice(0, 1000), lines }] : []
  })
  const ocrDone = o.ocr_done === true
  if (!specs && !info.images.length && !ocrDone) return null
  return { info, specsDone: o.specs_done === true && Boolean(specs) && sourceSpecsComplete(info), ocrDone }
}
