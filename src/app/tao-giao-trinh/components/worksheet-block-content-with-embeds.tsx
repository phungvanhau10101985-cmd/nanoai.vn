'use client'

import { useMemo } from 'react'
import { PenLine } from 'lucide-react'
import { ContentEmbed, splitContentWithEmbeds, type EmbedType } from './content-embed'
import { slideMarkdownToHtml } from './slide-markdown-to-html'
import { AnimatedCharReveal } from './animated-char-reveal'
import { worksheetAnswerDisplaySegmentCount } from '../lib/worksheet-answer-segments'
import { useLiveCount, useLivePhase } from '../lib/typing-reveal-bus'
import { POINTER_PROSE_ROOT_ATTR, SLIDE_SYNC_MARKDOWN_CLASS } from './slide-sync-markdown-classes'
import {
  BilingualProseRenderer,
  SlideEnglishBlockAudioStrip,
  useSlideEnglishAssist,
} from './slide-english-assist'
import { cn } from '@/lib/utils'

function getTextSegmentCount(text: string): number {
  return text.length
}

/** Giống lucide `PenLine` (stroke 2.5 ≈ 2 trong SVG 24px) — dùng HTML để bút nằm inline sau chữ, xuống dòng vẫn đúng. */
export const WORKSHEET_TYPING_PEN_HTML = `<span class="inline-flex shrink-0 items-baseline align-baseline ml-0.5 translate-y-px animate-write text-violet-600" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="drop-shadow-sm"><path d="M13 21h8"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/></svg></span>`

/** Chèn bút vào *trong* khối cuối (trước `</p>` / `</li>`…) để flow inline theo chữ, không dùng cột grid. */
export function appendWorksheetTypingPenInline(html: string, penSnippet: string): string {
  const t = html.trimEnd()
  if (!t) return penSnippet
  const blockEnds = ['</p>', '</li>', '</h1>', '</h2>', '</h3>', '</h4>']
  let best = -1
  for (const tag of blockEnds) {
    const idx = t.lastIndexOf(tag)
    if (idx > best) best = idx
  }
  if (best === -1) return t + penSnippet
  return t.slice(0, best) + penSnippet + t.slice(best)
}

function WorksheetTypingPen() {
  return (
    <span className="inline-flex shrink-0 items-baseline align-baseline" aria-hidden>
      <PenLine className="h-4 w-4 text-violet-600 drop-shadow-sm" strokeWidth={2.5} />
    </span>
  )
}

/** Bút đứng sau segment vừa “gõ” xong: v = số segment đã lộ, [from, from+len) là khoảng segment của phần này. */
function penFollowsSegment(
  showTypingPen: boolean,
  v: number,
  segmentStart: number,
  segmentLen: number
): boolean {
  if (!showTypingPen || segmentLen <= 0) return false
  if (v === 0 && segmentStart === 0) return true
  return v > segmentStart && v <= segmentStart + segmentLen
}

export type WorksheetBlockContentWithEmbedsProps = {
  content: string
  liveQuizContext?: { curriculumId: string; slideIndex: number; blockIndex: number }
  /** Đồng bộ chuột theo block prose giữa GV/HS */
  pointerSyncSlideIndex?: number
  pointerSyncBlockIndex?: number
  tr?: (vi: string, en: string, zh: string, ja: string, ko: string) => string
  hideQuiz?: boolean
  /**
   * Số segment đã hiện (ký tự + embed). `undefined` = hiện toàn bộ (tắt gõ / tạm dừng theo giáo viên).
   * Phải khớp đồng bộ từ GV (`worksheetAnswerSegmentCount` / `sliceWorksheetAnswerPartsToSegments`).
   * Đếm segment hiển thị HS (khi `hideQuiz`) dùng `worksheetAnswerDisplaySegmentCount`.
   */
  visibleSegmentCount?: number
  /** Key nhịp gõ của block. Có key thì chữ theo bus. */
  revealKey?: string | null
  /** Segment tiêu đề khối nằm trước nội dung trong cùng key. */
  headerSegments?: number
  /**
   * Khi true và `visibleSegmentCount === 0`: không vẽ bút “đang gõ” (tránh 2 bút cùng lúc với tiêu đề slide đang Viết).
   */
  suppressTypingPenAtZero?: boolean
  /**
   * Khi false và `visibleSegmentCount === 0`: không vẽ bút ở đầu khối (slide nhiều block — chỉ block “đang tới lượt” hiện bút).
   * @default true
   */
  allowTypingPenAtRevealStart?: boolean
  /** Mỗi phần chữ: chỉ số ký tự phải xuống dòng, theo đúng hàng bên giáo viên. */
  lineBreaks?: number[][]
}

/**
 * Chỉ dùng cho **đáp án phiếu bài tập** (học sinh xem-slide): cắt nội dung theo segment khi GV “gõ”,
 * không dùng AnimatedCharReveal. Tách khỏi `CurriculumBlockContentWithEmbeds` để giáo trình không bị ảnh hưởng.
 */
