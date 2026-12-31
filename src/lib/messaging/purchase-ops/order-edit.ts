/**
 * Sửa đơn nhanh / chi tiết, ghi lịch sử chỉnh sửa (revisions), lịch trình vận chuyển & hoàn cọc.
 * Multi-tenant theo partner_id.
 */
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { buildSearchText } from './order-item-search'
import {
  COD_EDITED_TAG_KEY,
  COD_EDITED_TAG_NAME,
  INCOMPLETE_INFO_TAG_KEY,
  INCOMPLETE_INFO_TAG_NAME,
  PurchaseFlowError,
  fetchSinglePurchaseOrder,
  isIncompleteOrderInfo,
  tagsFromDb,
  tagsToDb,
} from './purchase-flow'
import type {
  OrderRevisionChange,
  OrderRevisionOut,
  OrderShipmentTimelineOut,
  PurchaseAdminOrder,
} from './types'

async function recordRevision(
  partnerId: string,
  orderId: string,
  userId: string,
  userLabel: string,
  summary: string,
  changes: OrderRevisionChange[],
): Promise<void> {
  if (changes.length === 0) return
  await pgQuery(
    `insert into public.messaging_partner_order_revisions (
       partner_id, order_id, edited_by_user_id, edited_by_label, summary, changes_json
     ) values ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb)`,
    [partnerId, orderId, userId || null, userLabel || 'Admin', summary, JSON.stringify(changes)],
  )
}

export async function quickUpdatePurchaseOrder(input: {
  partnerId: string
  orderId: string
  userId: string
  userLabel: string
  patch: {
    status?: string
    purchase_note?: string | null
    admin_notes?: string | null
    shipping_weight_grams?: number | null
    remaining_amount?: number | null
    tracking_number?: string | null
    shipping_provider?: string | null
    staff_consultation_contacted?: boolean
  }
}): Promise<PurchaseAdminOrder> {
  const before = await fetchSinglePurchaseOrder(input.partnerId, input.orderId)
  if (!before) throw new PurchaseFlowError('Không tìm thấy đơn hàng.')
  const p = input.patch
  const sets: string[] = ['updated_at = now()']
  const params: unknown[] = [input.partnerId, input.orderId]
  const changes: OrderRevisionChange[] = []

  if (p.purchase_note !== undefined) {
    params.push(p.purchase_note === null ? null : String(p.purchase_note).trim() || null)
    sets.push(`purchase_note = $${params.length}`)
    if ((p.purchase_note || '') !== (before.purchase_note || '')) {
      changes.push({ field: 'purchase_note', label: 'Ghi chú nội bộ', old: before.purchase_note, new: p.purchase_note })
    }
  }
  if (p.admin_notes !== undefined) {
    params.push(String(p.admin_notes || '').trim())
    sets.push(`admin_notes = $${params.length}`)
  }
  if (p.shipping_weight_grams !== undefined) {
    const val = p.shipping_weight_grams && p.shipping_weight_grams > 0 ? Math.round(p.shipping_weight_grams) : null
    params.push(val)
    sets.push(`shipping_weight_grams = $${params.length}`)
    if (val !== before.shipping_weight_grams) {
      changes.push({ field: 'shipping_weight_grams', label: 'KL đóng gói (g)', old: before.shipping_weight_grams, new: val })
    }
  }
  if (p.tracking_number !== undefined) {
    params.push(String(p.tracking_number || '').trim())
    sets.push(`tracking_number = $${params.length}`)
  }
  if (p.shipping_provider !== undefined) {
    params.push(String(p.shipping_provider || '').trim())
    sets.push(`shipping_provider = $${params.length}`)
  }
  if (p.staff_consultation_contacted !== undefined) {
    params.push(Boolean(p.staff_consultation_contacted))
    sets.push(`staff_consultation_contacted = $${params.length}`)
  }

  // Sửa nhanh số tiền COD cần thu → cập nhật amount_after_discount = deposit_paid + remaining_amount - shipping_fee + tag «Sửa COD»
  if (p.remaining_amount !== undefined && p.remaining_amount !== null) {
    const newCod = Math.max(0, Math.round(Number(p.remaining_amount)))
    if (newCod !== Math.round(before.remaining_amount)) {
      const targetMerch = Math.max(0, Math.round(before.deposit_paid + newCod - before.shipping_fee))
      params.push(targetMerch)
      sets.push(`amount_after_discount = $${params.length}`)
      const tags = [...(before.admin_tags || [])]
      const stamps = before.admin_tag_stamps ? { ...before.admin_tag_stamps } : {}
      if (!tags.some((t) => t.toLowerCase() === COD_EDITED_TAG_KEY)) {
        tags.push(COD_EDITED_TAG_NAME)
      }
      stamps[COD_EDITED_TAG_KEY] = new Date().toISOString()
      params.push(tagsToDb(tags))
      sets.push(`admin_tags = $${params.length}`)
      params.push(JSON.stringify(stamps))
      sets.push(`admin_tag_stamps = $${params.length}::jsonb`)
      changes.push({ field: 'remaining_amount', label: 'COD cần thu', old: before.remaining_amount, new: newCod })
    }
  }

  if (p.status) {
    const s = p.status.trim()
    if (s === 'cancelled') {
      sets.push(`status = 'cancelled'`, `shipping_status = 'cancelled'`, `cancelled_at = coalesce(cancelled_at, now())`)
    } else if (s === 'returned') {
      sets.push(`shipping_status = 'returned'`, `returned_at = coalesce(returned_at, now())`)
    } else if (s === 'delivered' || s === 'completed') {
      sets.push(`shipping_status = 'delivered'`, `delivered_at = coalesce(delivered_at, now())`)
    } else if (s === 'shipping') {
      sets.push(`shipping_status = 'shipping'`, `shipped_at = coalesce(shipped_at, now())`)
    } else if (s === 'processing') {
      sets.push(`shipping_status = 'packing'`)
    } else if (s === 'confirmed') {
      sets.push(`shipping_status = 'confirmed'`)
    } else if (s === 'deposit_paid') {
      sets.push(`status = 'paid_verified'`, `verified_at = coalesce(verified_at, now())`)
    }
    if (s !== before.status) {
      changes.push({ field: 'status', label: 'Trạng thái', old: before.status, new: s })
    }
  }

  await pgQuery(
    `update public.messaging_partner_orders set ${sets.join(', ')} where partner_id = $1::uuid and id = $2::uuid`,
    params,
  )
  if (changes.length > 0) {
    await recordRevision(input.partnerId, input.orderId, input.userId, input.userLabel, 'Cập nhật nhanh đơn hàng', changes)
  }
  const after = await fetchSinglePurchaseOrder(input.partnerId, input.orderId)
  if (!after) throw new PurchaseFlowError('Không tải lại được đơn hàng.')
  return after
}

