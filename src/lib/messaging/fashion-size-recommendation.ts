import { looksLikeChineseJinWeightRange } from './fashion-size-weight-units'
import {
  betweenSizesPrompt,
  pickBetweenChartRows,
  pickBetweenLetterSizes,
  settleBetweenSizes,
  type BetweenSizesPick,
} from './fashion-size-between'
import {
  footLengthCmFromText,
  footLengthPrompt,
  footSizeIsMissing,
  pickSizeForFootLength,
  settleFootSize,
  settleMissingFootSize,
  shoeSizeFromFootLine,
  type FootSizePick,
} from './fashion-size-foot-length'
import {
  findUnlistedUsualSize,
  rewriteUnlistedUsualSize,
  unlistedUsualSizeKnownNote,
  unlistedUsualSizePrompt,
  type UnlistedUsualSize,
} from './fashion-size-usual-unlisted'
import {
  formatWeightRow,
  quotesWeightLabel,
  readProductWeightChart,
  sizeAsListed,
  weightChartMatches,
  type WeightChartRow,
} from './fashion-size-weight-chart'
import { inventoryRowLooksLikeShoes } from './partner-ai-fit-question'
import {
  resolvePartnerSizeGuideKind,
  SIZE_GUIDE_APPAREL_FEMALE_HW_ROWS,
  SIZE_GUIDE_APPAREL_FEMALE_ROWS,
  SIZE_GUIDE_APPAREL_MALE_HW_ROWS,
  SIZE_GUIDE_APPAREL_MALE_ROWS,
} from '@/lib/partner-website/shop/partner-site-size-guide'

export type FashionSizeRecommendation = {
  status: 'exact' | 'boundary' | 'unknown'
  /** product = bảng của đúng mã; reference = chuẩn size số đông khi sản phẩm không có bảng. */
  source: 'product' | 'reference' | null
  weightKg: number | null
  heightCm: number | null
  recommendedSize: string | null
  candidateSizes: string[]
  ranges: Array<{ size: string; minKg: number; maxKg: number }>
  askUsualSize: boolean
  /** Size trên chuẩn số đông trước khi kéo về size có trong thông tin sản phẩm. */
  referenceSize: string | null
  /** Khách đã nói size hay mặc — chốt size đó, không hỏi lại số đo. */
  preferUsualSize?: boolean
  usualSizeLooser?: boolean
  /** Quần nam chỉ có size số: cỡ chữ của khách và số tương ứng còn trong danh sách. */
  numericPants?: {
    letters: string[]
    sizes: string[]
    listed: string[]
    askedNumbers: string[]
    /** Có cân nặng thì `sizes` tính theo kg, không theo cỡ chữ. */
    byWeightKg: number | null
  }
  /** Khách hỏi hoặc hay đi size giày mà mẫu không có. */
  unlistedShoe?: {
    asked: string
    listed: string[]
    /** Size nằm ngay trong tin mới nhất, không phải nhắc lại từ tin cũ. */
    askedNow: boolean
  }
  /** Dòng khớp trong bảng cân nặng của mẫu, đã đổi ra kg. */
  weightChartRow?: WeightChartRow & { listedAs: string }
  /** Mẫu có bảng theo cân nặng nhưng khách chưa cho cân nặng. */
  needsWeightForChart?: boolean
  /** Cân nặng nằm giữa hai size: size shop chốt cho khách. */
  betweenPick?: BetweenSizesPick
  /** Khách cho chiều dài bàn chân: size theo bảng chọn size giày trên web. */
  footSize?: FootSizePick
  /** Khách hay mặc size chữ mà mẫu không có. */
  unlistedUsual?: UnlistedUsualSize
}

export type FashionSizeProductContext = {
  name?: string | null
  categoryL1?: string | null
  categoryL2?: string | null
  categoryL3?: string | null
  /** Mô tả, thông tin sản phẩm, chữ trên ảnh — bảng size của đúng mã. */
  productText?: string | null
  /** Cân nặng khách đã nói trước đó trong hội thoại. */
  knownWeightKg?: number | null
}

const CUSTOMER_WEIGHT_RE = /(?:^|[^\d])(\d{2,3}(?:[.,]\d+)?)\s*(?:kg|kilogram)\b/iu
const CUSTOMER_HEIGHT_CM_RE = /(?:cao|height)?[^0-9]{0,8}(\d{2,3}(?:[.,]\d+)?)\s*cm\b/iu
const CUSTOMER_HEIGHT_M_RE = /(\d)\s*m\s*(\d{1,2})\b/iu
const SIZE_RANGE_RE =
  /^(?:\d{2,3}\s*\/\s*)?([a-z0-9-]{1,12})\s*\(\s*(\d{2,3}(?:[.,]\d+)?)\s*[-–—]\s*(\d{2,3}(?:[.,]\d+)?)\s*(kg|斤|jin|cân\s*tq)?\s*\)$/iu
const SIZE_RANGE_DASH_RE =
  /^((?:5xl|4xl|3xl|xxxl|2xl|xxl|xl|xs|s|m|l))\s*-\s*(\d{2,3}(?:[.,]\d+)?)\s*-\s*(\d{2,3}(?:[.,]\d+)?)\s*(kg|斤|jin|cân\s*tq)?$/iu
const SIZE_TOKEN_RE = /\b(5XL|4XL|3XL|XXXL|2XL|XXL|XL|XS|S|M|L)\b/giu
const BAG_RE = /(?:^|[^\p{L}\p{N}])(?:túi|tui|ba\s*lô|balo|ví|vi|clutch|vali)(?=$|[^\p{L}\p{N}])/iu
const APPAREL_RE =
  /(?:^|[^\p{L}\p{N}])(?:áo|ao|quần|quan|váy|vay|đầm|dam|blazer|vest|khoác|khoac)(?=$|[^\p{L}\p{N}])/iu
const USUAL_SIZE_RE =
  /hay\s*mặc\s*size|thường\s*mặc\s*size|mặc\s*size\s*(?:bao nhiêu|gì|nào)|size\s*(?:hay|thường)\s*mặc/iu
const REFUSAL_SENTENCE_RE =
  /[^.!?\n]*(?:chưa có bảng size|không dám chốt|kiểm tra lại bảng size|kiểm tra bảng size|bảng size thực tế của xưởng)[^.!?\n]*[.!?]?/giu

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL']

type RangePair = [number, number]
type ChartRow = {
  size: string
  height: RangePair | null
  weight: RangePair | null
  chest: RangePair | null
  shoulder: RangePair | null
  waist: RangePair | null
}
type BodySignals = {
  weightKg: number | null
  heightCm: number | null
  chest: number | null
  shoulder: number | null
  waist: number | null
}

function numberOf(raw: string): number {
  return Number(raw.replace(',', '.'))
}

function canonicalSize(raw: string): string {
  const u = raw.toUpperCase()
  if (u === '2XL' || u === 'XXL') return 'XXL'
  if (u === 'XXXL') return '3XL'
  return u
}

function parseDashRange(cell: string): RangePair | null {
  const match = String(cell).match(/(\d+(?:[.,]\d+)?)\s*[–—-]\s*(\d+(?:[.,]\d+)?)/)
  if (!match) return null
  const min = numberOf(match[1])
  const max = numberOf(match[2])
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) return null
  return [min, max]
}

function inRange(value: number | null, range: RangePair | null): boolean {
  if (value == null || !range) return false
  return value >= range[0] && value <= range[1]
}

function parseRange(raw: string): { size: string; minKg: number; maxKg: number } | null {
  const text = raw.trim()
  const match = text.match(SIZE_RANGE_RE) ?? text.match(SIZE_RANGE_DASH_RE)
  if (!match) return null
  let min = numberOf(match[2])
  let max = numberOf(match[3])
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return null
  const unit = (match[4] ?? '').toLowerCase()
  if (unit === '斤' || unit === 'jin' || unit.includes('cân') || (!unit && looksLikeChineseJinWeightRange(min, max))) {
    min /= 2
    max /= 2
  }
  return { size: canonicalSize(match[1]), minKg: min, maxKg: max }
}

function parseHeightCm(text: string): number | null {
  const meter = text.match(CUSTOMER_HEIGHT_M_RE)
  if (meter) {
    const cmPart = meter[2]
    const cm = cmPart.length === 1 ? Number(cmPart) * 10 : Number(cmPart)
    const total = Number(meter[1]) * 100 + cm
    if (total >= 80 && total <= 230) return total
  }
  const decimalMeter =
    text.match(/(?:^|[^\d])([12])[.,](\d{1,2})\s*m(?=$|[^\p{L}\p{N}])/iu) ??
    text.match(/(?:cao|height)\s*([12])[.,](\d{1,2})(?!\d)/iu)
  if (decimalMeter) {
    const cmPart = decimalMeter[2]
    const cm = cmPart.length === 1 ? Number(cmPart) * 10 : Number(cmPart)
    const total = Number(decimalMeter[1]) * 100 + cm
    if (total >= 120 && total <= 230) return total
  }
  const cm = text.match(CUSTOMER_HEIGHT_CM_RE)
  if (cm) {
    const total = numberOf(cm[1])
    if (total >= 80 && total <= 230) return total
  }
  const slash = text.match(/(?:^|[^\d/])1\s*\/\s*([4-9]\d)(?![\d/])/u)
  if (slash) return 100 + Number(slash[1])
  const spoken = text.match(/(?:cao|height)\s*m\s*(\d)(\d{0,2})\b/iu)
  if (spoken) {
    const head = Number(spoken[1])
    const tail = spoken[2] ?? ''
    const total = 100 + head * 10 + (tail ? Number(tail[0]) : 0)
    if (total >= 140 && total <= 220) return total
  }
  const shortMeter = text.match(/(?:^|[^\p{L}\p{N}])m([4-9]\d)(?!\d|\s*(?:kg|kí|ký|cân))/iu)
  if (shortMeter && !/(?:size|sz|cỡ|mã|ma)\s*m[4-9]\d/iu.test(text)) return 100 + Number(shortMeter[1])
  const bare = text.match(/(?:cao|height)\s*(\d{3})\b/iu)
  if (!bare) return null
  const bareTotal = Number(bare[1])
  return bareTotal >= 140 && bareTotal <= 220 ? bareTotal : null
}

