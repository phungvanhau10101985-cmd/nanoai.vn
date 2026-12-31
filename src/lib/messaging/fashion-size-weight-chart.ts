import { letterSizesOf } from './fashion-size-usual-unlisted'
import { sizeLabelsToVnKg } from './listing-import/size-weight-vn'

/**
 * Bảng cân nặng ghi ngay trên danh sách size của mẫu, luôn ra kg.
 * Kho ghi hàng trăm kiểu: «XL【130-150】», «180/XL【Khuyến nghị 70-80kg 】», «M (90 - 105 cân)», «2XL 150-170 kg».
 * Việc đoán số nào là cân Trung Quốc dùng chung bộ đổi lúc nhập hàng (`size-weight-vn.ts`).
 */
export type WeightChartRow = { size: string; minKg: number; maxKg: number }

/** Chữ size như trên nút chọn của mẫu: «2XL», không phải «XXL». */
export function sizeAsListed(size: string, sizes: string[]): string {
  const n = size === 'XXL' ? 2 : Number(size.match(/^(\d)XL$/)?.[1] ?? 0)
  if (!n) return size
  const [digit, letters] = [`${n}XL`, `${'X'.repeat(n)}L`]
  const has = (label: string) => sizes.some((raw) => new RegExp(`(?<![\\p{L}\\d])${label}(?!\\p{L})`, 'iu').test(raw))
  return has(digit) ? digit : has(letters) ? letters : size
}

const NUM = '\\d{1,3}(?:[.,]\\d+)?'
const UNIT_RE = /公斤|千克|斤|(?<!\p{L})(?:kgs?|jin|cân(?!\s*nặng))(?!\p{L})/iu
/** «chiếc», «miếng»: 斤 bị dịch sai. */
const BARE_RANGE_RE = /(?<![\d.,])(\d{2,3}(?:[.,]\d+)?)\s*[-–—~]+\s*(\d{2,3}(?:[.,]\d+)?)(?!\d|[.,]\d|\s*L(?!\p{L}))(?:\s*(?:chiếc|miếng|cái)(?!\p{L}))?/iu
const NOT_WEIGHT_RE =
  /\d\s*(?:cm|mm|m|inch|feet|thước|yard|tuổi|tháng)(?!\p{L})|chiều\s*(?:dài|cao)|độ\s*dài|cao\s*\d|vòng|ngực|mông|(?<!\p{L})(?:eo|cỡ|mã|chân)(?!\p{L})/iu
const KG_RANGE_RE = new RegExp(`(?<![\\d.,])(${NUM})\\s*[-–—~]+\\s*(${NUM})[\\s\\])）】]*kg`, 'iu')
const KG_UP_TO_RE = new RegExp(`(?:trong(?:\\s*(?:vòng|phạm\\s*vi))?|dưới|tối\\s*đa|không\\s*quá)\\s*(${NUM})[\\s\\])）】]*kg`, 'iu')
const KG_FROM_RE = new RegExp(`(?:trên|hơn|từ)\\s*(${NUM})[\\s\\])）】]*kg`, 'iu')

const toNumber = (raw: string): number => Number(raw.replace(',', '.'))

/** Đưa về dạng bộ đổi cân đọc được; null = nhãn không ghi cân nặng. */
function withWeightUnit(raw: string): string | null {
  const text = raw.replace(/[（【［]/g, '(').replace(/[）】］]/g, ')').replace(/[～至到]/g, '-')
  // «100-62.5kg»: vế trước còn là cân Trung Quốc, vế sau đã đổi kg.
  const mixed = text.match(new RegExp(`(${NUM})\\s*[-–—]\\s*(${NUM})\\s*kg`, 'iu'))
  if (mixed && toNumber(mixed[1]) > toNumber(mixed[2]) && toNumber(mixed[1]) / 2 < toNumber(mixed[2])) {
    return text.replace(mixed[0], `${toNumber(mixed[1]) / 2}-${mixed[2]}公斤`)
  }
  if (UNIT_RE.test(text)) return text
  if (NOT_WEIGHT_RE.test(text) || !BARE_RANGE_RE.test(text)) return null
  return text.replace(BARE_RANGE_RE, '$1-$2 cân')
}

/** «170/M …» → M; «48/170 …» → 48/170; «28 phù hợp …» → 28. */
function rowLabel(raw: string): string | null {
  const head = raw.replace(new RegExp(`${NUM}\\s*(?:kg|jin|cân)?\\s*[-–—~]\\s*${NUM}\\s*(?:kg|jin|cân)?`, 'giu'), ' ')
  const letters = [...new Set(letterSizesOf(head))]
  if (letters.length) return letters.join('/')
  return head.trim().match(/^(?:size\s*)?(\d{2,3}(?:\s*\/\s*(?:\d{2,3}|\p{L}(?!\p{L})))?)(?!\d)/iu)?.[1]?.replace(/\s/g, '') ?? null
}

/** Cân nặng thường gặp của size chữ, chỉ để loại số gõ nhầm. */
function usualKg(size: string): number | null {
  const n = size.match(/^(\d)XL$/)
  if (n) return 76 + 8.5 * (Number(n[1]) - 2)
  return ({ XS: 42, S: 47, M: 54, L: 61, XL: 68, XXL: 76 } as Record<string, number>)[size] ?? null
}

/**
 * Một mẫu trộn hai đơn vị («4XL 185-205» cạnh «L 50-62.5kg») thì cả dãy đổi theo một kiểu sẽ sai dòng lẻ.
 * Dòng vô lý so với size chữ: thử lại theo đơn vị kia, vẫn vô lý thì bỏ, không dùng để khuyên khách.
 */
