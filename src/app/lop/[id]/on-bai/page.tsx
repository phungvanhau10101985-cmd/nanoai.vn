import Link from 'next/link'
import { BrowserBackTextButton } from '@/components/navigation/browser-back-control'
import { BookMarked, BookOpen, CalendarClock, ChevronRight, Flame, Gamepad2, Layers, Sparkles, Star } from 'lucide-react'
import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { GAN_PHIEU_RELATED } from '@/lib/creation-tool-sidebar-config'
import { ReviewLessonRow } from '@/components/lop/review-lesson-open-link'
import { listClassSubjectAvailableLessonsPg } from '@/lib/db/class-taught-lessons-pg'
import { listClassReviewPathStatusPg } from '@/lib/db/learning-path-pg'
import { listClassLessonReportSummaryMapPg, type ClassLessonTeacherSummary } from '@/lib/db/learning-report-pg'
import { fetchStudentSubjectReviewToolsSummaryPg } from '@/lib/db/learning-review-tools-pg'
import { listSubjectItemOpenedAt } from '@/lib/lop/class-subject-item-opens'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { isSubjectItemUnopened, reviewLessonItemId, subjectItemKey } from '@/lib/lop/subject-item-open'
import { ClassNameTag } from '../class-name-tag'
import { subjectThemeForId } from '@/components/lop/class-scope-banner'
import { SUBJECTS } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { classSubjectScopeFromSearch } from '../lop-class-detail-view'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<ReturnType<typeof buildMetadata>> {
  const { id } = await params
  const { t } = getServerDictionary()
  return buildMetadata({
    title: t.classes.classReviewTitle,
    description: t.classes.classReviewLead,
    path: `/lop/${id}/on-bai`,
    keywords: [t.classes.title, t.classes.classReviewTitle],
  })
}

