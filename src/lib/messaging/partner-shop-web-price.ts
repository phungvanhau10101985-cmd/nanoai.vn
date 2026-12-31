import { formatVnd } from '@/lib/messaging/partner-ai-deposit-amount'
import { parseShopWebMember, type ShopWebMember } from '@/lib/messaging/partner-ai-web-member'

/**
 * Giá đang bán trên web của shop: đợt giảm giá chung và hàng thanh lý trong kho.
 * Địa chỉ suy từ cổng tra đơn shop đã khai (`…/api/v1/shipping/lookup`). Shop không có cổng này thì null.
 * Chỉ gửi đi mã mẫu, không gửi thông tin khách.
 */
export type ShopWebSale = {
  label: string
  percent: number
  /** Ngày giảm giá, dạng 1/1/2027. */
  day: string
  startMs: number
  endMs: number
}

export type ShopWebClearanceItem = { sku: string; size: string; color: string; price: number }

const TIMEOUT_MS = 3_000
const SALE_TTL_MS = 10 * 60_000
const ITEM_TTL_MS = 5 * 60_000
const FAIL_TTL_MS = 60_000
const MAX_CACHED = 300

function record(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
}

export function shopWebApiBase(lookupUrl: string | null | undefined): string | null {
  try {
    const url = new URL(String(lookupUrl ?? '').trim())
    const path = url.pathname.match(/^(.*\/api\/v1)\/shipping\/lookup\/?$/)?.[1]
    return url.protocol === 'https:' && path ? `${url.origin}${path}` : null
  } catch {
    return null
  }
}

/** Đợt giảm giá đang chạy hoặc đã báo trước trên web. Không có thì null. */
export function parseShopWebSale(raw: unknown, now = Date.now()): ShopWebSale | null {
  const row = record(raw)
  if (!row || row.enabled !== true) return null
  const percent = Number(row.discount_percent)
  const startMs = Date.parse(String(row.active_start_at ?? ''))
  const endMs = Date.parse(String(row.active_end_at ?? ''))
  if (!(percent > 0 && percent < 90) || !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < now) return null
  const day = new Date(startMs + 7 * 3_600_000)
  return {
    label: String(row.event_label ?? '').trim() || 'giảm giá toàn web',
    percent,
    day: `${day.getUTCDate()}/${day.getUTCMonth() + 1}/${day.getUTCFullYear()}`,
    startMs,
    endMs,
  }
}

/** Các chiếc thanh lý của đúng mã gốc, giá đang bán trên web. */
export function parseShopWebClearance(raw: unknown, baseSku: string): ShopWebClearanceItem[] | null {
  const list = record(raw)?.products
  if (!Array.isArray(list)) return null
  const base = `${baseSku.trim().toUpperCase()}/`
  return list.flatMap((entry) => {
    const row = record(entry)
    const sku = String(row?.code ?? '').trim()
    const price = Number(row?.price)
    if (!row || !sku.toUpperCase().startsWith(base) || !(price >= 1_000)) return []
    const sizes = Array.isArray(row.sizes) ? row.sizes : []
    const colors = Array.isArray(row.colors) ? row.colors : []
    const color = String(record(colors[0])?.name ?? '').trim()
    return [
      {
        sku,
        size: String(sizes[0] ?? '').trim(),
        color: /^(?:như ảnh|ảnh màu|nan)/iu.test(color.normalize('NFC')) ? '' : color,
        price,
      },
    ]
  })
}

const cache = new Map<string, { until: number; value: unknown }>()

async function getJson(url: string, ttlMs: number): Promise<unknown> {
  const hit = cache.get(url)
  if (hit && hit.until > Date.now()) return hit.value
  let value: unknown = null
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (res.ok) value = await res.json()
  } catch (e) {
    console.warn('[shop-web-price]', e instanceof Error ? e.message : e)
  }
  if (cache.size >= MAX_CACHED) cache.clear()
  cache.set(url, { until: Date.now() + (value === null ? FAIL_TTL_MS : ttlMs), value })
  return value
}

/** `reached`: web có trả lời. Không trả lời thì không được nói web đang không giảm giá. */
export async function fetchShopWebSale(base: string): Promise<{ reached: boolean; sale: ShopWebSale | null }> {
  const raw = await getJson(`${base}/sale-calendar/current`, SALE_TTL_MS)
  return { reached: record(raw) !== null, sale: parseShopWebSale(raw) }
}

/** Các hạng khách hàng thân quen có giảm giá. Web không có hoặc không trả lời thì null. */
export async function fetchShopWebMember(base: string): Promise<ShopWebMember | null> {
  return parseShopWebMember(await getJson(`${base}/loyalty/tiers`, SALE_TTL_MS))
}

/** null khi web không trả lời, mảng rỗng khi web không còn chiếc nào. */
export async function fetchShopWebClearance(base: string, sku: string): Promise<ShopWebClearanceItem[] | null> {
  const baseSku = sku.split('/')[0].trim()
  if (!/^[A-Z\d_-]{3,40}$/i.test(baseSku)) return null
  const query = new URLSearchParams({
    limit: '12',
    warehouse_clearance_only: 'true',
    include_warehouse_clearance: 'true',
    q: baseSku,
  })
  return parseShopWebClearance(await getJson(`${base}/products?${query}`, ITEM_TTL_MS), baseSku)
}

export function salePriceOn(listPrice: number, sale: Pick<ShopWebSale, 'percent'>): number {
  return Math.max(0, Math.round(listPrice - (listPrice * sale.percent) / 100))
}

export function shopWebSaleIsActive(sale: ShopWebSale | null | undefined, now = Date.now()): boolean {
  return Boolean(sale && sale.startMs <= now && now <= sale.endMs)
}

/** Câu cho AI: giá gốc và giá khi tự đặt trên web. `prices` rỗng khi chưa rõ mẫu. */
export function webSalePromptNote(sale: ShopWebSale, prices: number[], now = Date.now()): string {
  const shown = [...new Set(prices)].slice(0, 4)
  const only = 'Chỉ giảm khi khách tự đặt trên web; đơn chốt qua Zalo, Facebook hay điện thoại không được giảm.'
  if (shopWebSaleIsActive(sale, now)) {
    const pairs = shown.map((price) => `giá gốc ${formatVnd(price)}, tự đặt trên web còn ${formatVnd(salePriceOn(price, sale))}`)
    return `Web đang có ${sale.label}, giảm ${sale.percent}%, hết ngày ${sale.day}. ${only}${
      pairs.length ? ` Mẫu này: ${pairs.join('; ')}. Nhắc tới giá thì nói cả giá gốc và giá sau giảm này.` : ''
    } Cấm nói web chưa có giảm giá.`
  }
  const pairs = shown.map((price) => `hiện ${formatVnd(price)}, đặt trên web trong ngày ${sale.day} còn ${formatVnd(salePriceOn(price, sale))}`)
  return `Web đã báo trước ${sale.label}: giảm ${sale.percent}%, chỉ trong ngày ${sale.day}. Hôm nay chưa giảm, đặt hôm nay vẫn giá gốc. ${only}${
    pairs.length ? ` Mẫu này: ${pairs.join('; ')}.` : ''
  } Khách hỏi giảm giá thì nói rõ ngày và mức giảm này. Cấm nói chưa có lịch hay chưa có chương trình.`
}
