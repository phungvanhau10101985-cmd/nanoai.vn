import { NextRequest, NextResponse } from 'next/server'
import { resolveHospitalityPartnerBySlug } from '@/lib/hospitality/hospitality-partner-resolver'
import { createHospitalityHoldPg } from '@/lib/db/hospitality-pg'
import {
  applyHospitalityGuestIdentityToResponse,
  resolveHospitalityGuestIdentity,
  upsertHospitalityGuestAccountForGoogleIdentity,
} from '@/lib/hospitality/hospitality-guest-identity'
import { ensureHospitalityConversation } from '@/lib/hospitality/hospitality-conversation-service'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const partner = await resolveHospitalityPartnerBySlug(slug)
  if (!partner) {
    return NextResponse.json({ error: 'PARTNER_NOT_FOUND' }, { status: 404 })
  }

  let body: {
    room_type_id?: string
    customer_name?: string
    customer_phone?: string
    guests?: number
    checkin_at?: string
    checkout_at?: string
    expires_minutes?: number
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: 'BAD_JSON' }, { status: 400 })
  }

  const identity = await resolveHospitalityGuestIdentity(req, { mint: true })
  let effectiveExternalThreadId = identity.externalThreadId
  let effectiveGuestAccountId = identity.guestAccountId
  if (identity.user?.id) {
    const accountId = await upsertHospitalityGuestAccountForGoogleIdentity(partner.id, req, identity.user)
    if (accountId) {
      effectiveGuestAccountId = accountId
      effectiveExternalThreadId = accountId
    }
  }
  const ensured = await ensureHospitalityConversation({
    partnerId: partner.id,
    channel: 'widget',
    externalThreadId: effectiveExternalThreadId,
    customerName: body.customer_name ? String(body.customer_name).trim().slice(0, 120) : null,
    linkedUserId: identity.user?.id ?? null,
  })
  if ('error' in ensured) {
    return NextResponse.json({ error: 'CREATE_HOLD_FAILED' }, { status: 400 })
  }

  const guests = Math.max(1, Math.min(20, Math.floor(Number(body.guests ?? 1) || 1)))
  const expiresMinutes = Math.max(5, Math.min(30, Math.floor(Number(body.expires_minutes ?? 15) || 15)))
  const hold = await createHospitalityHoldPg({
    partner_id: partner.id,
    room_type_id: String(body.room_type_id ?? ''),
    conversation_id: ensured.conversationId,
    customer_name: body.customer_name ? String(body.customer_name).slice(0, 120) : null,
    customer_phone: body.customer_phone ? String(body.customer_phone).slice(0, 40) : null,
    guests,
    checkin_at: String(body.checkin_at ?? ''),
    checkout_at: String(body.checkout_at ?? ''),
    expires_minutes: expiresMinutes,
  })
  if (!hold) return NextResponse.json({ error: 'CREATE_HOLD_FAILED' }, { status: 400 })
  const res = NextResponse.json({ ok: true, hold })
  applyHospitalityGuestIdentityToResponse(res, req, {
    newSessionId: identity.newSessionId,
    user: identity.user ?? null,
    effectiveExternalThreadId,
    effectiveGuestAccountId,
  })
  return res
}
