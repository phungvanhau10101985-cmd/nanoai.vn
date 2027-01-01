/** Nhắc cọc khi sắp hết sale — quy tắc thuần (không DB), dùng chung runner + test. */
import type { WebLocale } from '@/lib/i18n/config'
import {
  PARTNER_REMINDER_COPY,
  fillReminderCopy,
  reminderVnd,
} from '@/lib/messaging/partner-customer-reminder-copy'

/** Ghi chung bảng nhật ký với luồng cọc (flow = 'deposit'), phân biệt bằng tiền tố subject_key. */
export const SALE_END_SUBJECT_PREFIX = 'sale_end:'
/** Mốc xét từ gần giờ hết sale nhất: còn ≤ 1h → lần 2, còn ≤ 3h → lần 1. */
export const SALE_END_STAGES: ReadonlyArray<{ maxLeftMs: number; step: 1 | 2 }> = [
  { maxLeftMs: 3600_000, step: 2 },
  { maxLeftMs: 3 * 3600_000, step: 1 },
]
/** Sát giờ hết sale khách không kịp cọc: thôi gửi. */
export const SALE_END_STOP_BEFORE_MS = 3 * 60_000
export const SALE_END_SEND_FROM_HOUR = 8
/** Khách vừa nhận mail nhắc khác trong khoảng này thì lượt này bỏ qua. */
export const SALE_END_RECENT_CONTACT_MS = 40 * 60_000

export function saleEndDueStep(endAt: Date, now: Date): 1 | 2 | null {
  const left = endAt.getTime() - now.getTime()
  if (left <= SALE_END_STOP_BEFORE_MS) return null
  for (const stage of SALE_END_STAGES) {
    if (left <= stage.maxLeftMs) return stage.step
  }
  return null
}

export function saleEndSubjectKey(saleKey: string, email: string): string {
  return `${SALE_END_SUBJECT_PREFIX}${saleKey}:${email.trim().toLowerCase()}`.slice(0, 200)
}

/** Lần 2 đã gửi thì thôi; đang ở mốc lần 1 mà đã gửi lần 1 cũng thôi. */
export function saleEndShouldSend(step: 1 | 2, doneSteps: ReadonlySet<number>): boolean {
  if (doneSteps.has(step)) return false
  if (step === 1 && doneSteps.has(2)) return false
  return true
}

export function localHourIn(timezone: string, at: Date): number {
  const text = new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: '2-digit', hourCycle: 'h23' }).format(at)
  return Number(text) || 0
}

function localYmd(timezone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
}

/** "23:59 hôm nay" / "23:59 ngày 05/01" theo múi giờ shop. */
export function saleEndLabel(input: { endAt: Date; now: Date; timezone: string; locale: WebLocale }): string {
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: input.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(input.endAt)
  const sameDay = localYmd(input.timezone, input.endAt) === localYmd(input.timezone, input.now)
  const dm = new Intl.DateTimeFormat('en-GB', { timeZone: input.timezone, day: '2-digit', month: '2-digit' }).format(
    input.endAt
  )
  const t = SALE_END_COPY[input.locale] ?? SALE_END_COPY.en
  return fillReminderCopy(sameDay ? t.today : t.onDate, { time, date: dm })
}

type SaleEndCopy = {
  today: string
  onDate: string
  subject1: string
  subject2: string
  intro1: string
  intro2: string
}

