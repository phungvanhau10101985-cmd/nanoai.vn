import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import {
  deleteImageLocJobFromPg,
  deleteTerminalImageLocJobsFromPg,
  fetchImageLocJobFromPg,
  fetchImageLocProductReportFromPg,
  fetchImageLocSettingsFromPg,
  imageLocSummaryFromPg,
  listImageLocCandidatesFromPg,
  listImageLocJobsFromPg,
  upsertImageLocLogoUrlFromPg,
  upsertImageLocSettingsFromPg,
} from '@/lib/db/messaging-partner-image-localization-pg'
import { buildImageLocAuthStatus } from '@/lib/messaging/image-localization/image-localization-auth'
import {
  cancelImageLocalizationJob,
  startImageLocalizationJob,
} from '@/lib/messaging/image-localization/job-runtime'
import {
  IMAGE_LOC_LANGUAGES,
  IMAGE_LOC_RESUMABLE_JOB_STATUSES,
  type ImageLocLanguage,
  type ImageLocStartPayload,
} from '@/lib/messaging/image-localization/image-localization-types'
import { ImageLocalizationError } from '@/lib/messaging/image-localization/gemini-adapter'
import { isOwnCdnUrl } from '@/lib/messaging/image-localization/image-localization-config'
import { fetchImageWith1688Bypass } from '@/lib/fetch-image-1688'
import { filenameFromProbeImageUrl, IMAGE_LOC_PROBE_MAX_BYTES, normalizeProbeImageUrl } from '@/lib/messaging/image-localization/probe-report'
import { normalizeBrandLogoTemplate } from '@/lib/messaging/image-localization/overlay-brand-logo'
import { assertPartnerDashboardAccess } from '@/lib/partner-website/partner-website-auth'
import { tryOnPublicUrlToStoragePath } from '@/lib/storage/try-on-public-upload'
import { deleteBunnyObjectForSource, partnerBunnyHostname, uploadPartnerBunnyObject } from '@/lib/storage/partner-bunny-cdn'
import { listImageLocProbeFolder, removeImageLocProbe, startImageLocProbe } from '@/lib/messaging/image-localization/probe-run'

export const maxDuration = 300
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ partnerId: string; path: string[] }> }

async function authorize(partnerId: string) {
  if (!isPgConfigured()) return { ok: false as const, status: 503, error: 'Database not configured', userId: '' }
  const auth = await getUserForCreditAction()
  if ('error' in auth) return { ok: false as const, status: 401, error: auth.error, userId: '' }
  const access = await assertPartnerDashboardAccess(auth.user.id, partnerId, 'inventory_image_loc')
  if (!access.ok) return { ok: false as const, status: access.status, error: access.error, userId: '' }
  return { ok: true as const, userId: auth.user.id }
}

function joinPath(parts: string[] | undefined): string {
  return (parts || []).map((p) => decodeURIComponent(p)).join('/')
}

function jsonError(detail: string, status = 400) {
  return NextResponse.json({ ok: false, error: detail, detail }, { status })
}

function boolParam(v: string | null, fallback = false): boolean {
  if (v == null) return fallback
  return !['0', 'false', 'no', 'off'].includes(v.trim().toLowerCase())
}

async function retirePreviousImageLocLogo(partnerId: string, previousLogoUrl: string | null, nextUrl?: string) {
  if (!previousLogoUrl || (nextUrl && previousLogoUrl === nextUrl)) return
  const host = await partnerBunnyHostname(partnerId)
  if (!isOwnCdnUrl(previousLogoUrl, host ? [host] : undefined)) return
  const storagePath = tryOnPublicUrlToStoragePath(previousLogoUrl)
  if (!storagePath) return
  await deleteBunnyObjectForSource(storagePath, previousLogoUrl, partnerId).catch(() => undefined)
}

