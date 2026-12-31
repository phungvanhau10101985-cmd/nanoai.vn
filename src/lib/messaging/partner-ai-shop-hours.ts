import { FIXED_HOLIDAYS } from '@/lib/messaging/partner-order-lateness'

/** Giờ làm việc ghi trong ô ngữ cảnh shop: «Giờ làm việc: 8h00–16h30, thứ 2 đến thứ 7». Không ghi thì null. */
export type ShopHours = { openMin: number; closeMin: number; fromDay: number; toDay: number }

const DAY_MS = 86_400_000
const VN_OFFSET_MS = 7 * 3_600_000
const DAY_WORDS: Record<string, number> = { hai: 2, ba: 3, tư: 4, năm: 5, sáu: 6, bảy: 7, bẩy: 7 }
const HOURS_RE =
  /giờ\s*(?:làm\s*việc|hành\s*chính)[^.\n]{0,20}?(\d{1,2})\s*(?:h|:|giờ)\s*(\d{2})?\s*(?:[–—-]|đến)\s*(\d{1,2})\s*(?:h|:|giờ)\s*(\d{2})?[^.\n]{0,30}?thứ\s*(\d|\p{L}+)\s*(?:[–—-]|đến|tới)\s*(?:thứ\s*)?(\d|\p{L}+)/iu

function dayNumber(raw: string): number | null {
  const value = Number(raw) || DAY_WORDS[raw.normalize('NFC').toLocaleLowerCase('vi-VN')] || 0
  return value >= 2 && value <= 7 ? value : null
}

export function shopHoursFromGuidance(guidance: string | null | undefined): ShopHours | null {
  const match = String(guidance ?? '').normalize('NFC').match(HOURS_RE)
  if (!match) return null
  const openMin = Number(match[1]) * 60 + Number(match[2] ?? 0)
  const closeMin = Number(match[3]) * 60 + Number(match[4] ?? 0)
  const fromDay = dayNumber(match[5])
  const toDay = dayNumber(match[6])
  if (!fromDay || !toDay || toDay < fromDay || closeMin <= openMin || closeMin > 24 * 60) return null
  return { openMin, closeMin, fromDay, toDay }
}

export function isShopDay(dayIndex: number, hours: ShopHours): boolean {
  const date = new Date(dayIndex * DAY_MS)
  /** Chủ Nhật là 1, thứ 2 là 2 … thứ 7 là 7. */
  const weekday = date.getUTCDay() + 1
  return (
    weekday >= hours.fromDay &&
    weekday <= hours.toDay &&
    !FIXED_HOLIDAYS.has(`${date.getUTCDate()}/${date.getUTCMonth() + 1}`)
  )
}

function clock(min: number): string {
  return `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`
}

/** Đang trong giờ thì null. Ngoài giờ thì lúc có người lại: «8h sáng mai», «8h thứ 7 (2/1)». */
export function shopReopensAt(hours: ShopHours, now = Date.now()): string | null {
  const local = now + VN_OFFSET_MS
  const today = Math.floor(local / DAY_MS)
  const minute = Math.floor((local - today * DAY_MS) / 60_000)
  const open = clock(hours.openMin)
  if (isShopDay(today, hours)) {
    if (minute >= hours.openMin && minute < hours.closeMin) return null
    if (minute < hours.openMin) return `${open} sáng nay`
  }
  let day = today + 1
  while (!isShopDay(day, hours) && day < today + 15) day += 1
  if (day === today + 1) return `${open} sáng mai`
  const date = new Date(day * DAY_MS)
  return `${open} thứ ${date.getUTCDay() + 1} (${date.getUTCDate()}/${date.getUTCMonth() + 1})`
}

const OFFICE_HOURS_RE = /(\s*)(?:\(\s*)?trong\s+giờ\s+(?:hành\s+chính|làm\s+việc)(?:\s*\))?/giu

/** Ngoài giờ: thay «trong giờ hành chính» bằng giờ có người. Trong giờ hoặc không nhắc thì giữ nguyên. */
export function sayWhenShopReopens(
  message: string,
  guidance: string | null | undefined,
  now = Date.now()
): { message: string; changed: boolean } {
  const hours = shopHoursFromGuidance(guidance)
  const at = hours ? shopReopensAt(hours, now) : null
  if (!at || !/trong\s+giờ\s+(?:hành\s+chính|làm\s+việc)/iu.test(message)) return { message, changed: false }
  let told = false
  const out = message.replace(/[^.!?\n]+(?:[.!?](?=\S)[^.!?\n]*)*[.!?\n]*/gu, (sentence) =>
    sentence.replace(OFFICE_HOURS_RE, (_phrase, space: string, offset: number) => {
      if (told) return ''
      told = true
      const before = sentence.slice(0, offset)
      if (/zalo/iu.test(before)) return ` (nhân viên có mặt từ ${at})`
      return `${space}${before.trim() ? 'từ' : 'Từ'} ${at}`
    })
  )
  return { message: out, changed: true }
}

/** Ghi chú khi khách hỏi giờ có người hoặc muốn gọi ngay. */
export function shopHoursPromptNote(guidance: string | null | undefined, now = Date.now()): string {
  const hours = shopHoursFromGuidance(guidance)
  if (!hours) return ''
  const span = `${clock(hours.openMin)}–${clock(hours.closeMin)}, thứ ${hours.fromDay} đến thứ ${hours.toDay}`
  const at = shopReopensAt(hours, now)
  return at
    ? `Nhân viên shop làm việc ${span}. Lúc này ngoài giờ, nhân viên có mặt lại từ ${at}. Nói rõ giờ này, mời khách để lại số điện thoại trong chat. Không bảo khách gọi ngay.`
    : `Nhân viên shop làm việc ${span}. Lúc này đang trong giờ.`
}
