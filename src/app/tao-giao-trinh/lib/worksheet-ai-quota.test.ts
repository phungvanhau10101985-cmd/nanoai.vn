import assert from 'node:assert/strict'
import test from 'node:test'
import { quoteSgkExtract, quoteWorksheetQuestionBatch } from './worksheet-ai-quota'

test('10 câu đầu của giáo trình miễn phí, câu thứ 11 tính 0,2 credit', () => {
  const within = quoteWorksheetQuestionBatch({ requested: 10, curriculumCreated: 0, hasCurriculum: true })
  assert.deepEqual(within, { free: 10, paid: 0, credits: 0 })
  const eleventh = quoteWorksheetQuestionBatch({ requested: 1, curriculumCreated: 10, hasCurriculum: true })
  assert.deepEqual(eleventh, { free: 0, paid: 1, credits: 0.2 })
})

test('một lượt cắt ngang suất miễn phí của giáo trình', () => {
  const quote = quoteWorksheetQuestionBatch({ requested: 3, curriculumCreated: 9, hasCurriculum: true })
  assert.deepEqual(quote, { free: 1, paid: 2, credits: 0.4 })
})

test('giáo trình theo chủ đề không có suất miễn phí và không sai số dấu phẩy động', () => {
  const quote = quoteWorksheetQuestionBatch({
    requested: 5,
    curriculumCreated: 0,
    hasCurriculum: true,
    allowFree: false,
  })
  assert.deepEqual(quote, { free: 0, paid: 5, credits: 1 })
  const three = quoteWorksheetQuestionBatch({
    requested: 3,
    curriculumCreated: 0,
    hasCurriculum: true,
    allowFree: false,
  })
  assert.deepEqual(three, { free: 0, paid: 3, credits: 0.6 })
})

test('chưa gắn giáo trình thì không có suất miễn phí', () => {
  const quote = quoteWorksheetQuestionBatch({ requested: 2, curriculumCreated: 0, hasCurriculum: false })
  assert.deepEqual(quote, { free: 0, paid: 2, credits: 0.4 })
})

test('tách SGK một lần miễn phí trên giáo trình, lần sau tính 1 credit', () => {
  assert.deepEqual(quoteSgkExtract({ curriculumExtracts: 0, hasCurriculum: true }), { waived: true, credits: 0 })
  assert.deepEqual(quoteSgkExtract({ curriculumExtracts: 1, hasCurriculum: true }), { waived: false, credits: 1 })
})

test('tách SGK khi chưa có giáo trình thì tính 1 credit', () => {
  assert.deepEqual(quoteSgkExtract({ curriculumExtracts: 0, hasCurriculum: false }), { waived: false, credits: 1 })
})
