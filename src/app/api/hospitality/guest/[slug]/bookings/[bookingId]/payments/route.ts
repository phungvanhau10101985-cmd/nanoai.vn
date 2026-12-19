import { NextRequest, NextResponse } from 'next/server'
import {
  createHospitalityPaymentPg,
  hospitalityBookingBelongsToConversationPg,
} from '@/lib/db/hospitality-pg'
import { resolveHospitalityPartnerBySlug } from '@/lib/hospitality/hospitality-partner-resolver'
import {
  resolveHospitalityGuestIdentity,
  upsertHospitalityGuestAccountForGoogleIdentity,
} from '@/lib/hospitality/hospitality-guest-identity'
import { fetchHospitalityGuestConversationId } from '@/lib/hospitality/hospitality-conversation-service'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Guest payment intent endpoint — chỉ tạo bản ghi 'pending' cho chính booking của khách.
 * KHÔNG BAO GIỜ chấp nhận status='paid' từ phía khách; xác nhận thanh toán phải qua webhook
 * đã ký hoặc API quản trị của chủ cơ sở lưu trú.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string; bookingId: string }> }) {
  const { slug, bookingId } = await ctx.params
  const partner = await resolveHospitalityPartnerBySlug(slug)
  if (!partner) {
    return NextResponse.json({ error: 'PARTNER_NOT_FOUND' }, { status: 404 })
  }

  const identity = await resolveHospitalityGuestIdentity(req, { mint: false })
  let effectiveExternalThreadId = identity.externalThreadId
  if (identity.user?.id) {
    const accountId = await upsertHospitalityGuestAccountForGoogleIdentity(partner.id, req, identity.user)
    if (accountId) effectiveExternalThreadId = accountId
  }
  const convId = effectiveExternalThreadId
    ? await fetchHospitalityGuestConversationId(partner.id, effectiveExternalThreadId)
    : null
  if (!convId) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }
  const ownsBooking = await hospitalityBookingBelongsToConversationPg(partner.id, bookingId, convId)
  if (!ownsBooking) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
  }

  let body: {
    provider?: string
    amount?: number
    currency?: string
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: 'BAD_JSON' }, { status: 400 })
  }

  const amount = Number(body.amount ?? 0)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
    return NextResponse.json({ error: 'INVALID_AMOUNT' }, { status: 400 })
  }

  const ok = await createHospitalityPaymentPg({
    partner_id: partner.id,
    booking_id: bookingId,
    provider: String(body.provider ?? 'manual').slice(0, 40),
    provider_txn_id: null,
    amount: Math.round(amount),
    currency: body.currency ? String(body.currency).slice(0, 8) : 'VND',
    status: 'pending',
    raw_payload: { source: 'guest_payment_intent' },
  })
  if (!ok) return NextResponse.json({ error: 'PAYMENT_CREATE_FAILED' }, { status: 400 })
  return NextResponse.json({ ok: true, status: 'pending' })
}
