import { buildDepositContext, depositPromptNote, type DepositContext } from '@/lib/messaging/partner-ai-deposit-amount'
import { zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import { inboundTextLooksLikeExplicitOrderTrackAsk } from '@/lib/messaging/partner-ai-purchase-intent'
import { stripAlreadyKnownFitQuestions, type FashionFitQuestionRow } from '@/lib/messaging/partner-ai-fit-question'
import { normalizeCustomerMessageForInventorySearch } from '@/lib/messaging/partner-inventory-message-normalize'

/**
 * Cách trả lời chủ shop thời trang đã chốt: không đặt được thì đưa Zalo, xin ảnh thật thì mời Zalo,
 * hỏi nguồn hàng thì nói thẳng hàng đặt. Mọi số liệu lấy từ ngữ cảnh shop, thiếu thì không trả lời ở đây.
 */
export type ShopOwnerAnswerKind = 'checkout_stuck' | 'email_required' | 'real_photo' | 'origin'

export type ShopLeadDays = { min: number; max: number }

function foldVi(raw: string): string {
  return normalizeCustomerMessageForInventorySearch(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

/** «Hàng thường về tay trong 6–12 ngày» trong ngữ cảnh shop. Shop không ghi thì null. */
export function shopLeadDaysFromGuidance(guidance: string | null | undefined): ShopLeadDays | null {
  const match = String(guidance ?? '').match(
    /(?:về\s*tay|nhận\s*hàng|giao\s*hàng|hàng\s*(?:thường\s*)?về)[^.\n]{0,40}?(\d{1,2})\s*[–—-]\s*(\d{1,2})\s*ngày/iu
  )
  if (!match) return null
  const min = Number(match[1])
  const max = Number(match[2])
  return min > 0 && max >= min && max <= 60 ? { min, max } : null
}

export function withShopLeadDays(body: string, lead: ShopLeadDays | null): string {
  return lead ? body.replace(/8\s*[–〜-]\s*12/g, `${lead.min}–${lead.max}`) : body
}

const NEG = '(?:khong|ko|kg|k|hong|hok)'
const OK = '(?:duoc|dc|dk)'
const BUY_FILLER = '(?:\\s+(?:mua|hang|don|mau|nay|hoai|mai|vao|nut|ngay|tren|web|app|ma|van|cung|roi|sao|online|giay|ao|dat|bam))*'
const CHECKOUT_STUCK_RES = [
  new RegExp(
    `\\b(?:dat|mua|bam|an|nhan|thanh toan)${BUY_FILLER}\\s+${NEG}\\s*${OK}\\b(?!\\s*(?:xem|doi|tra|kiem|giam|hoan|giao|ship|thu|mac|vua|di))`
  ),
  new RegExp(`\\b${NEG}\\s+(?:dat|mua|bam|an|thanh toan)(?:\\s+(?:mua|hang|don))?\\s*${OK}\\b(?!\\s*(?:xem|doi|tra|kiem|giam))`),
  /\b(?:dat|mua|bam)\s+(?:hoai|mai)\b.{0,14}\b(?:dau|khong|ko|k)\b/,
  /\b(?:bat|doi)\s+(?:phai\s+)?(?:nhap|dang ky|dang nhap|dien|co|ky)?\s*(?:email|gmail|mail)\b/,
  /\b(?:khong|ko|k)\s+co\s+(?:email|gmail|mail)\b/,
  /\b(?:email|gmail)\b.{0,24}\b(?:khong|ko|k)\s+(?:nhan|vao|dang nhap)\b/,
  /\b(?:bam|an|dat)\b.{0,50}\bchua thay\b.{0,12}\b(?:bao|phan hoi|xac nhan)\b/,
  /\b(?:bam|an)\s+(?:mua\s+)?roi\b.{0,10}\b(?:khong|ko|k)\s+biet\b.{0,14}\b(?:duoc|dc|dk)\s+chua\b/,
]

export function inboundTextLooksLikeCheckoutStuck(raw: string): boolean {
  const text = foldVi(raw)
  if (!text || text.length > 400) return false
  return CHECKOUT_STUCK_RES.some((re) => re.test(text))
}

export function inboundTextAsksIfEmailNeeded(raw: string): boolean {
  const text = foldVi(raw)
  if (!text || text.length > 200) return false
  return /\b(?:can|phai|bat buoc|co)\b.{0,24}\b(?:email|gmail|dang nhap|dang ky|tai khoan)\b.{0,16}\b(?:khong|ko|k|a|ha)\b/.test(text)
}

const OTHER_TOPIC_RE =
  /\b(?:size|sz|gia|bao nhieu|chat lieu|vai gi|mau gi|coc|ship|con hang|cao|nang|thanh phan|do day)\b/

/** Khách chỉ xin ảnh chụp thật. Kèm câu hỏi khác thì để AI trả lời đủ cả hai. */
export function inboundTextAsksOnlyForRealPhoto(raw: string): boolean {
  const text = normalizeCustomerMessageForInventorySearch(raw).normalize('NFC')
  if (!text || text.length > 200) return false
  if (!/(?:ảnh|hình|video|clip)(?:\s+(?!giống|khác|đúng)\S+){0,2}\s+(?:thật|thực\s*tế|ngoài\s*đời)/iu.test(text)) return false
  if (/giống|khác/iu.test(text)) return false
  return !OTHER_TOPIC_RE.test(foldVi(text))
}

const ORIGIN_RES = [
  /\bhang\s+(?:order|od|oder)\b/,
  /\b(?:shop|hang|mau|san pham|kho|lay|nhap|gui|ship|ben|tu|o)\b.{0,24}\b(?:trung quoc|quang chau)\b/,
  /\b(?:xuat xu|nguon goc)\b/,
  /\bhang\s+(?:cua\s+)?(?:nuoc nao|trung quoc|noi dia)\b/,
  /\b(?:san xuat|nhap|lay hang)\s+(?:o|tu)\s+dau\b/,
]

export function inboundTextMentionsOrigin(raw: string): boolean {
  const text = foldVi(raw)
  return Boolean(text) && ORIGIN_RES.some((re) => re.test(text))
}

/** Hỏi riêng nguồn hàng. Đang tra một đơn hoặc hỏi thêm chuyện khác thì không vào đây. */
export function inboundTextAsksOnlyOrigin(raw: string): boolean {
  const text = foldVi(raw)
  if (!text || text.length > 160 || !inboundTextMentionsOrigin(raw)) return false
  if (/\b(?:dh|dc)\s*\d{2,}\b|\bkieu\b|phong cach/.test(text)) return false
  if (inboundTextLooksLikeExplicitOrderTrackAsk(raw)) return false
  return !OTHER_TOPIC_RE.test(text)
}

export function classifyShopOwnerAnswer(raw: string): ShopOwnerAnswerKind | null {
  if (inboundTextLooksLikeCheckoutStuck(raw)) return 'checkout_stuck'
  if (inboundTextAsksIfEmailNeeded(raw)) return 'email_required'
  if (inboundTextAsksOnlyForRealPhoto(raw)) return 'real_photo'
  if (inboundTextAsksOnlyOrigin(raw)) return 'origin'
  return null
}

/** Nước sản xuất kho ghi trên mẫu. Để trống, «nan» thì null. */
export function productOriginFromRow(productInfo: unknown): string | null {
  const root = productInfo as { product_info?: { origin?: unknown } } | null
  const origin = String(root?.product_info?.origin ?? '').normalize('NFC').trim()
  return /^\p{L}[\p{L} ]{2,30}$/u.test(origin) && !/^(?:nan|null|none|undefined|n\/a|không rõ)$/iu.test(origin) ? origin : null
}

/** Mẫu không ghi nước thì chỉ nói kho gửi hàng, không khẳng định nước sản xuất. */
function originSentence(guidance: string, lead: ShopLeadDays, origin?: string | null): string {
  const view = /xem hàng trước khi nhận/iu.test(guidance) ? ', được xem hàng trước khi nhận' : ''
  const made = origin ? `xuất xứ ${origin}, ` : ''
  const working = /\d\s*[–—-]\s*\d+\s*ngày\s+làm\s+việc/iu.test(guidance) ? ' làm việc' : ''
  return `mẫu này ${made}bên em nhận đặt, hàng gửi từ kho ở Trung Quốc về, ${lead.min}–${lead.max} ngày${working} tới tay${view}`
}

/** Hỏi thẳng nước sản xuất, không phải hỏi hàng đặt hay hàng sẵn. */
function asksWhereMade(text: string): boolean {
  return /\b(?:xuat xu|nguon goc|san xuat|nuoc nao|made in)\b/.test(foldVi(text))
}

export type ShopOwnerAnswer = { kind: ShopOwnerAnswerKind; body: string; zaloHref: string | null }

/** Câu trả lời tiếng Việt. Thiếu số Zalo hoặc thời gian giao trong ngữ cảnh shop thì null, giữ luồng cũ. */
export function buildShopOwnerAnswer(input: {
  text: string
  guidance: string | null | undefined
  zaloHref?: string | null
  loginRequired?: boolean
  /** Bộ nhận diện khác đã xác định khách không đặt được trên web. */
  checkoutStuck?: boolean
  /** Nước sản xuất kho ghi trên mẫu đang nói. */
  origin?: string | null
}): ShopOwnerAnswer | null {
  const kind = input.checkoutStuck ? 'checkout_stuck' : classifyShopOwnerAnswer(input.text)
  if (!kind) return null
  const guidance = String(input.guidance ?? '')
  if (kind === 'origin') {
    const lead = shopLeadDaysFromGuidance(guidance)
    const unknown = !input.origin && asksWhereMade(input.text) ? ' Mẫu chưa ghi nước sản xuất nên em không dám khẳng định ạ.' : ''
    return lead ? { kind, body: `Dạ ${originSentence(guidance, lead, input.origin)} ạ.${unknown}`, zaloHref: null } : null
  }
  if (kind === 'email_required' && input.loginRequired === false) return null
  const contact = zaloContactFromShopGuidance(guidance)
  const href = input.zaloHref || contact.href
  if (!href) return null
  const dial = contact.dial ? ` số ${contact.dial}` : ''
  if (kind === 'real_photo') {
    return {
      kind,
      body: `Dạ ảnh trên web là ảnh sản phẩm của shop ạ. Anh/chị cần xem thêm ảnh chụp thì nhắn Zalo shop${dial} trong giờ hành chính, nhân viên gửi ảnh cho anh/chị ạ: ${href}`,
      zaloHref: href,
    }
  }
  const lead =
    kind === 'email_required'
      ? 'Dạ đặt trên web cần đăng nhập bằng email ạ. Anh/chị không tiện dùng email'
      : 'Dạ em xin lỗi vì anh/chị chưa đặt được trên web ạ. Anh/chị'
  return {
    kind,
    body: `${lead}${kind === 'email_required' ? ' thì' : ''} nhắn Zalo hoặc gọi shop${dial} trong giờ hành chính, nhân viên lên đơn giúp anh/chị ạ: ${href}`,
    zaloHref: href,
  }
}

/** Ảnh khách gửi chưa khớp đúng mẫu nào: nói thẳng, rồi mời chọn trong các mẫu gần giống. */
export function buildViNoExactPhotoMatchReply(
  typeLabel: string,
  address: string,
  followUp: string,
  alreadySaid: boolean
): string {
  if (alreadySaid) {
    return `Ảnh này em cũng chưa thấy đúng mẫu, em gửi thêm vài mẫu gần giống. Không có mẫu nào đúng thì ${address} gửi giúp em mã hoặc link sản phẩm để em tìm ạ.`
  }
  const pick = followUp.replace(/^\S+ chọn giúp em 1 mẫu trước/u, `Nếu đúng mẫu nào thì ${address} chọn giúp em`)
  return `Em chưa thấy đúng mẫu ${typeLabel} trong ảnh, đây là vài mẫu gần giống để ${address} tham khảo. ${pick}`
}

const CHANGE_FILLER = '(?:\\s+(?:cho|giúp|giùm|dùm|hộ|lại|được|tôi|mình|em|anh|chị|shop|e|a|c|m|mk))*'
const CHANGE_TO = '(?:\\s+(?:sang|qua|lấy|thành))'
const CHANGE_COLOR_RE = new RegExp(`(?:^|[^\\p{L}])đổi${CHANGE_FILLER}${CHANGE_TO}?\\s+(?:màu|mầu)(?=$|[^\\p{L}])`, 'iu')
const CHANGE_MODEL_RE = new RegExp(
  `(?:^|[^\\p{L}])đổi${CHANGE_FILLER}${CHANGE_TO}?\\s+(?:mẫu|kiểu|loại|đôi|chiếc|cái|sản\\s*phẩm)(?=$|[^\\p{L}])`,
  'iu'
)
const CHANGE_MY_MODEL_RE = new RegExp(
  `(?:^|[^\\p{L}])đổi\\s+(?:cho|giúp)\\s+(?:tôi|mình|em|anh|chị)${CHANGE_TO}\\s+(?:mẫu|kiểu|loại|đôi|chiếc|cái)\\s+(?:này|kia|khác)`,
  'iu'
)

/**
 * Khách muốn đổi màu hoặc đổi mẫu của đơn đã đặt. `hasOrder`: hội thoại đang có đơn đã tra.
 * Đổi size, hỏi chính sách trước khi mua, hàng đã nhận thì không vào đây.
 */
export function inboundTextAsksToChangePlacedOrder(raw: string, hasOrder: boolean): boolean {
  const text = normalizeCustomerMessageForInventorySearch(raw)
    .normalize('NFC')
    .replace(/\s*(?:đơn\s*(?:hàng\s*)?(?:này\s*)?)?(?:dh|đh)\s*\d{3,}/giu, '')
  if (!text || text.length > 300) return false
  const folded = foldVi(raw)
  const plainColor = /\bdoi\s+(?:(?:cho|giup|lai|minh|em|chi|anh)\s+)*(?:sang\s+|qua\s+)?mau\b/.test(folded) && !/[à-ỹđ]/iu.test(text)
  if (!CHANGE_COLOR_RE.test(text) && !CHANGE_MODEL_RE.test(text) && !plainColor) return false
  if (/\bdoi\s+(?:sang\s+|lai\s+|qua\s+)?(?:size|sz|co)\b|\b(?:neu|xem|coi|tu van|goi y)\b/.test(folded)) return false
  if (/\b(?:da nhan|nhan (?:duoc )?hang|mac thu|ve thu|rong qua|chat qua|(?:khong|ko|k) (?:vua|ung|thich))\b/.test(folded)) return false
  if (hasOrder || CHANGE_MY_MODEL_RE.test(text)) return true
  return /\b(?:moi|vua|da|lo|hom qua|hom nay|sang nay)\s+(?:dat|mua)\b|\b(?:dat|mua) roi\b|\bdon (?:hang|nay|cua)\b|\bdh\s*\d{3,}\b/.test(
    folded
  )
}

/** Không hứa đổi được. Đơn chưa gửi thì nhân viên xem và xác nhận qua Zalo. */
export function buildOrderChangeAnswer(input: {
  guidance: string | null | undefined
  zaloHref?: string | null
  orderCode?: string | null
}): { body: string; zaloHref: string } | null {
  const contact = zaloContactFromShopGuidance(input.guidance)
  const href = input.zaloHref || contact.href
  if (!href) return null
  const dial = contact.dial ? ` số ${contact.dial}` : ''
  const code = input.orderCode?.trim() ? `mã đơn ${input.orderCode.trim()}` : 'mã đơn'
  return {
    body: `Dạ đơn chưa gửi đi thì nhân viên xem có đổi màu hoặc mẫu được không rồi xác nhận với anh/chị ạ. Anh/chị nhắn Zalo hoặc gọi shop${dial} trong giờ hành chính, kèm ${code} và màu hoặc mẫu muốn đổi: ${href}`,
    zaloHref: href,
  }
}

const MEASURE_ASK_RES = [
  /\b(?:chieu (?:dai|rong|cao)|do (?:dai|rong|cao)|kich thuoc|so do|cao got|got cao|trong luong|rong vai|vong (?:nguc|eo|mong|dui)|dai (?:ao|vay|quan|dam|tay)|ong (?:quan )?rong|can nang (?:cua )?(?:ao|quan|giay|tui))\b.{0,60}\b(?:bao nhieu|bao nhiu|bnhieu|bnhiu|bn|may|the nao|khong|ko|k)\b/,
  /\b(?:xin|cho|can|co|gui)\b.{0,24}\b(?:chieu (?:dai|rong|cao)|kich thuoc|so do|dai (?:ao|vay|quan|dam)|cao got|trong luong)\b/,
  /\b(?:dai|rong|cao|nang)\s+(?:khoang\s+)?(?:bao nhieu|bao nhiu|bnhieu|bnhiu|bn|may)\b/,
]

/** Khách hỏi số đo của sản phẩm (dài áo, ống quần, cao gót, nặng bao nhiêu), không phải hỏi mình mặc size gì. */
export function inboundTextAsksProductMeasure(raw: string): boolean {
  const text = foldVi(String(raw ?? '').replace(/\[[^\]]*\]/g, ' ').replace(/https?:\/\/\S+/gi, ' '))
  if (!text || text.length > 300) return false
  if (/\b(?:size|sz|co)\s+(?:nao|gi)\b|\bvua (?:khong|ko|k)\b|\d\s*(?:kg|ki|ky)\b|\b1\s*m\s*\d|\bbang size\b/.test(text)) return false
  if (/\b(?:cao|nang) (?:bao nhieu|may)\b.{0,20}\b(?:mac|di) (?:duoc|dc|size|sz|vua)\b/.test(text)) return false
  if (/\b(?:tuong tu|mau khac|kieu khac)\b/.test(text)) return false
  return MEASURE_ASK_RES.some((re) => re.test(text))
}

const MISSING_MEASURE_RE =
  /(?:chưa|không)\s+(?:\p{L}+\s+){0,3}(?:ghi|có|thấy|dám\s*báo)(?=$|[^\p{L}])/iu

/** Khách hỏi số đo thì bỏ câu hỏi lại size. Kho chưa ghi số đo thì mời Zalo để nhân viên đo. */
export function finalizeProductMeasureReply(input: {
  message: string
  customerText: string
  guidance: string | null | undefined
  row: FashionFitQuestionRow | null | undefined
}): string {
  const contact = zaloContactFromShopGuidance(input.guidance)
  if (!contact.dial || !inboundTextAsksProductMeasure(input.customerText)) return input.message
  const kept = stripAlreadyKnownFitQuestions(input.message, input.row, {
    heightCm: 1,
    weightKg: 1,
    usualApparelSize: '-',
    shoeSizeEu: '-',
  }).trim()
  if (!MISSING_MEASURE_RE.test(kept) || /zalo/iu.test(kept) || !/[ạđơưăâê]/iu.test(kept)) return kept
  const who = input.message.match(/(?:^|[^\p{L}])(anh|chị)(?=[^\p{L}]|$)/iu)?.[1]?.toLocaleLowerCase('vi-VN') ?? 'anh/chị'
  const Who = who.charAt(0).toLocaleUpperCase('vi-VN') + who.slice(1)
  return `${kept}${/[.!?]$/.test(kept) ? '' : '.'} ${Who} nhắn Zalo hoặc gọi shop số ${contact.dial} trong giờ hành chính để nhân viên đo hoặc hỏi xưởng giúp ${who} ạ.`
}

/** Ghi chú cuối prompt cho đúng câu khách đang hỏi. Không hỏi các chuyện này thì rỗng. */
export function shopAnswerRulesPromptNote(input: {
  text: string
  guidance: string | null | undefined
  loginRequired: boolean
  asksRealPhoto: boolean
  priceHint?: string | null
  deposit?: DepositContext | null
  /** Nhánh chính sách: luôn đưa sẵn số tiền cọc vì AI hay tự nhắc tới cọc. */
  alwaysDeposit?: boolean
  origin?: string | null
  /** Hàng thanh lý có sẵn trong kho: không nói là hàng đặt từ nước ngoài về. */
  readyStock?: boolean
}): string {
  const guidance = String(input.guidance ?? '')
  const folded = foldVi(input.text)
  const contact = zaloContactFromShopGuidance(guidance)
  const zalo = contact.dial ? `nhắn Zalo hoặc gọi shop số ${contact.dial} trong giờ hành chính` : ''
  const notes: string[] = []
  if (input.asksRealPhoto) {
    notes.push(
      `Khách xin ảnh thật. Chat không có ảnh chụp thêm: nói ảnh trên web là ảnh sản phẩm${zalo ? `, cần ảnh chụp thêm thì ${zalo} để nhân viên gửi` : ''}. Không nói đã gửi, sẽ gửi hay đính kèm ảnh.`
    )
  }
  if (input.loginRequired && /\b(?:email|gmail|dang nhap|dang ky|tai khoan)\b/.test(folded)) {
    notes.push(
      `Đặt trên web cần đăng nhập bằng email. Cấm nói không cần email${zalo ? `. Khách không có email thì ${zalo} để nhân viên lên đơn` : ''}.`
    )
  }
  if (zalo && inboundTextAsksProductMeasure(input.text)) {
    notes.push(
      `Khách hỏi số đo sản phẩm. Thông tin sản phẩm có ghi thì báo đúng số đó. Không ghi thì nói thẳng mẫu này chưa ghi số đo đó, ${zalo} để nhân viên đo hoặc hỏi xưởng. Không ước lượng số. Không hỏi chiều cao, cân nặng hay size khách hay mặc.`
    )
  }
  const lead = shopLeadDaysFromGuidance(guidance)
  if (lead && !input.readyStock && inboundTextMentionsOrigin(input.text)) {
    notes.push(
      `Về nguồn hàng, nói đúng ý: ${originSentence(guidance, lead, input.origin)}. Cấm nói không phải hàng order.${input.origin ? '' : ' Mẫu chưa ghi nước sản xuất, không khẳng định sản xuất ở nước nào.'}`
    )
  }
  if (/\bship\s*(?:cod|code)\b|\bcod\b/.test(folded) && /\bCOD\b/.test(guidance)) {
    notes.push(
      '«Ship code» là COD. Shop có COD cho phần còn lại sau khi đặt cọc. Cấm nói shop chưa có hay chưa ghi dịch vụ COD.'
    )
  }
  const talksPayment = /\b(?:coc|thanh toan|tra truoc|tra tien|chuyen khoan|chuyen truoc|cod|ship|dat|mua|chot|lay)\b/.test(folded)
  if (talksPayment || input.alwaysDeposit) {
    const depositNote = depositPromptNote({
      guidance,
      deposit: input.deposit ?? buildDepositContext({ row: { price_hint: input.priceHint }, threadBodies: [] }),
      text: input.text,
    })
    if (depositNote) notes.push(depositNote)
  }
  return notes.length ? `\n\n[Bắt buộc theo chủ shop]\n${notes.map((note) => `- ${note}`).join('\n')}` : ''
}
