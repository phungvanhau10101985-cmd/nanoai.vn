import { evalMathExpr, parseMathExpr } from '../curriculum-math-expr'
import {
  getActiveSpace3DFrame,
  getSpace3DFrames,
  resolveSpace3DFrame,
  space3DFrameAxisLabels,
  space3DFrameScale,
  space3DFrameShowAxes,
  space3DFrameShowGrid,
  type Space3DCamera,
  type Space3DDimKind,
  type Space3DDimObject,
  type Space3DFrame,
  type Space3DMeasurePlane,
  type Space3DMeasureTool,
  type Space3DObject,
  type Space3DPlaneEqObject,
  type Space3DState,
  type Space3DSurfaceObject,
  type Vec3,
} from './space3d-types'
import {
  buildPlaneFromPlanarCurve3D,
  cameraBasis,
  closestPointRayToInfiniteLine3D,
  closestPointRayToSegment3D,
  computeExtendedLineIntersections3D,
  computeSpace3DMinimapTransform,
  dim3DLabel,
  dim3DSignedOffset,
  dim3DSweep,
  formatCoord3D,
  formatSpace3DMeasure,
  linear3DIsHorizontal,
  makeMeasurePlane3D,
  measureToolGeometry3D,
  plane2DToWorld3D,
  pointInPolygon2D,
  pointToSegment2D,
  projectPoint3D,
  resolveExtensionSegment3D,
  screenToRay3D,
  space3DMinimapBounds,
  splitSegmentBySolids3D,
  v3,
  v3Add,
  v3Cross,
  v3Dist,
  v3Dot,
  v3Mid,
  v3Norm,
  v3Scale,
  v3Sub,
  workplanePlane,
  world3DToPlane2D,
  worldToMinimap3D,
  type CameraBasis,
  type ExtendedLinePlaneInput3D,
  type ExtendedLineSnap3D,
  type SnapCandidate3D,
  type Solid3DVolume,
  type Space3DCircleCandidate,
  type Space3DEdgeCandidate,
  type Space3DMinimapTransform,
} from './space3d-math'
import { buildSolid3DMesh } from './space3d-solids'
import { buildExperiment3DScene } from './space3d-experiments'

export type Space3DDraft =
  | { kind: 'stroke3d'; points: Vec3[]; color: string; size: number; dashed: boolean }
  | { kind: 'segment3d'; a: Vec3; b: Vec3; color: string; size: number; dashed: boolean; autoStraight?: boolean }
  | { kind: 'vector3d'; from: Vec3; to: Vec3; color: string; size: number }
  | { kind: 'polygon3d'; points: Vec3[]; cursor: Vec3 | null; color: string }
  | { kind: 'dim3d'; dim: Space3DDimKind; plane: Space3DMeasurePlane; points: Vec3[]; color: string; textOverride?: string }

export type Space3DRenderOptions = {
  state: Space3DState
  width: number
  height: number
  dpr: number
  liveTime: number
  selectedId?: string | null
  selectedFrameId?: string | null
  draft?: Space3DDraft | null
  snapPreview?: { pos: Vec3; label?: string; kind: string } | null
  highlightedEdges?: { a: Vec3; b: Vec3; color?: string; label?: string }[]
  highlightedPoints?: { pos: Vec3; label?: string; color?: string }[]
  planePreview?: { points: Vec3[]; color: string; label?: string } | null
  readOnly?: boolean
  activeMeasureHandle?: Space3DMeasureHandle | null
  showWorkplaneHint?: boolean
}

export type Space3DMeasureHandle = 'center' | 'move' | 'rotate' | 'end' | 'arm' | 'rim' | 'close' | 'body'

export type Space3DPlaneSourceHit = {
  plane: Space3DMeasurePlane
  previewPoints: Vec3[]
  sourceKind: 'arc-curve' | 'circle-rim' | 'polygon3d' | 'planeEq3d' | 'solid-face' | 'experiment-face'
  sourceLabel: string
  centerWorld: Vec3
  dirWorld?: Vec3
  depth: number
}

type DrawItem = {
  depth: number
  draw: (ctx: CanvasRenderingContext2D) => void
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return `rgba(56,189,248,${alpha})`
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`
}

function shadeHex(hex: string, factor: number, alpha: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return hexToRgba('#38bdf8', alpha)
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  const r = clamp(parseInt(clean.slice(0, 2), 16) * factor)
  const g = clamp(parseInt(clean.slice(2, 4), 16) * factor)
  const b = clamp(parseInt(clean.slice(4, 6), 16) * factor)
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`
}

function heightRampColor(t: number): string {
  const u = Math.max(0, Math.min(1, t))
  // Indigo -> Sky -> Emerald -> Amber
  const stops = [
    [59, 130, 246],
    [14, 165, 233],
    [16, 185, 129],
    [245, 158, 11],
  ]
  const scaled = u * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(scaled))
  const f = scaled - i
  const r = Math.round(stops[i][0] + (stops[i + 1][0] - stops[i][0]) * f)
  const g = Math.round(stops[i][1] + (stops[i + 1][1] - stops[i][1]) * f)
  const b = Math.round(stops[i][2] + (stops[i + 1][2] - stops[i][2]) * f)
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function drawArrowHead2D(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number) {
  const dx = x2 - x1
  const dy = y2 - y1
  if (Math.hypot(dx, dy) < 2) return
  const ang = Math.atan2(dy, dx)
  const head = Math.min(13, Math.max(7, width * 3.4))
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(ang - 0.4), y2 - head * Math.sin(ang - 0.4))
  ctx.lineTo(x2 - head * Math.cos(ang + 0.4), y2 - head * Math.sin(ang + 0.4))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawArrow2D(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  if (len < 2) return
  const ang = Math.atan2(dy, dx)
  const head = Math.min(13, Math.max(7, width * 3.4))
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.55, y2 - Math.sin(ang) * head * 0.55)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(ang - 0.4), y2 - head * Math.sin(ang - 0.4))
  ctx.lineTo(x2 - head * Math.cos(ang + 0.4), y2 - head * Math.sin(ang + 0.4))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawHaloText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, fontSize = 12, bold = true) {
  ctx.save()
  ctx.font = `${bold ? '700 ' : '600 '}${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.5
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

function drawShadedSphere(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rPx: number,
  color: string,
  highlight?: string,
  label?: string,
) {
  const rad = Math.max(3, rPx)
  ctx.save()
  const grad = ctx.createRadialGradient(
    sx - rad * 0.32,
    sy - rad * 0.32,
    rad * 0.08,
    sx,
    sy,
    rad,
  )
  grad.addColorStop(0, highlight ?? '#ffffff')
  grad.addColorStop(0.38, color)
  grad.addColorStop(1, shadeHex(color, 0.52, 1))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(sx, sy, rad, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = shadeHex(color, 0.42, 0.7)
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  if (label) {
    const dark = color.toLowerCase() === '#f1f5f9' || color.toLowerCase() === '#cbd5e1' || color.toLowerCase() === '#facc15'
    if (rad >= 11) {
      ctx.save()
      ctx.font = `700 ${Math.min(13, Math.max(9, Math.round(rad * 0.8)))}px ui-sans-serif, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = dark ? '#0f172a' : '#ffffff'
      ctx.fillText(label, sx, sy + 0.5)
      ctx.restore()
    } else {
      drawHaloText(ctx, label, sx, sy - rad - 9, '#0f172a', 11, true)
    }
  }
}

function framePointToWorld(frame: Space3DFrame, local: Vec3): Vec3 {
  const s = space3DFrameScale(frame)
  if (Math.abs(s - 1) < 1e-4) return v3Add(frame.origin, local)
  return v3(
    frame.origin.x + local.x * s,
    frame.origin.y + local.y * s,
    frame.origin.z + local.z * s,
  )
}

/** Tập hợp các đỉnh / trung điểm / tâm trong cảnh 3D để bắt điểm chuẩn hình học không gian. */
export function collectSnapCandidates3D(state: Space3DState, liveTime: number): SnapCandidate3D[] {
  const frames = getSpace3DFrames(state)
  const out: SnapCandidate3D[] = frames.map((fr) => ({ pos: fr.origin, label: fr.label, kind: 'origin' as const }))
  for (const obj of state.objects) {
    if (obj.kind === 'point3d') {
      out.push({ pos: obj.pos, label: obj.label || undefined, kind: 'point' })
    } else if (obj.kind === 'segment3d') {
      out.push({ pos: obj.a, label: obj.labelA, kind: 'vertex' })
      out.push({ pos: obj.b, label: obj.labelB, kind: 'vertex' })
      out.push({ pos: v3Mid(obj.a, obj.b), kind: 'midpoint' })
    } else if (obj.kind === 'vector3d') {
      out.push({ pos: obj.from, kind: 'vertex' })
      out.push({ pos: obj.to, kind: 'vertex' })
    } else if (obj.kind === 'polygon3d') {
      for (let i = 0; i < obj.points.length; i += 1) {
        const a = obj.points[i]
        const b = obj.points[(i + 1) % obj.points.length]
        out.push({ pos: a, kind: 'vertex' })
        out.push({ pos: v3Mid(a, b), kind: 'midpoint' })
      }
    } else if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      for (const idx of mesh.keyVertexIndices) {
        const pt = mesh.vertices[idx]
        if (pt) out.push({ pos: pt, label: mesh.vertexLabels[idx] || undefined, kind: 'vertex' })
      }
      for (const edge of mesh.edges) {
        const a = mesh.vertices[edge.a]
        const b = mesh.vertices[edge.b]
        if (a && b) out.push({ pos: v3Mid(a, b), kind: 'midpoint' })
      }
      if (mesh.axisLines) {
        for (const al of mesh.axisLines) {
          out.push({ pos: al.a, label: al.labelA, kind: 'vertex' })
          out.push({ pos: al.b, label: al.labelB, kind: 'vertex' })
        }
      }
    } else if (obj.kind === 'sphereEq3d') {
      out.push({ pos: obj.center, label: obj.label || 'I', kind: 'vertex' })
    } else if (obj.kind === 'experiment3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const scene = buildExperiment3DScene(obj, liveTime)
      for (const sp of scene.snapPoints) {
        out.push({ pos: framePointToWorld(frame, sp.pos), label: sp.label, kind: 'vertex' })
      }
    }
  }
  return out
}

/** Tập hợp mọi cạnh / đường thẳng 3D trong cảnh để ghim đầu nét vẽ hoặc chọn 2 cạnh xác định mặt phẳng. */
export function collectSpace3DEdges(state: Space3DState, liveTime: number): Space3DEdgeCandidate[] {
  const out: Space3DEdgeCandidate[] = []
  const pushEdge = (edge: Space3DEdgeCandidate) => {
    if (v3Dist(edge.a, edge.b) < 0.05) return
    const dupIdx = out.findIndex(
      (existing) =>
        (v3Dist(existing.a, edge.a) < 0.03 && v3Dist(existing.b, edge.b) < 0.03)
        || (v3Dist(existing.a, edge.b) < 0.03 && v3Dist(existing.b, edge.a) < 0.03),
    )
    if (dupIdx >= 0) {
      if (!out[dupIdx].label && edge.label) out[dupIdx] = { ...out[dupIdx], label: edge.label }
      return
    }
    out.push(edge)
  }

  for (const obj of state.objects) {
    if (obj.kind === 'segment3d') {
      const lbl = obj.labelA && obj.labelB ? `${obj.labelA}${obj.labelB}` : undefined
      pushEdge({ id: obj.id, a: obj.a, b: obj.b, label: lbl, sourceKind: 'segment3d', frameId: obj.frameId })
    } else if (obj.kind === 'vector3d') {
      pushEdge({ id: obj.id, a: obj.from, b: obj.to, label: obj.label, sourceKind: 'vector3d', frameId: obj.frameId })
    } else if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      mesh.edges.forEach((e, idx) => {
        const a = mesh.vertices[e.a]
        const b = mesh.vertices[e.b]
        if (!a || !b) return
        const la = mesh.vertexLabels[e.a]
        const lb = mesh.vertexLabels[e.b]
        pushEdge({
          id: `${obj.id}:e:${idx}`,
          a,
          b,
          label: la && lb ? `${la}${lb}` : undefined,
          sourceKind: 'solid3d',
          frameId: obj.frameId,
        })
      })
      if (mesh.axisLines) {
        mesh.axisLines.forEach((al, idx) => {
          pushEdge({
            id: `${obj.id}:ax:${idx}`,
            a: al.a,
            b: al.b,
            label: al.labelA && al.labelB ? `${al.labelA}${al.labelB}` : undefined,
            sourceKind: 'solid3d',
            frameId: obj.frameId,
          })
        })
      }
    } else if (obj.kind === 'polygon3d') {
      for (let i = 0; i < obj.points.length; i += 1) {
        const a = obj.points[i]
        const b = obj.points[(i + 1) % obj.points.length]
        pushEdge({ id: `${obj.id}:p:${i}`, a, b, sourceKind: 'polygon3d', frameId: obj.frameId })
      }
    } else if (obj.kind === 'experiment3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const scene = buildExperiment3DScene(obj, liveTime)
      scene.lines.forEach((l, idx) => {
        pushEdge({
          id: `${obj.id}:l:${idx}`,
          a: framePointToWorld(frame, l.a),
          b: framePointToWorld(frame, l.b),
          sourceKind: 'experiment3d',
          frameId: obj.frameId,
        })
      })
    }
  }

  // Các trục tọa độ Ox, Oy, Oz của những hệ trục đang hiển thị
  const frames = getSpace3DFrames(state)
  for (const frame of frames) {
    if (!space3DFrameShowAxes(state, frame)) continue
    const labels = space3DFrameAxisLabels(frame.label)
    const fp = (local: Vec3) => framePointToWorld(frame, local)
    pushEdge({ id: `${frame.id}:axis:x`, a: fp(v3(-4.2, 0, 0)), b: fp(v3(5.4, 0, 0)), label: `${labels.o}${labels.x}`, sourceKind: 'axis', frameId: frame.id })
    pushEdge({ id: `${frame.id}:axis:y`, a: fp(v3(0, -4.2, 0)), b: fp(v3(0, 5.4, 0)), label: `${labels.o}${labels.y}`, sourceKind: 'axis', frameId: frame.id })
    pushEdge({ id: `${frame.id}:axis:z`, a: fp(v3(0, 0, -1.6)), b: fp(v3(0, 0, 5.4)), label: `${labels.o}${labels.z}`, sourceKind: 'axis', frameId: frame.id })
  }

  return out
}

/** Tìm cạnh 3D gần con trỏ màn hình nhất (ưu tiên khoảng cách màn hình gần nhất và mặt gần camera hơn). */
export function hitTestSpace3DEdge(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  liveTime: number,
  threshPx = 14,
  excludeId?: string | null,
): (Space3DEdgeCandidate & { distPx: number; depth: number }) | null {
  const b = cameraBasis(state.camera)
  const edges = collectSpace3DEdges(state, liveTime)
  let best: (Space3DEdgeCandidate & { distPx: number; depth: number }) | null = null
  for (const edge of edges) {
    if (excludeId && edge.id === excludeId) continue
    const pa = projectPoint3D(edge.a, state.camera, width, height, b)
    const pb = projectPoint3D(edge.b, state.camera, width, height, b)
    if (!pa.visible || !pb.visible) continue
    const d = pointToSegment2D(sx, sy, pa.x, pa.y, pb.x, pb.y)
    if (d > threshPx) continue
    const depth = (pa.depth + pb.depth) * 0.5
    // Ưu tiên cạnh hình vẽ hơn trục tọa độ khi trùng/rất sát nhau
    const axisPenalty = edge.sourceKind === 'axis' ? 3.5 : 0
    const score = d + axisPenalty
    const bestScore = best ? best.distPx + (best.sourceKind === 'axis' ? 3.5 : 0) : Infinity
    if (!best || score < bestScore - 1.5 || (Math.abs(score - bestScore) <= 1.5 && depth < best.depth)) {
      best = { ...edge, distPx: d, depth }
    }
  }
  return best
}

/** Tìm điểm gần nhất nằm TRỰC TIẾP trên một cạnh 3D dưới con trỏ (giúp bút/đoạn bám khít vào cạnh hình khối). */
export function findNearestEdgePoint3D(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  liveTime: number,
  threshPx = 12,
): { pos: Vec3; label?: string; edge: Space3DEdgeCandidate; distPx: number } | null {
  const b = cameraBasis(state.camera)
  const ray = screenToRay3D(sx, sy, state.camera, width, height, b)
  const hit = hitTestSpace3DEdge(state, sx, sy, width, height, liveTime, threshPx)
  if (!hit) return null
  const closest = closestPointRayToSegment3D(ray, hit.a, hit.b)
  if (!closest) return null
  return {
    pos: closest.point,
    label: hit.label ? `Trên cạnh ${hit.label}` : 'Trên cạnh',
    edge: hit,
    distPx: hit.distPx,
  }
}

/** Gom tất cả giao điểm hình học trên phần kéo dài của `baseEdge` với cạnh, mặt khối, mặt phẳng và mặt làm việc. */
export function collectExtendedLineSnaps3D(
  state: Space3DState,
  liveTime: number,
  baseEdge: Space3DEdgeCandidate,
): ExtendedLineSnap3D[] {
  const edges = collectSpace3DEdges(state, liveTime)
  const planes: ExtendedLinePlaneInput3D[] = []

  for (const obj of state.objects) {
    if (obj.kind === 'polygon3d' && obj.points.length >= 3) {
      const n = v3Cross(v3Sub(obj.points[1], obj.points[0]), v3Sub(obj.points[2], obj.points[0]))
      if (v3Dist(n, v3(0, 0, 0)) > 1e-5) {
        planes.push({
          point: obj.points[0],
          normal: v3Norm(n),
          label: obj.label?.trim() || 'mặt phẳng',
        })
      }
    } else if (obj.kind === 'planeEq3d') {
      const n = v3(obj.a, obj.b, obj.c)
      const nSq = v3Dot(n, n)
      if (nSq > 1e-6) {
        const pt = v3Scale(n, -obj.d / nSq)
        planes.push({
          point: pt,
          normal: v3Norm(n),
          label: obj.label?.trim() || 'mp (P)',
        })
      }
    } else if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      if (!mesh.curved) {
        for (const face of mesh.faces) {
          if (face.length < 3) continue
          const p0 = mesh.vertices[face[0]]
          const p1 = mesh.vertices[face[1]]
          const p2 = mesh.vertices[face[2]]
          if (!p0 || !p1 || !p2) continue
          const n = v3Cross(v3Sub(p1, p0), v3Sub(p2, p0))
          if (v3Dist(n, v3(0, 0, 0)) < 1e-5) continue
          const faceLabels = face.map((idx) => mesh.vertexLabels[idx] || '').filter(Boolean)
          const label = faceLabels.length >= 3 ? `(${faceLabels.slice(0, 4).join('')})` : 'mặt khối'
          planes.push({ point: p0, normal: v3Norm(n), label })
        }
      }
    }
  }

  const activeFrame = getActiveSpace3DFrame(state)
  const wp = workplanePlane(state.workplane, state.workplaneOffset, state.camera, undefined, activeFrame.origin)
  const wpLabel =
    state.workplane === 'xy'
      ? '(Oxy)'
      : state.workplane === 'xz'
        ? '(Oxz)'
        : state.workplane === 'yz'
          ? '(Oyz)'
          : 'mp làm việc'
  planes.push({ point: wp.point, normal: wp.normal, label: wpLabel, isWorkplane: true })

  return computeExtendedLineIntersections3D(baseEdge, edges, planes)
}

/**
 * Xác định điểm 3D chính xác trên đường thẳng kéo dài của `baseEdge` theo con trỏ màn hình,
 * tự hút nam châm vào giao điểm với cạnh/đường/mặt phẳng gần con trỏ nhất.
 */
