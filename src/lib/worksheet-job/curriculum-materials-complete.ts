import { slideNeedsServerImage, type LessonSlideImageSource } from '@/lib/worksheet-job/lesson-slide-image-plan'

const PENDING_LESSON_SLIDES = 'pending-lesson-slides'

/** Một tiết đã có slide chữ và không còn slide nào đang chờ ảnh. */
export function curriculumLessonMaterialsComplete(slides: LessonSlideImageSource[] | null | undefined): boolean {
  if (!slides || slides.length === 0) return false
  if (slides.some((slide) => String(slide.teacherNotes ?? '') === PENDING_LESSON_SLIDES)) return false
  if (slides.some((slide) => slideNeedsServerImage(slide))) return false
  return true
}

/**
 * Giáo trình hoàn thiện hết tài liệu khi mọi tiết đã lưu đều có slide chữ và ảnh,
 * số tiết đã lưu không ít hơn số tiết đã chốt, và không còn job tài liệu đang chờ.
 */
export function curriculumMaterialsPackageComplete(input: {
  lessonNos: number[]
  slidesByLesson: ReadonlyMap<number, LessonSlideImageSource[] | null | undefined>
  plannedLessonCount: number | null
  pendingMaterialJobs: number
}): boolean {
  if (input.pendingMaterialJobs > 0) return false
  const lessonNos = [...new Set(input.lessonNos.map((n) => Math.floor(Number(n) || 0)).filter((n) => n >= 1))]
  if (lessonNos.length === 0) return false
  const planned = input.plannedLessonCount
  if (planned != null && planned > lessonNos.length) return false
  return lessonNos.every((lessonNo) => curriculumLessonMaterialsComplete(input.slidesByLesson.get(lessonNo)))
}
