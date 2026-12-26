'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Cuboid,
  Eye,
  FlaskConical,
  FlipVertical2,
  Grid3x3,
  Layers,
  LineChart,
  Map as MapIcon,
  Minus,
  MousePointer2,
  Orbit,
  Palette,
  Pause,
  PenLine,
  Pentagon,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Ruler,
  RulerDimensionLine,
  Search,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMobileVisibleFrame } from './use-mobile-visible-frame'
import {
  ALL_SPACE3D_EXPERIMENTS,
  DEFAULT_SPACE3D_CAMERA,
  SPACE3D_DEFAULT_FRAME_ID,
  SPACE3D_DIM_TOOLS,
  SPACE3D_EXPERIMENT_SUBJECTS,
  SPACE3D_MAX_FRAMES,
  SPACE3D_RULER_KINDS,
  SPACE3D_SOLIDS_META,
  angleAtPlace3D,
  buildExperiment3DScene,
  buildPlaneFromEdgeAndPoint3D,
  buildPlaneFromThreePoints3D,
  buildPlaneFromTwoEdges3D,
  cameraFacingMeasurePlane3D,
  chainFromDim3D,
  collectSnapCandidates3D,
  collectSpace3DEdges,
  composeDim3D,
  buildQuickExtension3D,
  collectExtendedLineSnaps3D,
  computeFrameDragOrigin3D,
  createExperiment3DObject,
  createMeasureToolOnPlane3D,
  defaultSpace3DFrame,
  dim3DClicksNeeded,
  experiment3DDef,
  findDominantCenterFrame3D,
  findNearestEdgePoint3D,
  findNearestSnap3D,
  findSpace3DFrameAtMinimapPx,
  findSpace3DFrameAtXY,
  formatCoord3D,
  formatSpace3DMeasure,
  getActiveSpace3DFrame,
  getSpace3DFrames,
  hitTestSpace3DCircle,
  hitTestSpace3DDim,
  hitTestSpace3DEdge,
  hitTestSpace3DFrameAxis,
  hitTestSpace3DMeasureTool,
  hitTestSpace3DObject,
  hitTestSpace3DPlaneSource,
  inferPlaneForEdge3D,
  makeMeasurePlane3D,
  measurePickedArc3D,
  measurePickedCircle3D,
  measurePickedLine3D,
  minimapToWorld3D,
  newWhiteboardId,
  nextIndependentSpace3DFrameSpec,
  nextPoint3DLabel,
  orbitCameraTowardPivot3D,
  paintSpace3D,
  paintSpace3DMinimap,
  pinLineEnds3D,
  projectOnRuler3D,
  projectPoint3D,
  recognizeStraightStroke3D,
  removeSpace3DFrame,
  resolvePointOnExtendedLine3D,
  scaleSpace3DFrame,
  screenToMeasurePlaneUV,
  screenToWorkplane3D,
  snapAngleOnMeasurePlane3D,
  snapUVOnMeasurePlane3D,
  solid3DMeta,
  space3DExperimentVisible,
  space3DFrameAxisLabels,
  space3DFrameScale,
  space3DFrameShowAxes,
  space3DFrameShowGrid,
  standardCameraForFrame3D,
  translateSpace3DFrame,
  v3,
  v3Add,
  v3Dist,
  v3Lerp,
  v3Scale,
  v3Sub,
  world3DToPlane2D,
  cameraBasis,
  type Experiment3DSubject,
  type I18nLabel,
  type Space3DCamera,
  type Space3DCircleCandidate,
  type Space3DComposedDim,
  type Space3DDimChain,
  type Space3DDimTool,
  type Space3DDraft,
  type Space3DEdgeCandidate,
  type Space3DExperimentId,
  type Space3DExperimentObject,
  type Space3DFrame,
  type Space3DMeasureHandle,
  type Space3DMeasurePlane,
  type Space3DMeasureTool,
  type Space3DMeasureToolKind,
  type Space3DMinimapTransform,
  type Space3DObject,
  type Space3DSolidKind,
  type Space3DState,
  type Space3DWorkplane,
  type Vec3,
} from '../lib/teacher-whiteboard'
import { parseMathExpr } from '../lib/curriculum-math-expr'
import { figureStageBadgeLabel, normalizeWhiteboardSearch, type FigureBand, type FigureScope } from '../lib/teacher-whiteboard/figure-grade'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

function say(tr: Tr, label: I18nLabel) {
  return tr(label[0], label[1], label[2], label[3], label[4])
}

type Tool3D = 'orbit' | 'pen' | 'segment' | 'extend' | 'vector' | 'point' | 'polygon' | 'measure' | 'dim' | 'select'

const RULER3D_LABEL: Record<Space3DMeasureToolKind, { vi: string; en: string; zh: string; ja: string; ko: string }> = {
  length: { vi: 'Thước đo chiều dài', en: 'Length ruler', zh: '长度尺', ja: '長さの定規', ko: '길이 자' },
  protractor: { vi: 'Thước đo độ', en: 'Protractor', zh: '量角器', ja: '分度器', ko: '각도기' },
  'set-square-45': { vi: 'Êke 45°', en: '45° set square', zh: '45°三角板', ja: '45°三角定規', ko: '45° 삼각자' },
  'set-square-60': { vi: 'Êke 30°–60°', en: '30°–60° set square', zh: '30°–60°三角板', ja: '30°–60°三角定規', ko: '30°–60° 삼각자' },
  compass: { vi: 'Compa', en: 'Compass', zh: '圆规', ja: 'コンパス', ko: '컴퍼스' },
}

const DIM3D_LABEL: Record<Space3DDimTool, { vi: string; en: string; zh: string; ja: string; ko: string }> = {
  quick: { vi: 'Nhanh', en: 'Quick', zh: '快速', ja: 'クイック', ko: '빠른' },
  linear: { vi: 'Thẳng', en: 'Linear', zh: '线性', ja: '長さ', ko: '선형' },
  aligned: { vi: 'Song song', en: 'Aligned', zh: '对齐', ja: '平行', ko: '정렬' },
  angular: { vi: 'Góc', en: 'Angular', zh: '角度', ja: '角度', ko: '각도' },
  arc: { vi: 'Chiều dài cung', en: 'Arc length', zh: '弧长', ja: '弧長', ko: '호 길이' },
  radius: { vi: 'Bán kính', en: 'Radius', zh: '半径', ja: '半径', ko: '반지름' },
  diameter: { vi: 'Đường kính', en: 'Diameter', zh: '直径', ja: '直径', ko: '지름' },
  jogged: { vi: 'Bán kính gãy', en: 'Jogged', zh: '折弯半径', ja: '折り曲げ半径', ko: '꺾인 반지름' },
  ordinate: { vi: 'Tọa độ', en: 'Ordinate', zh: '坐标', ja: '座標', ko: '좌표' },
  continue: { vi: 'Tiếp tục', en: 'Continue', zh: '连续', ja: '直列', ko: '연속' },
  baseline: { vi: 'Đường gióng', en: 'Baseline', zh: '基线', ja: '並列', ko: '기준선' },
}

function MenuGlyph3D({ children }: { children: ReactNode }) {
  return (
    <svg width="22" height="16" viewBox="0 0 24 16" className="mr-2 shrink-0 text-slate-700" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </g>
    </svg>
  )
}

function Ruler3DGlyph({ id }: { id: Space3DMeasureToolKind }) {
  if (id === 'length') {
    return (
      <MenuGlyph3D>
        <line x1="1" y1="11" x2="23" y2="11" />
        <line x1="3" y1="11" x2="3" y2="6" />
        <line x1="8" y1="11" x2="8" y2="8" />
        <line x1="13" y1="11" x2="13" y2="6" />
        <line x1="18" y1="11" x2="18" y2="8" />
        <line x1="21" y1="11" x2="21" y2="6" />
      </MenuGlyph3D>
    )
  }
  if (id === 'protractor') {
    return (
      <MenuGlyph3D>
        <path d="M3 12 A9 9 0 0 1 21 12" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="12" y1="12" x2="17" y2="5" />
      </MenuGlyph3D>
    )
  }
  if (id === 'set-square-45') {
    return (
      <MenuGlyph3D>
        <polygon points="3,13 21,13 3,3" />
      </MenuGlyph3D>
    )
  }
  if (id === 'set-square-60') {
    return (
      <MenuGlyph3D>
        <polygon points="2,13 22,13 8,3" />
      </MenuGlyph3D>
    )
  }
  return (
    <MenuGlyph3D>
      <circle cx="12" cy="3.2" r="1.3" fill="currentColor" stroke="none" />
      <line x1="12" y1="4.2" x2="6" y2="14" />
      <line x1="12" y1="4.2" x2="18" y2="14" />
      <circle cx="18" cy="14" r="1.1" />
    </MenuGlyph3D>
  )
}

function Dim3DGlyph({ id }: { id: Space3DDimTool }) {
  if (id === 'quick') {
    return (
      <MenuGlyph3D>
        <line x1="2" y1="5" x2="2" y2="12" />
        <line x1="22" y1="5" x2="22" y2="12" />
        <line x1="2" y1="10" x2="8" y2="10" />
        <line x1="16" y1="10" x2="22" y2="10" />
        <path d="M13 3 L9 9 H12 L10 14 L16 7 H13 Z" fill="currentColor" stroke="none" />
      </MenuGlyph3D>
    )
  }
  if (id === 'linear') {
    return (
      <MenuGlyph3D>
        <line x1="3" y1="3" x2="3" y2="12" />
        <line x1="21" y1="3" x2="21" y2="12" />
        <line x1="3" y1="9" x2="21" y2="9" />
        <path d="M6 9 L3 9 L6 7.4 M6 9 L3 9 L6 10.6 M18 9 L21 9 L18 7.4 M18 9 L21 9 L18 10.6" />
      </MenuGlyph3D>
    )
  }
  if (id === 'aligned') {
    return (
      <MenuGlyph3D>
        <line x1="3" y1="3" x2="7" y2="14" />
        <line x1="17" y1="2" x2="21" y2="13" />
        <line x1="4" y1="12" x2="20" y2="4" />
      </MenuGlyph3D>
    )
  }
  if (id === 'angular') {
    return (
      <MenuGlyph3D>
        <line x1="4" y1="13" x2="12" y2="3" />
        <line x1="12" y1="3" x2="21" y2="13" />
        <path d="M10 8 A4 4 0 0 1 15 8" />
      </MenuGlyph3D>
    )
  }
  if (id === 'arc') {
    return (
      <MenuGlyph3D>
        <path d="M3 12 A9 8 0 0 1 21 12" />
        <line x1="3" y1="12" x2="3" y2="15" />
        <line x1="21" y1="12" x2="21" y2="15" />
      </MenuGlyph3D>
    )
  }
  if (id === 'radius') {
    return (
      <MenuGlyph3D>
        <path d="M12 13 A7 7 0 0 1 19 6" />
        <line x1="5" y1="13" x2="16" y2="6" />
      </MenuGlyph3D>
    )
  }
  if (id === 'diameter') {
    return (
      <MenuGlyph3D>
        <circle cx="12" cy="8" r="5.5" />
        <line x1="7" y1="13" x2="17" y2="3" />
      </MenuGlyph3D>
    )
  }
  if (id === 'jogged') {
    return (
      <MenuGlyph3D>
        <path d="M14 12 A6 6 0 0 1 20 6" />
        <path d="M3 13 L8 8 L10 11 L14 7" />
      </MenuGlyph3D>
    )
  }
  if (id === 'ordinate') {
    return (
      <MenuGlyph3D>
        <circle cx="5" cy="11" r="1.4" fill="currentColor" stroke="none" />
        <path d="M5 11 H15 V5 H21" />
      </MenuGlyph3D>
    )
  }
  if (id === 'continue') {
    return (
      <MenuGlyph3D>
        <line x1="2" y1="4" x2="2" y2="12" />
        <line x1="12" y1="4" x2="12" y2="12" />
        <line x1="22" y1="4" x2="22" y2="12" />
        <line x1="2" y1="9" x2="22" y2="9" />
      </MenuGlyph3D>
    )
  }
  return (
    <MenuGlyph3D>
      <line x1="3" y1="2" x2="3" y2="14" />
      <line x1="14" y1="2" x2="14" y2="10" />
      <line x1="22" y1="2" x2="22" y2="14" />
      <line x1="3" y1="7" x2="14" y2="7" />
      <line x1="3" y1="12" x2="22" y2="12" />
    </MenuGlyph3D>
  )
}

type MeasurePickCandidate =
  | {
      kind: 'plane'
      plane: Space3DMeasurePlane
      previewPoints: Vec3[]
      centerWorld?: Vec3
      dirWorld?: Vec3
      secondDirWorld?: Vec3
      size?: number
      label: string
    }
  | { kind: 'edge'; edge: Space3DEdgeCandidate; label: string }
  | { kind: 'point'; pos: Vec3; pointLabel?: string; label: string }
  | { kind: 'invalid'; label: string }

type Graph3DTab = 'surface' | 'plane' | 'sphere' | 'curve'

type PendingInsert3D =
  | { kind: 'experiment'; experimentId: Space3DExperimentId; title: string; sourceMenu: 'experiment' }
  | {
      kind: 'solid'
      solid: Space3DSolidKind
      a: number
      b: number
      h: number
      wireframe: boolean
      showLabels: boolean
      color: string
      title: string
      sourceMenu: 'solid'
    }
  | {
      kind: 'surface'
      expr: string
      span: number
      color: string
      title: string
      sourceMenu: 'graph'
    }
  | {
      kind: 'plane'
      a: number
      b: number
      c: number
      d: number
      label: string
      color: string
      title: string
      sourceMenu: 'graph'
    }
  | {
      kind: 'sphere'
      cx: number
      cy: number
      cz: number
      radius: number
      color: string
      title: string
      sourceMenu: 'graph'
    }
  | {
      kind: 'curve'
      exprX: string
      exprY: string
      exprZ: string
      tMin: number
      tMax: number
      color: string
      title: string
      sourceMenu: 'graph'
    }
  | {
      kind: 'vector'
      x: number
      y: number
      z: number
      color: string
      title: string
      sourceMenu: 'graph'
    }

const MAP3D_W = 180
const MAP3D_H = 116

const PLANE_COLOR_SWATCHES: { hex: string; label: string }[] = [
  { hex: '#0284c7', label: 'Xanh trời' },
  { hex: '#2563eb', label: 'Xanh dương' },
  { hex: '#10b981', label: 'Xanh ngọc' },
  { hex: '#16a34a', label: 'Xanh lá' },
  { hex: '#f59e0b', label: 'Vàng hổ phách' },
  { hex: '#f97316', label: 'Cam' },
  { hex: '#e11d48', label: 'Đỏ hồng' },
  { hex: '#ec4899', label: 'Hồng' },
  { hex: '#7c3aed', label: 'Tím' },
  { hex: '#475569', label: 'Xám đá' },
]

/** Biểu tượng điểm mũi tên chỉ 4 hướng (lên, xuống, trái, phải) để cầm kéo hệ trục tọa độ. */
function FourWayArrowIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12 2.2v19.6" />
      <path d="M2.2 12h19.6" />
      <path d="M8.8 5.4L12 2.2l3.2 3.2" />
      <path d="M8.8 18.6L12 21.8l3.2-3.2" />
      <path d="M5.4 8.8L2.2 12l3.2 3.2" />
      <path d="M18.6 8.8L21.8 12l-3.2 3.2" />
    </svg>
  )
}

const SURFACE_PRESETS: { label: string; expr: string; span: number }[] = [
  { label: 'Paraboloid', expr: 'x^2 + y^2', span: 2.2 },
  { label: 'Yên ngựa', expr: '(x^2 - y^2) / 2', span: 2.6 },
  { label: 'Sóng 3D', expr: 'sin(x) * cos(y) * 1.6 + 1.2', span: 3.2 },
  { label: 'Sóng đồng tâm', expr: '1.4 * sin(sqrt(x^2 + y^2) * 2.2) / (1 + 0.25*(x^2+y^2)) + 1.2', span: 3.2 },
  { label: 'Chuông Gauss', expr: '3.2 * exp(-(x^2 + y^2) / 3.5)', span: 3.0 },
  { label: 'Mặt nón', expr: 'sqrt(x^2 + y^2)', span: 2.8 },
]

const CURVE_PRESETS: { label: string; x: string; y: string; z: string; tMin: number; tMax: number }[] = [
  { label: 'Xoắn ốc lò xo', x: '1.8*cos(t)', y: '1.8*sin(t)', z: '0.32*t', tMin: 0, tMax: 12.56 },
  { label: 'Đường tròn z = 2', x: '2*cos(t)', y: '2*sin(t)', z: '2', tMin: 0, tMax: 6.283 },
  { label: 'Đường thẳng Oxyz', x: '1 + t', y: '-1 + 1.5*t', z: '0.5 + 0.8*t', tMin: -2.5, tMax: 2.5 },
  { label: 'Nút ba lá 3D', x: 'sin(t) + 2*sin(2*t)', y: 'cos(t) - 2*cos(2*t)', z: '1.8 - sin(3*t)', tMin: 0, tMax: 6.283 },
]

export type TeacherWhiteboard3DCanvasProps = {
  space3d: Space3DState
  onSpace3DChange: (next: Space3DState, cameraOnly?: boolean) => void
  onToggle2DMode?: () => void
  readOnly?: boolean
  simHost?: boolean
  followedSimRef?: { current: number | null }
  onSim?: (sim: number) => void
  onClaimSim?: () => void
  band?: FigureBand | null
  scope?: FigureScope
  onScope?: (scope: FigureScope) => void
  tr: Tr
}

