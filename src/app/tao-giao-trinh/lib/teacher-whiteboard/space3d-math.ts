import {
  DEFAULT_SPACE3D_CAMERA,
  getSpace3DFrames,
  resolveSpace3DFrame,
  space3DFrameScale,
  type Space3DCamera,
  type Space3DDimKind,
  type Space3DDimObject,
  type Space3DDimTool,
  type Space3DFrame,
  type Space3DMeasurePlane,
  type Space3DMeasureTool,
  type Space3DMeasureToolKind,
  type Space3DState,
  type Space3DWorkplane,
  type Vec3,
} from './space3d-types'

export const SPACE3D_CAM_DISTANCE = 18

export function v3(x: number, y: number, z: number): Vec3 {
  return { x, y, z }
}

export function v3Add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

export function v3Sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

export function v3Scale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s }
}

export function v3Dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

export function v3Cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

export function v3Len(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z)
}

export function v3Dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

export function v3Norm(a: Vec3): Vec3 {
  const len = Math.hypot(a.x, a.y, a.z)
  if (len < 1e-9) return { x: 0, y: 0, z: 1 }
  return { x: a.x / len, y: a.y / len, z: a.z / len }
}

export function v3Lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  }
}

export function v3Mid(a: Vec3, b: Vec3): Vec3 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }
}

/** Xoay điểm `p` quanh trục đi qua `axisPoint` có vectơ chỉ phương đơn vị `axisDir` góc `angle` (rad). */
export function rotateAroundAxis(p: Vec3, axisPoint: Vec3, axisDir: Vec3, angle: number): Vec3 {
  const u = v3Norm(axisDir)
  const v = v3Sub(p, axisPoint)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const uxv = v3Cross(u, v)
  const dot = v3Dot(u, v)
  return {
    x: axisPoint.x + v.x * cos + uxv.x * sin + u.x * dot * (1 - cos),
    y: axisPoint.y + v.y * cos + uxv.y * sin + u.y * dot * (1 - cos),
    z: axisPoint.z + v.z * cos + uxv.z * sin + u.z * dot * (1 - cos),
  }
}

export type CameraBasis = {
  camPos: Vec3
  camDir: Vec3
  forward: Vec3
  right: Vec3
  up: Vec3
  distance: number
}

/** Hệ trực chuẩn camera cho hệ trục Oxyz tay phải (Oz thẳng đứng hướng lên). */
export function cameraBasis(cam: Space3DCamera): CameraBasis {
  const pitch = Math.max(-1.48, Math.min(1.48, cam.pitch))
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const cy = Math.cos(cam.yaw)
  const sy = Math.sin(cam.yaw)
  const camDir: Vec3 = { x: cp * cy, y: cp * sy, z: sp }
  const forward: Vec3 = { x: -camDir.x, y: -camDir.y, z: -camDir.z }
  const right: Vec3 = { x: -sy, y: cy, z: 0 }
  const up: Vec3 = { x: -sp * cy, y: -sp * sy, z: cp }
  const distance = SPACE3D_CAM_DISTANCE
  const camPos = v3Add(cam.target, v3Scale(camDir, distance))
  return { camPos, camDir, forward, right, up, distance }
}

export type ProjectedPoint = {
  x: number
  y: number
  /** Khoảng cách theo trục nhìn từ camera (nhỏ hơn = gần hơn). */
  depth: number
  /** Hệ số tỉ lệ màn hình (px / đơn vị Oxyz) tại độ sâu này. */
  scale: number
  visible: boolean
}

export function projectPoint3D(
  p: Vec3,
  cam: Space3DCamera,
  width: number,
  height: number,
  basis?: CameraBasis,
): ProjectedPoint {
  const b = basis ?? cameraBasis(cam)
  const rel = v3Sub(p, cam.target)
  const rx = v3Dot(rel, b.right)
  const ry = v3Dot(rel, b.up)
  const depth = b.distance - v3Dot(rel, b.camDir)
  const cx = width * 0.5
  const cy = height * 0.54
  if (cam.projection === 'ortho') {
    const scale = cam.zoom
    return {
      x: cx + rx * scale,
      y: cy - ry * scale,
      depth,
      scale,
      visible: true,
    }
  }
  if (depth <= 0.45) {
    const clamped = 0.45
    const scale = (cam.zoom * b.distance) / clamped
    return {
      x: cx + rx * scale,
      y: cy - ry * scale,
      depth,
      scale,
      visible: false,
    }
  }
  const scale = (cam.zoom * b.distance) / depth
  return {
    x: cx + rx * scale,
    y: cy - ry * scale,
    depth,
    scale,
    visible: true,
  }
}

export type Ray3D = {
  origin: Vec3
  dir: Vec3
}

/** Tia từ điểm màn hình (sx, sy) đi vào không gian 3D Oxyz (nghịch đảo chính xác của projectPoint3D). */
export function screenToRay3D(
  sx: number,
  sy: number,
  cam: Space3DCamera,
  width: number,
  height: number,
  basis?: CameraBasis,
): Ray3D {
  const b = basis ?? cameraBasis(cam)
  const cx = width * 0.5
  const cy = height * 0.54
  if (cam.projection === 'ortho') {
    const u = (sx - cx) / Math.max(1, cam.zoom)
    const v = (cy - sy) / Math.max(1, cam.zoom)
    const origin = v3Add(
      v3Add(cam.target, v3Scale(b.camDir, b.distance)),
      v3Add(v3Scale(b.right, u), v3Scale(b.up, v)),
    )
    return { origin, dir: b.forward }
  }
  const denom = Math.max(1, cam.zoom * b.distance)
  const u = (sx - cx) / denom
  const v = (cy - sy) / denom
  const rawDir = v3Add(v3Add(b.forward, v3Scale(b.right, u)), v3Scale(b.up, v))
  return { origin: b.camPos, dir: v3Norm(rawDir) }
}

/** Giao điểm của tia 3D với mặt phẳng (point, normal). */
export function intersectRayPlane(ray: Ray3D, planePoint: Vec3, planeNormal: Vec3): Vec3 | null {
  const denom = v3Dot(ray.dir, planeNormal)
  if (Math.abs(denom) < 1e-6) return null
  const t = v3Dot(v3Sub(planePoint, ray.origin), planeNormal) / denom
  if (t < 0.05) return null
  return v3Add(ray.origin, v3Scale(ray.dir, t))
}

export function workplanePlane(
  workplane: Space3DWorkplane,
  offset: number,
  cam: Space3DCamera,
  basis?: CameraBasis,
  frameOrigin: Vec3 = { x: 0, y: 0, z: 0 },
): { point: Vec3; normal: Vec3 } {
  if (workplane === 'xy') return { point: { x: frameOrigin.x, y: frameOrigin.y, z: frameOrigin.z + offset }, normal: { x: 0, y: 0, z: 1 } }
  if (workplane === 'xz') return { point: { x: frameOrigin.x, y: frameOrigin.y + offset, z: frameOrigin.z }, normal: { x: 0, y: 1, z: 0 } }
  if (workplane === 'yz') return { point: { x: frameOrigin.x + offset, y: frameOrigin.y, z: frameOrigin.z }, normal: { x: 1, y: 0, z: 0 } }
  const b = basis ?? cameraBasis(cam)
  return { point: v3Add(cam.target, v3Scale(b.camDir, offset)), normal: b.camDir }
}

/** Chiếu điểm màn hình xuống mặt phẳng vẽ hiện hành (giới hạn bán kính an toàn quanh tâm hệ trục để tránh nhảy vô cực ở chân trời). */
export function screenToWorkplane3D(
  sx: number,
  sy: number,
  cam: Space3DCamera,
  width: number,
  height: number,
  workplane: Space3DWorkplane,
  offset: number,
  snapGrid = false,
  frameOrigin: Vec3 = { x: 0, y: 0, z: 0 },
): Vec3 | null {
  const b = cameraBasis(cam)
  const ray = screenToRay3D(sx, sy, cam, width, height, b)
  const plane = workplanePlane(workplane, offset, cam, b, frameOrigin)
  let hit = intersectRayPlane(ray, plane.point, plane.normal)
  if (!hit || Math.hypot(hit.x - cam.target.x, hit.y - cam.target.y, hit.z - cam.target.z) > 32) {
    // Fallback sang mặt phẳng vuông góc camera đi qua tâm quay nếu góc nhìn quá sát mặt phẳng vẽ
    hit = intersectRayPlane(ray, cam.target, b.camDir)
  }
  if (!hit) return null
  const clamped: Vec3 = {
    x: Math.max(frameOrigin.x - 18, Math.min(frameOrigin.x + 18, hit.x)),
    y: Math.max(frameOrigin.y - 18, Math.min(frameOrigin.y + 18, hit.y)),
    z: Math.max(frameOrigin.z - 18, Math.min(frameOrigin.z + 18, hit.z)),
  }
  if (!snapGrid) return clamped
  const step = 0.5
  const r = (n: number, base: number) => base + Math.round((n - base) / step) * step
  if (workplane === 'xy') return { x: r(clamped.x, frameOrigin.x), y: r(clamped.y, frameOrigin.y), z: frameOrigin.z + offset }
  if (workplane === 'xz') return { x: r(clamped.x, frameOrigin.x), y: frameOrigin.y + offset, z: r(clamped.z, frameOrigin.z) }
  if (workplane === 'yz') return { x: frameOrigin.x + offset, y: r(clamped.y, frameOrigin.y), z: r(clamped.z, frameOrigin.z) }
  return { x: r(clamped.x, frameOrigin.x), y: r(clamped.y, frameOrigin.y), z: r(clamped.z, frameOrigin.z) }
}

export type SnapCandidate3D = {
  pos: Vec3
  label?: string
  kind: 'vertex' | 'midpoint' | 'origin' | 'point'
}

export function findNearestSnap3D(
  sx: number,
  sy: number,
  candidates: SnapCandidate3D[],
  cam: Space3DCamera,
  width: number,
  height: number,
  radiusPx = 18,
): (SnapCandidate3D & { screenX: number; screenY: number; distPx: number }) | null {
  const b = cameraBasis(cam)
  let best: (SnapCandidate3D & { screenX: number; screenY: number; distPx: number }) | null = null
  for (const item of candidates) {
    const p = projectPoint3D(item.pos, cam, width, height, b)
    if (!p.visible) continue
    const d = Math.hypot(p.x - sx, p.y - sy)
    if (d > radiusPx) continue
    // Ưu tiên đỉnh/điểm hơn trung điểm khi gần ngang nhau
    const bonus = item.kind === 'midpoint' ? 3 : 0
    if (!best || d + bonus < best.distPx + (best.kind === 'midpoint' ? 3 : 0)) {
      best = { ...item, screenX: p.x, screenY: p.y, distPx: d }
    }
  }
  return best
}

/**
 * Cắt một đa diện lồi (danh sách đỉnh + mặt) bởi mặt phẳng n · p + d = 0.
 * Trả về đa giác thiết diện đã sắp xếp ngược chiều kim đồng hồ quanh vectơ pháp tuyến `n`.
 */
export function clipPolyhedronByPlane(
  vertices: Vec3[],
  edges: [number, number][],
  normal: Vec3,
  d: number,
): Vec3[] {
  const n = v3Norm(normal)
  const signed = vertices.map((v) => v3Dot(n, v) + d)
  const raw: Vec3[] = []
  const eps = 1e-5
  for (const [ia, ib] of edges) {
    const va = vertices[ia]
    const vb = vertices[ib]
    if (!va || !vb) continue
    const sa = signed[ia]
    const sb = signed[ib]
    if (Math.abs(sa) <= eps) raw.push(va)
    if (Math.abs(sb) <= eps) raw.push(vb)
    if ((sa > eps && sb < -eps) || (sa < -eps && sb > eps)) {
      const t = sa / (sa - sb)
      raw.push(v3Lerp(va, vb, t))
    }
  }
  // Lọc điểm trùng nhau
  const unique: Vec3[] = []
  for (const p of raw) {
    if (!unique.some((q) => v3Dist(p, q) < 1e-3)) unique.push(p)
  }
  if (unique.length < 3) return []
  const centroid = v3Scale(
    unique.reduce((acc, p) => v3Add(acc, p), { x: 0, y: 0, z: 0 }),
    1 / unique.length,
  )
  const ref = Math.abs(n.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 }
  const uAxis = v3Norm(v3Cross(ref, n))
  const vAxis = v3Cross(n, uAxis)
  return unique.slice().sort((a, b) => {
    const da = v3Sub(a, centroid)
    const db = v3Sub(b, centroid)
    return Math.atan2(v3Dot(da, vAxis), v3Dot(da, uAxis)) - Math.atan2(v3Dot(db, vAxis), v3Dot(db, uAxis))
  })
}

export function polygonArea3D(pts: Vec3[]): number {
  if (pts.length < 3) return 0
  const o = pts[0]
  let total = { x: 0, y: 0, z: 0 }
  for (let i = 1; i < pts.length - 1; i += 1) {
    const c = v3Cross(v3Sub(pts[i], o), v3Sub(pts[i + 1], o))
    total = v3Add(total, c)
  }
  return v3Len(total) * 0.5
}

export function formatCoord3D(p: Vec3): string {
  const f = (n: number) => {
    const r = Math.round(n * 10) / 10
    return Math.abs(r) < 1e-6 ? '0' : String(r)
  }
  return `(${f(p.x)}; ${f(p.y)}; ${f(p.z)})`
}

export function pointToSegment2D(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-8) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Tạo tên đỉnh tiếp theo chuẩn Hình học không gian (A, B, C, D, M, N, P, Q, S, H, K, I, E, F...). */
const SPACE3D_VERTEX_ALPHABET = ['A', 'B', 'C', 'D', 'M', 'N', 'P', 'Q', 'S', 'H', 'K', 'I', 'E', 'F', 'G', 'J', 'L', 'R', 'T', 'U', 'V']

