import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Sparkles, ArrowLeft } from 'lucide-react'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { GAN_PHIEU_RELATED } from '@/lib/creation-tool-sidebar-config'
import { fetchReviewSlidesJsonPg, lessonIsAvailableInClassPg } from '@/lib/db/class-taught-lessons-pg'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import {
  ensureReviewAssignmentForTaughtLessonPg,
  fetchPublishedLearningPathPg,
} from '@/lib/db/learning-path-pg'
import { fetchClassLessonReportInputsPg } from '@/lib/db/learning-report-pg'
import { buildLessonTeacherReport } from '@/lib/learning/report-metrics'
import { SUBJECTS } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { subjectThemeForId } from '@/components/lop/class-scope-banner'
import { classSubjectScopeFromSearch } from '../../lop-class-detail-view'
import { LessonReportClient } from './lesson-report-client'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<ReturnType<typeof buildMetadata>> {
  const { id } = await params
  const { t } = getServerDictionary()
  return buildMetadata({
    title: `Báo cáo ${t.classes.classReviewTitle}`,
    description: 'Xem thống kê học sinh đã ôn bài, mức nắm vững và hành trình từng câu.',
    path: `/lop/${id}/on-bai/bao-cao`,
    noIndex: true,
  })
}

export default async function ClassLessonReviewReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{
    subject?: string
    teacher?: string
    curriculum?: string
    lesson?: string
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
  if (!access.payload.isTeacher) {
    redirect(`/lop/${classId}/on-bai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`)
  }

  const available = await lessonIsAvailableInClassPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    curriculumId,
    lessonNo,
    gradeLevelId: access.payload.cls.grade_level_id,
  })
  if (!available) notFound()

  const backHref = `/lop/${classId}/on-bai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const editHref = `/giao-trinh/lo-trinh?curriculum=${encodeURIComponent(curriculumId)}&lesson=${lessonNo}&classId=${encodeURIComponent(classId)}&subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const previewHref = `/lop/${classId}/on-bai/hoc?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}&curriculum=${encodeURIComponent(curriculumId)}&lesson=${lessonNo}`

  const [published, meta] = await Promise.all([
    fetchPublishedLearningPathPg(curriculumId, lessonNo, focus.teacherId),
    fetchReviewSlidesJsonPg(curriculumId, lessonNo),
  ])

  const { t, locale } = getServerDictionary()
  const matchedSubj = access.payload.classSubjects.find(
    (s) => s.subjectId === focus.subjectId && s.teacherId === focus.teacherId
  )
  const subjMeta = SUBJECTS.find((s) => s.id === focus.subjectId)
  const subjectLabel =
    matchedSubj?.subjectLabel?.trim() ||
    (subjMeta ? (locale === 'vi' ? subjMeta.labelVi : subjMeta.labelEn) : focus.subjectId)
  const subjectBadgeClass = subjectThemeForId(focus.subjectId).badge
  const lessonName = meta.lessonTitle || meta.topic
  const lessonLabel = `${t.classes.classReviewLesson.replace('{n}', String(lessonNo))}${lessonName ? ` · ${lessonName}` : ''}`

  if (!published) {
    return (
      <div className="app-shell min-h-screen">
        <CreationToolPageShell currentHref={`/lop/${classId}/on-bai`} relatedLinks={GAN_PHIEU_RELATED}>
          <div className="mx-auto max-w-md px-4 py-12 text-center">
            <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                <Sparkles className="h-6 w-6" />
              </div>
              <h1 className="text-lg font-bold text-foreground">Tiết này chưa có lộ trình ôn tương tác</h1>
              <p className="text-sm text-muted-foreground">
                Hãy tạo và xuất bản lộ trình ôn tập cho {lessonLabel} trước để theo dõi hành trình ôn bài của học sinh.
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <Link
                  href={editHref}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-700"
                >
                  <Sparkles className="h-4 w-4" />
                  Tạo lộ trình ôn tập bằng AI
                </Link>
                <Link
                  href={backHref}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Quay lại danh sách ôn bài
                </Link>
              </div>
            </div>
          </div>
        </CreationToolPageShell>
      </div>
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

  const teacherIds = new Set<string>([
    focus.teacherId,
    ...access.payload.classSubjects.map((s) => s.teacherId),
  ])
  const studentRoster = access.payload.members
    .filter((m) => m.kind === 'student' && !teacherIds.has(m.userId))
    .map((m) => ({
      userId: m.userId,
      name: m.name,
      studentCode: m.studentCode ?? null,
      sortNo: m.sortNo ?? null,
    }))

  const inputs = await fetchClassLessonReportInputsPg({
    classId,
    assignmentId: assignment.id,
    curriculumId,
    lessonNo,
    studentUserIds: studentRoster.map((s) => s.userId),
  })

  const report = buildLessonTeacherReport({
    path: published.pathJson,
    roster: studentRoster,
    progressRows: inputs.progressRows,
    attempts: inputs.attempts,
    masteryRows: inputs.masteryRows,
  })

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref={`/lop/${classId}/on-bai`} relatedLinks={GAN_PHIEU_RELATED}>
        <LessonReportClient
          classId={classId}
          subjectId={focus.subjectId}
          curriculumId={curriculumId}
          lessonNo={lessonNo}
          pathId={published.id}
          assignmentId={assignment.id}
          initialDueAt={assignment.dueAt}
          className={access.payload.cls.name}
          subjectLabel={subjectLabel}
          subjectBadgeClass={subjectBadgeClass}
          lessonLabel={lessonLabel}
          pathTitle={published.pathJson.title}
          report={report}
          backHref={backHref}
          editHref={editHref}
          previewHref={previewHref}
        />
      </CreationToolPageShell>
    </div>
  )
}
