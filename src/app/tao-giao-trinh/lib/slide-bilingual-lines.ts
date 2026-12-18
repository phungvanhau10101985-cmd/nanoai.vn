import { extractEnglishSpeakableSegments } from './slide-english-sentences'

const VIETNAMESE_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i

export type BilingualLineKind = 'vi' | 'en' | 'neutral'
export type BilingualPrimaryLang = 'vi' | 'en'

export type BilingualVisualLine = {
  /** Dòng gốc nguyên văn (giữ nguyên độ dài để khớp offset AnimatedCharReveal). */
  raw: string
  /** Vị trí ký tự bắt đầu của dòng trong chuỗi gốc `text`. */
  charStart: number
  /** Độ dài của `raw` trong chuỗi gốc. */
  charLength: number
  /** Phân loại ngôn ngữ dòng để tô màu & tách cặp rõ ràng. */
  kind: BilingualLineKind
  /** Có bắt đầu một cặp song ngữ mới không (để tạo khoảng thở & vạch phân cặp). */
  startsNewPair: boolean
  /** Dòng tiếng Anh đi ngay sau dòng tiếng Việt tương ứng (chế độ Việt chính — Anh phụ). */
  pairedWithAboveVi: boolean
  /** Dòng phụ đề đi ngay sau dòng ngôn ngữ chính tương ứng (Việt→Anh hoặc Anh→Việt). */
  pairedWithAbovePrimary: boolean
  /** Câu tiếng Anh sạch trích được để phát âm ngay tại dòng này (nếu có). */
  speakText: string | null
}

function classifyLine(raw: string): { kind: BilingualLineKind; speakText: string | null } {
  const trimmed = raw.trim()
  if (!trimmed) return { kind: 'neutral', speakText: null }

  const speakables = extractEnglishSpeakableSegments(trimmed, 1)
  const speakText = speakables[0] ?? null

  if (VIETNAMESE_DIACRITIC_RE.test(trimmed)) {
    return { kind: 'vi', speakText }
  }
  if (speakText) {
    return { kind: 'en', speakText }
  }
  return { kind: 'neutral', speakText: null }
}

/**
 * Tách văn bản block thành danh sách dòng kèm thông tin phân cặp Việt ↔ Anh
 * (hỗ trợ cả chế độ Việt chính — Anh phụ và Anh chính — Việt phụ đề)
 * và giữ chính xác `charStart` để tương thích 100% với hiệu ứng gõ từng chữ (`AnimatedCharReveal`).
 */
export function parseBilingualVisualLines(
  text: string,
  primaryLang: BilingualPrimaryLang = 'vi'
): BilingualVisualLine[] {
  const source = String(text ?? '')
  if (!source) return []

  const rawLines = source.split('\n')
  const out: BilingualVisualLine[] = []
  let cursor = 0
  let prevNonEmptyKind: BilingualLineKind | null = null
  let prevAnyKind: BilingualLineKind | null = null
  let seenAnyContent = false

  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i]
    const charStart = cursor
    const charLength = raw.length
    cursor += charLength + 1 // +1 cho ký tự '\n'

    const { kind, speakText } = classifyLine(raw)
    if (kind === 'neutral' && !raw.trim()) {
      continue
    }

    const pairedWithAboveVi = primaryLang === 'vi' && kind === 'en' && prevNonEmptyKind === 'vi'
    const pairedWithAboveEn =
      primaryLang === 'en' && kind === 'vi' && (prevAnyKind === 'en' || prevAnyKind === 'neutral')
    const pairedWithAbovePrimary = primaryLang === 'en' ? pairedWithAboveEn : pairedWithAboveVi
    const startsNewPair =
      primaryLang === 'en'
        ? seenAnyContent &&
          !pairedWithAbovePrimary &&
          (kind === 'en' || (kind === 'vi' && prevNonEmptyKind === 'vi'))
        : seenAnyContent &&
          !pairedWithAbovePrimary &&
          (kind === 'vi' || (kind === 'en' && prevNonEmptyKind === 'en'))

    out.push({
      raw,
      charStart,
      charLength,
      kind,
      startsNewPair,
      pairedWithAboveVi,
      pairedWithAbovePrimary,
      speakText,
    })

    if (kind !== 'neutral') {
      prevNonEmptyKind = kind
    }
    prevAnyKind = kind
    seenAnyContent = true
  }

  return out
}

/** Tách tiêu đề song ngữ dạng "Quy tắc — Rule" hoặc "Rule — Quy tắc" thành phần Việt & phần Anh. */
export function splitBilingualTitle(raw: string): { vi: string; en: string } | null {
  const text = String(raw ?? '').trim()
  if (!text) return null
  const idx = text.indexOf(' — ')
  if (idx <= 0) return null
  const left = text.slice(0, idx).trim()
  const right = text.slice(idx + 3).trim()
  if (!left || !right) return null
  const leftHasVi = VIETNAMESE_DIACRITIC_RE.test(left)
  const rightHasVi = VIETNAMESE_DIACRITIC_RE.test(right)
  if (leftHasVi && !rightHasVi && /[A-Za-z]{2,}/.test(right)) {
    return { vi: left, en: right }
  }
  if (!leftHasVi && rightHasVi && /[A-Za-z]{2,}/.test(left)) {
    return { vi: right, en: left }
  }
  return null
}

/**
 * Tự nhận diện bộ slide đã có sẵn Song ngữ (Việt–Anh cho môn thường, hoặc Anh–Việt cho môn Tiếng Anh) hay chưa.
 */
