import { fetchCustomerCareMessageByIdPg, mergeCustomerCareMessageRawPayloadPatchPg } from '@/lib/db/customer-care-pg'
import { fetchPartnerPaymentSettingsFromPg } from '@/lib/db/messaging-partner-orders-pg'
import {
  fetchMessagingPartnerOwnerUserIdFromPg,
  fetchMessagingPartnersByIdsFromPg,
  listMessagingPartnerNotifyUserIdsFromPg,
} from '@/lib/db/messaging-partners-pg'
import { getAuthUserEmailFromPg } from '@/lib/db/auth-user-email-pg'
import { getPublicAppUrlForServer } from '@/lib/auth/public-app-url'
import { isSmtpConfigured } from '@/lib/email/smtp'
import {
  addOrderToPendingShopAdminEmailPg,
  openShopAdminEmailWindowPg,
  shopAdminEmailWasResentPg,
} from '@/lib/db/messaging-shop-admin-email-outbox-pg'
import { extractOrderCodesFromText } from '@/lib/messaging/partner-ai-bound-order'
import { deliverShopAdminEmail, SHOP_ADMIN_EMAIL_MERGE_MINUTES } from '@/lib/messaging/partner-shop-admin-email'
import { partnerShopEmailBrandName, shopEmailSubject } from '@/lib/messaging/partner-shop-email-brand'
import { normalizeCustomerMessageForInventorySearch } from '@/lib/messaging/partner-inventory-message-normalize'

const VN_MOBILE_RE = /(?:\+?84|0)(?:3|5|7|8|9)(?:[\s.\-()]*\d){8,10}/g
const MAILBOX_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i

function toLocalMobile(digits: string): string | null {
  const local = digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits
  return /^0(?:3|5|7|8|9)\d{8}$/.test(local) ? local : null
}

/** Mọi số di động Việt Nam trong tin. Không lấy mã mẫu, mã đơn. */
export function extractCustomerVnMobiles(raw: string): string[] {
  const text = normalizeCustomerMessageForInventorySearch(raw)
  if (!text) return []
  const found: string[] = []
  const re = new RegExp(VN_MOBILE_RE.source, 'g')
  let match: RegExpExecArray | null
  while ((match = re.exec(text))) {
    const local = toLocalMobile(match[0].replace(/\D+/g, ''))
    if (!local || found.includes(local)) continue
    found.push(local)
    if (found.length >= 3) break
  }
  return found
}

/** Số Zalo shop ghi trong ngữ cảnh hướng dẫn. Không lấy hotline hay SĐT khách. */
export function zaloContactFromShopGuidance(raw: string | null | undefined): { dial: string | null; href: string | null } {
  const text = String(raw ?? '')
  if (!text.trim()) return { dial: null, href: null }
  const re = /zalo/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(text))) {
    const after = text.slice(match.index, Math.min(text.length, match.index + 96))
    const url = after.match(/https?:\/\/(?:www\.)?zalo\.me\/[^\s)\]>,]+/i)?.[0] ?? null
    const fromUrl = url
      ? toLocalMobile((url.match(/zalo\.me\/(\+?\d{8,15})/i)?.[1] ?? '').replace(/\D+/g, ''))
      : null
    const dial = fromUrl || extractCustomerVnMobiles(after)[0] || null
    if (dial || url) {
      return {
        dial,
        href: url || (dial ? `https://zalo.me/${dial.replace(/^0/, '84')}` : null),
      }
    }
    const before = text.slice(Math.max(0, match.index - 48), match.index)
    const earlier = extractCustomerVnMobiles(before)[0] || null
    if (earlier) return { dial: earlier, href: `https://zalo.me/${earlier.replace(/^0/, '84')}` }
  }
  return { dial: null, href: null }
}

/**
 * Tin có SĐT nhưng đang tra đơn, hỏi chính sách hoặc chốt mua thì không đổi câu trả lời.
 * Chỉ nhánh làm rõ mới nhận số và hỏi khách đang xem gì. Zalo cá nhân đi nhánh riêng.
 */
export function phoneLeadShouldTakeConsultReply(input: {
  hasPhone: boolean
  orderStatusAsk: boolean
  policyAsk: boolean
  purchaseAsk: boolean
  clarifyOnly: boolean
}): boolean {
  return (
    input.hasPhone &&
    input.clarifyOnly &&
    !input.orderStatusAsk &&
    !input.policyAsk &&
    !input.purchaseAsk
  )
}

