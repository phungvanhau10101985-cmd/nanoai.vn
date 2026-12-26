/**
 * Helper ánh xạ `data-pointer-sync-id` giữa cửa sổ giáo viên (thanh gọn) và cửa sổ học sinh.
 * Đảm bảo chuột thật / chuột ảo luôn neo trúng phần tử ngay cả khi cụm hẹn giờ đang đóng popover.
 */

export const TEACHER_BAR_POINTER_SYNC_IDS = [
  'ctrl-teacher-timer-play',
  'ctrl-teacher-timer-reset',
  'ctrl-auto-play',
  'ctrl-auto-interval',
  'ctrl-sand',
  'ctrl-sand-60',
  'ctrl-sand-180',
  'ctrl-sand-300',
  'ctrl-sand-600',
  'ctrl-prev',
  'ctrl-next',
] as const

export function fallbackPointerSyncAnchorId(syncAnchor: string): string | null {
  if (!syncAnchor) return null
  if (syncAnchor.startsWith('ctrl-sand-')) return 'ctrl-sand'
  if (syncAnchor === 'ctrl-auto-interval') return 'ctrl-auto-play'
  return null
}

function escapeAttrValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value)
  }
  return value.replace(/["\\]/g, '\\$&')
}

export function resolvePointerSyncElement(
  root: Pick<ParentNode, 'querySelector'>,
  syncAnchor: string
): HTMLElement | null {
  if (!syncAnchor) return null
  const exact = root.querySelector(`[data-pointer-sync-id="${escapeAttrValue(syncAnchor)}"]`) as HTMLElement | null
  if (exact) return exact
  const fallbackId = fallbackPointerSyncAnchorId(syncAnchor)
  if (!fallbackId) return null
  return root.querySelector(`[data-pointer-sync-id="${escapeAttrValue(fallbackId)}"]`) as HTMLElement | null
}
