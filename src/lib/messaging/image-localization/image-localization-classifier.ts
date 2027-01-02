import type { ImageLocClassifyType, ImageLocOcrBlock } from './image-localization-types'
import { overlayItemsLookLikeTable } from '@/lib/translate-overlay'

export type { ImageLocOcrBlock }
import {
  IMAGE_LOC_COMPLEX_KEYWORDS,
  IMAGE_LOC_DOMAIN_REGEX,
  IMAGE_LOC_FACTORY_INTRO_KEYWORDS,
  IMAGE_LOC_LAUNDRY_KEYWORDS,
  IMAGE_LOC_LAUNDRY_STRONG_PATTERNS,
  IMAGE_LOC_PARAMETER_INDEX_LABELS,
  IMAGE_LOC_PARAMETER_SCALE_WORDS,
  IMAGE_LOC_PARAMETER_TITLE_PATTERNS,
  IMAGE_LOC_SIZE_LABELS,
  IMAGE_LOC_SIZE_TABLE_TITLE_PATTERNS,
  IMAGE_LOC_URGENT_DELETE_KEYWORDS,
} from './image-localization-keywords'

const HANZI_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/

export function isRealChineseHanzi(char: string): boolean {
  if (!char || char.length !== 1) return false
  const cp = char.codePointAt(0) ?? 0
  return (
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0x20000 && cp <= 0x2a6df)
  )
}

export function countHanzi(text: string): { count: number; chars: string[] } {
  const chars: string[] = []
  for (const ch of text || '') {
    if (isRealChineseHanzi(ch)) chars.push(ch)
  }
  return { count: chars.length, chars }
}

export function hasChineseText(text: string): boolean {
  return HANZI_RE.test(text || '')
}

function compactText(texts: string[]): string {
  return texts.join('\n').toLowerCase().replace(/[\s\u3000:_：\-|/]+/g, '')
}

export function hasFactoryIntroContext(blocks: ImageLocOcrBlock[]): boolean {
  const combined = blocks.map((b) => b.text || '').join('\n')
  return IMAGE_LOC_FACTORY_INTRO_KEYWORDS.some((k) => combined.includes(k))
}

/** Bỏ cụm nhà sản xuất khỏi dòng. Phần còn lại vẫn dịch; dòng chỉ còn cụm đó thì xóa chữ. */
export function stripFactoryIntroText(text: string): { matched: boolean; text: string } {
  const keys = IMAGE_LOC_FACTORY_INTRO_KEYWORDS.filter((key) => key && text.includes(key)).sort(
    (a, b) => b.length - a.length
  )
  if (!keys.length) return { matched: false, text }
  let next = text
  for (const key of keys) next = next.split(key).join(' ')
  next = next
    .replace(/\s+/g, ' ')
    .replace(/^[\s:：,，、|/／\-]+|[\s:：,，、|/／\-]+$/g, '')
    .trim()
  return { matched: true, text: next }
}

export function hasSizeTableContext(blocks: ImageLocOcrBlock[]): boolean {
  const texts = blocks.map((b) => String(b.text || '')).filter((t) => t.trim())
  if (!texts.length) return false
  const compact = compactText(texts)
  if (IMAGE_LOC_SIZE_TABLE_TITLE_PATTERNS.some((p) => compact.includes(p))) return true
  const labelCount = IMAGE_LOC_SIZE_LABELS.reduce((n, label) => n + (compact.includes(label) ? 1 : 0), 0)
  let sizeTokenCount = 0
  for (const text of texts) {
    const t = text.toLowerCase().replace(/[\s\u3000]+/g, '')
    if (/^(?:xxxs|xxs|xs|s|m|l|xl|xxl|xxxl|xxxxl|\d{2,3})(?:[-/](?:xxxs|xxs|xs|s|m|l|xl|xxl|xxxl|xxxxl|\d{2,3}))*$/.test(t)) {
      sizeTokenCount += 1
    } else if (/^\d+(?:[.,]\d+)?(?:cm|mm|kg|g|斤)?$/.test(t)) {
      sizeTokenCount += 1
    }
  }
  const combined = texts.join('\n').toLowerCase()
  const hasSizeKeyword = ['尺码', '尺寸', 'size'].some((k) => compact.includes(k))
  const hasUnit = /(?:cm|厘米|mm|kg|斤)/i.test(combined)
  if (hasSizeKeyword && labelCount >= 1 && sizeTokenCount >= 3) return true
  if (labelCount >= 2 && sizeTokenCount >= 5) return true
  return labelCount >= 2 && hasUnit && sizeTokenCount >= 3
}