/** Xác nhận số và hỏi đang cần tư vấn gì — không menu loại hàng, không gắn Zalo. */
export function formatCustomerPhoneLeadReply(input: {
  phone: string
  zaloDial?: string | null
  zaloHref?: string | null
  sku?: string | null
  locale?: string | null
}): string {
  void input.zaloDial
  void input.zaloHref
  const loc = String(input.locale ?? '').trim().toLowerCase().slice(0, 8)
  const phone = input.phone.trim()
  const sku = input.sku?.trim() || ''
  if (loc.startsWith('en')) {
    if (sku) {
      return `I've noted ${phone}. I'm holding style ${sku} for you. Would you like the size, color, or price of this piece?`
    }
    return `I've noted ${phone}. If it's not urgent, tell me what you'd like advice on — a product code or a photo works too.`
  }
  if (loc.startsWith('zh')) {
    if (sku) {
      return `已记下号码 ${phone}。款号 ${sku} 我先帮您留着。您想先了解这款的尺码、颜色还是价格？`
    }
    return `已记下号码 ${phone}。不急的话，告诉我您想咨询哪一款，发商品编码或照片都可以。`
  }
  if (loc.startsWith('ja')) {
    if (sku) {
      return `${phone} を承りました。品番 ${sku} は押さえておきます。サイズ、色、価格のどれからご案内しましょうか。`
    }
    return `${phone} を承りました。急ぎでなければ、見たい商品を教えてください。品番か写真でも大丈夫です。`
  }
  if (loc.startsWith('ko')) {
    if (sku) {
      return `${phone} 번호 확인했습니다. ${sku} 상품은 제가 잡아 둘게요. 사이즈, 색상, 가격 중 어떤 걸 먼저 볼까요?`
    }
    return `${phone} 번호 확인했습니다. 급하지 않으시면 어떤 상품을 보고 싶으신지 알려 주세요. 상품 코드나 사진도 좋습니다.`
  }
  if (sku) {
    return `Dạ em nhận số ${phone} rồi ạ. Mẫu ${sku} em đang giữ giúp anh/chị. Về mẫu này, anh/chị muốn hỏi size, màu hay giá ạ?`
  }
  return `Dạ em nhận số ${phone} rồi ạ. Anh/chị đang muốn xem món gì cứ nói em, gửi mã hoặc ảnh cũng được ạ.`
}

export function formatPhoneLeadPromptNote(input: {
  phone: string
  zaloDial?: string | null
  zaloHref?: string | null
}): string {
  void input.phone
  void input.zaloDial
  void input.zaloHref
  return ''
}

type PhoneLeadRaw = {
  customer_phone?: unknown
  zalo_dial?: unknown
  zalo_href?: unknown
}

export function phoneLeadZaloFromRaw(raw: unknown): {
  customerPhone: string
  zaloDial: string | null
  zaloHref: string | null
} | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const block = (raw as { phone_lead_zalo?: unknown }).phone_lead_zalo
  if (!block || typeof block !== 'object' || Array.isArray(block)) return null
  const row = block as PhoneLeadRaw
  const customerPhone = typeof row.customer_phone === 'string' ? row.customer_phone.trim() : ''
  if (!toLocalMobile(customerPhone)) return null
  const zaloDial = typeof row.zalo_dial === 'string' && row.zalo_dial.trim() ? row.zalo_dial.trim() : null
  const zaloHref = typeof row.zalo_href === 'string' && row.zalo_href.trim() ? row.zalo_href.trim() : null
  return { customerPhone, zaloDial, zaloHref }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export async function listShopAdminEmails(partnerId: string): Promise<string[]> {
  const ids = await listMessagingPartnerNotifyUserIdsFromPg(partnerId)
  const ownerId = await fetchMessagingPartnerOwnerUserIdFromPg(partnerId)
  const userIds = [...new Set([...(ownerId ? [ownerId] : []), ...ids])]
  const emails: string[] = []
  for (const userId of userIds) {
    const email = (await getAuthUserEmailFromPg(userId))?.trim().toLowerCase() || ''
    if (MAILBOX_RE.test(email)) emails.push(email)
  }
  try {
    const settings = await fetchPartnerPaymentSettingsFromPg(partnerId)
    const notify = String(settings?.notify_email || '').trim().toLowerCase()
    if (MAILBOX_RE.test(notify)) emails.push(notify)
  } catch (e) {
    console.warn('[phone-lead] notify email', e instanceof Error ? e.message : e)
  }
  return [...new Set(emails)]
}

