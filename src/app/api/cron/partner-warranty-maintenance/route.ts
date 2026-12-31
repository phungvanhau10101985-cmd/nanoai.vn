import { NextRequest, NextResponse } from 'next/server'
import { processDueMaintenanceWarrantyRemindersFromPg } from '@/lib/db/messaging-partner-warranty-pg'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const secret = process.env.MESSAGING_PARTNER_AI_CRON_SECRET?.trim()
  if (secret) {
    const auth = request.headers.get('authorization') || ''
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }
  const processed = await processDueMaintenanceWarrantyRemindersFromPg(80)
  return NextResponse.json({ ok: true, processed })
}
