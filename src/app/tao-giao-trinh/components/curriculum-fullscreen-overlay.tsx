'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Minimize2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

export type CurriculumFullscreenPayload = {
  title: string
  sections: string[]
  content: string
  highlightIndex: number
  matchRangesBySection?: Array<Array<[number, number]>>
}

export type CurriculumFullscreenPointer = {
  sectionIndex?: number
  relX: number
  relY: number
  click?: boolean
}

export type CurriculumFullscreenScrollMsg = {
  scrollRatio?: number
  sectionIndex?: number
  sectionOffsetPx?: number
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0.5
  return Math.max(0, Math.min(1, v))
}

export function findVisibleCurriculumFsScroller(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  const nodes = Array.from(document.querySelectorAll('[data-curriculum-fs-scroller]')) as HTMLElement[]
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const r = nodes[i].getBoundingClientRect()
    if (r.width >= 20 && r.height >= 20) return nodes[i]
  }
  return null
}

export function readCurriculumFullscreenPointer(
  clientX: number,
  clientY: number,
  scroller: HTMLElement,
): CurriculumFullscreenPointer | null {
  const sr = scroller.getBoundingClientRect()
  if (sr.width < 2 || sr.height < 2) return null
  if (clientX < sr.left || clientX > sr.right || clientY < sr.top || clientY > sr.bottom) return null
  const sections = Array.from(scroller.querySelectorAll('[data-curriculum-fs-section]')) as HTMLElement[]
  for (const el of sections) {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) continue
    if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
      const idx = Number(el.getAttribute('data-curriculum-fs-section'))
      if (Number.isFinite(idx)) {
        return {
          sectionIndex: idx,
          relX: clamp01((clientX - r.left) / r.width),
          relY: clamp01((clientY - r.top) / r.height),
        }
      }
    }
  }
  const body = scroller.querySelector('[data-curriculum-fs-content]') as HTMLElement | null
  const br = body?.getBoundingClientRect()
  if (br && br.width > 2 && br.height > 2 && clientX >= br.left && clientX <= br.right && clientY >= br.top && clientY <= br.bottom) {
    return {
      sectionIndex: -1,
      relX: clamp01((clientX - br.left) / br.width),
      relY: clamp01((clientY - br.top) / br.height),
    }
  }
  return {
    relX: clamp01((clientX - sr.left) / sr.width),
    relY: clamp01((clientY - sr.top) / sr.height),
  }
}

export function clientPointForCurriculumFullscreenPointer(msg: {
  sectionIndex?: number
  relX?: number
  relY?: number
}): { x: number; y: number; anchorEl: HTMLElement | null; scroller: HTMLElement } | null {
  if (typeof msg.relX !== 'number' || typeof msg.relY !== 'number') return null
  const scroller = findVisibleCurriculumFsScroller()
  if (!scroller) return null
  const relX = clamp01(msg.relX)
  const relY = clamp01(msg.relY)
  if (typeof msg.sectionIndex === 'number' && Number.isFinite(msg.sectionIndex) && msg.sectionIndex >= 0) {
    const el = scroller.querySelector(`[data-curriculum-fs-section="${Math.floor(msg.sectionIndex)}"]`) as HTMLElement | null
    const r = el?.getBoundingClientRect()
    if (el && r && r.width > 2 && r.height > 2) {
      return {
        x: r.left + relX * r.width,
        y: r.top + relY * r.height,
        anchorEl: el,
        scroller,
      }
    }
  }
  if (msg.sectionIndex === -1) {
    const body = scroller.querySelector('[data-curriculum-fs-content]') as HTMLElement | null
    const br = body?.getBoundingClientRect()
    if (body && br && br.width > 2 && br.height > 2) {
      return {
        x: br.left + relX * br.width,
        y: br.top + relY * br.height,
        anchorEl: body,
        scroller,
      }
    }
  }
  const sr = scroller.getBoundingClientRect()
  if (sr.width < 2 || sr.height < 2) return null
  return {
    x: sr.left + relX * sr.width,
    y: sr.top + relY * sr.height,
    anchorEl: null,
    scroller,
  }
}

export function readCurriculumFullscreenScroll(scroller: HTMLElement): CurriculumFullscreenScrollMsg {
  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  const scrollRatio = maxScroll > 0 ? clamp01(scroller.scrollTop / maxScroll) : 0
  const sr = scroller.getBoundingClientRect()
  const sections = Array.from(scroller.querySelectorAll('[data-curriculum-fs-section]')) as HTMLElement[]
  let bestIdx: number | undefined
  let bestOffsetPx = 0
  for (const el of sections) {
    const r = el.getBoundingClientRect()
    if (r.bottom >= sr.top + 8) {
      const idx = Number(el.getAttribute('data-curriculum-fs-section'))
      if (Number.isFinite(idx)) {
        bestIdx = idx
        bestOffsetPx = Math.round(sr.top - r.top)
        break
      }
    }
  }
  return {
    scrollRatio,
    ...(typeof bestIdx === 'number' ? { sectionIndex: bestIdx, sectionOffsetPx: bestOffsetPx } : {}),
  }
}

