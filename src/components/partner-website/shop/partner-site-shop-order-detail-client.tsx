'use client'

import Link from 'next/link'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { PartnerSiteOrderGoogleCustomerReviews } from '@/components/partner-website/shop/partner-site-order-google-customer-reviews'
import { usePartnerSiteGuestSession } from '@/hooks/use-partner-site-guest-session'
import type { WebLocale } from '@/lib/i18n/config'
import { formatVnd, formatVndOrZero } from '@/lib/partner-website/shop/cart-line-utils'
import { markGoogleCustomerReviewsForOrder } from '@/lib/partner-website/shop/google-customer-reviews'
import {
  isPartnerShopDepositWaiting,
  orderSkipsDeposit,
  partnerOrderPayableTotal,
  partnerOrderRemainingAfterDeposit,
} from '@/lib/partner-website/shop/order-deposit'
import {
  claimPartnerPurchaseTracked,
  clearPartnerPurchaseAfterPageLoad,
  hasPartnerPurchaseAfterPageLoad,
} from '@/lib/partner-website/shop/partner-site-purchase-claim'
import { trackPartnerSitePurchase } from '@/lib/partner-website/shop/partner-site-shop-tracking'
import type { PartnerSiteShopTrackingLine } from '@/lib/partner-website/shop/partner-site-shop-tracking-types'
import type { OrderCatalogContentItem } from '@/lib/partner-website/shop/order-catalog-content'
import { usePartnerSiteShop } from '@/lib/partner-website/shop/partner-site-shop-context'
import { readPartnerSiteCheckoutHandoff } from '@/lib/partner-website/shop/partner-site-checkout-handoff'
import {
  PW_GUEST_ORDER_PAGE_READY_EVENT,
  readPartnerSiteGuestOrderPageBoot,
} from '@/lib/partner-website/shop/partner-site-guest-order-page-boot'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import { displayShopOrderCode } from '@/lib/messaging/shop-payment-reference'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'
import {
  partnerSiteOrderDepositPath,
  partnerSiteOrdersPath,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { PartnerSiteStorefrontProductHits } from '@/components/partner-website/shop/partner-site-product-hit-link'
import { formatPartnerSiteOrderStatus, formatPartnerSiteShippingStatus } from '@/lib/partner-website/shop/partner-site-order-labels'
import {
  PartnerOrderDiscountBreakdown,
  type PartnerOrderDiscountFields,
} from '@/components/partner-website/shop/partner-order-discount-breakdown'
import {
  PartnerSiteOrderEmsTracking,
  PartnerSiteOrderShipmentSteps,
  PartnerSiteOrderSplitGroup,
  genericShippingTimelineSteps,
  type ShopShipmentEventView,
  type ShopSiblingOrderView,
} from '@/components/partner-website/shop/partner-site-order-fulfillment-bits'
import { buyerOrderActions } from '@/lib/messaging/partner-order-notify-ui'
import {
  formatOrderVariantMeta,
  resolveOrderDisplayItems,
  type PublicPartnerOrderLine,
} from '@/lib/partner-website/shop/partner-site-order-items'

type DetailOrder = PartnerOrderDiscountFields & {
  id: string
  status: string
  shipping_status?: string | null
  payment_reference?: string | null
  customer_email?: string | null
  created_at?: string | null
  required_amount?: number | null
  paid_amount?: number | null
  amount_after_discount?: number | null
  subtotal_amount?: number | null
  shipping_fee_amount?: number | null
  shipping_address?: string | null
  product_name?: string | null
  product_image_url?: string | null
  product_inventory_id?: string | null
  product_url?: string | null
  variant_color?: string | null
  variant_size?: string | null
  order_lines?: PublicPartnerOrderLine[]
  customer_phone?: string | null
  quantity?: number | null
  promo_code?: string | null
  loyalty_tier_name?: string | null
  tracking_number?: string | null
}

type Props = {
  siteSlug: string
  partnerSlug: string
  locale: WebLocale
  orderId: string
  initialOrder?: DetailOrder | null
  initialMerchantId?: number | null
  initialShipmentEvents?: ShopShipmentEventView[]
  initialSiblings?: ShopSiblingOrderView[]
  initialCanConfirm?: boolean
  initialCatalogItems?: OrderCatalogContentItem[]
  initialOrderLines?: PublicPartnerOrderLine[]
  shopName?: string
}

function catalogTrackingLines(order: DetailOrder, items: OrderCatalogContentItem[]): PartnerSiteShopTrackingLine[] {
  if (items.length) {
    return items.map((item) => ({
      itemId: item.content_id,
      itemName: item.item_name,
      value: item.value,
      quantity: item.quantity,
      remarketingId: item.content_id,
    }))
  }
  const inventoryId = String(order.product_inventory_id || '').trim()
  if (!inventoryId) return []
  const quantity = Math.max(1, Math.floor(Number(order.quantity) || 1))
  return [
    {
      itemId: inventoryId,
      itemName: order.product_name || inventoryId,
      value: Math.max(0, Math.round(Number(order.subtotal_amount) || 0)),
      quantity,
    },
  ]
}

export function PartnerSiteShopOrderDetailClient({
  siteSlug,
  partnerSlug,
  locale,
  orderId,
  initialOrder = null,
  initialMerchantId = null,
  initialShipmentEvents = [],
  initialSiblings = [],
  initialCanConfirm = false,
  initialCatalogItems = [],
  initialOrderLines = [],
  shopName = '',
}: Props) {
  const t = getPartnerSiteShopCopy(locale)
  const customDomain = usePartnerSiteCustomDomain()
  const { authHeaders, captureFromResponse } = usePartnerSiteGuestSession(siteSlug)
  const { tracking } = usePartnerSiteShop()
  const [order, setOrder] = useState<DetailOrder | null>(initialOrder)
  const [merchantId, setMerchantId] = useState<number | null>(initialMerchantId)
  const [loading, setLoading] = useState(!initialOrder)
  const [shipmentEvents, setShipmentEvents] = useState<ShopShipmentEventView[]>(initialShipmentEvents)
  const [siblings, setSiblings] = useState<ShopSiblingOrderView[]>(initialSiblings)
  const [canConfirm, setCanConfirm] = useState(initialCanConfirm)
  const [catalogItems, setCatalogItems] = useState<OrderCatalogContentItem[]>(initialCatalogItems)
  const [orderLines, setOrderLines] = useState<PublicPartnerOrderLine[]>(initialOrderLines)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [confirmStatus, setConfirmStatus] = useState('')
  const [brandName, setBrandName] = useState(shopName)

  const orderApi = `/api/messaging/guest/${encodeURIComponent(partnerSlug)}/order/${encodeURIComponent(orderId)}`

  const applyFull = useCallback((json: {
    order?: DetailOrder
    google_customer_reviews_merchant_id?: number | null
    shipment_events?: ShopShipmentEventView[]
    sibling_orders?: ShopSiblingOrderView[]
    can_confirm_received?: boolean
    partner_display_name?: string
    catalog_items?: OrderCatalogContentItem[]
    order_lines?: PublicPartnerOrderLine[]
  }) => {
    if (!json.order) return false
    setOrder(json.order)
    if (Array.isArray(json.catalog_items)) setCatalogItems(json.catalog_items)
    if (Array.isArray(json.order_lines)) setOrderLines(json.order_lines)
    else if (Array.isArray(json.order.order_lines)) setOrderLines(json.order.order_lines)
    if (json.partner_display_name?.trim()) setBrandName(json.partner_display_name.trim())
    setShipmentEvents(Array.isArray(json.shipment_events) ? json.shipment_events : [])
    setSiblings(Array.isArray(json.sibling_orders) ? json.sibling_orders : [])
    setCanConfirm(json.can_confirm_received === true)
    const mid = Number(json.google_customer_reviews_merchant_id ?? 0)
    setMerchantId(Number.isInteger(mid) && mid > 0 ? mid : null)
    setLoading(false)
    return true
  }, [])

  const load = useCallback(async () => {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), 8000)
    try {
      const res = await fetch(orderApi, {
        credentials: 'same-origin',
        headers: authHeaders(),
        signal: ctrl.signal,
      })
      captureFromResponse(res)
      const json = (await res.json().catch(() => ({}))) as {
        order?: DetailOrder
        google_customer_reviews_merchant_id?: number | null
        shipment_events?: ShopShipmentEventView[]
        sibling_orders?: ShopSiblingOrderView[]
        can_confirm_received?: boolean
        catalog_items?: OrderCatalogContentItem[]
        order_lines?: PublicPartnerOrderLine[]
      }
      if (!res.ok || !json.order) {
        return
      }
      applyFull(json)
    } catch {
      /* aborted / network */
    } finally {
      window.clearTimeout(timer)
    }
  }, [applyFull, authHeaders, captureFromResponse, orderApi])

  useLayoutEffect(() => {
    if (initialOrder) return
    const handoff = readPartnerSiteCheckoutHandoff(siteSlug, orderId)
    if (!handoff?.order) return
    setOrder((prev) => prev ?? (handoff.order as DetailOrder))
    if (Array.isArray(handoff.order.order_lines) && handoff.order.order_lines.length > 0) {
      setOrderLines((prev) =>
        prev.length > 0 ? prev : (handoff.order.order_lines as PublicPartnerOrderLine[])
      )
    }
    setLoading(false)
  }, [initialOrder, orderId, siteSlug])

  useLayoutEffect(() => {
    const boot = readPartnerSiteGuestOrderPageBoot()
    if (boot?.order) {
      applyFull({
        order: boot.order as DetailOrder,
        google_customer_reviews_merchant_id: boot.google_customer_reviews_merchant_id,
        shipment_events: Array.isArray(boot.shipment_events) ? (boot.shipment_events as ShopShipmentEventView[]) : [],
        sibling_orders: Array.isArray(boot.sibling_orders) ? (boot.sibling_orders as ShopSiblingOrderView[]) : [],
        can_confirm_received: boot.can_confirm_received === true,
        catalog_items: Array.isArray(boot.catalog_items) ? (boot.catalog_items as OrderCatalogContentItem[]) : [],
        order_lines: Array.isArray(boot.order_lines) ? (boot.order_lines as PublicPartnerOrderLine[]) : undefined,
      })
    }
    const onReady = () => {
      const next = readPartnerSiteGuestOrderPageBoot()
      if (!next?.order) return
      applyFull({
        order: next.order as DetailOrder,
        google_customer_reviews_merchant_id: next.google_customer_reviews_merchant_id,
        shipment_events: Array.isArray(next.shipment_events) ? (next.shipment_events as ShopShipmentEventView[]) : [],
        sibling_orders: Array.isArray(next.sibling_orders) ? (next.sibling_orders as ShopSiblingOrderView[]) : [],
        can_confirm_received: next.can_confirm_received === true,
        catalog_items: Array.isArray(next.catalog_items) ? (next.catalog_items as OrderCatalogContentItem[]) : [],
        order_lines: Array.isArray(next.order_lines) ? (next.order_lines as PublicPartnerOrderLine[]) : undefined,
      })
    }
    window.addEventListener(PW_GUEST_ORDER_PAGE_READY_EVENT, onReady)
    let cancelled = false
    void load().finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
      window.removeEventListener(PW_GUEST_ORDER_PAGE_READY_EVENT, onReady)
    }
  }, [applyFull, load])

  useEffect(() => {
    if (!order?.id) return
    if (orderSkipsDeposit(order)) {
      markGoogleCustomerReviewsForOrder(order.id)
    }
  }, [order])

  useEffect(() => {
    if (loading || !order?.id || !hasPartnerPurchaseAfterPageLoad(order.id)) return
    if (!orderSkipsDeposit(order)) {
      clearPartnerPurchaseAfterPageLoad(order.id)
      return
    }
    const lines = catalogTrackingLines(order, catalogItems)
    if (!lines.length) return
    if (!claimPartnerPurchaseTracked(order.id)) {
      clearPartnerPurchaseAfterPageLoad(order.id)
      return
    }
    clearPartnerPurchaseAfterPageLoad(order.id)
    trackPartnerSitePurchase(tracking, {
      transactionId: order.id,
      value: partnerOrderPayableTotal({
        amount_after_discount: order.amount_after_discount ?? order.subtotal_amount,
        shipping_fee_amount: order.shipping_fee_amount,
      }),
      lines,
      customerEmail: order.customer_email?.trim() || undefined,
      customerPhone: order.customer_phone?.trim() || undefined,
    })
  }, [catalogItems, loading, order, tracking])

  const ordersHref = partnerSiteOrdersPath(siteSlug, { customDomain })
  const depositHref = partnerSiteOrderDepositPath(siteSlug, orderId, { customDomain })
  const waitingPay = Boolean(order && isPartnerShopDepositWaiting(order))

  if (loading) {
    return (
      <div className="pw-shop-deposit-center">
        <span className="pw-shop-deposit-spin" aria-hidden />
        <p className="pw-shop-muted">{t.depositLoading}</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="pw-shop-deposit-center">
        <p>{t.depositNotFound}</p>
        <Link href={ordersHref} className="pw-shop-btn">
          {t.depositBackToOrders}
        </Link>
      </div>
    )
  }

  const code = displayShopOrderCode((order.payment_reference || '').trim()) || order.id.trim()
  const payable = partnerOrderPayableTotal({
    amount_after_discount: order.amount_after_discount ?? order.subtotal_amount,
    shipping_fee_amount: order.shipping_fee_amount,
  })
  const ship = Math.max(0, Math.round(Number(order.shipping_fee_amount ?? 0)))
  const paid = Math.max(0, Math.round(Number(order.paid_amount ?? 0)))
  const remaining = partnerOrderRemainingAfterDeposit(order)
  const isCod = Number(order.required_amount ?? 0) <= 0
  const showDepositSplit = paid > 0 || (!isCod && !waitingPay)
  const validActions = new Set(
    buyerOrderActions({
      status: order.status,
      shippingStatus: order.shipping_status,
      requiredAmount: order.required_amount,
      paidAmount: order.paid_amount,
      shipmentEvents: shipmentEvents as never[],
    })
  )

  const displayItems = resolveOrderDisplayItems({
    ...order,
    order_lines: orderLines.length > 0 ? orderLines : order.order_lines,
  })

  return (
    <div>
      <PartnerSiteOrderGoogleCustomerReviews
        merchantId={merchantId}
        locale={locale}
        order={{
          id: order.id,
          order_code: code,
          customer_email: order.customer_email,
          created_at: order.created_at,
          status: order.status,
          required_amount: order.required_amount,
          paid_amount: order.paid_amount,
        }}
      />
      <div className="pw-shop-deposit">
        <div className="pw-shop-deposit-success-head">
          <span className="mark" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <div>
            <h1>{t.orderConfirmTitle}</h1>
            <p>{t.orderConfirmLead}</p>
          </div>
        </div>
        <div className="pw-shop-deposit-success-body">
          <div className="pw-shop-deposit-success-card">
            <p>
              <strong>{t.depositPageCode.replace('{code}', code)}</strong>
            </p>
            {displayItems.length > 0 ? (
              displayItems.map((item) => {
                const variantMeta = formatOrderVariantMeta(item, t)
                return (
                  <div key={item.key}>
                    <PartnerSiteStorefrontProductHits
                      siteSlug={siteSlug}
                      customDomain={customDomain}
                      inventoryId={item.product_inventory_id}
                      name={item.product_name}
                      imageUrl={item.product_image_url}
                      productUrl={item.product_url}
                    />
                    {variantMeta ? <p className="pw-shop-muted">{variantMeta}</p> : null}
                    {item.quantity > 0 ? (
                      <p className="pw-shop-muted">
                        {t.orderQuantityLabel}: {item.quantity}
                      </p>
                    ) : null}
                  </div>
                )
              })
            ) : (
              <PartnerSiteStorefrontProductHits
                siteSlug={siteSlug}
                customDomain={customDomain}
                inventoryId={order.product_inventory_id}
                name={order.product_name}
                imageUrl={order.product_image_url}
                productUrl={order.product_url}
              />
            )}
            <p>
              {t.orderStatusLabel}: <strong>{formatPartnerSiteOrderStatus(locale, order.status)}</strong>
            </p>
            {order.shipping_status ? (
              <p className="pw-shop-muted">
                {t.orderShippingStatusLabel}: {formatPartnerSiteShippingStatus(locale, order.shipping_status)}
              </p>
            ) : null}
            <PartnerSiteOrderSplitGroup
              t={t}
              siteSlug={siteSlug}
              customDomain={customDomain}
              currentId={order.id}
              siblings={siblings}
            />
            <PartnerSiteOrderEmsTracking t={t} trackingNumber={order.tracking_number} />
            {ship > 0 ? (
              <p>
                {t.cartShippingFeeLabel}: {formatVnd(ship)}
              </p>
            ) : null}
            <PartnerOrderDiscountBreakdown locale={locale} order={order} />
            <p>
              {t.cartTotalLabel}: <strong>{formatVnd(payable)}</strong>
            </p>
            {showDepositSplit ? (
              <>
                <p>
                  {t.orderDepositPaidLine}: <strong>{formatVnd(paid)}</strong>
                </p>
                <p>
                  {t.orderDueOnDeliveryLine}: <strong>{formatVndOrZero(remaining)}</strong>
                </p>
              </>
            ) : null}
            {order.shipping_address ? (
              <p>
                {t.orderAddressLabel}: {order.shipping_address}
              </p>
            ) : null}
            {isCod ? <p className="pw-shop-muted">{t.orderConfirmCodNote}</p> : null}
            <div style={{ marginTop: 16 }}>
              <PartnerSiteOrderShipmentSteps
                t={t}
                locale={locale}
                shopName={brandName}
                depositFlow={paid > 0 || !isCod}
                events={shipmentEvents}
                fallback={genericShippingTimelineSteps(order.shipping_status, t)}
              />
            </div>
          </div>
          {merchantId ? (
            <div className="pw-shop-deposit-gcr">
              <p style={{ fontWeight: 700, margin: 0 }}>{t.gcrOptInTitle}</p>
              <p className="pw-shop-muted" style={{ margin: '6px 0 0' }}>
                {t.gcrOptInHint}
              </p>
            </div>
          ) : null}
          <div className="pw-shop-deposit-actions">
            {waitingPay && validActions.has('pay_deposit') ? (
              <Link href={depositHref} className="pw-shop-btn pw-shop-btn-buy">
                {t.orderPayDeposit}
              </Link>
            ) : null}
            {canConfirm && validActions.has('confirm_received') ? (
              <button
                type="button"
                className="pw-shop-btn"
                disabled={confirmBusy}
                onClick={() => {
                  void (async () => {
                    setConfirmBusy(true)
                    setConfirmStatus('')
                    try {
                      const res = await fetch(orderApi, {
                        method: 'PATCH',
                        credentials: 'same-origin',
                        headers: { 'Content-Type': 'application/json', ...authHeaders() },
                        body: JSON.stringify({ action: 'confirm_received' }),
                      })
                      captureFromResponse(res)
                      if (!res.ok) {
                        setConfirmStatus(t.orderActionFailed)
                        return
                      }
                      await load()
                      setConfirmStatus(t.orderConfirmReceivedOk)
                    } finally {
                      setConfirmBusy(false)
                    }
                  })()
                }}
              >
                {t.orderConfirmReceived}
              </button>
            ) : null}
            <Link
              href={ordersHref}
              className={waitingPay ? 'pw-shop-btn pw-shop-btn-outline' : 'pw-shop-btn pw-shop-btn-buy'}
            >
              {t.depositBackToOrders}
            </Link>
          </div>
          {confirmStatus ? <p className="pw-shop-muted">{confirmStatus}</p> : null}
        </div>
      </div>
    </div>
  )
}
