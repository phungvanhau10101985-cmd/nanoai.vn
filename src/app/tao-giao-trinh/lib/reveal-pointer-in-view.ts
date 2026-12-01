/** Đưa điểm chuột từ máy khác vào khung nhìn của vùng cuộn, rồi trả tọa độ màn hình sau khi cuộn. */
export function revealClientPointInScroller(
  scroller: HTMLElement,
  clientX: number,
  clientY: number,
): { x: number; y: number; scrolled: boolean } {
  const rect = scroller.getBoundingClientRect()
  if (rect.width < 8 || rect.height < 8) return { x: clientX, y: clientY, scrolled: false }
  const insetY = Math.min(64, Math.max(16, rect.height * 0.18))
  const insetX = Math.min(48, Math.max(12, rect.width * 0.08))
  const midY = (rect.top + rect.bottom) / 2
  const midX = (rect.left + rect.right) / 2
  const landTop = Math.min(rect.top + insetY, midY)
  const landBottom = Math.max(rect.bottom - insetY, midY)
  const landLeft = Math.min(rect.left + insetX, midX)
  const landRight = Math.max(rect.right - insetX, midX)
  let dy = 0
  let dx = 0
  if (clientY < rect.top) dy = clientY - landTop
  else if (clientY > rect.bottom) dy = clientY - landBottom
  if (clientX < rect.left) dx = clientX - landLeft
  else if (clientX > rect.right) dx = clientX - landRight
  if (Math.abs(dy) < 1 && Math.abs(dx) < 1) return { x: clientX, y: clientY, scrolled: false }
  const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
  const nextTop = Math.min(maxTop, Math.max(0, scroller.scrollTop + dy))
  const nextLeft = Math.min(maxLeft, Math.max(0, scroller.scrollLeft + dx))
  const appliedDy = nextTop - scroller.scrollTop
  const appliedDx = nextLeft - scroller.scrollLeft
  if (Math.abs(appliedDy) < 0.5 && Math.abs(appliedDx) < 0.5) {
    return { x: clientX, y: clientY, scrolled: false }
  }
  scroller.scrollTop = nextTop
  scroller.scrollLeft = nextLeft
  return { x: clientX - appliedDx, y: clientY - appliedDy, scrolled: true }
}

export function scrollerContaining(
  el: HTMLElement | null,
  candidates: Array<HTMLElement | null | undefined>,
): HTMLElement | null {
  if (!el) return null
  for (const scroller of candidates) {
    if (scroller && scroller !== el && scroller.contains(el)) return scroller
  }
  return null
}
