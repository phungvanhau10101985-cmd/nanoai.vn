import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIGURE_ITEMS, drawFigureLocal, figureItem, freshFigureParams, moveFigureTune } from './figures'
import { K12_ALL_FIGURES } from './figures-k12-index'
import {
  figureStageBadgeLabel,
  missingGradeAssignments,
  normalizeWhiteboardSearch,
} from './figure-grade'
import { registeredFigureIds } from './figure-registry'

function makeRecordingCtx() {
  const events = { drawCalls: 0, texts: [] as string[], negativeRadii: [] as number[] }
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, prop) => {
      if (prop === 'arc') {
        return (_x: number, _y: number, r: number) => {
          if (!Number.isFinite(r) || r < 0) events.negativeRadii.push(r)
          events.drawCalls += 1
        }
      }
      if (prop === 'fillText' || prop === 'strokeText') {
        return (value: string) => {
          if (typeof value === 'string') events.texts.push(value)
          events.drawCalls += 1
        }
      }
      if (prop === 'measureText') {
        return (value: string) => ({ width: String(value || '').length * 7 })
      }
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => undefined })
      }
      return () => {
        events.drawCalls += 1
      }
    },
    set: () => true,
  })
  return { ctx, events }
}

test('đủ 85 mô hình 2D K-12 mới đã đăng ký và có cấp học đầy đủ', () => {
  assert.equal(K12_ALL_FIGURES.length, 85)
  assert.deepEqual(missingGradeAssignments(FIGURE_ITEMS), [])
  const ids = new Set(FIGURE_ITEMS.map((item) => item.id))
  const drawn = new Set(registeredFigureIds())
  const allowedSubjects = new Set(['math', 'physics', 'chemistry', 'biology'])
  for (const fig of K12_ALL_FIGURES) {
    assert.equal(allowedSubjects.has(fig.subject), true, `${fig.id} invalid subject`)
    assert.equal(ids.has(fig.id), true, `${fig.id} missing from FIGURE_ITEMS`)
    assert.equal(drawn.has(fig.id), true, `${fig.id} missing from registry`)
    assert.ok(fig.grades.length > 0, `${fig.id} missing grades`)
  }
})

test('mọi mô hình 2D K-12 và biến thể vẽ an toàn ở kích thước chuẩn, siêu nhỏ (40×24), time=NaN và time=-8', () => {
  for (const fig of K12_ALL_FIGURES) {
    const item = figureItem(fig.id)
    assert.ok(item, fig.id)
    const variants = item.variants?.map((v) => v.id) ?? ['']
    for (const variant of variants) {
      const base = { ...freshFigureParams(item), variant }
      const normal = makeRecordingCtx()
      drawFigureLocal(normal.ctx, item.id, base, item.w, item.h, 1.5)
      assert.ok(normal.events.drawCalls > 0, `${item.id}/${variant} produced no draw calls`)
      assert.deepEqual(normal.events.negativeRadii, [], `${item.id}/${variant} negative radius`)

      const tiny = makeRecordingCtx()
      drawFigureLocal(tiny.ctx, item.id, { ...base, run: true, shift: 12, clock: 4 }, 40, 24, Number.NaN)
      assert.deepEqual(tiny.events.negativeRadii, [], `${item.id}/${variant} negative radius on tiny`)

      const neg = makeRecordingCtx()
      drawFigureLocal(neg.ctx, item.id, base, item.w, item.h, -8)
      assert.deepEqual(neg.events.negativeRadii, [], `${item.id}/${variant} negative radius at t=-8`)
    }
  }
})

test('kéo con trượt moveFigureTune đổi tham số chính xác trên các mô hình 2D tiêu biểu', () => {
  for (const id of ['abacus-place-value', 'pascal-hydraulic-pressure', 'conic-sections-lab', 'riemann-integral-sum']) {
    const item = figureItem(id)
    assert.ok(item, id)
    const params = freshFigureParams(item)
    const left = moveFigureTune(id, params, item.w, item.h, 'k', { x: 40, y: item.h - 16 }, 0)
    const right = moveFigureTune(id, params, item.w, item.h, 'k', { x: item.w - 40, y: item.h - 16 }, 0)
    assert.ok(right.tune[0] > left.tune[0], `${id} slider must increase from left to right`)
  }
})

test('tìm kiếm tiếng Việt không dấu và huy hiệu cấp học hoạt động chính xác', () => {
  assert.equal(normalizeWhiteboardSearch('Đường tròn & Đồng phân'), 'duong tron dong phan')
  assert.equal(normalizeWhiteboardSearch('Quang hợp lá xanh'), 'quang hop la xanh')
  assert.equal(normalizeWhiteboardSearch('  Cấp 1 — Đếm  '), 'cap 1 dem')
  assert.equal(figureStageBadgeLabel(['p12', 'p3'])?.[0], 'C1')
  assert.equal(figureStageBadgeLabel(['g6', 'g8'])?.[0], 'C2')
  assert.equal(figureStageBadgeLabel(['g10', 'g12'])?.[0], 'C3')
  assert.equal(figureStageBadgeLabel(['p45', 'g12'])?.[0], 'C1–3')
})
