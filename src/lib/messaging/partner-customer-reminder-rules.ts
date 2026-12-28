/**
 * Quy tắc nhắc khách (thuần, không DB).
 *
 * Giỏ:  L1 sau 3h (không mã) → L2 sau 24h (mã) → L3 ~12h trước khi mã hết hạn.
 * Cọc:  L1 sau 1h (không giảm) → L2 sau 24h (giảm nếu cọc trong 24h) → L3 ~42h (nhắc cuối).
 * Tối đa một ưu đãi / khách / 60 ngày, tính chung hai luồng; chỉ gửi 8h–21h giờ VN.
 */
import { PARTNER_ORDER_MAX_DISCOUNT_PERCENT } from '@/lib/partner-website/promotions/partner-sale-pricing'

const HOUR = 3600_000
const DAY = 24 * HOUR
const VN_OFFSET = 7 * HOUR

export const CUSTOMER_REMINDER_DEPOSIT_HOURS = [1, 24, 42] as const
export const CUSTOMER_REMINDER_VN_HOLD_HOURS = 48
export const CUSTOMER_REMINDER_DEPOSIT_OVERDUE_HOURS = 72
export const CUSTOMER_REMINDER_OFFER_HOURS = 24
export const CUSTOMER_REMINDER_OFFER_COOLDOWN_DAYS = 60
export const CUSTOMER_REMINDER_MIN_OFFER_VND = 10_000
export const CUSTOMER_REMINDER_MAX_ATTEMPTS = 3
export const CUSTOMER_REMINDER_BACKLOG_PER_DAY = 50
export const CUSTOMER_REMINDER_HOLDOUT_PERCENT = 10
export const CUSTOMER_REMINDER_WINBACK_STEP = 9

export const CART_REMINDER_STEP1_MS = 3 * HOUR
export const CART_REMINDER_STEP2_MS = 24 * HOUR
export const REMINDER_MAX_AGE_MS = 30 * DAY
const CART_STEP1_COOLDOWN_MS = 7 * DAY
const CART_LAST_CALL_MS = 12 * HOUR
export const DEPOSIT_REMINDER_STEP1_MS = CUSTOMER_REMINDER_DEPOSIT_HOURS[0] * HOUR
const DEPOSIT_STEP2_MS = CUSTOMER_REMINDER_DEPOSIT_HOURS[1] * HOUR
const DEPOSIT_STEP3_MS = CUSTOMER_REMINDER_DEPOSIT_HOURS[2] * HOUR
const DEPOSIT_LAST_CALL_MS = 6 * HOUR
export const DEPOSIT_REMINDER_FRESH_MS = 7 * DAY
const OFFER_COOLDOWN_MS = CUSTOMER_REMINDER_OFFER_COOLDOWN_DAYS * DAY

export type ReminderVariant = 'none' | 'offer' | 'wallet' | 'holdout'

export type ReminderLog = {
  id: number
  subjectKey: string
  step: number
  status: 'sending' | 'sent' | 'failed'
  attempts: number
  variant: ReminderVariant
  createdAt: Date
  offerExpiresAt: Date | null
  offerAmount: number
  grantId: string | null
}

export type ReminderStepPlan = {
  step: number
  subjectKey: string
  backlog: boolean
  prior: ReminderLog | null
}

/** Lần gửi hỏng còn lượt thử lại thì coi như chưa gửi. */
export function reminderLogIsDone(log: Pick<ReminderLog, 'status' | 'attempts'>): boolean {
  return !(log.status === 'failed' && log.attempts < CUSTOMER_REMINDER_MAX_ATTEMPTS)
}

export function reminderVnHour(at: Date): number {
  return new Date(at.getTime() + VN_OFFSET).getUTCHours()
}

export function reminderInSendWindow(now: Date): boolean {
  const hour = reminderVnHour(now)
  return hour >= 8 && hour < 21
}

export function reminderVnDayStart(now: Date): Date {
  return new Date(Math.floor((now.getTime() + VN_OFFSET) / DAY) * DAY - VN_OFFSET)
}

/** Giờ nhắc cuối trước hạn; rơi vào giờ nghỉ thì lùi về 20h tối trước đó. */
export function reminderLastCallDue(expiresAt: Date, beforeMs: number): Date {
  const due = new Date(expiresAt.getTime() - beforeMs)
  const hour = reminderVnHour(due)
  if (hour >= 8 && hour < 21) return due
  const dayStart = reminderVnDayStart(due).getTime()
  return new Date((hour >= 21 ? dayStart : dayStart - DAY) + 20 * HOUR)
}

/** Nhóm đối chứng ổn định theo khách — không nhận ưu đãi để đo hiệu quả. */
export function reminderIsHoldout(
  partnerId: string,
  email: string,
  percent = CUSTOMER_REMINDER_HOLDOUT_PERCENT
): boolean {
  let hash = 2166136261
  for (const ch of `reminder:${partnerId}:${email.trim().toLowerCase()}`) {
    hash = Math.imul(hash ^ (ch.codePointAt(0) ?? 0), 16777619) >>> 0
  }
  hash ^= hash >>> 15
  return (hash >>> 0) % 100 < percent
}

