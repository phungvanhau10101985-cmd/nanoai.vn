import { pgQuery } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import { ensureClassLearningAssignmentReviewColPg } from '@/lib/db/learning-path-pg'
import {
  classifyStudentMastery,
  type ReportAttemptInput,
  type ReportConceptMasteryInput,
  type ReportProgressInput,
} from '@/lib/learning/report-metrics'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ClassLessonTeacherSummary = {
  totalStudents: number
  completedCount: number
  masteredCount: number
  needsSupportCount: number
  inProgressCount: number
  notStartedCount: number
}

/**
 * Tóm tắt nhanh cho từng tiết ở trang `/lop/[id]/on-bai` của giáo viên:
 * bao nhiêu HS đã ôn, nắm vững, chưa vững, đang ôn dở, chưa ôn.
 */
export async function listClassLessonReportSummaryMapPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  studentUserIds: string[]
  totalStudents: number
  lessons: Array<{ curriculumId: string; lessonNo: number }>
}): Promise<Record<string, ClassLessonTeacherSummary>> {
  const out: Record<string, ClassLessonTeacherSummary> = {}
  if (!isPgConfigured() || !UUID_RE.test(input.classId) || !UUID_RE.test(input.teacherId)) {
    return out
  }
  const curriculumIds = Array.from(
    new Set(input.lessons.map((l) => l.curriculumId).filter((id) => UUID_RE.test(id)))
  )
  const validStudentIds = input.studentUserIds.filter((id) => UUID_RE.test(id))
  const totalStudents = Math.max(input.totalStudents, validStudentIds.length)

  if (curriculumIds.length === 0) return out

  const assignRows = await pgQuery<{
    id: string
    curriculum_id: string
    lesson_no: number
  }>(
    `select id::text, curriculum_id::text, lesson_no
     from public.class_learning_assignments
     where class_id = $1::uuid
       and teacher_id = $2::uuid
       and subject_id = $3
       and kind = 'review'
       and curriculum_id = any($4::uuid[])`,
    [input.classId, input.teacherId, input.subjectId.trim(), curriculumIds]
  )

  const assignIds = assignRows.map((r) => r.id)
  if (assignIds.length === 0 || validStudentIds.length === 0) {
    for (const l of input.lessons) {
      out[`${l.curriculumId}:${l.lessonNo}`] = {
        totalStudents,
        completedCount: 0,
        masteredCount: 0,
        needsSupportCount: 0,
        inProgressCount: 0,
        notStartedCount: totalStudents,
      }
    }
    return out
  }

  const [progRows, maxTryRows] = await Promise.all([
    pgQuery<{
      assignment_id: string
      user_id: string
      current_step: number
      first_try_correct: number
      first_try_total: number
      completed_runs: number
      completed_at: string | null
    }>(
      `select assignment_id::text, user_id::text, current_step,
              first_try_correct, first_try_total, completed_runs, completed_at::text
       from public.learning_progress
       where assignment_id = any($1::uuid[])
         and user_id = any($2::uuid[])`,
      [assignIds, validStudentIds]
    ),
    pgQuery<{
      assignment_id: string
      user_id: string
      max_tries: number
    }>(
      `select assignment_id::text, user_id::text, max(cnt)::int as max_tries
       from (
         select assignment_id, user_id, item_id, count(*)::int as cnt
         from public.learning_attempts
         where assignment_id = any($1::uuid[])
           and user_id = any($2::uuid[])
           and is_sibling = false
         group by assignment_id, user_id, item_id
       ) sub
       group by assignment_id, user_id`,
      [assignIds, validStudentIds]
    ),
  ])

  const maxTryByAssignUser = new Map<string, number>()
  for (const r of maxTryRows) {
    maxTryByAssignUser.set(`${r.assignment_id}:${r.user_id}`, Number(r.max_tries ?? 0))
  }

  const assignKeyById = new Map<string, string>()
  for (const a of assignRows) {
    assignKeyById.set(a.id, `${a.curriculum_id}:${a.lesson_no}`)
  }

  const buckets = new Map<
    string,
    { mastered: number; needsSupport: number; inProgress: number }
  >()

  for (const p of progRows) {
    const key = assignKeyById.get(p.assignment_id)
    if (!key) continue
    const completed = Boolean(p.completed_at) || Number(p.completed_runs ?? 0) > 0
    const started = Number(p.current_step ?? 0) > 0 || Number(p.first_try_total ?? 0) > 0
    const maxTries = maxTryByAssignUser.get(`${p.assignment_id}:${p.user_id}`) ?? 0
    const status = classifyStudentMastery({
      completed,
      started,
      firstTryCorrect: Number(p.first_try_correct ?? 0),
      firstTryTotal: Number(p.first_try_total ?? 0),
      maxTriesOnStep: maxTries,
    })
    const b = buckets.get(key) ?? { mastered: 0, needsSupport: 0, inProgress: 0 }
    if (status === 'mastered') b.mastered++
    else if (status === 'needs_support') b.needsSupport++
    else if (status === 'in_progress') b.inProgress++
    buckets.set(key, b)
  }

  for (const l of input.lessons) {
    const key = `${l.curriculumId}:${l.lessonNo}`
    const b = buckets.get(key) ?? { mastered: 0, needsSupport: 0, inProgress: 0 }
    const completedCount = b.mastered + b.needsSupport
    const notStartedCount = Math.max(0, totalStudents - completedCount - b.inProgress)
    out[key] = {
      totalStudents,
      completedCount,
      masteredCount: b.mastered,
      needsSupportCount: b.needsSupport,
      inProgressCount: b.inProgress,
      notStartedCount,
    }
  }

  return out
}

