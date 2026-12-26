import {
  INK,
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
  panel: '#f8fafc',
  grid: '#e2e8f0',
  slate: '#334155',
  teal: '#0d9488',
  orange: '#ea580c',
  pink: '#db2777',
  cyan: '#0891b2',
  yellow: '#ca8a04',
  softBlue: '#dbeafe',
  softGreen: '#dcfce7',
  softAmber: '#fef3c7',
  softRed: '#fee2e2',
  softViolet: '#ede9fe',
  softTeal: '#ccfbf1',
  softPink: '#fce7f3',
} as const

function tinyGuard(ctx: Ctx, w: number, h: number, color: string): boolean {
  if (w >= 80 && h >= 60) return false
  roundCard(ctx, 2, 2, Math.max(4, w - 4), Math.max(4, h - 4), color, PAL.panel, 4)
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
  ctx.fill()
  ctx.restore()
}

function textLeft(ctx: Ctx, value: string, x: number, y: number, size = 11, color: string = INK.text) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${size}px ui-sans-serif, system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(value, x, y)
  ctx.restore()
}

function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0
  let res = 1
  const kk = Math.min(k, n - k)
  for (let i = 1; i <= kk; i++) {
    res = Math.round((res * (n - kk + i)) / i)
  }
  return res
}

function fmtSup(n: number): string {
  const map: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
  }
  return String(n)
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
}

function fmtExpansion(n: number): string {
  const terms: string[] = []
  for (let k = 0; k <= n; k++) {
    const c = binom(n, k)
    const pa = n - k
    const pb = k
    const coef = c === 1 ? '' : String(c)
    const partA = pa === 0 ? '' : pa === 1 ? 'a' : `a${fmtSup(pa)}`
    const partB = pb === 0 ? '' : pb === 1 ? 'b' : `b${fmtSup(pb)}`
    terms.push(`${coef}${partA}${partB}`)
  }
  return `(a+b)${fmtSup(n)} = ${terms.join(' + ')}`
}

// 1. Tam giác Pascal & Nhị thức Newton
const PASCAL_STATES: Array<{ n: number; k: number }> = []
for (let n = 1; n <= 6; n++) {
  for (let k = 0; k <= n; k++) {
    PASCAL_STATES.push({ n, k })
  }
}

function drawPascalNewton(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, INK.violet)) return
  k12Title(ctx, w, L('Tam giác Pascal & Nhị thức Newton', "Pascal's Triangle & Binomial", '杨辉三角与二项式', 'パスカルの三角形と二項定理', '파스칼의 삼각형과 이항정리'))

  const u = clamp(t0(p.tune), 0, 1)
  const idx = clamp(Math.round(u * (PASCAL_STATES.length - 1)), 0, PASCAL_STATES.length - 1)
  const { n: selN, k: selK } = PASCAL_STATES[idx]
  const symK = selN - selK

  const cx = 148
  const topY = 44
  const rowGap = 26
  const colGap = 36

  // Draw triangle rows n = 0..6
  for (let r = 0; r <= 6; r++) {
    const ry = topY + r * rowGap
    const startX = cx - (r * colGap) / 2
    textLeft(ctx, `n=${r}`, 14, ry, 9.5, r === selN ? INK.violet : INK.muted)

    // Subtle row highlight for selected n
    if (r === selN) {
      roundCard(ctx, startX - 18, ry - 12, r * colGap + 36, 24, '#c4b5fd', '#f5f3ff', 10)
    }

    for (let c = 0; c <= r; c++) {
      const rx = startX + c * colGap
      const isSelected = r === selN && c === selK
      const isSym = r === selN && c === symK && symK !== selK
      const isParentL = r === selN - 1 && c === selK - 1
      const isParentR = r === selN - 1 && c === selK

      // Connecting lines from parents to selected cell
      if (isParentL || isParentR) {
        const px = cx - (selN * colGap) / 2 + selK * colGap
        const py = topY + selN * rowGap
        k12Line(ctx, rx, ry + 10, px, py - 10, INK.amber, 1.5)
      }

      if (isSelected) {
        circle(ctx, rx, ry, 11.5, INK.violet, PAL.softViolet, 2)
      } else if (isSym) {
        ctx.save()
        drawDash(ctx, true, [3, 2])
        circle(ctx, rx, ry, 11, INK.blue, PAL.softBlue, 1.6)
        ctx.restore()
      } else if (isParentL || isParentR) {
        circle(ctx, rx, ry, 11, INK.amber, PAL.softAmber, 1.8)
      } else {
        circle(ctx, rx, ry, 10, PAL.grid, '#ffffff', 1.1)
      }
      const txtCol = isSelected ? INK.violet : isParentL || isParentR ? INK.amber : isSym ? INK.blue : INK.text
      textAt(ctx, String(binom(r, c)), rx, ry, 10, txtCol)
    }
  }

  // Right info card
  const rx = 286
  const rw = w - rx - 12
  roundCard(ctx, rx, 34, rw, 152, '#cbd5e1', PAL.panel, 8)
  textAt(ctx, `Hàng n = ${selN}  (k = ${selK})`, rx + rw / 2, 50, 11.5, INK.violet)

  const pl = binom(selN - 1, selK - 1)
  const pr = binom(selN - 1, selK)
  const cur = binom(selN, selK)
  textAt(ctx, 'Hệ thức Pascal:', rx + rw / 2, 72, 10, INK.muted)
  textAt(ctx, `C(${selN - 1},${selK - 1}) + C(${selN - 1},${selK}) = C(${selN},${selK})`, rx + rw / 2, 88, 9.8, INK.amber)
  textAt(ctx, `${pl} + ${pr} = ${cur}`, rx + rw / 2, 104, 11, INK.text)

  k12Line(ctx, rx + 10, 118, rx + rw - 10, 118, PAL.grid, 1)
  textAt(ctx, 'Đối xứng:', rx + rw / 2, 131, 10, INK.muted)
  textAt(ctx, `C(${selN},${selK}) = C(${selN},${symK}) = ${cur}`, rx + rw / 2, 147, 10.5, INK.blue)

  k12Line(ctx, rx + 10, 160, rx + rw - 10, 160, PAL.grid, 1)
  textAt(ctx, `Tổng hàng: ΣC(${selN},k) = 2${fmtSup(selN)} = ${Math.pow(2, selN)}`, rx + rw / 2, 174, 10.2, INK.green)

  // Expansion strip
  roundCard(ctx, 14, 198, w - 28, 28, '#cbd5e1', '#f8fafc', 7)
  textAt(ctx, fmtExpansion(selN), w / 2, 212, selN >= 5 ? 9.5 : 10.5, PAL.slate)
  textAt(ctx, 'Kéo thanh trượt để chọn từng ô (n, k)', w / 2, h - 32, 9.5, INK.muted)
}

// 2. Đường thẳng Oxy: vectơ pháp tuyến n & chỉ phương u
function drawOxyLineNormalDirector(ctx: Ctx, w: number, h: number, _p: LessonParams, _t: number, v0: number, v1: number) {
  if (tinyGuard(ctx, w, h, INK.blue)) return
  k12Title(ctx, w, L('Đường thẳng Oxy: n ⊥ Δ & u ∥ Δ', 'Oxy Line: Normal n & Director u', '平面直线：法向量 n 与方向向量 u', '平面直線：法線 n と方向 u', '평면 직선: 법선 n과 방향 u'))

  const phi = v0 * Math.PI // [0, π]
  const a = Math.cos(phi)
  const b = Math.sin(phi)
  const cVal = (v1 - 0.5) * 5.0 // [-2.5, +2.5]

  const ox = 160
  const oy = 128
  const scale = 25
  const gx0 = 30
  const gx1 = 290
  const gy0 = 34
  const gy1 = 222

  // Grid
  ctx.save()
  roundCard(ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, '#cbd5e1', '#ffffff', 6)
  ctx.beginPath()
  ctx.rect(gx0 + 1, gy0 + 1, gx1 - gx0 - 2, gy1 - gy0 - 2)
  ctx.clip()

  for (let i = -5; i <= 5; i++) {
    k12Line(ctx, ox + i * scale, gy0, ox + i * scale, gy1, PAL.grid, 0.8)
  }
  for (let j = -4; j <= 4; j++) {
    k12Line(ctx, gx0, oy - j * scale, gx1, oy - j * scale, PAL.grid, 0.8)
  }
  // Axes
  drawArrow(ctx, gx0 + 4, oy, gx1 - 4, oy, INK.muted, 1.3, 6)
  drawArrow(ctx, ox, gy1 - 4, ox, gy0 + 4, INK.muted, 1.3, 6)
  textAt(ctx, 'x', gx1 - 12, oy + 11, 10, INK.muted)
  textAt(ctx, 'y', ox + 10, gy0 + 12, 10, INK.muted)
  textAt(ctx, 'O', ox - 9, oy + 9, 9.5, INK.muted)

  // Foot of perpendicular P0 = (-ac, -bc) satisfies ax + by + c = 0
  const p0x = -a * cVal
  const p0y = -b * cVal
  const ux = -b
  const uy = a

  // Line Δ: P0 + s * u
  k12Line(
    ctx,
    ox + (p0x - ux * 10) * scale,
    oy - (p0y - uy * 10) * scale,
    ox + (p0x + ux * 10) * scale,
    oy - (p0y + uy * 10) * scale,
    INK.blue,
    2.2,
  )

  const sp0x = ox + p0x * scale
  const sp0y = oy - p0y * scale

  // Normal vector n = (a, b) scaled 1.8 units
  const nLen = 1.8
  const snx = ox + (p0x + a * nLen) * scale
  const sny = oy - (p0y + b * nLen) * scale
  drawArrow(ctx, sp0x, sp0y, snx, sny, INK.red, 2.2, 7)

  // Direction vector u = (-b, a) scaled 2.0 units
  const uLen = 2.0
  const sux = ox + (p0x + ux * uLen) * scale
  const suy = oy - (p0y + uy * uLen) * scale
  drawArrow(ctx, sp0x, sp0y, sux, suy, INK.green, 2.2, 7)

  // Right-angle square mark between n and u
  const sq = 0.42
  ctx.beginPath()
  ctx.strokeStyle = INK.amber
  ctx.lineWidth = 1.5
  ctx.moveTo(ox + (p0x + a * sq) * scale, oy - (p0y + b * sq) * scale)
  ctx.lineTo(ox + (p0x + a * sq + ux * sq) * scale, oy - (p0y + b * sq + uy * sq) * scale)
  ctx.lineTo(ox + (p0x + ux * sq) * scale, oy - (p0y + uy * sq) * scale)
  ctx.stroke()

  circle(ctx, sp0x, sp0y, 3.8, INK.text, '#ffffff', 1.6)
  textAt(ctx, 'P₀', sp0x - a * 12 - ux * 12, sp0y + b * 12 + uy * 12, 9.5, INK.text)
  textAt(ctx, 'n', snx + a * 10, sny - b * 10, 11, INK.red)
  textAt(ctx, 'u', sux + ux * 10, suy - uy * 10, 11, INK.green)
  textAt(ctx, 'Δ', ox + (p0x - ux * 3.2) * scale + a * 12, oy - (p0y - uy * 3.2) * scale - b * 12, 11, INK.blue)
  ctx.restore()

  // Info card right
  const rx = 302
  const rw = w - rx - 12
  roundCard(ctx, rx, 34, rw, 188, '#cbd5e1', PAL.panel, 8)
  textAt(ctx, 'Phương trình tổng quát', rx + rw / 2, 51, 10, INK.muted)
  const signB = b >= 0 ? '+' : '−'
  const signC = cVal >= 0 ? '+' : '−'
  textAt(ctx, `${a.toFixed(2)}x ${signB} ${Math.abs(b).toFixed(2)}y ${signC} ${Math.abs(cVal).toFixed(1)} = 0`, rx + rw / 2, 68, 9.6, INK.blue)

  k12Line(ctx, rx + 10, 82, rx + rw - 10, 82, PAL.grid, 1)
  textLeft(ctx, 'VTPT n = (a; b)', rx + 10, 98, 10, INK.red)
  textLeft(ctx, `= (${a.toFixed(2)}; ${b.toFixed(2)})`, rx + 10, 113, 10, INK.text)

  textLeft(ctx, 'VTCP u = (−b; a)', rx + 10, 134, 10, INK.green)
  textLeft(ctx, `= (${ux.toFixed(2)}; ${uy.toFixed(2)})`, rx + 10, 149, 10, INK.text)

  k12Line(ctx, rx + 10, 165, rx + rw - 10, 165, PAL.grid, 1)
  const dot = a * ux + b * uy
  k12Badge(ctx, rx + rw / 2, 186, `n · u = ${Math.abs(dot).toFixed(2)}`, INK.green, PAL.softGreen)
  textAt(ctx, `φ = ${Math.round((phi * 180) / Math.PI)}°  |  n ⊥ Δ`, rx + rw / 2, 208, 9.5, INK.muted)
}