export function nextPoint3DLabel(existingLabels: string[]): string {
  const used = new Set(existingLabels.map((l) => l.trim().toUpperCase()))
  for (const ch of SPACE3D_VERTEX_ALPHABET) {
    if (!used.has(ch)) return ch
  }
  for (let idx = 1; idx < 99; idx += 1) {
    const candidate = `P${idx}`
    if (!used.has(candidate)) return candidate
  }
  return 'P'
}

export type Space3DMinimapBounds = {
  /** Trục ngang của bản đồ con là Oy (trái = -y, phải = +y, khớp hướng góc nhìn Oxyz chuẩn). */
  minY: number
  maxY: number
  /** Trục dọc của bản đồ con là Ox (trên = -x, dưới = +x, khớp hướng góc nhìn Oxyz chuẩn). */
  minX: number
  maxX: number
}

export type Space3DMinimapTransform = {
  centerY: number
  centerX: number
  scale: number
  mapW: number
  mapH: number
  bounds: Space3DMinimapBounds
}

/** Tính vùng bao toàn cảnh (Oxy) gồm mọi hệ trục Oxyz, vật thể 3D và tâm camera hiện tại. */
export function space3DMinimapBounds(state: Space3DState): Space3DMinimapBounds {
  const frames = getSpace3DFrames(state)
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity

  const include = (x: number, y: number, pad = 0) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    minX = Math.min(minX, x - pad)
    maxX = Math.max(maxX, x + pad)
    minY = Math.min(minY, y - pad)
    maxY = Math.max(maxY, y + pad)
  }

  for (const frame of frames) {
    include(frame.origin.x, frame.origin.y, 5.8 * space3DFrameScale(frame))
  }
  include(state.camera.target.x, state.camera.target.y, 4.5)

  for (const obj of state.objects) {
    if (obj.kind === 'point3d') {
      include(obj.pos.x, obj.pos.y, 0.8)
    } else if (obj.kind === 'segment3d') {
      include(obj.a.x, obj.a.y, 0.8)
      include(obj.b.x, obj.b.y, 0.8)
    } else if (obj.kind === 'vector3d') {
      include(obj.from.x, obj.from.y, 0.8)
      include(obj.to.x, obj.to.y, 0.8)
    } else if (obj.kind === 'stroke3d' || obj.kind === 'polygon3d') {
      for (const pt of obj.points) include(pt.x, pt.y, 0.8)
    } else if (obj.kind === 'solid3d') {
      include(obj.center.x, obj.center.y, Math.max(obj.a, obj.b) * 0.7 + 0.8)
    } else if (obj.kind === 'sphereEq3d') {
      include(obj.center.x, obj.center.y, obj.radius + 0.6)
    } else if (obj.kind === 'surface3d' || obj.kind === 'planeEq3d') {
      const fr = resolveSpace3DFrame(state, obj.frameId)
      include(fr.origin.x, fr.origin.y, obj.span * space3DFrameScale(fr) + 0.8)
    } else if (obj.kind === 'experiment3d' || obj.kind === 'curve3d') {
      const fr = resolveSpace3DFrame(state, obj.frameId)
      include(fr.origin.x, fr.origin.y, 4.8 * space3DFrameScale(fr))
    }
  }

  if (!Number.isFinite(minX)) {
    minX = -6
    maxX = 6
    minY = -6
    maxY = 6
  }
  const padX = Math.max(1.5, (maxX - minX) * 0.1)
  const padY = Math.max(1.5, (maxY - minY) * 0.1)
  return {
    minX: minX - padX,
    maxX: maxX + padX,
    minY: minY - padY,
    maxY: maxY + padY,
  }
}

export function computeSpace3DMinimapTransform(
  bounds: Space3DMinimapBounds,
  mapW: number,
  mapH: number,
  marginPx = 8,
): Space3DMinimapTransform {
  const usableW = Math.max(10, mapW - marginPx * 2)
  const usableH = Math.max(10, mapH - marginPx * 2)
  const worldW = Math.max(1, bounds.maxY - bounds.minY)
  const worldH = Math.max(1, bounds.maxX - bounds.minX)
  const scale = Math.min(usableW / worldW, usableH / worldH)
  return {
    centerY: (bounds.minY + bounds.maxY) / 2,
    centerX: (bounds.minX + bounds.maxX) / 2,
    scale,
    mapW,
    mapH,
    bounds,
  }
}

export function worldToMinimap3D(p: { x: number; y: number }, tf: Space3DMinimapTransform): { mx: number; my: number } {
  return {
    mx: tf.mapW / 2 + (p.y - tf.centerY) * tf.scale,
    my: tf.mapH / 2 + (p.x - tf.centerX) * tf.scale,
  }
}

export function minimapToWorld3D(mx: number, my: number, tf: Space3DMinimapTransform): { x: number; y: number } {
  const s = Math.max(1e-6, tf.scale)
  return {
    y: tf.centerY + (mx - tf.mapW / 2) / s,
    x: tf.centerX + (my - tf.mapH / 2) / s,
  }
}

/** Tìm hệ trục Oxyz chứa điểm (x, y) trên mặt phẳng tổng (dùng khi bấm chọn trên bản đồ con). */
export function findSpace3DFrameAtXY(frames: readonly Space3DFrame[], x: number, y: number, halfSpan = 5.8): Space3DFrame | null {
  let best: { frame: Space3DFrame; dist: number } | null = null
  for (const frame of frames) {
    const reach = halfSpan * space3DFrameScale(frame)
    if (Math.abs(x - frame.origin.x) <= reach && Math.abs(y - frame.origin.y) <= reach) {
      const d = Math.hypot(x - frame.origin.x, y - frame.origin.y)
      if (!best || d < best.dist) best = { frame, dist: d }
    }
  }
  return best?.frame ?? null
}

/**
 * Tìm hệ trục Oxyz được bấm trúng trên canvas bản đồ con theo tọa độ pixel (mx, my).
 * Bảo đảm bấm chính xác ngay cả khi có nhiều hệ trục xa nhau làm ô thu nhỏ trên bản đồ con còn nhỏ.
 */
export function findSpace3DFrameAtMinimapPx(
  frames: readonly Space3DFrame[],
  mx: number,
  my: number,
  tf: Space3DMinimapTransform,
  minHalfPx = 16,
): Space3DFrame | null {
  let best: { frame: Space3DFrame; dist: number } | null = null
  for (const frame of frames) {
    const c = worldToMinimap3D(frame.origin, tf)
    const halfPx = Math.max(minHalfPx, 5.2 * space3DFrameScale(frame) * tf.scale + 4)
    if (Math.abs(mx - c.mx) <= halfPx && Math.abs(my - c.my) <= halfPx) {
      const d = Math.hypot(mx - c.mx, my - c.my)
      if (!best || d < best.dist) best = { frame, dist: d }
    }
  }
  return best?.frame ?? null
}

/**
 * Tính góc nhìn 3D tiêu chuẩn dễ quan sát nhất (căn giữa hệ trục + toàn bộ hình vẽ/thí nghiệm trong hệ trục,
 * góc nhìn phối cảnh chuẩn SGK Oxyz: Ox tiến trái, Oy tiến phải, Oz thẳng đứng, thu phóng vừa khung).
 */
export function standardCameraForFrame3D(
  state: Space3DState,
  frame: Space3DFrame,
  viewportW = 900,
  viewportH = 620,
): Space3DCamera {
  const frames = getSpace3DFrames(state)
  const mainId = frames[0]?.id ?? frame.id
  const s = space3DFrameScale(frame)
  const o = frame.origin

  let minX = o.x - 4.4 * s
  let maxX = o.x + 4.8 * s
  let minY = o.y - 4.4 * s
  let maxY = o.y + 4.8 * s
  let minZ = o.z
  let maxZ = o.z + 3.2 * s
  let hasObjects = false
  let objMinZ = Infinity
  let objMaxZ = -Infinity

  const includePt = (p: Vec3) => {
    hasObjects = true
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
    if (p.z < minZ) minZ = p.z
    if (p.z > maxZ) maxZ = p.z
    if (p.z < objMinZ) objMinZ = p.z
    if (p.z > objMaxZ) objMaxZ = p.z
  }

  for (const obj of state.objects) {
    const ownerId = obj.frameId ?? mainId
    if (ownerId !== frame.id) continue
    if (obj.kind === 'point3d') {
      includePt(obj.pos)
    } else if (obj.kind === 'segment3d') {
      includePt(obj.a)
      includePt(obj.b)
    } else if (obj.kind === 'vector3d') {
      includePt(obj.from)
      includePt(obj.to)
    } else if (obj.kind === 'stroke3d' || obj.kind === 'polygon3d' || obj.kind === 'dim3d') {
      for (const pt of obj.points) includePt(pt)
    } else if (obj.kind === 'solid3d') {
      const ha = obj.a * 0.5
      const hb = obj.b * 0.5
      includePt(v3(obj.center.x - ha, obj.center.y - hb, obj.center.z))
      includePt(v3(obj.center.x + ha, obj.center.y + hb, obj.center.z + obj.h))
    } else if (obj.kind === 'sphereEq3d') {
      const r = obj.radius
      includePt(v3(obj.center.x - r, obj.center.y - r, obj.center.z - r))
      includePt(v3(obj.center.x + r, obj.center.y + r, obj.center.z + r))
    } else if (obj.kind === 'surface3d' || obj.kind === 'planeEq3d') {
      const r = obj.span * s
      includePt(v3(o.x - r, o.y - r, o.z))
      includePt(v3(o.x + r, o.y + r, o.z + 3.2 * s))
    } else if (obj.kind === 'experiment3d' || obj.kind === 'curve3d') {
      const r = 4.2 * s
      includePt(v3(o.x - r, o.y - r, o.z))
      includePt(v3(o.x + r, o.y + r, o.z + 3.8 * s))
    }
  }

  // Giữ tâm nhìn bám sát gốc hệ trục & cao độ trung tâm vật thể để hình nằm cân đối ngay giữa màn hình
  const targetZ = hasObjects && Number.isFinite(objMinZ) && Number.isFinite(objMaxZ)
    ? Math.max(o.z + 0.4 * s, Math.min(o.z + 4.8 * s, (objMinZ + objMaxZ) * 0.5))
    : o.z + DEFAULT_SPACE3D_CAMERA.target.z * s

  const spanXY = Math.max(maxX - minX, maxY - minY)
  const spanZ = Math.max(3.2 * s, maxZ - minZ)
  const radius = Math.max(5.2 * s, Math.hypot(spanXY * 0.48, spanZ * 0.52))
  const minDim = Math.max(240, Math.min(viewportW, viewportH))
  const fittedZoom = (minDim * 0.43) / radius
  const standardZoom = Math.max(26, Math.min(78, Math.round(fittedZoom * 10) / 10))

  return {
    yaw: DEFAULT_SPACE3D_CAMERA.yaw,
    pitch: DEFAULT_SPACE3D_CAMERA.pitch,
    zoom: standardZoom,
    target: { x: o.x, y: o.y, z: targetZ },
    projection: DEFAULT_SPACE3D_CAMERA.projection,
  }
}

/**
 * Tính gốc toạ độ mới khi người dùng cầm điểm mũi tên 8 hướng để kéo hệ trục trên màn hình.
 * - Góc nhìn bình thường / từ trên: kéo mượt 8 hướng trên mặt phẳng ngang z = startOrigin.z.
 * - Giữ Shift: nâng/hạ cao độ dọc trục Oz.
 * - Góc nhìn ngang (Trước / Cạnh) hoặc gần chân trời: kéo trực tiếp theo mặt phẳng màn hình.
 */
export function computeFrameDragOrigin3D(
  startOrigin: Vec3,
  startScreen: { x: number; y: number },
  curScreen: { x: number; y: number },
  cam: Space3DCamera,
  width: number,
  height: number,
  verticalOnly = false,
): Vec3 {
  const round1 = (n: number) => Math.round(n * 10) / 10
  const b = cameraBasis(cam)
  const originProj = projectPoint3D(startOrigin, cam, width, height, b)
  const pxPerUnit = Math.max(12, originProj.scale)

  if (verticalOnly) {
    const dz = -(curScreen.y - startScreen.y) / pxPerUnit
    return {
      x: startOrigin.x,
      y: startOrigin.y,
      z: round1(Math.max(-60, Math.min(60, startOrigin.z + dz))),
    }
  }

  if (Math.abs(cam.pitch) >= 0.16) {
    const planeN: Vec3 = { x: 0, y: 0, z: 1 }
    const hit0 = intersectRayPlane(screenToRay3D(startScreen.x, startScreen.y, cam, width, height, b), startOrigin, planeN)
    const hit1 = intersectRayPlane(screenToRay3D(curScreen.x, curScreen.y, cam, width, height, b), startOrigin, planeN)
    if (hit0 && hit1 && v3Dist(hit0, hit1) < 90) {
      return {
        x: round1(Math.max(-240, Math.min(240, startOrigin.x + (hit1.x - hit0.x)))),
        y: round1(Math.max(-240, Math.min(240, startOrigin.y + (hit1.y - hit0.y)))),
        z: startOrigin.z,
      }
    }
  }

  const dx = (curScreen.x - startScreen.x) / pxPerUnit
  const dy = -(curScreen.y - startScreen.y) / pxPerUnit
  const delta = v3Add(v3Scale(b.right, dx), v3Scale(b.up, dy))
  return {
    x: round1(Math.max(-240, Math.min(240, startOrigin.x + delta.x))),
    y: round1(Math.max(-240, Math.min(240, startOrigin.y + delta.y))),
    z: round1(Math.max(-60, Math.min(60, startOrigin.z + delta.z))),
  }
}

