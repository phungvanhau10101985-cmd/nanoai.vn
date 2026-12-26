import {
  L,
  V,
  circle,
  clamp,
  ink,
  k12Badge,
  k12Line,
  k12Title,
  posMod,
  registerDualSliderFigure,
  registerSliderFigure,
  roundCard,
  t0,
  textAt,
  type Ctx,
  type K12FigureItem,
  type LessonParams,
} from './figures-k12-kit'

const PAL = {
  bg: '#ffffff',
  panel: '#f8fafc',
  grid: '#e2e8f0',
  axis: '#64748b',
  blue: '#2563eb',
  sky: '#0284c7',
  cyan: '#0891b2',
  teal: '#0d9488',
  green: '#16a34a',
  amber: '#d97706',
  orange: '#ea580c',
  red: '#dc2626',
  violet: '#7c3aed',
  pink: '#db2777',
  slate: '#334155',
  muted: '#64748b',
} as const

function tinyGuard(ctx: Ctx, w: number, h: number, color: string): boolean {
  if (w >= 80 && h >= 60) return false
  roundCard(ctx, 2, 2, Math.max(4, w - 4), Math.max(4, h - 4), color, '#f8fafc', 4)
  k12Line(ctx, 6, h / 2, Math.max(7, w - 6), h / 2, color, 1.5)
  circle(ctx, w / 2, h / 2, Math.max(1.5, Math.min(w, h) * 0.16), color, '#ffffff', 1.2)
  return true
}

function drawDash(ctx: Ctx, dashed: boolean, pattern: number[] = [5, 4]) {
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash(dashed ? pattern : [])
  }
}

function drawArrow(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 1.8,
  head = 7,
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  if (len < 1) return
  const ang = Math.atan2(dy, dx)
  const hs = Math.min(head, len * 0.45)
  ctx.save()
  ink(ctx, color)
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - hs * Math.cos(ang - 0.42), y2 - hs * Math.sin(ang - 0.42))
  ctx.lineTo(x2 - hs * Math.cos(ang + 0.42), y2 - hs * Math.sin(ang + 0.42))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

function textAlignAt(
  ctx: Ctx,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
) {
  ctx.save()
  ctx.font = `600 ${size}px ui-sans-serif, system-ui, -apple-system, sans-serif`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(str, x, y)
  ctx.restore()
}

function drawGridPanel(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  stepX = 1,
  stepY = 1,
) {
  roundCard(ctx, x, y, w, h, PAL.grid, PAL.bg, 8)
  const sx = (v: number) => x + ((v - xMin) / (xMax - xMin)) * w
  const sy = (v: number) => y + h - ((v - yMin) / (yMax - yMin)) * h

  ctx.save()
  ctx.beginPath()
  ctx.rect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2))
  ctx.clip()

  for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax + 1e-9; gx += stepX) {
    k12Line(ctx, sx(gx), y, sx(gx), y + h, PAL.grid, 0.8)
  }
  for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax + 1e-9; gy += stepY) {
    k12Line(ctx, x, sy(gy), x + w, sy(gy), PAL.grid, 0.8)
  }

  if (xMin <= 0 && xMax >= 0) {
    drawArrow(ctx, sx(0), y + h - 2, sx(0), y + 4, PAL.axis, 1.3, 6)
  }
  if (yMin <= 0 && yMax >= 0) {
    drawArrow(ctx, x + 2, sy(0), x + w - 4, sy(0), PAL.axis, 1.3, 6)
  }
  ctx.restore()

  return { sx, sy }
}

function wavelengthToHex(nm: number): string {
  if (nm < 380) return '#7c3aed'
  if (nm < 440) return '#4f46e5'
  if (nm < 490) return '#0284c7'
  if (nm < 510) return '#0d9488'
  if (nm < 580) return '#16a34a'
  if (nm < 645) return '#ea580c'
  if (nm <= 750) return '#dc2626'
  return '#9f1239'
}

// ============================================================================
// 1. conic-sections-lab (Math, g10)
// ============================================================================
const conicSectionsLab = registerSliderFigure(
  {
    id: 'conic-sections-lab',
    subject: 'math',
    label: L(
      'Ba đường conic',
      'Conic Sections Lab',
      '圆锥曲线实验室',
      '円錐曲線ラボ',
      '원뿔곡선 실험실',
    ),
    w: 460,
    h: 280,
    fields: ['variant'],
    grades: ['g10'],
    variants: [
      V('ellipse', 'Elip', 'Ellipse', '椭圆', '楕円', '타원'),
      V('hyperbola', 'Hypebol', 'Hyperbola', '双曲线', '双曲線', '쌍곡선'),
      V('parabola', 'Parabol', 'Parabola', '抛物线', '放物線', '포물선'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams) => {
    if (tinyGuard(ctx, w, h, PAL.blue)) return
    const variant = p.variant ?? 'ellipse'
    const u = t0(p.tune)

    k12Title(
      ctx,
      w,
      variant === 'hyperbola'
        ? L('Hypebol: |MF₁ − MF₂| = 2a', 'Hyperbola: |MF₁ − MF₂| = 2a', '双曲线', '双曲線', '쌍곡선')
        : variant === 'parabola'
          ? L('Parabol: MF = d(M, Δ)', 'Parabola: MF = d(M, Δ)', '抛物线', '放物線', '포물선')
          : L('Elip: MF₁ + MF₂ = 2a', 'Ellipse: MF₁ + MF₂ = 2a', '椭圆', '楕円', '타원'),
    )

    const px = 22
    const py = 34
    const pw = w - 44
    const ph = h - 98
    const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, -7, 7, -4.4, 4.4, 1, 1)

    ctx.save()
    ctx.beginPath()
    ctx.rect(px + 1, py + 1, pw - 2, ph - 2)
    ctx.clip()

    let infoText = ''
    if (variant === 'ellipse') {
      const a = 5
      const b = 3
      const c = 4 // sqrt(a^2 - b^2)
      const e = c / a
      const theta = u * Math.PI * 2
      const mx = a * Math.cos(theta)
      const my = b * Math.sin(theta)
      const mf1 = Math.hypot(mx + c, my)
      const mf2 = Math.hypot(mx - c, my)

      // Directrices x = ±a^2/c = ±6.25
      k12Line(ctx, sx(-a * a / c), py, sx(-a * a / c), py + ph, PAL.amber, 1.1, true)
      k12Line(ctx, sx(a * a / c), py, sx(a * a / c), py + ph, PAL.amber, 1.1, true)
      textAt(ctx, 'Δ₁', sx(-a * a / c) + 10, py + 14, 9.5, PAL.amber)
      textAt(ctx, 'Δ₂', sx(a * a / c) - 10, py + 14, 9.5, PAL.amber)

      ctx.strokeStyle = PAL.blue
      ctx.lineWidth = 2.2
      ctx.beginPath()
      for (let i = 0; i <= 120; i++) {
        const ang = (i / 120) * Math.PI * 2
        const gx = sx(a * Math.cos(ang))
        const gy = sy(b * Math.sin(ang))
        if (i === 0) ctx.moveTo(gx, gy)
        else ctx.lineTo(gx, gy)
      }
      ctx.closePath()
      ctx.stroke()

      k12Line(ctx, sx(-c), sy(0), sx(mx), sy(my), PAL.red, 1.8)
      k12Line(ctx, sx(c), sy(0), sx(mx), sy(my), PAL.green, 1.8)
      circle(ctx, sx(-c), sy(0), 4, PAL.red, '#fee2e2', 1.5)
      circle(ctx, sx(c), sy(0), 4, PAL.green, '#dcfce7', 1.5)
      circle(ctx, sx(mx), sy(my), 5, PAL.blue, '#dbeafe', 2)
      textAt(ctx, 'F₁(-4,0)', sx(-c), sy(0) + 14, 9.5, PAL.red)
      textAt(ctx, 'F₂(4,0)', sx(c), sy(0) + 14, 9.5, PAL.green)
      textAt(ctx, 'M', sx(mx) + 10, sy(my) - 10, 10.5, PAL.blue)

      infoText = `MF₁=${mf1.toFixed(2)}  MF₂=${mf2.toFixed(2)}  MF₁+MF₂=${(mf1 + mf2).toFixed(2)}=2a=10  e=${e.toFixed(2)}`
    } else if (variant === 'hyperbola') {
      const a = 3
      const b = 3.2
      const c = Math.hypot(a, b)
      const e = c / a
      const dirX = (a * a) / c

      // Asymptotes y = ±(b/a)x
      k12Line(ctx, sx(-7), sy(-(b / a) * 7), sx(7), sy((b / a) * 7), PAL.violet, 1.2, true)
      k12Line(ctx, sx(-7), sy((b / a) * 7), sx(7), sy(-(b / a) * 7), PAL.violet, 1.2, true)
      // Directrices
      k12Line(ctx, sx(-dirX), py, sx(-dirX), py + ph, PAL.amber, 1.1, true)
      k12Line(ctx, sx(dirX), py, sx(dirX), py + ph, PAL.amber, 1.1, true)

      for (const sgn of [-1, 1]) {
        ctx.strokeStyle = PAL.blue
        ctx.lineWidth = 2.2
        ctx.beginPath()
        for (let i = 0; i <= 80; i++) {
          const s = -1.25 + (i / 80) * 2.5
          const gx = sx(sgn * a * Math.cosh(s))
          const gy = sy(b * Math.sinh(s))
          if (i === 0) ctx.moveTo(gx, gy)
          else ctx.lineTo(gx, gy)
        }
        ctx.stroke()
      }

      const param = -1.05 + u * 2.1
      const mx = a * Math.cosh(param)
      const my = b * Math.sinh(param)
      const mf1 = Math.hypot(mx + c, my)
      const mf2 = Math.hypot(mx - c, my)

      k12Line(ctx, sx(-c), sy(0), sx(mx), sy(my), PAL.red, 1.8)
      k12Line(ctx, sx(c), sy(0), sx(mx), sy(my), PAL.green, 1.8)
      circle(ctx, sx(-c), sy(0), 4, PAL.red, '#fee2e2', 1.5)
      circle(ctx, sx(c), sy(0), 4, PAL.green, '#dcfce7', 1.5)
      circle(ctx, sx(mx), sy(my), 5, PAL.blue, '#dbeafe', 2)
      textAt(ctx, 'F₁', sx(-c), sy(0) + 14, 9.5, PAL.red)
      textAt(ctx, 'F₂', sx(c), sy(0) + 14, 9.5, PAL.green)
      textAt(ctx, 'M', sx(mx) + 11, sy(my) - 8, 10.5, PAL.blue)
      textAt(ctx, 'Δ', sx(dirX) - 9, py + 14, 9.5, PAL.amber)

      infoText = `MF₁=${mf1.toFixed(2)}  MF₂=${mf2.toFixed(2)}  |MF₁−MF₂|=${Math.abs(mf1 - mf2).toFixed(2)}=2a=6  e=${e.toFixed(2)}`
    } else {
      // Parabola y² = 2px with p = 2 => y² = 4x, F(1,0), Δ: x = -1
      const pVal = 2
      const focusX = pVal / 2
      const dirX = -pVal / 2

      // Directrix
      k12Line(ctx, sx(dirX), py, sx(dirX), py + ph, PAL.amber, 1.8, true)
      textAt(ctx, 'Δ: x = −1', sx(dirX) - 24, py + 14, 9.5, PAL.amber)

      ctx.strokeStyle = PAL.blue
      ctx.lineWidth = 2.2
      ctx.beginPath()
      for (let i = 0; i <= 100; i++) {
        const yy = -4.2 + (i / 100) * 8.4
        const xx = (yy * yy) / (2 * pVal)
        const gx = sx(xx)
        const gy = sy(yy)
        if (i === 0) ctx.moveTo(gx, gy)
        else ctx.lineTo(gx, gy)
      }
      ctx.stroke()

      const my = -3.4 + u * 6.8
      const mx = (my * my) / (2 * pVal)
      const mf = Math.hypot(mx - focusX, my)
      const dDelta = Math.abs(mx - dirX)

      k12Line(ctx, sx(focusX), sy(0), sx(mx), sy(my), PAL.green, 1.9)
      k12Line(ctx, sx(dirX), sy(my), sx(mx), sy(my), PAL.amber, 1.9)
      circle(ctx, sx(dirX), sy(my), 3.5, PAL.amber, '#fef3c7', 1.4)
      circle(ctx, sx(focusX), sy(0), 4, PAL.green, '#dcfce7', 1.5)
      circle(ctx, sx(mx), sy(my), 5, PAL.blue, '#dbeafe', 2)
      textAt(ctx, 'F(1,0)', sx(focusX) + 2, sy(0) + 15, 9.5, PAL.green)
      textAt(ctx, 'M', sx(mx) + 10, sy(my) - 10, 10.5, PAL.blue)
      textAt(ctx, 'H', sx(dirX) - 10, sy(my), 9.5, PAL.amber)

      infoText = `MF = ${mf.toFixed(2)}   d(M, Δ) = ${dDelta.toFixed(2)}   e = 1.00   (y² = 4x)`
    }
    ctx.restore()

    textAt(ctx, infoText, w / 2, h - 42, 10.5, PAL.slate)
  },
)

// ============================================================================
// 2. linear-prog-feasible (Math, g10)
// ============================================================================
const linearProgFeasible = registerSliderFigure(
  {
    id: 'linear-prog-feasible',
    subject: 'math',
    label: L(
      'Miền nghiệm quy hoạch tuyến tính',
      'Linear Programming Feasible Region',
      '线性规划可行域',
      '線形計画法の実行可能領域',
      '선형계획법 실행 가능 영역',
    ),
    w: 450,
    h: 270,
    fields: [],
    grades: ['g10'],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams) => {
    if (tinyGuard(ctx, w, h, PAL.teal)) return
    const u = t0(p.tune)
    k12Title(
      ctx,
      w,
      L(
        'F(x, y) = 3x + 2y trên miền nghiệm',
        'F(x, y) = 3x + 2y on Feasible Region',
        '可行域上的目标函数 F(x,y)=3x+2y',
        'F(x, y) = 3x + 2y の最大・最小',
        '실행 가능 영역에서 F(x,y)=3x+2y',
      ),
    )

    const px = 28
    const py = 34
    const pw = 250
    const ph = h - 94
    const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, -0.6, 6.8, -0.6, 6.4, 1, 1)

    // Feasible polygon: x>=0, y>=0, x+2y<=10, x+y<=6, 2x+y<=10
    const verts: Array<[string, number, number]> = [
      ['O', 0, 0],
      ['B', 0, 5],
      ['C', 2, 4],
      ['D', 4, 2],
      ['E', 5, 0],
    ]

    ctx.save()
    ctx.beginPath()
    ctx.rect(px + 1, py + 1, pw - 2, ph - 2)
    ctx.clip()

    // Shade polygon
    ctx.beginPath()
    verts.forEach(([, vx, vy], i) => {
      if (i === 0) ctx.moveTo(sx(vx), sy(vy))
      else ctx.lineTo(sx(vx), sy(vy))
    })
    ctx.closePath()
    ctx.fillStyle = 'rgba(13, 148, 136, 0.18)'
    ctx.fill()
    ctx.strokeStyle = PAL.teal
    ctx.lineWidth = 2
    ctx.stroke()

    // Constraint boundary lines
    k12Line(ctx, sx(0), sy(5), sx(6.8), sy((10 - 6.8) / 2), '#64748b', 1.1, true)
    k12Line(ctx, sx(0), sy(6), sx(6), sy(0), '#64748b', 1.1, true)
    k12Line(ctx, sx(2), sy(6), sx(5), sy(0), '#64748b', 1.1, true)

    // Sweep level line 3x + 2y = k, k in [0, 18]
    const kVal = u * 18
    k12Line(ctx, sx(0), sy(kVal / 2), sx(kVal / 3), sy(0), PAL.orange, 2.4)
    textAt(ctx, `k=${kVal.toFixed(1)}`, sx(clamp(kVal / 6, 0.6, 5.4)), sy(clamp(kVal / 4, 0.5, 5.5)) - 10, 9.5, PAL.orange)

    // Vertex dots + highlight closest to current k
    let bestIdx = 0
    let bestDiff = Infinity
    verts.forEach(([, vx, vy], idx) => {
      const f = 3 * vx + 2 * vy
      const diff = Math.abs(f - kVal)
      if (diff < bestDiff) {
        bestDiff = diff
        bestIdx = idx
      }
    })

    verts.forEach(([name, vx, vy], idx) => {
      const isMax = idx === 3
      const isMin = idx === 0
      const isHit = Math.abs(3 * vx + 2 * vy - kVal) < 0.75
      const col = isMax ? PAL.red : isMin ? PAL.blue : PAL.teal
      circle(ctx, sx(vx), sy(vy), isHit ? 5.5 : 3.8, col, isHit ? '#fef3c7' : '#ffffff', 1.8)
      const ox = vx === 0 ? 11 : vx >= 4 ? 10 : 0
      const oy = vy === 0 ? 11 : vy >= 4 ? -11 : -10
      textAt(ctx, `${name}(${vx},${vy})`, sx(vx) + ox, sy(vy) + oy, 9, col)
    })
    ctx.restore()

    // Right panel: inequalities & live vertex values
    const rx = px + pw + 14
    const rw = w - rx - 18
    roundCard(ctx, rx, py, rw, ph, PAL.grid, PAL.panel, 8)
    textAlignAt(ctx, 'Hệ BPT:', rx + 10, py + 15, 10, PAL.slate)
    textAlignAt(ctx, 'x ≥ 0, y ≥ 0', rx + 10, py + 31, 9.5, PAL.muted)
    textAlignAt(ctx, 'x + 2y ≤ 10', rx + 10, py + 45, 9.5, PAL.muted)
    textAlignAt(ctx, 'x + y ≤ 6', rx + 10, py + 59, 9.5, PAL.muted)
    textAlignAt(ctx, '2x + y ≤ 10', rx + 10, py + 73, 9.5, PAL.muted)

    k12Line(ctx, rx + 8, py + 84, rx + rw - 8, py + 84, PAL.grid, 1)
    textAlignAt(ctx, 'Giá trị tại đỉnh:', rx + 10, py + 97, 10, PAL.slate)
    verts.forEach(([name, vx, vy], idx) => {
      const f = 3 * vx + 2 * vy
      const yy = py + 114 + idx * 14
      const active = idx === bestIdx && Math.abs(f - kVal) < 0.75
      const tag = idx === 3 ? ' max' : idx === 0 ? ' min' : ''
      textAlignAt(
        ctx,
        `${name}(${vx},${vy}): ${f}${tag}`,
        rx + 10,
        yy,
        9.5,
        active ? PAL.orange : idx === 3 ? PAL.red : idx === 0 ? PAL.blue : PAL.slate,
      )
    })

    const status =
      kVal > 16.05
        ? 'Vượt miền nghiệm (F_max = 16 tại D(4,2))'
        : Math.abs(kVal - 16) <= 0.6
          ? 'Đạt GTLN: F_max = 16 tại D(4, 2)!'
          : kVal <= 0.5
            ? 'Đạt GTNN: F_min = 0 tại O(0, 0)!'
            : `Đường mức 3x + 2y = ${kVal.toFixed(1)} cắt miền nghiệm`
    textAt(ctx, status, w / 2, h - 42, 10.5, kVal > 16.05 ? PAL.red : PAL.slate)
  },
)

