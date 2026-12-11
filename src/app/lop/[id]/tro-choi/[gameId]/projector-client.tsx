'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import QRCode from 'qrcode'
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CheckCircle2,
  Eye,
  HeartHandshake,
  Play,
  SkipForward,
  Square,
  Trophy,
  Users,
} from 'lucide-react'
import type { TeacherLiveGameView } from '@/lib/db/live-game-pg'
import { MathText } from '@/components/learning/math-text'

const OPTION_TILE_STYLES = [
  'bg-rose-600 border-rose-400',
  'bg-sky-600 border-sky-400',
  'bg-amber-500 border-amber-300',
  'bg-emerald-600 border-emerald-400',
]

const KIND_LABEL: Record<string, string> = {
  speed_quiz: 'Đua nhanh',
  golden_bell: 'Rung chuông vàng',
  team_battle: 'Đấu đội',
}

export function LiveGameProjectorClient({
  initialView,
  className,
  backHref,
  curriculumHref = '/giao-trinh',
}: {
  initialView: TeacherLiveGameView
  className: string
  backHref: string
  curriculumHref?: string
}) {
  const [view, setView] = useState<TeacherLiveGameView>(initialView)
  const [busy, setBusy] = useState(false)
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [joinFullUrl, setJoinFullUrl] = useState(`/choi/${initialView.joinCode}`)

  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const url = `${origin}/choi/${view.joinCode}`
    setJoinFullUrl(url)
    void QRCode.toDataURL(url, { width: 220, margin: 1 })
      .then((dataUrl) => setQrUrl(dataUrl))
      .catch(() => {})
  }, [view.joinCode])

  useEffect(() => {
    if (view.phase === 'ended') return
    let alive = true
    const tick = async () => {
      try {
        const res = await fetch(`/api/lop/live-game/${encodeURIComponent(view.id)}`, {
          cache: 'no-store',
        })
        const data = await res.json().catch(() => ({}))
        if (alive && res.ok && data?.view) {
          setView(data.view as TeacherLiveGameView)
        }
      } catch {
        // ignore poll errors
      }
    }
    const timer = window.setInterval(() => void tick(), 1500)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [view.id, view.phase])

  const sendAction = async (
    action: 'start_question' | 'reveal' | 'next_question' | 'rescue_all' | 'end_game'
  ) => {
    if (busy) return
    setBusy(true)
    try {
      const res = await fetch(`/api/lop/live-game/${encodeURIComponent(view.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data?.view) {
        setView(data.view as TeacherLiveGameView)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Top projector bar */}
      <header className="border-b border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={curriculumHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-600/80 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-500"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Quay về giáo trình
            </Link>
            <Link
              href={backHref}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Về lớp
            </Link>
            <div>
              <p className="text-sm font-extrabold">
                {KIND_LABEL[view.gameKind]} · {className}
              </p>
              <p className="text-xs text-slate-400">{view.pathTitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 font-mono text-sm font-extrabold tracking-widest text-amber-300">
              MÃ: {view.joinCode}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 font-semibold">
              <Users className="h-4 w-4 text-sky-400" />
              {view.players.length} người chơi
            </span>
            {view.gameKind === 'golden_bell' ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-950/70 px-3 py-1.5 font-bold text-rose-200">
                <Bell className="h-4 w-4 text-rose-400" />
                Còn trên sàn: {view.survivorCount}/{view.players.length}
              </span>
            ) : null}
            {view.phase !== 'ended' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => sendAction('end_game')}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-1.5 font-semibold text-rose-200 hover:bg-rose-900/60"
              >
                <Square className="h-3.5 w-3.5" />
                Kết thúc
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* LOBBY */}
        {view.phase === 'lobby' ? (
          <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
            <div className="flex flex-col items-center rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Học sinh quét QR để vào phòng
              </p>
              {qrUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qrUrl}
                  alt={`QR ${view.joinCode}`}
                  className="my-4 h-52 w-52 rounded-2xl bg-white p-2"
                />
              ) : (
                <div className="my-4 h-52 w-52 animate-pulse rounded-2xl bg-slate-800" />
              )}
              <p className="font-mono text-4xl font-black tracking-[0.2em] text-amber-400">
                {view.joinCode}
              </p>
              <p className="mt-2 break-all text-xs text-slate-400">{joinFullUrl}</p>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900 p-6">
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-extrabold">
                    Phòng chờ ({view.players.length} học sinh đã vào)
                  </h2>
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">
                    {view.questionCount} câu hỏi
                  </span>
                </div>

                {view.players.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
                    Đang chờ học sinh quét mã QR hoặc mở link trên điện thoại...
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {view.players.map((p) => (
                      <span
                        key={p.userId}
                        className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-bold text-white"
                      >
                        {p.displayName}
                        {p.team ? (
                          <span className="ml-1.5 text-xs font-medium text-amber-300">({p.team})</span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => sendAction('start_question')}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-4 text-lg font-black text-slate-950 shadow-lg transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Play className="h-6 w-6" />
                Bắt đầu Câu 1 →
              </button>
            </div>
          </div>
        ) : null}

        {/* QUESTION / REVEAL */}
        {(view.phase === 'question' || view.phase === 'reveal') && view.currentQuestion ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-sky-500/20 px-4 py-1.5 text-sm font-extrabold text-sky-300">
                Câu {view.questionIndex + 1} / {view.questionCount}
              </span>
              <span className="rounded-full bg-slate-800 px-4 py-1.5 text-sm font-bold text-amber-300">
                Đã trả lời: {view.answeredCount} / {view.players.length}
              </span>
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-7 text-center sm:p-10">
              <h1 className="text-2xl font-extrabold leading-snug sm:text-4xl">
                <MathText text={view.currentQuestion.prompt} />
              </h1>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {view.currentQuestion.options.map((opt, idx) => {
                const isReveal = view.phase === 'reveal'
                const isCorrect = isReveal && view.currentQuestion?.correctIndex === idx
                const count = view.distribution[idx] ?? 0
                const pct =
                  view.answeredCount > 0 ? Math.round((count / view.answeredCount) * 100) : 0
                return (
                  <div
                    key={idx}
                    className={`relative overflow-hidden rounded-2xl border-2 p-5 transition-all ${
                      isReveal
                        ? isCorrect
                          ? 'border-emerald-400 bg-emerald-600/90 ring-4 ring-emerald-400/40'
                          : 'border-slate-700 bg-slate-900/60 opacity-55'
                        : OPTION_TILE_STYLES[idx % OPTION_TILE_STYLES.length]
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/25 text-lg font-black">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="text-lg font-bold sm:text-xl">
                          <MathText text={opt} />
                        </span>
                      </div>
                      {isCorrect ? <CheckCircle2 className="h-7 w-7 shrink-0 text-white" /> : null}
                    </div>
                    {isReveal ? (
                      <div className="mt-3">
                        <div className="mb-1 flex justify-between text-xs font-bold">
                          <span>{count} học sinh chọn</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/30">
                          <div
                            className="h-full rounded-full bg-white/90"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>

            {view.phase === 'reveal' && view.currentQuestion.explanation ? (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-4 text-sm text-emerald-100">
                <strong>Giải thích: </strong>
                <MathText text={view.currentQuestion.explanation} />
              </div>
            ) : null}

            {/* Bảng xếp hạng nhanh khi mở đáp án */}
            {view.phase === 'reveal' ? (
              view.gameKind === 'team_battle' && view.teamScores.length > 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Bảng điểm các đội (trung bình mỗi thành viên)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {view.teamScores.map((t, i) => (
                      <div
                        key={t.team}
                        className="flex items-center justify-between rounded-xl bg-slate-800 px-4 py-3"
                      >
                        <span className="font-bold">
                          #{i + 1} {t.team} ({t.memberCount} bạn)
                        </span>
                        <span className="text-lg font-black text-amber-400">{t.avgScore} đ</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Top dẫn đầu
                  </p>
                  <div className="grid gap-2 sm:grid-cols-5">
                    {view.players.slice(0, 5).map((p, i) => (
                      <div
                        key={p.userId}
                        className="rounded-xl bg-slate-800 px-3 py-2 text-center"
                      >
                        <p className="text-xs font-bold text-amber-400">#{i + 1}</p>
                        <p className="truncate text-sm font-bold">{p.displayName}</p>
                        <p className="text-xs text-slate-300">{p.score} đ</p>
                      </div>
                    ))}
                  </div>
                </div>
              )
            ) : null}

            {/* Thanh điều khiển của giáo viên */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {view.phase === 'question' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => sendAction('reveal')}
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-base font-black text-slate-950 hover:bg-amber-300"
                >
                  <Eye className="h-5 w-5" />
                  Khóa & Hiện đáp án
                </button>
              ) : (
                <>
                  {view.gameKind === 'golden_bell' && view.survivorCount < view.players.length ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendAction('rescue_all')}
                      className="inline-flex items-center gap-2 rounded-2xl border border-rose-400 bg-rose-600 px-5 py-3.5 text-sm font-extrabold text-white hover:bg-rose-500"
                    >
                      <HeartHandshake className="h-5 w-5" />
                      Cứu trợ cả lớp vào lại!
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => sendAction('next_question')}
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3.5 text-base font-black text-slate-950 hover:bg-emerald-400"
                  >
                    <SkipForward className="h-5 w-5" />
                    {view.questionIndex + 1 >= view.questionCount
                      ? 'Tổng kết & Vinh danh →'
                      : `Câu tiếp theo (${view.questionIndex + 2}/${view.questionCount}) →`}
                  </button>
                </>
              )}
            </div>
          </div>
        ) : null}

        {/* ENDED PODIUM */}
        {view.phase === 'ended' ? (
          <div className="mx-auto max-w-2xl rounded-3xl border border-amber-500/40 bg-slate-900 p-8 text-center">
            <Trophy className="mx-auto mb-3 h-14 w-14 text-amber-400" />
            <h1 className="text-3xl font-black text-amber-300">Bảng Vinh Danh!</h1>
            <p className="mt-1 text-sm text-slate-400">{view.pathTitle}</p>

            {view.gameKind === 'team_battle' && view.teamScores.length > 0 ? (
              <div className="mt-6 space-y-3">
                {view.teamScores.map((t, i) => (
                  <div
                    key={t.team}
                    className={`flex items-center justify-between rounded-2xl px-5 py-4 ${
                      i === 0 ? 'bg-amber-500/25 ring-2 ring-amber-400' : 'bg-slate-800'
                    }`}
                  >
                    <span className="text-lg font-extrabold">
                      #{i + 1} · {t.team} ({t.memberCount} thành viên)
                    </span>
                    <span className="text-2xl font-black text-amber-300">{t.avgScore} đ</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-6 space-y-2.5">
                {view.players.slice(0, 8).map((p, i) => (
                  <div
                    key={p.userId}
                    className={`flex items-center justify-between rounded-2xl px-5 py-3.5 ${
                      i === 0
                        ? 'bg-amber-500/25 ring-2 ring-amber-400'
                        : i < 3
                          ? 'bg-slate-800'
                          : 'bg-slate-800/50'
                    }`}
                  >
                    <span className="font-extrabold">
                      #{i + 1} · {p.displayName}
                    </span>
                    <span className="text-lg font-black text-amber-300">{p.score} đ</span>
                  </div>
                ))}
              </div>
            )}

            <Link
              href={backHref}
              className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại lớp học
            </Link>
          </div>
        ) : null}
      </main>
    </div>
  )
}
