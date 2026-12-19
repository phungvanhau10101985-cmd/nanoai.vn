import { NextRequest, NextResponse } from 'next/server'
import {
  createHospitalityBookingFromHoldPg,
  fetchHospitalityBookingsForConversationPg,
} from '@/lib/db/hospitality-pg'
import { resolvePmsConnector } from '@/lib/hospitality/pms-connector'
import { resolveHospitalityPartnerBySlug } from '@/lib/hospitality/hospitality-partner-resolver'
import {
  applyHospitalityGuestIdentityToResponse,
  resolveHospitalityGuestIdentity,
  upsertHospitalityGuestAccountForGoogleIdentity,
} from '@/lib/hospitality/hospitality-guest-identity'
import { fetchHospitalityGuestConversationId } from '@/lib/hospitality/hospitality-conversation-service'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const partner = await resolveHospitalityPartnerBySlug(slug)
  if (!partner) {
    return NextResponse.json({ error: 'PARTNER_NOT_FOUND' }, { status: 404 })
  }

  const identity = await resolveHospitalityGuestIdentity(req, { mint: false })
  let effectiveExternalThreadId = identity.externalThreadId
  let effectiveGuestAccountId = identity.guestAccountId
  if (identity.user?.id) {
    const accountId = await upsertHospitalityGuestAccountForGoogleIdentity(partner.id, req, identity.user)
    if (accountId) {
      effectiveGuestAccountId = accountId
      effectiveExternalThreadId = accountId
    }
  }

  const convId = effectiveExternalThreadId
    ? await fetchHospitalityGuestConversationId(partner.id, effectiveExternalThreadId)
    : null
  const bookings = convId ? await fetchHospitalityBookingsForConversationPg(partner.id, convId, 20) : []
  const res = NextResponse.json({ ok: true, bookings })
  applyHospitalityGuestIdentityToResponse(res, req, {
    newSessionId: identity.newSessionId,
    user: identity.user ?? null,
    effectiveExternalThreadId,
    effectiveGuestAccountId,
  })
  return res
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const partner = await resolveHospitalityPartnerBySlug(slug)
  if (!partner) {
    return NextResponse.json({ error: 'PARTNER_NOT_FOUND' }, { status: 404 })
  }
  let body: {
    hold_id?: string
    customer_name?: string
    customer_phone?: string
    customer_email?: string
    note?: string
    currency?: string
    pms_connector?: string
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: 'BAD_JSON' }, { status: 400 })
  }

  const identity = await resolveHospitalityGuestIdentity(req, { mint: false })
  let effectiveExternalThreadId = identity.externalThreadId
  let effectiveGuestAccountId = identity.guestAccountId
  if (identity.user?.id) {
    const accountId = await upsertHospitalityGuestAccountForGoogleIdentity(partner.id, req, identity.user)
    if (accountId) {
      effectiveGuestAccountId = accountId
      effectiveExternalThreadId = accountId
    }
  }
  const convId = effectiveExternalThreadId
    ? await fetchHospitalityGuestConversationId(partner.id, effectiveExternalThreadId)
    : null
  if (!convId) {
    return NextResponse.json({ error: 'SESSION_REQUIRED' }, { status: 401 })
  }

  const booking = await createHospitalityBookingFromHoldPg({
    partner_id: partner.id,
    hold_id: String(body.hold_id ?? ''),
    expected_conversation_id: convId,
    customer_name: String(body.customer_name ?? '').slice(0, 120),
    customer_phone: body.customer_phone ? String(body.customer_phone).slice(0, 40) : null,
    customer_email: body.customer_email ? String(body.customer_email).slice(0, 180) : null,
    note: body.note ? String(body.note).slice(0, 1000) : null,
    compute_price_from_room_type: true,
    currency: body.currency ?? 'VND',
    channel: 'widget',
  })
  if (!booking) return NextResponse.json({ error: 'CREATE_BOOKING_FAILED' }, { status: 400 })

  const pms = resolvePmsConnector(body.pms_connector ?? 'other')
  await pms.push(partner.id, {
    entity_type: 'booking',
    entity_id: booking.id,
    payload: { booking_id: booking.id, status: booking.status },
  })
  const res = NextResponse.json({ ok: true, booking })
  applyHospitalityGuestIdentityToResponse(res, req, {
    newSessionId: identity.newSessionId,
    user: identity.user ?? null,
    effectiveExternalThreadId,
    effectiveGuestAccountId,
  })
  return res
}
