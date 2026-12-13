import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStudentClassTodoItems, buildTeacherClassTodoItems } from './class-todo-items'

test('buildStudentClassTodoItems collects pending exams, homework, and reviews and hides completed ones', () => {
  const items = buildStudentClassTodoItems({
    classId: 'cls-1',
    viewerUserId: 'stu-1',
    focusSubject: null,
    subjectLabelByKey: { 'toan:t1': 'Toán học', 'ly:t2': 'Vật lý' },
    examSessions: [
      {
        id: 'ex-1',
        code: 'EX1',
        title: 'Kiểm tra 15 phút',
        createdAt: null,
        practiceHomework: false,
        teacherId: 't1',
        subjectId: 'toan',
        gradeLevelId: '12',
        durationMinutes: 15,
      },
      {
        id: 'hw-1',
        code: 'HW1',
        title: 'Phiếu bài tập Vectơ',
        createdAt: null,
        practiceHomework: true,
        teacherId: 't1',
        subjectId: 'toan',
        gradeLevelId: '12',
        durationMinutes: 0,
      },
      {
        id: 'hw-done',
        code: 'HWD',
        title: 'Phiếu đã nộp',
        createdAt: null,
        practiceHomework: true,
        teacherId: 't2',
        subjectId: 'ly',
        gradeLevelId: '12',
        durationMinutes: 0,
      },
    ],
    examAttempts: [
      {
        id: 'att-1',
        sessionId: 'hw-done',
        examCode: 'HWD',
        examTitle: 'Phiếu đã nộp',
        studentName: 'An',
        userId: 'stu-1',
        score: 9,
        maxScore: 10,
        submittedAt: '2026-12-11T01:00:00Z',
        gradingMeta: null,
        practiceHomework: true,
      },
    ],
    taughtLessons: [
      {
        subjectId: 'toan',
        teacherId: 't1',
        curriculumId: 'cur-1',
        lessonNo: 1,
        title: 'Tọa độ không gian',
        topic: 'Toán 12',
        hasPublishedPath: true,
        hasDraftPersonalPath: false,
        stepCount: 10,
        studentCompleted: false,
        studentCurrentStep: 3,
        needsSupportCount: 0,
        completedCount: 0,
        totalStudents: 20,
      },
      {
        subjectId: 'ly',
        teacherId: 't2',
        curriculumId: 'cur-2',
        lessonNo: 2,
        title: 'Dao động điều hòa',
        topic: 'Lý 12',
        hasPublishedPath: true,
        hasDraftPersonalPath: false,
        stepCount: 10,
        studentCompleted: true,
        studentCurrentStep: 10,
        needsSupportCount: 0,
        completedCount: 1,
        totalStudents: 20,
      },
    ],
  })

  assert.equal(items.length, 3)
  assert.deepEqual(
    items.map((i) => i.kind),
    ['exam', 'homework', 'review']
  )
  assert.match(items[2].subtitle, /3\/10/)
})

test('buildTeacherClassTodoItems collects ungraded essays, review drafts, and weak lessons for own subjects only', () => {
  const items = buildTeacherClassTodoItems({
    classId: 'cls-1',
    teacherId: 't1',
    focusSubject: null,
    subjectLabelByKey: { 'toan:t1': 'Toán học', 'ly:t2': 'Vật lý' },
    examSessions: [
      {
        id: 'ex-1',
        code: 'EX1',
        title: 'Đề giữa kỳ',
        createdAt: null,
        practiceHomework: false,
        teacherId: 't1',
        subjectId: 'toan',
        gradeLevelId: '12',
        durationMinutes: 45,
      },
      {
        id: 'ex-other',
        code: 'EX2',
        title: 'Đề của GV khác',
        createdAt: null,
        practiceHomework: false,
        teacherId: 't2',
        subjectId: 'ly',
        gradeLevelId: '12',
        durationMinutes: 45,
      },
    ],
    examAttempts: [
      {
        id: 'a1',
        sessionId: 'ex-1',
        examCode: 'EX1',
        examTitle: 'Đề giữa kỳ',
        studentName: 'An',
        userId: 'stu-1',
        score: 5,
        maxScore: 10,
        submittedAt: '2026-12-11T01:00:00Z',
        gradingMeta: {
          quizCorrect: 5,
          quizTotal: 5,
          quizPoints: 5,
          quizPointsMax: 5,
          essayPointsMax: 5,
        },
        practiceHomework: false,
      },
      {
        id: 'a2',
        sessionId: 'ex-other',
        examCode: 'EX2',
        examTitle: 'Đề của GV khác',
        studentName: 'An',
        userId: 'stu-1',
        score: 5,
        maxScore: 10,
        submittedAt: '2026-12-11T01:00:00Z',
        gradingMeta: {
          quizCorrect: 5,
          quizTotal: 5,
          quizPoints: 5,
          quizPointsMax: 5,
          essayPointsMax: 5,
        },
        practiceHomework: false,
      },
    ],
    taughtLessons: [
      {
        subjectId: 'toan',
        teacherId: 't1',
        curriculumId: 'cur-1',
        lessonNo: 1,
        title: 'Tiết chưa duyệt',
        topic: 'Toán',
        hasPublishedPath: false,
        hasDraftPersonalPath: false,
        stepCount: 0,
        studentCompleted: false,
        studentCurrentStep: 0,
        needsSupportCount: 0,
        completedCount: 0,
        totalStudents: 21,
      },
      {
        subjectId: 'toan',
        teacherId: 't1',
        curriculumId: 'cur-1',
        lessonNo: 2,
        title: 'Tiết có HS chưa vững',
        topic: 'Toán',
        hasPublishedPath: true,
        hasDraftPersonalPath: false,
        stepCount: 12,
        studentCompleted: false,
        studentCurrentStep: 0,
        needsSupportCount: 4,
        completedCount: 15,
        totalStudents: 21,
      },
    ],
  })

  assert.equal(items.length, 3)
  assert.deepEqual(
    items.map((i) => i.kind),
    ['grade_essay', 'review_draft', 'support_weak']
  )
  assert.match(items[0].subtitle, /1 bài tự luận/)
  assert.match(items[2].subtitle, /4 HS chưa vững/)
})

