import {
  rotateAroundAxis,
  v3,
  v3Add,
  v3Cross,
  v3Mid,
  v3Norm,
  v3Scale,
  v3Sub,
} from './space3d-math'
import {
  emptyExperiment3DScene,
  registerSpace3DExperiment,
  type Experiment3DScene,
  type I18nLabel,
} from './space3d-registry'
import type { Space3DExperimentObject, Vec3 } from './space3d-types'

const L = (vi: string, en: string): I18nLabel => [vi, en, en, en, en]

const DEG = Math.PI / 180

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

function safeTime(t: number): number {
  return Number.isFinite(t) ? t : 0
}

function posMod(a: number, m: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(m) || m <= 0) return 0
  return ((a % m) + m) % m
}

function finiteVec(p: Vec3): Vec3 {
  return {
    x: Number.isFinite(p.x) ? p.x : 0,
    y: Number.isFinite(p.y) ? p.y : 0,
    z: Number.isFinite(p.z) ? p.z : 0,
  }
}

function getParam(
  obj: Space3DExperimentObject,
  index: number,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = Array.isArray(obj.params) ? obj.params[index] : undefined
  const val = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback
  return clamp(val, min, max)
}

function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0'
  const rounded = Number(n.toFixed(digits))
  return String(Object.is(rounded, -0) ? 0 : rounded)
}

function orthoBasis(normal: Vec3): { u: Vec3; v: Vec3; n: Vec3 } {
  const n = v3Norm(finiteVec(normal))
  const ref = Math.abs(n.z) < 0.9 ? v3(0, 0, 1) : v3(1, 0, 0)
  const u = v3Norm(v3Cross(ref, n))
  const v = v3Norm(v3Cross(n, u))
  return { u, v, n }
}

function addQuad(
  scene: Experiment3DScene,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  fill: string,
  stroke?: string,
  opacity = 0.85,
  lineWidth = 1.1,
) {
  scene.faces.push({
    points: [finiteVec(a), finiteVec(b), finiteVec(c), finiteVec(d)],
    fill,
    stroke,
    opacity: clamp(opacity, 0, 1),
    lineWidth,
  })
}

function addTri(
  scene: Experiment3DScene,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  fill: string,
  stroke?: string,
  opacity = 0.85,
  lineWidth = 1.1,
) {
  scene.faces.push({
    points: [finiteVec(a), finiteVec(b), finiteVec(c)],
    fill,
    stroke,
    opacity: clamp(opacity, 0, 1),
    lineWidth,
  })
}

function addLine(
  scene: Experiment3DScene,
  a: Vec3,
  b: Vec3,
  color: string,
  width = 1.6,
  dashed = false,
) {
  scene.lines.push({ a: finiteVec(a), b: finiteVec(b), color, width, dashed })
}

function addPolyline(
  scene: Experiment3DScene,
  points: Vec3[],
  color: string,
  width = 1.6,
  dashed = false,
  closed = false,
) {
  const len = points.length
  if (len < 2) return
  for (let i = 0; i < len - 1; i++) {
    addLine(scene, points[i], points[i + 1], color, width, dashed)
  }
  if (closed && len > 2) {
    addLine(scene, points[len - 1], points[0], color, width, dashed)
  }
}

function addArrow(
  scene: Experiment3DScene,
  from: Vec3,
  to: Vec3,
  color: string,
  width = 2.2,
  label?: string,
) {
  scene.arrows.push({ from: finiteVec(from), to: finiteVec(to), color, width, label })
}

function addLabel(
  scene: Experiment3DScene,
  pos: Vec3,
  text: string,
  color = '#0f172a',
  bold = false,
) {
  scene.labels.push({ pos: finiteVec(pos), text, color, bold })
}

function addSnap(scene: Experiment3DScene, pos: Vec3, label?: string) {
  scene.snapPoints.push({ pos: finiteVec(pos), label })
}

function addCircle3D(
  scene: Experiment3DScene,
  center: Vec3,
  normal: Vec3,
  radius: number,
  segments: number,
  color: string,
  width = 1.5,
  dashed = false,
) {
  const { u, v } = orthoBasis(normal)
  const r = Math.max(0.05, radius)
  const count = Math.max(8, Math.round(segments))
  const pts: Vec3[] = []
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2
    pts.push(
      v3Add(
        center,
        v3Add(v3Scale(u, Math.cos(ang) * r), v3Scale(v, Math.sin(ang) * r)),
      ),
    )
  }
  addPolyline(scene, pts, color, width, dashed, true)
}

function addDisk3D(
  scene: Experiment3DScene,
  center: Vec3,
  normal: Vec3,
  radius: number,
  segments: number,
  fill: string,
  stroke?: string,
  opacity = 0.85,
  lineWidth = 1,
) {
  const { u, v } = orthoBasis(normal)
  const r = Math.max(0.05, radius)
  const count = Math.max(8, Math.round(segments))
  const pts: Vec3[] = []
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2
    pts.push(
      v3Add(
        center,
        v3Add(v3Scale(u, Math.cos(ang) * r), v3Scale(v, Math.sin(ang) * r)),
      ),
    )
  }
  scene.faces.push({
    points: pts.map(finiteVec),
    fill,
    stroke,
    opacity: clamp(opacity, 0, 1),
    lineWidth,
  })
}

function addSector3D(
  scene: Experiment3DScene,
  center: Vec3,
  u: Vec3,
  v: Vec3,
  rInner: number,
  rOuter: number,
  startRad: number,
  endRad: number,
  segments: number,
  fill: string,
  stroke?: string,
  opacity = 0.92,
  lineWidth = 0.9,
) {
  const count = Math.max(4, Math.round(segments))
  const pts: Vec3[] = []
  for (let i = 0; i <= count; i++) {
    const a = startRad + ((endRad - startRad) * i) / count
    pts.push(
      v3Add(center, v3Add(v3Scale(u, Math.cos(a) * rOuter), v3Scale(v, Math.sin(a) * rOuter))),
    )
  }
  if (rInner > 1e-4) {
    for (let i = count; i >= 0; i--) {
      const a = startRad + ((endRad - startRad) * i) / count
      pts.push(
        v3Add(center, v3Add(v3Scale(u, Math.cos(a) * rInner), v3Scale(v, Math.sin(a) * rInner))),
      )
    }
  } else {
    pts.push(center)
  }
  scene.faces.push({
    points: pts.map(finiteVec),
    fill,
    stroke,
    opacity: clamp(opacity, 0, 1),
    lineWidth,
  })
}

function addBox(
  scene: Experiment3DScene,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  colors: { top: string; bottom: string; sideX: string; sideY: string },
  stroke = '#0f172a',
  opacity = 0.92,
  lineWidth = 1.1,
) {
  const p000 = v3(x0, y0, z0)
  const p100 = v3(x1, y0, z0)
  const p110 = v3(x1, y1, z0)
  const p010 = v3(x0, y1, z0)
  const p001 = v3(x0, y0, z1)
  const p101 = v3(x1, y0, z1)
  const p111 = v3(x1, y1, z1)
  const p011 = v3(x0, y1, z1)
  addQuad(scene, p000, p100, p110, p010, colors.bottom, stroke, opacity, lineWidth)
  addQuad(scene, p001, p101, p111, p011, colors.top, stroke, opacity, lineWidth)
  addQuad(scene, p000, p100, p101, p001, colors.sideY, stroke, opacity, lineWidth)
  addQuad(scene, p010, p110, p111, p011, colors.sideY, stroke, opacity, lineWidth)
  addQuad(scene, p000, p010, p011, p001, colors.sideX, stroke, opacity, lineWidth)
  addQuad(scene, p100, p110, p111, p101, colors.sideX, stroke, opacity, lineWidth)
}

function addCapsule(
  scene: Experiment3DScene,
  center: Vec3,
  dir: Vec3,
  halfLen: number,
  radius: number,
  fill: string,
  stroke: string,
  opacity = 0.92,
) {
  const { u, v, n } = orthoBasis(dir)
  const seg = 8
  const p0 = v3Sub(center, v3Scale(n, halfLen))
  const p1 = v3Add(center, v3Scale(n, halfLen))
  const ring0: Vec3[] = []
  const ring1: Vec3[] = []
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2
    const off = v3Add(v3Scale(u, Math.cos(a) * radius), v3Scale(v, Math.sin(a) * radius))
    ring0.push(v3Add(p0, off))
    ring1.push(v3Add(p1, off))
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg
    addQuad(scene, ring0[i], ring0[j], ring1[j], ring1[i], fill, stroke, opacity, 0.8)
  }
  scene.faces.push({ points: ring0.map(finiteVec), fill, stroke, opacity, lineWidth: 0.8 })
  scene.faces.push({ points: ring1.map(finiteVec), fill, stroke, opacity, lineWidth: 0.8 })
}

function addRightAngleMark(
  scene: Experiment3DScene,
  corner: Vec3,
  dirA: Vec3,
  dirB: Vec3,
  size: number,
  color = '#0f172a',
) {
  const ua = v3Scale(v3Norm(dirA), size)
  const ub = v3Scale(v3Norm(dirB), size)
  const p1 = v3Add(corner, ua)
  const p2 = v3Add(p1, ub)
  const p3 = v3Add(corner, ub)
  addPolyline(scene, [p1, p2, p3], color, 1.5)
}

// ============================================================================
// 1. CẤP 1 — unit-cubes-volume-3d (Thể tích bằng khối lập phương đơn vị)
// ============================================================================

const LAYER_PALETTES = [
  { top: '#bae6fd', sideY: '#7dd3fc', sideX: '#38bdf8', bottom: '#0284c7' },
  { top: '#bbf7d0', sideY: '#86efac', sideX: '#4ade80', bottom: '#16a34a' },
  { top: '#fde68a', sideY: '#fcd34d', sideX: '#fbbf24', bottom: '#d97706' },
  { top: '#fecaca', sideY: '#fca5a5', sideX: '#f87171', bottom: '#dc2626' },
]

