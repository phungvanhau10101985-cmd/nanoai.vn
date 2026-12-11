import { isGradedStepType, type LearningPathJson, type LearningStep } from './path-schema'

export type StudentMasteryStatus = 'mastered' | 'needs_support' | 'in_progress' | 'not_started'

export type ReportRosterStudent = {
  userId: string
  name: string
  studentCode?: string | null
  sortNo?: number | null
}

export type ReportProgressInput = {
  userId: string
  currentStep: number
  firstTryCorrect: number
  firstTryTotal: number
  stars: number
  bestStars: number
  completedRuns: number
  startedAt: string
  completedAt: string | null
  updatedAt: string
}

export type ReportAttemptInput = {
  id: string
  userId: string
  itemId: string
  conceptKey: string
  correct: boolean
  isSibling: boolean
  answerJson: unknown
  ms: number | null
  createdAt: string
}

export type ReportConceptMasteryInput = {
  userId: string
  conceptKey: string
  box: number
  mastery: number
}

export type StudentAttemptDetail = {
  tryNo: number
  correct: boolean
  answerText: string
  ms: number | null
  rushed: boolean
  createdAt: string
}

export type StudentStepJourney = {
  stepId: string
  stepOrder: number
  stepType: LearningStep['type']
  conceptKey: string
  conceptTitle: string
  promptText: string
  expectedAnswerText: string
  firstTryCorrect: boolean | null
  solved: boolean
  wrongCount: number
  totalMs: number
  attempts: StudentAttemptDetail[]
}

export type StudentReportRow = {
  userId: string
  name: string
  studentCode: string | null
  sortNo: number | null
  status: StudentMasteryStatus
  currentStep: number
  totalSteps: number
  firstTryCorrect: number
  firstTryTotal: number
  firstTryAccuracy: number | null
  stars: number
  bestStars: number
  completedRuns: number
  wrongAttempts: number
  maxTriesOnStep: number
  totalMs: number
  rushedFlag: boolean
  lastActiveAt: string | null
  completedAt: string | null
  conceptMastery: Array<{
    key: string
    title: string
    mastery: number | null
    firstTryCorrect: number
    firstTryTotal: number
  }>
  journey: StudentStepJourney[]
}

export type ConceptClassStat = {
  key: string
  title: string
  summary: string
  avgMastery: number | null
  firstTryAccuracy: number | null
  weakStudentCount: number
  practicedStudentCount: number
}

export type HardQuestionStat = {
  stepId: string
  stepOrder: number
  stepType: LearningStep['type']
  conceptKey: string
  conceptTitle: string
  promptText: string
  expectedAnswerText: string
  firstTryTotal: number
  firstTryWrongCount: number
  wrongRate: number
  topWrongAnswer: { text: string; count: number } | null
}

export type LessonTeacherReport = {
  summary: {
    totalStudents: number
    completedCount: number
    masteredCount: number
    needsSupportCount: number
    inProgressCount: number
    notStartedCount: number
    avgFirstTryAccuracy: number | null
  }
  conceptStats: ConceptClassStat[]
  hardestQuestions: HardQuestionStat[]
  students: StudentReportRow[]
}

const RUSHED_WRONG_MS = 2500

export function stepPromptPreview(step: LearningStep): string {
  switch (step.type) {
    case 'mcq':
      return step.question
    case 'true_false':
      return step.statement
    case 'fill_blank':
      return step.sentence
    case 'match_pairs':
    case 'order_steps':
    case 'categorize':
    case 'hook':
      return step.prompt
    case 'concept_card':
    case 'recap':
      return step.heading
  }
}