export type Space3DEdgeCandidate = {
  id: string
  a: Vec3
  b: Vec3
  label?: string
  sourceKind: 'segment3d' | 'vector3d' | 'solid3d' | 'polygon3d' | 'experiment3d' | 'axis'
  frameId?: string
}

/** Điểm gần nhất trên đoạn thẳng 3D [a, b] so với điểm p. */
export function pointToSegment3D(p: Vec3, a: Vec3, b: Vec3): { dist: number; t: number; closest: Vec3 } {
  const ab = v3Sub(b, a)
  const lenSq = v3Dot(ab, ab)
  if (lenSq < 1e-10) return { dist: v3Dist(p, a), t: 0, closest: a }
  const t = Math.max(0, Math.min(1, v3Dot(v3Sub(p, a), ab) / lenSq))
  const closest = v3Add(a, v3Scale(ab, t))
  return { dist: v3Dist(p, closest), t, closest }
}

/** Điểm gần nhất trên đoạn thẳng 3D [a, b] tới tia nhìn camera (dùng để bắt điểm trực tiếp trên cạnh 3D). */
export function closestPointRayToSegment3D(
  ray: Ray3D,
  a: Vec3,
  b: Vec3,
): { point: Vec3; t: number; rayT: number; dist: number } | null {
  const u = v3Norm(ray.dir)
  const v = v3Sub(b, a)
  const lenSq = v3Dot(v, v)
  if (lenSq < 1e-10) return null
  const w0 = v3Sub(ray.origin, a)
  const bDot = v3Dot(u, v)
  const cDot = lenSq
  const dDot = v3Dot(u, w0)
  const eDot = v3Dot(v, w0)
  const denom = cDot - bDot * bDot
  let rayT: number
  let segT: number
  if (denom < 1e-8) {
    segT = 0
    rayT = Math.max(0.05, -dDot)
  } else {
    segT = (eDot - bDot * dDot) / denom
    segT = Math.max(0, Math.min(1, segT))
    rayT = v3Dot(v3Sub(v3Add(a, v3Scale(v, segT)), ray.origin), u)
    if (rayT < 0.05) return null
  }
  const pRay = v3Add(ray.origin, v3Scale(u, rayT))
  const pSeg = v3Add(a, v3Scale(v, segT))
  return { point: pSeg, t: segT, rayT, dist: v3Dist(pRay, pSeg) }
}

/** Kiểm tra điểm 2D (px, py) có nằm trong đa giác 2D hay không (ray casting). */
export function pointInPolygon2D(px: number, py: number, poly: readonly { x: number; y: number }[]): boolean {
  if (poly.length < 3) return false
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const xi = poly[i].x
    const yi = poly[i].y
    const xj = poly[j].x
    const yj = poly[j].y
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

/**
 * Nhận diện nét vẽ tay 3D là đoạn thẳng (tương tự bảng phẳng 2D):
 * kiểm tra độ dài dây cung, tỉ lệ chiều dài đường đi và sai số RMS vuông góc trong không gian 3D.
 */
export function recognizeStraightStroke3D(
  points: readonly Vec3[],
  opts?: { minChord?: number; maxRmsRatio?: number; maxPathRatio?: number },
): { a: Vec3; b: Vec3; chord: number; rms: number } | null {
  if (!Array.isArray(points) || points.length < 2) return null
  const a = points[0]
  const b = points[points.length - 1]
  const chord = v3Dist(a, b)
  const minChord = opts?.minChord ?? 0.24
  if (chord < minChord) return null

  let pathLen = 0
  let sumSq = 0
  let maxDev = 0
  for (let i = 0; i < points.length; i += 1) {
    if (i > 0) pathLen += v3Dist(points[i - 1], points[i])
    const d = pointToSegment3D(points[i], a, b).dist
    sumSq += d * d
    if (d > maxDev) maxDev = d
  }
  const maxPathRatio = opts?.maxPathRatio ?? 1.32
  if (pathLen > chord * maxPathRatio) return null

  const rms = Math.sqrt(sumSq / points.length)
  const maxRmsRatio = opts?.maxRmsRatio ?? 0.068
  if (rms / chord > maxRmsRatio) return null
  if (maxDev / chord > maxRmsRatio * 2.4) return null

  return { a, b, chord, rms }
}

/**
 * Ghim 2 đầu đoạn thẳng 3D vào đỉnh/trung điểm hoặc cạnh 3D gần nhất (giữ các cạnh nối khít như bảng phẳng).
 */
export function pinLineEnds3D(
  a: Vec3,
  b: Vec3,
  vertices: readonly SnapCandidate3D[],
  edges: readonly Space3DEdgeCandidate[],
  opts?: { vertexRadius?: number; edgeRadius?: number },
): [Vec3, Vec3] {
  const chord = v3Dist(a, b)
  if (chord < 1e-4) return [a, b]
  const vRad = Math.min(opts?.vertexRadius ?? 0.36, chord * 0.34)
  const eRad = Math.min(opts?.edgeRadius ?? 0.26, chord * 0.26)

  const pinOne = (pt: Vec3): Vec3 => {
    let bestV: { pos: Vec3; score: number } | null = null
    for (const c of vertices) {
      const d = v3Dist(pt, c.pos)
      if (d > vRad) continue
      const penalty = c.kind === 'midpoint' ? 0.05 : 0
      if (!bestV || d + penalty < bestV.score) {
        bestV = { pos: c.pos, score: d + penalty }
      }
    }
    if (bestV) return bestV.pos

    let bestE: { pos: Vec3; dist: number } | null = null
    for (const e of edges) {
      const hit = pointToSegment3D(pt, e.a, e.b)
      if (hit.dist > eRad) continue
      if (!bestE || hit.dist < bestE.dist) {
        bestE = { pos: hit.closest, dist: hit.dist }
      }
    }
    return bestE ? bestE.pos : pt
  }

  const nextA = pinOne(a)
  const nextB = pinOne(b)
  if (v3Dist(nextA, nextB) < 0.08) return [a, b]
  return [nextA, nextB]
}

export type PlaneFromEdgesResult3D =
  | {
      ok: true
      relation: 'intersecting' | 'parallel'
      normal: Vec3
      d: number
      points: Vec3[]
      label: string
      intersection?: Vec3
    }
  | {
      ok: false
      reason: 'degenerate' | 'collinear' | 'skew'
    }

function derivePlaneLabelFromEdges(label1?: string, label2?: string, relation?: 'intersecting' | 'parallel'): string {
  const l1 = (label1 ?? '').trim()
  const l2 = (label2 ?? '').trim()
  if (l1 && l2) {
    // Đặc biệt cho hai trục tọa độ: Ox + Oy -> (Oxy), O₁x₁ + O₁z₁ -> (O₁x₁z₁)
    const axisRe = /^(O[₀-₉]*)([xyz][₀-₉]*)$/
    const m1 = l1.match(axisRe)
    const m2 = l2.match(axisRe)
    if (m1 && m2 && m1[1] === m2[1] && m1[2] !== m2[2]) {
      const axes = [m1[2], m2[2]].sort()
      return `(${m1[1]}${axes[0]}${axes[1]})`
    }
    // Cạnh hình đa diện dạng SA + SB -> (SAB), AB + CD -> (ABCD)
    const tokRe = /[A-Z][₀-₉0-9']*/g
    const t1 = l1.match(tokRe)
    const t2 = l2.match(tokRe)
    if (t1 && t2 && t1.join('') === l1 && t2.join('') === l2) {
      const merged: string[] = []
      for (const t of [...t1, ...t2]) {
        if (!merged.includes(t)) merged.push(t)
      }
      if (merged.length >= 3 && merged.length <= 5) {
        return `(${merged.join('')})`
      }
    }
    return relation === 'parallel' ? `mp(${l1} // ${l2})` : `mp(${l1}, ${l2})`
  }
  return relation === 'parallel' ? 'mp (//)' : 'mp (P)'
}

function convexHull2D(pts: { u: number; v: number; p: Vec3 }[]): { u: number; v: number; p: Vec3 }[] {
  if (pts.length <= 3) return pts
  const sorted = pts.slice().sort((a, b) => (Math.abs(a.u - b.u) > 1e-6 ? a.u - b.u : a.v - b.v))
  const cross = (o: { u: number; v: number }, a: { u: number; v: number }, b: { u: number; v: number }) =>
    (a.u - o.u) * (b.v - o.v) - (a.v - o.v) * (b.u - o.u)
  const lower: typeof sorted = []
  for (const pt of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 1e-6) {
      lower.pop()
    }
    lower.push(pt)
  }
  const upper: typeof sorted = []
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const pt = sorted[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 1e-6) {
      upper.pop()
    }
    upper.push(pt)
  }
  lower.pop()
  upper.pop()
  return [...lower, ...upper]
}

/**
 * Xác định mặt phẳng 3D duy nhất từ 2 cạnh / 2 đường thẳng:
 * - Hai cạnh cắt nhau (chung đỉnh, cắt nhau trực tiếp hoặc cắt nhau khi kéo dài cùng mặt phẳng) -> tự xác định mặt phẳng.
 * - Hai đường thẳng song song phân biệt -> tự xác định mặt phẳng.
 * - Trùng nhau hoặc chéo nhau -> trả về lý do lỗi rõ ràng.
 */
export function buildPlaneFromTwoEdges3D(
  e1: { a: Vec3; b: Vec3; label?: string },
  e2: { a: Vec3; b: Vec3; label?: string },
): PlaneFromEdgesResult3D {
  const d1 = v3Sub(e1.b, e1.a)
  const d2 = v3Sub(e2.b, e2.a)
  const len1 = v3Len(d1)
  const len2 = v3Len(d2)
  if (len1 < 1e-4 || len2 < 1e-4) return { ok: false, reason: 'degenerate' }

  const u1 = v3Scale(d1, 1 / len1)
  const u2 = v3Scale(d2, 1 / len2)
  const cross = v3Cross(u1, u2)
  const sinTheta = v3Len(cross)

  const projectOntoPlane = (pt: Vec3, origin: Vec3, normal: Vec3): Vec3 =>
    v3Sub(pt, v3Scale(normal, v3Dot(v3Sub(pt, origin), normal)))

  // Trường hợp 1: Hai đường thẳng song song (góc <= ~3.7°)
  if (sinTheta < 0.065) {
    const w = v3Sub(e2.a, e1.a)
    const wPerp = v3Sub(w, v3Scale(u1, v3Dot(w, u1)))
    const parDist = v3Len(wPerp)
    if (parDist < 0.12) return { ok: false, reason: 'collinear' }

    const normal = v3Norm(v3Cross(u1, wPerp))
    const p1a = e1.a
    const p1b = e1.b
    const p2a = projectOntoPlane(e2.a, p1a, normal)
    const p2b = projectOntoPlane(e2.b, p1a, normal)
    const sameDir = v3Dot(d1, d2) >= 0
    const quad = sameDir ? [p1a, p1b, p2b, p2a] : [p1a, p1b, p2a, p2b]
    if (polygonArea3D(quad) < 0.015) return { ok: false, reason: 'degenerate' }
    return {
      ok: true,
      relation: 'parallel',
      normal,
      d: -v3Dot(normal, p1a),
      points: quad,
      label: derivePlaneLabelFromEdges(e1.label, e2.label, 'parallel'),
    }
  }

  // Trường hợp 2: Hai đường thẳng không song song -> kiểm tra đồng phẳng (giao nhau) hay chéo nhau
  const normal = v3Scale(cross, 1 / sinTheta)
  const skewDist = Math.abs(v3Dot(v3Sub(e2.a, e1.a), normal))
  const coplanarTol = Math.max(0.22, 0.055 * Math.max(len1, len2))
  if (skewDist > coplanarTol) return { ok: false, reason: 'skew' }

  // Tính giao điểm I của hai đường thẳng trong không gian 3D
  const w0 = v3Sub(e1.a, e2.a)
  const bDot = v3Dot(u1, u2)
  const dDot = v3Dot(u1, w0)
  const eDot = v3Dot(u2, w0)
  const denom = Math.max(1e-8, 1 - bDot * bDot)
  const s = (bDot * eDot - dDot) / denom
  const t = (eDot - bDot * dDot) / denom
  const i1 = v3Add(e1.a, v3Scale(u1, s))
  const i2 = v3Add(e2.a, v3Scale(u2, t))
  const intersection = v3Mid(i1, i2)

  // Gom các điểm đại diện trên mặt phẳng để dựng đa giác bao lồi mượt nhất
  const candidates: Vec3[] = [
    projectOntoPlane(e1.a, intersection, normal),
    projectOntoPlane(e1.b, intersection, normal),
    projectOntoPlane(e2.a, intersection, normal),
    projectOntoPlane(e2.b, intersection, normal),
  ]
  const maxSpan = Math.max(len1, len2)
  const iOnSegs = s >= -0.08 && s <= len1 + 0.08 && t >= -0.08 && t <= len2 + 0.08
  if (iOnSegs || v3Dist(intersection, e1.a) <= maxSpan * 3.2) {
    candidates.push(intersection)
  }

  const unique: Vec3[] = []
  for (const pt of candidates) {
    if (!unique.some((q) => v3Dist(pt, q) < 0.04)) unique.push(pt)
  }
  if (unique.length < 3) return { ok: false, reason: 'degenerate' }

  const ref = Math.abs(normal.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 }
  const uAxis = v3Norm(v3Cross(ref, normal))
  const vAxis = v3Cross(normal, uAxis)
  const projected2D = unique.map((p) => {
    const rel = v3Sub(p, intersection)
    return { u: v3Dot(rel, uAxis), v: v3Dot(rel, vAxis), p }
  })
  const hull = convexHull2D(projected2D).map((item) => item.p)
  if (hull.length < 3 || polygonArea3D(hull) < 0.015) return { ok: false, reason: 'degenerate' }

  return {
    ok: true,
    relation: 'intersecting',
    normal,
    d: -v3Dot(normal, intersection),
    points: hull,
    label: derivePlaneLabelFromEdges(e1.label, e2.label, 'intersecting'),
    intersection,
  }
}

