import { inferGradeLevelIdFromClassName, SUBJECTS } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'

export type StudioClassOption = {
  /** Khóa duy nhất theo cặp lớp + môn (`${classId}::${subjectId}`). */
  key: string
  classId: string
  className: string
  schoolName: string
  subjectId: string
  subjectLabel: string
  gradeLevelId: string
}

export type StudioCurriculumOption = {
  id: string
  topic: string
  subjectId: string
  gradeLevelId: string
  numLessons: number
  lessonNumber: number | null
  updatedAt: string | null
}

export type StudioBootstrapPayload = {
  classes: StudioClassOption[]
  curricula: StudioCurriculumOption[]
  sampleCurriculum: StudioCurriculumOption | null
}

function subjectLabelFallback(subjectId: string, customLabel: string | null): string {
  const custom = String(customLabel ?? '').trim()
  if (custom) return custom
  const found = SUBJECTS.find((s) => s.id === subjectId)
  return found ? found.labelVi : subjectId || 'Môn học'
}

function mapCurriculumRow(row: {
  id: string
  topic: string | null
  subject_id: string | null
  grade_level_id: string | null
  num_lessons: number | string | null
  lesson_number: number | string | null
  updated_at?: string | null
}): StudioCurriculumOption {
  const numLessonsParsed = Number(row.num_lessons)
  const lessonNumParsed =
    row.lesson_number == null || row.lesson_number === '' ? null : Number(row.lesson_number)
  return {
    id: row.id,
    topic: String(row.topic ?? '').trim() || 'Giáo trình',
    subjectId: String(row.subject_id ?? '').trim(),
    gradeLevelId: String(row.grade_level_id ?? '').trim(),
    numLessons:
      Number.isFinite(numLessonsParsed) && numLessonsParsed >= 1 ? Math.floor(numLessonsParsed) : 1,
    lessonNumber: lessonNumParsed != null && Number.isFinite(lessonNumParsed) ? lessonNumParsed : null,
    updatedAt: row.updated_at ?? null,
  }
}

/**
 * Tải danh sách lớp đang dạy + toàn bộ giáo trình của giáo viên cho Slide Studio.
 * Nếu giáo viên chưa có giáo trình nào, tự tìm 1 giáo trình mẫu thực tế đã có sẵn slide & hình ảnh
 * (chỉ đọc, KHÔNG gắn vào `user_opened_curricula`).
 */
export async function loadTeacherStudioBootstrapPg(userId: string): Promise<StudioBootstrapPayload> {
  if (!isPgConfigured() || !userId.trim()) {
    return { classes: [], curricula: [], sampleCurriculum: null }
  }

  const [classRows, curriculumRows] = await Promise.all([
    pgQuery<{
      class_id: string
      class_name: string | null
      grade_level_id: string | null
      subject_id: string | null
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
         and c.dissolved_at is null
         and (
           coalesce(c.class_kind, 'school') <> 'tutoring'
           or not exists (
             select 1 from public.teacher_tutoring_packages p
             where p.user_id = c.teacher_id
               and p.access_ends_at <= now()
           )
         )
       order by c.name asc, cs.subject_id asc
       limit 80`,
      [userId]
    ).catch((err) => {
      console.error('[teaching-studio] load classes', err)
      return []
    }),
    pgQuery<{
      id: string
      topic: string | null
      subject_id: string | null
      grade_level_id: string | null
      num_lessons: number | string | null
      lesson_number: number | string | null
      updated_at: string | null
    }>(
      `select c.id::text as id,
              c.topic,
              c.subject_id,
              c.grade_level_id,
              c.num_lessons,
              c.lesson_number::float as lesson_number,
              coalesce(o.opened_at, c.created_at)::text as updated_at
       from public.worksheet_curricula c
       left join public.user_opened_curricula o
         on o.curriculum_id = c.id and o.user_id = $1::uuid
       where (c.user_id = $1::uuid or o.user_id is not null)
         and not exists (
           select 1 from public.user_hidden_curricula h
           where h.user_id = $1::uuid and h.curriculum_id = c.id
         )
       order by coalesce(o.opened_at, c.created_at) desc
       limit 120`,
      [userId]
    ).catch((err) => {
      console.error('[teaching-studio] load curricula', err)
      return []
    }),
  ])

  const classes: StudioClassOption[] = classRows.map((row) => {
    const className = String(row.class_name ?? '').trim() || row.class_id
    const subjectId = String(row.subject_id ?? '').trim()
    const storedGrade = String(row.grade_level_id ?? '').trim()
    const gradeLevelId = storedGrade || inferGradeLevelIdFromClassName(className)
    return {
      key: `${row.class_id}::${subjectId}`,
      classId: row.class_id,
      className,
      schoolName: String(row.school_name ?? '').trim(),
      subjectId,
      subjectLabel: subjectLabelFallback(subjectId, row.subject_label),
      gradeLevelId,
    }
  })

  const curricula = curriculumRows.map(mapCurriculumRow)

  if (curricula.length > 0) {
    return { classes, curricula, sampleCurriculum: null }
  }

  // Giáo viên chưa có giáo trình nào: chọn 1 giáo trình mẫu đã có sẵn slide tiết 1 (ưu tiên bản có sẵn ảnh trợ giảng)
  let sampleRow = await pgQueryOne<{
    id: string
    topic: string | null
    subject_id: string | null
    grade_level_id: string | null
    num_lessons: number | string | null
    lesson_number: number | string | null
  }>(
    `select c.id::text as id,
            c.topic,
            c.subject_id,
            c.grade_level_id,
            c.num_lessons,
            c.lesson_number::float as lesson_number
     from public.worksheet_curriculum_lesson_slides ls
     join public.worksheet_curricula c on c.id = ls.curriculum_id
     where ls.lesson_no = 1
       and ls.mode in ('shared', 'original')
       and ls.user_id is null
       and ls.slides_json is not null
       and ls.slides_json::text like '%assistantImage%'
       and ls.slides_json::text like '%http%'
     order by ls.updated_at desc
     limit 1`
  ).catch(() => null)

  if (!sampleRow) {
    sampleRow = await pgQueryOne<{
      id: string
      topic: string | null
      subject_id: string | null
      grade_level_id: string | null
      num_lessons: number | string | null
      lesson_number: number | string | null
    }>(
      `select c.id::text as id,
              c.topic,
              c.subject_id,
              c.grade_level_id,
              c.num_lessons,
              c.lesson_number::float as lesson_number
       from public.worksheet_curriculum_lesson_slides ls
       join public.worksheet_curricula c on c.id = ls.curriculum_id
       where ls.lesson_no = 1
         and ls.mode in ('shared', 'original')
         and ls.user_id is null
         and ls.slides_json is not null
       order by ls.updated_at desc
       limit 1`
    ).catch(() => null)
  }

  return {
    classes,
    curricula: [],
    sampleCurriculum: sampleRow ? mapCurriculumRow(sampleRow) : null,
  }
}
