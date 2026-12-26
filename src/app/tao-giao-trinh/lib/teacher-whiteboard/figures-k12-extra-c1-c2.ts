import {
  INK,
  L,
  V,
  circle,
  clamp,
  k12Badge,
  k12Line,
  k12Title,
  posMod,
  registerDualSliderFigure,
  registerSliderFigure,
  roundCard,
  safeTime,
  t0,
  textAt,
  type Ctx,
  type K12FigureItem,
} from './figures-k12-kit'

function tinyGuard(ctx: Ctx, w: number, h: number, color: string = INK.sky): boolean {
  if (w >= 80 && h >= 60) return false
  roundCard(ctx, 2, 2, Math.max(4, w - 4), Math.max(4, h - 4), color, '#f8fafc', 4)
  circle(ctx, w / 2, h / 2, Math.max(1.5, Math.min(w, h) * 0.16), color, color, 1.2)
  return true
}

function drawBg(ctx: Ctx, w: number, h: number, fill = '#f8fafc') {
  ctx.save()
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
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

function safeArc(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  start: number,
  end: number,
  ccw = false,
) {
  ctx.arc(x, y, Math.max(0.5, r), start, end, ccw)
}

function textLeft(ctx: Ctx, value: string, x: number, y: number, size = 11.5, color: string = INK.text) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${size}px ui-sans-serif, system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(value, x, y)
  ctx.restore()
}

