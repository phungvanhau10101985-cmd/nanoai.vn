'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Gamepad2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react'
import type { StepIssueReportRow, StoredLearningPathRow } from '@/lib/db/learning-path-pg'
import type {
  LearningConcept,
  LearningPathJson,
  LearningStep,
  LearningStepType,
} from '@/lib/learning/path-schema'
import { buildStudentSession } from '@/lib/learning/build-session'
import { gradeLearningStep } from '@/lib/learning/grade-step'
import { LearningPlayer } from '@/components/learning/learning-player'
import { MathText } from '@/components/learning/math-text'
import { useCurriculumBehaviorSession } from '@/lib/curriculum/use-curriculum-behavior-tracker'

const STEP_TYPE_META: Record<
  LearningStepType,
  { label: string; badgeClass: string }
> = {
  hook: {
    label: 'Câu đố mở đầu',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
  },
  concept_card: {
    label: 'Thẻ kiến thức',
    badgeClass: 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200',
  },
  mcq: {
    label: 'Trắc nghiệm',
    badgeClass: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200',
  },
  true_false: {
    label: 'Đúng / Sai',
    badgeClass: 'bg-teal-100 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200',
  },
  fill_blank: {
    label: 'Điền từ',
    badgeClass: 'bg-violet-100 text-violet-900 dark:bg-violet-950/60 dark:text-violet-200',
  },
  match_pairs: {
    label: 'Ghép cặp',
    badgeClass: 'bg-cyan-100 text-cyan-900 dark:bg-cyan-950/60 dark:text-cyan-200',
  },
  order_steps: {
    label: 'Sắp xếp',
    badgeClass: 'bg-orange-100 text-orange-900 dark:bg-orange-950/60 dark:text-orange-200',
  },
  categorize: {
    label: 'Phân loại',
    badgeClass: 'bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-950/60 dark:text-fuchsia-200',
  },
  recap: {
    label: 'Chốt bài',
    badgeClass: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
  },
}

function stepSummaryLine(step: LearningStep): string {
  switch (step.type) {
    case 'hook':
      return step.prompt
    case 'concept_card':
      return step.heading
    case 'mcq':
      return step.question
    case 'true_false':
      return step.statement
    case 'fill_blank':
      return step.sentence
    case 'match_pairs':
    case 'order_steps':
    case 'categorize':
      return step.prompt
    case 'recap':
      return step.heading
  }
}

