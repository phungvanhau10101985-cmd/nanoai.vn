'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  BookOpen,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  FolderOpen,
  GraduationCap,
  Home,
  LayoutGrid,
  Loader2,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SUBJECTS,
  equivalentGradeLevelIds,
  gradeLevelLabel,
} from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { equivalentSubjectIds } from '@/lib/lop/class-subject'
import { attachLessonToClass } from '@/app/lop/class-lesson-actions'
import type {
  StudioBootstrapPayload,
  StudioClassOption,
  StudioCurriculumOption,
} from '@/lib/db/teaching-studio-pg'
import { refreshTeacherStudioBootstrapAction } from '../studio-actions'
import {
  TeachingStudioOverlay,
  type StudioOverlaySelectCurriculumPayload,
} from './teaching-studio-overlay'
import type { TeacherSlideStudioProps } from '../giao-vien/giao-vien-curriculum-page'

const GiaoVienCurriculumPage = dynamic(
  () => import('../giao-vien/giao-vien-curriculum-page'),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-slate-950 text-white">
        <Loader2 className="h-9 w-9 animate-spin text-violet-400" />
        <p className="text-sm font-medium text-slate-300">Đang mở phòng trình chiếu giáo trình…</p>
      </div>
    ),
  }
)

const LAST_OPENED_CURRICULUM_KEY = 'tao-giao-trinh-last-curriculum-id'
const STUDIO_LAST_CLASS_KEY = 'nanoai-studio-selected-class-key:v1'

type OverlayState = {
  kind: 'create' | 'library' | 'worksheet' | 'game' | 'review' | 'classes' | 'exam' | 'homework'
  title: string
  subtitle?: string
  url: string
}

export type TeachingStudioInitialQuery = {
  openCurriculum?: string
  lesson?: number
  classId?: string
  subject?: string
  grade?: string
  tab?: string
}

function subjectLabelForId(subjectId: string, locale: string): string {
  const found = SUBJECTS.find((s) => s.id === subjectId)
  if (!found) return subjectId || ''
  return locale === 'vi' ? found.labelVi : found.labelEn
}

function curriculumMatchesClass(curr: StudioCurriculumOption, cls: StudioClassOption): boolean {
  const subjIds = equivalentSubjectIds(cls.subjectId)
  const gradeIds = equivalentGradeLevelIds(cls.gradeLevelId)
  const subjMatch = subjIds.length > 0 && subjIds.includes(curr.subjectId)
  const gradeMatch = gradeIds.length > 0 && gradeIds.includes(curr.gradeLevelId)
  return subjMatch && gradeMatch
}

function buildOverlayUrl(path: string, params: Record<string, string | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v && v.trim()) q.set(k, v.trim())
  }
  q.set('embed', '1')
  return `${path}?${q.toString()}`
}

