import {
  emptyExperiment3DScene,
  registerSpace3DExperiment,
  type Experiment3DScene,
  type I18nLabel,
  type Scene3DArrow,
  type Scene3DFace,
  type Scene3DLabel,
  type Scene3DLine,
} from './space3d-registry'
import {
  v3,
  v3Add,
  v3Cross,
  v3Dist,
  v3Dot,
  v3Len,
  v3Lerp,
  v3Mid,
  v3Norm,
  v3Scale,
  v3Sub,
} from './space3d-math'
import type { Space3DExperimentObject, Vec3 } from './space3d-types'

const DEG = Math.PI / 180

function L(vi: string, en: string, zh: string, ja: string, ko: string): I18nLabel {
  return [vi, en, zh, ja, ko]
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min
  return Math.max(min, Math.min(max, val))
}

function param(
  obj: Space3DExperimentObject,
  idx: number,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = obj.params?.[idx]
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return clamp(fallback, min, max)
  return clamp(raw, min, max)
}

function safeTime(t: number): number {
  return Number.isFinite(t) ? Math.max(0, t) : 0
}

function posMod(a: number, m: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(m) || m <= 0) return 0
  return ((a % m) + m) % m
}

function bounce01(x: number): number {
  return 1 - Math.abs(posMod(x, 2) - 1)
}

function fmt(n: number, digits = 2): string {
  return Number.isFinite(n) ? n.toFixed(digits) : '0.00'
}

function fVec(p: Vec3): Vec3 {
  return {
    x: Number.isFinite(p.x) ? p.x : 0,
    y: Number.isFinite(p.y) ? p.y : 0,
    z: Number.isFinite(p.z) ? p.z : 0,
  }
}

function pushPoly(
  lines: Scene3DLine[],
  pts: Vec3[],
  color: string,
  width = 2,
  dashed = false,
  closed = false,
): void {
  if (pts.length < 2) return
  for (let i = 0; i < pts.length - 1; i++) {
    lines.push({ a: fVec(pts[i]), b: fVec(pts[i + 1]), color, width, dashed })
  }
  if (closed && pts.length > 2) {
    lines.push({ a: fVec(pts[pts.length - 1]), b: fVec(pts[0]), color, width, dashed })
  }
}

function orthoBasis(normal: Vec3): { u: Vec3; v: Vec3 } {
  const n = v3Norm(normal)
  const ref = Math.abs(n.z) < 0.85 ? v3(0, 0, 1) : v3(1, 0, 0)
  const u = v3Norm(v3Cross(ref, n))
  const v = v3Norm(v3Cross(n, u))
  return { u, v }
}

function circlePoints(center: Vec3, normal: Vec3, radius: number, segs: number): Vec3[] {
  const r = Math.max(0.01, radius)
  const { u, v } = orthoBasis(normal)
  const pts: Vec3[] = []
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2
    pts.push(
      fVec(
        v3Add(
          center,
          v3Add(v3Scale(u, Math.cos(a) * r), v3Scale(v, Math.sin(a) * r)),
        ),
      ),
    )
  }
  return pts
}

function pushDisc(
  faces: Scene3DFace[],
  lines: Scene3DLine[],
  center: Vec3,
  normal: Vec3,
  radius: number,
  segs: number,
  fill: string,
  stroke?: string,
  opacity = 0.28,
  lineWidth = 1.6,
): void {
  const pts = circlePoints(center, normal, radius, segs)
  faces.push({ points: pts, fill, stroke, opacity, lineWidth })
  if (stroke) pushPoly(lines, pts, stroke, lineWidth, false, true)
}

function pushCylinder(
  faces: Scene3DFace[],
  a: Vec3,
  b: Vec3,
  radius: number,
  segs: number,
  fill: string,
  stroke?: string,
  opacity = 0.45,
  withCaps = true,
  capFill?: string,
): void {
  const axis = v3Sub(b, a)
  if (v3Len(axis) < 1e-5) return
  const r = Math.max(0.02, radius)
  const pa = circlePoints(a, axis, r, segs)
  const pb = circlePoints(b, axis, r, segs)
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs
    faces.push({
      points: [pa[i], pa[j], pb[j], pb[i]],
      fill,
      stroke,
      opacity,
      lineWidth: 0.7,
    })
  }
  if (withCaps) {
    faces.push({ points: [...pa].reverse(), fill: capFill ?? fill, stroke, opacity: Math.min(1, opacity + 0.12), lineWidth: 0.8 })
    faces.push({ points: pb, fill: capFill ?? fill, stroke, opacity: Math.min(1, opacity + 0.12), lineWidth: 0.8 })
  }
}

function pushBox(
  faces: Scene3DFace[],
  lines: Scene3DLine[],
  min: Vec3,
  max: Vec3,
  fill: string,
  stroke: string,
  opacity = 0.2,
  lineWidth = 1.2,
): void {
  const p000 = fVec(v3(min.x, min.y, min.z))
  const p100 = fVec(v3(max.x, min.y, min.z))
  const p110 = fVec(v3(max.x, max.y, min.z))
  const p010 = fVec(v3(min.x, max.y, min.z))
  const p001 = fVec(v3(min.x, min.y, max.z))
  const p101 = fVec(v3(max.x, min.y, max.z))
  const p111 = fVec(v3(max.x, max.y, max.z))
  const p011 = fVec(v3(min.x, max.y, max.z))

  const quads: Vec3[][] = [
    [p000, p100, p110, p010],
    [p001, p101, p111, p011],
    [p000, p100, p101, p001],
    [p100, p110, p111, p101],
    [p110, p010, p011, p111],
    [p010, p000, p001, p011],
  ]
  for (const q of quads) {
    faces.push({ points: q, fill, stroke, opacity, lineWidth: 0.6 })
  }
  const edges: [Vec3, Vec3][] = [
    [p000, p100], [p100, p110], [p110, p010], [p010, p000],
    [p001, p101], [p101, p111], [p111, p011], [p011, p001],
    [p000, p001], [p100, p101], [p110, p111], [p010, p011],
  ]
  for (const [a, b] of edges) {
    lines.push({ a, b, color: stroke, width: lineWidth })
  }
}

function pushAxes(
  arrows: Scene3DArrow[],
  labels: Scene3DLabel[],
  len = 3.2,
  origin: Vec3 = v3(0, 0, 0),
): void {
  const ox = v3Add(origin, v3(len, 0, 0))
  const oy = v3Add(origin, v3(0, len, 0))
  const oz = v3Add(origin, v3(0, 0, len))
  arrows.push({ from: origin, to: ox, color: '#dc2626', width: 1.8 })
  arrows.push({ from: origin, to: oy, color: '#16a34a', width: 1.8 })
  arrows.push({ from: origin, to: oz, color: '#2563eb', width: 1.8 })
  labels.push({ pos: v3Add(ox, v3(0.22, 0, 0)), text: 'x', color: '#dc2626', bold: true })
  labels.push({ pos: v3Add(oy, v3(0, 0.22, 0)), text: 'y', color: '#16a34a', bold: true })
  labels.push({ pos: v3Add(oz, v3(0, 0, 0.22)), text: 'z', color: '#2563eb', bold: true })
  labels.push({ pos: v3Add(origin, v3(-0.22, -0.22, -0.18)), text: 'O', color: '#334155', bold: true })
}

function pushRightAngle(
  lines: Scene3DLine[],
  vertex: Vec3,
  dirA: Vec3,
  dirB: Vec3,
  size = 0.28,
  color = '#e11d48',
): void {
  const u = v3Scale(v3Norm(dirA), size)
  const v = v3Scale(v3Norm(dirB), size)
  const p1 = fVec(v3Add(vertex, u))
  const p2 = fVec(v3Add(p1, v))
  const p3 = fVec(v3Add(vertex, v))
  lines.push({ a: p1, b: p2, color, width: 1.8 })
  lines.push({ a: p2, b: p3, color, width: 1.8 })
}

function closestPointsOnLines(
  p1: Vec3,
  d1: Vec3,
  p2: Vec3,
  d2: Vec3,
): { m: Vec3; n: Vec3; t: number; s: number; dist: number } {
  const u = v3Norm(d1)
  const v = v3Norm(d2)
  const w0 = v3Sub(p1, p2)
  const a = v3Dot(u, u)
  const b = v3Dot(u, v)
  const c = v3Dot(v, v)
  const d = v3Dot(u, w0)
  const e = v3Dot(v, w0)
  const denom = a * c - b * b
  let t = 0
  let s = 0
  if (Math.abs(denom) > 1e-8) {
    t = (b * e - c * d) / denom
    s = (a * e - b * d) / denom
  }
  const m = fVec(v3Add(p1, v3Scale(u, t)))
  const n = fVec(v3Add(p2, v3Scale(v, s)))
  return { m, n, t, s, dist: v3Dist(m, n) }
}

function sanitizeScene(scene: Experiment3DScene): Experiment3DScene {
  scene.faces = scene.faces.filter((f) => f.points.length >= 3 && f.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)))
  scene.lines = scene.lines.filter((l) => Number.isFinite(l.a.x) && Number.isFinite(l.a.y) && Number.isFinite(l.a.z) && Number.isFinite(l.b.x) && Number.isFinite(l.b.y) && Number.isFinite(l.b.z))
  scene.arrows = scene.arrows.filter((a) => Number.isFinite(a.from.x) && Number.isFinite(a.from.y) && Number.isFinite(a.from.z) && Number.isFinite(a.to.x) && Number.isFinite(a.to.y) && Number.isFinite(a.to.z))
  scene.spheres = scene.spheres.filter((s) => Number.isFinite(s.pos.x) && Number.isFinite(s.pos.y) && Number.isFinite(s.pos.z) && Number.isFinite(s.radius) && s.radius > 0)
  scene.labels = scene.labels.filter((lb) => Number.isFinite(lb.pos.x) && Number.isFinite(lb.pos.y) && Number.isFinite(lb.pos.z))
  scene.snapPoints = scene.snapPoints.filter((sp) => Number.isFinite(sp.pos.x) && Number.isFinite(sp.pos.y) && Number.isFinite(sp.pos.z))
  return scene
}

