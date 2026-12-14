export function isValidYoutubeVideoId(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Za-z0-9_-]{11}$/.test(raw)
}

/**
 * Đổi chuỗi thời lượng kiểu "90", "90s", "1m30s", "01:30", "1:02:05" sang số giây nguyên >= 0.
 */
export function parseYoutubeTimestampSeconds(raw: string | null | undefined): number | undefined {
  const clean = String(raw ?? '').trim().toLowerCase()
  if (!clean) return undefined

  if (/^\d+$/.test(clean)) {
    const sec = Number(clean)
    return Number.isFinite(sec) && sec > 0 ? Math.min(86_400, Math.floor(sec)) : undefined
  }

  const colon = clean.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/)
  if (colon) {
    const h = colon[1] ? Number(colon[1]) : 0
    const m = Number(colon[2])
    const s = Number(colon[3])
    const total = h * 3600 + m * 60 + s
    return total > 0 ? Math.min(86_400, total) : undefined
  }

  const hms = clean.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
  if (hms && (hms[1] || hms[2] || hms[3])) {
    const h = hms[1] ? Number(hms[1]) : 0
    const m = hms[2] ? Number(hms[2]) : 0
    const s = hms[3] ? Number(hms[3]) : 0
    const total = h * 3600 + m * 60 + s
    return total > 0 ? Math.min(86_400, total) : undefined
  }

  return undefined
}

export function formatYoutubeTimestamp(seconds: number | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return ''
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Nhận diện mọi định dạng link YouTube (watch, youtu.be, shorts, live, embed, mobile, mã nhúng <iframe>, hoặc ID 11 ký tự).
 */
export function parseYoutubeInput(
  raw: string,
): { videoId: string; startSeconds?: number } | null {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return null

  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return { videoId: trimmed }
  }

  // Nếu người dùng dán cả thẻ <iframe ... src="...">
  const iframeSrc = trimmed.match(/src=["']([^"']+)["']/i)?.[1]
  const candidate = (iframeSrc ?? trimmed).trim()

  let startSeconds: number | undefined
  try {
    const withProto = /^https?:\/\//i.test(candidate)
      ? candidate
      : /^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(candidate)
        ? `https://${candidate}`
        : ''
    if (withProto) {
      const u = new URL(withProto)
      const host = u.hostname.replace(/^(?:www\.|m\.|music\.)/i, '').toLowerCase()
      const tParam = u.searchParams.get('t') || u.searchParams.get('start')
      startSeconds = parseYoutubeTimestampSeconds(tParam)

      if (host === 'youtu.be') {
        const seg = u.pathname.split('/').filter(Boolean)[0] ?? ''
        if (isValidYoutubeVideoId(seg)) {
          return { videoId: seg, ...(startSeconds ? { startSeconds } : {}) }
        }
      }

      if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        const vParam = u.searchParams.get('v')
        if (isValidYoutubeVideoId(vParam)) {
          return { videoId: vParam, ...(startSeconds ? { startSeconds } : {}) }
        }
        const parts = u.pathname.split('/').filter(Boolean)
        if (
          parts.length >= 2 &&
          (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v') &&
          isValidYoutubeVideoId(parts[1])
        ) {
          return { videoId: parts[1], ...(startSeconds ? { startSeconds } : {}) }
        }
      }
    }
  } catch {
    // Fallback regex bên dưới
  }

  const fallback = candidate.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  )
  if (fallback && isValidYoutubeVideoId(fallback[1])) {
    const tMatch = candidate.match(/[?&](?:t|start)=([0-9hms:]+)/i)?.[1]
    const sec = parseYoutubeTimestampSeconds(tMatch)
    return { videoId: fallback[1], ...(sec ? { startSeconds: sec } : {}) }
  }

  return null
}

export function buildYoutubeEmbedUrl(videoId: string, startSeconds?: number): string {
  const url = new URL(`https://www.youtube.com/embed/${videoId}`)
  url.searchParams.set('rel', '0')
  url.searchParams.set('playsinline', '1')
  url.searchParams.set('modestbranding', '1')
  if (startSeconds && Number.isFinite(startSeconds) && startSeconds > 0) {
    url.searchParams.set('start', String(Math.floor(startSeconds)))
  }
  return url.toString()
}

export function buildYoutubeWatchUrl(videoId: string, startSeconds?: number): string {
  const url = new URL('https://www.youtube.com/watch')
  url.searchParams.set('v', videoId)
  if (startSeconds && Number.isFinite(startSeconds) && startSeconds > 0) {
    url.searchParams.set('t', `${Math.floor(startSeconds)}s`)
  }
  return url.toString()
}