export function TeacherWhiteboard3DCanvas({
  space3d,
  onSpace3DChange,
  onToggle2DMode,
  readOnly = false,
  simHost = true,
  followedSimRef,
  onSim,
  onClaimSim,
  band = null,
  scope = 'all',
  onScope,
  tr,
}: TeacherWhiteboard3DCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const mapTfRef = useRef<Space3DMinimapTransform | null>(null)
  const minimapDragRef = useRef<{
    startClientX: number
    startClientY: number
    moved: boolean
    hitFrame: Space3DFrame | null
  } | null>(null)
  const camAnimRafRef = useRef<number | null>(null)
  const frameHandleRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const frameDragRef = useRef<{
    frameId: string
    startOrigin: Vec3
    startScreen: { x: number; y: number }
    moved: boolean
    lastSyncMs: number
  } | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const stateRef = useRef(space3d)
  stateRef.current = space3d

  const [tool, setTool] = useState<Tool3D>('orbit')
  const [color, setColor] = useState<string>('#1d4ed8')
  const [dashed, setDashed] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null)
  const [autoSpin, setAutoSpin] = useState(false)
  const [expPanelCollapsed, setExpPanelCollapsed] = useState(false)
  const [minimapCollapsed, setMinimapCollapsed] = useState(false)
  const [boardBox, setBoardBox] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [draggingFrameId, setDraggingFrameId] = useState<string | null>(null)
  const [pendingInsert, setPendingInsert] = useState<PendingInsert3D | null>(null)
  const [mergeFrameId, setMergeFrameId] = useState<string>(SPACE3D_DEFAULT_FRAME_ID)

  // Floating menus
  const [openMenu, setOpenMenu] = useState<null | 'solid' | 'graph' | 'experiment' | 'color' | 'ruler' | 'dim'>(null)
  const [expSubject, setExpSubject] = useState<Experiment3DSubject>('geometry')
  const [expQuery, setExpQuery] = useState('')
  const [solidPick, setSolidPick] = useState<Space3DSolidKind>('square-pyramid')
  const [solidA, setSolidA] = useState('3')
  const [solidB, setSolidB] = useState('3')
  const [solidH, setSolidH] = useState('3.6')
  const [solidWireframe, setSolidWireframe] = useState(false)
  const [solidShowLabels, setSolidShowLabels] = useState(true)

  // Graph 3D form state
  const [graphTab, setGraphTab] = useState<Graph3DTab>('surface')
  const [surfExpr, setSurfExpr] = useState('x^2 + y^2')
  const [surfSpan, setSurfSpan] = useState('2.2')
  const [planeA, setPlaneA] = useState('1')
  const [planeB, setPlaneB] = useState('1')
  const [planeC, setPlaneC] = useState('2')
  const [planeD, setPlaneD] = useState('-4')
  const [sphX, setSphX] = useState('0')
  const [sphY, setSphY] = useState('0')
  const [sphZ, setSphZ] = useState('2')
  const [sphR, setSphR] = useState('2')
  const [curveX, setCurveX] = useState('1.8*cos(t)')
  const [curveY, setCurveY] = useState('1.8*sin(t)')
  const [curveZ, setCurveZ] = useState('0.32*t')
  const [curveTMin, setCurveTMin] = useState('0')
  const [curveTMax, setCurveTMax] = useState('12.56')
  const [vecX, setVecX] = useState('2')
  const [vecY, setVecY] = useState('3')
  const [vecZ, setVecZ] = useState('2')
  const [graphError, setGraphError] = useState('')

  // Live drawing & hover snap state
  const [draft, setDraft] = useState<Space3DDraft | null>(null)
  const draftRef = useRef<Space3DDraft | null>(null)
  draftRef.current = draft
  const [snapPreview, setSnapPreview] = useState<{ pos: Vec3; label?: string; kind: string } | null>(null)
  const [polyPts, setPolyPts] = useState<Vec3[]>([])
  const polyPtsRef = useRef<Vec3[]>([])
  polyPtsRef.current = polyPts

  // Plane selection by 2 intersecting or parallel edges + live color editing
  const [planePickMode, setPlanePickMode] = useState<'two-edges' | 'vertices'>('two-edges')
  const [pickedEdge1, setPickedEdge1] = useState<Space3DEdgeCandidate | null>(null)
  const pickedEdge1Ref = useRef<Space3DEdgeCandidate | null>(null)
  pickedEdge1Ref.current = pickedEdge1
  const [hoverEdge, setHoverEdge] = useState<Space3DEdgeCandidate | null>(null)
  const [planePickFeedback, setPlanePickFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [lastPlaneMeta, setLastPlaneMeta] = useState<{ id: string; relation: 'intersecting' | 'parallel'; label: string } | null>(null)

  // Extend existing 3D line / edge tool
  const [extendEdge, setExtendEdge] = useState<Space3DEdgeCandidate | null>(null)
  const extendEdgeRef = useRef<Space3DEdgeCandidate | null>(null)
  extendEdgeRef.current = extendEdge
  const [extendHoverEdge, setExtendHoverEdge] = useState<Space3DEdgeCandidate | null>(null)
  const [extendDashed, setExtendDashed] = useState(true)
  const extendDraggingRef = useRef(false)

  // 3D Rulers (5 loại giống 2D: thước thẳng, đo độ, êke 45°, êke 30°–60°, compa)
  const [measureKind, setMeasureKind] = useState<Space3DMeasureToolKind>('length')
  const [measurePickingPlane, setMeasurePickingPlane] = useState(false)
  const [measurePickEdge, setMeasurePickEdge] = useState<Space3DEdgeCandidate | null>(null)
  const measurePickEdgeRef = useRef<Space3DEdgeCandidate | null>(null)
  measurePickEdgeRef.current = measurePickEdge
  const [measurePickPoints, setMeasurePickPoints] = useState<{ pos: Vec3; label?: string }[]>([])
  const measurePickPointsRef = useRef<{ pos: Vec3; label?: string }[]>([])
  measurePickPointsRef.current = measurePickPoints
  const [measureHover, setMeasureHover] = useState<MeasurePickCandidate | null>(null)
  const [measureFeedback, setMeasureFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [activeMeasureHandle, setActiveMeasureHandle] = useState<Space3DMeasureHandle | null>(null)
  const measureDragRef = useRef<{
    handle: Space3DMeasureHandle
    startTool: Space3DMeasureTool
    startUV: { u: number; v: number }
    lastSyncMs: number
  } | null>(null)

  // 3D CAD Dimension tools (toàn bộ 11 công cụ Đo giống bảng phẳng 2D)
  const [dimTool, setDimTool] = useState<Space3DDimTool | null>(null)
  const [dimPlane, setDimPlane] = useState<Space3DMeasurePlane | null>(null)
  const [dimLine, setDimLine] = useState<Space3DEdgeCandidate | null>(null)
  const [dimLine2, setDimLine2] = useState<Space3DEdgeCandidate | null>(null)
  const [dimCircle, setDimCircle] = useState<Space3DCircleCandidate | null>(null)
  const [dimPoint, setDimPoint] = useState<Vec3 | null>(null)
  const [dimPicks, setDimPicks] = useState<Vec3[]>([])
  const [dimChain, setDimChain] = useState<Space3DDimChain | null>(null)
  const [dimFeedback, setDimFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const dimStateRef = useRef({
    tool: dimTool,
    plane: dimPlane,
    line: dimLine,
    line2: dimLine2,
    circle: dimCircle,
    point: dimPoint,
    picks: dimPicks,
    chain: dimChain,
  })
  dimStateRef.current = {
    tool: dimTool,
    plane: dimPlane,
    line: dimLine,
    line2: dimLine2,
    circle: dimCircle,
    point: dimPoint,
    picks: dimPicks,
    chain: dimChain,
  }

  // 3D freehand pen straight-line recognition (hold-still + release recognition)
  const penHoldTimerRef = useRef<number | null>(null)
  const penRawPointsRef = useRef<Vec3[]>([])
  const [lastAutoStraight, setLastAutoStraight] = useState<{
    id: string
    rawPoints: Vec3[]
    color: string
    size: number
    dashed: boolean
    length: number
  } | null>(null)

  const clearPenHoldTimer = useCallback(() => {
    if (penHoldTimerRef.current != null) {
      window.clearTimeout(penHoldTimerRef.current)
      penHoldTimerRef.current = null
    }
  }, [])

  useEffect(() => clearPenHoldTimer, [clearPenHoldTimer])

  // Clear edge-picking highlights whenever leaving polygon two-edges mode
  useEffect(() => {
    if (tool !== 'polygon' || planePickMode !== 'two-edges') {
      setPickedEdge1(null)
      pickedEdge1Ref.current = null
      setHoverEdge(null)
      setPlanePickFeedback(null)
    }
  }, [planePickMode, tool])

  // Clear extend-line state when leaving extend tool
  useEffect(() => {
    if (tool !== 'extend') {
      setExtendEdge(null)
      extendEdgeRef.current = null
      setExtendHoverEdge(null)
      extendDraggingRef.current = false
    }
  }, [tool])

  const extendSnapCandidates = useMemo(() => {
    if (tool !== 'extend' || !extendEdge) return []
    return collectExtendedLineSnaps3D(space3d, simRef.current, extendEdge).slice(0, 6)
  }, [extendEdge, space3d, tool])

  // Clear plane-picking preview when leaving measure plane-picking mode
  useEffect(() => {
    if (tool !== 'measure' || !measurePickingPlane) {
      setMeasurePickEdge(null)
      measurePickEdgeRef.current = null
      setMeasurePickPoints([])
      measurePickPointsRef.current = []
      setMeasureHover(null)
      setMeasureFeedback(null)
    }
  }, [measurePickingPlane, tool])

  const livePlaneCandidate = useMemo(() => {
    if (tool !== 'polygon' || planePickMode !== 'two-edges') return null
    if (!pickedEdge1 || !hoverEdge || pickedEdge1.id === hoverEdge.id) return null
    return buildPlaneFromTwoEdges3D(pickedEdge1, hoverEdge)
  }, [hoverEdge, pickedEdge1, planePickMode, tool])

  const highlightedEdgesForRender = useMemo(() => {
    const list: { a: Vec3; b: Vec3; color?: string; label?: string }[] = []
    if (tool === 'polygon' && planePickMode === 'two-edges') {
      if (pickedEdge1) {
        list.push({
          a: pickedEdge1.a,
          b: pickedEdge1.b,
          color: '#ea580c',
          label: pickedEdge1.label ? `Cạnh 1 (${pickedEdge1.label})` : 'Cạnh 1',
        })
      }
      if (hoverEdge && (!pickedEdge1 || hoverEdge.id !== pickedEdge1.id)) {
        const hoverColor = !pickedEdge1
          ? '#0284c7'
          : livePlaneCandidate?.ok
            ? '#10b981'
            : '#e11d48'
        list.push({
          a: hoverEdge.a,
          b: hoverEdge.b,
          color: hoverColor,
          label: hoverEdge.label
            ? pickedEdge1
              ? `Cạnh 2 (${hoverEdge.label})`
              : hoverEdge.label
            : pickedEdge1
              ? 'Cạnh 2'
              : undefined,
        })
      }
    } else if (tool === 'measure' && measurePickingPlane) {
      if (measurePickEdge) {
        list.push({
          a: measurePickEdge.a,
          b: measurePickEdge.b,
          color: '#ea580c',
          label: measurePickEdge.label ? `Đường 1 (${measurePickEdge.label})` : 'Đường 1',
        })
      }
      if (measureHover?.kind === 'edge') {
        list.push({
          a: measureHover.edge.a,
          b: measureHover.edge.b,
          color: '#0284c7',
          label: measureHover.edge.label,
        })
      }
    } else if (tool === 'extend') {
      if (extendEdge) {
        list.push({
          a: extendEdge.a,
          b: extendEdge.b,
          color: '#ea580c',
          label: extendEdge.label ? `Đường gốc (${extendEdge.label})` : 'Đường gốc',
        })
      } else if (extendHoverEdge) {
        list.push({
          a: extendHoverEdge.a,
          b: extendHoverEdge.b,
          color: '#0284c7',
          label: extendHoverEdge.label,
        })
      }
    } else if (tool === 'dim') {
      if (dimLine) {
        list.push({
          a: dimLine.a,
          b: dimLine.b,
          color: '#ea580c',
          label: dimLine.label || 'Cạnh 1',
        })
      }
      if (dimLine2) {
        list.push({
          a: dimLine2.a,
          b: dimLine2.b,
          color: '#0284c7',
          label: dimLine2.label || 'Cạnh 2',
        })
      }
    }
    return list.length > 0 ? list : undefined
  }, [dimLine, dimLine2, extendEdge, extendHoverEdge, hoverEdge, livePlaneCandidate, measureHover, measurePickEdge, measurePickingPlane, pickedEdge1, planePickMode, tool])

  const highlightedPointsForRender = useMemo(() => {
    if (tool === 'extend' && extendEdge && extendSnapCandidates.length > 0) {
      return extendSnapCandidates.map((cand) => ({
        pos: cand.pos,
        label: cand.label,
        color: cand.kind === 'edge-intersection' ? '#10b981' : cand.kind === 'plane-intersection' ? '#0284c7' : '#f59e0b',
      }))
    }
    if (tool === 'measure' && measurePickingPlane) {
      const list: { pos: Vec3; label?: string; color?: string }[] = measurePickPoints.map((pt, idx) => ({
        pos: pt.pos,
        label: pt.label || `Điểm ${idx + 1}`,
        color: '#ea580c',
      }))
      if (measureHover?.kind === 'point') {
        list.push({ pos: measureHover.pos, label: measureHover.pointLabel || 'Điểm', color: '#0284c7' })
      }
      return list.length > 0 ? list : undefined
    }
    if (tool === 'dim') {
      const list: { pos: Vec3; label?: string; color?: string }[] = []
      if (dimPoint) list.push({ pos: dimPoint, label: 'Điểm đo', color: '#ea580c' })
      dimPicks.forEach((p, idx) => list.push({ pos: p, label: `P${idx + 1}`, color: '#ea580c' }))
      return list.length > 0 ? list : undefined
    }
    return undefined
  }, [dimPicks, dimPoint, extendEdge, extendSnapCandidates, measureHover, measurePickPoints, measurePickingPlane, tool])

  const planePreviewForRender = useMemo(() => {
    if (tool === 'measure' && measurePickingPlane && measureHover?.kind === 'plane') {
      return {
        points: measureHover.previewPoints,
        color: '#0284c7',
        label: measureHover.plane.label,
      }
    }
    if (!livePlaneCandidate || !livePlaneCandidate.ok) return null
    return {
      points: livePlaneCandidate.points,
      color,
      label: livePlaneCandidate.label,
    }
  }, [color, livePlaneCandidate, measureHover, measurePickingPlane, tool])

  const selectedObj = useMemo(
    () => (selectedId ? space3d.objects.find((o) => o.id === selectedId) ?? null : null),
    [selectedId, space3d.objects],
  )
  const selectedPlane = selectedObj && (selectedObj.kind === 'polygon3d' || selectedObj.kind === 'planeEq3d')
    ? selectedObj
    : null
  const selectedSegment = selectedObj && (selectedObj.kind === 'segment3d' || selectedObj.kind === 'vector3d')
    ? selectedObj
    : null

  // Simulation time ref
  const simRef = useRef(0)
  const simHostRef = useRef(simHost)
  simHostRef.current = simHost
  const onSimRef = useRef(onSim)
  onSimRef.current = onSim
  const onClaimSimRef = useRef(onClaimSim)
  onClaimSimRef.current = onClaimSim

  // Multi-touch & pointer tracking
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const orbitRef = useRef<{
    x: number
    y: number
    startSX: number
    startSY: number
    button: number
    moved: boolean
    yaw: number
    pitch: number
    target: Vec3
    pivot: Vec3
    dominantFrameId: string | null
    promotedFrame: boolean
    pan: boolean
  } | null>(null)
  const pinchRef = useRef<{
    dist: number
    midX: number
    midY: number
    cam: Space3DCamera
  } | null>(null)

  const visibleFrame = useMobileVisibleFrame()

  const frames = useMemo(() => getSpace3DFrames(space3d), [space3d])
  const activeFrame = useMemo(() => getActiveSpace3DFrame(space3d), [space3d])
  const selectedFrame = useMemo(
    () => (selectedFrameId ? frames.find((f) => f.id === selectedFrameId) ?? null : null),
    [frames, selectedFrameId],
  )
  const mainFrameId = frames[0]?.id ?? SPACE3D_DEFAULT_FRAME_ID

  const allExperiments = useMemo(
    () => space3d.objects.filter((o): o is Space3DExperimentObject => o.kind === 'experiment3d'),
    [space3d.objects],
  )

  // Active experiment on board: selected experiment -> latest experiment in active frame -> latest experiment overall
  const activeExperiment = useMemo<Space3DExperimentObject | null>(() => {
    if (selectedId) {
      const sel = allExperiments.find((item) => item.id === selectedId)
      if (sel) return sel
    }
    for (let i = allExperiments.length - 1; i >= 0; i -= 1) {
      const item = allExperiments[i]
      const fid = item.frameId ?? mainFrameId
      if (fid === activeFrame.id) return item
    }
    return allExperiments[allExperiments.length - 1] ?? null
  }, [activeFrame.id, allExperiments, mainFrameId, selectedId])

  const activeExperimentDef = activeExperiment ? experiment3DDef(activeExperiment.experimentId) : null
  const activeExperimentMetrics = useMemo(() => {
    if (!activeExperiment) return []
    return buildExperiment3DScene(activeExperiment, simRef.current).metrics
  }, [activeExperiment])

  const hasRunningAnimation = useMemo(
    () => autoSpin || space3d.objects.some((o) => o.kind === 'experiment3d' && o.running),
    [autoSpin, space3d.objects],
  )

  const updateCamera = useCallback(
    (cam: Space3DCamera) => {
      const clamped: Space3DCamera = {
        ...cam,
        pitch: Math.max(-1.45, Math.min(1.45, cam.pitch)),
        zoom: Math.max(18, Math.min(200, cam.zoom)),
      }
      const next: Space3DState = { ...stateRef.current, camera: clamped }
      stateRef.current = next
      onSpace3DChange(next, true)
    },
    [onSpace3DChange],
  )

  const commitState = useCallback(
    (next: Space3DState) => {
      stateRef.current = next
      onSpace3DChange(next, false)
    },
    [onSpace3DChange],
  )

  const stopCameraAnim = useCallback(() => {
    if (camAnimRafRef.current != null) {
      cancelAnimationFrame(camAnimRafRef.current)
      camAnimRafRef.current = null
    }
  }, [])

  useEffect(() => stopCameraAnim, [stopCameraAnim])

  const focusFrame = useCallback(
    (frame: Space3DFrame, resetView = true) => {
      stopCameraAnim()
      const cur = stateRef.current
      const curFrames = getSpace3DFrames(cur)
      const wrap = wrapRef.current
      const vw = Math.max(240, wrap?.clientWidth || boardBox.w || 900)
      const vh = Math.max(200, wrap?.clientHeight || boardBox.h || 620)
      const targetCam: Space3DCamera = resetView
        ? standardCameraForFrame3D(cur, frame, vw, vh)
        : {
            ...cur.camera,
            target: { x: frame.origin.x, y: frame.origin.y, z: frame.origin.z + DEFAULT_SPACE3D_CAMERA.target.z * space3DFrameScale(frame) },
          }

      const frameMainId = curFrames[0]?.id ?? SPACE3D_DEFAULT_FRAME_ID
      const expInFrame = cur.objects
        .filter((o): o is Space3DExperimentObject => o.kind === 'experiment3d' && (o.frameId ?? frameMainId) === frame.id)
      if (expInFrame.length > 0) {
        setSelectedId(expInFrame[expInFrame.length - 1].id)
      }
      if (resetView) setAutoSpin(false)

      const startCam = { ...cur.camera, target: { ...cur.camera.target } }
      // Chuyển góc yaw theo cung ngắn nhất để camera lướt mượt về góc nhìn tiêu chuẩn
      let deltaYaw = ((targetCam.yaw - startCam.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI
      if (!Number.isFinite(deltaYaw)) deltaYaw = 0

      const alreadyClose =
        Math.abs(deltaYaw) < 0.01
        && Math.abs(targetCam.pitch - startCam.pitch) < 0.01
        && Math.abs(targetCam.zoom - startCam.zoom) < 0.5
        && v3Dist(targetCam.target, startCam.target) < 0.05
        && targetCam.projection === startCam.projection

      if (alreadyClose || typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined') {
        commitState({
          ...cur,
          frames: curFrames,
          activeFrameId: frame.id,
          camera: targetCam,
        })
        return
      }

      // Cập nhật hệ trục đang chọn ngay lập tức, sau đó lướt mượt góc nhìn về chính giữa màn hình
      stateRef.current = {
        ...cur,
        frames: curFrames,
        activeFrameId: frame.id,
        camera: { ...startCam, projection: targetCam.projection },
      }
      const startMs = performance.now()
      const durationMs = 260
      const step = (now: number) => {
        const rawT = Math.max(0, Math.min(1, (now - startMs) / durationMs))
        const ease = 1 - (1 - rawT) * (1 - rawT) * (1 - rawT)
        const interpCam: Space3DCamera = {
          yaw: startCam.yaw + deltaYaw * ease,
          pitch: startCam.pitch + (targetCam.pitch - startCam.pitch) * ease,
          zoom: startCam.zoom + (targetCam.zoom - startCam.zoom) * ease,
          target: v3Lerp(startCam.target, targetCam.target, ease),
          projection: targetCam.projection,
        }
        if (rawT >= 1) {
          camAnimRafRef.current = null
          const latest = stateRef.current
          commitState({
            ...latest,
            frames: getSpace3DFrames(latest),
            activeFrameId: frame.id,
            camera: targetCam,
          })
          return
        }
        updateCamera(interpCam)
        camAnimRafRef.current = requestAnimationFrame(step)
      }
      camAnimRafRef.current = requestAnimationFrame(step)
    },
    [boardBox.h, boardBox.w, commitState, stopCameraAnim, updateCamera],
  )

  const deleteFrame = useCallback(
    (frameId: string) => {
      const next = removeSpace3DFrame(stateRef.current, frameId)
      commitState(next)
      setSelectedId(null)
      setSelectedFrameId((prev) => (prev === frameId ? null : prev))
    },
    [commitState],
  )

  const restoreDefaultFrame = useCallback(() => {
    const cur = stateRef.current
    const curFrames = getSpace3DFrames(cur)
    if (curFrames.length > 0) return
    const base = defaultSpace3DFrame()
    commitState({
      ...cur,
      frames: [base],
      activeFrameId: base.id,
      showGrid: true,
      showAxes: true,
      camera: { ...DEFAULT_SPACE3D_CAMERA, target: { ...DEFAULT_SPACE3D_CAMERA.target } },
    })
    setSelectedFrameId(null)
  }, [commitState])

  const pushObject = useCallback(
    (obj: Space3DObject) => {
      const curFrames = getSpace3DFrames(stateRef.current)
      const activeFr = getActiveSpace3DFrame(stateRef.current)
      const tagged: Space3DObject = obj.frameId ? obj : curFrames.length > 0 ? { ...obj, frameId: activeFr.id } : obj
      const next: Space3DState = {
        ...stateRef.current,
        frames: curFrames,
        activeFrameId: curFrames.length > 0 ? activeFr.id : undefined,
        objects: [...stateRef.current.objects, tagged],
      }
      commitState(next)
      setSelectedFrameId(null)
      setSelectedId(tagged.id)
    },
    [commitState],
  )

  const paintMinimap = useCallback(() => {
    const mapCanvas = mapCanvasRef.current
    const wrap = wrapRef.current
    if (!mapCanvas || !wrap) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pxW = Math.floor(MAP3D_W * dpr)
    const pxH = Math.floor(MAP3D_H * dpr)
    if (mapCanvas.width !== pxW || mapCanvas.height !== pxH) {
      mapCanvas.width = pxW
      mapCanvas.height = pxH
    }
    const ctx = mapCanvas.getContext('2d')
    if (!ctx) return
    const viewW = Math.max(1, wrap.clientWidth)
    const viewH = Math.max(1, wrap.clientHeight)
    mapTfRef.current = paintSpace3DMinimap(ctx, {
      state: stateRef.current,
      width: MAP3D_W,
      height: MAP3D_H,
      dpr,
      liveTime: simRef.current,
      viewWidth: viewW,
      viewHeight: viewH,
    })
  }, [])

  const syncFrameHandlePositions = useCallback((w: number, h: number) => {
    const cur = stateRef.current
    const curFrames = getSpace3DFrames(cur)
    const basis = cameraBasis(cur.camera)
    for (const frame of curFrames) {
      const el = frameHandleRefs.current.get(frame.id)
      if (!el) continue
      const p = projectPoint3D(frame.origin, cur.camera, w, h, basis)
      // Đặt điểm mũi tên 4 hướng ngay phía dưới gốc tọa độ O/O₁ để không che các trục Ox, Oy hay nhãn O
      const hx = p.x
      const hy = p.y + 44
      const inView = p.visible && hx >= -32 && hx <= w + 32 && hy >= -32 && hy <= h + 32
      if (!inView) {
        el.style.opacity = '0'
        el.style.pointerEvents = 'none'
        continue
      }
      el.style.opacity = '1'
      el.style.pointerEvents = 'auto'
      el.style.transform = `translate3d(${hx}px, ${hy}px, 0) translate(-50%, -50%)`
    }
  }, [])

  const paint = useCallback(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const rect = wrap.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = Math.max(1, Math.floor(rect.width))
    const h = Math.max(1, Math.floor(rect.height))
    const pxW = Math.floor(w * dpr)
    const pxH = Math.floor(h * dpr)
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW
      canvas.height = pxH
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    paintSpace3D(ctx, {
      state: stateRef.current,
      width: w,
      height: h,
      dpr,
      liveTime: simRef.current,
      selectedId,
      selectedFrameId,
      draft: draftRef.current,
      snapPreview,
      highlightedEdges: highlightedEdgesForRender,
      highlightedPoints: highlightedPointsForRender,
      planePreview: planePreviewForRender,
      readOnly,
      activeMeasureHandle,
      showWorkplaneHint: tool !== 'orbit' && tool !== 'select' && tool !== 'measure' && tool !== 'extend' && !(tool === 'polygon' && planePickMode === 'two-edges'),
    })
    paintMinimap()
    syncFrameHandlePositions(w, h)
  }, [activeMeasureHandle, highlightedEdgesForRender, highlightedPointsForRender, paintMinimap, planePickMode, planePreviewForRender, readOnly, selectedFrameId, selectedId, snapPreview, syncFrameHandlePositions, tool])

  useEffect(() => {
    paint()
  }, [paint, space3d, draft, snapPreview, minimapCollapsed, highlightedEdgesForRender, highlightedPointsForRender, planePreviewForRender, selectedFrameId, activeMeasureHandle])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const syncBox = () => {
      const w = Math.max(1, Math.floor(wrap.clientWidth))
      const h = Math.max(1, Math.floor(wrap.clientHeight))
      setBoardBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
      paint()
    }
    syncBox()
    const ro = new ResizeObserver(syncBox)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [paint])

  // Animation loop for 3D experiments and optional turntable auto-spin
  useEffect(() => {
    if (!hasRunningAnimation) return
    let raf = 0
    let last = performance.now()
    let lastSent = 0
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (autoSpin && !orbitRef.current && !readOnly) {
        const curState = stateRef.current
        const cur = curState.camera
        const wrap = wrapRef.current
        const dom = wrap
          ? findDominantCenterFrame3D(curState, Math.max(1, wrap.clientWidth), Math.max(1, wrap.clientHeight))
          : null
        if (dom && dom.frame.id !== curState.activeFrameId) {
          const curFrames = getSpace3DFrames(curState)
          const promoted: Space3DState = {
            ...curState,
            frames: curFrames,
            activeFrameId: dom.frame.id,
            camera: {
              ...cur,
              yaw: cur.yaw + dt * 0.45,
              target: v3Lerp(cur.target, dom.pivot, Math.min(1, dt * 4.5)),
            },
          }
          commitState(promoted)
        } else {
          updateCamera({
            ...cur,
            yaw: cur.yaw + dt * 0.45,
            target: dom ? v3Lerp(cur.target, dom.pivot, Math.min(1, dt * 4.5)) : cur.target,
          })
        }
      }
      const runningExp = stateRef.current.objects.some((o) => o.kind === 'experiment3d' && o.running)
      if (runningExp) {
        if (simHostRef.current) {
          simRef.current += dt
          if (now - lastSent > 95) {
            lastSent = now
            onSimRef.current?.(simRef.current)
          }
        } else {
          const followed = followedSimRef?.current
          if (typeof followed === 'number' && Number.isFinite(followed)) {
            simRef.current = followed
          } else {
            simRef.current += dt
          }
        }
      }
      paint()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [autoSpin, followedSimRef, hasRunningAnimation, paint, readOnly, updateCamera])

  // Resolve 3D point under pointer (snaps to vertices / midpoints first, then existing 3D edges, else active workplane)
  const resolvePoint3D = (sx: number, sy: number) => {
    const wrap = wrapRef.current
    if (!wrap) return null
    const w = Math.max(1, wrap.clientWidth)
    const h = Math.max(1, wrap.clientHeight)
    const candidates = collectSnapCandidates3D(stateRef.current, simRef.current)
    const snapped = findNearestSnap3D(sx, sy, candidates, stateRef.current.camera, w, h, 20)
    if (snapped) {
      return {
        pos: snapped.pos,
        snap: { pos: snapped.pos, label: snapped.label, kind: snapped.kind },
      }
    }
    const activeMeasure = stateRef.current.measureTool
    if (activeMeasure && (tool === 'pen' || tool === 'segment' || tool === 'vector' || tool === 'point')) {
      const uv = screenToMeasurePlaneUV(sx, sy, activeMeasure.plane, stateRef.current.camera, w, h)
      if (uv) {
        const onRuler = projectOnRuler3D(activeMeasure, uv.world, 0.3)
        if (onRuler) {
          return {
            pos: onRuler,
            snap: { pos: onRuler, label: tr('Mép thước', 'Ruler edge', '尺边', '定規の辺', '자 모서리'), kind: 'edge' },
          }
        }
      }
    }
    const edgeSnap = findNearestEdgePoint3D(
      stateRef.current,
      sx,
      sy,
      w,
      h,
      simRef.current,
      tool === 'pen' ? 11 : 14,
    )
    if (edgeSnap) {
      return {
        pos: edgeSnap.pos,
        snap: { pos: edgeSnap.pos, label: edgeSnap.label, kind: 'edge' },
      }
    }
    const activeFr = getActiveSpace3DFrame(stateRef.current)
    const wp = screenToWorkplane3D(
      sx,
      sy,
      stateRef.current.camera,
      w,
      h,
      stateRef.current.workplane,
      stateRef.current.workplaneOffset,
      stateRef.current.showGrid && tool !== 'pen',
      activeFr.origin,
    )
    if (!wp) return null
    return { pos: wp, snap: null }
  }

  const updateSelectedPlaneStyle = useCallback(
    (patch: { color?: string; opacity?: number }) => {
      if (!selectedId) return
      const cur = stateRef.current
      let changed = false
      const objects = cur.objects.map((o) => {
        if (o.id !== selectedId) return o
        if (o.kind === 'polygon3d') {
          changed = true
          const nextCol = patch.color ?? o.color
          return {
            ...o,
            color: nextCol,
            fill: nextCol,
            opacity: patch.opacity != null ? Math.max(0.08, Math.min(0.88, patch.opacity)) : o.opacity,
          }
        }
        if (o.kind === 'planeEq3d') {
          changed = true
          return {
            ...o,
            color: patch.color ?? o.color,
            opacity: patch.opacity != null ? Math.max(0.08, Math.min(0.88, patch.opacity)) : o.opacity,
          }
        }
        return o
      })
      if (!changed) return
      if (patch.color) setColor(patch.color)
      commitState({ ...cur, objects })
    },
    [commitState, selectedId],
  )

  const toggleSelectedSegmentDashed = useCallback(() => {
    if (!selectedId) return
    const cur = stateRef.current
    let changed = false
    const objects = cur.objects.map((o) => {
      if (o.id !== selectedId || o.kind !== 'segment3d') return o
      changed = true
      return {
        ...o,
        lineStyle: o.lineStyle === 'dashed' ? ('solid' as const) : ('dashed' as const),
      }
    })
    if (changed) commitState({ ...cur, objects })
  }, [commitState, selectedId])

  const commitExtendedSegments = useCallback(
    (segments: Array<{ start: Vec3; end: Vec3 }>, frameId?: string) => {
      if (segments.length === 0) return
      const cur = stateRef.current
      const targetFrameId = frameId ?? getActiveSpace3DFrame(cur).id
      const added: Space3DObject[] = segments
        .filter((s) => v3Dist(s.start, s.end) > 0.08)
        .map((s) => ({
          kind: 'segment3d',
          id: newWhiteboardId(),
          a: s.start,
          b: s.end,
          color,
          size: 2.2,
          lineStyle: extendDashed ? ('dashed' as const) : ('solid' as const),
          showLength: true,
          frameId: targetFrameId,
        }))
      if (added.length === 0) return
      commitState({ ...cur, objects: [...cur.objects, ...added] })
    },
    [color, commitState, extendDashed],
  )

  const applyQuickExtension = useCallback(
    (side: 'a' | 'b' | 'both') => {
      const base = extendEdgeRef.current
      if (!base) return
      const segs = buildQuickExtension3D(base.a, base.b, side)
      commitExtendedSegments(segs, base.frameId)
    },
    [commitExtendedSegments],
  )

  const revertAutoStraightToStroke = useCallback(() => {
    if (!lastAutoStraight) return
    const info = lastAutoStraight
    const cur = stateRef.current
    const idx = cur.objects.findIndex((o) => o.id === info.id)
    if (idx < 0) {
      setLastAutoStraight(null)
      return
    }
    const prevObj = cur.objects[idx]
    const strokeObj: Space3DObject = {
      kind: 'stroke3d',
      id: info.id,
      points: info.rawPoints,
      color: info.color,
      size: info.size,
      lineStyle: info.dashed ? 'dashed' : 'solid',
      frameId: prevObj.frameId,
    }
    const objects = cur.objects.slice()
    objects[idx] = strokeObj
    commitState({ ...cur, objects })
    setLastAutoStraight(null)
  }, [commitState, lastAutoStraight])

  const toggleAutoStraightDashed = useCallback(() => {
    if (!lastAutoStraight) return
    const info = lastAutoStraight
    const cur = stateRef.current
    const nextDashed = !info.dashed
    const objects = cur.objects.map((o) =>
      o.id === info.id && o.kind === 'segment3d'
        ? { ...o, lineStyle: nextDashed ? ('dashed' as const) : ('solid' as const) }
        : o,
    )
    commitState({ ...cur, objects })
    setLastAutoStraight({ ...info, dashed: nextDashed })
  }, [commitState, lastAutoStraight])

  const placeMeasureToolOnPlane = useCallback(
    (
      plane: Space3DMeasurePlane,
      opts?: { centerWorld?: Vec3; dirWorld?: Vec3; secondDirWorld?: Vec3; size?: number; kind?: Space3DMeasureToolKind },
    ) => {
      const kind = opts?.kind ?? measureKind
      const nextTool = createMeasureToolOnPlane3D(kind, plane, {
        centerWorld: opts?.centerWorld,
        dirWorld: opts?.dirWorld,
        secondDirWorld: opts?.secondDirWorld,
        size: opts?.size,
      })
      commitState({ ...stateRef.current, measureTool: nextTool })
      setMeasureKind(kind)
      setMeasurePickingPlane(false)
      setMeasurePickEdge(null)
      measurePickEdgeRef.current = null
      setMeasurePickPoints([])
      measurePickPointsRef.current = []
      setMeasureHover(null)
      setMeasureFeedback(null)
    },
    [commitState, measureKind],
  )

  const closeMeasureTool = useCallback(() => {
    setMeasurePickingPlane(false)
    setMeasureHover(null)
    setMeasureFeedback(null)
    if (stateRef.current.measureTool) {
      commitState({ ...stateRef.current, measureTool: null })
    }
    if (tool === 'measure') setTool('orbit')
  }, [commitState, tool])

  const clearDimPicks = useCallback(() => {
    setDimLine(null)
    setDimLine2(null)
    setDimCircle(null)
    setDimPoint(null)
    setDimPicks([])
    setDimFeedback(null)
    if (draftRef.current?.kind === 'dim3d') setDraft(null)
  }, [])

  const clearDim = useCallback(() => {
    setDimTool(null)
    setDimChain(null)
    clearDimPicks()
  }, [clearDimPicks])

  const startExtendFromSelectedSegment = useCallback(() => {
    if (!selectedSegment) return
    const edge: Space3DEdgeCandidate =
      selectedSegment.kind === 'segment3d'
        ? {
            id: selectedSegment.id,
            a: selectedSegment.a,
            b: selectedSegment.b,
            label:
              selectedSegment.labelA && selectedSegment.labelB
                ? `${selectedSegment.labelA}${selectedSegment.labelB}`
                : undefined,
            sourceKind: 'segment3d',
            frameId: selectedSegment.frameId,
          }
        : {
            id: selectedSegment.id,
            a: selectedSegment.from,
            b: selectedSegment.to,
            label: selectedSegment.label,
            sourceKind: 'vector3d',
            frameId: selectedSegment.frameId,
          }
    setOpenMenu(null)
    clearDim()
    setSelectedId(null)
    setTool('extend')
    setExtendEdge(edge)
    extendEdgeRef.current = edge
    setExtendHoverEdge(null)
  }, [clearDim, selectedSegment])

  const chooseDim3D = useCallback(
    (next: Space3DDimTool) => {
      setOpenMenu(null)
      setMeasurePickingPlane(false)
      if (dimStateRef.current.tool === next) {
        clearDim()
        setTool('orbit')
        return
      }
      clearDimPicks()
      setDimTool(next)
      if (next !== 'continue' && next !== 'baseline') setDimChain(null)
      if (!dimStateRef.current.plane && stateRef.current.measureTool) {
        setDimPlane(stateRef.current.measureTool.plane)
      }
      setTool('dim')
    },
    [clearDim, clearDimPicks],
  )

  const switchMeasureKind = useCallback(
    (kind: Space3DMeasureToolKind) => {
      setMeasureKind(kind)
      const curTool = stateRef.current.measureTool
      if (!curTool) return
      const nextSize =
        kind === 'protractor'
          ? 2.2
          : kind === 'compass'
            ? 2.0
            : kind === 'set-square-45'
              ? 3.2
              : kind === 'set-square-60'
                ? 3.6
                : 4.5
      const nextTool: Space3DMeasureTool = {
        ...curTool,
        kind,
        size: nextSize,
        armDeg: kind === 'protractor' ? 60 : nextSize,
      }
      commitState({ ...stateRef.current, measureTool: nextTool })
    },
    [commitState],
  )

  const chooseRuler3D = useCallback(
    (kind: Space3DMeasureToolKind) => {
      setOpenMenu(null)
      clearDim()
      const curTool = stateRef.current.measureTool
      if (curTool && curTool.kind === kind) {
        closeMeasureTool()
        return
      }
      setMeasureKind(kind)
      if (curTool) {
        switchMeasureKind(kind)
        setTool('measure')
        setMeasurePickingPlane(false)
        return
      }
      setTool('measure')
      setMeasurePickingPlane(true)
      setMeasureFeedback(null)
    },
    [clearDim, closeMeasureTool, switchMeasureKind],
  )

  const defaultDimPlane = useCallback((): Space3DMeasurePlane => {
    if (dimStateRef.current.plane) return dimStateRef.current.plane
    if (stateRef.current.measureTool) return stateRef.current.measureTool.plane
    const fr = getActiveSpace3DFrame(stateRef.current)
    const wp = stateRef.current.workplane
    const off = stateRef.current.workplaneOffset
    if (wp === 'xz') return makeMeasurePlane3D(v3Add(fr.origin, v3(0, off, 0)), v3(0, 1, 0), '(Oxz)', v3(1, 0, 0))
    if (wp === 'yz') return makeMeasurePlane3D(v3Add(fr.origin, v3(off, 0, 0)), v3(1, 0, 0), '(Oyz)', v3(0, 1, 0))
    return makeMeasurePlane3D(v3Add(fr.origin, v3(0, 0, off)), v3(0, 0, 1), '(Oxy)', v3(1, 0, 0))
  }, [])

  const resolvePointOnPlane3D = useCallback(
    (sx: number, sy: number, width: number, height: number, plane: Space3DMeasurePlane): Vec3 | null => {
      const candidates = collectSnapCandidates3D(stateRef.current, simRef.current)
      const snapped = findNearestSnap3D(sx, sy, candidates, stateRef.current.camera, width, height, 18)
      if (snapped) return snapped.pos
      const uv = screenToMeasurePlaneUV(sx, sy, plane, stateRef.current.camera, width, height)
      return uv?.world ?? null
    },
    [],
  )

  const commitComposedDim3D = useCallback(
    (built: Space3DComposedDim) => {
      const activeFr = getActiveSpace3DFrame(stateRef.current)
      pushObject({
        kind: 'dim3d',
        id: newWhiteboardId(),
        dim: built.dim,
        plane: built.plane,
        points: built.points,
        color,
        ...(built.textOverride ? { textOverride: built.textOverride } : {}),
        frameId: activeFr.id,
      })
      if (built.chain) setDimChain(built.chain)
    },
    [color, pushObject],
  )

  const buildDimPreviewAt = useCallback(
    (sx: number, sy: number, width: number, height: number): Space3DComposedDim | null => {
      const ds = dimStateRef.current
      const activeTool = ds.tool
      if (!activeTool) return null
      const activeFr = getActiveSpace3DFrame(stateRef.current)

      if (activeTool === 'angular' && ds.line && ds.line2) {
        const builtPlane = buildPlaneFromTwoEdges3D(ds.line, ds.line2)
        if (!builtPlane.ok || builtPlane.relation !== 'intersecting' || !builtPlane.intersection) return null
        const pl = makeMeasurePlane3D(builtPlane.intersection, builtPlane.normal, builtPlane.label, v3Sub(ds.line.b, ds.line.a))
        const place = resolvePointOnPlane3D(sx, sy, width, height, pl)
        if (!place) return null
        const ang = angleAtPlace3D(ds.line, ds.line2, place)
        if (!ang) return null
        return { dim: 'angular', plane: ang.plane, points: ang.points, chain: null }
      }
      if ((activeTool === 'radius' || activeTool === 'diameter' || activeTool === 'jogged') && ds.circle) {
        const place = resolvePointOnPlane3D(sx, sy, width, height, ds.circle.plane)
        if (!place) return null
        return measurePickedCircle3D(activeTool, ds.circle, place)
      }
      if (activeTool === 'arc' && ds.circle) {
        const place = resolvePointOnPlane3D(sx, sy, width, height, ds.circle.plane)
        if (!place) return null
        return measurePickedArc3D(ds.circle, place)
      }
      if ((activeTool === 'linear' || activeTool === 'aligned' || activeTool === 'quick') && ds.line) {
        const pl = inferPlaneForEdge3D(ds.line, stateRef.current.camera, ds.plane ?? stateRef.current.measureTool?.plane ?? null)
        const place = resolvePointOnPlane3D(sx, sy, width, height, pl)
        if (!place) return null
        return measurePickedLine3D(activeTool, ds.line, place, pl)
      }
      if (activeTool === 'ordinate' && ds.point) {
        const b = cameraBasis(stateRef.current.camera)
        const basePl = ds.plane ?? stateRef.current.measureTool?.plane
        const pl = basePl && Math.abs(world3DToPlane2D(basePl, ds.point).signedDist) <= 0.14
          ? basePl
          : makeMeasurePlane3D(ds.point, b.camDir, 'Tọa độ', b.right)
        const place = resolvePointOnPlane3D(sx, sy, width, height, pl)
        if (!place) return null
        return composeDim3D('ordinate', [ds.point, place], pl, null, activeFr)
      }
      if ((activeTool === 'continue' || activeTool === 'baseline') && ds.chain) {
        const nextPt = resolvePointOnPlane3D(sx, sy, width, height, ds.chain.plane)
        if (!nextPt) return null
        return composeDim3D(activeTool, [nextPt], ds.chain.plane, ds.chain, activeFr)
      }
      if (ds.picks.length > 0) {
        const pl = defaultDimPlane()
        const curPt = resolvePointOnPlane3D(sx, sy, width, height, pl)
        if (!curPt) return null
        const need = dim3DClicksNeeded(activeTool, ds.chain)
        if (ds.picks.length + 1 >= need) {
          return composeDim3D(activeTool, [...ds.picks, curPt], pl, ds.chain, activeFr)
        }
      }
      return null
    },
    [defaultDimPlane, resolvePointOnPlane3D],
  )

  const handleDimClickAt = useCallback(
    (sx: number, sy: number, width: number, height: number, isTouch: boolean) => {
      const ds = dimStateRef.current
      const activeTool = ds.tool
      if (!activeTool) return
      const thresh = isTouch ? 24 : 16
      const activeFr = getActiveSpace3DFrame(stateRef.current)

      // 1. Đo góc giữa 2 cạnh giao nhau (hoặc 3 điểm)
      if (activeTool === 'angular') {
        if (!ds.line) {
          const hitEdge = hitTestSpace3DEdge(stateRef.current, sx, sy, width, height, simRef.current, thresh)
          if (!hitEdge) {
            setDimFeedback({ tone: 'err', text: tr('Hãy bấm vào cạnh / đường thẳng thứ nhất', 'Click the first 3D edge/line', '请点击第一条直线', '1本目の直線をクリック', '첫 번째 직선을 클릭하세요') })
            return
          }
          setDimLine(hitEdge)
          setDimFeedback(null)
          return
        }
        if (!ds.line2) {
          const hitEdge2 = hitTestSpace3DEdge(stateRef.current, sx, sy, width, height, simRef.current, thresh, ds.line.id)
          if (!hitEdge2) {
            setDimFeedback({ tone: 'err', text: tr('Hãy bấm vào cạnh / đường thẳng thứ hai cắt cạnh thứ nhất', 'Click a second intersecting edge/line', '请点击相交的第二条直线', '交わる2本目の直線をクリック', '교차하는 두 번째 직선을 클릭하세요') })
            return
          }
          const built = buildPlaneFromTwoEdges3D(ds.line, hitEdge2)
          if (!built.ok || built.relation !== 'intersecting') {
            setDimFeedback({
              tone: 'err',
              text: built.ok
                ? tr('Hai đường thẳng song song — không tạo góc cắt nhau', 'Parallel lines do not form an angle', '平行线不形成夹角', '平行な直線は角を作りません', '평행선은 각을 이루지 않습니다')
                : tr('Hai đường thẳng chéo nhau / trùng nhau — hãy chọn 2 cạnh cắt nhau', 'Skew or collinear lines — pick 2 intersecting edges', '异面或重合直线 — 请选相交两边', 'ねじれ・同一直線です — 交わる2辺を選択', '꼬이거나 일치하는 직선 — 교차하는 2변 선택'),
            })
            return
          }
          setDimLine2(hitEdge2)
          setDimFeedback(null)
          return
        }
        const preview = buildDimPreviewAt(sx, sy, width, height)
        if (preview) {
          commitComposedDim3D(preview)
          clearDimPicks()
        }
        return
      }

      // 2. Bán kính, Đường kính, Bán kính gãy, Chiều dài cung (bấm đường tròn / mặt cầu -> đặt kích thước)
      if (activeTool === 'radius' || activeTool === 'diameter' || activeTool === 'jogged' || activeTool === 'arc') {
        if (!ds.circle) {
          const hitCircle = hitTestSpace3DCircle(stateRef.current, sx, sy, width, height, thresh + 4)
          if (!hitCircle) {
            setDimFeedback({
              tone: 'err',
              text: tr('Hãy bấm vào đường tròn (đáy hình trụ/nón, đường tròn mặt cầu hoặc cung tròn)', 'Click a 3D circle (cylinder/cone base, sphere, or arc)', '请点击圆（圆柱/圆锥底面、球面或圆弧）', '円（円柱/円錐の底面・球面・円弧）をクリック', '원(원기둥/원뿔 밑면·구면·원호)을 클릭하세요'),
            })
            return
          }
          setDimCircle(hitCircle)
          setDimFeedback(null)
          return
        }
        const preview = buildDimPreviewAt(sx, sy, width, height)
        if (preview) {
          commitComposedDim3D(preview)
          clearDimPicks()
        }
        return
      }

      // 3. Thẳng, Song song, Nhanh (bấm cạnh -> đặt kích thước; hoặc bấm 2 đỉnh trực tiếp)
      if (activeTool === 'linear' || activeTool === 'aligned' || activeTool === 'quick') {
        if (ds.line) {
          const preview = buildDimPreviewAt(sx, sy, width, height)
          if (preview) {
            commitComposedDim3D(preview)
            clearDimPicks()
          }
          return
        }
        if (ds.picks.length === 0) {
          const hitEdge = hitTestSpace3DEdge(stateRef.current, sx, sy, width, height, simRef.current, thresh)
          if (hitEdge) {
            if (activeTool === 'quick') {
              const pl = inferPlaneForEdge3D(hitEdge, stateRef.current.camera, ds.plane ?? stateRef.current.measureTool?.plane ?? null)
              const quick = composeDim3D('quick', [hitEdge.a, hitEdge.b], pl, null, activeFr)
              if (quick) {
                commitComposedDim3D(quick)
                clearDimPicks()
                return
              }
            }
            setDimLine(hitEdge)
            setDimFeedback(null)
            return
          }
        }
        const pl = defaultDimPlane()
        const pt = resolvePointOnPlane3D(sx, sy, width, height, pl)
        if (!pt) return
        const nextPicks = [...ds.picks, pt]
        const need = dim3DClicksNeeded(activeTool, null)
        if (nextPicks.length >= need) {
          const built = composeDim3D(activeTool, nextPicks, pl, null, activeFr)
          if (built) commitComposedDim3D(built)
          clearDimPicks()
        } else {
          setDimPicks(nextPicks)
          setDimFeedback(null)
        }
        return
      }

      // 4. Tọa độ điểm (bấm điểm/đỉnh có sẵn -> đặt đường dẫn tọa độ (x; y; z))
      if (activeTool === 'ordinate') {
        if (!ds.point) {
          const candidates = collectSnapCandidates3D(stateRef.current, simRef.current)
          const snapped = findNearestSnap3D(sx, sy, candidates, stateRef.current.camera, width, height, thresh + 4)
          const pt = snapped?.pos ?? resolvePointOnPlane3D(sx, sy, width, height, defaultDimPlane())
          if (!pt) return
          setDimPoint(pt)
          setDimFeedback(null)
          return
        }
        const preview = buildDimPreviewAt(sx, sy, width, height)
        if (preview) {
          commitComposedDim3D(preview)
          clearDimPicks()
        }
        return
      }

      // 5. Tiếp tục & Đường gióng (bấm kích thước có sẵn -> bấm các điểm nối tiếp / gióng song song)
      if (activeTool === 'continue' || activeTool === 'baseline') {
        if (!ds.chain) {
          const hitDim = hitTestSpace3DDim(stateRef.current, sx, sy, width, height, thresh + 4)
          const chain = hitDim ? chainFromDim3D(hitDim) : null
          if (!chain) {
            setDimFeedback({
              tone: 'err',
              text: tr('Hãy bấm vào một kích thước Thẳng hoặc Song song có sẵn để nối tiếp', 'Click an existing Linear or Aligned dimension first', '请先点击已有的线性或对齐尺寸', '既存の長さ・平行寸法をクリックしてください', '기존 선형 또는 정렬 치수를 먼저 클릭하세요'),
            })
            return
          }
          setDimChain(chain)
          setDimFeedback(null)
          return
        }
        const preview = buildDimPreviewAt(sx, sy, width, height)
        if (preview) {
          commitComposedDim3D(preview)
          setDimFeedback(null)
          setDraft(null)
        }
      }
    },
    [buildDimPreviewAt, clearDimPicks, commitComposedDim3D, defaultDimPlane, resolvePointOnPlane3D, tr],
  )

  /**
   * Nhận diện đối tượng dưới con trỏ khi chọn mặt phẳng đặt thước 3D:
   * bất kỳ đối tượng nào xác định được mặt phẳng (cung tròn, mặt hình, mặt phẳng, 2 đường cắt nhau,
   * 2 đường song song, 1 đường + 1 điểm ngoài đường, hoặc 3 điểm không thẳng hàng).
   */
  const resolveMeasurePickAt = useCallback(
    (sx: number, sy: number, width: number, height: number, isTouch: boolean): MeasurePickCandidate | null => {
      const cur = stateRef.current
      const thresh = isTouch ? 24 : 15
      const pickedEdge = measurePickEdgeRef.current
      const pickedPts = measurePickPointsRef.current

      // 1. Đã chọn sẵn 1 đường thẳng -> chờ đường thứ 2 (cắt nhau/song song) hoặc 1 điểm nằm ngoài đường đó
      if (pickedEdge) {
        const hitEdge2 = hitTestSpace3DEdge(cur, sx, sy, width, height, simRef.current, thresh, pickedEdge.id)
        if (hitEdge2) {
          const res = buildPlaneFromTwoEdges3D(pickedEdge, hitEdge2)
          if (!res.ok) {
            return {
              kind: 'invalid',
              label:
                res.reason === 'skew'
                  ? tr('Hai đường thẳng chéo nhau — không xác định được mặt phẳng', 'Skew lines — cannot define a unique plane', '两条直线异面，无法确定平面', 'ねじれの位置で平面を決定できません', '꼬인 위치의 두 직선은 평면을 결정할 수 없습니다')
                  : tr('Hai đường thẳng trùng nhau — chọn đường khác', 'Collinear lines — pick another line', '两条直线重合，请选另一条', '同一直線上です', '일치하는 직선입니다'),
            }
          }
          if (res.relation === 'intersecting' && res.intersection) {
            const I = res.intersection
            const far1 = v3Dist(pickedEdge.a, I) >= v3Dist(pickedEdge.b, I) ? pickedEdge.a : pickedEdge.b
            const far2 = v3Dist(hitEdge2.a, I) >= v3Dist(hitEdge2.b, I) ? hitEdge2.a : hitEdge2.b
            const dir1 = v3Sub(far1, I)
            const dir2 = v3Sub(far2, I)
            const plane = makeMeasurePlane3D(I, res.normal, res.label, dir1)
            const len1 = v3Dist(pickedEdge.a, pickedEdge.b)
            return {
              kind: 'plane',
              plane,
              previewPoints: res.points,
              centerWorld: I,
              dirWorld: dir1,
              secondDirWorld: dir2,
              size: measureKind === 'length' ? Math.max(1.5, Math.min(10, len1)) : undefined,
              label: tr(`2 đường cắt nhau → Đặt thước trên ${res.label}`, `2 intersecting lines → Place on ${res.label}`, `两条相交线 → 放在 ${res.label}`, `交わる2直線 → ${res.label} に配置`, `교차 2직선 → ${res.label}에 배치`),
            }
          }
          const dir1 = v3Sub(pickedEdge.b, pickedEdge.a)
          const plane = makeMeasurePlane3D(pickedEdge.a, res.normal, res.label, dir1)
          return {
            kind: 'plane',
            plane,
            previewPoints: res.points,
            centerWorld: pickedEdge.a,
            dirWorld: dir1,
            size: measureKind === 'length' ? Math.max(1.5, Math.min(10, v3Dist(pickedEdge.a, pickedEdge.b))) : undefined,
            label: tr(`2 đường song song → Đặt thước trên ${res.label}`, `2 parallel lines → Place on ${res.label}`, `两条平行线 → 放在 ${res.label}`, `平行な2直線 → ${res.label} に配置`, `평행 2직선 → ${res.label}에 배치`),
          }
        }
        const candidates = collectSnapCandidates3D(cur, simRef.current)
        const hitPt = findNearestSnap3D(sx, sy, candidates, cur.camera, width, height, thresh + 2)
        if (hitPt) {
          const built = buildPlaneFromEdgeAndPoint3D(pickedEdge, hitPt.pos, hitPt.label)
          if (!built) {
            return {
              kind: 'invalid',
              label: tr('Điểm này nằm trên đường thẳng đã chọn — hãy chọn điểm ngoài đường', 'Point lies on the line — pick a point outside it', '点在该直线上，请选择直线外的点', '点は直線上にあります', '점이 직선 위에 있습니다'),
            }
          }
          return {
            kind: 'plane',
            plane: built.plane,
            previewPoints: built.previewPoints,
            centerWorld: pickedEdge.a,
            dirWorld: v3Sub(pickedEdge.b, pickedEdge.a),
            secondDirWorld: v3Sub(hitPt.pos, pickedEdge.a),
            label: tr(`Đường thẳng + điểm → Đặt thước trên ${built.plane.label}`, `Line + point → Place on ${built.plane.label}`, `直线与点 → 放在 ${built.plane.label}`, `直線と点 → ${built.plane.label} に配置`, `직선과 점 → ${built.plane.label}에 배치`),
          }
        }
        return null
      }

      // 2. Đã chọn 1 hoặc 2 điểm -> kết hợp với đường thẳng hoặc điểm tiếp theo
      if (pickedPts.length > 0) {
        if (pickedPts.length === 1) {
          const hitEdge = hitTestSpace3DEdge(cur, sx, sy, width, height, simRef.current, thresh)
          if (hitEdge) {
            const built = buildPlaneFromEdgeAndPoint3D(hitEdge, pickedPts[0].pos, pickedPts[0].label)
            if (built) {
              return {
                kind: 'plane',
                plane: built.plane,
                previewPoints: built.previewPoints,
                centerWorld: hitEdge.a,
                dirWorld: v3Sub(hitEdge.b, hitEdge.a),
                secondDirWorld: v3Sub(pickedPts[0].pos, hitEdge.a),
                label: tr(`Điểm + đường thẳng → Đặt thước trên ${built.plane.label}`, `Point + line → Place on ${built.plane.label}`, `点与直线 → 放在 ${built.plane.label}`, `点と直線 → ${built.plane.label} に配置`, `점과 직선 → ${built.plane.label}에 배치`),
              }
            }
          }
        }
        const candidates = collectSnapCandidates3D(cur, simRef.current)
        const hitPt = findNearestSnap3D(sx, sy, candidates, cur.camera, width, height, thresh + 2)
        if (hitPt && !pickedPts.some((p) => v3Dist(p.pos, hitPt.pos) < 0.08)) {
          if (pickedPts.length === 2) {
            const built = buildPlaneFromThreePoints3D(
              pickedPts[0].pos,
              pickedPts[1].pos,
              hitPt.pos,
              [pickedPts[0].label, pickedPts[1].label, hitPt.label],
            )
            if (!built) {
              return {
                kind: 'invalid',
                label: tr('3 điểm thẳng hàng — hãy chọn điểm không thẳng hàng', '3 collinear points — pick a non-collinear point', '三点共线，请选不共线的点', '3点が一直線上にあります', '세 점이 일직선상에 있습니다'),
              }
            }
            return {
              kind: 'plane',
              plane: built.plane,
              previewPoints: built.previewPoints,
              centerWorld: pickedPts[0].pos,
              dirWorld: v3Sub(pickedPts[1].pos, pickedPts[0].pos),
              secondDirWorld: v3Sub(hitPt.pos, pickedPts[0].pos),
              label: tr(`3 điểm không thẳng hàng → Đặt thước trên ${built.plane.label}`, `3 points → Place on ${built.plane.label}`, `三点确定平面 → ${built.plane.label}`, `3点で平面決定 → ${built.plane.label}`, `3점으로 평면 결정 → ${built.plane.label}`),
            }
          }
          return {
            kind: 'point',
            pos: hitPt.pos,
            pointLabel: hitPt.label,
            label: tr(`Chọn điểm 2${hitPt.label ? ` (${hitPt.label})` : ''} · Cần thêm 1 điểm nữa`, `Pick point 2${hitPt.label ? ` (${hitPt.label})` : ''} · Pick 1 more point`, `选点2 · 还需1个点`, `点2を選択 · あと1点`, `점2 선택 · 1점 더 선택`),
          }
        }
        return null
      }

      // 3. Lần chọn đầu tiên: ưu tiên cung tròn / vòng tròn -> cạnh/đường thẳng -> mặt phẳng/mặt khối -> điểm
      const planeHit = hitTestSpace3DPlaneSource(cur, sx, sy, width, height, simRef.current, thresh)
      if (planeHit && (planeHit.sourceKind === 'arc-curve' || planeHit.sourceKind === 'circle-rim')) {
        return {
          kind: 'plane',
          plane: planeHit.plane,
          previewPoints: planeHit.previewPoints,
          centerWorld: planeHit.centerWorld,
          dirWorld: planeHit.dirWorld,
          label: tr(`Đặt thước lên ${planeHit.sourceLabel}`, `Place on ${planeHit.sourceLabel}`, `放在 ${planeHit.sourceLabel}`, `${planeHit.sourceLabel} に配置`, `${planeHit.sourceLabel}에 배치`),
        }
      }
      const edgeTight = hitTestSpace3DEdge(cur, sx, sy, width, height, simRef.current, isTouch ? 18 : 11)
      if (edgeTight) {
        return {
          kind: 'edge',
          edge: edgeTight,
          label: tr(
            `Chọn đường 1${edgeTight.label ? ` (${edgeTight.label})` : ''} · Sau đó chọn đường cắt nhau / song song hoặc 1 điểm`,
            `Pick line 1${edgeTight.label ? ` (${edgeTight.label})` : ''} · Then pick intersecting/parallel line or a point`,
            `选直线1 · 再选相交/平行线或一点`,
            `直線1を選択 · 交わる/平行な直線または1点を選択`,
            `직선1 선택 · 교차/평행 직선 또는 1점 선택`,
          ),
        }
      }
      if (planeHit) {
        return {
          kind: 'plane',
          plane: planeHit.plane,
          previewPoints: planeHit.previewPoints,
          centerWorld: planeHit.centerWorld,
          dirWorld: planeHit.dirWorld,
          label: tr(`Đặt thước lên ${planeHit.sourceLabel}`, `Place on ${planeHit.sourceLabel}`, `放在 ${planeHit.sourceLabel}`, `${planeHit.sourceLabel} に配置`, `${planeHit.sourceLabel}에 배치`),
        }
      }
      const candidates = collectSnapCandidates3D(cur, simRef.current)
      const hitPt = findNearestSnap3D(sx, sy, candidates, cur.camera, width, height, thresh)
      if (hitPt) {
        return {
          kind: 'point',
          pos: hitPt.pos,
          pointLabel: hitPt.label,
          label: tr(`Chọn điểm 1${hitPt.label ? ` (${hitPt.label})` : ''} · Chọn thêm 1 đường hoặc 2 điểm nữa`, `Pick point 1${hitPt.label ? ` (${hitPt.label})` : ''} · Pick a line or 2 more points`, `选点1 · 再选1条直线或2个点`, `点1を選択 · 直線1本または点2個を選択`, `점1 선택 · 직선 1개 또는 점 2개 더 선택`),
        }
      }
      return null
    },
    [measureKind, tr],
  )

  const finishPolygon = useCallback(() => {
    const pts = polyPtsRef.current
    if (pts.length >= 3) {
      pushObject({
        kind: 'polygon3d',
        id: newWhiteboardId(),
        points: pts,
        color,
        fill: color,
        opacity: 0.28,
      })
    }
    setPolyPts([])
    polyPtsRef.current = []
    setDraft(null)
  }, [color, pushObject])

  const undo = useCallback(() => {
    if (stateRef.current.objects.length === 0) return
    const objects = stateRef.current.objects.slice(0, -1)
    commitState({ ...stateRef.current, objects })
    setSelectedId(null)
  }, [commitState])

  const deleteSelected = useCallback(() => {
    if (selectedFrameId) {
      deleteFrame(selectedFrameId)
      return
    }
    if (!selectedId) return
    const objects = stateRef.current.objects.filter((o) => o.id !== selectedId)
    commitState({ ...stateRef.current, objects })
    setSelectedId(null)
  }, [commitState, deleteFrame, selectedFrameId, selectedId])

  // Keyboard shortcuts
  useEffect(() => {
    if (readOnly) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      const cmd = e.ctrlKey || e.metaKey
      if (cmd && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedFrameId || selectedId) {
          e.preventDefault()
          deleteSelected()
        }
      } else if (e.key === 'Enter' && polyPtsRef.current.length >= 3) {
        e.preventDefault()
        finishPolygon()
      } else if (e.key === 'Escape') {
        setOpenMenu(null)
        setPendingInsert(null)
        setPolyPts([])
        polyPtsRef.current = []
        setPickedEdge1(null)
        pickedEdge1Ref.current = null
        setHoverEdge(null)
        setPlanePickFeedback(null)
        setExtendEdge(null)
        extendEdgeRef.current = null
        setExtendHoverEdge(null)
        extendDraggingRef.current = false
        setLastAutoStraight(null)
        setDraft(null)
        setSnapPreview(null)
        setSelectedId(null)
        setSelectedFrameId(null)
        setMeasurePickingPlane(false)
        setMeasureHover(null)
        clearDim()
        if (tool === 'dim') setTool('orbit')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clearDim, deleteSelected, finishPolygon, readOnly, selectedFrameId, selectedId, tool, undo])

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (readOnly) return
    stopCameraAnim()
    setOpenMenu(null)
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    canvas.setPointerCapture(e.pointerId)
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    // 2 ngón tay trên mobile/tablet: thu phóng + xoay 3D mượt
    if (pointersRef.current.size === 2) {
      orbitRef.current = null
      setDraft(null)
      const pts = Array.from(pointersRef.current.values())
      pinchRef.current = {
        dist: Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        cam: { ...stateRef.current.camera, target: { ...stateRef.current.camera.target } },
      }
      return
    }

    const rect = wrap.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top

    // Kéo trực tiếp thước 3D: tay cầm ngoài (4 hướng, xoay, đóng, đầu giãn, kim đo) hoạt động ở mọi công cụ; kéo thân/tâm hoạt động ở Xoay / Chọn / Thước
    const activeMeasure = stateRef.current.measureTool
    if (activeMeasure && !measurePickingPlane && e.button === 0 && !e.altKey) {
      const mHandle = hitTestSpace3DMeasureTool(
        activeMeasure,
        sx,
        sy,
        stateRef.current.camera,
        rect.width,
        rect.height,
        e.pointerType === 'touch' ? 24 : 16,
      )
      const allowHandle =
        mHandle != null
        && (tool === 'measure'
          || tool === 'orbit'
          || tool === 'select'
          || (mHandle !== 'body' && mHandle !== 'center'))
      if (allowHandle && mHandle) {
        if (mHandle === 'close') {
          closeMeasureTool()
          return
        }
        const uv = screenToMeasurePlaneUV(sx, sy, activeMeasure.plane, stateRef.current.camera, rect.width, rect.height)
        if (uv) {
          measureDragRef.current = {
            handle: mHandle,
            startTool: { ...activeMeasure, plane: { ...activeMeasure.plane } },
            startUV: { u: uv.u, v: uv.v },
            lastSyncMs: 0,
          }
          setActiveMeasureHandle(mHandle)
          return
        }
      }
    }

    // Công cụ Đo kích thước CAD 3D (11 loại giống bảng phẳng 2D)
    if (tool === 'dim' && dimStateRef.current.tool && e.button === 0 && !e.altKey) {
      handleDimClickAt(sx, sy, rect.width, rect.height, e.pointerType === 'touch')
      return
    }

    // Chọn mặt phẳng để đặt thước đo độ / thước kẻ 3D
    if (tool === 'measure' && measurePickingPlane && e.button === 0 && !e.altKey) {
      const picked = resolveMeasurePickAt(sx, sy, rect.width, rect.height, e.pointerType === 'touch')
      if (!picked) {
        setMeasureFeedback({
          tone: 'err',
          text: tr(
            'Hãy bấm vào mặt phẳng, mặt khối, cung tròn, hoặc chọn 2 đường cắt nhau / song song / 3 điểm',
            'Click a face, plane, circular arc, or pick 2 intersecting/parallel lines or 3 points',
            '请点击面、平面、圆弧，或选两条相交/平行线或三点',
            '面・平面・円弧をクリック、または交差/平行2直線・3点を選択してください',
            '면·평면·원호를 클릭하거나 교차/평행 2직선·3점을 선택하세요',
          ),
        })
        return
      }
      if (picked.kind === 'invalid') {
        setMeasureFeedback({ tone: 'err', text: picked.label })
        return
      }
      if (picked.kind === 'plane') {
        placeMeasureToolOnPlane(picked.plane, {
          centerWorld: picked.centerWorld,
          dirWorld: picked.dirWorld,
          secondDirWorld: picked.secondDirWorld,
          size: picked.size,
        })
        return
      }
      if (picked.kind === 'edge') {
        setMeasurePickEdge(picked.edge)
        measurePickEdgeRef.current = picked.edge
        setMeasureFeedback(null)
        return
      }
      if (picked.kind === 'point') {
        const nextPts = [...measurePickPointsRef.current, { pos: picked.pos, label: picked.pointLabel }]
        setMeasurePickPoints(nextPts)
        measurePickPointsRef.current = nextPts
        setMeasureFeedback(null)
        return
      }
    }

    // Chuột phải, chuột giữa, Alt+kéo, hoặc công cụ Xoay 3D -> xoay quanh hệ trục hiển thị nhiều nhất ở giữa màn hình
    if (tool === 'orbit' || tool === 'measure' || e.button === 2 || e.button === 1 || e.altKey) {
      const dom = findDominantCenterFrame3D(stateRef.current, Math.max(1, rect.width), Math.max(1, rect.height))
      orbitRef.current = {
        x: e.clientX,
        y: e.clientY,
        startSX: sx,
        startSY: sy,
        button: e.button,
        moved: false,
        yaw: stateRef.current.camera.yaw,
        pitch: stateRef.current.camera.pitch,
        target: { ...stateRef.current.camera.target },
        pivot: dom ? { ...dom.pivot } : { ...stateRef.current.camera.target },
        dominantFrameId: dom?.frame.id ?? null,
        promotedFrame: false,
        pan: e.shiftKey || e.button === 1,
      }
      return
    }

    if (tool === 'select') {
      const hitThresh = e.pointerType === 'touch' ? 22 : 14
      const hit = hitTestSpace3DObject(stateRef.current, sx, sy, rect.width, rect.height, simRef.current, hitThresh)
      setLastAutoStraight(null)
      if (hit) {
        setSelectedId(hit.id)
        setSelectedFrameId(null)
        if (hit.frameId && hit.frameId !== stateRef.current.activeFrameId) {
          const curFrames = getSpace3DFrames(stateRef.current)
          if (curFrames.some((f) => f.id === hit.frameId)) {
            commitState({ ...stateRef.current, frames: curFrames, activeFrameId: hit.frameId })
          }
        }
        return
      }
      // Bấm trúng tia hệ trục tọa độ Ox, Oy, Oz (hoặc gốc O) -> chọn hệ trục đó và đổi màu nổi bật
      const hitAxis = hitTestSpace3DFrameAxis(stateRef.current, sx, sy, rect.width, rect.height, hitThresh + 2)
      if (hitAxis) {
        setSelectedId(null)
        setSelectedFrameId(hitAxis.frame.id)
        if (hitAxis.frame.id !== stateRef.current.activeFrameId) {
          const curFrames = getSpace3DFrames(stateRef.current)
          commitState({ ...stateRef.current, frames: curFrames, activeFrameId: hitAxis.frame.id })
        }
        return
      }
      setSelectedId(null)
      setSelectedFrameId(null)
      return
    }

    if (tool === 'extend') {
      const thresh = e.pointerType === 'touch' ? 24 : 16
      const currentBase = extendEdgeRef.current
      if (!currentBase) {
        const hitEdge = hitTestSpace3DEdge(stateRef.current, sx, sy, rect.width, rect.height, simRef.current, thresh)
        if (!hitEdge) return
        setExtendEdge(hitEdge)
        extendEdgeRef.current = hitEdge
        setExtendHoverEdge(null)
        extendDraggingRef.current = true
        return
      }
      const res = resolvePointOnExtendedLine3D(
        stateRef.current,
        sx,
        sy,
        rect.width,
        rect.height,
        simRef.current,
        currentBase,
        e.pointerType === 'touch' ? 24 : 18,
      )
      if (res?.ext) {
        commitExtendedSegments([{ start: res.ext.start, end: res.ext.end }], currentBase.frameId)
        setDraft(null)
        setSnapPreview(null)
        return
      }
      // Nếu bấm trực tiếp sang một cạnh/đường thẳng khác -> chuyển ngay sang kéo dài đường đó
      const otherEdge = hitTestSpace3DEdge(
        stateRef.current,
        sx,
        sy,
        rect.width,
        rect.height,
        simRef.current,
        thresh,
        currentBase.id,
      )
      if (otherEdge) {
        setExtendEdge(otherEdge)
        extendEdgeRef.current = otherEdge
        setExtendHoverEdge(null)
        setDraft(null)
        setSnapPreview(null)
        extendDraggingRef.current = true
      }
      return
    }

    if (tool === 'polygon' && planePickMode === 'two-edges') {
      const hitEdge = hitTestSpace3DEdge(
        stateRef.current,
        sx,
        sy,
        rect.width,
        rect.height,
        simRef.current,
        e.pointerType === 'touch' ? 24 : 16,
      )
      if (!hitEdge) {
        if (!pickedEdge1Ref.current) {
          setPlanePickFeedback({
            tone: 'err',
            text: tr(
              'Hãy bấm trực tiếp lên một cạnh / đoạn thẳng 3D (hoặc trục Oxyz)',
              'Click directly on a 3D edge, segment, or Oxyz axis',
              '请直接点击一条三维边、线段或坐标轴',
              '3Dの辺・線分または座標軸を直接クリックしてください',
              '3D 모서리·선분 또는 좌표축을 직접 클릭하세요',
            ),
          })
        }
        return
      }
      const first = pickedEdge1Ref.current
      if (!first) {
        setPickedEdge1(hitEdge)
        pickedEdge1Ref.current = hitEdge
        setPlanePickFeedback(null)
        return
      }
      if (hitEdge.id === first.id) {
        setPickedEdge1(null)
        pickedEdge1Ref.current = null
        setPlanePickFeedback(null)
        return
      }
      const result = buildPlaneFromTwoEdges3D(first, hitEdge)
      if (!result.ok) {
        const msg = result.reason === 'skew'
          ? tr(
              'Hai đường thẳng chéo nhau — không xác định được mặt phẳng duy nhất',
              'Skew lines — cannot determine a unique plane',
              '两条直线异面，无法确定唯一平面',
              'ねじれの位置にあるため平面を一意に決定できません',
              '꼬인 위치의 두 직선은 유일한 평면을 결정할 수 없습니다',
            )
          : result.reason === 'collinear'
            ? tr(
                'Hai đường thẳng trùng nhau — hãy chọn 2 cạnh phân biệt',
                'Collinear lines — please pick 2 distinct edges',
                '两条直线重合，请选择两条不同的边',
                '同一直線上にあるため異なる2辺を選んでください',
                '일치하는 직선입니다 — 서로 다른 두 모서리를 선택하세요',
              )
            : tr(
                'Không thể dựng mặt phẳng từ 2 cạnh này',
                'Cannot build a plane from these 2 edges',
                '无法由这两条边构成平面',
                'この2辺から平面を作成できません',
                '이 두 모서리로 평면을 만들 수 없습니다',
              )
        setPlanePickFeedback({ tone: 'err', text: msg })
        return
      }
      const newId = newWhiteboardId()
      const targetFrameId = hitEdge.frameId ?? first.frameId ?? getActiveSpace3DFrame(stateRef.current).id
      pushObject({
        kind: 'polygon3d',
        id: newId,
        points: result.points,
        color,
        fill: color,
        opacity: 0.3,
        label: result.label,
        frameId: targetFrameId,
      })
      setLastPlaneMeta({ id: newId, relation: result.relation, label: result.label })
      setPickedEdge1(null)
      pickedEdge1Ref.current = null
      setHoverEdge(null)
      setPlanePickFeedback({
        tone: 'ok',
        text: result.relation === 'parallel'
          ? tr(
              `Đã xác định mặt phẳng ${result.label} từ 2 đường thẳng song song`,
              `Created plane ${result.label} from 2 parallel lines`,
              `已由两条平行线确定平面 ${result.label}`,
              `平行な2直線から平面 ${result.label} を作成しました`,
              `평행한 두 직선으로 평면 ${result.label}을(를) 생성했습니다`,
            )
          : tr(
              `Đã xác định mặt phẳng ${result.label} từ 2 cạnh cắt nhau`,
              `Created plane ${result.label} from 2 intersecting edges`,
              `已由两条相交边确定平面 ${result.label}`,
              `交わる2辺から平面 ${result.label} を作成しました`,
              `교차하는 두 모서리로 평면 ${result.label}을(를) 생성했습니다`,
            ),
      })
      return
    }

    const picked = resolvePoint3D(sx, sy)
    if (!picked) return
    setLastAutoStraight(null)

    if (tool === 'point') {
      const existingLabels = stateRef.current.objects
        .filter((o): o is Extract<Space3DObject, { kind: 'point3d' }> => o.kind === 'point3d')
        .map((o) => o.label)
      const label = nextPoint3DLabel(existingLabels)
      pushObject({
        kind: 'point3d',
        id: newWhiteboardId(),
        pos: picked.pos,
        label,
        color,
        showCoords: true,
      })
      return
    }

    if (tool === 'polygon') {
      const cur = polyPtsRef.current
      if (cur.length >= 3 && v3Dist(picked.pos, cur[0]) < 0.35) {
        finishPolygon()
        return
      }
      const nextPts = [...cur, picked.pos]
      setPolyPts(nextPts)
      polyPtsRef.current = nextPts
      setDraft({ kind: 'polygon3d', points: nextPts, cursor: picked.pos, color })
      return
    }

    if (tool === 'pen') {
      clearPenHoldTimer()
      penRawPointsRef.current = [picked.pos]
      setDraft({ kind: 'stroke3d', points: [picked.pos], color, size: 2.5, dashed })
      return
    }
    if (tool === 'segment') {
      setDraft({ kind: 'segment3d', a: picked.pos, b: picked.pos, color, size: 2.4, dashed })
      return
    }
    if (tool === 'vector') {
      setDraft({ kind: 'vector3d', from: picked.pos, to: picked.pos, color, size: 2.8 })
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (readOnly) return
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    const wrap = wrapRef.current
    if (!wrap) return

    if (pinchRef.current && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values())
      const dist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y))
      const midX = (pts[0].x + pts[1].x) / 2
      const midY = (pts[0].y + pts[1].y) / 2
      const p = pinchRef.current
      const dx = midX - p.midX
      const dy = midY - p.midY
      updateCamera({
        ...p.cam,
        zoom: p.cam.zoom * (dist / p.dist),
        yaw: p.cam.yaw - dx * 0.007,
        pitch: p.cam.pitch + dy * 0.007,
      })
      return
    }

    if (orbitRef.current) {
      const o = orbitRef.current
      const dx = e.clientX - o.x
      const dy = e.clientY - o.y
      const dragDist = Math.hypot(dx, dy)
      if (!o.moved && dragDist >= 5) {
        o.moved = true
      }
      if (!o.moved) return
      if (o.pan) {
        const b = cameraBasis(stateRef.current.camera)
        const scale = 1 / Math.max(18, stateRef.current.camera.zoom)
        const shift = v3Add(v3Scale(b.right, -dx * scale), v3Scale(b.up, dy * scale))
        updateCamera({ ...stateRef.current.camera, target: v3Add(o.target, shift) })
      } else {
        // Nhận hệ trục hiển thị nhiều nhất ở giữa màn hình làm hệ trục chính và xoay mượt quanh tâm của nó
        if (o.dominantFrameId && stateRef.current.activeFrameId !== o.dominantFrameId) {
          const curFrames = getSpace3DFrames(stateRef.current)
          if (curFrames.some((f) => f.id === o.dominantFrameId)) {
            stateRef.current = { ...stateRef.current, frames: curFrames, activeFrameId: o.dominantFrameId }
            o.promotedFrame = true
          }
        }
        const curCam = stateRef.current.camera
        const nextCam = orbitCameraTowardPivot3D(
          o.target,
          o.pivot,
          o.yaw - dx * 0.0085,
          o.pitch + dy * 0.0085,
          curCam.zoom,
          curCam.projection,
          dragDist,
        )
        updateCamera(nextCam)
      }
      return
    }

    const rect = wrap.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top

    if (measureDragRef.current) {
      const drag = measureDragRef.current
      const base = drag.startTool
      const uv = screenToMeasurePlaneUV(sx, sy, base.plane, stateRef.current.camera, rect.width, rect.height)
      if (!uv) return
      const candidates = collectSnapCandidates3D(stateRef.current, simRef.current)
      const edges = collectSpace3DEdges(stateRef.current, simRef.current)
      let nextTool: Space3DMeasureTool = { ...base }

      if (drag.handle === 'body' || drag.handle === 'move') {
        const du = uv.u - drag.startUV.u
        const dv = uv.v - drag.startUV.v
        const snapped = snapUVOnMeasurePlane3D(base.posU + du, base.posV + dv, base.plane, candidates, 0.22)
        nextTool = { ...base, posU: snapped.u, posV: snapped.v }
      } else if (drag.handle === 'center') {
        const snapped = snapUVOnMeasurePlane3D(uv.u, uv.v, base.plane, candidates, 0.3)
        nextTool = { ...base, posU: snapped.u, posV: snapped.v }
      } else if (drag.handle === 'rotate') {
        // Tay xoay tròn RotatePivot giống 2D: xoay góc thước quanh tâm mà không làm thay đổi kích thước
        const startRel = Math.atan2(drag.startUV.v - base.posV, drag.startUV.u - base.posU)
        const curRel = Math.atan2(uv.v - base.posV, uv.u - base.posU)
        const deltaDeg = ((curRel - startRel) * 180) / Math.PI
        const rawDeg = (((base.angleDeg + deltaDeg) % 360) + 360) % 360
        const snappedDeg = snapAngleOnMeasurePlane3D(base.posU, base.posV, rawDeg, base.plane, edges, candidates, 4.5)
        nextTool = { ...base, angleDeg: snappedDeg }
      } else if (drag.handle === 'end' || drag.handle === 'rim') {
        // Đầu kéo giãn (end / rim) giống 2D: kéo giãn kích thước và xoay hướng cạnh chuẩn theo con trỏ
        const snappedEnd = snapUVOnMeasurePlane3D(uv.u, uv.v, base.plane, candidates, 0.28)
        const du = snappedEnd.u - base.posU
        const dv = snappedEnd.v - base.posV
        const rawDist = Math.hypot(du, dv)
        if (rawDist > 0.2) {
          const rawDeg = (((Math.atan2(dv, du) * 180) / Math.PI) % 360 + 360) % 360
          const snappedDeg = snappedEnd.snapped
            ? Math.round(rawDeg * 10) / 10
            : snapAngleOnMeasurePlane3D(base.posU, base.posV, rawDeg, base.plane, edges, candidates, 4.5)
          const minSize = base.kind === 'length' ? 0.8 : 0.7
          const maxSize = base.kind === 'length' ? 14 : 9
          const nextSize = Math.max(minSize, Math.min(maxSize, Math.round(rawDist * 100) / 100))
          nextTool = {
            ...base,
            angleDeg: snappedDeg,
            size: nextSize,
            armDeg: base.kind === 'protractor' ? base.armDeg : nextSize,
          }
        }
      } else if (drag.handle === 'arm') {
        if (base.kind === 'protractor') {
          const du = uv.u - base.posU
          const dv = uv.v - base.posV
          if (Math.hypot(du, dv) > 0.12) {
            const rawAbsDeg = (((Math.atan2(dv, du) * 180) / Math.PI) % 360 + 360) % 360
            const snappedAbs = snapAngleOnMeasurePlane3D(base.posU, base.posV, rawAbsDeg, base.plane, edges, candidates, 4.5)
            const sign = base.flipped ? -1 : 1
            const rel = (((sign * (snappedAbs - base.angleDeg)) % 360) + 360) % 360
            const clampedArm = rel <= 180 ? rel : rel > 270 ? 0 : 180
            nextTool = { ...base, armDeg: Math.round(clampedArm * 10) / 10 }
          }
        }
      }

      const nextState: Space3DState = { ...stateRef.current, measureTool: nextTool }
      stateRef.current = nextState
      paint()
      const now = performance.now()
      if (now - drag.lastSyncMs >= 55) {
        drag.lastSyncMs = now
        onSpace3DChange(nextState, false)
      }
      return
    }

    if (tool === 'dim' && dimStateRef.current.tool) {
      const preview = buildDimPreviewAt(sx, sy, rect.width, rect.height)
      if (preview) {
        setDraft({
          kind: 'dim3d',
          dim: preview.dim,
          plane: preview.plane,
          points: preview.points,
          color,
          ...(preview.textOverride ? { textOverride: preview.textOverride } : {}),
        })
      } else if (draftRef.current?.kind === 'dim3d') {
        setDraft(null)
      }
      const candidates = collectSnapCandidates3D(stateRef.current, simRef.current)
      const sn = findNearestSnap3D(sx, sy, candidates, stateRef.current.camera, rect.width, rect.height, 16)
      setSnapPreview(sn ? { pos: sn.pos, label: sn.label, kind: sn.kind } : null)
      return
    }

    if (tool === 'measure' && measurePickingPlane) {
      if (snapPreview) setSnapPreview(null)
      const hoverCand = resolveMeasurePickAt(sx, sy, rect.width, rect.height, e.pointerType === 'touch')
      setMeasureHover(hoverCand)
      return
    }

    if (tool === 'extend') {
      const currentBase = extendEdgeRef.current
      if (!currentBase) {
        if (snapPreview) setSnapPreview(null)
        const hitEdge = hitTestSpace3DEdge(
          stateRef.current,
          sx,
          sy,
          rect.width,
          rect.height,
          simRef.current,
          e.pointerType === 'touch' ? 24 : 16,
        )
        setExtendHoverEdge((prev) => (prev?.id === hitEdge?.id ? prev : hitEdge))
        return
      }
      const res = resolvePointOnExtendedLine3D(
        stateRef.current,
        sx,
        sy,
        rect.width,
        rect.height,
        simRef.current,
        currentBase,
        e.pointerType === 'touch' ? 24 : 18,
      )
      if (res?.ext) {
        setDraft({
          kind: 'segment3d',
          a: res.ext.start,
          b: res.ext.end,
          color,
          size: 2.2,
          dashed: extendDashed,
        })
        setSnapPreview(
          res.snap
            ? { pos: res.snap.pos, label: res.snap.label, kind: 'intersection' }
            : { pos: res.ext.end, label: `${res.ext.length.toFixed(2)}`, kind: 'edge' },
        )
      } else {
        setDraft(null)
        setSnapPreview(null)
      }
      return
    }

    if (tool === 'polygon' && planePickMode === 'two-edges') {
      if (snapPreview) setSnapPreview(null)
      const hitEdge = hitTestSpace3DEdge(
        stateRef.current,
        sx,
        sy,
        rect.width,
        rect.height,
        simRef.current,
        e.pointerType === 'touch' ? 24 : 16,
        pickedEdge1Ref.current?.id ?? null,
      )
      setHoverEdge((prev) => (prev?.id === hitEdge?.id ? prev : hitEdge))
      return
    }

    if (tool !== 'orbit' && tool !== 'select') {
      const picked = resolvePoint3D(sx, sy)
      setSnapPreview(picked?.snap ?? null)
      const curDraft = draftRef.current
      if (picked && curDraft) {
        if (curDraft.kind === 'stroke3d') {
          const last = curDraft.points[curDraft.points.length - 1]
          if (!last || v3Dist(last, picked.pos) > 0.05) {
            const nextPoints = [...curDraft.points, picked.pos]
            penRawPointsRef.current = nextPoints
            setDraft({ ...curDraft, points: nextPoints })
            // Vẽ và giữ yên bút ~380ms -> tự động nắn thành đường thẳng 3D và ghim khít đầu cạnh (giống bảng phẳng)
            clearPenHoldTimer()
            penHoldTimerRef.current = window.setTimeout(() => {
              const latest = draftRef.current
              if (!latest || latest.kind !== 'stroke3d') return
              const rec = recognizeStraightStroke3D(latest.points, { minChord: 0.22, maxRmsRatio: 0.095, maxPathRatio: 1.4 })
              if (!rec) return
              const verts = collectSnapCandidates3D(stateRef.current, simRef.current)
              const edges = collectSpace3DEdges(stateRef.current, simRef.current)
              const [pinA, pinB] = pinLineEnds3D(rec.a, rec.b, verts, edges)
              setDraft({
                kind: 'segment3d',
                a: pinA,
                b: pinB,
                color: latest.color,
                size: latest.size,
                dashed: latest.dashed,
                autoStraight: true,
              })
            }, 380)
          }
        } else if (curDraft.kind === 'segment3d') {
          setDraft({ ...curDraft, b: picked.pos })
        } else if (curDraft.kind === 'vector3d') {
          setDraft({ ...curDraft, to: picked.pos })
        } else if (curDraft.kind === 'polygon3d') {
          setDraft({ ...curDraft, cursor: picked.pos })
        }
      }
    } else if (snapPreview) {
      setSnapPreview(null)
    }
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    clearPenHoldTimer()
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    if (measureDragRef.current) {
      measureDragRef.current = null
      setActiveMeasureHandle(null)
      commitState(stateRef.current)
      return
    }
    if (orbitRef.current) {
      const o = orbitRef.current
      orbitRef.current = null
      // Nếu vừa kéo xoay và đã đổi hệ trục chính sang hệ trục giữa màn hình -> đồng bộ ngay sang học sinh
      if (o.moved && !o.pan && o.promotedFrame) {
        commitState(stateRef.current)
        return
      }
      // Nếu vừa kéo trượt (pan) -> tự nhận hệ trục hiển thị nhiều nhất ở giữa màn hình làm hệ trục chính
      if (o.moved && o.pan && wrapRef.current) {
        const rect = wrapRef.current.getBoundingClientRect()
        const dom = findDominantCenterFrame3D(stateRef.current, Math.max(1, rect.width), Math.max(1, rect.height))
        if (dom && dom.frame.id !== stateRef.current.activeFrameId) {
          const curFrames = getSpace3DFrames(stateRef.current)
          commitState({ ...stateRef.current, frames: curFrames, activeFrameId: dom.frame.id })
        }
        return
      }
      // Bấm gọn (không kéo xoay) lên tia hệ trục Ox/Oy/Oz -> chọn hệ trục đó ngay lập tức
      if (!o.moved && o.button === 0 && wrapRef.current) {
        const rect = wrapRef.current.getBoundingClientRect()
        const hitAxis = hitTestSpace3DFrameAxis(
          stateRef.current,
          o.startSX,
          o.startSY,
          Math.max(1, rect.width),
          Math.max(1, rect.height),
          e.pointerType === 'touch' ? 22 : 16,
        )
        if (hitAxis) {
          setSelectedId(null)
          setSelectedFrameId(hitAxis.frame.id)
          if (hitAxis.frame.id !== stateRef.current.activeFrameId) {
            const curFrames = getSpace3DFrames(stateRef.current)
            commitState({ ...stateRef.current, frames: curFrames, activeFrameId: hitAxis.frame.id })
          }
        } else if (selectedFrameId) {
          setSelectedFrameId(null)
        }
      }
      return
    }
    if (extendDraggingRef.current) {
      extendDraggingRef.current = false
      const cur = draftRef.current
      const base = extendEdgeRef.current
      if (cur && cur.kind === 'segment3d' && base && v3Dist(cur.a, cur.b) > 0.08) {
        commitExtendedSegments([{ start: cur.a, end: cur.b }], base.frameId)
        setDraft(null)
        setSnapPreview(null)
      }
      return
    }
    const cur = draftRef.current
    if (!cur || cur.kind === 'polygon3d') return
    setDraft(null)
    if (cur.kind === 'stroke3d' && cur.points.length >= 2) {
      const rec = recognizeStraightStroke3D(cur.points)
      if (rec) {
        const verts = collectSnapCandidates3D(stateRef.current, simRef.current)
        const edges = collectSpace3DEdges(stateRef.current, simRef.current)
        const [pinA, pinB] = pinLineEnds3D(rec.a, rec.b, verts, edges)
        const segId = newWhiteboardId()
        pushObject({
          kind: 'segment3d',
          id: segId,
          a: pinA,
          b: pinB,
          color: cur.color,
          size: cur.size,
          lineStyle: cur.dashed ? 'dashed' : 'solid',
          showLength: true,
        })
        setLastAutoStraight({
          id: segId,
          rawPoints: cur.points,
          color: cur.color,
          size: cur.size,
          dashed: cur.dashed,
          length: v3Dist(pinA, pinB),
        })
        return
      }
      pushObject({
        kind: 'stroke3d',
        id: newWhiteboardId(),
        points: cur.points,
        color: cur.color,
        size: cur.size,
        lineStyle: cur.dashed ? 'dashed' : 'solid',
      })
    } else if (cur.kind === 'segment3d' && v3Dist(cur.a, cur.b) > 0.08) {
      const verts = collectSnapCandidates3D(stateRef.current, simRef.current)
      const edges = collectSpace3DEdges(stateRef.current, simRef.current)
      const [pinA, pinB] = pinLineEnds3D(cur.a, cur.b, verts, edges, { vertexRadius: 0.28, edgeRadius: 0.2 })
      const segId = newWhiteboardId()
      pushObject({
        kind: 'segment3d',
        id: segId,
        a: pinA,
        b: pinB,
        color: cur.color,
        size: cur.size,
        lineStyle: cur.dashed ? 'dashed' : 'solid',
        showLength: true,
      })
      if (cur.autoStraight && penRawPointsRef.current.length >= 2) {
        setLastAutoStraight({
          id: segId,
          rawPoints: penRawPointsRef.current.slice(),
          color: cur.color,
          size: cur.size,
          dashed: cur.dashed,
          length: v3Dist(pinA, pinB),
        })
      }
    } else if (cur.kind === 'vector3d' && v3Dist(cur.from, cur.to) > 0.08) {
      pushObject({
        kind: 'vector3d',
        id: newWhiteboardId(),
        from: cur.from,
        to: cur.to,
        color: cur.color,
        size: cur.size,
        showCoords: true,
      })
    }
  }

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    if (readOnly) return
    stopCameraAnim()
    const factor = e.deltaY > 0 ? 0.91 : 1.1
    updateCamera({ ...stateRef.current.camera, zoom: stateRef.current.camera.zoom * factor })
  }

  const openInsertPrompt = (item: PendingInsert3D) => {
    const curFrames = getSpace3DFrames(stateRef.current)
    if (curFrames.length === 0) {
      setOpenMenu(null)
      confirmPendingInsertItem(item, 'new-frame')
      return
    }
    const activeFr = getActiveSpace3DFrame(stateRef.current)
    setMergeFrameId(activeFr.id)
    setPendingInsert(item)
    setOpenMenu(null)
  }

  // Insert solid 3D -> hỏi gộp vào hệ trục cũ hay tạo hệ trục độc lập mới
  const insertSolid = (kind: Space3DSolidKind, custom = false) => {
    const meta = solid3DMeta(kind)
    const a = custom ? Math.max(0.5, Number(solidA) || meta.defaultA) : meta.defaultA
    const b = custom ? Math.max(0.5, Number(solidB) || meta.defaultB) : meta.defaultB
    const h = custom ? Math.max(0.5, Number(solidH) || meta.defaultH) : meta.defaultH
    openInsertPrompt({
      kind: 'solid',
      solid: kind,
      a,
      b,
      h,
      wireframe: solidWireframe,
      showLabels: solidShowLabels,
      color,
      title: say(tr, meta.label),
      sourceMenu: 'solid',
    })
  }

  // Ask user whether to merge the experiment into an existing coordinate frame or create a new independent one
  const requestInsertExperiment = (experimentId: Space3DExperimentId) => {
    const def = experiment3DDef(experimentId)
    openInsertPrompt({
      kind: 'experiment',
      experimentId,
      title: say(tr, def.label),
      sourceMenu: 'experiment',
    })
  }

  const confirmPendingInsertItem = (item: PendingInsert3D, mode: 'merge' | 'new-frame', targetExistingFrameId?: string) => {
    const cur = stateRef.current
    const curFrames = getSpace3DFrames(cur)
    let nextFrames = curFrames
    let targetFrame: Space3DFrame

    if ((mode === 'new-frame' || curFrames.length === 0) && curFrames.length < SPACE3D_MAX_FRAMES) {
      const spec = nextIndependentSpace3DFrameSpec(curFrames)
      targetFrame = {
        id: curFrames.length === 0 ? SPACE3D_DEFAULT_FRAME_ID : newWhiteboardId(),
        label: spec.label,
        origin: spec.origin,
      }
      nextFrames = [...curFrames, targetFrame]
    } else {
      const pickId = targetExistingFrameId ?? mergeFrameId
      targetFrame = curFrames.find((f) => f.id === pickId) ?? curFrames[0]
    }

    const s = space3DFrameScale(targetFrame)
    let nextObj: Space3DObject
    if (item.kind === 'experiment') {
      nextObj = createExperiment3DObject(newWhiteboardId(), item.experimentId, targetFrame.id)
      onClaimSimRef.current?.()
      setExpPanelCollapsed(false)
    } else if (item.kind === 'solid') {
      nextObj = {
        kind: 'solid3d',
        id: newWhiteboardId(),
        solid: item.solid,
        center: v3(
          targetFrame.origin.x,
          targetFrame.origin.y,
          targetFrame.origin.z + (cur.workplane === 'xy' ? cur.workplaneOffset : 0),
        ),
        a: Math.max(0.4, Math.min(14, item.a * s)),
        b: Math.max(0.4, Math.min(14, item.b * s)),
        h: Math.max(0.4, Math.min(14, item.h * s)),
        color: item.color,
        fill: '#38bdf8',
        opacity: item.wireframe ? 0 : 0.16,
        showLabels: item.showLabels,
        wireframe: item.wireframe,
        frameId: targetFrame.id,
      }
    } else if (item.kind === 'surface') {
      nextObj = {
        kind: 'surface3d',
        id: newWhiteboardId(),
        expr: item.expr,
        span: item.span,
        color: item.color,
        opacity: 0.68,
        wireframe: true,
        frameId: targetFrame.id,
      }
    } else if (item.kind === 'plane') {
      nextObj = {
        kind: 'planeEq3d',
        id: newWhiteboardId(),
        a: item.a,
        b: item.b,
        c: item.c,
        d: item.d,
        span: 3.4,
        color: item.color,
        opacity: 0.26,
        showNormal: true,
        label: item.label,
        frameId: targetFrame.id,
      }
    } else if (item.kind === 'sphere') {
      nextObj = {
        kind: 'sphereEq3d',
        id: newWhiteboardId(),
        center: v3Add(targetFrame.origin, v3Scale(v3(item.cx, item.cy, item.cz), s)),
        radius: Math.max(0.3, Math.min(10, item.radius * s)),
        color: item.color,
        opacity: 0.2,
        frameId: targetFrame.id,
      }
    } else if (item.kind === 'curve') {
      nextObj = {
        kind: 'curve3d',
        id: newWhiteboardId(),
        exprX: item.exprX,
        exprY: item.exprY,
        exprZ: item.exprZ,
        tMin: item.tMin,
        tMax: item.tMax,
        color: item.color,
        size: 2.8,
        frameId: targetFrame.id,
      }
    } else {
      nextObj = {
        kind: 'vector3d',
        id: newWhiteboardId(),
        from: { ...targetFrame.origin },
        to: v3Add(targetFrame.origin, v3Scale(v3(item.x, item.y, item.z), s)),
        color: item.color,
        size: 3,
        label: 'u',
        showCoords: true,
        frameId: targetFrame.id,
      }
    }

    commitState({
      ...cur,
      frames: nextFrames,
      activeFrameId: targetFrame.id,
      objects: [...cur.objects, nextObj],
      camera: {
        ...cur.camera,
        target: {
          x: targetFrame.origin.x,
          y: targetFrame.origin.y,
          z: targetFrame.origin.z + DEFAULT_SPACE3D_CAMERA.target.z,
        },
      },
    })
    setSelectedFrameId(null)
    setSelectedId(nextObj.id)
    setPendingInsert(null)
    setTool('orbit')
  }

  const confirmPendingInsert = (mode: 'merge' | 'new-frame', targetExistingFrameId?: string) => {
    if (!pendingInsert) return
    confirmPendingInsertItem(pendingInsert, mode, targetExistingFrameId)
  }

  const onFrameHandleDown = (frame: Space3DFrame) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (readOnly) return
    e.stopPropagation()
    e.preventDefault()
    setOpenMenu(null)
    const wrap = wrapRef.current
    if (!wrap) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect = wrap.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    frameDragRef.current = {
      frameId: frame.id,
      startOrigin: { ...frame.origin },
      startScreen: { x: sx, y: sy },
      moved: false,
      lastSyncMs: 0,
    }
    setDraggingFrameId(frame.id)
    // Chọn ngay hệ trục đang cầm vào
    if (stateRef.current.activeFrameId !== frame.id) {
      const curFrames = getSpace3DFrames(stateRef.current)
      commitState({ ...stateRef.current, frames: curFrames, activeFrameId: frame.id })
    }
  }

  const onFrameHandleMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = frameDragRef.current
    const wrap = wrapRef.current
    if (!drag || !wrap || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    e.stopPropagation()
    const rect = wrap.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    if (!drag.moved && Math.hypot(sx - drag.startScreen.x, sy - drag.startScreen.y) < 4) return
    drag.moved = true

    const nextOrigin = computeFrameDragOrigin3D(
      drag.startOrigin,
      drag.startScreen,
      { x: sx, y: sy },
      stateRef.current.camera,
      Math.max(1, rect.width),
      Math.max(1, rect.height),
      e.shiftKey,
    )
    const next = translateSpace3DFrame(stateRef.current, drag.frameId, nextOrigin)
    stateRef.current = next
    paint()
    const now = performance.now()
    if (now - drag.lastSyncMs >= 65) {
      drag.lastSyncMs = now
      onSpace3DChange(next, false)
    }
  }

  const onFrameHandleUp = (frame: Space3DFrame) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = frameDragRef.current
    if (!drag || drag.frameId !== frame.id) return
    e.stopPropagation()
    frameDragRef.current = null
    setDraggingFrameId(null)
    if (drag.moved) {
      commitState(stateRef.current)
      return
    }
    // Bấm chọn gọn vào điểm mũi tên 4 hướng -> chọn & căn giữa hệ trục này để điều chỉnh / xoá
    const curFrame = getSpace3DFrames(stateRef.current).find((f) => f.id === frame.id) ?? frame
    setSelectedId(null)
    setSelectedFrameId(curFrame.id)
    focusFrame(curFrame, false)
  }

  const jumpFromMinimap = (e: ReactPointerEvent<HTMLCanvasElement>, snapActiveFrame: boolean) => {
    const tf = mapTfRef.current
    if (!tf) return
    const rect = e.currentTarget.getBoundingClientRect()
    const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * MAP3D_W
    const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * MAP3D_H
    const world = minimapToWorld3D(mx, my, tf)
    const cur = stateRef.current
    const curFrames = getSpace3DFrames(cur)
    const hitFrame = findSpace3DFrameAtXY(curFrames, world.x, world.y)
    const nextCam: Space3DCamera = {
      ...cur.camera,
      target: { x: world.x, y: world.y, z: cur.camera.target.z },
    }
    if (snapActiveFrame && hitFrame && hitFrame.id !== cur.activeFrameId) {
      commitState({
        ...cur,
        frames: curFrames,
        activeFrameId: hitFrame.id,
        camera: nextCam,
      })
      const baseId = curFrames[0]?.id ?? SPACE3D_DEFAULT_FRAME_ID
      const expInFrame = cur.objects.filter(
        (o): o is Space3DExperimentObject => o.kind === 'experiment3d' && (o.frameId ?? baseId) === hitFrame.id,
      )
      if (expInFrame.length > 0) setSelectedId(expInFrame[expInFrame.length - 1].id)
      return
    }
    updateCamera(nextCam)
  }

  const updateActiveExperiment = (patch: Partial<Space3DExperimentObject>) => {
    if (!activeExperiment) return
    onClaimSimRef.current?.()
    const objects = stateRef.current.objects.map((item) =>
      item.id === activeExperiment.id && item.kind === 'experiment3d' ? { ...item, ...patch } : item,
    )
    commitState({ ...stateRef.current, objects })
  }

  const insertGraph3D = () => {
    setGraphError('')
    if (graphTab === 'surface') {
      const cleaned = surfExpr.replace(/^\s*z\s*=\s*/i, '').trim()
      if (!cleaned || !parseMathExpr(cleaned)) {
        setGraphError(tr('Công thức z = f(x, y) chưa hợp lệ', 'Invalid z = f(x, y) expression', '公式无效', '式が無効です', '수식이 올바르지 않습니다'))
        return
      }
      openInsertPrompt({
        kind: 'surface',
        expr: cleaned,
        span: Math.max(1, Math.min(6, Number(surfSpan) || 2.5)),
        color,
        title: `z = ${cleaned}`,
        sourceMenu: 'graph',
      })
    } else if (graphTab === 'plane') {
      const a = Number(planeA) || 0
      const b = Number(planeB) || 0
      const c = Number(planeC) || 0
      const d = Number(planeD) || 0
      if (Math.hypot(a, b, c) < 1e-6) {
        setGraphError(tr('Cần ít nhất một hệ số a, b, c khác 0', 'At least one of a, b, c must be non-zero', 'a, b, c 不能全为 0', 'a, b, c のいずれかは 0 以外', 'a, b, c 중 하나는 0이 아니어야 함'))
        return
      }
      const label = `${a}x+${b}y+${c}z${d >= 0 ? `+${d}` : d}=0`
      openInsertPrompt({
        kind: 'plane',
        a,
        b,
        c,
        d,
        label,
        color,
        title: `${tr('Mặt phẳng', 'Plane', '平面', '平面', '평면')} ${label}`,
        sourceMenu: 'graph',
      })
    } else if (graphTab === 'sphere') {
      const r = Number(sphR)
      if (!Number.isFinite(r) || r <= 0) {
        setGraphError(tr('Bán kính R phải lớn hơn 0', 'Radius R must be positive', '半径须大于 0', '半径は正の数', '반지름은 양수여야 함'))
        return
      }
      const cx = Number(sphX) || 0
      const cy = Number(sphY) || 0
      const cz = Number(sphZ) || 0
      openInsertPrompt({
        kind: 'sphere',
        cx,
        cy,
        cz,
        radius: Math.min(8, r),
        color,
        title: `${tr('Mặt cầu', 'Sphere', '球面', '球面', '구면')} I(${cx}; ${cy}; ${cz}), R = ${r}`,
        sourceMenu: 'graph',
      })
    } else {
      if (!parseMathExpr(curveX) || !parseMathExpr(curveY) || !parseMathExpr(curveZ)) {
        setGraphError(tr('Biểu thức tham số x(t), y(t), z(t) chưa hợp lệ', 'Invalid parametric curve', '参数方程无效', '媒介変数式が無効', '매개변수 식이 올바르지 않음'))
        return
      }
      openInsertPrompt({
        kind: 'curve',
        exprX: curveX.trim(),
        exprY: curveY.trim(),
        exprZ: curveZ.trim(),
        tMin: Number(curveTMin) || 0,
        tMax: Number(curveTMax) || 6.283,
        color,
        title: `${tr('Đường cong 3D', '3D Curve', '三维曲线', '3D曲線', '3D 곡선')} (${curveX.trim()}; ${curveY.trim()}; ${curveZ.trim()})`,
        sourceMenu: 'graph',
      })
    }
  }

  const insertVectorByCoords = () => {
    const x = Number(vecX) || 0
    const y = Number(vecY) || 0
    const z = Number(vecZ) || 0
    if (Math.hypot(x, y, z) < 1e-6) return
    openInsertPrompt({
      kind: 'vector',
      x,
      y,
      z,
      color,
      title: `Vector u = (${x}; ${y}; ${z})`,
      sourceMenu: 'graph',
    })
  }

  // Dock scroll arrows
  const dockScrollRef = useRef<HTMLDivElement>(null)
  const dockRowRef = useRef<HTMLDivElement>(null)
  const [dockEdge, setDockEdge] = useState({ left: false, right: false })
  const measureDock = useCallback(() => {
    const el = dockScrollRef.current
    if (!el) return
    const overflow = el.scrollWidth - el.clientWidth > 8
    const left = overflow && el.scrollLeft > 4
    const right = overflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setDockEdge((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }, [])
  useEffect(() => {
    const el = dockScrollRef.current
    const row = dockRowRef.current
    if (!el) return
    measureDock()
    const onScroll = () => measureDock()
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measureDock)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measureDock()) : null
    ro?.observe(el)
    if (row && ro) ro.observe(row)
    return () => {
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measureDock)
      ro?.disconnect()
    }
  }, [measureDock, readOnly])

  const iconBtn = (on: boolean) =>
    cn(
      'inline-flex h-7 w-7 shrink-0 flex-col touch-manipulation items-center justify-center gap-0 rounded leading-none max-md:h-10 max-md:w-10 max-md:gap-0.5 max-md:rounded-lg max-md:[&_svg]:h-4 max-md:[&_svg]:w-4',
      on ? 'bg-sky-500 text-white' : 'hover:bg-white/15',
    )
  const cap = (label: string) => (
    <span className="pointer-events-none block w-full truncate text-center text-[8px] font-medium leading-[11px] tracking-tight opacity-95 max-md:text-[9px] max-md:leading-[10px]">
      {label}
    </span>
  )
  const glyph = (node: ReactNode) => <span className="flex h-4 shrink-0 items-center justify-center">{node}</span>

  const placeSheet = (title: string, body: ReactNode) => {
    const sheetMaxH = boardBox.h > 0 ? Math.max(150, Math.min(460, boardBox.h - 72)) : 420
    const sheetW = boardBox.w > 0 ? Math.max(240, Math.min(460, boardBox.w - 16)) : 460
    const content = (
      <div
        className={cn(
          'flex flex-col overflow-hidden bg-white text-slate-900',
          visibleFrame.narrow
            ? 'max-h-full w-full'
            : 'absolute bottom-full left-1/2 z-40 mb-1.5 -translate-x-1/2 rounded-2xl border border-slate-200 shadow-2xl',
        )}
        style={visibleFrame.narrow ? undefined : { width: sheetW, maxHeight: sheetMaxH }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-3 py-2">
          <span className="truncate pr-2 text-[12px] font-bold text-slate-800">{title}</span>
          <button
            type="button"
            onClick={() => setOpenMenu(null)}
            className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
          >
            {tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
          </button>
        </div>
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-2.5">{body}</div>
      </div>
    )
    if (!visibleFrame.narrow || typeof document === 'undefined') return content
    return createPortal(
      <div
        className="fixed inset-0 z-[95] bg-black/45 backdrop-blur-[1px]"
        onPointerDown={(e) => {
          e.stopPropagation()
          if (e.target === e.currentTarget) setOpenMenu(null)
        }}
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <div
          className="fixed flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          style={{ left: 8, right: 8, top: visibleFrame.top + 8, maxHeight: Math.max(200, visibleFrame.height - 16) }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {content}
        </div>
      </div>,
      document.body,
    )
  }

  const applyViewPreset = (yaw: number, pitch: number) => {
    setAutoSpin(false)
    const wrap = wrapRef.current
    const cur = stateRef.current
    const dom = wrap
      ? findDominantCenterFrame3D(cur, Math.max(1, wrap.clientWidth), Math.max(1, wrap.clientHeight))
      : null
    if (dom) {
      const curFrames = getSpace3DFrames(cur)
      commitState({
        ...cur,
        frames: curFrames,
        activeFrameId: dom.frame.id,
        camera: { ...cur.camera, yaw, pitch, target: { ...dom.pivot } },
      })
      return
    }
    updateCamera({ ...cur.camera, yaw, pitch })
  }

  const activeMeta = solid3DMeta(solidPick)
  const normExpQuery = normalizeWhiteboardSearch(expQuery)
  const matchesExpQuery = (exp: (typeof ALL_SPACE3D_EXPERIMENTS)[number]) => {
    if (!normExpQuery) return true
    if (normalizeWhiteboardSearch(say(tr, exp.label)).includes(normExpQuery)) return true
    if (normalizeWhiteboardSearch(say(tr, exp.summary)).includes(normExpQuery)) return true
    if (normalizeWhiteboardSearch(exp.id).includes(normExpQuery)) return true
    return (exp.variants ?? []).some((v) => normalizeWhiteboardSearch(say(tr, v.label)).includes(normExpQuery))
  }
  const filteredExperiments = normExpQuery
    ? ALL_SPACE3D_EXPERIMENTS.filter((e) => space3DExperimentVisible(e, band, scope) && matchesExpQuery(e))
    : ALL_SPACE3D_EXPERIMENTS.filter((e) => e.subject === expSubject && space3DExperimentVisible(e, band, scope))
  const allScopeExpMatches = normExpQuery && scope !== 'all'
    ? ALL_SPACE3D_EXPERIMENTS.filter((e) => matchesExpQuery(e)).length
    : 0
  const allScopeSubjectTotal = !normExpQuery && scope !== 'all'
    ? ALL_SPACE3D_EXPERIMENTS.filter((e) => e.subject === expSubject).length
    : 0
  const nextFrameSpec = useMemo(() => nextIndependentSpace3DFrameSpec(frames), [frames])
  const nextFrameAxis = space3DFrameAxisLabels(nextFrameSpec.label)
  const activeFrameAxis = space3DFrameAxisLabels(activeFrame.label)
  const activeFrameScale = space3DFrameScale(activeFrame)
  const activeFrameHasGrid = frames.length > 0 && space3DFrameShowGrid(space3d, activeFrame)
  const activeFrameHasAxes = frames.length > 0 && space3DFrameShowAxes(space3d, activeFrame)
  const mergeTargetFrame = frames.find((f) => f.id === mergeFrameId) ?? frames[0] ?? defaultSpace3DFrame()
  const mergeTargetAxis = space3DFrameAxisLabels(mergeTargetFrame.label)
  const frameItemCounts = useMemo(() => {
    const map = new Map<string, { total: number; experiments: number }>()
    for (const f of frames) map.set(f.id, { total: 0, experiments: 0 })
    for (const obj of space3d.objects) {
      const fid = obj.frameId && map.has(obj.frameId) ? obj.frameId : mainFrameId
      const entry = map.get(fid)
      if (!entry) continue
      entry.total += 1
      if (obj.kind === 'experiment3d') entry.experiments += 1
    }
    return map
  }, [frames, mainFrameId, space3d.objects])
  const activeExperimentFrame = activeExperiment
    ? (frames.find((f) => f.id === (activeExperiment.frameId ?? mainFrameId)) ?? frames[0])
    : null

  return (
    <div className="relative h-full w-full overflow-hidden overscroll-none touch-none select-none bg-slate-100">
      <canvas
        ref={canvasRef}
        className={cn(
          'absolute inset-0 z-10 h-full w-full touch-none',
          tool === 'orbit' ? 'cursor-grab active:cursor-grabbing' : tool === 'select' ? 'cursor-default' : 'cursor-crosshair',
        )}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => {
          if (tool === 'polygon' && polyPtsRef.current.length >= 3) finishPolygon()
        }}
        onWheel={onWheel}
      />
      <div ref={wrapRef} className="pointer-events-none absolute inset-0" />

      {/* Điểm mũi tên chỉ 4 hướng trên từng hệ trục tọa độ: bấm để chọn, cầm kéo để di chuyển hệ trục */}
      {!readOnly ? (
        <div className="pointer-events-none absolute inset-0 z-[15] overflow-hidden">
          {frames.map((frame) => {
            const isSelected = frame.id === activeFrame.id
            const isDragging = draggingFrameId === frame.id
            const axis = space3DFrameAxisLabels(frame.label)
            return (
              <div
                key={frame.id}
                ref={(el) => {
                  if (el) frameHandleRefs.current.set(frame.id, el)
                  else frameHandleRefs.current.delete(frame.id)
                }}
                style={{ left: 0, top: 0, opacity: 0, willChange: 'transform' }}
                className="pointer-events-auto absolute flex items-center gap-1"
              >
                <div className="group relative flex items-center">
                  {isDragging ? (
                    <span className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
                      {frame.label} {formatCoord3D(frame.origin)}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    data-space3d-frame-handle={frame.id}
                    aria-label={tr(
                      `Kéo di chuyển hệ trục ${axis.full} theo 4 hướng (bấm để chọn điều chỉnh)`,
                      `Drag ${axis.full} in 4 directions (click to select)`,
                      `拖动移动坐标系 ${axis.full}（点击选中）`,
                      `${axis.full} を4方向にドラッグ移動（クリックで選択）`,
                      `${axis.full} 4방향 드래그 이동 (클릭하여 선택)`,
                    )}
                    title={tr(
                      `Hệ trục ${axis.full} · Cầm kéo 4 hướng để di chuyển (giữ Shift kéo cao độ Z) · Bấm để chọn điều chỉnh`,
                      `${axis.full} · Drag in 4 directions to move (hold Shift for Z height) · Click to select`,
                      `${axis.full} · 4方向拖动移动（按住 Shift 调高度）· 点击选中`,
                      `${axis.full} · 4方向ドラッグで移動（Shiftで高さZ）· クリックで選択`,
                      `${axis.full} · 4방향 드래그 이동 (Shift로 Z높이) · 클릭하여 선택`,
                    )}
                    onPointerDown={onFrameHandleDown(frame)}
                    onPointerMove={onFrameHandleMove}
                    onPointerUp={onFrameHandleUp(frame)}
                    onPointerCancel={onFrameHandleUp(frame)}
                    className={cn(
                      'flex h-10 w-10 cursor-move touch-none items-center justify-center rounded-full border-2 transition-all duration-150 max-md:h-11 max-md:w-11',
                      isSelected
                        ? 'border-white bg-orange-500 text-white shadow-lg ring-2 ring-orange-400/90'
                        : 'border-slate-400 bg-white/95 text-slate-700 shadow-md hover:border-orange-500 hover:bg-orange-50 hover:text-orange-600',
                      isDragging
                        ? 'scale-110 opacity-100 ring-4 ring-orange-300/90'
                        : isSelected
                          ? 'opacity-55 hover:opacity-100 focus-visible:opacity-100'
                          : 'opacity-40 hover:opacity-100 focus-visible:opacity-100',
                    )}
                  >
                    <FourWayArrowIcon className="h-7 w-7 max-md:h-8 max-md:w-8" />
                  </button>
                  {frames.length > 1 ? (
                    <span
                      className={cn(
                        'pointer-events-none ml-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold leading-none shadow-sm transition-opacity duration-150',
                        isSelected ? 'bg-orange-600 text-white' : 'border border-slate-200 bg-white/95 text-slate-700',
                        isDragging ? 'opacity-100' : isSelected ? 'opacity-55 group-hover:opacity-100' : 'opacity-40 group-hover:opacity-100',
                      )}
                    >
                      {frame.label}
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      ) : null}

      {/* Top HUD: Workplane selector (left) + 2D/3D toggle (center) + Camera presets (right) */}
      {!readOnly ? (
        <div
          className="pointer-events-none absolute inset-x-2 top-2 z-20 flex flex-wrap items-center justify-between gap-1.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Workplane & Projection Controls */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 bg-white/90 px-1.5 py-1 text-[11px] text-slate-700 shadow-sm backdrop-blur-sm">
            <span className="hidden px-1 font-semibold text-slate-500 sm:inline">
              {tr('Mp vẽ:', 'Plane:', '平面:', '平面:', '평면:')}
            </span>
            {([
              ['xy', 'Oxy'],
              ['xz', 'Oxz'],
              ['yz', 'Oyz'],
              ['view', tr('Tự do', 'Free', '自由', '自由', '자유')],
            ] as [Space3DWorkplane, string][]).map(([wp, label]) => (
              <button
                key={wp}
                type="button"
                onClick={() => commitState({ ...stateRef.current, workplane: wp })}
                className={cn(
                  'rounded-md px-1.5 py-0.5 font-semibold transition-colors',
                  space3d.workplane === wp ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                )}
              >
                {label}
              </button>
            ))}
            {space3d.workplane !== 'view' ? (
              <div className="ml-0.5 flex items-center gap-0.5 rounded-md bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                <button
                  type="button"
                  onClick={() => commitState({ ...stateRef.current, workplaneOffset: Math.max(-5, Math.round((space3d.workplaneOffset - 0.5) * 10) / 10) })}
                  className="rounded px-1 hover:bg-slate-200"
                  aria-label="Giảm cao độ"
                >
                  −
                </button>
                <span className="min-w-[36px] text-center">
                  {space3d.workplane === 'xy' ? 'z' : space3d.workplane === 'xz' ? 'y' : 'x'}={space3d.workplaneOffset}
                </span>
                <button
                  type="button"
                  onClick={() => commitState({ ...stateRef.current, workplaneOffset: Math.min(6, Math.round((space3d.workplaneOffset + 0.5) * 10) / 10) })}
                  className="rounded px-1 hover:bg-slate-200"
                  aria-label="Tăng cao độ"
                >
                  +
                </button>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() =>
                updateCamera({
                  ...stateRef.current.camera,
                  projection: space3d.camera.projection === 'perspective' ? 'ortho' : 'perspective',
                })
              }
              title={tr('Đổi phép chiếu Phối cảnh / Song song chuẩn SGK', 'Toggle Perspective / Axonometric projection', '切换透视/平行投影', '透視/平行投影切替', '원근/평행 투영 전환')}
              className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-700"
            >
              {space3d.camera.projection === 'perspective'
                ? tr('Phối cảnh', 'Persp', '透视', '透視', '원근')
                : tr('Song song SGK', 'Ortho', '平行', '平行', '평행')}
            </button>
            {frames.length > 0 ? (
              <div
                className={cn(
                  'ml-0.5 flex items-center gap-0.5 rounded-md border px-1 py-0.5 text-[10px] font-semibold',
                  selectedFrameId === activeFrame.id
                    ? 'border-orange-400 bg-orange-50 text-orange-900'
                    : 'border-sky-200 bg-sky-50/90 text-sky-900',
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (frames.length <= 1) {
                      setSelectedId(null)
                      setSelectedFrameId(activeFrame.id)
                      focusFrame(activeFrame, false)
                      return
                    }
                    const idx = frames.findIndex((f) => f.id === activeFrame.id)
                    const nextFr = frames[(idx + 1) % frames.length] ?? frames[0]
                    setSelectedId(null)
                    setSelectedFrameId(nextFr.id)
                    focusFrame(nextFr, false)
                  }}
                  className={cn(
                    'rounded px-1 font-bold',
                    selectedFrameId === activeFrame.id ? 'text-orange-700 hover:bg-orange-100' : 'text-sky-700 hover:bg-sky-100',
                  )}
                  title={
                    frames.length > 1
                      ? tr('Hệ trục đang chọn (bấm để chuyển sang hệ trục tiếp theo)', 'Selected coordinate system (click to cycle)', '当前选中坐标系（点击切换）', '選択中の座標系（クリックで切替）', '선택된 좌표계 (클릭하여 전환)')
                      : tr('Hệ trục đang chọn', 'Selected coordinate system', '当前选中坐标系', '選択中の座標系', '선택된 좌표계')
                  }
                >
                  {activeFrameAxis.full}
                </button>
                <button
                  type="button"
                  onClick={() => commitState(scaleSpace3DFrame(stateRef.current, activeFrame.id, activeFrameScale - 0.1))}
                  className="rounded px-1 hover:bg-sky-100"
                  aria-label={tr('Thu nhỏ hệ trục đang chọn', 'Shrink selected coordinate system', '缩小当前坐标系', '選択座標系を縮小', '선택 좌표계 축소')}
                  title={tr(`Thu nhỏ hệ trục ${activeFrameAxis.full}`, `Shrink ${activeFrameAxis.full}`, `缩小 ${activeFrameAxis.full}`, `${activeFrameAxis.full} を縮小`, `${activeFrameAxis.full} 축소`)}
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => commitState(scaleSpace3DFrame(stateRef.current, activeFrame.id, 1))}
                  className="min-w-[34px] rounded px-0.5 text-center font-mono hover:bg-sky-100"
                  title={tr('Đặt lại tỉ lệ hệ trục về 100%', 'Reset frame scale to 100%', '重置比例为 100%', '倍率を100%に戻す', '비율 100% 초기화')}
                >
                  {Math.round(activeFrameScale * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => commitState(scaleSpace3DFrame(stateRef.current, activeFrame.id, activeFrameScale + 0.1))}
                  className="rounded px-1 hover:bg-sky-100"
                  aria-label={tr('Phóng to hệ trục đang chọn', 'Enlarge selected coordinate system', '放大当前坐标系', '選択座標系を拡大', '선택 좌표계 확대')}
                  title={tr(`Phóng to hệ trục ${activeFrameAxis.full}`, `Enlarge ${activeFrameAxis.full}`, `放大 ${activeFrameAxis.full}`, `${activeFrameAxis.full} を拡大`, `${activeFrameAxis.full} 확대`)}
                >
                  +
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={restoreDefaultFrame}
                className="ml-0.5 inline-flex items-center gap-0.5 rounded-md border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                title={tr('Thêm lại hệ trục tọa độ Oxyz', 'Restore Oxyz coordinate system', '重新添加 Oxyz 坐标系', 'Oxyz座標系を追加', 'Oxyz 좌표계 다시 추가')}
              >
                <Plus className="h-3 w-3" />
                {tr('Hệ trục Oxyz', 'Oxyz Axes', '坐标系 Oxyz', 'Oxyz座標', 'Oxyz 축')}
              </button>
            )}
          </div>

          {onToggle2DMode ? (
            <button
              type="button"
              data-whiteboard-mode-toggle
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                onToggle2DMode()
              }}
              aria-label={tr('Chuyển về bảng trắng phẳng 2D', 'Switch to 2D flat whiteboard', '切换到平面2D白板', '2D平面ボードに切替', '2D 평면 보드로 전환')}
              title={tr('Đang ở bảng không gian 3D · Bấm để chuyển về bảng phẳng 2D', 'In 3D space · Click for 2D flat whiteboard', '当前为3D空间 · 点击切换回2D平面', '3D空間モード · クリックで2D平面へ', '3D 공간 모드 · 클릭하여 2D 평면으로')}
              className="pointer-events-auto mx-auto inline-flex h-8 touch-manipulation items-center gap-1 rounded-xl border border-emerald-400/90 bg-emerald-600/95 px-3 text-[11px] font-bold text-white shadow-sm backdrop-blur-sm transition-all hover:bg-emerald-500 active:scale-95"
            >
              <Grid3x3 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>2D</span>
            </button>
          ) : null}

          {/* Quick Camera Views */}
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-slate-200/90 bg-white/90 px-1.5 py-1 text-[10px] font-semibold text-slate-700 shadow-sm backdrop-blur-sm">
            <button
              type="button"
              onClick={() => {
                setAutoSpin(false)
                focusFrame(activeFrame, true)
              }}
              className="rounded px-1.5 py-0.5 hover:bg-sky-50 hover:text-sky-700"
              title={tr('Góc nhìn Oxyz chuẩn của hệ trục đang chọn', 'Standard Oxyz view of active frame', '标准 Oxyz 视角', '標準 Oxyz 視点', '표준 Oxyz 시점')}
            >
              {activeFrameAxis.full}
            </button>
            <button type="button" onClick={() => applyViewPreset(0, 1.44)} className="rounded px-1.5 py-0.5 hover:bg-sky-50 hover:text-sky-700">
              {tr('Trên', 'Top', '顶视', '上', '위')}
            </button>
            <button type="button" onClick={() => applyViewPreset(0, 0.05)} className="rounded px-1.5 py-0.5 hover:bg-sky-50 hover:text-sky-700">
              {tr('Trước', 'Front', '正视', '前', '앞')}
            </button>
            <button type="button" onClick={() => applyViewPreset(Math.PI / 2, 0.05)} className="rounded px-1.5 py-0.5 hover:bg-sky-50 hover:text-sky-700">
              {tr('Cạnh', 'Side', '侧视', '横', '옆')}
            </button>
            <button
              type="button"
              onClick={() => setAutoSpin((v) => !v)}
              className={cn('rounded p-1', autoSpin ? 'bg-sky-600 text-white' : 'hover:bg-slate-100')}
              title={tr('Tự xoay không gian 3D', 'Auto-rotate 3D view', '自动旋转', '自動回転', '자동 회전')}
              aria-label={tr('Tự xoay', 'Auto rotate', '自动旋转', '自動回転', '자동 회전')}
            >
              <RotateCw className={cn('h-3.5 w-3.5', autoSpin && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoSpin(false)
                focusFrame(activeFrame, true)
              }}
              className="rounded p-1 hover:bg-slate-100"
              title={tr('Đặt lại góc nhìn', 'Reset camera', '重置视角', '視点リセット', '시점 초기화')}
              aria-label={tr('Đặt lại góc nhìn', 'Reset camera', '重置视角', '視点リセット', '시점 초기화')}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Live 3D Experiment Control Card (visible for teacher; live metrics chip also visible to student!) */}
      {activeExperiment && activeExperimentDef ? (
        <div
          className={cn(
            'pointer-events-auto absolute left-2 top-12 z-20 flex max-h-[calc(100%-6.5rem)] max-w-[min(320px,calc(100%-1rem))] flex-col overflow-hidden rounded-xl border border-sky-200/90 bg-white/95 text-slate-800 shadow-lg backdrop-blur-sm',
            expPanelCollapsed
              ? 'max-md:bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] max-md:top-auto max-md:max-w-[calc(100%-8.5rem)]'
              : 'max-md:left-2 max-md:right-2 max-md:top-[7.5rem] max-md:max-h-[40%] max-md:max-w-none',
          )}
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <FlaskConical className="h-3.5 w-3.5 shrink-0 text-sky-600" />
              <span className="truncate text-[11px] font-bold text-slate-900">{say(tr, activeExperimentDef.label)}</span>
              {frames.length > 1 && activeExperimentFrame ? (
                <span className="shrink-0 rounded bg-sky-100 px-1 py-0.5 text-[9.5px] font-bold text-sky-800">
                  {activeExperimentFrame.label}
                </span>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!readOnly && activeExperimentDef.animated ? (
                <button
                  type="button"
                  onClick={() => updateActiveExperiment({ running: !activeExperiment.running })}
                  className={cn(
                    'flex h-6 items-center gap-1 rounded-md px-2 text-[10px] font-bold text-white',
                    activeExperiment.running ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-600 hover:bg-emerald-700',
                  )}
                >
                  {activeExperiment.running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {activeExperiment.running ? tr('Dừng', 'Pause', '暂停', '一時停止', '일시정지') : tr('Chạy', 'Run', '运行', '実行', '실행')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setExpPanelCollapsed((v) => !v)}
                className="rounded p-0.5 text-slate-500 hover:bg-slate-100"
                aria-label="Thu gọn"
              >
                {expPanelCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </button>
              {!readOnly ? (
                <button
                  type="button"
                  onClick={() =>
                    commitState({
                      ...stateRef.current,
                      objects: stateRef.current.objects.filter((o) => o.id !== activeExperiment.id),
                    })
                  }
                  className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title={tr('Gỡ thí nghiệm 3D', 'Remove 3D experiment', '移除实验', '実験を削除', '실험 제거')}
                  aria-label="Gỡ thí nghiệm"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {!readOnly && allExperiments.length > 1 ? (
            <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {allExperiments.map((exp, idx) => {
                const def = experiment3DDef(exp.experimentId)
                const fr = frames.find((f) => f.id === (exp.frameId ?? mainFrameId)) ?? frames[0]
                const isCur = exp.id === activeExperiment.id
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(exp.id)
                      if (fr) focusFrame(fr, false)
                    }}
                    className={cn(
                      'shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors',
                      isCur ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                    )}
                    title={`${say(tr, def.label)} (${space3DFrameAxisLabels(fr.label).full})`}
                  >
                    {fr.label} · #{idx + 1}
                  </button>
                )
              })}
            </div>
          ) : null}

          {!expPanelCollapsed ? (
            <div className="min-h-0 flex-1 touch-pan-y space-y-1.5 overflow-y-auto overscroll-contain border-t border-slate-100 px-2.5 py-2 text-[11px]">
              {activeExperimentMetrics.length > 0 ? (
                <div className="space-y-0.5 rounded-lg bg-sky-50/90 px-2 py-1 text-[10.5px] font-medium text-sky-950">
                  {activeExperimentMetrics.map((line, i) => (
                    <p key={i} className="leading-snug">{line}</p>
                  ))}
                </div>
              ) : null}

              {!readOnly && activeExperimentDef.variants && activeExperimentDef.variants.length > 1 ? (
                <div className="flex flex-wrap gap-1">
                  {activeExperimentDef.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => updateActiveExperiment({ variant: v.id })}
                      className={cn(
                        'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors',
                        activeExperiment.variant === v.id
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                      )}
                    >
                      {say(tr, v.label)}
                    </button>
                  ))}
                </div>
              ) : null}

              {!readOnly && activeExperimentDef.sliders.length > 0 ? (
                <div className="space-y-1">
                  {activeExperimentDef.sliders.map((sl, idx) => {
                    const val = activeExperiment.params[idx] ?? activeExperimentDef.defaultParams[idx] ?? sl.min
                    const display = sl.max <= 1 && sl.min >= 0 ? `${Math.round(val * 100)}%` : `${Number(val.toFixed(2))}${sl.unit ?? ''}`
                    return (
                      <label key={idx} className="block">
                        <div className="flex items-center justify-between text-[10px] font-medium text-slate-600">
                          <span>{say(tr, sl.label)}</span>
                          <span className="font-mono font-bold text-slate-900">{display}</span>
                        </div>
                        <input
                          type="range"
                          min={sl.min}
                          max={sl.max}
                          step={sl.step}
                          value={val}
                          onChange={(e) => {
                            const nextParams = activeExperimentDef.defaultParams.map((d, i) => activeExperiment.params[i] ?? d)
                            nextParams[idx] = Number(e.target.value)
                            updateActiveExperiment({ params: nextParams })
                          }}
                          className="h-1.5 w-full cursor-pointer accent-sky-600"
                        />
                      </label>
                    )
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Bottom 3D Dock */}
      {!readOnly ? (
        <div
          className="absolute bottom-2 left-1/2 z-30 flex w-[min(98%,1080px)] -translate-x-1/2 flex-col gap-1 overflow-visible max-md:bottom-[max(0.35rem,env(safe-area-inset-bottom))] max-md:left-1 max-md:right-1 max-md:w-auto max-md:translate-x-0"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 3D Ruler Bar (5 loại thước giống bảng phẳng 2D: thước thẳng, đo độ, êke 45°, êke 30°–60°, compa) */}
          {space3d.measureTool && !measurePickingPlane ? (
            <div
              className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-sky-300/95 bg-white/95 px-2.5 py-1.5 text-[11px] text-slate-800 shadow-lg backdrop-blur-sm"
              onWheel={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center gap-0.5 rounded-full bg-slate-100 p-0.5">
                {SPACE3D_RULER_KINDS.map((rk) => {
                  const lbl = RULER3D_LABEL[rk]
                  const shortVi =
                    rk === 'length'
                      ? 'Thước thẳng'
                      : rk === 'protractor'
                        ? 'Đo độ'
                        : rk === 'set-square-45'
                          ? 'Êke 45°'
                          : rk === 'set-square-60'
                            ? 'Êke 30–60°'
                            : 'Compa'
                  return (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => switchMeasureKind(rk)}
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors',
                        space3d.measureTool?.kind === rk ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200',
                      )}
                      title={tr(lbl.vi, lbl.en, lbl.zh, lbl.ja, lbl.ko)}
                    >
                      {tr(shortVi, lbl.en, lbl.zh, lbl.ja, lbl.ko)}
                    </button>
                  )
                })}
              </div>

              <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-900">
                {tr('Mặt:', 'Plane:', '平面:', '面:', '면:')} {space3d.measureTool.plane.label}
              </span>

              {space3d.measureTool.kind === 'protractor' ? (
                <span className="inline-flex items-baseline gap-1 rounded-md bg-orange-50 px-2 py-0.5 font-mono text-[12px] font-extrabold text-orange-700">
                  <span>{space3d.measureTool.armDeg.toFixed(1)}°</span>
                  <span className="text-[10px] font-semibold text-slate-500">
                    ({(180 - space3d.measureTool.armDeg).toFixed(1)}°)
                  </span>
                </span>
              ) : space3d.measureTool.kind === 'compass' ? (
                <span className="rounded-md bg-orange-50 px-2 py-0.5 font-mono text-[12px] font-extrabold text-orange-700">
                  R = {formatSpace3DMeasure(space3d.measureTool.size)}
                </span>
              ) : (
                <span className="rounded-md bg-orange-50 px-2 py-0.5 font-mono text-[12px] font-extrabold text-orange-700">
                  d = {formatSpace3DMeasure(space3d.measureTool.size)}
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  const curTool = stateRef.current.measureTool
                  if (!curTool) return
                  commitState({ ...stateRef.current, measureTool: { ...curTool, flipped: !curTool.flipped } })
                }}
                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                title={tr('Lật thước sang phía đối diện trong cùng mặt phẳng', 'Flip ruler/protractor to opposite side in plane', '翻转到平面另一侧', '同じ平面内で反転', '같은 평면에서 뒤집기')}
              >
                <FlipVertical2 className="h-3 w-3" />
                {tr('Lật mặt', 'Flip', '翻转', '反転', '뒤집기')}
              </button>

              <button
                type="button"
                onClick={() => {
                  const curTool = stateRef.current.measureTool
                  if (!curTool) return
                  setAutoSpin(false)
                  updateCamera(cameraFacingMeasurePlane3D(curTool.plane, stateRef.current.camera))
                }}
                className="inline-flex items-center gap-0.5 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-100"
                title={tr('Xoay góc nhìn vuông góc thẳng vào mặt phẳng đo như bảng phẳng', 'Align camera straight-on to the measurement plane', '正视测量平面', '測定平面に正面視', '측정 평면을 정면으로 보기')}
              >
                <Eye className="h-3 w-3" />
                {tr('Nhìn thẳng', 'Face plane', '正视平面', '正面視', '정면 보기')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTool('measure')
                  setMeasurePickingPlane(true)
                  setMeasureFeedback(null)
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                {tr('Đổi mặt', 'Change plane', '换平面', '面を変更', '면 변경')}
              </button>

              <button
                type="button"
                onClick={closeMeasureTool}
                className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                title={tr('Cất thước đo 3D', 'Hide 3D measure tool', '关闭量尺', '測定ツールを閉じる', '측정 도구 닫기')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Plane-picking prompt bar for 3D Rulers */}
          {tool === 'measure' && measurePickingPlane ? (
            <div className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-slate-900/90 px-3 py-1.5 text-[11px] text-white shadow-lg">
              <div className="flex flex-wrap items-center gap-0.5 rounded-full bg-white/10 p-0.5">
                {SPACE3D_RULER_KINDS.map((rk) => {
                  const lbl = RULER3D_LABEL[rk]
                  const shortVi =
                    rk === 'length'
                      ? 'Thước thẳng'
                      : rk === 'protractor'
                        ? 'Đo độ'
                        : rk === 'set-square-45'
                          ? 'Êke 45°'
                          : rk === 'set-square-60'
                            ? 'Êke 30–60°'
                            : 'Compa'
                  return (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setMeasureKind(rk)}
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors',
                        measureKind === rk ? 'bg-sky-500 text-white' : 'text-slate-200 hover:bg-white/10',
                      )}
                    >
                      {tr(shortVi, lbl.en, lbl.zh, lbl.ja, lbl.ko)}
                    </button>
                  )
                })}
              </div>

              <span
                className={cn(
                  'px-1 font-medium',
                  measureHover?.kind === 'invalid' || measureFeedback?.tone === 'err'
                    ? 'text-rose-300'
                    : measureHover?.kind === 'plane'
                      ? 'text-emerald-300'
                      : 'text-white',
                )}
              >
                {measureHover
                  ? measureHover.label
                  : measureFeedback
                    ? measureFeedback.text
                    : measurePickEdge
                      ? tr(
                          `Đã chọn đường 1${measurePickEdge.label ? ` (${measurePickEdge.label})` : ''} · Chọn đường cắt nhau / song song hoặc 1 điểm ngoài đường`,
                          `Line 1${measurePickEdge.label ? ` (${measurePickEdge.label})` : ''} picked · Click an intersecting/parallel line or a point`,
                          `已选直线1 · 请选相交/平行线或直线外一点`,
                          `直線1選択済 · 交わる/平行な直線または1点を選択`,
                          `직선1 선택됨 · 교차/평행 직선 또는 1점 선택`,
                        )
                      : measurePickPoints.length > 0
                        ? tr(
                            `Đã chọn ${measurePickPoints.length}/3 điểm · Chọn thêm ${measurePickPoints.length === 1 ? '1 đường thẳng hoặc 2 điểm' : '1 điểm nữa'}`,
                            `${measurePickPoints.length}/3 points picked · Pick ${measurePickPoints.length === 1 ? 'a line or 2 more points' : '1 more point'}`,
                            `已选 ${measurePickPoints.length}/3 点`,
                            `${measurePickPoints.length}/3 点選択済`,
                            `${measurePickPoints.length}/3 점 선택`,
                          )
                        : tr(
                            'Chọn mặt phẳng đặt thước: bấm vào mặt khối, cung tròn, mặt phẳng hoặc chọn 2 đường cắt nhau / song song / 3 điểm',
                            'Select a measurement plane: click a face, circular arc, plane, or pick 2 intersecting/parallel lines or 3 points',
                            '选择放置量尺的平面：点击面、圆弧、平面，或选两条相交/平行线或三点',
                            '測定平面を選択：面・円弧・平面、または交差/平行2直線・3点をクリック',
                            '측정 평면 선택: 면·원호·평면 또는 교차/평행 2직선·3점 클릭',
                          )}
              </span>

              <div className="flex items-center gap-1">
                {([
                  ['(Oxy)', v3(0, 0, 1), v3(1, 0, 0)],
                  ['(Oxz)', v3(0, 1, 0), v3(1, 0, 0)],
                  ['(Oyz)', v3(1, 0, 0), v3(0, 1, 0)],
                ] as [string, Vec3, Vec3][]).map(([lbl, normal, prefDir]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => {
                      const orig = activeFrame.origin
                      placeMeasureToolOnPlane(makeMeasurePlane3D(orig, normal, lbl, prefDir), {
                        centerWorld: orig,
                        dirWorld: prefDir,
                      })
                    }}
                    className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500 hover:text-white"
                    title={tr(`Đặt thước ngay lên mặt phẳng ${lbl}`, `Place directly on ${lbl}`, `直接放在 ${lbl}`, `${lbl} に配置`, `${lbl}에 배치`)}
                  >
                    {lbl}
                  </button>
                ))}
                {measurePickEdge || measurePickPoints.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMeasurePickEdge(null)
                      measurePickEdgeRef.current = null
                      setMeasurePickPoints([])
                      measurePickPointsRef.current = []
                      setMeasureHover(null)
                      setMeasureFeedback(null)
                    }}
                    className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] hover:bg-white/30"
                  >
                    {tr('Chọn lại', 'Reset', '重选', 'やり直す', '다시 선택')}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setMeasurePickingPlane(false)
                    if (!stateRef.current.measureTool) setTool('orbit')
                  }}
                  className="rounded-full p-0.5 text-white/70 hover:bg-white/15 hover:text-white"
                  aria-label={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}

          {/* CAD 3D Dimension guidance pill (giống hệt thanh hướng dẫn Đo của bảng phẳng 2D) */}
          {tool === 'dim' && dimTool ? (
            <div className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-black/82 px-3 py-1.5 text-[11px] text-white shadow-lg">
              <span className={cn('font-medium', dimFeedback?.tone === 'err' ? 'text-rose-300' : 'text-white')}>
                {(() => {
                  if (dimFeedback) return dimFeedback.text
                  const label = DIM3D_LABEL[dimTool]
                  const name = tr(label.vi, label.en, label.zh, label.ja, label.ko)
                  const ask = (vi: string, en: string, zh: string, ja: string, ko: string) => `${name} · ${tr(vi, en, zh, ja, ko)}`
                  const place = ask('đặt đường kích thước', 'place the dimension line', '放置尺寸线', '寸法線の位置', '치수선 위치')
                  if (dimTool === 'angular') {
                    if (!dimLine) return ask('bấm đường thẳng thứ nhất', 'pick the first line', '点第一条直线', '1本目の直線をクリック', '첫 직선을 누르세요')
                    if (!dimLine2) return ask('bấm đường thẳng thứ hai', 'pick the second line', '点第二条直线', '2本目の直線をクリック', '둘째 직선을 누르세요')
                    return place
                  }
                  if (dimTool === 'radius' || dimTool === 'diameter' || dimTool === 'jogged' || dimTool === 'arc') {
                    return dimCircle ? place : ask('bấm đường tròn', 'pick the circle', '点圆', '円をクリック', '원을 누르세요')
                  }
                  if (dimTool === 'linear' || dimTool === 'aligned' || dimTool === 'quick') {
                    if (dimLine) return place
                    if (dimPicks.length === 1) return ask('bấm điểm tiếp theo', 'pick the next point', '点下一个点', '次の点をクリック', '다음 점을 누르세요')
                    if (dimPicks.length === 2) return place
                    return ask('bấm đường thẳng (hoặc 2 đỉnh)', 'pick a line (or 2 vertices)', '点直线（或两点）', '直線（または2頂点）をクリック', '직선(또는 2꼭짓점) 클릭')
                  }
                  if (dimTool === 'ordinate') {
                    return dimPoint ? place : ask('bấm điểm có sẵn', 'pick an existing point', '点已有的点', '既存の点をクリック', '있는 점을 누르세요')
                  }
                  if (dimTool === 'continue' || dimTool === 'baseline') {
                    return dimChain
                      ? ask('bấm điểm đo tiếp', 'pick the next measured point', '点下一个测量点', '次の測定点をクリック', '다음 측정점을 누르세요')
                      : ask('bấm kích thước có sẵn', 'pick an existing dimension', '点已有尺寸', '既存の寸法をクリック', '있는 치수를 누르세요')
                  }
                  return place
                })()}
              </span>
              {dimLine || dimLine2 || dimCircle || dimPoint || dimPicks.length > 0 || dimChain ? (
                <button
                  type="button"
                  onClick={() => {
                    clearDimPicks()
                    setDimChain(null)
                  }}
                  className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] hover:bg-white/30"
                >
                  {tr('Chọn lại', 'Reset', '重选', 'やり直す', '다시 선택')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  clearDim()
                  setTool('orbit')
                }}
                className="rounded-full p-0.5 text-white/70 hover:bg-white/15 hover:text-white"
                aria-label={tr('Đóng công cụ đo', 'Close dimension tool', '关闭标注', '寸法を閉じる', '치수 닫기')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Selected coordinate system bar (triggered by clicking Ox / Oy / Oz rays) */}
          {selectedFrame ? (
            <div className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-orange-300 bg-white/95 px-3 py-1 text-[11px] text-slate-800 shadow-lg backdrop-blur-sm">
              <span className="inline-flex items-center gap-1 font-bold text-orange-700">
                <span className="h-2 w-2 rounded-full bg-orange-500" />
                {tr(
                  `Đang chọn hệ trục ${space3DFrameAxisLabels(selectedFrame.label).full}`,
                  `Selected axes ${space3DFrameAxisLabels(selectedFrame.label).full}`,
                  `已选坐标系 ${space3DFrameAxisLabels(selectedFrame.label).full}`,
                  `座標系 ${space3DFrameAxisLabels(selectedFrame.label).full} を選択中`,
                  `좌표계 ${space3DFrameAxisLabels(selectedFrame.label).full} 선택됨`,
                )}
              </span>
              {(frameItemCounts.get(selectedFrame.id)?.total ?? 0) > 0 ? (
                <span className="rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold text-orange-800">
                  {frameItemCounts.get(selectedFrame.id)?.total} {tr('đối tượng', 'items', '项', '個', '개')}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => deleteFrame(selectedFrame.id)}
                className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10.5px] font-bold text-white shadow-sm hover:bg-rose-500"
                title={tr('Xoá hoàn toàn hệ trục này cùng mọi hình vẽ bên trong (Delete)', 'Delete this coordinate system and all its objects (Delete)', '彻底删除此坐标系及其内容', 'この座標系と中身をすべて削除', '이 좌표계와 내부 객체 모두 삭제')}
              >
                <Trash2 className="h-3 w-3" />
                {tr('Xoá hệ trục', 'Delete axes', '删除坐标系', '座標系を削除', '좌표계 삭제')}
              </button>
              <button
                type="button"
                onClick={() => setSelectedFrameId(null)}
                className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={tr('Bỏ chọn hệ trục', 'Deselect axes', '取消选择', '選択解除', '선택 해제')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Plane color & opacity bar whenever a 3D plane (polygon3d / planeEq3d) is selected */}
          {selectedPlane ? (
            <div
              className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-orange-300/90 bg-white/95 px-2.5 py-1.5 text-[11px] text-slate-800 shadow-lg backdrop-blur-sm"
              onWheel={(e) => e.stopPropagation()}
            >
              <span className="inline-flex items-center gap-1 font-bold text-orange-700">
                <Palette className="h-3.5 w-3.5" />
                {selectedPlane.label
                  ? tr(`Màu mặt phẳng ${selectedPlane.label}`, `Plane ${selectedPlane.label} color`, `平面 ${selectedPlane.label} 颜色`, `平面 ${selectedPlane.label} の色`, `평면 ${selectedPlane.label} 색상`)
                  : tr('Màu mặt phẳng', 'Plane color', '平面颜色', '平面の色', '평면 색상')}
              </span>
              {lastPlaneMeta && lastPlaneMeta.id === selectedPlane.id ? (
                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700">
                  {lastPlaneMeta.relation === 'parallel'
                    ? tr('2 cạnh song song', '2 parallel', '两条平行', '平行2辺', '평행 2변')
                    : tr('2 cạnh cắt nhau', '2 intersecting', '两条相交', '交差2辺', '교차 2변')}
                </span>
              ) : null}
              <div className="flex flex-wrap items-center gap-1">
                {PLANE_COLOR_SWATCHES.map((sw) => {
                  const activeCol = (selectedPlane.kind === 'polygon3d' ? selectedPlane.fill : selectedPlane.color).toLowerCase() === sw.hex.toLowerCase()
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.label}
                      aria-label={sw.label}
                      onClick={() => updateSelectedPlaneStyle({ color: sw.hex })}
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full border transition-transform hover:scale-110',
                        activeCol ? 'scale-110 border-slate-900 ring-2 ring-orange-400' : 'border-slate-300',
                      )}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {activeCol ? <Check className="h-3 w-3 text-white drop-shadow" /> : null}
                    </button>
                  )
                })}
                <label
                  title={tr('Chọn màu tuỳ ý cho mặt phẳng', 'Pick custom plane color', '自定义平面颜色', '任意の色を選択', '사용자 지정 색상')}
                  className="relative flex h-5 w-5 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-gradient-to-tr from-rose-500 via-amber-400 to-sky-500 shadow-inner hover:scale-110"
                >
                  <input
                    type="color"
                    value={selectedPlane.kind === 'polygon3d' ? selectedPlane.fill : selectedPlane.color}
                    onChange={(e) => updateSelectedPlaneStyle({ color: e.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
              <label className="ml-0.5 flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                <span>{tr('Độ mờ', 'Opacity', '透明度', '不透明度', '불투명도')}</span>
                <input
                  type="range"
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={selectedPlane.opacity}
                  onChange={(e) => updateSelectedPlaneStyle({ opacity: Number(e.target.value) })}
                  className="h-1.5 w-16 cursor-pointer accent-orange-500"
                />
                <span className="w-7 font-mono text-[10px] font-bold text-slate-800">{Math.round(selectedPlane.opacity * 100)}%</span>
              </label>
              <button
                type="button"
                onClick={deleteSelected}
                className="rounded-md p-1 text-rose-600 hover:bg-rose-50"
                title={tr('Xoá mặt phẳng này', 'Delete this plane', '删除该平面', 'この平面を削除', '이 평면 삭제')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title={tr('Đóng thanh chọn màu mặt phẳng', 'Close plane color bar', '关闭', '閉じる', '닫기')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Quick bar when an existing 3D segment / vector is selected */}
          {selectedSegment && !selectedPlane && tool !== 'extend' ? (
            <div className="mx-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 px-2.5 py-1.5 text-[11px] text-slate-800 shadow-lg backdrop-blur">
              <span className="font-bold text-slate-700">
                {selectedSegment.kind === 'segment3d'
                  ? selectedSegment.labelA && selectedSegment.labelB
                    ? `${selectedSegment.labelA}${selectedSegment.labelB}`
                    : tr('Đoạn thẳng 3D', '3D Segment', '三维线段', '3D線分', '3D 선분')
                  : selectedSegment.label || tr('Vector 3D', '3D Vector', '三维向量', '3Dベクトル', '3D 벡터')}
              </span>
              <button
                type="button"
                onClick={startExtendFromSelectedSegment}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
              >
                {tr('Kéo dài đường này', 'Extend line', '延长此直线', 'この直線を延長', '이 직선 연장')}
              </button>
              {selectedSegment.kind === 'segment3d' ? (
                <button
                  type="button"
                  onClick={toggleSelectedSegmentDashed}
                  className="rounded-lg border border-slate-300 bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  {selectedSegment.lineStyle === 'dashed'
                    ? tr('Đổi nét liền', 'Make solid', '改为实线', '実線にする', '실선으로')
                    : tr('Đổi nét đứt', 'Make dashed', '改为虚线', '破線にする', '점선으로')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={deleteSelected}
                className="rounded-md p-1 text-rose-600 hover:bg-rose-50"
                title={tr('Xoá đối tượng này', 'Delete selected', '删除', '削除', '삭제')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Contextual guidance chip for 3D line extension tool */}
          {tool === 'extend' ? (
            <div className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-black/82 px-2.5 py-1 text-[11px] text-white shadow">
              {extendEdge ? (
                <>
                  <span className="font-semibold text-amber-300">
                    {extendEdge.label
                      ? tr(`Kéo dài ${extendEdge.label}`, `Extending ${extendEdge.label}`, `延长 ${extendEdge.label}`, `${extendEdge.label} を延長`, `${extendEdge.label} 연장`)
                      : tr('Đang kéo dài đường thẳng', 'Extending line', '正在延长直线', '直線を延長中', '직선 연장 중')}
                  </span>
                  <span className="text-slate-300">
                    {tr('· Kéo/bấm ra ngoài 2 đầu (tự bắt giao điểm)', '· Drag/click past either end (auto-snaps intersections)', '· 向两端拖动或点击（自动吸附交点）', '· 両端の外側へドラッグ/クリック（交点自動スナップ）', '· 양 끝 바깥쪽으로 드래그/클릭 (교점 자동 스냅)')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExtendDashed((v) => !v)}
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors',
                      extendDashed ? 'bg-amber-500/30 text-amber-200 hover:bg-amber-500/40' : 'bg-white/15 text-white hover:bg-white/25',
                    )}
                  >
                    {extendDashed
                      ? tr('Nét đứt', 'Dashed', '虚线', '破線', '점선')
                      : tr('Nét liền', 'Solid', '实线', '実線', '실선')}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickExtension('a')}
                    className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/25"
                    title={tr('Kéo dài nhanh thêm phía đầu A', 'Quick extend past A', '向A端快速延长', 'A側へクイック延長', 'A쪽 빠른 연장')}
                  >
                    {tr('+ Đầu A', '+ End A', '+ A端', '+ A側', '+ A쪽')}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickExtension('b')}
                    className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/25"
                    title={tr('Kéo dài nhanh thêm phía đầu B', 'Quick extend past B', '向B端快速延长', 'B側へクイック延長', 'B쪽 빠른 연장')}
                  >
                    {tr('+ Đầu B', '+ End B', '+ B端', '+ B側', '+ B쪽')}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickExtension('both')}
                    className="rounded-full bg-sky-500/80 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-sky-400"
                    title={tr('Kéo dài nhanh cả 2 đầu đường thẳng', 'Quick extend both ends', '两端同时延长', '両端を延長', '양쪽 연장')}
                  >
                    {tr('+ 2 đầu', '+ Both', '+ 两端', '+ 両端', '+ 양쪽')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExtendEdge(null)
                      extendEdgeRef.current = null
                      setDraft(null)
                      setSnapPreview(null)
                    }}
                    className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] hover:bg-white/25"
                  >
                    {tr('Đổi đường', 'Switch line', '换线', '線を変更', '선 변경')}
                  </button>
                </>
              ) : (
                <span className="px-1 font-medium text-white">
                  {extendHoverEdge
                    ? tr(
                        `Bấm hoặc kéo từ ${extendHoverEdge.label || 'đường thẳng này'} để kéo dài đúng phương 3D`,
                        `Click or drag from ${extendHoverEdge.label || 'this line'} to extend in 3D`,
                        `点击或拖动 ${extendHoverEdge.label || '此直线'} 以沿原方向延长`,
                        `${extendHoverEdge.label || 'この直線'} をクリック/ドラッグして3D延長`,
                        `${extendHoverEdge.label || '이 직선'}을(를) 클릭/드래그하여 3D 연장`,
                      )
                    : tr(
                        'Bấm hoặc kéo từ một đoạn thẳng / cạnh có sẵn để vẽ đường kéo dài đúng phương 3D',
                        'Click or drag from any existing 3D segment or edge to draw its extension line',
                        '点击或拖动已有三维线段/边以绘制延长线',
                        '既存の3D線分・辺をクリック/ドラッグして延長線を描画',
                        '기존 3D 선분이나 모서리를 클릭/드래그하여 연장선 그리기',
                      )}
                </span>
              )}
            </div>
          ) : null}

          {/* Quick chip right after 3D pen recognizes a straight line */}
          {lastAutoStraight && !selectedPlane && !selectedSegment && tool !== 'extend' ? (
            <div className="mx-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1 text-[11px] text-white shadow">
              <span className="font-semibold text-sky-300">
                {tr(
                  `Đã nhận diện đoạn thẳng (d = ${lastAutoStraight.length.toFixed(2)})`,
                  `Recognized straight line (d = ${lastAutoStraight.length.toFixed(2)})`,
                  `已识别直线 (d = ${lastAutoStraight.length.toFixed(2)})`,
                  `直線を認識 (d = ${lastAutoStraight.length.toFixed(2)})`,
                  `직선 인식됨 (d = ${lastAutoStraight.length.toFixed(2)})`,
                )}
              </span>
              <button
                type="button"
                onClick={toggleAutoStraightDashed}
                className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/25"
              >
                {lastAutoStraight.dashed
                  ? tr('Đổi nét liền', 'Make solid', '改为实线', '実線にする', '실선으로')
                  : tr('Đổi nét đứt', 'Make dashed', '改为虚线', '破線にする', '점선으로')}
              </button>
              <button
                type="button"
                onClick={revertAutoStraightToStroke}
                className="rounded-full bg-amber-500/85 px-2 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-amber-400"
              >
                {tr('Giữ nét tay', 'Keep freehand', '保留手绘', '手描きに戻す', '손글씨 유지')}
              </button>
              <button
                type="button"
                onClick={() => setLastAutoStraight(null)}
                className="rounded-full p-0.5 text-white/70 hover:bg-white/15 hover:text-white"
                aria-label={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : null}

          {/* Contextual guidance chip for 3D plane selection (2 edges or 3+ vertices) or snap preview */}
          {tool === 'polygon' ? (
            <div className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-black/82 px-2.5 py-1 text-[11px] text-white shadow">
              <div className="flex items-center rounded-full bg-white/10 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlanePickMode('two-edges')
                    setPolyPts([])
                    polyPtsRef.current = []
                    setDraft(null)
                  }}
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors',
                    planePickMode === 'two-edges' ? 'bg-sky-500 text-white' : 'text-slate-200 hover:bg-white/10',
                  )}
                >
                  {tr('Chọn 2 cạnh', '2 Edges', '选两条边', '2辺を選択', '2개 모서리')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlanePickMode('vertices')
                    setPickedEdge1(null)
                    pickedEdge1Ref.current = null
                    setHoverEdge(null)
                    setPlanePickFeedback(null)
                  }}
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors',
                    planePickMode === 'vertices' ? 'bg-sky-500 text-white' : 'text-slate-200 hover:bg-white/10',
                  )}
                >
                  {tr('Chấm 3+ đỉnh', '3+ Vertices', '点3+顶点', '3頂点以上', '3+ 꼭짓점')}
                </button>
              </div>

              {planePickMode === 'two-edges' ? (
                <>
                  <span className={cn(
                    'px-1 font-medium',
                    livePlaneCandidate && !livePlaneCandidate.ok
                      ? 'text-rose-300'
                      : livePlaneCandidate?.ok
                        ? 'text-emerald-300'
                        : planePickFeedback?.tone === 'err'
                          ? 'text-rose-300'
                          : planePickFeedback?.tone === 'ok'
                            ? 'text-emerald-300'
                            : 'text-white',
                  )}>
                    {livePlaneCandidate
                      ? livePlaneCandidate.ok
                        ? livePlaneCandidate.relation === 'parallel'
                          ? tr(`2 đường thẳng song song → ${livePlaneCandidate.label} (bấm để tạo)`, `2 parallel lines → ${livePlaneCandidate.label} (click to create)`, `两条平行线 → ${livePlaneCandidate.label}（点击创建）`, `平行な2直線 → ${livePlaneCandidate.label}（クリックで作成）`, `평행 2직선 → ${livePlaneCandidate.label} (클릭)`)
                          : tr(`2 cạnh cắt nhau → ${livePlaneCandidate.label} (bấm để tạo)`, `2 intersecting edges → ${livePlaneCandidate.label} (click to create)`, `两条相交边 → ${livePlaneCandidate.label}（点击创建）`, `交わる2辺 → ${livePlaneCandidate.label}（クリックで作成）`, `교차 2변 → ${livePlaneCandidate.label} (클릭)`)
                        : livePlaneCandidate.reason === 'skew'
                          ? tr('Hai đường thẳng chéo nhau (không đồng phẳng)', 'Skew lines (non-coplanar)', '两条直线异面（不共面）', 'ねじれの位置（同一平面上になし）', '꼬인 위치 (동일 평면 아님)')
                          : tr('Hai đường thẳng trùng nhau', 'Collinear lines', '两条直线重合', '同一直線上', '일치하는 직선')
                      : pickedEdge1
                        ? tr(
                            `Đã chọn cạnh 1${pickedEdge1.label ? ` (${pickedEdge1.label})` : ''} · Bấm cạnh 2 cắt nhau hoặc song song`,
                            `Edge 1${pickedEdge1.label ? ` (${pickedEdge1.label})` : ''} picked · Click an intersecting or parallel edge`,
                            `已选边1${pickedEdge1.label ? ` (${pickedEdge1.label})` : ''} · 请点相交或平行边`,
                            `辺1${pickedEdge1.label ? ` (${pickedEdge1.label})` : ''}選択済 · 交わる/平行な辺を選択`,
                            `1번 변${pickedEdge1.label ? ` (${pickedEdge1.label})` : ''} 선택 · 교차/평행한 2번 변 선택`,
                          )
                        : planePickFeedback
                          ? planePickFeedback.text
                          : tr(
                              'Bấm chọn 2 cạnh cắt nhau hoặc 2 đường thẳng song song để tự xác định mặt phẳng',
                              'Click 2 intersecting or parallel edges/lines to auto-create their plane',
                              '点击两条相交边或两条平行线以自动确定平面',
                              '交わる2辺または平行な2直線をクリックして平面を決定',
                              '교차하는 2변 또는 평행한 2직선을 클릭해 평면 결정',
                            )}
                  </span>
                  {pickedEdge1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPickedEdge1(null)
                        pickedEdge1Ref.current = null
                        setPlanePickFeedback(null)
                      }}
                      className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] hover:bg-white/30"
                    >
                      {tr('Chọn lại', 'Reset', '重选', 'やり直す', '다시 선택')}
                    </button>
                  ) : null}
                </>
              ) : (
                <>
                  <span>
                    {polyPts.length < 3
                      ? tr(`Chấm các đỉnh thiết diện / mặt phẳng (${polyPts.length}/3+)`, `Pick section vertices (${polyPts.length}/3+)`, `点选截面顶点 (${polyPts.length}/3+)`, `断面の頂点を選択 (${polyPts.length}/3+)`, `단면 꼭짓점 선택 (${polyPts.length}/3+)`)
                      : tr(`Đã chấm ${polyPts.length} đỉnh · Bấm Xong để tô mặt phẳng`, `${polyPts.length} vertices · Click Done`, `已选 ${polyPts.length} 点 · 点完成`, `${polyPts.length}点選択 · 完了を押す`, `${polyPts.length}개 선택 · 완료`)}
                  </span>
                  {polyPts.length >= 3 ? (
                    <button type="button" onClick={finishPolygon} className="rounded-full bg-sky-500 px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-sky-400">
                      {tr('Xong', 'Done', '完成', '完了', '완료')}
                    </button>
                  ) : null}
                  {polyPts.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPolyPts([])
                        polyPtsRef.current = []
                        setDraft(null)
                      }}
                      className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]"
                    >
                      {tr('Huỷ', 'Cancel', '取消', '取消', '취소')}
                    </button>
                  ) : null}
                </>
              )}
            </div>
          ) : snapPreview ? (
            <p className="mx-auto rounded-full bg-sky-700/90 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
              {snapPreview.label ? `${snapPreview.label} ` : ''}
              {formatCoord3D(snapPreview.pos)}
            </p>
          ) : null}

          <div className="relative min-w-0">
            {/* Popover Sheets (Khối 3D / Đồ thị 3D / Thí nghiệm 3D / Màu) */}
            {openMenu === 'solid'
              ? placeSheet(
                  tr('Chèn khối Hình học Không gian 3D', 'Insert 3D Solid', '插入三维立体', '3D立体を挿入', '3D 입체 도형 넣기'),
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5 max-sm:grid-cols-2">
                      {SPACE3D_SOLIDS_META.map((item) => (
                        <button
                          key={item.kind}
                          type="button"
                          onClick={() => {
                            setSolidPick(item.kind)
                            setSolidA(String(item.defaultA))
                            setSolidB(String(item.defaultB))
                            setSolidH(String(item.defaultH))
                          }}
                          onDoubleClick={() => insertSolid(item.kind, false)}
                          className={cn(
                            'rounded-lg border px-2 py-1.5 text-left transition-colors',
                            solidPick === item.kind
                              ? 'border-sky-600 bg-sky-50 text-sky-950'
                              : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50',
                          )}
                        >
                          <p className="text-[11px] font-bold leading-tight">{say(tr, item.label)}</p>
                          <p className="mt-0.5 font-mono text-[9.5px] text-slate-500">{item.formula}</p>
                        </button>
                      ))}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="flex flex-wrap items-end gap-2">
                        {activeMeta.fields.map((f) => {
                          const val = f.key === 'a' ? solidA : f.key === 'b' ? solidB : solidH
                          const setVal = f.key === 'a' ? setSolidA : f.key === 'b' ? setSolidB : setSolidH
                          return (
                            <label key={f.key} className="min-w-[82px] flex-1 text-[11px] font-semibold text-slate-700">
                              {say(tr, f.label)}
                              <input
                                type="number"
                                step="0.2"
                                min="0.5"
                                max="10"
                                value={val}
                                onChange={(e) => setVal(e.target.value)}
                                className="mt-0.5 h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-[12px] max-md:text-[16px]"
                              />
                            </label>
                          )
                        })}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-700">
                          <label className="flex items-center gap-1">
                            <input type="checkbox" checked={solidShowLabels} onChange={(e) => setSolidShowLabels(e.target.checked)} />
                            {tr('Hiện tên đỉnh', 'Vertex labels', '显示顶点名', '頂点名表示', '꼭짓점 표시')}
                          </label>
                          <label className="flex items-center gap-1">
                            <input type="checkbox" checked={solidWireframe} onChange={(e) => setSolidWireframe(e.target.checked)} />
                            {tr('Chỉ khung dây', 'Wireframe', '仅线框', '線枠のみ', '와이어프레임')}
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => insertSolid(solidPick, true)}
                          className="rounded-lg bg-sky-600 px-3 py-1.5 text-[12px] font-bold text-white hover:bg-sky-500"
                        >
                          {tr('Đặt vào không gian 3D', 'Place in 3D', '放入三维空间', '3D空間に配置', '3D 공간에 놓기')}
                        </button>
                      </div>
                    </div>
                  </div>,
                )
              : null}

            {openMenu === 'graph'
              ? placeSheet(
                  tr('Đồ thị & Biểu diễn trong không gian Oxyz', '3D Graphs & Equations in Oxyz', '空间图像与方程 Oxyz', '3Dグラフ・方程式 Oxyz', 'Oxyz 3D 그래프·방정식'),
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-4 gap-1">
                      {([
                        ['surface', 'z = f(x,y)'],
                        ['plane', tr('Mặt phẳng', 'Plane', '平面', '平面', '평면')],
                        ['sphere', tr('Mặt cầu', 'Sphere', '球面', '球面', '구면')],
                        ['curve', tr('Đường/Vec', 'Curve/Vec', '曲线/向量', '曲線/Vec', '곡선/벡터')],
                      ] as [Graph3DTab, string][]).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setGraphTab(id)
                            setGraphError('')
                          }}
                          className={cn(
                            'rounded-lg px-2 py-1.5 text-[11px] font-bold',
                            graphTab === id ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {graphTab === 'surface' ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-1">
                          {SURFACE_PRESETS.map((pr) => (
                            <button
                              key={pr.label}
                              type="button"
                              onClick={() => {
                                setSurfExpr(pr.expr)
                                setSurfSpan(String(pr.span))
                              }}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-left text-[10.5px] font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50"
                            >
                              {pr.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <label className="flex-1 text-[11px] font-semibold">
                            z = f(x, y)
                            <input
                              value={surfExpr}
                              onChange={(e) => setSurfExpr(e.target.value)}
                              className="mt-0.5 h-8 w-full rounded-md border border-slate-300 px-2 font-mono text-[12px] max-md:text-[16px]"
                              placeholder="x^2 + y^2"
                            />
                          </label>
                          <label className="w-20 text-[11px] font-semibold">
                            {tr('Biên độ', 'Span', '范围', '範囲', '범위')}
                            <input
                              type="number"
                              step="0.2"
                              value={surfSpan}
                              onChange={(e) => setSurfSpan(e.target.value)}
                              className="mt-0.5 h-8 w-full rounded-md border border-slate-300 px-2 text-[12px] max-md:text-[16px]"
                            />
                          </label>
                        </div>
                      </div>
                    ) : null}

                    {graphTab === 'plane' ? (
                      <div className="space-y-2">
                        <p className="text-[11px] text-slate-600">
                          {tr('Phương trình tổng quát mặt phẳng ax + by + cz + d = 0 (tự vẽ vectơ pháp tuyến n)', 'General plane ax + by + cz + d = 0 with normal vector n', '平面方程 ax+by+cz+d=0', '平面の方程式 ax+by+cz+d=0', '평면 방정식 ax+by+cz+d=0')}
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            ['a', planeA, setPlaneA],
                            ['b', planeB, setPlaneB],
                            ['c', planeC, setPlaneC],
                            ['d', planeD, setPlaneD],
                          ].map(([lbl, val, setVal]) => (
                            <label key={lbl as string} className="text-[11px] font-semibold">
                              {lbl as string}
                              <input
                                type="number"
                                step="0.5"
                                value={val as string}
                                onChange={(e) => (setVal as (s: string) => void)(e.target.value)}
                                className="mt-0.5 h-8 w-full rounded-md border border-slate-300 px-2 text-[12px] max-md:text-[16px]"
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {graphTab === 'sphere' ? (
                      <div className="space-y-2">
                        <p className="text-[11px] text-slate-600">
                          {tr('Mặt cầu (x - a)² + (y - b)² + (z - c)² = R²', 'Sphere (x - a)² + (y - b)² + (z - c)² = R²', '球面方程', '球面の方程式', '구 방정식')}
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            ['Tâm x', sphX, setSphX],
                            ['Tâm y', sphY, setSphY],
                            ['Tâm z', sphZ, setSphZ],
                            ['Bán kính R', sphR, setSphR],
                          ].map(([lbl, val, setVal]) => (
                            <label key={lbl as string} className="text-[11px] font-semibold">
                              {lbl as string}
                              <input
                                type="number"
                                step="0.5"
                                value={val as string}
                                onChange={(e) => (setVal as (s: string) => void)(e.target.value)}
                                className="mt-0.5 h-8 w-full rounded-md border border-slate-300 px-2 text-[12px] max-md:text-[16px]"
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {graphTab === 'curve' ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-1">
                          {CURVE_PRESETS.map((pr) => (
                            <button
                              key={pr.label}
                              type="button"
                              onClick={() => {
                                setCurveX(pr.x)
                                setCurveY(pr.y)
                                setCurveZ(pr.z)
                                setCurveTMin(String(pr.tMin))
                                setCurveTMax(String(pr.tMax))
                              }}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-left text-[10.5px] font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50"
                            >
                              {pr.label}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            ['x(t)', curveX, setCurveX],
                            ['y(t)', curveY, setCurveY],
                            ['z(t)', curveZ, setCurveZ],
                          ].map(([lbl, val, setVal]) => (
                            <label key={lbl as string} className="text-[11px] font-semibold">
                              {lbl as string}
                              <input
                                value={val as string}
                                onChange={(e) => (setVal as (s: string) => void)(e.target.value)}
                                className="mt-0.5 h-8 w-full rounded-md border border-slate-300 px-1.5 font-mono text-[11px] max-md:text-[16px]"
                              />
                            </label>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="text-[11px] font-semibold">
                            t min
                            <input
                              type="number"
                              step="0.5"
                              value={curveTMin}
                              onChange={(e) => setCurveTMin(e.target.value)}
                              className="mt-0.5 h-8 w-full rounded-md border border-slate-300 px-2 text-[12px] max-md:text-[16px]"
                            />
                          </label>
                          <label className="text-[11px] font-semibold">
                            t max
                            <input
                              type="number"
                              step="0.5"
                              value={curveTMax}
                              onChange={(e) => setCurveTMax(e.target.value)}
                              className="mt-0.5 h-8 w-full rounded-md border border-slate-300 px-2 text-[12px] max-md:text-[16px]"
                            />
                          </label>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                          <p className="mb-1 text-[10.5px] font-bold text-slate-700">
                            {tr('Hoặc chèn nhanh Vector 3D u = (x; y; z)', 'Or quick 3D Vector u = (x; y; z)', '或快速插入向量', 'または3Dベクトル挿入', '또는 3D 벡터 삽입')}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <input type="number" step="0.5" value={vecX} onChange={(e) => setVecX(e.target.value)} className="h-7 w-16 rounded border border-slate-300 bg-white px-1.5 text-[12px] max-md:text-[16px]" placeholder="x" />
                            <input type="number" step="0.5" value={vecY} onChange={(e) => setVecY(e.target.value)} className="h-7 w-16 rounded border border-slate-300 bg-white px-1.5 text-[12px] max-md:text-[16px]" placeholder="y" />
                            <input type="number" step="0.5" value={vecZ} onChange={(e) => setVecZ(e.target.value)} className="h-7 w-16 rounded border border-slate-300 bg-white px-1.5 text-[12px] max-md:text-[16px]" placeholder="z" />
                            <button
                              type="button"
                              onClick={insertVectorByCoords}
                              className="ml-auto rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                            >
                              {tr('+ Vector', '+ Vector', '+ 向量', '+ ベクトル', '+ 벡터')}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {graphError ? <p className="text-[11px] font-medium text-rose-600">{graphError}</p> : null}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={insertGraph3D}
                        className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-[12px] font-bold text-white hover:bg-sky-500"
                      >
                        {tr('Vẽ vào không gian 3D', 'Plot in 3D Space', '绘制到三维空间', '3D空間に描画', '3D 공간에 그리기')}
                      </button>
                    </div>
                  </div>,
                )
              : null}

            {openMenu === 'experiment'
              ? placeSheet(
                  tr('Kho Thí nghiệm & Mô phỏng Không gian 3D', '3D Experiments & Simulations', '三维实验与仿真库', '3D実験・シミュレーション', '3D 실험·시뮬레이션'),
                  <div className="space-y-2">
                    <div className="sticky -top-2.5 z-10 -mx-2.5 -mt-2.5 space-y-1.5 border-b border-slate-100 bg-white/95 px-2.5 pb-2 pt-2.5 backdrop-blur-sm">
                      <div className="grid grid-cols-4 gap-1">
                        {SPACE3D_EXPERIMENT_SUBJECTS.map((sub) => {
                          const active = sub.id === expSubject && !normExpQuery
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                setExpSubject(sub.id)
                                setExpQuery('')
                              }}
                              className={cn(
                                'rounded-lg px-1.5 py-1.5 text-[11px] font-bold leading-tight transition-colors max-md:min-h-10',
                                active ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                              )}
                              style={active ? { backgroundColor: sub.color } : undefined}
                            >
                              {say(tr, sub.label)}
                            </button>
                          )
                        })}
                      </div>
                      {band && onScope ? (
                        <div className="grid grid-cols-3 gap-1">
                          {([
                            ['band', tr('Lớp này', 'This grade', '本年级', 'この学年', '이 학년')],
                            ['stage', tr('Cả cấp', 'This stage', '本学段', 'この段階', '이 단계')],
                            ['all', tr('Tất cả', 'All', '全部', 'すべて', '전체')],
                          ] as const).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onScope(id)}
                              className={cn(
                                'rounded-md border py-1 text-[11px] font-semibold max-md:min-h-9',
                                scope === id
                                  ? 'border-sky-600 bg-sky-50 text-sky-800'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                              )}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      <div className="relative flex items-center">
                        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden />
                        <input
                          type="search"
                          value={expQuery}
                          onChange={(e) => setExpQuery(e.target.value)}
                          placeholder={tr('Tìm mô hình 3D (conic, tế bào, lập phương…)…', 'Search 3D models…', '搜索3D模型…', '3Dモデルを検索…', '3D 모델 검색…')}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-8 text-[12px] text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none max-md:h-10 max-md:text-[16px]"
                        />
                        {expQuery ? (
                          <button
                            type="button"
                            onClick={() => setExpQuery('')}
                            aria-label={tr('Xoá tìm kiếm', 'Clear search', '清除搜索', '検索をクリア', '검색 지우기')}
                            className="absolute right-1 flex min-h-7 min-w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    {filteredExperiments.length ? (
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {filteredExperiments.map((exp) => {
                          const isActive = allExperiments.some((item) => item.experimentId === exp.id)
                          const badge = figureStageBadgeLabel(exp.grades)
                          return (
                            <button
                              key={exp.id}
                              type="button"
                              onClick={() => requestInsertExperiment(exp.id)}
                              className={cn(
                                'flex min-h-[60px] flex-col rounded-xl border p-2.5 text-left transition-colors active:bg-sky-100',
                                isActive
                                  ? 'border-sky-600 bg-sky-50 ring-1 ring-sky-300'
                                  : 'border-slate-200 bg-white hover:border-sky-300 hover:bg-sky-50/50',
                              )}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <span className="text-[11.5px] font-bold leading-snug text-slate-900">{say(tr, exp.label)}</span>
                                <span className="flex shrink-0 items-center gap-1">
                                  {badge ? (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                                      {say(tr, badge)}
                                    </span>
                                  ) : null}
                                  {exp.animated ? (
                                    <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                                      3D Live
                                    </span>
                                  ) : null}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[10.5px] leading-snug text-slate-600">{say(tr, exp.summary)}</p>
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
                        <p className="text-[12px] text-slate-500">
                          {normExpQuery
                            ? tr('Không tìm thấy thí nghiệm 3D phù hợp.', 'No matching 3D experiments.', '未找到匹配的3D实验。', '一致する3D実験が見つかりません。', '일치하는 3D 실험이 없습니다.')
                            : tr('Lớp này chưa có mô hình 3D ở mục đang chọn.', 'No 3D models for this grade in this tab.', '本年级该分类暂无3D模型。', 'この学年の該当タブにはまだありません。', '이 학년의 해당 탭에는 모델이 없습니다.')}
                        </p>
                        {(allScopeExpMatches > 0 || allScopeSubjectTotal > 0) && onScope ? (
                          <button
                            type="button"
                            onClick={() => onScope('all')}
                            className="rounded-lg bg-sky-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-sky-500"
                          >
                            {normExpQuery
                              ? tr(
                                  `Xem Tất cả các cấp (${allScopeExpMatches} mô hình 3D)`,
                                  `Search all grades (${allScopeExpMatches})`,
                                  `搜索全部学段 (${allScopeExpMatches})`,
                                  `全学年で検索 (${allScopeExpMatches})`,
                                  `전체 학년에서 검색 (${allScopeExpMatches})`,
                                )
                              : tr(
                                  `Xem Tất cả mô hình 3D mục này (${allScopeSubjectTotal})`,
                                  `View all in tab (${allScopeSubjectTotal})`,
                                  `查看全部 (${allScopeSubjectTotal})`,
                                  `すべて表示 (${allScopeSubjectTotal})`,
                                  `전체 보기 (${allScopeSubjectTotal})`,
                                )}
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>,
                )
              : null}

            {openMenu === 'ruler'
              ? visibleFrame.narrow
                ? placeSheet(
                    tr('Chọn thước', 'Rulers', '尺子', '定規', '자'),
                    <div className="space-y-0.5">
                      {SPACE3D_RULER_KINDS.map((id) => {
                        const label = RULER3D_LABEL[id]
                        const active = space3d.measureTool?.kind === id
                        return (
                          <button
                            key={id}
                            type="button"
                            className={cn('flex w-full items-center rounded-lg px-2 py-2 text-left text-[13px] font-medium hover:bg-slate-100', active && 'bg-sky-50 text-sky-900')}
                            onClick={() => chooseRuler3D(id)}
                          >
                            <Ruler3DGlyph id={id} />
                            {tr(label.vi, label.en, label.zh, label.ja, label.ko)}
                          </button>
                        )
                      })}
                    </div>,
                  )
                : (
                    <div
                      className="absolute bottom-full left-1/2 z-40 mb-1.5 w-56 -translate-x-1/2 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1 text-slate-900 shadow-xl"
                      style={{ maxHeight: Math.max(160, Math.min(420, (boardBox.h || 600) - 72)) }}
                      onWheel={(e) => e.stopPropagation()}
                    >
                      <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {tr('Chọn thước', 'Rulers', '尺子', '定規', '자')}
                      </p>
                      {SPACE3D_RULER_KINDS.map((id) => {
                        const label = RULER3D_LABEL[id]
                        const active = space3d.measureTool?.kind === id
                        return (
                          <button
                            key={id}
                            type="button"
                            className={cn('flex w-full items-center rounded-lg px-2 py-1.5 text-left text-[12px] font-medium hover:bg-slate-100', active && 'bg-sky-50 text-sky-900')}
                            onClick={() => chooseRuler3D(id)}
                          >
                            <Ruler3DGlyph id={id} />
                            {tr(label.vi, label.en, label.zh, label.ja, label.ko)}
                          </button>
                        )
                      })}
                    </div>
                  )
              : null}

            {openMenu === 'dim'
              ? visibleFrame.narrow
                ? placeSheet(
                    tr('Công cụ đo', 'Dimensions', '标注', '寸法', '치수'),
                    <div className="space-y-0.5">
                      {SPACE3D_DIM_TOOLS.map((id) => {
                        const label = DIM3D_LABEL[id]
                        return (
                          <button
                            key={id}
                            type="button"
                            className={cn('flex w-full items-center rounded-lg px-2 py-2 text-left text-[13px] font-medium hover:bg-slate-100', dimTool === id && 'bg-sky-50 text-sky-900')}
                            onClick={() => chooseDim3D(id)}
                          >
                            <Dim3DGlyph id={id} />
                            {tr(label.vi, label.en, label.zh, label.ja, label.ko)}
                          </button>
                        )
                      })}
                    </div>,
                  )
                : (
                    <div
                      className="absolute bottom-full left-1/2 z-40 mb-1.5 w-56 -translate-x-1/2 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1 text-slate-900 shadow-xl"
                      style={{ maxHeight: Math.max(160, Math.min(420, (boardBox.h || 600) - 72)) }}
                      onWheel={(e) => e.stopPropagation()}
                    >
                      <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {tr('Công cụ đo', 'Dimensions', '标注', '寸法', '치수')}
                      </p>
                      {SPACE3D_DIM_TOOLS.map((id) => {
                        const label = DIM3D_LABEL[id]
                        return (
                          <button
                            key={id}
                            type="button"
                            className={cn('flex w-full items-center rounded-lg px-2 py-1.5 text-left text-[12px] font-medium hover:bg-slate-100', dimTool === id && 'bg-sky-50 text-sky-900')}
                            onClick={() => chooseDim3D(id)}
                          >
                            <Dim3DGlyph id={id} />
                            {tr(label.vi, label.en, label.zh, label.ja, label.ko)}
                          </button>
                        )
                      })}
                    </div>
                  )
              : null}

            {openMenu === 'color'
              ? placeSheet(
                  selectedPlane
                    ? tr('Chọn màu mặt phẳng đang chọn & nét vẽ 3D', 'Selected Plane & 3D Ink Color', '选择所选平面与3D颜色', '選択中の平面・3D線の色', '선택 평면·3D 색상')
                    : tr('Chọn màu nét vẽ 3D', '3D Ink Color', '选择3D颜色', '3D線の色', '3D 색상 선택'),
                  <div className="flex flex-wrap items-center gap-2">
                    {['#111827', '#0284c7', '#1d4ed8', '#dc2626', '#16a34a', '#10b981', '#d97706', '#f97316', '#7c3aed', '#ec4899'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setColor(c)
                          if (selectedPlane) updateSelectedPlaneStyle({ color: c })
                          setOpenMenu(null)
                        }}
                        className={cn(
                          'h-8 w-8 rounded-full border-2',
                          color === c ? 'border-sky-600 ring-2 ring-sky-300' : 'border-slate-300',
                        )}
                        style={{ backgroundColor: c }}
                        aria-label={c}
                      />
                    ))}
                  </div>,
                )
              : null}

            <div
              ref={dockScrollRef}
              className="mx-auto w-full max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-white/25 bg-black/80 text-white shadow-lg backdrop-blur-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <div
                ref={dockRowRef}
                className={cn(
                  'flex w-max flex-nowrap items-center gap-0.5 px-1.5 py-1 max-md:gap-1 max-md:px-1.5 max-md:py-1',
                  dockEdge.left || dockEdge.right ? 'justify-start' : 'mx-auto justify-center',
                )}
              >
                <button
                  type="button"
                  className={iconBtn(tool === 'orbit')}
                  title={tr('Xoay không gian 3D (hoặc kéo chuột phải)', 'Orbit 3D space', '旋转三维空间', '3D空間を回転', '3D 공간 회전')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('orbit') }}
                >
                  {glyph(<Orbit className="h-4 w-4" />)}
                  {cap(tr('Xoay', 'Orbit', '旋转', '回転', '회전'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(tool === 'pen')}
                  title={tr('Bút 3D — vẽ tay tự nhận diện đoạn thẳng & bám khít đỉnh/cạnh (giữ yên bút để nắn thẳng)', '3D Pen — auto straight-line recognition & vertex/edge snap (hold still to straighten)', '三维画笔（自动识别直线并吸附顶点/边）', '3Dペン（直線自動認識・頂点/辺スナップ）', '3D 펜 (직선 자동 인식·꼭짓점/모서리 스냅)')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('pen') }}
                >
                  {glyph(<PenLine className="h-4 w-4" />)}
                  {cap(tr('Bút 3D', 'Pen', '画笔', 'ペン', '펜'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(tool === 'segment')}
                  title={tr('Vẽ đoạn thẳng 3D (tự bắt đỉnh & trung điểm)', '3D Segment with vertex snap', '三维线段', '3D線分', '3D 선분')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('segment') }}
                >
                  {glyph(<Minus className="h-4 w-4 -rotate-45" />)}
                  {cap(tr('Đoạn', 'Line', '线段', '線分', '선분'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(tool === 'extend')}
                  title={tr('Kéo dài đường thẳng / cạnh có sẵn đúng phương 3D (tự bắt giao điểm với cạnh và mặt phẳng)', 'Extend an existing 3D line/edge along its exact 3D direction (auto-snaps intersections)', '沿原方向延长三维直线/边（自动吸附交点）', '既存の3D直線/辺を延長（交点自動スナップ）', '기존 3D 직선/모서리 연장 (교점 자동 스냅)')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('extend') }}
                >
                  {glyph(
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                      <line x1="3" y1="17" x2="10.5" y2="9.5" />
                      <line x1="12.5" y1="7.5" x2="17" y2="3" strokeDasharray="2.2 2.2" />
                      <circle cx="10.5" cy="9.5" r="1.4" fill="currentColor" stroke="none" />
                      <circle cx="17" cy="3" r="1.4" fill="currentColor" stroke="none" />
                    </svg>,
                  )}
                  {cap(tr('Kéo dài', 'Extend', '延长', '延長', '연장'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(tool === 'vector')}
                  title={tr('Vẽ Vector 3D trong không gian Oxyz', 'Draw 3D Vector', '画三维向量', '3Dベクトル', '3D 벡터')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('vector') }}
                >
                  {glyph(<ArrowUpRight className="h-4 w-4" />)}
                  {cap(tr('Vector', 'Vec', '向量', 'Vec', '벡터'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(tool === 'point')}
                  title={tr('Chấm điểm 3D tự đặt tên A, B, C, M, N...', 'Place labeled 3D point', '放置三维点', '3D点を配置', '3D 점 찍기')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('point') }}
                >
                  {glyph(<CircleDot className="h-4 w-4" />)}
                  {cap(tr('Điểm', 'Point', '点', '点', '점'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(tool === 'polygon')}
                  title={tr('Chọn mặt phẳng từ 2 cạnh cắt nhau / 2 đường song song, hoặc chấm 3+ đỉnh', 'Select plane from 2 intersecting/parallel edges, or pick 3+ vertices', '由两条相交/平行边或3+顶点创建平面', '交わる/平行な2辺または3頂点から平面作成', '교차/평행 2변 또는 3+ 꼭짓점으로 평면 생성')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('polygon') }}
                >
                  {glyph(<Pentagon className="h-4 w-4" />)}
                  {cap(tr('Mặt', 'Plane', '平面', '面', '평면'))}
                </button>
                <button
                  type="button"
                  className={cn(
                    iconBtn(openMenu === 'ruler' || Boolean(space3d.measureTool) || (tool === 'measure' && measurePickingPlane)),
                    space3d.measureTool && openMenu !== 'ruler' && 'bg-sky-500/85 text-white',
                  )}
                  aria-expanded={openMenu === 'ruler'}
                  title={tr('Chọn loại thước 3D (thước thẳng, đo độ, êke 45°, êke 30°–60°, compa) đặt vào mặt phẳng bất kỳ trong không gian', 'Choose 3D ruler (length, protractor, 45°/30–60° set square, compass) placed on any 3D plane', '选择三维尺子', '3D定規を選ぶ', '3D 자 고르기')}
                  onClick={() => setOpenMenu((m) => (m === 'ruler' ? null : 'ruler'))}
                >
                  {glyph(<Ruler className="h-4 w-4" />)}
                  {cap(tr('Thước', 'Ruler', '尺子', '定規', '자'))}
                </button>
                <button
                  type="button"
                  className={cn(iconBtn(dimTool != null || openMenu === 'dim'), 'w-9 gap-0 max-md:w-14')}
                  aria-expanded={openMenu === 'dim'}
                  title={tr('Công cụ đo kích thước Dim 3D (Nhanh, Thẳng, Song song, Góc, Cung, Bán kính, Đường kính, Tọa độ, Tiếp tục, Đường gióng)', '3D CAD Dimension tools (Quick, Linear, Aligned, Angular, Arc, Radius, Diameter, Jogged, Ordinate, Continue, Baseline)', '三维标注工具', '3D寸法ツール', '3D 치수 도구')}
                  onClick={() => setOpenMenu((m) => (m === 'dim' ? null : 'dim'))}
                >
                  {glyph(<><RulerDimensionLine className="h-4 w-4" /><ChevronDown className="h-3 w-3" /></>)}
                  {cap(tr('Đo', 'Dim', '标注', '寸法', '치수'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(tool === 'select')}
                  title={tr('Chọn đối tượng 3D', 'Select 3D object', '选择三维对象', '3D選択', '3D 선택')}
                  onClick={() => { setOpenMenu(null); clearDim(); setTool('select') }}
                >
                  {glyph(<MousePointer2 className="h-4 w-4" />)}
                  {cap(tr('Chọn', 'Sel', '选择', '選択', '선택'))}
                </button>

                <span className="mx-0.5 h-5 w-px shrink-0 bg-white/20" />

                <button
                  type="button"
                  className={cn(iconBtn(openMenu === 'solid'), 'w-9 max-md:w-11')}
                  title={tr('Chèn khối Hình học Không gian 3D', 'Insert 3D Solid', '插入立体', '立体挿入', '3D 입체')}
                  onClick={() => setOpenMenu((m) => (m === 'solid' ? null : 'solid'))}
                >
                  {glyph(<Cuboid className="h-4 w-4 text-sky-300" />)}
                  {cap(tr('Khối 3D', 'Solids', '立体', '立体', '입체'))}
                </button>
                <button
                  type="button"
                  className={cn(iconBtn(openMenu === 'graph'), 'w-10 max-md:w-12')}
                  title={tr('Vẽ đồ thị 3D z=f(x,y), mặt phẳng, mặt cầu, đường cong', 'Plot 3D surface, plane, sphere, curve', '三维图像', '3Dグラフ', '3D 그래프')}
                  onClick={() => setOpenMenu((m) => (m === 'graph' ? null : 'graph'))}
                >
                  {glyph(<LineChart className="h-4 w-4 text-emerald-300" />)}
                  {cap(tr('Đồ thị 3D', '3D Plot', '3D图', '3D図', '3D식'))}
                </button>
                <button
                  type="button"
                  className={cn(iconBtn(openMenu === 'experiment'), 'w-11 max-md:w-14', openMenu !== 'experiment' && 'bg-amber-500/25 text-amber-200 hover:bg-amber-500/35')}
                  title={tr('Chèn thí nghiệm & mô phỏng không gian 3D', 'Insert 3D STEM experiment', '插入三维实验', '3D実験を挿入', '3D 실험 삽입')}
                  onClick={() => setOpenMenu((m) => (m === 'experiment' ? null : 'experiment'))}
                >
                  {glyph(<FlaskConical className="h-4 w-4" />)}
                  {cap(tr('TN 3D', '3D Lab', '3D实验', '3D実験', '3D실험'))}
                </button>

                <span className="mx-0.5 h-5 w-px shrink-0 bg-white/20" />

                <button
                  type="button"
                  className={iconBtn(dashed)}
                  title={dashed ? tr('Đang vẽ nét đứt (nét khuất)', 'Dashed line mode', '虚线模式', '破線モード', '점선 모드') : tr('Đang vẽ nét liền (bấm để đổi nét đứt)', 'Solid line mode', '实线模式', '実線モード', '실선 모드')}
                  onClick={() => setDashed((v) => !v)}
                >
                  {glyph(
                    <svg viewBox="0 0 24 12" className="h-3.5 w-5" stroke="currentColor" strokeWidth="2.2" fill="none">
                      <line x1="2" y1="6" x2="22" y2="6" strokeDasharray={dashed ? '5 3' : undefined} />
                    </svg>,
                  )}
                  {cap(dashed ? tr('Đứt', 'Dash', '虚线', '破線', '점선') : tr('Liền', 'Solid', '实线', '実線', '실선'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(openMenu === 'color')}
                  title={tr('Màu nét 3D', '3D ink color', '颜色', '色', '색상')}
                  onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
                >
                  {glyph(<span className="h-3.5 w-3.5 rounded-sm border border-white/80" style={{ backgroundColor: color }} />)}
                  {cap(tr('Màu', 'Color', '颜色', '色', '색'))}
                </button>
                <button
                  type="button"
                  className={cn(
                    iconBtn(false),
                    !selectedId && !selectedFrameId && 'opacity-40',
                    selectedFrameId && 'bg-rose-500/35 text-orange-200 hover:bg-rose-500/55',
                  )}
                  disabled={!selectedId && !selectedFrameId}
                  title={
                    selectedFrame
                      ? tr(`Xoá toàn bộ hệ trục ${space3DFrameAxisLabels(selectedFrame.label).full} (Delete)`, `Delete coordinate system ${space3DFrameAxisLabels(selectedFrame.label).full} (Delete)`, `删除坐标系 ${space3DFrameAxisLabels(selectedFrame.label).full}`, `座標系 ${space3DFrameAxisLabels(selectedFrame.label).full} を削除`, `좌표계 ${space3DFrameAxisLabels(selectedFrame.label).full} 삭제`)
                      : tr('Xoá đối tượng 3D đang chọn', 'Delete selected 3D object', '删除所选', '選択削除', '선택 삭제')
                  }
                  onClick={deleteSelected}
                >
                  {glyph(<Trash2 className="h-4 w-4" />)}
                  {cap(tr('Xoá', 'Del', '删除', '削除', '삭제'))}
                </button>
                <button
                  type="button"
                  className={iconBtn(false)}
                  title={`${tr('Hoàn tác', 'Undo', '撤销', '元に戻す', '실행 취소')} (Ctrl+Z)`}
                  onClick={undo}
                >
                  {glyph(<Undo2 className="h-4 w-4" />)}
                  {cap(tr('Lùi', 'Undo', '撤销', '戻す', '취소'))}
                </button>
                <button
                  type="button"
                  className={cn(iconBtn(activeFrameHasGrid || activeFrameHasAxes), (activeFrameHasGrid || activeFrameHasAxes) && 'bg-sky-400 text-slate-950')}
                  title={
                    frames.length === 0
                      ? tr('Bật lại hệ trục tọa độ Oxyz', 'Restore Oxyz coordinate system', '恢复 Oxyz 坐标系', 'Oxyz座標系を復元', 'Oxyz 좌표계 복원')
                      : tr(`Bật/tắt lưới cho hệ trục ${activeFrameAxis.full}`, `Toggle grid for ${activeFrameAxis.full}`, `切换 ${activeFrameAxis.full} 网格`, `${activeFrameAxis.full} のグリッド切替`, `${activeFrameAxis.full} 격자 전환`)
                  }
                  onClick={() => {
                    const cur = stateRef.current
                    const curFrames = getSpace3DFrames(cur)
                    if (curFrames.length === 0) {
                      restoreDefaultFrame()
                      return
                    }
                    const act = getActiveSpace3DFrame(cur)
                    const nextGrid = !space3DFrameShowGrid(cur, act)
                    const nextAxes = nextGrid ? true : space3DFrameShowAxes(cur, act)
                    if (curFrames.length <= 1) {
                      commitState({
                        ...cur,
                        showGrid: nextGrid,
                        showAxes: nextAxes,
                        frames: curFrames.map((f) =>
                          f.id === act.id ? { ...f, showGrid: nextGrid, showAxes: nextAxes } : f,
                        ),
                      })
                      return
                    }
                    commitState({
                      ...cur,
                      frames: curFrames.map((f) =>
                        f.id === act.id ? { ...f, showGrid: nextGrid, showAxes: nextAxes } : f,
                      ),
                    })
                  }}
                >
                  {glyph(<Grid3x3 className="h-4 w-4" />)}
                  {cap(tr('Lưới', 'Grid', '网格', '格子', '격자'))}
                </button>
                {space3d.objects.length > 0 || frames.length !== 1 ? (
                  <button
                    type="button"
                    className={cn(iconBtn(false), 'text-rose-300 hover:bg-rose-500/30')}
                    title={tr('Dọn sạch bảng 3D', 'Clear 3D board', '清空3D白板', '3Dボードをクリア', '3D 보드 비우기')}
                    onClick={() => {
                      const base = defaultSpace3DFrame()
                      commitState({
                        ...stateRef.current,
                        objects: [],
                        frames: [base],
                        activeFrameId: base.id,
                        measureTool: null,
                        camera: { ...DEFAULT_SPACE3D_CAMERA, target: { ...DEFAULT_SPACE3D_CAMERA.target } },
                      })
                      setSelectedId(null)
                      setSelectedFrameId(null)
                    }}
                  >
                    {glyph(<X className="h-4 w-4" />)}
                    {cap(tr('Dọn', 'Clear', '清空', '全消', '비움'))}
                  </button>
                ) : null}
              </div>
            </div>

            {dockEdge.left ? (
              <button
                type="button"
                onClick={() => dockScrollRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
                className="absolute left-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-amber-300/80 bg-black text-amber-200 shadow-md"
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : null}
            {dockEdge.right ? (
              <button
                type="button"
                onClick={() => dockScrollRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
                className="absolute right-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-amber-300/80 bg-black text-amber-200 shadow-md"
                aria-label="Scroll right"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {/* 3D Overview Minimap ("Bản đồ con") — bottom-right, matching 2D whiteboard */}
      {!readOnly ? (
        <div
          className={cn(
            'pointer-events-auto absolute bottom-[3.1rem] right-2 z-20 flex flex-col overflow-hidden rounded-xl border border-slate-300/95 bg-white/95 text-slate-800 shadow-md backdrop-blur-sm max-md:bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] max-md:right-1',
            activeExperiment && !expPanelCollapsed ? 'max-md:hidden' : '',
          )}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-1.5 border-b border-slate-100 bg-slate-50/90 px-2 py-1">
            <div className="flex items-center gap-1">
              <MapIcon className="h-3 w-3 text-sky-600" />
              <span className="text-[10px] font-bold text-slate-700">
                {tr('Bản đồ con', 'Mini map', '缩略图', '全体図', '미니맵')}
              </span>
              {frames.length > 1 ? (
                <span className="rounded bg-sky-100 px-1 py-0.5 text-[9px] font-bold text-sky-700">
                  {frames.length} {tr('hệ trục', 'axes', '坐标系', '座標', '좌표')}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setMinimapCollapsed((v) => !v)}
              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
              aria-label={minimapCollapsed ? tr('Mở bản đồ con', 'Expand minimap', '展开缩略图', '全体図を開く', '미니맵 열기') : tr('Thu gọn bản đồ con', 'Collapse minimap', '收起缩略图', '全体図を閉じる', '미니맵 접기')}
            >
              {minimapCollapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
          {!minimapCollapsed ? (
            <>
              <canvas
                ref={mapCanvasRef}
                aria-label={tr('Bản đồ con không gian 3D', '3D overview minimap', '三维缩略图', '3D全体図', '3D 미니맵')}
                title={tr('Bấm chọn hệ trục để đưa về giữa màn hình theo góc nhìn chuẩn · Kéo để trượt góc nhìn', 'Click a frame to center it in the standard view · Drag to pan', '点击坐标系居中显示标准视角 · 拖动平移', '座標系をクリックで標準視点に中央表示 · ドラッグで移動', '좌표계 클릭 시 표준 시점으로 중앙 이동 · 드래그로 이동')}
                className="block h-[116px] w-[180px] cursor-pointer touch-none bg-slate-50 max-md:h-[74px] max-md:w-[116px]"
                onPointerDown={(e) => {
                  e.stopPropagation()
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  const tf = mapTfRef.current
                  const curFrames = getSpace3DFrames(stateRef.current)
                  let hitFrame: Space3DFrame | null = null
                  if (tf) {
                    const rect = e.currentTarget.getBoundingClientRect()
                    const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * MAP3D_W
                    const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * MAP3D_H
                    const world = minimapToWorld3D(mx, my, tf)
                    hitFrame = findSpace3DFrameAtMinimapPx(curFrames, mx, my, tf, 16)
                      ?? findSpace3DFrameAtXY(curFrames, world.x, world.y)
                  }
                  minimapDragRef.current = {
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    moved: false,
                    hitFrame,
                  }
                  if (!hitFrame) {
                    jumpFromMinimap(e, true)
                  }
                }}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                  e.stopPropagation()
                  const md = minimapDragRef.current
                  if (md && !md.moved) {
                    if (Math.hypot(e.clientX - md.startClientX, e.clientY - md.startClientY) < 5) return
                    md.moved = true
                    stopCameraAnim()
                  }
                  jumpFromMinimap(e, false)
                }}
                onPointerUp={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                  e.stopPropagation()
                  const md = minimapDragRef.current
                  minimapDragRef.current = null
                  // Bấm chọn trực tiếp hệ trục trên bản đồ con -> đưa hệ trục đó về giữa màn hình theo góc nhìn chuẩn dễ nhìn nhất
                  if (md && !md.moved && md.hitFrame) {
                    setSelectedId(null)
                    setSelectedFrameId(null)
                    focusFrame(md.hitFrame, true)
                    return
                  }
                  const wrap = wrapRef.current
                  if (!wrap) return
                  const dom = findDominantCenterFrame3D(stateRef.current, Math.max(1, wrap.clientWidth), Math.max(1, wrap.clientHeight))
                  if (dom && dom.frame.id !== stateRef.current.activeFrameId) {
                    const curFrames = getSpace3DFrames(stateRef.current)
                    commitState({ ...stateRef.current, frames: curFrames, activeFrameId: dom.frame.id })
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  const tf = mapTfRef.current
                  if (!tf) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * MAP3D_W
                  const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * MAP3D_H
                  const world = minimapToWorld3D(mx, my, tf)
                  const curFrames = getSpace3DFrames(stateRef.current)
                  const hit = findSpace3DFrameAtMinimapPx(curFrames, mx, my, tf, 18) ?? findSpace3DFrameAtXY(curFrames, world.x, world.y)
                  if (hit) focusFrame(hit, true)
                }}
              />
              {frames.length > 1 ? (
                <div className="flex max-w-[180px] flex-wrap items-center gap-1 border-t border-slate-100 bg-white px-1.5 py-1 max-md:max-w-[116px]">
                  {frames.map((fr) => {
                    const isSelFr = fr.id === selectedFrameId
                    const isAct = fr.id === activeFrame.id
                    return (
                      <span
                        key={fr.id}
                        className={cn(
                          'inline-flex items-center gap-0.5 rounded-md border px-1 py-0.5 text-[9.5px] font-bold',
                          isSelFr
                            ? 'border-orange-500 bg-orange-500 text-white'
                            : isAct
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-300 hover:bg-sky-50',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(null)
                            setSelectedFrameId(null)
                            focusFrame(fr, true)
                          }}
                          className="leading-none"
                          title={tr(`Đưa hệ trục ${space3DFrameAxisLabels(fr.label).full} về giữa màn hình theo góc nhìn chuẩn`, `Center ${space3DFrameAxisLabels(fr.label).full} in standard view`, `将 ${fr.label} 居中显示标准视角`, `${fr.label}を標準視点で中央表示`, `${fr.label} 표준 시점으로 중앙 이동`)}
                        >
                          {fr.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteFrame(fr.id)}
                          className={cn(
                            'ml-0.5 rounded-sm p-0.5 leading-none',
                            isAct ? 'hover:bg-white/25' : 'text-slate-400 hover:bg-rose-100 hover:text-rose-600',
                          )}
                          title={tr(`Xoá hệ trục ${space3DFrameAxisLabels(fr.label).full}`, `Remove ${space3DFrameAxisLabels(fr.label).full}`, `删除 ${fr.label}`, `${fr.label}を削除`, `${fr.label} 삭제`)}
                          aria-label={`Xoá hệ trục ${fr.label}`}
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    )
                  })}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {/* Prompt asking whether to merge the new 3D solid / graph / experiment into an existing coordinate frame or create an independent one */}
      {!readOnly && pendingInsert && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-[1.5px]"
              onPointerDown={(e) => {
                e.stopPropagation()
                if (e.target === e.currentTarget) setPendingInsert(null)
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
              >
                <div className="flex shrink-0 items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
                  <div className="min-w-0">
                    <div
                      className={cn(
                        'flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide',
                        pendingInsert.kind === 'experiment'
                          ? 'text-amber-600'
                          : pendingInsert.kind === 'solid'
                            ? 'text-sky-600'
                            : 'text-emerald-600',
                      )}
                    >
                      {pendingInsert.kind === 'experiment' ? (
                        <FlaskConical className="h-3.5 w-3.5" />
                      ) : pendingInsert.kind === 'solid' ? (
                        <Cuboid className="h-3.5 w-3.5" />
                      ) : (
                        <LineChart className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {pendingInsert.kind === 'experiment'
                          ? tr('Thêm thí nghiệm 3D', 'Add 3D Experiment', '添加3D实验', '3D実験を追加', '3D 실험 추가')
                          : pendingInsert.kind === 'solid'
                            ? tr('Thêm hình khối 3D', 'Add 3D Solid', '添加3D立体', '3D立体を追加', '3D 입체 추가')
                            : tr('Thêm đồ thị 3D', 'Add 3D Graph', '添加3D图像', '3Dグラフを追加', '3D 그래프 추가')}
                      </span>
                    </div>
                    <h3 className="mt-0.5 truncate text-[14px] font-bold text-slate-900">{pendingInsert.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingInsert(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="min-h-0 flex-1 touch-pan-y space-y-2.5 overflow-y-auto overscroll-contain p-4">
                  <p className="text-[12px] text-slate-600">
                    {tr(
                      'Bạn muốn thêm vào hệ trục tọa độ đang có hay tạo một hệ trục mới độc lập (có nút di chuyển 4 hướng riêng)?',
                      'Add to an existing coordinate system, or create a new independent one with its own 4-way move handle?',
                      '选择添加到现有坐标系，还是新建带独立4方向移动按钮的新坐标系？',
                      '既存の座標系に追加するか、4方向移動ハンドル付きの独立座標系を新規作成するか選んでください。',
                      '기존 좌표계에 추가할지, 4방향 이동 핸들이 있는 새 독립 좌표계를 만들지 선택하세요.',
                    )}
                  </p>

                  {/* Option 1: Merge into an existing coordinate frame */}
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
                        <Layers className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-bold text-slate-900">
                          {tr('Thêm vào hệ trục tọa độ đang có', 'Add to existing coordinate system', '添加到现有坐标系', '既存の座標系に追加', '기존 좌표계에 추가')}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                          {tr(
                            'Đặt chung lên cùng hệ trục Oxyz để đối chiếu trực tiếp với hình vẽ hoặc thí nghiệm đang có.',
                            'Place together on the same Oxyz axes to compare directly with existing objects or experiments.',
                            '放在同一 Oxyz 坐标系中直接对比。',
                            '同じ Oxyz 座標系に重ねて直接比較します。',
                            '같은 Oxyz 좌표계에 함께 배치해 직접 비교합니다.',
                          )}
                        </p>
                      </div>
                    </div>

                    {frames.length > 1 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {frames.map((fr) => {
                          const axis = space3DFrameAxisLabels(fr.label)
                          const counts = frameItemCounts.get(fr.id) ?? { total: 0, experiments: 0 }
                          const selected = fr.id === mergeTargetFrame.id
                          return (
                            <button
                              key={fr.id}
                              type="button"
                              onClick={() => setMergeFrameId(fr.id)}
                              className={cn(
                                'rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors',
                                selected
                                  ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                                  : 'border-sky-200 bg-white text-slate-700 hover:border-sky-400',
                              )}
                            >
                              <span>{axis.full}</span>
                              {counts.experiments > 0 ? (
                                <span className={cn('ml-1 text-[10px]', selected ? 'text-sky-100' : 'text-slate-500')}>
                                  ({counts.experiments} TN{counts.total > counts.experiments ? ` · ${counts.total - counts.experiments}` : ''})
                                </span>
                              ) : counts.total > 0 ? (
                                <span className={cn('ml-1 text-[10px]', selected ? 'text-sky-100' : 'text-slate-500')}>
                                  ({counts.total})
                                </span>
                              ) : null}
                            </button>
                          )
                        })}
                      </div>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => confirmPendingInsert('merge', mergeTargetFrame.id)}
                      className="mt-2.5 w-full rounded-lg bg-sky-600 px-3 py-2 text-[12px] font-bold text-white shadow-sm transition-colors hover:bg-sky-700"
                    >
                      {tr(
                        `Thêm vào hệ trục ${mergeTargetAxis.full}`,
                        `Add to ${mergeTargetAxis.full}`,
                        `添加到 ${mergeTargetAxis.full}`,
                        `${mergeTargetAxis.full} に追加`,
                        `${mergeTargetAxis.full}에 추가`,
                      )}
                    </button>
                  </div>

                  {/* Option 2: Create a new independent coordinate frame */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                        <Plus className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-bold text-slate-900">
                          {tr('Tạo hệ trục mới độc lập', 'Create new independent coordinate system', '新建独立坐标系', '新しい独立座標系を作成', '새 독립 좌표계 만들기')}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                          {tr(
                            `Tạo riêng hệ trục ${nextFrameAxis.full} bên cạnh có nút mũi tên 4 hướng để kéo di chuyển độc lập và xem trên bản đồ con.`,
                            `Create a separate ${nextFrameAxis.full} frame nearby with its own 4-way drag handle and minimap view.`,
                            `在旁边创建独立坐标系 ${nextFrameAxis.full}，配有4方向拖动按钮并显示在缩略图上。`,
                            `独立した座標系 ${nextFrameAxis.full} を横に作成し、4方向移動ボタンと全体図で操作できます。`,
                            `독립 좌표계 ${nextFrameAxis.full}를 옆에 만들고 4방향 이동 핸들과 미니맵으로 조작합니다.`,
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={frames.length >= SPACE3D_MAX_FRAMES}
                      onClick={() => confirmPendingInsert('new-frame')}
                      className={cn(
                        'mt-2.5 w-full rounded-lg px-3 py-2 text-[12px] font-bold text-white shadow-sm transition-colors',
                        frames.length >= SPACE3D_MAX_FRAMES
                          ? 'cursor-not-allowed bg-slate-300 text-slate-500'
                          : 'bg-emerald-600 hover:bg-emerald-700',
                      )}
                    >
                      {frames.length >= SPACE3D_MAX_FRAMES
                        ? tr(`Đã đạt tối đa ${SPACE3D_MAX_FRAMES} hệ trục`, `Max ${SPACE3D_MAX_FRAMES} frames reached`, `已达上限 ${SPACE3D_MAX_FRAMES}`, `最大 ${SPACE3D_MAX_FRAMES} 座標系に達しました`, `최대 ${SPACE3D_MAX_FRAMES}개 좌표계 도달`)
                        : tr(
                            `Tạo hệ trục mới ${nextFrameAxis.full}`,
                            `Create new ${nextFrameAxis.full}`,
                            `新建坐标系 ${nextFrameAxis.full}`,
                            `新規 ${nextFrameAxis.full} を作成`,
                            `새 ${nextFrameAxis.full} 만들기`,
                          )}
                    </button>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const backMenu = pendingInsert.sourceMenu
                      setPendingInsert(null)
                      setOpenMenu(backMenu)
                    }}
                    className="text-[11.5px] font-semibold text-slate-600 hover:text-slate-900"
                  >
                    {tr('← Chọn lại', '← Back to picker', '← 重新选择', '← 選び直す', '← 다시 선택')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingInsert(null)}
                    className="rounded-lg bg-slate-200/80 px-3 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-300/80"
                  >
                    {tr('Huỷ', 'Cancel', '取消', 'キャンセル', '취소')}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
