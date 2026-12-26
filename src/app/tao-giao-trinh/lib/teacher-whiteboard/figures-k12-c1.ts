import {
  INK,
  L,
  V,
  circle,
  clamp,
  k12Badge,
  k12Line,
  k12Sub,
  k12Title,
  posMod,
  registerDualSliderFigure,
  registerSliderFigure,
  roundCard,
  t0,
  textAt,
  type Ctx,
  type K12FigureItem,
} from './figures-k12-kit'

function tinyGuard(ctx: Ctx, w: number, h: number, color: string = INK.sky): boolean {
  if (w >= 96 && h >= 64) return false
  roundCard(ctx, 2, 2, Math.max(4, w - 4), Math.max(4, h - 4), color, '#f8fafc', 4)
  circle(ctx, w / 2, h / 2, Math.max(1.5, Math.min(w, h) * 0.16), color, color, 1.2)
  return true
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
  k12Line(ctx, x1, y1, x2, y2, color, width)
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45))
  ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawPoly(
  ctx: Ctx,
  pts: Array<[number, number]>,
  stroke: string,
  fill?: string,
  lineWidth = 1.6,
) {
  if (pts.length < 3) return
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  ctx.strokeStyle = stroke
  ctx.lineWidth = lineWidth
  ctx.stroke()
  ctx.restore()
}