// ============================================================================
// 3. trig-eq-circle-graph (Math, g11)
// ============================================================================
const trigEqCircleGraph = registerSliderFigure(
  {
    id: 'trig-eq-circle-graph',
    subject: 'math',
    label: L(
      'Phương trình lượng giác trên đường tròn & đồ thị',
      'Trig Equation: Unit Circle & Graph',
      '三角方程：单位圆与图像',
      '三角方程式：単位円とグラフ',
      '삼각방정식: 단위원과 그래프',
    ),
    w: 480,
    h: 250,
    fields: ['variant'],
    grades: ['g11'],
    variants: [
      V('sin', 'sin x = m', 'sin x = m', 'sin x = m', 'sin x = m', 'sin x = m'),
      V('cos', 'cos x = m', 'cos x = m', 'cos x = m', 'cos x = m', 'cos x = m'),
      V('tan', 'tan x = m', 'tan x = m', 'tan x = m', 'tan x = m', 'tan x = m'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams) => {
    if (tinyGuard(ctx, w, h, PAL.violet)) return
    const variant = p.variant ?? 'sin'
    const u = t0(p.tune)
    const m = variant === 'tan' ? -2.8 + u * 5.6 : -1 + u * 2

    k12Title(
      ctx,
      w,
      variant === 'cos'
        ? L(`cos x = ${m.toFixed(2)} trên [0, 2π]`, `cos x = ${m.toFixed(2)} on [0, 2π]`, 'cos x = m', 'cos x = m', 'cos x = m')
        : variant === 'tan'
          ? L(`tan x = ${m.toFixed(2)} trên [0, 2π]`, `tan x = ${m.toFixed(2)} on [0, 2π]`, 'tan x = m', 'tan x = m', 'tan x = m')
          : L(`sin x = ${m.toFixed(2)} trên [0, 2π]`, `sin x = ${m.toFixed(2)} on [0, 2π]`, 'sin x = m', 'sin x = m', 'sin x = m'),
    )

    // Left: unit circle
    const cx = 86
    const cy = 116
    const cr = 56
    roundCard(ctx, 18, 34, 136, h - 88, PAL.grid, PAL.bg, 8)
    k12Line(ctx, cx - cr - 10, cy, cx + cr + 10, cy, PAL.axis, 1.1)
    k12Line(ctx, cx, cy + cr + 10, cx, cy - cr - 10, PAL.axis, 1.1)
    circle(ctx, cx, cy, cr, PAL.slate, '#f8fafc', 1.6)
    textAt(ctx, 'cos', cx + cr + 2, cy - 11, 8.5, PAL.muted)
    textAt(ctx, 'sin', cx + 12, cy - cr - 2, 8.5, PAL.muted)

    // Right: graph on [0, 2π]
    const gx = 168
    const gy = 34
    const gw = w - gx - 18
    const gh = h - 88
    const yLim = variant === 'tan' ? 3.4 : 1.4
    const { sx, sy } = drawGridPanel(ctx, gx, gy, gw, gh, 0, Math.PI * 2, -yLim, yLim, Math.PI / 2, variant === 'tan' ? 1 : 0.5)

    // Plot curve
    ctx.save()
    ctx.beginPath()
    ctx.rect(gx + 1, gy + 1, gw - 2, gh - 2)
    ctx.clip()

    if (variant === 'tan') {
      k12Line(ctx, sx(Math.PI / 2), gy, sx(Math.PI / 2), gy + gh, PAL.amber, 1, true)
      k12Line(ctx, sx((3 * Math.PI) / 2), gy, sx((3 * Math.PI) / 2), gy + gh, PAL.amber, 1, true)
    }

    ctx.strokeStyle = PAL.blue
    ctx.lineWidth = 2.1
    ctx.beginPath()
    let started = false
    const steps = 180
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2
      const val =
        variant === 'cos' ? Math.cos(ang) : variant === 'tan' ? Math.tan(ang) : Math.sin(ang)
      if (!Number.isFinite(val) || Math.abs(val) > yLim * 1.4) {
        started = false
        continue
      }
      const px = sx(ang)
      const py = sy(val)
      if (!started) {
        ctx.moveTo(px, py)
        started = true
      } else {
        ctx.lineTo(px, py)
      }
    }
    ctx.stroke()

    // Horizontal line y = m
    k12Line(ctx, gx, sy(m), gx + gw, sy(m), PAL.red, 1.8, true)

    // Exact roots in [0, 2π]
    const roots: number[] = []
    if (variant === 'sin') {
      const r1 = Math.asin(clamp(m, -1, 1))
      if (r1 >= 0) {
        roots.push(r1)
        if (Math.PI - r1 > r1 + 1e-3) roots.push(Math.PI - r1)
      } else {
        roots.push(Math.PI - r1)
        if (Math.PI * 2 + r1 > Math.PI - r1 + 1e-3) roots.push(Math.PI * 2 + r1)
      }
    } else if (variant === 'cos') {
      const r1 = Math.acos(clamp(m, -1, 1))
      roots.push(r1)
      if (Math.PI * 2 - r1 > r1 + 1e-3 && r1 < Math.PI - 1e-3) roots.push(Math.PI * 2 - r1)
    } else {
      const a0 = Math.atan(m)
      const base = a0 < 0 ? a0 + Math.PI : a0
      roots.push(base)
      if (base + Math.PI <= Math.PI * 2 + 1e-6) roots.push(base + Math.PI)
    }

    for (const r of roots) {
      circle(ctx, sx(r), sy(m), 4.6, PAL.red, '#fee2e2', 1.8)
    }
    ctx.restore()

    // Draw roots on unit circle
    if (variant === 'sin') {
      k12Line(ctx, cx - cr - 6, cy - m * cr, cx + cr + 6, cy - m * cr, PAL.red, 1.4, true)
    } else if (variant === 'cos') {
      k12Line(ctx, cx + m * cr, cy - cr - 6, cx + m * cr, cy + cr + 6, PAL.red, 1.4, true)
    } else {
      // Slope line y = m*x through origin on unit circle
      const ang = Math.atan(m)
      k12Line(ctx, cx - Math.cos(ang) * (cr + 8), cy + Math.sin(ang) * (cr + 8), cx + Math.cos(ang) * (cr + 8), cy - Math.sin(ang) * (cr + 8), PAL.red, 1.3, true)
    }
    for (const r of roots) {
      const ux = cx + Math.cos(r) * cr
      const uy = cy - Math.sin(r) * cr
      k12Line(ctx, cx, cy, ux, uy, PAL.violet, 1.5)
      circle(ctx, ux, uy, 4.5, PAL.red, '#fee2e2', 1.8)
    }

    // x-axis ticks
    textAt(ctx, '0', sx(0) + 4, gy + gh + 8, 8.5, PAL.muted)
    textAt(ctx, 'π/2', sx(Math.PI / 2), gy + gh + 8, 8.5, PAL.muted)
    textAt(ctx, 'π', sx(Math.PI), gy + gh + 8, 8.5, PAL.muted)
    textAt(ctx, '3π/2', sx((3 * Math.PI) / 2), gy + gh + 8, 8.5, PAL.muted)
    textAt(ctx, '2π', sx(Math.PI * 2) - 4, gy + gh + 8, 8.5, PAL.muted)

    const rootStr = roots.map((r, i) => `x${i + 1}=${(r / Math.PI).toFixed(2)}π`).join('   ')
    textAt(ctx, `${roots.length} nghiệm: ${rootStr}`, w / 2, h - 38, 10.5, PAL.slate)
  },
)

// ============================================================================
// 4. exp-log-mirror (Math, g11)
// ============================================================================
const expLogMirror = registerSliderFigure(
  {
    id: 'exp-log-mirror',
    subject: 'math',
    label: L(
      'Đối xứng hàm mũ và logarit',
      'Exponential & Log Reflection',
      '指数与对数对称图像',
      '指数・対数関数の対称性',
      '지수·로그 함수 대칭',
    ),
    w: 440,
    h: 270,
    fields: ['variant'],
    grades: ['g11'],
    variants: [
      V('base-gt1', 'a > 1 (đồng biến)', 'a > 1 (increasing)', 'a > 1（递增）', 'a > 1（増加）', 'a > 1 (증가)'),
      V('base-lt1', '0 < a < 1 (nghịch biến)', '0 < a < 1 (decreasing)', '0 < a < 1（递减）', '0 < a < 1（減少）', '0 < a < 1 (감소)'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams) => {
    if (tinyGuard(ctx, w, h, PAL.blue)) return
    const isGt1 = (p.variant ?? 'base-gt1') !== 'base-lt1'
    const u = t0(p.tune)
    const a = isGt1 ? 1.35 + u * 2.65 : 0.25 + u * 0.55

    k12Title(
      ctx,
      w,
      L(
        `y = ${a.toFixed(2)}ˣ và y = log_${a.toFixed(2)}(x) đối xứng qua y = x`,
        `y = ${a.toFixed(2)}ˣ & y = log_${a.toFixed(2)}(x) across y = x`,
        `指数与对数关于 y = x 对称`,
        `y = x に関する対称`,
        `y = x에 대한 대칭`,
      ),
    )

    const px = 34
    const py = 34
    const pw = w - 68
    const ph = h - 92
    const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, -3.5, 5.5, -3.0, 5.0, 1, 1)

    ctx.save()
    ctx.beginPath()
    ctx.rect(px + 1, py + 1, pw - 2, ph - 2)
    ctx.clip()

    // Mirror axis y = x
    k12Line(ctx, sx(-3.5), sy(-3.5), sx(5.5), sy(5.5), PAL.muted, 1.5, true)
    textAt(ctx, 'y = x', sx(4.2), sy(4.5), 9.5, PAL.muted)

    // y = a^x
    ctx.strokeStyle = PAL.blue
    ctx.lineWidth = 2.3
    ctx.beginPath()
    let ok = false
    for (let i = 0; i <= 140; i++) {
      const xx = -3.5 + (i / 140) * 9.0
      const yy = Math.pow(a, xx)
      if (!Number.isFinite(yy) || Math.abs(yy) > 12) {
        ok = false
        continue
      }
      if (!ok) {
        ctx.moveTo(sx(xx), sy(yy))
        ok = true
      } else {
        ctx.lineTo(sx(xx), sy(yy))
      }
    }
    ctx.stroke()

    // y = log_a(x)
    ctx.strokeStyle = PAL.orange
    ctx.lineWidth = 2.3
    ctx.beginPath()
    ok = false
    const lnA = Math.log(a)
    for (let i = 0; i <= 140; i++) {
      const xx = 0.03 + (i / 140) * 5.47
      const yy = Math.log(xx) / lnA
      if (!Number.isFinite(yy) || Math.abs(yy) > 12) {
        ok = false
        continue
      }
      if (!ok) {
        ctx.moveTo(sx(xx), sy(yy))
        ok = true
      } else {
        ctx.lineTo(sx(xx), sy(yy))
      }
    }
    ctx.stroke()

    // Symmetric pairs: (0,1) <-> (1,0) and (1,a) <-> (a,1)
    k12Line(ctx, sx(0), sy(1), sx(1), sy(0), PAL.violet, 1.2, true)
    k12Line(ctx, sx(1), sy(a), sx(a), sy(1), PAL.green, 1.2, true)
    circle(ctx, sx(0), sy(1), 4, PAL.blue, '#dbeafe', 1.6)
    circle(ctx, sx(1), sy(0), 4, PAL.orange, '#ffedd5', 1.6)
    circle(ctx, sx(1), sy(a), 4, PAL.blue, '#dbeafe', 1.6)
    circle(ctx, sx(a), sy(1), 4, PAL.orange, '#ffedd5', 1.6)
    textAt(ctx, '(0,1)', sx(0) - 16, sy(1) + 2, 9, PAL.blue)
    textAt(ctx, '(1,0)', sx(1) + 2, sy(0) + 12, 9, PAL.orange)
    textAt(ctx, `(1,${a.toFixed(1)})`, sx(1) - 18, sy(a) - 10, 9, PAL.blue)
    textAt(ctx, `(${a.toFixed(1)},1)`, sx(a) + 18, sy(1) + 10, 9, PAL.orange)

    ctx.restore()

    k12Badge(ctx, 110, h - 42, `y = aˣ`, PAL.blue, '#eff6ff')
    k12Badge(ctx, 220, h - 42, `y = logₐ(x)`, PAL.orange, '#fff7ed')
    k12Badge(
      ctx,
      340,
      h - 42,
      isGt1 ? 'Đồng biến (a > 1)' : 'Nghịch biến (a < 1)',
      PAL.teal,
      '#f0fdfa',
    )
  },
)

// ============================================================================
// 5. cubic-oblique-survey (Math, g12)
// ============================================================================
const cubicObliqueSurvey = registerSliderFigure(
  {
    id: 'cubic-oblique-survey',
    subject: 'math',
    label: L(
      'Khảo sát hàm bậc ba & tiệm cận xiên',
      'Cubic & Oblique Asymptote Survey',
      '三次函数与斜渐近线',
      '三次関数と斜漸近線',
      '삼차함수와 사선점근선',
    ),
    w: 460,
    h: 270,
    fields: ['variant'],
    grades: ['g12'],
    variants: [
      V('cubic', 'Bậc ba y = x³ − 3x', 'Cubic y = x³ − 3x', '三次函数', '三次関数', '삼차함수'),
      V(
        'rational-oblique',
        'Phân thức (x²+x+1)/x',
        'Rational (x²+x+1)/x',
        '有理函数（斜渐近线）',
        '分数関数（斜漸近線）',
        '유리함수 (사선점근선)',
      ),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams) => {
    if (tinyGuard(ctx, w, h, PAL.blue)) return
    const variant = p.variant ?? 'cubic'
    const u = t0(p.tune)

    k12Title(
      ctx,
      w,
      variant === 'rational-oblique'
        ? L('y = (x² + x + 1)/x = x + 1 + 1/x', 'y = (x² + x + 1)/x = x + 1 + 1/x', '斜渐近线 y = x + 1', '斜漸近線 y = x + 1', '사선점근선 y = x + 1')
        : L('Khảo sát y = x³ − 3x', 'Survey of y = x³ − 3x', '三次函数极值与拐点', '三次関数の極値と変曲点', '삼차함수의 극값과 변곡점'),
    )

    const px = 26
    const py = 34
    const pw = w - 52
    const ph = h - 94

    if (variant === 'cubic') {
      const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, -2.6, 2.6, -4.0, 4.0, 1, 1)
      ctx.save()
      ctx.beginPath()
      ctx.rect(px + 1, py + 1, pw - 2, ph - 2)
      ctx.clip()

      ctx.strokeStyle = PAL.blue
      ctx.lineWidth = 2.4
      ctx.beginPath()
      for (let i = 0; i <= 140; i++) {
        const xx = -2.6 + (i / 140) * 5.2
        const yy = xx * xx * xx - 3 * xx
        if (i === 0) ctx.moveTo(sx(xx), sy(yy))
        else ctx.lineTo(sx(xx), sy(yy))
      }
      ctx.stroke()

      // Extrema & inflection
      circle(ctx, sx(-1), sy(2), 4.2, PAL.red, '#fee2e2', 1.7)
      circle(ctx, sx(1), sy(-2), 4.2, PAL.green, '#dcfce7', 1.7)
      circle(ctx, sx(0), sy(0), 4.2, PAL.violet, '#ede9fe', 1.7)
      textAt(ctx, 'CĐ(−1, 2)', sx(-1) - 4, sy(2) - 13, 9.5, PAL.red)
      textAt(ctx, 'CT(1, −2)', sx(1) + 4, sy(-2) + 14, 9.5, PAL.green)
      textAt(ctx, 'I(0,0)', sx(0) + 18, sy(0) - 9, 9.5, PAL.violet)

      // Tangent at slider x0
      const x0 = -2.0 + u * 4.0
      const y0 = x0 * x0 * x0 - 3 * x0
      const slope = 3 * x0 * x0 - 3
      k12Line(
        ctx,
        sx(x0 - 0.9),
        sy(y0 - slope * 0.9),
        sx(x0 + 0.9),
        sy(y0 + slope * 0.9),
        PAL.orange,
        1.8,
        true,
      )
      circle(ctx, sx(x0), sy(y0), 5, PAL.orange, '#ffedd5', 2)
      ctx.restore()

      const trend = Math.abs(slope) < 0.08 ? 'Cực trị (y′ = 0)' : slope > 0 ? 'Đồng biến (y′ > 0)' : 'Nghịch biến (y′ < 0)'
      textAt(ctx, `M(${x0.toFixed(2)}, ${y0.toFixed(2)})   y′ = ${slope.toFixed(2)}   ${trend}`, w / 2, h - 41, 10.5, PAL.slate)
    } else {
      const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, -4.8, 4.8, -5.0, 7.0, 1, 2)
      ctx.save()
      ctx.beginPath()
      ctx.rect(px + 1, py + 1, pw - 2, ph - 2)
      ctx.clip()

      // Vertical asymptote x = 0 & oblique asymptote y = x + 1
      k12Line(ctx, sx(0), py, sx(0), py + ph, PAL.red, 1.8, true)
      k12Line(ctx, sx(-4.8), sy(-3.8), sx(4.8), sy(5.8), PAL.amber, 1.8, true)
      textAt(ctx, 'TCĐ: x=0', sx(0) + 27, py + 14, 9.5, PAL.red)
      textAt(ctx, 'TCX: y=x+1', sx(2.8), sy(4.6), 9.5, PAL.amber)

      // Branches
      for (const [xa, xb] of [
        [-4.8, -0.18],
        [0.18, 4.8],
      ] as Array<[number, number]>) {
        ctx.strokeStyle = PAL.blue
        ctx.lineWidth = 2.3
        ctx.beginPath()
        for (let i = 0; i <= 80; i++) {
          const xx = xa + (i / 80) * (xb - xa)
          const yy = xx + 1 + 1 / xx
          if (i === 0) ctx.moveTo(sx(xx), sy(yy))
          else ctx.lineTo(sx(xx), sy(yy))
        }
        ctx.stroke()
      }

      circle(ctx, sx(-1), sy(-1), 4, PAL.red, '#fee2e2', 1.6)
      circle(ctx, sx(1), sy(3), 4, PAL.green, '#dcfce7', 1.6)
      textAt(ctx, 'CĐ(−1,−1)', sx(-1) - 18, sy(-1) - 12, 9, PAL.red)
      textAt(ctx, 'CT(1,3)', sx(1) + 20, sy(3) + 12, 9, PAL.green)

      const x0 = u < 0.5 ? -4.2 + (u / 0.5) * 3.7 : 0.5 + ((u - 0.5) / 0.5) * 3.7
      const y0 = x0 + 1 + 1 / x0
      const yAsym = x0 + 1
      k12Line(ctx, sx(x0), sy(y0), sx(x0), sy(yAsym), PAL.violet, 2)
      circle(ctx, sx(x0), sy(y0), 4.8, PAL.blue, '#dbeafe', 2)
      circle(ctx, sx(x0), sy(yAsym), 3.4, PAL.amber, '#fef3c7', 1.5)
      ctx.restore()

      textAt(
        ctx,
        `x=${x0.toFixed(2)}   y=${y0.toFixed(2)}   |y − (x+1)| = 1/|x| = ${(1 / Math.abs(x0)).toFixed(2)}`,
        w / 2,
        h - 41,
        10.5,
        PAL.slate,
      )
    }
  },
)

// ============================================================================
// 6. bayes-tree-prob (Math, g12, dual slider)
// ============================================================================
const bayesTreeProb = registerDualSliderFigure(
  {
    id: 'bayes-tree-prob',
    subject: 'math',
    label: L(
      'Sơ đồ cây & công thức Bayes',
      'Bayes Theorem Tree Diagram',
      '贝叶斯概率树',
      'ベイズの定理と樹形図',
      '베이즈 정리 확률 나무',
    ),
    w: 460,
    h: 260,
    fields: [],
    grades: ['g12'],
  },
  (ctx: Ctx, w: number, h: number, _p: LessonParams, _t: number, v0: number, v1: number) => {
    if (tinyGuard(ctx, w, h, PAL.violet)) return
    const pA = 0.05 + v0 * 0.9
    const pNotA = 1 - pA
    const pB_A = 0.05 + v1 * 0.9
    const pNotB_A = 1 - pB_A
    const pB_NotA = 0.2
    const pNotB_NotA = 0.8

    const pAB = pA * pB_A
    const pNotAB = pNotA * pB_NotA
    const pB = pAB + pNotAB
    const pA_B = pB > 1e-9 ? pAB / pB : 0

    k12Title(
      ctx,
      w,
      L(
        'Xác suất toàn phần & Công thức Bayes',
        'Total Probability & Bayes Posterior',
        '全概率与贝叶斯公式',
        '全確率とベイズの定理',
        '전확률과 베이즈 정리',
      ),
    )

    const x0 = 36
    const y0 = 114
    const x1 = 136
    const yA = 70
    const yNotA = 160
    const x2 = 252
    const ys = [52, 92, 140, 182]

    roundCard(ctx, 18, 32, 266, 174, PAL.grid, PAL.panel, 8)

    // Branches
    k12Line(ctx, x0, y0, x1, yA, PAL.blue, 2.2)
    k12Line(ctx, x0, y0, x1, yNotA, PAL.muted, 1.8)
    k12Line(ctx, x1, yA, x2, ys[0], PAL.sky, 2.4)
    k12Line(ctx, x1, yA, x2, ys[1], '#cbd5e1', 1.4)
    k12Line(ctx, x1, yNotA, x2, ys[2], PAL.amber, 2.4)
    k12Line(ctx, x1, yNotA, x2, ys[3], '#cbd5e1', 1.4)

    // Nodes
    circle(ctx, x0, y0, 5, PAL.slate, '#e2e8f0', 1.6)
    circle(ctx, x1, yA, 12, PAL.blue, '#dbeafe', 1.8)
    circle(ctx, x1, yNotA, 12, PAL.slate, '#f1f5f9', 1.6)
    textAt(ctx, 'A', x1, yA, 10.5, PAL.blue)
    textAt(ctx, 'Ā', x1, yNotA, 10.5, PAL.slate)

    textAt(ctx, `${pA.toFixed(2)}`, (x0 + x1) / 2 - 4, (y0 + yA) / 2 - 11, 9.5, PAL.blue)
    textAt(ctx, `${pNotA.toFixed(2)}`, (x0 + x1) / 2 - 4, (y0 + yNotA) / 2 + 12, 9.5, PAL.muted)

    const leaves: Array<[string, number, string, string]> = [
      [`B (${pAB.toFixed(3)})`, ys[0], PAL.sky, '#e0f2fe'],
      [`B̄ (${(pA * pNotB_A).toFixed(3)})`, ys[1], PAL.muted, '#f8fafc'],
      [`B (${pNotAB.toFixed(3)})`, ys[2], PAL.amber, '#fef3c7'],
      [`B̄ (${(pNotA * pNotB_NotA).toFixed(3)})`, ys[3], PAL.muted, '#f8fafc'],
    ]
    const condLabels = [pB_A.toFixed(2), pNotB_A.toFixed(2), pB_NotA.toFixed(2), pNotB_NotA.toFixed(2)]
    leaves.forEach(([txt, yy, col, bg], i) => {
      const parentY = i < 2 ? yA : yNotA
      textAt(ctx, condLabels[i], (x1 + x2) / 2 - 6, (parentY + yy) / 2 + (i % 2 === 0 ? -9 : 10), 9, col)
      circle(ctx, x2, yy, 5, col, bg, 1.5)
      textAlignAt(ctx, txt, x2 - 4, yy + (i % 2 === 0 ? -11 : 11), 8.5, col, 'right')
    })

    // Right summary panel
    const rx = 296
    const rw = w - rx - 18
    roundCard(ctx, rx, 32, rw, 174, PAL.grid, PAL.bg, 8)
    textAlignAt(ctx, 'Công thức toàn phần:', rx + 10, 48, 9.5, PAL.muted)
    textAlignAt(ctx, `P(B) = ${pAB.toFixed(3)} + ${pNotAB.toFixed(3)}`, rx + 10, 64, 9.5, PAL.slate)
    k12Badge(ctx, rx + rw / 2, 84, `P(B) = ${pB.toFixed(3)}`, PAL.violet, '#f5f3ff')

    k12Line(ctx, rx + 8, 102, rx + rw - 8, 102, PAL.grid, 1)
    textAlignAt(ctx, 'Hậu nghiệm Bayes:', rx + 10, 118, 9.5, PAL.muted)
    textAlignAt(ctx, 'P(A|B) = P(A∩B) / P(B)', rx + 10, 134, 9, PAL.slate)
    k12Badge(ctx, rx + rw / 2, 156, `P(A|B) = ${(pA_B * 100).toFixed(1)}%`, PAL.sky, '#e0f2fe')

    // Stacked bar comparing P(A|B) vs P(Ā|B)
    const bx = rx + 12
    const bw = rw - 24
    const by = 180
    roundCard(ctx, bx, by, bw, 14, PAL.grid, PAL.amber, 5)
    roundCard(ctx, bx, by, Math.max(4, bw * pA_B), 14, PAL.sky, PAL.sky, 5)
    textAt(ctx, `A|B`, bx + Math.max(14, bw * pA_B * 0.5), by + 7, 8, '#ffffff')
  },
  false,
  () => ['P(A)', 'P(B|A)  [P(B|Ā)=0.20]'],
  [0.28, 0.82],
)

// ============================================================================
// 7. riemann-integral-sum (Math, g12)
// ============================================================================
const riemannIntegralSum = registerSliderFigure(
  {
    id: 'riemann-integral-sum',
    subject: 'math',
    label: L(
      'Tổng Riemann hội tụ về tích phân',
      'Riemann Sum & Definite Integral',
      '黎曼和与定积分',
      'リーマン和と定積分',
      '리만 합과 정적분',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g12'],
    variants: [
      V('left', 'Tổng trái', 'Left Sum', '左黎曼和', '左リーマン和', '왼쪽 리만 합'),
      V('midpoint', 'Điểm giữa', 'Midpoint', '中点黎曼和', '中点リーマン和', '중점 리만 합'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams) => {
    if (tinyGuard(ctx, w, h, PAL.teal)) return
    const isMid = (p.variant ?? 'left') === 'midpoint'
    const n = 4 + Math.round(t0(p.tune) * 28) // 4..32
    const a = 0
    const b = 2
    const dx = (b - a) / n
    const f = (x: number) => x * x + 0.5
    const exact = 11 / 3

    k12Title(
      ctx,
      w,
      L(
        `∫₀² (x² + 0.5) dx = 11/3 ≈ 3.667  (n = ${n})`,
        `∫₀² (x² + 0.5) dx = 11/3 ≈ 3.667  (n = ${n})`,
        `∫₀² (x² + 0.5) dx = 11/3`,
        `∫₀² (x² + 0.5) dx = 11/3`,
        `∫₀² (x² + 0.5) dx = 11/3`,
      ),
    )

    const px = 34
    const py = 34
    const pw = w - 68
    const ph = h - 94
    const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, -0.2, 2.25, -0.3, 5.1, 0.5, 1)

    let sum = 0
    ctx.save()
    ctx.beginPath()
    ctx.rect(px + 1, py + 1, pw - 2, ph - 2)
    ctx.clip()

    for (let i = 0; i < n; i++) {
      const xi = a + i * dx
      const xSample = isMid ? xi + dx * 0.5 : xi
      const hVal = f(xSample)
      sum += hVal * dx
      const rx = sx(xi)
      const rw = Math.max(1, sx(xi + dx) - rx)
      const ry = sy(hVal)
      const rh = sy(0) - ry
      ctx.fillStyle = isMid ? 'rgba(13, 148, 136, 0.28)' : 'rgba(37, 99, 235, 0.24)'
      ctx.fillRect(rx, ry, rw, rh)
      ctx.strokeStyle = isMid ? PAL.teal : PAL.blue
      ctx.lineWidth = n > 20 ? 0.8 : 1.2
      ctx.strokeRect(rx, ry, rw, rh)
      if (isMid && n <= 16) {
        circle(ctx, sx(xSample), sy(hVal), 2.5, PAL.red, '#fee2e2', 1.2)
      }
    }

    // Exact parabola
    ctx.strokeStyle = PAL.orange
    ctx.lineWidth = 2.4
    ctx.beginPath()
    for (let i = 0; i <= 100; i++) {
      const xx = a + (i / 100) * (b - a)
      if (i === 0) ctx.moveTo(sx(xx), sy(f(xx)))
      else ctx.lineTo(sx(xx), sy(f(xx)))
    }
    ctx.stroke()
    ctx.restore()

    const err = Math.abs(sum - exact)
    k12Badge(ctx, 115, h - 42, `${isMid ? 'M' : 'L'}_${n} = ${sum.toFixed(4)}`, isMid ? PAL.teal : PAL.blue, '#f0fdfa')
    k12Badge(ctx, 235, h - 42, `Đúng = 3.6667`, PAL.orange, '#fff7ed')
    k12Badge(ctx, 355, h - 42, `Sai số = ${err.toFixed(4)}`, PAL.red, '#fef2f2')
  },
)

// ============================================================================
// 8. collision-2d-momentum (Physics, g10, runs:true)
// ============================================================================
const collision2dMomentum = registerSliderFigure(
  {
    id: 'collision-2d-momentum',
    subject: 'physics',
    label: L(
      'Va chạm 2D & bảo toàn động lượng',
      '2D Collision & Momentum Conservation',
      '二维碰撞与动量守恒',
      '2次元衝突と運動量保存',
      '2차원 충돌과 운동량 보존',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g10'],
    variants: [
      V('elastic-2d', 'Đàn hồi 2D', '2D Elastic', '二维弹性碰撞', '2次元弾性衝突', '2차원 탄성 충돌'),
      V('inelastic', 'Mềm (dính nhau)', 'Inelastic', '完全非弹性', '完全非弾性', '완전 비탄성'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => {
    if (tinyGuard(ctx, w, h, PAL.blue)) return
    const variant = p.variant ?? 'elastic-2d'
    const u = t0(p.tune)
    const phase = posMod(t, 4.0) // 0..4s cycle, collide at 1.6s
    const tc = 1.6

    const ax = 18
    const ay = 34
    const aw = 250
    const ah = h - 90
    roundCard(ctx, ax, ay, aw, ah, PAL.grid, PAL.panel, 8)
    const cx = ax + 132
    const cy = ay + ah / 2

    const v1 = 4.0 // m/s
    const m1 = 1.0

    // Right panel: vector triangle
    const rx = ax + aw + 12
    const rw = w - rx - 18
    roundCard(ctx, rx, ay, rw, ah, PAL.grid, PAL.bg, 8)
    textAt(ctx, 'Tam giác động lượng', rx + rw / 2, ay + 14, 9.5, PAL.slate)

    if (variant === 'elastic-2d') {
      const th1Deg = 18 + u * 54 // 18°..72°
      const th1 = (th1Deg * Math.PI) / 180
      const th2 = -(Math.PI / 2 - th1) // exact perpendicular for m1=m2
      const v1p = v1 * Math.cos(th1)
      const v2p = v1 * Math.sin(th1)

      k12Title(
        ctx,
        w,
        L(
          `Va chạm đàn hồi 2D (m₁=m₂=1kg, θ₁=${th1Deg.toFixed(0)}°)`,
          `2D Elastic (m₁=m₂=1kg, θ₁=${th1Deg.toFixed(0)}°)`,
          '二维弹性碰撞动量守恒',
          '2次元弾性衝突',
          '2차원 탄성 충돌',
        ),
      )

      const scalePx = 24
      const ballR = 10
      const th2Mag = Math.PI / 2 - th1 // |θ₂| so that θ₁ + |θ₂| = 90°
      // At impact (phase = tc), ball 1 center is at (cx, cy) and stationary ball 2 touches externally at distance 2R along p₂'
      const x20 = cx + 2 * ballR * Math.cos(th2Mag)
      const y20 = cy + 2 * ballR * Math.sin(th2Mag)
      let x1 = cx
      let y1 = cy
      let x2 = x20
      let y2 = y20
      if (phase < tc) {
        x1 = cx - (tc - phase) * v1 * scalePx * 0.65
        y1 = cy
        x2 = x20
        y2 = y20
      } else {
        const dt = phase - tc
        x1 = cx + dt * v1p * scalePx * 0.65 * Math.cos(th1)
        y1 = cy - dt * v1p * scalePx * 0.65 * Math.sin(th1)
        x2 = x20 + dt * v2p * scalePx * 0.65 * Math.cos(th2)
        y2 = y20 - dt * v2p * scalePx * 0.65 * Math.sin(th2)
      }

      // Guide rays
      k12Line(ctx, cx, cy, cx + 80 * Math.cos(th1), cy - 80 * Math.sin(th1), PAL.blue, 1, true)
      k12Line(ctx, x20, y20, x20 + 80 * Math.cos(th2), y20 - 80 * Math.sin(th2), PAL.orange, 1, true)
      k12Line(ctx, ax + 10, cy, ax + aw - 10, cy, PAL.grid, 1, true)

      circle(ctx, clamp(x1, ax + 14, ax + aw - 14), clamp(y1, ay + 14, ay + ah - 14), ballR, PAL.blue, '#dbeafe', 2)
      circle(ctx, clamp(x2, ax + 14, ax + aw - 14), clamp(y2, ay + 14, ay + ah - 14), ballR, PAL.orange, '#ffedd5', 2)
      textAt(ctx, 'm₁', clamp(x1, ax + 14, ax + aw - 14), clamp(y1, ay + 14, ay + ah - 14), 8.5, PAL.blue)
      textAt(ctx, 'm₂', clamp(x2, ax + 14, ax + aw - 14), clamp(y2, ay + 14, ay + ah - 14), 8.5, PAL.orange)

      // Vector triangle p1 = p1' + p2'
      const ox = rx + 24
      const oy = ay + ah * 0.56
      const vs = 29
      const p1x = ox + v1 * vs
      const p1y = oy
      const mpx = ox + v1p * Math.cos(th1) * vs
      const mpy = oy - v1p * Math.sin(th1) * vs
      drawArrow(ctx, ox, oy, p1x, p1y, PAL.slate, 2.2, 7)
      drawArrow(ctx, ox, oy, mpx, mpy, PAL.blue, 2.0, 6)
      drawArrow(ctx, mpx, mpy, p1x, p1y, PAL.orange, 2.0, 6)
      textAt(ctx, 'p₁', (ox + p1x) / 2, oy + 12, 9, PAL.slate)
      textAt(ctx, "p₁'", (ox + mpx) / 2 - 8, (oy + mpy) / 2 - 8, 9, PAL.blue)
      textAt(ctx, "p₂'", (mpx + p1x) / 2 + 10, (mpy + p1y) / 2 - 6, 9, PAL.orange)
      textAt(ctx, "p₁'⊥p₂' (90°)", rx + rw / 2, ay + ah - 22, 9.5, PAL.teal)

      textAt(
        ctx,
        `p₁=${(m1 * v1).toFixed(1)}  |p₁'|=${v1p.toFixed(2)}  |p₂'|=${v2p.toFixed(2)}  Σp'=4.00 N·s`,
        w / 2,
        h - 40,
        10.5,
        PAL.slate,
      )
    } else {
      const m2 = 0.5 + u * 2.5
      const vp = (m1 * v1) / (m1 + m2)
      const keBefore = 0.5 * m1 * v1 * v1
      const keAfter = 0.5 * (m1 + m2) * vp * vp
      const lossPct = ((keBefore - keAfter) / keBefore) * 100

      k12Title(
        ctx,
        w,
        L(
          `Va chạm mềm (m₁=1kg, m₂=${m2.toFixed(1)}kg)`,
          `Inelastic Collision (m₁=1kg, m₂=${m2.toFixed(1)}kg)`,
          '完全非弹性碰撞',
          '完全非弾性衝突',
          '완전 비탄성 충돌',
        ),
      )

      const r2 = 8 + m2 * 3.5
      const touchDist = 10 + r2
      let x1 = cx
      let x2 = cx + touchDist
      if (phase < tc) {
        x1 = cx - (tc - phase) * 58
        x2 = cx + touchDist
      } else {
        const dt = phase - tc
        x1 = cx + dt * vp * 16
        x2 = x1 + touchDist
      }

      k12Line(ctx, ax + 10, cy, ax + aw - 10, cy, PAL.grid, 1, true)
      circle(ctx, clamp(x1, ax + 14, ax + aw - 32), cy, 10, PAL.blue, '#dbeafe', 2)
      circle(ctx, clamp(x2, ax + 24, ax + aw - 16), cy, r2, PAL.orange, '#ffedd5', 2)
      textAt(ctx, 'm₁', clamp(x1, ax + 14, ax + aw - 32), cy, 8, PAL.blue)
      textAt(ctx, 'm₂', clamp(x2, ax + 24, ax + aw - 16), cy, 8, PAL.orange)

      // Vector comparison
      const ox = rx + 22
      const vs = 28
      drawArrow(ctx, ox, ay + 60, ox + m1 * v1 * vs, ay + 60, PAL.blue, 2.5, 7)
      textAt(ctx, `p₁ = ${(m1 * v1).toFixed(2)}`, rx + rw / 2, ay + 46, 9, PAL.blue)
      drawArrow(ctx, ox, ay + 96, ox + (m1 + m2) * vp * vs, ay + 96, PAL.teal, 2.5, 7)
      textAt(ctx, `p' = ${((m1 + m2) * vp).toFixed(2)}`, rx + rw / 2, ay + 82, 9, PAL.teal)
      k12Badge(ctx, rx + rw / 2, ay + 132, `Mất Wđ: ${lossPct.toFixed(0)}%`, PAL.red, '#fef2f2')

      textAt(
        ctx,
        `v' = m₁v₁/(m₁+m₂) = ${vp.toFixed(2)} m/s   Wđ: ${keBefore.toFixed(1)}→${keAfter.toFixed(1)} J`,
        w / 2,
        h - 40,
        10.5,
        PAL.slate,
      )
    }
  },
  true,
)

// ============================================================================
// 9. bernoulli-venturi (Physics, g10, runs:true)
// ============================================================================
const bernoulliVenturi = registerSliderFigure(
  {
    id: 'bernoulli-venturi',
    subject: 'physics',
    label: L(
      'Ống Venturi & định luật Bernoulli',
      'Bernoulli & Venturi Tube',
      '伯努利原理与文丘里管',
      'ベルヌーイの定理とベンチュリ管',
      '베르누이 법칙과 벤투리관',
    ),
    w: 460,
    h: 250,
    fields: [],
    grades: ['g10'],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => {
    if (tinyGuard(ctx, w, h, PAL.cyan)) return
    const u = t0(p.tune)
    const rho = 1000 // kg/m^3
    const v1 = 0.8 // m/s
    const p1 = 6000 // Pa (gauge)
    const ratio = 0.5 + u * 0.35 // r2 / r1
    const v2 = v1 / (ratio * ratio)
    const p2 = p1 - 0.5 * rho * (v2 * v2 - v1 * v1)
    const g = 9.81
    const h1m = p1 / (rho * g)
    const h2m = p2 / (rho * g)

    k12Title(
      ctx,
      w,
      L(
        'P₁ + ½ρv₁² = P₂ + ½ρv₂²  (Ống Venturi)',
        'P₁ + ½ρv₁² = P₂ + ½ρv₂²  (Venturi Tube)',
        '伯努利方程：P₁+½ρv₁² = P₂+½ρv₂²',
        'ベルヌーイの定理（ベンチュリ管）',
        '베르누이 방정식 (벤투리관)',
      ),
    )

    const tubeY = 152
    const R1 = 30
    const R2 = R1 * ratio
    const xL = 32
    const xR = w - 32
    const xT1 = 155
    const xT2 = 205
    const xT3 = 255
    const xT4 = 305

    const halfH = (xx: number) => {
      if (xx <= xT1 || xx >= xT4) return R1
      if (xx >= xT2 && xx <= xT3) return R2
      if (xx < xT2) {
        const s = (xx - xT1) / (xT2 - xT1)
        const ease = 0.5 - 0.5 * Math.cos(Math.PI * s)
        return R1 + (R2 - R1) * ease
      }
      const s = (xx - xT3) / (xT4 - xT3)
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * s)
      return R2 + (R1 - R2) * ease
    }

    // Manometer tubes — measure static head surfaces from the SAME horizontal pipe axis datum (tubeY)
    const mx1 = 96
    const mx2 = 230
    const colTop = 44
    const colBot1 = tubeY - R1
    const colBot2 = tubeY - R2
    const maxHead = colBot1 - colTop
    const colH1 = clamp((p1 / 6500) * maxHead, 6, maxHead - 4)
    const colH2 = clamp((p2 / 6500) * maxHead, 0, maxHead - 4)
    const ySurf1 = colBot1 - colH1
    const ySurf2 = clamp(colBot1 - colH2, colTop + 4, colBot2 - 4)

    // Draw manometer glass & water
    const drawMono = (mx: number, bot: number, ySurf: number, label: string, col: string) => {
      roundCard(ctx, mx - 8, colTop, 16, bot - colTop + 4, PAL.slate, '#f8fafc', 3)
      ctx.fillStyle = col
      ctx.fillRect(mx - 6, ySurf, 12, Math.max(2, bot - ySurf + 2))
      textAt(ctx, label, mx, colTop - 8, 9, PAL.slate)
    }
    drawMono(mx1, colBot1, ySurf1, `h₁=${(h1m * 100).toFixed(0)}cm`, 'rgba(14,165,233,0.65)')
    drawMono(mx2, colBot2, ySurf2, `h₂=${(h2m * 100).toFixed(0)}cm`, 'rgba(245,158,11,0.72)')

    // Difference marker
    k12Line(ctx, mx1 + 12, ySurf1, mx2 - 12, ySurf1, PAL.sky, 1, true)
    k12Line(ctx, mx2 - 14, ySurf1, mx2 - 14, ySurf2, PAL.red, 1.5)
    textAt(ctx, 'ΔP', mx2 - 26, (ySurf1 + ySurf2) / 2, 9, PAL.red)

    // Pipe fill
    ctx.beginPath()
    for (let xx = xL; xx <= xR; xx += 4) {
      const yy = tubeY - halfH(xx)
      if (xx === xL) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    for (let xx = xR; xx >= xL; xx -= 4) {
      ctx.lineTo(xx, tubeY + halfH(xx))
    }
    ctx.closePath()
    ctx.fillStyle = '#e0f2fe'
    ctx.fill()
    ctx.strokeStyle = PAL.slate
    ctx.lineWidth = 2
    ctx.stroke()

    // Streamlines & animated droplets (warped by cumulative ∫A(x)dx so throat speeds up physically)
    const warpSamples = 64
    const cumTime: number[] = [0]
    for (let i = 1; i <= warpSamples; i++) {
      const xx = xL + (i / warpSamples) * (xR - xL)
      const rNorm = halfH(xx) / R1
      cumTime.push(cumTime[i - 1] + rNorm * rNorm)
    }
    const totalCum = cumTime[warpSamples]
    const xAtTimeFrac = (f: number): number => {
      const target = clamp(f, 0, 1) * totalCum
      let lo = 0
      let hi = warpSamples
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1
        if (cumTime[mid] < target) lo = mid
        else hi = mid
      }
      const span = Math.max(1e-6, cumTime[hi] - cumTime[lo])
      const tLoc = (target - cumTime[lo]) / span
      return xL + ((lo + tLoc) / warpSamples) * (xR - xL)
    }

    for (const frac of [-0.55, 0, 0.55]) {
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.35)'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      for (let xx = xL; xx <= xR; xx += 4) {
        const yy = tubeY + frac * halfH(xx)
        if (xx === xL) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()

      for (let k = 0; k < 5; k++) {
        const raw = posMod(t * 0.38 + k * 0.2 + frac * 0.11, 1)
        const xx = xAtTimeFrac(raw)
        const yy = tubeY + frac * halfH(xx)
        const inThroat = xx > xT2 && xx < xT3
        const tailLen = inThroat ? clamp(10 * (v2 / v1) * 0.5, 8, 22) : 6
        k12Line(ctx, xx - tailLen, yy, xx, yy, inThroat ? PAL.orange : PAL.sky, 2.2)
        circle(ctx, xx, yy, 2.4, inThroat ? PAL.orange : PAL.blue, '#ffffff', 1)
      }
    }

    textAt(ctx, `v₁=${v1.toFixed(2)} m/s   P₁=${(p1 / 1000).toFixed(2)} kPa`, 108, tubeY + R1 + 14, 9.5, PAL.blue)
    textAt(ctx, `v₂=${v2.toFixed(2)} m/s   P₂=${(p2 / 1000).toFixed(2)} kPa`, 288, tubeY + R1 + 14, 9.5, PAL.orange)
    textAt(
      ctx,
      `Tổng H = P + ½ρv² = ${((p1 + 0.5 * rho * v1 * v1) / 1000).toFixed(2)} kPa (không đổi)`,
      w / 2,
      h - 38,
      10,
      PAL.slate,
    )
  },
  true,
)

// ============================================================================
// 10. shm-phasor-energy (Physics, g11, runs:true)
// ============================================================================
const shmPhasorEnergy = registerSliderFigure(
  {
    id: 'shm-phasor-energy',
    subject: 'physics',
    label: L(
      'Dao động điều hòa: Fresnel, năng lượng & tắt dần',
      'SHM: Phasor, Energy & Damping',
      '简谐振动：相量、能量与阻尼',
      '単振動：回転ベクトル・エネルギー・減衰',
      '단진동: 페이저·에너지·감쇠',
    ),
    w: 480,
    h: 260,
    fields: ['variant'],
    grades: ['g11'],
    variants: [
      V('phasor', 'Giản đồ Fresnel', 'Fresnel Phasor', '旋转相量', '回転ベクトル', '회전 페이저'),
      V('energy', 'Động / Thế năng', 'KE + PE = W', '动能与势能', '運動・位置エネルギー', '운동/위치에너지'),
      V('damped', 'Tắt dần', 'Damped SHM', '阻尼振动', '減衰振動', '감쇠 진동'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => {
    if (tinyGuard(ctx, w, h, PAL.blue)) return
    const variant = p.variant ?? 'phasor'
    const u = t0(p.tune)

    if (variant === 'phasor') {
      const omega = 1.2 + u * 2.8
      const A = 4 // cm
      const ang = omega * t
      const xVal = A * Math.cos(ang)

      k12Title(
        ctx,
        w,
        L(
          `Fresnel: x(t) = 4 cos(${omega.toFixed(1)}t) cm`,
          `Fresnel: x(t) = 4 cos(${omega.toFixed(1)}t) cm`,
          '简谐振动旋转相量',
          '回転ベクトルと単振動',
          '프레넬 페이저와 단진동',
        ),
      )

      const cx = 86
      const cy = 122
      const r = 54
      roundCard(ctx, 18, 34, 136, 174, PAL.grid, PAL.bg, 8)
      k12Line(ctx, cx - r - 8, cy, cx + r + 8, cy, PAL.axis, 1)
      k12Line(ctx, cx, cy - r - 8, cx, cy + r + 8, PAL.axis, 1)
      circle(ctx, cx, cy, r, '#cbd5e1', '#f8fafc', 1.4)

      const px = cx - r * Math.sin(ang) // counter-clockwise rotation matching standard Fresnel phasor convention
      const py = cy - r * Math.cos(ang)
      drawArrow(ctx, cx, cy, px, py, PAL.blue, 2.2, 7)
      circle(ctx, cx, py, 4, PAL.red, '#fee2e2', 1.6)
      k12Line(ctx, px, py, cx, py, PAL.red, 1.3, true)

      const gx = 172
      const gy = 34
      const gw = w - gx - 18
      const gh = 174
      roundCard(ctx, gx, gy, gw, gh, PAL.grid, PAL.bg, 8)
      k12Line(ctx, gx, cy, gx + gw, cy, PAL.axis, 1)
      k12Line(ctx, cx, py, gx, py, PAL.red, 1.2, true)

      ctx.strokeStyle = PAL.blue
      ctx.lineWidth = 2.2
      ctx.beginPath()
      for (let i = 0; i <= 140; i++) {
        const dt = (i / 140) * 5.0
        const yy = cy - r * Math.cos(omega * (t - dt))
        const xx = gx + (i / 140) * gw
        if (i === 0) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
      circle(ctx, gx, py, 4.5, PAL.red, '#fee2e2', 1.8)
      textAt(ctx, `ω=${omega.toFixed(1)} rad/s   T=${((2 * Math.PI) / omega).toFixed(2)}s   x=${xVal.toFixed(2)} cm`, w / 2, h - 40, 10.5, PAL.slate)
    } else if (variant === 'energy') {
      const A = 4
      const omega = 1.5 + u * 2.0
      const phi = omega * t
      const x = A * Math.cos(phi)
      const W = 80 // mJ
      const wt = W * Math.cos(phi) * Math.cos(phi)
      const wd = W - wt

      k12Title(
        ctx,
        w,
        L(
          'Cơ năng bảo toàn: W = Wđ + Wt = 80 mJ',
          'Energy Conservation: W = KE + PE = 80 mJ',
          '简谐振动能量守恒',
          'エネルギー保存：W = K + U',
          '역학적 에너지 보존',
        ),
      )

      // Top spring-mass schematic
      roundCard(ctx, 20, 34, w - 40, 82, PAL.grid, PAL.panel, 8)
      const midX = w / 2
      const bx = midX + (x / A) * 120
      k12Line(ctx, 36, 48, 36, 102, PAL.slate, 4)
      // Zigzag spring
      ctx.strokeStyle = PAL.slate
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(36, 75)
      const coils = 12
      for (let i = 1; i < coils; i++) {
        const sx = 36 + ((bx - 22 - 36) * i) / coils
        const sy = 75 + (i % 2 === 0 ? -9 : 9)
        ctx.lineTo(sx, sy)
      }
      ctx.lineTo(bx - 22, 75)
      ctx.stroke()
      roundCard(ctx, bx - 22, 57, 44, 36, PAL.blue, '#dbeafe', 6)
      textAt(ctx, 'm', bx, 75, 11, PAL.blue)
      k12Line(ctx, midX, 42, midX, 108, PAL.muted, 1, true)
      textAt(ctx, '−A', midX - 120, 108, 9, PAL.muted)
      textAt(ctx, 'O', midX, 108, 9, PAL.muted)
      textAt(ctx, '+A', midX + 120, 108, 9, PAL.muted)

      // Bottom energy bar chart
      const by = 132
      const bh = 74
      roundCard(ctx, 20, by, w - 40, bh, PAL.grid, PAL.bg, 8)
      const barW = 140
      const drawBar = (lbl: string, val: number, y: number, col: string) => {
        textAlignAt(ctx, lbl, 36, y, 10, PAL.slate)
        roundCard(ctx, 130, y - 7, barW * 1.9, 14, PAL.grid, '#f1f5f9', 5)
        roundCard(ctx, 130, y - 7, Math.max(3, (val / W) * barW * 1.9), 14, col, col, 5)
        textAlignAt(ctx, `${val.toFixed(1)} mJ`, 406, y, 9.5, col)
      }
      drawBar('Wđ (Động năng)', wd, by + 18, PAL.orange)
      drawBar('Wt (Thế năng)', wt, by + 39, PAL.sky)
      drawBar('W = Wđ + Wt', W, by + 60, PAL.green)

      textAt(ctx, `x = ${x.toFixed(2)} cm   |   ω = ${omega.toFixed(1)} rad/s`, w / 2, h - 40, 10.5, PAL.slate)
    } else {
      const gamma = 0.06 + u * 0.44
      const omega = 5.2
      k12Title(
        ctx,
        w,
        L(
          `Dao động tắt dần: x = A·e^(−γt)·cos(ωt)   (γ = ${gamma.toFixed(2)} s⁻¹)`,
          `Damped SHM: x = A·e^(−γt)·cos(ωt)   (γ = ${gamma.toFixed(2)} s⁻¹)`,
          '阻尼振动包络线',
          '減衰振動と包絡線',
          '감쇠 진동과 포락선',
        ),
      )

      const px = 28
      const py = 36
      const pw = w - 56
      const ph = h - 94
      const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, 0, 8, -4.6, 4.6, 1, 2)

      // Envelope ±4 e^(-γt)
      for (const sgn of [-1, 1]) {
        ctx.save()
        drawDash(ctx, true, [5, 4])
        ctx.strokeStyle = PAL.amber
        ctx.lineWidth = 1.5
        ctx.beginPath()
        for (let i = 0; i <= 120; i++) {
          const tt = (i / 120) * 8
          const yy = sgn * 4 * Math.exp(-gamma * tt)
          if (i === 0) ctx.moveTo(sx(tt), sy(yy))
          else ctx.lineTo(sx(tt), sy(yy))
        }
        ctx.stroke()
        ctx.restore()
      }

      // Curve
      ctx.strokeStyle = PAL.blue
      ctx.lineWidth = 2.1
      ctx.beginPath()
      for (let i = 0; i <= 240; i++) {
        const tt = (i / 240) * 8
        const yy = 4 * Math.exp(-gamma * tt) * Math.cos(omega * tt)
        if (i === 0) ctx.moveTo(sx(tt), sy(yy))
        else ctx.lineTo(sx(tt), sy(yy))
      }
      ctx.stroke()

      const tMark = posMod(t * 0.9, 8)
      const yMark = 4 * Math.exp(-gamma * tMark) * Math.cos(omega * tMark)
      circle(ctx, sx(tMark), sy(yMark), 4.6, PAL.red, '#fee2e2', 1.8)
      textAt(ctx, `Biên độ còn lại tại t=${tMark.toFixed(1)}s: ${(4 * Math.exp(-gamma * tMark)).toFixed(2)} cm`, w / 2, h - 40, 10.5, PAL.slate)
    }
  },
  true,
)

// ============================================================================
// 11. doppler-beats-lab (Physics, g11, runs:true)
// ============================================================================
const dopplerBeatsLab = registerSliderFigure(
  {
    id: 'doppler-beats-lab',
    subject: 'physics',
    label: L(
      'Hiệu ứng Doppler & hiện tượng phách',
      'Doppler Effect & Wave Beats',
      '多普勒效应与拍频',
      'ドップラー効果とうなり',
      '도플러 효과와 맥놀이',
    ),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['g11'],
    variants: [
      V('doppler', 'Hiệu ứng Doppler', 'Doppler Effect', '多普勒效应', 'ドップラー効果', '도플러 효과'),
      V('beats', 'Phách (giao thoa sóng)', 'Wave Beats', '拍频', 'うなり', '맥놀이'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => {
    if (tinyGuard(ctx, w, h, PAL.violet)) return
    const variant = p.variant ?? 'doppler'
    const u = t0(p.tune)

    if (variant === 'doppler') {
      const c = 340
      const f0 = 440
      const beta = u * 0.65 // vs / c
      const vs = beta * c
      const fFront = f0 / (1 - beta)
      const fBack = f0 / (1 + beta)

      k12Title(
        ctx,
        w,
        L(
          `Doppler: vₛ = ${vs.toFixed(0)} m/s (${(beta * 100).toFixed(0)}% c)`,
          `Doppler: vₛ = ${vs.toFixed(0)} m/s (${(beta * 100).toFixed(0)}% c)`,
          '多普勒效应波前',
          'ドップラー効果の波面',
          '도플러 효과 파면',
        ),
      )

      const bx = 20
      const by = 34
      const bw = w - 40
      const bh = h - 90
      roundCard(ctx, bx, by, bw, bh, PAL.grid, PAL.panel, 8)
      const cy = by + bh / 2
      const srcX = bx + bw * 0.56
      const cPx = 42 // px/s scaled speed

      ctx.save()
      ctx.beginPath()
      ctx.rect(bx + 1, by + 1, bw - 2, bh - 2)
      ctx.clip()

      const emitPeriod = 0.42
      const numWaves = 9
      const fracPhase = posMod(t, emitPeriod)
      for (let i = 0; i < numWaves; i++) {
        const age = fracPhase + i * emitPeriod
        const cx = srcX - beta * cPx * age
        const rad = cPx * age
        const alpha = clamp(1 - i / numWaves, 0.14, 0.85)
        ctx.strokeStyle = `rgba(37, 99, 235, ${alpha.toFixed(2)})`
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(cx, cy, Math.max(2, rad), 0, Math.PI * 2)
        ctx.stroke()
      }

      drawArrow(ctx, srcX, cy, srcX + 22 + beta * 32, cy, PAL.orange, 2, 6)
      circle(ctx, srcX, cy, 7, PAL.red, '#fee2e2', 2)
      textAt(ctx, 'S', srcX, cy, 8.5, PAL.red)
      ctx.restore()

      k12Badge(ctx, 108, h - 41, `f_sau = ${fBack.toFixed(0)} Hz`, PAL.blue, '#eff6ff')
      k12Badge(ctx, 230, h - 41, `f₀ = 440 Hz`, PAL.slate, '#f1f5f9')
      k12Badge(ctx, 352, h - 41, `f_trước = ${fFront.toFixed(0)} Hz`, PAL.red, '#fef2f2')
    } else {
      const f1 = 10
      const df = 0.5 + u * 2.5
      const f2 = f1 + df
      k12Title(
        ctx,
        w,
        L(
          `Phách: f₁=${f1}Hz, f₂=${f2.toFixed(1)}Hz → f_phách = ${df.toFixed(1)}Hz`,
          `Beats: f₁=${f1}Hz, f₂=${f2.toFixed(1)}Hz → f_beat = ${df.toFixed(1)}Hz`,
          '拍频包络线',
          'うなりの包絡線',
          '맥놀이 포락선',
        ),
      )

      const px = 22
      const py = 34
      const pw = w - 44
      const ph = h - 90
      roundCard(ctx, px, py, pw, ph, PAL.grid, PAL.bg, 8)
      const midY = py + ph / 2
      const amp = ph * 0.21
      const Tspan = 2.0

      k12Line(ctx, px, midY, px + pw, midY, PAL.axis, 1)

      // Envelope ±2 cos(π·Δf·t)
      for (const sgn of [-1, 1]) {
        ctx.save()
        drawDash(ctx, true, [5, 4])
        ctx.strokeStyle = PAL.amber
        ctx.lineWidth = 1.6
        ctx.beginPath()
        for (let i = 0; i <= 140; i++) {
          const tt = (i / 140) * Tspan
          const env = sgn * 2 * Math.cos(Math.PI * df * tt)
          const xx = px + (i / 140) * pw
          const yy = midY - env * amp
          if (i === 0) ctx.moveTo(xx, yy)
          else ctx.lineTo(xx, yy)
        }
        ctx.stroke()
        ctx.restore()
      }

      // Combined wave scrolling subtly
      ctx.strokeStyle = PAL.violet
      ctx.lineWidth = 1.9
      ctx.beginPath()
      for (let i = 0; i <= 260; i++) {
        const tt = (i / 260) * Tspan + t * 0.08
        const val = Math.cos(2 * Math.PI * f1 * tt) + Math.cos(2 * Math.PI * f2 * tt)
        const xx = px + (i / 260) * pw
        const yy = midY - val * amp
        if (i === 0) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()

      textAt(ctx, `y = cos(2πf₁t) + cos(2πf₂t) = 2cos(πΔft)·cos(2πf_tb·t)   T_phách = ${(1 / df).toFixed(2)}s`, w / 2, h - 40, 10, PAL.slate)
    }
  },
  true,
)

// ============================================================================
// 12. charge-in-capacitor-2d (Physics, g11, runs:true)
// ============================================================================
const chargeInCapacitor2d = registerSliderFigure(
  {
    id: 'charge-in-capacitor-2d',
    subject: 'physics',
    label: L(
      'Điện tích chuyển động trong tụ điện phẳng',
      'Charge in Parallel-Plate Capacitor',
      '平行板电容器中的带电粒子',
      '平行板コンデンサー内の荷電粒子',
      '평행판 축전기 속 전하 운동',
    ),
    w: 460,
    h: 250,
    fields: [],
    grades: ['g11'],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => {
    if (tinyGuard(ctx, w, h, PAL.orange)) return
    // Real proton physics: q/m = 9.576e7 C/kg, L=0.10m, d=0.06m, v0=1e5 m/s
    const u = t0(p.tune)
    const U = 5 + u * 55 // 5..60 V
    const d = 0.06 // m
    const Lplate = 0.1 // m
    const v0 = 1.0e5 // m/s
    const qm = 9.576e7 // C/kg (proton)
    const E = U / d // V/m
    const coeff = (qm * E) / (2 * v0 * v0) // y = coeff * x^2
    const yEnd = coeff * Lplate * Lplate
    const maxDefl = d / 2 // enters mid-gap

    k12Title(
      ctx,
      w,
      L(
        'Quỹ đạo parabol: y = (|q|E / 2mv₀²)·x²',
        'Parabolic Path: y = (|q|E / 2mv₀²)·x²',
        '抛物线轨迹 y = (qE/2mv₀²)x²',
        '放物線軌道 y = (qE/2mv₀²)x²',
        '포물선 궤적 y = (qE/2mv₀²)x²',
      ),
    )

    const xPlateL = 78
    const platePxW = 240
    const yTop = 50
    const platePxH = 128
    const yMid = yTop + platePxH / 2
    const scaleX = platePxW / Lplate
    const scaleY = platePxH / d

    // E-field background & arrows
    ctx.fillStyle = 'rgba(254, 243, 199, 0.35)'
    ctx.fillRect(xPlateL, yTop, platePxW, platePxH)
    for (let i = 0; i < 6; i++) {
      const ex = xPlateL + 22 + i * 39
      drawArrow(ctx, ex, yTop + 10, ex, yTop + platePxH - 10, 'rgba(217, 119, 6, 0.45)', 1.2, 5)
    }

    // Top (+) and Bottom (-) plates
    roundCard(ctx, xPlateL, yTop - 9, platePxW, 9, PAL.red, '#fecaca', 2)
    roundCard(ctx, xPlateL, yTop + platePxH, platePxW, 9, PAL.blue, '#bfdbfe', 2)
    textAt(ctx, '+  +  +  +  +  +  +', xPlateL + platePxW / 2, yTop - 15, 9, PAL.red)
    textAt(ctx, '−  −  −  −  −  −  −', xPlateL + platePxW / 2, yTop + platePxH + 16, 9, PAL.blue)
    textAt(ctx, 'E', xPlateL - 12, yMid - 14, 10, PAL.amber)

    // Trajectory
    const xHit = yEnd > maxDefl ? Math.sqrt(maxDefl / coeff) : Lplate
    ctx.strokeStyle = PAL.orange
    ctx.lineWidth = 2.3
    ctx.beginPath()
    ctx.moveTo(xPlateL - 44, yMid)
    ctx.lineTo(xPlateL, yMid)
    for (let i = 1; i <= 60; i++) {
      const xx = (i / 60) * xHit
      const yy = coeff * xx * xx
      ctx.lineTo(xPlateL + xx * scaleX, yMid + yy * scaleY)
    }
    ctx.stroke()

    // Tangent exit ray if it escapes capacitor
    const escaped = yEnd <= maxDefl
    if (escaped) {
      const slope = 2 * coeff * Lplate
      const xOutEnd = Lplate + 0.036
      const yOutEnd = yEnd + slope * 0.036
      k12Line(
        ctx,
        xPlateL + Lplate * scaleX,
        yMid + yEnd * scaleY,
        xPlateL + xOutEnd * scaleX,
        clamp(yMid + yOutEnd * scaleY, 34, yTop + platePxH + 22),
        PAL.orange,
        1.8,
        true,
      )
    }

    // Animated proton
    const totalX = escaped ? Lplate + 0.036 : xHit
    const prog = posMod(t * 0.45, 1)
    const xp = prog * (totalX + 0.018) - 0.018
    let pxDraw = xPlateL + xp * scaleX
    let pyDraw = yMid
    if (xp > 0 && xp <= xHit) {
      pyDraw = yMid + coeff * xp * xp * scaleY
    } else if (xp > xHit && escaped) {
      const slope = 2 * coeff * Lplate
      pyDraw = yMid + (yEnd + slope * (xp - Lplate)) * scaleY
    }
    pxDraw = clamp(pxDraw, 22, w - 18)
    pyDraw = clamp(pyDraw, 34, yTop + platePxH + 4)
    circle(ctx, pxDraw, pyDraw, 6.2, PAL.red, '#fee2e2', 2)
    textAt(ctx, '+', pxDraw, pyDraw, 10, PAL.red)

    textAt(
      ctx,
      escaped
        ? `U=${U.toFixed(0)}V  E=${E.toFixed(0)} V/m  Δy=${(yEnd * 100).toFixed(2)} cm (Thoát ra)`
        : `U=${U.toFixed(0)}V  E=${E.toFixed(0)} V/m  Chạm bản âm tại x=${(xHit * 100).toFixed(1)} cm`,
      w / 2,
      h - 38,
      10.5,
      escaped ? PAL.teal : PAL.red,
    )
  },
  true,
)

// ============================================================================
// 13. ideal-gas-kinetic-2d (Physics, g12, runs:true)
// ============================================================================
const idealGasKinetic2d = registerSliderFigure(
  {
    id: 'ideal-gas-kinetic-2d',
    subject: 'physics',
    label: L(
      'Khí lý tưởng: Boyle, Charles & Brown',
      'Ideal Gas: Boyle, Charles & Brownian',
      '理想气体：玻意耳、查理与布朗运动',
      '理想気体：ボイル・シャルル・ブラウン運動',
      '이상기체: 보일·샤를·브라운 운동',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g12'],
    variants: [
      V('boyle', 'Boyle (T=const)', 'Boyle (Isothermal)', '玻意耳定律', 'ボイルの法則', '보일 법칙'),
      V('charles', 'Charles (p=const)', 'Charles (Isobaric)', '查理定律', 'シャルルの法則', '샤를 법칙'),
      V('brownian', 'Chuyển động Brown', 'Brownian Motion', '布朗运动', 'ブラウン運動', '브라운 운동'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => {
    if (tinyGuard(ctx, w, h, PAL.sky)) return
    const variant = p.variant ?? 'boyle'
    const u = t0(p.tune)

    const bx = 22
    const by = 40
    const maxBW = 210
    const bh = 152

    if (variant === 'boyle' || variant === 'charles') {
      const isBoyle = variant === 'boyle'
      const Vval = isBoyle ? 1.5 + u * 4.5 : 2.0 + u * 4.0 // L
      const Pval = isBoyle ? 12 / Vval : 1.0 // atm (pV=12)
      const Tval = isBoyle ? 300 : Vval * 100 // K (V/T=0.01)
      const chamberW = (Vval / 6.0) * (maxBW - 28) + 28
      const speedMult = isBoyle ? 1.0 : Math.sqrt(Tval / 300)

      k12Title(
        ctx,
        w,
        isBoyle
          ? L('Định luật Boyle: p·V = const (T = 300 K)', 'Boyle: p·V = const (T = 300 K)', '玻意耳定律 pV = 常数', 'ボイルの法則 pV = 一定', '보일 법칙 pV = 일정')
          : L('Định luật Charles: V/T = const (p = 1 atm)', 'Charles: V/T = const (p = 1 atm)', '查理定律 V/T = 常数', 'シャルルの法則 V/T = 一定', '샤를 법칙 V/T = 일정'),
      )

      // Gas cylinder + piston
      roundCard(ctx, bx, by, maxBW + 12, bh, PAL.grid, '#f1f5f9', 6)
      ctx.fillStyle = isBoyle ? 'rgba(14, 165, 233, 0.16)' : `rgba(249, 115, 22, ${(0.08 + u * 0.22).toFixed(2)})`
      ctx.fillRect(bx + 2, by + 2, chamberW, bh - 4)

      // Animated molecules bouncing deterministically
      const count = 20
      for (let i = 0; i < count; i++) {
        const vx = ((i * 37) % 19 + 7) * (i % 2 === 0 ? 1 : -1) * speedMult
        const vy = ((i * 53) % 17 + 8) * (i % 3 === 0 ? 1 : -1) * speedMult
        const spanX = Math.max(8, chamberW - 12)
        const spanY = bh - 16
        const rx = posMod((i * 29.7 + vx * t * 3.1) / spanX, 2)
        const ry = posMod((i * 41.3 + vy * t * 3.1) / spanY, 2)
        const mx = bx + 6 + (rx <= 1 ? rx : 2 - rx) * spanX
        const my = by + 8 + (ry <= 1 ? ry : 2 - ry) * spanY
        circle(ctx, mx, my, 3.2, isBoyle ? PAL.sky : PAL.orange, '#ffffff', 1.2)
      }

      // Piston head + rod
      roundCard(ctx, bx + chamberW, by + 2, 10, bh - 4, PAL.slate, '#cbd5e1', 2)
      k12Line(ctx, bx + chamberW + 10, by + bh / 2, bx + maxBW + 22, by + bh / 2, PAL.slate, 4)

      // Side graph panel
      const gx = 256
      const gy = 40
      const gw = w - gx - 20
      const gh = bh
      if (isBoyle) {
        const { sx, sy } = drawGridPanel(ctx, gx, gy, gw, gh, 0, 6.8, 0, 9.2, 2, 2)
        ctx.strokeStyle = PAL.sky
        ctx.lineWidth = 2.1
        ctx.beginPath()
        for (let i = 0; i <= 80; i++) {
          const vv = 1.3 + (i / 80) * 5.1
          const pp = 12 / vv
          if (i === 0) ctx.moveTo(sx(vv), sy(pp))
          else ctx.lineTo(sx(vv), sy(pp))
        }
        ctx.stroke()
        circle(ctx, sx(Vval), sy(Pval), 5, PAL.red, '#fee2e2', 1.8)
        textAt(ctx, 'V (L)', gx + gw - 18, gy + gh - 8, 8.5, PAL.muted)
        textAt(ctx, 'p (atm)', gx + 20, gy + 10, 8.5, PAL.muted)
        textAt(ctx, `V=${Vval.toFixed(2)} L   p=${Pval.toFixed(2)} atm   p·V=${(Pval * Vval).toFixed(1)}`, w / 2, h - 41, 10.5, PAL.slate)
      } else {
        const { sx, sy } = drawGridPanel(ctx, gx, gy, gw, gh, 0, 680, 0, 7.0, 200, 2)
        k12Line(ctx, sx(0), sy(0), sx(200), sy(2.0), PAL.amber, 1.4, true)
        k12Line(ctx, sx(200), sy(2.0), sx(600), sy(6.0), PAL.orange, 2.2)
        circle(ctx, sx(Tval), sy(Vval), 5, PAL.red, '#fee2e2', 1.8)
        textAt(ctx, 'T (K)', gx + gw - 18, gy + gh - 8, 8.5, PAL.muted)
        textAt(ctx, 'V (L)', gx + 16, gy + 10, 8.5, PAL.muted)
        textAt(ctx, `T=${Tval.toFixed(0)} K   V=${Vval.toFixed(2)} L   V/T=0.010 L/K`, w / 2, h - 41, 10.5, PAL.slate)
      }
    } else {
      // Brownian motion
      const tempFactor = 0.6 + u * 2.0
      k12Title(
        ctx,
        w,
        L(
          'Chuyển động Brown của hạt phấn hoa',
          'Brownian Motion of Pollen Grain',
          '布朗运动轨迹',
          'ブラウン運動の軌跡',
          '브라운 운동 궤적',
        ),
      )

      const px = 28
      const py = 36
      const pw = w - 56
      const ph = 160
      roundCard(ctx, px, py, pw, ph, PAL.grid, '#fffbeb', 8)

      // Small background gas molecules
      for (let i = 0; i < 28; i++) {
        const vx = ((i * 23) % 15 + 5) * (i % 2 === 0 ? 1 : -1) * tempFactor
        const vy = ((i * 41) % 13 + 6) * (i % 3 === 0 ? 1 : -1) * tempFactor
        const rx = posMod((i * 19.1 + vx * t * 4.5) / (pw - 14), 2)
        const ry = posMod((i * 31.7 + vy * t * 4.5) / (ph - 14), 2)
        circle(
          ctx,
          px + 7 + (rx <= 1 ? rx : 2 - rx) * (pw - 14),
          py + 7 + (ry <= 1 ? ry : 2 - ry) * (ph - 14),
          2.2,
          'rgba(2, 132, 199, 0.55)',
          '#e0f2fe',
          1,
        )
      }

      // O(1) tethered Brownian walk trail (Ornstein-Uhlenbeck decay 0.92^age)
      const steps = 28
      const windowLen = 56
      const stepTime = 0.28 / tempFactor
      const tPos = posMod(t, 120)
      const curStep = Math.floor(tPos / stepTime)
      const frac = posMod(tPos / stepTime, 1)
      const pts: Array<[number, number]> = []
      const walkPos = (idx: number): [number, number] => {
        let wx = 0
        let wy = 0
        const start = Math.max(0, idx - windowLen)
        for (let k = start; k <= idx; k++) {
          const ang = Math.sin(k * 12.9898) * 43758.5453
          const a = (ang - Math.floor(ang)) * Math.PI * 2
          const weight = Math.pow(0.92, idx - k)
          wx += Math.cos(a) * 18 * weight
          wy += Math.sin(a) * 14 * weight
        }
        return [px + pw / 2 + wx, py + ph / 2 + wy]
      }
      const startIdx = Math.max(0, curStep - steps)
      for (let k = startIdx; k <= curStep; k++) pts.push(walkPos(k))
      const [nx, ny] = walkPos(curStep + 1)
      const [cx, cy] = pts[pts.length - 1]
      const lx = cx + (nx - cx) * frac
      const ly = cy + (ny - cy) * frac
      pts.push([lx, ly])

      ctx.strokeStyle = PAL.amber
      ctx.lineWidth = 1.8
      ctx.beginPath()
      pts.forEach(([x, y], i) => {
        const clampedX = clamp(x, px + 12, px + pw - 12)
        const clampedY = clamp(y, py + 12, py + ph - 12)
        if (i === 0) ctx.moveTo(clampedX, clampedY)
        else ctx.lineTo(clampedX, clampedY)
      })
      ctx.stroke()

      circle(ctx, clamp(lx, px + 12, px + pw - 12), clamp(ly, py + 12, py + ph - 12), 10, PAL.orange, '#fed7aa', 2)
      textAt(ctx, `Nhiệt độ tương đối: ${(tempFactor * 250).toFixed(0)} K   (Tăng T → va chạm mạnh hơn)`, w / 2, h - 41, 10.5, PAL.slate)
    }
  },
  true,
)

// ============================================================================
// 14. bohr-spectra-xray (Physics, g12, runs:true)
// ============================================================================
const bohrSpectraXray = registerSliderFigure(
  {
    id: 'bohr-spectra-xray',
    subject: 'physics',
    label: L(
      'Mẫu nguyên tử Bohr, Laser & Tia X',
      'Bohr Spectra, Laser & X-Ray',
      '玻尔光谱、激光与X射线',
      'ボーア模型・レーザー・X線',
      '보어 스펙트럼·레이저·X선',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g12'],
    variants: [
      V('bohr-h', 'Quang phổ Hydro', 'Hydrogen Spectra', '氢原子光谱', '水素スペクトル', '수소 스펙트럼'),
      V('laser', 'Buồng Laser', 'Laser Cavity', '激光谐振腔', 'レーザー共振器', '레이저 공진기'),
      V('xray', 'Ống tia X Coolidge', 'Coolidge X-Ray Tube', 'X射线管', 'X線管', 'X선관'),
    ],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => {
    if (tinyGuard(ctx, w, h, PAL.violet)) return
    const variant = p.variant ?? 'bohr-h'
    const u = t0(p.tune)

    if (variant === 'bohr-h') {
      const transitions: Array<[number, number, string]> = [
        [2, 1, 'Lyman (UV)'],
        [3, 1, 'Lyman (UV)'],
        [3, 2, 'Balmer Hα'],
        [4, 2, 'Balmer Hβ'],
        [5, 2, 'Balmer Hγ'],
        [6, 2, 'Balmer Hδ'],
        [4, 3, 'Paschen (IR)'],
        [5, 3, 'Paschen (IR)'],
      ]
      const idx = Math.min(transitions.length - 1, Math.floor(u * transitions.length))
      const [nHi, nLo, series] = transitions[idx]
      const eHi = -13.6 / (nHi * nHi)
      const eLo = -13.6 / (nLo * nLo)
      const dE = eHi - eLo
      const lamNm = 1239.84 / dE
      const pCol = wavelengthToHex(lamNm)

      k12Title(ctx, w, L(`Chuyển mức Hydro: n=${nHi} → n=${nLo} (${series})`, `H Transition: n=${nHi} → n=${nLo}`, '氢原子能级跃迁', '水素原子エネルギー準位', '수소 원자 에너지 준위'))

      const lx = 34
      const rx = 310
      const yMap = (n: number) => {
        const e = -13.6 / (n * n)
        return 194 - ((e + 13.6) / 13.6) * 144
      }
      roundCard(ctx, 18, 34, w - 36, 174, PAL.grid, PAL.panel, 8)
      for (let n = 1; n <= 6; n++) {
        const yy = yMap(n)
        const active = n === nHi || n === nLo
        k12Line(ctx, lx, yy, rx, yy, active ? PAL.slate : '#cbd5e1', active ? 2 : 1.2)
        textAlignAt(ctx, `n=${n}`, lx + 2, yy - 7, 8.5, active ? PAL.slate : PAL.muted)
        textAlignAt(ctx, `${(-13.6 / (n * n)).toFixed(2)} eV`, rx + 10, yy, 8.5, active ? PAL.slate : PAL.muted)
      }

      // Electron falling animation
      const mx = 175
      const yA = yMap(nHi)
      const yB = yMap(nLo)
      const f = posMod(t * 0.75, 1)
      drawArrow(ctx, mx, yA, mx, yB, PAL.blue, 2.2, 7)
      circle(ctx, mx, yA + (yB - yA) * f, 5.2, PAL.blue, '#dbeafe', 1.8)

      // Emitted photon wave
      const wStart = mx + 12 + f * 65
      ctx.strokeStyle = pCol
      ctx.lineWidth = 2.2
      ctx.beginPath()
      for (let i = 0; i <= 36; i++) {
        const dx = (i / 36) * 52
        const dy = Math.sin((i / 36) * Math.PI * 5) * 6
        if (i === 0) ctx.moveTo(wStart + dx, (yA + yB) / 2 + dy)
        else ctx.lineTo(wStart + dx, (yA + yB) / 2 + dy)
      }
      ctx.stroke()

      k12Badge(ctx, 128, h - 41, `ΔE = ${dE.toFixed(2)} eV`, PAL.blue, '#eff6ff')
      k12Badge(ctx, 250, h - 41, `λ = ${lamNm.toFixed(0)} nm`, pCol, '#f8fafc')
      k12Badge(ctx, 368, h - 41, series, PAL.slate, '#f1f5f9')
    } else if (variant === 'laser') {
      k12Title(ctx, w, L('Phát xạ cảm ứng trong buồng Laser', 'Stimulated Emission in Laser Cavity', '激光谐振腔', 'レーザー共振器', '레이저 공진기'))
      const xL = 34
      const xR = w - 82
      const yT = 56
      const ch = 128
      roundCard(ctx, xL, yT, xR - xL, ch, PAL.red, '#fff1f2', 8)
      // Mirrors
      roundCard(ctx, xL - 8, yT - 4, 10, ch + 8, PAL.slate, '#64748b', 2)
      roundCard(ctx, xR - 2, yT - 4, 8, ch + 8, PAL.amber, 'rgba(245,158,11,0.55)', 2)
      textAt(ctx, '100%', xL - 2, yT - 13, 8.5, PAL.slate)
      textAt(ctx, '95%', xR + 2, yT - 13, 8.5, PAL.amber)

      // Excited atoms
      const nAtoms = 8
      for (let i = 0; i < nAtoms; i++) {
        const ax = xL + 42 + (i % 4) * 76
        const ay = yT + (i < 4 ? 38 : 90)
        circle(ctx, ax, ay, 10, PAL.violet, '#ede9fe', 1.6)
        textAt(ctx, 'E₂', ax, ay, 8, PAL.violet)
      }

      // Coherent bouncing photons
      const nPhot = 4 + Math.round(u * 8)
      for (let i = 0; i < nPhot; i++) {
        const ph = posMod(t * 0.9 + i * 0.19, 1)
        const px = xL + 14 + ph * (xR - xL - 28)
        const py = yT + 20 + ((i * 29) % (ch - 40))
        k12Line(ctx, px - 16, py, px, py, PAL.red, 2.2)
        circle(ctx, px, py, 2.6, PAL.red, '#fee2e2', 1.2)
      }

      // Output beam
      const beamH = 14 + u * 16
      ctx.fillStyle = 'rgba(220, 38, 38, 0.72)'
      ctx.fillRect(xR + 6, yT + ch / 2 - beamH / 2, w - xR - 18, beamH)
      textAt(ctx, 'Tia Laser đồng pha', w - 42, yT + ch / 2 - beamH / 2 - 12, 8.5, PAL.red)
      textAt(ctx, `Mật độ photon: ${nPhot} | Đơn sắc · Kết hợp · Định hướng`, w / 2, h - 40, 10.5, PAL.slate)
    } else {
      // Coolidge X-ray tube
      const uKV = 20 + u * 60 // 20..80 kV
      const lamMinPm = (1.23984 / uKV) * 1000 // pm
      k12Title(ctx, w, L(`Ống tia X Coolidge (U_AK = ${uKV.toFixed(0)} kV)`, `Coolidge X-Ray Tube (U = ${uKV.toFixed(0)} kV)`, 'X射线管原理', 'X線管', 'X선관 원리'))

      roundCard(ctx, 28, 36, w - 56, 148, PAL.slate, '#f8fafc', 42)
      // Cathode filament
      roundCard(ctx, 56, 98, 22, 40, PAL.orange, '#ffedd5', 6)
      textAt(ctx, 'Catốt (−)', 68, 154, 9, PAL.orange)
      // Anode target angled 45°
      ctx.fillStyle = '#94a3b8'
      ctx.beginPath()
      ctx.moveTo(318, 92)
      ctx.lineTo(356, 130)
      ctx.lineTo(372, 114)
      ctx.lineTo(334, 76)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = PAL.slate
      ctx.lineWidth = 1.6
      ctx.stroke()
      textAt(ctx, 'Anốt W (+)', 352, 68, 9, PAL.slate)

      // Electrons accelerated left -> right
      for (let i = 0; i < 6; i++) {
        const sp = 0.55 + u * 0.9
        const prog = posMod(t * sp + i / 6, 1)
        const ex = 82 + prog * 246
        const ey = 112 + Math.sin(i * 2.1) * 8
        circle(ctx, ex, ey, 3.8, PAL.blue, '#dbeafe', 1.4)
        textAt(ctx, 'e⁻', ex, ey - 10, 7.5, PAL.blue)
      }

      // Emitted X-ray waves going downward
      for (let j = -1; j <= 1; j++) {
        ctx.strokeStyle = PAL.violet
        ctx.lineWidth = 1.9
        ctx.beginPath()
        for (let k = 0; k <= 30; k++) {
          const dd = (k / 30) * 68
          const ang = Math.PI / 2 + j * 0.34
          const wx = 335 + Math.cos(ang) * dd + Math.sin((k / 30) * Math.PI * 6) * 3.5
          const wy = 114 + Math.sin(ang) * dd
          if (k === 0) ctx.moveTo(wx, wy)
          else ctx.lineTo(wx, wy)
        }
        ctx.stroke()
      }
      textAt(ctx, 'Tia X', 335, 200, 9.5, PAL.violet)
      textAt(ctx, `Định luật Duane-Hunt: λ_min = hc/(eU_AK) = ${lamMinPm.toFixed(1)} pm`, w / 2, h - 40, 10.5, PAL.slate)
    }
  },
  true,
)

// ============================================================================
// 15. binding-energy-curve (Physics, g12)
// ============================================================================
const BINDING_PTS: Array<[number, number, string]> = [
  [2, 1.11, '²H'],
  [4, 7.07, '⁴He'],
  [7, 5.61, '⁷Li'],
  [12, 7.68, '¹²C'],
  [16, 7.98, '¹⁶O'],
  [20, 8.03, '²⁰Ne'],
  [28, 8.45, '²⁸Si'],
  [40, 8.55, '⁴⁰Ca'],
  [56, 8.79, '⁵⁶Fe'],
  [62, 8.795, '⁶²Ni'],
  [90, 8.7, '⁹⁰Sr'],
  [120, 8.5, '¹²⁰Sn'],
  [141, 8.33, '¹⁴¹Ba'],
  [197, 7.92, '¹⁹⁷Au'],
  [235, 7.59, '²³⁵U'],
  [238, 7.57, '²³⁸U'],
]

function interpBinding(A: number): number {
  if (A <= BINDING_PTS[0][0]) return BINDING_PTS[0][1]
  for (let i = 0; i < BINDING_PTS.length - 1; i++) {
    const [a0, e0] = BINDING_PTS[i]
    const [a1, e1] = BINDING_PTS[i + 1]
    if (A >= a0 && A <= a1) {
      const f = (A - a0) / (a1 - a0)
      return e0 + f * (e1 - e0)
    }
  }
  return BINDING_PTS[BINDING_PTS.length - 1][1]
}

const bindingEnergyCurve = registerSliderFigure(
  {
    id: 'binding-energy-curve',
    subject: 'physics',
    label: L(
      'Đường cong năng lượng liên kết riêng',
      'Nuclear Binding Energy Curve',
      '比结合能曲线',
      '核子当たりの結合エネルギー曲線',
      '핵자당 결합에너지 곡선',
    ),
    w: 460,
    h: 260,
    fields: [],
    grades: ['g12'],
  },
  (ctx: Ctx, w: number, h: number, p: LessonParams) => {
    if (tinyGuard(ctx, w, h, PAL.red)) return
    const u = t0(p.tune)
    const A = Math.round(2 + u * 236) // 2..238
    const be = interpBinding(A)
    const totalBe = A * be

    k12Title(
      ctx,
      w,
      L(
        'Năng lượng liên kết riêng ΔE/A (đỉnh Fe-56 ≈ 8.8 MeV)',
        'Binding Energy per Nucleon ΔE/A (Fe-56 Peak ≈ 8.8 MeV)',
        '比结合能 ΔE/A 曲线（Fe-56 峰值 ≈ 8.8 MeV）',
        '結合エネルギー ΔE/A（Fe-56 ピーク ≈ 8.8 MeV）',
        '결합에너지 ΔE/A (Fe-56 피크 ≈ 8.8 MeV)',
      ),
    )

    const px = 40
    const py = 36
    const pw = w - 64
    const ph = h - 98
    const { sx, sy } = drawGridPanel(ctx, px, py, pw, ph, 0, 248, 0, 9.8, 40, 2)

    // Shaded Fusion & Fission zones
    ctx.fillStyle = 'rgba(22, 163, 74, 0.08)'
    ctx.fillRect(sx(0), py + 1, sx(56) - sx(0), ph - 2)
    ctx.fillStyle = 'rgba(234, 88, 12, 0.08)'
    ctx.fillRect(sx(56), py + 1, sx(248) - sx(56), ph - 2)
    k12Line(ctx, sx(56), py, sx(56), py + ph, PAL.amber, 1.3, true)

    textAt(ctx, 'Nhiệt hạch (H→He)', sx(28), py + 14, 8.8, PAL.green)
    textAt(ctx, 'Phân hạch (U-235 → bền hơn)', sx(152), py + 14, 8.8, PAL.orange)

    // Curve
    ctx.strokeStyle = PAL.blue
    ctx.lineWidth = 2.4
    ctx.beginPath()
    BINDING_PTS.forEach(([aa, ee], i) => {
      if (i === 0) ctx.moveTo(sx(aa), sy(ee))
      else ctx.lineTo(sx(aa), sy(ee))
    })
    ctx.stroke()

    // Landmark dots
    for (const [aa, ee, name] of [
      BINDING_PTS[1], // He-4
      BINDING_PTS[3], // C-12
      BINDING_PTS[8], // Fe-56
      BINDING_PTS[14], // U-235
    ]) {
      circle(ctx, sx(aa), sy(ee), 3.6, aa === 56 ? PAL.red : PAL.blue, '#ffffff', 1.6)
      textAt(ctx, name, sx(aa) + (aa === 4 ? 12 : 0), sy(ee) - 10, 8.5, aa === 56 ? PAL.red : PAL.slate)
    }

    // Slider marker
    k12Line(ctx, sx(A), sy(0), sx(A), sy(be), PAL.red, 1.4, true)
    circle(ctx, sx(A), sy(be), 5.2, PAL.red, '#fee2e2', 2)

    // Axis labels
    textAt(ctx, 'A', px + pw - 8, py + ph - 8, 9, PAL.muted)
    textAt(ctx, 'MeV', px - 18, py + 8, 9, PAL.muted)

    // Nearest named nuclide
    let nearest = BINDING_PTS[0]
    let bestD = Infinity
    for (const pt of BINDING_PTS) {
      const dd = Math.abs(pt[0] - A)
      if (dd < bestD) {
        bestD = dd
        nearest = pt
      }
    }
    const hint = bestD <= 4 ? ` (${nearest[2]})` : ''
    textAt(
      ctx,
      `A = ${A}${hint}   ΔE/A = ${be.toFixed(2)} MeV/nucleon   ΔE = ${totalBe.toFixed(0)} MeV`,
      w / 2,
      h - 40,
      10.5,
      PAL.slate,
    )
  },
)

export const K12_C3_MATH_PHYS_FIGURES: K12FigureItem[] = [
  conicSectionsLab,
  linearProgFeasible,
  trigEqCircleGraph,
  expLogMirror,
  cubicObliqueSurvey,
  bayesTreeProb,
  riemannIntegralSum,
  collision2dMomentum,
  bernoulliVenturi,
  shmPhasorEnergy,
  dopplerBeatsLab,
  chargeInCapacitor2d,
  idealGasKinetic2d,
  bohrSpectraXray,
  bindingEnergyCurve,
]
