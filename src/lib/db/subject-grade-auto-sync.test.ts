import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeExamLineageRootId,
  selectSyncableExamTemplates,
  type CachedExamTemplateCandidate,
} from './subject-grade-auto-sync-pg'

function makeTpl(overrides: Partial<CachedExamTemplateCandidate> & { id: string }): CachedExamTemplateCandidate {
  return {
    id: overrides.id,
    lineageRootId: overrides.lineageRootId ?? overrides.id,
    teacherId: overrides.teacherId ?? 'teacher-other',
    title: overrides.title ?? 'Đề Toán 12',
    examType: overrides.examType ?? '15ph',
    subjectId: overrides.subjectId ?? 'toan',
    gradeLevelId: overrides.gradeLevelId ?? 'lop-12',
    durationMinutes: overrides.durationMinutes ?? 15,
    minutesPerQuestion: overrides.minutesPerQuestion ?? 1,
    config: overrides.config ?? {},
    practiceHomework: overrides.practiceHomework ?? false,
  }
}

test('normalizeExamLineageRootId prefers explicit lineageRootId and falls back to id', () => {
  assert.equal(normalizeExamLineageRootId('sess-2', 'root-1'), 'root-1')
  assert.equal(normalizeExamLineageRootId('sess-2', null), 'sess-2')
  assert.equal(normalizeExamLineageRootId('sess-2', '  '), 'sess-2')
})

test('selectSyncableExamTemplates skips existing and hidden lineages and prioritizes own templates first', () => {
  const candidates: CachedExamTemplateCandidate[] = [
    makeTpl({ id: 'shared-exam-1', teacherId: 'teacher-b', practiceHomework: false }),
    makeTpl({ id: 'own-exam-1', teacherId: 'teacher-a', practiceHomework: false }),
    makeTpl({ id: 'existing-exam', teacherId: 'teacher-a', practiceHomework: false }),
    makeTpl({ id: 'hidden-exam', teacherId: 'teacher-b', practiceHomework: false }),
    makeTpl({ id: 'shared-hw-1', teacherId: 'teacher-b', practiceHomework: true }),
    makeTpl({ id: 'own-hw-1', teacherId: 'teacher-a', practiceHomework: true }),
    // Duplicate lineage of shared-hw-1
    makeTpl({ id: 'shared-hw-1-copy', lineageRootId: 'shared-hw-1', teacherId: 'teacher-c', practiceHomework: true }),
  ]

  const picked = selectSyncableExamTemplates({
    candidates,
    existingLineageIds: new Set(['existing-exam']),
    hiddenLineageIds: new Set(['hidden-exam']),
    teacherId: 'teacher-a',
    maxPerKind: 10,
  })

  assert.deepEqual(
    picked.map((p) => p.id),
    ['own-exam-1', 'shared-exam-1', 'own-hw-1', 'shared-hw-1']
  )
})

test('selectSyncableExamTemplates enforces maxPerKind independently for exams and homeworks', () => {
  const candidates: CachedExamTemplateCandidate[] = [
    makeTpl({ id: 'e1', practiceHomework: false }),
    makeTpl({ id: 'e2', practiceHomework: false }),
    makeTpl({ id: 'e3', practiceHomework: false }),
    makeTpl({ id: 'h1', practiceHomework: true }),
    makeTpl({ id: 'h2', practiceHomework: true }),
    makeTpl({ id: 'h3', practiceHomework: true }),
  ]
  const picked = selectSyncableExamTemplates({
    candidates,
    existingLineageIds: new Set(),
    hiddenLineageIds: new Set(),
    teacherId: 'teacher-a',
    maxPerKind: 2,
  })
  assert.deepEqual(
    picked.map((p) => p.id),
    ['e1', 'e2', 'h1', 'h2']
  )
})
