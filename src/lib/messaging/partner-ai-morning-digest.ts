import type { DigestMessageRow, DigestReportRow } from '@/lib/db/messaging-shop-digest-pg'
import { inboundTextSaysOrderPlaced } from '@/lib/messaging/partner-ai-order-placed'
import { extractCustomerVnMobiles } from '@/lib/messaging/partner-ai-phone-lead'
import { isShopDay, type ShopHours } from '@/lib/messaging/partner-ai-shop-hours'

/** 8h sáng ngày làm việc: một email gom các khách còn cần nhân viên, tính từ 8h sáng ngày làm việc trước. */
const DAY_MS = 86_400_000
const VN_OFFSET_MS = 7 * 3_600_000
const SEND_AT_MIN = 8 * 60
/** Máy chủ tắt lúc 8h thì vẫn gửi bù trong buổi sáng. */
const SEND_UNTIL_MIN = 11 * 60
const DEFAULT_HOURS: ShopHours = { openMin: SEND_AT_MIN, closeMin: 17 * 60, fromDay: 2, toDay: 7 }

/** Chưa tới giờ hoặc ngày nghỉ thì null. `dayKey` để mỗi ngày chỉ gửi một thư. */
export function morningDigestWindow(hours: ShopHours | null, now = Date.now()): { dayKey: string; since: Date } | null {
  const days = hours ?? DEFAULT_HOURS
  const local = now + VN_OFFSET_MS
  const today = Math.floor(local / DAY_MS)
  const minute = (local - today * DAY_MS) / 60_000
  if (minute < SEND_AT_MIN || minute >= SEND_UNTIL_MIN || !isShopDay(today, days)) return null
  let previous = today - 1
  while (!isShopDay(previous, days) && previous > today - 15) previous -= 1
  return {
    dayKey: new Date(today * DAY_MS).toISOString().slice(0, 10),
    since: new Date(previous * DAY_MS + SEND_AT_MIN * 60_000 - VN_OFFSET_MS),
  }
}

export type DigestItem = {
  conversationId: string
  kind: 'phone' | 'reported' | 'buying'
  name: string
  phones: string[]
  /** Tiêu đề các email đã báo, không kèm tên shop. */
  reported: string[]
  sku: string
  lastText: string
  at: number
}

const KIND_ORDER = { phone: 0, reported: 1, buying: 2 }

function tidy(body: string): string {
  const text = body.replace(/📷/gu, ' ').replace(/\s+/g, ' ').trim()
  return text.length > 160 ? `${text.slice(0, 159)}…` : text
}

/** Nhân viên đã nhắn trong chat sau việc đó thì coi là xong. */
export function pickDigestItems(input: {
  messages: DigestMessageRow[]
  reports: DigestReportRow[]
  shopDial: string | null
  shopName: string
}): DigestItem[] {
  const chats = new Map<string, DigestMessageRow[]>()
  for (const row of input.messages) {
    const list = chats.get(row.conversationId)
    if (list) list.push(row)
    else chats.set(row.conversationId, [row])
  }
  const items: DigestItem[] = []
  for (const [conversationId, rows] of chats) {
    const staffAt = Math.max(0, ...rows.filter((row) => row.staff).map((row) => row.at))
    const said = rows.filter((row) => row.inbound && row.at > staffAt)
    const reported = [
      ...new Set(
        input.reports
          .filter((row) => row.conversationId === conversationId && row.at > staffAt)
          .map((row) => row.subject.replace(`${input.shopName} — `, '').trim())
      ),
    ]
    const phones = [...new Set(said.flatMap((row) => extractCustomerVnMobiles(row.body)))].filter(
      (phone) => phone !== input.shopDial
    )
    const buying =
      said.some((row) => row.intent === 'purchase_or_order') && !said.some((row) => inboundTextSaysOrderPlaced(row.body))
    const kind = phones.length ? 'phone' : reported.length ? 'reported' : buying ? 'buying' : null
    if (!kind) continue
    const last = said.filter((row) => tidy(row.body)).at(-1) ?? said.at(-1) ?? rows.at(-1)
    items.push({
      conversationId,
      kind,
      name: rows.at(-1)?.customerName || 'Khách',
      phones,
      reported,
      sku: [...rows].reverse().find((row) => row.inbound && row.sku)?.sku ?? '',
      lastText: tidy(last?.body ?? ''),
      at: last?.at ?? 0,
    })
  }
  return items.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || b.at - a.at)
}

