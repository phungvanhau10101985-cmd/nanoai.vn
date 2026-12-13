import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildDetachedStudioUrl,
  isDetachableCurriculumHref,
} from './teacher-slide-window'

test('isDetachableCurriculumHref matches /giao-trinh Studio links and ignores embed/classic/other routes', () => {
  assert.equal(isDetachableCurriculumHref('/giao-trinh'), true)
  assert.equal(
    isDetachableCurriculumHref('/giao-trinh?openCurriculum=9a9152f2&lesson=2&classId=0d2b&subject=toan'),
    true
  )
  assert.equal(isDetachableCurriculumHref('/tao-giao-trinh?classId=abc'), true)
  assert.equal(isDetachableCurriculumHref('/giao-trinh?embed=1'), false)
  assert.equal(isDetachableCurriculumHref('/giao-trinh?view=classic'), false)
  assert.equal(isDetachableCurriculumHref('/giao-trinh?detached=1'), false)
  assert.equal(isDetachableCurriculumHref('/giao-trinh/lo-trinh?curriculum=abc'), false)
  assert.equal(isDetachableCurriculumHref('/lop/123/giao-trinh'), false)
  assert.equal(isDetachableCurriculumHref('https://other.example.com/giao-trinh'), false)
})

test('buildDetachedStudioUrl preserves query parameters and appends detached=1', () => {
  const out = buildDetachedStudioUrl(
    '/giao-trinh?openCurriculum=9a9152f2&lesson=2&classId=0d2b&subject=toan'
  )
  assert.equal(
    out,
    '/giao-trinh?openCurriculum=9a9152f2&lesson=2&classId=0d2b&subject=toan&detached=1'
  )
})
