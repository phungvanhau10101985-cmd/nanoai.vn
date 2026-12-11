'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckSquare, Layers, Play, Square } from 'lucide-react'

export type MultiLessonOption = {
  key: string
  curriculumId: string
  lessonNo: number
  label: string
  hasPublishedPath: boolean
}

export function MultiLessonPickerClient({
  classId,
  subjectId,
  teacherId,
  options,
  backHref,
}: {
  classId: string
  subjectId: string
  teacherId: string
  options: MultiLessonOption[]
  backHref: string
}) {
  const router = useRouter()
  const available = options.filter((o) => o.hasPublishedPath)
  const [selected, setSelected] = useState<string[]>(() =>
    available.slice(0, Math.min(4, available.length)).map((o) => o.key)
  )

  const toggle = (key: string) => {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }

  const startMixed = () => {
    if (selected.length === 0) return
    const q = new URLSearchParams({
      subject: subjectId,
      teacher: teacherId,
      lessons: selected.join(','),
    })
    router.push(`/lop/${encodeURIComponent(classId)}/on-bai/on-tong-hop?${q.toString()}`)
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Link
        href={backHref}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Quay lại danh sách ôn bài
      </Link>

      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-foreground">Ôn tổng hợp nhiều tiết trước kiểm tra</h1>
            <p className="text-xs text-muted-foreground">
              Chọn các tiết đã học để trộn thành 1 bài luyện tổng hợp 10–15 phút (tối đa 12 câu).
            </p>
          </div>
        </div>

        {available.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
            Chưa có tiết nào sẵn sàng bài ôn tương tác để trộn tổng hợp.
          </p>
        ) : (
          <>
            <div className="mb-4 space-y-2">
              {available.map((opt) => {
                const checked = selected.includes(opt.key)
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggle(opt.key)}
                    className={`flex w-full items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left text-sm font-medium transition ${
                      checked
                        ? 'border-indigo-500 bg-indigo-50/75 text-indigo-950 dark:bg-indigo-950/40 dark:text-indigo-100'
                        : 'border-border bg-background text-foreground hover:bg-muted/40'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="flex-1 truncate">{opt.label}</span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              disabled={selected.length === 0}
              onClick={startMixed}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              Bắt đầu ôn tổng hợp ({selected.length} tiết đã chọn)
            </button>
          </>
        )}
      </div>
    </div>
  )
}
