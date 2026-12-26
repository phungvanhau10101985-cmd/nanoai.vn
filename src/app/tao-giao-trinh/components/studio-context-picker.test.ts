import test from 'node:test'
import assert from 'node:assert/strict'
import {
  groupStudioClasses,
  resolveInitialStudioPickerStep,
  resolveStepAfterPickingClass,
  resolveStepAfterPickingCurriculum,
  shouldShowToolbarScrollHint,
  studioCurriculumMatchesClass,
} from '../lib/studio-context-helpers'
import type { StudioClassOption, StudioCurriculumOption } from '@/lib/db/teaching-studio-pg'

const sampleClasses: StudioClassOption[] = [
  {
    key: 'c1::toan',
    classId: 'c1',
    className: '12A6',
    schoolName: 'THPT Quảng Oai',
    subjectId: 'toan',
    subjectLabel: 'Toán học',
    gradeLevelId: 'lop-12',
  },
  {
    key: 'c1::vat-ly',
    classId: 'c1',
    className: '12A6',
    schoolName: 'THPT Quảng Oai',
    subjectId: 'vat-ly',
    subjectLabel: 'Vật lý',
    gradeLevelId: 'lop-12',
  },
  {
    key: 'c2::toan',
    classId: 'c2',
    className: '10A2',
    schoolName: 'THPT Quảng Oai',
    subjectId: 'toan',
    subjectLabel: 'Toán học',
    gradeLevelId: 'lop-10',
  },
]

test('groupStudioClasses deduplicates multi-subject classes cleanly', () => {
  const groups = groupStudioClasses(sampleClasses)
  assert.equal(groups.length, 2)
  assert.equal(groups[0].className, '12A6')
  assert.equal(groups[0].subjects.length, 2)
  assert.equal(groups[1].className, '10A2')
  assert.equal(groups[1].subjects.length, 1)
})

test('resolveStepAfterPickingClass skips subject step when class has only 1 subject', () => {
  const groups = groupStudioClasses(sampleClasses)
  const multi = resolveStepAfterPickingClass(groups[0])
  assert.equal(multi.nextStep, 'subject')
  assert.equal(multi.autoSelectedSubject, null)

  const single = resolveStepAfterPickingClass(groups[1])
  assert.equal(single.nextStep, 'curriculum')
  assert.equal(single.autoSelectedSubject?.key, 'c2::toan')
})

test('resolveStepAfterPickingCurriculum opens lesson step only when numLessons > 1', () => {
  assert.deepEqual(resolveStepAfterPickingCurriculum({ numLessons: 1 }), {
    shouldOpenLessonStep: false,
    defaultLessonNo: 1,
  })
  assert.deepEqual(resolveStepAfterPickingCurriculum({ numLessons: 3 }), {
    shouldOpenLessonStep: true,
    defaultLessonNo: 1,
  })
})

test('studioCurriculumMatchesClass matches equivalent subject and grade IDs', () => {
  const curr: StudioCurriculumOption = {
    id: 'cur1',
    topic: 'Vật lí 12',
    subjectId: 'vat-li',
    gradeLevelId: 'lop-12',
    numLessons: 2,
    lessonNumber: 1,
    updatedAt: null,
  }
  assert.equal(studioCurriculumMatchesClass(curr, sampleClasses[1]), true)
  assert.equal(studioCurriculumMatchesClass(curr, sampleClasses[0]), false)
  assert.equal(studioCurriculumMatchesClass(curr, sampleClasses[2]), false)
})

test('shouldShowToolbarScrollHint reminds up to 4 times and hides forever after Da hieu', () => {
  assert.equal(shouldShowToolbarScrollHint({ dismissed: false, views: 1 }), true)
  assert.equal(shouldShowToolbarScrollHint({ dismissed: false, views: 4 }), true)
  assert.equal(shouldShowToolbarScrollHint({ dismissed: false, views: 5 }), false)
  assert.equal(shouldShowToolbarScrollHint({ dismissed: true, views: 1 }), false)
})

test('resolveInitialStudioPickerStep opens curriculum list when teacher has curricula and no classes', () => {
  assert.equal(resolveInitialStudioPickerStep({ classCount: 0, curriculumCount: 3 }), 'curriculum')
  assert.equal(resolveInitialStudioPickerStep({ classCount: 2, curriculumCount: 3 }), 'class')
  assert.equal(resolveInitialStudioPickerStep({ classCount: 0, curriculumCount: 0 }), 'class')
})
