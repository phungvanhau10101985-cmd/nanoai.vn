import { extractEnglishSpeakableSegments } from './slide-english-sentences'

const VIETNAMESE_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i

export type BilingualLineKind = 'vi' | 'en' | 'neutral'

export type BilingualVisualLine = {
  /** Dòng gốc nguyên văn (giữ nguyên độ dài để khớp offset AnimatedCharReveal). */
  raw: string
  /** Vị trí ký tự bắt đầu của dòng trong chuỗi gốc `text`. */
  charStart: number
  /** Độ dài của `raw` trong chuỗi gốc. */
  charLength: number
  /** Phân loại ngôn ngữ dòng để tô màu & tách cặp rõ ràng. */
  kind: BilingualLineKind
  /** Có bắt đầu một cặp Việt–Anh mới không (để tạo khoảng thở & vạch phân cặp). */
  startsNewPair: boolean
  /** Dòng tiếng Anh đi ngay sau dòng tiếng Việt tương ứng (thuộc cùng 1 cặp). */
  pairedWithAboveVi: boolean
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
 * và giữ chính xác `charStart` để tương thích 100% với hiệu ứng gõ từng chữ (`AnimatedCharReveal`).
 */
export function parseBilingualVisualLines(text: string): BilingualVisualLine[] {
  const source = String(text ?? '')
  if (!source) return []

  const rawLines = source.split('\n')
  const out: BilingualVisualLine[] = []
  let cursor = 0
  let prevNonEmptyKind: BilingualLineKind | null = null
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

    const pairedWithAboveVi = kind === 'en' && prevNonEmptyKind === 'vi'
    const startsNewPair =
      seenAnyContent &&
      !pairedWithAboveVi &&
      (kind === 'vi' || (kind === 'en' && prevNonEmptyKind === 'en'))

    out.push({
      raw,
      charStart,
      charLength,
      kind,
      startsNewPair,
      pairedWithAboveVi,
      speakText,
    })

    if (kind !== 'neutral') {
      prevNonEmptyKind = kind
    }
    seenAnyContent = true
  }

  return out
}

/** Tách tiêu đề dạng "Quy tắc — Rule" thành phần Việt & phần Anh nếu có. */
export function splitBilingualTitle(raw: string): { vi: string; en: string } | null {
  const text = String(raw ?? '').trim()
  if (!text) return null
  const idx = text.indexOf(' — ')
  if (idx <= 0) return null
  const left = text.slice(0, idx).trim()
  const right = text.slice(idx + 3).trim()
  if (!left || !right) return null
  if (VIETNAMESE_DIACRITIC_RE.test(left) && !VIETNAMESE_DIACRITIC_RE.test(right) && /[A-Za-z]{2,}/.test(right)) {
    return { vi: left, en: right }
  }
  return null
}

/**
 * Tự nhận diện bộ slide đã được tạo sẵn Song ngữ Việt–Anh hay chưa (ví dụ slide mới tạo),
 * để tự bật giao diện cặp Việt–Anh + nút loa + tra từ ngay mà không cần bấm nút bổ sung.
 */
export function slidesHaveNativeBilingual(
  slides: Array<{
    title?: string
    content?: string
    blocks?: Array<{ header?: string; content?: string }>
  }>
): boolean {
  if (!Array.isArray(slides) || slides.length === 0) return false
  let pairedCount = 0
  for (const s of slides) {
    if (!s) continue
    if (splitBilingualTitle(s.title ?? '')) pairedCount += 1
    const blocks = Array.isArray(s.blocks) ? s.blocks : []
    for (const b of blocks) {
      if (splitBilingualTitle(b?.header ?? '')) pairedCount += 1
      const lines = parseBilingualVisualLines(b?.content ?? '')
      if (lines.some((l) => l.pairedWithAboveVi)) return true
    }
    if (blocks.length === 0 && s.content) {
      const lines = parseBilingualVisualLines(s.content)
      if (lines.some((l) => l.pairedWithAboveVi)) return true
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
    const parsed = parseBilingualVisualLines(trimmed)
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