// 3. Giới hạn & Tính liên tục (ε - h)
function drawLimitContinuity(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, INK.sky)) return
  const isCont = p.variant !== 'discontinuous'
  k12Title(
    ctx,
    w,
    isCont
      ? L('Giới hạn & Liên tục tại x₀ = 2', 'Limit & Continuity at x₀ = 2', 'x₀=2 处的极限与连续', 'x₀=2 での極限と連続', 'x₀=2에서의 극한과 연속')
      : L('Điểm gián đoạn nhảy tại x₀ = 2', 'Jump Discontinuity at x₀ = 2', 'x₀=2 处的跳跃间断', 'x₀=2 での跳躍不連続', 'x₀=2에서의 도약 불연속'),
  )

  const u = clamp(t0(p.tune), 0, 1)
  const hVal = 0.04 + (1 - u) * 1.36 // h → 0+ as slider moves right
  const x0 = 2.0
  const eps = 0.45

  const fCont = (x: number) => 0.2 * x * x + 0.25 * x + 0.7 // f(2) = 2.0 exact
  const fDiscL = (x: number) => 0.6 + 0.2 * x // lim- = 1.0
  const fDiscR = (x: number) => 2.5 + 0.15 * (x - 2) // lim+ = 2.5 = f(2)

  const gx0 = 38
  const gx1 = 296
  const gy0 = 38
  const gy1 = 210
  const mapX = (x: number) => gx0 + ((x - 0) / 4.2) * (gx1 - gx0)
  const mapY = (y: number) => gy1 - ((y - 0) / 3.6) * (gy1 - gy0)

  roundCard(ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, '#cbd5e1', '#ffffff', 6)
  // Grid lines
  for (let x = 1; x <= 4; x++) {
    k12Line(ctx, mapX(x), gy0, mapX(x), gy1, PAL.grid, 0.8)
    textAt(ctx, String(x), mapX(x), gy1 + 10, 9, INK.muted)
  }
  for (let y = 1; y <= 3; y++) {
    k12Line(ctx, gx0, mapY(y), gx1, mapY(y), PAL.grid, 0.8)
    textAt(ctx, y.toFixed(1), gx0 - 14, mapY(y), 9, INK.muted)
  }

  // ε-band around L=2.0 (continuous)
  if (isCont) {
    ctx.save()
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)'
    const yTop = mapY(2.0 + eps)
    const yBot = mapY(2.0 - eps)
    ctx.fillRect(gx0, yTop, gx1 - gx0, Math.max(1, yBot - yTop))
    drawDash(ctx, true, [4, 3])
    k12Line(ctx, gx0, yTop, gx1, yTop, INK.green, 1, true)
    k12Line(ctx, gx0, yBot, gx1, yBot, INK.green, 1, true)
    ctx.restore()
    textLeft(ctx, 'L+ε', gx0 + 4, mapY(2.0 + eps) - 7, 8.5, INK.green)
    textLeft(ctx, 'L−ε', gx0 + 4, mapY(2.0 - eps) + 8, 8.5, INK.green)
  } else {
    // Guide dashed lines for lim- = 1.0 and lim+ = 2.5
    k12Line(ctx, gx0, mapY(1.0), mapX(x0), mapY(1.0), INK.amber, 1, true)
    k12Line(ctx, mapX(x0), mapY(2.5), gx1, mapY(2.5), INK.red, 1, true)
  }

  // Vertical x0 line
  k12Line(ctx, mapX(x0), gy0, mapX(x0), gy1, INK.muted, 1.1, true)

  // Draw curves
  ctx.save()
  ctx.beginPath()
  ctx.rect(gx0 + 1, gy0 + 1, gx1 - gx0 - 2, gy1 - gy0 - 2)
  ctx.clip()
  if (isCont) {
    ctx.beginPath()
    ink(ctx, INK.blue)
    ctx.lineWidth = 2.2
    for (let i = 0; i <= 80; i++) {
      const x = (i / 80) * 4.1
      const sx = mapX(x)
      const sy = mapY(fCont(x))
      if (i === 0) ctx.moveTo(sx, sy)
      else ctx.lineTo(sx, sy)
    }
    ctx.stroke()
  } else {
    ctx.beginPath()
    ink(ctx, INK.amber)
    ctx.lineWidth = 2.2
    ctx.moveTo(mapX(0.1), mapY(fDiscL(0.1)))
    ctx.lineTo(mapX(1.98), mapY(fDiscL(1.98)))
    ctx.stroke()
    ctx.beginPath()
    ink(ctx, INK.red)
    ctx.lineWidth = 2.2
    ctx.moveTo(mapX(2.0), mapY(fDiscR(2.0)))
    ctx.lineTo(mapX(4.1), mapY(fDiscR(4.1)))
    ctx.stroke()
  }
  ctx.restore()

  // Moving left & right points x0-h, x0+h
  const xl = x0 - hVal
  const xr = x0 + hVal
  const yl = isCont ? fCont(xl) : fDiscL(xl)
  const yr = isCont ? fCont(xr) : fDiscR(xr)

  k12Line(ctx, mapX(xl), gy1, mapX(xl), mapY(yl), INK.amber, 1, true)
  k12Line(ctx, mapX(xr), gy1, mapX(xr), mapY(yr), INK.red, 1, true)
  circle(ctx, mapX(xl), mapY(yl), 4.6, INK.amber, '#fef3c7', 1.8)
  circle(ctx, mapX(xr), mapY(yr), 4.6, INK.red, '#fee2e2', 1.8)

  if (isCont) {
    circle(ctx, mapX(x0), mapY(2.0), 5.2, INK.green, INK.green, 1.5)
    textAt(ctx, 'f(2)=2', mapX(x0) - 24, mapY(2.0) - 12, 9.5, INK.green)
  } else {
    circle(ctx, mapX(x0), mapY(1.0), 5.0, INK.amber, '#ffffff', 2) // hollow left limit
    circle(ctx, mapX(x0), mapY(2.5), 5.0, INK.red, INK.red, 1.5) // solid f(2)
    textLeft(ctx, '1.0 (rỗng)', mapX(x0) + 7, mapY(1.0), 8.8, INK.amber)
    textLeft(ctx, '2.5 (đặc)', mapX(x0) + 7, mapY(2.5) - 11, 8.8, INK.red)
  }

  // Right panel
  const rx = 308
  const rw = w - rx - 12
  roundCard(ctx, rx, 38, rw, 172, '#cbd5e1', PAL.panel, 8)
  textAt(ctx, `h = ${hVal.toFixed(2)} → 0⁺`, rx + rw / 2, 56, 11, INK.sky)
  k12Line(ctx, rx + 10, 70, rx + rw - 10, 70, PAL.grid, 1)

  textLeft(ctx, `x₀−h = ${xl.toFixed(2)}`, rx + 10, 88, 10, INK.amber)
  textLeft(ctx, `f(x₀−h) = ${yl.toFixed(2)}`, rx + 10, 104, 10, INK.text)
  textLeft(ctx, `x₀+h = ${xr.toFixed(2)}`, rx + 10, 126, 10, INK.red)
  textLeft(ctx, `f(x₀+h) = ${yr.toFixed(2)}`, rx + 10, 142, 10, INK.text)

  k12Line(ctx, rx + 10, 158, rx + rw - 10, 158, PAL.grid, 1)
  if (isCont) {
    const inside = Math.abs(yl - 2.0) < eps && Math.abs(yr - 2.0) < eps
    k12Badge(ctx, rx + rw / 2, 180, inside ? 'Trong dải ε: LIÊN TỤC' : 'Đưa h về 0⁺', INK.green, PAL.softGreen)
    textAt(ctx, 'lim⁻ = lim⁺ = f(2) = 2,0', rx + rw / 2, 200, 9.2, INK.green)
  } else {
    k12Badge(ctx, rx + rw / 2, 180, '∄ lim f(x) tại x₀=2', INK.red, PAL.softRed)
    textAt(ctx, 'lim⁻ = 1,0 ≠ lim⁺ = 2,5', rx + rw / 2, 200, 9.2, INK.red)
  }
  textAt(ctx, 'Kéo thanh trượt để cho h → 0⁺', w / 2, h - 32, 9.5, INK.muted)
}

// 4. Thống kê mẫu ghép nhóm: Tứ phân vị & Độ lệch chuẩn
function drawGroupedStatsQuartiles(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, PAL.teal)) return
  const isVar = p.variant === 'variance-sd'
  k12Title(
    ctx,
    w,
    isVar
      ? L('Phương sai s² & Độ lệch chuẩn s ghép nhóm', 'Grouped Variance s² & Std Dev s', '分组数据方差与标准差', '度数分布の分散と標準偏差', '도수분포 분산과 표준편차')
      : L('Tứ phân vị Q₁, Q₂ (Me), Q₃ ghép nhóm', 'Grouped Quartiles Q₁, Q₂, Q₃', '分组数据四分位数', '度数分布の四分位数', '도수분포 사분위수'),
  )

  const u = clamp(t0(p.tune), 0, 1)
  const sym = [4, 10, 16, 10, 4]
  const rightSkew = [14, 15, 9, 4, 2]
  const leftPeaked = [2, 5, 11, 18, 8]

  const freqs = sym.map((a, i) => {
    if (u <= 0.5) {
      const k = u * 2
      return Math.max(1, Math.round(a * (1 - k) + rightSkew[i] * k))
    }
    const k = (u - 0.5) * 2
    return Math.max(1, Math.round(rightSkew[i] * (1 - k) + leftPeaked[i] * k))
  })
  const mids = [15, 25, 35, 45, 55]
  const lowers = [10, 20, 30, 40, 50]
  const width = 10
  const nTot = freqs.reduce((s, v) => s + v, 0)

  const cum: number[] = []
  let acc = 0
  for (const f of freqs) {
    acc += f
    cum.push(acc)
  }

  const calcQ = (k: number) => {
    const pos = (k * nTot) / 4
    let m = 0
    while (m < freqs.length - 1 && cum[m] < pos) m++
    const prev = m > 0 ? cum[m - 1] : 0
    return lowers[m] + ((pos - prev) / Math.max(1, freqs[m])) * width
  }
  const q1 = calcQ(1)
  const q2 = calcQ(2)
  const q3 = calcQ(3)
  const iqr = q3 - q1

  const mean = freqs.reduce((s, f, i) => s + f * mids[i], 0) / nTot
  const variance = freqs.reduce((s, f, i) => s + f * (mids[i] - mean) * (mids[i] - mean), 0) / nTot
  const sd = Math.sqrt(variance)

  const gx0 = 30
  const gx1 = 294
  const gy0 = 42
  const gy1 = 204
  const mapX = (x: number) => gx0 + ((x - 10) / 50) * (gx1 - gx0)
  const maxF = 20

  roundCard(ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, '#cbd5e1', '#ffffff', 6)

  // Highlight IQR or ±1 SD band
  ctx.save()
  if (isVar) {
    const sx0 = clamp(mapX(mean - sd), gx0, gx1)
    const sx1 = clamp(mapX(mean + sd), gx0, gx1)
    ctx.fillStyle = 'rgba(217, 119, 6, 0.14)'
    ctx.fillRect(sx0, gy0 + 1, Math.max(1, sx1 - sx0), gy1 - gy0 - 2)
  } else {
    const sx0 = clamp(mapX(q1), gx0, gx1)
    const sx1 = clamp(mapX(q3), gx0, gx1)
    ctx.fillStyle = 'rgba(13, 148, 136, 0.14)'
    ctx.fillRect(sx0, gy0 + 1, Math.max(1, sx1 - sx0), gy1 - gy0 - 2)
  }
  ctx.restore()

  // Bars
  for (let i = 0; i < 5; i++) {
    const x0 = mapX(lowers[i]) + 1
    const bw = mapX(lowers[i] + width) - x0 - 1
    const bh = (freqs[i] / maxF) * (gy1 - gy0 - 18)
    const y0 = gy1 - bh
    ctx.save()
    ctx.fillStyle = isVar ? 'rgba(37, 99, 235, 0.25)' : 'rgba(13, 148, 136, 0.25)'
    ctx.strokeStyle = isVar ? INK.blue : PAL.teal
    ctx.lineWidth = 1.4
    ctx.fillRect(x0, y0, Math.max(1, bw), Math.max(1, bh))
    ctx.strokeRect(x0, y0, Math.max(1, bw), Math.max(1, bh))
    ctx.restore()
    textAt(ctx, String(freqs[i]), x0 + bw / 2, y0 - 8, 9.5, INK.text)
    textAt(ctx, `${lowers[i]}`, mapX(lowers[i]), gy1 + 10, 9, INK.muted)
  }
  textAt(ctx, '60', mapX(60), gy1 + 10, 9, INK.muted)

  // Vertical markers
  if (!isVar) {
    const markers = [
      { v: q1, lbl: 'Q₁', c: INK.blue },
      { v: q2, lbl: 'Q₂', c: INK.red },
      { v: q3, lbl: 'Q₃', c: INK.violet },
    ]
    markers.forEach((mk, idx) => {
      const mx = clamp(mapX(mk.v), gx0 + 4, gx1 - 4)
      k12Line(ctx, mx, gy0 + 2, mx, gy1, mk.c, idx === 1 ? 2.1 : 1.7, idx !== 1)
      k12Badge(ctx, mx, gy0 - 10 + (idx === 1 ? -1 : 0), mk.lbl, mk.c, '#ffffff')
    })
  } else {
    const mxMean = clamp(mapX(mean), gx0 + 4, gx1 - 4)
    const mxL = clamp(mapX(mean - sd), gx0 + 4, gx1 - 4)
    const mxR = clamp(mapX(mean + sd), gx0 + 4, gx1 - 4)
    k12Line(ctx, mxL, gy0 + 10, mxL, gy1, INK.amber, 1.5, true)
    k12Line(ctx, mxR, gy0 + 10, mxR, gy1, INK.amber, 1.5, true)
    k12Line(ctx, mxMean, gy0 + 2, mxMean, gy1, INK.red, 2.2)
    textAt(ctx, 'x̄−s', mxL, gy0 + 6, 8.8, INK.amber)
    textAt(ctx, 'x̄+s', mxR, gy0 + 6, 8.8, INK.amber)
    k12Badge(ctx, mxMean, gy0 - 10, 'x̄', INK.red, PAL.softRed)
  }

  // Right stats card
  const rx = 306
  const rw = w - rx - 12
  roundCard(ctx, rx, 42, rw, 162, '#cbd5e1', PAL.panel, 8)
  const shapeLbl = u < 0.25 ? 'Đối xứng' : u < 0.7 ? 'Lệch phải' : 'Lệch trái'
  textAt(ctx, `${shapeLbl} (n = ${nTot})`, rx + rw / 2, 58, 10.5, PAL.teal)
  k12Line(ctx, rx + 10, 70, rx + rw - 10, 70, PAL.grid, 1)

  if (!isVar) {
    textLeft(ctx, `Q₁ = ${q1.toFixed(1)}`, rx + 12, 88, 10.5, INK.blue)
    textLeft(ctx, `Q₂ (Me) = ${q2.toFixed(1)}`, rx + 12, 107, 10.5, INK.red)
    textLeft(ctx, `Q₃ = ${q3.toFixed(1)}`, rx + 12, 126, 10.5, INK.violet)
    k12Line(ctx, rx + 10, 142, rx + rw - 10, 142, PAL.grid, 1)
    textLeft(ctx, `ΔQ = Q₃−Q₁ = ${iqr.toFixed(1)}`, rx + 12, 159, 10.2, PAL.teal)
    textLeft(ctx, `x̄ = ${mean.toFixed(1)}`, rx + 12, 178, 9.8, INK.muted)
    textLeft(ctx, `s = ${sd.toFixed(2)}`, rx + 82, 178, 9.8, INK.muted)
  } else {
    textLeft(ctx, `Trung bình x̄ = ${mean.toFixed(2)}`, rx + 12, 89, 10.2, INK.red)
    textLeft(ctx, `Phương sai s² = ${variance.toFixed(1)}`, rx + 12, 110, 10.2, INK.blue)
    textLeft(ctx, `Độ lệch chuẩn s = ${sd.toFixed(2)}`, rx + 12, 131, 10.2, INK.amber)
    k12Line(ctx, rx + 10, 147, rx + rw - 10, 147, PAL.grid, 1)
    textAt(ctx, 's² = Σ fᵢ(cᵢ − x̄)² / n', rx + rw / 2, 165, 9.5, INK.muted)
    textAt(ctx, `Khoảng [x̄±s]: [${(mean - sd).toFixed(1)}; ${(mean + sd).toFixed(1)}]`, rx + rw / 2, 185, 8.8, INK.amber)
  }
  textAt(ctx, 'Kéo thanh trượt đổi dạng phân bố: Đối xứng ↔ Lệch phải ↔ Lệch trái', w / 2, h - 32, 9.2, INK.muted)
}