function textBold(ctx: Ctx, value: string, x: number, y: number, size = 14, color: string = INK.text) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `700 ${size}px ui-sans-serif, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(value, x, y)
  ctx.restore()
}

function drawBeaker(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fillFrac: number,
  liquidColor: string,
  borderColor = '#475569',
  ticks: Array<{ frac: number; label: string }> = [],
) {
  const f = clamp(fillFrac, 0, 1)
  const lh = Math.max(0, (h - 6) * f)
  if (lh > 0.5) {
    ctx.save()
    ctx.fillStyle = liquidColor
    ctx.fillRect(x + 2, y + h - lh - 2, Math.max(1, w - 4), lh)
    ctx.strokeStyle = INK.blue
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(x + 2, y + h - lh - 2)
    ctx.lineTo(x + w - 2, y + h - lh - 2)
    ctx.stroke()
    ctx.restore()
  }
  ctx.save()
  ctx.strokeStyle = borderColor
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x - 4, y)
  ctx.lineTo(x, y + 6)
  ctx.lineTo(x, y + h - 2)
  ctx.lineTo(x + w, y + h - 2)
  ctx.lineTo(x + w, y + 6)
  ctx.lineTo(x + w + 4, y)
  ctx.stroke()
  ctx.restore()
  for (const tk of ticks) {
    const ty = y + h - 2 - (h - 6) * clamp(tk.frac, 0, 1)
    k12Line(ctx, x, ty, x + 10, ty, '#334155', 1.2)
    k12Line(ctx, x + w - 10, ty, x + w, ty, '#334155', 1.2)
    textLeft(ctx, tk.label, x + w + 7, ty, 9.5, INK.muted)
  }
}

// 1. vertical-arithmetic-primary
const VERTICAL_ARITHMETIC_PRIMARY = registerSliderFigure(
  {
    id: 'vertical-arithmetic-primary',
    subject: 'math',
    label: L('Đặt tính cộng, trừ, chia có dư', 'Column arithmetic & remainder', '竖式加减与有余数除法', '筆算の加減と余りのある割り算', '세로셈 덧셈·뺄셈과 나머지 나눗셈'),
    w: 440,
    h: 260,
    fields: ['variant'],
    grades: ['p12', 'p3'],
    variants: [
      V('add-carry', 'Cộng có nhớ (47 + 38)', 'Add w/ carry (47+38)', '进位加法', 'くり上がり足し算', '받아올림 덧셈'),
      V('sub-borrow', 'Trừ có nhớ (72 − 28)', 'Sub w/ borrow (72−28)', '借位减法', 'くり下がり引き算', '받아내림 뺄셈'),
      V('div-remainder', 'Chia có dư (23 : 5)', 'Division remainder (23÷5)', '有余数除法', '余りのある割り算', '나머지 있는 나눗셈'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.blue)) return
    drawBg(ctx, w, h)
    const u = clamp(t0(p.tune), 0, 1)
    const variant = p.variant || 'add-carry'

    if (variant === 'div-remainder') {
      k12Title(ctx, w, L('Chia có dư: 23 : 5 = 4 (dư 3)', 'Division: 23 ÷ 5 = 4 R3', '有余数除法：23 ÷ 5 = 4 余 3', '割り算：23 ÷ 5 = 4 あまり 3', '나눗셈: 23 ÷ 5 = 4 나머지 3'))
      const groups = Math.min(4, Math.floor(u * 4.4))
      // Left: Vietnamese column division
      roundCard(ctx, 26, 40, 152, 162, '#cbd5e1', '#ffffff', 10)
      k12Line(ctx, 102, 54, 102, 184, INK.text, 2)
      k12Line(ctx, 102, 92, 166, 92, INK.text, 2)
      textBold(ctx, '23', 66, 74, 24, INK.text)
      textBold(ctx, '5', 132, 74, 24, INK.blue)
      if (groups >= 1) {
        textBold(ctx, String(groups), 132, 114, 24, INK.green)
        textBold(ctx, String(groups * 5), 66, 114, 22, INK.muted)
        k12Line(ctx, 44, 134, 92, 134, INK.text, 1.5)
        const rem = 23 - groups * 5
        textBold(ctx, String(rem), 66, 158, 24, groups === 4 ? INK.amber : INK.text)
        if (groups === 4) {
          textAt(ctx, 'dư 3 < 5', 132, 158, 11, INK.amber)
        }
      } else {
        textAt(ctx, 'Kéo thanh', 132, 126, 10.5, INK.muted)
        textAt(ctx, 'để chia nhóm', 132, 142, 10.5, INK.muted)
      }

      // Right: 23 apples grouped into 4 baskets of 5 + 3 remainder
      roundCard(ctx, 196, 40, 218, 162, '#cbd5e1', '#ffffff', 10)
      for (let g = 0; g < 4; g += 1) {
        const bx = 210 + (g % 2) * 98
        const by = 52 + Math.floor(g / 2) * 62
        const active = g < groups
        roundCard(
          ctx,
          bx,
          by,
          88,
          50,
          active ? INK.green : '#cbd5e1',
          active ? '#ecfdf5' : '#f8fafc',
          8,
        )
        for (let k = 0; k < 5; k += 1) {
          const ax = bx + 14 + (k % 3) * 20 + (k >= 3 ? 10 : 0)
          const ay = by + (k < 3 ? 16 : 34)
          circle(ctx, ax, ay, 6, active ? '#b91c1c' : '#94a3b8', active ? '#ef4444' : '#e2e8f0', 1.2)
          if (active) k12Line(ctx, ax, ay - 6, ax + 2, ay - 10, INK.green, 1.4)
        }
      }
      // Remainder dots at bottom
      textLeft(ctx, 'Dư:', 210, 185, 11, groups === 4 ? INK.amber : INK.muted)
      for (let r = 0; r < 3; r += 1) {
        circle(
          ctx,
          244 + r * 20,
          185,
          6.5,
          groups === 4 ? INK.amber : '#94a3b8',
          groups === 4 ? '#f59e0b' : '#e2e8f0',
          1.3,
        )
      }
      textLeft(ctx, '23 = 5 × 4 + 3', 310, 185, 11, INK.text)
      k12Badge(
        ctx,
        w / 2,
        h - 38,
        'Điều kiện số dư: 0 ≤ r < b  (0 ≤ 3 < 5)',
        INK.blue,
        '#eff6ff',
      )
      return
    }

    if (variant === 'sub-borrow') {
      k12Title(ctx, w, L('Trừ có nhớ: 72 − 28 = 44', 'Subtraction with borrow: 72 − 28 = 44', '借位减法：72 − 28 = 44', 'くり下がり引き算：72 − 28 = 44', '받아내림 뺄셈: 72 − 28 = 44'))
      const step = u < 0.34 ? 1 : u < 0.68 ? 2 : 3
      roundCard(ctx, 28, 42, 162, 158, '#cbd5e1', '#ffffff', 10)
      textAt(ctx, 'Chục', 82, 58, 10.5, INK.blue)
      textAt(ctx, 'ĐV', 136, 58, 10.5, INK.red)

      // Borrow notation
      if (step >= 1) {
        textBold(ctx, '6', 82, 76, 13, INK.amber)
        textBold(ctx, '12', 136, 76, 13, INK.amber)
      }
      textBold(ctx, '7', 82, 102, 26, step >= 1 ? '#94a3b8' : INK.text)
      if (step >= 1) k12Line(ctx, 71, 111, 93, 93, INK.amber, 2.2)
      textBold(ctx, '2', 136, 102, 26, step >= 1 ? '#94a3b8' : INK.text)
      if (step >= 1) k12Line(ctx, 125, 111, 147, 93, INK.amber, 2.2)

      textBold(ctx, '−', 48, 122, 22, INK.muted)
      textBold(ctx, '2', 82, 138, 26, INK.text)
      textBold(ctx, '8', 136, 138, 26, INK.text)
      k12Line(ctx, 42, 158, 162, 158, INK.text, 2.2)

      if (step >= 2) textBold(ctx, '4', 136, 179, 26, INK.green)
      if (step >= 3) textBold(ctx, '4', 82, 179, 26, INK.green)

      // Right: Base-10 visual blocks (6 tens + 12 ones - 2 tens - 8 ones = 4 tens + 4 ones)
      roundCard(ctx, 206, 42, 206, 158, '#cbd5e1', '#ffffff', 10)
      textAt(ctx, 'Tách 1 chục = 10 đơn vị để trừ', 309, 58, 10.5, INK.muted)
      for (let i = 0; i < 6; i += 1) {
        const crossed = step >= 3 && i >= 4
        roundCard(
          ctx,
          220 + i * 16,
          76,
          11,
          52,
          crossed ? '#94a3b8' : INK.blue,
          crossed ? '#e2e8f0' : '#dbeafe',
          2,
        )
        if (crossed) k12Line(ctx, 218 + i * 16, 128, 233 + i * 16, 76, INK.red, 1.8)
      }
      // 12 unit squares
      for (let k = 0; k < 12; k += 1) {
        const col = k % 4
        const row = Math.floor(k / 4)
        const sx = 330 + col * 18
        const sy = 76 + row * 18
        const crossed = step >= 2 && k >= 4
        roundCard(
          ctx,
          sx,
          sy,
          13,
          13,
          crossed ? '#94a3b8' : k < 2 ? INK.red : INK.amber,
          crossed ? '#e2e8f0' : k < 2 ? '#fee2e2' : '#fef3c7',
          2,
        )
        if (crossed) k12Line(ctx, sx, sy + 13, sx + 13, sy, INK.red, 1.6)
      }
      k12Line(ctx, 218, 144, 400, 144, '#e2e8f0', 1.2)
      textAt(
        ctx,
        step === 1
          ? 'Bước 1: 2 < 8, mượn 1 chục → 12'
          : step === 2
            ? 'Bước 2: 12 − 8 = 4 (viết 4)'
            : 'Bước 3: 6 − 2 = 4 → 72 − 28 = 44',
        309,
        171,
        11.2,
        step === 3 ? INK.green : INK.blue,
      )
      k12Badge(ctx, w / 2, h - 38, 'Kiểm tra lại: 44 + 28 = 72', INK.green, '#ecfdf5')
      return
    }

    // Default: add-carry 47 + 38 = 85
    k12Title(ctx, w, L('Cộng có nhớ: 47 + 38 = 85', 'Addition with carry: 47 + 38 = 85', '进位加法：47 + 38 = 85', 'くり上がり足し算：47 + 38 = 85', '받아올림 덧셈: 47 + 38 = 85'))
    const step = u < 0.34 ? 1 : u < 0.68 ? 2 : 3
    roundCard(ctx, 28, 42, 162, 158, '#cbd5e1', '#ffffff', 10)
    textAt(ctx, 'Chục', 82, 58, 10.5, INK.blue)
    textAt(ctx, 'ĐV', 136, 58, 10.5, INK.red)
    if (step >= 1) {
      circle(ctx, 82, 76, 10, INK.amber, '#fef3c7', 1.4)
      textBold(ctx, '1', 82, 76, 12, INK.amber)
      textAt(ctx, 'nhớ', 56, 76, 9, INK.amber)
    }
    textBold(ctx, '4', 82, 102, 26, INK.text)
    textBold(ctx, '7', 136, 102, 26, INK.text)
    textBold(ctx, '+', 48, 122, 22, INK.muted)
    textBold(ctx, '3', 82, 138, 26, INK.text)
    textBold(ctx, '8', 136, 138, 26, INK.text)
    k12Line(ctx, 42, 158, 162, 158, INK.text, 2.2)
    textBold(ctx, '5', 136, 179, 26, INK.green)
    if (step >= 2) textBold(ctx, '8', 82, 179, 26, INK.green)

    // Right: Base-10 blocks showing regrouping 10 ones -> 1 ten
    roundCard(ctx, 206, 42, 206, 158, '#cbd5e1', '#ffffff', 10)
    textAt(ctx, 'Gộp 10 đơn vị thành 1 chục (nhớ 1)', 309, 58, 10.5, INK.muted)
    const tensCount = step >= 2 ? 8 : 7
    for (let i = 0; i < tensCount; i += 1) {
      const isCarried = i === 7
      roundCard(
        ctx,
        218 + i * 14,
        74,
        10,
        54,
        isCarried ? INK.amber : INK.blue,
        isCarried ? '#fef3c7' : i < 4 ? '#dbeafe' : '#bfdbfe',
        2,
      )
    }
    if (step === 1) {
      // Show 15 loose ones, grouping 10
      roundCard(ctx, 326, 74, 74, 54, INK.amber, '#fffbeb', 6)
      for (let k = 0; k < 15; k += 1) {
        const col = k % 5
        const row = Math.floor(k / 5)
        circle(ctx, 338 + col * 12, 86 + row * 14, 4.2, k < 10 ? INK.amber : INK.red, k < 10 ? '#fcd34d' : '#fca5a5', 1)
      }
    } else {
      for (let k = 0; k < 5; k += 1) {
        roundCard(ctx, 344, 74 + k * 11, 12, 9, INK.red, '#fee2e2', 2)
      }
      textLeft(ctx, '5 ĐV', 362, 101, 10, INK.red)
    }
    k12Line(ctx, 218, 144, 400, 144, '#e2e8f0', 1.2)
    textAt(
      ctx,
      step === 1
        ? 'Bước 1: 7 + 8 = 15 (viết 5, nhớ 1)'
        : step === 2
          ? 'Bước 2: 4 + 3 + 1 = 8 (viết 8)'
          : 'Kết quả: 8 chục + 5 đơn vị = 85',
      309,
      171,
      11.2,
      step === 3 ? INK.green : INK.blue,
    )
    k12Badge(ctx, w / 2, h - 38, '47 + 38 = (40+30) + (7+8) = 70 + 15 = 85', INK.blue, '#eff6ff')
  },
)

// 2. liter-capacity-pour
const LITER_CAPACITY_POUR = registerSliderFigure(
  {
    id: 'liter-capacity-pour',
    subject: 'math',
    label: L('Rót nước bảo toàn thể tích (1 L = 1000 ml)', 'Liquid volume conservation (1 L)', '液体体积守恒 (1 L = 1000 ml)', '体積の保存 (1 L = 1000 ml)', '부피 보존 (1 L = 1000 ml)'),
    w: 450,
    h: 260,
    fields: ['variant'],
    grades: ['p12', 'p3'],
    variants: [
      V('pour-1l', 'Rót 1 lít giữa 2 bình', 'Pour 1 L between jars', '两杯倒水', '2つの容器で注ぐ', '두 병에 옮겨 붓기'),
      V('compare-ml', 'Gộp 400 ml + 600 ml', 'Combine 400 + 600 ml', '合成 1 升', '400+600 ml = 1 L', '400+600 ml 합치기'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    drawBg(ctx, w, h)
    const u = clamp(t0(p.tune), 0, 1)
    const ticks = [
      { frac: 0.25, label: '250' },
      { frac: 0.5, label: '500' },
      { frac: 0.75, label: '750' },
      { frac: 1, label: '1000 ml' },
    ]

    if (p.variant === 'compare-ml') {
      k12Title(ctx, w, L('So sánh & gộp dung tích: 400 ml + 600 ml = 1 L', 'Compare & combine: 400 ml + 600 ml = 1 L', '容量比较：400 + 600 ml = 1 L', 'かさの比較：400 + 600 ml = 1 L', '들이 비교: 400 + 600 ml = 1 L'))
      const pourA = clamp(u / 0.4, 0, 1)
      const pourB = clamp((u - 0.4) / 0.6, 0, 1)
      const vA = Math.round(400 * (1 - pourA))
      const vB = Math.round(600 * (1 - pourB))
      const vTotal = 1000 - vA - vB

      drawBeaker(ctx, 42, 118, 66, 74, vA / 400, '#7dd3fc', '#334155', [
        { frac: 0.5, label: '200' },
        { frac: 1, label: '400' },
      ])
      drawBeaker(ctx, 150, 96, 72, 96, vB / 600, '#38bdf8', '#334155', [
        { frac: 0.5, label: '300' },
        { frac: 1, label: '600' },
      ])
      drawBeaker(ctx, 294, 52, 96, 140, vTotal / 1000, '#60a5fa', '#0f172a', ticks)

      textAt(ctx, `Cốc A: ${vA} ml`, 75, 206, 10.5, INK.sky)
      textAt(ctx, `Cốc B: ${vB} ml`, 186, 206, 10.5, INK.blue)
      textAt(ctx, `Bình 1 L: ${vTotal} ml`, 342, 206, 11, INK.text)

      if (pourA > 0.02 && pourA < 0.98) {
        ctx.save()
        ctx.strokeStyle = '#38bdf8'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(108, 120)
        ctx.quadraticCurveTo(210, 48, 326, 140)
        ctx.stroke()
        ctx.restore()
      } else if (pourB > 0.02 && pourB < 0.98) {
        ctx.save()
        ctx.strokeStyle = '#38bdf8'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(222, 98)
        ctx.quadraticCurveTo(268, 42, 336, 130)
        ctx.stroke()
        ctx.restore()
      }
      k12Badge(
        ctx,
        w / 2,
        h - 36,
        `Bảo toàn: ${vA} + ${vB} + ${vTotal} = 1000 ml (1 L)`,
        INK.blue,
        '#eff6ff',
      )
      return
    }

    // Default: pour-1l
    k12Title(ctx, w, L('Rót nước bảo toàn thể tích: V_A + V_B = 1000 ml', 'Pouring conservation: V_A + V_B = 1000 ml', '倒水体积守恒：V_A + V_B = 1000 ml', '注ぎ分け体積保存：V_A + V_B = 1000 ml', '물 붓기 부피 보존: V_A + V_B = 1000 ml'))
    const vTarget = Math.round(u * 1000)
    const vSource = 1000 - vTarget

    drawBeaker(ctx, 56, 54, 102, 138, vSource / 1000, '#7dd3fc', '#334155', ticks)
    drawBeaker(ctx, 258, 54, 102, 138, vTarget / 1000, '#38bdf8', '#334155', ticks)

    // Pouring stream when actively transferring
    if (u > 0.02 && u < 0.98) {
      ctx.save()
      ctx.strokeStyle = '#38bdf8'
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(158, 60)
      ctx.quadraticCurveTo(224, 34, 286, 190 - (vTarget / 1000) * 130)
      ctx.stroke()
      ctx.restore()
      drawArrow(ctx, 182, 46, 232, 46, INK.blue, 1.8, 7)
    }

    textBold(ctx, `Bình A: ${vSource} ml`, 107, 206, 11.5, INK.sky)
    textBold(ctx, `Bình B: ${vTarget} ml`, 309, 206, 11.5, INK.blue)
    k12Badge(
      ctx,
      w / 2,
      h - 36,
      `${vSource} ml + ${vTarget} ml = 1000 ml = 1 L (không đổi)`,
      INK.green,
      '#ecfdf5',
    )
  },
)

// 3. roll-slide-solids-primary
const ROLL_SLIDE_SOLIDS_PRIMARY = registerSliderFigure(
  {
    id: 'roll-slide-solids-primary',
    subject: 'math',
    label: L('Khối hộp trượt — khối trụ và khối cầu lăn', 'Box slides, cylinder & sphere roll', '滑块滑动与圆柱/球滚动', '箱は滑り・円柱と球は転がる', '상자는 미끄러지고 원기둥·구는 구른다'),
    w: 460,
    h: 250,
    fields: ['variant'],
    grades: ['p12'],
    variants: [
      V('box-slide', 'Khối hộp (Trượt)', 'Box (Slides)', '长方体滑动', '直方体(滑る)', '직육면체(미끄럼)'),
      V('cylinder-roll', 'Khối trụ (Lăn)', 'Cylinder (Rolls)', '圆柱体滚动', '円柱(転がる)', '원기둥(구름)'),
      V('sphere-roll', 'Khối cầu (Lăn)', 'Sphere (Rolls)', '球体滚动', '球(転がる)', '구(구름)'),
    ],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    drawBg(ctx, w, h)
    const t = safeTime(rawT)
    const u = clamp(t0(p.tune), 0, 1)
    const deg = 12 + u * 24
    const rad = (deg * Math.PI) / 180
    const variant = p.variant || 'box-slide'

    k12Title(
      ctx,
      w,
      variant === 'box-slide'
        ? L(`Khối hộp chữ nhật trượt (không lăn) · θ = ${deg.toFixed(0)}°`, `Rectangular box slides · θ = ${deg.toFixed(0)}°`, '长方体滑动（不滚动）', '直方体は回転せず滑る', '상자는 회전 없이 미끄러짐')
        : variant === 'cylinder-roll'
          ? L(`Khối trụ tròn lăn không trượt (Δφ = Δs / R) · θ = ${deg.toFixed(0)}°`, `Cylinder rolls without slipping · θ = ${deg.toFixed(0)}°`, '圆柱无滑滚动', '円柱は滑らずに転がる', '원기둥은 미끄러지지 않고 구름')
          : L(`Khối cầu lăn không trượt (Δφ = Δs / R) · θ = ${deg.toFixed(0)}°`, `Sphere rolls without slipping · θ = ${deg.toFixed(0)}°`, '球体无滑滚动', '球は滑らずに転がる', '구는 미끄러지지 않고 구름'),
    )

    // Incline geometry
    const baseY = 198
    const endX = 398
    const len = 320
    const topX = endX - len * Math.cos(rad)
    const topY = baseY - len * Math.sin(rad)

    // Floor & ramp wedge
    ctx.save()
    ctx.fillStyle = '#e2e8f0'
    ctx.strokeStyle = '#475569'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(topX, topY)
    ctx.lineTo(endX, baseY)
    ctx.lineTo(topX, baseY)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    k12Line(ctx, 28, baseY, 430, baseY, '#334155', 2)

    // Angle arc
    ctx.save()
    ctx.strokeStyle = INK.amber
    ctx.lineWidth = 1.6
    ctx.beginPath()
    safeArc(ctx, endX, baseY, 40, Math.PI, Math.PI + rad)
    ctx.stroke()
    ctx.restore()
    textAt(ctx, `${deg.toFixed(0)}°`, endX - 54, baseY - 12, 10.5, INK.amber)

    // Motion distance s along ramp using real acceleration factor
    const g = 220
    const accFactor =
      variant === 'box-slide'
        ? Math.max(0.08, Math.sin(rad) - 0.14 * Math.cos(rad))
        : variant === 'cylinder-roll'
          ? (2 / 3) * Math.sin(rad)
          : (5 / 7) * Math.sin(rad)
    const maxS = len - 54
    const period = Math.sqrt((2 * maxS) / (g * accFactor)) + 0.45
    const phase = posMod(t + (p.run ? 0 : 0.7), period)
    const s = Math.min(maxS, 0.5 * g * accFactor * phase * phase)

    const ux = Math.cos(rad)
    const uy = Math.sin(rad)
    const nx = uy
    const ny = -ux

    const R = 20
    const px = topX + (26 + s) * ux + R * nx
    const py = topY + (26 + s) * uy + R * ny

    if (variant === 'box-slide') {
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(rad)
      roundCard(ctx, -22, -16, 44, 36, '#1d4ed8', '#93c5fd', 3)
      // Marker dot fixed on top face showing NO rotation
      circle(ctx, 10, -8, 4.5, '#9a3412', '#ea580c', 1.2)
      ctx.restore()
      k12Badge(ctx, w / 2, h - 34, 'Mặt phẳng → Trượt thẳng, góc quay Δφ = 0°', INK.blue, '#eff6ff')
    } else {
      const phi = s / R // Exact rolling without slipping: Δφ = Δs / R
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(phi)
      if (variant === 'cylinder-roll') {
        circle(ctx, 0, 0, R, '#0f766e', '#99f6e4', 2)
        k12Line(ctx, -R + 3, 0, R - 3, 0, '#0d9488', 1.5)
        k12Line(ctx, 0, -R + 3, 0, R - 3, '#0d9488', 1.5)
      } else {
        const grad =
          typeof ctx.createRadialGradient === 'function'
            ? ctx.createRadialGradient(-6, -6, 2, 0, 0, R)
            : null
        if (grad) {
          grad.addColorStop(0, '#fef3c7')
          grad.addColorStop(0.7, '#60a5fa')
          grad.addColorStop(1, '#1d4ed8')
        }
        ctx.beginPath()
        safeArc(ctx, 0, 0, R, 0, Math.PI * 2)
        ctx.fillStyle = grad ?? '#60a5fa'
        ctx.fill()
        ctx.strokeStyle = '#1e3a8a'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(0, 0, R * 0.96, R * 0.36, 0, 0, Math.PI * 2)
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
      // Bright rim marker dot to make rotation unmistakable
      circle(ctx, R - 5, 0, 4.5, '#7c2d12', '#ea580c', 1.2)
      ctx.restore()
      k12Badge(
        ctx,
        w / 2,
        h - 34,
        `Mặt cong → Lăn không trượt: Δφ = Δs / R = ${(phi * (180 / Math.PI)).toFixed(0)}°`,
        INK.green,
        '#ecfdf5',
      )
    }
    textAt(ctx, variant === 'box-slide' ? 'a = g(sinθ − μcosθ)' : variant === 'cylinder-roll' ? 'a = (2/3)g sinθ' : 'a = (5/7)g sinθ', 96, 52, 10.5, INK.muted)
  },
  true,
)

// 4. candle-oxygen-jar-primary
const CANDLE_OXYGEN_JAR_PRIMARY = registerSliderFigure(
  {
    id: 'candle-oxygen-jar-primary',
    subject: 'chemistry',
    label: L('Thí nghiệm nến cháy trong úp cốc (O₂ ≈ 1/5)', 'Candle in jar consumes ~1/5 O₂', '罩杯蜡烛消耗约1/5氧气', 'ろうそく実験と酸素約1/5', '촛불 실험과 산소 약 1/5'),
    w: 450,
    h: 260,
    fields: [],
    grades: ['p45', 'g6'],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.amber)) return
    drawBg(ctx, w, h)
    const t = safeTime(rawT)
    const u = posMod(t0(p.tune) + (p.run ? t * 0.14 : 0), 1)
    k12Title(ctx, w, L('Không khí có ~21% O₂ duy trì sự cháy', 'Air contains ~21% O₂ supporting combustion', '空气中约含21%氧气', '空気中の酸素は約21%', '공기 중 산소는 약 21%'))

    // Dish water
    const dishX = 68
    const dishY = 178
    const dishW = 196
    const dishH = 26
    const outsideWaterY = dishY + 6

    ctx.save()
    ctx.fillStyle = '#bae6fd'
    ctx.fillRect(dishX + 2, outsideWaterY, dishW - 4, dishH - 6)
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(dishX, dishY)
    ctx.lineTo(dishX, dishY + dishH)
    ctx.lineTo(dishX + dishW, dishY + dishH)
    ctx.lineTo(dishX + dishW, dishY)
    ctx.stroke()
    ctx.restore()

    // Inverted jar
    const jarX = 112
    const jarW = 108
    const jarTopY = 52
    const jarBottomY = dishY + dishH - 2
    const airColH = outsideWaterY - jarTopY // Full initial air column height (~132px)

    // Real science: water rises ONLY to ~21% (1/5) of the air column height — NEVER full!
    const riseFrac = clamp(u / 0.85, 0, 1) * 0.21
    const insideWaterY = outsideWaterY - riseFrac * airColH

    // Remaining gas (N2 etc.) inside jar
    ctx.save()
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)'
    ctx.fillRect(jarX + 2, jarTopY + 2, jarW - 4, Math.max(1, insideWaterY - jarTopY - 2))
    // Risen water column inside jar
    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(jarX + 2, insideWaterY, jarW - 4, Math.max(1, jarBottomY - insideWaterY))
    // Highlight meniscus
    ctx.strokeStyle = '#0369a1'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(jarX + 2, insideWaterY)
    ctx.lineTo(jarX + jarW - 2, insideWaterY)
    ctx.stroke()
    ctx.restore()

    // Candle
    const cx = jarX + jarW / 2
    roundCard(ctx, cx - 9, 134, 18, 66, '#b45309', '#fef3c7', 2)
    k12Line(ctx, cx, 134, cx, 125, '#1e293b', 1.6)

    // Flame shrinks and extinguishes when O2 is depleted (u >= 0.72)
    const o2Left = clamp(1 - u / 0.72, 0, 1)
    if (o2Left > 0.04) {
      const flicker = Math.sin(t * 14) * 1.5
      const fh = 6 + o2Left * 22
      const fw = 3 + o2Left * 7
      ctx.save()
      ctx.fillStyle = 'rgba(249,115,22,0.85)'
      ctx.beginPath()
      ctx.moveTo(cx, 126)
      ctx.quadraticCurveTo(cx - fw, 126 - fh * 0.45, cx + flicker, 126 - fh)
      ctx.quadraticCurveTo(cx + fw, 126 - fh * 0.45, cx, 126)
      ctx.fill()
      ctx.fillStyle = '#fef08a'
      ctx.beginPath()
      ctx.moveTo(cx, 125)
      ctx.quadraticCurveTo(cx - fw * 0.45, 125 - fh * 0.35, cx + flicker * 0.4, 125 - fh * 0.62)
      ctx.quadraticCurveTo(cx + fw * 0.45, 125 - fh * 0.35, cx, 125)
      ctx.fill()
      ctx.restore()
    } else {
      // Wispy smoke after candle goes out
      const smokeShift = Math.sin(t * 3) * 4
      ctx.save()
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(cx, 123)
      ctx.quadraticCurveTo(cx + smokeShift, 108, cx - smokeShift * 0.6, 94)
      ctx.stroke()
      ctx.restore()
      textBold(ctx, 'Nến tắt!', cx, 82, 11, INK.red)
    }

    // Jar glass outline
    ctx.save()
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(jarX, jarBottomY)
    ctx.lineTo(jarX, jarTopY + 12)
    ctx.quadraticCurveTo(jarX, jarTopY, jarX + 12, jarTopY)
    ctx.lineTo(jarX + jarW - 12, jarTopY)
    ctx.quadraticCurveTo(jarX + jarW, jarTopY, jarX + jarW, jarTopY + 12)
    ctx.lineTo(jarX + jarW, jarBottomY)
    ctx.stroke()
    ctx.restore()

    // 1/5 reference mark on glass wall
    const markY = outsideWaterY - airColH * 0.21
    k12Line(ctx, jarX - 8, markY, jarX + jarW + 8, markY, INK.red, 1.3, true)
    k12Line(ctx, jarX - 8, outsideWaterY, jarX, outsideWaterY, '#475569', 1.2)

    // Right: Clear annotation card & O2 gauge
    roundCard(ctx, 278, 52, 148, 148, '#cbd5e1', '#ffffff', 10)
    const o2Pct = Math.round(o2Left * 21)
    textBold(ctx, `O₂ còn lại: ${o2Pct}%`, 352, 72, 12, o2Pct > 4 ? INK.blue : INK.red)
    roundCard(ctx, 296, 86, 112, 14, '#cbd5e1', '#f1f5f9', 6)
    if (o2Pct > 0) {
      roundCard(ctx, 296, 86, Math.max(4, (112 * o2Pct) / 21), 14, INK.sky, '#38bdf8', 6)
    }

    textLeft(ctx, '~4/5 còn lại', 292, 124, 11, INK.text)
    textLeft(ctx, '(chủ yếu N₂ ≈ 78%)', 292, 139, 9.8, INK.muted)
    textLeft(ctx, '~1/5 (O₂ đã dùng)', 292, 162, 11, INK.sky)
    textLeft(ctx, '→ Nước dâng ~21%', 292, 177, 9.8, INK.blue)

    k12Badge(
      ctx,
      w / 2,
      h - 34,
      'Nước CHỈ dâng ~1/5 cột khí (O₂ hết → tắt), KHÔNG đầy bình',
      INK.amber,
      '#fffbeb',
    )
  },
  true,
)

// 5. lungs-diaphragm-primary
const LUNGS_DIAPHRAGM_PRIMARY = registerSliderFigure(
  {
    id: 'lungs-diaphragm-primary',
    subject: 'biology',
    label: L('Cơ hoành hô hấp & trao đổi khí phế nang', 'Diaphragm breathing & alveoli gas exchange', '膈肌呼吸与肺泡气体交换', '横隔膜呼吸と肺胞ガス交換', '횡격막 호흡과 폐포 기체 교환'),
    w: 450,
    h: 265,
    fields: ['variant'],
    grades: ['p3', 'p45', 'g8'],
    variants: [
      V('inhale-exhale', 'Mô hình lồng ngực (Hít/Thở)', 'Bell-jar model', '钟罩膈肌模型', '肺モデル(吸気・呼気)', '호흡 모형(들숨·날숨)'),
      V('gas-alveoli', 'Trao đổi O₂/CO₂ ở phế nang', 'Alveoli gas exchange', '肺泡气体交换', '肺胞でのガス交換', '폐포 기체 교환'),
    ],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const t = safeTime(rawT)
    const variant = p.variant || 'inhale-exhale'

    if (variant === 'gas-alveoli') {
      k12Title(ctx, w, L('Khuếch tán khí O₂ và CO₂ qua thành phế nang', 'Gas diffusion across alveolar-capillary barrier', '肺泡-毛细血管气体扩散', '肺胞と毛細血管のガス拡散', '폐포-모세혈관 기체 확산'))
      // Alveolus sac
      circle(ctx, 174, 118, 62, '#0284c7', '#e0f2fe', 2.4)
      textBold(ctx, 'Phế nang', 174, 80, 11.5, INK.sky)
      textAt(ctx, 'PO₂ cao · PCO₂ thấp', 174, 96, 9.8, INK.muted)

      // Capillary tube wrapping around right/bottom side
      ctx.save()
      ctx.strokeStyle = '#991b1b'
      ctx.lineWidth = 30
      ctx.lineCap = 'round'
      ctx.beginPath()
      safeArc(ctx, 174, 118, 86, -Math.PI * 0.35, Math.PI * 0.65)
      ctx.stroke()
      ctx.strokeStyle = '#fecaca'
      ctx.lineWidth = 24
      ctx.stroke()
      ctx.restore()

      // Moving RBCs turning from venous (dark purple-red) to arterial (bright red)
      const speed = 0.25 + clamp(t0(p.tune), 0, 1) * 0.45
      for (let i = 0; i < 6; i += 1) {
        const prog = posMod(t * speed + i / 6, 1)
        const ang = -Math.PI * 0.35 + prog * Math.PI
        const rx = 174 + Math.cos(ang) * 86
        const ry = 118 + Math.sin(ang) * 86
        const col = prog < 0.4 ? '#7e22ce' : prog < 0.6 ? '#be123c' : '#dc2626'
        circle(ctx, rx, ry, 7.5, '#450a0a', col, 1.1)
      }

      // Diffusion arrows
      drawArrow(ctx, 198, 126, 250, 134, INK.sky, 2.4, 8)
      textBold(ctx, 'O₂ →', 216, 114, 11.5, INK.sky)
      drawArrow(ctx, 240, 166, 190, 148, INK.amber, 2.4, 8)
      textBold(ctx, '← CO₂', 218, 174, 11.5, INK.amber)

      // Side legend
      roundCard(ctx, 294, 54, 136, 142, '#cbd5e1', '#ffffff', 10)
      textBold(ctx, 'Mao mạch máu', 362, 74, 11.5, INK.red)
      circle(ctx, 314, 102, 6, '#450a0a', '#7e22ce', 1)
      textLeft(ctx, 'Máu đến (giàu CO₂)', 326, 102, 9.8, INK.muted)
      circle(ctx, 314, 126, 6, '#450a0a', '#dc2626', 1)
      textLeft(ctx, 'Máu đi (giàu O₂)', 326, 126, 9.8, INK.red)
      textAt(ctx, 'Khuếch tán thụ động', 362, 158, 10, INK.text)
      textAt(ctx, 'nồng độ cao → thấp', 362, 174, 9.8, INK.green)

      k12Badge(ctx, w / 2, h - 35, 'O₂ đi vào máu (nuôi cơ thể) · CO₂ thoát ra phế nang (thở ra)', INK.sky, '#f0f9ff')
      return
    }

    // Bell-jar diaphragm model obeying Boyle's law
    const phi = posMod(t0(p.tune) + (p.run ? t * 0.25 : 0), 1) * Math.PI * 2
    const inhaleFrac = (1 - Math.cos(phi)) / 2 // 0 = exhaled (dome up), 1 = inhaled (flat down)
    const movingDown = Math.sin(phi) >= 0

    k12Title(ctx, w, L('Cơ chế hô hấp: Định luật Boyle (V tăng → P giảm)', 'Breathing mechanics (Boyle’s law)', '呼吸机制（玻意耳定律）', '呼吸の仕組み（ボイルの法則）', '호흡 원리 (보일의 법칙)'))

    // Bell jar body
    const jx = 92
    const jw = 136
    const topY = 58
    const botY = 186
    ctx.save()
    ctx.fillStyle = '#f0f9ff'
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(jx, botY)
    ctx.lineTo(jx, topY + 26)
    ctx.quadraticCurveTo(jx, topY, jx + jw / 2, topY)
    ctx.quadraticCurveTo(jx + jw, topY, jx + jw, topY + 26)
    ctx.lineTo(jx + jw, botY)
    ctx.stroke()
    ctx.restore()

    // Trachea & bronchi
    const midX = jx + jw / 2
    roundCard(ctx, midX - 7, 38, 14, 58, '#475569', '#e2e8f0', 4)
    k12Line(ctx, midX, 94, midX - 24, 114, '#475569', 6)
    k12Line(ctx, midX, 94, midX + 24, 114, '#475569', 6)

    // Lungs (balloons) expand with inhaleFrac
    const lungRx = 18 + inhaleFrac * 15
    const lungRy = 22 + inhaleFrac * 14
    ctx.save()
    ctx.fillStyle = '#fca5a5'
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.ellipse(midX - 28, 128, Math.max(4, lungRx), Math.max(4, lungRy), 0.12, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(midX + 28, 128, Math.max(4, lungRx), Math.max(4, lungRy), -0.12, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // Diaphragm rubber sheet (domes up when exhaled, flattens down when inhaled)
    const domeOffset = (1 - inhaleFrac) * -28 + inhaleFrac * 12
    ctx.save()
    ctx.strokeStyle = '#7c3aed'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(jx, botY)
    ctx.quadraticCurveTo(midX, botY + domeOffset, jx + jw, botY)
    ctx.stroke()
    ctx.restore()

    // Diaphragm motion arrow
    if (movingDown) {
      drawArrow(ctx, midX, botY + 12, midX, botY + 32, INK.violet, 2.2, 6)
      // Air rushing IN arrow at trachea
      drawArrow(ctx, midX, 24, midX, 46, INK.sky, 2.4, 7)
    } else {
      drawArrow(ctx, midX, botY + 30, midX, botY + 10, INK.violet, 2.2, 6)
      // Air rushing OUT arrow at trachea
      drawArrow(ctx, midX, 46, midX, 24, INK.amber, 2.4, 7)
    }

    // Status panel
    roundCard(ctx, 258, 56, 168, 140, '#cbd5e1', '#ffffff', 10)
    const stateLabel = movingDown ? 'ĐANG HÍT VÀO' : 'ĐANG THỞ RA'
    k12Badge(
      ctx,
      342,
      78,
      stateLabel,
      movingDown ? INK.sky : INK.amber,
      movingDown ? '#f0f9ff' : '#fffbeb',
    )
    textLeft(ctx, movingDown ? '• Cơ hoành hạ xuống' : '• Cơ hoành vồng lên', 270, 108, 10.6, INK.text)
    textLeft(ctx, movingDown ? '• Thể tích V tăng' : '• Thể tích V giảm', 270, 128, 10.6, INK.text)
    textLeft(ctx, movingDown ? '• P_phổi < P_khí quyển' : '• P_phổi > P_khí quyển', 270, 148, 10.6, movingDown ? INK.blue : INK.red)
    textLeft(ctx, movingDown ? '• Khí tràn VÀO phổi' : '• Khí đẩy RA ngoài', 270, 168, 10.6, movingDown ? INK.green : INK.amber)

    k12Badge(
      ctx,
      w / 2,
      h - 34,
      `Độ phồng phổi: ${Math.round(inhaleFrac * 100)}% · Cơ hoành điều khiển áp suất`,
      INK.violet,
      '#f5f3ff',
    )
  },
  true,
)

// 6. phototropism-germination
const PHOTOTROPISM_GERMINATION = registerSliderFigure(
  {
    id: 'phototropism-germination',
    subject: 'biology',
    label: L('Hướng sáng (Auxin) & Hướng đất của hạt nảy mầm', 'Phototropism & geotropism', '向光性与向地性', '光屈性と重力屈性', '굴광성과 굴중성'),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['p45', 'g7', 'g11'],
    variants: [
      V('phototropism', 'Hướng sáng (Auxin dồn phía tối)', 'Phototropism (Auxin)', '向光性', '光屈性(オーキシン)', '굴광성(옥신)'),
      V('geotropism', 'Hướng đất (Rễ xuống / Chồi lên)', 'Geotropism (Root/Shoot)', '向地性', '重力屈性', '굴중성'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const u = clamp(t0(p.tune), 0, 1)

    if (p.variant === 'geotropism') {
      k12Title(ctx, w, L('Hướng đất của hạt đậu nảy mầm nằm ngang', 'Gravitropism of horizontal bean seed', '水平萌发豆种的向地性', '横向き発芽種子の重力屈性', '수평 발아 콩의 굴중성'))
      // Soil cross-section
      ctx.save()
      ctx.fillStyle = '#fef3c7'
      ctx.fillRect(28, 128, 404, 84)
      ctx.strokeStyle = '#92400e'
      ctx.lineWidth = 1.6
      ctx.strokeRect(28, 128, 404, 84)
      ctx.restore()

      // Gravity arrow on left
      drawArrow(ctx, 56, 56, 56, 178, INK.red, 2.4, 8)
      textBold(ctx, 'g ↓', 56, 44, 12, INK.red)

      // Horizontal bean seed in center
      const sx = 210
      const sy = 128
      ctx.save()
      ctx.fillStyle = '#a16207'
      ctx.strokeStyle = '#451a03'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(sx, sy, 26, 18, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      // Radicle (root) ALWAYS bends DOWN (positive gravitropism)
      const rootLen = 0.25 + u * 0.75
      ctx.save()
      ctx.strokeStyle = '#92400e'
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(sx + 22, sy + 2)
      ctx.quadraticCurveTo(sx + 56, sy + 4, sx + 52 + 12 * rootLen, sy + 18 + 58 * rootLen)
      ctx.stroke()
      ctx.strokeStyle = '#fde68a'
      ctx.lineWidth = 3.5
      ctx.stroke()
      ctx.restore()

      // Plumule (shoot) ALWAYS bends UP (negative gravitropism)
      ctx.save()
      ctx.strokeStyle = INK.green
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(sx - 22, sy - 2)
      ctx.quadraticCurveTo(sx - 64, sy - 6, sx - 64 - 8 * rootLen, sy - 16 - 58 * rootLen)
      ctx.stroke()
      ctx.restore()
      // Little leaves
      if (rootLen > 0.45) {
        const lx = sx - 64 - 8 * rootLen
        const ly = sy - 16 - 58 * rootLen
        ctx.save()
        ctx.fillStyle = '#22c55e'
        ctx.beginPath()
        ctx.ellipse(lx - 10, ly - 4, 10, 5, -0.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.ellipse(lx + 10, ly - 4, 10, 5, 0.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      textBold(ctx, 'Chồi hướng đất ÂM (lên)', 142, 60, 11, INK.green)
      textBold(ctx, 'Rễ hướng đất DƯƠNG (xuống)', 326, 178, 11, '#92400e')
      k12Badge(ctx, w / 2, h - 34, 'Đặt nằm ngang, rễ luôn quay xuống & thân luôn vươn lên', INK.green, '#ecfdf5')
      return
    }

    // Phototropism
    k12Title(ctx, w, L('Hướng sáng: Auxin dồn phía tối làm thân uốn về phía sáng', 'Phototropism: Auxin accumulates on shaded side', '向光性：生长素偏向背光侧', '光屈性：オーキシンが影側に偏る', '굴광성: 옥신이 그늘진 쪽에 축적'))
    const lightBias = (u - 0.5) * 2 // -1 left, 0 top, +1 right
    const sunX = 165 + lightBias * 105
    const sunY = 58 + Math.abs(lightBias) * 28

    // Sun icon + rays
    circle(ctx, sunX, sunY, 16, INK.amber, '#fde047', 2)
    drawArrow(ctx, sunX, sunY + 18, 165 + lightBias * 20, 128, '#f59e0b', 1.6, 6)

    // Soil pot
    roundCard(ctx, 132, 182, 66, 26, '#78350f', '#d97706', 4)

    // Bending shoot TOWARD lightBias
    const tipX = 165 + lightBias * 44
    const tipY = 104 + Math.abs(lightBias) * 10
    ctx.save()
    ctx.strokeStyle = INK.green
    ctx.lineWidth = 18
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(165, 182)
    ctx.quadraticCurveTo(165, 140, tipX, tipY)
    ctx.stroke()
    ctx.strokeStyle = '#86efac'
    ctx.lineWidth = 12
    ctx.stroke()
    ctx.restore()

    // Auxin dots concentrate on the SHADED side (opposite lightBias)
    const shadeDir = lightBias >= 0 ? -1 : 1
    const auxinCount = Math.abs(lightBias) > 0.12 ? 9 : 6
    for (let i = 0; i < auxinCount; i += 1) {
      const f = (i + 1) / (auxinCount + 1)
      const cx = (1 - f) * (1 - f) * 165 + 2 * (1 - f) * f * 165 + f * f * tipX
      const cy = (1 - f) * (1 - f) * 182 + 2 * (1 - f) * f * 140 + f * f * tipY
      const offset = Math.abs(lightBias) > 0.12 ? shadeDir * 5.5 : (i % 2 === 0 ? -4 : 4)
      circle(ctx, cx + offset, cy, 2.8, '#b45309', '#f59e0b', 0.9)
    }

    // Magnified cell comparison inset
    roundCard(ctx, 294, 48, 142, 152, '#cbd5e1', '#ffffff', 10)
    textBold(ctx, 'Phóng đại tế bào', 365, 66, 10.8, INK.text)
    const litH = 14
    const shadeH = 14 + Math.abs(lightBias) * 12
    const leftH = shadeDir < 0 ? shadeH : litH
    const rightH = shadeDir > 0 ? shadeH : litH
    for (let r = 0; r < 3; r += 1) {
      roundCard(ctx, 326, 86 + r * (leftH + 3), 24, leftH, shadeDir < 0 ? INK.amber : INK.green, shadeDir < 0 ? '#fef3c7' : '#dcfce7', 3)
      roundCard(ctx, 376, 86 + r * (rightH + 3), 24, rightH, shadeDir > 0 ? INK.amber : INK.green, shadeDir > 0 ? '#fef3c7' : '#dcfce7', 3)
    }
    textAt(ctx, shadeDir < 0 ? 'Tối (dài)' : 'Sáng', 338, 184, 9.5, shadeDir < 0 ? INK.amber : INK.green)
    textAt(ctx, shadeDir > 0 ? 'Tối (dài)' : 'Sáng', 388, 184, 9.5, shadeDir > 0 ? INK.amber : INK.green)

    k12Badge(
      ctx,
      w / 2,
      h - 34,
      Math.abs(lightBias) < 0.12
        ? 'Ánh sáng đều từ đỉnh → auxin phân bố đều → mọc thẳng'
        : 'Auxin dồn phía tối → tế bào dài nhanh hơn → thân uốn về phía sáng',
      INK.amber,
      '#fffbeb',
    )
  },
)

// 7. irrational-sqrt-spiral
const IRRATIONAL_SQRT_SPIRAL = registerSliderFigure(
  {
    id: 'irrational-sqrt-spiral',
    subject: 'math',
    label: L('Dựng √2 trên trục số & Xoắn ốc Theodorus', 'Construct √2 & Spiral of Theodorus', '数轴作√2与西奥多罗斯螺旋', '√2の作図とテオドロスの螺旋', '√2 작도와 테오도로스 나선'),
    w: 460,
    h: 265,
    fields: ['variant'],
    grades: ['g7'],
    variants: [
      V('number-line-sqrt2', 'Dựng √2 và √3 bằng compa', 'Construct √2 & √3', '作 √2 与 √3', '√2・√3の作図', '√2, √3 작도'),
      V('theodorus', 'Xoắn ốc căn bậc hai (1 → 12)', 'Theodorus spiral', '平方根螺旋', 'テオドロスの螺旋', '제곱근 나선'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    drawBg(ctx, w, h)
    const u = clamp(t0(p.tune), 0, 1)

    if (p.variant === 'theodorus') {
      const n = Math.max(1, Math.min(12, Math.round(1 + u * 11)))
      k12Title(ctx, w, L(`Xoắn ốc Theodorus (n = 1 → ${n}, cạnh huyền √${n + 1})`, `Spiral of Theodorus (√2 → √${n + 1})`, `平方根螺旋 (n=${n})`, `テオドロスの螺旋 (n=${n})`, `테오도로스 나선 (n=${n})`))

      const ox = 192
      const oy = 124
      const unit = 23
      let ang = 0
      const pts: Array<[number, number]> = [[ox + unit, oy]]

      for (let k = 1; k <= n; k += 1) {
        const rNext = Math.sqrt(k + 1)
        const angNext = ang + Math.atan(1 / Math.sqrt(k))
        const px = ox + Math.cos(angNext) * rNext * unit
        const py = oy - Math.sin(angNext) * rNext * unit
        const prev = pts[pts.length - 1]
        const fillHues = ['#dbeafe', '#dcfce7', '#fef3c7', '#fee2e2', '#f3e8ff', '#cffafe']
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(ox, oy)
        ctx.lineTo(prev[0], prev[1])
        ctx.lineTo(px, py)
        ctx.closePath()
        ctx.fillStyle = fillHues[(k - 1) % fillHues.length]
        ctx.fill()
        ctx.strokeStyle = k === n ? INK.violet : '#334155'
        ctx.lineWidth = k === n ? 2.2 : 1.3
        ctx.stroke()
        ctx.restore()

        // Label last hypotenuse cleanly
        if (k === n || k <= 4) {
          const mx = (ox + px) / 2
          const my = (oy + py) / 2
          textAt(ctx, `√${k + 1}`, mx, my, k === n ? 10.5 : 9, k === n ? INK.violet : '#334155')
        }
        pts.push([px, py])
        ang = angNext
      }
      circle(ctx, ox, oy, 3, INK.text, INK.text, 1)
      roundCard(ctx, 326, 56, 114, 134, '#cbd5e1', '#ffffff', 10)
      textBold(ctx, `Tam giác #${n}`, 383, 76, 11, INK.violet)
      textAt(ctx, `Cạnh 1: √${n}`, 383, 102, 10.5, INK.muted)
      textAt(ctx, 'Cạnh 2: 1', 383, 120, 10.5, INK.muted)
      k12Line(ctx, 344, 136, 422, 136, '#e2e8f0', 1.2)
      textBold(ctx, `√${n + 1}`, 383, 154, 16, INK.blue)
      textAt(ctx, `≈ ${Math.sqrt(n + 1).toFixed(4)}`, 383, 174, 10.5, INK.text)

      k12Badge(ctx, w / 2, h - 34, 'Pythagore: (√n)² + 1² = n + 1 → Cạnh huyền = √(n+1)', INK.violet, '#f5f3ff')
      return
    }

    // number-line-sqrt2
    k12Title(ctx, w, L('Dựng điểm vô tỉ √2 và √3 trên trục số', 'Construct √2 and √3 on number line', '在数轴上构造 √2 与 √3', '数直線上に √2 と √3 を作図', '수직선에 √2와 √3 작도'))
    const x0 = 76
    const y0 = 176
    const unit = 122

    // Number line
    drawArrow(ctx, 42, y0, 420, y0, INK.text, 2, 8)
    for (let i = 0; i <= 2; i += 1) {
      const tx = x0 + i * unit
      k12Line(ctx, tx, y0 - 6, tx, y0 + 6, INK.text, 2)
      textBold(ctx, String(i), tx, y0 + 18, 12, INK.text)
    }

    // Step 1: unit square + diagonal sqrt(2)
    const sqAlpha = clamp(u / 0.35, 0, 1)
    if (sqAlpha > 0) {
      roundCard(ctx, x0, y0 - unit, unit, unit, '#94a3b8', 'rgba(219,234,254,0.45)', 0)
      k12Line(ctx, x0, y0, x0 + unit * sqAlpha, y0 - unit * sqAlpha, INK.blue, 2.4)
      if (sqAlpha > 0.7) textBold(ctx, '√2', x0 + unit * 0.45, y0 - unit * 0.56, 12, INK.blue)
      textAt(ctx, '1', x0 + unit / 2, y0 - unit - 10, 11, INK.muted)
      textAt(ctx, '1', x0 + unit + 12, y0 - unit / 2, 11, INK.muted)
    }

    // Step 2: compass arc dropping √2 ≈ 1.414 onto number line
    const arc2 = clamp((u - 0.3) / 0.35, 0, 1)
    const r2 = Math.SQRT2 * unit
    if (arc2 > 0) {
      ctx.save()
      ctx.strokeStyle = INK.blue
      ctx.lineWidth = 1.8
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      safeArc(ctx, x0, y0, r2, -Math.PI / 4, -Math.PI / 4 + arc2 * (Math.PI / 4))
      ctx.stroke()
      ctx.restore()
      if (arc2 > 0.92) {
        circle(ctx, x0 + r2, y0, 5, '#1e3a8a', INK.blue, 1.5)
        textBold(ctx, '√2 ≈ 1.414', x0 + r2, y0 + 24, 10.5, INK.blue)
      }
    }

    // Step 3: perpendicular of height 1 at √2 -> hypotenuse √3 -> arc to √3
    const arc3 = clamp((u - 0.65) / 0.35, 0, 1)
    const r3 = Math.sqrt(3) * unit
    if (arc3 > 0) {
      const px2 = x0 + r2
      k12Line(ctx, px2, y0, px2, y0 - unit, INK.violet, 1.8)
      k12Line(ctx, x0, y0, px2, y0 - unit, INK.violet, 2.2)
      const startAng = -Math.atan2(unit, r2)
      ctx.save()
      ctx.strokeStyle = INK.violet
      ctx.lineWidth = 1.8
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      safeArc(ctx, x0, y0, r3, startAng, startAng + arc3 * Math.abs(startAng))
      ctx.stroke()
      ctx.restore()
      if (arc3 > 0.9) {
        circle(ctx, x0 + r3, y0, 5, '#4c1d95', INK.violet, 1.5)
        textBold(ctx, '√3 ≈ 1.732', x0 + r3 + 16, y0 - 16, 10.5, INK.violet)
      }
    }

    k12Badge(ctx, w / 2, h - 34, '√2 = √(1²+1²) ≈ 1.414… · √3 = √((√2)²+1²) ≈ 1.732…', INK.blue, '#eff6ff')
  },
)

