import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EXAM_HIDDEN_GRACE_MS,
  EXAM_MEDIA_PICKER_GRACE_MS,
  EXAM_SIGNAL_LOST_MS,
  hasEssayQuestionInLayoutSnapshot,
  isExamSignalLost,
  resolveExamHiddenSubmitDelayMs,
} from './exam-presence'

test('isExamSignalLost giữ nguyên ngưỡng 25s bình thường và chấp nhận mốc gia hạn tương lai khi mở picker', () => {
  const now = 1_700_000_000_000
  const okNormal = new Date(now - EXAM_SIGNAL_LOST_MS + 1000).toISOString()
  const lostNormal = new Date(now - EXAM_SIGNAL_LOST_MS - 1000).toISOString()
  const extendedPicker = new Date(now + EXAM_MEDIA_PICKER_GRACE_MS).toISOString()
  assert.equal(isExamSignalLost(okNormal, now), false)
  assert.equal(isExamSignalLost(lostNormal, now), true)
  assert.equal(isExamSignalLost(extendedPicker, now + 60_000), false)
  assert.equal(isExamSignalLost(extendedPicker, now + EXAM_MEDIA_PICKER_GRACE_MS + EXAM_SIGNAL_LOST_MS + 1), true)
})

test('hasEssayQuestionInLayoutSnapshot chỉ trả true khi đề thật sự có câu tự luận', () => {
  const quizOnly = {
    v: 1,
    questionOrder: ['q1', 'q2'],
    optionPerms: { q1: [0, 1, 2, 3], q2: [3, 2, 1, 0] },
  }
  const mixed = {
    v: 1,
    questionOrder: ['q1', 'e1'],
    optionPerms: { q1: [0, 1, 2, 3] },
  }
  const essayOnly = {
    v: 1,
    questionOrder: ['e1'],
    optionPerms: {},
  }
  assert.equal(hasEssayQuestionInLayoutSnapshot(quizOnly), false)
  assert.equal(hasEssayQuestionInLayoutSnapshot(mixed), true)
  assert.equal(hasEssayQuestionInLayoutSnapshot(essayOnly), true)
  assert.equal(hasEssayQuestionInLayoutSnapshot(null), false)
})

test('resolveExamHiddenSubmitDelayMs giữ 3 giây bình thường và kéo dài trong cửa sổ chọn/chụp ảnh tự luận', () => {
  const now = 100_000
  assert.equal(
    resolveExamHiddenSubmitDelayMs({ pickerActive: false, pickerUntilMs: now + 60_000, nowMs: now }),
    EXAM_HIDDEN_GRACE_MS
  )
  assert.equal(
    resolveExamHiddenSubmitDelayMs({ pickerActive: true, pickerUntilMs: now - 100, nowMs: now }),
    EXAM_HIDDEN_GRACE_MS
  )
  assert.equal(
    resolveExamHiddenSubmitDelayMs({ pickerActive: true, pickerUntilMs: now + 75_000, nowMs: now }),
    75_000
  )
  assert.equal(
    resolveExamHiddenSubmitDelayMs({ pickerActive: true, pickerUntilMs: now + 1_000, nowMs: now }),
    EXAM_HIDDEN_GRACE_MS
  )
})
