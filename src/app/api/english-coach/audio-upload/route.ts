import { NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { uploadTryOnImagePublic } from '@/lib/storage/try-on-public-upload'

const MAX_AUDIO_UPLOAD_BYTES = 15 * 1024 * 1024
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9_-]{1,80}$/
const ALLOWED_AUDIO_MIME_TO_EXT: Record<string, string> = {
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/x-wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
}

export async function POST(request: Request) {
  try {
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })
    const { user } = auth

    const contentLength = Number(request.headers.get('content-length') || '0')
    if (Number.isFinite(contentLength) && contentLength > MAX_AUDIO_UPLOAD_BYTES + 256 * 1024) {
      return NextResponse.json({ error: 'File audio quá lớn (tối đa 15MB).' }, { status: 413 })
    }

    const formData = await request.formData()
    const file = formData.get('audio') as File | null
    const sessionId = String(formData.get('sessionId') || '').trim()
    const messageId = String(formData.get('messageId') || '').trim()

    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: 'Thiếu file audio.' }, { status: 400 })
    }
    if (file.size > MAX_AUDIO_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File audio quá lớn (tối đa 15MB).' }, { status: 413 })
    }
    if (!SAFE_SEGMENT_RE.test(sessionId) || !SAFE_SEGMENT_RE.test(messageId)) {
      return NextResponse.json({ error: 'sessionId hoặc messageId không hợp lệ.' }, { status: 400 })
    }

    const normalizedMime = String(file.type || 'audio/wav').split(';')[0]?.trim().toLowerCase() || 'audio/wav'
    const extension = ALLOWED_AUDIO_MIME_TO_EXT[normalizedMime]
    if (!extension) {
      return NextResponse.json({ error: 'Định dạng audio không được hỗ trợ.' }, { status: 400 })
    }
    const uploadPath = `english-coach-history/${user.id}/${sessionId}/${messageId}.${extension}`
    const buffer = Buffer.from(await file.arrayBuffer())
    try {
      const { publicUrl } = await uploadTryOnImagePublic(uploadPath, buffer, {
        contentType: normalizedMime,
        upsert: true,
      })
      return NextResponse.json({ audioUrl: publicUrl })
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Không upload được audio.'
      return NextResponse.json({ error: msg }, { status: 500 })
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Lỗi không xác định.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

