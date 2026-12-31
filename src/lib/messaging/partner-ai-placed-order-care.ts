import { foldOrderText } from '@/lib/messaging/partner-ai-order-ask-scope'
import type { PartnerShippingLookupHit, PartnerShippingLookupOrderItem } from '@/lib/messaging/partner-shipping-lookup'

/**
 * Việc trên đơn đã đặt cần nhân viên: sửa size, đơn ghi khác lời khách, giao hụt, chờ cọc, không thấy đơn.
 * Tệp này chỉ nhận biết và viết câu. Chỉ đọc đúng thông tin hệ thống, không hứa thay shop.
 */

export type OrderIssueKind =
  | 'size_change'
  | 'edit'
  | 'mismatch'
  | 'wrong_item'
  | 'delivery_failed'
  | 'returning'
  | 'deposit'
  | 'not_found'
  | 'cancel_refund'

/** Khách cần trả lời gì ở tin sau. */
export type OrderIssueAwaiting = 'size' | 'edit' | 'contact' | 'proof' | 'identity'

export type OrderIssue = {
  kind: OrderIssueKind
  order_code: string
  wanted?: string
  /** Màu khách nói, đã ghi trong email báo quản trị. */
  color?: string
  awaiting?: OrderIssueAwaiting
  /** Email báo quản trị đã đi. */
  notified?: boolean
}

const KINDS: OrderIssueKind[] = ['size_change', 'edit', 'mismatch', 'wrong_item', 'delivery_failed', 'returning', 'deposit', 'not_found', 'cancel_refund']

export function orderIssueFromPayload(raw: unknown): OrderIssue | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const value = (raw as { order_issue?: unknown }).order_issue
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const row = value as Record<string, unknown>
  const kind = KINDS.find((item) => item === row.kind)
  if (!kind) return null
  return {
    kind,
    order_code: String(row.order_code ?? ''),
    ...(typeof row.wanted === 'string' && row.wanted ? { wanted: row.wanted } : {}),
    ...(typeof row.color === 'string' && row.color ? { color: row.color } : {}),
    ...(typeof row.awaiting === 'string' ? { awaiting: row.awaiting as OrderIssueAwaiting } : {}),
    notified: row.notified === true,
  }
}

const SIZE = '(xxs|xs|s|m|l|x{1,4}l|[2-6]xl|\\d{2,3}(?:[.,]5)?)'
const SIZE_END = '(?![\\w.,]*\\d)(?!\\s*(?:%|k\\b|kg|cm|tr\\b|trieu|ngay|phut|h\\b|d\\b|can\\b|ngan|nghin))\\b'
const TO_SIZE_RE = new RegExp(`\\b(?:sang|qua|lay|len|xuong|thanh|ve)\\s+(?:cho\\s+(?:minh|toi|em|chi|anh|c|a)\\s+)?(?:size\\s*)?${SIZE}${SIZE_END}`, 'g')
const QUA_DUM_RE = new RegExp(`\\b(?:sang|qua)\\b(?:\\s+\\w+){0,3}\\s+size\\s*${SIZE}${SIZE_END}`, 'g')
const SIZE_WORD_RE = new RegExp(`\\bsize\\s*(?:la\\s+)?${SIZE}${SIZE_END}`, 'g')
const BARE_SIZE_RE = new RegExp(`^(?:da |vang |ok |a |u |uh |la |thi )?${SIZE}(?: (?:nhe|nha|a|em|ban|shop|cho \\w+|di|do))*$`)

function lastMatch(text: string, re: RegExp): string | null {
  const all = [...text.matchAll(re)]
  return all[all.length - 1]?.[1] ?? null
}

function tidySize(raw: string): string {
  return raw.toUpperCase().replace(',', '.')
}

/** Size khách muốn: «XL lấy XXL» là XXL, «sang size 29» là 29. */
export function wantedSizeFromText(raw: string, opts?: { bare?: boolean }): string | null {
  const text = foldOrderText(raw)
  if (!text) return null
  const found = lastMatch(text, TO_SIZE_RE) ?? lastMatch(text, QUA_DUM_RE) ?? lastMatch(text, SIZE_WORD_RE)
  if (found) return tidySize(found)
  const bare = opts?.bare ? text.match(BARE_SIZE_RE)?.[1] : null
  return bare ? tidySize(bare) : null
}