// 5. Ném ngang & Rơi tự do (độc lập chuyển động)
function drawHorizontalThrowFreefall(ctx: Ctx, w: number, h: number, p: LessonParams, rawT: number) {
  if (tinyGuard(ctx, w, h, INK.blue)) return
  k12Title(ctx, w, L('Ném ngang & Rơi tự do (H = 20 m)', 'Horizontal Throw & Free Fall', '平抛运动与自由落体', '水平投射と自由落下', '수평 투사와 자유 낙하'))

  const H = 20
  const g = 9.8
  const T = Math.sqrt((2 * H) / g) // ≈ 2.0203 s
  const v0 = 4 + clamp(t0(p.tune), 0, 1) * 14 // [4, 18] m/s
  const Lrange = v0 * T

  const tCur = Math.min(T, posMod(rawT, T + 0.9))

  const ox = 46
  const oy = 48
  const gw = w - 76
  const gh = 152
  const mapX = (xm: number) => ox + (xm / 38) * gw
  const mapY = (ym: number) => oy + (ym / H) * gh

  // Ground and cliff
  k12Line(ctx, 22, mapY(H), w - 20, mapY(H), PAL.slate, 2)
  k12Line(ctx, ox, oy - 6, ox, mapY(H), PAL.slate, 1.4)
  roundCard(ctx, 22, oy, ox - 22, mapY(H) - oy, '#94a3b8', '#e2e8f0', 2)
  textAt(ctx, '20m', 14, oy + gh / 2, 9, INK.muted)

  // Strobe timestamps proving identical vertical height
  const strobeTimes = [0, 0.4, 0.8, 1.2, 1.6, T]
  for (const st of strobeTimes) {
    const sy = 0.5 * g * st * st
    const xBlue = v0 * st
    k12Line(ctx, mapX(0), mapY(sy), mapX(xBlue), mapY(sy), '#94a3b8', 1, true)
    circle(ctx, mapX(0), mapY(sy), 3.6, INK.red, 'rgba(220,38,38,0.28)', 1.2)
    circle(ctx, mapX(xBlue), mapY(sy), 3.6, INK.blue, 'rgba(37,99,235,0.28)', 1.2)
  }

  // Parabolic trajectory
  ctx.save()
  ink(ctx, INK.blue)
  ctx.lineWidth = 1.8
  ctx.beginPath()
  for (let i = 0; i <= 40; i++) {
    const st = (i / 40) * T
    const px = mapX(v0 * st)
    const py = mapY(0.5 * g * st * st)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()

  // Current animated positions
  const yNow = 0.5 * g * tCur * tCur
  const xNow = v0 * tCur
  const pxR = mapX(0)
  const pxB = mapX(xNow)
  const pyNow = mapY(yNow)

  k12Line(ctx, pxR, pyNow, pxB, pyNow, INK.green, 1.4, true)
  // Velocity vector arrows on blue ball
  drawArrow(ctx, pxB, pyNow, pxB + v0 * 2.0, pyNow, INK.sky, 1.8, 6)
  drawArrow(ctx, pxB, pyNow, pxB, pyNow + g * tCur * 2.0, INK.red, 1.8, 6)

  circle(ctx, pxR, pyNow, 7.2, '#991b1b', INK.red, 1.6)
  circle(ctx, pxB, pyNow, 7.2, '#1e40af', INK.blue, 1.6)

  // Range marker
  const lx = mapX(Lrange)
  k12Line(ctx, ox, mapY(H) + 8, lx, mapY(H) + 8, INK.blue, 1.5)
  k12Line(ctx, lx, mapY(H) - 4, lx, mapY(H) + 12, INK.blue, 1.5)
  textAt(ctx, `L = ${Lrange.toFixed(1)} m`, (ox + lx) / 2, mapY(H) + 17, 9.5, INK.blue)

  // Info card top-right
  roundCard(ctx, w - 156, 36, 144, 62, '#cbd5e1', PAL.panel, 7)
  textLeft(ctx, `v₀ = ${v0.toFixed(1)} m/s`, w - 148, 50, 10, INK.blue)
  textLeft(ctx, `t = ${tCur.toFixed(2)} / ${T.toFixed(2)} s`, w - 148, 66, 10, INK.text)
  textLeft(ctx, `y = ½gt² = ${yNow.toFixed(1)} m`, w - 148, 82, 9.6, INK.green)

  textAt(ctx, 'Hai vật luôn cùng độ cao & chạm đất đồng thời (t = √(2H/g) ≈ 2,02 s)', w / 2, h - 32, 9.3, INK.muted)
}

// 6. Nguyên lí I Nhiệt động lực học: ΔU = A + Q (quy ước GDPT 2018)
function drawFirstLawThermoCylinder(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, PAL.orange)) return
  const mode = p.variant === 'isothermal' || p.variant === 'adiabatic' ? p.variant : 'isochoric'
  const titleMap = {
    isochoric: L('Nguyên lí I NĐLH — Đẳng tích (V = const)', '1st Law — Isochoric (V = const)', '热力学第一定律—等容', '熱力学第一法則—定積', '열역학 제1법칙—등적'),
    isothermal: L('Nguyên lí I NĐLH — Đẳng nhiệt (T = const)', '1st Law — Isothermal (T = const)', '热力学第一定律—等温', '熱力学第一法則—等温', '열역학 제1법칙—등온'),
    adiabatic: L('Nguyên lí I NĐLH — Đoạn nhiệt (Q = 0)', '1st Law — Adiabatic (Q = 0)', '热力学第一定律—绝热', '熱力学第一法則—断熱', '열역학 제1법칙—단열'),
  }
  k12Title(ctx, w, titleMap[mode])

  const u = clamp(t0(p.tune), 0, 1)
  let A = 0
  let Q = 0
  if (mode === 'isochoric') {
    A = 0
    Q = Math.round((u - 0.25) * 160) // -40..+120 J (at 0.5: +40 J)
  } else if (mode === 'isothermal') {
    A = Math.round((0.25 - u) * 160) // +40..-120 J (at 0.5: -40 J expansion)
    Q = -A // ΔU = 0
  } else {
    Q = 0
    A = Math.round((0.25 - u) * 160) // +40..-120 J (at 0.5: -40 J expansion)
  }
  const dU = A + Q

  // Cylinder geometry
  const cx = 66
  const cy = 62
  const cw = 132
  const ch = 124
  const wallCol = mode === 'adiabatic' ? PAL.orange : PAL.slate
  const wallW = mode === 'adiabatic' ? 7 : 3

  // Piston position
  const pistonFrac = mode === 'isochoric' ? 0.42 : 0.62 - u * 0.44 // u higher → expansion → piston higher
  const pistonY = cy + pistonFrac * ch
  const gasH = cy + ch - pistonY

  // Gas tint by thermal state (ΔU)
  const gasFill = dU > 15 ? 'rgba(239,68,68,0.22)' : dU < -15 ? 'rgba(59,130,246,0.22)' : 'rgba(245,158,11,0.16)'
  ctx.save()
  ctx.fillStyle = gasFill
  ctx.fillRect(cx + 2, pistonY, cw - 4, Math.max(4, gasH - 2))
  // Cylinder U-walls (open top)
  ctx.strokeStyle = wallCol
  ctx.lineWidth = wallW
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx, cy + ch)
  ctx.lineTo(cx + cw, cy + ch)
  ctx.lineTo(cx + cw, cy)
  ctx.stroke()
  ctx.restore()

  // Piston head & rod
  roundCard(ctx, cx + 3, pistonY - 11, cw - 6, 11, PAL.slate, '#cbd5e1', 2)
  k12Line(ctx, cx + cw / 2, pistonY - 11, cx + cw / 2, cy - 18, PAL.slate, 4)
  if (mode === 'isochoric') {
    // Locking pins
    roundCard(ctx, cx - 8, pistonY - 15, 16, 7, INK.red, PAL.softRed, 2)
    roundCard(ctx, cx + cw - 8, pistonY - 15, 16, 7, INK.red, PAL.softRed, 2)
  }

  // Work arrow A on piston
  if (A > 0) {
    drawArrow(ctx, cx + cw / 2 - 22, cy - 18, cx + cw / 2 - 22, pistonY - 16, INK.blue, 2.4, 7)
    textLeft(ctx, `A=${A}J (>0)`, cx + cw / 2 + 8, cy - 12, 9.5, INK.blue)
  } else if (A < 0) {
    drawArrow(ctx, cx + cw / 2 - 22, pistonY - 16, cx + cw / 2 - 22, cy - 22, INK.blue, 2.4, 7)
    textLeft(ctx, `A=${A}J (<0)`, cx + cw / 2 + 8, cy - 12, 9.5, INK.blue)
  } else {
    textAt(ctx, 'V = const ⇒ A = 0', cx + cw / 2, cy - 14, 9.5, INK.muted)
  }

  // Gas molecules inside
  for (let i = 0; i < 8; i++) {
    const mx = cx + 16 + ((i * 29 + 11) % Math.max(20, cw - 32))
    const my = pistonY + 10 + ((i * 37 + 9) % Math.max(12, gasH - 18))
    circle(ctx, mx, my, 3.1, dU > 0 ? INK.red : INK.blue, '#ffffff', 1.2)
  }

  // Heat arrow Q at bottom
  const bx = cx + cw / 2
  const by = cy + ch + 4
  if (mode === 'adiabatic') {
    textAt(ctx, 'Vỏ cách nhiệt: Q = 0', bx, by + 16, 9.5, PAL.orange)
  } else if (Q > 0) {
    drawArrow(ctx, bx, by + 26, bx, by + 2, INK.red, 2.6, 7)
    textAt(ctx, `Nhận nhiệt Q = +${Q} J`, bx, by + 35, 9.2, INK.red)
  } else if (Q < 0) {
    drawArrow(ctx, bx, by + 2, bx, by + 26, INK.sky, 2.6, 7)
    textAt(ctx, `Truyền nhiệt Q = ${Q} J`, bx, by + 35, 9.2, INK.sky)
  } else {
    textAt(ctx, 'Q = 0 J', bx, by + 16, 9.5, INK.muted)
  }

  // Right energy bar chart
  const rx = 228
  const rw = w - rx - 14
  roundCard(ctx, rx, 40, rw, 174, '#cbd5e1', PAL.panel, 8)
  textAt(ctx, `ΔU = A + Q = ${dU >= 0 ? '+' : ''}${dU} J`, rx + rw / 2, 57, 11.5, INK.text)

  const zeroY = 128
  k12Line(ctx, rx + 14, zeroY, rx + rw - 14, zeroY, PAL.slate, 1.2)
  textLeft(ctx, '0', rx + 5, zeroY, 8.5, INK.muted)

  const bars = [
    { lbl: 'A', val: A, col: INK.blue },
    { lbl: 'Q', val: Q, col: INK.red },
    { lbl: 'ΔU', val: dU, col: INK.green },
  ]
  const barW = 36
  const gap = (rw - 28 - barW * 3) / 2
  bars.forEach((b, i) => {
    const x = rx + 14 + i * (barW + gap)
    const bh = (Math.abs(b.val) / 130) * 48
    const y = b.val >= 0 ? zeroY - bh : zeroY
    ctx.save()
    ctx.fillStyle = b.col
    ctx.globalAlpha = 0.8
    if (bh > 1) ctx.fillRect(x, y, barW, bh)
    ctx.restore()
    textAt(ctx, `${b.val > 0 ? '+' : ''}${b.val}`, x + barW / 2, b.val >= 0 ? zeroY - bh - 9 : zeroY + bh + 9, 9.5, b.col)
    textAt(ctx, b.lbl, x + barW / 2, 184, 10.5, b.col)
  })
  textAt(ctx, 'A>0: nhận công | A<0: sinh công', rx + rw / 2, 202, 8.8, INK.muted)
  textAt(ctx, 'Quy ước GDPT 2018: ΔU = A + Q (Q>0: nhận nhiệt; A>0: nén khí)', w / 2, h - 32, 9.1, INK.muted)
}

