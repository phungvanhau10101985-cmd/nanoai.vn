'use client'

import { useEffect, useRef, useState } from 'react'
import { MonitorPlay, Presentation } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

/** Hiện một lần khi cửa sổ giáo viên vừa mở. Hai nút giống nút Học sinh và Trình chiếu HS trên màn hình. */
export function TeacherWorkspaceNotice({
  ready,
  onOpenStudent,
  onProjectStudent,
  tr,
}: {
  ready: boolean
  onOpenStudent: () => void
  onProjectStudent: () => void
  tr: Tr
}) {
  const [open, setOpen] = useState(false)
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
            {tr(
              'Học sinh không xem cửa sổ này. Mở cửa sổ trình chiếu cho học sinh, hoặc bấm Trình chiếu HS để chiếu toàn màn hình lên máy chiếu.',
              'Students do not watch this window. Open the student presentation window, or press Project to student for fullscreen on the projector.',
              '学生不看这个窗口。请打开学生放映窗口，或按投影至学生以全屏投到投影仪。',
              '生徒はこのウィンドウを見ません。生徒の投影ウィンドウを開くか、「生徒画面投影」でプロジェクターに全画面表示します。',
              '학생은 이 창을 보지 않습니다. 학생 화면을 열거나, 학생 화면 투영으로 프로젝터에 전체 화면을 띄우세요.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-3 pt-1">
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
        </div>
      </DialogContent>
    </Dialog>
  )
}
