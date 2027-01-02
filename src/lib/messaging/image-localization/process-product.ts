import { fetchPartnerInventoryRowByIdForPartnerFromPg } from '@/lib/db/messaging-partner-inventory-pg'
import { fetchMessagingPartnerByIdFromPg } from '@/lib/db/messaging-partners-pg'
import {
  applyImageLocProductResultFromPg,
  claimInventoryForImageLocFromPg,
  fetchInventoryImageConsultContextFromPg,
} from '@/lib/db/messaging-partner-image-localization-pg'
import { collectInventoryImageRefs, uniqueImageUrls } from './collect-image-refs'
import { imageLocMaxImagesPerProduct, isOwnCdnUrl, normalizeImageUrl } from './image-localization-config'
import type { ImageProcessResult } from './image-localization-types'
import { prepareImageLocBatchOcr } from './batch-ocr'
import { saveProductSourceInfoPg } from '@/lib/db/messaging-partner-source-info-pg'
import { isDeadImageError } from '@/lib/messaging/product-source-info/dead-image'
import { emptyProductSourceInfo, sourceImageLines } from '@/lib/messaging/product-source-info/source-info'
import { resolveProductSourceUrl } from '@/lib/messaging/product-source-info/source-url'
import { fillImageConsultTranslations, mergeImageConsultContext } from './image-consult-context'
import { translateImageLocTexts } from './local-pipeline'
import { processPreparedImage, type ProcessImageContext } from './process-one'
import { ImageLocalizationError, raiseIfFatalDependency } from './gemini-adapter'
import { isImageLocalizationGptStopError } from './openai-adapter'
import { partnerBunnyHostname } from '@/lib/storage/partner-bunny-cdn'
import { isApparelImageLocProduct } from './sheet-cache'

export function isTransientImageLocDbError(error: unknown): boolean {
  const code = String((error as { code?: unknown })?.code || '').toUpperCase()
  if (['40001', '40P01', '53300', '57P01', '57P02', '57P03', '08000', '08001', '08003', '08004', '08006', '08007', '08P01'].includes(code)) {
    return true
  }
  return /ECONNRESET|ETIMEDOUT|connection terminated|connection.*closed|server closed the connection|timeout acquiring a client/i.test(
    error instanceof Error ? error.message : String(error || '')
  )
}

