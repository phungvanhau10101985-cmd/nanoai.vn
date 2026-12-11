import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { buildMistakesPracticeDeckPg } from '@/lib/db/learning-review-tools-pg'
import { PracticeDeckClient } from '@/components/learning/practice-deck-client'
import { classSubjectScopeFromSearch } from '../../lop-class-detail-view'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return buildMetadata({
    title: 'Sổ lỗi sai',
    description: 'Ôn lại các câu từng làm sai trong 14 ngày gần nhất cho tới khi nắm chắc.',
    path: `/lop/${id}/on-bai/so-loi-sai`,
    noIndex: true,
  })
}

export default async function ClassMistakesNotebookPage({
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
  const deck = await buildMistakesPracticeDeckPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    userId: user.id,
  })

  if (!deck) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md space-y-4 rounded-3xl border border-emerald-200 bg-card p-7 text-center shadow-sm dark:border-emerald-800/60">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-lg font-extrabold text-foreground">Sổ lỗi sai đang sạch bóng!</h1>
          <p className="text-sm text-muted-foreground">
            Em chưa có câu sai nào cần gỡ trong 14 ngày gần đây. Cứ tiếp tục giữ phong độ này nhé!
          </p>
          <Link
            href={backHref}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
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