async function persistNormalizedImageLocLogo(partnerId: string, logoBytes: Buffer): Promise<string> {
  const png = await normalizeBrandLogoTemplate(logoBytes)
  const path = `localized-images/${partnerId}/brand/logo-${Date.now()}.png`
  const { publicUrl } = await uploadPartnerBunnyObject(partnerId, path, png, 'image/png')
  const previousLogoUrl = (await fetchImageLocSettingsFromPg(partnerId)).logo_url
  await upsertImageLocLogoUrlFromPg(partnerId, publicUrl)
  await retirePreviousImageLocLogo(partnerId, previousLogoUrl, publicUrl)
  return publicUrl
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const { partnerId, path } = await ctx.params
  const auth = await authorize(partnerId)
  if (!auth.ok) return jsonError(auth.error, auth.status)
  const p = joinPath(path)
  const url = new URL(req.url)

  if (p === 'settings/gemini-auth') {
    const settings = await fetchImageLocSettingsFromPg(partnerId)
    return NextResponse.json({
      ...buildImageLocAuthStatus(settings.deepseek_off_peak_only),
      logo_url: settings.logo_url,
    })
  }

  if (p === 'summary') {
    return NextResponse.json(await imageLocSummaryFromPg(partnerId))
  }

  if (p === 'candidates') {
    const limit = Number(url.searchParams.get('limit') || '100')
    return NextResponse.json({ items: await listImageLocCandidatesFromPg(partnerId, limit) })
  }

  if (p === 'probes') {
    return NextResponse.json({ items: await listImageLocProbeFolder(partnerId) })
  }

  if (p === 'counterfeit') {
    const { listCounterfeitProducts } = await import('@/lib/messaging/image-localization/counterfeit-gate')
    const limit = Number(url.searchParams.get('limit') || '100')
    return NextResponse.json({ items: await listCounterfeitProducts(partnerId, limit) })
  }

  if (p === 'counterfeit/overview' || p === 'counterfeit/report') {
    const report = await import('@/lib/messaging/image-localization/counterfeit-report')
    try {
      if (p === 'counterfeit/overview') {
        return NextResponse.json(await report.counterfeitReportOverview(partnerId))
      }
      const status = String(url.searchParams.get('status') || 'unchecked')
      const allowed = ['unchecked', 'checked', 'clean', 'flagged'] as const
      const listStatus = (allowed as readonly string[]).includes(status) ? (status as (typeof allowed)[number]) : 'unchecked'
      return NextResponse.json(
        await report.counterfeitReportList(partnerId, {
          status: listStatus,
          page: Number(url.searchParams.get('page') || '1'),
          q: String(url.searchParams.get('q') || ''),
        })
      )
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: string }).code) : ''
      if (code === '42703') {
        return jsonError('Chưa có cột batch hàng giả. Chạy migration 20261130173000_partner_counterfeit_batch.sql.', 503)
      }
      throw error
    }
  }

  if (p === 'jobs') {
    const limit = Number(url.searchParams.get('limit') || '40')
    const activeOnly = boolParam(url.searchParams.get('active_only'), false)
    return NextResponse.json(await listImageLocJobsFromPg(partnerId, { limit, activeOnly }))
  }

  const jobGet = /^jobs\/([^/]+)$/.exec(p)
  if (jobGet) {
    const job = await fetchImageLocJobFromPg(partnerId, jobGet[1])
    if (!job) return jsonError('Không tìm thấy job bản địa hóa ảnh', 404)
    return NextResponse.json(job)
  }

  const report = /^products\/([^/]+)\/report$/.exec(p)
  if (report) {
    const row = await fetchImageLocProductReportFromPg(partnerId, report[1])
    if (!row) return jsonError('Không tìm thấy sản phẩm.', 404)
    return NextResponse.json(row)
  }

  return jsonError('Not found', 404)
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { partnerId, path } = await ctx.params
  const auth = await authorize(partnerId)
  if (!auth.ok) return jsonError(auth.error, auth.status)
  const p = joinPath(path)

  if (p === 'counterfeit/batch') {
    const { enqueueCounterfeitBatch } = await import('@/lib/messaging/image-localization/counterfeit-report')
    try {
      return NextResponse.json(await enqueueCounterfeitBatch(partnerId))
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: string }).code) : ''
      if (code === '42703') {
        return jsonError('Chưa có cột batch hàng giả. Chạy migration 20261130173000_partner_counterfeit_batch.sql.', 503)
      }
      const message = error instanceof Error ? error.message : 'Không gửi được batch'
      return jsonError(message, 502)
    }
  }

  if (p === 'counterfeit/delete') {
    const body = (await req.json().catch(() => ({}))) as { ids?: unknown; all_flagged?: unknown; q?: unknown }
    const ids = Array.isArray(body.ids) ? body.ids.map((item) => String(item || '').trim()).filter(Boolean) : []
    const allFlagged = body.all_flagged === true
    if (!allFlagged && !ids.length) return jsonError('Chọn sản phẩm cần xóa hoặc xóa tất cả hàng giả.')
    const { deleteFlaggedCounterfeitProducts } = await import('@/lib/messaging/image-localization/counterfeit-report')
    try {
      return NextResponse.json(
        await deleteFlaggedCounterfeitProducts(partnerId, {
          ids,
          allFlagged,
          q: String(body.q || ''),
        })
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Không xóa được'
      return jsonError(message, 502)
    }
  }

  if (p === 'probes') {
    let form: FormData
    try {
      form = await req.formData()
    } catch {
      return jsonError('Form upload không hợp lệ.')
    }
    const file = form.get('file')
    const rawUrl = String(form.get('image_url') || '')
    const imageUrl = normalizeProbeImageUrl(rawUrl)
    const language = String(form.get('language') || 'vi')
    const apparelSheet = ['1', 'true', 'yes', 'on'].includes(String(form.get('apparel_sheet') || '').trim().toLowerCase())
    const mode = String(form.get('mode') || 'local_only')
    const openaiImageModel = String(form.get('openai_image_model') || '').trim() || null
    const openaiImageQuality = String(form.get('openai_image_quality') || '').trim() || null
    const openaiImageSize = String(form.get('openai_image_size') || '').trim() || null
    if (!(file instanceof File && file.size > 0) && !rawUrl.trim()) return jsonError('Chưa chọn ảnh hoặc link ảnh.')
    if (!(file instanceof File && file.size > 0) && !imageUrl) return jsonError('Link ảnh không hợp lệ.')
    try {
      let bytes: Buffer
      let filename: string
      if (file instanceof File && file.size > 0) {
        if (file.size > IMAGE_LOC_PROBE_MAX_BYTES) return jsonError('Ảnh vượt quá 8 MB.')
        if (!/^image\/(png|jpe?g|webp)$/i.test(file.type || '') && !/\.(png|jpe?g|webp)$/i.test(file.name || '')) {
          return jsonError('Ảnh phải là PNG, JPG hoặc WebP.')
        }
        bytes = Buffer.from(await file.arrayBuffer())
        filename = file.name || 'image.jpg'
      } else {
        bytes = await fetchImageWith1688Bypass(imageUrl as string, {
          timeoutMs: 45_000,
          maxBytes: IMAGE_LOC_PROBE_MAX_BYTES,
        })
        filename = filenameFromProbeImageUrl(imageUrl as string)
      }
      const probe = await startImageLocProbe({
        partnerId,
        userId: auth.userId,
        bytes,
        filename,
        language,
        apparelSheet,
        mode,
        openaiImageModel,
        openaiImageQuality,
        openaiImageSize,
      })
      return NextResponse.json({ probe })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      const status = e instanceof ImageLocalizationError ? 400 : 500
      return jsonError(msg, status)
    }
  }

  if (p === 'settings/logo-upload') {
    let form: FormData
    try {
      form = await req.formData()
    } catch {
      return jsonError('Form upload không hợp lệ.')
    }
    const file = form.get('file')
    if (!(file instanceof File) || file.size <= 0) return jsonError('Chưa chọn file logo.')
    if (file.size > 5 * 1024 * 1024) return jsonError('Logo vượt quá 5 MB.')
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return jsonError('Logo phải là PNG, JPG hoặc WebP.')
    try {
      const publicUrl = await persistNormalizedImageLocLogo(partnerId, Buffer.from(await file.arrayBuffer()))
      return NextResponse.json({ logo_url: publicUrl })
    } catch (e) {
      return jsonError(e instanceof Error ? e.message : String(e), 500)
    }
  }

  if (p === 'jobs') {
    let body: ImageLocStartPayload
    try {
      body = (await req.json()) as ImageLocStartPayload
    } catch {
      return jsonError('JSON không hợp lệ')
    }
    const language = String(body.language || 'vi').trim().toLowerCase() as ImageLocLanguage
    if (!(IMAGE_LOC_LANGUAGES as readonly string[]).includes(language)) {
      return jsonError('Ngôn ngữ không hỗ trợ. Dùng vi, en, th hoặc id.')
    }
    const productIds = Array.isArray(body.product_ids)
      ? body.product_ids.map((id) => String(id).trim()).filter(Boolean)
      : undefined
    try {
      const out = await startImageLocalizationJob(
        partnerId,
        {
          language,
          force: Boolean(body.force),
          dry_run: Boolean(body.dry_run),
          product_ids: productIds?.length ? productIds : null,
          limit: body.limit ?? null,
          gemini_mode: body.allow_ai_image_models === false ? null : 'openai',
          gemini_image_model: body.gemini_image_model ?? null,
          gemini_image_size: body.gemini_image_size ?? null,
          openai_image_model: body.openai_image_model ?? null,
          openai_image_quality: body.openai_image_quality ?? null,
          openai_image_size: body.openai_image_size ?? null,
          allow_ai_image_models: body.allow_ai_image_models ?? null,
        },
        auth.userId
      )
      return NextResponse.json(out)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      const status = e instanceof ImageLocalizationError ? 400 : 500
      return jsonError(msg, status)
    }
  }

  const cancel = /^jobs\/([^/]+)\/cancel$/.exec(p)
  if (cancel) {
    const modeRaw = new URL(req.url).searchParams.get('mode') || 'graceful'
    const mode = modeRaw === 'force' ? 'force' : 'graceful'
    const job = await cancelImageLocalizationJob(partnerId, cancel[1], mode)
    if (!job) return jsonError('Không tìm thấy job bản địa hóa ảnh', 404)
    return NextResponse.json(job)
  }

  return jsonError('Not found', 404)
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { partnerId, path } = await ctx.params
  const auth = await authorize(partnerId)
  if (!auth.ok) return jsonError(auth.error, auth.status)
  const p = joinPath(path)
  let body: { enabled?: unknown; logo_url?: unknown }
  try {
    body = (await req.json()) as { enabled?: unknown; logo_url?: unknown }
  } catch {
    return jsonError('JSON không hợp lệ')
  }
  if (p === 'settings/deepseek-off-peak') {
    await upsertImageLocSettingsFromPg(partnerId, Boolean(body.enabled))
    const settings = await fetchImageLocSettingsFromPg(partnerId)
    return NextResponse.json({
      deepseek_pricing: buildImageLocAuthStatus(settings.deepseek_off_peak_only).deepseek_pricing,
    })
  }
  if (p === 'settings/logo') {
    const raw = String(body.logo_url || '').trim()
    if (!raw) {
      const previousLogoUrl = (await fetchImageLocSettingsFromPg(partnerId)).logo_url
      await upsertImageLocLogoUrlFromPg(partnerId, null)
      await retirePreviousImageLocLogo(partnerId, previousLogoUrl)
      return NextResponse.json({ logo_url: null })
    }
    if (!/^https:\/\/[^\s]+$/i.test(raw)) {
      return jsonError('Logo phải là URL HTTPS hợp lệ.')
    }
    try {
      const bytes = await fetchImageWith1688Bypass(raw, { timeoutMs: 20_000, maxBytes: 5 * 1024 * 1024 })
      const publicUrl = await persistNormalizedImageLocLogo(partnerId, bytes)
      return NextResponse.json({ logo_url: publicUrl })
    } catch (e) {
      return jsonError(e instanceof Error ? e.message : String(e), 500)
    }
  }
  return jsonError('Not found', 404)
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { partnerId, path } = await ctx.params
  const auth = await authorize(partnerId)
  if (!auth.ok) return jsonError(auth.error, auth.status)
  const p = joinPath(path)

  if (p === 'jobs/terminal') {
    const deleted = await deleteTerminalImageLocJobsFromPg(partnerId)
    return NextResponse.json({ deleted })
  }

  const probeDelete = /^probes\/([^/]+)$/.exec(p)
  if (probeDelete) {
    const ok = await removeImageLocProbe(partnerId, probeDelete[1])
    if (!ok) return jsonError('Không tìm thấy ảnh thử.', 404)
    return NextResponse.json({ deleted: true, id: probeDelete[1] })
  }

  const one = /^jobs\/([^/]+)$/.exec(p)
  if (one) {
    const job = await fetchImageLocJobFromPg(partnerId, one[1])
    if (!job) return jsonError('Không tìm thấy job bản địa hóa ảnh', 404)
    if (IMAGE_LOC_RESUMABLE_JOB_STATUSES.has((job.status || '').toLowerCase())) {
      return jsonError('Job đang chạy — hãy hủy trước khi xóa.', 409)
    }
    const ok = await deleteImageLocJobFromPg(partnerId, one[1])
    if (!ok) return jsonError('Không xóa được job.', 409)
    return NextResponse.json({ deleted: true, job_id: one[1] })
  }

  return jsonError('Not found', 404)
}
