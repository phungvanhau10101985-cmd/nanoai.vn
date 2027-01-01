import {
  DEPOSIT_OFFER_BANK_GRACE_MINUTES,
  DEPOSIT_OFFER_OWNER_GRACE_MINUTES,
  applyPartnerDepositOfferFromPg,
} from '@/lib/db/messaging-partner-customer-reminders-pg'
import { getPgPool, isPgConfigured } from '@/lib/db/pool'
import {
  clampPartnerMinDepositAmount,
  DEFAULT_HIGH_UNIT_PRICE_DEPOSIT_THRESHOLD_VND,
  DEFAULT_HIGH_UNIT_PRICE_MIN_DEPOSIT_PERCENT,
  PARTNER_MIN_DEPOSIT_VND,
} from '@/lib/messaging/partner-deposit-amount'
import { sqlPartnerMpActorHasPerm } from '@/lib/db/messaging-partner-access-sql'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import type { PartnerStackedDiscountSnapshot } from '@/lib/db/messaging-partner-loyalty-pg'
import type { PartnerSaleDiscountBreakdown } from '@/lib/partner-website/promotions/partner-sale-pricing'
import {
  partnerAdminDepositedOrderSql,
  partnerAdminDepositPercentStatsSelectSql,
  parsePartnerOrderDepositPercentStats,
  partnerAdminFulfillmentFilterSql,
  partnerAdminLifecycleSql,
  partnerAdminPaymentFilterSql,
  partnerAdminRevenueDuplicateOrderBySql,
  type PartnerAdminFulfillmentFilter,
  type PartnerAdminLifecycleTab,
  type PartnerAdminPaymentFilter,
  type PartnerOrderDepositPercentStat,
} from '@/lib/messaging/partner-admin-orders-lifecycle'
import {
  coreShopOrderCode,
  formatShopSequentialOrderCode,
  paymentReferenceLookupKeys,
} from '@/lib/messaging/shop-payment-reference'
import { vietnamSlaBadge } from '@/lib/messaging/fulfillment/vietnam-order-sla'
import { openStoredSecret, resealSecret, rethrowVaultError } from '@/lib/security/secret-vault'
import {
  partnerOrderPaymentTransitionSql,
  partnerOrderShippingTransitionSql,
} from '@/lib/messaging/fulfillment/order-lifecycle-transition'

export type PartnerPaymentSettingsRow = {
  partner_id: string
  bank_name: string
  bank_bin: string
  account_number: string
  account_holder: string
  default_deposit_percent: number
  default_deposit_mode: 'none' | 'percent' | 'fixed_amount'
  default_deposit_amount: number
  notify_email: string
  require_payment_proof: boolean
  sepay_enabled: boolean
  sepay_bank_code: string
  sepay_account_number: string
  sepay_qr_template: '' | 'compact' | 'qronly'
  sepay_webhook_token: string
  sepay_secret_key: string
  /** W1.7 — phí ship cố định (VND); 0 = không thu (mặc định, giữ hành vi cũ). */
  shipping_fee_amount: number
  /** W1.7 — miễn ship khi đơn (sau giảm giá) >= ngưỡng; null = không có ngưỡng miễn phí. */
  shipping_free_threshold_amount: number | null
  ewallet_enabled: boolean
  ewallet_provider_label: string
  ewallet_account_name: string
  ewallet_account_number: string
  ewallet_qr_url: string
  /** M1.4 — display-only carrier label. */
  shipping_carrier_label: string
  /** Tiền hàng của đơn từ mức này trở lên thì khách cọc đúng `high_unit_price_min_deposit_percent`. 0 = tắt. */
  high_unit_price_deposit_threshold_vnd: number
  high_unit_price_min_deposit_percent: number
  /** Sàn tiền cọc theo %. Không thấp hơn 100.000đ. */
  min_deposit_amount_vnd: number
  updated_at: string
}

export type PartnerOrderRow = {
  id: string
  partner_id: string
  conversation_id: string
  external_thread_id: string
  status: 'awaiting_payment' | 'payment_checking' | 'paid_verified' | 'pending_manual_review' | 'cancelled'
  customer_name: string
  customer_email: string
  customer_phone: string
  shipping_address: string
  variant_color: string
  variant_size: string
  /** JSON string `string[]` — URL ảnh màu/mẫu (palette) khách đã chọn; rỗng nếu không có. */
  variant_image_urls: string
  quantity: number
  note: string
  product_inventory_id: string | null
  product_name: string
  product_image_url: string
  product_url: string
  unit_price: number
  subtotal_amount: number
  loyalty_tier_code: string
  loyalty_tier_name: string
  loyalty_discount_percent: number
  loyalty_discount_amount: number
  birthday_discount_percent: number
  birthday_discount_amount: number
  total_discount_percent: number
  total_discount_amount: number
  amount_after_discount: number
  deposit_percent: number
  required_amount: number
  paid_amount: number
  currency: string
  payment_reference: string
  payment_qr_url: string
  verified_note: string
  shipping_status: 'pending' | 'confirmed' | 'packing' | 'shipping' | 'delivered' | 'returned' | 'cancelled'
  tracking_number: string
  shipping_provider: string
  created_at: string
  updated_at: string
  verified_at: string | null
  locked_at: string | null
  /** Dòng trong Google Sheet (tab shop) khi đã đồng bộ; null nếu chưa ghi. */
  google_sheet_row: number | null
  /** Số hàng liên tiếp trên Sheet (mỗi mẫu một hàng); null = legacy (1 hàng). */
  google_sheet_row_count: number | null
  /** W1.4 — voucher đã áp (nếu có). Tách biệt hoàn toàn khỏi loyalty/birthday ở trên. */
  promo_id: string | null
  promo_code: string
  promo_discount_amount: number
  discount_breakdown_json?: Record<string, unknown>
  list_subtotal_amount?: number
  site_sale_discount_amount?: number
  google_discount_amount?: number
  discount_cap_adjustment_amount?: number
  clearance_subtotal_amount?: number
  /** Ưu đãi cọc sớm — trừ vào tiền khi nhận hàng, không đổi tiền cọc. */
  deposit_offer_amount?: number
  deposit_offer_expires_at?: string | null
  deposit_offer_applied_at?: string | null
  /** W1.7 — phương thức khách chọn để trả cọc/trả trước (chỉ có ý nghĩa khi required_amount > 0). */
  payment_method: 'cod' | 'bank_transfer' | 'ewallet'
  /** W1.7 — snapshot phí ship lúc đặt hàng. KHÔNG cộng vào amount_after_discount (xem migration). */
  shipping_fee_amount: number
  refund_status: 'none' | 'requested' | 'refunded'
  refund_amount: number
  refund_note: string
  refunded_at: string | null
  fulfillment_source: 'vietnam' | 'china'
  fulfillment_needs_review: boolean
  source_platform: string | null
  checkout_group_id: string | null
  split_index: number
  staff_consultation_contacted: boolean
  deposit_exception: boolean
  deposit_exception_note: string
  stock_hold_expires_at: string | null
  stock_hold_released_at: string | null
  deposit_hold_overdue: boolean
  delivered_at?: string | null
  delivered_review_email_sent_at?: string | null
  review_reminder_sent_at?: string | null
}

export type PartnerOrderLineRow = {
  id: string
  order_id: string
  product_inventory_id: string | null
  product_name: string
  product_image_url: string
  product_url: string
  unit_price: number
  quantity: number
  line_subtotal: number
  variant_color: string
  variant_size: string
  variant_image_urls: string
  note: string
  sort_order: number
  created_at: string
  updated_at: string
  fulfillment_source: 'vietnam' | 'china'
  source_platform: string | null
  source_url: string
  product_sku_snapshot: string
  /** SKU kho lúc đọc đơn. Không ghi vào dòng đơn. */
  inventory_sku?: string
  inventory_remarketing_id?: string
  is_warehouse_item: boolean
  warehouse_stock_reserved_at: string | null
  warehouse_stock_deducted_at: string | null
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function clampPercent(v: unknown, fallback = 0): number {
  const n = Math.round(num(v, fallback))
  if (!Number.isFinite(n)) return Math.max(0, Math.min(100, Math.round(fallback)))
  return Math.max(0, Math.min(100, n))
}

function isMissingPaymentSettingsTableError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (err.code !== '42P01') return false
  const msg = String(err.message ?? '').toLowerCase()
  return msg.includes('messaging_partner_payment_settings')
}

function isMissingHighUnitPriceColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (String(err.code ?? '') !== '42703') return false
  return String(err.message ?? '').toLowerCase().includes('high_unit_price')
}

let paymentSettingsHighUnitPriceColumnsReady: boolean | null = null
let paymentSettingsMinDepositColumnReady: boolean | null = null

function isMissingMinDepositColumnError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string }
  if (String(err.code ?? '') !== '42703') return false
  return String(err.message ?? '').toLowerCase().includes('min_deposit_amount_vnd')
}

function isLegacyDepositPercentConstraintError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; message?: string; constraint?: string }
  if (String(err.code ?? '') !== '23514') return false
  const msg = String(err.message ?? '').toLowerCase()
  const constraint = String(err.constraint ?? '').toLowerCase()
  return msg.includes('deposit_percent') || constraint.includes('deposit_percent')
}

function mapOrderRow(r: Record<string, unknown>): PartnerOrderRow {
  return {
    id: String(r.id),
    partner_id: String(r.partner_id),
    conversation_id: String(r.conversation_id),
    external_thread_id: String(r.external_thread_id ?? ''),
    status: String(r.status) as PartnerOrderRow['status'],
    customer_name: String(r.customer_name ?? ''),
    customer_email: String(r.customer_email ?? ''),
    customer_phone: String(r.customer_phone ?? ''),
    shipping_address: String(r.shipping_address ?? ''),
    variant_color: String(r.variant_color ?? ''),
    variant_size: String(r.variant_size ?? ''),
    variant_image_urls: String(r.variant_image_urls ?? ''),
    quantity: Math.max(1, Math.floor(num(r.quantity, 1))),
    note: String(r.note ?? ''),
    product_inventory_id: r.product_inventory_id ? String(r.product_inventory_id) : null,
    product_name: String(r.product_name ?? ''),
    product_image_url: String(r.product_image_url ?? ''),
    product_url: String(r.product_url ?? ''),
    unit_price: num(r.unit_price, 0),
    subtotal_amount: num(r.subtotal_amount, 0),
    loyalty_tier_code: String(r.loyalty_tier_code ?? ''),
    loyalty_tier_name: String(r.loyalty_tier_name ?? ''),
    loyalty_discount_percent: num(r.loyalty_discount_percent, 0),
    loyalty_discount_amount: num(r.loyalty_discount_amount, 0),
    birthday_discount_percent: num(r.birthday_discount_percent, 0),
    birthday_discount_amount: num(r.birthday_discount_amount, 0),
    total_discount_percent: num(r.total_discount_percent, 0),
    total_discount_amount: num(r.total_discount_amount, 0),
    amount_after_discount: (() => {
      const raw = num(r.amount_after_discount, 0)
      const subtotal = num(r.subtotal_amount, 0)
      const discount = num(r.total_discount_amount, 0)
      return raw > 0 || subtotal <= 0 ? raw : Math.max(0, subtotal - discount)
    })(),
    deposit_percent: clampPercent(r.deposit_percent, 30),
    required_amount: num(r.required_amount, 0),
    paid_amount: num(r.paid_amount, 0),
    currency: String(r.currency ?? 'VND'),
    payment_reference: String(r.payment_reference ?? ''),
    payment_qr_url: String(r.payment_qr_url ?? ''),
    verified_note: String(r.verified_note ?? ''),
    shipping_status: String(r.shipping_status ?? 'pending') as PartnerOrderRow['shipping_status'],
    tracking_number: String(r.tracking_number ?? ''),
    shipping_provider: String(r.shipping_provider ?? ''),
    created_at: String(r.created_at ?? ''),
    updated_at: String(r.updated_at ?? ''),
    verified_at: r.verified_at ? String(r.verified_at) : null,
    locked_at: r.locked_at ? String(r.locked_at) : null,
    google_sheet_row: (() => {
      const n = Math.floor(num(r.google_sheet_row, 0))
      return n > 0 ? n : null
    })(),
    google_sheet_row_count: (() => {
      const raw = r.google_sheet_row_count
      if (raw == null) return null
      const n = Math.floor(num(raw, 0))
      return n > 0 ? n : null
    })(),
    promo_id: r.promo_id ? String(r.promo_id) : null,
    promo_code: String(r.promo_code ?? ''),
    promo_discount_amount: num(r.promo_discount_amount, 0),
    discount_breakdown_json:
      r.discount_breakdown_json && typeof r.discount_breakdown_json === 'object'
        ? (r.discount_breakdown_json as Record<string, unknown>)
        : {},
    list_subtotal_amount: num(r.list_subtotal_amount, 0),
    site_sale_discount_amount: num(r.site_sale_discount_amount, 0),
    google_discount_amount: num(r.google_discount_amount, 0),
    discount_cap_adjustment_amount: num(r.discount_cap_adjustment_amount, 0),
    clearance_subtotal_amount: num(r.clearance_subtotal_amount, 0),
    deposit_offer_amount: num(r.deposit_offer_amount, 0),
    deposit_offer_expires_at: r.deposit_offer_expires_at
      ? new Date(r.deposit_offer_expires_at as string).toISOString()
      : null,
    deposit_offer_applied_at: r.deposit_offer_applied_at
      ? new Date(r.deposit_offer_applied_at as string).toISOString()
      : null,
    payment_method: (() => {
      const v = String(r.payment_method ?? 'cod')
      return v === 'bank_transfer' || v === 'ewallet' ? v : 'cod'
    })(),
    shipping_fee_amount: Math.max(0, num(r.shipping_fee_amount, 0)),
    refund_status: (() => {
      const v = String(r.refund_status ?? 'none')
      return v === 'requested' || v === 'refunded' ? v : 'none'
    })(),
    refund_amount: Math.max(0, num(r.refund_amount, 0)),
    refund_note: String(r.refund_note ?? ''),
    refunded_at: r.refunded_at ? String(r.refunded_at) : null,
    fulfillment_source: String(r.fulfillment_source ?? '') === 'china' ? 'china' : 'vietnam',
    fulfillment_needs_review: r.fulfillment_needs_review === true || String(r.fulfillment_needs_review) === 'true',
    source_platform: r.source_platform ? String(r.source_platform) : null,
    checkout_group_id: r.checkout_group_id ? String(r.checkout_group_id) : null,
    split_index: Math.max(1, Math.floor(num(r.split_index, 1))),
    staff_consultation_contacted:
      r.staff_consultation_contacted === true || String(r.staff_consultation_contacted) === 'true',
    deposit_exception: r.deposit_exception === true || String(r.deposit_exception) === 'true',
    deposit_exception_note: String(r.deposit_exception_note ?? ''),
    stock_hold_expires_at: r.stock_hold_expires_at ? String(r.stock_hold_expires_at) : null,
    stock_hold_released_at: r.stock_hold_released_at ? String(r.stock_hold_released_at) : null,
    deposit_hold_overdue: r.deposit_hold_overdue === true || String(r.deposit_hold_overdue) === 'true',
    delivered_at: r.delivered_at ? String(r.delivered_at) : null,
    delivered_review_email_sent_at: r.delivered_review_email_sent_at
      ? String(r.delivered_review_email_sent_at)
      : null,
    review_reminder_sent_at: r.review_reminder_sent_at ? String(r.review_reminder_sent_at) : null,
  }
}

export const mapPartnerOrderRowFromPg = mapOrderRow

