'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  Bell,
  BookOpen,
  Gamepad2,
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

function gameKindLabel(kind: LiveGameKind): string {
  if (kind === 'golden_bell') return 'Rung chuông vàng'
  if (kind === 'team_battle') return 'Đấu đội'
  return 'Đua nhanh'
}

export function TroChoiHubClient({
  isSignedIn,
  teacherId,
  targets,
  recentGames,
  studentActiveGames,
}: {
  isSignedIn: boolean
  teacherId: string | null
  targets: TeacherGameHubTarget[]
  recentGames: TeacherGameHubRecentRow[]
  studentActiveGames: ActiveLiveGameBrief[]
}) {
  const router = useRouter()
  const [joinCode, setJoinCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)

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
              Tổ chức Đua nhanh, Rung chuông vàng hoặc Đấu đội ngay từ bài ôn trong giáo trình.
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

      {/* Giáo viên chọn Lớp & Môn để mở trò chơi */}
      {isSignedIn && teacherId ? (
        <section className="mb-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Mở phòng chơi theo lớp &amp; môn của bạn
              </h2>
              <p className="text-xs text-muted-foreground">
                Chọn đúng môn của lớp để chiếu câu hỏi từ các tiết ôn đã xuất bản.
              </p>
            </div>
            <Link
              href="/lop"
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              Quản lý lớp →
            </Link>
          </div>

          {targets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Bạn chưa có lớp/môn giảng dạy nào để mở trò chơi.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tạo lớp và gắn tiết giáo trình để hệ thống tự sinh bộ câu hỏi trò chơi cho cả lớp.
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
            <div className="grid gap-3 sm:grid-cols-2">
              {targets.map((item) => {
                const scope = `subject=${encodeURIComponent(item.subjectId)}&teacher=${encodeURIComponent(teacherId)}`
                const gameHref = `/lop/${encodeURIComponent(item.classId)}/tro-choi?${scope}`
                const reviewHref = `/lop/${encodeURIComponent(item.classId)}/on-bai?${scope}`
                const curriculumHref = `/lop/${encodeURIComponent(item.classId)}/giao-trinh?${scope}`

                return (
                  <div
                    key={`${item.classId}:${item.subjectId}`}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 shadow-2xs transition hover:border-rose-300 dark:border-rose-800/60 dark:bg-rose-950/20"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-base font-extrabold text-foreground">
                          {item.className}
                        </span>
                        <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800 dark:bg-rose-950/70 dark:text-rose-200">
                          {item.subjectLabel || item.subjectId}
                        </span>
                      </div>
                      {item.schoolName ? (
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {item.schoolName}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-muted-foreground">
                        {item.readyPathCount > 0 ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {item.readyPathCount} bài ôn sẵn sàng mở game
                          </span>
                        ) : item.taughtLessonCount > 0 ? (
                          <span>
                            Đã gắn {item.taughtLessonCount} tiết — duyệt bài ôn để mở game
                          </span>
                        ) : (
                          <span>Chưa gắn tiết giáo trình nào cho môn này</span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.activeGame ? (
                        <Link
                          href={`/lop/${encodeURIComponent(item.classId)}/tro-choi/${encodeURIComponent(item.activeGame.id)}`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700"
                        >
                          <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                          Đang mở ({item.activeGame.joinCode}) →
                        </Link>
                      ) : null}

                      {item.readyPathCount > 0 ? (
                        <Link
                          href={gameHref}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-amber-600"
                        >
                          <Gamepad2 className="h-3.5 w-3.5" />
                          {item.activeGame ? 'Phòng mới' : 'Mở trò chơi →'}
                        </Link>
                      ) : item.taughtLessonCount > 0 ? (
                        <Link
                          href={reviewHref}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-sky-600" />
                          Vào Ôn bài duyệt tiết →
                        </Link>
                      ) : (
                        <Link
                          href={curriculumHref}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-violet-600" />
                          Gắn giáo trình cho lớp →
                        </Link>
                      )}
                    </div>
                  </div>
                )
              })}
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
