'use client'

import React from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, X, Printer, BarChart2, Play, Pause, Settings2, Timer, RotateCcw, Presentation, Monitor, MonitorPlay, Link2, Smartphone, Tv, Gamepad2, BookOpen } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

/** Các mốc thời gian đồng hồ cát (giây) – dùng hằng để tránh lỗi .map trong JSX */
const SANDS_SECONDS = [60, 180, 300, 600] as const

/** Layout chuẩn – mobile: wrap, desktop: flex-nowrap. Desktop giữ nguyên. */
const SHARED_LAYOUT = {
  container: 'flex items-center justify-between pl-3 md:pl-6 landscape:pl-6 pr-6 md:pr-6 landscape:pr-6 py-2 md:py-3 landscape:py-3 gap-2 md:gap-4 landscape:gap-4 flex-wrap md:flex-nowrap landscape:flex-nowrap',
  leftIndex: 'text-sm font-medium tabular-nums min-w-[3rem] shrink-0',
  rightGroup: 'flex items-center justify-end gap-2 flex-wrap md:flex-nowrap shrink min-w-0',
  /** Đồng hồ giáo viên – khung cố định */
  teacherTimer: 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg shrink-0',
  /** Nút Chèn – kích thước cố định */
  btnInsert: 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 h-9',
  /** Nút Tự chạy */
  btnAutoPlay: 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 h-9',
  /** Select interval */
  selectInterval: 'w-[72px] h-9 shrink-0',
  /** Khung đồng hồ cát */
  sandTimer: 'flex items-center gap-1.5 border rounded-lg px-2 py-1 shrink-0 flex-wrap md:flex-nowrap',
  /** Nút prev/next */
  btnNav: 'p-2 rounded-lg shrink-0 h-9 w-9 flex items-center justify-center',
  /** Nút icon (Print, Close, Xem học sinh) */
  btnIcon: 'p-2 rounded-lg shrink-0 h-9 w-9 flex items-center justify-center',
} as const

export type PresentationControlBarVariant = 'student' | 'teacher'

export interface PresentationControlBarProps {
  variant: PresentationControlBarVariant
  tr: (vi: string, en: string, zh: string, ja: string, ko: string) => string
  /** Slide index hiện tại */
  currentIndex: number
  totalSlides: number
  /** Đồng hồ giáo viên */
  teacherTimerSeconds: number
  teacherTimerRunning: boolean
  onTeacherTimerStart?: () => void
  onTeacherTimerStop?: () => void
  onTeacherTimerReset?: () => void
  /** Student: chỉ hiển thị (nhận từ giáo viên). Teacher: có nút bấm */
  teacherTimerInteractive?: boolean
  /** Chèn – chỉ hiện khi curriculumId */
  curriculumId?: string | null
  onInsertClick?: () => void
  /** Tự chạy */
  autoPlay: boolean
  onAutoPlayToggle: () => void
  autoPlayIntervalMs: number
  onAutoPlayIntervalChange: (ms: number) => void
  /** Đồng hồ cát – student: interactive, teacher: gửi lệnh */
  sandTimerSeconds: number
  sandTimerRunning: boolean
  onSandTimerStart?: (seconds: number) => void
  onSandTimerToggle?: () => void
  onSandTimerReset?: () => void
  /** Navigation */
  onPrev: () => void
  onNext: () => void
  /** Khi slide có nhiều đoạn: nút tắt theo nhịp đoạn, không chỉ theo số slide. */
  prevDisabled?: boolean
  nextDisabled?: boolean
  /** Student: Print, Close, Share (link + QR). Teacher: 1/3 mode, Xem học sinh */
  onPrint?: () => void
  onClose?: () => void
  onShareClick?: () => void
  /** Nút mở nhanh giao diện giáo viên (ở cửa sổ học sinh) */
  onOpenTeacherView?: () => void
  /** Khi true: nút Chia sẻ vẫn click được dù parent có pointer-events-none (chế độ slide-interaction) */
  shareButtonClickableWhenParentDisabled?: boolean
  onOpenStudentView?: () => void
  /** Giáo viên: chia sẻ màn hình cho học sinh xem */
  onScreenShareStart?: () => void
  onScreenShareStop?: () => void
  isScreenSharing?: boolean
  /** Học sinh: chia sẻ màn hình livestream – bấm ra link + QR cho người khác quét xem */
  onScreenShareLiveClick?: () => void
  /** Học sinh: dừng chia sẻ màn hình livestream (nút thay thế khi đang chia sẻ) */
  onScreenShareLiveStop?: () => void
  isScreenShareLiveActive?: boolean
  /** Highlight control từ chuột ảo (mirror mode) */
  highlightedControl?: string | null
  /** Ẩn riêng từng control cho các biến thể đặc biệt */
  hideTeacherTimer?: boolean
  hideInsert?: boolean
  /** Ẩn số slide (dùng khi hiển thị ở header) */
  hideIndex?: boolean
  /** Ẩn nút Xem như học sinh (chuyển xuống hàng dưới). */
  hideTeacherLeftButtons?: boolean
  /** Ẩn toàn bộ (print) */
  printHidden?: boolean
  /** Học sinh, cửa sổ dưới 768px: một hàng cuộn ngang. Desktop không bật. */
  phoneStudent?: boolean
  /** Giáo viên, cửa sổ dưới 768px: một hàng cuộn ngang. Desktop không bật. */
  phoneTeacher?: boolean
  /** MacBook: thanh điều khiển cuộn ngang khi không đủ chỗ. Windows không truyền prop này. */
  appleMacBar?: boolean
  /** Điện thoại đã có hàng Trước/Tiếp dưới cùng. Không lặp mũi tên trên thanh này. Desktop không truyền. */
  hideSlideNav?: boolean
  /** Giáo viên, chỉ khi giao diện học sinh đã mở xong: hiện mã QR điều khiển từ điện thoại. */
  onPhoneControl?: () => void
  /** Học sinh: nút điện thoại đứng sát bên trái nút Giao diện giáo viên. */
  phoneControlLeading?: boolean
  /** Chia sẻ đúng cửa sổ học sinh lên tivi hoặc máy chiếu. */
  onShareStudentDisplay?: () => void
  /** Giáo viên: mở nhanh Trò chơi trên lớp cho tiết đang mở. */
  onOpenClassroomGame?: () => void
  /** Giáo viên: mở nhanh trang Ôn tập tương tác cho tiết đang mở. */
  onOpenLessonReview?: () => void
  /** Cụm nút đặt sát bên trái thanh điều khiển (VD: Giáo trình của tôi, Chuyển tiết). */
  leftSlot?: React.ReactNode
  /** Bật thanh điều khiển gọn (chỉ dùng cho giao diện giáo viên desktop) — gom Lên tivi/HS/Trình chiếu, Hẹn giờ, Hoạt động và số slide. */
  compactTeacherBar?: boolean
  /** Cửa sổ học sinh đang chiếu trên tivi/máy chiếu (hiển thị chấm trạng thái trực quan). */
  isStudentCastActive?: boolean
  /** Cửa sổ học sinh đang mở sẵn (đổi nhãn Mở / Xem lại cửa sổ HS trong menu phụ). */
  isStudentWindowOpen?: boolean
  /** Bật / tắt toàn màn hình trình chiếu trên cửa sổ học sinh (dùng trong menu phụ của nút Lên tivi). */
  onProjectStudent?: () => void
  /** Cụm tiện ích phụ đặt gọn trên thanh điều khiển gọn (VD: Song ngữ VI·EN). */
  extraToolsSlot?: React.ReactNode
  /** Hiển thị số slide `1/10` xen giữa hai nút Trước / Tiếp (dùng cùng `compactTeacherBar`). */
  showInlineSlideIndex?: boolean
}

