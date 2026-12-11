import Link from 'next/link'
import { BarChart3, CheckCircle2, ChevronRight, GraduationCap, Sparkles, Star, Users } from 'lucide-react'

export type TeacherOverviewLessonItem = {
  key: string
  label: string
  reportHref: string
  editHref: string
  hasPublishedPath: boolean
  totalStudents: number
  completedCount: number
  masteredCount: number
  needsSupportCount: number
  inProgressCount: number
  notStartedCount: number
}

export type StudentOverviewLessonItem = {
  key: string
  label: string
  playHref: string
  completed: boolean
  bestStars: number
  currentStep: number
  stepCount: number
}

export type AllSubjectsSummaryRow = {
  key: string
  subjectLabel: string
  teacherName: string
  openHref: string | null
  taughtLessonCount: number
  totalSlots: number
  completedSlots: number
  masteredSlots: number
  needsSupportSlots: number
  inProgressSlots: number
  notStartedSlots: number
  avgFirstTryAccuracy: number | null
}

export type RosterStudentLearningRow = {
  userId: string
  name: string
  completedLessons: number
  totalTaughtLessons: number
  masteredLessons: number
  needsSupportLessons: number
  inProgressLessons: number
  totalStars: number
  avgFirstTryAccuracy: number | null
}

function pct(part: number, total: number): number {
  if (total <= 0 || part <= 0) return 0
  return Math.max(2, Math.round((part / total) * 100))
}

function MasteryLegend() {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
        Nắm vững
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
        Chưa vững
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
        Đang ôn dở
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
        Chưa ôn
      </span>
    </div>
  )
}

