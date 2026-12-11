'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, BookOpen, Loader2, RefreshCw, Sparkles } from 'lucide-react'

export function AutoPrepareLessonClient({
  classId,
  subjectId,
  teacherId,
  curriculumId,
  lessonNo,
  isTeacher,
  slideHref,
  backHref,
  teacherEditorHref,
}: {
  classId: string
  subjectId: string
  teacherId: string
  curriculumId: string
  lessonNo: number
  isTeacher: boolean
  slideHref: string
  backHref: string
  teacherEditorHref: string
}) {
  const router = useRouter()
  const [state, setState] = useState<'loading' | 'no_slides' | 'error'>('loading')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState('loading')
    void fetch('/api/lop/learning/ensure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classId,
        subjectId,
        teacherId,
        curriculumId,
        lessonNo,
      }),
    })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (cancelled) return
        if (data?.ready) {
          router.refresh()
          return
        }
        if (data?.reason === 'no_slides') {
          setState('no_slides')
          return
        }
        setState('error')
      })
      .catch(() => {
        if (!cancelled) setState('error')
      })
    return () => {
      cancelled = true
    }
  }, [classId, subjectId, teacherId, curriculumId, lessonNo, router, retryCount])

  return (
    <div className="app-shell flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md space-y-4 rounded-3xl border border-border bg-card p-6 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
          {state === 'loading' ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : (
            <Sparkles className="h-7 w-7" />
          )}
        </div>

        {state === 'loading' ? (
          <>
            <h1 className="text-lg font-bold text-foreground">
              Đang chuẩn bị bài ôn tương tác Tiết {lessonNo}...
            </h1>
            <p className="text-sm text-muted-foreground">
              Hệ thống đang soạn bộ thẻ nhắc lại kiến thức và trò chơi ôn tập từ slide bài học (chỉ mất khoảng 10 giây cho lần đầu tiên).
            </p>
          </>
        ) : state === 'no_slides' ? (
          <>
            <h1 className="text-lg font-bold text-foreground">Tiết {lessonNo} chưa có slide nguồn</h1>
            <p className="text-sm text-muted-foreground">
              {isTeacher
                ? 'Hãy mở tiết để tạo slide bài giảng trước, bài ôn tương tác sẽ tự động được tạo theo slide.'
                : 'Tiết này chưa có nội dung slide để tạo bài ôn tương tác.'}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-bold text-foreground">Chưa tạo xong bài ôn tương tác</h1>
            <p className="text-sm text-muted-foreground">
              Kết nối tới AI đang tạm bận. Bạn có thể thử lại ngay hoặc xem slide bài học trước.
            </p>
          </>
        )}

        <div className="flex flex-col gap-2.5 pt-2">
          {state === 'error' ? (
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-700"
            >
              <RefreshCw className="h-4 w-4" />
              Thử chuẩn bị lại
            </button>
          ) : null}

          {isTeacher && state !== 'loading' ? (
            <Link
              href={teacherEditorHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-950 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-100"
            >
              <Sparkles className="h-4 w-4" />
              Mở trình soạn lộ trình
            </Link>
          ) : null}

          <Link
            href={slideHref}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <BookOpen className="h-4 w-4" />
            Xem slide bài học
          </Link>

          <Link
            href={backHref}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại danh sách ôn bài
          </Link>
        </div>
      </div>
    </div>
  )
}
