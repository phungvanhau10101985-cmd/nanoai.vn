import {
  analyzeCreatorCurriculumBehavior,
  CURRICULUM_BEHAVIOR_SECTIONS,
  isCurriculumBehaviorSectionKey,
  type AnalyzedCreatorBehavior,
  type BehaviorSessionSample,
  type CurriculumBehaviorSectionGroup,
} from '@/lib/curriculum/curriculum-behavior'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery } from '@/lib/db/pg-query'

export const ADMIN_CURRICULUM_BEHAVIOR_LIMIT = 200
const ADMIN_CURRICULUM_BEHAVIOR_SCAN_LIMIT = 1000
const GUEST_EMAIL = 'guest-trial-%@guest.nanoai.local'

export type AdminCurriculumBehaviorReturnFilter = 'all' | 'returned' | 'not_returned'
export type AdminCurriculumBehaviorSort = 'newest' | 'dwell_desc' | 'returns_desc' | 'last_active_desc'

export type AdminCurriculumBehaviorRowSection = {
  sectionKey: string
  openCount: number
  lastOpenedAt: string
}

export type AdminCurriculumBehaviorRow = {
  id: string
  createdAt: string
  topic: string
  subjectId: string
  gradeLevelId: string
  numLessons: number
  userId: string
  fullName: string | null
  email: string | null
  behavior: AnalyzedCreatorBehavior
  sections: AdminCurriculumBehaviorRowSection[]
  totalSectionOpens: number
}

export type AdminCurriculumBehaviorSectionStat = {
  sectionKey: string
  group: CurriculumBehaviorSectionGroup
  totalOpens: number
  curriculaCount: number
  teacherCount: number
  shareOfCurriculaPct: number
}

export type AdminCurriculumBehaviorSummary = {
  curricula: number
  teachers: number
  returnedCurricula: number
  returnedTrackedCurricula: number
  returnedLegacyCurricula: number
  returnRatePct: number
  trackedCurricula: number
  totalDwellSeconds: number
  avgDwellSeconds: number
  avgReturnDwellSeconds: number
  totalSectionOpens: number
  topSectionKey: string | null
}

type CurriculumBaseQueryRow = {
  id: string
  created_at: Date | string
  topic: string
  subject_id: string
  grade_level_id: string
  num_lessons: number | string
  user_id: string
  full_name: string | null
  email: string | null
  legacy_opened_at: Date | string | null
}

type SessionQueryRow = {
  curriculum_id: string
  started_at: Date | string
  last_active_at: Date | string
  active_seconds: number | string
  lesson_nos: number[] | null
}

type SectionAggQueryRow = {
  curriculum_id: string
  section_key: string
  open_count: number | string
  last_opened_at: Date | string
}

const EMPTY_SUMMARY: AdminCurriculumBehaviorSummary = {
  curricula: 0,
  teachers: 0,
  returnedCurricula: 0,
  returnedTrackedCurricula: 0,
  returnedLegacyCurricula: 0,
  returnRatePct: 0,
  trackedCurricula: 0,
  totalDwellSeconds: 0,
  avgDwellSeconds: 0,
  avgReturnDwellSeconds: 0,
  totalSectionOpens: 0,
  topSectionKey: null,
}

function asInt(value: number | string | null | undefined): number {
  const n = Number(value ?? 0)
  return Number.isFinite(n) ? Math.round(n) : 0
}

function asIso(value: Date | string | null | undefined): string {
  if (!value) return ''
  if (value instanceof Date) return value.toISOString()
  return String(value)
}

function searchClause(query: string): { sql: string; param: string | null } {
  const trimmed = query.trim().slice(0, 80)
  if (!trimmed) return { sql: '', param: null }
  return {
    sql: `and (
      c.topic ilike $3
      or coalesce(au.email, '') ilike $3
      or coalesce(p.full_name, '') ilike $3
      or c.subject_id ilike $3
      or c.grade_level_id ilike $3
    )`,
    param: `%${trimmed.replace(/[%_\\]/g, '')}%`,
  }
}

