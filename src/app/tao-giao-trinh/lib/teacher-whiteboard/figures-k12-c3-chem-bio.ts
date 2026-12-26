import {
  INK,
  L,
  V,
  circle,
  clamp,
  ink,
  k12Badge,
  k12Line,
  k12Sub,
  k12Title,
  posMod,
  registerDualSliderFigure,
  registerSliderFigure,
  roundCard,
  safeTime,
  say,
  t0,
  textAt,
  type Ctx,
  type K12FigureItem,
} from './figures-k12-kit'

function arrowHead(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 1.6,
  headLen = 7,
  dashed = false,
) {
  k12Line(ctx, x1, y1, x2, y2, color, width, dashed)
  const ang = Math.atan2(y2 - y1, x2 - x1)
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - headLen * Math.cos(ang - 0.42), y2 - headLen * Math.sin(ang - 0.42))
  ctx.lineTo(x2 - headLen * Math.cos(ang + 0.42), y2 - headLen * Math.sin(ang + 0.42))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawSpinArrow(ctx: Ctx, x: number, y: number, up: boolean, color: string) {
  const half = 7
  ctx.save()
  ink(ctx, color)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  if (up) {
    ctx.moveTo(x, y + half)
    ctx.lineTo(x, y - half)
    ctx.lineTo(x - 3, y - half + 4)
  } else {
    ctx.moveTo(x, y - half)
    ctx.lineTo(x, y + half)
    ctx.lineTo(x + 3, y + half - 4)
  }
  ctx.stroke()
  ctx.restore()
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const k = clamp(t, 0, 1)
  const r = Math.round(a[0] + (b[0] - a[0]) * k)
  const g = Math.round(a[1] + (b[1] - a[1]) * k)
  const bl = Math.round(a[2] + (b[2] - a[2]) * k)
  return `rgb(${r},${g},${bl})`
}

function drawTinyFallback(ctx: Ctx, w: number, h: number) {
  roundCard(ctx, 2, 2, Math.max(4, w - 4), Math.max(4, h - 4), INK.muted, '#f8fafc', 4)
}

function drawOrbitalBox(ctx: Ctx, x: number, y: number, size: number, electrons: number, highlight = false) {
  roundCard(
    ctx,
    x,
    y,
    size,
    size,
    highlight ? INK.amber : INK.muted,
    highlight ? '#fffbeb' : '#ffffff',
    4,
  )
  const cx = x + size / 2
  const cy = y + size / 2
  if (electrons === 1) {
    drawSpinArrow(ctx, cx, cy, true, INK.sky)
  } else if (electrons >= 2) {
    drawSpinArrow(ctx, cx - 4.5, cy, true, INK.sky)
    drawSpinArrow(ctx, cx + 4.5, cy, false, INK.red)
  }
}

function fillHund(boxes: number, electrons: number): number[] {
  const res = Array<number>(boxes).fill(0)
  let left = Math.max(0, Math.min(boxes * 2, electrons))
  for (let i = 0; i < boxes && left > 0; i++) {
    res[i] = 1
    left--
  }
  for (let i = 0; i < boxes && left > 0; i++) {
    res[i] = 2
    left--
  }
  return res
}

// 1. orbital-boxes-hund
const orbitalBoxesHundMeta: K12FigureItem = {
  id: 'orbital-boxes-hund',
  subject: 'chemistry',
  label: L(
    'Ô lượng tử & quy tắc Hund',
    'Orbital boxes & Hund rule',
    '轨道盒与洪特规则',
    '軌道ボックスとフント則',
    '오비탈 상자와 훈트 규칙',
  ),
  w: 460,
  h: 250,
  fields: ['variant'],
  grades: ['g10'],
  variants: [
    V('c-n-o', 'Chu kì 2 (C → Ne)', 'Period 2 (C → Ne)', '第2周期 (C→Ne)', '第2周期 (C→Ne)', '2주기 (C→Ne)'),
    V('fe-cu', 'Kim loại 3d (V → Zn, ngoại lệ Cr/Cu)', '3d Metals (Cr/Cu exception)', '3d金属 (Cr/Cu例外)', '3d金属 (Cr/Cu例外)', '3d 금속 (Cr/Cu 예외)'),
  ],
}

registerSliderFigure(orbitalBoxesHundMeta, (ctx, w, h, p) => {
  if (w < 120 || h < 90) {
    drawTinyFallback(ctx, w, h)
    return
  }
  const t = clamp(t0(p.tune), 0, 1)
  const isTransition = p.variant === 'fe-cu'

  k12Title(
    ctx,
    w,
    isTransition
      ? L('Phân bố electron 4s & 3d (Quy tắc Hund)', '4s & 3d Orbital Filling (Hund)', '4s/3d轨道填充', '4s・3d軌道配置', '4s/3d 오비탈 배치')
      : L('Ô lượng tử lớp 1–2 (Aufbau · Pauli · Hund)', 'Orbital Boxes (Aufbau · Pauli · Hund)', '轨道盒 (构造/泡利/洪特)', '軌道ボックス ( Aufbau・Pauli・Hund )', '오비탈 상자 (아우프바우/파울리/훈트)'),
  )

  const box = Math.min(34, Math.max(22, w * 0.068))
  const gap = 3

  if (!isTransition) {
    const elems = [
      { sym: 'C', z: 6, p: 2, cfg: '1s² 2s² 2p²' },
      { sym: 'N', z: 7, p: 3, cfg: '1s² 2s² 2p³' },
      { sym: 'O', z: 8, p: 4, cfg: '1s² 2s² 2p⁴' },
      { sym: 'F', z: 9, p: 5, cfg: '1s² 2s² 2p⁵' },
      { sym: 'Ne', z: 10, p: 6, cfg: '1s² 2s² 2p⁶' },
    ]
    const idx = Math.min(elems.length - 1, Math.floor(t * elems.length))
    const el = elems[idx]
    const totalW = box + 24 + box + 24 + box * 3 + gap * 2
    const sx = (w - totalW) / 2
    const oy = h * 0.44 - box / 2

    drawOrbitalBox(ctx, sx, oy, box, 2)
    textAt(ctx, '1s', sx + box / 2, oy + box + 13, 11, INK.muted)

    const x2s = sx + box + 24
    drawOrbitalBox(ctx, x2s, oy, box, 2)
    textAt(ctx, '2s', x2s + box / 2, oy + box + 13, 11, INK.muted)

    const x2p = x2s + box + 24
    const pFill = fillHund(3, el.p)
    for (let i = 0; i < 3; i++) {
      drawOrbitalBox(ctx, x2p + i * (box + gap), oy, box, pFill[i], pFill[i] === 1)
    }
    textAt(ctx, '2p', x2p + (box * 3 + gap * 2) / 2, oy + box + 13, 11, INK.muted)

    const unpaired = pFill.filter((e) => e === 1).length
    k12Badge(ctx, w * 0.5, oy - 26, `${el.sym} (Z = ${el.z}) : ${el.cfg}`, INK.sky, '#f0f9ff')
    textAt(
      ctx,
      say(L(
        `Số electron độc thân: ${unpaired} (Hund: điền đơn tối đa trước khi ghép cặp)`,
        `Unpaired electrons: ${unpaired}`,
        `未成对电子: ${unpaired}`,
        `不対電子数: ${unpaired}`,
        `홀전자 수: ${unpaired}`,
      )),
      w / 2,
      h - 56,
      11,
      INK.text,
    )
    k12Sub(ctx, w, h, L('Kéo thanh trượt để đổi nguyên tố (C → Ne)', 'Drag slider to change element', '拖动切换元素', 'スライダーで元素変更', '슬라이더로 원소 변경'))
  } else {
    const elems = [
      { sym: 'V', z: 23, s: 2, d: 3, exc: false },
      { sym: 'Cr', z: 24, s: 1, d: 5, exc: true },
      { sym: 'Mn', z: 25, s: 2, d: 5, exc: false },
      { sym: 'Fe', z: 26, s: 2, d: 6, exc: false },
      { sym: 'Co', z: 27, s: 2, d: 7, exc: false },
      { sym: 'Ni', z: 28, s: 2, d: 8, exc: false },
      { sym: 'Cu', z: 29, s: 1, d: 10, exc: true },
      { sym: 'Zn', z: 30, s: 2, d: 10, exc: false },
    ]
    const idx = Math.min(elems.length - 1, Math.floor(t * elems.length))
    const el = elems[idx]
    const totalW = 48 + 14 + box + 18 + box * 5 + gap * 4
    const sx = (w - totalW) / 2
    const oy = h * 0.45 - box / 2

    roundCard(ctx, sx, oy + 2, 48, box - 4, INK.muted, '#f1f5f9', 6)
    textAt(ctx, '[Ar]', sx + 24, oy + box / 2, 11.5, INK.text)

    const x4s = sx + 62
    drawOrbitalBox(ctx, x4s, oy, box, el.s, el.exc)
    textAt(ctx, '4s', x4s + box / 2, oy + box + 13, 11, INK.muted)

    const x3d = x4s + box + 18
    const dFill = fillHund(5, el.d)
    for (let i = 0; i < 5; i++) {
      drawOrbitalBox(ctx, x3d + i * (box + gap), oy, box, dFill[i], el.exc)
    }
    textAt(ctx, '3d', x3d + (box * 5 + gap * 4) / 2, oy + box + 13, 11, INK.muted)

    const cfg = `[Ar] 3d${el.d} 4s${el.s}`
    k12Badge(
      ctx,
      w / 2,
      oy - 28,
      `${el.sym} (Z = ${el.z}) : ${cfg}${el.exc ? ' ★' : ''}`,
      el.exc ? INK.amber : INK.sky,
      el.exc ? '#fffbeb' : '#f0f9ff',
    )

    if (el.exc) {
      textAt(
        ctx,
        el.sym === 'Cr'
          ? 'Ngoại lệ bền vững: bán bão hoà 3d⁵ 4s¹ (không phải 3d⁴ 4s²)'
          : 'Ngoại lệ bền vững: bão hoà 3d¹⁰ 4s¹ (không phải 3d⁹ 4s²)',
        w / 2,
        h - 56,
        10.5,
        INK.amber,
      )
    } else {
      const unpaired = dFill.filter((e) => e === 1).length + (el.s === 1 ? 1 : 0)
      textAt(ctx, `Số electron độc thân: ${unpaired}`, w / 2, h - 56, 11, INK.text)
    }
    k12Sub(ctx, w, h, L('Kéo thanh trượt xem V → Zn (chú ý Cr & Cu)', 'Drag slider for V → Zn', '拖动查看 V→Zn', 'V→Zn を確認', 'V→Zn 확인'))
  }
})

