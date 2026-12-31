import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import {
  fetchPartnerSiteBusinessProfileFromPg,
  savePartnerSiteBusinessProfileToPg,
} from '@/lib/db/partner-site-business-profile-pg'
import { fetchPartnerWebsiteByPartnerIdPg } from '@/lib/db/messaging-partner-websites-pg'
import { assertPartnerDashboardAccess } from '@/lib/partner-website/partner-website-auth'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'website_editor')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const loaded = await fetchPartnerSiteBusinessProfileFromPg(partnerId)
  if (!loaded) {
    return NextResponse.json({ error: 'Không tìm thấy hồ sơ doanh nghiệp.' }, { status: 404 })
  }

  return NextResponse.json({
    ok: true,
    partnerId: loaded.partnerId,
    partnerSlug: loaded.partnerSlug,
    siteSlug: loaded.siteSlug,
    industryKey: loaded.industryKey,
    profile: loaded.profile,
    paymentBankHint: loaded.paymentBankHint,
  })
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ partnerId: string }> }) {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

  const { partnerId } = await ctx.params
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'website_editor')
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status })

  const body = (await req.json().catch(() => null)) as { profile?: unknown } | null
  if (!body || !body.profile || typeof body.profile !== 'object') {
    return NextResponse.json({ error: 'Dữ liệu hồ sơ không hợp lệ.' }, { status: 400 })
  }

  const saved = await savePartnerSiteBusinessProfileToPg({
    partnerId,
    profile: body.profile,
  })
  if (!saved) {
    return NextResponse.json({ error: 'Không thể lưu hồ sơ doanh nghiệp.' }, { status: 500 })
  }

  const website = await fetchPartnerWebsiteByPartnerIdPg(partnerId).catch(() => null)

  return NextResponse.json({
    ok: true,
    profile: saved.profile,
    industryKey: saved.industryKey,
    paymentBankHint: saved.paymentBankHint,
    website,
  })
}