function isUndefinedTableError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && String((err as { code?: unknown }).code) === '42P01'
}

export async function fetchAdminCurriculumBehavior(input: {
  fromIso: string
  toIso: string
  query?: string
  returnFilter?: AdminCurriculumBehaviorReturnFilter
  sectionFilter?: string
  sort?: AdminCurriculumBehaviorSort
}): Promise<{
  summary: AdminCurriculumBehaviorSummary
  sectionStats: AdminCurriculumBehaviorSectionStat[]
  unusedSectionKeys: string[]
  rows: AdminCurriculumBehaviorRow[]
  totalMatchedRows: number
  truncated: boolean
  scanTruncated: boolean
  migrationMissing?: boolean
  error?: string
}> {
  const empty = {
    summary: EMPTY_SUMMARY,
    sectionStats: [] as AdminCurriculumBehaviorSectionStat[],
    unusedSectionKeys: [] as string[],
    rows: [] as AdminCurriculumBehaviorRow[],
    totalMatchedRows: 0,
    truncated: false,
    scanTruncated: false,
  }
  if (!isPgConfigured()) return { ...empty, error: 'DATABASE_URL is not set' }

  const search = searchClause(input.query ?? '')
  const params: unknown[] = [input.fromIso, input.toIso]
  if (search.param) params.push(search.param)
  const limitParam = params.length + 1
  params.push(ADMIN_CURRICULUM_BEHAVIOR_SCAN_LIMIT + 1)

  try {
    const listed = await pgQuery<CurriculumBaseQueryRow>(
      `select c.id::text as id,
              c.created_at,
              c.topic,
              c.subject_id,
              c.grade_level_id,
              c.num_lessons,
              c.user_id::text as user_id,
              p.full_name,
              nullif(au.email, '') as email,
              o.opened_at as legacy_opened_at
       from public.worksheet_curricula c
       left join public.profiles p on p.id = c.user_id
       left join auth.users au on au.id = c.user_id
       left join public.user_opened_curricula o
         on o.curriculum_id = c.id and o.user_id = c.user_id
       where c.user_id is not null
         and lower(coalesce(au.email, '')) not like '${GUEST_EMAIL}'
         and c.created_at >= $1::timestamptz
         and c.created_at <= $2::timestamptz
         ${search.sql}
       order by c.created_at desc
       limit $${limitParam}`,
      params,
    )

    const scanTruncated = listed.length > ADMIN_CURRICULUM_BEHAVIOR_SCAN_LIMIT
    const scanned = scanTruncated ? listed.slice(0, ADMIN_CURRICULUM_BEHAVIOR_SCAN_LIMIT) : listed
    if (scanned.length === 0) {
      return {
        ...empty,
        unusedSectionKeys: CURRICULUM_BEHAVIOR_SECTIONS.map((s) => s.key),
      }
    }

    const curriculumIds = scanned.map((r) => r.id)
    let sessionRows: SessionQueryRow[] = []
    let sectionRows: SectionAggQueryRow[] = []
    let migrationMissing = false

    try {
      const [sessions, sections] = await Promise.all([
        pgQuery<SessionQueryRow>(
          `select s.curriculum_id::text as curriculum_id,
                  s.started_at,
                  s.last_active_at,
                  s.active_seconds,
                  s.lesson_nos
           from public.curriculum_behavior_sessions s
           join public.worksheet_curricula c on c.id = s.curriculum_id
           where s.curriculum_id = any($1::uuid[])
             and s.user_id = c.user_id
           order by s.started_at asc`,
          [curriculumIds],
        ),
        pgQuery<SectionAggQueryRow>(
          `select e.curriculum_id::text as curriculum_id,
                  e.section_key,
                  count(*)::int as open_count,
                  max(e.opened_at) as last_opened_at
           from public.curriculum_behavior_section_events e
           join public.worksheet_curricula c on c.id = e.curriculum_id
           where e.curriculum_id = any($1::uuid[])
             and e.user_id = c.user_id
           group by e.curriculum_id, e.section_key`,
          [curriculumIds],
        ),
      ])
      sessionRows = sessions
      sectionRows = sections
    } catch (subErr) {
      if (isUndefinedTableError(subErr)) {
        migrationMissing = true
      } else {
        throw subErr
      }
    }

    const sessionsByCurriculum = new Map<string, BehaviorSessionSample[]>()
    for (const s of sessionRows) {
      const list = sessionsByCurriculum.get(s.curriculum_id) ?? []
      list.push({
        startedAt: asIso(s.started_at),
        lastActiveAt: asIso(s.last_active_at),
        activeSeconds: asInt(s.active_seconds),
        lessonNos: Array.isArray(s.lesson_nos) ? s.lesson_nos.map((n) => Number(n)) : [],
      })
      sessionsByCurriculum.set(s.curriculum_id, list)
    }

    const sectionsByCurriculum = new Map<string, AdminCurriculumBehaviorRowSection[]>()
    for (const e of sectionRows) {
      const list = sectionsByCurriculum.get(e.curriculum_id) ?? []
      list.push({
        sectionKey: e.section_key,
        openCount: asInt(e.open_count),
        lastOpenedAt: asIso(e.last_opened_at),
      })
      sectionsByCurriculum.set(e.curriculum_id, list)
    }

    const teacherSet = new Set<string>()
    let returnedCurricula = 0
    let returnedTrackedCurricula = 0
    let returnedLegacyCurricula = 0
    let trackedCurricula = 0
    let totalDwellSeconds = 0
    let totalReturnDwellSeconds = 0
    let totalSectionOpens = 0

    const sectionRollup = new Map<
      string,
      { totalOpens: number; curricula: Set<string>; teachers: Set<string> }
    >()

    const allRows: AdminCurriculumBehaviorRow[] = scanned.map((item) => {
      const createdAt = asIso(item.created_at)
      const behavior = analyzeCreatorCurriculumBehavior({
        createdAt,
        sessions: sessionsByCurriculum.get(item.id) ?? [],
        legacyOpenedAt: item.legacy_opened_at ? asIso(item.legacy_opened_at) : null,
      })
      const sections = (sectionsByCurriculum.get(item.id) ?? []).sort(
        (a, b) => b.openCount - a.openCount || a.sectionKey.localeCompare(b.sectionKey),
      )
      const rowSectionOpens = sections.reduce((acc, s) => acc + s.openCount, 0)

      teacherSet.add(item.user_id)
      if (behavior.hasReturned) {
        returnedCurricula += 1
        if (behavior.returnSource === 'tracked') {
          returnedTrackedCurricula += 1
          totalReturnDwellSeconds += behavior.returnDwellSeconds
        } else if (behavior.returnSource === 'legacy_open') {
          returnedLegacyCurricula += 1
        }
      }
      if (behavior.totalVisits > 0) {
        trackedCurricula += 1
        totalDwellSeconds += behavior.totalDwellSeconds
      }
      totalSectionOpens += rowSectionOpens

      for (const s of sections) {
        let agg = sectionRollup.get(s.sectionKey)
        if (!agg) {
          agg = { totalOpens: 0, curricula: new Set<string>(), teachers: new Set<string>() }
          sectionRollup.set(s.sectionKey, agg)
        }
        agg.totalOpens += s.openCount
        agg.curricula.add(item.id)
        agg.teachers.add(item.user_id)
      }

      return {
        id: item.id,
        createdAt,
        topic: item.topic,
        subjectId: item.subject_id,
        gradeLevelId: item.grade_level_id,
        numLessons: Math.max(1, asInt(item.num_lessons)),
        userId: item.user_id,
        fullName: item.full_name,
        email: item.email,
        behavior,
        sections,
        totalSectionOpens: rowSectionOpens,
      }
    })

    const denom = Math.max(1, allRows.length)
    const sectionMetaByKey = new Map<string, CurriculumBehaviorSectionGroup>(
      CURRICULUM_BEHAVIOR_SECTIONS.map((s) => [s.key, s.group]),
    )
    const sectionStats: AdminCurriculumBehaviorSectionStat[] = Array.from(sectionRollup.entries())
      .map(([sectionKey, agg]) => ({
        sectionKey,
        group: sectionMetaByKey.get(sectionKey) ?? 'content',
        totalOpens: agg.totalOpens,
        curriculaCount: agg.curricula.size,
        teacherCount: agg.teachers.size,
        shareOfCurriculaPct: Math.round((agg.curricula.size / denom) * 100),
      }))
      .sort((a, b) => b.totalOpens - a.totalOpens || b.curriculaCount - a.curriculaCount)

    const usedSectionSet = new Set(sectionStats.map((s) => s.sectionKey))
    const unusedSectionKeys = CURRICULUM_BEHAVIOR_SECTIONS
      .map((s) => s.key)
      .filter((key) => !usedSectionSet.has(key))

    const returnFilter = input.returnFilter ?? 'all'
    const sectionFilter =
      input.sectionFilter && isCurriculumBehaviorSectionKey(input.sectionFilter)
        ? input.sectionFilter
        : ''

    let filtered = allRows
    if (returnFilter === 'returned') {
      filtered = filtered.filter((r) => r.behavior.hasReturned)
    } else if (returnFilter === 'not_returned') {
      filtered = filtered.filter((r) => !r.behavior.hasReturned)
    }
    if (sectionFilter) {
      filtered = filtered.filter((r) => r.sections.some((s) => s.sectionKey === sectionFilter))
    }

    const sort = input.sort ?? 'newest'
    if (sort === 'dwell_desc') {
      filtered = [...filtered].sort(
        (a, b) =>
          b.behavior.totalDwellSeconds - a.behavior.totalDwellSeconds ||
          Date.parse(b.createdAt) - Date.parse(a.createdAt),
      )
    } else if (sort === 'returns_desc') {
      filtered = [...filtered].sort(
        (a, b) =>
          b.behavior.returnVisits - a.behavior.returnVisits ||
          b.behavior.totalDwellSeconds - a.behavior.totalDwellSeconds ||
          Date.parse(b.createdAt) - Date.parse(a.createdAt),
      )
    } else if (sort === 'last_active_desc') {
      filtered = [...filtered].sort((a, b) => {
        const am = a.behavior.lastActivityAt ? Date.parse(a.behavior.lastActivityAt) : 0
        const bm = b.behavior.lastActivityAt ? Date.parse(b.behavior.lastActivityAt) : 0
        return bm - am || Date.parse(b.createdAt) - Date.parse(a.createdAt)
      })
    }

    const totalMatchedRows = filtered.length
    const truncated = filtered.length > ADMIN_CURRICULUM_BEHAVIOR_LIMIT
    const rows = truncated ? filtered.slice(0, ADMIN_CURRICULUM_BEHAVIOR_LIMIT) : filtered

    const summary: AdminCurriculumBehaviorSummary = {
      curricula: allRows.length,
      teachers: teacherSet.size,
      returnedCurricula,
      returnedTrackedCurricula,
      returnedLegacyCurricula,
      returnRatePct: Math.round((returnedCurricula / denom) * 100),
      trackedCurricula,
      totalDwellSeconds,
      avgDwellSeconds: trackedCurricula > 0 ? Math.round(totalDwellSeconds / trackedCurricula) : 0,
      avgReturnDwellSeconds:
        returnedTrackedCurricula > 0 ? Math.round(totalReturnDwellSeconds / returnedTrackedCurricula) : 0,
      totalSectionOpens,
      topSectionKey: sectionStats[0]?.sectionKey ?? null,
    }

    return {
      summary,
      sectionStats,
      unusedSectionKeys,
      rows,
      totalMatchedRows,
      truncated,
      scanTruncated,
      migrationMissing,
    }
  } catch (e) {
    return { ...empty, error: e instanceof Error ? e.message : String(e) }
  }
}
