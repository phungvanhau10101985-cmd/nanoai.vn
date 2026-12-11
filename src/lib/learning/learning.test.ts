import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseAndNormalizeLearningPath,
  sanitizeStepForStudent,
  type LearningPathJson,
} from './path-schema'
import { gradeLearningStep } from './grade-step'
import { computeNextLeitnerState, computeStars } from './leitner'
import { buildStudentSession } from './build-session'

const SAMPLE_PATH: LearningPathJson = {
  title: 'Ôn tập Quang hợp',
  summary: 'Nắm nguyên liệu, sản phẩm và vai trò của quang hợp.',
  concepts: [
    { key: 'c1', title: 'Nguyên liệu quang hợp', summary: 'Cây cần nước, CO₂ và ánh sáng.' },
    { key: 'c2', title: 'Sản phẩm quang hợp', summary: 'Tạo chất hữu cơ (glucose) và O₂.' },
  ],
  steps: [
    {
      id: 's1',
      conceptKey: 'c1',
      stage: 'warmup',
      type: 'hook',
      prompt: 'Đặt chậu cây trong phòng tối kín 1 tuần thì chuyện gì xảy ra?',
      options: ['Cây lớn nhanh hơn', 'Lá vàng dần vì thiếu ánh sáng', 'Không đổi'],
      reveal: 'Thiếu ánh sáng, cây không thể quang hợp tạo chất dinh dưỡng.',
    },
    {
      id: 's2',
      conceptKey: 'c1',
      stage: 'learn',
      type: 'concept_card',
      heading: '3 nguyên liệu thiết yếu',
      body: 'Quang hợp diễn ra chủ yếu ở lục lạp trong lá xanh nhờ ánh sáng mặt trời.',
      bullets: ['Nước (H₂O) hút từ rễ', 'Khí CO₂ đi qua khí khổng', 'Ánh sáng mặt trời'],
      example: 'Cây đặt gần cửa sổ hướng sáng xanh tốt hơn cây trong góc tối.',
    },
    {
      id: 's3',
      conceptKey: 'c1',
      stage: 'learn',
      type: 'mcq',
      question: 'Khí nào cây hấp thụ từ không khí để quang hợp?',
      options: ['O₂', 'N₂', 'CO₂', 'H₂'],
      correctIndex: 2,
      explanation: 'Cây hấp thụ CO₂ qua khí khổng ở lá.',
      altExplanation: 'Nhớ mẹo: người thở ra CO₂, cây hít CO₂ để tạo O₂.',
      sibling: {
        question: 'Bộ phận nào của lá giúp khí CO₂ đi vào?',
        options: ['Khí khổng', 'Vỏ rễ', 'Mạch gỗ', 'Thân cây'],
        correctIndex: 0,
        explanation: 'Khí khổng là các lỗ nhỏ trên lá giúp trao đổi khí.',
      },
    },
    {
      id: 's4',
      conceptKey: 'c2',
      stage: 'learn',
      type: 'true_false',
      statement: 'Quang hợp giải phóng khí O₂ ra môi trường.',
      correctAnswer: true,
      explanation: 'O₂ là sản phẩm quan trọng của quang hợp.',
    },
    {
      id: 's5',
      conceptKey: 'c2',
      stage: 'learn',
      type: 'fill_blank',
      prompt: 'Chọn từ thích hợp',
      sentence: 'Quang hợp chuyển năng lượng ánh sáng thành năng lượng hóa học trong ___.',
      wordBank: ['chất hữu cơ', 'đá vôi', 'khí nitơ', 'muối ăn'],
      correctWord: 'chất hữu cơ',
      explanation: 'Cây tạo glucose (chất hữu cơ) dự trữ năng lượng.',
    },
    {
      id: 's6',
      conceptKey: 'c1',
      stage: 'practice',
      type: 'match_pairs',
      prompt: 'Ghép thành phần với vai trò',
      pairs: [
        { left: 'Rễ cây', right: 'Hút nước và muối khoáng' },
        { left: 'Lục lạp', right: 'Hấp thụ ánh sáng' },
        { left: 'Khí khổng', right: 'Trao đổi CO₂ và O₂' },
      ],
      explanation: 'Mỗi bộ phận đảm nhận một mắt xích của quá trình quang hợp.',
    },
    {
      id: 's7',
      conceptKey: 'c2',
      stage: 'practice',
      type: 'order_steps',
      prompt: 'Sắp xếp quá trình',
      correctOrder: ['Rễ hút nước', 'Lá thu ánh sáng và CO₂', 'Tạo chất hữu cơ và O₂'],
      explanation: 'Từ lấy nguyên liệu đến tổng hợp sản phẩm.',
    },
    {
      id: 's8',
      conceptKey: 'c2',
      stage: 'practice',
      type: 'categorize',
      prompt: 'Phân loại nguyên liệu và sản phẩm',
      categories: ['Nguyên liệu', 'Sản phẩm'],
      items: [
        { text: 'Nước (H₂O)', categoryIndex: 0 },
        { text: 'Khí CO₂', categoryIndex: 0 },
        { text: 'Khí O₂', categoryIndex: 1 },
        { text: 'Glucose', categoryIndex: 1 },
      ],
      explanation: 'Nguyên liệu đi vào gồm nước + CO₂; sản phẩm đi ra gồm glucose + O₂.',
    },
    {
      id: 's9',
      conceptKey: 'c2',
      stage: 'recap',
      type: 'recap',
      heading: 'Tóm tắt tiết học',
      takeaways: ['Cần nước, CO₂, ánh sáng', 'Tạo chất hữu cơ và O₂'],
    },
  ],
}

