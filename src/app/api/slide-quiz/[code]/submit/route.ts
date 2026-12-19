import { NextRequest, NextResponse } from 'next/server'
import { getUserOrBypass } from '@/lib/auth'
import {
  fetchSlideQuizSessionIdByCodeFromPg,
  insertSlideQuizResponseFromPg,
} from '@/lib/db/slide-quiz-pg'
import { isPgConfigured } from '@/lib/db/pool'

export async function POST(
  req: NextRequest,
  { params }: { params: { code: string } }
) {
  const code = params.code?.toUpperCase()
  if (!code) {
    return NextResponse.json({ error: 'Thiếu mã.' }, { status: 400 })
  }

  const body = (await req.json().catch(() => ({}))) as {
    answerIndex?: number
    deviceId?: string
  }
  const answerIndex = body.answerIndex
  const rawDeviceId = typeof body.deviceId === 'string' ? body.deviceId.trim().slice(0, 128) : ''

  if (typeof answerIndex !== 'number' || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 20) {
    return NextResponse.json({ error: 'Đáp án không hợp lệ.' }, { status: 400 })
  }
  // Never trust client-supplied userId — derive strictly from verified session.
  const sessionUser = await getUserOrBypass()
  const verifiedUserId = sessionUser?.id ?? null
  const did = verifiedUserId ? `user-${verifiedUserId}` : rawDeviceId
  if (!did || (!verifiedUserId && did.startsWith('user-'))) {
    return NextResponse.json({ error: 'Cần deviceId hợp lệ.' }, { status: 400 })
  }

  if (!isPgConfigured()) {
    return NextResponse.json({ error: 'Chưa cấu hình cơ sở dữ liệu.' }, { status: 503 })
  }

  const sessionId = await fetchSlideQuizSessionIdByCodeFromPg(code)
  if (!sessionId) {
    return NextResponse.json({ error: 'Không tìm thấy phiên.' }, { status: 404 })
  }

  const inserted = await insertSlideQuizResponseFromPg({
    sessionId,
    answerIndex,
    userId: verifiedUserId,
    deviceId: did,
  })

  if (inserted === null) {
    return NextResponse.json({ error: 'Lỗi lưu đáp án.' }, { status: 500 })
  }
  if (inserted === 'duplicate') {
    return NextResponse.json({ success: false, error: 'Bạn đã gửi rồi. Chỉ được gửi 1 lần.' })
  }
  return NextResponse.json({ success: true })
}