export function hasLaundryCareContext(blocks: ImageLocOcrBlock[]): boolean {
  const texts = blocks.map((b) => String(b.text || '')).filter((t) => t.trim())
  if (!texts.length) return false
  const compact = compactText(texts)
  if (IMAGE_LOC_LAUNDRY_STRONG_PATTERNS.some((p) => compact.includes(p))) return true
  const detected = new Set<string>()
  for (const text of texts) {
    for (const kw of IMAGE_LOC_LAUNDRY_KEYWORDS) {
      if (text.includes(kw) || text.toLowerCase().includes(kw.toLowerCase())) detected.add(kw)
    }
  }
  if (detected.size < 2) return false
  return /手洗|机洗|水洗|干洗|漂白|熨烫|烘干|handwash|machinewash|dryclean|bleach|iron|tumbledry/.test(compact)
}

/**
 * Ảnh thông số dạng thanh chỉ số (商品参数: 版型 / 柔软 / 厚度 / 弹力).
 * Bảng thông số dài chỉ có «参数» không tính — ảnh đó vẫn vẽ local.
 */
export function hasProductParameterContext(blocks: ImageLocOcrBlock[]): boolean {
  const texts = blocks.map((b) => String(b.text || '')).filter((t) => t.trim())
  if (!texts.length) return false
  const compact = compactText(texts)
  const indexHits = IMAGE_LOC_PARAMETER_INDEX_LABELS.reduce(
    (n, label) => n + (compact.includes(label) ? 1 : 0),
    0
  )
  if (indexHits >= 2) return true
  const titled = IMAGE_LOC_PARAMETER_TITLE_PATTERNS.some((title) => compact.includes(title))
  if (!titled) return false
  if (indexHits >= 1) return true
  const scaleHits = IMAGE_LOC_PARAMETER_SCALE_WORDS.reduce(
    (n, word) => n + (compact.includes(word) ? 1 : 0),
    0
  )
  return scaleHits >= 2
}

export function hasSizeOrLaundryContext(blocks: ImageLocOcrBlock[]): boolean {
  return hasSizeTableContext(blocks) || hasLaundryCareContext(blocks)
}

export function isLaundryInstructionImage(blocks: ImageLocOcrBlock[]): boolean {
  if (hasLaundryCareContext(blocks)) return true
  return blocks.some((block) =>
    IMAGE_LOC_LAUNDRY_KEYWORDS.some((keyword) => (block.text || '').includes(keyword))
  )
}

function blockHasReturnCluster(text: string): boolean {
  return (text || '').includes('退')
}

const YEAR_KEYWORD_RE = /^\d{4}$/
const OLD_YEAR_BOUNDARY_RE = /(?<![A-Za-z0-9])(?:2019|2020|2021|2022|2023|2024)(?![A-Za-z0-9])/
const BENIGN_SINGLE_CHAR_COMPOUNDS = [
  // Cụm mô tả sản phẩm / bảng size lành tính chứa 价 / 换 / 推 / 荐 — không xóa oan ảnh đẹp
  '性价比',
  '换季',
  '可更换',
  '更换内胆',
  '更换鞋垫',
  '可替换',
  '替换装',
  '换洗',
  '推荐尺码',
  '尺码推荐',
  '推荐体重',
  '体重推荐',
  '推荐身高',
  '身高推荐',
  '推荐码数',
  '码数推荐',
  '穿着推荐',
  '搭配推荐',
]

function urgentDeleteHit(text: string): string | null {
  const t = text || ''
  const lowered = t.toLowerCase()
  let singleCheck = t
  for (const benign of BENIGN_SINGLE_CHAR_COMPOUNDS) {
    if (singleCheck.includes(benign)) singleCheck = singleCheck.split(benign).join(' ')
  }
  for (const kw of IMAGE_LOC_URGENT_DELETE_KEYWORDS) {
    if (!kw) continue
    if (kw.length === 1) {
      if (singleCheck.includes(kw)) return kw
      continue
    }
    if (YEAR_KEYWORD_RE.test(kw)) {
      if (new RegExp(`(?<![A-Za-z0-9])${kw}(?![A-Za-z0-9])`).test(t)) return kw
      continue
    }
    if (kw.toLowerCase() === 'click') {
      if (/(?<![A-Za-z])click(?![A-Za-z])/i.test(lowered)) return kw
      continue
    }
    if (t.includes(kw) || lowered.includes(kw.toLowerCase())) return kw
  }
  return null
}

