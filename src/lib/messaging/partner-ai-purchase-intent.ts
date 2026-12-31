import { normalizeCustomerMessageForInventorySearch } from '@/lib/messaging/partner-inventory-message-normalize'
import { isSequentialShopOrderCode } from '@/lib/messaging/shop-payment-reference'

/**
 * Hậu mãi / tra đơn / chính sách — **không** phải ý chốt mua.
 * Ưu tiên hơn regex mua: «chưa nhận hàng», «đơn DH309», «đổi size áo đã mua», hỏi cọc.
 */
const AFTER_SALES_NOT_CHECKOUT_RE = new RegExp(
  [
    String.raw`\b(?:dh|đh)\s*[-_]?\s*\d{2,}\b`,
    String.raw`#\s*(?:dh|đh)\s*\d+`,
    String.raw`\bmã\s*đơn\b`,
    String.raw`\bma\s*don\b`,
    String.raw`\btheo\s*dõi\b`,
    String.raw`\btheo\s*doi\b`,
    String.raw`\btra\s*cứu\b`,
    String.raw`\btra\s*cuu\b`,
    String.raw`\bvận\s*đơn\b`,
    String.raw`\bvan\s*don\b`,
    String.raw`\bmã\s*vận\b`,
    String.raw`\bchưa\s*nhận\b`,
    String.raw`\bchua\s*nhan\b`,
    String.raw`\bchưa\s*giao\b`,
    String.raw`\bkhông\s*giao\b`,
    String.raw`\bko\s*giao\b`,
    String.raw`đổi\s*(?:size|hàng|hang)`,
    String.raw`doi\s*(?:size|hang)`,
    String.raw`đổi\s+cho`,
    String.raw`doi\s+cho`,
    String.raw`đoi\s+cho`,
    String.raw`trả\s*hàng`,
    String.raw`tra\s*hang`,
    String.raw`hoàn\s*(?:tiền|coc|cọc)`,
    String.raw`đã\s*(?:đặt|cọc|thanh\s*toán|mua)`,
    String.raw`đa\s*(?:đặt|dat|cọc|coc|mua)`,
    String.raw`da\s*(?:dat|coc|thanh\s*toan|mua)`,
    String.raw`\bnhận\s*hàng\s*(?:không|ko|sai|nhầm)`,
    String.raw`\bnhan\s*hang\s*(?:khong|ko|sai)\b`,
    String.raw`\b(?:có|phải|cần)\s+.{0,32}cọc`,
    String.raw`cọc.{0,20}(?:không|ko|nhỉ)`,
    String.raw`\bcheck\s*(?:giúp|đơn|don|order|sđt|sdt)\b`,
    String.raw`\btình\s*trạng\s*(?:đơn|don)\b`,
    String.raw`kiểm\s*tra.{0,48}(?:đơn|don|sđt|sdt)`,
    String.raw`kiem\s*tra.{0,48}(?:don|sdt)`,
    String.raw`(?:đơn|don).{0,40}(?:gửi|gui|giao)\s*(?:chưa|chua|đến|den|tới|toi|đâu|dau)?`,
    String.raw`gửi\s*chưa`,
    String.raw`gui\s*chua`,
    String.raw`gửi\s*(?:đến|tới|toi)\s*đâu`,
    String.raw`gui\s*(?:den|toi)\s*dau`,
    String.raw`đơn\s+của\s+(?:mình|tôi|em|anh|chị)`,
    String.raw`don\s+cua\s+(?:minh|toi)`,
    String.raw`\b(?:sđt|sdt)\b.{0,32}(?:đơn|don|kiểm|kiem)`,
    String.raw`(?:đơn|don).{0,32}(?:sđt|sdt|điện\s*thoại|dien\s*thoai)`,
    String.raw`\btrack(?:ing)?\s+(?:my\s+)?order\b`,
    String.raw`\bwhere\s+is\s+my\s+order\b`,
    String.raw`hàng.{0,40}(?:đến|den|tới|toi)\s*đâu`,
    String.raw`hang.{0,40}(?:den|toi)\s*dau`,
    String.raw`hàng.{0,40}gửi\s*chưa`,
    String.raw`hang.{0,40}gui\s*chua`,
    String.raw`chưa\s*nhận\s*được`,
    String.raw`chua\s*nhan\s*duoc`,
    String.raw`sao\s+chưa\s+nhận`,
    String.raw`đến\s*đâu\s*rồi`,
    String.raw`den\s*dau\s*roi`,
  ].join('|'),
  'i'
)

