export type WhiteboardMode = '2d' | '3d'

export type Vec3 = { x: number; y: number; z: number }

export type Space3DProjection = 'perspective' | 'ortho'

export type Space3DWorkplane = 'xy' | 'xz' | 'yz' | 'view'

export type Space3DLineStyle = 'auto' | 'solid' | 'dashed'

export type Space3DCamera = {
  /** Góc xoay ngang quanh trục Oz (radian). */
  yaw: number
  /** Góc ngẩng trên mặt phẳng Oxy (radian, -1.45..1.45). */
  pitch: number
  /** Hệ số thu phóng (pixel trên 1 đơn vị không gian Oxyz). */
  zoom: number
  /** Tâm quay camera trong không gian Oxyz. */
  target: Vec3
  /** Phép chiếu: phối cảnh hoặc chiếu song song chuẩn SGK. */
  projection: Space3DProjection
}

export type Space3DSolidKind =
  | 'cube'
  | 'box'
  | 'square-pyramid'
  | 'tetra'
  | 'tri-prism'
  | 'hex-prism'
  | 'frustum'
  | 'cylinder'
  | 'cone'
  | 'cone-frustum'
  | 'sphere'
  | 'octa'

export type CoreSpace3DExperimentId =
  | 'cross-section-3d'
  | 'net-unfold-3d'
  | 'revolution-solid-3d'
  | 'angle-distance-3d'
  | 'vector-box-3d'
  | 'orthographic-proj-3d'
  | 'projectile-3d'
  | 'lorentz-helix-3d'
  | 'em-wave-3d'
  | 'wave-interference-3d'
  | 'magnetic-dipole-3d'
  | 'molecule-vsepr-3d'
  | 'crystal-lattice-3d'
  | 'atom-orbital-3d'
  | 'solar-orbit-3d'
  | 'dna-helix-3d'

export const SPACE3D_K12_EXPERIMENT_IDS = [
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
  'conic-double-cone-3d',
  'skew-lines-perp-3d',
  'oxyz-analytic-lab-3d',
  'integral-disc-washer-3d',
  'ac-generator-flux-3d',
  'rutherford-gold-foil-3d',
  'piston-kinetic-gas-3d',
  'hybridization-isomer-complex-3d',
  'protein-bacteriophage-3d',
  'plate-tectonics-3d',
  'seasons-earth-orbit-3d',
  'coriolis-wind-cells-3d',
  'sound-standing-tube-3d',
  'carbon-allotropes-3d',
  'pn-junction-3d',
  'heart-double-circulation-3d',
] as const

export type K12Space3DExperimentId = (typeof SPACE3D_K12_EXPERIMENT_IDS)[number]
export type Space3DExperimentId = CoreSpace3DExperimentId | K12Space3DExperimentId

export const SPACE3D_DEFAULT_FRAME_ID = 'oxyz-main'
export const SPACE3D_MAX_FRAMES = 12
export const SPACE3D_FRAME_SPACING = 14

export type Space3DFrame = {
  id: string
  /** Tên gốc toạ độ hiển thị: 'O', 'O₁', 'O₂'... */
  label: string
  /** Vị trí gốc của hệ trục này trong không gian tổng. */
  origin: Vec3
  /** Tỉ lệ kích thước riêng của hệ trục (mặc định 1, khoảng 0.5..2). */
  scale?: number
  /** Bật/tắt lưới riêng của hệ trục (nếu undefined thì dùng state.showGrid). */
  showGrid?: boolean
  /** Bật/tắt trục tọa độ riêng của hệ trục (nếu undefined thì dùng state.showAxes). */
  showAxes?: boolean
}

export type Space3DPointObject = {
  kind: 'point3d'
  id: string
  pos: Vec3
  label: string
  color: string
  showCoords?: boolean
  frameId?: string
}

export type Space3DSegmentObject = {
  kind: 'segment3d'
  id: string
  a: Vec3
  b: Vec3
  color: string
  size: number
  lineStyle: Space3DLineStyle
  labelA?: string
  labelB?: string
  showLength?: boolean
  frameId?: string
}

export type Space3DVectorObject = {
  kind: 'vector3d'
  id: string
  from: Vec3
  to: Vec3
  color: string
  size: number
  label?: string
  showCoords?: boolean
  frameId?: string
}

export type Space3DStrokeObject = {
  kind: 'stroke3d'
  id: string
  points: Vec3[]
  color: string
  size: number
  lineStyle: Space3DLineStyle
  frameId?: string
}

export type Space3DPolygonObject = {
  kind: 'polygon3d'
  id: string
  points: Vec3[]
  color: string
  fill: string
  opacity: number
  label?: string
  frameId?: string
}

export type Space3DSolidObject = {
  kind: 'solid3d'
  id: string
  solid: Space3DSolidKind
  center: Vec3
  /** Kích thước: a (cạnh/đáy X hoặc bán kính), b (đáy Y hoặc đáy nhỏ), h (chiều cao Z). */
  a: number
  b: number
  h: number
  color: string
  fill: string
  opacity: number
  showLabels: boolean
  wireframe: boolean
  frameId?: string
}