function buildUnitCubesVolume3D(obj: Space3DExperimentObject): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const variant = obj.variant === 'l-steps' ? 'l-steps' : 'box-grid'
  const a = Math.round(getParam(obj, 0, 3, 1, 4))
  const b = Math.round(getParam(obj, 1, 2, 1, 4))
  const c = Math.round(getParam(obj, 2, 2, 1, 4))

  const cell = 0.92
  const ox = -(a * cell) / 2
  const oy = -(b * cell) / 2

  const occupied = new Set<string>()
  const key = (ix: number, iy: number, iz: number) => `${ix},${iy},${iz}`

  const colHeights: number[] = []
  const layerCounts = new Array<number>(c).fill(0)

  for (let ix = 0; ix < a; ix++) {
    const hCol =
      variant === 'l-steps'
        ? Math.max(1, c - Math.floor((ix * c) / a))
        : c
    colHeights.push(hCol)
    for (let iy = 0; iy < b; iy++) {
      for (let iz = 0; iz < hCol; iz++) {
        occupied.add(key(ix, iy, iz))
        layerCounts[iz] = (layerCounts[iz] ?? 0) + 1
      }
    }
  }

  // Subtle floor grid under the base
  for (let ix = 0; ix <= a; ix++) {
    addLine(
      scene,
      v3(ox + ix * cell, oy, 0),
      v3(ox + ix * cell, oy + b * cell, 0),
      '#cbd5e1',
      1,
      true,
    )
  }
  for (let iy = 0; iy <= b; iy++) {
    addLine(
      scene,
      v3(ox, oy + iy * cell, 0),
      v3(ox + a * cell, oy + iy * cell, 0),
      '#cbd5e1',
      1,
      true,
    )
  }

  // Only emit outer faces of occupied unit cubes -> ultra-fast on mobile & zero z-fighting
  let totalCubes = 0
  let exposedUnitFaces = 0
  for (let ix = 0; ix < a; ix++) {
    for (let iy = 0; iy < b; iy++) {
      for (let iz = 0; iz < c; iz++) {
        if (!occupied.has(key(ix, iy, iz))) continue
        totalCubes++
        const pal = LAYER_PALETTES[iz % LAYER_PALETTES.length]
        const x0 = ox + ix * cell
        const x1 = x0 + cell
        const y0 = oy + iy * cell
        const y1 = y0 + cell
        const z0 = iz * cell
        const z1 = z0 + cell
        const stroke = '#1e293b'
        if (!occupied.has(key(ix, iy, iz + 1))) {
          addQuad(scene, v3(x0, y0, z1), v3(x1, y0, z1), v3(x1, y1, z1), v3(x0, y1, z1), pal.top, stroke, 0.96, 1.1)
          exposedUnitFaces++
        }
        if (!occupied.has(key(ix, iy, iz - 1))) {
          addQuad(scene, v3(x0, y0, z0), v3(x1, y0, z0), v3(x1, y1, z0), v3(x0, y1, z0), pal.bottom, stroke, 0.92, 1.0)
          exposedUnitFaces++
        }
        if (!occupied.has(key(ix, iy - 1, iz))) {
          addQuad(scene, v3(x0, y0, z0), v3(x1, y0, z0), v3(x1, y0, z1), v3(x0, y0, z1), pal.sideY, stroke, 0.94, 1.05)
          exposedUnitFaces++
        }
        if (!occupied.has(key(ix, iy + 1, iz))) {
          addQuad(scene, v3(x0, y1, z0), v3(x1, y1, z0), v3(x1, y1, z1), v3(x0, y1, z1), pal.sideY, stroke, 0.92, 1.0)
          exposedUnitFaces++
        }
        if (!occupied.has(key(ix - 1, iy, iz))) {
          addQuad(scene, v3(x0, y0, z0), v3(x0, y1, z0), v3(x0, y1, z1), v3(x0, y0, z1), pal.sideX, stroke, 0.94, 1.05)
          exposedUnitFaces++
        }
        if (!occupied.has(key(ix + 1, iy, iz))) {
          addQuad(scene, v3(x1, y0, z0), v3(x1, y1, z0), v3(x1, y1, z1), v3(x1, y0, z1), pal.sideX, stroke, 0.94, 1.05)
          exposedUnitFaces++
        }
      }
    }
  }

  // Dimension indicators
  const dimOff = 0.45
  const xEnd = ox + a * cell
  const yEnd = oy + b * cell
  const zEnd = c * cell
  addLine(scene, v3(ox, oy - dimOff, 0), v3(xEnd, oy - dimOff, 0), '#0284c7', 2)
  addLabel(scene, v3(0, oy - dimOff - 0.25, 0), `a = ${a}`, '#0284c7', true)

  addLine(scene, v3(xEnd + dimOff, oy, 0), v3(xEnd + dimOff, yEnd, 0), '#16a34a', 2)
  addLabel(scene, v3(xEnd + dimOff + 0.35, 0, 0), `b = ${b}`, '#16a34a', true)

  addLine(scene, v3(ox - dimOff, oy, 0), v3(ox - dimOff, oy, zEnd), '#d97706', 2)
  addLabel(scene, v3(ox - dimOff - 0.3, oy, zEnd / 2), `c = ${c}`, '#d97706', true)

  addSnap(scene, v3(ox, oy, 0), 'O')
  addSnap(scene, v3(xEnd, oy, 0))
  addSnap(scene, v3(ox, yEnd, 0))
  addSnap(scene, v3(xEnd, yEnd, 0))
  addSnap(scene, v3(0, 0, zEnd), 'Đỉnh')

  if (variant === 'box-grid') {
    scene.metrics.push(`Tổng số khối lập phương đơn vị: ${totalCubes} khối`)
    scene.metrics.push(`Thể tích: V = a × b × c = ${a} × ${b} × ${c} = ${totalCubes} (đv³)`)
    scene.metrics.push(`Cấu tạo: ${c} tầng × ${a * b} khối/tầng`)
    scene.metrics.push(`Diện tích toàn phần: S_tp = ${exposedUnitFaces} (đv²)`)
  } else {
    const layerText = layerCounts.map((cnt, i) => `T${i + 1}:${cnt}`).join(', ')
    const colText = colHeights.map((h) => `${h * b}`).join(' + ')
    scene.metrics.push(`Tổng số khối lập phương (bậc thang): ${totalCubes} khối`)
    scene.metrics.push(`Đếm theo từng tầng: ${layerText}`)
    scene.metrics.push(`Đếm theo từng bậc: ${colText} = ${totalCubes} (đv³)`)
    scene.metrics.push(`Số mặt vuông đơn vị bên ngoài: ${exposedUnitFaces} (đv²)`)
  }
  return scene
}

registerSpace3DExperiment(
  {
    id: 'unit-cubes-volume-3d',
    subject: 'geometry',
    label: L('Thể tích bằng khối lập phương', 'Unit Cubes Volume'),
    summary: L(
      'Đếm khối lập phương đơn vị 1×1×1 để hiểu công thức V = a × b × c và khối bậc thang chữ L.',
      'Count 1×1×1 unit cubes to understand V = a × b × c and L-staircase solids.',
    ),
    defaultVariant: 'box-grid',
    variants: [
      { id: 'box-grid', label: L('Hình hộp a×b×c', 'Box Grid a×b×c') },
      { id: 'l-steps', label: L('Bậc thang chữ L', 'L-Staircase') },
    ],
    defaultParams: [3, 2, 2],
    sliders: [
      { label: L('Chiều dài a', 'Length a'), min: 1, max: 4, step: 1, unit: 'đv' },
      { label: L('Chiều rộng b', 'Width b'), min: 1, max: 4, step: 1, unit: 'đv' },
      { label: L('Chiều cao c', 'Height c'), min: 1, max: 4, step: 1, unit: 'đv' },
    ],
    animated: false,
    defaultRunning: false,
    grades: ['p12', 'p3', 'p45'],
  },
  (obj) => buildUnitCubesVolume3D(obj),
)

// ============================================================================
// 2. CẤP 1 — primary-box-cylinder-net-3d (Trải hình hộp & hình trụ)
// ============================================================================

function buildPrimaryBoxCylinderNet3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const variant = obj.variant === 'cylinder-unwrap' ? 'cylinder-unwrap' : 'box-net'
  const baseU = getParam(obj, 0, 0.45, 0, 1)
  const p1 = getParam(obj, 1, 2.0, 1, 3)
  const p2 = getParam(obj, 2, 2.2, 1.2, 3.5)
  const t = safeTime(liveTime)
  const u =
    t > 0.001
      ? clamp(0.5 - 0.5 * Math.cos(t * 0.9 + Math.acos(clamp(1 - 2 * baseU, -1, 1))), 0, 1)
      : baseU

  if (variant === 'box-net') {
    const Ldim = 2.6
    const W = p1
    const H = p2
    const hx = Ldim / 2
    const hy = W / 2
    const ang = u * (Math.PI / 2)

    const b0 = v3(-hx, -hy, 0)
    const b1 = v3(hx, -hy, 0)
    const b2 = v3(hx, hy, 0)
    const b3 = v3(-hx, hy, 0)

    // Base face
    addQuad(scene, b0, b1, b2, b3, '#fde68a', '#92400e', 0.92, 1.6)
    addLabel(scene, v3(0, 0, 0.08), 'Đáy', '#92400e', true)

    // Front flap (-y edge b0->b1), rotates outward (-y) around +x
    const f0 = rotateAroundAxis(v3(-hx, -hy, H), b0, v3(1, 0, 0), ang)
    const f1 = rotateAroundAxis(v3(hx, -hy, H), b1, v3(1, 0, 0), ang)
    addQuad(scene, b0, b1, f1, f0, '#bae6fd', '#0369a1', 0.88, 1.4)
    addLabel(scene, v3Mid(v3Mid(b0, b1), v3Mid(f0, f1)), 'Trước', '#0369a1')

    // Back flap (+y edge b3->b2), rotates outward (+y) around -x
    const k0 = rotateAroundAxis(v3(-hx, hy, H), b3, v3(-1, 0, 0), ang)
    const k1 = rotateAroundAxis(v3(hx, hy, H), b2, v3(-1, 0, 0), ang)
    addQuad(scene, b3, b2, k1, k0, '#93c5fd', '#1d4ed8', 0.88, 1.4)
    addLabel(scene, v3Mid(v3Mid(b3, b2), v3Mid(k0, k1)), 'Sau', '#1d4ed8')

    // Top lid attached to outer edge of back flap (k0 -> k1), folds flat past +y
    const lidDir = v3(0, -W, 0)
    const relTop0 = rotateAroundAxis(v3Add(v3(-hx, hy, H), lidDir), b3, v3(-1, 0, 0), ang)
    const relTop1 = rotateAroundAxis(v3Add(v3(hx, hy, H), lidDir), b2, v3(-1, 0, 0), ang)
    const t0 = rotateAroundAxis(relTop0, k0, v3(-1, 0, 0), ang)
    const t1 = rotateAroundAxis(relTop1, k1, v3(-1, 0, 0), ang)
    addQuad(scene, k0, k1, t1, t0, '#fecdd3', '#be123c', 0.86, 1.4)
    addLabel(scene, v3Mid(v3Mid(k0, k1), v3Mid(t0, t1)), 'Nắp', '#be123c', true)

    // Left flap (-x edge b0->b3), rotates outward around +y
    const l0 = rotateAroundAxis(v3(-hx, -hy, H), b0, v3(0, -1, 0), ang)
    const l1 = rotateAroundAxis(v3(-hx, hy, H), b3, v3(0, -1, 0), ang)
    addQuad(scene, b0, b3, l1, l0, '#bbf7d0', '#15803d', 0.88, 1.4)
    addLabel(scene, v3Mid(v3Mid(b0, b3), v3Mid(l0, l1)), 'Trái', '#15803d')

    // Right flap (+x edge b1->b2), rotates outward around -y
    const r0 = rotateAroundAxis(v3(hx, -hy, H), b1, v3(0, 1, 0), ang)
    const r1 = rotateAroundAxis(v3(hx, hy, H), b2, v3(0, 1, 0), ang)
    addQuad(scene, b1, b2, r1, r0, '#99f6e4', '#0f766e', 0.88, 1.4)
    addLabel(scene, v3Mid(v3Mid(b1, b2), v3Mid(r0, r1)), 'Phải', '#0f766e')

    addSnap(scene, b0, 'A')
    addSnap(scene, b1, 'B')
    addSnap(scene, b2, 'C')
    addSnap(scene, b3, 'D')
    addSnap(scene, v3Mid(t0, t1))

    const sxq = 2 * (Ldim + W) * H
    const stp = sxq + 2 * Ldim * W
    const vol = Ldim * W * H
    scene.metrics.push(`Mức trải hình: ${Math.round(u * 100)}%`)
    scene.metrics.push(`Kích thước: dài ${fmt(Ldim, 1)}, rộng ${fmt(W, 1)}, cao ${fmt(H, 1)}`)
    scene.metrics.push(`S_xq = 2(a+b)h = ${fmt(sxq, 2)} | S_tp = ${fmt(stp, 2)}`)
    scene.metrics.push(`Thể tích: V = a·b·h = ${fmt(vol, 2)}`)
    return scene
  }

  // Cylinder unwrap: exact isometric arc-length curvature interpolation
  const realR = p1 * 0.6
  const visR = realR
  const visH = p2
  const realC = 2 * Math.PI * realR
  const kappa = (1 - u) / Math.max(0.1, visR)
  const seg = 24
  const stripBot: Vec3[] = []
  const stripTop: Vec3[] = []
  for (let i = 0; i <= seg; i++) {
    const s = (i / seg - 0.5) * realC
    let x = s
    let y = visR
    if (kappa > 1e-4) {
      const th = s * kappa
      x = Math.sin(th) / kappa
      y = visR - (1 - Math.cos(th)) / kappa
    }
    stripBot.push(v3(x, y, 0))
    stripTop.push(v3(x, y, visH))
  }
  for (let i = 0; i < seg; i++) {
    const col = i % 2 === 0 ? '#bae6fd' : '#7dd3fc'
    addQuad(scene, stripBot[i], stripBot[i + 1], stripTop[i + 1], stripTop[i], col, '#0369a1', 0.88, 0.8)
  }
  // Highlight outer seam borders
  addPolyline(scene, stripBot, '#dc2626', 2.4)
  addPolyline(scene, stripTop, '#0284c7', 2.4)
  addLine(scene, stripBot[0], stripTop[0], '#16a34a', 2.4)
  addLine(scene, stripBot[seg], stripTop[seg], '#16a34a', 2.4)

  // Bottom and top circular lids flipping outward around tangent point (0, visR, 0/visH)
  const lidAng = u * (Math.PI / 2)
  const lidPtsBot: Vec3[] = []
  const lidPtsTop: Vec3[] = []
  const cSeg = 20
  for (let i = 0; i < cSeg; i++) {
    const a = (i / cSeg) * Math.PI * 2
    const px = Math.cos(a) * visR
    const py = Math.sin(a) * visR
    lidPtsBot.push(rotateAroundAxis(v3(px, py, 0), v3(0, visR, 0), v3(1, 0, 0), lidAng))
    lidPtsTop.push(rotateAroundAxis(v3(px, py, visH), v3(0, visR, visH), v3(-1, 0, 0), lidAng))
  }
  scene.faces.push({
    points: lidPtsBot.map(finiteVec),
    fill: '#fde68a',
    stroke: '#b45309',
    opacity: 0.9,
    lineWidth: 1.4,
  })
  scene.faces.push({
    points: lidPtsTop.map(finiteVec),
    fill: '#fed7aa',
    stroke: '#c2410c',
    opacity: 0.9,
    lineWidth: 1.4,
  })

  if (u > 0.35) {
    addLabel(scene, v3(0, visR + 0.25, -0.35), `2πR ≈ ${fmt(realC, 2)}`, '#dc2626', true)
    addLabel(scene, v3(stripBot[seg].x + 0.35, visR, visH / 2), `h = ${fmt(visH, 1)}`, '#16a34a', true)
  } else {
    addLabel(scene, v3(0, 0, visH + 0.35), `R = ${fmt(realR, 2)}`, '#c2410c', true)
  }

  addSnap(scene, v3(0, visR, 0), 'M')
  addSnap(scene, v3(0, visR, visH), 'N')
  addSnap(scene, stripBot[0])
  addSnap(scene, stripBot[seg])

  const sxq = realC * visH
  const stp = sxq + 2 * Math.PI * realR * realR
  scene.metrics.push(`Mức trải mặt xung quanh: ${Math.round(u * 100)}%`)
  scene.metrics.push(`Bán kính R = ${fmt(realR, 2)} | Chiều cao h = ${fmt(visH, 1)}`)
  scene.metrics.push(`Chu vi đáy (chiều dài hình chữ nhật): 2πR ≈ ${fmt(realC, 2)}`)
  scene.metrics.push(`S_xq = 2πR·h ≈ ${fmt(sxq, 2)} | S_tp ≈ ${fmt(stp, 2)}`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'primary-box-cylinder-net-3d',
    subject: 'geometry',
    label: L('Trải hình hộp & hình trụ', 'Box & Cylinder Unwrap'),
    summary: L(
      'Đóng/mở hình khai triển của hình hộp chữ nhật và trải mặt xung quanh hình trụ thành hình chữ nhật 2πR × h.',
      'Fold/unfold a rectangular box net and unwrap a cylinder lateral surface into a 2πR × h rectangle.',
    ),
    defaultVariant: 'box-net',
    variants: [
      { id: 'box-net', label: L('Trải hình hộp chữ nhật', 'Box Net') },
      { id: 'cylinder-unwrap', label: L('Trải hình trụ 2πR × h', 'Cylinder Unwrap') },
    ],
    defaultParams: [0.45, 2.0, 2.2],
    sliders: [
      { label: L('Mức trải hình', 'Unfold'), min: 0, max: 1, step: 0.01 },
      { label: L('Rộng / Bán kính R', 'Width / Radius R'), min: 1, max: 3, step: 0.1 },
      { label: L('Chiều cao h', 'Height h'), min: 1.2, max: 3.5, step: 0.1 },
    ],
    animated: true,
    defaultRunning: false,
    grades: ['p3', 'p45'],
  },
  (obj, liveTime) => buildPrimaryBoxCylinderNet3D(obj, liveTime),
)