/* ============================================================================
 * 1. CONIC DOUBLE CONE 3D (Toán 10 — Ba đường conic)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'conic-double-cone-3d',
    subject: 'geometry',
    grades: ['g10'],
    label: L(
      'Thiết diện nón đôi (3 đường conic)',
      'Double-Cone Conic Sections',
      '双圆锥圆锥曲线截面',
      '双円錐の円錐曲線断面',
      '쌍원뿔 원뿔곡선 단면',
    ),
    summary: L(
      'Mặt phẳng (P) cắt mặt nón tròn xoay hai phần tạo đường tròn, elip, parabol hoặc hypebol.',
      'Adjustable plane slicing a double cone to reveal circle, ellipse, parabola, or hyperbola.',
      '可调平面切割双圆锥形成圆、椭圆、抛物线与双曲线。',
      '平面で双円錐を切り、円・楕円・放物線・双曲線を表示。',
      '조절 가능한 평면으로 쌍원뿔을 잘라 원·타원·포물선·쌍곡선을 표시.',
    ),
    defaultVariant: 'ellipse',
    variants: [
      { id: 'circle', label: L('Đường tròn', 'Circle', '圆', '円', '원') },
      { id: 'ellipse', label: L('Elip', 'Ellipse', '椭圆', '楕円', '타원') },
      { id: 'parabola', label: L('Parabol', 'Parabola', '抛物线', '放物線', '포물선') },
      { id: 'hyperbola', label: L('Hypebol', 'Hyperbola', '双曲线', '双曲線', '쌍곡선') },
    ],
    defaultParams: [32, 1.25, 0],
    sliders: [
      { label: L('Nửa góc ở đỉnh α', 'Half-apex angle α', '半顶角 α', '半頂角 α', '반꼭지각 α'), min: 20, max: 45, step: 1, unit: '°' },
      { label: L('Khoảng cách d từ O', 'Plane offset d', '平面距离 d', '平面距離 d', '평면 거리 d'), min: 0.5, max: 2.0, step: 0.05 },
      { label: L('Tinh chỉnh góc Δβ', 'Tilt offset Δβ', '倾角微调 Δβ', '傾き微調整 Δβ', '기울기 보정 Δβ'), min: -20, max: 20, step: 1, unit: '°' },
    ],
    animated: false,
    defaultRunning: false,
  },
  (obj) => {
    const sc = emptyExperiment3DScene()
    const alphaDeg = param(obj, 0, 32, 20, 45)
    const dOff = param(obj, 1, 1.25, 0.5, 2.0)
    const deltaBeta = param(obj, 2, 0, -20, 20)
    const alpha = alphaDeg * DEG
    const k = Math.tan(alpha)
    const gammaDeg = 90 - alphaDeg
    const H = 3.0
    const segs = 22

    const variant = obj.variant || 'ellipse'
    const baseBeta =
      variant === 'circle'
        ? 0
        : variant === 'ellipse'
          ? Math.max(12, gammaDeg * 0.48)
          : variant === 'parabola'
            ? gammaDeg
            : Math.min(89, gammaDeg + 20)
    const betaDeg = clamp(baseBeta + deltaBeta, 0, 90)
    const beta = betaDeg * DEG
    const d = variant === 'hyperbola' ? Math.min(dOff, 0.85) : dOff

    // Upper and lower cone nappes around Oz
    const rimUp: Vec3[] = []
    const rimDn: Vec3[] = []
    for (let i = 0; i < segs; i++) {
      const phi = (i / segs) * Math.PI * 2
      const r = H * k
      rimUp.push(fVec(v3(Math.cos(phi) * r, Math.sin(phi) * r, H)))
      rimDn.push(fVec(v3(Math.cos(phi) * r, Math.sin(phi) * r, -H)))
    }
    const apex = v3(0, 0, 0)
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs
      sc.faces.push({ points: [apex, rimUp[i], rimUp[j]], fill: '#38bdf8', stroke: '#0284c7', opacity: 0.16, lineWidth: 0.45 })
      sc.faces.push({ points: [apex, rimDn[j], rimDn[i]], fill: '#818cf8', stroke: '#4f46e5', opacity: 0.15, lineWidth: 0.45 })
    }
    pushPoly(sc.lines, rimUp, '#0284c7', 1.4, false, true)
    pushPoly(sc.lines, rimDn, '#4f46e5', 1.4, false, true)

    // Oz axis
    sc.arrows.push({ from: v3(0, 0, -H - 0.3), to: v3(0, 0, H + 0.55), color: '#1e293b', width: 1.6 })
    sc.labels.push({ pos: v3(0.18, 0, H + 0.58), text: 'z', color: '#1e293b', bold: true })
    sc.spheres.push({ pos: apex, radius: 0.1, color: '#0f172a', label: 'O' })
    sc.snapPoints.push({ pos: apex, label: 'Đỉnh O' })

    // Plane (P): x*sin(beta) + z*cos(beta) = d
    const sinB = Math.sin(beta)
    const cosB = Math.cos(beta)
    const nPlane = v3(sinB, 0, cosB)
    const uPlane = v3(cosB, 0, -sinB)
    const vPlane = v3(0, 1, 0)
    const p0 = v3Scale(nPlane, d)
    const planePoint = (s: number, t: number): Vec3 =>
      fVec(v3Add(p0, v3Add(v3Scale(uPlane, s), v3Scale(vPlane, t))))

    // Quadratic coefficients in s: t^2 = A*s^2 + B*s + C
    const A = k * k * sinB * sinB - cosB * cosB
    const B = -2 * d * sinB * cosB * (k * k + 1)
    const C = d * d * (k * k * cosB * cosB - sinB * sinB)

    let conicKind = 'Elip'
    const planeHalfS = variant === 'hyperbola' ? 3.5 : 3.2
    const planeHalfT = 2.8
    let planeCenterS = 0

    if (betaDeg < 0.8) {
      conicKind = 'Đường tròn'
      const r = Math.abs(d * k)
      const pts: Vec3[] = []
      const nPts = 64
      for (let i = 0; i <= nPts; i++) {
        const a = (i / nPts) * Math.PI * 2
        pts.push(fVec(v3(Math.cos(a) * r, Math.sin(a) * r, d)))
      }
      pushPoly(sc.lines, pts, '#f97316', 3.6)
      sc.faces.push({ points: pts.slice(0, -1), fill: '#fb923c', opacity: 0.22 })
      sc.snapPoints.push({ pos: v3(0, 0, d), label: 'Tâm đường tròn' })
      sc.labels.push({ pos: v3(r + 0.25, 0, d + 0.12), text: `r = ${fmt(r)}`, color: '#ea580c', bold: true })
    } else if (A < -1e-4) {
      conicKind = betaDeg < 1.2 ? 'Đường tròn' : 'Elip'
      const sMid = -B / (2 * A)
      const maxVal = C - (B * B) / (4 * A)
      if (maxVal > 0) {
        const sHalf = Math.sqrt(-maxVal / A)
        const tHalf = Math.sqrt(maxVal)
        planeCenterS = clamp(sMid, -1.6, 1.6)
        const pts: Vec3[] = []
        const nPts = 64
        for (let i = 0; i < nPts; i++) {
          const phi = (i / nPts) * Math.PI * 2
          const s = sMid + sHalf * Math.cos(phi)
          const t = tHalf * Math.sin(phi)
          const pt = planePoint(s, t)
          if (Math.abs(pt.z) <= H + 0.05) pts.push(pt)
        }
        if (pts.length > 3) {
          pushPoly(sc.lines, pts, '#f97316', 3.6, false, true)
          sc.faces.push({ points: pts, fill: '#fb923c', opacity: 0.2 })
          sc.snapPoints.push({ pos: planePoint(sMid, 0), label: 'Tâm Elip' })
          sc.snapPoints.push({ pos: planePoint(sMid - sHalf, 0), label: 'Đỉnh A1' })
          sc.snapPoints.push({ pos: planePoint(sMid + sHalf, 0), label: 'Đỉnh A2' })
        }
      }
    } else if (Math.abs(A) <= 1e-4 || Math.abs(betaDeg - gammaDeg) < 0.8) {
      conicKind = 'Parabol'
      if (Math.abs(B) > 1e-4) {
        const s0 = -C / B
        const pts: Vec3[] = []
        const tMax = 2.6
        const steps = 56
        for (let i = 0; i <= steps; i++) {
          const t = -tMax + (2 * tMax * i) / steps
          const s = (t * t - C) / B
          const pt = planePoint(s, t)
          if (Math.abs(pt.z) <= H + 0.05) pts.push(pt)
        }
        if (pts.length > 2) {
          pushPoly(sc.lines, pts, '#f97316', 3.6)
          const vtx = planePoint(s0, 0)
          sc.spheres.push({ pos: vtx, radius: 0.1, color: '#ea580c', label: 'V' })
          sc.snapPoints.push({ pos: vtx, label: 'Đỉnh parabol' })
          planeCenterS = clamp(s0 + (B > 0 ? 1.1 : -1.1), -1.8, 1.8)
        }
      }
    } else {
      conicKind = 'Hypebol'
      const disc = B * B - 4 * A * C
      if (disc > 0) {
        const sqrtD = Math.sqrt(disc)
        const s1 = (-B - sqrtD) / (2 * A)
        const s2 = (-B + sqrtD) / (2 * A)
        const buildBranch = (startS: number, sign: number): Vec3[] => {
          const upper: Vec3[] = []
          const lower: Vec3[] = []
          const steps = 28
          for (let i = 0; i <= steps; i++) {
            const frac = i / steps
            const ds = frac * frac * 3.4
            const s = startS + sign * ds
            const rhs = A * s * s + B * s + C
            if (rhs < 0 && i > 0) continue
            const t = Math.sqrt(Math.max(0, rhs))
            const pPos = planePoint(s, t)
            const pNeg = planePoint(s, -t)
            if (Math.abs(pPos.z) > H + 0.04) break
            upper.push(pPos)
            if (i > 0) lower.push(pNeg)
          }
          return [...lower.reverse(), ...upper]
        }
        const b1 = buildBranch(s1, -1)
        const b2 = buildBranch(s2, 1)
        pushPoly(sc.lines, b1, '#f97316', 3.6)
        pushPoly(sc.lines, b2, '#f97316', 3.6)
        const v1 = planePoint(s1, 0)
        const v2 = planePoint(s2, 0)
        if (Math.abs(v1.z) <= H + 0.1) {
          sc.spheres.push({ pos: v1, radius: 0.09, color: '#ea580c', label: 'A1' })
          sc.snapPoints.push({ pos: v1, label: 'Đỉnh nhánh 1' })
        }
        if (Math.abs(v2.z) <= H + 0.1) {
          sc.spheres.push({ pos: v2, radius: 0.09, color: '#ea580c', label: 'A2' })
          sc.snapPoints.push({ pos: v2, label: 'Đỉnh nhánh 2' })
        }
        planeCenterS = clamp((s1 + s2) * 0.5, -1.2, 1.2)
      }
    }

    // Cutting plane quad
    const pq = [
      planePoint(planeCenterS - planeHalfS, -planeHalfT),
      planePoint(planeCenterS + planeHalfS, -planeHalfT),
      planePoint(planeCenterS + planeHalfS, planeHalfT),
      planePoint(planeCenterS - planeHalfS, planeHalfT),
    ]
    sc.faces.push({ points: pq, fill: '#fde68a', stroke: '#d97706', opacity: 0.22, lineWidth: 1.2 })
    pushPoly(sc.lines, pq, '#d97706', 1.4, true, true)
    sc.labels.push({ pos: v3Add(pq[2], v3(0.15, 0.15, 0.1)), text: '(P)', color: '#b45309', bold: true })

    // Normal arrow
    const pAnchor = planePoint(planeCenterS, 0)
    sc.arrows.push({ from: pAnchor, to: v3Add(pAnchor, v3Scale(nPlane, 1.0)), color: '#10b981', width: 2.0, label: 'n' })

    const ecc = Math.sin(beta) / Math.max(0.01, Math.cos(alpha))
    sc.metrics.push(`Thiết diện: ${conicKind}`)
    sc.metrics.push(`α = ${fmt(alphaDeg, 0)}°, góc sinh γ = ${fmt(gammaDeg, 0)}°`)
    sc.metrics.push(`Góc mặt cắt β = ${fmt(betaDeg, 1)}°, d = ${fmt(d)}`)
    sc.metrics.push(`Tâm sai e = sinβ/cosα = ${fmt(ecc, 3)}`)
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 2. SKEW LINES COMMON PERPENDICULAR 3D (Toán 11 — Khoảng cách hai đường chéo nhau)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'skew-lines-perp-3d',
    subject: 'geometry',
    grades: ['g11'],
    label: L(
      'Đoạn vuông góc chung hai đường chéo nhau',
      'Common Perpendicular of Skew Lines',
      '异面直线公垂线',
      'ねじれの位置の共通垂線',
      '꼬인 위치 두 직선의 공통수선',
    ),
    summary: L(
      'Hình chóp S.ABCD có SA ⊥ (ABCD), dựng chính xác đoạn vuông góc chung MN và tính d(d1, d2).',
      'Pyramid S.ABCD with SA ⊥ (ABCD), highlighting the exact common perpendicular MN and distance.',
      '四棱锥 S.ABCD（SA⊥底面），精准作出两异面直线公垂线段 MN。',
      '四角錐 S.ABCD（SA⊥底面）で共通垂線 MN と距離を厳密に算出。',
      '사각뿔 S.ABCD (SA⊥밑면)에서 공통수선 MN과 거리를 정확히 계산.',
    ),
    defaultVariant: 'ab-sc',
    variants: [
      { id: 'sa-bc', label: L('d(SA, BC)', 'd(SA, BC)', 'd(SA, BC)', 'd(SA, BC)', 'd(SA, BC)') },
      { id: 'ab-sc', label: L('d(AB, SC)', 'd(AB, SC)', 'd(AB, SC)', 'd(AB, SC)', 'd(AB, SC)') },
    ],
    defaultParams: [3.2, 2.6, 3.4],
    sliders: [
      { label: L('Cạnh AB (a)', 'Edge AB (a)', '边 AB (a)', '辺 AB (a)', '모서리 AB (a)'), min: 2.0, max: 4.8, step: 0.2 },
      { label: L('Cạnh AD (b)', 'Edge AD (b)', '边 AD (b)', '辺 AD (b)', '모서리 AD (b)'), min: 2.0, max: 4.8, step: 0.2 },
      { label: L('Chiều cao SA (h)', 'Height SA (h)', '高 SA (h)', '高さ SA (h)', '높이 SA (h)'), min: 2.0, max: 5.0, step: 0.2 },
    ],
    animated: false,
    defaultRunning: false,
  },
  (obj) => {
    const sc = emptyExperiment3DScene()
    const a = param(obj, 0, 3.2, 2.0, 4.8)
    const b = param(obj, 1, 2.6, 2.0, 4.8)
    const h = param(obj, 2, 3.4, 2.0, 5.0)
    const shift = v3(-a * 0.5, -b * 0.5, -h * 0.34)

    const A = fVec(v3Add(v3(0, 0, 0), shift))
    const B = fVec(v3Add(v3(a, 0, 0), shift))
    const C = fVec(v3Add(v3(a, b, 0), shift))
    const D = fVec(v3Add(v3(0, b, 0), shift))
    const S = fVec(v3Add(v3(0, 0, h), shift))

    // Base & lateral faces
    sc.faces.push({ points: [A, B, C, D], fill: '#cbd5e1', stroke: '#475569', opacity: 0.26, lineWidth: 1.0 })
    sc.faces.push({ points: [S, A, B], fill: '#e0f2fe', opacity: 0.14 })
    sc.faces.push({ points: [S, B, C], fill: '#e0f2fe', opacity: 0.14 })
    sc.faces.push({ points: [S, C, D], fill: '#fef3c7', opacity: 0.18 })
    sc.faces.push({ points: [S, D, A], fill: '#e0f2fe', opacity: 0.14 })

    const edges: [Vec3, Vec3][] = [
      [A, B], [B, C], [C, D], [D, A],
      [S, A], [S, B], [S, C], [S, D],
    ]
    for (const [p, q] of edges) {
      sc.lines.push({ a: p, b: q, color: '#475569', width: 1.6 })
    }
    pushRightAngle(sc.lines, A, v3Sub(B, A), v3Sub(S, A), 0.32, '#64748b')
    pushRightAngle(sc.lines, A, v3Sub(D, A), v3Sub(S, A), 0.32, '#64748b')

    const vList: { pos: Vec3; name: string; off: Vec3 }[] = [
      { pos: S, name: 'S', off: v3(-0.22, -0.1, 0.25) },
      { pos: A, name: 'A', off: v3(-0.26, -0.22, -0.12) },
      { pos: B, name: 'B', off: v3(0.22, -0.22, -0.12) },
      { pos: C, name: 'C', off: v3(0.22, 0.2, -0.12) },
      { pos: D, name: 'D', off: v3(-0.26, 0.2, -0.12) },
    ]
    for (const vt of vList) {
      sc.spheres.push({ pos: vt.pos, radius: 0.085, color: '#334155' })
      sc.labels.push({ pos: v3Add(vt.pos, vt.off), text: vt.name, color: '#0f172a', bold: true })
      sc.snapPoints.push({ pos: vt.pos, label: vt.name })
    }

    const variant = obj.variant || 'ab-sc'
    if (variant === 'sa-bc') {
      const { m, n, dist } = closestPointsOnLines(S, v3Sub(A, S), B, v3Sub(C, B))
      sc.lines.push({ a: S, b: A, color: '#2563eb', width: 3.6 })
      sc.lines.push({ a: B, b: C, color: '#ea580c', width: 3.6 })
      sc.lines.push({ a: m, b: n, color: '#e11d48', width: 4.2 })
      pushRightAngle(sc.lines, m, v3Sub(S, m), v3Sub(n, m), 0.36, '#e11d48')
      pushRightAngle(sc.lines, n, v3Sub(C, n), v3Sub(m, n), 0.36, '#e11d48')
      sc.spheres.push({ pos: m, radius: 0.11, color: '#e11d48' })
      sc.spheres.push({ pos: n, radius: 0.11, color: '#e11d48' })
      sc.labels.push({ pos: v3Add(v3Mid(m, n), v3(0, -0.26, 0.2)), text: `MN = ${fmt(dist)}`, color: '#be123c', bold: true })
      sc.metrics.push('Hai đường chéo nhau: SA và BC')
      sc.metrics.push('Đoạn vuông góc chung: M ≡ A, N ≡ B')
      sc.metrics.push(`d(SA, BC) = AB = a = ${fmt(dist)}`)
      sc.metrics.push('Kiểm tra: SA ⊥ AB và AB ⊥ BC (∠(MN, d) = 90°)')
    } else {
      const { m, n, dist } = closestPointsOnLines(A, v3Sub(B, A), S, v3Sub(C, S))
      // Geometric construction: AH ⊥ SD, HN // CD
      const sd = v3Sub(D, S)
      const tH = v3Dot(v3Sub(A, S), sd) / Math.max(1e-8, v3Dot(sd, sd))
      const H = fVec(v3Add(S, v3Scale(sd, tH)))
      sc.lines.push({ a: A, b: B, color: '#2563eb', width: 3.6 })
      sc.lines.push({ a: S, b: C, color: '#ea580c', width: 3.6 })
      sc.lines.push({ a: A, b: H, color: '#0d9488', width: 2.0, dashed: true })
      sc.lines.push({ a: H, b: n, color: '#0d9488', width: 2.0, dashed: true })
      sc.lines.push({ a: m, b: n, color: '#e11d48', width: 4.2 })

      pushRightAngle(sc.lines, H, v3Sub(A, H), v3Sub(D, H), 0.26, '#0d9488')
      pushRightAngle(sc.lines, m, v3Sub(B, m), v3Sub(n, m), 0.3, '#e11d48')
      pushRightAngle(sc.lines, n, v3Sub(C, n), v3Sub(m, n), 0.3, '#e11d48')

      sc.spheres.push({ pos: H, radius: 0.085, color: '#0d9488' })
      sc.spheres.push({ pos: m, radius: 0.11, color: '#e11d48' })
      sc.spheres.push({ pos: n, radius: 0.11, color: '#e11d48' })
      sc.labels.push({ pos: v3Add(H, v3(-0.28, 0.12, 0.15)), text: 'H', color: '#0f766e', bold: true })
      sc.labels.push({ pos: v3Add(m, v3(0, -0.32, -0.05)), text: 'M', color: '#be123c', bold: true })
      sc.labels.push({ pos: v3Add(n, v3(0.24, 0.18, 0.12)), text: 'N', color: '#be123c', bold: true })
      sc.labels.push({ pos: v3Add(v3Mid(m, n), v3(0.32, -0.1, 0.15)), text: `MN = ${fmt(dist)}`, color: '#be123c', bold: true })
      sc.snapPoints.push({ pos: m, label: 'M ∈ AB' })
      sc.snapPoints.push({ pos: n, label: 'N ∈ SC' })
      sc.snapPoints.push({ pos: H, label: 'H ∈ SD' })

      const exact = (b * h) / Math.hypot(b, h)
      sc.metrics.push('Hai đường chéo nhau: AB và SC')
      sc.metrics.push(`Dựng AH ⊥ SD, HN // CD ⇒ MN // AH`)
      sc.metrics.push(`d(AB, SC) = MN = ${fmt(dist, 3)}`)
      sc.metrics.push(`Công thức: bh/√(b²+h²) = ${fmt(exact, 3)}`)
    }
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 3. OXYZ ANALYTIC LAB 3D (Toán 12 — Hình học tọa độ Oxyz)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'oxyz-analytic-lab-3d',
    subject: 'geometry',
    grades: ['g12'],
    label: L(
      'Phòng lab tọa độ Oxyz',
      'Oxyz Analytic Geometry Lab',
      '空间直角坐标系实验室',
      'Oxyz 空間座標ラボ',
      'Oxyz 공간좌표 실험실',
    ),
    summary: L(
      'Tương giao mặt phẳng – mặt cầu (r = √(R²-d²)) và hình chiếu vuông góc điểm M lên đường thẳng d.',
      'Plane–sphere intersection circle and orthogonal projection of point M onto line d in Oxyz.',
      '平面与球相交截圆，以及点 M 到直线 d 的正投影与距离。',
      '平面と球の交線円、および点 M の直線 d への正射影。',
      '평면과 구의 교선 원 및 점 M의 직선 d 위로의 정사영.',
    ),
    defaultVariant: 'plane-sphere',
    variants: [
      { id: 'plane-sphere', label: L('Mặt phẳng – Mặt cầu', 'Plane & Sphere', '平面与球', '平面と球', '평면과 구') },
      { id: 'point-line-proj', label: L('Hình chiếu M lên d', 'Point M → Line d', '点到直线投影', '点 M の直線射影', '점 M→직선 d 사영') },
    ],
    defaultParams: [2.3, 1.2, 1.0],
    sliders: [
      { label: L('Bán kính R / Tọa độ M(x)', 'Radius R / M(x)', '半径 R / M(x)', '半径 R / M(x)', '반지름 R / M(x)'), min: 1.0, max: 3.2, step: 0.1 },
      { label: L('Khoảng cách d / M(y)', 'Distance d / M(y)', '距离 d / M(y)', '距離 d / M(y)', '거리 d / M(y)'), min: 0.0, max: 3.4, step: 0.1 },
      { label: L('Nghiêng (P) / M(z)', 'Plane tilt / M(z)', '平面倾角 / M(z)', '平面傾き / M(z)', '평면 기울기 / M(z)'), min: 0.0, max: 3.0, step: 0.1 },
    ],
    animated: false,
    defaultRunning: false,
  },
  (obj) => {
    const sc = emptyExperiment3DScene()
    pushAxes(sc.arrows, sc.labels, 3.2)

    // Subtle Oxy reference grid
    for (let g = -3; g <= 3; g++) {
      sc.lines.push({ a: v3(g, -3, 0), b: v3(g, 3, 0), color: '#cbd5e1', width: 0.6, dashed: g === 0 })
      sc.lines.push({ a: v3(-3, g, 0), b: v3(3, g, 0), color: '#cbd5e1', width: 0.6, dashed: g === 0 })
    }

    const variant = obj.variant || 'plane-sphere'
    if (variant === 'plane-sphere') {
      const R = param(obj, 0, 2.3, 1.0, 3.2)
      const d = param(obj, 1, 1.2, 0.0, 3.4)
      const tilt = param(obj, 2, 1.0, 0.0, 3.0)
      const I = v3(0.4, 0.2, 0.7)
      const n = v3Norm(v3(0.18 * tilt, -0.14 * tilt, 1.0))
      const H = fVec(v3Sub(I, v3Scale(n, d)))

      // Lightweight wireframe sphere (latitude + meridian rings)
      const latCount = 4
      for (let i = -latCount + 1; i < latCount; i++) {
        const lat = (i / latCount) * (Math.PI / 2)
        const rr = R * Math.cos(lat)
        const zz = R * Math.sin(lat)
        pushPoly(sc.lines, circlePoints(v3(I.x, I.y, I.z + zz), v3(0, 0, 1), rr, 28), '#38bdf8', i === 0 ? 1.5 : 0.9, false, true)
      }
      for (let m = 0; m < 4; m++) {
        const phi = (m / 4) * Math.PI
        const normM = v3(Math.cos(phi), Math.sin(phi), 0)
        pushPoly(sc.lines, circlePoints(I, normM, R, 28), '#0ea5e9', 1.0, false, true)
      }
      sc.spheres.push({ pos: I, radius: 0.11, color: '#0369a1', label: 'I' })
      sc.snapPoints.push({ pos: I, label: 'Tâm I' })

      // Plane (P) centered at H
      const { u, v } = orthoBasis(n)
      const pw = Math.max(2.6, R + 0.8)
      const pq = [
        fVec(v3Add(H, v3Add(v3Scale(u, -pw), v3Scale(v, -pw)))),
        fVec(v3Add(H, v3Add(v3Scale(u, pw), v3Scale(v, -pw)))),
        fVec(v3Add(H, v3Add(v3Scale(u, pw), v3Scale(v, pw)))),
        fVec(v3Add(H, v3Add(v3Scale(u, -pw), v3Scale(v, pw)))),
      ]
      sc.faces.push({ points: pq, fill: '#fef08a', stroke: '#ca8a04', opacity: 0.24, lineWidth: 1.2 })
      pushPoly(sc.lines, pq, '#ca8a04', 1.3, true, true)
      sc.labels.push({ pos: v3Add(pq[2], v3(0.12, 0.12, 0.1)), text: '(P)', color: '#a16207', bold: true })

      // Distance segment IH
      sc.lines.push({ a: I, b: H, color: '#e11d48', width: 2.8, dashed: d > R + 0.08 })
      sc.spheres.push({ pos: H, radius: 0.095, color: '#e11d48', label: 'H' })
      sc.snapPoints.push({ pos: H, label: 'Chân H' })

      if (d < R - 0.08) {
        const r = Math.sqrt(Math.max(0, R * R - d * d))
        pushDisc(sc.faces, sc.lines, H, n, r, 36, '#fb923c', '#ea580c', 0.34, 3.0)
        const K = fVec(v3Add(H, v3Scale(u, r)))
        sc.lines.push({ a: I, b: K, color: '#2563eb', width: 2.2 })
        sc.lines.push({ a: H, b: K, color: '#ea580c', width: 2.4 })
        pushRightAngle(sc.lines, H, v3Sub(I, H), v3Sub(K, H), 0.24, '#e11d48')
        sc.spheres.push({ pos: K, radius: 0.08, color: '#ea580c', label: 'K' })
        sc.labels.push({ pos: v3Add(v3Mid(H, K), v3(0, 0, 0.22)), text: `r=${fmt(r)}`, color: '#c2410c', bold: true })
        sc.labels.push({ pos: v3Add(v3Mid(I, K), v3(0.18, 0, 0.18)), text: `R=${fmt(R)}`, color: '#1d4ed8', bold: true })
        sc.metrics.push('Vị trí: (P) cắt mặt cầu (S) theo đường tròn (C)')
        sc.metrics.push(`d(I, (P)) = ${fmt(d)} < R = ${fmt(R)}`)
        sc.metrics.push(`Bán kính giao tuyến r = √(R² − d²) = ${fmt(r, 3)}`)
      } else if (Math.abs(d - R) <= 0.08) {
        sc.labels.push({ pos: v3Add(H, v3(0.25, 0.18, 0.2)), text: 'Tiếp điểm H', color: '#be123c', bold: true })
        pushRightAngle(sc.lines, H, v3Sub(I, H), u, 0.26, '#e11d48')
        sc.metrics.push('Vị trí: (P) tiếp xúc mặt cầu (S) tại H')
        sc.metrics.push(`d(I, (P)) = ${fmt(d)} ≈ R = ${fmt(R)}`)
        sc.metrics.push('Bán kính giao tuyến r = 0')
      } else {
        sc.metrics.push('Vị trí: (P) không cắt mặt cầu (S)')
        sc.metrics.push(`d(I, (P)) = ${fmt(d)} > R = ${fmt(R)}`)
        sc.metrics.push(`Khoảng hở ngắn nhất = ${fmt(d - R)}`)
      }
      sc.metrics.push(`Tâm I(${fmt(I.x, 1)}; ${fmt(I.y, 1)}; ${fmt(I.z, 1)})`)
    } else {
      const mx = (param(obj, 0, 2.2, 1.0, 3.2) - 2.0) * 1.9
      const my = (param(obj, 1, 2.2, 0.0, 3.4) - 1.5) * 1.4
      const mz = param(obj, 2, 2.2, 0.0, 3.0) * 0.9 + 0.3
      const M = fVec(v3(mx, my, mz))

      const A = v3(-2.4, -1.0, 0.2)
      const u = v3Norm(v3(2.2, 1.1, 0.65))
      const dStart = fVec(v3Sub(A, v3Scale(u, 0.9)))
      const dEnd = fVec(v3Add(A, v3Scale(u, 5.2)))
      sc.lines.push({ a: dStart, b: dEnd, color: '#2563eb', width: 3.0 })
      sc.arrows.push({ from: A, to: v3Add(A, v3Scale(u, 1.4)), color: '#0284c7', width: 2.4, label: 'u' })
      sc.labels.push({ pos: v3Add(dEnd, v3(0.18, 0.12, 0.12)), text: 'd', color: '#1d4ed8', bold: true })

      const tProj = v3Dot(v3Sub(M, A), u)
      const H = fVec(v3Add(A, v3Scale(u, tProj)))
      const dist = v3Dist(M, H)

      sc.lines.push({ a: M, b: H, color: '#e11d48', width: 2.8, dashed: true })
      if (dist > 0.08) {
        pushRightAngle(sc.lines, H, v3Sub(M, H), u, 0.28, '#e11d48')
      }
      // Subtle floor projection guides for 3D depth perception
      sc.lines.push({ a: M, b: v3(M.x, M.y, 0), color: '#94a3b8', width: 1.0, dashed: true })
      sc.lines.push({ a: H, b: v3(H.x, H.y, 0), color: '#94a3b8', width: 1.0, dashed: true })

      sc.spheres.push({ pos: A, radius: 0.085, color: '#0284c7', label: 'A' })
      sc.spheres.push({ pos: M, radius: 0.12, color: '#f97316', label: 'M' })
      sc.spheres.push({ pos: H, radius: 0.11, color: '#e11d48', label: 'H' })
      sc.labels.push({ pos: v3Add(v3Mid(M, H), v3(0.18, 0, 0.16)), text: `MH=${fmt(dist)}`, color: '#be123c', bold: true })
      sc.snapPoints.push({ pos: M, label: 'Điểm M' })
      sc.snapPoints.push({ pos: H, label: 'Hình chiếu H' })
      sc.snapPoints.push({ pos: A, label: 'Điểm A ∈ d' })

      sc.metrics.push(`M(${fmt(M.x)}; ${fmt(M.y)}; ${fmt(M.z)})`)
      sc.metrics.push(`Hình chiếu H(${fmt(H.x)}; ${fmt(H.y)}; ${fmt(H.z)})`)
      sc.metrics.push(`Khoảng cách d(M, d) = MH = ${fmt(dist, 3)}`)
      sc.metrics.push(`Kiểm tra: MH · u = ${fmt(v3Dot(v3Sub(M, H), u), 4)}`)
    }

    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 4. INTEGRAL DISC / WASHER 3D (Toán 12 — Thể tích khối tròn xoay bằng đĩa)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'integral-disc-washer-3d',
    subject: 'geometry',
    grades: ['g12'],
    label: L(
      'Tích phân đĩa – Khối tròn xoay',
      'Disc Method Solid of Revolution',
      '圆盘法旋转体体积积分',
      '円板法による回転体体積積分',
      '원판법 회전체 부피 적분',
    ),
    summary: L(
      'Xấp xỉ khối tròn xoay quanh trục Ox bằng N đĩa trụ, so sánh tổng Riemann với V = π∫f²(x)dx.',
      'Approximates a solid of revolution around Ox using N cylindrical discs vs exact π∫f²(x)dx.',
      '用 N 个圆柱薄片逼近绕 Ox 轴旋转体体积，对比黎曼和与精确积分。',
      'Ox 軸回転体を N 枚の円板で近似し、リーマン和と厳密値を比較。',
      'N개의 원판으로 Ox축 회전체를 근사하고 리만 합과 정확한 적분을 비교.',
    ),
    defaultVariant: 'paraboloid',
    variants: [
      { id: 'paraboloid', label: L('Paraboloid f(x)=0.85√x', 'Paraboloid', '抛物面', '放物面', '포물면') },
      { id: 'sine-horn', label: L('Loa sin f(x)=1.05+0.52sin(1.35x)', 'Sine horn', '正弦喇叭', '正弦ホーン', '사인 혼') },
    ],
    defaultParams: [8, 3.6, 1],
    sliders: [
      { label: L('Số đĩa N', 'Disc count N', '圆盘数 N', '円板数 N', '원판 수 N'), min: 4, max: 18, step: 1 },
      { label: L('Cận trên b', 'Upper limit b', '上限 b', '上限 b', '상한 b'), min: 2.0, max: 4.5, step: 0.1 },
      { label: L('Mẫu (0:Trái 1:Giữa 2:Phải)', 'Sample (0:L 1:M 2:R)', '取样 (0左 1中 2右)', '標本 (0左 1中 2右)', '표본 (0좌 1중 2우)'), min: 0, max: 2, step: 1 },
    ],
    animated: false,
    defaultRunning: false,
  },
  (obj) => {
    const sc = emptyExperiment3DScene()
    const N = Math.round(param(obj, 0, 8, 4, 18))
    const b = param(obj, 1, 3.6, 2.0, 4.5)
    const sampleMode = Math.round(param(obj, 2, 1, 0, 2))
    const variant = obj.variant || 'paraboloid'
    const shiftX = -b * 0.5

    const f = (x: number): number => {
      if (variant === 'sine-horn') return 1.05 + 0.52 * Math.sin(1.35 * x)
      return 0.85 * Math.sqrt(Math.max(0, x))
    }

    const exactVolume = (): number => {
      if (variant === 'sine-horn') {
        const c = 1.05
        const k = 0.52
        const w = 1.35
        const integral =
          (c * c + (k * k) * 0.5) * b -
          ((2 * c * k) / w) * (Math.cos(w * b) - 1) -
          ((k * k) / (4 * w)) * Math.sin(2 * w * b)
        return Math.PI * integral
      }
      return Math.PI * (0.85 * 0.85) * (b * b * 0.5)
    }

    const dx = b / N
    const segs = N > 12 ? 12 : 16
    let vRiemann = 0

    for (let i = 0; i < N; i++) {
      const x0 = i * dx
      const x1 = (i + 1) * dx
      const xs = sampleMode === 0 ? x0 : sampleMode === 2 ? x1 : (x0 + x1) * 0.5
      const r = f(xs)
      vRiemann += Math.PI * r * r * dx
      const fill = i % 2 === 0 ? '#38bdf8' : '#0ea5e9'
      pushCylinder(
        sc.faces,
        v3(x0 + shiftX, 0, 0),
        v3(x1 + shiftX, 0, 0),
        Math.max(0.06, r),
        segs,
        fill,
        '#0369a1',
        0.4,
        true,
        '#7dd3fc',
      )
    }

    // Exact generating curve in Oxz plane
    const curvePts: Vec3[] = []
    const steps = 40
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * b
      curvePts.push(fVec(v3(x + shiftX, 0, f(x))))
    }
    pushPoly(sc.lines, curvePts, '#ea580c', 3.4)
    sc.faces.push({
      points: [v3(shiftX, 0, 0), ...curvePts, v3(b + shiftX, 0, 0)],
      fill: '#fb923c',
      opacity: 0.16,
    })

    // Rotation axis Ox
    sc.arrows.push({ from: v3(shiftX - 0.55, 0, 0), to: v3(b + shiftX + 0.75, 0, 0), color: '#1e293b', width: 2.0 })
    sc.labels.push({ pos: v3(b + shiftX + 0.85, 0, 0.08), text: 'Ox', color: '#0f172a', bold: true })
    sc.labels.push({ pos: v3(shiftX - 0.18, 0, -0.25), text: 'O', color: '#0f172a', bold: true })
    sc.labels.push({ pos: v3(b + shiftX, 0, f(b) + 0.25), text: 'y = f(x)', color: '#c2410c', bold: true })
    sc.snapPoints.push({ pos: v3(shiftX, 0, 0), label: 'x = 0' })
    sc.snapPoints.push({ pos: v3(b + shiftX, 0, 0), label: `x = ${fmt(b, 1)}` })

    const vExact = exactVolume()
    const errPct = vExact > 1e-6 ? (Math.abs(vRiemann - vExact) / vExact) * 100 : 0
    const modeLabel = sampleMode === 0 ? 'Trái' : sampleMode === 2 ? 'Phải' : 'Giữa'
    sc.metrics.push(`Số đĩa trụ: N = ${N} (lấy mẫu: ${modeLabel})`)
    sc.metrics.push(`Tổng Riemann V_N = ${fmt(vRiemann, 3)}`)
    sc.metrics.push(`Tích phân π∫f²(x)dx = ${fmt(vExact, 3)}`)
    sc.metrics.push(`Sai số tương đối: ${fmt(errPct, 2)}%`)
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 5. AC GENERATOR & FLUX RIBBONS 3D (Vật lý 12 — Máy phát điện xoay chiều)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'ac-generator-flux-3d',
    subject: 'physics',
    grades: ['g12'],
    label: L(
      'Máy phát điện xoay chiều & đồ thị Φ(t), e(t)',
      'AC Generator & Flux/EMF Ribbons',
      '交流发电机与磁通量/电动势曲线',
      '交流発電機と磁束・誘導起電力',
      '교류 발전기와 자속·유도기전력 그래프',
    ),
    summary: L(
      'Khung dây quay đều trong từ trường B cùng vectơ pháp tuyến n và đồ thị 3D của Φ(t), e(t) lệch pha π/2.',
      'Rotating coil in uniform B field showing normal vector n and trailing 3D ribbons for Φ(t) and e(t).',
      '匀强磁场中旋转线圈、法向量 n 及磁通量 Φ(t) 与电动势 e(t) 的 3D 实时曲线。',
      '一様磁場中で回転するコイルと Φ(t), e(t) の 3D リボン波形。',
      '균일한 자기장 속 회전 코일과 Φ(t), e(t) 3D 리본 그래프.',
    ),
    defaultVariant: 'default',
    defaultParams: [1.4, 1.0, 4],
    sliders: [
      { label: L('Tốc độ góc ω', 'Angular speed ω', '角速度 ω', '角速度 ω', '각속도 ω'), min: 0.4, max: 3.5, step: 0.1, unit: ' rad/s' },
      { label: L('Cảm ứng từ B', 'Magnetic field B', '磁感应强度 B', '磁束密度 B', '자기장 B'), min: 0.4, max: 2.0, step: 0.1, unit: ' T' },
      { label: L('Số vòng dây N', 'Turns N', '匝数 N', '巻数 N', '감은 수 N'), min: 1, max: 10, step: 1 },
    ],
    animated: true,
    defaultRunning: true,
  },
  (obj, liveTime) => {
    const sc = emptyExperiment3DScene()
    const t = safeTime(liveTime)
    const omega = param(obj, 0, 1.4, 0.4, 3.5)
    const B = param(obj, 1, 1.0, 0.4, 2.0)
    const N = Math.round(param(obj, 2, 4, 1, 10))
    const S = 0.1 // m^2

    const cx = -1.9
    const center = v3(cx, 0, 0)
    const theta = omega * t

    // N and S magnet poles along Y so B points +Oy
    pushBox(sc.faces, sc.lines, v3(cx - 0.85, -2.15, -1.2), v3(cx + 0.85, -1.65, 1.2), '#ef4444', '#b91c1c', 0.48)
    pushBox(sc.faces, sc.lines, v3(cx - 0.85, 1.65, -1.2), v3(cx + 0.85, 2.15, 1.2), '#3b82f6', '#1d4ed8', 0.48)
    sc.labels.push({ pos: v3(cx, -1.9, 1.38), text: 'N', color: '#b91c1c', bold: true })
    sc.labels.push({ pos: v3(cx, 1.9, 1.38), text: 'S', color: '#1d4ed8', bold: true })

    // Uniform B field arrows
    for (const bx of [-0.55, 0, 0.55]) {
      for (const bz of [-0.65, 0.65]) {
        sc.arrows.push({ from: v3(cx + bx, -1.55, bz), to: v3(cx + bx, 1.55, bz), color: '#0284c7', width: 1.1 })
      }
    }
    sc.labels.push({ pos: v3(cx + 0.85, 1.35, 0.9), text: 'B', color: '#0369a1', bold: true })

    // Rotation shaft along Oz
    sc.lines.push({ a: v3(cx, 0, -1.65), b: v3(cx, 0, 1.55), color: '#475569', width: 2.0, dashed: true })

    // Rotating coil
    const u = v3(Math.cos(theta), Math.sin(theta), 0)
    const nVec = v3(-Math.sin(theta), Math.cos(theta), 0)
    const cw = 0.98
    const ch = 1.05
    const p1 = fVec(v3Add(center, v3Add(v3Scale(u, -cw), v3(0, 0, -ch))))
    const p2 = fVec(v3Add(center, v3Add(v3Scale(u, cw), v3(0, 0, -ch))))
    const p3 = fVec(v3Add(center, v3Add(v3Scale(u, cw), v3(0, 0, ch))))
    const p4 = fVec(v3Add(center, v3Add(v3Scale(u, -cw), v3(0, 0, ch))))
    sc.faces.push({ points: [p1, p2, p3, p4], fill: '#fde68a', stroke: '#d97706', opacity: 0.3 })
    pushPoly(sc.lines, [p1, p2, p3, p4], '#d97706', 3.4, false, true)
    // Inner coil turn cue
    const q1 = v3Lerp(center, p1, 0.86)
    const q2 = v3Lerp(center, p2, 0.86)
    const q3 = v3Lerp(center, p3, 0.86)
    const q4 = v3Lerp(center, p4, 0.86)
    pushPoly(sc.lines, [q1, q2, q3, q4], '#b45309', 1.6, false, true)

    // Normal vector n
    const nTip = fVec(v3Add(center, v3Scale(nVec, 1.45)))
    sc.arrows.push({ from: center, to: nTip, color: '#10b981', width: 2.8, label: 'n' })
    sc.spheres.push({ pos: center, radius: 0.08, color: '#0f172a' })
    sc.snapPoints.push({ pos: center, label: 'Tâm khung dây' })

    // 3D Trailing Ribbon Graphs (x ∈ [0.4, 3.8])
    const xStart = 0.4
    const xEnd = 3.8
    const yPhi = -0.85
    const yEmf = 0.85
    const tWindow = 6.0
    const samples = 28

    sc.arrows.push({ from: v3(xStart, yPhi, 0), to: v3(xEnd + 0.25, yPhi, 0), color: '#64748b', width: 1.4 })
    sc.arrows.push({ from: v3(xStart, yEmf, 0), to: v3(xEnd + 0.25, yEmf, 0), color: '#64748b', width: 1.4 })
    sc.labels.push({ pos: v3(xStart - 0.1, yPhi, 1.4), text: 'Φ(t)', color: '#2563eb', bold: true })
    sc.labels.push({ pos: v3(xStart - 0.1, yEmf, 1.4), text: 'e(t)', color: '#ea580c', bold: true })

    const phiPts: Vec3[] = []
    const emfPts: Vec3[] = []
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples
      const tau = t - frac * tWindow
      const x = xStart + frac * (xEnd - xStart)
      const zPhi = 1.05 * Math.cos(omega * tau)
      const zEmf = 1.05 * Math.sin(omega * tau)
      phiPts.push(fVec(v3(x, yPhi, zPhi)))
      emfPts.push(fVec(v3(x, yEmf, zEmf)))
    }
    for (let i = 0; i < samples; i++) {
      const x0 = phiPts[i].x
      const x1 = phiPts[i + 1].x
      sc.faces.push({ points: [v3(x0, yPhi, 0), v3(x1, yPhi, 0), phiPts[i + 1], phiPts[i]], fill: '#60a5fa', opacity: 0.28 })
      sc.faces.push({ points: [v3(x0, yEmf, 0), v3(x1, yEmf, 0), emfPts[i + 1], emfPts[i]], fill: '#fb923c', opacity: 0.28 })
    }
    pushPoly(sc.lines, phiPts, '#2563eb', 2.8)
    pushPoly(sc.lines, emfPts, '#ea580c', 2.8)
    sc.spheres.push({ pos: phiPts[0], radius: 0.1, color: '#2563eb' })
    sc.spheres.push({ pos: emfPts[0], radius: 0.1, color: '#ea580c' })

    const phi0 = N * B * S
    const phiNow = phi0 * Math.cos(theta)
    const e0 = phi0 * omega
    const eNow = e0 * Math.sin(theta)
    const alphaDeg = posMod((theta / DEG), 360)

    sc.metrics.push(`α = ωt = ${fmt(alphaDeg, 0)}° | Φ₀ = NBS = ${fmt(phi0, 3)} Wb`)
    sc.metrics.push(`Từ thông: Φ(t) = ${fmt(phiNow, 3)} Wb`)
    sc.metrics.push(`Suất điện động: e(t) = ${fmt(eNow, 3)} V (E₀ = ${fmt(e0, 2)} V)`)
    sc.metrics.push('Lệch pha: e(t) trễ pha π/2 so với Φ(t)')
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 6. RUTHERFORD GOLD FOIL SCATTERING 3D (Vật lý 12 — Thí nghiệm tán xạ α)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'rutherford-gold-foil-3d',
    subject: 'physics',
    grades: ['g12'],
    label: L(
      'Tán xạ Rutherford trên lá vàng Au-197',
      'Rutherford Gold Foil Scattering',
      '卢瑟福金箔 α 粒子散射',
      'ラザフォードの金箔 α 散乱実験',
      '러더퍼드 금박 α 입자 산란',
    ),
    summary: L(
      'Chùm hạt α bay qua hạt nhân Au-197: đa số xuyên thẳng, một số lệch góc lớn và rất hiếm phản xạ ngược.',
      'Alpha particles scattering off Au-197 along hyperbolic Coulomb trajectories based on impact parameter b.',
      'α 粒子在金原子核库仑场中的双曲线散射轨迹，直观展示大多数直穿与极少数反弹。',
      '金原子核による α 粒子のクーロン双曲線散乱。大半は直進し、ごく一部が後方散乱。',
      '금 원자핵의 쿨롱 장에서 α 입자의 쌍곡선 산란 궤적 시각화.',
    ),
    defaultVariant: 'default',
    defaultParams: [5.5, 79, 1.2],
    sliders: [
      { label: L('Động năng E(α)', 'Alpha energy E', 'α 粒子能量 E', 'α 粒子エネルギー E', 'α 입자 에너지 E'), min: 2.0, max: 10.0, step: 0.5, unit: ' MeV' },
      { label: L('Điện tích hạt nhân Z', 'Nuclear charge Z', '核电荷数 Z', '原子番号 Z', '원자번호 Z'), min: 29, max: 92, step: 1 },
      { label: L('Tốc độ chùm hạt', 'Beam speed', '粒子速度', 'ビーム速度', '빔 속도'), min: 0.6, max: 2.0, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },
  (obj, liveTime) => {
    const sc = emptyExperiment3DScene()
    const t = safeTime(liveTime)
    const energy = param(obj, 0, 5.5, 2.0, 10.0)
    const Z = Math.round(param(obj, 1, 79, 29, 92))
    const beamSpeed = param(obj, 2, 1.2, 0.6, 2.0)

    // Characteristic half-closest-approach parameter a
    const a = 0.24 * (Z / 79) * (5.5 / energy)

    // Thin gold foil disc in Oyz plane
    pushDisc(sc.faces, sc.lines, v3(0, 0, 0), v3(1, 0, 0), 3.0, 32, '#facc15', '#ca8a04', 0.12, 1.3)
    sc.labels.push({ pos: v3(0, 2.5, 2.1), text: `Lá vàng (Z=${Z})`, color: '#a16207', bold: true })

    // Neighbor nuclei to illustrate empty space
    sc.spheres.push({ pos: v3(0, 0, 0), radius: 0.22, color: '#eab308', highlight: '#fef08a', label: 'Au-197' })
    sc.spheres.push({ pos: v3(0, 2.1, 1.5), radius: 0.09, color: '#ca8a04' })
    sc.spheres.push({ pos: v3(0, -2.0, -1.6), radius: 0.09, color: '#ca8a04' })
    sc.snapPoints.push({ pos: v3(0, 0, 0), label: 'Hạt nhân Au-197' })

    // Alpha source gun on left
    pushCylinder(sc.faces, v3(-4.1, 0, 0), v3(-3.4, 0, 0), 0.32, 12, '#475569', '#1e293b', 0.72)
    sc.labels.push({ pos: v3(-3.8, 0, 0.52), text: 'Nguồn α', color: '#1e293b', bold: true })

    const rays: { b: number; phi: number; phase: number }[] = [
      { b: 0.03, phi: 0.2, phase: 0.1 },
      { b: 0.16, phi: 0.65, phase: 0.45 },
      { b: 0.22, phi: 3.55, phase: 0.78 },
      { b: 0.36, phi: 1.9, phase: 0.25 },
      { b: 0.48, phi: 4.8, phase: 0.62 },
      { b: 0.75, phi: 0.1, phase: 0.05 },
      { b: 0.85, phi: 2.6, phase: 0.52 },
      { b: 1.15, phi: 1.2, phase: 0.33 },
      { b: 1.35, phi: 4.0, phase: 0.88 },
      { b: 1.65, phi: 5.2, phase: 0.15 },
      { b: 1.85, phi: 0.8, phase: 0.71 },
      { b: 2.05, phi: 2.2, phase: 0.4 },
      { b: 2.25, phi: 3.2, phase: 0.92 },
    ]

    const maxR = 3.7
    let backCount = 0

    for (const ray of rays) {
      const b = ray.b
      const e = Math.sqrt(1 + (b * b) / (a * a))
      const p = (b * b) / Math.max(1e-5, a)
      const chiMax = Math.acos(clamp(1 / e, -1, 1))
      const scatterDeg = (Math.PI - 2 * chiMax) / DEG
      if (scatterDeg >= 90) backCount++

      const eb = v3(0, Math.cos(ray.phi), Math.sin(ray.phi))
      const pts: Vec3[] = []

      if (b < 0.045) {
        // Nearly head-on bounce-back trajectory
        const dMin = Math.max(0.28, 2 * a)
        const steps = 20
        for (let i = 0; i <= steps; i++) {
          const x = -maxR + ((maxR - dMin) * i) / steps
          pts.push(fVec(v3Add(v3(x, 0, 0), v3Scale(eb, 0.04))))
        }
        for (let i = 1; i <= steps; i++) {
          const x = -dMin - ((maxR - dMin) * i) / steps
          pts.push(fVec(v3Add(v3(x, 0, 0), v3Scale(eb, 0.16))))
        }
      } else {
        const steps = 40
        const eps = 0.045
        for (let i = 0; i <= steps; i++) {
          const chi = -chiMax + eps + ((2 * (chiMax - eps)) * i) / steps
          const denom = e * Math.cos(chi) - 1
          if (denom <= 0.02) continue
          const r = p / denom
          if (r > maxR) continue
          const ang = chi + chiMax
          const x = -r * Math.cos(ang)
          const rho = r * Math.sin(ang)
          pts.push(fVec(v3Add(v3(x, 0, 0), v3Scale(eb, rho))))
        }
      }

      if (pts.length < 2) continue
      const color =
        scatterDeg >= 90 ? '#ef4444' : scatterDeg >= 30 ? '#f59e0b' : '#38bdf8'
      pushPoly(sc.lines, pts, color, scatterDeg >= 90 ? 2.4 : 1.4, scatterDeg < 20)

      // Animated alpha sphere moving along trajectory
      const frac = posMod(t * 0.42 * beamSpeed + ray.phase, 1)
      const idxFloat = frac * (pts.length - 1)
      const i0 = Math.floor(idxFloat)
      const i1 = Math.min(pts.length - 1, i0 + 1)
      const pos = v3Lerp(pts[i0], pts[i1], idxFloat - i0)
      sc.spheres.push({
        pos,
        radius: scatterDeg >= 90 ? 0.11 : 0.08,
        color: scatterDeg >= 90 ? '#dc2626' : '#0284c7',
      })
    }

    const dHeadOn = 2 * a
    sc.metrics.push(`Năng lượng E = ${fmt(energy, 1)} MeV | Hạt nhân Z = ${Z}`)
    sc.metrics.push(`Khoảng cách tiếp cận cực tiểu d₀ = 2a = ${fmt(dHeadOn, 2)} đv`)
    sc.metrics.push(`Tia tán xạ ngược (≥90°): ${backCount}/${rays.length} tia mô phỏng`)
    sc.metrics.push('Đa số hạt α xuyên thẳng → nguyên tử chủ yếu rỗng')
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 7. PISTON KINETIC GAS 3D (Vật lý 12 — Động học phân tử chất khí & pV=nRT)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'piston-kinetic-gas-3d',
    subject: 'physics',
    grades: ['g12'],
    label: L(
      'Xilanh khí lý tưởng & thuyết động học phân tử',
      'Piston Ideal Gas Kinetic Theory',
      '活塞理想气体分子动理论',
      'ピストン理想気体分子運動論',
      '피스톤 이상기체 분자운동론',
    ),
    summary: L(
      '18 phân tử khí chuyển động nhiệt tốc độ ∝ √T va chạm đàn hồi vào pittông di động; báo áp suất p ∝ T/V.',
      '18 bouncing gas spheres inside a glass chamber with movable piston (V) and temperature (T) sliders.',
      '透明气缸内 18 个分子随温度加速碰撞可移动活塞，实时计算压强 p ∝ T/V。',
      '可動ピストンと温度 T スライダーで分子速度 ∝ √T と圧力 p ∝ T/V を可視化。',
      '이동식 피스톤(V)과 온도(T) 조절로 분자 속도 ∝ √T와 압력 p ∝ T/V 시각화.',
    ),
    defaultVariant: 'default',
    defaultParams: [1.0, 300, 18],
    sliders: [
      { label: L('Thể tích V', 'Volume V', '体积 V', '体積 V', '부피 V'), min: 0.45, max: 1.8, step: 0.05, unit: ' L' },
      { label: L('Nhiệt độ T', 'Temperature T', '温度 T', '温度 T', '온도 T'), min: 150, max: 600, step: 10, unit: ' K' },
      { label: L('Số phân tử hiển thị', 'Gas spheres', '分子数量', '分子数', '분자 수'), min: 8, max: 18, step: 1 },
    ],
    animated: true,
    defaultRunning: true,
  },
  (obj, liveTime) => {
    const sc = emptyExperiment3DScene()
    const t = safeTime(liveTime)
    const V = param(obj, 0, 1.0, 0.45, 1.8)
    const T = param(obj, 1, 300, 150, 600)
    const count = Math.round(param(obj, 2, 18, 8, 18))

    const hx = 1.55
    const hy = 1.25
    const zMin = -1.7
    const H = 2.0 * V
    const zTop = zMin + H

    // Glass chamber bounds (fixed cylinder housing shown slightly taller)
    pushBox(sc.faces, sc.lines, v3(-hx, -hy, zMin), v3(hx, hy, zMin + 3.65), '#bae6fd', '#0284c7', 0.09, 1.0)
    // Active gas volume highlight
    pushBox(sc.faces, sc.lines, v3(-hx, -hy, zMin), v3(hx, hy, zTop), '#38bdf8', '#0369a1', 0.14, 1.5)

    // Movable piston plate + rod
    pushBox(sc.faces, sc.lines, v3(-hx + 0.03, -hy + 0.03, zTop), v3(hx - 0.03, hy - 0.03, zTop + 0.2), '#64748b', '#334155', 0.72, 1.2)
    pushCylinder(sc.faces, v3(0, 0, zTop + 0.2), v3(0, 0, zTop + 1.05), 0.16, 12, '#94a3b8', '#334155', 0.85)
    sc.arrows.push({ from: v3(0, 0, zTop + 1.1), to: v3(0, 0, zTop + 0.35), color: '#e11d48', width: 2.6, label: 'F' })
    sc.snapPoints.push({ pos: v3(0, 0, zTop), label: 'Đáy pittông' })

    // Temperature-based color
    const tFrac = clamp((T - 150) / 450, 0, 1)
    const gasColor =
      tFrac < 0.33 ? '#2563eb' : tFrac < 0.66 ? '#10b981' : '#ef4444'
    const speedFactor = Math.sqrt(T / 300) * 1.35

    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random seeds per molecule
      const s1 = posMod(Math.sin(i * 12.9898 + 1.1) * 43758.5453, 1)
      const s2 = posMod(Math.sin(i * 78.233 + 2.3) * 43758.5453, 1)
      const s3 = posMod(Math.sin(i * 39.425 + 3.7) * 43758.5453, 1)
      const dir = v3Norm(v3(Math.cos(i * 2.13), Math.sin(i * 1.71 + 0.4), Math.cos(i * 3.07 + 0.9)))
      const vx = dir.x * speedFactor
      const vy = dir.y * speedFactor
      const vz = dir.z * speedFactor

      const pad = 0.16
      const px = -(hx - pad) + 2 * (hx - pad) * bounce01(s1 + (vx * t) / (2 * (hx - pad)))
      const py = -(hy - pad) + 2 * (hy - pad) * bounce01(s2 + (vy * t) / (2 * (hy - pad)))
      const usableH = Math.max(0.35, H - 2 * pad)
      const pz = zMin + pad + usableH * bounce01(s3 + (vz * t) / usableH)
      const pos = fVec(v3(px, py, pz))

      sc.spheres.push({ pos, radius: 0.13, color: gasColor, highlight: '#ffffff' })
      if (i < 4) {
        const vTip = fVec(v3Add(pos, v3Scale(dir, 0.35 + 0.25 * tFrac)))
        sc.arrows.push({ from: pos, to: vTip, color: '#f59e0b', width: 1.4 })
      }
    }

    // Ideal gas law (n scaled by count / 18)
    const nMol = 0.04 * (count / 18)
    const Rgas = 8.314
    const pKpa = (nMol * Rgas * T) / V
    const pAtm = pKpa / 101.325
    const vRms = Math.sqrt((3 * Rgas * T) / 0.032) // O2 reference

    sc.labels.push({ pos: v3(hx + 0.22, 0, zTop * 0.5 + zMin * 0.5), text: `p=${fmt(pKpa, 1)} kPa`, color: '#b91c1c', bold: true })
    sc.metrics.push(`Nhiệt độ T = ${fmt(T, 0)} K | Thể tích V = ${fmt(V, 2)} L`)
    sc.metrics.push(`Áp suất p = nRT/V = ${fmt(pKpa, 1)} kPa (${fmt(pAtm, 2)} atm)`)
    sc.metrics.push(`Tốc độ căn quân phương v_rms ≈ ${fmt(vRms, 0)} m/s (∝ √T)`)
    sc.metrics.push(`Tích p·V = ${fmt(pKpa * V, 1)} J (${count} phân tử)`)
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 8. HYBRIDIZATION, ISOMERS & COMPLEX 3D (Hóa học 10–11–12)
 * ============================================================================ */