export type Space3DSurfaceObject = {
  kind: 'surface3d'
  id: string
  /** Biểu thức z = f(x, y), ví dụ x^2 + y^2 */
  expr: string
  span: number
  color: string
  opacity: number
  wireframe: boolean
  frameId?: string
}

export type Space3DPlaneEqObject = {
  kind: 'planeEq3d'
  id: string
  /** ax + by + cz + d = 0 */
  a: number
  b: number
  c: number
  d: number
  span: number
  color: string
  opacity: number
  showNormal: boolean
  label?: string
  frameId?: string
}

export type Space3DSphereEqObject = {
  kind: 'sphereEq3d'
  id: string
  center: Vec3
  radius: number
  color: string
  opacity: number
  label?: string
  frameId?: string
}

export type Space3DCurveObject = {
  kind: 'curve3d'
  id: string
  /** Đường cong tham số (x(t), y(t), z(t)) */
  exprX: string
  exprY: string
  exprZ: string
  tMin: number
  tMax: number
  color: string
  size: number
  label?: string
  frameId?: string
}

export type Space3DExperimentObject = {
  kind: 'experiment3d'
  id: string
  experimentId: Space3DExperimentId
  variant: string
  /** Tham số thanh trượt [p0, p1, p2] theo từng thí nghiệm. */
  params: number[]
  running: boolean
  clock: number
  /** Hệ trục toạ độ chứa thí nghiệm (mặc định là hệ trục gốc 'oxyz-main'). */
  frameId?: string
}

export const SPACE3D_RULER_KINDS = ['length', 'protractor', 'set-square-45', 'set-square-60', 'compass'] as const
export type Space3DMeasureToolKind = (typeof SPACE3D_RULER_KINDS)[number]

export const SPACE3D_DIM_KINDS = ['linear', 'aligned', 'angular', 'arc', 'radius', 'diameter', 'jogged', 'ordinate'] as const
export type Space3DDimKind = (typeof SPACE3D_DIM_KINDS)[number]

export const SPACE3D_DIM_TOOLS = [
  'quick',
  'linear',
  'aligned',
  'angular',
  'arc',
  'radius',
  'diameter',
  'jogged',
  'ordinate',
  'continue',
  'baseline',
] as const
export type Space3DDimTool = (typeof SPACE3D_DIM_TOOLS)[number]

export type Space3DMeasurePlane = {
  /** Điểm gốc nằm trên mặt phẳng đặt thước / ghi kích thước. */
  origin: Vec3
  /** Hai vectơ cơ sở trực chuẩn nằm trong mặt phẳng đo (uAxis × vAxis = normal). */
  uAxis: Vec3
  vAxis: Vec3
  /** Vectơ pháp tuyến đơn vị của mặt phẳng đo. */
  normal: Vec3
  /** Nhãn hiển thị của mặt phẳng đo (vd: "(SAB)", "(Oxy)", "Mặt cung tròn"). */
  label: string
}

export type Space3DDimObject = {
  kind: 'dim3d'
  id: string
  dim: Space3DDimKind
  /** Mặt phẳng 3D chứa đường gióng và cung kích thước (giữ chuẩn phối cảnh khi xoay). */
  plane: Space3DMeasurePlane
  /** Các điểm 3D thực tế định nghĩa kích thước (tương ứng dim.points của bảng phẳng 2D). */
  points: Vec3[]
  color: string
  /** Tùy chọn nhãn ghi đè (ví dụ toạ độ Oxyz của điểm khi đo Tọa độ). */
  textOverride?: string
  frameId?: string
}

export type Space3DObject =
  | Space3DPointObject
  | Space3DSegmentObject
  | Space3DVectorObject
  | Space3DStrokeObject
  | Space3DPolygonObject
  | Space3DSolidObject
  | Space3DSurfaceObject
  | Space3DPlaneEqObject
  | Space3DSphereEqObject
  | Space3DCurveObject
  | Space3DExperimentObject
  | Space3DDimObject

export type Space3DMeasureTool = {
  kind: Space3DMeasureToolKind
  plane: Space3DMeasurePlane
  /** Tâm thước đo độ / góc vuông êke / tâm compa / vạch 0 thước kẻ trong hệ 2D (u, v) của mặt phẳng đo. */
  posU: number
  posV: number
  /** Góc xoay cạnh chuẩn 0° (độ, 0..360) trong hệ (uAxis, vAxis). */
  angleDeg: number
  /** Chiều dài thước kẻ / bán kính thước đo độ / cạnh dài êke / bán kính compa (đơn vị Oxyz). */
  size: number
  /** Với thước đo độ: góc kim đo 0..180°. Với thước kẻ: vạch đánh dấu độ dài đang đo (0..size). */
  armDeg: number
  /** Lật mặt thước sang nửa mặt phẳng đối diện. */
  flipped?: boolean
}

