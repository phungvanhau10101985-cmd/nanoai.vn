'use client'

import { useEffect, useState } from 'react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { OrderRevisionOut } from '@/lib/messaging/purchase-ops/types'
import { formatDateTimeVn } from './utils'

type Props = {
  orderId: string
  api: PurchaseOpsApi
}

export default function AdminOrderRevisionHistory({ orderId, api }: Props) {
  const [items, setItems] = useState<OrderRevisionOut[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .getOrderRevisions(orderId)
      .then((res) => {
        if (active) setItems(res.items)
      })
      .catch(() => {
        if (active) setItems([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [api, orderId])

  if (loading) return <p className="text-xs text-gray-500">Đang tải lịch sử sửa đơn…</p>
  if (items.length === 0) return <p className="text-xs text-gray-500">Chưa có lịch sử chỉnh sửa.</p>

  return (
    <div className="space-y-2.5">
      {items.map((rev) => (
        <div key={rev.id} className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-gray-900">{rev.summary}</span>
            <span className="text-[11px] text-gray-500">
              {rev.edited_by_label} · {formatDateTimeVn(rev.created_at)}
            </span>
          </div>
          {rev.changes.length > 0 ? (
            <ul className="mt-1.5 space-y-0.5 text-[11px] text-gray-700">
              {rev.changes.map((c, idx) => (
                <li key={idx}>
                  <span className="font-medium">{c.label || c.field}:</span>{' '}
                  <span className="text-gray-500">{String(c.old ?? '—')}</span> →{' '}
                  <span className="font-medium text-[#c2410c]">{String(c.new ?? '—')}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ))}
    </div>
  )
}
