/**
 * Typed HTTP client cho API Quản lý đơn đặt và gửi trên nanoai.vn.
 * Tất cả request đều đi qua /api/messaging/partners/:partnerId/purchase-ops/...
 */
import type {
  AdminOrderListResponse,
  EmsDispatchDateGroup,
  EmsDispatchGroupInput,
  EmsDispatchResult,
  ExternalOrderChannel,
  ExternalOrderSourceOut,
  ExternalProductLookupResult,
  OrderRevisionOut,
  OrderShipmentTimelineOut,
  PurchaseAdminOrder,
  PurchaseGoogleSheetStatus,
  PurchaseGoogleSheetSyncResult,
  PurchaseOrderTagsResponse,
  PurchaseScanResponse,
  PurchaseStage,
  PurchaseVisualSearchOut,
} from './types'

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string; error?: string }
    throw new Error(err.detail || err.error || `Lỗi ${res.status}`)
  }
  return (await res.json()) as T
}

async function reqBlob(url: string): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string; error?: string }
    throw new Error(err.detail || err.error || `Tải file lỗi ${res.status}`)
  }
  const cd = res.headers.get('content-disposition') || ''
  const match = /filename="?([^";]+)"?/i.exec(cd)
  return { blob: await res.blob(), filename: match?.[1] || 'export.xlsx' }
}