export type Space3DState = {
  camera: Space3DCamera
  objects: Space3DObject[]
  /** Các hệ trục Oxyz độc lập trên cùng không gian 3D (luôn có hệ trục gốc O). */
  frames?: Space3DFrame[]
  /** Hệ trục Oxyz đang được chọn để vẽ / chèn / xem. */
  activeFrameId?: string
  /** Thước đo độ / thước kẻ 3D đang đặt trên một mặt phẳng trong không gian (đồng bộ sang học sinh). */
  measureTool?: Space3DMeasureTool | null
  workplane: Space3DWorkplane
  workplaneOffset: number
  showAxes: boolean
  showGrid: boolean
  showHiddenDashed: boolean
}

export const SPACE3D_SOLID_KINDS: readonly Space3DSolidKind[] = [
  'cube',
  'box',
  'square-pyramid',
  'tetra',
  'tri-prism',
  'hex-prism',
  'frustum',
  'cylinder',
  'cone',
  'cone-frustum',
  'sphere',
  'octa',
] as const

export const SPACE3D_EXPERIMENT_IDS: readonly CoreSpace3DExperimentId[] = [
  'cross-section-3d',
  'net-unfold-3d',
  'revolution-solid-3d',
  'angle-distance-3d',
  'vector-box-3d',
  'orthographic-proj-3d',
  'projectile-3d',
  'lorentz-helix-3d',
  'em-wave-3d',
  'wave-interference-3d',
  'magnetic-dipole-3d',
  'molecule-vsepr-3d',
  'crystal-lattice-3d',
  'atom-orbital-3d',
  'solar-orbit-3d',
  'dna-helix-3d',
] as const

export const ALL_SPACE3D_EXPERIMENT_IDS: readonly Space3DExperimentId[] = [
  ...SPACE3D_EXPERIMENT_IDS,
  ...SPACE3D_K12_EXPERIMENT_IDS,
] as const

export const SPACE3D_MAX_OBJECTS = 180
export const SPACE3D_MAX_STROKE_POINTS = 480

/** Góc nhìn chuẩn Hình học không gian Oxyz (Ox hướng trước-trái, Oy sang phải, Oz hướng lên). */
export const DEFAULT_SPACE3D_CAMERA: Space3DCamera = {
  yaw: 0.44,
  pitch: 0.38,
  zoom: 54,
  target: { x: 0, y: 0, z: 0.8 },
  projection: 'perspective',
}

export function defaultSpace3DFrame(): Space3DFrame {
  return {
    id: SPACE3D_DEFAULT_FRAME_ID,
    label: 'O',
    origin: { x: 0, y: 0, z: 0 },
  }
}

export function getSpace3DFrames(state: Pick<Space3DState, 'frames'>): Space3DFrame[] {
  if (Array.isArray(state.frames)) return state.frames
  return [defaultSpace3DFrame()]
}

export function getActiveSpace3DFrame(state: Pick<Space3DState, 'frames' | 'activeFrameId'>): Space3DFrame {
  const frames = getSpace3DFrames(state)
  if (frames.length === 0) return defaultSpace3DFrame()
  if (state.activeFrameId) {
    const found = frames.find((f) => f.id === state.activeFrameId)
    if (found) return found
  }
  return frames[0]
}

export function resolveSpace3DFrame(state: Pick<Space3DState, 'frames'>, frameId?: string): Space3DFrame {
  const frames = getSpace3DFrames(state)
  if (frames.length === 0) return defaultSpace3DFrame()
  if (frameId) {
    const found = frames.find((f) => f.id === frameId)
    if (found) return found
  }
  return frames[0]
}

export function resolveSpace3DFrameOrigin(state: Pick<Space3DState, 'frames'>, frameId?: string): Vec3 {
  return resolveSpace3DFrame(state, frameId).origin
}

export function space3DFrameScale(frame: Space3DFrame): number {
  const s = frame.scale
  if (typeof s !== 'number' || !Number.isFinite(s)) return 1
  return Math.max(0.5, Math.min(2.2, s))
}

export function space3DFrameShowGrid(state: Pick<Space3DState, 'showGrid'>, frame: Space3DFrame): boolean {
  return typeof frame.showGrid === 'boolean' ? frame.showGrid : state.showGrid
}

export function space3DFrameShowAxes(state: Pick<Space3DState, 'showAxes'>, frame: Space3DFrame): boolean {
  return typeof frame.showAxes === 'boolean' ? frame.showAxes : state.showAxes
}