/**
 * Khách muốn **mua / đặt / chốt đơn** — nhánh gửi danh sách SP đã tư vấn (không gồm «chỉ xem / báo giá / tư vấn chung»).
 * Không dùng «nhận hàng» — cụm đó gần như luôn là COD / hậu mãi, không phải chốt mua.
 */
const PURCHASE_PICK_LIST_INTENT_RE = new RegExp(
  [
    // tiếng Việt
    String.raw`\bđặt\s*hàng\b`,
    String.raw`\bmua\s*hàng\b`,
    String.raw`\bchốt\s*đơn\b`,
    String.raw`\bđặt\s*giúp\b`,
    String.raw`\bmua\s*giúp\b`,
    String.raw`\bmuốn\s+đặt\b`,
    String.raw`\bmuốn\s+mua\b`,
    String.raw`\bcho\s+(?:mình|em|anh|chị|tôi)\s+(?:đặt|mua|lấy)\b`,
    String.raw`\blấy\s*hàng\b`,
    String.raw`\bthanh\s+toán\s+luôn\b`,
    String.raw`\bgửi\s+đơn\b`,
    // English — «order» trần dễ dính «order DH309»; chỉ cụm chốt mua.
    String.raw`\bplace\s+an?\s+order\b`,
    String.raw`\bcheckout\b`,
    String.raw`\bbuy\s+now\b`,
    String.raw`\bwant\s+to\s+(?:buy|order|purchase)\b`,
  ].join('|'),
  'i'
)

/**
 * Khách gửi số điện thoại (đặc biệt tin chỉ có SĐT) thường là tín hiệu chốt đơn.
 * Hỗ trợ định dạng phổ biến VN: 09xxxxxxxx, +84xxxxxxxxx, 84xxxxxxxxx, có thể có dấu cách/chấm/gạch.
 */
const PHONE_CANDIDATE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/g

/**
 * Cụm chốt nhanh thường gặp ở shop thời trang:
 * - "lấy 2 cái size M"
 * - "chốt 1 bộ"
 * - "mình đặt mẫu này"
 */
const QUICK_FASHION_CHECKOUT_RE = new RegExp(
  [
    String.raw`\b(?:lấy|lay)\s*\d+\s*(?:cái|ao|mẫu|mau|bộ|bo|set|sp|sản\s*phẩm)\b`,
    String.raw`\b(?:chốt|chot)\s*\d+\s*(?:cái|mẫu|mau|bộ|bo|set|đơn|don)\b`,
    String.raw`\b(?:mình|minh|em|anh|chị|chi|tôi|toi)\s+(?:đặt|dat|mua|lấy|lay|chốt|chot)\s+(?:mẫu|mau|cái|bộ|bo|set|sp)\s*(?:này|nay|kia|đó|do)?\b`,
  ].join('|'),
  'i'
)

function looksLikeCheckoutPhoneSignal(message: string): boolean {
  const candidates = message.match(PHONE_CANDIDATE_RE) ?? []
  let hasVnMobile = false
  for (const candidate of candidates) {
    const digitsOnly = candidate.replace(/\D+/g, '')
    // 84xxxxxxxxx -> đổi về 0xxxxxxxxx để chuẩn cùng định dạng nội địa.
    const localDigits = digitsOnly.startsWith('84') && digitsOnly.length === 11
      ? `0${digitsOnly.slice(2)}`
      : digitsOnly
    // Mobile VN hiện tại: 10 số, bắt đầu bằng 03/05/07/08/09.
    if (/^0(?:3|5|7|8|9)\d{8}$/.test(localDigits)) {
      hasVnMobile = true
      break
    }
  }
  if (!hasVnMobile) return false
  // SĐT trần / «SĐT của mình» thường là tra đơn, không phải chốt mua. Chỉ khi kèm động từ mua/đặt.
  return /\b(?:đặt|dat|mua|chốt|chot|order|checkout|buy)\b/i.test(message)
}

/** «Mua/lấy mẫu trong ảnh / hình này» — khách gửi ảnh kèm chú thích. */
function looksLikeBuyingModelInPhotoPhrase(message: string): boolean {
  if (!message) return false
  const hasCheckoutVerb = /\b(?:lấy|lay|đặt|dat|chốt|chot|mua|muốn|order|buy)\b/i.test(message)
  if (!hasCheckoutVerb) return false
  return /\b(?:trong\s*(?:ảnh|hình)|ảnh\s*(?:này|gửi)|hình\s*(?:này|gửi)|theo\s*ảnh|như\s*ảnh)\b/i.test(
    message
  )
}

