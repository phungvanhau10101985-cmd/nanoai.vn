import { NextResponse } from 'next/server'
import { getUserOrBypass } from '@/lib/auth'
import { resolveAuthUserEmail } from '@/lib/email/account-notification-email'
import { getClientIpFromRequest, isRateLimited } from '@/lib/api/simple-ip-rate-limit'
import {
  CUSTOMER_ERROR_LIMITS as L,
  clipText,
  isLikelyBotUserAgent,
  type CustomerErrorSource,
} from '@/lib/errors/customer-error-filter'
import { reportCustomerError } from '@/lib/errors/customer-error-report-pg'

export const dynamic = 'force-dynamic'

const CLIENT_SOURCES: CustomerErrorSource[] = ['toast', 'boundary']
const MAX_ERROR_REPORT_BYTES = 16_384

export async function POST(req: Request) {
  const ip = getClientIpFromRequest(req)
  if (isLikelyBotUserAgent(req.headers.get('user-agent'))) {
    return NextResponse.json({ ok: true, ignored: true })
  }
  if (isRateLimited(`error-reports:${ip}`, 20, 10 * 60_000)) {
    return NextResponse.json({ ok: false }, { status: 429 })
  }
  const declared = Number(req.headers.get('content-length') || 0)
  if (Number.isFinite(declared) && declared > MAX_ERROR_REPORT_BYTES) {
    return NextResponse.json({ ok: false }, { status: 413 })
  }
  let body: Record<string, unknown>
  try {
    const reader = req.body?.getReader()
    if (!reader) return NextResponse.json({ ok: false }, { status: 400 })
    const chunks: Uint8Array[] = []
    let total = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value?.byteLength) continue
      total += value.byteLength
      if (total > MAX_ERROR_REPORT_BYTES) {
        await reader.cancel().catch(() => undefined)
        return NextResponse.json({ ok: false }, { status: 413 })
      }
      chunks.push(value)
    }
    const text = new TextDecoder().decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))))
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ ok: false }, { status: 400 })
    }
    body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const source = CLIENT_SOURCES.includes(body.source as CustomerErrorSource)
    ? (body.source as CustomerErrorSource)
    : 'toast'
  const message = clipText(body.message, L.message)
  const title = clipText(body.title, L.title)
  if (!message && !title) return NextResponse.json({ ok: false }, { status: 400 })

  const user = await getUserOrBypass().catch(() => null)
  const row = await reportCustomerError({
    source,
    path: clipText(body.path, L.path),
    title,
    message,
    detail: clipText(body.detail, L.detail),
    digest: clipText(body.digest, L.digest),
    userId: user?.id ?? null,
    userEmail: user ? resolveAuthUserEmail(user) : null,
    ip,
    userAgent: req.headers.get('user-agent'),
  })
  return NextResponse.json({ ok: true, id: row?.id ?? null })
}
