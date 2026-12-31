import type { PartnerShippingLookupHit } from '@/lib/messaging/partner-shipping-lookup'
import type { ShopLeadDays } from '@/lib/messaging/partner-ai-shop-answer-rules'

const DAY_MS = 86_400_000
const VN_OFFSET_MS = 7 * 3_600_000

export type ActiveOrderTiming = {
  orderedLabel: string
  windowLabel: string
  daysSinceOrder: number
  late: boolean
  lead: ShopLeadDays
}

function vnDayIndex(ms: number): number {
  return Math.floor((ms + VN_OFFSET_MS) / DAY_MS)
}

/** Ngày nghỉ cố định. Tết âm lịch mỗi năm mỗi khác nên chưa tính. */
export const FIXED_HOLIDAYS = new Set(['1/1', '30/4', '1/5', '2/9'])

/** Shop làm việc thứ 2 đến thứ 7 (ghi trên trang chính sách giao hàng). */
function isWorkingDay(dayIndex: number): boolean {
  return new Date(dayIndex * DAY_MS).getUTCDay() !== 0 && !FIXED_HOLIDAYS.has(dayLabel(dayIndex))
}

function addWorkingDays(dayIndex: number, count: number): number {
  let day = dayIndex
  for (let left = count; left > 0; ) {
    day += 1
    if (isWorkingDay(day)) left -= 1
  }
  return day
}

function dayLabel(dayIndex: number): string {
  const d = new Date(dayIndex * DAY_MS)
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`
}

/** Đơn đã nhận, đã hủy hoặc đã hoàn. */
export function orderLooksFinished(statusText: string): boolean {
  return /delivered|completed|cancel|return|đã\s*nhận\s*hàng|phát\s*thành\s*công|đã\s*giao|giao\s*thành\s*công|hoàn\s*(?:thành|hàng|tất)|hủy|huỷ/iu.test(
    statusText
  )
}

/** Đơn đang chờ giao: ngày đặt, khoảng dự kiến, đã quá hạn chưa. Đơn xong, hủy, chưa cọc thì null. */
export function activeOrderTiming(
  hit: PartnerShippingLookupHit,
  lead: ShopLeadDays | null,
  nowMs: number = Date.now()
): ActiveOrderTiming | null {
  const createdMs = Date.parse(hit.createdAt ?? '')
  if (!lead || !Number.isFinite(createdMs) || createdMs > nowMs) return null
  const blob = `${hit.status} ${hit.statusLabel} ${hit.emsStatus}`
  if (orderLooksFinished(blob)) return null
  if (/waiting_deposit|chờ\s*(?:đặt\s*)?cọc|unpaid|pending_payment/iu.test(`${blob} ${hit.paymentStatusLabel}`)) return null
  const ordered = vnDayIndex(createdMs)
  const today = vnDayIndex(nowMs)
  const lastDay = addWorkingDays(ordered, lead.max)
  return {
    orderedLabel: dayLabel(ordered),
    windowLabel: `${dayLabel(addWorkingDays(ordered, lead.min))}–${dayLabel(lastDay)}`,
    daysSinceOrder: today - ordered,
    late: today > lastDay,
    lead,
  }
}

/** Câu về thời gian. `shopNotified` chỉ true khi mail báo shop đã gửi được. */
export function formatOrderTimingLine(
  timing: ActiveOrderTiming,
  opts?: { shopNotified?: boolean; zaloDial?: string | null }
): string {
  const { lead } = timing
  if (!timing.late) {
    return `Đơn đặt ngày ${timing.orderedLabel}, hàng thường về trong ${lead.min}–${lead.max} ngày làm việc tính từ ngày đặt, tức khoảng ${timing.windowLabel} ạ.`
  }
  const apology = `Đơn đặt ngày ${timing.orderedLabel}, đến nay ${timing.daysSinceOrder} ngày, đã quá ${lead.min}–${lead.max} ngày làm việc thường lệ. Em xin lỗi chị vì đơn bị chậm ạ.`
  if (opts?.shopNotified) {
    return `${apology} Em đã báo nhân viên shop kiểm tra đơn này, nhân viên sẽ báo lại chị trong giờ hành chính.`
  }
  const dial = opts?.zaloDial?.trim()
  return dial
    ? `${apology} Chị nhắn Zalo hoặc gọi shop số ${dial} trong giờ hành chính để nhân viên kiểm tra đơn giúp chị ạ.`
    : apology
}

/** Câu ngắn khi khách hỏi tiếp về đơn vừa tra. */
export function formatOrderWaitReply(hit: PartnerShippingLookupHit, timingLine: string): string {
  const status = String(hit.statusLabel || hit.status || '').trim().replace(/[.\s]+$/u, '')
  return [`Dạ đơn ${hit.orderCode}${status ? ` hiện ở bước «${status}»` : ' đang được xử lý'} ạ.`, timingLine].join('\n')
}

/** Đã có đơn đang nói tới và khách hỏi còn bao lâu. Hỏi thời gian giao cho mẫu định mua thì không. */
export function inboundTextAsksHowLongForPlacedOrder(raw: string): boolean {
  const text = String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim()
  if (!text || text.length > 160) return false
  if (/\b(?:mau|san pham|ao|giay|vay|quan|tui)\s+nay\b|\bneu\b|\bgio dat\b|\bdat bao\b|\bcoc\b|\bhoan\b|\bhuy\b|\bdoi\b/.test(text)) return false
  return /bao lau nua|cho lau|sao lau|lau qua|lau the|lau vay|du kien|thu may|tinh tu ngay dat|(?:bao gio|khi nao|ngay nao).{0,20}(?:toi|den|nhan|giao|ve|co hang)|chua (?:gui|giao) hang|may ngay nua/.test(text)
}
