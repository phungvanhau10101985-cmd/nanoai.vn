import { randomUUID } from 'crypto'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'

/**
 * Xếp soạn slide chữ từng tiết ngay sau khi giáo trình được lưu.
 * Tiết 1 vào hàng trước. Job đã pending hoặc đang chạy thì không xếp lại.
 */
export async function enqueueLessonMaterialJobs(input: {
  curriculumId: string
  userId: string
  lessonNos: number[]
}): Promise<number> {
  if (!isPgConfigured()) return 0
  const curriculumId = input.curriculumId.trim()
  const userId = input.userId.trim()
  if (!curriculumId || !userId) return 0
  const lessonNos = [...new Set(input.lessonNos.map((n) => Math.floor(Number(n) || 0)).filter((n) => n >= 1))]
    .sort((a, b) => a - b)
  let queued = 0
  for (const lessonNo of lessonNos) {
    const existing = await pgQueryOne<{ id: string }>(
      `select id::text as id
       from public.worksheet_jobs
       where type = 'prepare_lesson_materials'
         and status in ('pending', 'processing')
         and params->>'curriculumId' = $1
         and (params->>'lessonNo')::int = $2
       limit 1`,
      [curriculumId, lessonNo]
    )
    if (existing?.id) continue
    const row = await pgQuery<{ id: string }>(
      `insert into public.worksheet_jobs (id, user_id, type, status, params)
       values ($1::uuid, $2::uuid, 'prepare_lesson_materials', 'pending', $3::jsonb)
       returning id::text as id`,
      [randomUUID(), userId, JSON.stringify({ curriculumId, lessonNo })]
    )
    if (row[0]?.id) queued += 1
  }
  return queued
}
