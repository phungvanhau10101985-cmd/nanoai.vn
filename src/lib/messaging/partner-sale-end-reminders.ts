/**
 * Nhắc cọc khi sắp hết sale (lịch sale tháng / sale dịp lễ) cho shop đã bật chương trình nhắc khách.
 * Gọi trong cron đơn hàng 15 phút/lượt, TRƯỚC luồng nhắc giỏ / nhắc cọc và không theo giờ nghỉ 21h
 * (sale thường hết lúc 23:59). Chỉ khách đặt đơn trong đợt sale mà chưa cọc; 2 lần: còn ≤ 3h và ≤ 1h.
 */
import { getPgPool, isPgConfigured } from '@/lib/db/pool'
import {
  claimReminderFromPg,
  depositOrdersStillWaitingFromPg,
  finishReminderFromPg,
  listPartnerCustomerReminderEnabledIdsFromPg,
} from '@/lib/db/messaging-partner-customer-reminders-pg'
import {
  fetchSaleEndReminderLogsFromPg,
  listRecentReminderRecipientsFromPg,
  listSaleEndReminderOrdersFromPg,
  type SaleEndReminderOrder,
} from '@/lib/db/messaging-partner-sale-end-reminders-pg'
import { resolvePartnerStorefrontSaleCalendarFromPg } from '@/lib/db/messaging-partner-feature-test-pg'
import { fetchConversationUiLocaleFromPg } from '@/lib/db/customer-care-pg'
import { tryConsumePartnerEmailSendSlotFromPg } from '@/lib/db/messaging-partner-email-management-pg'
import { hasMarketingOptOutFromPg } from '@/lib/db/messaging-partner-marketing-campaigns-pg'
import { isSmtpConfigured } from '@/lib/email/smtp'
import { DEFAULT_WEB_LOCALE, normalizeWebLocale } from '@/lib/i18n/config'
import { CUSTOMER_REMINDER_MAX_ATTEMPTS } from '@/lib/messaging/partner-customer-reminder-rules'
import {
  SALE_END_RECENT_CONTACT_MS,
  SALE_END_SEND_FROM_HOUR,
  formatSaleEndReminderCopy,
  localHourIn,
  saleEndDueStep,
  saleEndLabel,
  saleEndShouldSend,
  saleEndSubjectKey,
} from '@/lib/messaging/partner-sale-end-reminder-rules'
import { emailCustomerDepositReminder } from '@/lib/messaging/partner-order-customer-email'
import { partnerPromoUnsubscribeBits, resolvePartnerShopEmailContext } from '@/lib/messaging/partner-promo-email'
import { partnerLocalDateStartIso } from '@/lib/partner-website/promotions/partner-sale-calendar'

const RUN_MS = 60_000
/** Sale sắp hết nên cho phép nhiều hơn luồng nhắc thường (8), vẫn chặn để SMTP không khóa mail đơn hàng. */
const MAX_PER_SHOP_RUN = 30

export type PartnerSaleEndReminderResult = {
  shops: number
  activeSales: number
  planned: number
  sent: number
  failed: number
  skipped: number
  reason?: 'smtp_not_configured' | 'already_running' | 'not_configured'
}

type SaleWindow = {
  label: string
  percent: number
  startAt: Date
  endAt: Date
  timezone: string
  key: string
  step: 1 | 2
}

type Plan = { email: string; subjectKey: string; orders: SaleEndReminderOrder[] }

/** Đợt sale đang active của shop và mốc nhắc đến hạn; null nếu không cần nhắc lúc này. */
export async function resolvePartnerSaleEndWindow(partnerId: string, now: Date): Promise<SaleWindow | null> {
  const state = await resolvePartnerStorefrontSaleCalendarFromPg({ partnerId, at: now })
  if (state.phase !== 'active' || state.isTest || !state.countdownTo || !(state.discountPercent > 0)) return null
  const endAt = new Date(state.countdownTo)
  const startIso = partnerLocalDateStartIso(state.saleDate, state.timezone)
  if (!startIso || Number.isNaN(endAt.getTime())) return null
  const step = saleEndDueStep(endAt, now)
  if (!step) return null
  if (localHourIn(state.timezone, now) < SALE_END_SEND_FROM_HOUR) return null
  return {
    label: state.eventLabel || 'Sale',
    percent: state.discountPercent,
    startAt: new Date(startIso),
    endAt,
    timezone: state.timezone,
    key: `${state.kind ?? 'calendar'}:${state.saleDate}:${endAt.toISOString().slice(0, 10)}`,
    step,
  }
}

export async function planPartnerSaleEndReminders(partnerId: string, sale: SaleWindow, now: Date): Promise<Plan[]> {
  const [orders, recent] = await Promise.all([
    listSaleEndReminderOrdersFromPg({ partnerId, startAt: sale.startAt, endAt: sale.endAt }),
    listRecentReminderRecipientsFromPg({
      partnerId,
      since: new Date(now.getTime() - SALE_END_RECENT_CONTACT_MS),
      saleEnd: false,
    }),
  ])
  const byEmail = new Map<string, SaleEndReminderOrder[]>()
  for (const order of orders) byEmail.set(order.email, [...(byEmail.get(order.email) ?? []), order])
  const keys = new Map([...byEmail.keys()].map((email) => [email, saleEndSubjectKey(sale.key, email)]))
  const logs = await fetchSaleEndReminderLogsFromPg(partnerId, [...keys.values()])
  const recentSet = new Set(recent)
  const plans: Plan[] = []
  for (const [email, group] of byEmail) {
    if (recentSet.has(email) || group.some((order) => order.boughtLater)) continue
    const subjectKey = keys.get(email) as string
    const done = new Set(
      logs
        .filter((log) => log.subjectKey === subjectKey)
        .filter((log) => !(log.status === 'failed' && log.attempts < CUSTOMER_REMINDER_MAX_ATTEMPTS))
        .map((log) => log.step)
    )
    if (saleEndShouldSend(sale.step, done)) plans.push({ email, subjectKey, orders: group })
  }
  return plans
}