function hasAfterSalesAlreadySentPhrase(message: string): boolean {
  const re = /(?:đã|đa|da)\s*(?:gửi|gui)(?:\s+([^\s,.!?]+(?:\s+[^\s,.!?]+)?))?/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(message))) {
    const after = (match[1] ?? '').trim().toLowerCase()
    if (
      /^(?:ảnh|anh|hình|hinh|mẫu|mau|sp|sản\s*phẩm|san\s*pham|link|tin|zalo|số|so|sđt|sdt|chiều\s*cao|chieu\s*cao|cân\s*nặng|can\s*nang|lời\s*mời|loi\s*moi)\b/i.test(
        after
      )
    ) {
      continue
    }
    return true
  }
  return false
}

/** Câu hỏi / phàn nàn không thể bấm đặt / hỏi giá / hỏi còn không → không chặn bằng tin mẫu «bấm Mua». */
const NOT_DIRECT_CHECKOUT_QUESTION_RE = new RegExp(
  [
    String.raw`giá\s*(?:sản\s*phẩm|sp|mẫu|mau|áo|ao|quần|quan|giày|giay|dép|dep|túi|tui|ví|vi|này|nay|bao\s*nhiêu|bao\s*nhieu|ntn|như\s*thế\s*nào|thế\s*nào|the\s*nao|sao|nhiêu|nhieu|bn)\b`,
    String.raw`\bbao\s*nhiêu\s*(?:tiền|tien|ạ|a|\?)`,
    String.raw`(?:không|ko|k|khong)\s*(?:thao\s*tác|thao\s*tac|bấm|bam|nhấn|nhan|ấn|an|đặt|dat|mua|chọn|chon|hiện|hien|vào|vao)\s*(?:được|duoc|dc)\b`,
    String.raw`(?:bấm|bam|nhấn|nhan|gửi|gui).{0,28}(?:ở\s*đâu|o\s*dau|cách\s*nào|cach\s*nao|như\s*thế\s*nào|the\s*nao)`,
    String.raw`(?:nếu|neu)\s*còn\b`,
    String.raw`còn\s*(?:hàng|hang|size|sz|màu|mau|không|ko|khong)\b`,
  ].join('|'),
  'i'
)

const BUYING_FOR_RECIPIENT_CONTEXT_RE =
  /\bmua\s+(?:cho|tặng|tang)\s+(?:con|bé|be|bố|bo|ba|mẹ|me|chồng|chong|vợ|vo|anh|chị|chi|em|ông|ong|bà|ba|bạn|ban|người\s*nhà|nguoi\s*nha)\b/i

