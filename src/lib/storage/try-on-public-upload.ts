import {
  bunnyStorageHostCandidates,
  bunnyStorageHostForRegion,
  bunnyStorageObjectUrl,
  normalizeBunnyStorageHost,
  platformBunnyStorageRegionCode,
} from '@/lib/storage/bunny-storage-endpoint'

/** Path segment trong URL public kiểu legacy (`/storage/v1/object/public/.../`) — không gắn nhà cung cấp cụ thể. */
const LEGACY_TRY_ON_PUBLIC_PATH_MARKER = '/storage/v1/object/public/try-on-images/'

function decodeTryOnPathSegments(encodedPath: string): string | null {
  if (!encodedPath) return null
  const parts = encodedPath.split('/').map((s) => {
    try {
      return decodeURIComponent(s)
    } catch {
      return s
    }
  })
  return parts.join('/') || null
}

/**
 * Lấy đường dẫn object trong bucket try-on-images từ URL public (legacy `/storage/v1/...` hoặc Bunny b-cdn / BUNNY_STORAGE_PUBLIC_BASE_URL).
 */
export function tryOnPublicUrlToStoragePath(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null
  const t = url.trim()
  if (!t.startsWith('http')) return null

  const markerIdx = t.indexOf(LEGACY_TRY_ON_PUBLIC_PATH_MARKER)
  if (markerIdx >= 0) {
    const rest = t.slice(markerIdx + LEGACY_TRY_ON_PUBLIC_PATH_MARKER.length).split('?')[0]
    return decodeTryOnPathSegments(rest)
  }

  const bunnyBase = process.env.BUNNY_STORAGE_PUBLIC_BASE_URL?.trim().replace(/\/$/, '')
  if (bunnyBase && t.startsWith(bunnyBase)) {
    const raw = t.slice(bunnyBase.length).replace(/^\//, '').split('?')[0]
    return decodeTryOnPathSegments(raw)
  }

  try {
    const u = new URL(t)
    if (u.hostname.endsWith('.b-cdn.net')) {
      const raw = u.pathname.replace(/^\//, '').split('?')[0]
      return decodeTryOnPathSegments(raw)
    }
  } catch {
    /* ignore */
  }
  return null
}

export type BunnyStorageAuth = {
  zone: string
  accessKey: string
  publicBase: string
  /** Hostname API Storage, không scheme. Ổ shop SG → sg.storage.bunnycdn.com. */
  storageHost?: string
}

/** Zone đã dò đúng vùng sau 401 — giữ trong process để PUT/DELETE sau không thử lại. */
const resolvedHostByZone = new Map<string, string>()

export function platformBunnyStorageAuth(): BunnyStorageAuth | null {
  if (!bunnyStorageConfigured()) return null
  return {
    zone: process.env.BUNNY_STORAGE_ZONE!.trim(),
    accessKey: process.env.BUNNY_STORAGE_API_KEY!.trim(),
    publicBase: process.env.BUNNY_STORAGE_PUBLIC_BASE_URL!.trim().replace(/\/$/, ''),
    storageHost: bunnyStorageHostForRegion(platformBunnyStorageRegionCode()),
  }
}

function requireTryOnBunnyStorage(): BunnyStorageAuth {
  const auth = platformBunnyStorageAuth()
  if (!auth) {
    throw new Error(
      'Thiếu Bunny Storage (BUNNY_STORAGE_ZONE, BUNNY_STORAGE_API_KEY, BUNNY_STORAGE_PUBLIC_BASE_URL).'
    )
  }
  return auth
}

/**
 * DELETE một object Bunny. 200/204/404 = thành công (giống 188 `delete_file_from_zone`).
 * HTTP khác hoặc lỗi mạng → `false` / throw để hàng đợi retry.
 */
export async function deleteBunnyStorageObject(path: string, auth?: BunnyStorageAuth): Promise<boolean> {
  const creds = auth ?? requireTryOnBunnyStorage()
  const trimmed = path.trim()
  if (!trimmed || trimmed.includes('..')) return false
  const remotePath = buildTryOnEncodedPath(trimmed)
  if (!remotePath) return false
  const res = await bunnyStorageRequest(creds, 'DELETE', remotePath)
  if (res.status === 200 || res.status === 204 || res.status === 404) return true
  console.warn('[deleteBunnyStorageObject] Bunny DELETE', trimmed, res.status, res.hint.slice(0, 300))
  return false
}

/** Xóa object trên Bunny (DELETE Storage API). Lỗi từng path chỉ cảnh báo — try-on / logo. */
export async function removeTryOnStorageObjects(paths: string[]): Promise<void> {
  requireTryOnBunnyStorage()
  const uniq = [...new Set(paths.map((p) => p.trim()).filter(Boolean))]
  if (uniq.length === 0) return

  for (const path of uniq) {
    try {
      await deleteBunnyStorageObject(path)
    } catch (e) {
      console.warn('[removeTryOnStorageObjects] Bunny DELETE error', path, e)
    }
  }
}

/** Xóa file storage ứng với các URL public (trùng path chỉ xóa một lần). */
export async function removeTryOnStorageFromPublicUrls(urls: Array<string | null | undefined>): Promise<void> {
  const paths = [...new Set(urls.map(tryOnPublicUrlToStoragePath).filter((p): p is string => Boolean(p)))]
  await removeTryOnStorageObjects(paths)
}

/** Đường dẫn object trên Bunny / URL public (từng segment encode, chặn path traversal). */
export function buildTryOnEncodedPath(path: string): string {
  const raw = String(path ?? '').trim()
  if (!raw || raw.includes('\\') || /[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error('Invalid storage path')
  }
  const segments = raw.split('/').filter(Boolean)
  if (segments.length === 0) {
    throw new Error('Invalid storage path')
  }
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || seg.includes('..')) {
      throw new Error('Invalid storage path')
    }
  }
  return segments.map((s) => encodeURIComponent(s)).join('/')
}

const BLOCKED_STORAGE_MIME_TYPES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'text/javascript',
  'application/javascript',
  'application/x-javascript',
  'application/ecmascript',
  'text/ecmascript',
  'text/xml',
  'application/xml',
])

function sniffSafeRasterMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png'
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) return 'image/gif'
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp'
  }
  return null
}

function sanitizeStorageUploadContentType(rawType: string, buffer: Buffer): string {
  const normalized = String(rawType || '').split(';')[0]?.trim().toLowerCase() || ''
  if (BLOCKED_STORAGE_MIME_TYPES.has(normalized)) {
    throw new Error(`Disallowed upload content type: ${normalized}`)
  }
  if (normalized.startsWith('image/')) {
    const sniffed = sniffSafeRasterMime(buffer)
    if (sniffed) return sniffed
    if (normalized === 'image/x-icon' || normalized === 'image/vnd.microsoft.icon' || normalized === 'image/avif') {
      return normalized
    }
    return 'application/octet-stream'
  }
  if (!normalized || /[\r\n]/.test(normalized)) {
    return sniffSafeRasterMime(buffer) ?? 'application/octet-stream'
  }
  return normalized
}

export function bunnyStorageConfigured(): boolean {
  return Boolean(
    process.env.BUNNY_STORAGE_ZONE?.trim() &&
      process.env.BUNNY_STORAGE_API_KEY?.trim() &&
      process.env.BUNNY_STORAGE_PUBLIC_BASE_URL?.trim()
  )
}

/** URL public legacy cho bucket try-on-images (path `/storage/v1/object/public/try-on-images/`). */
export function isLegacyPublicTryOnUrl(url: string | null | undefined): boolean {
  const t = url?.trim()
  if (!t || !t.startsWith('http')) return false
  return t.includes(LEGACY_TRY_ON_PUBLIC_PATH_MARKER)
}

/**
 * Upload buffer lên Bunny Storage. Dùng script migrate/backfill.
 * Cần `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_API_KEY`, `BUNNY_STORAGE_PUBLIC_BASE_URL`.
 */
export async function uploadTryOnToBunnyOnly(
  path: string,
  buffer: Buffer,
  contentType: string
): Promise<{ publicUrl: string }> {
  if (!bunnyStorageConfigured()) {
    throw new Error('Thiếu BUNNY_STORAGE_ZONE / BUNNY_STORAGE_API_KEY / BUNNY_STORAGE_PUBLIC_BASE_URL')
  }
  return uploadToBunny(path, buffer, contentType)
}

async function bodyToBuffer(body: File | Blob | Buffer): Promise<Buffer> {
  if (Buffer.isBuffer(body)) return body
  return Buffer.from(await body.arrayBuffer())
}

function preferredStorageHost(auth: BunnyStorageAuth): string {
  return resolvedHostByZone.get(auth.zone) || normalizeBunnyStorageHost(auth.storageHost)
}

type BunnyStorageResult = { status: number; hint: string; ok: boolean; bytes?: Buffer }

