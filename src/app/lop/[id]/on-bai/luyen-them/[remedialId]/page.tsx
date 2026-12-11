import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { buildRemedialPracticeDeckPg } from '@/lib/db/learning-review-tools-pg'
import { PracticeDeckClient } from '@/components/learning/practice-deck-client'
import { classSubjectScopeFromSearch } from '../../../lop-class-detail-view'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string; remedialId: string }> }) {
  const { id, remedialId } = await params
  return buildMetadata({
    title: 'Bài luyện bổ trợ',
    description: 'Luyện tập các phần cần củng cố theo giao bài của giáo viên.',
    path: `/lop/${id}/on-bai/luyen-them/${remedialId}`,
    noIndex: true,
  })
}

export default async function ClassRemedialPracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; remedialId: string }>
  searchParams: Promise<{ subject?: string; teacher?: string }>
}) {
  const { id: classId, remedialId } = await params
  const user = await getLopViewer(classId)
  if (!user) redirectToLogin()
  const focus = classSubjectScopeFromSearch(await searchParams)
  if (!focus) redirect(`/lop/${classId}`)

  const access = await loadClassReviewAccess(classId, user.id, focus.subjectId, focus.teacherId)
  if (!access) notFound()

  const backHref = `/lop/${classId}/on-bai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const deck = await buildRemedialPracticeDeckPg({
    remedialId,
    classId,
    userId: user.id,
    isTeacher: access.payload.isTeacher,
  })
  if (!deck) notFound()

  return (
    <div className="app-shell min-h-screen bg-background">
      <PracticeDeckClient
        classId={classId}
        subjectId={focus.subjectId}
        teacherId={focus.teacherId}
        deck={deck}
        backHref={backHref}
      />
    </div>
  )
}
