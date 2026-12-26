'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp, MonitorPlay, MousePointer2, Presentation, Tv, X } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

export function FullSlideToggleButton({
  full,
  onClick,
  tr,
  className,
}: {
  full: boolean
  onClick: () => void
  tr: Tr
  className?: string
}) {
  return (
    <button
      type="button"
      data-control="full-slide"
      onClick={onClick}
      className={className}
      title={full
        ? tr('Hiện ảnh và chữ slide cạnh nhau.', 'Show the image and the slide text together.', '同时显示图片和幻灯片文字。', '画像とスライドの文字を並べて表示。', '이미지와 슬라이드 글을 함께 표시.')
        : tr('Ẩn cột ảnh. Chữ slide trải hết màn hình trên mọi máy đang chiếu.', 'Hide the image column. Slide text fills every synced screen.', '隐藏图片栏。幻灯片文字铺满所有同步屏幕。', '画像列を隠す。同期中の全画面で文字が広がる。', '이미지 열을 숨깁니다. 동기화된 모든 화면에서 글이 넓어집니다.')}
    >
      {full
        ? tr('Ảnh và slide', 'Image and slide', '图和幻灯片', '画像とスライド', '이미지와 슬라이드')
        : tr('Full slide', 'Full slide', '全屏幻灯片', '全画面スライド', '전체 슬라이드')}
    </button>
  )
}

export type StudentTvNotice = 'pending' | 'shared' | 'no-display' | 'no-link' | 'no-window' | 'failed'

