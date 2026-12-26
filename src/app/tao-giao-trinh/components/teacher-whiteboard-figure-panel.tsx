'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { keepEntryFieldInCard, useMobileVisibleFrame } from './use-mobile-visible-frame'
import {
  FIGURE_ITEMS,
  FIGURE_SUBJECTS,
  drawFigureLocal,
  figureItem,
  type FigureItem,
  type FigureLabel,
  type FigureParams,
  type FigureSubject,
} from '../lib/teacher-whiteboard/figures'
import {
  figureItemVisible,
  figureShown,
  figureStageBadgeLabel,
  normalizeWhiteboardSearch,
  type FigureBand,
  type FigureScope,
} from '../lib/teacher-whiteboard/figure-grade'
import { parsePlotInput, parseSpatialInput, samplePlot, formatAxisNumber, axisTickStep } from '../lib/teacher-whiteboard/plot'
import { FigureMenuIcon } from './teacher-whiteboard-figure-icons'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

function say(tr: Tr, label: FigureLabel) {
  return tr(label[0], label[1], label[2], label[3], label[4])
}

const MENU_GROUPS: Record<FigureSubject, { title: FigureLabel; ids: string[] }[]> = {
  math: [
    { title: ['Tiểu học', 'Primary', '小学', '小学校', '초등'], ids: ['count-set', 'number-line', 'base-ten', 'abacus-place-value', 'ten-frame-grid100', 'vertical-arithmetic-primary', 'balance-mass-money', 'clock', 'bar-model', 'fraction-disc', 'measure-units', 'liter-capacity-pour', 'tangram-area-grid', 'roll-slide-solids-primary', 'percent-bar', 'motion-word-lab', 'bar-chart', 'pie-pictogram-primary', 'mirror-symmetry'] },
    { title: ['THCS', 'Middle school', '初中', '中学校', '중학교'], ids: ['prime-sieve-gcd', 'irrational-sqrt-spiral', 'line-pair', 'venn', 'point-rotation-symmetry', 'congruence', 'triangle-concurrency-lab', 'proportion', 'algebra-tile', 'thales', 'similar', 'pythagoras-fig', 'linear-system-2d', 'parabola-line-metric', 'circle-angles', 'inscribed-quad-tangent', 'cylinder-cone-sphere-ratio', 'chance'] },
    { title: ['Đồ thị hàm số', 'Function graphs', '函数图像', '関数のグラフ', '함수 그래프'], ids: ['math-graph', 'math-trig', 'trig-eq-circle-graph', 'exp-log-mirror', 'spatial', 'limit-continuity-epsilon', 'tangent-graph', 'asymptote', 'cubic-oblique-survey', 'variation-table', 'integral-area', 'riemann-integral-sum', 'sequence-line'] },
    { title: ['THPT — GDPT 2018', 'High school', '高中', '高校', '고등'], ids: ['pascal-newton-binomial', 'oxy-line-normal-director', 'conic-sections-lab', 'linear-prog-feasible', 'vector-add', 'half-plane', 'bayes-tree-prob', 'grouped-stats-quartiles', 'stats-chart', 'space-line-plane', 'cross-section'] },
    { title: ['Tin học & Địa lí', 'CS & Geography', '信息与地理', '情報・地理', '정보·지리'], ids: ['climatograph-logic-algo', 'stack-queue-bfs-dfs'] },
    { title: ['Nghề và đại học', 'Vocational and university', '职业与大学', '職業と大学', '직업과 대학'], ids: ['projection', 'complex-plane', 'slope-field', 'polar-curve'] },
    { title: ['Công thức toán', 'Math formulas', '数学公式', '数学の公式', '수학 공식'], ids: ['math-formula'] },
  ],
  physics: [
    { title: ['Khoa học Tiểu học', 'Primary science', '小学科学', '理科（小学）', '초등 과학'], ids: ['compass-sun-shadow', 'heat-sound-primary', 'conductor-insulator-primary'] },
    { title: ['Lực, mạch, ánh sáng', 'Force, circuits, light', '力、电路、光', '力・回路・光', '힘·회로·빛'], ids: ['force', 'circuit', 'ray', 'mirror', 'refraction', 'field'] },
    { title: ['Quang học', 'Optics', '光学', '光学', '광학'], ids: ['tir', 'slab', 'eye', 'diffract', 'spectrum', 'young'] },
    { title: ['Đồ thị chuyển động, sóng', 'Motion and wave graphs', '运动与波的图像', '運動・波のグラフ', '운동·파동 그래프'], ids: ['phys-graph', 'wave', 'law-graph'] },
    { title: ['Thí nghiệm và công thức', 'Experiments and formulas', '实验与公式', '実験と公式', '실험과 공식'], ids: ['interfere', 'experiment-phys', 'formula-physics', 'constants'] },
    { title: ['Bàn thí nghiệm', 'Lab bench', '实验台', '実験台', '실험대'], ids: ['standing', 'meters', 'radiation', 'transformer', 'buoyancy', 'photoelectric'] },
    { title: ['THCS & Công nghệ', 'Middle school & Tech', '初中与技术', '中学・技術', '중학교·기술'], ids: ['pascal-hydraulic-pressure', 'submarine-archimedes-lab', 'friction-drag-bench', 'bimetallic-convection', 'pitch-loudness-oscilloscope', 'ocean-tides-moon-sun', 'electrostatics-rubbing', 'breaker-short-circuit-safety', 'dc-motor-ac-dynamo-2d', 'gear-belt-drive'] },
    { title: ['THPT — GDPT 2018', 'High school', '高中', '高校', '고등'], ids: ['horizontal-throw-freefall', 'collision-2d-momentum', 'bernoulli-venturi', 'shm-phasor-energy', 'doppler-beats-lab', 'charge-in-capacitor-2d', 'ideal-gas-kinetic-2d', 'first-law-thermo-cylinder', 'power-grid-three-phase', 'pn-junction-semiconductor', 'bohr-spectra-xray', 'binding-energy-curve'] },
    { title: ['Theo cấp học', 'By grade', '按学段', '学年別', '학년별'], ids: ['measure-lab', 'states', 'shadow', 'energy-flow', 'simple-machine', 'communicating', 'phase-temp', 'electromagnet', 'home-wire', 'circular-motion', 'collision', 'torque', 'hooke', 'sound-wave', 'capacitor', 'solenoid', 'induction', 'ac-circuit', 'nuclear', 'thermo-path', 'diode'] },
  ],
  chemistry: [
    { title: ['Khoa học Tiểu học', 'Primary science', '小学科学', '理科（小学）', '초등 과학'], ids: ['water-cycle-2d', 'candle-oxygen-jar-primary', 'soil-erosion-green-energy'] },
    { title: ['Phương trình và cấu tạo', 'Equations and structure', '方程式与结构', '反応式と構造', '반응식과 구조'], ids: ['equation', 'structure', 'atom'] },
    { title: ['Thí nghiệm', 'Lab', '实验', '実験', '실험'], ids: ['glass', 'titration', 'chem-experiment'] },
    { title: ['Bộ thí nghiệm', 'Lab setups', '实验装置', '実験装置', '실험 장치'], ids: ['distill', 'gaslab', 'filter', 'galvanic', 'rate'] },
    { title: ['THCS & Trái Đất', 'Middle school & Earth', '初中与地球', '中学・地球', '중학교·지구'], ids: ['mass-conservation-balance', 'solubility-saturation', 'ph-indicators-natural', 'organic-tests-khtn9', 'earth-crust-greenhouse'] },
    { title: ['THPT — GDPT 2018', 'High school', '高中', '高校', '고등'], ids: ['orbital-boxes-hund', 'enthalpy-hess-profile', 'hbond-boiling-point', 'steam-distill-column-chrom', 'transition-complex-ligand', 'electrochemical-corrosion', 'fuel-cell-hall-heroult', 'polymer-vulcanization', 'redox-titration-kmno4'] },
    { title: ['Tra cứu', 'Reference', '查阅', '資料', '자료'], ids: ['chem-scheme', 'periodic', 'formula-chem'] },
    { title: ['Theo cấp học', 'By grade', '按学段', '学年別', '학년별'], ids: ['separate', 'compound-class', 'ion-test', 'rust', 'shells', 'redox', 'lechatelier', 'titration-curve', 'electrolysis-solution', 'isomer', 'hydrocarbon', 'org-reaction', 'biomolecule', 'electro-series', 'industry', 'kinetics-plot'] },
  ],
  biology: [
    { title: ['Khoa học Tiểu học', 'Primary science', '小学科学', '理科（小学）', '초등 과학'], ids: ['lifecycle-plant-animal', 'plant-metabolism-chain', 'phototropism-germination', 'lungs-diaphragm-primary', 'nutrition-teeth-organs'] },
    { title: ['Tế bào', 'Cells', '细胞', '細胞', '세포'], ids: ['cell', 'division', 'genetic'] },
    { title: ['Di truyền', 'Genetics', '遗传', '遺伝', '유전'], ids: ['pedigree', 'punnett'] },
    { title: ['Quần thể', 'Populations', '种群', '個体群', '개체군'], ids: ['ecology', 'bio-graph', 'formula-bio'] },
    { title: ['Thí nghiệm', 'Experiments', '实验', '実験', '실험'], ids: ['osmosis', 'photo', 'slide', 'blood', 'reflex'] },
    { title: ['THCS', 'Middle school', '初中', '中学校', '중학교'], ids: ['microscope-optics-bio', 'skeleton-muscle-ear', 'nitrogen-cycle-glucose-homeo'] },
    { title: ['THPT — GDPT 2018', 'High school', '高中', '高校', '고등'], ids: ['membrane-pump-cellcycle', 'action-potential-synapse', 'cardiac-cycle-c3-c4-cam', 'lac-operon-crispr', 'sex-linked-morgan-drift'] },
    { title: ['Theo cấp học', 'By grade', '按学段', '学年別', '학년별'], ids: ['kingdoms', 'flowering-plant', 'body-system', 'photo-resp', 'pollination', 'sex-chromosome', 'carbon-cycle', 'microbe', 'organelles', 'enzyme', 'transpiration', 'crossover', 'mutation', 'selection', 'succession', 'pcr-gel', 'ferment', 'central-dogma'] },
  ],
}

