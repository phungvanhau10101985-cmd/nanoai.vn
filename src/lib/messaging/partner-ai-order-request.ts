import { extractCustomerVnMobiles } from '@/lib/messaging/partner-ai-phone-lead'

/**
 * Khách chốt mua trong chat và để số điện thoại, địa chỉ: ghi lại, báo nhân viên qua email quản trị,
 * không bắt khách tự bấm Mua ngay. Đơn chỉ có khi nhân viên lên hoặc khách tự đặt trên web.
 */

const WITHIN_MS = 24 * 3_600_000

const ADDRESS_MARK_RE =
  /(?<!\p{L})(?:số\s*nhà|sn|đường|phố|phường|quận|huyện|xã|thôn|xóm|ấp|tổ|tỉnh|tp|thành\s*phố|ngõ|ngách|hẻm|khu\s*(?:đô\s*thị|dân\s*cư|phố|tập\s*thể)|kđt|kcn|chung\s*cư|t[oò][aà]\s*nh[aà]|thị\s*trấn|thị\s*xã|địa\s*chỉ)(?!\p{L})/giu
const ADDRESS_MARK_PLAIN_RE =
  /(?<![a-z])(?:so nha|sn|duong|pho|phuong|quan|huyen|xa|thon|xom|ap|tinh|tp|thanh pho|ngo|ngach|hem|khu (?:do thi|dan cu|pho)|kdt|kcn|chung cu|toa nha|thi tran|thi xa|dia chi|[pqf]\.?\s?\d{1,2})(?![a-z])/g
const PLACE_RE =
  /(?<![a-z])(?:ha noi|hn|sai gon|sg|hcm|tphcm|ho chi minh|hai phong|da nang|can tho|hue|da lat|nha trang|vung tau|bien hoa|binh duong|dong nai|di an|thu duc|long an|tien giang|ben tre|vinh long|tra vinh|an giang|kien giang|ca mau|bac lieu|soc trang|hau giang|dong thap|tay ninh|binh phuoc|binh thuan|ninh thuan|khanh hoa|phu yen|binh dinh|quang ngai|quang nam|quang tri|quang binh|ha tinh|nghe an|vinh|thanh hoa|ninh binh|nam dinh|thai binh|ha nam|hung yen|hai duong|bac ninh|bac giang|bac kan|bac can|quang ninh|ha long|lang son|cao bang|ha giang|tuyen quang|thai nguyen|phu tho|viet tri|vinh phuc|hoa binh|son la|dien bien|lai chau|lao cai|yen bai|kon tum|gia lai|pleiku|dak lak|dac lac|buon ma thuot|dak nong|lam dong)(?![a-z])/g
const HOUSE_NO_RE = /(?<![\d/])\d{1,4}(?:\/\d{1,4}){1,3}[a-z]?(?![\d/])|(?:^|[\s,.:])\d{1,4}[a-z]?\s+(?=\p{L}{2,})/iu

