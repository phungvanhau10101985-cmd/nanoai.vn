'use client'

import { useEffect, useState } from 'react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { OrderShipmentTimelineOut, PurchaseAdminOrder } from '@/lib/messaging/purchase-ops/types'
import AdminOrderEditForm from './AdminOrderEditForm'
import AdminOrderRevisionHistory from './AdminOrderRevisionHistory'
import { formatDateTimeVn, formatVnd, normalizeImgUrl, safeHttpUrl } from './utils'

type Props = {
  order: PurchaseAdminOrder | null
  api: PurchaseOpsApi
  onClose: () => void
  onUpdated: (order: PurchaseAdminOrder) => void
  onNotify: (kind: 'ok' | 'err', msg: string) => void
}

export default function AdminOrderDetailModal({ order, api, onClose, onUpdated, onNotify }: Props) {
  const [tab, setTab] = useState<'detail' | 'edit' | 'history'>('detail')
  const [timeline, setTimeline] = useState<OrderShipmentTimelineOut | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setTab('detail')
    setTimeline(null)
    if (!order) return
    let active = true
    api
      .getOrderShipmentTimeline(order.id)
      .then((res) => {
        if (active) setTimeline(res)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [api, order])

  if (!order) return null

  const runAction = async (
    action: 'start-vn-packing' | 'clear-customs' | 'out-for-confirm' | 'approve-return' | 'refund-deposit',
    confirmMsg?: string,
  ) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return
    setBusy(true)
    try {
      const updated = await api.shipmentAction(order.id, action)
      onUpdated(updated)
      onNotify('ok', `Đã cập nhật đơn ${updated.order_code}.`)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Thao tác thất bại')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-mono text-lg font-bold text-[#ea580c]">{order.order_code}</h3>
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                {order.status}
              </span>
              {order.packing_seq ? (
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                  Kiện #{order.packing_seq}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-gray-500">
              Tạo lúc {formatDateTimeVn(order.created_at)}
              {order.deposit_paid_at ? ` · Cọc lúc ${formatDateTimeVn(order.deposit_paid_at)}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-xs">
              {(
                [
                  ['detail', 'Chi tiết'],
                  ['edit', 'Sửa đơn'],
                  ['history', 'Lịch sử'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`rounded-md px-3 py-1 font-medium ${
                    tab === k ? 'bg-white text-[#ea580c] shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button type="button" onClick={onClose} className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100">
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'edit' ? (
            <AdminOrderEditForm
              order={order}
              api={api}
              onSaved={(u) => {
                onUpdated(u)
                setTab('detail')
              }}
              onCancel={() => setTab('detail')}
              onNotify={onNotify}
            />
          ) : tab === 'history' ? (
            <AdminOrderRevisionHistory orderId={order.id} api={api} />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-200 p-3 text-xs">
                  <h4 className="mb-1.5 font-semibold text-gray-900">Thông tin khách hàng</h4>
                  <p><strong>Tên:</strong> {order.customer_name}</p>
                  <p><strong>SĐT:</strong> {order.customer_phone || '—'}</p>
                  <p><strong>Email:</strong> {order.customer_email || '—'}</p>
                  <p><strong>Địa chỉ:</strong> {order.customer_address || '—'}</p>
                  {order.customer_note ? <p className="mt-1 text-amber-800"><strong>Ghi chú khách:</strong> {order.customer_note}</p> : null}
                  {order.purchase_note ? <p className="mt-1 text-amber-900"><strong>Ghi chú đặt hàng:</strong> {order.purchase_note}</p> : null}
                </div>
                <div className="rounded-lg border border-gray-200 p-3 text-xs">
                  <h4 className="mb-1.5 font-semibold text-gray-900">Thanh toán & vận chuyển</h4>
                  <p><strong>Tổng tiền:</strong> {formatVnd(order.total_amount)} đ</p>
                  <p><strong>Đã cọc:</strong> {formatVnd(order.deposit_paid)} đ</p>
                  <p className="text-sm font-bold text-[#c2410c]">
                    Cần thu COD: {formatVnd(order.remaining_amount)} đ
                  </p>
                  <p className="mt-1"><strong>EMS / Vận đơn:</strong> {order.ems_tracking_code || order.tracking_number || '—'}</p>
                  <p><strong>Trọng lượng:</strong> {order.shipping_weight_grams || order.auto_weight_grams || 500} g</p>
                  {(order.admin_tags || []).length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {order.admin_tags!.map((t) => (
                        <span key={t} className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-medium text-[#ea580c]">
                          {t}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-semibold text-gray-900">Sản phẩm ({order.items.length})</h4>
                <div className="divide-y divide-gray-200 rounded-lg border border-gray-200">
                  {order.items.map((it) => {
                    const img = normalizeImgUrl(it.product_image)
                    const href = safeHttpUrl(it.product_url)
                    return (
                      <div key={it.id} className="flex items-start gap-3 p-2.5 text-xs">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img} alt={it.product_name} className="h-12 w-12 shrink-0 rounded object-cover" />
                        ) : (
                          <div className="h-12 w-12 shrink-0 rounded bg-gray-100" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-900">{it.product_name}</p>
                          <p className="text-gray-600">
                            Màu: {it.selected_color_name || it.selected_color || '—'} · Size: {it.selected_size || '—'} · SL: {it.quantity}
                            {it.product_sku ? ` · Mã SP: ${it.product_sku}` : ''}
                          </p>
                          <p className="font-mono text-[11px] text-gray-500">
                            Đơn TQ: {it.tq_order_no || '—'} · VC TQ: {it.tq_tracking_no || '—'}
                            {href ? (
                              <>
                                {' · '}
                                <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#ea580c] hover:underline">
                                  Mở link nguồn
                                </a>
                              </>
                            ) : null}
                          </p>
                        </div>
                        <div className="text-right font-mono font-semibold text-gray-900">
                          {formatVnd(it.total_price)} đ
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {timeline && timeline.events.length > 0 ? (
                <div className="rounded-lg border border-gray-200 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-900">Hành trình vận chuyển</h4>
                  <div className="space-y-1.5 text-xs">
                    {timeline.events.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2">
                        <span className={ev.status === 'completed' ? 'font-medium text-emerald-700' : 'text-gray-600'}>
                          {ev.status === 'completed' ? '✓' : '○'} {ev.title}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {ev.completed_at ? formatDateTimeVn(ev.completed_at) : ev.scheduled_at ? formatDateTimeVn(ev.scheduled_at) : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {tab === 'detail' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 bg-gray-50 px-5 py-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('clear-customs')}
                className="rounded-lg bg-[#ea580c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c2410c] disabled:opacity-60"
              >
                Đã thông quan — hàng về shop
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('start-vn-packing')}
                className="rounded-lg border border-[#ea580c] bg-white px-3 py-1.5 text-xs font-semibold text-[#ea580c] hover:bg-orange-50 disabled:opacity-60"
              >
                Đóng gói kho VN
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('out-for-confirm')}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Bàn giao shipper
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('approve-return', 'Xác nhận đã nhận đơn hoàn này?')}
                className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                Xác nhận hoàn
              </button>
              {order.deposit_paid > 0 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('refund-deposit', `Hoàn tiền cọc ${formatVnd(order.deposit_paid)} đ?`)}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  Hoàn cọc
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
            >
              Đóng
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
