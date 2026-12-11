import {
  canonicalGradeLevelId,
  equivalentGradeLevelIds,
  inferGradeLevelIdFromClassName,
  teachClassesMatchingGrade,
} from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { canonicalSubjectId, equivalentSubjectIds } from '@/lib/lop/class-subject'
import { syncTeacherSubjectCurriculaIntoClass } from '@/lib/db/class-teacher-curricula-pg'
import { fillClassGradeLevelIfEmptyPg } from '@/lib/db/classes-pg'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'

export type TeachClassOption = {
  classId: string
  className: string
  gradeLevelId: string
  subjectId: string
  subjectLabel: string
  schoolName: string
}

export type TaughtLessonRow = {
  curriculumId: string
  lessonNo: number
  title: string
  topic: string
  taughtAt: string
}

export type AvailableClassLessonRow = {
  curriculumId: string
  lessonNo: number
  title: string
  topic: string
  /** Thời điểm giáo viên gắn tiết đã dạy (rỗng nếu tiết được tự nạp từ giáo trình lớp và chưa bấm chọn lớp dạy) */
  taughtAt: string
  /** true = giáo viên đã mở tiết chọn lớp gắn dạy (`class_taught_lessons`), mới tính là Việc cần làm */
  isTaught: boolean
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function listTeachClassesForSubjectPg(
  teacherId: string,
  subjectId: string,
  gradeLevelId: string,
): Promise<TeachClassOption[]> {
  if (!isPgConfigured()) return []
  const subject = subjectId.trim()
  const grade = canonicalGradeLevelId(gradeLevelId)
  const subjectIds = equivalentSubjectIds(subject)
  if (subjectIds.length === 0 || !grade) return []
  const rows = await pgQuery<{
    class_id: string
    class_name: string | null
    grade_level_id: string | null
    subject_id: string
    subject_label: string | null
    school_name: string | null
  }>(
    `select c.id::text as class_id,
            c.name as class_name,
            c.grade_level_id,
            cs.subject_id,
            cs.subject_label,
            sch.name as school_name
     from public.class_subjects cs
     join public.classes c on c.id = cs.class_id
     left join public.schools sch on sch.id = c.school_id
     where cs.teacher_id = $1::uuid
       and cs.subject_id = any($2::text[])
       and c.dissolved_at is null
       and (
         coalesce(c.class_kind, 'school') <> 'tutoring'
         or not exists (
           select 1 from public.teacher_tutoring_packages p
           where p.user_id = c.teacher_id
             and p.access_ends_at <= now()
         )
       )
     order by c.name asc`,
    [teacherId, subjectIds]
  )
  const mapped = rows.map((row) => {
    const className = String(row.class_name ?? '').trim() || row.class_id
    const storedGrade = String(row.grade_level_id ?? '').trim()
    const gradeLevelId = storedGrade || inferGradeLevelIdFromClassName(className)
    return {
      classId: row.class_id,
      className,
      gradeLevelId,
      subjectId: row.subject_id,
      subjectLabel: String(row.subject_label ?? '').trim(),
      schoolName: String(row.school_name ?? '').trim(),
    }
  })
  return teachClassesMatchingGrade(mapped, grade)
}

export async function attachTaughtLessonPg(opts: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isPgConfigured()) return { ok: false, error: 'database_not_configured' }
  const lessonNo = Math.floor(opts.lessonNo)
  if (!UUID_RE.test(opts.classId) || !UUID_RE.test(opts.curriculumId) || lessonNo < 1 || lessonNo > 500) {
    return { ok: false, error: 'invalid' }
  }
  const subjectId = opts.subjectId.trim()
  if (!subjectId || subjectId.length > 80) return { ok: false, error: 'invalid' }
  const ownsSubject = await pgQueryOne<{ subject_id: string }>(
    `select subject_id
     from public.class_subjects
     where class_id = $1::uuid and teacher_id = $2::uuid and subject_id = $3
     limit 1`,
    [opts.classId, opts.teacherId, subjectId]
  )
  if (!ownsSubject) return { ok: false, error: 'not_subject_teacher' }
  const curriculum = await pgQueryOne<{ subject_id: string | null; grade_level_id: string | null }>(
    `select subject_id, grade_level_id from public.worksheet_curricula where id = $1::uuid limit 1`,
    [opts.curriculumId]
  )
  if (!curriculum || canonicalSubjectId(String(curriculum.subject_id ?? '')) !== canonicalSubjectId(subjectId)) {
    return { ok: false, error: 'subject_mismatch' }
  }
  const classGrade = await pgQueryOne<{ grade_level_id: string | null }>(
    `select grade_level_id from public.classes where id = $1::uuid limit 1`,
    [opts.classId]
  )
  const curriculumGrade = canonicalGradeLevelId(String(curriculum.grade_level_id ?? ''))
  const roomGrade = canonicalGradeLevelId(String(classGrade?.grade_level_id ?? ''))
  if (!curriculumGrade || curriculumGrade !== roomGrade) {
    return { ok: false, error: 'grade_mismatch' }
  }
  const lesson = await pgQueryOne<{ lesson_no: number }>(
    `select lesson_no
     from public.worksheet_curriculum_lessons
     where curriculum_id = $1::uuid and lesson_no = $2::int
     limit 1`,
    [opts.curriculumId, lessonNo]
  )
  if (!lesson) return { ok: false, error: 'lesson_missing' }
  await pgQuery(
    `insert into public.class_taught_lessons
       (class_id, teacher_id, subject_id, curriculum_id, lesson_no, taught_at)
     values ($1::uuid, $2::uuid, $3, $4::uuid, $5::int, timezone('utc', now()))
     on conflict (class_id, teacher_id, subject_id, curriculum_id, lesson_no)
     do update set taught_at = timezone('utc', now())`,
    [opts.classId, opts.teacherId, subjectId, opts.curriculumId, lessonNo]
  )
  return { ok: true }
}

