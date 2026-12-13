'use client'

import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Copy,
  GraduationCap,
  Pencil,
  QrCode,
  Search,
  Star,
  UserMinus,
  Users,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { WebLocale } from '@/lib/i18n/config'
import type { AnswerCardStudent } from '@/lib/db/answer-card-pg'
import type { AnswerCardExportItem } from '@/lib/lop/answer-card-export'
import { gradeLevelLabel } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import {
  AnswerCardClassFileButtons,
  AnswerCardExportError,
  AnswerCardExportProvider,
  AnswerCardSelectBox,
  AnswerCardStudentButton,
  useAnswerCardExport,
} from './answer-card-downloads'
import { RosterEntryLink, RosterReissueButton } from './roster-entry-controls'
import { RosterImportButtons } from './roster-import-buttons'
import {
  filterAndSortRosterMembers,
  type RosterFilterKey,
  type RosterLearningInfo,
  type RosterMemberInput,
  type RosterSubjectScoreLine,
} from './class-roster-helpers'

export type RosterLearningSummaryPayload = {
  totalTaughtLessons: number
  byStudent: Record<string, RosterLearningInfo>
}

export type ClassRosterSectionProps<TMember extends RosterMemberInput> = {
  cls: {
    id: string
    name: string
    join_code: string
    gradeLevelId?: string | null
    schoolName?: string
  }
  webLocale: WebLocale
  isTeacher: boolean
  viewerUserId: string
  focusedSubjectLine: string
  studentEntryPath: string | null
  members: TMember[]
  rosterSubjectLines: Map<string, RosterSubjectScoreLine[]>
  answerCards: AnswerCardStudent[]
  answerCardByUser: Map<string, AnswerCardStudent>
  printableByUser: Map<string, AnswerCardExportItem>
  printableCards: AnswerCardExportItem[]
  rosterLearningSummary?: RosterLearningSummaryPayload | null
  onBack: () => void
  backLabel: string
  onCopyJoinCode: () => void
  onOpenJoinQr: () => void
  onEditMember: (member: TMember) => void
  onLeaveClass: () => void
  t: Dictionary['classes']
}

