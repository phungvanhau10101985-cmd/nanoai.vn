import {
  PASTE_IMAGE_MAX_BYTES,
  PasteImageError,
  fileNameForImage,
  normalizeImageMime,
  singleHttpUrl,
} from '@/lib/chat/paste-image'
import {
  OutboundResponseTooLargeError,
  OutboundUrlBlockedError,
  readSafeOutboundBuffer,
  safeOutboundFetch,
} from '@/lib/security/safe-outbound-url'

export async function fetchPastedImage(rawUrl: string): Promise<{ bytes: Uint8Array; mimeType: string; fileName: string }> {
  const printed = singleHttpUrl(rawUrl)
  if (!printed) throw new PasteImageError('blocked')

  let response: Response
  try {
    response = await safeOutboundFetch(printed, {
      signal: AbortSignal.timeout(12_000),
      timeoutMs: 12_000,
      headers: { Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.1' },
    })
  } catch (err) {
    if (err instanceof OutboundUrlBlockedError) throw new PasteImageError('blocked')
    throw new PasteImageError('failed')
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined)
    throw new PasteImageError('failed')
  }
  let buf: Buffer
  try {
    buf = await readSafeOutboundBuffer(response, PASTE_IMAGE_MAX_BYTES)
  } catch (err) {
    if (err instanceof OutboundResponseTooLargeError) throw new PasteImageError('too-large')
    throw new PasteImageError('failed')
  }
  const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  const mime = normalizeImageMime(response.headers.get('content-type') || '', bytes)
  if (!mime) throw new PasteImageError('not-image')
  return { bytes, mimeType: mime, fileName: fileNameForImage(printed, mime) }
}
