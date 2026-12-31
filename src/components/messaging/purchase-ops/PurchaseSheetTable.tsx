'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Pencil, Search } from 'lucide-react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { PurchaseAdminOrder, PurchaseAdminOrderItem } from '@/lib/messaging/purchase-ops/types'
import TypedConfirmModal from './TypedConfirmModal'
import {
  daysWaitingSince,
  formatVnd,
  itemEffectiveStatus,
  itemMatchesSearchHighlight,
  normalizeImgUrl,
  orderHasChinaSignals,
  safeHttpUrl,
  truncateWords,
} from './utils'

type Props = {
  orders: PurchaseAdminOrder[]
  api: PurchaseOpsApi
  selectedOrderIds: ReadonlySet<string>
  onToggleOrderSelect: (orderId: string) => void
  onToggleSelectAll?: (orderIds: string[]) => void
  searchQuery?: string
  matchedItemIds?: ReadonlySet<string>
  tagOptions: Array<{ name: string; sort_order: number }>
  onFilterShop: (shopName: string) => void
  onFilterSearch: (query: string) => void
  onOpenDetail: (order: PurchaseAdminOrder) => void
  onOrdersChanged: (orders: PurchaseAdminOrder[]) => void
  onRefreshAll: () => void
  onNotify: (kind: 'ok' | 'err', msg: string) => void
  pageOffset?: number
}

type DraftItemFields = {
  product_sku: string
  product_url: string
  tq_order_no: string
  tq_tracking_no: string
}

const th = 'border border-gray-200 bg-gray-50 px-1.5 py-2 text-left text-[11px] font-semibold text-gray-700'
const td = 'border border-gray-200 px-1.5 py-1 align-top text-xs text-gray-800'