function containsComplexKeyword(blocks: ImageLocOcrBlock[]): string | null {
  for (const b of blocks) {
    const t = b.text || ''
    for (const kw of IMAGE_LOC_COMPLEX_KEYWORDS) {
      if (t.includes(kw) || t.toLowerCase().includes(kw.toLowerCase())) return kw
    }
  }
  return null
}

function overlapRatio(blocks: ImageLocOcrBlock[]): number {
  const hanzi = blocks.filter((block) => hasChineseText(block.text || ''))
  if (hanzi.length < 2) return 0
  let overlapTotal = 0
  let overlapCount = 0
  for (let i = 0; i < hanzi.length; i++) {
    const a = hanzi[i].bbox
    for (let j = i + 1; j < hanzi.length; j++) {
      const b = hanzi[j].bbox
      const ax1 = a[0]
      const ay1 = a[1]
      const ax2 = a[2]
      const ay2 = a[3]
      const bx1 = b[0]
      const by1 = b[1]
      const bx2 = b[2]
      const by2 = b[3]
      const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1))
      const iy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1))
      const inter = ix * iy
      const areaA = Math.max(1, (ax2 - ax1) * (ay2 - ay1))
      const areaB = Math.max(1, (bx2 - bx1) * (by2 - by1))
      if (inter > 0) {
        overlapTotal += inter / Math.min(areaA, areaB)
        overlapCount += 1
      }
    }
  }
  return overlapCount ? overlapTotal / overlapCount : 0
}

export function classifyImage(
  blocks: ImageLocOcrBlock[],
  _ignore: ImageLocOcrBlock[],
  _originalUrl: string
): { type: ImageLocClassifyType; reason: string; details: Record<string, unknown> } {
  void _ignore
  void _originalUrl
  const nonempty = blocks.filter((b) => (b.text || '').trim())
  for (const b of nonempty) {
    if (blockHasReturnCluster(b.text)) continue
    const hit = urgentDeleteHit(b.text)
    if (hit) {
      return {
        type: 'delete',
        reason: `URGENT DELETE: ${hit}`,
        details: { detected_keyword: hit, text_snippet: b.text.slice(0, 100), urgent_delete: true },
      }
    }
  }

  let totalHanzi = 0
  const allHanzi: string[] = []
  for (const b of nonempty) {
    const { count, chars } = countHanzi(b.text)
    totalHanzi += count
    allHanzi.push(...chars)
  }
  if (totalHanzi < 2) {
    return {
      type: 'keep',
      reason:
        totalHanzi === 0
          ? 'Không có chữ Hán (chỉ có Latin/số/ký tự thông thường)'
          : `Chỉ có ${totalHanzi} ký tự Hán, cần ít nhất 2 ký tự`,
      details: { hanzi_count: totalHanzi, has_sufficient_hanzi: false, is_clean: true },
    }
  }

  const laundryKw = nonempty
    .flatMap((b) => IMAGE_LOC_LAUNDRY_KEYWORDS.filter((k) => (b.text || '').includes(k)))
    .find(Boolean)
  if (laundryKw || hasLaundryCareContext(nonempty)) {
    return {
      type: 'gemini',
      reason: `Chứa từ khóa hướng dẫn giặt tẩy: ${laundryKw || 'laundry'} - ${totalHanzi} Hán tự`,
      details: { laundry_keyword: laundryKw || 'laundry', hanzi_count: totalHanzi, has_laundry_care: true },
    }
  }

  const ov = overlapRatio(nonempty)
  if (ov > 0.05) {
    return {
      type: 'gemini',
      reason: `Chữ Hán bị đè nghiêm trọng (${(ov * 100).toFixed(1)}% > 5%) - ${totalHanzi} Hán tự`,
      details: { overlap_ratio: ov, hanzi_count: totalHanzi, has_overlap: true },
    }
  }

  const complex = containsComplexKeyword(nonempty)
  if (complex) {
    return {
      type: 'gemini',
      reason: `Chứa nội dung phức tạp: ${complex} - ${totalHanzi} Hán tự`,
      details: { complex_keyword: complex, hanzi_count: totalHanzi },
    }
  }

  return {
    type: 'local',
    reason: `Ảnh nhiều chữ Hán thông thường (${nonempty.length} blocks, ${totalHanzi} Hán tự, không bị đè, không phức tạp)`,
    details: { text_blocks: nonempty.length, hanzi_count: totalHanzi, is_normal_chinese: true },
  }
}

