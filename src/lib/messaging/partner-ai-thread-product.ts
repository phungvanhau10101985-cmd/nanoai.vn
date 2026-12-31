/**
 * Mẫu đang nói trong cuộc chat. Bộ phân loại chỉ đọc tin cuối của shop nên hay kết luận
 * «chưa rõ» dù phía trên có mẫu; khi đó hỏi lại một lần, lần này cho biết mẫu và vài tin gần nhất.
 * Phần đọc DB và gọi AI nằm ở `partner-ai-thread-product-run.ts`.
 */
import type { Database, Json } from '@/types/database.types'
import {
  createPartnerAiRouteDecision,
  type PartnerAiRouteDecision,
  type PartnerAiRouteIntent,
} from '@/lib/messaging/partner-ai-intent-router'
import {
  inventoryRowLooksLikeBagAccessory,
  stripAlreadyKnownFitQuestions,
  type FashionFitQuestionRow,
} from '@/lib/messaging/partner-ai-fit-question'
import { aiProductCardsFromPayload } from '@/lib/messaging/partner-ai-product-cards'

type InvRow = Database['public']['Tables']['messaging_partner_inventory']['Row']
export type ThreadLine = { direction: string; body: string; created_at: string; raw_payload: Json | null }

/** `talk`: đã nói tới ở trên. `page`: chưa nói mẫu nào, khách đang mở trang mẫu này. `photo`: mẫu giống ảnh khách gửi nhất. */
export type ThreadProduct = {
  row: Pick<InvRow, 'sku' | 'name' | 'category_l1' | 'category_l2' | 'category_l3'>
  from: 'talk' | 'page' | 'photo'
}

/** Mã mẫu ở trang khách đang mở, nằm trong địa chỉ khung chat của tin nhắn. */
export function pageSkuFromLandingUrl(url: string | null | undefined): string | null {
  try {
    const q = new URL(String(url ?? ''), 'https://x.invalid').searchParams
    if ((q.get('ctx_source') ?? 'widget_page') !== 'widget_page') return null
    const sku = (q.get('ctx_sku') ?? '').trim()
    return sku.length >= 2 && sku.length <= 64 ? sku : null
  } catch {
    return null
  }
}

function pageContextSku(raw: Json | null): string | null {
  const pc = (raw as { page_context?: { sku?: unknown } } | null)?.page_context
  return typeof pc?.sku === 'string' && pc.sku.trim().length >= 2 ? pc.sku.trim() : null
}

/** Mã mẫu gần nhất trong 12 tin trước, cùng thứ tự mà bước trả lời dùng để chọn mẫu. */
export function recentTalkedSku(prior: ThreadLine[]): string | null {
  for (const line of [...prior.slice(-12)].reverse()) {
    const own = pageContextSku(line.raw_payload)
    if (own) return own
    if (line.direction !== 'outbound' || !line.raw_payload) continue
    const cards = aiProductCardsFromPayload(line.raw_payload)
    if (cards.length === 1 && cards[0].sku?.trim()) return cards[0].sku.trim()
  }
  return null
}

const LIST_NOUN = '(?:mẫu|cái|chiếc|đôi|áo|quần|váy|đầm|túi|balo|giày|dép|boot|khăn|bộ|ảnh|hình)'
const LIST_ORDINAL_RE = new RegExp(
  `(?<!\\p{L})${LIST_NOUN}\\s+(?:${LIST_NOUN}\\s+)?(?:(đầu\\s+tiên|đầu(?!\\s*\\p{L})|thứ\\s+nhất)|(cuối(?:\\s+cùng)?)|thứ\\s+(hai|ba|tư|bốn|năm|sáu|\\d{1,2})|số\\s+(\\d{1,2}))(?![\\p{L}\\p{N}])`,
  'giu'
)
const ORDINAL_WORDS: Record<string, number> = { hai: 2, ba: 3, tư: 4, bốn: 4, năm: 5, sáu: 6 }