/** Khách trả lời mục đích sử dụng trong lượt tư vấn («mua túi này để đi tiệc, đi chơi, đựng điện thoại...») — không phải lệnh chốt mua ngay. */
const BUYING_PURPOSE_DESCRIPTION_RE =
  /(?:^|[\s,.;:!?("'“‘])mua(?:[\s,.;:!?]|$).{0,36}(?:^|[\s,.;:!?])(?:để|de)\s*(?:đi|di|mặc|mac|đựng|dung|dùng|mang|đeo|deo|phối|phoi)(?=$|[\s,.;:!?)"'”’])/iu

function looksLikeFashionCheckoutPhrase(message: string): boolean {
  if (!message) return false
  if (QUICK_FASHION_CHECKOUT_RE.test(message)) return true
  if (looksLikeBuyingModelInPhotoPhrase(message)) return true
  // Câu hỏi mở (dấu «?») hoặc mô tả mua cho người thân / mục đích dùng không phải lệnh chốt mua ngay.
  if (/[?？]/.test(message)) return false
  if (BUYING_FOR_RECIPIENT_CONTEXT_RE.test(message)) return false
  if (BUYING_PURPOSE_DESCRIPTION_RE.test(message)) return false
  // Mẫu tự do: có động từ mua/chốt + đồng thời có số lượng thực sự hoặc size/mẫu cụ thể.
  const hasCheckoutVerb = /\b(?:lấy|lay|đặt|dat|chốt|chot|mua|order)\b/i.test(message)
  if (!hasCheckoutVerb) return false
  const hasQuantity =
    /(?:^|[\s,.;:!?("'“‘])[1-9]\d{0,1}\s*(?:cái|cai|chiếc|chiec|đôi|doi|bộ|bo|set|mẫu|mau|sp|sản\s*phẩm|san\s*pham|áo|ao|quần|quan|váy|vay|đầm|dam|túi|tui|ví|vi|giày|giay|dép|dep)(?=$|[\s,.;:!?)"'”’])/i.test(
      message
    )
  const hasVariantSignal =
    /(?:^|[\s,.;:!?("'“‘])(?:size|sz|mẫu|mau|cái|cai|đôi|doi|bộ|bo|set|sp|sản\s*phẩm|san\s*pham)(?=$|[\s,.;:!?)"'”’])/i.test(
      message
    )
  const hasDeixis = /\b(?:này|nay|kia|đó|do)\b/i.test(message)
  return hasQuantity || hasVariantSignal || hasDeixis
}

export function inboundTextLooksLikeAfterSalesNotCheckout(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg) return false
  if (AFTER_SALES_NOT_CHECKOUT_RE.test(msg)) return true
  return hasAfterSalesAlreadySentPhrase(msg)
}

/**
 * Hỏi chính sách hoàn / hủy / không ưng — **không** phải «đơn đi đâu».
 * Tách khỏi regex hậu mãi rộng (`cọc…ko` từng khớp «cọc rồi khi nhận hàng ko ưng»).
 */
const POLICY_REFUND_OR_CANCEL_RE = new RegExp(
  [
    String.raw`hoàn\s*(?:lại\s*)?(?:tiền|cọc|coc)`,
    String.raw`hoan\s*(?:lai\s*)?(?:tien|coc)`,
    String.raw`refund`,
    String.raw`hủy.{0,40}(?:đơn|don|hàng|hang|cọc|coc|hoàn|hoan)`,
    String.raw`\bhủy\b`,
    String.raw`huy.{0,40}(?:don|hang|coc|hoan)`,
    String.raw`(?:không|ko|khong)\s*ưng`,
    String.raw`(?:không|ko|khong)\s*đúng\s*ý`,
    String.raw`(?:không|ko|khong)\s*dung\s*y`,
    String.raw`đổi\s*trả`,
    String.raw`doi\s*tra`,
    String.raw`cancel.{0,20}(?:order|refund)`,
  ].join('|'),
  'i'
)

/**
 * «trả hàng» / «tra hang», trừ cụm «kiểm tra hàng».
 * Không dùng lookbehind: Safari iOS 15 và 16.0–16.3 ném
 * `Invalid regular expression: invalid group specifier name` ngay lúc nạp module,
 * trắng trang shop vì widget chat import file này.
 */
function hasReturnGoodsPhraseOutsideOrderCheck(message: string): boolean {
  const re = /trả\s*hàng|tra\s*hang/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(message))) {
    const before = message.slice(Math.max(0, match.index - 8), match.index)
    if (/(?:kiểm|kiem)\s$/i.test(before)) continue
    return true
  }
  return false
}

/** Câu hỏi tình trạng / tracking rõ — vẫn đi nhánh tra cứu. */
const EXPLICIT_ORDER_TRACK_RE = new RegExp(
  [
    String.raw`gửi\s*chưa`,
    String.raw`gui\s*chua`,
    String.raw`gửit\s*(?:đến|den|tới|toi)`,
    String.raw`đến\s*đâu`,
    String.raw`den\s*dau`,
    String.raw`tới\s*đâu`,
    String.raw`toi\s*dau`,
    String.raw`tình\s*trạng\s*(?:đơn|don)`,
    String.raw`tinh\s*trang\s*don`,
    String.raw`kiểm\s*tra.{0,48}(?:đơn|don|sđt|sdt)`,
    String.raw`kiem\s*tra.{0,48}(?:don|sdt)`,
    String.raw`theo\s*dõi`,
    String.raw`theo\s*doi`,
    String.raw`tra\s*cứu`,
    String.raw`tra\s*cuu`,
    String.raw`mã\s*vận`,
    String.raw`ma\s*van`,
    String.raw`where\s+is\s+my\s+order`,
    String.raw`track(?:ing)?\s+(?:my\s+)?order`,
    String.raw`chưa\s*nhận`,
    String.raw`chua\s*nhan`,
    String.raw`chưa\s*giao`,
    String.raw`chua\s*giao`,
    String.raw`không\s*giao`,
    String.raw`ko\s*giao`,
    String.raw`check\s*(?:giúp|đơn|don|order|sđt|sdt)`,
  ].join('|'),
  'i'
)

export function inboundTextLooksLikePolicyRefundOrCancelAsk(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg) return false
  if (POLICY_REFUND_OR_CANCEL_RE.test(msg)) return true
  return hasReturnGoodsPhraseOutsideOrderCheck(msg)
}

/**
 * Hỏi **có phải cọc không** — chính sách shop, không phải «đã cọc / xác nhận CK».
 * Không hỏi mã DH.
 */
const DEPOSIT_POLICY_ASK_RE = new RegExp(
  [
    String.raw`(?:có|phải|cần|can)\s+.{0,40}(?:đặt\s*)?cọc`,
    String.raw`(?:co|phai|can)\s+.{0,40}(?:dat\s*)?coc`,
    String.raw`(?:đặt\s*)?cọc.{0,24}(?:không|ko|nhỉ|à|hả|hong)`,
    String.raw`(?:dat\s*)?coc.{0,24}(?:khong|ko|nhi)`,
    String.raw`mua.{0,20}cọc`,
    String.raw`mua.{0,20}coc`,
    String.raw`need.{0,16}deposit`,
    String.raw`deposit.{0,16}(?:required|needed|\?)`,
  ].join('|'),
  'i'
)

const DEPOSIT_CONFIRM_EXCLUDE_RE =
  /(?:xác\s*nhận|xac\s*nhan).{0,24}(?:cọc|coc)|đã\s*(?:gửi|goi|gởi|gui).{0,24}(?:cọc|coc)|(?:đã|da|em)\s*(?:đặt\s*)?cọc|dat\s*coc|đã\s*cọc|em\s*đã\s*cọc/i

export function inboundTextLooksLikeDepositPolicyAsk(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg) return false
  if (DEPOSIT_CONFIRM_EXCLUDE_RE.test(msg)) return false
  return DEPOSIT_POLICY_ASK_RE.test(msg)
}

/**
 * Hỏi thời gian giao **chung** (sau khi shop gửi / ship bao lâu) — không kèm mã DH / tra cứu đơn.
 */
const LEAD_TIME_POLICY_ASK_RE = new RegExp(
  [
    String.raw`bao\s*lâu.{0,32}(?:nhận|ship|giao|hàng)`,
    String.raw`bao\s*lau.{0,32}(?:nhan|ship|giao|hang)`,
    String.raw`(?:ship|giao\s*hàng|giao\s*hang).{0,20}bao\s*lâu`,
    String.raw`(?:mấy|may)\s*ngày.{0,20}(?:nhận|giao|ship|hàng)`,
    String.raw`sau\s*khi.{0,40}(?:gửi|gui|ship).{0,32}bao\s*lâu`,
    String.raw`cỡ\s*bao\s*lâu`,
    String.raw`co\s*bao\s*lau`,
    String.raw`khi\s*nào.{0,20}(?:nhận|giao|ship)`,
    String.raw`khi\s*nao.{0,20}(?:nhan|giao)`,
    String.raw`(?:ngày|ngay|mùng|mung)\s*\d{1,2}(?:\s*\/\s*\d{1,2})?\s*(?:có\s*hàng|co\s*hang|kịp|kip|về\s*kịp|ve\s*kip|nhận\s*được|nhan\s*duoc|được\s*không|duoc\s*khong|được\s*ko|dc\s*k)`,
    String.raw`(?:về|ve|giao|ship|nhận|nhan)\s*(?:kịp|kip|trước|truoc)\s*(?:ngày|ngay|noel|tết|tet|lễ|le|\d{1,2}\b)`,
    String.raw`how\s+long.{0,24}(?:ship|deliver|receive|arrive)`,
  ].join('|'),
  'i'
)

const ORDER_CODE_IN_TEXT_RE = /(?:\b(?:dh|đh|dc|đc)\s*[-_]?\s*\d{2,}\b|#\s*(?:dh|đh)\s*\d+)/i

export function inboundTextLooksLikeLeadTimePolicyAsk(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg) return false
  if (ORDER_CODE_IN_TEXT_RE.test(msg)) return false
  if (inboundTextLooksLikeExplicitOrderTrackAsk(msg)) return false
  if (inboundTextLooksLikeBareShippingId(msg)) return false
  return LEAD_TIME_POLICY_ASK_RE.test(msg)
}

const PAYMENT_METHOD_POLICY_ASK_RE = new RegExp(
  [
    String.raw`(?:cod|chuyển\s*khoản|chuyen\s*khoan).{0,24}(?:hay|hoặc|hoac|không|ko)`,
    String.raw`trả.{0,16}(?:khi\s*nhận|luc\s*nhan|khi\s*nhan)`,
    String.raw`thanh\s*toán.{0,24}(?:khi\s*nhận|khi\s*nhan|cod)`,
    String.raw`pay\s+on\s+delivery`,
  ].join('|'),
  'i'
)

export function inboundTextLooksLikePaymentMethodPolicyAsk(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg) return false
  return PAYMENT_METHOD_POLICY_ASK_RE.test(msg)
}

const SIZE_EXCHANGE_POLICY_ASK_RE = new RegExp(
  [
    String.raw`(?:có|co)\s*(?:hỗ\s*trợ|ho\s*tro|được|duoc|dc|cho)?\s*(?:đổi|doi)\s*(?:size|sz)\b`,
    String.raw`(?:không|ko|k|khong)\s*(?:vừa|vua).{0,28}(?:đổi|doi)\s*(?:size|sz)\b`,
    String.raw`(?:chính\s*sách|chinh\s*sach).{0,20}(?:đổi|doi)\s*(?:size|sz)\b`,
    String.raw`(?:đổi|doi)\s*(?:size|sz).{0,16}(?:không|ko|khong|được\s*không|duoc\s*khong|dc\s*ko)\b`,
  ].join('|'),
  'i'
)

const SIZE_EXCHANGE_EXISTING_ORDER_EXCLUDE_RE = new RegExp(
  [
    String.raw`(?:đã|da)\s*(?:mua|đặt|dat|nhận|nhan|cọc|coc)\b`,
    String.raw`nhận\s*hàng\s*(?:rồi|roi|bị|bi|không|ko|nhưng|nhung)`,
    String.raw`(?:đơn|don)\s*(?:hàng|hang|của|cua|em|mình|minh|anh|chị|chi|tôi|toi)`,
    String.raw`(?:mặc|mac|đi|di|mang)\s*(?:bị|bi)\s*(?:chật|chat|rộng|rong|kích|kich)`,
    String.raw`(?:đổi|doi)\s*(?:size|sz)?\s*(?:sang|lên|len|xuống|xuong|qua)\s*(?:size|sz|[sml]|\d)`,
  ].join('|'),
  'i'
)

/** Hỏi trước khi mua: «có hỗ trợ đổi size không», «không vừa có được đổi size ko» — chính sách, không đòi mã đơn. */
export function inboundTextLooksLikeSizeExchangePolicyAsk(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg) return false
  if (ORDER_CODE_IN_TEXT_RE.test(msg)) return false
  if (inboundTextLooksLikeExplicitOrderTrackAsk(msg)) return false
  if (SIZE_EXCHANGE_EXISTING_ORDER_EXCLUDE_RE.test(msg)) return false
  return SIZE_EXCHANGE_POLICY_ASK_RE.test(msg)
}

