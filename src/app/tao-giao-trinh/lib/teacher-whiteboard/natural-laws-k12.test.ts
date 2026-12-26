import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import {
  buildExperiment3DScene,
  createExperiment3DObject,
  v3Cross,
  v3Len,
  v3Sub,
} from './index'
import { drawFigureLocal, figureItem, freshFigureParams } from './figures'
import { K12_ALL_FIGURES } from './figures-k12-index'

function makeRecordingCtx() {
  const texts: string[] = []
  const lines: Array<[number, number, number, number]> = []
  let lastX = 0
  let lastY = 0
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, prop) => {
      if (prop === 'moveTo') {
        return (x: number, y: number) => {
          lastX = x
          lastY = y
        }
      }
      if (prop === 'lineTo') {
        return (x: number, y: number) => {
          lines.push([lastX, lastY, x, y])
          lastX = x
          lastY = y
        }
      }
      if (prop === 'fillText' || prop === 'strokeText') {
        return (value: string) => {
          if (typeof value === 'string') texts.push(value)
        }
      }
      if (prop === 'measureText') {
        return (value: string) => ({ width: String(value || '').length * 7 })
      }
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => undefined })
      }
      return () => undefined
    },
    set: () => true,
  })
  return { ctx, texts, lines }
}

test('gnomon-compass-3d: Mặt Trời, đỉnh cọc và đầu bóng luôn thẳng hàng & sáng đổ bóng về Tây', () => {
  for (const hour of [7.0, 9.5, 12.0, 14.5, 16.5]) {
    const obj = {
      ...createExperiment3DObject('gnomon-check', 'gnomon-compass-3d'),
      params: [hour, 1.8, 65],
      running: false,
    }
    const scene = buildExperiment3DScene(obj, 0)
    const sunSphere = scene.spheres.find((s) => s.label === 'Mặt Trời')
    const tipSnap = scene.snapPoints.find((p) => p.label === 'Đỉnh cọc')
    const shadowSnap = scene.snapPoints.find((p) => p.label === 'Đầu bóng')
    assert.ok(sunSphere && tipSnap && shadowSnap, `hour=${hour} missing sun/tip/shadow`)

    const vST = v3Sub(tipSnap.pos, sunSphere.pos)
    const vTB = v3Sub(shadowSnap.pos, tipSnap.pos)
    const crossLen = v3Len(v3Cross(vST, vTB))
    const denom = Math.max(1e-6, v3Len(vST) * v3Len(vTB))
    assert.ok(crossLen / denom < 0.025, `hour=${hour} rays not collinear: sin=${crossLen / denom}`)

    if (hour < 11.5) {
      assert.ok(sunSphere.pos.x > 0, `hour=${hour} morning sun must be East (+x)`)
      assert.ok(shadowSnap.pos.x < 0, `hour=${hour} morning shadow must fall West (-x)`)
    } else if (hour > 12.5) {
      assert.ok(sunSphere.pos.x < 0, `hour=${hour} afternoon sun must be West (-x)`)
      assert.ok(shadowSnap.pos.x > 0, `hour=${hour} afternoon shadow must fall East (+x)`)
    }
  }
})

test('moon-phases-eclipse-3d: chóp bóng tối nhật thực di chuyển bám theo vị trí Mặt Trăng', () => {
  const obj = {
    ...createExperiment3DObject('eclipse-check', 'moon-phases-eclipse-3d'),
    variant: 'solar-eclipse',
    params: [0, 1.0],
    running: true,
  }
  const scene = buildExperiment3DScene(obj, 1.2)
  const moonSnap = scene.snapPoints.find((p) => p.label === 'Mặt Trăng')
  assert.ok(moonSnap && Math.abs(moonSnap.pos.y) > 0.15, 'moon should be off y=0 at t=1.2')

  const shadowFaces = scene.faces.filter((f) => f.fill === '#0f172a')
  assert.ok(shadowFaces.length > 0, 'solar eclipse must render dark umbra cone faces')
  const avgY =
    shadowFaces.reduce(
      (acc, f) => acc + f.points.reduce((s, p) => s + p.y, 0) / Math.max(1, f.points.length),
      0,
    ) / shadowFaces.length
  assert.equal(Math.sign(avgY), Math.sign(moonSnap.pos.y), `shadow cone avgY=${avgY} must follow moon.y=${moonSnap.pos.y}`)
})

