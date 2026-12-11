import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { listClassSubjectAvailableLessonsPg } from '@/lib/db/class-taught-lessons-pg'
import { listClassReviewPathStatusPg } from '@/lib/db/learning-path-pg'
import { buildMultiLessonPracticeDeckPg } from '@/lib/db/learning-review-tools-pg'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { PracticeDeckClient } from '@/components/learning/practice-deck-client'
import { classSubjectScopeFromSearch } from '../../lop-class-detail-view'
import { MultiLessonPickerClient } from './multi-lesson-picker-client'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return buildMetadata({
    title: 'Ôn tổng hợp nhiều tiết',
    description: 'Trộn câu hỏi từ nhiều tiết đã học để ôn nhanh trước kiểm tra.',
    path: `/lop/${id}/on-bai/on-tong-hop`,
    noIndex: true,
  })
}

export default async function ClassMultiLessonReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ subject?: string; teacher?: string; lessons?: string }>
}) {
  const { id: classId } = await params
  const user = await getLopViewer(classId)
  if (!user) redirectToLogin()
  const sp = await searchParams
  const focus = classSubjectScopeFromSearch(sp)
  if (!focus) redirect(`/lop/${classId}`)

  const access = await loadClassReviewAccess(classId, user.id, focus.subjectId, focus.teacherId)
  if (!access) notFound()

  const backHref = `/lop/${classId}/on-bai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const rawLessons = String(sp.lessons ?? '').trim()

  if (rawLessons) {
    const selectedLessons = rawLessons
      .split(',')
      .map((token) => {
        const idx = token.lastIndexOf(':')
        if (idx <= 0) return null
        const curriculumId = token.slice(0, idx).trim()
        const lessonNo = Math.floor(Number(token.slice(idx + 1)))
        if (!curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) return null
        return { curriculumId, lessonNo }
      })
      .filter((x): x is { curriculumId: string; lessonNo: number } => x != null)

    const deck = await buildMultiLessonPracticeDeckPg({
      classId,
      teacherId: focus.teacherId,
      subjectId: focus.subjectId,
      userId: user.id,
      selectedLessons,
    })

    if (deck) {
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
  }

  const taught = await listClassSubjectAvailableLessonsPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    gradeLevelId: access.payload.cls.grade_level_id,
  })
  const pathMap = await listClassReviewPathStatusPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    viewerUserId: user.id,
    lessons: taught.map((l) => ({ curriculumId: l.curriculumId, lessonNo: l.lessonNo })),
  })
  const { t } = getServerDictionary()
  const options = taught.map((l) => {
    const key = `${l.curriculumId}:${l.lessonNo}`
    const name = l.title || l.topic
    return {
      key,
      curriculumId: l.curriculumId,
      lessonNo: l.lessonNo,
      label: `${t.classes.classReviewLesson.replace('{n}', String(l.lessonNo))}${name ? ` · ${name}` : ''}`,
      hasPublishedPath: Boolean(pathMap[key]?.hasPublishedPath),
    }
  })

  return (
    <div className="app-shell min-h-screen bg-background">
      <MultiLessonPickerClient
        classId={classId}
        subjectId={focus.subjectId}
        teacherId={focus.teacherId}
        options={options}
        backHref={backHref}
      />
    </div>
  )
}
