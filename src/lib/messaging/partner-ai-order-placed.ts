/**
 * Khách nói đã đặt hoặc đã cọc rồi: tra đơn cho khách, không hướng dẫn bấm Mua ngay lần nữa,
 * không tự nói «đã ghi nhận đơn» khi chưa tra được.
 */

const DONE = '(?:rồi|r|roi|xong)'
const ACT = '(?:đặt|đăt|dat|cọc|coc|mua|order|chuyển\\s*(?:khoản|cọc|tiền)|ck)'
const PLACED_RES = [
  new RegExp(`(?<!\\p{L})${ACT}(?!\\p{L})[^.?!,\\n]{0,18}(?<!\\p{L})${DONE}(?!\\p{L})`, 'iu'),
  new RegExp(`(?<!\\p{L})(?:đã|đa|vừa)\\s+${ACT}(?!\\p{L})`, 'iu'),
  /(?<!\p{L})mới\s+(?:đặt|đăt|cọc)(?!\p{L})/iu,
]
/** Chưa đặt, đặt không được, hỏi điều kiện, hoặc muốn đặt thêm. */
const NOT_PLACED_RE =
  /(?<!\p{L})(?:chưa|nếu|neu|phải|định|sẽ|muốn|thêm|nữa|hủy|huỷ|(?:không|ko|k)\s*(?:được|đc|dc)|lỗi|xong\s+(?:thì|mới)|rồi\s+(?:mới|thì))(?!\p{L})/iu
const DETAIL_RE = /\?|📷|(?<!\p{L})(?:size|sai|nhầm|đổi|màu|mẫu|xs|s|l|xl|xxl|\d{2}|không|ko|k|nhỉ|gì|nào|bao\s*(?:giờ|lâu))(?!\p{L})/iu

export function inboundTextSaysOrderPlaced(raw: string): boolean {
  const text = String(raw ?? '').normalize('NFC').trim()
  return Boolean(text) && text.length <= 300 && !NOT_PLACED_RE.test(text) && PLACED_RES.some((re) => re.test(text))
}

/** «mình đặt hàng rồi nhé», «C đặt rồi giao sớm dùm chị»: chỉ báo đã đặt, không hỏi thêm về mẫu, size. */
export function inboundTextOnlySaysOrderPlaced(raw: string): boolean {
  const text = String(raw ?? '').normalize('NFC').trim()
  return text.length <= 80 && inboundTextSaysOrderPlaced(text) && !DETAIL_RE.test(text) && !/(?<!\p{L})m\s+(?:rồi|r)(?!\p{L})/iu.test(text)
}

export function orderPlacedPromptNote(placed: boolean): string {
  return placed
    ? `\n\n[Khách nói đã đặt hàng rồi — thắng mọi quy tắc CTA]
Trả lời đúng ý khách vừa nhắn. Không hướng dẫn đặt lại, không nhắc nút Mua ngay hay tiền cọc phải chuyển. Không nói đã ghi nhận, đã xác nhận đơn: chưa tra đơn trong tin này.
Size hoặc màu khách đã đặt không hợp với số đo thì nói rõ nên lấy size nào, rồi xin mã đơn hoặc số điện thoại đặt hàng để nhân viên đổi trước khi gửi hàng.`
    : ''
}

/** Bỏ câu mời bấm Mua ngay. Bỏ hết mà không còn chữ nào thì xin mã đơn. */
export function finalizeOrderPlacedReply(message: string, placed: boolean): string {
  if (!placed || !/mua\s*ngay/iu.test(message)) return message
  const kept = message
    .split('\n')
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/u)
        .filter((sentence) => !/mua\s*ngay/iu.test(sentence))
        .join(' ')
        .trim()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (kept) return kept
  const address = message.match(/(?<!\p{L})(anh\/chị|anh|chị)(?!\p{L})/iu)?.[1]?.toLowerCase() ?? 'anh/chị'
  return `Dạ em cảm ơn ${address} ạ. ${address.charAt(0).toUpperCase() + address.slice(1)} gửi giúp em mã đơn hoặc số điện thoại lúc đặt hàng, em tra đơn ngay ạ.`
}