function fold(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

/** Khách hỏi địa chỉ của shop hoặc muốn tới mua, không phải gửi địa chỉ nhận hàng. */
const SHOP_ADDRESS_ASK_RE =
  /(?:dia chi|cua hang|showroom).{0,25}(?:shop|khong|ko|k|dau|nao)(?![a-z])|shop.{0,12}(?:o|dia chi|tai)(?![a-z])|(?:cho|xin).{0,8}dia chi|(?:den|toi|qua|ghe).{0,8}(?:mua|xem|thu|lay)(?![a-z])/

/** Khách nói tới việc mua. Riêng số điện thoại thì chưa đủ: nhiều khách để số chỉ để được tư vấn. */
const ORDER_WORD_RE =
  /(?<!\p{L})(?:đặt|dat|mua|chốt|chot|lấy|lay|order|lên\s*đơn|len\s*don|(?:gửi|gui|giao|ship)\s*(?:về|ve|vào|vao|tới|toi|đến|den|cho|hàng|hang))(?!\p{L})/iu

export function inboundTextMentionsOrdering(raw: string): boolean {
  return ORDER_WORD_RE.test(String(raw ?? '').normalize('NFC'))
}

/** «12/3 hoa mai f7 đà lạt», «5 phố Hoa Mai, P. Cửa Nam, HN». Không nhận «size 38 quần dài». */
export function inboundTextLooksLikeDeliveryAddress(raw: string): boolean {
  const text = String(raw ?? '').normalize('NFC').replace(/https?:\/\/\S+/giu, ' ')
  if (text.trim().length < 10 || text.length > 600) return false
  const plain = fold(text)
  if (SHOP_ADDRESS_ASK_RE.test(plain) && !extractCustomerVnMobiles(text).length) return false
  const accented = plain !== text.toLowerCase()
  const marks = new Set(
    (accented ? text.toLowerCase().match(ADDRESS_MARK_RE) ?? [] : plain.match(ADDRESS_MARK_PLAIN_RE) ?? []).map((mark) => mark.trim())
  )
  if (accented) for (const mark of plain.match(/(?<![a-z])[pqf]\.?\s?\d{1,2}(?![a-z\d])/g) ?? []) marks.add(mark)
  const places = new Set(plain.match(PLACE_RE) ?? [])
  if (marks.size >= 3) return true
  if (marks.size >= 1 && places.size >= 1) return true
  if (marks.size >= 2 && HOUSE_NO_RE.test(text)) return true
  return places.size >= 1 && /(?<![\d/])\d{1,4}(?:\/\d{1,4}){1,3}[a-z]?(?![\d/])/i.test(text)
}

/** Hỏi đơn đã đặt, đổi trả, khiếu nại: không phải nhờ lên đơn mới dù có kèm số, địa chỉ. */
const PLACED_ORDER_RE =
  /(?<!\p{L})(?:(?:đã|mới|vừa)\s*nhận|nhận\s*(?:được\s*)?hàng\s*rồi|(?:trả|hoàn)\s*(?:hàng|tiền|lại)|đổi\s*(?:trả|hàng)|khiếu\s*nại|(?:giao|gửi)\s*(?:sai|nhầm|thiếu)|(?:tới|đến)\s*đâu|chưa\s*(?:thấy|nhận)|mã\s*(?:đơn|vận\s*đơn)|DH\s?\d{3,})(?!\p{L})/iu
const ORDERED_BEFORE_RE = /(?<!\p{L})(?:đã|hôm\s*(?:qua|trước|nọ)|hqua)(?!\p{L}).{0,15}(?:đặt|mua)(?!\p{L})/iu

/** Khách nhờ shop lên đơn ngay trong tin: có số, kèm địa chỉ nhận hàng hoặc nói không tự đặt được. */
export function inboundTextAsksShopToOrder(input: {
  text: string
  shopDial: string | null
  cannotOrderOnWeb: boolean
}): boolean {
  const text = String(input.text ?? '').normalize('NFC')
  if (!extractCustomerVnMobiles(text).some((phone) => phone !== input.shopDial)) return false
  if (PLACED_ORDER_RE.test(text)) return false
  if (input.cannotOrderOnWeb) return true
  return !ORDERED_BEFORE_RE.test(text) && inboundTextLooksLikeDeliveryAddress(text)
}

type InboundLine = { direction: string; body: string; created_at: string; raw_payload?: unknown }

function payloadField(raw: unknown, key: string): unknown {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>)[key] : undefined
}

/** Lời khách trong 24 giờ, tối đa 8 tin, để đưa vào email báo shop. */
export function recentCustomerLines(
  lines: Array<{ direction: string; body?: string | null; created_at: string }>,
  now = Date.now()
): string[] {
  return lines
    .filter((line) => line.direction === 'inbound' && now - Date.parse(line.created_at) < WITHIN_MS)
    .slice(-8)
    .map((line) => String(line.body ?? '').trim())
    .filter(Boolean)
}

export type OrderRequestPlan = { phones: string[]; hasAddress: boolean }

/** Khi nào phải ghi lại và báo nhân viên. Đã báo rồi mà tin mới không có số, địa chỉ thì không báo lại. */
export function planOrderRequest(input: {
  text: string
  /** Các tin trước tin này. */
  prior: InboundLine[]
  shopDial: string | null
  /** Khách nói rõ mã mẫu trong tin này. */
  namesProduct?: boolean
  now?: number
}): OrderRequestPlan | null {
  const now = input.now ?? Date.now()
  const recent = input.prior.filter(
    (line) => line.direction === 'inbound' && now - Date.parse(line.created_at) < WITHIN_MS
  )
  const customerPhones = (body: string) => extractCustomerVnMobiles(body).filter((phone) => phone !== input.shopDial)
  const saidNow = customerPhones(input.text)
  const addressNow = inboundTextLooksLikeDeliveryAddress(input.text)
  const last = [...recent].reverse().find((line) => parseOrderRequest(line.raw_payload))
  /** Lần báo trước chưa rõ mẫu, giờ khách mới nói mã thì báo lại cho đủ. */
  const recorded = last && !(input.namesProduct && parseOrderRequest(last.raw_payload)?.has_product === false)
  /** Số gửi để tra đơn cũ thì không lấy làm số đặt hàng. */
  const earlier = [...recent]
    .reverse()
    .filter((line) => payloadField(line.raw_payload, 'partner_ai_route_intent') !== 'policy_or_order_support')
    .map((line) => customerPhones(line.body))
    .find((phones) => phones.length > 0)
  const phones = saidNow.length ? saidNow : (earlier ?? [])
  if (!phones.length) return null
  const ordersNow = inboundTextMentionsOrdering(input.text)
  if (!saidNow.length && !addressNow && (recorded || (!ordersNow && !last))) return null
  /** Shop vừa xin số để chốt đơn, khách gửi số: «Cho mình 1 chiếc size M» rồi «09…». */
  const askedForOrder = input.prior.some(
    (line) =>
      line.direction === 'outbound' &&
      now - Date.parse(line.created_at) < WITHIN_MS &&
      payloadField(line.raw_payload, 'order_phone_asked') === true
  )
  if (
    !addressNow &&
    !ordersNow &&
    !last &&
    !askedForOrder &&
    !recent.slice(-8).some((line) => inboundTextMentionsOrdering(line.body))
  ) {
    return null
  }
  return {
    phones,
    hasAddress: addressNow || recent.some((line) => inboundTextLooksLikeDeliveryAddress(line.body)),
  }
}

