import { randomUUID } from 'crypto'
import { getPgPool, isPgConfigured } from '@/lib/db/pool'
import { isMassTextbookCurriculum } from '@/app/tao-giao-trinh/lib/official-question-bank'

export type OfficialQuestionBankCurriculum = {
  userId: string | null
  topic: string
  subjectId: string
  gradeLevelId: string
  textbookSetId: string
  lessonNumber: string | null
  contentMarkdown: string
  lessonTopics: string[]
  seedStatus: string | null
}

type CurriculumSeedRow = {
  user_id: string | null
  topic: string | null
  subject_id: string | null
  grade_level_id: string | null
  textbook_set_id: string | null
  lesson_number: string | null
  content_markdown: string | null
  lesson_topics: string[] | null
  question_bank_seed_status: string | null
}

function mapCurriculum(row: CurriculumSeedRow): OfficialQuestionBankCurriculum {
  return {
    userId: row.user_id,
    topic: String(row.topic ?? '').trim() || 'Bài học',
    subjectId: String(row.subject_id ?? 'toan'),
    gradeLevelId: String(row.grade_level_id ?? 'lop-6'),
    textbookSetId: String(row.textbook_set_id ?? ''),
    lessonNumber: row.lesson_number,
    contentMarkdown: String(row.content_markdown ?? ''),
    lessonTopics: Array.isArray(row.lesson_topics) ? row.lesson_topics.filter((item) => typeof item === 'string' && item.trim()) : [],
    seedStatus: row.question_bank_seed_status,
  }
}

const CURRICULUM_SEED_SQL = `select user_id::text as user_id,
        topic,
        subject_id,
        grade_level_id,
        textbook_set_id,
        lesson_number::text as lesson_number,
        content_markdown,
        lesson_topics,
        question_bank_seed_status
 from public.worksheet_curricula
 where id = $1::uuid
 limit 1`

export async function fetchOfficialQuestionBankCurriculumPg(
  curriculumId: string
): Promise<OfficialQuestionBankCurriculum | null> {
  if (!isPgConfigured()) return null
  const res = await getPgPool().query<CurriculumSeedRow>(CURRICULUM_SEED_SQL, [curriculumId])
  const row = res.rows[0]
  return row ? mapCurriculum(row) : null
}

export async function fetchQuestionDifficultyRowsPg(
  curriculumId: string
): Promise<Array<{ type: string; difficulty: string | null; content_json: unknown }>> {
  if (!isPgConfigured()) return []
  const res = await getPgPool().query<{ type: string; difficulty: string | null; content_json: unknown }>(
    `select type::text as type, difficulty::text as difficulty, content_json
     from public.worksheet_questions
     where curriculum_id = $1::uuid and type in ('quiz', 'essay')
     order by "order" asc, created_at asc`,
    [curriculumId]
  )
  return res.rows
}

/**
 * Xếp job tạo bộ câu đúng một lần. Giáo trình không thuộc SGK đại trà, hoặc đã queued/done/failed, thì bỏ qua.
 */
export async function enqueueOfficialQuestionBankSeed(input: {
  curriculumId: string
  userId: string
  attempt?: number
}): Promise<{ queued: boolean }> {
  if (!isPgConfigured()) return { queued: false }
  const curriculumId = input.curriculumId.trim()
  const userId = input.userId.trim()
  if (!curriculumId || !userId) return { queued: false }

  const client = await getPgPool().connect()
  try {
    await client.query('begin')
    const locked = await client.query<CurriculumSeedRow>(
      `${CURRICULUM_SEED_SQL} for update`,
      [curriculumId]
    )
    const row = locked.rows[0]
    if (!row) {
      await client.query('rollback')
      return { queued: false }
    }
    const curriculum = mapCurriculum(row)
    if (
      !isMassTextbookCurriculum({
        textbookSetId: curriculum.textbookSetId,
        lessonNumber: curriculum.lessonNumber,
      }) ||
      curriculum.seedStatus != null
    ) {
      await client.query('rollback')
      return { queued: false }
    }
    const jobId = randomUUID()
    const attempt = Math.max(1, Math.floor(Number(input.attempt) || 1))
    await client.query(
      `update public.worksheet_curricula
       set question_bank_seed_status = 'queued',
           question_bank_seed_job_id = $2::uuid
       where id = $1::uuid`,
      [curriculumId, jobId]
    )
    await client.query(
      `insert into public.worksheet_jobs (id, user_id, type, status, params)
       values ($1::uuid, $2::uuid, 'seed_question_bank', 'pending', $3::jsonb)`,
      [jobId, userId, JSON.stringify({ curriculumId, attempt })]
    )
    await client.query('commit')
    return { queued: true }
  } catch (error) {
    try {
      await client.query('rollback')
    } catch {
      /* ignore */
    }
    console.error('[official-question-bank] enqueue', error)
    return { queued: false }
  } finally {
    client.release()
  }
}

