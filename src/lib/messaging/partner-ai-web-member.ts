import { foldOrderText } from '@/lib/messaging/partner-ai-order-ask-scope'
import { formatVnd } from '@/lib/messaging/partner-ai-deposit-amount'

/**
 * Ưu đãi của web: chỉ có khi khách tự đặt trên web, mua nhiều thì lên hạng khách hàng thân quen.
 * Mức chi tiêu và phần trăm đọc từ web của shop, chủ shop đổi trên web thì câu trả lời đổi theo.
 */
export type ShopWebMemberTier = { minSpend: number; percent: number }
export type ShopWebMember = { tiers: ShopWebMemberTier[]; months: number | null }

export function parseShopWebMember(raw: unknown): ShopWebMember | null {
  if (!Array.isArray(raw)) return null
  let months: number | null = null
  const tiers = raw.flatMap((entry) => {
    const row = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {}
    const minSpend = Number(row.min_spend)
    const percent = Number(row.discount_percent)
    if (!(minSpend > 0) || !(percent > 0 && percent < 90)) return []
    months ??= Number(String(row.description ?? '').normalize('NFC').match(/(\d{1,2})\s*tháng/iu)?.[1]) || null
    return [{ minSpend, percent }]
  })
  return tiers.length ? { tiers: tiers.sort((a, b) => a.minSpend - b.minSpend), months } : null
}

/** Hỏi giảm giá, khuyến mãi, khách quen. Hỏi giá không thì chưa phải; «giảm cân», «đi 5 km» cũng không. */
export function inboundAsksDiscount(raw: string): boolean {
  const text = foldOrderText(raw)
  if (!text || text.length > 600) return false
  return /\bgiam\b(?! (?:can|size|beo))|\b(?:sale|khuyen mai|uu dai|voucher|ma giam|khach (?:hang )?(?:quen|than)|than (?:thiet|quen)|thanh vien|tich diem)\b|(?<!\d )(?<!\d)\bkm\b|\bbot (?:cho|gia|chut|ti|duoc|dc|khong|ko|k)\b/.test(text)
}

const TOLD_RE = /thành\s*viên|thân\s*(?:quen|thiết)/iu

export function shopToldMember(shopBodies: string[]): boolean {
  return shopBodies.some((body) => TOLD_RE.test(body.normalize('NFC')))
}

function shortVnd(amount: number): string {
  return amount % 1_000_000 === 0 ? `${amount / 1_000_000} triệu` : formatVnd(amount)
}

function tierText(member: ShopWebMember): string {
  const [first] = member.tiers
  const top = member.tiers[member.tiers.length - 1]
  const within = member.months ? ` trong ${member.months} tháng` : ''
  const start = `mua đủ ${shortVnd(first.minSpend)}${within} thì các đơn sau được giảm ${first.percent}%`
  return top === first ? start : `${start}, mua nhiều hơn giảm tới ${top.percent}% (từ ${shortVnd(top.minSpend)})`
}

/**
 * Hai ý chủ shop muốn khách biết khi nói tới giảm giá. `asked`: khách hỏi giảm giá, không phải chỉ hỏi giá.
 * `told`: đã nói về khách hàng thân quen trong chat này.
 */
export function webOfferPromptNote(input: { member: ShopWebMember | null; asked: boolean; told: boolean }): string {
  const { member, asked, told } = input
  const only =
    'Nói tới giảm giá thì nhấn mạnh trong một câu ngắn: ưu đãi chỉ có khi khách tự đặt trên web bằng nút “Mua ngay” trên thẻ, đặt qua Zalo hay điện thoại thì không có. Nói một lần, không lặp ý này.'
  if (!member || (told && !asked)) return only
  if (!asked) {
    return `${only} Thêm một câu ngắn: đăng nhập mua trên web còn thành khách hàng thân quen, được ưu đãi thường xuyên. Không kể mức giảm của khách thân quen khi khách chưa hỏi.`
  }
  return `${only} ${told ? 'Khách hỏi về khách quen thì nói' : 'Thêm một câu ngắn'}: đăng nhập mua trên web thì thành khách hàng thân quen, được ưu đãi thường xuyên, ${tierText(
    member
  )}. Cấm nói đơn đầu tiên đã được giảm theo hạng này, cấm nêu mức khác, cấm cộng mức này với ưu đãi khác.`
}

/** Đang mời để số cho nhân viên gọi chốt thì nói rõ đơn đó không có ưu đãi của web. */
export function withPhoneOrderOfferNote(message: string): string {
  return message.replace(/(nhân viên gọi chốt đơn giúp (?:anh\/chị|anh|chị)) ạ\./u, '$1, nhưng đơn gọi điện không có ưu đãi của web ạ.')
}