function mapOrderLineRow(r: Record<string, unknown>): PartnerOrderLineRow {
  return {
    id: String(r.id),
    order_id: String(r.order_id),
    product_inventory_id: r.product_inventory_id ? String(r.product_inventory_id) : null,
    product_name: String(r.product_name ?? ''),
    product_image_url: String(r.product_image_url ?? ''),
    product_url: String(r.product_url ?? ''),
    unit_price: num(r.unit_price, 0),
    quantity: Math.max(1, Math.min(99, Math.floor(num(r.quantity, 1)))),
    line_subtotal: num(r.line_subtotal, 0),
    variant_color: String(r.variant_color ?? ''),
    variant_size: String(r.variant_size ?? ''),
    variant_image_urls: String(r.variant_image_urls ?? ''),
    note: String(r.note ?? ''),
    sort_order: Math.max(0, Math.floor(num(r.sort_order, 0))),
    created_at: String(r.created_at ?? ''),
    updated_at: String(r.updated_at ?? ''),
    fulfillment_source: String(r.fulfillment_source ?? '') === 'china' ? 'china' : 'vietnam',
    source_platform: r.source_platform ? String(r.source_platform) : null,
    source_url: String(r.source_url ?? ''),
    product_sku_snapshot: String(r.product_sku_snapshot ?? ''),
    inventory_sku: String(r.inventory_sku ?? ''),
    inventory_remarketing_id: String(r.inventory_remarketing_id ?? ''),
    is_warehouse_item: r.is_warehouse_item === true || String(r.is_warehouse_item) === 'true',
    warehouse_stock_reserved_at: r.warehouse_stock_reserved_at ? String(r.warehouse_stock_reserved_at) : null,
    warehouse_stock_deducted_at: r.warehouse_stock_deducted_at ? String(r.warehouse_stock_deducted_at) : null,
  }
}

export type PartnerOrderLineUpsertInput = {
  productInventoryId: string | null
  productName: string
  productImageUrl: string
  productUrl: string
  unitPrice: number
  quantity: number
  variantColor: string
  variantSize: string
  variantImageUrlsJson: string
  note: string
  sortOrder: number
  fulfillmentSource?: 'vietnam' | 'china'
  sourcePlatform?: string | null
  sourceUrl?: string
  productSkuSnapshot?: string
  isWarehouseItem?: boolean
  depositRequired?: boolean
}

export function parseVndAmountFromText(raw: string): number {
  const digits = String(raw || '').replace(/[^\d]/g, '')
  if (!digits) return 0
  const n = Number.parseInt(digits, 10)
  return Number.isFinite(n) ? n : 0
}

export async function fetchPartnerPaymentSettingsFromPg(partnerId: string): Promise<PartnerPaymentSettingsRow | null> {
  if (!isPgConfigured()) return null
  const includeHighUnitPrice = paymentSettingsHighUnitPriceColumnsReady !== false
  const includeMinDeposit = paymentSettingsMinDepositColumnReady !== false
  const highUnitPriceSelect = includeHighUnitPrice
    ? `coalesce(high_unit_price_deposit_threshold_vnd, ${DEFAULT_HIGH_UNIT_PRICE_DEPOSIT_THRESHOLD_VND}) as high_unit_price_deposit_threshold_vnd,
              coalesce(high_unit_price_min_deposit_percent, ${DEFAULT_HIGH_UNIT_PRICE_MIN_DEPOSIT_PERCENT}) as high_unit_price_min_deposit_percent,`
    : ''
  const minDepositSelect = includeMinDeposit
    ? `coalesce(min_deposit_amount_vnd, ${PARTNER_MIN_DEPOSIT_VND}) as min_deposit_amount_vnd,`
    : ''
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `select partner_id::text, bank_name, bank_bin, account_number, account_holder,
              default_deposit_percent,
              coalesce(default_deposit_mode, 'percent') as default_deposit_mode,
              coalesce(default_deposit_amount, 0) as default_deposit_amount,
              notify_email, require_payment_proof,
              coalesce(sepay_enabled, false) as sepay_enabled,
              coalesce(sepay_bank_code, '') as sepay_bank_code,
              coalesce(sepay_account_number, '') as sepay_account_number,
              coalesce(sepay_qr_template, 'compact') as sepay_qr_template,
              coalesce(sepay_webhook_token, '') as sepay_webhook_token,
              coalesce(sepay_secret_key, '') as sepay_secret_key,
              coalesce(shipping_fee_amount, 0) as shipping_fee_amount,
              shipping_free_threshold_amount,
              coalesce(ewallet_enabled, false) as ewallet_enabled,
              coalesce(ewallet_provider_label, '') as ewallet_provider_label,
              coalesce(ewallet_account_name, '') as ewallet_account_name,
              coalesce(ewallet_account_number, '') as ewallet_account_number,
              coalesce(ewallet_qr_url, '') as ewallet_qr_url,
              coalesce(shipping_carrier_label, '') as shipping_carrier_label,
              ${highUnitPriceSelect}
              ${minDepositSelect}
              updated_at
       from public.messaging_partner_payment_settings
       where partner_id = $1::uuid
       limit 1`,
      [partnerId]
    )
    if (includeHighUnitPrice) paymentSettingsHighUnitPriceColumnsReady = true
    if (includeMinDeposit) paymentSettingsMinDepositColumnReady = true
    if (!row) return null
    return {
      partner_id: String(row.partner_id),
      bank_name: String(row.bank_name ?? ''),
      bank_bin: String(row.bank_bin ?? ''),
      account_number: String(row.account_number ?? ''),
      account_holder: String(row.account_holder ?? ''),
      default_deposit_percent: clampPercent(row.default_deposit_percent, 30),
      default_deposit_mode:
        String(row.default_deposit_mode ?? 'percent') === 'none'
          ? 'none'
          : String(row.default_deposit_mode ?? 'percent') === 'fixed_amount'
            ? 'fixed_amount'
            : 'percent',
      default_deposit_amount: Math.max(0, num(row.default_deposit_amount, 0)),
      notify_email: String(row.notify_email ?? ''),
      require_payment_proof: row.require_payment_proof !== false,
      sepay_enabled: row.sepay_enabled === true,
      sepay_bank_code: String(row.sepay_bank_code ?? ''),
      sepay_account_number: String(row.sepay_account_number ?? ''),
      sepay_qr_template:
        String(row.sepay_qr_template ?? 'compact') === 'qronly'
          ? 'qronly'
          : String(row.sepay_qr_template ?? 'compact') === ''
            ? ''
            : 'compact',
      sepay_webhook_token: openStoredSecret(String(row.sepay_webhook_token ?? ''), 'sepay-shop-token'),
      sepay_secret_key: openStoredSecret(String(row.sepay_secret_key ?? ''), 'sepay-shop-hmac'),
      shipping_fee_amount: Math.max(0, num(row.shipping_fee_amount, 0)),
      shipping_free_threshold_amount:
        row.shipping_free_threshold_amount == null ? null : Math.max(0, num(row.shipping_free_threshold_amount, 0)),
      ewallet_enabled: row.ewallet_enabled === true,
      ewallet_provider_label: String(row.ewallet_provider_label ?? ''),
      ewallet_account_name: String(row.ewallet_account_name ?? ''),
      ewallet_account_number: String(row.ewallet_account_number ?? ''),
      ewallet_qr_url: String(row.ewallet_qr_url ?? ''),
      shipping_carrier_label: String(row.shipping_carrier_label ?? ''),
      high_unit_price_deposit_threshold_vnd:
        row.high_unit_price_deposit_threshold_vnd == null
          ? DEFAULT_HIGH_UNIT_PRICE_DEPOSIT_THRESHOLD_VND
          : Math.max(0, num(row.high_unit_price_deposit_threshold_vnd, DEFAULT_HIGH_UNIT_PRICE_DEPOSIT_THRESHOLD_VND)),
      high_unit_price_min_deposit_percent:
        row.high_unit_price_min_deposit_percent == null
          ? DEFAULT_HIGH_UNIT_PRICE_MIN_DEPOSIT_PERCENT
          : clampPercent(row.high_unit_price_min_deposit_percent, DEFAULT_HIGH_UNIT_PRICE_MIN_DEPOSIT_PERCENT),
      min_deposit_amount_vnd: clampPartnerMinDepositAmount(row.min_deposit_amount_vnd),
      updated_at: String(row.updated_at ?? ''),
    }
  } catch (e) {
    if (isMissingHighUnitPriceColumnError(e) && paymentSettingsHighUnitPriceColumnsReady !== false) {
      paymentSettingsHighUnitPriceColumnsReady = false
      return fetchPartnerPaymentSettingsFromPg(partnerId)
    }
    if (isMissingMinDepositColumnError(e) && paymentSettingsMinDepositColumnReady !== false) {
      paymentSettingsMinDepositColumnReady = false
      return fetchPartnerPaymentSettingsFromPg(partnerId)
    }
    if (isMissingPaymentSettingsTableError(e)) return null
    rethrowVaultError(e)
    console.warn('[fetchPartnerPaymentSettingsFromPg]', e)
    return null
  }
}

export async function upsertPartnerPaymentSettingsFromPg(input: {
  partnerId: string
  bankName: string
  bankBin: string
  accountNumber: string
  accountHolder: string
  defaultDepositPercent: number
  defaultDepositMode?: 'none' | 'percent' | 'fixed_amount'
  defaultDepositAmount?: number
  notifyEmail: string
  requirePaymentProof: boolean
  sepayEnabled?: boolean
  sepayBankCode?: string
  sepayAccountNumber?: string
  sepayQrTemplate?: '' | 'compact' | 'qronly'
  sepayWebhookToken?: string
  sepaySecretKey?: string
  /** W1.7 */
  shippingFeeAmount?: number
  shippingFreeThresholdAmount?: number | null
  ewalletEnabled?: boolean
  ewalletProviderLabel?: string
  ewalletAccountName?: string
  ewalletAccountNumber?: string
  ewalletQrUrl?: string
  shippingCarrierLabel?: string
  highUnitPriceDepositThresholdVnd?: number | null
  highUnitPriceMinDepositPercent?: number | null
  minDepositAmountVnd?: number | null
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const includeMinDeposit = paymentSettingsMinDepositColumnReady !== false
  const minDepositAmount = clampPartnerMinDepositAmount(input.minDepositAmountVnd)
  try {
    await pgQuery(
      `insert into public.messaging_partner_payment_settings (
         partner_id, bank_name, bank_bin, account_number, account_holder,
         default_deposit_percent, default_deposit_mode, default_deposit_amount, notify_email, require_payment_proof,
         sepay_enabled, sepay_bank_code, sepay_account_number, sepay_qr_template, sepay_webhook_token, sepay_secret_key,
         shipping_fee_amount, shipping_free_threshold_amount,
         ewallet_enabled, ewallet_provider_label, ewallet_account_name, ewallet_account_number, ewallet_qr_url,
         shipping_carrier_label,
         high_unit_price_deposit_threshold_vnd, high_unit_price_min_deposit_percent,
         ${includeMinDeposit ? 'min_deposit_amount_vnd,' : ''}
         updated_at
       ) values (
         $1::uuid, $2, $3, $4, $5, $6, $7, $8, $9,
         $10, $11, $12, $13, $14, $15, $16,
         $17::numeric, $18::numeric,
         $19, $20, $21, $22, $23,
         $24,
         $25::numeric, $26,
         ${includeMinDeposit ? '$27::integer,' : ''}
         now()
       )
       on conflict (partner_id) do update set
         bank_name = excluded.bank_name,
         bank_bin = excluded.bank_bin,
         account_number = excluded.account_number,
         account_holder = excluded.account_holder,
         default_deposit_percent = excluded.default_deposit_percent,
         default_deposit_mode = excluded.default_deposit_mode,
         default_deposit_amount = excluded.default_deposit_amount,
         notify_email = excluded.notify_email,
         require_payment_proof = excluded.require_payment_proof,
         sepay_enabled = excluded.sepay_enabled,
         sepay_bank_code = excluded.sepay_bank_code,
         sepay_account_number = excluded.sepay_account_number,
         sepay_qr_template = excluded.sepay_qr_template,
         sepay_webhook_token = excluded.sepay_webhook_token,
         sepay_secret_key = excluded.sepay_secret_key,
         shipping_fee_amount = excluded.shipping_fee_amount,
         shipping_free_threshold_amount = excluded.shipping_free_threshold_amount,
         ewallet_enabled = excluded.ewallet_enabled,
         ewallet_provider_label = excluded.ewallet_provider_label,
         ewallet_account_name = excluded.ewallet_account_name,
         ewallet_account_number = excluded.ewallet_account_number,
         ewallet_qr_url = excluded.ewallet_qr_url,
         shipping_carrier_label = excluded.shipping_carrier_label,
         high_unit_price_deposit_threshold_vnd = excluded.high_unit_price_deposit_threshold_vnd,
         high_unit_price_min_deposit_percent = excluded.high_unit_price_min_deposit_percent,
         ${includeMinDeposit ? 'min_deposit_amount_vnd = excluded.min_deposit_amount_vnd,' : ''}
         updated_at = now()`,
      [
        input.partnerId,
        input.bankName,
        input.bankBin,
        input.accountNumber,
        input.accountHolder,
        clampPercent(input.defaultDepositPercent, 30),
        input.defaultDepositMode === 'none' ? 'none' : input.defaultDepositMode === 'fixed_amount' ? 'fixed_amount' : 'percent',
        Math.max(0, Math.round(num(input.defaultDepositAmount, 0))),
        input.notifyEmail,
        input.requirePaymentProof,
        input.sepayEnabled === true,
        String(input.sepayBankCode ?? '').trim().slice(0, 40),
        String(input.sepayAccountNumber ?? '').trim().slice(0, 40),
        input.sepayQrTemplate === 'qronly' ? 'qronly' : input.sepayQrTemplate === '' ? '' : 'compact',
        resealSecret(input.sepayWebhookToken, 'sepay-shop-token', 120),
        resealSecret(input.sepaySecretKey, 'sepay-shop-hmac', 256),
        Math.max(0, Math.round(num(input.shippingFeeAmount, 0))),
        input.shippingFreeThresholdAmount == null ? null : Math.max(0, Math.round(num(input.shippingFreeThresholdAmount, 0))),
        input.ewalletEnabled === true,
        String(input.ewalletProviderLabel ?? '').trim().slice(0, 60),
        String(input.ewalletAccountName ?? '').trim().slice(0, 120),
        String(input.ewalletAccountNumber ?? '').trim().slice(0, 60),
        String(input.ewalletQrUrl ?? '').trim().slice(0, 2000),
        String(input.shippingCarrierLabel ?? '').trim().slice(0, 80),
        input.highUnitPriceDepositThresholdVnd == null
          ? DEFAULT_HIGH_UNIT_PRICE_DEPOSIT_THRESHOLD_VND
          : Math.max(0, Math.round(num(input.highUnitPriceDepositThresholdVnd, 0))),
        input.highUnitPriceMinDepositPercent == null
          ? DEFAULT_HIGH_UNIT_PRICE_MIN_DEPOSIT_PERCENT
          : clampPercent(input.highUnitPriceMinDepositPercent, DEFAULT_HIGH_UNIT_PRICE_MIN_DEPOSIT_PERCENT),
        ...(includeMinDeposit ? [minDepositAmount] : []),
      ]
    )
    if (paymentSettingsHighUnitPriceColumnsReady !== true) paymentSettingsHighUnitPriceColumnsReady = true
    if (includeMinDeposit) paymentSettingsMinDepositColumnReady = true
    return true
  } catch (e) {
    if (isMissingHighUnitPriceColumnError(e)) {
      paymentSettingsHighUnitPriceColumnsReady = false
      console.warn('[upsertPartnerPaymentSettingsFromPg] missing high unit price columns')
    }
    if (isMissingMinDepositColumnError(e) && paymentSettingsMinDepositColumnReady !== false) {
      paymentSettingsMinDepositColumnReady = false
      return upsertPartnerPaymentSettingsFromPg(input)
    }
    if (isMissingPaymentSettingsTableError(e)) return false
    console.warn('[upsertPartnerPaymentSettingsFromPg]', e)
    return false
  }
}

const ORDER_LINE_RETURNING = `l.id::text, l.order_id::text, l.product_inventory_id::text, l.product_name, l.product_image_url,
       l.product_url, l.unit_price, l.quantity, l.line_subtotal, l.variant_color, l.variant_size, l.variant_image_urls,
       l.note, l.sort_order, l.created_at, l.updated_at,
       coalesce(l.fulfillment_source, 'vietnam') as fulfillment_source, l.source_platform,
       coalesce(l.source_url, '') as source_url, coalesce(l.product_sku_snapshot, '') as product_sku_snapshot,
       coalesce(l.is_warehouse_item, false) as is_warehouse_item,
       l.warehouse_stock_reserved_at, l.warehouse_stock_deducted_at,
       coalesce(i.sku, '') as inventory_sku, coalesce(i.remarketing_id, '') as inventory_remarketing_id`

export async function fetchPartnerOrderLinesFromPg(orderId: string): Promise<PartnerOrderLineRow[]> {
  if (!isPgConfigured()) return []
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select ${ORDER_LINE_RETURNING}
       from public.messaging_partner_order_lines l
       left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
       where l.order_id = $1::uuid
       order by l.sort_order asc, l.created_at asc, l.id asc`,
      [orderId]
    )
    return rows.map(mapOrderLineRow)
  } catch (e) {
    console.warn('[fetchPartnerOrderLinesFromPg]', e)
    return []
  }
}

export async function fetchPartnerOrderLinesMapFromPg(
  orderIds: string[]
): Promise<Record<string, PartnerOrderLineRow[]>> {
  const ids = [...new Set(orderIds.map((id) => String(id || '').trim()).filter(Boolean))]
  const out: Record<string, PartnerOrderLineRow[]> = {}
  if (!isPgConfigured() || ids.length === 0) return out
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select ${ORDER_LINE_RETURNING}
       from public.messaging_partner_order_lines l
       left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
       where l.order_id = any($1::uuid[])
       order by l.order_id asc, l.sort_order asc, l.created_at asc, l.id asc`,
      [ids]
    )
    for (const row of rows) {
      const mapped = mapOrderLineRow(row)
      const list = out[mapped.order_id] || []
      list.push(mapped)
      out[mapped.order_id] = list
    }
  } catch (e) {
    console.warn('[fetchPartnerOrderLinesMapFromPg]', e)
  }
  return out
}