export type Solid3DVolume =
  | {
      kind: 'polyhedron'
      /** Các mặt phẳng biên của đa diện lồi: pháp tuyến đơn vị hướng RA NGOÀI, `front = true` nếu mặt hướng về camera. */
      planes: { point: Vec3; normal: Vec3; front: boolean }[]
      boundsMin: Vec3
      boundsMax: Vec3
    }
  | {
      kind: 'sphere'
      center: Vec3
      r: number
    }
  | {
      kind: 'cone-frustum'
      center: Vec3
      rBottom: number
      rTop: number
      h: number
      bottomFront: boolean
      topFront: boolean
      camPos: Vec3
      camDir: Vec3
      ortho: boolean
    }

/**
 * Tìm khoảng tham số [t0, t1] ⊆ [0, 1] của đoạn thẳng P(t) = a + t(b - a) nằm BÊN TRONG khối 3D
 * (hoặc nằm trên mặt khuất phía sau khối theo góc nhìn hiện tại) để tự động vẽ nét đứt chuẩn SGK.
 * Đoạn nằm trên mặt thấy phía trước (front face) trả về null để giữ nét liền.
 */
export function clipSegmentToSolidVolume3D(a: Vec3, b: Vec3, vol: Solid3DVolume): [number, number] | null {
  const eps = 0.012
  if (vol.kind === 'polyhedron') {
    if (
      Math.max(a.x, b.x) < vol.boundsMin.x - eps
      || Math.min(a.x, b.x) > vol.boundsMax.x + eps
      || Math.max(a.y, b.y) < vol.boundsMin.y - eps
      || Math.min(a.y, b.y) > vol.boundsMax.y + eps
      || Math.max(a.z, b.z) < vol.boundsMin.z - eps
      || Math.min(a.z, b.z) > vol.boundsMax.z + eps
    ) {
      return null
    }
    let tMin = 0
    let tMax = 1
    for (const pl of vol.planes) {
      const sa = v3Dot(v3Sub(a, pl.point), pl.normal)
      const sb = v3Dot(v3Sub(b, pl.point), pl.normal)
      const denom = sb - sa
      if (Math.abs(sa) <= eps && Math.abs(sb) <= eps) {
        // Cả đoạn nằm trên mặt phẳng chứa mặt này: nếu là mặt thấy phía trước -> giữ nét liền
        if (pl.front) return null
        continue
      }
      if (Math.abs(denom) < 1e-8) {
        if (sa > eps) return null
        continue
      }
      const tHit = -sa / denom
      if (denom > 0) {
        tMax = Math.min(tMax, tHit)
      } else {
        tMin = Math.max(tMin, tHit)
      }
      if (tMin >= tMax - 1e-4) return null
    }
    if (tMax - tMin <= 1e-3) return null
    return [tMin, tMax]
  }

  if (vol.kind === 'sphere') {
    const r = vol.r
    if (
      Math.max(a.x, b.x) < vol.center.x - r - eps
      || Math.min(a.x, b.x) > vol.center.x + r + eps
      || Math.max(a.y, b.y) < vol.center.y - r - eps
      || Math.min(a.y, b.y) > vol.center.y + r + eps
      || Math.max(a.z, b.z) < vol.center.z - r - eps
      || Math.min(a.z, b.z) > vol.center.z + r + eps
    ) {
      return null
    }
    const d = v3Sub(b, a)
    const m = v3Sub(a, vol.center)
    const A = v3Dot(d, d)
    if (A < 1e-10) return v3Len(m) < r - 1e-3 ? [0, 1] : null
    const B = 2 * v3Dot(m, d)
    const C = v3Dot(m, m) - r * r
    const disc = B * B - 4 * A * C
    if (disc <= 1e-8) return null
    const sqrtD = Math.sqrt(disc)
    const t0 = Math.max(0, (-B - sqrtD) / (2 * A))
    const t1 = Math.min(1, (-B + sqrtD) / (2 * A))
    return t1 - t0 > 1e-3 ? [t0, t1] : null
  }

  // cone-frustum (bao gồm hình trụ, hình nón, hình nón cụt)
  const rMax = Math.max(vol.rBottom, vol.rTop)
  const z0 = vol.center.z
  const z1 = vol.center.z + vol.h
  if (
    Math.max(a.x, b.x) < vol.center.x - rMax - eps
    || Math.min(a.x, b.x) > vol.center.x + rMax + eps
    || Math.max(a.y, b.y) < vol.center.y - rMax - eps
    || Math.min(a.y, b.y) > vol.center.y + rMax + eps
    || Math.max(a.z, b.z) < z0 - eps
    || Math.min(a.z, b.z) > z1 + eps
  ) {
    return null
  }

  // Đoạn nằm hoàn toàn trên mặt đáy / nắp đang hướng về camera -> giữ nét liền
  if (Math.abs(a.z - z0) <= eps && Math.abs(b.z - z0) <= eps && vol.bottomFront) return null
  if (vol.rTop > 1e-4 && Math.abs(a.z - z1) <= eps && Math.abs(b.z - z1) <= eps && vol.topFront) return null

  let tMin = 0
  let tMax = 1
  const dz = b.z - a.z
  if (Math.abs(dz) < 1e-8) {
    if (a.z < z0 - eps || a.z > z1 + eps) return null
  } else {
    const ta = (z0 - a.z) / dz
    const tb = (z1 - a.z) / dz
    tMin = Math.max(tMin, Math.min(ta, tb))
    tMax = Math.min(tMax, Math.max(ta, tb))
  }
  if (tMin >= tMax - 1e-4) return null

  const dx = b.x - a.x
  const dy = b.y - a.y
  const mx = a.x - vol.center.x
  const my = a.y - vol.center.y
  const k = (vol.rTop - vol.rBottom) / Math.max(1e-6, vol.h)
  const r0 = vol.rBottom + k * (a.z - z0) + 1e-4
  const dr = k * dz
  const A = dx * dx + dy * dy - dr * dr
  const B = 2 * (mx * dx + my * dy - r0 * dr)
  const C = mx * mx + my * my - r0 * r0

  const evalF = (t: number) => A * t * t + B * t + C
  const cuts: number[] = [tMin, tMax]
  if (Math.abs(A) > 1e-9) {
    const disc = B * B - 4 * A * C
    if (disc > 0) {
      const s = Math.sqrt(disc)
      const r1 = (-B - s) / (2 * A)
      const r2 = (-B + s) / (2 * A)
      if (r1 > tMin + 1e-6 && r1 < tMax - 1e-6) cuts.push(r1)
      if (r2 > tMin + 1e-6 && r2 < tMax - 1e-6) cuts.push(r2)
    }
  } else if (Math.abs(B) > 1e-9) {
    const root = -C / B
    if (root > tMin + 1e-6 && root < tMax - 1e-6) cuts.push(root)
  }
  cuts.sort((p, q) => p - q)

  let u0 = Infinity
  let u1 = -Infinity
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const c0 = cuts[i]
    const c1 = cuts[i + 1]
    if (c1 - c0 <= 1e-5) continue
    if (evalF((c0 + c1) * 0.5) <= 1e-4) {
      u0 = Math.min(u0, c0)
      u1 = Math.max(u1, c1)
    }
  }
  if (!Number.isFinite(u0) || u1 - u0 <= 1e-3) return null

  // Nếu đoạn nằm sát trên đường sinh mặt xung quanh hướng về camera -> giữ nét liền
  const mid = v3Lerp(a, b, (u0 + u1) * 0.5)
  const rAtMid = vol.rBottom + k * (mid.z - z0)
  const distR = Math.hypot(mid.x - vol.center.x, mid.y - vol.center.y)
  if (mid.z > z0 + eps && mid.z < z1 - eps && Math.abs(distR - rAtMid) <= 0.015 && distR > 1e-4) {
    const nWall = v3Norm(v3((mid.x - vol.center.x) / distR, (mid.y - vol.center.y) / distR, -k))
    const toCam = vol.ortho ? vol.camDir : v3Sub(vol.camPos, mid)
    if (v3Dot(nWall, toCam) > 1e-4) return null
  }
  return [u0, u1]
}

/**
 * Chia một đoạn thẳng 3D [a, b] thành các phần ngoài khối (`insideSolid: false`)
 * và trong khối (`insideSolid: true`) dựa trên tất cả các khối 3D hiện có trong cảnh.
 */
export function splitSegmentBySolids3D(
  a: Vec3,
  b: Vec3,
  volumes: readonly Solid3DVolume[],
): { a: Vec3; b: Vec3; insideSolid: boolean }[] {
  if (volumes.length === 0 || v3Dist(a, b) < 1e-5) {
    return [{ a, b, insideSolid: false }]
  }
  const intervals: [number, number][] = []
  for (const vol of volumes) {
    const hit = clipSegmentToSolidVolume3D(a, b, vol)
    if (hit) intervals.push(hit)
  }
  if (intervals.length === 0) {
    return [{ a, b, insideSolid: false }]
  }
  intervals.sort((p, q) => p[0] - q[0])
  const merged: [number, number][] = []
  for (const iv of intervals) {
    const last = merged[merged.length - 1]
    if (!last || iv[0] > last[1] + 1e-3) {
      merged.push([iv[0], iv[1]])
    } else {
      last[1] = Math.max(last[1], iv[1])
    }
  }

  const out: { a: Vec3; b: Vec3; insideSolid: boolean }[] = []
  let cursor = 0
  for (const [t0, t1] of merged) {
    if (t0 - cursor > 1e-3) {
      out.push({ a: v3Lerp(a, b, cursor), b: v3Lerp(a, b, t0), insideSolid: false })
    }
    if (t1 - t0 > 1e-3) {
      out.push({ a: v3Lerp(a, b, t0), b: v3Lerp(a, b, t1), insideSolid: true })
    }
    cursor = Math.max(cursor, t1)
  }
  if (1 - cursor > 1e-3) {
    out.push({ a: v3Lerp(a, b, cursor), b, insideSolid: false })
  }
  return out.length > 0 ? out : [{ a, b, insideSolid: false }]
}

/** Tạo hệ cơ sở trực chuẩn (uAxis, vAxis, normal) trên một mặt phẳng 3D để đặt thước đo như trên mặt phẳng 2D. */
export function makeMeasurePlane3D(
  origin: Vec3,
  normalRaw: Vec3,
  label: string,
  preferredDir?: Vec3,
): Space3DMeasurePlane {
  const normal = v3Norm(normalRaw)
  let uAxis: Vec3 | null = null
  if (preferredDir) {
    const proj = v3Sub(preferredDir, v3Scale(normal, v3Dot(preferredDir, normal)))
    if (v3Len(proj) > 1e-5) uAxis = v3Norm(proj)
  }
  if (!uAxis) {
    // Ưu tiên trục u nằm ngang (song song Oxy) để thước thẳng hàng tự nhiên trong không gian
    const horiz = v3Cross({ x: 0, y: 0, z: 1 }, normal)
    if (v3Len(horiz) > 1e-4) {
      uAxis = v3Norm(horiz)
    } else {
      uAxis = { x: 1, y: 0, z: 0 }
    }
  }
  const vAxis = v3Norm(v3Cross(normal, uAxis))
  return { origin, uAxis, vAxis, normal, label }
}

/** Chuyển toạ độ 2D (u, v) trên mặt phẳng đo thành điểm 3D trong không gian Oxyz. */
export function plane2DToWorld3D(plane: Space3DMeasurePlane, u: number, v: number): Vec3 {
  return v3Add(plane.origin, v3Add(v3Scale(plane.uAxis, u), v3Scale(plane.vAxis, v)))
}

/** Chiếu điểm 3D lên hệ toạ độ 2D (u, v) của mặt phẳng đo kèm khoảng cách có dấu tới mặt phẳng. */
export function world3DToPlane2D(plane: Space3DMeasurePlane, p: Vec3): { u: number; v: number; signedDist: number } {
  const rel = v3Sub(p, plane.origin)
  return {
    u: v3Dot(rel, plane.uAxis),
    v: v3Dot(rel, plane.vAxis),
    signedDist: v3Dot(rel, plane.normal),
  }
}

/** Giao tia từ điểm màn hình (sx, sy) với mặt phẳng đo, trả về toạ độ 2D (u, v) chính xác trong mặt phẳng. */
export function screenToMeasurePlaneUV(
  sx: number,
  sy: number,
  plane: Space3DMeasurePlane,
  cam: Space3DCamera,
  width: number,
  height: number,
  basis?: CameraBasis,
): { u: number; v: number; world: Vec3 } | null {
  const b = basis ?? cameraBasis(cam)
  const ray = screenToRay3D(sx, sy, cam, width, height, b)
  const hit = intersectRayPlane(ray, plane.origin, plane.normal)
  if (!hit || v3Dist(hit, plane.origin) > 80) return null
  const uv = world3DToPlane2D(plane, hit)
  return { u: uv.u, v: uv.v, world: hit }
}

