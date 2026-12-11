'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Flag,
  Flame,
  Lightbulb,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react'
import type { BuiltStudentSession } from '@/lib/learning/build-session'
import type { GradeStepResult, StudentAnswerPayload } from '@/lib/learning/grade-step'
import type { StudentLearningStep } from '@/lib/learning/path-schema'
import { computeStars } from '@/lib/learning/leitner'
import {
  playCompleteFanfare,
  playCorrectChime,
  playWrongHintTone,
  speakLearningText,
  stopLearningSpeech,
} from './learning-audio'
import { MathText } from './math-text'
import { LearningStepView } from './step-renderers'

export type PlayerProgressSnapshot = {
  currentStep: number
  firstTryCorrect: number
  firstTryTotal: number
  stars: number
  bestStars: number
  completedRuns: number
  completedAt: string | null
}

const STAGE_LABEL: Record<string, string> = {
  warmup: 'Khởi động',
  learn: 'Vừa học vừa ôn',
  practice: 'Thực hành',
  boss: 'Thử thách cuối',
  recap: 'Chốt bài',
}

function stepReadableSpeechText(step: StudentLearningStep | null): string {
  if (!step) return ''
  switch (step.type) {
    case 'hook':
      return step.prompt
    case 'concept_card':
      return `${step.heading}. ${step.body}`
    case 'mcq':
      return `${step.question}. ${step.options.map((o, i) => `${String.fromCharCode(65 + i)}: ${o}`).join('. ')}`
    case 'true_false':
      return `Đúng hay sai: ${step.statement}`
    case 'fill_blank':
      return `${step.prompt}. ${step.sentence}`
    case 'match_pairs':
    case 'order_steps':
    case 'categorize':
      return step.prompt
    case 'recap':
      return `${step.heading}. ${step.takeaways.join('. ')}`
  }
}

