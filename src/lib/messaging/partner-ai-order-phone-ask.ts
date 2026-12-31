import { fetchOrderPhoneHistoryPg } from '@/lib/db/messaging-order-phone-ask-pg'
import { inboundTextLooksLikeDeliveryAddress } from '@/lib/messaging/partner-ai-order-request'
import { extractCustomerVnMobiles } from '@/lib/messaging/partner-ai-phone-lead'

/**
 * Khách nói rõ muốn đặt một mẫu mà trong chat chưa có số: xin số đúng một lần để nhân viên gọi chốt.
 * Khách không cho thì thôi. Khách gửi số thì đi tiếp luồng ghi lại, báo nhân viên (`planOrderRequest`).
 */

const ME = '(?:mình|minh|mjh|tôi|tui|toi|toii|em|anh|chị|chi|c|a|m|mk|bác|cô|chú)'
const BUY = '(?:đặt|dặt|dat|mua|lấy|lay|chốt|chot|order)'
const word = (source: string) => new RegExp(`(?<!\\p{L})(?:${source})(?!\\p{L})`, 'iu')

/** «mình muốn đặt», «tôi cần mua», «muốn lấy XXL». */
const WANT_RE = word(`(?:muốn|muôn|muôm|muon|cần|can)\\s+(?:\\p{L}+\\s+)?${BUY}`)
const SAY_RES = [
  word(`cho\\s+${ME}\\s+(?:xin\\s+)?${BUY}`),
  word(`${BUY}\\s+(?:cho|giúp|dùm|giùm)\\s+${ME}`),
  word(`l[eê]n\\s+[dđ][oơ]n\\s+(?:cho|giúp|luôn|đi|nhé)`),
  word(`cho\\s+${ME}\\s+(?:[1-5]|một|hai)\\s*(?:cái|chiếc|đôi|bộ|áo|quần|túi|mẫu)`),
  /** Mở đầu câu bằng việc mua: «Lấy màu kaki nhé», «Vậy mình đặt 2 cái», «Đặt mua áo dạ». */
  new RegExp(
    `(?:^|[.,!\\n]|(?<!\\p{L})(?:ok|oke|okie|vậy|thế|thôi|dạ|ừ|uh|đấy|rồi|thì|${ME}))\\s*(?:(?:vậy|thì|${ME})\\s+)*${BUY}(?!\\p{L})(?!\\s*(?:hàng\\s+)?(?:rồi|r|ở|online|thử|hộ|về|ảnh|hình|được|đc|dc|số|mã)(?!\\p{L}))`,
    'iu'
  ),
]
/** Đã đặt rồi, để sau, tự đặt trên web, muốn tới tận nơi, đổi trả: không phải lúc xin số. */
const NOT_NOW_RES = [
  /(?<!\p{L})(?:đã|đa|vừa|mới|hôm\s*(?:qua|trước|nọ)|hqua)(?!\p{L}).{0,15}(?:đặt|đăt|dat|mua|lấy)(?!\p{L})/iu,
  /(?<!\p{L})(?:đặt|đăt|dat|mua|cọc|chuyển\s*khoản)(?!\p{L})[^.?!\n]{0,18}(?<!\p{L})(?:rồi|r|roi)(?!\p{L})/iu,
  /(?<!\p{L})(?:nếu|neu|khi|lúc|sẽ|se|mai|để\s*sau|hôm\s*nào|suy\s*nghĩ|tham\s*khảo|(?:không|ko|k|chưa)\s*(?:muốn|cần|mua|đặt|lấy)|hủy|huỷ|huy|đổi|trả|(?:qua|trên|vào)\s*(?:web|app|shopee|lazada|tiktok)|tới|đến|ghé|trực\s*tiếp)(?!\p{L})/iu,
]
/** Câu hỏi, gồm cả hỏi cách đặt: trả lời câu hỏi là đủ. */
const QUESTION_RE =
  /\?|(?<!\p{L})(?:không|ko|hông|hong|k|chưa|gì|gi|nào|nao|sao|bao\s*nhiêu|bn|mấy|hay)\s*(?:shop|em|e|bạn|ạ|a|vậy|nhỉ|thế|v|ad)*\s*[.!]*\s*$/iu
const YES_NO_RE = /(?<!\p{L})(?:có|còn)(?!\p{L}).*(?<!\p{L})(?:không|ko|k)(?!\p{L})/iu

/** `wantOnly`: chỉ nhận câu có «muốn mua», «cần đặt» và không phải câu hỏi. */
export function inboundTextClearlyOrders(raw: string, wantOnly = false): boolean {
  const text = String(raw ?? '')
    .normalize('NFC')
    .replace(/https?:\/\/\S+/giu, ' ')
    .replace(/\([^)]*\)|📷/gu, ' ')
    .trim()
  if (!text || text.length > 300 || NOT_NOW_RES.some((re) => re.test(text))) return false
  return text
    .split(/(?<=[.!?\n])/u)
    .some(
      (sentence) =>
        (WANT_RE.test(sentence) && !YES_NO_RE.test(sentence) && !(wantOnly && QUESTION_RE.test(sentence.trim()))) ||
        (!wantOnly && !QUESTION_RE.test(sentence.trim()) && SAY_RES.some((re) => re.test(sentence)))
    )
}

