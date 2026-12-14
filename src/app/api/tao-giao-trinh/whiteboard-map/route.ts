import { NextResponse } from 'next/server'
import { getUserOrBypass } from '@/lib/auth'
import {
  getClientIpFromRequest,
  getRateLimitRetryAfterSec,
  isRateLimited,
} from '@/lib/api/simple-ip-rate-limit'
import {
  buildGoogleStaticMapUrl,
  isWhiteboardMapPresetId,
  normalizeGoogleMapsLanguage,
} from '@/app/tao-giao-trinh/lib/teacher-whiteboard/whiteboard-map'

export const dynamic = 'force-dynamic'

type GeocodeViewport = {
  north: number
  south: number
  east: number
  west: number
}

type GeocodeResultPayload = {
  lat: number
  lng: number
  formattedAddress: string
  viewport: GeocodeViewport | null
}

type CachedGeocodeEntry = {
  expiresAt: number
  payload: GeocodeResultPayload
}

const GEOCODE_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const GEOCODE_CACHE_MAX = 400
const geocodeCache = new Map<string, CachedGeocodeEntry>()

function readCachedGeocode(cacheKey: string): GeocodeResultPayload | null {
  const hit = geocodeCache.get(cacheKey)
  if (!hit) return null
  if (Date.now() >= hit.expiresAt) {
    geocodeCache.delete(cacheKey)
    return null
  }
  return hit.payload
}

function writeCachedGeocode(cacheKey: string, payload: GeocodeResultPayload) {
  if (geocodeCache.size >= GEOCODE_CACHE_MAX) {
    const oldestKey = geocodeCache.keys().next().value
    if (oldestKey) geocodeCache.delete(oldestKey)
  }
  geocodeCache.set(cacheKey, {
    expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS,
    payload,
  })
}

function readBrowserMapsKey(): string {
  return (
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    ''
  )
}

