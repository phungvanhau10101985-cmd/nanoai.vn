/**
 * URL gốc công khai (https://domain) — dùng trong email magic link; không có dấu / cuối.
 *
 * Thứ tự:
 * 1. APP_URL — ghi rõ trên server production (khuyến nghị).
 * 2. Origin từ request (Host / X-Forwarded-*) — khi user mở site qua domain thật nhưng .env vẫn localhost.
 * 3. NEXT_PUBLIC_APP_URL / NEXT_PUBLIC_BASE_URL
 * 4. http://localhost:3000
 */

function stripBase(s: string): string {
  return s.trim().replace(/\/$/, '')
}

/**
 * Origin công khai từ request (ưu tiên header reverse proxy).
 */
const SAFE_HOST_HEADER_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*|\[[0-9a-f:]+\])(?::\d{1,5})?$/i

function sanitizeHostHeader(raw: string | null | undefined): string {
  const first = String(raw ?? '').split(',')[0]?.trim() || ''
  if (!first || first.length > 255) return ''
  return SAFE_HOST_HEADER_RE.test(first) ? first : ''
}

function isLocalHostLike(host: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host.trim())
}

function configuredPublicAppOrigin(): string | null {
  for (const c of [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL, process.env.NEXT_PUBLIC_BASE_URL]) {
    const t = c?.trim()
    if (!t) continue
    try {
      const u = new URL(t)
      if ((u.protocol === 'https:' || u.protocol === 'http:') && u.host) {
        return stripBase(`${u.protocol}//${u.host}`)
      }
    } catch {
      /* ignore */
    }
  }
  return null
}

function isTrustedPlatformOriginHost(host: string): boolean {
  const bare = host.split(':')[0]?.toLowerCase() || ''
  if (!bare) return false
  if (isLocalHostLike(host)) return true
  for (const c of [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL, process.env.NEXT_PUBLIC_BASE_URL]) {
    const t = c?.trim()
    if (!t) continue
    try {
      const h = new URL(t).hostname.toLowerCase()
      if (bare === h || bare === `www.${h}` || `www.${bare}` === h) return true
    } catch {
      /* ignore */
    }
  }
  return false
}

export function getOriginFromRequest(req: Request): string | null {
  const host =
    sanitizeHostHeader(req.headers.get('x-forwarded-host')) ||
    sanitizeHostHeader(req.headers.get('host'))

  if (host) {
    const protoRaw =
      req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase() ||
      (req.headers.get('x-forwarded-ssl') === 'on' ? 'https' : '') ||
      ''
    let proto = protoRaw === 'http' || protoRaw === 'https' ? protoRaw : ''
    if (!proto) {
      proto = isLocalHostLike(host) ? 'http' : 'https'
    }
    return stripBase(`${proto}://${host}`)
  }

  try {
    const u = new URL(req.url)
    if (u.host && (u.protocol === 'http:' || u.protocol === 'https:')) {
      return stripBase(`${u.protocol}//${u.host}`)
    }
  } catch {
    /* ignore */
  }
  return null
}

export function getPublicAppUrlForServer(req?: Request): string {
  const appUrl = process.env.APP_URL?.trim()
  if (appUrl) return stripBase(appUrl)

  const configured = configuredPublicAppOrigin()
  if (process.env.NODE_ENV === 'production' && configured) {
    return configured
  }

  if (req) {
    const fromReq = getOriginFromRequest(req)
    if (fromReq) return fromReq
  }

  if (configured) return configured
  return 'http://localhost:3000'
}

/** OAuth callback / redirect sau login — dev dùng Host request; production chặn Host giả không thuộc platform. */
export function getAuthFlowOrigin(req: Request): string {
  const host = requestHost(req)
  if (process.env.NODE_ENV === 'production') {
    const configured = configuredPublicAppOrigin()
    if (configured && (!host || !isTrustedPlatformOriginHost(host))) {
      return configured
    }
  }
  const fromReq = getOriginFromRequest(req)
  if (fromReq) return fromReq
  return getPublicAppUrlForServer(req)
}

function requestHost(req: Request): string {
  return (
    sanitizeHostHeader(req.headers.get('x-forwarded-host')) ||
    sanitizeHostHeader(req.headers.get('host'))
  )
}

/** APP_URL / NEXT_PUBLIC_* khi đó là tên miền thật, không phải localhost nội bộ. */
function publicAppOriginFromEnv(): string | null {
  for (const c of [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL, process.env.NEXT_PUBLIC_BASE_URL]) {
    const t = c?.trim()
    if (!t) continue
    try {
      const u = new URL(t)
      if (!isLocalHostLike(u.host)) return stripBase(t)
    } catch {
      /* ignore */
    }
  }
  return null
}

/**
 * Origin tuyệt đối cho Facebook `redirect_uri`.
 * Nginx gọi Node qua localhost — không được trả `https://localhost:3000` cho trình duyệt.
 * Host nội bộ thì dùng APP_URL công khai. Dev thuần (APP_URL cũng là localhost) giữ http.
 */
export function getOAuthBrowserOrigin(req: Request): string {
  const host = requestHost(req)
  if (host && !isLocalHostLike(host)) return getAuthFlowOrigin(req)
  const pub = publicAppOriginFromEnv()
  if (pub) return pub
  if (host && isLocalHostLike(host)) return `http://${host}`
  return getAuthFlowOrigin(req)
}

/**
 * Quay lại trang cài đặt: Location tương đối.
 * Trình duyệt ở lại đúng host đang mở (nanoai.vn hoặc localhost), không bị đẩy sang máy nội bộ.
 */
export function oauthBrowserLocation(_req: Request, pathWithQuery: string): string {
  return pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`
}

/**
 * Public origin in App Router RSC / route handlers from `headers()` (`next/headers`).
 * Keeps server HTML aligned with the client for absolute URLs built during SSR.
 */
export function getPublicOriginFromAppRouterHeaders(h: Headers): string {
  const synthetic = new Request('https://placeholder.invalid', { headers: h })
  const fromReq = getOriginFromRequest(synthetic)
  if (fromReq) return fromReq
  return getPublicAppUrlForServer()
}