/** «Có được kiểm tra trong lúc nhận hàng ko» — hỏi quyền xem hàng trước khi trả tiền, không phải tra đơn. */
const INSPECT_ON_RECEIPT_POLICY_ASK_RE =
  /(?:được|duoc|dc|cho)\s*(?:kiểm|kiem|xem|thử|thu|mở|đồng\s*kiểm)(?!.{0,40}(?:đơn|sđt|sdt)).{0,40}(?:nhận|nhan)\s*(?:hàng|hang)|(?:nhận|nhan)\s*(?:hàng|hang).{0,16}(?:được|duoc|dc)\s*(?:kiểm|kiem|xem|thử|mở)/i

export function inboundTextLooksLikeInspectOnReceiptPolicyAsk(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg || ORDER_CODE_IN_TEXT_RE.test(msg)) return false
  return INSPECT_ON_RECEIPT_POLICY_ASK_RE.test(msg)
}

/**
 * Hỏi chính sách shop (cọc / giao / đổi trả / đổi size trước mua / COD) — LLM `policy_or_order_support`.
 * **Không** phải tra cứu một đơn (không hỏi DH/SĐT).
 */
export function inboundTextLooksLikeShopPolicyAsk(raw: string): boolean {
  if (inboundTextLooksLikePolicyRefundOrCancelAsk(raw)) return true
  if (inboundTextLooksLikeDepositPolicyAsk(raw)) return true
  if (inboundTextLooksLikeLeadTimePolicyAsk(raw)) return true
  if (inboundTextLooksLikePaymentMethodPolicyAsk(raw)) return true
  if (inboundTextLooksLikeSizeExchangePolicyAsk(raw)) return true
  if (inboundTextLooksLikeInspectOnReceiptPolicyAsk(raw)) return true
  return false
}