export function slidesHaveNativeBilingual(
  slides: Array<{
    title?: string
    content?: string
    blocks?: Array<{ header?: string; content?: string }>
  }>,
  primaryLang: BilingualPrimaryLang = 'vi'
): boolean {
  if (!Array.isArray(slides) || slides.length === 0) return false
  let pairedCount = 0
  for (const s of slides) {
    if (!s) continue
    if (splitBilingualTitle(s.title ?? '')) pairedCount += 1
    const blocks = Array.isArray(s.blocks) ? s.blocks : []
    for (const b of blocks) {
      if (splitBilingualTitle(b?.header ?? '')) pairedCount += 1
      const lines = parseBilingualVisualLines(b?.content ?? '', primaryLang)
      if (lines.some((l) => l.pairedWithAbovePrimary)) return true
    }
    if (blocks.length === 0 && s.content) {
      const lines = parseBilingualVisualLines(s.content, primaryLang)
      if (lines.some((l) => l.pairedWithAbovePrimary)) return true
    }
  }
  return pairedCount >= 2
}

function stripEnglishLinesFromText(raw: string): string {
  const source = String(raw ?? '')
  if (!source.trim()) return source
  const rawLines = source.split('\n')
  const classified = rawLines.map((line) => {
    const trimmed = line.trim()
    if (!trimmed) return { line, kind: 'empty' as const }
    const parsed = parseBilingualVisualLines(trimmed, 'vi')
    const first = parsed[0]
    return { line, kind: first?.kind ?? ('neutral' as const) }
  })
  const hasVi = classified.some((c) => c.kind === 'vi')
  if (!hasVi) return source

  const kept: string[] = []
  let prevNonEmpty: 'vi' | 'en' | 'neutral' | null = null
  for (const item of classified) {
    if (item.kind === 'empty') {
      kept.push(item.line)
      continue
    }
    if (item.kind === 'en' && (prevNonEmpty === 'vi' || hasVi)) {
      prevNonEmpty = 'en'
      continue
    }
    kept.push(item.line)
    prevNonEmpty = item.kind
  }
  const result = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return result || source
}

function stripVietnameseLinesFromText(raw: string): string {
  const source = String(raw ?? '')
  if (!source.trim()) return source
  const rawLines = source.split('\n')
  const classified = rawLines.map((line) => {
    const trimmed = line.trim()
    if (!trimmed) return { line, kind: 'empty' as const }
    const parsed = parseBilingualVisualLines(trimmed, 'en')
    const first = parsed[0]
    return { line, kind: first?.kind ?? ('neutral' as const) }
  })
  const hasEn = classified.some((c) => c.kind === 'en')
  if (!hasEn) return source

  const kept: string[] = []
  for (const item of classified) {
    if (item.kind === 'empty') {
      kept.push(item.line)
      continue
    }
    if (item.kind === 'vi') {
      continue
    }
    kept.push(item.line)
  }
  const result = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return result || source
}

/**
 * Tạm ẩn phần tiếng Anh trên slide Song ngữ có sẵn khi người dùng gạt tắt "Song ngữ Việt Anh",
 * giữ nguyên toàn bộ tiếng Việt, công thức, ảnh và cấu trúc slide.
 */
export function stripBilingualEnglishFromSlides<
  T extends {
    title?: string
    content?: string
    blocks?: Array<{ header?: string; content?: string }>
  },
>(slides: T[]): T[] {
  return slides.map((s) => {
    const splitT = splitBilingualTitle(s.title ?? '')
    const nextTitle = splitT ? splitT.vi : s.title
    const nextBlocks = Array.isArray(s.blocks)
      ? s.blocks.map((b) => {
          const splitH = splitBilingualTitle(b.header ?? '')
          return {
            ...b,
            header: splitH ? splitH.vi : b.header,
            content: stripEnglishLinesFromText(b.content ?? ''),
          }
        })
      : s.blocks
    const nextContent =
      typeof s.content === 'string' ? stripEnglishLinesFromText(s.content) : s.content
    return {
      ...s,
      title: nextTitle,
      ...(nextBlocks ? { blocks: nextBlocks } : {}),
      ...(nextContent !== undefined ? { content: nextContent } : {}),
    }
  })
}

/**
 * Tạm ẩn phụ đề tiếng Việt trên slide giáo trình Tiếng Anh khi người dùng gạt tắt Song ngữ,
 * giữ nguyên toàn bộ tiêu đề, mục và nội dung tiếng Anh.
 */
export function stripBilingualVietnameseFromSlides<
  T extends {
    title?: string
    content?: string
    blocks?: Array<{ header?: string; content?: string }>
  },
>(slides: T[]): T[] {
  return slides.map((s) => {
    const splitT = splitBilingualTitle(s.title ?? '')
    const nextTitle = splitT ? splitT.en : s.title
    const nextBlocks = Array.isArray(s.blocks)
      ? s.blocks.map((b) => {
          const splitH = splitBilingualTitle(b.header ?? '')
          return {
            ...b,
            header: splitH ? splitH.en : b.header,
            content: stripVietnameseLinesFromText(b.content ?? ''),
          }
        })
      : s.blocks
    const nextContent =
      typeof s.content === 'string' ? stripVietnameseLinesFromText(s.content) : s.content
    return {
      ...s,
      title: nextTitle,
      ...(nextBlocks ? { blocks: nextBlocks } : {}),
      ...(nextContent !== undefined ? { content: nextContent } : {}),
    }
  })
}
