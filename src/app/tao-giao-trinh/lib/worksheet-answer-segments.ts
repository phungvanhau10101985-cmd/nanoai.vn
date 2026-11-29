/**
 * Đếm segment lời giải phiếu bài tập — khớp `WorksheetBlockContentWithEmbeds`:
 * mỗi ký tự chuỗi UTF-16 + mỗi embed = 1 segment.
 */
import { splitContentWithEmbeds } from '@/app/tao-giao-trinh/components/content-embed'

export type WorksheetAnswerPart = ReturnType<typeof splitContentWithEmbeds>[number]

export function worksheetAnswerParts(content: string): WorksheetAnswerPart[] {
  return splitContentWithEmbeds(content ?? '')
}

export function worksheetAnswerSegmentCount(content: string): number {
  let n = 0
  for (const p of worksheetAnswerParts(content)) {
    if (p.type === 'text') n += p.value.length
    else n += 1
  }
  return n
}

/**
 * Số segment khi render học sinh (`hideQuiz` bỏ quiz khỏi luồng) — khớp `WorksheetBlockContentWithEmbeds`
 * (quiz bị return null trước khi tăng `consumed`).
 */
export function worksheetAnswerDisplaySegmentCount(content: string, hideQuiz?: boolean): number {
  let n = 0
  for (const p of worksheetAnswerParts(content)) {
    if (p.type === 'text') {
      n += p.value.length
      continue
    }
    const ep = p as { type: 'embed'; embedType: string }
    if (hideQuiz && ep.embedType === 'quiz') continue
    n += 1
  }
  return n
}

/** Phần đầu: tối đa `visible` segment (đã “gõ” cho học sinh). */
export function sliceWorksheetAnswerPartsToSegments(parts: WorksheetAnswerPart[], visible: number): WorksheetAnswerPart[] {
  let rem = Math.max(0, visible)
  const out: WorksheetAnswerPart[] = []
  for (const p of parts) {
    if (rem <= 0) break
    if (p.type === 'text') {
      const len = p.value.length
      if (len === 0) continue
      if (rem >= len) {
        out.push(p)
        rem -= len
      } else {
        out.push({ type: 'text', value: p.value.slice(0, rem) })
        rem = 0
        break
      }
    } else {
      rem -= 1
      out.push(p)
    }
  }
  return out
}

/** Phần sau segment thứ `skip` (chưa gõ cho học sinh). */
export function sliceWorksheetAnswerPartsAfterSegments(parts: WorksheetAnswerPart[], skip: number): WorksheetAnswerPart[] {
  let rem = Math.max(0, skip)
  const out: WorksheetAnswerPart[] = []
  for (const p of parts) {
    if (rem <= 0) {
      out.push(p)
      continue
    }
    if (p.type === 'text') {
      const len = p.value.length
      if (rem >= len) {
        rem -= len
      } else {
        out.push({ type: 'text', value: p.value.slice(rem) })
        rem = 0
      }
    } else {
      rem -= 1
    }
  }
  return out
}

/** Block tối thiểu (trên → dưới) còn segment chưa lộ — khớp interval GV + chỉ một bút “đang gõ”. */
export type BlockLikeForSequentialReveal = { content?: string; header?: string; isAnswer?: boolean }

/** Cùng điều kiện block tham gia gõ segment như interval GV / tìm leader. */
export type SlideSolutionSegmentOpts = {
  worksheetPresentation: boolean
  hasCurriculumSegmentTyping: boolean
}

/** Key reveal segment cho tiêu đề slide (giáo trình) — gõ trước các block. */
export function curriculumSlideTitleRevealKey(slideIndex: number): string {
  return `${slideIndex}-title`
}

/** Chuỗi slide: gõ cả số thứ tự «5. …», không hiện sẵn số rồi mới gõ chữ. */
export function curriculumSlideTitleTypingText(
  slideIndex: number,
  title: string,
  numbered: boolean
): string {
  const t = title ?? ''
  return numbered ? `${slideIndex + 1}. ${t}` : t
}

export function curriculumTypingIncludesHeaders(opts: SlideSolutionSegmentOpts): boolean {
  return opts.hasCurriculumSegmentTyping && !opts.worksheetPresentation
}

export function blockTypingSegmentCount(
  block: BlockLikeForSequentialReveal,
  opts: SlideSolutionSegmentOpts
): number {
  const content = worksheetAnswerSegmentCount(block.content ?? '')
  if (!curriculumTypingIncludesHeaders(opts)) return content
  return worksheetAnswerSegmentCount((block.header ?? '').trim()) + content
}

