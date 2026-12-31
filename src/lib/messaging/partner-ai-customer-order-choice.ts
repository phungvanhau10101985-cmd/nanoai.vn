import type { FashionSizeRecommendation } from '@/lib/messaging/fashion-size-recommendation'

/** Khách chốt mua: đã tự chọn size, hoặc mới gửi ảnh mà chưa chọn mẫu nào trong các mẫu gần giống. */

const LETTER_SIZE = String.raw`(\d?x{0,3}l|[2-9]xl|[sm])`
const CHOSEN_SIZE_RE = new RegExp(
  String.raw`(?<!\p{L})(?:lấy|chốt|đặt|mua|chọn|lay|chot|dat)(?!\p{L})[^?.!\n]{0,60}?(?<!\p{L})(?:size|siz|sz|sai|xai|sezi|cỡ)\s*:?\s*${LETTER_SIZE}(?![\p{L}\p{N}/])([^?.!\n]{0,24}\??)`,
  'giu'
)
/** «lấy size L được không», «size M hay L»: khách đang hỏi, chưa chốt. «không lấy size L» cũng không phải. */
const ASKING_AFTER_RE =
  /\?|(?<!\p{L})(?:hay|hoặc|không|khong|ko|chưa|chứ|hả|nhỉ|thì|đã|rồi)(?!\p{L})/iu
const NOT_CHOOSING_RE = /(?<!\p{L})(?:không|khong|ko|đừng|đã|vừa|đổi|nên|nếu|phải)\s+(?:\p{L}+\s+)?$/iu

function letterKey(raw: string): string {
  const size = raw.trim().toUpperCase()
  if (size === '2XL') return 'XXL'
  return size === '3XL' ? 'XXXL' : size
}

function listedLetterKeys(sizes: string[] | null | undefined): Set<string> {
  const keys = new Set<string>()
  for (const cell of sizes ?? []) {
    const match = String(cell ?? '').match(new RegExp(String.raw`(?<![\p{L}\p{N}])${LETTER_SIZE}(?![\p{L}\p{N}])`, 'iu'))
    if (match) keys.add(letterKey(match[1]))
  }
  return keys
}

export type CustomerSizeChoice = { chosen: string; suggested: string }

/** Khách tự chốt một size mẫu đang có, khác size máy tính theo số đo. Không khác thì null, giữ luồng cũ. */
export function customerSizeChoice(
  text: string,
  sizes: string[] | null | undefined,
  recommendation: FashionSizeRecommendation | null
): CustomerSizeChoice | null {
  const suggested = recommendation?.status === 'exact' ? recommendation.recommendedSize : null
  if (!suggested || !new RegExp(`^${LETTER_SIZE}$`, 'iu').test(suggested)) return null
  const message = String(text ?? '').normalize('NFC')
  const found = new Set<string>()
  for (const match of message.matchAll(CHOSEN_SIZE_RE)) {
    if (ASKING_AFTER_RE.test(match[2] ?? '')) return null
    if (NOT_CHOOSING_RE.test(message.slice(0, match.index))) return null
    found.add(letterKey(match[1]))
  }
  if (found.size !== 1) return null
  const [chosen] = found
  if (chosen === letterKey(suggested) || !listedLetterKeys(sizes).has(chosen)) return null
  return { chosen, suggested: recommendation?.weightChartRow?.listedAs ?? suggested }
}

/** Bỏ size máy chốt để bước soát sau không đổi «size L» khách chọn thành size khác. */
export function releaseSizeForCustomerChoice(recommendation: FashionSizeRecommendation): FashionSizeRecommendation {
  return {
    status: 'unknown',
    source: 'product',
    weightKg: recommendation.weightKg,
    heightCm: recommendation.heightCm,
    recommendedSize: null,
    candidateSizes: [],
    ranges: [],
    askUsualSize: false,
    referenceSize: null,
  }
}

export function customerSizeChoicePrompt({ chosen, suggested }: CustomerSizeChoice): string {
  return `\n\n[Khách đã tự chốt size]\nKhách chốt size ${chosen}, mẫu có size ${chosen}. Xác nhận đúng size ${chosen}, và khi chỉ cách đặt thì bảo chọn size ${chosen}. Kèm một câu ngắn: theo số đo thì size ${suggested} vừa hơn, thích mặc rộng hay ôm thì khách tự quyết. Cấm tự đổi đơn sang size ${suggested}. Không hỏi lại số đo.`
}

type OutboundLine = { direction: string; body: string; raw_payload?: unknown }

/** Tin shop gần nhất là danh sách mẫu gần giống ảnh, khách chưa chọn mẫu nào. */
export function lastShopLineAwaitingPhotoPick(lines: OutboundLine[] | null | undefined): OutboundLine | null {
  const last = [...(lines ?? [])].reverse().find((line) => line.direction === 'outbound')
  const payload = last?.raw_payload as { vision_pick_required?: unknown; vision_candidates?: unknown } | null | undefined
  return last && payload?.vision_pick_required === true && Array.isArray(payload.vision_candidates) && payload.vision_candidates.length > 0
    ? last
    : null
}

/** Chưa rõ khách mua mẫu nào thì hỏi, không để AI tự chọn một mẫu trong kho. */
export function buildPhotoPickBeforeBuyReply(lastShopBody: string): string {
  const said = String(lastShopBody ?? '').match(/(?<!\p{L})(anh\/chị|anh|chị|bạn)(?!\p{L})/iu)?.[1]?.toLowerCase() ?? 'anh/chị'
  const cap = said.charAt(0).toUpperCase() + said.slice(1)
  return `Dạ ${said} muốn mua mẫu nào trong các mẫu em vừa gửi ạ? ${cap} bấm “Mua ngay” ở đúng mẫu đó để đặt hàng trên web, hoặc bấm “Tư vấn” để em báo màu, size và giá. Không có mẫu nào đúng thì ${said} gửi em mã hoặc link sản phẩm để em tìm nhé.`
}