export type ShopEmailProduct = { sku: string | null; name: string | null; price: string | null; url: string | null }

/** Vì sao khách để số: hỏi đơn đã đặt, cần hỗ trợ sau mua, hay cần tư vấn mẫu. */
export type PhoneLeadTopic = 'order' | 'support' | 'consult'

const PHONE_LEAD_INTRO: Record<PhoneLeadTopic, string> = {
  order: 'Khách hỏi đơn đã đặt và để lại số trong chat.',
  support: 'Khách cần hỗ trợ và để lại số trong chat.',
  consult: 'Khách để lại số trong chat để được tư vấn.',
}

/** `code`: mã đơn khi hỏi đơn, mã mẫu khi tư vấn. */
export function phoneLeadSubject(topic: PhoneLeadTopic, code: string | null): string {
  if (topic === 'order') return code ? `Khách hỏi đơn ${code}` : 'Khách hỏi đơn hàng, để lại số'
  if (topic === 'support') return 'Khách cần hỗ trợ, để lại số'
  return code ? `Khách để lại số, cần tư vấn: ${code}` : 'Khách để lại số, cần tư vấn'
}

function phoneLeadDedupeKey(messageId: string): string {
  return `phone_lead:${messageId}`
}

/** Hỏi đơn, đơn quá hạn và hỗ trợ sau mua là một việc với nhân viên. */
function shopEmailGroup(kind: 'order_request' | 'consult' | 'order_help' | 'unreachable', conversationId: string): string {
  return `${kind}:${conversationId}`
}

function saidBefore(text: string, earlier: string[]): boolean {
  const norm = (raw: string) => raw.replace(/\s+/g, ' ').trim().toLowerCase()
  return earlier.some((line) => norm(line) === norm(text))
}

function shopEmailProductLines(product: ShopEmailProduct | null): string[] {
  if (!product) return ['Mẫu khách đang xem: chưa rõ, xem ảnh khách gửi trong cuộc chat']
  return [
    `Mẫu khách đang xem: ${[product.sku, product.name, product.price].filter(Boolean).join(' — ')}`,
    ...(product.url ? [`Trang sản phẩm: ${product.url}`] : []),
  ]
}

/** Khung chung: việc gì, số khách, các câu khách nhắn, nút mở cuộc chat. */
export function composeShopChatEmail(input: {
  shopName: string
  partnerId: string
  conversationId: string
  intro: string[]
  customerLines: string[]
  outro: string[]
}): { text: string; html: string } {
  const origin = getPublicAppUrlForServer().replace(/\/$/, '')
  const inbox = `${origin}/dashboard/messaging/inbox?partner=${encodeURIComponent(input.partnerId)}&conversation=${encodeURIComponent(input.conversationId)}`
  const said = input.customerLines.map((line) => line.trim().slice(0, 1500)).filter(Boolean)
  const text = [
    ...input.intro,
    '',
    'Khách nhắn:',
    ...(said.length ? said.map((line) => `- ${line}`) : ['(không có chữ)']),
    '',
    ...input.outro,
    `Mở cuộc chat: ${inbox}`,
    '',
    `— ${input.shopName}`,
  ].join('\n')
  const html = `${input.intro.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}<p><b>Khách nhắn:</b></p><ul>${(said.length ? said : ['(không có chữ)'])
    .map((line) => `<li>${escapeHtml(line).replace(/\n/g, '<br>')}</li>`)
    .join('')}</ul>${input.outro.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}<p><a href="${escapeHtml(inbox)}" style="display:inline-block;padding:10px 18px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:6px">Mở cuộc chat</a></p><p>— ${escapeHtml(input.shopName)}</p>`
  return { text, html }
}

