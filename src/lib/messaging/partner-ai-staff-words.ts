import type { Json } from '@/types/database.types'

/**
 * Nhân viên đã nói với khách ngày gửi, size hay giá thì mọi câu sau của AI phải theo,
 * kể cả câu tra đơn soạn sẵn và số máy tự tính.
 */
export type StaffSaid = { quote: string; when: string }
export type StaffWords = {
  shipping: StaffSaid | null
  /** `advises`: chọn size cho khách. «Size S bé nhất» chỉ là thông tin, máy vẫn tính size. */
  size: (StaffSaid & { advises: boolean }) | null
  /** `amount`: giá của mẫu khi câu chỉ có một số tiền. */
  price: (StaffSaid & { amount: number | null }) | null
}

export type StaffTalkLine = {
  direction: string
  body: string
  created_at: string
  raw_payload: Json | null
  sender_admin_id: string | null
}

const SHIPPING_FRESH_MS = 7 * 86_400_000
const PRODUCT_FRESH_MS = 14 * 86_400_000

const SEND_RE = /(?<!\p{L})(?:gửi|giao|ship|phát|nhận\s+(?:được|hàng)|về\s+(?:tới|đến|kho|việt|vn)|tới\s+nơi)(?!\p{L})/iu
const TIME_RE =
  /(?<!\p{L})(?:hôm\s*nay|ngày\s*mai|mai|mốt|chiều\s*nay|tối\s*nay|sáng\s*mai|cuối\s*tuần|tuần\s*(?:này|sau|tới)|thứ\s*(?:\d|hai|ba|tư|năm|sáu|bảy)|chủ\s*nhật|(?:\d{1,2}|mấy|vài|hai|ba|bốn|năm)\s*(?:[-–]\s*\d{1,2}\s*)?(?:ngày|hôm|tuần)|ngày\s*\d{1,2})(?!\p{L})|(?<!\d)\d{1,2}\/\d{1,2}(?!\d)/iu
/** Nhờ khách gửi lại hàng, xin ảnh, xin số: không phải lịch giao. */
const NOT_SHIPPING_RE = /địa\s*chỉ|gửi\s+(?:hàng\s+)?(?:về|lại|trả)|đổi\s*trả|gửi\s+(?:giúp\s+|cho\s+)?(?:em|shop|bên\s+em)|(?:gửi|cho)\s+(?:em\s+)?(?:ảnh|hình|bảng|mã|số|link)/iu
const SIZE_RE = /(?<!\p{L})(?:size|sz|cỡ)\s*(?:số\s*)?(?:x{0,4}[sl]|m|\dxl|\d{2,3})(?![\p{L}\d])/iu
const SIZE_ADVICE_RE = /(?<!\p{L})(?:mặc|lấy|chọn|vừa|đi|đặt)(?!\p{L})(?!.*(?:bé|nhỏ|lớn|to)\s*nhất)/iu
const MONEY_RE = /(?<![\d.])(\d{1,3}(?:\.\d{3}){1,2})(?![\d.])|(?<![\d.])(\d{3,4})\s*k(?!\p{L}|\d)/giu
const NOT_PRICE_RE = /cọc|chuyển\s*khoản|stk|số\s*tài\s*khoản|phí|ship\s*\d/iu
const QUESTION_RE = /\?|(?<!\p{L})(?:bao\s*nhiêu|mấy\s*(?:cân|kg)|không\s*ạ|nào)(?!\p{L})/iu

/** Bỏ biểu tượng ảnh, dấu thừa; câu viết hoa hết thì viết lại chữ thường. */
function cleanQuote(body: string): string {
  const text = String(body ?? '')
    .normalize('NFC')
    .replace(/📷|≡ƒô╖/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[\s\\]+$/u, '')
    .trim()
  const shouting = text === text.toLocaleUpperCase('vi-VN') && /\p{L}{4}/u.test(text)
  const calm = shouting ? text.toLocaleLowerCase('vi-VN') : text
  return `${calm.charAt(0).toLocaleUpperCase('vi-VN')}${calm.slice(1)}`.slice(0, 220)
}

function vnWhen(iso: string): string {
  const date = new Date(Date.parse(iso) + 7 * 3_600_000)
  return `${date.getUTCHours()}h${String(date.getUTCMinutes()).padStart(2, '0')} ngày ${date.getUTCDate()}/${date.getUTCMonth() + 1}`
}

function amountsIn(text: string): number[] {
  return [...text.matchAll(MONEY_RE)]
    .map((m) => (m[1] ? Number(m[1].replace(/\./g, '')) : Number(m[2]) * 1000))
    .filter((value) => value >= 50_000)
}

const SKU_RE = /(?<![\p{L}\d])(?!DH)([A-Z]{1,2}\d{3,5})(?![\p{L}\d])/u

/** Khách chuyển sang mẫu khác: mã trên trang, mã trong câu. Gửi ảnh thì chưa biết mẫu nào nên là `''`. */
function customerProduct(line: StaffTalkLine): string | null {
  const raw = line.raw_payload as { page_context?: { sku?: unknown }; guest_media?: unknown } | null
  const paged = typeof raw?.page_context?.sku === 'string' ? raw.page_context.sku.trim().toUpperCase() : ''
  const sku = paged || line.body.match(SKU_RE)?.[1] || ''
  return sku || (raw?.guest_media ? '' : null)
}

