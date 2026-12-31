import { NextRequest, NextResponse } from 'next/server'
import {
  activatePartnerWarrantyCardPublicFromPg,
  createPartnerWarrantyTicketPublicFromPg,
  lookupPartnerWarrantyPublicFromPg,
} from '@/lib/db/messaging-partner-warranty-pg'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return NextResponse.json({ error: 'Shop not found' }, { status: 404 })

  const q = String(request.nextUrl.searchParams.get('q') ?? '').trim()
  if (q.length < 3) {
    return NextResponse.json(
      { error: 'Vui lòng nhập ít nhất 3 ký tự (Số điện thoại, Số Serial máy hoặc Mã phiếu).' },
      { status: 400 }
    )
  }

  const result = await lookupPartnerWarrantyPublicFromPg(shop.partnerId, q)
  return NextResponse.json({ ok: true, ...result })
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return NextResponse.json({ error: 'Shop not found' }, { status: 404 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })

  const action = String(body.action ?? 'create_ticket').trim()

  if (action === 'activate') {
    const customerName = String(body.customerName ?? '').trim()
    const customerPhone = String(body.customerPhone ?? '').trim()
    const serialOrToken = String(body.serialNumber ?? body.token ?? '').trim()
    if (!serialOrToken || !customerName || !customerPhone) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ Số Serial, Họ tên và Số điện thoại kích hoạt.' },
        { status: 400 }
      )
    }
    const activated = await activatePartnerWarrantyCardPublicFromPg({
      partnerId: shop.partnerId,
      serialOrToken,
      customerName,
      customerPhone,
      customerEmail: String(body.customerEmail ?? '').trim(),
    })
    if (!activated.ok) {
      return NextResponse.json({ error: activated.error }, { status: 400 })
    }
    return NextResponse.json({ ok: true, card: activated.card })
  }

  const customerName = String(body.customerName ?? '').trim()
  const customerPhone = String(body.customerPhone ?? '').trim()
  const issueDescription = String(body.issueDescription ?? '').trim()
  if (!customerName || !customerPhone || !issueDescription) {
    return NextResponse.json(
      { error: 'Vui lòng nhập Họ tên, Số điện thoại và Mô tả tình trạng lỗi / yêu cầu bảo dưỡng.' },
      { status: 400 }
    )
  }

  const rawService = String(body.serviceType ?? 'warranty')
  const rawMode = String(body.receiveMode ?? 'send_to_center')
  const mediaUrls = Array.isArray(body.mediaUrls)
    ? body.mediaUrls.filter((u): u is string => typeof u === 'string')
    : []

  const ticket = await createPartnerWarrantyTicketPublicFromPg({
    partnerId: shop.partnerId,
    serialNumber: String(body.serialNumber ?? '').trim(),
    productName: String(body.productName ?? '').trim(),
    customerName,
    customerPhone,
    customerEmail: String(body.customerEmail ?? '').trim(),
    customerAddress: String(body.customerAddress ?? '').trim(),
    serviceType:
      rawService === 'paid_repair' || rawService === 'maintenance' ? rawService : 'warranty',
    receiveMode:
      rawMode === 'remote_support' || rawMode === 'onsite_visit' ? rawMode : 'send_to_center',
    issueDescription,
    mediaUrls,
  })

  if (!ticket) {
    return NextResponse.json({ error: 'Không thể gửi phiếu yêu cầu kỹ thuật.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, ticket })
}