export function inboundTextLooksLikeExplicitOrderTrackAsk(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg) return false
  return EXPLICIT_ORDER_TRACK_RE.test(msg)
}

/** Tin gần như chỉ mã DH / mã đơn shop (vd. GUDOVN263, SEVQR GUDOVN263) / vận đơn / SĐT — vẫn tra cứu. */
export function inboundTextLooksLikeBareShippingId(raw: string): boolean {
  const t = normalizeCustomerMessageForInventorySearch(raw).trim()
  if (!t || t.length > 48) return false
  if (
    /^(?:(?:mã|ma)\s*)?(?:(?:đơn|don)\s*)?(?:là|la)?\s*(?:dh|đh|dc|đc)\s*[-_]?\s*\d{2,}\s*[.!?]*$/i.test(t)
  ) {
    return true
  }
  const strippedOrderPrefix = t
    .replace(/^(?:(?:mã|ma)\s*)?(?:(?:đơn|don)(?:\s*hàng|\s*hang)?\s*)?(?:(?:là|la|:)\s*)?/i, '')
    .replace(/[.!?]+$/g, '')
    .trim()
  if (strippedOrderPrefix && isSequentialShopOrderCode(strippedOrderPrefix)) {
    return true
  }
  if (/^(?:(?:mã|ma)\s*(?:vận|van)?\s*(?:đơn|don)?\s*)?[a-z]{2}\d{8,}vn\s*[.!?]*$/i.test(t)) {
    return true
  }
  if (/^ho\d{6,}\s*[.!?]*$/i.test(t)) return true
  const digits = t.replace(/\D+/g, '')
  const local = digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits
  if (!/^0(?:3|5|7|8|9)\d{8}$/.test(local)) return false
  /** SĐT kèm nhãn chỉ là tra đơn khi cùng câu hỏi đơn. SĐT trần lúc chốt mua không phải mã vận đơn. */
  if (!/sđt|sdt|đt|điện\s*thoại|dien\s*thoai|phone/i.test(t)) return false
  return /đơn|don|kiểm\s*tra|kiem\s*tra|ở\s*đâu|o\s*dau|tới\s*đâu|toi\s*dau|gửi\s*chưa|gui\s*chua|tracking|vận\s*đơn|van\s*don/i.test(
    t
  )
}