/**
 * Tải toàn bộ dữ liệu hành trình ôn tập của cả lớp cho một tiết học (trang báo cáo giáo viên).
 */
export async function fetchClassLessonReportInputsPg(input: {
  classId: string
  assignmentId: string
  curriculumId: string
  lessonNo: number
  studentUserIds: string[]
}): Promise<{
  progressRows: ReportProgressInput[]
  attempts: ReportAttemptInput[]
  masteryRows: ReportConceptMasteryInput[]
}> {
  const empty = { progressRows: [], attempts: [], masteryRows: [] }
  if (
    !isPgConfigured() ||
    !UUID_RE.test(input.classId) ||
    !UUID_RE.test(input.assignmentId) ||
    !UUID_RE.test(input.curriculumId)
  ) {
    return empty
  }
  const validStudentIds = input.studentUserIds.filter((id) => UUID_RE.test(id))
  if (validStudentIds.length === 0) return empty

  const [progRaw, attemptRaw, masteryRaw] = await Promise.all([
    pgQuery<{
      user_id: string
      current_step: number
      first_try_correct: number
      first_try_total: number
      stars: number
      best_stars: number
      completed_runs: number
      started_at: string
      completed_at: string | null
      updated_at: string
    }>(
      `select user_id::text, current_step, first_try_correct, first_try_total,
              stars, best_stars, completed_runs, started_at::text, completed_at::text, updated_at::text
       from public.learning_progress
       where assignment_id = $1::uuid
         and user_id = any($2::uuid[])`,
      [input.assignmentId, validStudentIds]
    ),
    pgQuery<{
      id: string
      user_id: string
      item_id: string
      concept_key: string
      correct: boolean
      is_sibling: boolean
      answer_json: unknown
      ms: number | null
      created_at: string
    }>(
      `select id::text, user_id::text, item_id, concept_key, correct, is_sibling,
              answer_json, ms, created_at::text
       from public.learning_attempts
       where class_id = $1::uuid
         and assignment_id = $2::uuid
         and user_id = any($3::uuid[])
       order by created_at asc`,
      [input.classId, input.assignmentId, validStudentIds]
    ),
    pgQuery<{
      user_id: string
      concept_key: string
      box: number
      mastery: number
    }>(
      `select user_id::text, concept_key, box, mastery
       from public.learning_concept_mastery
       where curriculum_id = $1::uuid
         and lesson_no = $2::int
         and user_id = any($3::uuid[])`,
      [input.curriculumId, Math.floor(input.lessonNo), validStudentIds]
    ),
  ])

  return {
    progressRows: progRaw.map((r) => ({
      userId: r.user_id,
      currentStep: Number(r.current_step ?? 0),
      firstTryCorrect: Number(r.first_try_correct ?? 0),
      firstTryTotal: Number(r.first_try_total ?? 0),
      stars: Number(r.stars ?? 0),
      bestStars: Number(r.best_stars ?? 0),
      completedRuns: Number(r.completed_runs ?? 0),
      startedAt: String(r.started_at ?? ''),
      completedAt: r.completed_at ? String(r.completed_at) : null,
      updatedAt: String(r.updated_at ?? ''),
    })),
    attempts: attemptRaw.map((r) => ({
      id: r.id,
      userId: r.user_id,
      itemId: r.item_id,
      conceptKey: r.concept_key,
      correct: Boolean(r.correct),
      isSibling: Boolean(r.is_sibling),
      answerJson: r.answer_json,
      ms: r.ms == null ? null : Number(r.ms),
      createdAt: String(r.created_at ?? ''),
    })),
    masteryRows: masteryRaw.map((r) => ({
      userId: r.user_id,
      conceptKey: r.concept_key,
      box: Number(r.box ?? 1),
      mastery: Number(r.mastery ?? 0),
    })),
  }
}