/** File nhỏ (probe) giữ 60s. Ảnh kết quả GPT/Gemini thường >1MB và upload CDN vượt 60s thì AbortSignal cắt cả request. */
export function bunnyStoragePutTimeoutMs(byteLength: number): number {
  if (byteLength < 256 * 1024) return 60_000
  const megabytes = Math.ceil(byteLength / (1024 * 1024))
  return Math.min(180_000, 120_000 + Math.max(0, megabytes - 1) * 10_000)
}

function isBunnyStorageTimeout(error: unknown): boolean {
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  return name === 'TimeoutError' || /aborted due to timeout/i.test(message)
}

async function bunnyStorageRequest(
  auth: BunnyStorageAuth,
  method: 'PUT' | 'DELETE' | 'HEAD' | 'GET',
  remotePath: string,
  body?: Uint8Array,
  contentType?: string,
  options?: { range?: string; discardBody?: boolean }
): Promise<BunnyStorageResult> {
  const accessKey = auth.accessKey.trim()
  const requestTimeoutMs = method === 'PUT' ? bunnyStoragePutTimeoutMs(body?.byteLength ?? 0) : 60_000
  const send = async (host: string): Promise<BunnyStorageResult> => {
    let res: Response
    try {
      res = await fetch(bunnyStorageObjectUrl(host, auth.zone, remotePath), {
        method,
        headers: {
          AccessKey: accessKey,
          ...(contentType ? { 'Content-Type': contentType } : {}),
          ...(options?.range ? { Range: options.range } : {}),
        },
        body: method === 'PUT' && body ? Buffer.from(body) : undefined,
        signal: AbortSignal.timeout(requestTimeoutMs),
      })
    } catch (error) {
      if (method === 'PUT' && isBunnyStorageTimeout(error)) {
        console.warn('[bunny-storage] PUT timeout', { bytes: body?.byteLength ?? 0, timeoutMs: requestTimeoutMs })
        throw new Error('Lưu ảnh lên CDN quá thời gian. Thử lại sau ít phút.')
      }
      throw error
    }
    if (method === 'GET' && (res.ok || res.status === 206)) {
      if (options?.discardBody) {
        await res.body?.cancel().catch(() => undefined)
        return { status: res.status, hint: '', ok: true }
      }
      const bytes = Buffer.from(await res.arrayBuffer())
      return { status: res.status, hint: '', ok: true, bytes }
    }
    const hint = res.ok || res.status === 404 ? '' : (await res.text().catch(() => '')).slice(0, 300)
    return { status: res.status, hint, ok: res.ok }
  }

  const firstHost = preferredStorageHost(auth)
  const first = await send(firstHost)
  if (first.status !== 401) {
    if (first.ok) resolvedHostByZone.set(auth.zone, firstHost)
    return first
  }

  const found = await probeBunnyStorageHost(auth, accessKey, firstHost)
  if (!found) return first
  resolvedHostByZone.set(auth.zone, found)
  return send(found)
}

