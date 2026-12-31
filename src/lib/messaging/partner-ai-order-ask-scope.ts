import { normalizeCustomerMessageForInventorySearch } from '@/lib/messaging/partner-inventory-message-normalize'

/**
 * Câu có chữ «đổi size», «đã mua», «đã gửi», «chưa nhận» nhưng không hỏi đơn đã đặt.
 * `policy`: hỏi cách bán hàng của shop. `product`: đang nói về mẫu. `null`: giữ cách hiểu cũ.
 */
export type NotOrderAsk = 'policy' | 'product' | null

const HAS_ORDER_ID_RE = /\b(?:dh|dc)\s*[-_]?\s*\d{2,}\b|(?:\+?84|\b0)(?:3|5|7|8|9)[\d .-]{7,}|\bma (?:don|van)\b|\bsevqr\b/

const SAYS_ORDERED_RE = /\b(?:da|vua|moi|lo)\s+(?:dat|mua|nhan|coc|chuyen)\b|\b(?:dat|mua|nhan|coc|ck) (?:hang )?(?:roi|r|xong)\b|\bdon (?:hang )?(?:cua|da|minh|toi)\b/

export function foldOrderText(raw: string): string {
  return normalizeCustomerMessageForInventorySearch(raw)
    .normalize('NFC')
    /** «đôi này» là đôi giày, không phải «đổi». */
    .replace(/(?<!\p{L})đôi(?!\p{L})/giu, 'cặp')
    .replace(/(?<!\p{L})sz(?!\p{L})/giu, 'size')
    .replace(/(?<!\p{L})(?:cỡ|side)(?=\s*(?:\d|xs|s|m|l|x+l|nào|gì|khác|lớn|nhỏ|này)(?!\p{L}))/giu, 'size')
    .replace(/(?<!\p{L})(đổi)\s+(?:side|cỡ)(?!\p{L})/giu, '$1 size')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const DEPOSIT_DOUBT_RES = [
  /\b(?:lua dao|lua|uy tin|tin tuong|mat tien|mat coc)\b/,
  /\b(?:tai sao|vi sao|sao|bat buoc|phai|can|co can|co phai)\b.{0,14}\bcoc\b(?!\s*(?:bao nhieu|bn|bnhieu|may))/,
  /\b(?:khong|khg|ko|kg|k|hong|hok|chua)\s+(?:muon\s+|can\s+|phai\s+|thich\s+|dam\s+)?(?:dat\s+)?coc\b/,
  /\bnhan (?:duoc )?hang (?:roi|xong|thi|moi)\b.{0,16}\b(?:tra tien|thanh toan|tra)\b/,
]

function doubtsDeposit(text: string): boolean {
  if (/\bdh\s*\d{3,}|\b(?:da|moi|vua|lo)\s+(?:dat\s+)?(?:coc|ck|chuyen|mua|dat)\b|\b(?:coc|ck|chuyen khoan|mua|dat hang|dat) (?:hang )?(?:roi|r|xong)\b/.test(text)) return false
  if (/\b(?:lien lac|tra loi|bat may|nghe may)\b/.test(text)) return false
  return DEPOSIT_DOUBT_RES.some((re) => re.test(text)) && /\b(?:coc|lua|uy tin|tin tuong|mat tien|nhan hang|nhan duoc hang)\b/.test(text)
}

/** Khách ngại đặt cọc hoặc sợ bị lừa khi chưa mua. Đã đặt, đã cọc rồi mà kêu thì để nhân viên xử lý. */
export function inboundTextDoubtsDeposit(raw: string): boolean {
  /** «lụa», «lứa» bỏ dấu cũng thành «lua». */
  const text = foldOrderText(String(raw ?? '').normalize('NFC').replace(/(?<!\p{L})(?:lụa|lúa|lứa|lửa)(?!\p{L})/giu, ' '))
  return text.length > 0 && text.length <= 400 && doubtsDeposit(text)
}

function asksShopPolicy(text: string): boolean {
  /** «làm sao xác nhận là đã cọc e ?»: hỏi cách shop xác nhận, chưa nói mình đã cọc. */
  if (/\b(?:lam sao|sao|the nao|cach nao)\b.{0,20}\b(?:xac nhan|biet)\b.{0,16}\bda (?:dat )?coc\b/.test(text)) return true
  if (SAYS_ORDERED_RE.test(text)) return false
  /** «phải cọc à», «cọc có lừa đảo không»: ngại đặt cọc, chưa có đơn nào để tra. */
  if (doubtsDeposit(text)) return true
  if (/\bdoi (?:size|hang)\b/.test(text) && /\b(?:mat phi|phi|mat tien|ton tien|van ok|ok (?:chu|khong|ko|k))\b/.test(text)) return true
  if (/\btong (?:chi phi|tien|cong|bill)\b.{0,20}\b(?:bn|bao nhieu|bnhieu|bnhiu)\b/.test(text)) return true
  if (/\bcoc (?:truoc )?(?:bn|bao nhieu|bnhieu|bnhiu|may)\b/.test(text)) return true
  /** «hàng chưa nhận mà chuyển 30% … lừa»: ngại đặt cọc. */
  return /\b(?:chua nhan|chua thay hang|chua co hang)\b.{0,30}\b(?:chuyen|coc|tra)\b/.test(text) && /\d{1,2}\s*%|\blua\b|\btruoc\b/.test(text)
}

function talksAboutProduct(text: string): boolean {
  if (/\b(?:doi|don|coc|giao|ship|bao gio|khi nao)\b/.test(text)) return false
  /** «chiều cao cân nặng đã gửi thì là size M», «mẫu đã gửi cho em». */
  if (/\b(?:chieu cao|can nang|so do|mau|anh|hinh)\b.{0,20}\b(?:da|vua) gui\b/.test(text)) return true
  /** «áo đen tôi đã mua là size L», «chọn L như áo đen đã mua». */
  if (/\bda mua\b/.test(text) && /\b(?:size|chon|mac|xs|s|m|l|x+l)\b/.test(text) && !/\b(?:chat|rong|nham|loi)\b/.test(text)) return true
  /** «đã đặt … nhưng sợ không vừa laptop»: hỏi mẫu có vừa không. */
  return /\bda dat\b.{0,40}\bso (?:khong|khg|ko|k|kg|hong) vua\b/.test(text)
}

export function classifyNotOrderAsk(raw: string): NotOrderAsk {
  const text = foldOrderText(raw)
  if (!text || text.length > 260 || HAS_ORDER_ID_RE.test(text)) return null
  if (asksShopPolicy(text)) return 'policy'
  return talksAboutProduct(text) ? 'product' : null
}