test('dc-motor-coil-3d: đổi chiều nguồn đảo cực nhãn chổi than và giữ độ lớn lực từ F=BIL', () => {
  const fwd = buildExperiment3DScene(
    { ...createExperiment3DObject('dc-fwd', 'dc-motor-coil-3d'), params: [30, 1, 0], running: false },
    0,
  )
  const rev = buildExperiment3DScene(
    { ...createExperiment3DObject('dc-rev', 'dc-motor-coil-3d'), params: [30, -1, 0], running: false },
    0,
  )
  const fwdB1 = fwd.labels.find((l) => l.text.startsWith('B1'))?.text
  const revB1 = rev.labels.find((l) => l.text.startsWith('B1'))?.text
  assert.equal(fwdB1, 'B1 (−)')
  assert.equal(revB1, 'B1 (+)')

  const at0 = buildExperiment3DScene(
    { ...createExperiment3DObject('dc-0', 'dc-motor-coil-3d'), params: [0, 1, 0], running: false },
    0,
  )
  const at60 = buildExperiment3DScene(
    { ...createExperiment3DObject('dc-60', 'dc-motor-coil-3d'), params: [60, 1, 0], running: false },
    0,
  )
  const fLen = (s: typeof at0) => {
    const a = s.arrows.find((ar) => ar.label === 'F₁')
    return a ? v3Len(v3Sub(a.to, a.from)) : 0
  }
  assert.ok(fLen(at0) > 0 && Math.abs(fLen(at0) - fLen(at60)) < 1e-4, 'F=BIL magnitude must stay constant outside dead zone')
})

test('seasons-earth-orbit-3d: giữ nguyên phương trục nghiêng 23.5° tại cả 4 mùa', () => {
  const objBase = createExperiment3DObject('seasons-check', 'seasons-earth-orbit-3d')
  const angles = [0, 90, 180, 270]
  const axisDirs: Array<{ x: number; y: number; z: number }> = []
  for (const deg of angles) {
    const scene = buildExperiment3DScene(
      { ...objBase, variant: 'orbit', params: [deg, 0], running: false },
      0,
    )
    assert.ok(scene.metrics.length > 0)
    // Find North/South axis line or pole labels to verify constant tilt direction
    const poleLine = scene.lines.find((l) => l.color === '#dc2626' || l.color === '#0f172a' || Math.abs(l.a.z - l.b.z) > 1.0)
    if (poleLine) {
      const d = v3Sub(poleLine.b, poleLine.a)
      const len = v3Len(d)
      if (len > 0.5) {
        const sgn = d.z >= 0 ? 1 : -1
        axisDirs.push({ x: (sgn * d.x) / len, y: (sgn * d.y) / len, z: (sgn * d.z) / len })
      }
    }
  }
  const metricsJun = buildExperiment3DScene(
    { ...objBase, variant: 'orbit', params: [180, 0], running: false },
    0,
  ).metrics.join(' ')
  const metricsDec = buildExperiment3DScene(
    { ...objBase, variant: 'orbit', params: [0, 0], running: false },
    0,
  ).metrics.join(' ')
  assert.ok(/Hạ chí|22\/6|\+23[.,]5/.test(metricsJun), `expected June solstice info, got: ${metricsJun}`)
  assert.ok(/Đông chí|22\/12|−23[.,]5|-23[.,]5/.test(metricsDec), `expected Dec solstice info, got: ${metricsDec}`)
  if (axisDirs.length >= 2) {
    for (let i = 1; i < axisDirs.length; i += 1) {
      const dot = axisDirs[0].x * axisDirs[i].x + axisDirs[0].y * axisDirs[i].y + axisDirs[0].z * axisDirs[i].z
      assert.ok(dot > 0.99, `Earth axis tilted away from parallel at step ${i}: dot=${dot}`)
    }
  }
})