// 2. enthalpy-hess-profile
const enthalpyHessMeta: K12FigureItem = {
  id: 'enthalpy-hess-profile',
  subject: 'chemistry',
  label: L(
    'Biến thiên enthalpy & Định luật Hess',
    'Enthalpy profile & Hess law',
    '焓变曲线与盖斯定律',
    'エンタルピー図とヘスの法則',
    '엔탈피 변화와 헤스 법칙',
  ),
  w: 460,
  h: 260,
  fields: ['variant'],
  grades: ['g10'],
  variants: [
    V('exo-endo', 'Toả/Thu nhiệt & Xúc tác (Ea)', 'Exo/Endo & Catalyst', '放热/吸热与催化', '発熱/吸熱と触媒', '발열/흡열 및 촉매'),
    V('hess-cycle', 'Chu trình Định luật Hess', 'Hess Law Cycle', '盖斯定律循环', 'ヘスの法則サイクル', '헤스 법칙 순환'),
  ],
}

registerDualSliderFigure(
  enthalpyHessMeta,
  (ctx, w, h, p, _t, v0, v1) => {
    if (w < 130 || h < 100) {
      drawTinyFallback(ctx, w, h)
      return
    }
    const isHess = p.variant === 'hess-cycle'
    if (!isHess) {
      k12Title(ctx, w, L('Giản đồ năng lượng phản ứng (ΔrH°₂₉₈ & Ea)', 'Reaction Enthalpy Profile', '反应焓变曲线', '反応エンタルピー図', '반응 엔탈피 그래프'))
      const x0 = 56
      const x1 = w - 34
      const yTop = 44
      const yBot = h - 62

      arrowHead(ctx, x0, yBot, x0, yTop - 6, INK.muted, 1.5, 6)
      arrowHead(ctx, x0, yBot, x1, yBot, INK.muted, 1.5, 6)
      textAt(ctx, 'H', x0 - 16, yTop + 4, 11, INK.text)
      textAt(ctx, 'Tiến trình phản ứng', (x0 + x1) / 2, yBot + 14, 10.5, INK.muted)

      const dH = -90 + v0 * 160 // kJ/mol (-90 exo .. +70 endo)
      const isExo = dH <= 0
      const yr = yBot - (isExo ? 92 : 46)
      const yp = clamp(yr + dH * 0.65, yTop + 38, yBot - 16)
      const peakNoCat = Math.min(yr, yp) - 46
      const peakCat = peakNoCat + v1 * 28

      const px1 = x0 + (x1 - x0) * 0.24
      const pxMid = x0 + (x1 - x0) * 0.5
      const px2 = x0 + (x1 - x0) * 0.78

      // Uncatalyzed curve
      ctx.save()
      ink(ctx, INK.muted)
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(x0 + 8, yr)
      ctx.lineTo(px1, yr)
      ctx.bezierCurveTo(px1 + 36, yr, pxMid - 28, peakNoCat, pxMid, peakNoCat)
      ctx.bezierCurveTo(pxMid + 28, peakNoCat, px2 - 36, yp, px2, yp)
      ctx.lineTo(x1 - 12, yp)
      ctx.stroke()
      ctx.restore()

      // Catalyzed dashed curve
      if (v1 > 0.05) {
        ctx.save()
        ink(ctx, INK.green)
        ctx.lineWidth = 2
        if (typeof ctx.setLineDash === 'function') ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.moveTo(px1, yr)
        ctx.bezierCurveTo(px1 + 36, yr, pxMid - 28, peakCat, pxMid, peakCat)
        ctx.bezierCurveTo(pxMid + 28, peakCat, px2 - 36, yp, px2, yp)
        ctx.stroke()
        ctx.restore()
      }

      // Dashed reference from reactant level
      k12Line(ctx, px1, yr, x1 - 18, yr, '#94a3b8', 1, true)
      // Ea arrow
      arrowHead(ctx, pxMid - 8, yr, pxMid - 8, peakNoCat, INK.amber, 1.5, 5)
      textAt(ctx, 'Ea', pxMid - 22, (yr + peakNoCat) / 2, 10.5, INK.amber)
      if (v1 > 0.08) {
        arrowHead(ctx, pxMid + 10, yr, pxMid + 10, peakCat, INK.green, 1.5, 5)
        textAt(ctx, "Ea'", pxMid + 26, (yr + peakCat) / 2, 10.5, INK.green)
      }
      // ΔrH arrow
      const dhColor = isExo ? INK.sky : INK.red
      arrowHead(ctx, px2 + 24, yr, px2 + 24, yp, dhColor, 1.8, 6)
      textAt(ctx, `${dH >= 0 ? '+' : ''}${Math.round(dH)} kJ`, px2 + 24, Math.min(yr, yp) - 10, 10, dhColor)

      textAt(ctx, 'R (Chất đầu)', x0 + 48, yr - 10, 10, INK.text)
      textAt(ctx, 'P (Sản phẩm)', px2 + 24, yp + 13, 10, INK.text)

      k12Badge(
        ctx,
        w * 0.5,
        36,
        isExo ? 'Phản ứng TỎA nhiệt (ΔrH < 0)' : 'Phản ứng THU nhiệt (ΔrH > 0)',
        dhColor,
        isExo ? '#f0f9ff' : '#fff1f2',
      )
    } else {
      k12Title(ctx, w, L('Định luật Hess: ΔH₁ = ΔH₂ + ΔH₃', 'Hess Law: ΔH1 = ΔH2 + ΔH3', '盖斯定律', 'ヘスの法則', '헤스 법칙'))
      const dh2 = Math.round(-60 - v0 * 90) // C -> CO
      const dh3 = Math.round(-180 - v1 * 140) // CO -> CO2
      const dh1 = dh2 + dh3

      const ax = w * 0.22
      const ay = 78
      const cx = w * 0.78
      const cy = 78
      const bx = w * 0.5
      const by = h - 78

      arrowHead(ctx, ax + 34, ay, cx - 34, cy, INK.sky, 2.2, 8)
      arrowHead(ctx, ax + 18, ay + 20, bx - 22, by - 20, INK.amber, 2, 7)
      arrowHead(ctx, bx + 22, by - 20, cx - 18, cy + 20, INK.green, 2, 7)

      roundCard(ctx, ax - 38, ay - 18, 76, 36, INK.muted, '#f8fafc', 8)
      textAt(ctx, 'C + O₂', ax, ay, 11.5, INK.text)

      roundCard(ctx, cx - 38, cy - 18, 76, 36, INK.sky, '#f0f9ff', 8)
      textAt(ctx, 'CO₂', cx, cy, 11.5, INK.sky)

      roundCard(ctx, bx - 44, by - 18, 88, 36, INK.amber, '#fffbeb', 8)
      textAt(ctx, 'CO + ½O₂', bx, by, 11.5, INK.amber)

      k12Badge(ctx, w * 0.5, ay - 22, `ΔH₁ = ${dh1} kJ`, INK.sky, '#f0f9ff')
      textAt(ctx, `ΔH₂ = ${dh2} kJ`, (ax + bx) / 2 - 42, (ay + by) / 2 + 8, 11, INK.amber)
      textAt(ctx, `ΔH₃ = ${dh3} kJ`, (bx + cx) / 2 + 42, (by + cy) / 2 + 8, 11, INK.green)
      textAt(ctx, `Kiểm chứng: (${dh2}) + (${dh3}) = ${dh1} kJ/mol`, w / 2, h - 42, 11, INK.text)
    }
  },
  false,
  (p) =>
    p.variant === 'hess-cycle'
      ? ['ΔH₂ (C→CO)', 'ΔH₃ (CO→CO₂)']
      : ['ΔrH (Tỏa ↔ Thu)', 'Xúc tác (giảm Ea)'],
  [0.25, 0.5],
)

// 3. hbond-boiling-point
const hbondMeta: K12FigureItem = {
  id: 'hbond-boiling-point',
  subject: 'chemistry',
  label: L(
    'Liên kết hiđrô & điểm sôi bất thường',
    'Hydrogen bonding & boiling points',
    '氢键与沸点反常',
    '水素結合と沸点異常',
    '수소 결합과 끓는점 이상',
  ),
  w: 460,
  h: 260,
  fields: ['variant'],
  grades: ['g10'],
  variants: [
    V('water-hbond', 'Mạng liên kết hiđrô (H₂O/HF/NH₃)', 'Hydrogen bond network', '氢键网络', '水素結合ネットワーク', '수소 결합 망'),
    V('hydride-bp', 'Biểu đồ nhiệt độ sôi bất thường', 'Hydride boiling point chart', '氢化物沸点图', '水素化物の沸点グラフ', '수소화물 끓는점 그래프'),
  ],
}

