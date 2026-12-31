import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import {
  createPartnerQuotationFromPg,
  listPartnerQuotationsForAdminFromPg,
  type PartnerQuotationItemInput,
} from '@/lib/db/messaging-partner-quotations-pg'
import { assertPartnerDashboardAccess } from '@/lib/partner-website/partner-website-auth'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const status = req.nextUrl.searchParams.get('status') || undefined
  const quotations = await listPartnerQuotationsForAdminFromPg(partnerId, { status, limit: 80 })
  return NextResponse.json({ ok: true, quotations })
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })

  const rawItems = Array.isArray(body.items) ? body.items : []
  const items: PartnerQuotationItemInput[] = rawItems
    .map((x) => {
      if (!x || typeof x !== 'object') return null
      const r = x as Record<string, unknown>
      return {
        inventoryId: typeof r.inventoryId === 'string' ? r.inventoryId : null,
        sku: typeof r.sku === 'string' ? r.sku : '',
        productName: String(r.productName ?? '').trim() || 'Thiết bị cơ khí',
        specSummary: String(r.specSummary ?? ''),
        unitLabel: String(r.unitLabel ?? 'Cái'),
        imageUrl: String(r.imageUrl ?? ''),
        quantity: Math.max(1, Math.floor(Number(r.quantity) || 1)),
        unitPrice: Number(r.unitPrice ?? 0),
        discountAmount: Number(r.discountAmount ?? 0),
        warrantyMonths: r.warrantyMonths != null ? Number(r.warrantyMonths) : null,
        note: String(r.note ?? ''),
      }
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))

  if (items.length === 0) {
    return NextResponse.json({ error: 'Cần ít nhất 1 sản phẩm trong báo giá.' }, { status: 400 })
  }

  const created = await createPartnerQuotationFromPg({
    partnerId,
    source: 'admin_manual',
    status: 'sent',
    customerName: String(body.customerName ?? ''),
    customerPhone: String(body.customerPhone ?? ''),
    customerEmail: String(body.customerEmail ?? ''),
    companyName: String(body.companyName ?? ''),
    companyTaxCode: String(body.companyTaxCode ?? ''),
    companyAddress: String(body.companyAddress ?? ''),
    adminNote: String(body.adminNote ?? ''),
    vatPercent: body.vatPercent != null ? Number(body.vatPercent) : 8,
    discountAmount: body.discountAmount != null ? Number(body.discountAmount) : 0,
    shippingFeeAmount: body.shippingFeeAmount != null ? Number(body.shippingFeeAmount) : 0,
    depositPercent: body.depositPercent != null ? Number(body.depositPercent) : 30,
    paymentTerms: typeof body.paymentTerms === 'string' ? body.paymentTerms : undefined,
    deliveryTerms: typeof body.deliveryTerms === 'string' ? body.deliveryTerms : undefined,
    warrantyTerms: typeof body.warrantyTerms === 'string' ? body.warrantyTerms : undefined,
    validDays: body.validDays != null ? Number(body.validDays) : 14,
    items,
  })

  if (!created) return NextResponse.json({ error: 'Failed to create quotation' }, { status: 500 })
  return NextResponse.json({ ok: true, quotation: created })
}
