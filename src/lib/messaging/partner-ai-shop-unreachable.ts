import { customerAddressWord, recentCustomerLines } from '@/lib/messaging/partner-ai-order-request'
import { extractCustomerVnMobiles } from '@/lib/messaging/partner-ai-phone-lead'

/**
 * Khách gọi số shop không được, nhắn Zalo không ai trả lời: xin lỗi, báo quản trị qua email,
 * xin số của khách để nhân viên gọi lại. Không đọc lại đúng số khách vừa nói là không liên lạc được.
 */

const WITHIN_MS = 24 * 3_600_000
const NO = '(?:không|khong|ko|kg|k|chẳng|chả|hông|chưa)'
const CONTACT = '(?:gọi|goi|điện|đt|alo|liên\\s*hệ|liên\\s*lạc|lien\\s*lac|lien\\s*he|nhắn(?:\\s*tin)?|nhan\\s*tin|nt|kết\\s*bạn|ket\\s*ban|kb)'
const ANSWER = '(?:trả\\s*lời|tra\\s*loi|tl|rep|phản\\s*hồi|nghe(?:\\s*máy)?|bắt\\s*máy|nhấc\\s*máy|liên\\s*hệ|liên\\s*lạc|gọi)'
const word = (source: string) => new RegExp(`(?<!\\p{L})(?:${source})(?!\\p{L})`, 'iu')

const UNREACHABLE_RES = [
  /** «gọi số trên ko dc», «liên lạc số điện thoại ko đc», «điện zalo chị không được». */
  word(`${CONTACT}(?!\\p{L})[^.?!\\n]{0,40}(?<!\\p{L})${NO}\\s*(?:được|đc|dc|đươc|duoc)`),
  /** «không gọi được», «ko liên lạc được», «zalo không kết bạn được». */
  word(`${NO}\\s*(?:thể\\s*)?${CONTACT}(?:\\s+\\p{L}+){0,3}\\s*(?:được|đc|dc|đươc|duoc)`),
  /** «nhắn tin ko ai trả lời», «đã nhắn nhưng ko aiu trả lời». */
  word(`${NO}\\s*(?:ai\\p{L}?|thấy(?:\\s*(?:ai|shop))?|có\\s*ai)\\s*${ANSWER}\\p{L}?`),
  word(`${CONTACT}(?!\\p{L})[^.?!\\n]{0,30}(?<!\\p{L})${NO}\\s*(?:thấy\\s*)?(?:trả\\s*lời|tra\\s*loi|tl|rep|nghe\\s*máy|bắt\\s*máy)`),
  word(`${NO}\\s*(?:nghe|bắt|nhấc)\\s*máy|thuê\\s*bao`),
]
/** Chuyện khác: đăng nhập, mã xác nhận, đặt trên web, hoặc mới chỉ hỏi, mới giả định. */
const OTHER_RE =
  /(?<!\p{L})(?:đăng\s*(?:nhập|ký)|otp|mã\s*(?:xác|đăng)|email|gmail|nếu|neu|khi\s*nào|bấm|nhập|(?:đặt|mua)\s*(?:hàng\s*)?(?:không|ko|k)\s*(?:được|đc|dc)|thành\s*công|đừng|không\s*cần|ko\s*cần)(?!\p{L})/iu

export function inboundTextSaysShopUnreachable(raw: string): boolean {
  const text = String(raw ?? '').normalize('NFC').trim()
  if (!text || text.length > 300 || OTHER_RE.test(text)) return false
  return UNREACHABLE_RES.some((re) => re.test(text))
}

type ThreadLine = { direction: string; body: string; created_at: string; raw_payload?: unknown }

function mark(line: ThreadLine, key: string): boolean {
  const raw = line.raw_payload
  return Boolean(raw && typeof raw === 'object' && !Array.isArray(raw) && (raw as Record<string, unknown>)[key] === true)
}

/** Trong 24 giờ khách đã báo không liên lạc được: mọi câu sau không mời gọi số đó nữa. */
export function shopReportedUnreachable(lines: ThreadLine[], now = Date.now()): boolean {
  return lines.some((line) => mark(line, 'shop_unreachable') && now - Date.parse(line.created_at) < WITHIN_MS)
}

export type ShopUnreachablePlan = {
  phones: string[]
  orderCode: string | null
  /** Đã biết khách cần gì từ các tin trước. */
  needKnown: boolean
  /** Tin này chỉ là khách gửi số ngay sau câu xin lỗi của shop. */
  phoneReply: boolean
  /** Đã báo từ trước: khách nhắc lại, hoặc cần thêm việc phải có nhân viên. */
  again: 'complaint' | 'request' | null
}