const FORMULA_GROUPS: Record<string, { title: FigureLabel; ids: string[] }[]> = {
  'math-formula': [
    { title: ['Đại số', 'Algebra', '代数', '代数', '대수'], ids: ['pythagoras', 'square-sum', 'square-diff', 'diff-squares', 'cube-sum', 'linear', 'quadratic', 'vieta'] },
    { title: ['Lượng giác', 'Trigonometry', '三角', '三角', '삼각'], ids: ['identity', 'sin-sum', 'tan'] },
    { title: ['Diện tích, thể tích, toạ độ', 'Area, volume, coordinates', '面积、体积、坐标', '面積・体積・座標', '넓이·부피·좌표'], ids: ['area', 'tri-area', 'tri-sin', 'trapezoid', 'rect', 'sphere', 'cylinder', 'cone', 'distance', 'slope', 'circle-eq'] },
    { title: ['Dãy, giải tích', 'Sequences, calculus', '数列与微积分', '数列・解析', '수열·미적분'], ids: ['arith', 'geom', 'sum-arith', 'log', 'deriv', 'integral'] },
    { title: ['Xác suất', 'Probability', '概率', '確率', '확률'], ids: ['choose', 'prob'] },
  ],
  'formula-physics': [
    { title: ['Chuyển động', 'Motion', '运动', '運動', '운동'], ids: ['velocity', 'accel', 'motion'] },
    { title: ['Lực, năng lượng', 'Force and energy', '力与能量', '力・エネルギー', '힘·에너지'], ids: ['newton', 'weight', 'momentum', 'work', 'power', 'kinetic', 'potential', 'friction'] },
    { title: ['Công thức điện', 'Electricity formulas', '电学公式', '電気の公式', '전기 공식'], ids: ['ohm', 'series', 'parallel', 'current', 'joule', 'electric-power', 'coulomb'] },
    { title: ['Nhiệt, sóng, quang', 'Heat, waves, light', '热、波、光', '熱・波・光', '열·파동·빛'], ids: ['heat', 'wave', 'frequency', 'period', 'lens', 'snell', 'density', 'pressure', 'gas', 'energy', 'efficiency'] },
  ],
  'formula-chem': [
    { title: ['Lượng chất', 'Amount', '物质的量', '物質量', '물질량'], ids: ['mole', 'count', 'volume', 'conc', 'percent', 'convert', 'dilute', 'density', 'yield', 'element'] },
    { title: ['Axit, bazơ', 'Acids and bases', '酸碱', '酸と塩基', '산·염기'], ids: ['ph', 'poh', 'ph-sum', 'kw', 'ka', 'buffer', 'alpha'] },
    { title: ['Phản ứng', 'Reactions', '反应', '反応', '반응'], ids: ['rate', 'kc', 'gas', 'electro', 'titrate'] },
  ],
}

