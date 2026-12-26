'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  BellRing,
  BookOpenCheck,
  Check,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderOpen,
  Gamepad2,
  GraduationCap,
  Home,
  LayoutGrid,
  Loader2,
  MoreHorizontal,
  NotebookPen,
  Plus,
  Sparkles,
  Table2,
  UserPlus,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { equivalentSubjectIds } from '@/lib/lop/class-subject'
import type {
  StudioBootstrapPayload,
  StudioClassOption,
  StudioCurriculumOption,
} from '@/lib/db/teaching-studio-pg'
import {
  studioCurriculumMatchesClass,
  type StudioHubAction,
} from '../lib/studio-context-helpers'
import {
  isDesktopForDetachedStudio,
  isRunningInDetachedStudioWindow,
  openDetachedTeachingStudioWindow,
} from '@/lib/tao-giao-trinh/teacher-slide-window'
import {
  trackCurriculumSectionOpen,
  useCurriculumBehaviorSession,
} from '@/lib/curriculum/use-curriculum-behavior-tracker'
import { refreshTeacherStudioBootstrapAction } from '../studio-actions'
import {
  StudioContextPicker,
  type StudioContextPickerSelection,
} from './studio-context-picker'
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
const LEGACY_LAST_OPENED_CURRICULUM_KEY = 'tao_giao_trinh_last_opened_curriculum_id'
const STUDIO_LAST_CLASS_KEY = 'nanoai-studio-selected-class-key:v1'

type OverlayState = {
  kind:
    | 'create'
    | 'create-class'
    | 'library'
    | 'worksheet'
    | 'game'
    | 'review'
    | 'classes'
    | 'class-students'
    | 'class-subject'
    | 'exam'
    | 'homework'
    | 'grades'
  title: string
  subtitle?: string
  url: string
  refreshOnClose?: boolean
}

