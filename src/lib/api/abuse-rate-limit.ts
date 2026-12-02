/**
 * Hạn mức truy cập cùng kiểu 188.com.vn: cửa sổ trượt 60 giây theo IP, một process.
 * Nginx chặn trước. Lớp này chặn request đã vào Node (cổng 3000 không đi qua nginx).
 *
 * API thường: 98 lần/phút — bằng RATE_LIMIT_REQUESTS_PER_MINUTE của 188.
 * POST /api/hub-chat: 10 lần/phút — route này gọi Gemini và Postgres.
 */

export const ABUSE_WINDOW_MS = 60_000
export const ABUSE_API_LIMIT_PER_MINUTE = 98
export const ABUSE_HUB_CHAT_LIMIT_PER_MINUTE = 10

const buckets = new Map<string, number[]>()
let lastSweep = 0

export type AbuseSlot =
  | { ok: true }
  | { ok: false; retryAfterSec: number }

function normalizeIp(raw: string): string {
  let value = raw.trim()
  if (value.toLowerCase().startsWith('::ffff:')) value = value.slice(7)
  const zone = value.indexOf('%')
  if (zone >= 0) value = value.slice(0, zone)
  return value.slice(0, 64)
}

function isLoopback(ip: string): boolean {
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost'
}

/** IP nginx đã ghi vào X-Real-IP. Header khách tự gửi không được ưu tiên hơn. */
export function abuseClientIp(headers: { get(name: string): string | null }): string {
  const real = headers.get('x-real-ip')?.trim()
  if (real) return normalizeIp(real)
  const cf = headers.get('cf-connecting-ip')?.trim()
  if (cf) return normalizeIp(cf)
  const xff = headers.get('x-forwarded-for')
  if (xff) {
    const first = xff.split(',')[0]?.trim()
    if (first) return normalizeIp(first)
  }
  return ''
}

function prune(stamps: number[], now: number): number[] {
  const cutoff = now - ABUSE_WINDOW_MS
  let index = 0
  while (index < stamps.length && stamps[index] <= cutoff) index += 1
  return index === 0 ? stamps : stamps.slice(index)
}

function sweep(now: number) {
  if (now - lastSweep < 300_000) return
  lastSweep = now
  for (const [key, stamps] of buckets) {
    const kept = prune(stamps, now)
    if (kept.length === 0) buckets.delete(key)
    else if (kept !== stamps) buckets.set(key, kept)
  }
}

function allow(key: string, limit: number, now: number): AbuseSlot {
  const kept = prune(buckets.get(key) ?? [], now)
  if (kept.length >= limit) {
    buckets.set(key, kept)
    const retryAfterSec = Math.max(1, Math.ceil((kept[0] + ABUSE_WINDOW_MS - now) / 1000))
    return { ok: false, retryAfterSec }
  }
  kept.push(now)
  buckets.set(key, kept)
  return { ok: true }
}

export function takeAbuseSlot(input: {
  ip: string
  path: string
  method: string
  now?: number
}): AbuseSlot {
  const method = input.method.toUpperCase()
  const path = input.path
  if (method === 'OPTIONS' || !path.startsWith('/api/')) return { ok: true }
  const ip = normalizeIp(input.ip || '')
  if (!ip || isLoopback(ip)) return { ok: true }

  const now = input.now ?? Date.now()
  sweep(now)

  const hubPost = method === 'POST' && (path === '/api/hub-chat' || path.startsWith('/api/hub-chat/'))
  if (hubPost) {
    const hub = allow(`hub:${ip}`, ABUSE_HUB_CHAT_LIMIT_PER_MINUTE, now)
    if (!hub.ok) return hub
  }
  return allow(`api:${ip}`, ABUSE_API_LIMIT_PER_MINUTE, now)
}

const MESSAGES: Record<string, string> = {
  vi: 'Bạn đang thao tác quá nhanh. Vui lòng thử lại sau một lúc.',
  en: 'You are doing that too fast. Please try again shortly.',
  zh: '操作过于频繁，请稍后再试。',
  ja: '操作が速すぎます。しばらくしてからもう一度お試しください。',
  ko: '요청이 너무 빠릅니다. 잠시 후 다시 시도해 주세요.',
}

export function abuseRateLimitMessage(locale: string | null | undefined): string {
  const key = String(locale || '').trim().toLowerCase().split('-')[0]
  return MESSAGES[key] || MESSAGES.vi
}

export function resetAbuseBucketsForTests() {
  buckets.clear()
  lastSweep = 0
}