export async function replacePartnerOrderLinesFromPg(
  orderId: string,
  lines: PartnerOrderLineUpsertInput[]
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const cleaned = lines
    .map((line, idx) => {
      const qty = Math.max(1, Math.min(99, Math.floor(num(line.quantity, 1))))
      const unit = Math.max(0, Math.round(num(line.unitPrice, 0)))
      return {
        ...line,
        quantity: qty,
        unitPrice: unit,
        sortOrder: Math.max(0, Math.floor(num(line.sortOrder, idx))),
        lineSubtotal: unit * qty,
      }
    })
    .filter((line) => line.productName.trim() && line.productImageUrl.trim() && line.productUrl.trim())
  if (cleaned.length === 0) return false
  const client = await getPgPool().connect()
  try {
    await client.query('begin')
    await client.query('delete from public.messaging_partner_order_lines where order_id = $1::uuid', [orderId])
    for (const line of cleaned) {
      await client.query(
        `insert into public.messaging_partner_order_lines (
           order_id, product_inventory_id, product_name, product_image_url, product_url,
           unit_price, quantity, line_subtotal, variant_color, variant_size, variant_image_urls,
           note, sort_order, fulfillment_source, source_platform, source_url, product_sku_snapshot,
           is_warehouse_item, created_at, updated_at
         ) values (
           $1::uuid, $2::uuid, $3, $4, $5,
           $6::numeric, $7::integer, $8::numeric, $9, $10, $11,
           $12, $13::integer, $14, $15, $16, $17, $18, now(), now()
         )`,
        [
          orderId,
          line.productInventoryId,
          line.productName,
          line.productImageUrl,
          line.productUrl,
          line.unitPrice,
          line.quantity,
          line.lineSubtotal,
          line.variantColor,
          line.variantSize,
          line.variantImageUrlsJson.trim().slice(0, 8000),
          line.note,
          line.sortOrder,
          line.fulfillmentSource === 'china' ? 'china' : 'vietnam',
          line.sourcePlatform || null,
          String(line.sourceUrl || line.productUrl || '').slice(0, 800),
          String(line.productSkuSnapshot || '').slice(0, 180),
          line.isWarehouseItem === true,
        ]
      )
    }
    await client.query('commit')
    return true
  } catch (e) {
    await client.query('rollback').catch(() => undefined)
    console.warn('[replacePartnerOrderLinesFromPg]', e)
    return false
  } finally {
    client.release()
  }
}

export async function syncPrimaryPartnerOrderLineFromOrderFromPg(
  order: PartnerOrderRow,
  extra?: Partial<
    Pick<
      PartnerOrderLineUpsertInput,
      'fulfillmentSource' | 'sourcePlatform' | 'sourceUrl' | 'productSkuSnapshot' | 'isWarehouseItem' | 'depositRequired'
    >
  >
): Promise<boolean> {
  return replacePartnerOrderLinesFromPg(order.id, [
    {
      productInventoryId: order.product_inventory_id,
      productName: order.product_name,
      productImageUrl: order.product_image_url,
      productUrl: extra?.sourceUrl || order.product_url,
      unitPrice: order.unit_price,
      quantity: order.quantity,
      variantColor: order.variant_color,
      variantSize: order.variant_size,
      variantImageUrlsJson: order.variant_image_urls,
      note: order.note,
      sortOrder: 0,
      fulfillmentSource: extra?.fulfillmentSource || order.fulfillment_source,
      sourcePlatform: extra?.sourcePlatform ?? order.source_platform,
      sourceUrl: extra?.sourceUrl || order.product_url,
      productSkuSnapshot: extra?.productSkuSnapshot,
      isWarehouseItem: extra?.isWarehouseItem,
      depositRequired: extra?.depositRequired,
    },
  ])
}

/**
 * Cấp mã đơn ngắn theo tên shop (188COMVN01…) — atomic `shop_order_seq`.
 * Đơn cũ giữ nguyên `payment_reference`; chỉ đơn mới gọi hàm này.
 */
export async function allocateNextPartnerShopOrderCodeFromPg(
  partnerId: string,
  shopDisplayName: string
): Promise<string | null> {
  if (!isPgConfigured()) return null
  const pid = String(partnerId ?? '').trim()
  if (!pid) return null
  try {
    const row = await pgQueryOne<{ shop_order_seq: number }>(
      `update public.messaging_partners
       set shop_order_seq = coalesce(shop_order_seq, 0) + 1,
           updated_at = now()
       where id = $1::uuid
       returning shop_order_seq`,
      [pid]
    )
    const seq = Number(row?.shop_order_seq)
    if (!Number.isFinite(seq) || seq < 1) return null
    return formatShopSequentialOrderCode(shopDisplayName, seq)
  } catch (e) {
    const err = e as { code?: string } | null
    if (err?.code === '42703') return null
    console.warn('[allocateNextPartnerShopOrderCodeFromPg]', e)
    return null
  }
}

export async function insertPartnerOrderDraftFromPg(input: {
  partnerId: string
  conversationId: string
  externalThreadId: string
  productInventoryId: string | null
  productName: string
  productImageUrl: string
  productUrl: string
  unitPrice: number
  depositPercent: number
  requiredAmount?: number
  customerEmail?: string
}): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const qty = 1
  const subtotal = Math.max(0, Math.floor(input.unitPrice || 0)) * qty
  const required = Math.max(0, Math.round(num(input.requiredAmount, Math.ceil((subtotal * input.depositPercent) / 100))))
  const runInsert = async (depositPercentValue: number): Promise<PartnerOrderRow | null> => {
    const row = await pgQueryOne<Record<string, unknown>>(
      `insert into public.messaging_partner_orders (
         partner_id, conversation_id, external_thread_id, status,
         product_inventory_id, product_name, product_image_url, product_url,
         quantity, unit_price, subtotal_amount, deposit_percent, required_amount,
         customer_email, created_at, updated_at
       ) values (
         $1::uuid, $2::uuid, $3, 'awaiting_payment',
         $4::uuid, $5, $6, $7,
         $8, $9::numeric, $10::numeric, $11, $12::numeric,
         $13, now(), now()
       )
       returning id::text, partner_id::text, conversation_id::text, external_thread_id, status,
                 customer_name, customer_email, customer_phone, shipping_address,
                 variant_color, variant_size, variant_image_urls, quantity, note,
                 product_inventory_id::text, product_name, product_image_url, product_url,
                 unit_price, subtotal_amount, deposit_percent, required_amount, paid_amount,
                 currency, payment_reference, payment_qr_url, verified_note, shipping_status,
                 created_at, updated_at, verified_at, locked_at, google_sheet_row, google_sheet_row_count,
                 coalesce(payment_method, 'cod') as payment_method, coalesce(shipping_fee_amount, 0) as shipping_fee_amount,
                 coalesce(refund_status, 'none') as refund_status, coalesce(refund_amount, 0) as refund_amount,
                 coalesce(refund_note, '') as refund_note, refunded_at`,
      [
        input.partnerId,
        input.conversationId,
        input.externalThreadId,
        input.productInventoryId,
        input.productName,
        input.productImageUrl,
        input.productUrl,
        qty,
        Math.max(0, input.unitPrice || 0),
        subtotal,
        Math.max(0, Math.min(100, Math.round(num(depositPercentValue, 0)))),
        required,
        String(input.customerEmail ?? '').trim(),
      ]
    )
    const mapped = row ? mapOrderRow(row) : null
    if (mapped) {
      await syncPrimaryPartnerOrderLineFromOrderFromPg(mapped)
    }
    return mapped
  }
  try {
    return await runInsert(input.depositPercent)
  } catch (e) {
    if (isLegacyDepositPercentConstraintError(e)) {
      console.warn('[insertPartnerOrderDraftFromPg] deposit_percent rejected by check constraint', e)
      return null
    }
    console.warn('[insertPartnerOrderDraftFromPg]', e)
    return null
  }
}

export async function updatePartnerOrderCheckoutFromPg(input: {
  orderId: string
  partnerId: string
  conversationId: string
  externalThreadId: string
  customerName: string
  customerEmail: string
  customerPhone: string
  shippingAddress: string
  variantColor: string
  variantSize: string
  /** JSON `string[]` — URL ảnh màu/mẫu đã chọn (tối đa ~8k ký tự). */
  variantImageUrlsJson: string
  quantity: number
  unitPrice?: number
  note: string
  depositPercent: number
  requiredAmount: number
  paymentReference: string
  paymentQrUrl: string
  discountSnapshot?: PartnerStackedDiscountSnapshot
  saleBreakdown?: PartnerSaleDiscountBreakdown
  /** W1.4 — lớp giảm giá voucher cho checkout AI chat đơn lẻ, cùng quy ước với `updatePartnerOrderCartCheckoutFromPg`. */
  promo?: { id: string; code: string; discountAmount: number } | null
  /** W1.7 */
  paymentMethod?: 'cod' | 'bank_transfer' | 'ewallet'
  shippingFeeAmount?: number
}): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const qty = Math.max(1, Math.min(99, Math.floor(input.quantity || 1)))
  const runUpdate = async (
    depositPercentValue: number,
    includeSaleBreakdown = true
  ): Promise<PartnerOrderRow | null> => {
    const row = await pgQueryOne<Record<string, unknown>>(
      `update public.messaging_partner_orders
       set customer_name = $5,
           customer_email = $6,
           customer_phone = $7,
           shipping_address = $8,
           variant_color = $9,
           variant_size = $10,
           quantity = $11::integer,
           note = $12,
           variant_image_urls = $13,
           deposit_percent = $14,
           unit_price = $33::numeric,
           subtotal_amount = $33::numeric * $15::numeric,
           required_amount = $16::numeric,
           payment_reference = $17,
           payment_qr_url = $18,
           loyalty_tier_code = $19,
           loyalty_tier_name = $20,
           loyalty_discount_percent = $21::numeric,
           loyalty_discount_amount = $22::numeric,
           birthday_discount_percent = $23::numeric,
           birthday_discount_amount = $24::numeric,
           total_discount_percent = $25::numeric,
           total_discount_amount = $26::numeric,
           amount_after_discount = $27::numeric,
           promo_id = $28::uuid,
           promo_code = $29,
           promo_discount_amount = $30::numeric,
           payment_method = $31,
           shipping_fee_amount = $32::numeric
           ${includeSaleBreakdown ? `,
           discount_breakdown_json = $34::jsonb,
           list_subtotal_amount = $35::numeric,
           site_sale_discount_amount = $36::numeric,
           google_discount_amount = $37::numeric,
           discount_cap_adjustment_amount = $38::numeric,
           clearance_subtotal_amount = $39::numeric` : ''},
           status = 'awaiting_payment',
           updated_at = now()
       where id = $1::uuid
         and partner_id = $2::uuid
         and conversation_id = $3::uuid
         and external_thread_id = $4
         and locked_at is null
       returning id::text, partner_id::text, conversation_id::text, external_thread_id, status,
                 customer_name, customer_email, customer_phone, shipping_address,
                 variant_color, variant_size, variant_image_urls, quantity, note,
                 product_inventory_id::text, product_name, product_image_url, product_url,
                 unit_price, subtotal_amount,
                 loyalty_tier_code, loyalty_tier_name, loyalty_discount_percent, loyalty_discount_amount,
                 birthday_discount_percent, birthday_discount_amount, total_discount_percent, total_discount_amount,
                 amount_after_discount, deposit_percent, required_amount, paid_amount,
                 currency, payment_reference, payment_qr_url, verified_note, shipping_status,
                 created_at, updated_at, verified_at, locked_at, google_sheet_row, google_sheet_row_count,
                 promo_id::text, promo_code, promo_discount_amount,
                 payment_method, shipping_fee_amount, refund_status, refund_amount, refund_note, refunded_at`,
      [
        input.orderId,
        input.partnerId,
        input.conversationId,
        input.externalThreadId,
        input.customerName,
        input.customerEmail,
        input.customerPhone,
        input.shippingAddress,
        input.variantColor,
        input.variantSize,
        qty,
        input.note,
        input.variantImageUrlsJson.trim().slice(0, 8000),
        Math.max(0, Math.min(100, Math.round(num(depositPercentValue, 0)))),
        qty,
        Math.max(0, Math.round(num(input.requiredAmount, 0))),
        input.paymentReference,
        input.paymentQrUrl,
        input.discountSnapshot?.loyaltyTierCode ?? '',
        input.discountSnapshot?.loyaltyTierName ?? '',
        num(input.discountSnapshot?.loyaltyDiscountPercent, 0),
        Math.max(0, Math.round(num(input.discountSnapshot?.loyaltyDiscountAmount, 0))),
        num(input.discountSnapshot?.birthdayDiscountPercent, 0),
        Math.max(0, Math.round(num(input.discountSnapshot?.birthdayDiscountAmount, 0))),
        num(input.discountSnapshot?.totalDiscountPercent, 0),
        Math.max(0, Math.round(num(input.discountSnapshot?.totalDiscountAmount, 0))),
        Math.max(0, Math.round(num(input.discountSnapshot?.amountAfterDiscount, 0))),
        input.promo?.id ?? null,
        input.promo?.code ?? '',
        Math.max(0, Math.round(num(input.promo?.discountAmount, 0))),
        input.paymentMethod === 'bank_transfer' || input.paymentMethod === 'ewallet' ? input.paymentMethod : 'cod',
        Math.max(0, Math.round(num(input.shippingFeeAmount, 0))),
        Math.max(0, Math.round(num(input.unitPrice, 0))),
        ...(includeSaleBreakdown
          ? [
              JSON.stringify(input.saleBreakdown ?? {}),
              Math.max(0, Math.round(num(input.saleBreakdown?.listSubtotal, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.siteSaleDiscountAmount, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.googleDiscountAmount, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.capAdjustmentAmount, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.clearanceSubtotal, 0))),
            ]
          : []),
      ]
    )
    return row ? mapOrderRow(row) : null
  }
  try {
    return await runUpdate(input.depositPercent)
  } catch (e) {
    if (
      (e as { code?: string })?.code === '42703' &&
      /discount_breakdown_json|list_subtotal_amount|site_sale_discount_amount/i.test(
        String((e as { message?: string })?.message ?? '')
      )
    ) {
      return runUpdate(input.depositPercent, false)
    }
    if (isLegacyDepositPercentConstraintError(e)) {
      console.warn('[updatePartnerOrderCheckoutFromPg] deposit_percent rejected by check constraint', e)
      return null
    }
    console.warn('[updatePartnerOrderCheckoutFromPg]', e)
    return null
  }
}

