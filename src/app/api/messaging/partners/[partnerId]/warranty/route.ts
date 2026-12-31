import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import {
  issuePartnerWarrantyCardFromPg,
  listPartnerWarrantyForAdminFromPg,
  updatePartnerWarrantyTicketForAdminFromPg,
  type PartnerWarrantyTicketStatus,
} from '@/lib/db/messaging-partner-warranty-pg'
import { assertPartnerDashboardAccess } from '@/lib/partner-website/partner-website-auth'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const data = await listPartnerWarrantyForAdminFromPg(partnerId)
  return NextResponse.json({ ok: true, ...data })
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })

  const card = await issuePartnerWarrantyCardFromPg({
    partnerId,
    inventoryId: typeof body.inventoryId === 'string' ? body.inventoryId : null,
    orderId: typeof body.orderId === 'string' ? body.orderId : null,
    serialNumber: typeof body.serialNumber === 'string' ? body.serialNumber : null,
    productName: String(body.productName ?? '').trim() || 'Thiết bị cơ khí',
    sku: String(body.sku ?? ''),
    modelCode: String(body.modelCode ?? ''),
    imageUrl: String(body.imageUrl ?? ''),
    customerName: String(body.customerName ?? ''),
    customerPhone: String(body.customerPhone ?? ''),
    customerEmail: String(body.customerEmail ?? ''),
    orderCode: String(body.orderCode ?? ''),
    warrantyMonths: body.warrantyMonths != null ? Number(body.warrantyMonths) : 12,
    warrantyTerms: typeof body.warrantyTerms === 'string' ? body.warrantyTerms : undefined,
    maintenanceIntervalDays:
      body.maintenanceIntervalDays != null ? Number(body.maintenanceIntervalDays) : null,
    activateNow: body.activateNow !== false,
    notes: String(body.notes ?? ''),
  })

  if (!card) return NextResponse.json({ error: 'Failed to issue warranty card' }, { status: 500 })
  return NextResponse.json({ ok: true, card })
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'orders')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const ticketId = String(body?.ticketId ?? '').trim()
  const status = String(body?.status ?? '').trim() as PartnerWarrantyTicketStatus
  if (!ticketId || !status) {
    return NextResponse.json({ error: 'Missing ticketId or status' }, { status: 400 })
  }

  const updated = await updatePartnerWarrantyTicketForAdminFromPg({
    partnerId,
    ticketId,
    status,
    diagnosisNote: typeof body?.diagnosisNote === 'string' ? body.diagnosisNote : undefined,
    resolutionNote: typeof body?.resolutionNote === 'string' ? body.resolutionNote : undefined,
    replacedPartsNote: typeof body?.replacedPartsNote === 'string' ? body.replacedPartsNote : undefined,
    estimatedCostAmount:
      body?.estimatedCostAmount != null ? Number(body.estimatedCostAmount) : undefined,
    technicianName: typeof body?.technicianName === 'string' ? body.technicianName : undefined,
    returnTrackingCode:
      typeof body?.returnTrackingCode === 'string' ? body.returnTrackingCode : undefined,
    timelineNote: typeof body?.timelineNote === 'string' ? body.timelineNote : undefined,
  })

  if (!updated) return NextResponse.json({ error: 'Ticket not found' }, { status: 404 })
  return NextResponse.json({ ok: true, ticket: updated })
}
