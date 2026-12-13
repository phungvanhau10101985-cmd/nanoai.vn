'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  getPresentationBroadcastChannelName,
  PRESENTATION_SYNC_QUERY_KEY,
  readPresentationSyncSnapshot,
} from '../lib/presentation-broadcast'
import type { SlideInfographic } from '../lib/slide-infographic'
import { healSequentialReveal, runTypingClockTick, typingCursorPhase } from '../lib/worksheet-answer-segments'
import { typingRevealBus } from '../lib/typing-reveal-bus'
import { tr } from './xem-slide-student-ui-locale'

const STUDENT_RUNTIME_CHUNK_SIZE = 2
/** Khớp cửa sổ giáo viên: giữ cụm bên cạnh, không để slide vừa sang chỉ còn tiêu đề. */
const STUDENT_RUNTIME_CHUNK_RADIUS = 1

/** Slide payload trình chiếu học sinh — chỉ luồng giáo trình (không trộn model phiếu). */
export type CurriculumStudentViewData = {
  content: string
  topic: string
  currentIndex: number
  /** Đoạn đang chiếu trong slide hiện tại. */
  activeBlockIndex?: number
  curriculumId: string | null
  subjectId?: string | null
  teacherGender?: 'male' | 'female' | null
  englishAssistEnabled?: boolean
  /** Cùng bậc chữ với giáo viên. */
  gradeLevelId?: string | null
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
    infographic?: SlideInfographic
    assistantImage?: SlideInfographic
  }>
  /** URL ảnh mở rộng từng slide, cùng thứ tự với cửa sổ giáo viên. */
  slideGalleryUrls?: string[]
  /** Đồng bộ từ GV (wire: `worksheetAnswerReveal`) — hiển thị đáp án / gõ trên slide giáo trình */
  answerRevealProgress: Record<string, number>
  answerTypingEnabled: Record<string, boolean>
  studentCurriculumRightMode?: 'single-slide' | 'markdown-all'
  /** Cột trái trình chiếu: Visual / Infographic trong khung (wire: `teacherSlideLeftPane` trên `curriculum-data`) */
  teacherSlideLeftPane?: 'visual' | 'infographic' | 'whiteboard'
  /** Ẩn cột ảnh, chữ trải hết màn hình. Đồng bộ mọi máy. */
  fullSlide?: boolean
  whiteboard?: { objects?: unknown; camera?: unknown; grid?: unknown }
  /** Một infographic cho cả giáo trình (wire: `curriculum-data`) */
  curriculumInfographic?: SlideInfographic
}

type WirePayload = {
  __syncSeq?: number
  type?: string
  slides?: unknown
  content?: string
  topic?: string
  currentIndex?: number
  blockIndex?: number
  curriculumId?: string
  subjectId?: string | null
  teacherGender?: 'male' | 'female' | null
  englishAssistEnabled?: boolean
  gradeLevelId?: string
  slideMode?: string
  worksheetAnswerReveal?: Record<string, number>
  worksheetAnswerTypingEnabled?: Record<string, boolean>
  studentCurriculumRightMode?: string
  teacherSlideLeftPane?: string
  fullSlide?: boolean
  whiteboard?: unknown
  curriculumInfographic?: unknown
  slideGalleryUrls?: unknown
}

function readSlideGalleryUrls(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const urls = raw.map((item) => (typeof item === 'string' ? item.trim() : ''))
  return urls.some((url) => url.length > 0) ? urls : undefined
}

function acceptWire(seen: Set<string>, data: { wireId?: unknown } | null | undefined): boolean {
  const id = data && typeof data.wireId === 'string' ? data.wireId : ''
  if (!id) return true
  if (seen.has(id)) return false
  seen.add(id)
  if (seen.size > 180) {
    const keep = Array.from(seen).slice(-90)
    seen.clear()
    for (const item of keep) seen.add(item)
  }
  return true
}

function keepGalleryUrls(prev: string[] | undefined, incoming: string[] | undefined): string[] | undefined {
  if (!incoming) return prev
  if (!prev || prev.length !== incoming.length) return incoming
  for (let i = 0; i < prev.length; i += 1) {
    if (prev[i] !== incoming[i]) return incoming
  }
  return prev
}