/** 401 trên host đầu: thử vùng khác bằng file vài byte, rồi mới PUT ảnh thật. */
async function probeBunnyStorageHost(auth: BunnyStorageAuth, accessKey: string, skipHost: string): Promise<string | null> {
  const probePath = `_bunny-region-probe/${Date.now()}.bin`
  const probeBody = new Uint8Array([0xff, 0xd8, 0xff])
  for (const host of bunnyStorageHostCandidates(skipHost)) {
    if (host === skipHost) continue
    const url = bunnyStorageObjectUrl(host, auth.zone, probePath)
    const res = await fetch(url, {
      method: 'PUT',
      headers: { AccessKey: accessKey, 'Content-Type': 'application/octet-stream' },
      body: probeBody,
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null)
    if (!res) continue
    if (res.status === 401) {
      await res.text().catch(() => '')
      continue
    }
    await res.text().catch(() => '')
    if (!res.ok) continue
    await fetch(url, {
      method: 'DELETE',
      headers: { AccessKey: accessKey },
      signal: AbortSignal.timeout(20_000),
    }).catch(() => undefined)
    return host
  }
  return null
}

async function uploadToBunny(
  path: string,
  buffer: Buffer,
  contentType: string,
  auth?: BunnyStorageAuth
): Promise<{ publicUrl: string }> {
  const creds = auth ?? requireTryOnBunnyStorage()
  const publicBase = creds.publicBase.replace(/\/$/, '')
  const remotePath = buildTryOnEncodedPath(path)
  const safeContentType = sanitizeStorageUploadContentType(contentType, buffer)
  const res = await bunnyStorageRequest(
    creds,
    'PUT',
    remotePath,
    new Uint8Array(buffer),
    safeContentType
  )
  if (!res.ok) {
    throw new Error(`Bunny Storage upload failed (${res.status}): ${res.hint.slice(0, 240)}`)
  }
  const publicUrl = `${publicBase}/${remotePath}`
  return { publicUrl }
}

/** URL public CDN (Bunny) cho object try-on. */
export function getTryOnPublicUrlFromPath(path: string): string {
  requireTryOnBunnyStorage()
  const publicBase = process.env.BUNNY_STORAGE_PUBLIC_BASE_URL!.trim().replace(/\/$/, '')
  return `${publicBase}/${buildTryOnEncodedPath(path)}`
}

export async function downloadTryOnObject(path: string): Promise<Buffer | null> {
  requireTryOnBunnyStorage()
  const url = getTryOnPublicUrlFromPath(path)
  const res = await fetch(url)
  if (!res.ok) return null
  return Buffer.from(await res.arrayBuffer())
}

export async function tryOnObjectExistsByPath(path: string): Promise<boolean> {
  requireTryOnBunnyStorage()
  const url = getTryOnPublicUrlFromPath(path)
  const res = await fetch(url, { method: 'HEAD' })
  return res.ok
}


type UploadOptions = { contentType?: string; upsert?: boolean }

/**
 * Upload file công khai lên Bunny Storage (prefix path như bucket try-on-images cũ).
 */
export async function uploadTryOnImagePublic(
  path: string,
  body: File | Blob | Buffer,
  options?: UploadOptions
): Promise<{ publicUrl: string }> {
  requireTryOnBunnyStorage()
  const contentType = options?.contentType || 'application/octet-stream'
  const buffer = await bodyToBuffer(body)
  return uploadToBunny(path, buffer, contentType)
}

/**
 * File có trên Storage API (AccessKey), không đi qua pull zone `*.b-cdn.net`.
 * Log VPS 30/9: POST `/image` 200 rồi POST gửi tin 500 body «Image not found.».
 * Bunny trả HEAD 401 trên đúng vùng ngay sau PUT 201 — HEAD không được tính là thiếu file.
 * GET `Range: bytes=0-31` trả 206 khi object có thật.
 */
export async function bunnyStorageObjectExists(path: string, auth: BunnyStorageAuth): Promise<boolean> {
  const trimmed = path.trim()
  if (!trimmed || trimmed.includes('..')) return false
  const remotePath = buildTryOnEncodedPath(trimmed)
  if (!remotePath) return false
  const got = await bunnyStorageRequest(auth, 'GET', remotePath, undefined, undefined, {
    range: 'bytes=0-31',
    discardBody: true,
  })
  if (got.status === 200 || got.status === 206) return true
  if (got.status === 400 || got.status === 416) {
    const full = await bunnyStorageRequest(auth, 'GET', remotePath, undefined, undefined, { discardBody: true })
    if (full.status === 200 || full.status === 206) return true
    if (full.status !== 404) {
      console.warn('[bunny-storage] exists', { status: full.status })
    }
    return false
  }
  if (got.status !== 404) {
    console.warn('[bunny-storage] exists', { status: got.status })
  }
  return false
}

/** Tải object đã PUT — cùng AccessKey với upload, không đi qua hostname CDN bị chặn. */
export async function downloadBunnyStorageObject(
  path: string,
  auth: BunnyStorageAuth,
  maxBytes: number
): Promise<Buffer | null> {
  const trimmed = path.trim()
  if (!trimmed || trimmed.includes('..')) return null
  const remotePath = buildTryOnEncodedPath(trimmed)
  if (!remotePath) return null
  const got = await bunnyStorageRequest(auth, 'GET', remotePath)
  if (!got.ok || !got.bytes || got.bytes.length < 1 || got.bytes.length > maxBytes) return null
  return got.bytes
}

/** Upload vào một zone đã biết (ổ shop hoặc zone chung). */
export async function uploadBunnyStorageObject(
  path: string,
  body: File | Blob | Buffer,
  options: UploadOptions | undefined,
  auth: BunnyStorageAuth
): Promise<{ publicUrl: string }> {
  const contentType = options?.contentType || 'application/octet-stream'
  const buffer = await bodyToBuffer(body)
  return uploadToBunny(path, buffer, contentType, auth)
}
