import { redirect } from 'next/navigation'
import { fetchClassSubjectsPg, fillClassGradeLevelIfEmptyPg } from '@/lib/db/classes-pg'
import { dissolveLapsedTutoringClasses, readTutoringPackage, tutoringTeacherGrace } from '@/lib/db/tutoring-package-pg'
import { tutoringPackagePhase } from '@/lib/lop/tutoring-package'
import { loadClassTuitionViewPg } from '@/lib/db/class-tuition-pg'
import { listClassRosterPg } from '@/lib/db/class-roster-pg'
import { ensureClassEntryTokenPg, listRosterLoginCodesPg, provisionRosterLoginsPg } from '@/lib/db/class-entry-pg'
import { fetchTeacherIdentity, fetchTeacherPublicNames, saveTeacherIdentity } from '@/lib/db/teacher-identity-pg'
import { getCurrentWebLocale } from '@/lib/i18n/server'
import { fetchSubjectNameExtrasPg } from '@/lib/db/name-edit-votes'
import { SUBJECTS, inferGradeLevelIdFromClassName } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { parseExamGradingMeta } from '@/lib/exam-feedback'
import type { ClassTuitionView } from '@/lib/lop/class-tuition'
import { syncCachedExamsAndHomeworksIntoClassPg } from '@/lib/db/subject-grade-auto-sync-pg'

export type ClassMemberPayload = {
  userId: string
  name: string
  birthDate: string | null
  kind: 'student' | 'teacher_member'
  removable: boolean
  studentCode?: string | null
  sortNo?: number | null
  accountLinked?: boolean
  loginCode?: string | null
}

export type ExamAttemptPayload = {
  id: string
  sessionId: string
  examCode: string
  examTitle: string
  studentName: string
  userId: string | null
  score: number
  maxScore: number
  submittedAt: string
  gradingMeta: ReturnType<typeof parseExamGradingMeta>
  /** Phiên bài tập — có điểm, không đưa vào điểm tổng kết */
  practiceHomework: boolean
}

export type ExamSessionPayload = {
  id: string
  code: string
  title: string
  createdAt: string | null
  status?: string
  practiceHomework: boolean
  teacherId: string
  subjectId: string
  gradeLevelId: string
  durationMinutes: number
  /** Đề/bài tập tự đồng bộ nền từ kho cache dùng chung (chưa giao chính thức vào Việc cần làm của HS). */
  autoSyncedPending?: boolean
}

export type ClassDetailPayload = {
  cls: {
    id: string
    name: string
    join_code: string
    teacher_id: string
    grade_level_id: string | null
    subject_label: string | null
    teacher_display_name: string | null
    class_kind: 'school' | 'tutoring'
  }
  isTeacher: boolean
  isOwner: boolean
  isSubjectTeacher: boolean
  viewerUserId: string
  /** Null khi tài khoản chưa có họ tên hoặc giới tính. */
  viewerTeacherPublicName: string | null
  viewerTeacherGivenName: string
  viewerTeacherGender: 'male' | 'female' | null
  classSubjects: {
    subjectId: string
    subjectLabel: string
    teacherId: string
    teacherDisplayName: string | null
  }[]
  schoolName: string
  subjectNames: string[]
  members: ClassMemberPayload[]
  studentEntryPath: string | null
  initialExamAttempts: ExamAttemptPayload[]
  initialExamSessions: ExamSessionPayload[]
  tuition: ClassTuitionView | null
}

function birthDateOnly(v: unknown): string | null {
  if (v == null) return null
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : null
}

function tsIso(v: unknown): string {
  if (v == null) return ''
  if (v instanceof Date) return v.toISOString()
  return String(v)
}

/**
 * Payload trang chi tiết lớp — Postgres (`DATABASE_URL`).
 */