export async function fullEditPurchaseOrder(input: {
  partnerId: string
  orderId: string
  userId: string
  userLabel: string
  payload: {
    customer_name?: string
    customer_phone?: string
    customer_email?: string | null
    customer_address?: string
    customer_note?: string | null
    purchase_note?: string | null
    admin_notes?: string | null
    shipping_fee?: number
    discount_amount?: number
    deposit_paid?: number
    shipping_weight_grams?: number | null
    items?: Array<{
      id?: string | null
      product_name: string
      product_image?: string | null
      product_url?: string | null
      product_sku?: string | null
      shop_name_chinese?: string | null
      selected_color?: string | null
      selected_size?: string | null
      unit_price: number
      quantity: number
      is_warehouse_item?: boolean
      note?: string | null
    }>
    summary?: string
  }
}): Promise<PurchaseAdminOrder> {
  const before = await fetchSinglePurchaseOrder(input.partnerId, input.orderId)
  if (!before) throw new PurchaseFlowError('Không tìm thấy đơn hàng.')
  const d = input.payload
  const changes: OrderRevisionChange[] = []

  const custName = d.customer_name !== undefined ? d.customer_name.trim() : before.customer_name
  const custPhone = d.customer_phone !== undefined ? d.customer_phone.trim() : before.customer_phone
  const custEmail = d.customer_email !== undefined ? (d.customer_email || '').trim() : before.customer_email || ''
  const custAddr = d.customer_address !== undefined ? d.customer_address.trim() : before.customer_address
  const shipFee = d.shipping_fee !== undefined ? Math.max(0, Math.round(d.shipping_fee)) : before.shipping_fee
  const discount = d.discount_amount !== undefined ? Math.max(0, Math.round(d.discount_amount)) : before.discount_amount
  const depositPaid = d.deposit_paid !== undefined ? Math.max(0, Math.round(d.deposit_paid)) : before.deposit_paid
  const note = d.customer_note !== undefined ? (d.customer_note || '').trim() : before.customer_note || ''
  const purchaseNote = d.purchase_note !== undefined ? (d.purchase_note || '').trim() || null : before.purchase_note ?? null
  const adminNotes = d.admin_notes !== undefined ? (d.admin_notes || '').trim() : before.admin_notes || ''
  const weight = d.shipping_weight_grams !== undefined ? d.shipping_weight_grams : before.shipping_weight_grams

  let subtotal = before.subtotal
  if (Array.isArray(d.items) && d.items.length > 0) {
    subtotal = Math.round(
      d.items.reduce((acc, it) => acc + Math.max(0, Number(it.unit_price || 0)) * Math.max(1, Math.round(it.quantity || 1)), 0),
    )
    const keepIds = new Set<string>()
    for (let i = 0; i < d.items.length; i += 1) {
      const it = d.items[i]!
      const qty = Math.max(1, Math.min(99, Math.round(it.quantity || 1)))
      const price = Math.max(0, Number(it.unit_price || 0))
      const searchText = buildSearchText({
        productName: it.product_name,
        selectedColor: it.selected_color,
        selectedSize: it.selected_size,
        extraText: it.note,
      })
      if (it.id) {
        keepIds.add(it.id)
        await pgQuery(
          `update public.messaging_partner_order_lines
           set product_name = $2, product_image_url = $3, product_url = $4, source_url = $4,
               product_sku_snapshot = $5, shop_name_chinese_snapshot = $6,
               variant_color = $7, variant_size = $8, unit_price = $9, quantity = $10,
               line_subtotal = $11, is_warehouse_item = $12, note = $13, sort_order = $14,
               search_text = $15, updated_at = now()
           where id = $1::uuid and order_id = $16::uuid`,
          [
            it.id,
            it.product_name.trim(),
            (it.product_image || '').trim(),
            (it.product_url || '').trim(),
            (it.product_sku || '').trim() || null,
            (it.shop_name_chinese || '').trim() || null,
            (it.selected_color || '').trim(),
            (it.selected_size || '').trim(),
            price,
            qty,
            price * qty,
            Boolean(it.is_warehouse_item),
            (it.note || '').trim(),
            i,
            searchText,
            input.orderId,
          ],
        )
      } else {
        const ins = await pgQueryOne<{ id: string }>(
          `insert into public.messaging_partner_order_lines (
             order_id, product_name, product_image_url, product_url, source_url,
             product_sku_snapshot, shop_name_chinese_snapshot, variant_color, variant_size,
             unit_price, quantity, line_subtotal, is_warehouse_item, note, sort_order,
             fulfillment_source, search_text
           ) values (
             $1::uuid, $2, $3, $4, $4,
             $5, $6, $7, $8,
             $9, $10, $11, $12, $13, $14,
             $15, $16
           ) returning id`,
          [
            input.orderId,
            it.product_name.trim(),
            (it.product_image || '').trim(),
            (it.product_url || '').trim(),
            (it.product_sku || '').trim() || null,
            (it.shop_name_chinese || '').trim() || null,
            (it.selected_color || '').trim(),
            (it.selected_size || '').trim(),
            price,
            qty,
            price * qty,
            Boolean(it.is_warehouse_item),
            (it.note || '').trim(),
            i,
            it.is_warehouse_item ? 'vietnam' : 'china',
            searchText,
          ],
        )
        if (ins?.id) keepIds.add(ins.id)
      }
    }
    const existingIds = before.items.map((x) => x.id)
    const toDelete = existingIds.filter((id) => !keepIds.has(id))
    if (toDelete.length > 0) {
      await pgQuery(
        `delete from public.messaging_partner_order_lines where order_id = $1::uuid and id = any($2::uuid[])`,
        [input.orderId, toDelete],
      )
    }
    changes.push({ field: 'items', label: 'Sản phẩm trong đơn', old: `${before.items.length} dòng`, new: `${d.items.length} dòng` })
  }

  const afterDiscount = Math.max(0, subtotal - discount)
  if (custName !== before.customer_name) changes.push({ field: 'customer_name', label: 'Tên khách', old: before.customer_name, new: custName })
  if (custPhone !== before.customer_phone) changes.push({ field: 'customer_phone', label: 'SĐT', old: before.customer_phone, new: custPhone })
  if (custAddr !== before.customer_address) changes.push({ field: 'customer_address', label: 'Địa chỉ', old: before.customer_address, new: custAddr })
  if (shipFee !== before.shipping_fee) changes.push({ field: 'shipping_fee', label: 'Phí ship', old: before.shipping_fee, new: shipFee })
  if (depositPaid !== before.deposit_paid) changes.push({ field: 'deposit_paid', label: 'Đã cọc', old: before.deposit_paid, new: depositPaid })

  const nextTags = tagsFromDb(before.admin_tags?.join(','))
  const nextStamps = before.admin_tag_stamps ? { ...before.admin_tag_stamps } : {}
  const incomplete = isIncompleteOrderInfo(custPhone, custAddr)
  const hasInc = nextTags.some((t) => t.toLowerCase() === INCOMPLETE_INFO_TAG_KEY)
  if (incomplete && !hasInc) {
    nextTags.push(INCOMPLETE_INFO_TAG_NAME)
    nextStamps[INCOMPLETE_INFO_TAG_KEY] = new Date().toISOString()
  } else if (!incomplete && hasInc) {
    const idx = nextTags.findIndex((t) => t.toLowerCase() === INCOMPLETE_INFO_TAG_KEY)
    if (idx >= 0) nextTags.splice(idx, 1)
    delete nextStamps[INCOMPLETE_INFO_TAG_KEY]
  }

  await pgQuery(
    `update public.messaging_partner_orders
     set customer_name = $3, customer_phone = $4, customer_email = $5, shipping_address = $6,
         note = $7, purchase_note = $8, admin_notes = $9, subtotal_amount = $10,
         total_discount_amount = $11, amount_after_discount = $12, shipping_fee_amount = $13,
         paid_amount = $14, shipping_weight_grams = $15,
         admin_tags = $16, admin_tag_stamps = $17::jsonb, updated_at = now()
     where partner_id = $1::uuid and id = $2::uuid`,
    [
      input.partnerId,
      input.orderId,
      custName,
      custPhone,
      custEmail,
      custAddr,
      note,
      purchaseNote,
      adminNotes,
      subtotal,
      discount,
      afterDiscount,
      shipFee,
      depositPaid,
      weight && weight > 0 ? Math.round(weight) : null,
      tagsToDb(nextTags),
      JSON.stringify(nextStamps),
    ],
  )

  await recordRevision(
    input.partnerId,
    input.orderId,
    input.userId,
    input.userLabel,
    d.summary || 'Chỉnh sửa chi tiết đơn hàng',
    changes,
  )
  const after = await fetchSinglePurchaseOrder(input.partnerId, input.orderId)
  if (!after) throw new PurchaseFlowError('Không tải lại được đơn hàng.')
  return after
}

