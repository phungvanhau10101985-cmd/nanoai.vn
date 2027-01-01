/**
 * Vẽ mới 100% ảnh bảng size, hướng dẫn giặt tẩy và bảng thông số (Template Vector Renderer).
 *
 * CHỈ dùng cho ảnh dạng phiếu/bảng dữ liệu (`size`, `laundry`, `params`) — KHÔNG dùng cho ảnh sản phẩm.
 * Luồng:
 *   1. Dò chính xác vị trí mũi tên tam giác ▼ trên các thanh chỉ số (Sharp pixel scan, bất biến độ phân giải).
 *   2. Gửi kết quả OCR + tọa độ sang DeepSeek JSON mode (temperature=0).
 *   3. Hậu kiểm nghiêm ngặt: 0 chữ Hán còn sót, quy đổi 斤 -> kg, bảo toàn số đo cm, bảo vệ ảnh sản phẩm.
 *   4. Vẽ mới hoàn toàn bằng SVG vector siêu lấy mẫu 2x (density 144 -> resize 1000px) sắc nét.
 *   5. Nếu JSON không đạt kiểm định thì trả về null để pipeline tự fallback an toàn sang GPT / vẽ đè local.
 */
import sharp from 'sharp'
import type { ImageLocOcrBlock } from './image-localization-types'
import { LANGUAGE_LABELS, imageLocJpegQuality } from './image-localization-config'
import { deepseekPartnerChat } from '@/lib/messaging/partner-ai-llm'
import {
  hasLaundryCareContext,
  hasProductParameterContext,
  hasSizeTableContext,
} from './image-localization-classifier'
import type { ImageLocSheetKind } from './sheet-cache'

const HANZI_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g
const BOX_NOISE_RE = /[\u25a0-\u25a9\u25fb-\u25fe\ufffd□▪▫]+/g

const SECTION_LABELS: Record<string, { defaultTitle: string; laundry: string; index: string }> = {
  vi: {
    defaultTitle: 'THÔNG TIN SẢN PHẨM',
    laundry: 'HƯỚNG DẪN GIẶT ỦI',
    index: 'CHỈ SỐ CHẤT LIỆU & FORM DÁNG',
  },
  en: {
    defaultTitle: 'PRODUCT INFORMATION',
    laundry: 'CARE & WASHING INSTRUCTIONS',
    index: 'FABRIC & FIT INDEX',
  },
  th: {
    defaultTitle: 'ข้อมูลสินค้า',
    laundry: 'คำแนะนำการซักรีด',
    index: 'ดัชนีเนื้อผ้าและทรง',
  },
  id: {
    defaultTitle: 'INFORMASI PRODUK',
    laundry: 'PETUNJUK PERAWATAN',
    index: 'INDEKS BAHAN & POTONGAN',
  },
}

const INDEX_BAR_KEYS = [
  '厚度指数',
  '长度指数',
  '弹力指数',
  '柔软指数',
  '版型指数',
  '透视指数',
  '透气指数',
  '舒适指数',
] as const

const INDEX_SCALE_TOKENS = [
  '偏薄', '适中', '偏厚', '加厚', '薄款', '常规', '厚款',
  '短款', '中长', '长款', '超长',
  '无弹', '微弹', '中弹', '高弹', '超弹',
  '偏硬', '较软', '柔软', '超柔',
  '紧身', '修身', '合身', '宽松', 'oversize',
  '不透', '微透', '透明',
]

const VALID_LAUNDRY_ICONS = new Set([
  'no_wash', 'wash_30', 'hand_wash', 'no_bleach', 'no_tumble_dry',
  'hang_dry', 'no_sun', 'steam_iron', 'iron_110', 'iron_150', 'dry_clean',
])

const LABEL_TO_INDEX_KEY_HINTS: Array<[string[], string]> = [
  [['do day', 'thickness', 'day mong', 'mau day'], '厚度指数'],
  [['do dai', 'chieu dai', 'length'], '长度指数'],
  [['co gian', 'dan hoi', 'elastic', 'stretch'], '弹力指数'],
  [['do mem', 'mem mai', 'soft'], '柔软指数'],
  [['form', 'phom', 'kieu dang', 'fit', 'silhouette'], '版型指数'],
  [['do trong', 'xuyen thau', 'sheer', 'transparent'], '透视指数'],
  [['thoang khi', 'breath'], '透气指数'],
]

export type SheetTemplateDoc = {
  title: string
  subtitle: string
  specs: Array<{ label: string; value: string }>
  size_table: { headers: string[]; rows: string[][] } | null
  laundry_icons: Array<{ icon: string; label: string }>
  care_notes: string[]
  index_bars: Array<{ label: string; options: string[]; active_index: number }>
  footer_note: string
}

export function imageLocTemplateSheetEnabled(): boolean {
  const raw = (process.env.IMAGE_LOCALIZATION_TEMPLATE_SHEET_ENABLED || 'true').trim().toLowerCase()
  return !['0', 'false', 'no', 'off'].includes(raw)
}

/**
 * Phát hiện nghiêm ngặt ảnh phiếu/bảng đủ chuẩn vẽ mới 100% (KHÔNG kích hoạt trên từ giặt lẻ ở ảnh sản phẩm).
 */
export function templateSheetKinds(blocks: ImageLocOcrBlock[]): ImageLocSheetKind[] {
  const kinds: ImageLocSheetKind[] = []
  if (hasSizeTableContext(blocks)) kinds.push('size')
  if (hasLaundryCareContext(blocks)) kinds.push('laundry')
  if (hasProductParameterContext(blocks)) kinds.push('params')
  return kinds
}