/** Báo shop đơn quá hạn khách đang hỏi. Trả true khi có ít nhất một mail gửi được. */
export async function emailShopAdminsLateOrder(input: {
  partnerId: string
  conversationId: string
  orderCode: string
  orderedLabel: string
  daysSinceOrder: number
  statusLabel: string
  phones: string[]
  /** Các tin gần nhất của khách, cũ trước mới sau. */
  customerLines: string[]
  /** Mỗi đơn một lần mỗi ngày trong hội thoại. */
  noticeKey: string
}): Promise<boolean> {
  if (!input.orderCode || !isSmtpConfigured()) return false
  const dedupeKey = `late_order:${input.conversationId}:${input.noticeKey}`
  try {
    if (await shopAdminEmailWasResentPg(dedupeKey)) return true
    const recipients = await listShopAdminEmails(input.partnerId)
    if (!recipients.length) return false
    const partners = await fetchMessagingPartnersByIdsFromPg([input.partnerId])
    const shopName = partnerShopEmailBrandName(partners?.[0])
    const mail = composeShopChatEmail({
      shopName,
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      intro: [
        `Khách đang hỏi đơn ${input.orderCode}. Đơn đặt ngày ${input.orderedLabel}, đã ${input.daysSinceOrder} ngày.`,
        `Tình trạng trên hệ thống: ${input.statusLabel || 'không rõ'}.`,
        ...(input.phones.length ? [`Số khách: ${input.phones.join(', ')}`] : []),
      ],
      customerLines: input.customerLines,
      outro: ['Trợ lý đã xin lỗi và hẹn nhân viên báo lại trong giờ hành chính.'],
    })
    const result = await deliverShopAdminEmail({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: null,
      groupKey: shopEmailGroup('order_help', input.conversationId),
      dedupeKey,
      timing: 'now',
      recipients,
      fromName: shopName,
      subject: shopEmailSubject(shopName, `Đơn ${input.orderCode} quá hạn, khách đang hỏi`),
      ...mail,
      sentMark: null,
    })
    return result.sent
  } catch (e) {
    console.warn('[late-order] admin email', e instanceof Error ? e.message : e)
    return false
  }
}

/** Báo shop khách nhờ lên đơn trong chat. Trả true khi có ít nhất một mail gửi được. */
export async function emailShopAdminsOrderRequest(input: {
  partnerId: string
  conversationId: string
  messageId: string
  phones: string[]
  product: ShopEmailProduct | null
  /** Các tin gần nhất của khách, cũ trước mới sau. */
  customerLines: string[]
}): Promise<boolean> {
  if (!input.phones.length || !isSmtpConfigured()) return false
  try {
    const recipients = await listShopAdminEmails(input.partnerId)
    if (!recipients.length) return false
    const partners = await fetchMessagingPartnersByIdsFromPg([input.partnerId])
    const shopName = partnerShopEmailBrandName(partners?.[0])
    const mail = composeShopChatEmail({
      shopName,
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      intro: [
        'Khách muốn đặt hàng và để lại số trong chat. Đơn CHƯA được tạo trên web, cần gọi khách để chốt.',
        `Số khách: ${input.phones.join(', ')}`,
        ...shopEmailProductLines(input.product),
        'Màu, size, địa chỉ: theo lời khách nhắn dưới đây.',
      ],
      customerLines: input.customerLines,
      outro: [
        'Trợ lý đã hẹn khách: nhân viên gọi chốt đơn trong giờ hành chính. Xem lại cuộc chat trước khi gọi, khách có thể đổi màu, size sau email này.',
      ],
    })
    const result = await deliverShopAdminEmail({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      groupKey: shopEmailGroup('order_request', input.conversationId),
      dedupeKey: `order_request:${input.messageId}`,
      nothingNew: saidBefore(input.customerLines[input.customerLines.length - 1] ?? '', input.customerLines.slice(0, -1)),
      recipients,
      fromName: shopName,
      subject: shopEmailSubject(
        shopName,
        `Khách muốn đặt hàng, cần gọi chốt${input.product?.sku ? `: ${input.product.sku}` : ''}`
      ),
      ...mail,
      sentMark: ['order_request', 'emailed'],
    })
    return result.sent
  } catch (e) {
    console.warn('[order-request] admin email', e instanceof Error ? e.message : e)
    return false
  }
}

