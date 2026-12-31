import type { Json } from '@/types/database.types'
import { inboundTextSaysOrderPlaced } from '@/lib/messaging/partner-ai-order-placed'
import { aiProductCardsFromPayload, type PartnerAiProductCard } from '@/lib/messaging/partner-ai-product-cards'
import { inboundTextLooksLikeShopPolicyAsk } from '@/lib/messaging/partner-ai-purchase-intent'

/**
 * Shop đặt hàng trên web: tư vấn xong thì chỉ khách bấm nút trên thẻ sản phẩm.
 * Trước đây phần lớn câu tư vấn kết bằng câu hỏi chiều cao, cân nặng, khách chưa trả lời thì không biết cách mua.
 */
type ChatLine = { direction: string; body: string; raw_payload?: Json | null }

export type BuyOnWebContext = {
  /** Lượt shop ngay trước đã chỉ nút mua: lượt này thôi, khỏi nhắc dồn. */
  justTold: boolean
  /** Trong cuộc chat đã có thẻ một mẫu. */
  cardShown: boolean
  /** Mẫu khách đang xem khi hỏi chính sách (cọc, giao hàng, đổi size). */
  policyCard: PartnerAiProductCard | null
}

const BUY_RE = /mua\s*ngay|thêm\s*(?:vào\s*)?giỏ/iu
const NOT_BUYING_RE =
  /(?<!\p{L})(?:thôi|(?:không|ko|k|chưa)\s*(?:mua|lấy|đặt|bấm|vào|cần|thích|ưng)(?!\s*(?:thử|tận))|suy\s*nghĩ|để\s*(?:em|anh|chị|mình|tôi|t|c|a|e)?\s*(?:xem|nghĩ|tính)|khi\s*khác|hủy|huỷ|khiếu\s*nại|lừa\s*đảo)(?!\p{L})/iu
/** Đã mua rồi, đang hỏi về đơn. */
const HAS_ORDER_RE = /(?<!\p{L})(?:dh|đh)\s*[-_]?\d{3,}|đơn\s*(?:hàng\s*)?(?:của|này|đó|kia)|mã\s*đơn|đã\s*(?:nhận|mua|đặt|cọc)|(?:nhận|mua|đặt|cọc)(?:\s*(?:hàng|đơn))?\s*(?:rồi|r)(?!\p{L})|chưa\s*(?:thấy|nhận)/iu

export function buyOnWebContext(input: {
  ordersOnWeb: boolean
  hasOrder: boolean
  text: string
  /** Cũ tới mới; tin khách đang trả lời có thể đã nằm ở cuối. */
  lines: ChatLine[]
  policyCard?: PartnerAiProductCard | null
}): BuyOnWebContext | null {
  if (!input.ordersOnWeb || input.hasOrder) return null
  if (NOT_BUYING_RE.test(input.text) || HAS_ORDER_RE.test(input.text) || inboundTextSaysOrderPlaced(input.text)) return null
  const { lines } = input
  if (lines.some((line) => line.direction === 'inbound' && inboundTextSaysOrderPlaced(line.body))) return null
  let end = lines.length
  while (end > 0 && lines[end - 1].direction === 'inbound') end -= 1
  let start = end
  while (start > 0 && lines[start - 1].direction === 'outbound') start -= 1
  return {
    justTold: lines.slice(start, end).some((line) => BUY_RE.test(line.body)),
    cardShown: lines.some(
      (line) => line.direction === 'outbound' && aiProductCardsFromPayload(line.raw_payload ?? null).length === 1
    ),
    policyCard: input.policyCard ?? null,
  }
}

const CARD_INTENTS = new Set(['follow_up_current_product', 'explicit_sku_consult', 'card_consult_isolated'])
/** Hết hàng, chưa thấy mẫu, chưa có màu/size khách cần, hoặc phải hỏi nhân viên thì chưa mời mua. */
const CANNOT_SELL_RE =
  /hết\s*(?:hàng|size|màu)|không\s*còn|ngừng\s*bán|chưa\s*thấy|(?:không|chưa)\s*có\s*(?:sẵn\s*)?(?:màu|size|mẫu|cỡ)|zalo|gọi\s*(?:cho\s*)?shop|nhân\s*viên/iu
const ASKS_SIZE_RE = /chiều\s*cao|cân\s*nặng|size|cỡ|vòng\s*(?:ngực|eo|mông|đầu)|dài\s*(?:bàn\s*)?chân|bao\s*nhiêu\s*(?:kg|cân|cm)|số\s*đo/iu
const ASK_RE = /\?|cho\s*(?:em|shop)\s*(?:xin|biết|thêm|chiều|cân|số)|(?:size|cỡ|màu|loại)\s*(?:gì|nào|bao\s*nhiêu)|hay\s*không\s*(?:ạ|nhé)?[.!]*$/iu
/** «laptop cỡ bao nhiêu inch», «gợi ý mẫu túi lớn hơn»: không phải hỏi số đo người mặc. */
const NOT_BODY_SIZE_RE = /đựng|inch|laptop|máy\s*tính|túi|balo|ví/iu
const ADVISED_RE =
  /(?<!\p{L})(?:mặc|lấy|chọn|đi|hợp|vừa)\s+(?:(?:vừa|được|đẹp|thoải\s*mái|hợp|với)\s+)*(?:size|cỡ)\s+(\d{2}(?:[.,]5)?|\d?X{0,4}[SL]|M)(?![\p{L}\d–/-]|\s*(?:–|-|đến|tới|hoặc|hay|và)\s*[\dSMLX])/giu

