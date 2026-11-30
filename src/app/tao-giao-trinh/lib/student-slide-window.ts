import { PRESENTATION_SYNC_QUERY_KEY } from './presentation-broadcast'

/**
 * Hai route trình chiếu học sinh tách biệt:
 * - Giáo trình (chia sẻ link / mở từ GV có curriculumId…): `/giao-trinh/xem-slide`
 * - Phiếu bài tập (worksheetId trên giao-vien): `/giao-trinh/xem-slide-phieu`
 */
export const STUDENT_SLIDE_CURRICULUM_PATH = '/giao-trinh/xem-slide' as const
export const STUDENT_SLIDE_WORKSHEET_PATH = '/giao-trinh/xem-slide-phieu' as const

export const STUDENT_WINDOW_NAME_CURRICULUM = 'xem-slide' as const
export const STUDENT_WINDOW_NAME_WORKSHEET = 'xem-slide-phieu' as const

/** Điện thoại bảo máy tính đưa cửa sổ học sinh lên tivi. Điện thoại không tự mở cửa sổ. */
export const STUDENT_WINDOW_TO_TV = 'student-window-to-tv' as const
export const STUDENT_WINDOW_TO_TV_RESULT = 'student-window-to-tv-result' as const

/** Lệnh vừa bấm, không phải bản cũ còn trong hàng khi máy vừa mở. */
export function studentTvCommandIsLive(msg: Record<string, unknown>, now = Date.now()): boolean {
  const type = msg.type
  if (type !== STUDENT_WINDOW_TO_TV && type !== STUDENT_WINDOW_TO_TV_RESULT) return false
  const sentAt = typeof msg.sentAt === 'number' ? msg.sentAt : 0
  if (sentAt <= 0) return false
  const age = now - sentAt
  return age <= 60_000 && age >= -300_000
}

export type StudentSlidePresentationKind = 'curriculum' | 'worksheet'

export function getStudentSlideWindowConfig(isWorksheet: boolean): {
  url: string
  windowName: string
  kind: StudentSlidePresentationKind
} {
  if (isWorksheet) {
    return {
      url: STUDENT_SLIDE_WORKSHEET_PATH,
      windowName: STUDENT_WINDOW_NAME_WORKSHEET,
      kind: 'worksheet',
    }
  }
  return {
    url: STUDENT_SLIDE_CURRICULUM_PATH,
    windowName: STUDENT_WINDOW_NAME_CURRICULUM,
    kind: 'curriculum',
  }
}

/** Đường dẫn hiện tại có khớp route trình chiếu đã chọn không (để tránh điều hướng lặp). */
export function isPathMatchingStudentSlideKind(pathname: string, kind: StudentSlidePresentationKind): boolean {
  const p = (pathname || '').replace(/\/$/, '') || '/'
  if (kind === 'curriculum') {
    return p === STUDENT_SLIDE_CURRICULUM_PATH || p.endsWith(STUDENT_SLIDE_CURRICULUM_PATH)
  }
  return p === STUDENT_SLIDE_WORKSHEET_PATH || p.endsWith(STUDENT_SLIDE_WORKSHEET_PATH)
}

/** Gắn `?sync=` (hoặc thêm vào query có sẵn) để BroadcastChannel tách luồng theo tab GV. */
export function studentSlideUrlWithSync(pathWithOptionalQuery: string, syncId: string): string {
  const id = syncId.trim()
  if (!id) return pathWithOptionalQuery
  const u = new URL(pathWithOptionalQuery, 'http://placeholder.local')
  u.searchParams.set(PRESENTATION_SYNC_QUERY_KEY, id)
  return u.pathname + u.search
}

type ScreenDetailsScreen = {
  availLeft: number
  availTop: number
  availWidth: number
  availHeight: number
  isPrimary?: boolean
  label?: string
}
type ScreenDetailsLike = {
  screens: ScreenDetailsScreen[]
  currentScreen: ScreenDetailsScreen
}
type NavigatorWithScreenDetails = Navigator & {
  getScreenDetails?: () => Promise<ScreenDetailsLike>
}

/**
 * Tự đẩy một cửa sổ học sinh sang màn hình khác (máy chiếu/extend) nếu trình duyệt hỗ trợ Window Management API.
 * Trả về `true` nếu đã di chuyển thành công, `false` nếu không hỗ trợ hoặc chỉ có 1 màn hình.
 * - Cần trình duyệt có API `navigator.getScreenDetails()` (Chrome/Edge ≥100).
 * - Lần đầu sẽ xin quyền "Xem thông tin màn hình" (chỉ 1 lần).
 */
