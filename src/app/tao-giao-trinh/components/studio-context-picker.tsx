'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  GraduationCap,
  Layers,
  Plus,
  Search,
  Sparkles,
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
  resolveStepAfterPickingClass,
  resolveStepAfterPickingCurriculum,
  studioCurriculumMatchesClass,
  type GroupedStudioClass,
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
  onOpenCreate: (overrideClass?: StudioClassOption | null) => void
  onOpenLibrary: () => void
  onOpenClasses: () => void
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
  onOpenCreate,
  onOpenLibrary,
  onOpenClasses,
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
    if (groupedClasses.length === 0) {
      setDraftClassId(null)
      setDraftSubjectKey(null)
      setDraftCurriculumId(activeCurriculum?.id ?? null)
      setStep('curriculum')
    } else {
      setDraftClassId(selectedClass?.classId ?? null)
      setDraftSubjectKey(selectedClass?.key ?? null)
      setDraftCurriculumId(activeCurriculum?.id ?? null)
      setStep('class')
    }
    setOpen(true)
  }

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
      if (groupedClasses.length > 0) {
        setStep('class')
      }
      return
    }
    if (step === 'subject') {
      setStep('class')
    }
  }

  const canGoBack =
    step === 'lesson' ||
    step === 'subject' ||
    (step === 'curriculum' && groupedClasses.length > 0)

  const stepTabs: Array<{ id: StudioPickerStep; num: number; label: string; enabled: boolean }> = [
    { id: 'class', num: 1, label: 'Lớp', enabled: groupedClasses.length > 0 },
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

  return (
    <>
      {/* Nút mở bộ chọn gộp 1 chạm — gọn trên Mobile, dạng breadcrumb rõ nét trên Desktop */}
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
            ? `${selectedClass.className} › ${selectedClass.subjectLabel}${activeCurriculum ? ` › ${activeCurriculum.topic}` : ''} — Bấm để đổi Lớp / Môn / Giáo trình / Tiết`
            : `${activeCurriculum?.topic || 'Chọn lớp & giáo trình'} — Bấm để chọn Lớp / Môn / Giáo trình / Tiết`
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
        <span className="min-w-0 truncate max-w-[130px] sm:max-w-[210px] lg:max-w-[290px]">
          {isSampleMode
            ? `Mẫu: ${activeCurriculum?.topic ?? 'Giáo trình mẫu'}`
            : activeCurriculum?.topic ?? 'Chọn lớp & giáo trình'}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75 transition group-hover:translate-y-0.5" />
      </button>

      {/* Bảng chọn cuốn chiếu 4 bước: Desktop = Modal gọn phía trên trái/giữa, Mobile = Bottom Sheet vừa tầm ngón cái */}
      {open ? (
        <div
          className="fixed inset-0 z-[125] flex items-end justify-center bg-slate-950/70 backdrop-blur-[2px] sm:items-start sm:justify-start sm:p-3 sm:pt-14"
          role="dialog"
          aria-modal="true"
          aria-label="Chọn lớp, môn, giáo trình và tiết học"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false)
          }}
        >
          <div className="flex max-h-[84dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-700/80 bg-background text-foreground shadow-2xl sm:max-h-[min(640px,calc(100dvh-5rem))] sm:w-[520px] sm:rounded-2xl">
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
                        ? '1. Chọn lớp giảng dạy'
                        : step === 'subject'
                          ? `2. Chọn môn · Lớp ${draftClassGroup?.className ?? ''}`
                          : step === 'curriculum'
                            ? draftSubjectOption
                              ? `3. Giáo trình · ${draftSubjectOption.className} (${draftSubjectOption.subjectLabel})`
                              : '3. Chọn giáo trình giảng dạy'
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
                        <span className="max-w-[90px] truncate">{badgeText}</span>
                      </button>
                    </React.Fragment>
                  )
                })}
              </div>

              {/* Ô tìm nhanh giáo trình — luôn sẵn sàng ở bước Lớp & Giáo trình */}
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
            <div className="flex-1 overflow-y-auto p-2.5 sm:p-3">
              {/* Nếu giáo viên đang gõ từ khóa tìm nhanh ngay từ bước Lớp -> hiện luôn kết quả giáo trình */}
              {normalizedQuery && step === 'class' ? (
                <div className="space-y-1">
                  <p className="px-2 pb-1 text-[11px] font-semibold text-muted-foreground">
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
                <div className="space-y-1.5">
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

                  {groupedClasses.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-5 text-center">
                      <p className="text-xs font-medium text-muted-foreground">
                        Bạn chưa tạo lớp học nào.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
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
                          <button
                            key={group.classId}
                            type="button"
                            onClick={() => handlePickClassGroup(group)}
                            className={cn(
                              'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition hover:border-emerald-400/70 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30',
                              isCurrentClass
                                ? 'border-emerald-400 bg-emerald-50/80 dark:border-emerald-700 dark:bg-emerald-950/40'
                                : 'border-border/70 bg-card'
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-bold text-foreground">
                                  {group.className}
                                </span>
                                {group.gradeLevelId ? (
                                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                    {gradeLevelLabel(group.gradeLevelId, locale)}
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                {subjectSummary}
                              </p>
                              <p className="truncate text-[10px] text-muted-foreground">
                                {[`${uniqueCurrIds.size} giáo trình`, group.schoolName].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              ) : step === 'subject' && draftClassGroup ? (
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
                            {count} giáo trình đúng khối
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    )
                  })}
                </div>
              ) : step === 'curriculum' ? (
                <div className="space-y-2">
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
                            setOpen(false)
                            onSelectClassOnly(draftSubjectOption)
                            onOpenCreate(draftSubjectOption)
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
                      {draftSubjectOption ? (
                        <p className="px-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          Đúng môn & khối · {draftSubjectOption.className} ({matchingCurricula.length})
                        </p>
                      ) : null}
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
                              <p className="truncate text-xs font-semibold text-foreground">{item.topic}</p>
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

            {/* Chân bảng hành động nhanh */}
            <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-3 py-2.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenCreate(draftSubjectOption ?? selectedClass)
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-violet-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tạo giáo trình mới</span>
              </button>
              {step === 'class' ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenClasses()
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-accent"
                >
                  <GraduationCap className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Quản lý lớp</span>
                </button>
              ) : curricula.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenLibrary()
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-accent"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-violet-600" />
                  <span>Kho giáo trình</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