// 8. cylinder-cone-sphere-ratio
const CYLINDER_CONE_SPHERE_RATIO = registerSliderFigure(
  {
    id: 'cylinder-cone-sphere-ratio',
    subject: 'math',
    label: L('Tỉ lệ thể tích Archimedes: Nón : Cầu : Trụ = 1 : 2 : 3', 'Archimedes ratio 1 : 2 : 3', '阿基米德体积比 1:2:3', 'アルキメデスの体積比 1:2:3', '아르키메데스 부피비 1:2:3'),
    w: 460,
    h: 260,
    fields: [],
    grades: ['g9'],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.blue)) return
    drawBg(ctx, w, h)
    const u = clamp(t0(p.tune), 0, 1)
    k12Title(ctx, w, L('Định lý Archimedes (cùng bán kính R, chiều cao h = 2R)', 'Archimedes theorem (radius R, height 2R)', '阿基米德定理（同底R，高2R）', '同じ半径R・高さ2Rの立体比較', '반지름 R, 높이 2R 입체 비교'))

    const pourCone = clamp(u / 0.45, 0, 1) // 0 -> 1/3 cylinder
    const pourSphere = clamp((u - 0.45) / 0.5, 0, 1) // 0 -> 2/3 cylinder
    const cylFrac = (pourCone * 1 + pourSphere * 2) / 3

    const topY = 66
    const botY = 176
    const hh = botY - topY // 2R
    const rad = hh / 2

    // 1. Cone (1/3)
    const coneX = 90
    const coneRem = 1 - pourCone
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(coneX, topY)
    ctx.lineTo(coneX - rad * 0.85, botY)
    ctx.lineTo(coneX + rad * 0.85, botY)
    ctx.closePath()
    ctx.fillStyle = '#f1f5f9'
    ctx.fill()
    if (coneRem > 0.01) {
      ctx.save()
      ctx.clip()
      const lh = hh * Math.cbrt(coneRem) // accurate fill visual
      ctx.fillStyle = '#38bdf8'
      ctx.fillRect(coneX - rad, botY - lh, rad * 2, lh)
      ctx.restore()
    }
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
    textBold(ctx, 'Hình nón', coneX, 194, 11, INK.text)
    textAt(ctx, 'V = ⅔πR³ (1/3)', coneX, 209, 10, INK.sky)

    // 2. Sphere (2/3)
    const sphX = 224
    const sphCy = (topY + botY) / 2
    const sphRem = 1 - pourSphere
    ctx.save()
    ctx.beginPath()
    safeArc(ctx, sphX, sphCy, rad * 0.88, 0, Math.PI * 2)
    ctx.fillStyle = '#f1f5f9'
    ctx.fill()
    if (sphRem > 0.01) {
      ctx.save()
      ctx.clip()
      const lh = rad * 1.76 * sphRem
      ctx.fillStyle = '#818cf8'
      ctx.fillRect(sphX - rad, sphCy + rad * 0.88 - lh, rad * 2, lh)
      ctx.restore()
    }
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
    textBold(ctx, 'Hình cầu', sphX, 194, 11, INK.text)
    textAt(ctx, 'V = ⁴⁄₃πR³ (2/3)', sphX, 209, 10, INK.violet)

    // 3. Cylinder (3/3)
    const cylX = 358
    const cylW = rad * 1.7
    drawBeaker(ctx, cylX - cylW / 2, topY, cylW, hh, cylFrac, '#60a5fa', '#0f172a', [
      { frac: 1 / 3, label: '1/3' },
      { frac: 2 / 3, label: '2/3' },
      { frac: 1, label: '3/3' },
    ])
    textBold(ctx, 'Hình trụ', cylX, 194, 11, INK.text)
    textAt(ctx, 'V = 2πR³ (3/3)', cylX, 209, 10, INK.blue)

    // Pour arrows
    if (pourCone > 0.02 && pourCone < 0.98) {
      drawArrow(ctx, coneX + 26, topY - 10, cylX - 18, topY - 10, INK.sky, 2.2, 7)
    } else if (pourSphere > 0.02 && pourSphere < 0.98) {
      drawArrow(ctx, sphX + 34, topY - 10, cylX - 18, topY - 10, INK.violet, 2.2, 7)
    }

    k12Badge(
      ctx,
      w / 2,
      h - 32,
      `Tỉ lệ: 1 : 2 : 3 · Hình trụ đầy ${Math.round(cylFrac * 100)}%`,
      INK.blue,
      '#eff6ff',
    )
  },
)

