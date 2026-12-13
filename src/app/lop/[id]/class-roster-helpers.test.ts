import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildRosterSubjectScores,
  filterAndSortRosterMembers,
  memberMatchesRosterQuery,
  normalizeRosterSearchText,
} from './class-roster-helpers'

test('buildRosterSubjectScores removes duplicate subject pills when multiple teachers teach the same subject', () => {
  const map = buildRosterSubjectScores({
    classSubjects: [
      { subjectId: 'toan', subjectLabel: 'Toán học', teacherId: 'teacher-a' },
      { subjectId: 'toan', subjectLabel: 'Toán học', teacherId: 'teacher-b' },
    ],
    members: [
      { userId: 'stu-1', name: 'Dương Bảo Lan', birthDate: '2008-10-16', kind: 'student', removable: false },
    ],
    examSessions: [
      { id: 'sess-1', subjectId: 'toan', teacherId: 'teacher-a', practiceHomework: false },
    ],
    examAttempts: [
      { sessionId: 'sess-1', userId: 'stu-1', score: 8.5, maxScore: 10, practiceHomework: false },
    ],
    focusSubject: null,
    isTeacher: true,
    viewerUserId: 'teacher-a',
    resolveLabel: (s) => s.subjectLabel,
  })

  const lines = map.get('stu-1') ?? []
  assert.equal(lines.length, 1)
  assert.equal(lines[0]?.label, 'Toán học')
  assert.equal(lines[0]?.points, 8.5)
})

test('buildRosterSubjectScores deduplicates duplicate subject rows in student view and merges scores', () => {
  const map = buildRosterSubjectScores({
    classSubjects: [
      { subjectId: 'toan', subjectLabel: 'Toán học', teacherId: 'teacher-a' },
      { subjectId: 'toan', subjectLabel: 'Toán học', teacherId: 'teacher-b' },
      { subjectId: 'ngu-van', subjectLabel: 'Ngữ văn', teacherId: 'teacher-c' },
    ],
    members: [
      { userId: 'stu-1', name: 'Nguyễn Minh Sơn', birthDate: null, kind: 'student', removable: false },
    ],
    examSessions: [
      { id: 's1', subjectId: 'toan', teacherId: 'teacher-a' },
      { id: 's2', subjectId: 'toan', teacherId: 'teacher-b' },
    ],
    examAttempts: [
      { sessionId: 's1', userId: 'stu-1', score: 8, maxScore: 10 },
      { sessionId: 's2', userId: 'stu-1', score: 6, maxScore: 10 },
    ],
    focusSubject: null,
    isTeacher: false,
    viewerUserId: 'stu-1',
    resolveLabel: (s) => s.subjectLabel,
  })

  const lines = map.get('stu-1') ?? []
  assert.equal(lines.length, 2)
  assert.equal(lines[0]?.subjectId, 'toan')
  assert.equal(lines[0]?.points, 7)
  assert.equal(lines[1]?.subjectId, 'ngu-van')
  assert.equal(lines[1]?.points, null)
})

test('memberMatchesRosterQuery matches Vietnamese names without diacritics and studentCode', () => {
  const stu = {
    userId: 'u1',
    name: 'Dương Bảo Lan',
    birthDate: '2008-10-16',
    kind: 'student' as const,
    removable: false,
    studentCode: 'TST91494621',
    loginCode: '937390',
  }
  assert.equal(normalizeRosterSearchText('Đặng Quốc Đạt'), 'dang quoc dat')
  assert.equal(memberMatchesRosterQuery(stu, 'duong bao'), true)
  assert.equal(memberMatchesRosterQuery(stu, '914946'), true)
  assert.equal(memberMatchesRosterQuery(stu, '937390'), true)
  assert.equal(memberMatchesRosterQuery(stu, 'minh son'), false)
})

test('filterAndSortRosterMembers filters by needs-support and sorts by needsSupportLessons desc', () => {
  const members = [
    { userId: 'u1', name: 'An', birthDate: null, kind: 'student' as const, removable: false, accountLinked: true },
    { userId: 'u2', name: 'Bình', birthDate: null, kind: 'student' as const, removable: false, accountLinked: true },
    { userId: 'u3', name: 'Chi', birthDate: null, kind: 'student' as const, removable: false, accountLinked: false },
  ]
  const learning = {
    u1: { completedLessons: 2, totalTaughtLessons: 2, masteredLessons: 2, needsSupportLessons: 0, inProgressLessons: 0, totalStars: 6, avgFirstTryAccuracy: 95 },
    u2: { completedLessons: 1, totalTaughtLessons: 2, masteredLessons: 0, needsSupportLessons: 2, inProgressLessons: 0, totalStars: 1, avgFirstTryAccuracy: 45 },
  }
  const supportOnly = filterAndSortRosterMembers({
    members,
    query: '',
    filter: 'needs-support',
    selectedTokens: new Set(),
    tokenByUserId: new Map(),
    learningByUserId: learning,
  })
  assert.deepEqual(supportOnly.map((m) => m.userId), ['u2'])

  const sorted = filterAndSortRosterMembers({
    members,
    query: '',
    filter: 'all',
    selectedTokens: new Set(),
    tokenByUserId: new Map(),
    learningByUserId: learning,
    sortBySupport: true,
  })
  assert.deepEqual(sorted.map((m) => m.userId), ['u2', 'u1', 'u3'])
})
