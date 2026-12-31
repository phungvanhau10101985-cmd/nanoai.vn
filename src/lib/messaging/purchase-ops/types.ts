/**
 * Quản lý đơn đặt và gửi — types dùng chung giữa backend services, API route và UI components.
 * Giữ 100% tương thích UI/UX với 188.com.vn, dùng UUID string ID cho multi-tenant nanoai.vn.
 */

export type PurchaseStage =
  | 'all_orders'
  | 'need_purchase'
  | 'purchased'
  | 'has_tq_order'
  | 'no_tq_order'
  | 'no_tracking'
  | 'has_tracking'
  | 'waiting_arrival'
  | 'ready_to_ship'
  | 'shipped'
  | 'out_of_stock'
  | 'returned'

export type ItemPurchaseStatus = '' | 'out_of_stock' | 'defect' | 'cancelled'
export type ExternalOrderChannel = 'zalo' | 'facebook' | 'other'
export type AdminOrderSearchMode = 'exact' | 'loose' | 'partial'

export interface PurchaseAdminOrderItem {
  id: string
  order_id: string
  product_id: string | null
  product_name: string
  product_slug?: string | null
  product_code?: string | null
  product_sku?: string | null
  product_url?: string | null
  shop_name_chinese?: string | null
  short_ems_name?: string | null
  product_weight_grams?: number | null
  product_image?: string | null
  unit_price: number
  quantity: number
  total_price: number
  selected_size?: string | null
  selected_color?: string | null
  selected_color_name?: string | null
  variant_image_urls?: string | null
  note?: string | null
  requires_deposit?: boolean
  deposit_amount?: number
  fulfillment_source?: string | null
  source_platform?: string | null
  source_url?: string | null
  is_warehouse_item?: boolean
  tq_order_no?: string | null
  tq_tracking_no?: string | null
  tq_order_at?: string | null
  tq_tracking_at?: string | null
  out_of_stock_at?: string | null
  purchase_status?: ItemPurchaseStatus | string | null
  purchased_at?: string | null
  received_at?: string | null
  packing_at?: string | null
  created_at?: string | null
}

export interface PurchaseAdminOrder {
  id: string
  order_code: string
  user_id?: string | null
  customer_name: string
  customer_phone: string
  customer_email?: string | null
  customer_address: string
  customer_note?: string | null
  subtotal: number
  shipping_fee: number
  discount_amount: number
  wallet_amount_used: number
  total_amount: number
  requires_deposit: boolean
  deposit_type: 'none' | 'percent_30' | 'percent_100'
  deposit_percentage: number
  deposit_amount: number
  deposit_paid: number
  remaining_amount: number
  status: string
  payment_method?: string | null
  payment_status: string
  shipping_provider?: string | null
  tracking_number?: string | null
  admin_notes?: string | null
  purchase_note?: string | null
  admin_tags?: string[]
  admin_tag_stamps?: Record<string, string> | null
  shipping_weight_grams?: number | null
  auto_weight_grams?: number | null
  packing_seq?: number | null
  packing_seq_date?: string | null
  fulfillment_source?: 'vietnam' | 'china' | string
  fulfillment_needs_review?: boolean
  order_channel?: string | null
  external_source_id?: string | null
  external_source_name?: string | null
  external_ref?: string | null
  deposit_paid_at?: string | null
  confirmed_at?: string | null
  shipped_at?: string | null
  delivered_at?: string | null
  returned_at?: string | null
  cancelled_at?: string | null
  cancelled_reason?: string | null
  created_at: string
  updated_at?: string | null
  sla_label?: string | null
  sla_overdue?: boolean
  items: PurchaseAdminOrderItem[]
  /** Các nhãn bổ sung khớp giao diện 188 */
  deposit_exception?: boolean
  deposit_exception_note?: string | null
  staff_consultation_contacted?: boolean
  deposit_hold_overdue?: boolean
  payment_reference?: string | null
  ems_tracking_code?: string | null
  ems_status?: string | null
  ems_reference_code?: string | null
  cod_edited_at?: string | null
  is_merged_candidate?: boolean
  received_full_at?: string | null
  has_deposit_offer?: boolean
  deposit_offer_amount?: number
}

export interface ReceivablePeriodStat {
  key: 'day' | 'week' | 'month' | 'all' | string
  label?: string
  order_count: number
  order_total: number
  deposit_collected: number
  amount_due: number
}

export interface DepositedNoEmsReceivable {
  order_count: number
  order_total: number
  deposit_collected: number
  amount_due: number
  periods?: ReceivablePeriodStat[]
}