function fmtDot(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function drawBg(ctx: Ctx, w: number, h: number, fill = '#f8fafc') {
  ctx.save()
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

// 1. abacus-place-value
const ABACUS_PLACE_VALUE = registerSliderFigure(
  {
    id: 'abacus-place-value',
    subject: 'math',
    label: L('Bàn tính giá trị hàng', 'Place Value Abacus', '位值算盘', '位取りそろばん', '자릿값 주판'),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['p12', 'p3', 'p45'],
    variants: [
      V('hundreds', 'Hàng trăm', 'Hundreds', '百位', '百の位', '백의 자리', ['p12']),
      V('thousands', 'Hàng nghìn', 'Thousands', '千位', '千の位', '천의 자리', ['p3']),
      V('millions', 'Hàng triệu', 'Millions', '百万位', '百万の位', '백만 자리', ['p45']),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'hundreds'
    const u = clamp(t0(p.tune), 0, 1)
    let cols: Array<{ name: string; color: string; bg: string }>
    let val: number
    if (v === 'thousands') {
      val = Math.round(1000 + u * 8999)
      cols = [
        { name: 'Nghìn', color: '#7c3aed', bg: '#ede9fe' },
        { name: 'Trăm', color: '#0284c7', bg: '#e0f2fe' },
        { name: 'Chục', color: '#16a34a', bg: '#dcfce7' },
        { name: 'Đơn vị', color: '#ea580c', bg: '#ffedd5' },
      ]
    } else if (v === 'millions') {
      val = Math.round(1000000 + u * 8999999)
      cols = [
        { name: 'Triệu', color: '#be123c', bg: '#ffe4e6' },
        { name: 'Tr.nghìn', color: '#7c3aed', bg: '#ede9fe' },
        { name: 'Ch.nghìn', color: '#4f46e5', bg: '#e0e7ff' },
        { name: 'Nghìn', color: '#0284c7', bg: '#e0f2fe' },
        { name: 'Trăm', color: '#0d9488', bg: '#ccfbf1' },
        { name: 'Chục', color: '#16a34a', bg: '#dcfce7' },
        { name: 'Đ.vị', color: '#ea580c', bg: '#ffedd5' },
      ]
    } else {
      val = Math.round(100 + u * 899)
      cols = [
        { name: 'Trăm', color: '#0284c7', bg: '#e0f2fe' },
        { name: 'Chục', color: '#16a34a', bg: '#dcfce7' },
        { name: 'Đơn vị', color: '#ea580c', bg: '#ffedd5' },
      ]
    }

    k12Title(ctx, w, L('Bàn tính giá trị theo hàng', 'Place Value Abacus', '位值算盘', '位取りそろばん', '자릿값 주판'))
    k12Badge(ctx, w / 2, 42, `Số = ${fmtDot(val)}`, '#0f172a', '#e0f2fe')

    const frameX = 34
    const frameY = 62
    const frameW = w - 68
    const frameH = h - 116
    roundCard(ctx, frameX, frameY, frameW, frameH, '#64748b', '#ffffff', 10)
    k12Line(ctx, frameX, frameY + frameH - 22, frameX + frameW, frameY + frameH - 22, '#475569', 3)

    const n = cols.length
    const s = val.toString().padStart(n, '0')
    const colW = frameW / n
    const beadR = Math.min(8.5, Math.max(5.5, (frameH - 50) / 18.5))
    const beadStep = beadR * 1.92
    const baseY = frameY + frameH - 26

    cols.forEach((col, i) => {
      const cx = frameX + colW * (i + 0.5)
      const digit = Number(s[i] ?? 0)
      k12Line(ctx, cx, frameY + 10, cx, frameY + frameH - 22, '#94a3b8', 2.4)
      for (let b = 0; b < digit; b += 1) {
        const by = baseY - beadR - b * beadStep
        ctx.save()
        ctx.beginPath()
        ctx.ellipse(cx, by, beadR * 1.35, beadR * 0.88, 0, 0, Math.PI * 2)
        ctx.fillStyle = col.color
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.2
        ctx.stroke()
        ctx.restore()
      }
      textAt(ctx, col.name, cx, frameY + frameH - 11, n > 5 ? 9.5 : 10.5, col.color)
      roundCard(ctx, cx - 14, frameY + frameH + 5, 28, 19, col.color, col.bg, 5)
      textAt(ctx, String(digit), cx, frameY + frameH + 14.5, 11.5, col.color)
    })

    const expParts: string[] = []
    for (let i = 0; i < n; i += 1) {
      const d = Number(s[i] ?? 0)
      const mult = Math.pow(10, n - 1 - i)
      if (d > 0 && expParts.length < 4) expParts.push(`${fmtDot(d * mult)}`)
    }
    if (n <= 4) {
      k12Sub(ctx, w, h, L(expParts.join(' + '), expParts.join(' + '), expParts.join(' + '), expParts.join(' + '), expParts.join(' + ')))
    } else {
      k12Sub(ctx, w, h, L(`Hàng cao nhất: ${s[0]} × 1.000.000`, `Leading: ${s[0]} × 1,000,000`, `最高位: ${s[0]} × 100万`, `最高位: ${s[0]} × 100万`, `최고 자리: ${s[0]} × 100만`))
    }
  },
)

// 2. ten-frame-grid100
const TEN_FRAME_GRID100 = registerDualSliderFigure(
  {
    id: 'ten-frame-grid100',
    subject: 'math',
    label: L('Khung 10 & Bảng 100', 'Ten-Frame & 100 Grid', '十格阵与百数表', '10フレーム・100マス', '10칸 틀·100칸 표'),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['p12', 'p3'],
    variants: [
      V('ten-frame', 'Khung 10 (a+b=10)', 'Ten-Frame', '十格阵', '10フレーム', '10칸 틀', ['p12']),
      V('grid-100', 'Bảng 100 bội số', '100-Grid Multiples', '百数表倍数', '100マス倍数', '100칸 배수', ['p12', 'p3']),
      V('times-table', 'Mảng nhân m × n', 'Array m × n', '乘法阵列', 'かけ算アレイ', '곱셈 배열', ['p3']),
    ],
  },
  (ctx, w, h, p, _t, v0, v1) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'ten-frame'

    if (v === 'grid-100') {
      const k = clamp(Math.round(2 + v0 * 8), 2, 10)
      k12Title(ctx, w, L(`Bảng 100 — Tô màu bội số của ${k}`, `100-Grid — Multiples of ${k}`, `百数表 — ${k}的倍数`, `100マス — ${k}の倍数`, `100칸 표 — ${k}의 배수`))
      const gridSize = Math.min(w - 140, h - 78)
      const cell = gridSize / 10
      const gx = 38
      const gy = 34
      let count = 0
      for (let r = 0; r < 10; r += 1) {
        for (let c = 0; c < 10; c += 1) {
          const num = r * 10 + c + 1
          const isMult = num % k === 0
          if (isMult) count += 1
          ctx.save()
          ctx.fillStyle = isMult ? '#dbeafe' : '#ffffff'
          ctx.strokeStyle = isMult ? '#2563eb' : '#cbd5e1'
          ctx.lineWidth = isMult ? 1.2 : 0.7
          ctx.fillRect(gx + c * cell, gy + r * cell, cell, cell)
          ctx.strokeRect(gx + c * cell, gy + r * cell, cell, cell)
          ctx.restore()
          textAt(ctx, String(num), gx + (c + 0.5) * cell, gy + (r + 0.5) * cell, 8.2, isMult ? '#1d4ed8' : '#64748b')
        }
      }
      const rx = gx + gridSize + 20
      roundCard(ctx, rx, 56, w - rx - 22, 118, '#2563eb', '#eff6ff', 10)
      textAt(ctx, `Bước nhảy`, (rx + w - 22) / 2, 78, 10.5, INK.muted)
      textAt(ctx, `+${k}`, (rx + w - 22) / 2, 104, 24, '#1d4ed8')
      textAt(ctx, `Có ${count} bội số`, (rx + w - 22) / 2, 134, 11, '#0f172a')
      textAt(ctx, `từ 1 đến 100`, (rx + w - 22) / 2, 152, 10, INK.muted)
      return
    }

    if (v === 'times-table') {
      const m = clamp(Math.round(1 + v0 * 8), 1, 9)
      const n = clamp(Math.round(1 + v1 * 8), 1, 9)
      k12Title(ctx, w, L(`Mảng nhân: ${m} hàng × ${n} cột = ${m * n}`, `Array: ${m} × ${n} = ${m * n}`, `阵列: ${m} × ${n} = ${m * n}`, `配列: ${m} × ${n} = ${m * n}`, `배열: ${m} × ${n} = ${m * n}`))
      const maxW = 240
      const maxH = 152
      const cell = Math.min(maxW / n, maxH / m, 24)
      const ox = 48 + (maxW - cell * n) / 2
      const oy = 42 + (maxH - cell * m) / 2
      for (let r = 0; r < m; r += 1) {
        for (let c = 0; c < n; c += 1) {
          circle(ctx, ox + (c + 0.5) * cell, oy + (r + 0.5) * cell, Math.max(2, cell * 0.36), '#0284c7', r % 2 === 0 ? '#38bdf8' : '#7dd3fc', 1.2)
        }
      }
      textAt(ctx, `${m} hàng`, ox - 24, oy + (m * cell) / 2, 10.5, '#0369a1')
      textAt(ctx, `${n} cột`, ox + (n * cell) / 2, oy + m * cell + 14, 10.5, '#0369a1')
      roundCard(ctx, w - 134, 68, 108, 96, '#f59e0b', '#fffbeb', 10)
      textAt(ctx, `${m} × ${n}`, w - 80, 96, 20, '#b45309')
      k12Line(ctx, w - 114, 114, w - 46, 114, '#fcd34d', 1.5)
      textAt(ctx, `= ${m * n}`, w - 80, 138, 22, '#0f172a')
      return
    }

    // ten-frame
    const a = clamp(Math.round(v0 * 10), 0, 10)
    const b = 10 - a
    k12Title(ctx, w, L('Khung 10 — Ghép đôi tạo thành 10', 'Ten-Frame — Make 10', '十格阵 — 凑十法', '10フレーム — 10をつくる', '10칸 틀 — 10 만들기'))
    const cols = 5
    const rows = 2
    const cw = 58
    const ch = 58
    const gx = (w - cols * cw) / 2
    const gy = 54
    roundCard(ctx, gx - 6, gy - 6, cols * cw + 12, rows * ch + 12, '#334155', '#ffffff', 10)
    for (let i = 0; i < 10; i += 1) {
      const r = Math.floor(i / cols)
      const c = i % cols
      const x = gx + c * cw
      const y = gy + r * ch
      ctx.save()
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 1.4
      ctx.strokeRect(x, y, cw, ch)
      ctx.restore()
      const isA = i < a
      circle(ctx, x + cw / 2, y + ch / 2, 19, isA ? '#dc2626' : '#0284c7', isA ? '#f87171' : '#38bdf8', 1.8)
      textAt(ctx, String(i + 1), x + cw / 2, y + ch / 2, 11, '#ffffff')
    }
    k12Badge(ctx, w / 2 - 70, 194, `Đỏ: ${a}`, '#dc2626', '#fee2e2')
    k12Badge(ctx, w / 2 + 70, 194, `Xanh: ${b}`, '#0284c7', '#e0f2fe')
    k12Sub(ctx, w, h, L(`${a} + ${b} = 10`, `${a} + ${b} = 10`, `${a} + ${b} = 10`, `${a} + ${b} = 10`, `${a} + ${b} = 10`))
  },
  false,
  (p) => {
    const v = p.variant ?? 'ten-frame'
    if (v === 'grid-100') return ['Bội số k', '—']
    if (v === 'times-table') return ['Hàng m', 'Cột n']
    return ['Số chấm đỏ (a)', '—']
  },
  [0.6, 0.5],
)

// 3. balance-mass-money
const BALANCE_MASS_MONEY = registerDualSliderFigure(
  {
    id: 'balance-mass-money',
    subject: 'math',
    label: L('Cân khối lượng & Tiền Việt', 'Balance Scale & VND Money', '天平与越南盾', '天秤とベトナムドン', '양팔저울과 베트남 돈'),
    w: 440,
    h: 250,
    fields: ['variant'],
    grades: ['p12', 'p3'],
    variants: [
      V('mass-kg', 'Cân g / kg', 'Mass Balance (g/kg)', '质量天平', '質量天秤', '질량 저울', ['p12', 'p3']),
      V('vn-money', 'Tiền Việt Nam', 'VND Banknotes', '越南盾组合', 'ベトナム紙幣', '베트남 화폐', ['p12', 'p3']),
    ],
  },
  (ctx, w, h, p, _t, v0, v1) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'mass-kg'

    if (v === 'vn-money') {
      const target = Math.round((1 + Math.round(v0 * 19)) * 5000)
      k12Title(ctx, w, L('Đổi & ghép tiền Việt Nam (VNĐ)', 'VND Banknote Combinations', '越南盾组合', 'ベトナム紙幣の組み合わせ', '베트남 지폐 조합'))
      k12Badge(ctx, w / 2, 42, `Mục tiêu: ${fmtDot(target)} đ`, '#047857', '#d1fae5')

      const denoms = [
        { val: 50000, label: '50.000đ', color: '#be123c', bg: '#ffe4e6' },
        { val: 20000, label: '20.000đ', color: '#0369a1', bg: '#e0f2fe' },
        { val: 10000, label: '10.000đ', color: '#a16207', bg: '#fef3c7' },
        { val: 5000, label: '5.000đ', color: '#4338ca', bg: '#e0e7ff' },
      ]
      let rem = target
      let y = 66
      let totalNotes = 0
      denoms.forEach((d) => {
        const cnt = Math.floor(rem / d.val)
        rem -= cnt * d.val
        totalNotes += cnt
        textAt(ctx, d.label, 58, y + 14, 11, d.color)
        if (cnt === 0) {
          textAt(ctx, '0 tờ', 132, y + 14, 10.5, '#94a3b8')
        } else {
          const drawCnt = Math.min(cnt, 4)
          for (let i = 0; i < drawCnt; i += 1) {
            roundCard(ctx, 110 + i * 62, y, 56, 26, d.color, d.bg, 5)
            textAt(ctx, `${d.val / 1000}k`, 110 + i * 62 + 28, y + 13, 10, d.color)
          }
          if (cnt > 4) textAt(ctx, `×${cnt}`, 110 + 4 * 62 + 12, y + 13, 10.5, d.color)
        }
        y += 34
      })
      k12Sub(ctx, w, h, L(`Cần ít nhất ${totalNotes} tờ tiền`, `Minimum ${totalNotes} banknotes`, `最少 ${totalNotes} 张纸币`, `最少 ${totalNotes} 枚`, `최소 ${totalNotes}장`))
      return
    }

    // mass-kg
    const leftKg = Number((0.5 + Math.round(v0 * 9) * 0.5).toFixed(1))
    const rightKg = Number((0.5 + Math.round(v1 * 9) * 0.5).toFixed(1))
    k12Title(ctx, w, L('Cân hai đĩa so sánh khối lượng', 'Two-Pan Balance Scale', '双盘天平比较质量', '両皿天秤', '양팔저울 무게 비교'))
    const cx = w / 2
    const pivotY = 98
    const beamHalf = 118
    const tilt = clamp((rightKg - leftKg) * 0.08, -0.26, 0.26)
    const lx = cx - Math.cos(tilt) * beamHalf
    const ly = pivotY - Math.sin(tilt) * beamHalf
    const rx = cx + Math.cos(tilt) * beamHalf
    const ry = pivotY + Math.sin(tilt) * beamHalf

    // Stand
    drawPoly(ctx, [[cx - 28, 198], [cx + 28, 198], [cx + 8, pivotY], [cx - 8, pivotY]], '#475569', '#cbd5e1', 1.6)
    k12Line(ctx, lx, ly, rx, ry, '#1e293b', 4.5)
    circle(ctx, cx, pivotY, 6, '#1e293b', '#f59e0b', 1.6)

    // Left pan
    k12Line(ctx, lx, ly, lx - 34, ly + 52, '#64748b', 1.4)
    k12Line(ctx, lx, ly, lx + 34, ly + 52, '#64748b', 1.4)
    roundCard(ctx, lx - 40, ly + 50, 80, 10, '#334155', '#94a3b8', 4)
    const lw = Math.round(28 + leftKg * 5.5)
    const lh = Math.round(22 + leftKg * 4.5)
    roundCard(ctx, lx - lw / 2, ly + 50 - lh, lw, lh, '#0284c7', '#bae6fd', 6)
    textAt(ctx, `${leftKg} kg`, lx, ly + 50 - lh / 2, 10.5, '#0c4a6e')

    // Right pan
    k12Line(ctx, rx, ry, rx - 34, ry + 52, '#64748b', 1.4)
    k12Line(ctx, rx, ry, rx + 34, ry + 52, '#64748b', 1.4)
    roundCard(ctx, rx - 40, ry + 50, 80, 10, '#334155', '#94a3b8', 4)
    const rw = Math.round(28 + rightKg * 5.5)
    const rh = Math.round(22 + rightKg * 4.5)
    roundCard(ctx, rx - rw / 2, ry + 50 - rh, rw, rh, '#d97706', '#fde68a', 6)
    textAt(ctx, `${rightKg} kg`, rx, ry + 50 - rh / 2, 10.5, '#78350f')

    const cmp = leftKg > rightKg ? '>' : leftKg < rightKg ? '<' : '='
    k12Badge(ctx, cx, 50, `${leftKg} kg  ${cmp}  ${rightKg} kg  (${Math.round(leftKg * 1000)}g / ${Math.round(rightKg * 1000)}g)`, '#0f172a', '#f1f5f9')
    k12Sub(ctx, w, h, L(
      leftKg === rightKg ? 'Cân thăng bằng!' : leftKg > rightKg ? 'Đĩa trái nặng hơn' : 'Đĩa phải nặng hơn',
      leftKg === rightKg ? 'Balanced!' : leftKg > rightKg ? 'Left pan is heavier' : 'Right pan is heavier',
      leftKg === rightKg ? '天平平衡！' : leftKg > rightKg ? '左盘更重' : '右盘更重',
      leftKg === rightKg ? 'つり合っています！' : leftKg > rightKg ? '左が重い' : '右が重い',
      leftKg === rightKg ? '평형입니다!' : leftKg > rightKg ? '왼쪽이 무겁습니다' : '오른쪽이 무겁습니다',
    ))
  },
  false,
  (p) => (p.variant === 'vn-money' ? ['Số tiền mục tiêu', '—'] : ['Đĩa trái (kg)', 'Đĩa phải (kg)']),
  [0.4, 0.4],
)

// 4. tangram-area-grid
const TANGRAM_AREA_GRID = registerDualSliderFigure(
  {
    id: 'tangram-area-grid',
    subject: 'math',
    label: L('Chu vi, diện tích, góc & Tangram', 'Area Grid, Angles & Tangram', '面积网格·角·七巧板', '面積マス・角・タングラム', '넓이 모눈·각·칠교판'),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['p3', 'p45'],
    variants: [
      V('area-grid', 'Lưới ô vuông S & P', 'Area & Perimeter Grid', '面积周长网格', '面積と周囲', '넓이와 둘레', ['p3', 'p45']),
      V('angles', 'Thước đo góc', 'Angle Gauge', '量角器', '分度器と角', '각도기', ['p45']),
      V('tangram', 'Tangram 7 mảnh', '7-Piece Tangram', '七巧板', 'タングラム7片', '칠교판 7조각', ['p3', 'p45']),
    ],
  },
  (ctx, w, h, p, _t, v0, v1) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'area-grid'

    if (v === 'angles') {
      const deg = Math.round(v0 * 180)
      const cx = w / 2
      const cy = 176
      const r = 104
      k12Title(ctx, w, L('Phân loại góc: Nhọn — Vuông — Tù — Bẹt', 'Angle Types: Acute, Right, Obtuse, Straight', '角的分类', '角の分類', '각의 분류'))
      // Protractor arc
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, r, Math.PI, 0, false)
      ctx.closePath()
      ctx.fillStyle = '#eff6ff'
      ctx.fill()
      ctx.strokeStyle = '#3b82f6'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()
      for (let a = 0; a <= 180; a += 30) {
        const rad = (-a * Math.PI) / 180
        k12Line(ctx, cx + Math.cos(rad) * (r - 10), cy + Math.sin(rad) * (r - 10), cx + Math.cos(rad) * r, cy + Math.sin(rad) * r, '#64748b', 1.2)
        textAt(ctx, `${a}°`, cx + Math.cos(rad) * (r + 16), cy + Math.sin(rad) * (r + 16), 9.5, '#475569')
      }
      // Wedge fill
      const rad = (-deg * Math.PI) / 180
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, 46, 0, rad, true)
      ctx.closePath()
      ctx.fillStyle = deg === 90 ? '#bbf7d0' : deg < 90 ? '#fef08a' : deg < 180 ? '#fed7aa' : '#fbcfe8'
      ctx.fill()
      ctx.restore()
      drawArrow(ctx, cx, cy, cx + r, cy, '#0f172a', 2.4, 7)
      drawArrow(ctx, cx, cy, cx + Math.cos(rad) * r, cy + Math.sin(rad) * r, '#dc2626', 2.6, 8)
      circle(ctx, cx, cy, 4.5, '#0f172a', '#ffffff', 1.8)
      const kind =
        deg === 0 ? 'Góc không (0°)' :
        deg < 90 ? 'Góc nhọn (< 90°)' :
        deg === 90 ? 'Góc vuông (= 90°)' :
        deg < 180 ? 'Góc tù (90° < α < 180°)' :
        'Góc bẹt (= 180°)'
      k12Badge(ctx, cx, 42, `${deg}° — ${kind}`, '#b91c1c', '#fef2f2')
      return
    }

    if (v === 'tangram') {
      k12Title(ctx, w, L('Hình Tangram 7 mảnh ghép kinh điển', 'Classic 7-Piece Tangram', '经典七巧板', 'タングラム 7つのピース', '전통 칠교판 7조각'))
      const spread = v0 * 14
      const s = 128
      const ox = (w - s) / 2
      const oy = 52
      const pieces: Array<{ pts: Array<[number, number]>; fill: string; dx: number; dy: number }> = [
        { pts: [[0, 0], [1, 0], [0.5, 0.5]], fill: '#ef4444', dx: 0, dy: -1 },
        { pts: [[0, 0], [0.5, 0.5], [0, 1]], fill: '#f59e0b', dx: -1, dy: 0 },
        { pts: [[1, 0], [1, 0.5], [0.75, 0.25]], fill: '#10b981', dx: 1, dy: -0.7 },
        { pts: [[0.5, 0.5], [0.75, 0.25], [1, 0.5], [0.75, 0.75]], fill: '#3b82f6', dx: 0.5, dy: 0 },
        { pts: [[0.5, 0.5], [0.75, 0.75], [0.25, 0.75]], fill: '#8b5cf6', dx: 0, dy: 0.7 },
        { pts: [[0, 1], [0.25, 0.75], [0.75, 0.75], [0.5, 1]], fill: '#ec4899', dx: -0.4, dy: 1 },
        { pts: [[1, 0.5], [1, 1], [0.5, 1]], fill: '#06b6d4', dx: 0.9, dy: 0.9 },
      ]
      pieces.forEach((pc) => {
        const mapped: Array<[number, number]> = pc.pts.map(([px, py]) => [
          ox + px * s + pc.dx * spread,
          oy + py * s + pc.dy * spread,
        ])
        drawPoly(ctx, mapped, '#1e293b', pc.fill, 1.5)
      })
      k12Sub(ctx, w, h, L('5 tam giác + 1 hình vuông + 1 hình bình hành', '5 triangles + 1 square + 1 parallelogram', '5个三角形+1正方形+1平行四边形', '三角5・正方形1・平行四辺形1', '삼각형 5 + 정사각형 1 + 평행사변형 1'))
      return
    }

    // area-grid
    const a = clamp(Math.round(3 + v0 * 5), 3, 8)
    const b = clamp(Math.round(2 + v1 * 3), 2, 5)
    k12Title(ctx, w, L('Lưới ô vuông đơn vị — Chu vi & Diện tích', 'Unit Grid — Perimeter & Area', '单位网格 — 周长与面积', '単位マス — 周囲と面積', '단위 모눈 — 둘레와 넓이'))
    const cell = 24
    const cols = 10
    const rows = 6
    const gx = 32
    const gy = 40
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.save()
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = '#e2e8f0'
        ctx.lineWidth = 0.8
        ctx.fillRect(gx + c * cell, gy + r * cell, cell, cell)
        ctx.strokeRect(gx + c * cell, gy + r * cell, cell, cell)
        ctx.restore()
      }
    }
    const rx = gx + cell
    const ry = gy + cell * 0.5
    roundCard(ctx, rx, ry, a * cell, b * cell, '#2563eb', 'rgba(59,130,246,0.28)', 2)
    textAt(ctx, `${a} cm`, rx + (a * cell) / 2, ry - 9, 10.5, '#1d4ed8')
    textAt(ctx, `${b} cm`, rx - 18, ry + (b * cell) / 2, 10.5, '#1d4ed8')
    textAt(ctx, `${a * b} ô`, rx + (a * cell) / 2, ry + (b * cell) / 2, 12, '#1e3a8a')

    const infoX = gx + cols * cell + 16
    roundCard(ctx, infoX, 46, w - infoX - 20, 128, '#0284c7', '#eff6ff', 10)
    const cxI = (infoX + w - 20) / 2
    textAt(ctx, 'Chu vi (P)', cxI, 68, 10.5, INK.muted)
    textAt(ctx, `${(a + b) * 2} cm`, cxI, 88, 16, '#0369a1')
    k12Line(ctx, infoX + 12, 106, w - 32, 106, '#bae6fd', 1.2)
    textAt(ctx, 'Diện tích (S)', cxI, 124, 10.5, INK.muted)
    textAt(ctx, `${a * b} cm²`, cxI, 146, 17, '#1d4ed8')
    k12Sub(ctx, w, h, L(`P = (${a} + ${b}) × 2 = ${(a + b) * 2} cm   |   S = ${a} × ${b} = ${a * b} cm²`, `P = (${a}+${b})×2 = ${(a + b) * 2} | S = ${a}×${b} = ${a * b}`, `P = ${(a + b) * 2} | S = ${a * b}`, `P = ${(a + b) * 2} | S = ${a * b}`, `P = ${(a + b) * 2} | S = ${a * b}`))
  },
  false,
  (p) => {
    const v = p.variant ?? 'area-grid'
    if (v === 'angles') return ['Góc α (0°–180°)', '—']
    if (v === 'tangram') return ['Độ tách mảnh', '—']
    return ['Chiều dài (a)', 'Chiều rộng (b)']
  },
  [0.6, 0.45],
)

