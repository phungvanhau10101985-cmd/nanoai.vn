/** Nhắc khách bỏ giỏ / chưa cọc cho shop đã bật chương trình. Cron gọi mỗi 15 phút. */
import { getPgPool, isPgConfigured } from '@/lib/db/pool'
import {
  PARTNER_CART_REMINDER_PROMO_CODE,
  claimReminderFromPg,
  countReminderBacklogSinceFromPg,
  customerHadRecentReminderOfferFromPg,
  deletePromotionGrantFromPg,
  depositOrdersStillWaitingFromPg,
  fetchDepositReminderLinesFromPg,
  fetchPartnerCustomerReminderSettingsFromPg,
  fetchReminderLogsFromPg,
  finishReminderFromPg,
  listCartReminderCandidatesFromPg,
  listDepositReminderOrdersFromPg,
  listPartnerCustomerReminderEnabledIdsFromPg,
  promotionGrantIsActiveFromPg,
  setPartnerOrderDepositOffersFromPg,
  updateReminderLogOfferFromPg,
  type CartReminderCandidate,
  type DepositReminderOrder,
  type PartnerCustomerReminderSettings,
} from '@/lib/db/messaging-partner-customer-reminders-pg'
import {
  fetchActivePromotionGrantsForCustomerFromPg,
  fetchPartnerPromotionByCodeFromPg,
  grantPromotionToCustomerFromPg,
  validatePromotionCodeFromPg,
} from '@/lib/db/messaging-partner-promotions-pg'
import { fetchConversationUiLocaleFromPg } from '@/lib/db/customer-care-pg'
import { tryConsumePartnerEmailSendSlotFromPg } from '@/lib/db/messaging-partner-email-management-pg'
import { hasMarketingOptOutFromPg } from '@/lib/db/messaging-partner-marketing-campaigns-pg'
import { resolveActiveBirthdayDiscountPercentForCustomer } from '@/lib/db/messaging-partner-birthday-promo-pg'
import { resolvePartnerCustomerLoyaltyStatusFromPg } from '@/lib/db/messaging-partner-loyalty-pg'
import { resolvePartnerCheckoutPriceLinesFromPg } from '@/lib/db/messaging-partner-sale-pricing-pg'
import { isSmtpConfigured } from '@/lib/email/smtp'
import { DEFAULT_WEB_LOCALE, normalizeWebLocale } from '@/lib/i18n/config'
import {
  CUSTOMER_REMINDER_BACKLOG_PER_DAY,
  CUSTOMER_REMINDER_MIN_OFFER_VND,
  CUSTOMER_REMINDER_OFFER_HOURS,
  CUSTOMER_REMINDER_WINBACK_STEP,
  planCartReminder,
  planDepositReminder,
  quoteDepositOffer,
  reminderInSendWindow,
  reminderIsHoldout,
  reminderVnDayStart,
  type ReminderLog,
  type ReminderStepPlan,
} from '@/lib/messaging/partner-customer-reminder-rules'
import {
  formatDepositReminderCopy,
  type CartReminderOffer,
} from '@/lib/messaging/partner-customer-reminder-copy'
import { emailCustomerDepositReminder } from '@/lib/messaging/partner-order-customer-email'
import { listRecentReminderRecipientsFromPg } from '@/lib/db/messaging-partner-sale-end-reminders-pg'
import { SALE_END_RECENT_CONTACT_MS } from '@/lib/messaging/partner-sale-end-reminder-rules'
import {
  partnerPromoUnsubscribeBits,
  resolvePartnerCustomerEmail,
  resolvePartnerShopEmailContext,
  sendPartnerCartReminderEmail,
} from '@/lib/messaging/partner-promo-email'
import type { PartnerPromotionRow } from '@/lib/partner-website/promotions/partner-promotion-types'
import { resolvePartnerSaleDiscountBreakdown } from '@/lib/partner-website/promotions/partner-sale-pricing'
import { parseSiteCartLines, parseVndFromPriceHint } from '@/lib/partner-website/shop/cart-line-utils'

const RUN_MS = 60_000
/** Cron 15 phút/lượt: gửi dồn hàng chục mail làm nhà cung cấp SMTP chặn cả mail đơn hàng. */
const MAX_PER_SHOP_RUN = 8

