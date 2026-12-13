import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/login-redirect'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import { fetchReviewSlidesJsonPg, lessonIsAvailableInClassPg } from '@/lib/db/class-taught-lessons-pg'
import { fetchTeacherIdentity } from '@/lib/db/teacher-identity-pg'
import {
  computeSlidesTextSourceHash,
  fetchCurriculumSlideVariantPg,
} from '@/lib/db/curriculum-slide-variants-pg'
import {
  BILINGUAL_VARIANT_CODE,
  mergeBilingualTextIntoSlides,
  normalizeStoredVariantSlides,
} from '@/app/tao-giao-trinh/lib/slide-bilingual-variant'
import { isEnglishCurriculumSubject } from '@/lib/english-coach/standard-english-voices'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { reviewMarkdownFromSlides, reviewSlidesFromStoredJson } from '@/lib/lop/review-lesson-slides'
import { markSubjectItemOpenedForUser } from '@/lib/lop/class-subject-item-opens'
import { reviewLessonItemId } from '@/lib/lop/subject-item-open'
import { classSubjectScopeFromSearch } from '../../lop-class-detail-view'
import { ReviewSlideClient } from '../review-slide-client'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<ReturnType<typeof buildMetadata>> {
  const { id } = await params
  const { t } = getServerDictionary()
  return buildMetadata({
    title: t.classes.classReviewTitle,
    description: t.classes.classReviewLead,
    path: `/lop/${id}/on-bai/xem`,
    keywords: [t.classes.title, t.classes.classReviewTitle],
  })
}

export default async function ClassReviewSlidePage({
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
  const curriculumId = String(sp.curriculum ?? '').trim()
  const lessonNo = Math.floor(Number(sp.lesson))
  if (!focus || !curriculumId || lessonNo < 1) redirect(`/lop/${classId}`)
  const access = await loadClassReviewAccess(classId, user.id, focus.subjectId, focus.teacherId)
  if (!access) notFound()
  const available = await lessonIsAvailableInClassPg({
    classId,
    teacherId: focus.teacherId,
    subjectId: focus.subjectId,
    curriculumId,
    lessonNo,
    gradeLevelId: access.payload.cls.grade_level_id,
  })
  if (!available) notFound()
  if (!access.payload.isTeacher) {
    await markSubjectItemOpenedForUser(user.id, {
      classId,
      subjectId: focus.subjectId,
      teacherId: focus.teacherId,
      kind: 'review',
      itemId: reviewLessonItemId(curriculumId, lessonNo),
    }).catch((error) => {
      console.error('[on-bai/xem] mark opened', error)
    })
  }

  const [stored, teacherIdentity] = await Promise.all([
    fetchReviewSlidesJsonPg(curriculumId, lessonNo),
    fetchTeacherIdentity(focus.teacherId),
  ])
  const slides = reviewSlidesFromStoredJson(stored.slidesJson)
  let initialBilingualSlides = null as typeof slides | null
  if (slides.length > 0 && !isEnglishCurriculumSubject(focus.subjectId)) {
    const sourceHash = computeSlidesTextSourceHash(slides)
    const cachedVariant = await fetchCurriculumSlideVariantPg({
      curriculumId,
      lessonNo,
      variantCode: BILINGUAL_VARIANT_CODE,
      sourceHash,
    })
    if (cachedVariant) {
      const storedTextSlides = normalizeStoredVariantSlides(cachedVariant.slides_json)
      if (storedTextSlides.length === slides.length) {
        initialBilingualSlides = mergeBilingualTextIntoSlides(slides, storedTextSlides)
      }
    }
  }
  const { t, locale } = getServerDictionary()
  const listHref = `/lop/${classId}/on-bai?subject=${encodeURIComponent(focus.subjectId)}&teacher=${encodeURIComponent(focus.teacherId)}`
  const topic = stored.lessonTitle || stored.topic || t.classes.classReviewLesson.replace('{n}', String(lessonNo))

  if (slides.length === 0) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md space-y-3 text-center">
          <p className="text-sm text-muted-foreground">{t.classes.classReviewNoSlides}</p>
          <Link href={listHref} className="inline-flex text-sm font-medium text-foreground underline">
            {t.classes.classReviewTitle}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <ReviewSlideClient
      slides={slides}
      initialBilingualSlides={initialBilingualSlides}
      markdown={reviewMarkdownFromSlides(slides)}
      topic={topic}
      backHref={listHref}
      locale={locale}
      subjectId={focus.subjectId}
      gradeLevelId={access.payload.cls.grade_level_id ?? undefined}
      curriculumId={curriculumId}
      lessonNo={lessonNo}
      teacherGender={teacherIdentity.gender}
    />
  )
}
