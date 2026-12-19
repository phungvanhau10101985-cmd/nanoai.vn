import { NextRequest, NextResponse } from 'next/server'
import { getEmailSessionUser } from '@/lib/auth/email-session-user'
import {
  GUEST_CHAT_IMAGE_MAX_BYTES,
  uploadGuestChatImageBuffer,
} from '@/lib/messaging/guest-chat-image'
import {
  createGuestSessionId,
  mirrorGuestSessionToClient,
  readGuestSessionIdFromRequest,
} from '@/lib/messaging/guest-auth-session'
import { resolveFashionMessagingPartnerBySlug } from '@/lib/messaging/resolve-active-messaging-partner'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

async function resolvePartner(slug: string) {
  const active = await resolveFashionMessagingPartnerBySlug(slug)
  if (!active) {
    return { error: 'not_found' as const }
  }
  return { partnerId: active.id }
}

/** Upload ảnh khách (hosted /messaging/p/...) — multipart: file */
export async function POST(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const r = await resolvePartner(slug)
  if ('error' in r) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const { partnerId } = r

  const contentLength = Number(request.headers.get('content-length') || '0')
  if (Number.isFinite(contentLength) && contentLength > GUEST_CHAT_IMAGE_MAX_BYTES + 256 * 1024) {
    return NextResponse.json({ error: 'Image too large.' }, { status: 413 })
  }

  const user = await getEmailSessionUser()
  const existingSessionId = readGuestSessionIdFromRequest(request)
  const newSessionId = !user?.id && !existingSessionId ? createGuestSessionId() : null

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'Invalid form data.' }, { status: 400 })
  }
  const file = formData.get('file')
  if (!file || !(file instanceof File) || file.size <= 0) {
    return NextResponse.json({ error: 'Missing file.' }, { status: 400 })
  }
  if (file.size > GUEST_CHAT_IMAGE_MAX_BYTES) {
    return NextResponse.json({ error: 'Image too large.' }, { status: 413 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const up = await uploadGuestChatImageBuffer(partnerId, buffer, file.type || '', file.name || '')
  if ('error' in up) {
    return NextResponse.json({ error: up.error }, { status: 400 })
  }
  const res = NextResponse.json({ path: up.path, publicUrl: up.publicUrl })
  const sessionToMirror = newSessionId ?? existingSessionId
  if (sessionToMirror) {
    mirrorGuestSessionToClient(res, request, sessionToMirror)
  }
  return res
}
