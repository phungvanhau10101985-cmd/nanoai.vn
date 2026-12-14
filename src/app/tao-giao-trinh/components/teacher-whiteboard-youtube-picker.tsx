'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { PlaySquare, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { keepEntryFieldInCard, useMobileVisibleFrame } from './use-mobile-visible-frame'
import {
  buildYoutubeEmbedUrl,
  formatYoutubeTimestamp,
  parseYoutubeInput,
  parseYoutubeTimestampSeconds,
} from '../lib/teacher-whiteboard/whiteboard-youtube'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

export type WhiteboardYoutubePickerProps = {
  tr: Tr
  onInsert: (payload: { videoId: string; startSeconds?: number }) => void
  onClose: () => void
}

export function WhiteboardYoutubePicker({ tr, onInsert, onClose }: WhiteboardYoutubePickerProps) {
  const visibleFrame = useMobileVisibleFrame()
  const [rawUrl, setRawUrl] = useState('')
  const [startText, setStartText] = useState('')
  const [startTouched, setStartTouched] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const parsed = useMemo(() => parseYoutubeInput(rawUrl), [rawUrl])

  const effectiveStartSeconds = useMemo(() => {
    if (startText.trim()) {
      return parseYoutubeTimestampSeconds(startText)
    }
    if (!startTouched && parsed?.startSeconds) {
      return parsed.startSeconds
    }
    return undefined
  }, [parsed?.startSeconds, startText, startTouched])

  const handleUrlChange = (next: string) => {
    setRawUrl(next)
    setErrorMsg('')
    const detected = parseYoutubeInput(next)
    if (detected?.startSeconds && !startTouched) {
      setStartText(formatYoutubeTimestamp(detected.startSeconds))
    }
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!parsed) {
      setErrorMsg(
        tr(
          'Link YouTube chưa hợp lệ. Hãy dán link youtube.com/watch?v=..., youtu.be/..., Shorts hoặc mã nhúng.',
          'Invalid YouTube link. Paste a youtube.com/watch?v=..., youtu.be/..., Shorts link, or embed code.',
          'YouTube 链接无效，请粘贴 youtube.com/watch?v=...、youtu.be/...、Shorts 链接或嵌入代码。',
          '無効な YouTube リンクです。youtube.com/watch?v=... や youtu.be/... などを貼り付けてください。',
          '유효하지 않은 YouTube 링크입니다. youtube.com/watch?v=... 또는 youtu.be/... 링크를 붙여넣으세요.',
        ),
      )
      return
    }
    onInsert({
      videoId: parsed.videoId,
      ...(effectiveStartSeconds ? { startSeconds: effectiveStartSeconds } : {}),
    })
  }

  const pinnedStyle = visibleFrame.narrow
    ? {
        position: 'fixed' as const,
        left: 8,
        right: 8,
        top: visibleFrame.top + 8,
        width: 'auto' as const,
        maxHeight: Math.max(240, visibleFrame.height - 16),
        zIndex: 96,
      }
    : undefined

  const dialogCard = (
    <div
      data-wb-entry
      role="dialog"
      aria-modal="true"
      aria-label={tr('Chèn video YouTube', 'Insert YouTube Video', '插入 YouTube 视频', 'YouTube 動画を挿入', 'YouTube 동영상 넣기')}
      className={cn(
        'pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl',
        visibleFrame.narrow
          ? ''
          : 'absolute left-1/2 top-4 z-40 max-h-[calc(100%-6rem)] w-[min(520px,calc(100%-1.5rem))] -translate-x-1/2',
      )}
      style={pinnedStyle}
      onPointerDown={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      onFocusCapture={(event) => {
        const field = event.target
        if (
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        ) {
          keepEntryFieldInCard({ currentTarget: field })
        }
      }}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <PlaySquare className="h-4 w-4 shrink-0 text-rose-600" aria-hidden />
          <p className="truncate text-[13px] font-semibold text-slate-900">
            {tr(
              'Chèn video YouTube vào bảng trắng',
              'Insert YouTube Video onto Whiteboard',
              '将 YouTube 视频插入白板',
              'ホワイトボードに YouTube 動画を挿入',
              '화이트보드에 YouTube 동영상 넣기',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        <div className="space-y-1">
          <label className="block text-[12px] font-medium text-slate-700 md:text-[11.5px]">
            {tr('Đường dẫn video YouTube', 'YouTube video URL', 'YouTube 视频链接', 'YouTube 動画の URL', 'YouTube 동영상 링크')}
          </label>
          <input
            type="text"
            autoFocus={!visibleFrame.narrow}
            value={rawUrl}
            onChange={(e) => handleUrlChange(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/..."
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-900 outline-none focus:border-rose-500 md:h-9 md:text-[12.5px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[12px] font-medium text-slate-700 md:text-[11.5px]">
            {tr('Bắt đầu từ mốc giờ (tuỳ chọn):', 'Start at (optional):', '起始时间（可选）：', '開始位置（任意）：', '시작 시간(선택):')}
          </label>
          <input
            type="text"
            value={startText}
            onChange={(e) => {
              setStartTouched(true)
              setStartText(e.target.value)
            }}
            placeholder={tr('VD: 01:30 hoặc 90', 'e.g. 01:30 or 90', '如 01:30 或 90', '例: 01:30 または 90', '예: 01:30 또는 90')}
            className="h-9 w-40 rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-900 outline-none focus:border-rose-500 md:h-8 md:w-36 md:text-[12px]"
          />
        </div>

        {/* Live Preview */}
        {parsed ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
            <div className="aspect-video w-full">
              <iframe
                key={`${parsed.videoId}:${effectiveStartSeconds ?? 0}`}
                src={buildYoutubeEmbedUrl(parsed.videoId, effectiveStartSeconds)}
                title="YouTube preview"
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>
        ) : (
          <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-[12px] text-slate-500 md:text-[11.5px]">
            {tr(
              'Dán link YouTube để xem trước. Sau khi chèn lên bảng, bạn vừa có thể bấm phát video vừa dùng bút vẽ đè mũi tên/ghi chú trực tiếp lên video.',
              'Paste a YouTube link to preview. Once inserted, you can play the video and draw notes/arrows directly on top of it.',
              '粘贴 YouTube 链接可预览。插入白板后既可播放视频，也可直接用画笔在视频上方标注。',
              'YouTube リンクを貼るとプレビューできます。挿入後は再生しながら上からペンで書き込めます。',
              'YouTube 링크를 붙여넣으면 미리 볼 수 있습니다. 판에 넣은 뒤 재생하면서 그 위에 바로 펜으로 필기할 수 있습니다.',
            )}
          </div>
        )}

        {errorMsg ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-800">
            {errorMsg}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-1.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3.5 text-[12.5px] font-medium text-slate-700 hover:bg-slate-100 md:h-9 md:px-3 md:text-[12px]"
          >
            {tr('Huỷ', 'Cancel', '取消', 'キャンセル', '취소')}
          </button>
          <button
            type="submit"
            disabled={!parsed}
            className="h-10 flex-1 rounded-lg bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white shadow-sm hover:bg-rose-500 disabled:opacity-50 sm:flex-initial md:h-9 md:text-[12px]"
          >
            {tr('Chèn video vào bảng', 'Insert video on board', '插入视频到白板', 'ボードに動画を挿入', '판에 동영상 넣기')}
          </button>
        </div>
      </form>
    </div>
  )

  if (visibleFrame.narrow && typeof document !== 'undefined') {
    return createPortal(
      <div
        className="fixed inset-0 z-[95] bg-black/45 backdrop-blur-[1px]"
        onPointerDown={(event) => {
          event.stopPropagation()
          if (event.target === event.currentTarget) onClose()
        }}
      >
        {dialogCard}
      </div>,
      document.body,
    )
  }

  return dialogCard
}