export async function listTaughtLessonsPg(opts: {
  classId: string
  teacherId: string
  subjectId: string
}): Promise<TaughtLessonRow[]> {
  if (!isPgConfigured()) return []
  const rows = await pgQuery<{
    curriculum_id: string
    lesson_no: number
    taught_at: string
    topic: string | null
    lesson_title: string | null
  }>(
    `select t.curriculum_id::text as curriculum_id,
            t.lesson_no,
            t.taught_at::text as taught_at,
            c.topic,
            l.lesson_title
     from public.class_taught_lessons t
     join public.worksheet_curricula c on c.id = t.curriculum_id
     left join public.worksheet_curriculum_lessons l
       on l.curriculum_id = t.curriculum_id and l.lesson_no = t.lesson_no
     where t.class_id = $1::uuid
       and t.teacher_id = $2::uuid
       and t.subject_id = $3
     order by t.taught_at desc
     limit 80`,
    [opts.classId, opts.teacherId, opts.subjectId.trim()]
  )
  return rows.map((row) => ({
    curriculumId: row.curriculum_id,
    lessonNo: Number(row.lesson_no),
    title: String(row.lesson_title ?? '').trim(),
    topic: String(row.topic ?? '').trim(),
    taughtAt: String(row.taught_at ?? ''),
  }))
}

export async function lessonIsTaughtInClassPg(opts: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const row = await pgQueryOne<{ lesson_no: number }>(
    `select lesson_no
     from public.class_taught_lessons
     where class_id = $1::uuid
       and teacher_id = $2::uuid
       and subject_id = $3
       and curriculum_id = $4::uuid
       and lesson_no = $5::int
     limit 1`,
    [opts.classId, opts.teacherId, opts.subjectId.trim(), opts.curriculumId, Math.floor(opts.lessonNo)]
  )
  return Boolean(row)
}

async function resolveEffectiveClassGradePg(
  classId: string,
  hintGradeLevelId?: string | null
): Promise<string> {
  const hint = String(hintGradeLevelId ?? '').trim()
  if (hint) return hint
  if (!UUID_RE.test(classId)) return ''
  const cls = await pgQueryOne<{ name: string | null; grade_level_id: string | null }>(
    `select name, grade_level_id
     from public.classes
     where id = $1::uuid
     limit 1`,
    [classId]
  ).catch(() => null)
  const stored = String(cls?.grade_level_id ?? '').trim()
  if (stored) return stored
  const inferred = inferGradeLevelIdFromClassName(cls?.name)
  if (inferred) {
    void fillClassGradeLevelIfEmptyPg(classId, inferred).catch(() => {})
  }
  return inferred
}

/**
 * Danh sách toàn bộ tiết có sẵn trong môn của lớp để Ôn bài & mở Trò chơi:
 * gồm các tiết giáo viên đã chọn lớp gắn dạy (`class_taught_lessons`, `isTaught = true`)
 * VÀ toàn bộ các tiết từ các giáo trình đúng khối + đúng môn của giáo viên (`class_teacher_curricula`, tự đồng bộ).
 * Lưu ý: KHÔNG ghi vào `class_taught_lessons` — chỉ khi mở tiết chọn lớp mới tạo Việc cần làm.
 */
