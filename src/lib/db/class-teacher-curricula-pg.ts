import { equivalentGradeLevelIds } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { equivalentSubjectIds } from '@/lib/lop/class-subject'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'

export type ClassSavedCurriculumRow = {
  id: string
  topic: string
  subjectId: string
  gradeLevelId: string
  lessonNumber: number | null
  openedAt: string | null
}

const HIDDEN_SQL = `not exists (
  select 1 from public.user_hidden_curricula h
  where h.user_id = $2::uuid and h.curriculum_id = c.id
)`

function mapRow(row: {
  id: string
  topic: string | null
  subject_id: string | null
  grade_level_id: string | null
  lesson_number: number | string | null
  opened_at: string | null
}): ClassSavedCurriculumRow {
  const lesson = row.lesson_number == null || row.lesson_number === '' ? null : Number(row.lesson_number)
  return {
    id: row.id,
    topic: String(row.topic ?? '').trim() || '—',
    subjectId: String(row.subject_id ?? ''),
    gradeLevelId: String(row.grade_level_id ?? ''),
    lessonNumber: lesson != null && Number.isFinite(lesson) ? lesson : null,
    openedAt: row.opened_at,
  }
}

/** Gắn một giáo trình vào mọi lớp cùng môn và cùng khối (cache dùng chung cho mọi giáo viên, trừ giáo viên đã ẩn). */
export async function syncCurriculumIntoMatchingClasses(opts: {
  teacherId: string
  curriculumId: string
}): Promise<void> {
  if (!isPgConfigured()) return
  const teacherId = opts.teacherId.trim()
  const curriculumId = opts.curriculumId.trim()
  if (!teacherId || !curriculumId) return
  try {
    const meta = await pgQueryOne<{ subject_id: string | null; grade_level_id: string | null }>(
      `select subject_id, grade_level_id
       from public.worksheet_curricula
       where id = $1::uuid
       limit 1`,
      [curriculumId]
    )
    const subjectIds = equivalentSubjectIds(String(meta?.subject_id ?? ''))
    const gradeIds = equivalentGradeLevelIds(String(meta?.grade_level_id ?? ''))
    if (subjectIds.length === 0 || gradeIds.length === 0) return
    await pgQuery(
      `insert into public.class_teacher_curricula (class_id, teacher_id, subject_id, curriculum_id)
       select cs.class_id, cs.teacher_id, cs.subject_id, c.id
       from public.worksheet_curricula c
       join public.class_subjects cs
         on cs.subject_id = any($2::text[])
       join public.classes cl
         on cl.id = cs.class_id
        and cl.grade_level_id = any($3::text[])
        and cl.dissolved_at is null
       where c.id = $1::uuid
         and not exists (
           select 1 from public.user_hidden_curricula h
           where h.user_id = cs.teacher_id and h.curriculum_id = c.id
         )
       on conflict (class_id, teacher_id, subject_id, curriculum_id) do nothing`,
      [curriculumId, subjectIds, gradeIds]
    )
  } catch (e) {
    console.error('[class-teacher-curricula] syncCurriculumIntoMatchingClasses', e)
  }
}

/** Ghi vào lớp toàn bộ giáo trình đúng môn và đúng khối từ kho DB dùng chung (ưu tiên của GV trước, bỏ qua bài đã ẩn). */
export async function syncTeacherSubjectCurriculaIntoClass(opts: {
  classId: string
  teacherId: string
  subjectId: string
  gradeLevelId: string
}): Promise<void> {
  if (!isPgConfigured()) return
  const subjectId = opts.subjectId.trim()
  const gradeLevelId = opts.gradeLevelId.trim()
  const subjectIds = equivalentSubjectIds(subjectId)
  const gradeIds = equivalentGradeLevelIds(gradeLevelId)
  if (!subjectId || subjectIds.length === 0 || gradeIds.length === 0) return
  await pgQuery(
    `insert into public.class_teacher_curricula (class_id, teacher_id, subject_id, curriculum_id)
     select $1::uuid, $2::uuid, $3::text, picked.id
     from (
       select c.id
       from public.worksheet_curricula c
       left join public.user_opened_curricula o
         on o.curriculum_id = c.id and o.user_id = $2::uuid
       where c.subject_id = any($4::text[])
         and c.grade_level_id = any($5::text[])
         and ${HIDDEN_SQL}
       order by
         case when c.user_id = $2::uuid or o.user_id is not null then 0 else 1 end,
         coalesce(o.opened_at, c.created_at) desc
       limit 80
     ) picked
     on conflict (class_id, teacher_id, subject_id, curriculum_id) do nothing`,
    [opts.classId, opts.teacherId, subjectId, subjectIds, gradeIds]
  )
}

