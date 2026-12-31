import {
  fetchCustomerCareMessageByIdPg,
  fetchCustomerCareTranscriptLinesFromPg,
} from '@/lib/db/customer-care-pg'
import {
  extractOrderCodesFromText,
  findLatestBoundOrderSnapshot,
  inboundTextFollowsBoundOrder,
  inboundTextSwitchesOffBoundOrder,
  snapshotFromShippingHit,
  type PartnerBoundOrderSnapshot,
} from '@/lib/messaging/partner-ai-bound-order'
import { classifyNotOrderAsk } from '@/lib/messaging/partner-ai-order-ask-scope'
import { inboundTextOnlySaysOrderPlaced } from '@/lib/messaging/partner-ai-order-placed'
import { recentCustomerLines } from '@/lib/messaging/partner-ai-order-request'
import {
  emailShopAdminsOrderIssue,
  extractCustomerVnMobiles,
  zaloContactFromShopGuidance,
} from '@/lib/messaging/partner-ai-phone-lead'
import {
  askWantedSizeReply,
  askWhatToEditReply,
  cancelRefundLine,
  claimSaidText,
  classifyPlacedOrderAsk,
  compareClaimWithOrder,
  customsNeedOrderReply,
  customsReply,
  deliveryContactReply,
  deliveryTrouble,
  deliveryTroubleLine,
  depositProofReply,
  depositReply,
  editReply,
  inboundTextAsksCancelOrRefund,
  inboundTextGivesDeliveryContact,
  inboundTextGivesOrderIdentity,
  inboundTextSaysOrderNotArrived,
  inboundTextSaysOutOfStockAfterOrder,
  mismatchReply,
  orderIdentityReply,
  orderIssueFromPayload,
  orderNotFoundReply,
  orderVariantText,
  outOfStockReply,
  placedOrderStage,
  policyLineForMixedAsk,
  sameAsOrderReply,
  shortOrderSize,
  sizeChangeReply,
  textLooksLikeTransferProof,
  wantedSizeFromText,
  wrongItemReply,
  type OrderIssue,
  type PlacedOrderAsk,
} from '@/lib/messaging/partner-ai-placed-order-care'
import {
  inboundTextLooksLikeOrderStatusAsk,
  inboundTextLooksLikeShopPolicyAsk,
} from '@/lib/messaging/partner-ai-purchase-intent'
import {
  inboundTextAsksToChangePlacedOrder,
  shopLeadDaysFromGuidance,
  withShopLeadDays,
} from '@/lib/messaging/partner-ai-shop-answer-rules'
import { shopReportedUnreachable } from '@/lib/messaging/partner-ai-shop-unreachable'
import { resolveOrderTimingReply } from '@/lib/messaging/partner-order-late-notice'
import { inboundTextAsksHowLongForPlacedOrder } from '@/lib/messaging/partner-order-lateness'
import {
  extractShippingLookupQuery,
  extractShippingLookupQueryFromThread,
  formatShippingLookupCustomerReply,
  lookupPartnerShippingFromPg,
  type PartnerShippingLookupHit,
  type ShippingLookupQuery,
} from '@/lib/messaging/partner-shipping-lookup'

const EMAIL_WAIT_MS = 10_000
const WITHIN_MS = 24 * 3_600_000

type Line = NonNullable<Awaited<ReturnType<typeof fetchCustomerCareTranscriptLinesFromPg>>>[number]

export type PlacedOrderCare = {
  body: string
  boundOrder: PartnerBoundOrderSnapshot | null
  payload: Record<string, unknown>
  /** Đã gửi email cho quản trị trong lượt này. */
  emailed: boolean
  /** Việc phải nói chuyện với người shop: kèm nút Zalo. */
  needsZalo?: boolean
}

async function priorLines(conversationId: string, messageId: string): Promise<Line[]> {
  const lines = (await fetchCustomerCareTranscriptLinesFromPg(conversationId, 24)) ?? []
  const current = await fetchCustomerCareMessageByIdPg(messageId)
  return current ? lines.filter((line) => line.created_at < current.created_at) : lines
}

const isInbound = (line: Line) => line.direction === 'inbound'

function lastOutbound(lines: Line[]): Line | null {
  return [...lines].reverse().find((line) => !isInbound(line)) ?? null
}