function parseCaoThenWeight(text: string): { heightCm: number; weightKg: number } | null {
  const paired = text.match(
    /(?:cao|height)\s*(\d{2,3})(?:\s*cm)?\s*(?:[,/]\s*|\s+)(?:nặng|nang|kg|cân)?\s*(\d{2,3})(?:\s*kg)?/iu
  )
  if (!paired) return null
  const heightCm = numberOf(paired[1])
  const weightKg = numberOf(paired[2])
  if (heightCm < 140 || heightCm > 220 || weightKg < 30 || weightKg > 200) return null
  return { heightCm, weightKg }
}

function parseCrossMeasure(text: string): { heightCm: number; weightKg: number } | null {
  const cross = text.match(/(?:^|[^\d])(\d{2,3})\s*[x×]\s*(\d{2,3})(?!\d)/iu)
  if (!cross) return null
  const pair = [numberOf(cross[1]), numberOf(cross[2])]
  const heightCm = pair.find((n) => n >= 140 && n <= 220)
  const weightKg = pair.find((n) => n >= 35 && n <= 160 && n !== heightCm)
  if (heightCm == null || weightKg == null) return null
  return { heightCm, weightKg }
}

function measureAfter(text: string, label: RegExp): number | null {
  const match = text.match(new RegExp(`(?:${label.source})\\s*(?:là|la|:)?\\s*(\\d{2,3}(?:[.,]\\d+)?)`, 'iu'))
  if (!match) return null
  const value = numberOf(match[1])
  return Number.isFinite(value) ? value : null
}

/** «size S 95-110kg»: khách đọc lại nhãn size, số kg đó không phải của khách. */
const QUOTED_SIZE_LABEL_RE =
  /(?:size|sz|cỡ)\s*(?:\d?x{0,4}l|xs|s|m)\s*[([【（]?\s*\d{2,3}(?:[.,]\d+)?\s*[-–—~]\s*\d{2,3}(?:[.,]\d+)?\s*(?:kg|cân|jin)/giu

function parseBodySignals(raw: string): BodySignals {
  const text = raw.replace(QUOTED_SIZE_LABEL_RE, ' ')
  const paired = parseCaoThenWeight(text)
  const cross = parseCrossMeasure(text)
  const weightMatch = text.match(CUSTOMER_WEIGHT_RE)
  let weightKg = weightMatch ? numberOf(weightMatch[1]) : null
  if (weightKg == null) {
    const heavy = text.match(/(?:nặng|nang)\s*(\d{2,3}(?:[.,]\d+)?)(?!\s*cm)/iu)
    if (heavy) {
      const heavyKg = numberOf(heavy[1])
      if (heavyKg >= 30 && heavyKg <= 200) weightKg = heavyKg
    }
  }
  if (weightKg == null) {
    const spokenKg = Number(text.match(/(?:^|[^\d.,])(\d{2,3})\s*(?:ký|kí)(?!\p{L})/iu)?.[1])
    if (spokenKg >= 30 && spokenKg <= 200) weightKg = spokenKg
  }
  let heightCm = parseHeightCm(text)
  if (paired) {
    heightCm = paired.heightCm
    weightKg = paired.weightKg
  } else if (cross) {
    if (heightCm == null) heightCm = cross.heightCm
    if (weightKg == null) weightKg = cross.weightKg
  }
  return {
    weightKg,
    heightCm,
    chest: measureAfter(text, /vòng\s*ngực|vong\s*nguc|ngực|nguc|chest/iu),
    shoulder: measureAfter(text, /ngang\s*vai|vai|shoulder/iu),
    waist: measureAfter(text, /vòng\s*eo|vòng\s*bụng|bụng|bung|eo|waist/iu),
  }
}

export type KnownCustomerFitInfo = {
  heightCm: number | null
  weightKg: number | null
  usualApparelSize: string | null
  shoeSizeEu: string | null
}

const OTHER_RECIPIENT_BUY_RE =
  /(?:mua|tìm|chọn|đặt|lấy|xem)\s*(?:tặng|cho)\s*(?:bố|ba|mẹ|chồng|vợ|con|bạn|người\s*thân|anh\s*trai|chị\s*gái|em\s*trai|em\s*gái|ông|bà)(?=$|[^\p{L}\p{N}])/iu

const CATALOG_SPEC_SIZE_ASK_RE =
  /(?:số\s*đo|so\s*do|dài\s*áo|dai\s*ao|rộng\s*vai|rong\s*vai|dài\s*tay|dai\s*tay|(?:size|sz|cỡ|co)\s*(?:bé|be|nhỏ|nho|lớn|lon|to)\s*nhất|(?:có|co)\s*(?:những|cac|các)?\s*(?:size|sz|cỡ|co)\s*(?:nào|nao|gì|gi))/iu

function extractKnownShoeSizeEu(raw: string): string | null {
  const text = foldSizeText(raw).trim()
  if (!text) return null
  const worn = text.match(
    /(?:thuong|hay)\s*di\s*(?:(?:size|sz|co)\s*(?:giay|dep|chan)?\s*)?(3[2-9]|4[0-9]|50)(?=$|[^0-9a-z%])/u
  )
  if (worn) return worn[1]
  const labeled = text.match(
    /(?:^|[^a-z0-9])(?:size|sz|co)\s*(?:giay|dep|chan)?\s*(3[2-9]|4[0-9]|50)(?!\s*(?:cm|mm|kg|%|k|tr|trieu|ngay|inch|in))\b/u
  )
  if (labeled) return labeled[1]
  const bareWithPrefix = text.match(
    /^(?:s|sz|size|co)\s*(3[2-9]|4[0-9]|50)(?:\s*[,/-]\s*[a-z0-9\s]{1,24}|\s*(?:nhe|nha|a))?[.!]?$/u
  )
  if (bareWithPrefix) return bareWithPrefix[1]
  const bareNumber = text.match(
    /^(3[2-9]|4[0-9]|50)(?:\s*,\s*[a-z\s]{1,20}|\s*(?:nhe|nha|a))?[.!]?$/u
  )
  if (bareNumber) return bareNumber[1]
  return null
}

/**
 * Trích số đo / size khách ĐÃ cung cấp trong toàn bộ lịch sử tin nhắn inbound gần đây
 * (quét mới nhất → cũ nhất để số đo khách đính chính sau thắng).
 */
export function extractKnownCustomerFitInfo(inboundMessagesNewestLast: string[]): KnownCustomerFitInfo {
  const lines = inboundMessagesNewestLast.map((s) => String(s ?? '').trim()).filter(Boolean)
  if (!lines.length) {
    return { heightCm: null, weightKg: null, usualApparelSize: null, shoeSizeEu: null }
  }
  const latest = lines[lines.length - 1]
  const latestSignals = parseBodySignals(latest)
  const latestUsual = extractUsualWornSize(latest)
  const latestShoe = shoeSizeFromFootLine(latest) ?? extractKnownShoeSizeEu(latest)
  if (
    OTHER_RECIPIENT_BUY_RE.test(latest) &&
    latestSignals.heightCm == null &&
    latestSignals.weightKg == null &&
    latestUsual == null &&
    latestShoe == null
  ) {
    return { heightCm: null, weightKg: null, usualApparelSize: null, shoeSizeEu: null }
  }

  let heightCm: number | null = null
  let weightKg: number | null = null
  let usualApparelSize: string | null = null
  let shoeSizeEu: string | null = null

  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]
    if (heightCm == null || weightKg == null) {
      const sig = parseBodySignals(line)
      if (heightCm == null && sig.heightCm != null) heightCm = sig.heightCm
      if (weightKg == null && sig.weightKg != null) weightKg = sig.weightKg
    }
    if (usualApparelSize == null) {
      const usual = extractUsualWornSize(line)
      if (usual && !/^\d{2}$/.test(usual.size)) {
        usualApparelSize = usual.size
      }
    }
    if (shoeSizeEu == null) {
      const shoe = shoeSizeFromFootLine(line) ?? extractKnownShoeSizeEu(line)
      if (shoe) shoeSizeEu = shoe
    }
    if (heightCm != null && weightKg != null && usualApparelSize != null && shoeSizeEu != null) break
  }

  return { heightCm, weightKg, usualApparelSize, shoeSizeEu }
}

export function formatKnownCustomerFitPromptBlock(
  known: KnownCustomerFitInfo | null | undefined,
  options: { isShoes: boolean; isBag: boolean; sizes?: string[] | null }
): string {
  if (!known || options.isBag) return ''
  if (options.isShoes) {
    if (!known.shoeSizeEu) return ''
    return `\n\n[Thông tin size khách đã cung cấp trong hội thoại]\nKhách đã cho biết size giày: ${known.shoeSizeEu}. TUYỆT ĐỐI KHÔNG hỏi lại khách thường đi size giày bao nhiêu. Nếu khách đang hỏi câu khác (đế, chất liệu, màu, ảnh...), chỉ trả lời đúng câu hỏi đó và không lặp lại câu hỏi xin size giày.`
  }

  const parts: string[] = []
  if (known.heightCm != null) parts.push(`cao ${known.heightCm} cm`)
  if (known.weightKg != null) parts.push(`nặng ${known.weightKg} kg`)
  if (known.usualApparelSize) {
    const unlisted = findUnlistedUsualSize(known.usualApparelSize, options.sizes, false)
    parts.push(`thường mặc size ${known.usualApparelSize}${unlisted ? unlistedUsualSizeKnownNote(unlisted) : ''}`)
  }
  if (!parts.length) return ''

  const heightSizes = listedUniformNumbers(
    Array.isArray(options.sizes) ? options.sizes.map((s) => String(s ?? '')) : [],
    3,
    140,
    230
  )
  let heightSizeNote = ''
  if (heightSizes && known.heightCm != null) {
    const chosen = heightSizes.find((n) => n >= known.heightCm!) ?? heightSizes[heightSizes.length - 1]
    heightSizeNote = ` (mẫu này tính size theo chiều cao ${heightSizes.join(', ')} → cỡ tương ứng ${chosen})`
  }

  const forbidden: string[] = []
  if (known.heightCm != null && (known.weightKg != null || heightSizes)) {
    forbidden.push('TUYỆT ĐỐI KHÔNG hỏi lại chiều cao hay cân nặng của khách')
  } else if (known.heightCm != null) {
    forbidden.push(`KHÔNG hỏi lại chiều cao (đã có ${known.heightCm} cm)`)
  } else if (known.weightKg != null) {
    forbidden.push(`KHÔNG hỏi lại cân nặng (đã có ${known.weightKg} kg)`)
  }
  if (known.usualApparelSize) {
    forbidden.push(`KHÔNG hỏi lại khách hay mặc size gì (đã có size ${known.usualApparelSize})`)
  } else if (heightSizes && known.heightCm != null) {
    forbidden.push('KHÔNG hỏi thêm size chữ S/M/L')
  }

  return `\n\n[Thông tin số đo/size khách đã cung cấp trong hội thoại]\nKhách đã cho biết: ${parts.join(', ')}${heightSizeNote}. ${forbidden.join('; ')}. Nếu khách đang hỏi nội dung khác (ảnh, video, kiểu dáng, phối đồ, chất liệu, số đo cụ thể...), chỉ trả lời đúng câu hỏi đó và không lặp lại câu hỏi xin số đo.`
}