function createTemplateStep(type: LearningStepType, conceptKey: string): LearningStep {
  const id = `step_${Date.now().toString(36)}`
  switch (type) {
    case 'hook':
      return {
        id,
        conceptKey,
        stage: 'warmup',
        type: 'hook',
        prompt: 'Câu đố mở đầu thực tế...',
        options: ['Phương án A', 'Phương án B', 'Phương án C'],
        reveal: 'Lời bật mí ngắn gọn...',
      }
    case 'concept_card':
      return {
        id,
        conceptKey,
        stage: 'learn',
        type: 'concept_card',
        heading: 'Ý chính cần nhớ',
        body: 'Giải thích ngắn gọn 2–3 câu dễ hiểu.',
        bullets: ['Điểm nhớ 1', 'Điểm nhớ 2'],
        example: 'Ví dụ cụ thể gắn với bài học.',
      }
    case 'mcq':
      return {
        id,
        conceptKey,
        stage: 'learn',
        type: 'mcq',
        question: 'Câu hỏi kiểm tra nhanh?',
        options: ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'],
        correctIndex: 0,
        explanation: 'Giải thích vì sao đáp án này đúng.',
        altExplanation: 'Mẹo nhớ nhanh nếu học sinh trả lời nhầm.',
      }
    case 'true_false':
      return {
        id,
        conceptKey,
        stage: 'learn',
        type: 'true_false',
        statement: 'Phát biểu để học sinh nhận định đúng hay sai.',
        correctAnswer: true,
        explanation: 'Giải thích ngắn gọn.',
      }
    case 'fill_blank':
      return {
        id,
        conceptKey,
        stage: 'learn',
        type: 'fill_blank',
        prompt: 'Chọn từ đúng điền vào chỗ trống',
        sentence: 'Điền từ thích hợp vào chỗ trống ___ để hoàn thành câu.',
        wordBank: ['từ đúng', 'từ nhiễu 1', 'từ nhiễu 2', 'từ nhiễu 3'],
        correctWord: 'từ đúng',
        explanation: 'Giải thích từ đúng.',
      }
    case 'match_pairs':
      return {
        id,
        conceptKey,
        stage: 'practice',
        type: 'match_pairs',
        prompt: 'Ghép mỗi khái niệm với nội dung tương ứng',
        pairs: [
          { left: 'Mục 1', right: 'Nội dung 1' },
          { left: 'Mục 2', right: 'Nội dung 2' },
          { left: 'Mục 3', right: 'Nội dung 3' },
        ],
        explanation: 'Giải thích các cặp đúng.',
      }
    case 'order_steps':
      return {
        id,
        conceptKey,
        stage: 'practice',
        type: 'order_steps',
        prompt: 'Sắp xếp các bước theo đúng trình tự',
        correctOrder: ['Bước 1', 'Bước 2', 'Bước 3'],
        explanation: 'Giải thích trình tự đúng.',
      }
    case 'categorize':
      return {
        id,
        conceptKey,
        stage: 'practice',
        type: 'categorize',
        prompt: 'Phân loại các thẻ vào đúng nhóm',
        categories: ['Nhóm 1', 'Nhóm 2'],
        items: [
          { text: 'Thẻ 1', categoryIndex: 0 },
          { text: 'Thẻ 2', categoryIndex: 1 },
          { text: 'Thẻ 3', categoryIndex: 0 },
          { text: 'Thẻ 4', categoryIndex: 1 },
        ],
        explanation: 'Giải thích cách phân loại.',
      }
    case 'recap':
      return {
        id,
        conceptKey,
        stage: 'recap',
        type: 'recap',
        heading: 'Chốt kiến thức tiết học',
        takeaways: ['Ý chốt 1', 'Ý chốt 2', 'Ý chốt 3'],
      }
  }
}

