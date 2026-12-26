import {
  emptyExperiment3DScene,
  registerSpace3DExperiment,
  type Experiment3DScene,
  type I18nLabel,
  type Scene3DFace,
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

function fmt(n: number, digits = 1): string {
  return Number.isFinite(n) ? n.toFixed(digits) : '0.0'
}

function fVec(p: Vec3): Vec3 {
  return {
    x: Number.isFinite(p.x) ? p.x : 0,
    y: Number.isFinite(p.y) ? p.y : 0,
    z: Number.isFinite(p.z) ? p.z : 0,
  }
}

function orthoBasis(normal: Vec3): { u: Vec3; v: Vec3; n: Vec3 } {
  const n = v3Norm(normal)
  const ref = Math.abs(n.z) < 0.85 ? v3(0, 0, 1) : v3(1, 0, 0)
  const u = v3Norm(v3Cross(ref, n))
  const v = v3Norm(v3Cross(n, u))
  return { u, v, n }
}

function circlePoints(center: Vec3, normal: Vec3, radius: number, segs: number): Vec3[] {
  const r = Math.max(0.01, radius)
  const count = Math.max(6, Math.round(segs))
  const { u, v } = orthoBasis(normal)
  const pts: Vec3[] = []
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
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

function pushQuad(
  faces: Scene3DFace[],
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  fill: string,
  stroke?: string,
  opacity = 0.85,
  lineWidth = 0.6,
): void {
  faces.push({
    points: [fVec(a), fVec(b), fVec(c), fVec(d)],
    fill,
    stroke,
    opacity: clamp(opacity, 0, 1),
    lineWidth,
  })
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
  opacity = 0.3,
  lineWidth = 1.4,
): void {
  const pts = circlePoints(center, normal, radius, segs)
  faces.push({ points: pts, fill, stroke, opacity: clamp(opacity, 0, 1), lineWidth })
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
  opacity = 0.5,
  withCaps = false,
  capFill?: string,
): void {
  const axis = v3Sub(b, a)
  if (v3Len(axis) < 1e-5) return
  const r = Math.max(0.02, radius)
  const count = Math.max(6, Math.round(segs))
  const pa = circlePoints(a, axis, r, count)
  const pb = circlePoints(b, axis, r, count)
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    pushQuad(faces, pa[i], pa[j], pb[j], pb[i], fill, stroke, opacity, 0.6)
  }
  if (withCaps) {
    faces.push({
      points: [...pa].reverse(),
      fill: capFill ?? fill,
      stroke,
      opacity: clamp(opacity + 0.12, 0, 1),
      lineWidth: 0.7,
    })
    faces.push({
      points: pb,
      fill: capFill ?? fill,
      stroke,
      opacity: clamp(opacity + 0.12, 0, 1),
      lineWidth: 0.7,
    })
  }
}

function pushBox(
  faces: Scene3DFace[],
  lines: Scene3DLine[],
  min: Vec3,
  max: Vec3,
  fill: string,
  stroke: string,
  opacity = 0.18,
  lineWidth = 1.1,
  dashed = false,
): void {
  const p000 = fVec(v3(min.x, min.y, min.z))
  const p100 = fVec(v3(max.x, min.y, min.z))
  const p110 = fVec(v3(max.x, max.y, min.z))
  const p010 = fVec(v3(min.x, max.y, min.z))
  const p001 = fVec(v3(min.x, min.y, max.z))
  const p101 = fVec(v3(max.x, min.y, max.z))
  const p111 = fVec(v3(max.x, max.y, max.z))
  const p011 = fVec(v3(min.x, max.y, max.z))

  if (opacity > 0.01) {
    pushQuad(faces, p000, p100, p110, p010, fill, undefined, opacity, 0)
    pushQuad(faces, p001, p101, p111, p011, fill, undefined, opacity, 0)
    pushQuad(faces, p000, p100, p101, p001, fill, undefined, opacity, 0)
    pushQuad(faces, p100, p110, p111, p101, fill, undefined, opacity, 0)
    pushQuad(faces, p110, p010, p011, p111, fill, undefined, opacity, 0)
    pushQuad(faces, p010, p000, p001, p011, fill, undefined, opacity, 0)
  }
  const edges: [Vec3, Vec3][] = [
    [p000, p100], [p100, p110], [p110, p010], [p010, p000],
    [p001, p101], [p101, p111], [p111, p011], [p011, p001],
    [p000, p001], [p100, p101], [p110, p111], [p010, p011],
  ]
  for (const [a, b] of edges) {
    lines.push({ a, b, color: stroke, width: lineWidth, dashed })
  }
}

function lerpHex(hexA: string, hexB: string, tRaw: number): string {
  const t = clamp(tRaw, 0, 1)
  const parse = (h: string): [number, number, number] => {
    const clean = h.replace('#', '')
    const n = parseInt(clean.length === 6 ? clean : '000000', 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const [r1, g1, b1] = parse(hexA)
  const [r2, g2, b2] = parse(hexB)
  const r = Math.round(r1 + (r2 - r1) * t)
  const g = Math.round(g1 + (g2 - g1) * t)
  const b = Math.round(b1 + (b2 - b1) * t)
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}

/** Sample a point at normalized arc-length fraction u ∈ [0, 1] along a polyline. */
function samplePolyline(pts: Vec3[], uRaw: number): Vec3 {
  if (pts.length === 0) return v3(0, 0, 0)
  if (pts.length === 1) return fVec(pts[0])
  const u = clamp(uRaw, 0, 1)
  const segLens: number[] = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const d = v3Dist(pts[i], pts[i + 1])
    segLens.push(d)
    total += d
  }
  if (total < 1e-6) return fVec(pts[0])
  const target = u * total
  let acc = 0
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i]
    if (acc + len >= target || i === segLens.length - 1) {
      const local = len > 1e-6 ? clamp((target - acc) / len, 0, 1) : 0
      return fVec(v3Lerp(pts[i], pts[i + 1], local))
    }
    acc += len
  }
  return fVec(pts[pts.length - 1])
}

// ============================================================================
// 1. seasons-earth-orbit-3d (4 mùa & trục Trái Đất nghiêng cố định 23,5°)
// ============================================================================

function drawEarthGlobeLit(
  scene: Experiment3DScene,
  center: Vec3,
  radius: number,
  uAxis: Vec3,
  dirToSun: Vec3,
  spinRad: number,
  nLat: number,
  nLon: number,
  detail: boolean,
): void {
  const n = v3Norm(uAxis)
  // Fixed equatorial orthonormal frame tied to constant space axis uAxis
  const e1 = v3Norm(v3Cross(v3(0, 1, 0), n))
  const e2 = v3Norm(v3Cross(n, e1))
  const sDir = v3Norm(dirToSun)

  const ptOn = (latRad: number, lonRad: number, rad = radius): Vec3 => {
    const cl = Math.cos(latRad)
    const sl = Math.sin(latRad)
    const gx = Math.cos(lonRad + spinRad) * cl
    const gy = Math.sin(lonRad + spinRad) * cl
    return fVec(
      v3Add(
        center,
        v3Add(v3Scale(n, sl * rad), v3Add(v3Scale(e1, gx * rad), v3Scale(e2, gy * rad))),
      ),
    )
  }

  for (let i = 0; i < nLat; i++) {
    const lat0 = -Math.PI / 2 + (Math.PI * i) / nLat
    const lat1 = -Math.PI / 2 + (Math.PI * (i + 1)) / nLat
    const latM = (lat0 + lat1) * 0.5
    const latDeg = Math.abs(latM / DEG)
    for (let j = 0; j < nLon; j++) {
      const lon0 = (Math.PI * 2 * j) / nLon
      const lon1 = (Math.PI * 2 * (j + 1)) / nLon
      const lonM = (lon0 + lon1) * 0.5
      const p0 = ptOn(lat0, lon0)
      const p1 = ptOn(lat0, lon1)
      const p2 = ptOn(lat1, lon1)
      const p3 = ptOn(lat1, lon0)
      const normal = v3Norm(v3Sub(ptOn(latM, lonM, radius), center))
      const nds = v3Dot(normal, sDir)
      const lit = nds > 0
      const meridianBand = j % 3 === 0

      let fill: string
      if (latDeg > 66.5) {
        fill = lit ? '#f1f5f9' : '#334155'
      } else if (latDeg < 23.5) {
        fill = lit
          ? meridianBand ? '#16a34a' : '#38bdf8'
          : meridianBand ? '#14532d' : '#1e3a8a'
      } else {
        fill = lit
          ? meridianBand ? '#22c55e' : '#0ea5e9'
          : meridianBand ? '#1e3a5f' : '#0f172a'
      }
      pushQuad(scene.faces, p0, p1, p2, p3, fill, undefined, lit ? 0.96 : 0.92, 0)
    }
  }

  // Rotation axis rod (constant parallel vector in space)
  const poleLen = radius * 1.62
  const southPole = fVec(v3Sub(center, v3Scale(n, poleLen)))
  const northPole = fVec(v3Add(center, v3Scale(n, poleLen)))
  scene.arrows.push({ from: southPole, to: northPole, color: '#0f172a', width: detail ? 2.4 : 1.9 })
  if (detail) {
    scene.labels.push({ pos: v3Add(northPole, v3(0, 0, 0.22)), text: 'B (N)', color: '#0f172a', bold: true })
  }

  // Latitude reference circles: Equator (0°), Tropic of Cancer (+23.5°), Tropic of Capricorn (-23.5°)
  const drawLat = (latDegVal: number, color: string, width: number, dashed = false) => {
    const lr = latDegVal * DEG
    const c = v3Add(center, v3Scale(n, Math.sin(lr) * (radius + 0.025)))
    const rRing = Math.max(0.05, Math.cos(lr) * (radius + 0.025))
    pushPoly(scene.lines, circlePoints(c, n, rRing, detail ? 32 : 20), color, width, dashed, true)
  }
  drawLat(0, '#facc15', detail ? 2.4 : 1.6)
  drawLat(23.5, '#ef4444', detail ? 2.0 : 1.3, true)
  drawLat(-23.5, '#06b6d4', detail ? 2.0 : 1.3, true)
  if (detail) {
    drawLat(66.5, '#94a3b8', 1.3, true)
    drawLat(-66.5, '#94a3b8', 1.3, true)
  }
}

function seasonNameFromPhi(phiDeg: number): { name: string; subsolar: string; dateHint: string } {
  const p = posMod(phiDeg, 360)
  if (p >= 315 || p < 45) return { name: 'Đông chí (Bắc bán cầu mùa Đông)', subsolar: 'Chí tuyến Nam (-23,5°)', dateHint: '~22/12' }
  if (p < 135) return { name: 'Xuân phân (ngày = đêm)', subsolar: 'Xích đạo (0°)', dateHint: '~21/3' }
  if (p < 225) return { name: 'Hạ chí (Bắc bán cầu mùa Hè)', subsolar: 'Chí tuyến Bắc (+23,5°)', dateHint: '~22/6' }
  return { name: 'Thu phân (ngày = đêm)', subsolar: 'Xích đạo (0°)', dateHint: '~23/9' }
}

