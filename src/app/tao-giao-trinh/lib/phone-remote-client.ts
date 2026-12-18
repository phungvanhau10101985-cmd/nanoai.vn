import { isLocalDevHost, isPrivateLanHost, phonePublicHref } from '@/lib/curriculum/phone-remote-public-origin'
import { STUDENT_WINDOW_TO_TV, STUDENT_WINDOW_TO_TV_RESULT } from './student-slide-window'

export type StudentTvCommandResult = 'shared' | 'no-display' | 'no-window' | 'failed' | 'no-link'

/** Phiên điều khiển đang mở trên đúng trình duyệt này. Máy tính và điện thoại không dùng chung kho này. */
export function connectedPhoneRemoteId(): string {
  if (typeof window === 'undefined') return ''
  try {
    const fromPhone = (new URLSearchParams(window.location.search).get('phone') || '').trim()
    if (fromPhone) return fromPhone
    const castRaw = window.sessionStorage.getItem('nano-teacher-cast-computer')
    if (castRaw) {
      const cast = JSON.parse(castRaw) as { id?: unknown; linked?: unknown }
      if (typeof cast.id === 'string' && cast.id && cast.linked === true) return cast.id
    }
    const hostRaw = window.sessionStorage.getItem('nano-teacher-phone-remote')
    if (hostRaw) {
      const host = JSON.parse(hostRaw) as { id?: unknown }
      if (typeof host.id === 'string' && host.id) return host.id
    }
  } catch {
    return ''
  }
  return ''
}

/** Điện thoại bảo máy tính đưa cửa sổ học sinh lên tivi, rồi chờ máy tính trả kết quả. */
export async function askComputerToPresentStudent(sessionId: string): Promise<StudentTvCommandResult> {
  const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const sentAt = Date.now()
  const res = await fetch('/api/giao-trinh/phone-remote/command', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: sessionId,
      commands: [{ type: STUDENT_WINDOW_TO_TV, requestId, sentAt }],
    }),
  })
  if (!res.ok) return 'failed'
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    await new Promise((resolve) => window.setTimeout(resolve, 200))
    const pull = await fetch(
      `/api/giao-trinh/phone-remote/command?id=${encodeURIComponent(sessionId)}&after=0`,
      { credentials: 'same-origin' },
    ).catch(() => null)
    if (!pull?.ok) continue
    const data = await pull.json().catch(() => null)
    const list = Array.isArray(data?.commands) ? data.commands as Array<{ msg?: Record<string, unknown> }> : []
    for (let i = list.length - 1; i >= 0; i--) {
      const msg = list[i]?.msg
      if (!msg || msg.type !== STUDENT_WINDOW_TO_TV_RESULT || msg.requestId !== requestId) continue
      const result = msg.result
      if (result === 'shared' || result === 'no-display' || result === 'no-window' || result === 'failed' || result === 'no-link') {
        return result
      }
      return 'no-display'
    }
  }
  return 'failed'
}

type PhoneCommand = Record<string, unknown>

function isNgrokHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase()
  return host.endsWith('.ngrok-free.dev') || host.endsWith('.ngrok.io') || host.endsWith('.ngrok.app') || host.endsWith('.ngrok.dev')
}

function phoneCanOpenOrigin(origin: string): boolean {
  try {
    const url = new URL(origin)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    if (!isLocalDevHost(url.hostname)) return true
    return isPrivateLanHost(url.hostname)
  } catch {
    return false
  }
}

function withOrigin(raw: string, origin: string): string {
  if (raw.startsWith('/')) return `${origin}${raw}`
  const url = new URL(raw)
  const next = new URL(origin)
  url.protocol = next.protocol
  url.host = next.host
  return url.href
}

/** Link điện thoại quét. Máy giáo viên đang test local thì mọi mã đều mở tunnel Cloudflare đang chạy. */
export async function phoneOpenableUrl(input: string): Promise<string> {
  const raw = input.trim()
  if (!raw) return ''
  const pageIsLocal = typeof window !== 'undefined' && isLocalDevHost(window.location.hostname)
  if (!pageIsLocal) {
    if (raw.startsWith('/')) return typeof window === 'undefined' ? '' : phonePublicHref(`${window.location.origin}${raw}`)
    try {
      const url = new URL(raw)
      if (typeof window !== 'undefined' && (isLocalDevHost(url.hostname) || isNgrokHost(url.hostname))) {
        return phonePublicHref(withOrigin(raw, window.location.origin))
      }
      return phonePublicHref(url.href)
    } catch {
      return ''
    }
  }
  const origin = await phoneRemoteLoginOrigin()
  if (!origin) return ''
  try {
    return phonePublicHref(withOrigin(raw, origin))
  } catch {
    return ''
  }
}