/** «Mình thích mẫu đầu tiên»: mã của mẫu đó trong danh sách shop vừa gửi. */
export function listedSkuByOrdinal(prior: ThreadLine[], text: string): string | null {
  const found = [...text.normalize('NFC').toLowerCase().matchAll(LIST_ORDINAL_RE)]
  if (!found.length) return null
  for (const line of [...prior.slice(-12)].reverse()) {
    const cards = line.direction === 'outbound' && line.raw_payload ? aiProductCardsFromPayload(line.raw_payload) : []
    if (cards.length > 1) {
      const spots = new Set(
        found.map(([, first, last, word, digits]) =>
          first ? 1 : last ? cards.length : word ? (ORDINAL_WORDS[word] ?? Number(word)) : Number(digits)
        )
      )
      return spots.size === 1 ? cards[[...spots][0] - 1]?.sku?.trim() || null : null
    }
    /** Sau danh sách đã nói riêng một mẫu hoặc khách gửi ảnh: không còn chắc «đầu tiên» là của danh sách. */
    if (cards.length === 1 || pageContextSku(line.raw_payload)) return null
    if (line.direction === 'inbound' && /^📷/u.test(line.body.trim())) return null
  }
  return null
}

/** Khách gửi ảnh hoặc shop vừa đưa nhiều mẫu: «mẫu này» không còn chắc là mẫu ở trang. */
export function threadHasOtherProductHints(prior: ThreadLine[]): boolean {
  return prior.some(
    (line) =>
      (line.direction === 'inbound' && /^📷/u.test(line.body.trim())) ||
      (line.direction === 'outbound' && line.raw_payload != null && aiProductCardsFromPayload(line.raw_payload).length > 1)
  )
}

/** Khách gửi ảnh mẫu khác sau mẫu đang nói mà shop chưa nhận ra ảnh là mẫu nào. */
export function photoSentAfterTalkedProduct(prior: ThreadLine[]): boolean {
  for (const line of [...prior].reverse()) {
    if (pageContextSku(line.raw_payload)) return false
    if (line.direction === 'inbound') {
      if (/^📷/u.test(line.body.trim())) return true
      continue
    }
    if (line.raw_payload && aiProductCardsFromPayload(line.raw_payload).length === 1) return false
  }
  return false
}

/** Nhánh cần xét lại khi biết mẫu. Mẫu ở trang thì xét cả tìm mẫu và mua: «Áo gile giá bao nhiêu». */
export function intentWorthRecheck(intent: PartnerAiRouteIntent | null, from: ThreadProduct['from']): boolean {
  if (intent === null || intent === 'clarify' || intent === 'similar_alternatives') return true
  return from !== 'talk' && (intent === 'new_product_search' || intent === 'purchase_or_order')
}

const RECHECK_SYSTEM = `Bạn đọc hội thoại giữa khách và shop thời trang bán online, rồi cho biết tin mới của khách nói về việc gì. Chỉ trả về một JSON hợp lệ: {"decision":"...","reason":"ngắn"}

Hệ thống đã biết «Mẫu đang nói». Câu hỏi tiếp không nêu tên mẫu thì hiểu là hỏi mẫu đó.

decision là một trong:
- follow_up_current_product: hỏi hoặc nói về mẫu đang nói. Gồm: trả lời điều shop vừa hỏi (size, chiều cao, cân nặng, tuổi, giới tính, màu); chỉ gửi số đo; hỏi giá, size, màu, chất liệu, kiểu dáng, kích thước, xuất xứ, còn hay hết hàng; mặc mùa nào, phối với gì; so với mẫu khác vừa nhắc; hỏi lại hoặc chê câu shop vừa trả lời; nói chưa đặt, chỉ đang hỏi thông tin; xin xem màu khác, bản khác (bản có lót, bản dày), bảng số đo hoặc ảnh người mặc của chính mẫu đang nói; nói size nào của mẫu đang nói không vừa; câu cụt, từ đệm («ồ», «thử», «?») khi shop vừa nói về mẫu.
- purchase_or_order: chốt lấy mẫu đang nói, hoặc hỏi cách đặt mua.
- policy_or_order_support: hỏi địa chỉ shop, giao hàng, cọc, đổi trả, hoặc đơn đã đặt.
- similar_alternatives: muốn xem mẫu khác giống hoặc thay cho mẫu đang nói, hoặc nêu điều mẫu đang nói không có (mỏng hơn, ngắn hơn, gót thấp hơn, chất liệu khác).
- new_product_search: muốn xem, tìm loại hàng khác với mẫu đang nói, hoặc nhờ gửi các mẫu để chọn.
- pause_or_close: cảm ơn, đồng ý xong, thôi không mua.
- clarify: không nói về mẫu. Gồm: xin kết bạn Zalo, xin gọi điện; không bấm được, không đăng nhập được, không gửi được ảnh; hỏi đang nói với người hay máy; bảo shop nhầm mẫu; nhắn nhầm; chữ vô nghĩa.

Tên loại hàng: khách gọi loại hàng trùng loại với mẫu đang nói rồi hỏi giá, size, kích thước, chất liệu, còn hàng thì là follow_up_current_product. Khách nói cần tìm, cho xem, có những mẫu nào, hoặc gọi loại hàng khác thì là new_product_search.`