const TITLES: Record<DigestItem['kind'], string> = {
  phone: 'Khách để lại số',
  reported: 'Việc đã báo, chưa ai trả lời trong chat',
  buying: 'Khách muốn mua, chưa để số',
}
const SHORT: Record<DigestItem['kind'], string> = { phone: 'để số', reported: 'chờ trả lời', buying: 'muốn mua' }
const MAX_ITEMS = 40

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function clock(at: number): string {
  const date = new Date(at + VN_OFFSET_MS)
  return `${date.getUTCHours()}h${String(date.getUTCMinutes()).padStart(2, '0')} ngày ${date.getUTCDate()}/${date.getUTCMonth() + 1}`
}

export function composeMorningDigest(input: {
  items: DigestItem[]
  partnerId: string
  shopName: string
  origin: string
}): { subject: string; text: string; html: string } {
  const inbox = `${input.origin.replace(/\/$/, '')}/dashboard/messaging/inbox?partner=${encodeURIComponent(input.partnerId)}`
  const shown = input.items.slice(0, MAX_ITEMS)
  const more = input.items.length - shown.length
  const kinds = (['phone', 'reported', 'buying'] as const).filter((kind) => input.items.some((item) => item.kind === kind))
  const count = (kind: DigestItem['kind']) => input.items.filter((item) => item.kind === kind).length
  const intro = 'Các khách dưới đây còn cần nhân viên, tính từ 8h sáng ngày làm việc trước. Khách nào đã gọi hoặc nhắn Zalo rồi thì bỏ qua.'
  const text = [intro, '']
  const html = [`<p>${intro}</p>`]
  for (const kind of kinds) {
    const rows = shown.filter((item) => item.kind === kind)
    if (!rows.length) continue
    text.push(`${TITLES[kind]} (${count(kind)})`)
    html.push(`<h3 style="margin:20px 0 8px">${TITLES[kind]} (${count(kind)})</h3><ul>`)
    for (const item of rows) {
      const head = [item.name, ...item.phones, item.sku && `mẫu ${item.sku}`].filter(Boolean).join(', ')
      const notes = item.reported.length ? `Đã báo: ${item.reported.join('; ')}.` : ''
      const said = item.lastText ? `«${item.lastText}»` : 'khách gửi ảnh'
      const link = `${inbox}&conversation=${encodeURIComponent(item.conversationId)}`
      text.push(`- ${head}. ${notes ? `${notes} ` : ''}Tin cuối ${clock(item.at)}: ${said}`, `  ${link}`)
      html.push(
        `<li style="margin-bottom:10px"><b>${escapeHtml(head)}</b><br>${notes ? `${escapeHtml(notes)}<br>` : ''}Tin cuối ${clock(item.at)}: ${escapeHtml(said)}<br><a href="${escapeHtml(link)}">Mở cuộc chat</a></li>`
      )
    }
    text.push('')
    html.push('</ul>')
  }
  if (more > 0) {
    text.push(`Còn ${more} khách nữa, xem trong hộp thư: ${inbox}`, '')
    html.push(`<p>Còn ${more} khách nữa, <a href="${escapeHtml(inbox)}">xem trong hộp thư</a>.</p>`)
  }
  text.push(`— ${input.shopName}`)
  html.push(`<p>— ${escapeHtml(input.shopName)}</p>`)
  return {
    subject: `Việc sáng nay: ${input.items.length} khách (${kinds.map((kind) => `${count(kind)} ${SHORT[kind]}`).join(', ')})`,
    text: text.join('\n'),
    html: html.join(''),
  }
}
