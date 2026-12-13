import { NextRequest, NextResponse } from 'next/server'

import { isPgConfigured } from '@/lib/db/pool'
import { processHangDatMoiAutofillFromNanoai } from '@/lib/messaging/google-sheets-hang-dat-moi-autofill'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

function authorized(request: NextRequest): boolean {
  const header = request.headers.get('authorization')?.trim() ?? ''
  if (!header.startsWith('Bearer ')) return false
  const token = header.slice('Bearer '.length).trim()
  if (!token) return false
  return [
    process.env.GOOGLE_SHEETS_HANG_DAT_MOI_CRON_SECRET,
    process.env.CRON_SECRET,
    process.env.MESSAGING_PARTNER_AI_CRON_SECRET,
  ]
    .map((v) => v?.trim())
    .filter(Boolean)
    .includes(token)
}

/**
 * Chạy một vòng backfill/autofill tay phía NanoAI (giống `POST /sync/google-sheet-hang-dat-moi-autofill` bên 188).
 */
export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }
  if (!isPgConfigured()) {
    return NextResponse.json({ ok: false, error: 'database_unavailable' }, { status: 503 })
  }
  const result = await processHangDatMoiAutofillFromNanoai({
    forceFullScan: true,
    ignoreEnabledFlag: true,
  })
  return NextResponse.json(result, { status: result.ok ? 200 : 500 })
}

export async function GET(request: NextRequest) {
  return POST(request)
}