function advisedSize(message: string): string | null {
  const sizes = new Set([...message.matchAll(ADVISED_RE)].map((m) => m[1].toUpperCase()))
  return sizes.size === 1 ? [...sizes][0] : null
}

/** Điều khách hay hỏi trước khi đặt, ngoài các câu chính sách bộ nhận dạng chung đã biết. */
const BEFORE_BUY_RE =
  /(?<!\p{L})(?:cọc|cod|thanh\s*toán|(?:phí\s*|free\s*)ship|(?:xem|kiểm\s*tra)\s*hàng|giảm\s*giá|đảm\s*bảo|uy\s*tín|cửa\s*hàng|giao\s*(?:hàng\s*)?(?:nhanh|được|đc)|mấy\s*ngày|bao\s*lâu)(?!\p{L})/iu

const SUPPORT_TAIL_RE =
  /(?:^|(?<=[.!?\n])\s*|[,;]\s*)(?:(?:nếu|còn)\s+)?(?:(?:anh\/chị|anh|chị)\s+)?(?:nếu\s+)?cần\s+(?:em\s+|shop\s+)?(?:hỗ\s*trợ|tư\s*vấn|hỏi)(?:\s+(?:gì|thêm|nhanh|hơn|trực\s*tiếp))*\s*,?\s*(?:thì\s+)?(?:(?:anh\/chị|anh|chị)\s+)?(?:cứ\s+)?(?:nhắn|liên\s*hệ|gọi)[^.!?\n]*zalo[^.!?\n]*(?:[.!?]+|$)/iu

function dropSupportTail(message: string): string {
  const cut = message.replace(SUPPORT_TAIL_RE, (match) => (/^\s*[,;]/u.test(match) ? '.' : ''))
  return cut.trim() ? cut.replace(/\n{3,}/g, '\n\n').trim() : message
}

/** Cách gọi khách ở câu gần cuối nhất. «hoa anh đào», «chị em» không phải gọi khách. */
function customerWord(message: string): string {
  const words = [...message.matchAll(/(?<!\p{L})(anh\/chị|anh|chị)(?!\p{L}|\s+(?:đào|em(?!\p{L})\s+(?:nào|ai|phụ)))/giu)]
  return words.pop()?.[1].toLowerCase() ?? 'anh/chị'
}

function buyLine(message: string, card: PartnerAiProductCard, firstTime: boolean): string {
  const who = customerWord(message)
  const cap = who.charAt(0).toUpperCase() + who.slice(1)
  const last = message.trim().split(/(?<=[.!?])\s+|\n/u).pop() ?? ''
  const asking = ASK_RE.test(last)
  if (asking && ASKS_SIZE_RE.test(last) && !NOT_BODY_SIZE_RE.test(last)) {
    return firstTime && card.product_url
      ? `${cap} biết size rồi thì bấm “Mua ngay” trên thẻ để đặt luôn trên web, hoặc “Xem chi tiết” để xem thêm ảnh ạ.`
      : `${cap} biết size rồi thì bấm “Mua ngay” trên thẻ để đặt luôn trên web ạ.`
  }
  const size = asking ? null : advisedSize(message)
  if (size) return `${cap} bấm “Mua ngay” trên thẻ, chọn size ${size} là đặt được trên web ạ.`
  return `${cap} ưng mẫu này thì bấm “Mua ngay” trên thẻ để đặt trên web, hoặc “Thêm giỏ” để chọn thêm mẫu khác ạ.`
}

/** Thêm đúng một câu chỉ nút mua ở cuối câu tư vấn một mẫu. Câu trả lời chính sách thì kèm lại thẻ mẫu đang hỏi. */
export function withBuyOnWebLine(input: {
  context: BuyOnWebContext | null | undefined
  intent: string | null | undefined
  text: string
  message: string
  cards: PartnerAiProductCard[]
}): { message: string; cards: PartnerAiProductCard[] } {
  const { context, message, cards } = input
  const keep = { message, cards }
  if (!context || context.justTold || !message.trim()) return keep
  if (input.intent === 'policy_or_order_support') {
    if (!context.policyCard || cards.length) return keep
    /** AI đã bảo bấm Mua ngay trên thẻ thì phải có thẻ để bấm. */
    if (BUY_RE.test(message)) return { message, cards: [context.policyCard] }
    if (!inboundTextLooksLikeShopPolicyAsk(input.text) && !BEFORE_BUY_RE.test(input.text)) return keep
    const answer = dropSupportTail(message)
    if (CANNOT_SELL_RE.test(answer) || /mã\s*đơn|đơn\s*(?:của|đã|đang)/iu.test(answer) || ASK_RE.test(answer)) return keep
    return { message: `${answer}\n\n${buyLine(answer, context.policyCard, false)}`, cards: [context.policyCard] }
  }
  if (BUY_RE.test(message) || cards.length !== 1 || !CARD_INTENTS.has(input.intent ?? '') || CANNOT_SELL_RE.test(message)) return keep
  return { message: `${message.trimEnd()}\n\n${buyLine(message, cards[0], !context.cardShown)}`, cards }
}
