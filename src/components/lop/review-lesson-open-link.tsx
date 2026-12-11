'use client'

import Link from 'next/link'
import { BarChart3, BookOpen, Gamepad2, Pencil, Sparkles, Star } from 'lucide-react'
import { SubjectNewTag, subjectUnreadRowClass } from '@/components/lop/subject-item-unread'
import { markSubjectItemOpened, type SubjectItemOpenBody } from '@/lib/lop/subject-item-open'

export type TeacherLessonSummaryBadge = {
  totalStudents: number
  completedCount: number
  masteredCount: number
  needsSupportCount: number
  inProgressCount: number
}

function barPct(part: number, total: number): number {
  if (total <= 0 || part <= 0) return 0
  return Math.max(3, Math.round((part / total) * 100))
}

export function ReviewLessonRow({
  href,
  interactiveHref,
  interactiveLabel,
  teacherEditHref,
  teacherEditLabel,
  teacherReportHref,
  teacherGameHref,
  teacherSummary,
  statusBadge,
  stars = 0,
  stepProgressText,
  title,
  openLabel,
  newLabel,
  unopened,
  mark,
}: {
  href: string
  interactiveHref?: string | null
  interactiveLabel?: string
  teacherEditHref?: string | null
  teacherEditLabel?: string
  teacherReportHref?: string | null
  teacherGameHref?: string | null
  teacherSummary?: TeacherLessonSummaryBadge | null
  statusBadge?: { label: string; tone: 'taught' | 'curriculum' } | null
  stars?: number
  stepProgressText?: string | null
  title: string
  openLabel: string
  newLabel: string
  unopened: boolean
  mark: SubjectItemOpenBody | null
}) {
  const onOpen = () => {
    if (mark) markSubjectItemOpened(mark)
  }

  return (
    <li className={`px-4 py-3.5 transition-colors hover:bg-muted/20 ${subjectUnreadRowClass(unopened) ?? ''}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className={`flex flex-wrap items-center gap-1.5 text-sm text-foreground ${unopened ? 'font-bold' : 'font-semibold'}`}>
            <span className="truncate">{title}</span>
            {statusBadge ? (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  statusBadge.tone === 'taught'
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'bg-violet-100 text-violet-900 dark:bg-violet-950/50 dark:text-violet-200'
                }`}
              >
                {statusBadge.label}
              </span>
            ) : null}
            {unopened ? <SubjectNewTag label={newLabel} /> : null}
          </p>

          {teacherSummary ? (
            <div className="mt-1.5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-medium">
                <span className="text-foreground">
                  Đã ôn {teacherSummary.completedCount}/{teacherSummary.totalStudents} HS
                </span>
                <span className="text-emerald-700 dark:text-emerald-300">
                  {teacherSummary.masteredCount} vững
                </span>
                {teacherSummary.needsSupportCount > 0 ? (
                  <span className="font-semibold text-rose-700 dark:text-rose-300">
                    {teacherSummary.needsSupportCount} chưa vững
                  </span>
                ) : null}
                {teacherSummary.inProgressCount > 0 ? (
                  <span className="text-amber-700 dark:text-amber-300">
                    {teacherSummary.inProgressCount} đang ôn
                  </span>
                ) : null}
              </div>
              <div className="flex h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted">
                {teacherSummary.masteredCount > 0 ? (
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${barPct(teacherSummary.masteredCount, teacherSummary.totalStudents)}%` }}
                  />
                ) : null}
                {teacherSummary.needsSupportCount > 0 ? (
                  <div
                    className="h-full bg-rose-500"
                    style={{ width: `${barPct(teacherSummary.needsSupportCount, teacherSummary.totalStudents)}%` }}
                  />
                ) : null}
                {teacherSummary.inProgressCount > 0 ? (
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${barPct(teacherSummary.inProgressCount, teacherSummary.totalStudents)}%` }}
                  />
                ) : null}
              </div>
            </div>
          ) : stars > 0 || stepProgressText ? (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {stars > 0 ? (
                <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${stars}/3 sao`}>
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`h-3.5 w-3.5 ${n <= stars ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground/30'}`}
                    />
                  ))}
                </span>
              ) : null}
              {stepProgressText ? <span>{stepProgressText}</span> : null}
            </div>
          ) : null}
        </div>

        {/* Tối đa 3 nút gọn gàng cho mỗi dòng */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {teacherReportHref ? (
            <Link
              href={teacherReportHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-sky-700"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Báo cáo
            </Link>
          ) : null}

          {teacherGameHref ? (
            <Link
              href={teacherGameHref}
              title="Mở trò chơi trên lớp với bộ câu hỏi của tiết này"
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-amber-600"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Chơi lớp
            </Link>
          ) : null}

          {interactiveHref ? (
            <Link
              href={interactiveHref}
              onClick={onOpen}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {interactiveLabel ?? 'Ôn tương tác'}
            </Link>
          ) : null}

          {teacherEditHref ? (
            <Link
              href={teacherEditHref}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                teacherReportHref
                  ? 'border border-border bg-background text-foreground hover:bg-muted'
                  : 'bg-violet-600 text-white shadow-2xs hover:bg-violet-700'
              }`}
            >
              {teacherReportHref ? <Pencil className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              {teacherEditLabel ?? (teacherReportHref ? 'Sửa' : 'Duyệt bài ôn')}
            </Link>
          ) : null}

          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            onClick={onOpen}
          >
            <BookOpen className="h-3.5 w-3.5" />
            {openLabel}
          </Link>
        </div>
      </div>
    </li>
  )
}