// ============================================================================
// 3. CẤP 1 — day-night-zones-3d (Ngày đêm & 3 đới khí hậu)
// ============================================================================

function buildDayNightZones3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const tiltDeg = getParam(obj, 0, 23.5, 0, 35)
  const speed = getParam(obj, 1, 1.0, 0, 2.5)
  const showZones = getParam(obj, 2, 1, 0, 1) >= 0.5
  const t = safeTime(liveTime)
  const spin = t * speed * 0.75
  const tilt = tiltDeg * DEG
  const R = 2.45

  // Tilted north axis leaning toward +x (Sun)
  const north = v3(Math.sin(tilt), 0, Math.cos(tilt))
  const eX = v3(Math.cos(tilt), 0, -Math.sin(tilt))
  const eY = v3(0, 1, 0)

  const earthPoint = (latRad: number, lonRad: number, rad = R): Vec3 => {
    const cl = Math.cos(latRad)
    const sl = Math.sin(latRad)
    const gx = Math.cos(lonRad + spin) * cl
    const gy = Math.sin(lonRad + spin) * cl
    return v3Add(
      v3Scale(north, sl * rad),
      v3Add(v3Scale(eX, gx * rad), v3Scale(eY, gy * rad)),
    )
  }

  // Lightweight latitude/longitude sphere (10 x 18 = 180 quads)
  const nLat = 10
  const nLon = 18
  for (let i = 0; i < nLat; i++) {
    const lat0 = -Math.PI / 2 + (Math.PI * i) / nLat
    const lat1 = -Math.PI / 2 + (Math.PI * (i + 1)) / nLat
    const midLatDeg = Math.abs(((lat0 + lat1) / 2) / DEG)
    for (let j = 0; j < nLon; j++) {
      const lon0 = (Math.PI * 2 * j) / nLon
      const lon1 = (Math.PI * 2 * (j + 1)) / nLon
      const p0 = earthPoint(lat0, lon0)
      const p1 = earthPoint(lat0, lon1)
      const p2 = earthPoint(lat1, lon1)
      const p3 = earthPoint(lat1, lon0)
      const cx = (p0.x + p1.x + p2.x + p3.x) / 4
      const lit = cx >= 0
      const stripe = j % 3 === 0

      let fill = '#3b82f6'
      if (showZones) {
        if (midLatDeg < 23.5) {
          fill = lit ? (stripe ? '#f59e0b' : '#fbbf24') : (stripe ? '#451a03' : '#78350f')
        } else if (midLatDeg < 66.5) {
          fill = lit ? (stripe ? '#22c55e' : '#38bdf8') : (stripe ? '#14532d' : '#1e3a8a')
        } else {
          fill = lit ? '#e0f2fe' : '#334155'
        }
      } else {
        fill = lit ? (stripe ? '#16a34a' : '#38bdf8') : (stripe ? '#1e293b' : '#0f172a')
      }
      addQuad(scene, p0, p1, p2, p3, fill, lit ? '#ffffff44' : '#334155', lit ? 0.96 : 0.92, 0.45)
    }
  }

  // Earth rotation axis
  const southEnd = v3Scale(north, -R * 1.4)
  const northEnd = v3Scale(north, R * 1.4)
  addLine(scene, southEnd, northEnd, '#dc2626', 2.4)
  addLabel(scene, v3Add(northEnd, v3(0, 0, 0.25)), 'Bắc (N)', '#dc2626', true)
  addLabel(scene, v3Add(southEnd, v3(0, 0, -0.25)), 'Nam (S)', '#dc2626', true)

  // Day/Night terminator circle (x = 0)
  addCircle3D(scene, v3(0, 0, 0), v3(1, 0, 0), R * 1.03, 36, '#f97316', 2.6, true)
  addLabel(scene, v3(0, 0, R * 1.18), 'Đường phân chia Ngày – Đêm', '#ea580c', true)

  // Climate zone boundary rings
  if (showZones) {
    const zones: { deg: number; color: string; name: string }[] = [
      { deg: 0, color: '#eab308', name: 'Xích đạo' },
      { deg: 23.5, color: '#ef4444', name: 'Chí tuyến Bắc' },
      { deg: -23.5, color: '#ef4444', name: 'Chí tuyến Nam' },
      { deg: 66.5, color: '#06b6d4', name: 'Vòng cực Bắc' },
      { deg: -66.5, color: '#06b6d4', name: 'Vòng cực Nam' },
    ]
    for (const z of zones) {
      const lr = z.deg * DEG
      const center = v3Scale(north, Math.sin(lr) * R * 1.02)
      const rad = Math.cos(lr) * R * 1.02
      addCircle3D(scene, center, north, rad, 32, z.color, z.deg === 0 ? 2.4 : 1.8)
      const labelPos = v3Add(center, v3Scale(eX, rad + 0.35))
      if (z.deg >= 0) {
        addLabel(scene, labelPos, z.name, z.color, z.deg === 0)
      }
    }
  }

  // Sun and parallel sunlight rays coming from +x
  scene.spheres.push({
    pos: v3(5.8, 0, 0),
    radius: 0.85,
    color: '#fbbf24',
    highlight: '#fef08a',
    label: 'Mặt Trời',
  })
  for (const rz of [-1.7, -0.85, 0, 0.85, 1.7]) {
    addArrow(scene, v3(4.85, 0, rz), v3(R + 0.45, 0, rz), '#f59e0b', 2.0)
  }
  addLabel(scene, v3(4.2, 0, 2.15), 'Tia sáng Mặt Trời', '#d97706', true)
  addLabel(scene, v3(R * 0.65, -R * 0.85, 0.2), 'BAN NGÀY', '#ca8a04', true)
  addLabel(scene, v3(-R * 0.95, -R * 0.55, 0.2), 'BAN ĐÊM', '#334155', true)

  addSnap(scene, v3(0, 0, 0), 'Tâm Trái Đất')
  addSnap(scene, v3Scale(north, R), 'Cực Bắc')
  addSnap(scene, v3Scale(north, -R), 'Cực Nam')

  const spinDeg = Math.round(posMod(spin / DEG, 360))
  scene.metrics.push(`Độ nghiêng trục Trái Đất: ${fmt(tiltDeg, 1)}°`)
  scene.metrics.push(`Góc tự quay hiện tại: ${spinDeg}° (quay từ Tây sang Đông)`)
  scene.metrics.push('Nửa hướng về Mặt Trời: Ban ngày | Nửa khuất bóng: Ban đêm')
  scene.metrics.push('3 đới khí hậu: Nhiệt đới (0°–23.5°), Ôn đới (23.5°–66.5°), Hàn đới (66.5°–90°)')
  return scene
}