// 5. motion-word-lab
const MOTION_WORD_LAB = registerSliderFigure(
  {
    id: 'motion-word-lab',
    subject: 'math',
    label: L('Bài toán chuyển động (v, t, s)', 'Motion Word Problems', '行程问题', '速さの問題', '속력·시간·거리'),
    w: 460,
    h: 240,
    fields: ['variant'],
    grades: ['p45'],
    variants: [
      V('meet', 'Đi ngược chiều gặp nhau', 'Opposite Direction (Meet)', '相向相遇', '出会い', '마주 보고 만남'),
      V('chase', 'Đi cùng chiều đuổi kịp', 'Same Direction (Chase)', '同向追及', '追いかけ', '같은 방향 추격'),
      V('river', 'Thuyền xuôi / ngược dòng', 'Boat Current (River)', '流水行船', '川の流れと船', '유속과 배'),
    ],
  },
  (ctx, w, h, p, time) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'meet'
    const speed = 0.25 + clamp(t0(p.tune), 0, 1) * 0.9
    const u = posMod(time * 0.28 * speed, 1)
    const ax = 48
    const bx = w - 48
    const roadY = 128

    if (v === 'river') {
      k12Title(ctx, w, L('Thuyền xuôi dòng & ngược dòng', 'Boat Downstream & Upstream', '顺水与逆水行船', '川下りと川上り', '하류·상류 배의 이동'))
      const s = 120
      const vBoat = 25
      const vCur = 5
      roundCard(ctx, 32, 62, w - 64, 108, '#0284c7', '#e0f2fe', 12)
      for (let i = 0; i < 6; i += 1) {
        const wx = 44 + posMod(time * 40 + i * 70, w - 108)
        drawArrow(ctx, wx, 116, wx + 28, 116, '#38bdf8', 1.8, 6)
      }
      textAt(ctx, `Dòng nước: ${vCur} km/h →`, w / 2, 116, 10, '#0369a1')
      const xDown = 56 + u * (w - 112)
      const xUp = w - 56 - u * (w - 112)
      drawPoly(ctx, [[xDown - 18, 86], [xDown + 18, 86], [xDown + 12, 98], [xDown - 12, 98]], '#15803d', '#4ade80', 1.5)
      textAt(ctx, `Xuôi: ${vBoat + vCur} km/h`, xDown, 75, 10, '#14532d')
      drawPoly(ctx, [[xUp - 18, 142], [xUp + 18, 142], [xUp + 12, 154], [xUp - 12, 154]], '#b91c1c', '#f87171', 1.5)
      textAt(ctx, `Ngược: ${vBoat - vCur} km/h`, xUp, 132, 10, '#7f1d1d')
      k12Sub(ctx, w, h, L(`s = ${s} km  |  Xuôi: ${vBoat + vCur} km/h (${s / (vBoat + vCur)} h)  |  Ngược: ${vBoat - vCur} km/h (${s / (vBoat - vCur)} h)`, `s = 120 km | Down: 30 km/h | Up: 20 km/h`, `s=120km | 顺30 | 逆20`, `s=120km | 下り30 | 上り20`, `s=120km | 하류30 | 상류20`))
      return
    }

    if (v === 'chase') {
      k12Title(ctx, w, L('Chuyển động cùng chiều đuổi kịp', 'Same Direction Chase', '同向追及问题', '追いかけ問題', '같은 방향 추격'))
      const v1 = 60
      const v2 = 40
      const d = 40
      const tMeet = d / (v1 - v2)
      k12Line(ctx, ax, roadY, bx, roadY, '#475569', 3.5)
      circle(ctx, ax, roadY, 5, '#0f172a', '#2563eb', 1.5)
      circle(ctx, ax + 110, roadY, 5, '#0f172a', '#ea580c', 1.5)
      textAt(ctx, 'A', ax, roadY + 18, 11, '#1d4ed8')
      textAt(ctx, 'B', ax + 110, roadY + 18, 11, '#c2410c')
      const frac = u * tMeet
      const x1 = ax + (frac / tMeet) * (bx - ax - 24)
      const x2 = ax + 110 + (frac / tMeet) * (bx - ax - 134)
      roundCard(ctx, x1 - 16, roadY - 28, 32, 20, '#1d4ed8', '#60a5fa', 5)
      textAt(ctx, `${v1}`, x1, roadY - 18, 9.5, '#ffffff')
      drawArrow(ctx, x1 + 18, roadY - 18, x1 + 36, roadY - 18, '#1d4ed8', 1.8, 6)
      roundCard(ctx, x2 - 16, roadY - 54, 32, 20, '#c2410c', '#fb923c', 5)
      textAt(ctx, `${v2}`, x2, roadY - 44, 9.5, '#ffffff')
      drawArrow(ctx, x2 + 18, roadY - 44, x2 + 34, roadY - 44, '#c2410c', 1.8, 6)
      k12Badge(ctx, w / 2, 48, `t = s / (v₁ − v₂) = ${d} / (${v1} − ${v2}) = ${tMeet} giờ`, '#1e3a8a', '#dbeafe')
      k12Sub(ctx, w, h, L(`Đang chạy: t = ${frac.toFixed(1)} h`, `Elapsed: t = ${frac.toFixed(1)} h`, `已用时: ${frac.toFixed(1)} h`, `経過: ${frac.toFixed(1)} h`, `경과: ${frac.toFixed(1)} h`))
      return
    }

    // meet
    k12Title(ctx, w, L('Chuyển động ngược chiều gặp nhau', 'Opposite Direction Meeting', '相向相遇问题', '出会い問題', '마주 보고 만남'))
    const v1 = 50
    const v2 = 30
    const s = 160
    const tMeet = s / (v1 + v2)
    k12Line(ctx, ax, roadY, bx, roadY, '#475569', 3.5)
    circle(ctx, ax, roadY, 5, '#0f172a', '#2563eb', 1.5)
    circle(ctx, bx, roadY, 5, '#0f172a', '#dc2626', 1.5)
    textAt(ctx, 'A', ax, roadY + 18, 11, '#1d4ed8')
    textAt(ctx, 'B', bx, roadY + 18, 11, '#dc2626')
    const meetX = ax + (v1 / (v1 + v2)) * (bx - ax)
    k12Line(ctx, meetX, roadY - 38, meetX, roadY + 8, '#16a34a', 1.6, true)
    textAt(ctx, 'Gặp nhau', meetX, roadY + 19, 10, '#15803d')
    const x1 = ax + u * (meetX - ax)
    const x2 = bx - u * (bx - meetX)
    roundCard(ctx, x1 - 16, roadY - 28, 32, 20, '#1d4ed8', '#60a5fa', 5)
    textAt(ctx, `${v1}`, x1, roadY - 18, 9.5, '#ffffff')
    drawArrow(ctx, x1 + 18, roadY - 18, x1 + 36, roadY - 18, '#1d4ed8', 1.8, 6)
    roundCard(ctx, x2 - 16, roadY - 28, 32, 20, '#b91c1c', '#f87171', 5)
    textAt(ctx, `${v2}`, x2, roadY - 18, 9.5, '#ffffff')
    drawArrow(ctx, x2 - 18, roadY - 18, x2 - 36, roadY - 18, '#b91c1c', 1.8, 6)
    k12Badge(ctx, w / 2, 48, `t = s / (v₁ + v₂) = ${s} / (${v1} + ${v2}) = ${tMeet} giờ`, '#14532d', '#dcfce7')
    k12Sub(ctx, w, h, L(`Đang chạy: t = ${(u * tMeet).toFixed(1)} h  |  s = ${s} km`, `Elapsed: ${(u * tMeet).toFixed(1)} h | s = 160 km`, `已用时: ${(u * tMeet).toFixed(1)} h`, `経過: ${(u * tMeet).toFixed(1)} h`, `경과: ${(u * tMeet).toFixed(1)} h`))
  },
  true,
)