export type ClassSubjectAggregateStats = {
  subjectId: string
  teacherId: string
  taughtLessonCount: number
  /** Tổng lượt HS × tiết (mẫu số phân bổ toàn môn) */
  totalSlots: number
  completedSlots: number
  masteredSlots: number
  needsSupportSlots: number
  inProgressSlots: number
  notStartedSlots: number
  avgFirstTryAccuracy: number | null
}

export type StudentAllSubjectsAggregateRow = {
  userId: string
  completedLessons: number
  totalTaughtLessons: number
  masteredLessons: number
  needsSupportLessons: number
  inProgressLessons: number
  totalStars: number
  avgFirstTryAccuracy: number | null
}

/**
 * Tổng hợp học lực ôn tập trên TẤT CẢ các môn trong lớp (cho màn ngoài lớp `/lop/[id]` và trang `/lop/[id]/hoc-sinh`).
 */
export async function fetchClassAllSubjectsLearningAggregatePg(input: {
  classId: string
  studentUserIds: string[]
  totalStudents: number
}): Promise<{
  bySubject: Record<string, ClassSubjectAggregateStats>
  byStudent: Record<string, StudentAllSubjectsAggregateRow>
  totalTaughtLessons: number
}> {
  const empty = { bySubject: {}, byStudent: {}, totalTaughtLessons: 0 }
  if (!isPgConfigured() || !UUID_RE.test(input.classId)) return empty

  const validStudentIds = input.studentUserIds.filter((id) => UUID_RE.test(id))
  const totalStudents = Math.max(input.totalStudents, validStudentIds.length)

  const taughtRows = await pgQuery<{
    subject_id: string
    teacher_id: string
    curriculum_id: string
    lesson_no: number
  }>(
    `select subject_id, teacher_id::text, curriculum_id::text, lesson_no
     from public.class_taught_lessons
     where class_id = $1::uuid`,
    [input.classId]
  )

  const totalTaughtLessons = taughtRows.length
  if (totalTaughtLessons === 0) return empty

  const taughtKeySet = new Set(
    taughtRows.map((r) => `${r.subject_id}:${r.teacher_id}:${r.curriculum_id}:${r.lesson_no}`)
  )
  const subjectLessonCounts = new Map<string, { subjectId: string; teacherId: string; count: number }>()
  for (const r of taughtRows) {
    const sk = `${r.subject_id}:${r.teacher_id}`
    const cur = subjectLessonCounts.get(sk) ?? {
      subjectId: r.subject_id,
      teacherId: r.teacher_id,
      count: 0,
    }
    cur.count += 1
    subjectLessonCounts.set(sk, cur)
  }

  const assignRows = await pgQuery<{
    id: string
    subject_id: string
    teacher_id: string
    curriculum_id: string
    lesson_no: number
  }>(
    `select id::text, subject_id, teacher_id::text, curriculum_id::text, lesson_no
     from public.class_learning_assignments
     where class_id = $1::uuid and kind = 'review'`,
    [input.classId]
  )

  const validAssigns = assignRows.filter((a) =>
    taughtKeySet.has(`${a.subject_id}:${a.teacher_id}:${a.curriculum_id}:${a.lesson_no}`)
  )
  const assignIds = validAssigns.map((a) => a.id)
  const assignMetaById = new Map(validAssigns.map((a) => [a.id, a]))

  type AllSubjProgRow = {
    assignment_id: string
    user_id: string
    current_step: number
    first_try_correct: number
    first_try_total: number
    best_stars: number
    completed_runs: number
    completed_at: string | null
  }
  type AllSubjMaxTryRow = {
    assignment_id: string
    user_id: string
    max_tries: number
  }

  let progRows: AllSubjProgRow[] = []
  let maxTryRows: AllSubjMaxTryRow[] = []

  if (assignIds.length > 0 && validStudentIds.length > 0) {
    ;[progRows, maxTryRows] = await Promise.all([
      pgQuery<AllSubjProgRow>(
        `select assignment_id::text, user_id::text, current_step,
                first_try_correct, first_try_total, best_stars, completed_runs, completed_at::text
         from public.learning_progress
         where assignment_id = any($1::uuid[])
           and user_id = any($2::uuid[])`,
        [assignIds, validStudentIds]
      ),
      pgQuery<AllSubjMaxTryRow>(
        `select assignment_id::text, user_id::text, max(cnt)::int as max_tries
         from (
           select assignment_id, user_id, item_id, count(*)::int as cnt
           from public.learning_attempts
           where assignment_id = any($1::uuid[])
             and user_id = any($2::uuid[])
             and is_sibling = false
           group by assignment_id, user_id, item_id
         ) sub
         group by assignment_id, user_id`,
        [assignIds, validStudentIds]
      ),
    ])
  }

  const maxTryMap = new Map<string, number>()
  for (const r of maxTryRows) {
    maxTryMap.set(`${r.assignment_id}:${r.user_id}`, Number(r.max_tries ?? 0))
  }

  const subjectAcc = new Map<
    string,
    {
      mastered: number
      needsSupport: number
      inProgress: number
      accSum: number
      accCount: number
    }
  >()
  const studentAcc = new Map<
    string,
    {
      mastered: number
      needsSupport: number
      inProgress: number
      stars: number
      accSum: number
      accCount: number
    }
  >()

  for (const p of progRows) {
    const meta = assignMetaById.get(p.assignment_id)
    if (!meta) continue
    const sk = `${meta.subject_id}:${meta.teacher_id}`
    const completed = Boolean(p.completed_at) || Number(p.completed_runs ?? 0) > 0
    const started = Number(p.current_step ?? 0) > 0 || Number(p.first_try_total ?? 0) > 0
    const ftTotal = Number(p.first_try_total ?? 0)
    const ftCorrect = Number(p.first_try_correct ?? 0)
    const maxTries = maxTryMap.get(`${p.assignment_id}:${p.user_id}`) ?? 0

    const status = classifyStudentMastery({
      completed,
      started,
      firstTryCorrect: ftCorrect,
      firstTryTotal: ftTotal,
      maxTriesOnStep: maxTries,
    })

    const sa = subjectAcc.get(sk) ?? {
      mastered: 0,
      needsSupport: 0,
      inProgress: 0,
      accSum: 0,
      accCount: 0,
    }
    const ua = studentAcc.get(p.user_id) ?? {
      mastered: 0,
      needsSupport: 0,
      inProgress: 0,
      stars: 0,
      accSum: 0,
      accCount: 0,
    }

    if (status === 'mastered') {
      sa.mastered += 1
      ua.mastered += 1
    } else if (status === 'needs_support') {
      sa.needsSupport += 1
      ua.needsSupport += 1
    } else if (status === 'in_progress') {
      sa.inProgress += 1
      ua.inProgress += 1
    }

    ua.stars += Number(p.best_stars ?? 0)
    if (ftTotal > 0) {
      const pctScore = Math.round((ftCorrect / ftTotal) * 100)
      sa.accSum += pctScore
      sa.accCount += 1
      ua.accSum += pctScore
      ua.accCount += 1
    }

    subjectAcc.set(sk, sa)
    studentAcc.set(p.user_id, ua)
  }

  const bySubject: Record<string, ClassSubjectAggregateStats> = {}
  for (const [sk, info] of subjectLessonCounts.entries()) {
    const sa = subjectAcc.get(sk) ?? {
      mastered: 0,
      needsSupport: 0,
      inProgress: 0,
      accSum: 0,
      accCount: 0,
    }
    const totalSlots = info.count * totalStudents
    const completedSlots = sa.mastered + sa.needsSupport
    const notStartedSlots = Math.max(0, totalSlots - completedSlots - sa.inProgress)
    bySubject[sk] = {
      subjectId: info.subjectId,
      teacherId: info.teacherId,
      taughtLessonCount: info.count,
      totalSlots,
      completedSlots,
      masteredSlots: sa.mastered,
      needsSupportSlots: sa.needsSupport,
      inProgressSlots: sa.inProgress,
      notStartedSlots,
      avgFirstTryAccuracy: sa.accCount > 0 ? Math.round(sa.accSum / sa.accCount) : null,
    }
  }

  const byStudent: Record<string, StudentAllSubjectsAggregateRow> = {}
  for (const uid of validStudentIds) {
    const ua = studentAcc.get(uid)
    byStudent[uid] = {
      userId: uid,
      completedLessons: (ua?.mastered ?? 0) + (ua?.needsSupport ?? 0),
      totalTaughtLessons,
      masteredLessons: ua?.mastered ?? 0,
      needsSupportLessons: ua?.needsSupport ?? 0,
      inProgressLessons: ua?.inProgress ?? 0,
      totalStars: ua?.stars ?? 0,
      avgFirstTryAccuracy: ua && ua.accCount > 0 ? Math.round(ua.accSum / ua.accCount) : null,
    }
  }

  return { bySubject, byStudent, totalTaughtLessons }
}

