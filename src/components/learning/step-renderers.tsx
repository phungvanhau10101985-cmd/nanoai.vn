'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  Link2,
  Lock,
  PenLine,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react'
import type { StudentLearningStep } from '@/lib/learning/path-schema'
import type { GradeStepResult, StudentAnswerPayload } from '@/lib/learning/grade-step'
import { countMathTextChars, MathText } from './math-text'

const PAIR_BADGE_COLORS = [
  'bg-sky-500 text-white border-sky-600',
  'bg-violet-500 text-white border-violet-600',
  'bg-amber-500 text-white border-amber-600',
  'bg-emerald-500 text-white border-emerald-600',
  'bg-rose-500 text-white border-rose-600',
  'bg-cyan-600 text-white border-cyan-700',
]

type StepProps = {
  step: StudentLearningStep
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}

export function LearningStepView({ step, disabled, result, onSubmit }: StepProps) {
  switch (step.type) {
    case 'hook':
      return <HookStepView step={step} disabled={disabled} result={result} onSubmit={onSubmit} />
    case 'concept_card':
      return <ConceptCardView step={step} disabled={disabled} onSubmit={onSubmit} />
    case 'mcq':
      return <McqStepView step={step} disabled={disabled} result={result} onSubmit={onSubmit} />
    case 'true_false':
      return <TrueFalseStepView step={step} disabled={disabled} result={result} onSubmit={onSubmit} />
    case 'fill_blank':
      return <FillBlankStepView step={step} disabled={disabled} result={result} onSubmit={onSubmit} />
    case 'match_pairs':
      return <MatchPairsStepView step={step} disabled={disabled} result={result} onSubmit={onSubmit} />
    case 'order_steps':
      return <OrderStepsStepView step={step} disabled={disabled} result={result} onSubmit={onSubmit} />
    case 'categorize':
      return <CategorizeStepView step={step} disabled={disabled} result={result} onSubmit={onSubmit} />
    case 'recap':
      return <RecapStepView step={step} disabled={disabled} onSubmit={onSubmit} />
  }
}

