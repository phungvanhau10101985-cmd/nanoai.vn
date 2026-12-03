import { parseStoredCurriculumSlidesJson } from '@/app/tao-giao-trinh/lib/curriculum-slides-json'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { deliverUserNotificationPg } from '@/lib/notifications/deliver-user-notification-pg'
import type { LessonSlideImageSource } from '@/lib/worksheet-job/lesson-slide-image-plan'
import { curriculumMaterialsPackageComplete } from '@/lib/worksheet-job/curriculum-materials-complete'

function topicLabel(topic: string | null): string {
  const text = String(topic ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  return text.length > 120 ? `${text.slice(0, 117)}…` : text
}

/**
 * Khi giáo trình vừa đủ slide chữ và ảnh của mọi tiết, báo giáo viên một lần.
 * Lần soạn lại đổi mốc slide thì báo lại.
 */
export async function notifyTeacherCurriculumMaterialsComplete(curriculumId: string): Promise<boolean> {
  const id = curriculumId.trim()
  if (!id || !isPgConfigured()) return false

  try {
    const curriculum = await pgQueryOne<{ user_id: string | null; topic: string | null; num_lessons: number | null }>(
      `select user_id::text as user_id, topic, num_lessons
       from public.worksheet_curricula
       where id = $1::uuid
       limit 1`,
      [id]
    )
    const userId = String(curriculum?.user_id ?? '').trim()
    if (!userId) return false

    const lessonRows = await pgQuery<{ lesson_no: number }>(
      `select lesson_no
       from public.worksheet_curriculum_lessons
       where curriculum_id = $1::uuid
       order by lesson_no asc`,
      [id]
    )
    const slideRows = await pgQuery<{ lesson_no: number; slides_json: unknown }>(
      `select lesson_no, slides_json
       from public.worksheet_curriculum_lesson_slides
       where curriculum_id = $1::uuid
         and mode = 'shared'
         and user_id is null`,
      [id]
    )
    const pending = await pgQueryOne<{ n: number }>(
      `select count(*)::int as n
       from public.worksheet_jobs
       where status in ('pending', 'processing')
         and type in ('prepare_lesson_materials', 'lesson_slide_images')
         and params->>'curriculumId' = $1`,
      [id]
    )
    const stampRow = await pgQueryOne<{ stamp: string | null }>(
      `select floor(extract(epoch from max(updated_at)))::text as stamp
       from public.worksheet_curriculum_lesson_slides
       where curriculum_id = $1::uuid
         and mode = 'shared'
         and user_id is null`,
      [id]
    )

    const slidesByLesson = new Map<number, LessonSlideImageSource[]>()
    for (const row of slideRows) {
      const slides = parseStoredCurriculumSlidesJson(row.slides_json).slides as LessonSlideImageSource[]
      slidesByLesson.set(row.lesson_no, slides)
    }
    const plannedRaw = curriculum?.num_lessons
    const plannedLessonCount = plannedRaw == null ? null : Math.floor(Number(plannedRaw) || 0)
    const complete = curriculumMaterialsPackageComplete({
      lessonNos: lessonRows.map((row) => row.lesson_no),
      slidesByLesson,
      plannedLessonCount: plannedLessonCount != null && plannedLessonCount > 0 ? plannedLessonCount : null,
      pendingMaterialJobs: pending?.n ?? 0,
    })
    if (!complete) return false

    const stamp = String(stampRow?.stamp ?? '').trim()
    if (!stamp) return false

    const topic = topicLabel(curriculum?.topic ?? null)
    const title = 'Giáo trình đã hoàn thiện 100%'
    const body = topic
      ? `«${topic}» đã hoàn thiện hết tài liệu. Mời thầy cô quay lại xem giáo trình và đọc lại để chuẩn bị cho bài giảng tốt nhất.`
      : 'Giáo trình đã hoàn thiện hết tài liệu. Mời thầy cô quay lại xem giáo trình và đọc lại để chuẩn bị cho bài giảng tốt nhất.'

    return await deliverUserNotificationPg({
      user_id: userId,
      type: 'curriculum_materials_complete',
      title,
      body,
      meta: {
        idempotency_key: `curriculum-materials-100:${id}:${stamp}`,
        push_url: `/giao-trinh?openCurriculum=${encodeURIComponent(id)}`,
        curriculum_id: id,
      },
    })
  } catch (error) {
    console.error('[notifyTeacherCurriculumMaterialsComplete]', error)
    return false
  }
}
