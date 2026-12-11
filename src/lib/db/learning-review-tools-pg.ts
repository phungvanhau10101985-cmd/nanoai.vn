import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchLearningPathByIdPg, fetchPublishedLearningPathPg, type StoredLearningPathRow } from '@/lib/db/learning-path-pg'
import { listClassSubjectAvailableLessonsPg } from '@/lib/db/class-taught-lessons-pg'
import { getVietnamDateYmd } from '@/lib/curriculum-vietnam-date'
import { computeNextLeitnerState } from '@/lib/learning/leitner'
import {
  isGradedStepType,
  sanitizeStepForStudent,
  type LearningConcept,
  type StudentLearningStep,
} from '@/lib/learning/path-schema'
import type { BuiltStudentSession } from '@/lib/learning/build-session'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type PracticeStepRef = {
  deckStepId: string
  pathId: string
  originalStepId: string
  curriculumId: string
  lessonNo: number
  conceptKey: string
}

export type BuiltPracticeDeck = {
  mode: 'mistakes' | 'due' | 'multi' | 'remedial'
  session: BuiltStudentSession
  stepRefs: Record<string, PracticeStepRef>
  remedialId?: string
}

export type StudentStreakSnapshot = {
  currentStreak: number
  longestStreak: number
  lastStudyDate: string | null
  totalSessions: number
}

export async function getStudentStreakPg(userId: string): Promise<StudentStreakSnapshot> {
  const empty = { currentStreak: 0, longestStreak: 0, lastStudyDate: null, totalSessions: 0 }
  if (!isPgConfigured() || !UUID_RE.test(userId)) return empty
  const row = await pgQueryOne<{
    current_streak: number
    longest_streak: number
    last_study_date: string | null
    total_sessions: number
  }>(
    `select current_streak, longest_streak, last_study_date::text, total_sessions
     from public.learning_student_streaks
     where user_id = $1::uuid
     limit 1`,
    [userId]
  )
  if (!row) return empty
  return {
    currentStreak: Number(row.current_streak ?? 0),
    longestStreak: Number(row.longest_streak ?? 0),
    lastStudyDate: row.last_study_date ? String(row.last_study_date).slice(0, 10) : null,
    totalSessions: Number(row.total_sessions ?? 0),
  }
}