registerSpace3DExperiment(
  {
    id: 'day-night-zones-3d',
    subject: 'astronomy-bio',
    label: L('Ngày – đêm & 3 đới khí hậu', 'Day, Night & Climate Zones'),
    summary: L(
      'Tia sáng Mặt Trời chiếu vào Trái Đất nghiêng tự quay tạo ngày/đêm và 3 đới khí hậu: Nhiệt, Ôn, Hàn đới.',
      'Sunlight hits a rotating tilted Earth showing day/night hemispheres and 3 climate zones.',
    ),
    defaultVariant: 'default',
    defaultParams: [23.5, 1.0, 1],
    sliders: [
      { label: L('Độ nghiêng trục', 'Axial Tilt'), min: 0, max: 35, step: 0.5, unit: '°' },
      { label: L('Tốc độ tự quay', 'Spin Speed'), min: 0, max: 2.5, step: 0.1 },
      { label: L('Hiện 3 đới khí hậu', 'Show Zones'), min: 0, max: 1, step: 1 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['p3', 'p45'],
  },
  (obj, liveTime) => buildDayNightZones3D(obj, liveTime),
)

// ============================================================================
// 4. CẤP 1 — gnomon-compass-3d (Cọc đo bóng nắng & la bàn)
// ============================================================================

function shadowCompassName(dx: number, dy: number): string {
  const ang = Math.atan2(dy, dx) / DEG
  if (ang >= -22.5 && ang < 22.5) return 'Đông'
  if (ang >= 22.5 && ang < 67.5) return 'Đông Bắc'
  if (ang >= 67.5 && ang < 112.5) return 'Bắc'
  if (ang >= 112.5 && ang < 157.5) return 'Tây Bắc'
  if (ang >= -67.5 && ang < -22.5) return 'Đông Nam'
  if (ang >= -112.5 && ang < -67.5) return 'Nam'
  if (ang >= -157.5 && ang < -112.5) return 'Tây Nam'
  return 'Tây'
}

function buildGnomonCompass3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const baseHour = getParam(obj, 0, 9.5, 6.6, 17.4)
  const stickH = getParam(obj, 1, 1.8, 1.0, 2.8)
  const maxAltDeg = getParam(obj, 2, 65, 35, 82)
  const t = safeTime(liveTime)

  const hour =
    t > 0.001
      ? 6.6 + posMod(baseHour - 6.6 + t * 1.15, 10.8)
      : baseHour

  const Rground = 4.6
  const Rsun = 4.8

  // Ground compass rose plate
  addDisk3D(scene, v3(0, 0, 0), v3(0, 0, 1), Rground, 32, '#f8fafc', '#94a3b8', 0.9, 1.5)
  addCircle3D(scene, v3(0, 0, 0.01), v3(0, 0, 1), Rground * 0.65, 28, '#cbd5e1', 1, true)
  addCircle3D(scene, v3(0, 0, 0.01), v3(0, 0, 1), Rground * 0.35, 24, '#cbd5e1', 1, true)

  // Cardinal axes (Đ = +x, T = -x, B = +y, N = -y)
  addLine(scene, v3(-Rground, 0, 0.02), v3(Rground, 0, 0.02), '#64748b', 1.4)
  addLine(scene, v3(0, -Rground, 0.02), v3(0, Rground, 0.02), '#64748b', 1.4)
  addArrow(scene, v3(0, Rground * 0.55, 0.03), v3(0, Rground * 0.95, 0.03), '#dc2626', 2.4, 'B')
  addLabel(scene, v3(Rground + 0.35, 0, 0.1), 'Đ (Đông)', '#0369a1', true)
  addLabel(scene, v3(-Rground - 0.35, 0, 0.1), 'T (Tây)', '#0369a1', true)
  addLabel(scene, v3(0, Rground + 0.38, 0.1), 'B (Bắc)', '#dc2626', true)
  addLabel(scene, v3(0, -Rground - 0.38, 0.1), 'N (Nam)', '#334155', true)

  const calcSunDir = (h: number): Vec3 => {
    const u = clamp((h - 6) / 12, 0, 1)
    const phi = u * Math.PI
    const sinAlt = Math.max(0.45, Math.sin(phi) * Math.sin(maxAltDeg * DEG))
    const alt = Math.asin(clamp(sinAlt, 0.45, 0.995))
    return v3Norm(v3(Math.cos(phi) * Math.cos(alt), -Math.sin(phi) * Math.cos(alt), Math.sin(alt)))
  }

  // Sun dome path from 6h to 18h centered at stickTop so Sun -> stickTop -> shadowTip is always strictly collinear
  const stickTop = v3(0, 0, stickH)
  const arcPts: Vec3[] = []
  for (let i = 0; i <= 24; i++) {
    const hh = 6 + (12 * i) / 24
    arcPts.push(v3Add(stickTop, v3Scale(calcSunDir(hh), Rsun)))
  }
  addPolyline(scene, arcPts, '#f59e0b', 1.8, true)
  addLabel(scene, v3Add(stickTop, v3Scale(calcSunDir(6.6), Rsun + 0.35)), '6.6h', '#b45309')
  addLabel(scene, v3Add(stickTop, v3Scale(calcSunDir(12), Rsun + 0.35)), '12h', '#b45309', true)
  addLabel(scene, v3Add(stickTop, v3Scale(calcSunDir(17.4), Rsun + 0.35)), '17.4h', '#b45309')

  const sunDir = calcSunDir(hour)
  const sunPos = v3Add(stickTop, v3Scale(sunDir, Rsun))
  const altDeg = Math.asin(clamp(sunDir.z, -1, 1)) / DEG

  scene.spheres.push({
    pos: sunPos,
    radius: 0.42,
    color: '#fbbf24',
    highlight: '#fef08a',
    label: 'Mặt Trời',
  })

  // Gnomon vertical stick
  addLine(scene, v3(0, 0, 0), stickTop, '#78350f', 4.5)
  scene.spheres.push({ pos: stickTop, radius: 0.09, color: '#451a03' })
  addLabel(scene, v3(0.25, 0.15, stickH * 0.55), `h=${fmt(stickH, 1)}`, '#78350f', true)

  // True shadow vector on Oxy plane — strictly collinear: Sun → stickTop → shEnd
  const trueLen = stickH / Math.max(0.08, Math.tan(altDeg * DEG))
  const rawDx = -stickH * (sunDir.x / Math.max(0.08, sunDir.z))
  const rawDy = -stickH * (sunDir.y / Math.max(0.08, sunDir.z))
  const rawLen = Math.hypot(rawDx, rawDy)
  const shEnd = v3(rawDx, rawDy, 0.03)

  // Draw crisp shadow wedge band on ground
  const shPerp = rawLen > 1e-4 ? v3Norm(v3(-rawDy, rawDx, 0)) : v3(0, 1, 0)
  const w0 = v3Scale(shPerp, 0.12)
  const w1 = v3Scale(shPerp, 0.06)
  addQuad(
    scene,
    v3Add(v3(0, 0, 0.03), w0),
    v3Sub(v3(0, 0, 0.03), w0),
    v3Sub(shEnd, w1),
    v3Add(shEnd, w1),
    '#334155',
    '#0f172a',
    0.78,
    0.8,
  )
  addLine(scene, v3(0, 0, 0.04), shEnd, '#0f172a', 3.4)
  addLabel(scene, v3Add(shEnd, v3(0, 0, 0.25)), 'Đầu bóng', '#0f172a', true)

  // Sun ray strictly collinear: Sun -> stick top -> shadow tip
  addLine(scene, sunPos, stickTop, '#f59e0b', 1.8, true)
  addLine(scene, stickTop, shEnd, '#f59e0b', 1.8, true)

  addSnap(scene, v3(0, 0, 0), 'Chân cọc O')
  addSnap(scene, stickTop, 'Đỉnh cọc')
  addSnap(scene, shEnd, 'Đầu bóng')

  const hh = Math.floor(hour)
  const mm = Math.round((hour - hh) * 60)
  const timeStr = `${String(hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`
  const dirText = shadowCompassName(rawDx, rawDy)

  scene.metrics.push(`Thời điểm: ${timeStr} | Độ cao Mặt Trời: ${fmt(altDeg, 1)}°`)
  scene.metrics.push(`Chiều dài bóng thật: L = h / tan(α) ≈ ${fmt(trueLen, 2)} m`)
  scene.metrics.push(`Hướng bóng trên la bàn: ${dirText}`)
  scene.metrics.push('12h trưa Mặt Trời cao nhất nên bóng ngắn nhất về phía Bắc')
  return scene
}

registerSpace3DExperiment(
  {
    id: 'gnomon-compass-3d',
    subject: 'physics',
    label: L('Cọc đo bóng nắng & la bàn', 'Gnomon Shadow & Compass'),
    summary: L(
      'Quan sát đường đi Mặt Trời từ 6h–18h và bóng 3D của cọc thẳng đứng trên mặt phẳng la bàn Đ–T–N–B.',
      'Observe the sun path from 6h–18h and the realistic 3D gnomon shadow on the E–W–S–N compass plane.',
    ),
    defaultVariant: 'default',
    defaultParams: [9.5, 1.8, 65],
    sliders: [
      { label: L('Giờ trong ngày', 'Hour'), min: 6.6, max: 17.4, step: 0.25, unit: 'h' },
      { label: L('Chiều cao cọc h', 'Stick Height'), min: 1.0, max: 2.8, step: 0.1, unit: 'm' },
      { label: L('Góc trưa cực đại', 'Noon Altitude'), min: 35, max: 82, step: 1, unit: '°' },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['p3', 'p45'],
  },
  (obj, liveTime) => buildGnomonCompass3D(obj, liveTime),
)

// ============================================================================
// 5. CẤP 2 — thcs-prism-pyramid-slant-3d (Chóp đều & Lăng trụ đứng tam giác)
// ============================================================================

function buildThcsPrismPyramidSlant3D(obj: Space3DExperimentObject): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const variant =
    obj.variant === 'tri-pyramid-regular' || obj.variant === 'tri-prism-right'
      ? obj.variant
      : 'quad-pyramid-regular'
  const a = getParam(obj, 0, 3.2, 1.8, 4.5)
  const h = getParam(obj, 1, 3.6, 1.8, 5.0)
  const O = v3(0, 0, 0)

  if (variant === 'tri-pyramid-regular') {
    const R = a / Math.sqrt(3)
    const r = a / (2 * Math.sqrt(3))
    const A = v3(0, R, 0)
    const B = v3(-a / 2, -r, 0)
    const C = v3(a / 2, -r, 0)
    const S = v3(0, 0, h)
    const I = v3Mid(B, C)
    const d = Math.hypot(h, r)

    addTri(scene, A, B, C, '#e2e8f0', '#334155', 0.85, 1.6)
    addTri(scene, S, A, B, '#bae6fd', '#0369a1', 0.55, 1.4)
    addTri(scene, S, C, A, '#93c5fd', '#1d4ed8', 0.55, 1.4)
    addTri(scene, S, B, C, '#fed7aa', '#ea580c', 0.62, 1.8)
    addTri(scene, S, O, I, '#ffedd5', '#f97316', 0.72, 1.2)

    // Height SO, base apothem OI, slant height SI = d
    addLine(scene, S, O, '#2563eb', 2.6, true)
    addLine(scene, O, I, '#16a34a', 2.2, true)
    addLine(scene, S, I, '#f97316', 3.4)
    addRightAngleMark(scene, O, v3Sub(I, O), v3Sub(S, O), 0.3, '#2563eb')
    addRightAngleMark(scene, I, v3Sub(C, I), v3Sub(S, I), 0.28, '#f97316')

    addLabel(scene, v3Add(S, v3(0, 0, 0.32)), 'S', '#0f172a', true)
    addLabel(scene, v3Add(A, v3(0, 0.32, 0)), 'A', '#0f172a', true)
    addLabel(scene, v3Add(B, v3(-0.32, -0.2, 0)), 'B', '#0f172a', true)
    addLabel(scene, v3Add(C, v3(0.32, -0.2, 0)), 'C', '#0f172a', true)
    addLabel(scene, v3Add(O, v3(-0.28, 0.12, 0)), 'O', '#2563eb', true)
    addLabel(scene, v3Add(I, v3(0, -0.35, 0)), 'I', '#ea580c', true)
    addLabel(scene, v3Add(v3Mid(S, O), v3(-0.45, 0, 0)), `h=${fmt(h, 1)}`, '#2563eb', true)
    addLabel(scene, v3Add(v3Mid(S, I), v3(0.55, -0.15, 0)), `d=${fmt(d, 2)}`, '#ea580c', true)

    addSnap(scene, S, 'S')
    addSnap(scene, A, 'A')
    addSnap(scene, B, 'B')
    addSnap(scene, C, 'C')
    addSnap(scene, O, 'O')
    addSnap(scene, I, 'I')

    const p = 1.5 * a
    const sBase = (Math.sqrt(3) / 4) * a * a
    const sxq = p * d
    const vol = (sBase * h) / 3
    scene.metrics.push(`Hình chóp tam giác đều S.ABC (a = ${fmt(a, 1)} cm, h = ${fmt(h, 1)} cm)`)
    scene.metrics.push(`Nửa chu vi đáy: p = 3a/2 = ${fmt(p, 2)} cm | Trung đoạn: d = SI = ${fmt(d, 2)} cm`)
    scene.metrics.push(`S_xq = p·d ≈ ${fmt(sxq, 2)} cm² | S_đáy = (a²√3)/4 ≈ ${fmt(sBase, 2)} cm²`)
    scene.metrics.push(`Thể tích: V = (1/3)·S_đáy·h ≈ ${fmt(vol, 2)} cm³`)
    return scene
  }

  if (variant === 'quad-pyramid-regular') {
    const ha = a / 2
    const A = v3(-ha, ha, 0)
    const B = v3(-ha, -ha, 0)
    const C = v3(ha, -ha, 0)
    const D = v3(ha, ha, 0)
    const S = v3(0, 0, h)
    const I = v3Mid(B, C)
    const d = Math.hypot(h, ha)

    addQuad(scene, A, B, C, D, '#e2e8f0', '#334155', 0.85, 1.6)
    addTri(scene, S, A, B, '#bae6fd', '#0369a1', 0.52, 1.4)
    addTri(scene, S, C, D, '#93c5fd', '#1d4ed8', 0.52, 1.4)
    addTri(scene, S, D, A, '#e0f2fe', '#0284c7', 0.48, 1.2)
    addTri(scene, S, B, C, '#fed7aa', '#ea580c', 0.62, 1.8)
    addTri(scene, S, O, I, '#ffedd5', '#f97316', 0.72, 1.2)

    addLine(scene, A, C, '#94a3b8', 1.1, true)
    addLine(scene, B, D, '#94a3b8', 1.1, true)
    addLine(scene, S, O, '#2563eb', 2.6, true)
    addLine(scene, O, I, '#16a34a', 2.2, true)
    addLine(scene, S, I, '#f97316', 3.4)
    addRightAngleMark(scene, O, v3Sub(I, O), v3Sub(S, O), 0.32, '#2563eb')
    addRightAngleMark(scene, I, v3Sub(C, I), v3Sub(S, I), 0.3, '#f97316')

    addLabel(scene, v3Add(S, v3(0, 0, 0.32)), 'S', '#0f172a', true)
    addLabel(scene, v3Add(A, v3(-0.3, 0.25, 0)), 'A', '#0f172a', true)
    addLabel(scene, v3Add(B, v3(-0.3, -0.25, 0)), 'B', '#0f172a', true)
    addLabel(scene, v3Add(C, v3(0.3, -0.25, 0)), 'C', '#0f172a', true)
    addLabel(scene, v3Add(D, v3(0.3, 0.25, 0)), 'D', '#0f172a', true)
    addLabel(scene, v3Add(O, v3(-0.28, 0.14, 0)), 'O', '#2563eb', true)
    addLabel(scene, v3Add(I, v3(0, -0.36, 0)), 'I', '#ea580c', true)
    addLabel(scene, v3Add(v3Mid(S, O), v3(-0.5, 0, 0)), `SO=h=${fmt(h, 1)}`, '#2563eb', true)
    addLabel(scene, v3Add(v3Mid(S, I), v3(0.7, -0.15, 0)), `SI=d=${fmt(d, 2)}`, '#ea580c', true)

    addSnap(scene, S, 'S')
    addSnap(scene, A, 'A')
    addSnap(scene, B, 'B')
    addSnap(scene, C, 'C')
    addSnap(scene, D, 'D')
    addSnap(scene, O, 'O')
    addSnap(scene, I, 'I')

    const p = 2 * a
    const sBase = a * a
    const sxq = p * d
    const vol = (sBase * h) / 3
    scene.metrics.push(`Hình chóp tứ giác đều S.ABCD (a = ${fmt(a, 1)} cm, h = ${fmt(h, 1)} cm)`)
    scene.metrics.push(`Nửa chu vi đáy: p = 2a = ${fmt(p, 2)} cm | Trung đoạn: d = SI = ${fmt(d, 2)} cm`)
    scene.metrics.push(`S_xq = p·d = ${fmt(sxq, 2)} cm² | S_đáy = a² = ${fmt(sBase, 2)} cm²`)
    scene.metrics.push(`Thể tích: V = (1/3)·S_đáy·h ≈ ${fmt(vol, 2)} cm³`)
    return scene
  }

  // Right triangular prism ABC.A'B'C'
  const R = a / Math.sqrt(3)
  const r = a / (2 * Math.sqrt(3))
  const A = v3(0, R, 0)
  const B = v3(-a / 2, -r, 0)
  const C = v3(a / 2, -r, 0)
  const Ap = v3(0, R, h)
  const Bp = v3(-a / 2, -r, h)
  const Cp = v3(a / 2, -r, h)
  const Op = v3(0, 0, h)

  addTri(scene, A, B, C, '#cbd5e1', '#334155', 0.85, 1.8)
  addTri(scene, Ap, Bp, Cp, '#bfdbfe', '#1d4ed8', 0.72, 1.8)
  addQuad(scene, A, B, Bp, Ap, '#bae6fd', '#0369a1', 0.52, 1.4)
  addQuad(scene, C, A, Ap, Cp, '#93c5fd', '#1d4ed8', 0.52, 1.4)
  addQuad(scene, B, C, Cp, Bp, '#fed7aa', '#ea580c', 0.55, 1.6)

  addLine(scene, A, Ap, '#2563eb', 3.0)
  addLine(scene, O, Op, '#f97316', 2.2, true)
  addLine(scene, A, B, '#0f766e', 2.4)
  addLine(scene, B, C, '#0f766e', 2.4)
  addLine(scene, C, A, '#0f766e', 2.4)

  addLabel(scene, v3Add(A, v3(0, 0.3, 0)), 'A', '#0f172a', true)
  addLabel(scene, v3Add(B, v3(-0.3, -0.2, 0)), 'B', '#0f172a', true)
  addLabel(scene, v3Add(C, v3(0.3, -0.2, 0)), 'C', '#0f172a', true)
  addLabel(scene, v3Add(Ap, v3(0, 0.3, 0.15)), "A'", '#1d4ed8', true)
  addLabel(scene, v3Add(Bp, v3(-0.3, -0.2, 0.15)), "B'", '#1d4ed8', true)
  addLabel(scene, v3Add(Cp, v3(0.3, -0.2, 0.15)), "C'", '#1d4ed8', true)
  addLabel(scene, v3Add(v3Mid(O, Op), v3(0.45, 0, 0)), `h=${fmt(h, 1)}`, '#ea580c', true)

  addSnap(scene, A, 'A')
  addSnap(scene, B, 'B')
  addSnap(scene, C, 'C')
  addSnap(scene, Ap, "A'")
  addSnap(scene, Bp, "B'")
  addSnap(scene, Cp, "C'")

  const Cperim = 3 * a
  const sBase = (Math.sqrt(3) / 4) * a * a
  const sxq = Cperim * h
  const stp = sxq + 2 * sBase
  const vol = sBase * h
  scene.metrics.push(`Lăng trụ đứng tam giác đều (cạnh a = ${fmt(a, 1)} cm, cao h = ${fmt(h, 1)} cm)`)
  scene.metrics.push(`Chu vi đáy: C_đáy = 3a = ${fmt(Cperim, 2)} cm`)
  scene.metrics.push(`S_xq = C_đáy·h = ${fmt(sxq, 2)} cm² | S_tp = ${fmt(stp, 2)} cm²`)
  scene.metrics.push(`Thể tích: V = S_đáy·h ≈ ${fmt(vol, 2)} cm³`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'thcs-prism-pyramid-slant-3d',
    subject: 'geometry',
    label: L('Chóp đều & lăng trụ đứng', 'Regular Pyramids & Prism'),
    summary: L(
      'Nhấn mạnh đường cao SO, trung đoạn SI = d màu cam, chu vi đáy và công thức S_xq = p·d, V.',
      'Highlights height SO, slant height SI = d in orange, base perimeter, S_xq = p·d and V formulas.',
    ),
    defaultVariant: 'quad-pyramid-regular',
    variants: [
      { id: 'tri-pyramid-regular', label: L('Chóp tam giác đều S.ABC', 'Triangular Pyramid') },
      { id: 'quad-pyramid-regular', label: L('Chóp tứ giác đều S.ABCD', 'Square Pyramid') },
      { id: 'tri-prism-right', label: L('Lăng trụ đứng tam giác', 'Right Triangular Prism') },
    ],
    defaultParams: [3.2, 3.6],
    sliders: [
      { label: L('Cạnh đáy a', 'Base Edge a'), min: 1.8, max: 4.5, step: 0.1, unit: 'cm' },
      { label: L('Chiều cao h', 'Height h'), min: 1.8, max: 5.0, step: 0.1, unit: 'cm' },
    ],
    animated: false,
    defaultRunning: false,
    grades: ['g7', 'g8', 'g9'],
  },
  (obj) => buildThcsPrismPyramidSlant3D(obj),
)

// ============================================================================
// 6. CẤP 2 — dc-motor-coil-3d (Động cơ điện một chiều)
// ============================================================================

function buildDcMotorCoil3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const speed = getParam(obj, 0, 1.4, 0, 3)
  const dir = getParam(obj, 1, 1, -1, 1) >= 0 ? 1 : -1
  const baseDeg = getParam(obj, 2, 20, 0, 360)
  const t = safeTime(liveTime)
  const theta = baseDeg * DEG + dir * t * speed * 1.35

  // Magnet pole N (left, red) & S (right, blue) -> B points +x
  addBox(
    scene,
    -4.1,
    -2.55,
    -1.6,
    1.6,
    -1.05,
    1.05,
    { top: '#f87171', bottom: '#b91c1c', sideX: '#ef4444', sideY: '#dc2626' },
    '#7f1d1d',
    0.88,
    1.4,
  )
  addLabel(scene, v3(-3.3, 0, 1.35), 'N (Bắc)', '#b91c1c', true)

  addBox(
    scene,
    2.55,
    4.1,
    -1.6,
    1.6,
    -1.05,
    1.05,
    { top: '#60a5fa', bottom: '#1d4ed8', sideX: '#3b82f6', sideY: '#2563eb' },
    '#1e3a8a',
    0.88,
    1.4,
  )
  addLabel(scene, v3(3.3, 0, 1.35), 'S (Nam)', '#1d4ed8', true)

  // Magnetic field lines B (N -> S)
  for (const fy of [-0.9, 0, 0.9]) {
    addArrow(scene, v3(-2.4, fy, 0), v3(2.4, fy, 0), '#0ea5e955', 1.3)
  }
  addLabel(scene, v3(0, 1.25, 0.35), 'Từ trường B', '#0284c7', true)

  // Rotation axis along y
  addLine(scene, v3(0, -3.1, 0), v3(0, 2.2, 0), '#64748b', 1.4, true)

  // Rotating coil ABCD
  const rCoil = 1.65
  const lCoil = 1.45
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  const A = v3(-rCoil * c, -lCoil, rCoil * s)
  const B = v3(-rCoil * c, lCoil, rCoil * s)
  const C = v3(rCoil * c, lCoil, -rCoil * s)
  const D = v3(rCoil * c, -lCoil, -rCoil * s)

  addQuad(scene, A, B, C, D, '#fef3c7', '#b45309', 0.14, 0.8)
  addLine(scene, A, B, '#ea580c', 3.4)
  addLine(scene, B, C, '#d97706', 3.0)
  addLine(scene, C, D, '#7c3aed', 3.4)
  addLine(scene, D, A, '#d97706', 3.0)

  addLabel(scene, v3Add(A, v3(0, -0.22, 0.2)), 'A', '#ea580c', true)
  addLabel(scene, v3Add(B, v3(0, 0.22, 0.2)), 'B', '#ea580c', true)
  addLabel(scene, v3Add(C, v3(0, 0.22, -0.2)), 'C', '#7c3aed', true)
  addLabel(scene, v3Add(D, v3(0, -0.22, -0.2)), 'D', '#7c3aed', true)

  // Commutator split-ring at y = -2.35
  const yComm = -2.35
  const rComm = 0.56
  const leadA = v3(-rComm * c, yComm, rComm * s)
  const leadD = v3(rComm * c, yComm, -rComm * s)
  addLine(scene, A, v3(-rComm * c, -lCoil, rComm * s), '#ea580c', 2.4)
  addLine(scene, v3(-rComm * c, -lCoil, rComm * s), leadA, '#ea580c', 2.4)
  addLine(scene, D, v3(rComm * c, -lCoil, -rComm * s), '#7c3aed', 2.4)
  addLine(scene, v3(rComm * c, -lCoil, -rComm * s), leadD, '#7c3aed', 2.4)

  const emitHalfRing = (startAng: number, color: string) => {
    const pts: Vec3[] = []
    const seg = 10
    const span = Math.PI - 0.34
    for (let i = 0; i <= seg; i++) {
      const ang = startAng + (span * i) / seg
      pts.push(v3(rComm * Math.cos(ang), yComm, rComm * Math.sin(ang)))
    }
    addPolyline(scene, pts, color, 4.2)
  }
  emitHalfRing(theta + Math.PI / 2 + 0.17, '#ea580c')
  emitHalfRing(theta - Math.PI / 2 + 0.17, '#7c3aed')

  // Stationary graphite brushes B1 (-) and B2 (+)
  addBox(
    scene,
    -0.88,
    -0.58,
    yComm - 0.18,
    yComm + 0.18,
    -0.2,
    0.2,
    { top: '#475569', bottom: '#0f172a', sideX: '#334155', sideY: '#1e293b' },
    '#0f172a',
    0.95,
    1,
  )
  addBox(
    scene,
    0.58,
    0.88,
    yComm - 0.18,
    yComm + 0.18,
    -0.2,
    0.2,
    { top: '#475569', bottom: '#0f172a', sideX: '#334155', sideY: '#1e293b' },
    '#0f172a',
    0.95,
    1,
  )
  addLine(scene, v3(-0.88, yComm, 0), v3(-1.55, yComm - 0.35, 0), '#0f172a', 2.2)
  addLine(scene, v3(0.88, yComm, 0), v3(1.55, yComm - 0.35, 0), '#dc2626', 2.2)
  addLabel(scene, v3(-1.75, yComm - 0.35, 0.15), dir >= 0 ? 'B1 (−)' : 'B1 (+)', dir >= 0 ? '#0f172a' : '#dc2626', true)
  addLabel(scene, v3(1.75, yComm - 0.35, 0.15), dir >= 0 ? 'B2 (+)' : 'B2 (−)', dir >= 0 ? '#dc2626' : '#0f172a', true)
  addLabel(scene, v3(0, yComm - 0.55, -0.7), 'Cổ góp bán khuyên', '#475569', true)

  // Current & force arrows: split ring guarantees left side always gets same current direction
  // In uniform B = B·x̂ with wire ∥ ŷ, Ampere force magnitude F = B·I·L is CONSTANT (torque τ = N·B·I·S·|cos θ|)
  const deadZone = Math.abs(c) < 0.12
  if (!deadZone) {
    const abIsLeft = A.x < 0
    // F = I*L x B with B = +x: (-y) x (+x) = +z (upward torque on left when dir = +1)
    const abForceZ = (abIsLeft ? 1 : -1) * dir
    const cdForceZ = -abForceZ
    const fLen = 1.25
    const mAB = v3Mid(A, B)
    const mCD = v3Mid(C, D)

    addArrow(scene, mAB, v3Add(mAB, v3(0, 0, abForceZ * fLen)), '#16a34a', 3.0, 'F₁')
    addArrow(scene, mCD, v3Add(mCD, v3(0, 0, cdForceZ * fLen)), '#16a34a', 3.0, 'F₂')

    // Small current direction arrows matching Fleming's left-hand rule
    const curDirAB = abIsLeft ? -dir : dir
    addArrow(
      scene,
      v3(mAB.x, -0.45 * curDirAB, mAB.z),
      v3(mAB.x, 0.45 * curDirAB, mAB.z),
      '#facc15',
      2.2,
      'I',
    )
    addArrow(
      scene,
      v3(mCD.x, 0.45 * curDirAB, mCD.z),
      v3(mCD.x, -0.45 * curDirAB, mCD.z),
      '#facc15',
      2.2,
      'I',
    )
  }

  addSnap(scene, v3(0, 0, 0), 'Trục quay')
  addSnap(scene, A, 'A')
  addSnap(scene, B, 'B')
  addSnap(scene, C, 'C')
  addSnap(scene, D, 'D')

  const deg = Math.round(posMod(theta / DEG, 360))
  const tauFrac = Math.abs(c)
  scene.metrics.push(`Góc khung dây ABCD: ${deg}° | Momen quay M ∝ |cos θ| = ${fmt(tauFrac, 2)}`)
  scene.metrics.push('Độ lớn lực từ F = B·I·L không đổi (vuông góc B)')
  scene.metrics.push('Từ trường B: hướng từ cực Bắc (N) → cực Nam (S)')
  scene.metrics.push(
    deadZone
      ? 'Đang qua mặt phẳng thẳng đứng: cổ góp đổi chiều dòng trong khung'
      : 'Cặp lực từ (F₁, F₂) ngược chiều tạo mô-men quay liên tục',
  )
  scene.metrics.push(`Chiều quay: ${dir > 0 ? 'Thuận' : 'Ngược'} (theo quy tắc bàn tay trái)`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'dc-motor-coil-3d',
    subject: 'physics',
    label: L('Động cơ điện một chiều', 'DC Motor Coil'),
    summary: L(
      'Khung dây ABCD quay giữa hai cực nam châm N–S với cặp lực từ F₁, F₂ và cổ góp bán khuyên đảo dòng.',
      'Rotating ABCD coil between N–S magnet poles with F₁/F₂ magnetic forces and split-ring commutator.',
    ),
    defaultVariant: 'default',
    defaultParams: [1.4, 1, 20],
    sliders: [
      { label: L('Tốc độ quay', 'Speed'), min: 0, max: 3, step: 0.1 },
      { label: L('Đảo cực dòng (-1/1)', 'Polarity'), min: -1, max: 1, step: 2 },
      { label: L('Góc ban đầu', 'Start Angle'), min: 0, max: 360, step: 5, unit: '°' },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g9'],
  },
  (obj, liveTime) => buildDcMotorCoil3D(obj, liveTime),
)

// ============================================================================
// 7. CẤP 2 — bohr-elements-1-20-3d (Mô hình Bohr 20 nguyên tố đầu H → Ca)
// ============================================================================

type ElementInfo = { z: number; sym: string; name: string; kind: string }

const ELEMENTS_1_20: ElementInfo[] = [
  { z: 1, sym: 'H', name: 'Hydrogen', kind: 'Phi kim' },
  { z: 2, sym: 'He', name: 'Helium', kind: 'Khí hiếm' },
  { z: 3, sym: 'Li', name: 'Lithium', kind: 'Kim loại' },
  { z: 4, sym: 'Be', name: 'Beryllium', kind: 'Kim loại' },
  { z: 5, sym: 'B', name: 'Boron', kind: 'Á kim' },
  { z: 6, sym: 'C', name: 'Carbon', kind: 'Phi kim' },
  { z: 7, sym: 'N', name: 'Nitrogen', kind: 'Phi kim' },
  { z: 8, sym: 'O', name: 'Oxygen', kind: 'Phi kim' },
  { z: 9, sym: 'F', name: 'Fluorine', kind: 'Phi kim' },
  { z: 10, sym: 'Ne', name: 'Neon', kind: 'Khí hiếm' },
  { z: 11, sym: 'Na', name: 'Sodium', kind: 'Kim loại' },
  { z: 12, sym: 'Mg', name: 'Magnesium', kind: 'Kim loại' },
  { z: 13, sym: 'Al', name: 'Aluminium', kind: 'Kim loại' },
  { z: 14, sym: 'Si', name: 'Silicon', kind: 'Á kim' },
  { z: 15, sym: 'P', name: 'Phosphorus', kind: 'Phi kim' },
  { z: 16, sym: 'S', name: 'Sulfur', kind: 'Phi kim' },
  { z: 17, sym: 'Cl', name: 'Chlorine', kind: 'Phi kim' },
  { z: 18, sym: 'Ar', name: 'Argon', kind: 'Khí hiếm' },
  { z: 19, sym: 'K', name: 'Potassium', kind: 'Kim loại' },
  { z: 20, sym: 'Ca', name: 'Calcium', kind: 'Kim loại' },
]

function electronShellsForZ(z: number): number[] {
  const caps = [2, 8, 8, 2]
  const out: number[] = []
  let rem = Math.round(clamp(z, 1, 20))
  for (const cap of caps) {
    if (rem <= 0) break
    const take = Math.min(cap, rem)
    out.push(take)
    rem -= take
  }
  return out
}

const SHELL_NAMES = ['K', 'L', 'M', 'N']
const SHELL_COLORS = ['#0284c7', '#16a34a', '#d97706', '#7c3aed']
const SHELL_NORMALS: Vec3[] = [
  v3(0.0, 0.22, 0.97),
  v3(0.32, -0.26, 0.91),
  v3(-0.34, 0.18, 0.92),
  v3(0.14, 0.44, 0.89),
]

function buildBohrElements3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const z = Math.round(getParam(obj, 0, 6, 1, 20))
  const speed = getParam(obj, 1, 1.0, 0, 2.5)
  const t = safeTime(liveTime)
  const info = ELEMENTS_1_20[z - 1] ?? ELEMENTS_1_20[5]
  const shells = electronShellsForZ(z)

  scene.spheres.push({
    pos: v3(0, 0, 0),
    radius: 0.56,
    color: '#ef4444',
    highlight: '#fca5a5',
    label: `+${z}`,
  })
  addSnap(scene, v3(0, 0, 0), `Hạt nhân ${info.sym}`)

  const baseR = 1.25
  const stepR = 0.86

  for (let sIdx = 0; sIdx < shells.length; sIdx++) {
    const count = shells[sIdx]
    const radius = baseR + sIdx * stepR
    const color = SHELL_COLORS[sIdx] ?? '#0284c7'
    const normal = v3Norm(SHELL_NORMALS[sIdx] ?? v3(0, 0, 1))
    const { u, v } = orthoBasis(normal)
    addCircle3D(scene, v3(0, 0, 0), normal, radius, 40, color, 1.7)

    const shellSpeed = (1.6 - sIdx * 0.28) * speed * (sIdx % 2 === 0 ? 1 : -1)
    for (let e = 0; e < count; e++) {
      const ang = (Math.PI * 2 * e) / count + t * shellSpeed + sIdx * 0.45
      const pos = v3Add(
        v3Scale(u, Math.cos(ang) * radius),
        v3Scale(v, Math.sin(ang) * radius),
      )
      scene.spheres.push({
        pos,
        radius: 0.16,
        color,
        highlight: '#f8fafc',
      })
    }

    const labelPos = v3Scale(u, radius + 0.34)
    addLabel(scene, labelPos, `${SHELL_NAMES[sIdx]} (${count}e)`, color, true)
  }

  addLabel(scene, v3(0, 0, 0.92), `${info.sym} — ${info.name}`, '#0f172a', true)

  const cfgText = shells.map((cnt, i) => `${SHELL_NAMES[i]}:${cnt}`).join(' / ')
  const outerE = shells[shells.length - 1] ?? 0
  scene.metrics.push(`Nguyên tố: ${info.name} (${info.sym}) — Z = ${z} (${info.kind})`)
  scene.metrics.push(`Hạt trong nguyên tử: ${z} proton (+), ${z} electron (−)`)
  scene.metrics.push(`Phân bố lớp electron: ${cfgText}  (${shells.join(', ')})`)
  scene.metrics.push(`Số lớp: ${shells.length} | Electron lớp ngoài cùng: ${outerE}`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'bohr-elements-1-20-3d',
    subject: 'chemistry',
    label: L('Mô hình Bohr (Z = 1..20)', 'Bohr Model Z = 1..20'),
    summary: L(
      'Chọn số hiệu nguyên tử Z từ Hydrogen (1) đến Calcium (20) để quan sát phân bố electron lớp K, L, M, N.',
      'Select atomic number Z from Hydrogen (1) to Calcium (20) to inspect K/L/M/N electron shells.',
    ),
    defaultVariant: 'default',
    defaultParams: [6, 1.0],
    sliders: [
      { label: L('Số hiệu nguyên tử Z', 'Atomic Number Z'), min: 1, max: 20, step: 1 },
      { label: L('Tốc độ electron', 'Electron Speed'), min: 0, max: 2.5, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g7'],
  },
  (obj, liveTime) => buildBohrElements3D(obj, liveTime),
)

// ============================================================================
// 8. CẤP 2 — moon-phases-eclipse-3d (Các pha Mặt Trăng, Nhật thực & Nguyệt thực)
// ============================================================================

function moonPhaseName(deg: number): string {
  const d = posMod(deg, 360)
  if (d < 20 || d >= 340) return 'Trăng non (Không trăng)'
  if (d < 70) return 'Trăng lưỡi liềm đầu tháng'
  if (d < 110) return 'Bán nguyệt đầu tháng (Thượng huyền)'
  if (d < 160) return 'Trăng khuyết đầu tháng'
  if (d < 200) return 'Trăng tròn (Vọng)'
  if (d < 250) return 'Trăng khuyết cuối tháng'
  if (d < 290) return 'Bán nguyệt cuối tháng (Hạ huyền)'
  return 'Trăng lưỡi liềm cuối tháng'
}

function addShadowCone(
  scene: Experiment3DScene,
  xStart: number,
  rStart: number,
  xEnd: number,
  rEnd: number,
  fill: string,
  stroke: string,
  opacity: number,
) {
  const seg = 12
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2
    const a1 = ((i + 1) / seg) * Math.PI * 2
    addQuad(
      scene,
      v3(xStart, Math.cos(a0) * rStart, Math.sin(a0) * rStart),
      v3(xStart, Math.cos(a1) * rStart, Math.sin(a1) * rStart),
      v3(xEnd, Math.cos(a1) * rEnd, Math.sin(a1) * rEnd),
      v3(xEnd, Math.cos(a0) * rEnd, Math.sin(a0) * rEnd),
      fill,
      stroke,
      opacity,
      0.5,
    )
  }
}

function buildMoonPhasesEclipse3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const variant =
    obj.variant === 'solar-eclipse' || obj.variant === 'lunar-eclipse'
      ? obj.variant
      : 'phases'
  const baseDeg = getParam(obj, 0, variant === 'lunar-eclipse' ? 180 : variant === 'solar-eclipse' ? 0 : 45, 0, 360)
  const speed = getParam(obj, 1, 0.8, 0, 2.0)
  const t = safeTime(liveTime)

  let deg = baseDeg
  if (variant === 'phases') {
    deg = posMod(baseDeg + t * speed * 32, 360)
  } else if (variant === 'solar-eclipse') {
    deg = t > 0.001 ? Math.sin(t * speed * 0.9) * 10 : 0
  } else {
    deg = t > 0.001 ? 180 + Math.sin(t * speed * 0.9) * 12 : 180
  }
  const theta = deg * DEG

  const sunX = 5.6
  const rEarth = 0.85
  const rOrbit = 2.65
  const rMoon = 0.36

  // Sun + parallel light rays
  scene.spheres.push({
    pos: v3(sunX, 0, 0),
    radius: 1.0,
    color: '#fbbf24',
    highlight: '#fef08a',
    label: 'Mặt Trời',
  })
  for (const ry of [-1.2, 0, 1.2]) {
    addArrow(scene, v3(4.35, ry, 0), v3(3.1, ry, 0), '#f59e0b', 1.6)
  }

  // Earth
  scene.spheres.push({
    pos: v3(0, 0, 0),
    radius: rEarth,
    color: '#2563eb',
    highlight: '#93c5fd',
    label: 'Trái Đất',
  })
  addCircle3D(scene, v3(0, 0, 0), v3(0, 0, 1), rOrbit, 48, '#94a3b8', 1.5, true)

  // Key orbit markers
  addLabel(scene, v3(rOrbit + 0.45, 0.45, 0), 'Trăng non', '#64748b')
  addLabel(scene, v3(-rOrbit - 0.55, 0.45, 0), 'Trăng tròn', '#64748b')

  const moonPos = v3(Math.cos(theta) * rOrbit, Math.sin(theta) * rOrbit, 0)
  const inLunarShadow = variant === 'lunar-eclipse' && Math.abs(moonPos.y) < rEarth + 0.1
  const inSolarAlignment = variant === 'solar-eclipse' && Math.abs(moonPos.y) < 0.65

  // Moon lit/dark hemisphere shell (or blood moon during lunar eclipse)
  const nLat = 5
  const nLon = 10
  for (let i = 0; i < nLat; i++) {
    const la0 = -Math.PI / 2 + (Math.PI * i) / nLat
    const la1 = -Math.PI / 2 + (Math.PI * (i + 1)) / nLat
    for (let j = 0; j < nLon; j++) {
      const lo0 = (Math.PI * 2 * j) / nLon
      const lo1 = (Math.PI * 2 * (j + 1)) / nLon
      const pt = (la: number, lo: number) =>
        v3Add(
          moonPos,
          v3(
            Math.cos(la) * Math.cos(lo) * rMoon,
            Math.cos(la) * Math.sin(lo) * rMoon,
            Math.sin(la) * rMoon,
          ),
        )
      const p0 = pt(la0, lo0)
      const p1 = pt(la0, lo1)
      const p2 = pt(la1, lo1)
      const p3 = pt(la1, lo0)
      const lit = (p0.x + p1.x + p2.x + p3.x) / 4 >= moonPos.x
      let fill = lit ? '#e2e8f0' : '#1e293b'
      if (inLunarShadow) fill = '#b91c1c'
      addQuad(scene, p0, p1, p2, p3, fill, '#475569', 0.96, 0.35)
    }
  }
  addLabel(
    scene,
    v3Add(moonPos, v3(0, 0, rMoon + 0.32)),
    inLunarShadow ? 'Mặt Trăng (Trăng máu)' : 'Mặt Trăng',
    inLunarShadow ? '#b91c1c' : '#0f172a',
    true,
  )

  // Shadow cones
  if (variant === 'solar-eclipse') {
    // True umbra cone oriented along the Sun -> Moon ray so it moves WITH the Moon when moonPos.y !== 0
    const sunCenter = v3(sunX, 0, 0)
    const rayDir = v3Norm(v3Sub(moonPos, sunCenter))
    const rayPerp = v3Norm(v3(-rayDir.y, rayDir.x, 0))
    const coneLen = Math.max(1.2, rOrbit - rEarth * 0.85)
    const endCenter = v3Add(moonPos, v3Scale(rayDir, coneLen))
    const rStart = rMoon * 0.95
    const rEnd = 0.14
    const seg = 12
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2
      const a1 = ((i + 1) / seg) * Math.PI * 2
      const radial = (a: number) =>
        v3Add(v3Scale(rayPerp, Math.cos(a)), v3(0, 0, Math.sin(a)))
      addQuad(
        scene,
        v3Add(moonPos, v3Scale(radial(a0), rStart)),
        v3Add(moonPos, v3Scale(radial(a1), rStart)),
        v3Add(endCenter, v3Scale(radial(a1), rEnd)),
        v3Add(endCenter, v3Scale(radial(a0), rEnd)),
        '#0f172a',
        '#475569',
        0.42,
        0.5,
      )
    }
    const sunR = 0.78
    addLine(scene, v3(sunX - 0.5, sunR, 0), v3Add(endCenter, v3Scale(rayPerp, rEnd)), '#f59e0b', 1.2, true)
    addLine(scene, v3(sunX - 0.5, -sunR, 0), v3Add(endCenter, v3Scale(rayPerp, -rEnd)), '#f59e0b', 1.2, true)
    if (inSolarAlignment) {
      scene.spheres.push({
        pos: v3(rEarth * 0.97, moonPos.y * 0.35, 0),
        radius: 0.16,
        color: '#0f172a',
        label: 'Vùng bóng tối',
      })
    }
  } else if (variant === 'lunar-eclipse') {
    addShadowCone(scene, 0, rEarth * 0.98, -4.4, 0.28, '#0f172a', '#334155', 0.44)
    addLine(scene, v3(sunX - 0.5, 0.85, 0), v3(-4.4, -0.28, 0), '#f59e0b', 1.1, true)
    addLine(scene, v3(sunX - 0.5, -0.85, 0), v3(-4.4, 0.28, 0), '#f59e0b', 1.1, true)
  } else {
    addShadowCone(scene, 0, rEarth * 0.92, -3.3, 0.35, '#1e293b', '#475569', 0.18)
  }

  addSnap(scene, v3(0, 0, 0), 'Trái Đất')
  addSnap(scene, moonPos, 'Mặt Trăng')
  addSnap(scene, v3(sunX, 0, 0), 'Mặt Trời')

  const normalizedDeg = Math.round(posMod(deg, 360))
  scene.metrics.push(`Góc quỹ đạo Mặt Trăng: ${normalizedDeg}°`)
  if (variant === 'solar-eclipse') {
    scene.metrics.push('Hiện tượng: NHẬT THỰC (Mặt Trăng ở giữa Mặt Trời & Trái Đất)')
    scene.metrics.push(
      inSolarAlignment
        ? 'Vùng bóng tối Mặt Trăng đổ trực tiếp lên Trái Đất!'
        : 'Mặt Trăng đang lệch khỏi đường thẳng Mặt Trời – Trái Đất',
    )
  } else if (variant === 'lunar-eclipse') {
    scene.metrics.push('Hiện tượng: NGUYỆT THỰC (Trái Đất ở giữa Mặt Trời & Mặt Trăng)')
    scene.metrics.push(
      inLunarShadow
        ? 'Mặt Trăng đi vào vùng bóng tối Trái Đất → ánh đỏ "Trăng máu"'
        : 'Mặt Trăng đang di chuyển qua rìa vùng bóng tối',
    )
  } else {
    scene.metrics.push(`Pha hiện tại: ${moonPhaseName(normalizedDeg)}`)
    scene.metrics.push('Nửa Mặt Trăng hướng về Mặt Trời luôn được chiếu sáng')
  }
  return scene
}