function StackedMasteryBar({
  total,
  mastered,
  needsSupport,
  inProgress,
}: {
  total: number
  mastered: number
  needsSupport: number
  inProgress: number
}) {
  const denom = Math.max(1, total)
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
      {mastered > 0 ? (
        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct(mastered, denom)}%` }} />
      ) : null}
      {needsSupport > 0 ? (
        <div className="h-full bg-rose-500 transition-all" style={{ width: `${pct(needsSupport, denom)}%` }} />
      ) : null}
      {inProgress > 0 ? (
        <div className="h-full bg-amber-400 transition-all" style={{ width: `${pct(inProgress, denom)}%` }} />
      ) : null}
    </div>
  )
}

/**
 * Trong từng môn học của giáo viên (`/lop/[id]?subject=...&teacher=...`):
 * Học lực ôn tập theo từng bài của đúng môn đó.
 */
export function TeacherClassMasteryOverviewCard({
  subjectLabel,
  items,
  allReviewsHref,
}: {
  subjectLabel: string
  items: TeacherOverviewLessonItem[]
  allReviewsHref: string
}) {
  if (items.length === 0) return null

  return (
    <section className="mb-6 rounded-2xl border border-sky-200/80 bg-card p-4 shadow-sm dark:border-sky-800/60">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Học lực ôn tập · {subjectLabel}
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Theo dõi nhanh học sinh nắm vững / chưa vững theo từng tiết của môn này
            </p>
          </div>
        </div>
        <Link
          href={allReviewsHref}
          className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300"
        >
          Xem tất cả ({items.length}) →
        </Link>
      </div>

      <MasteryLegend />

      <div className="space-y-3">
        {items.slice(0, 4).map((item) => (
          <div key={item.key} className="rounded-xl border border-border bg-muted/20 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{item.label}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                  <span className="font-medium text-foreground">
                    Đã ôn {item.completedCount}/{item.totalStudents} HS
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {item.masteredCount} vững
                  </span>
                  {item.needsSupportCount > 0 ? (
                    <span className="font-semibold text-rose-700 dark:text-rose-300">
                      {item.needsSupportCount} chưa vững
                    </span>
                  ) : null}
                  {item.inProgressCount > 0 ? (
                    <span className="text-amber-700 dark:text-amber-300">
                      {item.inProgressCount} đang ôn
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">{item.notStartedCount} chưa ôn</span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {item.hasPublishedPath ? (
                  <Link
                    href={item.reportHref}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    Báo cáo
                  </Link>
                ) : (
                  <Link
                    href={item.editHref}
                    className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-950 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-100"
                  >
                    Duyệt bài ôn
                  </Link>
                )}
              </div>
            </div>

            <StackedMasteryBar
              total={item.totalStudents}
              mastered={item.masteredCount}
              needsSupport={item.needsSupportCount}
              inProgress={item.inProgressCount}
            />
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * Trong từng môn học của học sinh (`/lop/[id]?subject=...&teacher=...`):
 * Bài mới cần ôn của đúng môn đó.
 */
export function StudentClassReviewBannerCard({
  subjectLabel,
  items,
  allReviewsHref,
}: {
  subjectLabel: string
  items: StudentOverviewLessonItem[]
  allReviewsHref: string
}) {
  if (items.length === 0) return null

  const pending = items.filter((it) => !it.completed)
  const totalStars = items.reduce((sum, it) => sum + it.bestStars, 0)

  if (pending.length === 0) {
    return (
      <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 dark:border-emerald-800/60 dark:bg-emerald-950/30">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="text-xs sm:text-sm">
            <p className="font-bold text-emerald-950 dark:text-emerald-100">
              Bạn đã ôn xong tất cả {items.length} tiết môn {subjectLabel}!
            </p>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-200/80">
              Tổng cộng {totalStars} sao đạt được. Có thể vào ôn nhanh lại để nhớ lâu hơn.
            </p>
          </div>
        </div>
        <Link
          href={allReviewsHref}
          className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-background px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/50 dark:border-emerald-700 dark:text-emerald-100"
        >
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
          Xem bài ôn
        </Link>
      </section>
    )
  }

  return (
    <section className="mb-5 rounded-2xl border border-emerald-300/80 bg-gradient-to-br from-emerald-50/90 to-sky-50/70 p-4 shadow-sm dark:border-emerald-800/70 dark:from-emerald-950/40 dark:to-sky-950/30">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <h2 className="text-sm font-extrabold text-foreground">
            Bài mới cần ôn · {subjectLabel} ({pending.length} tiết)
          </h2>
        </div>
        <Link
          href={allReviewsHref}
          className="text-xs font-semibold text-emerald-800 hover:underline dark:text-emerald-200"
        >
          Tất cả →
        </Link>
      </div>

      <div className="space-y-2">
        {pending.slice(0, 3).map((item) => (
          <div
            key={item.key}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-card/90 px-3.5 py-2.5 dark:border-emerald-800/60"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{item.label}</p>
              <p className="text-[11px] text-muted-foreground">
                {item.currentStep > 0 && item.stepCount > 0
                  ? `Đang ôn dở ${Math.min(item.currentStep, item.stepCount)}/${item.stepCount} bước`
                  : 'Vừa học vừa ôn qua thẻ kiến thức và trò chơi'}
              </p>
            </div>
            <Link
              href={item.playHref}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {item.currentStep > 0 ? 'Ôn tiếp →' : 'Ôn ngay →'}
            </Link>
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * Ngoài màn hình chính của lớp (`/lop/[id]`, không chọn môn cụ thể):
 * Tổng hợp học lực ôn tập của lớp (hoặc của học sinh) trên TẤT CẢ các môn.
 */
export function ClassAllSubjectsLearningSummaryCard({
  isTeacher,
  rows,
  totalStudents,
  rosterHref,
}: {
  isTeacher: boolean
  rows: AllSubjectsSummaryRow[]
  totalStudents: number
  rosterHref: string
}) {
  if (rows.length === 0) return null

  const grandTotalSlots = rows.reduce((s, r) => s + r.totalSlots, 0)
  const grandCompleted = rows.reduce((s, r) => s + r.completedSlots, 0)
  const grandMastered = rows.reduce((s, r) => s + r.masteredSlots, 0)
  const grandWeak = rows.reduce((s, r) => s + r.needsSupportSlots, 0)
  const grandInProg = rows.reduce((s, r) => s + r.inProgressSlots, 0)
  const grandCompletionPct =
    grandTotalSlots > 0 ? Math.round((grandCompleted / grandTotalSlots) * 100) : 0

  return (
    <section className="mb-6 rounded-2xl border border-indigo-200/80 bg-card p-4 shadow-sm dark:border-indigo-800/60">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <GraduationCap className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-foreground">
              {isTeacher
                ? 'Tổng hợp học lực ôn tập tất cả các môn'
                : 'Tổng hợp tiến độ ôn tập tất cả các môn'}
            </h2>
            <p className="text-[11px] text-muted-foreground">
              {isTeacher
                ? `${rows.length} môn đã có tiết ôn · ${totalStudents} học sinh · Hoàn thành chung ${grandCompletionPct}%`
                : `Tổng đã hoàn thành ${grandCompleted}/${grandTotalSlots} tiết trên ${rows.length} môn`}
            </p>
          </div>
        </div>
        {isTeacher ? (
          <Link
            href={rosterHref}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
          >
            <Users className="h-3.5 w-3.5" />
            Xem từng HS →
          </Link>
        ) : null}
      </div>

      {/* 3 chỉ số tổng quan nhanh ở ngoài lớp (sĩ số, số môn, tỉ lệ hoàn thành chung) */}
      {isTeacher ? (
        <div className="mb-3.5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-border bg-muted/25 px-3 py-2">
            <p className="text-[11px] font-medium text-muted-foreground">Sĩ số lớp</p>
            <p className="mt-0.5 text-base font-extrabold text-foreground">{totalStudents} HS</p>
          </div>
          <div className="rounded-xl border border-border bg-muted/25 px-3 py-2">
            <p className="text-[11px] font-medium text-muted-foreground">Môn đã có ôn</p>
            <p className="mt-0.5 text-base font-extrabold text-foreground">{rows.length} môn</p>
          </div>
          <div className="rounded-xl border border-border bg-muted/25 px-3 py-2">
            <p className="text-[11px] font-medium text-muted-foreground">Hoàn thành chung</p>
            <p className="mt-0.5 text-base font-extrabold text-emerald-600 dark:text-emerald-400">
              {grandCompletionPct}%
            </p>
          </div>
        </div>
      ) : null}

      {/* Thanh tổng chung cả lớp / học sinh trên mọi môn */}
      <div className="mb-3">
        <MasteryLegend />
        <StackedMasteryBar
          total={grandTotalSlots}
          mastered={grandMastered}
          needsSupport={grandWeak}
          inProgress={grandInProg}
        />
      </div>

      {/* Từng môn tóm tắt */}
      <div className="space-y-2">
        {rows.map((row) => {
          const pctDone =
            row.totalSlots > 0 ? Math.round((row.completedSlots / row.totalSlots) * 100) : 0
          const inner = (
            <div className="rounded-xl border border-border bg-muted/20 p-3 transition hover:bg-muted/40">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {row.subjectLabel}{' '}
                    <span className="text-xs font-normal text-muted-foreground">
                      · {row.taughtLessonCount} tiết ({row.teacherName})
                    </span>
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                    <span className="font-medium text-foreground">
                      {isTeacher
                        ? `Hoàn thành ${pctDone}% (${row.completedSlots}/${row.totalSlots} lượt)`
                        : `Đã ôn ${row.completedSlots}/${row.totalSlots} tiết`}
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {row.masteredSlots} vững
                    </span>
                    {row.needsSupportSlots > 0 ? (
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        {row.needsSupportSlots} chưa vững
                      </span>
                    ) : null}
                    {row.avgFirstTryAccuracy != null ? (
                      <span className="text-muted-foreground">
                        Đúng lần đầu TB: {row.avgFirstTryAccuracy}%
                      </span>
                    ) : null}
                  </div>
                </div>
                {row.openHref ? (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : null}
              </div>
              <StackedMasteryBar
                total={row.totalSlots}
                mastered={row.masteredSlots}
                needsSupport={row.needsSupportSlots}
                inProgress={row.inProgressSlots}
              />
            </div>
          )

          return row.openHref ? (
            <Link key={row.key} href={row.openHref} className="block">
              {inner}
            </Link>
          ) : (
            <div key={row.key}>{inner}</div>
          )
        })}
      </div>
    </section>
  )
}

/**
 * Trong trang `/lop/[id]/hoc-sinh` (khi không lọc 1 môn):
 * Bảng tổng hợp học lực ôn tập của từng học sinh trên tất cả các môn.
 */
export function RosterAllSubjectsLearningCard({
  rows,
  totalTaughtLessons,
}: {
  rows: RosterStudentLearningRow[]
  totalTaughtLessons: number
}) {
  if (rows.length === 0 || totalTaughtLessons === 0) return null

  const sorted = [...rows].sort((a, b) => {
    if (b.needsSupportLessons !== a.needsSupportLessons) {
      return b.needsSupportLessons - a.needsSupportLessons
    }
    if (b.completedLessons !== a.completedLessons) {
      return b.completedLessons - a.completedLessons
    }
    return a.name.localeCompare(b.name, 'vi')
  })

  return (
    <section className="mb-6 rounded-2xl border border-indigo-200/80 bg-card p-4 shadow-sm dark:border-indigo-800/60">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
          <GraduationCap className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-foreground">
            Học lực ôn tập theo học sinh (tất cả các môn · {totalTaughtLessons} tiết)
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Học sinh có nhiều bài chưa vững được xếp lên đầu để dễ hỗ trợ
          </p>
        </div>
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {sorted.map((stu) => (
          <div
            key={stu.userId}
            className="flex flex-wrap items-center justify-between gap-2 bg-background/60 px-3.5 py-2.5 text-xs"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{stu.name}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                <span className="font-medium text-foreground">
                  Đã ôn {stu.completedLessons}/{stu.totalTaughtLessons} tiết
                </span>
                {stu.masteredLessons > 0 ? (
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {stu.masteredLessons} vững
                  </span>
                ) : null}
                {stu.needsSupportLessons > 0 ? (
                  <span className="font-semibold text-rose-700 dark:text-rose-300">
                    {stu.needsSupportLessons} chưa vững
                  </span>
                ) : null}
                {stu.inProgressLessons > 0 ? (
                  <span className="text-amber-700 dark:text-amber-300">
                    {stu.inProgressLessons} đang ôn
                  </span>
                ) : null}
                {stu.avgFirstTryAccuracy != null ? (
                  <span className="text-muted-foreground">
                    Đúng lần đầu TB: {stu.avgFirstTryAccuracy}%
                  </span>
                ) : null}
              </div>
            </div>
            {stu.totalStars > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                {stu.totalStars}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  )
}