function HookStepView({
  step,
  disabled,
  result,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'hook' }>
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const [selected, setSelected] = useState<number | null>(null)
  useEffect(() => {
    setSelected(null)
  }, [step.id])

  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
        <Sparkles className="h-3.5 w-3.5" />
        Đoán nhanh mở đầu (sai không mất điểm)
      </div>
      <h2 className="text-lg font-bold leading-snug text-foreground sm:text-xl"><MathText text={step.prompt} /></h2>
      <div className="space-y-2.5">
        {step.options.map((opt, idx) => {
          const isPicked = selected === idx
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || result != null}
              onClick={() => {
                setSelected(idx)
                onSubmit({ kind: 'hook', selectedIndex: idx })
              }}
              className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-sm font-medium transition-all sm:text-base ${
                isPicked
                  ? 'border-amber-500 bg-amber-50 text-amber-950 dark:border-amber-400 dark:bg-amber-950/40 dark:text-amber-100'
                  : 'border-border bg-card text-foreground hover:border-amber-400/70 hover:bg-muted/40'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold">
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="flex-1"><MathText text={opt} /></span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

type ReadingCardItem = {
  id: string
  kind: 'body' | 'bullet' | 'example'
  label: string
  text: string
}

const SWIPE_COMPLETE_PX = 42

function ConceptCardView({
  step,
  disabled,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'concept_card' }>
  disabled: boolean
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const items = useMemo<ReadingCardItem[]>(() => {
    const list: ReadingCardItem[] = []
    if (step.bullets && step.bullets.length > 0) {
      step.bullets.forEach((b, idx) => {
        list.push({
          id: `b-${idx}`,
          kind: 'bullet',
          label: `Ý ${idx + 1}`,
          text: b,
        })
      })
    }
    if (step.example && step.example.trim()) {
      list.push({
        id: 'example',
        kind: 'example',
        label: 'Ví dụ áp dụng',
        text: step.example.trim(),
      })
    }
    if (list.length === 0) {
      list.push({
        id: 'body',
        kind: 'body',
        label: 'Kiến thức trọng tâm',
        text: step.body,
      })
    }
    return list
  }, [step.body, step.bullets, step.example])

  // Số thẻ đã bấm lật mở (từ 0..items.length). Thẻ `openedCount - 1` có thể đang chạy hiệu ứng gõ chữ.
  const [openedCount, setOpenedCount] = useState(0)
  const [typingIndex, setTypingIndex] = useState<number | null>(null)
  const [typedChars, setTypedChars] = useState(0)
  const [dragOffset, setDragOffset] = useState(0)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const dragStartXRef = useRef<number | null>(null)

  useEffect(() => {
    setOpenedCount(0)
    setTypingIndex(null)
    setTypedChars(0)
    setDragOffset(0)
    setDraggingIndex(null)
  }, [step.id])

  // Hiệu ứng hiện chữ dần giống bộ gõ cho thẻ vừa lật
  useEffect(() => {
    if (typingIndex == null) return
    const item = items[typingIndex]
    if (!item) {
      setTypingIndex(null)
      return
    }
    const totalChars = countMathTextChars(item.text)
    if (totalChars <= 0) {
      setTypingIndex(null)
      return
    }
    // Nhịp gõ chậm rãi vừa tầm mắt học sinh đọc theo (~65ms/ký tự, 1.6s–5.5s tùy độ dài)
    const targetDurationMs = Math.max(1600, Math.min(5500, totalChars * 68))
    const intervalMs = Math.max(52, Math.min(85, Math.round(targetDurationMs / totalChars)))

    const timer = window.setInterval(() => {
      setTypedChars((prev) => {
        const next = prev + 1
        if (next >= totalChars) {
          window.clearInterval(timer)
          setTypingIndex(null)
          return totalChars
        }
        return next
      })
    }, intervalMs)

    return () => window.clearInterval(timer)
  }, [typingIndex, items])

  const totalItems = items.length
  const isTyping = typingIndex != null
  const completedCount = isTyping ? Math.max(0, openedCount - 1) : openedCount
  const allRevealed = openedCount >= totalItems && !isTyping
  const progressPct = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 100

  const revealLine = (idx: number) => {
    if (disabled || isTyping || idx !== openedCount || openedCount >= totalItems) return
    setOpenedCount(idx + 1)
    setTypedChars(0)
    setTypingIndex(idx)
  }

  const handlePointerDown = (idx: number, clientX: number) => {
    if (disabled || isTyping || idx !== openedCount) return
    dragStartXRef.current = clientX
    setDraggingIndex(idx)
    setDragOffset(0)
  }

  const handlePointerMove = (idx: number, clientX: number) => {
    if (draggingIndex !== idx || dragStartXRef.current == null) return
    const delta = Math.max(0, Math.min(110, clientX - dragStartXRef.current))
    setDragOffset(delta)
  }

  const handlePointerEnd = (idx: number) => {
    if (draggingIndex !== idx) return
    const moved = dragOffset
    dragStartXRef.current = null
    setDraggingIndex(null)
    setDragOffset(0)
    if (moved >= SWIPE_COMPLETE_PX || moved < 8) {
      revealLine(idx)
    }
  }

  const showBodyHeader = items[0]?.kind !== 'body'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-900 dark:bg-sky-950/60 dark:text-sky-200">
          <BookOpen className="h-3.5 w-3.5" />
          Nhắc lại nhanh 1 ý
        </span>
        <span className="text-xs font-semibold text-muted-foreground">
          Đã lật <strong className="text-sky-700 dark:text-sky-300">{completedCount}/{totalItems}</strong> ý
        </span>
      </div>

      {/* Dòng nhắc chép bài xuống vở — luôn hiển thị ở mỗi thẻ kiến thức */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/85 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/35 dark:text-amber-100">
        <PenLine className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p>
          <strong className="font-bold">Mẹo nhớ lâu:</strong> Em hãy lấy giấy bút{' '}
          <strong>chép lại các ý dưới đây xuống vở</strong> — tự tay viết ra giúp ghi nhớ nhanh và lâu hơn nhiều lần so với chỉ đọc màn hình!
        </p>
      </div>

      <h2 className="text-xl font-bold leading-snug text-foreground">
        <MathText text={step.heading} />
      </h2>

      {showBodyHeader ? (
        <p className="text-base leading-relaxed text-foreground/90">
          <MathText text={step.body} />
        </p>
      ) : null}

      {step.imageUrl ? (
        <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={step.imageUrl}
            alt={step.heading}
            className="mx-auto max-h-64 w-full object-contain"
            loading="lazy"
          />
        </div>
      ) : null}

      {/* Các dòng kiến thức: ban đầu chỉ hiện tên Ý, chạm/vuốt sẽ gõ mở dần từng chữ */}
      <div className="space-y-2.5">
        {items.map((item, idx) => {
          const isOpened = idx < openedCount
          const isCurrentlyTyping = typingIndex === idx
          const isNextToOpen = !isTyping && idx === openedCount
          const isLocked = idx > openedCount || (isTyping && idx === openedCount)
          const isExample = item.kind === 'example'
          const tx = draggingIndex === idx ? dragOffset : 0

          return (
            <div
              key={item.id}
              role={isNextToOpen ? 'button' : undefined}
              tabIndex={isNextToOpen ? 0 : -1}
              aria-disabled={!isNextToOpen}
              onKeyDown={(e) => {
                if (isNextToOpen && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  revealLine(idx)
                }
              }}
              onPointerDown={(e) => handlePointerDown(idx, e.clientX)}
              onPointerMove={(e) => handlePointerMove(idx, e.clientX)}
              onPointerUp={() => handlePointerEnd(idx)}
              onPointerCancel={() => {
                dragStartXRef.current = null
                setDraggingIndex(null)
                setDragOffset(0)
              }}
              style={tx > 0 ? { transform: `translateX(${tx}px)` } : undefined}
              className={`relative select-none rounded-2xl border-2 p-3.5 transition-all touch-pan-y ${
                isCurrentlyTyping
                  ? isExample
                    ? 'border-emerald-500 bg-emerald-50/90 text-emerald-950 shadow-sm dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                    : 'border-sky-500 bg-sky-50/90 text-foreground shadow-sm dark:border-sky-400 dark:bg-sky-950/40'
                  : isOpened
                    ? isExample
                      ? 'border-emerald-300 bg-emerald-50/75 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100'
                      : 'border-emerald-300/90 bg-emerald-50/50 text-foreground dark:border-emerald-800/70 dark:bg-emerald-950/25'
                    : isNextToOpen
                      ? isExample
                        ? 'cursor-pointer border-emerald-500 bg-emerald-50/70 text-emerald-950 shadow-sm ring-2 ring-emerald-400/25 hover:bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950/35 dark:text-emerald-100'
                        : 'cursor-pointer border-sky-500 bg-sky-50/75 text-foreground shadow-sm ring-2 ring-sky-400/25 hover:bg-sky-50 dark:border-sky-400 dark:bg-sky-950/35'
                      : 'border-dashed border-border bg-muted/25 text-muted-foreground opacity-60'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isOpened && !isCurrentlyTyping
                      ? 'bg-emerald-600 text-white'
                      : isCurrentlyTyping || isNextToOpen
                        ? isExample
                          ? 'bg-emerald-500 text-white'
                          : 'bg-sky-600 text-white'
                        : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {isOpened && !isCurrentlyTyping ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : isLocked ? (
                    <Lock className="h-3 w-3" />
                  ) : isExample ? (
                    <Lightbulb className="h-3.5 w-3.5" />
                  ) : (
                    idx + 1
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide">
                      {item.label}
                    </span>
                    {isCurrentlyTyping ? (
                      <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                        Đang hiện dần...
                      </span>
                    ) : isOpened ? (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Đã mở ✓
                      </span>
                    ) : isNextToOpen ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Chạm / vuốt để mở
                        <ChevronRight className="h-3 w-3" />
                      </span>
                    ) : (
                      <span className="text-[11px]">Mở ý trên trước</span>
                    )}
                  </div>

                  {isOpened ? (
                    <p className="text-sm font-medium leading-relaxed sm:text-base">
                      <MathText
                        text={item.text}
                        maxChars={isCurrentlyTyping ? typedChars : undefined}
                        showCursor={isCurrentlyTyping}
                      />
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Chỉ hiện nút Đã nhớ sau khi đã lật mở hết toàn bộ các ý */}
      {allRevealed ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSubmit({ kind: 'ack' })}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          Đã nhớ & chép xong — Kiểm tra ngay →
        </button>
      ) : (
        <div className="relative mt-2 overflow-hidden rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-center text-xs font-medium text-muted-foreground">
          <span
            className="pointer-events-none absolute inset-y-0 left-0 bg-sky-500/15 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
          <span className="relative">
            Chạm hoặc vuốt lật hết các ý trên để hiện nút Đã nhớ ({completedCount}/{totalItems})
          </span>
        </div>
      )}
    </div>
  )
}

function McqStepView({
  step,
  disabled,
  result,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'mcq' }>
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const [triedWrong, setTriedWrong] = useState<number[]>([])
  const [lastSubmitted, setLastSubmitted] = useState<number | null>(null)

  useEffect(() => {
    setSelected(null)
    setTriedWrong([])
    setLastSubmitted(null)
  }, [step.id])

  useEffect(() => {
    if (result && !result.correct && lastSubmitted != null) {
      setTriedWrong((prev) => (prev.includes(lastSubmitted) ? prev : [...prev, lastSubmitted]))
    }
  }, [result, lastSubmitted])

  const solved = Boolean(result?.correct)
  const correctIndex =
    solved && result?.correctPayload && typeof result.correctPayload.correctIndex === 'number'
      ? result.correctPayload.correctIndex
      : null

  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200">
        {step.stage === 'boss' ? 'Thử thách tổng hợp' : 'Chọn đáp án đúng'}
      </div>
      <h2 className="text-lg font-bold leading-snug text-foreground sm:text-xl"><MathText text={step.question} /></h2>
      <div className="space-y-2.5">
        {step.options.map((opt, idx) => {
          const isPicked = selected === idx
          const isCorrectOption = solved && correctIndex === idx
          const wasTriedWrong = !solved && triedWrong.includes(idx)
          let cls = 'border-border bg-card text-foreground hover:border-indigo-400/70 hover:bg-muted/40'
          if (isCorrectOption) {
            cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
          } else if (wasTriedWrong) {
            cls = 'border-rose-300 bg-rose-50/60 text-rose-900/70 line-through decoration-rose-400/70 dark:border-rose-800/70 dark:bg-rose-950/25 dark:text-rose-200/70'
          } else if (isPicked) {
            cls = 'border-indigo-500 bg-indigo-50 text-indigo-950 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-100'
          }
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || solved || wasTriedWrong}
              onClick={() => setSelected(idx)}
              className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-sm font-medium transition-all sm:text-base ${cls}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-xs font-bold">
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="flex-1"><MathText text={opt} /></span>
              {isCorrectOption ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : null}
              {wasTriedWrong ? <XCircle className="h-5 w-5 shrink-0 text-rose-500" /> : null}
            </button>
          )
        })}
      </div>
      {!solved ? (
        <button
          type="button"
          disabled={disabled || selected == null || triedWrong.includes(selected)}
          onClick={() => {
            if (selected != null) {
              setLastSubmitted(selected)
              onSubmit({ kind: 'mcq', selectedIndex: selected })
            }
          }}
          className="w-full rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-40"
        >
          {triedWrong.length > 0 ? 'Kiểm tra lại đáp án' : 'Kiểm tra đáp án'}
        </button>
      ) : null}
    </div>
  )
}

function TrueFalseStepView({
  step,
  disabled,
  result,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'true_false' }>
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const [picked, setPicked] = useState<boolean | null>(null)
  const [wrongVal, setWrongVal] = useState<boolean | null>(null)

  useEffect(() => {
    setPicked(null)
    setWrongVal(null)
  }, [step.id])

  useEffect(() => {
    if (result && !result.correct && picked != null) {
      setWrongVal(picked)
    }
  }, [result, picked])

  const solved = Boolean(result?.correct)
  const correctAnswer =
    solved && result?.correctPayload && typeof result.correctPayload.correctAnswer === 'boolean'
      ? result.correctPayload.correctAnswer
      : null

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-900 dark:bg-teal-950/60 dark:text-teal-200">
        Đúng hay Sai?
      </div>
      <div className="rounded-2xl border border-border bg-muted/30 p-5">
        <p className="text-lg font-bold leading-relaxed text-foreground"><MathText text={step.statement} /></p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[
          { val: true, label: 'ĐÚNG' },
          { val: false, label: 'SAI' },
        ].map((btn) => {
          const isCorrectBtn = solved && correctAnswer === btn.val
          const isWrongBtn = !solved && wrongVal === btn.val
          let cls = 'border-border bg-card text-foreground hover:border-teal-400 hover:bg-muted/40'
          if (isCorrectBtn) {
            cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100'
          } else if (isWrongBtn) {
            cls = 'border-rose-300 bg-rose-50/70 text-rose-900/70 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200/70'
          } else if (picked === btn.val && !isWrongBtn) {
            cls = 'border-teal-500 bg-teal-50 text-teal-950 dark:bg-teal-950/40 dark:text-teal-100'
          }
          return (
            <button
              key={btn.label}
              type="button"
              disabled={disabled || solved || isWrongBtn}
              onClick={() => {
                setPicked(btn.val)
                onSubmit({ kind: 'true_false', answer: btn.val })
              }}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-4 py-5 text-base font-bold transition-all ${cls}`}
            >
              <span>{btn.label}</span>
              {isWrongBtn ? <span className="text-xs font-medium text-rose-600">Chưa đúng</span> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function FillBlankStepView({
  step,
  disabled,
  result,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'fill_blank' }>
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const [word, setWord] = useState<string | null>(null)
  const [triedWrong, setTriedWrong] = useState<string[]>([])
  const [lastSubmitted, setLastSubmitted] = useState<string | null>(null)

  useEffect(() => {
    setWord(null)
    setTriedWrong([])
    setLastSubmitted(null)
  }, [step.id])

  useEffect(() => {
    if (result && !result.correct && lastSubmitted) {
      setTriedWrong((prev) => (prev.includes(lastSubmitted) ? prev : [...prev, lastSubmitted]))
      setWord((cur) => (cur === lastSubmitted ? null : cur))
    }
  }, [result, lastSubmitted])

  const solved = Boolean(result?.correct)
  const parts = step.sentence.split('___')

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-900 dark:bg-violet-950/60 dark:text-violet-200">
        Điền từ vào chỗ trống
      </div>
      <p className="text-sm font-medium text-muted-foreground">{step.prompt}</p>
      <div className="rounded-2xl border border-border bg-muted/25 p-5 text-base font-medium leading-loose text-foreground sm:text-lg">
        <MathText text={parts[0]} />
        <button
          type="button"
          disabled={disabled || solved || !word}
          onClick={() => setWord(null)}
          className={`mx-1.5 inline-flex min-w-[92px] items-center justify-center rounded-lg border-2 px-3 py-0.5 text-sm font-bold transition sm:text-base ${
            solved
              ? 'border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100'
              : word
                ? 'border-violet-500 bg-violet-100 text-violet-950 dark:bg-violet-950/60 dark:text-violet-100'
                : 'border-dashed border-muted-foreground/50 bg-background text-muted-foreground'
          }`}
        >
          {word ? <MathText text={word} /> : 'chạm chọn từ'}
        </button>
        <MathText text={parts.slice(1).join('___')} />
      </div>

      <div className="flex flex-wrap gap-2">
        {step.wordBank.map((chip, idx) => {
          const isSelected = word === chip
          const wasWrong = !solved && triedWrong.includes(chip)
          return (
            <button
              key={`${chip}-${idx}`}
              type="button"
              disabled={disabled || solved || wasWrong}
              onClick={() => setWord(isSelected ? null : chip)}
              className={`rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition ${
                wasWrong
                  ? 'border-rose-300 bg-rose-50/60 text-rose-900/60 line-through dark:border-rose-800 dark:bg-rose-950/25 dark:text-rose-200/60'
                  : isSelected
                    ? 'border-violet-500 bg-violet-600 text-white'
                    : 'border-border bg-card text-foreground hover:border-violet-400 hover:bg-muted/40'
              }`}
            >
              <MathText text={chip} />
            </button>
          )
        })}
      </div>

      {!solved ? (
        <button
          type="button"
          disabled={disabled || !word}
          onClick={() => {
            if (word) {
              setLastSubmitted(word)
              onSubmit({ kind: 'fill_blank', word })
            }
          }}
          className="w-full rounded-xl bg-violet-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-700 disabled:opacity-40"
        >
          {triedWrong.length > 0 ? 'Kiểm tra lại' : 'Kiểm tra'}
        </button>
      ) : null}
    </div>
  )
}

function MatchPairsStepView({
  step,
  disabled,
  result,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'match_pairs' }>
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null)
  const [links, setLinks] = useState<Array<{ left: string; right: string }>>([])

  useEffect(() => {
    setSelectedLeft(null)
    setLinks([])
  }, [step.id])

  const solved = Boolean(result?.correct)

  const leftIndexMap = new Map<string, number>()
  const rightIndexMap = new Map<string, number>()
  links.forEach((p, i) => {
    leftIndexMap.set(p.left, i)
    rightIndexMap.set(p.right, i)
  })

  const handleLeftClick = (left: string) => {
    if (disabled || solved) return
    if (leftIndexMap.has(left)) {
      setLinks((prev) => prev.filter((p) => p.left !== left))
      setSelectedLeft(left)
      return
    }
    setSelectedLeft((cur) => (cur === left ? null : left))
  }

  const handleRightClick = (right: string) => {
    if (disabled || solved) return
    if (!selectedLeft) {
      if (rightIndexMap.has(right)) {
        setLinks((prev) => prev.filter((p) => p.right !== right))
      }
      return
    }
    setLinks((prev) => [
      ...prev.filter((p) => p.left !== selectedLeft && p.right !== right),
      { left: selectedLeft, right },
    ])
    setSelectedLeft(null)
  }

  const allLinked = links.length === step.leftItems.length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-100 px-3 py-1 text-xs font-semibold text-cyan-900 dark:bg-cyan-950/60 dark:text-cyan-200">
          <Link2 className="h-3.5 w-3.5" />
          Trò chơi ghép cặp
        </span>
        {links.length > 0 && !solved ? (
          <button
            type="button"
            onClick={() => {
              setLinks([])
              setSelectedLeft(null)
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Tháo hết ghép lại
          </button>
        ) : null}
      </div>
      <h2 className="text-base font-bold text-foreground sm:text-lg">{step.prompt}</h2>
      <p className="text-xs text-muted-foreground">
        Chạm một thẻ cột trái rồi chạm thẻ tương ứng ở cột phải. Chạm vào thẻ đã ghép để tháo ra.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2.5">
          {step.leftItems.map((left) => {
            const pairIdx = leftIndexMap.get(left)
            const isActive = selectedLeft === left
            return (
              <button
                key={left}
                type="button"
                disabled={disabled || solved}
                onClick={() => handleLeftClick(left)}
                className={`relative flex min-h-[56px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-xs font-semibold transition sm:text-sm ${
                  solved
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100'
                    : isActive
                      ? 'border-cyan-500 bg-cyan-50 text-cyan-950 ring-2 ring-cyan-400/40 dark:bg-cyan-950/50 dark:text-cyan-100'
                      : pairIdx != null
                        ? 'border-cyan-400/70 bg-muted/40 text-foreground'
                        : 'border-border bg-card text-foreground hover:border-cyan-400/60'
                }`}
              >
                <span className="flex-1"><MathText text={left} /></span>
                {pairIdx != null ? (
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      PAIR_BADGE_COLORS[pairIdx % PAIR_BADGE_COLORS.length]
                    }`}
                  >
                    {pairIdx + 1}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        <div className="space-y-2.5">
          {step.rightItems.map((right) => {
            const pairIdx = rightIndexMap.get(right)
            return (
              <button
                key={right}
                type="button"
                disabled={disabled || solved}
                onClick={() => handleRightClick(right)}
                className={`relative flex min-h-[56px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-xs font-medium transition sm:text-sm ${
                  solved
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100'
                    : pairIdx != null
                      ? 'border-cyan-400/70 bg-muted/40 text-foreground'
                      : selectedLeft
                        ? 'border-dashed border-cyan-500/80 bg-cyan-50/40 text-foreground hover:bg-cyan-50 dark:bg-cyan-950/20'
                        : 'border-border bg-card text-foreground'
                }`}
              >
                {pairIdx != null ? (
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      PAIR_BADGE_COLORS[pairIdx % PAIR_BADGE_COLORS.length]
                    }`}
                  >
                    {pairIdx + 1}
                  </span>
                ) : null}
                <span className="flex-1"><MathText text={right} /></span>
              </button>
            )
          })}
        </div>
      </div>

      {!solved ? (
        <button
          type="button"
          disabled={disabled || !allLinked}
          onClick={() => onSubmit({ kind: 'match_pairs', pairs: links })}
          className="w-full rounded-xl bg-cyan-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-700 disabled:opacity-40"
        >
          {result && !result.correct
            ? `Kiểm tra lại (${links.length}/${step.leftItems.length} cặp)`
            : `Kiểm tra (${links.length}/${step.leftItems.length} cặp)`}
        </button>
      ) : null}
    </div>
  )
}

function OrderStepsStepView({
  step,
  disabled,
  result,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'order_steps' }>
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const [items, setItems] = useState<string[]>(step.shuffledItems)
  useEffect(() => {
    setItems(step.shuffledItems)
  }, [step.id, step.shuffledItems])

  const solved = Boolean(result?.correct)

  const move = (idx: number, dir: -1 | 1) => {
    if (disabled || solved) return
    const nextIdx = idx + dir
    if (nextIdx < 0 || nextIdx >= items.length) return
    setItems((prev) => {
      const copy = [...prev]
      const tmp = copy[idx]
      copy[idx] = copy[nextIdx]
      copy[nextIdx] = tmp
      return copy
    })
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-900 dark:bg-orange-950/60 dark:text-orange-200">
        Sắp xếp đúng thứ tự
      </div>
      <h2 className="text-base font-bold text-foreground sm:text-lg">{step.prompt}</h2>
      <p className="text-xs text-muted-foreground">
        Bấm mũi tên lên / xuống để xếp các mục theo đúng trình tự từ 1 đến {items.length}.
      </p>

      <div className="space-y-2.5">
        {items.map((text, idx) => (
          <div
            key={`${text}-${idx}`}
            className={`flex items-center gap-3 rounded-xl border-2 px-3.5 py-3 transition ${
              solved
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                : 'border-border bg-card'
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-900 dark:bg-orange-950/60 dark:text-orange-200">
              {idx + 1}
            </span>
            <span className="flex-1 text-sm font-medium text-foreground"><MathText text={text} /></span>
            {!solved ? (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={disabled || idx === 0}
                  onClick={() => move(idx, -1)}
                  aria-label="Đưa lên"
                  className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={disabled || idx === items.length - 1}
                  onClick={() => move(idx, 1)}
                  aria-label="Đưa xuống"
                  className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {!solved ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSubmit({ kind: 'order_steps', order: items })}
          className="w-full rounded-xl bg-orange-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-40"
        >
          {result && !result.correct ? 'Kiểm tra lại thứ tự' : 'Kiểm tra thứ tự'}
        </button>
      ) : null}
    </div>
  )
}

function CategorizeStepView({
  step,
  disabled,
  result,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'categorize' }>
  disabled: boolean
  result: GradeStepResult | null
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  const [selectedItem, setSelectedItem] = useState<string | null>(null)
  const [placed, setPlaced] = useState<Record<string, number>>({})

  useEffect(() => {
    setSelectedItem(null)
    setPlaced({})
  }, [step.id])

  const solved = Boolean(result?.correct)
  const unplaced = step.items.filter((it) => placed[it] === undefined)
  const placedCount = Object.keys(placed).length

  const assignToCategory = (catIdx: number) => {
    if (disabled || solved || !selectedItem) return
    setPlaced((prev) => ({ ...prev, [selectedItem]: catIdx }))
    setSelectedItem(null)
  }

  const removeFromBucket = (itemText: string) => {
    if (disabled || solved) return
    setPlaced((prev) => {
      const next = { ...prev }
      delete next[itemText]
      return next
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-100 px-3 py-1 text-xs font-semibold text-fuchsia-900 dark:bg-fuchsia-950/60 dark:text-fuchsia-200">
          Phân loại thẻ vào nhóm
        </span>
        {placedCount > 0 && !solved ? (
          <button
            type="button"
            onClick={() => {
              setPlaced({})
              setSelectedItem(null)
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Xếp lại từ đầu
          </button>
        ) : null}
      </div>
      <h2 className="text-base font-bold text-foreground sm:text-lg">{step.prompt}</h2>
      <p className="text-xs text-muted-foreground">
        Chạm một thẻ rồi chạm nhóm tương ứng để xếp vào. Chạm thẻ trong nhóm để rút ra đổi nhóm.
      </p>

      {unplaced.length > 0 ? (
        <div className="flex flex-wrap gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-3">
          {unplaced.map((itemText) => {
            const active = selectedItem === itemText
            return (
              <button
                key={itemText}
                type="button"
                disabled={disabled || solved}
                onClick={() => setSelectedItem(active ? null : itemText)}
                className={`rounded-lg border-2 px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'border-fuchsia-500 bg-fuchsia-600 text-white shadow-sm'
                    : 'border-border bg-card text-foreground hover:border-fuchsia-400'
                }`}
              >
                {itemText}
              </button>
            )
          })}
        </div>
      ) : null}

      <div className={`grid gap-3 ${step.categories.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {step.categories.map((catLabel, catIdx) => {
          const itemsInCat = step.items.filter((it) => placed[it] === catIdx)
          return (
            <div
              key={catIdx}
              onClick={() => assignToCategory(catIdx)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  assignToCategory(catIdx)
                }
              }}
              className={`min-h-[104px] rounded-2xl border-2 p-3 transition ${
                solved
                  ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30'
                  : selectedItem
                    ? 'cursor-pointer border-fuchsia-400 bg-fuchsia-50/50 hover:bg-fuchsia-50 dark:bg-fuchsia-950/25'
                    : 'border-border bg-card'
              }`}
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {catLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {itemsInCat.length === 0 ? (
                  <span className="text-xs italic text-muted-foreground/70">
                    {selectedItem ? 'Chạm vào đây để đặt thẻ' : 'Chưa có thẻ'}
                  </span>
                ) : (
                  itemsInCat.map((itemText) => (
                    <button
                      key={itemText}
                      type="button"
                      disabled={disabled || solved}
                      onClick={(e) => {
                        e.stopPropagation()
                        removeFromBucket(itemText)
                      }}
                      className="rounded-lg border border-fuchsia-300 bg-fuchsia-100/80 px-2.5 py-1 text-xs font-semibold text-fuchsia-950 dark:border-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-100"
                    >
                      {itemText} {!solved ? '×' : ''}
                    </button>
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>

      {!solved ? (
        <button
          type="button"
          disabled={disabled || placedCount < step.items.length}
          onClick={() =>
            onSubmit({
              kind: 'categorize',
              assignments: step.items.map((text) => ({
                text,
                categoryIndex: placed[text] ?? 0,
              })),
            })
          }
          className="w-full rounded-xl bg-fuchsia-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-fuchsia-700 disabled:opacity-40"
        >
          {result && !result.correct
            ? `Kiểm tra lại (${placedCount}/${step.items.length} thẻ)`
            : `Kiểm tra (${placedCount}/${step.items.length} thẻ)`}
        </button>
      ) : null}
    </div>
  )
}

function RecapStepView({
  step,
  disabled,
  onSubmit,
}: {
  step: Extract<StudentLearningStep, { type: 'recap' }>
  disabled: boolean
  onSubmit: (payload: StudentAnswerPayload) => void
}) {
  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
        <Check className="h-3.5 w-3.5" />
        Chốt kiến thức cốt lõi
      </div>
      <h2 className="text-xl font-bold text-foreground">{step.heading}</h2>
      <ul className="space-y-2.5">
        {step.takeaways.map((item, idx) => (
          <li
            key={idx}
            className="flex items-start gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 text-sm font-medium text-foreground dark:border-emerald-800/60 dark:bg-emerald-950/25"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
              {idx + 1}
            </span>
            <span className="leading-relaxed"><MathText text={item} /></span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSubmit({ kind: 'ack' })}
        className="w-full rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
      >
        Hoàn thành buổi ôn 🎉
      </button>
    </div>
  )
}