export function LearningPathEditorClient({
  curriculumId,
  lessonNo,
  topic,
  lessonTitle,
  slideCount,
  initialPath,
  openReports = [],
  backHref,
  backLabel,
  curriculumHref,
  gameHref,
}: {
  curriculumId: string
  lessonNo: number
  topic: string
  lessonTitle: string
  slideCount: number
  initialPath: StoredLearningPathRow | null
  openReports?: StepIssueReportRow[]
  backHref: string
  backLabel: string
  curriculumHref?: string
  gameHref?: string
}) {
  const [storedRow, setStoredRow] = useState<StoredLearningPathRow | null>(initialPath)
  const [draft, setDraft] = useState<LearningPathJson | null>(initialPath?.pathJson ?? null)
  const [dirty, setDirty] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [regenStepId, setRegenStepId] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'ok' | 'err'
    text: string
    insufficientCredits?: boolean
  } | null>(null)
  const [newStepType, setNewStepType] = useState<LearningStepType>('mcq')
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({})
  const [conceptsOpen, setConceptsOpen] = useState(false)

  useCurriculumBehaviorSession({
    curriculumId,
    surface: 'review',
    enabled: Boolean(curriculumId),
    onlyTopLevel: true,
    lessonNo,
    initialSection: 'interactive_review',
  })

  const previewSession = useMemo(() => {
    if (!draft) return null
    return buildStudentSession(draft, 'first_review', 'teacher-preview')
  }, [draft])

  const conceptTitleMap = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of draft?.concepts ?? []) m.set(c.key, c.title)
    return m
  }, [draft?.concepts])

  const updateDraft = (updater: (prev: LearningPathJson) => LearningPathJson) => {
    setDraft((prev) => (prev ? updater(prev) : prev))
    setDirty(true)
    setStatusMessage(null)
  }

  const toggleStepExpanded = (id: string) => {
    setExpandedStepIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const allStepsExpanded =
    Boolean(draft?.steps.length) && draft!.steps.every((s) => Boolean(expandedStepIds[s.id]))

  const toggleAllSteps = () => {
    if (!draft) return
    if (allStepsExpanded) {
      setExpandedStepIds({})
    } else {
      const next: Record<string, boolean> = {}
      for (const s of draft.steps) next[s.id] = true
      setExpandedStepIds(next)
    }
  }

  const handleGenerate = async (regenerate: boolean) => {
    if (regenerate && !window.confirm('Tạo lại toàn bộ lộ trình bằng AI? (Phí 0,5 credit)')) {
      return
    }
    setGenerating(true)
    setStatusMessage(null)
    try {
      const res = await fetch('/api/learning-path/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ curriculumId, lessonNo, regenerate }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatusMessage({
          kind: 'err',
          text: data?.error || 'Không tạo được lộ trình bằng AI.',
          insufficientCredits: res.status === 402 || data?.code === 'INSUFFICIENT_CREDITS',
        })
        return
      }
      const nextRow = data.path as StoredLearningPathRow
      setStoredRow(nextRow)
      setDraft(nextRow.pathJson)
      setExpandedStepIds({})
      setDirty(false)
      setStatusMessage({
        kind: 'ok',
        text: data.fromCache
          ? 'Đã tải lộ trình có sẵn của tiết học.'
          : data.creditsCharged
            ? 'Đã tạo lại lộ trình ôn tập & bộ câu hỏi game mới bằng AI (đã trừ 0,5 credit).'
            : 'Đã tạo xong lộ trình ôn tập tương tác! Chạm từng bước để xem hoặc chỉnh sửa.',
      })
    } catch {
      setStatusMessage({ kind: 'err', text: 'Lỗi kết nối khi gọi AI.' })
    } finally {
      setGenerating(false)
    }
  }

  const handleSave = async (status: 'draft' | 'published') => {
    if (!storedRow || !draft) return
    setSaving(true)
    setStatusMessage(null)
    const approveOnly = status === 'published' && !dirty && storedRow.status === 'published'
    try {
      const res = await fetch(`/api/learning-path/${encodeURIComponent(storedRow.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pathJson: draft, status, approveOnly }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatusMessage({ kind: 'err', text: data?.error || 'Không lưu được thay đổi.' })
        return
      }
      const saved = data.path as StoredLearningPathRow
      setStoredRow(saved)
      setDraft(saved.pathJson)
      setDirty(false)
      setStatusMessage({
        kind: 'ok',
        text: approveOnly
          ? 'Đã duyệt bài ôn cho lớp (hoàn tất mục Duyệt bài ôn).'
          : status === 'published'
            ? 'Đã lưu, duyệt và xuất bản bài ôn cho lớp của thầy cô!'
            : 'Đã lưu bản nháp riêng của thầy cô.',
      })
    } catch {
      setStatusMessage({ kind: 'err', text: 'Lỗi mạng khi lưu lộ trình.' })
    } finally {
      setSaving(false)
    }
  }

  const handleRegenerateStep = async (step: LearningStep) => {
    if (!storedRow || !draft || regenStepId) return
    if (!window.confirm('Sinh lại bước này bằng AI? (Phí 0,2 credit)')) {
      return
    }
    setRegenStepId(step.id)
    setStatusMessage(null)
    try {
      const res = await fetch(
        `/api/learning-path/${encodeURIComponent(storedRow.id)}/regenerate-step`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stepId: step.id, targetType: step.type }),
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.step) {
        setStatusMessage({
          kind: 'err',
          text: data?.error || 'Chưa sinh lại được bước này.',
          insufficientCredits: res.status === 402 || data?.code === 'INSUFFICIENT_CREDITS',
        })
        return
      }
      const nextStep = data.step as LearningStep
      updateDraft((prev) => ({
        ...prev,
        steps: prev.steps.map((s) => (s.id === step.id ? nextStep : s)),
      }))
      setExpandedStepIds((prev) => ({ ...prev, [step.id]: true }))
      setStatusMessage({
        kind: 'ok',
        text: data.creditsCharged
          ? 'Đã sinh lại bước mới (đã trừ 0,2 credit). Nhớ bấm Lưu & Xuất bản để cập nhật!'
          : 'Đã sinh lại bước mới. Nhớ bấm Lưu & Xuất bản để cập nhật!',
      })
    } catch {
      setStatusMessage({ kind: 'err', text: 'Lỗi mạng khi sinh lại bước.' })
    } finally {
      setRegenStepId(null)
    }
  }

  const moveStep = (index: number, dir: -1 | 1) => {
    updateDraft((prev) => {
      const nextIdx = index + dir
      if (nextIdx < 0 || nextIdx >= prev.steps.length) return prev
      const copy = [...prev.steps]
      const tmp = copy[index]
      copy[index] = copy[nextIdx]
      copy[nextIdx] = tmp
      return { ...prev, steps: copy }
    })
  }

  const updateStepAt = (index: number, next: LearningStep) => {
    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === index ? next : s)),
    }))
  }

  const deleteStepAt = (index: number) => {
    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== index),
    }))
  }

  const addStep = () => {
    if (!draft) return
    const defaultConceptKey = draft.concepts[0]?.key ?? 'c1'
    const step = createTemplateStep(newStepType, defaultConceptKey)
    updateDraft((prev) => ({ ...prev, steps: [...prev.steps, step] }))
    setExpandedStepIds((prev) => ({ ...prev, [step.id]: true }))
  }

  const addConcept = () => {
    if (!draft) return
    const key = `c${draft.concepts.length + 1}_${Date.now().toString(36).slice(-3)}`
    const next: LearningConcept = {
      key,
      title: `Khái niệm ${draft.concepts.length + 1}`,
      summary: 'Tóm tắt ngắn 1 câu.',
    }
    updateDraft((prev) => ({ ...prev, concepts: [...prev.concepts, next] }))
    setConceptsOpen(true)
  }

  if (previewMode && draft && previewSession) {
    return (
      <div className="min-h-screen bg-background">
        <div className="sticky top-0 z-20 border-b border-border bg-card/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <span className="text-sm font-semibold text-foreground">
              Xem thử góc nhìn học sinh
            </span>
            <button
              type="button"
              onClick={() => setPreviewMode(false)}
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Quay lại trình sửa
            </button>
          </div>
        </div>
        <LearningPlayer
          session={previewSession}
          previewBadge="Xem thử (không lưu điểm)"
          onSubmitAnswer={async ({ stepId, payload }) => {
            const fullStep = draft.steps.find((s) => s.id === stepId)
            if (!fullStep) {
              return { result: { correct: true, isGraded: false, explanation: '' } }
            }
            return { result: gradeLearningStep(draft, fullStep, payload) }
          }}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      {/* Header gọn gàng */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            {curriculumHref ? (
              <Link
                href={curriculumHref}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-950 transition hover:bg-violet-100 dark:border-violet-700/70 dark:bg-violet-950/50 dark:text-violet-100"
              >
                <BookOpen className="h-3.5 w-3.5" />
                ← Quay về giáo trình
              </Link>
            ) : null}
            {gameHref ? (
              <Link
                href={gameHref}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-950 transition hover:bg-rose-100 dark:border-rose-700/70 dark:bg-rose-950/50 dark:text-rose-100"
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                Mở trò chơi
              </Link>
            ) : null}
            {backHref !== curriculumHref ? (
              <Link
                href={backHref}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {backLabel}
              </Link>
            ) : null}
          </div>
          <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
            Duyệt bài ôn · Tiết {lessonNo}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {lessonTitle || topic || 'Giáo trình'} · {slideCount} slide nguồn
          </p>
        </div>

        {storedRow ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {dirty ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                Chưa lưu thay đổi
              </span>
            ) : null}
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                storedRow.status === 'published'
                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
              }`}
            >
              {storedRow.status === 'published' ? 'Đã xuất bản' : 'Bản nháp'}
            </span>
          </div>
        ) : null}
      </div>

      {openReports.length > 0 ? (
        <div className="mb-5 space-y-2 rounded-2xl border border-rose-300 bg-rose-50/80 p-4 dark:border-rose-800 dark:bg-rose-950/35">
          <p className="text-xs font-extrabold text-rose-900 dark:text-rose-100">
            Học sinh báo lỗi {openReports.length} câu — bấm để mở đúng bước và chỉnh sửa (lưu xong sẽ tự đóng báo lỗi):
          </p>
          <ul className="space-y-1.5">
            {openReports.map((rep) => (
              <li key={rep.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/80 px-3 py-2 text-xs">
                <span className="text-foreground">
                  <strong>Bước {rep.stepId}:</strong> {rep.note}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedStepIds((prev) => ({ ...prev, [rep.stepId]: true }))}
                  className="shrink-0 font-semibold text-rose-700 underline dark:text-rose-300"
                >
                  Mở bước này
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          className={`mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            statusMessage.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100'
              : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusMessage.kind === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
            <span>{statusMessage.text}</span>
          </span>
          {statusMessage.insufficientCredits ? (
            <Link
              href="/nap-credit"
              className="shrink-0 rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700"
            >
              Nạp thêm credit →
            </Link>
          ) : null}
        </div>
      ) : null}

      {!draft ? (
        <div className="rounded-3xl border border-dashed border-sky-300 bg-sky-50/40 p-8 text-center dark:border-sky-800 dark:bg-sky-950/20">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-foreground">
            Chưa có bài ôn tương tác cho Tiết {lessonNo}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
            AI sẽ đọc {slideCount} slide của tiết này để tạo thẻ nhắc lại kiến thức xen kẽ câu hỏi,
            ghép cặp, sắp xếp và phân loại cho học sinh ôn tập.
          </p>
          <button
            type="button"
            disabled={generating || slideCount === 0}
            onClick={() => handleGenerate(false)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-45"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                AI đang soạn bài ôn (~10 giây)...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Tạo bài ôn bằng AI (Miễn phí lần đầu)
              </>
            )}
          </button>
          {slideCount === 0 ? (
            <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">
              Tiết này chưa có slide. Hãy tạo slide cho tiết trước khi tạo bài ôn.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Sticky toolbar */}
          <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card/95 p-2.5 shadow-sm backdrop-blur">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-950 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-100"
              >
                <Eye className="h-3.5 w-3.5" />
                Xem thử
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerate(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Tạo lại AI (0,5 credit)
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('draft')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                Lưu nháp
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('published')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {dirty ? 'Lưu & Xuất bản' : storedRow?.status === 'published' ? 'Duyệt bài ôn' : 'Xuất bản'}
              </button>
            </div>
          </div>

          {/* Thông tin chung + Khái niệm thu gọn gọn gàng */}
          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Tên buổi ôn</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium text-foreground"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Mục tiêu ngắn</span>
                <input
                  type="text"
                  value={draft.summary ?? ''}
                  onChange={(e) => updateDraft((p) => ({ ...p, summary: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
            </div>

            <div className="mt-3.5 border-t border-border pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setConceptsOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground hover:text-sky-700"
                >
                  <span>Khái niệm cốt lõi ({draft.concepts.length})</span>
                  {conceptsOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={addConcept}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm khái niệm
                </button>
              </div>

              {!conceptsOpen ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {draft.concepts.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setConceptsOpen(true)}
                      className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {draft.concepts.map((c, idx) => (
                    <div
                      key={c.key}
                      className="grid gap-2 rounded-xl border border-border bg-muted/20 p-2.5 sm:grid-cols-[1fr_1.5fr_auto]"
                    >
                      <input
                        type="text"
                        value={c.title}
                        placeholder="Tên khái niệm"
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            concepts: p.concepts.map((row, i) =>
                              i === idx ? { ...row, title: e.target.value } : row
                            ),
                          }))
                        }
                        className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground"
                      />
                      <input
                        type="text"
                        value={c.summary}
                        placeholder="Tóm tắt 1 câu"
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            concepts: p.concepts.map((row, i) =>
                              i === idx ? { ...row, summary: e.target.value } : row
                            ),
                          }))
                        }
                        className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                      />
                      {draft.concepts.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => {
                              const remaining = p.concepts.filter((_, i) => i !== idx)
                              const fallbackKey = remaining[0].key
                              return {
                                ...p,
                                concepts: remaining,
                                steps: p.steps.map((s) =>
                                  s.conceptKey === c.key ? { ...s, conceptKey: fallbackKey } : s
                                ),
                              }
                            })
                          }
                          aria-label="Xóa khái niệm"
                          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Danh sách bước (mặc định thu gọn 1 dòng dễ quét, chạm để mở sửa) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-foreground">
                  Lộ trình từng bước ({draft.steps.length})
                </h2>
                <button
                  type="button"
                  onClick={toggleAllSteps}
                  className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300"
                >
                  {allStepsExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={newStepType}
                  onChange={(e) => setNewStepType(e.target.value as LearningStepType)}
                  className="rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground"
                >
                  {Object.entries(STEP_TYPE_META).map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addStep}
                  className="inline-flex items-center gap-1 rounded-xl bg-foreground px-3 py-1.5 text-xs font-semibold text-background hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm bước
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {draft.steps.map((step, idx) => (
                <StepEditorCard
                  key={step.id}
                  index={idx}
                  total={draft.steps.length}
                  step={step}
                  concepts={draft.concepts}
                  conceptTitle={conceptTitleMap.get(step.conceptKey) ?? step.conceptKey}
                  expanded={Boolean(expandedStepIds[step.id])}
                  regenerating={regenStepId === step.id}
                  onToggleExpand={() => toggleStepExpanded(step.id)}
                  onChange={(next) => updateStepAt(idx, next)}
                  onMove={(dir) => moveStep(idx, dir)}
                  onDelete={() => deleteStepAt(idx)}
                  onRegenerate={() => handleRegenerateStep(step)}
                />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function StepEditorCard({
  index,
  total,
  step,
  concepts,
  conceptTitle,
  expanded,
  regenerating,
  onToggleExpand,
  onChange,
  onMove,
  onDelete,
  onRegenerate,
}: {
  index: number
  total: number
  step: LearningStep
  concepts: LearningConcept[]
  conceptTitle: string
  expanded: boolean
  regenerating: boolean
  onToggleExpand: () => void
  onChange: (next: LearningStep) => void
  onMove: (dir: -1 | 1) => void
  onDelete: () => void
  onRegenerate: () => void
}) {
  const meta = STEP_TYPE_META[step.type]
  const preview = stepSummaryLine(step)

  return (
    <div
      className={`rounded-2xl border bg-card transition-shadow ${
        expanded ? 'border-sky-300 shadow-sm dark:border-sky-700' : 'border-border hover:border-muted-foreground/40'
      }`}
    >
      {/* Thanh tiêu đề thu gọn / mở rộng */}
      <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-3">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">
            {index + 1}
          </span>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}>
            {meta.label}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
            <MathText text={preview} />
          </span>
          <span className="hidden shrink-0 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground md:inline">
            {conceptTitle}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleExpand}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs font-medium text-foreground hover:bg-muted"
          >
            <Pencil className="h-3 w-3" />
            {expanded ? 'Thu gọn' : 'Sửa'}
          </button>
          <button
            type="button"
            disabled={regenerating}
            onClick={onRegenerate}
            title="Sinh lại bước này bằng AI (0,2 credit)"
            className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40"
          >
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Sinh lại (0,2 cr)</span>
          </button>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label="Lên"
            className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label="Xuống"
            className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label="Xóa bước"
            className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Form chỉnh sửa khi mở rộng */}
      {expanded ? (
        <div className="space-y-3 border-t border-border bg-muted/15 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">Khái niệm gắn với bước này:</span>
            <select
              value={step.conceptKey}
              onChange={(e) => onChange({ ...step, conceptKey: e.target.value })}
              className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground"
            >
              {concepts.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {step.type === 'hook' ? (
            <div className="space-y-2.5 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Câu đố tình huống</span>
                <input
                  type="text"
                  value={step.prompt}
                  onChange={(e) => onChange({ ...step, prompt: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-medium"
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-3">
                {step.options.map((opt, i) => (
                  <input
                    key={i}
                    type="text"
                    value={opt}
                    onChange={(e) =>
                      onChange({
                        ...step,
                        options: step.options.map((o, j) => (j === i ? e.target.value : o)),
                      })
                    }
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                  />
                ))}
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Lời bật mí</span>
                <textarea
                  rows={2}
                  value={step.reveal}
                  onChange={(e) => onChange({ ...step, reveal: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
            </div>
          ) : null}

          {step.type === 'concept_card' ? (
            <div className="space-y-2.5 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Tiêu đề thẻ</span>
                <input
                  type="text"
                  value={step.heading}
                  onChange={(e) => onChange({ ...step, heading: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-semibold"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Giải thích ngắn gọn</span>
                <textarea
                  rows={2}
                  value={step.body}
                  onChange={(e) => onChange({ ...step, body: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Các ý cần lật mở (mỗi dòng 1 ý)</span>
                <textarea
                  rows={3}
                  value={(step.bullets ?? []).join('\n')}
                  onChange={(e) =>
                    onChange({
                      ...step,
                      bullets: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Ví dụ áp dụng</span>
                <input
                  type="text"
                  value={step.example ?? ''}
                  onChange={(e) => onChange({ ...step, example: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
            </div>
          ) : null}

          {step.type === 'mcq' ? (
            <div className="space-y-2.5 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Câu hỏi</span>
                <textarea
                  rows={2}
                  value={step.question}
                  onChange={(e) => onChange({ ...step, question: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-medium"
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {step.options.map((opt, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${step.id}`}
                      checked={step.correctIndex === i}
                      onChange={() => onChange({ ...step, correctIndex: i })}
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        onChange({
                          ...step,
                          options: step.options.map((o, j) => (j === i ? e.target.value : o)),
                        })
                      }
                      className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Lời giải khi làm đúng</span>
                <input
                  type="text"
                  value={step.explanation}
                  onChange={(e) => onChange({ ...step, explanation: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Gợi ý khi làm sai (không lộ đáp án)</span>
                <input
                  type="text"
                  value={step.altExplanation ?? ''}
                  onChange={(e) => onChange({ ...step, altExplanation: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
            </div>
          ) : null}

          {step.type === 'true_false' ? (
            <div className="space-y-2.5 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Phát biểu</span>
                <input
                  type="text"
                  value={step.statement}
                  onChange={(e) => onChange({ ...step, statement: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-medium"
                />
              </label>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={step.correctAnswer === true}
                    onChange={() => onChange({ ...step, correctAnswer: true })}
                  />
                  Đáp án: ĐÚNG
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={step.correctAnswer === false}
                    onChange={() => onChange({ ...step, correctAnswer: false })}
                  />
                  Đáp án: SAI
                </label>
              </div>
              <input
                type="text"
                value={step.explanation}
                onChange={(e) => onChange({ ...step, explanation: e.target.value })}
                placeholder="Lời giải"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
          ) : null}

          {step.type === 'fill_blank' ? (
            <div className="space-y-2.5 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Câu có chỗ trống `___`</span>
                <input
                  type="text"
                  value={step.sentence}
                  onChange={(e) => onChange({ ...step, sentence: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-medium"
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Từ đúng</span>
                  <input
                    type="text"
                    value={step.correctWord}
                    onChange={(e) => onChange({ ...step, correctWord: e.target.value })}
                    className="w-full rounded-lg border border-emerald-400 bg-background px-2.5 py-1.5 text-xs font-semibold"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground">Từ gợi ý (cách nhau dấu phẩy)</span>
                  <input
                    type="text"
                    value={step.wordBank.join(', ')}
                    onChange={(e) =>
                      onChange({
                        ...step,
                        wordBank: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                  />
                </label>
              </div>
              <input
                type="text"
                value={step.explanation}
                onChange={(e) => onChange({ ...step, explanation: e.target.value })}
                placeholder="Lời giải"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
          ) : null}

          {step.type === 'match_pairs' ? (
            <div className="space-y-2.5 text-sm">
              <input
                type="text"
                value={step.prompt}
                onChange={(e) => onChange({ ...step, prompt: e.target.value })}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-medium"
              />
              <div className="space-y-1.5">
                {step.pairs.map((pair, i) => (
                  <div key={i} className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={pair.left}
                      onChange={(e) =>
                        onChange({
                          ...step,
                          pairs: step.pairs.map((p, j) => (j === i ? { ...p, left: e.target.value } : p)),
                        })
                      }
                      className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={pair.right}
                      onChange={(e) =>
                        onChange({
                          ...step,
                          pairs: step.pairs.map((p, j) => (j === i ? { ...p, right: e.target.value } : p)),
                        })
                      }
                      className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
              <input
                type="text"
                value={step.explanation}
                onChange={(e) => onChange({ ...step, explanation: e.target.value })}
                placeholder="Lời giải"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
          ) : null}

          {step.type === 'order_steps' ? (
            <div className="space-y-2.5 text-sm">
              <input
                type="text"
                value={step.prompt}
                onChange={(e) => onChange({ ...step, prompt: e.target.value })}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-medium"
              />
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Mỗi dòng 1 bước theo đúng thứ tự chuẩn</span>
                <textarea
                  rows={4}
                  value={step.correctOrder.join('\n')}
                  onChange={(e) =>
                    onChange({
                      ...step,
                      correctOrder: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
              <input
                type="text"
                value={step.explanation}
                onChange={(e) => onChange({ ...step, explanation: e.target.value })}
                placeholder="Lời giải"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
          ) : null}

          {step.type === 'categorize' ? (
            <div className="space-y-2.5 text-sm">
              <input
                type="text"
                value={step.prompt}
                onChange={(e) => onChange({ ...step, prompt: e.target.value })}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-medium"
              />
              <div className="grid gap-2 sm:grid-cols-3">
                {step.categories.map((cat, i) => (
                  <input
                    key={i}
                    type="text"
                    value={cat}
                    onChange={(e) =>
                      onChange({
                        ...step,
                        categories: step.categories.map((c, j) => (j === i ? e.target.value : c)),
                      })
                    }
                    placeholder={`Nhóm ${i + 1}`}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                  />
                ))}
              </div>
              <div className="space-y-1.5">
                {step.items.map((it, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={it.text}
                      onChange={(e) =>
                        onChange({
                          ...step,
                          items: step.items.map((row, j) =>
                            j === i ? { ...row, text: e.target.value } : row
                          ),
                        })
                      }
                      className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={it.categoryIndex}
                      onChange={(e) =>
                        onChange({
                          ...step,
                          items: step.items.map((row, j) =>
                            j === i ? { ...row, categoryIndex: Number(e.target.value) } : row
                          ),
                        })
                      }
                      className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                    >
                      {step.categories.map((c, ci) => (
                        <option key={ci} value={ci}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <input
                type="text"
                value={step.explanation}
                onChange={(e) => onChange({ ...step, explanation: e.target.value })}
                placeholder="Lời giải"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
          ) : null}

          {step.type === 'recap' ? (
            <div className="space-y-2.5 text-sm">
              <input
                type="text"
                value={step.heading}
                onChange={(e) => onChange({ ...step, heading: e.target.value })}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-semibold"
              />
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Các ý chốt (mỗi dòng 1 ý)</span>
                <textarea
                  rows={4}
                  value={step.takeaways.join('\n')}
                  onChange={(e) =>
                    onChange({
                      ...step,
                      takeaways: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