export function localBlocksNeedDraw(
  blocks: ImageLocOcrBlock[]
): { action: 'deleted' | 'empty' | 'draw'; blocks: ImageLocOcrBlock[]; message: string } {
  for (const b of blocks) {
    if (blockHasReturnCluster(b.text || '')) continue
    const hit = urgentDeleteHit(b.text || '')
    if (hit) {
      return { action: 'deleted', blocks: [], message: 'Xóa theo keyword cấm trong local translator' }
    }
  }

  const draw: ImageLocOcrBlock[] = []
  for (const b of blocks) {
    let text = (b.text || '').trim()
    if (!text) continue
    if (blockHasReturnCluster(text)) {
      draw.push({ text: '', bbox: b.bbox })
      continue
    }
    const factory = stripFactoryIntroText(text)
    if (factory.matched && countHanzi(factory.text).count < 2) {
      draw.push({ text: '', bbox: b.bbox })
      continue
    }
    if (factory.matched) text = factory.text
    const isDomain = IMAGE_LOC_DOMAIN_REGEX.test(text) || /www\.|\.com|\.cn|\.net|\.org|\.vn/i.test(text)
    const isOldYear = OLD_YEAR_BOUNDARY_RE.test(text)
    const hasJin = text.includes('斤')
    if (isDomain || isOldYear) {
      draw.push({ text: '', bbox: b.bbox })
      continue
    }
    // Chỉ bỏ 1 chữ Hán đứng trơ trọi (rác OCR); giữ nguyên nếu đi kèm số/chữ (VD: 100支, 280克, 3色) hoặc từ đơn có nghĩa.
    if (!hasJin && countHanzi(text).count === 1) {
      const compactSingle = text.replace(/\s+/g, '')
      const meaningfulSingle = '支克色码层件套男女黑白灰蓝红绿黄粉紫棕棉麻绒毛薄厚软硬弹松紧大小长短宽窄高低中'
      if (compactSingle.length === 1 && !meaningfulSingle.includes(compactSingle)) continue
    }
    if (hasJin || hasChineseText(text) || /^\d+(?:[.,]\d+)?\s*cm$/i.test(text)) {
      draw.push(text === (b.text || '').trim() ? b : { ...b, text })
    }
  }
  if (!draw.length) return { action: 'empty', blocks: [], message: 'Không có block local cần xử lý' }
  return {
    action: 'draw',
    blocks: appendTableLayoutNeighbors(blocks, draw),
    message: 'OCR: DeepSeek dịch chữ + vẽ lại chữ lên ảnh (local)',
  }
}

/** Ô Latin trong bảng thông số là mốc cột. Không dịch, không tô đè. */
function appendTableLayoutNeighbors(all: ImageLocOcrBlock[], draw: ImageLocOcrBlock[]): ImageLocOcrBlock[] {
  const probes = draw
    .filter((block) => (block.text || '').trim())
    .map((block) => ({
      bbox: {
        x: block.bbox[0],
        y: block.bbox[1],
        width: Math.max(1, block.bbox[2] - block.bbox[0]),
        height: Math.max(1, block.bbox[3] - block.bbox[1]),
      },
      translatedText: block.text || 'x',
    }))
  if (!overlayItemsLookLikeTable(probes)) return draw
  const top = Math.min(...probes.map((item) => item.bbox.y)) - 8
  const bottom = Math.max(...probes.map((item) => item.bbox.y + item.bbox.height)) + 36
  const left = Math.min(...probes.map((item) => item.bbox.x)) - 8
  const right = Math.max(...probes.map((item) => item.bbox.x + item.bbox.width)) + 560
  const extra: ImageLocOcrBlock[] = []
  for (const block of all) {
    if (draw.includes(block)) continue
    const text = (block.text || '').trim()
    if (!text || hasChineseText(text)) continue
    const midX = (block.bbox[0] + block.bbox[2]) / 2
    const midY = (block.bbox[1] + block.bbox[3]) / 2
    if (midY < top || midY > bottom || midX < left || midX > right) continue
    extra.push({ ...block, layoutOnly: true })
  }
  return extra.length ? [...draw, ...extra] : draw
}

export function convertJinWeightText(text: string): string {
  const toKg = (n: string) => Math.round(Number(n) * 0.5 * 100) / 100
  return text
    .replace(
      /(\d+(?:\.\d+)?)\s*(?:斤\s*)?([-~–—－～至到]+)\s*(\d+(?:\.\d+)?)\s*斤/g,
      (_m, a, sep, b) => `${toKg(a)}${sep}${toKg(b)} kg`
    )
    .replace(/(\d+(?:\.\d+)?)\s*斤/g, (_m, n) => `${toKg(n)} kg`)
}
