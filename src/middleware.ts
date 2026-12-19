import { NextRequest, NextResponse } from 'next/server'
import {
  APP_LOGIN_NEXT_HEADER,
  APP_LOGIN_NEXT_HEADER_LEGACY,
  PARTNER_CUSTOM_DOMAIN_HEADER,
  PARTNER_SITE_SLUG_HEADER,
  PARTNER_VISUAL_DEVICE_HEADER,
  partnerSiteSlugFromPathname,
} from '@/lib/auth/app-request-headers'
import { getJwtUserFromRequest } from '@/lib/auth/email-jwt-middleware'
import { embeddableCookieFlags } from '@/lib/http/cross-site-cookie'
import { EMAIL_SESSION_COOKIE, EMAIL_SESSION_COOKIE_LEGACY } from '@/lib/auth/email-auth-config'
import {
  DEFAULT_WEB_LOCALE,
  LOCALE_COOKIE_NAME,
  LOCALE_COOKIE_NAME_LEGACY,
  normalizeWebLocale,
} from '@/lib/i18n/config'
import { isPlatformAppHostname } from '@/lib/messaging/partner-custom-domain-platform-host'
import {
  mapPartnerCustomDomainPathToInternal,
  mapPartnerInternalPathToPublic,
  SHOP_CUSTOM_DOMAIN_HOST_FILES,
} from '@/lib/messaging/partner-custom-domain-site-path'
import { getInternalBaseUrl } from '@/lib/internal-url'
import {
  abuseClientIp,
  abuseRateLimitMessage,
  takeAbuseSlot,
} from '@/lib/api/abuse-rate-limit'
import {
  PARTNER_CUSTOM_DOMAIN_SLUG_COOKIE,
  PARTNER_CUSTOM_DOMAIN_SLUG_MAX_AGE_SEC,
  readSignedPartnerCustomDomainSlug,
  signPartnerCustomDomainSlugCookie,
  trustedPartnerSiteSlugFromEdgeHeaders,
} from '@/lib/messaging/partner-custom-domain-slug-cookie'

function localeCookieOpts(request: NextRequest) {
  return {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax' as const,
    secure: request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https',
  }
}

function localeFromRequestCookies(request: NextRequest) {
  return (
    normalizeWebLocale(request.cookies.get(LOCALE_COOKIE_NAME)?.value)
    ?? normalizeWebLocale(request.cookies.get(LOCALE_COOKIE_NAME_LEGACY)?.value)
  )
}

/** `?ui_locale=` thắng cookie. Chuyển về `vi` phải ghi đè cookie ngôn ngữ trước đó. */
function localeForResponse(request: NextRequest) {
  return (
    normalizeWebLocale(request.nextUrl.searchParams.get('ui_locale'))
    || localeFromRequestCookies(request)
    || DEFAULT_WEB_LOCALE
  )
}

function mirrorLocaleCookies(response: NextResponse, request: NextRequest, locale: string) {
  const opts = localeCookieOpts(request)
  response.cookies.set(LOCALE_COOKIE_NAME, locale, opts)
  response.cookies.set(LOCALE_COOKIE_NAME_LEGACY, locale, opts)
}

function resolveEmailSessionMaxAgeSec(): number {
  const raw = process.env.EMAIL_SESSION_MAX_AGE_DAYS?.trim()
  const days = raw ? parseInt(raw, 10) : 3650
  const d = Number.isFinite(days) ? Math.min(3650, Math.max(30, days)) : 3650
  return 60 * 60 * 24 * d
}

function refreshEmailSessionCookies(response: NextResponse, request: NextRequest) {
  const token =
    request.cookies.get(EMAIL_SESSION_COOKIE)?.value
    ?? request.cookies.get(EMAIL_SESSION_COOKIE_LEGACY)?.value
  if (!token) return
  const isProd = process.env.NODE_ENV === 'production'
  const maxAge = resolveEmailSessionMaxAgeSec()
  const opts = {
    path: '/',
    httpOnly: true,
    maxAge,
    ...embeddableCookieFlags(isProd),
  }
  response.cookies.set(EMAIL_SESSION_COOKIE, token, opts)
  response.cookies.set(EMAIL_SESSION_COOKIE_LEGACY, token, opts)
}

