'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  BellRing,
  BookOpenCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  FilePenLine,
  ScrollText,
  Sparkles,
} from 'lucide-react'
import type { ClassTodoItem } from '@/lib/lop/class-todo-items'

const KIND_STYLE: Record<
  ClassTodoItem['kind'],
  {
    label: string
    badgeClass: string
    ctaClass: string
    icon: typeof ScrollText
  }
> = {
  exam: {
    label: 'Bài thi',
    badgeClass: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200',
    ctaClass: 'bg-indigo-600 text-white hover:bg-indigo-700',
    icon: ScrollText,
  },
  homework: {
    label: 'Bài tập',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
    ctaClass: 'bg-amber-600 text-white hover:bg-amber-700',
    icon: FilePenLine,
  },
  review: {
    label: 'Bài ôn',
    badgeClass: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
    ctaClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    icon: Sparkles,
  },
  grade_essay: {
    label: 'Chấm tự luận',
    badgeClass: 'bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200',
    ctaClass: 'bg-rose-600 text-white hover:bg-rose-700',
    icon: ClipboardCheck,
  },
  review_draft: {
    label: 'Duyệt bài ôn',
    badgeClass: 'bg-violet-100 text-violet-900 dark:bg-violet-950/60 dark:text-violet-200',
    ctaClass: 'bg-violet-600 text-white hover:bg-violet-700',
    icon: BookOpenCheck,
  },
  support_weak: {
    label: 'HS chưa vững',
    badgeClass: 'bg-orange-100 text-orange-900 dark:bg-orange-950/60 dark:text-orange-200',
    ctaClass: 'bg-sky-600 text-white hover:bg-sky-700',
    icon: AlertCircle,
  },
}

const DEFAULT_VISIBLE = 4

export function ClassTodoCard({
  isTeacher,
  scopeLabel,
  showSubjectTag,
  items,
}: {
  isTeacher: boolean
  scopeLabel?: string | null
  showSubjectTag: boolean
  items: ClassTodoItem[]
}) {
  const [activeKind, setActiveKind] = useState<'all' | ClassTodoItem['kind']>('all')
  const [expanded, setExpanded] = useState(false)

  const countsByKind = useMemo(() => {
    const map = new Map<ClassTodoItem['kind'], number>()
    for (const item of items) {
      map.set(item.kind, (map.get(item.kind) ?? 0) + 1)
    }
    return Array.from(map.entries())
  }, [items])

  const filtered = useMemo(() => {
    if (activeKind === 'all') return items
    return items.filter((i) => i.kind === activeKind)
  }, [items, activeKind])

  if (items.length === 0) return null

  const visibleItems = expanded ? filtered : filtered.slice(0, DEFAULT_VISIBLE)
  const hiddenCount = Math.max(0, filtered.length - visibleItems.length)

  return (
    <section className="mb-5 rounded-2xl border border-amber-300/90 bg-gradient-to-br from-amber-50/75 via-card to-card p-3.5 shadow-sm dark:border-amber-700/70 dark:from-amber-950/25 sm:p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
            <BellRing className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-sm font-extrabold text-foreground">
            {isTeacher ? 'Việc cần làm' : 'Công việc cần hoàn thành'}
            {scopeLabel ? ` · ${scopeLabel}` : ''}
          </h2>
          <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-950 dark:text-amber-200">
            {items.length}
          </span>
        </div>
      </div>

      {/* Bộ lọc nhanh theo loại việc khi có từ 2 loại trở lên */}
      {countsByKind.length >= 2 ? (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveKind('all')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              activeKind === 'all'
                ? 'bg-foreground text-background'
                : 'border border-border bg-background text-muted-foreground hover:text-foreground'
            }`}
          >
            Tất cả ({items.length})
          </button>
          {countsByKind.map(([kind, count]) => {
            const st = KIND_STYLE[kind]
            const active = activeKind === kind
            return (
              <button
                key={kind}
                type="button"
                onClick={() => setActiveKind(active ? 'all' : kind)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-foreground text-background'
                    : `${st.badgeClass} opacity-90 hover:opacity-100`
                }`}
              >
                {st.label} ({count})
              </button>
            )
          })}
        </div>
      ) : null}

      <div className="space-y-2">
        {visibleItems.map((item) => {
          const st = KIND_STYLE[item.kind]
          const Icon = st.icon
          return (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-2xs"
            >
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${st.badgeClass}`}
                  >
                    <Icon className="h-3 w-3" />
                    {st.label}
                  </span>
                  {showSubjectTag ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {item.subjectLabel}
                    </span>
                  ) : null}
                </div>
                <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                <p className="text-[11px] text-muted-foreground">{item.subtitle}</p>
              </div>

              <Link
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-2xs transition ${st.ctaClass}`}
              >
                {item.ctaLabel}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )
        })}
      </div>

      {hiddenCount > 0 || (expanded && filtered.length > DEFAULT_VISIBLE) ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-xl border border-border bg-background/80 py-2 text-xs font-semibold text-foreground hover:bg-muted"
        >
          {expanded ? (
            <>
              Thu gọn
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Xem thêm {hiddenCount} việc nữa
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      ) : null}
    </section>
  )
}
