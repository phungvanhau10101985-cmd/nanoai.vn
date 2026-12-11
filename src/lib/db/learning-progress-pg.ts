import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import { computeNextLeitnerState, computeStars } from '@/lib/learning/leitner'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type LearningProgressRow = {
  assignmentId: string
  userId: string
  currentStep: number
  firstTryCorrect: number
  firstTryTotal: number
  answeredStepIds: string[]
  stars: number
  bestStars: number
  completedRuns: number
  startedAt: string
  completedAt: string | null
  updatedAt: string
}

type RawProgressRow = {
  assignment_id: string
  user_id: string
  current_step: number
  first_try_correct: number
  first_try_total: number
  answered_step_ids: unknown
  stars: number
  best_stars: number
  completed_runs: number
  started_at: string
  completed_at: string | null
  updated_at: string
}

function mapProgress(row: RawProgressRow | null): LearningProgressRow | null {
  if (!row) return null
  const answered = Array.isArray(row.answered_step_ids)
    ? row.answered_step_ids.map((x) => String(x)).filter(Boolean)
    : []
  return {
    assignmentId: row.assignment_id,
    userId: row.user_id,
    currentStep: Number(row.current_step ?? 0),
    firstTryCorrect: Number(row.first_try_correct ?? 0),
    firstTryTotal: Number(row.first_try_total ?? 0),
    answeredStepIds: answered,
    stars: Number(row.stars ?? 0),
    bestStars: Number(row.best_stars ?? 0),
    completedRuns: Number(row.completed_runs ?? 0),
    startedAt: String(row.started_at ?? ''),
    completedAt: row.completed_at ? String(row.completed_at) : null,
    updatedAt: String(row.updated_at ?? ''),
  }
}

export async function getOrCreateLearningProgressPg(
  assignmentId: string,
  userId: string
): Promise<LearningProgressRow | null> {
  if (!isPgConfigured() || !UUID_RE.test(assignmentId) || !UUID_RE.test(userId)) return null
  const row = await pgQueryOne<RawProgressRow>(
    `insert into public.learning_progress (assignment_id, user_id)
     values ($1::uuid, $2::uuid)
     on conflict (assignment_id, user_id)
     do update set updated_at = public.learning_progress.updated_at
     returning assignment_id::text, user_id::text, current_step, first_try_correct,
               first_try_total, answered_step_ids, stars, best_stars, completed_runs,
               started_at::text, completed_at::text, updated_at::text`,
    [assignmentId, userId]
  )
  return mapProgress(row)
}

export async function listConceptMasteryForLessonPg(
  userId: string,
  curriculumId: string,
  lessonNo: number
): Promise<Record<string, { box: number; mastery: number; nextReviewAt: string }>> {
  const out: Record<string, { box: number; mastery: number; nextReviewAt: string }> = {}
  if (!isPgConfigured() || !UUID_RE.test(userId) || !UUID_RE.test(curriculumId)) return out
  const rows = await pgQuery<{
    concept_key: string
    box: number
    mastery: number
    next_review_at: string
  }>(
    `select concept_key, box, mastery, next_review_at::text
     from public.learning_concept_mastery
     where user_id = $1::uuid and curriculum_id = $2::uuid and lesson_no = $3::int`,
    [userId, curriculumId, Math.floor(lessonNo)]
  )
  for (const r of rows) {
    out[r.concept_key] = {
      box: Number(r.box ?? 1),
      mastery: Number(r.mastery ?? 0),
      nextReviewAt: String(r.next_review_at ?? ''),
    }
  }
  return out
}