export async function moveWindowToExternalScreen(target: Window | null): Promise<boolean> {
  if (!target || target.closed || typeof navigator === 'undefined') return false
  const nav = navigator as NavigatorWithScreenDetails
  if (typeof nav.getScreenDetails !== 'function') return false
  let details: ScreenDetailsLike | null = null
  try {
    details = await nav.getScreenDetails()
  } catch {
    return false
  }
  if (!details || !Array.isArray(details.screens) || details.screens.length < 2) return false
  const current = details.currentScreen
  const external = details.screens.find(
    (s) =>
      s.availLeft !== current.availLeft ||
      s.availTop !== current.availTop ||
      s.availWidth !== current.availWidth ||
      s.availHeight !== current.availHeight
  )
  if (!external) return false
  try {
    target.moveTo(external.availLeft, external.availTop)
    target.resizeTo(external.availWidth, external.availHeight)
    return true
  } catch {
    return false
  }
}

type AirPlayVideo = HTMLVideoElement & {
  webkitShowPlaybackTargetPicker?: () => void
  webkitCurrentPlaybackTargetIsWireless?: boolean
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const platform = navigator.platform || ''
  const touch = navigator.maxTouchPoints || 0
  return /iPhone|iPod|iPad/.test(ua) || (platform === 'MacIntel' && touch > 1)
}

function airPlayVideo(doc: Document): AirPlayVideo | null {
  if (!doc.body) return null
  const existing = doc.querySelector('video[data-nano-airplay]')
  if (existing instanceof HTMLVideoElement) return existing as AirPlayVideo
  const video = doc.createElement('video') as AirPlayVideo
  video.setAttribute('data-nano-airplay', '')
  video.setAttribute('playsinline', 'true')
  video.setAttribute('webkit-playsinline', 'true')
  video.setAttribute('x-webkit-airplay', 'allow')
  video.muted = true
  video.playsInline = true
  video.disableRemotePlayback = false
  video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;top:0'
  doc.body.appendChild(video)
  return video
}

/**
 * iPhone/iPad: hộp AirPlay chỉ liệt kê tivi và máy chiếu, không liệt kê cửa sổ trình duyệt.
 * Gọi đồng bộ trong lần bấm để Safari còn nhận thao tác của người dùng.
 */
function shareStudentViaAirPlay(target: Window): Promise<'shared' | 'no-display'> {
  let doc: Document
  try {
    doc = target.document
  } catch {
    return Promise.resolve('no-display')
  }
  const video = airPlayVideo(doc)
  if (!video || typeof video.webkitShowPlaybackTargetPicker !== 'function') {
    return Promise.resolve('no-display')
  }
  try {
    video.webkitShowPlaybackTargetPicker()
  } catch {
    return Promise.resolve('no-display')
  }
  if (video.webkitCurrentPlaybackTargetIsWireless) return Promise.resolve('shared')
  return new Promise((resolve) => {
    const finish = (result: 'shared' | 'no-display') => {
      video.removeEventListener('webkitcurrentplaybacktargetiswirelesschanged', onChange)
      window.clearTimeout(timer)
      resolve(result)
    }
    const onChange = () => {
      if (video.webkitCurrentPlaybackTargetIsWireless) finish('shared')
    }
    video.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', onChange)
    const timer = window.setTimeout(() => {
      finish(video.webkitCurrentPlaybackTargetIsWireless ? 'shared' : 'no-display')
    }, 4000)
  })
}

/** Có tivi hoặc máy chiếu (màn hình thứ hai) hay không. Không mở hộp chọn cửa sổ. */
export async function hasExternalDisplay(): Promise<boolean> {
  const extended = (typeof screen !== 'undefined' ? (screen as Screen & { isExtended?: boolean }).isExtended : undefined)
  if (extended === false) return false
  const nav = navigator as NavigatorWithScreenDetails
  if (typeof nav.getScreenDetails !== 'function') return false
  try {
    const details = await nav.getScreenDetails()
    return Array.isArray(details?.screens) && details.screens.length >= 2
  } catch {
    return false
  }
}

/**
 * Đưa đúng cửa sổ học sinh sang tivi hoặc máy chiếu.
 * Không dùng hộp chọn màn hình, nên không chia sẻ cửa sổ giáo viên hay cửa sổ khác.
 */
export function shareStudentWindowOnExternalDisplay(target: Window | null): Promise<'shared' | 'no-display'> {
  if (!target || target.closed) return Promise.resolve('no-display')
  if (isIosDevice()) return shareStudentViaAirPlay(target)
  return shareStudentWindowOnDesktopDisplay(target)
}

async function shareStudentWindowOnDesktopDisplay(target: Window): Promise<'shared' | 'no-display'> {
  if (!(await hasExternalDisplay())) return 'no-display'
  const moved = await moveWindowToExternalScreen(target)
  if (!moved) return 'no-display'
  if (target === window) {
    try {
      const root = document.documentElement
      const reqFs =
        root.requestFullscreen ??
        (root as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen
      await reqFs?.call(root)
    } catch {
      /* cửa sổ đã nằm trên màn hình ngoài dù trình duyệt chưa cho toàn màn hình */
    }
  }
  return 'shared'
}
