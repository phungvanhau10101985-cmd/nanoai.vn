import { worldToScreen } from './geometry'

export type WhiteboardPointerWire = {
  boardChrome?: boolean
  space3d?: boolean
  dx3d?: number
  dy3d?: number
  relX?: number
  relY?: number
  worldX?: number
  worldY?: number
}

function findVisibleWhiteboardRoot(): HTMLElement | null {
  const roots = Array.from(document.querySelectorAll('[data-teacher-whiteboard]')) as HTMLElement[]
  for (let i = roots.length - 1; i >= 0; i -= 1) {
    const r = roots[i].getBoundingClientRect()
    if (r.width >= 2 && r.height >= 2) return roots[i]
  }
  return roots[0] ?? null
}

/** Đặt chuột máy chủ lên đúng điểm của bảng trắng máy này (cả 2D và không gian 3D). */
export function clientPointForWhiteboardPointer(
  msg: WhiteboardPointerWire,
  camera: { x: number; y: number; scale: number },
): { x: number; y: number } | null {
  if (typeof document === 'undefined') return null
  const root = findVisibleWhiteboardRoot()
  if (!root) return null
  const view = root.querySelector('[data-teacher-whiteboard-view]') as HTMLElement | null
  if (msg.space3d === true && typeof msg.dx3d === 'number' && typeof msg.dy3d === 'number' && Number.isFinite(msg.dx3d) && Number.isFinite(msg.dy3d)) {
    const target = view ?? root
    const rect = target.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) return null
    return {
      x: rect.left + rect.width * 0.5 + msg.dx3d,
      y: rect.top + rect.height * 0.54 + msg.dy3d,
    }
  }
  if (msg.boardChrome && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
    const rect = root.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) return null
    return { x: rect.left + msg.relX * rect.width, y: rect.top + msg.relY * rect.height }
  }
  if (!view || typeof msg.worldX !== 'number' || typeof msg.worldY !== 'number') return null
  const rect = view.getBoundingClientRect()
  if (rect.width < 2 || rect.height < 2) return null
  const screen = worldToScreen({ x: msg.worldX, y: msg.worldY }, camera, rect.width, rect.height)
  return { x: rect.left + screen.x, y: rect.top + screen.y }
}
