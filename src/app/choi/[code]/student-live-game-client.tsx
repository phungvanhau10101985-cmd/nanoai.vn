'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCircle2, Loader2, Trophy, XCircle } from 'lucide-react'
import type { StudentLiveGameView } from '@/lib/db/live-game-pg'
import { MathText } from '@/components/learning/math-text'

const BUTTON_COLORS = [
  'bg-rose-600 hover:bg-rose-500 border-rose-400',
  'bg-sky-600 hover:bg-sky-500 border-sky-400',
  'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950',
  'bg-emerald-600 hover:bg-emerald-500 border-emerald-400',
]

export function StudentLiveGameClient({ code }: { code: string }) {
  const [view, setView] = useState<StudentLiveGameView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loginClassId, setLoginClassId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [localPicked, setLocalPicked] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    const poll = async () => {
      try {
        const res = await fetch(`/api/live-game/${encodeURIComponent(code)}`, {
          cache: 'no-store',
        })
        const data = await res.json().catch(() => ({}))
        if (!alive) return
        if (res.status === 401 && data?.code === 'LOGIN_REQUIRED') {
          setLoginClassId(data.classId ?? null)
          setError(data.error)
          return
        }
        if (!res.ok || !data?.view) {
          setError(data?.error || 'Không tìm thấy phòng chơi.')
          return
        }
        const nextView = data.view as StudentLiveGameView
        setError(null)
        setView((prev) => {
          if (prev && prev.questionIndex !== nextView.questionIndex) {
            setLocalPicked(null)
          }
          return nextView
        })
      } catch {
        // retry on next tick
      }
    }
    void poll()
    const timer = window.setInterval(() => void poll(), 1500)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [code])

  const submitChoice = async (choiceIndex: number) => {
    if (submitting || localPicked != null) return
    setLocalPicked(choiceIndex)
    setSubmitting(true)
    try {
      await fetch(`/api/live-game/${encodeURIComponent(code)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choiceIndex }),
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-white">
        <div className="max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
          <h1 className="text-lg font-extrabold">{error}</h1>
          {loginClassId ? (
            <Link
              href={`/lop/${encodeURIComponent(loginClassId)}`}
              className="inline-flex rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950"
            >
              Vào lớp để tham gia →
            </Link>
          ) : null}
        </div>
      </div>
    )
  }

  if (!view) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  const picked = view.me.myChoiceIndex ?? localPicked

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 px-4 py-5 text-white">
      {/* Top status bar */}
      <div className="mx-auto mb-4 flex w-full max-w-lg items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs">
        <div>
          <p className="font-extrabold text-white">{view.me.displayName}</p>
          {view.me.team ? <p className="text-amber-300">{view.me.team}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-base font-black text-amber-400">{view.me.score} đ</p>
          <p className="text-slate-400">
            Hạng #{view.me.rank}/{view.me.totalPlayers}
          </p>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center">
        {view.phase === 'lobby' ? (
          <div className="space-y-3 rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-emerald-400" />
            <h1 className="text-xl font-extrabold">Đã vào phòng {view.joinCode}!</h1>
            <p className="text-sm text-slate-300">{view.pathTitle}</p>
            <p className="text-xs text-slate-400">
              Nhìn lên màn hình lớp và chờ thầy cô bấm Bắt đầu nhé!
            </p>
          </div>
        ) : null}

        {view.phase === 'question' && view.currentQuestion ? (
          view.gameKind === 'golden_bell' && view.me.eliminated ? (
            <div className="space-y-3 rounded-3xl border border-rose-500/40 bg-rose-950/40 p-8 text-center">
              <Bell className="mx-auto h-10 w-10 text-rose-400" />
              <h2 className="text-xl font-extrabold">Em tạm rời sàn Rung chuông vàng</h2>
              <p className="text-sm text-rose-200">
                Theo dõi màn hình lớp và chờ thầy cô bấm Cứu trợ để quay lại thi đấu nhé!
              </p>
            </div>
          ) : picked != null ? (
            <div className="space-y-3 rounded-3xl border border-emerald-500/40 bg-emerald-950/40 p-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
              <h2 className="text-xl font-extrabold">
                Đã khóa đáp án {String.fromCharCode(65 + picked)}!
              </h2>
              <p className="text-sm text-slate-300">Chờ thầy cô mở kết quả trên màn hình...</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center">
                <p className="mb-1 text-xs font-bold text-sky-400">
                  Câu {view.questionIndex + 1}/{view.questionCount}
                </p>
                <p className="text-base font-bold leading-snug">
                  <MathText text={view.currentQuestion.prompt} />
                </p>
              </div>
              <div className="grid gap-3">
                {view.currentQuestion.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={submitting}
                    onClick={() => submitChoice(idx)}
                    className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-4 text-left text-base font-extrabold shadow-sm transition active:scale-[0.98] ${
                      BUTTON_COLORS[idx % BUTTON_COLORS.length]
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/20 text-base font-black">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="flex-1">
                      <MathText text={opt} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )
        ) : null}

        {view.phase === 'reveal' ? (
          <div
            className={`space-y-3 rounded-3xl border-2 p-7 text-center ${
              view.me.myCorrect === true
                ? 'border-emerald-400 bg-emerald-950/50'
                : 'border-rose-400 bg-rose-950/50'
            }`}
          >
            {view.me.myCorrect === true ? (
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
            ) : (
              <XCircle className="mx-auto h-14 w-14 text-rose-400" />
            )}
            <h2 className="text-2xl font-black">
              {view.me.myCorrect === true
                ? 'Chính xác!'
                : view.me.myChoiceIndex == null
                  ? 'Hết giờ rồi!'
                  : 'Chưa đúng rồi!'}
            </h2>
            {view.currentQuestion?.explanation ? (
              <p className="text-sm text-slate-200">
                <MathText text={view.currentQuestion.explanation} />
              </p>
            ) : null}
            <p className="pt-2 text-xs text-slate-400">Chờ thầy cô chuyển sang câu tiếp theo...</p>
          </div>
        ) : null}

        {view.phase === 'ended' ? (
          <div className="space-y-4 rounded-3xl border border-amber-500/40 bg-slate-900 p-7 text-center">
            <Trophy className="mx-auto h-14 w-14 text-amber-400" />
            <h1 className="text-2xl font-black text-amber-300">Trò chơi kết thúc!</h1>
            <p className="text-lg font-bold">
              Em đạt {view.me.score} điểm · Hạng #{view.me.rank}/{view.me.totalPlayers}
            </p>
            <Link
              href={`/lop/${encodeURIComponent(view.classId)}`}
              className="inline-flex rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950"
            >
              Về trang lớp học
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  )
}
