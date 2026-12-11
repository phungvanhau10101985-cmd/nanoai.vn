import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { GAN_PHIEU_RELATED } from '@/lib/creation-tool-sidebar-config'
import { SUBJECTS } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { listTaughtLessonsPg } from '@/lib/db/class-taught-lessons-pg'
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

export default async function ClassLiveGameHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ subject?: string; teacher?: string; curriculum?: string; lesson?: string }>
}) {
  const { id: classId } = await params
  const user = await getLopViewer(classId)
  if (!user) redirectToLogin()
  const sp = await searchParams
  const focus = classSubjectScopeFromSearch(sp)
  if (!focus) redirect(`/lop/${classId}`)
  const requestedCurriculumId = String(sp.curriculum ?? '').trim()
  const requestedLessonNo = Number(sp.lesson ?? 0)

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

  const [taught, recentGames] = await Promise.all([
    listTaughtLessonsPg({
      classId,
      teacherId: focus.teacherId,
      subjectId: focus.subjectId,
    }),
    listRecentLiveGamesForClassPg(classId, user.id),
  ])

  const lessons: LaunchableLessonOption[] = []
  let initialPathId: string | undefined
  for (const l of taught) {
    const pub = await fetchPublishedLearningPathPg(l.curriculumId, l.lessonNo, focus.teacherId)
    if (!pub) continue
    const qCount = pub.pathJson.steps.filter(
      (s) => s.type === 'mcq' || s.type === 'true_false'
    ).length
    if (qCount === 0) continue
    const name = l.title || l.topic
    lessons.push({
      pathId: pub.id,
      lessonNo: l.lessonNo,
      label: `${t.classes.classReviewLesson.replace('{n}', String(l.lessonNo))}${name ? ` · ${name}` : ''}`,
      questionCount: qCount,
    })
    if (
      !initialPathId &&
      requestedCurriculumId &&
      l.curriculumId === requestedCurriculumId &&
      l.lessonNo === requestedLessonNo
    ) {
      initialPathId = pub.id
    }
  }

  const scopeQuery = `subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const backHref = `/lop/${classId}?${scopeQuery}`
  const reviewHref = `/lop/${classId}/on-bai?${scopeQuery}`

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref={`/lop/${classId}/tro-choi`} relatedLinks={GAN_PHIEU_RELATED}>
        <LiveGameLauncherClient
          classId={classId}
          className={access.payload.cls.name}
          subjectLabel={subjectLabel}
          lessons={lessons}
          initialPathId={initialPathId}
          recentGames={recentGames}
          backHref={backHref}
          reviewHref={reviewHref}
        />
      </CreationToolPageShell>
    </div>
  )
}