/** Ghép số đo / size hay mặc ở tin trước chỉ khi tin hiện tại đang hỏi size hoặc đã có một phần số đo. */
export function sizeSignalTextFromRecentInbound(latest: string, inboundNewestLast: string[]): string {
  const latestTrim = String(latest ?? '').trim()
  const own = parseBodySignals(latestTrim)
  const ownUsual = extractUsualWornSize(latestTrim)
  const priorLines = inboundNewestLast
    .map((line) => String(line ?? '').trim())
    .filter((line) => line && line !== latestTrim)
    .slice(-6)
  if (own.heightCm != null && own.weightKg != null) {
    if (!ownUsual) {
      const priorUsual = priorLines.filter((line) => extractUsualWornSize(line) != null).slice(-1)
      if (priorUsual.length > 0) return `${priorUsual.join('\n')}\n${latestTrim}`
    }
    return latestTrim
  }
  if (
    own.heightCm == null &&
    own.weightKg == null &&
    ownUsual == null &&
    CATALOG_SPEC_SIZE_ASK_RE.test(latestTrim)
  ) {
    return latestTrim
  }
  const looksLikeMeasure =
    own.heightCm != null ||
    own.weightKg != null ||
    ownUsual != null ||
    footLengthCmFromText(latestTrim) != null ||
    /\d{2,3}\s*[x×]\s*\d{2,3}/.test(latestTrim) ||
    /size|sizze|sezi|side|\bsz\b|cỡ|cao|nặng|nang|\b(?:[2-5]\s*x{1,2}l|xxl|xxxl|xl|xs)\b/i.test(latestTrim)
  if (!looksLikeMeasure) return latestTrim
  const priors = priorLines.filter((line) => {
    const signals = parseBodySignals(line)
    return (
      signals.heightCm != null ||
      signals.weightKg != null ||
      footLengthCmFromText(line) != null ||
      /\d{2,3}\s*[x×]\s*\d{2,3}/.test(line) ||
      (!ownUsual && extractUsualWornSize(line) != null)
    )
  })
  if (!priors.length) return latestTrim
  return `${priors.join('\n')}\n${latestTrim}`
}

function hasBodySignal(signals: BodySignals): boolean {
  return (
    signals.weightKg != null ||
    signals.heightCm != null ||
    signals.chest != null ||
    signals.shoulder != null ||
    signals.waist != null
  )
}

function emptyResult(signals: BodySignals, ranges: FashionSizeRecommendation['ranges']): FashionSizeRecommendation {
  return {
    status: 'unknown',
    source: null,
    weightKg: signals.weightKg,
    heightCm: signals.heightCm,
    recommendedSize: null,
    candidateSizes: [],
    ranges,
    askUsualSize: false,
    referenceSize: null,
  }
}

function mergeChart(
  measureRows: ReadonlyArray<readonly string[]>,
  hwRows: ReadonlyArray<readonly [string, string, string]>
): ChartRow[] {
  const bySize = new Map<string, ChartRow>()
  const ensure = (size: string): ChartRow => {
    const key = canonicalSize(size)
    const existing = bySize.get(key)
    if (existing) return existing
    const row: ChartRow = { size: key, height: null, weight: null, chest: null, shoulder: null, waist: null }
    bySize.set(key, row)
    return row
  }
  for (const row of measureRows) {
    const item = ensure(row[0])
    item.chest = parseDashRange(row[1])
    if (row.length >= 5) {
      item.shoulder = parseDashRange(row[2])
      item.waist = parseDashRange(row[3])
    } else if (row.length >= 4) {
      item.waist = parseDashRange(row[2])
    }
  }
  for (const row of hwRows) {
    const item = ensure(row[0])
    item.height = parseDashRange(row[1])
    item.weight = parseDashRange(row[2])
  }
  return [...bySize.values()]
}

const MALE_REFERENCE = mergeChart(SIZE_GUIDE_APPAREL_MALE_ROWS, SIZE_GUIDE_APPAREL_MALE_HW_ROWS)
const FEMALE_REFERENCE = mergeChart(SIZE_GUIDE_APPAREL_FEMALE_ROWS, SIZE_GUIDE_APPAREL_FEMALE_HW_ROWS)

function scoreRow(row: ChartRow, signals: BodySignals): number {
  let score = 0
  if (inRange(signals.weightKg, row.weight)) score += 3
  if (inRange(signals.chest, row.chest)) score += 2
  if (inRange(signals.waist, row.waist)) score += 2
  if (inRange(signals.shoulder, row.shoulder)) score += 1
  if (inRange(signals.heightCm, row.height)) score += 1
  return score
}

function pickChartSizes(rows: ChartRow[], signals: BodySignals): { status: 'exact' | 'boundary' | 'unknown'; sizes: string[] } {
  const scored = rows
    .map((row) => ({ size: row.size, score: scoreRow(row, signals) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size))
  if (!scored.length || scored[0].score < 2) return { status: 'unknown', sizes: [] }
  const top = scored.filter((row) => row.score === scored[0].score)
  if (top.length === 1) return { status: 'exact', sizes: [top[0].size] }
  return { status: 'boundary', sizes: top.map((row) => row.size) }
}

function listedApparelSizes(sizes: string[]): string[] {
  const found: string[] = []
  for (const raw of sizes) {
    const matches = raw.match(SIZE_TOKEN_RE)
    if (!matches) continue
    for (const token of matches) {
      const size = canonicalSize(token)
      if (!found.includes(size)) found.push(size)
    }
  }
  return found
}

function nearestListedSize(size: string, listed: string[]): string {
  if (!listed.length || listed.includes(size)) return size
  const index = SIZE_ORDER.indexOf(size)
  if (index < 0) return listed[0]
  let best = listed[0]
  let bestDist = 99
  for (const item of listed) {
    const dist = Math.abs(SIZE_ORDER.indexOf(item) - index)
    if (dist < bestDist || (dist === bestDist && SIZE_ORDER.indexOf(item) > SIZE_ORDER.indexOf(best))) {
      best = item
      bestDist = dist
    }
  }
  return best
}

function measureFromSlice(slice: string, label: RegExp): RangePair | null {
  const match = slice.match(
    new RegExp(`(?:${label.source})\\s*(?:là|la|:)?\\s*(\\d{2,3}(?:[.,]\\d+)?)(?:\\s*[-–—]\\s*(\\d{2,3}(?:[.,]\\d+)?))?`, 'iu')
  )
  if (!match) return null
  const min = numberOf(match[1])
  const max = match[2] ? numberOf(match[2]) : min
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) return null
  return [min, max]
}

function parseProductMeasureChart(text: string): ChartRow[] {
  const hits: Array<{ size: string; index: number }> = []
  SIZE_TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = SIZE_TOKEN_RE.exec(text))) {
    hits.push({ size: canonicalSize(match[1]), index: match.index })
  }
  const rows: ChartRow[] = []
  for (let i = 0; i < hits.length; i += 1) {
    const slice = text.slice(hits[i].index, Math.min(text.length, (hits[i + 1]?.index ?? hits[i].index + 160)))
    const row: ChartRow = {
      size: hits[i].size,
      height: measureFromSlice(slice, /cao|height/iu),
      weight: measureFromSlice(slice, /nặng|nang|kg|cân/iu),
      chest: measureFromSlice(slice, /vòng\s*ngực|ngực|nguc|chest/iu),
      shoulder: measureFromSlice(slice, /vai|shoulder/iu),
      waist: measureFromSlice(slice, /bụng|bung|eo|waist/iu),
    }
    if (row.chest || row.shoulder || row.waist || row.weight || row.height) rows.push(row)
  }
  return new Set(rows.map((row) => row.size)).size >= 2 ? rows : []
}

function apparelChartKind(context: FashionSizeProductContext | undefined): 'male' | 'female' | 'both' | 'skip' {
  const row = {
    name: context?.name,
    category_l1: context?.categoryL1,
    category_l2: context?.categoryL2,
    category_l3: context?.categoryL3,
  }
  if (inventoryRowLooksLikeShoes(row) || BAG_RE.test(String(context?.name ?? ''))) return 'skip'
  const kind = resolvePartnerSizeGuideKind({
    name: context?.name,
    categoryL1: context?.categoryL1,
    categoryL2: context?.categoryL2,
    categoryL3: context?.categoryL3,
  })
  if (!kind) {
    return APPAREL_RE.test(String(context?.name ?? '')) ? 'both' : 'skip'
  }
  if (kind.startsWith('giay') || kind.includes('tre-em') || kind.includes('bra')) return 'skip'
  if (kind.includes('nu') || kind.includes('bau')) return 'female'
  if (kind.includes('nam') || kind === 'the-thao-da-ngoai') return 'male'
  return APPAREL_RE.test(String(context?.name ?? '')) ? 'both' : 'skip'
}