/**
 * Tải danh sách tiết đã dạy trong lớp kèm trạng thái lộ trình + tiến độ (dùng cho thẻ Việc cần làm).
 */
export async function fetchClassTaughtLessonsForTodoPg(input: {
  classId: string
  viewerUserId: string
  isTeacher: boolean
  studentUserIds: string[]
  totalStudents: number
  focusSubject: { subjectId: string; teacherId: string } | null
}): Promise<
  Array<{
    subjectId: string
    teacherId: string
    curriculumId: string
    lessonNo: number
    title: string
    topic: string
    hasPublishedPath: boolean
    hasDraftPersonalPath: boolean
    teacherReviewed: boolean
    stepCount: number
    studentCompleted: boolean
    studentCurrentStep: number
    needsSupportCount: number
    completedCount: number
    totalStudents: number
    dueAt: string | null
  }>
> {
  if (!isPgConfigured() || !UUID_RE.test(input.classId)) return []

  const taughtRows = input.focusSubject
    ? await pgQuery<{
        subject_id: string
        teacher_id: string
        curriculum_id: string
        lesson_no: number
        topic: string | null
        lesson_title: string | null
      }>(
        `select t.subject_id, t.teacher_id::text, t.curriculum_id::text, t.lesson_no,
                c.topic, l.lesson_title
         from public.class_taught_lessons t
         join public.worksheet_curricula c on c.id = t.curriculum_id
         left join public.worksheet_curriculum_lessons l
           on l.curriculum_id = t.curriculum_id and l.lesson_no = t.lesson_no
         where t.class_id = $1::uuid
           and t.subject_id = $2
           and t.teacher_id = $3::uuid
         order by t.taught_at desc
         limit 60`,
        [input.classId, input.focusSubject.subjectId.trim(), input.focusSubject.teacherId]
      )
    : await pgQuery<{
        subject_id: string
        teacher_id: string
        curriculum_id: string
        lesson_no: number
        topic: string | null
        lesson_title: string | null
      }>(
        `select t.subject_id, t.teacher_id::text, t.curriculum_id::text, t.lesson_no,
                c.topic, l.lesson_title
         from public.class_taught_lessons t
         join public.worksheet_curricula c on c.id = t.curriculum_id
         left join public.worksheet_curriculum_lessons l
           on l.curriculum_id = t.curriculum_id and l.lesson_no = t.lesson_no
         where t.class_id = $1::uuid
         order by t.taught_at desc
         limit 60`,
        [input.classId]
      )

  if (taughtRows.length === 0) return []

  await ensureClassLearningAssignmentReviewColPg()

  const curriculumIds = Array.from(new Set(taughtRows.map((r) => r.curriculum_id)))
  const validStudentIds = input.studentUserIds.filter((id) => UUID_RE.test(id))
  const totalStudents = Math.max(input.totalStudents, validStudentIds.length)

  const [pathRows, assignRows] = await Promise.all([
    pgQuery<{
      curriculum_id: string
      lesson_no: number
      mode: string
      user_id: string | null
      status: string
      step_count: number
    }>(
      `select curriculum_id::text, lesson_no, mode, user_id::text, status,
              coalesce(jsonb_array_length(path_json->'steps'), 0)::int as step_count
       from public.lesson_learning_paths
       where curriculum_id = any($1::uuid[])`,
      [curriculumIds]
    ),
    pgQuery<{
      id: string
      subject_id: string
      teacher_id: string
      curriculum_id: string
      lesson_no: number
      due_at: string | null
      teacher_reviewed_at: string | null
    }>(
      `select id::text, subject_id, teacher_id::text, curriculum_id::text, lesson_no,
              due_at::text, teacher_reviewed_at::text
       from public.class_learning_assignments
       where class_id = $1::uuid
         and kind = 'review'
         and curriculum_id = any($2::uuid[])`,
      [input.classId, curriculumIds]
    ),
  ])

  const assignIds = assignRows.map((a) => a.id)
  const assignIdByKey = new Map(
    assignRows.map((a) => [`${a.subject_id}:${a.teacher_id}:${a.curriculum_id}:${a.lesson_no}`, a.id])
  )
  const dueAtByKey = new Map(
    assignRows.map((a) => [
      `${a.subject_id}:${a.teacher_id}:${a.curriculum_id}:${a.lesson_no}`,
      a.due_at ? String(a.due_at) : null,
    ])
  )
  const teacherReviewedByKey = new Map(
    assignRows.map((a) => [
      `${a.subject_id}:${a.teacher_id}:${a.curriculum_id}:${a.lesson_no}`,
      Boolean(a.teacher_reviewed_at),
    ])
  )

  type TodoProgRow = {
    assignment_id: string
    user_id: string
    current_step: number
    first_try_correct: number
    first_try_total: number
    completed_runs: number
    completed_at: string | null
  }
  type TodoMaxTryRow = {
    assignment_id: string
    user_id: string
    max_tries: number
  }

  let progRows: TodoProgRow[] = []
  let maxTryRows: TodoMaxTryRow[] = []

  const queryUserIds = input.isTeacher
    ? validStudentIds
    : UUID_RE.test(input.viewerUserId)
      ? [input.viewerUserId]
      : []

  if (assignIds.length > 0 && queryUserIds.length > 0) {
    ;[progRows, maxTryRows] = await Promise.all([
      pgQuery<TodoProgRow>(
        `select assignment_id::text, user_id::text, current_step,
                first_try_correct, first_try_total, completed_runs, completed_at::text
         from public.learning_progress
         where assignment_id = any($1::uuid[])
           and user_id = any($2::uuid[])`,
        [assignIds, queryUserIds]
      ),
      input.isTeacher
        ? pgQuery<TodoMaxTryRow>(
            `select assignment_id::text, user_id::text, max(cnt)::int as max_tries
             from (
               select assignment_id, user_id, item_id, count(*)::int as cnt
               from public.learning_attempts
               where assignment_id = any($1::uuid[])
                 and user_id = any($2::uuid[])
                 and is_sibling = false
               group by assignment_id, user_id, item_id
             ) sub
             group by assignment_id, user_id`,
            [assignIds, queryUserIds]
          )
        : Promise.resolve([]),
    ])
  }

  const maxTryMap = new Map(maxTryRows.map((r) => [`${r.assignment_id}:${r.user_id}`, Number(r.max_tries ?? 0)]))
  const progByAssign = new Map<string, TodoProgRow[]>()
  for (const p of progRows) {
    const list = progByAssign.get(p.assignment_id) ?? []
    list.push(p)
    progByAssign.set(p.assignment_id, list)
  }

  return taughtRows.map((row) => {
    const lessonNo = Number(row.lesson_no)
    const matchingPaths = pathRows.filter(
      (p) => p.curriculum_id === row.curriculum_id && Number(p.lesson_no) === lessonNo
    )
    const personalPublished = matchingPaths.find(
      (p) => p.mode === 'personal' && p.user_id === row.teacher_id && p.status === 'published'
    )
    const sharedPublished = matchingPaths.find((p) => p.mode === 'shared' && p.status === 'published')
    const personalDraft = matchingPaths.find(
      (p) => p.mode === 'personal' && p.user_id === row.teacher_id && p.status === 'draft'
    )
    const active = personalPublished ?? sharedPublished

    const assignId = assignIdByKey.get(`${row.subject_id}:${row.teacher_id}:${row.curriculum_id}:${lessonNo}`)
    const list = assignId ? progByAssign.get(assignId) ?? [] : []

    let studentCompleted = false
    let studentCurrentStep = 0
    let needsSupportCount = 0
    let completedCount = 0

    if (!input.isTeacher) {
      const own = list.find((p) => p.user_id === input.viewerUserId)
      if (own) {
        studentCompleted = Boolean(own.completed_at) || Number(own.completed_runs ?? 0) > 0
        studentCurrentStep = Number(own.current_step ?? 0)
      }
    } else {
      for (const p of list) {
        const completed = Boolean(p.completed_at) || Number(p.completed_runs ?? 0) > 0
        const started = Number(p.current_step ?? 0) > 0 || Number(p.first_try_total ?? 0) > 0
        const status = classifyStudentMastery({
          completed,
          started,
          firstTryCorrect: Number(p.first_try_correct ?? 0),
          firstTryTotal: Number(p.first_try_total ?? 0),
          maxTriesOnStep: maxTryMap.get(`${p.assignment_id}:${p.user_id}`) ?? 0,
        })
        if (status === 'mastered') completedCount += 1
        else if (status === 'needs_support') {
          completedCount += 1
          needsSupportCount += 1
        }
      }
    }

    const assignKey = `${row.subject_id}:${row.teacher_id}:${row.curriculum_id}:${lessonNo}`
    return {
      subjectId: row.subject_id,
      teacherId: row.teacher_id,
      curriculumId: row.curriculum_id,
      lessonNo,
      title: String(row.lesson_title ?? '').trim(),
      topic: String(row.topic ?? '').trim(),
      hasPublishedPath: Boolean(active),
      hasDraftPersonalPath: Boolean(personalDraft),
      teacherReviewed: Boolean(teacherReviewedByKey.get(assignKey)),
      stepCount: active?.step_count ?? personalDraft?.step_count ?? 0,
      studentCompleted,
      studentCurrentStep,
      needsSupportCount,
      completedCount,
      totalStudents,
      dueAt: dueAtByKey.get(assignKey) ?? null,
    }
  })
}