export async function loadClassDetailPayload(
  classId: string,
  userId: string,
  options?: { provisionStudentEntry?: boolean }
): Promise<ClassDetailPayload | null> {
  if (!isPgConfigured()) return null

  try {
    const cls = await pgQueryOne<{
      id: string
      name: string | null
      join_code: string | null
      teacher_id: string
      grade_level_id: string | null
      subject_label: string | null
      teacher_display_name: string | null
      class_kind: string | null
      school_name: string | null
    }>(
      `select c.id::text, c.name, c.join_code, c.teacher_id::text, c.grade_level_id, c.subject_label,
              c.teacher_display_name, coalesce(c.class_kind, 'school') as class_kind, sch.name as school_name
       from public.classes c
       left join public.schools sch on sch.id = c.school_id
       where c.id = $1::uuid
         and c.dissolved_at is null
       limit 1`,
      [classId]
    )
    if (!cls) return null
    if (!String(cls.grade_level_id ?? '').trim()) {
      const inferredGrade = inferGradeLevelIdFromClassName(cls.name)
      if (inferredGrade) {
        cls.grade_level_id = inferredGrade
        void fillClassGradeLevelIfEmptyPg(cls.id, inferredGrade).catch(() => {})
      }
    }

    const subjectRows = await fetchClassSubjectsPg(classId)
    const classSubjects = subjectRows ?? []
    const isOwner = cls.teacher_id === userId
    const isSubjectTeacher = classSubjects.some((s) => s.teacher_id === userId)
    const isTeacher = isOwner || isSubjectTeacher
    if (cls.class_kind === 'tutoring') {
      if (isTeacher) {
        const grace = await tutoringTeacherGrace(cls.teacher_id)
        if (grace.phase === 'lapsed') return null
        if (grace.phase === 'grace') redirect('/lop')
      } else {
        await dissolveLapsedTutoringClasses(cls.teacher_id)
        const pack = await readTutoringPackage(cls.teacher_id)
        if (tutoringPackagePhase(pack?.accessEndsAt ?? null, new Date()) === 'lapsed') return null
      }
    }
    const schoolName = String(cls.school_name ?? '').trim()

    const subjectLabelMap = new Map<string, string>(SUBJECTS.map((s) => [s.id, s.labelVi]))
    for (const row of classSubjects) {
      const label = String(row.subject_label ?? '').trim()
      if (row.subject_id && label) subjectLabelMap.set(row.subject_id, label)
    }
    const subjectExtras = await fetchSubjectNameExtrasPg()
    for (const [subjectId, label] of subjectExtras.overrides) {
      if (label) subjectLabelMap.set(subjectId, label)
    }
    const subjRows = await pgQuery<{ subject_id: string | null }>(
      `select distinct subject_id::text as subject_id
       from public.exam_sessions
       where class_id = $1::uuid and subject_id is not null
       limit 300`,
      [classId]
    )
    const subjectNames = Array.from(
      new Set(
        subjRows
          .map((x) => String(x.subject_id ?? '').trim())
          .filter(Boolean)
          .map((sid) => subjectLabelMap.get(sid) ?? sid)
      )
    )

    let studentEntryPath: string | null = null
    if (isTeacher) {
      const token = await ensureClassEntryTokenPg(classId)
      const joinCode = String(cls.join_code ?? '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
      if (joinCode.length >= 4) studentEntryPath = `/lop/chon-vao?code=${encodeURIComponent(joinCode)}`
      else if (typeof token === 'string') studentEntryPath = `/lop/vao/${token}`
      if (options?.provisionStudentEntry) await provisionRosterLoginsPg(classId)
    }

    const memberRows = await pgQuery<{
      user_id: string
      member_display_name: string | null
      birth_date: unknown
    }>(
      `select user_id::text, member_display_name, birth_date
       from public.class_members
       where class_id = $1::uuid`,
      [classId]
    )

    const isMember = memberRows.some((m) => m.user_id === userId)
    if (!isOwner && !isSubjectTeacher && !isMember) return null

    const roster = await listClassRosterPg(classId)
    const rosterRows = Array.isArray(roster) ? roster : []
    const rosterByUser = new Map(rosterRows.filter((row) => row.userId).map((row) => [row.userId as string, row]))
    const baseMembers: ClassMemberPayload[] = memberRows.map((m) => {
      const kind = m.user_id === cls.teacher_id ? ('teacher_member' as const) : ('student' as const)
      const linked = rosterByUser.get(m.user_id)
      const display = String(linked?.displayName || m.member_display_name || '').trim()
      return {
        userId: m.user_id,
        name: display || '—',
        birthDate: linked?.birthDate || birthDateOnly(m.birth_date),
        kind,
        removable: false,
        studentCode: linked?.studentCode ?? null,
        sortNo: linked?.sortNo ?? null,
        accountLinked: true,
      }
    })
    const memberIds = new Set(memberRows.map((m) => m.user_id))
    for (const row of rosterRows) {
      if (row.userId && memberIds.has(row.userId)) continue
      baseMembers.push({
        userId: `roster:${row.studentCode}`,
        name: row.displayName,
        birthDate: row.birthDate,
        kind: 'student',
        removable: false,
        studentCode: row.studentCode,
        sortNo: row.sortNo,
        accountLinked: false,
      })
    }
    if (!isTeacher) {
      for (const member of baseMembers) {
        if (member.userId !== userId) member.studentCode = null
      }
    }
    const loginCodes = await listRosterLoginCodesPg(classId)
    if (Array.isArray(loginCodes)) {
      const byUser = new Map(
        loginCodes.filter((row) => row.userId).map((row) => [row.userId as string, row.loginCode])
      )
      const byCode = new Map(loginCodes.map((row) => [row.studentCode, row.loginCode]))
      for (const member of baseMembers) {
        const code = byUser.get(member.userId) ?? (member.studentCode ? byCode.get(member.studentCode) : undefined)
        if (!code) continue
        if (isTeacher || member.userId === userId) member.loginCode = code
      }
    }
    baseMembers.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'teacher_member' ? -1 : 1
      const as = a.sortNo ?? 100000
      const bs = b.sortNo ?? 100000
      if (as !== bs) return as - bs
      return a.name.localeCompare(b.name, 'vi')
    })

    let mergedMembers = baseMembers
    let initialExamAttempts: ExamAttemptPayload[] = []
    let initialExamSessions: ExamSessionPayload[] = []

    if (isTeacher) {
      const effectiveGradeId = String(cls.grade_level_id ?? '').trim()
      if (effectiveGradeId) {
        const mySubjects = classSubjects.filter((s) => s.teacher_id === userId)
        if (mySubjects.length > 0) {
          await Promise.all(
            mySubjects.map((s) =>
              syncCachedExamsAndHomeworksIntoClassPg({
                classId,
                teacherId: userId,
                subjectId: s.subject_id,
                gradeLevelId: effectiveGradeId,
              })
            )
          ).catch((err) => console.error('[load-class-detail-payload] auto-sync exams/homeworks', err))
        }
      }

      const examSessions = await pgQuery<{
        id: string
        code: string | null
        title: string | null
        created_at: unknown
        is_practice_homework: boolean | null
        teacher_id: string | null
        subject_id: string | null
        grade_level_id: string | null
        duration_minutes: number | null
        config: unknown
      }>(
        `select id::text, code, title, created_at, is_practice_homework, teacher_id::text, subject_id,
                grade_level_id, duration_minutes, config
         from public.exam_sessions
         where class_id = $1::uuid and teacher_id = $2::uuid
         order by created_at desc
         limit 200`,
        [classId, userId]
      )

      initialExamSessions = examSessions.map((x) => ({
        id: x.id,
        code: String(x.code ?? '').trim(),
        title: String(x.title ?? '').trim() || 'Bài thi',
        createdAt: x.created_at != null ? tsIso(x.created_at) : null,
        practiceHomework: Boolean(x.is_practice_homework),
        teacherId: String(x.teacher_id ?? ''),
        subjectId: String(x.subject_id ?? ''),
        gradeLevelId: String(x.grade_level_id ?? ''),
        durationMinutes: Number(x.duration_minutes) > 0 ? Number(x.duration_minutes) : 0,
        autoSyncedPending: Boolean(
          x.config &&
            typeof x.config === 'object' &&
            (x.config as Record<string, unknown>).autoSyncedPending === true
        ),
      }))

      const sessionIds = examSessions.map((x) => x.id)
      if (sessionIds.length > 0) {
        const attempts = await pgQuery<{
          id: string
          session_id: string
          user_id: string | null
          student_name: string | null
          score: unknown
          max_score: unknown
          submitted_at: unknown
          grading_meta: unknown
        }>(
          `select id::text, session_id::text, user_id::text, student_name, score, max_score,
                  submitted_at, grading_meta
           from public.exam_attempts
           where session_id = any($1::uuid[])
           order by submitted_at desc nulls last
           limit 500`,
          [sessionIds]
        )

        const attemptUserIds = [
          ...new Set(attempts.map((a) => a.user_id).filter((u): u is string => Boolean(u))),
        ]
        const attemptProfiles =
          attemptUserIds.length > 0
            ? await pgQuery<{ id: string; full_name: string | null }>(
                `select id::text, full_name from public.profiles where id = any($1::uuid[])`,
                [attemptUserIds]
              )
            : []
        const profileMap = Object.fromEntries(
          attemptProfiles.map((p) => [p.id, p.full_name ?? '—'])
        )

        const sessionMetaMap = Object.fromEntries(
          examSessions.map((x) => [
            x.id,
            {
              code: x.code ?? '',
              title: x.title ?? 'Bài thi',
              practiceHomework: Boolean(x.is_practice_homework),
            },
          ])
        )

        initialExamAttempts = attempts.map((a) => ({
          id: a.id,
          sessionId: a.session_id,
          examCode: sessionMetaMap[a.session_id]?.code ?? '',
          examTitle: sessionMetaMap[a.session_id]?.title ?? 'Bài thi',
          studentName:
            (a.student_name && String(a.student_name).trim()) ||
            (a.user_id ? profileMap[a.user_id] ?? '—' : '—'),
          userId: a.user_id ? String(a.user_id) : null,
          score: Number(a.score ?? 0),
          maxScore: Number(a.max_score ?? 0),
          submittedAt: tsIso(a.submitted_at),
          gradingMeta: parseExamGradingMeta(a.grading_meta),
          practiceHomework: Boolean(sessionMetaMap[a.session_id]?.practiceHomework),
        }))

        const seenIds = new Set(baseMembers.map((m) => m.userId))
        const extras: ClassMemberPayload[] = []
        for (const a of attempts) {
          const uid = a.user_id ? String(a.user_id) : ''
          if (uid) {
            if (seenIds.has(uid)) continue
            seenIds.add(uid)
            const nm = String(a.student_name ?? '').trim()
            extras.push({
              userId: uid,
              name: nm || profileMap[uid] || '—',
              birthDate: null,
              kind: 'student',
              removable: false,
            })
          } else {
            const nm = String(a.student_name ?? '').trim()
            if (!nm) continue
            const synthetic = `exam-attempt:${a.id}`
            if (seenIds.has(synthetic)) continue
            seenIds.add(synthetic)
            extras.push({
              userId: synthetic,
              name: nm,
              birthDate: null,
              kind: 'student',
              removable: false,
            })
          }
        }
        if (extras.length > 0) {
          mergedMembers = [...baseMembers, ...extras]
        }
      }
    } else if (baseMembers.some((m) => m.userId === userId)) {
      const sessionsForStudent = await pgQuery<{
        id: string
        code: string | null
        title: string | null
        created_at: unknown
        status: string | null
        is_practice_homework: boolean | null
        teacher_id: string | null
        subject_id: string | null
        grade_level_id: string | null
        duration_minutes: number | null
        config: unknown
      }>(
        `select id::text, code, title, created_at, status::text, is_practice_homework,
                teacher_id::text, subject_id, grade_level_id, duration_minutes, config
         from public.exam_sessions
         where class_id = $1::uuid
         order by created_at desc
         limit 200`,
        [classId]
      )

      initialExamSessions = sessionsForStudent.map((x) => ({
        id: x.id,
        code: String(x.code ?? '').trim(),
        title: String(x.title ?? '').trim() || 'Bài thi',
        createdAt: x.created_at != null ? tsIso(x.created_at) : null,
        status: x.status != null ? String(x.status) : 'active',
        practiceHomework: Boolean(x.is_practice_homework),
        teacherId: String(x.teacher_id ?? ''),
        subjectId: String(x.subject_id ?? ''),
        gradeLevelId: String(x.grade_level_id ?? ''),
        durationMinutes: Number(x.duration_minutes) > 0 ? Number(x.duration_minutes) : 0,
        autoSyncedPending: Boolean(
          x.config &&
            typeof x.config === 'object' &&
            (x.config as Record<string, unknown>).autoSyncedPending === true
        ),
      }))

      const sessionIds = sessionsForStudent.map((x) => x.id)
      if (sessionIds.length > 0) {
        const myAttempts = await pgQuery<{
          id: string
          session_id: string
          user_id: string | null
          student_name: string | null
          score: unknown
          max_score: unknown
          submitted_at: unknown
          grading_meta: unknown
        }>(
          `select id::text, session_id::text, user_id::text, student_name, score, max_score,
                  submitted_at, grading_meta
           from public.exam_attempts
           where user_id = $1::uuid and session_id = any($2::uuid[])`,
          [userId, sessionIds]
        )

        const sessionMetaMap = Object.fromEntries(
          sessionsForStudent.map((x) => [
            x.id,
            {
              code: x.code ?? '',
              title: x.title ?? 'Bài thi',
              practiceHomework: Boolean(x.is_practice_homework),
            },
          ])
        )

        initialExamAttempts = myAttempts.map((a) => ({
          id: a.id,
          sessionId: a.session_id,
          examCode: String(sessionMetaMap[a.session_id]?.code ?? '').trim(),
          examTitle:
            String(sessionMetaMap[a.session_id]?.title ?? 'Bài thi').trim() || 'Bài thi',
          studentName: String(a.student_name ?? '').trim(),
          userId: a.user_id ? String(a.user_id) : null,
          score: Number(a.score ?? 0),
          maxScore: Number(a.max_score ?? 0),
          submittedAt: tsIso(a.submitted_at),
          gradingMeta: parseExamGradingMeta(a.grading_meta),
          practiceHomework: Boolean(sessionMetaMap[a.session_id]?.practiceHomework),
        }))
      }
    }

    const locale = getCurrentWebLocale()
    const identity = await fetchTeacherIdentity(userId, locale)
    const publicNames = await fetchTeacherPublicNames(
      [cls.teacher_id, ...classSubjects.map((s) => s.teacher_id)],
      locale
    )
    const ownerPublicName = publicNames.get(cls.teacher_id) ?? null
    if (isTeacher && identity.gender && identity.givenName) {
      await saveTeacherIdentity({
        userId,
        fullName: identity.givenName,
        gender: identity.gender,
      })
    }

    const classKind = cls.class_kind === 'tutoring' ? 'tutoring' : 'school'
    const tuition =
      classKind === 'tutoring'
        ? await loadClassTuitionViewPg({
            classId,
            viewerUserId: userId,
            isOwner,
          })
        : null

    return {
      cls: {
        id: cls.id,
        name: String(cls.name ?? ''),
        join_code: String(cls.join_code ?? ''),
        teacher_id: cls.teacher_id,
        grade_level_id: cls.grade_level_id,
        subject_label: cls.subject_label,
        teacher_display_name: ownerPublicName ?? cls.teacher_display_name,
        class_kind: classKind,
      },
      isTeacher,
      isOwner,
      isSubjectTeacher,
      viewerUserId: userId,
      viewerTeacherPublicName: identity.publicName,
      viewerTeacherGivenName: identity.givenName,
      viewerTeacherGender: identity.gender,
      classSubjects: classSubjects.map((s) => ({
        subjectId: s.subject_id,
        subjectLabel: s.subject_label,
        teacherId: s.teacher_id,
        teacherDisplayName: publicNames.get(s.teacher_id) ?? s.teacher_display_name,
      })),
      schoolName,
      subjectNames,
      members: mergedMembers,
      studentEntryPath,
      initialExamAttempts,
      initialExamSessions,
      tuition,
    }
  } catch (e) {
    console.error('[load-class-detail-payload]', e)
    return null
  }
}