registerSpace3DExperiment(
  {
    id: 'moon-phases-eclipse-3d',
    subject: 'astronomy-bio',
    label: L('Pha Mặt Trăng, Nhật thực & Nguyệt thực', 'Moon Phases & Eclipses'),
    summary: L(
      'Mô phỏng 3D Mặt Trời – Trái Đất – Mặt Trăng, bóng tối (umbra) khi nhật thực và nguyệt thực.',
      '3D Sun–Earth–Moon simulation showing live phases and umbra shadow cones during eclipses.',
    ),
    defaultVariant: 'phases',
    variants: [
      { id: 'phases', label: L('Các pha Mặt Trăng', 'Moon Phases') },
      { id: 'solar-eclipse', label: L('Nhật thực', 'Solar Eclipse') },
      { id: 'lunar-eclipse', label: L('Nguyệt thực', 'Lunar Eclipse') },
    ],
    defaultParams: [45, 0.8],
    sliders: [
      { label: L('Góc pha Mặt Trăng', 'Phase Angle'), min: 0, max: 360, step: 5, unit: '°' },
      { label: L('Tốc độ quỹ đạo', 'Orbit Speed'), min: 0, max: 2.0, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g6'],
  },
  (obj, liveTime) => buildMoonPhasesEclipse3D(obj, liveTime),
)

// ============================================================================
// 9. CẤP 2 — earth-cutaway-coords-3d (Cấu tạo Trái Đất & Vĩ độ / Kinh độ)
// ============================================================================

function buildEarthCutawayCoords3D(obj: Space3DExperimentObject): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const latDeg = getParam(obj, 0, 21, -80, 80)
  const lonDeg = getParam(obj, 1, 106, -180, 180)

  const R = 2.75
  const rMantle = 2.46
  const rOuter = 1.3
  const rInner = 0.62

  const sph = (r: number, latD: number, lonD: number): Vec3 => {
    const la = latD * DEG
    const lo = lonD * DEG
    return v3(r * Math.cos(la) * Math.cos(lo), r * Math.cos(la) * Math.sin(lo), r * Math.sin(la))
  }

  // Outer shell skipping carved front octant: lat in [0, 90], lon in [-90, 0]
  const nLat = 8
  const nLon = 16
  for (let i = 0; i < nLat; i++) {
    const la0 = -90 + (180 * i) / nLat
    const la1 = -90 + (180 * (i + 1)) / nLat
    const laMid = (la0 + la1) / 2
    for (let j = 0; j < nLon; j++) {
      const lo0 = -180 + (360 * j) / nLon
      const lo1 = -180 + (360 * (j + 1)) / nLon
      const loMid = (lo0 + lo1) / 2
      if (laMid > 0 && loMid > -90 && loMid < 0) continue
      const fill = (i + j) % 2 === 0 ? '#2563eb' : '#1d4ed8'
      addQuad(
        scene,
        sph(R, la0, lo0),
        sph(R, la0, lo1),
        sph(R, la1, lo1),
        sph(R, la1, lo0),
        fill,
        '#60a5fa55',
        0.52,
        0.65,
      )
    }
  }

  // 3 flat cross-section planes exposing the 4 internal layers
  const planes: { u: Vec3; v: Vec3 }[] = [
    { u: v3(1, 0, 0), v: v3(0, -1, 0) }, // Equatorial z = 0 (x>=0, y<=0)
    { u: v3(1, 0, 0), v: v3(0, 0, 1) }, // Greenwich meridian y = 0 (x>=0, z>=0)
    { u: v3(0, -1, 0), v: v3(0, 0, 1) }, // -90° meridian x = 0 (y<=0, z>=0)
  ]
  const layers = [
    { r0: 0, r1: rInner, fill: '#fde047', stroke: '#ca8a04' },
    { r0: rInner, r1: rOuter, fill: '#f97316', stroke: '#c2410c' },
    { r0: rOuter, r1: rMantle, fill: '#dc2626', stroke: '#991b1b' },
    { r0: rMantle, r1: R, fill: '#78350f', stroke: '#451a03' },
  ]
  for (const pl of planes) {
    for (const ly of layers) {
      addSector3D(scene, v3(0, 0, 0), pl.u, pl.v, ly.r0, ly.r1, 0, Math.PI / 2, 10, ly.fill, ly.stroke, 0.94, 0.8)
    }
  }

  // Layer labels inside the cutaway
  addLabel(scene, v3(0.32, -0.32, 0.32), 'Nhân trong', '#854d0e', true)
  addLabel(scene, v3(0.85, -0.5, 0.55), 'Nhân ngoài', '#c2410c', true)
  addLabel(scene, v3(1.5, -1.05, 0.95), 'Manti', '#fef2f2', true)
  addLabel(scene, v3(2.35, -1.35, 0.3), 'Vỏ', '#451a03', true)

  // Axis & Great Circles (Equator & Prime Meridian)
  addLine(scene, v3(0, 0, -R - 0.55), v3(0, 0, R + 0.65), '#334155', 2.2)
  addLabel(scene, v3(0, 0, R + 0.82), 'Bắc (90°B)', '#0f172a', true)
  addLabel(scene, v3(0, 0, -R - 0.78), 'Nam (90°N)', '#0f172a', true)

  addCircle3D(scene, v3(0, 0, 0), v3(0, 0, 1), R * 1.015, 48, '#f59e0b', 2.2)
  addLabel(scene, v3(-R - 0.45, 0, 0), 'Xích đạo 0°', '#b45309', true)

  const greenwichPts: Vec3[] = []
  for (let i = -90; i <= 90; i += 6) greenwichPts.push(sph(R * 1.015, i, 0))
  addPolyline(scene, greenwichPts, '#eab308', 2.2)
  addLabel(scene, sph(R + 0.35, -25, 0), 'KT gốc 0°', '#a16207', true)

  // Selected latitude parallel & longitude meridian
  const latR = R * 1.02 * Math.cos(latDeg * DEG)
  const latZ = R * 1.02 * Math.sin(latDeg * DEG)
  addCircle3D(scene, v3(0, 0, latZ), v3(0, 0, 1), latR, 40, '#22c55e', 2.0, true)

  const merPts: Vec3[] = []
  for (let i = -90; i <= 90; i += 6) merPts.push(sph(R * 1.02, i, lonDeg))
  addPolyline(scene, merPts, '#06b6d4', 2.2, true)

  // Marker pin P(φ, λ)
  const pinBase = sph(R * 1.01, latDeg, lonDeg)
  const pinTop = sph(R * 1.24, latDeg, lonDeg)
  addLine(scene, pinBase, pinTop, '#dc2626', 2.6)
  scene.spheres.push({ pos: pinTop, radius: 0.16, color: '#ef4444', highlight: '#fecaca' })

  const latStr = `${fmt(Math.abs(latDeg), 0)}°${latDeg >= 0 ? 'B' : 'N'}`
  const lonStr = `${fmt(Math.abs(lonDeg), 0)}°${lonDeg >= 0 ? 'Đ' : 'T'}`
  addLabel(scene, v3Add(pinTop, v3(0, 0, 0.28)), `P(${latStr}, ${lonStr})`, '#dc2626', true)

  addSnap(scene, v3(0, 0, 0), 'Tâm Trái Đất')
  addSnap(scene, pinBase, 'Điểm P')
  addSnap(scene, v3(0, 0, R), 'Cực Bắc')

  scene.metrics.push(`Tọa độ điểm P: Vĩ độ φ = ${latStr}, Kinh độ λ = ${lonStr}`)
  scene.metrics.push('Vỏ: 5–70 km | Manti: 70–2900 km')
  scene.metrics.push('Nhân ngoài: 2900–5150 km (lỏng, Fe–Ni)')
  scene.metrics.push('Nhân trong: 5150–6371 km (rắn, nhiệt độ rất cao)')
  return scene
}

registerSpace3DExperiment(
  {
    id: 'earth-cutaway-coords-3d',
    subject: 'astronomy-bio',
    label: L('Cấu tạo Trái Đất & Kinh – Vĩ độ', 'Earth Cutaway & Coordinates'),
    summary: L(
      'Mặt cắt 4 lớp Trái Đất (Vỏ, Manti, Nhân ngoài, Nhân trong) kèm ghim tọa độ vĩ độ φ / kinh độ λ.',
      'Cutaway showing Crust, Mantle, Outer & Inner Core plus adjustable latitude φ / longitude λ pin.',
    ),
    defaultVariant: 'default',
    defaultParams: [21, 106],
    sliders: [
      { label: L('Vĩ độ φ (+Bắc/-Nam)', 'Latitude φ'), min: -80, max: 80, step: 1, unit: '°' },
      { label: L('Kinh độ λ (+Đông/-Tây)', 'Longitude λ'), min: -180, max: 180, step: 2, unit: '°' },
    ],
    animated: false,
    defaultRunning: false,
    grades: ['g6', 'g7', 'g8'],
  },
  (obj) => buildEarthCutawayCoords3D(obj),
)

// ============================================================================
// 10. CẤP 2 — cell-cutaway-3d (Mặt cắt 3D Tế bào Thực vật & Động vật)
// ============================================================================

function buildCellCutaway3D(obj: Space3DExperimentObject): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const isPlant = obj.variant !== 'animal-cell'
  const showLabels = getParam(obj, 0, 1, 0, 1) >= 0.5

  if (isPlant) {
    const x0 = -2.65
    const x1 = 2.65
    const y0 = -2.0
    const y1 = 2.0
    const z0 = 0
    const z1 = 2.35
    const wt = 0.22

    // Rigid cellulose cell wall cutaway (bottom + back + left + low front rim)
    addQuad(scene, v3(x0, y0, z0), v3(x1, y0, z0), v3(x1, y1, z0), v3(x0, y1, z0), '#15803d', '#14532d', 0.94, 1.5)
    addQuad(scene, v3(x0, y1, z0), v3(x1, y1, z0), v3(x1, y1, z1), v3(x0, y1, z1), '#166534', '#14532d', 0.92, 1.5)
    addQuad(scene, v3(x0, y0, z0), v3(x0, y1, z0), v3(x0, y1, z1), v3(x0, y0, z1), '#15803d', '#14532d', 0.92, 1.5)
    addQuad(scene, v3(x1, y0, z0), v3(x1, y1, z0), v3(x1, y1, z1 * 0.55), v3(x1, y0, z1 * 0.55), '#16a34a', '#14532d', 0.65, 1.2)
    addQuad(scene, v3(x0, y0, z0), v3(x1, y0, z0), v3(x1, y0, z1 * 0.35), v3(x0, y0, z1 * 0.35), '#22c55e', '#14532d', 0.45, 1.2)

    // Cytoplasm inner surface
    addQuad(
      scene,
      v3(x0 + wt, y0 + wt, z0 + 0.14),
      v3(x1 - wt, y0 + wt, z0 + 0.14),
      v3(x1 - wt, y1 - wt, z0 + 0.14),
      v3(x0 + wt, y1 - wt, z0 + 0.14),
      '#dcfce7',
      '#16a34a',
      0.92,
      1.6,
    )

    // Central large vacuole (sky blue box/cushion)
    addBox(
      scene,
      -2.05,
      0.25,
      -0.85,
      1.25,
      0.24,
      1.62,
      { top: '#bae6fd', bottom: '#38bdf8', sideX: '#7dd3fc', sideY: '#38bdf8' },
      '#0284c7',
      0.66,
      1.1,
    )

    // Nucleus + nucleolus + ER ribbon
    const nuc = v3(1.38, 0.58, 1.05)
    scene.spheres.push({ pos: nuc, radius: 0.7, color: '#7e22ce', highlight: '#c084fc' })
    scene.spheres.push({ pos: v3Add(nuc, v3(0.08, -0.05, 0.12)), radius: 0.28, color: '#3b0764', highlight: '#a855f7' })
    addCircle3D(scene, v3Add(nuc, v3(0, 0, -0.25)), v3(0, 0, 1), 0.96, 20, '#9333ea', 2.0, true)

    // Chloroplasts (green capsules)
    const chloroCoords: Vec3[] = [
      v3(1.55, -1.05, 0.55),
      v3(-0.35, -1.35, 0.5),
      v3(-1.75, -1.35, 0.52),
      v3(0.45, 1.4, 0.72),
    ]
    for (const cp of chloroCoords) {
      addCapsule(scene, cp, v3(1, 0.35, 0), 0.28, 0.2, '#10b981', '#065f46', 0.94)
    }

    // Mitochondria (orange-red capsules)
    const mitoCoords: Vec3[] = [v3(0.7, -1.15, 0.5), v3(1.85, -0.2, 0.52), v3(-1.2, 1.48, 0.65)]
    for (const mp of mitoCoords) {
      addCapsule(scene, mp, v3(0.4, 1, 0.15), 0.26, 0.16, '#f97316', '#9a3412', 0.94)
    }

    // Golgi apparatus (stacked amber arcs)
    for (let i = 0; i < 3; i++) {
      addLine(
        scene,
        v3(0.5 + i * 0.14, 0.25, 0.45 + i * 0.16),
        v3(0.75 + i * 0.12, -0.42, 0.45 + i * 0.16),
        '#eab308',
        2.6,
      )
    }

    if (showLabels) {
      addLabel(scene, v3(x0 - 0.15, 0, z1 * 0.8), 'Vách tế bào', '#14532d', true)
      addLabel(scene, v3(-0.9, 0.2, 1.92), 'Không bào trung tâm', '#0369a1', true)
      addLabel(scene, v3Add(nuc, v3(0, 0, 0.95)), 'Nhân & nhân con', '#6b21a8', true)
      addLabel(scene, v3(1.6, -1.05, 0.95), 'Lục lạp', '#065f46', true)
      addLabel(scene, v3(0.7, -1.2, 0.9), 'Ti thể', '#c2410c', true)
      addLabel(scene, v3(0.45, -0.1, 1.05), 'Bộ máy Golgi', '#a16207')
    }

    addSnap(scene, nuc, 'Nhân tế bào')
    addSnap(scene, v3(-0.9, 0.2, 0.9), 'Không bào')
    addSnap(scene, chloroCoords[0], 'Lục lạp')
    addSnap(scene, mitoCoords[0], 'Ti thể')

    scene.metrics.push('Tế bào thực vật (mặt cắt 3D)')
    scene.metrics.push('Đặc trưng riêng: Vách cellulose cứng, Lục lạp (quang hợp), Không bào trung tâm lớn')
    scene.metrics.push('Bào quan chung: Nhân, nhân con, tế bào chất, ti thể, lưới nội chất, Golgi')
    return scene
  }

  // Animal cell: rounded bowl cutaway
  const R = 2.6
  const zScale = 0.62
  const segLat = 5
  const segLon = 18
  for (let i = 0; i < segLat; i++) {
    const la0 = -Math.PI / 2 + ((Math.PI / 2) * i) / segLat
    const la1 = -Math.PI / 2 + ((Math.PI / 2) * (i + 1)) / segLat
    for (let j = 0; j < segLon; j++) {
      const lo0 = (Math.PI * 2 * j) / segLon
      const lo1 = (Math.PI * 2 * (j + 1)) / segLon
      const pt = (la: number, lo: number) =>
        v3(R * Math.cos(la) * Math.cos(lo), R * Math.cos(la) * Math.sin(lo), 1.6 + R * zScale * Math.sin(la))
      addQuad(
        scene,
        pt(la0, lo0),
        pt(la0, lo1),
        pt(la1, lo1),
        pt(la1, lo0),
        (i + j) % 2 === 0 ? '#fda4af' : '#fb7185',
        '#be123c',
        0.78,
        0.7,
      )
    }
  }

  // Cytoplasm flat top cutaway disk
  const zCut = 1.6
  addDisk3D(scene, v3(0, 0, zCut), v3(0, 0, 1), R * 0.99, 28, '#ffe4e6', '#be123c', 0.92, 2.0)

  // Nucleus + nucleolus + ER rings
  const nuc = v3(-0.15, 0.25, zCut + 0.18)
  scene.spheres.push({ pos: nuc, radius: 0.78, color: '#7e22ce', highlight: '#c084fc' })
  scene.spheres.push({ pos: v3Add(nuc, v3(0.08, -0.04, 0.18)), radius: 0.3, color: '#3b0764', highlight: '#a855f7' })
  addCircle3D(scene, v3Add(nuc, v3(0, 0, 0.05)), v3(0, 0, 1), 1.05, 22, '#0284c7', 2.0, true)

  // Mitochondria
  const mitoCoords: Vec3[] = [
    v3(1.55, 0.45, zCut + 0.18),
    v3(-1.55, -0.55, zCut + 0.18),
    v3(0.85, -1.42, zCut + 0.18),
    v3(-0.95, 1.4, zCut + 0.18),
  ]
  for (const mp of mitoCoords) {
    addCapsule(scene, mp, v3(0.8, 0.45, 0), 0.28, 0.17, '#f97316', '#9a3412', 0.95)
  }

  // Small vacuoles & lysosomes/centrosome
  scene.spheres.push({ pos: v3(1.45, -0.75, zCut + 0.2), radius: 0.22, color: '#38bdf8', highlight: '#e0f2fe' })
  scene.spheres.push({ pos: v3(-1.62, 0.72, zCut + 0.18), radius: 0.18, color: '#38bdf8', highlight: '#e0f2fe' })
  scene.spheres.push({ pos: v3(0.75, 1.25, zCut + 0.2), radius: 0.16, color: '#facc15', highlight: '#fef9c3' })
  scene.spheres.push({ pos: v3(-0.45, -1.45, zCut + 0.18), radius: 0.16, color: '#ec4899', highlight: '#fbcfe8' })

  // Golgi stack
  for (let i = 0; i < 3; i++) {
    addLine(
      scene,
      v3(0.85 + i * 0.14, 0.85, zCut + 0.2 + i * 0.1),
      v3(1.18 + i * 0.12, 0.22, zCut + 0.2 + i * 0.1),
      '#eab308',
      2.6,
    )
  }

  if (showLabels) {
    addLabel(scene, v3(0, -R - 0.35, zCut), 'Màng sinh chất', '#be123c', true)
    addLabel(scene, v3Add(nuc, v3(0, 0, 1.0)), 'Nhân & nhân con', '#6b21a8', true)
    addLabel(scene, v3(1.55, 0.45, zCut + 0.56), 'Ti thể', '#c2410c', true)
    addLabel(scene, v3(1.45, -0.75, zCut + 0.56), 'Không bào nhỏ', '#0369a1')
    addLabel(scene, v3(0.75, 1.25, zCut + 0.55), 'Trung thể', '#a16207')
    addLabel(scene, v3(-0.45, -1.45, zCut + 0.54), 'Tiêu thể', '#be185d')
  }

  addSnap(scene, nuc, 'Nhân tế bào')
  addSnap(scene, mitoCoords[0], 'Ti thể')
  addSnap(scene, v3(1.45, -0.75, zCut + 0.2), 'Không bào nhỏ')

  scene.metrics.push('Tế bào động vật (mặt cắt 3D)')
  scene.metrics.push('KHÔNG có vách tế bào cellulose và KHÔNG có lục lạp')
  scene.metrics.push('Đặc trưng: Trung thể, tiêu thể, không bào nhỏ (hoặc không có), màng linh hoạt')
  return scene
}

