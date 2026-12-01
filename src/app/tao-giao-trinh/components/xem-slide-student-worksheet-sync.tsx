'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { getPresentationBroadcastChannelName, PRESENTATION_SYNC_QUERY_KEY } from '../lib/presentation-broadcast'
import { healSequentialReveal, runTypingClockTick, typingCursorPhase } from '../lib/worksheet-answer-segments'
import { typingRevealBus } from '../lib/typing-reveal-bus'

/** Slide payload trình chiếu học sinh — chỉ luồng phiếu bài tập (không trộn chế độ cột phải giáo trình). */
export type WorksheetStudentViewData = {
  content: string
  topic: string
  currentIndex: number
  curriculumId: string | null
  scanExamCode: string | null
  scanWorksheetId: string | null
  slideMode: 'original' | 'shared' | 'personal' | null
  slides: Array<{
    title: string
    blocks?: Array<{ header?: string; content?: string }>
    teacherNotes?: string
    imageUrl?: string
    visualEmbed?: string
    visualLayout?: 1 | 2 | 4
    visualCells?: Array<{ visualEmbed?: string; imageUrl?: string }>
    visualInput1?: string
    visualInput2?: string
    visualInput3?: string
    visualInput4?: string
  }>
  worksheetAnswerReveal: Record<string, number>
  worksheetAnswerTypingEnabled: Record<string, boolean>
  worksheetStemTypingEnabled: boolean
  teacherSlideLeftPane?: 'visual' | 'infographic' | 'whiteboard'
  /** Ẩn cột ảnh, chữ trải hết màn hình. Đồng bộ mọi máy. */
  fullSlide?: boolean
}

function mergeRevealForward(
  prev: Record<string, number> | undefined,
  incoming: unknown
): Record<string, number> {
  const base = prev ?? {}
  if (incoming == null || typeof incoming !== 'object') return base
  let changed = false
  const next = { ...base }
  for (const [key, value] of Object.entries(incoming as Record<string, unknown>)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    if (value > (next[key] ?? 0)) {
      next[key] = value
      changed = true
    }
  }
  return changed ? next : base
}

function sameWorksheetSlides(
  prev: WorksheetStudentViewData['slides'],
  incoming: WorksheetStudentViewData['slides']
): boolean {
  if (prev === incoming) return true
  if (prev.length !== incoming.length) return false
  for (let i = 0; i < prev.length; i++) {
    const a = prev[i]
    const b = incoming[i]
    if ((a.title ?? '') !== (b.title ?? '')) return false
    const ab = a.blocks ?? []
    const bb = b.blocks ?? []
    if (ab.length !== bb.length) return false
    for (let j = 0; j < ab.length; j++) {
      if ((ab[j].header ?? '') !== (bb[j].header ?? '')) return false
      if ((ab[j].content ?? '') !== (bb[j].content ?? '')) return false
    }
  }
  return true
}

type WirePayload = {
  type?: string
  slides?: unknown
  content?: string
  topic?: string
  currentIndex?: number
  curriculumId?: string
  scanExamCode?: string
  scanWorksheetId?: string
  slideMode?: string
  worksheetAnswerReveal?: Record<string, number>
  worksheetAnswerTypingEnabled?: Record<string, boolean>
  worksheetStemTypingEnabled?: boolean
  teacherSlideLeftPane?: string
  fullSlide?: boolean
}

/**
 * Đồng bộ phiếu: postMessage / BroadcastChannel từ GV phiếu.
 * Không xử lý `?share=`, không lưu `studentCurriculumRightMode`.
 */