function pushOrbitalLobe(
  faces: Scene3DFace[],
  lines: Scene3DLine[],
  origin: Vec3,
  dir: Vec3,
  length: number,
  maxRadius: number,
  fill: string,
  stroke: string,
  opacity = 0.34,
): void {
  const n = v3Norm(dir)
  const { u, v } = orthoBasis(n)
  const rings = 5
  const segs = 10
  const ringPts: Vec3[][] = []
  for (let i = 1; i <= rings; i++) {
    const frac = i / rings
    const d = length * frac
    const r = maxRadius * Math.sin(Math.pow(frac, 0.72) * Math.PI)
    const c = v3Add(origin, v3Scale(n, d))
    const pts: Vec3[] = []
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2
      pts.push(fVec(v3Add(c, v3Add(v3Scale(u, Math.cos(a) * r), v3Scale(v, Math.sin(a) * r)))))
    }
    ringPts.push(pts)
  }
  for (let j = 0; j < segs; j++) {
    const jn = (j + 1) % segs
    faces.push({ points: [origin, ringPts[0][j], ringPts[0][jn]], fill, stroke, opacity, lineWidth: 0.4 })
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs
      faces.push({ points: [ringPts[i][j], ringPts[i][jn], ringPts[i + 1][jn], ringPts[i + 1][j]], fill, stroke, opacity, lineWidth: 0.4 })
    }
  }
  const tip = fVec(v3Add(origin, v3Scale(n, length * 1.04)))
  pushPoly(lines, [origin, tip], stroke, 1.0, true)
}