type CartPlan = ReminderStepPlan & { flow: 'cart'; candidate: CartReminderCandidate }
type DepositPlan = ReminderStepPlan & { flow: 'deposit'; email: string; orders: DepositReminderOrder[] }
type Plan = CartPlan | DepositPlan
type SendResult = 'sent' | 'failed' | 'skipped' | 'quota'

export type PartnerCustomerReminderResult = {
  shops: number
  planned: number
  sent: number
  failed: number
  skipped: number
  reason?: 'quiet_hours' | 'smtp_not_configured' | 'already_running' | 'not_configured'
}

export async function planPartnerCustomerReminders(partnerId: string, now = new Date()): Promise<Plan[]> {
  const [orders, depositLogs, carts, cartLogs] = await Promise.all([
    listDepositReminderOrdersFromPg(partnerId, now),
    fetchReminderLogsFromPg(partnerId, 'deposit', now),
    listCartReminderCandidatesFromPg(partnerId, now),
    fetchReminderLogsFromPg(partnerId, 'cart', now),
  ])
  const plans: Plan[] = []

  const groups = new Map<string, DepositReminderOrder[]>()
  for (const order of orders) {
    const key = `dep:${order.groupId || order.id}`
    groups.set(key, [...(groups.get(key) ?? []), order])
  }
  const seen = new Set<string>()
  for (const [subjectKey, group] of groups) {
    const email = group[0].email
    if (seen.has(email)) continue
    seen.add(email) // mỗi khách chỉ nhắc lần mua mới nhất
    if (group.some((order) => order.boughtLater)) continue
    const step = planDepositReminder({
      subjectKey,
      createdAt: new Date(Math.min(...group.map((order) => order.createdAt.getTime()))),
      logs: depositLogs.filter((log) => log.subjectKey === subjectKey),
      now,
    })
    if (step) plans.push({ ...step, flow: 'deposit', email, orders: group })
  }
  for (const candidate of carts) {
    const step = planCartReminder({
      identityKey: candidate.identityKey,
      touchedAt: candidate.touchedAt,
      logs: cartLogs.filter((log) => log.identityKey === candidate.identityKey),
      now,
    })
    if (step) plans.push({ ...step, flow: 'cart', candidate })
  }
  // Nhắc đúng hẹn đi trước, hàng tồn đọng lấp chỗ còn lại.
  return plans.sort((a, b) => Number(a.backlog) - Number(b.backlog))
}

/** Số tiền mã thực sự giảm được khi khách đặt đơn; 0 nếu bị trần 15% hoặc hạng/sinh nhật đã lợi hơn. */
async function cartCodeValuer(partnerId: string, candidate: CartReminderCandidate, email: string) {
  const items = parseSiteCartLines(candidate.cartItems)
  const [lines, birthdayPercent, loyalty] = await Promise.all([
    resolvePartnerCheckoutPriceLinesFromPg({
      partnerId,
      accountKey: candidate.identityKey,
      visitorEmail: email,
      lines: items.map((item) => ({
        inventoryId: item.card.inventory_id || null,
        quantity: item.quantity,
        fallbackUnitPrice: parseVndFromPriceHint(item.card.price_hint),
        color: item.color,
        size: item.size,
      })),
    }),
    resolveActiveBirthdayDiscountPercentForCustomer({
      partnerId,
      linkedUserId: candidate.linkedUserId,
      emailNormalized: email,
    }),
    resolvePartnerCustomerLoyaltyStatusFromPg({
      partnerId,
      identity: {
        emailNormalized: email,
        linkedUserId: candidate.linkedUserId,
        guestAccountId: candidate.guestAccountId,
      },
    }),
  ])
  return async (code: string): Promise<number> => {
    const checked = await validatePromotionCodeFromPg({
      partnerId,
      code,
      subtotal: lines.reduce((sum, line) => sum + line.effectiveUnitPrice * line.quantity, 0),
      cartLines: lines.flatMap((line) =>
        line.inventoryId
          ? [{
              inventoryId: line.inventoryId,
              lineSubtotal: line.effectiveUnitPrice * line.quantity,
              listLineSubtotal: line.listUnitPrice * line.quantity,
              isClearance: line.isClearance === true,
            }]
          : []
      ),
      guestAccountId: candidate.guestAccountId,
      linkedUserId: candidate.linkedUserId,
      emailNormalized: email,
    })
    if (!checked.ok) return 0
    const amount = resolvePartnerSaleDiscountBreakdown({
      lines,
      voucherDiscountAmount: checked.discountAmount,
      birthdayDiscountPercent: birthdayPercent ?? 0,
      loyaltyDiscountPercent: loyalty.enabled ? (loyalty.tier?.discount_percent ?? 0) : 0,
    }).voucherDiscountAmount
    return amount >= CUSTOMER_REMINDER_MIN_OFFER_VND ? amount : 0
  }
}

