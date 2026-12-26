import {
  INK,
  circle,
  clamp,
  ink,
  k12Badge,
  k12Line,
  k12Title,
  L,
  posMod,
  registerSliderFigure,
  roundCard,
  safeTime,
  t0,
  textAt,
  V,
  type Ctx,
  type K12FigureItem,
} from './figures-k12-kit'

function tinyGuard(ctx: Ctx, w: number, h: number, accent: string = INK.sky): boolean {
  if (w >= 110 && h >= 70) return false
  roundCard(ctx, 2, 2, Math.max(4, w - 4), Math.max(4, h - 4), accent, '#f8fafc', 4)
  k12Line(ctx, 6, h / 2, Math.max(8, w - 6), h / 2, accent, 1.5)
  return true
}

function arrow(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lw = 2,
  head = 7,
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  if (!Number.isFinite(len) || len < 1) return
  const ux = dx / len
  const uy = dy / len
  const hs = Math.min(head, len * 0.45)
  ctx.save()
  ink(ctx, color)
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - ux * hs - uy * hs * 0.55, y2 - uy * hs + ux * hs * 0.55)
  ctx.lineTo(x2 - ux * hs + uy * hs * 0.55, y2 - uy * hs - ux * hs * 0.55)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function fillPoly(
  ctx: Ctx,
  pts: Array<[number, number]>,
  fill: string,
  stroke?: string,
  lw = 1.6,
) {
  if (pts.length < 3) return
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.stroke()
  }
  ctx.restore()
}

function rightAngle(
  ctx: Ctx,
  px: number,
  py: number,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  s = 8,
  color: string = INK.amber,
) {
  ctx.save()
  ink(ctx, color)
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(px + ux * s, py + uy * s)
  ctx.lineTo(px + ux * s + vx * s, py + uy * s + vy * s)
  ctx.lineTo(px + vx * s, py + vy * s)
  ctx.stroke()
  ctx.restore()
}

function gcd(a: number, b: number): number {
  let x = Math.max(1, Math.round(Math.abs(a)))
  let y = Math.max(1, Math.round(Math.abs(b)))
  while (y !== 0) {
    const r = x % y
    x = y
    y = r
  }
  return x
}

function fmt(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '0'
  return Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : n.toFixed(digits)
}

function drawGear(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  teeth: number,
  angle: number,
  fill: string,
  stroke: string,
) {
  const outer = Math.max(6, r + 5)
  const inner = Math.max(4, r - 4)
  const pts: Array<[number, number]> = []
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i++) {
    const a0 = angle + i * step
    pts.push([cx + Math.cos(a0) * inner, cy + Math.sin(a0) * inner])
    pts.push([cx + Math.cos(a0 + step * 0.22) * outer, cy + Math.sin(a0 + step * 0.22) * outer])
    pts.push([cx + Math.cos(a0 + step * 0.55) * outer, cy + Math.sin(a0 + step * 0.55) * outer])
    pts.push([cx + Math.cos(a0 + step * 0.77) * inner, cy + Math.sin(a0 + step * 0.77) * inner])
  }
  fillPoly(ctx, pts, fill, stroke, 1.3)
  circle(ctx, cx, cy, Math.max(3, r * 0.24), stroke, '#ffffff', 1.4)
}

// ============================================================
// MATH (6 figures)
// ============================================================