export function resolvePointOnExtendedLine3D(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  liveTime: number,
  baseEdge: Space3DEdgeCandidate,
  snapThreshPx = 18,
): {
  pos: Vec3
  t: number
  ext: { start: Vec3; end: Vec3; side: 'a' | 'b'; length: number } | null
  snap: ExtendedLineSnap3D | null
} | null {
  const b = cameraBasis(state.camera)
  const snaps = collectExtendedLineSnaps3D(state, liveTime, baseEdge)
  let bestSnap: { snap: ExtendedLineSnap3D; distPx: number } | null = null
  for (const cand of snaps) {
    const p = projectPoint3D(cand.pos, state.camera, width, height, b)
    if (!p.visible) continue
    const distPx = Math.hypot(p.x - sx, p.y - sy)
    if (distPx > snapThreshPx) continue
    const score = distPx + cand.priority * 2.5
    const bestScore = bestSnap ? bestSnap.distPx + bestSnap.snap.priority * 2.5 : Infinity
    if (!bestSnap || score < bestScore) {
      bestSnap = { snap: cand, distPx }
    }
  }
  if (bestSnap) {
    const ext = resolveExtensionSegment3D(baseEdge.a, baseEdge.b, bestSnap.snap.pos, bestSnap.snap.t)
    return {
      pos: bestSnap.snap.pos,
      t: bestSnap.snap.t,
      ext,
      snap: bestSnap.snap,
    }
  }
  const ray = screenToRay3D(sx, sy, state.camera, width, height, b)
  const proj = closestPointRayToInfiniteLine3D(ray, baseEdge.a, baseEdge.b)
  if (!proj) return null
  const ext = resolveExtensionSegment3D(baseEdge.a, baseEdge.b, proj.point, proj.t)
  return {
    pos: proj.point,
    t: proj.t,
    ext,
    snap: null,
  }
}

/** Kiểm tra bấm trúng vào một trong 3 tia trục Ox, Oy, Oz (hoặc gốc O) của hệ trục tọa độ để chọn / đổi màu / xoá hệ trục đó. */
export function hitTestSpace3DFrameAxis(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  threshPx = 14,
): { frame: Space3DFrame; axis: 'x' | 'y' | 'z' | 'origin'; distPx: number } | null {
  const frames = getSpace3DFrames(state)
  if (frames.length === 0) return null
  const cam = state.camera
  const b = cameraBasis(cam)
  const proj = (p: Vec3) => projectPoint3D(p, cam, width, height, b)
  let best: { frame: Space3DFrame; axis: 'x' | 'y' | 'z' | 'origin'; distPx: number; depth: number } | null = null

  for (const frame of frames) {
    if (!space3DFrameShowAxes(state, frame)) continue
    const fp = (local: Vec3) => framePointToWorld(frame, local)
    const oP = proj(frame.origin)
    if (oP.visible) {
      const dO = Math.hypot(oP.x - sx, oP.y - sy)
      if (dO <= threshPx + 4) {
        if (!best || dO < best.distPx - 1 || (Math.abs(dO - best.distPx) <= 1 && oP.depth < best.depth)) {
          best = { frame, axis: 'origin', distPx: dO, depth: oP.depth }
        }
      }
    }
    const rays: { axis: 'x' | 'y' | 'z'; a: Vec3; b: Vec3 }[] = [
      { axis: 'x', a: fp(v3(-4.2, 0, 0)), b: fp(v3(5.4, 0, 0)) },
      { axis: 'y', a: fp(v3(0, -4.2, 0)), b: fp(v3(0, 5.4, 0)) },
      { axis: 'z', a: fp(v3(0, 0, -1.6)), b: fp(v3(0, 0, 5.4)) },
    ]
    for (const ray of rays) {
      const pa = proj(ray.a)
      const pb = proj(ray.b)
      if (!pa.visible || !pb.visible) continue
      const d = pointToSegment2D(sx, sy, pa.x, pa.y, pb.x, pb.y)
      if (d > threshPx) continue
      const depth = (pa.depth + pb.depth) * 0.5
      if (!best || d < best.distPx - 1.5 || (Math.abs(d - best.distPx) <= 1.5 && depth < best.depth)) {
        best = { frame, axis: ray.axis, distPx: d, depth }
      }
    }
  }
  return best ? { frame: best.frame, axis: best.axis, distPx: best.distPx } : null
}

/**
 * Tìm bất kỳ đối tượng nào trong không gian 3D có thể tự xác định mặt phẳng chỉ bằng 1 lần bấm:
 * - Cung tròn / đường tròn / nét vẽ cong đồng phẳng (`curve3d`, `stroke3d`)
 * - Vòng tròn đáy / nắp / xích đạo / kinh tuyến của khối nón, trụ, nón cụt, mặt cầu
 * - Mặt phẳng / thiết diện (`polygon3d`, `planeEq3d`)
 * - Mặt đa giác của khối 3D (`solid3d`) hoặc thí nghiệm 3D (`experiment3d`)
 */
export function hitTestSpace3DPlaneSource(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  liveTime: number,
  threshPx = 14,
): Space3DPlaneSourceHit | null {
  const cam = state.camera
  const b = cameraBasis(cam)
  const proj = (p: Vec3) => projectPoint3D(p, cam, width, height, b)

  const sampleCirclePts = (center: Vec3, u: Vec3, v: Vec3, r: number, segs = 32): Vec3[] => {
    const pts: Vec3[] = []
    for (let i = 0; i < segs; i += 1) {
      const ang = (i / segs) * Math.PI * 2
      pts.push(v3Add(center, v3Add(v3Scale(u, Math.cos(ang) * r), v3Scale(v, Math.sin(ang) * r))))
    }
    return pts
  }

  const hitPolylineDist = (pts3D: readonly Vec3[], closed: boolean): { dist: number; depth: number } | null => {
    const projected = pts3D.map(proj)
    let bestD = Infinity
    let bestDepth = Infinity
    const count = closed ? projected.length : projected.length - 1
    for (let i = 0; i < count; i += 1) {
      const pa = projected[i]
      const pb = projected[(i + 1) % projected.length]
      if (!pa.visible || !pb.visible) continue
      const d = pointToSegment2D(sx, sy, pa.x, pa.y, pb.x, pb.y)
      if (d < bestD) {
        bestD = d
        bestDepth = (pa.depth + pb.depth) * 0.5
      }
    }
    return bestD <= threshPx ? { dist: bestD, depth: bestDepth } : null
  }

  // 1. Ưu tiên cung tròn / đường tròn / nét cong đồng phẳng và vòng tròn của khối tròn xoay
  let bestCurve: (Space3DPlaneSourceHit & { distPx: number }) | null = null
  const considerCurve = (cand: Space3DPlaneSourceHit & { distPx: number }) => {
    if (!bestCurve || cand.distPx < bestCurve.distPx - 1.5 || (Math.abs(cand.distPx - bestCurve.distPx) <= 1.5 && cand.depth < bestCurve.depth)) {
      bestCurve = cand
    }
  }

  for (const obj of state.objects) {
    if (obj.kind === 'stroke3d' && obj.points.length >= 3) {
      const hit = hitPolylineDist(obj.points, false)
      if (!hit) continue
      const built = buildPlaneFromPlanarCurve3D(obj.points, 'Mặt cung cong')
      if (!built) continue
      considerCurve({
        plane: built.plane,
        previewPoints: built.previewPoints,
        sourceKind: 'arc-curve',
        sourceLabel: 'Cung cong đồng phẳng',
        centerWorld: built.plane.origin,
        dirWorld: built.plane.uAxis,
        depth: hit.depth,
        distPx: hit.dist,
      })
    } else if (obj.kind === 'curve3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const ex = parseMathExpr(obj.exprX)
      const ey = parseMathExpr(obj.exprY)
      const ez = parseMathExpr(obj.exprZ)
      if (!ex || !ey || !ez) continue
      const pts: Vec3[] = []
      const steps = 64
      for (let i = 0; i <= steps; i += 1) {
        const t = obj.tMin + ((obj.tMax - obj.tMin) * i) / steps
        const vx = evalMathExpr(ex, { t, pi: Math.PI, e: Math.E })
        const vy = evalMathExpr(ey, { t, pi: Math.PI, e: Math.E })
        const vz = evalMathExpr(ez, { t, pi: Math.PI, e: Math.E })
        if (vx == null || vy == null || vz == null || !Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(vz)) continue
        pts.push(framePointToWorld(frame, v3(vx, vy, vz)))
      }
      if (pts.length < 3) continue
      const hit = hitPolylineDist(pts, false)
      if (!hit) continue
      const built = buildPlaneFromPlanarCurve3D(pts, obj.label || 'Mặt đường cong')
      if (!built) continue
      considerCurve({
        plane: built.plane,
        previewPoints: built.previewPoints,
        sourceKind: 'arc-curve',
        sourceLabel: obj.label || 'Cung tròn / đường cong phẳng',
        centerWorld: built.plane.origin,
        dirWorld: built.plane.uAxis,
        depth: hit.depth,
        distPx: hit.dist,
      })
    } else if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      if (!mesh.curved) continue
      const rings: { center: Vec3; u: Vec3; v: Vec3; normal: Vec3; r: number; label: string }[] = []
      if (mesh.curved.type === 'sphere') {
        rings.push(
          { center: mesh.curved.center, u: v3(1, 0, 0), v: v3(0, 1, 0), normal: v3(0, 0, 1), r: mesh.curved.r, label: 'Mặt xích đạo cầu' },
          { center: mesh.curved.center, u: v3(1, 0, 0), v: v3(0, 0, 1), normal: v3(0, 1, 0), r: mesh.curved.r, label: 'Mặt kinh tuyến cầu' },
          { center: mesh.curved.center, u: v3(0, 1, 0), v: v3(0, 0, 1), normal: v3(1, 0, 0), r: mesh.curved.r, label: 'Mặt kinh tuyến cầu' },
        )
      } else if (mesh.curved.type === 'cone') {
        rings.push({ center: mesh.curved.center, u: v3(1, 0, 0), v: v3(0, 1, 0), normal: v3(0, 0, 1), r: mesh.curved.r, label: 'Mặt đáy hình nón' })
      } else if (mesh.curved.type === 'cylinder') {
        rings.push(
          { center: mesh.curved.center, u: v3(1, 0, 0), v: v3(0, 1, 0), normal: v3(0, 0, 1), r: mesh.curved.r, label: 'Mặt đáy hình trụ' },
          { center: v3Add(mesh.curved.center, v3(0, 0, mesh.curved.h)), u: v3(1, 0, 0), v: v3(0, 1, 0), normal: v3(0, 0, 1), r: mesh.curved.r, label: 'Mặt nắp hình trụ' },
        )
      } else {
        rings.push(
          { center: mesh.curved.center, u: v3(1, 0, 0), v: v3(0, 1, 0), normal: v3(0, 0, 1), r: mesh.curved.rBottom, label: 'Mặt đáy lớn nón cụt' },
          { center: v3Add(mesh.curved.center, v3(0, 0, mesh.curved.h)), u: v3(1, 0, 0), v: v3(0, 1, 0), normal: v3(0, 0, 1), r: mesh.curved.rTop, label: 'Mặt đáy nhỏ nón cụt' },
        )
      }
      for (const ring of rings) {
        const pts = sampleCirclePts(ring.center, ring.u, ring.v, ring.r)
        const hit = hitPolylineDist(pts, true)
        if (!hit) continue
        const plane = makeMeasurePlane3D(ring.center, ring.normal, ring.label, ring.u)
        considerCurve({
          plane,
          previewPoints: pts,
          sourceKind: 'circle-rim',
          sourceLabel: ring.label,
          centerWorld: ring.center,
          dirWorld: ring.u,
          depth: hit.depth,
          distPx: hit.dist,
        })
      }
    } else if (obj.kind === 'sphereEq3d') {
      const rings = [
        { center: obj.center, u: v3(1, 0, 0), v: v3(0, 1, 0), normal: v3(0, 0, 1), r: obj.radius, label: 'Mặt xích đạo cầu' },
        { center: obj.center, u: v3(1, 0, 0), v: v3(0, 0, 1), normal: v3(0, 1, 0), r: obj.radius, label: 'Mặt kinh tuyến cầu' },
      ]
      for (const ring of rings) {
        const pts = sampleCirclePts(ring.center, ring.u, ring.v, ring.r)
        const hit = hitPolylineDist(pts, true)
        if (!hit) continue
        const plane = makeMeasurePlane3D(ring.center, ring.normal, ring.label, ring.u)
        considerCurve({
          plane,
          previewPoints: pts,
          sourceKind: 'circle-rim',
          sourceLabel: ring.label,
          centerWorld: ring.center,
          dirWorld: ring.u,
          depth: hit.depth,
          distPx: hit.dist,
        })
      }
    }
  }
  if (bestCurve) return bestCurve

  // 2. Mặt phẳng / thiết diện / mặt đa diện (chọn mặt gần camera nhất dưới con trỏ)
  let bestFace: Space3DPlaneSourceHit | null = null
  const considerFace = (cand: Space3DPlaneSourceHit) => {
    if (!bestFace || cand.depth < bestFace.depth) bestFace = cand
  }

  for (const obj of state.objects) {
    if (obj.kind === 'polygon3d' && obj.points.length >= 3) {
      const projPts = obj.points.map(proj)
      if (!projPts.every((p) => p.visible) || !pointInPolygon2D(sx, sy, projPts)) continue
      const n = v3Cross(v3Sub(obj.points[1], obj.points[0]), v3Sub(obj.points[2], obj.points[0]))
      if (Math.hypot(n.x, n.y, n.z) < 1e-5) continue
      const centroid = v3Scale(obj.points.reduce((acc, pt) => v3Add(acc, pt), v3(0, 0, 0)), 1 / obj.points.length)
      const depth = projPts.reduce((acc, p) => acc + p.depth, 0) / projPts.length
      const lbl = obj.label || 'Mặt phẳng'
      const plane = makeMeasurePlane3D(centroid, n, lbl, v3Sub(obj.points[1], obj.points[0]))
      considerFace({
        plane,
        previewPoints: obj.points,
        sourceKind: 'polygon3d',
        sourceLabel: lbl,
        centerWorld: centroid,
        dirWorld: v3Sub(obj.points[1], obj.points[0]),
        depth: depth - 0.15,
      })
    } else if (obj.kind === 'planeEq3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const corners = planeEqCorners(obj, frame)
      if (corners.length < 3) continue
      const projPts = corners.map(proj)
      if (!projPts.every((p) => p.visible) || !pointInPolygon2D(sx, sy, projPts)) continue
      const centroid = v3Scale(corners.reduce((acc, pt) => v3Add(acc, pt), v3(0, 0, 0)), 1 / corners.length)
      const depth = projPts.reduce((acc, p) => acc + p.depth, 0) / projPts.length
      const lbl = obj.label || 'Mặt phẳng phương trình'
      const plane = makeMeasurePlane3D(centroid, v3(obj.a, obj.b, obj.c), lbl, v3Sub(corners[1], corners[0]))
      considerFace({
        plane,
        previewPoints: corners,
        sourceKind: 'planeEq3d',
        sourceLabel: lbl,
        centerWorld: centroid,
        dirWorld: v3Sub(corners[1], corners[0]),
        depth: depth - 0.1,
      })
    } else if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      if (mesh.curved) {
        // Cho phép bấm vào bên trong đáy hình nón / hình trụ / nón cụt
        if (mesh.curved.type !== 'sphere') {
          const disks: { center: Vec3; r: number; label: string }[] = [
            { center: mesh.curved.center, r: 'r' in mesh.curved ? mesh.curved.r : mesh.curved.rBottom, label: 'Mặt đáy' },
          ]
          if (mesh.curved.type === 'cylinder' || mesh.curved.type === 'cone-frustum') {
            disks.push({
              center: v3Add(mesh.curved.center, v3(0, 0, mesh.curved.h)),
              r: 'r' in mesh.curved ? mesh.curved.r : mesh.curved.rTop,
              label: 'Mặt nắp trên',
            })
          }
          for (const dk of disks) {
            const pts = sampleCirclePts(dk.center, v3(1, 0, 0), v3(0, 1, 0), dk.r)
            const projPts = pts.map(proj)
            if (!projPts.every((p) => p.visible) || !pointInPolygon2D(sx, sy, projPts)) continue
            const depth = projPts.reduce((acc, p) => acc + p.depth, 0) / projPts.length
            const plane = makeMeasurePlane3D(dk.center, v3(0, 0, 1), dk.label, v3(1, 0, 0))
            considerFace({
              plane,
              previewPoints: pts,
              sourceKind: 'circle-rim',
              sourceLabel: dk.label,
              centerWorld: dk.center,
              dirWorld: v3(1, 0, 0),
              depth,
            })
          }
        }
        continue
      }
      for (const face of mesh.faces) {
        if (face.length < 3) continue
        const pts3D = face.map((idx) => mesh.vertices[idx])
        const projPts = pts3D.map(proj)
        if (!projPts.every((p) => p.visible) || !pointInPolygon2D(sx, sy, projPts)) continue
        const va = pts3D[0]
        const vb = pts3D[1]
        const vc = pts3D[2]
        const n = v3Cross(v3Sub(vb, va), v3Sub(vc, va))
        if (Math.hypot(n.x, n.y, n.z) < 1e-5) continue
        const centroid = v3Scale(pts3D.reduce((acc, pt) => v3Add(acc, pt), v3(0, 0, 0)), 1 / pts3D.length)
        const toCam = cam.projection === 'ortho' ? b.camDir : v3Sub(b.camPos, centroid)
        const isFront = v3Dot(n, toCam) > 1e-4
        const depth = projPts.reduce((acc, p) => acc + p.depth, 0) / projPts.length + (isFront ? 0 : 0.4)
        const vNames = face.map((idx) => mesh.vertexLabels[idx]).filter(Boolean)
        const lbl = vNames.length >= 3 ? `(${vNames.join('')})` : 'Mặt khối 3D'
        const plane = makeMeasurePlane3D(va, n, lbl, v3Sub(vb, va))
        considerFace({
          plane,
          previewPoints: pts3D,
          sourceKind: 'solid-face',
          sourceLabel: `Mặt ${lbl}`,
          centerWorld: va,
          dirWorld: v3Sub(vb, va),
          depth,
        })
      }
    } else if (obj.kind === 'experiment3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const sc = buildExperiment3DScene(obj, liveTime)
      for (const f of sc.faces) {
        if (f.points.length < 3) continue
        const pts3D = f.points.map((pt) => framePointToWorld(frame, pt))
        const projPts = pts3D.map(proj)
        if (!projPts.every((p) => p.visible) || !pointInPolygon2D(sx, sy, projPts)) continue
        const n = v3Cross(v3Sub(pts3D[1], pts3D[0]), v3Sub(pts3D[2], pts3D[0]))
        if (Math.hypot(n.x, n.y, n.z) < 1e-5) continue
        const centroid = v3Scale(pts3D.reduce((acc, pt) => v3Add(acc, pt), v3(0, 0, 0)), 1 / pts3D.length)
        const depth = projPts.reduce((acc, p) => acc + p.depth, 0) / projPts.length
        const plane = makeMeasurePlane3D(centroid, n, 'Mặt thí nghiệm', v3Sub(pts3D[1], pts3D[0]))
        considerFace({
          plane,
          previewPoints: pts3D,
          sourceKind: 'experiment-face',
          sourceLabel: 'Mặt thí nghiệm 3D',
          centerWorld: centroid,
          dirWorld: v3Sub(pts3D[1], pts3D[0]),
          depth,
        })
      }
    }
  }
  return bestFace
}

/** Gom mọi đường tròn / vòng tròn đáy / đường xích đạo / cung tròn đồng phẳng trong 3D để đo Bán kính, Đường kính, Chiều dài cung. */
export function collectSpace3DCircles(state: Space3DState, basis?: CameraBasis): Space3DCircleCandidate[] {
  const b = basis ?? cameraBasis(state.camera)
  const circles: Space3DCircleCandidate[] = []

  for (const obj of state.objects) {
    if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      if (!mesh.curved) continue
      if (mesh.curved.type === 'sphere') {
        circles.push({
          center: mesh.curved.center,
          radius: mesh.curved.r,
          plane: makeMeasurePlane3D(mesh.curved.center, v3(0, 0, 1), 'Đường tròn xích đạo', v3(1, 0, 0)),
          label: 'Mặt cầu (xích đạo)',
        })
        circles.push({
          center: mesh.curved.center,
          radius: mesh.curved.r,
          plane: makeMeasurePlane3D(mesh.curved.center, b.camDir, 'Đường tròn lớn mặt cầu', b.right),
          label: 'Mặt cầu',
        })
      } else if (mesh.curved.type === 'cylinder') {
        const bot = mesh.curved.center
        const top = v3Add(bot, v3(0, 0, mesh.curved.h))
        circles.push({
          center: bot,
          radius: mesh.curved.r,
          plane: makeMeasurePlane3D(bot, v3(0, 0, 1), 'Đáy dưới hình trụ', v3(1, 0, 0)),
          label: 'Đáy dưới',
        })
        circles.push({
          center: top,
          radius: mesh.curved.r,
          plane: makeMeasurePlane3D(top, v3(0, 0, 1), 'Đáy trên hình trụ', v3(1, 0, 0)),
          label: 'Đáy trên',
        })
      } else if (mesh.curved.type === 'cone') {
        const bot = mesh.curved.center
        circles.push({
          center: bot,
          radius: mesh.curved.r,
          plane: makeMeasurePlane3D(bot, v3(0, 0, 1), 'Đáy hình nón', v3(1, 0, 0)),
          label: 'Đáy nón',
        })
      } else {
        const bot = mesh.curved.center
        const top = v3Add(bot, v3(0, 0, mesh.curved.h))
        circles.push({
          center: bot,
          radius: mesh.curved.rBottom,
          plane: makeMeasurePlane3D(bot, v3(0, 0, 1), 'Đáy lớn nón cụt', v3(1, 0, 0)),
          label: 'Đáy lớn',
        })
        circles.push({
          center: top,
          radius: mesh.curved.rTop,
          plane: makeMeasurePlane3D(top, v3(0, 0, 1), 'Đáy nhỏ nón cụt', v3(1, 0, 0)),
          label: 'Đáy nhỏ',
        })
      }
    } else if (obj.kind === 'sphereEq3d') {
      circles.push({
        center: obj.center,
        radius: obj.radius,
        plane: makeMeasurePlane3D(obj.center, b.camDir, obj.label ? `Mặt cầu ${obj.label}` : 'Mặt cầu', b.right),
        label: obj.label ?? 'Mặt cầu',
      })
      circles.push({
        center: obj.center,
        radius: obj.radius,
        plane: makeMeasurePlane3D(obj.center, v3(0, 0, 1), 'Xích đạo mặt cầu', v3(1, 0, 0)),
        label: 'Xích đạo',
      })
    } else if (obj.kind === 'stroke3d' && obj.points.length >= 6) {
      const built = buildPlaneFromPlanarCurve3D(obj.points, 'Đường tròn vẽ tay')
      if (built) {
        circles.push({
          center: built.plane.origin,
          radius: built.radius,
          plane: built.plane,
          label: 'Cung tròn',
        })
      }
    }
  }
  return circles
}

