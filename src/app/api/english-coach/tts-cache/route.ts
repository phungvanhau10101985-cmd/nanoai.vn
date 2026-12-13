import { NextRequest, NextResponse } from 'next/server'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchTtsCacheAudioPg } from '@/lib/db/language-coach-tts-pg'
import { buildTtsCacheKey, normalizeTextForTts } from '@/lib/english-coach/tts-cache-key'

type Payload = {
  text?: string
  voiceName?: string
  locale?: string
  delivery?: string
}

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as Payload
    const rawText = String(payload.text || '').trim()
    const text = normalizeTextForTts(rawText).slice(0, 4500)
    const voiceName = String(payload.voiceName || 'Kore').trim()
    const locale = String(payload.locale || 'en-US').trim() || 'en-US'
    if (!text) return NextResponse.json({ found: false }, { status: 200 })

    const { cacheKey } = buildTtsCacheKey({
      text,
      voiceName,
      locale,
      delivery: payload.delivery,
    })
    if (!isPgConfigured()) {
      return NextResponse.json({ found: false }, { status: 200 })
    }
    const row = await fetchTtsCacheAudioPg(cacheKey)
    if (!row?.audio_base64) {
      return NextResponse.json({ found: false }, { status: 200 })
    }
    return NextResponse.json({
      found: true,
      audioBase64: String(row.audio_base64 || ''),
      mimeType: String(row.mime_type || 'audio/wav'),
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
