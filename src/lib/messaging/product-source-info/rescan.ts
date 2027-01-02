/**
 * Mở lại trang nguồn của một sản phẩm đúng cách hệ thống cào hàng, đọc chữ trên ảnh, rồi lưu vào kho.
 *
 * Chat chỉ dùng API Vipomall (khoảng 1 giây). PandaMall phải mở trình duyệt nên để tiến trình nền làm:
 * khách lần này nhận câu trả lời theo kho, lần hỏi sau đã có dữ liệu.
 */

import {
  claimProductSourceRescanPg,
  fetchProductSourceStateFromPg,
  saveProductSourceInfoPg,
  setProductSourceRescanFailedPg,
  takeQueuedProductSourceRescanPg,
  type ClaimedProductSource,
} from '@/lib/db/messaging-partner-source-info-pg'
import { endShopHeavy, tryBeginShopHeavy } from '@/lib/cron/shop-heavy-slot'
import { SHOP_HOST_RAM_LIMIT_PCT, shopHostRamUsedPct } from '@/lib/cron/shop-host-pressure'
import { scrapeVipomallForImport } from '@/lib/messaging/listing-import/vipomall-scraper'
import { coerceUrlForSourceStock } from '@/lib/messaging/source-stock-check/source-stock-urls'
import { hasVisionConfig } from '@/lib/vision-api'
import { readSourceImages, type ReadImagesResult } from './read-images'
import {
  buildProductSourceInfo,
  parseProductSourceInfo,
  sourceImageKey,
  sourceSpecsComplete,
  type ProductSourceInfo,
  type ProductSourcePlatform,
} from './source-info'
import { resolveProductSourceUrl } from './source-url'

/** Sản phẩm trung bình có khoảng 27 ảnh, nhiều nhất trong 135 mẫu thật là 61. */
const MAX_OCR_IMAGES = 120
/** Mỗi đợt tải và đọc 40 ảnh (4 lượt OCR ghép) để không giữ cả trăm ảnh trong RAM. */
const OCR_IMAGES_PER_ROUND = 40
/** Chờ tối đa chừng này cho câu trả lời đang soạn. Quá thì vẫn quét tiếp và lưu cho lần hỏi sau. */
export const CHAT_RESCAN_BUDGET_MS = 25_000

type Scraped = { raw: Record<string, unknown>; productData: Record<string, unknown> }

export type RescanDeps = {
  claim: typeof claimProductSourceRescanPg
  save: typeof saveProductSourceInfoPg
  fail: typeof setProductSourceRescanFailedPg
  scrape: (platform: ProductSourcePlatform, url: string, partnerId: string) => Promise<Scraped>
  /** null khi chưa cấu hình OCR. */
  readImages: ((urls: string[]) => Promise<ReadImagesResult>) | null
  state: typeof fetchProductSourceStateFromPg
  ramUsedPct: () => number | null
}

function defaultDeps(): RescanDeps {
  return {
    claim: claimProductSourceRescanPg,
    save: saveProductSourceInfoPg,
    fail: setProductSourceRescanFailedPg,
    scrape: async (platform, url, partnerId) => {
      if (platform === 'vipomall') return scrapeVipomallForImport(url, partnerId)
      const { scrapePandamallForImport } = await import('@/lib/messaging/listing-import/pandamall-scraper')
      return scrapePandamallForImport(url, partnerId)
    },
    readImages: hasVisionConfig() ? readSourceImages : null,
    state: fetchProductSourceStateFromPg,
    ramUsedPct: shopHostRamUsedPct,
  }
}

