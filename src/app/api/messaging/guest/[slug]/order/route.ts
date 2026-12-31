import { NextRequest, NextResponse } from 'next/server'
import { getEmailSessionUser } from '@/lib/auth/email-session-user'
import {
  commercePartnerErrorResponse,
  resolveCommerceCartPartnerBySlug,
} from '@/lib/messaging/resolve-commerce-partner'
import { fetchGuestAccountEmailByIdPg } from '@/lib/db/messaging-guest-pg'
import { resolveWidgetOrderThreadFromRequest } from '@/lib/messaging/resolve-widget-order-thread'
import type { PartnerAiProductCard } from '@/lib/messaging/partner-ai-product-cards'
import {
  completeOrderCheckout,
  completeCartCheckout,
  createOrderDraftFromProductPick,
  getCustomerDeliveryProfile,
  getProductPurchaseOptions,
  listRelatedBuyProducts,
} from '@/lib/messaging/guest-chat-ordering'
import { stripInternalOrderSource } from '@/lib/messaging/partner-order-notify-ui'
import { runMetaPurchaseAfterOrderComplete } from '@/lib/tracking/meta-purchase-after-order'
import { loadOrderCatalogContentItems } from '@/lib/partner-website/shop/order-catalog-content'
import { updatePartnerOrdersB2bCheckoutFieldsFromPg } from '@/lib/db/messaging-partner-quotations-pg'
import { isPgConfigured } from '@/lib/db/pool'
import {
  ensurePartnerCustomerAddressesSeededFromPg,
  upsertDefaultPartnerCustomerAddressFromCheckoutPg,
} from '@/lib/db/messaging-partner-customer-addresses-pg'
import {
  fetchShopCheckoutLoginRequiredForPartnerFromPg,
  isPartnerSiteCheckoutRequest,
} from '@/lib/partner-website/shop/shop-checkout-auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

async function resolveCartPartner(slug: string) {
  return resolveCommerceCartPartnerBySlug(slug)
}

async function resolveCheckoutLoginRequired(partnerId: string, request: NextRequest): Promise<boolean> {
  if (!isPartnerSiteCheckoutRequest(request)) return true
  return fetchShopCheckoutLoginRequiredForPartnerFromPg(partnerId)
}

/** W1.7 — chuẩn hoá lựa chọn phương thức thanh toán từ FE; giá trị lạ -> undefined (backend tự fallback 'cod'). */
function asPaymentMethod(raw: unknown): 'cod' | 'bank_transfer' | 'ewallet' | undefined {
  const v = String(raw ?? '').trim()
  return v === 'cod' || v === 'bank_transfer' || v === 'ewallet' ? v : undefined
}

async function rememberChatCheckoutAddress(input: {
  request: NextRequest
  partnerId: string
  email: string
  customerName: string
  customerPhone: string
  shippingAddress: string
  shippingProvince?: string
}) {
  if (isPartnerSiteCheckoutRequest(input.request)) return
  const email = input.email.trim().toLowerCase()
  if (!email) return
  try {
    await upsertDefaultPartnerCustomerAddressFromCheckoutPg({
      partnerId: input.partnerId,
      emailNormalized: email,
      emailRaw: email,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      shippingAddress: input.shippingAddress,
      shippingProvince: input.shippingProvince,
    })
  } catch (e) {
    console.warn('[order PATCH] address book', e)
  }
}

function guestName(userEmail: string | null): string {
  const em = (userEmail || '').trim()
  return em ? `Guest ${em}` : 'Guest'
}

