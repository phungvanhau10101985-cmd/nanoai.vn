/**
 * Đọc chữ trên ảnh gốc của một sản phẩm, ghép nhiều ảnh vào một lượt OCR đúng cách bản địa hóa đang làm
 * (tối đa 10 ảnh một lượt) để giảm chi phí. Chỉ đọc lẻ từng ảnh khi ghép không được.
 */

import sharp from 'sharp'
import { fetchImageWith1688Bypass } from '@/lib/fetch-image-1688'
import {
  IMAGE_LOC_OCR_MAX_IMAGE_WIDTH,
  IMAGE_LOC_OCR_MIN_IMAGE_WIDTH,
  mapImageLocOcrBlocksToSource,
  mergeImageLocOcrBatch,
  planImageLocOcrBatches,
  type ImageLocOcrBatchSource,
} from '@/lib/messaging/image-localization/batch-ocr'
import { ocrBlocksFromVision } from '@/lib/messaging/image-localization/local-pipeline'
import { documentOcrWithScale } from '@/lib/vision-ocr'
import { isDeadImageError } from './dead-image'
import type { SourceOcrBlock } from './ocr-rows'
import { sourceImageLines } from './source-info'

const DOWNLOAD_CONCURRENCY = 6
const OCR_CONCURRENCY = 2
const IMAGE_TIMEOUT_MS = 8_000
const MAX_IMAGE_BYTES = 12 * 1024 * 1024

export type ReadImagesResult = {
  images: { url: string; lines: string[] }[]
  /** Số ảnh chưa đọc được vì lỗi tạm thời. Ảnh đã chết hoặc quá nhỏ không tính. */
  failed: number
}

export type ReadImagesDeps = {
  download: (url: string) => Promise<Buffer>
  ocr: (bytes: Buffer, merged: boolean) => Promise<SourceOcrBlock[]>
  merge: typeof mergeImageLocOcrBatch
}

const defaultDeps: ReadImagesDeps = {
  download: (url) => fetchImageWith1688Bypass(url, { timeoutMs: IMAGE_TIMEOUT_MS, maxBytes: MAX_IMAGE_BYTES }),
  ocr: async (bytes, merged) => {
    const { results, scale } = await documentOcrWithScale(
      bytes,
      { userId: null, feature: 'product-source-rescan-ocr' },
      merged ? { preserveResolution: true } : undefined
    )
    return ocrBlocksFromVision(results, scale)
  },
  merge: mergeImageLocOcrBatch,
}

async function eachLimited<T>(items: readonly T[], limit: number, run: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const item = items[next]
        next += 1
        await run(item)
      }
    })
  )
}

/** Ghép ảnh giải nén cả chục ảnh vào RAM: cả tiến trình web chỉ ghép một lô một lúc. */
let mergeQueue: Promise<unknown> = Promise.resolve()
function oneMergeAtATime<T>(run: () => Promise<T>): Promise<T> {
  const turn = mergeQueue.then(run, run)
  mergeQueue = turn.catch(() => undefined)
  return turn
}

async function loadImage(url: string, deps: ReadImagesDeps): Promise<ImageLocOcrBatchSource | 'dead' | 'failed'> {
  let bytes: Buffer
  try {
    bytes = await deps.download(url)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (isDeadImageError(message)) return 'dead'
    console.warn('[product-source-rescan] không tải được ảnh', message)
    return 'failed'
  }
  try {
    const { width = 0, height = 0 } = await sharp(bytes, { limitInputPixels: false }).metadata()
    if (width < IMAGE_LOC_OCR_MIN_IMAGE_WIDTH || height <= 0) return 'dead'
    const scaleFactor = Math.min(1, IMAGE_LOC_OCR_MAX_IMAGE_WIDTH / width)
    return {
      url,
      bytes,
      filename: 'image.jpg',
      width,
      height,
      mergeWidth: Math.max(1, Math.trunc(width * scaleFactor)),
      mergeHeight: Math.max(1, Math.trunc(height * scaleFactor)),
      scaleFactor,
    }
  } catch {
    return 'dead'
  }
}

export async function readSourceImages(urls: readonly string[], deps: ReadImagesDeps = defaultDeps): Promise<ReadImagesResult> {
  const loaded = new Map<string, ImageLocOcrBatchSource>()
  let failed = 0
  await eachLimited(urls, DOWNLOAD_CONCURRENCY, async (url) => {
    const image = await loadImage(url, deps)
    if (image === 'failed') failed += 1
    else if (image !== 'dead') loaded.set(url, image)
  })

  const lines = new Map<string, string[]>()
  const readOne = async (image: ImageLocOcrBatchSource) => {
    try {
      lines.set(image.url, sourceImageLines(await deps.ocr(image.bytes, false)))
    } catch (error) {
      failed += 1
      console.warn('[product-source-rescan] không đọc được ảnh', error instanceof Error ? error.message : error)
    }
  }
  const sources = urls.flatMap((url) => loaded.get(url) ?? [])
  await eachLimited(planImageLocOcrBatches(sources), OCR_CONCURRENCY, async (batch) => {
    if (batch.length === 1) return readOne(batch[0])
    let merged: Awaited<ReturnType<typeof mergeImageLocOcrBatch>>
    try {
      merged = await oneMergeAtATime(() => deps.merge(batch))
    } catch (error) {
      console.warn('[product-source-rescan] không ghép được ảnh, đọc lẻ', error instanceof Error ? error.message : error)
      for (const image of batch) await readOne(image)
      return
    }
    try {
      const blocks = await deps.ocr(merged.bytes, true)
      for (const image of batch) {
        const position = merged.positions.get(image.url)
        if (position) lines.set(image.url, sourceImageLines(mapImageLocOcrBlocksToSource(blocks, position)))
      }
    } catch (error) {
      failed += batch.length
      console.warn('[product-source-rescan] không đọc được lô ảnh ghép', error instanceof Error ? error.message : error)
    }
  })
  return {
    images: urls.flatMap((url) => {
      const found = lines.get(url)
      return found?.length ? [{ url, lines: found }] : []
    }),
    failed,
  }
}
