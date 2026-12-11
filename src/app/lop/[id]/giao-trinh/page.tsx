import Link from 'next/link'
import { BrowserBackTextButton } from '@/components/navigation/browser-back-control'
import { BookOpen, ChevronRight, Plus } from 'lucide-react'
import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { GAN_PHIEU_RELATED } from '@/lib/creation-tool-sidebar-config'
import {
  listClassTeacherCurricula,
  listTeacherCurriculaNotInClass,
  syncTeacherSubjectCurriculaIntoClass,
  type ClassSavedCurriculumRow,
} from '@/lib/db/class-teacher-curricula-pg'
import {
  listCurriculumTaughtProgressForClassPg,
  type CurriculumTaughtProgress,
} from '@/lib/db/learning-review-tools-pg'
import { loadClassDetailPayload } from '@/lib/lop/load-class-detail-payload'
import { SUBJECTS, gradeLevelLabel } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { createFromClassHref } from '@/lib/lop/create-from-class-href'
import { subjectThemeForId } from '@/components/lop/class-scope-banner'
import { ClassNameTag } from '../class-name-tag'
import { classSubjectScopeFromSearch } from '../lop-class-detail-view'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<ReturnType<typeof buildMetadata>> {
  const { id } = await params
  const { t } = getServerDictionary()
  return buildMetadata({
    title: t.classes.classHubCardCurriculaTitle,
    description: t.classes.classHubCardCurriculaDesc,
    path: `/lop/${id}/giao-trinh`,
    keywords: [t.classes.title, t.classes.classHubCardCurriculaTitle],
  })
}

function openHref(classId: string, subjectId: string, curriculumId: string) {
  const q = new URLSearchParams()
  q.set('openCurriculum', curriculumId)
  q.set('classId', classId)
  if (subjectId) q.set('subject', subjectId)
  return `/giao-trinh?${q.toString()}`
}

function curriculumMeta(row: ClassSavedCurriculumRow, locale: string, lessonLabel: string) {
  const vi = locale === 'vi'
  const subject = SUBJECTS.find((s) => s.id === row.subjectId)
  const grade = gradeLevelLabel(row.gradeLevelId, locale)
  const parts = [
    subject ? (vi ? subject.labelVi : subject.labelEn) : row.subjectId,
    grade || row.gradeLevelId,
  ].filter(Boolean)
  if (row.lessonNumber != null && row.lessonNumber > 0) {
    parts.push(lessonLabel.replace('{n}', String(row.lessonNumber)))
  }
  return parts.join(' · ')
}