export async function updatePartnerOrderCartCheckoutFromPg(input: {
  orderId: string
  partnerId: string
  conversationId: string
  externalThreadId: string
  customerName: string
  customerEmail: string
  customerPhone: string
  shippingAddress: string
  note: string
  subtotalAmount: number
  depositPercent: number
  requiredAmount: number
  paymentReference: string
  paymentQrUrl: string
  primaryLine: PartnerOrderLineUpsertInput
  discountSnapshot?: PartnerStackedDiscountSnapshot
  saleBreakdown?: PartnerSaleDiscountBreakdown
  /** W1.4 — lớp giảm giá voucher, TÁCH BIỆT khỏi loyalty/birthday. `amountAfterDiscount` truyền vào
   * đã trừ sẵn khoản này (tính ở `guest-chat-ordering.ts`) — hàm này chỉ lưu lại để hiển thị/báo cáo. */
  promo?: { id: string; code: string; discountAmount: number } | null
  /** W1.7 */
  paymentMethod?: 'cod' | 'bank_transfer' | 'ewallet'
  shippingFeeAmount?: number
}): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const subtotal = Math.max(0, Math.round(num(input.subtotalAmount, 0)))
  const runUpdate = async (
    depositPercentValue: number,
    includeSaleBreakdown = true
  ): Promise<PartnerOrderRow | null> => {
    const row = await pgQueryOne<Record<string, unknown>>(
      `update public.messaging_partner_orders
       set customer_name = $5,
           customer_email = $6,
           customer_phone = $7,
           shipping_address = $8,
           variant_color = '',
           variant_size = '',
           quantity = $9::integer,
           note = $10,
           variant_image_urls = '',
           product_inventory_id = $11::uuid,
           product_name = $12,
           product_image_url = $13,
           product_url = $14,
           unit_price = $15::numeric,
           deposit_percent = $16,
           subtotal_amount = $17::numeric,
           required_amount = $18::numeric,
           payment_reference = $19,
           payment_qr_url = $20,
           loyalty_tier_code = $21,
           loyalty_tier_name = $22,
           loyalty_discount_percent = $23::numeric,
           loyalty_discount_amount = $24::numeric,
           birthday_discount_percent = $25::numeric,
           birthday_discount_amount = $26::numeric,
           total_discount_percent = $27::numeric,
           total_discount_amount = $28::numeric,
           amount_after_discount = $29::numeric,
           promo_id = $30::uuid,
           promo_code = $31,
           promo_discount_amount = $32::numeric,
           payment_method = $33,
           shipping_fee_amount = $34::numeric
           ${includeSaleBreakdown ? `,
           discount_breakdown_json = $35::jsonb,
           list_subtotal_amount = $36::numeric,
           site_sale_discount_amount = $37::numeric,
           google_discount_amount = $38::numeric,
           discount_cap_adjustment_amount = $39::numeric,
           clearance_subtotal_amount = $40::numeric` : ''},
           status = 'awaiting_payment',
           updated_at = now()
       where id = $1::uuid
         and partner_id = $2::uuid
         and conversation_id = $3::uuid
         and external_thread_id = $4
         and locked_at is null
       returning id::text, partner_id::text, conversation_id::text, external_thread_id, status,
                 customer_name, customer_email, customer_phone, shipping_address,
                 variant_color, variant_size, variant_image_urls, quantity, note,
                 product_inventory_id::text, product_name, product_image_url, product_url,
                 unit_price, subtotal_amount,
                 loyalty_tier_code, loyalty_tier_name, loyalty_discount_percent, loyalty_discount_amount,
                 birthday_discount_percent, birthday_discount_amount, total_discount_percent, total_discount_amount,
                 amount_after_discount, deposit_percent, required_amount, paid_amount,
                 currency, payment_reference, payment_qr_url, verified_note, shipping_status,
                 created_at, updated_at, verified_at, locked_at, google_sheet_row, google_sheet_row_count,
                 promo_id::text, promo_code, promo_discount_amount,
                 payment_method, shipping_fee_amount, refund_status, refund_amount, refund_note, refunded_at`,
      [
        input.orderId,
        input.partnerId,
        input.conversationId,
        input.externalThreadId,
        input.customerName,
        input.customerEmail,
        input.customerPhone,
        input.shippingAddress,
        Math.max(1, Math.min(99, Math.floor(num(input.primaryLine.quantity, 1)))),
        input.note,
        input.primaryLine.productInventoryId,
        input.primaryLine.productName,
        input.primaryLine.productImageUrl,
        input.primaryLine.productUrl,
        Math.max(0, Math.round(num(input.primaryLine.unitPrice, 0))),
        Math.max(0, Math.min(100, Math.round(num(depositPercentValue, 0)))),
        subtotal,
        Math.max(0, Math.round(num(input.requiredAmount, 0))),
        input.paymentReference,
        input.paymentQrUrl,
        input.discountSnapshot?.loyaltyTierCode ?? '',
        input.discountSnapshot?.loyaltyTierName ?? '',
        num(input.discountSnapshot?.loyaltyDiscountPercent, 0),
        Math.max(0, Math.round(num(input.discountSnapshot?.loyaltyDiscountAmount, 0))),
        num(input.discountSnapshot?.birthdayDiscountPercent, 0),
        Math.max(0, Math.round(num(input.discountSnapshot?.birthdayDiscountAmount, 0))),
        num(input.discountSnapshot?.totalDiscountPercent, 0),
        Math.max(0, Math.round(num(input.discountSnapshot?.totalDiscountAmount, 0))),
        Math.max(0, Math.round(num(input.discountSnapshot?.amountAfterDiscount, 0))),
        input.promo?.id ?? null,
        input.promo?.code ?? '',
        Math.max(0, Math.round(num(input.promo?.discountAmount, 0))),
        input.paymentMethod === 'bank_transfer' || input.paymentMethod === 'ewallet' ? input.paymentMethod : 'cod',
        Math.max(0, Math.round(num(input.shippingFeeAmount, 0))),
        ...(includeSaleBreakdown
          ? [
              JSON.stringify(input.saleBreakdown ?? {}),
              Math.max(0, Math.round(num(input.saleBreakdown?.listSubtotal, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.siteSaleDiscountAmount, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.googleDiscountAmount, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.capAdjustmentAmount, 0))),
              Math.max(0, Math.round(num(input.saleBreakdown?.clearanceSubtotal, 0))),
            ]
          : []),
      ]
    )
    return row ? mapOrderRow(row) : null
  }
  try {
    return await runUpdate(input.depositPercent)
  } catch (e) {
    if (
      (e as { code?: string })?.code === '42703' &&
      /discount_breakdown_json|list_subtotal_amount|site_sale_discount_amount/i.test(
        String((e as { message?: string })?.message ?? '')
      )
    ) {
      return runUpdate(input.depositPercent, false)
    }
    if (isLegacyDepositPercentConstraintError(e)) {
      console.warn('[updatePartnerOrderCartCheckoutFromPg] deposit_percent rejected by check constraint', e)
      return null
    }
    console.warn('[updatePartnerOrderCartCheckoutFromPg]', e)
    return null
  }
}

export async function updatePartnerOrderDepositQuoteFromPg(input: {
  orderId: string
  partnerId: string
  depositPercent: number
  requiredAmount: number
  paymentQrUrl: string
}): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const oid = String(input.orderId ?? '').trim()
  const pid = String(input.partnerId ?? '').trim()
  if (!oid || !pid) return null
  const percent = Math.max(0, Math.min(100, Math.round(num(input.depositPercent, 30))))
  const required = Math.max(0, Math.round(num(input.requiredAmount, 0)))
  const qr = String(input.paymentQrUrl ?? '').trim()
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `update public.messaging_partner_orders
       set deposit_percent = $3,
           required_amount = $4::numeric,
           payment_qr_url = $5,
           updated_at = now()
       where id = $1::uuid
         and partner_id = $2::uuid
         and status = 'awaiting_payment'
         and locked_at is null
       returning id::text, partner_id::text, conversation_id::text, external_thread_id, status,
                 customer_name, customer_email, customer_phone, shipping_address,
                 variant_color, variant_size, variant_image_urls, quantity, note,
                 product_inventory_id::text, product_name, product_image_url, product_url,
                 unit_price, subtotal_amount,
                 loyalty_tier_code, loyalty_tier_name, loyalty_discount_percent, loyalty_discount_amount,
                 birthday_discount_percent, birthday_discount_amount, total_discount_percent, total_discount_amount,
                 amount_after_discount, deposit_percent, required_amount, paid_amount,
                 currency, payment_reference, payment_qr_url, verified_note, shipping_status,
                 created_at, updated_at, verified_at, locked_at, google_sheet_row, google_sheet_row_count,
                 promo_id::text, promo_code, promo_discount_amount,
                 coalesce(payment_method, 'cod') as payment_method, coalesce(shipping_fee_amount, 0) as shipping_fee_amount,
                 coalesce(refund_status, 'none') as refund_status, coalesce(refund_amount, 0) as refund_amount,
                 coalesce(refund_note, '') as refund_note, refunded_at`,
      [oid, pid, percent, required, qr]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[updatePartnerOrderDepositQuoteFromPg]', e)
    return null
  }
}

const ORDER_ROW_SELECT = `select id::text, partner_id::text, conversation_id::text, external_thread_id, status,
              customer_name, customer_email, customer_phone, shipping_address,
              variant_color, variant_size, variant_image_urls, quantity, note,
              product_inventory_id::text, product_name, product_image_url, product_url,
              unit_price, subtotal_amount,
              loyalty_tier_code, loyalty_tier_name, loyalty_discount_percent, loyalty_discount_amount,
              birthday_discount_percent, birthday_discount_amount, total_discount_percent, total_discount_amount,
              amount_after_discount, deposit_percent, required_amount, paid_amount,
              currency, payment_reference, payment_qr_url, verified_note, shipping_status,
              created_at, updated_at, verified_at, locked_at, google_sheet_row, google_sheet_row_count,
              promo_id::text, promo_code, promo_discount_amount,
              coalesce(payment_method, 'cod') as payment_method, coalesce(shipping_fee_amount, 0) as shipping_fee_amount,
              coalesce(refund_status, 'none') as refund_status, coalesce(refund_amount, 0) as refund_amount,
              coalesce(refund_note, '') as refund_note, refunded_at,
              coalesce(fulfillment_source, 'vietnam') as fulfillment_source,
              coalesce(fulfillment_needs_review, false) as fulfillment_needs_review,
              source_platform, checkout_group_id::text,
              coalesce(split_index, 1) as split_index,
              coalesce(staff_consultation_contacted, false) as staff_consultation_contacted,
              coalesce(deposit_exception, false) as deposit_exception,
              coalesce(deposit_exception_note, '') as deposit_exception_note,
              stock_hold_expires_at, stock_hold_released_at,
              coalesce(deposit_hold_overdue, false) as deposit_hold_overdue,
              coalesce(tracking_number, '') as tracking_number,
              coalesce(shipping_provider, '') as shipping_provider
       from public.messaging_partner_orders`

const ORDER_ROW_SELECT_WITH_SALE = ORDER_ROW_SELECT.replace(
  'coalesce(refund_note, \'\') as refund_note, refunded_at',
  `coalesce(refund_note, '') as refund_note, refunded_at,
   discount_breakdown_json, list_subtotal_amount, site_sale_discount_amount,
   google_discount_amount, discount_cap_adjustment_amount, clearance_subtotal_amount,
   deposit_offer_amount, deposit_offer_expires_at, deposit_offer_applied_at`
)

/** Đọc đơn theo id + shop — dùng khi khách đổi phiên (guest ↔ đăng nhập) vẫn phải khớp đơn nháp. */
export async function fetchPartnerOrderByIdForPartnerFromPg(
  partnerId: string,
  orderId: string
): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const oid = String(orderId ?? '').trim()
  const pid = String(partnerId ?? '').trim()
  if (!oid || !pid) return null
  try {
    let row: Record<string, unknown> | null
    try {
      row = await pgQueryOne<Record<string, unknown>>(
        `${ORDER_ROW_SELECT_WITH_SALE}
         where id = $1::uuid and partner_id = $2::uuid
         limit 1`,
        [oid, pid]
      )
    } catch (error) {
      if ((error as { code?: string })?.code !== '42703') throw error
      row = await pgQueryOne<Record<string, unknown>>(
        `${ORDER_ROW_SELECT}
         where id = $1::uuid and partner_id = $2::uuid
         limit 1`,
        [oid, pid]
      )
    }
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerOrderByIdForPartnerFromPg]', e)
    return null
  }
}

/** Đơn thuộc shop của owner (dashboard). */
export async function fetchPartnerOrderForOwnerFromPg(
  ownerUserId: string,
  orderId: string
): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const oid = String(orderId ?? '').trim()
  const uid = String(ownerUserId ?? '').trim()
  if (!oid || !uid) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `select o.id::text, o.partner_id::text, o.conversation_id::text, o.external_thread_id, o.status,
              o.customer_name, o.customer_email, o.customer_phone, o.shipping_address,
              o.variant_color, o.variant_size, o.variant_image_urls, o.quantity, o.note,
              o.product_inventory_id::text, o.product_name, o.product_image_url, o.product_url,
              o.unit_price, o.subtotal_amount,
              o.loyalty_tier_code, o.loyalty_tier_name, o.loyalty_discount_percent, o.loyalty_discount_amount,
              o.birthday_discount_percent, o.birthday_discount_amount, o.total_discount_percent, o.total_discount_amount,
              o.amount_after_discount, o.deposit_percent, o.required_amount, o.paid_amount,
              o.currency, o.payment_reference, o.payment_qr_url, o.verified_note, o.shipping_status,
              o.created_at, o.updated_at, o.verified_at, o.locked_at, o.google_sheet_row, o.google_sheet_row_count,
              o.promo_id::text, o.promo_code, o.promo_discount_amount,
              coalesce(o.payment_method, 'cod') as payment_method, coalesce(o.shipping_fee_amount, 0) as shipping_fee_amount,
              coalesce(o.refund_status, 'none') as refund_status, coalesce(o.refund_amount, 0) as refund_amount,
              coalesce(o.refund_note, '') as refund_note, o.refunded_at
       from public.messaging_partner_orders o
       inner join public.messaging_partners mp on mp.id = o.partner_id
       where o.id = $1::uuid and ${sqlPartnerMpActorHasPerm(2, 'orders')}
       limit 1`,
      [oid, uid]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerOrderForOwnerFromPg]', e)
    return null
  }
}