/** Di chuyển một hệ trục tọa độ tới vị trí mới, đồng thời tịnh tiến mọi hình vẽ thuộc hệ trục đó. */
export function translateSpace3DFrame(state: Space3DState, frameId: string, nextOrigin: Vec3): Space3DState {
  const frames = getSpace3DFrames(state)
  if (frames.length === 0) return state
  const mainId = frames[0].id
  const target = frames.find((f) => f.id === frameId)
  if (!target) return state
  const clamped: Vec3 = {
    x: Math.max(-240, Math.min(240, nextOrigin.x)),
    y: Math.max(-240, Math.min(240, nextOrigin.y)),
    z: Math.max(-60, Math.min(60, nextOrigin.z)),
  }
  const dx = clamped.x - target.origin.x
  const dy = clamped.y - target.origin.y
  const dz = clamped.z - target.origin.z
  const shiftPt = (p: Vec3): Vec3 => ({ x: p.x + dx, y: p.y + dy, z: p.z + dz })

  const nextFrames = frames.map((f) => (f.id === frameId ? { ...f, origin: clamped } : f))
  const moved = Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9 || Math.abs(dz) > 1e-9
  const nextObjects = moved
    ? state.objects.map((obj): Space3DObject => {
        const ownerId = obj.frameId ?? mainId
        if (ownerId !== frameId) return obj
        if (obj.kind === 'point3d') return { ...obj, pos: shiftPt(obj.pos) }
        if (obj.kind === 'segment3d') return { ...obj, a: shiftPt(obj.a), b: shiftPt(obj.b) }
        if (obj.kind === 'vector3d') return { ...obj, from: shiftPt(obj.from), to: shiftPt(obj.to) }
        if (obj.kind === 'stroke3d') return { ...obj, points: obj.points.map(shiftPt) }
        if (obj.kind === 'polygon3d') return { ...obj, points: obj.points.map(shiftPt) }
        if (obj.kind === 'solid3d') return { ...obj, center: shiftPt(obj.center) }
        if (obj.kind === 'sphereEq3d') return { ...obj, center: shiftPt(obj.center) }
        if (obj.kind === 'dim3d') {
          return {
            ...obj,
            plane: { ...obj.plane, origin: shiftPt(obj.plane.origin) },
            points: obj.points.map(shiftPt),
          }
        }
        return obj
      })
    : state.objects

  return {
    ...state,
    frames: nextFrames,
    activeFrameId: frameId,
    objects: nextObjects,
  }
}

/** Đổi tỉ lệ phóng to/thu nhỏ riêng cho một hệ trục tọa độ (cùng toàn bộ đối tượng thuộc hệ trục đó). */
export function scaleSpace3DFrame(state: Space3DState, frameId: string, nextScale: number): Space3DState {
  const frames = getSpace3DFrames(state)
  if (frames.length === 0) return state
  const mainId = frames[0].id
  const target = frames.find((f) => f.id === frameId)
  if (!target) return state
  const oldScale = space3DFrameScale(target)
  const clampedScale = Math.round(Math.max(0.5, Math.min(2.0, nextScale)) * 100) / 100
  if (Math.abs(clampedScale - oldScale) < 1e-4) return state
  const ratio = clampedScale / oldScale
  const o = target.origin
  const scalePt = (p: Vec3): Vec3 => ({
    x: o.x + (p.x - o.x) * ratio,
    y: o.y + (p.y - o.y) * ratio,
    z: o.z + (p.z - o.z) * ratio,
  })
  const nextFrames = frames.map((f) => (f.id === frameId ? { ...f, scale: clampedScale } : f))
  const nextObjects = state.objects.map((obj): Space3DObject => {
    const ownerId = obj.frameId ?? mainId
    if (ownerId !== frameId) return obj
    if (obj.kind === 'point3d') return { ...obj, pos: scalePt(obj.pos) }
    if (obj.kind === 'segment3d') return { ...obj, a: scalePt(obj.a), b: scalePt(obj.b) }
    if (obj.kind === 'vector3d') return { ...obj, from: scalePt(obj.from), to: scalePt(obj.to) }
    if (obj.kind === 'stroke3d') return { ...obj, points: obj.points.map(scalePt) }
    if (obj.kind === 'polygon3d') return { ...obj, points: obj.points.map(scalePt) }
    if (obj.kind === 'solid3d') {
      return {
        ...obj,
        center: scalePt(obj.center),
        a: Math.max(0.4, Math.min(14, obj.a * ratio)),
        b: Math.max(0.4, Math.min(14, obj.b * ratio)),
        h: Math.max(0.4, Math.min(14, obj.h * ratio)),
      }
    }
    if (obj.kind === 'sphereEq3d') {
      return {
        ...obj,
        center: scalePt(obj.center),
        radius: Math.max(0.3, Math.min(10, obj.radius * ratio)),
      }
    }
    if (obj.kind === 'dim3d') {
      return {
        ...obj,
        plane: { ...obj.plane, origin: scalePt(obj.plane.origin) },
        points: obj.points.map(scalePt),
      }
    }
    return obj
  })

  return {
    ...state,
    frames: nextFrames,
    activeFrameId: frameId,
    objects: nextObjects,
  }
}