/**
 * Hỏi tình trạng hàng/đơn — kể cả chưa nêu mã DH (dùng SĐT tin này hoặc tin trước).
 * Không gồm hỏi chính sách cọc/giao/hoàn/hủy (đi job `policy_or_order_support`).
 */
export function inboundTextLooksLikeOrderStatusAsk(raw: string): boolean {
  if (inboundTextLooksLikeBareShippingId(raw)) return true
  if (
    inboundTextLooksLikeShopPolicyAsk(raw) &&
    !inboundTextLooksLikeExplicitOrderTrackAsk(raw)
  ) {
    return false
  }
  return inboundTextLooksLikeAfterSalesNotCheckout(raw)
}

export function inboundTextLooksLikePurchasePickListIntent(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg || msg.length > 2000) return false
  if (inboundTextLooksLikeAfterSalesNotCheckout(msg)) return false
  if (NOT_DIRECT_CHECKOUT_QUESTION_RE.test(msg)) return false
  return PURCHASE_PICK_LIST_INTENT_RE.test(msg)
    || looksLikeCheckoutPhoneSignal(msg)
    || looksLikeFashionCheckoutPhrase(msg)
}

const CURRENT_PAGE_PRODUCT_DEICTIC_RE = new RegExp(
  [
    String.raw`(?:^|[\s,.;:!?("'“‘])(?:mẫu|mau|sản\s*phẩm|san\s*pham|sp|giày|giay|dày|day|dép|dep|túi|tui|ví|vi|áo|ao|quần|quan|váy|vay|đầm|dam|đôi|doi|chiếc|chiec|cái|cai|bộ|bo|set|em|con)\s*(?:này|nay)(?=$|[\s,.;:!?)"'”’])`,
  ].join('|'),
  'i'
)