function cleanText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\u2103/g, '°C')
    .replace(/\u2109/g, '°F')
    .replace(/：/g, ':')
    .replace(/，/g, ', ')
    .replace(/。/g, '.')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/％/g, '%')
    .replace(/～/g, '-')
    .replace(BOX_NOISE_RE, ' ')
    .replace(/(\d),\s+(\d)/g, '$1.$2')
    .replace(/\s+/g, ' ')
    .trim()
}

function convertJinInText(text: string): string {
  if (!text || !text.includes('斤')) return text
  const fmtKg = (rawNum: string): string => {
    const val = Number(rawNum.replace(',', '.')) * 0.5
    if (!Number.isFinite(val)) return `${rawNum}kg`
    return Math.abs(val - Math.round(val)) < 1e-6 ? `${Math.round(val)}kg` : `${val.toFixed(1)}kg`
  }
  return text
    .replace(/(\d+(?:[.,]\d+)?)\s*[-~–—至到]\s*(\d+(?:[.,]\d+)?)\s*斤/g, (_m, a: string, b: string) => {
      return `${fmtKg(a).replace(/kg$/, '')}-${fmtKg(b)}`
    })
    .replace(/(\d+(?:[.,]\d+)?)\s*斤/g, (_m, a: string) => fmtKg(a))
}

function normCompare(text: string): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '')
}

function resolveCvBarActive(
  srcKey: string,
  label: string,
  cvMap: Record<string, number>,
  fallback: unknown
): number {
  if (srcKey && Object.prototype.hasOwnProperty.call(cvMap, srcKey)) {
    return cvMap[srcKey]
  }
  const normLbl = String(label || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
  for (const [hints, key] of LABEL_TO_INDEX_KEY_HINTS) {
    if (Object.prototype.hasOwnProperty.call(cvMap, key) && hints.some((h) => normLbl.includes(h))) {
      return cvMap[key]
    }
  }
  const parsed = Number(fallback)
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 1
}

/**
 * Dò vị trí chính xác của tam giác ▼ (0 | 1 | 2) trên từng thanh chỉ số — bất biến theo độ phân giải.
 */
export async function detectIndexBarActiveIndices(
  imageBytes: Buffer,
  blocks: ImageLocOcrBlock[]
): Promise<Record<string, number>> {
  const labelNodes: Array<{ key: string; bbox: [number, number, number, number] }> = []
  for (const b of blocks) {
    const compact = (b.text || '').replace(/\s+/g, '')
    for (const key of INDEX_BAR_KEYS) {
      if (compact.includes(key)) {
        labelNodes.push({ key, bbox: b.bbox })
        break
      }
    }
  }
  if (!labelNodes.length) return {}

  let gray: Buffer
  let width: number
  let height: number
  try {
    const res = await sharp(imageBytes, { limitInputPixels: false })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true })
    gray = res.data
    width = res.info.width
    height = res.info.height
  } catch {
    return {}
  }
  if (width < 20 || height < 20) return {}

  const found: Record<string, number> = {}
  for (const { key, bbox } of labelNodes) {
    const [lx1, ly1, lx2, ly2] = bbox
    const lh = Math.max(12, ly2 - ly1)
    if (lx2 <= lx1) continue

    let rightLimit = width - 4
    for (const other of labelNodes) {
      if (other.key === key) continue
      const [ox1, oy1, , oy2] = other.bbox
      if (ox1 > lx2 && Math.abs((oy1 + oy2) / 2 - (ly1 + ly2) / 2) <= lh * 2.2) {
        rightLimit = Math.min(rightLimit, ox1 - 8)
      }
    }

    const scaleBoxes: Array<[number, number, number, number]> = []
    for (const b of blocks) {
      const [bx1, by1, bx2, by2] = b.bbox
      if (bx2 <= bx1 || bx1 < lx2 - 4 || bx2 > rightLimit + 12) continue
      if (by1 < ly1 - Math.trunc(lh * 0.5) || by1 > ly2 + Math.trunc(lh * 2.5)) continue
      const ct = (b.text || '').replace(/\s+/g, '').toLowerCase()
      if (INDEX_SCALE_TOKENS.some((tok) => ct.includes(tok))) {
        scaleBoxes.push([bx1, by1, bx2, by2])
      }
    }

    let optLeft: number
    let optRight: number
    let optTop: number
    if (scaleBoxes.length) {
      optLeft = Math.max(lx2 + 4, Math.min(...scaleBoxes.map((s) => s[0])) - Math.max(4, Math.trunc(lh * 0.3)))
      optRight = Math.min(rightLimit, Math.max(...scaleBoxes.map((s) => s[2])) + Math.max(4, Math.trunc(lh * 0.3)))
      optTop = Math.min(...scaleBoxes.map((s) => s[1]))
    } else {
      optLeft = Math.min(width - 2, lx2 + Math.max(6, Math.trunc(lh * 0.3)))
      optRight = Math.min(rightLimit, lx2 + Math.trunc(width * 0.3))
      optTop = ly2
    }
    optLeft = Math.max(0, Math.min(width - 2, Math.trunc(optLeft)))
    optRight = Math.max(optLeft + 1, Math.min(width, Math.trunc(optRight)))
    const roiW = optRight - optLeft
    if (roiW < 24) continue

    const stripTop = Math.max(0, Math.trunc(optTop) - Math.max(20, Math.trunc(lh * 1.45)))
    const stripBot = Math.max(stripTop + 6, Math.min(height, Math.trunc(optTop) - 2))
    const roiH = stripBot - stripTop
    if (roiH < 6) continue

    // Tìm đường kẻ ngang thanh chỉ số (pixel xám/đậm trải dài > 45% bề rộng)
    const barRows: number[] = []
    let bestRow = 0
    let bestRatio = -1
    for (let ry = 0; ry < roiH; ry++) {
      let dark = 0
      const base = (stripTop + ry) * width + optLeft
      for (let rx = 0; rx < roiW; rx++) {
        if (gray[base + rx] < 225) dark++
      }
      const ratio = dark / roiW
      if (ratio >= 0.45) barRows.push(ry)
      if (ratio > bestRatio) {
        bestRatio = ratio
        bestRow = ry
      }
    }
    const barY = barRows.length ? barRows[0] : bestRow

    const scanBand = (yStart: number, yEnd: number): Int32Array => {
      const colInk = new Int32Array(roiW)
      const s = Math.max(0, yStart)
      const e = Math.min(roiH, yEnd)
      for (let ry = s; ry < e; ry++) {
        const base = (stripTop + ry) * width + optLeft
        for (let rx = 0; rx < roiW; rx++) {
          if (gray[base + rx] < 175) colInk[rx]++
        }
      }
      return colInk
    }

    const triTop = Math.max(0, barY - Math.max(10, Math.trunc(lh * 0.85)))
    const triBot = Math.max(triTop + 2, barY - 1)
    let colInk = scanBand(triTop, triBot)
    let maxInk = 0
    for (let rx = 0; rx < roiW; rx++) if (colInk[rx] > maxInk) maxInk = colInk[rx]

    if (maxInk < 2) {
      const belowTop = Math.min(roiH - 1, (barRows.length ? barRows[barRows.length - 1] : barY) + 2)
      const belowBot = Math.min(roiH, belowTop + Math.max(10, Math.trunc(lh * 0.85)))
      colInk = scanBand(belowTop, belowBot)
      maxInk = 0
      for (let rx = 0; rx < roiW; rx++) if (colInk[rx] > maxInk) maxInk = colInk[rx]
    }
    if (maxInk < 2) continue

    const thresh = Math.max(2, Math.trunc(maxInk * 0.5))
    let sumX = 0
    let cntX = 0
    for (let rx = 0; rx < roiW; rx++) {
      if (colInk[rx] >= thresh) {
        sumX += rx
        cntX++
      }
    }
    if (!cntX) continue
    const frac = sumX / cntX / Math.max(1, roiW - 1)
    found[key] = frac < 0.34 ? 0 : frac < 0.66 ? 1 : 2
  }
  return found
}