function parseVisualDeviceToken(raw: string): string {
  const value = raw.trim().toLowerCase()
  return value === 'mobile' || value === 'tablet' || value === 'laptop' || value === 'desktop'
    ? value
    : ''
}

/** Query `?pw-device=` thắng. Cookie live không gắn header — phone/tablet UA phải thắng cookie cũ. */
function applyVisualDeviceHeader(headers: Headers, request: NextRequest) {
  const fromQuery = parseVisualDeviceToken(request.nextUrl.searchParams.get('pw-device') || '')
  if (fromQuery) {
    headers.set(PARTNER_VISUAL_DEVICE_HEADER, fromQuery)
    return
  }
  headers.delete(PARTNER_VISUAL_DEVICE_HEADER)
}

function applyPartnerSiteSlugHeader(headers: Headers, pathname: string, siteSlug?: string) {
  const slug = (siteSlug || partnerSiteSlugFromPathname(pathname)).trim()
  if (slug) headers.set(PARTNER_SITE_SLUG_HEADER, slug)
  else headers.delete(PARTNER_SITE_SLUG_HEADER)
}

function partnerCustomDomainRewrite(
  request: NextRequest,
  rewriteUrl: URL,
  host: string,
  internalPath: string,
  siteSlug?: string
): NextResponse {
  const requestHeaders = new Headers(request.headers)
  applyVisualDeviceHeader(requestHeaders, request)
  requestHeaders.set(PARTNER_CUSTOM_DOMAIN_HEADER, host)
  requestHeaders.set(APP_LOGIN_NEXT_HEADER, internalPath)
  requestHeaders.set(APP_LOGIN_NEXT_HEADER_LEGACY, internalPath)
  applyPartnerSiteSlugHeader(requestHeaders, internalPath, siteSlug)
  const rewriteResponse = NextResponse.rewrite(rewriteUrl, {
    request: { headers: requestHeaders },
  })
  rewriteResponse.headers.set(PARTNER_CUSTOM_DOMAIN_HEADER, host)
  applyCommonResponseHeaders(rewriteResponse, request, host)
  mirrorLocaleCookies(rewriteResponse, request, localeForResponse(request))
  return rewriteResponse
}

async function attachCustomDomainSlugCookie(
  response: NextResponse,
  host: string,
  siteSlug: string
) {
  const value = await signPartnerCustomDomainSlugCookie(host, siteSlug)
  if (!value) return
  response.cookies.set(PARTNER_CUSTOM_DOMAIN_SLUG_COOKIE, value, {
    path: '/',
    maxAge: PARTNER_CUSTOM_DOMAIN_SLUG_MAX_AGE_SEC,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
  })
}

function applyCommonResponseHeaders(response: NextResponse, request: NextRequest, host?: string) {
  const hostname =
    host ||
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim().split(':')[0]?.toLowerCase() ||
    ''
  const path = request.nextUrl.pathname
  const shopDocument =
    path.startsWith('/site/') || Boolean(hostname && !isPlatformAppHostname(hostname))
  response.headers.set(
    'Cache-Control',
    shopDocument
      ? 'private, no-store'
      : 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0'
  )
  const existingVary = response.headers.get('Vary') || ''
  const varyTokens = new Set(
    existingVary
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  )
  ;['RSC', 'Next-Router-State-Tree', 'Next-Router-Prefetch', 'Accept-Encoding'].forEach((token) =>
    varyTokens.add(token)
  )
  response.headers.set('Vary', Array.from(varyTokens).join(', '))
  response.headers.delete('x-powered-by')
  const https =
    request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'https'
  if (https) {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
  // Do not send Accept-CH / Critical-CH. Chrome may restart the navigation to attach
  // viewport hints — that looks like a random F5 on deposit, Sửa nhanh, and every open tab.
  // Live machine selection uses UA + `pw-live-device` cookie written without reload.

  // Shop consultation surfaces are operational chat UIs, not public SEO pages.
  if (request.nextUrl.pathname.startsWith('/messaging/p/')) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive')
  }
}

/** `/robots.txt` stays on the host file, but still needs the shop host for Host/Sitemap. */
function nextOnCustomDomain(request: NextRequest, host: string, siteSlug: string): NextResponse {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set(PARTNER_CUSTOM_DOMAIN_HEADER, host)
  applyPartnerSiteSlugHeader(requestHeaders, request.nextUrl.pathname, siteSlug)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
  applyCommonResponseHeaders(response, request, host)
  mirrorLocaleCookies(response, request, localeForResponse(request))
  return response
}