test('autoSyncedPending exams/homeworks stay out of student to-do until assigned', () => {
  const items = buildStudentClassTodoItems({
    classId: 'cls-1',
    viewerUserId: 'stu-1',
    focusSubject: null,
    subjectLabelByKey: { 'toan:t1': 'Toán học' },
    examSessions: [
      {
        id: 'ex-cached',
        code: 'CACHED',
        title: 'Đề đồng bộ nền từ kho',
        createdAt: null,
        practiceHomework: false,
        teacherId: 't1',
        subjectId: 'toan',
        gradeLevelId: '12',
        durationMinutes: 45,
        autoSyncedPending: true,
      },
      {
        id: 'ex-assigned',
        code: 'ASSGN',
        title: 'Đề giáo viên vừa giao',
        createdAt: null,
        practiceHomework: false,
        teacherId: 't1',
        subjectId: 'toan',
        gradeLevelId: '12',
        durationMinutes: 15,
        autoSyncedPending: false,
      },
    ],
    examAttempts: [],
    taughtLessons: [],
  })

  assert.equal(items.length, 1)
  assert.equal(items[0].id, 'exam:ex-assigned')
})

test('taught lesson with auto-published review still asks teacher to review until teacherReviewed=true', () => {
  const pendingItems = buildTeacherClassTodoItems({
    classId: 'cls-1',
    teacherId: 't1',
    focusSubject: null,
    subjectLabelByKey: { 'toan:t1': 'Toán học' },
    examSessions: [],
    examAttempts: [],
    taughtLessons: [
      {
        subjectId: 'toan',
        teacherId: 't1',
        curriculumId: 'cur-1',
        lessonNo: 1,
        title: 'Khoảng biến thiên',
        topic: 'Toán 12',
        hasPublishedPath: true,
        hasDraftPersonalPath: false,
        teacherReviewed: false,
        stepCount: 10,
        studentCompleted: false,
        studentCurrentStep: 0,
        needsSupportCount: 0,
        completedCount: 0,
        totalStudents: 22,
      },
    ],
  })

  assert.equal(pendingItems.length, 1)
  assert.equal(pendingItems[0].kind, 'review_draft')
  assert.equal(pendingItems[0].ctaLabel, 'Duyệt bài ôn')
  assert.match(pendingItems[0].subtitle, /Cần giáo viên duyệt bài ôn/)

  const approvedItems = buildTeacherClassTodoItems({
    classId: 'cls-1',
    teacherId: 't1',
    focusSubject: null,
    subjectLabelByKey: { 'toan:t1': 'Toán học' },
    examSessions: [],
    examAttempts: [],
    taughtLessons: [
      {
        subjectId: 'toan',
        teacherId: 't1',
        curriculumId: 'cur-1',
        lessonNo: 1,
        title: 'Khoảng biến thiên',
        topic: 'Toán 12',
        hasPublishedPath: true,
        hasDraftPersonalPath: false,
        teacherReviewed: true,
        stepCount: 10,
        studentCompleted: false,
        studentCurrentStep: 0,
        needsSupportCount: 0,
        completedCount: 0,
        totalStudents: 22,
      },
    ],
  })

  assert.equal(approvedItems.length, 0)
})
