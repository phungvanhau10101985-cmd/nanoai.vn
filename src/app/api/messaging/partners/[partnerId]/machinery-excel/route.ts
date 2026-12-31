import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import {
  buildMachineryInventoryExcelTemplateBuffer,
  parseMachineryInventoryExcelBuffer,
  upsertMachineryExcelRowsToPg,
} from '@/lib/messaging/partner-inventory-machinery-excel'
import { assertPartnerDashboardAccess } from '@/lib/partner-website/partner-website-auth'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'inventory_products')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const buf = buildMachineryInventoryExcelTemplateBuffer()
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="mau-nhap-kho-co-khi-vat-tu.xlsx"',
    },
  })
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'inventory_products')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const formData = await req.formData().catch(() => null)
  const file = formData?.get('file')
  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: 'Missing Excel file upload' }, { status: 400 })
  }
  const buffer = Buffer.from(await file.arrayBuffer())
  const rows = parseMachineryInventoryExcelBuffer(buffer)
  if (rows.length === 0) {
    return NextResponse.json({ error: 'File Excel không có dòng dữ liệu hợp lệ.' }, { status: 400 })
  }
  const result = await upsertMachineryExcelRowsToPg(partnerId, rows)
  return NextResponse.json({ ok: true, parsed: rows.length, upserted: result.upserted })
}
