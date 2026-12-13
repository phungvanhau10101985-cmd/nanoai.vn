import type { ExamAttemptPayload, ExamSessionPayload } from '@/lib/lop/load-class-detail-payload'

export type StudentTodoKind = 'exam' | 'homework' | 'review'
export type TeacherTodoKind = 'review_draft' | 'grade_essay' | 'support_weak'

export type ClassTodoItem = {
  id: string
  kind: StudentTodoKind | TeacherTodoKind
  subjectId: string
  subjectLabel: string
  title: string
  subtitle: string
  ctaLabel: string
  href: string
  priority: number
}

export type TaughtLessonTodoInput = {
  subjectId: string
  teacherId: string
  curriculumId: string
  lessonNo: number
  title: string
  topic: string
  hasPublishedPath: boolean
  hasDraftPersonalPath: boolean
  /** Đã được giáo viên bấm duyệt / xuất bản sau khi gắn tiết dạy cho lớp. */
  teacherReviewed?: boolean
  stepCount: number
  studentCompleted: boolean
  studentCurrentStep: number
  needsSupportCount: number
  completedCount: number
  totalStudents: number
  dueAt?: string | null
}

export function buildStudentClassTodoItems(input: {
  classId: string
  viewerUserId: string
  focusSubject: { subjectId: string; teacherId: string } | null
  examSessions: ExamSessionPayload[]
  examAttempts: ExamAttemptPayload[]
  taughtLessons: TaughtLessonTodoInput[]
  subjectLabelByKey: Record<string, string>
}): ClassTodoItem[] {
  const { classId, viewerUserId, focusSubject, examSessions, examAttempts, taughtLessons, subjectLabelByKey } = input
  const submittedSessionIds = new Set(
    examAttempts.filter((a) => a.userId === viewerUserId).map((a) => a.sessionId)
  )

  const items: ClassTodoItem[] = []

  // 1 & 2. Bài thi & Bài tập chưa nộp (bỏ qua bài thi/bài tập tự đồng bộ nền từ kho cache chưa được giao)
  for (const session of examSessions) {
    if (session.autoSyncedPending) continue
    if (
      focusSubject &&
      (session.subjectId !== focusSubject.subjectId || session.teacherId !== focusSubject.teacherId)
    ) {
      continue
    }
    if (submittedSessionIds.has(session.id)) continue
    const subjKey = `${session.subjectId}:${session.teacherId}`
    const subjectLabel = subjectLabelByKey[subjKey] || session.subjectId || 'Môn học'
    const scope = `subject=${encodeURIComponent(session.subjectId)}&teacher=${encodeURIComponent(session.teacherId)}`
    const directHref = session.code
      ? `/lam-bai/${encodeURIComponent(session.code)}`
      : session.practiceHomework
        ? `/lop/${classId}/phieu-bai-tap?${scope}`
        : `/lop/${classId}/bai-thi?${scope}`

    if (session.practiceHomework) {
      items.push({
        id: `hw:${session.id}`,
        kind: 'homework',
        subjectId: session.subjectId,
        subjectLabel,
        title: session.title,
        subtitle: 'Bài tập chưa làm',
        ctaLabel: 'Làm bài tập',
        href: directHref,
        priority: 2,
      })
    } else {
      items.push({
        id: `exam:${session.id}`,
        kind: 'exam',
        subjectId: session.subjectId,
        subjectLabel,
        title: session.title,
        subtitle:
          session.durationMinutes > 0
            ? `Bài thi chưa làm · ${session.durationMinutes} phút`
            : 'Bài thi chưa làm',
        ctaLabel: 'Làm bài thi',
        href: directHref,
        priority: 1,
      })
    }
  }

  // 3. Bài ôn tương tác chưa hoàn thành
  for (const lesson of taughtLessons) {
    if (
      focusSubject &&
      (lesson.subjectId !== focusSubject.subjectId || lesson.teacherId !== focusSubject.teacherId)
    ) {
      continue
    }
    if (lesson.studentCompleted) continue
    const subjKey = `${lesson.subjectId}:${lesson.teacherId}`
    const subjectLabel = subjectLabelByKey[subjKey] || lesson.subjectId || 'Môn học'
    const lessonName = lesson.title || lesson.topic
    const title = `Tiết ${lesson.lessonNo}${lessonName ? ` · ${lessonName}` : ''}`
    const inProgress = lesson.studentCurrentStep > 0 && lesson.stepCount > 0
    const href = `/lop/${classId}/on-bai/hoc?subject=${encodeURIComponent(lesson.subjectId)}&teacher=${encodeURIComponent(lesson.teacherId)}&curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}`
    let dueSuffix = ''
    if (lesson.dueAt) {
      const d = new Date(lesson.dueAt)
      if (!Number.isNaN(d.getTime())) {
        dueSuffix = ` · Hạn ${d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
      }
    }

    items.push({
      id: `rev:${lesson.curriculumId}:${lesson.lessonNo}`,
      kind: 'review',
      subjectId: lesson.subjectId,
      subjectLabel,
      title,
      subtitle: `${
        inProgress
          ? `Đang ôn dở ${Math.min(lesson.studentCurrentStep, lesson.stepCount)}/${lesson.stepCount} bước`
          : 'Bài ôn mới cần hoàn thành'
      }${dueSuffix}`,
      ctaLabel: inProgress ? 'Ôn tiếp' : 'Ôn ngay',
      href,
      priority: 3,
    })
  }

  items.sort((a, b) => a.priority - b.priority)
  return items
}

export function buildTeacherClassTodoItems(input: {
  classId: string
  teacherId: string
  focusSubject: { subjectId: string; teacherId: string } | null
  examSessions: ExamSessionPayload[]
  examAttempts: ExamAttemptPayload[]
  taughtLessons: TaughtLessonTodoInput[]
  subjectLabelByKey: Record<string, string>
}): ClassTodoItem[] {
  const { classId, teacherId, focusSubject, examSessions, examAttempts, taughtLessons, subjectLabelByKey } = input
  const items: ClassTodoItem[] = []

  // 1. Bài tự luận chờ chấm
  const pendingEssayCountBySession = new Map<string, number>()
  for (const att of examAttempts) {
    const meta = att.gradingMeta
    if (meta && meta.essayPointsMax > 0 && !meta.essayGradedAt) {
      pendingEssayCountBySession.set(
        att.sessionId,
        (pendingEssayCountBySession.get(att.sessionId) ?? 0) + 1
      )
    }
  }

  for (const session of examSessions) {
    if (session.teacherId !== teacherId) continue
    if (
      focusSubject &&
      (session.subjectId !== focusSubject.subjectId || session.teacherId !== focusSubject.teacherId)
    ) {
      continue
    }
    const pendingCount = pendingEssayCountBySession.get(session.id) ?? 0
    if (pendingCount <= 0) continue
    const subjKey = `${session.subjectId}:${session.teacherId}`
    const subjectLabel = subjectLabelByKey[subjKey] || session.subjectId || 'Môn học'
    const scope = `subject=${encodeURIComponent(session.subjectId)}&teacher=${encodeURIComponent(session.teacherId)}`
    items.push({
      id: `essay:${session.id}`,
      kind: 'grade_essay',
      subjectId: session.subjectId,
      subjectLabel,
      title: session.title,
      subtitle: `Còn ${pendingCount} bài tự luận chờ chấm`,
      ctaLabel: 'Chấm bài',
      href: `/lop/${classId}/bai-thi/${session.id}?${scope}`,
      priority: 1,
    })
  }

  // 2. Bài ôn chưa duyệt / còn bản nháp & 3. Tiết có học sinh chưa vững
  for (const lesson of taughtLessons) {
    if (lesson.teacherId !== teacherId) continue
    if (
      focusSubject &&
      (lesson.subjectId !== focusSubject.subjectId || lesson.teacherId !== focusSubject.teacherId)
    ) {
      continue
    }
    const subjKey = `${lesson.subjectId}:${lesson.teacherId}`
    const subjectLabel = subjectLabelByKey[subjKey] || lesson.subjectId || 'Môn học'
    const lessonName = lesson.title || lesson.topic
    const title = `Tiết ${lesson.lessonNo}${lessonName ? ` · ${lessonName}` : ''}`

    if (!lesson.hasPublishedPath || lesson.hasDraftPersonalPath || lesson.teacherReviewed === false) {
      items.push({
        id: `draft:${lesson.curriculumId}:${lesson.lessonNo}`,
        kind: 'review_draft',
        subjectId: lesson.subjectId,
        subjectLabel,
        title,
        subtitle: lesson.hasDraftPersonalPath
          ? 'Có bản nháp bài ôn chưa xuất bản'
          : !lesson.hasPublishedPath
            ? 'Cần tạo / duyệt bài ôn tương tác cho lớp'
            : 'Tiết đã gắn lớp · Cần giáo viên duyệt bài ôn',
        ctaLabel: 'Duyệt bài ôn',
        href: `/giao-trinh/lo-trinh?curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}&classId=${encodeURIComponent(classId)}&subject=${encodeURIComponent(lesson.subjectId)}&teacher=${encodeURIComponent(lesson.teacherId)}`,
        priority: 2,
      })
    }

    if (lesson.hasPublishedPath && lesson.needsSupportCount > 0) {
      items.push({
        id: `weak:${lesson.curriculumId}:${lesson.lessonNo}`,
        kind: 'support_weak',
        subjectId: lesson.subjectId,
        subjectLabel,
        title,
        subtitle: `${lesson.needsSupportCount} HS chưa vững (đã ôn ${lesson.completedCount}/${lesson.totalStudents} HS)`,
        ctaLabel: 'Xem báo cáo',
        href: `/lop/${classId}/on-bai/bao-cao?subject=${encodeURIComponent(lesson.subjectId)}&teacher=${encodeURIComponent(lesson.teacherId)}&curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}`,
        priority: 3,
      })
    }
  }

  items.sort((a, b) => a.priority - b.priority)
  return items
}
