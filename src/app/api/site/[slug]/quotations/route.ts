import { NextRequest, NextResponse } from 'next/server'
import {
  createPartnerQuotationFromPg,
  type PartnerQuotationItemInput,
  type PartnerQuotationSource,
} from '@/lib/db/messaging-partner-quotations-pg'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return NextResponse.json({ error: 'Shop not found' }, { status: 404 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })

  const customerName = String(body.customerName ?? '').trim()
  const customerPhone = String(body.customerPhone ?? '').trim()
  if (!customerName || !customerPhone) {
    return NextResponse.json(
      { error: 'Vui lòng nhập Họ tên người liên hệ và Số điện thoại / Zalo.' },
      { status: 400 }
    )
  }

  const rawItems = Array.isArray(body.items) ? body.items : []
  const items: PartnerQuotationItemInput[] = rawItems
    .map((x) => {
      if (!x || typeof x !== 'object') return null
      const rec = x as Record<string, unknown>
      const productName = String(rec.productName ?? '').trim()
      if (!productName && !rec.inventoryId && !rec.sku) return null
      return {
        inventoryId: typeof rec.inventoryId === 'string' ? rec.inventoryId : null,
        sku: typeof rec.sku === 'string' ? rec.sku : null,
        productName: productName || 'Thiết bị / Vật tư yêu cầu báo giá',
        specSummary: typeof rec.specSummary === 'string' ? rec.specSummary : '',
        unitLabel: typeof rec.unitLabel === 'string' ? rec.unitLabel : '',
        imageUrl: typeof rec.imageUrl === 'string' ? rec.imageUrl : '',
        quantity: Math.max(1, Math.floor(Number(rec.quantity) || 1)),
        note: typeof rec.note === 'string' ? rec.note : '',
      }
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))

  if (items.length === 0) {
    return NextResponse.json(
      { error: 'Vui lòng thêm ít nhất 1 máy móc hoặc vật tư cần báo giá.' },
      { status: 400 }
    )
  }

  const rawSource = String(body.source ?? 'storefront_rfq').trim()
  const source: PartnerQuotationSource =
    rawSource === 'pdp_rfq' || rawSource === 'cart_rfq' || rawSource === 'chat_ai'
      ? rawSource
      : 'storefront_rfq'

  const created = await createPartnerQuotationFromPg({
    partnerId: shop.partnerId,
    source,
    status: 'rfq_new',
    customerName,
    customerPhone,
    customerEmail: String(body.customerEmail ?? '').trim(),
    companyName: String(body.companyName ?? '').trim(),
    companyTaxCode: String(body.companyTaxCode ?? '').trim(),
    companyAddress: String(body.companyAddress ?? '').trim(),
    customerNote: String(body.customerNote ?? '').trim(),
    vatPercent: body.vatPercent != null ? Number(body.vatPercent) : 8,
    items,
  })

  if (!created) {
    return NextResponse.json({ error: 'Không thể khởi tạo yêu cầu báo giá.' }, { status: 500 })
  }

  return NextResponse.json({
    ok: true,
    quotation: {
      id: created.id,
      quoteNumber: created.quoteNumber,
      publicToken: created.publicToken,
      status: created.status,
      totalAmount: created.totalAmount,
    },
  })
}