/** Xoá hoàn toàn một hệ trục tọa độ cùng toàn bộ hình vẽ / thí nghiệm thuộc hệ trục đó (cho phép xoá cả hệ trục gốc hoặc hệ trục cuối cùng). */
export function removeSpace3DFrame(state: Space3DState, frameId: string): Space3DState {
  const curFrames = getSpace3DFrames(state)
  if (!curFrames.some((f) => f.id === frameId)) return state
  const mainId = curFrames[0]?.id
  const nextFrames = curFrames.filter((f) => f.id !== frameId)
  const nextObjects = state.objects.filter((o) => {
    const ownerId = o.frameId ?? mainId
    return ownerId !== frameId
  })
  const fallback = nextFrames[0]
  const wasActive = state.activeFrameId === frameId || !nextFrames.some((f) => f.id === state.activeFrameId)
  const nextCamera: Space3DCamera = wasActive && fallback
    ? {
        ...state.camera,
        target: {
          x: fallback.origin.x,
          y: fallback.origin.y,
          z: fallback.origin.z + DEFAULT_SPACE3D_CAMERA.target.z,
        },
      }
    : state.camera
  return {
    ...state,
    frames: nextFrames,
    activeFrameId: fallback ? (wasActive ? fallback.id : state.activeFrameId) : undefined,
    objects: nextObjects,
    camera: nextCamera,
  }
}

const SUBSCRIPT_DIGITS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉']

function toSubscript(n: number): string {
  return String(n)
    .split('')
    .map((ch) => SUBSCRIPT_DIGITS[Number(ch)] ?? ch)
    .join('')
}

export function space3DFrameAxisLabels(label: string): { o: string; x: string; y: string; z: string; full: string } {
  const clean = label.trim() || 'O'
  if (clean === 'O') return { o: 'O', x: 'x', y: 'y', z: 'z', full: 'Oxyz' }
  const suffix = clean.startsWith('O') ? clean.slice(1) : clean
  return {
    o: clean,
    x: `x${suffix}`,
    y: `y${suffix}`,
    z: `z${suffix}`,
    full: `${clean}x${suffix}y${suffix}z${suffix}`,
  }
}

/** Tạo nhãn & vị trí gốc không chồng lấn cho hệ trục độc lập mới trên mặt phẳng Oxy tổng. */
export function nextIndependentSpace3DFrameSpec(frames: readonly Space3DFrame[]): { label: string; origin: Vec3 } {
  if (frames.length === 0) {
    return { label: 'O', origin: { x: 0, y: 0, z: 0 } }
  }
  const usedLabels = new Set(frames.map((f) => f.label.trim()))
  let label: string
  if (!usedLabels.has('O')) {
    label = 'O'
  } else {
    let num = 1
    while (usedLabels.has(`O${toSubscript(num)}`) && num < 99) num += 1
    label = `O${toSubscript(num)}`
  }

  const step = SPACE3D_FRAME_SPACING
  const rowOffsetsX = [0, -step, step, -2 * step, 2 * step]
  const colOffsetsY = [0, step, 2 * step, -step, 3 * step]
  for (const x of rowOffsetsX) {
    for (const y of colOffsetsY) {
      const candidate: Vec3 = { x, y, z: 0 }
      const overlaps = frames.some(
        (f) => Math.hypot(f.origin.x - candidate.x, f.origin.y - candidate.y) < step * 0.72,
      )
      if (!overlaps) return { label, origin: candidate }
    }
  }
  return { label, origin: { x: 0, y: frames.length * step, z: 0 } }
}

export function emptySpace3DState(): Space3DState {
  return {
    camera: { ...DEFAULT_SPACE3D_CAMERA, target: { ...DEFAULT_SPACE3D_CAMERA.target } },
    objects: [],
    frames: [defaultSpace3DFrame()],
    activeFrameId: SPACE3D_DEFAULT_FRAME_ID,
    workplane: 'xy',
    workplaneOffset: 0,
    showAxes: true,
    showGrid: true,
    showHiddenDashed: true,
  }
}

function finiteNum(raw: unknown, fallback: number, min = -1e4, max = 1e4): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function hexColor(raw: unknown, fallback = '#111827'): string {
  const s = typeof raw === 'string' ? raw.trim() : ''
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback
}

function sanitizeVec3(raw: unknown, fallback: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const v = raw as Record<string, unknown>
  return {
    x: finiteNum(v.x, fallback.x, -500, 500),
    y: finiteNum(v.y, fallback.y, -500, 500),
    z: finiteNum(v.z, fallback.z, -500, 500),
  }
}

function sanitizeLineStyle(raw: unknown): Space3DLineStyle {
  return raw === 'solid' || raw === 'dashed' || raw === 'auto' ? raw : 'auto'
}

export function sanitizeSpace3DCamera(raw: unknown): Space3DCamera {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SPACE3D_CAMERA, target: { ...DEFAULT_SPACE3D_CAMERA.target } }
  }
  const c = raw as Record<string, unknown>
  return {
    yaw: finiteNum(c.yaw, DEFAULT_SPACE3D_CAMERA.yaw, -100, 100),
    pitch: finiteNum(c.pitch, DEFAULT_SPACE3D_CAMERA.pitch, -1.48, 1.48),
    zoom: finiteNum(c.zoom, DEFAULT_SPACE3D_CAMERA.zoom, 16, 220),
    target: sanitizeVec3(c.target, DEFAULT_SPACE3D_CAMERA.target),
    projection: c.projection === 'ortho' ? 'ortho' : 'perspective',
  }
}