function imageUrlsToRead(productData: Record<string, unknown>): string[] {
  const urls = [productData.gallery, productData.images]
    .flatMap((value) => (Array.isArray(value) ? value : []))
    .map((value) => String(value || '').trim())
    .filter((value) => /^https?:\/\//i.test(value))
  return [...new Set(urls)]
}

export type RescanResult =
  | { status: 'done' | 'partial'; info: ProductSourceInfo }
  | { status: 'skipped' | 'queued' | 'failed'; info: null }

/** Cào một trang đã giành lượt, đọc ảnh và lưu. Phần nào đã có dấu «đủ» thì không làm lại. */
async function scanAndSave(
  input: { partnerId: string; inventoryId: string; url: string; platform: ProductSourcePlatform },
  saved: ClaimedProductSource,
  deps: RescanDeps
): Promise<RescanResult> {
  const { url, error } = coerceUrlForSourceStock(input.url, input.platform)
  if (error) throw new Error(error)
  // Đã đủ thông số vẫn mở trang (miễn phí) để lấy link ảnh gốc: ảnh trong kho có thể đã là bản dịch.
  const scraped = await deps.scrape(input.platform, url, input.partnerId)
  const info = buildProductSourceInfo({ ...scraped, platform: input.platform, sourceUrl: url, origin: 'chat_rescan' })
  if (!info) throw new Error('Trang nguồn không trả thông tin sản phẩm (hết phiên đăng nhập hoặc hàng đã gỡ).')
  let ocrDone = saved.ocr_done
  if (!ocrDone && deps.readImages) {
    const already = new Set((parseProductSourceInfo(saved.source_info_json)?.images ?? []).map((image) => sourceImageKey(image.url)))
    const unread = imageUrlsToRead(scraped.productData).filter((image) => !already.has(sourceImageKey(image)))
    const urls = unread.slice(0, MAX_OCR_IMAGES)
    let missed = unread.length - urls.length
    for (let start = 0; start < urls.length; start += OCR_IMAGES_PER_ROUND) {
      const read = await deps.readImages(urls.slice(start, start + OCR_IMAGES_PER_ROUND))
      info.images.push(...read.images)
      missed += read.failed
    }
    ocrDone = missed === 0
  }
  // Còn ảnh đọc lỗi thì vẫn lưu phần đã có, hôm sau khách hỏi mới đọc nốt các ảnh thiếu.
  const merged = await deps.save(input.partnerId, input.inventoryId, info, {
    specsDone: sourceSpecsComplete(info),
    ocrDone,
    rescanned: ocrDone,
  })
  if (!ocrDone) await deps.fail(input.partnerId, input.inventoryId, 'failed', 'Đã lưu thông số, chưa đọc hết chữ trên ảnh.')
  return { status: ocrDone ? 'done' : 'partial', info: merged ?? info }
}

/** Mỗi lượt tải và đọc vài chục ảnh. Quá số này thì khách nhận câu trả lời theo kho, lần hỏi sau mới quét. */
const MAX_PARALLEL_RESCANS = 3
const running = new Map<string, Promise<RescanResult>>()

export type RescanInput = { partnerId: string; inventoryId: string; url: string }
const rescanKey = (input: RescanInput) => `${input.partnerId}:${input.inventoryId}`

/** Quét lại một sản phẩm khách đang quan tâm. Mỗi sản phẩm chỉ quét xong một lần. */
export function rescanProductSource(input: RescanInput, deps: RescanDeps = defaultDeps()): Promise<RescanResult> {
  const key = rescanKey(input)
  const current = running.get(key)
  if (current) return current
  if (running.size >= MAX_PARALLEL_RESCANS) return Promise.resolve({ status: 'skipped', info: null })
  const job = (async (): Promise<RescanResult> => {
    const claimed = await deps.claim(input.partnerId, input.inventoryId)
    if (!claimed) return { status: 'skipped', info: null }
    try {
      return await scanAndSave({ ...input, platform: 'vipomall' }, claimed, deps)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.warn('[product-source-rescan] Vipomall', message)
      await deps.fail(input.partnerId, input.inventoryId, 'queued', `Vipomall: ${message}`)
      return { status: 'queued', info: null }
    }
  })()
    .catch((error): RescanResult => {
      console.warn('[product-source-rescan]', error)
      return { status: 'failed', info: null }
    })
    .finally(() => running.delete(key))
  running.set(key, job)
  return job
}

/** Quét sẵn chỉ chạy từng sản phẩm một, để dành chỗ cho khách đang chờ câu trả lời. */
const MAX_WAITING_PREFETCH = 30
const waitingPrefetch: RescanInput[] = []
let prefetching = false

/**
 * Khách vừa quan tâm một sản phẩm chưa đủ dữ liệu: quét sẵn ở phía sau, câu trả lời không phải chờ.
 * Máy gần hết RAM thì thôi, khách hỏi tới đặc điểm còn thiếu vẫn được quét như thường.
 */
export function prefetchProductSource(input: RescanInput, deps: RescanDeps = defaultDeps()): void {
  const key = rescanKey(input)
  if (running.has(key) || waitingPrefetch.some((item) => rescanKey(item) === key)) return
  if (waitingPrefetch.length >= MAX_WAITING_PREFETCH) return
  waitingPrefetch.push(input)
  void runWaitingPrefetch(deps)
}

async function runWaitingPrefetch(deps: RescanDeps): Promise<void> {
  if (prefetching) return
  prefetching = true
  try {
    for (let next = waitingPrefetch.shift(); next; next = waitingPrefetch.shift()) {
      if ((deps.ramUsedPct() ?? 0) >= SHOP_HOST_RAM_LIMIT_PCT) continue
      await rescanProductSource(next, deps)
    }
  } finally {
    prefetching = false
  }
}

const OTHER_SCAN_POLL_MS = 1_000

/** Lượt quét đang chạy ở tiến trình khác, hoặc vừa xong trong lúc AI soạn câu trả lời: lấy bản đã lưu. */
async function infoFromOtherScan(input: RescanInput, deps: RescanDeps, expired: () => boolean): Promise<ProductSourceInfo | null> {
  while (!expired()) {
    const state = await deps.state(input.partnerId, input.inventoryId)
    if (!state?.rescan_running) return parseProductSourceInfo(state?.source_info_json)
    await new Promise((resolve) => setTimeout(resolve, OTHER_SCAN_POLL_MS))
  }
  return null
}

/** Cho câu trả lời đang soạn: có dữ liệu trong hạn thì trả về, không thì null và việc quét vẫn chạy tiếp. */
export async function rescanProductSourceWithin(
  input: RescanInput,
  budgetMs = CHAT_RESCAN_BUDGET_MS,
  deps: RescanDeps = defaultDeps()
): Promise<ProductSourceInfo | null> {
  let expired = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      expired = true
      resolve(null)
    }, budgetMs)
  })
  const scan = rescanProductSource(input, deps).then((result) =>
    result.status === 'skipped' ? infoFromOtherScan(input, deps, () => expired) : result.info
  )
  try {
    return await Promise.race([scan, late])
  } finally {
    clearTimeout(timer)
  }
}

/** Tiến trình nền: mở PandaMall cho một mã mà Vipomall không có. */
export async function runQueuedProductSourceRescan(): Promise<{ ran: number; status?: string; reason?: string }> {
  const token = tryBeginShopHeavy('source-rescan')
  if (!token) return { ran: 0, reason: 'busy' }
  try {
    const row = await takeQueuedProductSourceRescanPg()
    if (!row) return { ran: 0 }
    const deps = defaultDeps()
    try {
      const url = resolveProductSourceUrl(row)
      if (!url) throw new Error('Không có mã 1688 hay Taobao.')
      const result = await scanAndSave({ partnerId: row.partner_id, inventoryId: row.id, url, platform: 'pandamall' }, row, deps)
      return { ran: 1, status: result.status }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await deps.fail(row.partner_id, row.id, 'failed', `PandaMall: ${message}`)
      return { ran: 1, status: 'failed', reason: message.slice(0, 200) }
    }
  } finally {
    endShopHeavy(token)
  }
}