/** Việc khách vừa nhờ, khi tin này chỉ là mã đơn hoặc số điện thoại shop đã xin. */
function askBeforeOrderId(lines: Line[]): PlacedOrderAsk | null {
  const recent = lines.filter((line) => isInbound(line) && Date.now() - Date.parse(line.created_at) < WITHIN_MS).slice(-4)
  for (const line of recent.reverse()) {
    if (classifyNotOrderAsk(line.body)) continue
    const ask = classifyPlacedOrderAsk(line.body)
    if (ask && ask.kind !== 'claim' && ask.kind !== 'edit') return ask
  }
  return null
}

/** Size khách đã nói cho đơn này ở các tin trước, chỉ lấy trong câu nói về đơn. */
function sizeSaidBefore(lines: Line[], orderCode: string): string | null {
  for (const line of [...lines].reverse()) {
    if (!isInbound(line)) {
      const issue = orderIssueFromPayload(line.raw_payload)
      if (issue?.order_code === orderCode && issue.wanted) return issue.wanted
      continue
    }
    if (Date.now() - Date.parse(line.created_at) > WITHIN_MS) break
    if (/quan\s*tâm\s*mẫu/iu.test(line.body)) break
    const ask = classifyPlacedOrderAsk(line.body)
    if (ask?.kind === 'size_change' && ask.wanted) return ask.wanted
    if (ask?.kind === 'claim' && ask.size) return ask.size
  }
  return null
}

/** Hai bên vẫn đang nói về đơn này, khách chưa chuyển sang xem mẫu khác. */
function orderIsTopic(lines: Line[], orderCode: string): boolean {
  let shopTurns = 0
  for (const line of [...lines].reverse()) {
    if (isInbound(line)) {
      if (/quan\s*tâm\s*mẫu|📷/iu.test(line.body)) return false
      continue
    }
    const raw = (line.raw_payload ?? {}) as { bound_order?: { order_code?: unknown } }
    if (raw.bound_order?.order_code === orderCode || line.body.includes(orderCode)) return true
    shopTurns += 1
    if (shopTurns >= 4) return false
  }
  return false
}