export function createPurchaseOpsApi(partnerId: string) {
  const base = `/api/messaging/partners/${encodeURIComponent(partnerId)}/purchase-ops`

  return {
    getAllOrders: (params?: {
      preset?: string
      purchase_stage?: string
      tag?: string
      shop_name_chinese?: string
      order_channel?: string
      external_source_id?: string
      date_from?: string
      date_to?: string
      date_basis?: string
      q?: string
      match_item_ids?: string[]
      skip?: number
      limit?: number
      signal?: AbortSignal
    }) => {
      const sp = new URLSearchParams()
      if (params?.preset) sp.set('preset', params.preset)
      if (params?.purchase_stage) sp.set('purchase_stage', params.purchase_stage)
      if (params?.tag) sp.set('tag', params.tag)
      if (params?.shop_name_chinese) sp.set('shop_name_chinese', params.shop_name_chinese)
      if (params?.order_channel) sp.set('order_channel', params.order_channel)
      if (params?.external_source_id) sp.set('external_source_id', params.external_source_id)
      if (params?.date_from) sp.set('date_from', params.date_from)
      if (params?.date_to) sp.set('date_to', params.date_to)
      if (params?.date_basis) sp.set('date_basis', params.date_basis)
      if (params?.q) sp.set('q', params.q)
      if (params?.match_item_ids?.length) sp.set('match_item_ids', params.match_item_ids.join(','))
      sp.set('skip', String(params?.skip ?? 0))
      sp.set('limit', String(params?.limit ?? 50))
      return reqJson<AdminOrderListResponse>(`${base}/orders?${sp.toString()}`, { signal: params?.signal })
    },

    getPurchaseCounts: (params?: { order_channel?: string; external_source_id?: string }) => {
      const sp = new URLSearchParams()
      if (params?.order_channel) sp.set('order_channel', params.order_channel)
      if (params?.external_source_id) sp.set('external_source_id', params.external_source_id)
      const qs = sp.toString()
      return reqJson<Record<PurchaseStage | 'awaiting_ship', number>>(`${base}/counts${qs ? `?${qs}` : ''}`)
    },

    getTagOptions: () => reqJson<PurchaseOrderTagsResponse>(`${base}/tag-options`),

    addTagOption: (name: string) =>
      reqJson<PurchaseOrderTagsResponse>(`${base}/tag-options`, {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),

    lookupOrderByCode: (code: string) =>
      reqJson<PurchaseAdminOrder>(`${base}/orders/lookup?code=${encodeURIComponent(code)}`),

    getOrder: (orderId: string) => reqJson<PurchaseAdminOrder>(`${base}/orders/${encodeURIComponent(orderId)}`),

    updateOrder: (
      orderId: string,
      patch: {
        status?: string
        purchase_note?: string | null
        admin_notes?: string | null
        shipping_weight_grams?: number | null
        remaining_amount?: number | null
        tracking_number?: string | null
        shipping_provider?: string | null
        staff_consultation_contacted?: boolean
      },
    ) =>
      reqJson<PurchaseAdminOrder>(`${base}/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),

    editOrder: (orderId: string, payload: Record<string, unknown>) =>
      reqJson<PurchaseAdminOrder>(`${base}/orders/${encodeURIComponent(orderId)}/edit`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),

    getOrderRevisions: (orderId: string) =>
      reqJson<{ items: OrderRevisionOut[] }>(`${base}/orders/${encodeURIComponent(orderId)}/revisions`),

    getOrderShipmentTimeline: (orderId: string) =>
      reqJson<OrderShipmentTimelineOut>(`${base}/orders/${encodeURIComponent(orderId)}/shipment-timeline`),

    shipmentAction: (
      orderId: string,
      action: 'start-vn-packing' | 'clear-customs' | 'out-for-confirm' | 'approve-return' | 'refund-deposit',
      extra?: { note?: string; refund_amount?: number },
    ) =>
      reqJson<PurchaseAdminOrder>(`${base}/orders/${encodeURIComponent(orderId)}/shipment-action`, {
        method: 'POST',
        body: JSON.stringify({ action, ...(extra ?? {}) }),
      }),

    setOrderTags: (orderId: string, tags: string[]) =>
      reqJson<PurchaseAdminOrder>(`${base}/orders/${encodeURIComponent(orderId)}/tags`, {
        method: 'PATCH',
        body: JSON.stringify({ tags }),
      }),

    updateOrderPacking: (orderId: string, packing: boolean) =>
      reqJson<PurchaseAdminOrder>(`${base}/orders/${encodeURIComponent(orderId)}/packing`, {
        method: 'PATCH',
        body: JSON.stringify({ packing }),
      }),

    updateItemsPurchase: (payload: {
      item_ids: string[]
      tq_order_no?: string | null
      tq_tracking_no?: string | null
      purchased?: boolean | null
      received?: boolean | null
      packing?: boolean | null
      purchase_status?: string | null
      product_sku?: string | null
      product_url?: string | null
      shop_name_chinese?: string | null
      weight_grams?: number | null
    }) =>
      reqJson<{ ok: boolean; orders: PurchaseAdminOrder[] }>(`${base}/items/purchase`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),

    scanPurchaseCode: (code: string) =>
      reqJson<PurchaseScanResponse>(`${base}/scan`, {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),

    receivePurchaseItems: (item_ids: string[]) =>
      reqJson<{ ok: boolean; orders: PurchaseAdminOrder[] }>(`${base}/receive`, {
        method: 'POST',
        body: JSON.stringify({ item_ids }),
      }),

    bulkTrackingByTqOrder: (pairs: Array<{ tq_order_no: string; tq_tracking_no: string }>) =>
      reqJson<{ ok: boolean; updated_items: number; unmatched_orders: string[] }>(`${base}/bulk-tracking`, {
        method: 'POST',
        body: JSON.stringify({ pairs }),
      }),

    visualSearchPurchase: async (input: {
      file?: File
      q?: string
      signal?: AbortSignal
    }): Promise<PurchaseVisualSearchOut> => {
      const form = new FormData()
      if (input.file) form.append('file', input.file)
      if (input.q) form.append('q', input.q)
      return reqJson<PurchaseVisualSearchOut>(`${base}/visual-search`, {
        method: 'POST',
        body: form,
        signal: input.signal,
      })
    },

    listEmsBatches: () => reqJson<{ dates: EmsDispatchDateGroup[] }>(`${base}/ems-batches`),

    dispatchOrdersToEms: (payload: { dispatch_date?: string; groups: EmsDispatchGroupInput[] }) =>
      reqJson<EmsDispatchResult>(`${base}/ems-dispatch`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    exportEmsExcel: (params: { format: 'ems' | 'shipping-import'; batch_id?: string; dispatch_date?: string }) => {
      const sp = new URLSearchParams()
      sp.set('format', params.format)
      if (params.batch_id) sp.set('batch_id', params.batch_id)
      if (params.dispatch_date) sp.set('dispatch_date', params.dispatch_date)
      return reqBlob(`${base}/ems-export?${sp.toString()}`)
    },

    exportPurchaseExcel: (params?: {
      preset?: string
      purchase_stage?: string
      tag?: string
      shop_name_chinese?: string
      order_channel?: string
      external_source_id?: string
      date_from?: string
      date_to?: string
      date_basis?: string
      q?: string
      match_item_ids?: string[]
    }) => {
      const sp = new URLSearchParams()
      if (params?.preset) sp.set('preset', params.preset)
      if (params?.purchase_stage) sp.set('purchase_stage', params.purchase_stage)
      if (params?.tag) sp.set('tag', params.tag)
      if (params?.shop_name_chinese) sp.set('shop_name_chinese', params.shop_name_chinese)
      if (params?.order_channel) sp.set('order_channel', params.order_channel)
      if (params?.external_source_id) sp.set('external_source_id', params.external_source_id)
      if (params?.date_from) sp.set('date_from', params.date_from)
      if (params?.date_to) sp.set('date_to', params.date_to)
      if (params?.date_basis) sp.set('date_basis', params.date_basis)
      if (params?.q) sp.set('q', params.q)
      if (params?.match_item_ids?.length) sp.set('match_item_ids', params.match_item_ids.join(','))
      return reqBlob(`${base}/purchase-export?${sp.toString()}`)
    },

    lookupExternalProduct: (q: string) =>
      reqJson<{ product: ExternalProductLookupResult | null }>(
        `${base}/external-products/lookup?q=${encodeURIComponent(q)}`,
      ),

    createExternalOrder: (payload: {
      order_channel: ExternalOrderChannel
      customer_name: string
      customer_phone?: string
      customer_email?: string
      customer_address?: string
      customer_note?: string
      purchase_note?: string
      shipping_fee?: number
      discount_amount?: number
      deposit_amount?: number
      deposit_paid?: number
      mark_deposit_paid?: boolean
      requires_deposit?: boolean
      items: Array<{
        product_id?: string | null
        product_name: string
        product_image?: string | null
        product_url?: string | null
        product_sku?: string | null
        shop_name_chinese?: string | null
        short_ems_name?: string | null
        weight_grams?: number | null
        unit_price: number
        quantity: number
        selected_color?: string | null
        selected_size?: string | null
        is_warehouse_item?: boolean
        note?: string | null
      }>
    }) =>
      reqJson<PurchaseAdminOrder>(`${base}/external-orders`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    listOrderSources: () => reqJson<{ items: ExternalOrderSourceOut[] }>(`${base}/sources`),

    createOrderSource: (payload: { name: string; url: string; shop_name?: string; enabled?: boolean }) =>
      reqJson<ExternalOrderSourceOut>(`${base}/sources`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    updateOrderSource: (
      sourceId: string,
      patch: { name?: string; url?: string; shop_name?: string; enabled?: boolean; outbound_enabled?: boolean },
    ) =>
      reqJson<ExternalOrderSourceOut>(`${base}/sources/${encodeURIComponent(sourceId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),

    deleteOrderSource: (sourceId: string) =>
      reqJson<{ ok: boolean }>(`${base}/sources/${encodeURIComponent(sourceId)}`, { method: 'DELETE' }),

    syncOrderSource: (sourceId: string) =>
      reqJson<{ ok: boolean; imported: number; updated: number; message: string }>(
        `${base}/sources/${encodeURIComponent(sourceId)}/sync`,
        { method: 'POST' },
      ),

    pushOrderSourceFulfillment: (sourceId: string) =>
      reqJson<{ ok: boolean; message: string }>(
        `${base}/sources/${encodeURIComponent(sourceId)}/push-fulfillment`,
        { method: 'POST' },
      ),

    rotateOrderSourceOutboundToken: (sourceId: string) =>
      reqJson<ExternalOrderSourceOut>(`${base}/sources/${encodeURIComponent(sourceId)}/rotate-outbound`, {
        method: 'POST',
      }),

    getSheetStatus: () => reqJson<PurchaseGoogleSheetStatus>(`${base}/sheet-config`),

    triggerSheetSync: () =>
      reqJson<PurchaseGoogleSheetSyncResult>(`${base}/sheet-sync`, { method: 'POST' }),
  }
}

export type PurchaseOpsApi = ReturnType<typeof createPurchaseOpsApi>
