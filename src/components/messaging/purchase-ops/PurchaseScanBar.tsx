'use client'

import { useState } from 'react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { PurchaseAdminOrder, PurchaseScanItemMatch } from '@/lib/messaging/purchase-ops/types'
import { normalizeImgUrl } from './utils'

type Props = {
  api: PurchaseOpsApi
  onOrdersUpdated: (orders: PurchaseAdminOrder[]) => void
  onNotify: (kind: 'ok' | 'err', msg: string) => void
}

export default function PurchaseScanBar({ api, onOrdersUpdated, onNotify }: Props) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [matchedBy, setMatchedBy] = useState<string>('')
  const [items, setItems] = useState<PurchaseScanItemMatch[]>([])
  const [showBulk, setShowBulk] = useState(false)
  const [bulkText, setBulkText] = useState('')

  const handleScan = async () => {
    const q = code.trim()
    if (!q) return
    setBusy(true)
    try {
      const res = await api.scanPurchaseCode(q)
      setMatchedBy(res.matched_by)
      setItems(res.items)
      if (res.items.length === 0) {
        onNotify('err', `Không tìm thấy dòng hàng nào khớp mã «${q}».`)
      }
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lỗi quét mã')
    } finally {
      setBusy(false)
    }
  }

  const handleReceive = async (itemIds: string[]) => {
    if (!itemIds.length) return
    setBusy(true)
    try {
      const res = await api.receivePurchaseItems(itemIds)
      onOrdersUpdated(res.orders)
      setItems((prev) => prev.map((it) => (itemIds.includes(it.id) ? { ...it, received_at: new Date().toISOString() } : it)))
      onNotify('ok', `Đã đánh dấu hàng về kho VN (${itemIds.length} SP).`)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lỗi nhận hàng')
    } finally {
      setBusy(false)
    }
  }

  const handleBulkTracking = async () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    const pairs = lines
      .map((l) => {
        const parts = l.split(/[\t,;| ]+/).filter(Boolean)
        return parts.length >= 2 ? { tq_order_no: parts[0]!, tq_tracking_no: parts[1]! } : null
      })
      .filter((x): x is { tq_order_no: string; tq_tracking_no: string } => Boolean(x))
    if (pairs.length === 0) {
      onNotify('err', 'Nhập mỗi dòng: <mã đơn TQ> <mã VC TQ>')
      return
    }
    setBusy(true)
    try {
      const res = await api.bulkTrackingByTqOrder(pairs)
      onNotify(
        'ok',
        `Đã cập nhật ${res.updated_items} dòng SP.${res.unmatched_orders.length ? ` Chưa khớp: ${res.unmatched_orders.join(', ')}` : ''}`,
      )
      setBulkText('')
      setShowBulk(false)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lỗi dán mã hàng loạt')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mb-3 rounded-xl border border-orange-200 bg-orange-50/50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleScan()
          }}
          placeholder="Quét hoặc nhập mã VC TQ / mã đơn TQ / mã đơn hàng…"
          className="min-w-[16rem] flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-sm focus:border-[#ea580c] focus:outline-none focus:ring-1 focus:ring-[#ea580c]"
        />
        <button
          type="button"
          onClick={() => void handleScan()}
          disabled={busy || !code.trim()}
          className="rounded-lg bg-[#ea580c] px-4 py-2 text-sm font-medium text-white hover:bg-[#c2410c] disabled:opacity-50"
        >
          Tra mã
        </button>
        <button
          type="button"
          onClick={() => setShowBulk((v) => !v)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {showBulk ? 'Đóng dán mã hàng loạt' : 'Dán mã VC hàng loạt'}
        </button>
      </div>

      {showBulk ? (
        <div className="mt-3 rounded-lg border border-gray-200 bg-white p-3">
          <p className="mb-1.5 text-xs text-gray-600">
            Mỗi dòng nhập: <code className="font-mono text-gray-900">MãĐơn1688 MãVậnChuyểnTQ</code> (cách nhau bằng dấu tab, khoảng trắng hoặc dấu phẩy)
          </p>
          <textarea
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            className="w-full rounded-lg border border-gray-300 p-2 font-mono text-xs focus:border-[#ea580c] focus:outline-none"
            placeholder="4981234567890 YT7512345678901"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => void handleBulkTracking()}
              disabled={busy || !bulkText.trim()}
              className="rounded-lg bg-[#ea580c] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#c2410c] disabled:opacity-50"
            >
              Cập nhật mã VC
            </button>
          </div>
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>
              Khớp <strong>{items.length}</strong> dòng SP theo{' '}
              <strong className="text-[#c2410c]">{matchedBy}</strong>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleReceive(items.filter((x) => !x.received_at).map((x) => x.id))}
              className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Đánh dấu tất cả đã về kho
            </button>
          </div>
          <div className="max-h-60 space-y-1.5 overflow-y-auto">
            {items.map((it) => {
              const img = normalizeImgUrl(it.product_image)
              return (
                <div
                  key={it.id}
                  className="flex items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt={it.product_name} className="h-9 w-9 shrink-0 rounded object-cover" />
                  ) : (
                    <div className="h-9 w-9 shrink-0 rounded bg-gray-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900">
                      <span className="font-mono text-[#c2410c]">{it.order_code}</span> · {it.customer_name} ·{' '}
                      {it.customer_phone}
                    </p>
                    <p className="truncate text-gray-600">
                      {it.product_name} — {it.selected_color || '—'} / {it.selected_size || '—'} × {it.quantity}
                    </p>
                  </div>
                  {it.received_at ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      Đã về kho
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReceive([it.id])}
                      className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Nhận hàng
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