export default async function ClassReviewLessonsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ subject?: string; teacher?: string }>
}) {
  const { id: classId } = await params
  const user = await getLopViewer(classId)
  if (!user) redirectToLogin()
  const focus = classSubjectScopeFromSearch(await searchParams)
  if (!focus) redirect(`/lop/${classId}`)
  const access = await loadClassReviewAccess(classId, user.id, focus.subjectId, focus.teacherId)
  if (!access) notFound()

  const lessons = await listClassSubjectAvailableLessonsPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    gradeLevelId: access.payload.cls.grade_level_id,
  })
  const teacherIds = new Set<string>([
    focus.teacherId,
    ...access.payload.classSubjects.map((s) => s.teacherId),
  ])
  const classStudents = access.payload.members.filter(
    (m) => m.kind === 'student' && !teacherIds.has(m.userId)
  )
  const lessonKeys = lessons.map((l) => ({ curriculumId: l.curriculumId, lessonNo: l.lessonNo }))
  const [openedAtByKey, pathStatusByLesson, teacherSummaryByLesson, studentTools] = await Promise.all([
    access.payload.isTeacher ? Promise.resolve({} as Record<string, string>) : listSubjectItemOpenedAt(user.id, classId),
    listClassReviewPathStatusPg({
      classId,
      teacherId: focus.teacherId,
      subjectId: focus.subjectId,
      viewerUserId: user.id,
      lessons: lessonKeys,
    }),
    access.payload.isTeacher
      ? listClassLessonReportSummaryMapPg({
          classId,
          teacherId: focus.teacherId,
          subjectId: focus.subjectId,
          studentUserIds: classStudents.map((s) => s.userId),
          totalStudents: classStudents.length,
          lessons: lessonKeys,
        })
      : Promise.resolve({} as Record<string, ClassLessonTeacherSummary>),
    !access.payload.isTeacher
      ? fetchStudentSubjectReviewToolsSummaryPg({
          classId,
          teacherId: focus.teacherId,
          subjectId: focus.subjectId,
          userId: user.id,
        })
      : Promise.resolve(null),
  ])
  const { t, locale } = getServerDictionary()
  const matchedSubj = access.payload.classSubjects.find(
    (s) => s.subjectId === focus.subjectId && s.teacherId === focus.teacherId
  )
  const subjectMeta = SUBJECTS.find((s) => s.id === focus.subjectId)
  const subjectDisplay =
    matchedSubj?.subjectLabel?.trim() ||
    (subjectMeta ? (locale === 'vi' ? subjectMeta.labelVi : subjectMeta.labelEn) : focus.subjectId)
  const subjectTheme = subjectThemeForId(focus.subjectId)
  const backHref = `/lop/${classId}?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`

  const studentCompletedCount = !access.payload.isTeacher
    ? lessons.filter((l) => pathStatusByLesson[`${l.curriculumId}:${l.lessonNo}`]?.studentCompleted).length
    : 0
  const studentTotalStars = !access.payload.isTeacher
    ? lessons.reduce(
        (sum, l) => sum + (pathStatusByLesson[`${l.curriculumId}:${l.lessonNo}`]?.studentBestStars ?? 0),
        0
      )
    : 0
  const teacherPublishedCount = access.payload.isTeacher
    ? lessons.filter((l) => pathStatusByLesson[`${l.curriculumId}:${l.lessonNo}`]?.hasPublishedPath).length
    : 0
  const studentPct = lessons.length > 0 ? Math.round((studentCompletedCount / lessons.length) * 100) : 0

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref={`/lop/${classId}/on-bai`} relatedLinks={GAN_PHIEU_RELATED}>
        <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <BrowserBackTextButton
              fallbackHref={backHref}
              className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4 shrink-0 rotate-180" aria-hidden />
              {t.classes.classSubjectBack}
            </BrowserBackTextButton>
            <ClassNameTag name={access.payload.cls.name} school={access.payload.schoolName} />
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            <span className={`rounded-lg px-2.5 py-0.5 text-xs font-bold ${subjectTheme.badge}`}>
              Môn {subjectDisplay}
            </span>
          </div>

          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-foreground">{t.classes.classReviewTitle}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{t.classes.classReviewLead}</p>
            </div>
            {access.payload.isTeacher ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Link
                  href={`/lop/${classId}/giao-trinh?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-950 shadow-2xs transition hover:bg-violet-100 dark:border-violet-700/70 dark:bg-violet-950/50 dark:text-violet-100"
                >
                  <BookOpen className="h-4 w-4" aria-hidden />
                  Giáo trình
                </Link>
                {lessons.length > 0 ? (
                  <Link
                    href={`/lop/${classId}/tro-choi?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600"
                  >
                    <Gamepad2 className="h-4 w-4" aria-hidden />
                    Chơi trên lớp
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Thanh tóm tắt nhanh tiến độ của môn */}
          {lessons.length > 0 ? (
            access.payload.isTeacher ? (
              <div className="mb-5 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Tiết đã dạy</p>
                  <p className="mt-0.5 text-lg font-extrabold text-foreground">{lessons.length}</p>
                </div>
                <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Có bài ôn tương tác</p>
                  <p className="mt-0.5 text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    {teacherPublishedCount}/{lessons.length}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Sĩ số lớp</p>
                  <p className="mt-0.5 text-lg font-extrabold text-foreground">{classStudents.length}</p>
                </div>
              </div>
            ) : (
              <div className="mb-5 space-y-3">
                <div className="rounded-2xl border border-emerald-200/80 bg-card p-3.5 dark:border-emerald-800/60">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-foreground">
                      Tiến độ ôn bài: {studentCompletedCount}/{lessons.length} tiết ({studentPct}%)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {studentTools && studentTools.streak.currentStreak > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 font-bold text-orange-900 dark:bg-orange-950/60 dark:text-orange-200">
                          <Flame className="h-3 w-3 fill-orange-500 text-orange-500" />
                          {studentTools.streak.currentStreak} ngày liên tiếp
                        </span>
                      ) : null}
                      {studentTotalStars > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {studentTotalStars} sao
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all"
                      style={{ width: `${studentPct}%` }}
                    />
                  </div>
                </div>

                {/* Bộ công cụ ôn thông minh cho học sinh: Sổ lỗi sai, Ôn nhanh đến hạn, Ôn tổng hợp */}
                <div className="grid gap-2 sm:grid-cols-3">
                  <Link
                    href={`/lop/${classId}/on-bai/so-loi-sai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 transition hover:bg-rose-100/70 dark:border-rose-800/60 dark:bg-rose-950/30"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-rose-950 dark:text-rose-100">
                        <BookMarked className="h-3.5 w-3.5 text-rose-600" />
                        Sổ lỗi sai
                      </p>
                      <p className="mt-0.5 text-[11px] text-rose-800/80 dark:text-rose-200/80">
                        {studentTools && studentTools.mistakesCount > 0
                          ? `${studentTools.mistakesCount} câu cần gỡ`
                          : 'Chưa có câu sai'}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-rose-600/70" />
                  </Link>

                  <Link
                    href={`/lop/${classId}/on-bai/on-nhanh?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 transition hover:bg-sky-100/70 dark:border-sky-800/60 dark:bg-sky-950/30"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-sky-950 dark:text-sky-100">
                        <CalendarClock className="h-3.5 w-3.5 text-sky-600" />
                        Ôn nhanh 5 phút
                      </p>
                      <p className="mt-0.5 text-[11px] text-sky-800/80 dark:text-sky-200/80">
                        {studentTools && studentTools.dueConceptsCount > 0
                          ? `${studentTools.dueConceptsCount} khái niệm đến hạn`
                          : 'Theo lịch nhắc nhớ'}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-sky-600/70" />
                  </Link>

                  <Link
                    href={`/lop/${classId}/on-bai/on-tong-hop?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 transition hover:bg-indigo-100/70 dark:border-indigo-800/60 dark:bg-indigo-950/30"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-indigo-950 dark:text-indigo-100">
                        <Layers className="h-3.5 w-3.5 text-indigo-600" />
                        Ôn tổng hợp
                      </p>
                      <p className="mt-0.5 text-[11px] text-indigo-800/80 dark:text-indigo-200/80">
                        Trộn nhiều tiết trước thi
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-indigo-600/70" />
                  </Link>
                </div>

                {/* Bài luyện bổ trợ riêng (nếu giáo viên giao cho nhóm chưa vững) */}
                {studentTools && studentTools.remedialItems.length > 0 ? (
                  <div className="space-y-1.5 rounded-2xl border border-amber-300/80 bg-amber-50/80 p-3 dark:border-amber-700/70 dark:bg-amber-950/30">
                    <p className="text-xs font-bold text-amber-950 dark:text-amber-100">
                      Bài luyện bổ trợ thầy cô giao riêng ({studentTools.remedialItems.length})
                    </p>
                    {studentTools.remedialItems.map((rem) => (
                      <Link
                        key={rem.id}
                        href={`/lop/${classId}/on-bai/luyen-them/${rem.id}?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted/40 dark:border-amber-800/60"
                      >
                        <span className="truncate">
                          {rem.title} ({rem.stepCount} câu)
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-amber-700 dark:text-amber-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          Luyện ngay
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          ) : null}

          {lessons.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              {t.classes.classReviewEmpty}
            </p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
              {lessons.map((lesson) => {
                const href = `/lop/${classId}/on-bai/xem?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}&curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}`
                const interactiveHref = `/lop/${classId}/on-bai/hoc?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}&curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}`
                const teacherReportHref = `/lop/${classId}/on-bai/bao-cao?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}&curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}`
                const teacherGameHref = `/lop/${classId}/tro-choi?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}&curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}`
                const teacherEditHref = `/giao-trinh/lo-trinh?curriculum=${encodeURIComponent(lesson.curriculumId)}&lesson=${lesson.lessonNo}&classId=${encodeURIComponent(classId)}&subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
                const name = lesson.title || lesson.topic
                const itemId = reviewLessonItemId(lesson.curriculumId, lesson.lessonNo)
                const lessonKey = `${lesson.curriculumId}:${lesson.lessonNo}`
                const pathInfo = pathStatusByLesson[lessonKey]
                const teacherSummary =
                  access.payload.isTeacher && pathInfo?.hasPublishedPath
                    ? teacherSummaryByLesson[lessonKey] ?? null
                    : null
                const unopened =
                  !access.payload.isTeacher &&
                  lesson.isTaught &&
                  isSubjectItemUnopened(openedAtByKey[subjectItemKey('review', itemId)], lesson.taughtAt)

                let stepProgressText: string | null = null
                if (!access.payload.isTeacher) {
                  if (pathInfo?.studentCompleted) {
                    stepProgressText = 'Đã hoàn thành — chạm để ôn nhanh lại'
                  } else if (pathInfo && pathInfo.studentCurrentStep > 0 && pathInfo.stepCount > 0) {
                    stepProgressText = `Đang ôn ${Math.min(pathInfo.studentCurrentStep, pathInfo.stepCount)}/${pathInfo.stepCount} bước`
                  } else if (pathInfo?.hasPublishedPath && pathInfo.stepCount > 0) {
                    stepProgressText = `${pathInfo.stepCount} bước vừa học vừa ôn`
                  } else {
                    stepProgressText = 'Sẵn sàng ôn tương tác'
                  }
                } else if (access.payload.isTeacher) {
                  if (pathInfo?.hasPublishedPath) {
                    stepProgressText = `Đã mở ôn tương tác (${pathInfo.stepCount} bước)`
                  } else if (pathInfo?.hasDraftPersonalPath) {
                    stepProgressText = 'Có bản nháp lộ trình (chưa xuất bản)'
                  } else {
                    stepProgressText = 'Đang chờ tạo tự động hoặc bấm để duyệt trước'
                  }
                }

                return (
                  <ReviewLessonRow
                    key={itemId}
                    href={href}
                    interactiveHref={!access.payload.isTeacher ? interactiveHref : null}
                    interactiveLabel={pathInfo?.studentCompleted ? 'Ôn lại' : 'Ôn tương tác'}
                    teacherEditHref={access.payload.isTeacher ? teacherEditHref : null}
                    teacherEditLabel={
                      pathInfo?.hasPublishedPath
                        ? 'Sửa'
                        : pathInfo?.hasDraftPersonalPath
                          ? 'Tiếp tục sửa'
                          : 'Duyệt bài ôn'
                    }
                    teacherReportHref={
                      access.payload.isTeacher && pathInfo?.hasPublishedPath ? teacherReportHref : null
                    }
                    teacherGameHref={access.payload.isTeacher ? teacherGameHref : null}
                    teacherSummary={teacherSummary}
                    statusBadge={
                      lesson.isTaught
                        ? { label: 'Đã lên lớp', tone: 'taught' }
                        : { label: 'Từ giáo trình lớp', tone: 'curriculum' }
                    }
                    stars={!access.payload.isTeacher ? pathInfo?.studentBestStars ?? 0 : 0}
                    stepProgressText={stepProgressText}
                    title={`${t.classes.classReviewLesson.replace('{n}', String(lesson.lessonNo))}${name ? ` · ${name}` : ''}`}
                    openLabel="Slide"
                    newLabel={t.classes.subjectItemNew}
                    unopened={unopened}
                    mark={
                      unopened
                        ? {
                            classId,
                            subjectId: focus.subjectId,
                            teacherId: focus.teacherId,
                            kind: 'review',
                            itemId,
                          }
                        : null
                    }
                  />
                )
              })}
            </ul>
          )}
        </div>
      </CreationToolPageShell>
    </div>
  )
}