function referencePick(
  signals: BodySignals,
  kind: 'male' | 'female' | 'both'
): { status: 'exact' | 'boundary' | 'unknown'; sizes: string[] } {
  if (kind === 'male') return pickChartSizes(MALE_REFERENCE, signals)
  if (kind === 'female') return pickChartSizes(FEMALE_REFERENCE, signals)
  const male = pickChartSizes(MALE_REFERENCE, signals)
  const female = pickChartSizes(FEMALE_REFERENCE, signals)
  const maleScore = male.sizes.length ? scoreRow(MALE_REFERENCE.find((row) => row.size === male.sizes[0])!, signals) : 0
  const femaleScore = female.sizes.length
    ? scoreRow(FEMALE_REFERENCE.find((row) => row.size === female.sizes[0])!, signals)
    : 0
  if (maleScore === 0 && femaleScore === 0) return { status: 'unknown', sizes: [] }
  if (femaleScore > maleScore) return female
  return male
}

function listedUniformNumbers(sizes: string[], digits: 2 | 3, min: number, max: number): number[] | null {
  if (sizes.length < 2) return null
  const re = digits === 3 ? /^\d{3}$/ : /^\d{2}$/
  const nums: number[] = []
  for (const raw of sizes) {
    const token = raw.trim()
    if (!re.test(token)) return null
    const value = Number(token)
    if (value < min || value > max) return null
    nums.push(value)
  }
  return nums.sort((a, b) => a - b)
}

/** Chủ shop chốt: quần nam size số quy đổi tham khảo theo bảng này. Trên XL không quy đổi. */
const MALE_PANTS_LETTER_TO_NUMBERS: Record<string, readonly number[]> = {
  S: [28, 29],
  M: [30, 31],
  L: [32, 33],
  XL: [34, 35, 36],
}

/** Khoảng kg phổ biến ghi trên quần nam size số của shop (hơn 140 mẫu, tháng 12/2026). */
const MALE_PANTS_KG_BY_NUMBER: Record<string, RangePair> = {
  28: [50, 55],
  29: [55, 60],
  30: [60, 65],
  31: [65, 70],
  32: [70, 75],
  33: [75, 80],
  34: [80, 85],
  35: [82.5, 87.5],
  36: [85, 92.5],
  38: [92.5, 100],
  40: [100, 110],
  42: [105, 115],
}

type PantsNumber = { size: string; kg: RangePair | null }

/** Kg ghi ngay trên size của mẫu. Số lạ (gõ nhầm, lệch hẳn mức chung) thì dùng khoảng chung. */
function pantsNumberKg(raw: string, size: string): RangePair | null {
  const common = MALE_PANTS_KG_BY_NUMBER[size] ?? null
  const own = raw.match(/(\d{2,3}(?:[.,]\d+)?)\s*[-–—]\s*(\d{2,3}(?:[.,]\d+)?)\s*kg/iu)
  if (!own) return common
  const range: RangePair = [numberOf(own[1]), numberOf(own[2])]
  const plausible = range[0] < range[1] && (!common || Math.abs(range[0] - common[0]) <= 15)
  return plausible ? range : common
}

/** Quần nam ghi size số («30», «30 【Vòng eo 2 feet 3】»). */
function malePantsListedNumbers(sizes: string[], context: FashionSizeProductContext | undefined): PantsNumber[] | null {
  const name = String(context?.name ?? '')
  const categories = [context?.categoryL1, context?.categoryL2, context?.categoryL3].map((s) => String(s ?? '')).join(' ')
  const has = (text: string, word: string) =>
    new RegExp(`(?:^|[^\\p{L}\\p{N}])${word}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(text)
  if (!has(name, 'quần') || has(name, 'quần\\s+lót') || has(name, 'nữ') || has(categories, 'nữ')) return null
  if (!has(name, 'nam') && !has(categories, 'nam')) return null
  const listed = sizes.map((size) => size.trim()).filter(Boolean)
  if (listed.length < 2 || listed.some((size) => /cân\s*tq|斤|jin/iu.test(size))) return null
  const numbers = listed.map((size) => size.match(/^(\d{2})(?!\d)/)?.[1] ?? '')
  if (numbers.some((n) => !n || Number(n) < 26 || Number(n) > 46)) return null
  const bySize = new Map(numbers.map((size, i) => [size, pantsNumberKg(listed[i], size)] as const))
  return [...bySize].map(([size, kg]) => ({ size, kg })).sort((a, b) => Number(a.size) - Number(b.size))
}

function numericPantsResult(
  text: string,
  signals: BodySignals,
  ranges: FashionSizeRecommendation['ranges'],
  pants: PantsNumber[],
  knownWeightKg: number | null
): FashionSizeRecommendation | null {
  const listed = pants.map((item) => item.size)
  const latest = stripUrls(text).split('\n').pop() ?? ''
  const letterRe = /(?:^|[^\p{L}\p{N}.])(?:size|sz|cỡ|sai|side)\s*(5xl|4xl|3xl|xxxl|2xl|xxl|xl|xs|s|m|l)(?=$|[^\p{L}\p{N}])/giu
  const usual = extractUsualWornSize(text)
  const latestLetter = [...latest.matchAll(letterRe)].pop()?.[1]
  const anyLetter = [...stripUrls(text).matchAll(letterRe)].pop()?.[1]
  const askedNumbers = [...latest.matchAll(/(?:size|sz|cỡ|số|hay|hoặc)\s*(\d{2})(?!\d|\s*(?:kg|kí|ký|cm|tuổi|ngày|k(?!\p{L})))|(\d{2})\s*(?=hay\s*\d{2})/giu)]
    .map((m) => m[1] ?? m[2])
    .filter((n) => listed.includes(n))
  let letters: string[] = []
  if (latestLetter) letters = [canonicalSize(latestLetter)]
  else if (usual && !/^\d+$/.test(usual.size)) {
    letters = [usual.looser ? bumpApparelOrShoeSize(usual.size) : usual.size]
  } else if (anyLetter) letters = [canonicalSize(anyLetter)]
  else if (hasBodySignal(signals)) letters = referencePick(signals, 'male').sizes
  if (!letters.length && !askedNumbers.length && signals.weightKg == null) return null
  const weightKg = signals.weightKg ?? knownWeightKg
  const namesOneNumber = !letters.length && askedNumbers.length === 1 && signals.weightKg == null
  if (weightKg != null && !namesOneNumber) {
    let sizes = pants.filter((item) => inRange(weightKg, item.kg)).map((item) => item.size)
    if (usual?.looser && sizes.length) {
      const last = sizes[sizes.length - 1]
      sizes = [sizes.length > 1 ? last : listed[listed.indexOf(last) + 1] ?? last]
    }
    return productListResult({ ...signals, weightKg }, ranges, {
      candidateSizes: listed,
      numericPants: { letters, sizes, listed, askedNumbers, byWeightKg: weightKg },
    })
  }
  const wanted = letters.flatMap((letter) => MALE_PANTS_LETTER_TO_NUMBERS[letter] ?? []).map(String)
  return productListResult(signals, ranges, {
    candidateSizes: listed,
    numericPants: { letters, sizes: wanted.filter((n) => listed.includes(n)), listed, askedNumbers, byWeightKg: null },
  })
}

function numericPantsPrompt(pants: NonNullable<FashionSizeRecommendation['numericPants']>): string {
  const head = `\n\n[Kết quả chọn size — quần size số]\nQuần này chỉ có size số ${pants.listed.join(', ')}, không có size chữ S/M/L.`
  const tail = 'Không hỏi lại chiều cao, cân nặng hay size hay mặc. Không nói chưa có bảng quy đổi.'
  const letters = pants.letters.join(' / ')
  if (pants.byWeightKg != null) {
    return pants.sizes.length
      ? `${head} Khách nặng ${pants.byWeightKg} kg, hợp size ${pants.sizes.join(' hoặc ')} theo số kg shop ghi trên quần nam. Trả lời đúng số này, nói rõ là tham khảo theo cân nặng. Khách hỏi size chữ thì chỉ nói quần này đánh size số rồi báo số trên. Không giải thích cách quy đổi. Nếu ngữ cảnh shop có ghi đổi size 1 lần thì nói thêm: không vừa được đổi size 1 lần. ${tail}`
      : `${head} Khách nặng ${pants.byWeightKg} kg, trong danh sách không có size khớp cân nặng này. Nói thẳng như vậy, không tự đoán số. Xin số đo vòng eo, hoặc mời khách nhắn Zalo shop nếu ngữ cảnh shop có ghi số.`
  }
  if (!pants.letters.length) {
    return `${head} Khách nói size số ${pants.askedNumbers.join(', ')}, số này có trong danh sách. Dùng đúng số khách nói, không đổi sang size chữ.`
  }
  if (pants.sizes.length) {
    return `${head} Size ${letters} tương đương khoảng size ${pants.sizes.join(' hoặc ')}. Trả lời đúng số này, nói rõ là quy đổi tham khảo. Nếu ngữ cảnh shop có ghi đổi size 1 lần thì nói thêm: không vừa được đổi size 1 lần. ${tail}`
  }
  return `${head} Size ${letters} không quy đổi được sang số đang có. Không tự đoán số. Xin số đo vòng eo, hoặc mời khách nhắn Zalo shop nếu ngữ cảnh shop có ghi số.`
}

/** AI vẫn nói «size L» cho quần size số mà không kèm số nào thì thêm câu quy đổi. */
function appendNumericPantsSize(message: string, result: FashionSizeRecommendation): string {
  const pants = result.numericPants
  if (!pants?.sizes.length || !/[ạđơưăâê]/iu.test(message)) return message
  const saysLetter = (pants.byWeightKg != null ? SIZE_ORDER.concat('2XL') : pants.letters).some((letter) =>
    new RegExp(`(?:size|cỡ|sz)\\s+${letter}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(message)
  )
  const saysNumber = pants.sizes.some((n) => new RegExp(`(?<!\\d)${n}(?!\\d|[.,]\\d|\\s*(?:kg|%|cm))`).test(message))
  if (!saysLetter || saysNumber) return message
  if (pants.byWeightKg != null) {
    return `${message.trim()} Quần này chọn theo size số, nặng ${pants.byWeightKg} kg hợp size ${pants.sizes.join(' hoặc ')}, số này tham khảo theo cân nặng ạ.`
  }
  return `${message.trim()} Quần này chọn theo size số, size ${pants.letters.join(' / ')} tương đương khoảng ${pants.sizes.join(' hoặc ')}, số quy đổi để tham khảo ạ.`
}