export function planShopUnreachable(input: {
  text: string
  /** Các tin trước tin này, cũ trước mới sau. */
  prior: ThreadLine[]
  /** Tin có dãy số của cả cuộc chat, mới trước cũ sau. */
  inboundWithDigits: string[]
  shopDial: string | null
  orderCode: string | null
  /** Tin này là việc phải có nhân viên. Chỉ tính khi khách đã báo không liên lạc được. */
  needsStaff?: boolean
  now?: number
}): ShopUnreachablePlan | null {
  const now = input.now ?? Date.now()
  const phonesIn = (body: string) => extractCustomerVnMobiles(body).filter((phone) => phone !== input.shopDial)
  const saidNow = phonesIn(input.text)
  const says = inboundTextSaysShopUnreachable(input.text)
  const lastShop = [...input.prior].reverse().find((line) => line.direction === 'outbound')
  const phoneReply =
    !says &&
    saidNow.length > 0 &&
    Boolean(lastShop && mark(lastShop, 'shop_unreachable') && now - Date.parse(lastShop.created_at) < WITHIN_MS)
  const reported = shopReportedUnreachable(input.prior, now)
  const request = !says && !phoneReply && Boolean(input.needsStaff) && reported
  if (!says && !phoneReply && !request) return null
  return {
    phones: saidNow.length ? saidNow : (input.inboundWithDigits.map(phonesIn).find((phones) => phones.length > 0) ?? []),
    orderCode: input.orderCode,
    needKnown:
      Boolean(input.orderCode) ||
      [...recentCustomerLines(input.prior, now), ...(phoneReply || request ? [input.text] : [])].some(
        (line) => !inboundTextSaysShopUnreachable(line) && line.replace(/\d+/g, ' ').trim().split(/\s+/).length >= 4
      ),
    phoneReply,
    again: request ? 'request' : says && reported ? 'complaint' : null,
  }
}

/** `emailed`: thư đã tới ít nhất một quản trị. Chưa tới thì không hứa có người gọi. */
export function buildShopUnreachableReply(input: {
  plan: ShopUnreachablePlan
  emailed: boolean
  lastShopBody: string | null
}): string {
  const { plan, emailed } = input
  const address = customerAddressWord(input.lastShopBody ?? '')
  const cap = address.charAt(0).toUpperCase() + address.slice(1)
  const phone = plan.phones[0] ?? null
  const open = plan.phoneReply
    ? `Dạ em ghi lại số ${phone} rồi ạ.`
    : plan.again === 'complaint'
      ? `Dạ em xin lỗi vì ${address} phải chờ ạ.`
      : plan.again === 'request'
        ? 'Dạ việc này cần nhân viên xem ạ.'
        : `Dạ em xin lỗi vì ${address} chưa liên lạc được với shop ạ.`
  const told = plan.again ? 'Em đã báo thêm cho nhân viên' : 'Em đã báo nhân viên'
  const need = plan.needKnown ? '' : `\n\n${cap} cần shop giúp việc gì thì nhắn luôn tại đây để nhân viên xem trước nhé.`
  if (!emailed) {
    const want = [phone ? '' : 'số điện thoại', plan.needKnown ? '' : 'việc cần shop giúp'].filter(Boolean).join(' và ')
    return want
      ? `${open} ${cap} nhắn giúp em ${want} ngay tại đây nhé.`
      : `${open} ${cap} cứ nhắn tiếp tại đây, em hỗ trợ được phần nào em trả lời luôn ạ.`
  }
  if (phone) {
    return `${open} ${told}, trong giờ hành chính shop gọi lại số ${phone} cho ${address} ạ.${need}`
  }
  if (plan.orderCode) {
    return `${open} ${told}, trong giờ hành chính shop gọi lại ${address} theo số trên đơn ${plan.orderCode} ạ.`
  }
  return `${open} ${told}. ${cap} cho em xin số điện thoại${plan.needKnown ? '' : ' và việc cần shop giúp'} để nhân viên gọi lại trong giờ hành chính nhé.`
}

export function shopUnreachablePromptNote(active: boolean): string {
  return active
    ? `\n\n[Khách vừa báo không liên lạc được với shop]
Cấm mời khách gọi hoặc nhắn Zalo số của shop, cấm đọc lại số đó. Việc cần người thật thì nói nhân viên đã được báo và sẽ liên hệ lại khách trong giờ hành chính.`
    : ''
}

/** AI vẫn đọc lại số shop thì bỏ câu đó. */
export function dropUnreachableShopDial(message: string, active: boolean, shopDial: string | null): string {
  if (!active || !shopDial) return message
  const hasDial = (text: string) => text.replace(/(?<=\d)[ .\-]+(?=\d)/g, '').includes(shopDial)
  if (!hasDial(message)) return message
  const kept = message
    .split('\n')
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+(?!\d)/u)
        .filter((sentence) => !hasDial(sentence))
        .join(' ')
        .trim()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const address = customerAddressWord(message)
  return kept || `Dạ việc này nhân viên đã được báo và sẽ liên hệ lại ${address} trong giờ hành chính ạ.`
}