function visibleVariants(item: FigureItem, current: string, band: FigureBand | null = null, scope: FigureScope = 'all') {
  return (item.variants ?? []).filter((entry) => {
    if (entry.menu === false && entry.id !== current) return false
    if (entry.id === current) return true
    return figureShown(entry.grades ?? item.grades, band, scope)
  })
}

function variantGroups(item: FigureItem, current: string, band: FigureBand | null = null, scope: FigureScope = 'all') {
  const choices = visibleVariants(item, current, band, scope)
  const plan = FORMULA_GROUPS[item.id]
  if (!plan) return [{ title: null as FigureLabel | null, variants: choices }]
  const used = new Set<string>()
  const groups = plan.flatMap((group) => {
    const variants = group.ids.flatMap((id) => {
      const found = choices.find((entry) => entry.id === id)
      if (!found) return []
      used.add(id)
      return [found]
    })
    return variants.length ? [{ title: group.title, variants }] : []
  })
  const rest = choices.filter((entry) => !used.has(entry.id))
  if (rest.length) groups.push({ title: ['Khác', 'Other', '其他', 'その他', '기타'], variants: rest })
  return groups.length ? groups : [{ title: null, variants: choices }]
}

export function FigurePreview({ item, params }: { item: FigureItem; params: FigureParams }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const w = 280
    const h = 220
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#f8fafc'
    ctx.fillRect(0, 0, w, h)
    const pad = 10
    const scale = Math.min((w - pad * 2) / item.w, (h - pad * 2) / item.h)
    ctx.save()
    ctx.translate((w - item.w * scale) / 2, (h - item.h * scale) / 2)
    ctx.scale(scale, scale)
    drawFigureLocal(ctx, item.id, params, item.w, item.h)
    ctx.restore()
  }, [item, params])
  return <canvas ref={ref} width={280} height={220} className="h-[220px] w-[280px] rounded-xl border border-slate-200 bg-slate-50 max-md:h-36 max-md:w-full" />
}