// 6. pie-pictogram-primary
const PIE_PICTOGRAM_PRIMARY = registerSliderFigure(
  {
    id: 'pie-pictogram-primary',
    subject: 'math',
    label: L('Biểu đồ quạt tròn & Biểu đồ tranh', 'Pie Chart & Pictogram', '扇形图与象形图', '円グラフ・絵グラフ', '원그래프·그림그래프'),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['p45'],
    variants: [
      V('pie', 'Biểu đồ hình quạt tròn', 'Percentage Pie Chart', '扇形百分比图', '円グラフ', '원그래프'),
      V('pictogram', 'Biểu đồ tranh', 'Pictogram Table', '象形统计图', '絵グラフ', '그림그래프'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'pie'
    const u = clamp(t0(p.tune), 0, 1)

    if (v === 'pictogram') {
      k12Title(ctx, w, L('Biểu đồ tranh — Mỗi ★ = 10 cuốn sách', 'Pictogram — Each ★ = 10 books', '象形图 — 每★=10本书', '絵グラフ — ★1つ=10冊', '그림그래프 — ★1개=10권'))
      const shift = Math.round(u * 4)
      const rows = [
        { name: 'Lớp 4A', stars: 3 + (shift % 3), color: '#2563eb' },
        { name: 'Lớp 4B', stars: 5 - (shift % 2), color: '#16a34a' },
        { name: 'Lớp 4C', stars: 2 + ((shift + 1) % 4), color: '#ea580c' },
        { name: 'Lớp 4D', stars: 4 + (shift % 2), color: '#7c3aed' },
      ]
      let y = 56
      rows.forEach((row) => {
        roundCard(ctx, 28, y, w - 56, 32, '#cbd5e1', '#ffffff', 6)
        textAt(ctx, row.name, 66, y + 16, 11, '#0f172a')
        k12Line(ctx, 102, y, 102, y + 32, '#cbd5e1', 1.2)
        for (let i = 0; i < row.stars; i += 1) {
          textAt(ctx, '★', 124 + i * 32, y + 16, 18, row.color)
        }
        textAt(ctx, `${row.stars * 10}`, w - 52, y + 16, 11, row.color)
        y += 38
      })
      const total = rows.reduce((acc, r) => acc + r.stars * 10, 0)
      k12Sub(ctx, w, h, L(`Tổng số sách quyên góp: ${total} cuốn`, `Total books: ${total}`, `总计: ${total} 本`, `合計: ${total} 冊`, `합계: ${total}권`))
      return
    }

    // pie
    const a = Math.round(25 + u * 35)
    const b = Math.round(30 - u * 10)
    const c = 100 - a - b
    const items = [
      { label: 'Bóng đá', pct: a, color: '#2563eb' },
      { label: 'Cầu lông', pct: b, color: '#16a34a' },
      { label: 'Bơi lội', pct: c, color: '#f59e0b' },
    ]
    k12Title(ctx, w, L('Biểu đồ hình quạt tròn (%) — Môn thể thao', 'Percentage Pie Chart — Sports', '扇形百分比图', '円グラフ（割合）', '원그래프 (%)'))
    const cx = 148
    const cy = 128
    const r = 74
    let start = -Math.PI / 2
    items.forEach((it) => {
      const slice = (it.pct / 100) * Math.PI * 2
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, r, start, start + slice)
      ctx.closePath()
      ctx.fillStyle = it.color
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
      const mid = start + slice / 2
      if (it.pct >= 10) {
        textAt(ctx, `${it.pct}%`, cx + Math.cos(mid) * (r * 0.62), cy + Math.sin(mid) * (r * 0.62), 11.5, '#ffffff')
      }
      start += slice
    })
    let ly = 78
    items.forEach((it) => {
      roundCard(ctx, 256, ly - 10, 148, 28, it.color, '#ffffff', 6)
      circle(ctx, 272, ly + 4, 6, it.color, it.color, 1)
      textAt(ctx, `${it.label}: ${it.pct}%`, 338, ly + 4, 11, '#0f172a')
      ly += 38
    })
    k12Sub(ctx, w, h, L(`Tổng tỉ lệ: ${a}% + ${b}% + ${c}% = 100%`, `Total: ${a}% + ${b}% + ${c}% = 100%`, `总计 100%`, `合計 100%`, `합계 100%`))
  },
)

// 7. compass-sun-shadow
const COMPASS_SUN_SHADOW = registerSliderFigure(
  {
    id: 'compass-sun-shadow',
    subject: 'physics',
    label: L('La bàn & Bóng cọc theo Mặt Trời', 'Compass & Sun Shadow', '指南针与日影', '方位磁針と太陽の影', '나침반과 태양 그림자'),
    w: 440,
    h: 250,
    fields: ['variant'],
    grades: ['p3'],
    variants: [
      V('shadow', 'Bóng cọc theo giờ', 'Sun Arc & Pole Shadow', '日影变化', '太陽と棒の影', '해와 막대 그림자'),
      V('compass8', 'La bàn 8 hướng', '8-Point Compass Rose', '八方位罗盘', '8方位コンパス', '8방위 나침반'),
    ],
  },
  (ctx, w, h, p, time) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'shadow'

    if (v === 'compass8') {
      const ang = t0(p.tune) * Math.PI * 2 + Math.sin(time * 1.4) * 0.03
      const cx = w / 2
      const cy = 122
      const r = 74
      k12Title(ctx, w, L('La bàn 8 hướng (Đông, Tây, Nam, Bắc)', '8-Point Compass Rose', '八方位罗盘', '8方位コンパス', '8방위 나침반'))
      circle(ctx, cx, cy, r, '#334155', '#ffffff', 2.4)
      circle(ctx, cx, cy, r - 8, '#cbd5e1', '#f8fafc', 1)
      const dirs = [
        ['B', 0], ['ĐB', 45], ['Đ', 90], ['ĐN', 135],
        ['N', 180], ['TN', 225], ['T', 270], ['TB', 315],
      ] as const
      dirs.forEach(([name, deg]) => {
        const rad = ((deg - 90) * Math.PI) / 180
        k12Line(ctx, cx + Math.cos(rad) * (r - 12), cy + Math.sin(rad) * (r - 12), cx + Math.cos(rad) * (r - 4), cy + Math.sin(rad) * (r - 4), '#64748b', 1.5)
        textAt(ctx, name, cx + Math.cos(rad) * (r + 14), cy + Math.sin(rad) * (r + 14), deg % 90 === 0 ? 12 : 9.5, name === 'B' ? '#dc2626' : '#0f172a')
      })
      const nx = cx + Math.cos(ang - Math.PI / 2) * 52
      const ny = cy + Math.sin(ang - Math.PI / 2) * 52
      const sx = cx - Math.cos(ang - Math.PI / 2) * 52
      const sy = cy - Math.sin(ang - Math.PI / 2) * 52
      drawPoly(ctx, [[nx, ny], [cx - 7 * Math.sin(ang - Math.PI / 2), cy + 7 * Math.cos(ang - Math.PI / 2)], [cx + 7 * Math.sin(ang - Math.PI / 2), cy - 7 * Math.cos(ang - Math.PI / 2)]], '#991b1b', '#ef4444', 1.2)
      drawPoly(ctx, [[sx, sy], [cx - 7 * Math.sin(ang - Math.PI / 2), cy + 7 * Math.cos(ang - Math.PI / 2)], [cx + 7 * Math.sin(ang - Math.PI / 2), cy - 7 * Math.cos(ang - Math.PI / 2)]], '#1e3a8a', '#3b82f6', 1.2)
      circle(ctx, cx, cy, 4.5, '#0f172a', '#facc15', 1.4)
      const degRead = Math.round(posMod((ang * 180) / Math.PI, 360))
      k12Sub(ctx, w, h, L(`Kim đỏ chỉ hướng Bắc  |  Góc quay: ${degRead}°`, `Red needle points North | ${degRead}°`, `红针指北 | ${degRead}°`, `赤い針は北 | ${degRead}°`, `빨간 바늘은 북쪽 | ${degRead}°`))
      return
    }

    // shadow — strict collinear sun ray optics: Sun → pole tip → shadow tip
    const u = clamp(t0(p.tune), 0, 1)
    const hour = 6 + u * 12
    const cx = w / 2
    const groundY = 178
    const arcR = 96
    const poleH = 44
    const sunAng = (1 - u) * (Math.PI - 0.56) + 0.28 // East (left) -> Noon -> West (right)
    const sunX = cx + Math.cos(sunAng) * arcR
    const sunY = groundY - Math.sin(sunAng) * arcR
    k12Title(ctx, w, L('Bóng của cọc thay đổi theo vị trí Mặt Trời', 'Sun Arc & Pole Shadow', '太阳位置与杆影', '太陽の位置と影の長さ', '태양 위치와 그림자'))
    // Sky arc
    ctx.save()
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = '#f59e0b'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(cx, groundY, arcR, Math.PI, 0, false)
    ctx.stroke()
    ctx.restore()
    // Ground
    roundCard(ctx, 28, groundY, w - 56, 18, '#65a30d', '#dcfce7', 4)
    textAt(ctx, 'Đông (Sáng)', 68, groundY + 9, 9.5, '#166534')
    textAt(ctx, 'Tây (Chiều)', w - 68, groundY + 9, 9.5, '#166534')
    // Sun
    circle(ctx, sunX, sunY, 14, '#ea580c', '#fde047', 2)
    // Pole
    k12Line(ctx, cx, groundY, cx, groundY - poleH, '#475569', 5)
    // Exact shadow projection through pole tip (sunX, sunY) -> (cx, groundY - poleH) -> (shadowTipX, groundY)
    const shadowTipX = clamp(cx + poleH * ((cx - sunX) / Math.max(14, groundY - sunY)), 34, w - 34)
    k12Line(ctx, cx, groundY + 2, shadowTipX, groundY + 2, '#1e293b', 5.5)
    // Collinear sun ray dashed passing straight through pole tip
    k12Line(ctx, sunX, sunY, cx, groundY - poleH, '#f59e0b', 1.3, true)
    k12Line(ctx, cx, groundY - poleH, shadowTipX, groundY, '#f59e0b', 1.3, true)
    const hh = Math.floor(hour)
    const mm = Math.round((hour - hh) * 60)
    const period = hour < 11 ? 'Buổi sáng (bóng về Tây)' : hour <= 13 ? 'Buổi trưa (bóng ngắn nhất)' : 'Buổi chiều (bóng về Đông)'
    k12Badge(ctx, w / 2, 42, `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} — ${period}`, '#92400e', '#fef3c7')
  },
  true,
)