function yesterdayYmd(todayYmd: string): string {
  const d = new Date(`${todayYmd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

/** Ghi nhận hoạt động học trong ngày (giờ VN) để duy trì chuỗi ngày ôn đều (streak). */
export async function recordStudentStudyStreakPg(
  userId: string,
  incrementSession = false
): Promise<StudentStreakSnapshot> {
  const empty = { currentStreak: 0, longestStreak: 0, lastStudyDate: null, totalSessions: 0 }
  if (!isPgConfigured() || !UUID_RE.test(userId)) return empty

  const today = getVietnamDateYmd()
  const yesterday = yesterdayYmd(today)
  const prev = await getStudentStreakPg(userId)

  let nextStreak = prev.currentStreak
  if (prev.lastStudyDate === today) {
    nextStreak = Math.max(1, prev.currentStreak)
  } else if (prev.lastStudyDate === yesterday) {
    nextStreak = prev.currentStreak + 1
  } else {
    nextStreak = 1
  }
  const nextLongest = Math.max(prev.longestStreak, nextStreak)
  const nextSessions = prev.totalSessions + (incrementSession ? 1 : 0)

  await pgQuery(
    `insert into public.learning_student_streaks
       (user_id, current_streak, longest_streak, last_study_date, total_sessions, updated_at)
     values ($1::uuid, $2::int, $3::int, $4::date, $5::int, timezone('utc'::text, now()))
     on conflict (user_id)
     do update set
       current_streak = excluded.current_streak,
       longest_streak = excluded.longest_streak,
       last_study_date = excluded.last_study_date,
       total_sessions = excluded.total_sessions,
       updated_at = timezone('utc'::text, now())`,
    [userId, nextStreak, nextLongest, today, nextSessions]
  )

  return {
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastStudyDate: today,
    totalSessions: nextSessions,
  }
}

/**
 * Đếm nhanh các câu trong Sổ lỗi sai (14 ngày gần nhất chưa gỡ sạch) và số khái niệm đến hạn ôn (Leitner).
 */
export async function fetchStudentSubjectReviewToolsSummaryPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  userId: string
}): Promise<{
  mistakesCount: number
  dueConceptsCount: number
  streak: StudentStreakSnapshot
  remedialItems: Array<{
    id: string
    title: string
    lessonNo: number
    stepCount: number
    dueAt: string | null
  }>
}> {
  const streak = await getStudentStreakPg(input.userId)
  if (!isPgConfigured() || !UUID_RE.test(input.classId) || !UUID_RE.test(input.userId)) {
    return { mistakesCount: 0, dueConceptsCount: 0, streak, remedialItems: [] }
  }

  const taught = await listClassSubjectAvailableLessonsPg({
    classId: input.classId,
    teacherId: input.teacherId,
    subjectId: input.subjectId,
  })
  if (taught.length === 0) {
    return { mistakesCount: 0, dueConceptsCount: 0, streak, remedialItems: [] }
  }

  const curriculumIds = Array.from(new Set(taught.map((l) => l.curriculumId)))
  const taughtKeySet = new Set(taught.map((l) => `${l.curriculumId}:${l.lessonNo}`))

  const [attemptRows, dueRows, remedialRows] = await Promise.all([
    pgQuery<{
      path_id: string
      item_id: string
      correct: boolean
      practice_mode: string | null
      created_at: string
    }>(
      `select path_id::text, item_id, correct,
              answer_json->>'practiceMode' as practice_mode,
              created_at::text
       from public.learning_attempts
       where user_id = $1::uuid
         and class_id = $2::uuid
         and path_id is not null
         and is_sibling = false
         and created_at >= now() - interval '14 days'
       order by created_at asc`,
      [input.userId, input.classId]
    ),
    pgQuery<{ curriculum_id: string; lesson_no: number; concept_key: string }>(
      `select curriculum_id::text, lesson_no, concept_key
       from public.learning_concept_mastery
       where user_id = $1::uuid
         and curriculum_id = any($2::uuid[])
         and next_review_at <= now()`,
      [input.userId, curriculumIds]
    ),
    pgQuery<{
      id: string
      title: string
      lesson_no: number
      step_ids: unknown
      target_user_ids: unknown
      completed_user_ids: unknown
      due_at: string | null
    }>(
      `select id::text, title, lesson_no, step_ids, target_user_ids, completed_user_ids, due_at::text
       from public.class_remedial_assignments
       where class_id = $1::uuid
         and teacher_id = $2::uuid
         and subject_id = $3
       order by created_at desc
       limit 20`,
      [input.classId, input.teacherId, input.subjectId.trim()]
    ),
  ])

  // Lọc path thuộc môn đang mở
  const pathMetaRows =
    attemptRows.length > 0
      ? await pgQuery<{ id: string; curriculum_id: string; lesson_no: number }>(
          `select id::text, curriculum_id::text, lesson_no
           from public.lesson_learning_paths
           where id = any($1::uuid[])`,
          [Array.from(new Set(attemptRows.map((a) => a.path_id).filter((id) => UUID_RE.test(id))))]
        )
      : []
  const validPathIds = new Set(
    pathMetaRows
      .filter((p) => taughtKeySet.has(`${p.curriculum_id}:${p.lesson_no}`))
      .map((p) => p.id)
  )

  // Một câu nằm trong Sổ lỗi sai nếu từng sai trong 14 ngày gần nhất và CHƯA làm đúng lại trong chế độ Sổ lỗi sai
  const itemState = new Map<string, { hadWrong: boolean; clearedInMistakes: boolean }>()
  for (const a of attemptRows) {
    if (!validPathIds.has(a.path_id)) continue
    const k = `${a.path_id}:${a.item_id}`
    const st = itemState.get(k) ?? { hadWrong: false, clearedInMistakes: false }
    if (!a.correct) {
      st.hadWrong = true
      st.clearedInMistakes = false
    } else if (a.practice_mode === 'mistakes') {
      st.clearedInMistakes = true
    }
    itemState.set(k, st)
  }

  let mistakesCount = 0
  for (const st of itemState.values()) {
    if (st.hadWrong && !st.clearedInMistakes) mistakesCount++
  }

  const dueConceptsCount = dueRows.filter((r) =>
    taughtKeySet.has(`${r.curriculum_id}:${r.lesson_no}`)
  ).length

  const remedialItems = remedialRows
    .filter((r) => {
      const targets = Array.isArray(r.target_user_ids) ? r.target_user_ids.map(String) : []
      const done = Array.isArray(r.completed_user_ids) ? r.completed_user_ids.map(String) : []
      return targets.includes(input.userId) && !done.includes(input.userId)
    })
    .map((r) => ({
      id: r.id,
      title: r.title,
      lessonNo: Number(r.lesson_no),
      stepCount: Array.isArray(r.step_ids) ? r.step_ids.length : 0,
      dueAt: r.due_at ? String(r.due_at) : null,
    }))

  return {
    mistakesCount,
    dueConceptsCount,
    streak,
    remedialItems,
  }
}

/**
 * Dựng bộ câu "Sổ lỗi sai" từ các câu học sinh từng trả lời sai trong 14 ngày gần nhất (tối đa 12 câu).
 */
export async function buildMistakesPracticeDeckPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  userId: string
}): Promise<BuiltPracticeDeck | null> {
  if (!isPgConfigured() || !UUID_RE.test(input.classId) || !UUID_RE.test(input.userId)) return null
  const taught = await listClassSubjectAvailableLessonsPg({
    classId: input.classId,
    teacherId: input.teacherId,
    subjectId: input.subjectId,
  })
  if (taught.length === 0) return null
  const taughtKeySet = new Set(taught.map((l) => `${l.curriculumId}:${l.lessonNo}`))

  const attemptRows = await pgQuery<{
    path_id: string
    item_id: string
    correct: boolean
    practice_mode: string | null
    created_at: string
  }>(
    `select path_id::text, item_id, correct,
            answer_json->>'practiceMode' as practice_mode,
            created_at::text
     from public.learning_attempts
     where user_id = $1::uuid
       and class_id = $2::uuid
       and path_id is not null
       and is_sibling = false
       and created_at >= now() - interval '14 days'
     order by created_at asc`,
    [input.userId, input.classId]
  )

  const stateByKey = new Map<
    string,
    { pathId: string; itemId: string; hadWrong: boolean; cleared: boolean; lastAt: string }
  >()
  for (const a of attemptRows) {
    const k = `${a.path_id}:${a.item_id}`
    const st = stateByKey.get(k) ?? {
      pathId: a.path_id,
      itemId: a.item_id,
      hadWrong: false,
      cleared: false,
      lastAt: a.created_at,
    }
    st.lastAt = a.created_at
    if (!a.correct) {
      st.hadWrong = true
      st.cleared = false
    } else if (a.practice_mode === 'mistakes') {
      st.cleared = true
    }
    stateByKey.set(k, st)
  }

  const unresolved = Array.from(stateByKey.values())
    .filter((s) => s.hadWrong && !s.cleared)
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt))

  if (unresolved.length === 0) return null

  const pathCache = new Map<string, StoredLearningPathRow | null>()
  const steps: StudentLearningStep[] = []
  const conceptsMap = new Map<string, LearningConcept>()
  const stepRefs: Record<string, PracticeStepRef> = {}

  for (const u of unresolved) {
    if (steps.length >= 12) break
    let pathRow = pathCache.get(u.pathId)
    if (pathRow === undefined) {
      pathRow = await fetchLearningPathByIdPg(u.pathId)
      pathCache.set(u.pathId, pathRow)
    }
    if (!pathRow) continue
    if (!taughtKeySet.has(`${pathRow.curriculumId}:${pathRow.lessonNo}`)) continue

    const step = pathRow.pathJson.steps.find((s) => s.id === u.itemId)
    if (!step || !isGradedStepType(step.type)) continue

    const deckStepId = `m_${steps.length + 1}_${step.id}`
    const conceptKey = `${pathRow.lessonNo}_${step.conceptKey}`
    const concept = pathRow.pathJson.concepts.find((c) => c.key === step.conceptKey)
    if (!conceptsMap.has(conceptKey)) {
      conceptsMap.set(conceptKey, {
        key: conceptKey,
        title: `Tiết ${pathRow.lessonNo} · ${concept?.title ?? step.conceptKey}`,
        summary: concept?.summary ?? '',
      })
    }

    const sanitized = sanitizeStepForStudent({ ...step, id: deckStepId, conceptKey }, `${input.userId}:mistakes`)
    steps.push(sanitized)
    stepRefs[deckStepId] = {
      deckStepId,
      pathId: pathRow.id,
      originalStepId: step.id,
      curriculumId: pathRow.curriculumId,
      lessonNo: pathRow.lessonNo,
      conceptKey: step.conceptKey,
    }
  }

  if (steps.length === 0) return null

  return {
    mode: 'mistakes',
    session: {
      mode: 'spaced_review',
      title: `Sổ lỗi sai (${steps.length} câu cần gỡ)`,
      concepts: Array.from(conceptsMap.values()),
      steps,
      totalGradedSteps: steps.length,
    },
    stepRefs,
  }
}

/**
 * Dựng phiên "Ôn nhanh 5 phút" từ các khái niệm đến hạn ôn lại theo lịch Leitner (`next_review_at <= now()`).
 */
export async function buildDueLeitnerPracticeDeckPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  userId: string
}): Promise<BuiltPracticeDeck | null> {
  if (!isPgConfigured() || !UUID_RE.test(input.classId) || !UUID_RE.test(input.userId)) return null
  const taught = await listClassSubjectAvailableLessonsPg({
    classId: input.classId,
    teacherId: input.teacherId,
    subjectId: input.subjectId,
  })
  if (taught.length === 0) return null
  const curriculumIds = Array.from(new Set(taught.map((l) => l.curriculumId)))
  const taughtKeySet = new Set(taught.map((l) => `${l.curriculumId}:${l.lessonNo}`))

  const dueRows = await pgQuery<{
    curriculum_id: string
    lesson_no: number
    concept_key: string
    box: number
  }>(
    `select curriculum_id::text, lesson_no, concept_key, box
     from public.learning_concept_mastery
     where user_id = $1::uuid
       and curriculum_id = any($2::uuid[])
       and next_review_at <= now()
     order by box asc, next_review_at asc
     limit 12`,
    [input.userId, curriculumIds]
  )

  const filteredDue = dueRows.filter((r) => taughtKeySet.has(`${r.curriculum_id}:${r.lesson_no}`))
  if (filteredDue.length === 0) return null

  const pathCache = new Map<string, StoredLearningPathRow | null>()
  const steps: StudentLearningStep[] = []
  const conceptsMap = new Map<string, LearningConcept>()
  const stepRefs: Record<string, PracticeStepRef> = {}

  for (const d of filteredDue) {
    if (steps.length >= 8) break
    const pKey = `${d.curriculum_id}:${d.lesson_no}`
    let pathRow = pathCache.get(pKey)
    if (pathRow === undefined) {
      pathRow = await fetchPublishedLearningPathPg(d.curriculum_id, Number(d.lesson_no), input.teacherId)
      pathCache.set(pKey, pathRow)
    }
    if (!pathRow) continue

    const matchingSteps = pathRow.pathJson.steps.filter(
      (s) => s.conceptKey === d.concept_key && isGradedStepType(s.type)
    )
    const picked = matchingSteps.slice(0, 2)
    for (const step of picked) {
      if (steps.length >= 8) break
      const deckStepId = `due_${steps.length + 1}_${step.id}`
      const conceptKey = `${pathRow.lessonNo}_${step.conceptKey}`
      const concept = pathRow.pathJson.concepts.find((c) => c.key === step.conceptKey)
      if (!conceptsMap.has(conceptKey)) {
        conceptsMap.set(conceptKey, {
          key: conceptKey,
          title: `Tiết ${pathRow.lessonNo} · ${concept?.title ?? step.conceptKey}`,
          summary: concept?.summary ?? '',
        })
      }
      steps.push(sanitizeStepForStudent({ ...step, id: deckStepId, conceptKey }, `${input.userId}:due`))
      stepRefs[deckStepId] = {
        deckStepId,
        pathId: pathRow.id,
        originalStepId: step.id,
        curriculumId: pathRow.curriculumId,
        lessonNo: pathRow.lessonNo,
        conceptKey: step.conceptKey,
      }
    }
  }

  if (steps.length === 0) return null

  return {
    mode: 'due',
    session: {
      mode: 'spaced_review',
      title: `Ôn nhanh đến hạn hôm nay (${steps.length} câu)`,
      concepts: Array.from(conceptsMap.values()),
      steps,
      totalGradedSteps: steps.length,
    },
    stepRefs,
  }
}

/**
 * Dựng phiên "Ôn tổng hợp nhiều tiết trước kiểm tra" trộn câu hỏi từ danh sách tiết học sinh chọn.
 */
export async function buildMultiLessonPracticeDeckPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  userId: string
  selectedLessons: Array<{ curriculumId: string; lessonNo: number }>
}): Promise<BuiltPracticeDeck | null> {
  if (!isPgConfigured() || input.selectedLessons.length === 0) return null
  const taught = await listClassSubjectAvailableLessonsPg({
    classId: input.classId,
    teacherId: input.teacherId,
    subjectId: input.subjectId,
  })
  const taughtKeySet = new Set(taught.map((l) => `${l.curriculumId}:${l.lessonNo}`))
  const validLessons = input.selectedLessons.filter((l) =>
    taughtKeySet.has(`${l.curriculumId}:${l.lessonNo}`)
  )
  if (validLessons.length === 0) return null

  const maxTotal = 12
  const perLessonQuota = Math.max(2, Math.ceil(maxTotal / validLessons.length))
  const steps: StudentLearningStep[] = []
  const conceptsMap = new Map<string, LearningConcept>()
  const stepRefs: Record<string, PracticeStepRef> = {}

  for (const item of validLessons) {
    if (steps.length >= maxTotal) break
    const pathRow = await fetchPublishedLearningPathPg(
      item.curriculumId,
      item.lessonNo,
      input.teacherId
    )
    if (!pathRow) continue

    const graded = pathRow.pathJson.steps.filter((s) => isGradedStepType(s.type))
    const picked = graded.slice(0, perLessonQuota)
    for (const step of picked) {
      if (steps.length >= maxTotal) break
      const deckStepId = `ml_${steps.length + 1}_${step.id}`
      const conceptKey = `${pathRow.lessonNo}_${step.conceptKey}`
      const concept = pathRow.pathJson.concepts.find((c) => c.key === step.conceptKey)
      if (!conceptsMap.has(conceptKey)) {
        conceptsMap.set(conceptKey, {
          key: conceptKey,
          title: `Tiết ${pathRow.lessonNo} · ${concept?.title ?? step.conceptKey}`,
          summary: concept?.summary ?? '',
        })
      }
      steps.push(sanitizeStepForStudent({ ...step, id: deckStepId, conceptKey }, `${input.userId}:multi`))
      stepRefs[deckStepId] = {
        deckStepId,
        pathId: pathRow.id,
        originalStepId: step.id,
        curriculumId: pathRow.curriculumId,
        lessonNo: pathRow.lessonNo,
        conceptKey: step.conceptKey,
      }
    }
  }

  if (steps.length === 0) return null

  return {
    mode: 'multi',
    session: {
      mode: 'spaced_review',
      title: `Ôn tổng hợp ${validLessons.length} tiết (${steps.length} câu)`,
      concepts: Array.from(conceptsMap.values()),
      steps,
      totalGradedSteps: steps.length,
    },
    stepRefs,
  }
}

/**
 * Dựng phiên "Luyện bổ trợ" do giáo viên giao riêng cho nhóm học sinh chưa vững.
 */
export async function buildRemedialPracticeDeckPg(input: {
  remedialId: string
  classId: string
  userId: string
  isTeacher: boolean
}): Promise<BuiltPracticeDeck | null> {
  if (!isPgConfigured() || !UUID_RE.test(input.remedialId) || !UUID_RE.test(input.classId)) return null
  const row = await pgQueryOne<{
    id: string
    class_id: string
    curriculum_id: string
    lesson_no: number
    path_id: string
    title: string
    step_ids: unknown
    target_user_ids: unknown
  }>(
    `select id::text, class_id::text, curriculum_id::text, lesson_no, path_id::text,
            title, step_ids, target_user_ids
     from public.class_remedial_assignments
     where id = $1::uuid and class_id = $2::uuid
     limit 1`,
    [input.remedialId, input.classId]
  )
  if (!row) return null
  const targets = Array.isArray(row.target_user_ids) ? row.target_user_ids.map(String) : []
  if (!input.isTeacher && !targets.includes(input.userId)) return null

  const pathRow = await fetchLearningPathByIdPg(row.path_id)
  if (!pathRow) return null

  const wantedIds = new Set(Array.isArray(row.step_ids) ? row.step_ids.map(String) : [])
  const selected = pathRow.pathJson.steps.filter(
    (s) => isGradedStepType(s.type) && (wantedIds.size === 0 || wantedIds.has(s.id))
  )
  if (selected.length === 0) return null

  const steps: StudentLearningStep[] = []
  const stepRefs: Record<string, PracticeStepRef> = {}
  for (const step of selected) {
    const deckStepId = `rem_${steps.length + 1}_${step.id}`
    steps.push(sanitizeStepForStudent({ ...step, id: deckStepId }, `${input.userId}:rem`))
    stepRefs[deckStepId] = {
      deckStepId,
      pathId: pathRow.id,
      originalStepId: step.id,
      curriculumId: pathRow.curriculumId,
      lessonNo: pathRow.lessonNo,
      conceptKey: step.conceptKey,
    }
  }

  return {
    mode: 'remedial',
    remedialId: row.id,
    session: {
      mode: 'spaced_review',
      title: row.title,
      concepts: pathRow.pathJson.concepts,
      steps,
      totalGradedSteps: steps.length,
    },
    stepRefs,
  }
}

/** Ghi nhận 1 câu trả lời trong bộ luyện tập tùy chọn (Sổ lỗi sai / Ôn nhanh / Tổng hợp / Bổ trợ). */
export async function recordPracticeDeckAttemptPg(input: {
  userId: string
  classId: string
  pathId: string
  curriculumId: string
  lessonNo: number
  originalStepId: string
  conceptKey: string
  correct: boolean
  practiceMode: 'mistakes' | 'due' | 'multi' | 'remedial'
  answerJson: Record<string, unknown>
  ms?: number | null
  remedialId?: string
  markRemedialCompleted?: boolean
}): Promise<{ streak: StudentStreakSnapshot }> {
  if (!isPgConfigured() || !UUID_RE.test(input.userId) || !UUID_RE.test(input.classId)) {
    return { streak: { currentStreak: 0, longestStreak: 0, lastStudyDate: null, totalSessions: 0 } }
  }

  await pgQuery(
    `insert into public.learning_attempts
       (user_id, class_id, assignment_id, path_id, item_id, concept_key, correct, is_sibling, answer_json, ms, source)
     values ($1::uuid, $2::uuid, null, $3::uuid, $4, $5, $6, false, $7::jsonb, $8, 'self')`,
    [
      input.userId,
      input.classId,
      UUID_RE.test(input.pathId) ? input.pathId : null,
      input.originalStepId,
      input.conceptKey,
      input.correct,
      JSON.stringify({ ...input.answerJson, practiceMode: input.practiceMode }),
      typeof input.ms === 'number' && Number.isFinite(input.ms) ? Math.max(0, Math.round(input.ms)) : null,
    ]
  )

  if (UUID_RE.test(input.curriculumId)) {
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
  }

  if (input.markRemedialCompleted && input.remedialId && UUID_RE.test(input.remedialId)) {
    const row = await pgQueryOne<{ completed_user_ids: unknown }>(
      `select completed_user_ids from public.class_remedial_assignments where id = $1::uuid limit 1`,
      [input.remedialId]
    )
    const doneSet = new Set(Array.isArray(row?.completed_user_ids) ? row.completed_user_ids.map(String) : [])
    doneSet.add(input.userId)
    await pgQuery(
      `update public.class_remedial_assignments
       set completed_user_ids = $2::jsonb
       where id = $1::uuid`,
      [input.remedialId, JSON.stringify(Array.from(doneSet))]
    )
  }

  const streak = await recordStudentStudyStreakPg(input.userId, Boolean(input.markRemedialCompleted))
  return { streak }
}

export type CurriculumTaughtProgress = {
  taughtLessonNos: number[]
  totalLessons: number
}

/**
 * Đếm tiến độ "Đã dạy X/Y tiết" cho từng giáo trình của giáo viên trong một lớp (`/lop/[id]/giao-trinh`).
 */
export async function listCurriculumTaughtProgressForClassPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumIds: string[]
}): Promise<Record<string, CurriculumTaughtProgress>> {
  const out: Record<string, CurriculumTaughtProgress> = {}
  const validIds = input.curriculumIds.filter((id) => UUID_RE.test(id))
  if (!isPgConfigured() || !UUID_RE.test(input.classId) || !UUID_RE.test(input.teacherId) || validIds.length === 0) {
    return out
  }

  const [taughtRows, totalRows, slideLessonRows] = await Promise.all([
    pgQuery<{ curriculum_id: string; lesson_no: number }>(
      `select curriculum_id::text, lesson_no
       from public.class_taught_lessons
       where class_id = $1::uuid
         and teacher_id = $2::uuid
         and ($3 = '' or subject_id = $3)
         and curriculum_id = any($4::uuid[])
       order by lesson_no asc`,
      [input.classId, input.teacherId, input.subjectId.trim(), validIds]
    ),
    pgQuery<{ id: string; num_lessons: number | null }>(
      `select id::text, num_lessons
       from public.worksheet_curricula
       where id = any($1::uuid[])`,
      [validIds]
    ),
    pgQuery<{ curriculum_id: string; max_lesson: number | null }>(
      `select curriculum_id::text, max(lesson_no)::int as max_lesson
       from public.worksheet_curriculum_lessons
       where curriculum_id = any($1::uuid[])
       group by curriculum_id`,
      [validIds]
    ),
  ])

  const taughtByCur = new Map<string, number[]>()
  for (const r of taughtRows) {
    const arr = taughtByCur.get(r.curriculum_id) ?? []
    const n = Number(r.lesson_no)
    if (!arr.includes(n)) arr.push(n)
    taughtByCur.set(r.curriculum_id, arr)
  }
  const numLessonsByCur = new Map(totalRows.map((r) => [r.id, Number(r.num_lessons ?? 0)]))
  const maxLessonByCur = new Map(slideLessonRows.map((r) => [r.curriculum_id, Number(r.max_lesson ?? 0)]))

  for (const cid of validIds) {
    const taughtList = (taughtByCur.get(cid) ?? []).sort((a, b) => a - b)
    const declared = numLessonsByCur.get(cid) ?? 0
    const fromTable = maxLessonByCur.get(cid) ?? 0
    const highestTaught = taughtList.length > 0 ? taughtList[taughtList.length - 1] : 0
    const totalLessons = Math.max(declared, fromTable, highestTaught, 1)
    out[cid] = {
      taughtLessonNos: taughtList,
      totalLessons,
    }
  }

  return out
}
