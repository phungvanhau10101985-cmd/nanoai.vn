import { randomUUID } from 'crypto'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { parseStoredCurriculumSlidesJson } from '@/app/tao-giao-trinh/lib/curriculum-slides-json'
import { enqueueOfficialQuestionBankSeed } from '@/lib/db/official-question-bank-pg'
import { MASS_TEXTBOOK_SET_IDS } from '@/app/tao-giao-trinh/lib/official-question-bank'
import {
  LESSON_SLIDE_IMAGE_MAX_ATTEMPTS,
  slideNeedsServerImage,
  type LessonSlideImageSource,
} from '@/lib/worksheet-job/lesson-slide-image-plan'

const CATCH_UP_DAYS = 45

export async function enqueueLessonSlideImages(input: {
  curriculumId: string
  userId: string
  lessonNo: number
  attempt?: number
  /** Ảnh của tiết vừa soạn xong được nhận trước tiết kế tiếp. */
  followSlides?: boolean
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const curriculumId = input.curriculumId.trim()
  const userId = input.userId.trim()
  const lessonNo = Math.floor(Number(input.lessonNo) || 0)
  if (!curriculumId || !userId || lessonNo < 1) return false
  const existing = await pgQueryOne<{ id: string }>(
    `select id::text as id
     from public.worksheet_jobs
     where type = 'lesson_slide_images'
       and status in ('pending', 'processing')
       and params->>'curriculumId' = $1
       and (params->>'lessonNo')::int = $2
     limit 1`,
    [curriculumId, lessonNo]
  )
  if (existing?.id) return false
  const attempt = Math.max(1, Math.floor(Number(input.attempt) || 1))
  if (attempt > LESSON_SLIDE_IMAGE_MAX_ATTEMPTS) return false
  const row = await pgQuery<{ id: string }>(
    `insert into public.worksheet_jobs (id, user_id, type, status, params)
     values ($1::uuid, $2::uuid, 'lesson_slide_images', 'pending', $3::jsonb)
     returning id::text as id`,
    [
      randomUUID(),
      userId,
      JSON.stringify({
        curriculumId,
        lessonNo,
        attempt,
        followSlides: input.followSlides === true,
      }),
    ]
  )
  return Boolean(row[0]?.id)
}

export async function requeueStaleLessonSlideImage(jobId: string, userId: string): Promise<boolean> {
  if (!isPgConfigured()) return false
  const row = await pgQueryOne<{ params: unknown }>(
    `select params
     from public.worksheet_jobs
     where id = $1::uuid
       and type = 'lesson_slide_images'
       and status = 'failed'
     limit 1`,
    [jobId]
  )
  const params = row?.params && typeof row.params === 'object' && !Array.isArray(row.params)
    ? (row.params as Record<string, unknown>)
    : null
  if (!params) return false
  const attempt = Math.max(1, Math.floor(Number(params.attempt) || 1))
  return enqueueLessonSlideImages({
    curriculumId: String(params.curriculumId ?? ''),
    userId,
    lessonNo: Math.floor(Number(params.lessonNo) || 0),
    attempt: attempt + 1,
    followSlides: true,
  })
}

/** Khi hàng trống phần soạn tiết, xếp một tiết gần đây còn thiếu slide chữ. */
export async function enqueueNextMissingLessonSlides(): Promise<boolean> {
  if (!isPgConfigured()) return false
  const busy = await pgQueryOne<{ n: number }>(
    `select count(*)::int as n
     from public.worksheet_jobs
     where type = 'prepare_lesson_materials'
       and status in ('pending', 'processing')`
  )
  if ((busy?.n ?? 0) > 0) return false
  const row = await pgQueryOne<{ curriculum_id: string; lesson_no: number; user_id: string }>(
    `select l.curriculum_id::text as curriculum_id,
            l.lesson_no,
            c.user_id::text as user_id
     from public.worksheet_curriculum_lessons l
     join public.worksheet_curricula c on c.id = l.curriculum_id
     where c.user_id is not null
       and l.updated_at > now() - ($1::int * interval '1 day')
       and not exists (
         select 1
         from public.worksheet_curriculum_lesson_slides s
         where s.curriculum_id = l.curriculum_id
           and s.lesson_no = l.lesson_no
           and s.mode = 'shared'
           and s.user_id is null
       )
       and (
         select count(*)
         from public.worksheet_jobs j
         where j.type = 'prepare_lesson_materials'
           and j.status = 'failed'
           and j.params->>'curriculumId' = l.curriculum_id::text
           and (j.params->>'lessonNo')::int = l.lesson_no
       ) < 3
     order by l.updated_at desc
     limit 1`,
    [CATCH_UP_DAYS]
  )
  if (!row?.curriculum_id || !row.user_id) return false
  const inserted = await pgQuery<{ id: string }>(
    `insert into public.worksheet_jobs (id, user_id, type, status, params)
     select $1::uuid, $2::uuid, 'prepare_lesson_materials', 'pending', $3::jsonb
     where not exists (
       select 1
       from public.worksheet_jobs j
       where j.type = 'prepare_lesson_materials'
         and j.status in ('pending', 'processing')
         and j.params->>'curriculumId' = $4
         and (j.params->>'lessonNo')::int = $5
     )
     returning id::text as id`,
    [
      randomUUID(),
      row.user_id,
      JSON.stringify({ curriculumId: row.curriculum_id, lessonNo: row.lesson_no }),
      row.curriculum_id,
      row.lesson_no,
    ]
  )
  return Boolean(inserted[0]?.id)
}

/** Xếp một tiết đã có slide chữ nhưng còn slide chưa có ảnh. Chạy sau job đang chờ. */
export async function enqueueNextMissingSlideImages(): Promise<boolean> {
  if (!isPgConfigured()) return false
  const busy = await pgQueryOne<{ n: number }>(
    `select count(*)::int as n
     from public.worksheet_jobs
     where type in ('lesson_slide_images', 'prepare_lesson_materials')
       and status in ('pending', 'processing')`
  )
  if ((busy?.n ?? 0) > 0) return false
  const rows = await pgQuery<{
    curriculum_id: string
    lesson_no: number
    user_id: string
    slides_json: unknown
  }>(
    `select s.curriculum_id::text as curriculum_id,
            s.lesson_no,
            c.user_id::text as user_id,
            s.slides_json
     from public.worksheet_curriculum_lesson_slides s
     join public.worksheet_curricula c on c.id = s.curriculum_id
     where s.mode = 'shared'
       and s.user_id is null
       and c.user_id is not null
       and s.updated_at > now() - ($2::int * interval '1 day')
       and exists (
         select 1
         from jsonb_array_elements(
           case
             when jsonb_typeof(s.slides_json) = 'array' then s.slides_json
             else coalesce(s.slides_json->'slides', '[]'::jsonb)
           end
         ) as slide(elem)
         where coalesce(slide.elem #>> '{assistantImage,imageUrl}', '') = ''
           and coalesce(slide.elem->>'teacherNotes', '') <> 'pending-lesson-slides'
           and length(
             coalesce(slide.elem->>'title', '')
             || coalesce(slide.elem->>'content', '')
             || coalesce((
               select string_agg(coalesce(item->>'header', '') || coalesce(item->>'content', ''), '')
               from jsonb_array_elements(
                 case
                   when jsonb_typeof(slide.elem->'blocks') = 'array' then slide.elem->'blocks'
                   else '[]'::jsonb
                 end
               ) as block(item)
             ), '')
           ) >= 40
       )
       and (
         select count(*)
         from public.worksheet_jobs j
         where j.type = 'lesson_slide_images'
           and j.status = 'failed'
           and j.params->>'curriculumId' = s.curriculum_id::text
           and (j.params->>'lessonNo')::int = s.lesson_no
       ) < $1
     order by s.updated_at desc
     limit 5`,
    [LESSON_SLIDE_IMAGE_MAX_ATTEMPTS, CATCH_UP_DAYS]
  )
  for (const row of rows) {
    const slides = parseStoredCurriculumSlidesJson(row.slides_json).slides as LessonSlideImageSource[]
    if (!slides.some((slide) => slideNeedsServerImage(slide))) continue
    return enqueueLessonSlideImages({
      curriculumId: row.curriculum_id,
      userId: row.user_id,
      lessonNo: row.lesson_no,
      attempt: 1,
      followSlides: false,
    })
  }
  return false
}

/** Giáo trình SGK đại trà gần đây chưa có bộ câu thì xếp một job. */
export async function enqueueNextMissingQuestionBank(): Promise<boolean> {
  if (!isPgConfigured()) return false
  const busy = await pgQueryOne<{ n: number }>(
    `select count(*)::int as n
     from public.worksheet_jobs
     where type = 'seed_question_bank'
       and status in ('pending', 'processing')`
  )
  if ((busy?.n ?? 0) > 0) return false
  const row = await pgQueryOne<{ id: string; user_id: string }>(
    `select c.id::text as id, c.user_id::text as user_id
     from public.worksheet_curricula c
     where c.user_id is not null
       and c.question_bank_seed_status is null
       and c.lesson_number is not null
       and c.textbook_set_id = any($1::text[])
       and c.created_at > now() - ($2::int * interval '1 day')
     order by c.created_at desc
     limit 1`,
    [MASS_TEXTBOOK_SET_IDS, CATCH_UP_DAYS]
  )
  if (!row?.id || !row.user_id) return false
  const queued = await enqueueOfficialQuestionBankSeed({ curriculumId: row.id, userId: row.user_id })
  return queued.queued
}
