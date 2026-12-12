'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  FolderOpen,
  Home,
  LayoutGrid,
  Loader2,
  MoreHorizontal,
  NotebookPen,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { equivalentSubjectIds } from '@/lib/lop/class-subject'
import { attachLessonToClass } from '@/app/lop/class-lesson-actions'
import type {
  StudioBootstrapPayload,
  StudioClassOption,
  StudioCurriculumOption,
} from '@/lib/db/teaching-studio-pg'
import { studioCurriculumMatchesClass } from '../lib/studio-context-helpers'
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

  const [activeMetaOverride, setActiveMetaOverride] = useState<{
    curriculumId: string
    numLessons: number
    topic: string
    subjectId: string
    gradeLevelId: string
  } | null>(null)

  const [pickerOpen, setPickerOpen] = useState(false)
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
    },
    [persistSelectedClass]
  )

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

  const currentAttachKey =
    selectedClass && activeCurriculumId ? `${selectedClass.classId}:${activeCurriculumId}:${activeLessonNo}` : ''
  const isCurrentAttached = Boolean(currentAttachKey && attachedKeys[currentAttachKey])
  const canQuickAttach = Boolean(
    selectedClass &&
      activeCurriculum &&
      !isSampleMode &&
      studioCurriculumMatchesClass(activeCurriculum, selectedClass)
  )

  const topChrome = (
    <div className="relative z-[85] shrink-0">
      {/* Thanh Studio trên cùng: vừa khít 100% trên cả Mobile lẫn Desktop (không cần vuốt ngang) */}
      <div className="flex h-11 items-center justify-between gap-1.5 border-b border-slate-800 bg-slate-950 px-2 text-white sm:gap-2 sm:px-4">
        {/* Bên trái: Trang chủ + 1 Bộ chọn cuốn chiếu (Lớp › Môn › Giáo trình › Tiết) + Nút đổi tiết nhanh */}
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
            onOpenCreate={openCreateOverlay}
            onOpenLibrary={openLibraryOverlay}
            onOpenClasses={() =>
              setOverlay({
                kind: 'classes',
                title: 'Lớp học của tôi',
                subtitle: 'Tạo lớp mới, nhập sĩ số và theo dõi học lực',
                url: buildOverlayUrl('/lop', {}),
              })
            }
            onOpenChange={setPickerOpen}
          />

          {/* Nút đổi tiết nhanh 1 chạm ngay bên cạnh (khi đang giảng Tiết 1 <-> Tiết 2) */}
          {activeCurriculumId ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2 text-xs font-semibold text-sky-100 whitespace-nowrap transition hover:bg-sky-500/30 sm:px-2.5"
                  title="Chuyển nhanh giữa các tiết trong giáo trình"
                >
                  <span className="sm:hidden">
                    T{activeLessonNo}
                    {totalLessons > 1 ? `/${totalLessons}` : ''}
                  </span>
                  <span className="hidden sm:inline">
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

          {/* Nút Gắn dạy lớp (hiện trực tiếp trên màn Desktop lớn; trên Mobile/Tablet nằm gọn trong menu ⋯) */}
          {canQuickAttach ? (
            <button
              type="button"
              disabled={attachingClass || isCurrentAttached}
              onClick={() => void handleQuickAttachLesson()}
              className={cn(
                'hidden h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition lg:inline-flex',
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

        {/* Bên phải: + Tạo · Bản chữ & Phiếu BT (Desktop) · Tiện ích / ⋯ */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => openCreateOverlay()}
            className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-violet-600 px-2 text-xs font-semibold text-white whitespace-nowrap shadow-sm transition hover:bg-violet-500 sm:px-2.5"
            title="Tạo giáo trình mới bằng AI"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="sm:hidden">Tạo</span>
            <span className="hidden sm:inline">Tạo giáo trình</span>
          </button>

          <button
            type="button"
            onClick={openWorksheetOverlay}
            className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition hover:bg-slate-800 hover:text-white lg:inline-flex"
            title="Xem giáo trình bản chữ, chỉnh sửa và tạo phiếu bài tập"
          >
            <FileText className="h-3.5 w-3.5 text-violet-300" />
            <span>Bản chữ & Phiếu BT</span>
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs font-medium text-slate-200 whitespace-nowrap transition hover:bg-slate-800 hover:text-white sm:px-2.5"
                title="Mở thêm tiện ích giảng dạy"
                aria-label="Mở thêm tiện ích"
              >
                <MoreHorizontal className="h-4 w-4 text-sky-300 sm:hidden" />
                <LayoutGrid className="hidden h-3.5 w-3.5 text-sky-300 sm:inline" />
                <span className="hidden sm:inline">Tiện ích</span>
                <ChevronDown className="hidden h-3.5 w-3.5 opacity-75 sm:inline" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[120] min-w-[230px]">
              {canQuickAttach ? (
                <>
                  <DropdownMenuItem
                    disabled={attachingClass || isCurrentAttached}
                    onClick={() => void handleQuickAttachLesson()}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 lg:hidden"
                  >
                    <Check className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                    <span>
                      {isCurrentAttached
                        ? `Đã gắn Tiết ${activeLessonNo} cho ${selectedClass?.className}`
                        : `Gắn dạy Tiết ${activeLessonNo} cho ${selectedClass?.className}`}
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="lg:hidden" />
                </>
              ) : null}
              <DropdownMenuItem onClick={openWorksheetOverlay} className="text-xs font-medium lg:hidden">
                <FileText className="mr-2 h-3.5 w-3.5 text-violet-600" />
                <span>Bản chữ & Phiếu bài tập</span>
              </DropdownMenuItem>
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
    keyboardPaused: Boolean(overlay) || pickerOpen,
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