// 7. Truyền tải điện năng & Dòng điện 3 pha
function drawPowerGridThreePhase(ctx: Ctx, w: number, h: number, p: LessonParams, rawT: number) {
  if (tinyGuard(ctx, w, h, INK.amber)) return
  const isThree = p.variant === 'three-phase'
  k12Title(
    ctx,
    w,
    isThree
      ? L('Dòng điện xoay chiều 3 pha (lệch pha 120°)', 'Three-Phase AC (120° Shift)', '三相交流电（120°相位差）', '三相交流（120°位相差）', '3상 교류 (120° 위상차)')
      : L('Truyền tải điện năng cao áp (ΔP = P²R/U²)', 'HV Power Transmission Loss', '高压输电损耗 ΔP=P²R/U²', '高圧送電の電力損失', '고압 송전 전력 손실'),
  )

  if (!isThree) {
    const P = 10e6 // 10 MW
    const R = 20 // 20 Ω
    const U_kV = 22 + clamp(t0(p.tune), 0, 1) * (500 - 22)
    const U = U_kV * 1e3
    const I = P / U
    const dP = (P * P * R) / (U * U)
    const lossPct = (dP / P) * 100
    const eff = Math.max(0, 100 - lossPct)

    // Schematic row
    const yMid = 102
    // Plant
    roundCard(ctx, 18, yMid - 28, 66, 56, INK.green, PAL.softGreen, 7)
    textAt(ctx, 'Nhà máy', 51, yMid - 10, 9.5, INK.green)
    textAt(ctx, '10 MW', 51, yMid + 8, 10.5, INK.text)

    // Step-up transformer
    circle(ctx, 118, yMid, 16, INK.blue, '#ffffff', 1.8)
    circle(ctx, 134, yMid, 16, INK.blue, '#ffffff', 1.8)
    k12Line(ctx, 84, yMid, 102, yMid, PAL.slate, 2)
    textAt(ctx, 'Tăng áp', 126, yMid - 25, 9, INK.blue)
    textAt(ctx, `${U_kV.toFixed(0)} kV`, 126, yMid + 27, 9.5, INK.blue)

    // Transmission line with animated pulses
    const lx0 = 150
    const lx1 = 304
    k12Line(ctx, lx0, yMid - 8, lx1, yMid - 8, PAL.slate, 2)
    k12Line(ctx, lx0, yMid + 8, lx1, yMid + 8, PAL.slate, 2)
    textAt(ctx, `R = 20 Ω | I = ${I.toFixed(1)} A`, (lx0 + lx1) / 2, yMid - 26, 9.5, PAL.slate)
    for (let i = 0; i < 4; i++) {
      const frac = posMod(rawT * 0.55 + i / 4, 1)
      circle(ctx, lx0 + frac * (lx1 - lx0), yMid - 8, 3.2, INK.amber, PAL.softAmber, 1.1)
    }
    // Heat loss wave indicator
    const heatAlpha = clamp(lossPct / 20, 0.12, 1)
    ctx.save()
    ctx.globalAlpha = heatAlpha
    textAt(ctx, '🔥 ΔP hao phí nhiệt', (lx0 + lx1) / 2, yMid + 27, 9.5, INK.red)
    ctx.restore()

    // Step-down transformer
    circle(ctx, 320, yMid, 16, INK.amber, '#ffffff', 1.8)
    circle(ctx, 336, yMid, 16, INK.amber, '#ffffff', 1.8)
    textAt(ctx, 'Hạ áp', 328, yMid - 25, 9, INK.amber)
    textAt(ctx, '220 V', 328, yMid + 27, 9.5, INK.amber)

    // Home
    k12Line(ctx, 352, yMid, 376, yMid, PAL.slate, 2)
    roundCard(ctx, 376, yMid - 26, 74, 52, INK.sky, PAL.softBlue, 7)
    textAt(ctx, 'Hộ dân', 413, yMid - 8, 9.5, INK.sky)
    textAt(ctx, `${eff.toFixed(2)}%`, 413, yMid + 10, 10.5, INK.text)

    // Bottom comparison card & presets strip
    roundCard(ctx, 18, 152, w - 36, 62, '#cbd5e1', PAL.panel, 8)
    const dPText = dP >= 1e6 ? `${(dP / 1e6).toFixed(3)} MW` : `${(dP / 1e3).toFixed(1)} kW`
    textLeft(ctx, `ΔP = P²R/U² = ${dPText}  (${lossPct.toFixed(2)}%)`, 30, 168, 11, INK.red)
    textLeft(ctx, `Hiệu suất H = ${eff.toFixed(2)}%`, w - 165, 168, 10.5, INK.green)

    // Loss bar (relative to 22 kV baseline = 4.132 MW)
    const baseLoss = 4.1322e6
    const bw = w - 60
    roundCard(ctx, 30, 183, bw, 12, '#cbd5e1', '#ffffff', 6)
    const fillW = Math.max(3, bw * Math.sqrt(clamp(dP / baseLoss, 0, 1)))
    ctx.save()
    ctx.fillStyle = lossPct > 5 ? INK.red : lossPct > 0.8 ? INK.amber : INK.green
    ctx.fillRect(30, 183, fillW, 12)
    ctx.restore()
    textAt(ctx, 'Mốc chuẩn: 22 kV (41,3%) · 110 kV (1,65%) · 220 kV (0,41%) · 500 kV (0,08%)', w / 2, 204, 8.8, INK.muted)
    textAt(ctx, 'Tăng U lên n lần → ΔP giảm n² lần', w / 2, h - 32, 9.5, INK.muted)
    return
  }

  // three-phase variant
  const phase = clamp(t0(p.tune), 0, 1) * Math.PI * 2 + posMod(rawT * 1.1, Math.PI * 2)
  const Up = 220
  const Ud = Up * Math.sqrt(3)
  const eA = Up * Math.SQRT2 * Math.sin(phase)
  const eB = Up * Math.SQRT2 * Math.sin(phase - (2 * Math.PI) / 3)
  const eC = Up * Math.SQRT2 * Math.sin(phase + (2 * Math.PI) / 3)
  const sum = eA + eB + eC

  // Left: phasor circle
  const pcx = 88
  const pcy = 114
  const pr = 52
  circle(ctx, pcx, pcy, pr, PAL.grid, '#ffffff', 1.3)
  k12Line(ctx, pcx - pr - 6, pcy, pcx + pr + 6, pcy, PAL.grid, 1)
  k12Line(ctx, pcx, pcy - pr - 6, pcx, pcy + pr + 6, PAL.grid, 1)

  const phasors = [
    { name: 'A', ang: phase, col: INK.red },
    { name: 'B', ang: phase - (2 * Math.PI) / 3, col: INK.amber },
    { name: 'C', ang: phase + (2 * Math.PI) / 3, col: INK.blue },
  ]
  for (const ph of phasors) {
    const px = pcx + Math.cos(ph.ang) * pr
    const py = pcy - Math.sin(ph.ang) * pr
    drawArrow(ctx, pcx, pcy, px, py, ph.col, 2.2, 6)
    textAt(ctx, ph.name, pcx + Math.cos(ph.ang) * (pr + 11), pcy - Math.sin(ph.ang) * (pr + 11), 9.5, ph.col)
  }
  textAt(ctx, 'Lệch 120°', pcx, pcy + pr + 18, 9.5, INK.muted)

  // Right: 3 sine waveforms
  const wx0 = 172
  const wx1 = w - 18
  const wyMid = 114
  const amp = 46
  roundCard(ctx, wx0, 52, wx1 - wx0, 124, '#cbd5e1', '#ffffff', 6)
  k12Line(ctx, wx0, wyMid, wx1, wyMid, PAL.grid, 1)

  const waveDefs = [
    { off: 0, col: INK.red },
    { off: (-2 * Math.PI) / 3, col: INK.amber },
    { off: (2 * Math.PI) / 3, col: INK.blue },
  ]
  for (const wd of waveDefs) {
    ctx.save()
    ink(ctx, wd.col)
    ctx.lineWidth = 1.9
    ctx.beginPath()
    for (let i = 0; i <= 72; i++) {
      const th = (i / 72) * Math.PI * 2
      const sx = wx0 + (i / 72) * (wx1 - wx0)
      const sy = wyMid - Math.sin(th + wd.off) * amp
      if (i === 0) ctx.moveTo(sx, sy)
      else ctx.lineTo(sx, sy)
    }
    ctx.stroke()
    ctx.restore()
  }

  // Cursor line at current phase
  const curFrac = posMod(phase, Math.PI * 2) / (Math.PI * 2)
  const curX = wx0 + curFrac * (wx1 - wx0)
  k12Line(ctx, curX, 54, curX, 174, PAL.slate, 1.3, true)
  circle(ctx, curX, wyMid - (eA / (Up * Math.SQRT2)) * amp, 3.8, INK.red, INK.red, 1)
  circle(ctx, curX, wyMid - (eB / (Up * Math.SQRT2)) * amp, 3.8, INK.amber, INK.amber, 1)
  circle(ctx, curX, wyMid - (eC / (Up * Math.SQRT2)) * amp, 3.8, INK.blue, INK.blue, 1)

  // Bottom readout card
  roundCard(ctx, 18, 186, w - 36, 30, '#cbd5e1', PAL.panel, 7)
  textAt(
    ctx,
    `eA=${eA.toFixed(0)}V  eB=${eB.toFixed(0)}V  eC=${eC.toFixed(0)}V   |   eA+eB+eC = ${Math.abs(sum).toFixed(2)} V   |   Hình sao: Ud = √3·Up ≈ ${Ud.toFixed(0)}/220 V`,
    w / 2,
    201,
    8.9,
    INK.text,
  )
  textAt(ctx, 'Kéo thanh trượt để xoay pha và kiểm chứng tổng tức thời bằng 0', w / 2, h - 32, 9.2, INK.muted)
}

// 8. Chuyển tiếp p-n & Đặc tuyến I-U của điôt
function drawPnJunction(ctx: Ctx, w: number, h: number, p: LessonParams, rawT: number) {
  if (tinyGuard(ctx, w, h, INK.blue)) return
  k12Title(ctx, w, L('Lớp chuyển tiếp p–n & Đặc tuyến I–U điôt', 'p–n Junction & Diode I–U Curve', 'p-n 结与二极管伏安特性', 'p-n接合とダイオード特性', 'p-n 접합과 다이오드 I-U 특성'))

  const U = -2.0 + clamp(t0(p.tune), 0, 1) * 3.2 // [-2.0, +1.2] V
  const isFwd = U > 0
  const isOn = U >= 0.6
  const I_mA = U >= 0 ? Math.min(40, 0.004 * (Math.exp(U / 0.132) - 1)) : -0.02

  // Left: p-n block diagram
  const bx = 28
  const by = 56
  const bw = 224
  const bh = 90
  const mid = bx + bw / 2

  // Depletion zone width: wider for reverse bias, narrower for forward bias
  const depHalf = isFwd ? 32 * Math.sqrt(Math.max(0.05, (0.7 - Math.min(U, 0.68)) / 0.7)) : 28 + Math.abs(U) * 14
  const clampedDep = clamp(depHalf, 7, 56)

  roundCard(ctx, bx, by, bw / 2, bh, INK.red, PAL.softRed, 4)
  roundCard(ctx, mid, by, bw / 2, bh, INK.blue, PAL.softBlue, 4)
  ctx.save()
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)'
  ctx.fillRect(mid - clampedDep, by + 2, clampedDep * 2, bh - 4)
  drawDash(ctx, true, [4, 3])
  k12Line(ctx, mid - clampedDep, by, mid - clampedDep, by + bh, PAL.slate, 1.2, true)
  k12Line(ctx, mid + clampedDep, by, mid + clampedDep, by + bh, PAL.slate, 1.2, true)
  ctx.restore()

  textAt(ctx, 'Bán dẫn p', bx + 32, by - 12, 10, INK.red)
  textAt(ctx, 'Bán dẫn n', bx + bw - 32, by - 12, 10, INK.blue)
  textAt(ctx, 'Vùng nghèo', mid, by + bh + 11, 8.8, INK.muted)

  // Fixed ions in depletion zone
  for (let row = 0; row < 2; row++) {
    const iy = by + 26 + row * 38
    if (clampedDep > 10) {
      textAt(ctx, '−', mid - clampedDep / 2, iy, 12, INK.red)
      textAt(ctx, '+', mid + clampedDep / 2, iy, 12, INK.blue)
    }
  }

  // Animated mobile carriers
  const speed = isOn ? 0.6 + (U - 0.55) * 0.9 : 0
  const shift = posMod(rawT * speed, 1)
  for (let i = 0; i < 4; i++) {
    const hy = by + 18 + i * 19
    if (isOn) {
      // Holes p -> n
      const hx = bx + 10 + posMod(shift + i * 0.25, 1) * (bw - 20)
      circle(ctx, hx, hy, 4.2, INK.red, '#ffffff', 1.5)
      // Electrons n -> p
      const ex = bx + bw - 10 - posMod(shift + i * 0.25 + 0.12, 1) * (bw - 20)
      circle(ctx, ex, hy + 4, 3.6, INK.blue, INK.blue, 1)
    } else {
      const pull = isFwd ? 8 * (U / 0.6) : -Math.min(18, Math.abs(U) * 9)
      const hx = clamp(mid - clampedDep - 18 + pull + (i % 2) * 10, bx + 10, mid - clampedDep - 5)
      const ex = clamp(mid + clampedDep + 18 - pull - (i % 2) * 10, mid + clampedDep + 5, bx + bw - 10)
      circle(ctx, hx, hy, 4.2, INK.red, '#ffffff', 1.5)
      circle(ctx, ex, hy + 4, 3.6, INK.blue, INK.blue, 1)
    }
  }

  // External battery terminals below
  const batY = 186
  k12Line(ctx, bx + 12, by + bh, bx + 12, batY, PAL.slate, 1.5)
  k12Line(ctx, bx + 12, batY, mid - 26, batY, PAL.slate, 1.5)
  k12Line(ctx, bx + bw - 12, by + bh, bx + bw - 12, batY, PAL.slate, 1.5)
  k12Line(ctx, mid + 26, batY, bx + bw - 12, batY, PAL.slate, 1.5)
  roundCard(ctx, mid - 26, batY - 12, 52, 24, isFwd ? INK.green : INK.red, '#ffffff', 6)
  textAt(ctx, `${U >= 0 ? '+' : ''}${U.toFixed(2)}V`, mid, batY, 9.5, isFwd ? INK.green : INK.red)
  textAt(ctx, isFwd ? '+' : '−', mid - 36, batY - 10, 12, isFwd ? INK.red : INK.blue)
  textAt(ctx, isFwd ? '−' : '+', mid + 36, batY - 10, 12, isFwd ? INK.blue : INK.red)

  // Right: I–U curve
  const gx0 = 282
  const gx1 = w - 16
  const gy0 = 42
  const gy1 = 196
  const mapU = (uv: number) => gx0 + ((uv + 2.0) / 3.2) * (gx1 - gx0)
  const mapI = (iv: number) => gy1 - 18 - (iv / 40) * (gy1 - gy0 - 28)

  roundCard(ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, '#cbd5e1', '#ffffff', 6)
  k12Line(ctx, gx0, mapI(0), gx1, mapI(0), PAL.slate, 1.1)
  k12Line(ctx, mapU(0), gy0, mapU(0), gy1, PAL.slate, 1.1)
  k12Line(ctx, mapU(0.6), gy0 + 10, mapU(0.6), gy1 - 4, INK.amber, 1, true)
  textAt(ctx, '0,6V', mapU(0.6) - 6, gy1 - 8, 8.2, INK.amber)
  textAt(ctx, 'I (mA)', mapU(0) - 18, gy0 + 10, 8.5, INK.muted)
  textAt(ctx, 'U (V)', gx1 - 18, mapI(0) + 10, 8.5, INK.muted)

  // Plot curve
  ctx.save()
  ink(ctx, INK.blue)
  ctx.lineWidth = 2.1
  ctx.beginPath()
  for (let i = 0; i <= 80; i++) {
    const uv = -2.0 + (i / 80) * 3.2
    const iv = uv >= 0 ? Math.min(40, 0.004 * (Math.exp(uv / 0.132) - 1)) : -0.02
    if (i === 0) ctx.moveTo(mapU(uv), mapI(iv))
    else ctx.lineTo(mapU(uv), mapI(iv))
  }
  ctx.stroke()
  ctx.restore()

  // Current operating point
  circle(ctx, mapU(U), mapI(I_mA), 5, isOn ? INK.green : INK.red, '#ffffff', 2)
  k12Badge(
    ctx,
    (gx0 + gx1) / 2,
    gy0 + 16,
    isOn ? `Phân cực thuận · I=${I_mA.toFixed(1)} mA` : isFwd ? 'Chưa qua ngưỡng 0,6 V' : 'Phân cực ngược · I≈0',
    isOn ? INK.green : isFwd ? INK.amber : INK.red,
    isOn ? PAL.softGreen : isFwd ? PAL.softAmber : PAL.softRed,
  )
  textAt(ctx, 'Lỗ trống h⁺ (○) đi p→n, êlectron e⁻ (●) đi n→p khi phân cực thuận', w / 2, h - 32, 9.1, INK.muted)
}

