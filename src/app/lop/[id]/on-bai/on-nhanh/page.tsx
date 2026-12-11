import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, CalendarCheck2 } from 'lucide-react'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { buildDueLeitnerPracticeDeckPg } from '@/lib/db/learning-review-tools-pg'
import { PracticeDeckClient } from '@/components/learning/practice-deck-client'
import { classSubjectScopeFromSearch } from '../../lop-class-detail-view'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return buildMetadata({
    title: 'Ôn nhanh đến hạn hôm nay',
    description: 'Ôn lặp lại ngắt quãng 5 phút các kiến thức đến hạn hôm nay.',
    path: `/lop/${id}/on-bai/on-nhanh`,
    noIndex: true,
  })
}

export default async function ClassDueReviewPage({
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

  const backHref = `/lop/${classId}/on-bai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const deck = await buildDueLeitnerPracticeDeckPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    userId: user.id,
  })

  if (!deck) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md space-y-4 rounded-3xl border border-sky-200 bg-card p-7 text-center shadow-sm dark:border-sky-800/60">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
            <CalendarCheck2 className="h-8 w-8" />
          </div>
          <h1 className="text-lg font-extrabold text-foreground">Hôm nay chưa có kiến thức đến hạn ôn!</h1>
          <p className="text-sm text-muted-foreground">
            Hệ thống sẽ tự nhắc lại đúng thời điểm (sau 1, 2, 4, 7 và 14 ngày) để em nhớ lâu nhất.
          </p>
          <Link
            href={backHref}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại danh sách ôn bài
          </Link>
        </div>
      </div>
    )
  }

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
