'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Bell, Gamepad2, Loader2, Play, Trophy, Users, Zap } from 'lucide-react'
import type { LiveGameKind } from '@/lib/db/live-game-pg'

export type LaunchableLessonOption = {
  pathId: string
  lessonNo: number
  label: string
  questionCount: number
}

const GAME_MODES: Array<{
  kind: LiveGameKind
  title: string
  desc: string
  icon: typeof Zap
  activeClass: string
}> = [
  {
    kind: 'speed_quiz',
    title: 'Đua nhanh (Kahoot)',
    desc: 'Trả lời đúng càng nhanh càng nhiều điểm, bảng xếp hạng nhảy trực tiếp sau mỗi câu.',
    icon: Zap,
    activeClass: 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40',
  },
  {
    kind: 'golden_bell',
    title: 'Rung chuông vàng',
    desc: 'Trả lời sai bị loại ngay khỏi sàn đấu. Thầy cô có nút Cứu trợ đưa cả lớp trở lại!',
    icon: Bell,
    activeClass: 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40',
  },
  {
    kind: 'team_battle',
    title: 'Đấu đội',
    desc: 'Tự chia lớp thành 2–4 đội cân bằng. Tính điểm trung bình từng đội nên luôn công bằng.',
    icon: Users,
    activeClass: 'border-sky-500 bg-sky-50/80 dark:bg-sky-950/40',
  },
]

export function LiveGameLauncherClient({
  classId,
  className,
  subjectLabel,
  lessons,
  initialPathId,
  recentGames,
  backHref,
  reviewHref,
}: {
  classId: string
  className: string
  subjectLabel: string
  lessons: LaunchableLessonOption[]
  initialPathId?: string
  recentGames: Array<{
    id: string
    joinCode: string
    gameKind: LiveGameKind
    status: 'live' | 'closed'
    playerCount: number
    createdAt: string
  }>
  backHref: string
  reviewHref?: string
}) {
  const router = useRouter()
  const [selectedPathId, setSelectedPathId] = useState(
    initialPathId && lessons.some((l) => l.pathId === initialPathId)
      ? initialPathId
      : (lessons[0]?.pathId ?? '')
  )
  const [gameKind, setGameKind] = useState<LiveGameKind>('speed_quiz')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleLaunch = async () => {
    if (!selectedPathId || creating) return
    setCreating(true)
    setError(null)
    try {
      const res = await fetch('/api/lop/live-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classId, pathId: selectedPathId, gameKind }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.id) {
        setError(data?.error || 'Không mở được phòng chơi.')
        return
      }
      router.push(`/lop/${encodeURIComponent(classId)}/tro-choi/${encodeURIComponent(data.id)}`)
    } catch {
      setError('Lỗi mạng khi tạo phòng chơi.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <Link
        href={backHref}
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Quay lại môn {subjectLabel}
      </Link>

      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm">
          <Gamepad2 className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
            Trò chơi trực tiếp trên lớp · {subjectLabel}
          </h1>
          <p className="text-xs text-muted-foreground">
            {className} · Chiếu màn hình lớn, học sinh quét QR hoặc nhập mã 6 ký tự trên điện thoại để chơi ngay
          </p>
        </div>
      </div>

      {lessons.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm font-medium text-foreground">
            Chưa có tiết học nào có bài ôn đã xuất bản để mở trò chơi.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Hãy gắn tiết giáo trình hoặc duyệt bài ôn trong mục Ôn bài, bộ câu hỏi trắc nghiệm sẽ tự động sẵn sàng cho cả lớp chơi.
          </p>
          {reviewHref ? (
            <Link
              href={reviewHref}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-sky-700"
            >
              Vào Ôn bài để duyệt tiết →
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
          {/* Bước 1: Chọn tiết */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              1. Chọn bài ôn dùng làm bộ câu hỏi
            </label>
            <div className="space-y-2">
              {lessons.map((l) => {
                const active = selectedPathId === l.pathId
                return (
                  <button
                    key={l.pathId}
                    type="button"
                    onClick={() => setSelectedPathId(l.pathId)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                      active
                        ? 'border-sky-500 bg-sky-50/75 text-sky-950 dark:bg-sky-950/40 dark:text-sky-100'
                        : 'border-border bg-background text-foreground hover:bg-muted/40'
                    }`}
                  >
                    <span className="truncate">{l.label}</span>
                    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                      {l.questionCount} câu
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Bước 2: Chọn chế độ chơi */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              2. Chọn chế độ chơi
            </label>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {GAME_MODES.map((m) => {
                const Icon = m.icon
                const active = gameKind === m.kind
                return (
                  <button
                    key={m.kind}
                    type="button"
                    onClick={() => setGameKind(m.kind)}
                    className={`rounded-2xl border-2 p-3.5 text-left transition ${
                      active ? m.activeClass : 'border-border bg-background hover:bg-muted/30'
                    }`}
                  >
                    <Icon className="mb-2 h-5 w-5 text-foreground" />
                    <p className="text-sm font-bold text-foreground">{m.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m.desc}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {error ? (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            disabled={creating || !selectedPathId}
            onClick={handleLaunch}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-45"
          >
            {creating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
            Mở phòng chiếu lên màn hình lớp →
          </button>
        </div>
      )}

      {/* Lịch sử phòng chơi gần đây */}
      {recentGames.length > 0 ? (
        <section className="mt-6 rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Các phòng chơi gần đây
          </h2>
          <ul className="divide-y divide-border">
            {recentGames.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <span className="font-bold text-foreground">Mã {g.joinCode}</span>{' '}
                  <span className="text-muted-foreground">
                    · {GAME_MODES.find((m) => m.kind === g.gameKind)?.title ?? g.gameKind} ·{' '}
                    {g.playerCount} người chơi
                  </span>
                </div>
                <Link
                  href={`/lop/${encodeURIComponent(classId)}/tro-choi/${encodeURIComponent(g.id)}`}
                  className="rounded-lg border border-border px-2.5 py-1 font-semibold text-foreground hover:bg-muted"
                >
                  {g.status === 'live' ? 'Mở tiếp →' : 'Xem kết quả'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