/** Máy giáo viên mở local thì QR điện thoại là tunnel Cloudflare đang chạy. */
export async function phoneRemoteLoginOrigin(): Promise<string> {
  if (typeof window === 'undefined') return ''
  if (!isLocalDevHost(window.location.hostname)) return window.location.origin
  try {
    const res = await fetch('/api/giao-trinh/phone-remote/public-origin', {
      credentials: 'same-origin',
      cache: 'no-store',
    })
    const data = await res.json().catch(() => null)
    const origin = typeof data?.origin === 'string' ? data.origin.replace(/\/$/, '') : ''
    if (!res.ok || !phoneCanOpenOrigin(origin)) return ''
    if (isNgrokHost(new URL(origin).hostname)) return ''
    return phonePublicHref(origin)
  } catch {
    return ''
  }
}

/** Xếp lệnh điện thoại, gộp chuột di chuyển, gửi theo cụm ngắn. */
export function createPhoneCommandQueue(sessionId: string) {
  const queue: PhoneCommand[] = []
  let timer: number | null = null

  const flush = () => {
    timer = null
    if (queue.length === 0) return
    const commands = queue.splice(0, 40)
    void fetch('/api/giao-trinh/phone-remote/command', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      keepalive: true,
      body: JSON.stringify({ id: sessionId, commands }),
    }).catch(() => {
      /* mạng chập chờn: lần bấm sau vẫn gửi tiếp */
    })
    if (queue.length > 0) timer = window.setTimeout(flush, 0)
  }

  return {
    push(msg: PhoneCommand) {
      const type = typeof msg.type === 'string' ? msg.type : ''
      const prev = queue.length > 0 ? queue[queue.length - 1] : null
      const collapseMove = type === 'mouse-pos' || type === 'chain-pane-scroll'
      const collapseTyping =
        type === 'worksheet-answer-reveal' &&
        prev?.type === type &&
        (prev.control === true) === (msg.control === true)
      const collapseTimer = type === 'teacher-timer-sync' && prev?.type === type
      const collapseSim = type === 'whiteboard-sim' && prev?.type === type
      const collapseDrawSync = type === 'infographic-draw-sync' && prev?.type === type
      const prevPoints = Array.isArray(prev?.points) ? prev.points : []
      const nextPoints = Array.isArray(msg.points) ? msg.points : []
      const collapseDrawPoints = type === 'infographic-draw-points'
        && prev?.type === type
        && prev.strokeId === msg.strokeId
        && prev.slideIndex === msg.slideIndex
        && prevPoints.length + nextPoints.length <= 300
      if (prev && collapseDrawPoints) {
        queue[queue.length - 1] = { ...msg, points: [...prevPoints, ...nextPoints] }
      } else if (prev && prev.type === type && (collapseMove || collapseTyping || collapseTimer || collapseDrawSync || collapseSim)) {
        queue[queue.length - 1] = msg
      } else {
        queue.push(msg)
      }
      const urgent = type === 'mouse-click' || type === 'control-press' || type === 'slide-go' || type === 'presentation-full-slide' || type.startsWith('infographic-draw-') || type === 'student-curriculum-right-mode' || type === 'student-curriculum-left-pane' || type === 'set-auto-play' || type === 'set-auto-play-interval' || type.startsWith('teacher-timer-') || (type.startsWith('whiteboard-') && type !== 'whiteboard-sim') || type.endsWith('-open') || type.endsWith('-close') || type === 'infographic-draw-undo' || type === 'infographic-draw-clear' || type === 'infographic-draw-end' || (type === 'worksheet-answer-reveal' && msg.control === true) || type === STUDENT_WINDOW_TO_TV || type === STUDENT_WINDOW_TO_TV_RESULT
      if (urgent) {
        if (timer != null) window.clearTimeout(timer)
        timer = null
        flush()
        return
      }
      if (timer != null) return
      const delay = type === 'mouse-pos' || type === 'chain-pane-scroll' || type === 'curriculum-fullscreen-scroll' || type === 'whiteboard-sim' ? 16 : 40
      timer = window.setTimeout(flush, delay)
    },
    stop() {
      if (timer != null) window.clearTimeout(timer)
      timer = null
      flush()
    },
  }
}