/** Kiểm tra bấm trúng một đường tròn / cung tròn / mặt cầu trong không gian 3D (để đo R, Ø, chiều dài cung). */
export function hitTestSpace3DCircle(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  threshPx = 18,
): Space3DCircleCandidate | null {
  const cam = state.camera
  const b = cameraBasis(cam)
  const proj = (p: Vec3) => projectPoint3D(p, cam, width, height, b)
  const circles = collectSpace3DCircles(state, b)
  const segs = 32

  let best: { circle: Space3DCircleCandidate; dist: number } | null = null
  for (const c of circles) {
    let minD = Infinity
    let prev = proj(plane2DToWorld3D(c.plane, c.radius, 0))
    for (let i = 1; i <= segs; i += 1) {
      const ang = (i / segs) * Math.PI * 2
      const cur = proj(plane2DToWorld3D(c.plane, Math.cos(ang) * c.radius, Math.sin(ang) * c.radius))
      if (prev.visible && cur.visible) {
        const d = pointToSegment2D(sx, sy, prev.x, prev.y, cur.x, cur.y)
        if (d < minD) minD = d
      }
      prev = cur
    }
    if (minD <= threshPx && (!best || minD < best.dist)) {
      best = { circle: c, dist: minD }
    }
  }
  return best?.circle ?? null
}

/** Kiểm tra bấm trúng một đối tượng kích thước 3D (dùng cho Tiếp tục / Đường gióng và Chọn). */
export function hitTestSpace3DDim(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  threshPx = 16,
): Space3DDimObject | null {
  const cam = state.camera
  const b = cameraBasis(cam)
  const proj = (p: Vec3) => projectPoint3D(p, cam, width, height, b)

  for (let i = state.objects.length - 1; i >= 0; i -= 1) {
    const obj = state.objects[i]
    if (obj.kind !== 'dim3d' || obj.points.length < 2) continue
    if (hitTestDim3DObject(obj, sx, sy, proj, threshPx)) return obj
  }
  return null
}

function hitTestDim3DObject(
  obj: Space3DDimObject,
  sx: number,
  sy: number,
  proj: (p: Vec3) => { x: number; y: number; visible: boolean },
  threshPx: number,
): boolean {
  const pts = obj.points
  if (obj.dim === 'linear' && pts.length >= 3) {
    const [p1, p2, place] = pts
    const aUV = world3DToPlane2D(obj.plane, p1)
    const bUV = world3DToPlane2D(obj.plane, p2)
    const plUV = world3DToPlane2D(obj.plane, place)
    const horiz = linear3DIsHorizontal(obj.plane, p1, p2, place)
    const a = proj(plane2DToWorld3D(obj.plane, horiz ? aUV.u : plUV.u, horiz ? plUV.v : aUV.v))
    const b = proj(plane2DToWorld3D(obj.plane, horiz ? bUV.u : plUV.u, horiz ? plUV.v : bUV.v))
    if (a.visible && b.visible && pointToSegment2D(sx, sy, a.x, a.y, b.x, b.y) <= threshPx) return true
  } else if (obj.dim === 'aligned' && pts.length >= 3) {
    const [p1, p2, place] = pts
    const off = dim3DSignedOffset(obj.plane, p1, p2, place)
    const aUV = world3DToPlane2D(obj.plane, p1)
    const bUV = world3DToPlane2D(obj.plane, p2)
    const du = bUV.u - aUV.u
    const dv = bUV.v - aUV.v
    const len = Math.hypot(du, dv) || 1
    const nu = -dv / len
    const nv = du / len
    const a = proj(plane2DToWorld3D(obj.plane, aUV.u + nu * off, aUV.v + nv * off))
    const b = proj(plane2DToWorld3D(obj.plane, bUV.u + nu * off, bUV.v + nv * off))
    if (a.visible && b.visible && pointToSegment2D(sx, sy, a.x, a.y, b.x, b.y) <= threshPx) return true
  } else if ((obj.dim === 'angular' || obj.dim === 'arc') && pts.length >= 3) {
    const [c, armA, armB] = pts
    const r = v3Dist(c, armA)
    const sweep = dim3DSweep(obj.plane, c, armA, armB)
    const cUV = world3DToPlane2D(obj.plane, c)
    const aUV = world3DToPlane2D(obj.plane, armA)
    const a0 = Math.atan2(aUV.v - cUV.v, aUV.u - cUV.u)
    const arcR = obj.dim === 'arc' ? r * 1.16 : Math.max(0.42, Math.min(r, v3Dist(c, armB)) * 0.56)
    const steps = 16
    let prev = proj(plane2DToWorld3D(obj.plane, cUV.u + Math.cos(a0) * arcR, cUV.v + Math.sin(a0) * arcR))
    for (let k = 1; k <= steps; k += 1) {
      const ang = a0 + (sweep * k) / steps
      const cur = proj(plane2DToWorld3D(obj.plane, cUV.u + Math.cos(ang) * arcR, cUV.v + Math.sin(ang) * arcR))
      if (prev.visible && cur.visible && pointToSegment2D(sx, sy, prev.x, prev.y, cur.x, cur.y) <= threshPx) return true
      prev = cur
    }
    const pPl = proj(armB)
    if (pPl.visible && Math.hypot(pPl.x - sx, pPl.y - sy) <= threshPx + 12) return true
  } else if (obj.dim === 'diameter' && pts.length >= 2) {
    const [c, rim] = pts
    const other = v3Sub(v3Scale(c, 2), rim)
    const a = proj(other)
    const b = proj(rim)
    if (a.visible && b.visible && pointToSegment2D(sx, sy, a.x, a.y, b.x, b.y) <= threshPx) return true
  } else {
    const a = proj(pts[0])
    const b = proj(pts[1])
    if (a.visible && b.visible && pointToSegment2D(sx, sy, a.x, a.y, b.x, b.y) <= threshPx) return true
    if (pts[2]) {
      const p2 = proj(pts[2])
      if (p2.visible && Math.hypot(p2.x - sx, p2.y - sy) <= threshPx + 8) return true
    }
  }
  return false
}

/** Kiểm tra bấm trúng tay cầm (đóng, xoay, kim đo, đầu kéo giãn, tâm) hoặc thân của 5 loại thước 3D. */
export function hitTestSpace3DMeasureTool(
  tool: Space3DMeasureTool,
  sx: number,
  sy: number,
  cam: Space3DCamera,
  width: number,
  height: number,
  threshPx = 16,
): Space3DMeasureHandle | null {
  const b = cameraBasis(cam)
  const proj = (p: Vec3) => projectPoint3D(p, cam, width, height, b)
  const geom = measureToolGeometry3D(tool)

  const pClose = proj(geom.closePos)
  const pRotate = proj(geom.rotatePivot)
  const pMove = proj(geom.movePos)
  const pCenter = proj(geom.center)
  const pTip0 = proj(geom.tip0)
  const pTipArm = proj(geom.tipArm)

  // 1. Ưu tiên theo đúng thứ tự giống thước 2D: nút đóng × -> tay di chuyển 4 hướng -> tay xoay -> kim đo -> đầu giãn/bán kính -> tâm O
  if (pClose.visible && Math.hypot(pClose.x - sx, pClose.y - sy) <= threshPx) return 'close'
  if (pMove.visible && Math.hypot(pMove.x - sx, pMove.y - sy) <= threshPx + 4) return 'move'
  if (pRotate.visible && Math.hypot(pRotate.x - sx, pRotate.y - sy) <= threshPx + 4) return 'rotate'
  if (tool.kind === 'protractor' && pTipArm.visible && Math.hypot(pTipArm.x - sx, pTipArm.y - sy) <= threshPx + 2) return 'arm'
  if (pTip0.visible && Math.hypot(pTip0.x - sx, pTip0.y - sy) <= threshPx + 2) {
    return tool.kind === 'compass' ? 'rim' : 'end'
  }
  if (pCenter.visible && Math.hypot(pCenter.x - sx, pCenter.y - sy) <= threshPx) return 'center'

  // 2. Bấm vào thân thước (để trượt nguyên cây thước trong mặt phẳng đo)
  if (tool.kind === 'protractor') {
    const poly: { x: number; y: number }[] = []
    const segs = 24
    for (let i = 0; i <= segs; i += 1) {
      const ang = (i / segs) * Math.PI
      const pt = v3Add(geom.center, v3Add(v3Scale(geom.dir0, Math.cos(ang) * tool.size), v3Scale(geom.dir90, Math.sin(ang) * tool.size)))
      const pp = proj(pt)
      if (!pp.visible) return null
      poly.push({ x: pp.x, y: pp.y })
    }
    if (pointInPolygon2D(sx, sy, poly)) return 'body'
  } else if (tool.kind === 'compass') {
    const segs = 32
    let prev = proj(v3Add(geom.center, v3Scale(geom.dir0, tool.size)))
    for (let i = 1; i <= segs; i += 1) {
      const ang = (i / segs) * Math.PI * 2
      const cur = proj(v3Add(geom.center, v3Add(v3Scale(geom.dir0, Math.cos(ang) * tool.size), v3Scale(geom.dir90, Math.sin(ang) * tool.size))))
      if (prev.visible && cur.visible && pointToSegment2D(sx, sy, prev.x, prev.y, cur.x, cur.y) <= 16) return 'body'
      prev = cur
    }
    // Cho phép kéo cả phần tâm/bán kính compa
    if (pCenter.visible && pTip0.visible && pointToSegment2D(sx, sy, pCenter.x, pCenter.y, pTip0.x, pTip0.y) <= 14) return 'body'
  } else if (tool.kind === 'set-square-45' || tool.kind === 'set-square-60') {
    const tri = [geom.center, geom.tip0, geom.tipTop].map(proj)
    if (tri.every((p) => p.visible) && pointInPolygon2D(sx, sy, tri)) return 'body'
  } else {
    const stripW = Math.max(0.48, Math.min(0.84, tool.size * 0.14))
    const corners = [
      geom.center,
      geom.tip0,
      v3Add(geom.tip0, v3Scale(geom.dir90, -stripW)),
      v3Add(geom.center, v3Scale(geom.dir90, -stripW)),
    ].map(proj)
    if (corners.every((p) => p.visible) && pointInPolygon2D(sx, sy, corners)) return 'body'
  }
  return null
}

/**
 * Xây dựng tập thể tích lồi cho mọi khối 3D (đa diện, hình trụ, nón, nón cụt, mặt cầu) trong cảnh
 * để tự động chuyển toàn bộ nét vẽ nằm bên trong khối (hoặc mặt khuất) thành nét đứt chuẩn SGK.
 */
export function collectSolid3DVolumes(state: Space3DState, basis?: CameraBasis): Solid3DVolume[] {
  const cam = state.camera
  const b = basis ?? cameraBasis(cam)
  const ortho = cam.projection === 'ortho'
  const out: Solid3DVolume[] = []

  for (const obj of state.objects) {
    if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      if (mesh.curved) {
        if (mesh.curved.type === 'sphere') {
          out.push({ kind: 'sphere', center: mesh.curved.center, r: mesh.curved.r })
        } else {
          const botCenter = mesh.curved.center
          const topCenter = v3Add(botCenter, v3(0, 0, mesh.curved.h))
          const toCamBot = ortho ? b.camDir : v3Sub(b.camPos, botCenter)
          const toCamTop = ortho ? b.camDir : v3Sub(b.camPos, topCenter)
          const bottomFront = v3Dot(v3(0, 0, -1), toCamBot) > 1e-4
          const topFront = v3Dot(v3(0, 0, 1), toCamTop) > 1e-4
          if (mesh.curved.type === 'cylinder') {
            out.push({
              kind: 'cone-frustum',
              center: botCenter,
              rBottom: mesh.curved.r,
              rTop: mesh.curved.r,
              h: mesh.curved.h,
              bottomFront,
              topFront,
              camPos: b.camPos,
              camDir: b.camDir,
              ortho,
            })
          } else if (mesh.curved.type === 'cone') {
            out.push({
              kind: 'cone-frustum',
              center: botCenter,
              rBottom: mesh.curved.r,
              rTop: 0,
              h: mesh.curved.h,
              bottomFront,
              topFront: false,
              camPos: b.camPos,
              camDir: b.camDir,
              ortho,
            })
          } else {
            out.push({
              kind: 'cone-frustum',
              center: botCenter,
              rBottom: mesh.curved.rBottom,
              rTop: mesh.curved.rTop,
              h: mesh.curved.h,
              bottomFront,
              topFront,
              camPos: b.camPos,
              camDir: b.camDir,
              ortho,
            })
          }
        }
      } else if (mesh.vertices.length >= 4 && mesh.faces.length >= 4) {
        let minX = Infinity
        let minY = Infinity
        let minZ = Infinity
        let maxX = -Infinity
        let maxY = -Infinity
        let maxZ = -Infinity
        for (const p of mesh.vertices) {
          if (p.x < minX) minX = p.x
          if (p.y < minY) minY = p.y
          if (p.z < minZ) minZ = p.z
          if (p.x > maxX) maxX = p.x
          if (p.y > maxY) maxY = p.y
          if (p.z > maxZ) maxZ = p.z
        }
        const planes: { point: Vec3; normal: Vec3; front: boolean }[] = []
        for (const face of mesh.faces) {
          if (face.length < 3) continue
          const va = mesh.vertices[face[0]]
          const vb = mesh.vertices[face[1]]
          const vc = mesh.vertices[face[2]]
          const rawN = v3Cross(v3Sub(vb, va), v3Sub(vc, va))
          const n = v3Norm(rawN)
          let cx = 0
          let cy = 0
          let cz = 0
          for (const idx of face) {
            cx += mesh.vertices[idx].x
            cy += mesh.vertices[idx].y
            cz += mesh.vertices[idx].z
          }
          const fc = v3(cx / face.length, cy / face.length, cz / face.length)
          const toCam = ortho ? b.camDir : v3Sub(b.camPos, fc)
          planes.push({ point: va, normal: n, front: v3Dot(n, toCam) > 1e-4 })
        }
        out.push({
          kind: 'polyhedron',
          planes,
          boundsMin: v3(minX, minY, minZ),
          boundsMax: v3(maxX, maxY, maxZ),
        })
      }
    } else if (obj.kind === 'sphereEq3d') {
      out.push({ kind: 'sphere', center: obj.center, r: obj.radius })
    }
  }

  return out
}

/** Kiểm tra click trúng đối tượng 3D trên màn hình để chọn / xóa. */
export function hitTestSpace3DObject(
  state: Space3DState,
  sx: number,
  sy: number,
  width: number,
  height: number,
  liveTime: number,
  threshPx = 14,
): Space3DObject | null {
  const b = cameraBasis(state.camera)
  const proj = (p: Vec3) => projectPoint3D(p, state.camera, width, height, b)
  for (let i = state.objects.length - 1; i >= 0; i -= 1) {
    const obj = state.objects[i]
    if (obj.kind === 'point3d') {
      const p = proj(obj.pos)
      if (p.visible && Math.hypot(p.x - sx, p.y - sy) <= threshPx) return obj
    } else if (obj.kind === 'segment3d') {
      const a = proj(obj.a)
      const c = proj(obj.b)
      if (a.visible && c.visible && pointToSegment2D(sx, sy, a.x, a.y, c.x, c.y) <= threshPx) return obj
    } else if (obj.kind === 'vector3d') {
      const a = proj(obj.from)
      const c = proj(obj.to)
      if (a.visible && c.visible && pointToSegment2D(sx, sy, a.x, a.y, c.x, c.y) <= threshPx) return obj
    } else if (obj.kind === 'stroke3d') {
      for (let k = 1; k < obj.points.length; k += 1) {
        const a = proj(obj.points[k - 1])
        const c = proj(obj.points[k])
        if (a.visible && c.visible && pointToSegment2D(sx, sy, a.x, a.y, c.x, c.y) <= threshPx) return obj
      }
    } else if (obj.kind === 'polygon3d') {
      const projPts = obj.points.map(proj)
      for (let k = 0; k < projPts.length; k += 1) {
        const a = projPts[k]
        const c = projPts[(k + 1) % projPts.length]
        if (a.visible && c.visible && pointToSegment2D(sx, sy, a.x, a.y, c.x, c.y) <= threshPx) return obj
      }
      if (projPts.length >= 3 && projPts.every((p) => p.visible) && pointInPolygon2D(sx, sy, projPts)) return obj
    } else if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      for (const e of mesh.edges) {
        const a = proj(mesh.vertices[e.a])
        const c = proj(mesh.vertices[e.b])
        if (a.visible && c.visible && pointToSegment2D(sx, sy, a.x, a.y, c.x, c.y) <= threshPx) return obj
      }
      if (mesh.curved) {
        const centerP = proj(mesh.curved.center)
        const rPx = ('r' in mesh.curved ? mesh.curved.r : mesh.curved.rBottom) * centerP.scale
        if (centerP.visible && Math.hypot(centerP.x - sx, centerP.y - sy) <= Math.max(threshPx, rPx)) return obj
      }
    } else if (obj.kind === 'sphereEq3d') {
      const c = proj(obj.center)
      if (c.visible && Math.abs(Math.hypot(c.x - sx, c.y - sy) - obj.radius * c.scale) <= threshPx + 10) return obj
    } else if (obj.kind === 'planeEq3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const corners = planeEqCorners(obj, frame)
      const projCorners = corners.map(proj)
      for (let k = 0; k < projCorners.length; k += 1) {
        const a = projCorners[k]
        const c = projCorners[(k + 1) % projCorners.length]
        if (a.visible && c.visible && pointToSegment2D(sx, sy, a.x, a.y, c.x, c.y) <= threshPx) return obj
      }
      if (projCorners.length >= 3 && projCorners.every((p) => p.visible) && pointInPolygon2D(sx, sy, projCorners)) return obj
    } else if (obj.kind === 'dim3d') {
      if (hitTestDim3DObject(obj, sx, sy, proj, threshPx + 2)) return obj
    } else if (obj.kind === 'surface3d' || obj.kind === 'curve3d' || obj.kind === 'experiment3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const s = space3DFrameScale(frame)
      // Cho phép chọn bằng vùng trung tâm của hệ trục chứa đối tượng
      const originP = proj(framePointToWorld(frame, v3(0, 0, 1.2)))
      if (obj.kind === 'experiment3d') {
        const sc = buildExperiment3DScene(obj, liveTime)
        for (const l of sc.lines) {
          const a = proj(framePointToWorld(frame, l.a))
          const c = proj(framePointToWorld(frame, l.b))
          if (a.visible && c.visible && pointToSegment2D(sx, sy, a.x, a.y, c.x, c.y) <= threshPx) return obj
        }
        for (const sp of sc.spheres) {
          const p = proj(framePointToWorld(frame, sp.pos))
          if (p.visible && Math.hypot(p.x - sx, p.y - sy) <= Math.max(threshPx, sp.radius * s * p.scale)) return obj
        }
      } else if (originP.visible && Math.hypot(originP.x - sx, originP.y - sy) <= 95 * s) {
        return obj
      }
    }
  }
  return null
}