registerSpace3DExperiment(
  {
    id: 'hybridization-isomer-complex-3d',
    subject: 'chemistry',
    grades: ['g10', 'g11', 'g12'],
    label: L(
      'Lai hóa, đồng phân hình học/quang học & phức chất',
      'Hybridization, Isomers & Complex 3D',
      '杂化轨道、异构体与配合物 3D',
      '混成軌道・異性体・錯体 3D',
      '혼성 오비탈·이성질체·착물 3D',
    ),
    summary: L(
      'Mô hình 3D lai hóa sp³/sp²/sp, cis/trans-but-2-en, cặp đối quang D/L và phức bát diện [Cu(NH₃)₄(H₂O)₂]²⁺.',
      '3D orbital lobes for sp³/sp²/sp, cis/trans-but-2-ene, D/L enantiomers, and octahedral [Cu(NH₃)₄(H₂O)₂]²⁺.',
      '展示 sp³/sp²/sp 杂化轨道、顺反丁-2-烯、D/L 对映异构体及八面体铜配合物。',
      'sp³/sp²/sp 混成軌道、cis/trans-2-ブテン、D/L 鏡像異性体、八面体錯体を表示。',
      'sp³/sp²/sp 혼성 오비탈, 시스/트랜스-2-부텐, D/L 거울상이성질체 및 팔면체 착물.',
    ),
    defaultVariant: 'sp3-sp2-sp',
    variants: [
      { id: 'sp3-sp2-sp', label: L('Lai hóa sp³/sp²/sp', 'sp³/sp²/sp', 'sp³/sp²/sp 杂化', 'sp³/sp²/sp', 'sp³/sp²/sp') },
      { id: 'cis-trans-butene', label: L('Cis/Trans but-2-en', 'cis/trans-but-2-ene', '顺反丁-2-烯', 'cis/trans-2-ブテン', 'cis/trans-2-부텐') },
      { id: 'enantiomer-dl', label: L('Đối quang D/L', 'D/L Enantiomers', 'D/L 对映体', 'D/L 鏡像異性体', 'D/L 거울상이성질체') },
      { id: 'octa-complex', label: L('Phức [Cu(NH₃)₄(H₂O)₂]²⁺', '[Cu(NH₃)₄(H₂O)₂]²⁺', '八面体铜配合物', '八面体銅錯体', '팔면체 구리 착물') },
    ],
    defaultParams: [0],
    sliders: [
      { label: L('Chế độ (0:sp³/cis | 1:sp²/mở | 2:sp/trans)', 'Mode / Morph', '模式 / 切换', 'モード / 切替', '모드 / 전환'), min: 0, max: 2, step: 1 },
    ],
    animated: false,
    defaultRunning: false,
  },
  (obj) => {
    const sc = emptyExperiment3DScene()
    const mode = Math.round(param(obj, 0, 0, 0, 2))
    const variant = obj.variant || 'sp3-sp2-sp'

    if (variant === 'sp3-sp2-sp') {
      const origin = v3(0, 0, 0)
      sc.spheres.push({ pos: origin, radius: 0.34, color: '#334155', highlight: '#94a3b8', label: 'C' })
      sc.snapPoints.push({ pos: origin, label: 'Nguyên tử C trung tâm' })

      if (mode === 0) {
        // sp3 tetrahedral
        const dirs = [
          v3Norm(v3(1, 1, 1)),
          v3Norm(v3(1, -1, -1)),
          v3Norm(v3(-1, 1, -1)),
          v3Norm(v3(-1, -1, 1)),
        ]
        const tips: Vec3[] = []
        for (const d of dirs) {
          pushOrbitalLobe(sc.faces, sc.lines, origin, d, 2.0, 0.56, '#38bdf8', '#0284c7', 0.3)
          const tip = fVec(v3Scale(d, 2.15))
          tips.push(tip)
          sc.spheres.push({ pos: tip, radius: 0.19, color: '#e2e8f0', highlight: '#ffffff', label: 'H' })
        }
        // Tetrahedral cage
        for (let i = 0; i < 4; i++) {
          for (let j = i + 1; j < 4; j++) {
            sc.lines.push({ a: tips[i], b: tips[j], color: '#94a3b8', width: 1.0, dashed: true })
          }
        }
        sc.metrics.push('Lai hóa sp³ (ví dụ: CH₄) — cấu trúc tứ diện đều')
        sc.metrics.push('Số obitan lai hóa: 4 | Góc liên kết: 109,5°')
        sc.metrics.push('Không còn obitan p thuần không lai hóa')
      } else if (mode === 1) {
        // sp2 trigonal planar + unhybridized 2pz
        for (let i = 0; i < 3; i++) {
          const a = (i * 2 * Math.PI) / 3
          const d = v3(Math.cos(a), Math.sin(a), 0)
          pushOrbitalLobe(sc.faces, sc.lines, origin, d, 2.05, 0.56, '#10b981', '#047857', 0.32)
          sc.spheres.push({ pos: fVec(v3Scale(d, 2.2)), radius: 0.18, color: '#e2e8f0' })
        }
        pushOrbitalLobe(sc.faces, sc.lines, origin, v3(0, 0, 1), 1.9, 0.5, '#a855f7', '#7e22ce', 0.28)
        pushOrbitalLobe(sc.faces, sc.lines, origin, v3(0, 0, -1), 1.9, 0.5, '#c084fc', '#7e22ce', 0.28)
        sc.labels.push({ pos: v3(0.28, 0, 2.0), text: '2p_z', color: '#7e22ce', bold: true })
        sc.metrics.push('Lai hóa sp² (ví dụ: C₂H₄, BF₃) — tam giác phẳng')
        sc.metrics.push('Số obitan lai hóa: 3 | Góc liên kết: 120°')
        sc.metrics.push('Còn 1 obitan 2p_z tạo liên kết π')
      } else {
        // sp linear + 2py, 2pz
        for (const sgn of [-1, 1]) {
          pushOrbitalLobe(sc.faces, sc.lines, origin, v3(sgn, 0, 0), 2.15, 0.52, '#f59e0b', '#b45309', 0.34)
          sc.spheres.push({ pos: v3(sgn * 2.3, 0, 0), radius: 0.18, color: '#e2e8f0' })
        }
        pushOrbitalLobe(sc.faces, sc.lines, origin, v3(0, 0, 1), 1.85, 0.45, '#a855f7', '#7e22ce', 0.26)
        pushOrbitalLobe(sc.faces, sc.lines, origin, v3(0, 0, -1), 1.85, 0.45, '#a855f7', '#7e22ce', 0.26)
        pushOrbitalLobe(sc.faces, sc.lines, origin, v3(0, 1, 0), 1.85, 0.45, '#ec4899', '#be185d', 0.24)
        pushOrbitalLobe(sc.faces, sc.lines, origin, v3(0, -1, 0), 1.85, 0.45, '#ec4899', '#be185d', 0.24)
        sc.labels.push({ pos: v3(0.25, 0, 1.95), text: '2p_z', color: '#7e22ce', bold: true })
        sc.labels.push({ pos: v3(0.2, 1.95, 0), text: '2p_y', color: '#be185d', bold: true })
        sc.metrics.push('Lai hóa sp (ví dụ: C₂H₂, BeCl₂) — đường thẳng')
        sc.metrics.push('Số obitan lai hóa: 2 | Góc liên kết: 180°')
        sc.metrics.push('Còn 2 obitan 2p_y, 2p_z vuông góc tạo 2 liên kết π')
      }
    } else if (variant === 'cis-trans-butene') {
      const isTrans = mode >= 1
      const c2 = v3(-0.75, 0, 0)
      const c3 = v3(0.75, 0, 0)
      // Double bond C=C
      sc.lines.push({ a: v3(-0.75, 0, 0.1), b: v3(0.75, 0, 0.1), color: '#334155', width: 3.4 })
      sc.lines.push({ a: v3(-0.75, 0, -0.1), b: v3(0.75, 0, -0.1), color: '#334155', width: 3.4 })
      sc.spheres.push({ pos: c2, radius: 0.3, color: '#334155', label: 'C2' })
      sc.spheres.push({ pos: c3, radius: 0.3, color: '#334155', label: 'C3' })

      const ch3L = v3(-1.6, 0, 1.25)
      const hL = v3(-1.5, 0, -1.05)
      const ch3R = isTrans ? v3(1.6, 0, -1.25) : v3(1.6, 0, 1.25)
      const hR = isTrans ? v3(1.5, 0, 1.05) : v3(1.5, 0, -1.05)

      sc.lines.push({ a: c2, b: ch3L, color: '#475569', width: 2.6 })
      sc.lines.push({ a: c2, b: hL, color: '#64748b', width: 2.0 })
      sc.lines.push({ a: c3, b: ch3R, color: '#475569', width: 2.6 })
      sc.lines.push({ a: c3, b: hR, color: '#64748b', width: 2.0 })

      sc.spheres.push({ pos: ch3L, radius: 0.42, color: '#f59e0b', highlight: '#fde68a', label: 'CH₃' })
      sc.spheres.push({ pos: ch3R, radius: 0.42, color: '#f59e0b', highlight: '#fde68a', label: 'CH₃' })
      sc.spheres.push({ pos: hL, radius: 0.2, color: '#e2e8f0', label: 'H' })
      sc.spheres.push({ pos: hR, radius: 0.2, color: '#e2e8f0', label: 'H' })

      const dMethyl = v3Dist(ch3L, ch3R)
      sc.lines.push({ a: ch3L, b: ch3R, color: '#e11d48', width: 1.8, dashed: true })
      sc.labels.push({ pos: v3Add(v3Mid(ch3L, ch3R), v3(0, 0, 0.25)), text: `d = ${fmt(dMethyl)}`, color: '#be123c', bold: true })

      if (!isTrans) {
        sc.arrows.push({ from: v3(0, 0, -0.5), to: v3(0, 0, 1.85), color: '#2563eb', width: 2.6, label: 'μ ≠ 0' })
        sc.metrics.push('Đồng phân cis-but-2-en (hai nhóm −CH₃ cùng phía)')
        sc.metrics.push('Cản trở không gian lớn hơn → kém bền nhiệt động hơn')
        sc.metrics.push('Có cực: mômen lưỡng cực μ ≠ 0')
      } else {
        sc.metrics.push('Đồng phân trans-but-2-en (hai nhóm −CH₃ khác phía)')
        sc.metrics.push('Khoảng cách 2 nhóm −CH₃ lớn → bền nhiệt động hơn')
        sc.metrics.push('Đối xứng tâm → mômen lưỡng cực μ = 0')
      }
      sc.snapPoints.push({ pos: ch3L, label: 'CH₃ (trái)' })
      sc.snapPoints.push({ pos: ch3R, label: 'CH₃ (phải)' })
    } else if (variant === 'enantiomer-dl') {
      // Mirror plane x = 0
      const mirror = [v3(0, -2.1, -1.9), v3(0, 2.1, -1.9), v3(0, 2.1, 2.0), v3(0, -2.1, 2.0)]
      sc.faces.push({ points: mirror, fill: '#bae6fd', stroke: '#0284c7', opacity: 0.22, lineWidth: 1.4 })
      pushPoly(sc.lines, mirror, '#0284c7', 1.5, true, true)
      sc.labels.push({ pos: v3(0, 0, 2.2), text: 'Mặt phẳng gương', color: '#0369a1', bold: true })

      const cD = v3(-1.8, 0, 0)
      const cL = v3(1.8, 0, 0)
      const subs: { rel: Vec3; color: string; r: number; label: string }[] = [
        { rel: v3(0.0, 0.0, 1.35), color: '#ef4444', r: 0.28, label: 'COOH' },
        { rel: v3(0.85, -0.95, -0.55), color: '#2563eb', r: 0.26, label: 'NH₂' },
        { rel: v3(0.25, 1.15, -0.55), color: '#10b981', r: 0.28, label: 'CH₃' },
        { rel: v3(-1.1, -0.2, -0.55), color: '#cbd5e1', r: 0.19, label: 'H' },
      ]
      sc.spheres.push({ pos: cD, radius: 0.3, color: '#334155', label: 'C*' })
      sc.spheres.push({ pos: cL, radius: 0.3, color: '#334155', label: 'C*' })
      for (const s of subs) {
        const pD = fVec(v3Add(cD, s.rel))
        const pL = fVec(v3Add(cL, v3(-s.rel.x, s.rel.y, s.rel.z)))
        sc.lines.push({ a: cD, b: pD, color: '#475569', width: 2.2 })
        sc.lines.push({ a: cL, b: pL, color: '#475569', width: 2.2 })
        sc.lines.push({ a: pD, b: pL, color: '#94a3b8', width: 1.0, dashed: true })
        sc.spheres.push({ pos: pD, radius: s.r, color: s.color, label: s.label })
        sc.spheres.push({ pos: pL, radius: s.r, color: s.color, label: s.label })
      }
      sc.labels.push({ pos: v3(-1.8, 0, -1.75), text: 'D-Alanine', color: '#0f172a', bold: true })
      sc.labels.push({ pos: v3(1.8, 0, -1.75), text: 'L-Alanine', color: '#0f172a', bold: true })
      sc.snapPoints.push({ pos: cD, label: 'C* (D)' })
      sc.snapPoints.push({ pos: cL, label: 'C* (L)' })
      sc.metrics.push('Cặp đồng phân quang học (đối quang D/L) của Alanine')
      sc.metrics.push('Nguyên tử C* bất đối mang 4 nhóm khác nhau')
      sc.metrics.push('Đối xứng qua gương nhưng KHÔNG chồng khít lên nhau')
    } else {
      // Octahedral complex [Cu(NH3)4(H2O)2]2+ with Jahn-Teller elongation
      const cu = v3(0, 0, 0)
      sc.spheres.push({ pos: cu, radius: 0.42, color: '#0284c7', highlight: '#7dd3fc', label: 'Cu²⁺' })
      sc.snapPoints.push({ pos: cu, label: 'Ion Cu²⁺' })

      const eq: Vec3[] = [v3(1.9, 0, 0), v3(-1.9, 0, 0), v3(0, 1.9, 0), v3(0, -1.9, 0)]
      const ax: Vec3[] = [v3(0, 0, 2.35), v3(0, 0, -2.35)]

      // Octahedron faces
      for (let i = 0; i < 4; i++) {
        const eA = eq[i]
        const eB = eq[i === 0 ? 2 : i === 2 ? 1 : i === 1 ? 3 : 0]
        sc.faces.push({ points: [ax[0], eA, eB], fill: '#38bdf8', stroke: '#0284c7', opacity: 0.14, lineWidth: 0.7 })
        sc.faces.push({ points: [ax[1], eB, eA], fill: '#38bdf8', stroke: '#0284c7', opacity: 0.12, lineWidth: 0.7 })
      }
      for (const p of eq) {
        sc.arrows.push({ from: p, to: v3Lerp(p, cu, 0.72), color: '#2563eb', width: 2.2 })
        sc.spheres.push({ pos: p, radius: 0.25, color: '#2563eb', label: 'NH₃' })
        const out = v3Norm(p)
        const { u, v } = orthoBasis(out)
        for (let k = 0; k < 3; k++) {
          const ang = (k * 2 * Math.PI) / 3
          const hp = fVec(v3Add(p, v3Add(v3Scale(out, 0.34), v3Add(v3Scale(u, Math.cos(ang) * 0.28), v3Scale(v, Math.sin(ang) * 0.28)))))
          sc.lines.push({ a: p, b: hp, color: '#94a3b8', width: 1.2 })
          sc.spheres.push({ pos: hp, radius: 0.1, color: '#e2e8f0' })
        }
      }
      for (const p of ax) {
        sc.arrows.push({ from: p, to: v3Lerp(p, cu, 0.74), color: '#ef4444', width: 2.2 })
        sc.spheres.push({ pos: p, radius: 0.26, color: '#ef4444', label: 'H₂O' })
        const sgn = p.z > 0 ? 1 : -1
        for (const dx of [-0.26, 0.26]) {
          const hp = fVec(v3Add(p, v3(dx, 0, sgn * 0.32)))
          sc.lines.push({ a: p, b: hp, color: '#94a3b8', width: 1.2 })
          sc.spheres.push({ pos: hp, radius: 0.1, color: '#e2e8f0' })
        }
      }
      sc.metrics.push('Phức chất: [Cu(NH₃)₄(H₂O)₂]²⁺ (màu xanh lam đậm)')
      sc.metrics.push('Số phối trí: 6 (4 phối tử NH₃ + 2 phối tử H₂O)')
      sc.metrics.push('Hình học: bát diện kéo dài dọc trục z (hiệu ứng Jahn–Teller)')
      sc.metrics.push('Góc liên kết: 90° và 180°')
    }
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 9. PROTEIN α-HELIX & T4 BACTERIOPHAGE 3D (Sinh học 10 & 12)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'protein-bacteriophage-3d',
    subject: 'astronomy-bio',
    grades: ['g10', 'g12'],
    label: L(
      'Chuỗi xoắn α protein & Thực khuẩn thể T4',
      'Protein α-Helix & T4 Bacteriophage',
      '蛋白质 α 螺旋与 T4 噬菌体',
      'タンパク質 α ヘリックスと T4 ファージ',
      '단백질 α-나선과 T4 박테리오파지',
    ),
    summary: L(
      'Cấu trúc xoắn α (3,6 aa/vòng, liên kết H i→i+4) và virus thực khuẩn thể T4 có bao đuôi co rút bơm ADN.',
      'Right-handed α-helix with i→i+4 H-bonds and T4 bacteriophage with icosahedral head and contractile tail.',
      '展示右手 α 螺旋（3.6 残基/圈，i→i+4 氢键）及 T4 噬菌体二十面体头部与可收缩尾鞘。',
      'α ヘリックス（i→i+4 水素結合）と T4 バクテリオファージの立体構造。',
      'α-나선(i→i+4 수소결합)과 T4 박테리오파지 3D 구조.',
    ),
    defaultVariant: 'alpha-helix',
    variants: [
      { id: 'alpha-helix', label: L('Chuỗi xoắn α (Protein)', 'α-Helix (Protein)', 'α 螺旋', 'α ヘリックス', 'α-나선') },
      { id: 'bacteriophage', label: L('Thực khuẩn thể T4', 'T4 Bacteriophage', 'T4 噬菌体', 'T4 ファージ', 'T4 파지') },
    ],
    defaultParams: [0.7, 0.25],
    sliders: [
      { label: L('Tốc độ quay', 'Rotation speed', '旋转速度', '回転速度', '회전 속도'), min: 0.0, max: 2.0, step: 0.1 },
      { label: L('Co rút bao đuôi T4', 'Tail contraction', '尾鞘收缩度', '尾鞘収縮', '꼬리 수축'), min: 0.0, max: 1.0, step: 0.05 },
    ],
    animated: true,
    defaultRunning: true,
  },
  (obj, liveTime) => {
    const sc = emptyExperiment3DScene()
    const t = safeTime(liveTime)
    const rotSpeed = param(obj, 0, 0.7, 0.0, 2.0)
    const contract = param(obj, 1, 0.25, 0.0, 1.0)
    const spin = t * rotSpeed
    const variant = obj.variant || 'alpha-helix'

    if (variant === 'alpha-helix') {
      const nRes = 18
      const rHelix = 1.15
      const pitchStep = 0.34
      const turnStep = (Math.PI * 2) / 3.6
      const zMid = (nRes - 1) * 0.5 * pitchStep

      // Smooth backbone polyline
      const smoothPts: Vec3[] = []
      const sub = 4
      for (let s = 0; s <= (nRes - 1) * sub; s++) {
        const idx = s / sub
        const ang = idx * turnStep + spin
        smoothPts.push(fVec(v3(Math.cos(ang) * rHelix, Math.sin(ang) * rHelix, idx * pitchStep - zMid)))
      }
      pushPoly(sc.lines, smoothPts, '#0d9488', 3.4)

      // Axis line
      sc.lines.push({ a: v3(0, 0, -zMid - 0.5), b: v3(0, 0, zMid + 0.5), color: '#94a3b8', width: 1.0, dashed: true })

      const caPts: Vec3[] = []
      for (let i = 0; i < nRes; i++) {
        const ang = i * turnStep + spin
        const pos = fVec(v3(Math.cos(ang) * rHelix, Math.sin(ang) * rHelix, i * pitchStep - zMid))
        caPts.push(pos)
        sc.spheres.push({ pos, radius: 0.16, color: i === 0 ? '#2563eb' : i === nRes - 1 ? '#dc2626' : '#0284c7' })
        // Side-chain R group
        const rPos = fVec(v3(Math.cos(ang) * (rHelix + 0.62), Math.sin(ang) * (rHelix + 0.62), i * pitchStep - zMid + 0.08))
        sc.lines.push({ a: pos, b: rPos, color: '#d97706', width: 1.8 })
        sc.spheres.push({ pos: rPos, radius: 0.11, color: '#f59e0b' })
      }
      // Hydrogen bonds i -> i + 4
      let hBonds = 0
      for (let i = 0; i + 4 < nRes; i++) {
        sc.lines.push({ a: caPts[i], b: caPts[i + 4], color: '#e11d48', width: 1.8, dashed: true })
        hBonds++
      }
      sc.labels.push({ pos: v3Add(caPts[0], v3(0.25, 0, -0.25)), text: 'N-term', color: '#1d4ed8', bold: true })
      sc.labels.push({ pos: v3Add(caPts[nRes - 1], v3(0.25, 0, 0.25)), text: 'C-term', color: '#b91c1c', bold: true })
      sc.snapPoints.push({ pos: caPts[0], label: 'Đầu N' })
      sc.snapPoints.push({ pos: caPts[nRes - 1], label: 'Đầu C' })

      sc.metrics.push('Chuỗi xoắn α (bậc 2 của protein) — xoắn phải')
      sc.metrics.push('3,6 gốc amino acid / 1 vòng xoắn | Bước xoắn: 5,4 Å')
      sc.metrics.push(`Liên kết hydro nội phân tử (i → i+4): ${hBonds} liên kết`)
      sc.metrics.push('Các gốc −R hướng ra ngoài trục xoắn')
    } else {
      // T4 Bacteriophage
      const rotZ = (p: Vec3): Vec3 => {
        const c = Math.cos(spin)
        const s = Math.sin(spin)
        return fVec(v3(p.x * c - p.y * s, p.x * s + p.y * c, p.z))
      }

      // Bacterial membrane target plane
      const mem = [v3(-2.8, -2.8, -2.25), v3(2.8, -2.8, -2.25), v3(2.8, 2.8, -2.25), v3(-2.8, 2.8, -2.25)]
      sc.faces.push({ points: mem, fill: '#10b981', stroke: '#047857', opacity: 0.16, lineWidth: 1.2 })
      sc.labels.push({ pos: v3(1.8, -2.0, -2.1), text: 'Màng vi khuẩn', color: '#047857', bold: true })

      // Icosahedral capsid head (golden ratio vertices, prolate elongation along Z)
      const phi = (1 + Math.sqrt(5)) * 0.5
      const rawVerts: [number, number, number][] = [
        [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
        [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
        [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
      ]
      const headScale = 0.58
      const headCenterZ = 1.95
      const verts = rawVerts.map(([x, y, z]) => {
        const n = v3Norm(v3(x, y, z))
        return rotZ(v3(n.x * headScale * 1.45, n.y * headScale * 1.45, headCenterZ + n.z * headScale * 1.85))
      })
      const icoFaces: [number, number, number][] = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
      ]
      for (const [i0, i1, i2] of icoFaces) {
        sc.faces.push({ points: [verts[i0], verts[i1], verts[i2]], fill: '#6366f1', stroke: '#4338ca', opacity: 0.34, lineWidth: 0.8 })
      }
      // Coiled DNA inside head
      const dnaPts: Vec3[] = []
      for (let i = 0; i <= 26; i++) {
        const f = i / 26
        const a = f * Math.PI * 6
        dnaPts.push(rotZ(v3(Math.cos(a) * 0.32, Math.sin(a) * 0.32, headCenterZ - 0.55 + f * 1.1)))
      }
      pushPoly(sc.lines, dnaPts, '#f59e0b', 2.2)

      // Collar
      const zCollar = 0.88
      pushCylinder(sc.faces, v3(0, 0, zCollar), v3(0, 0, zCollar - 0.14), 0.34, 12, '#0ea5e9', '#0369a1', 0.75)

      // Inner hollow tail tube (always reaches base plate)
      const zBase = -1.25
      pushCylinder(sc.faces, v3(0, 0, zBase), v3(0, 0, zCollar - 0.14), 0.15, 10, '#94a3b8', '#475569', 0.85)
      // Injecting DNA strand when contracted
      if (contract > 0.25) {
        const injectDepth = (contract - 0.25) / 0.75
        sc.lines.push({ a: v3(0, 0, zCollar - 0.1), b: v3(0, 0, zBase - injectDepth * 1.55), color: '#f59e0b', width: 3.0 })
      }

      // Contractile helical tail sheath rings
      const tiers = 9
      const sheathBot = zBase + contract * 0.82
      const sheathR = 0.31 + contract * 0.12
      for (let i = 0; i < tiers; i++) {
        const z0 = sheathBot + ((zCollar - 0.16 - sheathBot) * i) / tiers
        const z1 = z0 + ((zCollar - 0.16 - sheathBot) / tiers) * 0.78
        pushCylinder(sc.faces, v3(0, 0, z0), v3(0, 0, z1), sheathR, 12, i % 2 === 0 ? '#0d9488' : '#14b8a6', '#0f766e', 0.72)
      }

      // Hexagonal base plate
      const basePts = circlePoints(v3(0, 0, zBase), v3(0, 0, 1), 0.44, 6).map(rotZ)
      sc.faces.push({ points: basePts, fill: '#334155', stroke: '#0f172a', opacity: 0.85, lineWidth: 1.2 })

      // 6 articulated tail fibers landing on membrane
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 + spin
        const hip = v3(Math.cos(ang) * 0.42, Math.sin(ang) * 0.42, zBase)
        const knee = v3(Math.cos(ang) * 1.45, Math.sin(ang) * 1.45, zBase + 0.45 - contract * 0.25)
        const foot = v3(Math.cos(ang) * 2.05, Math.sin(ang) * 2.05, -2.22)
        pushPoly(sc.lines, [hip, knee, foot], '#475569', 2.4)
        sc.spheres.push({ pos: knee, radius: 0.06, color: '#1e293b' })
        sc.spheres.push({ pos: foot, radius: 0.075, color: '#047857' })
      }

      sc.labels.push({ pos: v3(1.15, 0, headCenterZ), text: 'Đầu chứa ADN', color: '#4338ca', bold: true })
      sc.labels.push({ pos: v3(0.85, 0, -0.15), text: 'Bao đuôi xoắn', color: '#0f766e', bold: true })
      sc.snapPoints.push({ pos: v3(0, 0, headCenterZ), label: 'Capsid T4' })
      sc.snapPoints.push({ pos: v3(0, 0, zBase), label: 'Đĩa gốc' })

      sc.metrics.push('Thực khuẩn thể T4 (nhiễm vi khuẩn E. coli)')
      sc.metrics.push('Đầu khối đa diện đều 20 mặt (chứa ADN sợi kép)')
      sc.metrics.push(`Độ co rút bao đuôi: ${fmt(contract * 100, 0)}%`)
      sc.metrics.push(contract > 0.25 ? 'Trạng thái: Đang bơm ADN qua ống đuôi rỗng' : 'Trạng thái: Bám dính lên màng tế bào chủ')
    }
    return sanitizeScene(sc)
  },
)

/* ============================================================================
 * 10. PLATE TECTONICS 3D (Địa lý / Khoa học Tự nhiên 10 — Kiến tạo mảng)
 * ============================================================================ */
registerSpace3DExperiment(
  {
    id: 'plate-tectonics-3d',
    subject: 'astronomy-bio',
    grades: ['g10'],
    label: L(
      'Kiến tạo mảng 3D (3 dạng ranh giới mảng)',
      'Plate Tectonics Boundaries 3D',
      '板块构造三种边界 3D',
      'プレートテクトニクス境界 3D',
      '판 구조론 3가지 경계 3D',
    ),
    summary: L(
      'Mô phỏng ranh giới hội tụ (hút chìm – núi lửa), phân kỳ (sống núi giữa đại dương) và chuyển dạng (đứt gãy trượt bằng).',
      'Animated lithospheric slabs showing subduction volcanoes, mid-ocean ridge spreading, or transform strike-slip faulting.',
      '动态展示俯冲带火山、洋中脊张裂与转换断层错动三种板块边界。',
      '沈み込み帯と火山、海嶺拡大、トランスフォーム断層の 3 境界をアニメーション表示。',
      '섭입대 화산, 해령 확장, 변환 단층의 3가지 판 경계 애니메이션.',
    ),
    defaultVariant: 'subduction',
    variants: [
      { id: 'subduction', label: L('Hội tụ (Hút chìm)', 'Subduction', '汇聚俯冲', '沈み込み帯', '수렴(섭입)') },
      { id: 'divergent', label: L('Phân kỳ (Sống núi)', 'Divergent ridge', '发散海岭', '海嶺拡大', '발산(해령)') },
      { id: 'transform', label: L('Chuyển dạng (Trượt bằng)', 'Transform fault', '转换断层', '横ずれ断層', '변환 단층') },
    ],
    defaultParams: [1.0, 40],
    sliders: [
      { label: L('Tốc độ kiến tạo', 'Tectonic speed', '运动速度', '運動速度', '판 이동 속도'), min: 0.2, max: 2.5, step: 0.1 },
      { label: L('Góc hút chìm α', 'Subduction angle α', '俯冲角 α', '沈み込み角 α', '섭입각 α'), min: 20, max: 60, step: 2, unit: '°' },
    ],
    animated: true,
    defaultRunning: true,
  },
  (obj, liveTime) => {
    const sc = emptyExperiment3DScene()
    const t = safeTime(liveTime)
    const speed = param(obj, 0, 1.0, 0.2, 2.5)
    const dipDeg = param(obj, 1, 40, 20, 60)
    const variant = obj.variant || 'subduction'

    if (variant === 'subduction') {
      const dip = dipDeg * DEG
      const slabLen = 3.2
      // Mantle glow base
      pushBox(sc.faces, sc.lines, v3(-3.6, -1.6, -2.5), v3(3.6, 1.6, -1.6), '#ef4444', '#b91c1c', 0.28, 0.6)
      sc.labels.push({ pos: v3(-2.4, 0, -2.1), text: 'Manti nóng chảy', color: '#b91c1c', bold: true })

      // Oceanic slab (left horizontal + bent subducting slab)
      pushBox(sc.faces, sc.lines, v3(-3.6, -1.5, -0.55), v3(-0.05, 1.5, 0.0), '#334155', '#0f172a', 0.68)
      // Ocean water
      pushBox(sc.faces, sc.lines, v3(-3.6, -1.48, 0.0), v3(0.18, 1.48, 0.34), '#0ea5e9', '#0284c7', 0.26, 0.8)

      // Subducting diving prism
      const ux = Math.cos(dip)
      const uz = -Math.sin(dip)
      const nx = Math.sin(dip)
      const nz = Math.cos(dip)
      const th = 0.55
      const pTop0 = v3(-0.05, -1.5, 0.0)
      const pTop1 = v3(-0.05 + slabLen * ux, -1.5, slabLen * uz)
      const pBot0 = v3(pTop0.x - th * nx, -1.5, pTop0.z - th * nz)
      const pBot1 = v3(pTop1.x - th * nx, -1.5, pTop1.z - th * nz)
      const dShift = (p: Vec3): Vec3 => fVec(v3(p.x, 1.5, p.z))

      const subFaces: Vec3[][] = [
        [pTop0, pTop1, dShift(pTop1), dShift(pTop0)],
        [pBot0, pBot1, dShift(pBot1), dShift(pBot0)],
        [pTop0, pTop1, pBot1, pBot0],
        [dShift(pTop0), dShift(pTop1), dShift(pBot1), dShift(pBot0)],
      ]
      for (const f of subFaces) {
        sc.faces.push({ points: f, fill: '#475569', stroke: '#0f172a', opacity: 0.72, lineWidth: 1.0 })
      }

      // Continental slab (right, thicker)
      pushBox(sc.faces, sc.lines, v3(0.18, -1.5, -0.95), v3(3.6, 1.5, 0.38), '#d97706', '#92400e', 0.56)
      pushBox(sc.faces, sc.lines, v3(0.18, -1.5, 0.38), v3(3.6, 1.5, 0.5), '#65a30d', '#3f6212', 0.65, 0.8)

      // Volcano cone on continental plate above melting zone
      const vx = 1.95
      const vBase = circlePoints(v3(vx, 0, 0.5), v3(0, 0, 1), 0.72, 12)
      const vPeak = v3(vx, 0, 1.65)
      for (let i = 0; i < 12; i++) {
        const j = (i + 1) % 12
        sc.faces.push({ points: [vPeak, vBase[i], vBase[j]], fill: '#78350f', stroke: '#451a03', opacity: 0.82, lineWidth: 0.7 })
      }

      // Animated magma blobs rising from slab melt zone to crater
      for (let i = 0; i < 4; i++) {
        const frac = posMod(t * 0.45 * speed + i * 0.25, 1)
        const mz = -1.35 + frac * 3.1
        const mr = frac > 0.9 ? 0.14 + (frac - 0.9) * 1.4 : 0.14
        sc.spheres.push({ pos: v3(vx, 0, mz), radius: mr, color: frac > 0.82 ? '#fb923c' : '#ef4444' })
      }
      // Ash puffs
      for (let i = 0; i < 3; i++) {
        const frac = posMod(t * 0.38 * speed + i * 0.33, 1)
        sc.spheres.push({ pos: v3(vx + frac * 0.55, 0, 1.85 + frac * 0.75), radius: 0.12 + frac * 0.16, color: '#64748b' })
      }

      // Convergence arrows
      sc.arrows.push({ from: v3(-2.7, 0, 0.65), to: v3(-1.3, 0, 0.65), color: '#2563eb', width: 2.8 })
      sc.arrows.push({ from: v3(3.1, 0, 0.82), to: v3(2.3, 0, 0.82), color: '#dc2626', width: 2.8 })
      sc.labels.push({ pos: v3(0.0, 0, 0.72), text: 'Rãnh đại dương', color: '#0369a1', bold: true })
      sc.labels.push({ pos: v3(vx, 0, 2.25), text: 'Núi lửa', color: '#b91c1c', bold: true })
      sc.snapPoints.push({ pos: v3(0.08, 0, 0.0), label: 'Rãnh hút chìm' })

      sc.metrics.push('Ranh giới hội tụ: Mảng đại dương hút chìm dưới mảng lục địa')
      sc.metrics.push(`Góc hút chìm α = ${fmt(dipDeg, 0)}°`)
      sc.metrics.push('Hệ quả: Rãnh đại dương sâu, động đất, đai núi lửa')
    } else if (variant === 'divergent') {
      const gap = 0.32 + 0.25 * (0.5 + 0.5 * Math.sin(t * 0.55 * speed))
      // Mantle magma base
      pushBox(sc.faces, sc.lines, v3(-3.6, -1.6, -2.3), v3(3.6, 1.6, -1.1), '#ef4444', '#b91c1c', 0.32, 0.6)
      // Ocean water
      pushBox(sc.faces, sc.lines, v3(-3.6, -1.48, 0.1), v3(3.6, 1.48, 0.68), '#0ea5e9', '#0284c7', 0.22, 0.7)

      // Left & Right oceanic plates drifting apart
      pushBox(sc.faces, sc.lines, v3(-3.6, -1.5, -0.55), v3(-gap, 1.5, 0.08), '#334155', '#0f172a', 0.68)
      pushBox(sc.faces, sc.lines, v3(gap, -1.5, -0.55), v3(3.6, 1.5, 0.08), '#334155', '#0f172a', 0.68)
      // Fresh hot ridge crust strips
      pushBox(sc.faces, sc.lines, v3(-gap - 0.38, -1.5, -0.4), v3(-gap, 1.5, 0.22), '#f97316', '#c2410c', 0.75)
      pushBox(sc.faces, sc.lines, v3(gap, -1.5, -0.4), v3(gap + 0.38, 1.5, 0.22), '#f97316', '#c2410c', 0.75)

      // Animated rising magma plumes & convection arrows
      for (let i = 0; i < 4; i++) {
        const frac = posMod(t * 0.5 * speed + i * 0.25, 1)
        const mz = -1.6 + frac * 1.82
        sc.spheres.push({ pos: v3(0, 0, mz), radius: 0.16, color: '#fb923c' })
      }
      sc.arrows.push({ from: v3(0, 0, -1.6), to: v3(0, 0, -0.1), color: '#dc2626', width: 2.8 })
      sc.arrows.push({ from: v3(-0.7, 0, 0.92), to: v3(-2.3, 0, 0.92), color: '#2563eb', width: 2.8 })
      sc.arrows.push({ from: v3(0.7, 0, 0.92), to: v3(2.3, 0, 0.92), color: '#2563eb', width: 2.8 })
      sc.labels.push({ pos: v3(0, 0, 1.15), text: 'Sống núi giữa đại dương', color: '#c2410c', bold: true })
      sc.snapPoints.push({ pos: v3(0, 0, 0.2), label: 'Trục tách giãn' })

      sc.metrics.push('Ranh giới phân kỳ: Hai mảng tách xa nhau')
      sc.metrics.push(`Độ mở khe nứt mô phỏng: ${fmt(gap * 2, 2)} đv`)
      sc.metrics.push('Hệ quả: Magma dâng lên tạo vỏ đại dương mới & sống núi')
    } else {
      const slip = Math.sin(t * 0.75 * speed) * 0.72
      // Left slab shifts -Y, Right slab shifts +Y
      pushBox(sc.faces, sc.lines, v3(-2.7, -1.65 - slip, -0.65), v3(-0.04, 1.65 - slip, 0.35), '#d97706', '#92400e', 0.62)
      pushBox(sc.faces, sc.lines, v3(0.04, -1.65 + slip, -0.65), v3(2.7, 1.65 + slip, 0.35), '#0d9488', '#0f766e', 0.62)

      // Offset river / road marker strip showing visible displacement!
      pushBox(sc.faces, sc.lines, v3(-2.6, -0.22 - slip, 0.35), v3(-0.04, 0.22 - slip, 0.44), '#38bdf8', '#0284c7', 0.85, 0.8)
      pushBox(sc.faces, sc.lines, v3(0.04, -0.22 + slip, 0.35), v3(2.6, 0.22 + slip, 0.44), '#38bdf8', '#0284c7', 0.85, 0.8)

      // Opposing strike-slip arrows
      sc.arrows.push({ from: v3(-1.35, 0.9 - slip, 0.65), to: v3(-1.35, -0.9 - slip, 0.65), color: '#dc2626', width: 3.0 })
      sc.arrows.push({ from: v3(1.35, -0.9 + slip, 0.65), to: v3(1.35, 0.9 + slip, 0.65), color: '#2563eb', width: 3.0 })

      // Earthquake focus & expanding seismic wave rings along fault plane x=0
      const pulse = posMod(t * 0.65 * speed, 1)
      sc.spheres.push({ pos: v3(0, 0, -0.05), radius: 0.14 + 0.06 * Math.sin(t * 6), color: '#ef4444' })
      pushPoly(sc.lines, circlePoints(v3(0, 0, 0.45), v3(0, 0, 1), 0.25 + pulse * 1.6, 28), '#ef4444', 2.0, true, true)
      sc.labels.push({ pos: v3(0, 0, 1.05), text: 'Đứt gãy trượt bằng', color: '#b91c1c', bold: true })
      sc.snapPoints.push({ pos: v3(0, 0, 0.35), label: 'Chấn tâm' })

      sc.metrics.push('Ranh giới chuyển dạng: Hai mảng trượt ngang ngược chiều')
      sc.metrics.push(`Độ dịch trượt tương đối: Δy = ${fmt(Math.abs(slip * 2), 2)} đv`)
      sc.metrics.push('Hệ quả: Đứt gãy trượt bằng & động đất nông mạnh (vd: San Andreas)')
    }
    return sanitizeScene(sc)
  },
)