function toCartOffer(
  kind: CartReminderOffer['kind'],
  promotion: PartnerPromotionRow,
  expiresAt: string | null
): CartReminderOffer {
  return {
    kind,
    code: promotion.code,
    discountPercent: promotion.discountPercent,
    discountAmount: promotion.discountAmount,
    maxDiscountAmount: promotion.maxDiscountAmount,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    fullPriceOnly: promotion.excludeSaleItems === true,
  }
}

async function prepareCartOffer(
  partnerId: string,
  candidate: CartReminderCandidate,
  email: string,
  log: ReminderLog,
  now: Date
): Promise<CartReminderOffer | null> {
  const identity = { guestAccountId: candidate.guestAccountId, linkedUserId: candidate.linkedUserId }
  const wallet = (await fetchActivePromotionGrantsForCustomerFromPg({ partnerId, ...identity })) ?? []
  if (log.grantId) {
    // Thử gửi lại: dùng đúng mã đã cấp.
    const again = wallet.find((row) => row.grant.id === log.grantId)
    return again
      ? toCartOffer(log.variant === 'wallet' ? 'wallet' : 'offer', again.promotion, again.grant.expiresAt)
      : null
  }
  const valueOf = await cartCodeValuer(partnerId, candidate, email)

  // Khách còn mã tốt trong ví → nhắc mã đó, không tặng thêm.
  let best: { value: number; row: (typeof wallet)[number] } | null = null
  for (const row of wallet) {
    if ((row.promotion.discountPercent ?? 0) < 10) continue
    const value = await valueOf(row.promotion.code)
    if (value > (best?.value ?? 0)) best = { value, row }
  }
  if (best) {
    await updateReminderLogOfferFromPg({ id: log.id, variant: 'wallet', grantId: best.row.grant.id })
    return toCartOffer('wallet', best.row.promotion, best.row.grant.expiresAt)
  }

  const promotion = await fetchPartnerPromotionByCodeFromPg(partnerId, PARTNER_CART_REMINDER_PROMO_CODE)
  if (!promotion?.isActive) return null
  if (await customerHadRecentReminderOfferFromPg({ partnerId, email, excludeLogId: log.id, ...identity, now })) {
    return null
  }
  if (reminderIsHoldout(partnerId, email)) {
    await updateReminderLogOfferFromPg({ id: log.id, variant: 'holdout' })
    return null
  }
  const grant = await grantPromotionToCustomerFromPg({
    partnerId,
    promotionId: promotion.id,
    ...identity,
    source: 'cart_abandon',
    validDays: promotion.autoGrantValidDays ?? 2,
  })
  if (!grant) return null
  // Mã không giảm được đồng nào cho giỏ này thì thu lại, không hứa với khách.
  if ((await valueOf(promotion.code)) <= 0) {
    await deletePromotionGrantFromPg(grant.id)
    return null
  }
  await updateReminderLogOfferFromPg({
    id: log.id,
    variant: 'offer',
    grantId: grant.id,
    offerExpiresAt: grant.expiresAt ? new Date(grant.expiresAt) : null,
  })
  return toCartOffer('offer', promotion, grant.expiresAt)
}

