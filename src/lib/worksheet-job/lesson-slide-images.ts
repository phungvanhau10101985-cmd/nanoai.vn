import { parseStoredCurriculumSlidesJson } from '@/app/tao-giao-trinh/lib/curriculum-slides-json'
import { fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg } from '@/lib/db/tao-giao-trinh-curriculum-pg'
import { generateCurriculumSlideImage } from '@/lib/curriculum/generate-curriculum-slide-image'
import {
  slideNeedsServerImage,
  slidePlainTextForImage,
  type LessonSlideImageSource,
} from '@/lib/worksheet-job/lesson-slide-image-plan'

export type LessonSlideImagesResult = {
  lessonNo: number
  created: number
  skipped: number
  remaining: number
  retry: boolean
  error: string
}

function permanentImageError(status: number, error: string): boolean {
  if (status === 400 || status === 401 || status === 402) return true
  return /Thiếu GOOGLE_API_KEY|Thiếu cấu hình lưu ảnh|Bunny Storage/i.test(error)
}

/** Tạo lần lượt ảnh của các slide còn thiếu trong một tiết. */
export async function runLessonSlideImages(
  userId: string,
  curriculumId: string,
  lessonNo: number
): Promise<LessonSlideImagesResult> {
  const safeLessonNo = Math.max(1, Math.floor(Number(lessonNo) || 1))
  const row = await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
    curriculumId,
    safeLessonNo,
    'shared',
    userId
  )
  const slides = parseStoredCurriculumSlidesJson(row?.slides_json).slides as LessonSlideImageSource[]
  if (slides.length === 0) {
    return {
      lessonNo: safeLessonNo,
      created: 0,
      skipped: 0,
      remaining: 1,
      retry: true,
      error: 'Chưa có slide chữ của tiết.',
    }
  }

  let created = 0
  let skipped = 0
  let remaining = 0
  let blocked = false
  let error = ''
  for (let slideIndex = 0; slideIndex < slides.length; slideIndex += 1) {
    const slide = slides[slideIndex]
    if (!slide || !slideNeedsServerImage(slide)) {
      skipped += 1
      continue
    }
    const lessonText = slidePlainTextForImage(slide)
    let done = false
    for (let attempt = 0; attempt < 2 && !done && !blocked; attempt += 1) {
      const result = await generateCurriculumSlideImage({
        userId,
        curriculumId,
        topic: String(slide.title ?? `Slide ${slideIndex + 1}`),
        lessonText,
        outputLocale: 'vi',
        scope: 'slide',
        lessonNo: safeLessonNo,
        slideIndex,
        regenerate: false,
        imageEngine: 'gpt',
        gptQuality: 'medium',
      })
      if (result.ok) {
        done = true
        if (result.alreadyStored) skipped += 1
        else created += 1
        console.log('[lesson-slide-images] slide', { curriculumId, lessonNo: safeLessonNo, slideIndex, stored: result.alreadyStored === true })
        continue
      }
      error = result.error
      if (permanentImageError(result.status, result.error)) {
        blocked = true
        console.warn('[lesson-slide-images] stop', { curriculumId, lessonNo: safeLessonNo, slideIndex, error: result.error })
        break
      }
      console.warn('[lesson-slide-images] retry', { curriculumId, lessonNo: safeLessonNo, slideIndex, attempt, error: result.error })
    }
    if (!done) remaining += 1
    if (blocked) {
      remaining += Math.max(0, slides.slice(slideIndex + 1).filter((item) => item && slideNeedsServerImage(item)).length)
      break
    }
  }

  return {
    lessonNo: safeLessonNo,
    created,
    skipped,
    remaining,
    retry: remaining > 0 && !blocked,
    error,
  }
}