export function LearningPlayer({
  session,
  initialProgress,
  backHref,
  backLabel = 'Quay lại danh sách bài ôn',
  slideHref,
  previewBadge,
  classId,
  pathId,
  reportPathByStepId,
  onSubmitAnswer,
  onReplay,
}: {
  session: BuiltStudentSession
  initialProgress?: PlayerProgressSnapshot | null
  backHref?: string
  backLabel?: string
  slideHref?: string
  previewBadge?: string
  classId?: string
  pathId?: string
  reportPathByStepId?: Record<string, { pathId: string; stepId: string }>
  onSubmitAnswer: (input: {
    stepId: string
    payload: StudentAnswerPayload
    ms: number
  }) => Promise<{
    result: GradeStepResult
    progress?: PlayerProgressSnapshot | null
  }>
  onReplay?: () => Promise<void>
}) {
  const totalSteps = session.steps.length
  const initialIndex = initialProgress?.completedAt
    ? totalSteps
    : Math.max(0, Math.min(totalSteps, initialProgress?.currentStep ?? 0))

  const [stepIdx, setStepIdx] = useState(initialIndex)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [result, setResult] = useState<GradeStepResult | null>(null)
  const [streak, setStreak] = useState(0)
  const [soundOn, setSoundOn] = useState(true)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportNote, setReportNote] = useState('')
  const [reportStatus, setReportStatus] = useState<'idle' | 'sending' | 'sent' | 'err'>('idle')
  const [progress, setProgress] = useState<PlayerProgressSnapshot>({
    currentStep: initialProgress?.currentStep ?? 0,
    firstTryCorrect: initialProgress?.firstTryCorrect ?? 0,
    firstTryTotal: initialProgress?.firstTryTotal ?? 0,
    stars: initialProgress?.stars ?? 0,
    bestStars: initialProgress?.bestStars ?? 0,
    completedRuns: initialProgress?.completedRuns ?? 0,
    completedAt: initialProgress?.completedAt ?? null,
  })
  const stepStartRef = useRef<number>(Date.now())
  const didMountScrollRef = useRef(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('nanoai_learning_sound')
      if (saved === '0') setSoundOn(false)
    } catch {
      // ignore storage errors
    }
    return () => stopLearningSpeech()
  }, [])

  // Mỗi lần chuyển sang bước mới (hoặc màn tổng kết), cuộn mượt lên đầu để đọc ngay câu hỏi / kiến thức
  useEffect(() => {
    stopLearningSpeech()
    setReportOpen(false)
    setReportNote('')
    setReportStatus('idle')
    if (!didMountScrollRef.current) {
      didMountScrollRef.current = true
      return
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    if (stepIdx >= totalSteps && soundOn) {
      playCompleteFanfare()
    }
  }, [stepIdx, totalSteps, soundOn])

  const toggleSound = () => {
    setSoundOn((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem('nanoai_learning_sound', next ? '1' : '0')
      } catch {
        // ignore
      }
      return next
    })
  }

  const conceptMap = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of session.concepts) m.set(c.key, c.title)
    return m
  }, [session.concepts])

  const isFinished = stepIdx >= totalSteps
  const currentStep = !isFinished ? session.steps[stepIdx] : null
  const percent = totalSteps > 0 ? Math.min(100, Math.round((stepIdx / totalSteps) * 100)) : 0

  const advanceToNext = () => {
    setResult(null)
    setErrorMsg(null)
    stepStartRef.current = Date.now()
    setStepIdx((i) => Math.min(totalSteps, i + 1))
  }

  const handleStepSubmit = async (payload: StudentAnswerPayload) => {
    if (!currentStep || submitting) return
    setSubmitting(true)
    setErrorMsg(null)
    const elapsed = Math.max(0, Date.now() - stepStartRef.current)
    try {
      const res = await onSubmitAnswer({
        stepId: currentStep.id,
        payload,
        ms: elapsed,
      })
      if (res.progress) {
        setProgress(res.progress)
      }
      if (payload.kind === 'ack') {
        if (soundOn) playCorrectChime()
        advanceToNext()
        return
      }
      setResult(res.result)
      if (res.result.isGraded) {
        setStreak((s) => (res.result.correct ? s + 1 : 0))
        if (soundOn) {
          if (res.result.correct) playCorrectChime()
          else playWrongHintTone()
        }
      } else if (soundOn) {
        playCorrectChime()
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Chưa gửi được câu trả lời. Thử lại nhé.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReplayClick = async () => {
    setSubmitting(true)
    setErrorMsg(null)
    try {
      if (onReplay) await onReplay()
      setStepIdx(0)
      setResult(null)
      setStreak(0)
      setProgress((p) => ({
        ...p,
        currentStep: 0,
        firstTryCorrect: 0,
        firstTryTotal: 0,
        stars: 0,
        completedAt: null,
      }))
      stepStartRef.current = Date.now()
    } finally {
      setSubmitting(false)
    }
  }

  const reportTarget = currentStep
    ? reportPathByStepId?.[currentStep.id] ??
      (pathId ? { pathId, stepId: currentStep.id } : null)
    : null

  const handleSendReport = async () => {
    if (!reportTarget || !reportNote.trim() || reportStatus === 'sending') return
    setReportStatus('sending')
    try {
      const res = await fetch('/api/lop/learning/report-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          pathId: reportTarget.pathId,
          stepId: reportTarget.stepId,
          note: reportNote.trim(),
        }),
      })
      if (res.ok) {
        setReportStatus('sent')
        setReportNote('')
      } else {
        setReportStatus('err')
      }
    } catch {
      setReportStatus('err')
    }
  }

  if (isFinished) {
    const earnedStars =
      progress.stars > 0
        ? progress.stars
        : computeStars(progress.firstTryCorrect, progress.firstTryTotal)
    const accuracy =
      progress.firstTryTotal > 0
        ? Math.round((progress.firstTryCorrect / progress.firstTryTotal) * 100)
        : 100

    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <div className="rounded-3xl border border-emerald-200 bg-card p-6 text-center shadow-sm dark:border-emerald-800/60 sm:p-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Trophy className="h-9 w-9" />
          </div>
          <h1 className="text-2xl font-extrabold text-foreground">Hoàn thành buổi ôn!</h1>
          <p className="mt-1 text-sm text-muted-foreground">{session.title}</p>

          <div className="my-6 flex items-center justify-center gap-2">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`h-10 w-10 transition-transform ${
                  n <= earnedStars
                    ? 'scale-105 fill-amber-400 text-amber-500'
                    : 'text-muted-foreground/30'
                }`}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-muted/40 p-4 text-center">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Đúng ngay lần đầu</p>
              <p className="mt-1 text-xl font-bold text-foreground">
                {progress.firstTryTotal > 0
                  ? `${progress.firstTryCorrect}/${progress.firstTryTotal}`
                  : 'Đủ bài'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Độ chính xác</p>
              <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {accuracy}%
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={submitting}
              onClick={handleReplayClick}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <RotateCcw className="h-4 w-4" />
              Ôn lại lần nữa
            </button>
            {backHref ? (
              <Link
                href={backHref}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {backLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  const stageText = currentStep?.stage ? STAGE_LABEL[currentStep.stage] : 'Ôn tập'
  const conceptTitle = currentStep ? conceptMap.get(currentStep.conceptKey) : ''
  const canContinue = Boolean(result && (!result.isGraded || result.correct))
  const tutorQuery = currentStep
    ? encodeURIComponent(
        `Giải thích dễ hiểu giúp em kiến thức "${conceptTitle || session.title}": ${stepReadableSpeechText(currentStep).slice(0, 260)}`
      )
    : ''

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col px-4 py-5">
      {/* Top HUD */}
      <div className="mb-4 flex items-center gap-2.5">
        {backHref ? (
          <Link
            href={backHref}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground"
            aria-label={backLabel}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
            <span className="truncate font-semibold text-foreground">{session.title}</span>
            <span className="shrink-0 font-medium">
              {stepIdx + 1}/{totalSteps}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${Math.max(6, percent)}%` }}
            />
          </div>
        </div>
        {streak >= 2 ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
            <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
            {streak}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => speakLearningText(stepReadableSpeechText(currentStep))}
          title="Đọc to nội dung bước này"
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <Volume2 className="h-4 w-4" />
          <span className="hidden sm:inline">Nghe</span>
        </button>
        <button
          type="button"
          onClick={toggleSound}
          title={soundOn ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground"
        >
          {soundOn ? <Volume2 className="h-4 w-4 text-emerald-600" /> : <VolumeX className="h-4 w-4" />}
        </button>
      </div>

      {/* Meta strip */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {previewBadge ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
              {previewBadge}
            </span>
          ) : null}
          <span className="rounded-full bg-muted px-2.5 py-0.5 font-medium text-muted-foreground">
            {stageText}
          </span>
          {conceptTitle ? (
            <span className="truncate text-muted-foreground">• {conceptTitle}</span>
          ) : null}
        </div>
        {slideHref ? (
          <Link href={slideHref} className="font-medium text-sky-700 underline hover:text-sky-800 dark:text-sky-300">
            Xem slide gốc
          </Link>
        ) : null}
      </div>

      {/* Step Card */}
      <div className="flex-1 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
        {currentStep ? (
          <LearningStepView
            step={currentStep}
            disabled={submitting}
            result={result}
            onSubmit={handleStepSubmit}
          />
        ) : null}

        {errorMsg ? (
          <p className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {errorMsg}
          </p>
        ) : null}

        {/* Instant Feedback / Hint Panel */}
        {result ? (
          <div
            className={`mt-5 space-y-3 rounded-2xl border-2 p-4 ${
              canContinue
                ? 'border-emerald-300 bg-emerald-50/75 dark:border-emerald-800 dark:bg-emerald-950/30'
                : 'border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {canContinue ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <div className="space-y-1.5 text-sm">
                <p className="font-bold text-foreground">
                  {currentStep?.type === 'hook'
                    ? 'Bật mí nè!'
                    : canContinue
                      ? 'Chính xác! Làm tốt lắm!'
                      : 'Chưa đúng — xem gợi ý rồi làm lại câu này cho đúng nhé!'}
                </p>

                {!canContinue && result.partialSummary ? (
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    {result.partialSummary}
                  </p>
                ) : null}

                {canContinue && result.explanation ? (
                  <p className="leading-relaxed text-foreground/90">
                    <MathText text={result.explanation} />
                  </p>
                ) : null}

                {!canContinue && result.altExplanation ? (
                  <div className="flex items-start gap-2 rounded-xl bg-background/85 p-2.5 text-xs leading-relaxed text-foreground">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <div>
                      <span className="font-semibold">Gợi ý: </span>
                      <MathText text={result.altExplanation} />
                    </div>
                  </div>
                ) : null}

                {!canContinue && result.conceptHint ? (
                  <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-2.5 text-xs text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
                    <p className="font-semibold">
                      Nhắc nhanh: <MathText text={result.conceptHint.heading} />
                    </p>
                    <p className="mt-0.5 leading-relaxed">
                      <MathText text={result.conceptHint.body} />
                    </p>
                  </div>
                ) : null}

                {!canContinue && tutorQuery ? (
                  <Link
                    href={`/gia-su-ai?q=${tutorQuery}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    Hỏi Gia sư AI giải thích kỹ hơn ý này →
                  </Link>
                ) : null}
              </div>
            </div>

            {canContinue ? (
              <button
                type="button"
                onClick={advanceToNext}
                className="w-full rounded-xl bg-foreground px-5 py-3 text-sm font-semibold text-background transition hover:opacity-90"
              >
                {stepIdx + 1 >= totalSteps ? 'Xem kết quả →' : 'Tiếp tục →'}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Nút báo lỗi câu (khi có pathId) */}
        {reportTarget ? (
          <div className="mt-5 border-t border-border/60 pt-3">
            {reportStatus === 'sent' ? (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Đã gửi báo lỗi tới giáo viên để kiểm tra và chỉnh sửa. Cảm ơn bạn!
              </p>
            ) : !reportOpen ? (
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-rose-600"
              >
                <Flag className="h-3 w-3" />
                Nghi ngờ câu này có lỗi? Báo giáo viên
              </button>
            ) : (
              <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3">
                <p className="text-xs font-semibold text-foreground">Báo lỗi câu này cho giáo viên</p>
                <input
                  type="text"
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                  placeholder="Ví dụ: Đáp án B mới đúng theo công thức..."
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                />
                {reportStatus === 'err' ? (
                  <p className="text-[11px] text-rose-600">Chưa gửi được, thử lại nhé.</p>
                ) : null}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reportStatus === 'sending' || !reportNote.trim()}
                    onClick={handleSendReport}
                    className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
                  >
                    {reportStatus === 'sending' ? 'Đang gửi...' : 'Gửi báo lỗi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
