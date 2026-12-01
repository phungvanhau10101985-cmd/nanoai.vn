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
  /** false = tivi, máy chiếu hoặc màn rời. true = màn gắn trong máy. */
  isInternal?: boolean
  label?: string
}
type ScreenDetailsLike = {
  screens: ScreenDetailsScreen[]
  currentScreen: ScreenDetailsScreen
}
type NavigatorWithScreenDetails = Navigator & {
  getScreenDetails?: () => Promise<ScreenDetailsLike>
}

const SCREEN_DETAILS_MS = 1200

type ScreenBox = {
  availLeft: number
  availTop: number
  availWidth: number
  availHeight: number
}

/** Xin quyền màn hình trong lần bấm. Lần sau điện thoại bảo đưa lên tivi thì máy tính di chuyển được ngay. */
export function warmDisplayPermission(): void {
  if (typeof navigator === 'undefined') return
  const nav = navigator as NavigatorWithScreenDetails
  if (typeof nav.getScreenDetails !== 'function') return
  try {
    void nav.getScreenDetails().catch(() => {})
  } catch {
    /* trình duyệt không cho hỏi lúc này */
  }
}

function readScreenDetails(timeoutMs = SCREEN_DETAILS_MS): Promise<ScreenDetailsLike | null> {
  if (typeof navigator === 'undefined') return Promise.resolve(null)
  const nav = navigator as NavigatorWithScreenDetails
  if (typeof nav.getScreenDetails !== 'function') return Promise.resolve(null)
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), timeoutMs)
    nav.getScreenDetails!()
      .then((details) => {
        window.clearTimeout(timer)
        resolve(details ?? null)
      })
      .catch(() => {
        window.clearTimeout(timer)
        resolve(null)
      })
  })
}

function screenIsExtended(): boolean | undefined {
  if (typeof screen === 'undefined') return undefined
  const value = (screen as Screen & { isExtended?: boolean }).isExtended
  return typeof value === 'boolean' ? value : undefined
}

/** Windows/macOS chỉ báo một màn hình: chưa cắm tivi/máy chiếu, hoặc đang để Nhân bản. */
export function onlyOneDisplayConnected(): boolean {
  return screenIsExtended() === false
}

function currentScreenBox(): ScreenBox | null {
  if (typeof screen === 'undefined') return null
  const box = screen as Screen & { availLeft?: number; availTop?: number }
  const availWidth = box.availWidth || box.width || 0
  const availHeight = box.availHeight || box.height || 0
  if (availWidth < 200 || availHeight < 200) return null
  return {
    availLeft: box.availLeft ?? 0,
    availTop: box.availTop ?? 0,
    availWidth,
    availHeight,
  }
}

function placeWindowOnBox(target: Window, box: ScreenBox): boolean {
  try {
    target.focus()
    target.moveTo(box.availLeft, box.availTop)
    target.resizeTo(Math.floor(box.availWidth), Math.floor(box.availHeight))
    return true
  } catch {
    return false
  }
}

function sameScreen(a: ScreenBox, b: ScreenBox): boolean {
  return a.availLeft === b.availLeft
    && a.availTop === b.availTop
    && a.availWidth === b.availWidth
    && a.availHeight === b.availHeight
}

/** Màn hình không phải màn đang bấm. Ưu tiên màn rời (isInternal === false): tivi hoặc máy chiếu. */
function externalScreen(details: ScreenDetailsLike): ScreenDetailsScreen | null {
  if (!details || !Array.isArray(details.screens) || details.screens.length < 2 || !details.currentScreen) return null
  const current = details.currentScreen
  const others = details.screens.filter((s) => !sameScreen(s, current))
  const wired = others.find((s) => s.isInternal === false)
  if (wired) return wired
  if (current.isInternal === false) return current
  return others[0] ?? null
}

/**
 * Đưa cửa sổ học sinh lên màn hình ngoài nếu có.
 * Không có màn hình thứ hai thì phủ kín màn hình đang chiếu, để máy chiếu nhân bản vẫn thấy giao diện học sinh.
 */
export async function placeStudentWindowOnDisplay(target: Window | null): Promise<'external' | 'current' | 'none'> {
  if (!target || target.closed) return 'none'
  const current = currentScreenBox()
  const filled = current ? placeWindowOnBox(target, current) : false
  const details = await readScreenDetails()
  const external = details ? externalScreen(details) : null
  if (external && placeWindowOnBox(target, external)) return 'external'
  if (filled) return 'current'
  try {
    target.focus()
    return 'current'
  } catch {
    return 'none'
  }
}

/**
 * Tự đẩy một cửa sổ học sinh sang màn hình khác (máy chiếu/extend) nếu trình duyệt hỗ trợ Window Management API.
 * Trả về `true` nếu đã di chuyển thành công, `false` nếu không hỗ trợ hoặc chỉ có 1 màn hình.
 * - Cần trình duyệt có API `navigator.getScreenDetails()` (Chrome/Edge ≥100).
 * - Lần đầu sẽ xin quyền "Xem thông tin màn hình" (chỉ 1 lần).
 */
export async function moveWindowToExternalScreen(target: Window | null): Promise<boolean> {
  if (!target || target.closed) return false
  const details = await readScreenDetails()
  const external = details ? externalScreen(details) : null
  if (!external) return false
  return placeWindowOnBox(target, external)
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
  if (onlyOneDisplayConnected()) return false
  const details = await readScreenDetails()
  return Boolean(details && externalScreen(details))
}

function requestStudentFullscreen(target: Window): Promise<boolean> {
  try {
    const root = target.document.documentElement
    const reqFs =
      root.requestFullscreen ??
      (root as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen
    if (!reqFs) return Promise.resolve(false)
    const pending = reqFs.call(root) as Promise<void> | undefined
    if (!pending) return Promise.resolve(false)
    return pending.then(() => true).catch(() => false)
  } catch {
    return Promise.resolve(false)
  }
}

const SCREEN_DETAILS_SHARE_MS = 20_000

/**
 * Đưa đúng cửa sổ học sinh sang tivi hoặc máy chiếu.
 * Chỉ báo đã đưa khi hệ điều hành thấy màn hình thứ hai và cửa sổ đã sang màn đó.
 * Phủ kín màn laptop hoặc bật fullscreen trên màn đang dùng không tính là đã lên tivi.
 */
export function shareStudentWindowOnExternalDisplay(target: Window | null): Promise<'shared' | 'no-display' | 'failed'> {
  if (!target || target.closed) return Promise.resolve('no-display')
  if (isIosDevice()) return shareStudentViaAirPlay(target)
  if (onlyOneDisplayConnected()) return Promise.resolve('no-display')
  const nav = typeof navigator === 'undefined' ? null : navigator as NavigatorWithScreenDetails
  if (!nav || typeof nav.getScreenDetails !== 'function') return Promise.resolve('no-display')
  warmDisplayPermission()
  return readScreenDetails(SCREEN_DETAILS_SHARE_MS).then((details) => {
    const external = details ? externalScreen(details) : null
    if (!external) return screenIsExtended() === true ? 'failed' : 'no-display'
    if (!placeWindowOnBox(target, external)) return 'failed'
    void requestStudentFullscreen(target)
    return 'shared'
  })
}