export function stepExpectedAnswerPreview(step: LearningStep): string {
  switch (step.type) {
    case 'mcq': {
      const label = String.fromCharCode(65 + step.correctIndex)
      return `${label}. ${step.options[step.correctIndex] ?? ''}`
    }
    case 'true_false':
      return step.correctAnswer ? 'ĐÚNG' : 'SAI'
    case 'fill_blank':
      return step.correctWord
    case 'match_pairs':
      return step.pairs.map((p) => `${p.left} ↔ ${p.right}`).join(' · ')
    case 'order_steps':
      return step.correctOrder.map((t, i) => `${i + 1}. ${t}`).join(' → ')
    case 'categorize':
      return step.categories
        .map((cat, ci) => {
          const items = step.items
            .filter((it) => it.categoryIndex === ci)
            .map((it) => it.text)
            .join(', ')
          return `${cat}: ${items}`
        })
        .join(' | ')
    default:
      return ''
  }
}

export function formatStudentAnswerPreview(step: LearningStep | undefined, rawAnswer: unknown): string {
  if (!rawAnswer || typeof rawAnswer !== 'object') return '—'
  const a = rawAnswer as Record<string, unknown>
  const kind = String(a.kind ?? '')

  if (kind === 'mcq' && typeof a.selectedIndex === 'number') {
    const idx = a.selectedIndex
    const letter = String.fromCharCode(65 + idx)
    const optText = step?.type === 'mcq' ? step.options[idx] : undefined
    return optText ? `${letter}. ${optText}` : `Đáp án ${letter}`
  }

  if (kind === 'true_false' && typeof a.answer === 'boolean') {
    return a.answer ? 'ĐÚNG' : 'SAI'
  }

  if (kind === 'fill_blank' && typeof a.word === 'string') {
    return a.word
  }

  if (kind === 'match_pairs' && Array.isArray(a.pairs)) {
    return a.pairs
      .map((p) => {
        if (!p || typeof p !== 'object') return ''
        const row = p as { left?: unknown; right?: unknown }
        return `${String(row.left ?? '')} ↔ ${String(row.right ?? '')}`
      })
      .filter(Boolean)
      .join(' · ')
  }

  if (kind === 'order_steps' && Array.isArray(a.order)) {
    return a.order.map((x, i) => `${i + 1}. ${String(x ?? '')}`).join(' → ')
  }

  if (kind === 'categorize' && Array.isArray(a.assignments)) {
    const cats = step?.type === 'categorize' ? step.categories : []
    return a.assignments
      .map((row) => {
        if (!row || typeof row !== 'object') return ''
        const r = row as { text?: unknown; categoryIndex?: unknown }
        const cIdx = Number(r.categoryIndex)
        const catName = cats[cIdx] ?? `Nhóm ${cIdx + 1}`
        return `${String(r.text ?? '')} → ${catName}`
      })
      .filter(Boolean)
      .join(' · ')
  }

  if (kind === 'sibling' && typeof a.selectedIndex === 'number') {
    const letter = String.fromCharCode(65 + a.selectedIndex)
    return `Câu phụ: ${letter}`
  }

  return 'Đã gửi'
}

export function classifyStudentMastery(input: {
  completed: boolean
  started: boolean
  firstTryCorrect: number
  firstTryTotal: number
  maxTriesOnStep: number
}): StudentMasteryStatus {
  if (!input.completed) {
    return input.started ? 'in_progress' : 'not_started'
  }
  const acc = input.firstTryTotal > 0 ? input.firstTryCorrect / input.firstTryTotal : 1
  if (acc >= 0.8 && input.maxTriesOnStep < 3) {
    return 'mastered'
  }
  return 'needs_support'
}

export function detectRushedGuessing(attempts: Array<{ correct: boolean; ms: number | null }>): boolean {
  let fastWrong = 0
  for (const a of attempts) {
    if (!a.correct && a.ms != null && a.ms > 0 && a.ms < RUSHED_WRONG_MS) {
      fastWrong++
    }
  }
  return fastWrong >= 2
}

const STATUS_SORT_WEIGHT: Record<StudentMasteryStatus, number> = {
  needs_support: 0,
  in_progress: 1,
  mastered: 2,
  not_started: 3,
}