function asCard(x: unknown): PartnerAiProductCard | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  const o = x as Record<string, unknown>
  const name = typeof o.name === 'string' ? o.name.trim() : ''
  const image_url = typeof o.image_url === 'string' ? o.image_url.trim() : ''
  const product_url = typeof o.product_url === 'string' ? o.product_url.trim() : ''
  const price_hint = typeof o.price_hint === 'string' ? o.price_hint.trim() : ''
  const sku = typeof o.sku === 'string' ? o.sku.trim().slice(0, 128) : ''
  const inventoryId = typeof o.inventory_id === 'string' ? o.inventory_id.trim() : ''
  if (!name || !/^https?:\/\//i.test(image_url) || !/^https?:\/\//i.test(product_url)) return null
  const base = price_hint ? { name, image_url, product_url, price_hint } : { name, image_url, product_url }
  const withSku = sku ? { ...base, sku } : base
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(inventoryId)
    ? { ...withSku, inventory_id: inventoryId }
    : withSku
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const partner = await resolveCartPartner(slug)
  if ('error' in partner) {
    const err = commercePartnerErrorResponse(partner.error)
    return NextResponse.json({ error: err.message }, { status: err.status })
  }
  const thread = await resolveWidgetOrderThreadFromRequest(request, partner.partnerId)
  if (!thread) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as
    | {
        action?: 'related_products' | 'product_options'
        productCard?: unknown
        recentCards?: unknown[]
        productUrl?: string
      }
    | null
  const action = body?.action
  if (action === 'related_products') {
    const recentRaw = Array.isArray(body?.recentCards) ? body.recentCards : []
    const recentCards: PartnerAiProductCard[] = []
    for (const x of recentRaw) {
      const c = asCard(x)
      if (c) recentCards.push(c)
      if (recentCards.length >= 40) break
    }
    const related = await listRelatedBuyProducts({
      partnerId: partner.partnerId,
      recentCards,
      limit: 20,
      linkedUserId: thread.linkedUserId,
    })
    return NextResponse.json({ ok: true, products: related })
  }
  const loginUser = await getEmailSessionUser()
  const accountEmail = thread.guestAccountId
    ? await fetchGuestAccountEmailByIdPg(partner.partnerId, thread.guestAccountId)
    : null
  const sessionEmailNormalized =
    loginUser?.email?.trim().toLowerCase()
    || accountEmail?.emailNormalized
    || ''
  const checkoutLoginRequired = await resolveCheckoutLoginRequired(partner.partnerId, request)
  if (
    checkoutLoginRequired
    && !loginUser?.id
    && !thread.guestAccountId
  ) {
    return NextResponse.json(
      { error: 'AUTH_REQUIRED_PURCHASE_LOGIN', requireAuth: true },
      { status: 401 }
    )
  }
  if (action === 'product_options') {
    const productUrl = String(body?.productUrl ?? '').trim()
    if (!productUrl) return NextResponse.json({ error: 'Missing productUrl.' }, { status: 400 })
    const options = await getProductPurchaseOptions({
      partnerId: partner.partnerId,
      productUrl,
      linkedUserId: thread.linkedUserId,
    })
    if (sessionEmailNormalized) {
      await ensurePartnerCustomerAddressesSeededFromPg({
        partnerId: partner.partnerId,
        emailNormalized: sessionEmailNormalized,
        emailRaw: sessionEmailNormalized,
      })
    }
    const profile = sessionEmailNormalized
      ? await getCustomerDeliveryProfile({
          partnerId: partner.partnerId,
          emailNormalized: sessionEmailNormalized,
        })
      : null
    return NextResponse.json({ ok: true, options, profile })
  }
  const card = asCard(body?.productCard ?? null)
  if (!card) return NextResponse.json({ error: 'Invalid product card.' }, { status: 400 })
  const created = await createOrderDraftFromProductPick({
    partnerId: partner.partnerId,
    externalThreadId: thread.externalThreadId,
    customerName: guestName(sessionEmailNormalized || null),
    linkedUserId: thread.linkedUserId,
    guestAccountId: thread.guestAccountId,
    card,
  })
  if ('error' in created) return NextResponse.json({ error: created.error }, { status: 400 })
  return NextResponse.json({
    ok: true,
    order: stripInternalOrderSource(created.order as unknown as Record<string, unknown>),
  })
}

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const partner = await resolveCartPartner(slug)
  if ('error' in partner) {
    const err = commercePartnerErrorResponse(partner.error)
    return NextResponse.json({ error: err.message }, { status: err.status })
  }
  const loginUser = await getEmailSessionUser()
  const thread = await resolveWidgetOrderThreadFromRequest(request, partner.partnerId)
  if (!thread) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const accountEmail = thread.guestAccountId
    ? await fetchGuestAccountEmailByIdPg(partner.partnerId, thread.guestAccountId)
    : null
  const sessionEmail = loginUser?.email?.trim().toLowerCase() || accountEmail?.emailNormalized || ''
  const checkoutLoginRequired = await resolveCheckoutLoginRequired(partner.partnerId, request)
  if (checkoutLoginRequired && !sessionEmail) {
    return NextResponse.json(
      { error: 'AUTH_REQUIRED_PURCHASE_LOGIN', requireAuth: true },
      { status: 401 }
    )
  }

  const body = (await request.json().catch(() => null)) as {
    action?: 'cart_checkout'
    orderId?: string
    items?: unknown[]
    form?: {
      customerName?: string
      customerPhone?: string
      shippingAddress?: string
      shippingProvince?: string
      customerEmail?: string
      color?: string
      size?: string
      quantity?: number
      note?: string
      variantLineImages?: unknown
      promoCode?: string
      paymentMethod?: string
      useAffiliateWallet?: boolean
      affiliateReferralCode?: string
      vatInvoiceRequested?: boolean
      vatCompanyName?: string
      vatTaxCode?: string
      vatCompanyAddress?: string
      vatInvoiceEmail?: string
      freightDeliveryMode?: string
      freightCarrierNote?: string
    }
  } | null
  const action = body?.action
  const f = body?.form ?? {}
  const customerName = String(f.customerName ?? '').trim()
  const customerPhone = String(f.customerPhone ?? '').trim()
  const shippingAddress = String(f.shippingAddress ?? '').trim()
  const formEmail = String(f.customerEmail ?? '').trim().toLowerCase()
  const color = String(f.color ?? '').trim()
  const size = String(f.size ?? '').trim()
  /** Tránh Number(null)=0 làm nhầm với thiếu field; JSON có thể gửi null nếu client lỗi NaN. */
  let quantityRaw = 0
  if (f.quantity !== undefined && f.quantity !== null) {
    const n = Number(f.quantity)
    if (Number.isFinite(n)) quantityRaw = Math.floor(n)
  }
  const missing: string[] = []
  if (!customerName) missing.push('customerName')
  if (!customerPhone) missing.push('customerPhone')
  if (!shippingAddress) missing.push('shippingAddress')
  if (action !== 'cart_checkout') {
    if (!color) missing.push('color')
    if (!size) missing.push('size')
    if (quantityRaw < 1) missing.push('quantity')
  }
  if (missing.length > 0) {
    const labelMap: Record<string, string> = {
      customerName: 'Họ tên',
      customerPhone: 'Số điện thoại',
      shippingAddress: 'Địa chỉ',
      color: 'Màu',
      size: 'Size',
      quantity: 'Số lượng',
    }
    const labels = missing.map((k) => labelMap[k] ?? k)
    return NextResponse.json(
      { error: `Vui lòng điền đầy đủ thông tin bắt buộc: ${labels.join(', ')}`, missingFields: missing },
      { status: 400 }
    )
  }
  const quantity = Math.max(1, Math.min(99, quantityRaw))
  const rawVariantImgs = f.variantLineImages
  const variantLineImages = Array.isArray(rawVariantImgs)
    ? rawVariantImgs.filter((x): x is string => typeof x === 'string').slice(0, 24)
    : undefined
  if (action === 'cart_checkout') {
    const rawItems = Array.isArray(body?.items) ? body.items : []
    const lines = rawItems
      .map((x) => {
        if (!x || typeof x !== 'object' || Array.isArray(x)) return null
        const o = x as Record<string, unknown>
        const card = asCard(o.card)
        if (!card) return null
        return {
          card,
          color: String(o.color ?? '').trim(),
          size: String(o.size ?? '').trim(),
          quantity: Math.max(1, Math.min(99, Math.floor(Number(o.quantity) || 1))),
          note: String(o.note ?? '').trim(),
          variantLineImages: Array.isArray(o.variantLineImages)
            ? o.variantLineImages.filter((v): v is string => typeof v === 'string').slice(0, 24)
            : undefined,
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 20)
    if (lines.length === 0) return NextResponse.json({ error: 'Giỏ hàng chưa có sản phẩm.' }, { status: 400 })
    const done = await completeCartCheckout({
      partnerId: partner.partnerId,
      externalThreadId: thread.externalThreadId,
      customerName: guestName(sessionEmail || formEmail || null),
      linkedUserId: thread.linkedUserId,
      guestAccountId: thread.guestAccountId,
      form: {
        customerName,
        customerEmail: sessionEmail || formEmail,
        customerPhone,
        shippingAddress,
        shippingProvince: String(f.shippingProvince ?? '').trim() || undefined,
        note: String(f.note ?? '').trim(),
        lines,
        promoCode: String(f.promoCode ?? '').trim() || undefined,
        paymentMethod: asPaymentMethod(f.paymentMethod),
        useAffiliateWallet: f.useAffiliateWallet === true,
        affiliateReferralCode: String(f.affiliateReferralCode ?? '').trim() || undefined,
      },
    })
    if ('error' in done) return NextResponse.json({ error: done.error }, { status: 400 })
    await updatePartnerOrdersB2bCheckoutFieldsFromPg({
      partnerId: partner.partnerId,
      orderIds: done.orders.map((o) => o.id),
      vatInvoiceRequested: f.vatInvoiceRequested === true,
      vatCompanyName: String(f.vatCompanyName ?? ''),
      vatTaxCode: String(f.vatTaxCode ?? ''),
      vatCompanyAddress: String(f.vatCompanyAddress ?? ''),
      vatInvoiceEmail: String(f.vatInvoiceEmail ?? ''),
      freightDeliveryMode: String(f.freightDeliveryMode ?? ''),
      freightCarrierNote: String(f.freightCarrierNote ?? ''),
    })
    await rememberChatCheckoutAddress({
      request,
      partnerId: partner.partnerId,
      email: sessionEmail || formEmail,
      customerName,
      customerPhone,
      shippingAddress,
      shippingProvince: String(f.shippingProvince ?? '').trim() || undefined,
    })
    const shopCheckout = isPartnerSiteCheckoutRequest(request)
    let metaPurchase = null as Awaited<ReturnType<typeof runMetaPurchaseAfterOrderComplete>>
    if (isPgConfigured()) {
      if (shopCheckout) {
        void runMetaPurchaseAfterOrderComplete({
          partnerId: partner.partnerId,
          order: done.order,
          request,
          externalId: thread.linkedUserId || thread.guestAccountId,
          deferToPageLoad: true,
        }).catch((e) => console.warn('[order PATCH cart] meta purchase', e))
      } else {
        try {
          metaPurchase = await runMetaPurchaseAfterOrderComplete({
            partnerId: partner.partnerId,
            order: done.order,
            request,
            externalId: thread.linkedUserId || thread.guestAccountId,
          })
        } catch (e) {
          console.warn('[order PATCH cart] meta purchase', e)
        }
      }
    }
    return NextResponse.json({
      ok: true,
      order: stripInternalOrderSource(done.order as unknown as Record<string, unknown>),
      orders: done.orders.map((order) =>
        stripInternalOrderSource(order as unknown as Record<string, unknown>)
      ),
      checkout_group_id: done.checkout_group_id,
      payment_display: done.payment_display,
      catalog_items: isPgConfigured() ? await loadOrderCatalogContentItems(partner.partnerId, done.order) : [],
      ...(metaPurchase ? { metaPurchase } : {}),
    })
  }
  const orderId = String(body?.orderId ?? '').trim()
  if (!orderId) return NextResponse.json({ error: 'Missing orderId.' }, { status: 400 })
  const done = await completeOrderCheckout({
    partnerId: partner.partnerId,
    externalThreadId: thread.externalThreadId,
    orderId,
    linkedUserId: thread.linkedUserId,
    guestAccountId: thread.guestAccountId,
    anonymousSessionId: thread.anonymousSessionId,
    form: {
      customerName,
      customerEmail: sessionEmail || formEmail,
      customerPhone,
      shippingAddress,
      shippingProvince: String(f.shippingProvince ?? '').trim() || undefined,
      color,
      size,
      quantity,
      note: String(f.note ?? '').trim(),
      ...(variantLineImages && variantLineImages.length > 0 ? { variantLineImages } : {}),
      promoCode: String(f.promoCode ?? '').trim() || undefined,
      paymentMethod: asPaymentMethod(f.paymentMethod),
    },
  })
  if ('error' in done) {
    const code = 'code' in done ? done.code : undefined
    const status =
      code === 'ORDER_NOT_FOUND' ? 404 : code === 'ORDER_ACCESS_DENIED' ? 403 : 400
    return NextResponse.json(
      { error: done.error, ...(code ? { code } : {}) },
      { status }
    )
  }
  await rememberChatCheckoutAddress({
    request,
    partnerId: partner.partnerId,
    email: sessionEmail || formEmail,
    customerName,
    customerPhone,
    shippingAddress,
    shippingProvince: String(f.shippingProvince ?? '').trim() || undefined,
  })

  let metaPurchase = null as Awaited<ReturnType<typeof runMetaPurchaseAfterOrderComplete>>
  if (isPgConfigured()) {
    try {
      metaPurchase = await runMetaPurchaseAfterOrderComplete({
        partnerId: partner.partnerId,
        order: done.order,
        request,
        externalId: thread.linkedUserId || thread.guestAccountId,
      })
    } catch (e) {
      console.warn('[order PATCH] meta purchase', e)
    }
  }

  return NextResponse.json({
    ok: true,
    order: stripInternalOrderSource(done.order as unknown as Record<string, unknown>),
    catalog_items: isPgConfigured() ? await loadOrderCatalogContentItems(partner.partnerId, done.order) : [],
    ...(metaPurchase ? { metaPurchase } : {}),
  })
}