registerSliderFigure(hbondMeta, (ctx, w, h, p) => {
  if (w < 130 || h < 95) {
    drawTinyFallback(ctx, w, h)
    return
  }
  const t = clamp(t0(p.tune), 0, 1)
  const isChart = p.variant === 'hydride-bp'

  if (!isChart) {
    const mode = t < 0.34 ? 0 : t < 0.67 ? 1 : 2
    const info = [
      { name: 'H₂O', xAtom: 'O', color: INK.red, angle: '104,5°', energy: '~20 kJ/mol', bp: '100 °C' },
      { name: 'HF', xAtom: 'F', color: INK.green, angle: 'F–H···F 180° (mạch gấp khúc ~116°)', energy: '~29 kJ/mol', bp: '19,5 °C' },
      { name: 'NH₃', xAtom: 'N', color: INK.violet, angle: '107°', energy: '~12 kJ/mol', bp: '-33 °C' },
    ][mode]

    k12Title(ctx, w, L(`Liên kết hiđrô liên phân tử: ${info.name}`, `Intermolecular H-bond: ${info.name}`, `氢键: ${info.name}`, `水素結合: ${info.name}`, `수소 결합: ${info.name}`))

    const cy = h * 0.48
    const pts = [w * 0.2, w * 0.5, w * 0.8]
    pts.forEach((px, i) => {
      const py = cy + (i === 1 ? -14 : 12)
      if (i < pts.length - 1) {
        const nx = pts[i + 1]
        const ny = cy + (i + 1 === 1 ? -14 : 12)
        k12Line(ctx, px + 26, py, nx - 20, ny, INK.sky, 2.2, true)
        textAt(ctx, '···', (px + nx) / 2, (py + ny) / 2 - 12, 11, INK.sky)
      }
      // X atom
      circle(ctx, px, py, 16, info.color, '#ffffff', 2.2)
      textAt(ctx, info.xAtom, px, py, 12, info.color)
      textAt(ctx, 'δ⁻', px, py - 24, 10, info.color)

      // Covalent H atom pointing right
      k12Line(ctx, px + 16, py, px + 34, py, INK.muted, 2)
      circle(ctx, px + 34, py, 9, INK.sky, '#f0f9ff', 1.6)
      textAt(ctx, 'H', px + 34, py, 9.5, INK.sky)
      textAt(ctx, 'δ⁺', px + 34, py + 17, 9.5, INK.sky)

      // Extra H atoms for H2O / NH3
      if (mode === 0 || mode === 2) {
        k12Line(ctx, px - 12, py + 10, px - 26, py + 24, INK.muted, 2)
        circle(ctx, px - 26, py + 24, 8, INK.sky, '#f0f9ff', 1.5)
        textAt(ctx, 'H', px - 26, py + 24, 9, INK.sky)
      }
      if (mode === 2) {
        k12Line(ctx, px - 12, py - 10, px - 26, py - 24, INK.muted, 2)
        circle(ctx, px - 26, py - 24, 8, INK.sky, '#f0f9ff', 1.5)
        textAt(ctx, 'H', px - 26, py - 24, 9, INK.sky)
      }
    })

    k12Badge(ctx, w * 0.5, h - 58, `Năng lượng LK: ${info.energy}  •  t°sôi = ${info.bp}  •  Góc: ${info.angle}`, INK.sky, '#f0f9ff')
    k12Sub(ctx, w, h, L('Kéo thanh trượt chọn H₂O / HF / NH₃', 'Slide to switch H2O / HF / NH3', '滑动切换', '分子を切替', '분자 전환'))
  } else {
    k12Title(ctx, w, L('Điểm sôi bất thường của H₂O, HF, NH₃', 'Anomalous Boiling Points', '沸点反常曲线', '沸点異常グラフ', '끓는점 이상 그래프'))
    const x0 = 56
    const x1 = w - 28
    const yTop = 44
    const yBot = h - 62
    const mapY = (c: number) => yBot - ((c + 110) / 230) * (yBot - yTop)

    // Zero line
    const y0 = mapY(0)
    k12Line(ctx, x0, y0, x1, y0, '#94a3b8', 1.2, true)
    textAt(ctx, '0°C', x0 - 18, y0, 9.5, INK.muted)
    textAt(ctx, '100°C', x0 - 22, mapY(100), 9.5, INK.muted)
    textAt(ctx, '-100°C', x0 - 24, mapY(-100), 9.5, INK.muted)
    k12Line(ctx, x0, yTop, x0, yBot, INK.muted, 1.4)
    k12Line(ctx, x0, yBot, x1, yBot, INK.muted, 1.4)

    const periods = ['CK 2', 'CK 3', 'CK 4', 'CK 5']
    const series = [
      { id: 'VIA', color: INK.sky, vals: [100, -60, -41, -2], names: ['H₂O', 'H₂S', 'H₂Se', 'H₂Te'] },
      { id: 'VIIA', color: INK.green, vals: [19.5, -85, -67, -35], names: ['HF', 'HCl', 'HBr', 'HI'] },
      { id: 'VA', color: INK.violet, vals: [-33, -88, -62, -17], names: ['NH₃', 'PH₃', 'AsH₃', 'SbH₃'] },
    ]
    const active = t < 0.25 ? -1 : t < 0.5 ? 0 : t < 0.75 ? 1 : 2

    periods.forEach((lbl, i) => {
      const px = x0 + 38 + i * ((x1 - x0 - 76) / 3)
      textAt(ctx, lbl, px, yBot + 14, 10, INK.muted)
    })

    series.forEach((s, si) => {
      const dim = active !== -1 && active !== si
      ctx.save()
      ctx.globalAlpha = dim ? 0.22 : 1
      ctx.beginPath()
      s.vals.forEach((val, i) => {
        const px = x0 + 38 + i * ((x1 - x0 - 76) / 3)
        const py = mapY(val)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ink(ctx, s.color)
      ctx.lineWidth = dim ? 1.5 : 2.3
      ctx.stroke()

      s.vals.forEach((val, i) => {
        const px = x0 + 38 + i * ((x1 - x0 - 76) / 3)
        const py = mapY(val)
        circle(ctx, px, py, i === 0 ? 5.5 : 4, s.color, '#ffffff', i === 0 ? 2.4 : 1.6)
        if (!dim || i === 0) {
          textAt(ctx, s.names[i], px, py + (si === 2 && i === 0 ? 12 : -11), 9.5, s.color)
        }
      })
      ctx.restore()
    })

    k12Sub(ctx, w, h, L('H₂O, HF, NH₃ cao bất thường nhờ liên kết hiđrô', 'Filter groups with slider', '拖动筛选族', 'スライダーで族選択', '슬라이더로 족 선택'))
  }
})

// 4. steam-distill-column-chrom
const steamDistillMeta: K12FigureItem = {
  id: 'steam-distill-column-chrom',
  subject: 'chemistry',
  label: L(
    'Chưng cất lôi cuốn hơi nước & Sắc kí cột',
    'Steam distillation & Column chromatography',
    '水蒸气蒸馏与柱色谱',
    '水蒸気蒸留とカラムクロマト',
    '수증기 증류와 컬럼 크로마토그래피',
  ),
  w: 460,
  h: 260,
  fields: ['variant'],
  grades: ['g11'],
  variants: [
    V('steam-distill', 'Chưng cất lôi cuốn hơi nước', 'Steam distillation', '水蒸气蒸馏', '水蒸気蒸留', '수증기 증류'),
    V('column-chrom', 'Sắc kí cột tách chất', 'Column chromatography', '柱色谱分离', 'カラムクロマトグラフィー', '컬럼 크로마토그래피'),
  ],
}

registerSliderFigure(
  steamDistillMeta,
  (ctx, w, h, p, rawT) => {
    if (w < 130 || h < 100) {
      drawTinyFallback(ctx, w, h)
      return
    }
    const time = safeTime(rawT)
    const slider = clamp(t0(p.tune), 0, 1)
    const isChrom = p.variant === 'column-chrom'

    if (!isChrom) {
      k12Title(ctx, w, L('Chưng cất lôi cuốn hơi nước (tách tinh dầu)', 'Steam Distillation Apparatus', '水蒸气蒸馏装置', '水蒸気蒸留装置', '수증기 증류 장치'))
      const heat = 0.5 + slider * 1.4

      // Boiling flask
      const fx = 96
      const fy = h * 0.62
      circle(ctx, fx, fy, 36, INK.muted, '#e0f2fe', 2)
      roundCard(ctx, fx - 12, fy - 58, 24, 28, INK.muted, '#ffffff', 3)
      // Plant bits inside
      for (let i = 0; i < 6; i++) {
        circle(ctx, fx - 14 + (i % 3) * 14, fy + 10 - Math.floor(i / 3) * 10, 4, INK.green, '#86efac', 1)
      }
      // Flame
      const flick = Math.sin(time * 9 * heat) * 3
      ctx.save()
      ctx.fillStyle = INK.amber
      ctx.beginPath()
      ctx.moveTo(fx - 10, fy + 50)
      ctx.quadraticCurveTo(fx, fy + 34 + flick, fx + 10, fy + 50)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      textAt(ctx, 'Đun sôi', fx, fy + 62, 10, INK.amber)

      // Delivery tube + condenser
      k12Line(ctx, fx, fy - 58, fx, 68, INK.muted, 2)
      k12Line(ctx, fx, 68, 174, 68, INK.muted, 2)
      // Slanted condenser jacket
      ctx.save()
      ctx.strokeStyle = '#0ea5e9'
      ctx.fillStyle = 'rgba(186,230,253,0.45)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(174, 56)
      ctx.lineTo(314, 114)
      ctx.lineTo(304, 134)
      ctx.lineTo(164, 76)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      k12Line(ctx, 170, 66, 308, 124, INK.muted, 1.8)
      textAt(ctx, 'Ống sinh hàn', 240, 72, 10.5, INK.sky)
      textAt(ctx, '↙ Nước ấm ra', 180, 48, 9, INK.red)
      textAt(ctx, 'Nước lạnh vào ↗', 292, 146, 9, INK.sky)

      // Moving vapor dots along tube
      for (let i = 0; i < 6; i++) {
        const u = posMod(time * 0.45 * heat + i / 6, 1)
        const px = 170 + u * 138
        const py = 66 + u * 58
        circle(ctx, px, py, 3, u < 0.5 ? '#94a3b8' : INK.amber, u < 0.5 ? '#e2e8f0' : '#fef08a', 1)
      }

      // Receiving flask
      const rx = 362
      const ry = h * 0.65
      k12Line(ctx, 308, 124, rx, 142, INK.muted, 2)
      circle(ctx, rx, ry, 34, INK.muted, '#f8fafc', 2)
      // Water layer
      ctx.save()
      ctx.beginPath()
      ctx.arc(rx, ry, 31, 0.15, Math.PI - 0.15)
      ctx.fillStyle = '#bae6fd'
      ctx.fill()
      ctx.restore()
      // Essential oil top layer
      const oilH = 6 + slider * 9
      roundCard(ctx, rx - 28, ry - oilH + 2, 56, oilH, INK.amber, '#fde047', 4)
      textAt(ctx, 'Tinh dầu', rx, ry - oilH - 6, 9.5, INK.amber)
      textAt(ctx, 'Nước', rx, ry + 16, 9.5, INK.sky)

      k12Sub(ctx, w, h, L('Tăng thanh trượt để tăng tốc độ chưng cất', 'Drag slider to adjust heating rate', '拖动调节加热速率', '加熱速度を調整', '가열 속도 조절'))
    } else {
      k12Title(ctx, w, L('Sắc kí cột tách hỗn hợp màu theo độ phân cực', 'Column Chromatography', '柱色谱分离', 'カラムクロマトグラフィー', '컬럼 크로마토그래피'))
      const cx = w * 0.4
      const cw = 64
      const cy = 50
      const ch = 152

      // Column glass
      roundCard(ctx, cx - cw / 2, cy, cw, ch, INK.muted, '#f8fafc', 6)
      // Silica gel fill
      roundCard(ctx, cx - cw / 2 + 4, cy + 20, cw - 8, ch - 26, '#cbd5e1', '#f1f5f9', 4)
      // Stopcock & flask
      roundCard(ctx, cx - 10, cy + ch, 20, 12, INK.muted, '#e2e8f0', 2)
      circle(ctx, cx, cy + ch + 28, 12, INK.muted, '#fef9c3', 1.4)

      const prog = posMod(time * 0.14 + slider * 0.9, 1)
      const bands = [
        { label: 'Vàng (ít phân cực)', color: '#eab308', bg: '#fef08a', speed: 1.0 },
        { label: 'Lục (trung bình)', color: '#16a34a', bg: '#86efac', speed: 0.65 },
        { label: 'Đỏ (phân cực mạnh)', color: '#dc2626', bg: '#fca5a5', speed: 0.35 },
      ]
      bands.forEach((b) => {
        const by = cy + 26 + clamp(prog * b.speed, 0, 0.92) * (ch - 48)
        roundCard(ctx, cx - cw / 2 + 6, by, cw - 12, 13, b.color, b.bg, 3)
      })

      // Legend right side
      const lx = w * 0.56
      textAt(ctx, 'Pha tĩnh: SiO₂ (silica gel)', lx + 68, 70, 11, INK.text)
      textAt(ctx, 'Pha động: Dung môi chảy xuống', lx + 78, 92, 10.5, INK.sky)
      bands.forEach((b, i) => {
        const ly = 122 + i * 24
        roundCard(ctx, lx, ly - 7, 16, 14, b.color, b.bg, 3)
        textAt(ctx, b.label, lx + 88, ly, 10.5, b.color)
      })
      k12Sub(ctx, w, h, L('Chất ít phân cực hơn được rửa giải ra trước', 'Less polar elutes first', '极性小先洗脱', '低極性成分が先に溶出', '극성이 낮은 성분이 먼저 용출'))
    }
  },
  true,
)

// 5. transition-complex-ligand
const transitionComplexMeta: K12FigureItem = {
  id: 'transition-complex-ligand',
  subject: 'chemistry',
  label: L(
    'Phức chất kim loại chuyển tiếp & trao đổi phối tử',
    'Transition complex ligand exchange',
    '配合物配体交换',
    '錯イオンの配位子交換',
    '전이 금속 착물 리간드 교환',
  ),
  w: 460,
  h: 260,
  fields: ['variant'],
  grades: ['g12'],
  variants: [
    V('cu-nh3', 'Cu²⁺ + NH₃ (xanh nhạt → xanh đậm)', 'Cu2+ + NH3', 'Cu2+ + NH3', 'Cu2+ + NH3', 'Cu2+ + NH3'),
    V('fe-scn', 'Fe³⁺ + SCN⁻ (vàng nhạt → đỏ máu)', 'Fe3+ + SCN-', 'Fe3+ + SCN-', 'Fe3+ + SCN-', 'Fe3+ + SCN-'),
  ],
}

registerSliderFigure(transitionComplexMeta, (ctx, w, h, p) => {
  if (w < 130 || h < 95) {
    drawTinyFallback(ctx, w, h)
    return
  }
  const t = clamp(t0(p.tune), 0, 1)
  const isFe = p.variant === 'fe-scn'

  const bx = 104
  const by = 82
  const bw = 96
  const bh = 108

  if (!isFe) {
    k12Title(ctx, w, L('Trao đổi phối tử: [Cu(H₂O)₆]²⁺ → [Cu(NH₃)₄(H₂O)₂]²⁺', 'Copper-Ammonia Ligand Exchange', '铜氨配位交换', '銅アンモニア錯体形成', '구리-암모니아 착물 형성'))
    const col = mixRgb([125, 211, 252], [29, 78, 216], t)
    // Liquid inside beaker
    roundCard(ctx, bx - bw / 2 + 5, by + 28, bw - 10, bh - 33, col, col, 6)
    // Beaker rim
    k12Line(ctx, bx - bw / 2, by, bx - bw / 2, by + bh, INK.muted, 2.2)
    k12Line(ctx, bx - bw / 2, by + bh, bx + bw / 2, by + bh, INK.muted, 2.2)
    k12Line(ctx, bx + bw / 2, by, bx + bw / 2, by + bh, INK.muted, 2.2)
    textAt(ctx, `+NH₃ (${Math.round(t * 100)}%)`, bx, by - 14, 10.5, INK.sky)

    // Coordination schematic on right
    const cx = w * 0.68
    const cy = h * 0.48
    const rad = 48
    const nh3Count = Math.round(t * 4)
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6 - Math.PI / 2
      const lx = cx + Math.cos(ang) * rad
      const ly = cy + Math.sin(ang) * rad
      const isNH3 = i < 4 && i < nh3Count
      arrowHead(ctx, lx, ly, cx + Math.cos(ang) * 19, cy + Math.sin(ang) * 19, isNH3 ? '#1d4ed8' : INK.sky, 1.5, 5)
      circle(ctx, lx, ly, 13, isNH3 ? '#1d4ed8' : '#0284c7', isNH3 ? '#dbeafe' : '#f0f9ff', 1.6)
      textAt(ctx, isNH3 ? 'NH₃' : 'H₂O', lx, ly, 8.5, isNH3 ? '#1e3a8a' : '#0369a1')
    }
    circle(ctx, cx, cy, 18, INK.muted, '#fef3c7', 2)
    textAt(ctx, 'Cu²⁺', cx, cy, 10.5, INK.text)

    k12Sub(ctx, w, h, L('[Cu(H₂O)₆]²⁺ (xanh lam nhạt) + 4NH₃ ⇌ [Cu(NH₃)₄(H₂O)₂]²⁺ (xanh tím đậm)', 'Drag slider to add NH3', '拖动加入氨水', 'NH3添加量を調整', 'NH3 첨가량 조절'))
  } else {
    k12Title(ctx, w, L('Phức màu đỏ máu: Fe³⁺ + SCN⁻ ⇌ [Fe(SCN)]²⁺', 'Iron-Thiocyanate Complex', '硫氰酸铁配合物', 'チオシアン酸鉄錯体', '티오시안산철 착물'))
    const col = mixRgb([253, 230, 138], [185, 28, 28], t)
    roundCard(ctx, bx - bw / 2 + 5, by + 28, bw - 10, bh - 33, col, col, 6)
    k12Line(ctx, bx - bw / 2, by, bx - bw / 2, by + bh, INK.muted, 2.2)
    k12Line(ctx, bx - bw / 2, by + bh, bx + bw / 2, by + bh, INK.muted, 2.2)
    k12Line(ctx, bx + bw / 2, by, bx + bw / 2, by + bh, INK.muted, 2.2)
    textAt(ctx, `+SCN⁻ (${Math.round(t * 100)}%)`, bx, by - 14, 10.5, INK.red)

    // Concentration bar chart
    const bars = [
      { label: '[Fe³⁺]', v: 1 - t * 0.72, color: INK.amber },
      { label: '[SCN⁻]', v: 0.2 + t * 0.55, color: INK.muted },
      { label: '[Fe(SCN)]²⁺', v: t * 0.92, color: '#b91c1c' },
    ]
    const sx = w * 0.5
    const baseY = h * 0.7
    bars.forEach((b, i) => {
      const x = sx + i * 66
      const bhBar = Math.max(4, b.v * 92)
      roundCard(ctx, x, baseY - bhBar, 38, bhBar, b.color, b.color, 4)
      textAt(ctx, b.label, x + 19, baseY + 14, 9.5, b.color)
    })
    k12Line(ctx, sx - 12, baseY, sx + 196, baseY, INK.muted, 1.4)

    k12Sub(ctx, w, h, L('Thêm SCN⁻ làm cân bằng chuyển dịch sang phải (đỏ máu đậm dần)', 'Add SCN- to shift equilibrium right', '加入SCN-平衡右移', 'SCN-添加で右へ平衡移動', 'SCN- 첨가로 정반응 이동'))
  }
})

// 6. electrochemical-corrosion
const corrosionMeta: K12FigureItem = {
  id: 'electrochemical-corrosion',
  subject: 'chemistry',
  label: L(
    'Ăn mòn điện hoá & Bảo vệ hi sinh Zn',
    'Electrochemical corrosion & Zn anode',
    '电化学腐蚀与牺牲阳极',
    '電気化学腐食と犠牲陽極',
    '전기화학 부식과 희생 양극',
  ),
  w: 460,
  h: 260,
  fields: ['variant'],
  grades: ['g12'],
  variants: [
    V('fe-c-rust', 'Ăn mòn gang/thép (Fe–C)', 'Fe-C galvanic corrosion', '铁碳电化学腐蚀', '鉄炭素の電気化学腐食', '철-탄소 전기화학 부식'),
    V('sacrificial-zn', 'Bảo vệ vỏ tàu bằng kẽm (Zn)', 'Sacrificial Zn hull protection', '锌牺牲阳极保护船体', '亜鉛犠牲陽極による防食', '아연 희생 양극 선체 보호'),
  ],
}

registerSliderFigure(
  corrosionMeta,
  (ctx, w, h, p, rawT) => {
    if (w < 130 || h < 100) {
      drawTinyFallback(ctx, w, h)
      return
    }
    const time = safeTime(rawT)
    const slider = clamp(t0(p.tune), 0, 1)
    const isZn = p.variant === 'sacrificial-zn'

    if (!isZn) {
      k12Title(ctx, w, L('Ăn mòn điện hoá hợp kim Fe–C (tạo gỉ sắt)', 'Fe–C Galvanic Rusting', 'Fe–C电化学腐蚀', 'Fe–C腐食', 'Fe–C 부식'))
      // Steel block
      roundCard(ctx, 48, 146, w - 96, 52, INK.muted, '#94a3b8', 6)
      textAt(ctx, 'Thép (Fe)', 140, 174, 12, '#ffffff')
      // Carbon impurity
      roundCard(ctx, w - 150, 146, 56, 52, '#0f172a', '#334155', 6)
      textAt(ctx, 'C (+)', w - 122, 174, 12, '#ffffff')

      // Water droplet
      ctx.save()
      ctx.fillStyle = 'rgba(125,211,252,0.45)'
      ctx.strokeStyle = INK.sky
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(86, 146)
      ctx.quadraticCurveTo(w / 2, 42, w - 86, 146)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      // Rust mound grows with slider
      const rustR = 10 + slider * 24
      circle(ctx, 164, 146, rustR, '#9a3412', 'rgba(194,65,12,0.75)', 1.5)
      textAt(ctx, 'Gỉ Fe₂O₃·nH₂O', 164, 120 - rustR * 0.35, 9.5, '#9a3412')

      // Flowing electrons Fe -> C
      for (let i = 0; i < 4; i++) {
        const u = posMod(time * 0.55 + i / 4, 1)
        const ex = 152 + u * (w - 274)
        circle(ctx, ex, 158, 5, INK.amber, '#fef08a', 1.4)
        textAt(ctx, 'e⁻', ex, 158, 8, INK.amber)
      }

      textAt(ctx, 'Anode (-): Fe → Fe²⁺ + 2e⁻', 132, 212, 10, INK.red)
      textAt(ctx, 'Cathode (+): O₂ + 2H₂O + 4e⁻ → 4OH⁻', w - 140, 212, 10, INK.sky)
      k12Sub(ctx, w, h, L('Kéo thanh trượt xem lượng gỉ sắt tích tụ', 'Drag slider for rust growth', '拖动查看铁锈增长', '錆の進行を確認', '녹 성장 확인'))
    } else {
      k12Title(ctx, w, L('Bảo vệ vỏ tàu thép bằng khối kẽm hi sinh (Zn)', 'Sacrificial Zn Anode Protection', '锌块牺牲阳极保护', '亜鉛犠牲陽極防食', '아연 희생 양극 보호'))
      // Seawater background
      roundCard(ctx, 36, 102, w - 72, 98, INK.sky, '#e0f2fe', 8)
      textAt(ctx, 'Nước biển (chất điện li NaCl)', w - 122, 184, 10, INK.sky)

      // Ship hull (Fe)
      ctx.save()
      ctx.fillStyle = '#475569'
      ctx.strokeStyle = '#1e293b'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(64, 72)
      ctx.lineTo(w - 64, 72)
      ctx.lineTo(w - 110, 142)
      ctx.lineTo(106, 142)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      textAt(ctx, 'Vỏ tàu thép Fe (Cathode + · được bảo vệ)', w * 0.54, 106, 11.5, '#ffffff')

      // Sacrificial Zn block (erodes with slider)
      const znW = 48 - slider * 18
      roundCard(ctx, 136, 142, znW, 24, INK.amber, '#fde047', 4)
      textAt(ctx, 'Zn (-)', 136 + znW / 2, 154, 10, INK.text)

      // Electrons flow Zn -> Fe
      for (let i = 0; i < 3; i++) {
        const u = posMod(time * 0.65 + i / 3, 1)
        const ex = 158 + u * 90
        const ey = 142 - u * 18
        circle(ctx, ex, ey, 4.5, INK.amber, '#fef08a', 1.2)
      }
      textAt(ctx, 'e⁻ →', 202, 156, 10, INK.amber)
      textAt(ctx, 'Zn → Zn²⁺ + 2e⁻ (bị ăn mòn thay cho sắt)', w / 2, 212, 10.5, INK.green)
      k12Sub(ctx, w, h, L('Kẽm hoạt động hơn Fe nên đóng vai trò Anode bị oxi hoá', 'Zn is more reactive than Fe', 'Zn比Fe更活泼', 'ZnがFeよりイオン化しやすい', 'Zn이 Fe보다 반응성이 큼'))
    }
  },
  true,
)

// 7. membrane-pump-cellcycle
const membranePumpMeta: K12FigureItem = {
  id: 'membrane-pump-cellcycle',
  subject: 'biology',
  label: L(
    'Bơm Na⁺/K⁺ & Chu kì tế bào',
    'Na+/K+ pump & Cell cycle',
    '钠钾泵与细胞周期',
    'Na+/K+ポンプと細胞周期',
    'Na+/K+ 펌프와 세포 주기',
  ),
  w: 460,
  h: 260,
  fields: ['variant'],
  grades: ['g10'],
  variants: [
    V('na-k-pump', 'Bơm Na⁺/K⁺ (3 ra · 2 vào)', 'Na+/K+ ATPase pump', '钠钾泵 (3出2入)', 'Na+/K+ポンプ', 'Na+/K+ 펌프'),
    V('cell-cycle', 'Chu kì tế bào G₁–S–G₂–M', 'G1-S-G2-M cell cycle', '细胞周期 G1-S-G2-M', '細胞周期 G1-S-G2-M', '세포 주기 G1-S-G2-M'),
  ],
}

registerSliderFigure(
  membranePumpMeta,
  (ctx, w, h, p, rawT) => {
    if (w < 130 || h < 100) {
      drawTinyFallback(ctx, w, h)
      return
    }
    const time = safeTime(rawT)
    const slider = clamp(t0(p.tune), 0, 1)
    const isCycle = p.variant === 'cell-cycle'

    if (!isCycle) {
      k12Title(ctx, w, L('Vận chuyển chủ động: Bơm Na⁺/K⁺ (cần ATP)', 'Active Transport: Na+/K+ Pump', '钠钾泵主动运输', '能動輸送 Na+/K+ポンプ', '능동 수송 Na+/K+ 펌프'))
      const cy = h * 0.5
      textAt(ctx, 'Ngoại bào ([Na⁺] cao)', w / 2, 46, 10.5, INK.amber)
      textAt(ctx, 'Nội bào ([K⁺] cao)', w / 2, h - 56, 10.5, INK.violet)

      // Phospholipid bilayer
      for (let x = 44; x < w - 40; x += 18) {
        if (Math.abs(x - w / 2) < 34) continue
        k12Line(ctx, x, cy - 16, x, cy + 16, '#cbd5e1', 1.4)
        circle(ctx, x, cy - 18, 6, INK.sky, '#bae6fd', 1.2)
        circle(ctx, x, cy + 18, 6, INK.sky, '#bae6fd', 1.2)
      }

      // Pump protein channel
      roundCard(ctx, w / 2 - 28, cy - 32, 56, 64, INK.green, '#d1fae5', 14)
      textAt(ctx, 'ATPase', w / 2, cy, 9.5, INK.green)

      const ph = posMod(time * 0.35 + slider, 1)
      // 3 Na+ pumped OUT (bottom -> top)
      for (let i = 0; i < 3; i++) {
        const y = cy + 48 - ph * 96 + (i - 1) * 10
        const x = w / 2 - 14 + (i - 1) * 10
        circle(ctx, x, y, 7, INK.amber, '#fef08a', 1.4)
        textAt(ctx, 'Na⁺', x, y, 7, INK.text)
      }
      // 2 K+ pumped IN (top -> bottom)
      for (let i = 0; i < 2; i++) {
        const y = cy - 48 + ph * 96 + (i === 0 ? -7 : 7)
        const x = w / 2 + 16 + (i === 0 ? -5 : 5)
        circle(ctx, x, y, 7, INK.violet, '#ede9fe', 1.4)
        textAt(ctx, 'K⁺', x, y, 7, INK.text)
      }

      k12Badge(ctx, w - 82, cy + 44, 'ATP → ADP + Pi', INK.red, '#fff1f2')
      k12Sub(ctx, w, h, L('Mỗi ATP bơm 3 Na⁺ ra ngoài và 2 K⁺ vào trong', '3 Na+ out, 2 K+ in per ATP', '每ATP泵出3Na+泵入2K+', 'ATP1分子でNa+3外・K+2内', 'ATP당 Na+ 3개 방출, K+ 2개 유입'))
    } else {
      k12Title(ctx, w, L('Chu kì tế bào & các điểm kiểm soát', 'Cell Cycle & Checkpoints', '细胞周期与检查点', '細胞周期とチェックポイント', '세포 주기와 체크포인트'))
      const cx = w * 0.36
      const cy = h * 0.49
      const r = 64
      const phases = [
        { name: 'G₁', desc: 'Tăng trưởng tế bào', a0: -Math.PI / 2, a1: Math.PI * 0.3, color: INK.sky },
        { name: 'S', desc: 'Nhân đôi ADN', a0: Math.PI * 0.3, a1: Math.PI * 0.85, color: INK.amber },
        { name: 'G₂', desc: 'Chuẩn bị phân chia', a0: Math.PI * 0.85, a1: Math.PI * 1.25, color: INK.green },
        { name: 'M', desc: 'Nguyên phân (Mitosis)', a0: Math.PI * 1.25, a1: Math.PI * 1.5, color: INK.red },
      ]

      phases.forEach((ph) => {
        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, r, ph.a0, ph.a1)
        ink(ctx, ph.color)
        ctx.lineWidth = 18
        ctx.stroke()
        ctx.restore()
        const mid = (ph.a0 + ph.a1) / 2
        textAt(ctx, ph.name, cx + Math.cos(mid) * r, cy + Math.sin(mid) * r, 10.5, '#ffffff')
      })

      const cur = posMod(time * 0.1 + slider, 1)
      const ang = -Math.PI / 2 + cur * Math.PI * 2
      circle(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 7, INK.text, '#ffffff', 2.4)

      const curPhase = phases.find((ph) => ang >= ph.a0 && ang <= ph.a1) ?? phases[0]
      k12Badge(ctx, cx, cy, curPhase.name, curPhase.color, '#f8fafc')

      // Legend on right
      phases.forEach((ph, i) => {
        const ly = 78 + i * 32
        roundCard(ctx, w * 0.56, ly - 10, 14, 14, ph.color, ph.color, 4)
        textAt(ctx, `${ph.name}: ${ph.desc}`, w * 0.56 + 96, ly - 3, 10.5, ph.name === curPhase.name ? ph.color : INK.text)
      })
      k12Sub(ctx, w, h, L('Điểm kiểm soát G₁/S, G₂/M và thoi phân bào đảm bảo chính xác', 'Checkpoints verify DNA integrity', '检查点确保准确分裂', 'チェックポイントで検証', '체크포인트로 검증'))
    }
  },
  true,
)