const SALE_END_COPY: Record<WebLocale, SaleEndCopy> = {
  vi: {
    today: '{time} hôm nay',
    onDate: '{time} ngày {date}',
    subject1: '⏰ {sale} sắp kết thúc lúc {until} — đặt cọc đơn {codes} để giữ giá sale',
    subject2: '⏰ Còn chưa đầy 1 tiếng! {sale} kết thúc lúc {until} — đặt cọc đơn {codes}',
    intro1:
      'Đơn {codes} bạn đặt trong {sale} (giảm {percent}) đang chờ đặt cọc. Chương trình kết thúc lúc {until}. Đặt cọc trước giờ này để giữ giá ưu đãi và để shop xử lý đơn sớm nhất nhé.',
    intro2:
      'Đơn {codes} bạn đặt trong {sale} (giảm {percent}) vẫn chưa được đặt cọc. Chương trình kết thúc lúc {until}, sau giờ này giá sale không còn giữ. Đặt cọc ngay để giữ giá ưu đãi nhé!',
  },
  en: {
    today: '{time} today',
    onDate: '{time} on {date}',
    subject1: '⏰ {sale} ends at {until} — pay the deposit for order {codes} to keep the sale price',
    subject2: '⏰ Less than 1 hour left! {sale} ends at {until} — pay the deposit for order {codes}',
    intro1:
      'Order {codes}, placed during {sale} ({percent} off), is waiting for its deposit. The sale ends at {until}. Pay the deposit before then to keep the sale price so we can process your order right away.',
    intro2:
      'Order {codes}, placed during {sale} ({percent} off), still has no deposit. The sale ends at {until}; after that the sale price is no longer held. Pay the deposit now to keep it!',
  },
  zh: {
    today: '今天 {time}',
    onDate: '{date} {time}',
    subject1: '⏰ {sale} 将于 {until} 结束 — 请为订单 {codes} 支付定金以保留优惠价',
    subject2: '⏰ 不到 1 小时！{sale} 将于 {until} 结束 — 请为订单 {codes} 支付定金',
    intro1: '您在 {sale}（优惠 {percent}）期间下的订单 {codes} 正在等待定金。活动将于 {until} 结束，请在此之前支付定金以保留优惠价。',
    intro2: '您在 {sale}（优惠 {percent}）期间下的订单 {codes} 仍未支付定金。活动将于 {until} 结束，之后不再保留优惠价，请尽快支付定金！',
  },
  ja: {
    today: '本日 {time}',
    onDate: '{date} {time}',
    subject1: '⏰ {sale} は {until} に終了 — 注文 {codes} の手付金でセール価格を確保',
    subject2: '⏰ 残り1時間未満！{sale} は {until} に終了 — 注文 {codes} の手付金をお支払いください',
    intro1: '{sale}（{percent} オフ）中にご注文の {codes} は手付金待ちです。セールは {until} に終了します。それまでに手付金をお支払いいただくとセール価格を確保できます。',
    intro2: '{sale}（{percent} オフ）中にご注文の {codes} はまだ手付金が未払いです。{until} 以降はセール価格を確保できません。今すぐお支払いください！',
  },
  ko: {
    today: '오늘 {time}',
    onDate: '{date} {time}',
    subject1: '⏰ {sale}이(가) {until}에 종료 — 주문 {codes} 계약금으로 세일가를 지키세요',
    subject2: '⏰ 1시간도 안 남았어요! {sale} {until} 종료 — 주문 {codes} 계약금을 결제하세요',
    intro1: '{sale}({percent} 할인) 중 주문하신 {codes}이(가) 계약금을 기다리고 있습니다. 세일은 {until}에 종료됩니다. 그 전에 계약금을 결제하시면 세일가가 유지됩니다.',
    intro2: '{sale}({percent} 할인) 중 주문하신 {codes}의 계약금이 아직 결제되지 않았습니다. {until} 이후에는 세일가가 유지되지 않습니다. 지금 결제해 주세요!',
  },
}

export function formatSaleEndReminderCopy(input: {
  locale: WebLocale
  step: 1 | 2
  saleLabel: string
  discountPercent: number
  untilLabel: string
  orders: Array<{ code: string; requiredAmount: number }>
}): { subjectRest: string; text: string } {
  const t = SALE_END_COPY[input.locale] ?? SALE_END_COPY.en
  const base = PARTNER_REMINDER_COPY[input.locale]?.deposit ?? PARTNER_REMINDER_COPY.en.deposit
  const vars = {
    sale: input.saleLabel,
    percent: `${Number(input.discountPercent.toFixed(2))}%`,
    until: input.untilLabel,
    codes: input.orders.map((order) => order.code).join(', '),
  }
  const text = [
    fillReminderCopy(input.step === 2 ? t.intro2 : t.intro1, vars),
    ...input.orders.map((order) =>
      fillReminderCopy(base.amount, { code: order.code, amount: reminderVnd(order.requiredAmount) })
    ),
    input.orders.length > 1 ? base.openEach : base.scanQr,
  ].join('\n')
  return { subjectRest: fillReminderCopy(input.step === 2 ? t.subject2 : t.subject1, vars), text }
}
