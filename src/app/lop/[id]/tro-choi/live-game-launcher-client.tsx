'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Bell, BookOpen, Gamepad2, Loader2, Play, RefreshCw, Sparkles, Trophy, Users, Zap } from 'lucide-react'
import type { LiveGameKind } from '@/lib/db/live-game-pg'

export type LaunchableLessonOption = {
  key: string
  curriculumId: string
  lessonNo: number
  pathId: string | null
  label: string
  questionCount: number
  isTaught: boolean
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

export type LaunchableClassOption = {
  classId: string
  className: string
  schoolName: string
}

export function LiveGameLauncherClient({
  classId,
  subjectId,
  className,
  subjectLabel,
  classOptions,
  lessons,
  initialLessonKey,
  recentGames,
  backHref,
  reviewHref,
  curriculaHref,
  returnSlide,
}: {
  classId: string
  subjectId: string
  className: string
  subjectLabel: string
  classOptions: LaunchableClassOption[]
  lessons: LaunchableLessonOption[]
  initialLessonKey?: string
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
  curriculaHref?: string
  returnSlide?: string
}) {
  const router = useRouter()
  const [selectedClassId, setSelectedClassId] = useState(classId)
  const [selectedKey, setSelectedKey] = useState(
    initialLessonKey && lessons.some((l) => l.key === initialLessonKey)
      ? initialLessonKey
      : (lessons[0]?.key ?? '')
  )
  const selectedLesson = lessons.find((l) => l.key === selectedKey) ?? null
  const selectedClass =
    classOptions.find((c) => c.classId === selectedClassId) ??
    { classId, className, schoolName: '' }
  const [gameKind, setGameKind] = useState<LiveGameKind>('speed_quiz')
  const [creating, setCreating] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [regenNotice, setRegenNotice] = useState<string | null>(null)
  const [insufficientCredits, setInsufficientCredits] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRegenerateQuestions = async () => {
    if (regenerating || !selectedLesson) return
    if (
      !window.confirm(
        `Tạo lại toàn bộ câu hỏi trò chơi & bài ôn cho "${selectedLesson.label}" bằng AI? (Phí 0,5 credit)`
      )
    ) {
      return
    }
    setRegenerating(true)
    setError(null)
    setRegenNotice(null)
    setInsufficientCredits(false)
    try {
      const res = await fetch('/api/learning-path/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          curriculumId: selectedLesson.curriculumId,
          lessonNo: selectedLesson.lessonNo,
          regenerate: true,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || 'Không tạo lại được bộ câu hỏi bằng AI.')
        if (res.status === 402 || data?.code === 'INSUFFICIENT_CREDITS') {
          setInsufficientCredits(true)
        }
        return
      }
      setRegenNotice(
        data?.creditsCharged
          ? 'Đã tạo lại bộ câu hỏi trò chơi mới bằng AI (đã trừ 0,5 credit).'
          : 'Đã tạo lại bộ câu hỏi trò chơi mới bằng AI.'
      )
      router.refresh()
    } catch {
      setError('Lỗi mạng khi tạo lại bộ câu hỏi trò chơi.')
    } finally {
      setRegenerating(false)
    }
  }

  const handleLaunch = async () => {
    if (creating) return
    if (!selectedClassId) {
      setError('Vui lòng chọn lớp (bắt buộc) để gắn cho trò chơi.')
      return
    }
    if (!selectedLesson) return
    setCreating(true)
    setError(null)
    try {
      const res = await fetch('/api/lop/live-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: selectedClassId,
          subjectId,
          pathId: selectedLesson.pathId ?? undefined,
          curriculumId: selectedLesson.curriculumId,
          lessonNo: selectedLesson.lessonNo,
          gameKind,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.id) {
        setError(data?.error || 'Không mở được phòng chơi.')
        return
      }
      router.push(
        `/lop/${encodeURIComponent(selectedClassId)}/tro-choi/${encodeURIComponent(data.id)}${returnSlide ? `?returnSlide=${encodeURIComponent(returnSlide)}` : ''}`
      )
    } catch {
      setError('Lỗi mạng khi tạo phòng chơi.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link
          href={returnSlide || curriculaHref || '/giao-trinh'}
          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-950 transition hover:bg-violet-100 dark:border-violet-700/70 dark:bg-violet-950/50 dark:text-violet-100"
        >
          <BookOpen className="h-3.5 w-3.5" />
          ← Quay về giáo trình
        </Link>
        {reviewHref ? (
          <Link
            href={reviewHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-950 transition hover:bg-emerald-100 dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Mở Ôn tập
          </Link>
        ) : null}
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại môn {subjectLabel}
        </Link>
      </div>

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
            Chưa có giáo trình nào đúng môn và khối của lớp này.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tạo hoặc mở một giáo trình cùng môn và khối, các tiết sẽ tự động nạp sẵn vào đây để mở trò chơi trên lớp.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {curriculaHref ? (
              <Link
                href={curriculaHref}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-violet-700"
              >
                Mở Giáo trình của lớp →
              </Link>
            ) : null}
            {reviewHref ? (
              <Link
                href={reviewHref}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Xem mục Ôn bài
              </Link>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
          {/* Bước 1: Chọn lớp gắn cho trò chơi (BẮT BUỘC) */}
          <div className="space-y-2">
            <label
              htmlFor="class-game-target-select"
              className="flex flex-wrap items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground"
            >
              <span>1. Chọn lớp gắn cho trò chơi</span>
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800 dark:bg-rose-950/70 dark:text-rose-200">
                Bắt buộc *
              </span>
            </label>
            <select
              id="class-game-target-select"
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value)
                setError(null)
              }}
              className="h-11 w-full rounded-xl border-2 border-rose-300/80 bg-background px-3.5 text-sm font-semibold text-foreground focus:border-rose-500 focus:outline-none dark:border-rose-700/70"
            >
              <option value="">— Chọn lớp để gắn trò chơi (bắt buộc) —</option>
              {classOptions.map((c) => (
                <option key={c.classId} value={c.classId}>
                  {c.className} · {subjectLabel}
                  {c.schoolName ? ` (${c.schoolName})` : ''}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Trò chơi bắt buộc gắn vào một lớp để lưu điểm và kết quả ôn tập của học sinh về đúng lớp đó.
            </p>
          </div>

          {/* Bước 2: Chọn tiết */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              2. Chọn tiết học dùng làm bộ câu hỏi
            </label>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {lessons.map((l) => {
                const active = selectedKey === l.key
                return (
                  <button
                    key={l.key}
                    type="button"
                    onClick={() => setSelectedKey(l.key)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                      active
                        ? 'border-sky-500 bg-sky-50/75 text-sky-950 dark:bg-sky-950/40 dark:text-sky-100'
                        : 'border-border bg-background text-foreground hover:bg-muted/40'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{l.label}</span>
                      {l.isTaught ? (
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                          Đã lên lớp
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        l.pathId && l.questionCount > 0
                          ? 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                          : 'bg-violet-100/80 text-violet-900 dark:bg-violet-950/60 dark:text-violet-200'
                      }`}
                    >
                      {l.pathId && l.questionCount > 0 ? `${l.questionCount} câu sẵn` : 'Tự tạo khi mở'}
                    </span>
                  </button>
                )
              })}
            </div>
            {selectedLesson ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/25 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Bộ câu hỏi được tạo sẵn tự động từ giáo trình và dùng chung cho mọi giáo viên.
                </span>
                <button
                  type="button"
                  disabled={regenerating || creating}
                  onClick={handleRegenerateQuestions}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-50"
                >
                  {regenerating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Tạo lại câu hỏi AI (0,5 credit)
                </button>
              </div>
            ) : null}
          </div>

          {/* Bước 3: Chọn chế độ chơi */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              3. Chọn chế độ chơi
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

          {regenNotice ? (
            <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              {regenNotice}
            </p>
          ) : null}

          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              <span>{error}</span>
              {insufficientCredits ? (
                <Link
                  href="/nap-credit"
                  className="shrink-0 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Nạp thêm credit →
                </Link>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            disabled={creating || !selectedClassId || !selectedLesson}
            onClick={handleLaunch}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {creating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
            {creating
              ? selectedLesson?.pathId
                ? 'Đang mở phòng chiếu...'
                : 'Đang tạo nhanh bộ câu hỏi & mở phòng...'
              : selectedClassId
                ? `Mở phòng chiếu cho lớp ${selectedClass.className} →`
                : 'Chọn lớp ở bước 1 để mở phòng chiếu'}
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