export function StudentDisplayShareDialog({
  result,
  onClose,
  onProjectHere,
  onOpenStudentWindow,
  tr,
}: {
  result: StudentTvNotice | null
  onClose: () => void
  onProjectHere?: () => void
  onOpenStudentWindow?: () => void
  tr: Tr
}) {
  const title = result === 'pending'
    ? tr(
      'Đang đưa màn học sinh lên tivi…',
      'Putting the student view on the TV…',
      '正在把学生界面投到电视…',
      '生徒画面をテレビに出しています…',
      '학생 화면을 TV에 띄우는 중…'
    )
    : result === 'shared'
    ? tr(
      'Đã đưa màn học sinh lên tivi',
      'The student view is on the TV',
      '学生界面已投到电视',
      '生徒画面をテレビに出しました',
      '학생 화면을 TV에 띄웠습니다'
    )
    : result === 'no-link'
      ? tr(
        'Chưa kết nối được máy tính',
        'The computer is not connected',
        '还没连上电脑',
        'パソコンに接続できていません',
        '컴퓨터에 연결되지 않았습니다'
      )
      : result === 'no-window'
        ? tr(
          'Hãy mở giao diện học sinh trên máy tính',
          'Open the student view on the computer',
          '请在电脑上打开学生界面',
          'パソコンで生徒画面を開いてください',
          '컴퓨터에서 학생 화면을 여세요'
        )
        : result === 'failed'
          ? tr(
            'Chưa đưa được màn học sinh lên tivi',
            'The student view did not reach the TV',
            '没能把学生界面投到电视',
            '生徒画面をテレビに出せませんでした',
            '학생 화면을 TV에 띄우지 못했습니다'
          )
          : tr(
            'Chưa thấy tivi hoặc máy chiếu',
            'No TV or projector found',
            '还没有检测到电视或投影仪',
            'テレビまたはプロジェクターが見つかりません',
            'TV나 프로젝터가 보이지 않습니다'
          )
  const detail = result === 'no-display'
    ? tr(
      'Máy tính chỉ thấy một màn hình. Sau khi cắm cáp HDMI / nối tivi, hãy bấm Windows + P → chọn Mở rộng (Extend) (trên Mac: Cài đặt Màn hình → Mở rộng). Chế độ Nhân bản (Duplicate) sẽ chiếu y hệt màn laptop nên không tách riêng cửa sổ học sinh được.',
      'This computer sees only one screen. After plugging in HDMI or connecting the TV, press Windows + P and choose Extend (Mac: Display Settings → Extended Display). Duplicate mirrors the laptop and cannot show the student window separately.',
      '这台电脑只看到一个屏幕。接上 HDMI 或连接电视后，请按 Windows + P 选择“扩展 (Extend)”（Mac：显示器设置 → 扩展显示）。复制模式会镜像笔记本屏幕，无法单独投送学生窗口。',
      'このパソコンは画面を1つだけ認識しています。HDMIやテレビを接続後、Windows + P を押して「拡張 (Extend)」を選んでください（Mac：ディスプレイ設定 → 拡張）。複製モードでは生徒画面だけを分けられません。',
      '이 컴퓨터는 화면을 하나만 인식합니다. HDMI나 TV 연결 후 Windows + P를 눌러 확장(Extend)을 선택하세요(Mac: 디스플레이 설정 → 확장). 복제 모드에서는 학생 창만 따로 띄울 수 없습니다.'
    )
    : result === 'failed'
      ? tr(
        'Hãy cho phép trình duyệt quyền "Quản lý cửa sổ / Xem thông tin màn hình" rồi bấm lại. Hoặc kéo cửa sổ học sinh sang màn hình tivi rồi bấm F11.',
        'Allow the browser "Window Management" permission and try again, or drag the student popup window onto the TV screen and press F11.',
        '请允许浏览器的“窗口管理”权限后重试，或直接把学生弹出窗口拖到电视屏幕上再按 F11。',
        'ブラウザの「ウィンドウ管理」権限を許可してもう一度押すか、生徒ウィンドウをテレビ画面へドラッグして F11 を押してください。',
        '브라우저의 "창 관리" 권한을 허용한 뒤 다시 누르거나, 학생 팝업 창을 TV 화면으로 끌어다 놓고 F11을 누르세요.'
      )
      : null
  return (
    <Dialog open={result !== null} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent
        overlayClassName="z-[230] bg-black/70"
        className="z-[231] max-w-sm border-slate-600 bg-slate-950 p-6 text-white sm:rounded-xl"
      >
        <DialogHeader className="space-y-2 pr-8 text-left">
          <DialogTitle className="text-lg font-semibold text-amber-50">
            {title}
          </DialogTitle>
          {detail ? (
            <DialogDescription className="text-sm leading-relaxed text-slate-300">
              {detail}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(result === 'no-display' || result === 'failed') && onProjectHere ? (
            <button
              type="button"
              onClick={() => {
                onClose()
                onProjectHere()
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 text-sm font-semibold text-white hover:bg-violet-500"
            >
              <MonitorPlay className="h-4 w-4 shrink-0" />
              {tr(
                'Chiếu trên màn này',
                'Present on this screen',
                '在本屏全屏放映',
                'この画面で全画面表示',
                '이 화면에서 전체 화면'
              )}
            </button>
          ) : null}
          {(result === 'no-display' || result === 'failed') && onOpenStudentWindow ? (
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenStudentWindow()
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3.5 text-sm font-medium text-emerald-200 hover:bg-emerald-500/30"
            >
              <Presentation className="h-4 w-4 shrink-0" />
              {tr('Mở cửa sổ HS', 'Open student window', '打开学生窗口', '生徒ウィンドウを開く', '학생 창 열기')}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className={
              (result === 'no-display' || result === 'failed') && (onProjectHere || onOpenStudentWindow)
                ? 'inline-flex h-10 items-center rounded-lg border border-slate-600 bg-slate-800 px-4 text-sm font-medium text-slate-200 hover:bg-slate-700'
                : 'inline-flex h-10 items-center rounded-lg bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-500'
            }
          >
            {tr('OK', 'OK', '确定', 'OK', '확인')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const TEACHER_BUTTON_SELECTOR = '[data-control="giao-dien-giao-vien"]'

/** Hiện một lần khi cửa sổ giáo viên vừa mở. Hai nút giống nút Học sinh và Trình chiếu HS trên màn hình. */
export function TeacherWorkspaceNotice({
  ready,
  onOpenStudent,
  onProjectStudent,
  onCastToTv,
  tr,
}: {
  ready: boolean
  onOpenStudent: () => void
  onProjectStudent: () => void
  onCastToTv?: () => void
  tr: Tr
}) {
  const [open, setOpen] = useState(false)
  const [whyOpen, setWhyOpen] = useState(false)
  const shownRef = useRef(false)

  useEffect(() => {
    if (!ready || shownRef.current) return
    shownRef.current = true
    setOpen(true)
  }, [ready])

  const run = (action: () => void) => {
    setOpen(false)
    action()
  }

  const whyAnswers = [
    tr(
      'Cửa sổ giáo viên giống cuốn sổ giáo án, có mọi thông tin.',
      'The teacher window is like a lesson-plan notebook, with every piece of information.',
      '教师窗口像一本教案，装着全部信息。',
      '教師のウィンドウは指導案のノートのように、すべての情報があります。',
      '교사 창은 교안 노트처럼 모든 정보가 있습니다.'
    ),
    tr(
      'Cửa sổ học sinh giống bảng trắng, chỉ hiện thông tin giáo viên cần truyền đạt để học sinh tập trung.',
      'The student window is like a whiteboard. It shows only what the teacher needs to convey, so students stay focused.',
      '学生窗口像一块白板，只显示教师要传达的内容，帮助学生集中注意力。',
      '生徒のウィンドウは白板のように、教師が伝える内容だけを出して生徒が集中できるようにします。',
      '학생 창은 칠판처럼, 교사가 전달할 내용만 보여 학생이 집중하게 합니다.'
    ),
    tr(
      'Giáo viên giảng bài không bị gián đoạn mạch, vì phần soạn và ghi chú không hiện lên bảng học sinh.',
      'The lesson flow is not interrupted, because planning notes do not appear on the student board.',
      '授课不被打断，因为备课和笔记不会出现在学生的白板上。',
      '授業の流れが切れません。準備メモは生徒の白板に出ないからです。',
      '수업 흐름이 끊기지 않습니다. 준비 메모는 학생 칠판에 나오지 않기 때문입니다.'
    ),
  ]

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        overlayClassName="z-[220] bg-black/70"
        className="z-[221] max-w-md border-slate-600 bg-slate-950 p-6 text-white sm:rounded-xl"
      >
        <DialogHeader className="space-y-2 pr-8 text-left">
          <DialogTitle className="text-lg font-semibold text-amber-50">
            {tr(
              'Đây là cửa sổ làm việc của giáo viên',
              'This is the teacher workspace',
              '这是教师工作窗口',
              'これは教師の作業ウィンドウです',
              '이것은 교사 작업 창입니다'
            )}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-slate-300">
            {onCastToTv
              ? tr(
                  'Học sinh không xem cửa sổ này. Bấm Lên tivi để đưa cửa sổ học sinh lên tivi/máy chiếu toàn màn hình, hoặc mở cửa sổ học sinh nếu chỉ dùng một màn hình.',
                  'Students do not watch this window. Press Cast to TV for fullscreen on a TV/projector, or open the student window on a single screen.',
                  '学生不看这个窗口。点击投到电视将学生画面全屏投到电视/投影仪，或仅使用单屏时打开学生窗口。',
                  '生徒はこのウィンドウを見ません。「テレビへ」でテレビ/プロジェクターに全画面表示するか、単一画面の場合は生徒ウィンドウを開いてください。',
                  '학생은 이 창을 보지 않습니다. TV로 보내기로 TV/프로젝터에 전체 화면을 띄우거나, 단일 화면이면 학생 창을 여세요.'
                )
              : tr(
                  'Học sinh không xem cửa sổ này. Mở cửa sổ trình chiếu cho học sinh, hoặc bấm Trình chiếu HS để chiếu toàn màn hình lên máy chiếu.',
                  'Students do not watch this window. Open the student presentation window, or press Project to student for fullscreen on the projector.',
                  '学生不看这个窗口。请打开学生放映窗口，或按投影至学生以全屏投到投影仪。',
                  '生徒はこのウィンドウを見ません。生徒の投影ウィンドウを開くか、「生徒画面投影」でプロジェクターに全画面表示します。',
                  '학생은 이 창을 보지 않습니다. 학생 화면을 열거나, 학생 화면 투영으로 프로젝터에 전체 화면을 띄우세요.'
                )}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {onCastToTv ? (
            <>
              <button
                type="button"
                data-control="len-tivi"
                onClick={() => run(onCastToTv)}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-violet-300/60 bg-violet-600 px-3.5 text-xs font-semibold text-white shadow-xl hover:bg-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-300"
                title={tr(
                  'Đưa cửa sổ học sinh lên tivi hoặc máy chiếu và bật toàn màn hình',
                  'Put student window on TV/projector in fullscreen',
                  '将学生窗口全屏投送到电视或投影仪',
                  '生徒ウィンドウをテレビ/プロジェクターに全画面表示',
                  '학생 창을 TV나 프로젝터에 전체 화면으로 표시'
                )}
              >
                <Tv className="h-4 w-4 shrink-0" />
                {tr('Lên tivi (Trình chiếu)', 'Cast to TV (Present)', '投到电视（放映）', 'テレビへ（投影）', 'TV로 보내기 (발표)')}
              </button>
              <button
                type="button"
                data-control="xem-học-sinh"
                onClick={() => run(onOpenStudent)}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-600/70 bg-emerald-500/20 px-3 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
                title={tr('Mở cửa sổ học sinh (không toàn màn hình)', 'Open student window', '打开学生窗口', '生徒ウィンドウを開く', '학생 창 열기')}
              >
                <Presentation className="h-3.5 w-3.5 shrink-0" />
                {tr('Mở cửa sổ HS', 'Open student window', '打开学生窗口', '生徒ウィンドウ', '학생 창 열기')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                data-control="xem-học-sinh"
                onClick={() => run(onOpenStudent)}
                className="flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-600/70 bg-emerald-500/25 px-2.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/35"
                title={tr('Mở giao diện học sinh', 'Open student interface', '打开学生界面', '生徒画面を開く', '학생 인터페이스 열기')}
              >
                <Presentation className="h-3.5 w-3.5 shrink-0" />
                {tr('Học sinh', 'Students', '学生', '生徒', '학생')}
              </button>
              <button
                type="button"
                onClick={() => run(onProjectStudent)}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-violet-700/90 px-3 py-2 text-xs font-semibold text-white shadow-xl hover:bg-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-300"
                title={tr(
                  'Bật trình chiếu cho cửa sổ học sinh (toàn màn hình cho máy chiếu)',
                  'Enable projector mode on student window (fullscreen for projector)',
                  '在学生窗口开启投影（全屏适配投影仪）',
                  '生徒画面で投影モード（フルスクリーン）',
                  '학생 화면 투영 모드 (전체 화면)'
                )}
              >
                <MonitorPlay className="h-4 w-4" />
                {tr('Trình chiếu HS', 'Project to student', '投影至学生', '生徒画面投影', '학생 화면 투영')}
              </button>
            </>
          )}
        </div>
        <div className="border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setWhyOpen((value) => !value)}
            className="inline-flex items-center gap-2 text-left text-sm font-medium text-amber-100 hover:text-amber-50"
            aria-expanded={whyOpen}
          >
            <CircleHelp className="h-4 w-4 shrink-0" />
            {tr(
              'Tại sao phải có cửa sổ học sinh riêng?',
              'Why is a separate student window needed?',
              '为什么要单独的学生窗口？',
              'なぜ生徒のウィンドウを分けるのですか？',
              '왜 학생 창을 따로 두나요?'
            )}
          </button>
          {whyOpen ? (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
              {whyAnswers.map((answer) => (
                <li key={answer} className="rounded-lg bg-white/5 px-3 py-2">
                  {answer}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

const RETURN_GUIDE_SEEN_KEY = 'tao-giao-trinh:return-teacher-guide-seen'
const RETURN_GUIDE_VISIBLE_MS = 8000

function returnGuideAlreadySeen() {
  try {
    return window.localStorage.getItem(RETURN_GUIDE_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

function rememberReturnGuideSeen() {
  try {
    window.localStorage.setItem(RETURN_GUIDE_SEEN_KEY, '1')
  } catch {
    /* tab không lưu được */
  }
}

/** Sau khi cửa sổ học sinh đã hiện: mũi tên chỉ nút về giáo viên, chỉ lần đầu. */
export function StudentReturnCursorGuide({
  ready,
  tr,
}: {
  ready: boolean
  tr: Tr
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const shownRef = useRef(false)
  const buttonRef = useRef<HTMLElement | null>(null)
  const outlineRef = useRef({ outline: '', offset: '' })

  useLayoutEffect(() => {
    if (!ready || shownRef.current || returnGuideAlreadySeen()) return
    if (typeof window === 'undefined' || !window.opener || window.opener.closed) return
    let stop = false
    let button: HTMLElement | null = null
    let hide = () => {}
    let hideTimer = 0
    const place = () => {
      if (!button) return
      const rect = button.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return
      setPos({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
    }
    const finish = () => {
      if (stop) return
      stop = true
      shownRef.current = true
      rememberReturnGuideSeen()
      if (button) {
        button.style.outline = outlineRef.current.outline
        button.style.outlineOffset = outlineRef.current.offset
        button.removeEventListener('pointerdown', hide)
      }
      window.removeEventListener('resize', place)
      setPos(null)
    }
    hide = finish
    const arm = window.setInterval(() => {
      if (stop) return
      const found = document.querySelector(TEACHER_BUTTON_SELECTOR)
      if (!(found instanceof HTMLElement)) return
      const rect = found.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return
      window.clearInterval(arm)
      button = found
      buttonRef.current = found
      outlineRef.current = { outline: found.style.outline, offset: found.style.outlineOffset }
      found.style.outline = '2px solid #fbbf24'
      found.style.outlineOffset = '3px'
      place()
      found.addEventListener('pointerdown', hide)
      window.addEventListener('resize', place)
      hideTimer = window.setTimeout(finish, RETURN_GUIDE_VISIBLE_MS)
    }, 200)
    const giveUp = window.setTimeout(() => window.clearInterval(arm), 6000)
    return () => {
      stop = true
      window.clearInterval(arm)
      window.clearTimeout(giveUp)
      window.clearTimeout(hideTimer)
      if (button) {
        button.style.outline = outlineRef.current.outline
        button.style.outlineOffset = outlineRef.current.offset
        button.removeEventListener('pointerdown', hide)
      }
      window.removeEventListener('resize', place)
    }
  }, [ready])

  if (!pos || typeof document === 'undefined') return null

  return createPortal(
    <div className="pointer-events-none fixed z-[230]" style={{ left: pos.x, top: pos.y }}>
      <MousePointer2 className="h-8 w-8 animate-bounce text-amber-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" aria-hidden />
      <div className="pointer-events-auto absolute left-7 top-8 flex w-max max-w-[16rem] items-start gap-2 rounded-lg bg-amber-300 px-3 py-2 text-sm font-semibold leading-snug text-slate-950 shadow-lg">
        <span>
          {tr(
            'Bấm nút này nếu cần về giao diện giáo viên.',
            'Click this button if you need the teacher window.',
            '需要教师界面时点这个按钮。',
            '教師画面に戻るときはこのボタンを押します。',
            '교사 화면이 필요하면 이 버튼을 누르세요.'
          )}
        </span>
        <button
          type="button"
          onClick={() => {
            shownRef.current = true
            rememberReturnGuideSeen()
            const button = buttonRef.current
            if (button) {
              button.style.outline = outlineRef.current.outline
              button.style.outlineOffset = outlineRef.current.offset
            }
            setPos(null)
          }}
          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-800 hover:bg-black/10"
          aria-label={tr('Đóng hướng dẫn', 'Dismiss the hint', '关闭提示', '案内を閉じる', '안내 닫기')}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>,
    document.body
  )
}