function formatBirthCompact(iso: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

function CopyableCodeChip({
  prefix,
  value,
  copyToastLabel,
}: {
  prefix?: string
  value: string
  copyToastLabel: string
}) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast({ description: `${copyToastLabel}: ${value}` })
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Sao chép ${copyToastLabel.toLowerCase()}: ${value}`}
      className="group inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10"
    >
      {prefix ? <span className="font-sans text-[10px] text-muted-foreground">{prefix}</span> : null}
      <span className="font-medium">{value}</span>
      {copied ? (
        <Check className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden />
      ) : (
        <Copy className="h-2.5 w-2.5 shrink-0 text-muted-foreground/70 opacity-70 transition-opacity group-hover:opacity-100" aria-hidden />
      )}
    </button>
  )
}

function SubjectScoreBadge({
  line,
  compactSingle,
}: {
  line: RosterSubjectScoreLine
  compactSingle: boolean
}) {
  const hasScore = line.points != null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        hasScore
          ? line.points! >= 8
            ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
            : line.points! >= 5
              ? 'bg-sky-500/12 text-sky-800 dark:text-sky-200'
              : 'bg-rose-500/12 text-rose-800 dark:text-rose-200'
          : 'bg-muted/80 text-muted-foreground'
      )}
      title={`${line.label}: ${hasScore ? `${line.points}/10` : 'Chưa có điểm'}`}
    >
      <span className="max-w-[9rem] truncate">{line.label}</span>
      <span className={cn('font-semibold tabular-nums', !hasScore && 'font-normal')}>
        {hasScore ? `${line.points}/10` : compactSingle ? 'Chưa có điểm' : '—'}
      </span>
    </span>
  )
}

function LearningProgressBadge({ info }: { info: RosterLearningInfo }) {
  if (info.totalTaughtLessons <= 0) return null
  if (info.needsSupportLessons > 0) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2 py-0.5 text-[11px] font-semibold text-rose-800 dark:text-rose-200 whitespace-nowrap"
        title={`Đã ôn ${info.completedLessons}/${info.totalTaughtLessons} tiết · ${info.needsSupportLessons} bài chưa vững`}
      >
        Cần hỗ trợ ({info.needsSupportLessons})
      </span>
    )
  }
  if (info.completedLessons >= info.totalTaughtLessons) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 whitespace-nowrap"
        title={`Đã ôn đủ ${info.completedLessons}/${info.totalTaughtLessons} tiết`}
      >
        Ôn {info.completedLessons}/{info.totalTaughtLessons}
        {info.totalStars > 0 ? (
          <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300">
            <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-500" aria-hidden />
            {info.totalStars}
          </span>
        ) : null}
      </span>
    )
  }
  if (info.completedLessons > 0 || info.inProgressLessons > 0) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-200 whitespace-nowrap"
        title={`Đã ôn ${info.completedLessons}/${info.totalTaughtLessons} tiết`}
      >
        Ôn {info.completedLessons}/{info.totalTaughtLessons}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground whitespace-nowrap">
      Chưa ôn 0/{info.totalTaughtLessons}
    </span>
  )
}

function RosterTableInner<TMember extends RosterMemberInput>(
  props: ClassRosterSectionProps<TMember>
) {
  const {
    cls,
    webLocale,
    isTeacher,
    viewerUserId,
    focusedSubjectLine,
    studentEntryPath,
    members,
    rosterSubjectLines,
    answerCards,
    answerCardByUser,
    printableByUser,
    printableCards,
    rosterLearningSummary,
    onBack,
    backLabel,
    onCopyJoinCode,
    onOpenJoinQr,
    onEditMember,
    onLeaveClass,
    t,
  } = props

  const { selected, selectedCount, selectAll, clearSelection, exporting } = useAnswerCardExport()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<RosterFilterKey>('all')
  const [sortBySupport, setSortBySupport] = useState(false)
  const [importStatus, setImportStatus] = useState<{ message: string; error: string }>({
    message: '',
    error: '',
  })
  const [loginCodeOverrides, setLoginCodeOverrides] = useState<Record<string, string>>({})

  const studentMembers = useMemo(
    () => members.filter((m) => m.kind === 'student'),
    [members]
  )
  const tokenByUserId = useMemo(() => {
    const map = new Map<string, string>()
    for (const card of answerCards) {
      map.set(card.userId, card.token)
    }
    return map
  }, [answerCards])

  const notJoinedCount = useMemo(
    () => studentMembers.filter((m) => m.accountLinked === false).length,
    [studentMembers]
  )

  const learningStats = useMemo(() => {
    if (!rosterLearningSummary || rosterLearningSummary.totalTaughtLessons <= 0) return null
    let mastered = 0
    let needsSupport = 0
    let completed = 0
    for (const stu of studentMembers) {
      const info = rosterLearningSummary.byStudent[stu.userId]
      if (!info) continue
      if (info.needsSupportLessons > 0) needsSupport += 1
      else if (info.completedLessons >= info.totalTaughtLessons) {
        completed += 1
        if (info.masteredLessons >= info.totalTaughtLessons) mastered += 1
      }
    }
    return {
      totalTaughtLessons: rosterLearningSummary.totalTaughtLessons,
      completed,
      mastered,
      needsSupport,
    }
  }, [rosterLearningSummary, studentMembers])

  const effectiveFilter: RosterFilterKey =
    filter === 'selected' && selectedCount === 0
      ? 'all'
      : filter === 'needs-support' && (learningStats?.needsSupport ?? 0) === 0
        ? 'all'
        : filter === 'not-joined' && notJoinedCount === 0
          ? 'all'
          : filter

  const visibleMembers = useMemo(
    () =>
      filterAndSortRosterMembers({
        members,
        query,
        filter: effectiveFilter,
        selectedTokens: selected,
        tokenByUserId,
        learningByUserId: rosterLearningSummary?.byStudent,
        sortBySupport,
      }),
    [effectiveFilter, members, query, rosterLearningSummary?.byStudent, selected, sortBySupport, tokenByUserId]
  )

  const visiblePrintableTokens = useMemo(
    () =>
      visibleMembers
        .map((m) => answerCardByUser.get(m.userId)?.token)
        .filter((tok): tok is string => Boolean(tok)),
    [answerCardByUser, visibleMembers]
  )

  const allVisibleSelected =
    visiblePrintableTokens.length > 0 &&
    visiblePrintableTokens.every((tok) => selected.has(tok))
  const someVisibleSelected =
    !allVisibleSelected && visiblePrintableTokens.some((tok) => selected.has(tok))

  const showCredentialsColumn = useMemo(
    () =>
      members.some(
        (m) =>
          (isTeacher || m.userId === viewerUserId) &&
          (Boolean(m.studentCode) || Boolean(m.loginCode) || Boolean(loginCodeOverrides[m.userId]))
      ),
    [isTeacher, loginCodeOverrides, members, viewerUserId]
  )

  const showScoresColumn = useMemo(
    () =>
      Boolean(learningStats) ||
      members.some((m) => (rosterSubjectLines.get(m.userId)?.length ?? 0) > 0),
    [learningStats, members, rosterSubjectLines]
  )

  const gradeText = cls.gradeLevelId ? gradeLevelLabel(cls.gradeLevelId, webLocale) : ''

  return (
    <section className="mb-8 space-y-3" aria-labelledby="class-roster-heading">
      {/* Compact Header Card: Class identity + join code + teacher tools in 2 tidy rows */}
      <div className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-sm ring-1 ring-black/[0.04] dark:ring-white/[0.06]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-muted/25 to-transparent px-3.5 py-3 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={onBack}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              <span>{backLabel}</span>
            </Button>
            <span className="h-4 w-px bg-border/80" aria-hidden />
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <h1 id="class-roster-heading" className="flex items-center gap-1.5 text-base font-bold tracking-tight text-foreground sm:text-lg">
                <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span>{cls.name}</span>
              </h1>
              <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {studentMembers.length} {t.memberRoleStudent.toLowerCase()}
              </span>
              {cls.schoolName ? (
                <span className="text-xs text-muted-foreground">{cls.schoolName}</span>
              ) : null}
              {gradeText && gradeText !== cls.gradeLevelId ? (
                <span className="hidden rounded-md bg-muted/80 px-1.5 py-0.5 text-[11px] text-muted-foreground sm:inline-block">
                  {gradeText}
                </span>
              ) : null}
              {focusedSubjectLine ? (
                <span className="inline-flex items-center rounded-full bg-indigo-500/12 px-2 py-0.5 text-[11px] font-medium text-indigo-800 dark:text-indigo-200">
                  {focusedSubjectLine}
                </span>
              ) : null}
            </div>
          </div>

          {cls.join_code ? (
            <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/70 bg-background/90 px-2 py-1 text-xs">
              <span className="text-muted-foreground">{t.joinCode}:</span>
              <span className="font-mono font-semibold tracking-wide text-foreground">{cls.join_code}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0"
                onClick={onCopyJoinCode}
                aria-label={t.copyCode}
                title={t.copyCode}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-1.5 text-[11px] font-medium"
                onClick={onOpenJoinQr}
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden />
                <span>{t.joinQrButton}</span>
              </Button>
            </div>
          ) : null}
        </div>

        {/* Row 2: Teacher tools strip + learning overview stats */}
        {isTeacher || learningStats ? (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/15 px-3.5 py-2.5 sm:px-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {learningStats ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50/70 px-2.5 py-1 text-indigo-950 dark:border-indigo-800/60 dark:bg-indigo-950/35 dark:text-indigo-100">
                  <GraduationCap className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden />
                  <span>
                    Ôn tập <strong>{learningStats.totalTaughtLessons}</strong> tiết ·{' '}
                    <strong className="text-emerald-700 dark:text-emerald-300">{learningStats.mastered}</strong> vững
                    {learningStats.needsSupport > 0 ? (
                      <>
                        {' · '}
                        <strong className="text-rose-700 dark:text-rose-300">{learningStats.needsSupport}</strong> cần hỗ trợ
                      </>
                    ) : null}
                  </span>
                </span>
              ) : (
                <span className="text-muted-foreground">
                  {focusedSubjectLine ? focusedSubjectLine : t.classRosterOverviewLead}
                </span>
              )}
            </div>

            {isTeacher ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {studentEntryPath ? <RosterEntryLink path={studentEntryPath} t={t} compact /> : null}
                <RosterImportButtons
                  classId={cls.id}
                  t={t}
                  compact
                  onStatusChange={setImportStatus}
                />
                {answerCards.length > 0 ? (
                  <AnswerCardClassFileButtons cards={printableCards} compact />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {importStatus.message || importStatus.error ? (
          <div className="border-t border-border/60 bg-background/80 px-3.5 py-2 text-xs sm:px-5">
            {importStatus.message ? (
              <p className="whitespace-pre-line text-foreground">{importStatus.message}</p>
            ) : null}
            {importStatus.error ? (
              <p className="whitespace-pre-line text-destructive">{importStatus.error}</p>
            ) : null}
          </div>
        ) : null}

        <div className="px-3.5 sm:px-5">
          <AnswerCardExportError />
        </div>
      </div>

      {/* Main Roster Card: Search/Filter bar + High-density Desktop Table & Compact Mobile Cards */}
      <div className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-sm ring-1 ring-black/[0.04] dark:ring-white/[0.06]">
        {/* Search & Quick Filter Bar */}
        {members.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/20 px-3.5 py-2.5 sm:px-4">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên, mã định danh, mật khẩu..."
                className="h-8 pl-8 pr-7 text-xs bg-background"
                aria-label="Tìm học sinh"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={cn(
                  'rounded-full px-2.5 py-1 font-medium transition-colors',
                  effectiveFilter === 'all'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground border border-border/70'
                )}
              >
                Tất cả ({members.length})
              </button>
              {isTeacher && selectedCount > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setFilter(effectiveFilter === 'selected' ? 'all' : 'selected')}
                    className={cn(
                      'rounded-full px-2.5 py-1 font-medium transition-colors',
                      effectiveFilter === 'selected'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-sky-500/12 text-sky-800 hover:bg-sky-500/20 dark:text-sky-200'
                    )}
                  >
                    Đã chọn ({selectedCount})
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded-full px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    Bỏ chọn
                  </button>
                </>
              ) : null}
              {isTeacher && (learningStats?.needsSupport ?? 0) > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setFilter(effectiveFilter === 'needs-support' ? 'all' : 'needs-support')}
                    className={cn(
                      'rounded-full px-2.5 py-1 font-medium transition-colors',
                      effectiveFilter === 'needs-support'
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-500/12 text-rose-800 hover:bg-rose-500/20 dark:text-rose-200'
                    )}
                  >
                    Cần hỗ trợ ({learningStats?.needsSupport})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBySupport((prev) => !prev)}
                    className={cn(
                      'rounded-full border px-2.5 py-1 font-medium transition-colors',
                      sortBySupport
                        ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-800 dark:text-indigo-200'
                        : 'border-border/70 bg-background text-muted-foreground hover:bg-muted'
                    )}
                  >
                    Ưu tiên cần hỗ trợ
                  </button>
                </>
              ) : null}
              {isTeacher && notJoinedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setFilter(effectiveFilter === 'not-joined' ? 'all' : 'not-joined')}
                  className={cn(
                    'rounded-full px-2.5 py-1 font-medium transition-colors',
                    effectiveFilter === 'not-joined'
                      ? 'bg-amber-600 text-white'
                      : 'bg-amber-500/15 text-amber-900 hover:bg-amber-500/25 dark:text-amber-200'
                  )}
                >
                  Chưa vào lớp ({notJoinedCount})
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {!isTeacher && answerCards.length > 0 ? (
          <div className="border-b border-border/60 bg-sky-50/50 px-4 py-2 text-xs text-muted-foreground dark:bg-sky-950/20">
            {t.answerCardsStudentOwnHint}
          </div>
        ) : null}

        {members.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">
            {t.noStudents}
          </div>
        ) : visibleMembers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
            <p>Không tìm thấy học sinh phù hợp với bộ lọc hiện tại.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              Xem toàn bộ danh sách
            </Button>
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE (md+) — 1 crisp row per student */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border/80 bg-muted/35 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {isTeacher && answerCards.length > 0 ? (
                      <th className="w-9 py-2 pl-4 pr-1 text-center">
                        <Checkbox
                          checked={allVisibleSelected ? true : someVisibleSelected ? 'indeterminate' : false}
                          disabled={exporting !== '' || visiblePrintableTokens.length === 0}
                          onCheckedChange={() => {
                            if (allVisibleSelected) clearSelection()
                            else selectAll(visiblePrintableTokens)
                          }}
                          aria-label="Chọn tất cả học sinh để tải thẻ QR"
                        />
                      </th>
                    ) : null}
                    <th className="w-10 py-2 pl-3 pr-1 text-center">#</th>
                    <th className="py-2 px-3">Học sinh</th>
                    {showCredentialsColumn ? (
                      <th className="py-2 px-3">Mã định danh &amp; Mật khẩu</th>
                    ) : null}
                    {showScoresColumn ? <th className="py-2 px-3">Điểm &amp; Ôn tập</th> : null}
                    <th className="py-2 pl-3 pr-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {visibleMembers.map((m, idx) => {
                    const answerCard = answerCardByUser.get(m.userId)
                    const printed = printableByUser.get(m.userId)
                    const subjectLines = m.kind === 'student' ? rosterSubjectLines.get(m.userId) ?? [] : []
                    const learningInfo = m.kind === 'student' ? rosterLearningSummary?.byStudent[m.userId] : undefined
                    const birthStr = formatBirthCompact(m.birthDate)
                    const loginCode = loginCodeOverrides[m.userId] ?? m.loginCode ?? null
                    const canShowCreds = isTeacher || m.userId === viewerUserId
                    const canEditName =
                      isTeacher &&
                      m.kind === 'student' &&
                      !m.userId.startsWith('exam-attempt:') &&
                      !m.userId.startsWith('roster:')
                    const canReissue =
                      isTeacher &&
                      Boolean(m.studentCode) &&
                      m.kind === 'student' &&
                      !m.userId.startsWith('roster:')
                    const isSelectedRow = Boolean(answerCard && selected.has(answerCard.token))

                    return (
                      <tr
                        key={m.userId}
                        className={cn(
                          'transition-colors hover:bg-muted/25',
                          isSelectedRow && 'bg-primary/[0.04]'
                        )}
                      >
                        {isTeacher && answerCards.length > 0 ? (
                          <td className="py-2.5 pl-4 pr-1 text-center align-middle">
                            {answerCard ? (
                              <AnswerCardSelectBox token={answerCard.token} name={m.name} />
                            ) : (
                              <span className="text-xs text-muted-foreground/40">—</span>
                            )}
                          </td>
                        ) : null}
                        <td className="py-2.5 pl-3 pr-1 text-center align-middle font-mono text-xs text-muted-foreground tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">{m.name}</span>
                            {m.kind === 'teacher_member' ? (
                              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                {t.memberRoleTeacher}
                              </span>
                            ) : null}
                            {m.accountLinked === false ? (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-200">
                                {t.rosterNotJoined}
                              </span>
                            ) : null}
                          </div>
                          {birthStr ? (
                            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                              {t.memberBirthDateLabel}: {birthStr}
                            </p>
                          ) : null}
                        </td>

                        {showCredentialsColumn ? (
                          <td className="py-2.5 px-3 align-middle">
                            {canShowCreds && (m.studentCode || loginCode) ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {m.studentCode ? (
                                  <CopyableCodeChip
                                    value={m.studentCode}
                                    copyToastLabel={t.studentIdentityCodeLabel}
                                  />
                                ) : null}
                                {loginCode ? (
                                  <CopyableCodeChip
                                    prefix="MK"
                                    value={loginCode}
                                    copyToastLabel="Mật khẩu"
                                  />
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground/50">—</span>
                            )}
                          </td>
                        ) : null}

                        {showScoresColumn ? (
                          <td className="py-2.5 px-3 align-middle">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {subjectLines.map((line) => (
                                <SubjectScoreBadge
                                  key={line.key}
                                  line={line}
                                  compactSingle={subjectLines.length === 1 && !learningInfo}
                                />
                              ))}
                              {learningInfo ? <LearningProgressBadge info={learningInfo} /> : null}
                              {subjectLines.length === 0 && !learningInfo ? (
                                <span className="text-xs text-muted-foreground/50">—</span>
                              ) : null}
                            </div>
                          </td>
                        ) : null}

                        <td className="py-2.5 pl-3 pr-4 align-middle">
                          <div className="flex items-center justify-end gap-1.5">
                            {canEditName ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                title={t.teacherEditStudentNameButton}
                                className="h-7 gap-1 px-2 text-xs shrink-0"
                                onClick={() => onEditMember(m)}
                              >
                                <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                <span>Sửa</span>
                              </Button>
                            ) : null}
                            {printed ? <AnswerCardStudentButton card={printed} compact /> : null}
                            {canReissue && m.studentCode ? (
                              <RosterReissueButton
                                classId={cls.id}
                                studentCode={m.studentCode}
                                name={m.name}
                                t={t}
                                compact
                                onReissued={(newCode) =>
                                  setLoginCodeOverrides((prev) => ({ ...prev, [m.userId]: newCode }))
                                }
                              />
                            ) : null}
                            {!isTeacher && m.userId === viewerUserId && m.kind === 'student' ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 px-2 text-xs shrink-0"
                                onClick={onLeaveClass}
                              >
                                <UserMinus className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                <span>{t.leaveClassButton}</span>
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE COMPACT CARDS (<md) — 2 clean rows per student */}
            <ul className="divide-y divide-border/75 md:hidden">
              {visibleMembers.map((m, idx) => {
                const answerCard = answerCardByUser.get(m.userId)
                const printed = printableByUser.get(m.userId)
                const subjectLines = m.kind === 'student' ? rosterSubjectLines.get(m.userId) ?? [] : []
                const learningInfo = m.kind === 'student' ? rosterLearningSummary?.byStudent[m.userId] : undefined
                const birthStr = formatBirthCompact(m.birthDate)
                const loginCode = loginCodeOverrides[m.userId] ?? m.loginCode ?? null
                const canShowCreds = isTeacher || m.userId === viewerUserId
                const canEditName =
                  isTeacher &&
                  m.kind === 'student' &&
                  !m.userId.startsWith('exam-attempt:') &&
                  !m.userId.startsWith('roster:')
                const canReissue =
                  isTeacher &&
                  Boolean(m.studentCode) &&
                  m.kind === 'student' &&
                  !m.userId.startsWith('roster:')
                const isSelectedRow = Boolean(answerCard && selected.has(answerCard.token))

                return (
                  <li
                    key={m.userId}
                    className={cn(
                      'space-y-2 px-3.5 py-2.5 text-sm',
                      isSelectedRow && 'bg-primary/[0.04]'
                    )}
                  >
                    {/* Line 1: Checkbox + # + Name + DOB + Score/Review pills */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        {isTeacher && answerCard ? (
                          <span className="mt-0.5 shrink-0">
                            <AnswerCardSelectBox token={answerCard.token} name={m.name} />
                          </span>
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs text-muted-foreground">{idx + 1}.</span>
                            <span className="font-semibold text-foreground">{m.name}</span>
                            {m.kind === 'teacher_member' ? (
                              <span className="rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                {t.memberRoleTeacher}
                              </span>
                            ) : null}
                            {m.accountLinked === false ? (
                              <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-200">
                                {t.rosterNotJoined}
                              </span>
                            ) : null}
                          </div>
                          {birthStr ? (
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {t.memberBirthDateLabel}: {birthStr}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {subjectLines.length > 0 || learningInfo ? (
                        <div className="flex shrink-0 flex-wrap justify-end gap-1">
                          {subjectLines.map((line) => (
                            <SubjectScoreBadge key={line.key} line={line} compactSingle={false} />
                          ))}
                          {learningInfo ? <LearningProgressBadge info={learningInfo} /> : null}
                        </div>
                      ) : null}
                    </div>

                    {/* Line 2: Credentials + Compact Action buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pl-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canShowCreds && m.studentCode ? (
                          <CopyableCodeChip
                            prefix="Mã"
                            value={m.studentCode}
                            copyToastLabel={t.studentIdentityCodeLabel}
                          />
                        ) : null}
                        {canShowCreds && loginCode ? (
                          <CopyableCodeChip
                            prefix="MK"
                            value={loginCode}
                            copyToastLabel="Mật khẩu"
                          />
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {canEditName ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            title={t.teacherEditStudentNameButton}
                            className="h-7 gap-1 px-2 text-xs"
                            onClick={() => onEditMember(m)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden />
                            <span>Sửa</span>
                          </Button>
                        ) : null}
                        {printed ? <AnswerCardStudentButton card={printed} compact /> : null}
                        {canReissue && m.studentCode ? (
                          <RosterReissueButton
                            classId={cls.id}
                            studentCode={m.studentCode}
                            name={m.name}
                            t={t}
                            compact
                            onReissued={(newCode) =>
                              setLoginCodeOverrides((prev) => ({ ...prev, [m.userId]: newCode }))
                            }
                          />
                        ) : null}
                        {!isTeacher && m.userId === viewerUserId && m.kind === 'student' ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-xs"
                            onClick={onLeaveClass}
                          >
                            <UserMinus className="h-3.5 w-3.5" aria-hidden />
                            <span>{t.leaveClassButton}</span>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

export function ClassRosterSection<TMember extends RosterMemberInput>(
  props: ClassRosterSectionProps<TMember>
) {
  return (
    <AnswerCardExportProvider
      className={props.cls.name}
      schoolName={props.cls.schoolName}
      joinCode={props.cls.join_code}
      t={props.t}
    >
      <RosterTableInner {...props} />
    </AnswerCardExportProvider>
  )
}
