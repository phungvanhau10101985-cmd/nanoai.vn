import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import {
  getClientIpFromRequest,
  getRateLimitRetryAfterSec,
  isRateLimited,
} from '@/lib/api/simple-ip-rate-limit'
import { fetchMessagingPartnerAiImageSearchAuthFromPg } from '@/lib/db/messaging-partner-ai-settings-pg'
import {
  fetchPartnerIdsMatchingExternalSourceHostFromPg,
  fetchPartnerInventoryExternalSyncSettingsFromPg,
} from '@/lib/db/messaging-partner-inventory-external-sync-pg'
import { fetchMessagingPartnerByIdFromPg, isMessagingPartnerInboundOpen } from '@/lib/db/messaging-partners-pg'
import { isPgConfigured } from '@/lib/db/pool'
import { enqueueImmediateExternalCatalogSync } from '@/lib/messaging/partner-inventory-external-catalog-sync'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const PARTNER_ID_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function secretMatches(stored: string | null | undefined, bearer: string): boolean {
  const cleanStored = (stored ?? '').trim()
  if (!cleanStored || !bearer) return false
  try {
    const a = Buffer.from(cleanStored, 'utf8')
    const b = Buffer.from(bearer, 'utf8')
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}

function cronSecretMatches(bearer: string): boolean {
  const envSecrets = [
    process.env.MESSAGING_EXTERNAL_CATALOG_CRON_SECRET,
    process.env.MESSAGING_INVENTORY_EMBED_CRON_SECRET,
    process.env.CRON_SECRET,
  ]
  return envSecrets.some((s) => secretMatches(s, bearer))
}

/**
 * Nhận tín hiệu báo kho sản phẩm vừa thay đổi từ `188.com.vn` / `vp8.vn` / web đối tác
 * và kích hoạt đồng bộ gia tăng (`updated_since`) ngay lập tức ở nền.
 *
 * Auth: dùng cùng khóa `Authorization: Bearer <NANOAI_BEARER_TOKEN>` (`image_search_api_secret`)
 * đã khai báo sẵn trên backend 188 / vp8.
 */
export async function POST(req: Request, ctx: { params: Promise<{ partnerId: string }> }) {
  const { partnerId } = await ctx.params
  if (!PARTNER_ID_UUID_RE.test(partnerId)) {
    return NextResponse.json({ error: 'Invalid partner id.', code: 'INVALID_PARTNER_ID' }, { status: 400 })
  }

  const ip = getClientIpFromRequest(req)
  const rlKey = `inventory-external-sync-notify:${ip}:${partnerId}`
  if (isRateLimited(rlKey, 120, 60_000)) {
    const retry = getRateLimitRetryAfterSec(rlKey)
    return NextResponse.json(
      { error: 'Too many requests.', code: 'RATE_LIMIT', retry_after_sec: retry },
      { status: 429, headers: { 'Retry-After': String(retry) } }
    )
  }

  const authz = req.headers.get('authorization')?.trim() ?? ''
  const m = /^Bearer\s+(.+)$/i.exec(authz)
  const bearer = m?.[1]?.trim() ?? ''
  if (!bearer) {
    return NextResponse.json(
      { error: 'Missing Authorization: Bearer <api_key>.', code: 'MISSING_AUTH' },
      { status: 401 }
    )
  }

  if (!isPgConfigured()) {
    return NextResponse.json(
      { error: 'Server database is not configured.', code: 'DB_NOT_CONFIGURED' },
      { status: 503 }
    )
  }

  const partner = await fetchMessagingPartnerByIdFromPg(partnerId)
  if (!partner) {
    return NextResponse.json({ error: 'Shop not found.', code: 'SHOP_NOT_FOUND' }, { status: 404 })
  }
  if (!isMessagingPartnerInboundOpen(partner)) {
    return NextResponse.json(
      { error: 'Shop is not active.', code: 'SHOP_INACTIVE' },
      { status: 403 }
    )
  }

  let authorized = cronSecretMatches(bearer)
  if (!authorized) {
    const aiAuth = await fetchMessagingPartnerAiImageSearchAuthFromPg(partnerId)
    if (aiAuth && secretMatches(aiAuth.image_search_api_secret, bearer)) {
      authorized = true
    }
  }
  if (!authorized) {
    return NextResponse.json({ error: 'Invalid API key.', code: 'INVALID_KEY' }, { status: 401 })
  }

  let source = ''
  let reason = 'product_changed'
  try {
    const raw = await req.text()
    if (raw.trim()) {
      const parsed = JSON.parse(raw) as { source?: unknown; reason?: unknown }
      if (typeof parsed?.source === 'string') source = parsed.source.trim().slice(0, 500)
      if (typeof parsed?.reason === 'string' && parsed.reason.trim()) {
        reason = parsed.reason.trim().slice(0, 120)
      }
    }
  } catch {
    /* body là tùy chọn */
  }

  const targetPartners = new Set<string>()
  const ownSettings = await fetchPartnerInventoryExternalSyncSettingsFromPg(partnerId)
  if (ownSettings?.products_list_url?.trim()) {
    targetPartners.add(partnerId)
    if (!source) source = ownSettings.products_list_url.trim()
  }
  if (source) {
    const matched = await fetchPartnerIdsMatchingExternalSourceHostFromPg(source, 20)
    for (const pid of matched) targetPartners.add(pid)
  }

  const queued = enqueueImmediateExternalCatalogSync(Array.from(targetPartners))
  return NextResponse.json(
    {
      ok: true,
      reason,
      queued_partners: queued.length,
    },
    { status: 202 }
  )
}