function readServerMapsKey(): string {
  return (
    process.env.GOOGLE_MAPS_SERVER_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_API_KEY?.trim() ||
    ''
  )
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

async function geocodeWithGoogle(
  q: string,
  language: string,
  serverKey: string,
): Promise<GeocodeResultPayload | 'not_found' | null> {
  const geoUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json')
  geoUrl.searchParams.set('address', q)
  geoUrl.searchParams.set('language', language)
  geoUrl.searchParams.set('region', 'VN')
  geoUrl.searchParams.set('key', serverKey)

  const upstream = await fetch(geoUrl.toString(), {
    method: 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(6_000),
  })
  const data = (await upstream.json().catch(() => null)) as {
    status?: string
    results?: Array<{
      formatted_address?: string
      geometry?: {
        location?: { lat?: number; lng?: number }
        viewport?: {
          northeast?: { lat?: number; lng?: number }
          southwest?: { lat?: number; lng?: number }
        }
      }
    }>
  } | null

  if (!data) return null
  if (data.status === 'ZERO_RESULTS') return 'not_found'
  if (data.status !== 'OK' || !data.results?.length) return null

  const first = data.results[0]
  const loc = first?.geometry?.location
  if (typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') return 'not_found'
  const vp = first?.geometry?.viewport
  const viewport =
    typeof vp?.northeast?.lat === 'number' &&
    typeof vp?.northeast?.lng === 'number' &&
    typeof vp?.southwest?.lat === 'number' &&
    typeof vp?.southwest?.lng === 'number'
      ? {
          north: vp.northeast.lat,
          east: vp.northeast.lng,
          south: vp.southwest.lat,
          west: vp.southwest.lng,
        }
      : null

  return {
    lat: loc.lat,
    lng: loc.lng,
    formattedAddress: first.formatted_address || q,
    viewport,
  }
}

async function geocodeWithNominatim(
  q: string,
  language: string,
): Promise<GeocodeResultPayload | 'not_found' | null> {
  const nomUrl = new URL('https://nominatim.openstreetmap.org/search')
  nomUrl.searchParams.set('format', 'jsonv2')
  nomUrl.searchParams.set('q', q)
  nomUrl.searchParams.set('limit', '1')
  nomUrl.searchParams.set('accept-language', language)

  const upstream = await fetch(nomUrl.toString(), {
    method: 'GET',
    headers: {
      'User-Agent': 'NanoAI-TeacherWhiteboard/1.0 (+https://nanoai.vn)',
      Accept: 'application/json',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  })

  if (!upstream.ok) return null
  const rows = (await upstream.json().catch(() => null)) as Array<{
    lat?: string
    lon?: string
    display_name?: string
    name?: string
    boundingbox?: [string, string, string, string]
  }> | null

  if (!Array.isArray(rows)) return null
  if (rows.length === 0) return 'not_found'

  const first = rows[0]
  const lat = Number(first?.lat)
  const lng = Number(first?.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return 'not_found'

  let viewport: GeocodeViewport | null = null
  if (Array.isArray(first?.boundingbox) && first.boundingbox.length === 4) {
    const south = Number(first.boundingbox[0])
    const north = Number(first.boundingbox[1])
    const west = Number(first.boundingbox[2])
    const east = Number(first.boundingbox[3])
    if (
      Number.isFinite(south) &&
      Number.isFinite(north) &&
      Number.isFinite(west) &&
      Number.isFinite(east) &&
      north > south
    ) {
      viewport = { north, south, east, west }
    }
  }

  return {
    lat,
    lng,
    formattedAddress: first?.display_name || first?.name || q,
    viewport,
  }
}

export async function GET(req: Request) {
  const user = await getUserOrBypass()
  if (!user?.id) {
    return NextResponse.json({ ok: false, error: 'auth' }, { status: 401 })
  }

  const url = new URL(req.url)
  const action = (url.searchParams.get('action') || 'config').trim()
  const ip = getClientIpFromRequest(req)

  if (action === 'config') {
    const rlKey = `wb-map-cfg:${user.id}:${ip}`
    if (isRateLimited(rlKey, 60, 60_000)) {
      return NextResponse.json(
        { ok: false, error: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(getRateLimitRetryAfterSec(rlKey)) } },
      )
    }
    const browserKey = readBrowserMapsKey()
    const serverKey = readServerMapsKey()
    const googleReady = Boolean(browserKey && serverKey)
    return NextResponse.json({
      ok: true,
      configured: true,
      provider: googleReady ? 'google' : 'open',
      browserKey: googleReady ? browserKey : null,
      hasStaticKey: googleReady,
    })
  }

  if (action === 'geocode') {
    const rlKey = `wb-map-geo:${user.id}:${ip}`
    if (isRateLimited(rlKey, 30, 60_000)) {
      return NextResponse.json(
        { ok: false, error: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(getRateLimitRetryAfterSec(rlKey)) } },
      )
    }
    const q = (url.searchParams.get('q') || '').trim().slice(0, 160)
    if (!q) {
      return NextResponse.json({ ok: false, error: 'empty_query' }, { status: 400 })
    }
    const language = normalizeGoogleMapsLanguage(url.searchParams.get('lang'))
    const cacheKey = `${language}:${q.toLowerCase()}`
    const cached = readCachedGeocode(cacheKey)
    if (cached) {
      return NextResponse.json({ ok: true, result: cached })
    }

    const serverKey = readServerMapsKey()
    try {
      if (serverKey) {
        const googleRes = await geocodeWithGoogle(q, language, serverKey).catch(() => null)
        if (googleRes && googleRes !== 'not_found') {
          writeCachedGeocode(cacheKey, googleRes)
          return NextResponse.json({ ok: true, result: googleRes })
        }
      }

      const nomRes = await geocodeWithNominatim(q, language)
      if (nomRes === 'not_found') {
        return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
      }
      if (!nomRes) {
        return NextResponse.json({ ok: false, error: 'geocode_failed' }, { status: 502 })
      }

      writeCachedGeocode(cacheKey, nomRes)
      return NextResponse.json({ ok: true, result: nomRes })
    } catch {
      return NextResponse.json({ ok: false, error: 'network_error' }, { status: 502 })
    }
  }

  return NextResponse.json({ ok: false, error: 'unknown_action' }, { status: 400 })
}

export async function POST(req: Request) {
  const user = await getUserOrBypass()
  if (!user?.id) {
    return NextResponse.json({ ok: false, error: 'auth' }, { status: 401 })
  }

  const ip = getClientIpFromRequest(req)
  const rlKey = `wb-map-static:${user.id}:${ip}`
  if (isRateLimited(rlKey, 25, 60_000)) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(getRateLimitRetryAfterSec(rlKey)) } },
    )
  }

  const serverKey = readServerMapsKey()
  if (!serverKey) {
    return NextResponse.json({ ok: false, error: 'missing_key' }, { status: 503 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }
  const record = asRecord(body)
  if (!record) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 })
  }

  const lat = Number(record.lat)
  const lng = Number(record.lng)
  const zoom = Number(record.zoom)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(zoom)) {
    return NextResponse.json({ ok: false, error: 'invalid_coords' }, { status: 400 })
  }

  const width = typeof record.width === 'number' ? record.width : 600
  const height = typeof record.height === 'number' ? record.height : 400
  const preset = isWhiteboardMapPresetId(record.preset) ? record.preset : 'terrain'
  const showPin = record.showPin === true
  const language = typeof record.language === 'string' ? record.language : 'vi'

  const staticUrl = buildGoogleStaticMapUrl({
    apiKey: serverKey,
    lat,
    lng,
    zoom,
    width,
    height,
    preset,
    showPin,
    language,
  })

  try {
    const upstream = await fetch(staticUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    })
    const contentType = upstream.headers.get('content-type') || ''
    if (!upstream.ok || !contentType.startsWith('image/')) {
      const errText = await upstream.text().catch(() => '')
      return NextResponse.json(
        {
          ok: false,
          error: 'static_map_failed',
          status: upstream.status,
          detail: errText.slice(0, 240),
        },
        { status: 502 },
      )
    }

    const bytes = await upstream.arrayBuffer()
    if (bytes.byteLength < 128) {
      return NextResponse.json({ ok: false, error: 'empty_map_image' }, { status: 502 })
    }

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600',
      },
    })
  } catch {
    return NextResponse.json({ ok: false, error: 'network_error' }, { status: 502 })
  }
}