/** Danh sách đơn headless API — lọc theo external_thread_id (headless:…) và/hoặc status. */
export async function fetchPartnerOrdersHeadlessPageFromPg(input: {
  partnerId: string
  externalThreadId?: string | null
  status?: PartnerOrderRow['status'] | null
  offset: number
  limit: number
}): Promise<{ rows: PartnerOrderRow[]; count: number } | null> {
  if (!isPgConfigured()) return null
  const pid = String(input.partnerId ?? '').trim()
  if (!pid) return null
  const offset = Math.max(0, Math.floor(input.offset) || 0)
  const limit = Math.max(1, Math.min(100, Math.floor(input.limit) || 24))

  const conditions = ['partner_id = $1::uuid']
  const params: unknown[] = [pid]
  let paramIdx = 2

  const externalThreadId = String(input.externalThreadId ?? '').trim()
  if (externalThreadId) {
    conditions.push(`external_thread_id = $${paramIdx}`)
    params.push(externalThreadId)
    paramIdx += 1
  }

  if (input.status) {
    conditions.push(`status = $${paramIdx}`)
    params.push(input.status)
    paramIdx += 1
  }

  const where = conditions.join(' and ')

  try {
    const countRow = await pgQueryOne<{ count: string }>(
      `select count(*)::text as count
       from public.messaging_partner_orders
       where ${where}`,
      params
    )
    const count = Math.max(0, parseInt(String(countRow?.count ?? '0'), 10) || 0)

    const rows = await pgQuery<Record<string, unknown>>(
      `${ORDER_ROW_SELECT}
       where ${where}
       order by created_at desc
       limit $${paramIdx} offset $${paramIdx + 1}`,
      [...params, limit, offset]
    )

    return { rows: rows.map(mapOrderRow), count }
  } catch (e) {
    console.warn('[fetchPartnerOrdersHeadlessPageFromPg]', e)
    return null
  }
}

function normalizePhoneDigits(raw: string): string {
  return String(raw ?? '').replace(/\D/g, '')
}

/**
 * Tra cứu đơn công khai (trang theo dõi đơn): mã đơn (UUID hoặc payment_reference) + SĐT.
 * Không trả đơn nếu SĐT không khớp.
 */
export async function fetchPartnerOrderForPublicTrackingFromPg(
  partnerId: string,
  orderCode: string,
  phone: string
): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const pid = String(partnerId ?? '').trim()
  const code = String(orderCode ?? '').trim()
  const phoneDigits = normalizePhoneDigits(phone)
  if (!pid || !code || phoneDigits.length < 8) return null
  const refKeys = paymentReferenceLookupKeys(code)
  if (refKeys.length === 0) return null
  const phoneTail = phoneDigits.slice(-9)
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `${ORDER_ROW_SELECT}
       where partner_id = $1::uuid
         and (
           id::text = $2
           or upper(trim(payment_reference)) = any($3::text[])
         )
         and (
           regexp_replace(coalesce(customer_phone, ''), '\\D', '', 'g') = $4
           or right(regexp_replace(coalesce(customer_phone, ''), '\\D', '', 'g'), 9) = $5
         )
       order by created_at desc
       limit 1`,
      [pid, code, refKeys, phoneDigits, phoneTail]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerOrderForPublicTrackingFromPg]', e)
    return null
  }
}

/** Đơn theo mã tham chiếu chuyển khoản (uppercase trim). */
export async function fetchPartnerOrderByPaymentReferenceForPartnerFromPg(
  partnerId: string,
  paymentReference: string
): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const pid = String(partnerId ?? '').trim()
  const keys = paymentReferenceLookupKeys(paymentReference)
  if (!pid || keys.length === 0) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `${ORDER_ROW_SELECT}
       where partner_id = $1::uuid
         and upper(trim(payment_reference)) = any($2::text[])
       order by created_at desc
       limit 1`,
      [pid, keys]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerOrderByPaymentReferenceForPartnerFromPg]', e)
    return null
  }
}

/** Đơn trong cùng hội thoại widget (khách + shop). */
export async function fetchPartnerOrdersForConversationFromPg(
  partnerId: string,
  conversationId: string,
  limit = 80
): Promise<PartnerOrderRow[] | null> {
  if (!isPgConfigured()) return null
  const pid = String(partnerId ?? '').trim()
  const cid = String(conversationId ?? '').trim()
  if (!pid || !cid) return null
  const lim = Math.max(1, Math.min(120, Math.floor(limit) || 80))
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `${ORDER_ROW_SELECT}
       where partner_id = $1::uuid and conversation_id = $2::uuid
         and nullif(trim(payment_reference), '') is not null
       order by created_at desc
       limit $3`,
      [pid, cid, lim]
    )
    return rows.map((r) => mapOrderRow(r))
  } catch (e) {
    console.warn('[fetchPartnerOrdersForConversationFromPg]', e)
    return null
  }
}

export async function fetchPartnerCheckoutGroupOrdersFromPg(
  partnerId: string,
  groupId: string | null | undefined
): Promise<Array<{ id: string; payment_reference: string; fulfillment_source: 'vietnam' | 'china' }>> {
  const gid = String(groupId ?? '').trim()
  if (!isPgConfigured() || !gid) return []
  try {
    const rows = await pgQuery<{
      id: string
      payment_reference: string
      fulfillment_source: string
    }>(
      `select id::text, coalesce(payment_reference, '') as payment_reference,
              coalesce(fulfillment_source, 'vietnam') as fulfillment_source
       from public.messaging_partner_orders
       where partner_id = $1::uuid and checkout_group_id = $2::uuid
       order by split_index asc, created_at asc`,
      [partnerId, gid]
    )
    return rows.map((row) => ({
      id: row.id,
      payment_reference: row.payment_reference,
      fulfillment_source: row.fulfillment_source === 'china' ? 'china' : 'vietnam',
    }))
  } catch (e) {
    const err = e as { code?: string }
    if (err.code !== '42703') console.warn('[fetchPartnerCheckoutGroupOrdersFromPg]', e)
    return []
  }
}

export async function fetchPartnerCheckoutGroupsMapFromPg(
  partnerId: string,
  groupIds: string[]
): Promise<
  Record<string, Array<{ id: string; payment_reference: string; fulfillment_source: 'vietnam' | 'china' }>>
> {
  const ids = [...new Set(groupIds.map((id) => String(id || '').trim()).filter(Boolean))]
  const out: Record<string, Array<{ id: string; payment_reference: string; fulfillment_source: 'vietnam' | 'china' }>> =
    {}
  if (!isPgConfigured() || ids.length === 0) return out
  try {
    const rows = await pgQuery<{
      id: string
      checkout_group_id: string
      payment_reference: string
      fulfillment_source: string
    }>(
      `select id::text, checkout_group_id::text,
              coalesce(payment_reference, '') as payment_reference,
              coalesce(fulfillment_source, 'vietnam') as fulfillment_source
       from public.messaging_partner_orders
       where partner_id = $1::uuid and checkout_group_id = any($2::uuid[])
       order by split_index asc, created_at asc`,
      [partnerId, ids]
    )
    for (const row of rows) {
      const gid = row.checkout_group_id
      const list = out[gid] || []
      list.push({
        id: row.id,
        payment_reference: row.payment_reference,
        fulfillment_source: row.fulfillment_source === 'china' ? 'china' : 'vietnam',
      })
      out[gid] = list
    }
  } catch (e) {
    const err = e as { code?: string }
    if (err.code !== '42703') console.warn('[fetchPartnerCheckoutGroupsMapFromPg]', e)
  }
  return out
}

export async function fetchPartnerOrderForThreadFromPg(input: {
  orderId: string
  partnerId: string
  conversationId: string
  externalThreadId: string
}): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `${ORDER_ROW_SELECT}
       where id = $1::uuid
         and partner_id = $2::uuid
         and conversation_id = $3::uuid
         and external_thread_id = $4
       limit 1`,
      [input.orderId, input.partnerId, input.conversationId, input.externalThreadId]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[fetchPartnerOrderForThreadFromPg]', e)
    return null
  }
}

/** Đơn gần nhất đang chờ cọc — khi khách gửi ảnh biên lai trong chat (không cần bấm nút riêng). */
export type WidgetOrderListRow = PartnerOrderRow & {
  partner_display_name: string
  partner_slug: string
}

function mapWidgetOrderListRow(r: Record<string, unknown>): WidgetOrderListRow {
  return {
    ...mapOrderRow(r),
    partner_display_name: String(r.partner_display_name ?? ''),
    partner_slug: String(r.partner_slug ?? ''),
  }
}