export async function resolvePlacedOrderCare(input: {
  partnerId: string
  conversationId: string
  messageId: string
  text: string
  guidance: string | null | undefined
  /** Shop vừa xin số điện thoại hoặc mã đơn để tra. */
  askedForOrderId: (shopBody: string | null) => boolean
  hasImage: boolean
}): Promise<PlacedOrderCare | null> {
  const { text } = input
  const outOfStock = inboundTextSaysOutOfStockAfterOrder(text)
  if (input.hasImage && !outOfStock) return null
  const prior = await priorLines(input.conversationId, input.messageId)
  const shopDial = zaloContactFromShopGuidance(input.guidance).dial
  const dial = shopReportedUnreachable(prior) ? null : shopDial
  const bound = findLatestBoundOrderSnapshot(prior)
  const codes = extractOrderCodesFromText(text)

  if (outOfStock) {
    return {
      body: outOfStockReply(dial, codes[0] ?? bound?.order_code ?? null),
      boundOrder: null,
      payload: {},
      emailed: false,
      needsZalo: Boolean(dial),
    }
  }

  const customerLines = recentCustomerLines([...prior, { direction: 'inbound', body: text, created_at: new Date().toISOString() }])
  const phones = [...new Set(customerLines.flatMap(extractCustomerVnMobiles))].filter((phone) => phone !== shopDial)
  let emailed = false
  const notify = async (kind: string, title: string, facts: string[], urgent: boolean): Promise<boolean> => {
    const sent = await Promise.race([
      emailShopAdminsOrderIssue({
        partnerId: input.partnerId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        kind,
        title,
        facts,
        phones,
        customerLines,
        urgent,
      }),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), EMAIL_WAIT_MS)),
    ])
    emailed = emailed || sent
    return sent
  }
  const reply = (body: string, issue: OrderIssue | null, order: PartnerBoundOrderSnapshot | null, extra?: Record<string, unknown>): PlacedOrderCare => ({
    body,
    boundOrder: order,
    payload: { ...(extra ?? {}), ...(issue ? { order_issue: issue } : {}) },
    emailed,
  })
  const issues = prior.filter((line) => !isInbound(line)).map((line) => orderIssueFromPayload(line.raw_payload))
  const toldBefore = (match: (issue: OrderIssue) => boolean) => issues.some((issue) => Boolean(issue?.notified && match(issue)))

  const shopLast = lastOutbound(prior)
  const pending = orderIssueFromPayload(shopLast?.raw_payload)
  const hasOrderId = codes.length > 0 || extractCustomerVnMobiles(text).length > 0

  if (pending?.awaiting === 'contact' && !codes.length && inboundTextGivesDeliveryContact(text)) {
    const notified = await notify(
      'contact',
      `Đơn ${pending.order_code} ${pending.kind === 'returning' ? 'đang chuyển hoàn' : 'giao chưa được'}, khách gửi cách liên hệ`,
      ['Khách vừa trả lời số đang dùng hoặc giờ nhận hàng, xem tin cuối bên dưới.'],
      true
    )
    return reply(
      deliveryContactReply(pending.order_code, { notified, dial }),
      { kind: pending.kind, order_code: pending.order_code, notified },
      bound?.order_code === pending.order_code ? bound : null
    )
  }
  if (pending?.awaiting === 'identity' && !hasOrderId && inboundTextGivesOrderIdentity(text)) {
    const notified = await notify('identity', `Cần tìm đơn cho khách${pending.order_code ? `: ${pending.order_code}` : ''}`, ['Khách vừa gửi tên hoặc ngày đặt, xem tin cuối bên dưới.'], true)
    return reply(orderIdentityReply({ notified, dial }), { kind: 'not_found', order_code: pending.order_code, notified }, null)
  }

  const notOrder = classifyNotOrderAsk(text)
  let ask: PlacedOrderAsk | null = notOrder ? null : classifyPlacedOrderAsk(text)
  if (pending?.awaiting === 'size' && (!ask || ask.kind === 'claim')) {
    const wanted = wantedSizeFromText(text, { bare: true })
    if (wanted) ask = { kind: 'size_change', wanted }
  }
  const editing = pending?.awaiting === 'edit' && !ask && !notOrder && text.length <= 240 && !text.includes('?')

  const active = bound && !inboundTextSwitchesOffBoundOrder(text, bound) ? bound : null
  if (inboundTextAsksToChangePlacedOrder(text, Boolean(active)) && (ask?.kind !== 'size_change' || /(?<!\p{L})(?:màu|mầu|mẫu)(?!\p{L})/iu.test(text))) {
    return null
  }
  /** Tin gửi số hoặc mã đơn: khách đã nói việc cần làm ở tin trước, hoặc nói kèm là đã đặt mà chưa thấy hàng. */
  const askedEarlier = hasOrderId && !ask ? askBeforeOrderId(prior) : null
  const statusAsk =
    !notOrder &&
    (inboundTextLooksLikeOrderStatusAsk(text) ||
      Boolean(askedEarlier && text.length <= 80) ||
      (hasOrderId && inboundTextSaysOrderNotArrived(text)) ||
      inboundTextOnlySaysOrderPlaced(text) ||
      (hasOrderId && input.askedForOrderId(shopLast?.body ?? null)) ||
      Boolean(active && (inboundTextFollowsBoundOrder(text, active) || inboundTextAsksHowLongForPlacedOrder(text))))
  if (!ask && !statusAsk && !editing) return null
  if (ask?.kind === 'claim' && !(active && orderIsTopic(prior, active.order_code))) {
    ask = null
    if (!statusAsk) return null
  }
  if (!active && !hasOrderId && inboundTextLooksLikeShopPolicyAsk(text)) return null
  if (!ask) ask = askedEarlier

  let query: ShippingLookupQuery | null = codes.length || !active ? extractShippingLookupQuery(text, { allowPhone: !active }) : null
  if (!query && active) query = { type: 'order_code', value: active.order_code }
  if (!query) {
    query = extractShippingLookupQueryFromThread(
      prior.filter(isInbound).slice(-7).reverse().map((line) => line.body),
      { allowPhone: true }
    )
  }
  if (!query) {
    return ask?.kind === 'customs' && /đơn|\bdon\b/iu.test(text) ? reply(customsNeedOrderReply(), null, null) : null
  }

  const live = await lookupPartnerShippingFromPg(input.partnerId, query)
  if (!live) return null
  if (!live.ok) {
    const searchable = query.type === 'phone' || query.type === 'ems_code' || /^D[HC]\d+$/.test(query.value)
    if (live.httpStatus !== 404 || !searchable) return null
    const byPhone = query.type === 'phone'
    const repeated = toldBefore((issue) => issue.kind === 'not_found')
    const what = byPhone ? 'theo số điện thoại khách gửi' : query.value
    const notified =
      repeated || (await notify('not_found', `Khách hỏi đơn nhưng hệ thống không thấy: ${what}`, ['Cần nhân viên tìm đơn và trả lời khách.'], false))
    return reply(
      orderNotFoundReply({ code: byPhone ? null : query.value, byPhone, notified, dial, repeated }),
      { kind: 'not_found', order_code: byPhone ? '' : query.value, awaiting: 'identity', notified },
      null
    )
  }

  const { hit } = live
  const snap = snapshotFromShippingHit(hit, active?.source ?? 'shipping_lookup')
  const code = hit.orderCode
  if (!snap || !code) return null
  const stage = placedOrderStage(hit)
  if (stage === 'closed') return null
  const status = `Tình trạng trên hệ thống: ${hit.statusLabel || hit.status || 'không rõ'}.`
  const system = `Đơn đang ghi: ${hit.items.map((item) => `${item.product_name}${item.product_sku ? ` (${item.product_sku})` : ''}, ${orderVariantText([item]) || 'không ghi size, màu'}`).join('; ')}.`

  if (editing) {
    const notified = await notify('edit', `Khách nhờ sửa đơn ${code}`, [status, system], true)
    return reply(editReply(code, { notified, dial }), { kind: 'edit', order_code: code, notified }, snap)
  }

  if (ask?.kind === 'size_change' || ask?.kind === 'edit') {
    const wanted = (ask.kind === 'size_change' ? ask.wanted : null) ?? sizeSaidBefore(prior, code)
    if (!wanted) {
      if (ask.kind === 'edit') {
        const repeated = toldBefore((issue) => issue.kind === 'edit' && issue.order_code === code)
        return repeated
          ? reply(editReply(code, { notified: true, dial }), { kind: 'edit', order_code: code, notified: true }, snap)
          : reply(askWhatToEditReply(code), { kind: 'edit', order_code: code, awaiting: 'edit' }, snap)
      }
      return reply(askWantedSizeReply(code, hit.items), { kind: 'size_change', order_code: code, awaiting: 'size' }, snap)
    }
    if (hit.items.length === 1 && shortOrderSize(hit.items[0].selected_size) === wanted) {
      return reply(sameAsOrderReply(code, hit.items), null, snap)
    }
    const saysReceived = /(?<!\p{L})đã\s*nhận/iu.test(text)
    const changeStage = saysReceived && stage === 'shipping' ? 'received' : stage
    const repeated = toldBefore((issue) => (issue.kind === 'size_change' || issue.kind === 'mismatch') && issue.order_code === code && issue.wanted === wanted)
    const notified =
      repeated ||
      (await notify(
        'size_change',
        changeStage === 'received' ? `Khách muốn đổi size đơn ${code} đã nhận, sang size ${wanted}` : `Khách muốn sửa size đơn ${code} sang size ${wanted}`,
        [status, system, `Khách muốn: size ${wanted}.`],
        changeStage !== 'received'
      ))
    return reply(
      sizeChangeReply({
        orderCode: code,
        stage: changeStage,
        items: hit.items,
        wanted,
        exchangeOnce: /đổi\s*size\s*1\s*lần/iu.test(String(input.guidance ?? '')),
        notified,
        dial,
        repeated,
      }),
      { kind: 'size_change', order_code: code, wanted, notified },
      snap
    )
  }

  if (ask?.kind === 'claim') {
    const match = compareClaimWithOrder(ask, hit.items)
    if (match.size === 'differs' || match.color === 'differs') {
      const wanted = ask.size ?? sizeSaidBefore(prior, code)
      const said = claimSaidText({ ...ask, size: wanted })
      /** Màu khách nói mà thư trước chưa ghi thì phải báo thêm. */
      const colorTold = (issue: OrderIssue) => !ask?.color || match.color === 'same' || issue.color === ask.color
      const repeated = toldBefore(
        (issue) => (issue.kind === 'mismatch' || issue.kind === 'size_change') && issue.order_code === code && (!wanted || issue.wanted === wanted) && colorTold(issue)
      )
      const notified = repeated || (await notify('mismatch', `Đơn ${code} ghi khác lời khách: khách nói ${said}`, [status, system], true))
      return reply(
        mismatchReply({ orderCode: code, items: hit.items, said, notified, dial, repeated }),
        { kind: 'mismatch', order_code: code, ...(wanted ? { wanted } : {}), ...(ask.color ? { color: ask.color } : {}), notified },
        snap
      )
    }
    if (match.size === 'same' || match.color === 'same') return reply(sameAsOrderReply(code, hit.items), null, snap)
    return null
  }

  if (ask?.kind === 'wrong_item') {
    const repeated = toldBefore((issue) => issue.kind === 'wrong_item' && issue.order_code === code)
    const notified = repeated || (await notify('wrong_item', `Khách báo nhận hàng không đúng, đơn ${code}`, [status, system], true))
    return reply(wrongItemReply(code, { notified, dial }), { kind: 'wrong_item', order_code: code, notified }, snap)
  }

  const lead = shopLeadDaysFromGuidance(input.guidance)
  const timingFor = () =>
    resolveOrderTimingReply({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      hit,
      lead,
      guidance: input.guidance,
      customerText: text,
    })

  const policyLine = policyLineForMixedAsk(text, input.guidance)
  const withPolicy = (body: string) => [body, policyLine].filter(Boolean).join('\n')

  if (stage === 'waiting_deposit') {
    const told = issues.filter((issue) => issue?.kind === 'deposit' && issue.order_code === code && issue.notified)
    const paid = ask?.kind === 'paid' || told.length > 0
    const repeated = told.length > 0
    const proofSent = told.some((issue) => !issue?.awaiting)
    const notified = repeated || (paid && (await notify('deposit', `Khách nói đã chuyển cọc đơn ${code}, hệ thống vẫn chờ cọc`, [status, system, 'Cần đối chiếu khoản chuyển của khách.'], false)))
    return reply(
      withPolicy(depositReply({ orderCode: code, items: hit.items, paid, depositAmount: hit.depositAmount, notified, dial, repeated, proofSent })),
      { kind: 'deposit', order_code: code, ...(proofSent ? {} : { awaiting: 'proof' as const }), notified },
      snap
    )
  }

  const trouble = deliveryTrouble(hit)
  if (trouble) {
    const notified =
      toldBefore((issue) => issue.kind === trouble.kind && issue.order_code === code) ||
      (await notify(
        trouble.kind,
        trouble.kind === 'returning' ? `Đơn ${code} đang chuyển hoàn, khách đang hỏi` : `Đơn ${code} bưu tá giao chưa được, khách đang hỏi`,
        [status, `Bưu điện ghi: ${hit.emsEvents[0]?.description || hit.emsStatus}.`, ...(hit.trackingNumber ? [`Mã vận đơn: ${hit.trackingNumber}.`] : [])],
        true
      ))
    return reply(
      withPolicy(formatShippingLookupCustomerReply(hit, 'vi', deliveryTroubleLine(trouble, code, { notified, dial }))),
      { kind: trouble.kind, order_code: code, awaiting: 'contact', notified },
      snap
    )
  }

  if (ask?.kind === 'customs' && stage !== 'received') {
    const timing = await timingFor()
    return reply(customsReply(hit, timing?.line), null, snap, timing?.payload)
  }

  /** Vừa hỏi đơn vừa hỏi đổi size, kiểm hàng, hủy đơn: trả lời đủ cả hai. */
  const cancelAsk = inboundTextAsksCancelOrRefund(text)
  if (!policyLine && !cancelAsk) return null
  const timing = await timingFor()
  const base = withPolicy(withShopLeadDays(formatShippingLookupCustomerReply(hit, 'vi', timing?.line), lead))
  if (!cancelAsk) return reply(base, null, snap, timing?.payload)
  const notified =
    toldBefore((issue) => issue.kind === 'cancel_refund' && issue.order_code === code) ||
    (await notify('cancel_refund', `Khách nói tới hủy đơn, hoàn tiền: đơn ${code}`, [status, system], false))
  return reply(`${base}\n${cancelRefundLine(code, { notified, dial })}`, { kind: 'cancel_refund', order_code: code, notified }, snap, timing?.payload)
}

