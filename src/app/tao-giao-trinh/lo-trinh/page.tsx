import { redirect } from 'next/navigation'
import { getUserOrBypass } from '@/lib/auth'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { buildMetadata } from '@/lib/seo'
import { fetchReviewSlidesJsonPg } from '@/lib/db/class-taught-lessons-pg'
import { fetchLearningPathForTeacherPg, listOpenStepReportsForPathPg } from '@/lib/db/learning-path-pg'
import { reviewSlidesFromStoredJson } from '@/lib/lop/review-lesson-slides'
import { LearningPathEditorClient } from './learning-path-editor-client'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return buildMetadata({
    title: 'Lộ trình ôn tập tương tác',
    description: 'Tạo, duyệt và chỉnh sửa lộ trình vừa học vừa ôn cho từng tiết học.',
    path: '/giao-trinh/lo-trinh',
    noIndex: true,
  })
}

function safeReturnSlideUrl(raw: string | undefined): string | null {
  const v = String(raw ?? '').trim()
  if (!v.startsWith('/') || v.startsWith('//')) return null
  return v
}

export default async function TeacherLearningPathPage({
  searchParams,
}: {
  searchParams: Promise<{
    curriculum?: string
    lesson?: string
    classId?: string
    subject?: string
    teacher?: string
    returnSlide?: string
  }>
}) {
  const user = await getUserOrBypass()
  if (!user) redirectToLogin()

  const sp = await searchParams
  const curriculumId = String(sp.curriculum ?? '').trim()
  const lessonNo = Math.floor(Number(sp.lesson ?? '1'))
  if (!curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) {
    redirect('/giao-trinh')
  }

  const [storedSlides, found] = await Promise.all([
    fetchReviewSlidesJsonPg(curriculumId, lessonNo),
    fetchLearningPathForTeacherPg(curriculumId, lessonNo, user.id),
  ])
  const slides = reviewSlidesFromStoredJson(storedSlides.slidesJson)
  const openReports = found.active ? await listOpenStepReportsForPathPg(found.active.id) : []

  const classId = String(sp.classId ?? '').trim()
  const subject = String(sp.subject ?? '').trim()
  const teacher = String(sp.teacher ?? '').trim() || user.id
  const returnSlide = safeReturnSlideUrl(sp.returnSlide)

  const curriculumHref =
    returnSlide ?? `/giao-trinh?openCurriculum=${encodeURIComponent(curriculumId)}`
  const gameQuery = new URLSearchParams()
  gameQuery.set('curriculum', curriculumId)
  gameQuery.set('lesson', String(lessonNo))
  if (returnSlide) gameQuery.set('returnSlide', returnSlide)
  const gameHref =
    classId && subject
      ? `/lop/${encodeURIComponent(classId)}/tro-choi?subject=${encodeURIComponent(subject)}&teacher=${encodeURIComponent(teacher)}&${gameQuery.toString()}`
      : `/tro-choi?${gameQuery.toString()}`

  const backHref =
    classId && subject
      ? `/lop/${encodeURIComponent(classId)}/on-bai?subject=${encodeURIComponent(subject)}&teacher=${encodeURIComponent(teacher)}`
      : curriculumHref
  const backLabel = classId && subject ? 'Quay lại danh sách ôn bài của lớp' : 'Quay về giáo trình'

  return (
    <div className="app-shell min-h-screen bg-background">
      <LearningPathEditorClient
        curriculumId={curriculumId}
        lessonNo={lessonNo}
        topic={storedSlides.topic}
        lessonTitle={storedSlides.lessonTitle}
        slideCount={slides.length}
        initialPath={found.active}
        openReports={openReports}
        backHref={backHref}
        backLabel={backLabel}
        curriculumHref={curriculumHref}
        gameHref={gameHref}
      />
    </div>
  )
}