test('sanitizeStepForStudent never leaks correct answers', () => {
  for (const step of SAMPLE_PATH.steps) {
    const clean = sanitizeStepForStudent(step, 'user-1')
    const serialized = JSON.stringify(clean)
    assert.equal('correctIndex' in clean, false)
    assert.equal('correctAnswer' in clean, false)
    assert.equal('correctWord' in clean, false)
    assert.equal('correctOrder' in clean, false)
    assert.equal('sibling' in clean, false)
    if (step.type === 'order_steps' && clean.type === 'order_steps') {
      assert.notDeepEqual(clean.shuffledItems, step.correctOrder)
    }
    assert.ok(serialized.length > 0)
  }
})

test('gradeLearningStep grades all interactive step types accurately', () => {
  // MCQ right and wrong (wrong must NOT leak answer, only show hint & concept reminder)
  const mcq = SAMPLE_PATH.steps[2]
  const rightMcq = gradeLearningStep(SAMPLE_PATH, mcq, { kind: 'mcq', selectedIndex: 2 })
  assert.equal(rightMcq.correct, true)
  assert.ok(rightMcq.explanation.length > 0)
  assert.equal((rightMcq.correctPayload as { correctIndex?: number })?.correctIndex, 2)

  const wrongMcq = gradeLearningStep(SAMPLE_PATH, mcq, { kind: 'mcq', selectedIndex: 0 })
  assert.equal(wrongMcq.correct, false)
  assert.equal(wrongMcq.correctPayload, undefined)
  assert.equal(wrongMcq.explanation, '')
  assert.ok(wrongMcq.altExplanation)
  assert.ok(wrongMcq.conceptHint)

  // Partial feedback on match_pairs when partially right
  const partialPairs = gradeLearningStep(SAMPLE_PATH, SAMPLE_PATH.steps[5], {
    kind: 'match_pairs',
    pairs: [
      { left: 'Rễ cây', right: 'Hút nước và muối khoáng' },
      { left: 'Lục lạp', right: 'Trao đổi CO₂ và O₂' },
      { left: 'Khí khổng', right: 'Hấp thụ ánh sáng' },
    ],
  })
  assert.equal(partialPairs.correct, false)
  assert.equal(partialPairs.correctPayload, undefined)
  assert.match(partialPairs.partialSummary ?? '', /1\/3/)

  // True/False
  assert.equal(
    gradeLearningStep(SAMPLE_PATH, SAMPLE_PATH.steps[3], { kind: 'true_false', answer: true }).correct,
    true
  )
  assert.equal(
    gradeLearningStep(SAMPLE_PATH, SAMPLE_PATH.steps[3], { kind: 'true_false', answer: false }).correct,
    false
  )

  // Fill blank
  assert.equal(
    gradeLearningStep(SAMPLE_PATH, SAMPLE_PATH.steps[4], { kind: 'fill_blank', word: 'Chất Hữu Cơ' }).correct,
    true
  )

  // Match pairs
  assert.equal(
    gradeLearningStep(SAMPLE_PATH, SAMPLE_PATH.steps[5], {
      kind: 'match_pairs',
      pairs: [
        { left: 'Rễ cây', right: 'Hút nước và muối khoáng' },
        { left: 'Lục lạp', right: 'Hấp thụ ánh sáng' },
        { left: 'Khí khổng', right: 'Trao đổi CO₂ và O₂' },
      ],
    }).correct,
    true
  )

  // Order steps
  assert.equal(
    gradeLearningStep(SAMPLE_PATH, SAMPLE_PATH.steps[6], {
      kind: 'order_steps',
      order: ['Rễ hút nước', 'Lá thu ánh sáng và CO₂', 'Tạo chất hữu cơ và O₂'],
    }).correct,
    true
  )

  // Categorize
  assert.equal(
    gradeLearningStep(SAMPLE_PATH, SAMPLE_PATH.steps[7], {
      kind: 'categorize',
      assignments: [
        { text: 'Nước (H₂O)', categoryIndex: 0 },
        { text: 'Khí CO₂', categoryIndex: 0 },
        { text: 'Khí O₂', categoryIndex: 1 },
        { text: 'Glucose', categoryIndex: 1 },
      ],
    }).correct,
    true
  )
})