/** Link ảnh trong tin khách có «.com», «co» trong đó không phải «cỡ». */
function stripUrls(text: string): string {
  return text.replace(/https?:\/\/\S+/giu, ' ')
}

/** Tin mới nằm dòng cuối: khách hỏi size 41 rồi hỏi sang size 45 thì lấy 45. */
function askedShoeEu(text: string): { size: number; inLatest: boolean } | null {
  const lines = stripUrls(text).split('\n').filter((line) => line.trim())
  for (let i = lines.length - 1; i >= 0; i--) {
    const match = lines[i].match(/(?:^|[^\p{L}\p{N}.])(?:size|sz|cỡ|co)\s*(3[2-9]|4[0-9]|50)\b/iu)
    if (match) return { size: Number(match[1]), inLatest: i === lines.length - 1 }
  }
  return null
}

/** Liền số thì «37–44», đứt quãng thì «32, 45–47» để không thành có đủ 32 đến 47. */
function listedShoeSizesText(sizes: string[]): string {
  const nums = [...new Set(sizes.map(Number))].sort((a, b) => a - b)
  const runs: number[][] = []
  for (const n of nums) {
    const last = runs[runs.length - 1]
    if (last && last[last.length - 1] === n - 1) last.push(n)
    else runs.push([n])
  }
  return runs
    .map((run) =>
      run.length >= 3 || (runs.length === 1 && run.length === 2) ? `${run[0]}–${run[run.length - 1]}` : run.join(', ')
    )
    .join(', ')
}

function extractAskedListedSize(message: string, sizes: string[]): string | null {
  const listed = listedApparelSizes(sizes)
  if (!listed.length) return null
  const text = stripUrls(message)
  const sorted = [...listed].sort((a, b) => b.length - a.length)
  for (const size of sorted) {
    const escaped = size.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re =
      size.length <= 2
        ? new RegExp(`(?:^|[^\\p{L}\\p{N}.])(?:size|sz|cỡ|co)\\s*${escaped}\\b`, 'iu')
        : new RegExp(`(?:^|[^\\p{L}\\p{N}.])(?:size|sz|cỡ|co)\\s*${escaped}\\b|\\b${escaped}\\b`, 'iu')
    if (re.test(text)) return size
  }
  return null
}

function productListResult(
  signals: BodySignals,
  ranges: FashionSizeRecommendation['ranges'],
  patch: Partial<FashionSizeRecommendation>
): FashionSizeRecommendation {
  return {
    status: 'unknown',
    source: 'product',
    weightKg: signals.weightKg,
    heightCm: signals.heightCm,
    recommendedSize: null,
    candidateSizes: [],
    ranges,
    askUsualSize: false,
    referenceSize: null,
    ...patch,
  }
}

function bumpApparelOrShoeSize(size: string): string {
  if (/^\d{2}$/.test(size)) {
    const n = Number(size)
    if (n >= 32 && n <= 49) return String(n + 1)
  }
  const index = SIZE_ORDER.indexOf(canonicalSize(size))
  if (index >= 0 && index < SIZE_ORDER.length - 1) return SIZE_ORDER[index + 1]
  return canonicalSize(size)
}

function foldSizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

/** Size khách hay mặc. Câu «size X có vừa không» hoặc «nên mặc 2XL hay 3XL» không tính. */
function extractUsualWornSize(raw: string): { size: string; looser: boolean } | null {
  const text = foldSizeText(raw).replace(/(^|[^a-z0-9])([2-5])\s*x{1,2}\s?l\b/gu, '$1$2xl')
  const looser = /rong hon|thoai mai hon|dong hon/.test(text)
  const sizeLabel = '(?:size|sizze|sezi|side|sz|co)'
  const token = '(5xl|4xl|3xl|xxxl|2xl|xxl|xl|xs|s|m|l|3[2-9]|4[0-9]|50)'
  const worn = text.match(
    new RegExp(`(?:thuong|hay)\\s*(?:mac|di|dung)\\s*(?:la\\s*|:?\\s*)?(?:${sizeLabel}\\s*)?${token}\\b`, 'u')
  )
  if (worn) return { size: canonicalSize(worn[1]), looser }
  const always = text.match(new RegExp(`(?:^|\\s)toan\\s+(?:mac|di)\\s+(?:(?:${sizeLabel}|sai)\\s+)?${token}\\b`, 'u'))
  if (always) return { size: canonicalSize(always[1]), looser }
  if (
    /co vua|duoc khong|vua khong|vua ko|nen\s*(?:mac|di|chon)/.test(text) ||
    new RegExp(`(?:^|\\s)hay\\s+(?:${sizeLabel}\\s+)?${token}\\b`, 'u').test(text)
  ) {
    return null
  }
  const stated = text.match(new RegExp(`(?:^|[^a-z0-9])(?:mac|di)\\s+(?:la\\s+)?${sizeLabel}\\s+${token}\\b`, 'u'))
  if (stated) return { size: canonicalSize(stated[1]), looser }
  const chosen = text.match(
    new RegExp(`(?:^|\\s)(?:cu|lay|chot)\\s+(?:${sizeLabel}\\s+)?(5xl|4xl|3xl|xxxl|2xl|xxl|xl)\\s+(?:cho|nhe|nha|di)(?=$|[^a-z0-9])`, 'u')
  )
  if (chosen) return { size: canonicalSize(chosen[1]), looser }
  const trimmed = text.trim()
  const bare =
    trimmed.match(new RegExp(`^${sizeLabel}\\s+${token}\\s*(?:nhe|nha|a)?[.!]?$`, 'u')) ||
    trimmed.match(new RegExp(`^${token}\\s*(?:nhe|nha|a)?[.!]?$`, 'u'))
  if (bare) return { size: canonicalSize(bare[1]), looser }
  return null
}

function applyUsualSizeChoice(
  text: string,
  result: FashionSizeRecommendation,
  sizes: string[] | null | undefined
): FashionSizeRecommendation {
  if (result.numericPants || result.unlistedShoe || result.footSize) return result
  const usual = extractUsualWornSize(text)
  if (!usual) return result
  const isProductHeightOnly =
    result.source === 'product' &&
    result.candidateSizes.length >= 2 &&
    result.candidateSizes.every((s) => /^\d{3}$/.test(s))
  if (isProductHeightOnly && !/^\d{3}$/.test(usual.size)) {
    return { ...result, askUsualSize: false }
  }
  const isProductShoeOnly =
    result.source === 'product' &&
    result.candidateSizes.length >= 2 &&
    result.candidateSizes.every((s) => /^\d{2}$/.test(s) && Number(s) >= 32 && Number(s) <= 50)
  if (isProductShoeOnly && !/^\d{2}$/.test(usual.size)) {
    return { ...result, askUsualSize: false }
  }
  const chosen = usual.looser ? bumpApparelOrShoeSize(usual.size) : usual.size
  const shoeSizes = /^\d{2}$/.test(chosen) ? listedShoeSizes(sizes) : null
  if (shoeSizes && !shoeSizes.includes(chosen)) {
    const latestLine = text.trim().split('\n').pop() ?? ''
    return {
      ...result,
      status: 'unknown',
      source: 'product',
      recommendedSize: null,
      candidateSizes: shoeSizes,
      askUsualSize: false,
      unlistedShoe: { asked: chosen, listed: shoeSizes, askedNow: extractUsualWornSize(latestLine) != null },
    }
  }
  const unlistedUsual = findUnlistedUsualSize(
    chosen,
    sizes,
    extractUsualWornSize(text.trim().split('\n').pop() ?? '') != null
  )
  if (unlistedUsual) {
    return {
      ...result,
      status: 'unknown',
      source: 'product',
      recommendedSize: null,
      candidateSizes: unlistedUsual.listed,
      askUsualSize: false,
      unlistedUsual: {
        ...unlistedUsual,
        byMeasure:
          result.source !== 'product'
            ? null
            : result.status === 'exact'
              ? result.recommendedSize
              : (result.betweenPick?.size ?? null),
      },
    }
  }
  return {
    ...result,
    status: 'exact',
    source: result.source ?? 'reference',
    recommendedSize: chosen,
    referenceSize:
      result.recommendedSize && result.recommendedSize !== chosen ? result.recommendedSize : result.referenceSize,
    askUsualSize: false,
    preferUsualSize: true,
    usualSizeLooser: usual.looser,
    candidateSizes: [chosen],
    betweenPick: undefined,
  }
}

/** Giày dép và khách có cho chiều dài bàn chân. */
function footLengthResult(
  text: string,
  signals: BodySignals,
  sizes: string[],
  context: FashionSizeProductContext | undefined
): FashionSizeRecommendation | null {
  const row = {
    name: context?.name,
    category_l1: context?.categoryL1,
    category_l2: context?.categoryL2,
    category_l3: context?.categoryL3,
  }
  if (!inventoryRowLooksLikeShoes(row)) return null
  const isKid = /(?<!\p{L})(?:trẻ\s*em|bé\s*(?:trai|gái))(?!\p{L})/iu.test(Object.values(row).join(' '))
  const pick = pickSizeForFootLength(text, sizes, isKid)
  if (!pick) return null
  const missing = footSizeIsMissing(pick)
  return productListResult(signals, [], {
    status: pick.size && !missing ? 'exact' : 'unknown',
    recommendedSize: missing ? null : pick.size,
    candidateSizes: pick.listed,
    footSize: pick,
    ...(missing && pick.size
      ? { unlistedShoe: { asked: pick.size, listed: pick.listed, askedNow: pick.askedNow } }
      : {}),
  })
}

