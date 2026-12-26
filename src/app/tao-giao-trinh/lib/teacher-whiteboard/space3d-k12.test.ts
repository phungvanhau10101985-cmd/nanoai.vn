import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ALL_SPACE3D_EXPERIMENTS,
  ALL_SPACE3D_EXPERIMENT_IDS,
  SPACE3D_EXPERIMENT_IDS,
  SPACE3D_K12_EXPERIMENT_IDS,
  applyWhiteboardMessage,
  buildExperiment3DScene,
  createExperiment3DObject,
  emptySpace3DState,
  emptyWhiteboardState,
  experiment3DDef,
  sanitizeSpace3DObject,
  sanitizeSpace3DState,
  space3DExperimentVisible,
} from './index'

function assertFiniteVec(v: { x: number; y: number; z: number }, label: string) {
  assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z), `${label} non-finite`)
}

test('giữ nguyên 16 ID gốc và mở rộng đủ 26 thí nghiệm 3D mới (tổng 42)', () => {
  assert.equal(SPACE3D_EXPERIMENT_IDS.length, 16)
  assert.equal(SPACE3D_K12_EXPERIMENT_IDS.length, 26)
  assert.equal(ALL_SPACE3D_EXPERIMENT_IDS.length, 42)
  assert.equal(ALL_SPACE3D_EXPERIMENTS.length, 42)
  for (const exp of ALL_SPACE3D_EXPERIMENTS) {
    assert.ok(exp.grades && exp.grades.length > 0, `${exp.id} missing grades`)
  }
})

test('toàn bộ 20 mô hình 3D K-12 dựng cảnh hữu hạn, có metric ở mọi biến thể và thời điểm', () => {
  for (const id of SPACE3D_K12_EXPERIMENT_IDS) {
    const def = experiment3DDef(id)
    assert.equal(def.id, id)
    const variants = def.variants?.map((v) => v.id) ?? [def.defaultVariant]
    for (const variant of variants) {
      const obj = { ...createExperiment3DObject(`exp-${id}`, id), variant, running: true }
      for (const liveTime of [0, 1.8]) {
        const scene = buildExperiment3DScene(obj, liveTime)
        const total = scene.faces.length + scene.lines.length + scene.arrows.length + scene.spheres.length
        assert.ok(total > 0, `${id}/${variant} produced no drawables`)
        assert.ok(scene.metrics.length > 0, `${id}/${variant} produced no metrics`)
        for (const f of scene.faces) f.points.forEach((p) => assertFiniteVec(p, `${id} face`))
        for (const l of scene.lines) {
          assertFiniteVec(l.a, `${id} line.a`)
          assertFiniteVec(l.b, `${id} line.b`)
        }
        for (const a of scene.arrows) {
          assertFiniteVec(a.from, `${id} arrow.from`)
          assertFiniteVec(a.to, `${id} arrow.to`)
        }
        for (const s of scene.spheres) assertFiniteVec(s.pos, `${id} sphere`)
      }
    }
  }
})

test('sanitize, đồng bộ wire và lọc theo cấp lớp hoạt động đúng cho mô hình 3D mới', () => {
  const cubes = createExperiment3DObject('c1-cubes', 'unit-cubes-volume-3d')
  const conic = createExperiment3DObject('c3-conic', 'conic-double-cone-3d')
  assert.ok(sanitizeSpace3DObject(cubes))
  assert.ok(sanitizeSpace3DObject(conic))

  const space = sanitizeSpace3DState({
    ...emptySpace3DState(),
    objects: [cubes, conic],
  })
  assert.equal(space.objects.length, 2)

  let student = emptyWhiteboardState()
  student = applyWhiteboardMessage(student, { type: 'whiteboard-3d-sync', space3d: space })
  assert.equal(student.mode, '3d')
  assert.equal(student.space3d?.objects.length, 2)

  assert.equal(space3DExperimentVisible(experiment3DDef('unit-cubes-volume-3d'), 'p45', 'band'), true)
  assert.equal(space3DExperimentVisible(experiment3DDef('unit-cubes-volume-3d'), 'g12', 'band'), false)
  assert.equal(space3DExperimentVisible(experiment3DDef('moon-phases-eclipse-3d'), 'g6', 'band'), true)
  assert.equal(space3DExperimentVisible(experiment3DDef('moon-phases-eclipse-3d'), 'g8', 'stage'), true)
  assert.equal(space3DExperimentVisible(experiment3DDef('conic-double-cone-3d'), 'g10', 'band'), true)
  assert.equal(space3DExperimentVisible(experiment3DDef('conic-double-cone-3d'), 'p45', 'band'), false)
  assert.equal(space3DExperimentVisible(experiment3DDef('conic-double-cone-3d'), 'p45', 'all'), true)
})
