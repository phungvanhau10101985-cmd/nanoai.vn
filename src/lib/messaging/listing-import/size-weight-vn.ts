/**
 * Cân nặng trong nhãn size luôn lưu bằng kg. Port từ 188-com-vn `backend/app/services/size_weight_vn.py`;
 * hai bản dùng chung bộ ca kiểm thử `size-weight-cases.fixture.json`, sửa bên này thì sửa cả bên kia.
 *
 * Trang Trung Quốc ghi thân người bằng 斤 (1斤 = 0,5 kg). Trang trung gian (Vipomall, PandaMall…)
 * dịch không nhất quán:
 *   gốc «M85-110斤» → «M 42.5-55kg»   số đã đổi sang kg: giữ nguyên
 *   gốc «M80-105斤» → «M80-105 kg»    chỉ đổi chữ, số vẫn là 斤: phải chia đôi
 *
 * 1. Có nhãn gốc tiếng Trung (API Vipomall `original_value_name`): lấy số theo nhãn gốc.
 * 2. Không có: 斤/jin luôn chia đôi, 公斤/千克 giữ nguyên, «kg»/«cân» thì so với cân nặng
 *    hợp lý của size (M ≈ 50 kg, nên «M 90-110 kg» là 斤).
 */

/** Gắn trên variants khi size đã chuẩn hoá; tab thông tin sản phẩm ẩn khóa này. */
export const SIZE_WEIGHT_VN_KG_FLAG = 'size_weight_vn_kg'

// \b của JS không hiểu chữ có dấu, nên tự khai báo ranh giới từ.
const END = '(?![\\p{L}\\p{N}_])'
const NUM = '\\d+(?:[.,]\\d+)?'
const SEP = '(?:[-~–—－～至到]+|đến|tới)'
const CLOSE = '[\\s\\]】)）}」]*'
const JIN_UNITS = `市斤|斤+|jins?${END}|catty${END}|catties${END}|pounds?${END}|lbs?${END}|bảng(?:\\s+anh)?${END}`
const TRUE_KG_UNITS = '公斤|千克'
/** «cân» là từ trang trung gian hay dùng để dịch 斤; «cân nặng» thì không phải đơn vị. */
const VAGUE_UNITS = `kgs?${END}|kilograms?${END}|kilo${END}|k[ýí]${END}|cân${END}(?!\\s*nặng)`
/** Chỉ tin khi nhãn gốc xác nhận chỗ đó là đơn vị cân nặng (斤 bị dịch thành «mèo», «thẻ»…). */
const MISTRANSLATED_UNITS = ['thẻ', 'chiếc', 'cái', 'miếng', 'calo', 'mèo', 'nin'].map((w) => w + END).join('|')

const UNIT = `(?:${TRUE_KG_UNITS}|${JIN_UNITS}|${VAGUE_UNITS})`
const ANY_UNIT = `(?:${TRUE_KG_UNITS}|${JIN_UNITS}|${VAGUE_UNITS}|${MISTRANSLATED_UNITS})`

function weightRe(unit: string, unitRequired: boolean): RegExp {
  return new RegExp(
    `(?<![\\d.,])(?<a>${NUM})(?:\\s*${unit})?(?:\\s*${SEP}\\s*(?<b>${NUM}))?(?!\\d|[.,]\\d)` +
      `(?:(?<close>${CLOSE})(?<unit>${unit}))${unitRequired ? '' : '?'}`,
    'giu'
  )
}

const TOKEN_RE = weightRe(UNIT, true)
const LOOSE_TOKEN_RE = weightRe(ANY_UNIT, false)
const JIN_RE = new RegExp(`^(?:${JIN_UNITS})$`, 'iu')
const TRUE_KG_RE = new RegExp(`^(?:${TRUE_KG_UNITS})$`, 'u')
/** Chú thích quy đổi chèn vào từng số ở dữ liệu cũ: «90-110jin, 2jin=1kg)». */
const JIN_NOTE_RE = /\s*[,，(（]?\s*2\s*(?:jin|斤)\s*=\s*1\s*(?:kg|公斤)\s*[)）]?/giu

/** Cụm dài trước. Không dịch chữ size Latin (S/M/L/XL). */
const SIZE_ZH_PHRASES: readonly [string, string][] = [
  ['建议体重', 'đề nghị'],
  ['推荐体重', 'khuyến nghị'],
  ['适合体重', 'phù hợp'],
  ['建议', 'đề nghị'],
  ['推薦', 'khuyến nghị'],
  ['推荐', 'khuyến nghị'],
  ['適合', 'phù hợp'],
  ['适合', 'phù hợp'],
  ['体重', 'cân nặng'],
  ['大約', 'khoảng'],
  ['大概', 'khoảng'],
  ['大约', 'khoảng'],
  ['左右', ''],
  ['约', 'khoảng'],
]