const FROM_NOTE: Record<ThreadProduct['from'], string> = {
  talk: 'Mẫu này đã được nói tới trong hội thoại. Khách chỉ gọi («alo», «shop ơi») thì chọn follow_up_current_product.',
  photo: 'Khách vừa gửi ảnh, đây là mẫu giống ảnh nhất và shop vừa hỏi khách có phải mẫu này không. Khách hỏi «mẫu này», «cái này», hỏi giá, size, màu hoặc xác nhận đúng thì chọn follow_up_current_product. Khách bảo không phải mẫu này thì chọn clarify.',
  page: 'Hội thoại chưa nói tới mẫu nào, đây là mẫu ở trang khách đang mở. Khách chỉ chào, gọi, hoặc nói cần tư vấn chung thì chọn clarify.',
}

function transcriptForRecheck(prior: ThreadLine[]): string {
  const lines = prior.slice(-6).map((line) => {
    const cards = line.direction === 'outbound' && line.raw_payload ? aiProductCardsFromPayload(line.raw_payload) : []
    const names = cards.length ? ` [gửi kèm ${cards.length} mẫu: ${cards.slice(0, 3).map((c) => c.sku || c.name).join(', ')}]` : ''
    return `${line.direction === 'inbound' ? 'Khách' : 'Shop'}: ${line.body.replace(/\s+/g, ' ').trim().slice(0, 300)}${names}`
  })
  return lines.join('\n') || '(chưa có tin nào)'
}

export function buildThreadProductRecheckPrompt(input: {
  product: ThreadProduct
  prior: ThreadLine[]
  text: string
}): { system: string; user: string } {
  const { row, from } = input.product
  const kind = [row.category_l1, row.category_l2, row.category_l3].filter(Boolean).join(' > ')
  return {
    system: RECHECK_SYSTEM,
    user: `Mẫu đang nói: ${[row.sku, row.name].filter(Boolean).join(' — ')}${kind ? ` (loại: ${kind})` : ''}
${FROM_NOTE[from]}

Các tin gần nhất:
${transcriptForRecheck(input.prior)}

Tin mới của khách:
${input.text.trim().slice(0, 1000)}`,
  }
}

const RECHECK_INTENTS: readonly PartnerAiRouteIntent[] = [
  'follow_up_current_product',
  'purchase_or_order',
  'policy_or_order_support',
  'similar_alternatives',
  'new_product_search',
  'pause_or_close',
  'clarify',
]

export function parseThreadProductRecheck(text: string): PartnerAiRouteIntent | null {
  const found = text.match(/"decision"\s*:\s*"([a-z_]+)"/)?.[1]
  return RECHECK_INTENTS.find((intent) => intent === found) ?? null
}

/** «T 1442»: mã mẫu gõ rời, bước nhận mã trần không bắt được. */
export function spacedProductSku(text: string): string | null {
  const found = text.trim().match(/^([a-z])\s+(\d{4})[.!?]*$/iu)
  return found ? `${found[1].toUpperCase()}${found[2]}` : null
}

/** Quyết định mới, hoặc null khi giữ quyết định cũ. */
export function applyThreadProductRecheck(
  before: PartnerAiRouteIntent | null,
  after: PartnerAiRouteIntent | null
): PartnerAiRouteDecision | null {
  if (!after || after === before) return null
  /** Đã xếp vào tìm mẫu hoặc mua: chỉ đổi khi thật ra khách nói về chính mẫu ở trang. */
  if (before !== null && before !== 'clarify' && after !== 'follow_up_current_product' && after !== 'purchase_or_order') {
    return null
  }
  return createPartnerAiRouteDecision(after, { source: 'ai_classifier', reason: 'thread_product', confidence: 0.9 })
}

/** Tin nói về chính mẫu ở trang thì ghi mẫu vào tin, để lượt này và các lượt sau trả lời đúng mẫu. */
export function pageProductAnchorsIntent(intent: PartnerAiRouteIntent | null): boolean {
  return intent === 'follow_up_current_product' || intent === 'purchase_or_order' || intent === 'similar_alternatives'
}

export function threadProductPayload(product: ThreadProduct): Record<string, unknown> {
  return { thread_product: { sku: product.row.sku, name: String(product.row.name ?? '').slice(0, 160), from: product.from } }
}