const CURRENT_PAGE_PRODUCT_EXCLUDE_RE = new RegExp(
  [
    String.raw`(?:mẫu|mau|loại|loai|kiểu|kieu)\s*khác`,
    String.raw`tương\s*tự|tuong\s*tu|gần\s*giống|gan\s*giong`,
    String.raw`(?:đơn|don)\s*(?:hàng|hang|của|cua)|mã\s*đơn|ma\s*don|vận\s*đơn|van\s*don`,
    String.raw`(?:đã|da)\s*(?:mua|đặt|dat|cọc|coc|nhận|nhan)`,
  ].join('|'),
  'i'
)

/**
 * Khách mở chat trên trang SP (có chip `ctx_sku`) nhưng gõ thẳng câu hỏi về «mẫu này / giày này / túi này...»
 * mà không bấm chip — tự đính kèm ngữ cảnh SP trang đang xem; không đính kèm khi khách tìm mẫu khác hay tra đơn.
 */
export function inboundTextRefersToCurrentPageProduct(raw: string): boolean {
  const msg = normalizeCustomerMessageForInventorySearch(raw)
  if (!msg || msg.length > 600) return false
  if (CURRENT_PAGE_PRODUCT_EXCLUDE_RE.test(msg)) return false
  if (inboundTextLooksLikeOrderStatusAsk(msg)) return false
  return CURRENT_PAGE_PRODUCT_DEICTIC_RE.test(msg)
}

const COMBINATION_LOCK_RE = /khóa\s*số|khoa\s*so|password\s*lock|combination\s*lock/i

export function customerRequiresCombinationLock(text: string): boolean {
  return COMBINATION_LOCK_RE.test(String(text ?? ''))
}

export function inventoryTextHasCombinationLock(text: string): boolean {
  return COMBINATION_LOCK_RE.test(String(text ?? ''))
}

function customerBlobHasOrderDigits(blob: string, digits: string): boolean {
  if (!digits) return false
  const norm = blob.toUpperCase().replace(/Đ/g, 'D')
  return new RegExp(`(?:\\bDH\\s*[-_]?|\\b)${digits}\\b`, 'i').test(norm)
}

/**
 * Tách câu theo dấu câu kết thúc (`.`, `!`, `?` đứng trước khoảng trắng hoặc cuối dòng).
 * Không dùng lookbehind (tương thích Safari iOS 15–16) và không cắt ngang số tiền (`100.000đ`, `3.000.000đ`)
 * hay tên miền (`188.COM.VN`, `Gudo.vn`).
 */
function splitLineIntoSentencesPreserveDots(line: string): string[] {
  const s = line.trim()
  if (!s) return []
  const out: string[] = []
  let start = 0
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    if (ch !== '.' && ch !== '!' && ch !== '?') continue
    let end = i + 1
    while (end < s.length && (s[end] === '.' || s[end] === '!' || s[end] === '?')) {
      end += 1
    }
    const next = end < s.length ? s[end] : ''
    if (!next || /\s/.test(next)) {
      const chunk = s.slice(start, end).trim()
      if (chunk) out.push(chunk)
      start = end
      while (start < s.length && /\s/.test(s[start])) start += 1
      i = start - 1
    } else {
      i = end - 1
    }
  }
  if (start < s.length) {
    const tail = s.slice(start).trim()
    if (tail) out.push(tail)
  }
  return out
}

/** Bỏ câu chính sách tự bịa mã đơn hoặc nói đã ghi nhận đổi size. */
export function sanitizePolicyReplyFacts(message: string, allowedBlob: string): string {
  const raw = String(message ?? '').trim()
  if (!raw) return message
  const lines = raw.split(/\r?\n/)
  const keptLines: string[] = []
  for (const line of lines) {
    if (!line.trim()) {
      keptLines.push('')
      continue
    }
    const parts = splitLineIntoSentencesPreserveDots(line)
    const kept = parts.filter((part) => {
      if (/\b(?:em|mình|minh|shop)\s*(?:đã\s*)?ghi\s*nhận\b/i.test(part) && /đổi\s*size|doi\s*size/i.test(part)) {
        return false
      }
      const codes = [...part.matchAll(/\b(?:DH|ĐH)\s*[-_]?\s*(\d{3,})\b/giu)]
      if (!codes.length) return true
      return codes.every((code) => customerBlobHasOrderDigits(allowedBlob, code[1] ?? ''))
    })
    const joined = kept.join(' ').replace(/[ ]{2,}/g, ' ').trim()
    if (joined) keptLines.push(joined)
  }
  const next = keptLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (next) return next
  return 'Em chưa thấy mã đơn trong tin nhắn để xác nhận size hay tình trạng. Mình gửi mã đơn giúp em.'
}