/** Danh sách toàn size giày 32–50, kể cả mẫu chỉ còn đúng một size. */
function listedShoeSizes(sizes: string[] | null | undefined): string[] | null {
  const list = (Array.isArray(sizes) ? sizes : []).map((size) => String(size ?? '').trim()).filter(Boolean)
  if (!list.length || !list.every((size) => /^(?:3[2-9]|4[0-9]|50)$/.test(size))) return null
  return [...new Set(list)].sort()
}

function resolveFashionSizeRecommendationCore(
  customerMessage: string,
  sizes: string[] | null | undefined,
  context?: FashionSizeProductContext
): FashionSizeRecommendation {
  const text = String(customerMessage ?? '')
  const signals = parseBodySignals(text)
  const sizeList = Array.isArray(sizes) ? sizes.map((size) => String(size ?? '')) : []
  const footResult = footLengthResult(text, signals, sizeList, context)
  if (footResult) return footResult
  const latestLine = text.trim().split('\n').pop() ?? ''
  const sizeAskedNow =
    parseBodySignals(latestLine).weightKg != null || /(?<!\p{L})(?:size|sz|cỡ|vừa)(?!\p{L})/iu.test(stripUrls(latestLine))
  const plainRanges = sizeList.map(parseRange).filter((range): range is NonNullable<typeof range> => Boolean(range))
  /** Quần nam size số có luật kg riêng bên dưới. */
  const weightChart =
    (plainRanges.length === 0 && malePantsListedNumbers(sizeList, context)) || quotesWeightLabel(text, sizeList)
      ? null
      : readProductWeightChart(sizeList)
  const ranges = signals.weightKg && weightChart ? weightChart : plainRanges

  if (signals.weightKg && ranges.length > 0) {
    const matches = weightChartMatches(ranges, signals.weightKg)
    const candidateSizes = [...new Set(matches.map((range) => range.size))]
    if (candidateSizes.length === 1) {
      return {
        status: 'exact',
        source: 'product',
        weightKg: signals.weightKg,
        heightCm: signals.heightCm,
        recommendedSize: candidateSizes[0],
        candidateSizes,
        ranges,
        askUsualSize: true,
        referenceSize: null,
        ...(plainRanges.some((row) => row.size === matches[0].size && row.minKg === matches[0].minKg && row.maxKg === matches[0].maxKg)
          ? {}
          : { weightChartRow: { ...matches[0], listedAs: sizeAsListed(matches[0].size, sizeList) } }),
      }
    }
    return {
      status: candidateSizes.length > 1 ? 'boundary' : 'unknown',
      source: 'product',
      weightKg: signals.weightKg,
      heightCm: signals.heightCm,
      recommendedSize: null,
      candidateSizes,
      ranges,
      askUsualSize: candidateSizes.length <= 1,
      referenceSize: null,
      betweenPick: pickBetweenChartRows(ranges, signals.weightKg, sizeList, sizeAskedNow),
    }
  }

  const productChart = parseProductMeasureChart(String(context?.productText ?? ''))
  if (productChart.length > 0 && hasBodySignal(signals)) {
    const picked = pickChartSizes(productChart, signals)
    const betweenPick =
      picked.sizes.length === 2
        ? pickBetweenLetterSizes(picked.sizes, listedApparelSizes(sizeList), signals.weightKg, sizeList, sizeAskedNow)
        : undefined
    return {
      status: picked.status,
      source: 'product',
      weightKg: signals.weightKg,
      heightCm: signals.heightCm,
      recommendedSize: picked.status === 'exact' ? picked.sizes[0] : null,
      candidateSizes: picked.sizes,
      ranges,
      askUsualSize: !betweenPick,
      referenceSize: null,
      betweenPick,
    }
  }

  const pantsNumbers = ranges.length === 0 ? malePantsListedNumbers(sizeList, context) : null
  const pantsResult = pantsNumbers ? numericPantsResult(text, signals, ranges, pantsNumbers, context?.knownWeightKg ?? null) : null
  if (pantsResult) return pantsResult

  const heightSizes = listedUniformNumbers(sizeList, 3, 140, 230)
  if (heightSizes) {
    if (signals.heightCm == null) {
      return productListResult(signals, ranges, { candidateSizes: heightSizes.map(String) })
    }
    const chosen = heightSizes.find((n) => n >= signals.heightCm!) ?? heightSizes[heightSizes.length - 1]
    return productListResult(signals, ranges, {
      status: 'exact',
      recommendedSize: String(chosen),
      candidateSizes: heightSizes.map(String),
    })
  }

  const askedShoeMention = askedShoeEu(text)
  const askedShoe = askedShoeMention?.size ?? null
  const allShoeSizes = askedShoeMention ? listedShoeSizes(sizeList) : null
  if (askedShoeMention && allShoeSizes && !allShoeSizes.includes(String(askedShoe))) {
    return productListResult(signals, ranges, {
      candidateSizes: allShoeSizes,
      unlistedShoe: { asked: String(askedShoe), listed: allShoeSizes, askedNow: askedShoeMention.inLatest },
    })
  }
  const shoeSizes = listedUniformNumbers(sizeList, 2, 32, 50)
  if (shoeSizes) {
    if (askedShoe != null && shoeSizes.includes(askedShoe)) {
      return productListResult(signals, ranges, {
        status: 'exact',
        recommendedSize: String(askedShoe),
        candidateSizes: shoeSizes.map(String),
      })
    }
    return productListResult(signals, ranges, { candidateSizes: shoeSizes.map(String) })
  }

  if (productChart.length === 0 && ranges.length === 0) {
    const asked = extractAskedListedSize(text, sizeList)
    if (asked) {
      return productListResult(signals, ranges, {
        recommendedSize: asked,
        candidateSizes: [asked],
      })
    }
  }

  const kind = apparelChartKind(context)
  if (kind !== 'skip' && ranges.length === 0 && weightChart?.length && signals.heightCm != null && signals.weightKg == null) {
    return productListResult(signals, weightChart, { needsWeightForChart: true })
  }
  if (kind !== 'skip' && hasBodySignal(signals) && ranges.length === 0) {
    const listed = listedApparelSizes(sizeList)
    if (sizeList.some((size) => size.trim()) && listed.length === 0) {
      return productListResult(signals, ranges, {
        candidateSizes: sizeList.map((size) => size.trim()).filter(Boolean),
      })
    }
    const picked = referencePick(signals, kind)
    const snapped =
      picked.sizes.length > 0 ? [...new Set(picked.sizes.map((size) => nearestListedSize(size, listed)))] : []
    const betweenPick = pickBetweenLetterSizes(picked.sizes, listed, signals.weightKg, sizeList, sizeAskedNow)
    return {
      status: picked.status,
      source: 'reference',
      weightKg: signals.weightKg,
      heightCm: signals.heightCm,
      recommendedSize: picked.status === 'exact' ? snapped[0] ?? null : null,
      candidateSizes: picked.status === 'boundary' ? snapped : picked.sizes,
      ranges,
      askUsualSize: !betweenPick,
      referenceSize: picked.status === 'exact' ? picked.sizes[0] ?? null : null,
      betweenPick,
    }
  }

  return emptyResult(signals, ranges)
}

export function resolveFashionSizeRecommendation(
  customerMessage: string,
  sizes: string[] | null | undefined,
  context?: FashionSizeProductContext
): FashionSizeRecommendation {
  return applyUsualSizeChoice(
    customerMessage,
    resolveFashionSizeRecommendationCore(customerMessage, sizes, context),
    sizes
  )
}