export async function listClassTeacherCurricula(opts: {
  classId: string
  teacherId: string
  subjectId: string
  gradeLevelId: string
}): Promise<ClassSavedCurriculumRow[]> {
  if (!isPgConfigured()) return []
  const subjectId = opts.subjectId.trim()
  const subjectIds = equivalentSubjectIds(subjectId)
  const gradeIds = equivalentGradeLevelIds(opts.gradeLevelId)
  if (!subjectId || subjectIds.length === 0 || gradeIds.length === 0) return []
  const rows = await pgQuery<{
    id: string
    topic: string | null
    subject_id: string | null
    grade_level_id: string | null
    lesson_number: number | string | null
    opened_at: string | null
  }>(
    `select c.id::text as id,
            c.topic,
            c.subject_id,
            c.grade_level_id,
            c.lesson_number::float as lesson_number,
            o.opened_at::text as opened_at
     from public.class_teacher_curricula s
     join public.worksheet_curricula c on c.id = s.curriculum_id
     left join public.user_opened_curricula o
       on o.curriculum_id = c.id and o.user_id = s.teacher_id
     where s.class_id = $1::uuid
       and s.teacher_id = $2::uuid
       and s.subject_id = $3
       and c.subject_id = any($4::text[])
       and c.grade_level_id = any($5::text[])
       and ${HIDDEN_SQL}
     order by coalesce(o.opened_at, s.saved_at) desc
     limit 80`,
    [opts.classId, opts.teacherId, subjectId, subjectIds, gradeIds]
  )
  return rows.map(mapRow)
}

/** Giáo trình cô đã tạo hoặc đã mở, cùng môn và cùng khối, chưa có trong lớp này. */
export async function listTeacherCurriculaNotInClass(opts: {
  classId: string
  teacherId: string
  subjectId: string
  gradeLevelId: string
}): Promise<ClassSavedCurriculumRow[]> {
  if (!isPgConfigured()) return []
  const subjectId = opts.subjectId.trim()
  const subjectIds = equivalentSubjectIds(subjectId)
  const gradeIds = equivalentGradeLevelIds(opts.gradeLevelId)
  if (!subjectId || subjectIds.length === 0 || gradeIds.length === 0) return []
  const rows = await pgQuery<{
    id: string
    topic: string | null
    subject_id: string | null
    grade_level_id: string | null
    lesson_number: number | string | null
    opened_at: string | null
  }>(
    `select c.id::text as id,
            c.topic,
            c.subject_id,
            c.grade_level_id,
            c.lesson_number::float as lesson_number,
            o.opened_at::text as opened_at
     from public.worksheet_curricula c
     left join public.user_opened_curricula o
       on o.curriculum_id = c.id and o.user_id = $2::uuid
     where (c.user_id = $2::uuid or o.user_id is not null)
       and c.subject_id = any($4::text[])
       and c.grade_level_id = any($5::text[])
       and ${HIDDEN_SQL}
       and not exists (
         select 1 from public.class_teacher_curricula s
         where s.class_id = $1::uuid
           and s.teacher_id = $2::uuid
           and s.subject_id = $3
           and s.curriculum_id = c.id
       )
     order by o.opened_at desc nulls last, c.created_at desc
     limit 40`,
    [opts.classId, opts.teacherId, subjectId, subjectIds, gradeIds]
  )
  return rows.map(mapRow)
}

export async function teacherCanSaveCurriculumPg(
  teacherId: string,
  curriculumId: string
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const row = await pgQueryOne<{ id: string }>(
    `select c.id::text as id
     from public.worksheet_curricula c
     left join public.user_opened_curricula o
       on o.curriculum_id = c.id and o.user_id = $1::uuid
     where c.id = $2::uuid
       and (c.user_id = $1::uuid or o.user_id is not null)
     limit 1`,
    [teacherId, curriculumId]
  )
  return Boolean(row?.id)
}

export async function insertClassTeacherCurriculumPg(opts: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
}): Promise<void> {
  if (!isPgConfigured()) return
  await pgQuery(
    `insert into public.class_teacher_curricula (class_id, teacher_id, subject_id, curriculum_id)
     values ($1::uuid, $2::uuid, $3::text, $4::uuid)
     on conflict (class_id, teacher_id, subject_id, curriculum_id) do nothing`,
    [opts.classId, opts.teacherId, opts.subjectId, opts.curriculumId]
  )
}
