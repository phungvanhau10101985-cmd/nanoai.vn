'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  MessageSquareShare,
  Pencil,
  Search,
  Send,
  Star,
  Users,
  X,
  XCircle,
  Zap,
} from 'lucide-react'
import type {
  LessonTeacherReport,
  StudentMasteryStatus,
  StudentReportRow,
} from '@/lib/learning/report-metrics'
import {
  buildParentZaloReportText,
  downloadParentReportCardPng,
} from '@/components/learning/parent-report-share'

const STATUS_META: Record<
  StudentMasteryStatus,
  { label: string; badgeClass: string; cardActiveClass: string }
> = {
  mastered: {
    label: 'Nắm vững',
    badgeClass:
      'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
    cardActiveClass:
      'border-emerald-500 ring-2 ring-emerald-400/40 bg-emerald-50/70 dark:bg-emerald-950/35',
  },
  needs_support: {
    label: 'Chưa vững',
    badgeClass: 'bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200',
    cardActiveClass:
      'border-rose-500 ring-2 ring-rose-400/40 bg-rose-50/70 dark:bg-rose-950/35',
  },
  in_progress: {
    label: 'Đang ôn dở',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
    cardActiveClass:
      'border-amber-500 ring-2 ring-amber-400/40 bg-amber-50/70 dark:bg-amber-950/35',
  },
  not_started: {
    label: 'Chưa ôn',
    badgeClass: 'bg-muted text-muted-foreground',
    cardActiveClass: 'border-slate-500 ring-2 ring-slate-400/40 bg-muted/60',
  },
}

const STEP_TYPE_SHORT: Record<string, string> = {
  mcq: 'Trắc nghiệm',
  true_false: 'Đúng/Sai',
  fill_blank: 'Điền từ',
  match_pairs: 'Ghép cặp',
  order_steps: 'Sắp xếp',
  categorize: 'Phân loại',
}

function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const sec = Math.round(ms / 1000)
  if (sec < 60) return `${sec} giây`
  const min = Math.floor(sec / 60)
  const rem = sec % 60
  return rem > 0 ? `${min}p ${rem}s` : `${min} phút`
}

function formatShortSeconds(ms: number | null): string {
  if (ms == null || ms <= 0) return ''
  const sec = ms / 1000
  return sec < 10 ? `${sec.toFixed(1)}s` : `${Math.round(sec)}s`
}

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function masteryBarColor(score: number | null): string {
  if (score == null) return 'bg-muted-foreground/30'
  if (score >= 80) return 'bg-emerald-500'
  if (score >= 55) return 'bg-amber-500'
  return 'bg-rose-500'
}

function toLocalDatetimeInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function LessonReportClient({
  classId,
  subjectId,
  curriculumId,
  lessonNo,
  pathId,
  assignmentId,
  initialDueAt,
  className,
  subjectLabel,
  subjectBadgeClass,
  lessonLabel,
  pathTitle,
  report,
  backHref,
  editHref,
  previewHref,
}: {
  classId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
  pathId: string
  assignmentId: string
  initialDueAt?: string | null
  className: string
  subjectLabel?: string
  subjectBadgeClass?: string
  lessonLabel: string
  pathTitle: string
  report: LessonTeacherReport
  backHref: string
  editHref: string
  previewHref: string
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | StudentMasteryStatus>('all')
  const [search, setSearch] = useState('')
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [journeyOnlyWrong, setJourneyOnlyWrong] = useState(false)
  const [copiedNotStarted, setCopiedNotStarted] = useState(false)
  const [dueInput, setDueInput] = useState(() => toLocalDatetimeInputValue(initialDueAt))
  const [savingDue, setSavingDue] = useState(false)
  const [dueMsg, setDueMsg] = useState<string | null>(null)
  const [sendingRemedial, setSendingRemedial] = useState(false)
  const [remedialMsg, setRemedialMsg] = useState<string | null>(null)
  const [copiedParent, setCopiedParent] = useState(false)

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return report.students.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false
      if (q) {
        const hay = `${s.name} ${s.studentCode ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [report.students, statusFilter, search])

  const selectedStudent: StudentReportRow | null = useMemo(() => {
    if (!selectedStudentId) return null
    return report.students.find((s) => s.userId === selectedStudentId) ?? null
  }, [report.students, selectedStudentId])

  const completionPct =
    report.summary.totalStudents > 0
      ? Math.round((report.summary.completedCount / report.summary.totalStudents) * 100)
      : 0

  const copyNotStartedList = async () => {
    const names = report.students
      .filter((s) => s.status === 'not_started')
      .map((s, i) => `${i + 1}. ${s.name}`)
    if (names.length === 0) return
    const text = `Danh sách chưa ôn ${lessonLabel} (${className}):\n${names.join('\n')}`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedNotStarted(true)
      window.setTimeout(() => setCopiedNotStarted(false), 2500)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleSaveDueDate = async (clear = false) => {
    setSavingDue(true)
    setDueMsg(null)
    try {
      const nextVal = clear ? '' : dueInput
      const res = await fetch('/api/lop/learning/due-date', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignmentId,
          dueAt: nextVal ? new Date(nextVal).toISOString() : '',
        }),
      })
      if (res.ok) {
        if (clear) setDueInput('')
        setDueMsg(clear ? 'Đã bỏ hạn hoàn thành.' : 'Đã lưu hạn ôn bài cho lớp!')
      } else {
        setDueMsg('Không lưu được hạn hoàn thành.')
      }
    } finally {
      setSavingDue(false)
    }
  }

  const weakStudents = useMemo(
    () =>
      report.students.filter(
        (s) =>
          s.status === 'needs_support' &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.userId)
      ),
    [report.students]
  )

  const handleAssignRemedial = async () => {
    if (weakStudents.length === 0 || sendingRemedial) return
    setSendingRemedial(true)
    setRemedialMsg(null)
    try {
      const stepIds = report.hardestQuestions.slice(0, 6).map((q) => q.stepId)
      const res = await fetch('/api/lop/learning/remedial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          subjectId,
          curriculumId,
          lessonNo,
          pathId,
          title: `Luyện bổ trợ · ${lessonLabel}`,
          stepIds,
          targetUserIds: weakStudents.map((s) => s.userId),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setRemedialMsg(
          `Đã gửi bài luyện bổ trợ + thông báo riêng cho ${data.targetCount ?? weakStudents.length} HS chưa vững!`
        )
      } else {
        setRemedialMsg(data?.error || 'Không giao được bài luyện bổ trợ.')
      }
    } finally {
      setSendingRemedial(false)
    }
  }

  const handleCopyParentMsg = async (student: StudentReportRow) => {
    const msg = buildParentZaloReportText({
      className,
      subjectLabel: subjectLabel ?? '',
      lessonLabel,
      student,
    })
    try {
      await navigator.clipboard.writeText(msg)
      setCopiedParent(true)
      window.setTimeout(() => setCopiedParent(false), 2500)
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Danh sách ôn bài
            </Link>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
              {className}
            </span>
            {subjectLabel ? (
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                  subjectBadgeClass ?? 'bg-sky-600 text-white'
                }`}
              >
                Môn {subjectLabel}
              </span>
            ) : null}
          </div>
          <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
            Báo cáo ôn tập · {lessonLabel}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{pathTitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={previewHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Eye className="h-3.5 w-3.5" />
            Xem thử
          </Link>
          <Link
            href={editHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-950 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-100"
          >
            <Pencil className="h-3.5 w-3.5" />
            Sửa lộ trình
          </Link>
        </div>
      </div>

      {/* TẦNG 1: Tổng quan & 4 thẻ lọc */}
      <section className="mb-6 space-y-3">
        {/* Công cụ nhanh của giáo viên: Đặt hạn ôn + Giao luyện riêng HS chưa vững */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <CalendarClock className="h-4 w-4 text-sky-600" />
              Hạn ôn bài:
            </span>
            <input
              type="datetime-local"
              value={dueInput}
              onChange={(e) => setDueInput(e.target.value)}
              className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground"
            />
            <button
              type="button"
              disabled={savingDue || !dueInput}
              onClick={() => handleSaveDueDate(false)}
              className="rounded-lg bg-sky-600 px-3 py-1 font-semibold text-white hover:bg-sky-700 disabled:opacity-40"
            >
              Lưu hạn
            </button>
            {dueInput ? (
              <button
                type="button"
                disabled={savingDue}
                onClick={() => handleSaveDueDate(true)}
                className="text-muted-foreground hover:text-foreground"
              >
                Bỏ hạn
              </button>
            ) : null}
            {dueMsg ? <span className="font-medium text-emerald-700 dark:text-emerald-300">{dueMsg}</span> : null}
          </div>

          {weakStudents.length > 0 ? (
            <button
              type="button"
              disabled={sendingRemedial}
              onClick={handleAssignRemedial}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingRemedial
                ? 'Đang gửi...'
                : `Giao luyện riêng cho ${weakStudents.length} HS chưa vững`}
            </button>
          ) : null}
        </div>
        {remedialMsg ? (
          <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            {remedialMsg}
          </p>
        ) : null}

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-2 font-semibold text-foreground">
              <Users className="h-4 w-4 text-sky-600" />
              Tiến độ ôn tập cả lớp: {report.summary.completedCount}/{report.summary.totalStudents} học sinh hoàn thành ({completionPct}%)
            </span>
            {report.summary.avgFirstTryAccuracy != null ? (
              <span className="text-xs font-semibold text-muted-foreground">
                Đúng ngay lần đầu TB:{' '}
                <strong className="text-foreground">{report.summary.avgFirstTryAccuracy}%</strong>
              </span>
            ) : null}
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              {
                key: 'mastered' as const,
                title: 'Nắm vững',
                count: report.summary.masteredCount,
                sub: 'Đúng lần đầu ≥ 80%',
                numCls: 'text-emerald-600 dark:text-emerald-400',
              },
              {
                key: 'needs_support' as const,
                title: 'Chưa vững',
                count: report.summary.needsSupportCount,
                sub: 'Cần củng cố / thử lại nhiều',
                numCls: 'text-rose-600 dark:text-rose-400',
              },
              {
                key: 'in_progress' as const,
                title: 'Đang ôn dở',
                count: report.summary.inProgressCount,
                sub: 'Chưa hoàn thành bài',
                numCls: 'text-amber-600 dark:text-amber-400',
              },
              {
                key: 'not_started' as const,
                title: 'Chưa ôn',
                count: report.summary.notStartedCount,
                sub: 'Chưa mở tiết này',
                numCls: 'text-muted-foreground',
              },
            ] as const
          ).map((card) => {
            const active = statusFilter === card.key
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setStatusFilter((cur) => (cur === card.key ? 'all' : card.key))}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? STATUS_META[card.key].cardActiveClass
                    : 'border-border bg-card hover:bg-muted/40'
                }`}
              >
                <p className="text-xs font-semibold text-muted-foreground">{card.title}</p>
                <p className={`mt-1 text-2xl font-extrabold ${card.numCls}`}>{card.count}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{card.sub}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* TẦNG 2: Khái niệm yếu & Top câu hay sai nhất */}
      <section className="mb-6 grid gap-4 lg:grid-cols-2">
        {/* Khái niệm của tiết */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-bold text-foreground">
            Mức nắm vững theo từng khái niệm (yếu nhất lên đầu)
          </h2>
          <div className="space-y-3">
            {report.conceptStats.map((c) => (
              <div key={c.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground">{c.title}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {c.avgMastery != null ? `${c.avgMastery}%` : 'Chưa có dữ liệu'}
                    {c.weakStudentCount > 0 ? (
                      <span className="ml-1.5 font-semibold text-rose-600 dark:text-rose-400">
                        · {c.weakStudentCount} HS yếu
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${masteryBarColor(c.avgMastery)}`}
                    style={{ width: `${c.avgMastery ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top câu sai nhiều nhất */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-bold text-foreground">
            Top câu cả lớp hay sai nhất (đầu giờ nên chữa nhanh)
          </h2>
          {report.hardestQuestions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
              Chưa có câu nào học sinh trả lời sai lần đầu.
            </p>
          ) : (
            <ul className="space-y-3">
              {report.hardestQuestions.slice(0, 5).map((q) => (
                <li key={q.stepId} className="rounded-xl border border-border bg-muted/20 p-3 text-xs">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-semibold text-muted-foreground">
                      Bước {q.stepOrder} · {STEP_TYPE_SHORT[q.stepType] ?? q.stepType} · {q.conceptTitle}
                    </span>
                    <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                      {q.wrongRate}% sai ({q.firstTryWrongCount}/{q.firstTryTotal})
                    </span>
                  </div>
                  <p className="font-semibold text-foreground">{q.promptText}</p>
                  {q.topWrongAnswer ? (
                    <p className="mt-1 text-rose-700 dark:text-rose-300">
                      Hay chọn nhầm nhất: <strong>{q.topWrongAnswer.text}</strong> ({q.topWrongAnswer.count} HS)
                    </p>
                  ) : null}
                  {q.expectedAnswerText ? (
                    <p className="mt-0.5 text-emerald-700 dark:text-emerald-300">
                      Đáp án đúng: {q.expectedAnswerText}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* TẦNG 3: Danh sách học sinh */}
      <section className="rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-foreground">
              Danh sách học sinh ({filteredStudents.length}/{report.summary.totalStudents})
            </h2>
            {statusFilter !== 'all' ? (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground hover:bg-muted/80"
              >
                Đang lọc: {STATUS_META[statusFilter].label} ×
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {report.summary.notStartedCount > 0 ? (
              <button
                type="button"
                onClick={copyNotStartedList}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedNotStarted
                  ? 'Đã chép danh sách chưa ôn!'
                  : `Chép tên ${report.summary.notStartedCount} HS chưa ôn`}
              </button>
            ) : null}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên học sinh..."
                className="w-48 rounded-xl border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground"
              />
            </div>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Không có học sinh nào khớp bộ lọc hiện tại.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {filteredStudents.map((stu) => {
              const meta = STATUS_META[stu.status]
              const hasJourney = stu.journey.some((j) => j.attempts.length > 0)
              return (
                <div
                  key={stu.userId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-muted/25"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{stu.name}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      {stu.rushedFlag ? (
                        <span
                          title="Học sinh có nhiều câu trả lời sai dưới 2,5 giây"
                          className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-900 dark:bg-orange-950/60 dark:text-orange-200"
                        >
                          <Zap className="h-3 w-3" />
                          Dấu hiệu bấm vội
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {stu.status === 'not_started' ? (
                        <span>Chưa vào ôn tiết này</span>
                      ) : (
                        <>
                          {stu.firstTryTotal > 0 ? (
                            <span>
                              Đúng lần đầu:{' '}
                              <strong className="text-foreground">
                                {stu.firstTryCorrect}/{stu.firstTryTotal} ({stu.firstTryAccuracy}%)
                              </strong>
                            </span>
                          ) : null}
                          {stu.wrongAttempts > 0 ? (
                            <span className="text-rose-700 dark:text-rose-300">
                              Sai {stu.wrongAttempts} lượt
                            </span>
                          ) : null}
                          {stu.status === 'in_progress' ? (
                            <span>
                              Đang ở bước {Math.min(stu.currentStep, stu.totalSteps)}/{stu.totalSteps}
                            </span>
                          ) : null}
                          {stu.totalMs > 0 ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDurationMs(stu.totalMs)}
                            </span>
                          ) : null}
                          {stu.lastActiveAt ? (
                            <span>Cập nhật: {formatDateTimeVi(stu.lastActiveAt)}</span>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    {stu.bestStars > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-amber-500">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= stu.bestStars ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground/30'
                            }`}
                          />
                        ))}
                      </span>
                    ) : null}
                    {hasJourney ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentId(stu.userId)
                          setJourneyOnlyWrong(stu.status === 'needs_support')
                        }}
                        className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-950 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-100"
                      >
                        Xem hành trình →
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground/60">Chưa có lượt làm</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Ngăn xem chi tiết hành trình của 1 học sinh */}
      {selectedStudent ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
          onClick={() => setSelectedStudentId(null)}
        >
          <div
            className="flex h-full w-full max-w-2xl flex-col bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer header */}
            <div className="flex items-start justify-between gap-3 border-b border-border bg-card px-5 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-extrabold text-foreground">{selectedStudent.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      STATUS_META[selectedStudent.status].badgeClass
                    }`}
                  >
                    {STATUS_META[selectedStudent.status].label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Đúng ngay lần đầu: {selectedStudent.firstTryCorrect}/{selectedStudent.firstTryTotal} (
                  {selectedStudent.firstTryAccuracy ?? 0}%) · Tổng lượt sai: {selectedStudent.wrongAttempts} · Thời gian:{' '}
                  {formatDurationMs(selectedStudent.totalMs)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                aria-label="Đóng"
                className="rounded-xl border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Drawer body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {/* Gửi báo cáo nhanh cho Phụ huynh (Zalo text + ảnh PNG) */}
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3 dark:border-sky-800/60 dark:bg-sky-950/30">
                <button
                  type="button"
                  onClick={() => handleCopyParentMsg(selectedStudent)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-sky-700"
                >
                  <MessageSquareShare className="h-3.5 w-3.5" />
                  {copiedParent ? 'Đã chép tin nhắn Zalo!' : 'Chép gửi Phụ huynh (Zalo)'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadParentReportCardPng({
                      className,
                      subjectLabel: subjectLabel ?? '',
                      lessonLabel,
                      student: selectedStudent,
                    })
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-background px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100/60 dark:border-sky-700 dark:text-sky-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải ảnh báo cáo PNG
                </button>
              </div>

              {selectedStudent.rushedFlag ? (
                <div className="flex items-start gap-2.5 rounded-2xl border border-orange-300 bg-orange-50/80 p-3.5 text-xs text-orange-950 dark:border-orange-800 dark:bg-orange-950/35 dark:text-orange-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                  <div>
                    <p className="font-bold">Có dấu hiệu bấm vội / đoán bừa</p>
                    <p className="mt-0.5">
                      Học sinh có từ 2 lượt trả lời sai trở lên dưới 2,5 giây. Thầy cô nên hỏi lại ngắn trên lớp để chắc chắn em hiểu bài.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Mức nắm từng khái niệm của HS này */}
              <div className="rounded-2xl border border-border bg-card p-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Mức nắm vững từng khái niệm
                </h4>
                <div className="space-y-2.5">
                  {selectedStudent.conceptMastery.map((cm) => (
                    <div key={cm.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">{cm.title}</span>
                        <span className="text-muted-foreground">
                          {cm.mastery != null ? `${cm.mastery}%` : 'Chưa làm'}
                          {cm.firstTryTotal > 0 ? ` (${cm.firstTryCorrect}/${cm.firstTryTotal} câu đúng lần 1)` : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full ${masteryBarColor(cm.mastery)}`}
                          style={{ width: `${cm.mastery ?? 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hành trình từng câu */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Hành trình chi tiết từng câu
                  </h4>
                  <div className="flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setJourneyOnlyWrong(false)}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        !journeyOnlyWrong ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                      }`}
                    >
                      Tất cả ({selectedStudent.journey.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setJourneyOnlyWrong(true)}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        journeyOnlyWrong ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                      }`}
                    >
                      Chỉ câu từng sai ({selectedStudent.journey.filter((j) => j.wrongCount > 0).length})
                    </button>
                  </div>
                </div>

                {selectedStudent.journey
                  .filter((j) => (!journeyOnlyWrong ? true : j.wrongCount > 0))
                  .map((step) => {
                    const statusBorder =
                      step.attempts.length === 0
                        ? 'border-border'
                        : step.wrongCount === 0
                          ? 'border-emerald-200 dark:border-emerald-800/70'
                          : 'border-rose-200 dark:border-rose-800/70'

                    return (
                      <div
                        key={step.stepId}
                        className={`space-y-2.5 rounded-2xl border bg-card p-4 ${statusBorder}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-muted-foreground">
                            Bước {step.stepOrder} · {STEP_TYPE_SHORT[step.stepType] ?? step.stepType} · {step.conceptTitle}
                          </span>
                          {step.attempts.length === 0 ? (
                            <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                              Chưa làm
                            </span>
                          ) : step.wrongCount === 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                              <CheckCircle2 className="h-3 w-3" />
                              Đúng ngay lần 1
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                              <XCircle className="h-3 w-3" />
                              Sai {step.wrongCount} lần {step.solved ? '→ đã sửa đúng' : '→ chưa sửa đúng'}
                            </span>
                          )}
                        </div>

                        <p className="text-sm font-semibold text-foreground">{step.promptText}</p>
                        {step.expectedAnswerText ? (
                          <p className="text-xs text-emerald-700 dark:text-emerald-300">
                            Đáp án đúng: {step.expectedAnswerText}
                          </p>
                        ) : null}

                        {step.attempts.length > 0 ? (
                          <ol className="space-y-1.5 border-t border-border pt-2.5">
                            {step.attempts.map((att) => (
                              <li
                                key={att.tryNo}
                                className={`flex flex-wrap items-start justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                                  att.correct
                                    ? 'bg-emerald-50/75 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100'
                                    : 'bg-rose-50/75 text-rose-950 dark:bg-rose-950/30 dark:text-rose-100'
                                }`}
                              >
                                <div className="flex-1">
                                  <span className="font-bold">
                                    Lần {att.tryNo} ({att.correct ? 'Đúng' : 'Sai'}):{' '}
                                  </span>
                                  <span>{att.answerText}</span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5 text-[11px] opacity-80">
                                  {att.rushed ? (
                                    <span className="rounded bg-orange-200/80 px-1.5 py-0.5 font-semibold text-orange-950 dark:bg-orange-900/60 dark:text-orange-100">
                                      Bấm vội
                                    </span>
                                  ) : null}
                                  {formatShortSeconds(att.ms) ? <span>{formatShortSeconds(att.ms)}</span> : null}
                                </div>
                              </li>
                            ))}
                          </ol>
                        ) : null}
                      </div>
                    )
                  })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
