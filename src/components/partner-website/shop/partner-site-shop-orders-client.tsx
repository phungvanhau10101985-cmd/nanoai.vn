'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { usePartnerSiteGuestSession } from '@/hooks/use-partner-site-guest-session'
import type { WebLocale } from '@/lib/i18n/config'
import { formatVnd, formatVndOrZero } from '@/lib/partner-website/shop/cart-line-utils'
import { partnerOrderRemainingAfterDeposit } from '@/lib/partner-website/shop/order-deposit'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import { displayShopOrderCode } from '@/lib/messaging/shop-payment-reference'
import { QrPayOpenBank } from '@/components/qr-pay-open-bank'
import {
  formatPartnerSiteOrderDate,
  formatPartnerSiteOrderStatus,
  formatPartnerSiteShippingStatus,
} from '@/lib/partner-website/shop/partner-site-order-labels'
import {
  countPartnerSiteOrdersByStatusFilter,
  orderMatchesPartnerSiteStatusFilter,
  parsePartnerSiteOrderStatusFilter,
  PARTNER_SITE_ORDER_STATUS_FILTER_KEYS,
  type PartnerSiteOrderStatusFilterKey,
} from '@/lib/partner-website/shop/partner-site-order-status-filters'
import { partnerSiteOrderDepositPath, partnerSiteOrderDetailPath, partnerSiteProductsPath, partnerSiteStorefrontProductHref } from '@/lib/partner-website/shop/partner-site-shop-paths'
import { PartnerSiteProductHitLink } from '@/components/partner-website/shop/partner-site-product-hit-link'
import {
  PartnerSiteShopEmptyState,
  PartnerSiteShopSkeleton,
} from '@/components/partner-website/shop/partner-site-shop-empty-state'
import { stashPartnerSiteOrderListHandoff } from '@/lib/partner-website/shop/partner-site-checkout-handoff'
import {
  readPartnerSiteAccountBrowserCache,
  writePartnerSiteAccountBrowserCache,
} from '@/lib/partner-website/shop/partner-site-account-browser-cache'
import { PW_EL, PW_REGION } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'
import { shopCardDisplaySrc } from '@/lib/partner-website/shop/inventory-shop-detail'
import { ShopCdnImg } from '@/components/ui/shop-cdn-img'
import type { SiteOrderRow } from '@/lib/partner-website/shop/load-site-orders-for-request'
import {
  formatOrderVariantMeta,
  resolveOrderDisplayItems,
} from '@/lib/partner-website/shop/partner-site-order-items'
import {
  PartnerSiteOrderEmsTracking,
  PartnerSiteOrderShipmentSteps,
  PartnerSiteOrderSplitGroup,
  genericShippingTimelineSteps,
} from '@/components/partner-website/shop/partner-site-order-fulfillment-bits'
import { PARTNER_SITE_ORDERS_UPDATED_EVENT } from '@/lib/messaging/widget-parent-bridge'

type OrderRow = SiteOrderRow

type Props = {
  siteSlug: string
  partnerSlug: string
  locale: WebLocale
  chatPath: string
  initialFilter?: string | null
  initialOrders?: SiteOrderRow[] | null
  shopName?: string
}

type Panel = 'none' | 'detail' | 'payment' | 'track' | 'cancel' | 'confirm'

function stashListOrderRow(siteSlug: string, o: OrderRow) {
  stashPartnerSiteOrderListHandoff(siteSlug, {
    id: o.id,
    status: o.status || '',
    payment_reference: o.payment_reference,
    created_at: o.created_at,
    required_amount: o.required_amount,
    paid_amount: o.paid_amount,
    amount_after_discount: o.subtotal_amount,
    subtotal_amount: o.subtotal_amount,
    payment_qr_url: o.payment_qr_url,
    product_name: o.product_name,
    product_image_url: o.product_image_url,
    product_inventory_id: o.product_inventory_id,
    product_url: o.product_url,
    quantity: o.quantity,
    variant_color: o.variant_color,
    variant_size: o.variant_size,
    order_lines: o.order_lines,
    tracking_number: o.tracking_number,
    shipping_status: o.shipping_status,
  })
}

function filterLabel(
  key: PartnerSiteOrderStatusFilterKey,
  t: ReturnType<typeof getPartnerSiteShopCopy>
): string {
  switch (key) {
    case 'all':
      return t.ordersFilterAll
    case 'waiting_payment':
      return t.ordersFilterWaitingPayment
    case 'processing':
      return t.ordersFilterProcessing
    case 'delivered':
      return t.ordersFilterDelivered
    case 'reviewed':
      return t.ordersFilterReviewed
    case 'cancelled':
      return t.ordersFilterCancelled
    case 'returned':
      return t.ordersFilterReturned
  }
}