export function PresentationControlBar({
  variant,
  tr,
  currentIndex,
  totalSlides,
  teacherTimerSeconds,
  teacherTimerRunning,
  onTeacherTimerStart,
  onTeacherTimerStop,
  onTeacherTimerReset,
  teacherTimerInteractive = false,
  curriculumId,
  onInsertClick,
  autoPlay,
  onAutoPlayToggle,
  autoPlayIntervalMs,
  onAutoPlayIntervalChange,
  sandTimerSeconds,
  sandTimerRunning,
  onSandTimerStart,
  onSandTimerToggle,
  onSandTimerReset,
  onPrev,
  onNext,
  prevDisabled,
  nextDisabled,
  onPrint,
  onClose,
  onShareClick,
  onOpenTeacherView,
  shareButtonClickableWhenParentDisabled = false,
  onOpenStudentView,
  onScreenShareStart,
  onScreenShareStop,
  isScreenSharing = false,
  onScreenShareLiveClick,
  onScreenShareLiveStop,
  isScreenShareLiveActive = false,
  highlightedControl,
  hideTeacherTimer = false,
  hideInsert = false,
  hideIndex = false,
  hideTeacherLeftButtons = false,
  printHidden = false,
  phoneStudent = false,
  phoneTeacher = false,
  appleMacBar = false,
  hideSlideNav = false,
  onPhoneControl,
  phoneControlLeading = false,
  onShareStudentDisplay,
  onOpenClassroomGame,
  onOpenLessonReview,
  leftSlot,
  compactTeacherBar = false,
  isStudentCastActive = false,
  isStudentWindowOpen = false,
  onProjectStudent,
  extraToolsSlot,
  showInlineSlideIndex = false,
}: PresentationControlBarProps) {
  const [castMenuOpen, setCastMenuOpen] = React.useState(false)
  const [sandMenuOpen, setSandMenuOpen] = React.useState(false)
  const [activitiesMenuOpen, setActivitiesMenuOpen] = React.useState(false)
  const isStudent = variant === 'student'
  const isTeacher = variant === 'teacher'
  const useCompactTeacherBar = isTeacher && compactTeacherBar && !phoneTeacher

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const studentTheme = {
    text: 'text-white/90',
    index: 'text-white/90',
    teacherTimerBg: 'bg-emerald-500/15 border-emerald-400/30',
    teacherTimerText: 'text-emerald-400/90 text-emerald-300',
    btnBase: 'text-white hover:bg-white/20 border-white/30',
    btnActive: 'bg-white/20 border-white/50',
    btnInactive: 'bg-slate-600/50 border-slate-500/50 text-slate-200 hover:bg-slate-600/70',
    sandTimerBorder: 'border-amber-400/50',
    sandTimerText: 'text-amber-400 text-slate-200',
    sandTimerBg: 'hover:bg-amber-500/30',
    navBtn: 'bg-slate-700/80 hover:bg-slate-600 text-white',
  }

  const teacherTheme = {
    text: 'text-slate-300',
    index: 'text-slate-300',
    teacherTimerBg: 'bg-emerald-500/15 border-emerald-400/30',
    teacherTimerText: 'text-emerald-400/90 text-emerald-300',
    btnBase: 'text-slate-200 hover:bg-slate-600/70',
    btnActive: 'bg-white/20 border-white/50 text-white',
    btnInactive: 'bg-slate-600/50 border-slate-500/50 text-slate-200 hover:bg-slate-600/70',
    sandTimerBorder: 'border-amber-400/50',
    sandTimerText: 'text-amber-400 text-slate-200',
    sandTimerBg: 'hover:bg-amber-500/30',
    navBtn: 'bg-slate-700/80 hover:bg-slate-600 text-slate-200',
  }

  const theme = isStudent ? studentTheme : teacherTheme
  const highlightClass = (control: string) =>
    highlightedControl === control ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-950 scale-[0.96] brightness-125' : ''
  const press = (id: string) => highlightClass(id)
  const isRealTeacherBar = isTeacher && teacherTimerInteractive
  // Student view: prioritize keeping right controls visible on narrow widths.
  const prioritizeRightControls = hideIndex || isStudent
  const showLeadingPhone = !!onPhoneControl && phoneControlLeading
  const phoneButton = onPhoneControl ? (
    <button
      type="button"
      data-control="dieu-khien-dt"
      onClick={onPhoneControl}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 text-xs font-medium text-sky-100 hover:bg-sky-500/30"
      title={tr(
        'Quét mã để điều khiển slide từ điện thoại. Điện thoại đăng nhập đúng tài khoản giáo viên.',
        'Show a QR code. The phone signs in as this teacher and controls the student screen.',
        '显示二维码。手机以该教师账号登录并控制学生画面。',
        'QRを表示。スマホがこの教師アカウントでログインし、生徒画面を操作します。',
        'QR을 표시합니다. 휴대폰이 이 교사 계정으로 로그인하고 학생 화면을 조작합니다.'
      )}
    >
      <Smartphone className="h-4 w-4 shrink-0" />
      {phoneStudent ? null : tr('Điều khiển ĐT', 'Phone remote', '手机操控', 'スマホ操作', '폰 조작')}
    </button>
  ) : null

  if (printHidden) return null

  if (useCompactTeacherBar) {
    const hasCastActions = Boolean(onShareStudentDisplay || onOpenStudentView || onProjectStudent)
    const primaryCastAction = onShareStudentDisplay ?? onProjectStudent ?? onOpenStudentView
    const hasBothActivities = Boolean(onOpenClassroomGame && onOpenLessonReview)
    const sandHighlighted =
      highlightedControl === 'đồng-hồ-cát' ||
      highlightedControl === 'ctrl-sand' ||
      Boolean(highlightedControl?.startsWith('ctrl-sand-'))

    return (
      <div
        className={cn(
          'flex items-center justify-between gap-2 px-3 py-1.5 md:px-4 w-max min-w-full flex-nowrap',
          theme.text,
          appleMacBar && 'overflow-x-auto overflow-y-hidden [scrollbar-width:thin]',
          shareButtonClickableWhenParentDisabled && 'pointer-events-auto'
        )}
      >
        {leftSlot ? (
          <div className="flex items-center gap-1.5 shrink-0">{leftSlot}</div>
        ) : (
          <div className="shrink-0" />
        )}

        <div className="ml-auto flex items-center gap-2 shrink-0 flex-nowrap">
          {/* 0. Điều khiển cửa sổ học sinh qua điện thoại (QR) — đặt ngay bên trái Lên tivi */}
          {onPhoneControl ? (
            <button
              type="button"
              data-teacher-chrome
              data-control="dieu-khien-dt"
              onClick={onPhoneControl}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 text-xs font-medium text-sky-100 whitespace-nowrap transition-colors hover:bg-sky-500/30"
              title={tr(
                'Quét mã QR để điều khiển cửa sổ học sinh từ điện thoại. Điện thoại đăng nhập đúng tài khoản giáo viên.',
                'Show a QR code. The phone signs in as this teacher and controls the student screen.',
                '显示二维码。手机以该教师账号登录并控制学生画面。',
                'QRを表示。スマホがこの教師アカウントでログインし、生徒画面を操作します。',
                'QR을 표시합니다. 휴대폰이 이 교사 계정으로 로그인하고 학생 화면을 조작합니다.'
              )}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>{tr('Điều khiển ĐT', 'Phone remote', '手机操控', 'スマホ操作', '폰 조작')}</span>
            </button>
          ) : null}

          {/* 1. Nút hành động chính duy nhất: Lên tivi | ▾ (gộp Lên tivi + Cửa sổ HS + Trình chiếu HS) */}
          {hasCastActions ? (
            <div data-teacher-chrome className="inline-flex h-8 shrink-0 items-stretch overflow-hidden rounded-lg border border-violet-300/60 bg-violet-600 shadow-sm">
              <button
                type="button"
                data-control="len-tivi"
                onClick={() => primaryCastAction?.()}
                className="inline-flex h-full items-center gap-1.5 px-2.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-violet-500"
                title={tr(
                  'Đưa cửa sổ học sinh lên tivi / máy chiếu và tự bật toàn màn hình trình chiếu.',
                  'Put the student window on a TV or projector and start fullscreen presentation.',
                  '把学生窗口投到电视或投影仪并自动全屏放映。',
                  '生徒ウィンドウをテレビ/プロジェクターに出して全画面投影を開始します。',
                  '학생 창을 TV나 프로젝터로 보내고 전체 화면 발표를 시작합니다.'
                )}
              >
                <Tv className="h-3.5 w-3.5 shrink-0" />
                {isStudentCastActive ? (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-300 shadow-[0_0_6px_rgba(110,231,183,0.9)]"
                    aria-hidden="true"
                  />
                ) : null}
                <span>
                  {isStudentCastActive
                    ? tr('Đang chiếu TV', 'Live on TV', '电视放映中', 'テレビ投影中', 'TV 투영 중')
                    : tr('Lên tivi', 'Cast to TV', '投到电视', 'テレビへ', 'TV로')}
                </span>
              </button>
              <Popover open={castMenuOpen} onOpenChange={setCastMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    data-control="len-tivi-menu"
                    className="inline-flex h-full w-7 items-center justify-center border-l border-violet-300/40 text-violet-100 transition-colors hover:bg-violet-500"
                    title={tr(
                      'Tùy chọn cửa sổ học sinh & trình chiếu',
                      'Student window & presentation options',
                      '学生窗口与放映选项',
                      '生徒ウィンドウ・投影オプション',
                      '학생 창 및 발표 옵션'
                    )}
                    aria-label={tr('Tùy chọn trình chiếu học sinh', 'Student presentation options', '学生放映选项', '生徒投影オプション', '학생 발표 옵션')}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  sideOffset={6}
                  data-teacher-chrome
                  className="z-[120] w-72 rounded-xl border border-slate-700 bg-slate-900 p-1.5 text-slate-100 shadow-2xl"
                >
                  <div className="flex flex-col gap-0.5">
                    {onShareStudentDisplay ? (
                      <button
                        type="button"
                        data-control="len-tivi"
                        onClick={() => {
                          setCastMenuOpen(false)
                          onShareStudentDisplay()
                        }}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-violet-500/20"
                      >
                        <Tv className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-white">
                            {tr('Đưa cửa sổ HS lên tivi (Toàn màn hình)', 'Student window to TV (Fullscreen)', '投学生窗口到电视（全屏）', '生徒画面をテレビへ（全画面）', '학생 창을 TV로 (전체 화면)')}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {tr('Tự đẩy sang màn hình 2 và bật trình chiếu', 'Move to 2nd display and enter fullscreen', '自动移至第二屏并全屏', '第2画面へ移動して全画面表示', '보조 모니터로 이동 후 전체 화면')}
                          </span>
                        </span>
                      </button>
                    ) : null}
                    {onOpenStudentView ? (
                      <button
                        type="button"
                        data-control="xem-học-sinh"
                        onClick={() => {
                          setCastMenuOpen(false)
                          onOpenStudentView()
                        }}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-800"
                      >
                        <Presentation className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-100">
                            {isStudentWindowOpen
                              ? tr('Xem lại cửa sổ học sinh', 'Focus student window', '切回学生窗口', '生徒ウィンドウを表示', '열린 학생 창 보기')
                              : tr('Mở cửa sổ HS (không toàn màn hình)', 'Open student window', '打开学生窗口', '生徒ウィンドウを開く', '학생 창 열기')}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {tr('Tiện khi dạy online hoặc xem thử trên 1 màn', 'Great for online class or single-screen preview', '适合网课或单屏预览', 'オンライン授業や単一画面確認に便利', '온라인 수업이나 단일 화면 확인용')}
                          </span>
                        </span>
                      </button>
                    ) : null}
                    {onProjectStudent ? (
                      <button
                        type="button"
                        data-control="trinh-chieu-hs"
                        onClick={() => {
                          setCastMenuOpen(false)
                          onProjectStudent()
                        }}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-800"
                      >
                        <MonitorPlay className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-100">
                            {tr('Bật / Tắt toàn màn hình cửa sổ HS', 'Toggle student fullscreen', '切换学生窗口全屏', '生徒画面の全画面切替', '학생 창 전체 화면 전환')}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {tr('Dùng được cả khi chỉ có 1 màn hình', 'Works even with a single screen', '单屏也能全屏放映', '1画面のみでも利用可能', '단일 화면에서도 사용 가능')}
                          </span>
                        </span>
                      </button>
                    ) : null}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          ) : null}

          <div className="h-5 w-px shrink-0 bg-slate-700/80" aria-hidden="true" />

          {/* 2. Đồng hồ giảng dạy — giữ nguyên data-pointer-sync-id để đồng bộ chuột ảo */}
          {!hideTeacherTimer ? (
            <div
              data-control="teacher-timer"
              className={cn('flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs', theme.teacherTimerBg, highlightClass('teacher-timer'))}
              title={tr('Bấm giờ giảng dạy', 'Teaching timer', '教学计时', '授業タイマー', '수업 타이머')}
            >
              <Timer className={cn('h-3.5 w-3.5 shrink-0', theme.teacherTimerText)} />
              <span className={cn('font-mono font-semibold min-w-[2.4rem] tabular-nums', theme.teacherTimerText)}>{formatTimer(teacherTimerSeconds)}</span>
              {teacherTimerInteractive ? (
                <>
                  <button
                    type="button"
                    data-pointer-sync-id="ctrl-teacher-timer-play"
                    onClick={teacherTimerRunning ? onTeacherTimerStop : onTeacherTimerStart}
                    className={cn('rounded p-1', theme.sandTimerBg, theme.teacherTimerText, press('ctrl-teacher-timer-play'))}
                    title={teacherTimerRunning ? tr('Tạm dừng', 'Pause', '暂停', '一時停止', '일시정지') : tr('Bắt đầu', 'Start', '开始', '開始', '시작')}
                  >
                    {teacherTimerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    data-pointer-sync-id="ctrl-teacher-timer-reset"
                    onClick={onTeacherTimerReset}
                    className={cn('rounded p-1', theme.sandTimerBg, theme.teacherTimerText, press('ctrl-teacher-timer-reset'))}
                    title={tr('Đặt lại', 'Reset', '重置', 'リセット', '초기화')}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : null}
            </div>
          ) : null}

          {/* 3. Đồng hồ cát gọn (Popover giữ nguyên data-pointer-sync-id="ctrl-sand" và "ctrl-sand-60/180/300/600") */}
          <Popover open={sandMenuOpen} onOpenChange={setSandMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-control="đồng-hồ-cát"
                data-pointer-sync-id="ctrl-sand"
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
                  'border-amber-400/45 bg-slate-800/75 text-amber-200 hover:bg-amber-500/20',
                  sandHighlighted && 'ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-950 brightness-125'
                )}
                title={tr('Đồng hồ đếm ngược trên màn học sinh', 'Countdown timer on student screen', '学生屏幕倒计时', '生徒画面カウントダウン', '학생 화면 카운트다운')}
              >
                <Timer className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>{tr('Hẹn giờ', 'Timer', '倒计时', 'タイマー', '타이머')}</span>
                <ChevronDown className="h-3 w-3 opacity-75" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="center"
              sideOffset={6}
              className="z-[120] w-56 rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-100 shadow-2xl"
            >
              <p className="mb-1.5 px-1 text-[11px] font-medium text-slate-400">
                {tr('Bắt đầu đếm ngược trên màn HS', 'Start countdown on student screen', '在学生屏幕开始倒计时', '生徒画面でカウント開始', '학생 화면 카운트다운 시작')}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {SANDS_SECONDS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    data-pointer-sync-id={`ctrl-sand-${sec}`}
                    onClick={() => {
                      onSandTimerStart?.(sec)
                      setSandMenuOpen(false)
                    }}
                    className={cn(
                      'flex h-8 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/30',
                      press(`ctrl-sand-${sec}`)
                    )}
                    title={tr('Bấm để bắt đầu', 'Click to start', '点击开始', 'クリックで開始', '클릭하여 시작')}
                  >
                    {sec / 60}{tr('ph', 'm', '分', '分', '분')}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* 4. Cụm Tự chạy + 5s dính liền thành 1 pill (giữ nguyên ctrl-auto-play & ctrl-auto-interval luôn mounted) */}
          <div className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-lg border border-slate-600/80 bg-slate-800/75">
            <button
              data-control="tự-chạy"
              data-pointer-sync-id="ctrl-auto-play"
              type="button"
              onClick={onAutoPlayToggle}
              className={cn(
                'inline-flex h-full items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
                autoPlay ? 'bg-white/20 text-white' : 'text-slate-200 hover:bg-slate-700/70',
                highlightClass('tự-chạy'),
                press('ctrl-auto-play')
              )}
              title={tr('Tự chạy slide', 'Auto-play slides', '自动播放', '自動再生', '자동 재생')}
            >
              {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{autoPlay ? tr('Dừng', 'Stop', '停止', '停止', '중지') : tr('Tự chạy', 'Auto', '自动', '自動', '자동')}</span>
            </button>
            <Select value={String(autoPlayIntervalMs)} onValueChange={(v) => onAutoPlayIntervalChange(Number(v))}>
              <SelectTrigger
                data-control="tự-chạy-interval"
                data-pointer-sync-id="ctrl-auto-interval"
                className={cn(
                  'h-full w-[54px] shrink-0 rounded-none border-0 border-l border-slate-600/80 bg-transparent px-1.5 text-xs text-slate-300 hover:bg-slate-700/70 focus:ring-0',
                  highlightClass('tự-chạy-interval'),
                  press('ctrl-auto-interval')
                )}
                title={tr('Thời gian mỗi slide', 'Time per slide', '每页时间', '各スライドの時間', '슬라이드당 시간')}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[120]">
                {[3000, 5000, 7000, 10000, 15000].map((ms) => (
                  <SelectItem key={ms} value={String(ms)}>{ms / 1000}s</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {(onOpenClassroomGame || onOpenLessonReview || extraToolsSlot) ? (
            <div className="h-5 w-px shrink-0 bg-slate-700/80" aria-hidden="true" />
          ) : null}

          {/* 5. Hoạt động lớp (Trò chơi + Ôn tập) — tông trung tính để không tranh mắt nút Lên tivi */}
          {hasBothActivities ? (
            <Popover open={activitiesMenuOpen} onOpenChange={setActivitiesMenuOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-teacher-chrome
                  data-control="hoat-dong-lop"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-600/80 bg-slate-800/75 px-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-700/80 hover:text-white"
                  title={tr('Trò chơi trên lớp và Ôn tập tương tác', 'Classroom game and interactive review', '课堂游戏与互动复习', 'クラスゲームと復習', '수업 게임 및 복습')}
                >
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                  <span>{tr('Hoạt động', 'Activities', '活动', '活動', '활동')}</span>
                  <ChevronDown className="h-3 w-3 opacity-75" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                sideOffset={6}
                data-teacher-chrome
                className="z-[120] w-56 rounded-xl border border-slate-700 bg-slate-900 p-1.5 text-slate-100 shadow-2xl"
              >
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    data-control="mo-tro-choi"
                    onClick={() => {
                      setActivitiesMenuOpen(false)
                      onOpenClassroomGame?.()
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-100 transition-colors hover:bg-rose-500/15"
                  >
                    <Gamepad2 className="h-4 w-4 shrink-0 text-rose-400" />
                    <span>{tr('Trò chơi trên lớp', 'Classroom game', '课堂游戏', 'クラスゲーム', '수업 게임')}</span>
                  </button>
                  <button
                    type="button"
                    data-control="mo-on-tap"
                    onClick={() => {
                      setActivitiesMenuOpen(false)
                      onOpenLessonReview?.()
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-100 transition-colors hover:bg-emerald-500/15"
                  >
                    <BookOpen className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{tr('Ôn tập tương tác', 'Interactive review', '互动复习', 'インタラクティブ復習', '복습 활동')}</span>
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <>
              {onOpenClassroomGame ? (
                <button
                  type="button"
                  data-teacher-chrome
                  data-control="mo-tro-choi"
                  onClick={onOpenClassroomGame}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-600/80 bg-slate-800/75 px-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-700/80"
                >
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span>{tr('Trò chơi', 'Game', '游戏', 'ゲーム', '게임')}</span>
                </button>
              ) : null}
              {onOpenLessonReview ? (
                <button
                  type="button"
                  data-teacher-chrome
                  data-control="mo-on-tap"
                  onClick={onOpenLessonReview}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-600/80 bg-slate-800/75 px-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-700/80"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{tr('Ôn tập', 'Review', '复习', '復習', '복습')}</span>
                </button>
              ) : null}
            </>
          )}

          {/* 6. Tiện ích bổ sung (Song ngữ VI·EN, badge lưu kho...) */}
          {extraToolsSlot ? (
            <div data-teacher-chrome className="flex items-center gap-1.5 shrink-0">
              {extraToolsSlot}
            </div>
          ) : null}

          {/* 7. Điều hướng Slide ‹ 1/10 › — giữ nguyên ctrl-prev & ctrl-next */}
          {!hideSlideNav ? (
            <div className="inline-flex items-center gap-1 shrink-0">
              <button
                data-control="prev"
                data-pointer-sync-id="ctrl-prev"
                type="button"
                onClick={onPrev}
                disabled={prevDisabled ?? currentIndex === 0}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:outline-none',
                  theme.navBtn,
                  highlightClass('prev'),
                  press('ctrl-prev')
                )}
                title={tr('Đoạn trước', 'Previous part', '上一段', '前の段', '이전 구간')}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {showInlineSlideIndex ? (
                <span
                  data-teacher-chrome
                  className="min-w-[2.75rem] select-none text-center text-xs font-semibold tabular-nums text-slate-300"
                  title={tr('Slide hiện tại', 'Current slide', '当前幻灯片', '現在のスライド', '현재 슬라이드')}
                >
                  {totalSlides > 0 ? `${currentIndex + 1}/${totalSlides}` : '0/0'}
                </span>
              ) : null}
              <button
                data-control="next"
                data-pointer-sync-id="ctrl-next"
                type="button"
                onClick={onNext}
                disabled={nextDisabled ?? currentIndex >= totalSlides - 1}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:outline-none',
                  theme.navBtn,
                  highlightClass('next'),
                  press('ctrl-next')
                )}
                title={tr('Đoạn sau', 'Next part', '下一段', '次の段', '다음 구간')}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        phoneStudent
          ? 'flex items-center gap-1.5 px-2 py-1.5 !flex-nowrap'
          : phoneTeacher
            ? 'flex items-center gap-1.5 overflow-x-auto px-2 py-1.5 !flex-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
            : SHARED_LAYOUT.container,
        theme.text,
        // Keep right controls visible by pinning content to the right.
        !phoneStudent && !phoneTeacher && prioritizeRightControls && !leftSlot && isStudent && 'justify-end flex-nowrap overflow-x-hidden',
        !phoneStudent && !phoneTeacher && prioritizeRightControls && !leftSlot && isTeacher && 'justify-end !flex-nowrap w-max min-w-full',
        !phoneStudent && !phoneTeacher && prioritizeRightControls && leftSlot && isStudent && 'justify-between flex-nowrap overflow-x-hidden',
        !phoneStudent && !phoneTeacher && prioritizeRightControls && leftSlot && isTeacher && 'justify-between !flex-nowrap w-max min-w-full',
        appleMacBar && !phoneStudent && !phoneTeacher && '!flex-nowrap overflow-x-auto overflow-y-hidden [scrollbar-width:thin]',
        // Giao diện học sinh slide-interaction: toàn bộ control bar (visua, cài đặt...) phải click được.
        shareButtonClickableWhenParentDisabled && 'pointer-events-auto'
      )}
    >
      {!hideIndex && !isStudent && (
        <span className={cn(SHARED_LAYOUT.leftIndex, theme.index)}>
          {currentIndex + 1} / {totalSlides}
        </span>
      )}
      {leftSlot ? (
        <div className="flex items-center gap-1.5 shrink-0">{leftSlot}</div>
      ) : null}
      {phoneStudent && (
        <span className="sticky left-0 z-10 shrink-0 rounded-md bg-black px-2 py-1 text-xs font-semibold tabular-nums text-white">
          {currentIndex + 1}/{totalSlides}
        </span>
      )}
      <div className={cn(SHARED_LAYOUT.rightGroup, phoneStudent ? 'min-w-0 flex-1 !flex-nowrap justify-start gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : phoneTeacher ? 'w-max shrink-0 !flex-nowrap justify-start gap-1.5' : prioritizeRightControls && 'ml-auto w-full md:w-max justify-end', appleMacBar && !phoneStudent && !phoneTeacher && 'ml-0 w-max max-w-none shrink-0 justify-start')}>
        {onOpenClassroomGame ? (
          <button
            type="button"
            data-control="mo-tro-choi"
            onClick={onOpenClassroomGame}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/50 bg-rose-600/90 px-2.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-rose-500"
            title={tr(
              'Mở trò chơi trực tiếp trên lớp cho tiết học này',
              'Open live classroom game for this lesson',
              '为本课时开启课堂互动游戏',
              'この授業のクラスゲームを開く',
              '이 차시의 수업 게임 열기'
            )}
          >
            <Gamepad2 className="h-4 w-4 shrink-0" />
            {tr('Trò chơi', 'Game', '游戏', 'ゲーム', '게임')}
          </button>
        ) : null}
        {onOpenLessonReview ? (
          <button
            type="button"
            data-control="mo-on-tap"
            onClick={onOpenLessonReview}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-600/90 px-2.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-emerald-500"
            title={tr(
              'Mở bài ôn tập tương tác cho tiết học này',
              'Open interactive review for this lesson',
              '打开本课时互动复习',
              'この授業の復習を開く',
              '이 차시의 복습 열기'
            )}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            {tr('Ôn tập', 'Review', '复习', '復習', '복습')}
          </button>
        ) : null}
        {onShareStudentDisplay ? (
          <button
            type="button"
            data-control="len-tivi"
            onClick={onShareStudentDisplay}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-violet-300/60 bg-violet-600 px-2.5 text-xs font-semibold text-white hover:bg-violet-500"
            title={tr(
              'Chia sẻ đúng cửa sổ học sinh lên tivi hoặc máy chiếu. Không chia sẻ cửa sổ khác.',
              'Share only the student window to a TV or projector. No other window is shared.',
              '只把学生窗口分享到电视或投影仪，不分享其他窗口。',
              '生徒のウィンドウだけをテレビまたはプロジェクターに共有します。他のウィンドウは共有しません。',
              '학생 창만 TV나 프로젝터로 공유합니다. 다른 창은 공유하지 않습니다.'
            )}
          >
            <Tv className="h-4 w-4 shrink-0" />
            {isTeacher
              ? tr('Đưa cửa sổ HS lên tivi', 'Student window to TV', '学生窗口投电视', '生徒画面をテレビへ', '학생 창을 TV로')
              : tr('Lên tivi', 'To TV', '投到电视', 'テレビへ', 'TV로')}
          </button>
        ) : null}
        {showLeadingPhone ? phoneButton : null}
        {onOpenTeacherView && (
          <span className={cn(shareButtonClickableWhenParentDisabled && 'pointer-events-auto')}>
            <button
              data-control="giao-dien-giao-vien"
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                onOpenTeacherView()
              }}
              onClick={(e) => e.preventDefault()}
              className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 h-9', theme.btnInactive, highlightClass('giao-dien-giao-vien'))}
              title={tr('Mở nhanh giao diện giáo viên', 'Open teacher interface', '打开教师界面', '教師画面を開く', '교사 화면 열기')}
              aria-label={tr('Giao diện giáo viên', 'Teacher interface', '教师界面', '教師インターフェース', '교사 인터페이스')}
            >
              <Monitor className="h-4 w-4" />
              {phoneStudent ? null : tr('Giao diện giáo viên', 'Teacher interface', '教师界面', '教師インターフェース', '교사 인터페이스')}
            </button>
          </span>
        )}
        {/* Cụm riêng của giáo viên đặt sát bên trái */}
        {isRealTeacherBar && (
          <>
            {onOpenStudentView && !hideTeacherLeftButtons && (
              <button
                data-control="xem-học-sinh"
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenStudentView()
                }}
                className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/35 text-xs font-medium shrink-0 h-9', highlightClass('xem-học-sinh'))}
                title={tr('Xem fullscreen như học sinh', 'View as student', '全屏学生视图', '全画面生徒表示', '전체화면 학생 보기')}
              >
                <Presentation className="h-4 w-4" />
                {tr('Giao diện học sinh', 'Student interface', '学生界面', '生徒インターフェース', '학생 인터페이스')}
              </button>
            )}
            {(onScreenShareStart || onScreenShareStop) && (
              <button
                data-control="chia-sẻ-màn-hình"
                type="button"
                onClick={isScreenSharing ? onScreenShareStop : onScreenShareStart}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 h-9',
                  isScreenSharing ? 'bg-amber-500/30 border border-amber-400/50 text-amber-200' : 'bg-slate-600/50 border border-slate-500/50 text-slate-200 hover:bg-slate-600/70'
                )}
                title={isScreenSharing ? tr('Dừng chia sẻ màn hình. Lưu ý: giữ tab này hiển thị, không chuyển sang tab khác.', 'Stop screen share. Note: keep this tab visible, do not switch tabs.', '停止共享。注意：保持此标签页可见，勿切换。', '共有停止。このタブを表示したままに。', '공유 중지. 이 탭을 보이게 유지하세요.') : tr('Chia sẻ màn hình – chọn tab giáo viên, giữ tab đó hiển thị', 'Share screen – select teacher tab, keep it visible', '共享屏幕 – 选择教师标签页并保持可见', '画面共有 – 教師タブを選択し表示を維持', '화면 공유 – 교사 탭 선택 후 표시 유지')}
              >
                <Monitor className="h-4 w-4" />
                {isScreenSharing ? tr('Dừng chia sẻ', 'Stop share', '停止共享', '共有停止', '공유 중지') : tr('Chia sẻ màn hình', 'Share screen', '共享屏幕', '画面共有', '화면 공유')}
              </button>
            )}
          </>
        )}

        {showLeadingPhone ? null : phoneButton}
        {/* 1. Đồng hồ giáo viên – student ẩn hẳn để không tạo khoảng trống */}
        {!hideTeacherTimer && (
          <div
            data-control="teacher-timer"
            className={cn(SHARED_LAYOUT.teacherTimer, theme.teacherTimerBg, highlightClass('teacher-timer'))}
            title={tr('Bấm giờ giảng dạy', 'Teaching timer', '教学计时', '授業タイマー', '수업 타이머')}
          >
              <Timer className={cn('h-4 w-4 shrink-0', theme.teacherTimerText)} />
              <span className={cn('font-mono font-semibold min-w-[2.5rem]', theme.teacherTimerText)}>{formatTimer(teacherTimerSeconds)}</span>
              {teacherTimerInteractive && (
                <>
                  <button type="button" data-pointer-sync-id="ctrl-teacher-timer-play" onClick={teacherTimerRunning ? onTeacherTimerStop : onTeacherTimerStart} className={cn('p-1 rounded-md', theme.sandTimerBg, theme.teacherTimerText, press('ctrl-teacher-timer-play'))} title={teacherTimerRunning ? tr('Tạm dừng', 'Pause', '暂停', '一時停止', '일시정지') : tr('Bắt đầu', 'Start', '开始', '開始', '시작')}>
                    {teacherTimerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button type="button" data-pointer-sync-id="ctrl-teacher-timer-reset" onClick={onTeacherTimerReset} className={cn('p-1 rounded-md', theme.sandTimerBg, theme.teacherTimerText, press('ctrl-teacher-timer-reset'))} title={tr('Đặt lại', 'Reset', '重置', 'リセット', '초기화')}>
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
          </div>
        )}

        {/* 2. Chèn – chỉ giáo viên, học sinh ẩn. Khi hideInsert: không render để tránh khoảng trống */}
        {isTeacher && curriculumId && onInsertClick && !hideInsert && (
          <button
            data-control="chèn"
            type="button"
            onClick={onInsertClick}
            className={cn(SHARED_LAYOUT.btnInsert, theme.btnInactive, highlightClass('chèn'))}
            title={tr('Chèn nội dung (YouTube, GeoGebra, ảnh, quiz...)', 'Insert content', '插入内容', 'コンテンツを挿入', '콘텐츠 삽입')}
          >
            <BarChart2 className="h-4 w-4" />
            {tr('Chèn', 'Insert', '插入', '挿入', '삽입')}
          </button>
        )}

        {/* 2b. Chia sẻ màn hình livestream – học sinh: Chia sẻ màn hình (chưa share) / Dừng chia sẻ (đang share) */}
        {(onScreenShareLiveClick || onScreenShareLiveStop) && (
          <span className={cn(shareButtonClickableWhenParentDisabled && 'pointer-events-auto')}>
            <button
              data-control="chia-sẻ-màn-hình-live"
              type="button"
              onClick={isScreenShareLiveActive ? onScreenShareLiveStop : onScreenShareLiveClick}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 h-9',
                isScreenShareLiveActive ? 'bg-rose-500/25 border border-rose-400/40 text-rose-300 hover:bg-rose-500/35' : 'bg-amber-500/25 border border-amber-400/40 text-amber-300 hover:bg-amber-500/35'
              )}
              title={isScreenShareLiveActive ? tr('Dừng chia sẻ màn hình livestream', 'Stop screen share livestream', '停止屏幕直播共享', '画面共有ライブを停止', '화면 공유 라이브 중지') : tr('Chia sẻ màn hình livestream – link + QR cho người khác quét xem', 'Share screen livestream – link + QR for others to scan', '共享屏幕直播 – 链接和二维码供他人扫码', '画面共有ライブ – リンクとQRで他人がスキャン', '화면 공유 라이브 – 링크와 QR로 다른 사람이 스캔')}
            >
              <Monitor className="h-4 w-4" />
              {isScreenShareLiveActive ? tr('Dừng chia sẻ', 'Stop share', '停止共享', '共有停止', '공유 중지') : tr('Chia sẻ màn hình', 'Share screen', '共享屏幕', '画面共有', '화면 공유')}
            </button>
          </span>
        )}
        {/* 3. Tự chạy + interval */}
        <div className="flex items-center gap-1.5">
          <button data-control="tự-chạy" data-pointer-sync-id="ctrl-auto-play" type="button" onClick={onAutoPlayToggle} className={cn(SHARED_LAYOUT.btnAutoPlay, autoPlay ? theme.btnActive : theme.btnInactive, highlightClass('tự-chạy'), press('ctrl-auto-play'))} title={tr('Tự chạy slide', 'Auto-play slides', '自动播放', '自動再生', '자동 재생')}>
            {autoPlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {autoPlay ? tr('Dừng', 'Stop', '停止', '停止', '중지') : tr('Tự chạy', 'Auto', '自动', '自動', '자동')}
          </button>
          <Select value={String(autoPlayIntervalMs)} onValueChange={(v) => onAutoPlayIntervalChange(Number(v))}>
            <SelectTrigger data-control="tự-chạy-interval" data-pointer-sync-id="ctrl-auto-interval" className={cn(SHARED_LAYOUT.selectInterval, isStudent ? 'text-white hover:bg-white/20 border-white/30 bg-transparent [&>span]:text-white' : 'bg-slate-600/50 border-slate-500/50 text-slate-200', highlightClass('tự-chạy-interval'), press('ctrl-auto-interval'))} title={tr('Thời gian mỗi slide', 'Time per slide', '每页时间', '各スライドの時間', '슬라이드당 시간')}>
              <Settings2 className="h-4 w-4 mr-1 shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="z-[110]">
              {[3000, 5000, 7000, 10000, 15000].map((ms) => (
                <SelectItem key={ms} value={String(ms)}>{ms / 1000}s</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 4. Đồng hồ cát – teacher: luôn nút start (gửi lệnh). student: countdown khi chạy */}
        <div data-control="đồng-hồ-cát" data-pointer-sync-id="ctrl-sand" className={cn(SHARED_LAYOUT.sandTimer, phoneTeacher && 'flex-nowrap', theme.sandTimerBorder, highlightClass('đồng-hồ-cát'), highlightedControl === 'ctrl-sand' || highlightedControl?.startsWith('ctrl-sand-') ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-950 brightness-125' : '')}>
          <Timer className={cn('h-4 w-4 shrink-0', theme.sandTimerText)} />
          {(isTeacher || sandTimerSeconds <= 0) ? (
            SANDS_SECONDS.map((sec) => (
              <button key={sec} type="button" data-pointer-sync-id={`ctrl-sand-${sec}`} onClick={() => onSandTimerStart?.(sec)} className={cn('h-7 px-2 rounded text-xs font-medium', theme.sandTimerText, theme.sandTimerBg, press(`ctrl-sand-${sec}`))} title={tr('Bấm để bắt đầu', 'Click to start', '点击开始', 'クリックで開始', '클릭하여 시작')}>
                {sec / 60}{tr('ph', 'm', '分', '分', '분')}
              </button>
            ))
          ) : (
            <>
              <span className={cn('font-mono text-sm min-w-[3.5rem]', sandTimerSeconds <= 30 && 'text-amber-300 font-bold', theme.sandTimerText)}>{formatTimer(sandTimerSeconds)}</span>
              <button type="button" data-pointer-sync-id="ctrl-sand-toggle" onClick={onSandTimerToggle} className={cn('h-7 w-7 flex items-center justify-center rounded', theme.sandTimerBg, press('ctrl-sand-toggle'))} title={sandTimerRunning ? tr('Tạm dừng', 'Pause', '暂停', '一時停止', '일시정지') : tr('Tiếp tục', 'Resume', '继续', '再開', '재개')}>
                {sandTimerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button type="button" data-pointer-sync-id="ctrl-sand-reset" onClick={onSandTimerReset} className={cn('h-7 w-7 flex items-center justify-center rounded', theme.sandTimerBg, press('ctrl-sand-reset'))} title={tr('Đặt lại', 'Reset', '重置', 'リセット', '초기화')}>
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>

        {/* 5. Prev / Next. Điện thoại dùng hàng Trước/Tiếp phía dưới. */}
        {!hideSlideNav ? (
          <>
            <button data-control="prev" data-pointer-sync-id="ctrl-prev" type="button" onClick={onPrev} disabled={prevDisabled ?? currentIndex === 0} className={cn(SHARED_LAYOUT.btnNav, theme.navBtn, 'disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:outline-none', highlightClass('prev'), press('ctrl-prev'))} title={tr('Đoạn trước', 'Previous part', '上一段', '前の段', '이전 구간')}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button data-control="next" data-pointer-sync-id="ctrl-next" type="button" onClick={onNext} disabled={nextDisabled ?? currentIndex >= totalSlides - 1} className={cn(SHARED_LAYOUT.btnNav, theme.navBtn, 'disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:outline-none', highlightClass('next'), press('ctrl-next'))} title={tr('Đoạn sau', 'Next part', '下一段', '次の段', '다음 구간')}>
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        ) : null}

        {/* 6. Student: Chia sẻ link, In, Đóng */}
        {isStudent && (
          <>
            {onShareClick && (
              <span className={cn(shareButtonClickableWhenParentDisabled && 'pointer-events-auto')}>
                <button
                  data-control="chia-sẻ-link"
                  type="button"
                  onClick={onShareClick}
                  className={cn(SHARED_LAYOUT.btnIcon, theme.btnBase, highlightClass('chia-sẻ-link'))}
                  title={tr('Chia sẻ link xem slide', 'Share link to view slides', '分享查看幻灯片链接', 'スライド共有リンク', '슬라이드 공유 링크')}
                >
                  <Link2 className="h-5 w-5" />
                </button>
              </span>
            )}
            {onPrint && (
              <button data-control="print" type="button" onClick={onPrint} className={cn(SHARED_LAYOUT.btnIcon, theme.btnBase, highlightClass('print'))} title={tr('In', 'Print', '打印', '印刷', '인쇄')}>
                <Printer className="h-5 w-5" />
              </button>
            )}
            {onClose && !phoneStudent && (
              <button data-control="close" type="button" onClick={onClose} className={cn(SHARED_LAYOUT.btnIcon, theme.btnBase, highlightClass('close'))} title={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}>
                <X className="h-5 w-5" />
              </button>
            )}
          </>
        )}
      </div>
      {phoneStudent && onClose && (
        <button data-control="close" type="button" onClick={onClose} className={cn(SHARED_LAYOUT.btnIcon, theme.btnBase, highlightClass('close'))} title={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}>
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}