export async function requeueOfficialQuestionBankSeed(input: {
  curriculumId: string
  userId: string
  attempt: number
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const client = await getPgPool().connect()
  try {
    await client.query('begin')
    const jobId = randomUUID()
    const updated = await client.query(
      `update public.worksheet_curricula
       set question_bank_seed_job_id = $2::uuid
       where id = $1::uuid and question_bank_seed_status = 'queued'`,
      [input.curriculumId, jobId]
    )
    if ((updated.rowCount ?? 0) < 1) {
      await client.query('rollback')
      return false
    }
    await client.query(
      `insert into public.worksheet_jobs (id, user_id, type, status, params)
       values ($1::uuid, $2::uuid, 'seed_question_bank', 'pending', $3::jsonb)`,
      [jobId, input.userId, JSON.stringify({ curriculumId: input.curriculumId, attempt: input.attempt })]
    )
    await client.query('commit')
    return true
  } catch (error) {
    try {
      await client.query('rollback')
    } catch {
      /* ignore */
    }
    console.error('[official-question-bank] requeue', error)
    return false
  } finally {
    client.release()
  }
}

export async function markOfficialQuestionBankSeedDone(curriculumId: string): Promise<void> {
  if (!isPgConfigured()) return
  await getPgPool().query(
    `update public.worksheet_curricula
     set question_bank_seed_status = 'done',
         question_bank_seeded_at = coalesce(question_bank_seeded_at, now())
     where id = $1::uuid and question_bank_seed_status = 'queued'`,
    [curriculumId]
  )
}

export async function markOfficialQuestionBankSeedFailed(curriculumId: string): Promise<void> {
  if (!isPgConfigured()) return
  await getPgPool().query(
    `update public.worksheet_curricula
     set question_bank_seed_status = 'failed'
     where id = $1::uuid and question_bank_seed_status = 'queued'`,
    [curriculumId]
  )
}

/** Job seed đã xong hoặc đã fail mà giáo trình vẫn queued thì chốt trạng thái, không tạo vòng lặp. */
export async function failStuckOfficialQuestionBankSeedsPg(): Promise<void> {
  if (!isPgConfigured()) return
  const pool = getPgPool()
  await pool.query(
    `update public.worksheet_curricula c
     set question_bank_seed_status = 'done',
         question_bank_seeded_at = coalesce(c.question_bank_seeded_at, now())
     where c.question_bank_seed_status = 'queued'
       and exists (
         select 1 from public.worksheet_jobs j
         where j.id = c.question_bank_seed_job_id
           and j.status = 'completed'
       )`
  )
  await pool.query(
    `update public.worksheet_curricula c
     set question_bank_seed_status = 'failed'
     where c.question_bank_seed_status = 'queued'
       and (
         c.question_bank_seed_job_id is null
         or exists (
           select 1 from public.worksheet_jobs j
           where j.id = c.question_bank_seed_job_id
             and j.status = 'failed'
         )
         or not exists (
           select 1 from public.worksheet_jobs j
           where j.id = c.question_bank_seed_job_id
         )
       )`
  )
}