export function fashionSizeRecommendationPrompt(
  result: FashionSizeRecommendation,
  knownFit?: KnownCustomerFitInfo | null
): string {
  if (result.numericPants) return numericPantsPrompt(result.numericPants)
  if (result.footSize) return footLengthPrompt(result.footSize, listedShoeSizesText(result.footSize.listed))
  if (result.unlistedShoe) {
    const { asked, listed } = result.unlistedShoe
    return `\n\n[Kết quả chọn size — mẫu không có size khách cần]\nKhách cần size ${asked}. Mẫu này KHÔNG có size ${asked}, chỉ có size ${listedShoeSizesText(listed)}. Nói thẳng mẫu không có size ${asked} và kể đúng các size đang có. Không nói size ${asked} còn hàng hay nhận đặt, không mời đặt size ${asked}, không tự đổi sang size khác.`
  }
  if (result.unlistedUsual) return unlistedUsualSizePrompt(result.unlistedUsual)
  if (result.betweenPick) return betweenSizesPrompt(result.betweenPick)
  const ask =
    result.askUsualSize && !knownFit?.usualApparelSize
      ? 'Kèm đúng một câu hỏi: khách hay mặc size gì (nếu khách chưa nói).'
      : ''
  if (result.preferUsualSize && result.recommendedSize) {
    const fit = result.usualSizeLooser
      ? `Khách muốn rộng hơn nên chốt size ${result.recommendedSize}, lớn hơn một size so với size hay mặc.`
      : `Khách hay mặc size này. Hàng thiết kế cho người châu Á nên chốt đúng size ${result.recommendedSize}. Khách không nói muốn rộng hơn thì đi đúng size hay mặc.`
    return `\n\n[Kết quả chọn size — size khách hay mặc]\n${fit} Không hỏi lại chiều cao, cân nặng hay số đo. Không đổi sang size khác.`
  }
  if (result.needsWeightForChart) {
    return `\n\n[Kết quả chọn size — mẫu có bảng theo cân nặng]\nMẫu này chọn size theo cân nặng: ${result.ranges
      .map((row) => `${row.size} ${formatWeightRow(row)}`)
      .join('; ')}. Khách mới cho chiều cao. Xin thêm cân nặng (kg) rồi mới chốt size, không đoán size theo chiều cao.`
  }
  if (result.weightChartRow && result.status === 'exact') {
    return `\n\n[Kết quả chọn size — bảng cân nặng của mẫu, ưu tiên tuyệt đối]\nKhách nặng ${result.weightKg} kg. Bảng của chính mẫu này: size ${result.weightChartRow.listedAs} dành cho ${formatWeightRow(result.weightChartRow)}. Bắt buộc tư vấn size ${result.weightChartRow.listedAs}. Không suy đoán size khác, không theo bảng size chung. Nhắc cân nặng thì dùng đúng số kg này. ${ask}`
  }
  if (result.source === 'product' && result.recommendedSize && /^\d{3}$/.test(result.recommendedSize)) {
    const listed = result.candidateSizes.join(', ')
    const min = result.candidateSizes[0]
    const below = result.heightCm != null && min != null && result.heightCm < Number(min)
    if (below) {
      return `\n\n[Kết quả chọn size — số chiều cao trên sản phẩm]\nDanh sách size là số chiều cao (${listed}), không phải S/M/L. Khách cao ${result.heightCm} cm, thấp hơn size nhỏ nhất ${min}. Nói size nhỏ nhất đang có là ${result.recommendedSize}. Không bịa size chữ. Không hỏi lại chiều cao/cân nặng đã có và không hỏi khách hay mặc size chữ.`
    }
    return `\n\n[Kết quả chọn size — số chiều cao trên sản phẩm]\nDanh sách size là số chiều cao (${listed}), không phải S/M/L. Khách cao ${result.heightCm} cm. Tư vấn đúng size ${result.recommendedSize}. Không đổi sang size chữ. Không hỏi lại chiều cao/cân nặng đã có và không hỏi khách hay mặc size chữ.`
  }
  if (
    result.source === 'product' &&
    result.status === 'unknown' &&
    result.candidateSizes.length >= 2 &&
    result.candidateSizes.every((size) => /^\d{3}$/.test(size))
  ) {
    if (knownFit?.heightCm != null) return ''
    return `\n\n[Kết quả chọn size — số chiều cao trên sản phẩm]\nSản phẩm chỉ có size chiều cao ${result.candidateSizes.join(', ')}. Chưa có chiều cao của khách. Hỏi chiều cao. Không bịa S/M/L.`
  }
  if (
    result.source === 'product' &&
    result.status === 'exact' &&
    result.recommendedSize &&
    /^\d{2}$/.test(result.recommendedSize)
  ) {
    return `\n\n[Kết quả chọn size — size giày trong danh sách]\nSản phẩm có size ${result.candidateSizes.join(', ')}. Size ${result.recommendedSize} có trong danh sách. Không nói size ngoài danh sách.`
  }
  if (
    result.source === 'product' &&
    result.status === 'unknown' &&
    result.candidateSizes.length >= 2 &&
    result.candidateSizes.every((size) => /^\d{2}$/.test(size) && Number(size) >= 32 && Number(size) <= 50)
  ) {
    return `\n\n[Kết quả chọn size — size giày trong danh sách]\nSản phẩm chỉ có size ${listedShoeSizesText(result.candidateSizes)}. Không quy đổi số đo cm sang size ngoài danh sách. Không nói size không có.`
  }
  if (
    result.source === 'product' &&
    result.status === 'unknown' &&
    result.ranges.length === 0 &&
    result.candidateSizes.length === 1 &&
    result.recommendedSize
  ) {
    return `\n\n[Kết quả chọn size — size khách hỏi có trong danh sách]\nSize ${result.recommendedSize} có trong thông tin sản phẩm. Không có bảng số đo theo cân hoặc chiều cao nên không kết luận vừa hay không. Không đổi sang size khác.`
  }
  if (result.status === 'exact' && result.source === 'product' && result.recommendedSize) {
    return `\n\n[Kết quả chọn size — thông tin sản phẩm, ưu tiên tuyệt đối]\nKhách nặng ${result.weightKg} kg. Size ${result.recommendedSize} có trong thông tin sản phẩm và khớp số đo. Bắt buộc tư vấn size ${result.recommendedSize}. Không suy đoán size khác. ${ask}`
  }
  if (result.status === 'boundary' && result.source === 'product') {
    return `\n\n[Kết quả chọn size — thông tin sản phẩm, ranh giới]\nCân nặng ${result.weightKg} kg nằm trên ranh giới các size ${result.candidateSizes.join(
      ' / '
    )} trong thông tin sản phẩm. Không chốt một size. ${ask}`
  }
  if (result.source === 'product' && result.weightKg !== null) {
    const listed = result.ranges.map((range) => range.size).join(', ')
    return `\n\n[Kết quả chọn size — thông tin sản phẩm chưa khớp]\nBảng size của sản phẩm không có khoảng khớp chắc ${result.weightKg} kg. Chỉ nhắc các size có trong thông tin sản phẩm${
      listed ? ` (${listed})` : ''
    }. Không bịa size ngoài danh sách. Không nói sẽ kiểm tra bảng size xưởng. ${ask}`
  }
  if (result.status === 'exact' && result.source === 'reference' && result.recommendedSize) {
    const snapped =
      result.referenceSize && result.referenceSize !== result.recommendedSize
        ? ` Chuẩn số đông là ${result.referenceSize}; thông tin sản phẩm không có size đó nên gợi ý size ${result.recommendedSize} (size gần nhất còn trong thông tin sản phẩm).`
        : ` Gợi ý size ${result.recommendedSize}.`
    return `\n\n[Kết quả chọn size — chuẩn tham khảo số đông]\nThông tin sản phẩm không có bảng size. Theo chuẩn size tham khảo của số đông người dùng.${snapped} Nói rõ đây là thông tin tham khảo. ${ask} Khi khách trả lời size hay mặc thì chọn đúng size đó vì hàng thiết kế cho người châu Á. Muốn rộng hơn thì lớn hơn một size. Không hỏi lại chiều cao hoặc cân nặng đã có. Cấm nói «không phải số đo riêng của mã», «không dám chốt», «chưa có bảng size», «em sẽ kiểm tra bảng size xưởng».`
  }
  if (result.status === 'boundary' && result.source === 'reference') {
    return `\n\n[Kết quả chọn size — chuẩn tham khảo số đông, ranh giới]\nThông tin sản phẩm không có bảng size. Số đo nằm giữa các size ${result.candidateSizes.join(
      ' / '
    )} trên chuẩn tham khảo số đông. Nêu các size đó là thông tin tham khảo, không chốt một size. ${ask} Khi khách trả lời size hay mặc thì chọn đúng size đó vì hàng thiết kế cho người châu Á. Muốn rộng hơn thì lớn hơn một size. Không hỏi lại số đo. Cấm nói sẽ kiểm tra bảng size xưởng.`
  }
  if (result.source === 'reference' && result.askUsualSize) {
    return `\n\n[Kết quả chọn size — chưa đủ để chốt chuẩn tham khảo]\nThông tin sản phẩm không có bảng size và số đo chưa đủ để chọn một cỡ trên chuẩn số đông. ${ask} Không nói sẽ kiểm tra bảng size xưởng.`
  }
  return ''
}

const OTHER_SIZE_LEAD_RE =
  /(?:rộng\s*(?:rãi\s*)?hơn|thoải\s*mái\s*hơn|(?:lên|tăng|xuống|lùi|giảm)(?:\s*(?:một|1|thêm))?|không\s*(?:còn|có)|chưa\s*có|hết)\s*$/iu
const SIZE_LIST_NEXT_RE = /^\s*(?:,|\/|–|-|và|đến|tới)\s*(?:size\s+|cỡ\s+)?(?:\d?x{0,3}l|[sml]|\d{2,3}\/)(?=$|[^\p{L}\p{N}])/iu

/** «rộng hơn thì lên size L», «không có size L», «có size S, M, L» — không phải size đang khuyên. */
function sizeMentionIsNotTheAdvice(message: string, start: number, end: number): boolean {
  return OTHER_SIZE_LEAD_RE.test(message.slice(0, start)) || SIZE_LIST_NEXT_RE.test(message.slice(end))
}

/** «Size M dành cho 45–60 kg», «size M hơi chật»: AI đang nói về size khác, không phải khuyên lấy size đó. */
function describesAnotherSize(size: string, after: string, result: FashionSizeRecommendation): boolean {
  const clause = after.split(/[;\n]|[.,](?!\d)|(?:size|cỡ)\s/iu)[0]
  const row = result.ranges.find((item) => item.size === size)
  const said = clause.match(/(\d{2,3}(?:[.,]\d+)?)\s*(?:kg)?\s*[-–—~]\s*(\d{2,3}(?:[.,]\d+)?)/u)
  if (row && said && numberOf(said[1]) === row.minKg && numberOf(said[2]) === row.maxKg) return true
  return (
    result.weightChartRow != null &&
    /^\s*(?:(?:thì|sẽ|mặc|của mẫu này|anh|chị)\s+)*(?:hơi|bị|quá|chỉ|không\s*(?:vừa|hợp)|chật|nhỏ)(?!\p{L})/iu.test(clause)
  )
}

export function enforceFashionSizeRecommendation(
  message: string,
  result: FashionSizeRecommendation | null
): string {
  if (!result || result.status !== 'exact' || !result.recommendedSize) return message
  return message.replace(
    /(^|[^\p{L}\p{N}])(size|cỡ)\s+(?:\d{2,3}\s*\/\s*)?(\d?x{0,3}l|[sml]|[2-9]xl)(?=$|[^\p{L}\p{N}])/giu,
    (match, lead: string, prefix: string, said: string, offset: number) =>
      sizeMentionIsNotTheAdvice(message, offset + lead.length, offset + match.length) ||
      (result.weightChartRow && canonicalSize(said) === result.recommendedSize) ||
      describesAnotherSize(canonicalSize(said), message.slice(offset + match.length), result)
        ? match
        : `${lead}${prefix} ${result.weightChartRow?.listedAs ?? result.recommendedSize}`
  )
}

