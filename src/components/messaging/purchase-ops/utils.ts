'use client'

import type { PurchaseAdminOrder, PurchaseAdminOrderItem } from '@/lib/messaging/purchase-ops/types'

export function formatVnd(n: number | null | undefined): string {
  const num = Number(n ?? 0)
  if (!Number.isFinite(num)) return '0'
  return Math.round(num).toLocaleString('vi-VN')
}

export function formatDateTimeVn(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })
}

export function truncateWords(raw: string | null | undefined, maxWords = 4): string {
  const s = String(raw || '').trim()
  if (!s) return '—'
  const parts = s.split(/\s+/)
  if (parts.length <= maxWords) return s
  return `${parts.slice(0, maxWords).join(' ')}…`
}

export function safeHttpUrl(raw: string | null | undefined): string | null {
  const s = String(raw || '').trim()
  if (!s) return null
  if (/^https?:\/\//i.test(s)) return s
  if (s.startsWith('//')) return `https:${s}`
  return null
}

export function normalizeImgUrl(raw: string | null | undefined): string | null {
  const s = String(raw || '').trim()
  if (!s) return null
  if (s.startsWith('//')) return `https:${s}`
  if (/^https?:\/\//i.test(s) || s.startsWith('/')) return s
  return null
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function isChinaSourceUrl(raw: string | null | undefined): boolean {
  const s = String(raw || '').toLowerCase()
  return /(^|\/\/|\.)(1688|taobao|tmall)\.com([/:?]|$)/.test(s)
}

export function orderHasChinaSignals(order: Pick<PurchaseAdminOrder, 'items'>): boolean {
  return (order.items || []).some(
    (it) => !it.is_warehouse_item && (isChinaSourceUrl(it.product_url) || Boolean((it.shop_name_chinese || '').trim())),
  )
}

export function daysWaitingSince(iso: string | null | undefined): number {
  if (!iso) return 0
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return 0
  const vnToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const vnStart = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(t))
  const [y1, m1, d1] = vnToday.split('-').map(Number)
  const [y2, m2, d2] = vnStart.split('-').map(Number)
  const diff = Date.UTC(y1 || 1970, (m1 || 1) - 1, d1 || 1) - Date.UTC(y2 || 1970, (m2 || 1) - 1, d2 || 1)
  return Math.max(0, Math.round(diff / 86_400_000))
}

export function itemEffectiveStatus(it: PurchaseAdminOrderItem): 'out_of_stock' | 'defect' | 'cancelled' | 'purchased' | 'received' | 'warehouse' | 'pending' {
  if (it.purchase_status === 'out_of_stock') return 'out_of_stock'
  if (it.purchase_status === 'defect') return 'defect'
  if (it.purchase_status === 'cancelled') return 'cancelled'
  if (it.is_warehouse_item) return 'warehouse'
  if (it.received_at) return 'received'
  if (it.purchased_at || (it.tq_order_no || '').trim()) return 'purchased'
  return 'pending'
}

export function itemMatchesSearchHighlight(
  it: PurchaseAdminOrderItem,
  skuDraft: string | undefined,
  searchQuery: string | undefined,
): boolean {
  const q = (searchQuery || '').trim().toLowerCase()
  if (!q) return false
  const vals = [
    skuDraft ?? it.product_sku ?? '',
    it.tq_order_no ?? '',
    it.tq_tracking_no ?? '',
    it.product_code ?? '',
  ]
  return vals.some((v) => v && v.toLowerCase().includes(q))
}