/** Đơn widget của user đã liên kết (cùng nguồn «Tin nhắn của tôi»). */
export async function fetchWidgetOrdersForLinkedUserFromPg(
  linkedUserId: string,
  limit = 120
): Promise<WidgetOrderListRow[] | null> {
  if (!isPgConfigured()) return null
  const uid = String(linkedUserId ?? '').trim()
  if (!uid) return null
  const lim = Math.max(1, Math.min(300, Math.floor(limit) || 120))
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select o.id::text, o.partner_id::text, o.conversation_id::text, o.external_thread_id, o.status,
              o.customer_name, o.customer_email, o.customer_phone, o.shipping_address,
              o.variant_color, o.variant_size, o.variant_image_urls, o.quantity, o.note,
              o.product_inventory_id::text, o.product_name, o.product_image_url, o.product_url,
              o.unit_price, o.subtotal_amount,
              o.loyalty_tier_code, o.loyalty_tier_name, o.loyalty_discount_percent, o.loyalty_discount_amount,
              o.birthday_discount_percent, o.birthday_discount_amount, o.total_discount_percent, o.total_discount_amount,
              o.amount_after_discount, o.deposit_percent, o.required_amount, o.paid_amount,
              o.currency, o.payment_reference, o.payment_qr_url, o.verified_note, o.shipping_status,
              o.created_at, o.updated_at, o.verified_at, o.locked_at, o.google_sheet_row, o.google_sheet_row_count,
              o.promo_id::text, o.promo_code, o.promo_discount_amount,
              coalesce(o.payment_method, 'cod') as payment_method, coalesce(o.shipping_fee_amount, 0) as shipping_fee_amount,
              coalesce(o.refund_status, 'none') as refund_status, coalesce(o.refund_amount, 0) as refund_amount,
              coalesce(o.refund_note, '') as refund_note, o.refunded_at,
              coalesce(mp.display_name, '') as partner_display_name,
              coalesce(mp.slug, '') as partner_slug
       from public.messaging_partner_orders o
       inner join public.customer_care_conversations c on c.id = o.conversation_id
       inner join public.messaging_partners mp on mp.id = o.partner_id
       where c.channel = 'widget'
         and c.linked_user_id = $1::uuid
         and coalesce(mp.is_active, true) = true
         and nullif(trim(o.payment_reference), '') is not null
       order by o.created_at desc
       limit $2`,
      [uid, lim]
    )
    return rows.map(mapWidgetOrderListRow)
  } catch (e) {
    console.warn('[fetchWidgetOrdersForLinkedUserFromPg]', e)
    return null
  }
}

export async function fetchLatestAwaitingPaymentOrderForPartnerThreadFromPg(
  partnerId: string,
  externalThreadId: string
): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const pid = String(partnerId ?? '').trim()
  const tid = String(externalThreadId ?? '').trim()
  if (!pid || !tid) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `${ORDER_ROW_SELECT}
       where partner_id = $1::uuid
         and external_thread_id = $2
         and status = 'awaiting_payment'
         and nullif(trim(payment_reference), '') is not null
         and required_amount > 0
         and locked_at is null
       order by updated_at desc
       limit 1`,
      [pid, tid]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[fetchLatestAwaitingPaymentOrderForPartnerThreadFromPg]', e)
    return null
  }
}

export async function fetchPartnerOrderByPaymentReferenceFromPg(
  partnerId: string,
  paymentReferenceUpper: string
): Promise<
  | {
      id: string
      conversation_id: string
      payment_reference: string
      required_amount: number
      expected_account_number: string
      sepay_webhook_token: string
      sepay_secret_key: string
    }
  | null
> {
  if (!isPgConfigured()) return null
  const keys = paymentReferenceLookupKeys(paymentReferenceUpper)
  if (keys.length === 0) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `select o.id::text, o.conversation_id::text, o.payment_reference, o.required_amount,
              coalesce(ps.account_number, '') as expected_account_number,
              coalesce(ps.sepay_webhook_token, '') as sepay_webhook_token,
              coalesce(ps.sepay_secret_key, '') as sepay_secret_key
       from public.messaging_partner_orders o
       left join public.messaging_partner_payment_settings ps on ps.partner_id = o.partner_id
       where o.partner_id = $1::uuid
         and upper(trim(o.payment_reference)) = any($2::text[])
       order by o.created_at desc
       limit 1`,
      [partnerId, keys]
    )
    if (!row) return null
    return {
      id: String(row.id),
      conversation_id: String(row.conversation_id),
      payment_reference: String(row.payment_reference ?? ''),
      required_amount: num(row.required_amount, 0),
      expected_account_number: String(row.expected_account_number ?? ''),
      sepay_webhook_token: openStoredSecret(String(row.sepay_webhook_token ?? ''), 'sepay-shop-token'),
      sepay_secret_key: openStoredSecret(String(row.sepay_secret_key ?? ''), 'sepay-shop-hmac'),
    }
  } catch (e) {
    rethrowVaultError(e)
    console.warn('[fetchPartnerOrderByPaymentReferenceFromPg]', e)
    return null
  }
}

export async function insertPartnerPaymentProofFromPg(input: {
  orderId: string
  imageStoragePath: string
  imageUrl: string
  ocrText: string
  ocrReceiverAccount: string
  ocrAmount: number | null
  ocrTransactionRef: string
  verificationStatus: 'pending' | 'verified' | 'failed' | 'manual_review'
  verificationReason: string
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    await pgQuery(
      `insert into public.messaging_partner_payment_proofs (
         order_id, image_storage_path, image_url, ocr_text, ocr_receiver_account,
         ocr_amount, ocr_transaction_ref, verification_status, verification_reason, created_at
       ) values (
         $1::uuid, $2, $3, $4, $5,
         $6::numeric, $7, $8, $9, now()
       )`,
      [
        input.orderId,
        input.imageStoragePath,
        input.imageUrl,
        input.ocrText,
        input.ocrReceiverAccount,
        input.ocrAmount,
        input.ocrTransactionRef,
        input.verificationStatus,
        input.verificationReason,
      ]
    )
    return true
  } catch (e) {
    console.warn('[insertPartnerPaymentProofFromPg]', e)
    return false
  }
}

export async function patchPartnerOrderDepositExceptionFromPg(input: {
  orderId: string
  depositException: boolean
  note?: string
}): Promise<void> {
  if (!isPgConfigured()) return
  try {
    await pgQuery(
      `update public.messaging_partner_orders
       set deposit_exception = $2,
           deposit_exception_note = case when $2 then $3 else '' end,
           updated_at = now()
       where id = $1::uuid`,
      [input.orderId, input.depositException, String(input.note || '').slice(0, 500)]
    )
  } catch (e) {
    const err = e as { code?: string }
    if (err.code !== '42P01' && err.code !== '42703') console.warn('[patchPartnerOrderDepositExceptionFromPg]', e)
  }
}

export async function updatePartnerOrderPaymentVerificationFromPg(input: {
  orderId: string
  status: PartnerOrderRow['status']
  paidAmount: number
  verifiedNote: string
  enforceOptimizedTransition?: boolean
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    const row = await pgQueryOne<{ id: string }>(
      `update public.messaging_partner_orders o
       set status = $2,
           paid_amount = $3::numeric,
           verified_note = $4,
           verified_at = case when $2 in ('paid_verified', 'pending_manual_review') then now() else verified_at end,
           locked_at = case when $2 = 'paid_verified' then coalesce(locked_at, now()) else locked_at end,
           updated_at = now()
       where o.id = $1::uuid
         ${input.enforceOptimizedTransition !== false ? `and ${partnerOrderPaymentTransitionSql('$2')}` : ''}
       returning o.id::text as id`,
      [input.orderId, input.status, Math.max(0, input.paidAmount || 0), input.verifiedNote]
    )
    if (row?.id && input.status === 'paid_verified') {
      await applyPartnerDepositOfferFromPg(row.id, DEPOSIT_OFFER_BANK_GRACE_MINUTES)
    }
    return Boolean(row?.id)
  } catch (e) {
    console.warn('[updatePartnerOrderPaymentVerificationFromPg]', e)
    return false
  }
}

export type PartnerOrderAdminRow = PartnerOrderRow & {
  partner_display_name: string
  order_item_count: number
  order_items_summary: string
  latest_proof_image_url: string | null
  latest_proof_status: 'pending' | 'verified' | 'failed' | 'manual_review' | null
  latest_proof_reason: string | null
  has_customer_review?: boolean
  shipment_active_step?: string | null
  sibling_order_codes?: string
  vn_sla_badge?: 'overdue_4h' | 'overdue_24h' | null
}

/** Tổng hợp đơn chat (cùng bộ lọc workspace + trạng thái với danh sách; không giới hạn 200 dòng). */
export type PartnerOrderOwnerStats = {
  orderCount: number
  countAwaitingPayment: number
  countPaymentChecking: number
  countPaidVerified: number
  countPendingManual: number
  countCancelled: number
  sumSubtotalVnd: number
  sumRequiredVnd: number
  sumPaidVnd: number
  /** Đơn chưa hủy: max(0, subtotal − paid) */
  sumOutstandingVnd: number
}

export async function fetchPartnerOrderStatsForOwnerFromPg(input: {
  ownerUserId: string
  partnerId?: string | null
  status?: string | null
  /** Lọc theo ngày tạo đơn (Asia/Ho_Chi_Minh), định dạng YYYY-MM-DD */
  createdFrom?: string | null
  createdTo?: string | null
}): Promise<PartnerOrderOwnerStats | null> {
  if (!isPgConfigured()) return null
  const status = String(input.status ?? '').trim()
  const partnerId = String(input.partnerId ?? '').trim()
  const dateFrom = parseOrderDateFilterParam(input.createdFrom)
  const dateTo = parseOrderDateFilterParam(input.createdTo)
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `select count(*)::int as order_count,
              count(*) filter (where o.status = 'awaiting_payment')::int as c_awaiting,
              count(*) filter (where o.status = 'payment_checking')::int as c_checking,
              count(*) filter (where o.status = 'paid_verified')::int as c_paid,
              count(*) filter (where o.status = 'pending_manual_review')::int as c_manual,
              count(*) filter (where o.status = 'cancelled')::int as c_cancelled,
              coalesce(sum(o.subtotal_amount), 0)::double precision as sum_subtotal,
              coalesce(sum(o.required_amount), 0)::double precision as sum_required,
              coalesce(sum(o.paid_amount), 0)::double precision as sum_paid,
              coalesce(sum(
                case
                  when o.status = 'cancelled' then 0::numeric
                  else greatest(
                    0::numeric,
                    coalesce(nullif(o.amount_after_discount, 0), o.subtotal_amount, 0) - coalesce(o.paid_amount, 0)
                  )
                end
              ), 0)::double precision as sum_outstanding
       from public.messaging_partner_orders o
       join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
       where ($2::uuid is null or o.partner_id = $2::uuid)
         and nullif(trim(o.payment_reference), '') is not null
         and ($3 = '' or o.status = $3)
         and ($4::date is null or (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date >= $4::date)
         and ($5::date is null or (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date <= $5::date)`,
      [input.ownerUserId, partnerId || null, status, dateFrom, dateTo]
    )
    if (!row) {
      return {
        orderCount: 0,
        countAwaitingPayment: 0,
        countPaymentChecking: 0,
        countPaidVerified: 0,
        countPendingManual: 0,
        countCancelled: 0,
        sumSubtotalVnd: 0,
        sumRequiredVnd: 0,
        sumPaidVnd: 0,
        sumOutstandingVnd: 0,
      }
    }
    const rnd = (k: string) => Math.round(Number(row[k]) || 0)
    const rni = (k: string) => Math.max(0, Math.floor(Number(row[k]) || 0))
    return {
      orderCount: rni('order_count'),
      countAwaitingPayment: rni('c_awaiting'),
      countPaymentChecking: rni('c_checking'),
      countPaidVerified: rni('c_paid'),
      countPendingManual: rni('c_manual'),
      countCancelled: rni('c_cancelled'),
      sumSubtotalVnd: rnd('sum_subtotal'),
      sumRequiredVnd: rnd('sum_required'),
      sumPaidVnd: rnd('sum_paid'),
      sumOutstandingVnd: rnd('sum_outstanding'),
    }
  } catch (e) {
    console.error('[fetchPartnerOrderStatsForOwnerFromPg]', e)
    return null
  }
}

/** Ngày tạo đơn theo giờ VN; chỉ chấp nhận `YYYY-MM-DD`. */
function parseOrderDateFilterParam(v: string | null | undefined): string | null {
  const s = String(v ?? '').trim()
  if (!s) return null
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null
}

function mapOrderAdminRow(r: Record<string, unknown>): PartnerOrderAdminRow {
  return {
    ...mapOrderRow(r),
    partner_display_name: String(r.partner_display_name ?? ''),
    order_item_count: Math.max(1, Math.floor(num(r.order_item_count, 1))),
    order_items_summary: String(r.order_items_summary ?? ''),
    latest_proof_image_url: r.latest_proof_image_url ? String(r.latest_proof_image_url) : null,
    latest_proof_status: r.latest_proof_status ? (String(r.latest_proof_status) as PartnerOrderAdminRow['latest_proof_status']) : null,
    latest_proof_reason: r.latest_proof_reason ? String(r.latest_proof_reason) : null,
    has_customer_review: Boolean(r.has_customer_review),
    shipment_active_step: r.shipment_active_step ? String(r.shipment_active_step) : null,
    sibling_order_codes: String(r.sibling_order_codes ?? ''),
    vn_sla_badge: vietnamSlaBadge({
      fulfillmentSource: String(r.fulfillment_source ?? 'vietnam'),
      activeStep: r.shipment_active_step ? String(r.shipment_active_step) : null,
      startedAt: (r.verified_at || r.created_at) as string | null,
    }),
  }
}

export async function fetchPartnerOrdersForOwnerFromPg(input: {
  ownerUserId: string
  partnerId?: string | null
  status?: string | null
  createdFrom?: string | null
  createdTo?: string | null
  limit?: number
}): Promise<PartnerOrderAdminRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(20, Math.min(300, Math.floor(Number(input.limit) || 120)))
  const status = String(input.status ?? '').trim()
  const partnerId = String(input.partnerId ?? '').trim()
  const dateFrom = parseOrderDateFilterParam(input.createdFrom)
  const dateTo = parseOrderDateFilterParam(input.createdTo)
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select o.id::text, o.partner_id::text, o.conversation_id::text, o.external_thread_id, o.status,
              o.customer_name, o.customer_email, o.customer_phone, o.shipping_address,
              o.variant_color, o.variant_size, o.variant_image_urls, o.quantity, o.note,
              o.product_inventory_id::text, o.product_name, o.product_image_url, o.product_url,
              o.unit_price, o.subtotal_amount,
              o.loyalty_tier_code, o.loyalty_tier_name, o.loyalty_discount_percent, o.loyalty_discount_amount,
              o.birthday_discount_percent, o.birthday_discount_amount, o.total_discount_percent, o.total_discount_amount,
              o.amount_after_discount, o.deposit_percent, o.required_amount, o.paid_amount,
              o.currency, o.payment_reference, o.payment_qr_url, o.verified_note, o.shipping_status,
              o.created_at, o.updated_at, o.verified_at, o.locked_at, o.google_sheet_row, o.google_sheet_row_count,
              o.promo_id::text, o.promo_code, o.promo_discount_amount,
              coalesce(o.payment_method, 'cod') as payment_method, coalesce(o.shipping_fee_amount, 0) as shipping_fee_amount,
              coalesce(o.refund_status, 'none') as refund_status, coalesce(o.refund_amount, 0) as refund_amount,
              coalesce(o.refund_note, '') as refund_note, o.refunded_at,
              coalesce(mp.display_name, '') as partner_display_name,
              coalesce(ls.order_item_count, 1) as order_item_count,
              coalesce(ls.order_items_summary, '') as order_items_summary,
              lp.image_url as latest_proof_image_url,
              lp.verification_status as latest_proof_status,
              lp.verification_reason as latest_proof_reason
       from public.messaging_partner_orders o
       join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
       left join lateral (
         select count(*)::int as order_item_count,
                string_agg(
                  concat(l.product_name, ' x', l.quantity,
                         case when nullif(trim(l.variant_color), '') is not null then concat(' - ', l.variant_color) else '' end,
                         case when nullif(trim(l.variant_size), '') is not null then concat(' - size ', l.variant_size) else '' end),
                  E'\n' order by l.sort_order asc, l.created_at asc, l.id asc
                ) as order_items_summary
         from public.messaging_partner_order_lines l
         where l.order_id = o.id
       ) ls on true
       left join lateral (
         select image_url, verification_status, verification_reason
         from public.messaging_partner_payment_proofs p
         where p.order_id = o.id
         order by p.created_at desc
         limit 1
       ) lp on true
       where ($2::uuid is null or o.partner_id = $2::uuid)
         and nullif(trim(o.payment_reference), '') is not null
         and ($3 = '' or o.status = $3)
         and ($4::date is null or (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date >= $4::date)
         and ($5::date is null or (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date <= $5::date)
       order by o.created_at desc
       limit $6`,
      [input.ownerUserId, partnerId || null, status, dateFrom, dateTo, lim]
    )
    return rows.map(mapOrderAdminRow)
  } catch (e) {
    console.error('[fetchPartnerOrdersForOwnerFromPg]', e)
    return null
  }
}

const ORDER_TOTAL_EXPR = `coalesce(nullif(o.amount_after_discount, 0), o.subtotal_amount, 0)`

function escapeIlikeQuery(q: string): string {
  return q.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')
}

function adminOrderSearchNeedle(q: string): string {
  const t = String(q || '').trim()
  if (/^SEVQR\s*/i.test(t)) {
    const core = coreShopOrderCode(t)
    return core || t
  }
  return t
}

export type PartnerOrderAdminTabCounts = {
  totalOrders: number
  waitingDepositOrders: number
  depositOverdueOrders: number
  waitingShipOrders: number
  shippingOrders: number
  deliveredOrders: number
  completedOrders: number
  returnedOrders: number
  cancelledOrders: number
}

export type PartnerOrderAdminRevenueReport = {
  periodLabel: string
  dateFrom: string | null
  dateTo: string | null
  totalRevenue: number
  totalOrders: number
  waitingDepositOrders: number
  shippingOrders: number
  depositedOrders: number
  depositedRevenue: number
  depositedAmount: number
  cancelledOrders: number
  returnedOrders: number
  depositPercentStats: PartnerOrderDepositPercentStat[]
}

export type PartnerOrderAdminPage = {
  rows: PartnerOrderAdminRow[]
  filteredTotal: number
}

export async function fetchPartnerOrderAdminTabCountsFromPg(input: {
  ownerUserId: string
  partnerId?: string | null
  q?: string | null
  paymentFilter?: PartnerAdminPaymentFilter | null
}): Promise<PartnerOrderAdminTabCounts | null> {
  if (!isPgConfigured()) return null
  const partnerId = String(input.partnerId ?? '').trim()
  const q = String(input.q ?? '').trim()
  const paySql = partnerAdminPaymentFilterSql((input.paymentFilter || '') as PartnerAdminPaymentFilter)
  const searchSql = q
    ? `and (
         coalesce(o.payment_reference, '') ilike $3 escape '\\'
         or coalesce(o.customer_name, '') ilike $3 escape '\\'
         or coalesce(o.customer_phone, '') ilike $3 escape '\\'
         or coalesce(o.product_name, '') ilike $3 escape '\\'
         or o.id::text ilike $3 escape '\\'
       )`
    : ''
  const like = q ? `%${escapeIlikeQuery(adminOrderSearchNeedle(q))}%` : null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `select
          count(*)::int as total_orders,
          count(*) filter (where ${partnerAdminLifecycleSql('waiting_deposit')})::int as waiting_deposit,
          count(*) filter (where ${partnerAdminLifecycleSql('deposit_overdue')})::int as deposit_overdue,
          count(*) filter (where ${partnerAdminLifecycleSql('waiting_ship')})::int as waiting_ship,
          count(*) filter (where ${partnerAdminLifecycleSql('shipping')})::int as shipping,
          count(*) filter (where ${partnerAdminLifecycleSql('delivered')})::int as delivered,
          count(*) filter (where ${partnerAdminLifecycleSql('completed')})::int as completed,
          count(*) filter (where ${partnerAdminLifecycleSql('returned')})::int as returned,
          count(*) filter (where ${partnerAdminLifecycleSql('cancelled')})::int as cancelled
       from public.messaging_partner_orders o
       join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
       where ($2::uuid is null or o.partner_id = $2::uuid)
         and nullif(trim(o.payment_reference), '') is not null
         and ${paySql}
         ${searchSql}`,
      q ? [input.ownerUserId, partnerId || null, like] : [input.ownerUserId, partnerId || null]
    )
    const n = (k: string) => Math.max(0, Math.floor(Number(row?.[k]) || 0))
    return {
      totalOrders: n('total_orders'),
      waitingDepositOrders: n('waiting_deposit'),
      depositOverdueOrders: n('deposit_overdue'),
      waitingShipOrders: n('waiting_ship'),
      shippingOrders: n('shipping'),
      deliveredOrders: n('delivered'),
      completedOrders: n('completed'),
      returnedOrders: n('returned'),
      cancelledOrders: n('cancelled'),
    }
  } catch (e) {
    console.error('[fetchPartnerOrderAdminTabCountsFromPg]', e)
    return null
  }
}

