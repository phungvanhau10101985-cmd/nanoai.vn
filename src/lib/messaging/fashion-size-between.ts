import { formatWeightRow, sizeAsListed, weightChartMatches, type WeightChartRow } from './fashion-size-weight-chart'

/**
 * Cân nặng nằm giữa hai size (mẫu ghi L 60–70, XL 70–78, khách 70 kg): shop chốt luôn size lớn hơn,
 * không nêu cả hai rồi hỏi lại. Ba size chồng nhau thì lấy size kế trên size nhỏ nhất, không nhảy lên size to nhất.
 */
export type BetweenSizesPick = {
  /** Tên size đúng như nút chọn của mẫu. */
  size: string
  /** Các size cùng khớp nhưng không chọn. */
  others: string[]
  weightKg: number
  /** Dòng bảng cân nặng của mẫu; trống khi theo chuẩn tham khảo. */
  rows: WeightChartRow[]
  /** Tin mới nhất đang cho cân nặng hoặc hỏi size, không phải số đo ghép từ tin cũ. */
  askedNow: boolean
}

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL', '7XL', '8XL']

export function pickBetweenChartRows(
  ranges: WeightChartRow[],
  weightKg: number,
  sizes: string[],
  askedNow: boolean
): BetweenSizesPick | undefined {
  const rows = [...new Map(weightChartMatches(ranges, weightKg).map((row) => [row.size, row])).values()].sort(
    (a, b) => a.minKg - b.minKg || a.maxKg - b.maxKg || SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size)
  )
  if (rows.length < 2) return undefined
  const shown = rows.map((row) => ({ ...row, size: sizeAsListed(row.size, sizes) }))
  return {
    size: shown[1].size,
    others: shown.filter((_, i) => i !== 1).map((row) => row.size),
    weightKg,
    rows: shown,
    askedNow,
  }
}

/** Bảng số đo hoặc chuẩn tham khảo: `matched` xếp từ nhỏ tới lớn. Size lớn hơn không có thì lấy size nhỏ đang có. */
export function pickBetweenLetterSizes(
  matched: string[],
  listed: string[],
  weightKg: number | null,
  sizes: string[],
  askedNow: boolean
): BetweenSizesPick | undefined {
  if (weightKg == null || matched.length < 2 || matched.length > 3) return undefined
  const size = [matched[1], matched[0]].find((item) => !listed.length || listed.includes(item))
  if (!size) return undefined
  return {
    size: sizeAsListed(size, sizes),
    others: matched.filter((item) => item !== size).map((item) => sizeAsListed(item, sizes)),
    weightKg,
    rows: [],
    askedNow,
  }
}

const kgText = (kg: number): string => String(kg).replace('.', ',')

export function betweenSizesPrompt(pick: BetweenSizesPick): string {
  const basis = pick.rows.length
    ? `Bảng của chính mẫu này: ${pick.rows.map((row) => `size ${row.size} ${formatWeightRow(row)}`).join('; ')}.`
    : 'Thông tin sản phẩm không có bảng cân nặng, đây là chuẩn tham khảo của số đông, nói rõ là tham khảo. Cấm nói «không dám chốt», «chưa có bảng size», «em sẽ kiểm tra bảng size xưởng».'
  return `\n\n[Kết quả chọn size — cân nặng nằm giữa hai size, đã chốt]\nKhách nặng ${kgText(pick.weightKg)} kg, vừa khớp cả size ${[
    pick.size,
    ...pick.others,
  ].join(' và ')}. ${basis} Shop chốt luôn size ${pick.size} để mặc thoải mái. Chỉ khuyên đúng size ${pick.size}, không nêu nhiều size cho khách tự chọn, không nói «ranh giới», không hỏi khách hay mặc size gì, không hỏi lại chiều cao, cân nặng. Nếu ngữ cảnh shop có ghi đổi size 1 lần thì nói thêm: không vừa được đổi size 1 lần. Khách tự nói size hay mặc thì theo size đó.`
}

const LETTER = '(?:\\d?x{0,8}l|xs|s|m)'
const ADVICE_RE = new RegExp(
  `((?:lấy|chọn|chốt|mặc|đặt|hợp|dùng)\\s+(?:size|cỡ)\\s+)(${LETTER})(?![\\p{L}\\p{N}])(?!\\s*(?:thì\\s+|sẽ\\s+)*(?:hơi|bị|chật|quá|không))`,
  'giu'
)
const CONDITION_RE = /(?<!\p{L})(?:nếu|thích|muốn|thường|hay|khi)(?!\p{L})/iu
const USUAL_QUESTION_RE = /(?:hay|thường)\s*mặc\s*(?:size|cỡ)\s*(?:gì|nào|bao nhiêu)|size\s*(?:hay|thường)\s*mặc/iu
/** «Anh cho em chiều cao, cân nặng và size áo anh hay mặc để em chốt». */
const ASK_MEASURE_RE = /(?<!\p{L})cho\s+(?:em|shop)(?!\p{L}).*(?:hay|thường)\s*mặc/iu

/** AI vẫn hỏi lại size hay mặc, khuyên size nhỏ hơn hoặc quên chốt: đưa về đúng size đã chọn. */
export function settleBetweenSizes(message: string, pick: BetweenSizesPick): string {
  if (!/[ăâđêôơưạ-ỹ]/iu.test(message)) return message
  const names = (text: string, size: string) =>
    new RegExp(`(?<![\\p{L}\\p{N}/])${size}(?![\\p{L}\\p{N}/])`, 'iu').test(text)
  const kept = message
    .split('\n')
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/u)
        .filter((part) => !(USUAL_QUESTION_RE.test(part) || ASK_MEASURE_RE.test(part)) || names(part, pick.size))
        .map((part) =>
          names(part, pick.size) || CONDITION_RE.test(part)
            ? part
            : part.replace(ADVICE_RE, (full, lead: string, said: string) =>
                pick.others.some((size) => size.toUpperCase() === said.toUpperCase()) ? `${lead}${pick.size}` : full
              )
        )
        .join(' ')
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const sizeSaid = new RegExp(`(?:size|cỡ)\\s+(?:${LETTER}|\\d{2,3})(?![\\p{L}\\p{N}])`, 'iu').test(kept)
  if (!pick.askedNow || sizeSaid || names(kept, pick.size)) return kept || message
  const who = message.match(/(?:^|[^\p{L}])(anh|chị)(?!\/)(?=[^\p{L}]|$)/iu)?.[1].toLowerCase() ?? 'mình'
  const advice = `Với ${kgText(pick.weightKg)} kg thì ${who} lấy size ${pick.size} cho thoải mái nhé${
    pick.rows.length ? '' : ', tham khảo theo chuẩn size số đông'
  }.`
  return kept ? `${advice} ${kept}` : advice
}