const primeSieveGcd = registerSliderFigure(
  {
    id: 'prime-sieve-gcd',
    subject: 'math',
    label: L(
      'Sàng Eratosthenes & ƯCLN–BCNN',
      'Sieve of Eratosthenes & GCD–LCM',
      '埃拉托斯特尼筛法与最大公约数',
      'エラトステネスの篩と最大公約数',
      '에라토스테네스의 체와 최대공약수',
    ),
    w: 460,
    h: 270,
    fields: ['variant'],
    grades: ['g6'],
    variants: [
      V('sieve', 'Sàng 1..50', 'Sieve 1..50', '筛法 1..50', '篩 1..50', '체 1..50'),
      V('gcd-lcm', 'ƯCLN & BCNN', 'GCD & LCM', '公约与公倍', 'GCD・LCM', 'GCD·LCM'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    const k = t0(p.tune)
    if (p.variant === 'gcd-lcm') {
      k12Title(ctx, w, L('ƯCLN & BCNN (thuật toán Euclid)', 'GCD & LCM (Euclidean)', '最大公约数与最小公倍数', '最大公約数と最小公倍数', '최대공약수와 최소공배수'))
      const a = 12 + Math.round(k * 24)
      const b = 18
      const g = gcd(a, b)
      const l = (a * b) / g
      const maxVal = Math.max(a, b)
      const barLeft = 64
      const maxW = Math.max(80, w - 120)
      const scale = maxW / maxVal

      roundCard(ctx, 24, 34, w - 48, 122, '#cbd5e1', '#f8fafc', 10)
      // Rod a
      textAt(ctx, `a = ${a}`, 42, 66, 12, INK.sky)
      roundCard(ctx, barLeft, 52, a * scale, 26, INK.sky, '#dbeafe', 5)
      for (let x = g; x < a; x += g) {
        k12Line(ctx, barLeft + x * scale, 52, barLeft + x * scale, 78, '#60a5fa', 1.1, true)
      }
      // Rod b
      textAt(ctx, `b = ${b}`, 42, 108, 12, INK.amber)
      roundCard(ctx, barLeft, 94, b * scale, 26, INK.amber, '#fef3c7', 5)
      for (let x = g; x < b; x += g) {
        k12Line(ctx, barLeft + x * scale, 94, barLeft + x * scale, 120, '#f59e0b', 1.1, true)
      }
      // GCD unit rod
      textAt(ctx, 'ƯCLN', 42, 140, 11, INK.green)
      roundCard(ctx, barLeft, 130, Math.max(10, g * scale), 18, INK.green, '#d1fae5', 4)
      textAt(ctx, `${g}`, barLeft + Math.max(10, g * scale) / 2, 139, 10.5, INK.green)

      k12Badge(ctx, w * 0.28, h - 78, `ƯCLN(${a}, ${b}) = ${g}`, INK.green, '#ecfdf5')
      k12Badge(ctx, w * 0.72, h - 78, `BCNN(${a}, ${b}) = ${l}`, INK.violet, '#f5f3ff')
      textAt(ctx, `${a} × ${b} = ${a * b} = ${g} × ${l}`, w / 2, h - 46, 12, INK.text)
      return
    }

    const primes = [2, 3, 5, 7]
    const stage = Math.min(4, Math.floor(k * 5))
    const activePrimes = primes.slice(0, stage)
    const curP = stage > 0 ? primes[stage - 1] : 0
    const title = curP
      ? `Sàng Eratosthenes 1..50 — lọc bội p = ${curP}`
      : 'Sàng Eratosthenes 1..50 — kéo thanh để lọc'
    textAt(ctx, title, w / 2, 16, 12.5, INK.text)

    const cols = 10
    const rows = 5
    const gx = 28
    const gy = 34
    const cw = (w - 56) / cols
    const ch = Math.min(34, (h - 94) / rows)

    let primeCount = 0
    for (let n = 1; n <= 50; n++) {
      const idx = n - 1
      const c = idx % cols
      const r = Math.floor(idx / cols)
      const x = gx + c * cw + 2
      const y = gy + r * ch + 2
      const eliminatedBy = activePrimes.find((pr) => n > pr && n % pr === 0)
      const isMarkedPrime = n >= 2 && !eliminatedBy && activePrimes.includes(n)
      if (n >= 2 && !eliminatedBy) primeCount++

      let bg = '#f8fafc'
      let fg: string = INK.text
      let bd = '#cbd5e1'
      if (n === 1) {
        bg = '#e2e8f0'
        fg = INK.muted
      } else if (eliminatedBy === curP && curP > 0) {
        bg = '#fee2e2'
        fg = INK.red
        bd = INK.red
      } else if (eliminatedBy) {
        bg = '#f1f5f9'
        fg = '#94a3b8'
      } else if (isMarkedPrime) {
        bg = '#dbeafe'
        fg = INK.sky
        bd = INK.sky
      } else if (stage === 4) {
        bg = '#d1fae5'
        fg = INK.green
        bd = INK.green
      }
      roundCard(ctx, x, y, cw - 4, ch - 4, bd, bg, 5)
      textAt(ctx, String(n), x + (cw - 4) / 2, y + (ch - 4) / 2, 11.5, fg)
    }

    textAt(
      ctx,
      stage === 4 ? `Hoàn tất: còn ${primeCount} số nguyên tố ≤ 50` : `Bước ${stage}/4 · Ứng viên còn lại: ${primeCount}`,
      w / 2,
      h - 38,
      11.5,
      stage === 4 ? INK.green : INK.muted,
    )
  },
)

const pointRotationSymmetry = registerSliderFigure(
  {
    id: 'point-rotation-symmetry',
    subject: 'math',
    label: L(
      'Đối xứng tâm & phép quay đa giác đều',
      'Point Symmetry & Regular Polygon Rotation',
      '中心对称与正多边形旋转',
      '点対称と正多角形の回転',
      '점대칭과 정다각형 회전',
    ),
    w: 420,
    h: 260,
    fields: ['variant'],
    grades: ['g6', 'g9'],
    variants: [
      V('center-sym', 'Đối xứng tâm O', 'Point Symmetry O', '中心对称 O', '点対称 O', '점대칭 O', ['g6']),
      V('regular-rot', 'Phép quay đều', 'Regular Rotation', '正多边形旋转', '正多角形回転', '정다각형 회전', ['g9']),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    const k = t0(p.tune)
    const cx = w / 2
    const cy = h / 2 - 4

    if (p.variant === 'regular-rot') {
      k12Title(ctx, w, L('Phép quay đa giác đều quanh tâm O', 'Regular Polygon Rotation about O', '正多边形绕中心 O 旋转', '正多角形の中心 O 回転', '중심 O 기준 정다각형 회전'))
      const sides = k < 0.33 ? 3 : k < 0.66 ? 4 : 6
      const local = (k % 0.3333) / 0.3333
      const rot = local * ((Math.PI * 2) / sides)
      const r = Math.min(w, h) * 0.31
      circle(ctx, cx, cy, r, '#cbd5e1', '#f8fafc', 1.4)

      const ghost: Array<[number, number]> = []
      const live: Array<[number, number]> = []
      for (let i = 0; i < sides; i++) {
        const a0 = -Math.PI / 2 + (i * Math.PI * 2) / sides
        ghost.push([cx + Math.cos(a0) * r, cy + Math.sin(a0) * r])
        live.push([cx + Math.cos(a0 + rot) * r, cy + Math.sin(a0 + rot) * r])
      }
      fillPoly(ctx, ghost, 'rgba(148,163,184,0.12)', '#94a3b8', 1.2)
      fillPoly(ctx, live, 'rgba(14,165,233,0.18)', INK.sky, 2)
      k12Line(ctx, cx, cy, live[0][0], live[0][1], INK.red, 1.5)
      k12Line(ctx, cx, cy, ghost[0][0], ghost[0][1], '#94a3b8', 1.2, true)
      circle(ctx, cx, cy, 4, INK.text, '#ffffff', 1.5)
      textAt(ctx, 'O', cx - 11, cy + 12, 11.5, INK.text)
      textAt(ctx, 'A', ghost[0][0], ghost[0][1] - 11, 11, INK.muted)
      textAt(ctx, "A'", live[0][0] + 10, live[0][1] - 8, 11, INK.red)
      const deg = Math.round((rot * 180) / Math.PI)
      const stepDeg = Math.round(360 / sides)
      const name = sides === 3 ? 'Tam giác đều' : sides === 4 ? 'Hình vuông' : 'Lục giác đều'
      textAt(ctx, `${name} · Góc quay = ${deg}° · Đối xứng quay ${stepDeg}°`, w / 2, h - 38, 11.5, INK.text)
      return
    }

    k12Title(ctx, w, L('Đối xứng qua tâm O', 'Point Reflection through O', '关于点 O 中心对称', '点 O に関する点対称', '점 O 대칭'))
    k12Line(ctx, 28, cy, w - 28, cy, '#e2e8f0', 1)
    k12Line(ctx, cx, 30, cx, h - 52, '#e2e8f0', 1)

    const ang = k * Math.PI * 1.6
    const pts: Array<[number, number]> = [
      [-105, -46],
      [-48, -62],
      [-64, -8],
    ]
    const rotPt = (x: number, y: number): [number, number] => [
      x * Math.cos(ang * 0.15) - y * Math.sin(ang * 0.15),
      x * Math.sin(ang * 0.15) + y * Math.cos(ang * 0.15),
    ]
    const tri: Array<[number, number]> = pts.map(([x, y]) => {
      const [rx, ry] = rotPt(x, y)
      return [cx + rx, cy + ry]
    })
    const sym: Array<[number, number]> = tri.map(([px, py]) => [2 * cx - px, 2 * cy - py])

    fillPoly(ctx, tri, 'rgba(56,189,248,0.22)', INK.sky, 1.8)
    fillPoly(ctx, sym, 'rgba(244,63,94,0.18)', INK.red, 1.8)

    const names = ['A', 'B', 'C']
    for (let i = 0; i < 3; i++) {
      k12Line(ctx, tri[i][0], tri[i][1], sym[i][0], sym[i][1], '#94a3b8', 1.1, true)
      circle(ctx, tri[i][0], tri[i][1], 3.5, INK.sky, INK.sky, 1)
      circle(ctx, sym[i][0], sym[i][1], 3.5, INK.red, INK.red, 1)
      textAt(ctx, names[i], tri[i][0] - 9, tri[i][1] - 9, 11, INK.sky)
      textAt(ctx, `${names[i]}'`, sym[i][0] + 10, sym[i][1] + 9, 11, INK.red)
    }
    circle(ctx, cx, cy, 4.5, INK.amber, '#fef3c7', 2)
    textAt(ctx, 'O', cx, cy - 13, 12, INK.amber)
    textAt(ctx, "OA = OA' · OB = OB' · OC = OC' (O là trung điểm)", w / 2, h - 38, 11.5, INK.muted)
  },
)

const triangleConcurrencyLab = registerSliderFigure(
  {
    id: 'triangle-concurrency-lab',
    subject: 'math',
    label: L(
      '4 đường đồng quy trong tam giác',
      'Four Triangle Concurrency Centers',
      '三角形四心共点实验室',
      '三角形の四心ラボ',
      '삼각형의 사심 실험실',
    ),
    w: 440,
    h: 280,
    fields: ['variant'],
    grades: ['g7'],
    variants: [
      V('centroid', 'Trọng tâm G', 'Centroid G', '重心 G', '重心 G', '무게중심 G'),
      V('orthocenter', 'Trực tâm H', 'Orthocenter H', '垂心 H', '垂心 H', '수심 H'),
      V('incenter', 'Nội tiếp I', 'Incenter I', '内心 I', '内心 I', '내심 I'),
      V('circumcenter', 'Ngoại tiếp O', 'Circumcenter O', '外心 O', '外心 O', '외심 O'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    const k = t0(p.tune)
    const bx = 86
    const by = h - 72
    const cx = w - 86
    const cy = h - 72
    const ax = 105 + k * (w - 210)
    const ay = 64

    const mid = (x1: number, y1: number, x2: number, y2: number): [number, number] => [(x1 + x2) / 2, (y1 + y2) / 2]
    const foot = (px: number, py: number, x1: number, y1: number, x2: number, y2: number): [number, number] => {
      const dx = x2 - x1
      const dy = y2 - y1
      const d2 = dx * dx + dy * dy || 1
      const t = ((px - x1) * dx + (py - y1) * dy) / d2
      return [x1 + t * dx, y1 + t * dy]
    }

    const v = p.variant || 'centroid'
    const titles: Record<string, string> = {
      centroid: 'Trọng tâm G (giao 3 đường trung tuyến)',
      orthocenter: 'Trực tâm H (giao 3 đường cao)',
      incenter: 'Tâm đường tròn nội tiếp I (giao 3 phân giác)',
      circumcenter: 'Tâm đường tròn ngoại tiếp O (giao 3 trung trực)',
    }
    textAt(ctx, titles[v] ?? titles.centroid, w / 2, 16, 12.2, INK.text)

    fillPoly(
      ctx,
      [
        [ax, ay],
        [bx, by],
        [cx, cy],
      ],
      'rgba(224,242,254,0.35)',
      INK.text,
      2,
    )

    if (v === 'centroid') {
      const ma = mid(bx, by, cx, cy)
      const mb = mid(ax, ay, cx, cy)
      const mc = mid(ax, ay, bx, by)
      const gx = (ax + bx + cx) / 3
      const gy = (ay + by + cy) / 3
      k12Line(ctx, ax, ay, ma[0], ma[1], INK.green, 1.5, true)
      k12Line(ctx, bx, by, mb[0], mb[1], INK.green, 1.5, true)
      k12Line(ctx, cx, cy, mc[0], mc[1], INK.green, 1.5, true)
      circle(ctx, gx, gy, 5, INK.red, '#ffe4e6', 2)
      textAt(ctx, 'G', gx + 12, gy - 8, 12.5, INK.red)
      textAt(ctx, 'AG = 2/3 AM (G chia trung tuyến tỉ lệ 2:1)', w / 2, h - 38, 11.5, INK.muted)
    } else if (v === 'orthocenter') {
      const ha = foot(ax, ay, bx, by, cx, cy)
      const hb = foot(bx, by, ax, ay, cx, cy)
      const hc = foot(cx, cy, ax, ay, bx, by)
      // Orthocenter formula via lines (ax,ay)-(ha) and (bx,by)-(hb)
      const d = (ax - ha[0]) * (by - hb[1]) - (ay - ha[1]) * (bx - hb[0])
      const hx =
        Math.abs(d) > 1e-4
          ? ((ax * ha[1] - ay * ha[0]) * (bx - hb[0]) - (ax - ha[0]) * (bx * hb[1] - by * hb[0])) / d
          : ax
      const hy =
        Math.abs(d) > 1e-4
          ? ((ax * ha[1] - ay * ha[0]) * (by - hb[1]) - (ay - ha[1]) * (bx * hb[1] - by * hb[0])) / d
          : ay
      k12Line(ctx, ax, ay, ha[0], ha[1], INK.sky, 1.5, true)
      k12Line(ctx, bx, by, hb[0], hb[1], INK.sky, 1.5, true)
      k12Line(ctx, cx, cy, hc[0], hc[1], INK.sky, 1.5, true)
      rightAngle(ctx, ha[0], ha[1], 1, 0, 0, -1, 7, INK.sky)
      circle(ctx, hx, hy, 5, INK.red, '#ffe4e6', 2)
      textAt(ctx, 'H', hx + 12, hy - 6, 12.5, INK.red)
      textAt(ctx, 'Ba đường cao đồng quy tại trực tâm H', w / 2, h - 38, 11.5, INK.muted)
    } else if (v === 'incenter') {
      const la = Math.hypot(cx - bx, cy - by)
      const lb = Math.hypot(cx - ax, cy - ay)
      const lc = Math.hypot(bx - ax, by - ay)
      const per = la + lb + lc
      const ix = (la * ax + lb * bx + lc * cx) / per
      const iy = (la * ay + lb * by + lc * cy) / per
      const area = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2
      const ir = (2 * area) / per
      circle(ctx, ix, iy, ir, INK.green, 'rgba(16,185,129,0.12)', 1.8)
      k12Line(ctx, ax, ay, ix, iy, INK.green, 1.3, true)
      k12Line(ctx, bx, by, ix, iy, INK.green, 1.3, true)
      k12Line(ctx, cx, cy, ix, iy, INK.green, 1.3, true)
      circle(ctx, ix, iy, 4.5, INK.green, '#d1fae5', 2)
      textAt(ctx, 'I', ix + 11, iy - 6, 12.5, INK.green)
      textAt(ctx, `I cách đều 3 cạnh · Bán kính nội tiếp r ≈ ${fmt(ir, 0)} px`, w / 2, h - 38, 11.5, INK.muted)
    } else {
      const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
      const a2 = ax * ax + ay * ay
      const b2 = bx * bx + by * by
      const c2 = cx * cx + cy * cy
      const ox = Math.abs(d) > 1e-4 ? (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d : w / 2
      const oy = Math.abs(d) > 1e-4 ? (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d : h / 2
      const R = Math.hypot(ax - ox, ay - oy)
      circle(ctx, ox, oy, R, INK.violet, 'rgba(139,92,246,0.06)', 1.6)
      const ma = mid(bx, by, cx, cy)
      const mb = mid(ax, ay, cx, cy)
      k12Line(ctx, ma[0], ma[1], ox, oy, INK.violet, 1.3, true)
      k12Line(ctx, mb[0], mb[1], ox, oy, INK.violet, 1.3, true)
      circle(ctx, ox, oy, 4.5, INK.violet, '#ede9fe', 2)
      textAt(ctx, 'O', ox + 11, oy - 6, 12.5, INK.violet)
      textAt(ctx, `OA = OB = OC = R ≈ ${fmt(R, 0)} px`, w / 2, h - 38, 11.5, INK.muted)
    }

    circle(ctx, ax, ay, 4, INK.sky, '#ffffff', 1.8)
    textAt(ctx, 'A', ax, ay - 13, 12, INK.text)
    textAt(ctx, 'B', bx - 12, by + 4, 12, INK.text)
    textAt(ctx, 'C', cx + 12, cy + 4, 12, INK.text)
  },
)

const linearSystem2d = registerSliderFigure(
  {
    id: 'linear-system-2d',
    subject: 'math',
    label: L(
      'Hệ hai phương trình bậc nhất (tọa độ)',
      '2D Linear System (Graphical)',
      '二元一次方程组图像',
      '連立一次方程式のグラフ',
      '연립일차방정식 그래프',
    ),
    w: 440,
    h: 270,
    fields: ['variant'],
    grades: ['g8', 'g9'],
    variants: [
      V('intersect', 'Cắt nhau (1 nghiệm)', 'Intersecting (1 sol)', '相交（唯一解）', '交わる（解1つ）', '교차(해 1개)'),
      V('parallel', 'Song song (vô nghiệm)', 'Parallel (no sol)', '平行（无解）', '平行（解なし）', '평행(해 없음)'),
      V('coincident', 'Trùng nhau (vô số)', 'Coincident (infinite)', '重合（无数解）', '一致（無数の解）', '일치(해 무수)'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    const k = t0(p.tune)
    const ox = w / 2
    const oy = h / 2 + 2
    const unit = 24
    const v = p.variant || 'intersect'

    const a1 = v === 'intersect' ? 0.5 + k * 0.9 : 0.75
    const b1 = v === 'coincident' ? 0.5 : 1.1
    const a2 = v === 'intersect' ? -0.8 : 0.75
    const b2 = v === 'parallel' ? -1.4 + k * 0.9 : v === 'coincident' ? 0.5 : -0.6

    // Grid
    ctx.save()
    for (let i = -7; i <= 7; i++) {
      k12Line(ctx, ox + i * unit, 34, ox + i * unit, h - 50, '#eef2f6', 1)
    }
    for (let j = -4; j <= 4; j++) {
      k12Line(ctx, 36, oy - j * unit, w - 36, oy - j * unit, '#eef2f6', 1)
    }
    arrow(ctx, 32, oy, w - 26, oy, INK.text, 1.4, 6)
    arrow(ctx, ox, h - 48, ox, 30, INK.text, 1.4, 6)
    textAt(ctx, 'x', w - 20, oy + 10, 11, INK.text)
    textAt(ctx, 'y', ox + 10, 32, 11, INK.text)
    ctx.restore()

    const plotLine = (a: number, b: number, color: string, dashed = false) => {
      const xL = -6.5
      const xR = 6.5
      k12Line(ctx, ox + xL * unit, oy - (a * xL + b) * unit, ox + xR * unit, oy - (a * xR + b) * unit, color, dashed ? 2 : 2.3, dashed)
    }
    plotLine(a1, b1, INK.sky, false)
    plotLine(a2, b2, INK.red, v === 'coincident')

    if (v === 'intersect') {
      k12Title(ctx, w, L('Hai đường thẳng cắt nhau — 1 nghiệm duy nhất', 'Intersecting Lines — Unique Solution', '两直线相交——唯一解', '交わる2直線（解1つ）', '교차하는 두 직선 — 유일해'))
      const ix = (b2 - b1) / (a1 - a2)
      const iy = a1 * ix + b1
      const px = ox + ix * unit
      const py = oy - iy * unit
      k12Line(ctx, px, py, px, oy, '#94a3b8', 1, true)
      k12Line(ctx, px, py, ox, py, '#94a3b8', 1, true)
      circle(ctx, px, py, 5, INK.green, '#d1fae5', 2)
      k12Badge(ctx, clamp(px, 68, w - 68), clamp(py - 18, 42, h - 72), `(${fmt(ix)}; ${fmt(iy)})`, INK.green, '#ecfdf5')
      textAt(ctx, `a₁ = ${fmt(a1)} ≠ a₂ = ${fmt(a2)}  ⇒  hệ có 1 nghiệm`, w / 2, h - 38, 11.5, INK.muted)
    } else if (v === 'parallel') {
      k12Title(ctx, w, L('Hai đường thẳng song song — vô nghiệm', 'Parallel Lines — No Solution', '两直线平行——无解', '平行な2直線（解なし）', '평행한 두 직선 — 해 없음'))
      const gap = Math.abs(b1 - b2)
      k12Line(ctx, ox + 1.5 * unit, oy - (a1 * 1.5 + b1) * unit, ox + 1.5 * unit, oy - (a2 * 1.5 + b2) * unit, INK.amber, 1.8, true)
      k12Badge(ctx, ox + 78, oy - 16, `Δb = ${fmt(gap)}`, INK.amber, '#fffbeb')
      textAt(ctx, `a₁ = a₂ = ${fmt(a1)},  b₁ ≠ b₂  ⇒  vô nghiệm`, w / 2, h - 38, 11.5, INK.muted)
    } else {
      k12Title(ctx, w, L('Hai đường thẳng trùng nhau — vô số nghiệm', 'Coincident Lines — Infinite Solutions', '两直线重合——无数解', '一致する2直線（無数の解）', '일치하는 두 직선 — 해 무수'))
      k12Badge(ctx, w / 2, oy - 40, 'd₁ ≡ d₂', INK.violet, '#f5f3ff')
      textAt(ctx, `a₁ = a₂ = ${fmt(a1)},  b₁ = b₂ = ${fmt(b1)}  ⇒  vô số nghiệm`, w / 2, h - 38, 11.5, INK.muted)
    }
  },
)

const parabolaLineMetric = registerSliderFigure(
  {
    id: 'parabola-line-metric',
    subject: 'math',
    label: L(
      'Parabol–đường thẳng & hệ thức lượng',
      'Parabola–Line & Right Triangle Metrics',
      '抛物线与直线及直角三角形度量',
      '放物線と直線・直角三角形の計量',
      '포물선과 직선 및 직각삼각형 관계식',
    ),
    w: 440,
    h: 270,
    fields: ['variant'],
    grades: ['g9'],
    variants: [
      V('parabola-line', 'y = x² và y = mx+n', 'y = x² & y = mx+n', 'y = x² 与 y = mx+n', 'y=x²とy=mx+n', 'y=x²와 y=mx+n'),
      V('right-metric', 'Hệ thức lượng h²', 'Altitude h² = b′c′', '射影定理 h²=b′c′', '射影定理 h²=b′c′', '직각삼각형 h²=b′c′'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    const k = t0(p.tune)

    if (p.variant === 'right-metric') {
      k12Title(ctx, w, L('Hệ thức lượng trong tam giác vuông', 'Metric Relations in Right Triangle', '直角三角形射影定理', '直角三角形の計量関係', '직각삼각형의 닮음과 관계식'))
      const bx = 66
      const by = h - 76
      const cx = w - 66
      const cy = h - 76
      const a = cx - bx
      const proj = clamp(0.18 + k * 0.64, 0.18, 0.82)
      const hx = bx + proj * a
      const hy = by
      const bPrime = cx - hx
      const cPrime = hx - bx
      const hLen = Math.sqrt(bPrime * cPrime)
      const ax = hx
      const ay = by - hLen

      fillPoly(
        ctx,
        [
          [ax, ay],
          [bx, by],
          [cx, cy],
        ],
        'rgba(99,102,241,0.10)',
        INK.text,
        2,
      )
      k12Line(ctx, ax, ay, hx, hy, INK.red, 2.2)
      rightAngle(ctx, hx, hy, 1, 0, 0, -1, 8, INK.red)
      // Right angle at A
      const ux = (bx - ax) / Math.hypot(bx - ax, by - ay)
      const uy = (by - ay) / Math.hypot(bx - ax, by - ay)
      const vx = (cx - ax) / Math.hypot(cx - ax, cy - ay)
      const vy = (cy - ay) / Math.hypot(cx - ax, cy - ay)
      rightAngle(ctx, ax, ay, ux, uy, vx, vy, 9, INK.violet)

      textAt(ctx, 'A', ax, ay - 13, 12, INK.text)
      textAt(ctx, 'B', bx - 12, by + 4, 12, INK.text)
      textAt(ctx, 'C', cx + 12, cy + 4, 12, INK.text)
      textAt(ctx, 'H', hx, hy + 14, 11.5, INK.red)
      textAt(ctx, `h = ${fmt(hLen / 20)}`, hx + 26, (ay + hy) / 2, 11, INK.red)
      textAt(ctx, `c' = ${fmt(cPrime / 20)}`, (bx + hx) / 2, by + 15, 11, INK.sky)
      textAt(ctx, `b' = ${fmt(bPrime / 20)}`, (hx + cx) / 2, by + 15, 11, INK.green)
      k12Badge(ctx, w / 2, 46, 'h² = b′·c′   ·   b² = a·b′   ·   c² = a·c′', INK.violet, '#eef2ff')
      textAt(ctx, `Kiểm tra: h² = ${fmt((hLen / 20) ** 2, 2)}  ≈  b′·c′ = ${fmt((bPrime / 20) * (cPrime / 20), 2)}`, w / 2, h - 38, 11.5, INK.muted)
      return
    }

    k12Title(ctx, w, L('Tương giao Parabol y = x² và đường thẳng y = mx + n', 'Parabola y = x² & Line y = mx + n', '抛物线与直线交点', '放物線と直線の交点', '포물선과 직선의 교점'))
    const ox = w / 2
    const oy = h - 78
    const sx = 38
    const sy = 24
    arrow(ctx, 36, oy, w - 30, oy, INK.text, 1.3, 6)
    arrow(ctx, ox, oy + 14, ox, 32, INK.text, 1.3, 6)
    textAt(ctx, 'x', w - 22, oy + 10, 11, INK.text)
    textAt(ctx, 'y', ox + 10, 34, 11, INK.text)

    // Parabola y = x^2
    ctx.save()
    ink(ctx, INK.sky)
    ctx.lineWidth = 2.2
    ctx.beginPath()
    for (let x = -3.2; x <= 3.21; x += 0.08) {
      const px = ox + x * sx
      const py = oy - x * x * sy
      if (x === -3.2) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
    ctx.restore()

    const m = 0.6
    const n = -0.8 + k * 4.2
    // Line y = mx + n
    k12Line(ctx, ox - 3.6 * sx, oy - (m * -3.6 + n) * sy, ox + 3.6 * sx, oy - (m * 3.6 + n) * sy, INK.red, 2)

    const delta = m * m + 4 * n
    if (delta >= 0) {
      const sq = Math.sqrt(delta)
      const x1 = (m - sq) / 2
      const x2 = (m + sq) / 2
      const p1x = ox + x1 * sx
      const p1y = oy - x1 * x1 * sy
      const p2x = ox + x2 * sx
      const p2y = oy - x2 * x2 * sy
      circle(ctx, p1x, p1y, 4.5, INK.green, '#d1fae5', 1.8)
      circle(ctx, p2x, p2y, 4.5, INK.green, '#d1fae5', 1.8)
      k12Badge(ctx, w - 88, 52, `Δ = ${fmt(delta, 2)} ≥ 0`, INK.green, '#ecfdf5')
      textAt(ctx, `2 nghiệm: x₁ = ${fmt(x1, 2)},  x₂ = ${fmt(x2, 2)}`, w / 2, h - 38, 11.5, INK.muted)
    } else {
      k12Badge(ctx, w - 88, 52, `Δ = ${fmt(delta, 2)} < 0`, INK.red, '#fff1f2')
      textAt(ctx, 'Δ < 0: đường thẳng không cắt parabol (vô nghiệm)', w / 2, h - 38, 11.5, INK.muted)
    }
  },
)

const inscribedQuadTangent = registerSliderFigure(
  {
    id: 'inscribed-quad-tangent',
    subject: 'math',
    label: L(
      'Tứ giác nội tiếp & góc tiếp tuyến–dây cung',
      'Cyclic Quadrilateral & Tangent–Chord Angle',
      '圆内接四边形与弦切角',
      '円に内接する四角形と接弦定理',
      '내접사각형과 접현각',
    ),
    w: 420,
    h: 270,
    fields: ['variant'],
    grades: ['g9'],
    variants: [
      V('inscribed-quad', 'Tứ giác nội tiếp', 'Cyclic Quad', '圆内接四边形', '内接四角形', '내접사각형'),
      V('tangent-chord', 'Góc tiếp tuyến–dây', 'Tangent–Chord', '弦切角定理', '接弦定理', '접현각'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    const k = t0(p.tune)
    const cx = w / 2
    const cy = h / 2 - 4
    const r = Math.min(w, h) * 0.31
    circle(ctx, cx, cy, r, INK.sky, 'rgba(224,242,254,0.2)', 1.8)
    circle(ctx, cx, cy, 3, INK.text, INK.text, 1)

    const pt = (a: number): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
    const angleBetween = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): number => {
      const ux = qx - px
      const uy = qy - py
      const vx = rx - px
      const vy = ry - py
      const den = Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1
      return (Math.acos(clamp((ux * vx + uy * vy) / den, -1, 1)) * 180) / Math.PI
    }

    if (p.variant === 'tangent-chord') {
      k12Title(ctx, w, L('Góc tạo bởi tiếp tuyến và dây cung', 'Tangent–Chord Angle Theorem', '弦切角定理', '接弦定理', '접현각 정리'))
      const A = pt(Math.PI / 2)
      const B = pt(-0.35 + k * 0.65)
      const Cpt = pt(-2.25)
      // Tangent at A (horizontal)
      k12Line(ctx, A[0] - 115, A[1], A[0] + 115, A[1], INK.red, 2)
      fillPoly(ctx, [A, B, Cpt], 'rgba(16,185,129,0.12)', INK.green, 1.8)
      const angTan = angleBetween(A[0], A[1], A[0] + 60, A[1], B[0], B[1])
      const angC = angleBetween(Cpt[0], Cpt[1], A[0], A[1], B[0], B[1])
      textAt(ctx, 'A', A[0] - 4, A[1] + 14, 12, INK.text)
      textAt(ctx, 'B', B[0] + 12, B[1], 12, INK.text)
      textAt(ctx, 'C', Cpt[0] - 12, Cpt[1] - 4, 12, INK.text)
      textAt(ctx, 'x', A[0] + 112, A[1] + 12, 11.5, INK.red)
      k12Badge(ctx, w * 0.28, 46, `∠BAx = ${fmt(angTan, 0)}°`, INK.red, '#fff1f2')
      k12Badge(ctx, w * 0.72, 46, `∠ACB = ${fmt(angC, 0)}°`, INK.green, '#ecfdf5')
      textAt(ctx, '∠BAx = ∠ACB = ½ sđ cung AB', w / 2, h - 38, 11.5, INK.muted)
      return
    }

    k12Title(ctx, w, L('Tứ giác nội tiếp đường tròn (O)', 'Cyclic Quadrilateral in Circle (O)', '圆内接四边形 (O)', '円に内接する四角形 (O)', '원에 내접하는 사각형 (O)'))
    const A = pt(-2.45 + k * 0.5)
    const B = pt(-0.85)
    const Cpt = pt(0.55)
    const D = pt(2.15 - k * 0.35)
    fillPoly(ctx, [A, B, Cpt, D], 'rgba(14,165,233,0.14)', INK.sky, 1.9)
    const angA = angleBetween(A[0], A[1], B[0], B[1], D[0], D[1])
    const angC = angleBetween(Cpt[0], Cpt[1], B[0], B[1], D[0], D[1])
    textAt(ctx, 'A', A[0] - 11, A[1] - 8, 12, INK.red)
    textAt(ctx, 'B', B[0] + 11, B[1] - 8, 12, INK.text)
    textAt(ctx, 'C', Cpt[0] + 12, Cpt[1] + 8, 12, INK.green)
    textAt(ctx, 'D', D[0] - 12, D[1] + 10, 12, INK.text)
    k12Badge(ctx, w * 0.25, 46, `∠A = ${fmt(angA, 0)}°`, INK.red, '#fff1f2')
    k12Badge(ctx, w * 0.5, 46, `∠A+∠C = ${fmt(angA + angC, 0)}°`, INK.violet, '#f5f3ff')
    k12Badge(ctx, w * 0.75, 46, `∠C = ${fmt(angC, 0)}°`, INK.green, '#ecfdf5')
    textAt(ctx, 'Tổng hai góc đối của tứ giác nội tiếp luôn bằng 180°', w / 2, h - 38, 11.5, INK.muted)
  },
)

// ============================================================
// PHYSICS & TECHNOLOGY (6 figures)
// ============================================================

const pascalHydraulicPressure = registerSliderFigure(
  {
    id: 'pascal-hydraulic-pressure',
    subject: 'physics',
    label: L(
      'Máy nén thủy lực Pascal & áp suất chất lỏng',
      'Hydraulic Press & Liquid Depth Pressure',
      '帕斯卡液压机与液体压强',
      'パスカルの原理と水圧',
      '파스칼 유압기와 수압',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g8'],
    variants: [
      V('hydraulic', 'Máy ép thủy lực', 'Hydraulic Press', '液压机', '油圧プレス', '유압 프레스'),
      V('depth-pressure', 'Áp suất p = d·h', 'Depth Pressure', '深度压强 p=d·h', '水圧 p=d·h', '수압 p=d·h'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    const k = t0(p.tune)

    if (p.variant === 'depth-pressure') {
      k12Title(ctx, w, L('Áp suất chất lỏng theo độ sâu h: p = d · h', 'Hydrostatic Pressure: p = d · h', '液体压强 p = d · h', '液体の圧力 p = d · h', '액체 압력 p = d · h'))
      const tx = 74
      const ty = 46
      const tw = 170
      const th = h - 102
      roundCard(ctx, tx, ty + 16, tw, th - 16, INK.sky, '#dbeafe', 4)
      k12Line(ctx, tx, ty, tx, ty + th, INK.text, 2.2)
      k12Line(ctx, tx + tw, ty, tx + tw, ty + th, INK.text, 2.2)
      k12Line(ctx, tx, ty + th, tx + tw, ty + th, INK.text, 2.2)

      const depthM = 0.5 + k * 9.5
      const sensorY = ty + 24 + k * (th - 42)
      k12Line(ctx, tx + 42, ty + 16, tx + 42, sensorY, INK.red, 1.5, true)
      textAt(ctx, `h = ${fmt(depthM)} m`, tx + 18, (ty + 16 + sensorY) / 2, 10.5, INK.red)
      circle(ctx, tx + tw * 0.55, sensorY, 8, INK.red, '#ffe4e6', 2)
      arrow(ctx, tx + tw * 0.55 - 22, sensorY, tx + tw * 0.55 - 9, sensorY, INK.sky, 1.6, 5)
      arrow(ctx, tx + tw * 0.55 + 22, sensorY, tx + tw * 0.55 + 9, sensorY, INK.sky, 1.6, 5)

      const dWater = 10000
      const pressureKpa = (dWater * depthM) / 1000
      const gx = w - 108
      const gy = ty + th / 2
      circle(ctx, gx, gy, 44, INK.text, '#f8fafc', 2)
      const ang = -Math.PI * 0.8 + k * Math.PI * 1.6
      k12Line(ctx, gx, gy, gx + Math.cos(ang) * 34, gy + Math.sin(ang) * 34, INK.red, 2.4)
      circle(ctx, gx, gy, 4, INK.text, INK.text, 1)
      k12Badge(ctx, gx, gy + 62, `p = ${fmt(pressureKpa, 1)} kPa`, INK.sky, '#e0f2fe')
      textAt(ctx, 'p = d · h  (dₙᵤₒc ≈ 10 000 N/m³)', w / 2, h - 38, 11.5, INK.muted)
      return
    }

    k12Title(ctx, w, L('Nguyên lý Pascal: F₂ = F₁ · (S₂ / S₁)', 'Pascal Hydraulic Press', '帕斯卡液压机', '油圧プレス', '유압 프레스'))
    const ratio = 4
    const f1 = 20 + k * 80
    const f2 = f1 * ratio
    const drop = k * 34
    const rise = drop / ratio
    const base = h - 68
    const lX = 96
    const lW = 46
    const rX = w - 178
    const rW = 104

    // Fluid U-tube
    fillPoly(
      ctx,
      [
        [lX, base - 76 + drop],
        [lX + lW, base - 76 + drop],
        [lX + lW, base - 26],
        [rX, base - 26],
        [rX, base - 76 - rise],
        [rX + rW, base - 76 - rise],
        [rX + rW, base],
        [lX, base],
      ],
      '#bfdbfe',
      INK.sky,
      1.8,
    )
    // Pistons
    roundCard(ctx, lX - 2, base - 86 + drop, lW + 4, 12, INK.text, '#64748b', 2)
    roundCard(ctx, rX - 2, base - 86 - rise, rW + 4, 12, INK.text, '#475569', 2)
    arrow(ctx, lX + lW / 2, base - 122 + drop, lX + lW / 2, base - 88 + drop, INK.red, 2.4, 7)
    arrow(ctx, rX + rW / 2, base - 88 - rise, rX + rW / 2, base - 128 - rise, INK.green, 3, 8)
    textAt(ctx, `F₁ = ${fmt(f1, 0)} N`, lX + lW / 2, base - 134 + drop, 11.5, INK.red)
    textAt(ctx, `F₂ = ${fmt(f2, 0)} N`, rX + rW / 2, base - 140 - rise, 11.5, INK.green)
    textAt(ctx, 'S₁', lX + lW / 2, base - 46, 11.5, INK.text)
    textAt(ctx, 'S₂ = 4·S₁', rX + rW / 2, base - 46, 11.5, INK.text)
    textAt(ctx, `Áp suất truyền nguyên vẹn: p = F₁/S₁ = F₂/S₂`, w / 2, h - 38, 11.5, INK.muted)
  },
)

const frictionDragBench = registerSliderFigure(
  {
    id: 'friction-drag-bench',
    subject: 'physics',
    label: L(
      'Ma sát trượt–lăn & lực cản chất lưu',
      'Sliding/Rolling Friction & Fluid Drag',
      '滑动/滚动摩擦与流体阻力',
      '滑り・転がり摩擦と流体抵抗',
      '미끄럼·구름 마찰과 유체 저항',
    ),
    w: 460,
    h: 240,
    fields: ['variant'],
    grades: ['g6', 'g8'],
    variants: [
      V('sliding-rolling', 'Trượt vs Lăn', 'Sliding vs Rolling', '滑动 vs 滚动', '滑り vs 転がり', '미끄럼 vs 구름'),
      V('fluid-drag', 'Hình dạng khí động', 'Fluid Drag', '流线型阻力', '流体抵抗', '유체 저항'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    const k = t0(p.tune)

    if (p.variant === 'fluid-drag') {
      k12Title(ctx, w, L('Lực cản không khí/nước phụ thuộc hình dạng', 'Streamlined vs Flat Body Drag', '流线型与平板阻力对比', '流線形と平板の抵抗比較', '유선형과 평판 저항 비교'))
      const speed = 1 + k * 4
      const rows: Array<{ y: number; label: string; cd: number; color: string; streamlined: boolean }> = [
        { y: 76, label: 'Hình giọt nước (khí động)', cd: 0.08, color: INK.green, streamlined: true },
        { y: 144, label: 'Tấm phẳng vuông góc', cd: 1.15, color: INK.red, streamlined: false },
      ]
      for (const row of rows) {
        // Streamlines
        for (let dy = -16; dy <= 16; dy += 8) {
          const bend = row.streamlined ? dy * 0.45 : dy * 1.45
          ctx.save()
          ink(ctx, '#93c5fd')
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(42, row.y + dy)
          ctx.quadraticCurveTo(168, row.y + bend, 290, row.y + dy)
          ctx.stroke()
          ctx.restore()
        }
        if (row.streamlined) {
          fillPoly(
            ctx,
            [
              [142, row.y],
              [162, row.y - 13],
              [198, row.y],
              [162, row.y + 13],
            ],
            '#d1fae5',
            INK.green,
            1.8,
          )
        } else {
          roundCard(ctx, 160, row.y - 18, 12, 36, INK.red, '#ffe4e6', 2)
        }
        const drag = Math.round(row.cd * speed * speed * 10)
        arrow(ctx, 295, row.y, 295 + Math.min(82, drag * 0.42), row.y, row.color, 2.5, 6)
        textAt(ctx, `Fᶜ ≈ ${drag} N`, w - 66, row.y - 11, 11, row.color)
        textAt(ctx, row.label, 120, row.y - 26, 10.5, INK.text)
      }
      textAt(ctx, `Tốc độ dòng v = ${fmt(speed)} m/s  ⇒  Thiết kế khí động giảm mạnh lực cản`, w / 2, h - 38, 11, INK.muted)
      return
    }

    k12Title(ctx, w, L('So sánh ma sát trượt, lăn và độ nhám bề mặt', 'Sliding vs Rolling Friction', '滑动与滚动摩擦比较', '滑り摩擦と転がり摩擦', '미끄럼 vs 구름 마찰'))
    const xBase = 92 + k * 78
    const sY1 = 88
    const sY2 = 152
    // Track 1: sliding
    k12Line(ctx, 36, sY1 + 20, w - 36, sY1 + 20, '#64748b', 3)
    roundCard(ctx, xBase, sY1 - 12, 54, 30, INK.red, '#ffe4e6', 4)
    textAt(ctx, 'Trượt', xBase + 27, sY1 + 3, 11, INK.red)
    arrow(ctx, xBase + 56, sY1 + 3, xBase + 118, sY1 + 3, INK.sky, 2.2, 6)
    arrow(ctx, xBase, sY1 + 17, xBase - 48, sY1 + 17, INK.red, 2.2, 6)
    textAt(ctx, 'Fₘₛ trượt lớn', w - 82, sY1 - 2, 11, INK.red)

    // Track 2: rolling
    k12Line(ctx, 36, sY2 + 20, w - 36, sY2 + 20, '#94a3b8', 3)
    roundCard(ctx, xBase, sY2 - 16, 54, 24, INK.green, '#d1fae5', 4)
    circle(ctx, xBase + 14, sY2 + 13, 6.5, INK.text, '#e2e8f0', 1.4)
    circle(ctx, xBase + 40, sY2 + 13, 6.5, INK.text, '#e2e8f0', 1.4)
    textAt(ctx, 'Lăn', xBase + 27, sY2 - 4, 11, INK.green)
    arrow(ctx, xBase + 56, sY2 - 4, xBase + 86, sY2 - 4, INK.sky, 2.2, 6)
    arrow(ctx, xBase, sY2 + 13, xBase - 20, sY2 + 13, INK.green, 2, 5)
    textAt(ctx, 'Fₘₛ lăn rất nhỏ', w - 82, sY2 - 2, 11, INK.green)
    textAt(ctx, 'Dùng con lăn / ổ bi giúp biến ma sát trượt thành ma sát lăn', w / 2, h - 38, 11, INK.muted)
  },
)

const bimetallicConvection = registerSliderFigure(
  {
    id: 'bimetallic-convection',
    subject: 'physics',
    label: L(
      'Băng kép & dòng đối lưu trong chất lỏng',
      'Bimetallic Strip & Convection Current',
      '双金属片与液体对流',
      'バイメタルと対流',
      '바이메탈과 대류',
    ),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['g8'],
    variants: [
      V('bimetallic', 'Băng kép rơ-le', 'Bimetallic Relay', '双金属片继电器', 'バイメタルリレー', '바이메탈 계전기'),
      V('convection', 'Đối lưu nước nóng', 'Water Convection', '热水对流', '水の対流', '물 대류'),
    ],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.red)) return
    const k = t0(p.tune)
    const t = safeTime(rawT)

    if (p.variant === 'convection') {
      k12Title(ctx, w, L('Dòng đối lưu khi đun nóng đáy cốc nước', 'Convection Loop in Heated Water', '加热烧杯中的对流环流', '加熱した水の対流ループ', '가열된 물의 대류 순환'))
      const bx = w / 2 - 74
      const by = 48
      const bw = 148
      const bh = h - 116
      roundCard(ctx, bx, by + 12, bw, bh - 12, INK.sky, '#e0f2fe', 6)
      k12Line(ctx, bx, by, bx, by + bh, INK.text, 2.2)
      k12Line(ctx, bx + bw, by, bx + bw, by + bh, INK.text, 2.2)
      k12Line(ctx, bx, by + bh, bx + bw, by + bh, INK.text, 2.2)

      // Flame
      const flick = Math.sin(t * 7) * 2.5
      fillPoly(
        ctx,
        [
          [w / 2 - 14, by + bh + 16],
          [w / 2, by + bh + 2 + flick],
          [w / 2 + 14, by + bh + 16],
        ],
        '#f97316',
        INK.red,
        1.2,
      )

      const count = 8
      const speed = 0.22 + k * 0.45
      for (let i = 0; i < count; i++) {
        const u = posMod(t * speed + i / count, 1)
        let px = w / 2
        let py = by + bh - 18
        let hot = true
        if (u < 0.25) {
          py = by + bh - 18 - (u / 0.25) * (bh - 46)
          px = w / 2 - 6 + Math.sin(u * 12) * 4
          hot = true
        } else if (u < 0.5) {
          px = w / 2 + ((u - 0.25) / 0.25) * (bw * 0.34)
          py = by + 28
          hot = u < 0.38
        } else if (u < 0.75) {
          px = w / 2 + bw * 0.34
          py = by + 28 + ((u - 0.5) / 0.25) * (bh - 46)
          hot = false
        } else {
          px = w / 2 + bw * 0.34 - ((u - 0.75) / 0.25) * (bw * 0.34)
          py = by + bh - 18
          hot = false
        }
        circle(ctx, px, py, 4.5, hot ? INK.red : INK.sky, hot ? '#fecdd3' : '#bae6fd', 1.4)
      }
      textAt(ctx, 'Nóng ↑', bx - 30, by + bh / 2, 11.5, INK.red)
      textAt(ctx, 'Lạnh ↓', bx + bw + 30, by + bh / 2, 11.5, INK.sky)
      textAt(ctx, 'Nước nóng nhẹ hơn đi lên, nước lạnh nặng hơn đi xuống', w / 2, h - 38, 11, INK.muted)
      return
    }

    k12Title(ctx, w, L('Băng kép đồng–thép (rơ-le nhiệt)', 'Copper–Steel Bimetallic Relay', '铜-钢双金属片温控', 'バイメタル温度リレー', '바이메탈 온도 계전기'))
    const temp = 20 + k * 80
    const bend = k * 48
    const ax = 86
    const ay = 112
    roundCard(ctx, ax - 16, ay - 26, 16, 52, INK.text, '#64748b', 3)
    const tipX = ax + 188
    const tipY = ay + bend

    // Copper (top, expands more -> bends toward steel? Actually bend away from copper!)
    // Let steel be bottom, copper top -> bending down means bend = +k*48; here label clearly.
    const dY = bend
    ctx.save()
    ink(ctx, '#ea580c')
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(ax, ay - 4)
    ctx.quadraticCurveTo(ax + 96, ay - 4 + dY * 0.32, tipX, ay - 4 + dY)
    ctx.stroke()
    ink(ctx, '#475569')
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(ax, ay + 4)
    ctx.quadraticCurveTo(ax + 96, ay + 4 + dY * 0.32, tipX, ay + 4 + dY)
    ctx.stroke()
    ctx.restore()

    // Fixed contact
    const isClosed = k < 0.45
    circle(ctx, tipX + 6, ay + 6, 5.5, isClosed ? INK.green : INK.red, isClosed ? '#d1fae5' : '#ffe4e6', 2)
    textAt(ctx, 'Tiếp điểm', tipX + 46, ay + 6, 11, INK.text)
    textAt(ctx, 'Đồng (giãn nhiều)', ax + 76, ay - 24, 11, '#ea580c')
    textAt(ctx, 'Thép (giãn ít)', ax + 76, ay + 24, 11, '#475569')
    k12Badge(ctx, w - 78, 54, `T = ${fmt(temp, 0)}°C`, k > 0.45 ? INK.red : INK.sky, k > 0.45 ? '#fff1f2' : '#e0f2fe')
    k12Badge(ctx, tipX, Math.min(h - 68, tipY + 62), isClosed ? 'Mạch ĐÓNG' : 'Mạch NGẮT', isClosed ? INK.green : INK.red, isClosed ? '#ecfdf5' : '#fff1f2')
    textAt(ctx, 'Khi nóng, đồng giãn nhiều hơn thép nên băng kép cong về phía thép', w / 2, h - 38, 11, INK.muted)
  },
  true,
)

const electrostaticsRubbing = registerSliderFigure(
  {
    id: 'electrostatics-rubbing',
    subject: 'physics',
    label: L(
      'Tương tác tĩnh điện & điện nghiệm',
      'Electrostatic Forces & Electroscope',
      '静电作用力与验电器',
      '静電気力と検電器',
      '정전기력과 검전기',
    ),
    w: 440,
    h: 250,
    fields: ['variant'],
    grades: ['g8'],
    variants: [
      V('charges', 'Hút / Đẩy điện tích', 'Attract / Repel', '吸引与排斥', '引力と斥力', '인력과 척력'),
      V('electroscope', 'Điện nghiệm lá vàng', 'Electroscope', '金箔验电器', 'はく検電器', '금박 검전기'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    const k = t0(p.tune)

    if (p.variant === 'electroscope') {
      k12Title(ctx, w, L('Điện nghiệm: độ xòe lá kim loại tỉ lệ với điện tích', 'Gold-Leaf Electroscope Divergence', '金箔验电器张角演示', 'はく検電器の開き', '금박 검전기 벌어짐'))
      const cx = w / 2
      const topY = 58
      const baseY = h - 72
      circle(ctx, cx, baseY - 26, 46, '#94a3b8', 'rgba(241,245,249,0.55)', 1.8)
      k12Line(ctx, cx, topY, cx, baseY - 38, INK.amber, 3.2)
      circle(ctx, cx, topY, 13, '#d97706', '#fef3c7', 2)
      const spread = 0.08 + k * 0.85
      const leafLen = 36
      const px = cx
      const py = baseY - 38
      k12Line(ctx, px, py, px - Math.sin(spread) * leafLen, py + Math.cos(spread) * leafLen, '#eab308', 3.2)
      k12Line(ctx, px, py, px + Math.sin(spread) * leafLen, py + Math.cos(spread) * leafLen, '#eab308', 3.2)

      // Charged rod near top
      const rodX = cx - 22 - (1 - k) * 90
      roundCard(ctx, rodX - 78, topY - 8, 74, 16, INK.red, '#ffe4e6', 5)
      textAt(ctx, '− − −', rodX - 41, topY, 11.5, INK.red)
      const qVal = Math.round(k * 100)
      k12Badge(ctx, w - 76, 62, `|q| ≈ ${qVal}%`, INK.amber, '#fffbeb')
      textAt(ctx, 'Hai lá nhiễm điện cùng dấu nên đẩy nhau xòe ra', w / 2, h - 38, 11.5, INK.muted)
      return
    }

    k12Title(ctx, w, L('Tương tác giữa hai quả cầu mang điện tích', 'Electrostatic Interaction', '带电小球相互作用', '帯電球の静電気力', '대전구의 정전기 상호작용'))
    const sameSign = k < 0.5
    const strength = sameSign ? 0.5 + (0.5 - k) : 0.5 + (k - 0.5)
    const y = h / 2 - 4
    const x1 = w * 0.34
    const x2 = w * 0.66
    const fLen = 28 + strength * 42
    circle(ctx, x1, y, 22, INK.red, '#ffe4e6', 2)
    textAt(ctx, '+', x1, y, 20, INK.red)
    const c2 = sameSign ? INK.red : INK.sky
    const bg2 = sameSign ? '#ffe4e6' : '#e0f2fe'
    circle(ctx, x2, y, 22, c2, bg2, 2)
    textAt(ctx, sameSign ? '+' : '−', x2, y, 20, c2)

    if (sameSign) {
      arrow(ctx, x1 - 24, y, x1 - 24 - fLen, y, INK.red, 2.5, 7)
      arrow(ctx, x2 + 24, y, x2 + 24 + fLen, y, INK.red, 2.5, 7)
      k12Badge(ctx, w / 2, 54, 'Cùng dấu → ĐẨY NHAU', INK.red, '#fff1f2')
    } else {
      arrow(ctx, x1 + 24, y, x1 + 24 + Math.min(46, fLen), y, INK.green, 2.5, 7)
      arrow(ctx, x2 - 24, y, x2 - 24 - Math.min(46, fLen), y, INK.green, 2.5, 7)
      k12Badge(ctx, w / 2, 54, 'Khác dấu → HÚT NHAU', INK.green, '#ecfdf5')
    }
    textAt(ctx, 'Kéo thanh sang trái: cùng dấu (+, +) · sang phải: khác dấu (+, −)', w / 2, h - 38, 11, INK.muted)
  },
)

const dcMotorAcDynamo2d = registerSliderFigure(
  {
    id: 'dc-motor-ac-dynamo-2d',
    subject: 'physics',
    label: L(
      'Động cơ DC & máy phát điện xoay chiều',
      'DC Motor & AC Dynamo (2D)',
      '直流电动机与交流发电机',
      '直流モーターと交流発電機',
      '직류 모터와 교류 발전기',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g9'],
    variants: [
      V('dc-motor', 'Động cơ DC', 'DC Motor', '直流电动机', '直流モーター', '직류 모터'),
      V('ac-dynamo', 'Máy phát AC', 'AC Dynamo', '交流发电机', '交流発電機', '교류 발전기'),
    ],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    const k = t0(p.tune)
    const t = safeTime(rawT)
    const omega = 1 + k * 4
    const ang = t * omega

    if (p.variant === 'ac-dynamo') {
      k12Title(ctx, w, L('Máy phát điện xoay chiều & đồ thị sin', 'AC Dynamo & Sinusoidal EMF', '交流发电机与正弦波形', '交流発電機と正弦波', '교류 발전기와 사인파'))
      const cx = 114
      const cy = h / 2 - 4
      roundCard(ctx, 26, cy - 34, 34, 68, INK.red, '#fee2e2', 5)
      textAt(ctx, 'N', 43, cy, 15, INK.red)
      roundCard(ctx, 168, cy - 34, 34, 68, INK.sky, '#dbeafe', 5)
      textAt(ctx, 'S', 185, cy, 15, INK.sky)
      const dx = Math.cos(ang) * 32
      const dy = Math.sin(ang) * 14
      k12Line(ctx, cx - dx, cy - 28 + dy, cx + dx, cy + 28 - dy, '#d97706', 4)
      circle(ctx, cx, cy, 5, INK.text, '#ffffff', 1.6)

      // Sine wave
      const gx = 228
      const gw = w - gx - 24
      const gy = cy
      k12Line(ctx, gx, gy, gx + gw, gy, '#94a3b8', 1.2)
      ctx.save()
      ink(ctx, INK.green)
      ctx.lineWidth = 2.2
      ctx.beginPath()
      for (let i = 0; i <= 60; i++) {
        const u = i / 60
        const px = gx + u * gw
        const py = gy - Math.sin(ang + u * Math.PI * 4) * 34
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      ctx.restore()
      const emf = Math.sin(ang)
      const glow = Math.abs(emf)
      circle(ctx, gx + gw - 18, 56, 12, '#ca8a04', `rgba(250,204,21,${0.25 + glow * 0.7})`, 1.8)
      textAt(ctx, `e(t) = E₀ sin(ωt)`, gx + gw / 2, gy + 50, 11.5, INK.green)
      textAt(ctx, `Tốc độ quay: ${fmt(omega, 1)} rad/s · Tần số tăng → dòng mạnh hơn`, w / 2, h - 38, 11, INK.muted)
      return
    }

    k12Title(ctx, w, L('Động cơ điện một chiều (cổ góp đảo chiều dòng)', 'DC Motor with Commutator', '直流电动机（换向器）', '直流モーター（整流子）', '직류 모터(정류자)'))
    const cx = w / 2
    const cy = h / 2 - 4
    roundCard(ctx, 42, cy - 42, 56, 84, INK.red, '#fee2e2', 6)
    textAt(ctx, 'N', 70, cy, 18, INK.red)
    roundCard(ctx, w - 98, cy - 42, 56, 84, INK.sky, '#dbeafe', 6)
    textAt(ctx, 'S', w - 70, cy, 18, INK.sky)

    // Magnetic field lines with direction arrows N -> S
    for (let dy = -26; dy <= 26; dy += 26) {
      k12Line(ctx, 102, cy + dy, w - 102, cy + dy, '#cbd5e1', 1.2, true)
    }
    arrow(ctx, 110, cy - 26, 138, cy - 26, '#94a3b8', 1.3, 5)
    arrow(ctx, w - 138, cy + 26, w - 110, cy + 26, '#94a3b8', 1.3, 5)
    const r = 46
    const cAng = Math.cos(ang)
    const deadZone = Math.abs(cAng) < 0.12
    const ax = cx - cAng * r
    const ay = cy - Math.sin(ang) * 18
    const bx = cx + cAng * r
    const by = cy + Math.sin(ang) * 18
    k12Line(ctx, ax, ay, bx, by, '#d97706', 5)
    // Commutator keeps left-side wire carrying current OUT (⊙, force UP) and right-side wire IN (⊗, force DOWN)
    const drawWireEnd = (wx: number, wy: number) => {
      if (deadZone) {
        circle(ctx, wx, wy, 8, '#64748b', '#f1f5f9', 1.6)
        return
      }
      const isLeft = wx < cx
      if (isLeft) {
        circle(ctx, wx, wy, 8, INK.red, '#ffe4e6', 1.8)
        circle(ctx, wx, wy, 2.2, INK.red, INK.red, 1) // ⊙ OUT
        arrow(ctx, wx, wy - 10, wx, wy - 38, INK.green, 2.2, 6)
      } else {
        circle(ctx, wx, wy, 8, INK.sky, '#e0f2fe', 1.8)
        k12Line(ctx, wx - 4, wy - 4, wx + 4, wy + 4, INK.sky, 1.5)
        k12Line(ctx, wx - 4, wy + 4, wx + 4, wy - 4, INK.sky, 1.5) // ⊗ IN
        arrow(ctx, wx, wy + 10, wx, wy + 38, INK.green, 2.2, 6)
      }
    }
    drawWireEnd(ax, ay)
    drawWireEnd(bx, by)
    circle(ctx, cx, cy, 11, INK.text, '#e2e8f0', 1.8)
    textAt(ctx, 'Cổ góp', cx, cy + 28, 10.5, INK.muted)
    textAt(
      ctx,
      deadZone
        ? 'Qua vị trí thẳng đứng: cổ góp ngắt chuyển mạch (quán tính quay tiếp)'
        : 'Bàn tay trái: trái (⊙) chịu lực LÊN · phải (⊗) chịu lực XUỐNG → quay liên tục',
      w / 2,
      h - 38,
      10.4,
      INK.muted,
    )
  },
  true,
)

const gearBeltDrive = registerSliderFigure(
  {
    id: 'gear-belt-drive',
    subject: 'physics',
    label: L(
      'Bộ truyền bánh răng & đai truyền',
      'Gear & Belt Drive Transmission',
      '齿轮与皮带传动',
      '歯車・ベルト伝動',
      '기어 및 벨트 전동',
    ),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['g8'],
    variants: [
      V('gears', 'Bánh răng ăn khớp', 'Meshing Gears', '啮合齿轮', '噛み合い歯車', '맞물린 기어'),
      V('belt', 'Truyền động đai', 'Belt Drive', '皮带传动', 'ベルト伝動', '벨트 전동'),
    ],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    const k = t0(p.tune)
    const t = safeTime(rawT)
    const z1 = 12
    const z2 = 12 + Math.round(k * 16)
    const iRatio = z2 / z1
    const n1 = 120
    const n2 = n1 / iRatio
    const a1 = t * 1.6
    const a2 = -a1 / iRatio

    if (p.variant === 'belt') {
      k12Title(ctx, w, L('Truyền động đai: tỉ số truyền i = D₂ / D₁ = n₁ / n₂', 'Belt Pulley Drive', '皮带传动 i = D₂/D₁', 'ベルト伝動 i = D₂/D₁', '벨트 전동 i = D₂/D₁'))
      const r1 = 26
      const r2 = 26 + k * 24
      const c1x = 132
      const c2x = w - 138
      const cy = h / 2 - 4
      // Exact external common tangents between circles (c1x, cy, r1) and (c2x, cy, r2)
      const dist = c2x - c1x
      const sinA = clamp((r2 - r1) / dist, -0.95, 0.95)
      const cosA = Math.sqrt(Math.max(0.01, 1 - sinA * sinA))
      k12Line(ctx, c1x - r1 * sinA, cy - r1 * cosA, c2x - r2 * sinA, cy - r2 * cosA, INK.text, 2.8)
      k12Line(ctx, c1x - r1 * sinA, cy + r1 * cosA, c2x - r2 * sinA, cy + r2 * cosA, INK.text, 2.8)
      circle(ctx, c1x, cy, r1, INK.sky, '#dbeafe', 2)
      circle(ctx, c2x, cy, r2, INK.amber, '#fef3c7', 2)
      k12Line(ctx, c1x, cy, c1x + Math.cos(a1) * (r1 - 4), cy + Math.sin(a1) * (r1 - 4), INK.sky, 2.4)
      k12Line(ctx, c2x, cy, c2x + Math.cos(a1 / iRatio) * (r2 - 4), cy + Math.sin(a1 / iRatio) * (r2 - 4), INK.amber, 2.4)
      textAt(ctx, `D₁ = ${z1 * 5} mm`, c1x, cy + r1 + 16, 11, INK.sky)
      textAt(ctx, `D₂ = ${z2 * 5} mm`, c2x, cy + r2 + 16, 11, INK.amber)
      k12Badge(ctx, w / 2, 48, `i = ${fmt(iRatio, 2)} · n₂ = ${fmt(n2, 0)} v/p`, INK.violet, '#eef2ff')
      textAt(ctx, 'Hai bánh đai quay cùng chiều (đai thẳng, tiếp tuyến ngoài)', w / 2, h - 38, 11, INK.muted)
      return
    }

    k12Title(ctx, w, L('Bánh răng ăn khớp: i = Z₂ / Z₁ = n₁ / n₂', 'Meshing Gears Transmission', '齿轮啮合传动', '歯車伝動', '기어 전동'))
    const r1 = 28
    const r2 = (r1 * z2) / z1
    const c1x = w / 2 - (r1 + r2) * 0.5 + 4
    const c2x = c1x + r1 + r2
    const cy = h / 2 - 2
    drawGear(ctx, c1x, cy, r1, z1, a1, '#dbeafe', INK.sky)
    // Shift phase by π/Z₂ so teeth on gear 2 interleave into valleys of gear 1
    drawGear(ctx, c2x, cy, r2, z2, a2 + Math.PI / z2, '#fef3c7', INK.amber)
    textAt(ctx, `Z₁=${z1}`, c1x, cy, 11, INK.sky)
    textAt(ctx, `Z₂=${z2}`, c2x, cy, 11, INK.amber)
    k12Badge(ctx, w / 2, 48, `i = Z₂/Z₁ = ${fmt(iRatio, 2)} · n₁=${n1} → n₂=${fmt(n2, 0)} v/p`, INK.violet, '#eef2ff')
    textAt(ctx, 'Hai bánh răng ăn khớp luôn quay ngược chiều nhau', w / 2, h - 38, 11, INK.muted)
  },
  true,
)

// ============================================================
// CHEMISTRY & EARTH (4 figures)
// ============================================================

const massConservationBalance = registerSliderFigure(
  {
    id: 'mass-conservation-balance',
    subject: 'chemistry',
    label: L(
      'Định luật bảo toàn khối lượng',
      'Law of Conservation of Mass',
      '质量守恒定律',
      '質量保存の法則',
      '질량 보존의 법칙',
    ),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['g8'],
    variants: [
      V('precipitate', 'BaCl₂ + Na₂SO₄ (kín)', 'BaCl₂ + Na₂SO₄ (closed)', '沉淀反应（密闭）', '沈殿反応（密閉）', '앙금 반응(밀폐)'),
      V('open-gas', 'CaCO₃ + HCl (hở)', 'CaCO₃ + HCl (open)', '开放体系逸出 CO₂', '開放系 CO₂ 放出', '개방계 CO₂ 방출'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    const k = t0(p.tune)
    const cx = w / 2
    const pivotY = h - 98
    const isOpen = p.variant === 'open-gas'
    const lost = isOpen ? k * 22 : 0
    const tilt = isOpen ? -k * 0.14 : 0
    const arm = 122

    k12Title(
      ctx,
      w,
      isOpen
        ? L('Bình hở: CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑', 'Open Flask: CO₂ Escapes', '开放体系：CO₂ 逸出', '開放系：CO₂ 発生', '개방계: CO₂ 기체 발생')
        : L('Bảo toàn khối lượng: BaCl₂ + Na₂SO₄ → BaSO₄↓ + 2NaCl', 'Conservation of Mass (Closed)', '质量守恒（密闭）', '質量保存の法則（密閉）', '질량 보존(밀폐)'),
    )

    // Stand
    fillPoly(
      ctx,
      [
        [cx - 18, h - 54],
        [cx + 18, h - 54],
        [cx, pivotY],
      ],
      '#cbd5e1',
      INK.text,
      1.5,
    )
    const lx = cx - Math.cos(tilt) * arm
    const ly = pivotY - Math.sin(tilt) * arm
    const rx = cx + Math.cos(tilt) * arm
    const ry = pivotY + Math.sin(tilt) * arm
    k12Line(ctx, lx, ly, rx, ry, INK.text, 4)
    circle(ctx, cx, pivotY, 5, INK.text, '#ffffff', 1.5)

    // Left flask (reaction)
    roundCard(ctx, lx - 34, ly - 56, 68, 52, INK.sky, '#e0f2fe', 8)
    textAt(ctx, isOpen ? 'CaCO₃+HCl' : 'BaCl₂+Na₂SO₄', lx, ly - 30, 9.5, INK.text)
    if (!isOpen && k > 0.3) {
      roundCard(ctx, lx - 28, ly - 18, 56, 12, '#94a3b8', '#ffffff', 4)
      textAt(ctx, 'BaSO₄↓', lx, ly - 12, 8.5, INK.text)
    }
    if (isOpen && k > 0.15) {
      for (let i = 0; i < 4; i++) {
        circle(ctx, lx - 12 + i * 8, ly - 64 - k * 24 - (i % 2) * 8, 3.5, '#64748b', '#f1f5f9', 1.2)
      }
      textAt(ctx, 'CO₂↑', lx + 28, ly - 76, 10, INK.red)
    }
    // Right mass weights
    roundCard(ctx, rx - 30, ry - 44, 60, 40, INK.amber, '#fef3c7', 6)
    textAt(ctx, '150 g', rx, ry - 24, 12.5, INK.amber)

    const mLeft = 150 - lost
    k12Badge(ctx, lx, h - 62, `m trái = ${fmt(mLeft, 0)} g`, isOpen && k > 0.2 ? INK.red : INK.green, isOpen && k > 0.2 ? '#fff1f2' : '#ecfdf5')
    k12Badge(ctx, rx, h - 62, `m phải = 150 g`, INK.amber, '#fffbeb')
    textAt(
      ctx,
      isOpen ? 'Khối lượng giảm chỉ do khí CO₂ thoát ra ngoài bình hở' : 'Tổng khối lượng chất trước = sau phản ứng (cân thăng bằng)',
      w / 2,
      h - 38,
      11,
      INK.muted,
    )
  },
)

const solubilitySaturation = registerSliderFigure(
  {
    id: 'solubility-saturation',
    subject: 'chemistry',
    label: L(
      'Độ tan theo nhiệt độ & kết tinh',
      'Solubility Curve & Crystallization',
      '溶解度曲线与结晶',
      '溶解度曲線と再結晶',
      '용해도 곡선과 재결정',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g8'],
    variants: [
      V('curve', 'Đường cong KNO₃/NaCl', 'Solubility Curve', '溶解度曲线', '溶解度曲線', '용해도 곡선'),
      V('crystallize', 'Kết tinh khi hạ nhiệt', 'Crystallization', '降温结晶', '冷却結晶', '냉각 결정'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    const k = t0(p.tune)
    const T = 10 + k * 70
    const sKno3 = 20 + 0.022 * T * T
    const sNacl = 35.5 + 0.045 * T

    if (p.variant === 'crystallize') {
      k12Title(ctx, w, L('Hạ nhiệt độ dung dịch bão hòa KNO₃ → kết tinh', 'Crystallization on Cooling', '降温析出 KNO₃ 晶体', '冷却による再結晶', '냉각에 따른 결정 석출'))
      const bx = w / 2 - 70
      const by = 48
      const bw = 140
      const bh = h - 114
      const cool = 1 - k
      roundCard(ctx, bx, by + 16, bw, bh - 16, INK.sky, '#dbeafe', 6)
      k12Line(ctx, bx, by, bx, by + bh, INK.text, 2.2)
      k12Line(ctx, bx + bw, by, bx + bw, by + bh, INK.text, 2.2)
      k12Line(ctx, bx, by + bh, bx + bw, by + bh, INK.text, 2.2)

      const crystalCount = Math.round(cool * 12)
      for (let i = 0; i < crystalCount; i++) {
        const cxp = bx + 18 + (i * 19) % (bw - 36)
        const cyp = by + bh - 10 - Math.floor(i / 6) * 11
        fillPoly(
          ctx,
          [
            [cxp, cyp - 5],
            [cxp + 6, cyp],
            [cxp, cyp + 5],
            [cxp - 6, cyp],
          ],
          '#ffffff',
          INK.violet,
          1.2,
        )
      }
      const massDrop = Math.max(0, 160 - sKno3)
      k12Badge(ctx, w * 0.2, 74, `T = ${fmt(T, 0)}°C`, T > 50 ? INK.red : INK.sky, T > 50 ? '#fff1f2' : '#e0f2fe')
      k12Badge(ctx, w * 0.8, 74, `S = ${fmt(sKno3, 0)} g`, INK.violet, '#f5f3ff')
      textAt(ctx, `Lượng kết tinh ước tính: ${fmt(massDrop, 0)} g / 100 g nước`, w / 2, h - 38, 11.5, INK.muted)
      return
    }

    k12Title(ctx, w, L('Độ tan S (g/100g H₂O) phụ thuộc nhiệt độ T°C', 'Solubility Curve: KNO₃ vs NaCl', 'KNO₃ 与 NaCl 溶解度曲线', 'KNO₃・NaCl溶解度曲線', 'KNO₃·NaCl 용해도 곡선'))
    const gx = 58
    const gy = h - 68
    const gw = w - 104
    const gh = h - 114
    arrow(ctx, gx, gy, gx + gw + 12, gy, INK.text, 1.4, 6)
    arrow(ctx, gx, gy, gx, gy - gh - 8, INK.text, 1.4, 6)
    textAt(ctx, 'T (°C)', gx + gw - 4, gy + 16, 10.5, INK.text)
    textAt(ctx, 'S (g)', gx - 24, gy - gh, 10.5, INK.text)

    // KNO3 curve
    ctx.save()
    ink(ctx, INK.red)
    ctx.lineWidth = 2.4
    ctx.beginPath()
    for (let temp = 0; temp <= 80; temp += 2) {
      const s = 20 + 0.022 * temp * temp
      const px = gx + (temp / 80) * gw
      const py = gy - (s / 180) * gh
      if (temp === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
    // NaCl line
    ink(ctx, INK.sky)
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(gx, gy - (35.5 / 180) * gh)
    ctx.lineTo(gx + gw, gy - ((35.5 + 0.045 * 80) / 180) * gh)
    ctx.stroke()
    ctx.restore()

    const px = gx + (T / 80) * gw
    const pyK = gy - (sKno3 / 180) * gh
    const pyN = gy - (sNacl / 180) * gh
    k12Line(ctx, px, gy, px, gy - gh, '#cbd5e1', 1.2, true)
    circle(ctx, px, pyK, 4.5, INK.red, '#ffe4e6', 1.8)
    circle(ctx, px, pyN, 4.5, INK.sky, '#dbeafe', 1.8)
    k12Badge(ctx, w - 102, 50, `KNO₃: ${fmt(sKno3, 0)} g`, INK.red, '#fff1f2')
    k12Badge(ctx, w - 102, 74, `NaCl: ${fmt(sNacl, 0)} g`, INK.sky, '#e0f2fe')
    textAt(ctx, `Tại T = ${fmt(T, 0)}°C · Độ tan KNO₃ tăng nhanh theo nhiệt độ`, w / 2, h - 38, 11, INK.muted)
  },
)

const organicTestsKhtn9 = registerSliderFigure(
  {
    id: 'organic-tests-khtn9',
    subject: 'chemistry',
    label: L(
      'Thí nghiệm hữu cơ KHTN 9',
      'Organic Chemistry Tests (Grade 9)',
      '九年级有机化学实验',
      '中3有機化学実験',
      '중3 유기화학 실험',
    ),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['g9'],
    variants: [
      V('ethene-br2', 'Etilen + Br₂', 'Ethene + Br₂', '乙烯褪色溴水', 'エチレン+Br₂', '에텐+Br₂'),
      V('silver-mirror', 'Tráng bạc Glucozơ', 'Tollens Silver Mirror', '葡萄糖银镜反应', '銀鏡反応', '은거울 반응'),
      V('saponify', 'Xà phòng hóa este', 'Saponification', '酯的皂化反应', 'けん化反応', '비누화 반응'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    const k = t0(p.tune)
    const tx = w / 2 - 28
    const ty = 46
    const tw = 56
    const th = h - 108

    if (p.variant === 'silver-mirror') {
      k12Title(ctx, w, L('Phản ứng tráng bạc của Glucose (AgNO₃/NH₃)', 'Glucose Silver Mirror Test', '葡萄糖银镜反应', 'グルコースの銀鏡反応', '포도당 은거울 반응'))
      roundCard(ctx, tx, ty, tw, th, INK.text, '#f8fafc', 26)
      const alpha = 0.15 + k * 0.85
      roundCard(ctx, tx + 3, ty + th * 0.42, tw - 6, th * 0.56, '#94a3b8', `rgba(203,213,225,${alpha})`, 22)
      textAt(ctx, 'Lớp Ag', tx + tw / 2, ty + th * 0.72, 11, INK.text)
      k12Badge(ctx, w - 102, 86, `Ag bám: ${fmt(k * 100, 0)}%`, INK.violet, '#eef2ff')
      textAt(ctx, 'C₆H₁₂O₆ + Ag₂O (NH₃) → axit gluconic + 2Ag↓ sáng bóng', w / 2, h - 38, 11, INK.muted)
      return
    }
    if (p.variant === 'saponify') {
      k12Title(ctx, w, L('Xà phòng hóa este bằng dung dịch NaOH đun nóng', 'Ester Saponification Layers', '酯的皂化分层', 'エステルけん化', '에스터 비누화'))
      roundCard(ctx, tx, ty, tw, th, INK.text, '#f8fafc', 18)
      const topH = Math.max(12, 34 * (1 - k * 0.7))
      roundCard(ctx, tx + 3, ty + 32, tw - 6, topH, '#d97706', '#fef3c7', 6)
      roundCard(ctx, tx + 3, ty + 32 + topH, tw - 6, th - 36 - topH, INK.sky, '#dbeafe', 12)
      textAt(ctx, 'Lớp este (nhẹ)', tx - 56, ty + 46, 10.5, '#d97706')
      textAt(ctx, 'Xà phòng + glixerol', tx + tw + 68, ty + 88, 10.5, INK.sky)
      textAt(ctx, 'Đun với NaOH: lớp este giảm dần, thu được xà phòng tan trong nước', w / 2, h - 38, 11, INK.muted)
      return
    }

    k12Title(ctx, w, L('Etilen (C₂H₄) làm mất màu nước brom (Br₂)', 'Ethene Decolorizing Bromine Water', '乙烯使溴水褪色', 'エチレンによる臭素水脱色', '에텐의 브로민수 탈색'))
    roundCard(ctx, tx, ty, tw, th, INK.text, '#f8fafc', 26)
    const r = Math.round(234 + k * 21)
    const g = Math.round(130 + k * 120)
    const b = Math.round(45 + k * 195)
    roundCard(ctx, tx + 3, ty + th * 0.36, tw - 6, th * 0.62, '#c2410c', `rgb(${r},${g},${b})`, 22)
    // Gas tube
    k12Line(ctx, tx - 68, ty + 18, tx + 22, ty + 18, INK.text, 2.5)
    k12Line(ctx, tx + 22, ty + 18, tx + 22, ty + th - 26, INK.text, 2.5)
    textAt(ctx, 'C₂H₄ →', tx - 72, ty + 6, 11.5, INK.green)
    k12Badge(ctx, w - 96, 86, k > 0.7 ? 'Mất màu' : 'Nâu đỏ → Nhạt', k > 0.7 ? INK.green : INK.amber, k > 0.7 ? '#ecfdf5' : '#fffbeb')
    textAt(ctx, 'CH₂=CH₂ + Br₂ → BrCH₂–CH₂Br (phản ứng cộng)', w / 2, h - 38, 11.5, INK.muted)
  },
)

const earthCrustGreenhouse = registerSliderFigure(
  {
    id: 'earth-crust-greenhouse',
    subject: 'chemistry',
    label: L(
      'Cấu tạo Trái Đất & hiệu ứng nhà kính',
      'Earth Layers & Greenhouse Effect',
      '地球圈层与温室效应',
      '地球の内部構造と温室効果',
      '지구 내부 구조와 온실효과',
    ),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g6', 'g8'],
    variants: [
      V('earth-layers', 'Cấu tạo Trái Đất', 'Earth Cutaway', '地球内部圈层', '地球の内部構造', '지구 내부 구조'),
      V('greenhouse', 'Hiệu ứng nhà kính', 'Greenhouse Effect', '温室效应', '温室効果', '온실효과'),
    ],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    const k = t0(p.tune)
    const t = safeTime(rawT)

    if (p.variant === 'greenhouse') {
      k12Title(ctx, w, L('Hiệu ứng nhà kính & nồng độ khí CO₂', 'Greenhouse Effect & CO₂', '温室效应与 CO₂', '温室効果とCO₂', '온실효과와 CO₂'))
      const co2 = 280 + k * 420
      const groundY = h - 68
      const layerY = 66
      roundCard(ctx, 28, groundY, w - 56, 18, INK.green, '#d1fae5', 4)
      roundCard(ctx, 28, layerY, w - 56, 22, INK.amber, `rgba(245,158,11,${0.12 + k * 0.35})`, 8)
      textAt(ctx, `Tầng khí CO₂ ≈ ${fmt(co2, 0)} ppm`, w / 2, layerY + 11, 11, '#b45309')

      // Sunlight down
      for (let i = 0; i < 3; i++) {
        const sx = 92 + i * 116
        const dy = posMod(t * 50 + i * 30, groundY - 36)
        arrow(ctx, sx, 34, sx + 12, Math.min(groundY, 34 + dy), '#eab308', 2.2, 6)
      }
      // Trapped IR rays
      const bounceCount = 1 + Math.round(k * 3)
      for (let i = 0; i < bounceCount; i++) {
        const ix = 128 + i * 74
        arrow(ctx, ix, groundY - 2, ix - 16, layerY + 24, INK.red, 2, 6)
        if (k > 0.25) arrow(ctx, ix - 16, layerY + 24, ix + 18, groundY - 4, INK.red, 1.8, 5)
      }
      const dT = 0.2 + k * 3.8
      k12Badge(ctx, w - 78, 42, `ΔT ≈ +${fmt(dT, 1)}°C`, k > 0.5 ? INK.red : INK.green, k > 0.5 ? '#fff1f2' : '#ecfdf5')
      textAt(ctx, 'CO₂ tăng → nhiều tia hồng ngoại bị giữ lại → Trái Đất nóng lên', w / 2, h - 38, 11, INK.muted)
      return
    }

    k12Title(ctx, w, L('Cấu tạo các lớp đồng tâm của Trái Đất', 'Earth Concentric Cutaway', '地球同心圈层', '地球の内部層', '지구 내부 층상 구조'))
    const cx = w * 0.34
    const cy = h / 2 - 4
    const R = 74
    const layers = [
      { r: R, name: 'Vỏ Trái Đất', info: '5–70 km · rắn', fill: '#bae6fd', stroke: INK.sky },
      { r: R * 0.86, name: 'Manti', info: '~2 900 km · nóng quánh', fill: '#fed7aa', stroke: '#ea580c' },
      { r: R * 0.5, name: 'Nhân ngoài', info: '2 200 km · lỏng (Fe, Ni)', fill: '#fde68a', stroke: '#d97706' },
      { r: R * 0.24, name: 'Nhân trong', info: '1 220 km · rắn (~5500°C)', fill: '#fecaca', stroke: INK.red },
    ]
    const active = Math.min(3, Math.floor(k * 4))
    for (let i = 0; i < layers.length; i++) {
      const ly = layers[i]
      circle(ctx, cx, cy, ly.r, i === active ? INK.text : ly.stroke, ly.fill, i === active ? 2.6 : 1.5)
    }
    for (let i = 0; i < layers.length; i++) {
      const ly = layers[i]
      const ry = 66 + i * 34
      roundCard(ctx, w * 0.56, ry - 12, w * 0.4, 26, i === active ? INK.text : '#cbd5e1', i === active ? '#f8fafc' : '#ffffff', 6)
      textAt(ctx, `${ly.name}: ${ly.info}`, w * 0.76, ry + 1, 9.8, i === active ? INK.text : INK.muted)
    }
    textAt(ctx, 'Càng xuống sâu nhiệt độ và áp suất càng tăng', w / 2, h - 38, 11.5, INK.muted)
  },
  true,
)

// ============================================================
// BIOLOGY (2 figures)
// ============================================================

const microscopeOpticsBio = registerSliderFigure(
  {
    id: 'microscope-optics-bio',
    subject: 'biology',
    label: L(
      'Kính hiển vi quang học & thị trường quan sát',
      'Optical Microscope & Field of View',
      '光学显微镜与视野倍率',
      '光学顕微鏡と視野倍率',
      '광학 현미경과 시야 배율',
    ),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['g6'],
    variants: [
      V('parts', 'Cấu tạo kính', 'Parts Schematic', '结构示意', '各部名称', '구조'),
      V('fov-zoom', 'Thị trường 10×/40×', 'FOV 10× vs 40×', '视野对比', '視野比較', '시야 비교'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    const k = t0(p.tune)

    if (p.variant === 'fov-zoom') {
      k12Title(ctx, w, L('So sánh thị trường kính hiển vi: 10× vs 40×', 'Field of View: 10× vs 40×', '10× 与 40× 视野对比', '10×と40×の視野比較', '10× vs 40× 시야 비교'))
      const r = 64
      const lx = w * 0.28
      const rx = w * 0.72
      const cy = h / 2 - 4
      circle(ctx, lx, cy, r, INK.sky, '#f0f9ff', 2.2)
      for (let gx = -2; gx <= 2; gx++) {
        for (let gy = -2; gy <= 2; gy++) {
          if (gx * gx + gy * gy <= 5) {
            circle(ctx, lx + gx * 20, cy + gy * 20, 7, INK.green, '#d1fae5', 1.3)
          }
        }
      }
      textAt(ctx, 'Vật kính 10× (nhiều tế bào)', lx, cy + r + 16, 11, INK.sky)

      circle(ctx, rx, cy, r, INK.red, '#fff1f2', 2.2)
      const zoomR = 18 + k * 20
      circle(ctx, rx, cy, zoomR, INK.green, '#d1fae5', 2)
      circle(ctx, rx + 5, cy - 3, zoomR * 0.24, INK.violet, '#ede9fe', 1.4)
      textAt(ctx, 'Vật kính 40× (phóng to rõ)', rx, cy + r + 16, 11, INK.red)
      textAt(ctx, 'Độ phóng đại = Thị kính × Vật kính (tăng 4 lần → thị trường hẹp hơn)', w / 2, h - 38, 10.8, INK.muted)
      return
    }

    k12Title(ctx, w, L('Sơ đồ cấu tạo kính hiển vi quang học', 'Optical Microscope Schematic', '光学显微镜结构图', '光学顕微鏡の構造', '광학 현미경 구조'))
    const cx = w * 0.4
    // Base & arm
    roundCard(ctx, cx - 56, h - 72, 118, 14, INK.text, '#64748b', 4)
    roundCard(ctx, cx - 44, 86, 16, h - 156, INK.text, '#94a3b8', 6)
    // Tube
    roundCard(ctx, cx + 6, 42 + (k - 0.5) * 14, 24, 68, INK.sky, '#dbeafe', 4)
    // Objective
    roundCard(ctx, cx + 10, 110 + (k - 0.5) * 14, 16, 22, INK.amber, '#fef3c7', 3)
    // Stage
    roundCard(ctx, cx - 18, 148, 68, 8, INK.text, '#475569', 2)
    // Mirror/light
    circle(ctx, cx + 18, h - 86, 10, '#eab308', '#fef08a', 1.8)

    const labels: Array<[string, number]> = [
      ['1. Thị kính (10×)', 54],
      ['2. Ống kính', 82],
      ['3. Vật kính (40×)', 116],
      ['4. Bàn kính & kẹp', 150],
      ['5. Đèn chiếu sáng', 180],
    ]
    for (const [txt, ly] of labels) {
      k12Line(ctx, cx + 44, ly, w * 0.62, ly, '#94a3b8', 1.1, true)
      textAt(ctx, txt, w * 0.78, ly, 11, INK.text)
    }
    textAt(ctx, 'Điều chỉnh ốc vi cấp để lấy nét ảnh rõ trên tiêu bản', w / 2, h - 38, 11, INK.muted)
  },
)

const skeletonMuscleEar = registerSliderFigure(
  {
    id: 'skeleton-muscle-ear',
    subject: 'biology',
    label: L(
      'Đòn bẩy cơ–xương & cấu tạo tai người',
      'Arm Lever & Human Ear Sound Path',
      '肌肉骨骼杠杆与人耳听觉',
      '腕のてこと耳の伝音経路',
      '팔 지레와 귀 소리 경로',
    ),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['g8'],
    variants: [
      V('arm-lever', 'Cơ nhị đầu / tay', 'Arm Muscle Lever', '手臂杠杆', '腕の筋肉てこ', '팔 근육 지레'),
      V('ear-sound', 'Đường truyền âm tai', 'Ear Sound Path', '听觉传声路径', '耳の音の経路', '귀 소리 경로'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.red)) return
    const k = t0(p.tune)

    if (p.variant === 'ear-sound') {
      k12Title(ctx, w, L('Đường truyền sóng âm qua tai ngoài → giữa → trong', 'Sound Transmission in Human Ear', '声波在人耳中的传播', '耳における音の伝わり方', '귀의 소리 전달 경로'))
      const y = h / 2 - 4
      const nodes: Array<{ x: number; label: string; color: string; bg: string }> = [
        { x: 64, label: 'Tai ngoài', color: INK.sky, bg: '#e0f2fe' },
        { x: 162, label: 'Màng nhĩ', color: INK.amber, bg: '#fef3c7' },
        { x: 274, label: 'Xương con', color: INK.red, bg: '#ffe4e6' },
        { x: 382, label: 'Ốc tai → Não', color: INK.green, bg: '#d1fae5' },
      ]
      // Sound wave
      for (let i = 0; i < 3; i++) {
        const px = 22 + ((k * 300 + i * 18) % 340)
        circle(ctx, px, y - 34, 4, INK.violet, '#ede9fe', 1.4)
      }
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        roundCard(ctx, n.x - 42, y - 20, 84, 40, n.color, n.bg, 10)
        textAt(ctx, n.label, n.x, y, 11, n.color)
        if (i < nodes.length - 1) arrow(ctx, n.x + 44, y, nodes[i + 1].x - 44, y, INK.text, 1.8, 6)
      }
      const active = Math.min(3, Math.floor(k * 4))
      k12Badge(ctx, nodes[active].x, y + 40, 'Sóng âm đang truyền', nodes[active].color, nodes[active].bg)
      textAt(ctx, 'Sóng âm → rung màng nhĩ → khuếch đại qua 3 xương con → xung thần kinh', w / 2, h - 38, 10.8, INK.muted)
      return
    }

    k12Title(ctx, w, L('Cơ chế co duỗi cơ nhị đầu – cơ tam đầu ở cánh tay', 'Biceps / Triceps Arm Lever', '肱二头肌与肱三头肌杠杆', '上腕二頭筋・三頭筋のてこ', '이두근·삼두근 팔 지레'))
    const ex = 152
    const ey = 148
    // Upper arm bone (humerus)
    k12Line(ctx, ex, 56, ex, ey, '#cbd5e1', 12)
    // Biceps & triceps
    const flex = 0.25 + k * 1.15
    const bicepsW = 10 + k * 8
    roundCard(ctx, ex + 8, 74, bicepsW, 58, INK.red, '#fecdd3', 8)
    roundCard(ctx, ex - 22, 74, 14 - k * 4, 58, INK.sky, '#bae6fd', 7)
    // Forearm rotating around elbow
    const fx = ex + Math.cos(flex - 0.5) * 118
    const fy = ey - Math.sin(flex - 0.5) * 118
    k12Line(ctx, ex, ey, fx, fy, '#94a3b8', 11)
    circle(ctx, ex, ey, 9, INK.amber, '#fef3c7', 2)
    // Tendon force
    arrow(ctx, ex + 26, 132, ex + 18, 86, INK.red, 2.2, 6)
    textAt(ctx, 'Cơ nhị đầu (co)', ex + 68, 96, 10.5, INK.red)
    textAt(ctx, 'Cơ tam đầu (dãn)', ex - 68, 96, 10.5, INK.sky)
    textAt(ctx, 'Điểm tựa O', ex - 4, ey + 22, 10.5, INK.amber)
    circle(ctx, fx, fy, 11, INK.green, '#d1fae5', 1.8)
    k12Badge(ctx, w - 76, 56, `Góc ≈ ${fmt(150 - k * 90, 0)}°`, INK.violet, '#eef2ff')
    textAt(ctx, 'Khi cơ nhị đầu co, cẳng tay nâng lên quanh khớp khuỷu (đòn bẩy)', w / 2, h - 38, 11, INK.muted)
  },
)

export const K12_C2_FIGURES: K12FigureItem[] = [
  primeSieveGcd,
  pointRotationSymmetry,
  triangleConcurrencyLab,
  linearSystem2d,
  parabolaLineMetric,
  inscribedQuadTangent,
  pascalHydraulicPressure,
  frictionDragBench,
  bimetallicConvection,
  electrostaticsRubbing,
  dcMotorAcDynamo2d,
  gearBeltDrive,
  massConservationBalance,
  solubilitySaturation,
  organicTestsKhtn9,
  earthCrustGreenhouse,
  microscopeOpticsBio,
  skeletonMuscleEar,
]