export function sanitizeSpace3DObject(raw: unknown): Space3DObject | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const id = typeof o.id === 'string' && o.id.trim() ? o.id.trim().slice(0, 80) : null
  if (!id) return null
  const color = hexColor(o.color, '#1d4ed8')
  const frameId = typeof o.frameId === 'string' && o.frameId.trim() ? o.frameId.trim().slice(0, 80) : undefined
  const framePatch = frameId ? { frameId } : {}

  if (o.kind === 'point3d') {
    return {
      kind: 'point3d',
      id,
      pos: sanitizeVec3(o.pos),
      label: typeof o.label === 'string' ? o.label.trim().slice(0, 12) : '',
      color,
      ...(o.showCoords === true ? { showCoords: true } : {}),
      ...framePatch,
    }
  }
  if (o.kind === 'segment3d') {
    return {
      kind: 'segment3d',
      id,
      a: sanitizeVec3(o.a),
      b: sanitizeVec3(o.b),
      color,
      size: finiteNum(o.size, 2.2, 1, 10),
      lineStyle: sanitizeLineStyle(o.lineStyle),
      ...(typeof o.labelA === 'string' && o.labelA.trim() ? { labelA: o.labelA.trim().slice(0, 8) } : {}),
      ...(typeof o.labelB === 'string' && o.labelB.trim() ? { labelB: o.labelB.trim().slice(0, 8) } : {}),
      ...(o.showLength === true ? { showLength: true } : {}),
      ...framePatch,
    }
  }
  if (o.kind === 'vector3d') {
    return {
      kind: 'vector3d',
      id,
      from: sanitizeVec3(o.from),
      to: sanitizeVec3(o.to),
      color,
      size: finiteNum(o.size, 2.6, 1, 10),
      ...(typeof o.label === 'string' && o.label.trim() ? { label: o.label.trim().slice(0, 16) } : {}),
      ...(o.showCoords === true ? { showCoords: true } : {}),
      ...framePatch,
    }
  }
  if (o.kind === 'stroke3d') {
    if (!Array.isArray(o.points) || o.points.length < 2) return null
    const pts: Vec3[] = []
    for (const item of o.points) {
      pts.push(sanitizeVec3(item))
      if (pts.length >= SPACE3D_MAX_STROKE_POINTS) break
    }
    return {
      kind: 'stroke3d',
      id,
      points: pts,
      color,
      size: finiteNum(o.size, 2.4, 1, 12),
      lineStyle: sanitizeLineStyle(o.lineStyle),
      ...framePatch,
    }
  }
  if (o.kind === 'polygon3d') {
    if (!Array.isArray(o.points) || o.points.length < 3) return null
    const pts: Vec3[] = []
    for (const item of o.points) {
      pts.push(sanitizeVec3(item))
      if (pts.length >= 24) break
    }
    return {
      kind: 'polygon3d',
      id,
      points: pts,
      color,
      fill: hexColor(o.fill, '#38bdf8'),
      opacity: finiteNum(o.opacity, 0.28, 0.05, 0.9),
      ...(typeof o.label === 'string' && o.label.trim() ? { label: o.label.trim().slice(0, 24) } : {}),
      ...framePatch,
    }
  }
  if (o.kind === 'solid3d') {
    const solid = typeof o.solid === 'string' && (SPACE3D_SOLID_KINDS as readonly string[]).includes(o.solid)
      ? (o.solid as Space3DSolidKind)
      : null
    if (!solid) return null
    return {
      kind: 'solid3d',
      id,
      solid,
      center: sanitizeVec3(o.center),
      a: finiteNum(o.a, 3, 0.4, 14),
      b: finiteNum(o.b, 3, 0.4, 14),
      h: finiteNum(o.h, 3.4, 0.4, 14),
      color,
      fill: hexColor(o.fill, '#38bdf8'),
      opacity: finiteNum(o.opacity, 0.16, 0, 0.85),
      showLabels: o.showLabels !== false,
      wireframe: o.wireframe === true,
      ...framePatch,
    }
  }
  if (o.kind === 'surface3d') {
    const expr = typeof o.expr === 'string' ? o.expr.trim().slice(0, 140) : ''
    if (!expr) return null
    return {
      kind: 'surface3d',
      id,
      expr,
      span: finiteNum(o.span, 3, 1, 8),
      color,
      opacity: finiteNum(o.opacity, 0.65, 0.1, 0.95),
      wireframe: o.wireframe !== false,
      ...framePatch,
    }
  }
  if (o.kind === 'planeEq3d') {
    const a = finiteNum(o.a, 0, -50, 50)
    const b = finiteNum(o.b, 0, -50, 50)
    const c = finiteNum(o.c, 1, -50, 50)
    if (Math.hypot(a, b, c) < 1e-6) return null
    return {
      kind: 'planeEq3d',
      id,
      a,
      b,
      c,
      d: finiteNum(o.d, 0, -50, 50),
      span: finiteNum(o.span, 3.5, 1, 10),
      color,
      opacity: finiteNum(o.opacity, 0.24, 0.05, 0.85),
      showNormal: o.showNormal !== false,
      ...(typeof o.label === 'string' && o.label.trim() ? { label: o.label.trim().slice(0, 32) } : {}),
      ...framePatch,
    }
  }
  if (o.kind === 'sphereEq3d') {
    return {
      kind: 'sphereEq3d',
      id,
      center: sanitizeVec3(o.center),
      radius: finiteNum(o.radius, 2.2, 0.3, 10),
      color,
      opacity: finiteNum(o.opacity, 0.18, 0.04, 0.85),
      ...(typeof o.label === 'string' && o.label.trim() ? { label: o.label.trim().slice(0, 32) } : {}),
      ...framePatch,
    }
  }
  if (o.kind === 'curve3d') {
    const exprX = typeof o.exprX === 'string' ? o.exprX.trim().slice(0, 100) : ''
    const exprY = typeof o.exprY === 'string' ? o.exprY.trim().slice(0, 100) : ''
    const exprZ = typeof o.exprZ === 'string' ? o.exprZ.trim().slice(0, 100) : ''
    if (!exprX || !exprY || !exprZ) return null
    const tMin = finiteNum(o.tMin, 0, -100, 100)
    const tMax = finiteNum(o.tMax, 12.56, -100, 100)
    return {
      kind: 'curve3d',
      id,
      exprX,
      exprY,
      exprZ,
      tMin: Math.min(tMin, tMax),
      tMax: Math.max(tMin + 0.1, tMax),
      color,
      size: finiteNum(o.size, 2.6, 1, 8),
      ...(typeof o.label === 'string' && o.label.trim() ? { label: o.label.trim().slice(0, 36) } : {}),
      ...framePatch,
    }
  }
  if (o.kind === 'experiment3d') {
    const experimentId = typeof o.experimentId === 'string' && (ALL_SPACE3D_EXPERIMENT_IDS as readonly string[]).includes(o.experimentId)
      ? (o.experimentId as Space3DExperimentId)
      : null
    if (!experimentId) return null
    const params: number[] = []
    if (Array.isArray(o.params)) {
      for (const item of o.params) {
        params.push(finiteNum(item, 0, -1000, 1000))
        if (params.length >= 6) break
      }
    }
    return {
      kind: 'experiment3d',
      id,
      experimentId,
      variant: typeof o.variant === 'string' ? o.variant.trim().slice(0, 40) : '',
      params,
      running: o.running === true,
      clock: finiteNum(o.clock, 0, 0, 1e6),
      ...framePatch,
    }
  }
  if (o.kind === 'dim3d') {
    const dim = typeof o.dim === 'string' && (SPACE3D_DIM_KINDS as readonly string[]).includes(o.dim)
      ? (o.dim as Space3DDimKind)
      : null
    if (!dim || !Array.isArray(o.points) || o.points.length < 2) return null
    const plane = sanitizeSpace3DMeasurePlane(o.plane)
    if (!plane) return null
    const pts: Vec3[] = []
    for (const item of o.points) {
      pts.push(sanitizeVec3(item))
      if (pts.length >= 6) break
    }
    return {
      kind: 'dim3d',
      id,
      dim,
      plane,
      points: pts,
      color: hexColor(o.color, '#0369a1'),
      ...(typeof o.textOverride === 'string' && o.textOverride.trim()
        ? { textOverride: o.textOverride.trim().slice(0, 40) }
        : {}),
      ...framePatch,
    }
  }
  return null
}