// 9. Pin nhiên liệu H₂–O₂ & Điện phân Hall–Héroult
function drawFuelCellHallHeroult(ctx: Ctx, w: number, h: number, p: LessonParams, rawT: number) {
  if (tinyGuard(ctx, w, h, PAL.teal)) return
  const isHall = p.variant === 'hall-heroult'
  k12Title(
    ctx,
    w,
    isHall
      ? L('Điện phân nóng chảy Al₂O₃ (Hall–Héroult, ~950 °C)', 'Hall–Héroult Alumina Electrolysis', '霍尔-埃鲁特电解氧化铝', 'ホール・エルー法（アルミナ電解）', '홀-에루트 알루미나 용융 전해')
      : L('Pin nhiên liệu H₂–O₂ màng PEM (E° = 1,23 V)', 'H₂–O₂ PEM Fuel Cell (E° = 1.23 V)', '氢氧质子交换膜燃料电池', '水素・酸素PEM燃料電池', '수소-산소 PEM 연료전지'),
  )

  const rate = 0.25 + clamp(t0(p.tune), 0, 1) * 1.15
  const anim = posMod(rawT * rate, 1)

  if (!isHall) {
    // PEM Fuel cell
    const topY = 82
    const botY = 192
    // External circuit + bulb
    k12Line(ctx, 165, topY, 165, 48, PAL.slate, 2)
    k12Line(ctx, 165, 48, 305, 48, PAL.slate, 2)
    k12Line(ctx, 305, 48, 305, topY, PAL.slate, 2)
    const glow = clamp(rate / 1.2, 0.2, 1)
    circle(ctx, 235, 48, 12, INK.amber, `rgba(250, 204, 21, ${glow * 0.85})`, 1.8)
    textAt(ctx, '1,23 V', 235, 48, 8.2, INK.text)
    drawArrow(ctx, 180, 40, 216, 40, INK.blue, 1.8, 6)
    textAt(ctx, 'e⁻', 198, 32, 9.5, INK.blue)

    // Left chamber (Anode -)
    roundCard(ctx, 64, topY, 86, botY - topY, INK.red, '#fff1f2', 6)
    roundCard(ctx, 150, topY, 22, botY - topY, PAL.slate, '#cbd5e1', 2)
    textAt(ctx, 'Anode (−)', 161, botY + 12, 9, INK.red)
    // PEM membrane
    roundCard(ctx, 174, topY, 122, botY - topY, PAL.teal, PAL.softTeal, 2)
    textAt(ctx, 'Màng PEM', 235, topY + 14, 9.5, PAL.teal)
    // Right chamber (Cathode +)
    roundCard(ctx, 298, topY, 22, botY - topY, PAL.slate, '#cbd5e1', 2)
    roundCard(ctx, 320, topY, 86, botY - topY, INK.blue, PAL.softBlue, 6)
    textAt(ctx, 'Cathode (+)', 309, botY + 12, 9, INK.blue)

    // Gas arrows
    drawArrow(ctx, 26, 114, 62, 114, INK.red, 2, 6)
    textAt(ctx, 'H₂ →', 40, 102, 10, INK.red)
    drawArrow(ctx, 444, 114, 408, 114, INK.blue, 2, 6)
    textAt(ctx, '← O₂', 428, 102, 10, INK.blue)
    drawArrow(ctx, 365, 168, 412, 184, INK.sky, 1.8, 6)
    textAt(ctx, 'H₂O', 425, 188, 9.5, INK.sky)

    // H+ crossing PEM left -> right
    for (let i = 0; i < 3; i++) {
      const f = posMod(anim + i / 3, 1)
      const hx = 178 + f * 114
      const hy = 116 + i * 24
      circle(ctx, hx, hy, 8.5, PAL.teal, '#ffffff', 1.3)
      textAt(ctx, 'H⁺', hx, hy, 8.2, PAL.teal)
    }

    textAt(ctx, 'H₂ → 2H⁺ + 2e⁻', 107, 154, 9.2, INK.red)
    textAt(ctx, 'O₂ + 4H⁺ + 4e⁻ → 2H₂O', 363, 148, 8.3, INK.blue)
    textAt(ctx, 'Kéo thanh trượt điều chỉnh cường độ dòng nhiên liệu H₂/O₂', w / 2, h - 32, 9.3, INK.muted)
    return
  }

  // Hall-Heroult cell
  const bx = 56
  const by = 92
  const bw = 358
  const bh = 114

  // Carbon-lined steel tank = CATHODE (-)
  roundCard(ctx, bx, by, bw, bh, PAL.slate, '#334155', 8)
  // Molten cryolite + Al2O3 layer (d ≈ 2.1 g/cm³)
  const alHeight = 20 + clamp(t0(p.tune), 0, 1) * 14
  ctx.save()
  ctx.fillStyle = '#fef3c7'
  ctx.fillRect(bx + 10, by + 6, bw - 20, bh - 12 - alHeight)
  // Molten Al layer AT THE BOTTOM (d ≈ 2.3 > 2.1 g/cm³)
  ctx.fillStyle = '#94a3b8'
  ctx.fillRect(bx + 10, by + bh - 8 - alHeight, bw - 20, alHeight)
  ctx.restore()

  textAt(ctx, 'Al₂O₃ + cryolite nóng chảy (d ≈ 2,1 g/cm³)', bx + bw / 2, by + 22, 9.5, INK.amber)
  textAt(ctx, 'Al lỏng ở ĐÁY (d ≈ 2,3 g/cm³) — Al³⁺ + 3e⁻ → Al', bx + bw / 2, by + bh - 8 - alHeight / 2, 9.2, '#ffffff')

  // Three dipped graphite ANODES (+)
  const anodeXs = [128, 222, 316]
  k12Line(ctx, 110, 48, 342, 48, INK.red, 2.6)
  textAt(ctx, 'Anode (+) than chì', 235, 39, 9.5, INK.red)
  for (const ax of anodeXs) {
    k12Line(ctx, ax + 13, 48, ax + 13, 68, PAL.slate, 2)
    roundCard(ctx, ax, 68, 26, 70, '#1e293b', '#475569', 3)
    textAt(ctx, '+', ax + 13, 86, 11, '#fde68a')
    // Rising CO/CO2 bubbles around anode
    for (let i = 0; i < 2; i++) {
      const f = posMod(anim + i * 0.5 + ax * 0.01, 1)
      circle(ctx, ax - 6 + i * 38, 128 - f * 52, 3.8, INK.muted, '#ffffff', 1.1)
    }
  }
  textAt(ctx, 'CO/CO₂↑', 376, 74, 9.2, INK.muted)

  // Cathode (-) label on tank
  drawArrow(ctx, 26, 178, 56, 178, INK.blue, 2.2, 6)
  textAt(ctx, '−', 36, 166, 12, INK.blue)
  textAt(ctx, 'Cathode (−)', bx + bw / 2, by + bh + 11, 9.5, INK.blue)
  textAt(ctx, 'Al lỏng nặng hơn cryolite nên chìm xuống đáy, không bị O₂ không khí oxi hóa', w / 2, h - 32, 9.0, INK.muted)
}

// 10. Cao su sống vs Cao su lưu hóa (cầu nối –S–S–)
function drawPolymerVulcanization(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, INK.violet)) return
  const isVulc = p.variant === 'vulcanized'
  k12Title(
    ctx,
    w,
    isVulc
      ? L('Cao su lưu hóa — Cầu nối –S–S– đàn hồi', 'Vulcanized Rubber (–S–S– Cross-links)', '硫化橡胶（-S-S-交联）', '加硫ゴム（-S-S-架橋）', '가황 고무 (–S–S– 가교 결합)')
      : L('Cao su sống / Nhựa nhiệt dẻo — Mạch trượt', 'Unvulcanized / Thermoplastic Chains', '未硫化橡胶/热塑性链', '未加硫ゴム／熱可塑性', '미가황 고무 / 열가소성 사슬'),
  )

  const F = clamp(t0(p.tune), 0, 1) // tensile force 0..100 N
  const stretch = F * 48
  const slip = isVulc ? 0 : F * 36 // chains slide past each other only when unvulcanized!

  const bx = 56
  const by = 46
  const bw = w - 112
  const bh = 148
  roundCard(ctx, bx, by, bw, bh, '#cbd5e1', PAL.panel, 8)

  // Draw 4 polymer chains
  const rowYs = [74, 106, 138, 170]
  const anchorPts: Array<Array<{ x: number; y: number }>> = []

  for (let r = 0; r < 4; r++) {
    const dir = r % 2 === 0 ? -1 : 1
    const baseLeft = 82 - stretch * 0.35 + dir * slip
    const baseRight = w - 82 + stretch * 0.35 + dir * slip
    const y = rowYs[r]
    const pts: Array<{ x: number; y: number }> = []
    ctx.save()
    ctx.strokeStyle = r % 2 === 0 ? INK.blue : PAL.teal
    ctx.lineWidth = 3.2
    ctx.beginPath()
    const segs = 12
    for (let i = 0; i <= segs; i++) {
      const f = i / segs
      const px = clamp(baseLeft + f * (baseRight - baseLeft), bx + 6, bx + bw - 6)
      const waveAmp = isVulc ? (1 - F * 0.72) * 9 : (1 - F * 0.25) * 6
      const py = y + Math.sin(f * Math.PI * 6 + r) * waveAmp
      pts.push({ x: px, y: py })
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
    ctx.restore()
    anchorPts.push(pts)
  }

  // Disulfide –S–S– cross-links in vulcanized rubber
  if (isVulc) {
    const linkIdxs = [2, 5, 8, 10]
    for (let r = 0; r < 3; r++) {
      for (const li of linkIdxs) {
        if ((r + li) % 2 !== 0) continue
        const p1 = anchorPts[r][li]
        const p2 = anchorPts[r + 1][li]
        k12Line(ctx, p1.x, p1.y, p2.x, p2.y, INK.amber, 2.2)
        const mx = (p1.x + p2.x) / 2
        const my = (p1.y + p2.y) / 2
        roundCard(ctx, mx - 13, my - 7, 26, 14, INK.amber, PAL.softAmber, 6)
        textAt(ctx, 'S–S', mx, my, 8.2, INK.amber)
      }
    }
  }

  // Tensile force arrows
  const fLen = 14 + F * 28
  drawArrow(ctx, bx - 4, 122, bx - 4 - fLen, 122, INK.red, 2.5, 7)
  drawArrow(ctx, bx + bw + 4, 122, bx + bw + 4 + fLen, 122, INK.red, 2.5, 7)
  textAt(ctx, `F=${Math.round(F * 100)}N`, 28, 104, 9, INK.red)
  textAt(ctx, `F=${Math.round(F * 100)}N`, w - 28, 104, 9, INK.red)

  // Bottom status badges
  k12Badge(
    ctx,
    130,
    210,
    isVulc ? 'Không trượt mạch · Đàn hồi tốt' : 'Trượt mạch · Biến dạng vĩnh viễn',
    isVulc ? INK.green : INK.red,
    isVulc ? PAL.softGreen : PAL.softRed,
  )
  k12Badge(
    ctx,
    w - 115,
    210,
    isVulc ? 'Chịu nhiệt, bền cơ học' : 'Kém bền nhiệt, dễ chảy dẻo',
    isVulc ? INK.blue : INK.amber,
    isVulc ? PAL.softBlue : PAL.softAmber,
  )
  textAt(ctx, 'Kéo thanh trượt để thay đổi lực kéo F', w / 2, h - 30, 9.2, INK.muted)
}