export function buildLessonTeacherReport(input: {
  path: LearningPathJson
  roster: ReportRosterStudent[]
  progressRows: ReportProgressInput[]
  attempts: ReportAttemptInput[]
  masteryRows: ReportConceptMasteryInput[]
}): LessonTeacherReport {
  const { path, roster, progressRows, attempts, masteryRows } = input
  const totalSteps = path.steps.length
  const conceptMap = new Map(path.concepts.map((c) => [c.key, c]))
  const stepById = new Map(path.steps.map((s, idx) => [s.id, { step: s, order: idx + 1 }]))
  const gradedSteps = path.steps
    .map((s, idx) => ({ step: s, order: idx + 1 }))
    .filter(({ step }) => isGradedStepType(step.type))

  const progressByUser = new Map(progressRows.map((p) => [p.userId, p]))
  const attemptsByUser = new Map<string, ReportAttemptInput[]>()
  for (const att of attempts) {
    const list = attemptsByUser.get(att.userId) ?? []
    list.push(att)
    attemptsByUser.set(att.userId, list)
  }
  for (const list of attemptsByUser.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }

  const masteryByUser = new Map<string, Map<string, ReportConceptMasteryInput>>()
  for (const m of masteryRows) {
    let mMap = masteryByUser.get(m.userId)
    if (!mMap) {
      mMap = new Map()
      masteryByUser.set(m.userId, mMap)
    }
    mMap.set(m.conceptKey, m)
  }

  // Thống kê câu khó toàn lớp (chỉ tính lần thử đầu tiên của từng HS trên từng câu)
  const questionFirstTries = new Map<
    string,
    { total: number; wrong: number; wrongAnswers: Map<string, number> }
  >()
  const conceptFirstTries = new Map<string, { correct: number; total: number }>()
  const conceptMasteryAccumulator = new Map<string, { sum: number; count: number; weak: number }>()

  const students: StudentReportRow[] = roster.map((student) => {
    const prog = progressByUser.get(student.userId)
    const userAttempts = (attemptsByUser.get(student.userId) ?? []).filter((a) => !a.isSibling)
    const userMasteryMap = masteryByUser.get(student.userId)

    // Gom attempt theo từng bước
    const attemptsByStep = new Map<string, ReportAttemptInput[]>()
    for (const att of userAttempts) {
      const list = attemptsByStep.get(att.itemId) ?? []
      list.push(att)
      attemptsByStep.set(att.itemId, list)
    }

    let wrongAttempts = 0
    let maxTriesOnStep = 0
    let totalMs = 0
    let derivedFirstTryCorrect = 0
    let derivedFirstTryTotal = 0

    const studentConceptFirst = new Map<string, { correct: number; total: number }>()

    const journey: StudentStepJourney[] = gradedSteps.map(({ step, order }) => {
      const stepAtts = attemptsByStep.get(step.id) ?? []
      if (stepAtts.length > maxTriesOnStep) maxTriesOnStep = stepAtts.length

      let stepWrong = 0
      let stepMs = 0
      let solved = false
      const details: StudentAttemptDetail[] = stepAtts.map((a, i) => {
        if (!a.correct) stepWrong++
        else solved = true
        if (a.ms != null && a.ms > 0) stepMs += a.ms
        return {
          tryNo: i + 1,
          correct: a.correct,
          answerText: formatStudentAnswerPreview(step, a.answerJson),
          ms: a.ms,
          rushed: !a.correct && a.ms != null && a.ms > 0 && a.ms < RUSHED_WRONG_MS,
          createdAt: a.createdAt,
        }
      })

      wrongAttempts += stepWrong
      totalMs += stepMs

      let firstTryCorrect: boolean | null = null
      if (stepAtts.length > 0) {
        const first = stepAtts[0]
        firstTryCorrect = first.correct
        derivedFirstTryTotal += 1
        if (first.correct) derivedFirstTryCorrect += 1

        // Cập nhật thống kê câu khó toàn lớp
        const qStat = questionFirstTries.get(step.id) ?? {
          total: 0,
          wrong: 0,
          wrongAnswers: new Map<string, number>(),
        }
        qStat.total += 1
        if (!first.correct) {
          qStat.wrong += 1
          const ansText = details[0]?.answerText || 'Khác'
          qStat.wrongAnswers.set(ansText, (qStat.wrongAnswers.get(ansText) ?? 0) + 1)
        }
        questionFirstTries.set(step.id, qStat)

        // Cập nhật thống kê khái niệm
        const cAll = conceptFirstTries.get(step.conceptKey) ?? { correct: 0, total: 0 }
        cAll.total += 1
        if (first.correct) cAll.correct += 1
        conceptFirstTries.set(step.conceptKey, cAll)

        const cStu = studentConceptFirst.get(step.conceptKey) ?? { correct: 0, total: 0 }
        cStu.total += 1
        if (first.correct) cStu.correct += 1
        studentConceptFirst.set(step.conceptKey, cStu)
      }

      return {
        stepId: step.id,
        stepOrder: order,
        stepType: step.type,
        conceptKey: step.conceptKey,
        conceptTitle: conceptMap.get(step.conceptKey)?.title ?? step.conceptKey,
        promptText: stepPromptPreview(step),
        expectedAnswerText: stepExpectedAnswerPreview(step),
        firstTryCorrect,
        solved,
        wrongCount: stepWrong,
        totalMs: stepMs,
        attempts: details,
      }
    })

    const completed = Boolean(prog?.completedAt) || (prog?.completedRuns ?? 0) > 0
    const started = Boolean(prog && (prog.currentStep > 0 || prog.firstTryTotal > 0)) || userAttempts.length > 0

    // Ưu tiên tỉ lệ từ attempt thực tế nếu có (chính xác kể cả sau khi replay)
    const firstTryTotal = derivedFirstTryTotal > 0 ? derivedFirstTryTotal : prog?.firstTryTotal ?? 0
    const firstTryCorrect = derivedFirstTryTotal > 0 ? derivedFirstTryCorrect : prog?.firstTryCorrect ?? 0
    const firstTryAccuracy =
      firstTryTotal > 0 ? Math.round((firstTryCorrect / firstTryTotal) * 100) : null

    const status = classifyStudentMastery({
      completed,
      started,
      firstTryCorrect,
      firstTryTotal,
      maxTriesOnStep,
    })

    const conceptMastery = path.concepts.map((c) => {
      const mRow = userMasteryMap?.get(c.key)
      const cStu = studentConceptFirst.get(c.key) ?? { correct: 0, total: 0 }
      const score =
        mRow != null
          ? mRow.mastery
          : cStu.total > 0
            ? Math.round((cStu.correct / cStu.total) * 100)
            : null

      if (score != null) {
        const acc = conceptMasteryAccumulator.get(c.key) ?? { sum: 0, count: 0, weak: 0 }
        acc.sum += score
        acc.count += 1
        if (score < 70) acc.weak += 1
        conceptMasteryAccumulator.set(c.key, acc)
      }

      return {
        key: c.key,
        title: c.title,
        mastery: score,
        firstTryCorrect: cStu.correct,
        firstTryTotal: cStu.total,
      }
    })

    const lastAttemptAt = userAttempts.length > 0 ? userAttempts[userAttempts.length - 1].createdAt : null
    const lastActiveAt = lastAttemptAt ?? prog?.updatedAt ?? null

    return {
      userId: student.userId,
      name: student.name,
      studentCode: student.studentCode ?? null,
      sortNo: student.sortNo ?? null,
      status,
      currentStep: prog?.currentStep ?? 0,
      totalSteps,
      firstTryCorrect,
      firstTryTotal,
      firstTryAccuracy,
      stars: prog?.stars ?? 0,
      bestStars: prog?.bestStars ?? 0,
      completedRuns: prog?.completedRuns ?? 0,
      wrongAttempts,
      maxTriesOnStep,
      totalMs,
      rushedFlag: detectRushedGuessing(userAttempts),
      lastActiveAt,
      completedAt: prog?.completedAt ?? null,
      conceptMastery,
      journey,
    }
  })

  students.sort((a, b) => {
    const wa = STATUS_SORT_WEIGHT[a.status]
    const wb = STATUS_SORT_WEIGHT[b.status]
    if (wa !== wb) return wa - wb
    if (a.status === 'needs_support' && b.status === 'needs_support') {
      const accA = a.firstTryAccuracy ?? 0
      const accB = b.firstTryAccuracy ?? 0
      if (accA !== accB) return accA - accB
    }
    const sa = a.sortNo ?? 100000
    const sb = b.sortNo ?? 100000
    if (sa !== sb) return sa - sb
    return a.name.localeCompare(b.name, 'vi')
  })

  const masteredCount = students.filter((s) => s.status === 'mastered').length
  const needsSupportCount = students.filter((s) => s.status === 'needs_support').length
  const inProgressCount = students.filter((s) => s.status === 'in_progress').length
  const notStartedCount = students.filter((s) => s.status === 'not_started').length
  const completedCount = masteredCount + needsSupportCount

  const accuracySamples = students
    .map((s) => s.firstTryAccuracy)
    .filter((v): v is number => v != null)
  const avgFirstTryAccuracy =
    accuracySamples.length > 0
      ? Math.round(accuracySamples.reduce((a, b) => a + b, 0) / accuracySamples.length)
      : null

  const conceptStats: ConceptClassStat[] = path.concepts
    .map((c) => {
      const acc = conceptMasteryAccumulator.get(c.key)
      const ft = conceptFirstTries.get(c.key)
      return {
        key: c.key,
        title: c.title,
        summary: c.summary,
        avgMastery: acc && acc.count > 0 ? Math.round(acc.sum / acc.count) : null,
        firstTryAccuracy: ft && ft.total > 0 ? Math.round((ft.correct / ft.total) * 100) : null,
        weakStudentCount: acc?.weak ?? 0,
        practicedStudentCount: acc?.count ?? 0,
      }
    })
    .sort((a, b) => (a.avgMastery ?? 999) - (b.avgMastery ?? 999))

  const hardestQuestions: HardQuestionStat[] = []
  for (const [stepId, stat] of questionFirstTries.entries()) {
    if (stat.wrong === 0 || stat.total === 0) continue
    const entry = stepById.get(stepId)
    if (!entry) continue
    let topWrong: { text: string; count: number } | null = null
    for (const [text, count] of stat.wrongAnswers.entries()) {
      if (!topWrong || count > topWrong.count) {
        topWrong = { text, count }
      }
    }
    hardestQuestions.push({
      stepId,
      stepOrder: entry.order,
      stepType: entry.step.type,
      conceptKey: entry.step.conceptKey,
      conceptTitle: conceptMap.get(entry.step.conceptKey)?.title ?? entry.step.conceptKey,
      promptText: stepPromptPreview(entry.step),
      expectedAnswerText: stepExpectedAnswerPreview(entry.step),
      firstTryTotal: stat.total,
      firstTryWrongCount: stat.wrong,
      wrongRate: Math.round((stat.wrong / stat.total) * 100),
      topWrongAnswer: topWrong,
    })
  }
  hardestQuestions.sort((a, b) => b.wrongRate - a.wrongRate || b.firstTryWrongCount - a.firstTryWrongCount)

  return {
    summary: {
      totalStudents: students.length,
      completedCount,
      masteredCount,
      needsSupportCount,
      inProgressCount,
      notStartedCount,
      avgFirstTryAccuracy,
    },
    conceptStats,
    hardestQuestions,
    students,
  }
}