/** Câu không nói về mẫu (Zalo, lỗi web, hỏi người hay máy): trả lời việc đó, vẫn nhớ mẫu đang nói. */
export function threadProductPromptNote(raw: unknown): string {
  const saved = (raw as { thread_product?: { sku?: unknown; name?: unknown; from?: unknown } } | null)?.thread_product
  if (!saved || typeof saved.sku !== 'string' || !saved.sku) return ''
  const label = [saved.sku, typeof saved.name === 'string' ? saved.name : ''].filter(Boolean).join(' — ')
  const opening =
    saved.from === 'page'
      ? `[Mẫu ở trang khách đang mở] ${label}
Phần này thay cho yêu cầu hỏi khách cần tư vấn sản phẩm gì:
- Khách chào, gọi hoặc cần tư vấn chung: hỏi khách cần hỏi gì về mẫu ${saved.sku} đang xem, hay muốn tìm loại khác. Không bảo khách gửi ảnh hoặc tên mẫu.`
      : `[Mẫu đang nói] ${label}
Phần này thay cho yêu cầu hỏi khách cần tư vấn sản phẩm gì:
- Trả lời đúng việc khách vừa nhắn trước. Không hỏi khách muốn xem món gì, không bảo khách gửi lại ảnh, mã hoặc tên mẫu. Khách bảo shop nhầm mẫu thì xin lỗi và hỏi đúng mẫu nào.`
  return `

${opening}
- Khách nói kết bạn Zalo hoặc nhờ gọi điện: mời khách để lại số điện thoại để nhân viên liên hệ về mẫu ${saved.sku} trong giờ hành chính. Không nói đã kết bạn, đã nhận lời mời hay đã gọi, vì em không làm được việc đó trong chat.
- Khách không bấm được, không đăng nhập hay đăng ký được: xin lỗi, mời khách để lại số điện thoại kèm màu và size muốn lấy, nhân viên liên hệ giúp đặt mẫu ${saved.sku}. Không hướng dẫn sửa lỗi máy.
- Khách không gửi được ảnh hoặc link: nói khách nhắn mã mẫu hay tả bằng chữ cũng được.`
}

const CONTACT_WORD_RE =
  /\b(?:sdt|dt|so|dien|thoai|phone|zalo|zl|kb|ket|ban|goi|call|lien|he|lh|ll|tu|van|tv|giup|dum|ho|cho|voi|qua|lai|cua|la|day|nay|nhe|nha|a|oi|di|de|minh|toi|tui|em|anh|chi|shop|ad|c|e|m)\b/g

/** Tin chỉ có số điện thoại, hoặc số kèm lời nhờ gọi, nhờ kết bạn Zalo: không phải size, không phải chốt mua. */
export function textIsOnlyPhoneContact(text: string): boolean {
  if (!/\d{3}/.test(text)) return false
  const rest = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\+?\d(?:[\s.-]?\d){8,11}/g, ' ')
    .replace(CONTACT_WORD_RE, ' ')
  return !/[\p{L}\p{N}]/u.test(rest)
}

const CONTACT_HOURS = 'trong giờ hành chính'

/** Khách để số: nói rõ đã chuyển cho nhân viên hay chưa, và nhắc đúng mẫu đang nói. */
export function buildPhoneLeadReply(input: {
  phone: string
  staffTold: boolean
  sku: string | null
  shopDial: string | null
}): string {
  const told = input.staffTold
    ? `Dạ em nhận số ${input.phone} rồi và đã chuyển cho nhân viên shop, nhân viên sẽ liên hệ anh/chị ${CONTACT_HOURS} ạ.`
    : `Dạ em nhận số ${input.phone} rồi ạ.${input.shopDial ? ` Anh/chị nhắn thêm Zalo ${input.shopDial} ${CONTACT_HOURS} để nhân viên hỗ trợ sớm nhé.` : ''}`
  return input.sku
    ? `${told} Trong lúc chờ, anh/chị cần hỏi thêm gì về mẫu ${input.sku} cứ nhắn em nhé.`
    : `${told} Anh/chị đang quan tâm mẫu nào thì gửi em mã hoặc ảnh, nhân viên sẽ tư vấn đúng mẫu đó ạ.`
}

/** Tin trước của khách có đúng số này: thư báo số đó tính cho cả tin nhắc lại. */
export function linesWithSamePhone(prior: ThreadLine[], phone: string): ThreadLine[] {
  const tail = phone.replace(/\D/g, '').slice(-9)
  if (tail.length < 9) return []
  return prior.filter((line) => line.direction === 'inbound' && line.body.replace(/\D/g, '').includes(tail))
}