function plausibleRow(row: WeightChartRow, raw: string): WeightChartRow | null {
  const usual = usualKg(row.size)
  // «M dưới 120 kg» cạnh «L 60-68 kg»: 120 là cân Trung Quốc.
  if (usual && row.minKg <= 0 && row.maxKg > usual * 1.6) return { ...row, maxKg: row.maxKg / 2 }
  if (!usual || row.minKg <= 0 || row.maxKg >= 999) return row
  const fits = (min: number, max: number) => {
    const ratio = (min + max) / 2 / usual
    return ratio >= 0.68 && ratio <= 1.45 && max < min * 1.9
  }
  if (fits(row.minKg, row.maxKg)) return row
  const written = raw.match(new RegExp(`(?<![\\d.,])(${NUM})\\s*[-–—~]+\\s*(${NUM})`, 'u'))
  if (!written) return null
  const [min, max] = [toNumber(written[1]), toNumber(written[2])]
  const wasHalved = Math.abs(row.maxKg * 2 - max) < 1
  const [otherMin, otherMax] = wasHalved ? [min, max] : [min / 2, max / 2]
  return fits(otherMin, otherMax) ? { size: row.size, minKg: otherMin, maxKg: otherMax } : null
}

type Reading = { index: number; bare: boolean; kgText: string }

function readings(sizes: string[]): Reading[] {
  const items = sizes.flatMap((raw, index) => {
    const text = withWeightUnit(raw)
    return text ? [{ index, bare: !UNIT_RE.test(raw), text }] : []
  })
  const kg = sizeLabelsToVnKg(items.map((item) => ({ label: item.text })))
  return items.map(({ index, bare }, i) => ({ index, bare, kgText: kg[i] }))
}

/** null = danh sách size không có bảng cân nặng đọc được; [] = số ghi cạnh size không phải cân nặng. */
export function readProductWeightChart(sizes: string[]): WeightChartRow[] | null {
  const raws = sizes.map((size) => size.trim()).filter(Boolean)
  const found = readings(raws)
  const written: WeightChartRow[] = []
  const rows: WeightChartRow[] = []
  for (const { index, kgText } of found) {
    const size = rowLabel(raws[index])
    if (!size) continue
    const range = kgText.match(KG_RANGE_RE)
    const upTo = range ? null : kgText.match(KG_UP_TO_RE)
    const from = range || upTo ? null : kgText.match(KG_FROM_RE)
    let minKg = range ? toNumber(range[1]) : upTo ? 0 : from ? toNumber(from[1]) : Number.NaN
    const maxKg = range ? toNumber(range[2]) : upTo ? toNumber(upTo[1]) : from ? 999 : Number.NaN
    // «7-77.5kg» gõ thiếu số: nối theo size liền trước.
    if (range && minKg < 10 && maxKg > 40) {
      const before = rows[rows.length - 1]
      if (!before || before.maxKg >= maxKg) continue
      minKg = before.maxKg
    }
    if (!(minKg < maxKg)) continue
    written.push({ size, minKg, maxKg })
    const row = plausibleRow({ size, minKg, maxKg }, raws[index])
    if (row) rows.push(row)
  }
  // «L (41-42)», «27（39-40）» không đơn vị: size tất, số đo khác.
  if (found.every((item) => item.bare)) {
    if (written.length < 2) return null
    if (written.every((row) => row.maxKg - row.minKg <= 4 && row.maxKg <= 50)) return []
  }
  return rows.length ? rows : null
}

/** «mình thấy để size S 95-110kg»: khách đọc lại nhãn của mẫu, không phải cân nặng của khách. */
export function quotesWeightLabel(text: string, sizes: string[]): boolean {
  const quoted = [...text.matchAll(/(\d{2,3}(?:[.,]\d+)?)\s*[-–—~]+\s*(\d{2,3}(?:[.,]\d+)?)/gu)]
  return quoted.some(([, from, to]) =>
    sizes.some((size) => new RegExp(`(?<!\\d)${from}\\D{1,6}${to}(?!\\d)`, 'u').test(size))
  )
}

/** Size hợp với số kg. Hở dưới 1 kg giữa hai size (do làm tròn 斤) thì lấy size lớn hơn. */
export function weightChartMatches(rows: WeightChartRow[], weightKg: number): WeightChartRow[] {
  const inside = rows.filter((row) => weightKg >= row.minKg && weightKg <= row.maxKg)
  if (inside.length) return inside
  const above = rows.filter((row) => row.minKg > weightKg).sort((a, b) => a.minKg - b.minKg)[0]
  const below = rows.some((row) => row.maxKg < weightKg && above && above.minKg - row.maxKg <= 1)
  return above && below ? [above] : []
}

export function formatWeightRow(row: WeightChartRow): string {
  const text = (n: number) => String(n).replace('.', ',')
  if (row.minKg <= 0) return `tới ${text(row.maxKg)} kg`
  if (row.maxKg >= 999) return `từ ${text(row.minKg)} kg`
  return `${text(row.minKg)}–${text(row.maxKg)} kg`
}

/** Danh sách size đưa cho AI: số cân Trung Quốc ghi nhãn «kg», «cân», «jin» đổi hẳn ra kg. */
export function sizeLabelsWithKgForAi(sizes: string[]): string[] {
  const out = [...sizes]
  if (!readProductWeightChart(sizes)?.length) return out
  for (const { index, kgText } of readings(sizes)) {
    // «M (90-105)» đã có `annotateFashionSizeWeightTextForAi` ghi kg.
    if (!/\(\d{2,3}\s*[-–—]\s*\d{2,3}\)/.test(sizes[index])) out[index] = kgText.replace(/公斤/g, ' kg')
  }
  return out
}