function planeEqCorners(obj: Space3DPlaneEqObject, frame?: Space3DFrame): Vec3[] {
  const nRaw = v3(obj.a, obj.b, obj.c)
  const lenSq = obj.a * obj.a + obj.b * obj.b + obj.c * obj.c
  if (lenSq < 1e-8) return []
  const n = v3Norm(nRaw)
  const p0Local = v3Scale(nRaw, -obj.d / lenSq)
  const ref = Math.abs(n.z) < 0.9 ? v3(0, 0, 1) : v3(1, 0, 0)
  const u = v3Norm(v3Cross(ref, n))
  const w = v3Cross(n, u)
  const r = obj.span
  const localCorners = [
    v3Add(p0Local, v3Add(v3Scale(u, -r), v3Scale(w, -r))),
    v3Add(p0Local, v3Add(v3Scale(u, r), v3Scale(w, -r))),
    v3Add(p0Local, v3Add(v3Scale(u, r), v3Scale(w, r))),
    v3Add(p0Local, v3Add(v3Scale(u, -r), v3Scale(w, r))),
  ]
  return frame ? localCorners.map((pt) => framePointToWorld(frame, pt)) : localCorners
}

function drawGridAndAxes3D(
  ctx: CanvasRenderingContext2D,
  state: Space3DState,
  cam: Space3DCamera,
  w: number,
  h: number,
  b: CameraBasis,
  showWorkplaneHint: boolean,
  selectedFrameId?: string | null,
) {
  const proj = (p: Vec3) => projectPoint3D(p, cam, w, h, b)
  const span = 5
  const frames = getSpace3DFrames(state)
  const activeFrame = getActiveSpace3DFrame(state)
  const multiFrame = frames.length > 1

  // Vẽ các hệ trục từ xa đến gần để nhãn & trục gần luôn nổi rõ
  const sortedFrames = frames
    .slice()
    .sort((fa, fb) => v3Dist(b.camPos, fb.origin) - v3Dist(b.camPos, fa.origin))

  for (const frame of sortedFrames) {
    const o = frame.origin
    const isActive = frame.id === activeFrame.id
    const isSelectedFrame = Boolean(selectedFrameId && frame.id === selectedFrameId)
    const labels = space3DFrameAxisLabels(frame.label)
    const showGrid = space3DFrameShowGrid(state, frame)
    const showAxes = space3DFrameShowAxes(state, frame)
    const fp = (local: Vec3) => framePointToWorld(frame, local)

    // 1. Lưới mặt phẳng đáy (Oxy) z = o.z
    if (showGrid) {
      if (multiFrame || isSelectedFrame) {
        const floorCorners = [
          proj(fp(v3(-span, -span, 0))),
          proj(fp(v3(span, -span, 0))),
          proj(fp(v3(span, span, 0))),
          proj(fp(v3(-span, span, 0))),
        ]
        if (floorCorners.every((p) => p.visible)) {
          ctx.save()
          ctx.fillStyle = isSelectedFrame
            ? 'rgba(249,115,22,0.13)'
            : isActive
              ? 'rgba(249,115,22,0.065)'
              : 'rgba(148,163,184,0.03)'
          ctx.strokeStyle = isSelectedFrame
            ? '#ea580c'
            : isActive
              ? 'rgba(234,88,12,0.72)'
              : 'rgba(148,163,184,0.35)'
          ctx.lineWidth = isSelectedFrame ? 2.6 : isActive ? 2.0 : 1.0
          ctx.beginPath()
          ctx.moveTo(floorCorners[0].x, floorCorners[0].y)
          for (let k = 1; k < 4; k += 1) ctx.lineTo(floorCorners[k].x, floorCorners[k].y)
          ctx.closePath()
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        }
      }

      ctx.save()
      const gridAlpha = isSelectedFrame ? 0.34 : isActive ? 0.34 : 0.22
      const majorAlpha = isSelectedFrame ? 0.48 : isActive ? 0.38 : 0.28
      for (let i = -span; i <= span; i += 1) {
        const major = i === 0
        ctx.strokeStyle = isSelectedFrame
          ? major
            ? `rgba(234,88,12,${majorAlpha})`
            : `rgba(249,115,22,${gridAlpha})`
          : major
            ? `rgba(100,116,139,${majorAlpha})`
            : `rgba(148,163,184,${gridAlpha})`
        ctx.lineWidth = major ? 1.25 : 0.9
        const a1 = proj(fp(v3(i, -span, 0)))
        const b1 = proj(fp(v3(i, span, 0)))
        if (a1.visible && b1.visible) {
          ctx.beginPath()
          ctx.moveTo(a1.x, a1.y)
          ctx.lineTo(b1.x, b1.y)
          ctx.stroke()
        }
        const a2 = proj(fp(v3(-span, i, 0)))
        const b2 = proj(fp(v3(span, i, 0)))
        if (a2.visible && b2.visible) {
          ctx.beginPath()
          ctx.moveTo(a2.x, a2.y)
          ctx.lineTo(b2.x, b2.y)
          ctx.stroke()
        }
      }
      ctx.restore()
    }

    // 2. Hệ trục Oxyz tay phải chuẩn SGK (khi đang chọn sẽ đổi sang màu cam nổi bật toàn bộ 3 tia trục)
    if (showAxes) {
      const axisLen = 5.4
      const selectedAxisColor = '#ea580c'
      const axes: { neg: Vec3; pos: Vec3; color: string; label: string; tickDir: Vec3; axisKey: 'x' | 'y' | 'z' }[] = [
        { neg: v3(-4.2, 0, 0), pos: v3(axisLen, 0, 0), color: isSelectedFrame ? selectedAxisColor : '#dc2626', label: labels.x, tickDir: v3(0, 0.12, 0), axisKey: 'x' },
        { neg: v3(0, -4.2, 0), pos: v3(0, axisLen, 0), color: isSelectedFrame ? selectedAxisColor : '#16a34a', label: labels.y, tickDir: v3(0.12, 0, 0), axisKey: 'y' },
        { neg: v3(0, 0, -1.6), pos: v3(0, 0, axisLen), color: isSelectedFrame ? selectedAxisColor : '#2563eb', label: labels.z, tickDir: v3(0.12, 0, 0), axisKey: 'z' },
      ]
      const oP = proj(o)
      for (const ax of axes) {
        const pNeg = proj(fp(ax.neg))
        const pPos = proj(fp(ax.pos))
        if (pNeg.visible && oP.visible) {
          ctx.save()
          ctx.strokeStyle = hexToRgba(ax.color, isSelectedFrame ? 0.68 : isActive ? 0.35 : 0.22)
          ctx.lineWidth = isSelectedFrame ? 1.8 : isActive ? 1.2 : 1.0
          ctx.setLineDash([4, 4])
          ctx.beginPath()
          ctx.moveTo(pNeg.x, pNeg.y)
          ctx.lineTo(oP.x, oP.y)
          ctx.stroke()
          ctx.restore()
        }
        if (oP.visible && pPos.visible) {
          ctx.save()
          if (isSelectedFrame) {
            ctx.shadowColor = 'rgba(249,115,22,0.58)'
            ctx.shadowBlur = 8
          }
          drawArrow2D(
            ctx,
            oP.x,
            oP.y,
            pPos.x,
            pPos.y,
            isSelectedFrame ? selectedAxisColor : isActive ? ax.color : hexToRgba(ax.color, 0.65),
            isSelectedFrame ? 3.0 : isActive ? 1.9 : 1.5,
          )
          ctx.restore()
          const labelPt = proj(fp(v3Scale(ax.pos, 1.07)))
          if (labelPt.visible) drawHaloText(ctx, ax.label, labelPt.x, labelPt.y, isSelectedFrame ? '#c2410c' : ax.color, isSelectedFrame ? 15 : isActive ? 14 : 12, true)
        }
        // Vạch chia số trên nhánh dương 1..4 (hiển thị đầy đủ trên hệ trục đang chọn)
        if (isSelectedFrame || isActive || cam.zoom >= 40) {
          for (let n = 1; n <= 4; n += 1) {
            const rel = ax.axisKey === 'x' ? v3(n, 0, 0) : ax.axisKey === 'y' ? v3(0, n, 0) : v3(0, 0, n)
            const pTickA = proj(fp(v3Sub(rel, ax.tickDir)))
            const pTickB = proj(fp(v3Add(rel, ax.tickDir)))
            if (pTickA.visible && pTickB.visible) {
              ctx.save()
              ctx.strokeStyle = hexToRgba(ax.color, isSelectedFrame ? 0.92 : isActive ? 0.7 : 0.42)
              ctx.lineWidth = isSelectedFrame ? 1.7 : 1.2
              ctx.beginPath()
              ctx.moveTo(pTickA.x, pTickA.y)
              ctx.lineTo(pTickB.x, pTickB.y)
              ctx.stroke()
              ctx.restore()
              if ((isSelectedFrame || isActive) && cam.zoom >= 32) {
                const numP = proj(fp(v3Add(rel, v3Scale(ax.tickDir, 2.2))))
                if (numP.visible) drawHaloText(ctx, String(n), numP.x, numP.y, isSelectedFrame ? '#c2410c' : '#64748b', 10, isSelectedFrame)
              }
            }
          }
        }
      }
      if (oP.visible) {
        if (isSelectedFrame) {
          ctx.save()
          ctx.fillStyle = 'rgba(249,115,22,0.22)'
          ctx.strokeStyle = '#ea580c'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(oP.x, oP.y, 7.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        }
        drawHaloText(ctx, labels.o, oP.x - 10, oP.y + 11, isSelectedFrame ? '#c2410c' : isActive ? '#0f172a' : '#475569', isSelectedFrame ? 13 : isActive ? 12 : 11, true)
      }
    }
  }

  // 3. Khung gợi ý mặt phẳng vẽ hiện hành quanh hệ trục đang chọn
  if (showWorkplaneHint && state.workplane !== 'view') {
    const ao = activeFrame.origin
    const activeScale = space3DFrameScale(activeFrame)
    const wp = workplanePlane(state.workplane, state.workplaneOffset, cam, b, ao)
    const r = 4 * activeScale
    let corners: Vec3[] = []
    if (state.workplane === 'xy') {
      corners = [
        v3(ao.x - r, ao.y - r, wp.point.z),
        v3(ao.x + r, ao.y - r, wp.point.z),
        v3(ao.x + r, ao.y + r, wp.point.z),
        v3(ao.x - r, ao.y + r, wp.point.z),
      ]
    } else if (state.workplane === 'xz') {
      corners = [
        v3(ao.x - r, wp.point.y, ao.z - 1 * activeScale),
        v3(ao.x + r, wp.point.y, ao.z - 1 * activeScale),
        v3(ao.x + r, wp.point.y, ao.z + r + 1 * activeScale),
        v3(ao.x - r, wp.point.y, ao.z + r + 1 * activeScale),
      ]
    } else {
      corners = [
        v3(wp.point.x, ao.y - r, ao.z - 1 * activeScale),
        v3(wp.point.x, ao.y + r, ao.z - 1 * activeScale),
        v3(wp.point.x, ao.y + r, ao.z + r + 1 * activeScale),
        v3(wp.point.x, ao.y - r, ao.z + r + 1 * activeScale),
      ]
    }
    const pts = corners.map(proj)
    if (pts.every((p) => p.visible)) {
      ctx.save()
      ctx.fillStyle = state.workplane === 'xy'
        ? 'rgba(14, 165, 233, 0.055)'
        : state.workplane === 'xz'
          ? 'rgba(22, 163, 74, 0.06)'
          : 'rgba(220, 38, 38, 0.06)'
      ctx.strokeStyle = state.workplane === 'xy'
        ? 'rgba(14, 165, 233, 0.4)'
        : state.workplane === 'xz'
          ? 'rgba(22, 163, 74, 0.4)'
          : 'rgba(220, 38, 38, 0.4)'
      ctx.lineWidth = 1.2
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }
}

function enqueueFace(
  queue: DrawItem[],
  points3D: Vec3[],
  fill: string,
  opacity: number,
  stroke: string | undefined,
  lineWidth: number,
  cam: Space3DCamera,
  w: number,
  h: number,
  b: CameraBasis,
  lightDir: Vec3,
) {
  if (points3D.length < 3) return
  const projected = points3D.map((p) => projectPoint3D(p, cam, w, h, b))
  if (projected.some((p) => !p.visible)) return
  let avgDepth = 0
  for (const p of projected) avgDepth += p.depth
  avgDepth /= projected.length

  const n = v3Norm(v3Cross(v3Sub(points3D[1], points3D[0]), v3Sub(points3D[2], points3D[0])))
  const shade = 0.72 + 0.34 * Math.abs(v3Dot(n, lightDir))

  queue.push({
    depth: avgDepth + 0.02,
    draw: (ctx) => {
      ctx.save()
      ctx.fillStyle = shadeHex(fill, shade, opacity)
      ctx.beginPath()
      ctx.moveTo(projected[0].x, projected[0].y)
      for (let i = 1; i < projected.length; i += 1) ctx.lineTo(projected[i].x, projected[i].y)
      ctx.closePath()
      if (opacity > 0.005) ctx.fill()
      if (stroke) {
        ctx.strokeStyle = stroke
        ctx.lineWidth = lineWidth
        ctx.lineJoin = 'round'
        ctx.stroke()
      }
      ctx.restore()
    },
  })
}

function enqueueLine(
  queue: DrawItem[],
  a: Vec3,
  bPt: Vec3,
  color: string,
  width: number,
  dashed: boolean,
  cam: Space3DCamera,
  w: number,
  h: number,
  basis: CameraBasis,
  depthBias = 0,
  glowColor?: string,
) {
  const pa = projectPoint3D(a, cam, w, h, basis)
  const pb = projectPoint3D(bPt, cam, w, h, basis)
  if (!pa.visible || !pb.visible) return
  queue.push({
    depth: (pa.depth + pb.depth) * 0.5 + depthBias,
    draw: (ctx) => {
      ctx.save()
      if (glowColor) {
        ctx.shadowColor = glowColor
        ctx.shadowBlur = 7
      }
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.setLineDash(dashed ? [7, 5] : [])
      ctx.beginPath()
      ctx.moveTo(pa.x, pa.y)
      ctx.lineTo(pb.x, pb.y)
      ctx.stroke()
      ctx.restore()
    },
  })
}

/** Đưa đoạn thẳng vào hàng đợi vẽ, tự động chuyển phần nằm bên trong khối 3D thành nét đứt. */
function enqueueSolidAwareLine(
  queue: DrawItem[],
  a: Vec3,
  bPt: Vec3,
  color: string,
  width: number,
  forceDashed: boolean,
  solidVolumes: readonly Solid3DVolume[],
  cam: Space3DCamera,
  w: number,
  h: number,
  basis: CameraBasis,
  depthBias = 0,
  glowColor?: string,
) {
  if (forceDashed || solidVolumes.length === 0) {
    enqueueLine(queue, a, bPt, color, width, forceDashed, cam, w, h, basis, depthBias, glowColor)
    return
  }
  const pieces = splitSegmentBySolids3D(a, bPt, solidVolumes)
  for (const piece of pieces) {
    enqueueLine(
      queue,
      piece.a,
      piece.b,
      color,
      piece.insideSolid ? Math.max(1.5, width * 0.92) : width,
      piece.insideSolid,
      cam,
      w,
      h,
      basis,
      piece.insideSolid ? depthBias + 0.015 : depthBias,
      glowColor,
    )
  }
}

/**
 * Gom các đoạn liên tiếp cùng trạng thái trong/ngoài khối thành chuỗi polyline liền mạch
 * để nét đứt [7, 5] trên nét bút tay 3D và đường cong 3D hiển thị đều đặn, không bị nối kín.
 */
function splitPolylineRunsBySolids(
  points: readonly Vec3[],
  forceDashed: boolean,
  solidVolumes: readonly Solid3DVolume[],
): { points: Vec3[]; dashed: boolean }[] {
  if (points.length < 2) return []
  if (forceDashed || solidVolumes.length === 0) {
    return [{ points: points.slice(), dashed: forceDashed }]
  }
  const runs: { points: Vec3[]; dashed: boolean }[] = []
  for (let i = 1; i < points.length; i += 1) {
    const pieces = splitSegmentBySolids3D(points[i - 1], points[i], solidVolumes)
    for (const pc of pieces) {
      const last = runs[runs.length - 1]
      if (last && last.dashed === pc.insideSolid && v3Dist(last.points[last.points.length - 1], pc.a) < 1e-3) {
        last.points.push(pc.b)
      } else {
        runs.push({ points: [pc.a, pc.b], dashed: pc.insideSolid })
      }
    }
  }
  return runs
}

function enqueueSolidAwarePolyline(
  queue: DrawItem[],
  points: readonly Vec3[],
  color: string,
  width: number,
  forceDashed: boolean,
  solidVolumes: readonly Solid3DVolume[],
  cam: Space3DCamera,
  w: number,
  h: number,
  basis: CameraBasis,
  depthBias = 0,
  glowColor?: string,
) {
  const runs = splitPolylineRunsBySolids(points, forceDashed, solidVolumes)
  for (const run of runs) {
    const projPts = run.points.map((pt) => projectPoint3D(pt, cam, w, h, basis)).filter((p) => p.visible)
    if (projPts.length < 2) continue
    let avgDepth = 0
    for (const p of projPts) avgDepth += p.depth
    avgDepth /= projPts.length
    const lineW = run.dashed ? Math.max(1.5, width * 0.92) : width
    queue.push({
      depth: avgDepth + (run.dashed ? depthBias + 0.015 : depthBias),
      draw: (ctx) => {
        ctx.save()
        if (glowColor) {
          ctx.shadowColor = glowColor
          ctx.shadowBlur = 7
        }
        ctx.strokeStyle = color
        ctx.lineWidth = lineW
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.setLineDash(run.dashed ? [7, 5] : [])
        ctx.beginPath()
        ctx.moveTo(projPts[0].x, projPts[0].y)
        for (let i = 1; i < projPts.length; i += 1) ctx.lineTo(projPts[i].x, projPts[i].y)
        ctx.stroke()
        ctx.restore()
      },
    })
  }
}

function enqueueCurvedSolid(
  queue: DrawItem[],
  curved: NonNullable<ReturnType<typeof buildSolid3DMesh>['curved']>,
  color: string,
  fill: string,
  opacity: number,
  wireframe: boolean,
  showHiddenDashed: boolean,
  cam: Space3DCamera,
  w: number,
  h: number,
  b: CameraBasis,
  isSelected = false,
) {
  const steps = 40
  const horizRight = v3Norm(v3(b.right.x, b.right.y, 0))
  const horizCam = v3Norm(v3(b.camDir.x, b.camDir.y, 0))
  const edgeFrontW = isSelected ? 3.1 : 2.2
  const edgeBackW = isSelected ? 2.1 : 1.6
  const glow = isSelected ? 'rgba(249,115,22,0.52)' : undefined

  const pushCircleRing = (center: Vec3, r: number, splitHidden: boolean) => {
    for (let i = 0; i < steps; i += 1) {
      const t0 = (i / steps) * Math.PI * 2
      const t1 = ((i + 1) / steps) * Math.PI * 2
      const p0 = v3Add(center, v3(r * Math.cos(t0), r * Math.sin(t0), 0))
      const p1 = v3Add(center, v3(r * Math.cos(t1), r * Math.sin(t1), 0))
      const midDir = v3(Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2), 0)
      const isBack = splitHidden && showHiddenDashed && v3Dot(midDir, horizCam) < -0.02
      enqueueLine(queue, p0, p1, color, isBack ? edgeBackW : edgeFrontW, isBack, cam, w, h, b, -0.01, glow)
    }
  }

  if (curved.type === 'sphere') {
    const cP = projectPoint3D(curved.center, cam, w, h, b)
    if (!cP.visible) return
    const rPx = curved.r * cP.scale
    // Mặt cầu bóng mờ
    if (!wireframe) {
      queue.push({
        depth: cP.depth + 0.05,
        draw: (ctx) => {
          ctx.save()
          const grad = ctx.createRadialGradient(
            cP.x - rPx * 0.3,
            cP.y - rPx * 0.3,
            rPx * 0.1,
            cP.x,
            cP.y,
            rPx,
          )
          grad.addColorStop(0, hexToRgba('#ffffff', Math.min(0.45, opacity + 0.18)))
          grad.addColorStop(0.55, hexToRgba(fill, opacity))
          grad.addColorStop(1, shadeHex(fill, 0.55, opacity + 0.12))
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(cP.x, cP.y, rPx, 0, Math.PI * 2)
          ctx.fill()
          if (glow) {
            ctx.shadowColor = glow
            ctx.shadowBlur = 7
          }
          ctx.strokeStyle = color
          ctx.lineWidth = edgeFrontW
          ctx.stroke()
          ctx.restore()
        },
      })
    } else {
      queue.push({
        depth: cP.depth,
        draw: (ctx) => {
          ctx.save()
          if (glow) {
            ctx.shadowColor = glow
            ctx.shadowBlur = 7
          }
          ctx.strokeStyle = color
          ctx.lineWidth = edgeFrontW
          ctx.beginPath()
          ctx.arc(cP.x, cP.y, rPx, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        },
      })
    }
    // Đường xích đạo & kinh tuyến gốc (nửa sau nét đứt, nửa trước nét liền)
    pushCircleRing(curved.center, curved.r, true)
    for (let i = 0; i < steps; i += 1) {
      const t0 = (i / steps) * Math.PI * 2
      const t1 = ((i + 1) / steps) * Math.PI * 2
      const p0 = v3Add(curved.center, v3(curved.r * Math.cos(t0), 0, curved.r * Math.sin(t0)))
      const p1 = v3Add(curved.center, v3(curved.r * Math.cos(t1), 0, curved.r * Math.sin(t1)))
      const mid = v3Mid(p0, p1)
      const isBack = showHiddenDashed && v3Dot(v3Sub(mid, curved.center), b.camDir) < -0.02
      enqueueLine(queue, p0, p1, hexToRgba(color, 0.72), isBack ? 1.2 : 1.5, isBack, cam, w, h, b, -0.01)
    }
    return
  }

  const botCenter = curved.center
  const topCenter = v3Add(curved.center, v3(0, 0, curved.h))
  const camAbove = b.camDir.z >= 0

  if (curved.type === 'cylinder') {
    if (!wireframe) {
      const wallSegs = 20
      for (let i = 0; i < wallSegs; i += 1) {
        const a0 = (i / wallSegs) * Math.PI * 2
        const a1 = ((i + 1) / wallSegs) * Math.PI * 2
        const p0 = v3Add(botCenter, v3(curved.r * Math.cos(a0), curved.r * Math.sin(a0), 0))
        const p1 = v3Add(botCenter, v3(curved.r * Math.cos(a1), curved.r * Math.sin(a1), 0))
        const p2 = v3Add(topCenter, v3(curved.r * Math.cos(a1), curved.r * Math.sin(a1), 0))
        const p3 = v3Add(topCenter, v3(curved.r * Math.cos(a0), curved.r * Math.sin(a0), 0))
        enqueueFace(queue, [p0, p1, p2, p3], fill, opacity, undefined, 0, cam, w, h, b, v3Norm(v3(0.4, 0.5, 0.8)))
      }
    }
    pushCircleRing(botCenter, curved.r, camAbove)
    pushCircleRing(topCenter, curved.r, !camAbove)
    // 2 đường sinh biên luôn bám theo góc nhìn
    const leftBot = v3Sub(botCenter, v3Scale(horizRight, curved.r))
    const rightBot = v3Add(botCenter, v3Scale(horizRight, curved.r))
    const leftTop = v3Sub(topCenter, v3Scale(horizRight, curved.r))
    const rightTop = v3Add(topCenter, v3Scale(horizRight, curved.r))
    enqueueLine(queue, leftBot, leftTop, color, edgeFrontW, false, cam, w, h, b, -0.02, glow)
    enqueueLine(queue, rightBot, rightTop, color, edgeFrontW, false, cam, w, h, b, -0.02, glow)
    return
  }

  if (curved.type === 'cone') {
    if (!wireframe) {
      const wallSegs = 20
      for (let i = 0; i < wallSegs; i += 1) {
        const a0 = (i / wallSegs) * Math.PI * 2
        const a1 = ((i + 1) / wallSegs) * Math.PI * 2
        const p0 = v3Add(botCenter, v3(curved.r * Math.cos(a0), curved.r * Math.sin(a0), 0))
        const p1 = v3Add(botCenter, v3(curved.r * Math.cos(a1), curved.r * Math.sin(a1), 0))
        enqueueFace(queue, [p0, p1, topCenter], fill, opacity, undefined, 0, cam, w, h, b, v3Norm(v3(0.4, 0.5, 0.8)))
      }
    }
    pushCircleRing(botCenter, curved.r, camAbove)
    const leftBot = v3Sub(botCenter, v3Scale(horizRight, curved.r))
    const rightBot = v3Add(botCenter, v3Scale(horizRight, curved.r))
    enqueueLine(queue, leftBot, topCenter, color, edgeFrontW, false, cam, w, h, b, -0.02, glow)
    enqueueLine(queue, rightBot, topCenter, color, edgeFrontW, false, cam, w, h, b, -0.02, glow)
    return
  }

  // cone-frustum
  if (!wireframe) {
    const wallSegs = 20
    for (let i = 0; i < wallSegs; i += 1) {
      const a0 = (i / wallSegs) * Math.PI * 2
      const a1 = ((i + 1) / wallSegs) * Math.PI * 2
      const p0 = v3Add(botCenter, v3(curved.rBottom * Math.cos(a0), curved.rBottom * Math.sin(a0), 0))
      const p1 = v3Add(botCenter, v3(curved.rBottom * Math.cos(a1), curved.rBottom * Math.sin(a1), 0))
      const p2 = v3Add(topCenter, v3(curved.rTop * Math.cos(a1), curved.rTop * Math.sin(a1), 0))
      const p3 = v3Add(topCenter, v3(curved.rTop * Math.cos(a0), curved.rTop * Math.sin(a0), 0))
      enqueueFace(queue, [p0, p1, p2, p3], fill, opacity, undefined, 0, cam, w, h, b, v3Norm(v3(0.4, 0.5, 0.8)))
    }
  }
  pushCircleRing(botCenter, curved.rBottom, camAbove)
  pushCircleRing(topCenter, curved.rTop, !camAbove)
  enqueueLine(
    queue,
    v3Sub(botCenter, v3Scale(horizRight, curved.rBottom)),
    v3Sub(topCenter, v3Scale(horizRight, curved.rTop)),
    color,
    edgeFrontW,
    false,
    cam,
    w,
    h,
    b,
    -0.02,
    glow,
  )
  enqueueLine(
    queue,
    v3Add(botCenter, v3Scale(horizRight, curved.rBottom)),
    v3Add(topCenter, v3Scale(horizRight, curved.rTop)),
    color,
    edgeFrontW,
    false,
    cam,
    w,
    h,
    b,
    -0.02,
    glow,
  )
}

function enqueueSurface3D(
  queue: DrawItem[],
  obj: Space3DSurfaceObject,
  frame: Space3DFrame,
  cam: Space3DCamera,
  w: number,
  h: number,
  b: CameraBasis,
  lightDir: Vec3,
  isSelected = false,
) {
  const parsed = parseMathExpr(obj.expr)
  if (!parsed) return
  const N = 18
  const span = obj.span
  const grid: (Vec3 | null)[][] = []
  let zMin = Infinity
  let zMax = -Infinity
  const s = space3DFrameScale(frame)
  for (let j = 0; j <= N; j += 1) {
    const row: (Vec3 | null)[] = []
    const y = -span + (2 * span * j) / N
    for (let i = 0; i <= N; i += 1) {
      const x = -span + (2 * span * i) / N
      const z = evalMathExpr(parsed, { x, y, pi: Math.PI, e: Math.E })
      if (z == null || !Number.isFinite(z) || Math.abs(z) > 12) {
        row.push(null)
        continue
      }
      zMin = Math.min(zMin, z)
      zMax = Math.max(zMax, z)
      row.push(framePointToWorld(frame, v3(x, y, z)))
    }
    grid.push(row)
  }
  const zRange = Math.max(0.01, zMax - zMin)
  for (let j = 0; j < N; j += 1) {
    for (let i = 0; i < N; i += 1) {
      const a = grid[j][i]
      const c = grid[j][i + 1]
      const d = grid[j + 1][i + 1]
      const e = grid[j + 1][i]
      if (!a || !c || !d || !e) continue
      const avgZ = ((a.z + c.z + d.z + e.z) / 4 - frame.origin.z) / s
      const fill = isSelected ? '#fb923c' : heightRampColor((avgZ - zMin) / zRange)
      enqueueFace(
        queue,
        [a, c, d, e],
        fill,
        isSelected ? Math.min(0.82, obj.opacity + 0.1) : obj.opacity,
        isSelected ? 'rgba(234,88,12,0.75)' : obj.wireframe ? 'rgba(15,23,42,0.22)' : undefined,
        isSelected ? 1.15 : 0.75,
        cam,
        w,
        h,
        b,
        lightDir,
      )
    }
  }
}

const RULER_PLASTIC_FILL = 'rgba(125, 211, 252, 0.38)'
const RULER_PLASTIC_STROKE = '#0284c7'
const RULER_PLASTIC_INK = '#075985'
const RULER_PLASTIC_SHEEN = 'rgba(255, 255, 255, 0.72)'

function drawMeasureOrigin2D(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3.4
  ctx.beginPath()
  ctx.moveTo(x - 9, y)
  ctx.lineTo(x + 9, y)
  ctx.moveTo(x, y - 9)
  ctx.lineTo(x, y + 9)
  ctx.stroke()

  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x - 9, y)
  ctx.lineTo(x + 9, y)
  ctx.moveTo(x, y - 9)
  ctx.lineTo(x, y + 9)
  ctx.stroke()

  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(x, y, 2.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawRotatePivot2D(
  ctx: CanvasRenderingContext2D,
  stem: { x: number; y: number; visible: boolean },
  pivot: { x: number; y: number; visible: boolean },
  isActive: boolean,
) {
  if (!pivot.visible) return
  ctx.save()
  if (stem.visible) {
    ctx.strokeStyle = RULER_PLASTIC_STROKE
    ctx.lineWidth = 1.35
    ctx.beginPath()
    ctx.moveTo(stem.x, stem.y)
    ctx.lineTo(pivot.x, pivot.y)
    ctx.stroke()
  }
  ctx.translate(pivot.x, pivot.y)
  if (isActive) {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.24)'
    ctx.beginPath()
    ctx.arc(0, 0, 17, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = isActive ? '#ea580c' : RULER_PLASTIC_STROKE
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Vòng mũi tên xoay giống hệt RotatePivot bảng phẳng 2D
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 4.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, 0, 13, 0.95, Math.PI * 2 - 0.5)
  ctx.stroke()

  ctx.strokeStyle = isActive ? '#c2410c' : RULER_PLASTIC_INK
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(0, 0, 13, 0.95, Math.PI * 2 - 0.5)
  ctx.stroke()

  ctx.fillStyle = isActive ? '#c2410c' : RULER_PLASTIC_INK
  ctx.beginPath()
  ctx.moveTo(7.4, -5)
  ctx.lineTo(15.7, 0.1)
  ctx.lineTo(15.4, -9.6)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawMoveHandle2D(
  ctx: CanvasRenderingContext2D,
  stem: { x: number; y: number; visible: boolean },
  pos: { x: number; y: number; visible: boolean },
  isActive: boolean,
) {
  if (!pos.visible) return
  const stroke = isActive ? '#ea580c' : RULER_PLASTIC_STROKE
  const ink = isActive ? '#c2410c' : RULER_PLASTIC_INK
  ctx.save()
  if (stem.visible) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.35
    ctx.beginPath()
    ctx.moveTo(stem.x, stem.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.stroke()
  }
  ctx.translate(pos.x, pos.y)
  if (isActive) {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.24)'
    ctx.beginPath()
    ctx.arc(0, 0, 17, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = isActive ? '#fff7ed' : '#ffffff'
  ctx.strokeStyle = stroke
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 12.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Hai mũi tên giao nhau chỉ 4 hướng (↑ ↓ ← →)
  ctx.strokeStyle = ink
  ctx.lineWidth = 1.9
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -7.8)
  ctx.lineTo(0, 7.8)
  ctx.moveTo(-7.8, 0)
  ctx.lineTo(7.8, 0)
  // 4 đầu mũi tên
  ctx.moveTo(-2.7, -5.0)
  ctx.lineTo(0, -7.8)
  ctx.lineTo(2.7, -5.0)
  ctx.moveTo(-2.7, 5.0)
  ctx.lineTo(0, 7.8)
  ctx.lineTo(2.7, 5.0)
  ctx.moveTo(-5.0, -2.7)
  ctx.lineTo(-7.8, 0)
  ctx.lineTo(-5.0, 2.7)
  ctx.moveTo(5.0, -2.7)
  ctx.lineTo(7.8, 0)
  ctx.lineTo(5.0, 2.7)
  ctx.stroke()
  ctx.restore()
}

function drawCloseRuler2D(
  ctx: CanvasRenderingContext2D,
  p: { x: number; y: number; visible: boolean },
  isActive: boolean,
) {
  if (!p.visible) return
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.fillStyle = isActive ? '#fee2e2' : '#ffffff'
  ctx.strokeStyle = '#b91c1c'
  ctx.lineWidth = 1.75
  ctx.beginPath()
  ctx.arc(0, 0, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = '#b91c1c'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-3.6, -3.6)
  ctx.lineTo(3.6, 3.6)
  ctx.moveTo(3.6, -3.6)
  ctx.lineTo(-3.6, 3.6)
  ctx.stroke()
  ctx.restore()
}

function drawRulerHandleDot2D(
  ctx: CanvasRenderingContext2D,
  p: { x: number; y: number; visible: boolean },
  isActive: boolean,
  accent?: string,
) {
  if (!p.visible) return
  const stroke = isActive ? '#ea580c' : accent ?? RULER_PLASTIC_STROKE
  ctx.save()
  if (isActive) {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.25)'
    ctx.beginPath()
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = isActive ? '#ffedd5' : '#e0f2fe'
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.75
  ctx.beginPath()
  ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawLinearScale3D(
  ctx: CanvasRenderingContext2D,
  origin: Vec3,
  alongDir: Vec3,
  tickDir: Vec3,
  length: number,
  majorTickLen: number,
  labelOffset: number,
  proj: (p: Vec3) => { x: number; y: number; visible: boolean },
  opts?: { skipZeroLabel?: boolean; maxLabelDist?: number },
) {
  const mmSteps = Math.floor(length * 10 + 1e-4)
  const maxLabelDist = opts?.maxLabelDist ?? length + 1e-4
  for (let k = 0; k <= mmSteps; k += 1) {
    const distVal = k / 10
    if (distVal > length + 1e-4) break
    const isCm = k % 10 === 0
    const isHalf = !isCm && k % 5 === 0
    const tickLen = isCm ? majorTickLen : isHalf ? majorTickLen * 0.62 : majorTickLen * 0.36
    const basePt = v3Add(origin, v3Scale(alongDir, distVal))
    const pa = proj(basePt)
    const pb = proj(v3Add(basePt, v3Scale(tickDir, tickLen)))
    if (pa.visible && pb.visible) {
      ctx.strokeStyle = isCm ? RULER_PLASTIC_INK : isHalf ? 'rgba(7,89,133,0.78)' : 'rgba(7,89,133,0.5)'
      ctx.lineWidth = isCm ? 1.3 : isHalf ? 0.95 : 0.7
      ctx.beginPath()
      ctx.moveTo(pa.x, pa.y)
      ctx.lineTo(pb.x, pb.y)
      ctx.stroke()
    }
    if (isCm && distVal <= maxLabelDist && !(opts?.skipZeroLabel && k === 0)) {
      const pLbl = proj(v3Add(basePt, v3Scale(tickDir, labelOffset)))
      if (pLbl.visible) drawHaloText(ctx, String(k / 10), pLbl.x, pLbl.y, RULER_PLASTIC_INK, 9.5, true)
    }
  }
}

function drawMeasureTool3D(
  ctx: CanvasRenderingContext2D,
  tool: Space3DMeasureTool,
  cam: Space3DCamera,
  w: number,
  h: number,
  b: CameraBasis,
  showHandles: boolean,
  activeHandle?: Space3DMeasureHandle | null,
) {
  const proj = (p: Vec3) => projectPoint3D(p, cam, w, h, b)
  const geom = measureToolGeometry3D(tool)
  const { plane, size } = tool

  // 1. Khung viền nhẹ biểu diễn mặt phẳng đo trong không gian 3D
  const patchR = Math.max(2.6, size * 1.15)
  const patchCorners = [
    plane2DToWorld3D(plane, tool.posU - patchR, tool.posV - patchR),
    plane2DToWorld3D(plane, tool.posU + patchR, tool.posV - patchR),
    plane2DToWorld3D(plane, tool.posU + patchR, tool.posV + patchR),
    plane2DToWorld3D(plane, tool.posU - patchR, tool.posV + patchR),
  ].map(proj)
  if (patchCorners.every((p) => p.visible)) {
    ctx.save()
    ctx.fillStyle = 'rgba(14, 165, 233, 0.055)'
    ctx.strokeStyle = 'rgba(2, 132, 199, 0.36)'
    ctx.lineWidth = 1.15
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.moveTo(patchCorners[0].x, patchCorners[0].y)
    for (let i = 1; i < 4; i += 1) ctx.lineTo(patchCorners[i].x, patchCorners[i].y)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  const pCenter = proj(geom.center)
  const pTip0 = proj(geom.tip0)
  const pRotateStem = proj(geom.rotateStem)
  const pRotatePivot = proj(geom.rotatePivot)
  const pMoveStem = proj(geom.moveStem)
  const pMovePos = proj(geom.movePos)
  const pClose = proj(geom.closePos)

  // 2. Thước đo độ (Protractor) — chia vạch nhỏ nhất 1°, vạch trung 5°, vạch chính & ghi số mỗi 10°
  if (tool.kind === 'protractor') {
    const radius = size
    const arcSteps = 90
    const outerPts: { x: number; y: number; visible: boolean }[] = []
    const sheenPts: { x: number; y: number; visible: boolean }[] = []
    for (let i = 0; i <= arcSteps; i += 1) {
      const ang = (i / arcSteps) * Math.PI
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      const dir = v3Add(v3Scale(geom.dir0, ca), v3Scale(geom.dir90, sa))
      outerPts.push(proj(v3Add(geom.center, v3Scale(dir, radius))))
      sheenPts.push(proj(v3Add(geom.center, v3Scale(dir, radius * 0.97))))
    }
    const pTip180 = proj(geom.tip180)
    const pTipArm = proj(geom.tipArm)

    if (outerPts.every((p) => p.visible) && pCenter.visible) {
      ctx.save()
      // Bán nguyệt nhựa trong suốt xanh dương giống 2D
      ctx.fillStyle = RULER_PLASTIC_FILL
      ctx.strokeStyle = RULER_PLASTIC_STROKE
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.moveTo(outerPts[0].x, outerPts[0].y)
      for (let i = 1; i <= arcSteps; i += 1) ctx.lineTo(outerPts[i].x, outerPts[i].y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Viền sáng nhựa bên trong
      if (sheenPts.every((p) => p.visible)) {
        ctx.strokeStyle = RULER_PLASTIC_SHEEN
        ctx.lineWidth = 1.15
        ctx.beginPath()
        ctx.moveTo(sheenPts[0].x, sheenPts[0].y)
        for (let i = 1; i <= arcSteps; i += 1) ctx.lineTo(sheenPts[i].x, sheenPts[i].y)
        ctx.stroke()
      }

      // Hình quạt đo góc nhẹ giúp nhìn góc đo rõ ràng trong 3D
      const armClamped = Math.max(0, Math.min(180, tool.armDeg))
      const sectorSteps = Math.max(2, Math.round((armClamped / 180) * 44))
      ctx.fillStyle = 'rgba(2, 132, 199, 0.16)'
      ctx.beginPath()
      ctx.moveTo(pCenter.x, pCenter.y)
      for (let i = 0; i <= sectorSteps; i += 1) {
        const ang = ((armClamped * i) / sectorSteps) * (Math.PI / 180)
        const dir = v3Add(v3Scale(geom.dir0, Math.cos(ang)), v3Scale(geom.dir90, Math.sin(ang)))
        const pp = proj(v3Add(geom.center, v3Scale(dir, radius * 0.88)))
        if (pp.visible) ctx.lineTo(pp.x, pp.y)
      }
      ctx.closePath()
      ctx.fill()

      // Vạch chia độ chi tiết: 1° (vạch nhỏ), 5° (vạch vừa), 10° (vạch lớn + ghi số 0, 10, 20, ..., 180)
      for (let deg = 0; deg <= 180; deg += 1) {
        const rad = (deg * Math.PI) / 180
        const dir = v3Add(v3Scale(geom.dir0, Math.cos(rad)), v3Scale(geom.dir90, Math.sin(rad)))
        const isMajor10 = deg % 10 === 0
        const isHalf5 = !isMajor10 && deg % 5 === 0
        const tickIn = isMajor10 ? radius * 0.84 : isHalf5 ? radius * 0.89 : radius * 0.935
        const pa = proj(v3Add(geom.center, v3Scale(dir, tickIn)))
        const pb = proj(v3Add(geom.center, v3Scale(dir, radius)))
        if (pa.visible && pb.visible) {
          ctx.strokeStyle = isMajor10 ? RULER_PLASTIC_INK : isHalf5 ? 'rgba(7,89,133,0.78)' : 'rgba(7,89,133,0.48)'
          ctx.lineWidth = isMajor10 ? 1.3 : isHalf5 ? 0.95 : 0.65
          ctx.beginPath()
          ctx.moveTo(pa.x, pa.y)
          ctx.lineTo(pb.x, pb.y)
          ctx.stroke()
        }
        if (isMajor10) {
          const pLbl = proj(v3Add(geom.center, v3Scale(dir, radius * 0.73)))
          if (pLbl.visible) drawHaloText(ctx, `${deg}`, pLbl.x, pLbl.y, RULER_PLASTIC_INK, 8.8, deg % 30 === 0)
        }
      }

      // Kim đo góc O -> tipArm (giống 2D)
      if (pTipArm.visible) {
        ctx.strokeStyle = RULER_PLASTIC_STROKE
        ctx.lineWidth = 2.0
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(pCenter.x, pCenter.y)
        ctx.lineTo(pTipArm.x, pTipArm.y)
        ctx.stroke()
      }
      if (pTip180.visible && pTip0.visible) {
        ctx.strokeStyle = RULER_PLASTIC_STROKE
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(pTip180.x, pTip180.y)
        ctx.lineTo(pTip0.x, pTip0.y)
        ctx.stroke()
      }
      ctx.restore()

      const degText = Number.isInteger(Math.round(armClamped * 10) / 10)
        ? `${Math.round(armClamped)}°`
        : `${armClamped.toFixed(1)}°`
      const pDegLbl = proj(v3Add(geom.center, v3Scale(geom.dir90, -0.34)))
      if (pDegLbl.visible) drawHaloText(ctx, degText, pDegLbl.x, pDegLbl.y, RULER_PLASTIC_INK, 13, true)

      drawMeasureOrigin2D(ctx, pCenter.x, pCenter.y)
      if (showHandles) {
        drawMoveHandle2D(ctx, pMoveStem, pMovePos, activeHandle === 'move')
        drawRotatePivot2D(ctx, pRotateStem, pRotatePivot, activeHandle === 'rotate')
        drawRulerHandleDot2D(ctx, pTip0, activeHandle === 'end')
        drawRulerHandleDot2D(ctx, pTipArm, activeHandle === 'arm', '#ea580c')
        drawCloseRuler2D(ctx, pClose, activeHandle === 'close')
      }
    }
    return
  }

  // 3. Compa (Compass) — vòng tròn nhựa xanh dương + bán kính giống 2D
  if (tool.kind === 'compass') {
    const segs = 56
    const ringPts: { x: number; y: number; visible: boolean }[] = []
    const sheenPts: { x: number; y: number; visible: boolean }[] = []
    for (let i = 0; i <= segs; i += 1) {
      const ang = (i / segs) * Math.PI * 2
      const dir = v3Add(v3Scale(geom.dir0, Math.cos(ang)), v3Scale(geom.dir90, Math.sin(ang)))
      ringPts.push(proj(v3Add(geom.center, v3Scale(dir, size))))
      sheenPts.push(proj(v3Add(geom.center, v3Scale(dir, Math.max(0.1, size * 0.96)))))
    }
    if (ringPts.every((p) => p.visible) && pCenter.visible) {
      ctx.save()
      ctx.fillStyle = RULER_PLASTIC_FILL
      ctx.strokeStyle = RULER_PLASTIC_STROKE
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.moveTo(ringPts[0].x, ringPts[0].y)
      for (let i = 1; i <= segs; i += 1) ctx.lineTo(ringPts[i].x, ringPts[i].y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      if (sheenPts.every((p) => p.visible)) {
        ctx.strokeStyle = RULER_PLASTIC_SHEEN
        ctx.lineWidth = 1.25
        ctx.beginPath()
        ctx.moveTo(sheenPts[0].x, sheenPts[0].y)
        for (let i = 1; i <= segs; i += 1) ctx.lineTo(sheenPts[i].x, sheenPts[i].y)
        ctx.closePath()
        ctx.stroke()
      }

      if (pTip0.visible) {
        ctx.strokeStyle = RULER_PLASTIC_STROKE
        ctx.lineWidth = 1.7
        ctx.beginPath()
        ctx.moveTo(pCenter.x, pCenter.y)
        ctx.lineTo(pTip0.x, pTip0.y)
        ctx.stroke()
        // Chia vạch 1mm và ghi số mỗi 1cm ngay trên thanh bán kính compa
        drawLinearScale3D(ctx, geom.center, geom.dir0, v3Scale(geom.dir90, -1), size, 0.22, 0.36, proj, {
          skipZeroLabel: true,
        })
      }
      ctx.restore()

      const pLbl = proj(v3Add(geom.center, v3Scale(geom.dir90, 0.34)))
      if (pLbl.visible) drawHaloText(ctx, `R = ${formatSpace3DMeasure(size)}`, pLbl.x, pLbl.y, RULER_PLASTIC_INK, 12.5, true)

      drawMeasureOrigin2D(ctx, pCenter.x, pCenter.y)
      if (showHandles) {
        drawMoveHandle2D(ctx, pMoveStem, pMovePos, activeHandle === 'move')
        drawRotatePivot2D(ctx, pRotateStem, pRotatePivot, activeHandle === 'rotate')
        drawRulerHandleDot2D(ctx, pTip0, activeHandle === 'rim')
        drawCloseRuler2D(ctx, pClose, activeHandle === 'close')
      }
    }
    return
  }

  // 4. Êke 45° & Êke 30°–60° — tam giác vuông nhựa xanh dương giống 2D
  if (tool.kind === 'set-square-45' || tool.kind === 'set-square-60') {
    const shortLen = tool.kind === 'set-square-60' ? size / Math.sqrt(3) : size
    const pTop = proj(geom.tipTop)
    if (pCenter.visible && pTip0.visible && pTop.visible) {
      ctx.save()
      ctx.fillStyle = RULER_PLASTIC_FILL
      ctx.strokeStyle = RULER_PLASTIC_STROKE
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.moveTo(pCenter.x, pCenter.y)
      ctx.lineTo(pTip0.x, pTip0.y)
      ctx.lineTo(pTop.x, pTop.y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Vạch chia 1mm (vạch nhỏ), 5mm (vạch vừa), 1cm (vạch dài + ghi số) trên cả 2 cạnh góc vuông êke
      drawLinearScale3D(ctx, geom.center, geom.dir0, geom.dir90, size, 0.24, 0.38, proj, {
        maxLabelDist: Math.max(0, size - 0.35),
      })
      drawLinearScale3D(ctx, geom.center, geom.dir90, geom.dir0, shortLen, 0.24, 0.38, proj, {
        skipZeroLabel: true,
        maxLabelDist: Math.max(0, shortLen - 0.35),
      })
      ctx.restore()

      const farLabel = tool.kind === 'set-square-60' ? '30°' : '45°'
      const topLabel = tool.kind === 'set-square-60' ? '60°' : '45°'
      const p90 = proj(v3Add(geom.center, v3Add(v3Scale(geom.dir0, 0.56), v3Scale(geom.dir90, 0.52))))
      const pFar = proj(v3Add(geom.center, v3Add(v3Scale(geom.dir0, size * 0.8), v3Scale(geom.dir90, 0.22))))
      const pTopLbl = proj(v3Add(geom.center, v3Add(v3Scale(geom.dir0, 0.24), v3Scale(geom.dir90, shortLen * 0.78))))
      const pVal = proj(v3Add(geom.center, v3Add(v3Scale(geom.dir0, size * 0.42), v3Scale(geom.dir90, shortLen * 0.38))))
      if (p90.visible) drawHaloText(ctx, '90°', p90.x, p90.y, RULER_PLASTIC_INK, 10.5, true)
      if (pFar.visible) drawHaloText(ctx, farLabel, pFar.x, pFar.y, RULER_PLASTIC_INK, 10.5, true)
      if (pTopLbl.visible) drawHaloText(ctx, topLabel, pTopLbl.x, pTopLbl.y, RULER_PLASTIC_INK, 10.5, true)
      if (pVal.visible) drawHaloText(ctx, formatSpace3DMeasure(size), pVal.x, pVal.y, RULER_PLASTIC_INK, 12.5, true)

      drawMeasureOrigin2D(ctx, pCenter.x, pCenter.y)
      if (showHandles) {
        drawMoveHandle2D(ctx, pMoveStem, pMovePos, activeHandle === 'move')
        drawRotatePivot2D(ctx, pRotateStem, pRotatePivot, activeHandle === 'rotate')
        drawRulerHandleDot2D(ctx, pTip0, activeHandle === 'end')
        drawCloseRuler2D(ctx, pClose, activeHandle === 'close')
      }
    }
    return
  }

  // 5. Thước đo chiều dài (Length ruler) — nhựa xanh dương trong suốt giống hệt 2D
  const stripW = Math.max(0.48, Math.min(0.84, size * 0.14))
  const c0 = geom.center
  const c1 = geom.tip0
  const c2 = v3Add(c1, v3Scale(geom.dir90, -stripW))
  const c3 = v3Add(c0, v3Scale(geom.dir90, -stripW))
  const pc = [c0, c1, c2, c3].map(proj)
  if (pc.every((p) => p.visible)) {
    ctx.save()
    ctx.fillStyle = RULER_PLASTIC_FILL
    ctx.strokeStyle = RULER_PLASTIC_STROKE
    ctx.lineWidth = 1.65
    ctx.beginPath()
    ctx.moveTo(pc[0].x, pc[0].y)
    for (let i = 1; i < 4; i += 1) ctx.lineTo(pc[i].x, pc[i].y)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Viền sáng nhựa dọc mép đo
    const sh0 = proj(v3Add(c0, v3Scale(geom.dir90, -0.05)))
    const sh1 = proj(v3Add(c1, v3Scale(geom.dir90, -0.05)))
    if (sh0.visible && sh1.visible) {
      ctx.strokeStyle = RULER_PLASTIC_SHEEN
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.moveTo(sh0.x, sh0.y)
      ctx.lineTo(sh1.x, sh1.y)
      ctx.stroke()
    }

    // Vạch chia tỉ lệ 1mm (0.1), 5mm (0.5), 1cm (1.0 + ghi số) đầy đủ không bỏ vạch
    drawLinearScale3D(ctx, c0, geom.dir0, v3Scale(geom.dir90, -1), size, stripW * 0.46, stripW * 0.76, proj)
    ctx.restore()

    // Số đo độ dài ở phía trên tâm thước (giống hệt 2D)
    const pMidVal = proj(v3Add(c0, v3Add(v3Scale(geom.dir0, size * 0.5), v3Scale(geom.dir90, 0.28))))
    if (pMidVal.visible) drawHaloText(ctx, formatSpace3DMeasure(size), pMidVal.x, pMidVal.y, RULER_PLASTIC_INK, 12.5, true)

    drawMeasureOrigin2D(ctx, pc[0].x, pc[0].y)
    if (showHandles) {
      drawMoveHandle2D(ctx, pMoveStem, pMovePos, activeHandle === 'move')
      drawRotatePivot2D(ctx, pRotateStem, pRotatePivot, activeHandle === 'rotate')
      drawRulerHandleDot2D(ctx, pc[1], activeHandle === 'end')
      drawCloseRuler2D(ctx, pClose, activeHandle === 'close')
    }
  }
}

/* ============================================================================
 * Vẽ kích thước CAD 3D (đồng nhất hoàn toàn với `drawWhiteboardDim` bên bảng 2D)
 * ============================================================================ */

function dimFilledArrow2D(ctx: CanvasRenderingContext2D, tip: { x: number; y: number }, from: { x: number; y: number }) {
  const ang = Math.atan2(tip.y - from.y, tip.x - from.x)
  const len = 10.5
  const spread = 0.4
  ctx.beginPath()
  ctx.moveTo(tip.x, tip.y)
  ctx.lineTo(tip.x - len * Math.cos(ang - spread), tip.y - len * Math.sin(ang - spread))
  ctx.lineTo(tip.x - len * Math.cos(ang + spread), tip.y - len * Math.sin(ang + spread))
  ctx.closePath()
  ctx.fill()
}

function dimExtension2D(ctx: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const len = Math.hypot(dx, dy) || 1
  if (len < 7) return
  const ux = dx / len
  const uy = dy / len
  ctx.beginPath()
  ctx.moveTo(from.x + ux * 4, from.y + uy * 4)
  ctx.lineTo(to.x + ux * 6, to.y + uy * 6)
  ctx.stroke()
}

function dimLineWithArrows2D(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const inset = Math.min(9.5, len * 0.2)
  ctx.beginPath()
  ctx.moveTo(a.x + ux * inset, a.y + uy * inset)
  ctx.lineTo(b.x - ux * inset, b.y - uy * inset)
  ctx.stroke()
  dimFilledArrow2D(ctx, a, { x: a.x + ux * 24, y: a.y + uy * 24 })
  dimFilledArrow2D(ctx, b, { x: b.x - ux * 24, y: b.y - uy * 24 })
}

function dimRotatedText2D(
  ctx: CanvasRenderingContext2D,
  text: string,
  a: { x: number; y: number },
  b: { x: number; y: number },
  color: string,
) {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  let ang = Math.atan2(b.y - a.y, b.x - a.x)
  if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI
  ctx.save()
  ctx.translate(mx, my)
  ctx.rotate(ang)
  ctx.font = '600 13px ui-sans-serif, system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.lineWidth = 3.2
  ctx.strokeStyle = '#f8fafc'
  ctx.strokeText(text, 0, -4)
  ctx.fillStyle = color
  ctx.fillText(text, 0, -4)
  ctx.restore()
}

function drawDim3D(
  ctx: CanvasRenderingContext2D,
  dim: Pick<Space3DDimObject, 'dim' | 'plane' | 'points' | 'color' | 'textOverride'>,
  frameScale: number,
  cam: Space3DCamera,
  w: number,
  h: number,
  b: CameraBasis,
  isSelected = false,
  isDraft = false,
) {
  const text = dim3DLabel(dim, frameScale)
  if (!text || dim.points.length < 2) return
  const proj = (p: Vec3) => projectPoint3D(p, cam, w, h, b)
  const color = isSelected ? '#ea580c' : dim.color

  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = isSelected ? 2.1 : 1.35
  ctx.lineCap = 'butt'
  ctx.setLineDash(isDraft ? [5, 3] : [])
  if (isSelected) {
    ctx.shadowColor = 'rgba(249,115,22,0.5)'
    ctx.shadowBlur = 7
  }

  if (dim.dim === 'linear' && dim.points.length >= 3) {
    const [p1, p2, place] = dim.points
    const horiz = linear3DIsHorizontal(dim.plane, p1, p2, place)
    const aUV = world3DToPlane2D(dim.plane, p1)
    const bUV = world3DToPlane2D(dim.plane, p2)
    const plUV = world3DToPlane2D(dim.plane, place)
    const wA = plane2DToWorld3D(dim.plane, horiz ? aUV.u : plUV.u, horiz ? plUV.v : aUV.v)
    const wB = plane2DToWorld3D(dim.plane, horiz ? bUV.u : plUV.u, horiz ? plUV.v : bUV.v)
    const sp1 = proj(p1)
    const sp2 = proj(p2)
    const sa = proj(wA)
    const sb = proj(wB)
    if (sp1.visible && sp2.visible && sa.visible && sb.visible) {
      dimExtension2D(ctx, sp1, sa)
      dimExtension2D(ctx, sp2, sb)
      dimLineWithArrows2D(ctx, sa, sb)
      dimRotatedText2D(ctx, text, sa, sb, color)
    }
  } else if (dim.dim === 'aligned' && dim.points.length >= 3) {
    const [p1, p2, place] = dim.points
    const off = dim3DSignedOffset(dim.plane, p1, p2, place)
    const aUV = world3DToPlane2D(dim.plane, p1)
    const bUV = world3DToPlane2D(dim.plane, p2)
    const du = bUV.u - aUV.u
    const dv = bUV.v - aUV.v
    const len = Math.hypot(du, dv) || 1
    const nu = -dv / len
    const nv = du / len
    const wA = plane2DToWorld3D(dim.plane, aUV.u + nu * off, aUV.v + nv * off)
    const wB = plane2DToWorld3D(dim.plane, bUV.u + nu * off, bUV.v + nv * off)
    const sp1 = proj(p1)
    const sp2 = proj(p2)
    const sa = proj(wA)
    const sb = proj(wB)
    if (sp1.visible && sp2.visible && sa.visible && sb.visible) {
      dimExtension2D(ctx, sp1, sa)
      dimExtension2D(ctx, sp2, sb)
      dimLineWithArrows2D(ctx, sa, sb)
      dimRotatedText2D(ctx, text, sa, sb, color)
    }
  } else if ((dim.dim === 'angular' || dim.dim === 'arc') && dim.points.length >= 3) {
    const [c, armA, armB] = dim.points
    const armR = v3Dist(c, armA)
    const placeR = v3Dist(c, armB)
    const cUV = world3DToPlane2D(dim.plane, c)
    const aUV = world3DToPlane2D(dim.plane, armA)

    if (dim.dim === 'arc' && Math.abs(placeR - armR) > Math.max(0.28, armR * 0.35)) {
      const steps = 40
      const rRing = armR * 1.12
      const pts: { x: number; y: number; visible: boolean }[] = []
      for (let i = 0; i <= steps; i += 1) {
        const ang = (i / steps) * Math.PI * 2
        pts.push(proj(plane2DToWorld3D(dim.plane, cUV.u + Math.cos(ang) * rRing, cUV.v + Math.sin(ang) * rRing)))
      }
      if (pts.every((p) => p.visible)) {
        ctx.beginPath()
        ctx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i <= steps; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
        ctx.stroke()
      }
      const pTxt = proj(armB)
      if (pTxt.visible) drawHaloText(ctx, text, pTxt.x + 8, pTxt.y, color, 13, true)
    } else {
      const sweep = dim3DSweep(dim.plane, c, armA, armB)
      const radius = dim.dim === 'arc'
        ? armR * 1.18
        : Math.max(0.45, Math.min(armR, placeR) * 0.56)
      const a0 = Math.atan2(aUV.v - cUV.v, aUV.u - cUV.u)
      const steps = Math.max(12, Math.round((Math.abs(sweep) / Math.PI) * 32))
      const arcPts: { x: number; y: number; visible: boolean }[] = []
      for (let i = 0; i <= steps; i += 1) {
        const ang = a0 + (sweep * i) / steps
        arcPts.push(proj(plane2DToWorld3D(dim.plane, cUV.u + Math.cos(ang) * radius, cUV.v + Math.sin(ang) * radius)))
      }
      if (arcPts.every((p) => p.visible) && arcPts.length >= 2) {
        ctx.beginPath()
        ctx.moveTo(arcPts[0].x, arcPts[0].y)
        for (let i = 1; i < arcPts.length; i += 1) ctx.lineTo(arcPts[i].x, arcPts[i].y)
        ctx.stroke()

        const sArmA = proj(armA)
        const sArmB = proj(armB)
        const endA = arcPts[0]
        const endB = arcPts[arcPts.length - 1]
        if (sArmA.visible) dimExtension2D(ctx, sArmA, endA)
        if (sArmB.visible) dimExtension2D(ctx, sArmB, endB)
        dimFilledArrow2D(ctx, endA, arcPts[1])
        dimFilledArrow2D(ctx, endB, arcPts[arcPts.length - 2])

        const midAng = a0 + sweep * 0.5
        const pMid = proj(plane2DToWorld3D(dim.plane, cUV.u + Math.cos(midAng) * (radius + 0.42), cUV.v + Math.sin(midAng) * (radius + 0.42)))
        if (pMid.visible) drawHaloText(ctx, text, pMid.x, pMid.y, color, 13, true)
      }
    }
  } else if (dim.dim === 'radius' && dim.points.length >= 2) {
    const sa = proj(dim.points[0])
    const sb = proj(dim.points[1])
    if (sa.visible && sb.visible) {
      dimLineWithArrows2D(ctx, sa, sb)
      dimRotatedText2D(ctx, text, sa, sb, color)
    }
  } else if (dim.dim === 'diameter' && dim.points.length >= 2) {
    const [c, rim] = dim.points
    const other = v3Sub(v3Scale(c, 2), rim)
    const sa = proj(other)
    const sb = proj(rim)
    if (sa.visible && sb.visible) {
      dimLineWithArrows2D(ctx, sa, sb)
      dimRotatedText2D(ctx, text, sa, sb, color)
    }
  } else if (dim.dim === 'jogged' && dim.points.length >= 2) {
    const [c, rim] = dim.points
    const cUV = world3DToPlane2D(dim.plane, c)
    const rUV = world3DToPlane2D(dim.plane, rim)
    const du = rUV.u - cUV.u
    const dv = rUV.v - cUV.v
    const len = Math.hypot(du, dv) || 1
    const ux = du / len
    const uy = dv / len
    const px = -uy
    const py = ux
    const jogOff = Math.max(0.24, Math.min(0.45, len * 0.16))
    const pRim = proj(rim)
    const pIn = proj(plane2DToWorld3D(dim.plane, rUV.u - ux * len * 0.28, rUV.v - uy * len * 0.28))
    const pJog = proj(plane2DToWorld3D(dim.plane, rUV.u - ux * len * 0.28 + px * jogOff, rUV.v - uy * len * 0.28 + py * jogOff))
    const pTail = proj(plane2DToWorld3D(dim.plane, rUV.u - ux * len * 0.62 + px * jogOff, rUV.v - uy * len * 0.62 + py * jogOff))
    if (pRim.visible && pIn.visible && pJog.visible && pTail.visible) {
      ctx.beginPath()
      ctx.moveTo(pRim.x, pRim.y)
      ctx.lineTo(pIn.x, pIn.y)
      ctx.lineTo(pJog.x, pJog.y)
      ctx.lineTo(pTail.x, pTail.y)
      ctx.stroke()
      dimFilledArrow2D(ctx, pRim, pIn)
      dimRotatedText2D(ctx, text, pIn, pTail, color)
    }
  } else if (dim.dim === 'ordinate' && dim.points.length >= 2) {
    const [feat, place] = dim.points
    const fUV = world3DToPlane2D(dim.plane, feat)
    const pUV = world3DToPlane2D(dim.plane, place)
    const yLeader = Math.abs(pUV.u - fUV.u) >= Math.abs(pUV.v - fUV.v)
    const kneeW = yLeader
      ? plane2DToWorld3D(dim.plane, pUV.u, fUV.v)
      : plane2DToWorld3D(dim.plane, fUV.u, pUV.v)
    const sf = proj(feat)
    const sk = proj(kneeW)
    const sp = proj(place)
    if (sf.visible && sk.visible && sp.visible) {
      ctx.beginPath()
      ctx.moveTo(sf.x, sf.y)
      ctx.lineTo(sk.x, sk.y)
      ctx.lineTo(sp.x, sp.y)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(sf.x, sf.y, 3.2, 0, Math.PI * 2)
      ctx.fill()
      drawHaloText(ctx, text, sp.x + 12, sp.y, color, 12.5, true)
    }
  }
  ctx.restore()
}

export function paintSpace3D(ctx: CanvasRenderingContext2D, opts: Space3DRenderOptions) {
  const {
    state,
    width: w,
    height: h,
    dpr,
    liveTime,
    selectedId,
    selectedFrameId,
    draft,
    snapPreview,
    highlightedEdges,
    highlightedPoints,
    planePreview,
    readOnly = false,
    activeMeasureHandle = null,
    showWorkplaneHint = false,
  } = opts
  const cam = state.camera
  const b = cameraBasis(cam)
  const lightDir = v3Norm(v3(0.45, 0.35, 0.85))

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  // Nền studio sạch chuẩn bảng học toán không gian
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#f8fafc')
  bg.addColorStop(1, '#eef2f7')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  drawGridAndAxes3D(ctx, state, cam, w, h, b, showWorkplaneHint, selectedFrameId)

  const queue: DrawItem[] = []
  const labelsTop: { pos: Vec3; text: string; color: string; bold?: boolean }[] = []
  const solidVolumes = state.showHiddenDashed ? collectSolid3DVolumes(state, b) : []

  for (const obj of state.objects) {
    const isSel = Boolean(selectedId && obj.id === selectedId)
    const accentColor = isSel ? '#ea580c' : undefined
    const selFill = '#fb923c'
    const selGlow = isSel ? 'rgba(249,115,22,0.52)' : undefined

    if (obj.kind === 'solid3d') {
      const mesh = buildSolid3DMesh(obj.solid, obj.center, obj.a, obj.b, obj.h)
      const edgeColor = accentColor ?? obj.color
      const solidFill = isSel ? selFill : obj.fill
      const solidOpacity = isSel && !obj.wireframe ? Math.min(0.42, Math.max(0.24, obj.opacity + 0.08)) : obj.opacity
      if (mesh.curved) {
        enqueueCurvedSolid(queue, mesh.curved, edgeColor, solidFill, solidOpacity, obj.wireframe, state.showHiddenDashed, cam, w, h, b, isSel)
      } else {
        // Xác định mặt hướng về camera để tự động vẽ nét đứt cho cạnh khuất!
        const faceFront = mesh.faces.map((face) => {
          if (face.length < 3) return true
          const va = mesh.vertices[face[0]]
          const vb = mesh.vertices[face[1]]
          const vc = mesh.vertices[face[2]]
          const n = v3Cross(v3Sub(vb, va), v3Sub(vc, va))
          let cx = 0
          let cy = 0
          let cz = 0
          for (const idx of face) {
            cx += mesh.vertices[idx].x
            cy += mesh.vertices[idx].y
            cz += mesh.vertices[idx].z
          }
          const fc = v3(cx / face.length, cy / face.length, cz / face.length)
          const toCam = cam.projection === 'ortho' ? b.camDir : v3Sub(b.camPos, fc)
          return v3Dot(n, toCam) > 1e-4
        })
        if (!obj.wireframe && solidOpacity > 0.01) {
          mesh.faces.forEach((face) => {
            enqueueFace(
              queue,
              face.map((idx) => mesh.vertices[idx]),
              solidFill,
              solidOpacity,
              undefined,
              0,
              cam,
              w,
              h,
              b,
              lightDir,
            )
          })
        }
        for (const edge of mesh.edges) {
          const isHidden = state.showHiddenDashed && edge.adjacentFaces.length > 0 && edge.adjacentFaces.every((fi) => !faceFront[fi])
          enqueueLine(
            queue,
            mesh.vertices[edge.a],
            mesh.vertices[edge.b],
            edgeColor,
            isSel ? (isHidden ? 2.15 : 3.2) : isHidden ? 1.55 : 2.15,
            isHidden,
            cam,
            w,
            h,
            b,
            isHidden ? 0.01 : -0.02,
            selGlow,
          )
        }
      }
      if (mesh.axisLines) {
        for (const al of mesh.axisLines) {
          enqueueLine(queue, al.a, al.b, isSel ? '#c2410c' : '#64748b', isSel ? 1.8 : 1.4, al.dashed, cam, w, h, b, 0)
          if (obj.showLabels && al.labelA) labelsTop.push({ pos: al.a, text: al.labelA, color: isSel ? '#c2410c' : '#334155', bold: true })
          if (obj.showLabels && al.labelB) labelsTop.push({ pos: al.b, text: al.labelB, color: isSel ? '#c2410c' : '#334155', bold: true })
        }
      }
      // Chấm đỉnh và nhãn chuẩn Hình học không gian
      for (const idx of mesh.keyVertexIndices) {
        const pt = mesh.vertices[idx]
        const lbl = mesh.vertexLabels[idx]
        if (!pt) continue
        const p = projectPoint3D(pt, cam, w, h, b)
        if (!p.visible) continue
        if (lbl) {
          queue.push({
            depth: p.depth - 0.04,
            draw: (c) => {
              c.save()
              c.fillStyle = edgeColor
              c.beginPath()
              c.arc(p.x, p.y, isSel ? 4.6 : 3.2, 0, Math.PI * 2)
              c.fill()
              if (isSel) {
                c.strokeStyle = '#ffffff'
                c.lineWidth = 1.6
                c.stroke()
              }
              c.restore()
            },
          })
          if (obj.showLabels) labelsTop.push({ pos: v3Add(pt, v3(0, 0, 0.22)), text: lbl, color: isSel ? '#c2410c' : '#0f172a', bold: true })
        }
      }
    } else if (obj.kind === 'point3d') {
      const p = projectPoint3D(obj.pos, cam, w, h, b)
      if (p.visible) {
        const col = accentColor ?? obj.color
        queue.push({
          depth: p.depth - 0.05,
          draw: (c) => {
            c.save()
            if (isSel) {
              c.fillStyle = 'rgba(249,115,22,0.28)'
              c.beginPath()
              c.arc(p.x, p.y, 11.5, 0, Math.PI * 2)
              c.fill()
            }
            c.fillStyle = col
            c.strokeStyle = '#ffffff'
            c.lineWidth = 2
            c.beginPath()
            c.arc(p.x, p.y, isSel ? 6.4 : 4.6, 0, Math.PI * 2)
            c.fill()
            c.stroke()
            c.restore()
          },
        })
        const txt = obj.showCoords
          ? `${obj.label ? `${obj.label} ` : ''}${formatCoord3D(obj.pos)}`
          : obj.label
        if (txt) labelsTop.push({ pos: v3Add(obj.pos, v3(0, 0, 0.24)), text: txt, color: col, bold: true })
      }
    } else if (obj.kind === 'segment3d') {
      const col = accentColor ?? obj.color
      const dashed = obj.lineStyle === 'dashed'
      enqueueSolidAwareLine(queue, obj.a, obj.b, col, isSel ? obj.size + 1.5 : obj.size, dashed, solidVolumes, cam, w, h, b, -0.03, selGlow)
      for (const [pt, lbl] of [[obj.a, obj.labelA], [obj.b, obj.labelB]] as const) {
        const p = projectPoint3D(pt, cam, w, h, b)
        if (p.visible) {
          queue.push({
            depth: p.depth - 0.04,
            draw: (c) => {
              c.save()
              c.fillStyle = col
              c.beginPath()
              c.arc(p.x, p.y, isSel ? 4.4 : 3.2, 0, Math.PI * 2)
              c.fill()
              if (isSel) {
                c.strokeStyle = '#ffffff'
                c.lineWidth = 1.5
                c.stroke()
              }
              c.restore()
            },
          })
          if (lbl) labelsTop.push({ pos: v3Add(pt, v3(0, 0, 0.2)), text: lbl, color: col, bold: true })
        }
      }
      if (obj.showLength) {
        labelsTop.push({ pos: v3Mid(obj.a, obj.b), text: v3Dist(obj.a, obj.b).toFixed(2), color: col, bold: isSel })
      }
    } else if (obj.kind === 'vector3d') {
      const col = accentColor ?? obj.color
      const pa = projectPoint3D(obj.from, cam, w, h, b)
      const pb = projectPoint3D(obj.to, cam, w, h, b)
      if (pa.visible && pb.visible) {
        const vecWidth = isSel ? obj.size + 1.4 : obj.size
        const pieces = splitSegmentBySolids3D(obj.from, obj.to, solidVolumes)
        const hasInside = pieces.some((pc) => pc.insideSolid)
        if (!hasInside) {
          queue.push({
            depth: (pa.depth + pb.depth) * 0.5 - 0.04,
            draw: (c) => {
              c.save()
              if (selGlow) {
                c.shadowColor = selGlow
                c.shadowBlur = 7
              }
              drawArrow2D(c, pa.x, pa.y, pb.x, pb.y, col, vecWidth)
              c.restore()
            },
          })
        } else {
          for (const pc of pieces) {
            enqueueLine(queue, pc.a, pc.b, col, pc.insideSolid ? Math.max(1.6, vecWidth * 0.92) : vecWidth, pc.insideSolid, cam, w, h, b, -0.04, selGlow)
          }
          queue.push({
            depth: pb.depth - 0.05,
            draw: (c) => {
              c.save()
              if (selGlow) {
                c.shadowColor = selGlow
                c.shadowBlur = 7
              }
              drawArrowHead2D(c, pa.x, pa.y, pb.x, pb.y, col, vecWidth)
              c.restore()
            },
          })
        }
        const delta = v3Sub(obj.to, obj.from)
        const text = obj.showCoords
          ? `${obj.label ? `${obj.label} ` : ''}${formatCoord3D(delta)}`
          : obj.label
        if (text) labelsTop.push({ pos: v3Add(obj.to, v3(0, 0, 0.24)), text, color: col, bold: true })
      }
    } else if (obj.kind === 'stroke3d') {
      const col = accentColor ?? obj.color
      const dashed = obj.lineStyle === 'dashed'
      enqueueSolidAwarePolyline(queue, obj.points, col, isSel ? obj.size + 1.5 : obj.size, dashed, solidVolumes, cam, w, h, b, -0.03, selGlow)
    } else if (obj.kind === 'polygon3d') {
      // Giữ nguyên màu mặt phẳng người dùng chọn ngay cả khi đang chọn để xem đổi màu trực tiếp; cạnh nằm trong khối tự động vẽ nét đứt
      const borderCol = isSel ? '#ea580c' : obj.color
      const borderW = isSel ? 3.2 : 1.8
      enqueueFace(queue, obj.points, obj.fill, isSel ? Math.min(0.65, obj.opacity + 0.06) : obj.opacity, undefined, 0, cam, w, h, b, lightDir)
      for (let i = 0; i < obj.points.length; i += 1) {
        const aPt = obj.points[i]
        const bPt = obj.points[(i + 1) % obj.points.length]
        enqueueSolidAwareLine(queue, aPt, bPt, borderCol, borderW, false, solidVolumes, cam, w, h, b, -0.02, selGlow)
      }
      if (isSel) {
        for (const pt of obj.points) {
          const p = projectPoint3D(pt, cam, w, h, b)
          if (!p.visible) continue
          queue.push({
            depth: p.depth - 0.05,
            draw: (c) => {
              c.save()
              c.fillStyle = '#ea580c'
              c.strokeStyle = '#ffffff'
              c.lineWidth = 1.6
              c.beginPath()
              c.arc(p.x, p.y, 4.4, 0, Math.PI * 2)
              c.fill()
              c.stroke()
              c.restore()
            },
          })
        }
      }
      if (obj.label && obj.points.length > 0) {
        const centroid = v3Scale(
          obj.points.reduce((acc, pt) => v3Add(acc, pt), v3(0, 0, 0)),
          1 / obj.points.length,
        )
        labelsTop.push({ pos: centroid, text: obj.label, color: isSel ? '#c2410c' : obj.color, bold: true })
      }
    } else if (obj.kind === 'surface3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      enqueueSurface3D(queue, obj, frame, cam, w, h, b, lightDir, isSel)
      labelsTop.push({ pos: framePointToWorld(frame, v3(0, obj.span * 0.8, 3.2)), text: `z = ${obj.expr}`, color: isSel ? '#c2410c' : '#1e3a8a', bold: true })
    } else if (obj.kind === 'planeEq3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const corners = planeEqCorners(obj, frame)
      const borderCol = isSel ? '#ea580c' : obj.color
      if (corners.length === 4) {
        enqueueFace(queue, corners, obj.color, isSel ? Math.min(0.55, obj.opacity + 0.06) : obj.opacity, borderCol, isSel ? 3.2 : 1.5, cam, w, h, b, lightDir)
        if (obj.showNormal) {
          const lenSq = obj.a * obj.a + obj.b * obj.b + obj.c * obj.c
          const p0Local = v3Scale(v3(obj.a, obj.b, obj.c), -obj.d / lenSq)
          const p0 = framePointToWorld(frame, p0Local)
          const nTip = framePointToWorld(frame, v3Add(p0Local, v3Scale(v3Norm(v3(obj.a, obj.b, obj.c)), 1.6)))
          const pa = projectPoint3D(p0, cam, w, h, b)
          const pb = projectPoint3D(nTip, cam, w, h, b)
          if (pa.visible && pb.visible) {
            queue.push({
              depth: (pa.depth + pb.depth) * 0.5 - 0.04,
              draw: (c) => drawArrow2D(c, pa.x, pa.y, pb.x, pb.y, '#dc2626', 2.4),
            })
            labelsTop.push({ pos: v3Add(nTip, v3(0, 0, 0.2)), text: `n(${obj.a};${obj.b};${obj.c})`, color: '#dc2626', bold: true })
          }
        }
        if (obj.label) labelsTop.push({ pos: corners[1], text: obj.label, color: isSel ? '#c2410c' : obj.color, bold: true })
      }
    } else if (obj.kind === 'sphereEq3d') {
      const col = accentColor ?? obj.color
      enqueueCurvedSolid(queue, { type: 'sphere', center: obj.center, r: obj.radius }, col, isSel ? selFill : col, isSel ? Math.min(0.4, obj.opacity + 0.1) : obj.opacity, false, state.showHiddenDashed, cam, w, h, b, isSel)
      const cP = projectPoint3D(obj.center, cam, w, h, b)
      if (cP.visible) {
        queue.push({
          depth: cP.depth - 0.04,
          draw: (c) => {
            c.save()
            c.fillStyle = col
            c.beginPath()
            c.arc(cP.x, cP.y, isSel ? 4.8 : 3.8, 0, Math.PI * 2)
            c.fill()
            c.restore()
          },
        })
        labelsTop.push({ pos: v3Add(obj.center, v3(0, 0, 0.24)), text: obj.label || `I${formatCoord3D(obj.center)}`, color: col, bold: true })
      }
    } else if (obj.kind === 'curve3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const s = space3DFrameScale(frame)
      const ex = parseMathExpr(obj.exprX)
      const ey = parseMathExpr(obj.exprY)
      const ez = parseMathExpr(obj.exprZ)
      if (ex && ey && ez) {
        const steps = 120
        let branch: Vec3[] = []
        let lastValid: Vec3 | null = null
        const flushBranch = () => {
          if (branch.length >= 2) {
            enqueueSolidAwarePolyline(queue, branch, accentColor ?? obj.color, isSel ? obj.size + 1.5 : obj.size, false, solidVolumes, cam, w, h, b, -0.02, selGlow)
          }
          branch = []
        }
        for (let i = 0; i <= steps; i += 1) {
          const t = obj.tMin + ((obj.tMax - obj.tMin) * i) / steps
          const vx = evalMathExpr(ex, { t, pi: Math.PI, e: Math.E })
          const vy = evalMathExpr(ey, { t, pi: Math.PI, e: Math.E })
          const vz = evalMathExpr(ez, { t, pi: Math.PI, e: Math.E })
          if (vx == null || vy == null || vz == null || !Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(vz)) {
            flushBranch()
            continue
          }
          const cur = framePointToWorld(frame, v3(vx, vy, vz))
          const prev = branch[branch.length - 1]
          if (prev && v3Dist(prev, cur) >= 8 * s) {
            flushBranch()
          }
          branch.push(cur)
          lastValid = cur
        }
        flushBranch()
        if (obj.label && lastValid) labelsTop.push({ pos: v3Add(lastValid, v3(0, 0, 0.22)), text: obj.label, color: accentColor ?? obj.color, bold: true })
      }
    } else if (obj.kind === 'experiment3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const s = space3DFrameScale(frame)
      const sc = buildExperiment3DScene(obj, liveTime)
      if (isSel) {
        const ringSteps = 32
        const rRing = 3.4
        for (let i = 0; i < ringSteps; i += 1) {
          const a0 = (i / ringSteps) * Math.PI * 2
          const a1 = ((i + 1) / ringSteps) * Math.PI * 2
          enqueueLine(
            queue,
            framePointToWorld(frame, v3(rRing * Math.cos(a0), rRing * Math.sin(a0), 0.02)),
            framePointToWorld(frame, v3(rRing * Math.cos(a1), rRing * Math.sin(a1), 0.02)),
            '#ea580c',
            2.2,
            true,
            cam,
            w,
            h,
            b,
            0.05,
            selGlow,
          )
        }
      }
      for (const f of sc.faces) {
        enqueueFace(
          queue,
          f.points.map((pt) => framePointToWorld(frame, pt)),
          f.fill,
          f.opacity,
          f.stroke,
          f.lineWidth ?? 1.2,
          cam,
          w,
          h,
          b,
          lightDir,
        )
      }
      for (const l of sc.lines) {
        enqueueLine(queue, framePointToWorld(frame, l.a), framePointToWorld(frame, l.b), l.color, l.width ?? 1.8, Boolean(l.dashed), cam, w, h, b, -0.01)
      }
      for (const ar of sc.arrows) {
        const fromW = framePointToWorld(frame, ar.from)
        const toW = framePointToWorld(frame, ar.to)
        const pa = projectPoint3D(fromW, cam, w, h, b)
        const pb = projectPoint3D(toW, cam, w, h, b)
        if (pa.visible && pb.visible) {
          queue.push({
            depth: (pa.depth + pb.depth) * 0.5 - 0.03,
            draw: (c) => drawArrow2D(c, pa.x, pa.y, pb.x, pb.y, ar.color, ar.width ?? 2.3),
          })
          if (ar.label) labelsTop.push({ pos: v3Add(toW, v3(0, 0, 0.2)), text: ar.label, color: ar.color, bold: true })
        }
      }
      for (const sp of sc.spheres) {
        const p = projectPoint3D(framePointToWorld(frame, sp.pos), cam, w, h, b)
        if (p.visible) {
          const rPx = sp.radius * s * p.scale
          queue.push({
            depth: p.depth - 0.02,
            draw: (c) => drawShadedSphere(c, p.x, p.y, rPx, sp.color, sp.highlight, sp.label),
          })
        }
      }
      for (const lb of sc.labels) labelsTop.push({ ...lb, pos: framePointToWorld(frame, lb.pos) })
    }
  }

  // Sắp xếp theo chiều sâu (xa vẽ trước, gần vẽ sau — Painter's Algorithm)
  queue.sort((a, bItem) => bItem.depth - a.depth)
  for (const item of queue) item.draw(ctx)

  // Vẽ toàn bộ kích thước đo CAD 3D (nổi rõ trên mặt khối, đồng bộ sang cửa sổ học sinh)
  for (const obj of state.objects) {
    if (obj.kind !== 'dim3d') continue
    const frame = resolveSpace3DFrame(state, obj.frameId)
    const isSel = Boolean(selectedId && obj.id === selectedId)
    drawDim3D(ctx, obj, space3DFrameScale(frame), cam, w, h, b, isSel, false)
  }

  // Vẽ bản nháp đang kéo (segment / vector / stroke / polygon 3D), phần đi vào trong khối tự động hiện nét đứt
  if (draft) {
    const drawDraftSegment = (aPt: Vec3, bPt: Vec3, col: string, lineW: number, forceDashed: boolean, glow?: string) => {
      const pieces = forceDashed ? [{ a: aPt, b: bPt, insideSolid: true }] : splitSegmentBySolids3D(aPt, bPt, solidVolumes)
      for (const pc of pieces) {
        const pa = projectPoint3D(pc.a, cam, w, h, b)
        const pb = projectPoint3D(pc.b, cam, w, h, b)
        if (!pa.visible || !pb.visible) continue
        ctx.save()
        ctx.strokeStyle = col
        ctx.lineWidth = pc.insideSolid ? Math.max(1.5, lineW * 0.92) : lineW
        ctx.lineCap = 'round'
        ctx.setLineDash(forceDashed || pc.insideSolid ? [7, 5] : [])
        if (glow) {
          ctx.shadowColor = glow
          ctx.shadowBlur = 7
        }
        ctx.beginPath()
        ctx.moveTo(pa.x, pa.y)
        ctx.lineTo(pb.x, pb.y)
        ctx.stroke()
        ctx.restore()
      }
    }
    if (draft.kind === 'stroke3d' && draft.points.length >= 2) {
      const runs = splitPolylineRunsBySolids(draft.points, draft.dashed, solidVolumes)
      for (const run of runs) {
        const projPts = run.points.map((pt) => projectPoint3D(pt, cam, w, h, b)).filter((p) => p.visible)
        if (projPts.length < 2) continue
        ctx.save()
        ctx.strokeStyle = draft.color
        ctx.lineWidth = run.dashed ? Math.max(1.5, draft.size * 0.92) : draft.size
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.setLineDash(run.dashed ? [7, 5] : [])
        ctx.beginPath()
        ctx.moveTo(projPts[0].x, projPts[0].y)
        for (let i = 1; i < projPts.length; i += 1) ctx.lineTo(projPts[i].x, projPts[i].y)
        ctx.stroke()
        ctx.restore()
      }
    } else if (draft.kind === 'segment3d') {
      const pa = projectPoint3D(draft.a, cam, w, h, b)
      const pb = projectPoint3D(draft.b, cam, w, h, b)
      if (pa.visible && pb.visible) {
        drawDraftSegment(
          draft.a,
          draft.b,
          draft.color,
          draft.autoStraight ? draft.size + 0.7 : draft.size,
          draft.dashed,
          draft.autoStraight ? 'rgba(14,165,233,0.45)' : undefined,
        )
        const tag = draft.autoStraight
          ? `Đã nắn thẳng · d = ${v3Dist(draft.a, draft.b).toFixed(2)}`
          : `d = ${v3Dist(draft.a, draft.b).toFixed(2)}`
        drawHaloText(ctx, tag, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 12, draft.color, 11, true)
      }
    } else if (draft.kind === 'vector3d') {
      const pa = projectPoint3D(draft.from, cam, w, h, b)
      const pb = projectPoint3D(draft.to, cam, w, h, b)
      if (pa.visible && pb.visible) {
        const pieces = splitSegmentBySolids3D(draft.from, draft.to, solidVolumes)
        if (pieces.some((pc) => pc.insideSolid)) {
          drawDraftSegment(draft.from, draft.to, draft.color, draft.size, false)
          drawArrowHead2D(ctx, pa.x, pa.y, pb.x, pb.y, draft.color, draft.size)
        } else {
          drawArrow2D(ctx, pa.x, pa.y, pb.x, pb.y, draft.color, draft.size)
        }
        drawHaloText(ctx, formatCoord3D(v3Sub(draft.to, draft.from)), pb.x, pb.y - 14, draft.color, 11, true)
      }
    } else if (draft.kind === 'polygon3d' && draft.points.length >= 1) {
      const all = draft.cursor ? [...draft.points, draft.cursor] : draft.points
      const pts = all.map((pt) => projectPoint3D(pt, cam, w, h, b)).filter((p) => p.visible)
      if (pts.length >= 2) {
        ctx.save()
        ctx.fillStyle = hexToRgba(draft.color, 0.22)
        ctx.strokeStyle = draft.color
        ctx.lineWidth = 2
        ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
        if (pts.length >= 3) ctx.closePath()
        if (pts.length >= 3) ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      for (const pt of draft.points) {
        const p = projectPoint3D(pt, cam, w, h, b)
        if (!p.visible) continue
        ctx.save()
        ctx.fillStyle = draft.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    } else if (draft.kind === 'dim3d') {
      const activeFrame = getActiveSpace3DFrame(state)
      drawDim3D(ctx, draft, space3DFrameScale(activeFrame), cam, w, h, b, false, true)
    }
  }

  // Xem trước mặt phẳng được xác định từ 2 cạnh cắt nhau hoặc song song
  if (planePreview && planePreview.points.length >= 3) {
    const pts = planePreview.points.map((pt) => projectPoint3D(pt, cam, w, h, b))
    if (pts.every((p) => p.visible)) {
      ctx.save()
      ctx.fillStyle = hexToRgba(planePreview.color, 0.28)
      ctx.strokeStyle = planePreview.color
      ctx.lineWidth = 2.4
      ctx.setLineDash([6, 4])
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      if (planePreview.label) {
        const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length
        const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length
        drawHaloText(ctx, planePreview.label, cx, cy, planePreview.color, 12, true)
      }
    }
  }

  // Làm nổi bật cạnh 3D đang rê / đã chọn khi tạo mặt phẳng từ 2 cạnh
  if (highlightedEdges && highlightedEdges.length > 0) {
    for (const he of highlightedEdges) {
      const pa = projectPoint3D(he.a, cam, w, h, b)
      const pb = projectPoint3D(he.b, cam, w, h, b)
      if (!pa.visible || !pb.visible) continue
      const col = he.color ?? '#ea580c'
      ctx.save()
      ctx.strokeStyle = col
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.shadowColor = hexToRgba(col, 0.55)
      ctx.shadowBlur = 9
      ctx.beginPath()
      ctx.moveTo(pa.x, pa.y)
      ctx.lineTo(pb.x, pb.y)
      ctx.stroke()
      ctx.shadowBlur = 0
      for (const ep of [pa, pb]) {
        ctx.fillStyle = col
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(ep.x, ep.y, 4.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
      ctx.restore()
      if (he.label) {
        drawHaloText(ctx, he.label, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 12, col, 11.5, true)
      }
    }
  }

  // Làm nổi bật các điểm 3D đang chọn (chế độ chọn mặt phẳng qua 3 điểm hoặc 1 đường + 1 điểm)
  if (highlightedPoints && highlightedPoints.length > 0) {
    for (const hp of highlightedPoints) {
      const p = projectPoint3D(hp.pos, cam, w, h, b)
      if (!p.visible) continue
      const col = hp.color ?? '#ea580c'
      ctx.save()
      ctx.fillStyle = hexToRgba(col, 0.25)
      ctx.beginPath()
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = col
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      if (hp.label) drawHaloText(ctx, hp.label, p.x, p.y - 15, col, 11.5, true)
    }
  }

  // Vẽ thước đo độ / thước kẻ 3D đang đặt trong mặt phẳng đo (đồng bộ sang cửa sổ học sinh)
  if (state.measureTool) {
    drawMeasureTool3D(ctx, state.measureTool, cam, w, h, b, !readOnly, activeMeasureHandle)
  }

  // Nhãn 3D luôn nổi rõ ràng trên cùng
  for (const lb of labelsTop) {
    const p = projectPoint3D(lb.pos, cam, w, h, b)
    if (p.visible) drawHaloText(ctx, lb.text, p.x, p.y, lb.color, 12, lb.bold !== false)
  }

  // Vòng bắt điểm 3D (Snap Reticle) khi rê chuột gần đỉnh/trung điểm
  if (snapPreview) {
    const p = projectPoint3D(snapPreview.pos, cam, w, h, b)
    if (p.visible) {
      ctx.save()
      ctx.strokeStyle = '#0ea5e9'
      ctx.fillStyle = 'rgba(14,165,233,0.18)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      const tag = snapPreview.label
        ? `${snapPreview.label} ${formatCoord3D(snapPreview.pos)}`
        : snapPreview.kind === 'midpoint'
          ? `Trung điểm ${formatCoord3D(snapPreview.pos)}`
          : formatCoord3D(snapPreview.pos)
      drawHaloText(ctx, tag, p.x, p.y - 16, '#0369a1', 11, true)
    }
  }
}

export type Space3DMinimapOptions = {
  state: Space3DState
  width: number
  height: number
  dpr: number
  liveTime: number
  viewWidth: number
  viewHeight: number
}

/** Vẽ bản đồ con 3D (chiếu bằng Oxy): hiện mọi hệ trục Oxyz, vật thể / thí nghiệm và khung nhìn camera. */
export function paintSpace3DMinimap(ctx: CanvasRenderingContext2D, opts: Space3DMinimapOptions): Space3DMinimapTransform {
  const { state, width: mapW, height: mapH, dpr, liveTime, viewWidth, viewHeight } = opts
  const bounds = space3DMinimapBounds(state)
  const tf = computeSpace3DMinimapTransform(bounds, mapW, mapH, 8)
  const toMap = (x: number, y: number) => worldToMinimap3D({ x, y }, tf)
  const frames = getSpace3DFrames(state)
  const activeFrame = getActiveSpace3DFrame(state)

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, mapW, mapH)
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, mapW, mapH)

  // 1. Vẽ từng hệ trục Oxyz trên bản đồ con
  for (const frame of frames) {
    const isActive = frame.id === activeFrame.id
    const s = space3DFrameScale(frame)
    const half = 5 * s
    const tl = toMap(frame.origin.x - half, frame.origin.y - half)
    const br = toMap(frame.origin.x + half, frame.origin.y + half)
    const rx = Math.min(tl.mx, br.mx)
    const ry = Math.min(tl.my, br.my)
    const rw = Math.abs(br.mx - tl.mx)
    const rh = Math.abs(br.my - tl.my)

    ctx.save()
    ctx.fillStyle = isActive ? 'rgba(249,115,22,0.13)' : 'rgba(148,163,184,0.09)'
    ctx.strokeStyle = isActive ? '#ea580c' : '#cbd5e1'
    ctx.lineWidth = isActive ? 1.8 : 1
    ctx.fillRect(rx, ry, rw, rh)
    ctx.strokeRect(rx, ry, rw, rh)

    // Trục Ox (đỏ đi xuống) và Oy (xanh lá sang phải) thu nhỏ
    const oPt = toMap(frame.origin.x, frame.origin.y)
    const xPt = toMap(frame.origin.x + 4.4 * s, frame.origin.y)
    const yPt = toMap(frame.origin.x, frame.origin.y + 4.4 * s)
    ctx.lineWidth = 1.15
    ctx.strokeStyle = isActive ? 'rgba(220,38,38,0.8)' : 'rgba(220,38,38,0.45)'
    ctx.beginPath()
    ctx.moveTo(oPt.mx, oPt.my)
    ctx.lineTo(xPt.mx, xPt.my)
    ctx.stroke()

    ctx.strokeStyle = isActive ? 'rgba(22,163,74,0.85)' : 'rgba(22,163,74,0.48)'
    ctx.beginPath()
    ctx.moveTo(oPt.mx, oPt.my)
    ctx.lineTo(yPt.mx, yPt.my)
    ctx.stroke()

    // Nhãn hệ trục (O, O₁, O₂...)
    ctx.font = `700 ${frames.length > 4 ? 8.5 : 9.5}px ui-sans-serif, system-ui, -apple-system, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillStyle = isActive ? '#c2410c' : '#475569'
    ctx.fillText(frame.label, rx + 3, ry + 2)
    ctx.restore()
  }

  // 2. Vẽ hình chiếu các vật thể & thí nghiệm 3D
  for (const obj of state.objects) {
    if (obj.kind === 'point3d') {
      const p = toMap(obj.pos.x, obj.pos.y)
      ctx.fillStyle = obj.color
      ctx.beginPath()
      ctx.arc(p.mx, p.my, 2.2, 0, Math.PI * 2)
      ctx.fill()
    } else if (obj.kind === 'segment3d') {
      const a = toMap(obj.a.x, obj.a.y)
      const bPt = toMap(obj.b.x, obj.b.y)
      ctx.strokeStyle = obj.color
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(a.mx, a.my)
      ctx.lineTo(bPt.mx, bPt.my)
      ctx.stroke()
    } else if (obj.kind === 'vector3d') {
      const a = toMap(obj.from.x, obj.from.y)
      const bPt = toMap(obj.to.x, obj.to.y)
      ctx.strokeStyle = obj.color
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(a.mx, a.my)
      ctx.lineTo(bPt.mx, bPt.my)
      ctx.stroke()
    } else if (obj.kind === 'stroke3d') {
      ctx.strokeStyle = obj.color
      ctx.lineWidth = 1.2
      ctx.beginPath()
      obj.points.forEach((pt, idx) => {
        const p = toMap(pt.x, pt.y)
        if (idx === 0) ctx.moveTo(p.mx, p.my)
        else ctx.lineTo(p.mx, p.my)
      })
      ctx.stroke()
    } else if (obj.kind === 'polygon3d') {
      ctx.save()
      ctx.fillStyle = hexToRgba(obj.fill, 0.35)
      ctx.strokeStyle = obj.color
      ctx.lineWidth = 1
      ctx.beginPath()
      obj.points.forEach((pt, idx) => {
        const p = toMap(pt.x, pt.y)
        if (idx === 0) ctx.moveTo(p.mx, p.my)
        else ctx.lineTo(p.mx, p.my)
      })
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    } else if (obj.kind === 'solid3d') {
      const p = toMap(obj.center.x, obj.center.y)
      const rX = Math.max(3, (obj.a * 0.5) * tf.scale)
      const rY = Math.max(3, (obj.b * 0.5) * tf.scale)
      ctx.save()
      ctx.fillStyle = hexToRgba(obj.fill, 0.35)
      ctx.strokeStyle = obj.color
      ctx.lineWidth = 1.1
      ctx.fillRect(p.mx - rY, p.my - rX, rY * 2, rX * 2)
      ctx.strokeRect(p.mx - rY, p.my - rX, rY * 2, rX * 2)
      ctx.restore()
    } else if (obj.kind === 'sphereEq3d') {
      const p = toMap(obj.center.x, obj.center.y)
      ctx.save()
      ctx.fillStyle = hexToRgba(obj.color, 0.24)
      ctx.strokeStyle = obj.color
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.arc(p.mx, p.my, Math.max(3, obj.radius * tf.scale), 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    } else if (obj.kind === 'surface3d' || obj.kind === 'planeEq3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const p = toMap(frame.origin.x, frame.origin.y)
      const r = Math.max(4, obj.span * space3DFrameScale(frame) * tf.scale)
      ctx.save()
      ctx.fillStyle = hexToRgba(obj.color, 0.18)
      ctx.strokeStyle = obj.color
      ctx.lineWidth = 1
      ctx.fillRect(p.mx - r, p.my - r, r * 2, r * 2)
      ctx.strokeRect(p.mx - r, p.my - r, r * 2, r * 2)
      ctx.restore()
    } else if (obj.kind === 'experiment3d') {
      const frame = resolveSpace3DFrame(state, obj.frameId)
      const s = space3DFrameScale(frame)
      const sc = buildExperiment3DScene(obj, liveTime)
      ctx.save()
      for (const f of sc.faces.slice(0, 60)) {
        if (f.points.length < 3) continue
        ctx.fillStyle = hexToRgba(f.fill, Math.min(0.45, Math.max(0.16, f.opacity)))
        ctx.beginPath()
        f.points.forEach((pt, idx) => {
          const wpt = framePointToWorld(frame, pt)
          const mp = toMap(wpt.x, wpt.y)
          if (idx === 0) ctx.moveTo(mp.mx, mp.my)
          else ctx.lineTo(mp.mx, mp.my)
        })
        ctx.closePath()
        ctx.fill()
      }
      ctx.lineWidth = 1
      for (const l of sc.lines.slice(0, 120)) {
        const wa = framePointToWorld(frame, l.a)
        const wb = framePointToWorld(frame, l.b)
        const a = toMap(wa.x, wa.y)
        const bPt = toMap(wb.x, wb.y)
        ctx.strokeStyle = l.color
        ctx.beginPath()
        ctx.moveTo(a.mx, a.my)
        ctx.lineTo(bPt.mx, bPt.my)
        ctx.stroke()
      }
      for (const sp of sc.spheres.slice(0, 40)) {
        const wp = framePointToWorld(frame, sp.pos)
        const mp = toMap(wp.x, wp.y)
        ctx.fillStyle = sp.color
        ctx.beginPath()
        ctx.arc(mp.mx, mp.my, Math.max(1.8, Math.min(5, sp.radius * s * tf.scale)), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
  }

  // 3. Khung nhìn camera hiện tại + hướng nhìn
  const cam = state.camera
  const basis = cameraBasis(cam)
  const zoom = Math.max(18, cam.zoom)
  const halfWorldW = Math.min(12, Math.max(2.2, (viewWidth / (2 * zoom)) * 0.9))
  const halfWorldH = Math.min(12, Math.max(2.0, (viewHeight / (2 * zoom)) * 0.9))
  const center = toMap(cam.target.x, cam.target.y)
  const boxW = Math.max(12, halfWorldW * 2 * tf.scale)
  const boxH = Math.max(10, halfWorldH * 2 * tf.scale)

  ctx.save()
  ctx.fillStyle = 'rgba(37,99,235,0.14)'
  ctx.strokeStyle = '#2563eb'
  ctx.lineWidth = 1.5
  ctx.fillRect(center.mx - boxW / 2, center.my - boxH / 2, boxW, boxH)
  ctx.strokeRect(center.mx - boxW / 2, center.my - boxH / 2, boxW, boxH)

  // Chấm tâm nhìn + vạch hướng từ camera nhìn vào tâm
  const camDirHorizLen = Math.hypot(basis.camDir.x, basis.camDir.y)
  if (camDirHorizLen > 0.08) {
    const ux = basis.camDir.x / camDirHorizLen
    const uy = basis.camDir.y / camDirHorizLen
    const eyeMx = center.mx + uy * Math.min(12, Math.max(6, boxW * 0.35))
    const eyeMy = center.my + ux * Math.min(12, Math.max(6, boxH * 0.35))
    ctx.strokeStyle = '#1d4ed8'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(eyeMx, eyeMy)
    ctx.lineTo(center.mx, center.my)
    ctx.stroke()
    ctx.fillStyle = '#1d4ed8'
    ctx.beginPath()
    ctx.arc(eyeMx, eyeMy, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#2563eb'
  ctx.beginPath()
  ctx.arc(center.mx, center.my, 2.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  return tf
}