async function sendCartPlan(partnerId: string, plan: CartPlan, email: string, name: string, now: Date): Promise<SendResult> {
  const { candidate } = plan
  const recipientKey = candidate.identityKey
  if (await hasMarketingOptOutFromPg({ partnerId, recipientKey, email })) return 'skipped'
  if (plan.step === 3) {
    const grantId = plan.prior?.grantId
    if (!grantId || !(await promotionGrantIsActiveFromPg(grantId, now))) return 'skipped'
  }
  if (!(await tryConsumePartnerEmailSendSlotFromPg({ partnerId, channel: 'cart_abandon' }))) return 'quota'
  const log = await claimReminderFromPg({
    partnerId,
    flow: 'cart',
    subjectKey: plan.subjectKey,
    step: plan.step,
    email,
    identityKey: candidate.identityKey,
    orderId: null,
    backlog: plan.backlog,
    now,
  })
  if (!log) return 'skipped'
  let ok = false
  try {
    let offer: CartReminderOffer | null = null
    if (plan.step === 2) offer = await prepareCartOffer(partnerId, candidate, email, log, now)
    if (plan.step === 3) {
      const wallet = await fetchActivePromotionGrantsForCustomerFromPg({
        partnerId,
        guestAccountId: candidate.guestAccountId,
        linkedUserId: candidate.linkedUserId,
      })
      const row = wallet?.find((item) => item.grant.id === plan.prior?.grantId)
      if (row) offer = toCartOffer('offer', row.promotion, row.grant.expiresAt)
    }
    const ctx = await resolvePartnerShopEmailContext(partnerId)
    const sent = await sendPartnerCartReminderEmail({
      ctx,
      toEmail: email,
      recipientKey,
      customerName: name,
      step: plan.step,
      offer,
      cartItems: candidate.cartItems,
    })
    ok = sent.ok
  } catch (error) {
    console.warn('[partnerCustomerReminders:cart]', log.id, error)
  }
  await finishReminderFromPg(log.id, ok)
  return ok ? 'sent' : 'failed'
}

async function prepareDepositOffer(
  partnerId: string,
  plan: DepositPlan,
  log: ReminderLog,
  settings: PartnerCustomerReminderSettings,
  suppressed: boolean,
  now: Date
): Promise<{ amount: number; until: Date } | null> {
  if (log.offerAmount > 0 && log.offerExpiresAt) {
    return log.offerExpiresAt > now ? { amount: log.offerAmount, until: log.offerExpiresAt } : null
  }
  if (suppressed || plan.orders.some((order) => order.groupPartlySettled)) return null
  const rows = await fetchDepositReminderLinesFromPg(plan.orders.map((order) => order.id))
  const priced = await resolvePartnerCheckoutPriceLinesFromPg({
    partnerId,
    visitorEmail: plan.email,
    lines: rows.map((row) => ({
      inventoryId: row.inventoryId,
      quantity: row.quantity,
      fallbackUnitPrice: row.unitPrice,
      color: row.color,
      size: row.size,
    })),
    at: now,
  })
  const shares = quoteDepositOffer({
    percent: settings.depositOfferPercent,
    maxAmount: settings.depositOfferMaxAmount,
    orders: plan.orders.map((order) => ({
      id: order.id,
      excluded:
        order.depositPercent >= 100 ||
        order.requiredAmount >= order.amountAfterDiscount ||
        order.amountAfterDiscount < order.subtotalAmount,
      remainingOnDelivery: order.amountAfterDiscount - order.requiredAmount,
      lines: rows.flatMap((row, index) =>
        row.orderId === order.id
          ? [{
              quantity: row.quantity,
              unitPrice: row.unitPrice,
              listUnitPrice:
                row.isWarehouse || !priced[index]?.priceKind || priced[index].isClearance
                  ? null
                  : priced[index].listUnitPrice,
            }]
          : []
      ),
    })),
  })
  const amount = [...shares.values()].reduce((sum, value) => sum + value, 0)
  if (amount < CUSTOMER_REMINDER_MIN_OFFER_VND) return null
  if (await customerHadRecentReminderOfferFromPg({ partnerId, email: plan.email, excludeLogId: log.id, now })) {
    return null
  }
  if (reminderIsHoldout(partnerId, plan.email)) {
    await updateReminderLogOfferFromPg({ id: log.id, variant: 'holdout' })
    return null
  }
  const until = new Date(now.getTime() + CUSTOMER_REMINDER_OFFER_HOURS * 3600_000)
  // Ghi vào đơn trước nhật ký: hỏng giữa chừng thì không bao giờ hứa ưu đãi mà đơn không có.
  await setPartnerOrderDepositOffersFromPg({
    shares,
    orderIds: plan.orders.map((order) => order.id),
    expiresAt: until,
  })
  await updateReminderLogOfferFromPg({ id: log.id, variant: 'offer', offerAmount: amount, offerExpiresAt: until })
  return { amount, until }
}