function isStaffLine(line: StaffTalkLine): boolean {
  return (
    line.direction === 'outbound' &&
    Boolean(line.sender_admin_id) &&
    !(line.raw_payload as { marketing_campaign_id?: unknown } | null)?.marketing_campaign_id
  )
}

/** `sku`: mẫu đang tư vấn. Lời về size và giá của mẫu khác thì bỏ. */
export function staffWordsFromChat(
  lines: StaffTalkLine[],
  sku: string | null = null,
  now = Date.now()
): StaffWords | null {
  const words: StaffWords = { shipping: null, size: null, price: null }
  let product: string | null = null
  for (const line of lines) {
    if (line.direction === 'inbound') {
      const next = customerProduct(line)
      if (next === null || next === product) continue
      product = next
      words.size = null
      words.price = null
      continue
    }
    if (!isStaffLine(line)) continue
    const age = now - Date.parse(line.created_at)
    const quote = cleanQuote(line.body)
    if (!quote || !(age < PRODUCT_FRESH_MS)) continue
    const said = { quote, when: vnWhen(line.created_at) }
    if (age < SHIPPING_FRESH_MS && SEND_RE.test(quote) && TIME_RE.test(quote) && !NOT_SHIPPING_RE.test(quote) && !quote.includes('?')) {
      words.shipping = said
    }
    if (SIZE_RE.test(quote) && !QUESTION_RE.test(quote)) words.size = { ...said, advises: SIZE_ADVICE_RE.test(quote) }
    const amounts = NOT_PRICE_RE.test(quote) ? [] : amountsIn(quote)
    if (amounts.length) words.price = { ...said, amount: amounts.length === 1 ? amounts[0] : null }
  }
  const viewed = sku?.trim().toUpperCase().split('/')[0]
  if (viewed && product && viewed !== product.split('/')[0]) {
    words.size = null
    words.price = null
  }
  return words.shipping || words.size || words.price ? words : null
}

export function staffWordsPromptNote(words: StaffWords | null): string {
  if (!words) return ''
  const rows = [
    words.shipping &&
      `- Giao hàng (${words.shipping.when}): «${words.shipping.quote}». Khách hỏi bao giờ gửi, bao giờ nhận thì nói theo đúng câu này. Cấm thay bằng khoảng ngày chung của shop hay chỉ nói đơn đang xử lý.`,
    words.size &&
      `- Size (${words.size.when}): «${words.size.quote}». ${words.size.advises ? 'Nói đúng size này, không tính lại, không xin lại chiều cao cân nặng để tư vấn size.' : 'Không nói khác câu này.'}`,
    words.price &&
      `- Giá (${words.price.when}): «${words.price.quote}». Nói đúng giá này, không lấy giá trong kho.`,
  ].filter(Boolean)
  return `\n\n[Nhân viên shop đã nói với khách — thắng dữ liệu kho, khoảng ngày giao chung và mọi câu AI cũ]\n${rows.join('\n')}`
}

const GENERIC_DAYS_RE = /\d{1,2}\s*[–〜-]\s*\d{1,2}\s*(?:ngày|hôm)/iu

/** Đơn chưa giao cho bên vận chuyển thì lời nhân viên mới hơn hệ thống. Lời nói về mã đơn khác thì không dùng. */
export function staffShippingForOrder(
  words: StaffWords | null,
  order: { orderCode: string; trackingNumber?: string | null; finished: boolean }
): StaffSaid | null {
  if (!words?.shipping || order.finished || order.trackingNumber) return null
  const codes = words.shipping.quote.toUpperCase().match(/DH\s?\d{3,}/gu) ?? []
  if (codes.length && !codes.some((code) => code.replace(/\s/g, '') === order.orderCode.toUpperCase())) return null
  return words.shipping
}

/** Bỏ «đang xử lý», «6–12 ngày», thay bằng đúng lời nhân viên. Giữ nguyên chữ trong ngoặc. */
export function sayStaffShipping(message: string, said: StaffSaid, told: { emailed?: boolean } = {}): string {
  const kept = message
    .replace(/^Dạ đơn (\S+) (?:hiện ở bước «[^»\n]*»|đang được xử lý)/u, 'Dạ về đơn $1')
    .split('\n')
    .filter((line) => !/^\s*Tình trạng:/u.test(line))
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/u)
        .filter((sentence) => !GENERIC_DAYS_RE.test(sentence))
        .join(' ')
    )
    .filter((line, index, all) => line.trim() || (index > 0 && Boolean(all[index - 1]?.trim())))
    .join('\n')
    .trim()
  if (kept.includes(said.quote)) return kept
  const line = `Nhân viên shop đã nhắn lúc ${said.when}: «${said.quote}».${told.emailed ? ' Em đã báo nhân viên kiểm tra lại đơn này ạ.' : ''}`
  return kept ? `${kept}\n${line}` : `Dạ ${line.charAt(0).toLowerCase()}${line.slice(1)}`
}

/** Câu AI tự viết về đơn mà vẫn đọc khoảng ngày chung thì sửa; câu đã theo lời nhân viên thì để nguyên. */
export function fixStaffShippingReply(message: string, words: StaffWords | null | undefined): string {
  return words?.shipping && GENERIC_DAYS_RE.test(message) && !GENERIC_DAYS_RE.test(words.shipping.quote)
    ? sayStaffShipping(message, words.shipping)
    : message
}