export async function getOrderRevisions(partnerId: string, orderId: string): Promise<OrderRevisionOut[]> {
  const rows = await pgQuery<{
    id: string
    order_id: string
    edited_by_label: string
    summary: string
    changes_json: OrderRevisionChange[] | null
    created_at: string
  }>(
    `select id, order_id, edited_by_label, summary, changes_json, created_at
     from public.messaging_partner_order_revisions
     where partner_id = $1::uuid and order_id = $2::uuid
     order by created_at desc
     limit 100`,
    [partnerId, orderId],
  )
  return rows.map((r) => ({
    id: r.id,
    order_id: r.order_id,
    edited_by_label: r.edited_by_label || 'Admin',
    summary: r.summary || '',
    changes: Array.isArray(r.changes_json) ? r.changes_json : [],
    created_at: new Date(r.created_at).toISOString(),
  }))
}

export async function getOrderShipmentTimeline(partnerId: string, orderId: string): Promise<OrderShipmentTimelineOut | null> {
  const order = await pgQueryOne<{ id: string; fulfillment_source: string; shipping_status: string }>(
    `select id, fulfillment_source, shipping_status
     from public.messaging_partner_orders
     where partner_id = $1::uuid and id = $2::uuid`,
    [partnerId, orderId],
  )
  if (!order) return null
  const events = await pgQuery<{
    id: string
    step_key: string
    title: string
    sort_order: number
    status: 'pending' | 'active' | 'completed' | 'skipped'
    scheduled_at: string | null
    completed_at: string | null
    note: string
    updated_by: string
  }>(
    `select id, step_key, title, sort_order, status, scheduled_at, completed_at, note, updated_by
     from public.messaging_partner_order_shipment_events
     where order_id = $1::uuid
     order by sort_order asc, created_at asc`,
    [orderId],
  )
  return {
    order_id: order.id,
    fulfillment_source: order.fulfillment_source === 'china' ? 'china' : 'vietnam',
    shipping_status: order.shipping_status || 'pending',
    events: events.map((e) => ({
      ...e,
      scheduled_at: e.scheduled_at ? new Date(e.scheduled_at).toISOString() : null,
      completed_at: e.completed_at ? new Date(e.completed_at).toISOString() : null,
    })),
  }
}