/** «30 【Vòng eo 2 feet 3 】», «M (100 - 130 cân)» trên đơn: lấy đúng phần size. */
export function shortOrderSize(raw: string): string | null {
  const match = String(raw ?? '')
    .trim()
    .match(/^(?:size\s*)?(xxs|xs|s|m|l|x{1,4}l|[2-6]xl|\d{2,3}(?:[.,]5)?)(?![\p{L}\d])/iu)
  return match ? tidySize(match[1]) : null
}

export type PlacedOrderAsk =
  | { kind: 'size_change'; wanted: string | null }
  | { kind: 'edit' }
  | { kind: 'claim'; size: string | null; notSize: string | null; color: string | null }
  | { kind: 'wrong_item' }
  | { kind: 'paid' }
  | { kind: 'customs' }

/** Hỏi trước, giả định hoặc hỏi cách làm chung: không phải đang nhờ đổi. */
const ONLY_ASKING_RE = /\bneu\b|\bco (?:ho tro|duoc|dc|cho)\b.{0,12}\bdoi\b|\bkhong vua\b.{0,30}\bdoi\b.{0,24}\b(?:khong|ko|k)\b/

function asksSizeChange(text: string): boolean {
  if (ONLY_ASKING_RE.test(text)) return false
  if (/\bdoi\b.{0,24}\bsize\b|\b(?:sua|chinh)\b.{0,16}\bsize\b|\b(?:nham|lon|sai) size\b/.test(text)) return true
  if (/\bdoi (?:cai |cap |chiec |ao |giay |quan )?(?:rong|to|lon|nho|chat|be|dai) hon\b/.test(text)) return true
  return new RegExp(`\\bdoi(?: (?:cho|giup|dum|gium|minh|toi|em|chi|anh|c|a|lai))* (?:sang|qua|lay|len|xuong)\\s+${SIZE}${SIZE_END}`).test(text)
}

const COLOR_WORDS =
  'đen|trắng|nâu|tím|vàng|đỏ|hồng|xanh|be|kem|xám|ghi|cam|bạc|rêu|navy|than|cà phê|kaki'
const COLOR_RE = new RegExp(`(?<!\\p{L})(?:màu|mầu)\\s+((?:${COLOR_WORDS})(?:\\s+(?:đậm|nhạt|lấp lánh|dương|lá|rêu|than|đen|navy|sữa|đất))*)(?!\\p{L})`, 'giu')

function claimedColor(raw: string): string | null {
  const all = [...String(raw ?? '').normalize('NFC').matchAll(COLOR_RE)]
  return all[all.length - 1]?.[1]?.toLowerCase() ?? null
}

/** Khách nói lại size, màu của đơn vừa đọc: «Ko phải size 37», «Size 38 mà», «chú ý giúp mình là màu tím». */
function orderClaim(raw: string, text: string): PlacedOrderAsk | null {
  if (text.length > 160 || /\?|\bco (?:mau|size)\b|\b(?:khong|ko|k)$|\b(?:con|het|gia|bao nhieu|may|nao|gi|tu van|them|nua|mac|mang|di)\b/.test(text.replace(/\bdat\b.*$/, ''))) return null
  if (/\bten san pham\b/.test(text)) return null
  const not = text.match(new RegExp(`\\b(?:khong|ko|k|kg|hong|dau) phai (?:la )?size\\s*${SIZE}${SIZE_END}`))?.[1] ?? null
  const rest = not ? text.replace(/\b(?:khong|ko|k|kg|hong|dau) phai (?:la )?size\s*\S+/, '') : text
  const size = wantedSizeFromText(rest)
  const color = claimedColor(raw)
  if (!not && !size && !color) return null
  const stresses =
    Boolean(not) ||
    /\b(?:dat|chon|order|lay)\b/.test(text) ||
    /\b(?:ma|co ma|chu|co)$/.test(text) ||
    /\b(?:chu y|luu y|nho|dung|nhac)\b/.test(text) ||
    new RegExp(`^(?:mau \\S+(?: \\S+)? )?size\\s*${SIZE}(?: mau .{2,16})?$`).test(text) ||
    new RegExp(`^(?:${foldOrderText(COLOR_WORDS)}) size\\s*${SIZE}$`).test(text)
  return stresses ? { kind: 'claim', size, notSize: not ? tidySize(not) : null, color } : null
}

