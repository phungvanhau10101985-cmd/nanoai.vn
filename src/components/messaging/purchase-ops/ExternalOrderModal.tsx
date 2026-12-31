'use client'

import { useState } from 'react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { ExternalOrderChannel, PurchaseAdminOrder } from '@/lib/messaging/purchase-ops/types'
import { formatVnd } from './utils'

type DraftItem = {
  key: string
  product_id: string | null
  product_sku: string
  product_name: string
  product_image: string
  product_url: string
  shop_name_chinese: string
  short_ems_name: string
  weight_grams: number | null
  selected_color: string
  selected_size: string
  unit_price: number
  quantity: number
  is_warehouse_item: boolean
}

type Props = {
  open: boolean
  api: PurchaseOpsApi
  onClose: () => void
  onCreated: (order: PurchaseAdminOrder) => void
  onNotify: (kind: 'ok' | 'err', msg: string) => void
}

function emptyItem(): DraftItem {
  return {
    key: Math.random().toString(36).slice(2),
    product_id: null,
    product_sku: '',
    product_name: '',
    product_image: '',
    product_url: '',
    shop_name_chinese: '',
    short_ems_name: '',
    weight_grams: null,
    selected_color: '',
    selected_size: '',
    unit_price: 0,
    quantity: 1,
    is_warehouse_item: false,
  }
}