/** Xác định mặt phẳng 3D từ 3 điểm không thẳng hàng. */
export function buildPlaneFromThreePoints3D(
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  labels?: [string | undefined, string | undefined, string | undefined],
): { plane: Space3DMeasurePlane; previewPoints: Vec3[] } | null {
  const d1 = v3Sub(p2, p1)
  const d2 = v3Sub(p3, p1)
  const cross = v3Cross(d1, d2)
  if (v3Len(cross) < 0.02) return null
  const cleanLabels = labels?.map((l) => (l ?? '').trim()).filter(Boolean) ?? []
  const label = cleanLabels.length === 3 ? `(${cleanLabels.join('')})` : 'mp (3 điểm)'
  const plane = makeMeasurePlane3D(p1, cross, label, d1)
  return { plane, previewPoints: [p1, p2, p3] }
}

/** Xác định mặt phẳng 3D từ 1 đường thẳng (cạnh) và 1 điểm nằm ngoài đường thẳng đó. */
export function buildPlaneFromEdgeAndPoint3D(
  edge: { a: Vec3; b: Vec3; label?: string },
  pt: Vec3,
  ptLabel?: string,
): { plane: Space3DMeasurePlane; previewPoints: Vec3[] } | null {
  const d = v3Sub(edge.b, edge.a)
  const len = v3Len(d)
  if (len < 1e-4) return null
  const u = v3Scale(d, 1 / len)
  const w = v3Sub(pt, edge.a)
  const cross = v3Cross(u, w)
  if (v3Len(cross) < 0.1) return null
  const eLbl = (edge.label ?? '').trim()
  const pLbl = (ptLabel ?? '').trim()
  const label = eLbl && pLbl ? `(${pLbl}${eLbl})` : eLbl ? `mp(${eLbl}, điểm)` : 'mp (đường + điểm)'
  const plane = makeMeasurePlane3D(edge.a, cross, label, d)
  return { plane, previewPoints: [edge.a, edge.b, pt] }
}

/**
 * Xác định mặt phẳng 3D từ một cung tròn / đường tròn / nét cong đồng phẳng trong không gian
 * ("ví dụ cung tròn cũng xác định mặt phẳng").
 */
export function buildPlaneFromPlanarCurve3D(
  points: readonly Vec3[],
  label = 'Mặt cung tròn',
): { plane: Space3DMeasurePlane; previewPoints: Vec3[]; radius: number } | null {
  if (!Array.isArray(points) || points.length < 3) return null
  // Chọn 3 điểm tạo tam giác có diện tích lớn nhất để ổn định pháp tuyến tuyệt đối
  const p0 = points[0]
  let pFar = p0
  let maxD = 0
  for (const pt of points) {
    const d = v3Dist(p0, pt)
    if (d > maxD) {
      maxD = d
      pFar = pt
    }
  }
  if (maxD < 0.25) return null
  const dir = v3Norm(v3Sub(pFar, p0))
  let pThird = p0
  let maxCrossLen = 0
  let bestCross = v3(0, 0, 0)
  for (const pt of points) {
    const c = v3Cross(dir, v3Sub(pt, p0))
    const cl = v3Len(c)
    if (cl > maxCrossLen) {
      maxCrossLen = cl
      pThird = pt
      bestCross = c
    }
  }
  // Đường thẳng (không cong) thì không xác định mặt phẳng duy nhất
  if (maxCrossLen < Math.max(0.1, maxD * 0.06)) return null
  const normal = v3Norm(bestCross)
  // Kiểm tra đồng phẳng trên toàn bộ các điểm của cung / đường cong
  const tol = Math.max(0.18, maxD * 0.065)
  let sumX = 0
  let sumY = 0
  let sumZ = 0
  for (const pt of points) {
    const off = Math.abs(v3Dot(v3Sub(pt, p0), normal))
    if (off > tol) return null
    sumX += pt.x
    sumY += pt.y
    sumZ += pt.z
  }
  const centroid = v3(sumX / points.length, sumY / points.length, sumZ / points.length)
  // Chiếu tâm về đúng mặt phẳng
  const origin = v3Sub(centroid, v3Scale(normal, v3Dot(v3Sub(centroid, p0), normal)))
  const plane = makeMeasurePlane3D(origin, normal, label, v3Sub(pThird, origin))
  let avgR = 0
  for (const pt of points) avgR += v3Dist(pt, origin)
  avgR /= points.length
  const r = Math.max(0.8, Math.min(6, avgR))
  // Tạo đa giác xem trước trên mặt phẳng quanh tâm cung tròn
  const previewPoints: Vec3[] = []
  const segs = 28
  for (let i = 0; i < segs; i += 1) {
    const ang = (i / segs) * Math.PI * 2
    previewPoints.push(plane2DToWorld3D(plane, Math.cos(ang) * r, Math.sin(ang) * r))
  }
  return { plane, previewPoints, radius: r }
}

/** Khởi tạo một trong 5 loại thước 3D (thước thẳng, đo độ, êke 45°, êke 30°–60°, compa) đặt gọn trên mặt phẳng đo. */
export function createMeasureToolOnPlane3D(
  kind: Space3DMeasureToolKind,
  plane: Space3DMeasurePlane,
  opts?: { centerWorld?: Vec3; dirWorld?: Vec3; secondDirWorld?: Vec3; size?: number },
): Space3DMeasureTool {
  const centerUV = opts?.centerWorld ? world3DToPlane2D(plane, opts.centerWorld) : { u: 0, v: 0 }
  let angleDeg = 0
  if (opts?.dirWorld) {
    const du = v3Dot(opts.dirWorld, plane.uAxis)
    const dv = v3Dot(opts.dirWorld, plane.vAxis)
    if (Math.hypot(du, dv) > 1e-5) {
      angleDeg = (((Math.atan2(dv, du) * 180) / Math.PI) % 360 + 360) % 360
    }
  }
  let flipped = false
  const defaultSize =
    kind === 'protractor'
      ? 2.2
      : kind === 'compass'
        ? 2.0
        : kind === 'set-square-45'
          ? 3.2
          : kind === 'set-square-60'
            ? 3.6
            : 4.5
  const minSize = kind === 'length' ? 1.0 : 0.8
  const maxSize = kind === 'length' ? 14 : 9
  const size = opts?.size != null ? Math.max(minSize, Math.min(maxSize, opts.size)) : defaultSize
  let armDeg = kind === 'protractor' ? 60 : size

  if (kind === 'protractor' && opts?.secondDirWorld) {
    const su = v3Dot(opts.secondDirWorld, plane.uAxis)
    const sv = v3Dot(opts.secondDirWorld, plane.vAxis)
    if (Math.hypot(su, sv) > 1e-5) {
      const deg2 = (((Math.atan2(sv, su) * 180) / Math.PI) % 360 + 360) % 360
      const rel = (((deg2 - angleDeg) % 360) + 360) % 360
      if (rel <= 180) {
        flipped = false
        armDeg = Math.round(rel * 10) / 10
      } else {
        flipped = true
        armDeg = Math.round((360 - rel) * 10) / 10
      }
    }
  }

  return {
    kind,
    plane,
    posU: centerUV.u,
    posV: centerUV.v,
    angleDeg,
    size,
    armDeg,
    ...(flipped ? { flipped: true } : {}),
  }
}

export type MeasureToolGeometry3D = {
  center: Vec3
  /** Vectơ đơn vị dọc tia 0° trong mặt phẳng đo. */
  dir0: Vec3
  /** Vectơ đơn vị dọc tia 90° trong mặt phẳng đo (tính cả chiều lật `flipped`). */
  dir90: Vec3
  /** Vectơ đơn vị dọc kim đo độ (`armDeg`). */
  dirArm: Vec3
  /** Điểm đầu tia 0° (đầu kéo giãn thước / bán kính compa / cạnh dài êke). */
  tip0: Vec3
  /** Điểm đầu tia 180° của thước đo độ. */
  tip180: Vec3
  /** Đỉnh thứ 3 của êke (nằm trên tia 90°, chiều cao = size hoặc size / √3). */
  tipTop: Vec3
  /** Điểm đầu kim đo độ trên vòng cung (hoặc vạch đo trên thước kẻ). */
  tipArm: Vec3
  /** Vị trí tay xoay `RotatePivot` nằm trong mặt phẳng đo (giống bảng 2D). */
  rotatePivot: Vec3
  /** Điểm nối thanh dẫn tới `RotatePivot`. */
  rotateStem: Vec3
  /** Vị trí tay cầm di chuyển 4 hướng (đặt gọn phía ngoài thân thước để không vướng vạch đo). */
  movePos: Vec3
  /** Điểm nối thanh dẫn tới tay cầm di chuyển 4 hướng. */
  moveStem: Vec3
  /** Vị trí nút đóng `×` nằm trên góc thước (giống bảng 2D). */
  closePos: Vec3
  /** Độ dài thực đo được trên thước / bán kính compa / góc đo độ. */
  value: number
}

/** Tính toàn bộ các điểm, cạnh & tay cầm 3D thực tế của 5 loại thước nằm trong mặt phẳng đo. */
export function measureToolGeometry3D(tool: Space3DMeasureTool): MeasureToolGeometry3D {
  const { plane, posU, posV, angleDeg, size, armDeg, flipped } = tool
  const rad0 = (angleDeg * Math.PI) / 180
  const cos0 = Math.cos(rad0)
  const sin0 = Math.sin(rad0)
  const sign = flipped ? -1 : 1

  const center = plane2DToWorld3D(plane, posU, posV)
  const dir0 = v3Norm(v3Add(v3Scale(plane.uAxis, cos0), v3Scale(plane.vAxis, sin0)))
  const dir90 = v3Norm(v3Scale(v3Add(v3Scale(plane.uAxis, -sin0), v3Scale(plane.vAxis, cos0)), sign))
  const armRad = (Math.max(0, Math.min(180, armDeg)) * Math.PI) / 180
  const dirArm = v3Norm(v3Add(v3Scale(dir0, Math.cos(armRad)), v3Scale(dir90, Math.sin(armRad))))

  const tip0 = v3Add(center, v3Scale(dir0, size))
  const tip180 = v3Add(center, v3Scale(dir0, -size))
  const shortLen = tool.kind === 'set-square-60' ? size / Math.sqrt(3) : size
  const tipTop = v3Add(center, v3Scale(dir90, shortLen))
  const tipArm = tool.kind === 'protractor'
    ? v3Add(center, v3Scale(dirArm, size))
    : v3Add(center, v3Scale(dir0, Math.max(0, Math.min(size, armDeg))))

  // Vị trí tay xoay, tay cầm di chuyển 4 hướng (đặt hẳn bên ngoài thân thước) & nút đóng đồng nhất với bảng 2D
  const stripW = Math.max(0.48, Math.min(0.84, size * 0.14))
  let rotateStem = v3Add(center, v3Scale(dir0, Math.max(0.8, size * 0.72)))
  let rotatePivot = v3Add(center, v3Add(v3Scale(dir0, Math.max(1.1, size * 0.75)), v3Scale(dir90, 0.92)))
  let moveStem = v3Add(center, v3Add(v3Scale(dir0, size * 0.28), v3Scale(dir90, -stripW)))
  let movePos = v3Add(center, v3Add(v3Scale(dir0, size * 0.28), v3Scale(dir90, -(stripW + 0.72))))
  if (tool.kind === 'protractor') {
    rotateStem = v3Add(center, v3Scale(dir90, size))
    rotatePivot = v3Add(center, v3Scale(dir90, size + 0.72))
    moveStem = v3Add(center, v3Scale(dir0, -size))
    movePos = v3Add(center, v3Scale(dir0, -(size + 0.72)))
  } else if (tool.kind === 'compass') {
    rotateStem = v3Add(center, v3Scale(dir0, -size))
    rotatePivot = v3Add(center, v3Scale(dir0, -(size + 0.72)))
    moveStem = v3Add(center, v3Scale(dir90, size))
    movePos = v3Add(center, v3Scale(dir90, size + 0.72))
  } else if (tool.kind === 'set-square-45' || tool.kind === 'set-square-60') {
    const mid = v3Mid(tip0, tipTop)
    const outDir = v3Norm(v3Add(v3Scale(dir0, shortLen), v3Scale(dir90, size)))
    rotateStem = mid
    rotatePivot = v3Add(mid, v3Scale(outDir, 0.85))
    const cornerOut = v3Norm(v3Add(v3Scale(dir0, -1), v3Scale(dir90, -1)))
    moveStem = v3Add(center, v3Scale(cornerOut, 0.22))
    movePos = v3Add(center, v3Scale(cornerOut, 0.88))
  }

  const closePos = v3Add(tip0, v3Add(v3Scale(dir0, 0.45), v3Scale(dir90, 0.45)))

  return {
    center,
    dir0,
    dir90,
    dirArm,
    tip0,
    tip180,
    tipTop,
    tipArm,
    rotatePivot,
    rotateStem,
    movePos,
    moveStem,
    closePos,
    value: tool.kind === 'protractor' ? Math.max(0, Math.min(180, armDeg)) : size,
  }
}

/** Chiếu một điểm 3D lên mép thước hoặc vòng compa 3D (giống `projectOnRuler` của bảng phẳng 2D). */
export function projectOnRuler3D(
  tool: Space3DMeasureTool,
  point: Vec3,
  maxDist = 0.28,
): Vec3 | null {
  const uv = world3DToPlane2D(tool.plane, point)
  if (Math.abs(uv.signedDist) > maxDist) return null
  const onPlane = plane2DToWorld3D(tool.plane, uv.u, uv.v)
  const geom = measureToolGeometry3D(tool)

  if (tool.kind === 'compass') {
    const rel = v3Sub(onPlane, geom.center)
    const r = v3Len(rel)
    if (r < 1e-4 || Math.abs(r - tool.size) > maxDist) return null
    return v3Add(geom.center, v3Scale(rel, tool.size / r))
  }

  const edges: [Vec3, Vec3][] =
    tool.kind === 'length'
      ? [[geom.center, geom.tip0]]
      : tool.kind === 'protractor'
        ? [[geom.tip180, geom.tip0], [geom.center, geom.tipArm]]
        : [
            [geom.center, geom.tip0],
            [geom.center, geom.tipTop],
            [geom.tip0, geom.tipTop],
          ]

  let best: Vec3 | null = null
  let bestDist = maxDist
  for (const [a, b] of edges) {
    const ab = v3Sub(b, a)
    const len2 = v3Dot(ab, ab)
    if (len2 < 1e-6) continue
    const t = Math.max(0, Math.min(1, v3Dot(v3Sub(onPlane, a), ab) / len2))
    const q = v3Add(a, v3Scale(ab, t))
    const d = v3Dist(point, q)
    if (d <= bestDist) {
      bestDist = d
      best = q
    }
  }
  return best
}

