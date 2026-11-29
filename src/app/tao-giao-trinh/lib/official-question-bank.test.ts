import assert from 'node:assert/strict'
import test from 'node:test'
import {
  OFFICIAL_QUESTION_BANK_PLAN,
  isMassTextbookCurriculum,
  missingQuestionSlots,
} from './official-question-bank'

test('chỉ ba bộ sách đại trà có số bài mới tạo bộ câu', () => {
  assert.equal(isMassTextbookCurriculum({ textbookSetId: 'ket-noi-tri-thuc', lessonNumber: 8 }), true)
  assert.equal(isMassTextbookCurriculum({ textbookSetId: 'canh-dieu', lessonNumber: '1.5' }), true)
  assert.equal(isMassTextbookCurriculum({ textbookSetId: 'chan-troi-sang-tao', lessonNumber: 2 }), true)
  assert.equal(isMassTextbookCurriculum({ textbookSetId: 'khac', lessonNumber: 3 }), false)
  assert.equal(isMassTextbookCurriculum({ textbookSetId: 'ket-noi-tri-thuc', lessonNumber: null }), false)
  assert.equal(isMassTextbookCurriculum({ textbookSetId: 'ket-noi-tri-thuc', lessonNumber: '' }), false)
})

test('bộ câu là 6 trắc nghiệm và 5 tự luận', () => {
  const quiz = OFFICIAL_QUESTION_BANK_PLAN.filter((item) => item.kind === 'quiz').reduce((sum, item) => sum + item.count, 0)
  const essay = OFFICIAL_QUESTION_BANK_PLAN.filter((item) => item.kind === 'essay').reduce((sum, item) => sum + item.count, 0)
  assert.equal(quiz, 6)
  assert.equal(essay, 5)
})

test('chỉ tạo phần còn thiếu so với bộ chuẩn', () => {
  const missing = missingQuestionSlots([
    { type: 'quiz', difficulty: 'easy' },
    { type: 'quiz', difficulty: 'easy' },
    { type: 'quiz', difficulty: 'medium' },
    { type: 'essay', difficulty: 'nhan-biet' },
  ])
  assert.deepEqual(
    missing.map((slot) => `${slot.kind}:${slot.difficulty}`),
    [
      'quiz:medium',
      'quiz:hard',
      'quiz:hard',
      'essay:thong-hieu',
      'essay:van-dung-thap',
      'essay:van-dung-cao',
      'essay:thuc-te',
    ]
  )
})