export async function listClassSubjectAvailableLessonsPg(opts: {
  classId: string
  teacherId: string
  subjectId: string
  gradeLevelId?: string | null
}): Promise<AvailableClassLessonRow[]> {
  if (!isPgConfigured()) return []
  const subjectId = opts.subjectId.trim()
  if (!UUID_RE.test(opts.classId) || !UUID_RE.test(opts.teacherId) || !subjectId) return []

  const effectiveGrade = await resolveEffectiveClassGradePg(opts.classId, opts.gradeLevelId)
  if (effectiveGrade) {
    await syncTeacherSubjectCurriculaIntoClass({
      classId: opts.classId,
      teacherId: opts.teacherId,
      subjectId,
      gradeLevelId: effectiveGrade,
    }).catch((err) => {
      console.error('[listClassSubjectAvailableLessonsPg] sync curricula', err)
    })
  }

  const subjectIds = equivalentSubjectIds(subjectId)
  const gradeIds = effectiveGrade ? equivalentGradeLevelIds(effectiveGrade) : []

  const [taughtRows, curriculumRows] = await Promise.all([
    listTaughtLessonsPg({
      classId: opts.classId,
      teacherId: opts.teacherId,
      subjectId,
    }),
    subjectIds.length > 0 && gradeIds.length > 0
      ? pgQuery<{
          curriculum_id: string
          lesson_no: number
          topic: string | null
          lesson_title: string | null
          sort_ts: string | null
        }>(
          `with matched_curricula as (
             select c.id as curriculum_id,
                    c.topic,
                    greatest(coalesce(c.num_lessons, 1), 1)::int as num_lessons,
                    coalesce(o.opened_at, s.saved_at, c.created_at) as sort_ts
             from public.class_teacher_curricula s
             join public.worksheet_curricula c on c.id = s.curriculum_id
             left join public.user_opened_curricula o
               on o.curriculum_id = c.id and o.user_id = s.teacher_id
             where s.class_id = $1::uuid
               and s.teacher_id = $2::uuid
               and s.subject_id = $3
               and c.subject_id = any($4::text[])
               and c.grade_level_id = any($5::text[])
               and not exists (
                 select 1 from public.user_hidden_curricula h
                 where h.user_id = $2::uuid and h.curriculum_id = c.id
               )
           ),
           expanded as (
             select mc.curriculum_id,
                    gs.lesson_no,
                    mc.topic,
                    mc.sort_ts
             from matched_curricula mc
             cross join lateral generate_series(
               1,
               greatest(
                 mc.num_lessons,
                 coalesce((
                   select max(wcl.lesson_no)
                   from public.worksheet_curriculum_lessons wcl
                   where wcl.curriculum_id = mc.curriculum_id
                 ), 1)
               )
             ) as gs(lesson_no)
           )
           select e.curriculum_id::text as curriculum_id,
                  e.lesson_no,
                  e.topic,
                  wcl.lesson_title,
                  e.sort_ts::text as sort_ts
           from expanded e
           left join public.worksheet_curriculum_lessons wcl
             on wcl.curriculum_id = e.curriculum_id and wcl.lesson_no = e.lesson_no
           order by e.sort_ts desc nulls last, e.curriculum_id asc, e.lesson_no asc
           limit 200`,
          [opts.classId, opts.teacherId, subjectId, subjectIds, gradeIds]
        ).catch((err) => {
          console.error('[listClassSubjectAvailableLessonsPg] curriculum lessons', err)
          return []
        })
      : Promise.resolve([]),
  ])

  const out: AvailableClassLessonRow[] = []
  const seen = new Set<string>()

  for (const t of taughtRows) {
    const key = `${t.curriculumId}:${t.lessonNo}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      curriculumId: t.curriculumId,
      lessonNo: t.lessonNo,
      title: t.title,
      topic: t.topic,
      taughtAt: t.taughtAt,
      isTaught: true,
    })
  }

  for (const row of curriculumRows) {
    const lessonNo = Number(row.lesson_no)
    if (!Number.isFinite(lessonNo) || lessonNo < 1) continue
    const key = `${row.curriculum_id}:${lessonNo}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      curriculumId: row.curriculum_id,
      lessonNo,
      title: String(row.lesson_title ?? '').trim(),
      topic: String(row.topic ?? '').trim(),
      taughtAt: '',
      isTaught: false,
    })
  }

  return out
}