/** Khách nhờ đổi màu, đổi mẫu đơn đã đặt: vẫn mời Zalo, kèm email cho quản trị. */
export async function emailPlacedOrderVariantChange(input: {
  partnerId: string
  conversationId: string
  messageId: string
  text: string
  guidance: string | null | undefined
  order: { order_code: string; status_label: string; items: PartnerShippingLookupHit['items'] } | null
}): Promise<boolean> {
  const prior = await priorLines(input.conversationId, input.messageId)
  const shopDial = zaloContactFromShopGuidance(input.guidance).dial
  const customerLines = recentCustomerLines([...prior, { direction: 'inbound', body: input.text, created_at: new Date().toISOString() }])
  const phones = [...new Set(customerLines.flatMap(extractCustomerVnMobiles))].filter((phone) => phone !== shopDial)
  const order = input.order
  return Promise.race([
    emailShopAdminsOrderIssue({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      kind: 'variant_change',
      title: order ? `Khách muốn đổi màu hoặc mẫu đơn ${order.order_code}` : 'Khách muốn đổi màu hoặc mẫu đơn đã đặt, chưa rõ mã đơn',
      facts: order
        ? [
            `Tình trạng trên hệ thống: ${order.status_label || 'không rõ'}.`,
            `Đơn đang ghi: ${order.items.map((item) => `${item.product_name}, ${orderVariantText([item]) || 'không ghi size, màu'}`).join('; ')}.`,
          ]
        : [],
      phones,
      customerLines,
      /** Thư đầu đi ngay để kịp trước khi gửi hàng, khách nhắc lại thì gộp. */
      urgent: !prior.some((line) => !isInbound(line) && /đổi màu hoặc mẫu/iu.test(line.body)),
    }),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), EMAIL_WAIT_MS)),
  ])
}