function sanitizeSpace3DFrame(raw: unknown): Space3DFrame | null {
  if (!raw || typeof raw !== 'object') return null
  const f = raw as Record<string, unknown>
  const id = typeof f.id === 'string' && f.id.trim() ? f.id.trim().slice(0, 80) : null
  if (!id) return null
  const label = typeof f.label === 'string' && f.label.trim() ? f.label.trim().slice(0, 12) : 'O'
  const scale = typeof f.scale === 'number' && Number.isFinite(f.scale) ? finiteNum(f.scale, 1, 0.5, 2.2) : undefined
  return {
    id,
    label,
    origin: sanitizeVec3(f.origin),
    ...(scale !== undefined && Math.abs(scale - 1) > 1e-4 ? { scale } : {}),
    ...(typeof f.showGrid === 'boolean' ? { showGrid: f.showGrid } : {}),
    ...(typeof f.showAxes === 'boolean' ? { showAxes: f.showAxes } : {}),
  }
}

function sanitizeUnitVec3(raw: unknown, fallback: Vec3): Vec3 {
  const v = sanitizeVec3(raw, fallback)
  const len = Math.hypot(v.x, v.y, v.z)
  if (!Number.isFinite(len) || len < 1e-6) return fallback
  return { x: v.x / len, y: v.y / len, z: v.z / len }
}

