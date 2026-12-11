import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { GAN_PHIEU_RELATED } from '@/lib/creation-tool-sidebar-config'
import { SUBJECTS } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import {
  listClassSubjectAvailableLessonsPg,
  listTeachClassesForSubjectPg,
} from '@/lib/db/class-taught-lessons-pg'
import { fetchPublishedLearningPathPg } from '@/lib/db/learning-path-pg'
import { listRecentLiveGamesForClassPg } from '@/lib/db/live-game-pg'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { classSubjectScopeFromSearch } from '../lop-class-detail-view'
import { LiveGameLauncherClient, type LaunchableLessonOption } from './live-game-launcher-client'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return buildMetadata({
    title: 'Trò chơi trực tiếp trên lớp',
    description: 'Mở Đua nhanh, Rung chuông vàng hoặc Đấu đội ngay trên màn hình lớp học.',
    path: `/lop/${id}/tro-choi`,
    noIndex: true,
  })
}

function safeReturnSlideUrl(raw: string | undefined): string | null {
  const v = String(raw ?? '').trim()
  if (!v.startsWith('/') || v.startsWith('//')) return null
  return v
}

export default async function ClassLiveGameHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{
    subject?: string
    teacher?: string
    curriculum?: string
    lesson?: string
    returnSlide?: string
  }>
}) {
  const { id: classId } = await params
  const user = await getLopViewer(classId)
  if (!user) redirectToLogin()
  const sp = await searchParams
  const focus = classSubjectScopeFromSearch(sp)
  if (!focus) redirect(`/lop/${classId}`)
  const requestedCurriculumId = String(sp.curriculum ?? '').trim()
  const requestedLessonNo = Number(sp.lesson ?? 0)
  const returnSlide = safeReturnSlideUrl(sp.returnSlide)

  const access = await loadClassReviewAccess(classId, user.id, focus.subjectId, focus.teacherId)
  if (!access || !access.payload.isTeacher) notFound()

  const { t, locale } = getServerDictionary()
  const matchedSubj = access.payload.classSubjects.find(
    (s) => s.subjectId === focus.subjectId && s.teacherId === focus.teacherId
  )
  const subjMeta = SUBJECTS.find((s) => s.id === focus.subjectId)
  const subjectLabel =
    matchedSubj?.subjectLabel?.trim() ||
    (subjMeta ? (locale === 'vi' ? subjMeta.labelVi : subjMeta.labelEn) : focus.subjectId)

  const [availableLessons, recentGames, sameGradeClasses] = await Promise.all([
    listClassSubjectAvailableLessonsPg({
      classId,
      teacherId: focus.teacherId,
      subjectId: focus.subjectId,
      gradeLevelId: access.payload.cls.grade_level_id,
    }),
    listRecentLiveGamesForClassPg(classId, user.id),
    access.payload.cls.grade_level_id
      ? listTeachClassesForSubjectPg(user.id, focus.subjectId, access.payload.cls.grade_level_id).catch(
          () => []
        )
      : Promise.resolve([]),
  ])

  const classOptionsMap = new Map<string, { classId: string; className: string; schoolName: string }>()
  classOptionsMap.set(classId, {
    classId,
    className: access.payload.cls.name,
    schoolName: access.payload.schoolName,
  })
  for (const c of sameGradeClasses) {
    if (!classOptionsMap.has(c.classId)) {
      classOptionsMap.set(c.classId, {
        classId: c.classId,
        className: c.className,
        schoolName: c.schoolName,
      })
    }
  }
  const classOptions = Array.from(classOptionsMap.values())

  const lessons: LaunchableLessonOption[] = []
  let initialLessonKey: string | undefined
  for (const l of availableLessons) {
    const pub = await fetchPublishedLearningPathPg(l.curriculumId, l.lessonNo, focus.teacherId)
    const qCount = pub
      ? pub.pathJson.steps.filter((s) => s.type === 'mcq' || s.type === 'true_false').length
      : 0
    const name = l.title || l.topic
    const key = `${l.curriculumId}:${l.lessonNo}`
    lessons.push({
      key,
      curriculumId: l.curriculumId,
      lessonNo: l.lessonNo,
      pathId: pub && qCount > 0 ? pub.id : null,
      label: `${t.classes.classReviewLesson.replace('{n}', String(l.lessonNo))}${name ? ` · ${name}` : ''}`,
      questionCount: qCount,
      isTaught: l.isTaught,
    })
    if (
      !initialLessonKey &&
      requestedCurriculumId &&
      l.curriculumId === requestedCurriculumId &&
      l.lessonNo === requestedLessonNo
    ) {
      initialLessonKey = key
    }
  }

  const scopeQuery = `subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const backHref = `/lop/${classId}?${scopeQuery}`
  const reviewHref = `/lop/${classId}/on-bai?${scopeQuery}`
  const curriculaHref = `/lop/${classId}/giao-trinh?${scopeQuery}`

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref={`/lop/${classId}/tro-choi`} relatedLinks={GAN_PHIEU_RELATED}>
        <LiveGameLauncherClient
          classId={classId}
          subjectId={focus.subjectId}
          className={access.payload.cls.name}
          subjectLabel={subjectLabel}
          classOptions={classOptions}
          lessons={lessons}
          initialLessonKey={initialLessonKey}
          recentGames={recentGames}
          backHref={backHref}
          reviewHref={reviewHref}
          curriculaHref={curriculaHref}
          returnSlide={returnSlide ?? undefined}
        />
      </CreationToolPageShell>
    </div>
  )
}
