import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalGradeLevelId, equivalentGradeLevelIds, teachClassesMatchingGrade } from './curriculum-subjects'
import { normalizeCurriculumInput } from './curriculum-input-normalize'
import { canonicalSubjectId, equivalentSubjectIds, subjectIdFromFreeLabel } from '@/lib/lop/class-subject'

test('giáo trình lớp 6 chỉ ghép lớp khối 6', () => {
  const rows = [
    { classId: 'a', gradeLevelId: 'lop-6' },
    { classId: 'b', gradeLevelId: 'lop-7' },
    { classId: 'c', gradeLevelId: 'lop-6' },
    { classId: 'd', gradeLevelId: '' },
  ]
  const matched = teachClassesMatchingGrade(rows, 'lop-6')
  assert.deepEqual(matched.map((row) => row.classId), ['a', 'c'])
  assert.deepEqual(teachClassesMatchingGrade(rows, 'thcs').map((row) => row.classId), ['a', 'c'])
  assert.equal(canonicalGradeLevelId('thpt'), 'lop-12')
  assert.deepEqual(equivalentGradeLevelIds('lop-7'), ['lop-7'])
  assert.deepEqual(equivalentGradeLevelIds('lop-6'), ['lop-6', 'thcs'])
  assert.deepEqual(equivalentGradeLevelIds('thpt'), ['lop-12', 'thpt'])
  assert.deepEqual(teachClassesMatchingGrade(rows, 'lop-10'), [])
  assert.deepEqual(teachClassesMatchingGrade(rows, '  '), [])
})

test('mã môn chính tả tương đương (Mĩ thuật/Mỹ thuật, Vật lí/Vật lý, Địa lí/Địa lý) luôn khớp nhau', () => {
  assert.equal(subjectIdFromFreeLabel('Mĩ thuật'), 'my-thuat')
  assert.equal(subjectIdFromFreeLabel('Mỹ thuật'), 'my-thuat')
  assert.equal(subjectIdFromFreeLabel('Vật lí'), 'vat-ly')
  assert.equal(subjectIdFromFreeLabel('Địa lí'), 'dia-ly')

  assert.equal(canonicalSubjectId('mi-thuat'), 'my-thuat')
  assert.equal(canonicalSubjectId('my-thuat'), 'my-thuat')
  assert.equal(canonicalSubjectId('vat-li'), 'vat-ly')
  assert.equal(canonicalSubjectId('dia-li'), 'dia-ly')

  assert.deepEqual(equivalentSubjectIds('my-thuat'), ['my-thuat', 'mi-thuat'])
  assert.deepEqual(equivalentSubjectIds('mi-thuat'), ['my-thuat', 'mi-thuat'])
  assert.deepEqual(equivalentSubjectIds('vat-li'), ['vat-ly', 'vat-li'])
  assert.deepEqual(equivalentSubjectIds('toan'), ['toan'])

  const norm = normalizeCurriculumInput({ subjectId: 'mi-thuat', gradeLevelId: 'lop-7', lessonNumber: 7 })
  assert.equal(norm.subjectId, 'my-thuat')
  assert.equal(norm.gradeLevelId, 'lop-7')
})