export interface AdminOrderListPagination {
  skip: number
  limit: number
  filtered_total: number
}

export interface AdminOrderListResponse {
  items: PurchaseAdminOrder[]
  pagination: AdminOrderListPagination
  search?: { mode: AdminOrderSearchMode; matched_item_ids: string[] } | null
  receivable?: DepositedNoEmsReceivable | null
}

export interface PurchaseOrderTagOption {
  id: string
  name: string
  sort_order: number
  count: number
}

export interface PurchaseOrderTagsResponse {
  options: PurchaseOrderTagOption[]
  counts: Record<string, number>
}

export interface PurchaseVisualSearchOut {
  item_ids: string[]
  images_ready: number
  images_total: number
}

export interface PurchaseScanItemMatch {
  id: string
  order_id: string
  order_code: string
  customer_name: string
  customer_phone: string
  product_name: string
  product_image?: string | null
  product_sku?: string | null
  selected_color?: string | null
  selected_size?: string | null
  quantity: number
  tq_order_no?: string | null
  tq_tracking_no?: string | null
  purchased_at?: string | null
  received_at?: string | null
  purchase_status?: string | null
}

export interface PurchaseScanResponse {
  code: string
  matched_by: 'tq_tracking_no' | 'tq_order_no' | 'order_code' | 'none'
  items: PurchaseScanItemMatch[]
  order_count: number
}

export interface PurchaseGoogleSheetStatus {
  enabled: boolean
  sheet_url: string | null
  sheet_title: string | null
  last_synced_at: string | null
  last_order_count: number
  last_row_count: number
  last_error?: string | null
}

export interface PurchaseGoogleSheetSyncResult {
  ok: boolean
  synced_orders: number
  synced_rows: number
  failed_orders: number
  sheet_url: string | null
  message: string
}

export interface EmsDispatchBatchItem {
  id: string
  reference_code: string
  order_code: string
  recipient_label: string
  cod_amount: number
  weight_grams: number
  product_name: string
  quantity: number
}

export interface EmsDispatchBatchSummary {
  id: string
  batch_label: string
  created_at: string
  dispatch_date: string
  order_count: number
  total_cod_amount: number
  source_filename: string
  items_count: number
}

export interface EmsDispatchDateGroup {
  date: string
  label: string
  parcel_count: number
  batches: EmsDispatchBatchSummary[]
}

export interface EmsDispatchGroupInput {
  order_ids: string[]
  recipient_name?: string
  phone?: string
  address?: string
  product_name?: string
  weight_grams?: number
  quantity?: number
  cod_amount?: number
  note?: string
}

export interface EmsDispatchResult {
  ok: boolean
  batch_id: string
  parcel_count: number
  order_count: number
  total_cod_amount: number
  records: EmsDispatchBatchItem[]
  message: string
}

export interface ExternalProductLookupResult {
  product_id: string | null
  name: string
  sku: string | null
  price: number
  product_image: string | null
  product_url: string | null
  shop_name_chinese: string | null
  short_ems_name: string | null
  weight_grams: number | null
  fulfillment_source: 'vietnam' | 'china'
  is_warehouse_item: boolean
  colors: string[]
  sizes: string[]
  source_site: string
}

export interface ExternalOrderSourceOut {
  id: string
  name: string
  kind: string
  url_masked: string
  enabled: boolean
  shop_name: string | null
  last_synced_at: string | null
  last_ok: boolean | null
  last_error: string | null
  last_stats: Record<string, unknown> | null
  outbound_enabled: boolean
  outbound_url: string | null
  outbound_rotated_at: string | null
  outbound_last_access_at: string | null
  last_push_at: string | null
  last_push_ok: boolean | null
  last_push_error: string | null
  created_at: string
}

export interface OrderRevisionChange {
  field: string
  label?: string
  old: unknown
  new: unknown
}

export interface OrderRevisionOut {
  id: string
  order_id: string
  edited_by_label: string
  summary: string
  changes: OrderRevisionChange[]
  created_at: string
}

export interface OrderShipmentEventOut {
  id: string
  step_key: string
  title: string
  sort_order: number
  status: 'pending' | 'active' | 'completed' | 'skipped'
  scheduled_at: string | null
  completed_at: string | null
  note: string
  updated_by: string
}

export interface OrderShipmentTimelineOut {
  order_id: string
  fulfillment_source: 'vietnam' | 'china'
  shipping_status: string
  events: OrderShipmentEventOut[]
}
