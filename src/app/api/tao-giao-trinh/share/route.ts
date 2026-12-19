import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { getUserForAction } from '@/lib/auth'
import { getPublicAppUrlForServer } from '@/lib/auth/public-app-url'
import { isPgConfigured } from '@/lib/db/pool'
import { insertSlideShareSessionPg } from '@/lib/db/slide-share-pg'

const MAX_SHARE_BODY_BYTES = 2 * 1024 * 1024
const MAX_SHARE_SLIDES = 200

function generateShareCode(): string {
  return randomBytes(6).toString('base64url').slice(0, 8)
}

/** Tạo phiên chia sẻ slide – trả về share_code và share_url */
export async function POST(req: NextRequest) {
  try {
    const auth = await getUserForAction()
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: 401 })
    }
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Chưa cấu hình cơ sở dữ liệu.' }, { status: 503 })
    }
    const contentLength = Number(req.headers.get('content-length') || '0')
    if (Number.isFinite(contentLength) && contentLength > MAX_SHARE_BODY_BYTES) {
      return NextResponse.json({ error: 'Dữ liệu chia sẻ quá lớn.' }, { status: 413 })
    }
    const rawText = await req.text()
    if (Buffer.byteLength(rawText, 'utf8') > MAX_SHARE_BODY_BYTES) {
      return NextResponse.json({ error: 'Dữ liệu chia sẻ quá lớn.' }, { status: 413 })
    }
    const body = JSON.parse(rawText) as {
      content?: string
      topic?: string
      slides?: unknown[]
      slideMode?: string
      curriculumId?: string
    }
    const { content, topic, slides, slideMode, curriculumId } = body
    if (!Array.isArray(slides) || slides.length === 0 || slides.length > MAX_SHARE_SLIDES) {
      return NextResponse.json({ error: 'slides required' }, { status: 400 })
    }
    const shareCode = generateShareCode()
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
    const ok = await insertSlideShareSessionPg({
      shareCode,
      content: typeof content === 'string' ? content.slice(0, 500_000) : '',
      topic: typeof topic === 'string' ? topic.slice(0, 300) : '',
      slides,
      slideMode: typeof slideMode === 'string' ? slideMode.slice(0, 40) : null,
      curriculumId: typeof curriculumId === 'string' ? curriculumId.slice(0, 64) : null,
      expiresAtIso: expiresAt.toISOString(),
    })
    if (ok !== true) {
      return NextResponse.json({ error: 'Không lưu được phiên chia sẻ.' }, { status: 500 })
    }
    const baseUrl = getPublicAppUrlForServer(req)
    const shareUrl = `${baseUrl}/giao-trinh/xem-slide?share=${shareCode}`
    return NextResponse.json({ success: true, shareCode, shareUrl })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
