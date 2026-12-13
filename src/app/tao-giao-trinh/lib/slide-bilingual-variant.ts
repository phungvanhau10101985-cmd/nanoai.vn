import type { AISlideData, ContentBlock } from './curriculum-to-slides'

export const BILINGUAL_VARIANT_CODE = 'vi-en-bilingual' as const
export type SlideVariantCode = typeof BILINGUAL_VARIANT_CODE

export type SlideTextInput = {
  title?: string
  content?: string
  blocks?: Array<{ header?: string; content?: string }>
}

export type ProtectedTextBundle = {
  masked: string
  tokens: Array<{ token: string; original: string }>
}

const EMBED_MARKER_RE = /\[(?:quiz|image|youtube|geogebra|audio|video|chart|embed):[^\]]*\]/gi
const DISPLAY_MATH_RE = /\$\$[\s\S]+?\$\$/g
const INLINE_MATH_RE = /(?<!\\)\$(?!\$)([^$\n]+?)(?<!\\)\$/g

/**
 * Chuỗi chuẩn hóa chỉ phần văn bản slide (bỏ qua URL ảnh/infographic) để tính khóa cache ổn định.
 */
export function serializeSlidesTextForHash(slides: SlideTextInput[]): string {
  const parts: string[] = []
  for (let i = 0; i < slides.length; i += 1) {
    const s = slides[i] ?? {}
    parts.push(`#S${i}:${String(s.title ?? '').replace(/\s+/g, ' ').trim()}`)
    const blocks = Array.isArray(s.blocks) ? s.blocks : []
    if (blocks.length > 0) {
      for (let j = 0; j < blocks.length; j += 1) {
        const b = blocks[j] ?? {}
        parts.push(
          `B${j}:${String(b.header ?? '').replace(/\s+/g, ' ').trim()}|${String(b.content ?? '').replace(/\r\n/g, '\n').trim()}`
        )
      }
    } else if (typeof s.content === 'string' && s.content.trim()) {
      parts.push(`C:${s.content.replace(/\r\n/g, '\n').trim()}`)
    }
  }
  return parts.join('\n')
}

/**
 * Thay thế tạm toàn bộ embed marker và công thức LaTeX bằng token an toàn trước khi gửi AI.
 */
export function protectSlideSpecialTokens(text: string): ProtectedTextBundle {
  const tokens: Array<{ token: string; original: string }> = []
  let masked = String(text ?? '')

  const replaceWithToken = (prefix: string, regex: RegExp) => {
    masked = masked.replace(regex, (match) => {
      const idx = tokens.length
      const token = `[[${prefix}_${idx}]]`
      tokens.push({ token, original: match })
      return token
    })
  }

  replaceWithToken('EMBED', EMBED_MARKER_RE)
  replaceWithToken('MATH', DISPLAY_MATH_RE)
  replaceWithToken('MATH', INLINE_MATH_RE)

  return { masked, tokens }
}

/**
 * Khôi phục nguyên vẹn toàn bộ embed marker và công thức LaTeX sau khi AI trả về.
 * Nếu AI vô tình làm mất một marker embed nào, tự động nối lại ở cuối để không bao giờ mất quiz/hình.
 */
export function restoreSlideSpecialTokens(
  translated: string,
  tokens: Array<{ token: string; original: string }>
): string {
  let out = String(translated ?? '')
  const missingEmbeds: string[] = []

  for (const item of tokens) {
    if (out.includes(item.token)) {
      out = out.split(item.token).join(item.original)
    } else if (item.token.startsWith('[[EMBED_')) {
      missingEmbeds.push(item.original)
    }
  }

  if (missingEmbeds.length > 0) {
    const suffix = missingEmbeds.join('\n')
    out = out.trim() ? `${out.trim()}\n${suffix}` : suffix
  }
  return out
}

export type BilingualSlideTextOutput = {
  title?: string
  content?: string
  blocks?: Array<{ header?: string; content?: string }>
}

/**
 * Ghép phần chữ Song ngữ vào cấu trúc slide gốc 1-1:
 * giữ nguyên toàn bộ ảnh, visualLayout, visualCells, infographic, assistantImage, isAnswer...
 */
export function mergeBilingualTextIntoSlides<T extends SlideTextInput>(
  originalSlides: T[],
  bilingualSlides: BilingualSlideTextOutput[]
): T[] {
  return originalSlides.map((orig, si) => {
    const translated = bilingualSlides[si]
    if (!translated || typeof translated !== 'object') return orig

    const nextTitle =
      typeof translated.title === 'string' && translated.title.trim()
        ? translated.title.trim()
        : orig.title

    const origBlocks = Array.isArray(orig.blocks) ? orig.blocks : undefined
    const transBlocks = Array.isArray(translated.blocks) ? translated.blocks : undefined

    let nextBlocks = origBlocks
    if (origBlocks && origBlocks.length > 0 && transBlocks) {
      nextBlocks = origBlocks.map((origBlock, bi) => {
        const tb = transBlocks[bi]
        if (!tb || typeof tb !== 'object') return origBlock
        const nextHeader =
          typeof tb.header === 'string' && tb.header.trim()
            ? tb.header.trim()
            : origBlock.header
        const nextContent =
          typeof tb.content === 'string' && tb.content.trim()
            ? tb.content.trim()
            : origBlock.content
        return {
          ...origBlock,
          header: nextHeader,
          content: nextContent,
        }
      })
    }

    const nextContent =
      (!origBlocks || origBlocks.length === 0) &&
      typeof translated.content === 'string' &&
      translated.content.trim()
        ? translated.content.trim()
        : orig.content

    return {
      ...orig,
      title: nextTitle,
      ...(nextBlocks ? { blocks: nextBlocks } : {}),
      ...(nextContent !== undefined ? { content: nextContent } : {}),
    }
  })
}

export function normalizeStoredVariantSlides(raw: unknown): BilingualSlideTextOutput[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const blocksRaw = Array.isArray(row.blocks) ? row.blocks : undefined
    const blocks: Array<{ header?: string; content?: string }> | undefined = blocksRaw
      ? blocksRaw.map((b) => {
          const br = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>
          return {
            header: typeof br.header === 'string' ? br.header : '',
            content: typeof br.content === 'string' ? br.content : '',
          }
        })
      : undefined
    return {
      title: typeof row.title === 'string' ? row.title : '',
      ...(blocks ? { blocks } : {}),
      ...(typeof row.content === 'string' ? { content: row.content } : {}),
    }
  })
}

export function isAiSlideDataArray(input: unknown): input is AISlideData[] {
  return (
    Array.isArray(input) &&
    input.every(
      (s) =>
        s &&
        typeof s === 'object' &&
        (typeof (s as { title?: unknown }).title === 'string' ||
          Array.isArray((s as { blocks?: unknown }).blocks))
    )
  )
}

export type SlideTextOnlyBlock = Pick<ContentBlock, 'header' | 'content'>
