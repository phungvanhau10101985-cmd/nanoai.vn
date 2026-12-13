export type RosterSubjectInput = {
  subjectId: string
  subjectLabel: string
  teacherId: string
  teacherDisplayName?: string | null
}

export type RosterExamSessionInput = {
  id: string
  practiceHomework?: boolean
  teacherId?: string
  subjectId?: string
}

export type RosterExamAttemptInput = {
  sessionId: string
  userId: string | null
  score: number
  maxScore: number
  practiceHomework?: boolean
}

export type RosterMemberInput = {
  userId: string
  name: string
  birthDate: string | null
  kind: 'student' | 'teacher_member'
  removable: boolean
  studentCode?: string | null
  accountLinked?: boolean
  loginCode?: string | null
}

export type RosterSubjectScoreLine = {
  key: string
  subjectId: string
  label: string
  points: number | null
}

export type RosterLearningInfo = {
  completedLessons: number
  totalTaughtLessons: number
  masteredLessons: number
  needsSupportLessons: number
  inProgressLessons: number
  totalStars: number
  avgFirstTryAccuracy: number | null
}

export type RosterFilterKey = 'all' | 'selected' | 'needs-support' | 'not-joined'

export function normalizeRosterSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function memberMatchesRosterQuery(member: RosterMemberInput, rawQuery: string): boolean {
  const q = normalizeRosterSearchText(rawQuery)
  if (!q) return true
  const haystack = [
    member.name,
    member.studentCode ?? '',
    member.loginCode ?? '',
  ]
    .map(normalizeRosterSearchText)
    .join(' ')
  return haystack.includes(q)
}

/**
 * Xây danh sách điểm trung bình theo môn cho từng học sinh, đã lọc & gộp trùng môn:
 * - Khi đang ở trong 1 môn (`focusSubject != null`): chỉ tính đúng môn + giáo viên đó.
 * - Khi giáo viên xem toàn lớp (`!focusSubject && isTeacher`): chỉ giữ môn thuộc chính giáo viên
 *   đang đăng nhập (vì server chỉ nạp bài thi của giáo viên đó; tránh hiện lặp "Toán học — Chưa có điểm"
 *   từ bản ghi giáo viên khác cùng dạy môn trong lớp).
 * - Khi vẫn có nhiều dòng trùng `subjectId`: gộp điểm theo `subjectId` để mỗi môn chỉ xuất hiện 1 lần.
 */
export function buildRosterSubjectScores(params: {
  classSubjects: RosterSubjectInput[]
  members: RosterMemberInput[]
  examSessions: RosterExamSessionInput[]
  examAttempts: RosterExamAttemptInput[]
  focusSubject: { subjectId: string; teacherId: string } | null
  isTeacher: boolean
  viewerUserId: string
  resolveLabel: (subject: RosterSubjectInput) => string
}): Map<string, RosterSubjectScoreLine[]> {
  const {
    classSubjects,
    members,
    examSessions,
    examAttempts,
    focusSubject,
    isTeacher,
    viewerUserId,
    resolveLabel,
  } = params

  let scopedSubjects: RosterSubjectInput[]
  if (focusSubject) {
    scopedSubjects = classSubjects.filter(
      (s) => s.subjectId === focusSubject.subjectId && s.teacherId === focusSubject.teacherId
    )
  } else if (isTeacher) {
    const own = classSubjects.filter((s) => s.teacherId === viewerUserId)
    scopedSubjects = own.length > 0 ? own : classSubjects
  } else {
    scopedSubjects = classSubjects
  }

  // Gộp theo subjectId để không bao giờ hiển thị lặp 2 pill cùng một môn trên 1 học sinh
  const subjectGroups: Array<{
    subjectId: string
    label: string
    teacherIds: Set<string>
  }> = []
  const groupBySubjectId = new Map<string, (typeof subjectGroups)[number]>()

  for (const sub of scopedSubjects) {
    const sid = String(sub.subjectId ?? '').trim()
    if (!sid) continue
    const existing = groupBySubjectId.get(sid)
    if (existing) {
      existing.teacherIds.add(sub.teacherId)
    } else {
      const group = {
        subjectId: sid,
        label: resolveLabel(sub),
        teacherIds: new Set([sub.teacherId]),
      }
      groupBySubjectId.set(sid, group)
      subjectGroups.push(group)
    }
  }

  const sessionById = new Map(examSessions.map((s) => [s.id, s]))
  const byUser = new Map<string, RosterSubjectScoreLine[]>()

  for (const member of members) {
    if (member.kind !== 'student') continue
    const lines: RosterSubjectScoreLine[] = subjectGroups.map((group) => {
      let score = 0
      let max = 0
      for (const attempt of examAttempts) {
        if (attempt.userId !== member.userId || attempt.practiceHomework) continue
        const session = sessionById.get(attempt.sessionId)
        if (!session || session.practiceHomework) continue
        if (session.subjectId !== group.subjectId) continue
        if (session.teacherId && !group.teacherIds.has(session.teacherId)) continue
        score += attempt.score
        max += attempt.maxScore
      }
      const points = max > 0 ? Math.round((score / max) * 100) / 10 : null
      return {
        key: group.subjectId,
        subjectId: group.subjectId,
        label: group.label,
        points,
      }
    })
    byUser.set(member.userId, lines)
  }

  return byUser
}

export function filterAndSortRosterMembers<T extends RosterMemberInput>(params: {
  members: T[]
  query: string
  filter: RosterFilterKey
  selectedTokens: ReadonlySet<string>
  tokenByUserId: ReadonlyMap<string, string>
  learningByUserId?: Record<string, RosterLearningInfo> | null
  sortBySupport?: boolean
}): T[] {
  const {
    members,
    query,
    filter,
    selectedTokens,
    tokenByUserId,
    learningByUserId,
    sortBySupport = false,
  } = params

  const filtered = members.filter((m) => {
    if (!memberMatchesRosterQuery(m, query)) return false
    if (filter === 'selected') {
      const token = tokenByUserId.get(m.userId)
      return Boolean(token && selectedTokens.has(token))
    }
    if (filter === 'not-joined') {
      return m.kind === 'student' && m.accountLinked === false
    }
    if (filter === 'needs-support') {
      const info = learningByUserId?.[m.userId]
      return Boolean(info && info.needsSupportLessons > 0)
    }
    return true
  })

  if (!sortBySupport || !learningByUserId) return filtered

  return [...filtered].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'teacher_member' ? -1 : 1
    const la = learningByUserId[a.userId]
    const lb = learningByUserId[b.userId]
    const sa = la?.needsSupportLessons ?? 0
    const sb = lb?.needsSupportLessons ?? 0
    if (sb !== sa) return sb - sa
    const ca = la?.completedLessons ?? 0
    const cb = lb?.completedLessons ?? 0
    if (cb !== ca) return cb - ca
    return a.name.localeCompare(b.name, 'vi')
  })
}
