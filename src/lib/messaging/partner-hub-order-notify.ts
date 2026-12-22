/**
 * Báo kho xử lý đơn (vd 188.com.vn) ngay khi đơn của shop vừa đủ điều kiện xuất
 * (đã cọc / không cần cọc) hoặc bị huỷ, để kho kéo cổng deposited-orders-export ngay
 * thay vì chờ chu kỳ 10 phút. Không gửi dữ liệu đơn — kho tự kéo lại qua cổng xuất đơn.
 *
 * Hợp đồng: contracts/partner-fulfillment-sync-v1.md §1C
 */
import { fetchPartnerHubNotifyTargetFromPg } from '@/lib/db/messaging-partner-fulfillment-sync-pg'
import {
  buildPartnerHubNotifyUrl,
  validateFulfillmentPortalUrl,
} from '@/lib/messaging/partner-fulfillment-sync-core'

const NOTIFY_DEBOUNCE_MS = 2_000
const NOTIFY_TIMEOUT_MS = 8_000

const pendingByPartner = new Map<string, ReturnType<typeof setTimeout>>()

function notifyEnabled(): boolean {
  const raw = (process.env.PARTNER_HUB_ORDER_NOTIFY_ENABLED || '').trim().toLowerCase()
  return !['0', 'false', 'no', 'off'].includes(raw)
}

async function postPartnerHubNotify(url: string): Promise<void> {
  const { readSafeOutboundBuffer, safeOutboundFetch } = await import('@/lib/security/safe-outbound-url')
  const resp = await safeOutboundFetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'nanoai-order-notify/1',
    },
    body: JSON.stringify({
      contract: 'deposited-orders-export',
      version: 1,
      event: 'orders_changed',
      sent_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    }),
    requireHttps: process.env.NODE_ENV === 'production',
    maxRedirects: 0,
    timeoutMs: NOTIFY_TIMEOUT_MS,
  })
  await readSafeOutboundBuffer(resp, 64 * 1024).catch(() => undefined)
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
}

/**
 * Fire-and-forget: không bao giờ throw, không chặn luồng đơn. Nhiều đơn của cùng shop
 * thay đổi liên tiếp được gộp thành 1 lần báo (debounce 2 giây).
 */
export function schedulePartnerHubOrderNotify(orderId: string): void {
  if (!orderId || !notifyEnabled()) return
  void (async () => {
    try {
      const target = await fetchPartnerHubNotifyTargetFromPg(orderId)
      if (!target) return
      const valid = validateFulfillmentPortalUrl(target.source_url)
      if (!valid.ok) return
      const url = buildPartnerHubNotifyUrl(valid.url)
      if (!url) return
      const prev = pendingByPartner.get(target.partner_id)
      if (prev) clearTimeout(prev)
      const timer = setTimeout(() => {
        pendingByPartner.delete(target.partner_id)
        postPartnerHubNotify(url).catch((e) => {
          // Kho vẫn tự kéo định kỳ 10 phút — chỉ ghi log.
          console.warn('[partner-hub-order-notify]', target.partner_id, e instanceof Error ? e.message : e)
        })
      }, NOTIFY_DEBOUNCE_MS)
      timer.unref?.()
      pendingByPartner.set(target.partner_id, timer)
    } catch (e) {
      console.warn('[partner-hub-order-notify] resolve', orderId, e instanceof Error ? e.message : e)
    }
  })()
}