/** Bắt điểm 2D (u, v) của tâm/đầu thước vào các đỉnh/trung điểm nằm TRÊN mặt phẳng đo. */
export function snapUVOnMeasurePlane3D(
  u: number,
  v: number,
  plane: Space3DMeasurePlane,
  candidates: readonly SnapCandidate3D[],
  radiusWorld = 0.28,
): { u: number; v: number; snapped: boolean; label?: string } {
  let best: { u: number; v: number; dist: number; label?: string } | null = null
  for (const c of candidates) {
    const proj = world3DToPlane2D(plane, c.pos)
    if (Math.abs(proj.signedDist) > 0.09) continue
    const d = Math.hypot(proj.u - u, proj.v - v)
    if (d > radiusWorld) continue
    const bonus = c.kind === 'midpoint' ? 0.04 : 0
    if (!best || d + bonus < best.dist) {
      best = { u: proj.u, v: proj.v, dist: d + bonus, label: c.label }
    }
  }
  return best ? { u: best.u, v: best.v, snapped: true, label: best.label } : { u, v, snapped: false }
}

/** Bắt góc của cạnh thước hoặc kim thước đo độ vào các cạnh/đỉnh nằm TRÊN mặt phẳng đo để đo góc chuẩn xác 0.1°. */
export function snapAngleOnMeasurePlane3D(
  centerU: number,
  centerV: number,
  rawDeg: number,
  plane: Space3DMeasurePlane,
  edges: readonly Space3DEdgeCandidate[],
  candidates: readonly SnapCandidate3D[],
  tolDeg = 4.5,
): number {
  const normDeg = (d: number) => ((d % 360) + 360) % 360
  const angDiff = (a: number, b: number) => {
    const diff = Math.abs(normDeg(a) - normDeg(b))
    return Math.min(diff, 360 - diff)
  }
  const target = normDeg(rawDeg)
  let bestDeg: number | null = null
  let bestDiff = tolDeg

  // 1. Bắt theo hướng các cạnh nằm trên mặt phẳng đi qua hoặc song song với tâm thước
  for (const e of edges) {
    const pa = world3DToPlane2D(plane, e.a)
    const pb = world3DToPlane2D(plane, e.b)
    if (Math.abs(pa.signedDist) > 0.1 || Math.abs(pb.signedDist) > 0.1) continue
    const du = pb.u - pa.u
    const dv = pb.v - pa.v
    if (Math.hypot(du, dv) < 1e-4) continue
    const degFwd = normDeg((Math.atan2(dv, du) * 180) / Math.PI)
    const degRev = normDeg(degFwd + 180)
    for (const cand of [degFwd, degRev]) {
      const diff = angDiff(target, cand)
      if (diff < bestDiff) {
        bestDiff = diff
        bestDeg = cand
      }
    }
  }
  // 2. Bắt theo tia từ tâm thước đi qua các đỉnh nằm trên mặt phẳng đo
  for (const c of candidates) {
    const p = world3DToPlane2D(plane, c.pos)
    if (Math.abs(p.signedDist) > 0.1) continue
    const du = p.u - centerU
    const dv = p.v - centerV
    if (Math.hypot(du, dv) < 0.12) continue
    const deg = normDeg((Math.atan2(dv, du) * 180) / Math.PI)
    const diff = angDiff(target, deg)
    if (diff < bestDiff) {
      bestDiff = diff
      bestDeg = deg
    }
  }
  if (bestDeg != null) return Math.round(bestDeg * 10) / 10
  // Nếu không gần cạnh nào, nhẹ nhàng hút vào bội số 15° khi rất sát (<= 1.8°)
  const nearest15 = Math.round(target / 15) * 15
  if (angDiff(target, nearest15) <= 1.8) return normDeg(nearest15)
  return Math.round(target * 10) / 10
}

/** Tính góc camera nhìn vuông góc thẳng vào mặt phẳng đo (giúp đo trực diện như trên bảng phẳng). */
export function cameraFacingMeasurePlane3D(plane: Space3DMeasurePlane, cam: Space3DCamera): Space3DCamera {
  const b = cameraBasis(cam)
  // Chọn phía pháp tuyến gần với hướng camera hiện tại nhất
  const n = v3Dot(plane.normal, b.camDir) >= 0 ? plane.normal : v3Scale(plane.normal, -1)
  const pitch = Math.max(-1.44, Math.min(1.44, Math.asin(Math.max(-1, Math.min(1, n.z)))))
  const horiz = Math.hypot(n.x, n.y)
  const yaw = horiz > 1e-4 ? Math.atan2(n.y, n.x) : cam.yaw
  return {
    ...cam,
    yaw,
    pitch,
    target: { ...plane.origin },
  }
}

export type DominantFrame3DResult = {
  frame: Space3DFrame
  /** Tâm xoay lý tưởng của hệ trục này (theo gốc tọa độ & cao độ trung tâm vật thể trong hệ trục). */
  pivot: Vec3
  score: number
}

/**
 * Xác định hệ trục tọa độ đang hiển thị nhiều nhất ở giữa màn hình để nhận làm hệ trục chính
 * và làm tâm xoay khi người dùng quay không gian 3D.
 */
export function findDominantCenterFrame3D(
  state: Space3DState,
  width: number,
  height: number,
): DominantFrame3DResult | null {
  const frames = getSpace3DFrames(state)
  if (frames.length === 0) return null
  const w = Math.max(1, width)
  const h = Math.max(1, height)
  const cam = state.camera
  const b = cameraBasis(cam)
  const proj = (p: Vec3) => projectPoint3D(p, cam, w, h, b)
  const mainId = frames[0].id

  // Gom các điểm đại diện của từng vật thể vào đúng hệ trục sở hữu
  const objPointsByFrame = new Map<string, Vec3[]>()
  for (const fr of frames) objPointsByFrame.set(fr.id, [])
  for (const obj of state.objects) {
    const ownerId = obj.frameId && objPointsByFrame.has(obj.frameId) ? obj.frameId : mainId
    const bucket = objPointsByFrame.get(ownerId)
    if (!bucket) continue
    if (obj.kind === 'point3d') {
      bucket.push(obj.pos)
    } else if (obj.kind === 'segment3d') {
      bucket.push(obj.a, obj.b)
    } else if (obj.kind === 'vector3d') {
      bucket.push(obj.from, obj.to)
    } else if (obj.kind === 'polygon3d') {
      for (const pt of obj.points) bucket.push(pt)
    } else if (obj.kind === 'stroke3d' && obj.points.length > 0) {
      bucket.push(obj.points[0], obj.points[Math.floor(obj.points.length / 2)], obj.points[obj.points.length - 1])
    } else if (obj.kind === 'solid3d') {
      const ha = obj.a * 0.5
      const hb = obj.b * 0.5
      bucket.push(
        obj.center,
        v3(obj.center.x - ha, obj.center.y - hb, obj.center.z),
        v3(obj.center.x + ha, obj.center.y + hb, obj.center.z),
        v3(obj.center.x - ha, obj.center.y - hb, obj.center.z + obj.h),
        v3(obj.center.x + ha, obj.center.y + hb, obj.center.z + obj.h),
      )
    } else if (obj.kind === 'sphereEq3d') {
      const r = obj.radius
      bucket.push(
        obj.center,
        v3(obj.center.x - r, obj.center.y, obj.center.z),
        v3(obj.center.x + r, obj.center.y, obj.center.z),
        v3(obj.center.x, obj.center.y - r, obj.center.z),
        v3(obj.center.x, obj.center.y + r, obj.center.z),
        v3(obj.center.x, obj.center.y, obj.center.z - r),
        v3(obj.center.x, obj.center.y, obj.center.z + r),
      )
    }
  }

  const cx = w * 0.5
  const cy = h * 0.54
  const diag = Math.hypot(w, h)
  const centerBox = { x0: w * 0.16, x1: w * 0.84, y0: h * 0.12, y1: h * 0.88 }
  const rectIntersectArea = (ax0: number, ay0: number, ax1: number, ay1: number, bx0: number, by0: number, bx1: number, by1: number) => {
    const ix = Math.max(0, Math.min(ax1, bx1) - Math.max(ax0, bx0))
    const iy = Math.max(0, Math.min(ay1, by1) - Math.max(ay0, by0))
    return ix * iy
  }

  let best: DominantFrame3DResult | null = null
  for (const frame of frames) {
    const s = space3DFrameScale(frame)
    const o = frame.origin
    const span = 4.6 * s
    const samples: Vec3[] = [
      o,
      v3(o.x - span, o.y - span, o.z),
      v3(o.x + span, o.y - span, o.z),
      v3(o.x + span, o.y + span, o.z),
      v3(o.x - span, o.y + span, o.z),
      v3(o.x, o.y, o.z + 4.5 * s),
    ]
    const extraPts = objPointsByFrame.get(frame.id) ?? []
    for (const pt of extraPts) samples.push(pt)

    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let visibleCount = 0
    for (const pt of samples) {
      const p = proj(pt)
      if (!p.visible) continue
      visibleCount += 1
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
    }

    // Tính cao độ tâm xoay dựa trên các vật thể của hệ trục (mặc định 0.8 * scale giống camera chuẩn)
    let pivotZ = o.z + 0.8 * s
    if (extraPts.length > 0) {
      let minZ = Infinity
      let maxZ = -Infinity
      for (const pt of extraPts) {
        if (pt.z < minZ) minZ = pt.z
        if (pt.z > maxZ) maxZ = pt.z
      }
      if (Number.isFinite(minZ) && Number.isFinite(maxZ)) {
        pivotZ = Math.max(o.z - 2 * s, Math.min(o.z + 4.5 * s, (minZ + maxZ) * 0.5))
      }
    }
    const pivot: Vec3 = { x: o.x, y: o.y, z: pivotZ }
    const pivotProj = proj(pivot)

    if (visibleCount === 0) {
      if (!best) best = { frame, pivot, score: -v3Dist(cam.target, pivot) }
      continue
    }

    const visibleArea = rectIntersectArea(minX, minY, maxX, maxY, 0, 0, w, h)
    const centerArea = rectIntersectArea(minX, minY, maxX, maxY, centerBox.x0, centerBox.y0, centerBox.x1, centerBox.y1)
    const normCenterDist = pivotProj.visible
      ? Math.hypot(pivotProj.x - cx, pivotProj.y - cy) / Math.max(1, diag)
      : 2.5
    const centerProximity = 1 / (1 + 3.2 * normCenterDist)
    const worldFocusBonus = 1 / (1 + 0.18 * v3Dist(cam.target, pivot))
    const viewportArea = w * h
    const score =
      centerArea * 2.4
      + visibleArea * 0.45
      + centerProximity * viewportArea * 0.18
      + worldFocusBonus * viewportArea * 0.04

    if (!best || score > best.score) {
      best = { frame, pivot, score }
    }
  }

  return best
}

/**
 * Xoay camera quanh tâm `pivot` của hệ trục chính, đồng thời kéo mượt `camera.target` về đúng `pivot`
 * khi người dùng kéo xoay để không bị giật hình ở thời điểm bắt đầu bấm chuột.
 */
export function orbitCameraTowardPivot3D(
  startTarget: Vec3,
  pivot: Vec3,
  nextYaw: number,
  nextPitch: number,
  zoom: number,
  projection: Space3DCamera['projection'],
  dragDistPx: number,
): Space3DCamera {
  const alpha = Math.max(0, Math.min(1, dragDistPx / 85))
  const ease = 1 - (1 - alpha) * (1 - alpha)
  return {
    yaw: nextYaw,
    pitch: Math.max(-1.45, Math.min(1.45, nextPitch)),
    zoom,
    target: v3Lerp(startTarget, pivot, ease),
    projection,
  }
}

/* ============================================================================
 * Công cụ đo kích thước CAD trong không gian 3D (tương đương toàn bộ 11 công cụ
 * Dim của bảng phẳng 2D: Nhanh, Thẳng, Song song, Góc, Chiều dài cung, Bán kính,
 * Đường kính, Bán kính gãy, Tọa độ, Tiếp tục, Đường gióng).
 * ============================================================================ */

export type Space3DDimChain = {
  mode: 'linear' | 'aligned'
  plane: Space3DMeasurePlane
  baseP1: Vec3
  p2: Vec3
  place: Vec3
  basePlace: Vec3
  stack: number
}

export type Space3DComposedDim = {
  dim: Space3DDimKind
  plane: Space3DMeasurePlane
  points: Vec3[]
  chain: Space3DDimChain | null
  textOverride?: string
}

export type Space3DCircleCandidate = {
  center: Vec3
  radius: number
  plane: Space3DMeasurePlane
  label?: string
}

function far3D(a: Vec3, b: Vec3): boolean {
  return v3Dist(a, b) >= 0.04
}