/** Khách không gọi, không nhắn được cho shop. Trả về đã có quản trị nhận thư hay chưa. */
export async function emailShopAdminsUnreachable(input: {
  partnerId: string
  conversationId: string
  messageId: string
  phones: string[]
  orderCode: string | null
  product: ShopEmailProduct | null
  /** Các tin gần nhất của khách, cũ trước mới sau. */
  customerLines: string[]
  /** Khách vừa gửi số để gọi lại: gửi ngay, không chờ gộp. */
  phoneReply: boolean
}): Promise<boolean> {
  if (!isSmtpConfigured()) return false
  try {
    const recipients = await listShopAdminEmails(input.partnerId)
    if (!recipients.length) return false
    const partners = await fetchMessagingPartnersByIdsFromPg([input.partnerId])
    const shopName = partnerShopEmailBrandName(partners?.[0])
    const mail = composeShopChatEmail({
      shopName,
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      intro: [
        'Khách báo gọi hoặc nhắn cho shop không được. Cần nhân viên chủ động liên hệ lại, và gọi thử số của shop xem có liên lạc được không.',
        `Số khách: ${input.phones.length ? input.phones.join(', ') : input.orderCode ? 'xem số trên đơn' : 'chưa có, trợ lý đã xin trong chat'}`,
        ...(input.orderCode ? [`Mã đơn: ${input.orderCode}`] : input.product ? shopEmailProductLines(input.product) : []),
      ],
      customerLines: input.customerLines,
      outro: ['Trợ lý đã xin lỗi và hẹn nhân viên liên hệ lại trong giờ hành chính.'],
    })
    const result = await deliverShopAdminEmail({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      groupKey: shopEmailGroup('unreachable', input.conversationId),
      dedupeKey: `unreachable:${input.messageId}`,
      timing: input.phoneReply ? 'now' : undefined,
      nothingNew: saidBefore(input.customerLines[input.customerLines.length - 1] ?? '', input.customerLines.slice(0, -1)),
      recipients,
      fromName: shopName,
      subject: shopEmailSubject(
        shopName,
        `Khách không liên lạc được với shop, cần gọi lại${input.orderCode ? `: đơn ${input.orderCode}` : ''}`
      ),
      ...mail,
      sentMark: ['shop_unreachable_emailed'],
    })
    return result.sent
  } catch (e) {
    console.warn('[shop-unreachable] admin email', e instanceof Error ? e.message : e)
    return false
  }
}

/** Báo shop một việc trên đơn đã đặt cần nhân viên xử lý. Trả true khi có ít nhất một mail gửi được. */
export async function emailShopAdminsOrderIssue(input: {
  partnerId: string
  conversationId: string
  messageId: string
  /** Việc gì, dùng cho tiêu đề và khoá chống trùng. */
  kind: string
  title: string
  facts: string[]
  phones: string[]
  /** Các tin gần nhất của khách, cũ trước mới sau. */
  customerLines: string[]
  /** Việc phải làm trước khi hàng gửi đi hoặc bưu tá giao lại: gửi ngay, không chờ gộp. */
  urgent: boolean
}): Promise<boolean> {
  if (!isSmtpConfigured()) return false
  const dedupeKey = `order_issue:${input.kind}:${input.messageId}`
  try {
    if (await shopAdminEmailWasResentPg(dedupeKey)) return true
    const recipients = await listShopAdminEmails(input.partnerId)
    if (!recipients.length) return false
    const partners = await fetchMessagingPartnersByIdsFromPg([input.partnerId])
    const shopName = partnerShopEmailBrandName(partners?.[0])
    const mail = composeShopChatEmail({
      shopName,
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      intro: [`${input.title}.`, ...input.facts, `Số khách: ${input.phones.length ? input.phones.join(', ') : 'xem số trên đơn'}`],
      customerLines: input.customerLines,
      outro: ['Trợ lý đã hẹn nhân viên trả lời khách trong giờ hành chính.'],
    })
    const result = await deliverShopAdminEmail({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      groupKey: shopEmailGroup('order_help', input.conversationId),
      dedupeKey,
      timing: input.urgent ? 'now' : undefined,
      recipients,
      fromName: shopName,
      subject: shopEmailSubject(shopName, input.title),
      ...mail,
      sentMark: ['order_issue_emailed'],
    })
    return result.sent
  } catch (e) {
    console.warn('[order-issue] admin email', e instanceof Error ? e.message : e)
    return false
  }
}

/** Tin đang gửi trong tiến trình này: cùng một tin được xử lý hai lần cũng chỉ gửi một thư. */
const phoneLeadSending = new Set<string>()