function sanitizeSpace3DMeasurePlane(raw: unknown): Space3DMeasurePlane | null {
  if (!raw || typeof raw !== 'object') return null
  const pl = raw as Record<string, unknown>
  const origin = sanitizeVec3(pl.origin)
  const normal = sanitizeUnitVec3(pl.normal, { x: 0, y: 0, z: 1 })
  let uAxis = sanitizeUnitVec3(pl.uAxis, Math.abs(normal.z) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 })
  const uDotN = uAxis.x * normal.x + uAxis.y * normal.y + uAxis.z * normal.z
  const ux = uAxis.x - uDotN * normal.x
  const uy = uAxis.y - uDotN * normal.y
  const uz = uAxis.z - uDotN * normal.z
  const uLen = Math.hypot(ux, uy, uz)
  if (uLen < 1e-5) {
    const ref = Math.abs(normal.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 }
    const cx = ref.y * normal.z - ref.z * normal.y
    const cy = ref.z * normal.x - ref.x * normal.z
    const cz = ref.x * normal.y - ref.y * normal.x
    const cLen = Math.hypot(cx, cy, cz) || 1
    uAxis = { x: cx / cLen, y: cy / cLen, z: cz / cLen }
  } else {
    uAxis = { x: ux / uLen, y: uy / uLen, z: uz / uLen }
  }
  const vAxis: Vec3 = {
    x: normal.y * uAxis.z - normal.z * uAxis.y,
    y: normal.z * uAxis.x - normal.x * uAxis.z,
    z: normal.x * uAxis.y - normal.y * uAxis.x,
  }
  const label = typeof pl.label === 'string' && pl.label.trim() ? pl.label.trim().slice(0, 40) : 'mp (P)'
  return { origin, uAxis, vAxis, normal, label }
}

function sanitizeSpace3DMeasureTool(raw: unknown): Space3DMeasureTool | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  const rawKind = m.kind === 'ruler' ? 'length' : m.kind
  const kind = typeof rawKind === 'string' && (SPACE3D_RULER_KINDS as readonly string[]).includes(rawKind)
    ? (rawKind as Space3DMeasureToolKind)
    : null
  if (!kind) return null
  const plane = sanitizeSpace3DMeasurePlane(m.plane)
  if (!plane) return null
  const defaultSize = kind === 'protractor' ? 2.2 : kind === 'compass' ? 2.0 : kind === 'length' ? 4.5 : 3.2
  const maxSize = kind === 'length' ? 16 : 10
  const size = finiteNum(m.size, defaultSize, 0.7, maxSize)
  const armDeg = kind === 'protractor' ? finiteNum(m.armDeg, 60, 0, 180) : finiteNum(m.armDeg, size, 0, size)
  return {
    kind,
    plane,
    posU: finiteNum(m.posU, 0, -240, 240),
    posV: finiteNum(m.posV, 0, -240, 240),
    angleDeg: ((finiteNum(m.angleDeg, 0, -3600, 3600) % 360) + 360) % 360,
    size,
    armDeg,
    ...(m.flipped === true ? { flipped: true } : {}),
  }
}

export function sanitizeSpace3DState(raw: unknown): Space3DState {
  if (!raw || typeof raw !== 'object') return emptySpace3DState()
  const s = raw as Record<string, unknown>
  const objects: Space3DObject[] = []
  const seen = new Set<string>()
  if (Array.isArray(s.objects)) {
    for (const item of s.objects) {
      const obj = sanitizeSpace3DObject(item)
      if (!obj || seen.has(obj.id)) continue
      seen.add(obj.id)
      objects.push(obj)
      if (objects.length >= SPACE3D_MAX_OBJECTS) break
    }
  }
  const frames: Space3DFrame[] = []
  const seenFrames = new Set<string>()
  const hasExplicitFrames = Array.isArray(s.frames)
  if (hasExplicitFrames) {
    for (const item of s.frames as unknown[]) {
      const fr = sanitizeSpace3DFrame(item)
      if (!fr || seenFrames.has(fr.id)) continue
      seenFrames.add(fr.id)
      frames.push(fr)
      if (frames.length >= SPACE3D_MAX_FRAMES) break
    }
  } else {
    frames.push(defaultSpace3DFrame())
  }
  const rawActiveFrame = typeof s.activeFrameId === 'string' ? s.activeFrameId.trim() : ''
  const activeFrameId = frames.length > 0
    ? frames.some((f) => f.id === rawActiveFrame)
      ? rawActiveFrame
      : frames[0].id
    : undefined
  const wp = s.workplane
  const workplane: Space3DWorkplane = wp === 'xy' || wp === 'xz' || wp === 'yz' || wp === 'view' ? wp : 'xy'
  const measureTool = sanitizeSpace3DMeasureTool(s.measureTool)
  return {
    camera: sanitizeSpace3DCamera(s.camera),
    objects,
    frames,
    activeFrameId,
    ...(measureTool ? { measureTool } : {}),
    workplane,
    workplaneOffset: finiteNum(s.workplaneOffset, 0, -10, 10),
    showAxes: s.showAxes !== false,
    showGrid: s.showGrid !== false,
    showHiddenDashed: s.showHiddenDashed !== false,
  }
}
