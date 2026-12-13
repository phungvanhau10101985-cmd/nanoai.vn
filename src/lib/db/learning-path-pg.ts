import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import { parseAndNormalizeLearningPath, type LearningPathJson } from '@/lib/learning/path-schema'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type StoredLearningPathRow = {
  id: string
  curriculumId: string
  lessonNo: number
  mode: 'shared' | 'personal'
  userId: string | null
  status: 'draft' | 'published'
  pathJson: LearningPathJson
  sourceHash: string | null
  version: number
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

type RawPathRow = {
  id: string
  curriculum_id: string
  lesson_no: number
  mode: string
  user_id: string | null
  status: string
  path_json: unknown
  source_hash: string | null
  version: number
  created_by: string | null
  created_at: string
  updated_at: string
}

function mapPathRow(row: RawPathRow | null): StoredLearningPathRow | null {
  if (!row) return null
  const parsed = parseAndNormalizeLearningPath(row.path_json)
  if (!parsed) return null
  return {
    id: row.id,
    curriculumId: row.curriculum_id,
    lessonNo: Number(row.lesson_no),
    mode: row.mode === 'personal' ? 'personal' : 'shared',
    userId: row.user_id,
    status: row.status === 'draft' ? 'draft' : 'published',
    pathJson: parsed,
    sourceHash: row.source_hash,
    version: Number(row.version ?? 1),
    createdBy: row.created_by,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  }
}

export async function fetchLearningPathByIdPg(pathId: string): Promise<StoredLearningPathRow | null> {
  if (!isPgConfigured() || !UUID_RE.test(pathId)) return null
  const row = await pgQueryOne<RawPathRow>(
    `select id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
            path_json, source_hash, version, created_by::text, created_at::text, updated_at::text
     from public.lesson_learning_paths
     where id = $1::uuid
     limit 1`,
    [pathId]
  )
  return mapPathRow(row)
}

/** Tra cứu cache dùng chung theo `source_hash` để tái sử dụng chéo giữa các giáo trình có slide giống hệt nhau. */
export async function fetchPublishedSharedPathBySourceHashPg(
  sourceHash: string
): Promise<StoredLearningPathRow | null> {
  const hash = sourceHash.trim()
  if (!isPgConfigured() || hash.length < 12) return null
  const row = await pgQueryOne<RawPathRow>(
    `select id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
            path_json, source_hash, version, created_by::text, created_at::text, updated_at::text
     from public.lesson_learning_paths
     where mode = 'shared'
       and user_id is null
       and status = 'published'
       and source_hash = $1
     order by updated_at desc
     limit 1`,
    [hash]
  )
  return mapPathRow(row)
}

export type StepIssueReportRow = {
  id: string
  stepId: string
  note: string
  status: 'open' | 'resolved'
  createdAt: string
}

export async function listOpenStepReportsForPathPg(pathId: string): Promise<StepIssueReportRow[]> {
  if (!isPgConfigured() || !UUID_RE.test(pathId)) return []
  const rows = await pgQuery<{
    id: string
    step_id: string
    note: string
    status: string
    created_at: string
  }>(
    `select id::text, step_id, note, status, created_at::text
     from public.learning_step_reports
     where path_id = $1::uuid and status = 'open'
     order by created_at desc
     limit 30`,
    [pathId]
  )
  return rows.map((r) => ({
    id: r.id,
    stepId: r.step_id,
    note: String(r.note ?? ''),
    status: r.status === 'resolved' ? 'resolved' : 'open',
    createdAt: String(r.created_at ?? ''),
  }))
}

export async function insertLearningStepReportPg(input: {
  classId?: string | null
  pathId: string
  stepId: string
  reporterUserId: string
  note: string
}): Promise<{ ok: boolean }> {
  if (!isPgConfigured() || !UUID_RE.test(input.pathId) || !UUID_RE.test(input.reporterUserId)) {
    return { ok: false }
  }
  const classId = input.classId && UUID_RE.test(input.classId) ? input.classId : null
  await pgQuery(
    `insert into public.learning_step_reports (class_id, path_id, step_id, reporter_user_id, note)
     values ($1::uuid, $2::uuid, $3, $4::uuid, $5)`,
    [classId, input.pathId, input.stepId.trim().slice(0, 80), input.reporterUserId, input.note.trim().slice(0, 500)]
  )
  return { ok: true }
}

export async function resolveOpenReportsForPathPg(pathId: string): Promise<void> {
  if (!isPgConfigured() || !UUID_RE.test(pathId)) return
  await pgQuery(
    `update public.learning_step_reports
     set status = 'resolved', resolved_at = timezone('utc'::text, now())
     where path_id = $1::uuid and status = 'open'`,
    [pathId]
  )
}

export async function fetchLearningPathForTeacherPg(
  curriculumId: string,
  lessonNo: number,
  teacherId: string
): Promise<{
  active: StoredLearningPathRow | null
  shared: StoredLearningPathRow | null
  personal: StoredLearningPathRow | null
}> {
  if (!isPgConfigured() || !UUID_RE.test(curriculumId) || !UUID_RE.test(teacherId)) {
    return { active: null, shared: null, personal: null }
  }
  const lesson = Math.floor(lessonNo)
  const rows = await pgQuery<RawPathRow>(
    `select id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
            path_json, source_hash, version, created_by::text, created_at::text, updated_at::text
     from public.lesson_learning_paths
     where curriculum_id = $1::uuid
       and lesson_no = $2::int
       and (
         (mode = 'personal' and user_id = $3::uuid)
         or (mode = 'shared' and user_id is null)
       )`,
    [curriculumId, lesson, teacherId]
  )
  let shared: StoredLearningPathRow | null = null
  let personal: StoredLearningPathRow | null = null
  for (const r of rows) {
    const mapped = mapPathRow(r)
    if (!mapped) continue
    if (mapped.mode === 'personal') personal = mapped
    else shared = mapped
  }
  return {
    active: personal ?? shared,
    shared,
    personal,
  }
}

export async function fetchPublishedLearningPathPg(
  curriculumId: string,
  lessonNo: number,
  teacherId: string
): Promise<StoredLearningPathRow | null> {
  if (!isPgConfigured() || !UUID_RE.test(curriculumId)) return null
  const lesson = Math.floor(lessonNo)
  if (UUID_RE.test(teacherId)) {
    const personal = await pgQueryOne<RawPathRow>(
      `select id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
              path_json, source_hash, version, created_by::text, created_at::text, updated_at::text
       from public.lesson_learning_paths
       where curriculum_id = $1::uuid
         and lesson_no = $2::int
         and mode = 'personal'
         and user_id = $3::uuid
         and status = 'published'
       limit 1`,
      [curriculumId, lesson, teacherId]
    )
    const mappedPersonal = mapPathRow(personal)
    if (mappedPersonal) return mappedPersonal
  }
  const shared = await pgQueryOne<RawPathRow>(
    `select id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
            path_json, source_hash, version, created_by::text, created_at::text, updated_at::text
     from public.lesson_learning_paths
     where curriculum_id = $1::uuid
       and lesson_no = $2::int
       and mode = 'shared'
       and user_id is null
       and status = 'published'
     limit 1`,
    [curriculumId, lesson]
  )
  return mapPathRow(shared)
}

export async function upsertSharedLearningPathPg(input: {
  curriculumId: string
  lessonNo: number
  pathJson: LearningPathJson
  sourceHash: string | null
  createdBy: string
  status?: 'draft' | 'published'
}): Promise<StoredLearningPathRow | null> {
  if (!isPgConfigured() || !UUID_RE.test(input.curriculumId) || !UUID_RE.test(input.createdBy)) {
    return null
  }
  const lesson = Math.floor(input.lessonNo)
  const status = input.status ?? 'published'
  const existing = await pgQueryOne<{ id: string }>(
    `select id::text
     from public.lesson_learning_paths
     where curriculum_id = $1::uuid and lesson_no = $2::int and mode = 'shared' and user_id is null
     limit 1`,
    [input.curriculumId, lesson]
  )
  if (existing) {
    const updated = await pgQueryOne<RawPathRow>(
      `update public.lesson_learning_paths
       set path_json = $2::jsonb,
           source_hash = $3,
           status = $4,
           version = version + 1,
           updated_at = timezone('utc'::text, now())
       where id = $1::uuid
       returning id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
                 path_json, source_hash, version, created_by::text, created_at::text, updated_at::text`,
      [existing.id, JSON.stringify(input.pathJson), input.sourceHash, status]
    )
    return mapPathRow(updated)
  }
  const inserted = await pgQueryOne<RawPathRow>(
    `insert into public.lesson_learning_paths
       (curriculum_id, lesson_no, mode, user_id, status, path_json, source_hash, created_by)
     values ($1::uuid, $2::int, 'shared', null, $3, $4::jsonb, $5, $6::uuid)
     returning id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
               path_json, source_hash, version, created_by::text, created_at::text, updated_at::text`,
    [input.curriculumId, lesson, status, JSON.stringify(input.pathJson), input.sourceHash, input.createdBy]
  )
  return mapPathRow(inserted)
}

export async function upsertPersonalLearningPathPg(input: {
  curriculumId: string
  lessonNo: number
  userId: string
  pathJson: LearningPathJson
  sourceHash: string | null
  status: 'draft' | 'published'
}): Promise<StoredLearningPathRow | null> {
  if (!isPgConfigured() || !UUID_RE.test(input.curriculumId) || !UUID_RE.test(input.userId)) {
    return null
  }
  const lesson = Math.floor(input.lessonNo)
  const existing = await pgQueryOne<{ id: string }>(
    `select id::text
     from public.lesson_learning_paths
     where curriculum_id = $1::uuid and lesson_no = $2::int and mode = 'personal' and user_id = $3::uuid
     limit 1`,
    [input.curriculumId, lesson, input.userId]
  )
  if (existing) {
    const updated = await pgQueryOne<RawPathRow>(
      `update public.lesson_learning_paths
       set path_json = $2::jsonb,
           source_hash = coalesce($3, source_hash),
           status = $4,
           version = version + 1,
           updated_at = timezone('utc'::text, now())
       where id = $1::uuid
       returning id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
                 path_json, source_hash, version, created_by::text, created_at::text, updated_at::text`,
      [existing.id, JSON.stringify(input.pathJson), input.sourceHash, input.status]
    )
    return mapPathRow(updated)
  }
  const inserted = await pgQueryOne<RawPathRow>(
    `insert into public.lesson_learning_paths
       (curriculum_id, lesson_no, mode, user_id, status, path_json, source_hash, created_by)
     values ($1::uuid, $2::int, 'personal', $3::uuid, $4, $5::jsonb, $6, $3::uuid)
     returning id::text, curriculum_id::text, lesson_no, mode, user_id::text, status,
               path_json, source_hash, version, created_by::text, created_at::text, updated_at::text`,
    [input.curriculumId, lesson, input.userId, input.status, JSON.stringify(input.pathJson), input.sourceHash]
  )
  return mapPathRow(inserted)
}

export type ClassLearningAssignmentRow = {
  id: string
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
  kind: 'review' | 'preview'
  pathId: string | null
  openAt: string
  dueAt: string | null
  teacherReviewedAt?: string | null
}

let reviewColReadyPromise: Promise<boolean> | null = null

/** Đảm bảo cột `teacher_reviewed_at` tồn tại (tự nâng cấp schema idempotent). */
export async function ensureClassLearningAssignmentReviewColPg(): Promise<boolean> {
  if (!isPgConfigured()) return false
  if (!reviewColReadyPromise) {
    reviewColReadyPromise = pgQuery(
      `alter table public.class_learning_assignments
         add column if not exists teacher_reviewed_at timestamptz`
    )
      .then(() => true)
      .catch((err) => {
        console.error('[learning-path-pg] ensure teacher_reviewed_at col', err)
        reviewColReadyPromise = null
        return false
      })
  }
  return reviewColReadyPromise
}

/** Đánh dấu giáo viên đã duyệt bài ôn cho các lớp đã gắn dạy tiết này. */
export async function markClassLearningAssignmentReviewedPg(input: {
  teacherId: string
  curriculumId: string
  lessonNo: number
  pathId?: string | null
}): Promise<boolean> {
  if (
    !isPgConfigured() ||
    !UUID_RE.test(input.teacherId) ||
    !UUID_RE.test(input.curriculumId)
  ) {
    return false
  }
  const ready = await ensureClassLearningAssignmentReviewColPg()
  if (!ready) return false
  const lesson = Math.floor(input.lessonNo)
  const resolvedPathId = input.pathId && UUID_RE.test(input.pathId) ? input.pathId : null
  try {
    await pgQuery(
      `update public.class_learning_assignments
          set teacher_reviewed_at = now(),
              path_id = coalesce($4::uuid, path_id)
        where teacher_id = $1::uuid
          and curriculum_id = $2::uuid
          and lesson_no = $3::int
          and kind = 'review'`,
      [input.teacherId, input.curriculumId, lesson, resolvedPathId]
    )
    return true
  } catch (err) {
    console.error('[learning-path-pg] markClassLearningAssignmentReviewedPg', err)
    return false
  }
}

/**
 * Đảm bảo có bản ghi bài ôn (`kind = 'review'`) cho tiết đã gắn vào lớp.
 * Tự gắn vào `path_id` đã xuất bản nếu có.
 */
export async function ensureReviewAssignmentForTaughtLessonPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
  pathId?: string | null
}): Promise<ClassLearningAssignmentRow | null> {
  if (
    !isPgConfigured() ||
    !UUID_RE.test(input.classId) ||
    !UUID_RE.test(input.teacherId) ||
    !UUID_RE.test(input.curriculumId)
  ) {
    return null
  }
  await ensureClassLearningAssignmentReviewColPg()
  const lesson = Math.floor(input.lessonNo)
  let resolvedPathId = input.pathId ?? null
  if (!resolvedPathId) {
    const published = await fetchPublishedLearningPathPg(input.curriculumId, lesson, input.teacherId)
    resolvedPathId = published?.id ?? null
  }
  const row = await pgQueryOne<{
    id: string
    class_id: string
    teacher_id: string
    subject_id: string
    curriculum_id: string
    lesson_no: number
    kind: string
    path_id: string | null
    open_at: string
    due_at: string | null
    teacher_reviewed_at: string | null
  }>(
    `insert into public.class_learning_assignments
       (class_id, teacher_id, subject_id, curriculum_id, lesson_no, kind, path_id)
     values ($1::uuid, $2::uuid, $3, $4::uuid, $5::int, 'review', $6::uuid)
     on conflict (class_id, teacher_id, subject_id, curriculum_id, lesson_no, kind)
     do update set path_id = coalesce(excluded.path_id, public.class_learning_assignments.path_id)
     returning id::text, class_id::text, teacher_id::text, subject_id,
               curriculum_id::text, lesson_no, kind, path_id::text, open_at::text, due_at::text,
               teacher_reviewed_at::text`,
    [input.classId, input.teacherId, input.subjectId.trim(), input.curriculumId, lesson, resolvedPathId]
  )
  if (!row) return null
  return {
    id: row.id,
    classId: row.class_id,
    teacherId: row.teacher_id,
    subjectId: row.subject_id,
    curriculumId: row.curriculum_id,
    lessonNo: Number(row.lesson_no),
    kind: row.kind === 'preview' ? 'preview' : 'review',
    pathId: row.path_id,
    openAt: String(row.open_at ?? ''),
    dueAt: row.due_at ? String(row.due_at) : null,
    teacherReviewedAt: row.teacher_reviewed_at ? String(row.teacher_reviewed_at) : null,
  }
}