type Weight = { lo: number; hi: number | null; rawLo: string; rawHi: string | null; unit: string; close: string; start: number; end: number }

function toFloat(raw: string): number {
  return Number(raw.replace(',', '.'))
}

/** Nửa thì làm tròn lên (38.75 → 38.8); bản Python tính y hệt. */
function fmtKg(value: number): string {
  if (Math.abs(value - Math.round(value)) < 1e-9) return String(Math.round(value))
  return String(Math.floor(value * 10 + 0.5) / 10)
}

function weightsIn(pattern: RegExp, text: string): Weight[] {
  return [...(text || '').matchAll(pattern)].map((m) => ({
    lo: toFloat(m.groups?.a ?? ''),
    hi: m.groups?.b ? toFloat(m.groups.b) : null,
    rawLo: (m.groups?.a ?? '').replace(',', '.'),
    rawHi: m.groups?.b ? m.groups.b.replace(',', '.') : null,
    unit: m.groups?.unit ?? '',
    close: (m.groups?.close ?? '').trim(),
    start: m.index ?? 0,
    end: (m.index ?? 0) + m[0].length,
  }))
}

function render(w: Weight, factor: number): string {
  // Đã là kg: giữ nguyên chữ số nguồn, kẻo «0.48kg» thành «0.5 kg».
  const lo = factor === 1 ? w.rawLo : fmtKg(w.lo * factor)
  const hi = factor === 1 || w.hi == null ? w.rawHi : fmtKg(w.hi * factor)
  const numbers = hi == null ? lo : `${lo}-${hi}`
  // Giữ ngoặc đóng nằm giữa số và đơn vị: «M [80-105] Jin» → «M [40-52.5] kg».
  return `${numbers}${w.close} kg`
}

function replaceSpans(text: string, edits: { at: Weight; text: string }[]): string {
  let out = text
  for (const e of [...edits].sort((x, y) => y.at.start - x.at.start)) {
    out = out.slice(0, e.at.start) + e.text + out.slice(e.at.end)
  }
  return out
}

function tidyLabel(text: string): string {
  let out = text || ''
  for (const [zh, vi] of SIZE_ZH_PHRASES) out = out.split(zh).join(vi ? `${vi} ` : '')
  return out.replace(/[ \t]{2,}/g, ' ').trim()
}

/** «90-110jin, 2jin=1kg)» → «90-110jin». */
function stripJinNote(label: string): string {
  return label.replace(JIN_NOTE_RE, 'jin').replace(/(?:jin){2,}/gi, 'jin')
}

/** Đổi riêng một nhãn, chỉ dựa vào đơn vị ghi rõ: 115-130斤 → «57.5-65 kg», kg giữ nguyên số. */
export function convertSizeLabelChineseWeightToVnKg(text: string): string {
  const label = stripJinNote(text || '')
  return tidyLabel(
    replaceSpans(
      label,
      weightsIn(TOKEN_RE, label).map((w) => ({ at: w, text: render(w, JIN_RE.test(w.unit) ? 0.5 : 1) }))
    )
  )
}

function sameNumbers(label: Weight, source: Weight, factor: number): boolean {
  if ((label.hi == null) !== (source.hi == null)) return false
  if (Math.abs(label.lo - source.lo * factor) > 0.51) return false
  return label.hi == null || Math.abs(label.hi - (source.hi ?? 0) * factor) <= 0.51
}

/** Đổi nhãn đã dịch theo nhãn gốc tiếng Trung; null = nhãn gốc không ghi cân nặng hoặc không khớp số. */
export function convertSizeLabelWithOriginal(label: string, original: string): string | null {
  const source = weightsIn(TOKEN_RE, original)
  if (!source.length) return null
  const candidates = weightsIn(LOOSE_TOKEN_RE, label)
  // Ưu tiên chỗ có đơn vị đi kèm, tránh nhầm với số chiều cao trùng giá trị.
  const order = [...candidates.filter((c) => c.unit), ...candidates.filter((c) => !c.unit)]
  const used = new Set<Weight>()
  const edits: { at: Weight; text: string }[] = []
  for (const src of source) {
    const isJin = JIN_RE.test(src.unit)
    const free = order.filter((c) => !used.has(c))
    // Nhãn còn số gốc → nhân hệ số nguồn; nhãn đã chia đôi → giữ số.
    const raw = free.find((c) => sameNumbers(c, src, 1))
    const halved = !raw && isJin ? free.find((c) => sameNumbers(c, src, 0.5)) : undefined
    const hit = raw ?? halved
    if (!hit) return null
    used.add(hit)
    edits.push({ at: hit, text: render(hit, raw && isJin ? 0.5 : 1) })
  }
  return tidyLabel(replaceSpans(label, edits))
}