const SHOE_NUM = '(?:3[2-9]|4[0-9]|50)(?![\\p{L}\\p{N}%]|[.,]\\d|\\s*(?:cm|mm|kg|%))'
const SHOE_SIZE_RANGE_RE = new RegExp(
  `(size|cỡ)\\s*(?:từ\\s*)?(${SHOE_NUM})\\s*(?:[-–—]|đến|tới)\\s*(?:(?:size|cỡ)\\s*)?(${SHOE_NUM})`,
  'giu'
)
const SHOE_SIZE_MENTION_RE = new RegExp(
  `(?:size|cỡ)\\s*${SHOE_NUM}(?:\\s*(?:,|/|[-–—]|và|hoặc|hay|đến|tới)\\s*(?:(?:size|cỡ)\\s*)?${SHOE_NUM})*`,
  'giu'
)
const NO_SHOE_SIZE_RE =
  /(?:không|khong|ko|chưa|hết)\s*(?:còn|có|co|thấy|thay)?\s*(?:\S+\s+){0,2}(?:size|cỡ)|(?:size|cỡ)[^,.]*?(?:không\s*(?:còn|có|thấy)|chưa\s*(?:còn|có)|hết)/iu
/** «Không có sẵn size 45, nhận đặt về» vẫn là nói đặt được size 45. */
const SHOE_NOT_IN_STOCK_RE = /(?:không|khong|ko|chưa)\s*(?:có|còn|co)\s*sẵn/iu
/** Vế nhận còn hàng, nhận đặt mà không kèm size, khi khách đang hỏi size mẫu không có. */
const SHOE_BARE_OFFER_RE =
  /^(?:(?:dạ|mẫu|đôi|này|bên|shop|em|vẫn|hiện|đang|nhưng|thì)\s+)*(?:(?:còn|có)(?:\s*hàng)?(?=\s*(?:$|[.!]|ạ|nhé|anh|chị|bạn|mình))|nhận\s*đặt)/iu
const SHOE_SIZE_OFFER_RE =
  /(?:chọn|đặt|lấy|chốt)\s*(?:size|cỡ)|là\s*vừa|(?:vẫn|còn|đang)\s*(?:có|còn|nhận|hàng)|(?:đi|mang)\s*(?:size|cỡ)\s*\d{2}\s*(?:là|nhé|sẽ|được)/iu
/** Nói về chân khách hoặc mẫu khác, không phải nói mẫu này có size đó. */
const SHOE_SIZE_ABOUT_CUSTOMER_RE =
  /(?:thường|hay|đang|quen|nếu)\s*(?:\S+\s+)?(?:đi|mang)\s|(?:anh|chị|mình|bạn)\s*(?:đi|mang|cần|tìm|hỏi)\s|mẫu\s*(?:\S+\s+){0,3}khác|tương\s*đương|quy\s*đổi/iu

/**
 * AI nhắc size giày mẫu không có: bỏ vế nói còn hoặc mời đặt size đó, nói thẳng mẫu không có
 * và kể đúng các size đang có. Không thay số bằng khoảng size vì thành ra báo sai là có.
 */
function rewriteUnlistedShoeSize(message: string, result: FashionSizeRecommendation): string {
  if (result.source !== 'product') return message
  const listed = result.unlistedShoe?.listed ?? result.candidateSizes
  if (listed.length < 2 && !result.unlistedShoe) return message
  if (!listed.every((size) => /^(?:3[2-9]|4[0-9]|50)$/.test(size))) return message
  const allowed = new Set(listed)
  const listedText = listedShoeSizesText(listed)
  const nums = listed.map(Number)
  const exactRanges = message.replace(SHOE_SIZE_RANGE_RE, (full, prefix: string, from: string, to: string) => {
    if (Number(from) > Math.min(...nums) || Number(to) < Math.max(...nums)) return full
    return Number(to) - Number(from) + 1 === allowed.size ? full : `${prefix} ${listedText}`
  })
  if (result.status !== 'unknown' || !/[ăâđêôơưạ-ỹ]/iu.test(message)) return exactRanges

  const unlistedIn = (clause: string): string[] =>
    (clause.match(SHOE_SIZE_MENTION_RE) ?? [])
      .flatMap((mention) => mention.match(/\d{2}/g) ?? [])
      .filter((num) => !allowed.has(num))
  const saysMissing = (clause: string): boolean =>
    !SHOE_NOT_IN_STOCK_RE.test(clause) && NO_SHOE_SIZE_RE.test(clause)
  const parts = exactRanges.split(/(?<=[.!?\n])\s+/)
  const saidMissing = parts
    .flatMap((part) => part.split(/,\s+(?!\d)/u))
    .some((clause) => saysMissing(clause) && (result.unlistedShoe != null || unlistedIn(clause).length > 0))
  const dropBareOffer = result.unlistedShoe?.askedNow === true && !saidMissing
  const missing = new Set<string>()
  const kept = parts
    .map((part) => {
      const clauses = part.split(/,\s+(?!\d)/u)
      const left = clauses.filter((clause) => {
        if (saysMissing(clause)) return true
        const unlisted = unlistedIn(clause)
        if (!unlisted.length) return !(dropBareOffer && SHOE_BARE_OFFER_RE.test(clause.trim()))
        unlisted.forEach((num) => missing.add(num))
        return SHOE_SIZE_ABOUT_CUSTOMER_RE.test(clause) && !SHOE_SIZE_OFFER_RE.test(clause)
      })
      if (left.length === clauses.length) return part
      const text = left.join(', ').trim()
      if (!text) return ''
      const closed = /[.!?]$/.test(text) ? text : `${text}${part.trim().match(/[.!?]$/)?.[0] ?? '.'}`
      return closed.charAt(0).toLocaleUpperCase('vi-VN') + closed.slice(1)
    })
    .filter(Boolean)
    .join(' ')
  if (saidMissing || (!missing.size && !result.unlistedShoe?.askedNow)) return kept
  if (result.unlistedShoe?.askedNow) missing.add(result.unlistedShoe.asked)
  const named = [...missing].sort().join(', ')
  const rest = kept.replace(/^dạ[,\s]+/iu, '')
  const notice = `Dạ mẫu này không có cỡ ${named}, hiện chỉ có size ${listedText} ạ.`
  return rest ? `${notice} ${rest.charAt(0).toLocaleUpperCase('vi-VN')}${rest.slice(1)}` : notice
}

function whoFromMessage(message: string): string {
  const match = message.match(/(?:^|[^\p{L}])(anh|chị)(?=[^\p{L}]|$)/iu)
  const word = match?.[1] ?? 'Mình'
  return word.charAt(0).toLocaleUpperCase('vi-VN') + word.slice(1)
}

/** Shop vừa hỏi khách hay mặc size gì trong mấy tin gần đây. */
export function recentShopAskedUsualSize(outboundBodiesNewestLast: string[]): boolean {
  return outboundBodiesNewestLast.slice(-6).some((body) => USUAL_SIZE_RE.test(String(body ?? '')))
}

/**
 * Đã hỏi rồi thì bỏ câu hỏi lặp. Khách đang hỏi size thì chỉ bỏ câu hỏi size hay mặc,
 * giữ câu xin chiều cao, cân nặng. Tin chỉ có đúng câu hỏi đó thì giữ nguyên.
 */
export function dropRepeatedUsualSizeQuestion(message: string, customerMessage: string): string {
  const raw = String(message ?? '').trim()
  const customerAsksSize = /size|\bsz\b|cỡ|vừa|cao|nặng|\d\s*(?:kg|kí|ký)|mặc/iu.test(String(customerMessage ?? ''))
  const lines = raw.split('\n').map((line) =>
    line
      .split(/(?<=[.!?])\s+/u)
      .filter((part) => {
        if (!USUAL_SIZE_RE.test(part)) return true
        if (!/^(?:dạ\s+)?(?:anh|chị|mình|bạn|cho em|để em)(?=$|[^\p{L}\p{N}])/iu.test(part.trim())) return true
        return customerAsksSize && /chiều\s*cao|cân\s*nặng/iu.test(part)
      })
      .join(' ')
  )
  const next = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return next.length >= 12 ? next : raw
}

/** Gỡ câu từ chối chốt size khi đã có chuẩn tham khảo, rồi hỏi size khách hay mặc. */
export function finalizeFashionSizeCustomerMessage(
  message: string,
  result: FashionSizeRecommendation | null
): string {
  let raw = String(message ?? '').trim()
  if (!raw || !result) return message
  if (result.source === 'reference' && result.recommendedSize) {
    REFUSAL_SENTENCE_RE.lastIndex = 0
    if (REFUSAL_SENTENCE_RE.test(raw)) {
      REFUSAL_SENTENCE_RE.lastIndex = 0
      const who = whoFromMessage(raw)
      const advice = `${who} tham khảo size ${result.recommendedSize} theo chuẩn size số đông, vì thông tin sản phẩm chưa có bảng size riêng.`
      raw = raw.replace(REFUSAL_SENTENCE_RE, ' ').replace(/\s{2,}/g, ' ').trim()
      raw = `${advice}${raw ? ` ${raw}` : ''}`
    }
  }
  raw = enforceFashionSizeRecommendation(raw, result)
  if (result.numericPants) return appendNumericPantsSize(raw, result)
  if (result.unlistedUsual) return rewriteUnlistedUsualSize(raw, result.unlistedUsual)
  if (result.betweenPick) return settleBetweenSizes(raw, result.betweenPick).trim()
  if (result.footSize?.size && !result.unlistedShoe) return settleFootSize(raw, result.footSize).trim()
  if (result.footSize?.size) raw = settleMissingFootSize(raw, result.footSize, listedShoeSizesText(result.footSize.listed))
  raw = rewriteUnlistedShoeSize(raw, result)
  if (result.source === 'reference' && !result.preferUsualSize) {
    raw = raw.replace(/không phải số đo riêng của mã này/giu, 'đây là thông tin tham khảo')
  }
  if (!result.askUsualSize || USUAL_SIZE_RE.test(raw)) return raw.trim()
  const who = whoFromMessage(raw)
  return `${raw.trim()} ${who} hay mặc size gì ạ?`.trim()
}