// 8. action-potential-synapse
const actionPotentialMeta: K12FigureItem = {
  id: 'action-potential-synapse',
  subject: 'biology',
  label: L(
    'Điện thế hoạt động & Co cơ (Sarcomere)',
    'Action potential & Sarcomere',
    '动作电位与肌小节',
    '活動電位と筋節',
    '활동 전위와 근절',
  ),
  w: 460,
  h: 260,
  fields: ['variant'],
  grades: ['g11'],
  variants: [
    V('action-pot', 'Điện thế hoạt động (mV)', 'Action potential curve', '动作电位曲线', '活動電位曲線', '활동 전위 곡선'),
    V('sarcomere', 'Cơ chế co cơ (Actin–Myosin)', 'Contracting sarcomere', '肌小节收缩', '筋節の収縮', '근절 수축'),
  ],
}

registerSliderFigure(
  actionPotentialMeta,
  (ctx, w, h, p, rawT) => {
    if (w < 130 || h < 100) {
      drawTinyFallback(ctx, w, h)
      return
    }
    const time = safeTime(rawT)
    const slider = clamp(t0(p.tune), 0, 1)
    const isSarc = p.variant === 'sarcomere'

    if (!isSarc) {
      k12Title(ctx, w, L('Điện thế hoạt động trên sợi thần kinh (mV)', 'Neuron Action Potential', '神经元动作电位', '神経細胞の活動電位', '뉴런 활동 전위'))
      const x0 = 56
      const x1 = w - 28
      const yTop = 48
      const yBot = h - 62
      const mapY = (mv: number) => yBot - ((mv + 90) / 130) * (yBot - yTop)

      k12Line(ctx, x0, yTop, x0, yBot, INK.muted, 1.4)
      k12Line(ctx, x0, yBot, x1, yBot, INK.muted, 1.4)
      // Threshold -55mV
      k12Line(ctx, x0, mapY(-55), x1, mapY(-55), INK.amber, 1.2, true)
      textAt(ctx, '+30', x0 - 18, mapY(30), 9.5, INK.muted)
      textAt(ctx, '-55', x0 - 18, mapY(-55), 9.5, INK.amber)
      textAt(ctx, '-70', x0 - 18, mapY(-70), 9.5, INK.muted)
      textAt(ctx, '-80', x0 - 18, mapY(-80), 9.5, INK.muted)

      const pts: Array<[number, number]> = [
        [0, -70],
        [0.18, -70],
        [0.24, -55],
        [0.34, 30],
        [0.52, -80],
        [0.74, -70],
        [1, -70],
      ]
      ctx.save()
      ink(ctx, INK.sky)
      ctx.lineWidth = 2.4
      ctx.beginPath()
      pts.forEach(([u, mv], i) => {
        const px = x0 + u * (x1 - x0)
        const py = mapY(mv)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
      ctx.restore()

      const u = posMod(time * 0.18 + slider, 1)
      let mv = -70
      for (let i = 0; i < pts.length - 1; i++) {
        if (u >= pts[i][0] && u <= pts[i + 1][0]) {
          const k = (u - pts[i][0]) / (pts[i + 1][0] - pts[i][0])
          mv = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k
          break
        }
      }
      const px = x0 + u * (x1 - x0)
      const py = mapY(mv)
      circle(ctx, px, py, 6, INK.red, '#fff1f2', 2)

      let state = 'Nghỉ (Bơm Na⁺/K⁺)'
      if (u >= 0.2 && u < 0.36) state = 'Khử cực: Na⁺ MỞ'
      else if (u >= 0.36 && u < 0.56) state = 'Tái phân cực: K⁺ MỞ'
      else if (u >= 0.56 && u < 0.72) state = 'Quá phân cực'

      k12Badge(ctx, w * 0.7, 50, `${Math.round(mv)} mV  •  ${state}`, INK.red, '#fff1f2')
      k12Sub(ctx, w, h, L('Ngưỡng kích thích: -55 mV → Đỉnh +30 mV → Phục hồi -70 mV', 'Threshold -55mV → Peak +30mV', '阈值 -55mV → 峰值 +30mV', '閾値 -55mV → ピーク +30mV', '역치 -55mV → 정점 +30mV'))
    } else {
      k12Title(ctx, w, L('Sarcomere co cơ: sợi Actin trượt trên Myosin', 'Sliding Filament (Sarcomere)', '肌小节滑行学说', '筋節の滑走説', '근절 활주설'))
      const contract = slider
      const zHalf = 165 - contract * 48
      const cx = w / 2
      const cy = h * 0.5

      // Z-lines
      k12Line(ctx, cx - zHalf, cy - 52, cx - zHalf, cy + 52, '#0f172a', 5)
      k12Line(ctx, cx + zHalf, cy - 52, cx + zHalf, cy + 52, '#0f172a', 5)
      textAt(ctx, 'Z', cx - zHalf, cy - 62, 11, INK.text)
      textAt(ctx, 'Z', cx + zHalf, cy - 62, 11, INK.text)

      // Thin actin filaments
      const actinLen = 96
      for (let r = -1; r <= 1; r++) {
        const y = cy + r * 30
        k12Line(ctx, cx - zHalf, y, cx - zHalf + actinLen, y, INK.sky, 3.2)
        k12Line(ctx, cx + zHalf, y, cx + zHalf - actinLen, y, INK.sky, 3.2)
      }

      // Thick myosin filaments (constant A band)
      const myoHalf = 74
      for (let r = -0.5; r <= 0.5; r += 1) {
        const y = cy + r * 30
        k12Line(ctx, cx - myoHalf, y, cx + myoHalf, y, INK.red, 6.5)
      }
      textAt(ctx, 'Đĩa A (không đổi)', cx, cy + 62, 10, INK.red)
      textAt(ctx, `Co cơ: ${Math.round(contract * 100)}%`, cx, 46, 11, INK.green)
      k12Sub(ctx, w, h, L('Kéo thanh trượt: đĩa I & vùng H hẹp lại, đĩa A giữ nguyên', 'Slide to contract sarcomere', '拖动收缩肌小节', 'スライダーで収縮', '슬라이더로 수축'))
    }
  },
  true,
)

// 9. lac-operon-crispr
const lacOperonMeta: K12FigureItem = {
  id: 'lac-operon-crispr',
  subject: 'biology',
  label: L(
    'Operon lac & Plasmid tái tổ hợp',
    'Lac operon & Recombinant plasmid',
    '乳糖操纵子与重组质粒',
    'ラクトースオペロンと組換えプラスミド',
    '젖당 오페론과 재조합 플라스미드',
  ),
  w: 480,
  h: 260,
  fields: ['variant'],
  grades: ['g12'],
  variants: [
    V('lac-off-on', 'Operon lac (Tắt / Bật)', 'Lac operon OFF / ON', '乳糖操纵子 关/开', 'lacオペロン OFF/ON', 'lac 오페론 OFF/ON'),
    V('plasmid-dna', 'Kĩ thuật plasmid tái tổ hợp', 'Recombinant plasmid cloning', '重组质粒克隆', '組換えプラスミド技術', '재조합 플라스미드 기술'),
  ],
}

registerSliderFigure(lacOperonMeta, (ctx, w, h, p) => {
  if (w < 140 || h < 100) {
    drawTinyFallback(ctx, w, h)
    return
  }
  const t = clamp(t0(p.tune), 0, 1)
  const isPlasmid = p.variant === 'plasmid-dna'

  if (!isPlasmid) {
    const isOn = t >= 0.5
    k12Title(ctx, w, L(`Operon lac ở E. coli — ${isOn ? 'CÓ lactose (BẬT)' : 'KHÔNG lactose (TẮT)'}`, 'E. coli Lac Operon', '大肠杆菌乳糖操纵子', '大腸菌lacオペロン', '대장균 lac 오페론'))

    const dnaY = h * 0.56
    const segs = [
      { lbl: 'lacI', w: 58, color: INK.violet, bg: '#ede9fe' },
      { lbl: 'P', w: 42, color: INK.sky, bg: '#e0f2fe' },
      { lbl: 'O', w: 42, color: INK.amber, bg: '#fef3c7' },
      { lbl: 'lacZ', w: 72, color: INK.green, bg: '#d1fae5' },
      { lbl: 'lacY', w: 72, color: INK.green, bg: '#d1fae5' },
      { lbl: 'lacA', w: 72, color: INK.green, bg: '#d1fae5' },
    ]
    let x = (w - 358 - 20) / 2
    segs.forEach((s, i) => {
      if (i === 1) x += 20
      roundCard(ctx, x, dnaY - 14, s.w, 28, s.color, s.bg, 4)
      textAt(ctx, s.lbl, x + s.w / 2, dnaY, 11, s.color)
      x += s.w
    })

    const ox = (w - 358 - 20) / 2 + 58 + 20 + 42 + 21
    const px = ox - 42

    if (!isOn) {
      // Repressor sitting on O
      roundCard(ctx, ox - 18, dnaY - 46, 36, 30, INK.red, '#fecdd3', 10)
      textAt(ctx, 'Ức chế', ox, dnaY - 31, 8.5, INK.red)
      // RNA pol blocked at P
      circle(ctx, px, dnaY - 34, 15, INK.sky, '#bae6fd', 2)
      textAt(ctx, '×', ox + 46, dnaY - 34, 18, INK.red)
      k12Badge(ctx, w / 2, 52, 'Không phiên mã → Không tạo enzyme phân giải lactose', INK.red, '#fff1f2')
    } else {
      // Allolactose detached repressor
      roundCard(ctx, ox + 10, dnaY - 94, 44, 24, INK.red, '#fee2e2', 10)
      circle(ctx, ox + 10, dnaY - 82, 8, INK.green, '#86efac', 1.4)
      textAt(ctx, 'Bị bất hoạt', ox + 36, dnaY - 82, 8, INK.red)
      // RNA polymerase transcribing
      arrowHead(ctx, px, dnaY - 34, w - 76, dnaY - 34, INK.green, 2.2, 7)
      circle(ctx, px + 88, dnaY - 34, 15, INK.sky, '#bae6fd', 2)
      textAt(ctx, 'ARN pol', px + 88, dnaY - 34, 8, INK.sky)
      k12Badge(ctx, w / 2, 52, 'Phiên mã BẬT → Tạo enzyme phân giải lactose (Z, Y, A)', INK.green, '#ecfdf5')
    }
    k12Sub(ctx, w, h, L('Kéo thanh trượt sang phải để thêm lactose (Allolactose)', 'Slide right to add lactose', '向右滑动添加乳糖', '右にスライドで乳糖添加', '오른쪽으로 밀어 젖당 추가'))
  } else {
    k12Title(ctx, w, L('Quy trình tạo ADN tái tổ hợp (Plasmid)', 'Recombinant Plasmid Cloning', '重组质粒克隆流程', '組換えプラスミド作成', '재조합 플라스미드 제작'))
    const step = t < 0.34 ? 0 : t < 0.67 ? 1 : 2
    const xs = [w * 0.18, w * 0.5, w * 0.82]
    const cy = h * 0.52

    // Step 1: Cut
    roundCard(ctx, xs[0] - 58, cy - 58, 116, 116, step === 0 ? INK.amber : '#cbd5e1', step === 0 ? '#fffbeb' : '#f8fafc', 10)
    circle(ctx, xs[0], cy - 4, 24, INK.sky, '#ffffff', 4)
    k12Line(ctx, xs[0] - 10, cy + 32, xs[0] + 10, cy + 32, INK.red, 4)
    textAt(ctx, '1. Cắt enzyme', xs[0], cy - 42, 10.5, INK.text)
    textAt(ctx, 'giới hạn', xs[0], cy + 44, 9.5, INK.muted)

    arrowHead(ctx, xs[0] + 62, cy, xs[1] - 62, cy, INK.muted, 1.8, 6)

    // Step 2: Ligase
    roundCard(ctx, xs[1] - 58, cy - 58, 116, 116, step === 1 ? INK.green : '#cbd5e1', step === 1 ? '#ecfdf5' : '#f8fafc', 10)
    circle(ctx, xs[1], cy - 4, 24, INK.sky, '#ffffff', 4)
    ctx.save()
    ctx.beginPath()
    ctx.arc(xs[1], cy - 4, 24, -0.5, 0.5)
    ink(ctx, INK.red)
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.restore()
    textAt(ctx, '2. Nối Ligase', xs[1], cy - 42, 10.5, INK.text)
    textAt(ctx, 'ADN tái tổ hợp', xs[1], cy + 44, 9.5, INK.green)

    arrowHead(ctx, xs[1] + 62, cy, xs[2] - 62, cy, INK.muted, 1.8, 6)

    // Step 3: Transform E. coli
    roundCard(ctx, xs[2] - 58, cy - 58, 116, 116, step === 2 ? INK.violet : '#cbd5e1', step === 2 ? '#f5f3ff' : '#f8fafc', 10)
    roundCard(ctx, xs[2] - 32, cy - 18, 64, 34, INK.violet, '#ffffff', 16)
    circle(ctx, xs[2] - 10, cy - 1, 9, INK.sky, '#ffffff', 2.5)
    circle(ctx, xs[2] + 12, cy - 1, 9, INK.red, '#ffffff', 2.5)
    textAt(ctx, '3. Biến nạp', xs[2], cy - 42, 10.5, INK.text)
    textAt(ctx, 'Nhân dòng E. coli', xs[2], cy + 44, 9.5, INK.violet)

    k12Sub(ctx, w, h, L('Kéo thanh trượt để làm nổi bật từng bước 1 → 2 → 3', 'Slide to highlight steps 1-3', '拖动查看步骤1-3', 'ステップ1-3を確認', '단계 1-3 확인'))
  }
})

// 10. climatograph-logic-algo
const csGeoMeta: K12FigureItem = {
  id: 'climatograph-logic-algo',
  subject: 'math',
  label: L(
    'Cổng logic, Tìm kiếm nhị phân & Khí hậu VN',
    'Logic gates, Binary search & Climatograph',
    '逻辑门、二分查找与气候图',
    '論理ゲート・二分探索・雨温図',
    '논리 게이트, 이진 탐색, 기후 그래프',
  ),
  w: 480,
  h: 270,
  fields: ['variant'],
  grades: ['g10', 'g11', 'g12'],
  variants: [
    V('logic-gates', 'Cổng logic (AND/OR/XOR/NOT)', 'Logic gates & truth table', '逻辑门与真值表', '論理ゲート', '논리 게이트'),
    V('binary-search', 'Tìm kiếm nhị phân (11 phần tử)', 'Binary search step-by-step', '二分查找演示', '二分探索ステップ', '이진 탐색 단계'),
    V('climatograph', 'Biểu đồ khí hậu (HN / ĐN / HCM)', 'Vietnam climatograph', '越南气候图', 'ベトナム雨温図', '베트남 기후 그래프'),
  ],
}

registerDualSliderFigure(
  csGeoMeta,
  (ctx, w, h, p, _t, v0, v1) => {
    if (w < 140 || h < 110) {
      drawTinyFallback(ctx, w, h)
      return
    }
    const variant = p.variant ?? 'logic-gates'

    if (variant === 'logic-gates') {
      const gates = ['AND', 'OR', 'XOR', 'NOT'] as const
      const gIdx = Math.min(3, Math.floor(v0 * 4))
      const gate = gates[gIdx]
      const row = Math.min(3, Math.floor(v1 * 4))
      const a = gate === 'NOT' ? (row >= 2 ? 1 : 0) : Math.floor(row / 2)
      const b = row % 2
      const out =
        gate === 'AND' ? (a & b) : gate === 'OR' ? (a | b) : gate === 'XOR' ? (a ^ b) : a === 1 ? 0 : 1

      k12Title(ctx, w, L(`Cổng logic ${gate} & Bảng chân trị`, `${gate} Logic Gate`, `${gate} 逻辑门`, `${gate} ゲート`, `${gate} 게이트`))
      const gx = w * 0.34
      const gy = h * 0.48
      // Input wires
      k12Line(ctx, 76, gate === 'NOT' ? gy : gy - 18, gx - 28, gate === 'NOT' ? gy : gy - 18, a ? INK.green : '#94a3b8', 2.8)
      textAt(ctx, `A = ${a}`, 54, gate === 'NOT' ? gy : gy - 18, 11, a ? INK.green : INK.muted)
      if (gate !== 'NOT') {
        k12Line(ctx, 76, gy + 18, gx - 28, gy + 18, b ? INK.green : '#94a3b8', 2.8)
        textAt(ctx, `B = ${b}`, 54, gy + 18, 11, b ? INK.green : INK.muted)
      }
      // Output wire
      k12Line(ctx, gx + 28, gy, gx + 88, gy, out ? INK.green : '#94a3b8', 2.8)
      k12Badge(ctx, gx + 106, gy, `Y = ${out}`, out ? INK.green : INK.muted, out ? '#ecfdf5' : '#f1f5f9')
      // Gate body
      roundCard(ctx, gx - 28, gy - 28, 56, 56, INK.sky, '#f0f9ff', 10)
      textAt(ctx, gate, gx, gy, 13, INK.sky)

      // Truth table on right
      const tx = w * 0.68
      const ty = 74
      textAt(ctx, gate === 'NOT' ? 'A  |  Y' : 'A   B  |  Y', tx + 44, ty, 10.5, INK.text)
      const rows = gate === 'NOT' ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]]
      rows.forEach((r, i) => {
        const ra = r[0]
        const rb = r[1] ?? 0
        const ry = gate === 'AND' ? ra & rb : gate === 'OR' ? ra | rb : gate === 'XOR' ? ra ^ rb : ra === 1 ? 0 : 1
        const isAct = gate === 'NOT' ? ra === a : ra === a && rb === b
        roundCard(ctx, tx, ty + 14 + i * 24, 90, 20, isAct ? INK.sky : '#e2e8f0', isAct ? '#e0f2fe' : '#ffffff', 4)
        textAt(ctx, gate === 'NOT' ? `${ra}  |  ${ry}` : `${ra}   ${rb}  |  ${ry}`, tx + 45, ty + 24 + i * 24, 10.5, isAct ? INK.sky : INK.text)
      })
    } else if (variant === 'binary-search') {
      const arr = [3, 7, 12, 18, 24, 31, 39, 45, 52, 64, 78]
      const target = arr[Math.min(arr.length - 1, Math.floor(v0 * arr.length))]
      const maxSteps = Math.floor(v1 * 4)

      let lo = 0
      let hi = arr.length - 1
      let mid = Math.floor((lo + hi) / 2)
      let found = false
      let msg = `Bắt đầu: tìm ${target}`
      for (let s = 0; s <= maxSteps; s++) {
        mid = Math.floor((lo + hi) / 2)
        if (arr[mid] === target) {
          msg = `Tìm thấy ${target} tại chỉ số ${mid}!`
          found = true
          break
        } else if (arr[mid] < target) {
          msg = `arr[${mid}]=${arr[mid]} < ${target} → thu hẹp sang phải`
          lo = mid + 1
        } else {
          msg = `arr[${mid}]=${arr[mid]} > ${target} → thu hẹp sang trái`
          hi = mid - 1
        }
      }

      k12Title(ctx, w, L(`Tìm kiếm nhị phân — mục tiêu: ${target}`, `Binary Search (target ${target})`, `二分查找 (${target})`, `二分探索 (${target})`, `이진 탐색 (${target})`))
      const bw = 36
      const gap = 3
      const sx = (w - (arr.length * bw + (arr.length - 1) * gap)) / 2
      const by = h * 0.48
      arr.forEach((val, i) => {
        const x = sx + i * (bw + gap)
        const inRange = i >= lo && i <= hi
        const isMid = i === mid
        roundCard(
          ctx,
          x,
          by - 18,
          bw,
          36,
          isMid ? (found ? INK.green : INK.amber) : inRange ? INK.sky : '#cbd5e1',
          isMid ? (found ? '#d1fae5' : '#fef3c7') : inRange ? '#f0f9ff' : '#f1f5f9',
          5,
        )
        textAt(ctx, `${val}`, x + bw / 2, by, 11.5, inRange || isMid ? INK.text : '#94a3b8')
        textAt(ctx, `${i}`, x + bw / 2, by + 28, 9, INK.muted)
      })
      k12Badge(ctx, w / 2, by - 44, msg, found ? INK.green : INK.amber, found ? '#ecfdf5' : '#fffbeb')
      textAt(ctx, `low=${lo}   mid=${mid}   high=${hi}`, w / 2, h - 56, 11, INK.text)
    } else {
      const cities = [
        {
          name: 'Hà Nội',
          temp: [17, 18, 21, 25, 28, 30, 30, 29, 28, 25, 22, 18],
          rain: [19, 27, 45, 91, 189, 240, 288, 318, 265, 130, 43, 21],
        },
        {
          name: 'Đà Nẵng',
          temp: [21, 22, 24, 26, 28, 29, 29, 29, 27, 25, 23, 21],
          rain: [96, 42, 26, 36, 62, 74, 82, 115, 360, 625, 385, 195],
        },
        {
          name: 'TP.HCM',
          temp: [26, 27, 28, 29, 29, 28, 27, 27, 27, 27, 26, 26],
          rain: [14, 4, 11, 50, 218, 312, 294, 270, 327, 267, 117, 48],
        },
      ]
      const city = cities[Math.min(2, Math.floor(v0 * 3))]
      const mIdx = Math.min(11, Math.floor(v1 * 12))

      k12Title(ctx, w, L(`Biểu đồ khí hậu ${city.name} (mưa mm · nhiệt °C)`, `Climatograph: ${city.name}`, `${city.name} 气候图`, `${city.name} 雨温図`, `${city.name} 기후 그래프`))
      const x0 = 46
      const x1 = w - 42
      const yTop = 48
      const yBot = h - 66
      const maxRain = 660
      const stepX = (x1 - x0) / 12

      k12Line(ctx, x0, yBot, x1, yBot, INK.muted, 1.4)
      k12Line(ctx, x0, yTop, x0, yBot, INK.sky, 1.2)
      k12Line(ctx, x1, yTop, x1, yBot, INK.red, 1.2)

      // Rain bars
      city.rain.forEach((mm, i) => {
        const bh = (mm / maxRain) * (yBot - yTop)
        const bx = x0 + i * stepX + 3
        roundCard(ctx, bx, yBot - bh, stepX - 6, Math.max(2, bh), i === mIdx ? '#0369a1' : INK.sky, i === mIdx ? '#38bdf8' : '#bae6fd', 2)
        textAt(ctx, `${i + 1}`, bx + (stepX - 6) / 2, yBot + 12, 9, i === mIdx ? INK.text : INK.muted)
      })

      // Temp curve
      ctx.save()
      ink(ctx, INK.red)
      ctx.lineWidth = 2.2
      ctx.beginPath()
      city.temp.forEach((c, i) => {
        const px = x0 + i * stepX + stepX / 2
        const py = yBot - ((c - 10) / 25) * (yBot - yTop)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
      ctx.restore()

      const hx = x0 + mIdx * stepX + stepX / 2
      const hy = yBot - ((city.temp[mIdx] - 10) / 25) * (yBot - yTop)
      circle(ctx, hx, hy, 5, INK.red, '#fff1f2', 2)

      k12Badge(ctx, w / 2, 42, `Tháng ${mIdx + 1}: ${city.temp[mIdx]} °C  •  ${city.rain[mIdx]} mm`, INK.sky, '#f0f9ff')
    }
  },
  false,
  (p) =>
    p.variant === 'binary-search'
      ? ['Mục tiêu (target)', 'Bước lặp']
      : p.variant === 'climatograph'
        ? ['Thành phố', 'Tháng']
        : ['Cổng logic', 'Tổ hợp (A, B)'],
  [0.2, 0.45],
)

export const K12_C3_CHEM_BIO_FIGURES: K12FigureItem[] = [
  orbitalBoxesHundMeta,
  enthalpyHessMeta,
  hbondMeta,
  steamDistillMeta,
  transitionComplexMeta,
  corrosionMeta,
  membranePumpMeta,
  actionPotentialMeta,
  lacOperonMeta,
  csGeoMeta,
]