export function TeachingStudioShell({
  initialBootstrap,
  initialQuery,
  locale,
}: {
  initialBootstrap: StudioBootstrapPayload
  initialQuery: TeachingStudioInitialQuery
  locale: string
}) {
  const { toast } = useToast()

  const [classes, setClasses] = useState<StudioClassOption[]>(initialBootstrap.classes)
  const [curricula, setCurricula] = useState<StudioCurriculumOption[]>(initialBootstrap.curricula)
  const [sampleCurriculum] = useState<StudioCurriculumOption | null>(
    initialBootstrap.sampleCurriculum
  )

  const [selectedClassKey, setSelectedClassKey] = useState<string>(() => {
    const qClassId = (initialQuery.classId || '').trim()
    const qSubject = (initialQuery.subject || '').trim()
    if (qClassId) {
      const exact = initialBootstrap.classes.find(
        (c) => c.classId === qClassId && (!qSubject || equivalentSubjectIds(c.subjectId).includes(qSubject))
      )
      if (exact) return exact.key
      const byClass = initialBootstrap.classes.find((c) => c.classId === qClassId)
      if (byClass) return byClass.key
    }
    return ''
  })

  const [activeCurriculumId, setActiveCurriculumId] = useState<string | null>(() => {
    const qCurr = (initialQuery.openCurriculum || '').trim()
    if (qCurr) return qCurr
    if (initialBootstrap.curricula.length > 0) {
      const qClassId = (initialQuery.classId || '').trim()
      const qSubject = (initialQuery.subject || '').trim()
      if (qClassId) {
        const cls = initialBootstrap.classes.find(
          (c) => c.classId === qClassId && (!qSubject || equivalentSubjectIds(c.subjectId).includes(qSubject))
        )
        if (cls) {
          const matched = initialBootstrap.curricula.find((curr) => curriculumMatchesClass(curr, cls))
          if (matched) return matched.id
        }
      }
      return initialBootstrap.curricula[0]?.id ?? null
    }
    return initialBootstrap.sampleCurriculum?.id ?? null
  })

  const [activeLessonNo, setActiveLessonNo] = useState<number>(() => {
    const n = Number(initialQuery.lesson ?? 1)
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1
  })

  const [activeMetaOverride, setActiveMetaOverride] = useState<{
    curriculumId: string
    numLessons: number
    topic: string
    subjectId: string
    gradeLevelId: string
  } | null>(null)

  const [classPopoverOpen, setClassPopoverOpen] = useState(false)
  const [curriculumPopoverOpen, setCurriculumPopoverOpen] = useState(false)
  const [curriculumSearch, setCurriculumSearch] = useState('')
  const [attachingClass, setAttachingClass] = useState(false)
  const [attachedKeys, setAttachedKeys] = useState<Record<string, boolean>>({})

  const [overlay, setOverlay] = useState<OverlayState | null>(() => {
    const tab = (initialQuery.tab || '').trim()
    if (tab === 'library') {
      return {
        kind: 'library',
        title: 'Kho giáo trình của tôi',
        subtitle: 'Chọn giáo trình để mở thẳng Slide trình chiếu hoặc quản lý giáo trình cũ',
        url: buildOverlayUrl('/giao-trinh', { tab: 'library' }),
      }
    }
    const wantsCreateFromClass =
      !initialQuery.openCurriculum &&
      Boolean((initialQuery.classId || '').trim()) &&
      Boolean((initialQuery.grade || '').trim() || (initialQuery.subject || '').trim())
    if (tab === 'create' || wantsCreateFromClass) {
      return {
        kind: 'create',
        title: 'Tạo giáo trình mới bằng AI',
        subtitle: 'Tạo xong sẽ tự động đóng cửa sổ này và mở thẳng Slide Tiết 1',
        url: buildOverlayUrl('/giao-trinh', {
          tab: 'create',
          classId: initialQuery.classId,
          subject: initialQuery.subject,
          grade: initialQuery.grade,
        }),
      }
    }
    return null
  })

  // Ẩn Header / Footer / nút chat nổi khi đang mở toàn màn hình Slide Studio
  useEffect(() => {
    if (typeof document === 'undefined') return
    document.documentElement.dataset.teachingStudio = '1'
    return () => {
      delete document.documentElement.dataset.teachingStudio
    }
  }, [])

  // Khôi phục lớp / giáo trình mở gần nhất từ localStorage nếu URL không chỉ định
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!initialQuery.classId && classes.length > 0 && !selectedClassKey) {
      try {
        const savedKey = window.localStorage.getItem(STUDIO_LAST_CLASS_KEY)?.trim() || ''
        if (savedKey && classes.some((c) => c.key === savedKey)) {
          setSelectedClassKey(savedKey)
        }
      } catch {
        /* ignore */
      }
    }
    if (!initialQuery.openCurriculum && !initialQuery.classId && curricula.length > 0) {
      try {
        const lastCurr = window.localStorage.getItem(LAST_OPENED_CURRICULUM_KEY)?.trim() || ''
        if (lastCurr && curricula.some((c) => c.id === lastCurr) && lastCurr !== activeCurriculumId) {
          setActiveCurriculumId(lastCurr)
          setActiveLessonNo(1)
        }
      } catch {
        /* ignore */
      }
    }
    // Chỉ chạy 1 lần khi mount để không ghi đè lựa chọn của người dùng
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isSampleMode = useMemo(() => {
    if (curricula.length > 0) return false
    if (!sampleCurriculum || !activeCurriculumId) return false
    return activeCurriculumId === sampleCurriculum.id
  }, [curricula.length, sampleCurriculum, activeCurriculumId])

  const selectedClass = useMemo(
    () => classes.find((c) => c.key === selectedClassKey) ?? null,
    [classes, selectedClassKey]
  )

  const activeCurriculum = useMemo<StudioCurriculumOption | null>(() => {
    if (!activeCurriculumId) return null
    const fromOwn = curricula.find((c) => c.id === activeCurriculumId)
    if (fromOwn) {
      if (activeMetaOverride?.curriculumId === fromOwn.id) {
        return {
          ...fromOwn,
          numLessons: Math.max(fromOwn.numLessons, activeMetaOverride.numLessons),
          topic: activeMetaOverride.topic || fromOwn.topic,
          subjectId: activeMetaOverride.subjectId || fromOwn.subjectId,
          gradeLevelId: activeMetaOverride.gradeLevelId || fromOwn.gradeLevelId,
        }
      }
      return fromOwn
    }
    if (sampleCurriculum && sampleCurriculum.id === activeCurriculumId) {
      if (activeMetaOverride?.curriculumId === sampleCurriculum.id) {
        return {
          ...sampleCurriculum,
          numLessons: Math.max(sampleCurriculum.numLessons, activeMetaOverride.numLessons),
        }
      }
      return sampleCurriculum
    }
    if (activeMetaOverride?.curriculumId === activeCurriculumId) {
      return {
        id: activeCurriculumId,
        topic: activeMetaOverride.topic || 'Giáo trình đang mở',
        subjectId: activeMetaOverride.subjectId,
        gradeLevelId: activeMetaOverride.gradeLevelId,
        numLessons: activeMetaOverride.numLessons,
        lessonNumber: null,
        updatedAt: null,
      }
    }
    return null
  }, [activeCurriculumId, curricula, sampleCurriculum, activeMetaOverride])

  const totalLessons = Math.max(1, activeCurriculum?.numLessons ?? 1, activeLessonNo)

  // Đồng bộ URL thanh địa chỉ gọn đẹp khi đổi lớp / giáo trình / tiết (tránh F5 bị mất vị trí)
  useEffect(() => {
    if (typeof window === 'undefined' || isSampleMode || !activeCurriculumId) return
    const nextParams = new URLSearchParams()
    nextParams.set('openCurriculum', activeCurriculumId)
    if (activeLessonNo > 1) nextParams.set('lesson', String(activeLessonNo))
    if (selectedClass) {
      nextParams.set('classId', selectedClass.classId)
      if (selectedClass.subjectId) nextParams.set('subject', selectedClass.subjectId)
    }
    window.history.replaceState(null, '', `/giao-trinh?${nextParams.toString()}`)
    try {
      window.localStorage.setItem(LAST_OPENED_CURRICULUM_KEY, activeCurriculumId)
    } catch {
      /* ignore */
    }
  }, [activeCurriculumId, activeLessonNo, selectedClass, isSampleMode])

  const openCreateOverlay = useCallback(
    (overrideClass?: StudioClassOption | null) => {
      const cls = overrideClass === undefined ? selectedClass : overrideClass
      setOverlay({
        kind: 'create',
        title: 'Tạo giáo trình mới bằng AI',
        subtitle: 'Tạo xong hệ thống sẽ tự đóng cửa sổ này và mở thẳng Slide Tiết 1',
        url: buildOverlayUrl('/giao-trinh', {
          tab: 'create',
          classId: cls?.classId,
          subject: cls?.subjectId,
          grade: cls?.gradeLevelId,
        }),
      })
    },
    [selectedClass]
  )

  const openLibraryOverlay = useCallback(() => {
    setOverlay({
      kind: 'library',
      title: 'Kho giáo trình của tôi',
      subtitle: 'Chọn một giáo trình để mở thẳng Slide hoặc chỉnh sửa / xóa giáo trình',
      url: buildOverlayUrl('/giao-trinh', { tab: 'library' }),
    })
  }, [])

  const openWorksheetOverlay = useCallback(() => {
    if (!activeCurriculumId || isSampleMode) {
      toast({
        title: 'Hãy tạo giáo trình của riêng bạn trước',
        description: 'Bạn đang xem giáo trình mẫu. Tạo giáo trình riêng để xem bản chữ & xuất phiếu bài tập.',
      })
      openCreateOverlay()
      return
    }
    setOverlay({
      kind: 'worksheet',
      title: 'Bản chữ & Phiếu bài tập',
      subtitle: activeCurriculum?.topic || 'Xem toàn bộ nội dung chữ, tạo phiếu bài tập và xuất tài liệu',
      url: buildOverlayUrl('/giao-trinh', {
        openCurriculum: activeCurriculumId,
        classId: selectedClass?.classId,
        subject: selectedClass?.subjectId,
      }),
    })
  }, [activeCurriculumId, activeCurriculum?.topic, isSampleMode, selectedClass, toast, openCreateOverlay])

  const openGameOverlay = useCallback(() => {
    if (!activeCurriculumId || isSampleMode) {
      toast({
        title: 'Hãy tạo giáo trình của riêng bạn trước',
        description: 'Tạo giáo trình riêng để tự động tạo câu hỏi và tổ chức trò chơi trực tiếp trên lớp.',
      })
      openCreateOverlay()
      return
    }
    if (selectedClass && selectedClass.subjectId) {
      setOverlay({
        kind: 'game',
        title: `Trò chơi trên lớp · ${selectedClass.className}`,
        subtitle: `Tiết ${activeLessonNo} — ${activeCurriculum?.topic ?? ''}`,
        url: buildOverlayUrl(`/lop/${encodeURIComponent(selectedClass.classId)}/tro-choi`, {
          subject: selectedClass.subjectId,
          curriculum: activeCurriculumId,
          lesson: String(activeLessonNo),
        }),
      })
      return
    }
    setOverlay({
      kind: 'game',
      title: 'Trò chơi trên lớp',
      subtitle: `Tiết ${activeLessonNo} — ${activeCurriculum?.topic ?? ''}`,
      url: buildOverlayUrl('/tro-choi', {
        curriculum: activeCurriculumId,
        lesson: String(activeLessonNo),
      }),
    })
  }, [activeCurriculumId, activeCurriculum?.topic, activeLessonNo, isSampleMode, selectedClass, toast, openCreateOverlay])

  const openReviewOverlay = useCallback(() => {
    if (!activeCurriculumId || isSampleMode) {
      toast({
        title: 'Hãy tạo giáo trình của riêng bạn trước',
        description: 'Tạo giáo trình riêng để duyệt bài ôn tập tương tác và theo dõi học lực từng học sinh.',
      })
      openCreateOverlay()
      return
    }
    setOverlay({
      kind: 'review',
      title: `Ôn tập tương tác · Tiết ${activeLessonNo}`,
      subtitle: activeCurriculum?.topic || 'Duyệt lộ trình vừa học vừa ôn và xem báo cáo học sinh',
      url: buildOverlayUrl('/giao-trinh/lo-trinh', {
        curriculum: activeCurriculumId,
        lesson: String(activeLessonNo),
        classId: selectedClass?.classId,
        subject: selectedClass?.subjectId,
      }),
    })
  }, [activeCurriculumId, activeCurriculum?.topic, activeLessonNo, isSampleMode, selectedClass, toast, openCreateOverlay])

  const openClassesOverlay = useCallback(() => {
    if (selectedClass) {
      setOverlay({
        kind: 'classes',
        title: `Lớp ${selectedClass.className} · ${selectedClass.subjectLabel}`,
        subtitle: 'Quản lý sĩ số, báo cáo học lực, việc cần làm, điểm số học sinh',
        url: buildOverlayUrl(`/lop/${encodeURIComponent(selectedClass.classId)}`, {
          subject: selectedClass.subjectId,
        }),
      })
      return
    }
    setOverlay({
      kind: 'classes',
      title: 'Lớp học của tôi',
      subtitle: 'Tạo lớp, quản lý học sinh và xem tổng kết học lực',
      url: buildOverlayUrl('/lop', {}),
    })
  }, [selectedClass])

  const openExamOverlay = useCallback(() => {
    setOverlay({
      kind: 'exam',
      title: 'Tạo bài thi trực tuyến',
      subtitle: selectedClass ? `Lớp ${selectedClass.className} · ${selectedClass.subjectLabel}` : 'Tạo đề trắc nghiệm & tự luận có chấm điểm AI',
      url: buildOverlayUrl('/tao-bai-thi', {
        classId: selectedClass?.classId,
        subject: selectedClass?.subjectId,
        grade: selectedClass?.gradeLevelId,
      }),
    })
  }, [selectedClass])

  const openHomeworkOverlay = useCallback(() => {
    setOverlay({
      kind: 'homework',
      title: 'Tạo bài tập về nhà',
      subtitle: selectedClass ? `Lớp ${selectedClass.className} · ${selectedClass.subjectLabel}` : 'Giao bài tập về nhà qua link hoặc mã lớp',
      url: buildOverlayUrl('/tao-bai-tap-ve-nha', {
        classId: selectedClass?.classId,
        subject: selectedClass?.subjectId,
        grade: selectedClass?.gradeLevelId,
      }),
    })
  }, [selectedClass])

  const handleSelectClass = useCallback(
    (cls: StudioClassOption | null) => {
      setClassPopoverOpen(false)
      const nextKey = cls ? cls.key : ''
      setSelectedClassKey(nextKey)
      try {
        if (nextKey) window.localStorage.setItem(STUDIO_LAST_CLASS_KEY, nextKey)
        else window.localStorage.removeItem(STUDIO_LAST_CLASS_KEY)
      } catch {
        /* ignore */
      }
      if (!cls || curricula.length === 0) return

      const currentObj = curricula.find((c) => c.id === activeCurriculumId)
      if (currentObj && curriculumMatchesClass(currentObj, cls)) return

      const matched = curricula.find((c) => curriculumMatchesClass(c, cls))
      if (matched) {
        setActiveCurriculumId(matched.id)
        setActiveLessonNo(1)
        toast({
          title: `Đã chọn lớp ${cls.className} (${cls.subjectLabel})`,
          description: `Đang mở giáo trình: ${matched.topic}`,
          duration: 2400,
        })
      } else {
        toast({
          title: `Lớp ${cls.className} chưa có giáo trình ${cls.subjectLabel}`,
          description: 'Bấm "+ Tạo mới" để soạn ngay giáo trình đúng môn và khối cho lớp này.',
          duration: 3500,
        })
      }
    },
    [curricula, activeCurriculumId, toast]
  )

  const handleQuickAttachLesson = useCallback(async () => {
    if (!selectedClass || !activeCurriculumId || isSampleMode) return
    const attachKey = `${selectedClass.classId}:${activeCurriculumId}:${activeLessonNo}`
    setAttachingClass(true)
    try {
      const subjectToAttach = activeCurriculum?.subjectId || selectedClass.subjectId
      const res = await attachLessonToClass({
        classId: selectedClass.classId,
        subjectId: subjectToAttach,
        curriculumId: activeCurriculumId,
        lessonNo: activeLessonNo,
      })
      if (res.ok) {
        setAttachedKeys((prev) => ({ ...prev, [attachKey]: true }))
        toast({
          title: `Đã gắn Tiết ${activeLessonNo} cho lớp ${selectedClass.className}!`,
          description:
            'Bài ôn tập tương tác của tiết này đã tự động đưa vào mục Việc cần làm và gửi thông báo tới học sinh lớp đó.',
          duration: 4000,
        })
      } else {
        toast({
          title: 'Chưa gắn được tiết vào lớp này',
          description: 'Hãy kiểm tra giáo trình đúng môn/khối với lớp đang chọn.',
          variant: 'destructive',
        })
      }
    } finally {
      setAttachingClass(false)
    }
  }, [selectedClass, activeCurriculumId, activeCurriculum?.subjectId, activeLessonNo, isSampleMode, toast])

  const handleOverlaySelectCurriculum = useCallback(
    async (payload: StudioOverlaySelectCurriculumPayload) => {
      setOverlay(null)
      setActiveCurriculumId(payload.curriculumId)
      setActiveLessonNo(payload.lessonNo)
      try {
        const refreshed = await refreshTeacherStudioBootstrapAction()
        if (refreshed) {
          setClasses(refreshed.classes)
          setCurricula(refreshed.curricula)
          if (payload.classId) {
            const matchedClass = refreshed.classes.find(
              (c) =>
                c.classId === payload.classId &&
                (!payload.subject || equivalentSubjectIds(c.subjectId).includes(payload.subject))
            )
            if (matchedClass) setSelectedClassKey(matchedClass.key)
          }
        }
      } catch {
        /* ignore refresh failure — slide still loads cleanly */
      }
    },
    []
  )

  const handleSyncCurriculumMeta = useCallback(
    (meta: {
      curriculumId: string
      lessonNo: number
      numLessons: number
      topic: string
      subjectId: string
      gradeLevelId: string
    }) => {
      setActiveMetaOverride({
        curriculumId: meta.curriculumId,
        numLessons: meta.numLessons,
        topic: meta.topic,
        subjectId: meta.subjectId,
        gradeLevelId: meta.gradeLevelId,
      })
    },
    []
  )

  const { matchingCurricula, otherCurricula } = useMemo(() => {
    const q = curriculumSearch.trim().toLowerCase()
    const filtered = q
      ? curricula.filter((c) => {
          const hay = `${c.topic} ${subjectLabelForId(c.subjectId, locale)} ${gradeLevelLabel(c.gradeLevelId, locale)}`.toLowerCase()
          return hay.includes(q)
        })
      : curricula
    if (!selectedClass) {
      return { matchingCurricula: filtered, otherCurricula: [] as StudioCurriculumOption[] }
    }
    const matching: StudioCurriculumOption[] = []
    const other: StudioCurriculumOption[] = []
    for (const c of filtered) {
      if (curriculumMatchesClass(c, selectedClass)) matching.push(c)
      else other.push(c)
    }
    return { matchingCurricula: matching, otherCurricula: other }
  }, [curricula, curriculumSearch, selectedClass, locale])

  const currentAttachKey =
    selectedClass && activeCurriculumId ? `${selectedClass.classId}:${activeCurriculumId}:${activeLessonNo}` : ''
  const isCurrentAttached = Boolean(currentAttachKey && attachedKeys[currentAttachKey])
  const canQuickAttach = Boolean(
    selectedClass &&
      activeCurriculum &&
      !isSampleMode &&
      curriculumMatchesClass(activeCurriculum, selectedClass)
  )

  const topChrome = (
    <div className="relative z-[85] shrink-0">
      {/* Thanh Studio Context Bar: Lớp ▾ · Giáo trình ▾ · Tiết ▾ · Tạo mới · Phiếu BT · Tiện ích ▾ */}
      <div className="flex h-11 items-center justify-between gap-2 overflow-x-auto border-b border-slate-800 bg-slate-950 px-2.5 text-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-4">
        {/* Bên trái: Trang chủ + 3 dropdown ngữ cảnh giảng dạy */}
        <div className="flex min-w-0 shrink-0 items-center gap-1.5">
          <Link
            href="/"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-slate-500 hover:bg-slate-800 hover:text-white"
            title="Về trang chủ NanoAI"
          >
            <Home className="h-4 w-4" />
          </Link>

          {/* 1. Dropdown Chọn Lớp */}
          <Popover open={classPopoverOpen} onOpenChange={setClassPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  'flex h-8 max-w-[175px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition',
                  selectedClass
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                )}
                title="Chọn lớp đang giảng để lọc giáo trình và mở nhanh trò chơi / ôn tập"
              >
                <Users className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">
                  {selectedClass ? `${selectedClass.className} · ${selectedClass.subjectLabel}` : 'Chọn lớp'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="z-[120] w-72 p-1.5">
              <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Lớp đang giảng
              </div>
              <button
                type="button"
                onClick={() => handleSelectClass(null)}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs transition hover:bg-accent',
                  !selectedClass && 'bg-accent font-semibold'
                )}
              >
                <span>Tất cả lớp (xem mọi giáo trình)</span>
                {!selectedClass ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : null}
              </button>
              <div className="my-1 max-h-64 space-y-0.5 overflow-y-auto">
                {classes.length === 0 ? (
                  <p className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                    Bạn chưa tạo lớp học nào.
                  </p>
                ) : (
                  classes.map((cls) => {
                    const matchCount = curricula.filter((c) => curriculumMatchesClass(c, cls)).length
                    const isSelected = cls.key === selectedClassKey
                    return (
                      <button
                        key={cls.key}
                        type="button"
                        onClick={() => handleSelectClass(cls)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition hover:bg-accent',
                          isSelected && 'bg-emerald-50 font-semibold text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100'
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            {cls.className} · {cls.subjectLabel}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {[gradeLevelLabel(cls.gradeLevelId, locale), cls.schoolName].filter(Boolean).join(' · ') || 'Lớp học'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {matchCount} bài
                          </span>
                          {isSelected ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : null}
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
              <div className="border-t pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setClassPopoverOpen(false)
                    setOverlay({
                      kind: 'classes',
                      title: 'Lớp học của tôi',
                      subtitle: 'Tạo lớp mới, nhập sĩ số và theo dõi học lực',
                      url: buildOverlayUrl('/lop', {}),
                    })
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/40"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>Quản lý / Tạo lớp học</span>
                </button>
              </div>
            </PopoverContent>
          </Popover>

          {/* 2. Dropdown Chọn Giáo Trình */}
          <Popover open={curriculumPopoverOpen} onOpenChange={setCurriculumPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  'flex h-8 max-w-[260px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition sm:max-w-[320px]',
                  isSampleMode
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
                    : 'border-violet-400/50 bg-violet-500/20 text-violet-100 hover:bg-violet-500/30'
                )}
                title={activeCurriculum?.topic || 'Chọn giáo trình để giảng'}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                <span className="truncate">
                  {isSampleMode
                    ? `Mẫu: ${activeCurriculum?.topic ?? 'Giáo trình mẫu'}`
                    : activeCurriculum?.topic ?? 'Chọn giáo trình'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="z-[120] w-80 p-2 sm:w-96">
              {curricula.length > 0 ? (
                <>
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <input
                      type="text"
                      value={curriculumSearch}
                      onChange={(e) => setCurriculumSearch(e.target.value)}
                      placeholder="Tìm tên giáo trình, môn hoặc khối…"
                      className="h-8 w-full rounded-md border bg-background pl-8 pr-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
                    {selectedClass ? (
                      <div>
                        <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          Đúng môn & khối · {selectedClass.className} ({matchingCurricula.length})
                        </p>
                        {matchingCurricula.length === 0 ? (
                          <p className="rounded-md bg-muted/50 px-2.5 py-2 text-[11px] text-muted-foreground">
                            Chưa có giáo trình {selectedClass.subjectLabel} ({gradeLevelLabel(selectedClass.gradeLevelId, locale)}).
                          </p>
                        ) : (
                          matchingCurricula.map((item) => {
                            const active = item.id === activeCurriculumId
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setCurriculumPopoverOpen(false)
                                  setActiveCurriculumId(item.id)
                                  setActiveLessonNo(1)
                                }}
                                className={cn(
                                  'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition hover:bg-accent',
                                  active && 'bg-violet-50 font-semibold text-violet-950 dark:bg-violet-950/40 dark:text-violet-100'
                                )}
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-medium">{item.topic}</p>
                                  <p className="truncate text-[11px] text-muted-foreground">
                                    {subjectLabelForId(item.subjectId, locale)} · {gradeLevelLabel(item.gradeLevelId, locale)} · {item.numLessons} tiết
                                  </p>
                                </div>
                                {active ? <Check className="h-3.5 w-3.5 shrink-0 text-violet-600" /> : null}
                              </button>
                            )
                          })
                        )}
                      </div>
                    ) : null}

                    {(selectedClass ? otherCurricula : matchingCurricula).length > 0 ? (
                      <div>
                        {selectedClass ? (
                          <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                            Giáo trình khác của tôi ({otherCurricula.length})
                          </p>
                        ) : null}
                        {(selectedClass ? otherCurricula : matchingCurricula).map((item) => {
                          const active = item.id === activeCurriculumId
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setCurriculumPopoverOpen(false)
                                setActiveCurriculumId(item.id)
                                setActiveLessonNo(1)
                              }}
                              className={cn(
                                'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition hover:bg-accent',
                                active && 'bg-violet-50 font-semibold text-violet-950 dark:bg-violet-950/40 dark:text-violet-100'
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium">{item.topic}</p>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {subjectLabelForId(item.subjectId, locale)} · {gradeLevelLabel(item.gradeLevelId, locale)} · {item.numLessons} tiết
                                </p>
                              </div>
                              {active ? <Check className="h-3.5 w-3.5 shrink-0 text-violet-600" /> : null}
                            </button>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="space-y-2 px-1 py-2 text-center">
                  <p className="text-xs font-semibold text-foreground">Bạn chưa có giáo trình riêng</p>
                  <p className="text-[11px] text-muted-foreground">
                    Hiện đang hiển thị giáo trình mẫu để xem trước giao diện slide. Hãy tạo giáo trình đầu tiên của bạn!
                  </p>
                </div>
              )}
              <div className="mt-2 flex items-center gap-1.5 border-t pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCurriculumPopoverOpen(false)
                    openCreateOverlay()
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-violet-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tạo giáo trình mới</span>
                </button>
                {curricula.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCurriculumPopoverOpen(false)
                      openLibraryOverlay()
                    }}
                    className="flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium text-foreground transition hover:bg-accent"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Kho</span>
                  </button>
                ) : null}
              </div>
            </PopoverContent>
          </Popover>

          {/* 3. Dropdown Chọn Tiết */}
          {activeCurriculumId ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 text-xs font-semibold text-sky-100 whitespace-nowrap transition hover:bg-sky-500/30"
                  title="Chuyển nhanh giữa các tiết trong giáo trình"
                >
                  <span>
                    Tiết {activeLessonNo}
                    {totalLessons > 1 ? `/${totalLessons}` : ''}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="z-[120] min-w-[180px]">
                {Array.from({ length: totalLessons }, (_, i) => i + 1).map((n) => {
                  const isCurrent = n === activeLessonNo
                  return (
                    <DropdownMenuItem
                      key={n}
                      onClick={() => {
                        if (!isCurrent) setActiveLessonNo(n)
                      }}
                      className="flex items-center justify-between text-xs font-medium"
                    >
                      <span>Tiết {n}</span>
                      {isCurrent ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : null}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          {/* Nút Gắn dạy tiết này vào lớp đang chọn (chỉ khi người dùng chủ động bấm mới đưa vào Việc cần làm HS) */}
          {canQuickAttach ? (
            <button
              type="button"
              disabled={attachingClass || isCurrentAttached}
              onClick={() => void handleQuickAttachLesson()}
              className={cn(
                'flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition',
                isCurrentAttached
                  ? 'border-emerald-400/50 bg-emerald-600/30 text-emerald-200'
                  : 'border-emerald-400/60 bg-emerald-600/80 text-white hover:bg-emerald-500 disabled:opacity-60'
              )}
              title={`Gắn Tiết ${activeLessonNo} vào lớp ${selectedClass?.className} — tự động gửi bài ôn tập vào Việc cần làm của học sinh lớp đó`}
            >
              {attachingClass ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>
                {isCurrentAttached
                  ? `Đã gắn ${selectedClass?.className}`
                  : `Gắn dạy ${selectedClass?.className}`}
              </span>
            </button>
          ) : null}
        </div>

        {/* Bên phải: + Tạo mới · Bản chữ & Phiếu BT · Tiện ích ▾ (tất cả mở dạng lớp phủ trên nền Slide) */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => openCreateOverlay()}
            className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-violet-600 px-2.5 text-xs font-semibold text-white whitespace-nowrap shadow-sm transition hover:bg-violet-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo giáo trình</span>
          </button>

          <button
            type="button"
            onClick={openWorksheetOverlay}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition hover:bg-slate-800 hover:text-white"
            title="Xem giáo trình bản chữ, chỉnh sửa và tạo phiếu bài tập"
          >
            <FileText className="h-3.5 w-3.5 text-violet-300" />
            <span className="hidden md:inline">Bản chữ & Phiếu BT</span>
            <span className="md:hidden">Phiếu BT</span>
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition hover:bg-slate-800 hover:text-white"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-sky-300" />
                <span>Tiện ích</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-75" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[120] min-w-[215px]">
              <DropdownMenuItem onClick={openLibraryOverlay} className="text-xs font-medium">
                <FolderOpen className="mr-2 h-3.5 w-3.5 text-violet-600" />
                <span>Kho giáo trình của tôi</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={openClassesOverlay} className="text-xs font-medium">
                <Users className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                <span>
                  {selectedClass ? `Mở lớp ${selectedClass.className}` : 'Lớp học của tôi'}
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={openExamOverlay} className="text-xs font-medium">
                <ClipboardList className="mr-2 h-3.5 w-3.5 text-sky-600" />
                <span>Tạo bài thi trực tuyến</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={openHomeworkOverlay} className="text-xs font-medium">
                <NotebookPen className="mr-2 h-3.5 w-3.5 text-amber-600" />
                <span>Tạo bài tập về nhà</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Dải thông báo Giáo trình mẫu — CHỈ hiện khi giáo viên chưa có giáo trình nào */}
      {isSampleMode ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/40 bg-gradient-to-r from-amber-500/20 via-violet-600/20 to-indigo-600/20 px-3 py-1.5 text-xs text-amber-50 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-950">
              <Sparkles className="h-3 w-3" />
              Giáo trình mẫu
            </span>
            <p className="truncate text-xs font-medium text-amber-50/95">
              Đây là giáo trình mẫu để bạn trải nghiệm giao diện trình chiếu slide trực quan. Tạo giáo trình của riêng bạn để lưu bài, gắn lớp và mở ôn tập!
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateOverlay()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo giáo trình ngay</span>
          </button>
        </div>
      ) : null}
    </div>
  )

  const emptyFallback =
    !activeCurriculumId ? (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-slate-950 px-6 text-center text-white">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/25 text-violet-300 ring-1 ring-violet-400/40">
          <Sparkles className="h-7 w-7" />
        </div>
        <div className="max-w-md space-y-1.5">
          <h1 className="text-xl font-bold">Chào mừng đến Phòng Trình Chiếu Giáo Trình</h1>
          <p className="text-sm text-slate-300">
            Bạn chưa có giáo trình nào. Bấm nút bên dưới để AI soạn giáo trình và mở ngay bộ slide trình chiếu trực quan!
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreateOverlay()}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:bg-violet-500"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo giáo trình ngay</span>
        </button>
      </div>
    ) : undefined

  const studioProps: TeacherSlideStudioProps = {
    topChrome,
    curriculumId: activeCurriculumId,
    lessonNo: activeLessonNo,
    isSampleMode,
    keyboardPaused: Boolean(overlay),
    onOpenGame: openGameOverlay,
    onOpenReview: openReviewOverlay,
    onSyncCurriculumMeta: handleSyncCurriculumMeta,
    emptyFallback,
  }

  return (
    <>
      <GiaoVienCurriculumPage studioProps={studioProps} />
      <TeachingStudioOverlay
        open={Boolean(overlay)}
        title={overlay?.title ?? ''}
        subtitle={overlay?.subtitle}
        url={overlay?.url ?? ''}
        onClose={() => setOverlay(null)}
        onSelectCurriculum={(payload) => void handleOverlaySelectCurriculum(payload)}
      />
    </>
  )
}
