import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import type {
  CurriculumBehaviorSectionKey,
  CurriculumBehaviorSurface,
} from '@/lib/curriculum/curriculum-behavior'

function isIgnorableBehaviorWriteError(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : ''
  // 23503 = foreign_key_violation (giáo trình/user đã xóa), 42P01 = bảng chưa migrate
  return code === '23503' || code === '42P01'
}

export async function recordCurriculumBehaviorStartPg(input: {
  userId: string
  sessionId: string
  curriculumId: string
  surface: CurriculumBehaviorSurface
  lessonNo: number | null
  initialSection: CurriculumBehaviorSectionKey | null
}): Promise<{ ok: boolean }> {
  if (!isPgConfigured()) return { ok: false }
  try {
    const row = await pgQueryOne<{ inserted: boolean }>(
      `insert into public.curriculum_behavior_sessions (
         id,
         curriculum_id,
         user_id,
         surface,
         started_at,
         last_active_at,
         lesson_nos
       )
       values (
         $1::uuid,
         $2::uuid,
         $3::uuid,
         $4::text,
         now(),
         now(),
         case when $5::int is null then '{}'::int[] else array[$5::int] end
       )
       on conflict (id) do update set
         last_active_at = now(),
         lesson_nos = case
           when $5::int is null or $5::int = any(public.curriculum_behavior_sessions.lesson_nos)
             then public.curriculum_behavior_sessions.lesson_nos
           else array_append(public.curriculum_behavior_sessions.lesson_nos, $5::int)
         end
       where public.curriculum_behavior_sessions.user_id = $3::uuid
       returning (xmax = 0) as inserted`,
      [input.sessionId, input.curriculumId, input.userId, input.surface, input.lessonNo],
    )

    if (row?.inserted && input.initialSection) {
      await recordCurriculumBehaviorSectionPg({
        userId: input.userId,
        sessionId: input.sessionId,
        curriculumId: input.curriculumId,
        sectionKey: input.initialSection,
        lessonNo: input.lessonNo,
      })
    }

    return { ok: true }
  } catch (err) {
    if (!isIgnorableBehaviorWriteError(err)) {
      console.error('[curriculum-behavior-pg] start', err instanceof Error ? err.message : err)
    }
    return { ok: false }
  }
}

export async function recordCurriculumBehaviorTickPg(input: {
  userId: string
  sessionId: string
  curriculumId: string
  surface: CurriculumBehaviorSurface
  deltaSeconds: number
  lessonNo: number | null
  ended: boolean
}): Promise<{ ok: boolean }> {
  if (!isPgConfigured()) return { ok: false }
  const delta = Math.max(0, Math.min(60, Math.round(input.deltaSeconds)))
  try {
    await pgQuery(
      `insert into public.curriculum_behavior_sessions (
         id,
         curriculum_id,
         user_id,
         surface,
         started_at,
         last_active_at,
         ended_at,
         active_seconds,
         heartbeat_count,
         lesson_nos
       )
       values (
         $1::uuid,
         $2::uuid,
         $3::uuid,
         $4::text,
         now(),
         now(),
         case when $7::boolean then now() else null end,
         $5::int,
         1,
         case when $6::int is null then '{}'::int[] else array[$6::int] end
       )
       on conflict (id) do update set
         last_active_at = now(),
         ended_at = case
           when $7::boolean then now()
           else public.curriculum_behavior_sessions.ended_at
         end,
         active_seconds = least(86400, public.curriculum_behavior_sessions.active_seconds + $5::int),
         heartbeat_count = public.curriculum_behavior_sessions.heartbeat_count + 1,
         lesson_nos = case
           when $6::int is null or $6::int = any(public.curriculum_behavior_sessions.lesson_nos)
             then public.curriculum_behavior_sessions.lesson_nos
           else array_append(public.curriculum_behavior_sessions.lesson_nos, $6::int)
         end
       where public.curriculum_behavior_sessions.user_id = $3::uuid`,
      [input.sessionId, input.curriculumId, input.userId, input.surface, delta, input.lessonNo, input.ended],
    )
    return { ok: true }
  } catch (err) {
    if (!isIgnorableBehaviorWriteError(err)) {
      console.error('[curriculum-behavior-pg] tick', err instanceof Error ? err.message : err)
    }
    return { ok: false }
  }
}

export async function recordCurriculumBehaviorSectionPg(input: {
  userId: string
  sessionId: string | null
  curriculumId: string
  sectionKey: CurriculumBehaviorSectionKey
  lessonNo: number | null
}): Promise<{ ok: boolean }> {
  if (!isPgConfigured()) return { ok: false }
  try {
    await pgQuery(
      `insert into public.curriculum_behavior_section_events (
         session_id,
         curriculum_id,
         user_id,
         section_key,
         lesson_no,
         opened_at
       )
       values (
         (
           select s.id
           from public.curriculum_behavior_sessions s
           where $1::uuid is not null
             and s.id = $1::uuid
             and s.user_id = $3::uuid
           limit 1
         ),
         $2::uuid,
         $3::uuid,
         $4::text,
         $5::smallint,
         now()
       )`,
      [input.sessionId, input.curriculumId, input.userId, input.sectionKey, input.lessonNo],
    )
    return { ok: true }
  } catch (err) {
    if (!isIgnorableBehaviorWriteError(err)) {
      console.error('[curriculum-behavior-pg] section', err instanceof Error ? err.message : err)
    }
    return { ok: false }
  }
}