export type GraphPreviewCurve = { expr: string; color: string }

export function GraphPreview({
  expr,
  color,
  shared,
  empty,
}: {
  expr: string
  color: string
  shared: GraphPreviewCurve[]
  empty: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sharedKey = shared.map((curve) => `${curve.color}|${curve.expr}`).join('\n')
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const paint = () => {
      const dpr = window.devicePixelRatio || 1
      const w = Math.max(180, Math.round(canvas.clientWidth || 240))
      const h = Math.max(140, Math.round(canvas.clientHeight || 168))
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(0, 0, w, h)
      const spatial = parseSpatialInput(expr)
      if (spatial) {
        drawFigureLocal(ctx, 'spatial', { variant: 'paraboloid', liquid: '#7dd3fc', level: 0, label: '', equation: spatial, tune: [], run: false, clock: 0, shift: 0 }, w, h, 0.6)
        return
      }
      const curves = [
        ...shared.map((curve) => ({ ...curve, draft: false })),
        { expr, color, draft: true },
      ]
      const parsed = curves.flatMap((curve) => {
        const plot = parsePlotInput(curve.expr)
        return plot ? [{ plot, color: curve.color }] : []
      })
      if (!parsed.length) {
        ctx.fillStyle = '#64748b'
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(empty, w / 2, h / 2)
        return
      }
      const span = 4
      const left = 36
      const right = 18
      const top = 16
      const bottom = 22
      const unit = Math.min((w - left - right) / (span * 2), (h - top - bottom) / (span * 2))
      const ox = left + span * unit
      const oy = top + span * unit
      const X = (x: number) => ox + x * unit
      const Y = (y: number) => oy - y * unit
      ctx.strokeStyle = '#334155'
      ctx.fillStyle = '#334155'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(X(-span), oy)
      ctx.lineTo(X(span) + 10, oy)
      ctx.moveTo(ox, Y(-span))
      ctx.lineTo(ox, Y(span) - 10)
      ctx.stroke()
      const arrow = (x: number, y: number, dx: number, dy: number) => {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - dx * 8 - dy * 4, y - dy * 8 + dx * 4)
        ctx.lineTo(x - dx * 8 + dy * 4, y - dy * 8 - dx * 4)
        ctx.closePath()
        ctx.fill()
      }
      arrow(X(span) + 10, oy, 1, 0)
      arrow(ox, Y(span) - 10, 0, -1)
      const step = axisTickStep(unit)
      ctx.font = '11px ui-sans-serif, system-ui, sans-serif'
      ctx.lineWidth = 1
      for (let n = -span; n <= span + 1e-6; n += step) {
        if (Math.abs(n) < 1e-6) continue
        ctx.beginPath()
        ctx.moveTo(X(n), oy - 3)
        ctx.lineTo(X(n), oy + 3)
        ctx.moveTo(ox - 3, Y(n))
        ctx.lineTo(ox + 3, Y(n))
        ctx.stroke()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(formatAxisNumber(n), X(n), oy + 4)
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillText(formatAxisNumber(n), ox - 5, Y(n))
      }
      ctx.textAlign = 'right'
      ctx.textBaseline = 'top'
      ctx.fillText('0', ox - 5, oy + 4)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      ctx.fillText('x', X(span) + 2, oy - 8)
      ctx.fillText('y', ox + 6, Y(span) - 2)
      ctx.lineWidth = 2
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      for (const curve of parsed) {
        const pts = samplePlot(curve.plot, -span, span, 200)
        ctx.strokeStyle = curve.color || '#2563eb'
        ctx.beginPath()
        let drawing = false
        let prev = pts[0]
        for (const p of pts) {
          const inside = Math.abs(p.x) <= span && Math.abs(p.y) <= span
          const prevInside = prev ? Math.abs(prev.x) <= span && Math.abs(prev.y) <= span : false
          const jump = prev ? Math.hypot(p.x - prev.x, p.y - prev.y) > span : false
          if (inside && prevInside && !jump) ctx.lineTo(X(p.x), Y(p.y))
          else if (inside) ctx.moveTo(X(p.x), Y(p.y))
          drawing = inside
          prev = p
          if (!drawing) continue
        }
        ctx.stroke()
      }
    }
    paint()
    const watch = new ResizeObserver(() => paint())
    watch.observe(canvas)
    return () => watch.disconnect()
  }, [expr, color, empty, sharedKey])
  return <canvas ref={ref} className="h-full min-h-[168px] w-full rounded-lg border border-slate-200 bg-slate-50" />
}