export async function fetchPartnerOrderAdminRevenueFromPg(input: {
  ownerUserId: string
  partnerId?: string | null
  dateFrom: string
  dateTo: string
  periodLabel: string
}): Promise<PartnerOrderAdminRevenueReport | null> {
  if (!isPgConfigured()) return null
  const partnerId = String(input.partnerId ?? '').trim()
  const from = parseOrderDateFilterParam(input.dateFrom)
  const to = parseOrderDateFilterParam(input.dateTo)
  if (!from || !to) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `with scoped as (
         select
            o.id,
            o.status,
            o.shipping_status,
            o.refund_status,
            o.paid_amount,
            o.required_amount,
            o.deposit_percent,
            o.amount_after_discount,
            o.subtotal_amount,
            o.created_at,
            concat_ws('||',
              o.partner_id::text,
              coalesce(
                nullif(right(regexp_replace(coalesce(o.customer_phone, ''), '\\D', '', 'g'), 9), ''),
                nullif(lower(btrim(coalesce(o.customer_email, ''))), ''),
                nullif(regexp_replace(lower(btrim(coalesce(o.customer_name, ''))), '\\s+', ' ', 'g'), ''),
                o.id::text
              ),
              trunc(coalesce(${ORDER_TOTAL_EXPR}, 0))::bigint::text,
              trunc(coalesce(o.shipping_fee_amount, 0))::bigint::text,
              coalesce(nullif(cart.cart_key, ''), nullif(concat_ws(':',
                lower(btrim(coalesce(o.product_name, ''))),
                lower(btrim(coalesce(o.variant_color, ''))),
                lower(btrim(coalesce(o.variant_size, ''))),
                coalesce(o.quantity, 1)::text
              ), ''), o.id::text)
            ) as dup_key
         from public.messaging_partner_orders o
         join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
         left join lateral (
           select string_agg(piece, '|' order by piece) as cart_key
           from (
             select concat_ws(':',
               coalesce(
                 nullif(l.product_inventory_id::text, ''),
                 nullif(lower(btrim(coalesce(l.product_sku_snapshot, ''))), ''),
                 lower(btrim(coalesce(l.product_name, '')))
               ),
               lower(btrim(coalesce(l.variant_color, ''))),
               lower(btrim(coalesce(l.variant_size, ''))),
               coalesce(l.quantity, 1)::text
             ) as piece
             from public.messaging_partner_order_lines l
             where l.order_id = o.id
           ) pieces
         ) cart on true
         where ($2::uuid is null or o.partner_id = $2::uuid)
           and nullif(trim(o.payment_reference), '') is not null
           and (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date >= $3::date
           and (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date <= $4::date
       ),
       picked as (
         select * from (
           select s.*,
             row_number() over (
               partition by s.dup_key
               order by ${partnerAdminRevenueDuplicateOrderBySql('s')}
             ) as rn
           from scoped s
         ) ranked
         where rn = 1
       )
       select
          count(*)::int as total_orders,
          coalesce(sum(${ORDER_TOTAL_EXPR}), 0)::double precision as total_revenue,
          count(*) filter (where ${partnerAdminLifecycleSql('waiting_deposit')})::int as waiting_deposit,
          count(*) filter (where ${partnerAdminLifecycleSql('shipping')})::int as shipping,
          count(*) filter (where ${partnerAdminDepositedOrderSql()})::int as deposited_orders,
          coalesce(sum(${ORDER_TOTAL_EXPR}) filter (where ${partnerAdminDepositedOrderSql()}), 0)::double precision as deposited_revenue,
          coalesce(sum(coalesce(o.paid_amount, 0)) filter (where ${partnerAdminDepositedOrderSql()}), 0)::double precision as deposited_amount,
          count(*) filter (where ${partnerAdminLifecycleSql('cancelled')})::int as cancelled,
          count(*) filter (where ${partnerAdminLifecycleSql('returned')})::int as returned,
          ${partnerAdminDepositPercentStatsSelectSql()} as deposit_percent_stats
       from picked o`,
      [input.ownerUserId, partnerId || null, from, to]
    )
    const n = (k: string) => Math.max(0, Math.floor(Number(row?.[k]) || 0))
    return {
      periodLabel: input.periodLabel,
      dateFrom: from,
      dateTo: to,
      totalRevenue: Math.round(Number(row?.total_revenue) || 0),
      totalOrders: n('total_orders'),
      waitingDepositOrders: n('waiting_deposit'),
      shippingOrders: n('shipping'),
      depositedOrders: n('deposited_orders'),
      depositedRevenue: Math.round(Number(row?.deposited_revenue) || 0),
      depositedAmount: Math.round(Number(row?.deposited_amount) || 0),
      cancelledOrders: n('cancelled'),
      returnedOrders: n('returned'),
      depositPercentStats: parsePartnerOrderDepositPercentStats(row?.deposit_percent_stats),
    }
  } catch (e) {
    console.error('[fetchPartnerOrderAdminRevenueFromPg]', e)
    return null
  }
}

const ORDER_ADMIN_LIST_SELECT = `o.id::text, o.partner_id::text, o.conversation_id::text, o.external_thread_id, o.status,
              o.customer_name, o.customer_email, o.customer_phone, o.shipping_address,
              o.variant_color, o.variant_size, o.variant_image_urls, o.quantity, o.note,
              o.product_inventory_id::text, o.product_name, o.product_image_url, o.product_url,
              o.unit_price, o.subtotal_amount,
              o.loyalty_tier_code, o.loyalty_tier_name, o.loyalty_discount_percent, o.loyalty_discount_amount,
              o.birthday_discount_percent, o.birthday_discount_amount, o.total_discount_percent, o.total_discount_amount,
              o.amount_after_discount, o.deposit_percent, o.required_amount, o.paid_amount,
              o.currency, o.payment_reference, o.payment_qr_url, o.verified_note, o.shipping_status,
              o.created_at, o.updated_at, o.verified_at, o.locked_at, o.google_sheet_row, o.google_sheet_row_count,
              o.promo_id::text, o.promo_code, o.promo_discount_amount,
              coalesce(o.payment_method, 'cod') as payment_method, coalesce(o.shipping_fee_amount, 0) as shipping_fee_amount,
              coalesce(o.refund_status, 'none') as refund_status, coalesce(o.refund_amount, 0) as refund_amount,
              coalesce(o.refund_note, '') as refund_note, o.refunded_at,
              coalesce(mp.display_name, '') as partner_display_name,
              coalesce(ls.order_item_count, 1) as order_item_count,
              coalesce(ls.order_items_summary, '') as order_items_summary,
              lp.image_url as latest_proof_image_url,
              lp.verification_status as latest_proof_status,
              lp.verification_reason as latest_proof_reason,
              exists (
                select 1 from public.messaging_partner_product_reviews rv
                where rv.order_id = o.id and coalesce(rv.is_imported, false) = false and coalesce(rv.is_active, true) = true
              ) as has_customer_review,
              coalesce(o.fulfillment_source, 'vietnam') as fulfillment_source,
              coalesce(o.fulfillment_needs_review, false) as fulfillment_needs_review,
              o.source_platform,
              o.checkout_group_id::text,
              coalesce(o.split_index, 1) as split_index,
              coalesce(o.staff_consultation_contacted, false) as staff_consultation_contacted,
              coalesce(o.deposit_exception, false) as deposit_exception,
              coalesce(o.deposit_exception_note, '') as deposit_exception_note,
              o.stock_hold_expires_at,
              o.stock_hold_released_at,
              coalesce(o.deposit_hold_overdue, false) as deposit_hold_overdue,
              (
                select e.step_key
                from public.messaging_partner_order_shipment_events e
                where e.order_id = o.id and e.status = 'active'
                order by e.sort_order asc
                limit 1
              ) as shipment_active_step,
              (
                select string_agg(coalesce(nullif(trim(sib.payment_reference), ''), sib.id::text), ', ' order by sib.split_index)
                from public.messaging_partner_orders sib
                where sib.checkout_group_id is not null
                  and sib.checkout_group_id = o.checkout_group_id
                  and sib.id <> o.id
              ) as sibling_order_codes`

const ORDER_ADMIN_LIST_JOINS = `from public.messaging_partner_orders o
       join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
       left join lateral (
         select count(*)::int as order_item_count,
                string_agg(
                  concat(l.product_name, ' x', l.quantity,
                         case when nullif(trim(l.variant_color), '') is not null then concat(' - ', l.variant_color) else '' end,
                         case when nullif(trim(l.variant_size), '') is not null then concat(' - size ', l.variant_size) else '' end),
                  E'\\n' order by l.sort_order asc, l.created_at asc, l.id asc
                ) as order_items_summary
         from public.messaging_partner_order_lines l
         where l.order_id = o.id
       ) ls on true
       left join lateral (
         select image_url, verification_status, verification_reason
         from public.messaging_partner_payment_proofs p
         where p.order_id = o.id
         order by p.created_at desc
         limit 1
       ) lp on true`

export async function fetchPartnerOrdersAdminPageFromPg(input: {
  ownerUserId: string
  partnerId?: string | null
  q?: string | null
  lifecycleTab?: PartnerAdminLifecycleTab | null
  paymentFilter?: PartnerAdminPaymentFilter | null
  fulfillmentFilter?: PartnerAdminFulfillmentFilter | null
  skip?: number
  limit?: number
}): Promise<PartnerOrderAdminPage | null> {
  if (!isPgConfigured()) return null
  const partnerId = String(input.partnerId ?? '').trim()
  const q = String(input.q ?? '').trim()
  const tab = (input.lifecycleTab || 'all') as PartnerAdminLifecycleTab
  const pay = (input.paymentFilter || '') as PartnerAdminPaymentFilter
  const sourceFilter = (input.fulfillmentFilter || '') as PartnerAdminFulfillmentFilter
  const lim = Math.max(25, Math.min(100, Math.floor(Number(input.limit) || 100)))
  const skip = Math.max(0, Math.floor(Number(input.skip) || 0))
  const lifeSql = partnerAdminLifecycleSql(tab)
  const paySql = partnerAdminPaymentFilterSql(pay)
  const sourceSql = partnerAdminFulfillmentFilterSql(sourceFilter)
  const searchSql = q
    ? `and (
         coalesce(o.payment_reference, '') ilike $3 escape '\\'
         or coalesce(o.customer_name, '') ilike $3 escape '\\'
         or coalesce(o.customer_phone, '') ilike $3 escape '\\'
         or coalesce(o.product_name, '') ilike $3 escape '\\'
         or o.id::text ilike $3 escape '\\'
       )`
    : ''
  const like = q ? `%${escapeIlikeQuery(adminOrderSearchNeedle(q))}%` : null
  const countParams = q ? [input.ownerUserId, partnerId || null, like] : [input.ownerUserId, partnerId || null]
  const listParams = q
    ? [input.ownerUserId, partnerId || null, like, lim, skip]
    : [input.ownerUserId, partnerId || null, lim, skip]
  const limitIdx = q ? '$4' : '$3'
  const skipIdx = q ? '$5' : '$4'
  try {
    const countRow = await pgQueryOne<{ filtered_total: number }>(
      `select count(*)::int as filtered_total
       from public.messaging_partner_orders o
       join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
       where ($2::uuid is null or o.partner_id = $2::uuid)
         and nullif(trim(o.payment_reference), '') is not null
         and ${lifeSql}
         and ${paySql}
         and ${sourceSql}
         ${searchSql}`,
      countParams
    )
    const filteredTotal = Math.max(0, Math.floor(Number(countRow?.filtered_total) || 0))
    const rows = await pgQuery<Record<string, unknown>>(
      `select ${ORDER_ADMIN_LIST_SELECT}
       ${ORDER_ADMIN_LIST_JOINS}
       where ($2::uuid is null or o.partner_id = $2::uuid)
         and nullif(trim(o.payment_reference), '') is not null
         and ${lifeSql}
         and ${paySql}
         and ${sourceSql}
         ${searchSql}
       order by o.created_at desc
       limit ${limitIdx} offset ${skipIdx}`,
      listParams
    )
    return { rows: rows.map(mapOrderAdminRow), filteredTotal }
  } catch (e) {
    console.error('[fetchPartnerOrdersAdminPageFromPg]', e)
    return null
  }
}

export async function fetchPartnerOrderLinesForOwnerFromPg(input: {
  ownerUserId: string
  orderId: string
}): Promise<PartnerOrderLineRow[] | null> {
  if (!isPgConfigured()) return null
  const order = await fetchPartnerOrderForOwnerFromPg(input.ownerUserId, input.orderId)
  if (!order) return null
  return fetchPartnerOrderLinesFromPg(order.id)
}

const _exportMaxParsed = parseInt(process.env.MESSAGING_PARTNER_ORDERS_EXPORT_MAX || '50000', 10)
const EXPORT_ORDERS_MAX = Math.min(
  100_000,
  Math.max(1000, Number.isFinite(_exportMaxParsed) ? _exportMaxParsed : 50000)
)