function buildSeasonsEarthOrbit3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const variant = obj.variant === 'solstice-compare' ? 'solstice-compare' : 'orbit'
  const basePhiDeg = param(obj, 0, 180, 0, 360)
  const tiltDeg = param(obj, 1, 23.5, 0, 35)
  const speed = param(obj, 2, 0.6, 0, 2)
  const t = safeTime(liveTime)
  const tilt = tiltDeg * DEG

  // Constant Earth rotation axis unit vector in inertial space (NEVER rotates toward the Sun!)
  const uAxis = v3Norm(v3(Math.sin(tilt), 0, Math.cos(tilt)))
  const spin = t * 1.4

  if (variant === 'solstice-compare') {
    const sunPos = v3(0, 0, 0)
    scene.spheres.push({
      pos: sunPos,
      radius: 0.78,
      color: '#f59e0b',
      highlight: '#fef08a',
      label: 'Mặt Trời',
    })
    scene.labels.push({ pos: v3(0, 0, 1.18), text: 'Mặt Trời', color: '#b45309', bold: true })

    // Left: Hạ chí (φ = 180°, Sun at +x direction relative to Earth)
    const summerPos = v3(-3.35, 0, 0)
    // Right: Đông chí (φ = 0°, Sun at -x direction relative to Earth)
    const winterPos = v3(3.35, 0, 0)
    const rBig = 1.45

    drawEarthGlobeLit(scene, summerPos, rBig, uAxis, v3(1, 0, 0), spin, 10, 18, true)
    drawEarthGlobeLit(scene, winterPos, rBig, uAxis, v3(-1, 0, 0), spin, 10, 18, true)

    // Parallel sunlight ray bundles toward both Earths
    for (const dz of [-0.75, 0, 0.75]) {
      const aL = v3(-0.95, 0, dz)
      const bL = v3(-3.35 + Math.sqrt(Math.max(0.01, rBig * rBig - dz * dz)), 0, dz)
      scene.arrows.push({ from: aL, to: bL, color: dz === 0 ? '#ea580c' : '#fbbf24', width: dz === 0 ? 2.4 : 1.5 })

      const aR = v3(0.95, 0, dz)
      const bR = v3(3.35 - Math.sqrt(Math.max(0.01, rBig * rBig - dz * dz)), 0, dz)
      scene.arrows.push({ from: aR, to: bR, color: dz === 0 ? '#ea580c' : '#fbbf24', width: dz === 0 ? 2.4 : 1.5 })
    }

    // Direct zenith rays highlight at ±23.5°
    const subSummer = fVec(v3Add(summerPos, v3(rBig, 0, 0)))
    const subWinter = fVec(v3Add(winterPos, v3(-rBig, 0, 0)))
    scene.spheres.push({ pos: subSummer, radius: 0.12, color: '#ef4444', highlight: '#fecaca' })
    scene.spheres.push({ pos: subWinter, radius: 0.12, color: '#06b6d4', highlight: '#cffafe' })

    // Parallel axis guide line across top showing constant inclination angle
    scene.lines.push({
      a: v3Add(summerPos, v3(0, 0, rBig * 1.35)),
      b: v3Add(summerPos, v3(0, 0, rBig * 1.85)),
      color: '#94a3b8',
      width: 1.2,
      dashed: true,
    })
    scene.lines.push({
      a: v3Add(winterPos, v3(0, 0, rBig * 1.35)),
      b: v3Add(winterPos, v3(0, 0, rBig * 1.85)),
      color: '#94a3b8',
      width: 1.2,
      dashed: true,
    })

    scene.labels.push({ pos: v3(summerPos.x, 0, -2.1), text: 'Hạ chí 22/6 (φ = 180°)', color: '#b91c1c', bold: true })
    scene.labels.push({ pos: v3(summerPos.x, 0, -2.55), text: 'Trực chiếu: +23,5°B (Chí tuyến Bắc)', color: '#dc2626' })
    scene.labels.push({ pos: v3(winterPos.x, 0, -2.1), text: 'Đông chí 22/12 (φ = 0°)', color: '#1d4ed8', bold: true })
    scene.labels.push({ pos: v3(winterPos.x, 0, -2.55), text: 'Trực chiếu: -23,5°N (Chí tuyến Nam)', color: '#0284c7' })
    scene.labels.push({
      pos: v3(0, 0, 2.55),
      text: `2 trục luôn song song: u = (sin ${fmt(tiltDeg, 1)}°, 0, cos ${fmt(tiltDeg, 1)}°)`,
      color: '#0f172a',
      bold: true,
    })

    scene.snapPoints.push({ pos: sunPos, label: 'Mặt Trời' })
    scene.snapPoints.push({ pos: summerPos, label: 'Hạ chí' })
    scene.snapPoints.push({ pos: winterPos, label: 'Đông chí' })

    scene.metrics.push(`So sánh trực tiếp Hạ chí (22/6) & Đông chí (22/12)`)
    scene.metrics.push(`Độ nghiêng trục không đổi: ε = ${fmt(tiltDeg, 1)}° (vectơ trục song song tuyệt đối)`)
    scene.metrics.push(`Hạ chí: δ = +${fmt(tiltDeg, 1)}° | Bắc cực có 24 giờ ngày`)
    scene.metrics.push(`Đông chí: δ = -${fmt(tiltDeg, 1)}° | Bắc cực có 24 giờ đêm`)
    return scene
  }

  // Variant: full orbit in Oxy (R = 4.4)
  const R = 4.4
  const phiDeg = posMod(basePhiDeg + t * speed * 42, 360)
  const phi = phiDeg * DEG

  // Sun at origin (label rendered directly by sphere.label — no duplicate label)
  scene.spheres.push({
    pos: v3(0, 0, 0),
    radius: 0.85,
    color: '#f59e0b',
    highlight: '#fef08a',
    label: 'Mặt Trời',
  })
  pushPoly(scene.lines, circlePoints(v3(0, 0, 0), v3(0, 0, 1), 1.15, 24), '#fbbf24', 1.2, true, true)

  // Earth orbital circle (Oxy, CCW seen from +z)
  pushPoly(scene.lines, circlePoints(v3(0, 0, 0), v3(0, 0, 1), R, 64), '#64748b', 1.8, true, true)

  // Direction indicator on orbit (CCW)
  const dirAngle = 45 * DEG
  const pA = v3(R * Math.cos(dirAngle - 0.14), R * Math.sin(dirAngle - 0.14), 0)
  const pB = v3(R * Math.cos(dirAngle + 0.14), R * Math.sin(dirAngle + 0.14), 0)
  scene.arrows.push({ from: pA, to: pB, color: '#0284c7', width: 2.2 })

  // 4 small seasonal reference markers (with parallel constant axis uAxis!)
  const refs: { deg: number; label: string; color: string }[] = [
    { deg: 0, label: 'Đông chí (22/12)', color: '#1d4ed8' },
    { deg: 90, label: 'Xuân phân (21/3)', color: '#059669' },
    { deg: 180, label: 'Hạ chí (22/6)', color: '#dc2626' },
    { deg: 270, label: 'Thu phân (23/9)', color: '#d97706' },
  ]
  for (const rf of refs) {
    const a = rf.deg * DEG
    const rp = v3(R * Math.cos(a), R * Math.sin(a), 0)
    const distToActive = Math.abs(posMod(phiDeg - rf.deg + 180, 360) - 180)
    if (distToActive > 24) {
      drawEarthGlobeLit(scene, rp, 0.48, uAxis, v3Scale(rp, -1), spin * 0.5, 6, 10, false)
    }
    const labelPos = v3((R + 1.05) * Math.cos(a), (R + 1.05) * Math.sin(a), -0.65)
    scene.labels.push({ pos: labelPos, text: rf.label, color: rf.color, bold: distToActive <= 24 })
    scene.snapPoints.push({ pos: rp, label: rf.label })
  }

  // Active Earth globe at current orbital angle φ
  const earthPos = fVec(v3(R * Math.cos(phi), R * Math.sin(phi), 0))
  const dirToSun = v3Norm(v3Scale(earthPos, -1))
  const rEarth = 0.96
  drawEarthGlobeLit(scene, earthPos, rEarth, uAxis, dirToSun, spin, 8, 16, true)

  // Direct subsolar ray from Sun toward Earth's subsolar point
  const subsolarPt = fVec(v3Add(earthPos, v3Scale(dirToSun, rEarth)))
  const rayStart = fVec(v3Scale(v3Scale(dirToSun, -1), 1.0))
  scene.arrows.push({ from: rayStart, to: subsolarPt, color: '#ea580c', width: 2.6 })
  scene.spheres.push({ pos: subsolarPt, radius: 0.11, color: '#ef4444', highlight: '#fef08a' })

  // Exact astronomical solar declination: sin(δ) = u_axis · dirToSun = -sin(tilt) * cos(φ)
  const sinDecl = clamp(v3Dot(uAxis, dirToSun), -1, 1)
  const declDeg = Math.asin(sinDecl) / DEG

  // Daylight duration at Hanoi (latitude 21°N)
  const phiHanoi = 21 * DEG
  const cosH0 = clamp(-Math.tan(phiHanoi) * Math.tan(declDeg * DEG), -1, 1)
  const dayHoursHanoi = (2 * Math.acos(cosH0) / Math.PI) * 12

  const info = seasonNameFromPhi(phiDeg)
  scene.labels.push({
    pos: v3(earthPos.x, earthPos.y, rEarth * 1.95),
    text: `δ ≈ ${declDeg >= 0 ? '+' : ''}${fmt(declDeg, 1)}°`,
    color: declDeg >= 0 ? '#dc2626' : '#1d4ed8',
    bold: true,
  })

  scene.metrics.push(`Góc quỹ đạo φ = ${fmt(phiDeg, 0)}° (${info.dateHint}) — ${info.name}`)
  scene.metrics.push(`Xích vĩ Mặt Trời: δ = ${declDeg >= 0 ? '+' : ''}${fmt(declDeg, 1)}°`)
  scene.metrics.push(`Trục nghiêng cố định: u = (${fmt(uAxis.x, 3)}; 0; ${fmt(uAxis.z, 3)}) | ε = ${fmt(tiltDeg, 1)}°`)
  scene.metrics.push(`Điểm trực chiếu: ${info.subsolar} | Ngày ở Hà Nội (21°B): ${fmt(dayHoursHanoi, 1)} giờ`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'seasons-earth-orbit-3d',
    subject: 'astronomy-bio',
    label: L(
      '4 mùa & trục Trái Đất nghiêng',
      'Earth Seasons & Fixed Tilt',
      '四季与地轴倾角',
      '四季と地軸の傾き',
      '계절 변화와 자전축 기울기',
    ),
    summary: L(
      'Mô phỏng Trái Đất chuyển động quanh Mặt Trời (R = 4,4) với trục quay luôn song song với chính nó 23,5°, nửa sáng/tối và vĩ độ trực chiếu.',
      'Earth orbiting the Sun with a space-fixed 23.5° axial tilt, accurate day/night hemispheres, tropics, and solar declination δ.',
      '模拟地球绕日公转，地轴始终平行倾斜23.5°，显示昼夜半球与太阳直射点纬度。',
      '地軸が常に平行なまま23.5°傾いて公転する地球と昼夜・太陽赤緯を可視化。',
      '항상 평행을 유지하는 23.5° 자전축과 태양 공전, 낮/밤 및 태양 적위 시뮬레이션.',
    ),
    defaultVariant: 'orbit',
    variants: [
      { id: 'orbit', label: L('Quỹ đạo đầy đủ 4 mùa', 'Full 4-Season Orbit', '四季公转轨道', '四季の公転軌道', '사계절 공전 궤도') },
      { id: 'solstice-compare', label: L('So sánh trục nghiêng & tia nắng', 'Solstice Ray Comparison', '二至直射对比', '夏至・冬至の比較', '하지·동지 태양광 비교') },
    ],
    defaultParams: [180, 23.5, 0.45],
    sliders: [
      { label: L('Góc quỹ đạo φ', 'Orbit angle φ', '公转角 φ', '公転角 φ', '공전각 φ'), min: 0, max: 360, step: 1, unit: '°' },
      { label: L('Độ nghiêng trục ε', 'Axial tilt ε', '地轴倾角 ε', '地軸傾斜 ε', '자전축 기울기 ε'), min: 0, max: 35, step: 0.5, unit: '°' },
      { label: L('Tốc độ quay', 'Orbit speed', '公转速度', '公転速度', '공전 속도'), min: 0, max: 2, step: 0.05 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['p45', 'g6', 'g10'],
  },
  (obj, liveTime) => buildSeasonsEarthOrbit3D(obj, liveTime),
)

// ============================================================================
// 2. coriolis-wind-cells-3d (Gió hành tinh & hiệu ứng Coriolis)
// ============================================================================

function spherePt(latDeg: number, lonDeg: number, rad: number): Vec3 {
  const lat = latDeg * DEG
  const lon = lonDeg * DEG
  const cl = Math.cos(lat)
  return fVec(v3(rad * cl * Math.cos(lon), rad * cl * Math.sin(lon), rad * Math.sin(lat)))
}

/** Integrate a surface wind arc obeying Coriolis deflection: a_c = 2ω sin(φ) (v × r̂). */
function traceCoriolisWindArc(
  startLatDeg: number,
  endLatDeg: number,
  startLonDeg: number,
  omega: number,
  radius: number,
  steps = 18,
): Vec3[] {
  const pts: Vec3[] = []
  let lat = startLatDeg * DEG
  let lon = startLonDeg * DEG
  const dir = endLatDeg >= startLatDeg ? 1 : -1
  let vN = dir * 1.0
  let vE = 0.0
  const speedTarget = 1.0
  const dt = Math.abs((endLatDeg - startLatDeg) * DEG) / steps

  pts.push(spherePt(lat / DEG, lon / DEG, radius))
  for (let i = 0; i < steps; i++) {
    // Coriolis acceleration in tangent frame (ê, n̂):
    // For ω = +ω₀ ẑ: a_E = +2ω sin(φ) v_N, a_N = -2ω sin(φ) v_E
    // In Northern hemisphere (sin φ > 0) this turns velocity RIGHT; Southern LEFT!
    const f = 2.05 * omega * Math.sin(lat)
    const aE = f * vN
    const aN = -f * vE
    // Light pressure-gradient nudge toward target latitude belt so wind stays inside its cell
    vE += aE * dt
    vN += (aN + dir * 0.55) * dt
    const mag = Math.hypot(vE, vN)
    if (mag > 1e-6) {
      vE = (vE / mag) * speedTarget
      vN = (vN / mag) * speedTarget
    }
    const cosLat = Math.max(0.22, Math.cos(lat))
    lat = clamp(lat + vN * dt, -86 * DEG, 86 * DEG)
    lon += (vE * dt) / cosLat
    pts.push(spherePt(lat / DEG, lon / DEG, radius))
  }
  return pts
}

function buildCoriolisWindCells3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const variant = obj.variant === 'coriolis-deflection' ? 'coriolis-deflection' : 'global-winds'
  const omega = param(obj, 0, 1.0, 0, 2.0)
  const focusLatDeg = param(obj, 1, 30, -75, 75)
  const density = Math.round(param(obj, 2, 2, 1, 3))
  const t = safeTime(liveTime)
  const R = 2.5

  // Earth sphere mesh (translucent-clean ocean & latitude zones)
  const nLat = 12
  const nLon = 18
  for (let i = 0; i < nLat; i++) {
    const lat0 = -90 + (180 * i) / nLat
    const lat1 = -90 + (180 * (i + 1)) / nLat
    const latM = Math.abs((lat0 + lat1) * 0.5)
    for (let j = 0; j < nLon; j++) {
      const lon0 = (360 * j) / nLon
      const lon1 = (360 * (j + 1)) / nLon
      const p0 = spherePt(lat0, lon0, R)
      const p1 = spherePt(lat0, lon1, R)
      const p2 = spherePt(lat1, lon1, R)
      const p3 = spherePt(lat1, lon0, R)
      const alt = (i + j) % 2 === 0
      let fill = '#dbeafe'
      if (latM < 30) fill = alt ? '#fef3c7' : '#fde68a'
      else if (latM < 60) fill = alt ? '#bae6fd' : '#7dd3fc'
      else fill = alt ? '#e2e8f0' : '#cbd5e1'
      pushQuad(scene.faces, p0, p1, p2, p3, fill, undefined, 0.9, 0)
    }
  }

  // Rotation axis + West->East rotation indicator arrow (ω = +k)
  scene.arrows.push({ from: v3(0, 0, -R - 0.65), to: v3(0, 0, R + 0.85), color: '#0f172a', width: 2.2 })
  scene.labels.push({ pos: v3(0, 0, R + 1.08), text: 'ω (+z, Tây → Đông)', color: '#0f172a', bold: true })

  // Animated rotation arrow arc above North pole (CCW = West to East)
  const rotR = 1.05
  const rotZ = R + 0.35
  const rotPhase = t * omega * 1.4
  const rotPts: Vec3[] = []
  for (let i = 0; i <= 14; i++) {
    const a = rotPhase + (i / 14) * Math.PI * 1.15
    rotPts.push(v3(rotR * Math.cos(a), rotR * Math.sin(a), rotZ))
  }
  pushPoly(scene.lines, rotPts, '#475569', 2.0)
  scene.arrows.push({ from: rotPts[rotPts.length - 2], to: rotPts[rotPts.length - 1], color: '#475569', width: 2.4 })

  // Pressure belt rings at 0°, ±30°, ±60°, ±90°
  const belts: { lat: number; color: string; name: string; dashed: boolean }[] = [
    { lat: 0, color: '#dc2626', name: 'Áp thấp XĐ (0°)', dashed: false },
    { lat: 30, color: '#1d4ed8', name: 'Áp cao 30°B', dashed: false },
    { lat: -30, color: '#1d4ed8', name: 'Áp cao 30°N', dashed: false },
    { lat: 60, color: '#d97706', name: 'Áp thấp 60°B', dashed: true },
    { lat: -60, color: '#d97706', name: 'Áp thấp 60°N', dashed: true },
  ]
  for (const b of belts) {
    const c = v3(0, 0, Math.sin(b.lat * DEG) * (R + 0.03))
    const rr = Math.max(0.1, Math.cos(b.lat * DEG) * (R + 0.03))
    pushPoly(scene.lines, circlePoints(c, v3(0, 0, 1), rr, 44), b.color, b.lat === 0 ? 2.4 : 1.7, b.dashed, true)
    const lp = spherePt(b.lat, 58, R + 0.28)
    scene.labels.push({ pos: lp, text: b.name, color: b.color, bold: b.lat === 0 || Math.abs(b.lat) === 30 })
  }
  // Polar high caps
  scene.spheres.push({ pos: v3(0, 0, R + 0.06), radius: 0.14, color: '#0284c7', highlight: '#bae6fd' })
  scene.spheres.push({ pos: v3(0, 0, -R - 0.06), radius: 0.14, color: '#0284c7', highlight: '#bae6fd' })
  scene.labels.push({ pos: v3(0.45, 0.45, R + 0.18), text: 'Áp cao Cực', color: '#0369a1' })

  // Highlight selected latitude circle for Coriolis parameter read-out
  const focC = v3(0, 0, Math.sin(focusLatDeg * DEG) * (R + 0.06))
  const focR = Math.max(0.08, Math.cos(focusLatDeg * DEG) * (R + 0.06))
  pushPoly(scene.lines, circlePoints(focC, v3(0, 0, 1), focR, 36), '#7c3aed', 2.0, true, true)

  if (variant === 'coriolis-deflection') {
    const demoLons = density === 1 ? [12] : density === 2 ? [-15, 25] : [-35, 10, 52]
    const cells: { s: number; e: number; color: string; tag: string }[] = [
      { s: 32, e: 2, color: '#dc2626', tag: 'Lệch PHẢI (Bắc)' },
      { s: 32, e: 58, color: '#ea580c', tag: 'Tây Nam (Bắc)' },
      { s: -32, e: -2, color: '#0d9488', tag: 'Lệch TRÁI (Nam)' },
      { s: -32, e: -58, color: '#0284c7', tag: 'Tây Bắc (Nam)' },
    ]
    for (let ci = 0; ci < cells.length; ci++) {
      const cell = cells[ci]
      for (let li = 0; li < demoLons.length; li++) {
        const lon = demoLons[li]
        // Straight non-rotating meridian path (dashed grey)
        const straight: Vec3[] = []
        for (let k = 0; k <= 12; k++) {
          const lat = cell.s + ((cell.e - cell.s) * k) / 12
          straight.push(spherePt(lat, lon, R + 0.06))
        }
        pushPoly(scene.lines, straight, '#64748b', 1.5, true)
        scene.arrows.push({ from: straight[straight.length - 3], to: straight[straight.length - 1], color: '#64748b', width: 1.6 })

        // Deflected Coriolis curve
        const curved = traceCoriolisWindArc(cell.s, cell.e, lon, omega, R + 0.09, 18)
        pushPoly(scene.lines, curved, cell.color, 2.6)
        scene.arrows.push({ from: curved[curved.length - 3], to: curved[curved.length - 1], color: cell.color, width: 2.8 })

        // Moving wind parcel comparing straight vs deflected
        const uFlow = posMod(t * 0.42 + ci * 0.23 + li * 0.31, 1)
        scene.spheres.push({ pos: samplePolyline(curved, uFlow), radius: 0.11, color: cell.color, highlight: '#ffffff' })
        scene.spheres.push({ pos: samplePolyline(straight, uFlow), radius: 0.075, color: '#94a3b8' })
      }
    }
    scene.labels.push({ pos: spherePt(22, -4, R + 0.55), text: 'Bán cầu Bắc: lệch PHẢI', color: '#b91c1c', bold: true })
    scene.labels.push({ pos: spherePt(-22, -4, R + 0.55), text: 'Bán cầu Nam: lệch TRÁI', color: '#0f766e', bold: true })
    scene.labels.push({ pos: v3(0, 0, -R - 0.95), text: 'Đường đứt xám: không quay (ω = 0)', color: '#475569' })
  } else {
    // Global winds 3-cell belts
    const lonCount = density === 1 ? 4 : density === 2 ? 6 : 8
    const beltsFlow: { s: number; e: number; color: string }[] = [
      { s: 29, e: 3, color: '#dc2626' },      // NE Trade winds (Tín phong Đông Bắc)
      { s: 31, e: 57, color: '#2563eb' },     // NH Westerlies (Gió Tây Nam)
      { s: 84, e: 63, color: '#0284c7' },     // NH Polar Easterlies
      { s: -29, e: -3, color: '#0d9488' },    // SE Trade winds (Tín phong Đông Nam)
      { s: -31, e: -57, color: '#4f46e5' },   // SH Westerlies (Gió Tây Bắc)
      { s: -84, e: -63, color: '#0369a1' },   // SH Polar Easterlies
    ]

    for (let li = 0; li < lonCount; li++) {
      const baseLon = (360 * li) / lonCount + 12
      for (let bi = 0; bi < beltsFlow.length; bi++) {
        const bf = beltsFlow[bi]
        const arc = traceCoriolisWindArc(bf.s, bf.e, baseLon, Math.max(0.0, omega), R + 0.08, 14)
        pushPoly(scene.lines, arc, bf.color, 2.2)
        scene.arrows.push({ from: arc[arc.length - 3], to: arc[arc.length - 1], color: bf.color, width: 2.3 })
        const uFlow = posMod(t * 0.38 + li * 0.17 + bi * 0.29, 1)
        scene.spheres.push({ pos: samplePolyline(arc, uFlow), radius: 0.085, color: bf.color, highlight: '#ffffff' })
      }
    }

    // Meridional Hadley / Ferrel convection loop schematic on front meridian (lon = 0°)
    const drawCellLoop = (latA: number, latB: number, hLift: number, color: string) => {
      const loopPts: Vec3[] = [
        spherePt(latA, 0, R + 0.12),
        spherePt(latB, 0, R + 0.12),
        spherePt(latB, 0, R + hLift),
        spherePt(latA, 0, R + hLift),
        spherePt(latA, 0, R + 0.12),
      ]
      pushPoly(scene.lines, loopPts, color, 1.8, true)
      scene.arrows.push({
        from: spherePt((latA + latB) * 0.5, 0, R + hLift),
        to: spherePt(latA + (latB - latA) * 0.25, 0, R + hLift),
        color,
        width: 1.9,
      })
    }
    drawCellLoop(2, 28, 0.72, '#ea580c')
    drawCellLoop(-2, -28, 0.72, '#0d9488')
    scene.labels.push({ pos: spherePt(16, 15, R + 0.78), text: 'Tín phong ĐB', color: '#b91c1c', bold: true })
    scene.labels.push({ pos: spherePt(44, 15, R + 0.52), text: 'Gió Tây TN', color: '#1d4ed8', bold: true })
    scene.labels.push({ pos: spherePt(-16, 15, R + 0.78), text: 'Tín phong ĐN', color: '#0f766e', bold: true })
  }

  scene.snapPoints.push({ pos: v3(0, 0, 0), label: 'Tâm Trái Đất' })
  scene.snapPoints.push({ pos: v3(0, 0, R), label: 'Bắc cực' })
  scene.snapPoints.push({ pos: v3(0, 0, -R), label: 'Nam cực' })

  const omegaEarth = 7.292e-5 * omega
  const fCor = 2 * omegaEarth * Math.sin(focusLatDeg * DEG)
  const hemiNote = focusLatDeg > 0.5 ? 'Bán cầu Bắc: lệch PHẢI' : focusLatDeg < -0.5 ? 'Bán cầu Nam: lệch TRÁI' : 'Xích đạo: Coriolis ngang = 0'
  scene.metrics.push(`Tự quay Tây → Đông: ω = ${fmt(omega, 2)}·ω₀ (${variant === 'coriolis-deflection' ? 'So sánh lệch hướng' : '3 hoàn lưu gió hành tinh'})`)
  scene.metrics.push(`Vĩ độ φ = ${fmt(focusLatDeg, 0)}° → f = 2ω sin φ = ${(fCor * 1e4).toFixed(2)}×10⁻⁴ s⁻¹`)
  scene.metrics.push(`Quy luật Coriolis: ${hemiNote}`)
  scene.metrics.push(`Bắc: Tín phong ĐB (30°B→0°), Gió Tây TN (30°B→60°B) | Nam: Tín phong ĐN`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'coriolis-wind-cells-3d',
    subject: 'astronomy-bio',
    label: L(
      'Gió hành tinh & hiệu ứng Coriolis',
      'Global Winds & Coriolis Effect',
      '全球风带与科里奥利力',
      '地球の風系とコリオリ力',
      '지구 바람대와 코리올리 효과',
    ),
    summary: L(
      'Trái Đất quay Tây→Đông với các đai khí áp 0°, ±30°, ±60°, ±90° và quỹ đạo gió bị lệch phải ở Bắc bán cầu, lệch trái ở Nam bán cầu.',
      'Rotating Earth pressure belts (0°, ±30°, ±60°, ±90°) and curved wind arrows deflected right in the NH and left in the SH.',
      '展示西向东自转地球的气压带及受科里奥利力偏转的全球风带曲线。',
      '西から東へ自転する地球の気圧帯とコリオリ力で曲がる風系を3D表示。',
      '서에서 동으로 자전하는 지구의 기압대와 코리올리 힘으로 편향되는 바람 경로.',
    ),
    defaultVariant: 'global-winds',
    variants: [
      { id: 'global-winds', label: L('Hoàn lưu gió hành tinh', 'Global Wind Belts', '全球风带环流', '地球の風帯', '지구 바람대 순환') },
      { id: 'coriolis-deflection', label: L('So sánh đường thẳng vs Coriolis', 'Straight vs Coriolis', '直线与偏转对比', '直進と偏転の比較', '직진 vs 편향 비교') },
    ],
    defaultParams: [1.0, 30, 2],
    sliders: [
      { label: L('Tốc độ tự quay ω', 'Rotation rate ω', '自转速度 ω', '自転速度 ω', '자전 속도 ω'), min: 0, max: 2.0, step: 0.05 },
      { label: L('Vĩ độ khảo sát φ', 'Focus latitude φ', '观测纬度 φ', '観測緯度 φ', '관측 위도 φ'), min: -75, max: 75, step: 1, unit: '°' },
      { label: L('Mật độ mũi tên', 'Arrow density', '箭头密度', '矢印の密度', '화살표 밀도'), min: 1, max: 3, step: 1 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g6', 'g10'],
  },
  (obj, liveTime) => buildCoriolisWindCells3D(obj, liveTime),
)

// ============================================================================
// 3. sound-standing-tube-3d (Sóng dừng âm thanh trong ống khí)
// ============================================================================

function buildSoundStandingTube3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const isOpenClosed = obj.variant !== 'open-open'
  const modeStep = Math.round(param(obj, 0, 1, 1, 3))
  const tubeLenMeters = param(obj, 1, 0.85, 0.4, 1.6)
  const ampScale = param(obj, 2, 0.65, 0.2, 1.0)
  const t = safeTime(liveTime)

  const Lvis = 6.2
  const xMin = -Lvis / 2
  const xMax = Lvis / 2
  const Rtube = 1.08

  // Odd harmonics m = 1, 3, 5 for open-closed; all harmonics k = 1, 2, 3 for open-open
  const harmonic = isOpenClosed ? 2 * modeStep - 1 : modeStep
  const vSound = 340
  const lambdaM = isOpenClosed ? (4 * tubeLenMeters) / harmonic : (2 * tubeLenMeters) / harmonic
  const freqHz = vSound / lambdaM
  const kVis = isOpenClosed ? (harmonic * Math.PI) / (2 * Lvis) : (harmonic * Math.PI) / Lvis

  const omegaVis = 3.2
  const phaseCos = Math.cos(omegaVis * t)

  const dispAt = (u: number): number => (isOpenClosed ? Math.sin(kVis * u) : Math.cos(kVis * u))
  // Pressure variation Δp ∝ -∂(Δx)/∂u: displacement node = pressure antinode!
  const pressAt = (u: number): number => (isOpenClosed ? Math.cos(kVis * u) : -Math.sin(kVis * u))

  // Translucent cylindrical air tube along Ox
  pushCylinder(scene.faces, v3(xMin, 0, 0), v3(xMax, 0, 0), Rtube, 18, '#bae6fd', '#0284c7', 0.16, false)

  // End caps / open rings
  if (isOpenClosed) {
    // Closed rigid wall at x = xMin (u = 0)
    pushDisc(scene.faces, scene.lines, v3(xMin, 0, 0), v3(1, 0, 0), Rtube, 20, '#334155', '#0f172a', 0.78, 2.2)
    scene.labels.push({ pos: v3(xMin, 0, Rtube + 0.55), text: 'Đầu kín (Nút Δx / Bụng Δp)', color: '#0f172a', bold: true })
    // Open end at x = xMax (u = L)
    pushPoly(scene.lines, circlePoints(v3(xMax, 0, 0), v3(1, 0, 0), Rtube, 24), '#0284c7', 2.4, true, true)
    scene.labels.push({ pos: v3(xMax, 0, Rtube + 0.55), text: 'Đầu hở (Bụng Δx / Nút Δp)', color: '#0284c7', bold: true })
  } else {
    pushPoly(scene.lines, circlePoints(v3(xMin, 0, 0), v3(1, 0, 0), Rtube, 24), '#0284c7', 2.4, true, true)
    pushPoly(scene.lines, circlePoints(v3(xMax, 0, 0), v3(1, 0, 0), Rtube, 24), '#0284c7', 2.4, true, true)
    scene.labels.push({ pos: v3(xMin, 0, Rtube + 0.55), text: 'Đầu hở (Bụng Δx)', color: '#0284c7', bold: true })
    scene.labels.push({ pos: v3(xMax, 0, Rtube + 0.55), text: 'Đầu hở (Bụng Δx)', color: '#0284c7', bold: true })
  }

  // Axis reference line
  scene.lines.push({ a: v3(xMin - 0.35, 0, 0), b: v3(xMax + 0.35, 0, 0), color: '#64748b', width: 1.2, dashed: true })

  // Oscillating air molecule slices along Ox
  const nSlices = 26
  const maxDispVis = 0.28 * ampScale
  const ringRadii = [0.35, 0.72]
  for (let i = 0; i <= nSlices; i++) {
    const u = (i / nSlices) * Lvis
    const dx = maxDispVis * dispAt(u) * phaseCos
    const xCur = xMin + u + dx
    const pInst = pressAt(u) * phaseCos // -1 (rarefaction) .. +1 (compression)
    const sliceColor = pInst >= 0 ? lerpHex('#64748b', '#dc2626', pInst) : lerpHex('#64748b', '#2563eb', -pInst)

    // Subtle slice plane outline at high density/compression
    if (i % 2 === 0) {
      pushPoly(scene.lines, circlePoints(v3(xCur, 0, 0), v3(1, 0, 0), Rtube * 0.92, 14), sliceColor, 0.85, false, true)
    }
    // Air molecule particles on slice
    for (let ri = 0; ri < ringRadii.length; ri++) {
      const rr = ringRadii[ri]
      const nMol = ri === 0 ? 4 : 6
      for (let m = 0; m < nMol; m++) {
        const ang = (m / nMol) * Math.PI * 2 + (i % 2) * 0.35
        const py = rr * Math.cos(ang)
        const pz = rr * Math.sin(ang)
        scene.spheres.push({
          pos: fVec(v3(xCur, py, pz)),
          radius: ri === 0 ? 0.068 : 0.062,
          color: sliceColor,
          highlight: pInst > 0.35 ? '#fecaca' : pInst < -0.35 ? '#bfdbfe' : '#e2e8f0',
        })
      }
    }
  }

  // 3D Standing-wave displacement envelope in Oxz plane (above/below tube)
  const envAmp = Rtube * 0.82 * ampScale
  const nCurve = 60
  const envTop: Vec3[] = []
  const envBot: Vec3[] = []
  const waveCur: Vec3[] = []
  const pressEnvTop: Vec3[] = []
  const pressEnvBot: Vec3[] = []
  for (let i = 0; i <= nCurve; i++) {
    const u = (i / nCurve) * Lvis
    const x = xMin + u
    const dVal = dispAt(u)
    const pVal = pressAt(u)
    envTop.push(v3(x, 0, envAmp * Math.abs(dVal)))
    envBot.push(v3(x, 0, -envAmp * Math.abs(dVal)))
    waveCur.push(v3(x, 0, envAmp * dVal * phaseCos))
    pressEnvTop.push(v3(x, -Rtube - 0.16, 0.52 * Math.abs(pVal)))
    pressEnvBot.push(v3(x, -Rtube - 0.16, -0.52 * Math.abs(pVal)))
  }
  pushPoly(scene.lines, envTop, '#2563eb', 2.0, true)
  pushPoly(scene.lines, envBot, '#2563eb', 2.0, true)
  pushPoly(scene.lines, waveCur, '#1d4ed8', 2.8)
  pushPoly(scene.lines, pressEnvTop, '#ea580c', 1.6, true)
  pushPoly(scene.lines, pressEnvBot, '#ea580c', 1.6, true)

  // Node (N) and Antinode (B) markers along bottom of tube
  if (isOpenClosed) {
    // Displacement nodes: u = j * 2L / m for j = 0 .. (m-1)/2
    for (let j = 0; j * 2 < harmonic; j++) {
      const uNode = (j * 2 * Lvis) / harmonic
      const xNode = xMin + uNode
      scene.spheres.push({ pos: v3(xNode, 0, 0), radius: 0.12, color: '#0f172a', highlight: '#cbd5e1' })
      scene.labels.push({ pos: v3(xNode, 0, -Rtube - 0.36), text: `N`, color: '#0f172a', bold: true })
      const uAnti = ((2 * j + 1) * Lvis) / harmonic
      const xAnti = xMin + uAnti
      scene.spheres.push({ pos: v3(xAnti, 0, 0), radius: 0.11, color: '#2563eb', highlight: '#bfdbfe' })
      scene.labels.push({ pos: v3(xAnti, 0, -Rtube - 0.36), text: `B`, color: '#2563eb', bold: true })
    }
  } else {
    // Open-open: displacement antinodes at u = j * L / k for j = 0..k; nodes at u = (j+0.5) * L / k
    for (let j = 0; j <= harmonic; j++) {
      const uAnti = (j * Lvis) / harmonic
      scene.spheres.push({ pos: v3(xMin + uAnti, 0, 0), radius: 0.11, color: '#2563eb', highlight: '#bfdbfe' })
      scene.labels.push({ pos: v3(xMin + uAnti, 0, -Rtube - 0.36), text: `B`, color: '#2563eb', bold: true })
      if (j < harmonic) {
        const uNode = ((j + 0.5) * Lvis) / harmonic
        scene.spheres.push({ pos: v3(xMin + uNode, 0, 0), radius: 0.12, color: '#0f172a', highlight: '#cbd5e1' })
        scene.labels.push({ pos: v3(xMin + uNode, 0, -Rtube - 0.36), text: `N`, color: '#0f172a', bold: true })
      }
    }
  }

  scene.labels.push({ pos: v3(0, -Rtube - 0.25, 0.72), text: 'Biên độ áp suất |Δp| (cam)', color: '#c2410c' })
  scene.labels.push({ pos: v3(0, 0, Rtube + 0.28), text: 'Biên độ li độ |Δx| (xanh)', color: '#1d4ed8' })

  scene.snapPoints.push({ pos: v3(xMin, 0, 0), label: 'x = 0' })
  scene.snapPoints.push({ pos: v3(xMax, 0, 0), label: 'x = L' })

  const formula = isOpenClosed
    ? `L = ${harmonic}·λ/4 → λ = ${fmt(lambdaM, 2)} m`
    : `L = ${harmonic}·λ/2 → λ = ${fmt(lambdaM, 2)} m`
  scene.metrics.push(
    isOpenClosed
      ? `Ống 1 đầu kín – 1 đầu hở | Họa âm lẻ m = ${harmonic}`
      : `Ống 2 đầu hở | Họa âm k = ${harmonic}`,
  )
  scene.metrics.push(`${formula} | L = ${fmt(tubeLenMeters, 2)} m`)
  scene.metrics.push(`Tần số âm: f = v/λ = ${fmt(freqHz, 1)} Hz (v = 340 m/s)`)
  scene.metrics.push(`Đỏ: vùng nén (Δp > 0) | Xanh: vùng dãn (Δp < 0) | Nút Δx ≡ Bụng Δp`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'sound-standing-tube-3d',
    subject: 'physics',
    label: L(
      'Sóng dừng âm trong ống khí',
      'Standing Sound Waves in Tube',
      '空气柱驻波声学',
      '気柱の定常波（音波）',
      '기주 정상파 (음파)',
    ),
    summary: L(
      'Ống khí trong suốt với lát phân tử không khí dao động dọc Δx(x,t), vùng nén/dãn áp suất và đường bao nút/bụng cho ống 1 đầu kín và 2 đầu hở.',
      'Translucent cylindrical air column showing oscillating longitudinal molecules, compression/rarefaction pressure, and displacement/pressure envelopes.',
      '透明圆管展示空气分子纵波振动、疏密压强与波节波腹包络。',
      '透明な気柱内の縦波分子振動と密・疎の圧力分布および定常波包絡線。',
      '투명 관 내부 공기 분자 종파 진동, 압력 밀/소 및 정상파 포락선 시각화.',
    ),
    defaultVariant: 'open-closed',
    variants: [
      { id: 'open-closed', label: L('1 đầu kín – 1 đầu hở (m lẻ)', 'Open–Closed (odd m)', '一端闭一端开 (奇次)', '閉管（奇数倍）', '폐관 (홀수 배음)') },
      { id: 'open-open', label: L('2 đầu hở (mọi k)', 'Open–Open (all k)', '两端开口 (全次)', '開管（全倍音）', '개관 (전체 배음)') },
    ],
    defaultParams: [1, 0.85, 0.65],
    sliders: [
      { label: L('Bậc họa âm (1–3)', 'Harmonic step', '谐波阶数', '倍音次数', '배음 차수'), min: 1, max: 3, step: 1 },
      { label: L('Chiều dài ống L', 'Tube length L', '管长 L', '管長 L', '관 길이 L'), min: 0.4, max: 1.6, step: 0.05, unit: 'm' },
      { label: L('Biên độ dao động', 'Amplitude', '振幅', '振幅', '진폭'), min: 0.2, max: 1.0, step: 0.05 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g11'],
  },
  (obj, liveTime) => buildSoundStandingTube3D(obj, liveTime),
)

// ============================================================================
// 4. carbon-allotropes-3d (Thù hình của Carbon: Kim cương, Than chì, CNT)
// ============================================================================

function rotateZ(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return fVec(v3(p.x * c - p.y * s, p.x * s + p.y * c, p.z))
}

function buildCarbonAllotropes3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const variant =
    obj.variant === 'graphite'
      ? 'graphite'
      : obj.variant === 'nanotube'
        ? 'nanotube'
        : 'diamond'
  const spread = param(obj, 0, 1.0, 0.6, 1.6)
  const rotSpeed = param(obj, 1, 0.35, 0, 1.5)
  const showMeta = param(obj, 2, 1, 0, 1) >= 0.5
  const rot = safeTime(liveTime) * rotSpeed

  if (variant === 'diamond') {
    const a = 3.2 * spread
    const fracPts: [number, number, number, boolean][] = [
      // FCC corners (8)
      [0, 0, 0, false], [1, 0, 0, false], [0, 1, 0, false], [0, 0, 1, false],
      [1, 1, 0, false], [1, 0, 1, false], [0, 1, 1, false], [1, 1, 1, false],
      // FCC face centers (6)
      [0.5, 0.5, 0, false], [0.5, 0.5, 1, false],
      [0.5, 0, 0.5, false], [0.5, 1, 0.5, false],
      [0, 0.5, 0.5, false], [1, 0.5, 0.5, false],
      // Interior tetrahedral sp3 sites (4)
      [0.25, 0.25, 0.25, true],
      [0.75, 0.75, 0.25, true],
      [0.75, 0.25, 0.75, true],
      [0.25, 0.75, 0.75, true],
    ]
    const worldPts = fracPts.map(([fx, fy, fz]) =>
      rotateZ(v3((fx - 0.5) * a, (fy - 0.5) * a, (fz - 0.5) * a), rot),
    )

    // Cube wireframe rotated with lattice
    if (showMeta) {
      const h = a / 2
      const corners = [
        v3(-h, -h, -h), v3(h, -h, -h), v3(h, h, -h), v3(-h, h, -h),
        v3(-h, -h, h), v3(h, -h, h), v3(h, h, h), v3(-h, h, h),
      ].map((c) => rotateZ(c, rot))
      const edgeIdx: [number, number][] = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7],
      ]
      for (const [i, j] of edgeIdx) {
        scene.lines.push({ a: corners[i], b: corners[j], color: '#94a3b8', width: 1.2, dashed: true })
      }
    }

    // Highlighted tetrahedron around interior atom index 14 (0.25, 0.25, 0.25)
    const tetCenterIdx = 14
    const tetNeighbors: number[] = []
    const bondTarget = (Math.sqrt(3) / 4) * a
    for (let i = 0; i < worldPts.length; i++) {
      for (let j = i + 1; j < worldPts.length; j++) {
        const d = v3Dist(worldPts[i], worldPts[j])
        if (Math.abs(d - bondTarget) < a * 0.06) {
          const isHighlight = i === tetCenterIdx || j === tetCenterIdx
          if (isHighlight) tetNeighbors.push(i === tetCenterIdx ? j : i)
          scene.lines.push({
            a: worldPts[i],
            b: worldPts[j],
            color: isHighlight && showMeta ? '#ea580c' : '#334155',
            width: isHighlight && showMeta ? 3.2 : 2.1,
          })
        }
      }
    }

    // Translucent tetrahedral coordination faces
    if (showMeta && tetNeighbors.length === 4) {
      const [n0, n1, n2, n3] = tetNeighbors.map((idx) => worldPts[idx])
      scene.faces.push({ points: [n0, n1, n2], fill: '#fb923c', stroke: '#ea580c', opacity: 0.14, lineWidth: 0.9 })
      scene.faces.push({ points: [n0, n1, n3], fill: '#fb923c', stroke: '#ea580c', opacity: 0.14, lineWidth: 0.9 })
      scene.faces.push({ points: [n0, n2, n3], fill: '#fb923c', stroke: '#ea580c', opacity: 0.14, lineWidth: 0.9 })
      scene.faces.push({ points: [n1, n2, n3], fill: '#fb923c', stroke: '#ea580c', opacity: 0.14, lineWidth: 0.9 })
      scene.labels.push({
        pos: v3Add(worldPts[tetCenterIdx], v3(0, 0, 0.55)),
        text: 'sp³ • 109,5°',
        color: '#c2410c',
        bold: true,
      })
    }

    // Render atoms
    for (let i = 0; i < worldPts.length; i++) {
      const isInterior = fracPts[i][3]
      const isHi = i === tetCenterIdx && showMeta
      scene.spheres.push({
        pos: worldPts[i],
        radius: isHi ? 0.28 : isInterior ? 0.24 : 0.2,
        color: isHi ? '#ea580c' : isInterior ? '#0d9488' : '#334155',
        highlight: isHi ? '#fed7aa' : isInterior ? '#99f6e4' : '#cbd5e1',
      })
      scene.snapPoints.push({ pos: worldPts[i] })
    }

    scene.metrics.push(`Kim cương (C): mạng lập phương kim cương, lai hóa sp³`)
    scene.metrics.push(`Số nguyên tử C / ô mạng: 8×1/8 + 6×1/2 + 4 = 8 nguyên tử`)
    scene.metrics.push(`Góc liên kết tứ diện: arccos(−1/3) ≈ 109,47° | d(C–C) = 1,54 Å`)
    scene.metrics.push(`4 liên kết cộng hóa trị σ rất bền → độ cứng Mohs = 10`)
    return scene
  }

  if (variant === 'graphite') {
    const dCC = 0.85
    const gap = 2.0 * spread // ratio 3.35 / 1.42 ≈ 2.36 at spread=1.18
    const a1 = { x: Math.sqrt(3) * dCC, y: 0 }
    const a2 = { x: (Math.sqrt(3) / 2) * dCC, y: 1.5 * dCC }

    const buildSheet = (z: number, shiftX: number, shiftY: number): Vec3[] => {
      const raw: Vec3[] = []
      const unique: Vec3[] = []
      for (let i = -2; i <= 2; i++) {
        for (let j = -1; j <= 1; j++) {
          const cx = i * a1.x + j * a2.x + shiftX
          const cy = i * a1.y + j * a2.y + shiftY
          if (Math.hypot(cx, cy) > 2.75) continue
          raw.push(v3(cx, cy, z))
          raw.push(v3(cx, cy + dCC, z))
        }
      }
      for (const p of raw) {
        if (!unique.some((q) => v3Dist(p, q) < 0.08)) unique.push(rotateZ(p, rot))
      }
      return unique
    }

    const bot = buildSheet(-gap / 2, 0, -0.5 * dCC)
    // AB (Bernal) stacking shift by one C–C bond along +y
    const top = buildSheet(gap / 2, 0, 0.5 * dCC)

    // Bonds inside each graphene sheet
    const addSheetBonds = (atoms: Vec3[], color: string) => {
      for (let i = 0; i < atoms.length; i++) {
        for (let j = i + 1; j < atoms.length; j++) {
          const d = v3Dist(atoms[i], atoms[j])
          if (d > dCC * 0.75 && d < dCC * 1.2) {
            scene.lines.push({ a: atoms[i], b: atoms[j], color, width: 2.3 })
          }
        }
      }
    }
    addSheetBonds(bot, '#0f172a')
    addSheetBonds(top, '#1e3a8a')

    // Subtle translucent ring polygons to emphasize conjugated planar π-cloud
    for (const zLayer of [-gap / 2, gap / 2]) {
      const hexPts: Vec3[] = []
      const sy = zLayer > 0 ? 0.5 * dCC : -0.5 * dCC
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + Math.PI / 6
        hexPts.push(rotateZ(v3(dCC * Math.cos(ang), dCC * Math.sin(ang) + sy + dCC * 0.5, zLayer), rot))
      }
      scene.faces.push({
        points: hexPts,
        fill: zLayer > 0 ? '#60a5fa' : '#94a3b8',
        opacity: 0.22,
        lineWidth: 0,
      })
    }

    // Weak dashed van der Waals interlayer lines between vertically aligned A-atoms
    let vdwCount = 0
    for (const pB of bot) {
      for (const pT of top) {
        if (Math.hypot(pB.x - pT.x, pB.y - pT.y) < 0.14 && vdwCount < 14) {
          scene.lines.push({ a: pB, b: pT, color: '#94a3b8', width: 1.5, dashed: true })
          vdwCount++
        }
      }
    }

    // Atoms
    for (const p of bot) {
      scene.spheres.push({ pos: p, radius: 0.18, color: '#334155', highlight: '#cbd5e1' })
      scene.snapPoints.push({ pos: p })
    }
    for (const p of top) {
      scene.spheres.push({ pos: p, radius: 0.18, color: '#1d4ed8', highlight: '#bfdbfe' })
      scene.snapPoints.push({ pos: p })
    }

    if (showMeta) {
      scene.labels.push({ pos: v3(0, 0, gap / 2 + 0.65), text: 'Lớp sp² trên (góc 120°)', color: '#1d4ed8', bold: true })
      scene.labels.push({ pos: v3(0, 0, -gap / 2 - 0.65), text: 'Lớp sp² dưới (xếp AB)', color: '#334155', bold: true })
      scene.labels.push({ pos: v3(2.2, 0, 0), text: `Van der Waals (~3,35 Å)`, color: '#475569', bold: true })
    }

    scene.metrics.push(`Than chì (C): 2 lớp graphene phẳng lai hóa sp² (xếp lệch AB)`)
    scene.metrics.push(`Trong lớp: d(C–C) = 1,42 Å | Góc 120° | Liên kết σ + π tự do`)
    scene.metrics.push(`Giữa 2 lớp: lực van der Waals yếu, khoảng cách 3,35 Å`)
    scene.metrics.push(`Electron π linh động → dẫn điện tốt & các lớp dễ trượt`)
    return scene
  }

  // Variant: armchair (n, n) carbon nanotube rolled seamlessly along Ox
  const n = 6
  const dCC = 0.64 * (0.8 + 0.25 * spread)
  const Lc = 3 * n * dCC
  const Rtube = Lc / (2 * Math.PI)
  const T = Math.sqrt(3) * dCC
  const rings = 4
  const atoms: Vec3[] = []

  for (let r = 0; r < rings; r++) {
    const xBase = (r - (rings - 1) / 2) * T
    for (let i = 0; i < n; i++) {
      const sOffsets: [number, number][] = [
        [3 * i, 0],
        [3 * i + 1, 0],
        [3 * i + 1.5, T * 0.5],
        [3 * i + 2.5, T * 0.5],
      ]
      for (const [sUnit, dx] of sOffsets) {
        const theta = ((sUnit * dCC) / Lc) * Math.PI * 2 + rot
        const x = xBase + dx - T * 0.25
        atoms.push(fVec(v3(x, Rtube * Math.cos(theta), Rtube * Math.sin(theta))))
      }
    }
  }

  // Exact rolled sp2 bonds (chord distance for dCC arc on radius Rtube)
  const maxBond = dCC * 1.2
  for (let i = 0; i < atoms.length; i++) {
    for (let j = i + 1; j < atoms.length; j++) {
      const d = v3Dist(atoms[i], atoms[j])
      if (d > dCC * 0.65 && d < maxBond) {
        const avgZ = (atoms[i].z + atoms[j].z) * 0.5
        scene.lines.push({
          a: atoms[i],
          b: atoms[j],
          color: avgZ >= 0 ? '#0f766e' : '#334155',
          width: avgZ >= 0 ? 2.2 : 1.5,
        })
      }
    }
  }

  for (const p of atoms) {
    scene.spheres.push({
      pos: p,
      radius: 0.125,
      color: p.z >= 0 ? '#0d9488' : '#475569',
      highlight: p.z >= 0 ? '#99f6e4' : '#cbd5e1',
    })
    if (Math.abs(p.x) < 0.8) scene.snapPoints.push({ pos: p })
  }

  if (showMeta) {
    // Tube axis guide
    scene.lines.push({ a: v3(-2.6, 0, 0), b: v3(2.6, 0, 0), color: '#94a3b8', width: 1.2, dashed: true })
    scene.labels.push({ pos: v3(0, 0, Rtube + 0.58), text: `Ống nano carbon (${n},${n}) — sp² cuộn trụ`, color: '#0f766e', bold: true })
  }

  const diamNm = (n * 3 * 0.142) / Math.PI
  scene.metrics.push(`Ống nano carbon (CNT) armchair (${n}, ${n}): ${atoms.length} nguyên tử C`)
  scene.metrics.push(`Lai hóa sp² cuộn thành hình trụ rỗng không đường nối`)
  scene.metrics.push(`Đường kính lý thuyết: d = 3n·a/π ≈ ${fmt(diamNm, 2)} nm`)
  scene.metrics.push(`Độ bền kéo vượt trội & dẫn điện/nhiệt theo trục ống`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'carbon-allotropes-3d',
    subject: 'chemistry',
    label: L(
      'Thù hình Carbon (sp³ / sp²)',
      'Carbon Allotropes 3D',
      '碳的同素异形体',
      '炭素の同素体 3D',
      '탄소 동소체 3D',
    ),
    summary: L(
      'So sánh cấu trúc không gian chuẩn của Kim cương (tứ diện sp³ 109,5°), Than chì (2 lớp lục giác sp² xếp AB) và Ống nano carbon cuộn trụ.',
      'Accurate 3D lattices of Diamond (tetrahedral sp³ 109.5°), Graphite (AB-stacked sp² graphene sheets), and an armchair carbon nanotube.',
      '对比金刚石（sp³四面体）、石墨（sp²六方层状）与碳纳米管的3D结构。',
      'ダイヤモンド（sp³正四面体）、黒鉛（sp²層状）、カーボンナノチューブの3D構造比較。',
      '다이아몬드(sp³ 정사면체), 흑연(sp² 층상), 탄소나노튜브 3D 구조 비교.',
    ),
    defaultVariant: 'diamond',
    variants: [
      { id: 'diamond', label: L('Kim cương (sp³ • 109,5°)', 'Diamond (sp³)', '金刚石 (sp³)', 'ダイヤモンド (sp³)', '다이아몬드 (sp³)') },
      { id: 'graphite', label: L('Than chì (2 lớp sp²)', 'Graphite (sp² layers)', '石墨 (sp²层)', '黒鉛 (sp²層)', '흑연 (sp² 층)') },
      { id: 'nanotube', label: L('Ống nano carbon (CNT)', 'Carbon Nanotube', '碳纳米管', 'ナノチューブ', '탄소나노튜브') },
    ],
    defaultParams: [1.0, 0.35, 1],
    sliders: [
      { label: L('Hệ số giãn / tách lớp', 'Spacing scale', '间距比例', '間隔スケール', '간격 배율'), min: 0.6, max: 1.6, step: 0.05 },
      { label: L('Tốc độ xoay', 'Rotation speed', '旋转速度', '回転速度', '회전 속도'), min: 0, max: 1.5, step: 0.05 },
      { label: L('Chú thích ô mạng', 'Show guides', '显示参考线', 'ガイド表示', '가이드 표시'), min: 0, max: 1, step: 1 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g8', 'g10', 'g12'],
  },
  (obj, liveTime) => buildCarbonAllotropes3D(obj, liveTime),
)

// ============================================================================
// 5. pn-junction-3d (Lớp chuyển tiếp p–n & phân cực thuận/nghịch)
// ============================================================================

function buildPnJunction3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const rawU = param(obj, 0, 0.0, -3.0, 2.0)
  const tempSpeed = param(obj, 1, 1.0, 0.2, 2.0)
  const showIons = param(obj, 2, 1, 0, 1) >= 0.5
  const t = safeTime(liveTime)

  const U =
    obj.variant === 'forward'
      ? Math.max(1.25, rawU)
      : obj.variant === 'reverse'
        ? Math.min(-2.0, rawU)
        : rawU

  const U0 = 0.7 // Silicon built-in potential (V)
  const halfLen = 3.8
  const halfY = 1.25
  const halfZ = 0.95

  // Physical depletion width: W(U) = W0 * sqrt(max(0.08, (U0 - U) / U0))
  const w0Half = 0.88
  const wHalf = clamp(w0Half * Math.sqrt(Math.max(0.06, (U0 - U) / U0)), 0.22, 2.15)
  const isConducting = U >= U0 - 0.02

  // Semiconductor regions: left = p-type, center = depletion zone, right = n-type
  pushBox(scene.faces, scene.lines, v3(-halfLen, -halfY, -halfZ), v3(-wHalf, halfY, halfZ), '#fda4af', '#be123c', 0.16, 1.4)
  pushBox(scene.faces, scene.lines, v3(wHalf, -halfY, -halfZ), v3(halfLen, halfY, halfZ), '#93c5fd', '#1d4ed8', 0.16, 1.4)
  pushBox(scene.faces, scene.lines, v3(-wHalf, -halfY, -halfZ), v3(wHalf, halfY, halfZ), '#fef08a', '#ca8a04', 0.22, 1.6, true)

  // Metallic contacts at ends
  pushBox(scene.faces, scene.lines, v3(-halfLen - 0.28, -halfY * 0.92, -halfZ * 0.92), v3(-halfLen, halfY * 0.92, halfZ * 0.92), '#64748b', '#0f172a', 0.75, 1.2)
  pushBox(scene.faces, scene.lines, v3(halfLen, -halfY * 0.92, -halfZ * 0.92), v3(halfLen + 0.28, halfY * 0.92, halfZ * 0.92), '#64748b', '#0f172a', 0.75, 1.2)

  // External leads & bias terminal symbols
  scene.lines.push({ a: v3(-halfLen - 0.28, 0, 0), b: v3(-halfLen - 1.1, 0, 0), color: U > 0 ? '#dc2626' : '#2563eb', width: 2.6 })
  scene.lines.push({ a: v3(halfLen + 0.28, 0, 0), b: v3(halfLen + 1.1, 0, 0), color: U > 0 ? '#2563eb' : '#dc2626', width: 2.6 })
  if (Math.abs(U) > 0.08) {
    scene.labels.push({
      pos: v3(-halfLen - 1.1, 0, 0.52),
      text: U > 0 ? `+ (${fmt(U, 1)} V)` : `− (${fmt(U, 1)} V)`,
      color: U > 0 ? '#dc2626' : '#1d4ed8',
      bold: true,
    })
    scene.labels.push({
      pos: v3(halfLen + 1.1, 0, 0.52),
      text: U > 0 ? '−' : '+',
      color: U > 0 ? '#1d4ed8' : '#dc2626',
      bold: true,
    })
  }

  // Fixed acceptor (B⁻) and donor (P⁺) ion lattice
  if (showIons) {
    const ionRowsY = [-0.62, 0.62]
    const ionColsZ = [-0.4, 0.4]
    const xsNeg = [-2.95, -1.75, -0.55]
    const xsPos = [0.55, 1.75, 2.95]

    for (const x of xsNeg) {
      const inDepl = x > -wHalf
      for (const y of ionRowsY) {
        for (const z of ionColsZ) {
          scene.spheres.push({
            pos: v3(x, y, z),
            radius: inDepl ? 0.17 : 0.11,
            color: inDepl ? '#7c3aed' : '#94a3b8',
            highlight: inDepl ? '#ddd6fe' : '#e2e8f0',
          })
        }
      }
      if (inDepl) {
        scene.labels.push({ pos: v3(x, 0, halfZ + 0.18), text: 'B⁻', color: '#6d28d9', bold: true })
      }
    }

    for (const x of xsPos) {
      const inDepl = x < wHalf
      for (const y of ionRowsY) {
        for (const z of ionColsZ) {
          scene.spheres.push({
            pos: v3(x, y, z),
            radius: inDepl ? 0.17 : 0.11,
            color: inDepl ? '#d97706' : '#94a3b8',
            highlight: inDepl ? '#fde68a' : '#e2e8f0',
          })
        }
      }
      if (inDepl) {
        scene.labels.push({ pos: v3(x, 0, halfZ + 0.18), text: 'P⁺', color: '#b45309', bold: true })
      }
    }
  }

  // Built-in electric field arrow E_tx: STRICTLY from n (P⁺, +x) to p (B⁻, -x)!
  const eArrowHalf = clamp(wHalf * 0.85, 0.45, 1.8)
  scene.arrows.push({
    from: v3(eArrowHalf, 0, halfZ + 0.48),
    to: v3(-eArrowHalf, 0, halfZ + 0.48),
    color: '#0f172a',
    width: 3.0,
  })
  scene.labels.push({
    pos: v3(0, 0, halfZ + 0.86),
    text: 'E_tx (n → p: P⁺ → B⁻)',
    color: '#0f172a',
    bold: true,
  })

  // External electric field arrow E_ng & conventional current arrow I
  if (U > 0.15) {
    scene.arrows.push({ from: v3(-1.3, 0, -halfZ - 0.48), to: v3(1.3, 0, -halfZ - 0.48), color: '#dc2626', width: 2.5 })
    scene.labels.push({
      pos: v3(0, 0, -halfZ - 0.85),
      text: isConducting ? 'I thuận (p → n) • E_ng ngược E_tx' : 'E_ng ngược E_tx (U < 0,7 V)',
      color: '#dc2626',
      bold: true,
    })
  } else if (U < -0.15) {
    scene.arrows.push({ from: v3(1.3, 0, -halfZ - 0.48), to: v3(-1.3, 0, -halfZ - 0.48), color: '#2563eb', width: 2.5 })
    scene.labels.push({
      pos: v3(0, 0, -halfZ - 0.85),
      text: 'E_ng cùng chiều E_tx → vùng nghèo mở rộng',
      color: '#1d4ed8',
      bold: true,
    })
  }

  // Mobile majority carriers: red holes h⁺ (p-side) & blue electrons e⁻ (n-side)
  const nCarriers = 10
  for (let i = 0; i < nCarriers; i++) {
    const seed = i * 1.6180339
    const py = Math.sin(seed * 4.1 + t * tempSpeed * 0.7) * 0.82
    const pz = Math.cos(seed * 2.7 + t * tempSpeed * 0.6) * 0.62

    let xHole: number
    let xElec: number
    if (isConducting) {
      // Forward bias above knee voltage: majority carriers stream across the junction!
      const uFlow = posMod(i / nCarriers + t * tempSpeed * 0.36 * (0.6 + 0.5 * (U - U0)), 1)
      xHole = -halfLen + 0.25 + uFlow * (halfLen * 2 - 0.5)
      const uElec = posMod(i / nCarriers + t * tempSpeed * 0.36 * (0.6 + 0.5 * (U - U0)) + 0.33, 1)
      xElec = halfLen - 0.25 - uElec * (halfLen * 2 - 0.5)
    } else {
      // Thermal oscillation confined outside depletion barrier
      const osc = Math.sin(t * tempSpeed * 2.1 + seed * 3.0) * 0.22
      const leftSpan = Math.max(0.4, halfLen - wHalf - 0.35)
      const frac = ((i + 0.5) / nCarriers)
      xHole = clamp(-halfLen + 0.28 + frac * leftSpan + osc, -halfLen + 0.18, -wHalf - 0.16)
      xElec = clamp(halfLen - 0.28 - frac * leftSpan - osc, wHalf + 0.16, halfLen - 0.18)
    }

    scene.spheres.push({
      pos: fVec(v3(xHole, py, pz)),
      radius: 0.125,
      color: '#dc2626',
      highlight: '#fecaca',
      ring: { normal: v3(0, 1, 0), radius: 0.155, color: '#991b1b' },
    })
    scene.spheres.push({
      pos: fVec(v3(xElec, -py * 0.85, -pz * 0.85)),
      radius: 0.115,
      color: '#2563eb',
      highlight: '#bfdbfe',
    })
  }

  scene.labels.push({ pos: v3(-2.55, -halfY - 0.28, 0), text: 'Miền p (lỗ trống h⁺)', color: '#be123c', bold: true })
  scene.labels.push({ pos: v3(2.55, -halfY - 0.28, 0), text: 'Miền n (electron e⁻)', color: '#1d4ed8', bold: true })
  scene.labels.push({ pos: v3(0, halfY + 0.35, -halfZ - 0.1), text: 'Vùng nghèo', color: '#a16207', bold: true })

  scene.snapPoints.push({ pos: v3(-wHalf, 0, 0), label: 'Biên p' })
  scene.snapPoints.push({ pos: v3(wHalf, 0, 0), label: 'Biên n' })

  const stateText = isConducting
    ? 'Phân cực thuận — DẪN MẠNH (U ≥ 0,7 V)'
    : U > 0.08
      ? 'Phân cực thuận yếu (U < 0,7 V — chưa vượt rào)'
      : U < -0.08
        ? 'Phân cực nghịch — CHẶN DÒNG (I_ng ≈ 0)'
        : 'Cân bằng nhiệt (U = 0 V)'
  scene.metrics.push(`Điện áp U = ${U >= 0 ? '+' : ''}${fmt(U, 1)} V | ${stateText}`)
  scene.metrics.push(`Bề rộng vùng nghèo: W/W₀ = ${fmt(wHalf / w0Half, 2)} (tỉ lệ √(U₀ − U))`)
  scene.metrics.push(`Điện trường tiếp xúc E_tx hướng từ n → p (ion P⁺ sang ion B⁻)`)
  scene.metrics.push(`Hạt đỏ (vòng): lỗ trống h⁺ | Hạt xanh: electron tự do e⁻`)
  return scene
}