export function FigureMenu({ tr, onPick, onInsertImage, onInsertMap, onInsertYoutube, onClose, mathPlot, sheet = false, band = null, scope = 'all', onScope }: { tr: Tr; onPick: (id: string) => void; onInsertImage: () => void; onInsertMap?: () => void; onInsertYoutube?: () => void; onClose?: () => void; mathPlot?: ReactNode; sheet?: boolean; band?: FigureBand | null; scope?: FigureScope; onScope?: (scope: FigureScope) => void }) {
  const [subject, setSubject] = useState<FigureSubject>('math')
  const [query, setQuery] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)
  const [maxH, setMaxH] = useState(320)
  const [nudge, setNudge] = useState(0)
  const [showPlot, setShowPlot] = useState(false)
  useEffect(() => {
    if (sheet) return
    const el = boxRef.current
    if (!el) return
    const fit = () => {
      const board = el.closest('[data-teacher-whiteboard]')
      const clip = board?.querySelector(':scope > .overflow-hidden')
      const bounds = (clip ?? board ?? document.documentElement).getBoundingClientRect()
      const bottom = el.getBoundingClientRect().bottom
      const top = bounds.top
      setMaxH(Math.max(180, Math.floor(bottom - top - 8)))
      const rect = el.getBoundingClientRect()
      const naturalLeft = rect.left - nudge
      const naturalRight = rect.right - nudge
      let next = 0
      if (naturalLeft < bounds.left + 12) next = bounds.left + 12 - naturalLeft
      if (naturalRight + next > bounds.right - 12) next -= naturalRight + next - (bounds.right - 12)
      if (Math.abs(next - nudge) > 1) setNudge(next)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [nudge, subject, showPlot, sheet, query])
  const normQuery = normalizeWhiteboardSearch(query)
  const matchesQuery = (item: FigureItem) => {
    if (!normQuery) return true
    if (normalizeWhiteboardSearch(say(tr, item.label)).includes(normQuery)) return true
    if (normalizeWhiteboardSearch(item.id).includes(normQuery)) return true
    return (item.variants ?? []).some((v) => v.menu !== false && normalizeWhiteboardSearch(say(tr, v.label)).includes(normQuery))
  }
  const pool = FIGURE_ITEMS.filter((item) => item.subject === subject && figureItemVisible(item, band, scope))
  const searchPool = normQuery
    ? FIGURE_ITEMS.filter((item) => figureItemVisible(item, band, scope) && matchesQuery(item))
    : []
  const allScopeMatchCount = normQuery && scope !== 'all'
    ? FIGURE_ITEMS.filter((item) => item.menu !== false && matchesQuery(item)).length
    : 0
  const allSubjectTotal = scope !== 'all'
    ? FIGURE_ITEMS.filter((item) => item.subject === subject && item.menu !== false).length
    : 0
  const subjectColorMap = new Map(FIGURE_SUBJECTS.map((entry) => [entry.id, entry.color]))
  const listed = new Set(MENU_GROUPS[subject].flatMap((group) => group.ids))
  const groups = MENU_GROUPS[subject].flatMap((group) => {
    const items = group.ids.flatMap((id) => {
      const found = pool.find((item) => item.id === id)
      return found ? [found] : []
    })
    return items.length ? [{ title: group.title, items }] : []
  })
  const rest = pool.filter((item) => !listed.has(item.id))
  if (rest.length) groups.push({ title: ['Khác', 'Other', '其他', 'その他', '기타'], items: rest })
  const tap = sheet ? 'min-h-11 px-2.5 py-2 text-[13px]' : 'min-h-8 px-2 py-1.5 text-[12px]'
  const renderCard = (item: FigureItem, showSubjectDot = false) => {
    const badge = figureStageBadgeLabel(item.grades)
    const dotColor = subjectColorMap.get(item.subject) ?? '#0284c7'
    const matchedVariant = normQuery && !normalizeWhiteboardSearch(say(tr, item.label)).includes(normQuery)
      ? (item.variants ?? []).find((v) => v.menu !== false && normalizeWhiteboardSearch(say(tr, v.label)).includes(normQuery))
      : undefined
    return (
      <button
        key={item.id}
        type="button"
        className={cn(
          'flex items-start gap-1.5 rounded-lg border border-slate-200 bg-white text-left leading-tight text-slate-800 transition-colors hover:border-sky-300 hover:bg-sky-50 active:bg-sky-100',
          tap,
        )}
        onClick={() => onPick(item.id)}
      >
        <FigureMenuIcon id={item.id} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            {showSubjectDot ? (
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} aria-hidden />
            ) : null}
            <span className="min-w-0 flex-1 break-words font-medium">{say(tr, item.label)}</span>
          </span>
          {matchedVariant ? (
            <span className="mt-0.5 block truncate text-[10px] font-medium text-sky-700">
              ↳ {say(tr, matchedVariant.label)}
            </span>
          ) : null}
          {badge ? (
            <span className="mt-0.5 inline-block rounded bg-slate-100 px-1 py-px text-[9.5px] font-semibold text-slate-500">
              {say(tr, badge)}
            </span>
          ) : null}
        </span>
      </button>
    )
  }
  return (
    <div
      ref={boxRef}
      style={sheet ? undefined : { maxHeight: maxH, transform: `translateX(calc(-50% + ${nudge}px))` }}
      className={cn(
        'flex flex-col overflow-hidden bg-white text-slate-900',
        sheet
          ? 'max-h-full w-full'
          : cn(
            'absolute bottom-full left-1/2 z-40 mb-1.5 rounded-xl border border-slate-200 shadow-xl',
            subject === 'math' && showPlot && mathPlot ? 'w-[min(560px,calc(100vw-1.5rem))]' : 'w-[min(420px,calc(100vw-1.5rem))]',
          ),
      )}
      onPointerDown={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
    >
      <div className="shrink-0 border-b border-slate-100 px-2 py-2">
        {sheet && onClose ? (
          <div className="mb-1.5 flex items-center justify-between px-0.5">
            <span className="text-[12px] font-semibold text-slate-700">
              {tr('Chèn vào bảng trắng', 'Insert onto whiteboard', '插入到白板', 'ホワイトボードに挿入', '화이트보드에 넣기')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[12px] font-medium text-slate-700 active:bg-slate-200"
            >
              {tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
            </button>
          </div>
        ) : null}
        <div className="grid grid-cols-4 gap-1">
          {FIGURE_SUBJECTS.map((entry) => {
            const on = entry.id === subject && !normQuery
            return (
              <button
                key={entry.id}
                type="button"
                className={cn('min-w-0 rounded-md font-semibold leading-tight', tap, on ? 'text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100')}
                style={on ? { backgroundColor: entry.color } : undefined}
                onClick={() => {
                  setSubject(entry.id)
                  setQuery('')
                  setShowPlot(false)
                }}
              >
                {say(tr, entry.label)}
              </button>
            )
          })}
        </div>
        {band ? (
          <div className="mt-1 grid grid-cols-3 gap-1">
            {([
              ['band', tr('Lớp này', 'This grade', '本年级', 'この学年', '이 학년')],
              ['stage', tr('Cả cấp', 'This stage', '本学段', 'この段階', '이 단계')],
              ['all', tr('Tất cả', 'All', '全部', 'すべて', '전체')],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={cn('rounded-md border text-[11px] font-semibold', tap, scope === id ? 'border-sky-600 bg-sky-50 text-sky-800' : 'border-slate-200 text-slate-600')}
                onClick={() => onScope?.(id)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="relative mt-1.5 flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setShowPlot(false)
            }}
            placeholder={tr('Tìm mô hình, thí nghiệm cả 4 môn…', 'Search models across all subjects…', '搜索四科模型与实验…', '全教科のモデルを検索…', '전 과목 모델 검색…')}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-8 text-[12px] text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none max-md:h-10 max-md:text-[16px]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={tr('Xoá tìm kiếm', 'Clear search', '清除搜索', '検索をクリア', '검색 지우기')}
              className="absolute right-1 flex min-h-7 min-w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : null}
        </div>
        <div className={cn('mt-1 grid gap-1', onInsertMap && onInsertYoutube ? 'grid-cols-3' : onInsertMap || onInsertYoutube ? 'grid-cols-2' : 'grid-cols-1')}>
          <button
            type="button"
            className={cn('flex w-full items-center gap-1.5 rounded-md border border-slate-200 text-left font-semibold text-slate-800 hover:bg-sky-50', tap)}
            onClick={onInsertImage}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-sky-700" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
              <rect x="4" y="5" width="16" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.4" fill="currentColor" stroke="none" />
              <path d="M5 16 L10 12 L13 15 L16 12 L19 16" />
            </svg>
            <span className="truncate">{tr('Ảnh', 'Image', '图片', '画像', '이미지')}</span>
          </button>
          {onInsertMap ? (
            <button
              type="button"
              className={cn('flex w-full items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/50 text-left font-semibold text-emerald-900 hover:bg-emerald-50', tap)}
              onClick={onInsertMap}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                <path d="M3 6.5 L9 4 L15 6.5 L21 4 V17.5 L15 20 L9 17.5 L3 20 Z" />
                <path d="M9 4 V17.5 M15 6.5 V20" />
              </svg>
              <span className="truncate">{tr('Bản đồ', 'Map', '地图', '地図', '지도')}</span>
            </button>
          ) : null}
          {onInsertYoutube ? (
            <button
              type="button"
              className={cn('flex w-full items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50/60 text-left font-semibold text-rose-900 hover:bg-rose-50', tap)}
              onClick={onInsertYoutube}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-rose-600" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                <rect x="3" y="5" width="18" height="14" rx="3.5" />
                <path d="M10 9.2 L15.5 12 L10 14.8 Z" fill="currentColor" stroke="none" />
              </svg>
              <span className="truncate">YouTube</span>
            </button>
          ) : null}
        </div>
      </div>
      {subject === 'math' && showPlot && mathPlot ? (
        <div className="shrink-0 p-2">
          <button type="button" className="mb-1 text-[12px] text-slate-500 hover:text-slate-800" onClick={() => setShowPlot(false)}>
            {tr('Quay lại', 'Back', '返回', '戻る', '뒤로')}
          </button>
          {mathPlot}
        </div>
      ) : (
      <div className="min-h-0 flex-1 touch-pan-y overflow-auto overscroll-contain px-2 pb-2">
        {normQuery ? (
          searchPool.length ? (
            <div>
              <p className="px-0.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {tr(`Kết quả (${searchPool.length})`, `Results (${searchPool.length})`, `结果 (${searchPool.length})`, `検索結果 (${searchPool.length})`, `검색 결과 (${searchPool.length})`)}
              </p>
              <div className="grid grid-cols-2 gap-1.5 max-[350px]:grid-cols-1">
                {searchPool.map((item) => renderCard(item, true))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
              <p className="text-[12px] text-slate-500">
                {tr('Không tìm thấy mô hình phù hợp.', 'No matching models found.', '未找到匹配的模型。', '一致するモデルが見つかりません。', '일치하는 모델이 없습니다.')}
              </p>
              {allScopeMatchCount > 0 && onScope ? (
                <button
                  type="button"
                  onClick={() => onScope('all')}
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-sky-500"
                >
                  {tr(
                    `Mở rộng tìm trong Tất cả các cấp (${allScopeMatchCount} mô hình)`,
                    `Search all grades (${allScopeMatchCount})`,
                    `在全部学段中搜索 (${allScopeMatchCount})`,
                    `全学年で検索 (${allScopeMatchCount})`,
                    `전체 학년에서 검색 (${allScopeMatchCount})`,
                  )}
                </button>
              ) : null}
            </div>
          )
        ) : (
          <>
            {subject === 'math' && mathPlot ? (
              <button
                type="button"
                className={cn('mt-2 flex w-full items-center gap-1.5 rounded-md bg-sky-600 text-left font-semibold text-white hover:bg-sky-500', tap)}
                onClick={() => setShowPlot(true)}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M5 18 V5 M5 18 H20" />
                  <path d="M7 15 C10 15 11 8 14 8 C17 8 18 6 20 5" />
                </svg>
                <span>{tr('Vẽ đồ thị', 'Plot a graph', '绘制图像', 'グラフを描く', '그래프 그리기')}</span>
              </button>
            ) : null}
            {groups.length ? groups.map((group) => (
              <div key={group.title[0]}>
                <p className="px-0.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{say(tr, group.title)}</p>
                <div className="grid grid-cols-2 gap-1.5 max-[350px]:grid-cols-1">
                  {group.items.map((item) => renderCard(item, false))}
                </div>
              </div>
            )) : (
              <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
                <p className="text-[12px] text-slate-500">
                  {tr('Lớp này chưa có mô hình ở môn đang chọn.', 'No models for this grade in this subject.', '本年级该科目暂无模型。', 'この学年の該当教科にはまだありません。', '이 학년의 해당 과목에는 모델이 없습니다.')}
                </p>
                {allSubjectTotal > 0 && onScope ? (
                  <button
                    type="button"
                    onClick={() => onScope('all')}
                    className="rounded-lg bg-sky-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-sky-500"
                  >
                    {tr(
                      `Xem tất cả các cấp (${allSubjectTotal} mô hình)`,
                      `View all grades (${allSubjectTotal})`,
                      `查看全部学段 (${allSubjectTotal})`,
                      `全学年を表示 (${allSubjectTotal})`,
                      `전체 학년 보기 (${allSubjectTotal})`,
                    )}
                  </button>
                ) : null}
              </div>
            )}
          </>
        )}
      </div>
      )}
    </div>
  )
}

export function FigureEditor({
  tr,
  itemId,
  params,
  onParams,
  onInsert,
  onClose,
  band = null,
  scope = 'all',
}: {
  tr: Tr
  itemId: string
  params: FigureParams
  onParams: (next: FigureParams) => void
  onInsert: () => void
  onClose: () => void
  band?: FigureBand | null
  scope?: FigureScope
}) {
  const item = figureItem(itemId)
  const visibleFrame = useMobileVisibleFrame()
  if (!item) return null
  const pinned = visibleFrame.narrow
    ? {
        position: 'fixed' as const,
        left: 8,
        right: 8,
        top: visibleFrame.top + 8,
        width: 'auto' as const,
        maxHeight: Math.max(180, visibleFrame.height - 16),
        zIndex: 80,
      }
    : undefined
  return (
    <div
      data-wb-entry
      className="pointer-events-auto absolute bottom-24 left-3 z-40 w-[min(640px,calc(100%-1.5rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-2xl"
      style={pinned}
      onPointerDown={(event) => event.stopPropagation()}
      onFocusCapture={(event) => {
        const field = event.target
        if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
          keepEntryFieldInCard({ currentTarget: field })
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold">{say(tr, item.label)}</p>
        <button type="button" className="min-h-8 shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-[12px] font-medium text-slate-600 hover:bg-slate-200 max-md:min-h-10 max-md:px-3" onClick={onClose}>
          {tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-start gap-3 max-md:flex-col">
        <div className="min-w-[220px] flex-1 max-md:min-w-0 max-md:w-full">
          {item.variants ? (
            <label className="block text-[11px] font-medium">
              {item.id === 'glass'
                ? tr('Dụng cụ thuỷ tinh', 'Glassware', '玻璃器具', 'ガラス器具', '유리 기구')
                : tr('Nội dung hình', 'What to draw', '图的内容', '図の内容', '그림 내용')}
              <select
                className="mt-0.5 h-8 w-full rounded border border-slate-300 px-2 text-[12px] max-md:h-10 max-md:text-[16px]"
                value={params.variant}
                onChange={(event) => {
                  const variant = item.variants?.find((entry) => entry.id === event.target.value)
                  onParams({
                    ...params,
                    variant: event.target.value,
                    equation: variant?.sample ?? params.equation,
                  })
                }}
              >
                {variantGroups(item, params.variant, band, scope).map((group) => {
                  const options = group.variants.map((variant) => (
                    <option key={variant.id} value={variant.id}>{say(tr, variant.label)}</option>
                  ))
                  if (!group.title) return options
                  return (
                    <optgroup key={group.title[0]} label={say(tr, group.title)}>
                      {options}
                    </optgroup>
                  )
                })}
              </select>
            </label>
          ) : null}
          {item.fields.includes('equation') ? (
            <label className="mt-2 block text-[11px] font-medium">
              {tr('Phương trình phản ứng', 'Reaction equation', '反应方程式', '反応式', '반응식')}
              <input
                value={params.equation}
                onChange={(event) => onParams({ ...params, equation: event.target.value })}
                className="mt-0.5 h-8 w-full rounded border border-slate-300 px-2 text-[12px] max-md:h-10 max-md:text-[16px]"
                placeholder="H2 + O2 -> H2O"
              />
            </label>
          ) : null}
          {item.fields.includes('liquid') ? (
            <label className="mt-2 flex items-center gap-2 text-[11px] font-medium">
              {tr('Màu chất lỏng', 'Liquid color', '液体颜色', '液体の色', '액체 색')}
              <input
                type="color"
                value={params.liquid}
                onChange={(event) => onParams({ ...params, liquid: event.target.value })}
                className="h-7 w-10 cursor-pointer rounded border border-slate-300 bg-white"
              />
            </label>
          ) : null}
          {item.fields.includes('level') ? (
            <label className="mt-2 block text-[11px] font-medium">
              {tr('Mức chất lỏng (%)', 'Liquid level (%)', '液位 (%)', '液面 (%)', '액체 높이 (%)')}
              <input
                type="number"
                min={0}
                max={100}
                value={params.level}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  onParams({ ...params, level: Number.isFinite(next) ? next : 0 })
                }}
                className="mt-0.5 h-8 w-full rounded border border-slate-300 px-2 text-[12px] max-md:h-10 max-md:text-[16px]"
              />
            </label>
          ) : null}
          {item.fields.includes('label') ? (
            <label className="mt-2 block text-[11px] font-medium">
              {item.id === 'periodic'
                ? tr('Tô đậm nguyên tố', 'Highlight element', '高亮元素', '元素を強調', '원소 강조')
                : tr('Nhãn', 'Label', '标签', 'ラベル', '이름')}
              <input
                value={params.label}
                onChange={(event) => onParams({ ...params, label: event.target.value })}
                className="mt-0.5 h-8 w-full rounded border border-slate-300 px-2 text-[12px] max-md:h-10 max-md:text-[16px]"
                placeholder={item.id === 'periodic' ? 'Na' : 'CO2'}
              />
            </label>
          ) : null}
          <p className="mt-2 text-[11px] text-slate-500">
            {tr(
              'Xem hình tóm tắt bên cạnh. Bấm Chèn để đưa lên bảng.',
              'Check the summary drawing, then insert it on the board.',
              '先看右侧简图，再插入白板。',
              '右の図を見てからボードに挿入。',
              '오른쪽 그림을 본 뒤 판에 넣습니다.',
            )}
          </p>
          <button type="button" className={cn('mt-2 rounded-lg bg-sky-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-sky-500 max-md:min-h-10 max-md:w-full')} onClick={onInsert}>
            {tr('Chèn vào bảng', 'Insert on the board', '插入白板', 'ボードに挿入', '판에 넣기')}
          </button>
        </div>
        <FigurePreview item={item} params={params} />
      </div>
    </div>
  )
}