test('parseAndNormalizeLearningPath handles fenced JSON and drops broken steps gracefully', () => {
  const raw = '```json\n' + JSON.stringify({
    title: 'Test',
    concepts: [{ key: 'c1', title: 'C1', summary: 'S1' }],
    steps: [
      { id: 's1', conceptKey: 'unknown_key', type: 'true_false', statement: 'A', correctAnswer: 'true', explanation: 'OK' },
      { id: 'bad', type: 'unknown_type' },
      { id: 's1', conceptKey: 'c1', type: 'recap', heading: 'Tóm tắt', takeaways: ['1', '2'] },
    ],
  }) + '\n```'
  const parsed = parseAndNormalizeLearningPath(raw)
  assert.ok(parsed)
  assert.equal(parsed.steps.length, 2)
  assert.equal(parsed.steps[0].conceptKey, 'c1')
  assert.notEqual(parsed.steps[0].id, parsed.steps[1].id)
})

test('Leitner box progression and star calculation', () => {
  const now = new Date('2026-12-11T00:00:00Z')
  const up = computeNextLeitnerState({ currentBox: 1, currentMastery: 0, correct: true, now })
  assert.equal(up.box, 2)
  assert.ok(up.mastery >= 25)
  assert.equal(up.nextReviewAt.toISOString(), '2026-12-13T00:00:00.000Z')

  const down = computeNextLeitnerState({ currentBox: 4, currentMastery: 80, correct: false, now })
  assert.equal(down.box, 1)
  assert.equal(down.mastery, 60)

  assert.equal(computeStars(9, 10), 3)
  assert.equal(computeStars(7, 10), 2)
  assert.equal(computeStars(4, 10), 1)
})

test('buildStudentSession includes cards on first_review and skips them on spaced_review', () => {
  const first = buildStudentSession(SAMPLE_PATH, 'first_review', 'u1')
  assert.equal(first.steps.length, SAMPLE_PATH.steps.length)
  assert.equal(first.totalGradedSteps, 6)

  const spaced = buildStudentSession(SAMPLE_PATH, 'spaced_review', 'u1')
  assert.equal(spaced.steps.some((s) => s.type === 'concept_card' || s.type === 'hook'), false)
  assert.equal(spaced.totalGradedSteps, 6)
})