registerSpace3DExperiment(
  {
    id: 'pn-junction-3d',
    subject: 'physics',
    label: L(
      'Lớp chuyển tiếp p–n (Điốt)',
      'p–n Junction & Bias 3D',
      'PN结与偏置 3D',
      'pn接合ダイオード 3D',
      'p–n 접합 다이오드 3D',
    ),
    summary: L(
      'Thanh bán dẫn p–n với ion cố định B⁻, P⁺, điện trường tiếp xúc E_tx (n→p) và vùng nghèo mở rộng khi phân cực nghịch / thu hẹp và dẫn dòng khi U > 0,7 V.',
      '3D p–n semiconductor bar showing fixed B⁻/P⁺ ions, built-in field E_tx (n→p), and dynamic depletion width under reverse and forward bias.',
      '三维PN结半导体，显示固定离子、内建电场E_tx（n→p）及正反偏耗尽层变化。',
      'p-n接合半導体の固定イオン、内部電界E_tx（n→p）、逆/順バイアス時の空乏層とキャリア移動。',
      '고정 이온 B⁻/P⁺, 내부 전기장 E_tx(n→p), 역/순방향 바이어스에 따른 공핍층 변화.',
    ),
    defaultVariant: 'bias',
    variants: [
      { id: 'bias', label: L('Điều chỉnh U tùy ý', 'Adjustable Bias U', '可调偏压 U', 'バイアス U 可変', '바이어스 U 조절') },
      { id: 'forward', label: L('Phân cực thuận (U > 0,7 V)', 'Forward Conduction', '正向导通', '順方向導通', '순방향 도통') },
      { id: 'reverse', label: L('Phân cực nghịch (U < 0 V)', 'Reverse Blocking', '反向截止', '逆方向遮断', '역방향 차단') },
    ],
    defaultParams: [0.0, 1.0, 1],
    sliders: [
      { label: L('Điện áp phân cực U', 'Bias voltage U', '偏置电压 U', 'バイアス電圧 U', '바이어스 전압 U'), min: -3.0, max: 2.0, step: 0.1, unit: 'V' },
      { label: L('Tốc độ chuyển động hạt', 'Carrier speed', '载流子速度', 'キャリア速度', '캐리어 속도'), min: 0.2, max: 2.0, step: 0.1 },
      { label: L('Hiện ion cố định B⁻/P⁺', 'Show fixed ions', '显示固定离子', '固定イオン表示', '고정 이온 표시'), min: 0, max: 1, step: 1 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g11', 'g12'],
  },
  (obj, liveTime) => buildPnJunction3D(obj, liveTime),
)

// ============================================================================
// 6. heart-double-circulation-3d (Vòng tuần hoàn kép ở người)
// ============================================================================

const DEOXY_COLOR = '#6b215e' // Dark red-purple (máu giàu CO₂)
const OXY_BASE_COLOR = '#ef4444' // Bright oxygenated red (máu giàu O₂)

function catmullRomPoint(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  // Centripetal Catmull-Rom (α = 0.5) avoids cusps/overshoot on tight vessel bends
  const tj = (ti: number, a: Vec3, b: Vec3) => ti + Math.pow(Math.max(1e-5, v3Dist(a, b)), 0.5)
  const t0 = 0
  const t1 = tj(t0, p0, p1)
  const t2 = tj(t1, p1, p2)
  const t3 = tj(t2, p2, p3)
  const u = t1 + clamp(t, 0, 1) * (t2 - t1)

  const lerpT = (a: Vec3, b: Vec3, ta: number, tb: number) => {
    const d = tb - ta
    if (Math.abs(d) < 1e-6) return a
    return v3Add(v3Scale(a, (tb - u) / d), v3Scale(b, (u - ta) / d))
  }
  const a1 = lerpT(p0, p1, t0, t1)
  const a2 = lerpT(p1, p2, t1, t2)
  const a3 = lerpT(p2, p3, t2, t3)
  const b1 = lerpT(a1, a2, t0, t2)
  const b2 = lerpT(a2, a3, t1, t3)
  return fVec(lerpT(b1, b2, t1, t2))
}

function catmullRomSpline3D(ctrl: Vec3[], samplesPerSeg: number): Vec3[] {
  if (ctrl.length <= 2) return ctrl.map(fVec)
  const n = ctrl.length
  const steps = Math.max(2, Math.round(samplesPerSeg))
  const padStart = v3Sub(v3Scale(ctrl[0], 2), ctrl[1])
  const padEnd = v3Sub(v3Scale(ctrl[n - 1], 2), ctrl[n - 2])
  const ext = [padStart, ...ctrl, padEnd]
  const out: Vec3[] = [fVec(ctrl[0])]
  for (let i = 0; i < n - 1; i++) {
    for (let s = 1; s <= steps; s++) {
      out.push(catmullRomPoint(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], s / steps))
    }
  }
  return out
}

function drawSmoothSweptTube(
  scene: Experiment3DScene,
  ctrlPts: Vec3[],
  samplesPerSeg: number,
  radialSegs: number,
  radiusAtU: (u: number) => number,
  colorAtU: (u: number) => string,
  opacityAtU: (u: number) => number,
): Vec3[] {
  const spine = catmullRomSpline3D(ctrlPts, samplesPerSeg)
  const m = spine.length
  if (m < 2) return spine

  // Compute smooth unit tangents at each spine ring
  const tangents: Vec3[] = []
  for (let i = 0; i < m; i++) {
    const prev = spine[Math.max(0, i - 1)]
    const next = spine[Math.min(m - 1, i + 1)]
    const d = v3Sub(next, prev)
    tangents.push(v3Len(d) > 1e-6 ? v3Norm(d) : v3(0, 0, 1))
  }

  // Parallel-transport (Bishop Rotation-Minimizing Frame) so rings NEVER twist or crack
  const t0 = tangents[0]
  const ref = Math.abs(t0.x) < 0.85 ? v3(1, 0, 0) : v3(0, 1, 0)
  let N = v3Norm(v3Cross(t0, ref))
  const rings: Vec3[][] = []
  const rCount = Math.max(6, Math.round(radialSegs))

  for (let i = 0; i < m; i++) {
    const T = tangents[i]
    if (i > 0) {
      const proj = v3Sub(N, v3Scale(T, v3Dot(N, T)))
      if (v3Len(proj) > 1e-5) {
        N = v3Norm(proj)
      } else {
        const alt = Math.abs(T.x) < 0.85 ? v3(1, 0, 0) : v3(0, 1, 0)
        N = v3Norm(v3Cross(T, alt))
      }
    }
    const B = v3Norm(v3Cross(T, N))
    const u = i / Math.max(1, m - 1)
    const r = Math.max(0.02, radiusAtU(u))
    const ring: Vec3[] = []
    for (let k = 0; k < rCount; k++) {
      const ang = (k / rCount) * Math.PI * 2
      const offset = v3Add(v3Scale(N, Math.cos(ang) * r), v3Scale(B, Math.sin(ang) * r))
      ring.push(fVec(v3Add(spine[i], offset)))
    }
    rings.push(ring)
  }

  // Connect adjacent rings using shared vertices and stroke-free smooth quads
  for (let i = 0; i < m - 1; i++) {
    const u = (i + 0.5) / Math.max(1, m - 1)
    const fill = colorAtU(u)
    const op = clamp(opacityAtU(u), 0, 1)
    const r0 = rings[i]
    const r1 = rings[i + 1]
    for (let k = 0; k < rCount; k++) {
      const k2 = (k + 1) % rCount
      pushQuad(scene.faces, r0[k], r0[k2], r1[k2], r1[k], fill, undefined, op, 0)
    }
  }
  return spine
}

function drawEllipsoidShell3D(
  scene: Experiment3DScene,
  center: Vec3,
  rx: number,
  ry: number,
  rz: number,
  latSegs: number,
  lonSegs: number,
  fill: string,
  opacity: number,
): void {
  const ptAt = (lat: number, lon: number): Vec3 =>
    fVec(
      v3(
        center.x + rx * Math.cos(lat) * Math.cos(lon),
        center.y + ry * Math.cos(lat) * Math.sin(lon),
        center.z + rz * Math.sin(lat),
      ),
    )
  for (let i = 0; i < latSegs; i++) {
    const a0 = -Math.PI / 2 + (Math.PI * i) / latSegs
    const a1 = -Math.PI / 2 + (Math.PI * (i + 1)) / latSegs
    for (let j = 0; j < lonSegs; j++) {
      const b0 = (Math.PI * 2 * j) / lonSegs
      const b1 = (Math.PI * 2 * (j + 1)) / lonSegs
      pushQuad(
        scene.faces,
        ptAt(a0, b0),
        ptAt(a0, b1),
        ptAt(a1, b1),
        ptAt(a1, b0),
        fill,
        undefined,
        opacity,
        0,
      )
    }
  }
}

/** Draw an animated one-way heart valve ring with two leaflets opening along flowDir. */
function drawHeartValve3D(
  scene: Experiment3DScene,
  center: Vec3,
  flowDirRaw: Vec3,
  radius: number,
  openAmount: number,
  ringColor: string,
  leafColor: string,
): void {
  const flowDir = v3Norm(flowDirRaw)
  const open = clamp(openAmount, 0, 1)
  pushPoly(scene.lines, circlePoints(center, flowDir, radius, 16), ringColor, 2.0, false, true)
  const ref = Math.abs(flowDir.x) < 0.85 ? v3(1, 0, 0) : v3(0, 1, 0)
  const u = v3Norm(v3Cross(flowDir, ref))
  const v = v3Norm(v3Cross(flowDir, u))
  // Hinges at ±u on ring edge; swing inward toward flat plane when closed, down flowDir when open
  const swingAngle = open * 1.12
  const leafLen = radius * 0.94
  for (const sgn of [-1, 1]) {
    const hinge = v3Add(center, v3Scale(u, sgn * radius * 0.96))
    const inward = v3Scale(u, -sgn)
    const dir = v3Norm(v3Add(v3Scale(inward, Math.cos(swingAngle)), v3Scale(flowDir, Math.sin(swingAngle))))
    const tip = v3Add(hinge, v3Scale(dir, leafLen))
    const hA = v3Add(hinge, v3Scale(v, radius * 0.56))
    const hB = v3Add(hinge, v3Scale(v, -radius * 0.56))
    const tA = v3Add(tip, v3Scale(v, radius * 0.32))
    const tB = v3Add(tip, v3Scale(v, -radius * 0.32))
    pushQuad(scene.faces, hA, hB, tB, tA, leafColor, ringColor, 0.88, 0.7)
  }
}

function buildHeartDoubleCirculation3D(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene {
  const scene = emptyExperiment3DScene()
  const focusExchange = obj.variant === 'oxygen-exchange'
  const heartRate = param(obj, 0, 75, 45, 130)
  const spo2 = param(obj, 1, 98, 60, 100)
  const flowSpeed = param(obj, 2, 1.0, 0.2, 2.0)
  const t = safeTime(liveTime)

  const oxyColor = lerpHex('#b91c4a', OXY_BASE_COLOR, clamp((spo2 - 60) / 40, 0, 1))
  // Exact 3-phase cardiac cycle matching Vietnamese GDPT 2018 Biology 11 (0.8 s at 75 bpm):
  // [0.000, 0.125) Atrial systole (0.1 s) | [0.125, 0.500) Ventricular systole (0.3 s) | [0.500, 1.000) Diastole (0.4 s)
  const beatHz = heartRate / 60
  const beatPhase = posMod(t * beatHz, 1)
  const isAtrialSystole = beatPhase < 0.125
  const isVentSystole = beatPhase >= 0.125 && beatPhase < 0.5

  const aContract = isAtrialSystole ? Math.sin((beatPhase / 0.125) * Math.PI) : 0
  const vContract = isVentSystole ? Math.sin(((beatPhase - 0.125) / 0.375) * Math.PI) : 0
  const aPulse = 1.0 - 0.08 * aContract + 0.03 * vContract
  const vPulse = 1.0 - 0.11 * vContract + 0.04 * aContract

  // Dynamic valve openness (0 = shut tight, 1 = wide open)
  const avOpen = isAtrialSystole ? 0.95 : isVentSystole ? 0.0 : 0.48
  const slOpen = isVentSystole ? 0.95 : 0.0

  // Pulsatile arterial flow surge during ventricular systole
  const flowWave = 0.24 * (1 + 0.32 * vContract) * flowSpeed * (heartRate / 75)

  // Anatomical front view (+x toward viewer, y < 0 = viewer's LEFT = patient's RIGHT heart)
  const ra = v3(0.08, -0.66, 0.56)   // Tâm nhĩ phải (máu tĩnh mạch)
  const rv = v3(0.14, -0.52, -0.46)  // Tâm thất phải (thành mỏng hơn)
  const la = v3(0.04, 0.66, 0.56)    // Tâm nhĩ trái (máu động mạch)
  const lv = v3(0.10, 0.58, -0.54)   // Tâm thất trái (thành cơ dày ~3×, tạo mỏm tim)

  // === 1. SOFT 3D LUNG SHELLS (no flat red-ringed polygons!) ===
  drawEllipsoidShell3D(scene, v3(-0.08, -2.02, 2.75), 0.72, 1.02, 0.98, 6, 10, '#fda4af', 0.14)
  drawEllipsoidShell3D(scene, v3(-0.08, 2.02, 2.75), 0.72, 1.02, 0.98, 6, 10, '#fda4af', 0.14)

  // === 2. HEART ANATOMY: CUTAWAY MYOCARDIUM WALL, CLOSED SEPTUM & THICK LV WALL ===
  // Posterior myocardium backing (warm muted rose cutaway so chambers & valves stay crisp)
  drawEllipsoidShell3D(scene, v3(-0.34, 0.06, -0.02), 0.46, 1.24, 1.38, 6, 10, '#f472b6', 0.12)

  // Thick Left Ventricle outer muscular wall (~3× thicker than RV wall — apex tilts left +y)
  drawSmoothSweptTube(
    scene,
    [v3(-0.02, 1.12, 0.25), v3(0.0, 1.22, -0.42), v3(0.02, 0.96, -1.08), v3(0.04, 0.36, -1.36), v3(0.04, -0.02, -1.24)],
    4,
    8,
    (u) => 0.16 + 0.08 * Math.sin(u * Math.PI),
    () => '#9f1239',
    () => 0.62,
  )
  // Thinner Right Ventricle outer muscular wall
  drawSmoothSweptTube(
    scene,
    [v3(0.02, -1.08, 0.22), v3(0.06, -1.14, -0.42), v3(0.06, -0.82, -1.02), v3(0.04, -0.02, -1.24)],
    4,
    8,
    () => 0.075,
    () => '#be185d',
    () => 0.56,
  )
  // Thin Atrium upper arches (right & left thin walls)
  drawSmoothSweptTube(
    scene,
    [v3(-0.02, -1.08, 0.22), v3(0.02, -1.12, 0.78), v3(0.02, -0.62, 1.14), v3(0.02, -0.02, 1.08)],
    4,
    6,
    () => 0.055,
    () => '#831843',
    () => 0.48,
  )
  drawSmoothSweptTube(
    scene,
    [v3(-0.02, 1.12, 0.25), v3(-0.02, 1.12, 0.78), v3(-0.02, 0.62, 1.14), v3(0.02, 0.02, 1.08)],
    4,
    6,
    () => 0.055,
    () => '#be123c',
    () => 0.48,
  )
  // Closed interatrial + interventricular muscular septum (prevents venous/arterial mixing!)
  drawSmoothSweptTube(
    scene,
    [v3(0.02, 0.0, 1.08), v3(0.04, 0.02, 0.35), v3(0.06, 0.03, -0.42), v3(0.04, -0.02, -1.24)],
    4,
    8,
    (u) => 0.065 + 0.08 * clamp(u, 0, 1), // Thicker between ventricles
    () => '#881337',
    () => 0.78,
  )

  // 4 cardiac chambers (adjacent shaded cores pulsing asynchronously with cardiac cycle)
  scene.spheres.push({ pos: ra, radius: 0.42 * aPulse, color: DEOXY_COLOR, highlight: '#c084fc' })
  scene.spheres.push({ pos: rv, radius: 0.48 * vPulse, color: '#581c55', highlight: '#e879f9' })
  scene.spheres.push({ pos: la, radius: 0.42 * aPulse, color: oxyColor, highlight: '#fecaca' })
  scene.spheres.push({ pos: lv, radius: 0.50 * vPulse, color: lerpHex(oxyColor, '#991b1b', 0.16), highlight: '#fca5a5' })

  // 4 DYNAMIC ONE-WAY VALVES synced to the 3-phase cardiac cycle
  drawHeartValve3D(scene, v3Mid(ra, rv), v3Sub(rv, ra), 0.25, avOpen, '#f8fafc', '#e9d5ff') // Van 3 lá
  drawHeartValve3D(scene, v3Mid(la, lv), v3Sub(lv, la), 0.25, avOpen, '#f8fafc', '#fecaca') // Van 2 lá
  drawHeartValve3D(scene, v3(0.32, -0.26, 0.48), v3(0.10, 0.16, 1.0), 0.20, slOpen, '#fef3c7', '#e9d5ff') // Van ĐM phổi
  drawHeartValve3D(scene, v3(0.04, 0.26, 0.44), v3(-0.08, -0.18, 1.0), 0.20, slOpen, '#fef3c7', '#fecaca') // Van ĐM chủ

  // Subtle systemic organ capillary housing box at bottom
  pushBox(scene.faces, scene.lines, v3(-0.42, -1.78, -3.26), v3(0.42, 1.78, -2.44), '#e2e8f0', '#64748b', 0.14, 1.1, true)

  // === 3. SMOOTH WATERTIGHT SWEPT VESSELS (Catmull-Rom + Parallel-Transport Frame) ===
  // Color ramps
  const pulmColorAt = (u: number): string => lerpHex(DEOXY_COLOR, oxyColor, clamp((u - 0.34) / 0.28, 0, 1))
  const sysColorAt = (u: number): string => lerpHex(oxyColor, DEOXY_COLOR, clamp((u - 0.50) / 0.24, 0, 1))

  // A. SINGLE PULMONARY TRUNK (RV -> rises anteriorly -> bifurcates at Y-junction under aortic arch!)
  const pulmBifurc = v3(0.28, -0.02, 1.48)
  const pulmTrunkCtrl = [rv, v3(0.30, -0.34, 0.28), v3(0.34, -0.18, 0.96), pulmBifurc]
  const pulmTrunkSpine = drawSmoothSweptTube(
    scene,
    pulmTrunkCtrl,
    5,
    8,
    () => 0.165,
    () => DEOXY_COLOR,
    () => 0.62,
  )

  // B. RIGHT PULMONARY BRANCH -> Right Lung gas exchange -> Right Pulmonary Vein (posterior x<0) -> LA
  const pulmRightCtrl = [
    pulmBifurc,
    v3(0.22, -0.92, 1.98),
    v3(0.08, -1.85, 2.38),
    v3(-0.04, -2.52, 2.86), // capillary arc inside Right lung
    v3(-0.18, -1.96, 3.38), // gas exchange apex: CO₂ out, O₂ in
    v3(-0.34, -1.24, 2.75), // exit oxygenated -> posterior plane
    v3(-0.44, -0.35, 1.72), // passes behind trunk/aorta without front clutter
    v3(-0.32, 0.42, 0.96),
    la,
  ]
  const pulmRightSpine = drawSmoothSweptTube(
    scene,
    pulmRightCtrl,
    4,
    8,
    (u) => 0.132 - 0.032 * Math.exp(-Math.pow((u - 0.44) / 0.18, 2)),
    pulmColorAt,
    () => 0.58,
  )

  // C. LEFT PULMONARY BRANCH -> Left Lung gas exchange -> Left Pulmonary Vein (posterior x<0) -> LA
  const pulmLeftCtrl = [
    pulmBifurc,
    v3(0.22, 0.92, 1.98),
    v3(0.08, 1.88, 2.36),
    v3(-0.04, 2.52, 2.86),  // capillary arc inside Left lung
    v3(-0.18, 1.98, 3.38),  // gas exchange apex
    v3(-0.32, 1.38, 2.56),  // exit oxygenated -> posterior plane
    v3(-0.36, 1.05, 1.48),
    la,
  ]
  const pulmLeftSpine = drawSmoothSweptTube(
    scene,
    pulmLeftCtrl,
    4,
    8,
    (u) => 0.132 - 0.032 * Math.exp(-Math.pow((u - 0.46) / 0.18, 2)),
    pulmColorAt,
    () => 0.58,
  )

  // D. SYSTEMIC AORTA ARCH -> DESCENDING AORTA -> ORGAN BED -> INFERIOR VENA CAVA -> RA
  const sysCtrl = [
    lv,
    v3(0.06, 0.34, 0.24),
    v3(-0.02, 0.14, 1.18),  // ascending aorta behind pulmonary trunk
    v3(-0.06, 0.10, 2.02),  // aortic arch crest OVER pulmonary bifurcation!
    v3(-0.38, 0.88, 1.72),
    v3(-0.52, 1.48, 0.42),  // descending thoracic aorta
    v3(-0.42, 1.54, -1.35),
    v3(-0.12, 1.30, -2.62), // enters systemic capillary bed (O₂-rich)
    v3(0.0, 0.0, -2.96),    // mid organ exchange
    v3(-0.12, -1.30, -2.62),// exits bed (CO₂-rich)
    v3(-0.20, -1.52, -1.35),// inferior vena cava rising
    v3(-0.14, -1.42, -0.05),
    ra,
  ]
  const sysSpine = drawSmoothSweptTube(
    scene,
    sysCtrl,
    4,
    9,
    (u) => {
      const capDip = 0.062 * Math.exp(-Math.pow((u - 0.64) / 0.11, 2))
      return 0.168 - capDip
    },
    sysColorAt,
    () => 0.60,
  )

  // E. 3 short arterial arch branches (Brachiocephalic, Left common carotid, Left subclavian)
  for (const [bx, by, tx, ty] of [
    [-0.08, -0.18, -0.14, -0.34],
    [-0.12, 0.10, -0.16, 0.10],
    [-0.22, 0.38, -0.28, 0.54],
  ]) {
    drawSmoothSweptTube(
      scene,
      [v3(bx, by, 1.94), v3((bx + tx) * 0.5, (by + ty) * 0.5, 2.26), v3(tx, ty, 2.52)],
      3,
      6,
      (u) => 0.064 * (1 - 0.25 * u),
      () => oxyColor,
      () => 0.64,
    )
  }

  // F. Extra micro-capillary loops inside systemic organ bed (smooth swept!)
  drawSmoothSweptTube(
    scene,
    [v3(-0.08, 1.24, -2.58), v3(0.24, 0.0, -2.54), v3(-0.08, -1.24, -2.58)],
    4,
    6,
    () => 0.058,
    (u) => lerpHex(oxyColor, DEOXY_COLOR, u),
    () => 0.62,
  )
  drawSmoothSweptTube(
    scene,
    [v3(-0.16, 1.24, -2.72), v3(-0.28, 0.0, -3.18), v3(-0.16, -1.24, -2.72)],
    4,
    6,
    () => 0.058,
    (u) => lerpHex(oxyColor, DEOXY_COLOR, u),
    () => 0.62,
  )

  // G. SUPERIOR VENA CAVA (TM chủ trên — head/upper limbs -> RA)
  const svcCtrl = [v3(-0.02, -1.16, 2.15), v3(0.02, -1.14, 1.38), ra]
  const svcSpine = drawSmoothSweptTube(
    scene,
    svcCtrl,
    4,
    8,
    () => 0.135,
    () => DEOXY_COLOR,
    () => 0.60,
  )

  // === 4. FLOW ARROWS & CONTINUOUS BLOOD CORPUSCLES ===
  const addFlowArrow = (pts: Vec3[], uPos: number, col: string) => {
    const a = samplePolyline(pts, uPos)
    const b = samplePolyline(pts, Math.min(1, uPos + 0.065))
    scene.arrows.push({ from: a, to: b, color: col, width: 2.5 })
  }
  addFlowArrow(pulmTrunkSpine, 0.45, DEOXY_COLOR)
  addFlowArrow(pulmRightSpine, 0.20, DEOXY_COLOR)
  addFlowArrow(pulmRightSpine, 0.72, oxyColor)
  addFlowArrow(pulmLeftSpine, 0.20, DEOXY_COLOR)
  addFlowArrow(sysSpine, 0.20, oxyColor)
  addFlowArrow(sysSpine, 0.44, oxyColor)
  addFlowArrow(sysSpine, 0.85, DEOXY_COLOR)
  addFlowArrow(svcSpine, 0.45, DEOXY_COLOR)

  // Blood corpuscles smoothly traveling along spline spines
  const nTrunk = 3
  for (let i = 0; i < nTrunk; i++) {
    const u = posMod(i / nTrunk + t * flowWave * 1.9, 1)
    scene.spheres.push({ pos: samplePolyline(pulmTrunkSpine, u), radius: 0.095, color: DEOXY_COLOR, highlight: '#ffffff' })
  }
  const nPulm = 7
  for (let i = 0; i < nPulm; i++) {
    const u = posMod(i / nPulm + t * flowWave * 1.05, 1)
    scene.spheres.push({ pos: samplePolyline(pulmRightSpine, u), radius: 0.092, color: pulmColorAt(u), highlight: '#ffffff' })
    const u2 = posMod(i / nPulm + t * flowWave * 1.05 + 0.07, 1)
    scene.spheres.push({ pos: samplePolyline(pulmLeftSpine, u2), radius: 0.092, color: pulmColorAt(u2), highlight: '#ffffff' })
  }
  const nSys = 14
  for (let i = 0; i < nSys; i++) {
    const u = posMod(i / nSys + t * flowWave * 0.92, 1)
    scene.spheres.push({ pos: samplePolyline(sysSpine, u), radius: 0.105, color: sysColorAt(u), highlight: '#ffffff' })
  }
  for (let i = 0; i < 3; i++) {
    const u = posMod(i / 3 + t * flowWave * 1.4, 1)
    scene.spheres.push({ pos: samplePolyline(svcSpine, u), radius: 0.092, color: DEOXY_COLOR, highlight: '#ffffff' })
  }

  // === 5. CLEAR, NON-OVERLAPPING ANATOMICAL LABELS ===
  scene.labels.push({ pos: v3(0.18, -1.78, 0.72), text: 'Nhĩ phải', color: '#581c55', bold: true })
  scene.labels.push({ pos: v3(0.22, -1.68, -0.46), text: 'Thất phải', color: '#581c55', bold: true })
  scene.labels.push({ pos: v3(0.18, 1.72, 0.72), text: 'Nhĩ trái', color: '#b91c1c', bold: true })
  scene.labels.push({ pos: v3(0.22, 1.88, -0.58), text: 'Thất trái (thành dày)', color: '#b91c1c', bold: true })
  scene.labels.push({ pos: v3(0, -2.02, 3.92), text: 'Phổi phải', color: '#be123c', bold: true })
  scene.labels.push({ pos: v3(0, 2.02, 3.92), text: 'Phổi trái', color: '#be123c', bold: true })
  scene.labels.push({
    pos: v3(0, 0, -3.56),
    text: focusExchange ? 'Mô cơ thể: giao O₂ · nhận CO₂' : 'Mao mạch cơ thể (Vòng lớn)',
    color: '#334155',
    bold: true,
  })

  if (focusExchange) {
    scene.labels.push({ pos: v3(0.28, -1.08, 0.05), text: 'Van 3 lá', color: '#475569' })
    scene.labels.push({ pos: v3(0.28, 1.08, 0.05), text: 'Van 2 lá', color: '#475569' })
    scene.labels.push({ pos: v3(0.32, 0.0, 0.92), text: 'Van ĐM (bán nguyệt)', color: '#b45309' })
    scene.labels.push({ pos: v3(0.18, 0.0, -0.96), text: 'Vách ngăn tim', color: '#881337', bold: true })
    scene.labels.push({ pos: v3(0, 0, 4.18), text: 'Phổi: thải CO₂ · nhận O₂', color: '#be123c', bold: true })
  } else {
    scene.labels.push({ pos: v3(0.20, -1.16, 2.48), text: 'TM chủ trên', color: DEOXY_COLOR })
    scene.labels.push({ pos: v3(-0.24, -2.35, -1.45), text: 'TM chủ dưới', color: DEOXY_COLOR })
    scene.labels.push({ pos: v3(-0.08, 0.10, 2.74), text: 'Cung ĐM chủ', color: '#b91c1c', bold: true })
    scene.labels.push({ pos: v3(-0.55, 2.38, -1.35), text: 'ĐM chủ xuống', color: '#b91c1c' })
    scene.labels.push({ pos: v3(0.35, -0.15, 1.25), text: 'Thân ĐM phổi', color: DEOXY_COLOR })
    scene.labels.push({ pos: v3(-0.46, 0.56, 1.98), text: 'TM phổi (đỏ tươi)', color: '#dc2626' })
  }

  scene.snapPoints.push({ pos: ra, label: 'Nhĩ phải' })
  scene.snapPoints.push({ pos: rv, label: 'Thất phải' })
  scene.snapPoints.push({ pos: la, label: 'Nhĩ trái' })
  scene.snapPoints.push({ pos: lv, label: 'Thất trái' })

  const phaseText = isAtrialSystole
    ? 'Pha nhĩ co (0,1 s): Van nhĩ–thất MỞ · Van ĐM ĐÓNG'
    : isVentSystole
      ? 'Pha thất co (0,3 s): Van nhĩ–thất ĐÓNG · Van ĐM MỞ'
      : 'Pha dãn chung (0,4 s): Van ĐM ĐÓNG · Máu về nhĩ'
  const strokeVolMl = 70
  const cardiacOutput = (heartRate * strokeVolMl) / 1000
  scene.metrics.push(`Nhịp tim: ${Math.round(heartRate)} nhịp/phút | Cung lượng ≈ ${fmt(cardiacOutput, 1)} L/phút | SpO₂: ${Math.round(spo2)}%`)
  scene.metrics.push(phaseText)
  scene.metrics.push('Động mạch dẫn máu RỜI thất · Tĩnh mạch dẫn máu VỀ nhĩ')
  scene.metrics.push('Vách ngăn kín · Thành thất trái dày ~3× thất phải')
  return scene
}

registerSpace3DExperiment(
  {
    id: 'heart-double-circulation-3d',
    subject: 'astronomy-bio',
    label: L(
      'Vòng tuần hoàn kép ở người',
      'Heart Double Circulation 3D',
      '人体双循环心脏 3D',
      '心臓の二重循環 3D',
      '심장 이중 순환 3D',
    ),
    summary: L(
      'Tim 4 ngăn với 2 vòng tuần hoàn: máu đỏ tím từ thất phải lên phổi chuyển sang đỏ tươi giàu O₂, về tim trái rồi theo cung động mạch chủ đi nuôi cơ thể.',
      '4-chambered anatomical heart double loop showing deoxygenated blood turning bright red in the lungs and returning dark red-purple from systemic capillaries.',
      '四腔心脏双循环模型，展示肺部氧合变色与体循环毛细血管回流。',
      '4つの心室・心房を持つ二重循環。肺での酸素化と全身毛細血管でのガス交換を表現。',
      '4심방/심실 이중 순환 모델로 폐 산소화와 체순환 모세혈관 가스 교환 시각화.',
    ),
    defaultVariant: 'double-loop',
    variants: [
      { id: 'double-loop', label: L('Toàn bộ 2 vòng tuần hoàn', 'Full Double Loop', '完整双循环', '二重循環全体', '전체 이중 순환') },
      { id: 'oxygen-exchange', label: L('Trao đổi khí & van tim', 'Gas Exchange & Valves', '气体交换与瓣膜', 'ガス交換と弁', '가스 교환과 판막') },
    ],
    defaultParams: [75, 98, 1.0],
    sliders: [
      { label: L('Nhịp tim', 'Heart rate', '心率', '心拍数', '심박수'), min: 45, max: 130, step: 1, unit: 'bpm' },
      { label: L('Bão hòa O₂ phổi (SpO₂)', 'Lung SpO₂', '肺氧饱和度', '酸素飽和度', '산소포화도'), min: 60, max: 100, step: 1, unit: '%' },
      { label: L('Tốc độ dòng máu', 'Blood flow speed', '血流速度', '血流速度', '혈류 속도'), min: 0.2, max: 2.0, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
    grades: ['g8', 'g11'],
  },
  (obj, liveTime) => buildHeartDoubleCirculation3D(obj, liveTime),
)
