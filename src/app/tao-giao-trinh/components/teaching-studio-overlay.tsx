'use client'

import React, { useEffect, useState } from 'react'
import { ExternalLink, Loader2, X } from 'lucide-react'

export type StudioOverlaySelectCurriculumPayload = {
  curriculumId: string
  lessonNo: number
  classId?: string
  subject?: string
}

export type TeachingStudioOverlayProps = {
  open: boolean
  title: string
  subtitle?: string
  url: string
  onClose: () => void
  onSelectCurriculum?: (payload: StudioOverlaySelectCurriculumPayload) => void
}

function stripEmbedParam(rawUrl: string): string {
  try {
    const u = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'https://nanoai.vn')
    u.searchParams.delete('embed')
    const qs = u.searchParams.toString()
    return qs ? `${u.pathname}?${qs}${u.hash}` : `${u.pathname}${u.hash}`
  } catch {
    return rawUrl.replace(/[?&]embed=1\b/g, '')
  }
}

/**
 * Lớp phủ mở các tính năng khác (Tạo giáo trình, Ôn tập, Trò chơi, Phiếu BT, Lớp học, Đề thi, BTVN)
 * ngay trên nền Slide giáo trình đang mở — đóng lại là quay về đúng slide, bảng trắng & đồng hồ đang giảng.
 */
export function TeachingStudioOverlay({
  open,
  title,
  subtitle,
  url,
  onClose,
  onSelectCurriculum,
}: TeachingStudioOverlayProps) {
  const [loadedUrl, setLoadedUrl] = useState<string>('')
  const loading = open && Boolean(url) && loadedUrl !== url

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    const onMessage = (event: MessageEvent) => {
      if (typeof window === 'undefined' || event.origin !== window.location.origin) return
      const data = event.data as Record<string, unknown> | null
      if (!data || typeof data !== 'object') return
      if (data.type === 'studio-close-overlay') {
        onClose()
        return
      }
      if (data.type === 'studio-open-curriculum') {
        const curriculumId = typeof data.curriculumId === 'string' ? data.curriculumId.trim() : ''
        if (!curriculumId) return
        const rawLesson = Number(data.lessonNo ?? 1)
        const lessonNo = Number.isFinite(rawLesson) && rawLesson >= 1 ? Math.floor(rawLesson) : 1
        const classId = typeof data.classId === 'string' && data.classId.trim() ? data.classId.trim() : undefined
        const subject = typeof data.subject === 'string' && data.subject.trim() ? data.subject.trim() : undefined
        onSelectCurriculum?.({ curriculumId, lessonNo, classId, subject })
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('message', onMessage)
    }
  }, [open, onClose, onSelectCurriculum])

  if (!open || !url) return null

  const externalHref = stripEmbedParam(url)

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 p-1.5 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative flex h-[95dvh] w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-background text-foreground shadow-2xl">
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-3 text-white sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{title}</p>
            {subtitle ? (
              <p className="hidden truncate text-[11px] text-slate-400 sm:block">{subtitle}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={externalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 sm:inline-flex"
              title="Mở trang này ở tab trình duyệt riêng"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Mở tab riêng</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/50 bg-violet-600/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-500"
            >
              <X className="h-4 w-4" />
              <span>Đóng · Về Slide</span>
            </button>
          </div>
        </div>
        <div className="relative flex-1 bg-background">
          {loading ? (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background/90 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-violet-600" />
              <p className="text-xs font-medium">Đang mở {title.toLowerCase()}…</p>
            </div>
          ) : null}
          <iframe
            key={url}
            src={url}
            title={title}
            onLoad={() => setLoadedUrl(url)}
            className="h-full w-full border-0 bg-background"
            allow="clipboard-read; clipboard-write; microphone; camera; fullscreen"
          />
        </div>
      </div>
    </div>
  )
}