async function withDbRetry<T>(work: () => Promise<T>, label: string): Promise<T> {
  let lastError: unknown
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await work()
    } catch (error) {
      lastError = error
      if (!isTransientImageLocDbError(error) || attempt >= 3) throw error
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** (attempt - 1)))
    }
  }
  throw new ImageLocalizationError(`${label}: ${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

function asInfoObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return { ...(raw as Record<string, unknown>) }
  return {}
}

function isKeptImageUrl(url: string | null | undefined): url is string {
  const value = String(url || '').trim()
  return Boolean(value) && value.toUpperCase() !== 'DELETED'
}

/** Classifier có thể xóa ảnh đại diện (keyword cấm / intro xưởng). Lấy ảnh gallery còn lại làm cover. */
export function applyImageLocResultsToRow(
  row: {
    image_url?: string | null
    colors_json?: unknown
    gallery_urls?: unknown
    detail_image_urls?: unknown
    material_detail_image_url?: string | null
  },
  results: Record<string, ImageProcessResult>
) {
  const replacement = (url: string): string | null => {
    const r = results[normalizeImageUrl(url)]
    if (!r) return url
    return r.final_url
  }
  const colors = Array.isArray(row.colors_json) ? [...row.colors_json] : []
  const nextColors = colors.map((item) => {
    if (!item || typeof item !== 'object') return item
    const rec = { ...(item as Record<string, unknown>) }
    if (typeof rec.img === 'string') {
      const nxt = replacement(rec.img)
      if (nxt) rec.img = nxt
      else delete rec.img
    }
    return rec
  })
  const gallery = Array.isArray(row.gallery_urls) ? (row.gallery_urls as unknown[]) : []
  const detail = Array.isArray(row.detail_image_urls) ? (row.detail_image_urls as unknown[]) : []
  const nextGallery = gallery
    .map((u) => (typeof u === 'string' ? replacement(u) : null))
    .filter((u): u is string => isKeptImageUrl(u))
  const nextDetail = detail
    .map((u) => (typeof u === 'string' ? replacement(u) : null))
    .filter((u): u is string => isKeptImageUrl(u))
  let main = typeof row.image_url === 'string' ? replacement(row.image_url) : row.image_url
  if (!isKeptImageUrl(main) && nextGallery[0]) main = nextGallery[0]
  const material =
    typeof row.material_detail_image_url === 'string' ? replacement(row.material_detail_image_url) : row.material_detail_image_url
  return {
    colors_json: nextColors,
    gallery_urls: nextGallery,
    detail_image_urls: nextDetail,
    image_url: isKeptImageUrl(main) ? main.trim() : '',
    material_detail_image_url: isKeptImageUrl(material) ? material.trim() : '',
  }
}

/**
 * Chữ của các ảnh gốc vừa OCR, và đã đọc hết ảnh của sản phẩm chưa. Ảnh chết, ảnh quá nhỏ không tính là thiếu;
 * ảnh đã nằm trên CDN shop là bản dịch nên coi như chưa đọc bản gốc.
 */
export function sourceTextFromBatchOcr(
  batch: Awaited<ReturnType<typeof prepareImageLocBatchOcr>>,
  cdnHosts?: readonly string[]
): { images: { url: string; lines: string[] }[]; readAll: boolean } {
  const originals = [...batch.prepared.values()].filter((image) => !isOwnCdnUrl(image.url, cdnHosts))
  return {
    images: originals.flatMap(({ url, blocks }) => {
      const lines = sourceImageLines(blocks)
      return lines.length ? [{ url, lines }] : []
    }),
    readAll:
      originals.length > 0 &&
      originals.length === batch.prepared.size &&
      [...batch.earlyResults.values()].every(
        (result) => result.status === 'deleted' && (/^Ảnh quá nhỏ/.test(result.message) || isDeadImageError(result.message))
      ),
  }
}

/** Giữ hết chữ đọc được trên ảnh gốc cho AI tư vấn. Hỏng thì việc bản địa hóa vẫn chạy tiếp. */
async function saveOcrTextToProduct(
  partnerId: string,
  row: NonNullable<Awaited<ReturnType<typeof fetchPartnerInventoryRowByIdForPartnerFromPg>>>,
  text: { images: { url: string; lines: string[] }[]; readAll: boolean }
): Promise<void> {
  if (!text.images.length && !text.readAll) return
  try {
    const link = asInfoObject(row.catalog_json).link_default
    const source_url =
      resolveProductSourceUrl({
        link_default: typeof link === 'string' ? link : null,
        product_url: row.product_url,
        remarketing_id: row.remarketing_id,
      }) ?? ''
    await saveProductSourceInfoPg(
      partnerId,
      row.id,
      { ...emptyProductSourceInfo('localization'), source_url, images: text.images },
      { ocrDone: text.readAll }
    )
  } catch (error) {
    console.warn('[image-localization] không lưu được chữ trên ảnh gốc', error)
  }
}

export async function processInventoryProduct(opts: {
  partnerId: string
  inventoryId: string
  ctx: Omit<ProcessImageContext, 'partnerId' | 'skuOrId'>
  progressCb?: (phase: string) => void
}): Promise<{ status: string; processed_images: number; failed_images?: number; message: string }> {
  const dryRun = Boolean(opts.ctx.dry_run)
  const { readCounterfeitBrands } = await import('./counterfeit-gate')
  const counterfeitBrands = await readCounterfeitBrands(opts.partnerId, opts.inventoryId)
  if (counterfeitBrands.length) {
    return {
      status: 'skipped',
      processed_images: 0,
      message: `Nghi hàng giả: ${counterfeitBrands.join(', ')}. Không bản địa hóa.`,
    }
  }
  const claimed = dryRun
    ? true
    : await claimInventoryForImageLocFromPg({
        partnerId: opts.partnerId,
        inventoryId: opts.inventoryId,
        language: opts.ctx.language,
        force: opts.ctx.force,
      })
  const row = await withDbRetry(
    () => fetchPartnerInventoryRowByIdForPartnerFromPg(opts.partnerId, opts.inventoryId),
    'Đọc sản phẩm sau retry DB'
  )
  if (!row) {
    return { status: 'skipped', processed_images: 0, message: 'Sản phẩm không còn trong kho.' }
  }
  if (!claimed) {
    const st = String((row as { image_localization_status?: string }).image_localization_status || 'pending')
    const msg =
      st === 'processing'
        ? 'Bỏ qua vì sản phẩm đang được job bản địa hóa khác xử lý.'
        : `Bỏ qua vì trạng thái hiện tại là ${st}.`
    return { status: 'skipped', processed_images: 0, message: msg }
  }

  const refs = collectInventoryImageRefs(row)
  const urls = uniqueImageUrls(refs, imageLocMaxImagesPerProduct())
  if (!urls.length) {
    await withDbRetry(() => applyImageLocProductResultFromPg({
      partnerId: opts.partnerId,
      inventoryId: opts.inventoryId,
      language: opts.ctx.language,
      status: 'skipped',
      error: 'Sản phẩm không có URL ảnh ở O/P/Q/T',
    }), 'Lưu trạng thái bỏ qua sau retry DB')
    return { status: 'skipped', processed_images: 0, message: 'Sản phẩm không có URL ảnh ở O/P/Q/T' }
  }

  const skuOrId = String(row.sku || row.remarketing_id || row.id)
  const partnerHost = await partnerBunnyHostname(opts.partnerId)
  const partner = await fetchMessagingPartnerByIdFromPg(opts.partnerId)
  const apparelProduct = isApparelImageLocProduct({
    industryKey: partner ? partner.industry_key : 'other',
    labels: [row.category_l1, row.category_l2, row.category_l3, row.name, row.chinese_name],
  })
  const ctx: ProcessImageContext = {
    ...opts.ctx,
    partnerId: opts.partnerId,
    skuOrId,
    cdnHosts: partnerHost ? [partnerHost] : undefined,
    apparelProduct,
  }
  const results: Record<string, ImageProcessResult> = {}
  // Không dùng chung ảnh bảng size / giặt tẩy / thông số giữa các sản phẩm cùng shop hoặc cùng danh mục — sản phẩm nào xử lý đúng ảnh sản phẩm đó.
  opts.progressCb?.(`tải/ghép ${urls.length} ảnh`)
  const batchOcr = await prepareImageLocBatchOcr({
    urls,
    force: ctx.force,
    userId: ctx.userId,
    cdnHosts: ctx.cdnHosts,
    shouldCancel: ctx.shouldCancel,
    progressCb: opts.progressCb,
  })
  for (const [url, result] of batchOcr.earlyResults) results[url] = result
  if (!dryRun) {
    // Lưu ngay khi đọc xong: bước vẽ sau đó hỏng hay bị hủy thì chữ đã đọc vẫn còn.
    const text = sourceTextFromBatchOcr(batchOcr, ctx.cdnHosts)
    const leftOut = uniqueImageUrls(refs, Number.MAX_SAFE_INTEGER).length > urls.length
    await saveOcrTextToProduct(opts.partnerId, row, { ...text, readAll: text.readAll && !leftOut })
  }

  for (let i = 0; i < urls.length; i++) {
    if (ctx.shouldCancel?.()) throw new ImageLocalizationError('Job đã bị hủy')
    const normalized = normalizeImageUrl(urls[i])
    if (results[normalized]) continue
    opts.progressCb?.(`ảnh ${i + 1}/${urls.length}`)
    try {
      const prepared = batchOcr.prepared.get(normalized)
      results[normalized] = prepared
        ? await processPreparedImage(ctx, prepared)
        : {
            original_url: normalized,
            final_url: normalized,
            status: 'kept',
            message: 'Không cần xử lý',
          }
    } catch (e) {
      if (e instanceof ImageLocalizationError && e.message === 'Job đã bị hủy') throw e
      if (isImageLocalizationGptStopError(e)) throw e
      raiseIfFatalDependency(e)
      results[normalized] = {
        original_url: normalized,
        final_url: normalized,
        status: 'error',
        message: e instanceof Error ? e.message : String(e),
      }
    }
  }

  if (ctx.shouldCancel?.()) throw new ImageLocalizationError('Job đã bị hủy')

  const failed = Object.values(results).filter((r) => r.status === 'error')
  const changed = Object.values(results).filter(
    (r) => r.status === 'processed' || r.status === 'deleted'
  )
  if (failed.length && !changed.length) {
    const failMsg = failed[0].message.slice(0, 2000)
    await withDbRetry(() => applyImageLocProductResultFromPg({
      partnerId: opts.partnerId,
      inventoryId: opts.inventoryId,
      language: opts.ctx.language,
      status: 'failed',
      error: failMsg,
    }), 'Lưu lỗi sản phẩm sau retry DB')
    return { status: 'failed', processed_images: 0, message: failMsg }
  }

  if (dryRun) {
    return {
      status: 'localized',
      processed_images: changed.length,
      failed_images: failed.length,
      message: `Dry-run: ${changed.length} ảnh sẽ đổi` + (failed.length ? `, lỗi ${failed.length}` : ''),
    }
  }

  const patched = applyImageLocResultsToRow(row, results)
  const clearImageEmbedding = normalizeImageUrl(row.image_url) !== normalizeImageUrl(patched.image_url)
  const info = asInfoObject(row.product_info_json)
  const loc = asInfoObject(info.image_localization)
  loc.language = opts.ctx.language
  loc.processed_at = new Date().toISOString()
  loc.originals = refs
    .filter((r) => normalizeImageUrl(r.url) in results)
    .map((r) => ({ bucket: r.bucket, index: r.index, url: normalizeImageUrl(r.url) }))
  loc.results = Object.fromEntries(
    Object.entries(results).map(([url, res]) => [
      url,
      { final_url: res.final_url, status: res.status, message: res.message, ...(res.detail ? { detail: res.detail } : {}) },
    ])
  )
  info.image_localization = loc

  let writeImageConsultContext = false
  let imageConsultContext: unknown = null
  if (Object.values(results).some((result) => result.consult_sources !== undefined)) {
    try {
      const previous = await fetchInventoryImageConsultContextFromPg(opts.partnerId, opts.inventoryId)
      let merged = mergeImageConsultContext({
        previous,
        results,
        stillHostedUrls: collectInventoryImageRefs(patched).map((ref) => ref.url),
        language: opts.ctx.language,
      })
      if (merged.context && merged.pendingSources.length) {
        try {
          const translated = await translateImageLocTexts(
            merged.pendingSources,
            opts.ctx.language,
            opts.ctx.userId
          )
          const bySource = new Map<string, string>()
          merged.pendingSources.forEach((src, index) => {
            bySource.set(src, (translated[index] || '').trim() || src)
          })
          merged = { ...merged, context: fillImageConsultTranslations(merged.context, bySource) }
        } catch (error) {
          console.warn('[image-localization] dịch chữ tư vấn thất bại, giữ chữ gốc', error)
          if (merged.context) {
            const bySource = new Map(merged.pendingSources.map((src) => [src, src] as const))
            merged = { ...merged, context: fillImageConsultTranslations(merged.context, bySource) }
          }
        }
      }
      if (merged.context) {
        writeImageConsultContext = true
        imageConsultContext = merged.context
      }
    } catch (error) {
      console.warn('[image-localization] không gom được chữ tư vấn, giữ bản đã lưu', error)
    }
  }

  await withDbRetry(() => applyImageLocProductResultFromPg({
    partnerId: opts.partnerId,
    inventoryId: opts.inventoryId,
    language: opts.ctx.language,
    status: 'localized',
    error: failed[0]?.message.slice(0, 2000) ?? null,
    imageUrl: patched.image_url,
    colorsJson: patched.colors_json,
    galleryUrls: patched.gallery_urls,
    detailImageUrls: patched.detail_image_urls,
    materialDetailImageUrl: patched.material_detail_image_url,
    productInfoJson: info,
    writeImageConsultContext,
    imageConsultContext,
    clearImageEmbedding,
  }), 'Lưu ảnh bản địa hóa sau retry DB')

  return {
    status: 'localized',
    processed_images: changed.length,
    failed_images: failed.length,
    message: `Đã cập nhật ${changed.length} ảnh` + (failed.length ? `, lỗi ${failed.length} ảnh` : ''),
  }
}
