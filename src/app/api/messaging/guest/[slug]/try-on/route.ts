import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import { resolveFashionMessagingPartnerBySlug } from '@/lib/messaging/resolve-active-messaging-partner'
import { buildSinglePersonPrompt } from '@/lib/try-on/try-on-prompts'
import { runVirtualTryOnPipeline } from '@/lib/try-on/run-virtual-try-on-pipeline'
import { imageChargeFromForm, parseFluxImageQuality } from '@/lib/ai/image-engine'
import { getClientIpFromRequest } from '@/lib/api/simple-ip-rate-limit'
import { resolveAuthUserEmail } from '@/lib/email/account-notification-email'
import { reportCustomerError } from '@/lib/errors/customer-error-report-pg'
import { readSafeOutboundBuffer, safeOutboundFetch } from '@/lib/security/safe-outbound-url'

export const dynamic = 'force-dynamic'
export const maxDuration = 120
const CHAT_TRY_ON_COST_2K = 1
const MAX_GARMENTS = 4

const MAX_TRY_ON_IMAGE_BYTES = 15 * 1024 * 1024
const ALLOWED_TRY_ON_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'])

function isAllowedTryOnMime(raw: string): boolean {
  const norm = String(raw || '').split(';')[0]?.trim().toLowerCase() || ''
  return ALLOWED_TRY_ON_MIMES.has(norm)
}

function isHttpImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value)
}

async function resolvePartner(slug: string) {
  const active = await resolveFashionMessagingPartnerBySlug(slug)
  if (!active) return { error: 'not_found' as const }
  return { partnerId: active.id }
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const auth = await getUserForCreditAction('Unauthorized')
  if ('error' in auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const user = auth.user

  const partner = await resolvePartner(slug)
  if ('error' in partner) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data.' }, { status: 400 })
  }

  const userImage = formData.get('userImage')
  const garmentImages: File[] = []
  const garmentUrls: string[] = []
  const countRaw = formData.get('garmentCount')
  const count = countRaw != null ? parseInt(String(countRaw), 10) : NaN
  if (Number.isFinite(count) && count > 0) {
    for (let i = 0; i < Math.min(count, MAX_GARMENTS); i++) {
      const f = formData.get(`garmentImage${i}`)
      if (f instanceof File && f.size > 0) garmentImages.push(f)
      const u = formData.get(`garmentUrl${i}`)
      if (typeof u === 'string' && u.trim()) garmentUrls.push(u.trim())
    }
  } else {
    for (let i = 0; i < MAX_GARMENTS; i++) {
      const f = formData.get(`garmentImage${i}`)
      if (f instanceof File && f.size > 0) garmentImages.push(f)
      const u = formData.get(`garmentUrl${i}`)
      if (typeof u === 'string' && u.trim()) garmentUrls.push(u.trim())
    }
  }
  if (!(userImage instanceof File) || userImage.size <= 0) {
    return NextResponse.json({ error: 'Missing user image.' }, { status: 400 })
  }
  if (garmentImages.length === 0 && garmentUrls.length === 0) {
    return NextResponse.json({ error: 'Missing garment image.' }, { status: 400 })
  }
  if (userImage.size > MAX_TRY_ON_IMAGE_BYTES || garmentImages.some((g) => g.size > MAX_TRY_ON_IMAGE_BYTES)) {
    return NextResponse.json({ error: 'Image too large (max 15MB).' }, { status: 413 })
  }
  if (!isAllowedTryOnMime(userImage.type) || garmentImages.some((g) => !isAllowedTryOnMime(g.type))) {
    return NextResponse.json({ error: 'Unsupported image type.' }, { status: 400 })
  }
  if (garmentUrls.some((u) => !isHttpImageUrl(u))) {
    return NextResponse.json({ error: 'Unsupported garment URL.' }, { status: 400 })
  }

  const garmentImagesFromUrl: File[] = []
  try {
    for (const [idx, url] of garmentUrls.entries()) {
      const res = await safeOutboundFetch(url, {
        signal: AbortSignal.timeout(15_000),
        timeoutMs: 15_000,
        headers: { Accept: 'image/jpeg,image/png,image/webp,image/gif' },
      })
      if (!res.ok) {
        return NextResponse.json({ error: 'Could not load garment image from URL.' }, { status: 400 })
      }
      const rawMime = (res.headers.get('content-type') || '').split(';')[0]?.trim().toLowerCase() || ''
      if (!isAllowedTryOnMime(rawMime)) {
        await res.body?.cancel().catch(() => undefined)
        return NextResponse.json({ error: 'Unsupported garment image URL type.' }, { status: 400 })
      }
      const buf = await readSafeOutboundBuffer(res, MAX_TRY_ON_IMAGE_BYTES)
      const ext = rawMime.includes('png')
        ? 'png'
        : rawMime.includes('webp')
          ? 'webp'
          : rawMime.includes('gif')
            ? 'gif'
            : 'jpg'
      garmentImagesFromUrl.push(new File([new Uint8Array(buf)], `garment-url-${idx}.${ext}`, { type: rawMime }))
    }
  } catch {
    return NextResponse.json({ error: 'Could not load garment image from URL.' }, { status: 400 })
  }

  const allGarments = [...garmentImages, ...garmentImagesFromUrl].slice(0, MAX_GARMENTS)

  const imageQualityRaw = String(formData.get('imageQuality') ?? '2K')
  const imageQuality = parseFluxImageQuality(imageQualityRaw)
  const prompt = buildSinglePersonPrompt('female', '', garmentImages.length)
  const geminiCost = imageQuality === '4K' ? CHAT_TRY_ON_COST_2K * 2.2 : CHAT_TRY_ON_COST_2K
  const charge = imageChargeFromForm(formData, geminiCost)
  if (charge.error) {
    return NextResponse.json({ error: charge.error }, { status: 400 })
  }
  const cost = charge.cost

  const pipe = await runVirtualTryOnPipeline({
    billingUserId: user.id,
    prompt,
    cost,
    imageQuality,
    userImage,
    garmentFilesOrdered: allGarments,
    engine: charge.engine,
    gptQuality: charge.gptQuality,
  })

  if ('error' in pipe) {
    const lowCredit = /Không đủ credits/i.test(pipe.error)
    if (!lowCredit) {
      void reportCustomerError({
        source: 'server',
        path: request.headers.get('referer')?.replace(/^https?:\/\/[^/]+/i, '') || `/site/${slug}`,
        title: 'Thử đồ shop thất bại',
        message: pipe.error,
        userId: user.id,
        userEmail: resolveAuthUserEmail(user),
        ip: getClientIpFromRequest(request),
        userAgent: request.headers.get('user-agent'),
        meta: { api: `/api/messaging/guest/${slug}/try-on`, partnerId: partner.partnerId, engine: charge.engine },
      })
    }
    return NextResponse.json({ error: pipe.error }, { status: lowCredit ? 402 : 422 })
  }

  return NextResponse.json({
    ok: true,
    resultUrl: pipe.resultUrl,
    historyId: pipe.historyId,
    deductedCredits: cost,
    creditsRemaining: pipe.creditsRemaining,
  })
}