function rewritePublishedCustomDomain(
  request: NextRequest,
  host: string,
  siteSlug: string
): NextResponse | null {
  const path = request.nextUrl.pathname
  const publicPath = mapPartnerInternalPathToPublic(siteSlug, path) ?? path
  if (publicPath !== path) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = publicPath
    return NextResponse.redirect(redirectUrl, 308)
  }
  const internalPath = mapPartnerCustomDomainPathToInternal(siteSlug, path)
  if (!internalPath) {
    if (SHOP_CUSTOM_DOMAIN_HOST_FILES.has(path)) return nextOnCustomDomain(request, host, siteSlug)
    return null
  }
  const rewriteUrl = request.nextUrl.clone()
  rewriteUrl.pathname = internalPath
  return partnerCustomDomainRewrite(request, rewriteUrl, host, internalPath, siteSlug)
}

type ResolvedCustomDomainHost = {
  found?: boolean
  rewriteRootPath?: string
  siteSlug?: string | null
  useForSite?: boolean
  sitePublished?: boolean
  canonicalHostname?: string | null
}

/**
 * `fetch(..., { next: { revalidate } })` không cache trong middleware: mỗi request không có
 * cookie slug (bot, khách mới, link chia sẻ) là một vòng HTTP về chính server. Cache theo host
 * trong bộ nhớ middleware 60s và cắt request treo để middleware không chặn cả trang shop.
 */
const RESOLVE_HOST_TTL_MS = 60_000
const RESOLVE_HOST_TIMEOUT_MS = 5_000
const RESOLVE_HOST_CACHE_MAX = 1000
const resolveHostCache = new Map<string, { at: number; data: ResolvedCustomDomainHost }>()

async function resolveCustomDomainHost(
  request: NextRequest,
  host: string,
  hostHeader: string
): Promise<ResolvedCustomDomainHost | null> {
  const now = Date.now()
  const cached = resolveHostCache.get(host)
  if (cached && now - cached.at < RESOLVE_HOST_TTL_MS) return cached.data

  const resolveUrl = new URL('/api/messaging/resolve-host', `${getInternalBaseUrl()}/`)
  resolveUrl.searchParams.set('host', host)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), RESOLVE_HOST_TIMEOUT_MS)
  try {
    const res = await fetch(resolveUrl.toString(), {
      headers: {
        'x-forwarded-host': hostHeader,
        host: hostHeader,
        'x-forwarded-proto': request.headers.get('x-forwarded-proto') ?? 'https',
      },
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) return null
    const data = (await res.json()) as ResolvedCustomDomainHost
    if (resolveHostCache.size >= RESOLVE_HOST_CACHE_MAX) {
      for (const [key, entry] of resolveHostCache) {
        if (now - entry.at >= RESOLVE_HOST_TTL_MS) resolveHostCache.delete(key)
      }
      if (resolveHostCache.size >= RESOLVE_HOST_CACHE_MAX) {
        const oldest = resolveHostCache.keys().next().value
        if (oldest !== undefined) resolveHostCache.delete(oldest)
      }
    }
    resolveHostCache.set(host, { at: now, data })
    return data
  } finally {
    clearTimeout(timer)
  }
}

