import test from 'node:test'
import assert from 'node:assert/strict'
import type { LearningPathJson } from './path-schema'
import { buildLessonTeacherReport, classifyStudentMastery, detectRushedGuessing } from './report-metrics'

const PATH: LearningPathJson = {
  title: 'Ôn tập Quang hợp',
  concepts: [
    { key: 'c1', title: 'Nguyên liệu', summary: 'Nước, CO₂, ánh sáng' },
    { key: 'c2', title: 'Sản phẩm', summary: 'Glucose và O₂' },
  ],
  steps: [
    {
      id: 's1',
      conceptKey: 'c1',
      type: 'concept_card',
      heading: 'Nguyên liệu',
      body: 'Cây cần nước, CO₂ và ánh sáng.',
    },
    {
      id: 's2',
      conceptKey: 'c1',
      type: 'mcq',
      question: 'Cây hấp thụ khí nào để quang hợp?',
      options: ['O₂', 'CO₂', 'N₂', 'H₂'],
      correctIndex: 1,
      explanation: 'Hấp thụ CO₂.',
    },
    {
      id: 's3',
      conceptKey: 'c2',
      type: 'true_false',
      statement: 'Quang hợp tạo ra O₂.',
      correctAnswer: true,
      explanation: 'Đúng.',
    },
  ],
}

test('classifyStudentMastery separates mastered, needs_support, in_progress, not_started', () => {
  assert.equal(
    classifyStudentMastery({ completed: true, started: true, firstTryCorrect: 5, firstTryTotal: 5, maxTriesOnStep: 1 }),
    'mastered'
  )
  assert.equal(
    classifyStudentMastery({ completed: true, started: true, firstTryCorrect: 4, firstTryTotal: 5, maxTriesOnStep: 3 }),
    'needs_support'
  )
  assert.equal(
    classifyStudentMastery({ completed: true, started: true, firstTryCorrect: 3, firstTryTotal: 5, maxTriesOnStep: 2 }),
    'needs_support'
  )
  assert.equal(
    classifyStudentMastery({ completed: false, started: true, firstTryCorrect: 1, firstTryTotal: 2, maxTriesOnStep: 1 }),
    'in_progress'
  )
  assert.equal(
    classifyStudentMastery({ completed: false, started: false, firstTryCorrect: 0, firstTryTotal: 0, maxTriesOnStep: 0 }),
    'not_started'
  )
})

test('detectRushedGuessing flags repeated sub-2.5s wrong answers', () => {
  assert.equal(detectRushedGuessing([{ correct: false, ms: 1200 }, { correct: false, ms: 1800 }]), true)
  assert.equal(detectRushedGuessing([{ correct: false, ms: 1200 }, { correct: true, ms: 1000 }]), false)
  assert.equal(detectRushedGuessing([{ correct: false, ms: 6000 }, { correct: false, ms: 5000 }]), false)
})