// 11. Chuẩn độ oxi hóa – khử FeSO₄ bằng KMnO₄
function drawRedoxTitrationKmno4(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, INK.violet)) return
  roundCard(ctx, 2, 2, w - 4, h - 4, '#cbd5e1', '#ffffff', 12)
  k12Title(ctx, w, L('Chuẩn độ FeSO₄ bằng KMnO₄ (tự chỉ thị)', 'FeSO₄ / KMnO₄ Redox Titration', '高锰酸钾滴定硫酸亚铁', 'KMnO₄によるFeSO₄酸化還元滴定', 'KMnO₄-FeSO₄ 산화환원 적정'))

  // 10.0 mL of 0.10 M FeSO4 = 1.00 mmol Fe2+
  // 0.020 M KMnO4 -> 5 Fe2+ + MnO4- + 8 H+ -> V_eq = 10.0 mL exact!
  const V = clamp(t0(p.tune), 0, 1) * 15.0 // 0..15 mL
  const Veq = 10.0
  const isExcess = V >= Veq + 0.02
  const isAtEq = Math.abs(V - Veq) <= 0.15

  // Solution color in Erlenmeyer flask
  let solColor = '#bbf7d0' // pale green Fe2+
  if (V < Veq) {
    const f = V / Veq
    // blend pale green -> very pale yellow/colorless
    const r = Math.round(187 + f * 65)
    const g = Math.round(247 + f * 5)
    const b = Math.round(208 + f * 30)
    solColor = `rgb(${r},${g},${b})`
  } else {
    const ex = clamp((V - Veq) / 4.5, 0.12, 1)
    const r = Math.round(245 - ex * 83)
    const g = Math.round(208 - ex * 180)
    const b = Math.round(254 - ex * 79)
    solColor = `rgb(${r},${g},${b})`
  }

  // Left: Burette + Erlenmeyer flask
  const bx = 92
  roundCard(ctx, bx - 9, 36, 18, 86, PAL.slate, '#ffffff', 3)
  const bFillH = clamp(((15 - V) / 15) * 76, 4, 76)
  ctx.save()
  ctx.fillStyle = '#9333ea'
  ctx.fillRect(bx - 7, 120 - bFillH, 14, bFillH)
  ctx.restore()
  textLeft(ctx, 'KMnO₄', bx + 14, 54, 9.2, INK.violet)
  textLeft(ctx, '0,020 M', bx + 14, 68, 8.8, INK.muted)
  textLeft(ctx, `V=${V.toFixed(1)} mL`, bx + 14, 86, 9.5, INK.violet)

  // Drop falling
  circle(ctx, bx, 130, 2.8, '#7e22ce', '#9333ea', 1)

  // Erlenmeyer flask
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(bx - 12, 138)
  ctx.lineTo(bx - 12, 154)
  ctx.lineTo(bx - 42, 206)
  ctx.lineTo(bx + 42, 206)
  ctx.lineTo(bx + 12, 154)
  ctx.lineTo(bx + 12, 138)
  ctx.closePath()
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = PAL.slate
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Liquid inside flask
  ctx.beginPath()
  ctx.moveTo(bx - 26, 178)
  ctx.lineTo(bx - 40, 204)
  ctx.lineTo(bx + 40, 204)
  ctx.lineTo(bx + 26, 178)
  ctx.closePath()
  ctx.fillStyle = solColor
  ctx.fill()
  ctx.strokeStyle = PAL.slate
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
  textAt(ctx, 'FeSO₄ 10 mL', bx, 193, 8.6, INK.text)
  textAt(ctx, isExcess ? 'Hồng tím bền!' : isAtEq ? 'Điểm tương đương!' : 'Gần không màu', bx, 217, 9, isExcess || isAtEq ? INK.violet : INK.green)

  // Right: Nernstian Redox titration curve E(V) vs V_KMnO4
  const gx0 = 200
  const gx1 = w - 18
  const gy0 = 40
  const gy1 = 166
  const calcE = (vv: number) => {
    if (vv <= 0.1) return 0.62
    if (vv < Veq - 0.05) return clamp(0.77 + 0.0592 * Math.log10(vv / (Veq - vv)), 0.62, 1.05)
    if (vv <= Veq + 0.05) return 1.39 // (1*0.77 + 5*1.51)/6
    return clamp(1.51 + (0.0592 / 5) * Math.log10((vv - Veq) / Veq), 1.44, 1.56)
  }
  const mapX = (vv: number) => gx0 + (vv / 15) * (gx1 - gx0)
  const mapY = (ev: number) => gy1 - ((ev - 0.55) / 1.1) * (gy1 - gy0)

  roundCard(ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, '#cbd5e1', '#f8fafc', 6)
  k12Line(ctx, mapX(Veq), gy0, mapX(Veq), gy1, INK.violet, 1.2, true)
  textAt(ctx, 'V_tđ=10,0 mL', mapX(Veq), gy0 - 8, 8.8, INK.violet)
  textAt(ctx, 'E (V)', gx0 + 18, gy0 + 10, 8.5, INK.muted)
  textAt(ctx, '0', mapX(0) + 4, gy1 + 11, 8.5, INK.muted)
  textAt(ctx, '5', mapX(5), gy1 + 11, 8.5, INK.muted)
  textAt(ctx, '10', mapX(10), gy1 + 11, 8.5, INK.violet)
  textAt(ctx, '15 mL', mapX(15) - 12, gy1 + 11, 8.5, INK.muted)

  ctx.save()
  ink(ctx, INK.violet)
  ctx.lineWidth = 2.1
  ctx.beginPath()
  for (let i = 0; i <= 120; i++) {
    const vv = (i / 120) * 15
    const sx = mapX(vv)
    const sy = mapY(calcE(vv))
    if (i === 0) ctx.moveTo(sx, sy)
    else ctx.lineTo(sx, sy)
  }
  ctx.stroke()
  ctx.restore()

  const curE = calcE(V)
  circle(ctx, mapX(V), mapY(curE), 5, INK.violet, '#f3e8ff', 2)
  textAt(ctx, `E=${curE.toFixed(2)}V`, clamp(mapX(V), gx0 + 28, gx1 - 28), mapY(curE) - 12, 8.8, INK.violet)

  roundCard(ctx, gx0, 188, gx1 - gx0, 22, '#cbd5e1', PAL.panel, 6)
  textAt(ctx, '5Fe²⁺ + MnO₄⁻ + 8H⁺ → 5Fe³⁺ + Mn²⁺ + 4H₂O', (gx0 + gx1) / 2, 199, 8.6, PAL.slate)
  textAt(ctx, 'Tự chỉ thị: dư 1 giọt KMnO₄ tại V ≥ 10,05 mL làm dung dịch hóa hồng nhạt', w / 2, h - 38, 8.8, INK.muted)
}

// 12. Chu kì tim 0,8 s & Quang hợp C₃ / C₄ / CAM
function drawCardiacCycleC3C4Cam(ctx: Ctx, w: number, h: number, p: LessonParams, rawT: number) {
  if (tinyGuard(ctx, w, h, INK.red)) return
  const isPhoto = p.variant === 'c3-c4-cam'
  k12Title(
    ctx,
    w,
    isPhoto
      ? L('So sánh quang hợp C₃, C₄ và CAM', 'C₃, C₄ & CAM Photosynthesis', 'C₃、C₄ 与 CAM 光合作用', 'C₃・C₄・CAM光合成比較', 'C₃·C₄·CAM 광합성 비교')
      : L('Chu kì tim 0,8 s (75 nhịp/phút)', '0.8 s Cardiac Cycle (75 bpm)', '0.8秒心动周期（75次/分）', '0.8秒の心周期（75拍/分）', '0.8초 심장 주기 (분당 75회)'),
  )

  if (!isPhoto) {
    const cycleT = posMod(clamp(t0(p.tune), 0, 1) * 0.8 + rawT * 0.28, 0.8)
    const cx = 132
    const cy = 128
    const r = 74

    const startAng = -Math.PI / 2
    const phases = [
      { a0: 0, a1: 0.1, lbl: 'Nhĩ co (0,1s)', col: INK.amber, fill: 'rgba(217,119,6,0.28)' },
      { a0: 0.1, a1: 0.4, lbl: 'Thất co (0,3s)', col: INK.red, fill: 'rgba(220,38,38,0.24)' },
      { a0: 0.4, a1: 0.8, lbl: 'Dãn chung (0,4s)', col: INK.blue, fill: 'rgba(37,99,235,0.20)' },
    ]
    for (const ph of phases) {
      const s0 = startAng + (ph.a0 / 0.8) * Math.PI * 2
      const s1 = startAng + (ph.a1 / 0.8) * Math.PI * 2
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, r, s0, s1)
      ctx.closePath()
      ctx.fillStyle = ph.fill
      ctx.fill()
      ctx.strokeStyle = ph.col
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()
    }
    circle(ctx, cx, cy, 24, PAL.slate, '#ffffff', 1.4)
    textAt(ctx, `${cycleT.toFixed(2)}s`, cx, cy, 10.5, INK.text)

    // Sound markers T1 (0.1 s) & T2 (0.4 s)
    const t1Ang = startAng + (0.1 / 0.8) * Math.PI * 2
    const t2Ang = startAng + (0.4 / 0.8) * Math.PI * 2
    k12Badge(ctx, cx + Math.cos(t1Ang) * (r + 19), cy + Math.sin(t1Ang) * (r + 19), 'T1', INK.red, PAL.softRed)
    k12Badge(ctx, cx + Math.cos(t2Ang) * (r + 19), cy + Math.sin(t2Ang) * (r + 19), 'T2', INK.blue, PAL.softBlue)

    // Sweep hand
    const curAng = startAng + (cycleT / 0.8) * Math.PI * 2
    drawArrow(ctx, cx, cy, cx + Math.cos(curAng) * (r - 6), cy + Math.sin(curAng) * (r - 6), PAL.slate, 2.5, 7)

    // Right status panel
    const rx = 238
    const rw = w - rx - 14
    const phaseIdx = cycleT < 0.1 ? 0 : cycleT < 0.4 ? 1 : 2
    roundCard(ctx, rx, 46, rw, 162, '#cbd5e1', PAL.panel, 8)
    textAt(ctx, phases[phaseIdx].lbl, rx + rw / 2, 66, 12, phases[phaseIdx].col)
    k12Line(ctx, rx + 10, 80, rx + rw - 10, 80, PAL.grid, 1)

    const avOpen = phaseIdx !== 1
    const slOpen = phaseIdx === 1
    textLeft(ctx, `Van nhĩ-thất (AV): ${avOpen ? 'MỞ' : 'ĐÓNG'}`, rx + 12, 102, 10.2, avOpen ? INK.green : INK.red)
    textLeft(ctx, `Van bán nguyệt (SL): ${slOpen ? 'MỞ' : 'ĐÓNG'}`, rx + 12, 124, 10.2, slOpen ? INK.green : INK.red)
    k12Line(ctx, rx + 10, 140, rx + rw - 10, 140, PAL.grid, 1)
    textLeft(ctx, '• T1 (0,1s): AV đóng ("Bùm")', rx + 12, 158, 9.4, INK.red)
    textLeft(ctx, '• T2 (0,4s): SL đóng ("Tặc")', rx + 12, 176, 9.4, INK.blue)
    textLeft(ctx, '• Tim nghỉ 50% chu kì (0,4/0,8 s)', rx + 12, 194, 9.2, INK.muted)
    textAt(ctx, 'Nhĩ co 0,1 s → Thất co 0,3 s → Dãn chung 0,4 s', w / 2, h - 32, 9.3, INK.muted)
    return
  }

  // C3 / C4 / CAM selector via slider
  const u = clamp(t0(p.tune), 0, 1)
  const mode = u < 0.34 ? 'C3' : u < 0.67 ? 'C4' : 'CAM'
  const cols = ['C3', 'C4', 'CAM'] as const
  const cw = (w - 40) / 3 - 6

  cols.forEach((c, idx) => {
    const x = 20 + idx * (cw + 9)
    const active = c === mode
    const borderCol = c === 'C3' ? INK.green : c === 'C4' ? INK.amber : INK.violet
    const bgCol = active ? (c === 'C3' ? PAL.softGreen : c === 'C4' ? PAL.softAmber : PAL.softViolet) : PAL.panel
    roundCard(ctx, x, 42, cw, 168, active ? borderCol : '#cbd5e1', bgCol, 8)
    textAt(ctx, c === 'C3' ? 'Thực vật C₃' : c === 'C4' ? 'Thực vật C₄' : 'Thực vật CAM', x + cw / 2, 60, 11.5, borderCol)

    if (c === 'C3') {
      textAt(ctx, 'Lúa, đậu, khoai', x + cw / 2, 77, 9.2, INK.muted)
      roundCard(ctx, x + 10, 90, cw - 20, 42, INK.green, '#ffffff', 5)
      textAt(ctx, 'TB mô giậu', x + cw / 2, 102, 8.8, INK.green)
      textAt(ctx, 'CO₂→3-PGA→Calvin', x + cw / 2, 118, 8.4, INK.text)
      textAt(ctx, 'Hô hấp sáng: CÓ', x + cw / 2, 152, 9.2, INK.red)
      textAt(ctx, 'Khí hậu: Ôn hòa', x + cw / 2, 174, 9, INK.muted)
    } else if (c === 'C4') {
      textAt(ctx, 'Ngô, mía, cao lương', x + cw / 2, 77, 9.2, INK.muted)
      roundCard(ctx, x + 10, 88, cw - 20, 26, INK.amber, '#ffffff', 5)
      textAt(ctx, 'Mô giậu: PEP→OAA(4C)', x + cw / 2, 101, 8.1, INK.text)
      drawArrow(ctx, x + cw / 2, 114, x + cw / 2, 128, INK.amber, 1.5, 5)
      roundCard(ctx, x + 10, 129, cw - 20, 26, INK.amber, '#ffffff', 5)
      textAt(ctx, 'Bao bó mạch: Calvin', x + cw / 2, 142, 8.3, INK.text)
      textAt(ctx, 'Tách biệt KHÔNG GIAN', x + cw / 2, 169, 8.8, INK.green)
      textAt(ctx, 'Hô hấp sáng: KHÔNG', x + cw / 2, 187, 8.8, INK.green)
    } else {
      textAt(ctx, 'Xương rồng, dứa', x + cw / 2, 77, 9.2, INK.muted)
      roundCard(ctx, x + 10, 88, cw - 20, 26, INK.violet, '#ffffff', 5)
      textAt(ctx, 'ĐÊM (mở): → Malat', x + cw / 2, 101, 8.3, INK.text)
      drawArrow(ctx, x + cw / 2, 114, x + cw / 2, 128, INK.violet, 1.5, 5)
      roundCard(ctx, x + 10, 129, cw - 20, 26, INK.violet, '#ffffff', 5)
      textAt(ctx, 'NGÀY (đóng): Calvin', x + cw / 2, 142, 8.2, INK.text)
      textAt(ctx, 'Tách biệt THỜI GIAN', x + cw / 2, 169, 8.8, INK.green)
      textAt(ctx, 'Giữ nước tối đa', x + cw / 2, 187, 8.8, INK.blue)
    }
  })
  textAt(ctx, 'Kéo thanh trượt để nhấn mạnh từng con đường cố định CO₂', w / 2, h - 32, 9.3, INK.muted)
}