// 9. submarine-archimedes-lab
const SUBMARINE_ARCHIMEDES_LAB = registerSliderFigure(
  {
    id: 'submarine-archimedes-lab',
    subject: 'physics',
    label: L('Tàu ngầm & Lực đẩy Archimedes (Nổi / Lơ lửng / Chìm)', 'Submarine buoyancy & ballast', '潜水艇浮力与压载水舱', '潜水艦の浮力とバラストタンク', '잠수함 부력과 밸러스트 탱크'),
    w: 460,
    h: 260,
    fields: [],
    grades: ['g8'],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.blue)) return
    drawBg(ctx, w, h)
    const t = safeTime(rawT)
    const b = clamp(t0(p.tune), 0, 1) // Ballast fill 0% -> 100%

    // Physics: P_hull = 0.68, P_ballast = 0.64 * b, F_A_max = 1.00
    // Equilibrium neutral buoyancy at b = 0.50!
    const weight = 0.68 + 0.64 * b
    const faFull = 1.0
    const diff = weight - faFull // <0 floats, ~0 hovers, >0 sinks

    const surfaceY = 74
    const seabedY = 204

    // Water background
    ctx.save()
    ctx.fillStyle = '#e0f2fe'
    ctx.fillRect(24, surfaceY, w - 48, seabedY - surfaceY)
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(24, seabedY, w - 48, 8)
    // Gentle surface waves
    ctx.strokeStyle = INK.sky
    ctx.lineWidth = 2.2
    ctx.beginPath()
    for (let x = 24; x <= w - 24; x += 6) {
      const wy = surfaceY + Math.sin(x * 0.06 + t * 2.5) * 2.5
      if (x === 24) ctx.moveTo(x, wy)
      else ctx.lineTo(x, wy)
    }
    ctx.stroke()
    ctx.restore()

    k12Title(ctx, w, L(`Tàu ngầm: Bơm nước khoang dằn ${Math.round(b * 100)}%`, `Submarine ballast fill: ${Math.round(b * 100)}%`, '潜水艇压载水舱调节', '潜水艦の浮力調整', '잠수함 밸러스트 조절'))

    // Depth position obeying sign of (P - F_A)
    const bob = Math.sin(t * 2.1) * 3
    let subY = 136 + bob
    if (Math.abs(diff) <= 0.04) {
      subY = 136 + bob
    } else if (diff < 0) {
      subY = surfaceY + 4 + Math.max(0, 1 - Math.abs(diff) / 0.32) * 56 + bob * 0.6
    } else {
      subY = 136 + Math.min(1, diff / 0.32) * 44 + bob * 0.3
    }

    const subX = 188
    // Effective F_A equals P when floating at the surface (reduced V_submerged)
    const atSurface = diff < -0.15
    const faShown = atSurface ? weight : faFull

    // Submarine hull
    ctx.save()
    ctx.fillStyle = '#475569'
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 2
    // Conning tower
    ctx.fillRect(subX - 16, subY - 30, 32, 18)
    ctx.strokeRect(subX - 16, subY - 30, 32, 18)
    // Main capsule
    ctx.beginPath()
    ctx.ellipse(subX, subY, 64, 21, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // Cutaway ballast tank showing fill %
    roundCard(ctx, subX - 36, subY - 10, 72, 20, '#94a3b8', '#f8fafc', 4)
    const fillH = Math.max(0, 18 * b)
    if (fillH > 0.5) {
      ctx.save()
      ctx.fillStyle = '#0284c7'
      ctx.fillRect(subX - 35, subY + 9 - fillH, 70, fillH)
      ctx.restore()
    }
    textAt(ctx, `Nước: ${Math.round(b * 100)}%`, subX, subY, 9.5, b > 0.5 ? '#ffffff' : INK.text)

    // Force vectors F_A (up) and P (down), proportional lengths
    const faLen = faShown * 52
    const pLen = weight * 52
    drawArrow(ctx, subX - 24, subY - 22, subX - 24, subY - 22 - faLen, INK.sky, 2.8, 8)
    textBold(ctx, `F_A=${faShown.toFixed(2)}`, subX - 66, subY - 32 - faLen * 0.45, 10.2, INK.sky)
    drawArrow(ctx, subX + 24, subY + 22, subX + 24, subY + 22 + Math.min(58, pLen), INK.red, 2.8, 8)
    textBold(ctx, `P=${weight.toFixed(2)}`, subX + 68, subY + 26 + Math.min(28, pLen * 0.45), 10.2, INK.red)

    // Info card
    roundCard(ctx, 304, 86, 126, 98, '#cbd5e1', '#ffffff', 10)
    const status = Math.abs(diff) <= 0.04 ? 'LƠ LỬNG' : diff < 0 ? 'NỔI LÊN' : 'CHÌM XUỐNG'
    const sColor = Math.abs(diff) <= 0.04 ? INK.green : diff < 0 ? INK.sky : INK.red
    textBold(ctx, status, 367, 108, 12, sColor)
    textAt(ctx, Math.abs(diff) <= 0.04 ? 'P ≈ F_A' : diff < 0 ? 'P < F_A (nổi)' : 'P > F_A (chìm)', 367, 130, 10.5, INK.text)
    textAt(ctx, 'F_A = d · V_chìm', 367, 152, 10, INK.muted)
    textAt(ctx, 'Bơm thêm → P↑', 367, 168, 9.8, INK.muted)

    k12Badge(
      ctx,
      w / 2,
      h - 32,
      atSurface
        ? 'Khi nổi trên mặt nước: V_chìm giảm nên F_A′ cân bằng đúng với P'
        : 'Khi ngập hẳn: F_A không đổi, tăng/giảm P bằng nước khoang dằn',
      sColor,
      '#f8fafc',
    )
  },
  true,
)