test('2D quy luật tự nhiên: bóng cọc qua đỉnh cọc, nến úp cốc ~1/5 O2, chuẩn độ KMnO4, tỉ lệ 1:2:3', () => {
  // 1. compass-sun-shadow morning ray passes through pole tip (cx=230, groundY=178, poleH=44 => tipY=134)
  const sunItem = figureItem('compass-sun-shadow')!
  const sunRec = makeRecordingCtx()
  drawFigureLocal(
    sunRec.ctx,
    sunItem.id,
    { ...freshFigureParams(sunItem), variant: 'shadow', tune: [0.2] },
    sunItem.w,
    sunItem.h,
    0,
  )
  const touchesPoleTip = sunRec.lines.some(
    ([x1, y1, x2, y2]) =>
      (Math.abs(x1 - sunItem.w / 2) < 1 && Math.abs(y1 - 134) < 1) ||
      (Math.abs(x2 - sunItem.w / 2) < 1 && Math.abs(y2 - 134) < 1),
  )
  assert.equal(touchesPoleTip, true, 'sun ray must pass through pole tip')
  assert.ok(sunRec.texts.some((txt) => txt.includes('Tây')), 'morning shadow label should indicate West')

  // 2. candle-oxygen-jar-primary shows ~1/5 (21%) O2 limit
  const candleItem = figureItem('candle-oxygen-jar-primary')!
  const candleRec = makeRecordingCtx()
  drawFigureLocal(
    candleRec.ctx,
    candleItem.id,
    { ...freshFigureParams(candleItem), tune: [1] },
    candleItem.w,
    candleItem.h,
    5,
  )
  assert.ok(
    candleRec.texts.some((txt) => /1\/5|20%|21%/.test(txt)),
    'candle jar must explain ~1/5 (21%) O2 volume rise',
  )

  // 3. redox-titration-kmno4 equivalence point at 10.0 mL
  const redoxItem = figureItem('redox-titration-kmno4')!
  const redoxRec = makeRecordingCtx()
  drawFigureLocal(
    redoxRec.ctx,
    redoxItem.id,
    { ...freshFigureParams(redoxItem), tune: [0.5] },
    redoxItem.w,
    redoxItem.h,
    0,
  )
  assert.ok(
    redoxRec.texts.some((txt) => /10[.,]0\s*mL/.test(txt)),
    'KMnO4 titration must mark 10.0 mL equivalence volume',
  )

  // 4. cylinder-cone-sphere-ratio 1:2:3
  const ratioItem = figureItem('cylinder-cone-sphere-ratio')!
  const ratioRec = makeRecordingCtx()
  drawFigureLocal(
    ratioRec.ctx,
    ratioItem.id,
    { ...freshFigureParams(ratioItem), tune: [0.6] },
    ratioItem.w,
    ratioItem.h,
    0,
  )
  assert.ok(
    ratioRec.texts.some((txt) => /1\s*:\s*2\s*:\s*3/.test(txt)),
    'cone:sphere:cylinder must show 1:2:3 ratio',
  )
})

test('toàn bộ 85 mô hình 2D K-12 đều có mặt trong MENU_GROUPS trên giao diện', () => {
  const panelPath = resolve(
    process.cwd(),
    'src/app/tao-giao-trinh/components/teacher-whiteboard-figure-panel.tsx',
  )
  const src = readFileSync(panelPath, 'utf8')
  const missing = K12_ALL_FIGURES.filter((fig) => !src.includes(`'${fig.id}'`)).map((f) => f.id)
  assert.deepEqual(missing, [], `K-12 figures missing from MENU_GROUPS: ${missing.join(', ')}`)
})

test('heart-double-circulation-3d: ống mạch mịn liền khối, 3 pha tim 0.8s và đủ 4 ngăn + 4 van', () => {
  const base = createExperiment3DObject('heart-check', 'heart-double-circulation-3d')
  // At 75 bpm, 1 beat = 0.8 s: 0.05s atrial systole, 0.25s ventricular systole, 0.60s diastole
  const phaseCases: Array<[number, RegExp]> = [
    [0.05, /nhĩ co.*Van nhĩ–thất MỞ.*Van ĐM ĐÓNG/i],
    [0.25, /thất co.*Van nhĩ–thất ĐÓNG.*Van ĐM MỞ/i],
    [0.60, /dãn chung.*Van ĐM ĐÓNG/i],
  ]
  for (const [liveT, pattern] of phaseCases) {
    const sc = buildExperiment3DScene({ ...base, variant: 'oxygen-exchange', params: [75, 98, 1.0], running: true }, liveT)
    assert.ok(sc.faces.length >= 600 && sc.faces.length <= 2800, `unexpected face count: ${sc.faces.length}`)
    assert.ok(sc.metrics.some((m) => pattern.test(m)), `t=${liveT}s metrics mismatch: ${sc.metrics.join(' | ')}`)
    assert.ok(sc.labels.some((l) => l.text === 'Van 3 lá'))
    assert.ok(sc.labels.some((l) => l.text === 'Van 2 lá'))
    assert.ok(sc.labels.some((l) => l.text.includes('Vách ngăn tim')))
  }
  const loopScene = buildExperiment3DScene({ ...base, variant: 'double-loop', params: [75, 98, 1.0], running: true }, 0.25)
  assert.ok(loopScene.labels.some((l) => l.text === 'Thân ĐM phổi'))
  assert.ok(loopScene.labels.some((l) => l.text === 'TM chủ trên'))
  assert.ok(loopScene.labels.some((l) => l.text === 'TM chủ dưới'))
  assert.ok(loopScene.labels.some((l) => l.text.includes('TM phổi')))
})