registerSpace3DExperiment(
  {
    id: 'cell-cutaway-3d',
    subject: 'astronomy-bio',
    label: L('Mặt cắt tế bào 3D', '3D Cell Cutaway'),
    summary: L(
      'So sánh mặt cắt 3D tế bào thực vật (vách, lục lạp, không bào lớn) và tế bào động vật.',
      'Compare 3D cutaway of plant cell (cell wall, chloroplasts, large vacuole) and animal cell.',
    ),
    defaultVariant: 'plant-cell',
    variants: [
      { id: 'plant-cell', label: L('Tế bào thực vật', 'Plant Cell') },
      { id: 'animal-cell', label: L('Tế bào động vật', 'Animal Cell') },
    ],
    defaultParams: [1],
    sliders: [
      { label: L('Hiện nhãn bào quan', 'Show Labels'), min: 0, max: 1, step: 1 },
    ],
    animated: false,
    defaultRunning: false,
    grades: ['g6', 'g10'],
  },
  (obj) => buildCellCutaway3D(obj),
)

export const SPACE3D_K12_C1_C2_IDS = [
  'unit-cubes-volume-3d',
  'primary-box-cylinder-net-3d',
  'day-night-zones-3d',
  'gnomon-compass-3d',
  'thcs-prism-pyramid-slant-3d',
  'dc-motor-coil-3d',
  'bohr-elements-1-20-3d',
  'moon-phases-eclipse-3d',
  'earth-cutaway-coords-3d',
  'cell-cutaway-3d',
] as const
