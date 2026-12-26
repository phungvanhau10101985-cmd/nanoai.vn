'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  BellRing,
  BookOpen,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  FolderOpen,
  Gamepad2,
  GraduationCap,
  Layers,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Table2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  SUBJECTS,
  gradeLevelLabel,
} from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import {
  groupStudioClasses,
  resolveInitialStudioPickerStep,
  resolveStepAfterPickingClass,
  resolveStepAfterPickingCurriculum,
  studioCurriculumMatchesClass,
  type GroupedStudioClass,
  type StudioHubAction,
  type StudioPickerStep,
} from '@/app/tao-giao-trinh/lib/studio-context-helpers'
import type {
  StudioClassOption,
  StudioCurriculumOption,
} from '@/lib/db/teaching-studio-pg'

export {
  groupStudioClasses,
  resolveStepAfterPickingClass,
  resolveStepAfterPickingCurriculum,
  studioCurriculumMatchesClass,
  type GroupedStudioClass,
  type StudioHubAction,
  type StudioPickerStep,
}

function subjectLabelForId(subjectId: string, locale: string): string {
  const found = SUBJECTS.find((s) => s.id === subjectId)
  if (!found) return subjectId || ''
  return locale === 'vi' ? found.labelVi : found.labelEn
}

export type StudioContextPickerSelection = {
  classOption: StudioClassOption | null
  curriculum: StudioCurriculumOption
  lessonNo: number
}

export type StudioContextPickerProps = {
  classes: StudioClassOption[]
  curricula: StudioCurriculumOption[]
  selectedClass: StudioClassOption | null
  activeCurriculum: StudioCurriculumOption | null
  activeLessonNo: number
  isSampleMode: boolean
  locale: string
  onApplySelection: (selection: StudioContextPickerSelection) => void
  onSelectClassOnly: (classOption: StudioClassOption | null) => void
  onTriggerAction: (action: StudioHubAction) => void
  onOpenChange?: (open: boolean) => void
}

