import { NextRequest, NextResponse } from 'next/server'
import {
  convertPartnerQuotationToOrderFromPg,
  fetchPartnerQuotationByTokenFromPg,
} from '@/lib/db/messaging-partner-quotations-pg'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: NextRequest,
  ctx: { params: Promise<{ slug: string; token: string }> }
) {
  const { slug, token } = await ctx.params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return NextResponse.json({ error: 'Shop not found' }, { status: 404 })

  const quotation = await fetchPartnerQuotationByTokenFromPg(shop.partnerId, token)
  if (!quotation) return NextResponse.json({ error: 'Quotation not found' }, { status: 404 })

  return NextResponse.json({ ok: true, quotation })
}

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ slug: string; token: string }> }
) {
  const { slug, token } = await ctx.params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return NextResponse.json({ error: 'Shop not found' }, { status: 404 })

  const body = (await request.json().catch(() => ({}))) as { shippingAddress?: string }
  const converted = await convertPartnerQuotationToOrderFromPg({
    partnerId: shop.partnerId,
    shopDisplayName: shop.site.partnerDisplayName || shop.site.title,
    publicToken: token,
    shippingAddressOverride: body.shippingAddress,
  })

  if (!converted.ok) {
    return NextResponse.json({ error: converted.error }, { status: 400 })
  }

  return NextResponse.json({
    ok: true,
    orderId: converted.orderId,
    depositRequired: converted.depositRequired,
  })
}