async function sendPlan(
  partnerId: string,
  sale: SaleWindow,
  plan: Plan,
  now: Date
): Promise<'sent' | 'failed' | 'skipped' | 'quota'> {
  const recipientKey = `email:${plan.email}`
  if (await hasMarketingOptOutFromPg({ partnerId, recipientKey, email: plan.email })) return 'skipped'
  if (!(await depositOrdersStillWaitingFromPg(plan.orders.map((order) => order.id)))) return 'skipped'
  if (!(await tryConsumePartnerEmailSendSlotFromPg({ partnerId, channel: 'marketing' }))) return 'quota'
  const head = plan.orders[0]
  const log = await claimReminderFromPg({
    partnerId,
    flow: 'deposit',
    subjectKey: plan.subjectKey,
    step: sale.step,
    email: plan.email,
    identityKey: null,
    orderId: head.id,
    backlog: false,
    now,
  })
  if (!log) return 'skipped'
  let ok = false
  try {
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
        ...formatSaleEndReminderCopy({
          locale,
          step: sale.step,
          saleLabel: sale.label,
          discountPercent: sale.percent,
          untilLabel: saleEndLabel({ endAt: sale.endAt, now, timezone: sale.timezone, locale }),
          orders: plan.orders.map((order) => ({
            code: order.paymentReference || order.id.slice(0, 8),
            requiredAmount: order.requiredAmount,
          })),
        }),
        occurrenceKey: `sale_end_${sale.step}`,
        includeQr: single,
        openUrl: single ? null : `${ctx.shopUrl.replace(/\/$/, '')}/orders`,
        unsubscribe: partnerPromoUnsubscribeBits({ ctx, toEmail: plan.email, recipientKey, include: true }),
      },
    })
  } catch (error) {
    console.warn('[partnerSaleEndReminders]', log.id, error)
  }
  await finishReminderFromPg(log.id, ok)
  return ok ? 'sent' : 'failed'
}

async function runShop(partnerId: string, now: Date, deadline: number, out: PartnerSaleEndReminderResult) {
  const sale = await resolvePartnerSaleEndWindow(partnerId, now)
  if (!sale) return
  out.activeSales += 1
  const plans = await planPartnerSaleEndReminders(partnerId, sale, now)
  out.planned += plans.length
  let attempts = 0
  for (const plan of plans) {
    if (attempts >= MAX_PER_SHOP_RUN || Date.now() > deadline) break
    const result = await sendPlan(partnerId, sale, plan, now)
    if (result === 'quota') break
    out[result] += 1
    if (result !== 'skipped') attempts += 1
  }
}

export async function runPartnerSaleEndReminders(now = new Date()): Promise<PartnerSaleEndReminderResult> {
  const out: PartnerSaleEndReminderResult = { shops: 0, activeSales: 0, planned: 0, sent: 0, failed: 0, skipped: 0 }
  if (!isPgConfigured()) return { ...out, reason: 'not_configured' }
  const partnerIds = await listPartnerCustomerReminderEnabledIdsFromPg()
  out.shops = partnerIds.length
  if (!partnerIds.length) return out
  if (!isSmtpConfigured()) return { ...out, reason: 'smtp_not_configured' }

  const client = await getPgPool().connect()
  try {
    const lock = await client.query<{ locked: boolean }>(
      `select pg_try_advisory_lock(hashtext('partner-sale-end-reminders')) as locked`
    )
    if (lock.rows[0]?.locked !== true) return { ...out, reason: 'already_running' }
    try {
      const deadline = Date.now() + RUN_MS
      for (const partnerId of partnerIds) {
        if (Date.now() > deadline) break
        await runShop(partnerId, now, deadline, out).catch((error) =>
          console.warn('[runPartnerSaleEndReminders]', partnerId, error)
        )
      }
      return out
    } finally {
      await client
        .query(`select pg_advisory_unlock(hashtext('partner-sale-end-reminders'))`)
        .catch(() => undefined)
    }
  } finally {
    client.release()
  }
}

/** Đếm khách sẽ được nhắc nếu cron chạy lúc `now` — không gửi, không ghi gì. */
export async function previewPartnerSaleEndReminders(
  partnerId: string,
  now = new Date()
): Promise<{ sale: string | null; step: number | null; planned: number }> {
  const sale = await resolvePartnerSaleEndWindow(partnerId, now)
  if (!sale) return { sale: null, step: null, planned: 0 }
  const plans = await planPartnerSaleEndReminders(partnerId, sale, now)
  return { sale: sale.label, step: sale.step, planned: plans.length }
}