export function useWorksheetStudentSlideSync(): {
  data: WorksheetStudentViewData | null
  presentationBroadcastSyncId: string | null
} {
  const searchParams = useSearchParams()
  const presentationBroadcastSyncId = searchParams.get(PRESENTATION_SYNC_QUERY_KEY)
  const [data, setData] = useState<WorksheetStudentViewData | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const [typingSpeedMs, setTypingSpeedMs] = useState(55)
  const typingSpeedRef = useRef(typingSpeedMs)
  typingSpeedRef.current = typingSpeedMs
  const progressRef = useRef<Record<string, number>>({})
  const typingAimRef = useRef<Record<string, number> | null>(null)
  const phaseRef = useRef('')
  const typingClockRef = useRef({
    paused: {} as Record<string, boolean>,
    visibility: {} as Record<string, boolean>,
    enabled: {} as Record<string, boolean>,
    typingOn: true,
  })
  const pendingFullSlideRef = useRef<boolean | null>(null)
  const publishProgressRef = useRef<(next: Record<string, number>, react: boolean) => void>(() => {})
  publishProgressRef.current = (next, react) => {
    const d = dataRef.current
    if (!d) return
    const opts = {
      worksheetPresentation: true as const,
      hasCurriculumSegmentTyping: false,
      numberedTitle: false,
      typingEnabled: Object.keys(typingClockRef.current.enabled).length > 0 ? typingClockRef.current.enabled : d.worksheetAnswerTypingEnabled,
      typingPaused: typingClockRef.current.paused,
      answerVisibility: typingClockRef.current.visibility,
    }
    const healed = healSequentialReveal(next, d.slides[d.currentIndex], d.currentIndex, opts)
    progressRef.current = healed
    const phase = typingCursorPhase(d.slides[d.currentIndex], d.currentIndex, healed, opts)
    phaseRef.current = phase
    typingRevealBus.publish(healed, phase)
    if (!react) return
    setData((curr) => (curr ? { ...curr, worksheetAnswerReveal: healed } : curr))
  }

  useEffect(() => {
    const applyWorksheetPayload = (raw: { data?: WirePayload }) => {
      const e = raw.data
      if (e?.type !== 'curriculum-data') return
      const sl = Array.isArray(e.slides) ? e.slides : []
      const wr = e.worksheetAnswerReveal
      const wte = e.worksheetAnswerTypingEnabled
      const wStem = e.worksheetStemTypingEnabled

      setData((prev) => {
        const incomingIndexRaw = typeof e.currentIndex === 'number' ? e.currentIndex : 0
        const maxIndex = Math.max(0, sl.length - 1)
        const incomingIndex = Math.max(0, Math.min(incomingIndexRaw, maxIndex))
        const slides = prev && sameWorksheetSlides(prev.slides, sl as WorksheetStudentViewData['slides'])
          ? prev.slides
          : (sl as WorksheetStudentViewData['slides'])
        const worksheetAnswerReveal = mergeRevealForward(prev?.worksheetAnswerReveal, wr)
        const worksheetAnswerTypingEnabled =
          wte != null && typeof wte === 'object' ? { ...wte } : (prev?.worksheetAnswerTypingEnabled ?? {})
        const worksheetStemTypingEnabled = typeof wStem === 'boolean' ? wStem : (prev?.worksheetStemTypingEnabled ?? true)
        const teacherSlideLeftPane =
          e.teacherSlideLeftPane === 'whiteboard' || e.teacherSlideLeftPane === 'visual' || e.teacherSlideLeftPane === 'infographic'
            ? e.teacherSlideLeftPane
            : prev?.teacherSlideLeftPane
        const fullSlide = typeof e.fullSlide === 'boolean' ? e.fullSlide : (pendingFullSlideRef.current ?? prev?.fullSlide)
        if (
          prev &&
          prev.slides === slides &&
          prev.currentIndex === incomingIndex &&
          prev.worksheetAnswerReveal === worksheetAnswerReveal &&
          prev.worksheetStemTypingEnabled === worksheetStemTypingEnabled &&
          prev.teacherSlideLeftPane === teacherSlideLeftPane &&
          prev.fullSlide === fullSlide
        ) {
          return prev
        }
        return {
          content: e.content ?? '',
          topic: e.topic ?? '',
          currentIndex: incomingIndex,
          curriculumId: typeof e.curriculumId === 'string' ? e.curriculumId : null,
          scanExamCode: typeof e.scanExamCode === 'string' ? e.scanExamCode : null,
          scanWorksheetId: typeof e.scanWorksheetId === 'string' ? e.scanWorksheetId : null,
          slideMode:
            e.slideMode === 'personal' || e.slideMode === 'shared' || e.slideMode === 'original' ? e.slideMode : null,
          slides,
          worksheetAnswerReveal,
          worksheetAnswerTypingEnabled,
          worksheetStemTypingEnabled,
          teacherSlideLeftPane,
          fullSlide,
        }
      })
    }

    const applyAnswerRevealOnly = (payload: {
      worksheetAnswerReveal?: unknown
      worksheetAnswerTypingEnabled?: unknown
      worksheetAnswerTypingPaused?: unknown
      answerVisibility?: unknown
      typingSpeedMs?: unknown
      typingOn?: unknown
      control?: unknown
      typingExact?: unknown
    }) => {
      const wr = payload.worksheetAnswerReveal
      const wte = payload.worksheetAnswerTypingEnabled
      const clock = typingClockRef.current
      const pausedIn = payload.worksheetAnswerTypingPaused
      const pausedObj = pausedIn && typeof pausedIn === 'object' ? pausedIn as Record<string, boolean> : null
      if (payload.control === true && pausedObj) clock.paused = pausedObj
      else if (pausedObj) clock.paused = pausedObj
      if (payload.control === true && payload.answerVisibility && typeof payload.answerVisibility === 'object') {
        clock.visibility = payload.answerVisibility as Record<string, boolean>
      }
      if (typeof payload.typingOn === 'boolean') clock.typingOn = payload.typingOn
      if (typeof payload.typingSpeedMs === 'number' && payload.typingSpeedMs >= 15 && payload.typingSpeedMs <= 180) {
        setTypingSpeedMs(payload.typingSpeedMs)
      }
      if (wte != null && typeof wte === 'object') clock.enabled = { ...(wte as Record<string, boolean>) }
      const held = Object.values(clock.paused).some(Boolean)
      if (wr != null && typeof wr === 'object') {
        const incoming = wr as Record<string, number>
        const exact = payload.control === true && payload.typingExact === true
        if (!(held && payload.control !== true)) typingAimRef.current = incoming
        if (exact && !(held && payload.control !== true)) publishProgressRef.current(incoming, true)
      }
      setData((d) => {
        if (!d) return d
        let enabled = d.worksheetAnswerTypingEnabled
        if (wte != null && typeof wte === 'object') {
          const incomingEnabled = wte as Record<string, boolean>
          const keys = new Set([...Object.keys(d.worksheetAnswerTypingEnabled), ...Object.keys(incomingEnabled)])
          let same = true
          for (const key of keys) {
            if ((d.worksheetAnswerTypingEnabled[key] !== false) !== (incomingEnabled[key] !== false)) {
              same = false
              break
            }
          }
          if (!same) enabled = { ...incomingEnabled }
        } else if (typeof payload.typingOn === 'boolean') {
          const on = payload.typingOn
          const nextEnabled = Object.fromEntries(Object.keys(d.worksheetAnswerTypingEnabled).map((k) => [k, on]))
          const changed = Object.keys(d.worksheetAnswerTypingEnabled).some((k) => (d.worksheetAnswerTypingEnabled[k] !== false) !== on)
          if (changed) enabled = nextEnabled
        }
        const stem = typeof payload.typingOn === 'boolean' ? payload.typingOn : d.worksheetStemTypingEnabled
        if (enabled === d.worksheetAnswerTypingEnabled && stem === d.worksheetStemTypingEnabled) return d
        return {
          ...d,
          worksheetAnswerTypingEnabled: enabled,
          worksheetStemTypingEnabled: stem,
        }
      })
    }

    const applyFullSlide = (raw: { full?: unknown }) => {
      if (typeof raw.full !== 'boolean') return
      const full = raw.full
      pendingFullSlideRef.current = full
      setData((d) => {
        if (!d || d.fullSlide === full) return d
        return { ...d, fullSlide: full }
      })
    }

    const handler = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return
      if (ev.data?.type === 'presentation-full-slide') {
        applyFullSlide(ev.data)
        return
      }
      if (ev.data?.type === 'worksheet-answer-reveal') {
        applyAnswerRevealOnly(ev.data)
        return
      }
      applyWorksheetPayload(ev)
    }

    window.addEventListener('message', handler)
    window.opener?.postMessage({ type: 'request-curriculum' }, window.location.origin)

    const channelName = getPresentationBroadcastChannelName(presentationBroadcastSyncId)
    let channel: BroadcastChannel | null = null
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(channelName)
      channel.addEventListener('message', (event) => {
        if (event.data?.type === 'presentation-full-slide') applyFullSlide(event.data)
        else if (event.data?.type === 'worksheet-answer-reveal') applyAnswerRevealOnly(event.data)
        else applyWorksheetPayload(event)
      })
      channel.postMessage({ type: 'request-curriculum' })
    }

    return () => {
      window.removeEventListener('message', handler)
      channel?.close()
    }
  }, [presentationBroadcastSyncId])

  useEffect(() => {
    let raf = 0
    let acc = 0
    let last = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden) {
        last = now
        acc = 0
        return
      }
      const speed = Math.max(15, typingSpeedRef.current)
      acc += now - last
      last = now
      let budget = 0
      while (acc >= speed && budget < 2) {
        acc -= speed
        budget += 1
      }
      if (acc > speed * 2) acc = speed * 2
      const clock = typingClockRef.current
      if (!clock.typingOn || budget === 0) return
      const d = dataRef.current
      if (!d || d.slides.length === 0) return
      const opts = {
        worksheetPresentation: true as const,
        hasCurriculumSegmentTyping: false,
        numberedTitle: false,
        typingEnabled: Object.keys(clock.enabled).length > 0 ? clock.enabled : d.worksheetAnswerTypingEnabled,
        typingPaused: clock.paused,
        answerVisibility: clock.visibility,
      }
      const slide = d.slides[d.currentIndex]
      const next = runTypingClockTick(progressRef.current, typingAimRef.current, slide, d.currentIndex, opts, budget)
      if (next === progressRef.current) return
      const phase = typingCursorPhase(slide, d.currentIndex, next, opts)
      const boundary = phase !== phaseRef.current
      progressRef.current = next
      phaseRef.current = phase
      typingRevealBus.publish(next, phase)
      if (boundary) setData((curr) => (curr ? { ...curr, worksheetAnswerReveal: next } : curr))
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return { data, presentationBroadcastSyncId }
}
