'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  Gamepad2,
  Loader2,
  Play,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'
import type {
  ActiveLiveGameBrief,
  LiveGameKind,
  TeacherGameHubRecentRow,
  TeacherGameHubTarget,
} from '@/lib/db/live-game-pg'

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

function gameKindLabel(kind: LiveGameKind): string {
  if (kind === 'golden_bell') return 'Rung chuông vàng'
  if (kind === 'team_battle') return 'Đấu đội'
  return 'Đua nhanh'
}

export function TroChoiHubClient({
  isSignedIn,
  teacherId,
  targets,
  initialLessonKey,
  returnSlide,
  returnCurriculumHref = '/giao-trinh',
  reviewSwitchHref,
  recentGames,
  studentActiveGames,
}: {
  isSignedIn: boolean
  teacherId: string | null
  targets: TeacherGameHubTarget[]
  initialLessonKey?: string
  returnSlide?: string
  returnCurriculumHref?: string
  reviewSwitchHref?: string
  recentGames: TeacherGameHubRecentRow[]
  studentActiveGames: ActiveLiveGameBrief[]
}) {
  const router = useRouter()
  const [joinCode, setJoinCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)

  const orderedTargets = useMemo(() => {
    if (!initialLessonKey) return targets
    return [...targets].sort((a, b) => {
      const aHas = a.lessons.some((l) => l.key === initialLessonKey) ? 1 : 0
      const bHas = b.lessons.some((l) => l.key === initialLessonKey) ? 1 : 0
      return bHas - aHas
    })
  }, [targets, initialLessonKey])

  // Bắt buộc chọn lớp khi tạo trò chơi: chỉ tự điền nếu duy nhất 1 lớp khớp
  const [selectedTargetKey, setSelectedTargetKey] = useState<string>(() => {
    if (initialLessonKey) {
      const matching = targets.filter((t) => t.lessons.some((l) => l.key === initialLessonKey))
      if (matching.length === 1) return `${matching[0].classId}:${matching[0].subjectId}`
      return ''
    }
    if (targets.length === 1) return `${targets[0].classId}:${targets[0].subjectId}`
    return ''
  })

  const selectedTarget = useMemo(
    () => orderedTargets.find((t) => `${t.classId}:${t.subjectId}` === selectedTargetKey) ?? null,
    [orderedTargets, selectedTargetKey]
  )

  const [selectedLessonKey, setSelectedLessonKey] = useState<string>(initialLessonKey ?? '')
  const [gameKind, setGameKind] = useState<LiveGameKind>('speed_quiz')
  const [creating, setCreating] = useState(false)
  const [launchError, setLaunchError] = useState<string | null>(null)

  const availableLessons = selectedTarget?.lessons ?? []
  const effectiveLesson =
    availableLessons.find((l) => l.key === selectedLessonKey) ?? availableLessons[0] ?? null

  const handleSelectTarget = (key: string) => {
    setSelectedTargetKey(key)
    setLaunchError(null)
    const nextTarget = orderedTargets.find((t) => `${t.classId}:${t.subjectId}` === key)
    if (!nextTarget) {
      setSelectedLessonKey('')
      return
    }
    if (initialLessonKey && nextTarget.lessons.some((l) => l.key === initialLessonKey)) {
      setSelectedLessonKey(initialLessonKey)
    } else if (!nextTarget.lessons.some((l) => l.key === selectedLessonKey)) {
      setSelectedLessonKey(nextTarget.lessons[0]?.key ?? '')
    }
  }

  const handleLaunch = async () => {
    if (creating) return
    if (!selectedTarget) {
      setLaunchError('Vui lòng chọn lớp (bắt buộc) trước khi mở phòng trò chơi.')
      return
    }
    if (!effectiveLesson) {
      setLaunchError('Lớp này chưa có giáo trình đúng khối/môn để lấy câu hỏi.')
      return
    }
    setCreating(true)
    setLaunchError(null)
    try {
      const res = await fetch('/api/lop/live-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: selectedTarget.classId,
          subjectId: selectedTarget.subjectId,
          pathId: effectiveLesson.pathId ?? undefined,
          curriculumId: effectiveLesson.curriculumId,
          lessonNo: effectiveLesson.lessonNo,
          gameKind,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.id) {
        setLaunchError(data?.error || 'Không mở được phòng chơi.')
        return
      }
      const nextUrl = `/lop/${encodeURIComponent(selectedTarget.classId)}/tro-choi/${encodeURIComponent(data.id)}${returnSlide ? `?returnSlide=${encodeURIComponent(returnSlide)}` : ''}`
      router.push(nextUrl)
    } catch {
      setLaunchError('Lỗi mạng khi tạo phòng chơi.')
    } finally {
      setCreating(false)
    }
  }

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (clean.length < 4) {
      setCodeError('Nhập đủ mã phòng (6 ký tự trên màn hình lớp).')
      return
    }
    setCodeError(null)
    router.push(`/choi/${encodeURIComponent(clean)}`)
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      {/* Thanh chuyển nhanh về Giáo trình / Ôn tập */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link
          href={returnCurriculumHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-950 transition hover:bg-violet-100 dark:border-violet-700/70 dark:bg-violet-950/50 dark:text-violet-100"
        >
          <BookOpen className="h-3.5 w-3.5" />
          ← Quay về giáo trình
        </Link>
        {reviewSwitchHref ? (
          <Link
            href={reviewSwitchHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-950 transition hover:bg-emerald-100 dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Mở Ôn tập
          </Link>
        ) : null}
      </div>

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
            <Gamepad2 className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
              Trò chơi trên lớp
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Tự động nạp tiết từ giáo trình đúng khối &amp; môn. Chọn lớp bắt buộc để gắn kết quả trò chơi về đúng lớp.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                <Zap className="h-3 w-3" /> Đua nhanh
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Bell className="h-3 w-3" /> Rung chuông vàng
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200">
                <Users className="h-3 w-3" /> Đấu đội
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Phòng đang diễn ra trong lớp học sinh */}
      {studentActiveGames.length > 0 ? (
        <section className="mb-6 space-y-2.5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Phòng chơi đang mở trong lớp của bạn
          </p>
          {studentActiveGames.map((g) => (
            <Link
              key={g.id}
              href={`/choi/${encodeURIComponent(g.joinCode)}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-emerald-400 bg-emerald-50/90 p-4 shadow-sm transition hover:bg-emerald-100/80 dark:border-emerald-700 dark:bg-emerald-950/40"
            >
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-emerald-950 dark:text-emerald-100">
                  {g.className} · {g.pathTitle}
                </p>
                <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-200">
                  {gameKindLabel(g.gameKind)} · Mã phòng{' '}
                  <span className="font-mono font-bold">{g.joinCode}</span> · {g.playerCount} bạn đang chơi
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm">
                <Play className="h-3.5 w-3.5" />
                Vào chơi ngay
              </span>
            </Link>
          ))}
        </section>
      ) : null}

      {/* Học sinh nhập mã phòng */}
      <section className="mb-6 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">Học sinh vào phòng bằng mã</h2>
            <p className="text-xs text-muted-foreground">
              Nhập mã 6 ký tự trên màn hình chiếu của thầy cô (không cần quét QR).
            </p>
          </div>
          <form onSubmit={handleJoinByCode} className="flex w-full gap-2 sm:w-auto">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => {
                setJoinCode(e.target.value.toUpperCase())
                if (codeError) setCodeError(null)
              }}
              maxLength={8}
              placeholder="VD: AB12CD"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm font-bold uppercase tracking-widest text-foreground sm:w-36"
            />
            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-2xs transition hover:bg-rose-700"
            >
              Vào chơi
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
        {codeError ? (
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">{codeError}</p>
        ) : null}
      </section>

      {/* Giáo viên tạo & mở trò chơi trực tiếp (Bắt buộc chọn lớp) */}
      {isSignedIn && teacherId ? (
        <section className="mb-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Tạo &amp; mở trò chơi cho lớp
              </h2>
              <p className="text-xs text-muted-foreground">
                Chọn lớp bắt buộc để gắn phòng chơi; các tiết học từ giáo trình của lớp tự động nạp sẵn.
              </p>
            </div>
            <Link
              href="/lop"
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              Quản lý lớp →
            </Link>
          </div>

          {orderedTargets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Bạn chưa có lớp học nào để gắn trò chơi.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tạo lớp (bắt buộc để gắn trò chơi) và giáo trình đúng khối/môn để mở trò chơi trực tiếp trên lớp.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link
                  href="/lop/tao"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
                >
                  Tạo lớp mới
                </Link>
                <Link
                  href="/tao-giao-trinh"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                  Tạo giáo trình
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
              {/* Bước 1: Chọn lớp (BẮT BUỘC) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="hub-game-class-select"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground"
                  >
                    <span>1. Chọn lớp gắn cho trò chơi</span>
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800 dark:bg-rose-950/70 dark:text-rose-200">
                      Bắt buộc *
                    </span>
                  </label>
                  {selectedTarget?.activeGame ? (
                    <Link
                      href={`/lop/${encodeURIComponent(selectedTarget.classId)}/tro-choi/${encodeURIComponent(selectedTarget.activeGame.id)}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                      Đang mở ({selectedTarget.activeGame.joinCode}) →
                    </Link>
                  ) : null}
                </div>

                <select
                  id="hub-game-class-select"
                  value={selectedTargetKey}
                  onChange={(e) => handleSelectTarget(e.target.value)}
                  className="h-11 w-full rounded-xl border-2 border-rose-300/80 bg-background px-3.5 text-sm font-semibold text-foreground focus:border-rose-500 focus:outline-none dark:border-rose-700/70"
                >
                  <option value="">— Chọn lớp để gắn trò chơi (bắt buộc) —</option>
                  {orderedTargets.map((t) => {
                    const key = `${t.classId}:${t.subjectId}`
                    const hasRequested =
                      initialLessonKey && t.lessons.some((l) => l.key === initialLessonKey)
                    return (
                      <option key={key} value={key}>
                        {t.className} · {t.subjectLabel || t.subjectId}
                        {t.schoolName ? ` (${t.schoolName})` : ''} — {t.availableLessonCount} tiết
                        {hasRequested ? ' ★ Khớp tiết đang mở' : ''}
                      </option>
                    )
                  })}
                </select>

                {!selectedTarget ? (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    Bắt buộc chọn lớp để trò chơi gắn đúng sĩ số và lưu kết quả trả lời về báo cáo lớp.
                  </p>
                ) : null}
              </div>

              {/* Bước 2: Chọn tiết học tự động nạp từ giáo trình lớp */}
              {selectedTarget ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      2. Chọn tiết học (tự động nạp từ giáo trình của lớp)
                    </label>
                    <Link
                      href={`/lop/${encodeURIComponent(selectedTarget.classId)}/giao-trinh?subject=${encodeURIComponent(selectedTarget.subjectId)}&teacher=${encodeURIComponent(teacherId)}`}
                      className="text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
                    >
                      Xem giáo trình lớp →
                    </Link>
                  </div>

                  {availableLessons.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center">
                      <p className="text-xs font-medium text-muted-foreground">
                        Lớp {selectedTarget.className} ({selectedTarget.subjectLabel}) chưa có giáo trình đúng khối/môn.
                      </p>
                      <Link
                        href={`/lop/${encodeURIComponent(selectedTarget.classId)}/giao-trinh?subject=${encodeURIComponent(selectedTarget.subjectId)}&teacher=${encodeURIComponent(teacherId)}`}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Tạo hoặc mở giáo trình cho lớp →
                      </Link>
                    </div>
                  ) : (
                    <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                      {availableLessons.map((l) => {
                        const active = effectiveLesson?.key === l.key
                        return (
                          <button
                            key={l.key}
                            type="button"
                            onClick={() => {
                              setSelectedLessonKey(l.key)
                              setLaunchError(null)
                            }}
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
                              {l.pathId && l.questionCount > 0
                                ? `${l.questionCount} câu sẵn`
                                : 'Tự tạo khi mở'}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              ) : null}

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

              {launchError ? (
                <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                  {launchError}
                </p>
              ) : null}

              <button
                type="button"
                disabled={creating || !selectedTarget || !effectiveLesson}
                onClick={handleLaunch}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {creating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
                {creating
                  ? effectiveLesson?.pathId
                    ? 'Đang mở phòng chiếu...'
                    : 'Đang tạo nhanh bộ câu hỏi & mở phòng...'
                  : selectedTarget
                    ? `Mở phòng chiếu cho lớp ${selectedTarget.className} →`
                    : 'Chọn lớp ở bước 1 để mở phòng chiếu'}
              </button>
            </div>
          )}
        </section>
      ) : (
        <div className="mb-6 rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-sm font-semibold text-foreground">
            Bạn là giáo viên muốn tổ chức trò chơi cho lớp?
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Đăng nhập để chọn lớp, chiếu mã QR và xem kết quả trực tiếp của từng học sinh.
          </p>
          <Link
            href="/auth/login?next=/tro-choi"
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
          >
            Đăng nhập giáo viên
          </Link>
        </div>
      )}

      {/* Lịch sử phòng chơi gần đây của giáo viên */}
      {recentGames.length > 0 ? (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Phòng chơi gần đây của bạn
          </h2>
          <ul className="divide-y divide-border">
            {recentGames.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-foreground">{g.className}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-bold text-foreground">
                      {g.joinCode}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        g.status === 'live'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {g.status === 'live' ? 'Đang mở' : 'Đã đóng'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-muted-foreground">
                    {g.pathTitle} · {gameKindLabel(g.gameKind)} · {g.playerCount} người chơi
                  </p>
                </div>
                <Link
                  href={`/lop/${encodeURIComponent(g.classId)}/tro-choi/${encodeURIComponent(g.id)}`}
                  className="shrink-0 rounded-lg border border-border px-2.5 py-1.5 font-semibold text-foreground hover:bg-muted"
                >
                  {g.status === 'live' ? 'Mở màn chiếu →' : 'Xem kết quả'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