export type TeachingStudioInitialQuery = {
  openCurriculum?: string
  lesson?: number
  classId?: string
  subject?: string
  grade?: string
  tab?: string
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

  const [teacherId] = useState<string>(initialBootstrap.teacherId)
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
          const matched = initialBootstrap.curricula.find((curr) => studioCurriculumMatchesClass(curr, cls))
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
  const [lessonSwitchNonce, setLessonSwitchNonce] = useState(0)
  const [switchingLessonNo, setSwitchingLessonNo] = useState<number | null>(null)
  const [lessonMenuOpen, setLessonMenuOpen] = useState(false)
  const lessonMenuRef = useRef<HTMLDivElement>(null)

  const [activeMetaOverride, setActiveMetaOverride] = useState<{
    curriculumId: string
    numLessons: number
    topic: string
    subjectId: string
    gradeLevelId: string
  } | null>(null)

  const [pickerOpen, setPickerOpen] = useState(false)
  const [canShowDetachButton, setCanShowDetachButton] = useState(false)
  const [handedOffToDetachedWindow, setHandedOffToDetachedWindow] = useState(false)
  const detachedWinRef = useRef<Window | null>(null)
  const autoDetachTriedRef = useRef(false)

  const [overlay, setOverlay] = useState<OverlayState | null>(() => {
    const tab = (initialQuery.tab || '').trim()
    if (tab === 'library') {
      return {
        kind: 'library',
        title: 'Kho giáo trình của tôi',
        subtitle: 'Chọn giáo trình để mở thẳng Slide trình chiếu hoặc quản lý giáo trình cũ',
        url: buildOverlayUrl('/giao-trinh', { tab: 'library' }),
        refreshOnClose: true,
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
        refreshOnClose: true,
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

  // Trên máy tính Desktop: khi mở trực tiếp /giao-trinh trong tab thường -> tự thử bung thành cửa sổ độc lập kéo tự do.
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.self !== window.top) return
    if (!isDesktopForDetachedStudio()) return
    if (isRunningInDetachedStudioWindow()) return
    setCanShowDetachButton(true)
    if (autoDetachTriedRef.current) return
    autoDetachTriedRef.current = true
    const currentUrl = `${window.location.pathname}${window.location.search}`
    const guardKey = `nanoai-studio-auto-detach:${currentUrl}`
    try {
      if (window.sessionStorage.getItem(guardKey) === '1') return
      window.sessionStorage.setItem(guardKey, '1')
    } catch {
      /* ignore */
    }
    const win = openDetachedTeachingStudioWindow(currentUrl)
    if (win && !win.closed) {
      detachedWinRef.current = win
      setHandedOffToDetachedWindow(true)
    }
  }, [])

  const handleManualDetachWindow = useCallback(() => {
    if (typeof window === 'undefined') return
    const currentUrl = `${window.location.pathname}${window.location.search}`
    const win = openDetachedTeachingStudioWindow(currentUrl)
    if (win && !win.closed) {
      detachedWinRef.current = win
      setHandedOffToDetachedWindow(true)
    } else {
      toast({
        title: 'Trình duyệt đang chặn cửa sổ bật lên (Pop-up)',
        description: 'Hãy bấm biểu tượng cho phép Pop-up trên thanh địa chỉ rồi bấm lại "Tách cửa sổ".',
        variant: 'destructive',
      })
    }
  }, [toast])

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
        const lastCurr =
          window.localStorage.getItem(LAST_OPENED_CURRICULUM_KEY)?.trim() ||
          window.localStorage.getItem(LEGACY_LAST_OPENED_CURRICULUM_KEY)?.trim() ||
          ''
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

  useCurriculumBehaviorSession({
    curriculumId: isSampleMode ? null : activeCurriculumId,
    surface: 'studio',
    enabled: Boolean(activeCurriculumId && !isSampleMode && !handedOffToDetachedWindow),
    lessonNo: activeLessonNo,
    initialSection: 'slide_studio',
  })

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
    if (isRunningInDetachedStudioWindow()) {
      nextParams.set('detached', '1')
    }
    window.history.replaceState(null, '', `/giao-trinh?${nextParams.toString()}`)
    try {
      window.localStorage.setItem(LAST_OPENED_CURRICULUM_KEY, activeCurriculumId)
      window.localStorage.setItem(LEGACY_LAST_OPENED_CURRICULUM_KEY, activeCurriculumId)
    } catch {
      /* ignore */
    }
  }, [activeCurriculumId, activeLessonNo, selectedClass, isSampleMode])

  const persistSelectedClass = useCallback((cls: StudioClassOption | null) => {
    const nextKey = cls ? cls.key : ''
    setSelectedClassKey(nextKey)
    try {
      if (nextKey) window.localStorage.setItem(STUDIO_LAST_CLASS_KEY, nextKey)
      else window.localStorage.removeItem(STUDIO_LAST_CLASS_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  const handleApplyPickerSelection = useCallback(
    (selection: StudioContextPickerSelection) => {
      persistSelectedClass(selection.classOption)
      setActiveCurriculumId(selection.curriculum.id)
      setActiveLessonNo(selection.lessonNo)
      setLessonSwitchNonce((prev) => prev + 1)
    },
    [persistSelectedClass]
  )

  const handleSelectQuickLesson = useCallback((lessonNo: number) => {
    setLessonMenuOpen(false)
    setActiveLessonNo(lessonNo)
    setLessonSwitchNonce((prev) => prev + 1)
    if (activeCurriculumId && !isSampleMode) {
      trackCurriculumSectionOpen({
        curriculumId: activeCurriculumId,
        sectionKey: 'lesson_switch',
        lessonNo,
      })
    }
  }, [activeCurriculumId, isSampleMode])

  useEffect(() => {
    if (!lessonMenuOpen) return
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null
      if (lessonMenuRef.current && target && lessonMenuRef.current.contains(target)) return
      setLessonMenuOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLessonMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown, true)
    document.addEventListener('touchstart', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown, true)
      document.removeEventListener('touchstart', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [lessonMenuOpen])

  const refreshBootstrapSilently = useCallback(async () => {
    try {
      const refreshed = await refreshTeacherStudioBootstrapAction()
      if (refreshed) {
        setClasses(refreshed.classes)
        setCurricula(refreshed.curricula)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const handleCloseOverlay = useCallback(() => {
    const shouldRefresh = Boolean(overlay?.refreshOnClose)
    setOverlay(null)
    if (shouldRefresh) {
      void refreshBootstrapSilently()
    }
  }, [overlay?.refreshOnClose, refreshBootstrapSilently])

  /** Bộ điều phối tập trung mọi thao tác Tạo mới & Quản lý lớp/môn mở dạng lớp phủ trên nền Slide. */
  const handleStudioHubAction = useCallback(
    (action: StudioHubAction) => {
      const tid = teacherId || undefined
      switch (action.kind) {
        case 'create-class':
          setOverlay({
            kind: 'create-class',
            title: 'Tạo lớp học mới',
            subtitle: 'Tạo lớp, chọn khối, thêm môn dạy và nhận mã mời học sinh',
            url: buildOverlayUrl('/lop/tao', {}),
            refreshOnClose: true,
          })
          return
        case 'classes-list':
          setOverlay({
            kind: 'classes',
            title: 'Tất cả lớp học của tôi',
            subtitle: 'Quản lý danh sách lớp, tạo lớp mới và xem tổng kết học lực',
            url: buildOverlayUrl('/lop', {}),
            refreshOnClose: true,
          })
          return
        case 'library':
          setOverlay({
            kind: 'library',
            title: 'Kho giáo trình của tôi',
            subtitle: 'Chọn một giáo trình để mở thẳng Slide hoặc chỉnh sửa / xóa giáo trình',
            url: buildOverlayUrl('/giao-trinh', { tab: 'library' }),
            refreshOnClose: true,
          })
          return
        case 'create-curriculum': {
          const cls = action.classOption === undefined ? selectedClass : action.classOption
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
            refreshOnClose: true,
          })
          return
        }
        case 'create-exam': {
          if (activeCurriculumId && !isSampleMode) {
            trackCurriculumSectionOpen({ curriculumId: activeCurriculumId, sectionKey: 'create_exam', lessonNo: activeLessonNo })
          }
          const cls = action.classOption === undefined ? selectedClass : action.classOption
          setOverlay({
            kind: 'exam',
            title: cls ? `Tạo bài thi · ${cls.className} (${cls.subjectLabel})` : 'Tạo bài thi trực tuyến',
            subtitle: 'Tạo đề trắc nghiệm & tự luận có mã QR và chấm điểm AI',
            url: buildOverlayUrl('/tao-bai-thi', {
              classId: cls?.classId,
              subject: cls?.subjectId,
              grade: cls?.gradeLevelId,
            }),
          })
          return
        }
        case 'create-homework': {
          if (activeCurriculumId && !isSampleMode) {
            trackCurriculumSectionOpen({ curriculumId: activeCurriculumId, sectionKey: 'create_homework', lessonNo: activeLessonNo })
          }
          const cls = action.classOption === undefined ? selectedClass : action.classOption
          setOverlay({
            kind: 'homework',
            title: cls ? `Tạo bài tập về nhà · ${cls.className}` : 'Tạo bài tập về nhà',
            subtitle: 'Giao bài tập về nhà qua link hoặc mã lớp cho học sinh',
            url: buildOverlayUrl('/tao-bai-tap-ve-nha', {
              classId: cls?.classId,
              subject: cls?.subjectId,
              grade: cls?.gradeLevelId,
            }),
          })
          return
        }
        case 'class-students':
          setOverlay({
            kind: 'class-students',
            title: `Học sinh & Thêm HS · Lớp ${action.className}`,
            subtitle: 'Xem sĩ số, thêm học sinh mới, chia sẻ mã/QR tham gia lớp',
            url: buildOverlayUrl(`/lop/${encodeURIComponent(action.classId)}/hoc-sinh`, {
              subject: action.subjectId,
              teacher: action.subjectId ? tid : undefined,
            }),
            refreshOnClose: true,
          })
          return
        case 'class-subject-hub': {
          const cls = action.classOption
          persistSelectedClass(cls)
          setOverlay({
            kind: 'class-subject',
            title: `Việc cần làm & Môn ${cls.subjectLabel} · ${cls.className}`,
            subtitle: 'Việc cần làm, học lực ôn tập từng bài và đầy đủ mục quản lý của môn',
            url: buildOverlayUrl(`/lop/${encodeURIComponent(cls.classId)}`, {
              subject: cls.subjectId,
              teacher: tid,
            }),
            refreshOnClose: true,
          })
          return
        }
        case 'class-review': {
          if (activeCurriculumId && !isSampleMode) {
            trackCurriculumSectionOpen({ curriculumId: activeCurriculumId, sectionKey: 'interactive_review', lessonNo: activeLessonNo })
          }
          const cls = action.classOption
          persistSelectedClass(cls)
          setOverlay({
            kind: 'review',
            title: `Ôn bài & Báo cáo · ${cls.className} (${cls.subjectLabel})`,
            subtitle: 'Duyệt bài ôn tập tương tác, xem học sinh nào nắm vững / chưa vững',
            url: buildOverlayUrl(`/lop/${encodeURIComponent(cls.classId)}/on-bai`, {
              subject: cls.subjectId,
              teacher: tid,
            }),
          })
          return
        }
        case 'class-exams': {
          if (activeCurriculumId && !isSampleMode) {
            trackCurriculumSectionOpen({ curriculumId: activeCurriculumId, sectionKey: 'create_exam', lessonNo: activeLessonNo })
          }
          const cls = action.classOption
          persistSelectedClass(cls)
          setOverlay({
            kind: 'exam',
            title: `Đề thi trong lớp · ${cls.className} (${cls.subjectLabel})`,
            subtitle: 'Danh sách đề thi đã giao, QR, chấm tự luận & chấm AI hàng loạt',
            url: buildOverlayUrl(`/lop/${encodeURIComponent(cls.classId)}/bai-thi`, {
              subject: cls.subjectId,
              teacher: tid,
            }),
          })
          return
        }
        case 'class-homework': {
          if (activeCurriculumId && !isSampleMode) {
            trackCurriculumSectionOpen({ curriculumId: activeCurriculumId, sectionKey: 'create_homework', lessonNo: activeLessonNo })
          }
          const cls = action.classOption
          persistSelectedClass(cls)
          setOverlay({
            kind: 'homework',
            title: `Bài tập về nhà · ${cls.className} (${cls.subjectLabel})`,
            subtitle: 'Các phiên bài tập về nhà đã giao cho lớp này',
            url: buildOverlayUrl(`/lop/${encodeURIComponent(cls.classId)}/phieu-bai-tap`, {
              subject: cls.subjectId,
              teacher: tid,
            }),
          })
          return
        }
        case 'class-games': {
          if (activeCurriculumId && !isSampleMode) {
            trackCurriculumSectionOpen({ curriculumId: activeCurriculumId, sectionKey: 'classroom_game', lessonNo: activeLessonNo })
          }
          const cls = action.classOption
          persistSelectedClass(cls)
          setOverlay({
            kind: 'game',
            title: `Trò chơi trên lớp · ${cls.className} (${cls.subjectLabel})`,
            subtitle: 'Đua nhanh, Rung chuông vàng, Đấu đội theo đúng giáo trình lớp',
            url: buildOverlayUrl(`/lop/${encodeURIComponent(cls.classId)}/tro-choi`, {
              subject: cls.subjectId,
              teacher: tid,
              curriculum: activeCurriculumId && !isSampleMode ? activeCurriculumId : undefined,
              lesson: activeCurriculumId && !isSampleMode ? String(activeLessonNo) : undefined,
            }),
          })
          return
        }
        case 'class-grades': {
          const cls = action.classOption
          persistSelectedClass(cls)
          setOverlay({
            kind: 'grades',
            title: `Sổ điểm học sinh · ${cls.className} (${cls.subjectLabel})`,
            subtitle: 'Bảng điểm tổng hợp phiếu bài tập + đề thi và xuất Excel',
            url: buildOverlayUrl(`/lop/${encodeURIComponent(cls.classId)}/diem`, {
              subject: cls.subjectId,
              teacher: tid,
            }),
          })
          return
        }
      }
    },
    [teacherId, selectedClass, persistSelectedClass, activeCurriculumId, activeLessonNo, isSampleMode]
  )

  const openWorksheetOverlay = useCallback(() => {
    if (!activeCurriculumId || isSampleMode) {
      toast({
        title: 'Hãy tạo giáo trình của riêng bạn trước',
        description: 'Bạn đang xem giáo trình mẫu. Tạo giáo trình riêng để xem bản chữ & xuất phiếu bài tập.',
      })
      handleStudioHubAction({ kind: 'create-curriculum' })
      return
    }
    trackCurriculumSectionOpen({
      curriculumId: activeCurriculumId,
      sectionKey: 'text_and_worksheet',
      lessonNo: activeLessonNo,
    })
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
  }, [activeCurriculumId, activeCurriculum?.topic, activeLessonNo, isSampleMode, selectedClass, toast, handleStudioHubAction])

  const openGameOverlay = useCallback(() => {
    if (!activeCurriculumId || isSampleMode) {
      toast({
        title: 'Hãy tạo giáo trình của riêng bạn trước',
        description: 'Tạo giáo trình riêng để tự động tạo câu hỏi và tổ chức trò chơi trực tiếp trên lớp.',
      })
      handleStudioHubAction({ kind: 'create-curriculum' })
      return
    }
    if (selectedClass && selectedClass.subjectId) {
      handleStudioHubAction({ kind: 'class-games', classOption: selectedClass })
      return
    }
    trackCurriculumSectionOpen({
      curriculumId: activeCurriculumId,
      sectionKey: 'classroom_game',
      lessonNo: activeLessonNo,
    })
    setOverlay({
      kind: 'game',
      title: 'Trò chơi trên lớp',
      subtitle: `Tiết ${activeLessonNo} — ${activeCurriculum?.topic ?? ''}`,
      url: buildOverlayUrl('/tro-choi', {
        curriculum: activeCurriculumId,
        lesson: String(activeLessonNo),
      }),
    })
  }, [activeCurriculumId, activeCurriculum?.topic, activeLessonNo, isSampleMode, selectedClass, toast, handleStudioHubAction])

  const openReviewOverlay = useCallback(() => {
    if (!activeCurriculumId || isSampleMode) {
      toast({
        title: 'Hãy tạo giáo trình của riêng bạn trước',
        description: 'Tạo giáo trình riêng để duyệt bài ôn tập tương tác và theo dõi học lực từng học sinh.',
      })
      handleStudioHubAction({ kind: 'create-curriculum' })
      return
    }
    trackCurriculumSectionOpen({
      curriculumId: activeCurriculumId,
      sectionKey: 'interactive_review',
      lessonNo: activeLessonNo,
    })
    setOverlay({
      kind: 'review',
      title: `Ôn tập tương tác · Tiết ${activeLessonNo}`,
      subtitle: activeCurriculum?.topic || 'Duyệt lộ trình vừa học vừa ôn và xem báo cáo học sinh',
      url: buildOverlayUrl('/giao-trinh/lo-trinh', {
        curriculum: activeCurriculumId,
        lesson: String(activeLessonNo),
        classId: selectedClass?.classId,
        subject: selectedClass?.subjectId,
        teacher: teacherId || undefined,
      }),
    })
  }, [activeCurriculumId, activeCurriculum?.topic, activeLessonNo, isSampleMode, selectedClass, teacherId, toast, handleStudioHubAction])

  const handleSelectClassById = useCallback(
    (classId: string) => {
      const targetId = String(classId || '').trim()
      if (!targetId) return
      const currSubject = activeCurriculum?.subjectId || ''
      const matched =
        classes.find(
          (c) => c.classId === targetId && (!currSubject || equivalentSubjectIds(c.subjectId).includes(currSubject))
        ) ?? classes.find((c) => c.classId === targetId)
      if (matched) persistSelectedClass(matched)
    },
    [activeCurriculum?.subjectId, classes, persistSelectedClass]
  )

  const handleOverlaySelectCurriculum = useCallback(
    async (payload: StudioOverlaySelectCurriculumPayload) => {
      setOverlay(null)
      setActiveCurriculumId(payload.curriculumId)
      setActiveLessonNo(payload.lessonNo)
      setLessonSwitchNonce((prev) => prev + 1)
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
            if (matchedClass) persistSelectedClass(matchedClass)
          }
        }
      } catch {
        /* ignore refresh failure — slide still loads cleanly */
      }
    },
    [persistSelectedClass]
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

  const ownCurriculaCount = useMemo(
    () => curricula.filter((c) => c.isOwn !== false).length,
    [curricula]
  )

  const topChrome = (
    <div className="relative z-[85] shrink-0">
      {/* Thanh Studio trên cùng: vừa khít 100% trên cả Mobile lẫn Desktop */}
      <div className="flex h-11 items-center justify-between gap-1.5 border-b border-slate-800 bg-slate-950 px-2 text-white sm:gap-2 sm:px-4">
        {/* Bên trái: Trang chủ + Trung tâm Lớp › Môn › Giáo trình › Tiết + Đổi tiết nhanh + Gắn dạy */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Link
            href="/"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-slate-500 hover:bg-slate-800 hover:text-white"
            title="Về trang chủ NanoAI"
          >
            <Home className="h-4 w-4" />
          </Link>

          <StudioContextPicker
            classes={classes}
            curricula={curricula}
            selectedClass={selectedClass}
            activeCurriculum={activeCurriculum}
            activeLessonNo={activeLessonNo}
            isSampleMode={isSampleMode}
            locale={locale}
            onApplySelection={handleApplyPickerSelection}
            onSelectClassOnly={persistSelectedClass}
            onTriggerAction={handleStudioHubAction}
            onOpenChange={setPickerOpen}
          />

          {/* Nút đổi tiết nhanh 1 chạm ngay bên cạnh (popover nội bộ, không phụ thuộc Radix Portal) */}
          {activeCurriculumId ? (
            <div ref={lessonMenuRef} className="relative shrink-0">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={lessonMenuOpen}
                onClick={() => setLessonMenuOpen((prev) => !prev)}
                className={cn(
                  'flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-semibold whitespace-nowrap transition sm:px-2.5',
                  lessonMenuOpen
                    ? 'border-sky-300 bg-sky-500/35 text-white'
                    : 'border-sky-400/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30'
                )}
                title="Chuyển nhanh giữa các tiết trong giáo trình"
              >
                {switchingLessonNo !== null ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-200" />
                ) : null}
                <span className="sm:hidden">
                  T{activeLessonNo}
                  {totalLessons > 1 ? `/${totalLessons}` : ''}
                </span>
                <span className="hidden sm:inline">
                  Tiết {activeLessonNo}
                  {totalLessons > 1 ? `/${totalLessons}` : ''}
                </span>
                <ChevronDown
                  className={cn('h-3.5 w-3.5 opacity-80 transition-transform', lessonMenuOpen && 'rotate-180')}
                />
              </button>

              {lessonMenuOpen ? (
                <div
                  role="listbox"
                  aria-label="Chọn tiết học"
                  className="absolute left-0 top-full z-[140] mt-1.5 min-w-[180px] overflow-hidden rounded-xl border border-slate-700/90 bg-slate-900 p-1 text-slate-100 shadow-2xl ring-1 ring-black/40"
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Chọn tiết học ({totalLessons} tiết)
                  </div>
                  {Array.from({ length: totalLessons }, (_, i) => i + 1).map((n) => {
                    const isCurrent = n === activeLessonNo
                    const isLoadingThis = switchingLessonNo === n
                    return (
                      <button
                        key={n}
                        type="button"
                        role="option"
                        aria-selected={isCurrent}
                        onClick={() => handleSelectQuickLesson(n)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition',
                          isCurrent
                            ? 'bg-sky-500/25 text-sky-100'
                            : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                        )}
                      >
                        <span>Tiết {n}</span>
                        {isLoadingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
                        ) : isCurrent ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Bên phải: Tách cửa sổ (Desktop) · + Tạo ▾ (Giáo trình/Lớp/Bài thi/Bài tập/HS) · Bản chữ · Quản lý lớp ▾ */}
        <div className="flex shrink-0 items-center gap-1.5">
          {canShowDetachButton ? (
            <button
              type="button"
              onClick={handleManualDetachWindow}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-sky-300 transition hover:border-sky-400/60 hover:bg-slate-800 hover:text-sky-200 lg:inline-flex"
              title="Tách cửa sổ giáo viên thành 1 cửa sổ độc lập để kéo tự do trên màn hình máy tính"
              aria-label="Tách cửa sổ giáo viên"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => handleStudioHubAction({ kind: 'library' })}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs font-semibold text-slate-100 whitespace-nowrap transition hover:border-violet-400/60 hover:bg-slate-800 hover:text-white sm:px-2.5"
            title="Mở nhanh kho giáo trình đã tạo để xem lại hoặc mở Slide"
          >
            <FolderOpen className="h-3.5 w-3.5 text-violet-300" />
            <span className="hidden sm:inline">Kho bài</span>
            {ownCurriculaCount > 0 ? (
              <span className="rounded-full bg-violet-500/30 px-1.5 py-0.5 text-[10px] font-bold leading-none text-violet-100">
                {ownCurriculaCount}
              </span>
            ) : null}
          </button>

          {/* Nút + Tạo mới đa năng: Tạo giáo trình, Tạo lớp, Tạo bài thi, Tạo bài tập, Thêm học sinh */}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-violet-600 px-2 text-xs font-semibold text-white whitespace-nowrap shadow-sm transition hover:bg-violet-500 sm:px-2.5"
                title="Tạo mới giáo trình, lớp học, bài thi, bài tập về nhà hoặc thêm học sinh"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="sm:hidden">Tạo</span>
                <span className="hidden sm:inline">Tạo mới</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-85" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[120] min-w-[235px]">
              <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground">
                {selectedClass
                  ? `Tạo mới cho ${selectedClass.className} · ${selectedClass.subjectLabel}`
                  : 'Tạo mới nhanh'}
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => handleStudioHubAction({ kind: 'create-curriculum', classOption: selectedClass })}
                className="text-xs font-semibold"
              >
                <Plus className="mr-2 h-3.5 w-3.5 text-violet-600" />
                <span>Tạo giáo trình bằng AI</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleStudioHubAction({ kind: 'create-class' })}
                className="text-xs font-semibold"
              >
                <GraduationCap className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                <span>Tạo lớp học mới</span>
              </DropdownMenuItem>
              {selectedClass ? (
                <DropdownMenuItem
                  onClick={() =>
                    handleStudioHubAction({
                      kind: 'class-students',
                      classId: selectedClass.classId,
                      className: selectedClass.className,
                      subjectId: selectedClass.subjectId,
                      subjectLabel: selectedClass.subjectLabel,
                    })
                  }
                  className="text-xs font-semibold"
                >
                  <UserPlus className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                  <span>Thêm học sinh vào {selectedClass.className}</span>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => handleStudioHubAction({ kind: 'create-exam', classOption: selectedClass })}
                className="text-xs font-medium"
              >
                <ClipboardList className="mr-2 h-3.5 w-3.5 text-sky-600" />
                <span>Tạo bài thi trực tuyến</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleStudioHubAction({ kind: 'create-homework', classOption: selectedClass })}
                className="text-xs font-medium"
              >
                <NotebookPen className="mr-2 h-3.5 w-3.5 text-amber-600" />
                <span>Tạo bài tập về nhà</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={openWorksheetOverlay}
            className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition hover:bg-slate-800 hover:text-white xl:inline-flex"
            title="Xem giáo trình bản chữ, chỉnh sửa và tạo phiếu bài tập"
          >
            <FileText className="h-3.5 w-3.5 text-violet-300" />
            <span>Bản chữ & Phiếu BT</span>
          </button>

          {/* Menu Quản lý lớp & đầy đủ các mục của lớp / môn */}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs font-semibold text-slate-100 whitespace-nowrap transition hover:bg-slate-800 hover:text-white sm:px-2.5"
                title="Mở đầy đủ các mục của lớp, việc cần làm, học sinh, đề thi, bài tập, sổ điểm"
                aria-label="Quản lý lớp và tiện ích"
              >
                <MoreHorizontal className="h-4 w-4 text-sky-300 sm:hidden" />
                <LayoutGrid className="hidden h-3.5 w-3.5 text-emerald-300 sm:inline" />
                <span className="hidden sm:inline">
                  {selectedClass ? `Lớp ${selectedClass.className}` : 'Lớp & Mục'}
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 opacity-75 sm:inline" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[120] min-w-[250px] max-h-[80dvh] overflow-y-auto">
              {selectedClass ? (
                <>
                  <DropdownMenuLabel className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    Lớp {selectedClass.className} · {selectedClass.subjectLabel}
                    {typeof selectedClass.studentCount === 'number'
                      ? ` (${selectedClass.studentCount} HS)`
                      : ''}
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => handleStudioHubAction({ kind: 'class-subject-hub', classOption: selectedClass })}
                    className="text-xs font-semibold"
                  >
                    <BellRing className="mr-2 h-3.5 w-3.5 text-orange-600" />
                    <span>Việc cần làm & Môn {selectedClass.subjectLabel}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      handleStudioHubAction({
                        kind: 'class-students',
                        classId: selectedClass.classId,
                        className: selectedClass.className,
                        subjectId: selectedClass.subjectId,
                        subjectLabel: selectedClass.subjectLabel,
                      })
                    }
                    className="text-xs font-medium"
                  >
                    <UserPlus className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                    <span>Học sinh & Thêm học sinh</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleStudioHubAction({ kind: 'class-review', classOption: selectedClass })}
                    className="text-xs font-medium"
                  >
                    <BookOpenCheck className="mr-2 h-3.5 w-3.5 text-sky-600" />
                    <span>Ôn bài & Báo cáo học lực</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleStudioHubAction({ kind: 'class-games', classOption: selectedClass })}
                    className="text-xs font-medium"
                  >
                    <Gamepad2 className="mr-2 h-3.5 w-3.5 text-rose-600" />
                    <span>Trò chơi trên lớp</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleStudioHubAction({ kind: 'class-exams', classOption: selectedClass })}
                    className="text-xs font-medium"
                  >
                    <ClipboardList className="mr-2 h-3.5 w-3.5 text-indigo-600" />
                    <span>Đề thi trong lớp</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleStudioHubAction({ kind: 'class-homework', classOption: selectedClass })}
                    className="text-xs font-medium"
                  >
                    <NotebookPen className="mr-2 h-3.5 w-3.5 text-amber-600" />
                    <span>Bài tập về nhà của lớp</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleStudioHubAction({ kind: 'class-grades', classOption: selectedClass })}
                    className="text-xs font-medium"
                  >
                    <Table2 className="mr-2 h-3.5 w-3.5 text-teal-600" />
                    <span>Sổ điểm học sinh</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              ) : null}

              <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground">
                Giáo trình & Hệ thống lớp
              </DropdownMenuLabel>
              <DropdownMenuItem onClick={openWorksheetOverlay} className="text-xs font-medium xl:hidden">
                <FileText className="mr-2 h-3.5 w-3.5 text-violet-600" />
                <span>Bản chữ & Phiếu bài tập</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleStudioHubAction({ kind: 'library' })}
                className="text-xs font-medium"
              >
                <FolderOpen className="mr-2 h-3.5 w-3.5 text-violet-600" />
                <span>Kho giáo trình của tôi</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleStudioHubAction({ kind: 'classes-list' })}
                className="text-xs font-medium"
              >
                <Users className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                <span>Tất cả lớp học của tôi</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleStudioHubAction({ kind: 'create-class' })}
                className="text-xs font-medium"
              >
                <Plus className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                <span>Tạo lớp học mới</span>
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
            onClick={() => handleStudioHubAction({ kind: 'create-curriculum' })}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Soạn giáo trình đầu tiên (Miễn phí)</span>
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
          onClick={() => handleStudioHubAction({ kind: 'create-curriculum' })}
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
    lessonSwitchNonce,
    isSampleMode,
    keyboardPaused: Boolean(overlay) || pickerOpen || lessonMenuOpen,
    onSwitchingLessonChange: setSwitchingLessonNo,
    onSelectClassById: handleSelectClassById,
    onOpenGame: openGameOverlay,
    onOpenReview: openReviewOverlay,
    onSyncCurriculumMeta: handleSyncCurriculumMeta,
    emptyFallback,
  }

  if (handedOffToDetachedWindow) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 px-6 text-center text-white">
        <div className="w-full max-w-md space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40">
            <ExternalLink className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-white">Slide giáo trình đã mở ở cửa sổ độc lập</h1>
            <p className="text-xs leading-relaxed text-slate-300">
              Bạn có thể kéo cửa sổ Slide đó tự do trên màn hình máy tính hoặc kéo sang màn hình phụ / Tivi.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                const w = detachedWinRef.current
                if (w && !w.closed) {
                  try {
                    w.focus()
                    return
                  } catch {
                    /* reopen below */
                  }
                }
                handleManualDetachWindow()
              }}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white transition hover:bg-violet-500"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Đưa cửa sổ Slide lên trước</span>
            </button>
            <button
              type="button"
              onClick={() => setHandedOffToDetachedWindow(false)}
              className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-slate-700 bg-slate-800 px-4 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              Mở ngay trong tab này
            </button>
            <Link
              href="/"
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-slate-400 transition hover:text-white"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Về trang chủ NanoAI</span>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <GiaoVienCurriculumPage studioProps={studioProps} />
      <TeachingStudioOverlay
        open={Boolean(overlay)}
        title={overlay?.title ?? ''}
        subtitle={overlay?.subtitle}
        url={overlay?.url ?? ''}
        onClose={handleCloseOverlay}
        onSelectCurriculum={(payload) => void handleOverlaySelectCurriculum(payload)}
      />
    </>
  )
}