/** Gửi nội dung khách hỏi và SĐT tới mọi email quản trị của shop. Không đổi nhánh trả lời. */
export async function emailShopAdminsCustomerPhoneLead(input: {
  partnerId: string
  conversationId: string
  messageId: string
  customerText: string
  phones: string[]
  topic: PhoneLeadTopic
  product: ShopEmailProduct | null
  /** Các tin khách nhắn trước tin này, cũ trước mới sau. */
  earlierLines: string[]
}): Promise<void> {
  const phones = input.phones.map((p) => p.trim()).filter((p) => toLocalMobile(p))
  if (!phones.length || !isSmtpConfigured() || phoneLeadSending.has(input.messageId)) return
  phoneLeadSending.add(input.messageId)
  try {
    const existing = await fetchCustomerCareMessageByIdPg(input.messageId)
    const raw = existing?.raw_payload
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const done = raw as { phone_lead_emailed?: unknown; phone_lead_email_queued?: unknown }
      if (done.phone_lead_emailed === true || done.phone_lead_email_queued === true) return
    }
    const customerLines = [...input.earlierLines, input.customerText]
    /** Vừa báo khách này muốn đặt hàng: tin mới thuộc cùng việc đó. */
    if (
      input.topic === 'consult' &&
      (await openShopAdminEmailWindowPg(shopEmailGroup('order_request', input.conversationId), SHOP_ADMIN_EMAIL_MERGE_MINUTES))
    ) {
      const merged = await emailShopAdminsOrderRequest({ ...input, phones, customerLines })
      if (merged) await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, { phone_lead_email_queued: true })
      return
    }
    const recipients = await listShopAdminEmails(input.partnerId)
    if (!recipients.length) return
    const partners = await fetchMessagingPartnersByIdsFromPg([input.partnerId])
    const shopName = partnerShopEmailBrandName(partners?.[0])
    const orderCode = input.topic === 'consult' ? null : (extractOrderCodesFromText(input.customerText)[0] ?? null)
    const mail = composeShopChatEmail({
      shopName,
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      intro: [
        PHONE_LEAD_INTRO[input.topic],
        `Số khách: ${phones.join(', ')}`,
        ...(orderCode ? [`Mã đơn: ${orderCode}`] : []),
        ...(input.topic === 'consult' ? shopEmailProductLines(input.product) : []),
      ],
      customerLines,
      outro: [],
    })
    const result = await deliverShopAdminEmail({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      groupKey: shopEmailGroup(input.topic === 'consult' ? 'consult' : 'order_help', input.conversationId),
      dedupeKey: phoneLeadDedupeKey(input.messageId),
      /** Hỏi đơn: chờ tra đơn xong để có mã đơn, và nhường thư báo đơn quá hạn nếu có. */
      timing: input.topic === 'order' ? 'hold' : undefined,
      nothingNew: saidBefore(input.customerText, input.earlierLines),
      recipients,
      fromName: shopName,
      subject: shopEmailSubject(shopName, phoneLeadSubject(input.topic, orderCode ?? input.product?.sku ?? null)),
      ...mail,
      sentMark: ['phone_lead_emailed'],
    })
    if (result.queued) {
      await mergeCustomerCareMessageRawPayloadPatchPg(input.messageId, { phone_lead_email_queued: true })
    }
  } catch (e) {
    console.warn('[phone-lead] admin email', e instanceof Error ? e.message : e)
  } finally {
    phoneLeadSending.delete(input.messageId)
  }
}

/** Tra ra đơn sau khi khách để số: thư đang chờ có thêm mã đơn ở tiêu đề. */
export async function addFoundOrderToPhoneLeadEmail(input: {
  messageId: string
  orderCode: string
  statusLabel: string
}): Promise<void> {
  if (!input.orderCode) return
  const line = `Đơn mới nhất theo số này: ${input.orderCode}${input.statusLabel ? `, ${input.statusLabel}` : ''}. Trợ lý đã trả lời khách tình trạng đơn.`
  await addOrderToPendingShopAdminEmailPg({
    dedupeKey: phoneLeadDedupeKey(input.messageId),
    subject: phoneLeadSubject('order', input.orderCode),
    line,
    lineHtml: `<p>${escapeHtml(line)}</p>`,
  })
}