/** Xuất Excel: cùng bộ lọc với danh sách đơn, giới hạn tối đa lớn (mặc định 50k). */
export async function fetchPartnerOrdersForOwnerExportFromPg(input: {
  ownerUserId: string
  partnerId?: string | null
  status?: string | null
  createdFrom?: string | null
  createdTo?: string | null
}): Promise<PartnerOrderAdminRow[] | null> {
  if (!isPgConfigured()) return null
  const status = String(input.status ?? '').trim()
  const partnerId = String(input.partnerId ?? '').trim()
  const dateFrom = parseOrderDateFilterParam(input.createdFrom)
  const dateTo = parseOrderDateFilterParam(input.createdTo)
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select o.id::text, o.partner_id::text, o.conversation_id::text, o.external_thread_id, o.status,
              o.customer_name, o.customer_email, o.customer_phone, o.shipping_address,
              o.variant_color, o.variant_size, o.variant_image_urls, o.quantity, o.note,
              o.product_inventory_id::text, o.product_name, o.product_image_url, o.product_url,
              o.unit_price, o.subtotal_amount,
              o.loyalty_tier_code, o.loyalty_tier_name, o.loyalty_discount_percent, o.loyalty_discount_amount,
              o.birthday_discount_percent, o.birthday_discount_amount, o.total_discount_percent, o.total_discount_amount,
              o.amount_after_discount, o.deposit_percent, o.required_amount, o.paid_amount,
              o.currency, o.payment_reference, o.payment_qr_url, o.verified_note, o.shipping_status,
              o.created_at, o.updated_at, o.verified_at, o.locked_at, o.google_sheet_row, o.google_sheet_row_count,
              o.promo_id::text, o.promo_code, o.promo_discount_amount,
              coalesce(o.payment_method, 'cod') as payment_method, coalesce(o.shipping_fee_amount, 0) as shipping_fee_amount,
              coalesce(o.refund_status, 'none') as refund_status, coalesce(o.refund_amount, 0) as refund_amount,
              coalesce(o.refund_note, '') as refund_note, o.refunded_at,
              coalesce(mp.display_name, '') as partner_display_name,
              coalesce(ls.order_item_count, 1) as order_item_count,
              coalesce(ls.order_items_summary, '') as order_items_summary,
              lp.image_url as latest_proof_image_url,
              lp.verification_status as latest_proof_status,
              lp.verification_reason as latest_proof_reason
       from public.messaging_partner_orders o
       join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
       left join lateral (
         select count(*)::int as order_item_count,
                string_agg(
                  concat(l.product_name, ' x', l.quantity,
                         case when nullif(trim(l.variant_color), '') is not null then concat(' - ', l.variant_color) else '' end,
                         case when nullif(trim(l.variant_size), '') is not null then concat(' - size ', l.variant_size) else '' end),
                  E'\n' order by l.sort_order asc, l.created_at asc, l.id asc
                ) as order_items_summary
         from public.messaging_partner_order_lines l
         where l.order_id = o.id
       ) ls on true
       left join lateral (
         select image_url, verification_status, verification_reason
         from public.messaging_partner_payment_proofs p
         where p.order_id = o.id
         order by p.created_at desc
         limit 1
       ) lp on true
       where ($2::uuid is null or o.partner_id = $2::uuid)
         and nullif(trim(o.payment_reference), '') is not null
         and ($3 = '' or o.status = $3)
         and ($4::date is null or (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date >= $4::date)
         and ($5::date is null or (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date <= $5::date)
       order by o.created_at desc
       limit $6`,
      [input.ownerUserId, partnerId || null, status, dateFrom, dateTo, EXPORT_ORDERS_MAX]
    )
    return rows.map(mapOrderAdminRow)
  } catch (e) {
    console.warn('[fetchPartnerOrdersForOwnerExportFromPg]', e)
    return null
  }
}

export async function updatePartnerOrderStatusForOwnerFromPg(input: {
  ownerUserId: string
  orderId: string
  status: 'paid_verified' | 'pending_manual_review' | 'cancelled' | 'awaiting_payment' | 'payment_checking'
  verifiedNote: string
  enforceOptimizedTransition?: boolean
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    const row = await pgQueryOne<{ id: string }>(
      `update public.messaging_partner_orders o
       set status = $3,
           verified_note = $4,
           verified_at = case when $3 in ('paid_verified', 'pending_manual_review') then now() else o.verified_at end,
           locked_at = case when $3 = 'paid_verified' then coalesce(o.locked_at, now()) else o.locked_at end,
           updated_at = now()
       from public.messaging_partners mp
       where o.id = $1::uuid
         and mp.id = o.partner_id
         and ${sqlPartnerMpActorHasPerm(2, 'orders')}
         ${input.enforceOptimizedTransition !== false ? `and ${partnerOrderPaymentTransitionSql()}` : ''}
       returning o.id::text as id`,
      [input.orderId, input.ownerUserId, input.status, input.verifiedNote]
    )
    if (row?.id && input.status === 'paid_verified') {
      await applyPartnerDepositOfferFromPg(row.id, DEPOSIT_OFFER_OWNER_GRACE_MINUTES)
    }
    return Boolean(row?.id)
  } catch (e) {
    console.warn('[updatePartnerOrderStatusForOwnerFromPg]', e)
    return false
  }
}

/** Chủ shop xác nhận cọc thủ công: ghi `paid_amount` đúng số đã nhận (không vượt tổng đơn). */
export async function confirmPartnerOrderDepositForOwnerFromPg(input: {
  ownerUserId: string
  orderId: string
  verifiedNote: string
  paidAmount: number
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const note = input.verifiedNote.trim().slice(0, 1000)
  const paidAmount = Math.round(Number(input.paidAmount) || 0)
  if (!Number.isFinite(paidAmount) || paidAmount <= 0) return false
  try {
    const row = await pgQueryOne<{ id: string }>(
      `update public.messaging_partner_orders o
       set status = 'paid_verified',
           paid_amount = least((${ORDER_TOTAL_EXPR})::numeric, $4::numeric),
           verified_note = $3,
           verified_at = now(),
           locked_at = coalesce(o.locked_at, now()),
           updated_at = now()
       from public.messaging_partners mp
       where o.id = $1::uuid
         and mp.id = o.partner_id
         and o.status in ('awaiting_payment', 'payment_checking', 'pending_manual_review')
         and coalesce(o.shipping_status, 'pending') not in ('cancelled', 'returned')
         and ${ORDER_TOTAL_EXPR} > 0
         and $4::numeric > 0
         and ${sqlPartnerMpActorHasPerm(2, 'orders')}
       returning o.id::text as id`,
      [input.orderId, input.ownerUserId, note, paidAmount]
    )
    if (row) await applyPartnerDepositOfferFromPg(row.id, DEPOSIT_OFFER_OWNER_GRACE_MINUTES)
    return row !== null
  } catch (e) {
    console.warn('[confirmPartnerOrderDepositForOwnerFromPg]', e)
    return false
  }
}

/** W1.7 — chủ shop đánh dấu hoàn tiền thủ công (không tích hợp cổng thanh toán thật nào tự động hoàn). */
export async function updatePartnerOrderRefundForOwnerFromPg(input: {
  ownerUserId: string
  orderId: string
  refundStatus: 'none' | 'requested' | 'refunded'
  refundAmount: number
  refundNote: string
}): Promise<PartnerOrderAdminRow | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `update public.messaging_partner_orders o
       set refund_status = $3,
           refund_amount = $4::numeric,
           refund_note = $5,
           refunded_at = case when $3 = 'refunded' then now() else o.refunded_at end,
           updated_at = now()
       from public.messaging_partners mp
       where o.id = $1::uuid
         and mp.id = o.partner_id
         and ${sqlPartnerMpActorHasPerm(2, 'orders')}
         and (
           $3::text = coalesce(o.refund_status, 'none')
           or (coalesce(o.refund_status, 'none') = 'none' and $3::text in ('requested', 'refunded'))
           or (coalesce(o.refund_status, 'none') = 'requested' and $3::text = 'refunded')
         )
         and ($3::text <> 'refunded' or (
           coalesce(o.paid_amount, 0) > 0
           and $4::numeric >= 0
           and $4::numeric <= coalesce(o.paid_amount, 0)
         ))
       returning o.id::text, o.partner_id::text, o.conversation_id::text, o.external_thread_id, o.status,
                 o.customer_name, o.customer_email, o.customer_phone, o.shipping_address,
                 o.variant_color, o.variant_size, o.variant_image_urls, o.quantity, o.note,
                 o.product_inventory_id::text, o.product_name, o.product_image_url, o.product_url,
                 o.unit_price, o.subtotal_amount,
                 o.loyalty_tier_code, o.loyalty_tier_name, o.loyalty_discount_percent, o.loyalty_discount_amount,
                 o.birthday_discount_percent, o.birthday_discount_amount, o.total_discount_percent, o.total_discount_amount,
                 o.amount_after_discount, o.deposit_percent, o.required_amount, o.paid_amount,
                 o.currency, o.payment_reference, o.payment_qr_url, o.verified_note, o.shipping_status,
                 o.created_at, o.updated_at, o.verified_at, o.locked_at, o.google_sheet_row, o.google_sheet_row_count,
                 o.promo_id::text, o.promo_code, o.promo_discount_amount,
                 o.payment_method, o.shipping_fee_amount, o.refund_status, o.refund_amount, o.refund_note, o.refunded_at`,
      [
        input.orderId,
        input.ownerUserId,
        input.refundStatus,
        Math.max(0, Math.round(num(input.refundAmount, 0))),
        input.refundNote.trim().slice(0, 1000),
      ]
    )
    if (!row) return null
    return {
      ...mapOrderRow(row),
      partner_display_name: '',
      order_item_count: 1,
      order_items_summary: '',
      latest_proof_image_url: null,
      latest_proof_status: null,
      latest_proof_reason: null,
    }
  } catch (e) {
    console.warn('[updatePartnerOrderRefundForOwnerFromPg]', e)
    return null
  }
}

export async function updatePartnerOrderShippingStatusForOwnerFromPg(input: {
  ownerUserId: string
  orderId: string
  shippingStatus: PartnerOrderRow['shipping_status']
  note: string
  enforceOptimizedTransition?: boolean
}): Promise<PartnerOrderAdminRow | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `update public.messaging_partner_orders o
       set shipping_status = $3,
           delivered_at = case
             when $3 = 'delivered' then coalesce(o.delivered_at, now())
             else o.delivered_at
           end,
           verified_note = case when trim($4) <> '' then $4 else o.verified_note end,
           updated_at = now()
       from public.messaging_partners mp
       where o.id = $1::uuid
         and mp.id = o.partner_id
         and ${sqlPartnerMpActorHasPerm(2, 'orders')}
         ${input.enforceOptimizedTransition !== false ? `and ${partnerOrderShippingTransitionSql()}` : ''}
       returning o.id::text, o.partner_id::text, o.conversation_id::text, o.external_thread_id, o.status,
                 o.customer_name, o.customer_email, o.customer_phone, o.shipping_address,
                 o.variant_color, o.variant_size, o.variant_image_urls, o.quantity, o.note,
                 o.product_inventory_id::text, o.product_name, o.product_image_url, o.product_url,
                 o.unit_price, o.subtotal_amount,
                 o.loyalty_tier_code, o.loyalty_tier_name, o.loyalty_discount_percent, o.loyalty_discount_amount,
                 o.birthday_discount_percent, o.birthday_discount_amount, o.total_discount_percent, o.total_discount_amount,
                 o.amount_after_discount, o.deposit_percent, o.required_amount, o.paid_amount,
                 o.currency, o.payment_reference, o.payment_qr_url, o.verified_note, o.shipping_status,
                 o.created_at, o.updated_at, o.verified_at, o.locked_at, o.google_sheet_row, o.google_sheet_row_count,
                 o.promo_id::text, o.promo_code, o.promo_discount_amount,
                 coalesce(o.payment_method, 'cod') as payment_method, coalesce(o.shipping_fee_amount, 0) as shipping_fee_amount,
                 coalesce(o.refund_status, 'none') as refund_status, coalesce(o.refund_amount, 0) as refund_amount,
                 coalesce(o.refund_note, '') as refund_note, o.refunded_at`,
      [input.orderId, input.ownerUserId, input.shippingStatus, input.note]
    )
    if (!row) return null
    return {
      ...mapOrderRow(row),
      partner_display_name: '',
      order_item_count: 1,
      order_items_summary: '',
      latest_proof_image_url: null,
      latest_proof_status: null,
      latest_proof_reason: null,
    }
  } catch (e) {
    console.warn('[updatePartnerOrderShippingStatusForOwnerFromPg]', e)
    return null
  }
}

export type PartnerOrderEventRow = {
  id: string
  order_id: string
  event_type: string
  title: string
  detail: string
  source: string
  created_by: string
  created_at: string
}

export async function insertPartnerOrderEventFromPg(input: {
  orderId: string
  eventType: string
  title: string
  detail: string
  source?: string
  createdBy?: string
  metadata?: Record<string, unknown>
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  try {
    await pgQuery(
      `insert into public.messaging_partner_order_events (
         order_id, event_type, title, detail, source, created_by, metadata, created_at
       ) values (
         $1::uuid, $2, $3, $4, $5, $6, coalesce($7::jsonb, '{}'::jsonb), now()
       )`,
      [
        input.orderId,
        input.eventType.trim().slice(0, 60),
        input.title.trim().slice(0, 180),
        input.detail.trim().slice(0, 2000),
        (input.source ?? 'system').trim().slice(0, 40),
        (input.createdBy ?? '').trim().slice(0, 120),
        input.metadata ?? {},
      ]
    )
    return true
  } catch (e) {
    console.warn('[insertPartnerOrderEventFromPg]', e)
    return false
  }
}

export async function fetchPartnerOrderEventsForOwnerFromPg(input: {
  ownerUserId: string
  orderId: string
  limit?: number
}): Promise<PartnerOrderEventRow[] | null> {
  if (!isPgConfigured()) return null
  const lim = Math.max(10, Math.min(200, Math.floor(Number(input.limit) || 80)))
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select e.id::text, e.order_id::text, e.event_type, e.title, e.detail, e.source, e.created_by, e.created_at
       from public.messaging_partner_order_events e
       join public.messaging_partner_orders o on o.id = e.order_id
       join public.messaging_partners mp on mp.id = o.partner_id and ${sqlPartnerMpActorHasPerm(1, 'orders')}
       where e.order_id = $2::uuid
       order by e.created_at desc
       limit $3`,
      [input.ownerUserId, input.orderId, lim]
    )
    return rows.map((r) => ({
      id: String(r.id),
      order_id: String(r.order_id),
      event_type: String(r.event_type ?? ''),
      title: String(r.title ?? ''),
      detail: String(r.detail ?? ''),
      source: String(r.source ?? ''),
      created_by: String(r.created_by ?? ''),
      created_at: String(r.created_at ?? ''),
    }))
  } catch (e) {
    console.warn('[fetchPartnerOrderEventsForOwnerFromPg]', e)
    return null
  }
}

/** Lịch sử đơn — khách đã liên kết tài khoản (cùng nguồn «Đơn hàng của tôi»). */
export async function fetchPartnerOrderEventsForLinkedUserFromPg(input: {
  linkedUserId: string
  orderId: string
  limit?: number
}): Promise<PartnerOrderEventRow[] | null> {
  if (!isPgConfigured()) return null
  const uid = String(input.linkedUserId ?? '').trim()
  const oid = String(input.orderId ?? '').trim()
  if (!uid || !oid) return null
  const lim = Math.max(10, Math.min(200, Math.floor(Number(input.limit) || 80)))
  try {
    const rows = await pgQuery<Record<string, unknown>>(
      `select e.id::text, e.order_id::text, e.event_type, e.title, e.detail, e.source, e.created_by, e.created_at
       from public.messaging_partner_order_events e
       join public.messaging_partner_orders o on o.id = e.order_id
       join public.customer_care_conversations c on c.id = o.conversation_id
       join public.messaging_partners mp on mp.id = o.partner_id
       where c.channel = 'widget'
         and c.linked_user_id = $1::uuid
         and e.order_id = $2::uuid
         and coalesce(mp.is_active, true) = true
       order by e.created_at desc
       limit $3`,
      [uid, oid, lim]
    )
    return rows.map((r) => ({
      id: String(r.id),
      order_id: String(r.order_id),
      event_type: String(r.event_type ?? ''),
      title: String(r.title ?? ''),
      detail: String(r.detail ?? ''),
      source: String(r.source ?? ''),
      created_by: String(r.created_by ?? ''),
      created_at: String(r.created_at ?? ''),
    }))
  } catch (e) {
    console.warn('[fetchPartnerOrderEventsForLinkedUserFromPg]', e)
    return null
  }
}

const GUEST_ORDER_RETURNING = `id::text, partner_id::text, conversation_id::text, external_thread_id, status,
                 customer_name, customer_email, customer_phone, shipping_address,
                 variant_color, variant_size, variant_image_urls, quantity, note,
                 product_inventory_id::text, product_name, product_image_url, product_url,
                 unit_price, subtotal_amount,
                 loyalty_tier_code, loyalty_tier_name, loyalty_discount_percent, loyalty_discount_amount,
                 birthday_discount_percent, birthday_discount_amount, total_discount_percent, total_discount_amount,
                 amount_after_discount, deposit_percent, required_amount, paid_amount,
                 currency, payment_reference, payment_qr_url, verified_note, shipping_status,
                 created_at, updated_at, verified_at, locked_at, google_sheet_row, google_sheet_row_count,
                 promo_id::text, promo_code, promo_discount_amount,
                 coalesce(payment_method, 'cod') as payment_method, coalesce(shipping_fee_amount, 0) as shipping_fee_amount,
                 coalesce(refund_status, 'none') as refund_status, coalesce(refund_amount, 0) as refund_amount,
                 coalesce(refund_note, '') as refund_note, refunded_at,
                 coalesce(fulfillment_source, 'vietnam') as fulfillment_source,
                 coalesce(fulfillment_needs_review, false) as fulfillment_needs_review,
                 source_platform, checkout_group_id::text,
                 coalesce(split_index, 1) as split_index,
                 coalesce(staff_consultation_contacted, false) as staff_consultation_contacted,
                 coalesce(deposit_exception, false) as deposit_exception,
                 coalesce(deposit_exception_note, '') as deposit_exception_note,
                 stock_hold_expires_at, stock_hold_released_at,
                 coalesce(deposit_hold_overdue, false) as deposit_hold_overdue,
                 coalesce(tracking_number, '') as tracking_number,
                 coalesce(shipping_provider, '') as shipping_provider`

/** Khách huỷ đơn chưa thanh toán / chưa giao — chỉ đúng conversation của khách. */
export async function cancelPartnerOrderForConversationFromPg(input: {
  partnerId: string
  conversationId: string
  orderId: string
  reason: string
}): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  const reason = input.reason.trim().slice(0, 500)
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `update public.messaging_partner_orders o
       set status = 'cancelled',
           verified_note = case when $4 <> '' then $4 else verified_note end,
           updated_at = now()
       where o.id = $1::uuid
         and o.partner_id = $2::uuid
         and o.conversation_id = $3::uuid
         and ${partnerOrderPaymentTransitionSql("'cancelled'")}
       returning ${GUEST_ORDER_RETURNING}`,
      [input.orderId, input.partnerId, input.conversationId, reason]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[cancelPartnerOrderForConversationFromPg]', e)
    return null
  }
}

/** Khách xác nhận đã nhận — chỉ khi shop đang giao. */
export async function confirmPartnerOrderReceivedForConversationFromPg(input: {
  partnerId: string
  conversationId: string
  orderId: string
}): Promise<PartnerOrderRow | null> {
  if (!isPgConfigured()) return null
  try {
    const row = await pgQueryOne<Record<string, unknown>>(
      `update public.messaging_partner_orders o
       set shipping_status = 'delivered',
           delivered_at = coalesce(delivered_at, now()),
           updated_at = now()
       where o.id = $1::uuid
         and o.partner_id = $2::uuid
         and o.conversation_id = $3::uuid
         and coalesce(o.shipping_status, 'pending') = 'shipping'
         and ${partnerOrderShippingTransitionSql("'delivered'")}
       returning ${GUEST_ORDER_RETURNING}`,
      [input.orderId, input.partnerId, input.conversationId]
    )
    return row ? mapOrderRow(row) : null
  } catch (e) {
    console.warn('[confirmPartnerOrderReceivedForConversationFromPg]', e)
    return null
  }
}

