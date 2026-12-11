import { notFound } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getUserOrBypass } from '@/lib/auth'
import { buildMetadata } from '@/lib/seo'
import { fetchClassNameByIdPg } from '@/lib/db/classes-pg'
import { fetchLiveGameStateForTeacherPg } from '@/lib/db/live-game-pg'
import { LiveGameProjectorClient } from './projector-client'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return buildMetadata({
    title: 'Màn hình chiếu trò chơi',
    description: 'Chiếu trò chơi trực tiếp trên lớp học.',
    path: '/lop/tro-choi',
    noIndex: true,
  })
}

function safeReturnSlideUrl(raw: string | undefined): string | null {
  const v = String(raw ?? '').trim()
  if (!v.startsWith('/') || v.startsWith('//')) return null
  return v
}

export default async function TeacherLiveGameProjectorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; gameId: string }>
  searchParams: Promise<{ returnSlide?: string }>
}) {
  const { id: classId, gameId } = await params
  const sp = await searchParams
  const user = await getUserOrBypass()
  if (!user) redirectToLogin()

  const [view, className] = await Promise.all([
    fetchLiveGameStateForTeacherPg(gameId, user.id),
    fetchClassNameByIdPg(classId),
  ])
  if (!view || view.classId !== classId) notFound()

  const returnSlide = safeReturnSlideUrl(sp?.returnSlide)

  return (
    <LiveGameProjectorClient
      initialView={view}
      className={className || 'Lớp học'}
      backHref={`/lop/${encodeURIComponent(classId)}`}
      curriculumHref={returnSlide ?? '/giao-trinh'}
    />
  )
}