/** Next 14 action id là SHA1 hex 40 ký tự. "x", "0", "action" là request rác. */
const SERVER_ACTION_ID = /^[a-f0-9]{40}$/i

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  if (path.startsWith('/api/')) {
    // POST hub-chat được đếm trong route handler (cùng process Node). Không đếm lần hai ở đây.
    const hubPost =
      request.method === 'POST'
      && (path === '/api/hub-chat' || path.startsWith('/api/hub-chat/'))
    const slot = hubPost
      ? { ok: true as const }
      : takeAbuseSlot({
          ip: abuseClientIp(request.headers),
          path,
          method: request.method,
        })
    if (!slot.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: 'rate_limited',
          detail: abuseRateLimitMessage(localeForResponse(request)),
          retry_after_seconds: slot.retryAfterSec,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(slot.retryAfterSec),
            'Cache-Control': 'no-store',
          },
        }
      )
    }
    // Strip client-spoofed internal custom-domain headers on /api/* requests.
    const apiHeaders = new Headers(request.headers)
    apiHeaders.delete(PARTNER_CUSTOM_DOMAIN_HEADER)
    apiHeaders.delete(PARTNER_SITE_SLUG_HEADER)
    return NextResponse.next({ request: { headers: apiHeaders } })
  }

  const nextAction = request.headers.get('next-action')
  if (nextAction !== null && !SERVER_ACTION_ID.test(nextAction)) {
    return new NextResponse(null, { status: 404 })
  }

  const hostHeader =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.split(',')[0]?.trim() ||
    ''
  const host = hostHeader.split(':')[0]?.toLowerCase() ?? ''

  if (host && !isPlatformAppHostname(host)) {
    try {
      const headerSlug = trustedPartnerSiteSlugFromEdgeHeaders({
        getHeader: (name) => request.headers.get(name),
        host,
      })
      const cookieSlug = headerSlug
        ? ''
        : await readSignedPartnerCustomDomainSlug(
            host,
            request.cookies.get(PARTNER_CUSTOM_DOMAIN_SLUG_COOKIE)?.value
          )
      const fastSlug = headerSlug || cookieSlug
      if (fastSlug) {
        const fast = rewritePublishedCustomDomain(request, host, fastSlug)
        if (fast) {
          await attachCustomDomainSlugCookie(fast, host, fastSlug)
          return fast
        }
      }

      const data = await resolveCustomDomainHost(request, host, hostHeader)
      if (data) {
        if (data.found) {
          const path = request.nextUrl.pathname
          const siteSlug = data.siteSlug?.trim() || ''
          const sitePublished = data.useForSite !== false && data.sitePublished && siteSlug
          const canonicalHost = data.canonicalHostname?.trim().toLowerCase() || ''
          const publicPath =
            sitePublished ? mapPartnerInternalPathToPublic(siteSlug, path) ?? path : path

          if (canonicalHost && canonicalHost !== host && !path.startsWith('/.well-known/')) {
            const dest = new URL(`https://${canonicalHost}${publicPath}`)
            dest.search = request.nextUrl.search
            return NextResponse.redirect(dest, 301)
          }

          if (sitePublished) {
            const published = rewritePublishedCustomDomain(request, host, siteSlug)
            if (published) {
              await attachCustomDomainSlugCookie(published, host, siteSlug)
              return published
            }
          } else if ((path === '/' || path === '') && data.rewriteRootPath) {
            const rewriteUrl = request.nextUrl.clone()
            rewriteUrl.pathname = data.rewriteRootPath
            const rewrite = partnerCustomDomainRewrite(
              request,
              rewriteUrl,
              host,
              data.rewriteRootPath,
              siteSlug
            )
            if (siteSlug) await attachCustomDomainSlugCookie(rewrite, host, siteSlug)
            return rewrite
          }
        }
      }
    } catch {
      /* fall through to normal routing */
    }
  }

  const pathForLogin = request.nextUrl.pathname + (request.nextUrl.search || '')
  const forwarded = new Headers(request.headers)
  // Always strip client-supplied custom-domain header on non-custom-domain requests.
  forwarded.delete(PARTNER_CUSTOM_DOMAIN_HEADER)
  applyVisualDeviceHeader(forwarded, request)
  forwarded.set(APP_LOGIN_NEXT_HEADER, pathForLogin)
  forwarded.set(APP_LOGIN_NEXT_HEADER_LEGACY, pathForLogin)
  applyPartnerSiteSlugHeader(forwarded, request.nextUrl.pathname)
  const requestWithLoginNext = new NextRequest(request.url, { headers: forwarded })

  const jwtEarly = await getJwtUserFromRequest(requestWithLoginNext)
  if (jwtEarly) {
    const response = NextResponse.next({
      request: { headers: forwarded },
    })
    mirrorLocaleCookies(response, request, localeForResponse(request))
    refreshEmailSessionCookies(response, request)
    applyCommonResponseHeaders(response, request, host)
    return response
  }

  const response = NextResponse.next({
    request: { headers: forwarded },
  })
  mirrorLocaleCookies(response, request, localeForResponse(request))
  applyCommonResponseHeaders(response, request, host)

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|pw-shop-runtime/|(?!favicon|apple-touch-icon|icons/|pwa-icon/|meta/).*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