export async function recordStepAttemptAndProgressPg(input: {
  assignmentId: string
  userId: string
  classId: string
  curriculumId: string
  lessonNo: number
  pathId: string
  itemId: string
  conceptKey: string
  stepIndex: number
  totalSteps: number
  isGraded: boolean
  correct: boolean
  isSibling: boolean
  advanceStep: boolean
  answerJson: unknown
  ms?: number | null
}): Promise<{
  progress: LearningProgressRow | null
  conceptMastery?: { box: number; mastery: number; nextReviewAt: string }
}> {
  if (
    !isPgConfigured() ||
    !UUID_RE.test(input.assignmentId) ||
    !UUID_RE.test(input.userId) ||
    !UUID_RE.test(input.classId)
  ) {
    return { progress: null }
  }

  // 1. Ghi log learning_attempts cho các bước có chấm điểm
  if (input.isGraded) {
    await pgQuery(
      `insert into public.learning_attempts
         (user_id, class_id, assignment_id, path_id, item_id, concept_key, correct, is_sibling, answer_json, ms, source)
       values ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7, $8, $9::jsonb, $10, 'self')`,
      [
        input.userId,
        input.classId,
        input.assignmentId,
        UUID_RE.test(input.pathId) ? input.pathId : null,
        input.itemId,
        input.conceptKey,
        input.correct,
        input.isSibling,
        JSON.stringify(input.answerJson ?? null),
        typeof input.ms === 'number' && Number.isFinite(input.ms) ? Math.max(0, Math.round(input.ms)) : null,
      ]
    )
  }

  // 2. Cập nhật hộp Leitner + mức thành thạo cho khái niệm
  let updatedMastery: { box: number; mastery: number; nextReviewAt: string } | undefined
  if (input.isGraded && UUID_RE.test(input.curriculumId)) {
    const existingM = await pgQueryOne<{ box: number; mastery: number }>(
      `select box, mastery
       from public.learning_concept_mastery
       where user_id = $1::uuid and curriculum_id = $2::uuid and lesson_no = $3::int and concept_key = $4
       limit 1`,
      [input.userId, input.curriculumId, Math.floor(input.lessonNo), input.conceptKey]
    )
    const nextState = computeNextLeitnerState({
      currentBox: existingM?.box ?? 1,
      currentMastery: existingM?.mastery ?? 0,
      correct: input.correct,
      isSibling: input.isSibling,
    })
    await pgQuery(
      `insert into public.learning_concept_mastery
         (user_id, curriculum_id, lesson_no, concept_key, box, mastery, next_review_at, last_seen_at)
       values ($1::uuid, $2::uuid, $3::int, $4, $5, $6, $7::timestamptz, timezone('utc'::text, now()))
       on conflict (user_id, curriculum_id, lesson_no, concept_key)
       do update set
         box = excluded.box,
         mastery = excluded.mastery,
         next_review_at = excluded.next_review_at,
         last_seen_at = timezone('utc'::text, now())`,
      [
        input.userId,
        input.curriculumId,
        Math.floor(input.lessonNo),
        input.conceptKey,
        nextState.box,
        nextState.mastery,
        nextState.nextReviewAt.toISOString(),
      ]
    )
    updatedMastery = {
      box: nextState.box,
      mastery: nextState.mastery,
      nextReviewAt: nextState.nextReviewAt.toISOString(),
    }
  }

  // 3. Cập nhật tiến độ learning_progress (không cộng đúp nếu đã thử bước này trong lượt)
  const prev = await getOrCreateLearningProgressPg(input.assignmentId, input.userId)
  if (!prev) return { progress: null, conceptMastery: updatedMastery }

  const answeredSet = new Set(prev.answeredStepIds)
  let firstTryCorrect = prev.firstTryCorrect
  let firstTryTotal = prev.firstTryTotal

  if (input.isGraded && !input.isSibling && !answeredSet.has(input.itemId)) {
    answeredSet.add(input.itemId)
    firstTryTotal += 1
    if (input.correct) firstTryCorrect += 1
  }

  const nextStepIndex = input.advanceStep
    ? Math.max(prev.currentStep, Math.min(input.totalSteps, input.stepIndex + 1))
    : prev.currentStep
  const finishedNow = input.advanceStep && nextStepIndex >= input.totalSteps
  const stars = finishedNow ? computeStars(firstTryCorrect, firstTryTotal) : prev.stars
  const bestStars = Math.max(prev.bestStars, stars)
  const completedRuns = finishedNow && !prev.completedAt ? prev.completedRuns + 1 : prev.completedRuns

  const updated = await pgQueryOne<RawProgressRow>(
    `update public.learning_progress
     set current_step = $3,
         first_try_correct = $4,
         first_try_total = $5,
         answered_step_ids = $6::jsonb,
         stars = $7,
         best_stars = $8,
         completed_runs = $9,
         completed_at = case when $10::boolean then coalesce(completed_at, timezone('utc'::text, now())) else completed_at end,
         updated_at = timezone('utc'::text, now())
     where assignment_id = $1::uuid and user_id = $2::uuid
     returning assignment_id::text, user_id::text, current_step, first_try_correct,
               first_try_total, answered_step_ids, stars, best_stars, completed_runs,
               started_at::text, completed_at::text, updated_at::text`,
    [
      input.assignmentId,
      input.userId,
      nextStepIndex,
      firstTryCorrect,
      firstTryTotal,
      JSON.stringify(Array.from(answeredSet)),
      stars,
      bestStars,
      completedRuns,
      finishedNow,
    ]
  )

  return {
    progress: mapProgress(updated),
    conceptMastery: updatedMastery,
  }
}

export async function resetLearningProgressForReplayPg(
  assignmentId: string,
  userId: string
): Promise<LearningProgressRow | null> {
  if (!isPgConfigured() || !UUID_RE.test(assignmentId) || !UUID_RE.test(userId)) return null
  const updated = await pgQueryOne<RawProgressRow>(
    `update public.learning_progress
     set current_step = 0,
         first_try_correct = 0,
         first_try_total = 0,
         answered_step_ids = '[]'::jsonb,
         stars = 0,
         completed_at = null,
         started_at = timezone('utc'::text, now()),
         updated_at = timezone('utc'::text, now())
     where assignment_id = $1::uuid and user_id = $2::uuid
     returning assignment_id::text, user_id::text, current_step, first_try_correct,
               first_try_total, answered_step_ids, stars, best_stars, completed_runs,
               started_at::text, completed_at::text, updated_at::text`,
    [assignmentId, userId]
  )
  return mapProgress(updated)
}
