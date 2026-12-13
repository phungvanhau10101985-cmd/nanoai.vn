/** `window.name` / `window.open` target — đồng bộ giữa viewer và trang giáo viên. */
export const TEACHER_SLIDE_WINDOW_TARGET_NAME = 'app-teacher-view'

/** Tên cửa sổ độc lập của Slide Studio giáo trình (tái sử dụng 1 cửa sổ để không bung tràn lan). */
export const TEACHER_STUDIO_DETACHED_WINDOW_NAME = 'nanoai-teacher-studio-window'

/**
 * Cửa sổ trình chiếu tách khỏi tab, cùng kích thước với mở slide tiết học.
 * Gọi trực tiếp trong sự kiện bấm để trình duyệt không chặn popup.
 */
export function openDetachedTeacherSlideWindow(path: string): Window | null {
  if (typeof window === 'undefined') return null
  const href = path.trim()
  if (!href) return null
  const sw = typeof screen !== 'undefined' ? screen.width || screen.availWidth || 1920 : 1920
  const sh = typeof screen !== 'undefined' ? screen.height || screen.availHeight || 1080 : 1080
  return window.open(href, `giao-vien-${Date.now()}`, `width=${sw},height=${sh},scrollbars=yes,left=0,top=0`)
}

/** Dùng cửa sổ đã mở sẵn (trước lúc chờ API), không thì mở cửa sổ mới. */
export function navigateDetachedTeacherSlideWindow(existing: Window | null, path: string): Window | null {
  const href = path.trim()
  if (!href) return existing
  if (existing && !existing.closed) {
    try {
      existing.location.href = href
      existing.focus()
      return existing
    } catch {
      /* mở cửa sổ khác */
    }
  }
  return openDetachedTeacherSlideWindow(href)
}

/** Kiểm tra đường dẫn nội bộ có phải lối vào Slide Studio `/giao-trinh` cần tách cửa sổ độc lập trên Desktop không. */
export function isDetachableCurriculumHref(href: string, origin = 'https://nanoai.vn'): boolean {
  const raw = href.trim()
  if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:')) {
    return false
  }
  let url: URL
  try {
    url = new URL(raw, origin)
  } catch {
    return false
  }
  if (url.origin !== origin) return false
  const path = url.pathname.replace(/\/+$/, '') || '/'
  if (path !== '/giao-trinh' && path !== '/tao-giao-trinh') return false
  if (url.searchParams.get('embed') === '1') return false
  if (url.searchParams.get('view') === 'classic') return false
  if (url.searchParams.get('detached') === '1') return false
  return true
}

/** Gắn `detached=1` vào URL Slide Studio để cửa sổ độc lập nhận diện đúng ngay cả khi F5. */
export function buildDetachedStudioUrl(rawPathOrUrl: string, origin = 'https://nanoai.vn'): string {
  try {
    const url = new URL(rawPathOrUrl, origin)
    url.searchParams.set('detached', '1')
    const qs = url.searchParams.toString()
    return `${url.pathname}${qs ? `?${qs}` : ''}${url.hash}`
  } catch {
    const sep = rawPathOrUrl.includes('?') ? '&' : '?'
    return `${rawPathOrUrl}${sep}detached=1`
  }
}

/** Chỉ tách cửa sổ độc lập trên máy tính Desktop (màn rộng, chuột/trackpad), không tách trên điện thoại/tablet. */
export function isDesktopForDetachedStudio(): boolean {
  if (typeof window === 'undefined') return false
  if (window.innerWidth < 900) return false
  try {
    if (window.matchMedia('(pointer: coarse)').matches) return false
  } catch {
    /* ignore */
  }
  if (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
    return false
  }
  return true
}

/** True khi trang hiện tại ĐÃ nằm trong cửa sổ độc lập (không cần tách thêm lần nữa). */
export function isRunningInDetachedStudioWindow(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.name === TEACHER_STUDIO_DETACHED_WINDOW_NAME || window.name.startsWith('giao-vien-')) {
      return true
    }
    if (window.opener && !window.opener.closed) return true
    if (new URLSearchParams(window.location.search).get('detached') === '1') return true
  } catch {
    /* ignore */
  }
  return false
}

/**
 * Mở Slide Studio thành 1 cửa sổ trình duyệt độc lập (popup window) tách khỏi bộ tab hiện tại,
 * có viền kéo tự do trên màn hình máy tính hoặc kéo sang màn hình phụ / Tivi.
 */
export function openDetachedTeachingStudioWindow(pathOrUrl: string): Window | null {
  if (typeof window === 'undefined') return null
  const targetUrl = buildDetachedStudioUrl(pathOrUrl, window.location.origin)
  const availW = typeof screen !== 'undefined' ? screen.availWidth || screen.width || 1440 : 1440
  const availH = typeof screen !== 'undefined' ? screen.availHeight || screen.height || 900 : 900
  const width = Math.max(1024, Math.round(availW * 0.92))
  const height = Math.max(680, Math.round(availH * 0.9))
  const left = Math.max(0, Math.round((availW - width) / 2))
  const top = Math.max(0, Math.round((availH - height) / 2))
  const features = `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  const win = window.open(targetUrl, TEACHER_STUDIO_DETACHED_WINDOW_NAME, features)
  if (win) {
    try {
      win.focus()
    } catch {
      /* ignore */
    }
  }
  return win
}