export function inboundTextSaysDepositSent(raw: string): boolean {
  const text = foldOrderText(raw)
  if (/\b(?:chua|neu|se|muon|phai|can)\b.{0,12}\b(?:coc|chuyen|ck)\b/.test(text)) return false
  return (
    /\b(?:da|vua|moi)\b.{0,16}\b(?:coc|ck|chuyen (?:khoan|tien|coc))\b|\bda\b.{0,10}\bthanh toan\b/.test(text) ||
    /\b(?:coc|ck|chuyen (?:khoan|tien|coc)|thanh toan)\b.{0,16}\b(?:roi|r|xong|song)\b/.test(text) ||
    /\b(?:luc|khi) (?:ck|chuyen khoan|chuyen tien|coc)\b/.test(text) ||
    /\bquen (?:ghi|note|noi dung|ma)\b/.test(text)
  )
}

export function classifyPlacedOrderAsk(raw: string): PlacedOrderAsk | null {
  const text = foldOrderText(raw)
  if (!text || text.length > 700) return null
  if (
    /\bnhan\b/.test(text) &&
    (/\b(?:size|mau|mau ma|chiec|cap)\b.{0,16}\b(?:khong|ko) giong nhau\b|\bkhac nhau\b/.test(text) ||
      /\b(?:giao|gui|nhan|dong)\b.{0,16}\b(?:nham|sai|thieu)\b/.test(text))
  ) {
    return { kind: 'wrong_item' }
  }
  if (text.length > 300) return null
  if (asksSizeChange(text)) return { kind: 'size_change', wanted: wantedSizeFromText(raw) }
  if (/\bsua\b(?: \w+){0,3} don\b|\bsua don\b/.test(text)) {
    const wanted = wantedSizeFromText(raw)
    return wanted ? { kind: 'size_change', wanted } : { kind: 'edit' }
  }
  if (/\b(?:cua khau|thong quan|hai quan)\b/.test(text)) return { kind: 'customs' }
  if (inboundTextSaysDepositSent(raw)) return { kind: 'paid' }
  return orderClaim(raw, text)
}

/**
 * Shop đã báo hết hàng, hết size sau khi khách đặt hoặc cọc. Chủ shop chốt: mời Zalo, không nói gì về hoàn cọc.
 */
export function inboundTextSaysOutOfStockAfterOrder(raw: string): boolean {
  const text = foldOrderText(raw)
  if (!text || text.length > 300) return false
  const said = /\bbao\b.{0,14}\b(?:het|khong co|ko co|k co)\b.{0,6}\b(?:hang|size)\b/.test(text)
  return said && /\b(?:da|minh|em|chi|anh|co) (?:coc|dat)\b|\bcoc\b.{0,20}\broi\b|\bhuy\b|\bhang ve\b|\bluc dat\b|\bdon nay\b/.test(text)
}

/** «đặt váy rồi mà chưa thấy giao». */
export function inboundTextSaysOrderNotArrived(raw: string): boolean {
  const text = foldOrderText(raw)
  return text.length <= 240 && /\b(?:dat|coc|mua)\b/.test(text) && /\bchua (?:thay|nhan|co|giao|ve|toi)\b/.test(text)
}

export type OrderStage = 'waiting_deposit' | 'processing' | 'shipping' | 'received' | 'closed'

export function placedOrderStage(hit: PartnerShippingLookupHit): OrderStage {
  const shop = `${hit.status} ${hit.statusLabel}`
  if (/cancel|return|hủy|huỷ|hoàn\s*(?:hàng|đã|về)|đơn\s*hoàn/iu.test(shop)) return 'closed'
  if (/delivered|completed|đã\s*nhận\s*hàng|đã\s*giao|hoàn\s*(?:thành|tất)/iu.test(shop)) return 'received'
  if (/waiting_deposit|chờ\s*(?:đặt\s*)?cọc|unpaid|pending_payment/iu.test(shop)) return 'waiting_deposit'
  if (/ship|đang\s*giao|đã\s*gửi/iu.test(shop)) return 'shipping'
  return 'processing'
}

export type DeliveryTrouble = { kind: 'delivery_failed' | 'returning'; when: string }