export function WorksheetBlockContentWithEmbeds({
  content,
  liveQuizContext,
  pointerSyncSlideIndex,
  pointerSyncBlockIndex,
  tr,
  hideQuiz,
  visibleSegmentCount,
  revealKey,
  headerSegments = 0,
  suppressTypingPenAtZero = false,
  allowTypingPenAtRevealStart = true,
  lineBreaks,
}: WorksheetBlockContentWithEmbedsProps) {
  const liveRaw = useLiveCount(revealKey ?? null)
  const livePhase = useLivePhase()
  const usingLive = revealKey != null && liveRaw != null
  const shownSegments = usingLive ? Math.max(0, liveRaw - headerSegments) : visibleSegmentCount
  const penAtStart = usingLive ? livePhase === `${revealKey}:content` : allowTypingPenAtRevealStart
  const parts = splitContentWithEmbeds(content)
  const displaySegmentTotal = useMemo(
    () => worksheetAnswerDisplaySegmentCount(content, hideQuiz),
    [content, hideQuiz]
  )
  const showTypingPen =
    shownSegments != null &&
    displaySegmentTotal > 0 &&
    shownSegments < displaySegmentTotal &&
    (shownSegments > 0 || (!suppressTypingPenAtZero && penAtStart))

  const englishAssist = useSlideEnglishAssist()
  const englishActive = Boolean(englishAssist?.enabled)
  let consumed = 0
  let textRevealIndex = 0
  const pointerAttrs =
    pointerSyncSlideIndex != null && pointerSyncBlockIndex != null
      ? ({
          [POINTER_PROSE_ROOT_ATTR]: '',
          'data-slide-index': pointerSyncSlideIndex,
          'data-block-index': pointerSyncBlockIndex,
        } as const)
      : {}

  return (
    <>
    <div
      {...pointerAttrs}
      onClick={englishActive ? englishAssist?.handleProseClick : undefined}
      className={cn(SLIDE_SYNC_MARKDOWN_CLASS, 'text-slate-950')}
    >
      {parts.map((p, i) => {
        if (p.type === 'text') {
          const partLen = getTextSegmentCount(p.value)
          const breaks = p.value ? lineBreaks?.[textRevealIndex] : undefined
          if (p.value) textRevealIndex += 1
          if (shownSegments == null && !(breaks && breaks.length > 0)) {
            consumed += partLen
            if (englishActive) {
              return <BilingualProseRenderer key={i} text={p.value} tone="light" />
            }
            return <div key={i} dangerouslySetInnerHTML={{ __html: slideMarkdownToHtml(p.value) }} />
          }
          const segmentStart = consumed
          const remaining = shownSegments == null ? partLen : shownSegments - segmentStart
          const showCount = Math.max(0, Math.min(partLen, remaining))
          consumed += partLen
          const penHere =
            shownSegments != null &&
            penFollowsSegment(showTypingPen, shownSegments, segmentStart, partLen)
          if (!p.value && !penHere) return null
          if (englishActive) {
            return (
              <div key={i} className="min-w-0 max-w-full">
                <BilingualProseRenderer
                  text={p.value}
                  tone="light"
                  visibleCount={showCount}
                  showCursor={penHere}
                  penWhenEmpty={penHere && showCount === 0}
                />
              </div>
            )
          }
          return (
            <div key={i} className="min-w-0 max-w-full text-slate-950">
              <AnimatedCharReveal
                text={p.value}
                visibleCount={showCount}
                showCursor={penHere}
                penWhenEmpty={penHere && showCount === 0}
                breakBefore={breaks}
              />
            </div>
          )
        }
        const ep = p as { type: 'embed'; embedType: string; urlOrId: string; rawMarker: string }
        if (hideQuiz && ep.embedType === 'quiz') return null
        if (shownSegments == null) {
          consumed += 1
          return (
            <div key={i} className="relative group">
              <ContentEmbed
                type={ep.embedType as EmbedType}
                urlOrId={ep.urlOrId}
                width={560}
                height={350}
                liveQuizContext={liveQuizContext}
                tr={tr}
                hideQuiz={hideQuiz}
              />
            </div>
          )
        }
        const segmentStart = consumed
        const v = shownSegments ?? 0
        const showEmbed = v > segmentStart
        consumed += 1
        if (!showEmbed) {
          if (showTypingPen && v === segmentStart && segmentStart === 0) {
            return (
              <div key={i} className="flex items-end gap-1">
                <WorksheetTypingPen />
              </div>
            )
          }
          return null
        }
        const penHere = penFollowsSegment(showTypingPen, v, segmentStart, 1)
        return (
          <div key={i} className="relative group flex max-w-full flex-row flex-wrap items-end gap-x-1.5">
            <ContentEmbed
              type={ep.embedType as EmbedType}
              urlOrId={ep.urlOrId}
              width={560}
              height={350}
              liveQuizContext={liveQuizContext}
              tr={tr}
              hideQuiz={hideQuiz}
            />
            {penHere ? <WorksheetTypingPen /> : null}
          </div>
        )
      })}
    </div>
    {englishActive ? <SlideEnglishBlockAudioStrip content={content} tone="light" /> : null}
    </>
  )
}
