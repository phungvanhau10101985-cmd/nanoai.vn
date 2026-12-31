'use client'

import { useState } from 'react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { PurchaseAdminOrder } from '@/lib/messaging/purchase-ops/types'
import { formatVnd } from './utils'

type ItemDraft = {
  id?: string
  product_name: string
  product_image: string
  product_url: string
  product_sku: string
  shop_name_chinese: string
  selected_color: string
  selected_size: string
  unit_price: number
  quantity: number
  is_warehouse_item: boolean
  note: string
}

type Props = {
  order: PurchaseAdminOrder
  api: PurchaseOpsApi
  onSaved: (order: PurchaseAdminOrder) => void
  onCancel: () => void
  onNotify: (kind: 'ok' | 'err', msg: string) => void
}

const inputCls =
  'mt-1 w-full rounded border border-gray-200 px-2 py-1.5 text-sm text-gray-900 focus:border-[#ea580c] focus:outline-none'

export default function AdminOrderEditForm({ order, api, onSaved, onCancel, onNotify }: Props) {
  const [customerName, setCustomerName] = useState(order.customer_name || '')
  const [customerPhone, setCustomerPhone] = useState(order.customer_phone || '')
  const [customerEmail, setCustomerEmail] = useState(order.customer_email || '')
  const [customerAddress, setCustomerAddress] = useState(order.customer_address || '')
  const [customerNote, setCustomerNote] = useState(order.customer_note || '')
  const [purchaseNote, setPurchaseNote] = useState(order.purchase_note || '')
  const [adminNotes, setAdminNotes] = useState(order.admin_notes || '')
  const [shippingFee, setShippingFee] = useState(order.shipping_fee || 0)
  const [discountAmount, setDiscountAmount] = useState(order.discount_amount || 0)
  const [depositPaid, setDepositPaid] = useState(order.deposit_paid || 0)
  const [weightGrams, setWeightGrams] = useState<number | ''>(order.shipping_weight_grams ?? '')
  const [items, setItems] = useState<ItemDraft[]>(
    (order.items || []).map((it) => ({
      id: it.id,
      product_name: it.product_name || '',
      product_image: it.product_image || '',
      product_url: it.product_url || '',
      product_sku: it.product_sku || '',
      shop_name_chinese: it.shop_name_chinese || '',
      selected_color: it.selected_color_name || it.selected_color || '',
      selected_size: it.selected_size || '',
      unit_price: it.unit_price || 0,
      quantity: it.quantity || 1,
      is_warehouse_item: Boolean(it.is_warehouse_item),
      note: it.note || '',
    })),
  )
  const [saving, setSaving] = useState(false)

  const subtotal = items.reduce((s, it) => s + Math.max(0, Number(it.unit_price || 0)) * Math.max(1, it.quantity || 1), 0)
  const total = Math.max(0, subtotal - Math.max(0, discountAmount)) + Math.max(0, shippingFee)
  const remaining = Math.max(0, total - Math.max(0, depositPaid))

  const addRow = () => {
    setItems((prev) => [
      ...prev,
      {
        product_name: '',
        product_image: '',
        product_url: '',
        product_sku: '',
        shop_name_chinese: '',
        selected_color: '',
        selected_size: '',
        unit_price: 0,
        quantity: 1,
        is_warehouse_item: false,
        note: '',
      },
    ])
  }

  const handleSave = async () => {
    if (!customerName.trim()) {
      onNotify('err', 'Tên khách hàng không được trống.')
      return
    }
    const validItems = items.filter((it) => it.product_name.trim())
    if (validItems.length === 0) {
      onNotify('err', 'Đơn cần ít nhất 1 sản phẩm.')
      return
    }
    setSaving(true)
    try {
      const updated = await api.editOrder(order.id, {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_email: customerEmail.trim(),
        customer_address: customerAddress.trim(),
        customer_note: customerNote.trim(),
        purchase_note: purchaseNote.trim() || null,
        admin_notes: adminNotes.trim(),
        shipping_fee: Math.max(0, Number(shippingFee || 0)),
        discount_amount: Math.max(0, Number(discountAmount || 0)),
        deposit_paid: Math.max(0, Number(depositPaid || 0)),
        shipping_weight_grams: weightGrams === '' ? null : Math.max(1, Number(weightGrams)),
        items: validItems,
      })
      onSaved(updated)
      onNotify('ok', `Đã lưu thay đổi đơn ${updated.order_code}.`)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lỗi lưu đơn hàng')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="text-xs font-medium text-gray-600">Tên khách</label>
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Số điện thoại</label>
          <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Email</label>
          <input value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className={inputCls} />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-gray-600">Địa chỉ giao hàng</label>
          <input value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">KL đóng gói (g)</label>
          <input
            type="number"
            min={1}
            value={weightGrams}
            onChange={(e) => setWeightGrams(e.target.value ? Number(e.target.value) : '')}
            className={inputCls}
            placeholder="Tự tính"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="text-xs font-medium text-gray-600">Ghi chú khách</label>
          <input value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Ghi chú đặt hàng (cột Ghi chú)</label>
          <input value={purchaseNote} onChange={(e) => setPurchaseNote(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Ghi chú quản trị</label>
          <input value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} className={inputCls} />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-gray-900">Sản phẩm ({items.length})</h4>
          <button
            type="button"
            onClick={addRow}
            className="rounded-lg border border-[#ea580c] px-3 py-1.5 text-xs font-medium text-[#ea580c] hover:bg-orange-50"
          >
            + Thêm sản phẩm
          </button>
        </div>
        <div className="space-y-2">
          {items.map((it, idx) => (
            <div key={it.id || idx} className="rounded-lg border border-gray-200 bg-gray-50 p-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
                <input
                  placeholder="Tên SP *"
                  value={it.product_name}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, product_name: e.target.value } : x)))
                  }
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-xs sm:col-span-2"
                />
                <input
                  placeholder="Mã SP (VD: B5817)"
                  value={it.product_sku}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, product_sku: e.target.value } : x)))
                  }
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-xs font-mono"
                />
                <input
                  placeholder="Màu"
                  value={it.selected_color}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, selected_color: e.target.value } : x)))
                  }
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-xs"
                />
                <input
                  placeholder="Size"
                  value={it.selected_size}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, selected_size: e.target.value } : x)))
                  }
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-xs"
                />
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={1}
                    value={it.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)),
                      )
                    }
                    className="w-14 rounded border border-gray-200 bg-white px-1.5 py-1 text-center text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={it.unit_price}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, unit_price: Math.max(0, Number(e.target.value) || 0) } : x,
                        ),
                      )
                    }
                    className="w-full rounded border border-gray-200 bg-white px-1.5 py-1 text-right text-xs font-mono"
                  />
                </div>
                <input
                  placeholder="Link 1688/Taobao"
                  value={it.product_url}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, product_url: e.target.value } : x)))
                  }
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-xs sm:col-span-3"
                />
                <input
                  placeholder="Shop TQ"
                  value={it.shop_name_chinese}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, shop_name_chinese: e.target.value } : x)))
                  }
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-xs sm:col-span-2"
                />
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={it.is_warehouse_item}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, is_warehouse_item: e.target.checked } : x)),
                        )
                      }
                      className="accent-[#ea580c]"
                    />
                    Kho VN
                  </label>
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-600 hover:underline"
                    >
                      Xóa
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-lg border border-orange-200 bg-orange-50/40 p-3 sm:grid-cols-4">
        <div>
          <label className="text-xs text-gray-600">Phí ship (đ)</label>
          <input
            type="number"
            min={0}
            value={shippingFee}
            onChange={(e) => setShippingFee(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-full rounded border border-gray-200 bg-white px-2 py-1.5 text-right text-sm font-mono"
          />
        </div>
        <div>
          <label className="text-xs text-gray-600">Giảm giá (đ)</label>
          <input
            type="number"
            min={0}
            value={discountAmount}
            onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-full rounded border border-gray-200 bg-white px-2 py-1.5 text-right text-sm font-mono"
          />
        </div>
        <div>
          <label className="text-xs text-gray-600">Đã cọc (đ)</label>
          <input
            type="number"
            min={0}
            value={depositPaid}
            onChange={(e) => setDepositPaid(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-full rounded border border-gray-200 bg-white px-2 py-1.5 text-right text-sm font-mono"
          />
        </div>
        <div className="flex flex-col justify-center text-right text-xs">
          <span className="text-gray-500">Tổng: <strong>{formatVnd(total)} đ</strong></span>
          <span className="text-sm font-bold text-[#c2410c]">COD: {formatVnd(remaining)} đ</span>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="rounded-lg bg-[#ea580c] px-4 py-2 text-sm font-medium text-white hover:bg-[#c2410c] disabled:opacity-60"
        >
          {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
        </button>
      </div>
    </div>
  )
}
