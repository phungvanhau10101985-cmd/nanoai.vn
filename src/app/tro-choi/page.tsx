import { getUserOrBypass } from '@/lib/auth'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { SUBJECTS } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import {
  listStudentActiveLiveGamesPg,
  listTeacherGameHubSummaryPg,
} from '@/lib/db/live-game-pg'
import { TroChoiHubClient } from './tro-choi-hub-client'

export const dynamic = 'force-dynamic'

export const metadata = buildMetadata({
  title: 'Trò chơi trên lớp',
  description:
    'Tổ chức Đua nhanh, Rung chuông vàng và Đấu đội trực tiếp trên lớp từ giáo trình của bạn, hoặc nhập mã tham gia phòng chơi.',
  path: '/tro-choi',
  keywords: ['trò chơi trên lớp', 'đua nhanh', 'rung chuông vàng', 'đấu đội', 'ôn tập lớp học'],
})

function safeReturnSlideUrl(raw: string | undefined): string | null {
  const v = String(raw ?? '').trim()
  if (!v.startsWith('/') || v.startsWith('//')) return null
  return v
}

export default async function TroChoiHubPage({
  searchParams,
}: {
  searchParams: Promise<{ curriculum?: string; lesson?: string; returnSlide?: string }>
}) {
  const user = await getUserOrBypass()
  const { locale } = getServerDictionary()
  const sp = await searchParams
  const requestedCurriculumId = String(sp?.curriculum ?? '').trim()
  const requestedLessonNo = Math.floor(Number(sp?.lesson ?? 0))
  const requestedLessonKey =
    requestedCurriculumId && Number.isFinite(requestedLessonNo) && requestedLessonNo >= 1
      ? `${requestedCurriculumId}:${requestedLessonNo}`
      : undefined
  const returnSlide = safeReturnSlideUrl(sp?.returnSlide)
  const returnCurriculumHref =
    returnSlide ??
    (requestedCurriculumId
      ? `/giao-trinh?openCurriculum=${encodeURIComponent(requestedCurriculumId)}`
      : '/giao-trinh')
  const reviewSwitchHref =
    requestedCurriculumId && Number.isFinite(requestedLessonNo) && requestedLessonNo >= 1
      ? `/giao-trinh/lo-trinh?curriculum=${encodeURIComponent(requestedCurriculumId)}&lesson=${requestedLessonNo}${returnSlide ? `&returnSlide=${encodeURIComponent(returnSlide)}` : ''}`
      : undefined

  if (!user) {
    return (
      <div className="app-shell min-h-screen">
        <CreationToolPageShell currentHref="/tro-choi">
          <TroChoiHubClient
            isSignedIn={false}
            teacherId={null}
            targets={[]}
            returnCurriculumHref={returnCurriculumHref}
            recentGames={[]}
            studentActiveGames={[]}
          />
        </CreationToolPageShell>
      </div>
    )
  }

  const [teacherHub, studentActiveGames] = await Promise.all([
    listTeacherGameHubSummaryPg(user.id),
    listStudentActiveLiveGamesPg(user.id),
  ])

  const targets = teacherHub.targets.map((item) => {
    if (item.subjectLabel) return item
    const meta = SUBJECTS.find((s) => s.id === item.subjectId)
    const fallbackLabel = meta
      ? locale === 'vi'
        ? meta.labelVi
        : meta.labelEn
      : item.subjectId
    return { ...item, subjectLabel: fallbackLabel }
  })

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref="/tro-choi">
        <TroChoiHubClient
          isSignedIn={true}
          teacherId={user.id}
          targets={targets}
          initialLessonKey={requestedLessonKey}
          returnSlide={returnSlide ?? undefined}
          returnCurriculumHref={returnCurriculumHref}
          reviewSwitchHref={reviewSwitchHref}
          recentGames={teacherHub.recentGames}
          studentActiveGames={studentActiveGames}
        />
      </CreationToolPageShell>
    </div>
  )
}