/** Bản dịch làm mất số («185/2XL( <ne2> )») → dựng lại từ nhãn gốc nếu không còn chữ Trung. */
function rebuildFromOriginal(original: string): string | null {
  if (!weightsIn(TOKEN_RE, original).length) return null
  const rebuilt = convertSizeLabelChineseWeightToVnKg(original)
  return /[\u4e00-\u9fff]/.test(rebuilt) ? null : rebuilt
}

// --- Không có nhãn gốc: so với cân nặng hợp lý của size ---

/** Nhẹ hơn mức này là trọng lượng món hàng («Trọng lượng tịnh 1.2 kg»), không phải thân người. */
const MIN_BODY_KG = 5
/** Điểm dưới mức này: số đang ghi đã vừa với size, chia đôi nữa thì thành vô lý. */
const ALREADY_KG_SCORE = 0.15

const LETTER_KG: Record<string, number> = { XXS: 40, XS: 42, S: 46, M: 52, L: 59, XL: 66 }
const HEIGHT_KG: readonly [number, number][] = [
  [80, 11],
  [90, 13],
  [100, 16],
  [110, 19],
  [120, 23],
  [130, 28],
  [140, 34],
  [150, 42],
  [160, 50],
]
const LETTER_RE = /(?<![A-Z0-9À-ỹ])(?:(\d{1,2})\s*X{1,2}L|(X{2,8})L|(X{0,2})(S)|(X?)(M|L))(?![A-ZÀ-ỹ])/iu
const BODY_CUE_RE =
  /cân nặng|trọng lượng|nặng|khuyến nghị|khuyên|đề nghị|đề xuất|gợi ý|giới thiệu|phù hợp|thích hợp|tham khảo|free|one\s*size|đồng phục|tự do|một cỡ|均码|建议|推荐|适合|体重/iu

/** Size ngực người lớn đi bước 5 (105, 110, 115); chiều cao trẻ em đi bước 10. */
function usesChestSizes(labels: string[]): boolean {
  return labels.some((x) => /(?<![\d.,-])(?:8|9|10|11|12)5(?![\d.])/.test(x.replace(TOKEN_RE, ' ')))
}

/** Cân nặng hợp lý cho size; null = không có dấu hiệu đây là size theo thân người. */
function expectedKg(label: string, chestSizes: boolean): number | null {
  // Bỏ mọi cụm cân nặng, kẻo «90» trong «80-90kg (80-90kg)» bị đọc thành chiều cao trẻ em.
  const rest = label.replace(TOKEN_RE, ' ')
  const firstNumber = (digits: string, min: number, max: number) =>
    [...rest.matchAll(new RegExp(`(?<![\\d.])(${digits})(?![\\d.])`, 'g'))]
      .map((m) => Number(m[1]))
      .find((n) => n >= min && n <= max)

  const height = firstNumber('\\d{2,3}', 80, 155)
  if (height != null && !chestSizes && !/\d{2,3}\s*\/\s*\d{2,3}\s*[ABCY]/i.test(rest)) {
    return HEIGHT_KG.reduce((best, cur) => (Math.abs(cur[0] - height) < Math.abs(best[0] - height) ? cur : best))[1]
  }
  const m = rest.match(LETTER_RE)
  if (m) {
    const count = m[1] ? Number(m[1]) : m[2] ? m[2].length : 0
    if (count >= 2) return 73 + 8 * (Math.min(count, 12) - 2)
    if (count === 1) return LETTER_KG.XL
    const key = m[4] ? `${m[3] ?? ''}S` : `${m[5] ?? ''}${m[6]}`
    return LETTER_KG[key.toUpperCase()] ?? 59
  }
  const tall = firstNumber('\\d{3}', 156, 205)
  if (tall != null) return 50 + (tall - 160) * 1.1
  const waist = firstNumber('\\d{2}', 24, 46)
  if (waist != null) return 45 + (waist - 27) * 4
  return (chestSizes && height != null) || BODY_CUE_RE.test(rest) ? 62 : null
}

