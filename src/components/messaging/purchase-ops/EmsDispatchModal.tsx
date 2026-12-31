'use client'

import { useEffect, useState } from 'react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { EmsDispatchGroupInput, PurchaseAdminOrder } from '@/lib/messaging/purchase-ops/types'
import { formatVnd } from './utils'

type ParcelDraft = {
  id: string
  orders: PurchaseAdminOrder[]
  productName: string
  weightGrams: number
  quantity: number
  codAmount: number
  note: string
}

type Props = {
  open: boolean
  orders: PurchaseAdminOrder[]
  api: PurchaseOpsApi
  onClose: () => void
  onDispatched: (batchId: string, msg: string) => void
  onNotify: (kind: 'ok' | 'err', msg: string) => void
}

const cellInput =
  'w-full rounded border border-gray-300 bg-white px-1.5 py-1 text-xs text-gray-900 focus:border-[#ea580c] focus:outline-none focus:ring-1 focus:ring-[#ea580c]'

function todayVnIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
}

function buildInitialParcels(orders: PurchaseAdminOrder[]): ParcelDraft[] {
  return orders.map((o) => {
    const active = o.items.filter((it) => !['out_of_stock', 'defect', 'cancelled'].includes(String(it.purchase_status || '')))
    const qty = active.reduce((s, it) => s + Math.max(1, it.quantity || 1), 0) || 1
    const weight = o.shipping_weight_grams || o.auto_weight_grams || qty * 500
    const name = active.map((it) => it.short_ems_name || it.product_name).filter(Boolean).join(', ').slice(0, 120) || 'Quần áo'
    return {
      id: o.id,
      orders: [o],
      productName: name,
      weightGrams: weight,
      quantity: qty,
      codAmount: Math.max(0, Math.round(o.remaining_amount)),
      note: '',
    }
  })
}