function CurriculumList({
  rows,
  classId,
  subjectId,
  openLabel,
  locale,
  lessonLabel,
  progressByCurriculum,
}: {
  rows: ClassSavedCurriculumRow[]
  classId: string
  subjectId: string
  openLabel: string
  locale: string
  lessonLabel: string
  progressByCurriculum: Record<string, CurriculumTaughtProgress>
}) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
      {rows.map((row) => {
        const prog = progressByCurriculum[row.id]
        const taughtCount = prog?.taughtLessonNos.length ?? 0
        const totalLessons = prog?.totalLessons ?? 0
        const allTaught = totalLessons > 0 && taughtCount >= totalLessons

        return (
          <li
            key={row.id}
            className="flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
              <BookOpen className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-foreground">{row.topic}</p>
                {totalLessons > 0 ? (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      allTaught
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : taughtCount > 0
                          ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    Đã dạy {taughtCount}/{totalLessons} tiết
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {curriculumMeta(row, locale, lessonLabel)}
              </p>
              {totalLessons > 1 && totalLessons <= 8 ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {Array.from({ length: totalLessons }, (_, i) => i + 1).map((n) => {
                    const done = prog?.taughtLessonNos.includes(n) ?? false
                    return (
                      <span
                        key={n}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          done
                            ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border border-dashed border-border text-muted-foreground'
                        }`}
                      >
                        Tiết {n} {done ? '✓' : ''}
                      </span>
                    )
                  })}
                </div>
              ) : null}
            </div>
            <Link
              href={openHref(classId, subjectId, row.id)}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-950 transition hover:bg-violet-100 dark:border-violet-500/45 dark:bg-violet-950/50 dark:text-violet-100 dark:hover:bg-violet-950/80"
            >
              {openLabel}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default async function ClassCurriculaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ subject?: string; teacher?: string }>
}) {
  const { id: classId } = await params
  const user = await getLopViewer(classId)
  if (!user) redirectToLogin()

  const payload = await loadClassDetailPayload(classId, user.id)
  if (!payload?.isTeacher) notFound()

  const focusSubject = classSubjectScopeFromSearch(await searchParams)
  if (focusSubject && focusSubject.teacherId !== user.id) {
    redirect(`/lop/${classId}`)
  }
  const subjectId = focusSubject?.subjectId ?? ''
  const gradeLevelId = String(payload.cls.grade_level_id ?? '').trim()
  if (subjectId && gradeLevelId) {
    await syncTeacherSubjectCurriculaIntoClass({
      classId,
      teacherId: user.id,
      subjectId,
      gradeLevelId,
    })
  }
  const saved = await listClassTeacherCurricula({
    classId,
    teacherId: user.id,
    subjectId,
    gradeLevelId,
  })
  const others =
    saved.length === 0
      ? await listTeacherCurriculaNotInClass({
          classId,
          teacherId: user.id,
          subjectId,
          gradeLevelId,
        })
      : []

  const backHref = focusSubject
    ? `/lop/${classId}?subject=${encodeURIComponent(focusSubject.subjectId)}&teacher=${encodeURIComponent(focusSubject.teacherId)}`
    : `/lop/${classId}`
  const { locale, t } = getServerDictionary()

  const matchedSubj = focusSubject
    ? payload.classSubjects.find(
        (s) => s.subjectId === focusSubject.subjectId && s.teacherId === focusSubject.teacherId
      )
    : null
  const subjMeta = subjectId ? SUBJECTS.find((s) => s.id === subjectId) : null
  const subjectDisplay =
    matchedSubj?.subjectLabel?.trim() ||
    (subjMeta ? (locale === 'vi' ? subjMeta.labelVi : subjMeta.labelEn) : subjectId)
  const subjectTheme = subjectId ? subjectThemeForId(subjectId) : null
  const createHref = createFromClassHref('/giao-trinh', {
    classId,
    subjectId,
    gradeLevelId: payload.cls.grade_level_id,
  })
  const activeRows = saved.length > 0 ? saved : others
  const progressByCurriculum = await listCurriculumTaughtProgressForClassPg({
    classId,
    teacherId: user.id,
    subjectId,
    curriculumIds: activeRows.map((r) => r.id),
  })
  const activeCount = activeRows.length

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref={`/lop/${classId}/giao-trinh`} relatedLinks={GAN_PHIEU_RELATED}>
        <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <BrowserBackTextButton
              fallbackHref={backHref}
              className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4 shrink-0 rotate-180" aria-hidden />
              {focusSubject ? t.classes.classSubjectBack : t.classes.classPageBackToClass}
            </BrowserBackTextButton>
            <ClassNameTag name={payload.cls.name} school={payload.schoolName} />
            {subjectDisplay && subjectTheme ? (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                <span className={`rounded-lg px-2.5 py-0.5 text-xs font-bold ${subjectTheme.badge}`}>
                  Môn {subjectDisplay}
                </span>
              </>
            ) : null}
          </div>

          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-foreground">
                  {t.classes.classHubCardCurriculaTitle}
                </h1>
                {activeCount > 0 ? (
                  <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-900 dark:bg-violet-950/60 dark:text-violet-200">
                    {activeCount}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t.classes.classHubCardCurriculaDesc}</p>
            </div>
            <Link
              href={createHref}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-700"
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t.classes.classCurriculaCreate}
            </Link>
          </div>

          {saved.length > 0 ? (
            <CurriculumList
              rows={saved}
              classId={classId}
              subjectId={subjectId}
              openLabel={t.classes.classCurriculaOpen}
              locale={locale}
              lessonLabel={t.classes.classCurriculaLesson}
              progressByCurriculum={progressByCurriculum}
            />
          ) : others.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs font-medium text-muted-foreground">{t.classes.classCurriculaOther}</p>
              <CurriculumList
                rows={others}
                classId={classId}
                subjectId={subjectId}
                openLabel={t.classes.classCurriculaOpen}
                locale={locale}
                lessonLabel={t.classes.classCurriculaLesson}
                progressByCurriculum={progressByCurriculum}
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                <BookOpen className="h-5 w-5" aria-hidden />
              </div>
              <p className="text-sm font-medium text-muted-foreground">{t.classes.classCurriculaEmpty}</p>
              <Link
                href={createHref}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
              >
                <Plus className="h-4 w-4" aria-hidden />
                {t.classes.classCurriculaCreate}
              </Link>
            </div>
          )}
        </div>
      </CreationToolPageShell>
    </div>
  )
}
