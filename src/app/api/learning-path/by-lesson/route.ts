import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchReviewSlidesJsonPg } from '@/lib/db/class-taught-lessons-pg'
import { fetchLearningPathForTeacherPg } from '@/lib/db/learning-path-pg'
import { reviewSlidesFromStoredJson } from '@/lib/lop/review-lesson-slides'

export async function GET(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    const curriculumId = String(req.nextUrl.searchParams.get('curriculumId') ?? '').trim()
    const lessonNo = Math.floor(Number(req.nextUrl.searchParams.get('lessonNo')))
    if (!curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) {
      return NextResponse.json({ error: 'Thiếu curriculumId hoặc lessonNo.' }, { status: 400 })
    }

    const [storedSlides, found] = await Promise.all([
      fetchReviewSlidesJsonPg(curriculumId, lessonNo),
      fetchLearningPathForTeacherPg(curriculumId, lessonNo, auth.user.id),
    ])
    const slides = reviewSlidesFromStoredJson(storedSlides.slidesJson)

    return NextResponse.json({
      curriculumId,
      lessonNo,
      topic: storedSlides.topic,
      lessonTitle: storedSlides.lessonTitle,
      slideCount: slides.length,
      active: found.active,
      hasShared: Boolean(found.shared),
      hasPersonal: Boolean(found.personal),
    })
  } catch (e) {
    console.error('[learning-path/by-lesson] GET', e)
    return NextResponse.json({ error: 'Không tải được lộ trình ôn tập.' }, { status: 500 })
  }
}