export default function ExternalOrderModal({ open, api, onClose, onCreated, onNotify }: Props) {
  const [channel, setChannel] = useState<ExternalOrderChannel>('zalo')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [customerNote, setCustomerNote] = useState('')
  const [purchaseNote, setPurchaseNote] = useState('')
  const [depositAmount, setDepositAmount] = useState(0)
  const [shippingFee, setShippingFee] = useState(0)
  const [markDepositPaid, setMarkDepositPaid] = useState(true)
  const [requiresDeposit, setRequiresDeposit] = useState(true)
  const [items, setItems] = useState<DraftItem[]>([emptyItem()])
  const [lookingUpKey, setLookingUpKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  if (!open) return null

  const subtotal = items.reduce((s, it) => s + Math.max(0, Number(it.unit_price || 0)) * Math.max(1, it.quantity || 1), 0)
  const total = subtotal + Math.max(0, Number(shippingFee || 0))

  const handleLookup = async (key: string, query: string) => {
    const q = query.trim()
    if (!q) return
    setLookingUpKey(key)
    try {
      const { product } = await api.lookupExternalProduct(q)
      if (!product) {
        onNotify('err', `Không tìm thấy SP khớp «${q}» trong kho.`)
        return
      }
      setItems((prev) =>
        prev.map((it) =>
          it.key === key
            ? {
                ...it,
                product_id: product.product_id,
                product_sku: product.sku || it.product_sku,
                product_name: product.name || it.product_name,
                product_image: product.product_image || it.product_image,
                product_url: product.product_url || it.product_url,
                shop_name_chinese: product.shop_name_chinese || it.shop_name_chinese,
                short_ems_name: product.short_ems_name || it.short_ems_name,
                weight_grams: product.weight_grams ?? it.weight_grams,
                unit_price: product.price || it.unit_price,
                is_warehouse_item: product.is_warehouse_item,
              }
            : it,
        ),
      )
      onNotify('ok', `Đã điền thông tin: ${product.name}`)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lỗi tra cứu SP')
    } finally {
      setLookingUpKey(null)
    }
  }

  const handleSubmit = async () => {
    if (!customerName.trim()) {
      onNotify('err', 'Nhập tên khách hàng.')
      return
    }
    const validItems = items.filter((it) => it.product_name.trim())
    if (validItems.length === 0) {
      onNotify('err', 'Nhập ít nhất 1 sản phẩm.')
      return
    }
    setSaving(true)
    try {
      const order = await api.createExternalOrder({
        order_channel: channel,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_address: customerAddress.trim(),
        customer_note: customerNote.trim(),
        purchase_note: purchaseNote.trim(),
        shipping_fee: shippingFee,
        deposit_amount: requiresDeposit ? depositAmount : 0,
        deposit_paid: requiresDeposit && markDepositPaid ? depositAmount : 0,
        mark_deposit_paid: markDepositPaid,
        requires_deposit: requiresDeposit,
        items: validItems.map((it) => ({
          product_id: it.product_id,
          product_name: it.product_name,
          product_image: it.product_image || null,
          product_url: it.product_url || null,
          product_sku: it.product_sku || null,
          shop_name_chinese: it.shop_name_chinese || null,
          short_ems_name: it.short_ems_name || null,
          weight_grams: it.weight_grams,
          unit_price: it.unit_price,
          quantity: it.quantity,
          selected_color: it.selected_color || null,
          selected_size: it.selected_size || null,
          is_warehouse_item: it.is_warehouse_item,
        })),
      })
      onCreated(order)
      setCustomerName('')
      setCustomerPhone('')
      setCustomerAddress('')
      setCustomerNote('')
      setPurchaseNote('')
      setDepositAmount(0)
      setShippingFee(0)
      setItems([emptyItem()])
      onClose()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Không tạo được đơn')
    } finally {
      setSaving(false)
    }
  }

  const inputCls =
    'mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm focus:border-[#ea580c] focus:outline-none focus:ring-1 focus:ring-[#ea580c]'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3">
          <h3 className="text-base font-bold text-gray-900">Thêm đơn Zalo / Facebook / Ngoài</h3>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="text-xs font-medium text-gray-700">Kênh tạo đơn</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as ExternalOrderChannel)}
                className={inputCls}
              >
                <option value="zalo">Zalo</option>
                <option value="facebook">Facebook</option>
                <option value="other">Khác</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Tên khách *</label>
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Số điện thoại</label>
              <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Địa chỉ nhận hàng</label>
              <input value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-gray-700">Ghi chú khách</label>
              <input value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Ghi chú nội bộ (cột Ghi chú)</label>
              <input value={purchaseNote} onChange={(e) => setPurchaseNote(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-900">Sản phẩm ({items.length})</h4>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, emptyItem()])}
                className="rounded-lg border border-[#ea580c] px-3 py-1 text-xs font-semibold text-[#ea580c] hover:bg-orange-50"
              >
                + Thêm dòng SP
              </button>
            </div>
            {items.map((it, idx) => (
              <div key={it.key} className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-gray-600">
                  <span>Dòng #{idx + 1}</span>
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.key !== it.key))}
                      className="text-red-600 hover:underline"
                    >
                      Xóa dòng
                    </button>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <div className="flex items-end gap-1">
                    <div className="min-w-0 flex-1">
                      <label className="text-[11px] text-gray-600">Mã SP (tra kho)</label>
                      <input
                        value={it.product_sku}
                        onChange={(e) =>
                          setItems((prev) => prev.map((x) => (x.key === it.key ? { ...x, product_sku: e.target.value } : x)))
                        }
                        className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                        placeholder="VD: B5817"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={lookingUpKey === it.key}
                      onClick={() => void handleLookup(it.key, it.product_sku || it.product_url || it.product_name)}
                      className="rounded bg-[#ea580c] px-2 py-1 text-xs font-semibold text-white hover:bg-[#c2410c] disabled:opacity-50"
                    >
                      Tra
                    </button>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] text-gray-600">Tên sản phẩm *</label>
                    <input
                      value={it.product_name}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x) => (x.key === it.key ? { ...x, product_name: e.target.value } : x)))
                      }
                      className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-600">Đơn giá (đ)</label>
                    <input
                      type="number"
                      min={0}
                      value={it.unit_price}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.key === it.key ? { ...x, unit_price: Math.max(0, Number(e.target.value) || 0) } : x)),
                        )
                      }
                      className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-right text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-600">Màu</label>
                    <input
                      value={it.selected_color}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x) => (x.key === it.key ? { ...x, selected_color: e.target.value } : x)))
                      }
                      className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-600">Size</label>
                    <input
                      value={it.selected_size}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x) => (x.key === it.key ? { ...x, selected_size: e.target.value } : x)))
                      }
                      className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-600">Số lượng</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.key === it.key ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)),
                        )
                      }
                      className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-center text-xs"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-1.5 text-xs text-gray-700">
                      <input
                        type="checkbox"
                        checked={it.is_warehouse_item}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) => (x.key === it.key ? { ...x, is_warehouse_item: e.target.checked } : x)),
                          )
                        }
                        className="accent-[#ea580c]"
                      />
                      Hàng kho VN có sẵn
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] text-gray-600">Link 1688 / Taobao</label>
                    <input
                      value={it.product_url}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x) => (x.key === it.key ? { ...x, product_url: e.target.value } : x)))
                      }
                      className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] text-gray-600">Tên shop TQ</label>
                    <input
                      value={it.shop_name_chinese}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.key === it.key ? { ...x, shop_name_chinese: e.target.value } : x)),
                        )
                      }
                      className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-lg border border-orange-200 bg-orange-50/40 p-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-medium text-gray-700">Phí ship (đ)</label>
              <input
                type="number"
                min={0}
                value={shippingFee}
                onChange={(e) => setShippingFee(Math.max(0, Number(e.target.value) || 0))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Tiền cọc (đ)</label>
              <input
                type="number"
                min={0}
                value={depositAmount}
                disabled={!requiresDeposit}
                onChange={(e) => setDepositAmount(Math.max(0, Number(e.target.value) || 0))}
                className={inputCls}
              />
            </div>
            <div className="flex flex-col justify-center gap-1.5 pt-3 text-xs text-gray-700">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={requiresDeposit}
                  onChange={(e) => setRequiresDeposit(e.target.checked)}
                  className="accent-[#ea580c]"
                />
                Đơn yêu cầu cọc
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={markDepositPaid}
                  onChange={(e) => setMarkDepositPaid(e.target.checked)}
                  className="accent-[#ea580c]"
                />
                Đã nhận cọc (đưa ngay vào hàng chờ)
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-5 py-3">
          <div className="text-sm text-gray-700">
            Tổng đơn: <strong className="text-[#c2410c]">{formatVnd(total)} đ</strong>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit()}
              className="rounded-lg bg-[#ea580c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c2410c] disabled:opacity-50"
            >
              {saving ? 'Đang tạo…' : 'Tạo đơn'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