export function splitBlockTypingReveal(
  block: BlockLikeForSequentialReveal,
  revealed: number | undefined,
  opts: SlideSolutionSegmentOpts & { typingOn: boolean }
): {
  headerVisible: number
  contentVisible: number
  headerTotal: number
  contentTotal: number
} {
  const headerTotal = worksheetAnswerSegmentCount((block.header ?? '').trim())
  const contentTotal = worksheetAnswerSegmentCount(block.content ?? '')
  if (!opts.typingOn) {
    return { headerVisible: headerTotal, contentVisible: contentTotal, headerTotal, contentTotal }
  }
  const r = Math.max(0, revealed ?? 0)
  if (!curriculumTypingIncludesHeaders(opts)) {
    return {
      headerVisible: headerTotal,
      contentVisible: Math.min(contentTotal, r),
      headerTotal,
      contentTotal,
    }
  }
  const headerVisible = Math.min(headerTotal, r)
  const contentVisible = Math.min(contentTotal, Math.max(0, r - headerTotal))
  return { headerVisible, contentVisible, headerTotal, contentTotal }
}

export function findFirstSequentialSolutionBlockIndex(
  blocks: BlockLikeForSequentialReveal[],
  slideIndex: number,
  params: {
    worksheetPresentation: boolean
    hasCurriculumSegmentTyping: boolean
    reveal: Record<string, number> | undefined
    typingEnabled: Record<string, boolean> | undefined
    typingPaused?: Record<string, boolean> | undefined
    /** Giống `answerVisibility` GV: `key === false` → bỏ qua block (ẩn trên màn HS). */
    answerVisibility?: Record<string, boolean> | undefined
    /** Tiêu đề slide (chỉ giáo trình): thứ tự gõ trước block đầu. */
    slideTitle?: string
    /** Chỉ gõ đoạn đang chiếu. Đoạn sau chờ bấm sang, như sang slide khác. */
    activeBlockIndex?: number
  }
): number | null {
  const useSeg = params.worksheetPresentation || params.hasCurriculumSegmentTyping
  if (!useSeg) return null

  if (params.hasCurriculumSegmentTyping && !params.worksheetPresentation) {
    const st = params.slideTitle ?? ''
    const titleTotal = worksheetAnswerSegmentCount(st)
    if (titleTotal > 0) {
      const tKey = curriculumSlideTitleRevealKey(slideIndex)
      if (params.answerVisibility?.[tKey] !== false) {
        if (params.typingPaused?.[tKey] === true) return null
        if (params.typingEnabled?.[tKey] !== false) {
          const cur = params.reveal?.[tKey] ?? 0
          if (cur < titleTotal) return -1
        }
      }
    }
  }

  if (!blocks.length) return null

  for (let bi = 0; bi < blocks.length; bi++) {
    const b = blocks[bi]
    if (typeof params.activeBlockIndex === 'number' && bi > params.activeBlockIndex) return null
    if (typeof params.activeBlockIndex === 'number' && bi < params.activeBlockIndex) continue
    const should = params.worksheetPresentation
      ? worksheetAnswerSegmentCount(b.content ?? '') > 0
      : params.hasCurriculumSegmentTyping
    if (!should) continue
    const key = `${slideIndex}-${bi}`
    if (params.answerVisibility?.[key] === false) continue
    if (params.typingPaused?.[key] === true) break
    if (params.typingEnabled?.[key] === false) continue
    const total = blockTypingSegmentCount(b, params)
    const cur = params.reveal?.[key] ?? 0
    if (cur < total) return bi
  }
  return null
}

export function typableSolutionBlockIndices(
  blocks: BlockLikeForSequentialReveal[],
  opts: SlideSolutionSegmentOpts
): number[] {
  const out: number[] = []
  for (let bi = 0; bi < blocks.length; bi++) {
    if (opts.worksheetPresentation) {
      if (worksheetAnswerSegmentCount(blocks[bi].content ?? '') > 0) out.push(bi)
    } else if (opts.hasCurriculumSegmentTyping) {
      out.push(bi)
    }
  }
  return out
}

/**
 * Một nhịp gõ: +1 segment cho tiêu đề hoặc một block, trên xuống.
 * Trả về đúng `prev` khi không có gì để gõ, để React khỏi render lại.
 */