async function sendDepositPlan(
  partnerId: string,
  plan: DepositPlan,
  settings: PartnerCustomerReminderSettings,
  now: Date
): Promise<SendResult> {
  const recipientKey = `email:${plan.email}`
  const winback = plan.step === CUSTOMER_REMINDER_WINBACK_STEP
  const suppressed = await hasMarketingOptOutFromPg({ partnerId, recipientKey, email: plan.email })
  if (winback && suppressed) return 'skipped'
  // Khách có thể vừa cọc trong lúc cron chạy.
  if (!(await depositOrdersStillWaitingFromPg(plan.orders.map((order) => order.id)))) return 'skipped'
  if (winback && !(await tryConsumePartnerEmailSendSlotFromPg({ partnerId, channel: 'marketing' }))) return 'quota'
  const head = plan.orders[0]
  const log = await claimReminderFromPg({
    partnerId,
    flow: 'deposit',
    subjectKey: plan.subjectKey,
    step: plan.step,
    email: plan.email,
    identityKey: null,
    orderId: head.id,
    backlog: plan.backlog,
    now,
  })
  if (!log) return 'skipped'
  let ok = false
  try {
    let offer: { amount: number; until: Date } | null = null
    if (plan.step === 2) offer = await prepareDepositOffer(partnerId, plan, log, settings, suppressed, now)
    else if (plan.step === 3) {
      const live = plan.orders.filter((order) => order.offerAmount > 0 && order.offerExpiresAt && order.offerExpiresAt > now)
      if (live.length) {
        offer = {
          amount: live.reduce((sum, order) => sum + order.offerAmount, 0),
          until: live[0].offerExpiresAt as Date,
        }
      }
    }
    const [ctx, conversationLocale] = await Promise.all([
      resolvePartnerShopEmailContext(partnerId),
      head.conversationId ? fetchConversationUiLocaleFromPg(head.conversationId).catch(() => null) : null,
    ])
    const locale = normalizeWebLocale(conversationLocale ?? '') ?? DEFAULT_WEB_LOCALE
    const single = plan.orders.length === 1
    ok = await emailCustomerDepositReminder({
      partnerId,
      orderId: head.id,
      customerEmail: plan.email,
      shopName: ctx.shopDisplayName,
      paymentReference: head.paymentReference,
      paymentQrUrl: head.paymentQrUrl,
      requiredAmount: head.requiredAmount,
      paidAmount: head.paidAmount,
      conversationId: head.conversationId,
      customerLocale: locale,
      programme: {
        ...formatDepositReminderCopy({
          locale,
          step: plan.step,
          winback,
          orders: plan.orders.map((order) => ({
            code: order.paymentReference || order.id.slice(0, 8),
            requiredAmount: order.requiredAmount,
          })),
          offerAmount: offer?.amount ?? 0,
          offerUntil: offer?.until ?? null,
        }),
        occurrenceKey: `reminder_${plan.step}`,
        // Đơn cũ: không đưa QR để khách khỏi chuyển tiền khi chưa kiểm tra lại hàng.
        includeQr: single && !winback,
        openUrl: single ? null : `${ctx.shopUrl.replace(/\/$/, '')}/orders`,
        unsubscribe:
          offer || winback
            ? partnerPromoUnsubscribeBits({ ctx, toEmail: plan.email, recipientKey, include: true })
            : null,
      },
    })
  } catch (error) {
    console.warn('[partnerCustomerReminders:deposit]', log.id, error)
  }
  await finishReminderFromPg(log.id, ok)
  return ok ? 'sent' : 'failed'
}