export type OrderRequest = {
  phones: string[]
  has_address: boolean
  /** Email đã tới ít nhất một quản trị của shop. */
  emailed: boolean
  /** Đã biết khách muốn mẫu nào. */
  has_product: boolean
}

export function parseOrderRequest(raw: unknown): OrderRequest | null {
  const block = payloadField(raw, 'order_request')
  const phones = payloadField(block, 'phones')
  if (!Array.isArray(phones) || !phones.length) return null
  return {
    phones: phones.map(String),
    has_address: payloadField(block, 'has_address') === true,
    emailed: payloadField(block, 'emailed') === true,
    has_product: payloadField(block, 'has_product') !== false,
  }
}

export type OrderRequestContext = OrderRequest & {
  /** Tin này vừa được ghi lại; false: đã báo từ tin trước. */
  justRecorded: boolean
  /** Lời khách nhắn gần đây, để AI không hỏi lại điều đã nói. */
  customerLines: string[]
}

export function orderRequestContext(
  triggerPayload: unknown,
  prior: Array<{ direction: string; body?: string; created_at: string; raw_payload?: unknown }>,
  now = Date.now()
): OrderRequestContext | null {
  const customerLines = prior
    .filter((line) => line.direction === 'inbound' && now - Date.parse(line.created_at) < WITHIN_MS)
    .slice(-8)
    .map((line) => String(line.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 300))
    .filter(Boolean)
  const current = parseOrderRequest(triggerPayload)
  if (current) return { ...current, justRecorded: true, customerLines }
  const last = [...prior]
    .reverse()
    .find(
      (line) =>
        line.direction === 'inbound' &&
        now - Date.parse(line.created_at) < WITHIN_MS &&
        parseOrderRequest(line.raw_payload)?.emailed
    )
  return last ? { ...parseOrderRequest(last.raw_payload)!, justRecorded: false, customerLines } : null
}

export function orderRequestPromptNote(context: OrderRequestContext | null): string {
  if (!context) return ''
  const phone = context.phones.join(', ')
  if (!context.justRecorded) {
    return `\n\n[Đã báo nhân viên gọi khách chốt đơn — thắng mọi quy tắc CTA]
Khách đã để số ${phone}, nhân viên shop đã nhận email và sẽ gọi trong giờ hành chính. Trả lời đúng câu khách vừa hỏi. Khách nói thêm hoặc đổi màu, size, địa chỉ thì xác nhận đã ghi thêm, nhân viên xem lại cuộc chat trước khi gọi. Không nhắc bấm Mua ngay, trừ khi khách hỏi cách tự đặt. Đơn chưa được tạo: cấm nói đã lên đơn hay đã giữ hàng.`
  }
  return `\n\n[Khách nhờ shop lên đơn — thắng mọi quy tắc CTA]
Khách để số ${phone}${context.has_address ? ' và địa chỉ nhận hàng' : ''}.${
    context.customerLines.length
      ? `\nKhách đã nhắn trước đó, lời sau thay lời trước:\n${context.customerLines.map((line) => `- ${line}`).join('\n')}\nMàu, size, số lượng, địa chỉ khách đã nói trong các dòng này hoặc trong tin hiện tại thì ghi vào, cấm hỏi lại.`
      : ''
  }
Trong message chỉ viết:
1. Nhắc lại phần đã ghi cho khách soát: mẫu, màu, size, số lượng${context.has_address ? ', địa chỉ' : ''}, số điện thoại. Chỉ ghi điều khách đã nói, không tự chọn thay. Kèm giá và tiền cọc nếu có dữ liệu.
2. Trả lời câu khách hỏi trong tin này, nếu có.
3. Còn thiếu màu, size${context.has_address ? '' : ' hoặc địa chỉ'} thì hỏi phần thiếu trong một câu cuối. Đủ rồi thì không hỏi gì.
Không viết về việc nhân viên gọi, việc đơn đã tạo hay chưa, bấm Mua ngay, nhắn Zalo: hệ thống tự thêm các câu đó sau. Cấm nói đã lên đơn hay đã giữ hàng.`
}

