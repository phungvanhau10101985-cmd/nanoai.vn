import { revalidatePath } from 'next/cache'
import {
  equivalentGradeLevelIds,
  inferGradeLevelIdFromClassName,
} from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { equivalentSubjectIds } from '@/lib/lop/class-subject'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import {
  deleteExamSessionByIdPg,
  examSessionCodeTakenPg,
  existsExamDuplicateAttachPg,
  fetchExamQuestionsForAttachCopyPg,
  insertExamQuestionsBulkAttachPg,
  insertExamSessionAttachPg,
  insertExamSessionAttachWithoutLineagePg,
} from '@/lib/db/exam-session-admin-pg'
import { syncTeacherSubjectCurriculaIntoClass } from '@/lib/db/class-teacher-curricula-pg'
import { notifyClassStudentsOfAssignment } from '@/lib/lop/notify-class-assignment'
import { tutoringClassFeatureBlock } from '@/lib/db/tutoring-package-pg'

const ALLOWED_EXAM_TYPES = new Set(['15ph', '1tiet', 'hocky', 'totnghiep'])

let hiddenLineagesTableReadyPromise: Promise<boolean> | null = null

export type AutoAttachedClassSummary = {
  classId: string
  className: string
  schoolId: string | null
  code: string
  sessionId: string
}

export type CachedExamTemplateCandidate = {
  id: string
  lineageRootId: string
  teacherId: string | null
  title: string
  examType: string
  subjectId: string
  gradeLevelId: string
  durationMinutes: number
  minutesPerQuestion: number
  config: Record<string, unknown>
  practiceHomework: boolean
}

export function normalizeExamLineageRootId(id: string, lineageRootId?: string | null): string {
  const root = String(lineageRootId ?? '').trim()
  return root || String(id ?? '').trim()
}

export function selectSyncableExamTemplates(params: {
  candidates: CachedExamTemplateCandidate[]
  existingLineageIds: ReadonlySet<string>
  hiddenLineageIds: ReadonlySet<string>
  teacherId: string
  maxPerKind?: number
}): CachedExamTemplateCandidate[] {
  const maxPerKind = Math.max(1, params.maxPerKind ?? 25)
  const seenLineage = new Set<string>()
  const ownExams: CachedExamTemplateCandidate[] = []
  const sharedExams: CachedExamTemplateCandidate[] = []
  const ownHomeworks: CachedExamTemplateCandidate[] = []
  const sharedHomeworks: CachedExamTemplateCandidate[] = []

  for (const c of params.candidates) {
    const lineage = normalizeExamLineageRootId(c.id, c.lineageRootId)
    if (!lineage || seenLineage.has(lineage)) continue
    if (params.existingLineageIds.has(lineage) || params.hiddenLineageIds.has(lineage)) continue
    seenLineage.add(lineage)
    const isOwn = Boolean(c.teacherId && c.teacherId === params.teacherId)
    if (c.practiceHomework) {
      if (isOwn) ownHomeworks.push({ ...c, lineageRootId: lineage })
      else sharedHomeworks.push({ ...c, lineageRootId: lineage })
    } else {
      if (isOwn) ownExams.push({ ...c, lineageRootId: lineage })
      else sharedExams.push({ ...c, lineageRootId: lineage })
    }
  }

  return [
    ...ownExams,
    ...sharedExams,
  ]
    .slice(0, maxPerKind)
    .concat([...ownHomeworks, ...sharedHomeworks].slice(0, maxPerKind))
}

function generateExamCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return code
}

async function allocateUniqueExamCodePg(): Promise<string | null> {
  for (let attempt = 0; attempt < 25; attempt++) {
    const code = generateExamCode()
    const taken = await examSessionCodeTakenPg(code)
    if (taken === null) return null
    if (!taken) return code
  }
  return null
}