export function StudioContextPicker({
  classes,
  curricula,
  selectedClass,
  activeCurriculum,
  activeLessonNo,
  isSampleMode,
  locale,
  onApplySelection,
  onSelectClassOnly,
  onTriggerAction,
  onOpenChange,
}: StudioContextPickerProps) {
  const [open, setOpenState] = useState(false)
  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next)
      onOpenChange?.(next)
    },
    [onOpenChange]
  )
  const [step, setStep] = useState<StudioPickerStep>('class')
  const [draftClassId, setDraftClassId] = useState<string | null>(null)
  const [draftSubjectKey, setDraftSubjectKey] = useState<string | null>(null)
  const [draftCurriculumId, setDraftCurriculumId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showOtherCurricula, setShowOtherCurricula] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const groupedClasses = useMemo(() => groupStudioClasses(classes), [classes])

  const draftClassGroup = useMemo(
    () => (draftClassId ? groupedClasses.find((g) => g.classId === draftClassId) ?? null : null),
    [groupedClasses, draftClassId]
  )

  const draftSubjectOption = useMemo(
    () => (draftSubjectKey ? classes.find((c) => c.key === draftSubjectKey) ?? null : null),
    [classes, draftSubjectKey]
  )

  const draftCurriculum = useMemo(
    () => (draftCurriculumId ? curricula.find((c) => c.id === draftCurriculumId) ?? null : null),
    [curricula, draftCurriculumId]
  )

  const openPicker = () => {
    setSearch('')
    setShowOtherCurricula(false)
    setDraftClassId(selectedClass?.classId ?? null)
    setDraftSubjectKey(selectedClass?.key ?? null)
    setDraftCurriculumId(activeCurriculum?.id ?? null)
    setStep(
      selectedClass
        ? 'class'
        : resolveInitialStudioPickerStep({
            classCount: groupedClasses.length,
            curriculumCount: curricula.length,
          })
    )
    setOpen(true)
  }

  const ownRecentCurricula = useMemo(
    () => curricula.filter((c) => c.isOwn !== false).slice(0, 3),
    [curricula]
  )

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  const triggerAndClose = (action: StudioHubAction) => {
    setOpen(false)
    onTriggerAction(action)
  }

  const normalizedQuery = search.trim().toLowerCase()

  const globalSearchMatches = useMemo(() => {
    if (!normalizedQuery) return [] as StudioCurriculumOption[]
    return curricula.filter((c) => {
      const hay = `${c.topic} ${subjectLabelForId(c.subjectId, locale)} ${gradeLevelLabel(c.gradeLevelId, locale)}`.toLowerCase()
      return hay.includes(normalizedQuery)
    })
  }, [curricula, normalizedQuery, locale])

  const { matchingCurricula, otherCurricula } = useMemo(() => {
    const base = normalizedQuery ? globalSearchMatches : curricula
    if (!draftSubjectOption) {
      return { matchingCurricula: base, otherCurricula: [] as StudioCurriculumOption[] }
    }
    const matching: StudioCurriculumOption[] = []
    const other: StudioCurriculumOption[] = []
    for (const c of base) {
      if (studioCurriculumMatchesClass(c, draftSubjectOption)) matching.push(c)
      else other.push(c)
    }
    return { matchingCurricula: matching, otherCurricula: other }
  }, [curricula, globalSearchMatches, normalizedQuery, draftSubjectOption])

  const handlePickClassGroup = (group: GroupedStudioClass) => {
    setDraftClassId(group.classId)
    setDraftCurriculumId(null)
    setSearch('')
    const { nextStep, autoSelectedSubject } = resolveStepAfterPickingClass(group)
    if (autoSelectedSubject) {
      setDraftSubjectKey(autoSelectedSubject.key)
      setStep('curriculum')
    } else {
      setDraftSubjectKey(null)
      setStep(nextStep)
    }
  }

  const handlePickAllClasses = () => {
    setDraftClassId(null)
    setDraftSubjectKey(null)
    setDraftCurriculumId(null)
    setSearch('')
    setStep('curriculum')
  }

  const handlePickSubject = (clsOption: StudioClassOption) => {
    setDraftSubjectKey(clsOption.key)
    setDraftCurriculumId(null)
    setSearch('')
    setStep('curriculum')
  }

  const handlePickCurriculum = (curr: StudioCurriculumOption) => {
    const { shouldOpenLessonStep, defaultLessonNo } = resolveStepAfterPickingCurriculum(curr)
    if (!shouldOpenLessonStep) {
      setOpen(false)
      onApplySelection({
        classOption: draftSubjectOption,
        curriculum: curr,
        lessonNo: defaultLessonNo,
      })
      return
    }
    setDraftCurriculumId(curr.id)
    setStep('lesson')
  }

  const handlePickLesson = (lessonNo: number) => {
    if (!draftCurriculum) return
    setOpen(false)
    onApplySelection({
      classOption: draftSubjectOption,
      curriculum: draftCurriculum,
      lessonNo,
    })
  }

  const handleBack = () => {
    if (step === 'lesson') {
      setStep('curriculum')
      return
    }
    if (step === 'curriculum') {
      if (draftClassGroup && draftClassGroup.subjects.length > 1) {
        setStep('subject')
        return
      }
      setStep('class')
      return
    }
    if (step === 'subject') {
      setStep('class')
    }
  }

  const canGoBack = step === 'lesson' || step === 'subject' || step === 'curriculum'

  const stepTabs: Array<{ id: StudioPickerStep; num: number; label: string; enabled: boolean }> = [
    { id: 'class', num: 1, label: 'Lớp', enabled: true },
    {
      id: 'subject',
      num: 2,
      label: 'Môn',
      enabled: Boolean(draftClassGroup && draftClassGroup.subjects.length > 1),
    },
    { id: 'curriculum', num: 3, label: 'Giáo trình', enabled: true },
    {
      id: 'lesson',
      num: 4,
      label: 'Tiết',
      enabled: Boolean(draftCurriculum && draftCurriculum.numLessons > 1),
    },
  ]

  const currentContextClass = draftSubjectOption ?? selectedClass

  const [copiedJoinCode, setCopiedJoinCode] = useState(false)
  const copyJoinCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedJoinCode(true)
      window.setTimeout(() => setCopiedJoinCode(false), 1500)
    } catch {
      /* trình duyệt chặn clipboard: giữ nguyên */
    }
  }

  /** Thanh thông tin lớp đã chọn (thay cho trang Tổng quan lớp): khối, trường, sĩ số, mã tham gia, Thêm HS. */
  const renderClassInfoStrip = (subjectOption: StudioClassOption | null) => {
    if (!draftClassGroup) return null
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 dark:border-emerald-900/70 dark:bg-emerald-950/30">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-bold text-foreground">Lớp {draftClassGroup.className}</span>
            {draftClassGroup.gradeLevelId ? (
              <span className="rounded bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {gradeLevelLabel(draftClassGroup.gradeLevelId, locale)}
              </span>
            ) : null}
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              {draftClassGroup.studentCount} HS
            </span>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
            {draftClassGroup.schoolName ? <span className="truncate">{draftClassGroup.schoolName}</span> : null}
            {draftClassGroup.joinCode ? (
              <button
                type="button"
                onClick={() => void copyJoinCode(draftClassGroup.joinCode)}
                className="inline-flex items-center gap-1 rounded px-1 font-semibold text-foreground/85 hover:bg-background"
                title="Chép mã tham gia lớp"
              >
                <span>Mã lớp:</span>
                <span className="font-mono tracking-wide">{draftClassGroup.joinCode}</span>
                {copiedJoinCode ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3 text-muted-foreground" />
                )}
              </button>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            triggerAndClose({
              kind: 'class-students',
              classId: draftClassGroup.classId,
              className: draftClassGroup.className,
              subjectId: subjectOption?.subjectId,
              subjectLabel: subjectOption?.subjectLabel,
            })
          }
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Học sinh / Thêm HS</span>
        </button>
      </div>
    )
  }

  return (
    <>
      {/* Nút mở trung tâm Lớp › Môn › Giáo trình › Tiết */}
      <button
        type="button"
        onClick={openPicker}
        className={cn(
          'group flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition sm:px-2.5',
          isSampleMode
            ? 'border-amber-400/60 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
            : selectedClass
              ? 'border-violet-400/50 bg-slate-900 text-white hover:border-violet-400 hover:bg-slate-800'
              : 'border-violet-400/50 bg-violet-500/20 text-violet-100 hover:bg-violet-500/30'
        )}
        title={
          selectedClass
            ? `${selectedClass.className} › ${selectedClass.subjectLabel}${activeCurriculum ? ` › ${activeCurriculum.topic}` : ''} — Bấm để chọn Lớp / Môn / Giáo trình / Tiết & quản lý lớp`
            : `${activeCurriculum?.topic || 'Chọn lớp & giáo trình'} — Bấm để chọn Lớp / Môn / Giáo trình / Tiết & quản lý lớp`
        }
      >
        {selectedClass ? (
          <>
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-500/25 px-1.5 py-0.5 text-[11px] font-bold text-emerald-200">
              <Users className="h-3 w-3 shrink-0 text-emerald-300" />
              <span className="max-w-[72px] truncate sm:max-w-[110px]">{selectedClass.className}</span>
            </span>
            <ChevronRight className="hidden h-3 w-3 shrink-0 text-slate-500 sm:inline" />
            <span className="hidden max-w-[96px] shrink-0 truncate text-[11px] font-medium text-sky-200 md:inline">
              {selectedClass.subjectLabel}
            </span>
            <ChevronRight className="h-3 w-3 shrink-0 text-slate-500" />
          </>
        ) : (
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-violet-300" />
        )}
        <span className="min-w-0 truncate max-w-[120px] sm:max-w-[200px] lg:max-w-[260px]">
          {isSampleMode
            ? `Mẫu: ${activeCurriculum?.topic ?? 'Giáo trình mẫu'}`
            : activeCurriculum?.topic ?? 'Chọn lớp & giáo trình'}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75 transition group-hover:translate-y-0.5" />
      </button>

      {/* Trung tâm điều hướng Lớp › Môn › Giáo trình › Tiết + Đầy đủ mục quản lý lớp & tạo mới */}
      {open ? (
        <div
          className="fixed inset-0 z-[125] flex items-end justify-center bg-slate-950/70 backdrop-blur-[2px] sm:items-start sm:justify-start sm:p-3 sm:pt-14"
          role="dialog"
          aria-modal="true"
          aria-label="Chọn lớp, môn, giáo trình, tiết học và quản lý lớp"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false)
          }}
        >
          <div className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-700/80 bg-background text-foreground shadow-2xl sm:max-h-[min(700px,calc(100dvh-4.5rem))] sm:w-[640px] sm:rounded-2xl">
            {/* Thanh nắm kéo trên Mobile */}
            <div className="flex justify-center pt-2 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-muted-foreground/30" />
            </div>

            {/* Header + Đường dẫn 4 bước Lớp › Môn › Giáo trình › Tiết */}
            <div className="border-b px-3.5 pb-2.5 pt-2.5 sm:px-4 sm:pt-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {canGoBack ? (
                    <button
                      type="button"
                      onClick={handleBack}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border bg-muted/60 text-foreground transition hover:bg-accent"
                      title="Quay lại bước trước"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">
                      {step === 'class'
                        ? '1. Chọn lớp giảng dạy & quản lý lớp'
                        : step === 'subject'
                          ? `2. Chọn môn · Lớp ${draftClassGroup?.className ?? ''}`
                          : step === 'curriculum'
                            ? draftSubjectOption
                              ? `3. Lớp ${draftSubjectOption.className} · ${draftSubjectOption.subjectLabel}`
                              : '3. Tất cả giáo trình của tôi'
                            : `4. Chọn tiết · ${draftCurriculum?.topic ?? ''}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Thanh bước bấm nhảy trực tiếp */}
              <div className="mt-2 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {stepTabs.map((tab, idx) => {
                  const isActive = tab.id === step
                  const isDone =
                    (tab.id === 'class' && step !== 'class') ||
                    (tab.id === 'subject' && (step === 'curriculum' || step === 'lesson')) ||
                    (tab.id === 'curriculum' && step === 'lesson')
                  const badgeText =
                    tab.id === 'class' && draftClassGroup
                      ? draftClassGroup.className
                      : tab.id === 'subject' && draftSubjectOption
                        ? draftSubjectOption.subjectLabel
                        : tab.label
                  return (
                    <React.Fragment key={tab.id}>
                      {idx > 0 ? <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/60" /> : null}
                      <button
                        type="button"
                        disabled={!tab.enabled}
                        onClick={() => {
                          if (!tab.enabled) return
                          setStep(tab.id)
                        }}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition',
                          isActive
                            ? 'bg-violet-600 text-white shadow-sm'
                            : isDone && tab.enabled
                              ? 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
                              : tab.enabled
                                ? 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                                : 'cursor-not-allowed bg-muted/40 text-muted-foreground/50'
                        )}
                      >
                        <span className="opacity-80">{tab.num}.</span>
                        <span className="max-w-[95px] truncate">{badgeText}</span>
                      </button>
                    </React.Fragment>
                  )
                })}
              </div>

              {/* Ô tìm nhanh giáo trình */}
              {curricula.length > 0 && (step === 'class' || step === 'curriculum') ? (
                <div className="relative mt-2.5">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm nhanh tên giáo trình, môn hoặc khối…"
                    className="h-8 w-full rounded-lg border bg-muted/40 pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:bg-background focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                  {search ? (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                      aria-label="Xóa tìm kiếm"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Thân danh sách cuộn dọc */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-3.5">
              {/* Tìm nhanh trực tiếp từ bước 1 */}
              {normalizedQuery && step === 'class' ? (
                <div className="space-y-1">
                  <p className="px-1.5 pb-1 text-[11px] font-semibold text-muted-foreground">
                    Kết quả giáo trình ({globalSearchMatches.length})
                  </p>
                  {globalSearchMatches.length === 0 ? (
                    <p className="rounded-xl border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
                      Không tìm thấy giáo trình phù hợp từ khóa &ldquo;{search}&rdquo;.
                    </p>
                  ) : (
                    globalSearchMatches.map((curr) => (
                      <button
                        key={curr.id}
                        type="button"
                        onClick={() => handlePickCurriculum(curr)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2.5 text-left transition hover:border-violet-200 hover:bg-violet-50/70 dark:hover:border-violet-800 dark:hover:bg-violet-950/30"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-foreground">{curr.topic}</p>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {subjectLabelForId(curr.subjectId, locale)} · {gradeLevelLabel(curr.gradeLevelId, locale)} · {curr.numLessons} tiết
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))
                  )}
                </div>
              ) : step === 'class' ? (
                <div className="space-y-3">
                  {/* Khối Tạo nhanh ngay ở Bước 1: Tạo lớp · Tạo giáo trình · Tạo bài thi · Tạo bài tập */}
                  <div>
                    <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      Tạo mới nhanh
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      <button
                        type="button"
                        onClick={() => triggerAndClose({ kind: 'create-class' })}
                        className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-2.5 py-2 text-left text-xs font-bold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span className="truncate">Tạo lớp học</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAndClose({ kind: 'create-curriculum', classOption: selectedClass })}
                        className="flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/80 px-2.5 py-2 text-left text-xs font-bold text-violet-900 transition hover:bg-violet-100 dark:border-violet-800/70 dark:bg-violet-950/40 dark:text-violet-200"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0 text-violet-600" />
                        <span className="truncate">Tạo giáo trình</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAndClose({ kind: 'create-exam', classOption: selectedClass })}
                        className="flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/80 px-2.5 py-2 text-left text-xs font-bold text-sky-900 transition hover:bg-sky-100 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-200"
                      >
                        <ClipboardList className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                        <span className="truncate">Tạo bài thi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAndClose({ kind: 'create-homework', classOption: selectedClass })}
                        className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-2 text-left text-xs font-bold text-amber-900 transition hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        <NotebookPen className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span className="truncate">Tạo bài tập</span>
                      </button>
                    </div>
                  </div>

                  {/* Mở lại nhanh bài giảng gần đây (1 chạm không cần chọn Lớp -> Môn -> Giáo trình) */}
                  {ownRecentCurricula.length > 0 ? (
                    <div>
                      <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                        Mở lại bài giảng gần đây
                      </p>
                      <div className="space-y-1">
                        {ownRecentCurricula.map((item) => {
                          const isCurrent = item.id === activeCurriculum?.id && !isSampleMode
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handlePickCurriculum(item)}
                              className={cn(
                                'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition hover:border-violet-300 hover:bg-violet-50/70 dark:hover:border-violet-700 dark:hover:bg-violet-950/30',
                                isCurrent
                                  ? 'border-violet-400 bg-violet-50/90 dark:border-violet-700 dark:bg-violet-950/40'
                                  : 'border-border/70 bg-card'
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-bold text-foreground">
                                    {item.topic}
                                  </span>
                                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                                    Của tôi
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                  {subjectLabelForId(item.subjectId, locale)} · {gradeLevelLabel(item.gradeLevelId, locale)} · {item.numLessons} tiết
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Danh sách Lớp đang dạy: bấm thẻ là vào lớp, kèm nút Thêm HS */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between px-1">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        Lớp học của tôi ({groupedClasses.length})
                      </p>
                      <button
                        type="button"
                        onClick={() => triggerAndClose({ kind: 'classes-list' })}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 hover:underline dark:text-violet-300"
                      >
                        <span>Xem tất cả lớp</span>
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>

                    {groupedClasses.length === 0 ? (
                      <div className="rounded-xl border border-dashed bg-muted/20 p-5 text-center">
                        <p className="text-xs font-semibold text-foreground">Bạn chưa có lớp học nào</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Tạo lớp để thêm học sinh, giao bài ôn tập, tạo bài thi và theo dõi học lực từng em.
                        </p>
                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'create-class' })}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tạo lớp học đầu tiên</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {groupedClasses.map((group) => {
                          const isCurrentClass = selectedClass?.classId === group.classId
                          const uniqueCurrIds = new Set<string>()
                          for (const s of group.subjects) {
                            for (const c of curricula) {
                              if (studioCurriculumMatchesClass(c, s)) uniqueCurrIds.add(c.id)
                            }
                          }
                          const subjectSummary =
                            group.subjects.length === 1
                              ? group.subjects[0].subjectLabel
                              : `${group.subjects.length} môn (${group.subjects.map((s) => s.subjectLabel).slice(0, 2).join(', ')}${group.subjects.length > 2 ? '…' : ''})`
                          return (
                            <div
                              key={group.classId}
                              className={cn(
                                'flex flex-col overflow-hidden rounded-xl border transition',
                                isCurrentClass
                                  ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/35'
                                  : 'border-border/80 bg-card hover:border-emerald-400/70'
                              )}
                            >
                              {/* Phần trên bấm để đi vào chọn Môn / Giáo trình / Mục của lớp */}
                              <button
                                type="button"
                                onClick={() => handlePickClassGroup(group)}
                                className="flex w-full items-center justify-between gap-2 px-3 pb-2 pt-2.5 text-left transition hover:bg-emerald-500/5"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate text-sm font-bold text-foreground">
                                      {group.className}
                                    </span>
                                    {group.gradeLevelId ? (
                                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                        {gradeLevelLabel(group.gradeLevelId, locale)}
                                      </span>
                                    ) : null}
                                    <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                                      {group.studentCount} HS
                                    </span>
                                  </div>
                                  <p className="mt-0.5 truncate text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                    {subjectSummary}
                                  </p>
                                  <p className="truncate text-[10px] text-muted-foreground">
                                    {[
                                      `${uniqueCurrIds.size} giáo trình`,
                                      group.schoolName,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                </div>
                                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                              </button>
                              {/* Lối tắt thêm học sinh (bấm phần trên thẻ là vào lớp) */}
                              <div className="flex items-center divide-x border-t border-border/60 bg-muted/25 text-[11px] font-semibold">
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerAndClose({
                                      kind: 'class-students',
                                      classId: group.classId,
                                      className: group.className,
                                      subjectId: group.subjects.length === 1 ? group.subjects[0].subjectId : undefined,
                                      subjectLabel: group.subjects.length === 1 ? group.subjects[0].subjectLabel : undefined,
                                    })
                                  }
                                  className="flex flex-1 items-center justify-center gap-1 py-1.5 text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                                >
                                  <UserPlus className="h-3.5 w-3.5" />
                                  <span>Thêm HS</span>
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Nút xem tất cả giáo trình không lọc lớp */}
                  <button
                    type="button"
                    onClick={handlePickAllClasses}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition hover:bg-accent',
                      !selectedClass
                        ? 'border-violet-300 bg-violet-50/70 dark:border-violet-800 dark:bg-violet-950/30'
                        : 'border-border/70 bg-card'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                        <Layers className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground">Tất cả giáo trình của tôi</p>
                        <p className="text-[11px] text-muted-foreground">
                          Xem toàn bộ {curricula.length} giáo trình không lọc theo lớp
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </div>
              ) : step === 'subject' && draftClassGroup ? (
                <div className="space-y-3">
                  {renderClassInfoStrip(null)}
                  <p className="px-1 text-[11px] text-muted-foreground">
                    Chọn môn để mở Việc cần làm, Ôn bài, Đề thi, BTVN, Sổ điểm & giáo trình của môn
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {draftClassGroup.subjects.map((subj) => {
                      const count = curricula.filter((c) => studioCurriculumMatchesClass(c, subj)).length
                      const isCurrent = selectedClass?.key === subj.key
                      return (
                        <button
                          key={subj.key}
                          type="button"
                          onClick={() => handlePickSubject(subj)}
                          className={cn(
                            'flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition hover:border-sky-400 hover:bg-sky-50/60 dark:hover:bg-sky-950/30',
                            isCurrent
                              ? 'border-sky-400 bg-sky-50/80 dark:border-sky-700 dark:bg-sky-950/40'
                              : 'border-border/70 bg-card'
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-foreground">{subj.subjectLabel}</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {count} giáo trình · Việc cần làm · Đề thi · Ôn bài · BTVN
                            </p>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : step === 'curriculum' ? (
                <div className="space-y-3">
                  {/* BẢNG QUẢN LÝ ĐẦY ĐỦ CỦA LỚP + MÔN ĐANG CHỌN (mở dạng lớp phủ trên nền Slide) */}
                  {draftSubjectOption ? renderClassInfoStrip(draftSubjectOption) : null}
                  {draftSubjectOption ? (
                    <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-muted/25 p-2.5 dark:border-slate-800">
                      <p className="px-1 text-[11px] font-bold text-foreground">
                        Các mục của lớp {draftSubjectOption.className} · Môn {draftSubjectOption.subjectLabel}
                      </p>

                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'class-subject-hub', classOption: draftSubjectOption })}
                          className="flex flex-col gap-0.5 rounded-xl border border-orange-200 bg-orange-50/90 p-2 text-left transition hover:bg-orange-100 dark:border-orange-900/70 dark:bg-orange-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-orange-900 dark:text-orange-200">
                            <BellRing className="h-3.5 w-3.5 shrink-0 text-orange-600" />
                            <span className="truncate">Việc cần làm</span>
                          </span>
                          <span className="truncate text-[10px] text-orange-800/80 dark:text-orange-300/80">
                            Tổng quan môn & học lực
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            triggerAndClose({
                              kind: 'class-students',
                              classId: draftSubjectOption.classId,
                              className: draftSubjectOption.className,
                              subjectId: draftSubjectOption.subjectId,
                              subjectLabel: draftSubjectOption.subjectLabel,
                            })
                          }
                          className="flex flex-col gap-0.5 rounded-xl border border-emerald-200 bg-emerald-50/90 p-2 text-left transition hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                            <UserPlus className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span className="truncate">Học sinh</span>
                          </span>
                          <span className="truncate text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
                            Sĩ số & thêm học sinh
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'class-review', classOption: draftSubjectOption })}
                          className="flex flex-col gap-0.5 rounded-xl border border-sky-200 bg-sky-50/90 p-2 text-left transition hover:bg-sky-100 dark:border-sky-900/70 dark:bg-sky-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-sky-900 dark:text-sky-200">
                            <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                            <span className="truncate">Ôn bài</span>
                          </span>
                          <span className="truncate text-[10px] text-sky-800/80 dark:text-sky-300/80">
                            Duyệt bài & báo cáo
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'class-games', classOption: draftSubjectOption })}
                          className="flex flex-col gap-0.5 rounded-xl border border-rose-200 bg-rose-50/90 p-2 text-left transition hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-rose-900 dark:text-rose-200">
                            <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                            <span className="truncate">Trò chơi</span>
                          </span>
                          <span className="truncate text-[10px] text-rose-800/80 dark:text-rose-300/80">
                            Chơi trực tiếp trên lớp
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'class-exams', classOption: draftSubjectOption })}
                          className="flex flex-col gap-0.5 rounded-xl border border-indigo-200 bg-indigo-50/90 p-2 text-left transition hover:bg-indigo-100 dark:border-indigo-900/70 dark:bg-indigo-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                            <ClipboardList className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                            <span className="truncate">Đề thi lớp</span>
                          </span>
                          <span className="truncate text-[10px] text-indigo-800/80 dark:text-indigo-300/80">
                            QR, chấm tự luận AI
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'class-homework', classOption: draftSubjectOption })}
                          className="flex flex-col gap-0.5 rounded-xl border border-amber-200 bg-amber-50/90 p-2 text-left transition hover:bg-amber-100 dark:border-amber-900/70 dark:bg-amber-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                            <NotebookPen className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span className="truncate">Bài tập VN</span>
                          </span>
                          <span className="truncate text-[10px] text-amber-800/80 dark:text-amber-300/80">
                            Phiếu đã giao cho lớp
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'class-grades', classOption: draftSubjectOption })}
                          className="flex flex-col gap-0.5 rounded-xl border border-teal-200 bg-teal-50/90 p-2 text-left transition hover:bg-teal-100 dark:border-teal-900/70 dark:bg-teal-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-teal-900 dark:text-teal-200">
                            <Table2 className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                            <span className="truncate">Sổ điểm</span>
                          </span>
                          <span className="truncate text-[10px] text-teal-800/80 dark:text-teal-300/80">
                            Tổng hợp & xuất Excel
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'create-exam', classOption: draftSubjectOption })}
                          className="flex flex-col gap-0.5 rounded-xl border border-violet-200 bg-violet-50/90 p-2 text-left transition hover:bg-violet-100 dark:border-violet-900/70 dark:bg-violet-950/40"
                        >
                          <span className="flex items-center gap-1 text-[11px] font-bold text-violet-900 dark:text-violet-200">
                            <Plus className="h-3.5 w-3.5 shrink-0 text-violet-600" />
                            <span className="truncate">Tạo đề thi</span>
                          </span>
                          <span className="truncate text-[10px] text-violet-800/80 dark:text-violet-300/80">
                            Gắn sẵn lớp {draftSubjectOption.className}
                          </span>
                        </button>
                      </div>

                      {/* Thanh tạo nhanh cho lớp đang chọn */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectClassOnly(draftSubjectOption)
                            triggerAndClose({ kind: 'create-curriculum', classOption: draftSubjectOption })
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Tạo giáo trình</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerAndClose({ kind: 'create-homework', classOption: draftSubjectOption })}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Tạo bài tập về nhà</span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* Danh sách Giáo trình để mở Slide giảng bài */}
                  {curricula.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-amber-400/60 bg-amber-50/50 p-5 text-center dark:bg-amber-950/20">
                      <Sparkles className="mx-auto mb-2 h-6 w-6 text-amber-500" />
                      <p className="text-xs font-bold text-foreground">Bạn chưa có giáo trình riêng</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Hiện đang mở giáo trình mẫu. Hãy tạo giáo trình đầu tiên để lưu vào kho và gắn lớp dạy!
                      </p>
                    </div>
                  ) : matchingCurricula.length === 0 && draftSubjectOption ? (
                    <div className="rounded-xl border border-dashed p-4 text-center">
                      <p className="text-xs font-semibold text-foreground">
                        Chưa có giáo trình {draftSubjectOption.subjectLabel} ({gradeLevelLabel(draftSubjectOption.gradeLevelId, locale)}) cho lớp {draftSubjectOption.className}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectClassOnly(draftSubjectOption)
                            triggerAndClose({ kind: 'create-curriculum', classOption: draftSubjectOption })
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tạo giáo trình cho lớp {draftSubjectOption.className}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="px-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                        {draftSubjectOption
                          ? `Giáo trình đúng môn & khối · ${draftSubjectOption.className} (${matchingCurricula.length})`
                          : `Giáo trình của tôi (${matchingCurricula.length})`}
                      </p>
                      {matchingCurricula.map((item) => {
                        const isActive = item.id === activeCurriculum?.id && !isSampleMode
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handlePickCurriculum(item)}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition hover:border-violet-300 hover:bg-violet-50/60 dark:hover:border-violet-700 dark:hover:bg-violet-950/30',
                              isActive
                                ? 'border-violet-400 bg-violet-50/90 dark:border-violet-700 dark:bg-violet-950/40'
                                : 'border-transparent bg-card/60'
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-xs font-semibold text-foreground">{item.topic}</p>
                                {item.isOwn === true ? (
                                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                                    Của tôi
                                  </span>
                                ) : item.isOwn === false ? (
                                  <span className="shrink-0 rounded-full bg-slate-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 dark:text-slate-300">
                                    Kho gợi ý
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {subjectLabelForId(item.subjectId, locale)} · {gradeLevelLabel(item.gradeLevelId, locale)} · {item.numLessons} tiết
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {isActive ? (
                                <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                  Đang mở
                                </span>
                              ) : null}
                              <span className="text-[11px] font-medium text-muted-foreground">
                                {item.numLessons > 1 ? `${item.numLessons} tiết` : 'Mở ngay'}
                              </span>
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {draftSubjectOption && otherCurricula.length > 0 ? (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setShowOtherCurricula((v) => !v)}
                        className="flex w-full items-center justify-between rounded-lg bg-muted/60 px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <span>Giáo trình khác của tôi ({otherCurricula.length})</span>
                        <ChevronDown className={cn('h-3.5 w-3.5 transition', showOtherCurricula && 'rotate-180')} />
                      </button>
                      {showOtherCurricula ? (
                        <div className="mt-1 space-y-1">
                          {otherCurricula.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handlePickCurriculum(item)}
                              className="flex w-full items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left transition hover:bg-accent"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-foreground">{item.topic}</p>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {subjectLabelForId(item.subjectId, locale)} · {gradeLevelLabel(item.gradeLevelId, locale)} · {item.numLessons} tiết
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : step === 'lesson' && draftCurriculum ? (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-muted/50 px-3 py-2">
                    <p className="truncate text-xs font-bold text-foreground">{draftCurriculum.topic}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {subjectLabelForId(draftCurriculum.subjectId, locale)} · {gradeLevelLabel(draftCurriculum.gradeLevelId, locale)} · Chọn tiết muốn mở Slide
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Array.from({ length: Math.max(1, draftCurriculum.numLessons) }, (_, idx) => idx + 1).map((n) => {
                      const isCurrentLesson =
                        !isSampleMode &&
                        draftCurriculum.id === activeCurriculum?.id &&
                        n === activeLessonNo
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handlePickLesson(n)}
                          className={cn(
                            'flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs font-bold transition hover:border-sky-400 hover:bg-sky-50/70 dark:hover:bg-sky-950/40',
                            isCurrentLesson
                              ? 'border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100'
                              : 'border-border bg-card text-foreground'
                          )}
                        >
                          <span>Tiết {n}</span>
                          {isCurrentLesson ? <Check className="h-4 w-4 text-sky-600" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Chân bảng hành động nhanh nhất quán */}
            <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-3 py-2.5">
              <button
                type="button"
                onClick={() => triggerAndClose({ kind: 'create-curriculum', classOption: currentContextClass })}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-violet-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tạo giáo trình</span>
              </button>
              <button
                type="button"
                onClick={() => triggerAndClose({ kind: 'create-class' })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-600" />
                <span>Tạo lớp</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerAndClose(
                    curricula.length > 0 && step !== 'class'
                      ? { kind: 'library' }
                      : { kind: 'classes-list' }
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-accent"
              >
                {curricula.length > 0 && step !== 'class' ? (
                  <>
                    <FolderOpen className="h-3.5 w-3.5 text-violet-600" />
                    <span>Kho bài</span>
                  </>
                ) : (
                  <>
                    <GraduationCap className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Tất cả lớp</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
