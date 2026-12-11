import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { lessonIsAvailableInClassPg } from '@/lib/db/class-taught-lessons-pg'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { markSubjectItemOpenedForUser } from '@/lib/lop/class-subject-item-opens'
import { reviewLessonItemId } from '@/lib/lop/subject-item-open'
import {
  ensureReviewAssignmentForTaughtLessonPg,
  fetchPublishedLearningPathPg,
} from '@/lib/db/learning-path-pg'
import { getOrCreateLearningProgressPg } from '@/lib/db/learning-progress-pg'
import { buildStudentSession, type StudentSessionMode } from '@/lib/learning/build-session'
import { classSubjectScopeFromSearch } from '../../lop-class-detail-view'
import { AutoPrepareLessonClient } from './auto-prepare-client'
import { StudentLearningClient } from './student-learning-client'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<ReturnType<typeof buildMetadata>> {
  const { id } = await params
  const { t } = getServerDictionary()
  return buildMetadata({
    title: `${t.classes.classReviewTitle} tương tác`,
    description: t.classes.classReviewLead,
    path: `/lop/${id}/on-bai/hoc`,
    keywords: [t.classes.title, t.classes.classReviewTitle],
    noIndex: true,
  })
}

export default async function ClassInteractiveReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{
    subject?: string
    teacher?: string
    curriculum?: string
    lesson?: string
    mode?: string
  }>
}) {
  const { id: classId } = await params
  const user = await getLopViewer(classId)
  if (!user) redirectToLogin()

  const sp = await searchParams
  const focus = classSubjectScopeFromSearch(sp)
  const curriculumId = String(sp.curriculum ?? '').trim()
  const lessonNo = Math.floor(Number(sp.lesson))
  if (!focus || !curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) {
    redirect(`/lop/${classId}`)
  }

  const access = await loadClassReviewAccess(classId, user.id, focus.subjectId, focus.teacherId)
  if (!access) notFound()

  const available = await lessonIsAvailableInClassPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    curriculumId,
    lessonNo,
    gradeLevelId: access.payload.cls.grade_level_id,
  })
  if (!available) notFound()

  if (!access.payload.isTeacher) {
    await markSubjectItemOpenedForUser(user.id, {
      classId,
      subjectId: focus.subjectId,
      teacherId: focus.teacherId,
      kind: 'review',
      itemId: reviewLessonItemId(curriculumId, lessonNo),
    }).catch((error) => {
      console.error('[on-bai/hoc] mark opened', error)
    })
  }

  const backHref = `/lop/${classId}/on-bai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const slideHref = `/lop/${classId}/on-bai/xem?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}&curriculum=${encodeURIComponent(curriculumId)}&lesson=${lessonNo}`
  const teacherEditorHref = `/giao-trinh/lo-trinh?curriculum=${encodeURIComponent(curriculumId)}&lesson=${lessonNo}&classId=${encodeURIComponent(classId)}&subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`

  const published = await fetchPublishedLearningPathPg(curriculumId, lessonNo, focus.teacherId)
  if (!published) {
    return (
      <AutoPrepareLessonClient
        classId={classId}
        subjectId={focus.subjectId}
        teacherId={focus.teacherId}
        curriculumId={curriculumId}
        lessonNo={lessonNo}
        isTeacher={access.payload.isTeacher}
        slideHref={slideHref}
        backHref={backHref}
        teacherEditorHref={teacherEditorHref}
      />
    )
  }

  const assignment = await ensureReviewAssignmentForTaughtLessonPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    curriculumId,
    lessonNo,
    pathId: published.id,
  })
  if (!assignment) notFound()

  const progress = await getOrCreateLearningProgressPg(assignment.id, user.id)
  const mode: StudentSessionMode =
    sp.mode === 'spaced_review' || (sp.mode !== 'first_review' && (progress?.completedRuns ?? 0) >= 1)
      ? 'spaced_review'
      : 'first_review'

  const session = buildStudentSession(published.pathJson, mode, `${user.id}:${assignment.id}`)

  return (
    <div className="app-shell min-h-screen bg-background">
      <StudentLearningClient
        classId={classId}
        subjectId={focus.subjectId}
        teacherId={focus.teacherId}
        curriculumId={curriculumId}
        lessonNo={lessonNo}
        pathId={published.id}
        initialSession={session}
        initialProgress={progress}
        backHref={backHref}
        slideHref={slideHref}
      />
    </div>
  )
}