/**
 * Tỉ lệ pixel ảnh chụp màu sống động (bỏ nền trắng/xám/đen/kem nhạt) để tránh vẽ đè ảnh sản phẩm.
 */
export async function measureVividPhotoRatio(imageBytes: Buffer): Promise<number> {
  try {
    const raw = await sharp(imageBytes, { limitInputPixels: false })
      .resize(200, 200, { fit: 'fill' })
      .removeAlpha()
      .raw()
      .toBuffer()
    const total = Math.floor(raw.length / 3)
    if (!total) return 0
    let vivid = 0
    for (let i = 0; i < total * 3; i += 3) {
      const r = raw[i]
      const g = raw[i + 1]
      const b = raw[i + 2]
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      const sat = max === 0 ? 0 : Math.round(((max - min) / max) * 255)
      if (sat > 65 && max > 30 && max < 238) vivid++
    }
    return vivid / total
  } catch {
    return 0
  }
}

export function sanitizeAndValidateSheetDoc(
  rawDoc: unknown,
  blocks: ImageLocOcrBlock[],
  cvBars: Record<string, number> = {},
  language = 'vi'
): { doc: SheetTemplateDoc | null; errors: string[] } {
  const errors: string[] = []
  if (!rawDoc || typeof rawDoc !== 'object' || Array.isArray(rawDoc)) {
    return { doc: null, errors: ['JSON không phải object'] }
  }
  const src = rawDoc as Record<string, unknown>
  const sec = SECTION_LABELS[(language || 'vi').toLowerCase()] || SECTION_LABELS.vi

  const title = cleanText(convertJinInText(String(src.title || sec.defaultTitle)))
  const subtitle = cleanText(convertJinInText(String(src.subtitle || '')))
  const footer_note = cleanText(convertJinInText(String(src.footer_note || '')))

  const specs: Array<{ label: string; value: string }> = []
  if (Array.isArray(src.specs)) {
    for (const item of src.specs) {
      if (!item || typeof item !== 'object') continue
      const sp = item as Record<string, unknown>
      const label = cleanText(convertJinInText(String(sp.label || ''))).replace(/[:：]+$/, '')
      const value = cleanText(convertJinInText(String(sp.value || '')))
      if (label && value) specs.push({ label, value })
    }
  }

  const laundry_icons: Array<{ icon: string; label: string }> = []
  const seenIcons = new Set<string>()
  if (Array.isArray(src.laundry_icons)) {
    for (const item of src.laundry_icons) {
      if (!item || typeof item !== 'object') continue
      const ic = item as Record<string, unknown>
      let icon = String(ic.icon || 'dry_clean').trim().toLowerCase()
      if (!VALID_LAUNDRY_ICONS.has(icon)) icon = 'dry_clean'
      const label = cleanText(convertJinInText(String(ic.label || '')))
      const sig = `${icon}:${normCompare(label)}`
      if (label && !seenIcons.has(sig)) {
        seenIcons.add(sig)
        laundry_icons.push({ icon, label })
      }
    }
  }

  const iconNorms = new Set<string>(laundry_icons.map((ic) => normCompare(ic.label)))
  iconNorms.add(normCompare(sec.laundry))
  const footerNorm = normCompare(footer_note)
  const care_notes: string[] = []
  const seenNotes = new Set<string>()
  if (Array.isArray(src.care_notes)) {
    for (const rawNote of src.care_notes) {
      const note = cleanText(convertJinInText(String(rawNote || '')))
      if (!note) continue
      const nn = normCompare(note)
      if (!nn || seenNotes.has(nn) || iconNorms.has(nn) || (footerNorm && nn === footerNorm)) continue
      if (note.length <= 28 && [...iconNorms].some((inorm) => inorm && (nn.includes(inorm) || inorm.includes(nn)))) {
        continue
      }
      seenNotes.add(nn)
      care_notes.push(note)
    }
  }

  let size_table: { headers: string[]; rows: string[][] } | null = null
  if (src.size_table && typeof src.size_table === 'object' && !Array.isArray(src.size_table)) {
    const rt = src.size_table as Record<string, unknown>
    const rawHeaders = Array.isArray(rt.headers)
      ? rt.headers.map((h) =>
          String(h ?? '')
            .split('\n')
            .map((part) => cleanText(convertJinInText(part)))
            .filter(Boolean)
            .join('\n')
        )
      : []
    const rawRows = Array.isArray(rt.rows) ? rt.rows : []
    if (rawHeaders.length >= 2 && rawRows.length >= 1) {
      const nCols = rawHeaders.length
      const cleanRows: string[][] = []
      for (const r of rawRows) {
        if (!Array.isArray(r) || !r.length) continue
        const vals = r.slice(0, nCols).map((c) => cleanText(convertJinInText(String(c ?? ''))))
        while (vals.length < nCols) vals.push('')
        if (vals.some(Boolean)) cleanRows.push(vals)
      }
      if (cleanRows.length) size_table = { headers: rawHeaders, rows: cleanRows }
    }
  }

  const index_bars: Array<{ label: string; options: string[]; active_index: number }> = []
  if (Array.isArray(src.index_bars)) {
    for (const item of src.index_bars) {
      if (!item || typeof item !== 'object') continue
      const bar = item as Record<string, unknown>
      const label = cleanText(bar.label)
      const options = Array.isArray(bar.options)
        ? bar.options.map((o) => cleanText(o)).filter(Boolean).slice(0, 3)
        : []
      if (!label || options.length < 2) continue
      const srcKey = String(bar.source_key || '').trim()
      const activeRaw = resolveCvBarActive(srcKey, label, cvBars, bar.active_index ?? 1)
      const active_index = Math.max(0, Math.min(options.length - 1, activeRaw))
      index_bars.push({ label, options, active_index })
    }
  }

  if (!size_table && !specs.length && !laundry_icons.length && !index_bars.length) {
    errors.push('JSON rỗng (không có bảng size, thông số, giặt ủi hay thanh chỉ số)')
    return { doc: null, errors }
  }

  const visibleTexts: string[] = [title, subtitle, footer_note]
  for (const sp of specs) visibleTexts.push(sp.label, sp.value)
  for (const ic of laundry_icons) visibleTexts.push(ic.label)
  visibleTexts.push(...care_notes)
  if (size_table) {
    visibleTexts.push(...size_table.headers)
    for (const r of size_table.rows) visibleTexts.push(...r)
  }
  for (const bar of index_bars) visibleTexts.push(bar.label, ...bar.options)

  const joinedVisible = visibleTexts.join(' ')
  const hanzi = joinedVisible.match(HANZI_RE)
  if (hanzi && hanzi.length > 0) {
    errors.push(`Còn ${hanzi.length} chữ Hán chưa dịch: ${hanzi.slice(0, 8).join('')}`)
  }
  if (joinedVisible.includes('斤')) {
    errors.push('Còn đơn vị 斤 chưa đổi sang kg')
  }

  // Hậu kiểm bảo toàn số đo cm từ OCR gốc
  const sourceText = blocks.map((b) => String(b.text || '')).join(' ')
  const compactOut = joinedVisible.replace(/\s+/g, '').replace(/,/g, '.')
  const missingCm: string[] = []
  const cmRe = /(\d+(?:[.,]\d+)?)\s*(?:cm|厘米)/gi
  let match: RegExpExecArray | null
  while ((match = cmRe.exec(sourceText)) !== null) {
    const tok = match[1].replace(',', '.').replace(/\.0$/, '')
    if (!tok) continue
    const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (!new RegExp(`(?<!\\d)${esc}(?!\\d)`).test(compactOut)) {
      if (!missingCm.includes(tok)) missingCm.push(tok)
    }
  }
  if (missingCm.length) {
    errors.push(`Thiếu số đo cm: ${missingCm.slice(0, 6).join(', ')}`)
  }

  if (errors.length) return { doc: null, errors }

  return {
    doc: {
      title: title || sec.defaultTitle,
      subtitle,
      specs,
      size_table,
      laundry_icons,
      care_notes,
      index_bars,
      footer_note,
    },
    errors: [],
  }
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Ước lượng độ rộng chữ (px) an toàn cho font sans-serif tiếng Việt (có dư nhẹ ~8% chống tràn). */
function estimateTextPx(text: string, fontSize: number, bold = false): number {
  let units = 0
  for (const ch of text) {
    if (ch === ' ') units += 0.30
    else if (/[ilI1.,:;|!'`()[\]]/.test(ch)) units += 0.34
    else if (/[mwMW@]/.test(ch)) units += 0.88
    else if (/[A-ZĐÂĂÊÔƠƯÀ-Ỹ]/.test(ch)) units += 0.68
    else units += 0.57
  }
  return units * fontSize * (bold ? 1.07 : 1.0)
}

function wrapTextPx(text: string, fontSize: number, maxWidthPx: number, bold = false): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const lines: string[] = []
  let cur = ''
  for (const word of words) {
    const cand = cur ? `${cur} ${word}` : word
    if (estimateTextPx(cand, fontSize, bold) <= maxWidthPx || !cur) {
      cur = cand
    } else {
      lines.push(cur)
      cur = word
    }
  }
  if (cur) lines.push(cur)
  return lines
}

function fitFontSize(text: string, maxWidthPx: number, startPx: number, minPx: number, bold = false): number {
  for (let px = startPx; px >= minPx; px--) {
    if (estimateTextPx(text, px, bold) <= maxWidthPx) return px
  }
  return minPx
}

function svgLaundryIcon(icon: string, cx: number, cy: number): string {
  const stroke = '#222222'
  switch (icon) {
    case 'no_wash':
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M-16,-6 L-12,12 L12,12 L16,-6"/>
        <path d="M-14,-1 Q-7,-5 0,-1 T14,-1" stroke-width="1.7"/>
        <line x1="-14" y1="-12" x2="14" y2="14"/>
        <line x1="14" y1="-12" x2="-14" y2="14"/>
      </g>`
    case 'wash_30':
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M-16,-6 L-12,12 L12,12 L16,-6"/>
        <path d="M-14,-1 Q-7,-5 0,-1 T14,-1" stroke-width="1.7"/>
        <text x="0" y="7" text-anchor="middle" font-size="10.5" font-weight="700" fill="${stroke}" stroke="none">30°</text>
      </g>`
    case 'hand_wash':
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M-16,-6 L-12,12 L12,12 L16,-6"/>
        <path d="M-14,-1 Q-7,-5 0,-1 T14,-1" stroke-width="1.7"/>
        <line x1="0" y1="-14" x2="0" y2="4"/>
      </g>`
    case 'no_bleach':
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="0,-14 15,13 -15,13"/>
        <line x1="-14" y1="-10" x2="14" y2="15"/>
        <line x1="14" y1="-10" x2="-14" y2="15"/>
      </g>`
    case 'no_tumble_dry':
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="-14" y="-14" width="28" height="28"/>
        <circle cx="0" cy="0" r="10" stroke-width="1.8"/>
        <line x1="-15" y1="-15" x2="15" y2="15"/>
        <line x1="15" y1="-15" x2="-15" y2="15"/>
      </g>`
    case 'hang_dry':
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="-14" y="-14" width="28" height="28"/>
        <line x1="-4" y1="-8" x2="-4" y2="8"/>
        <line x1="4" y1="-8" x2="4" y2="8"/>
      </g>`
    case 'no_sun':
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="0" cy="0" r="7"/>
        <line x1="0" y1="-15" x2="0" y2="-10"/><line x1="0" y1="10" x2="0" y2="15"/>
        <line x1="-15" y1="0" x2="-10" y2="0"/><line x1="10" y1="0" x2="15" y2="0"/>
        <line x1="-12" y1="-12" x2="12" y2="12"/><line x1="12" y1="-12" x2="-12" y2="12"/>
      </g>`
    case 'steam_iron':
    case 'iron_110':
    case 'iron_150': {
      const dots =
        icon === 'iron_150'
          ? `<circle cx="-3" cy="4" r="2" fill="${stroke}" stroke="none"/><circle cx="3" cy="4" r="2" fill="${stroke}" stroke="none"/>`
          : `<circle cx="0" cy="4" r="2" fill="${stroke}" stroke="none"/>`
      const steam =
        icon === 'steam_iron'
          ? `<line x1="-7" y1="12" x2="-9" y2="17" stroke-width="1.6"/><line x1="0" y1="12" x2="0" y2="17" stroke-width="1.6"/><line x1="7" y1="12" x2="9" y2="17" stroke-width="1.6"/>`
          : ''
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M-10,-7 L7,-7 L14,8 L-14,8 L-12,0 L-2,-1 L10,-1"/>
        ${dots}${steam}
      </g>`
    }
    default:
      return `<g transform="translate(${cx},${cy})" fill="none" stroke="${stroke}" stroke-width="2.2">
        <circle cx="0" cy="0" r="14"/>
        <text x="0" y="5" text-anchor="middle" font-size="15" font-weight="700" fill="${stroke}" stroke="none">P</text>
      </g>`
  }
}

export function renderSheetTemplateSvg(doc: SheetTemplateDoc, language = 'vi'): string {
  const W = 1000
  const PAD = 54
  const INNER = W - PAD * 2
  const sec = SECTION_LABELS[(language || 'vi').toLowerCase()] || SECTION_LABELS.vi
  const fontFamily = "'Liberation Sans', 'Noto Sans', 'DejaVu Sans', Arial, sans-serif"
  const parts: string[] = []

  // Dynamic spec label column width so long labels never collide with values
  let specLblColW = 210
  if (doc.specs.length) {
    const maxLblW = Math.max(...doc.specs.map((sp) => estimateTextPx(`${sp.label}:`, 19, true)))
    specLblColW = Math.max(180, Math.min(340, Math.ceil(maxLblW + 30)))
  }
  const specValMaxW = Math.max(200, INNER - 56 - specLblColW)

  let y = 58
  const titleTxt = (doc.title || sec.defaultTitle).toUpperCase()
  const titleFs = fitFontSize(titleTxt, INNER, 30, 20, true)
  parts.push(
    `<text x="${W / 2}" y="${y + Math.round(titleFs * 0.85)}" text-anchor="middle" font-size="${titleFs}" font-weight="700" fill="#18181b">${escapeXml(titleTxt)}</text>`
  )
  y += 44
  parts.push(`<rect x="${W / 2 - 42}" y="${y}" width="84" height="4" rx="2" fill="#18181b"/>`)
  y += 22
  if (doc.subtitle) {
    const subFs = fitFontSize(doc.subtitle, INNER, 17, 13, false)
    parts.push(
      `<text x="${W / 2}" y="${y + subFs}" text-anchor="middle" font-size="${subFs}" fill="#71717a">${escapeXml(doc.subtitle)}</text>`
    )
    y += 32
  } else {
    y += 10
  }

  // Specs card
  if (doc.specs.length) {
    const laid = doc.specs.map((sp) => {
      const lblLines = wrapTextPx(`${sp.label}:`, 19, specLblColW - 16, true)
      const valLines = wrapTextPx(sp.value, 19, specValMaxW, false)
      return { lblLines, valLines, nl: Math.max(1, lblLines.length, valLines.length) }
    })
    let cardH = 26
    laid.forEach((row, idx) => {
      cardH += row.nl * 28 + (idx < laid.length - 1 ? 20 : 16)
    })
    parts.push(
      `<rect x="${PAD}" y="${y}" width="${INNER}" height="${cardH}" rx="14" fill="#fafafa" stroke="#e4e4e7" stroke-width="1.5"/>`
    )
    let sy = y + 22
    laid.forEach((row, idx) => {
      row.lblLines.forEach((ln, li) => {
        parts.push(
          `<text x="${PAD + 28}" y="${sy + li * 28 + 18}" font-size="19" font-weight="700" fill="#3f3f46">${escapeXml(ln)}</text>`
        )
      })
      row.valLines.forEach((ln, li) => {
        parts.push(
          `<text x="${PAD + 28 + specLblColW}" y="${sy + li * 28 + 18}" font-size="19" fill="#18181b">${escapeXml(ln)}</text>`
        )
      })
      sy += row.nl * 28
      if (idx < laid.length - 1) {
        sy += 9
        parts.push(`<line x1="${PAD + 24}" y1="${sy}" x2="${W - PAD - 24}" y2="${sy}" stroke="#e4e4e7" stroke-width="1"/>`)
        sy += 11
      }
    })
    y += cardH + 32
  }

  // Laundry icons (supports >6 icons cleanly across multiple rows)
  if (doc.laundry_icons.length) {
    parts.push(
      `<text x="${PAD}" y="${y + 18}" font-size="19" font-weight="700" fill="#18181b">${escapeXml(sec.laundry)}</text>`
    )
    y += 28
    parts.push(`<line x1="${PAD}" y1="${y}" x2="${W - PAD}" y2="${y}" stroke="#e4e4e7" stroke-width="1.5"/>`)
    y += 16
    const perRow = Math.min(doc.laundry_icons.length, 6)
    for (let start = 0; start < doc.laundry_icons.length; start += perRow) {
      const chunk = doc.laundry_icons.slice(start, start + perRow)
      const colW = INNER / Math.max(1, chunk.length)
      const cyIcon = y + 32
      let maxLines = 1
      chunk.forEach((ic, idx) => {
        const cx = Math.round(PAD + colW * idx + colW / 2)
        parts.push(svgLaundryIcon(ic.icon, cx, cyIcon))
        const lns = wrapTextPx(ic.label, 14, Math.max(60, colW - 16), false)
        maxLines = Math.max(maxLines, lns.length)
        lns.forEach((ln, li) => {
          parts.push(
            `<text x="${cx}" y="${cyIcon + 46 + li * 21}" text-anchor="middle" font-size="14" fill="#3f3f46">${escapeXml(ln)}</text>`
          )
        })
      })
      y += 42 + 38 + maxLines * 21 + 18
    }
    y += 8
  }

  // Care notes box
  if (doc.care_notes.length) {
    const wrapped = doc.care_notes.map((n) => wrapTextPx(`•  ${n}`, 16, INNER - 44, false))
    const totalLines = wrapped.reduce((s, lns) => s + Math.max(1, lns.length), 0)
    const nh = 22 + totalLines * 25 + 14
    parts.push(`<rect x="${PAD}" y="${y}" width="${INNER}" height="${nh}" rx="10" fill="#f4f4f5"/>`)
    let ny = y + 18
    for (const lns of wrapped) {
      for (const ln of lns) {
        parts.push(`<text x="${PAD + 22}" y="${ny + 15}" font-size="16" fill="#52525b">${escapeXml(ln)}</text>`)
        ny += 25
      }
    }
    y += nh + 28
  }

  // Size table
  if (doc.size_table && doc.size_table.headers.length >= 2 && doc.size_table.rows.length >= 1) {
    const { headers, rows } = doc.size_table
    const nCols = headers.length
    const firstColW = Math.round(INNER * (nCols >= 7 ? 0.17 : 0.22))
    const otherColW = (INNER - firstColW) / Math.max(1, nCols - 1)
    const headerH = 64
    const rowH = 48
    const tableTop = y

    parts.push(`<rect x="${PAD}" y="${y}" width="${INNER}" height="${headerH}" rx="10" fill="#18181b"/>`)
    parts.push(`<rect x="${PAD}" y="${y + headerH - 10}" width="${INNER}" height="10" fill="#18181b"/>`)

    headers.forEach((hdr, ci) => {
      const colCap = Math.max(30, (ci === 0 ? firstColW : otherColW) - 10)
      const cx = Math.round(ci === 0 ? PAD + firstColW / 2 : PAD + firstColW + (ci - 1) * otherColW + otherColW / 2)
      const segs = hdr.split('\n').map((s) => s.trim()).filter(Boolean)
      if (segs.length >= 2) {
        const fTop = fitFontSize(segs[0], colCap, 19, 11, true)
        const fBot = fitFontSize(segs[1], colCap, 12, 9, false)
        parts.push(
          `<text x="${cx}" y="${y + 28}" text-anchor="middle" font-size="${fTop}" font-weight="700" fill="#ffffff">${escapeXml(segs[0])}</text>`
        )
        parts.push(
          `<text x="${cx}" y="${y + 50}" text-anchor="middle" font-size="${fBot}" fill="#d4d4d8">${escapeXml(segs[1])}</text>`
        )
      } else {
        const fHdr = fitFontSize(hdr, colCap, 18, 11, true)
        parts.push(
          `<text x="${cx}" y="${y + Math.round(headerH / 2 + fHdr * 0.35)}" text-anchor="middle" font-size="${fHdr}" font-weight="700" fill="#ffffff">${escapeXml(hdr)}</text>`
        )
      }
    })
    y += headerH

    rows.forEach((row, ri) => {
      const bg = ri % 2 === 0 ? '#ffffff' : '#f4f4f5'
      parts.push(`<rect x="${PAD}" y="${y}" width="${INNER}" height="${rowH}" fill="${bg}"/>`)
      if (ri < rows.length - 1) {
        parts.push(`<line x1="${PAD}" y1="${y + rowH}" x2="${PAD + INNER}" y2="${y + rowH}" stroke="#e4e4e7" stroke-width="1"/>`)
      }
      for (let ci = 0; ci < nCols; ci++) {
        const val = String(row[ci] ?? '')
        const colCap = Math.max(30, (ci === 0 ? firstColW : otherColW) - 10)
        const cx = Math.round(ci === 0 ? PAD + firstColW / 2 : PAD + firstColW + (ci - 1) * otherColW + otherColW / 2)
        if (ci === 0) {
          const fCell = fitFontSize(val, colCap, 16, 10, true)
          parts.push(
            `<text x="${cx}" y="${y + Math.round(rowH / 2 + fCell * 0.35)}" text-anchor="middle" font-size="${fCell}" font-weight="700" fill="#18181b">${escapeXml(val)}</text>`
          )
        } else {
          const fCell = fitFontSize(val, colCap, 17, 10, false)
          parts.push(
            `<text x="${cx}" y="${y + Math.round(rowH / 2 + fCell * 0.35)}" text-anchor="middle" font-size="${fCell}" fill="#27272a">${escapeXml(val)}</text>`
          )
        }
      }
      y += rowH
    })

    parts.push(
      `<rect x="${PAD}" y="${tableTop}" width="${INNER}" height="${y - tableTop}" rx="10" fill="none" stroke="#d4d4d8" stroke-width="1.5"/>`
    )
    y += 30
  }

  // Index bars (2-column cards)
  if (doc.index_bars.length) {
    parts.push(
      `<text x="${PAD}" y="${y + 18}" font-size="19" font-weight="700" fill="#18181b">${escapeXml(sec.index)}</text>`
    )
    y += 28
    parts.push(`<line x1="${PAD}" y1="${y}" x2="${W - PAD}" y2="${y}" stroke="#e4e4e7" stroke-width="1.5"/>`)
    y += 24
    const colGap = 32
    const cardW = Math.floor((INNER - colGap) / 2)
    const cardH = 88
    doc.index_bars.forEach((bar, bi) => {
      const r = Math.floor(bi / 2)
      const c = bi % 2
      const bx = PAD + c * (cardW + colGap)
      const by = y + r * (cardH + 18)
      parts.push(
        `<rect x="${bx}" y="${by}" width="${cardW}" height="${cardH}" rx="10" fill="#fafafa" stroke="#e4e4e7" stroke-width="1.2"/>`
      )
      parts.push(
        `<text x="${bx + 18}" y="${by + 30}" font-size="16" font-weight="700" fill="#18181b">${escapeXml(bar.label)}</text>`
      )
      const opts = bar.options.slice(0, 3)
      const active = Math.max(0, Math.min(opts.length - 1, bar.active_index))
      const segW = (cardW - 36) / Math.max(1, opts.length)
      opts.forEach((opt, oi) => {
        const ox1 = Math.round(bx + 18 + oi * segW + 3)
        const ox2 = Math.round(bx + 18 + (oi + 1) * segW - 3)
        const pw = Math.max(20, ox2 - ox1)
        const isAct = oi === active
        const fill = isAct ? '#18181b' : '#e4e4e7'
        const txtFill = isAct ? '#ffffff' : '#71717a'
        const fPill = fitFontSize(opt, Math.max(24, pw - 10), 13, 9, isAct)
        parts.push(`<rect x="${ox1}" y="${by + 44}" width="${pw}" height="30" rx="6" fill="${fill}"/>`)
        parts.push(
          `<text x="${Math.round((ox1 + ox2) / 2)}" y="${by + Math.round(59 + fPill * 0.35)}" text-anchor="middle" font-size="${fPill}" font-weight="${isAct ? '700' : '400'}" fill="${txtFill}">${escapeXml(opt)}</text>`
        )
      })
    })
    const nRows = Math.ceil(doc.index_bars.length / 2)
    y += nRows * (cardH + 18) + 10
  }

  // Footer note
  if (doc.footer_note) {
    const flines = wrapTextPx(`* ${doc.footer_note}`, 15, INNER, false)
    flines.forEach((ln, fi) => {
      parts.push(
        `<text x="${W / 2}" y="${y + 24 + fi * 23}" text-anchor="middle" font-size="15" fill="#71717a">${escapeXml(ln)}</text>`
      )
    })
    y += 18 + flines.length * 23 + 12
  } else {
    y += 18
  }

  const H = Math.max(560, y + 28)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <style>text { font-family: ${fontFamily}; }</style>
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  ${parts.join('\n  ')}
</svg>`
}

export async function renderSheetTemplateBuffer(doc: SheetTemplateDoc, language = 'vi'): Promise<Buffer> {
  const svg = renderSheetTemplateSvg(doc, language)
  return sharp(Buffer.from(svg, 'utf8'), { density: 144 })
    .resize(1000)
    .jpeg({ quality: imageLocJpegQuality(), mozjpeg: true })
    .toBuffer()
}

function buildExtractionPrompt(
  language: string,
  blocks: ImageLocOcrBlock[],
  imgW: number,
  imgH: number,
  cvBars: Record<string, number>
): { system: string; user: string } {
  const target = LANGUAGE_LABELS[(language || 'vi').trim().toLowerCase()] || language || 'Vietnamese'
  const system = `You are a precise e-commerce apparel sheet data extractor and ${target} translator.
Given Google Vision OCR lines (with [x1,y1,x2,y2] coordinates) from a Chinese size chart, laundry care label, or product parameter sheet, extract ALL data into clean structured JSON.
STRICT RULES:
1. Output ONLY valid JSON (no markdown fences, no commentary).
2. ZERO Chinese characters anywhere in any JSON string value (except \`source_key\` in \`index_bars\`).
3. Preserve 100% of numeric measurements, size labels (S/M/L/48/170/96A...), percentages (2.5%, 0.5% tightly without spaces), and SKU codes verbatim.
4. Convert every Chinese weight in 斤 (or bare body-weight numbers under 体重 without kg) using 1 斤 = 0.5 kg and write 'kg'. Do NOT convert cm measurements.
5. Use accurate garment/textile terms (e.g. 支 -> S, 毛涤 -> len pha polyester, 导电纤维 -> sợi chống tĩnh điện, 莱卡 -> Lycra, 板司呢 -> vải len dệt chéo mịn, 贡丝锦 -> vải tuytsi gấm mịn). Always write °C instead of ℃.
6. Map each laundry care icon/instruction to one exact key from:
   no_wash, wash_30, hand_wash, no_bleach, no_tumble_dry, hang_dry, no_sun, steam_iron, iron_110, iron_150, dry_clean
   If OCR merges two laundry phrases onto one line (e.g. '不可漂白不可翻转漂白'), SPLIT them into SEPARATE items in \`laundry_icons\` (e.g. \`no_bleach\` AND \`no_tumble_dry\`).
7. In \`care_notes\`, include ONLY extra care advice sentences (do NOT repeat short icon labels already listed in \`laundry_icons\`).
8. In \`specs\`, keep \`label\` concise (1-3 words, e.g. 'Mã hàng', 'Chất liệu', 'Định lượng', 'Màu sắc', 'Kiểu xẻ tà').
9. Schema:
{
  "title": "UPPERCASE main title in target language",
  "subtitle": "optional short subtitle or empty string",
  "specs": [{"label": "string", "value": "string"}],
  "size_table": null OR {"headers": ["Size", "48\\n170/96A", ...], "rows": [["Ngực", "96", "100", ...], ...]},
  "laundry_icons": [{"icon": "dry_clean", "label": "string"}],
  "care_notes": ["string"],
  "index_bars": [{"label": "Độ dày", "source_key": "厚度指数", "options": ["Mỏng", "Vừa phải", "Dày"], "active_index": 1}],
  "footer_note": "string or empty"
}`
  const linesDesc = blocks.map((b) => `- ${b.text}  bbox=[${b.bbox.join(',')}]`).join('\n')
  const user = `OCR lines from image (${imgW}x${imgH}):\n${linesDesc}\n\nOpenCV/pixel-detected active_index for slider bars (MUST use these exact indices for matching source_key): ${JSON.stringify(cvBars)}`
  return { system, user }
}

/**
 * Chạy toàn bộ pipeline Template Vector cho 1 ảnh bảng size/giặt/thông số.
 * Trả về `{ bytes, message, doc }` nếu đạt chuẩn 100%, hoặc `null` để fallback an toàn.
 */
export async function tryRenderSheetTemplate(opts: {
  imageBytes: Buffer
  blocks: ImageLocOcrBlock[]
  language: string
  userId?: string | null
}): Promise<{ bytes: Buffer; message: string; doc: SheetTemplateDoc } | null> {
  if (!imageLocTemplateSheetEnabled()) return null
  if (!opts.blocks.length) return null
  if (!(process.env.DEEPSEEK_API_KEY || '').trim()) return null

  const meta = await sharp(opts.imageBytes, { limitInputPixels: false }).metadata().catch(() => ({ width: 0, height: 0 }))
  const imgW = meta.width || 1000
  const imgH = meta.height || 1000
  const cvBars = await detectIndexBarActiveIndices(opts.imageBytes, opts.blocks)
  const { system, user } = buildExtractionPrompt(opts.language, opts.blocks, imgW, imgH, cvBars)

  const res = await deepseekPartnerChat(system, user, {
    feature: 'image-localization-template-sheet',
    userId: opts.userId ?? null,
    temperature: 0.0,
    maxTokens: 2500,
  })
  if ('error' in res && res.error) {
    console.warn('[image-localization] Template sheet DeepSeek lỗi:', res.error)
    return null
  }
  const rawText = String((res as { text?: string }).text || '').trim()
  if (!rawText) return null
  const cleaned = rawText.replace(/^```(?:json)?\s*|\s*```$/gi, '').trim()
  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch (err) {
    console.warn('[image-localization] Template sheet JSON parse lỗi:', err)
    return null
  }

  const { doc, errors } = sanitizeAndValidateSheetDoc(parsed, opts.blocks, cvBars, opts.language)
  if (!doc) {
    console.info('[image-localization] Template sheet fallback:', errors.join('; '))
    return null
  }

  // Bảo vệ ảnh sản phẩm: nếu không có bảng size (>=2 dòng), >=2 thanh chỉ số, hoặc >=3 icon giặt,
  // thì từ chối nếu ảnh chứa ảnh chụp sản phẩm màu sống động (>=25%)
  const hasRichSheet =
    Boolean(doc.size_table && doc.size_table.rows.length >= 2) ||
    doc.index_bars.length >= 2 ||
    doc.laundry_icons.length >= 3
  if (!hasRichSheet) {
    const hasMinSheet = doc.specs.length >= 3 || doc.laundry_icons.length >= 2
    if (!hasMinSheet || (await measureVividPhotoRatio(opts.imageBytes)) >= 0.25) {
      console.info('[image-localization] Template sheet fallback: photo_dominant_or_sparse_sheet')
      return null
    }
  }

  try {
    const bytes = await renderSheetTemplateBuffer(doc, opts.language)
    return {
      bytes,
      message: 'Template Vector bảng size/giặt/thông số (DeepSeek JSON + vẽ mới 100%, 0đ AI ảnh)',
      doc,
    }
  } catch (err) {
    console.warn('[image-localization] Template sheet render lỗi:', err)
    return null
  }
}