// 13. Di truyền liên kết giới tính (Morgan) & Phiêu bạt di truyền
function drawSexLinkedMorganDrift(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, PAL.pink)) return
  const isDrift = p.variant === 'genetic-drift'
  k12Title(
    ctx,
    w,
    isDrift
      ? L('Phiêu bạt di truyền — Hiệu ứng cổ chai', 'Genetic Drift — Bottleneck Effect', '遗传漂变—瓶颈效应', '遺伝的浮動—ボトルネック効果', '유전적 부동 — 병목 효과')
      : L('Morgan: Di truyền liên kết X (lai thuận – nghịch)', 'Morgan X-Linked Reciprocal Crosses', '摩尔根伴X遗传正反交', 'モーガン伴X遺伝の正逆交雑', '모건 X연관 유전 정역교배'),
  )

  if (!isDrift) {
    const isReciprocal = t0(p.tune) >= 0.5
    k12Badge(
      ctx,
      w / 2,
      44,
      isReciprocal ? 'LAI NGHỊCH: ♀ XᵃXᵃ (trắng) × ♂ XᴬY (đỏ)' : 'LAI THUẬN: ♀ XᴬXᴬ (đỏ) × ♂ XᵃY (trắng)',
      isReciprocal ? INK.violet : INK.blue,
      isReciprocal ? PAL.softViolet : PAL.softBlue,
    )

    // F1 row
    const drawFlyBadge = (cx: number, cy: number, gt: string, redEye: boolean, male: boolean) => {
      roundCard(ctx, cx - 54, cy - 18, 108, 36, redEye ? INK.red : '#94a3b8', redEye ? '#fff1f2' : '#f8fafc', 7)
      circle(ctx, cx - 36, cy, 8, '#334155', redEye ? INK.red : '#ffffff', 1.4)
      textAt(ctx, male ? '♂' : '♀', cx - 18, cy, 12, male ? INK.blue : PAL.pink)
      textAt(ctx, gt, cx + 16, cy - 5, 9.6, INK.text)
      textAt(ctx, redEye ? 'Mắt đỏ' : 'Mắt trắng', cx + 16, cy + 9, 8.6, redEye ? INK.red : INK.muted)
    }

    textLeft(ctx, 'P:', 24, 86, 11, INK.muted)
    drawFlyBadge(118, 86, isReciprocal ? 'XᵃXᵃ' : 'XᴬXᴬ', !isReciprocal, false)
    textAt(ctx, '×', 230, 86, 14, INK.muted)
    drawFlyBadge(342, 86, isReciprocal ? 'XᴬY' : 'XᵃY', isReciprocal, true)

    drawArrow(ctx, 230, 98, 230, 118, PAL.slate, 1.8, 6)
    textLeft(ctx, 'F₁:', 24, 138, 11, INK.muted)
    drawFlyBadge(118, 138, 'XᴬXᵃ', true, false)
    drawFlyBadge(342, 138, isReciprocal ? 'XᵃY' : 'XᴬY', !isReciprocal, true)

    if (isReciprocal) {
      // Criss-cross inheritance arrows!
      drawArrow(ctx, 132, 104, 326, 120, INK.muted, 1.4, 5)
      drawArrow(ctx, 326, 104, 132, 120, INK.red, 1.4, 5)
      textAt(ctx, 'Di truyền chéo!', 230, 138, 9.2, INK.violet)
    } else {
      textAt(ctx, '100% mắt đỏ', 230, 138, 9.5, INK.green)
    }

    // F2 summary card
    roundCard(ctx, 30, 170, w - 60, 44, '#cbd5e1', PAL.panel, 8)
    textAt(ctx, 'Đời F₂ (từ F₁ × F₁):', w / 2, 183, 9.5, INK.muted)
    if (!isReciprocal) {
      textAt(ctx, '1 XᴬXᴬ : 1 XᴬXᵃ : 1 XᴬY : 1 XᵃY  ⇒  3 đỏ : 1 trắng (toàn bộ ♂!)', w / 2, 200, 10.2, INK.blue)
    } else {
      textAt(ctx, '1 XᴬXᵃ : 1 XᵃXᵃ : 1 XᴬY : 1 XᵃY  ⇒  1 đỏ : 1 trắng (cả ♀ và ♂)', w / 2, 200, 10.2, INK.violet)
    }
    textAt(ctx, 'Kéo thanh trượt trái / phải để chuyển Lai thuận ↔ Lai nghịch', w / 2, h - 32, 9.2, INK.muted)
    return
  }

  // Genetic drift bottleneck simulation (deterministic seeded)
  const u = clamp(t0(p.tune), 0, 1)
  const nSmall = Math.round(4 + (1 - u) * 24) // tighter bottleneck as slider moves right
  const gens = 20
  const largeP: number[] = [0.5]
  const smallP: number[] = [0.5]

  let seed = 1337
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const stepBinom = (prob: number, nIndiv: number) => {
    const trials = 2 * nIndiv
    let hits = 0
    for (let i = 0; i < trials; i++) {
      if (nextRand() < prob) hits++
    }
    return hits / trials
  }
  for (let g = 1; g <= gens; g++) {
    largeP.push(stepBinom(largeP[g - 1], 400))
    const popN = g >= 6 && g <= 13 ? nSmall : 120
    smallP.push(stepBinom(smallP[g - 1], popN))
  }

  const gx0 = 42
  const gx1 = w - 20
  const gy0 = 44
  const gy1 = 198
  const mapX = (g: number) => gx0 + (g / gens) * (gx1 - gx0)
  const mapY = (pv: number) => gy1 - pv * (gy1 - gy0)

  roundCard(ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, '#cbd5e1', '#ffffff', 6)
  // Bottleneck shaded window (gen 6..13)
  ctx.save()
  ctx.fillStyle = 'rgba(220, 38, 38, 0.11)'
  ctx.fillRect(mapX(6), gy0 + 1, mapX(13) - mapX(6), gy1 - gy0 - 2)
  ctx.restore()
  textAt(ctx, `Cổ chai (N=${nSmall})`, (mapX(6) + mapX(13)) / 2, gy0 + 12, 9, INK.red)

  k12Line(ctx, gx0, mapY(0.5), gx1, mapY(0.5), PAL.grid, 1, true)
  textAt(ctx, '1,0', gx0 - 14, mapY(1.0), 8.5, INK.muted)
  textAt(ctx, '0,5', gx0 - 14, mapY(0.5), 8.5, INK.muted)
  textAt(ctx, '0,0', gx0 - 14, mapY(0.0), 8.5, INK.muted)
  textAt(ctx, 'Thế hệ (0 → 20)', (gx0 + gx1) / 2, gy1 + 12, 9, INK.muted)

  // Large population curve
  ctx.save()
  ink(ctx, INK.blue)
  ctx.lineWidth = 2.0
  ctx.beginPath()
  largeP.forEach((pv, g) => {
    if (g === 0) ctx.moveTo(mapX(g), mapY(pv))
    else ctx.lineTo(mapX(g), mapY(pv))
  })
  ctx.stroke()
  // Small bottleneck curve
  ink(ctx, INK.red)
  ctx.lineWidth = 2.3
  ctx.beginPath()
  smallP.forEach((pv, g) => {
    if (g === 0) ctx.moveTo(mapX(g), mapY(pv))
    else ctx.lineTo(mapX(g), mapY(pv))
  })
  ctx.stroke()
  ctx.restore()

  k12Badge(ctx, 132, 214, `Quần thể lớn: p = ${largeP[gens].toFixed(2)}`, INK.blue, PAL.softBlue)
  k12Badge(ctx, w - 134, 214, `Qua cổ chai: p = ${smallP[gens].toFixed(2)}`, INK.red, PAL.softRed)
  textAt(ctx, 'Kéo thanh trượt sang phải để thu hẹp nút cổ chai (N giảm mạnh)', w / 2, h - 32, 9.2, INK.muted)
}

// 14. Stack (LIFO / DFS) & Queue (FIFO / BFS) trên đồ thị 7 đỉnh A–G
type GraphStep = { cur: string; container: string[]; visited: string[] }

const GRAPH_NODES: Record<string, { x: number; y: number }> = {
  A: { x: 132, y: 58 },
  B: { x: 76, y: 108 },
  C: { x: 188, y: 108 },
  D: { x: 46, y: 162 },
  E: { x: 112, y: 162 },
  F: { x: 188, y: 162 },
  G: { x: 79, y: 204 },
}

const GRAPH_EDGES: Array<[string, string]> = [
  ['A', 'B'],
  ['A', 'C'],
  ['B', 'D'],
  ['B', 'E'],
  ['C', 'F'],
  ['D', 'G'],
  ['E', 'G'],
]

const BFS_STEPS: GraphStep[] = [
  { cur: '', container: ['A'], visited: [] },
  { cur: 'A', container: ['B', 'C'], visited: ['A'] },
  { cur: 'B', container: ['C', 'D', 'E'], visited: ['A', 'B'] },
  { cur: 'C', container: ['D', 'E', 'F'], visited: ['A', 'B', 'C'] },
  { cur: 'D', container: ['E', 'F', 'G'], visited: ['A', 'B', 'C', 'D'] },
  { cur: 'E', container: ['F', 'G'], visited: ['A', 'B', 'C', 'D', 'E'] },
  { cur: 'F', container: ['G'], visited: ['A', 'B', 'C', 'D', 'E', 'F'] },
  { cur: 'G', container: [], visited: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] },
]

const DFS_STEPS: GraphStep[] = [
  { cur: '', container: ['A'], visited: [] },
  { cur: 'A', container: ['C', 'B'], visited: ['A'] },
  { cur: 'B', container: ['C', 'E', 'D'], visited: ['A', 'B'] },
  { cur: 'D', container: ['C', 'E', 'G'], visited: ['A', 'B', 'D'] },
  { cur: 'G', container: ['C', 'E'], visited: ['A', 'B', 'D', 'G'] },
  { cur: 'E', container: ['C'], visited: ['A', 'B', 'D', 'G', 'E'] },
  { cur: 'C', container: ['F'], visited: ['A', 'B', 'D', 'G', 'E', 'C'] },
  { cur: 'F', container: [], visited: ['A', 'B', 'D', 'G', 'E', 'C', 'F'] },
]