export function formatSpace3DMeasure(val: number): string {
  const abs = Math.abs(val)
  const rounded = Math.round(abs * 100) / 100
  if (Math.abs(rounded - Math.round(rounded)) < 1e-3) return String(Math.round(rounded))
  if (Math.abs(rounded * 10 - Math.round(rounded * 10)) < 1e-2) return rounded.toFixed(1)
  return rounded.toFixed(2)
}

export function formatSpace3DAngle(deg: number): string {
  const r = Math.round(Math.abs(deg) * 10) / 10
  return Math.abs(r - Math.round(r)) < 1e-3 ? `${Math.round(r)}°` : `${r.toFixed(1)}°`
}

export function linear3DIsHorizontal(plane: Space3DMeasurePlane, p1: Vec3, p2: Vec3, place: Vec3): boolean {
  const a = world3DToPlane2D(plane, p1)
  const b = world3DToPlane2D(plane, p2)
  const c = world3DToPlane2D(plane, place)
  const midU = (a.u + b.u) * 0.5
  const midV = (a.v + b.v) * 0.5
  return Math.abs(c.v - midV) >= Math.abs(c.u - midU)
}

export function dim3DSignedOffset(plane: Space3DMeasurePlane, p1: Vec3, p2: Vec3, place: Vec3): number {
  const a = world3DToPlane2D(plane, p1)
  const b = world3DToPlane2D(plane, p2)
  const c = world3DToPlane2D(plane, place)
  const du = b.u - a.u
  const dv = b.v - a.v
  const len = Math.hypot(du, dv) || 1
  const nu = -dv / len
  const nv = du / len
  return (c.u - a.u) * nu + (c.v - a.v) * nv
}

function dim3DPlaceOnOffset(plane: Space3DMeasurePlane, p1: Vec3, p2: Vec3, offset: number): Vec3 {
  const a = world3DToPlane2D(plane, p1)
  const b = world3DToPlane2D(plane, p2)
  const du = b.u - a.u
  const dv = b.v - a.v
  const len = Math.hypot(du, dv) || 1
  const nu = -dv / len
  const nv = du / len
  return plane2DToWorld3D(plane, (a.u + b.u) * 0.5 + nu * offset, (a.v + b.v) * 0.5 + nv * offset)
}

export function dim3DSweep(plane: Space3DMeasurePlane, vertex: Vec3, armA: Vec3, armB: Vec3): number {
  const c = world3DToPlane2D(plane, vertex)
  const a = world3DToPlane2D(plane, armA)
  const b = world3DToPlane2D(plane, armB)
  const a1 = Math.atan2(a.v - c.v, a.u - c.u)
  const a2 = Math.atan2(b.v - c.v, b.u - c.u)
  let sweep = a2 - a1
  while (sweep > Math.PI) sweep -= Math.PI * 2
  while (sweep < -Math.PI) sweep += Math.PI * 2
  return sweep
}

export function dim3DClicksNeeded(tool: Space3DDimTool, chain: Space3DDimChain | null): number {
  if ((tool === 'continue' || tool === 'baseline') && chain) return 1
  if (tool === 'quick' || tool === 'radius' || tool === 'diameter' || tool === 'ordinate') return 2
  return 3
}

function chainOf3D(
  mode: 'linear' | 'aligned',
  plane: Space3DMeasurePlane,
  p1: Vec3,
  p2: Vec3,
  place: Vec3,
): Space3DDimChain {
  return { mode, plane, baseP1: p1, p2, place, basePlace: place, stack: 0 }
}

/** Tạo một đối tượng kích thước 3D trên mặt phẳng `plane` (tương đương `composeDim` của 2D). */
export function composeDim3D(
  tool: Space3DDimTool,
  picks: Vec3[],
  plane: Space3DMeasurePlane,
  chain: Space3DDimChain | null,
  frame?: Space3DFrame | null,
): Space3DComposedDim | null {
  const need = dim3DClicksNeeded(tool, chain)
  if (picks.length < need) return null
  const pts = picks.slice(0, need)

  if (tool === 'quick') {
    if (!far3D(pts[0], pts[1])) return null
    const place = dim3DPlaceOnOffset(plane, pts[0], pts[1], 0.72)
    return { dim: 'aligned', plane, points: [pts[0], pts[1], place], chain: chainOf3D('aligned', plane, pts[0], pts[1], place) }
  }
  if (tool === 'linear' || ((tool === 'continue' || tool === 'baseline') && !chain)) {
    if (!far3D(pts[0], pts[1])) return null
    return { dim: 'linear', plane, points: pts, chain: chainOf3D('linear', plane, pts[0], pts[1], pts[2]) }
  }
  if (tool === 'aligned') {
    if (!far3D(pts[0], pts[1])) return null
    return { dim: 'aligned', plane, points: pts, chain: chainOf3D('aligned', plane, pts[0], pts[1], pts[2]) }
  }
  if (tool === 'continue' && chain) {
    const cPlane = chain.plane
    const uvNext = world3DToPlane2D(cPlane, pts[0])
    const next = plane2DToWorld3D(cPlane, uvNext.u, uvNext.v)
    if (!far3D(chain.p2, next)) return null
    if (chain.mode === 'linear') {
      const horizontal = linear3DIsHorizontal(cPlane, chain.baseP1, chain.p2, chain.place)
      const uvP2 = world3DToPlane2D(cPlane, chain.p2)
      const uvPl = world3DToPlane2D(cPlane, chain.place)
      const place = horizontal
        ? plane2DToWorld3D(cPlane, (uvP2.u + uvNext.u) * 0.5, uvPl.v)
        : plane2DToWorld3D(cPlane, uvPl.u, (uvP2.v + uvNext.v) * 0.5)
      return { dim: 'linear', plane: cPlane, points: [chain.p2, next, place], chain: { ...chain, p2: next, place } }
    }
    const off = dim3DSignedOffset(cPlane, chain.baseP1, chain.p2, chain.place)
    const place = dim3DPlaceOnOffset(cPlane, chain.p2, next, off)
    return { dim: 'aligned', plane: cPlane, points: [chain.p2, next, place], chain: { ...chain, mode: 'aligned', p2: next, place } }
  }
  if (tool === 'baseline' && chain) {
    const cPlane = chain.plane
    const uvNext = world3DToPlane2D(cPlane, pts[0])
    const next = plane2DToWorld3D(cPlane, uvNext.u, uvNext.v)
    if (!far3D(chain.baseP1, next)) return null
    const stack = chain.stack + 1
    const shift = 0.62 * stack
    if (chain.mode === 'linear') {
      const horizontal = linear3DIsHorizontal(cPlane, chain.baseP1, chain.p2, chain.basePlace)
      const uvB1 = world3DToPlane2D(cPlane, chain.baseP1)
      const uvP2 = world3DToPlane2D(cPlane, chain.p2)
      const uvBP = world3DToPlane2D(cPlane, chain.basePlace)
      const midU = (uvB1.u + uvP2.u) * 0.5
      const midV = (uvB1.v + uvP2.v) * 0.5
      const sign = horizontal ? (uvBP.v >= midV ? 1 : -1) : (uvBP.u >= midU ? 1 : -1)
      const place = horizontal
        ? plane2DToWorld3D(cPlane, (uvB1.u + uvNext.u) * 0.5, uvBP.v + sign * shift)
        : plane2DToWorld3D(cPlane, uvBP.u + sign * shift, (uvB1.v + uvNext.v) * 0.5)
      return { dim: 'linear', plane: cPlane, points: [chain.baseP1, next, place], chain: { ...chain, p2: next, place, stack } }
    }
    const off = dim3DSignedOffset(cPlane, chain.baseP1, chain.p2, chain.basePlace)
    const sign = off >= 0 ? 1 : -1
    const place = dim3DPlaceOnOffset(cPlane, chain.baseP1, next, off + sign * shift)
    return { dim: 'aligned', plane: cPlane, points: [chain.baseP1, next, place], chain: { ...chain, p2: next, place, stack } }
  }
  if (tool === 'angular' || tool === 'arc') {
    if (!far3D(pts[0], pts[1]) || !far3D(pts[0], pts[2])) return null
    if (Math.abs(dim3DSweep(plane, pts[0], pts[1], pts[2])) < 0.02) return null
    return { dim: tool, plane, points: pts, chain }
  }
  if (tool === 'radius' || tool === 'diameter') {
    if (!far3D(pts[0], pts[1])) return null
    return { dim: tool, plane, points: pts, chain }
  }
  if (tool === 'jogged') {
    if (!far3D(pts[0], pts[1])) return null
    return { dim: 'jogged', plane, points: pts, chain }
  }
  // ordinate (Tọa độ điểm trong hệ Oxyz)
  if (!far3D(pts[0], pts[1])) return null
  const o = frame?.origin ?? { x: 0, y: 0, z: 0 }
  const s = frame ? space3DFrameScale(frame) : 1
  const lx = (pts[0].x - o.x) / s
  const ly = (pts[0].y - o.y) / s
  const lz = (pts[0].z - o.z) / s
  const f = (n: number) => {
    const r = Math.round(n * 10) / 10
    const clean = Math.abs(r) < 1e-6 ? 0 : r
    return Number.isInteger(clean) ? String(clean) : clean.toFixed(1)
  }
  return { dim: 'ordinate', plane, points: pts, chain, textOverride: `(${f(lx)}; ${f(ly)}; ${f(lz)})` }
}

/** Đo kích thước từ một cạnh đã chọn (Thẳng, Song song, Nhanh). */
export function measurePickedLine3D(
  tool: 'linear' | 'aligned' | 'quick',
  seg: { a: Vec3; b: Vec3 },
  place: Vec3,
  plane: Space3DMeasurePlane,
): Space3DComposedDim | null {
  if (tool === 'linear') return composeDim3D('linear', [seg.a, seg.b, place], plane, null)
  return composeDim3D('aligned', [seg.a, seg.b, place], plane, null)
}

function circleRimToward3D(circle: Space3DCircleCandidate, place: Vec3): Vec3 {
  const cUV = world3DToPlane2D(circle.plane, circle.center)
  const pUV = world3DToPlane2D(circle.plane, place)
  const du = pUV.u - cUV.u
  const dv = pUV.v - cUV.v
  const len = Math.hypot(du, dv)
  const ux = len > 1e-5 ? du / len : 1
  const uy = len > 1e-5 ? dv / len : 0
  return plane2DToWorld3D(circle.plane, cUV.u + ux * circle.radius, cUV.v + uy * circle.radius)
}

/** Bán kính, đường kính, bán kính gãy lấy đúng số của đường tròn / mặt cầu đã chọn trong 3D. */
export function measurePickedCircle3D(
  tool: 'radius' | 'diameter' | 'jogged',
  circle: Space3DCircleCandidate,
  place: Vec3,
): Space3DComposedDim | null {
  const rim = circleRimToward3D(circle, place)
  if (tool === 'jogged') return composeDim3D('jogged', [circle.center, rim, place], circle.plane, null)
  return composeDim3D(tool, [circle.center, rim], circle.plane, null)
}

/** Chiều dài cung / chu vi của đường tròn đã chọn trong không gian 3D. */
export function measurePickedArc3D(
  circle: Space3DCircleCandidate,
  place: Vec3,
): Space3DComposedDim | null {
  const rim = circleRimToward3D(circle, place)
  const cUV = world3DToPlane2D(circle.plane, circle.center)
  const pUV = world3DToPlane2D(circle.plane, place)
  const du = pUV.u - cUV.u
  const dv = pUV.v - cUV.v
  const away = Math.hypot(du, dv)
  const ux = away > 1e-5 ? du / away : 1
  const uy = away > 1e-5 ? dv / away : 0
  const textAt = Math.abs(away - circle.radius) > Math.max(0.28, circle.radius * 0.35)
    ? plane2DToWorld3D(circle.plane, pUV.u, pUV.v)
    : plane2DToWorld3D(circle.plane, cUV.u + ux * (circle.radius + 0.85), cUV.v + uy * (circle.radius + 0.85))
  return { dim: 'arc', plane: circle.plane, points: [circle.center, rim, textAt], chain: null }
}

/** Góc giữa hai cạnh giao nhau trong không gian 3D, tự động lấy đúng mặt phẳng chứa 2 cạnh và góc phía vị trí đặt kích thước. */
export function angleAtPlace3D(
  first: { a: Vec3; b: Vec3; label?: string },
  second: { a: Vec3; b: Vec3; label?: string },
  place: Vec3,
): { plane: Space3DMeasurePlane; points: [Vec3, Vec3, Vec3] } | null {
  const built = buildPlaneFromTwoEdges3D(first, second)
  if (!built.ok || built.relation !== 'intersecting' || !built.intersection) return null
  const vertex = built.intersection
  const plane = makeMeasurePlane3D(vertex, built.normal, built.label, v3Sub(first.b, first.a))
  const uvV = world3DToPlane2D(plane, vertex)
  const uv1a = world3DToPlane2D(plane, first.a)
  const uv1b = world3DToPlane2D(plane, first.b)
  const uv2a = world3DToPlane2D(plane, second.a)
  const uv2b = world3DToPlane2D(plane, second.b)
  const uvP = world3DToPlane2D(plane, place)

  const turn = (ang: number) => {
    const t = ang % (Math.PI * 2)
    return t < 0 ? t + Math.PI * 2 : t
  }
  const d1 = Math.atan2(uv1b.v - uv1a.v, uv1b.u - uv1a.u)
  const d2 = Math.atan2(uv2b.v - uv2a.v, uv2b.u - uv2a.u)
  const dirs = [d1, d1 + Math.PI, d2, d2 + Math.PI].map(turn).sort((a, b) => a - b)
  const aim = turn(Math.atan2(uvP.v - uvV.v, uvP.u - uvV.u))
  let idx = 0
  for (let i = 0; i < dirs.length; i += 1) {
    const a = dirs[i]
    const b = dirs[(i + 1) % dirs.length]
    const inside = a <= b ? aim >= a - 1e-6 && aim <= b + 1e-6 : aim >= a - 1e-6 || aim <= b + 1e-6
    if (inside) {
      idx = i
      break
    }
  }
  const a0 = dirs[idx]
  const a1 = dirs[(idx + 1) % dirs.length]
  const armLen = Math.max(0.9, Math.min(2.4, Math.min(v3Dist(first.a, first.b), v3Dist(second.a, second.b)) * 0.72))
  const armA = plane2DToWorld3D(plane, uvV.u + Math.cos(a0) * armLen, uvV.v + Math.sin(a0) * armLen)
  const armB = plane2DToWorld3D(plane, uvV.u + Math.cos(a1) * armLen, uvV.v + Math.sin(a1) * armLen)
  if (Math.abs(dim3DSweep(plane, vertex, armA, armB)) < 0.02) return null
  return { plane, points: [vertex, armA, armB] }
}