test('buildLessonTeacherReport builds all 3 tiers accurately', () => {
  const report = buildLessonTeacherReport({
    path: PATH,
    roster: [
      { userId: 'u1', name: 'Nguyễn An', sortNo: 1 },
      { userId: 'u2', name: 'Trần Bình', sortNo: 2 },
      { userId: 'u3', name: 'Lê Chi', sortNo: 3 },
      { userId: 'roster:HS04', name: 'Phạm Dũng', sortNo: 4 },
    ],
    progressRows: [
      {
        userId: 'u1',
        currentStep: 3,
        firstTryCorrect: 2,
        firstTryTotal: 2,
        stars: 3,
        bestStars: 3,
        completedRuns: 1,
        startedAt: '2026-12-11T01:00:00Z',
        completedAt: '2026-12-11T01:05:00Z',
        updatedAt: '2026-12-11T01:05:00Z',
      },
      {
        userId: 'u2',
        currentStep: 3,
        firstTryCorrect: 1,
        firstTryTotal: 2,
        stars: 1,
        bestStars: 1,
        completedRuns: 1,
        startedAt: '2026-12-11T01:10:00Z',
        completedAt: '2026-12-11T01:15:00Z',
        updatedAt: '2026-12-11T01:15:00Z',
      },
      {
        userId: 'u3',
        currentStep: 1,
        firstTryCorrect: 0,
        firstTryTotal: 1,
        stars: 0,
        bestStars: 0,
        completedRuns: 0,
        startedAt: '2026-12-11T01:20:00Z',
        completedAt: null,
        updatedAt: '2026-12-11T01:21:00Z',
      },
    ],
    attempts: [
      // u1 gets both right first try
      { id: 'a1', userId: 'u1', itemId: 's2', conceptKey: 'c1', correct: true, isSibling: false, answerJson: { kind: 'mcq', selectedIndex: 1 }, ms: 5000, createdAt: '2026-12-11T01:01:00Z' },
      { id: 'a2', userId: 'u1', itemId: 's3', conceptKey: 'c2', correct: true, isSibling: false, answerJson: { kind: 'true_false', answer: true }, ms: 4000, createdAt: '2026-12-11T01:02:00Z' },
      // u2 fails s2 twice fast then succeeds, gets s3 right
      { id: 'a3', userId: 'u2', itemId: 's2', conceptKey: 'c1', correct: false, isSibling: false, answerJson: { kind: 'mcq', selectedIndex: 0 }, ms: 1500, createdAt: '2026-12-11T01:11:00Z' },
      { id: 'a4', userId: 'u2', itemId: 's2', conceptKey: 'c1', correct: false, isSibling: false, answerJson: { kind: 'mcq', selectedIndex: 2 }, ms: 1800, createdAt: '2026-12-11T01:11:05Z' },
      { id: 'a5', userId: 'u2', itemId: 's2', conceptKey: 'c1', correct: true, isSibling: false, answerJson: { kind: 'mcq', selectedIndex: 1 }, ms: 7000, createdAt: '2026-12-11T01:11:15Z' },
      { id: 'a6', userId: 'u2', itemId: 's3', conceptKey: 'c2', correct: true, isSibling: false, answerJson: { kind: 'true_false', answer: true }, ms: 4500, createdAt: '2026-12-11T01:12:00Z' },
      // u3 picks wrong on s2 (same wrong option A as u2!) and stops
      { id: 'a7', userId: 'u3', itemId: 's2', conceptKey: 'c1', correct: false, isSibling: false, answerJson: { kind: 'mcq', selectedIndex: 0 }, ms: 6000, createdAt: '2026-12-11T01:20:30Z' },
    ],
    masteryRows: [
      { userId: 'u1', conceptKey: 'c1', box: 2, mastery: 85 },
      { userId: 'u1', conceptKey: 'c2', box: 2, mastery: 90 },
      { userId: 'u2', conceptKey: 'c1', box: 1, mastery: 40 },
      { userId: 'u2', conceptKey: 'c2', box: 2, mastery: 80 },
    ],
  })

  assert.equal(report.summary.totalStudents, 4)
  assert.equal(report.summary.completedCount, 2)
  assert.equal(report.summary.masteredCount, 1)
  assert.equal(report.summary.needsSupportCount, 1)
  assert.equal(report.summary.inProgressCount, 1)
  assert.equal(report.summary.notStartedCount, 1)

  // Needs support sorted first!
  assert.equal(report.students[0].userId, 'u2')
  assert.equal(report.students[0].status, 'needs_support')
  assert.equal(report.students[0].rushedFlag, true)
  assert.equal(report.students[0].journey[0].attempts.length, 3)
  assert.equal(report.students[0].journey[0].attempts[0].answerText, 'A. O₂')

  // Weakest concept first (c1 < c2)
  assert.equal(report.conceptStats[0].key, 'c1')
  assert.equal(report.conceptStats[0].weakStudentCount, 2)

  // Hardest question shows top wrong answer ("A. O₂", count 2)
  assert.equal(report.hardestQuestions.length, 1)
  assert.equal(report.hardestQuestions[0].stepId, 's2')
  assert.equal(report.hardestQuestions[0].topWrongAnswer?.text, 'A. O₂')
  assert.equal(report.hardestQuestions[0].topWrongAnswer?.count, 2)
})