function slideListSig(slides: CurriculumStudentViewData['slides']): string {
  let out = ''
  for (const s of slides) {
    out += `${s.title}\n${s.imageUrl ?? ''}\n${s.visualEmbed ?? ''}\n${s.infographic?.imageUrl ?? ''}\n${s.assistantImage?.imageUrl ?? ''}\n`
    const blocks = s.blocks
    if (blocks) {
      for (const b of blocks) out += `${b.header ?? ''}|${b.content ?? ''}\n`
    }
    const cells = s.visualCells
    if (cells) {
      for (const cell of cells) out += `${cell.imageUrl ?? ''}|${cell.visualEmbed ?? ''}\n`
    }
    out += '\u0001'
  }
  return out
}

function sameBoolRecord(a: Record<string, boolean>, b: Record<string, boolean>): boolean {
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  for (const k of ka) {
    if (a[k] !== b[k]) return false
  }
  return true
}

/** Payload lặp khi mở cửa sổ học sinh không được đổi mảng slide — đổi mảng thì thẻ chữ nháy. */
function sameSlideList(a: CurriculumStudentViewData['slides'], b: CurriculumStudentViewData['slides']): boolean {
  return a.length === b.length && slideListSig(a) === slideListSig(b)
}

function slideHasTypedBody(slide: CurriculumStudentViewData['slides'][number] | undefined): boolean {
  if (!slide) return false
  if (Array.isArray(slide.blocks) && slide.blocks.length > 0) return true
  // Slide cũ có thể còn trường content ngoài kiểu hiện tại.
  const legacy = (slide as { content?: unknown }).content
  return typeof legacy === 'string' && Boolean(legacy.trim())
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

function compactSlidesForStudentRuntime(
  slides: CurriculumStudentViewData['slides'],
  currentIndex: number,
  keepFullTextForAllSlides: boolean,
): CurriculumStudentViewData['slides'] {
  if (!Array.isArray(slides) || slides.length <= 0) return []
  const chunkSize = STUDENT_RUNTIME_CHUNK_SIZE
  const radius = STUDENT_RUNTIME_CHUNK_RADIUS
  const currentChunk = Math.floor(Math.max(0, currentIndex) / chunkSize)
  const keepStart = Math.max(0, (currentChunk - radius) * chunkSize)
  const keepEnd = Math.min(slides.length - 1, ((currentChunk + radius + 1) * chunkSize) - 1)

  return slides.map((row, idx) => {
    const s = (row ?? {}) as CurriculumStudentViewData['slides'][number]
    if (idx >= keepStart && idx <= keepEnd) return s
    return {
      title: typeof s.title === 'string' ? s.title : '',
      blocks: keepFullTextForAllSlides ? (Array.isArray(s.blocks) ? s.blocks : []) : undefined,
      teacherNotes: '',
      imageUrl: undefined,
      visualEmbed: undefined,
      visualLayout: undefined,
      visualCells: undefined,
      visualInput1: undefined,
      visualInput2: undefined,
      visualInput3: undefined,
      visualInput4: undefined,
      infographic: undefined,
      // Giữ ảnh trợ giảng để cột trái đổi theo khi cuộn Chuỗi slide.
      assistantImage: s.assistantImage,
    }
  })
}

/**
 * Đồng bộ giáo trình: `?share=`, postMessage/BroadcastChannel.
 * Không đọc/ghi field phiếu (`worksheetStemTypingEnabled`, cờ `worksheetId` trên wire).
 */
export function useCurriculumStudentSlideSync(locale: 'vi' | 'en' | 'zh' | 'ja' | 'ko'): {
  data: CurriculumStudentViewData | null
  shareError: string | null
  shareLoading: boolean
  presentationBroadcastSyncId: string | null
} {
  const searchParams = useSearchParams()
  const shareCode = searchParams.get('share')
  const presentationBroadcastSyncId = searchParams.get(PRESENTATION_SYNC_QUERY_KEY)
  const [data, setData] = useState<CurriculumStudentViewData | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const [shareError, setShareError] = useState<string | null>(null)
  const [shareLoading, setShareLoading] = useState(() => !!searchParams.get('share'))
  const [typingSpeedMs, setTypingSpeedMs] = useState(55)
  const typingSpeedRef = useRef(typingSpeedMs)
  typingSpeedRef.current = typingSpeedMs
  const progressRef = useRef<Record<string, number>>({})
  const typingAimRef = useRef<Record<string, number> | null>(null)
  const phaseRef = useRef('')
  const processedSyncSeqRef = useRef<Set<number>>(new Set())
  const seenWireRef = useRef<Set<string>>(new Set())
  const typingClockRef = useRef({
    armed: false,
    lastTeacherAt: 0,
    paused: {} as Record<string, boolean>,
    visibility: {} as Record<string, boolean>,
  })
  const slideHoldRef = useRef<{ index: number; until: number } | null>(null)
  const followedSlideRef = useRef(-1)
  const phoneBoundRef = useRef(false)
  const pendingFullSlideRef = useRef<boolean | null>(null)
  const publishProgressRef = useRef<(next: Record<string, number>, react: boolean) => void>(() => {})
  publishProgressRef.current = (next, react) => {
    const d = dataRef.current
    if (!d) return
    const opts = {
      worksheetPresentation: false as const,
      hasCurriculumSegmentTyping: true,
      numberedTitle: d.studentCurriculumRightMode === 'markdown-all',
      typingEnabled: d.answerTypingEnabled,
      typingPaused: typingClockRef.current.paused,
      answerVisibility: typingClockRef.current.visibility,
      activeBlockIndex: d.activeBlockIndex ?? 0,
    }
    const healed = healSequentialReveal(next, d.slides[d.currentIndex], d.currentIndex, opts)
    progressRef.current = healed
    const phase = typingCursorPhase(d.slides[d.currentIndex], d.currentIndex, healed, opts)
    phaseRef.current = phase
    typingRevealBus.publish(healed, phase)
    if (!react) return
    setData((curr) => (curr ? { ...curr, answerRevealProgress: healed } : curr))
  }

  useEffect(() => {
    if (shareCode) {
      setShareLoading(true)
      setShareError(null)
      fetch(`/api/giao-trinh/share/${encodeURIComponent(shareCode)}`)
        .then((r) => r.json())
        .then((res) => {
          if (res.error) {
            setShareError(res.error)
            setData(null)
          } else {
            const sl = Array.isArray(res.slides) ? res.slides : []
            const compactedSlides = compactSlidesForStudentRuntime(sl, 0, false)
            setData({
              content: compactedSlides.length > 0 ? '' : (res.content ?? ''),
              topic: res.topic ?? '',
              currentIndex: 0,
              curriculumId: res.curriculumId ?? null,
              slideMode:
                res.slideMode === 'personal' || res.slideMode === 'shared' || res.slideMode === 'original'
                  ? res.slideMode
                  : null,
              slides: compactedSlides,
              answerRevealProgress: {},
              answerTypingEnabled: {},
            })
          }
        })
        .catch(() => {
          setShareError(tr(locale, 'Lỗi tải dữ liệu', 'Failed to load', '加载失败', '読み込みエラー', '로드 실패'))
          setData(null)
        })
        .finally(() => setShareLoading(false))
      return
    }

    const applyCurriculumPayload = (raw: { data?: WirePayload }) => {
      const e = raw.data
      if (e?.type !== 'curriculum-data') return
      const seq = e.__syncSeq
      if (typeof seq === 'number' && Number.isFinite(seq)) {
        if (processedSyncSeqRef.current.has(seq)) return
        processedSyncSeqRef.current.add(seq)
        if (processedSyncSeqRef.current.size > 120) {
          const arr = Array.from(processedSyncSeqRef.current).sort((a, b) => a - b)
          processedSyncSeqRef.current = new Set(arr.slice(-60))
        }
      }
      const sl = Array.isArray(e.slides) ? e.slides : []
      const scmRaw = e.studentCurriculumRightMode
      const studentCurriculumRightMode =
        scmRaw === 'markdown-all' || scmRaw === 'single-slide' ? 'markdown-all' : undefined
      const wr = e.worksheetAnswerReveal
      const wte = e.worksheetAnswerTypingEnabled

      setData((prev) => {
        const incomingIndexRaw = typeof e.currentIndex === 'number' ? e.currentIndex : 0
        const maxIndex = Math.max(0, sl.length - 1)
        const hold = slideHoldRef.current
        const preferred = hold && Date.now() < hold.until ? hold.index : incomingIndexRaw
        const incomingIndex = Math.max(0, Math.min(preferred, maxIndex))
        const keepFullTextForAllSlides = (studentCurriculumRightMode ?? prev?.studentCurriculumRightMode) === 'markdown-all'
        const compactedSlides = compactSlidesForStudentRuntime(sl, incomingIndex, keepFullTextForAllSlides)
        let nextCurriculumInfographic = prev?.curriculumInfographic
        if (Object.prototype.hasOwnProperty.call(e, 'curriculumInfographic')) {
          const ci = e.curriculumInfographic
          if (ci && typeof ci === 'object' && typeof (ci as SlideInfographic).imageUrl === 'string') {
            const incomingInfo = ci as SlideInfographic
            nextCurriculumInfographic =
              prev?.curriculumInfographic && prev.curriculumInfographic.imageUrl === incomingInfo.imageUrl
                ? prev.curriculumInfographic
                : incomingInfo
          } else {
            nextCurriculumInfographic = undefined
          }
        } else if (prev == null && Array.isArray(sl)) {
          for (const row of sl) {
            const inf = (row as { infographic?: SlideInfographic }).infographic
            if (inf && typeof inf.imageUrl === 'string') {
              nextCurriculumInfographic = inf
              break
            }
          }
        }
        const nextContent = compactedSlides.length > 0 ? '' : (e.content ?? '')
        const nextTopic = e.topic ?? ''
        const nextActiveBlockIndex = typeof e.blockIndex === 'number' && Number.isFinite(e.blockIndex)
          ? Math.max(0, Math.floor(e.blockIndex))
          : (prev?.activeBlockIndex ?? 0)
        const nextCurriculumId = typeof e.curriculumId === 'string' ? e.curriculumId : null
        const nextSubjectId = typeof e.subjectId === 'string' && e.subjectId.trim()
          ? e.subjectId.trim()
          : (prev?.subjectId ?? null)
        const nextTeacherGender: 'male' | 'female' | null =
          e.teacherGender === 'male' || e.teacherGender === 'female'
            ? e.teacherGender
            : (prev?.teacherGender ?? null)
        const nextEnglishAssistEnabled =
          typeof e.englishAssistEnabled === 'boolean'
            ? e.englishAssistEnabled
            : Boolean(prev?.englishAssistEnabled)
        const nextGradeLevelId = typeof e.gradeLevelId === 'string' && e.gradeLevelId.trim()
          ? e.gradeLevelId.trim()
          : (prev?.gradeLevelId ?? null)
        const nextSlideMode: CurriculumStudentViewData['slideMode'] =
          e.slideMode === 'personal' || e.slideMode === 'shared' || e.slideMode === 'original' ? e.slideMode : null
        const nextSlides = prev && sameSlideList(prev.slides, compactedSlides) ? prev.slides : compactedSlides
        const nextRevealProgress = mergeRevealForward(prev?.answerRevealProgress, wr)
        const nextTypingEnabled =
          wte != null && typeof wte === 'object'
            ? (prev && sameBoolRecord(prev.answerTypingEnabled, wte) ? prev.answerTypingEnabled : { ...wte })
            : (prev?.answerTypingEnabled ?? {})
        const nextRightMode = studentCurriculumRightMode ?? prev?.studentCurriculumRightMode
        const nextGalleryUrls = keepGalleryUrls(prev?.slideGalleryUrls, readSlideGalleryUrls(e.slideGalleryUrls))
        const nextLeftPane = (() => {
          if (!Object.prototype.hasOwnProperty.call(e, 'teacherSlideLeftPane')) return prev?.teacherSlideLeftPane
          const tls = e.teacherSlideLeftPane
          if (tls === 'infographic' || tls === 'visual' || tls === 'whiteboard') return tls
          return undefined
        })()
        const nextFullSlide = typeof e.fullSlide === 'boolean' ? e.fullSlide : (pendingFullSlideRef.current ?? prev?.fullSlide)
        if (
          prev &&
          prev.content === nextContent &&
          prev.topic === nextTopic &&
          prev.currentIndex === incomingIndex &&
          (prev.activeBlockIndex ?? 0) === nextActiveBlockIndex &&
          prev.curriculumId === nextCurriculumId &&
          (prev.subjectId ?? null) === nextSubjectId &&
          (prev.teacherGender ?? null) === nextTeacherGender &&
          Boolean(prev.englishAssistEnabled) === nextEnglishAssistEnabled &&
          (prev.gradeLevelId ?? null) === nextGradeLevelId &&
          prev.slideMode === nextSlideMode &&
          prev.slides === nextSlides &&
          prev.answerRevealProgress === nextRevealProgress &&
          prev.answerTypingEnabled === nextTypingEnabled &&
          prev.studentCurriculumRightMode === nextRightMode &&
          prev.curriculumInfographic === nextCurriculumInfographic &&
          prev.slideGalleryUrls === nextGalleryUrls &&
          prev.teacherSlideLeftPane === nextLeftPane &&
          prev.fullSlide === nextFullSlide
        ) {
          return prev
        }
        return {
          content: nextContent,
          topic: nextTopic,
          currentIndex: incomingIndex,
          activeBlockIndex: nextActiveBlockIndex,
          curriculumId: nextCurriculumId,
          subjectId: nextSubjectId,
          teacherGender: nextTeacherGender,
          englishAssistEnabled: nextEnglishAssistEnabled,
          gradeLevelId: nextGradeLevelId,
          slideMode: nextSlideMode,
          slides: nextSlides,
          answerRevealProgress: nextRevealProgress,
          answerTypingEnabled: nextTypingEnabled,
          studentCurriculumRightMode: nextRightMode,
          curriculumInfographic: nextCurriculumInfographic,
          slideGalleryUrls: nextGalleryUrls,
          teacherSlideLeftPane: nextLeftPane,
          fullSlide: nextFullSlide,
        }
      })
    }

    const applyAnswerRevealOnly = (payload: {
      worksheetAnswerReveal?: unknown
      worksheetAnswerTypingEnabled?: unknown
      worksheetAnswerTypingPaused?: unknown
      answerVisibility?: unknown
      typingSpeedMs?: unknown
      currentIndex?: unknown
      blockIndex?: unknown
      typingOn?: unknown
      control?: unknown
      typingExact?: unknown
      typingFill?: unknown
    }) => {
      const wr = payload.worksheetAnswerReveal
      const wte = payload.worksheetAnswerTypingEnabled
      if ((wr == null || typeof wr !== 'object') && (wte == null || typeof wte !== 'object') && typeof payload.typingOn !== 'boolean') return
      const clock = typingClockRef.current
      clock.lastTeacherAt = Date.now()
      clock.armed = true
      const pausedIn = payload.worksheetAnswerTypingPaused
      const pausedObj = pausedIn && typeof pausedIn === 'object' ? pausedIn as Record<string, boolean> : null
      if (payload.control === true && pausedObj) {
        clock.paused = pausedObj
      } else if (pausedObj && Object.values(pausedObj).some(Boolean)) {
        clock.paused = pausedObj
      }
      if (payload.control === true && payload.answerVisibility && typeof payload.answerVisibility === 'object') {
        clock.visibility = payload.answerVisibility as Record<string, boolean>
      }
      if (typeof payload.typingSpeedMs === 'number' && payload.typingSpeedMs >= 15 && payload.typingSpeedMs <= 180) {
        setTypingSpeedMs(payload.typingSpeedMs)
      }
      const incomingSlideIndex =
        typeof payload.currentIndex === 'number' && Number.isFinite(payload.currentIndex)
          ? Math.max(0, Math.floor(payload.currentIndex))
          : null
      const incomingBlockIndex =
        typeof payload.blockIndex === 'number' && Number.isFinite(payload.blockIndex)
          ? Math.max(0, Math.floor(payload.blockIndex))
          : null
      const curData = dataRef.current
      if (
        curData &&
        incomingSlideIndex != null &&
        incomingSlideIndex < curData.slides.length
      ) {
        const clampedBlock =
          incomingBlockIndex != null
            ? incomingBlockIndex
            : curData.currentIndex === incomingSlideIndex
              ? (curData.activeBlockIndex ?? 0)
              : 0
        if (curData.currentIndex !== incomingSlideIndex || (curData.activeBlockIndex ?? 0) !== clampedBlock) {
          followedSlideRef.current = incomingSlideIndex
          slideHoldRef.current = { index: incomingSlideIndex, until: Date.now() + 900 }
          if (curData.currentIndex !== incomingSlideIndex) {
            progressRef.current = {}
            phaseRef.current = ''
          }
          dataRef.current = { ...curData, currentIndex: incomingSlideIndex, activeBlockIndex: clampedBlock }
          setData((d) =>
            d
              ? {
                  ...d,
                  currentIndex: incomingSlideIndex,
                  activeBlockIndex: clampedBlock,
                  ...(d.currentIndex !== incomingSlideIndex ? { answerRevealProgress: {} } : {}),
                }
              : d
          )
        }
      }
      const held = Object.values(clock.paused).some(Boolean)
      if (wr != null && typeof wr === 'object') {
        const incoming = wr as Record<string, number>
        const exact = payload.control === true && payload.typingExact === true
        if (!(held && payload.control !== true)) typingAimRef.current = incoming
        if (exact && !(held && payload.control !== true)) publishProgressRef.current(incoming, true)
      }
      setData((d) => {
        if (!d) return d
        let enabled = d.answerTypingEnabled
        if (wte != null && typeof wte === 'object') {
          const incomingEnabled = wte as Record<string, boolean>
          const enabledKeys = new Set([...Object.keys(d.answerTypingEnabled), ...Object.keys(incomingEnabled)])
          let sameEnabled = true
          for (const key of enabledKeys) {
            if ((d.answerTypingEnabled[key] !== false) !== (incomingEnabled[key] !== false)) {
              sameEnabled = false
              break
            }
          }
          if (!sameEnabled) enabled = { ...incomingEnabled }
        } else if (typeof (payload as { typingOn?: unknown }).typingOn === 'boolean') {
          const on = (payload as { typingOn: boolean }).typingOn
          const nextEnabled = Object.fromEntries(Object.keys(d.answerTypingEnabled).map((k) => [k, on]))
          const changed = Object.keys(d.answerTypingEnabled).some((k) => (d.answerTypingEnabled[k] !== false) !== on)
          if (changed) enabled = nextEnabled
        }
        if (enabled === d.answerTypingEnabled) return d
        return { ...d, answerTypingEnabled: enabled }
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

    const applySlideGo = (raw: { index?: unknown; blockIndex?: unknown }) => {
      if (typeof raw.index !== 'number' || !Number.isFinite(raw.index)) return
      const index = Math.max(0, Math.floor(raw.index))
      followedSlideRef.current = index
      const blockIndex =
        typeof raw.blockIndex === 'number' && Number.isFinite(raw.blockIndex)
          ? Math.max(0, Math.floor(raw.blockIndex))
          : null
      slideHoldRef.current = { index, until: Date.now() + 1500 }
      setData((d) => {
        if (!d) return d
        const slideChanged = d.currentIndex !== index
        const nextBlock = blockIndex == null ? (slideChanged ? 0 : (d.activeBlockIndex ?? 0)) : blockIndex
        if (!slideChanged && (d.activeBlockIndex ?? 0) === nextBlock) return d
        if (slideChanged) {
          progressRef.current = {}
          typingAimRef.current = null
          phaseRef.current = ''
          typingRevealBus.publish({}, '')
          return { ...d, currentIndex: index, activeBlockIndex: nextBlock, answerRevealProgress: {} }
        }
        // Cùng slide, chuyển đoạn (vd Quy tắc -> Ví dụ): đồng bộ lại tiến độ đoạn mới về đúng mốc bắt đầu gõ
        const nextKey = `${index}-${nextBlock}`
        if (nextBlock > (d.activeBlockIndex ?? 0) && (progressRef.current[nextKey] ?? 0) > 0) {
          const cleaned = { ...progressRef.current }
          delete cleaned[nextKey]
          progressRef.current = cleaned
          phaseRef.current = ''
          typingRevealBus.publish(cleaned, '')
          return { ...d, currentIndex: index, activeBlockIndex: nextBlock, answerRevealProgress: cleaned }
        }
        return { ...d, currentIndex: index, activeBlockIndex: nextBlock }
      })
    }

    const handler = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return
      if (!acceptWire(seenWireRef.current, ev.data)) return
      if (ev.data?.type === 'presentation-full-slide') {
        applyFullSlide(ev.data)
        return
      }
      if (ev.data?.type === 'slide-go' && typeof ev.data.index === 'number') {
        applySlideGo(ev.data)
        return
      }
      if (ev.data?.type === 'worksheet-answer-reveal') {
        applyAnswerRevealOnly(ev.data)
        return
      }
      applyCurriculumPayload(ev)
    }

    window.addEventListener('message', handler)

    // Nạp ngay bản chụp đồng bộ gần nhất của cùng syncId (nếu có) để hiển thị slide tức thì (<16ms)
    if (presentationBroadcastSyncId && !dataRef.current) {
      const snap = readPresentationSyncSnapshot<WirePayload>(presentationBroadcastSyncId)
      if (snap && snap.type === 'curriculum-data') {
        applyCurriculumPayload({ data: { ...snap, wireId: undefined } as WirePayload })
      }
    }

    const requestFromOpener = () => {
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ type: 'request-curriculum' }, window.location.origin)
          return true
        }
      } catch {
        /* ignore */
      }
      return false
    }

    const channelName = getPresentationBroadcastChannelName(presentationBroadcastSyncId)
    let channel: BroadcastChannel | null = null
    const retryTimers: number[] = []
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(channelName)
      channel.addEventListener('message', (event) => {
        if (!acceptWire(seenWireRef.current, event.data)) return
        if (event.data?.type === 'presentation-full-slide') {
          applyFullSlide(event.data)
          return
        }
        if (event.data?.type === 'slide-go' && typeof event.data.index === 'number') {
          applySlideGo(event.data)
        } else if (event.data?.type === 'worksheet-answer-reveal') applyAnswerRevealOnly(event.data)
        else applyCurriculumPayload(event)
      })
    }

    // Gửi yêu cầu đồng bộ tức thì qua cả opener và BroadcastChannel để không mất nhịp 250ms đầu
    const askNow = () => {
      requestFromOpener()
      channel?.postMessage({ type: 'request-curriculum' })
    }
    askNow()

    // Nếu tab GV vừa reload hoặc đang tải bài nên chưa kịp phản hồi, tự thử lại vài nhịp ngắn rồi dừng ngay khi có dữ liệu
    for (const delayMs of [180, 500, 1200, 2500]) {
      const tid = window.setTimeout(() => {
        if (!dataRef.current) askNow()
      }, delayMs)
      retryTimers.push(tid)
    }

    return () => {
      for (const tid of retryTimers) window.clearTimeout(tid)
      window.removeEventListener('message', handler)
      channel?.close()
    }
  }, [shareCode, locale, presentationBroadcastSyncId])

  useEffect(() => {
    if (shareCode) return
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
      if (!clock.armed || budget === 0) return
      const d = dataRef.current
      if (!d?.curriculumId) return
      const opts = {
        worksheetPresentation: false as const,
        hasCurriculumSegmentTyping: true,
        numberedTitle: d.studentCurriculumRightMode === 'markdown-all',
        typingEnabled: d.answerTypingEnabled,
        typingPaused: clock.paused,
        answerVisibility: clock.visibility,
        activeBlockIndex: d.activeBlockIndex ?? 0,
      }
      const slide = d.slides[d.currentIndex]
      const next = runTypingClockTick(progressRef.current, typingAimRef.current, slide, d.currentIndex, opts, budget)
      if (next === progressRef.current) return
      const phase = typingCursorPhase(slide, d.currentIndex, next, opts)
      const boundary = phase !== phaseRef.current
      progressRef.current = next
      phaseRef.current = phase
      typingRevealBus.publish(next, phase)
      if (boundary) setData((curr) => (curr ? { ...curr, answerRevealProgress: next } : curr))
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [shareCode])

  useEffect(() => {
    if (shareCode) return
    let phoneId = ''
    let revision = 0
    let seenGen = 0
    let sentMode = ''
    const take = (raw: { type?: string; id?: string } | null) => {
      if (raw?.type === 'phone-remote-bind' && typeof raw.id === 'string' && raw.id.trim()) {
        phoneId = raw.id.trim()
        phoneBoundRef.current = true
      }
    }
    const onMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      take(event.data)
    }
    window.addEventListener('message', onMsg)
    let channel: BroadcastChannel | null = null
    if (presentationBroadcastSyncId && typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(getPresentationBroadcastChannelName(presentationBroadcastSyncId))
      channel.addEventListener('message', (event) => take(event.data))
    }
    const pull = async () => {
      if (!phoneId) return
      try {
        const liveRes = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(phoneId)}&live=1`, { credentials: 'same-origin' })
        if (!liveRes.ok) return
        const live = await liveRes.json().catch(() => null)
        if (!live?.ok) return
        const nextRevision = typeof live.revision === 'number' ? live.revision : 0
        if (nextRevision !== revision) {
          const fullRes = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(phoneId)}`, { credentials: 'same-origin' })
          const body = await fullRes.json().catch(() => null)
          if (body?.ok && body.snapshot && typeof body.snapshot === 'object') {
            revision = typeof body.revision === 'number' ? body.revision : nextRevision
            const snap = body.snapshot as {
              slides?: CurriculumStudentViewData['slides']
              content?: string
              topic?: string
              studentCurriculumRightMode?: string
              curriculumInfographic?: SlideInfographic
              slideGalleryUrls?: unknown
            }
            const sl = Array.isArray(snap.slides) ? snap.slides : []
            const mode = snap.studentCurriculumRightMode === 'markdown-all' || snap.studentCurriculumRightMode === 'single-slide'
              ? 'markdown-all'
              : undefined
            const bodyGen = typeof body.indexGen === 'number' ? body.indexGen : 0
            const newer = bodyGen > seenGen
            if (newer) seenGen = bodyGen
            setData((prev) => {
              if (!prev) return prev
              const useIndex = newer && typeof body.index === 'number' ? body.index : prev.currentIndex
              const compacted = compactSlidesForStudentRuntime(sl, useIndex, mode === 'markdown-all')
              const slides = compacted.length > 0 && !sameSlideList(prev.slides, compacted) ? compacted : prev.slides
              const content = typeof snap.content === 'string' ? snap.content : prev.content
              const topic = typeof snap.topic === 'string' ? snap.topic : prev.topic
              const rightMode = mode ?? prev.studentCurriculumRightMode
              const incomingInfo = snap.curriculumInfographic
              const info = incomingInfo && incomingInfo.imageUrl === prev.curriculumInfographic?.imageUrl
                ? prev.curriculumInfographic
                : (incomingInfo ?? prev.curriculumInfographic)
              const gallery = keepGalleryUrls(prev.slideGalleryUrls, readSlideGalleryUrls(snap.slideGalleryUrls))
              if (
                slides === prev.slides &&
                content === prev.content &&
                topic === prev.topic &&
                useIndex === prev.currentIndex &&
                rightMode === prev.studentCurriculumRightMode &&
                info === prev.curriculumInfographic &&
                gallery === prev.slideGalleryUrls
              ) return prev
              return {
                ...prev,
                slides,
                content,
                topic,
                currentIndex: useIndex,
                studentCurriculumRightMode: rightMode,
                curriculumInfographic: info,
                slideGalleryUrls: gallery,
              }
            })
            if (mode && mode !== sentMode) {
              sentMode = mode
              window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, data: { type: 'student-curriculum-right-mode', mode } }))
            }
            if (newer && typeof body.index === 'number' && body.index !== followedSlideRef.current) {
              followedSlideRef.current = body.index
              window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, data: { type: 'slide-go', index: body.index } }))
            }
            return
          }
        }
        const liveGen = typeof live.indexGen === 'number' ? live.indexGen : 0
        if (liveGen > seenGen && typeof live.index === 'number' && live.index !== followedSlideRef.current) {
          const index = live.index
          const prev = dataRef.current
          if (prev && prev.currentIndex !== index) {
            const deckHasBody = prev.slides.some((row) => slideHasTypedBody(row))
            if (deckHasBody && !slideHasTypedBody(prev.slides[index])) return
          }
          seenGen = liveGen
          followedSlideRef.current = index
          setData((current) => (
            current && current.currentIndex !== index
              ? { ...current, currentIndex: index, activeBlockIndex: 0 }
              : current
          ))
          window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, data: { type: 'slide-go', index, blockIndex: 0 } }))
        }
      } catch {
        /* lần sau */
      }
    }
    const timer = window.setInterval(() => { void pull() }, 800)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('message', onMsg)
      channel?.close()
    }
  }, [shareCode, presentationBroadcastSyncId])

  useEffect(() => {
    if (shareCode) return
    if (!presentationBroadcastSyncId) return
    if (data) return
    if (shareError) return
    if (typeof window === 'undefined') return
    // `?sync=` is for same-browser teacher/student bridge; cross-device QR should use `?share=...`.
    const t = window.setTimeout(() => {
      const hasOpener = Boolean(window.opener)
      if (!hasOpener) {
        setShareError(
          tr(
            locale,
            'Link đồng bộ (?sync=...) chỉ dùng khi mở từ giao diện giáo viên cùng trình duyệt. Nếu quét QR trên điện thoại, hãy dùng link chia sẻ (?share=...).',
            'Sync link (?sync=...) only works from the teacher view in the same browser. For phone QR access, use share link (?share=...).',
            '同步链接（?sync=...）仅适用于同一浏览器内由教师界面打开。手机扫码请使用分享链接（?share=...）。',
            '同期リンク（?sync=...）は同一ブラウザ内で教師画面から開く用途です。スマホQRでは共有リンク（?share=...）を使ってください。',
            '동기화 링크(?sync=...)는 같은 브라우저의 교사 화면에서 열 때만 동작합니다. 휴대폰 QR은 공유 링크(?share=...)를 사용하세요.'
          )
        )
      }
    }, 8000)
    return () => window.clearTimeout(t)
  }, [shareCode, presentationBroadcastSyncId, data, shareError, locale])

  return { data, shareError, shareLoading, presentationBroadcastSyncId }
}
