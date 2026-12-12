'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  shouldShowToolbarScrollHint,
  type ToolbarScrollHintState,
} from '../lib/studio-context-helpers'

const TOOLBAR_SCROLL_HINT_STORAGE_KEY = 'nanoai-teacher-toolbar-scroll-hint:v1'

function readHintState(): ToolbarScrollHintState {
  if (typeof window === 'undefined') return { dismissed: false, views: 0 }
  try {
    const raw = window.localStorage.getItem(TOOLBAR_SCROLL_HINT_STORAGE_KEY)
    if (!raw) return { dismissed: false, views: 0 }
    const parsed = JSON.parse(raw) as Partial<ToolbarScrollHintState>
    return {
      dismissed: Boolean(parsed.dismissed),
      views: Number.isFinite(Number(parsed.views)) ? Math.max(0, Math.floor(Number(parsed.views))) : 0,
    }
  } catch {
    return { dismissed: false, views: 0 }
  }
}

function writeHintState(next: ToolbarScrollHintState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(TOOLBAR_SCROLL_HINT_STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

export type ScrollableToolbarRailProps = {
  children: React.ReactNode
  className?: string
  scrollerClassName?: string
  /** Khi true và thanh đang bị tràn ngang -> nhá trượt nhẹ 1 nhịp để mắt giáo viên thấy ngay thanh vuốt được. */
  nudge?: boolean
  /** Báo cho component cha biết thanh này có đang bị tràn ngang hay không. */
  onOverflowChange?: (hasOverflow: boolean) => void
  /** Chặn sự kiện click/pointer lan xuống slide (dùng cho dock nổi). */
  stopPropagation?: boolean
  fadeFromClass?: string
}

/**
 * Thanh cuộn ngang thông minh cho cả Mobile và Desktop:
 * - Tự phát hiện khi nút vượt quá chiều rộng màn hình.
 * - Hiện viền mờ + nút mũi tên ‹ › ở hai mép (bấm mượt bằng chuột trên Desktop hoặc chạm trên Mobile).
 * - Có thể nhá trượt nhẹ 1 nhịp ở vài lần đầu mở giúp giáo viên nhận ra ngay.
 */
export function ScrollableToolbarRail({
  children,
  className,
  scrollerClassName,
  nudge = false,
  onOverflowChange,
  stopPropagation = false,
  fadeFromClass = 'from-slate-900',
}: ScrollableToolbarRailProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const nudgedRef = useRef(false)
  const overflowReportedRef = useRef<boolean | null>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  const measure = useCallback(() => {
    const el = scrollerRef.current
    if (!el) return
    const overflow = el.scrollWidth - el.clientWidth > 6
    const nextLeft = el.scrollLeft > 4
    const nextRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setCanLeft(nextLeft)
    setCanRight(nextRight)
    if (overflowReportedRef.current !== overflow) {
      overflowReportedRef.current = overflow
      onOverflowChange?.(overflow)
    }
  }, [onOverflowChange])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    measure()
    const raf = window.requestAnimationFrame(measure)
    const onScroll = () => measure()
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure())
      ro.observe(el)
      if (el.firstElementChild) ro.observe(el.firstElementChild)
    }

    return () => {
      window.cancelAnimationFrame(raf)
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
  }, [measure, children])

  useEffect(() => {
    if (!nudge || !canRight || nudgedRef.current) return
    const el = scrollerRef.current
    if (!el || el.scrollLeft > 4) return
    nudgedRef.current = true
    const t1 = window.setTimeout(() => {
      try {
        el.scrollTo({ left: 38, behavior: 'smooth' })
      } catch {
        el.scrollLeft = 38
      }
    }, 550)
    const t2 = window.setTimeout(() => {
      try {
        el.scrollTo({ left: 0, behavior: 'smooth' })
      } catch {
        el.scrollLeft = 0
      }
    }, 1150)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [nudge, canRight])

  const scrollByStep = (delta: number) => {
    const el = scrollerRef.current
    if (!el) return
    try {
      el.scrollBy({ left: delta, behavior: 'smooth' })
    } catch {
      el.scrollLeft += delta
    }
  }

  return (
    <div
      className={cn('relative min-w-0 w-full', className)}
      onPointerDown={stopPropagation ? (e) => e.stopPropagation() : undefined}
      onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
    >
      <div
        ref={scrollerRef}
        className={cn(
          'min-w-0 w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          scrollerClassName
        )}
      >
        {children}
      </div>

      {canLeft ? (
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 z-20 flex items-center bg-gradient-to-r via-slate-900/90 to-transparent pl-1 pr-4',
            fadeFromClass
          )}
        >
          <button
            type="button"
            onClick={() => scrollByStep(-180)}
            className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-sky-400/50 bg-slate-900/95 text-sky-200 shadow-md transition hover:bg-sky-500/30 hover:text-white"
            title="Cuộn sang trái xem thêm nút"
            aria-label="Cuộn thanh công cụ sang trái"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {canRight ? (
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 z-20 flex items-center bg-gradient-to-l via-slate-900/90 to-transparent pl-4 pr-1',
            fadeFromClass
          )}
        >
          <button
            type="button"
            onClick={() => scrollByStep(180)}
            className="pointer-events-auto flex h-6 w-6 animate-pulse items-center justify-center rounded-full border border-amber-400/70 bg-slate-900/95 text-amber-300 shadow-md transition hover:bg-amber-500/30 hover:text-white"
            title="Vuốt hoặc bấm để xem thêm nút bên phải"
            aria-label="Cuộn thanh công cụ sang phải"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function ToolbarScrollCoachmark({
  active,
  narrowLayout,
  tr,
  onEligibilityChange,
}: {
  /** Chỉ bật khi ít nhất 1 thanh công cụ thực sự đang bị tràn ngang trên màn hình hiện tại. */
  active: boolean
  narrowLayout: boolean
  tr: (vi: string, en: string, zh: string, ja: string, ko: string) => string
  onEligibilityChange?: (shouldNudge: boolean) => void
}) {
  const [visible, setVisible] = useState(false)
  const countedThisMountRef = useRef(false)

  useEffect(() => {
    if (!active) return
    if (countedThisMountRef.current) return
    countedThisMountRef.current = true
    const prev = readHintState()
    const nextState: ToolbarScrollHintState = prev.dismissed
      ? prev
      : { dismissed: false, views: prev.views + 1 }
    const show = shouldShowToolbarScrollHint(nextState)
    if (!prev.dismissed && show) {
      writeHintState(nextState)
    }
    setVisible(show)
    onEligibilityChange?.(show)
  }, [active, onEligibilityChange])

  const handleDismiss = () => {
    writeHintState({ dismissed: true, views: 99 })
    setVisible(false)
    onEligibilityChange?.(false)
  }

  if (!active || !visible) return null

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] text-amber-100 sm:px-4 sm:text-xs">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/25 text-amber-300">
          <MoveHorizontal className="h-3.5 w-3.5" />
        </span>
        <p className="min-w-0 leading-snug">
          {narrowLayout
            ? tr(
                'Mẹo: Các thanh công cụ trên/dưới có thể vuốt ngang (hoặc bấm mũi tên ›) để mở thêm nút Ảnh tiết, Ảnh cả bài, Đồng hồ, Bản riêng…',
                'Tip: Swipe the toolbars left/right (or tap ›) to reveal more controls like Lesson visuals, Timer, and Personal copy.',
                '提示：上下工具栏可左右滑动（或点击 ›）查看更多按钮。',
                'ヒント：上下のツールバーは左右にスワイプ（または › をタップ）すると他のボタンが表示されます。',
                '팁: 위/아래 도구 모음을 좌우로 스와이프하거나 › 버튼을 눌러 더 많은 도구를 확인하세요.'
              )
            : tr(
                'Mẹo: Thanh công cụ phía trên có thể kéo ngang hoặc bấm mũi tên ‹ › ở hai mép để xem đủ toàn bộ nút giảng dạy.',
                'Tip: Scroll the toolbar horizontally or click the ‹ › arrows on either side to see all teaching controls.',
                '提示：可横向滚动上方工具栏或点击两侧 ‹ › 箭头查看全部按钮。',
                'ヒント：上のツールバーは横スクロールまたは左右の ‹ › ボタンで全機能を表示できます。',
                '팁: 상단 도구 모음을 가로로 스크롤하거나 양쪽 ‹ › 화살표를 눌러 모든 버튼을 확인하세요.'
              )}
        </p>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        className="shrink-0 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-sm transition hover:bg-amber-300"
      >
        {tr('Đã hiểu', 'Got it', '知道了', '了解しました', '이해했어요')}
      </button>
    </div>
  )
}