export async function performOrderShipmentAction(input: {
  partnerId: string
  orderId: string
  userId: string
  userLabel: string
  action: 'start-vn-packing' | 'clear-customs' | 'out-for-confirm' | 'approve-return' | 'refund-deposit'
  note?: string
  refundAmount?: number
}): Promise<PurchaseAdminOrder> {
  const o = await fetchSinglePurchaseOrder(input.partnerId, input.orderId)
  if (!o) throw new PurchaseFlowError('Không tìm thấy đơn hàng.')
  const nowNote = (input.note || '').trim()

  if (input.action === 'start-vn-packing') {
    await pgQuery(
      `update public.messaging_partner_orders set shipping_status = 'packing', updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [input.partnerId, input.orderId],
    )
    await recordRevision(input.partnerId, input.orderId, input.userId, input.userLabel, 'Bắt đầu đóng gói tại kho VN', [
      { field: 'shipping_status', label: 'Vận chuyển', old: o.status, new: 'packing' },
    ])
  } else if (input.action === 'clear-customs') {
    await pgQuery(
      `update public.messaging_partner_order_lines
       set received_at = coalesce(received_at, now()), updated_at = now()
       where order_id = $1::uuid and coalesce(purchase_status, '') not in ('out_of_stock', 'cancelled')`,
      [input.orderId],
    )
    await recordRevision(input.partnerId, input.orderId, input.userId, input.userLabel, 'Đã thông quan — hàng về shop', [
      { field: 'received_at', label: 'Nhận hàng', old: 'Chưa về', new: 'Đã về shop' },
    ])
  } else if (input.action === 'out-for-confirm') {
    await pgQuery(
      `update public.messaging_partner_orders
       set shipping_status = 'shipping', shipped_at = coalesce(shipped_at, now()), updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [input.partnerId, input.orderId],
    )
    await recordRevision(input.partnerId, input.orderId, input.userId, input.userLabel, 'Đóng hàng & bàn giao shipper', [
      { field: 'shipping_status', label: 'Vận chuyển', old: o.status, new: 'shipping' },
    ])
  } else if (input.action === 'approve-return') {
    await pgQuery(
      `update public.messaging_partner_orders
       set shipping_status = 'returned', returned_at = coalesce(returned_at, now()), updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [input.partnerId, input.orderId],
    )
    await recordRevision(input.partnerId, input.orderId, input.userId, input.userLabel, 'Xác nhận đã nhận đơn hoàn', [
      { field: 'shipping_status', label: 'Vận chuyển', old: o.status, new: 'returned' },
    ])
  } else if (input.action === 'refund-deposit') {
    const amount = Math.max(0, Math.round(input.refundAmount ?? o.deposit_paid))
    await pgQuery(
      `update public.messaging_partner_orders
       set refund_status = 'refunded', refund_amount = $3, refund_note = $4, refunded_at = now(), updated_at = now()
       where partner_id = $1::uuid and id = $2::uuid`,
      [input.partnerId, input.orderId, amount, nowNote],
    )
    await recordRevision(input.partnerId, input.orderId, input.userId, input.userLabel, `Hoàn tiền cọc ${amount.toLocaleString('vi-VN')} đ`, [
      { field: 'refund_amount', label: 'Hoàn cọc', old: 0, new: amount },
    ])
  }

  const after = await fetchSinglePurchaseOrder(input.partnerId, input.orderId)
  if (!after) throw new PurchaseFlowError('Không tải lại được đơn hàng.')
  return after
}