/**
 * Kiểm tra tiết học có thuộc môn của lớp (đã gắn dạy HOẶC thuộc giáo trình đúng khối/môn của giáo viên trong lớp).
 * Dùng cho quyền mở Ôn bài tương tác, xem Slide, nộp đáp án, xem Báo cáo và mở Trò chơi trên lớp.
 */
export async function lessonIsAvailableInClassPg(opts: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
  gradeLevelId?: string | null
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const lessonNo = Math.floor(opts.lessonNo)
  const subjectId = opts.subjectId.trim()
  if (
    !UUID_RE.test(opts.classId) ||
    !UUID_RE.test(opts.teacherId) ||
    !UUID_RE.test(opts.curriculumId) ||
    !subjectId ||
    lessonNo < 1
  ) {
    return false
  }
  const taught = await lessonIsTaughtInClassPg({
    classId: opts.classId,
    teacherId: opts.teacherId,
    subjectId,
    curriculumId: opts.curriculumId,
    lessonNo,
  })
  if (taught) return true

  const effectiveGrade = await resolveEffectiveClassGradePg(opts.classId, opts.gradeLevelId)
  if (!effectiveGrade) return false

  await syncTeacherSubjectCurriculaIntoClass({
    classId: opts.classId,
    teacherId: opts.teacherId,
    subjectId,
    gradeLevelId: effectiveGrade,
  }).catch(() => {})

  const subjectIds = equivalentSubjectIds(subjectId)
  const gradeIds = equivalentGradeLevelIds(effectiveGrade)
  if (subjectIds.length === 0 || gradeIds.length === 0) return false

  const row = await pgQueryOne<{ ok: number }>(
    `select 1 as ok
     from public.class_teacher_curricula s
     join public.worksheet_curricula c on c.id = s.curriculum_id
     where s.class_id = $1::uuid
       and s.teacher_id = $2::uuid
       and s.subject_id = $3
       and s.curriculum_id = $4::uuid
       and c.subject_id = any($5::text[])
       and c.grade_level_id = any($6::text[])
       and $7::int <= greatest(
         coalesce(c.num_lessons, 1),
         coalesce((
           select max(wcl.lesson_no)
           from public.worksheet_curriculum_lessons wcl
           where wcl.curriculum_id = c.id
         ), 1)
       )
       and not exists (
         select 1 from public.user_hidden_curricula h
         where h.user_id = $2::uuid and h.curriculum_id = c.id
       )
     limit 1`,
    [opts.classId, opts.teacherId, subjectId, opts.curriculumId, subjectIds, gradeIds, lessonNo]
  ).catch(() => null)
  return Boolean(row?.ok)
}

/** Slide học sinh ôn: bản chung, rồi bản gốc. Không lấy bản riêng của cô. */
export async function fetchReviewSlidesJsonPg(
  curriculumId: string,
  lessonNo: number
): Promise<{ slidesJson: unknown; topic: string; lessonTitle: string }> {
  const empty = { slidesJson: null as unknown, topic: '', lessonTitle: '' }
  if (!isPgConfigured() || !UUID_RE.test(curriculumId)) return empty
  const lesson = Math.floor(lessonNo)
  const meta = await pgQueryOne<{ topic: string | null; lesson_title: string | null }>(
    `select c.topic, l.lesson_title
     from public.worksheet_curricula c
     left join public.worksheet_curriculum_lessons l
       on l.curriculum_id = c.id and l.lesson_no = $2::int
     where c.id = $1::uuid
     limit 1`,
    [curriculumId, lesson]
  )
  const shared = await pgQueryOne<{ slides_json: unknown }>(
    `select slides_json
     from public.worksheet_curriculum_lesson_slides
     where curriculum_id = $1::uuid and lesson_no = $2::int and mode = 'shared' and user_id is null
     limit 1`,
    [curriculumId, lesson]
  )
  const original = shared?.slides_json
    ? null
    : await pgQueryOne<{ slides_json: unknown }>(
        `select slides_json
         from public.worksheet_curriculum_lesson_slides
         where curriculum_id = $1::uuid and lesson_no = $2::int and mode = 'original' and user_id is null
         limit 1`,
        [curriculumId, lesson]
      )
  return {
    slidesJson: shared?.slides_json ?? original?.slides_json ?? null,
    topic: String(meta?.topic ?? '').trim(),
    lessonTitle: String(meta?.lesson_title ?? '').trim(),
  }
}