export type LessonReviewPathSummary = {
  curriculumId: string
  lessonNo: number
  hasPublishedPath: boolean
  hasDraftPersonalPath: boolean
  stepCount: number
  assignmentId: string | null
  studentStars: number
  studentBestStars: number
  studentCompleted: boolean
  studentCurrentStep: number
}

/**
 * Lấy trạng thái lộ trình ôn tập + tiến độ học sinh cho danh sách tiết đã dạy trong lớp.
 */
export async function listClassReviewPathStatusPg(input: {
  classId: string
  teacherId: string
  subjectId: string
  viewerUserId: string
  lessons: Array<{ curriculumId: string; lessonNo: number }>
}): Promise<Record<string, LessonReviewPathSummary>> {
  const out: Record<string, LessonReviewPathSummary> = {}
  if (!isPgConfigured() || input.lessons.length === 0) return out
  if (!UUID_RE.test(input.classId) || !UUID_RE.test(input.teacherId)) return out

  const curriculumIds = Array.from(
    new Set(input.lessons.map((l) => l.curriculumId).filter((id) => UUID_RE.test(id)))
  )
  if (curriculumIds.length === 0) return out

  const pathRows = await pgQuery<{
    curriculum_id: string
    lesson_no: number
    mode: string
    status: string
    step_count: number
  }>(
    `select curriculum_id::text,
            lesson_no,
            mode,
            status,
            coalesce(jsonb_array_length(path_json->'steps'), 0)::int as step_count
     from public.lesson_learning_paths
     where curriculum_id = any($1::uuid[])
       and (
         (mode = 'personal' and user_id = $2::uuid)
         or (mode = 'shared' and user_id is null)
       )`,
    [curriculumIds, input.teacherId]
  )

  const assignRows = await pgQuery<{
    id: string
    curriculum_id: string
    lesson_no: number
    stars: number | null
    best_stars: number | null
    completed_at: string | null
    current_step: number | null
  }>(
    `select a.id::text,
            a.curriculum_id::text,
            a.lesson_no,
            p.stars,
            p.best_stars,
            p.completed_at::text,
            p.current_step
     from public.class_learning_assignments a
     left join public.learning_progress p
       on p.assignment_id = a.id and p.user_id = $4::uuid
     where a.class_id = $1::uuid
       and a.teacher_id = $2::uuid
       and a.subject_id = $3
       and a.kind = 'review'
       and a.curriculum_id = any($5::uuid[])`,
    [input.classId, input.teacherId, input.subjectId.trim(), input.viewerUserId, curriculumIds]
  )

  const assignByKey = new Map<string, (typeof assignRows)[number]>()
  for (const a of assignRows) {
    assignByKey.set(`${a.curriculum_id}:${a.lesson_no}`, a)
  }

  for (const lesson of input.lessons) {
    const key = `${lesson.curriculumId}:${lesson.lessonNo}`
    const matchingPaths = pathRows.filter(
      (r) => r.curriculum_id === lesson.curriculumId && Number(r.lesson_no) === lesson.lessonNo
    )
    const personalPublished = matchingPaths.find((r) => r.mode === 'personal' && r.status === 'published')
    const sharedPublished = matchingPaths.find((r) => r.mode === 'shared' && r.status === 'published')
    const personalDraft = matchingPaths.find((r) => r.mode === 'personal' && r.status === 'draft')
    const activePublished = personalPublished ?? sharedPublished
    const assign = assignByKey.get(key)

    out[key] = {
      curriculumId: lesson.curriculumId,
      lessonNo: lesson.lessonNo,
      hasPublishedPath: Boolean(activePublished),
      hasDraftPersonalPath: Boolean(personalDraft),
      stepCount: activePublished?.step_count ?? personalDraft?.step_count ?? 0,
      assignmentId: assign?.id ?? null,
      studentStars: Number(assign?.stars ?? 0),
      studentBestStars: Number(assign?.best_stars ?? 0),
      studentCompleted: Boolean(assign?.completed_at),
      studentCurrentStep: Number(assign?.current_step ?? 0),
    }
  }
  return out
}