// 10. pitch-loudness-oscilloscope
const PITCH_LOUDNESS_OSCILLOSCOPE = registerDualSliderFigure(
  {
    id: 'pitch-loudness-oscilloscope',
    subject: 'physics',
    label: L('Dao động kí âm thanh: Độ cao (f) & Độ to (A)', 'Oscilloscope: Pitch (f) & Loudness (A)', '示波器：音调与响度', 'オシロスコープ：音の高さと大きさ', '오실로스코프: 음높이와 크기'),
    w: 460,
    h: 260,
    fields: [],
    grades: ['g7'],
  },
  (ctx, w, h, p, rawT, v0, v1) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const t = safeTime(rawT)
    const freq = Math.round(100 + v0 * 780) // 100 -> 880 Hz
    const amp = 0.14 + v1 * 0.86
    const dB = Math.round(35 + v1 * 55) // 35 -> 90 dB
    const periodMs = 1000 / freq

    k12Title(ctx, w, L(`Sóng âm trên dao động kí: ${freq} Hz · ~${dB} dB`, `Audio wave: ${freq} Hz · ~${dB} dB`, `声波：${freq} Hz · ${dB} dB`, `音波：${freq} Hz · ${dB} dB`, `음파: ${freq} Hz · ${dB} dB`))

    // Dark oscilloscope screen
    const sx = 28
    const sy = 38
    const sw = w - 56
    const sh = 148
    roundCard(ctx, sx, sy, sw, sh, '#334155', '#0f172a', 10)

    // Graticule grid
    for (let i = 1; i < 8; i += 1) {
      k12Line(ctx, sx + (sw * i) / 8, sy + 2, sx + (sw * i) / 8, sy + sh - 2, 'rgba(148,163,184,0.18)', 1)
    }
    for (let j = 1; j < 4; j += 1) {
      k12Line(ctx, sx + 2, sy + (sh * j) / 4, sx + sw - 2, sy + (sh * j) / 4, 'rgba(148,163,184,0.18)', 1)
    }
    const midY = sy + sh / 2
    k12Line(ctx, sx + 2, midY, sx + sw - 2, midY, 'rgba(56,189,248,0.35)', 1.2)

    // Sine wave y = A sin(kx - ωt)
    const cycles = (freq / 100) * 1.15
    const phase = p.run ? t * (2 + v0 * 5) : t * 0.0
    const maxAmpPx = sh * 0.41
    ctx.save()
    ctx.strokeStyle = '#34d399'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    for (let i = 0; i <= 180; i += 1) {
      const f = i / 180
      const x = sx + 8 + f * (sw - 16)
      const y = midY - Math.sin(f * cycles * Math.PI * 2 - phase) * amp * maxAmpPx
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.restore()

    // Readout strip
    const pitchText = freq < 260 ? 'Âm TRẦM' : freq < 520 ? 'Âm TRUNG' : 'Âm BỔNG'
    const loudText = dB < 52 ? 'Âm NHỎ' : dB < 74 ? 'VỪA' : 'Âm TO'
    k12Badge(ctx, 108, h - 54, `${freq} Hz (${pitchText})`, INK.sky, '#f0f9ff')
    k12Badge(ctx, 232, h - 54, `T = ${periodMs.toFixed(1)} ms`, INK.violet, '#f5f3ff')
    k12Badge(ctx, 354, h - 54, `~${dB} dB (${loudText})`, INK.amber, '#fffbeb')
  },
  true,
  () => ['Tần số f (Độ cao)', 'Biên độ A (Độ to)'],
  [0.35, 0.55],
)