export function advanceSlideRevealOneStep(
  prev: Record<string, number>,
  slide: { title?: string; blocks?: BlockLikeForSequentialReveal[] } | undefined,
  slideIndex: number,
  opts: SlideSolutionSegmentOpts & {
    numberedTitle: boolean
    typingEnabled?: Record<string, boolean>
    typingPaused?: Record<string, boolean>
    answerVisibility?: Record<string, boolean>
    activeBlockIndex?: number
  }
): Record<string, number> {
  if (!slide) return prev
  const next = { ...prev }
  const step = (key: string, total: number) => {
    const cur = next[key] ?? 0
    if (cur >= total) return false
    next[key] = cur + 1
    return true
  }

  if (opts.hasCurriculumSegmentTyping && !opts.worksheetPresentation) {
    const titleText = curriculumSlideTitleTypingText(slideIndex, slide.title ?? '', opts.numberedTitle)
    const titleTotal = worksheetAnswerSegmentCount(titleText)
    if (titleTotal > 0) {
      const titleKey = curriculumSlideTitleRevealKey(slideIndex)
      if (opts.typingPaused?.[titleKey] === true) return prev
      if (opts.answerVisibility?.[titleKey] !== false && opts.typingEnabled?.[titleKey] !== false) {
        if (step(titleKey, titleTotal)) return next
      }
    }
  }

  const blocks = slide.blocks
  if (!blocks?.length) return prev
  for (let bi = 0; bi < blocks.length; bi++) {
    const block = blocks[bi]
    if (typeof opts.activeBlockIndex === 'number' && bi > opts.activeBlockIndex) return prev
    if (typeof opts.activeBlockIndex === 'number' && bi < opts.activeBlockIndex) continue
    const shouldType = opts.worksheetPresentation
      ? worksheetAnswerSegmentCount(block.content ?? '') > 0
      : opts.hasCurriculumSegmentTyping
    if (!shouldType) continue
    const key = `${slideIndex}-${bi}`
    if (opts.answerVisibility?.[key] === false) continue
    if (opts.typingPaused?.[key] === true) return prev
    if (opts.typingEnabled?.[key] === false) continue
    const total = blockTypingSegmentCount(block, opts)
    if (step(key, total)) return next
  }
  return prev
}

/** Tổng số segment (ký tự + embed) của mọi block gõ trên một slide. */
export function slideSolutionSegmentsGlobalTotal(
  blocks: BlockLikeForSequentialReveal[],
  opts: SlideSolutionSegmentOpts,
  slideTitle?: string
): number {
  let sum = 0
  if (opts.hasCurriculumSegmentTyping && !opts.worksheetPresentation && slideTitle) {
    sum += worksheetAnswerSegmentCount(slideTitle)
  }
  for (const bi of typableSolutionBlockIndices(blocks, opts)) {
    sum += blockTypingSegmentCount(blocks[bi], opts)
  }
  return sum
}

/**
 * Tổng segment đã “lộ” trên slide (cộng theo thứ tự block), dùng làm giá trị thanh tiến độ cả slide.
 * Mỗi block chỉ đếm tối đa `total` của block đó (tránh số lệch nếu state cũ không tuần tự).
 */
export function globalRevealedSegmentsOnSlide(
  blocks: BlockLikeForSequentialReveal[],
  slideIndex: number,
  reveal: Record<string, number>,
  opts: SlideSolutionSegmentOpts,
  slideTitle?: string
): number {
  let sum = 0
  if (opts.hasCurriculumSegmentTyping && !opts.worksheetPresentation && slideTitle) {
    const tt = worksheetAnswerSegmentCount(slideTitle)
    const r = reveal[curriculumSlideTitleRevealKey(slideIndex)] ?? 0
    sum += Math.min(tt, Math.max(0, r))
  }
  for (const bi of typableSolutionBlockIndices(blocks, opts)) {
    const total = blockTypingSegmentCount(blocks[bi], opts)
    const r = reveal[`${slideIndex}-${bi}`] ?? 0
    sum += Math.min(total, Math.max(0, r))
  }
  return sum
}

/**
 * Chia `globalN` segment cho các block trên slide theo thứ tự trên → dưới (đổ đầy block trước rồi mới block sau).
 * Trả về map `slideIndex-blockIndex` → số segment đã hiện.
 */
export function distributeGlobalRevealAcrossSlide(
  globalN: number,
  blocks: BlockLikeForSequentialReveal[],
  slideIndex: number,
  opts: SlideSolutionSegmentOpts,
  slideTitle?: string
): Record<string, number> {
  let remaining = Math.max(0, Math.round(Number.isFinite(globalN) ? globalN : 0))
  const out: Record<string, number> = {}
  if (opts.hasCurriculumSegmentTyping && !opts.worksheetPresentation && slideTitle) {
    const tt = worksheetAnswerSegmentCount(slideTitle)
    const give = Math.min(tt, remaining)
    out[curriculumSlideTitleRevealKey(slideIndex)] = give
    remaining -= give
  }
  for (const bi of typableSolutionBlockIndices(blocks, opts)) {
    const total = blockTypingSegmentCount(blocks[bi], opts)
    const give = Math.min(total, remaining)
    out[`${slideIndex}-${bi}`] = give
    remaining -= give
  }
  return out
}