function QuickFindBtn({
  title,
  active,
  disabled,
  onClick,
}: {
  title: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors ${
        active
          ? 'bg-[#ea580c] text-white'
          : disabled
            ? 'text-gray-300'
            : 'text-gray-400 hover:bg-orange-50 hover:text-[#ea580c]'
      }`}
    >
      <Search className="h-3 w-3" />
    </button>
  )
}

export default function PurchaseSheetTable({
  orders,
  api,
  selectedOrderIds,
  onToggleOrderSelect,
  onToggleSelectAll,
  searchQuery,
  matchedItemIds,
  tagOptions,
  onFilterShop,
  onFilterSearch,
  onOpenDetail,
  onOrdersChanged,
  onRefreshAll,
  onNotify,
  pageOffset = 0,
}: Props) {
  const [draft, setDraft] = useState<Record<string, DraftItemFields>>({})
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({})
  const [weightDraft, setWeightDraft] = useState<Record<string, string>>({})
  const [codDraft, setCodDraft] = useState<Record<string, string>>({})
  const [codeInput, setCodeInput] = useState<Record<string, string>>({})
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [hoveredCustomer, setHoveredCustomer] = useState<{ order: PurchaseAdminOrder; x: number; y: number } | null>(null)
  const [hoveredSize, setHoveredSize] = useState<{ text: string; x: number; y: number } | null>(null)
  const [confirmState, setConfirmState] = useState<{
    title: string
    description: string
    confirmWord: string
    onConfirm: () => Promise<void>
  } | null>(null)
  const hideCustomerTimer = useRef<number | null>(null)

  useEffect(() => {
    const nextDraft: Record<string, DraftItemFields> = {}
    const nextNotes: Record<string, string> = {}
    const nextWeights: Record<string, string> = {}
    const nextCod: Record<string, string> = {}
    for (const o of orders) {
      nextNotes[o.id] = o.purchase_note || ''
      nextWeights[o.id] = String(o.shipping_weight_grams ?? o.auto_weight_grams ?? '')
      nextCod[o.id] = String(Math.round(o.remaining_amount || 0))
      for (const it of o.items || []) {
        nextDraft[it.id] = {
          product_sku: it.product_sku || '',
          product_url: it.product_url || '',
          tq_order_no: it.tq_order_no || '',
          tq_tracking_no: it.tq_tracking_no || '',
        }
      }
    }
    setDraft(nextDraft)
    setNoteDraft(nextNotes)
    setWeightDraft(nextWeights)
    setCodDraft(nextCod)
  }, [orders])

  const visibleOrderIds = useMemo(() => orders.map((o) => o.id), [orders])
  const allVisibleSelected =
    visibleOrderIds.length > 0 && visibleOrderIds.every((id) => selectedOrderIds.has(id))

  const codeLegend = useMemo(() => {
    const lines = [
      '0 = Gỡ đã đặt / về kho (cần xác nhận)',
      '1 = Đã đặt hàng TQ',
      '2 = Đủ hàng (đã về kho VN)',
      '4 = Hết hàng',
      '5 = Đơn hoàn',
      '6 = Tag «Sửa COD»',
      '7 = Tag «Đã xác nhận»',
      '8 = Tag «Đang đóng hàng»',
      '9 = Tag «Chưa đủ thông tin»',
      '10 = Tag «Hàng kho»',
    ]
    return lines.join('\n')
  }, [])

  const copyText = useCallback(async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      onNotify('ok', `Đã copy ${label}`)
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1500)
    } catch {
      onNotify('err', 'Không copy được vào clipboard')
    }
  }, [onNotify])

  const scheduleHideCustomer = () => {
    if (hideCustomerTimer.current) window.clearTimeout(hideCustomerTimer.current)
    hideCustomerTimer.current = window.setTimeout(() => setHoveredCustomer(null), 180)
  }

  const cancelHideCustomer = () => {
    if (hideCustomerTimer.current) {
      window.clearTimeout(hideCustomerTimer.current)
      hideCustomerTimer.current = null
    }
  }

  const saveItemPatch = async (
    itemId: string,
    patch: Parameters<PurchaseOpsApi['updateItemsPurchase']>[0],
  ) => {
    setSavingKey(itemId)
    try {
      const res = await api.updateItemsPurchase(patch)
      if (res.orders.length > 0) onOrdersChanged(res.orders)
      onRefreshAll()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lưu thất bại')
    } finally {
      setSavingKey(null)
    }
  }

  const saveOrderPatch = async (
    orderId: string,
    patch: Parameters<PurchaseOpsApi['updateOrder']>[1],
  ) => {
    setSavingKey(`order-${orderId}`)
    try {
      const updated = await api.updateOrder(orderId, patch)
      onOrdersChanged([updated])
      onRefreshAll()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lưu thất bại')
    } finally {
      setSavingKey(null)
    }
  }

  const applyQuickCode = async (order: PurchaseAdminOrder, item: PurchaseAdminOrderItem | null, rawCode: string) => {
    const code = rawCode.trim()
    if (!code) return
    const key = item ? item.id : `order-${order.id}`
    setCodeInput((prev) => ({ ...prev, [key]: '' }))

    const num = Number(code)
    if (num === 0 && item) {
      setConfirmState({
        title: 'Xác nhận gỡ trạng thái',
        description: `Bạn muốn gỡ trạng thái «Đã đặt / Đã về kho / Hết hàng» của sản phẩm:\n${item.product_name} (đơn ${order.order_code})?`,
        confirmWord: 'GO',
        onConfirm: async () => {
          await saveItemPatch(item.id, {
            item_ids: [item.id],
            purchased: false,
            received: false,
            purchase_status: '',
          })
          onNotify('ok', `Đã gỡ trạng thái dòng hàng đơn ${order.order_code}.`)
        },
      })
      return
    }

    if (num === 1 && item) {
      await saveItemPatch(item.id, { item_ids: [item.id], purchased: true, purchase_status: '' })
      onNotify('ok', `Đã đánh «1 Đã đặt» cho ${order.order_code}.`)
      return
    }
    if (num === 2 && item) {
      await saveItemPatch(item.id, { item_ids: [item.id], purchased: true, received: true, purchase_status: '' })
      onNotify('ok', `Đã đánh «2 Đủ hàng» cho ${order.order_code}.`)
      return
    }
    if (num === 4 && item) {
      if (item.purchased_at) {
        setConfirmState({
          title: 'Xác nhận chuyển sang Hết hàng',
          description: `Dòng này đang ở trạng thái «Đã đặt». Chuyển sang «4 Hết hàng» cho đơn ${order.order_code}?`,
          confirmWord: 'HET',
          onConfirm: async () => {
            await saveItemPatch(item.id, { item_ids: [item.id], purchase_status: 'out_of_stock' })
            onNotify('ok', `Đã đánh «4 Hết hàng» cho ${order.order_code}.`)
          },
        })
      } else {
        await saveItemPatch(item.id, { item_ids: [item.id], purchase_status: 'out_of_stock' })
        onNotify('ok', `Đã đánh «4 Hết hàng» cho ${order.order_code}.`)
      }
      return
    }
    if (num === 5) {
      await saveOrderPatch(order.id, { status: 'returned' })
      onNotify('ok', `Đã chuyển đơn ${order.order_code} sang «5 Đơn hoàn».`)
      return
    }
    if (num === 8) {
      const hasPacking = (order.admin_tags || []).some((t) => t.toLowerCase() === 'đang đóng hàng')
      try {
        const updated = await api.updateOrderPacking(order.id, !hasPacking)
        onOrdersChanged([updated])
        onRefreshAll()
        onNotify('ok', hasPacking ? `Đã gỡ «Đang đóng hàng» ${order.order_code}` : `Đã cấp kiện #${updated.packing_seq} cho ${order.order_code}`)
      } catch (err) {
        onNotify('err', err instanceof Error ? err.message : 'Lỗi cập nhật đóng hàng')
      }
      return
    }

    const tagMap: Record<number, string> = {
      6: 'Sửa COD',
      7: 'Đã xác nhận',
      9: 'Chưa đủ thông tin',
      10: 'Hàng kho',
    }
    let tagName = tagMap[num]
    if (!tagName && num >= 11) {
      const custom = tagOptions[num - 6]
      if (custom) tagName = custom.name
    }
    if (tagName) {
      const current = [...(order.admin_tags || [])]
      const exists = current.some((t) => t.toLowerCase() === tagName!.toLowerCase())
      const next = exists ? current.filter((t) => t.toLowerCase() !== tagName!.toLowerCase()) : [...current, tagName]
      try {
        const updated = await api.setOrderTags(order.id, next)
        onOrdersChanged([updated])
        onRefreshAll()
        onNotify('ok', `${exists ? 'Đã gỡ' : 'Đã gắn'} tag «${tagName}» cho ${order.order_code}.`)
      } catch (err) {
        onNotify('err', err instanceof Error ? err.message : 'Lỗi gắn tag')
      }
    } else {
      onNotify('err', `Mã «${code}» không hợp lệ (dùng 0, 1, 2, 4–10).`)
    }
  }

  return (
    <div className="relative overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
      <table className="w-full min-w-[93rem] table-fixed border-collapse text-xs">
        <colgroup>
          <col className="w-7" />
          <col className="w-[6.2rem]" />
          <col className="w-[9rem]" />
          <col className="w-[9rem]" />
          <col className="w-[5.2rem]" />
          <col className="w-[2.8rem]" />
          <col className="w-[1.8rem]" />
          <col className="w-[5.6rem]" />
          <col className="w-[2.8rem]" />
          <col className="w-[6.2rem]" />
          <col />
          <col />
          <col className="w-[8.4rem]" />
          <col className="w-[3.6rem]" />
          <col className="w-[7rem]" />
        </colgroup>
        <thead>
          <tr>
            <th className={`${th} px-1 text-center`}>
              {onToggleSelectAll ? (
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={() => onToggleSelectAll(visibleOrderIds)}
                  className="h-3.5 w-3.5 cursor-pointer accent-[#ea580c]"
                  title="Chọn / bỏ chọn tất cả đơn trên trang này"
                />
              ) : (
                '#'
              )}
            </th>
            <th className={`${th} whitespace-nowrap`}>Mã đơn</th>
            <th className={th}>Sản phẩm</th>
            <th className={th} title="Ghi chú / chú ý nội bộ của admin cho đơn này (bấm vào ô để nhập hoặc sửa)">
              Ghi chú
            </th>
            <th className={th}>Màu</th>
            <th className={`${th} px-1 text-center`}>Size</th>
            <th className={`${th} px-1 text-center`}>SL</th>
            <th className={`${th} whitespace-nowrap`}>Mã SP</th>
            <th className={`${th} whitespace-nowrap`}>Link</th>
            <th className={`${th} whitespace-nowrap`}>Shop TQ</th>
            <th className={`${th} whitespace-nowrap`}>Mã đơn TQ</th>
            <th className={`${th} whitespace-nowrap`}>Mã VC TQ</th>
            <th className={`${th} whitespace-nowrap`}>Trạng thái</th>
            <th
              className={`${th} whitespace-nowrap text-center`}
              title="Trọng lượng đóng gói (gram) — ưu tiên số nhập tay, để trống tự lấy theo DB sản phẩm"
            >
              KL (g)
            </th>
            <th
              className={`${th} whitespace-nowrap text-right`}
              title="Từ trên xuống: Tổng tiền · Đã cọc · Cần thu COD (bấm vào số Cần thu để sửa)"
            >
              Số tiền
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.length === 0 ? (
            <tr>
              <td colSpan={15} className="border border-gray-200 px-4 py-10 text-center text-sm text-gray-500">
                Không có đơn hàng nào khớp bộ lọc hiện tại.
              </td>
            </tr>
          ) : null}

          {orders.map((order, orderIdx) => {
            const isChecked = selectedOrderIds.has(order.id)
            const hasChina = orderHasChinaSignals(order)
            const waitDays = daysWaitingSince(order.deposit_paid_at || order.created_at)
            const items = order.items && order.items.length > 0 ? order.items : [null]
            const span = items.length
            const zebra = orderIdx % 2 === 1 ? 'bg-gray-50/40' : 'bg-white'
            const packedCls = order.packing_seq ? ' bg-indigo-50/40' : ''

            const checkAndIndexCell = (
              <td className={`${td} px-1 text-center`} rowSpan={span}>
                <div className="flex flex-col items-center gap-0.5">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleOrderSelect(order.id)}
                    className="h-3.5 w-3.5 cursor-pointer accent-[#ea580c]"
                    aria-label={`Chọn đơn ${order.order_code} để gửi hàng EMS`}
                  />
                  <span className="text-[10px] tabular-nums text-gray-400">{pageOffset + orderIdx + 1}</span>
                </div>
              </td>
            )

            const orderCodeCell = (
              <td className={`${td} text-[11px]`} rowSpan={span}>
                <button
                  type="button"
                  onClick={() => onOpenDetail(order)}
                  onMouseEnter={(e) => {
                    cancelHideCustomer()
                    const rect = e.currentTarget.getBoundingClientRect()
                    setHoveredCustomer({ order, x: rect.right + 8, y: Math.min(rect.top, window.innerHeight - 220) })
                  }}
                  onMouseLeave={scheduleHideCustomer}
                  className="font-mono font-semibold text-[#ea580c] hover:underline"
                >
                  {order.order_code}
                </button>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {hasChina ? (
                    <span className="rounded bg-rose-50 px-1 py-0 text-[9px] font-bold text-rose-700 ring-1 ring-rose-200">
                      TQ
                    </span>
                  ) : (
                    <span className="rounded bg-emerald-50 px-1 py-0 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                      Kho VN
                    </span>
                  )}
                  {order.order_channel === 'zalo' ? (
                    <span className="rounded bg-sky-50 px-1 py-0 text-[9px] font-bold text-sky-700">Zalo</span>
                  ) : order.order_channel === 'facebook' ? (
                    <span className="rounded bg-blue-50 px-1 py-0 text-[9px] font-bold text-blue-700">FB</span>
                  ) : null}
                  {order.packing_seq ? (
                    <span className="rounded bg-indigo-100 px-1 py-0 text-[9px] font-bold text-indigo-800">
                      #{order.packing_seq}
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 text-[10px] text-gray-500">{waitDays} ngày</div>
                {(order.admin_tags || []).length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-0.5">
                    {order.admin_tags!.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-purple-50 px-1 py-0 text-[9px] font-medium text-purple-800 ring-1 ring-purple-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </td>
            )

            const noteValue = noteDraft[order.id] ?? ''
            const noteCell = (
              <td className={`${td} p-0.5`} rowSpan={span}>
                <textarea
                  rows={2}
                  value={noteValue}
                  placeholder="Ghi chú…"
                  onChange={(e) => setNoteDraft((prev) => ({ ...prev, [order.id]: e.target.value }))}
                  onBlur={() => {
                    if (noteValue.trim() !== (order.purchase_note || '').trim()) {
                      void saveOrderPatch(order.id, { purchase_note: noteValue.trim() || null })
                    }
                  }}
                  className={`w-full resize-none rounded border px-1 py-0.5 text-[11px] leading-tight focus:border-[#ea580c] focus:bg-white focus:outline-none ${
                    noteValue.trim()
                      ? 'border-amber-300 bg-amber-50 font-semibold text-amber-950'
                      : 'border-transparent bg-transparent text-gray-700 hover:border-gray-200'
                  }`}
                />
              </td>
            )

            const weightCell = (
              <td className={`${td} p-0.5 text-center`} rowSpan={span}>
                <input
                  value={weightDraft[order.id] ?? ''}
                  onChange={(e) => setWeightDraft((prev) => ({ ...prev, [order.id]: e.target.value.replace(/\D/g, '') }))}
                  onBlur={() => {
                    const num = Number(weightDraft[order.id] || 0)
                    const current = order.shipping_weight_grams ?? order.auto_weight_grams ?? 0
                    if (num !== current && num > 0) {
                      void saveOrderPatch(order.id, { shipping_weight_grams: num })
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                  }}
                  aria-label={`Trọng lượng (gram) — ${order.order_code}`}
                  className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-center font-mono text-[11px] text-gray-800 hover:border-gray-300 focus:border-[#ea580c] focus:bg-white focus:outline-none disabled:opacity-50"
                />
              </td>
            )

            const dueCell = (
              <td className={`${td} whitespace-nowrap p-0.5 text-right`} rowSpan={span}>
                <div className="flex items-center justify-between text-[10px] text-gray-500">
                  <span className="pl-1">Tổng</span>
                  <span className="pr-0.5 tabular-nums text-gray-800">{formatVnd(order.total_amount)}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-gray-500">
                  <span className="pl-1">Cọc</span>
                  <span className="pr-0.5 tabular-nums text-gray-800">{formatVnd(order.deposit_paid)}</span>
                </div>
                <div
                  className="mt-0.5 flex items-center justify-between border-t border-gray-100 pt-0.5"
                  title="Cần thu COD (bấm vào số để sửa)"
                >
                  <span className="pl-1 text-[10px] font-semibold text-[#ea580c]">Thu</span>
                  <input
                    value={codDraft[order.id] ?? String(Math.round(order.remaining_amount))}
                    onChange={(e) => setCodDraft((prev) => ({ ...prev, [order.id]: e.target.value.replace(/\D/g, '') }))}
                    onBlur={() => {
                      const next = Math.round(Number(codDraft[order.id] || 0))
                      if (next !== Math.round(order.remaining_amount)) {
                        void saveOrderPatch(order.id, { remaining_amount: next })
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                    }}
                    aria-label={`Số tiền COD cần thu — ${order.order_code}`}
                    className="w-full min-w-0 flex-1 rounded border border-transparent bg-transparent px-0.5 py-0 text-right text-[11px] font-bold tabular-nums text-gray-900 hover:border-gray-300 focus:border-[#ea580c] focus:bg-white focus:outline-none disabled:opacity-50"
                  />
                </div>
              </td>
            )

            return items.map((it, ii) => {
              if (!it) {
                return (
                  <tr key={order.id} className={`${zebra}${packedCls} ${isChecked ? 'bg-orange-50/60' : ''}`}>
                    {checkAndIndexCell}
                    {orderCodeCell}
                    <td className={td}>—</td>
                    {noteCell}
                    <td className={td}>—</td>
                    <td className={td}>—</td>
                    <td className={td}>—</td>
                    <td className={td}>—</td>
                    <td className={td}>—</td>
                    <td className={td}>—</td>
                    <td className={td}>—</td>
                    <td className={td}>—</td>
                    <td className={td}>
                      <input
                        value={codeInput[`order-${order.id}`] ?? ''}
                        placeholder="Số"
                        title={codeLegend}
                        onChange={(e) => setCodeInput((prev) => ({ ...prev, [`order-${order.id}`]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void applyQuickCode(order, null, codeInput[`order-${order.id}`] ?? '')
                        }}
                        className="w-8 rounded border border-gray-300 bg-white px-1 py-0.5 text-center font-mono text-[11px] focus:border-[#ea580c] focus:outline-none"
                      />
                    </td>
                    {weightCell}
                    {dueCell}
                  </tr>
                )
              }

              const d = draft[it.id] ?? {
                product_sku: it.product_sku || '',
                product_url: it.product_url || '',
                tq_order_no: it.tq_order_no || '',
                tq_tracking_no: it.tq_tracking_no || '',
              }
              const img = normalizeImgUrl(it.product_image)
              const safeUrl = safeHttpUrl(it.product_url)
              const shopCn = (it.shop_name_chinese || '').trim()
              const isShopCopied = copiedKey === `shop-${it.id}`
              const st = itemEffectiveStatus(it)
              const inactiveCls = st === 'out_of_stock' || st === 'cancelled' ? 'line-through opacity-60' : ''
              const color = it.selected_color_name || it.selected_color || ''
              const sizeText = (it.selected_size || '').trim() || '—'
              const saving = savingKey === it.id

              const statusBadge =
                st === 'out_of_stock' ? (
                  <span className="rounded bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">4 Hết hàng</span>
                ) : st === 'defect' ? (
                  <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Lỗi</span>
                ) : st === 'cancelled' ? (
                  <span className="rounded bg-gray-400 px-1.5 py-0.5 text-[10px] font-bold text-white">Đã huỷ</span>
                ) : st === 'warehouse' ? (
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">Kho VN</span>
                ) : st === 'received' ? (
                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">2 Đủ hàng</span>
                ) : st === 'purchased' ? (
                  <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">1 Đã đặt</span>
                ) : (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                    Chưa đặt
                  </span>
                )

              return (
                <tr key={it.id} className={`${zebra}${packedCls} ${isChecked ? 'bg-orange-50/60' : ''}`}>
                  {ii === 0 ? checkAndIndexCell : null}
                  {ii === 0 ? orderCodeCell : null}
                  <td
                    className={`${td} ${inactiveCls}${
                      matchedItemIds?.has(it.id) ? ' bg-amber-50 ring-1 ring-inset ring-amber-400' : ''
                    }`}
                  >
                    <div className="flex items-start gap-1.5">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt={it.product_name} className="h-8 w-8 shrink-0 rounded object-cover" />
                      ) : (
                        <div className="h-8 w-8 shrink-0 rounded bg-gray-100" />
                      )}
                      <span className="line-clamp-2 text-[11px] leading-tight text-gray-800" title={it.product_name}>
                        {truncateWords(it.product_name, 5)}
                      </span>
                    </div>
                  </td>
                  {ii === 0 ? noteCell : null}
                  <td className={`${td} break-words text-[11px] ${inactiveCls}`}>{color || '—'}</td>
                  <td className={`${td} px-1 text-center text-[11px] ${inactiveCls}`}>
                    <button
                      type="button"
                      onMouseEnter={(e) => {
                        if (sizeText.length <= 3) return
                        const rect = e.currentTarget.getBoundingClientRect()
                        setHoveredSize({ text: sizeText, x: rect.left, y: rect.bottom + 4 })
                      }}
                      onMouseLeave={() => setHoveredSize(null)}
                      className={`mx-auto block w-[2.05rem] truncate rounded ${
                        sizeText.length > 3 ? 'cursor-help underline decoration-dotted decoration-gray-400' : ''
                      }`}
                    >
                      {sizeText}
                    </button>
                  </td>
                  <td className={`${td} px-1 text-center tabular-nums ${inactiveCls}`}>{it.quantity}</td>
                  <td className={`${td} p-0`}>
                    <input
                      value={d.product_sku}
                      disabled={saving}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [it.id]: { ...d, product_sku: e.target.value },
                        }))
                      }
                      onBlur={() => {
                        if (d.product_sku.trim() !== (it.product_sku || '').trim()) {
                          void saveItemPatch(it.id, { item_ids: [it.id], product_sku: d.product_sku.trim() })
                        }
                      }}
                      className={`w-full min-w-0 border-0 bg-transparent px-1 py-1 font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c] disabled:opacity-60 ${inactiveCls}${
                        itemMatchesSearchHighlight(it, d.product_sku, searchQuery)
                          ? ' bg-amber-50 font-semibold text-amber-950 ring-1 ring-inset ring-amber-400'
                          : ''
                      }`}
                    />
                  </td>
                  <td className={`${td} whitespace-nowrap text-[11px]`}>
                    {editingLinkId === it.id ? (
                      <input
                        autoFocus
                        value={d.product_url}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [it.id]: { ...d, product_url: e.target.value },
                          }))
                        }
                        onBlur={() => {
                          setEditingLinkId(null)
                          if (d.product_url.trim() !== (it.product_url || '').trim()) {
                            void saveItemPatch(it.id, { item_ids: [it.id], product_url: d.product_url.trim() })
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                          if (e.key === 'Escape') setEditingLinkId(null)
                        }}
                        className="w-28 rounded border border-[#ea580c] bg-white px-1 py-0.5 text-[10px]"
                      />
                    ) : (
                      <div className="flex items-center gap-0.5">
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-blue-600 hover:underline"
                          >
                            Mở
                          </a>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingLinkId(it.id)}
                          title="Sửa link nguồn"
                          className="text-gray-400 hover:text-[#ea580c]"
                        >
                          <Pencil className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    )}
                  </td>
                  <td className={`${td} text-[11px]`}>
                    {shopCn ? (
                      <div className="flex items-start justify-between gap-0.5">
                        <button
                          type="button"
                          onClick={() => void copyText(`shop-${it.id}`, shopCn, 'tên shop TQ')}
                          className={`line-clamp-2 text-left leading-tight ${
                            isShopCopied ? 'font-medium text-emerald-600' : 'text-gray-800 hover:text-[#ea580c]'
                          }`}
                          title={`Bấm để copy: ${shopCn}`}
                        >
                          {isShopCopied ? '✓ Đã copy' : shopCn}
                        </button>
                        <QuickFindBtn
                          title={`Lọc tất cả đơn của shop ${shopCn}`}
                          onClick={() => onFilterShop(shopCn)}
                        />
                      </div>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  <td className={`${td} p-0`}>
                    <div className="flex items-center pr-0.5">
                      <input
                        value={d.tq_order_no}
                        disabled={saving}
                        placeholder="Mã đơn 1688"
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [it.id]: { ...d, tq_order_no: e.target.value },
                          }))
                        }
                        onBlur={() => {
                          if (d.tq_order_no.trim() !== (it.tq_order_no || '').trim()) {
                            void saveItemPatch(it.id, { item_ids: [it.id], tq_order_no: d.tq_order_no.trim() })
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                        }}
                        className="w-full min-w-0 border-0 bg-transparent px-1 py-1 font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]"
                      />
                      <QuickFindBtn
                        title="Tìm tất cả đơn cùng mã đơn TQ này"
                        disabled={!d.tq_order_no.trim()}
                        active={Boolean(searchQuery && d.tq_order_no.trim() && searchQuery.trim() === d.tq_order_no.trim())}
                        onClick={() => onFilterSearch(d.tq_order_no.trim())}
                      />
                    </div>
                  </td>
                  <td className={`${td} p-0`}>
                    <div className="flex items-center pr-0.5">
                      <input
                        value={d.tq_tracking_no}
                        disabled={saving}
                        placeholder="YT..., SF..."
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [it.id]: { ...d, tq_tracking_no: e.target.value },
                          }))
                        }
                        onBlur={() => {
                          if (d.tq_tracking_no.trim() !== (it.tq_tracking_no || '').trim()) {
                            void saveItemPatch(it.id, { item_ids: [it.id], tq_tracking_no: d.tq_tracking_no.trim() })
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                        }}
                        className="w-full min-w-0 border-0 bg-transparent px-1 py-1 font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]"
                      />
                      <QuickFindBtn
                        title="Tìm tất cả đơn cùng mã VC TQ này"
                        disabled={!d.tq_tracking_no.trim()}
                        active={Boolean(searchQuery && d.tq_tracking_no.trim() && searchQuery.trim() === d.tq_tracking_no.trim())}
                        onClick={() => onFilterSearch(d.tq_tracking_no.trim())}
                      />
                    </div>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <div className="flex items-center justify-between gap-1">
                      {statusBadge}
                      <input
                        value={codeInput[it.id] ?? ''}
                        placeholder="Số"
                        disabled={saving}
                        onChange={(e) => setCodeInput((prev) => ({ ...prev, [it.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void applyQuickCode(order, it, codeInput[it.id] ?? '')
                        }}
                        title={codeLegend}
                        aria-label={`Nhập mã trạng thái/tag — ${order.order_code} — ${it.product_name}`}
                        className="w-8 rounded border border-gray-300 bg-white px-1 py-0.5 text-center font-mono text-[11px] focus:border-[#ea580c] focus:outline-none focus:ring-1 focus:ring-[#ea580c] disabled:opacity-50"
                      />
                    </div>
                  </td>
                  {ii === 0 ? weightCell : null}
                  {ii === 0 ? dueCell : null}
                </tr>
              )
            })
          })}
        </tbody>
      </table>

      {/* Hover popup thông tin khách hàng */}
      {hoveredCustomer ? (
        <div
          onMouseEnter={cancelHideCustomer}
          onMouseLeave={scheduleHideCustomer}
          style={{ left: Math.min(hoveredCustomer.x, window.innerWidth - 310), top: Math.max(8, hoveredCustomer.y) }}
          className="fixed z-50 w-72 rounded-xl border border-gray-200 bg-white p-3 text-xs shadow-2xl"
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono font-bold text-[#ea580c]">{hoveredCustomer.order.order_code}</span>
            <button
              type="button"
              onClick={() => {
                const o = hoveredCustomer.order
                const full = `${o.customer_name}\n${o.customer_phone}\n${o.customer_address}`
                void copyText(`all-${o.id}`, full, 'toàn bộ thông tin khách')
              }}
              className="rounded bg-gray-800 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-[#ea580c]"
            >
              {copiedKey === `all-${hoveredCustomer.order.id}` ? '✓ Đã copy hết' : 'Copy tất cả'}
            </button>
          </div>
          <div className="space-y-1 text-gray-700">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate"><strong>Tên:</strong> {hoveredCustomer.order.customer_name}</span>
              <button
                type="button"
                onClick={() => void copyText(`n-${hoveredCustomer.order.id}`, hoveredCustomer.order.customer_name, 'tên khách')}
                className="text-gray-400 hover:text-[#ea580c]"
              >
                <Copy className="h-3 w-3" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span><strong>SĐT:</strong> {hoveredCustomer.order.customer_phone || '—'}</span>
              {hoveredCustomer.order.customer_phone ? (
                <button
                  type="button"
                  onClick={() => void copyText(`p-${hoveredCustomer.order.id}`, hoveredCustomer.order.customer_phone, 'SĐT')}
                  className="text-gray-400 hover:text-[#ea580c]"
                >
                  <Copy className="h-3 w-3" />
                </button>
              ) : null}
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="line-clamp-3"><strong>Đ/C:</strong> {hoveredCustomer.order.customer_address || '—'}</span>
              {hoveredCustomer.order.customer_address ? (
                <button
                  type="button"
                  onClick={() => void copyText(`a-${hoveredCustomer.order.id}`, hoveredCustomer.order.customer_address, 'địa chỉ')}
                  className="shrink-0 text-gray-400 hover:text-[#ea580c]"
                >
                  <Copy className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {hoveredSize ? (
        <div
          style={{ left: hoveredSize.x, top: hoveredSize.y }}
          className="pointer-events-none fixed z-50 rounded-md bg-gray-900 px-2 py-1 text-[11px] text-white shadow-lg"
        >
          {hoveredSize.text}
        </div>
      ) : null}

      <TypedConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmWord={confirmState?.confirmWord || 'OK'}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const fn = confirmState?.onConfirm
          setConfirmState(null)
          if (fn) void fn()
        }}
      />
    </div>
  )
}