export default function EmsDispatchModal({ open, orders, api, onClose, onDispatched, onNotify }: Props) {
  const [dispatchDate, setDispatchDate] = useState(todayVnIso)
  const [parcels, setParcels] = useState<ParcelDraft[]>([])
  const [mergeMode, setMergeMode] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setDispatchDate(todayVnIso())
      setMergeMode(false)
      setParcels(buildInitialParcels(orders))
    }
  }, [open, orders])

  if (!open) return null

  const toggleMerge = (checked: boolean) => {
    setMergeMode(checked)
    if (!checked) {
      setParcels(buildInitialParcels(orders))
      return
    }
    const groups = new Map<string, PurchaseAdminOrder[]>()
    for (const o of orders) {
      const key = (o.customer_phone || '').replace(/\D/g, '').slice(-9) || o.id
      const list = groups.get(key) ?? []
      list.push(o)
      groups.set(key, list)
    }
    const merged: ParcelDraft[] = []
    for (const [key, list] of groups.entries()) {
      const allItems = list.flatMap((o) =>
        o.items.filter((it) => !['out_of_stock', 'defect', 'cancelled'].includes(String(it.purchase_status || ''))),
      )
      const qty = allItems.reduce((s, it) => s + Math.max(1, it.quantity || 1), 0) || 1
      const weight = list.reduce((s, o) => s + (o.shipping_weight_grams || o.auto_weight_grams || 500), 0)
      const cod = list.reduce((s, o) => s + Math.max(0, Math.round(o.remaining_amount)), 0)
      const name = Array.from(new Set(allItems.map((it) => it.short_ems_name || it.product_name).filter(Boolean))).join(', ').slice(0, 120)
      merged.push({
        id: key,
        orders: list,
        productName: name || 'Quần áo',
        weightGrams: weight,
        quantity: qty,
        codAmount: cod,
        note: '',
      })
    }
    setParcels(merged)
  }

  const totalOrders = parcels.reduce((s, p) => s + p.orders.length, 0)
  const totalCod = parcels.reduce((s, p) => s + Math.max(0, Math.round(p.codAmount)), 0)

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const groups: EmsDispatchGroupInput[] = parcels.map((p) => ({
        order_ids: p.orders.map((o) => o.id),
        product_name: p.productName,
        weight_grams: p.weightGrams,
        quantity: p.quantity,
        cod_amount: p.codAmount,
        note: p.note,
      }))
      const res = await api.dispatchOrdersToEms({ dispatch_date: dispatchDate, groups })
      onDispatched(res.batch_id, res.message)
      onClose()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lỗi gửi hàng EMS')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-3">
          <div>
            <h3 className="text-base font-bold text-gray-900">Gửi hàng EMS</h3>
            <p className="text-xs text-gray-500">
              Cấp mã gói H&lt;DDMMYY&gt;&lt;STT&gt; không trùng trong ngày và đẩy đơn sang tab «Đã gửi».
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
              <input
                type="checkbox"
                checked={mergeMode}
                onChange={(e) => toggleMerge(e.target.checked)}
                className="accent-[#ea580c]"
              />
              Ghép đơn cùng SĐT khách
            </label>
            <input
              type="date"
              value={dispatchDate}
              onChange={(e) => setDispatchDate(e.target.value)}
              className="rounded-md border border-gray-300 bg-white px-2 py-1 font-mono text-xs text-gray-800 focus:border-[#ea580c] focus:outline-none"
            />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2 py-1 text-sm text-gray-500 hover:bg-gray-100"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-gray-50 text-left text-[11px] uppercase text-gray-600">
              <tr>
                <th className="border border-gray-200 px-2 py-1.5">#</th>
                <th className="border border-gray-200 px-2 py-1.5">Đơn hàng</th>
                <th className="border border-gray-200 px-2 py-1.5">Khách hàng</th>
                <th className="border border-gray-200 px-2 py-1.5">Tên SP gửi EMS</th>
                <th className="w-20 border border-gray-200 px-2 py-1.5 text-center">KL (g)</th>
                <th className="w-16 border border-gray-200 px-2 py-1.5 text-center">SL</th>
                <th className="w-28 border border-gray-200 px-2 py-1.5 text-right">COD (đ)</th>
              </tr>
            </thead>
            <tbody>
              {parcels.map((p, idx) => (
                <tr key={p.id}>
                  <td className="border border-gray-200 px-2 py-1.5 text-center tabular-nums">{idx + 1}</td>
                  <td className="border border-gray-200 px-2 py-1.5">
                    <div className="flex flex-wrap gap-1">
                      {p.orders.map((o) => (
                        <span key={o.id} className="font-mono font-semibold text-[#ea580c]">
                          {o.order_code}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="border border-gray-200 px-2 py-1.5">
                    <div className="font-medium text-gray-900">{p.orders[0]?.customer_name}</div>
                    <div className="text-[11px] text-gray-500">{p.orders[0]?.customer_phone}</div>
                  </td>
                  <td className="border border-gray-200 p-1">
                    <input
                      className={cellInput}
                      value={p.productName}
                      onChange={(e) =>
                        setParcels((prev) => prev.map((x) => (x.id === p.id ? { ...x, productName: e.target.value } : x)))
                      }
                    />
                  </td>
                  <td className="border border-gray-200 p-1">
                    <input
                      type="number"
                      min={1}
                      className={`${cellInput} text-center`}
                      value={p.weightGrams}
                      onChange={(e) =>
                        setParcels((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, weightGrams: Math.max(1, Number(e.target.value) || 500) } : x)),
                        )
                      }
                    />
                  </td>
                  <td className="border border-gray-200 p-1">
                    <input
                      type="number"
                      min={1}
                      className={`${cellInput} text-center`}
                      value={p.quantity}
                      onChange={(e) =>
                        setParcels((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)),
                        )
                      }
                    />
                  </td>
                  <td className="border border-gray-200 p-1">
                    <input
                      type="number"
                      min={0}
                      className={`${cellInput} text-right font-mono font-bold`}
                      value={p.codAmount}
                      onChange={(e) =>
                        setParcels((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, codAmount: Math.max(0, Number(e.target.value) || 0) } : x)),
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 bg-gray-50 px-5 py-3">
          <div className="text-xs text-gray-700">
            <strong>{parcels.length}</strong> gói hàng ({totalOrders} đơn) · Tổng COD thu hộ:{' '}
            <strong className="text-sm tabular-nums text-[#c2410c]">{formatVnd(totalCod)} đ</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={submitting || parcels.length === 0}
              onClick={() => void handleSubmit()}
              className="rounded-lg bg-[#ea580c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c2410c] disabled:opacity-50"
            >
              {submitting ? 'Đang gửi EMS…' : 'Xác nhận gửi hàng EMS'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