/** Chuỗi Tiếp tục hoặc Đường gióng lấy từ một kích thước 3D đã có. */
export function chainFromDim3D(dim: Pick<Space3DDimObject, 'dim' | 'plane' | 'points'>): Space3DDimChain | null {
  if ((dim.dim !== 'linear' && dim.dim !== 'aligned') || dim.points.length < 3) return null
  const [p1, p2, place] = dim.points
  return { mode: dim.dim, plane: dim.plane, baseP1: p1, p2, place, basePlace: place, stack: 0 }
}

/** Suy luận mặt phẳng đặt đường kích thước tốt nhất cho 1 cạnh 3D khi chưa khoá mặt phẳng đo. */
export function inferPlaneForEdge3D(
  edge: { a: Vec3; b: Vec3; label?: string },
  cam: Space3DCamera,
  fallbackPlane?: Space3DMeasurePlane | null,
): Space3DMeasurePlane {
  if (fallbackPlane) {
    const da = Math.abs(world3DToPlane2D(fallbackPlane, edge.a).signedDist)
    const db = Math.abs(world3DToPlane2D(fallbackPlane, edge.b).signedDist)
    if (da <= 0.12 && db <= 0.12) return fallbackPlane
  }
  const dir = v3Norm(v3Sub(edge.b, edge.a))
  const mid = v3Mid(edge.a, edge.b)
  const b = cameraBasis(cam)
  // Nếu cạnh nằm gần như ngang (song song Oxy) và camera không nhìn ngang sát Oxy -> ưu tiên mặt phẳng ngang
  if (Math.abs(dir.z) < 0.08 && Math.abs(b.camDir.z) > 0.25) {
    return makeMeasurePlane3D(mid, { x: 0, y: 0, z: 1 }, edge.label ? `mp(${edge.label})` : '(Oxy)', dir)
  }
  // Ngược lại dựng mặt phẳng chứa cạnh hướng thẳng nhất về phía camera
  const perp = v3Cross(dir, b.camDir)
  const normal = v3Len(perp) > 1e-3
    ? v3Norm(v3Cross(perp, dir))
    : Math.abs(dir.z) < 0.9
      ? v3Norm(v3Cross(dir, { x: 0, y: 0, z: 1 }))
      : { x: 1, y: 0, z: 0 }
  return makeMeasurePlane3D(mid, normal, edge.label ? `mp(${edge.label})` : 'mp đo', dir)
}

/** Tính chuỗi nhãn đo chính xác của đối tượng kích thước 3D (tương đương `dimLabel` của 2D). */
export function dim3DLabel(
  dim: Pick<Space3DDimObject, 'dim' | 'plane' | 'points' | 'textOverride'>,
  frameScale = 1,
): string {
  const p = dim.points
  const s = Math.max(1e-4, frameScale)
  if (dim.dim === 'linear' && p.length >= 3) {
    const a = world3DToPlane2D(dim.plane, p[0])
    const b = world3DToPlane2D(dim.plane, p[1])
    const horizontal = linear3DIsHorizontal(dim.plane, p[0], p[1], p[2])
    return formatSpace3DMeasure((horizontal ? Math.abs(b.u - a.u) : Math.abs(b.v - a.v)) / s)
  }
  if (dim.dim === 'aligned' && p.length >= 2) {
    return formatSpace3DMeasure(v3Dist(p[0], p[1]) / s)
  }
  if (dim.dim === 'angular' && p.length >= 3) {
    return formatSpace3DAngle((Math.abs(dim3DSweep(dim.plane, p[0], p[1], p[2])) * 180) / Math.PI)
  }
  if (dim.dim === 'arc' && p.length >= 3) {
    const r = v3Dist(p[0], p[1])
    const placeR = v3Dist(p[0], p[2])
    if (Math.abs(placeR - r) > Math.max(0.28, r * 0.35)) {
      return formatSpace3DMeasure((r * Math.PI * 2) / s)
    }
    return formatSpace3DMeasure((r * Math.abs(dim3DSweep(dim.plane, p[0], p[1], p[2]))) / s)
  }
  if ((dim.dim === 'radius' || dim.dim === 'jogged') && p.length >= 2) {
    return `R ${formatSpace3DMeasure(v3Dist(p[0], p[1]) / s)}`
  }
  if (dim.dim === 'diameter' && p.length >= 2) {
    return `Ø ${formatSpace3DMeasure((v3Dist(p[0], p[1]) * 2) / s)}`
  }
  if (dim.dim === 'ordinate' && p.length >= 2) {
    if (dim.textOverride) return dim.textOverride
    const a = world3DToPlane2D(dim.plane, p[0])
    const b = world3DToPlane2D(dim.plane, p[1])
    const yLeader = Math.abs(b.u - a.u) >= Math.abs(b.v - a.v)
    return yLeader ? `Y ${formatSpace3DMeasure(a.v / s)}` : `X ${formatSpace3DMeasure(a.u / s)}`
  }
  return ''
}

export type ExtendedLineSnap3D = {
  pos: Vec3
  t: number
  label: string
  kind: 'edge-intersection' | 'plane-intersection' | 'line-intersection' | 'workplane'
  priority: number
}

export type ExtendedLinePlaneInput3D = {
  point: Vec3
  normal: Vec3
  label: string
  isWorkplane?: boolean
}

/**
 * Chiếu tia nhìn camera lên đường thẳng VÔ HẠN đi qua 2 điểm A, B trong không gian 3D: L(t) = A + t(B - A).
 * Khác với `closestPointRayToSegment3D`, t KHÔNG bị kẹp về [0, 1] nên luôn bám đúng phương 3D khi kéo dài.
 */
export function closestPointRayToInfiniteLine3D(
  ray: Ray3D,
  a: Vec3,
  b: Vec3,
  maxSpan = 36,
): { point: Vec3; t: number; rayT: number; dist: number } | null {
  const u = v3Norm(ray.dir)
  const v = v3Sub(b, a)
  const lenSq = v3Dot(v, v)
  if (lenSq < 1e-10) return null
  const len = Math.sqrt(lenSq)
  const w0 = v3Sub(ray.origin, a)
  const bDot = v3Dot(u, v)
  const dDot = v3Dot(u, w0)
  const eDot = v3Dot(v, w0)
  const denom = lenSq - bDot * bDot
  if (denom < 1e-5 * lenSq) return null
  const maxT = Math.max(4, maxSpan / len)
  const rawT = (eDot - bDot * dDot) / denom
  const t = Math.max(-maxT, Math.min(1 + maxT, rawT))
  const pLine = v3Add(a, v3Scale(v, t))
  const rayT = v3Dot(v3Sub(pLine, ray.origin), u)
  if (rayT < 0.05) return null
  const pRay = v3Add(ray.origin, v3Scale(u, rayT))
  return { point: pLine, t, rayT, dist: v3Dist(pRay, pLine) }
}

/**
 * Tìm tất cả giao điểm hình học chuẩn nằm trên phần kéo dài của đường thẳng L(t) = A + t(B - A)
 * (t < -0.02 hoặc t > 1.02) với các cạnh, đường thẳng đồng phẳng và mặt phẳng trong cảnh 3D.
 */
export function computeExtendedLineIntersections3D(
  base: { id?: string; a: Vec3; b: Vec3 },
  edges: readonly Space3DEdgeCandidate[],
  planes: readonly ExtendedLinePlaneInput3D[],
  opts?: { maxDistance?: number; coplanarTol?: number },
): ExtendedLineSnap3D[] {
  const d1 = v3Sub(base.b, base.a)
  const len1 = v3Len(d1)
  if (len1 < 1e-4) return []
  const u1 = v3Scale(d1, 1 / len1)
  const maxDist = opts?.maxDistance ?? 24
  const coplanarTol = opts?.coplanarTol ?? 0.08
  const raw: ExtendedLineSnap3D[] = []

  const inExtensionRange = (t: number): boolean => {
    if (t >= -0.02 && t <= 1.02) return false
    const extDist = t > 1 ? (t - 1) * len1 : -t * len1
    return extDist >= 0.08 && extDist <= maxDist
  }

  for (const edge of edges) {
    if (base.id && edge.id === base.id) continue
    const d2 = v3Sub(edge.b, edge.a)
    const len2 = v3Len(d2)
    if (len2 < 1e-4) continue
    const u2 = v3Scale(d2, 1 / len2)
    const cross = v3Cross(u1, u2)
    const sinTheta = v3Len(cross)
    if (sinTheta < 0.05) continue
    const normal = v3Scale(cross, 1 / sinTheta)
    const skewDist = Math.abs(v3Dot(v3Sub(edge.a, base.a), normal))
    if (skewDist > coplanarTol) continue

    const w0 = v3Sub(base.a, edge.a)
    const bDot = v3Dot(u1, u2)
    const dDot = v3Dot(u1, w0)
    const eDot = v3Dot(u2, w0)
    const denom = 1 - bDot * bDot
    if (denom < 1e-6) continue
    const s1 = (bDot * eDot - dDot) / denom
    const s2 = (eDot - bDot * dDot) / denom
    const t = s1 / len1
    if (!inExtensionRange(t)) continue
    const segParam = s2 / len2
    const pos = v3Add(base.a, v3Scale(d1, t))
    if (segParam >= -0.05 && segParam <= 1.05) {
      raw.push({
        pos,
        t,
        label: edge.label ? `Giao ${edge.label}` : 'Giao cạnh',
        kind: 'edge-intersection',
        priority: edge.sourceKind === 'axis' ? 1.5 : 0,
      })
    } else if (edge.sourceKind !== 'axis' && Math.abs(segParam - 0.5) <= 5.5) {
      raw.push({
        pos,
        t,
        label: edge.label ? `Giao đt ${edge.label}` : 'Giao đường thẳng',
        kind: 'line-intersection',
        priority: 2,
      })
    }
  }

  for (const plane of planes) {
    const nLen = v3Len(plane.normal)
    if (nLen < 1e-6) continue
    const n = v3Scale(plane.normal, 1 / nLen)
    const denom = v3Dot(d1, n)
    if (Math.abs(denom) < 1e-4 * len1) continue
    const t = v3Dot(v3Sub(plane.point, base.a), n) / denom
    if (!inExtensionRange(t)) continue
    const pos = v3Add(base.a, v3Scale(d1, t))
    raw.push({
      pos,
      t,
      label: `Giao ${plane.label}`,
      kind: plane.isWorkplane ? 'workplane' : 'plane-intersection',
      priority: plane.isWorkplane ? 3 : 1,
    })
  }

  raw.sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : Math.abs(a.t) - Math.abs(b.t)))
  const deduped: ExtendedLineSnap3D[] = []
  for (const cand of raw) {
    if (deduped.some((kept) => v3Dist(kept.pos, cand.pos) < 0.08)) continue
    deduped.push(cand)
  }
  return deduped
}

/** Từ điểm đích P = A + t(B - A) trên đường thẳng kéo dài, tách đúng đoạn kéo dài nối tiếp đầu A hoặc đầu B. */
export function resolveExtensionSegment3D(
  a: Vec3,
  b: Vec3,
  target: Vec3,
  t: number,
): { start: Vec3; end: Vec3; side: 'a' | 'b'; length: number } | null {
  if (t > 1.005) {
    const length = v3Dist(b, target)
    if (length < 0.08) return null
    return { start: b, end: target, side: 'b', length }
  }
  if (t < -0.005) {
    const length = v3Dist(a, target)
    if (length < 0.08) return null
    return { start: a, end: target, side: 'a', length }
  }
  return null
}

/** Tạo nhanh 1 hoặc 2 đoạn kéo dài thẳng hàng từ đoạn thẳng [a, b] theo phía đầu A, đầu B hoặc cả hai đầu. */
export function buildQuickExtension3D(
  a: Vec3,
  b: Vec3,
  side: 'a' | 'b' | 'both',
  extendDist?: number,
): Array<{ start: Vec3; end: Vec3; side: 'a' | 'b' }> {
  const dir = v3Sub(b, a)
  const len = v3Len(dir)
  if (len < 1e-4) return []
  const unit = v3Scale(dir, 1 / len)
  const dist = extendDist != null && Number.isFinite(extendDist) && extendDist > 0.08
    ? extendDist
    : Math.max(1.5, Math.min(3.5, len * 0.65))
  const out: Array<{ start: Vec3; end: Vec3; side: 'a' | 'b' }> = []
  if (side === 'b' || side === 'both') {
    out.push({ start: b, end: v3Add(b, v3Scale(unit, dist)), side: 'b' })
  }
  if (side === 'a' || side === 'both') {
    out.push({ start: a, end: v3Add(a, v3Scale(unit, -dist)), side: 'a' })
  }
  return out
}