export function PartnerSiteShopOrdersClient({
  siteSlug,
  partnerSlug,
  locale,
  chatPath,
  initialFilter,
  initialOrders = null,
  shopName = '',
}: Props) {
  const t = getPartnerSiteShopCopy(locale)
  const customDomain = usePartnerSiteCustomDomain()
  const { authHeaders, captureFromResponse } = usePartnerSiteGuestSession(siteSlug)
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders ?? [])
  const [loading, setLoading] = useState(initialOrders == null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel>('none')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [actionStatus, setActionStatus] = useState('')
  const [filter, setFilter] = useState<PartnerSiteOrderStatusFilterKey>(() =>
    parsePartnerSiteOrderStatusFilter(initialFilter)
  )
  const filtersRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setFilter(parsePartnerSiteOrderStatusFilter(initialFilter))
  }, [initialFilter])

  useLayoutEffect(() => {
    if (loading) return
    const root = filtersRef.current
    if (!root) return
    const active = root.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!active) return
    const left = active.offsetLeft - (root.clientWidth - active.offsetWidth) / 2
    root.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }, [filter, loading])

  const reload = useCallback(async () => {
    const res = await fetch(`/api/messaging/guest/${encodeURIComponent(partnerSlug)}/orders`, {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
    captureFromResponse(res)
    const json = (await res.json()) as { orders?: OrderRow[] }
    const next = Array.isArray(json.orders) ? json.orders : []
    setOrders(next)
    writePartnerSiteAccountBrowserCache(siteSlug, { orders: next })
  }, [authHeaders, captureFromResponse, partnerSlug, siteSlug])

  useLayoutEffect(() => {
    const cached = readPartnerSiteAccountBrowserCache(siteSlug)
    const hasInitialOrders = initialOrders != null
    const hasCachedOrders = !hasInitialOrders && Boolean(cached?.orders.length)
    if (!hasInitialOrders && cached?.orders.length) {
      setOrders(cached.orders as OrderRow[])
      setLoading(false)
    }
    let cancelled = false
    void (async () => {
      if (!hasInitialOrders && !hasCachedOrders) setLoading(true)
      try {
        await reload()
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [initialOrders, reload, siteSlug])

  useEffect(() => {
    const normalizedSlug = siteSlug.trim().toLowerCase()
    const onOrderUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ siteSlug?: string | null }>).detail
      if (detail?.siteSlug && detail.siteSlug !== normalizedSlug) return
      void reload()
    }
    window.addEventListener(PARTNER_SITE_ORDERS_UPDATED_EVENT, onOrderUpdated)
    return () => window.removeEventListener(PARTNER_SITE_ORDERS_UPDATED_EVENT, onOrderUpdated)
  }, [reload, siteSlug])

  const counts = useMemo(() => countPartnerSiteOrdersByStatusFilter(orders), [orders])
  const visibleOrders = useMemo(
    () => orders.filter((o) => orderMatchesPartnerSiteStatusFilter(o, filter)),
    [filter, orders]
  )

  const selectFilter = (key: PartnerSiteOrderStatusFilterKey) => {
    setFilter(key)
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const path = url.pathname.replace(/\/+$/, '') || '/'
    const onOrdersList = /\/orders$/.test(path) || /\/account\/orders$/.test(path)
    if (onOrdersList) {
      if (key === 'all') url.searchParams.delete('tab')
      else url.searchParams.set('tab', key)
      url.hash = ''
      window.history.replaceState(null, '', `${url.pathname}${url.search}`)
      return
    }
    if (key === 'all') {
      url.hash = '#orders'
    } else {
      url.hash = `#orders?tab=${key}`
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }

  const togglePanel = (id: string, next: Panel) => {
    if (openId === id && panel === next) {
      setOpenId(null)
      setPanel('none')
      return
    }
    setOpenId(id)
    setPanel(next)
    setActionStatus('')
  }

  async function patchOrder(orderId: string, action: 'cancel' | 'confirm_received', reason?: string) {
    setBusyId(orderId)
    setActionStatus('')
    try {
      const res = await fetch(
        `/api/messaging/guest/${encodeURIComponent(partnerSlug)}/order/${encodeURIComponent(orderId)}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({ action, reason }),
        }
      )
      captureFromResponse(res)
      if (!res.ok) {
        setActionStatus(t.orderActionFailed)
        return
      }
      await reload()
      setActionStatus(action === 'cancel' ? t.orderCancelOk : t.orderConfirmReceivedOk)
      setPanel('none')
      setOpenId(null)
      setCancelReason('')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div data-pw-region={PW_REGION.accountMain}>
      <h1 data-pw-el={PW_EL.heading}>{t.ordersTitle}</h1>

      <div
        ref={filtersRef}
        className="pw-shop-order-filters"
        role="tablist"
        aria-label={t.ordersFilterAriaLabel}
      >
        {PARTNER_SITE_ORDER_STATUS_FILTER_KEYS.map((key) => {
          const count = counts[key]
          const active = filter === key
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`pw-shop-order-filter-chip${active ? ' is-active' : ''}`}
              onClick={() => selectFilter(key)}
            >
              <span>{filterLabel(key, t)}</span>
              <span className="pw-shop-order-filter-badge">{count}</span>
            </button>
          )
        })}
      </div>

      {loading ? <PartnerSiteShopSkeleton variant="orders" label={t.ordersTitle} /> : null}
      {!loading && orders.length === 0 ? (
        <PartnerSiteShopEmptyState
          kind="orders"
          title={t.ordersEmpty}
          actionHref={partnerSiteProductsPath(siteSlug, { customDomain })}
          actionLabel={t.cartContinueShopping}
          emptyEl={PW_EL.empty}
        />
      ) : null}
      {!loading && orders.length > 0 && visibleOrders.length === 0 ? (
        <PartnerSiteShopEmptyState kind="orders" title={t.ordersFilterEmpty} />
      ) : null}
      {actionStatus ? <p className="pw-shop-muted pw-shop-page-status">{actionStatus}</p> : null}

      <ul className="pw-shop-orders-list">
        {visibleOrders.map((o) => {
          const open = openId === o.id
          const qr = o.payment_qr_url?.trim() ?? ''
          const ref = displayShopOrderCode(o.payment_reference?.trim() ?? '')
          const showPayment = Boolean(qr || ref || (o.required_amount != null && o.required_amount > 0))
          const waitingPay = o.status === 'awaiting_payment' || o.status === 'payment_checking'
          const buyerActions = new Set(o.buyer_actions || [])
          const canTrack = buyerActions.has('track')
          const productHref = partnerSiteStorefrontProductHref(siteSlug, {
            inventoryId: o.product_inventory_id,
            name: o.product_name,
            productUrl: o.product_url,
            customDomain,
          })
          const reviewHref = productHref
          const steps = genericShippingTimelineSteps(o.shipping_status, t)
          const displayItems = resolveOrderDisplayItems(o)
          const primaryItem = displayItems[0] ?? null
          const primaryVariantMeta = primaryItem ? formatOrderVariantMeta(primaryItem, t) : ''
          const primaryQty = primaryItem?.quantity || o.quantity || 0
          const extraItems = displayItems.slice(1)

          return (
            <li key={o.id} className="pw-shop-order-card" data-pw-el={PW_EL.card}>
              <div className="pw-shop-order-card-top">
                <div className="pw-shop-order-card-identity">
                  <span>{t.orderIdLabel}</span>
                  <strong>{ref || o.id}</strong>
                  {o.created_at ? (
                    <time dateTime={o.created_at}>
                      {formatPartnerSiteOrderDate(locale, o.created_at)}
                    </time>
                  ) : null}
                </div>
                <div className="pw-shop-order-card-statuses">
                  {o.status ? (
                    <span className="pw-shop-order-status">
                      {formatPartnerSiteOrderStatus(locale, o.status)}
                    </span>
                  ) : null}
                  {o.shipping_status ? (
                    <span className="pw-shop-order-shipping-status">
                      {formatPartnerSiteShippingStatus(locale, o.shipping_status)}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="pw-shop-order-card-head">
                {o.product_image_url ? (
                  <PartnerSiteProductHitLink href={productHref} className="pw-shop-product-hit-media" aria-label={o.product_name || t.orderIdLabel}>
                    <ShopCdnImg src={shopCardDisplaySrc(o.product_image_url) || o.product_image_url} alt={o.product_name ?? ''} className="pw-shop-order-thumb" loading="lazy" decoding="async" />
                  </PartnerSiteProductHitLink>
                ) : null}
                <div className="pw-shop-order-card-main">
                  <strong>
                    <PartnerSiteProductHitLink href={productHref} className="pw-shop-product-hit-name">
                      {o.product_name || t.orderIdLabel}
                    </PartnerSiteProductHitLink>
                  </strong>
                  <PartnerSiteOrderSplitGroup
                    t={t}
                    siteSlug={siteSlug}
                    customDomain={customDomain}
                    currentId={o.id}
                    siblings={o.sibling_orders}
                  />
                  <PartnerSiteOrderEmsTracking t={t} trackingNumber={o.tracking_number} />
                  {primaryVariantMeta ? <p className="pw-shop-muted">{primaryVariantMeta}</p> : null}
                  {primaryQty > 0 ? (
                    <p className="pw-shop-muted">
                      {t.orderQuantityLabel}: {primaryQty}
                    </p>
                  ) : null}
                  {extraItems.length > 0 ? (
                    <div
                      style={{
                        marginTop: 8,
                        paddingTop: 8,
                        borderTop: '1px solid var(--pw-border, #e5e7eb)',
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      {extraItems.map((item) => {
                        const itemHref = partnerSiteStorefrontProductHref(siteSlug, {
                          inventoryId: item.product_inventory_id,
                          name: item.product_name,
                          productUrl: item.product_url,
                          customDomain,
                        })
                        const itemMeta = formatOrderVariantMeta(item, t)
                        return (
                          <div key={item.key}>
                            <strong>
                              <PartnerSiteProductHitLink href={itemHref} className="pw-shop-product-hit-name">
                                {item.product_name || t.orderIdLabel}
                              </PartnerSiteProductHitLink>
                            </strong>
                            {itemMeta ? <p className="pw-shop-muted">{itemMeta}</p> : null}
                            {item.quantity > 0 ? (
                              <p className="pw-shop-muted">
                                {t.orderQuantityLabel}: {item.quantity}
                              </p>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  ) : null}
                  {o.required_amount != null && o.required_amount > 0 ? (
                    <p>
                      {t.depositAmount}: <strong>{formatVnd(Number(o.required_amount))}</strong>
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="pw-shop-order-actions">
                <a
                  href={partnerSiteOrderDetailPath(siteSlug, o.id, { customDomain })}
                  className="pw-shop-btn pw-shop-btn-outline"
                  onClick={() => stashListOrderRow(siteSlug, o)}
                >
                  {t.depositViewOrder}
                </a>
                <button type="button" className="pw-shop-btn pw-shop-btn-outline" data-pw-native-nav="off" onClick={() => togglePanel(o.id, 'detail')}>
                  {open && panel === 'detail' ? t.orderHideDetail : t.orderDetail}
                </button>
                {showPayment && waitingPay && buyerActions.has('pay_deposit') ? (
                  <a
                    href={partnerSiteOrderDepositPath(siteSlug, o.id, { customDomain })}
                    className="pw-shop-btn"
                    onClick={() => stashListOrderRow(siteSlug, o)}
                  >
                    {t.orderPayDeposit}
                  </a>
                ) : null}
                {canTrack ? (
                  <button type="button" className="pw-shop-btn pw-shop-btn-outline" data-pw-native-nav="off" onClick={() => togglePanel(o.id, 'track')}>
                    {open && panel === 'track' ? t.orderHideTrack : t.orderTrack}
                  </button>
                ) : null}
                {buyerActions.has('confirm_received') ? (
                  <button type="button" className="pw-shop-btn" data-pw-native-nav="off" onClick={() => togglePanel(o.id, 'confirm')}>
                    {t.orderConfirmReceived}
                  </button>
                ) : null}
                {buyerActions.has('review') && reviewHref ? (
                  <a href={reviewHref} className="pw-shop-btn pw-shop-btn-outline">
                    {t.orderReview}
                  </a>
                ) : null}
                {buyerActions.has('cancel') ? (
                  <button type="button" className="pw-shop-btn pw-shop-btn-outline" data-pw-native-nav="off" onClick={() => togglePanel(o.id, 'cancel')}>
                    {t.orderCancel}
                  </button>
                ) : null}
              </div>

              {open && panel === 'detail' ? (
                <div className="pw-shop-order-payment">
                  {displayItems.length > 1 ? (
                    <div style={{ marginBottom: 8, display: 'grid', gap: 4 }}>
                      {displayItems.map((item) => {
                        const itemMeta = formatOrderVariantMeta(item, t)
                        return (
                          <p key={item.key} className="pw-shop-muted" style={{ margin: 0 }}>
                            <strong>{item.product_name || t.orderIdLabel}</strong>
                            {itemMeta ? ` — ${itemMeta}` : ''}
                            {item.quantity > 0 ? ` · ${t.orderQuantityLabel}: ${item.quantity}` : ''}
                          </p>
                        )
                      })}
                    </div>
                  ) : primaryVariantMeta ? (
                    <p className="pw-shop-muted">{primaryVariantMeta}</p>
                  ) : null}
                  {o.shipping_address ? (
                    <p>
                      <strong>{t.orderAddressLabel}:</strong> {o.shipping_address}
                    </p>
                  ) : null}
                  {o.subtotal_amount != null ? (
                    <p className="pw-shop-muted">
                      {t.cartSubtotal}: {formatVnd(Number(o.subtotal_amount))}
                    </p>
                  ) : null}
                  {o.paid_amount != null && Number(o.paid_amount) > 0 ? (
                    <>
                      <p>
                        {t.orderDepositPaidLine}: <strong>{formatVnd(Number(o.paid_amount))}</strong>
                      </p>
                      <p>
                        {t.orderDueOnDeliveryLine}:{' '}
                        <strong>
                          {formatVndOrZero(
                            partnerOrderRemainingAfterDeposit({
                              amount_after_discount: o.amount_after_discount ?? o.subtotal_amount,
                              shipping_fee_amount: o.shipping_fee_amount,
                              paid_amount: o.paid_amount,
                            })
                          )}
                        </strong>
                      </p>
                    </>
                  ) : null}
                  {ref ? (
                    <p className="pw-shop-muted">
                      {t.paymentReference}: {ref}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {open && panel === 'payment' && showPayment ? (
                <div className="pw-shop-order-payment">
                  {ref ? (
                    <p className="pw-shop-muted">
                      {t.paymentReference}: {ref}
                    </p>
                  ) : null}
                  {qr ? (
                    <div style={{ marginTop: 12 }}>
                      <img src={qr} alt="QR" className="pw-shop-order-qr" />
                      <QrPayOpenBank
                        className="mt-3"
                        appearance="shop"
                        buttonLabel={t.depositPayViaBank}
                        qrUrl={qr}
                        amount={o.required_amount}
                        locale={locale}
                      />
                    </div>
                  ) : null}
                  <p className="pw-shop-muted">{t.depositPolicyNote}</p>
                  <p style={{ marginTop: 12 }}>
                    <a href={chatPath} className="pw-shop-btn">
                      {t.navChat}
                    </a>
                  </p>
                </div>
              ) : null}

              {open && panel === 'track' ? (
                <div className="pw-shop-order-payment">
                  <PartnerSiteOrderShipmentSteps
                    t={t}
                    locale={locale}
                    shopName={shopName}
                    depositFlow={Number(o.paid_amount || 0) > 0 || Number(o.required_amount || 0) > 0}
                    events={o.shipment_events}
                    fallback={steps}
                  />
                  <PartnerSiteOrderEmsTracking t={t} trackingNumber={o.tracking_number} />
                </div>
              ) : null}

              {open && panel === 'confirm' ? (
                <div className="pw-shop-order-payment">
                  <p>{t.orderConfirmReceivedHint}</p>
                  <div className="pw-shop-order-actions" style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="pw-shop-btn"
                      data-pw-native-nav="off"
                      disabled={busyId === o.id}
                      onClick={() => void patchOrder(o.id, 'confirm_received')}
                    >
                      {t.orderConfirmReceived}
                    </button>
                    <button
                      type="button"
                      className="pw-shop-btn pw-shop-btn-outline"
                      data-pw-native-nav="off"
                      onClick={() => {
                        setOpenId(null)
                        setPanel('none')
                      }}
                    >
                      {t.reviewsFormCancel}
                    </button>
                  </div>
                </div>
              ) : null}

              {open && panel === 'cancel' ? (
                <div className="pw-shop-order-payment">
                  <p className="pw-shop-muted">{t.orderCancelHint}</p>
                  <label className="pw-shop-muted" style={{ display: 'block', marginTop: 8 }}>
                    {t.orderCancelReason}
                    <input
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      style={{ display: 'block', width: '100%', marginTop: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--pw-border, #e5e7eb)' }}
                    />
                  </label>
                  <div className="pw-shop-order-actions" style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="pw-shop-btn pw-shop-btn-outline"
                      data-pw-native-nav="off"
                      disabled={busyId === o.id}
                      onClick={() => void patchOrder(o.id, 'cancel', cancelReason)}
                    >
                      {t.orderCancel}
                    </button>
                    <button
                      type="button"
                      className="pw-shop-btn"
                      data-pw-native-nav="off"
                      onClick={() => {
                        setOpenId(null)
                        setPanel('none')
                      }}
                    >
                      {t.reviewsFormCancel}
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
