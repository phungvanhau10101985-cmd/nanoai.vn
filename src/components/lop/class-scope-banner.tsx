import Link from 'next/link'
import { ArrowLeft, BookOpen, ChevronRight, Layers } from 'lucide-react'

export type SubjectSwitchOption = {
  subjectId: string
  teacherId: string
  label: string
  teacherName: string
  href: string
  active: boolean
}

const SUBJECT_THEMES = [
  {
    wrapper:
      'border-sky-300/90 bg-gradient-to-r from-sky-50 via-sky-50/50 to-card dark:border-sky-700/80 dark:from-sky-950/50 dark:via-sky-950/20',
    accentBar: 'bg-sky-500',
    iconBox: 'bg-sky-600 text-white',
    badge: 'bg-sky-600 text-white',
    activePill: 'bg-sky-600 text-white border-sky-600',
  },
  {
    wrapper:
      'border-violet-300/90 bg-gradient-to-r from-violet-50 via-violet-50/50 to-card dark:border-violet-700/80 dark:from-violet-950/50 dark:via-violet-950/20',
    accentBar: 'bg-violet-500',
    iconBox: 'bg-violet-600 text-white',
    badge: 'bg-violet-600 text-white',
    activePill: 'bg-violet-600 text-white border-violet-600',
  },
  {
    wrapper:
      'border-emerald-300/90 bg-gradient-to-r from-emerald-50 via-emerald-50/50 to-card dark:border-emerald-700/80 dark:from-emerald-950/50 dark:via-emerald-950/20',
    accentBar: 'bg-emerald-500',
    iconBox: 'bg-emerald-600 text-white',
    badge: 'bg-emerald-600 text-white',
    activePill: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    wrapper:
      'border-amber-300/90 bg-gradient-to-r from-amber-50 via-amber-50/50 to-card dark:border-amber-700/80 dark:from-amber-950/50 dark:via-amber-950/20',
    accentBar: 'bg-amber-500',
    iconBox: 'bg-amber-600 text-white',
    badge: 'bg-amber-600 text-white',
    activePill: 'bg-amber-600 text-white border-amber-600',
  },
  {
    wrapper:
      'border-rose-300/90 bg-gradient-to-r from-rose-50 via-rose-50/50 to-card dark:border-rose-700/80 dark:from-rose-950/50 dark:via-rose-950/20',
    accentBar: 'bg-rose-500',
    iconBox: 'bg-rose-600 text-white',
    badge: 'bg-rose-600 text-white',
    activePill: 'bg-rose-600 text-white border-rose-600',
  },
] as const

export function subjectThemeForId(subjectId: string) {
  let hash = 0
  for (let i = 0; i < subjectId.length; i++) {
    hash = (hash * 31 + subjectId.charCodeAt(i)) >>> 0
  }
  return SUBJECT_THEMES[hash % SUBJECT_THEMES.length]
}

/**
 * Dải nhận diện gọn ở màn NGOÀI LỚP (`/lop/[id]`):
 * Phân biệt rõ đang xem tổng hợp TOÀN LỚP (không lặp lại danh sách môn đã có sẵn ngay bên dưới).
 */
export function ClassAllSubjectsScopeBanner({
  isTeacher,
  subjectCount,
}: {
  isTeacher: boolean
  subjectCount: number
}) {
  return (
    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300/75 bg-slate-100/80 px-3.5 py-2 text-xs dark:border-slate-700/80 dark:bg-slate-900/70">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white dark:bg-slate-200 dark:text-slate-950">
          <Layers className="h-3 w-3" />
          Toàn lớp · Tất cả môn
        </span>
        <span className="text-muted-foreground">
          {isTeacher
            ? 'Tổng hợp chung mọi môn · chọn 1 môn bên dưới để mở không gian riêng'
            : 'Tổng hợp mọi môn · chạm tên môn bên dưới để vào bài ôn & bài tập'}
        </span>
      </div>
      {subjectCount > 0 ? (
        <span className="shrink-0 font-semibold text-foreground/80">{subjectCount} môn</span>
      ) : null}
    </div>
  )
}

/**
 * Thẻ nhận diện nổi bật khi ĐANG Ở TRONG 1 MÔN CỤ THỂ (`/lop/[id]?subject=...&teacher=...`):
 * Màu nhấn riêng theo môn, đường dẫn `Lớp › Môn`, và thanh chuyển nhanh khi có ≥ 2 môn.
 */
export function SubjectWorkspaceBanner({
  classId,
  className,
  schoolName,
  subjectId,
  subjectLabel,
  teacherName,
  isTeacher,
  switchOptions,
}: {
  classId: string
  className: string
  schoolName?: string
  subjectId: string
  subjectLabel: string
  teacherName: string
  isTeacher: boolean
  switchOptions: SubjectSwitchOption[]
}) {
  const theme = subjectThemeForId(subjectId)
  const classHomeHref = `/lop/${encodeURIComponent(classId)}`

  return (
    <div className={`relative mb-5 overflow-hidden rounded-2xl border-2 p-4 shadow-sm ${theme.wrapper}`}>
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${theme.accentBar}`} />

      <div className="pl-2">
        <nav aria-label="Vị trí hiện tại" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
          <Link
            href={classHomeHref}
            className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background/90 px-2.5 py-1 font-semibold text-foreground transition hover:bg-muted"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Lớp {className}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
          <span className={`rounded-lg px-2.5 py-1 font-bold ${theme.badge}`}>
            Môn {subjectLabel}
          </span>
          {schoolName ? (
            <span className="hidden text-[11px] text-muted-foreground sm:inline">· {schoolName}</span>
          ) : null}
        </nav>

        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${theme.iconBox}`}
          >
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold leading-tight text-foreground sm:text-xl">
              {subjectLabel}
            </h1>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {teacherName} · {isTeacher ? 'Không gian giảng dạy riêng môn này' : 'Bài ôn, bài tập & bài thi riêng môn này'}
            </p>
          </div>
        </div>

        {switchOptions.length >= 2 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
            <Link
              href={classHomeHref}
              className="rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-background hover:text-foreground"
            >
              Tất cả môn
            </Link>
            {switchOptions.map((opt) => (
              <Link
                key={`${opt.subjectId}:${opt.teacherId}`}
                href={opt.href}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  opt.active
                    ? theme.activePill
                    : 'border-border bg-background/80 text-foreground hover:bg-background'
                }`}
              >
                {opt.label}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