// 8. heat-sound-primary
const HEAT_SOUND_PRIMARY = registerSliderFigure(
  {
    id: 'heat-sound-primary',
    subject: 'physics',
    label: L('Dẫn nhiệt, Nhiệt kế & Âm thanh', 'Heat, Thermometer & Sound', '导热·温度计·声音', '熱伝導・温度計・音', '열전도·온도계·소리'),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['p45'],
    variants: [
      V('heat-spoon', 'Dẫn nhiệt (3 thìa)', 'Conductivity Spoons', '三勺导热', 'スプーンの熱伝導', '숟가락 열전도'),
      V('thermal-liquid', 'Nhiệt kế giãn nở', 'Liquid Thermometer', '液体温度计', '液体温度計', '액체 온도계'),
      V('sound-media', 'Âm truyền qua rắn/lỏng/khí', 'Sound in Media', '声音传播介质', '音の伝わり方', '소리의 전파 매질'),
    ],
  },
  (ctx, w, h, p, time) => {
    if (tinyGuard(ctx, w, h, INK.red)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'heat-spoon'
    const u = clamp(t0(p.tune), 0, 1)

    if (v === 'thermal-liquid') {
      const tempC = Math.round(u * 100)
      k12Title(ctx, w, L('Chất lỏng nở ra khi nóng lên — Nhiệt kế', 'Thermal Expansion — Thermometer', '液体热胀冷缩 — 温度计', '液体の熱膨張 — 温度計', '액체의 열팽창 — 온도계'))
      const bx = 136
      const topY = 44
      const botY = 178
      roundCard(ctx, bx - 10, topY, 20, botY - topY, '#475569', '#f1f5f9', 10)
      const colH = 14 + u * (botY - topY - 26)
      roundCard(ctx, bx - 5, botY - colH, 10, colH + 8, '#dc2626', '#ef4444', 4)
      circle(ctx, bx, botY + 12, 18, '#475569', '#ef4444', 2)
      for (let t = 0; t <= 100; t += 20) {
        const ty = botY - 14 - (t / 100) * (botY - topY - 26)
        k12Line(ctx, bx + 10, ty, bx + 20, ty, '#334155', 1.4)
        textAt(ctx, `${t}°C`, bx + 42, ty, 10, '#334155')
      }
      roundCard(ctx, 224, 62, 198, 114, '#dc2626', '#fef2f2', 10)
      textAt(ctx, 'Nhiệt độ hiện tại', 323, 86, 11, INK.muted)
      textAt(ctx, `${tempC}°C`, 323, 120, 30, '#b91c1c')
      const state = tempC <= 0 ? 'Đóng băng (nước đá)' : tempC >= 100 ? 'Sôi (hơi nước)' : tempC > 60 ? 'Rất nóng' : 'Ấm / Mát'
      textAt(ctx, state, 323, 152, 11, '#7f1d1d')
      return
    }

    if (v === 'sound-media') {
      k12Title(ctx, w, L('Âm thanh truyền nhanh nhất trong chất rắn', 'Sound Speed: Solid > Liquid > Gas', '声速：固 > 液 > 气', '音の速さ：固体 > 液体 > 気体', '소리 속력: 고체 > 액체 > 기체'))
      const media = [
        { name: 'Chất rắn (Thép)', speed: 5000, fill: '#e2e8f0', color: '#334155', y: 58 },
        { name: 'Chất lỏng (Nước)', speed: 1500, fill: '#bae6fd', color: '#0369a1', y: 112 },
        { name: 'Chất khí (Không khí)', speed: 340, fill: '#fef3c7', color: '#b45309', y: 166 },
      ]
      const rate = 0.5 + u * 1.2
      media.forEach((m) => {
        roundCard(ctx, 136, m.y, w - 168, 36, m.color, m.fill, 8)
        textAt(ctx, m.name, 78, m.y + 18, 10, m.color)
        const px = 148 + posMod(time * (m.speed / 45) * rate, w - 196)
        circle(ctx, px, m.y + 18, 7, m.color, '#ffffff', 1.8)
        circle(ctx, Math.min(w - 40, px + 14), m.y + 18, 4, m.color, m.color, 1)
        textAt(ctx, `≈ ${m.speed} m/s`, w - 74, m.y + 18, 9.5, m.color)
      })
      return
    }

    // heat-spoon
    k12Title(ctx, w, L('So sánh khả năng dẫn nhiệt (Kim loại — Nhựa — Gỗ)', 'Thermal Conductivity of Spoons', '勺子导热对比', '熱伝導の比較', '열전도 비교'))
    roundCard(ctx, 44, 128, 166, 68, '#0284c7', '#fee2e2', 12)
    textAt(ctx, 'Cốc nước nóng (80°C)', 127, 164, 10.5, '#991b1b')
    const spoons = [
      { label: 'Kim loại', cond: 0.95, color: '#dc2626', x: 78 },
      { label: 'Nhựa', cond: 0.3, color: '#f59e0b', x: 127 },
      { label: 'Gỗ', cond: 0.16, color: '#16a34a', x: 176 },
    ]
    const heat = 0.25 + u * 0.75
    spoons.forEach((sp, i) => {
      const lvl = clamp(heat * sp.cond, 0, 1)
      roundCard(ctx, sp.x - 7, 68, 14, 72, '#475569', '#e2e8f0', 4)
      roundCard(ctx, sp.x - 5, 140 - lvl * 66, 10, lvl * 66, sp.color, sp.color, 3)
      textAt(ctx, sp.label, sp.x, 56, 10, sp.color)
      // Right bar chart
      const by = 68 + i * 42
      textAt(ctx, sp.label, 266, by + 12, 10.5, '#0f172a')
      roundCard(ctx, 298, by, 128, 22, '#cbd5e1', '#f1f5f9', 6)
      roundCard(ctx, 298, by, Math.max(8, 128 * lvl), 22, sp.color, sp.color, 6)
    })
    k12Sub(ctx, w, h, L('Kim loại dẫn nhiệt tốt nhất — Gỗ & nhựa cách nhiệt tốt', 'Metal conducts best; wood & plastic insulate', '金属导热最好', '金属が最も熱を伝えやすい', '금속이 열전도가 가장 잘 됩니다'))
  },
  true,
)

// 9. conductor-insulator-primary
const CONDUCTOR_INSULATOR_PRIMARY = registerSliderFigure(
  {
    id: 'conductor-insulator-primary',
    subject: 'physics',
    label: L('Vật dẫn điện & Vật cách điện', 'Conductor & Insulator Circuit', '导体与绝缘体', '導体と絶縁体', '도체와 부도체'),
    w: 440,
    h: 240,
    fields: ['variant'],
    grades: ['p45'],
    variants: [
      V('copper', 'Đồng (dẫn điện tốt)', 'Copper (Conductor)', '铜（导体）', '銅（導体）', '구리 (도체)'),
      V('plastic', 'Nhựa (cách điện)', 'Plastic (Insulator)', '塑料（绝缘体）', 'プラスチック（絶縁体）', '플라스틱 (부도체)'),
      V('graphite', 'Ruột bút chì (dẫn yếu)', 'Graphite (Weak)', '石墨（弱导体）', '黒鉛（弱い導体）', '흑연 (약한 도체)'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'copper'
    const closed = t0(p.tune) > 0.25
    const level = !closed ? 0 : v === 'copper' ? 1 : v === 'graphite' ? 0.42 : 0
    k12Title(ctx, w, L('Mạch điện thử vật dẫn điện — cách điện', 'Simple Conductivity Test Circuit', '导电测试电路', '導通テスト回路', '전도성 실험 회로'))

    // Circuit loop
    const lx = 78
    const rx = w - 78
    const ty = 58
    const by = 176
    k12Line(ctx, lx, ty, rx, ty, '#334155', 2.6)
    k12Line(ctx, lx, ty, lx, by, '#334155', 2.6)
    k12Line(ctx, rx, ty, rx, by, '#334155', 2.6)
    k12Line(ctx, lx, by, 166, by, '#334155', 2.6)
    k12Line(ctx, 274, by, rx, by, '#334155', 2.6)

    // Battery on left
    roundCard(ctx, lx - 14, 94, 28, 46, '#0f172a', '#fde047', 4)
    textAt(ctx, '+', lx, 106, 13, '#b91c1c')
    textAt(ctx, '−', lx, 128, 13, '#1e3a8a')

    // Switch on right
    const sx = rx
    k12Line(ctx, sx, 102, sx + (closed ? 0 : 18), 130, '#dc2626', 3)
    circle(ctx, sx, 102, 4, '#0f172a', '#ffffff', 1.4)
    circle(ctx, sx, 132, 4, '#0f172a', '#ffffff', 1.4)
    textAt(ctx, closed ? 'Đóng' : 'Mở', sx + 26, 117, 10, closed ? '#15803d' : '#b91c1c')

    // Bulb top center
    const bx = w / 2
    if (level > 0) {
      circle(ctx, bx, ty, 20 + level * 16, 'rgba(250,204,21,0.3)', `rgba(254,240,138,${0.3 + level * 0.55})`, 1.2)
    }
    circle(ctx, bx, ty, 18, '#334155', level > 0.7 ? '#fef08a' : level > 0 ? '#fef9c3' : '#e2e8f0', 2)
    textAt(ctx, 'Bóng đèn', bx, ty + 30, 10, '#334155')

    // Test sample at bottom
    const matColor = v === 'copper' ? '#d97706' : v === 'graphite' ? '#475569' : '#0284c7'
    const matFill = v === 'copper' ? '#fdba74' : v === 'graphite' ? '#94a3b8' : '#bae6fd'
    const matLabel = v === 'copper' ? 'Dây đồng' : v === 'graphite' ? 'Ruột bút chì' : 'Thước nhựa'
    roundCard(ctx, 166, by - 11, 108, 22, matColor, matFill, 5)
    textAt(ctx, matLabel, w / 2, by, 10.5, '#0f172a')

    const status = !closed
      ? 'Công tắc đang mở — chưa có dòng điện'
      : v === 'copper'
        ? 'Đèn SÁNG RÕ — Đồng dẫn điện tốt'
        : v === 'graphite'
          ? 'Đèn SÁNG MỜ — Ruột bút chì dẫn điện yếu'
          : 'Đèn TẮT — Nhựa cách điện'
    k12Sub(ctx, w, h, L(status, status, status, status, status))
  },
)

// 10. water-cycle-2d
const WATER_CYCLE_2D = registerSliderFigure(
  {
    id: 'water-cycle-2d',
    subject: 'chemistry',
    label: L('Vòng tuần hoàn & 3 thể của nước', 'Water Cycle & States of Water', '水循环与水的三态', '水循環と水の三態', '물의 순환과 세 가지 상태'),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['p3', 'p45'],
    variants: [
      V('cycle', 'Vòng tuần hoàn nước', 'Water Cycle', '水循环', '水循環', '물의 순환'),
      V('states-water', '3 thể: Rắn ↔ Lỏng ↔ Hơi', 'Ice / Liquid / Vapor', '冰·水·水蒸气', '氷・水・水蒸気', '얼음·물·수증기'),
    ],
  },
  (ctx, w, h, p, time) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'cycle'
    const u = clamp(t0(p.tune), 0, 1)

    if (v === 'states-water') {
      const tempC = Math.round(-20 + u * 140)
      k12Title(ctx, w, L('Chuyển thể của nước theo nhiệt độ', 'States of Water vs Temperature', '水的三态变化', '温度と水の三態', '온도에 따른 물의 상태'))
      const nodes = [
        { label: 'RẮN (Nước đá)', range: '≤ 0°C (1 atm)', x: 96, y: 126, active: tempC <= 0, color: '#0284c7', bg: '#e0f2fe' },
        { label: 'LỎNG (Nước)', range: '0°C – 100°C', x: 230, y: 126, active: tempC >= 0 && tempC <= 100, color: '#0d9488', bg: '#ccfbf1' },
        { label: 'HƠI (Khí)', range: 'Sôi 100°C (1 atm)', x: 364, y: 126, active: tempC >= 100, color: '#ea580c', bg: '#ffedd5' },
      ]
      drawArrow(ctx, 142, 114, 184, 114, '#dc2626', 2, 6)
      drawArrow(ctx, 184, 138, 142, 138, '#2563eb', 2, 6)
      drawArrow(ctx, 276, 114, 318, 114, '#dc2626', 2, 6)
      drawArrow(ctx, 318, 138, 276, 138, '#2563eb', 2, 6)
      textAt(ctx, 'Nóng chảy (0°C)', 163, 102, 8.6, '#b91c1c')
      textAt(ctx, 'Đông đặc (0°C)', 163, 152, 8.6, '#1d4ed8')
      textAt(ctx, 'Sôi (100°C) / Bay hơi', 297, 102, 8.3, '#b91c1c')
      textAt(ctx, 'Ngưng tụ', 297, 152, 8.6, '#1d4ed8')
      nodes.forEach((n) => {
        roundCard(ctx, n.x - 50, n.y - 34, 100, 68, n.active ? n.color : '#cbd5e1', n.active ? n.bg : '#f8fafc', 10)
        textAt(ctx, n.label, n.x, n.y - 6, 9.8, n.active ? n.color : '#64748b')
        textAt(ctx, n.range, n.x, n.y + 14, 9.2, '#475569')
      })
      const phaseNote =
        tempC === 0
          ? ' — Rắn & lỏng cùng tồn tại'
          : tempC === 100
            ? ' — Lỏng & hơi cùng tồn tại'
            : ''
      k12Badge(ctx, w / 2, 48, `Nhiệt độ: ${tempC}°C${phaseNote}`, '#0f172a', '#fef3c7')
      k12Sub(ctx, w, h, L('Bay hơi xảy ra ở mọi nhiệt độ mặt thoáng; sôi ở 100°C (áp suất thường)', 'Evaporation occurs at any liquid temp; boiling at 100°C (1 atm)', '蒸发在任意温度进行，沸腾在 100°C', '蒸発はどの温度でも起こり沸騰は 100°C', '증발은 모든 온도, 끓음은 100°C'))
      return
    }

    // cycle
    k12Title(ctx, w, L('Vòng tuần hoàn nước trong tự nhiên', 'The Water Cycle in Nature', '自然界水循环', '自然界の水循環', '자연 속 물의 순환'))
    circle(ctx, 76, 62, 22, '#ea580c', '#fde047', 2)
    // Mountain
    drawPoly(ctx, [[270, 178], [344, 92], [430, 178]], '#4d7c0f', '#a3e635', 1.6)
    // Ocean
    roundCard(ctx, 26, 154, 260, 40, '#0284c7', '#38bdf8', 8)
    textAt(ctx, 'Biển / Hồ', 112, 174, 11, '#0c4a6e')
    // Clouds
    circle(ctx, 186, 66, 20, '#64748b', '#e2e8f0', 1.4)
    circle(ctx, 210, 58, 22, '#64748b', '#f1f5f9', 1.4)
    circle(ctx, 236, 68, 18, '#64748b', '#e2e8f0', 1.4)
    circle(ctx, 324, 62, 22, '#475569', '#cbd5e1', 1.4)
    circle(ctx, 350, 56, 20, '#475569', '#cbd5e1', 1.4)
    // Evaporation arrows
    const spd = 0.6 + u * 1.4
    for (let i = 0; i < 3; i += 1) {
      const ex = 82 + i * 36
      const ey = 148 - posMod(time * 26 * spd + i * 20, 62)
      drawArrow(ctx, ex, ey, ex, ey - 18, '#0284c7', 1.8, 6)
    }
    textAt(ctx, '1. Bay hơi', 118, 128, 9.5, '#0369a1')
    drawArrow(ctx, 250, 64, 294, 64, '#475569', 1.8, 6)
    textAt(ctx, '2. Ngưng tụ', 272, 46, 9.5, '#334155')
    // Rain
    for (let i = 0; i < 4; i += 1) {
      const rx = 314 + i * 16
      const ry = 82 + posMod(time * 48 * spd + i * 14, 52)
      k12Line(ctx, rx, ry, rx - 4, ry + 10, '#2563eb', 2)
    }
    textAt(ctx, '3. Mưa', 392, 92, 9.5, '#1d4ed8')
    drawArrow(ctx, 324, 152, 260, 166, '#0369a1', 2, 6)
    textAt(ctx, '4. Dòng chảy về biển', 320, 192, 9.5, '#0c4a6e')
  },
  true,
)

// 11. soil-erosion-green-energy
const SOIL_EROSION_GREEN_ENERGY = registerSliderFigure(
  {
    id: 'soil-erosion-green-energy',
    subject: 'chemistry',
    label: L('Chống xói mòn & Năng lượng sạch', 'Soil Erosion & Green Energy', '水土保持与清洁能源', '土壌浸食防止と再生可能エネルギー', '토양 침식 방지와 친환경 에너지'),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['p45'],
    variants: [
      V('erosion', 'Đồi có cây vs Đồi trọc', 'Forest vs Bare Hill', '森林坡与光坡', '森林の丘と裸の丘', '숲 언덕 vs 민둥 언덕'),
      V('clean-energy', 'Gió, Mặt Trời & Thủy điện', 'Wind, Solar & Hydro', '风能·太阳能·水能', '風力・太陽光・水力', '풍력·태양광·수력'),
    ],
  },
  (ctx, w, h, p, time) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'erosion'
    const rain = 0.3 + clamp(t0(p.tune), 0, 1) * 1.4

    if (v === 'clean-energy') {
      k12Title(ctx, w, L('Các nguồn năng lượng sạch, tái tạo', 'Clean Renewable Energy Sources', '清洁可再生能源', 'クリーンエネルギー', '친환경 재생 에너지'))
      // Wind turbine
      k12Line(ctx, 90, 178, 90, 96, '#475569', 5)
      const ang = time * 2.6 * rain
      for (let i = 0; i < 3; i += 1) {
        const a = ang + (i * Math.PI * 2) / 3
        k12Line(ctx, 90, 96, 90 + Math.cos(a) * 34, 96 + Math.sin(a) * 34, '#0284c7', 4)
      }
      circle(ctx, 90, 96, 5, '#0f172a', '#ffffff', 1.4)
      textAt(ctx, 'Điện gió', 90, 194, 10.5, '#0369a1')
      // Solar panel
      circle(ctx, 230, 64, 15, '#ea580c', '#fde047', 1.8)
      drawArrow(ctx, 230, 84, 230, 114, '#f59e0b', 2, 6)
      drawPoly(ctx, [[184, 168], [212, 124], [276, 124], [248, 168]], '#1e3a8a', '#3b82f6', 1.8)
      k12Line(ctx, 214, 146, 260, 146, '#93c5fd', 1.2)
      k12Line(ctx, 232, 124, 216, 168, '#93c5fd', 1.2)
      textAt(ctx, 'Điện Mặt Trời', 230, 194, 10.5, '#1d4ed8')
      // Hydro wheel
      const hx = 368
      const hy = 138
      circle(ctx, hx, hy, 30, '#0f766e', '#ccfbf1', 2)
      for (let i = 0; i < 6; i += 1) {
        const a = ang * 0.7 + (i * Math.PI) / 3
        k12Line(ctx, hx, hy, hx + Math.cos(a) * 30, hy + Math.sin(a) * 30, '#0f766e', 2.4)
      }
      drawArrow(ctx, 326, 98, 356, 112, '#0284c7', 3, 7)
      textAt(ctx, 'Thủy điện', 368, 194, 10.5, '#0f766e')
      k12Sub(ctx, w, h, L('Không gây khói bụi — Bền vững cho Trái Đất', 'Zero emissions — Sustainable energy', '零排放·可持续', 'クリーンで持続可能', '무공해·지속 가능'))
      return
    }

    // erosion
    k12Title(ctx, w, L('Vai trò của rừng trong chống xói mòn đất', 'Forest Prevents Soil Erosion', '森林防止水土流失', '森林と土壌浸食の防止', '숲의 토양 침식 방지'))
    // Forest hill (left)
    roundCard(ctx, 24, 48, 194, 148, '#16a34a', '#f0fdf4', 10)
    drawPoly(ctx, [[36, 166], [116, 86], [202, 166]], '#15803d', '#86efac', 1.5)
    for (let i = 0; i < 3; i += 1) {
      const tx = 76 + i * 32
      const ty = i === 1 ? 82 : 112
      k12Line(ctx, tx, ty + 16, tx, ty + 28, '#78350f', 4)
      circle(ctx, tx, ty + 6, 12, '#14532d', '#22c55e', 1.4)
    }
    roundCard(ctx, 136, 166, 68, 18, '#0284c7', '#bae6fd', 4)
    textAt(ctx, 'Nước trong', 170, 175, 9, '#0369a1')
    textAt(ctx, 'Đồi có rừng che phủ', 121, 188, 9.5, '#166534')

    // Bare hill (right)
    roundCard(ctx, 242, 48, 194, 148, '#b45309', '#fffbeb', 10)
    drawPoly(ctx, [[254, 166], [334, 86], [420, 166]], '#92400e', '#fcd34d', 1.5)
    roundCard(ctx, 354, 166, 68, 18, '#78350f', '#d97706', 4)
    textAt(ctx, 'Nước đục', 388, 175, 9, '#fef3c7')
    textAt(ctx, 'Đồi trọc bị xói mòn', 339, 188, 9.5, '#92400e')

    // Rain drops on both
    for (let i = 0; i < 4; i += 1) {
      const ry = 54 + posMod(time * 52 * rain + i * 16, 40)
      k12Line(ctx, 56 + i * 34, ry, 52 + i * 34, ry + 8, '#2563eb', 1.8)
      k12Line(ctx, 274 + i * 34, ry, 270 + i * 34, ry + 8, '#2563eb', 1.8)
    }
  },
  true,
)

// 12. lifecycle-plant-animal
const LIFECYCLE_PLANT_ANIMAL = registerSliderFigure(
  {
    id: 'lifecycle-plant-animal',
    subject: 'biology',
    label: L('Vòng đời thực vật & động vật', 'Plant & Animal Life Cycles', '动植物生命周期', '植物と動物の生活環', '식물과 동물의 한살이'),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['p3', 'p45'],
    variants: [
      V('bean', 'Cây đậu (4 giai đoạn)', 'Bean Plant', '豆类生长', 'インゲンマメ', '강낭콩'),
      V('butterfly', 'Bướm (4 giai đoạn)', 'Butterfly', '蝴蝶变态', 'チョウの変態', '나비의 한살이'),
      V('frog', 'Ếch (4 giai đoạn)', 'Frog', '青蛙发育', 'カエルの成長', '개구리의 한살이'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'bean'
    const active = Math.min(3, Math.floor(clamp(t0(p.tune), 0, 0.999) * 4))
    const sets: Record<string, { title: string; stages: Array<{ t: string; d: string; color: string; bg: string }> }> = {
      bean: {
        title: 'Vòng đời cây đậu (4 giai đoạn)',
        stages: [
          { t: '1. Hạt giống', d: 'Nảy mầm khi ẩm', color: '#a16207', bg: '#fef3c7' },
          { t: '2. Cây mầm', d: 'Rễ & lá mầm', color: '#16a34a', bg: '#dcfce7' },
          { t: '3. Cây ra hoa', d: 'Thụ phấn', color: '#db2777', bg: '#fce7f3' },
          { t: '4. Quả & hạt', d: 'Tạo hạt mới', color: '#ea580c', bg: '#ffedd5' },
        ],
      },
      butterfly: {
        title: 'Vòng đời của bướm (biến thái hoàn toàn)',
        stages: [
          { t: '1. Trứng', d: 'Trên mặt lá', color: '#0284c7', bg: '#e0f2fe' },
          { t: '2. Sâu bướm', d: 'Ấu trùng ăn lá', color: '#16a34a', bg: '#dcfce7' },
          { t: '3. Nhộng', d: 'Trong kén', color: '#7c3aed', bg: '#ede9fe' },
          { t: '4. Bướm trưởng thành', d: 'Đẻ trứng', color: '#ea580c', bg: '#ffedd5' },
        ],
      },
      frog: {
        title: 'Vòng đời của ếch (lưỡng cư)',
        stages: [
          { t: '1. Trứng', d: 'Dưới nước', color: '#0284c7', bg: '#e0f2fe' },
          { t: '2. Nòng nọc', d: 'Thở bằng mang', color: '#0d9488', bg: '#ccfbf1' },
          { t: '3. Ếch con', d: 'Mọc chân, rụng đuôi', color: '#16a34a', bg: '#dcfce7' },
          { t: '4. Ếch trưởng thành', d: 'Thở bằng phổi/da', color: '#15803d', bg: '#bbf7d0' },
        ],
      },
    }
    const data = sets[v] ?? sets.bean
    k12Title(ctx, w, L(data.title, data.title, data.title, data.title, data.title))
    const cx = w / 2
    const cy = 122
    const rx = 124
    const ry = 56
    const pos: Array<[number, number]> = [
      [cx, cy - ry],
      [cx + rx, cy],
      [cx, cy + ry],
      [cx - rx, cy],
    ]
    ctx.save()
    ctx.strokeStyle = '#94a3b8'
    ctx.setLineDash([5, 4])
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    pos.forEach(([px, py], i) => {
      const st = data.stages[i]
      const isOn = i === active
      roundCard(ctx, px - 62, py - 24, 124, 48, isOn ? st.color : '#cbd5e1', isOn ? st.bg : '#ffffff', 10)
      textAt(ctx, st.t, px, py - 6, 10.2, isOn ? st.color : '#334155')
      textAt(ctx, st.d, px, py + 11, 9, '#64748b')
    })
    k12Badge(ctx, cx, cy, `Bước ${active + 1}/4`, data.stages[active].color, data.stages[active].bg)
    k12Sub(ctx, w, h, L(`Đang xem: ${data.stages[active].t} — ${data.stages[active].d}`, data.stages[active].t, data.stages[active].t, data.stages[active].t, data.stages[active].t))
  },
)

// 13. plant-metabolism-chain
const PLANT_METABOLISM_CHAIN = registerSliderFigure(
  {
    id: 'plant-metabolism-chain',
    subject: 'biology',
    label: L('Trao đổi chất thực vật & Chuỗi thức ăn', 'Plant Needs & Food Chain', '植物代谢与食物链', '植物の栄養と食物連鎖', '식물 물질교환과 먹이사슬'),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['p45'],
    variants: [
      V('plant-needs', 'Cây xanh trao đổi chất', 'Plant Needs & Photosynthesis', '植物光合作用', '植物の光合成', '식물의 광합성'),
      V('food-chain', 'Chuỗi thức ăn tự nhiên', 'Food Chain', '食物链', '食物連鎖', '먹이사슬'),
    ],
  },
  (ctx, w, h, p, time) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'plant-needs'
    const u = clamp(t0(p.tune), 0, 1)

    if (v === 'food-chain') {
      k12Title(ctx, w, L('Chuỗi thức ăn trong hệ sinh thái đồng cỏ', 'Grassland Food Chain', '草原食物链', '草原の食物連鎖', '초원 먹이사슬'))
      const nodes = [
        { name: 'Cỏ xanh', role: 'Sinh vật sản xuất', color: '#16a34a', bg: '#dcfce7' },
        { name: 'Châu chấu', role: 'Tiêu thụ bậc 1', color: '#ca8a04', bg: '#fef9c3' },
        { name: 'Ếch', role: 'Tiêu thụ bậc 2', color: '#0284c7', bg: '#e0f2fe' },
        { name: 'Rắn', role: 'Tiêu thụ bậc 3', color: '#dc2626', bg: '#fee2e2' },
      ]
      const activeIdx = Math.floor(posMod(time * (0.6 + u * 1.4), 4))
      const step = (w - 64) / 4
      nodes.forEach((n, i) => {
        const cx = 32 + step * (i + 0.5)
        const on = i === activeIdx
        roundCard(ctx, cx - 44, 78, 88, 72, on ? n.color : '#cbd5e1', on ? n.bg : '#ffffff', 10)
        textAt(ctx, n.name, cx, 106, 11, on ? n.color : '#0f172a')
        textAt(ctx, n.role, cx, 128, 8.6, '#64748b')
        if (i < 3) drawArrow(ctx, cx + 44, 114, cx + step - 44, 114, '#475569', 2, 6)
      })
      k12Sub(ctx, w, h, L('Năng lượng truyền theo mũi tên: Bị ăn → Kẻ ăn', 'Energy flows along arrows', '能量沿箭头传递', 'エネルギーの流れ', '에너지 이동 방향'))
      return
    }

    // plant-needs
    k12Title(ctx, w, L('Trao đổi chất ở thực vật (Quang hợp)', 'Plant Intake & O₂ Release', '植物吸收与释放氧气', '植物の吸収と酸素放出', '식물의 흡수·산소 방출'))
    circle(ctx, 84, 62, 20, '#ea580c', '#fde047', 2)
    drawArrow(ctx, 106, 72, 186, 104, '#f59e0b', 2.4, 7)
    textAt(ctx, 'Ánh sáng', 142, 74, 10, '#b45309')
    // Tree
    k12Line(ctx, 230, 126, 230, 174, '#78350f', 12)
    circle(ctx, 230, 102, 34, '#15803d', '#4ade80', 2)
    // Soil
    roundCard(ctx, 126, 174, 208, 22, '#92400e', '#fde68a', 6)
    drawArrow(ctx, 176, 184, 222, 152, '#0284c7', 2.2, 6)
    textAt(ctx, 'Nước + Khoáng', 100, 158, 9.5, '#0369a1')
    drawArrow(ctx, 338, 96, 272, 102, '#475569', 2.2, 6)
    textAt(ctx, 'Khí CO₂ vào', 376, 92, 9.5, '#334155')
    const glow = 0.6 + 0.4 * Math.sin(time * (2 + u * 4))
    drawArrow(ctx, 270, 124, 342, 134, `rgba(22,163,74,${glow.toFixed(2)})`, 2.6, 7)
    textAt(ctx, 'Khí O₂ ra', 378, 134, 9.5, '#15803d')
    k12Sub(ctx, w, h, L('Hấp thụ: Ánh sáng + CO₂ + Nước & khoáng  →  Thải ra: O₂', 'Light + CO₂ + Water/Minerals → O₂', '光+CO₂+水 → O₂', '光+CO₂+水 → O₂', '빛+CO₂+물 → O₂'))
  },
  true,
)

// 14. nutrition-teeth-organs
const NUTRITION_TEETH_ORGANS = registerSliderFigure(
  {
    id: 'nutrition-teeth-organs',
    subject: 'biology',
    label: L('Tháp dinh dưỡng, Răng & Hệ bài tiết', 'Nutrition Pyramid, Teeth & Urinary', '膳食宝塔·牙齿·泌尿系统', '食事ピラミッド・歯・泌尿器', '영양 피라미드·치아·배설기관'),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['p12', 'p45'],
    variants: [
      V('pyramid', 'Tháp dinh dưỡng 5 tầng', '5-Tier Food Pyramid', '五层膳食宝塔', '5層食事ピラミッド', '5층 영양 피라미드', ['p45']),
      V('teeth', 'Các loại răng trên cung hàm', 'Types of Teeth', '牙齿分类', '歯の種類', '치아의 종류', ['p12', 'p3']),
      V('urinary', 'Cơ quan bài tiết nước tiểu', 'Urinary System', '泌尿系统', '泌尿器系', '배설 기관', ['p45']),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.red)) return
    drawBg(ctx, w, h)
    const v = p.variant ?? 'pyramid'
    const u = clamp(t0(p.tune), 0, 1)

    if (v === 'teeth') {
      const sel = Math.min(2, Math.floor(u * 3))
      k12Title(ctx, w, L('Cấu tạo cung hàm: Răng cửa — Răng nanh — Răng hàm', 'Dental Arch: Incisor, Canine, Molar', '牙齿分类', '歯の種類', '치아의 종류'))
      const cx = w / 2
      const cy = 172
      const r = 92
      const teeth = [
        { ang: -2.4, type: 2 }, { ang: -2.1, type: 2 }, { ang: -1.85, type: 1 },
        { ang: -1.67, type: 0 }, { ang: -1.47, type: 0 },
        { ang: -1.29, type: 1 }, { ang: -1.04, type: 2 }, { ang: -0.74, type: 2 },
      ]
      const meta = [
        { name: 'Răng cửa: Cắt thức ăn', color: '#0284c7', bg: '#e0f2fe' },
        { name: 'Răng nanh: Xé thức ăn', color: '#d97706', bg: '#fef3c7' },
        { name: 'Răng hàm: Nhai & nghiền', color: '#16a34a', bg: '#dcfce7' },
      ]
      teeth.forEach((t) => {
        const tx = cx + Math.cos(t.ang) * r
        const ty = cy + Math.sin(t.ang) * r
        const on = t.type === sel
        circle(ctx, tx, ty, t.type === 2 ? 12 : t.type === 1 ? 9 : 10, on ? meta[t.type].color : '#94a3b8', on ? meta[t.type].bg : '#ffffff', on ? 2.4 : 1.4)
      })
      k12Badge(ctx, cx, 128, meta[sel].name, meta[sel].color, meta[sel].bg)
      k12Sub(ctx, w, h, L('Đánh răng ít nhất 2 lần/ngày để bảo vệ men răng', 'Brush twice daily', '每天刷牙两次', '毎日2回歯磨き', '하루 2번 양치질'))
      return
    }

    if (v === 'urinary') {
      const sel = Math.min(2, Math.floor(u * 3))
      k12Title(ctx, w, L('Cơ quan bài tiết nước tiểu ở người', 'Human Urinary System', '人体泌尿系统', '泌尿器系の構造', '배설 기관 구조'))
      const cx = w / 2
      // Kidneys
      circle(ctx, cx - 54, 86, 22, sel === 0 ? '#b91c1c' : '#94a3b8', sel === 0 ? '#fca5a5' : '#e2e8f0', 2)
      circle(ctx, cx + 54, 86, 22, sel === 0 ? '#b91c1c' : '#94a3b8', sel === 0 ? '#fca5a5' : '#e2e8f0', 2)
      // Ureters
      k12Line(ctx, cx - 44, 106, cx - 14, 152, sel === 1 ? '#0284c7' : '#94a3b8', 4)
      k12Line(ctx, cx + 44, 106, cx + 14, 152, sel === 1 ? '#0284c7' : '#94a3b8', 4)
      // Bladder
      circle(ctx, cx, 166, 22, sel === 2 ? '#d97706' : '#94a3b8', sel === 2 ? '#fde68a' : '#e2e8f0', 2)
      const labels = [
        '1. Hai quả thận: Lọc máu tạo nước tiểu',
        '2. Ống dẫn nước tiểu: Dẫn xuống bóng đái',
        '3. Bóng đái (Bàng quang): Chứa nước tiểu',
      ]
      textAt(ctx, 'Thận', cx - 96, 86, 10.5, sel === 0 ? '#b91c1c' : '#475569')
      textAt(ctx, 'Ống dẫn', cx + 82, 128, 10.5, sel === 1 ? '#0369a1' : '#475569')
      textAt(ctx, 'Bóng đái', cx + 62, 166, 10.5, sel === 2 ? '#b45309' : '#475569')
      k12Sub(ctx, w, h, L(labels[sel], labels[sel], labels[sel], labels[sel], labels[sel]))
      return
    }

    // pyramid
    const sel = Math.min(4, Math.floor(u * 5))
    k12Title(ctx, w, L('Tháp dinh dưỡng cân đối (5 tầng)', '5-Tier Balanced Food Pyramid', '五层膳食宝塔', '5層食事ピラミッド', '5층 균형 영양 피라미드'))
    const tiers = [
      { label: 'Đường, muối (ít)', color: '#dc2626', bg: '#fee2e2', w: 92 },
      { label: 'Dầu, mỡ, bơ', color: '#ea580c', bg: '#ffedd5', w: 148 },
      { label: 'Đạm: Thịt, cá, trứng, sữa', color: '#ca8a04', bg: '#fef9c3', w: 204 },
      { label: 'Rau củ & Trái cây', color: '#16a34a', bg: '#dcfce7', w: 262 },
      { label: 'Tinh bột: Cơm, bánh mì, khoai', color: '#0284c7', bg: '#e0f2fe', w: 320 },
    ]
    tiers.forEach((t, i) => {
      const y = 40 + i * 31
      const on = i === sel
      roundCard(ctx, (w - t.w) / 2, y, t.w, 26, on ? t.color : '#cbd5e1', on ? t.bg : '#f8fafc', 6)
      textAt(ctx, t.label, w / 2, y + 13, 9.8, on ? t.color : '#334155')
    })
    k12Sub(ctx, w, h, L(`Tầng đang chọn: ${tiers[sel].label}`, tiers[sel].label, tiers[sel].label, tiers[sel].label, tiers[sel].label))
  },
)

export const K12_C1_FIGURES: K12FigureItem[] = [
  ABACUS_PLACE_VALUE,
  TEN_FRAME_GRID100,
  BALANCE_MASS_MONEY,
  TANGRAM_AREA_GRID,
  MOTION_WORD_LAB,
  PIE_PICTOGRAM_PRIMARY,
  COMPASS_SUN_SHADOW,
  HEAT_SOUND_PRIMARY,
  CONDUCTOR_INSULATOR_PRIMARY,
  WATER_CYCLE_2D,
  SOIL_EROSION_GREEN_ENERGY,
  LIFECYCLE_PLANT_ANIMAL,
  PLANT_METABOLISM_CHAIN,
  NUTRITION_TEETH_ORGANS,
]
