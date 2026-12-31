import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import {
  fetchPartnerQuotationByIdForPartnerFromPg,
  updatePartnerQuotationForAdminFromPg,
  type PartnerQuotationItemInput,
  type PartnerQuotationStatus,
} from '@/lib/db/messaging-partner-quotations-pg'
import { assertPartnerDashboardAccess } from '@/lib/partner-website/partner-website-auth'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ partnerId: string; quotationId: string }> }
) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId, quotationId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const quotation = await fetchPartnerQuotationByIdForPartnerFromPg(partnerId, quotationId)
  if (!quotation) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true, quotation })
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ partnerId: string; quotationId: string }> }
) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId, quotationId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })

  const items: PartnerQuotationItemInput[] | undefined = Array.isArray(body.items)
    ? body.items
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
    : undefined

  const updated = await updatePartnerQuotationForAdminFromPg({
    partnerId,
    quotationId,
    status: typeof body.status === 'string' ? (body.status as PartnerQuotationStatus) : undefined,
    customerName: typeof body.customerName === 'string' ? body.customerName : undefined,
    customerPhone: typeof body.customerPhone === 'string' ? body.customerPhone : undefined,
    customerEmail: typeof body.customerEmail === 'string' ? body.customerEmail : undefined,
    companyName: typeof body.companyName === 'string' ? body.companyName : undefined,
    companyTaxCode: typeof body.companyTaxCode === 'string' ? body.companyTaxCode : undefined,
    companyAddress: typeof body.companyAddress === 'string' ? body.companyAddress : undefined,
    adminNote: typeof body.adminNote === 'string' ? body.adminNote : undefined,
    discountAmount: body.discountAmount != null ? Number(body.discountAmount) : undefined,
    vatPercent: body.vatPercent != null ? Number(body.vatPercent) : undefined,
    shippingFeeAmount: body.shippingFeeAmount != null ? Number(body.shippingFeeAmount) : undefined,
    depositPercent: body.depositPercent != null ? Number(body.depositPercent) : undefined,
    paymentTerms: typeof body.paymentTerms === 'string' ? body.paymentTerms : undefined,
    deliveryTerms: typeof body.deliveryTerms === 'string' ? body.deliveryTerms : undefined,
    warrantyTerms: typeof body.warrantyTerms === 'string' ? body.warrantyTerms : undefined,
    validUntil: body.validUntil !== undefined ? (body.validUntil as string | null) : undefined,
    items,
  })

  if (!updated) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true, quotation: updated })
}