function drawStackQueueBfsDfs(ctx: Ctx, w: number, h: number, p: LessonParams) {
  if (tinyGuard(ctx, w, h, INK.green)) return
  const isDfs = p.variant === 'dfs-stack'
  k12Title(
    ctx,
    w,
    isDfs
      ? L('Duyệt sâu DFS với Ngăn xếp (Stack — LIFO)', 'DFS Traversal with Stack (LIFO)', '栈 (LIFO) 深度优先搜索 DFS', 'スタック(LIFO)による深さ優先探索', '스택(LIFO) 깊이 우선 탐색 DFS')
      : L('Duyệt rộng BFS với Hàng đợi (Queue — FIFO)', 'BFS Traversal with Queue (FIFO)', '队列 (FIFO) 广度优先搜索 BFS', 'キュー(FIFO)による幅優先探索', '큐(FIFO) 너비 우선 탐색 BFS'),
  )

  const step = clamp(Math.round(clamp(t0(p.tune), 0, 1) * 7), 0, 7)
  const st = (isDfs ? DFS_STEPS : BFS_STEPS)[step]

  // Left: 7-node graph
  roundCard(ctx, 16, 36, 212, 184, '#cbd5e1', '#ffffff', 8)
  for (const [u, v] of GRAPH_EDGES) {
    const p1 = GRAPH_NODES[u]
    const p2 = GRAPH_NODES[v]
    const bothVisited = st.visited.includes(u) && st.visited.includes(v)
    k12Line(ctx, p1.x, p1.y, p2.x, p2.y, bothVisited ? INK.green : '#cbd5e1', bothVisited ? 2.2 : 1.5)
  }
  for (const [id, pt] of Object.entries(GRAPH_NODES)) {
    const isCur = st.cur === id
    const isVis = st.visited.includes(id)
    const isInQ = st.container.includes(id)
    const stroke = isCur ? INK.amber : isVis ? INK.green : isInQ ? INK.blue : PAL.slate
    const fill = isCur ? PAL.softAmber : isVis ? PAL.softGreen : isInQ ? PAL.softBlue : '#ffffff'
    circle(ctx, pt.x, pt.y, isCur ? 14 : 12.5, stroke, fill, isCur ? 2.4 : 1.6)
    textAt(ctx, id, pt.x, pt.y, 11, stroke)
  }

  // Right: Queue (FIFO) or Stack (LIFO) box
  const rx = 242
  const rw = w - rx - 16
  roundCard(ctx, rx, 36, rw, 134, '#cbd5e1', PAL.panel, 8)
  textAt(ctx, `Bước ${step} / 7 — ${isDfs ? 'Stack (LIFO)' : 'Queue (FIFO)'}`, rx + rw / 2, 54, 10.5, isDfs ? INK.violet : INK.blue)

  if (!isDfs) {
    // Horizontal Queue pipe (front left, rear right)
    textLeft(ctx, '← Đầu ra (front)', rx + 12, 76, 8.6, INK.green)
    textAt(ctx, 'Vào sau (rear) ←', rx + rw - 48, 76, 8.6, INK.blue)
    k12Line(ctx, rx + 18, 88, rx + rw - 18, 88, INK.blue, 1.8)
    k12Line(ctx, rx + 18, 126, rx + rw - 18, 126, INK.blue, 1.8)
    if (st.container.length === 0) {
      textAt(ctx, '(rỗng)', rx + rw / 2, 107, 10, INK.muted)
    } else {
      st.container.forEach((node, i) => {
        const bx = rx + 26 + i * 44
        roundCard(ctx, bx, 93, 36, 28, INK.blue, PAL.softBlue, 5)
        textAt(ctx, node, bx + 18, 107, 11.5, INK.blue)
      })
    }
    textAt(ctx, 'Vào trước ra trước (theo từng lớp)', rx + rw / 2, 150, 9, INK.muted)
  } else {
    // Vertical Stack box (bottom closed, top open)
    const sx = rx + rw / 2 - 36
    k12Line(ctx, sx, 72, sx, 152, INK.violet, 2)
    k12Line(ctx, sx + 72, 72, sx + 72, 152, INK.violet, 2)
    k12Line(ctx, sx, 152, sx + 72, 152, INK.violet, 2)
    textLeft(ctx, '← Đỉnh (top)', sx + 78, 86, 8.6, INK.violet)
    if (st.container.length === 0) {
      textAt(ctx, '(rỗng)', sx + 36, 116, 10, INK.muted)
    } else {
      st.container.forEach((node, i) => {
        const by = 148 - (i + 1) * 24
        roundCard(ctx, sx + 8, by, 56, 21, INK.violet, PAL.softViolet, 4)
        textAt(ctx, node, sx + 36, by + 10.5, 11, INK.violet)
      })
    }
  }

  // Visited order strip
  roundCard(ctx, rx, 178, rw, 42, '#cbd5e1', '#ffffff', 8)
  textAt(ctx, 'Thứ tự đã duyệt:', rx + rw / 2, 191, 9, INK.muted)
  textAt(
    ctx,
    st.visited.length === 0 ? '(chưa duyệt)' : st.visited.join(' → '),
    rx + rw / 2,
    207,
    10.5,
    INK.green,
  )
  textAt(ctx, 'Kéo thanh trượt để chạy từng bước 0 → 7', w / 2, h - 32, 9.2, INK.muted)
}

export const K12_EXTRA_C3_FIGURES: K12FigureItem[] = [
  registerSliderFigure(
    {
      id: 'pascal-newton-binomial',
      subject: 'math',
      label: L('Tam giác Pascal & Nhị thức Newton', "Pascal's Triangle & Binomial", '杨辉三角与二项式', 'パスカルの三角形と二項定理', '파스칼의 삼각형과 이항정리'),
      w: 460,
      h: 270,
      fields: [],
      grades: ['g10'],
    },
    drawPascalNewton,
  ),
  registerDualSliderFigure(
    {
      id: 'oxy-line-normal-director',
      subject: 'math',
      label: L('Đường thẳng Oxy: n ⊥ Δ & u ∥ Δ', 'Oxy Line: Normal & Director', '平面直线：法向量与方向向量', '平面直線：法線と方向', '평면 직선: 법선과 방향'),
      w: 460,
      h: 270,
      fields: [],
      grades: ['g10'],
    },
    drawOxyLineNormalDirector,
    false,
    () => ['Góc nghiêng φ', 'Hệ số c'],
  ),
  registerSliderFigure(
    {
      id: 'limit-continuity-epsilon',
      subject: 'math',
      label: L('Giới hạn & Tính liên tục (ε − h)', 'Limit & Continuity (ε − h)', '极限与连续性', '極限と連続性', '극한과 연속성'),
      w: 460,
      h: 265,
      fields: ['variant'],
      grades: ['g11'],
      variants: [
        V('continuous', 'Liên tục', 'Continuous', '连续', '連続', '연속'),
        V('discontinuous', 'Gián đoạn nhảy', 'Jump discontinuity', '跳跃间断', '跳躍不連続', '도약 불연속'),
      ],
    },
    drawLimitContinuity,
  ),
  registerSliderFigure(
    {
      id: 'grouped-stats-quartiles',
      subject: 'math',
      label: L('Thống kê ghép nhóm: Q₁–Q₃ & s', 'Grouped Stats: Quartiles & SD', '分组统计：四分位数与标准差', '度数分布：四分位数と標準偏差', '도수분포: 사분위수와 표준편차'),
      w: 470,
      h: 265,
      fields: ['variant'],
      grades: ['g11', 'g12'],
      variants: [
        V('quartiles', 'Tứ phân vị', 'Quartiles', '四分位数', '四分位数', '사분위수'),
        V('variance-sd', 'Phương sai & SD', 'Variance & SD', '方差与标准差', '分散と標準偏差', '분산과 표준편차'),
      ],
    },
    drawGroupedStatsQuartiles,
  ),
  registerSliderFigure(
    {
      id: 'horizontal-throw-freefall',
      subject: 'physics',
      label: L('Ném ngang & Rơi tự do', 'Horizontal Throw & Free Fall', '平抛与自由落体', '水平投射と自由落下', '수평 투사와 자유 낙하'),
      w: 460,
      h: 265,
      fields: [],
      grades: ['g10'],
    },
    drawHorizontalThrowFreefall,
    true,
  ),
  registerSliderFigure(
    {
      id: 'first-law-thermo-cylinder',
      subject: 'physics',
      label: L('Nguyên lí I NĐLH: ΔU = A + Q', '1st Law Thermo: ΔU = A + Q', '热力学第一定律', '熱力学第一法則', '열역학 제1법칙'),
      w: 460,
      h: 265,
      fields: ['variant'],
      grades: ['g12'],
      variants: [
        V('isochoric', 'Đẳng tích', 'Isochoric', '等容', '定積', '등적'),
        V('isothermal', 'Đẳng nhiệt', 'Isothermal', '等温', '等温', '등온'),
        V('adiabatic', 'Đoạn nhiệt', 'Adiabatic', '绝热', '断熱', '단열'),
      ],
    },
    drawFirstLawThermoCylinder,
  ),
  registerSliderFigure(
    {
      id: 'power-grid-three-phase',
      subject: 'physics',
      label: L('Truyền tải điện & Dòng 3 pha', 'Power Grid & Three-Phase AC', '高压输电与三相电', '送電損失と三相交流', '송전 손실과 3상 교류'),
      w: 470,
      h: 265,
      fields: ['variant'],
      grades: ['g12'],
      variants: [
        V('grid-loss', 'Hao phí truyền tải', 'Grid loss', '输电损耗', '送電損失', '송전 손실'),
        V('three-phase', 'Dòng 3 pha', 'Three-phase AC', '三相交流电', '三相交流', '3상 교류'),
      ],
    },
    drawPowerGridThreePhase,
    true,
  ),
  registerSliderFigure(
    {
      id: 'pn-junction-semiconductor',
      subject: 'physics',
      label: L('Chuyển tiếp p–n & Điôt', 'p–n Junction & Diode', 'p-n结与二极管', 'p-n接合とダイオード', 'p-n 접합과 다이오드'),
      w: 460,
      h: 265,
      fields: [],
      grades: ['g11', 'g12'],
    },
    drawPnJunction,
    true,
  ),
  registerSliderFigure(
    {
      id: 'fuel-cell-hall-heroult',
      subject: 'chemistry',
      label: L('Pin nhiên liệu & Hall–Héroult', 'Fuel Cell & Hall–Héroult', '燃料电池与霍尔-埃鲁特法', '燃料電池とホール・エルー法', '연료전지와 홀-에루트법'),
      w: 470,
      h: 265,
      fields: ['variant'],
      grades: ['g12'],
      variants: [
        V('fuel-cell', 'Pin nhiên liệu H₂–O₂', 'H₂–O₂ fuel cell', '氢氧燃料电池', '水素酸素燃料電池', '수소-산소 연료전지'),
        V('hall-heroult', 'Điện phân Al₂O₃', 'Hall–Héroult Al', '电解铝', 'アルミナ電解', '알루미나 전해'),
      ],
    },
    drawFuelCellHallHeroult,
    true,
  ),
  registerSliderFigure(
    {
      id: 'polymer-vulcanization',
      subject: 'chemistry',
      label: L('Cao su sống & Lưu hóa', 'Polymer & Vulcanization', '高分子与硫化橡胶', '高分子と加硫ゴム', '고분자와 가황 고무'),
      w: 460,
      h: 255,
      fields: ['variant'],
      grades: ['g12'],
      variants: [
        V('thermoplastic', 'Cao su sống', 'Unvulcanized', '未硫化', '未加硫', '미가황'),
        V('vulcanized', 'Cao su lưu hóa', 'Vulcanized', '硫化橡胶', '加硫ゴム', '가황 고무'),
      ],
    },
    drawPolymerVulcanization,
  ),
  registerSliderFigure(
    {
      id: 'redox-titration-kmno4',
      subject: 'chemistry',
      label: L('Chuẩn độ FeSO₄ bằng KMnO₄', 'FeSO₄ / KMnO₄ Titration', '高锰酸钾滴定', 'KMnO₄滴定', 'KMnO₄ 적정'),
      w: 460,
      h: 265,
      fields: [],
      grades: ['g11', 'g12'],
    },
    drawRedoxTitrationKmno4,
  ),
  registerSliderFigure(
    {
      id: 'cardiac-cycle-c3-c4-cam',
      subject: 'biology',
      label: L('Chu kì tim & C₃/C₄/CAM', 'Cardiac Cycle & C₃/C₄/CAM', '心动周期与光合途径', '心周期とC₃/C₄/CAM', '심장 주기와 C₃/C₄/CAM'),
      w: 460,
      h: 265,
      fields: ['variant'],
      grades: ['g11'],
      variants: [
        V('cardiac-08s', 'Chu kì tim 0,8 s', '0.8 s cardiac cycle', '0.8秒心动周期', '0.8秒心周期', '0.8초 심장 주기'),
        V('c3-c4-cam', 'Quang hợp C₃/C₄/CAM', 'C₃/C₄/CAM', 'C₃/C₄/CAM', 'C₃/C₄/CAM', 'C₃/C₄/CAM'),
      ],
    },
    drawCardiacCycleC3C4Cam,
    true,
  ),
  registerSliderFigure(
    {
      id: 'sex-linked-morgan-drift',
      subject: 'biology',
      label: L('Di truyền liên kết X & Phiêu bạt', 'X-Linked & Genetic Drift', '伴X遗传与遗传漂变', '伴X遺伝と遺伝的浮動', 'X연관 유전과 유전적 부동'),
      w: 460,
      h: 265,
      fields: ['variant'],
      grades: ['g12'],
      variants: [
        V('sex-linked', 'Morgan (liên kết X)', 'Morgan X-linked', '摩尔根伴X', 'モーガン伴X', '모건 X연관'),
        V('genetic-drift', 'Phiêu bạt di truyền', 'Genetic drift', '遗传漂变', '遺伝的浮動', '유전적 부동'),
      ],
    },
    drawSexLinkedMorganDrift,
  ),
  registerSliderFigure(
    {
      id: 'stack-queue-bfs-dfs',
      subject: 'math',
      label: L('Stack/Queue: duyệt đồ thị BFS/DFS', 'Stack/Queue: BFS & DFS', '栈与队列：BFS与DFS', 'スタック/キュー：BFSとDFS', '스택/큐: BFS와 DFS'),
      w: 470,
      h: 265,
      fields: ['variant'],
      grades: ['g10', 'g11', 'g12'],
      variants: [
        V('bfs-queue', 'BFS (Queue — FIFO)', 'BFS (Queue)', 'BFS (队列)', 'BFS (キュー)', 'BFS (큐)'),
        V('dfs-stack', 'DFS (Stack — LIFO)', 'DFS (Stack)', 'DFS (栈)', 'DFS (スタック)', 'DFS (스택)'),
      ],
    },
    drawStackQueueBfsDfs,
  ),
]