// 11. ocean-tides-moon-sun
const OCEAN_TIDES_MOON_SUN = registerSliderFigure(
  {
    id: 'ocean-tides-moon-sun',
    subject: 'physics',
    label: L('Thủy triều: 2 bướu đối xứng (Triều cường / Triều kém)', 'Ocean tides: Spring & Neap tides', '潮汐：大潮与小潮', '潮汐：大潮と小潮', '조수: 사리와 조금'),
    w: 460,
    h: 265,
    fields: [],
    grades: ['g6', 'g10'],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.sky)) return
    drawBg(ctx, w, h, '#0f172a')
    const t = safeTime(rawT)
    const theta = posMod(t0(p.tune) + (p.run ? t * 0.08 : 0), 1) * Math.PI * 2
    const deg = Math.round((theta * 180) / Math.PI) % 360

    ctx.save()
    ctx.fillStyle = '#f8fafc'
    ctx.font = '600 12.5px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Thủy triều (2 bướu đối xứng)', w / 2, 18)
    ctx.restore()

    const ex = 186
    const ey = 122
    const orbitR = 78

    // Sun fully inside the right side of the dark navy card with warm rays
    const sunX = w - 42
    const sunY = ey
    circle(ctx, sunX, sunY, 20, '#f59e0b', '#fbbf24', 2)
    textAt(ctx, 'Mặt Trời', sunX, sunY - 31, 9.8, '#fde047')
    for (let dy = -26; dy <= 26; dy += 13) {
      k12Line(ctx, sunX - 28, ey + dy, sunX - 78, ey + dy, 'rgba(253,224,71,0.38)', 1.2, true)
    }

    // Moon orbit circle
    ctx.save()
    ctx.strokeStyle = 'rgba(148,163,184,0.35)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    safeArc(ctx, ex, ey, orbitR, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Earth-Moon axis
    const mx = ex + Math.cos(theta) * orbitR
    const my = ey - Math.sin(theta) * orbitR
    k12Line(ctx, ex - Math.cos(theta) * 54, ey + Math.sin(theta) * 54, mx, my, 'rgba(125,211,252,0.45)', 1.2, true)

    // REAL PHYSICS: Symmetric ellipse aligned strictly with Earth–Moon axis!
    // Max bulge (Triều cường / Spring) at θ ≈ 0°, 180°; Min bulge (Triều kém / Neap) at θ ≈ 90°, 270°
    const align = Math.cos(theta) * Math.cos(theta) // 1 at 0/180, 0 at 90/270
    const earthR = 23
    const bulgeMajor = earthR + 10 + 13 * align
    const bulgeMinor = earthR + 4 - 3 * align

    ctx.save()
    ctx.translate(ex, ey)
    ctx.rotate(-theta)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)'
    ctx.strokeStyle = '#7dd3fc'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.ellipse(0, 0, Math.max(4, bulgeMajor), Math.max(4, bulgeMinor), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // Keep "Triều lên" horizontal & placed cleanly away from the Moon disc
    const lb1x = ex + Math.cos(theta) * (bulgeMajor + 18)
    const lb1y = ey - Math.sin(theta) * (bulgeMajor + 18)
    const lb2x = ex - Math.cos(theta) * (bulgeMajor + 22)
    const lb2y = ey + Math.sin(theta) * (bulgeMajor + 22)
    const awayFromMoon = Math.hypot(lb1x - mx, lb1y - my) >= 26
    if (awayFromMoon) {
      textAt(ctx, 'Triều lên', lb1x, lb1y + (Math.sin(theta) > 0 ? 10 : -10), 8.6, '#7dd3fc')
    }
    textAt(ctx, 'Triều lên', lb2x, lb2y + (Math.sin(theta) >= 0 ? 12 : -12), 8.6, '#7dd3fc')

    // Solid Earth disc (lit right half faces Sun)
    ctx.save()
    ctx.beginPath()
    safeArc(ctx, ex, ey, earthR, 0, Math.PI * 2)
    ctx.fillStyle = '#1e3a8a'
    ctx.fill()
    ctx.beginPath()
    safeArc(ctx, ex, ey, earthR, -Math.PI / 2, Math.PI / 2)
    ctx.fillStyle = '#2563eb'
    ctx.fill()
    ctx.strokeStyle = '#93c5fd'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    safeArc(ctx, ex, ey, earthR, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    textAt(ctx, 'Trái Đất', ex, ey, 8.8, '#f8fafc')

    // Moon with accurate solar illumination (right side always lit)
    ctx.save()
    ctx.beginPath()
    safeArc(ctx, mx, my, 11, 0, Math.PI * 2)
    ctx.fillStyle = '#334155'
    ctx.fill()
    ctx.beginPath()
    safeArc(ctx, mx, my, 11, -Math.PI / 2, Math.PI / 2)
    ctx.fillStyle = '#e2e8f0'
    ctx.fill()
    ctx.strokeStyle = '#cbd5e1'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    safeArc(ctx, mx, my, 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    textAt(ctx, 'Mặt Trăng', mx, my - 18, 8.8, '#e2e8f0')

    // Status readout — raised cleanly above the slider track
    const isSpring = align >= 0.7
    const isNeap = align <= 0.25
    const tideName = isSpring
      ? 'TRIỀU CƯỜNG (Spring tide)'
      : isNeap
        ? 'TRIỀU KÉM (Neap tide)'
        : 'Triều trung gian'
    k12Badge(
      ctx,
      w / 2,
      h - 46,
      `θ = ${deg}° · ${tideName}`,
      isSpring ? '#f59e0b' : isNeap ? '#94a3b8' : '#38bdf8',
      '#1e293b',
    )
  },
  true,
)

// 12. breaker-short-circuit-safety
const BREAKER_SHORT_CIRCUIT_SAFETY = registerSliderFigure(
  {
    id: 'breaker-short-circuit-safety',
    subject: 'physics',
    label: L('Aptomat bảo vệ: Quá tải & Đoản mạch (220 V / 10 A)', 'Breaker safety: Overload & short circuit', '断路器保护：过载与短路', 'ブレーカー保護：過負荷と短絡', '차단기 보호: 과부하와 합선'),
    w: 460,
    h: 260,
    fields: ['variant'],
    grades: ['g8', 'g9'],
    variants: [
      V('overload', 'Quá tải (bật 1 → 4 thiết bị)', 'Overload (1→4 loads)', '过载保护', '過負荷', '과부하'),
      V('short-circuit', 'Đoản mạch (dây chạm chập)', 'Short circuit', '短路保护', '短絡(ショート)', '합선'),
    ],
  },
  (ctx, w, h, p, rawT) => {
    if (tinyGuard(ctx, w, h, INK.red)) return
    drawBg(ctx, w, h)
    const t = safeTime(rawT)
    const u = clamp(t0(p.tune), 0, 1)

    if (p.variant === 'short-circuit') {
      k12Title(ctx, w, L('Đoản mạch (R → 0): Dòng tăng vọt → Aptomat NGẮT ngay!', 'Short circuit (R→0): Surge trips breaker!', '短路保护：电流骤增触发跳闸', '短絡：大電流でブレーカー遮断', '합선: 과전류 발생 → 차단기 작동'))
      const shorted = u >= 0.5
      // Power source & rails
      roundCard(ctx, 26, 76, 62, 74, INK.text, '#fffbeb', 8)
      textBold(ctx, '220 V', 57, 113, 12, INK.amber)
      // Top live wire + breaker
      k12Line(ctx, 88, 92, 146, 92, INK.red, 2.6)
      roundCard(ctx, 146, 72, 62, 38, shorted ? INK.red : INK.green, shorted ? '#fee2e2' : '#ecfdf5', 6)
      textAt(ctx, 'Aptomat', 177, 84, 9.5, INK.text)
      if (!shorted) {
        k12Line(ctx, 156, 98, 198, 98, INK.green, 3)
      } else {
        k12Line(ctx, 156, 98, 190, 82, INK.red, 3)
        textBold(ctx, 'NGẮT!', 177, 101, 9, INK.red)
      }
      k12Line(ctx, 208, 92, 384, 92, shorted ? '#94a3b8' : INK.red, 2.6)
      // Bottom neutral wire
      k12Line(ctx, 88, 134, 384, 134, INK.blue, 2.6)

      // Short-circuit bypass wire
      k12Line(ctx, 266, 92, 266, 104, INK.amber, 2.2)
      k12Line(ctx, 266, 122, 266, 134, INK.amber, 2.2)
      if (shorted) {
        k12Line(ctx, 266, 104, 266, 122, INK.red, 3)
        // Spark flash
        circle(ctx, 266, 113, 11 + Math.sin(t * 25) * 2, INK.red, '#fef08a', 2)
      } else {
        k12Line(ctx, 266, 104, 278, 118, INK.amber, 2.4)
      }
      textAt(ctx, 'Dây tắt', 266, 152, 9.8, shorted ? INK.red : INK.muted)

      // Load lamp on right
      circle(ctx, 384, 113, 18, shorted ? '#94a3b8' : INK.amber, shorted ? '#f1f5f9' : '#fef3c7', 2)
      textAt(ctx, 'Đèn', 384, 113, 10, shorted ? '#94a3b8' : INK.amber)

      k12Badge(
        ctx,
        w / 2,
        h - 36,
        shorted
          ? 'Đoản mạch (R ≈ 0) → I >> 10 A → Aptomat ngắt để chống cháy nổ!'
          : 'Kéo thanh sang phải để đóng dây tắt mô phỏng đoản mạch',
        shorted ? INK.red : INK.green,
        shorted ? '#fef2f2' : '#ecfdf5',
      )
      return
    }

    // Overload: 4 parallel household appliances
    const count = Math.max(1, Math.min(4, Math.floor(1 + u * 3.8)))
    const loads = [
      { name: 'Đèn', amps: 0.5, x: 204 },
      { name: 'Quạt', amps: 0.8, x: 268 },
      { name: 'Ấm điện', amps: 6.0, x: 336 },
      { name: 'Bếp từ', amps: 5.0, x: 404 },
    ]
    const totalI = loads.slice(0, count).reduce((s, item) => s + item.amps, 0)
    const tripped = totalI > 10

    k12Title(ctx, w, L(`Mạch 220 V · Aptomat 10 A · Tổng dòng I = ${totalI.toFixed(1)} A`, `220 V circuit · 10 A breaker · I = ${totalI.toFixed(1)} A`, '220V并联电路与10A断路器', '220V回路と10Aブレーカー', '220V 병렬 회로와 10A 차단기'))

    // Source
    roundCard(ctx, 22, 76, 56, 86, INK.text, '#fffbeb', 8)
    textBold(ctx, '220V', 50, 119, 11.5, INK.amber)

    // Live rail + breaker
    k12Line(ctx, 78, 86, 102, 86, INK.red, 2.5)
    roundCard(ctx, 102, 66, 60, 40, tripped ? INK.red : INK.green, tripped ? '#fee2e2' : '#ecfdf5', 6)
    textAt(ctx, 'CB 10 A', 132, 77, 9.2, INK.text)
    if (!tripped) k12Line(ctx, 112, 92, 152, 92, INK.green, 3)
    else {
      k12Line(ctx, 112, 92, 144, 78, INK.red, 2.8)
      textBold(ctx, 'NGẮT', 132, 97, 8.8, INK.red)
    }
    k12Line(ctx, 162, 86, 404, 86, tripped ? '#94a3b8' : INK.red, 2.4)
    k12Line(ctx, 78, 152, 404, 152, INK.blue, 2.4)

    // Parallel branches
    loads.forEach((ld, idx) => {
      const on = idx < count
      k12Line(ctx, ld.x, 86, ld.x, 152, on && !tripped ? INK.amber : '#cbd5e1', 2)
      roundCard(ctx, ld.x - 24, 102, 48, 36, on && !tripped ? INK.blue : '#94a3b8', on && !tripped ? '#dbeafe' : '#f1f5f9', 6)
      textAt(ctx, ld.name, ld.x, 113, 9.5, on && !tripped ? INK.text : '#94a3b8')
      textBold(ctx, `${ld.amps}A`, ld.x, 127, 9.5, on && !tripped ? INK.blue : '#94a3b8')
    })

    // Animated current dots when NOT tripped
    if (!tripped) {
      const dots = 6
      for (let i = 0; i < dots; i += 1) {
        const px = 166 + posMod(t * (22 + totalI * 6) + (i * 238) / dots, 238)
        circle(ctx, px, 86, 3, INK.amber, '#fde047', 1)
      }
    }

    k12Badge(
      ctx,
      w / 2,
      h - 36,
      tripped
        ? `QUÁ TẢI! I_tổng = ${totalI.toFixed(1)} A > 10 A → Aptomat đã ngắt an toàn`
        : `Đang bật ${count}/4 thiết bị song song · I_tổng = ${totalI.toFixed(1)} A ≤ 10 A (An toàn)`,
      tripped ? INK.red : INK.green,
      tripped ? '#fef2f2' : '#ecfdf5',
    )
  },
  true,
)

// 13. ph-indicators-natural
function litmusColor(ph: number): { fill: string; label: string } {
  if (ph <= 5.5) return { fill: '#ef4444', label: 'Đỏ' }
  if (ph <= 8.0) return { fill: '#8b5cf6', label: 'Tím' }
  return { fill: '#2563eb', label: 'Xanh' }
}

function phenolColor(ph: number): { fill: string; label: string } {
  if (ph < 8.3) return { fill: '#f1f5f9', label: 'Không màu' }
  if (ph < 10) return { fill: '#f9a8d4', label: 'Hồng nhạt' }
  return { fill: '#db2777', label: 'Hồng đậm' }
}

function cabbageColor(ph: number): { fill: string; label: string } {
  if (ph <= 3) return { fill: '#e11d48', label: 'Đỏ hồng' }
  if (ph <= 5) return { fill: '#c026d3', label: 'Tím hồng' }
  if (ph <= 7) return { fill: '#7c3aed', label: 'Tím' }
  if (ph <= 9) return { fill: '#2563eb', label: 'Xanh lam' }
  if (ph <= 11) return { fill: '#0d9488', label: 'Xanh ngọc' }
  return { fill: '#84cc16', label: 'Vàng xanh' }
}

function substanceForPh(ph: number): string {
  if (ph <= 2.0) return 'Dịch vị dạ dày (≈ 1.5)'
  if (ph <= 3.8) return 'Nước chanh (≈ 2.4)'
  if (ph <= 6.2) return 'Nước mưa (≈ 5.6)'
  if (ph <= 7.5) return 'Nước cất (≈ 7.0)'
  if (ph <= 9.8) return 'Nước biển (≈ 8.1)'
  if (ph <= 12.8) return 'Nước vôi trong (≈ 12.4)'
  return 'Dung dịch NaOH (≈ 13.5)'
}

const PH_INDICATORS_NATURAL = registerSliderFigure(
  {
    id: 'ph-indicators-natural',
    subject: 'chemistry',
    label: L('Thang pH 1–14 & 3 chất chỉ thị màu', 'pH 1–14 & 3 indicators', 'pH试纸与三种指示剂', 'pH 1–14と3種の指示薬', 'pH 1–14와 3가지 지시약'),
    w: 460,
    h: 260,
    fields: [],
    grades: ['g8'],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.violet)) return
    drawBg(ctx, w, h)
    const u = clamp(t0(p.tune), 0, 1)
    const ph = Math.round((1 + u * 13) * 10) / 10
    const nature = ph < 6.8 ? 'AXIT' : ph > 7.2 ? 'BAZƠ (KIỀM)' : 'TRUNG TÍNH'
    k12Title(ctx, w, L(`pH = ${ph.toFixed(1)} (${nature}) · ${substanceForPh(ph)}`, `pH = ${ph.toFixed(1)} (${nature})`, `pH = ${ph.toFixed(1)}`, `pH = ${ph.toFixed(1)}`, `pH = ${ph.toFixed(1)}`))

    // 14-step pH color bar
    const bx = 30
    const bw = w - 60
    const stepW = bw / 14
    const barColors = [
      '#dc2626', '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
      '#10b981', '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#6d28d9',
    ]
    for (let i = 0; i < 14; i += 1) {
      ctx.save()
      ctx.fillStyle = barColors[i]
      ctx.fillRect(bx + i * stepW, 38, stepW + 0.5, 16)
      ctx.restore()
      textAt(ctx, String(i + 1), bx + (i + 0.5) * stepW, 63, 9, INK.muted)
    }
    const markerX = bx + ((ph - 1) / 13) * (bw - stepW) + stepW / 2
    drawArrow(ctx, markerX, 27, markerX, 39, INK.text, 2.2, 5)

    // 3 test tubes with chemically accurate colors
    const tubes = [
      { name: 'Quỳ tím', info: litmusColor(ph), x: 100 },
      { name: 'Phenolphtalein', info: phenolColor(ph), x: 230 },
      { name: 'Bắp cải tím', info: cabbageColor(ph), x: 360 },
    ]
    for (const tb of tubes) {
      const tx = tb.x - 24
      const ty = 84
      const tw = 48
      const th = 94
      // Liquid inside rounded tube
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(tx + 3, ty + 28)
      ctx.lineTo(tx + 3, ty + th - 16)
      safeArc(ctx, tb.x, ty + th - 16, 21, Math.PI, 0, true)
      ctx.lineTo(tx + tw - 3, ty + 28)
      ctx.closePath()
      ctx.fillStyle = tb.info.fill
      ctx.fill()
      ctx.restore()
      // Glass outline
      ctx.save()
      ctx.strokeStyle = '#334155'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(tx - 4, ty)
      ctx.lineTo(tx + 2, ty + 4)
      ctx.lineTo(tx + 2, ty + th - 16)
      safeArc(ctx, tb.x, ty + th - 16, 22, Math.PI, 0, true)
      ctx.lineTo(tx + tw - 2, ty + 4)
      ctx.lineTo(tx + tw + 4, ty)
      ctx.stroke()
      ctx.restore()

      textBold(ctx, tb.name, tb.x, 194, 10.8, INK.text)
      textAt(ctx, tb.info.label, tb.x, 209, 10.2, INK.muted)
    }

    k12Badge(
      ctx,
      w / 2,
      h - 32,
      'Lưu ý: Phenolphtalein KHÔNG MÀU ở cả axit và trung tính (pH < 8.3)',
      ph >= 8.3 ? '#db2777' : INK.muted,
      ph >= 8.3 ? '#fdf2f8' : '#f1f5f9',
    )
  },
)