/** Có địa chỉ mà chưa có số thì nhân viên không gọi được. */
export function missingOrderPhonePromptNote(text: string, purchase: boolean, context: OrderRequestContext | null): string {
  if (context || !purchase || !inboundTextLooksLikeDeliveryAddress(text)) return ''
  return `\n\n[Khách gửi địa chỉ, chưa có số điện thoại]
Xin số điện thoại trong một câu để nhân viên gọi chốt đơn. Không nói đã ghi đơn, đã lên đơn hay đã báo nhân viên.`
}

/** Cách shop đang gọi khách, đọc từ câu của shop. */
export function customerAddressWord(message: string): string {
  return message.match(/(?<!\p{L})(anh\/chị|anh|chị)(?!\p{L})/iu)?.[1]?.toLowerCase() ?? 'anh/chị'
}

/** Câu cố định sau phần AI nhắc lại. Email chưa gửi được thì không hứa nhân viên gọi. */
export function orderRequestClosing(input: {
  request: OrderRequest
  guidance: string | null | undefined
  address: string
  shopDial: string | null
}): string {
  const { address } = input
  const cap = address.charAt(0).toUpperCase() + address.slice(1)
  const next = input.request.emailed
    ? `Em đã báo nhân viên, trong giờ hành chính shop gọi số ${input.request.phones[0]} để chốt đơn với ${address} ạ.`
    : `${cap} nhắn giúp Zalo shop${input.shopDial ? ` số ${input.shopDial}` : ''} trong giờ hành chính để nhân viên lên đơn ạ.`
  const discount = /giảm giá[^.]{0,80}tự đặt/iu.test(String(input.guidance ?? ''))
    ? `; ${address} tự đặt trên web bằng nút “Mua ngay” thì mới có giảm giá của web`
    : ''
  return `${next} Đơn hiện chưa được tạo${discount}.`
}

/** AI hay viết lẫn các câu hệ thống tự thêm, hoặc nói quá là đã lên đơn. */
const SYSTEM_PART_RE =
  /mua\s*ngay|(?:nhắn|qua|gọi)[^.?!]{0,20}zalo|(?:nhân\s*viên|shop|bên\s*em)[^.?!]{0,40}(?:gọi|liên\s*hệ)|(?:đã|vừa)\s*(?:lên|tạo|giữ)\s*(?:đơn|hàng)|đơn[^.?!]{0,20}(?:chưa|đã)\s*(?:được\s*)?(?:tạo|lên)|giữ\s*hàng/iu

export function finalizeOrderRequestReply(input: {
  message: string
  context: OrderRequestContext | null | undefined
  guidance: string | null | undefined
  shopDial: string | null
}): string {
  const { context } = input
  if (!context?.justRecorded) return input.message
  const kept = input.message
    .split('\n')
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/u)
        .filter((sentence) => !SYSTEM_PART_RE.test(sentence))
        .join(' ')
        .trim()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const address = customerAddressWord(input.message)
  const closing = orderRequestClosing({ request: context, guidance: input.guidance, address, shopDial: input.shopDial })
  if (!kept) return `Dạ em ghi lại số ${context.phones.join(', ')} rồi ạ.\n\n${closing}`
  const sentences = kept.split(/(?<=[.!?])\s+/u)
  const last = sentences[sentences.length - 1] ?? ''
  if (/\?["”»]?$/.test(last) && kept.length > last.length) {
    return `${kept.slice(0, kept.length - last.length).trim()}\n\n${closing}\n\n${last}`
  }
  return `${kept}\n\n${closing}`
}

/** Chưa rõ khách muốn mẫu nào: trả lời ngay, không để AI tự nhận một mẫu trong kho. */
export function buildOrderRequestWithoutProductReply(input: {
  request: OrderRequest
  guidance: string | null | undefined
  lastShopBody: string | null
  shopDial: string | null
}): string {
  const address = customerAddressWord(input.lastShopBody ?? '')
  const closing = orderRequestClosing({ ...input, address })
  return `Dạ em ghi lại số ${input.request.phones.join(', ')}${input.request.has_address ? ' và địa chỉ' : ''} rồi ạ.\n\n${closing}\n\n${address.charAt(0).toUpperCase() + address.slice(1)} cho em xin mã mẫu, màu và size muốn đặt để nhân viên chuẩn bị trước nhé?`
}