export function planCartReminder(input: {
  identityKey: string
  touchedAt: Date
  logs: ReminderLog[]
  now: Date
}): ReminderStepPlan | null {
  const now = input.now.getTime()
  const age = now - input.touchedAt.getTime()
  if (age < CART_REMINDER_STEP1_MS || age > REMINDER_MAX_AGE_MS) return null
  const mine = input.logs.filter(reminderLogIsDone)
  const step1At = Math.max(0, ...mine.filter((l) => l.step === 1).map((l) => l.createdAt.getTime()))
  const step2 = mine
    .filter((l) => l.step === 2 && l.createdAt.getTime() >= now - OFFER_COOLDOWN_MS)
    .sort((a, b) => b.id - a.id)[0]
  const subjectKey = `cart:${input.identityKey}:${Math.floor(input.touchedAt.getTime() / 1000)}`

  if (step2) {
    const key3 = `cart:${input.identityKey}:after:${step2.id}`
    const exp = step2.offerExpiresAt?.getTime() ?? 0
    if (
      step2.variant === 'offer' &&
      step2.status === 'sent' &&
      exp > now &&
      reminderLastCallDue(new Date(exp), CART_LAST_CALL_MS).getTime() <= now &&
      !mine.some((l) => l.subjectKey === key3)
    ) {
      return { step: 3, subjectKey: key3, backlog: false, prior: step2 }
    }
    if (exp > now) return null
  }
  const freshStep1 = step1At > 0 && step1At >= now - CART_STEP1_COOLDOWN_MS
  if (age < CART_REMINDER_STEP2_MS) {
    return freshStep1 ? null : { step: 1, subjectKey, backlog: false, prior: null }
  }
  if (step2) return null
  if (!freshStep1) return { step: 2, subjectKey, backlog: true, prior: null }
  return now - step1At >= 12 * HOUR ? { step: 2, subjectKey, backlog: false, prior: null } : null
}

export function planDepositReminder(input: {
  subjectKey: string
  createdAt: Date
  logs: ReminderLog[]
  now: Date
}): ReminderStepPlan | null {
  const now = input.now.getTime()
  const age = now - input.createdAt.getTime()
  if (age < DEPOSIT_REMINDER_STEP1_MS || age > REMINDER_MAX_AGE_MS) return null
  const done = input.logs.filter(reminderLogIsDone)
  const at = (step: number) => done.find((l) => l.step === step) ?? null
  const plan = (step: number, backlog: boolean, prior: ReminderLog | null = null): ReminderStepPlan => ({
    step,
    subjectKey: input.subjectKey,
    backlog,
    prior,
  })
  if (age >= DEPOSIT_REMINDER_FRESH_MS) {
    return done.length === 0 ? plan(CUSTOMER_REMINDER_WINBACK_STEP, true) : null
  }
  const s1 = at(1)
  const s2 = at(2)
  if (!s2) {
    if (age >= DEPOSIT_STEP2_MS) {
      if (!s1) return plan(2, true)
      return now - s1.createdAt.getTime() >= 6 * HOUR ? plan(2, false) : null
    }
    return s1 ? null : plan(1, false)
  }
  if (at(3) || !s1 || s2.status !== 'sent') return null
  if (s2.offerExpiresAt) {
    const exp = s2.offerExpiresAt.getTime()
    return reminderLastCallDue(s2.offerExpiresAt, DEPOSIT_LAST_CALL_MS).getTime() <= now && now < exp
      ? plan(3, false, s2)
      : null
  }
  return age >= DEPOSIT_STEP3_MS && now - s2.createdAt.getTime() >= 12 * HOUR ? plan(3, false, s2) : null
}

export type DepositOfferOrderInput = {
  id: string
  /** Khách đã có giảm giá khác, hoặc trả trước 100% → không tặng thêm. */
  excluded: boolean
  remainingOnDelivery: number
  lines: Array<{
    quantity: number
    unitPrice: number
    /** null = không còn sản phẩm để đối chiếu giá gốc, hoặc hàng thanh lý → không tính. */
    listUnitPrice: number | null
  }>
}

/** Chia ưu đãi cho các đơn cùng lần mua; trần tiền và trần 15% tính CHUNG cả nhóm. */
export function quoteDepositOffer(input: {
  orders: DepositOfferOrderInput[]
  percent: number
  maxAmount: number
}): Map<string, number> {
  const out = new Map<string, number>()
  if (!input.orders.length || input.orders.some((order) => order.excluded)) return out
  if (!(input.percent > 0) || !(input.maxAmount > 0)) return out
  const bases = new Map<string, number>()
  let listTotal = 0
  let saleTotal = 0
  for (const order of input.orders) {
    let full = 0
    for (const line of order.lines) {
      if (line.listUnitPrice == null) continue
      const quantity = Math.max(1, Math.floor(line.quantity || 1))
      const unit = Math.max(0, Math.round(line.unitPrice || 0))
      const list = Math.max(unit, Math.round(line.listUnitPrice))
      listTotal += list * quantity
      saleTotal += unit * quantity
      if (unit >= list - 1) full += unit * quantity
    }
    bases.set(order.id, full)
  }
  const baseTotal = [...bases.values()].reduce((sum, value) => sum + value, 0)
  if (baseTotal <= 0) return out
  const budget = Math.max(
    0,
    Math.floor((listTotal * PARTNER_ORDER_MAX_DISCOUNT_PERCENT) / 100) - (listTotal - saleTotal)
  )
  const total = Math.min(Math.floor((baseTotal * input.percent) / 100), Math.floor(input.maxAmount), budget)
  for (const order of input.orders) {
    const share = Math.min(
      Math.floor((total * (bases.get(order.id) ?? 0)) / baseTotal),
      Math.max(0, Math.floor(order.remainingOnDelivery))
    )
    if (share > 0) out.set(order.id, share)
  }
  return out
}