// 14. nitrogen-cycle-glucose-homeo
const NITROGEN_CYCLE_GLUCOSE_HOMEO = registerSliderFigure(
  {
    id: 'nitrogen-cycle-glucose-homeo',
    subject: 'biology',
    label: L('Cân bằng đường huyết & Chu trình Nitơ', 'Glucose homeostasis & Nitrogen cycle', '血糖调节与氮循环', '血糖値調節と窒素循環', '혈당 조절과 질소 순환'),
    w: 460,
    h: 265,
    fields: ['variant'],
    grades: ['g8', 'g9', 'g11', 'g12'],
    variants: [
      V('glucose-homeostasis', 'Cân bằng đường huyết (Insulin/Glucagon)', 'Glucose homeostasis', '血糖负反馈调节', '血糖値の恒常性', '혈당 항상성'),
      V('nitrogen-cycle', 'Chu trình Nitơ (N₂ → NH₄⁺ → NO₃⁻ → N₂)', 'Nitrogen cycle', '氮循环', '窒素循環', '질소 순환'),
    ],
  },
  (ctx, w, h, p) => {
    if (tinyGuard(ctx, w, h, INK.green)) return
    drawBg(ctx, w, h)
    const u = clamp(t0(p.tune), 0, 1)

    if (p.variant === 'nitrogen-cycle') {
      const stage = Math.min(3, Math.floor(u * 3.99))
      k12Title(ctx, w, L('Chu trình Nitơ trong tự nhiên', 'Nitrogen cycle in ecosystems', '自然界中的氮循环', '自然界の窒素循環', '자연계 질소 순환'))

      const nodes = [
        { x: 108, y: 78, title: 'N₂ khí quyển', sub: '(~78% không khí)', col: INK.sky, bg: '#f0f9ff' },
        { x: 348, y: 78, title: 'NH₄⁺ (Amoni)', sub: 'Cố định đạm / sấm chớp', col: INK.green, bg: '#ecfdf5' },
        { x: 348, y: 174, title: 'NO₃⁻ (Nitrat)', sub: 'Cây hấp thụ tạo protein', col: INK.blue, bg: '#eff6ff' },
        { x: 108, y: 174, title: 'Chất hữu cơ', sub: 'Xác sinh vật / chất thải', col: INK.amber, bg: '#fffbeb' },
      ]

      // Arrows between nodes
      drawArrow(ctx, 180, 78, 274, 78, stage === 0 ? INK.green : '#94a3b8', stage === 0 ? 3 : 1.8, 8)
      textAt(ctx, 'Cố định đạm', 227, 64, 9.8, stage === 0 ? INK.green : INK.muted)

      drawArrow(ctx, 348, 106, 348, 146, stage === 1 ? INK.blue : '#94a3b8', stage === 1 ? 3 : 1.8, 8)
      textAt(ctx, 'Nitrat hóa', 396, 126, 9.8, stage === 1 ? INK.blue : INK.muted)

      drawArrow(ctx, 180, 174, 274, 174, stage === 2 ? INK.amber : '#94a3b8', stage === 2 ? 3 : 1.8, 8)
      textAt(ctx, 'Phân giải', 227, 190, 9.8, stage === 2 ? INK.amber : INK.muted)

      // Denitrification NO3- -> N2↑ (diagonal back to N2)
      drawArrow(ctx, 286, 152, 168, 100, stage === 3 ? INK.violet : '#94a3b8', stage === 3 ? 3 : 1.8, 8)
      textAt(ctx, 'Phản nitrat (kị khí) ↑', 222, 118, 9.4, stage === 3 ? INK.violet : INK.muted)

      for (let i = 0; i < nodes.length; i += 1) {
        const nd = nodes[i]
        roundCard(ctx, nd.x - 68, nd.y - 24, 136, 48, i === stage ? nd.col : '#cbd5e1', nd.bg, 10)
        textBold(ctx, nd.title, nd.x, nd.y - 7, 11.2, nd.col)
        textAt(ctx, nd.sub, nd.x, nd.y + 11, 9.2, INK.muted)
      }

      const stageText = [
        'Bước 1: Vi khuẩn cố định đạm & sấm chớp chuyển N₂ → NH₄⁺',
        'Bước 2: Nitrat hóa chuyển NH₄⁺ → NO₃⁻ cho cây hấp thụ',
        'Bước 3: Nấm & vi khuẩn phân giải xác sinh vật → NH₄⁺ / NO₃⁻',
        'Bước 4: Phản nitrat hóa kị khí trả N₂ về lại khí quyển',
      ][stage]
      k12Badge(ctx, w / 2, h - 34, stageText, nodes[stage].col, nodes[stage].bg)
      return
    }

    // glucose-homeostasis: negative feedback loop across 3.5 -> 9.5 mmol/L
    const g = Math.round((3.5 + u * 6.0) * 10) / 10
    const isHigh = g > 6.0
    const isLow = g < 4.0
    k12Title(ctx, w, L(`Điều hòa đường huyết (Phản hồi âm): ${g.toFixed(1)} mmol/L`, `Blood glucose: ${g.toFixed(1)} mmol/L`, `血糖稳态：${g.toFixed(1)} mmol/L`, `血糖値：${g.toFixed(1)} mmol/L`, `혈당: ${g.toFixed(1)} mmol/L`))

    // Gauge bar 3.5 -> 9.5 with normal green band 4.0 -> 6.0
    const gx = 36
    const gw = w - 72
    roundCard(ctx, gx, 40, gw, 16, '#cbd5e1', '#fee2e2', 8)
    const n0 = gx + ((4.0 - 3.5) / 6.0) * gw
    const n1 = gx + ((6.0 - 3.5) / 6.0) * gw
    ctx.save()
    ctx.fillStyle = '#86efac'
    ctx.fillRect(n0, 41, n1 - n0, 14)
    ctx.restore()
    const ptrX = gx + ((g - 3.5) / 6.0) * gw
    drawArrow(ctx, ptrX, 28, ptrX, 41, INK.text, 2.2, 5)
    textAt(ctx, '3.5', gx, 64, 9, INK.muted)
    textAt(ctx, 'Bình thường (4.0–6.0)', (n0 + n1) / 2, 64, 9.2, INK.green)
    textAt(ctx, '9.5 mmol/L', gx + gw - 14, 64, 9, INK.muted)

    // Upper pathway: High glucose -> beta cells -> Insulin -> Glycogen
    const hiCol = isHigh ? INK.red : '#94a3b8'
    roundCard(ctx, 28, 84, 124, 48, hiCol, isHigh ? '#fef2f2' : '#f8fafc', 9)
    textBold(ctx, 'Tụy: Tế bào β', 90, 100, 10.6, hiCol)
    textAt(ctx, 'Tiết Insulin', 90, 117, 9.8, hiCol)
    drawArrow(ctx, 152, 108, 198, 108, hiCol, isHigh ? 2.8 : 1.5, 7)

    roundCard(ctx, 200, 84, 134, 48, hiCol, isHigh ? '#fef2f2' : '#f8fafc', 9)
    textBold(ctx, 'Gan & cơ', 267, 100, 10.6, hiCol)
    textAt(ctx, 'Glucose → Glycogen', 267, 117, 9.6, hiCol)
    drawArrow(ctx, 334, 108, 368, 108, hiCol, isHigh ? 2.8 : 1.5, 7)

    roundCard(ctx, 370, 84, 62, 48, hiCol, isHigh ? '#ecfdf5' : '#f8fafc', 9)
    textBold(ctx, 'Giảm ↓', 401, 108, 10.5, isHigh ? INK.green : '#94a3b8')

    // Lower pathway: Low glucose -> alpha cells -> Glucagon -> Glucose
    const loCol = isLow ? INK.blue : '#94a3b8'
    roundCard(ctx, 28, 148, 124, 48, loCol, isLow ? '#eff6ff' : '#f8fafc', 9)
    textBold(ctx, 'Tụy: Tế bào α', 90, 164, 10.6, loCol)
    textAt(ctx, 'Tiết Glucagon', 90, 181, 9.8, loCol)
    drawArrow(ctx, 152, 172, 198, 172, loCol, isLow ? 2.8 : 1.5, 7)

    roundCard(ctx, 200, 148, 134, 48, loCol, isLow ? '#eff6ff' : '#f8fafc', 9)
    textBold(ctx, 'Gan phân giải', 267, 164, 10.6, loCol)
    textAt(ctx, 'Glycogen → Glucose', 267, 181, 9.6, loCol)
    drawArrow(ctx, 334, 172, 368, 172, loCol, isLow ? 2.8 : 1.5, 7)

    roundCard(ctx, 370, 148, 62, 48, loCol, isLow ? '#ecfdf5' : '#f8fafc', 9)
    textBold(ctx, 'Tăng ↑', 401, 172, 10.5, isLow ? INK.green : '#94a3b8')

    k12Badge(
      ctx,
      w / 2,
      h - 34,
      isHigh
        ? 'Đường huyết cao → Insulin đưa glucose vào gan/cơ dự trữ'
        : isLow
          ? 'Đường huyết thấp → Glucagon giải phóng glucose từ gan'
          : 'Mức cân bằng nội môi ổn định (4.0 – 6.0 mmol/L)',
      isHigh ? INK.red : isLow ? INK.blue : INK.green,
      isHigh ? '#fef2f2' : isLow ? '#eff6ff' : '#ecfdf5',
    )
  },
)

export const K12_EXTRA_C1_C2_FIGURES: K12FigureItem[] = [
  VERTICAL_ARITHMETIC_PRIMARY,
  LITER_CAPACITY_POUR,
  ROLL_SLIDE_SOLIDS_PRIMARY,
  CANDLE_OXYGEN_JAR_PRIMARY,
  LUNGS_DIAPHRAGM_PRIMARY,
  PHOTOTROPISM_GERMINATION,
  IRRATIONAL_SQRT_SPIRAL,
  CYLINDER_CONE_SPHERE_RATIO,
  SUBMARINE_ARCHIMEDES_LAB,
  PITCH_LOUDNESS_OSCILLOSCOPE,
  OCEAN_TIDES_MOON_SUN,
  BREAKER_SHORT_CIRCUIT_SAFETY,
  PH_INDICATORS_NATURAL,
  NITROGEN_CYCLE_GLUCOSE_HOMEO,
]