async function runShop(partnerId: string, now: Date, deadline: number, out: PartnerCustomerReminderResult) {
  const settings = await fetchPartnerCustomerReminderSettingsFromPg(partnerId)
  if (!settings.enabled) return
  const plans = await planPartnerCustomerReminders(partnerId, now)
  out.planned += plans.length
  let backlogLeft =
    CUSTOMER_REMINDER_BACKLOG_PER_DAY - (await countReminderBacklogSinceFromPg(partnerId, reminderVnDayStart(now)))
  let attempts = 0
  let quotaLeft = true
  // Khách vừa nhận mail nhắc cọc sắp hết sale thì lượt này không nhắc thêm.
  const contacted = new Set<string>(
    await listRecentReminderRecipientsFromPg({
      partnerId,
      since: new Date(now.getTime() - SALE_END_RECENT_CONTACT_MS),
      saleEnd: true,
    }).catch(() => [])
  )
  for (const plan of plans) {
    if (attempts >= MAX_PER_SHOP_RUN || Date.now() > deadline) break
    if (plan.backlog && backlogLeft <= 0) continue
    const usesQuota = plan.flow === 'cart' || plan.step === CUSTOMER_REMINDER_WINBACK_STEP
    if (usesQuota && !quotaLeft) continue
    const customer =
      plan.flow === 'cart'
        ? await resolvePartnerCustomerEmail({ partnerId, ...plan.candidate })
        : { email: plan.email, name: '' }
    const email = customer?.email.trim().toLowerCase() ?? ''
    if (!email.includes('@') || contacted.has(email)) continue
    const result =
      plan.flow === 'cart'
        ? await sendCartPlan(partnerId, plan, email, customer?.name ?? '', now)
        : await sendDepositPlan(partnerId, plan, settings, now)
    if (result === 'quota') {
      quotaLeft = false
      continue
    }
    out[result] += 1
    if (result === 'skipped') continue
    attempts += 1
    contacted.add(email)
    if (plan.backlog) backlogLeft -= 1
  }
}

export async function runPartnerCustomerReminders(now = new Date()): Promise<PartnerCustomerReminderResult> {
  const out: PartnerCustomerReminderResult = { shops: 0, planned: 0, sent: 0, failed: 0, skipped: 0 }
  if (!isPgConfigured()) return { ...out, reason: 'not_configured' }
  const partnerIds = await listPartnerCustomerReminderEnabledIdsFromPg()
  out.shops = partnerIds.length
  if (!partnerIds.length) return out
  if (!reminderInSendWindow(now)) return { ...out, reason: 'quiet_hours' }
  if (!isSmtpConfigured()) return { ...out, reason: 'smtp_not_configured' }

  const client = await getPgPool().connect()
  try {
    const lock = await client.query<{ locked: boolean }>(
      `select pg_try_advisory_lock(hashtext('partner-customer-reminders')) as locked`
    )
    if (lock.rows[0]?.locked !== true) return { ...out, reason: 'already_running' }
    try {
      const deadline = Date.now() + RUN_MS
      // Đổi shop đi đầu mỗi lượt để shop đông khách không chiếm hết thời gian.
      const offset = Math.floor(now.getTime() / 900_000) % partnerIds.length
      for (const partnerId of [...partnerIds.slice(offset), ...partnerIds.slice(0, offset)]) {
        if (Date.now() > deadline) break
        await runShop(partnerId, now, deadline, out).catch((error) =>
          console.warn('[runPartnerCustomerReminders]', partnerId, error)
        )
      }
      return out
    } finally {
      await client
        .query(`select pg_advisory_unlock(hashtext('partner-customer-reminders'))`)
        .catch(() => undefined)
    }
  } finally {
    client.release()
  }
}

/** Đếm khách sẽ được nhắc nếu bật ngay bây giờ — không gửi, không ghi gì. */
export async function previewPartnerCustomerReminders(
  partnerId: string
): Promise<{ cart: number; deposit: number; backlog: number }> {
  const plans = await planPartnerCustomerReminders(partnerId)
  return {
    cart: plans.filter((plan) => plan.flow === 'cart').length,
    deposit: plans.filter((plan) => plan.flow === 'deposit').length,
    backlog: plans.filter((plan) => plan.backlog).length,
  }
}