function hasHalf(w: Weight): boolean {
  return [w.lo, w.hi].some((v) => v != null && Math.abs(v - Math.round(v)) > 1e-6)
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/** log2(số ghi / kg hợp lý): quanh 0 là kg thật, quanh 1 là 斤 chưa đổi; null = không xét được. */
function jinScore(w: Weight, expected: number | null): number | null {
  const mid = w.hi == null ? w.lo : (w.lo + w.hi) / 2
  return !expected || mid < MIN_BODY_KG ? null : Math.log2(mid / expected)
}

/** Đổi các nhãn size của cùng một sản phẩm khi không có nhãn gốc. */
function convertLabelGroup(labels: string[]): Map<string, string> {
  // Trang trung gian hầu như dịch cả sản phẩm theo một kiểu, nên quyết định chung cho mọi
  // size: riêng một nhãn «5XL 115-125 kg» thì mơ hồ, cả dãy size thì không. Ngoại lệ là
  // nhãn tự nó đã rõ là kg («2XL 65-70 kg» cạnh «L 110-120 cân»).
  const texts = labels.map(stripJinNote)
  const chestSizes = usesChestSizes(texts)
  const items = labels.map((label, i) => ({
    label,
    text: texts[i],
    expected: expectedKg(texts[i], chestSizes),
    weights: weightsIn(TOKEN_RE, texts[i]),
  }))
  const scores: number[] = []
  for (const { expected, weights } of items) {
    for (const w of weights) {
      if (JIN_RE.test(w.unit) || TRUE_KG_RE.test(w.unit)) continue
      const score = jinScore(w, expected)
      // 斤 hầu như không có số lẻ ,5; có lẻ là dấu hiệu đã chia đôi.
      if (score != null) scores.push(score - (hasHalf(w) ? 0.5 : 0))
    }
  }
  const vagueIsJin = scores.length > 0 && median(scores) > 0.5

  const factorOf = (w: Weight, expected: number | null): number => {
    if (TRUE_KG_RE.test(w.unit)) return 1
    if (JIN_RE.test(w.unit)) return 0.5
    // Trên 400 là số dính liền do nguồn lỗi («50060 kg»), không đụng vào.
    const own = jinScore(w, expected)
    const alreadyKg = own != null && own < ALREADY_KG_SCORE
    return vagueIsJin && !alreadyKg && w.lo >= MIN_BODY_KG && w.lo <= 400 ? 0.5 : 1
  }
  return new Map(
    items.map(({ label, text, expected, weights }) => [
      label,
      tidyLabel(replaceSpans(text, weights.map((w) => ({ at: w, text: render(w, factorOf(w, expected)) })))),
    ])
  )
}

export function sizeLabelHasWeight(label: string): boolean {
  return weightsIn(TOKEN_RE, label || '').length > 0
}

/** Nhãn size của MỘT sản phẩm (kèm nhãn gốc nếu có) → nhãn ghi kg, cùng thứ tự. */
export function sizeLabelsToVnKg(items: { label: string; original?: string }[]): string[] {
  const exact = items.map(
    ({ label, original = '' }) => convertSizeLabelWithOriginal(label, original) ?? rebuildFromOriginal(original)
  )
  const guessed = convertLabelGroup(items.filter((_, i) => exact[i] == null).map((x) => x.label))
  return items.map(({ label }, i) => exact[i] ?? guessed.get(label) ?? label)
}

const PAIR_KEYS = ['price_pairs', 'pairs', 'vipomall_rows', 'pandamall_rows'] as const

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v)
}

function labelsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && x !== '') : []
}

/** Chuẩn hoá size của sản phẩm vừa cào về kg. Chạy lại không đổi thêm lần nữa. */
export function applyVnKgToScrapedSizes(productData: Record<string, unknown>): void {
  const pi = isRecord(productData.product_info) ? productData.product_info : null
  const variants = pi && isRecord(pi.variants) ? pi.variants : null
  if (variants?.[SIZE_WEIGHT_VN_KG_FLAG]) return

  const rows = PAIR_KEYS.flatMap((key) => (Array.isArray(variants?.[key]) ? (variants[key] as unknown[]) : [])).filter(
    (row): row is Record<string, unknown> => isRecord(row) && typeof row.size === 'string'
  )
  const labels = [...labelsOf(productData.sizes), ...labelsOf(variants?.sizes), ...rows.map((r) => String(r.size))]
  const converted = sizeLabelsToVnKg(labels.map((label) => ({ label })))
  const map = new Map(labels.map((label, i) => [label, converted[i]]))
  const mapField = (value: unknown) =>
    Array.isArray(value) ? value.map((x) => (typeof x === 'string' ? (map.get(x) ?? x) : x)) : value

  if (Array.isArray(productData.sizes)) productData.sizes = mapField(productData.sizes)
  if (!variants) return
  if (Array.isArray(variants.sizes)) variants.sizes = mapField(variants.sizes)
  for (const row of rows) row.size = map.get(String(row.size)) ?? row.size
  variants[SIZE_WEIGHT_VN_KG_FLAG] = true
}