/** Shop vừa xin ảnh chuyển khoản mà khách gửi ảnh: nhận ảnh và báo quản trị, không đem ảnh đi tìm mẫu. */
export async function resolveAwaitedDepositProof(input: {
  partnerId: string
  conversationId: string
  messageId: string
  caption: string
  guidance: () => Promise<string | null | undefined>
  readText: () => Promise<string>
}): Promise<{ body: string; payload: Record<string, unknown> } | null> {
  const prior = await priorLines(input.conversationId, input.messageId)
  const shopLast = lastOutbound(prior)
  const pending = orderIssueFromPayload(shopLast?.raw_payload)
  if (!shopLast || pending?.kind !== 'deposit' || pending.awaiting !== 'proof') return null
  if (Date.now() - Date.parse(shopLast.created_at) > WITHIN_MS) return null
  if (/quan\s*tâm\s*mẫu|(?<!\p{L})(?:mẫu|đôi|áo|quần|váy|giày|túi)\s*(?:này|kia)/iu.test(input.caption)) return null
  const ocr = await input.readText()
  if (ocr.trim() ? !textLooksLikeTransferProof(ocr) : Boolean(input.caption.trim())) return null
  const guidance = await input.guidance()
  const shopDial = zaloContactFromShopGuidance(guidance).dial
  const customerLines = recentCustomerLines([
    ...prior,
    { direction: 'inbound', body: `(ảnh) ${input.caption}`.trim(), created_at: new Date().toISOString() },
  ])
  const notified = await Promise.race([
    emailShopAdminsOrderIssue({
      partnerId: input.partnerId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      kind: 'deposit_proof',
      title: `Khách gửi ảnh chuyển cọc đơn ${pending.order_code}, cần đối chiếu`,
      facts: ['Ảnh nằm trong cuộc chat. Hệ thống vẫn đang để đơn này chờ cọc.'],
      phones: [...new Set(customerLines.flatMap(extractCustomerVnMobiles))].filter((phone) => phone !== shopDial),
      customerLines,
      urgent: true,
    }),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), EMAIL_WAIT_MS)),
  ])
  const bound = findLatestBoundOrderSnapshot(prior)
  return {
    body: depositProofReply(pending.order_code, { notified, dial: shopReportedUnreachable(prior) ? null : shopDial }),
    payload: {
      order_issue: { kind: 'deposit', order_code: pending.order_code, notified },
      ...(bound?.order_code === pending.order_code ? { bound_order: bound } : {}),
    },
  }
}