function numOr(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

export async function ensureClassHiddenExamLineagesTablePg(): Promise<boolean> {
  if (!isPgConfigured()) return false
  if (!hiddenLineagesTableReadyPromise) {
    hiddenLineagesTableReadyPromise = pgQuery(
      `create table if not exists public.class_hidden_exam_lineages (
         class_id uuid not null,
         teacher_id uuid not null,
         lineage_root_id uuid not null,
         hidden_at timestamptz not null default now(),
         primary key (class_id, teacher_id, lineage_root_id)
       )`
    )
      .then(() => true)
      .catch((err) => {
        console.error('[subject-grade-auto-sync] ensure hidden table', err)
        hiddenLineagesTableReadyPromise = null
        return false
      })
  }
  return hiddenLineagesTableReadyPromise
}

/** Ghi nhận GV đã chủ động xóa đề/bài tập khỏi lớp này để lần tự đồng bộ sau không tự thêm lại. */
export async function recordHiddenExamLineageForClassPg(params: {
  classId: string
  teacherId: string
  lineageRootId: string
}): Promise<void> {
  if (!isPgConfigured()) return
  const classId = params.classId.trim()
  const teacherId = params.teacherId.trim()
  const lineageRootId = params.lineageRootId.trim()
  if (!classId || !teacherId || !lineageRootId) return
  try {
    const ready = await ensureClassHiddenExamLineagesTablePg()
    if (!ready) return
    await pgQuery(
      `insert into public.class_hidden_exam_lineages (class_id, teacher_id, lineage_root_id)
       values ($1::uuid, $2::uuid, $3::uuid)
       on conflict (class_id, teacher_id, lineage_root_id) do nothing`,
      [classId, teacherId, lineageRootId]
    )
  } catch (err) {
    console.error('[subject-grade-auto-sync] recordHiddenExamLineageForClassPg', err)
  }
}

export async function listTeacherMatchingClassesForSubjectGradePg(params: {
  teacherId: string
  subjectId: string
  gradeLevelId: string
}): Promise<
  Array<{
    classId: string
    className: string
    schoolId: string | null
    classKind: 'school' | 'tutoring'
    subjectId: string
  }>
> {
  if (!isPgConfigured()) return []
  const teacherId = params.teacherId.trim()
  const subjectIds = equivalentSubjectIds(params.subjectId)
  const gradeIds = equivalentGradeLevelIds(params.gradeLevelId)
  if (!teacherId || subjectIds.length === 0 || gradeIds.length === 0) return []
  try {
    const rows = await pgQuery<{
      class_id: string
      class_name: string | null
      school_id: string | null
      class_kind: string | null
      subject_id: string
      grade_level_id: string | null
    }>(
      `select distinct on (c.id)
              c.id::text as class_id,
              c.name as class_name,
              c.school_id::text as school_id,
              coalesce(c.class_kind, 'school') as class_kind,
              cs.subject_id,
              c.grade_level_id
       from public.class_subjects cs
       join public.classes c on c.id = cs.class_id
       where cs.teacher_id = $1::uuid
         and cs.subject_id = any($2::text[])
         and c.dissolved_at is null
       order by c.id, cs.created_at asc
       limit 80`,
      [teacherId, subjectIds]
    )
    const gradeSet = new Set(gradeIds)
    const matched: Array<{
      classId: string
      className: string
      schoolId: string | null
      classKind: 'school' | 'tutoring'
      subjectId: string
    }> = []
    for (const row of rows) {
      const effectiveGrade =
        String(row.grade_level_id ?? '').trim() ||
        inferGradeLevelIdFromClassName(String(row.class_name ?? ''))
      if (!effectiveGrade || !gradeSet.has(effectiveGrade)) continue
      const block = await tutoringClassFeatureBlock(row.class_id)
      if (block === 'grace' || block === 'dissolved') continue
      matched.push({
        classId: row.class_id,
        className: String(row.class_name ?? '').trim() || row.class_id,
        schoolId: row.class_kind === 'tutoring' ? null : row.school_id ? String(row.school_id) : null,
        classKind: row.class_kind === 'tutoring' ? 'tutoring' : 'school',
        subjectId: String(row.subject_id ?? params.subjectId).trim() || params.subjectId,
      })
    }
    return matched
  } catch (err) {
    console.error('[subject-grade-auto-sync] listTeacherMatchingClassesForSubjectGradePg', err)
    return []
  }
}

async function cloneExamSessionIntoClassPg(params: {
  sourceSessionId: string
  lineageRootId: string
  teacherId: string
  classId: string
  className: string
  schoolId: string | null
  title: string
  examType: string
  subjectId: string
  gradeLevelId: string
  durationMinutes: number
  minutesPerQuestion: number
  config: Record<string, unknown>
  practiceHomework: boolean
  questions: Record<string, unknown>[]
  notifyStudents: boolean
}): Promise<AutoAttachedClassSummary | null> {
  const dup = await existsExamDuplicateAttachPg({
    teacherId: params.teacherId,
    classId: params.classId,
    lineageRootId: params.lineageRootId,
  })
  if (dup !== false) return null

  const code = await allocateUniqueExamCodePg()
  if (!code) return null

  const rawType = String(params.examType || '15ph')
  const examType = ALLOWED_EXAM_TYPES.has(rawType) ? rawType : '15ph'
  const nextConfig: Record<string, unknown> = {
    ...params.config,
    classId: params.classId,
    schoolId: params.schoolId,
    autoSyncedFromSessionId: params.sourceSessionId,
    autoSyncedPending: !params.notifyStudents,
  }
  const baseParams = {
    code,
    teacherId: params.teacherId,
    title: params.title.slice(0, 500),
    examType,
    subjectId: params.subjectId.slice(0, 200),
    gradeLevelId: params.gradeLevelId.slice(0, 200),
    classId: params.classId,
    schoolId: params.schoolId,
    durationMinutes: Math.max(1, Math.round(numOr(params.durationMinutes, 15))),
    minutesPerQuestion: Math.max(0.1, Math.round(numOr(params.minutesPerQuestion, 1) * 10) / 10),
    config: nextConfig,
    practiceHomework: params.practiceHomework,
  }

  const firstIns = await insertExamSessionAttachPg({
    ...baseParams,
    lineageRootId: params.lineageRootId,
  })
  let newSessionId: string | null = null
  if (firstIns && 'id' in firstIns && firstIns.id) newSessionId = firstIns.id
  else if (firstIns && 'retryWithoutLineage' in firstIns && firstIns.retryWithoutLineage) {
    const second = await insertExamSessionAttachWithoutLineagePg(baseParams)
    newSessionId = second?.id ?? null
  }
  if (!newSessionId) return null

  const copied = await insertExamQuestionsBulkAttachPg(newSessionId, params.questions)
  if (copied !== true) {
    await deleteExamSessionByIdPg(newSessionId)
    return null
  }

  try {
    revalidatePath(`/lop/${params.classId}`)
  } catch {
    /* ignore outside request scope */
  }

  if (params.notifyStudents) {
    await notifyClassStudentsOfAssignment({
      classId: params.classId,
      teacherUserId: params.teacherId,
      sessionId: newSessionId,
      title: baseParams.title,
      code,
      homework: params.practiceHomework,
    }).catch((err) => console.warn('[subject-grade-auto-sync] notify students', err))
  }

  return {
    classId: params.classId,
    className: params.className,
    schoolId: params.schoolId,
    code,
    sessionId: newSessionId,
  }
}

/**
 * Sau khi giáo viên tạo mới (hoặc áp dụng mẫu) 1 bài thi / bài tập về nhà:
 * tự động nhân bản và gắn sang TẤT CẢ các lớp khác cùng môn & khối của giáo viên đó
 * (mỗi lớp có mã riêng và điểm/bài làm học sinh tách biệt hoàn toàn, cùng `exam_lineage_root_id`).
 */
export async function fanOutExamSessionToMatchingClassesPg(params: {
  sourceSessionId: string
  lineageRootId: string
  teacherId: string
  subjectId: string
  gradeLevelId: string
  title: string
  examType: string
  durationMinutes: number
  minutesPerQuestion: number
  config: Record<string, unknown>
  practiceHomework: boolean
  excludeClassId?: string | null
  notifyStudents?: boolean
}): Promise<AutoAttachedClassSummary[]> {
  if (!isPgConfigured()) return []
  const matchingClasses = await listTeacherMatchingClassesForSubjectGradePg({
    teacherId: params.teacherId,
    subjectId: params.subjectId,
    gradeLevelId: params.gradeLevelId,
  })
  const targets = matchingClasses.filter((c) => c.classId !== (params.excludeClassId ?? ''))
  if (targets.length === 0) return []

  const questions = await fetchExamQuestionsForAttachCopyPg(params.sourceSessionId)
  if (!questions || questions.length === 0) return []

  const readyHidden = await ensureClassHiddenExamLineagesTablePg()
  const hiddenClassIds = new Set<string>()
  if (readyHidden) {
    const hiddenRows = await pgQuery<{ class_id: string }>(
      `select class_id::text
       from public.class_hidden_exam_lineages
       where teacher_id = $1::uuid
         and lineage_root_id = $2::uuid`,
      [params.teacherId, params.lineageRootId]
    ).catch(() => [])
    for (const r of hiddenRows) hiddenClassIds.add(r.class_id)
  }

  const attached: AutoAttachedClassSummary[] = []
  for (const target of targets) {
    if (hiddenClassIds.has(target.classId)) continue
    const res = await cloneExamSessionIntoClassPg({
      sourceSessionId: params.sourceSessionId,
      lineageRootId: params.lineageRootId,
      teacherId: params.teacherId,
      classId: target.classId,
      className: target.className,
      schoolId: target.schoolId,
      title: params.title,
      examType: params.examType,
      subjectId: target.subjectId,
      gradeLevelId: params.gradeLevelId,
      durationMinutes: params.durationMinutes,
      minutesPerQuestion: params.minutesPerQuestion,
      config: params.config,
      practiceHomework: params.practiceHomework,
      questions,
      notifyStudents: Boolean(params.notifyStudents),
    })
    if (res) attached.push(res)
  }
  return attached
}

/**
 * Tự động đồng bộ mọi Bài thi & Bài tập về nhà đã lưu cache DB (từ chính giáo viên đó
 * và từ kho dùng chung của các giáo viên khác) cùng môn & khối vào lớp học.
 * Không gửi thông báo hàng loạt khi đồng bộ kho cũ để tránh làm phiền học sinh.
 */
export async function syncCachedExamsAndHomeworksIntoClassPg(params: {
  classId: string
  teacherId: string
  subjectId: string
  gradeLevelId: string
  maxPerKind?: number
}): Promise<{ attachedExams: number; attachedHomeworks: number }> {
  if (!isPgConfigured()) return { attachedExams: 0, attachedHomeworks: 0 }
  const classId = params.classId.trim()
  const teacherId = params.teacherId.trim()
  const subjectId = params.subjectId.trim()
  const subjectIds = equivalentSubjectIds(subjectId)
  const gradeIds = equivalentGradeLevelIds(params.gradeLevelId)
  if (!classId || !teacherId || subjectIds.length === 0 || gradeIds.length === 0) {
    return { attachedExams: 0, attachedHomeworks: 0 }
  }

  try {
    const block = await tutoringClassFeatureBlock(classId)
    if (block === 'grace' || block === 'dissolved') {
      return { attachedExams: 0, attachedHomeworks: 0 }
    }

    const clsRow = await pgQueryOne<{
      id: string
      name: string | null
      school_id: string | null
      class_kind: string | null
    }>(
      `select id::text, name, school_id::text, coalesce(class_kind, 'school') as class_kind
       from public.classes
       where id = $1::uuid and dissolved_at is null
       limit 1`,
      [classId]
    )
    if (!clsRow) return { attachedExams: 0, attachedHomeworks: 0 }
    const className = String(clsRow.name ?? '').trim() || classId
    const schoolId = clsRow.class_kind === 'tutoring' ? null : clsRow.school_id ? String(clsRow.school_id) : null

    const readyHidden = await ensureClassHiddenExamLineagesTablePg()

    const [candidateRows, existingRows, hiddenRows] = await Promise.all([
      pgQuery<{
        id: string
        lineage_root_id: string
        teacher_id: string | null
        title: string | null
        exam_type: string | null
        subject_id: string | null
        grade_level_id: string | null
        duration_minutes: number | null
        minutes_per_question: number | string | null
        config: unknown
        is_practice_homework: boolean | null
      }>(
        `select distinct on (coalesce(s.exam_lineage_root_id, s.id))
                s.id::text,
                coalesce(s.exam_lineage_root_id, s.id)::text as lineage_root_id,
                s.teacher_id::text,
                s.title,
                s.exam_type,
                s.subject_id,
                s.grade_level_id,
                s.duration_minutes,
                s.minutes_per_question,
                s.config,
                coalesce(s.is_practice_homework, false) as is_practice_homework
         from public.exam_sessions s
         where s.subject_id = any($1::text[])
           and s.grade_level_id = any($2::text[])
           and s.status = 'active'
           and exists (select 1 from public.exam_questions q where q.session_id = s.id)
         order by coalesce(s.exam_lineage_root_id, s.id),
                  case when s.teacher_id = $3::uuid then 0 else 1 end,
                  s.created_at asc
         limit 120`,
        [subjectIds, gradeIds, teacherId]
      ),
      pgQuery<{ lineage_root_id: string }>(
        `select coalesce(exam_lineage_root_id, id)::text as lineage_root_id
         from public.exam_sessions
         where class_id = $1::uuid
           and teacher_id = $2::uuid`,
        [classId, teacherId]
      ),
      readyHidden
        ? pgQuery<{ lineage_root_id: string }>(
            `select lineage_root_id::text
             from public.class_hidden_exam_lineages
             where class_id = $1::uuid
               and teacher_id = $2::uuid`,
            [classId, teacherId]
          ).catch(() => [])
        : Promise.resolve([]),
    ])

    const existingLineageIds = new Set(existingRows.map((r) => r.lineage_root_id))
    const hiddenLineageIds = new Set(hiddenRows.map((r) => r.lineage_root_id))

    const candidates: CachedExamTemplateCandidate[] = candidateRows.map((row) => ({
      id: row.id,
      lineageRootId: row.lineage_root_id,
      teacherId: row.teacher_id,
      title: String(row.title ?? '').trim() || (row.is_practice_homework ? 'Bài tập về nhà' : 'Bài thi'),
      examType: String(row.exam_type ?? '15ph'),
      subjectId: String(row.subject_id ?? subjectId),
      gradeLevelId: String(row.grade_level_id ?? params.gradeLevelId),
      durationMinutes: Math.max(1, Math.round(numOr(row.duration_minutes, 15))),
      minutesPerQuestion: Math.max(0.1, Math.round(numOr(row.minutes_per_question, 1) * 10) / 10),
      config:
        row.config && typeof row.config === 'object' && !Array.isArray(row.config)
          ? (row.config as Record<string, unknown>)
          : {},
      practiceHomework: Boolean(row.is_practice_homework),
    }))

    const toSync = selectSyncableExamTemplates({
      candidates,
      existingLineageIds,
      hiddenLineageIds,
      teacherId,
      maxPerKind: params.maxPerKind ?? 25,
    })

    let attachedExams = 0
    let attachedHomeworks = 0
    for (const tpl of toSync) {
      const questions = await fetchExamQuestionsForAttachCopyPg(tpl.id)
      if (!questions || questions.length === 0) continue
      const created = await cloneExamSessionIntoClassPg({
        sourceSessionId: tpl.id,
        lineageRootId: tpl.lineageRootId,
        teacherId,
        classId,
        className,
        schoolId,
        title: tpl.title,
        examType: tpl.examType,
        subjectId,
        gradeLevelId: params.gradeLevelId,
        durationMinutes: tpl.durationMinutes,
        minutesPerQuestion: tpl.minutesPerQuestion,
        config: tpl.config,
        practiceHomework: tpl.practiceHomework,
        questions,
        notifyStudents: false,
      })
      if (created) {
        if (tpl.practiceHomework) attachedHomeworks += 1
        else attachedExams += 1
      }
    }
    return { attachedExams, attachedHomeworks }
  } catch (err) {
    console.error('[subject-grade-auto-sync] syncCachedExamsAndHomeworksIntoClassPg', err)
    return { attachedExams: 0, attachedHomeworks: 0 }
  }
}

/**
 * Đồng bộ toàn bộ học liệu cache theo môn + khối vào 1 lớp học:
 * - Giáo trình (và qua đó tự động có sẵn Bài ôn tập & Trò chơi của các tiết đó)
 * - Bài thi & Bài tập về nhà (cả của GV lẫn kho cache chung DB, tách mã & điểm theo lớp)
 */
export async function syncAllClassSubjectResourcesPg(params: {
  classId: string
  teacherId: string
  subjectId: string
  gradeLevelId: string
}): Promise<void> {
  await Promise.all([
    syncTeacherSubjectCurriculaIntoClass(params).catch((err) => {
      console.error('[subject-grade-auto-sync] sync curricula', err)
    }),
    syncCachedExamsAndHomeworksIntoClassPg(params).catch((err) => {
      console.error('[subject-grade-auto-sync] sync exams/homeworks', err)
    }),
  ])
}