const PHONE_WORD = String.raw`(?:số\s*(?:điện\s*thoại|đt|phone)|sđt|sdt)`
const ASKS_PHONE_RE = new RegExp(
  String.raw`(?<!\p{L})(?:xin|để\s*lại|cho\s*(?:em|shop|mình)|gửi)(?!\p{L})[^.?!\n]{0,40}${PHONE_WORD}(?!\s*(?:rồi|shop|của\s*shop))`,
  'iu'
)
const LOOKUP_RE = /mã\s*(?:đơn|vận)|kiểm\s*tra|(?<!\p{L})tra(?!\p{L})|(?:lúc|khi|đã(?:\s*dùng)?)\s*đặt|đặt\s*hàng\s*để\s*em/iu

/** Shop xin số để gọi chốt đơn, không phải xin số để tra đơn cũ. */
export function messageAsksOrderPhone(message: string): boolean {
  return String(message ?? '')
    .split(/(?<=[.!?])\s+|\n/u)
    .some((sentence) => ASKS_PHONE_RE.test(sentence) && !LOOKUP_RE.test(sentence))
}

/** `ask`: xin ở câu trả lời này. `asked`: đã xin rồi, không nhắc lại. */
export type OrderPhoneAsk = 'ask' | 'asked'

export async function resolveOrderPhoneAsk(input: {
  conversationId: string
  text: string
  /** Tin đang mua một mẫu đã rõ, shop đặt trên web, chưa báo nhân viên gọi. */
  eligible: boolean
  /** Bộ phân loại coi là hỏi tiếp về mẫu: chỉ xin số khi khách nói thẳng muốn mua. */
  followUp?: boolean
  shopDial: string | null
  recent: Array<{ direction: string; body: string }>
  history?: typeof fetchOrderPhoneHistoryPg
}): Promise<OrderPhoneAsk | null> {
  if (!input.eligible) return null
  if (
    !inboundTextClearlyOrders(input.text, input.followUp) &&
    (input.followUp || !inboundTextLooksLikeDeliveryAddress(input.text))
  ) {
    return null
  }
  const history = await (input.history ?? fetchOrderPhoneHistoryPg)(input.conversationId)
  if (!history) return null
  const hasPhone = [input.text, ...history.inboundWithDigits].some((body) =>
    extractCustomerVnMobiles(body).some((phone) => phone !== input.shopDial)
  )
  if (hasPhone) return null
  const askedInChat = input.recent.some((line) => line.direction === 'outbound' && messageAsksOrderPhone(line.body))
  return history.asked || askedInChat ? 'asked' : 'ask'
}

export function orderPhoneAskPromptNote(state: OrderPhoneAsk): string {
  return state === 'ask'
    ? `\n\n[Số điện thoại của khách]
Hệ thống tự thêm một câu mời khách để lại số sau phần bạn viết. Bạn không tự xin số, không hứa nhân viên gọi, không nói đã ghi đơn hay đã lên đơn.`
    : `\n\n[Số điện thoại của khách]
Shop đã xin số một lần và khách chưa gửi: cấm xin lại. Không nói đã ghi đơn, đã lên đơn hay đã báo nhân viên. Hướng dẫn khách tự đặt bằng nút Mua ngay.`
}

/** Thêm đúng một câu mời để số. AI đã tự xin thì giữ nguyên câu của AI. */
export function finalizeOrderPhoneAsk(
  message: string,
  state: OrderPhoneAsk | null | undefined
): { message: string; asked: boolean } {
  if (state !== 'ask' || !message.trim()) return { message, asked: false }
  if (messageAsksOrderPhone(message)) return { message, asked: true }
  const address = message.match(/(?<!\p{L})(anh\/chị|anh|chị)(?!\p{L})/iu)?.[1]?.toLowerCase() ?? 'anh/chị'
  const cap = address.charAt(0).toUpperCase() + address.slice(1)
  const call = `để lại số điện thoại, trong giờ hành chính nhân viên gọi chốt đơn giúp ${address} ạ.`
  const line = /mua\s*ngay/iu.test(message)
    ? `Hoặc ${address} ${call}`
    : `${cap} bấm nút “Mua ngay” để đặt trên web, hoặc ${call}`
  /** Câu hỏi của AI vẫn đứng cuối để khách trả lời tiếp. */
  const text = message.trim()
  const last = text.split(/(?<=[.!?])\s+/u).pop() ?? ''
  if (/\?["”»]?$/.test(last) && text.length > last.length) {
    return { message: `${text.slice(0, text.length - last.length).trim()}\n\n${line}\n\n${last}`, asked: true }
  }
  return { message: `${text}\n\n${line}`, asked: true }
}