/** Thư báo số khách đã đi, đang chờ gửi, hoặc đã nằm trong thư trước đó của chính cuộc chat. */
export function phoneLeadReachedStaff(raws: unknown[]): boolean {
  return raws.some((raw) => {
    const mark = raw as { phone_lead_emailed?: unknown; phone_lead_email_queued?: unknown } | null
    return mark?.phone_lead_emailed === true || mark?.phone_lead_email_queued === true
  })
}

const FIT_ASK_RE =
  /chiều\s*cao|cân\s*nặng|cao\s*bao\s*nhiêu|nặng\s*bao\s*nhiêu|(?:hay|thường)\s*mặc\s*(?:size|cỡ)|size\s*(?:\S+\s+)?(?:hay|thường)\s*mặc|đi\s*(?:size|cỡ)(?:\s*giày)?\s*(?:bao\s*nhiêu|nào|gì)/iu
const ASK_SHAPE_RE = /cho\s+(?:em|shop)|(?:em|shop)\s+xin|bao\s*nhiêu|(?<!\p{L})(?:gì|nào)(?!\p{L})|[?？]/iu
/** Khách đang nói về size hoặc số đo của mình: vẫn cần hỏi nốt phần còn thiếu. */
const CUSTOMER_FIT_TOPIC_RE =
  /size|\bsz\b|\bside\b|(?<!\p{L})(?:cỡ|vừa|chật|rộng|cao|nặng|cân|số\s*đo|chọn|chốt|lấy|đặt|mua)(?!\p{L})|\d\s*(?:kg|kí|ký|cm)|1\s*m\s*\d|(?<![\p{L}\p{N}])(?:xs|s|m|l|\d?x+l)(?![\p{L}\p{N}])|^\s*\d{2,3}\s*$/iu

/** «Nam 35 tuổi»: khách đang trả lời câu xin số đo nhưng chưa đủ, cần hỏi nốt. */
export function customerAnswersFitPartly(text: string): boolean {
  return /\d{1,2}\s*(?:tuổi|tuoi)(?!\p{L})/iu.test(text) || /^\s*(?:dạ\s+)?(?:nam|nữ)(?!\p{L})[^?]{0,20}$/iu.test(text)
}

function shopLineAsksFit(body: string): boolean {
  return body.split(/(?<=[.!?])\s+|\n/u).some((part) => FIT_ASK_RE.test(part) && ASK_SHAPE_RE.test(part))
}

/** Shop đã xin số đo, size cho đúng mẫu này rồi. */
export function fitAlreadyAskedForSku(lines: ThreadLine[], sku: string | null | undefined): boolean {
  const target = String(sku ?? '').trim().toUpperCase()
  if (!target) return false
  let talked = ''
  for (const line of lines) {
    if (line.direction === 'inbound') {
      talked = (pageContextSku(line.raw_payload) ?? talked).toUpperCase()
      continue
    }
    const cards = line.raw_payload ? aiProductCardsFromPayload(line.raw_payload) : []
    if (cards.length === 1 && cards[0].sku?.trim()) talked = cards[0].sku.trim().toUpperCase()
    if (talked === target && shopLineAsksFit(line.body)) return true
  }
  return false
}

/** Mỗi mẫu xin số đo một lần: đã xin mà khách hỏi việc khác thì chỉ trả lời việc đó. */
export function shouldHoldFitQuestion(input: {
  lines: ThreadLine[]
  row: (FashionFitQuestionRow & { sku?: string | null }) | null | undefined
  customerText: string
  purchase: boolean
}): boolean {
  if (!input.row || input.purchase || inventoryRowLooksLikeBagAccessory(input.row)) return false
  if (CUSTOMER_FIT_TOPIC_RE.test(input.customerText) || customerAnswersFitPartly(input.customerText)) return false
  return fitAlreadyAskedForSku(input.lines, input.row.sku)
}

export function holdFitQuestionPromptNote(hold: boolean): string {
  return hold
    ? `

[Đã xin số đo] Shop đã xin chiều cao, cân nặng hoặc size cho mẫu này ở trên. Lần này khách hỏi việc khác: chỉ trả lời việc đó, không xin lại số đo hay size.`
    : ''
}

export function dropHeldFitQuestion(message: string, row: FashionFitQuestionRow | null | undefined, hold: boolean): string {
  return hold
    ? stripAlreadyKnownFitQuestions(message, row, { heightCm: 1, weightKg: 1, usualApparelSize: '-', shoeSizeEu: '-' })
    : message
}