export function applyCurriculumFullscreenScroll(
  scroller: HTMLElement,
  msg: CurriculumFullscreenScrollMsg,
): boolean {
  if (typeof msg.sectionIndex === 'number' && Number.isFinite(msg.sectionIndex) && msg.sectionIndex >= 0) {
    const el = scroller.querySelector(`[data-curriculum-fs-section="${Math.floor(msg.sectionIndex)}"]`) as HTMLElement | null
    if (el) {
      const offset = typeof msg.sectionOffsetPx === 'number' && Number.isFinite(msg.sectionOffsetPx) ? msg.sectionOffsetPx : 0
      const sr = scroller.getBoundingClientRect()
      const er = el.getBoundingClientRect()
      const target = Math.max(0, scroller.scrollTop + (er.top - sr.top) + offset)
      if (Math.abs(scroller.scrollTop - target) > 2) {
        scroller.scrollTop = target
        return true
      }
      return false
    }
  }
  if (typeof msg.scrollRatio === 'number' && Number.isFinite(msg.scrollRatio)) {
    const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
    const target = Math.round(clamp01(msg.scrollRatio) * maxScroll)
    if (Math.abs(scroller.scrollTop - target) > 2) {
      scroller.scrollTop = target
      return true
    }
  }
  return false
}

export function CurriculumFullscreenOverlay({
  payload,
  onClose,
  onScrollSync,
  onLivePointer,
  remoteScrollApplyUntilRef,
  tr,
}: {
  payload: CurriculumFullscreenPayload
  onClose: () => void
  onScrollSync?: (scroll: CurriculumFullscreenScrollMsg) => void
  onLivePointer?: (point: CurriculumFullscreenPointer | null) => void
  remoteScrollApplyUntilRef?: { current: number }
  tr: Tr
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const onLivePointerRef = useRef(onLivePointer)
  onLivePointerRef.current = onLivePointer
  const onScrollSyncRef = useRef(onScrollSync)
  onScrollSyncRef.current = onScrollSync

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    let raf = 0
    let pending: PointerEvent | null = null
    const emit = (e: PointerEvent, click: boolean) => {
      const cb = onLivePointerRef.current
      if (!cb) return
      const pt = readCurriculumFullscreenPointer(e.clientX, e.clientY, scroller)
      if (!pt) return
      cb({ ...pt, click })
    }
    const onMove = (e: PointerEvent) => {
      pending = e
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        const ev = pending
        pending = null
        if (ev) emit(ev, false)
      })
    }
    const onDown = (e: PointerEvent) => emit(e, true)
    const onLeave = () => onLivePointerRef.current?.(null)
    scroller.addEventListener('pointermove', onMove, { passive: true })
    scroller.addEventListener('pointerdown', onDown)
    scroller.addEventListener('pointerleave', onLeave)
    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      scroller.removeEventListener('pointermove', onMove)
      scroller.removeEventListener('pointerdown', onDown)
      scroller.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    let timer = 0
    const onScroll = () => {
      if (remoteScrollApplyUntilRef && Date.now() < remoteScrollApplyUntilRef.current) return
      if (timer) return
      timer = window.setTimeout(() => {
        timer = 0
        onScrollSyncRef.current?.(readCurriculumFullscreenScroll(scroller))
      }, 32)
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (timer) window.clearTimeout(timer)
      scroller.removeEventListener('scroll', onScroll)
    }
  }, [remoteScrollApplyUntilRef])

  return (
    <div
      data-curriculum-fs-overlay
      className="fixed inset-0 z-[105] flex min-h-0 flex-col bg-slate-950 text-slate-100"
    >
      <div className="z-20 flex h-12 w-full shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3 sm:h-14 sm:px-4">
        <span className="min-w-0 truncate text-sm font-medium text-slate-100">
          {payload.title || tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 shrink-0 items-center gap-2 rounded-lg bg-white/15 px-3 text-sm font-medium text-white transition-colors hover:bg-white/25 sm:px-4"
          title={tr('Thu gọn', 'Exit fullscreen', '收起', '閉じる', '닫기')}
        >
          <Minimize2 className="h-4 w-4 sm:hidden" aria-hidden />
          <X className="hidden h-5 w-5 sm:block" aria-hidden />
          <span>{tr('Thu gọn', 'Close', '收起', '閉じる', '닫기')}</span>
        </button>
      </div>
      <div
        ref={scrollerRef}
        data-curriculum-fs-scroller
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain"
      >
        <div
          data-curriculum-fs-content
          className="mx-auto w-full max-w-4xl space-y-3 p-4 text-left sm:p-6"
        >
          {payload.sections.length > 0 ? (
            payload.sections.map((section, i) => {
              const ranges = payload.matchRangesBySection?.[i] ?? []
              const hasMatch = ranges.length > 0
              const parts: ReactNode[] = []
              let lastEnd = 0
              for (const [s, e] of ranges) {
                if (s > lastEnd) parts.push(section.slice(lastEnd, s))
                parts.push(
                  <mark key={`${i}-${s}`} className="rounded bg-amber-400/40 px-0.5 text-amber-100">
                    {section.slice(s, e)}
                  </mark>,
                )
                lastEnd = e
              }
              if (lastEnd < section.length) parts.push(section.slice(lastEnd))
              return (
                <div
                  key={i}
                  data-curriculum-fs-section={i}
                  className={cn(
                    'max-w-full min-w-0 overflow-x-auto rounded-xl p-4 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed transition-all duration-200 text-left',
                    hasMatch
                      ? 'bg-amber-500/10 ring-1 ring-amber-400/40'
                      : i === payload.highlightIndex
                        ? 'bg-amber-500/15 ring-2 ring-amber-400/60 shadow-lg shadow-amber-500/5'
                        : 'bg-slate-800/60',
                  )}
                >
                  <pre className="min-w-0 whitespace-pre-wrap break-words text-left text-[15px] leading-relaxed text-slate-100">
                    {parts.length > 0 ? parts : section}
                  </pre>
                </div>
              )
            })
          ) : (
            <pre
              data-curriculum-fs-section={0}
              className="max-w-full min-w-0 overflow-x-auto rounded-xl bg-slate-800/60 p-4 whitespace-pre-wrap break-words text-left font-sans text-[15px] leading-relaxed text-slate-100"
            >
              {payload.content}
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}