function eventWhen(raw: string): string {
  const match = String(raw ?? '').match(/^\d{4}-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  return match ? `${match[3]}:${match[4]} ngày ${Number(match[2])}/${Number(match[1])}` : ''
}

/** Bước gần nhất trên hành trình là giao hụt hoặc đang chuyển hoàn. Đã giao lại cho bưu tá thì thôi. */
export function deliveryTrouble(hit: PartnerShippingLookupHit): DeliveryTrouble | null {
  if (placedOrderStage(hit) !== 'shipping') return null
  const kindOf = (text: string): DeliveryTrouble['kind'] | null =>
    /chuyển\s*hoàn|\breturn\b/iu.test(text)
      ? 'returning'
      : /không\s*thành\s*công|chưa\s*phát\s*được|unsuccessful/iu.test(text)
        ? 'delivery_failed'
        : null
  const latest = hit.emsEvents.find((event) => !/^\s*routed\b/i.test(event.description))
  if (latest) {
    const kind = kindOf(latest.description)
    return kind ? { kind, when: eventWhen(latest.tracedAt) } : null
  }
  const kind = kindOf(hit.emsStatus)
  return kind ? { kind, when: '' } : null
}

/** Khách trả lời số đang dùng hoặc giờ nhận hàng sau câu hỏi giao hụt. */
export function inboundTextGivesDeliveryContact(raw: string): boolean {
  const text = foldOrderText(raw)
  if (!text || text.length > 240) return false
  return (
    /(?:\+?84|\b0)(?:3|5|7|8|9)[\d .-]{7,}/.test(text) ||
    /\b\d{1,2}\s*(?:h|g|gio)\b|\b(?:sang|trua|chieu|toi|mai|hom nay|cuoi tuan|gio hanh chinh|luc nao cung|ca ngay|so cu|so do|so tren don)\b/.test(text)
  )
}

/** Tên hoặc ngày đặt khách gửi để nhân viên tìm đơn. */
export function inboundTextGivesOrderIdentity(raw: string): boolean {
  const body = String(raw ?? '').normalize('NFC').trim()
  const text = foldOrderText(raw)
  if (!text || text.length > 240 || /\?|\b(?:gia|size|mau nay|tu van|con hang)\b/.test(text)) return false
  if (/\bten\b|\bngay\b|\bhom (?:qua|kia|truoc|no)\b|\btuan (?:truoc|roi)\b|\b\d{1,2}[/.-]\d{1,2}\b|\bdat (?:hom|luc|tu)\b/.test(text)) return true
  const words = body.split(/\s+/)
  return words.length >= 2 && words.length <= 5 && words.every((word) => /^\p{Lu}[\p{L}]*$/u.test(word))
}

type OrderItem = Pick<PartnerShippingLookupOrderItem, 'product_name' | 'selected_size' | 'selected_color_name' | 'product_sku' | 'quantity'>

const plain = (raw: string) => foldOrderText(raw).replace(/^mau /, '')

/** Đơn trên hệ thống có đúng size, màu khách vừa nói không. `null`: hệ thống không ghi rõ để so. */
export function compareClaimWithOrder(
  claim: Extract<PlacedOrderAsk, { kind: 'claim' }>,
  items: OrderItem[]
): { size: 'same' | 'differs' | null; color: 'same' | 'differs' | null } {
  const sizes = items.map((item) => shortOrderSize(item.selected_size)).filter((size): size is string => Boolean(size))
  const size = claim.size
    ? sizes.length
      ? sizes.includes(claim.size)
        ? 'same'
        : 'differs'
      : null
    : claim.notSize && sizes.includes(claim.notSize)
      ? 'differs'
      : null
  const colors = items.map((item) => plain(item.selected_color_name)).filter(Boolean)
  /** «Như ảnh (3)»: đơn không ghi tên màu, không so được. */
  const named = colors.filter((color) => new RegExp(`\\b(?:${foldOrderText(COLOR_WORDS)})\\b`).test(color))
  const wanted = claim.color ? plain(claim.color) : ''
  const color = wanted && named.length ? (named.some((name) => name.includes(wanted) || wanted.includes(name)) ? 'same' : 'differs') : null
  return { size, color }
}

/** «size 37, phân loại Như ảnh (3)»: đọc nguyên thông tin hệ thống. */
export function orderVariantText(items: OrderItem[]): string {
  return items
    .map((item) => {
      const short = shortOrderSize(item.selected_size)
      const size = short ? `size ${short}` : item.selected_size.trim()
      const color = item.selected_color_name.trim()
      const colorText = color ? (/^màu\s/iu.test(color) ? color.replace(/^M/, 'm') : /^(?:như|\d)/iu.test(color) ? `phân loại «${color}»` : `màu ${color}`) : ''
      return [size, colorText].filter(Boolean).join(', ')
    })
    .filter(Boolean)
    .join('; ')
}

const STAFF_LATER = 'trong giờ hành chính'

/** Email chưa đi thì không nói đã báo: mời khách nhắn thẳng shop. */
export function askShopDirectly(orderCode: string, dial: string | null): string {
  const code = orderCode ? `, kèm mã đơn ${orderCode}` : ''
  return dial
    ? `Chị nhắn Zalo hoặc gọi shop số ${dial} ${STAFF_LATER}${code} để nhân viên xem giúp chị ạ.`
    : `Chị nhắn lại giúp em ${STAFF_LATER}${code} để nhân viên xem giúp chị ạ.`
}

type Told = { notified: boolean; dial: string | null; repeated?: boolean }

export function sizeChangeReply(
  input: { orderCode: string; stage: OrderStage; items: OrderItem[]; wanted: string; exchangeOnce: boolean } & Told
): string {
  const olds = input.items.map((item) => shortOrderSize(item.selected_size))
  const from = input.items.length === 1 && olds[0] ? ` từ size ${olds[0]}` : ''
  const which = input.items.length > 1 ? ' Đơn có nhiều món, chị nhắn thêm giúp em cần đổi món nào ạ.' : ''
  if (input.repeated) {
    return `Dạ em đã ghi đơn ${input.orderCode} đổi sang size ${input.wanted} và báo nhân viên shop rồi ạ. Nhân viên sẽ trả lời chị ${STAFF_LATER}.`
  }
  if (!input.notified) {
    return `Dạ đơn ${input.orderCode}, chị muốn đổi${from} sang size ${input.wanted} ạ. ${askShopDirectly(input.orderCode, input.dial)}`
  }
  const noted = `Dạ em đã ghi đơn ${input.orderCode} muốn đổi${from} sang size ${input.wanted} và báo nhân viên shop ạ.`
  if (input.stage === 'received') {
    return `${noted}${input.exchangeOnce ? ' Shop hỗ trợ đổi size 1 lần.' : ''} Nhân viên sẽ liên hệ hướng dẫn chị gửi đổi ${STAFF_LATER}.${which}`
  }
  if (input.stage === 'shipping') {
    return `${noted} Đơn đã gửi đi rồi nên nhân viên sẽ liên hệ chị ${STAFF_LATER} để xem đổi thế nào.${which}`
  }
  return `${noted} Nhân viên sẽ xem còn kịp đổi trước khi gửi hàng không rồi trả lời chị ${STAFF_LATER}.${which}`
}

export function askWantedSizeReply(orderCode: string, items: OrderItem[]): string {
  const variant = orderVariantText(items)
  return `Dạ đơn ${orderCode}${variant ? ` đang ghi ${variant}` : ''} ạ. Chị muốn đổi sang size nào để em ghi lại và báo nhân viên shop ạ?`
}

export function askWhatToEditReply(orderCode: string): string {
  return `Dạ chị muốn sửa gì trong đơn ${orderCode} ạ (size, màu, địa chỉ hay số điện thoại)? Chị nhắn giúp em, em ghi lại và báo nhân viên shop ạ.`
}

export function editReply(orderCode: string, told: Told): string {
  return told.notified
    ? `Dạ em đã ghi lại và báo nhân viên shop về đơn ${orderCode} ạ. Nhân viên sẽ xem còn kịp sửa không rồi trả lời chị ${STAFF_LATER}.`
    : `Dạ em chưa sửa trực tiếp được đơn ${orderCode} ạ. ${askShopDirectly(orderCode, told.dial)}`
}

export function claimSaidText(claim: { size: string | null; notSize?: string | null; color: string | null }): string {
  const said = [claim.size ? `size ${claim.size}` : '', claim.color ? `màu ${claim.color}` : ''].filter(Boolean).join(', ')
  return said || (claim.notSize ? `không phải size ${claim.notSize}` : '')
}

export function mismatchReply(input: { orderCode: string; items: OrderItem[]; said: string } & Told): string {
  const fact = `Dạ trên hệ thống, đơn ${input.orderCode} đang ghi ${orderVariantText(input.items)}, khác với chị nói là ${input.said} ạ.`
  if (input.repeated) {
    return `Dạ em đã báo nhân viên shop đơn ${input.orderCode} đang ghi khác lời chị (${input.said}) rồi ạ. Nhân viên sẽ kiểm tra và trả lời chị ${STAFF_LATER}.`
  }
  return input.notified
    ? `${fact} Em đã báo nhân viên shop kiểm tra, nhân viên sẽ trả lời chị ${STAFF_LATER}.`
    : `${fact} ${askShopDirectly(input.orderCode, input.dial)}`
}

export function sameAsOrderReply(orderCode: string, items: OrderItem[]): string {
  return `Dạ trên hệ thống, đơn ${orderCode} đang ghi ${orderVariantText(items)}, đúng như chị nhắn ạ.`
}

export function wrongItemReply(orderCode: string, told: Told): string {
  return told.notified
    ? `Dạ em xin lỗi chị vì hàng nhận không đúng ạ. Em đã báo nhân viên shop về đơn ${orderCode}, nhân viên sẽ liên hệ chị ${STAFF_LATER} để xử lý. Chị giữ nguyên sản phẩm giúp em nhé.`
    : `Dạ em xin lỗi chị vì hàng nhận không đúng ạ. ${askShopDirectly(orderCode, told.dial)}`
}

/** Thay câu «yên tâm chờ nhận hàng» khi bưu tá giao hụt hoặc hàng đang quay về. */
export function deliveryTroubleLine(trouble: DeliveryTrouble, orderCode: string, told: Told): string {
  const when = trouble.when ? ` lúc ${trouble.when}` : ''
  if (trouble.kind === 'returning') {
    return [
      `Bưu điện đang ghi đơn này chuyển hoàn về shop${when} ạ.`,
      told.notified
        ? `Em đã báo nhân viên shop. Chị cho em xin số điện thoại đang dùng, nhân viên sẽ liên hệ chị ${STAFF_LATER} ạ.`
        : askShopDirectly(orderCode, told.dial),
    ].join(' ')
  }
  return [
    `Bưu tá giao hàng chưa được${when} ạ.`,
    told.notified
      ? 'Em đã báo nhân viên shop. Chị cho em xin số điện thoại đang dùng và giờ chị nhận được hàng để nhân viên làm việc với bưu điện ạ.'
      : askShopDirectly(orderCode, told.dial),
  ].join(' ')
}

export function deliveryContactReply(orderCode: string, told: Told): string {
  return told.notified
    ? `Dạ em đã gửi thông tin này cho nhân viên shop để làm việc với bưu điện về đơn ${orderCode} ạ. Nhân viên sẽ liên hệ chị ${STAFF_LATER}, chị để ý điện thoại giúp em nhé.`
    : `Dạ em cảm ơn chị ạ. ${askShopDirectly(orderCode, told.dial)}`
}

/** Đơn chờ cọc. `paid`: khách nói đã chuyển. */
export function depositReply(input: { orderCode: string; items: OrderItem[]; paid: boolean; depositAmount?: number; proofSent?: boolean } & Told): string {
  const amount = input.depositAmount && input.depositAmount > 0 ? ` ${input.depositAmount.toLocaleString('vi-VN')}đ` : ''
  if (input.paid) {
    if (input.repeated && input.proofSent) {
      return `Dạ em đã báo nhân viên shop đối chiếu ảnh chuyển khoản đơn ${input.orderCode} rồi ạ. Hệ thống hiện vẫn để chờ cọc, nhân viên sẽ trả lời chị ${STAFF_LATER}.`
    }
    const proof = 'Chị gửi giúp em ảnh chuyển khoản để nhân viên đối chiếu nhé.'
    if (input.repeated) return `Dạ em đã báo nhân viên shop đối chiếu khoản cọc đơn ${input.orderCode} rồi ạ. ${proof}`
    const fact = `Dạ đơn ${input.orderCode} trên hệ thống vẫn đang chờ cọc${amount} ạ.`
    return input.notified
      ? `${fact} Em đã báo nhân viên shop kiểm tra khoản chị chuyển. ${proof}`
      : `${fact} ${proof} ${askShopDirectly(input.orderCode, input.dial)}`
  }
  const variant = orderVariantText(input.items)
  return [
    `Dạ đơn ${input.orderCode}${variant ? ` (${variant})` : ''} đang chờ đặt cọc${amount} ạ.`,
    `Chị đăng nhập web shop, vào Tài khoản, mục Đơn hàng, mở đơn ${input.orderCode} rồi bấm «Thanh toán đặt cọc» để quét mã QR ạ.`,
    'Nếu chị đã chuyển cọc rồi thì gửi giúp em ảnh chuyển khoản, em báo nhân viên đối chiếu ạ.',
  ].join('\n')
}

export function depositProofReply(orderCode: string, told: Told): string {
  return told.notified
    ? `Dạ em đã nhận ảnh chị gửi cho đơn ${orderCode} và báo nhân viên shop đối chiếu ạ. Khớp khoản cọc thì đơn sẽ chuyển sang «Đã đặt cọc», nhân viên sẽ trả lời chị ${STAFF_LATER}.`
    : `Dạ em đã nhận ảnh chị gửi cho đơn ${orderCode} ạ. ${askShopDirectly(orderCode, told.dial)}`
}

/** Chữ đọc được trên ảnh có phải ảnh chuyển khoản không. */
export function textLooksLikeTransferProof(ocr: string): boolean {
  const text = foldOrderText(String(ocr ?? '').slice(0, 2000))
  if (/\bgiao dich\b|\bchuyen (?:khoan|tien|coc)\b|\bso tien\b|\bnguoi (?:nhan|thu huong)\b|\btai khoan (?:nguon|dich|nhan)\b/.test(text)) return true
  return /\b(?:vietcombank|techcombank|vietinbank|agribank|bidv|mbbank|mb bank|tpbank|vpbank|sacombank|acb|momo|napas)\b/.test(text) && /\d{1,3}[.,]\d{3}/.test(text)
}

export function orderNotFoundReply(input: { code: string | null; byPhone: boolean } & Told): string {
  const what = input.byPhone ? 'đơn theo số điện thoại chị gửi' : `đơn ${input.code ?? ''}`.trim()
  if (input.repeated) {
    return `Dạ em vẫn chưa thấy ${what} ạ. Em đã báo nhân viên shop tìm giúp, chị cho em xin tên người nhận và ngày đặt đơn để nhân viên tìm nhanh hơn ạ.`
  }
  return input.notified
    ? `Dạ em chưa tìm thấy ${what} ạ. Em đã báo nhân viên shop tìm giúp. Chị cho em xin tên người nhận và ngày đặt đơn, hoặc mã đơn, số điện thoại khác lúc đặt hàng ạ.`
    : `Dạ em chưa tìm thấy ${what} ạ. Chị kiểm tra lại giúp em mã đơn, hoặc gửi số điện thoại khác lúc đặt hàng, em tra lại ngay ạ.`
}

export function orderIdentityReply(told: Told): string {
  return told.notified
    ? `Dạ em đã gửi thông tin này cho nhân viên shop tìm đơn ạ. Nhân viên sẽ trả lời chị ${STAFF_LATER}.`
    : `Dạ em cảm ơn chị ạ. ${askShopDirectly('', told.dial)}`
}

export function outOfStockReply(dial: string | null, orderCode: string | null): string {
  return `Dạ em xin lỗi chị vì shop báo hết hàng sau khi chị đã đặt ạ. Việc này nhân viên xử lý trực tiếp với chị. ${askShopDirectly(orderCode ?? '', dial)}`
}

const CUSTOMS_LINE = 'Hàng từ Trung Quốc về Việt Nam phải qua bước làm thủ tục tại cửa khẩu ạ.'

export function customsReply(hit: PartnerShippingLookupHit, timingLine: string | null | undefined): string {
  const status = String(hit.statusLabel || hit.status || '').trim()
  const now = hit.currentStepKey === 'at_customs' ? `Đơn ${hit.orderCode} đang ở bước này.` : `Đơn ${hit.orderCode} hiện ở bước «${status}».`
  return [`Dạ ${CUSTOMS_LINE.charAt(0).toLowerCase()}${CUSTOMS_LINE.slice(1)} ${now}`, timingLine].filter(Boolean).join('\n')
}

export function customsNeedOrderReply(): string {
  return `Dạ ${CUSTOMS_LINE.charAt(0).toLowerCase()}${CUSTOMS_LINE.slice(1)} Chị gửi giúp em mã đơn hoặc số điện thoại lúc đặt hàng, em xem ngày dự kiến nhận hàng của đơn ạ.`
}

/** Tin vừa hỏi đơn vừa hỏi việc khác: phần chính sách trả lời kèm, chỉ nói điều shop có ghi. */
export function policyLineForMixedAsk(raw: string, guidance: string | null | undefined): string | null {
  const text = foldOrderText(raw)
  const shop = String(guidance ?? '')
  const lines: string[] = []
  if (/\bdoi size\b/.test(text) && ONLY_ASKING_RE.test(text) && /đổi\s*size\s*1\s*lần/iu.test(shop)) {
    lines.push('Nhận hàng không vừa thì shop hỗ trợ đổi size 1 lần ạ.')
  }
  if (/\b(?:duoc|dc|cho) (?:kiem|xem|mo)\b.{0,24}\bhang\b/.test(text) && /(?:được\s*)?xem\s*hàng\s*trước\s*khi\s*nhận/iu.test(shop)) {
    lines.push('Chị được xem hàng trước khi nhận ạ.')
  }
  return lines.length ? lines.join(' ') : null
}

export function inboundTextAsksCancelOrRefund(raw: string): boolean {
  const text = foldOrderText(raw)
  return text.length <= 400 && /\bhuy don\b|\b(?:hoan|tra)(?: lai)? (?:tien|coc)\b/.test(text) && !/\b(?:co|duoc|dc) (?:hoan|tra)\b/.test(text)
}

export function cancelRefundLine(orderCode: string, told: Told): string {
  return told.notified
    ? `Việc hủy đơn và tiền cọc em đã báo nhân viên shop, nhân viên sẽ trả lời chị ${STAFF_LATER} ạ.`
    : `Việc hủy đơn và tiền cọc cần nhân viên trả lời ạ. ${askShopDirectly(orderCode, told.dial)}`
}

/** Cho AI biết đúng đơn đang nói tới, để không tự nói khác hệ thống. */
/** Việc của đơn đang nói: ưu tiên việc đã báo nhân viên. Không có đơn thì lấy lần tra không thấy đơn. */
export function threadOrderIssue(payloads: unknown[], orderCode: string | null): OrderIssue | null {
  const issues = payloads
    .map(orderIssueFromPayload)
    .filter((issue): issue is OrderIssue => Boolean(issue && (orderCode ? issue.order_code === orderCode : issue.kind === 'not_found')))
  return issues.findLast((issue) => issue.notified) ?? issues[issues.length - 1] ?? null
}

export function placedOrderPromptNote(
  order: { order_code: string; status_label: string; items: OrderItem[] } | null,
  issue: OrderIssue | null
): string {
  if (!order) {
    if (issue?.kind !== 'not_found' || !issue.notified) return ''
    return `\n\n[Đơn khách đang hỏi]
Hệ thống chưa tìm thấy đơn, em đã báo nhân viên shop tìm giúp, nhân viên trả lời khách trong giờ hành chính. Khách hỏi tới đơn thì nói đúng như vậy. Khách đang hỏi mẫu khác thì bỏ qua phần này.`
  }
  const variant = orderVariantText(order.items)
  return `\n\n[Đơn đang nói tới trong hội thoại, theo hệ thống]
Đơn ${order.order_code}${order.status_label ? `, tình trạng «${order.status_label}»` : ''}${variant ? `, ghi ${variant}` : ''}.
Nói về đơn này thì chỉ nói đúng thông tin trên. Khách nói size hoặc màu khác thì nói rõ đơn đang ghi khác. Cấm nói em ghi nhầm, cấm nói đã sửa đơn, cấm hứa shop sẽ chú ý, sẽ đổi hay sẽ giao đúng.
${issue?.notified ? 'Việc của đơn này đã báo nhân viên shop, nhân viên trả lời khách trong giờ hành chính.' : 'Chưa báo nhân viên việc gì của đơn này, không nói là đã báo.'}
Khách đang hỏi mẫu khác thì bỏ qua phần này.`
}
