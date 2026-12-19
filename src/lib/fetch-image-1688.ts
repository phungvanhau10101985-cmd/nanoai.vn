import { rewriteAllMessagingCdnUrls } from '@/lib/shop188-cdn-url'
import { readSafeOutboundBuffer, safeOutboundFetch } from '@/lib/security/safe-outbound-url'
import { is1688ImageUrl, normalizeAlicdnImageUrl } from '@/lib/external-image-url'

export {
  is1688ImageUrl,
  isAlternativeAlicdnHost,
  normalizeAlicdnImageUrl,
  resolveExternalImageDisplayUrl,
} from '@/lib/external-image-url'

/**
 * Tải ảnh từ URL với cơ chế vượt chặn cho 1688, alibaba, alicdn, taobao, tmall…
 * Chỉ dùng trên server. Hàm hiển thị URL nằm ở `external-image-url.ts`.
 */

const is1688Url = is1688ImageUrl

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const fetch1688Headers: Record<string, string> = {
  'User-Agent': CHROME_UA,
  Accept: 'image/webp,image/apng,image/*,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  /** Nhiều host img.alicdn.com/ibank… kiểm tra referer thương mại điện tử */
  Referer: 'https://detail.1688.com/',
}

/** Header tối thiểu giống Chrome — dùng khi tải ảnh từ CDN lạ / chặn fetch mặc định Node */
export const browserLikeImageFetchHeaders: Record<string, string> = {
  'User-Agent': CHROME_UA,
  Accept: 'image/webp,image/apng,image/*,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
}

export function isImageBuffer(buf: Buffer): boolean {
  if (buf.length < 12) return false
  const h = buf.subarray(0, 12)
  return (
    (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e) ||
    (h[0] === 0xff && h[1] === 0xd8) ||
    (h[0] === 0x47 && h[1] === 0x49 && h[2] === 0x46) ||
    (h[0] === 0x52 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x46)
  )
}

/** Khi CDN không trả Content-Type đúng, suy ra từ magic bytes */
export function sniffImageContentType(buf: Buffer): string | null {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg'
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e) return 'image/png'
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'image/gif'
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

async function readImageResponseBuffer(
  response: Response,
  maxBytes: number
): Promise<Buffer> {
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > maxBytes) throw new Error(`Ảnh vượt giới hạn ${maxBytes} bytes`)
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer())
    if (buf.length > maxBytes) throw new Error(`Ảnh vượt giới hạn ${maxBytes} bytes`)
    return buf
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value?.length) continue
    total += value.length
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined)
      throw new Error(`Ảnh vượt giới hạn ${maxBytes} bytes`)
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), total)
}

export async function fetchImageWith1688Bypass(
  url: string,
  opts?: { maxBytes?: number; timeoutMs?: number }
): Promise<Buffer> {
  const maxBytes = Math.max(32, Math.floor(opts?.maxBytes ?? 25 * 1024 * 1024))
  const timeoutMs = Math.max(1_000, Math.floor(opts?.timeoutMs ?? 45_000))
  const headers: Record<string, string> = { ...browserLikeImageFetchHeaders }
  if (is1688Url(url)) Object.assign(headers, fetch1688Headers)

  const res = await safeOutboundFetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers,
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const contentType = (res.headers.get('content-type') || '').toLowerCase()
  const buf = await readImageResponseBuffer(res, maxBytes)

  if (contentType.startsWith('image/') || isImageBuffer(buf)) return buf

  if (is1688Url(url) && (contentType.includes('html') || contentType.includes('text') || buf.length > 1000)) {
    const html = buf.toString('utf-8')
    const imgMatch =
      html.match(/https?:\/\/[^"'\s]+\.(?:jpg|jpeg|png|gif|webp)(?:\?[^"'\s]*)?/gi)?.[0] ||
      html.match(/https?:\/\/[^"'\s]*\.alicdn\.com[^"'\s]*/i)?.[0]
    if (imgMatch) {
      const imgUrl = imgMatch.replace(/&amp;/g, '&')
      const imgRes = await safeOutboundFetch(imgUrl, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: is1688Url(imgUrl) ? { ...headers, ...fetch1688Headers } : headers,
      })
      if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status} khi tải ảnh từ trang`)
      const imgBuf = await readImageResponseBuffer(imgRes, maxBytes)
      if (!isImageBuffer(imgBuf)) throw new Error('Trang không chứa ảnh hợp lệ')
      return imgBuf
    }
  }
  throw new Error('Không phải ảnh')
}

const CATALOG_MIN_BYTES = 32
const CATALOG_MAX_BYTES = 20 * 1024 * 1024

/**
 * Tải ảnh cho pipeline server (Vision catalog, v.v.): UA giống Chrome + bypass Alibaba/alicdn.
 * Trả null thay vì throw khi lỗi / không phải ảnh.
 */
export async function fetchRemoteImageForCatalog(
  url: string,
  opts?: { timeoutMs?: number }
): Promise<{ buf: Buffer; contentType: string } | null> {
  const timeoutMs = opts?.timeoutMs ?? 25_000
  const fetchUrl = rewriteAllMessagingCdnUrls(normalizeAlicdnImageUrl(url.trim()))
  if (!fetchUrl || !/^https?:\/\//i.test(fetchUrl)) return null
  try {
    if (is1688Url(fetchUrl)) {
      const buf = await fetchImageWith1688Bypass(fetchUrl)
      const contentType = sniffImageContentType(buf) || (isImageBuffer(buf) ? 'image/jpeg' : '')
      if (!contentType.startsWith('image/')) return null
      if (buf.length < CATALOG_MIN_BYTES || buf.length > CATALOG_MAX_BYTES) return null
      return { buf, contentType }
    }

    const res = await safeOutboundFetch(fetchUrl, {
      signal: AbortSignal.timeout(timeoutMs),
      timeoutMs,
      headers: browserLikeImageFetchHeaders,
    })
    if (!res.ok) return null
    const ctHeader = res.headers.get('content-type')?.split(';')[0]?.trim() || ''
    const buf = await readSafeOutboundBuffer(res, CATALOG_MAX_BYTES)
    const contentType = ctHeader.startsWith('image/')
      ? ctHeader
      : sniffImageContentType(buf) || (isImageBuffer(buf) ? 'image/jpeg' : '')
    if (!contentType.startsWith('image/')) return null
    if (buf.length < CATALOG_MIN_BYTES || buf.length > CATALOG_MAX_BYTES) return null
    return { buf, contentType }
  } catch {
    return null
  }
}
