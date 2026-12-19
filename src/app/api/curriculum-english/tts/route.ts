import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { getUserForAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import {
  fetchTtsCacheFullPg,
  incrementLanguageCoachCacheStatPg,
  touchTtsCachePg,
  upsertTtsCachePg,
} from '@/lib/db/language-coach-tts-pg'
import { fetchTeacherIdentity } from '@/lib/db/teacher-identity-pg'
import { parseTeacherGender, type TeacherGender } from '@/lib/lop/teacher-public-name'
import { buildLessonTtsPrompt, teacherVoiceStyle } from '@/lib/english-coach/lesson-tts-prompt'
import { resolveStandardEnglishVoice, type StandardEnglishVoiceName } from '@/lib/english-coach/standard-english-voices'
import { buildTtsCacheKey, normalizeTextForTts } from '@/lib/english-coach/tts-cache-key'
import { trackApiUsage } from '@/lib/track-ai-usage'

type Payload = {
  text?: string
  teacherGender?: string
  curriculumId?: string | null
}

type TtsExtracted = { audioBase64: string; mimeType: string } | null

const OPENAI_TTS_MODEL = 'gpt-4o-mini-tts'
const GEMINI_TTS_MODEL = 'gemini-2.5-flash-preview-tts'
const MAX_SLIDE_TTS_CHARS = 600

function trackSlideTtsUsage(params: {
  userId?: string | null
  curriculumId?: string | null
  model: string
  feature: 'curriculum-english-tts-openai' | 'curriculum-english-tts-gemini'
  instructionChars: number
  spokenTextChars: number
  audioBase64: string
}): void {
  const promptTok = Math.max(1, Math.ceil((params.instructionChars + params.spokenTextChars) / 4))
  const audioBytes = Math.max(0, Math.floor((params.audioBase64.length * 3) / 4))
  const outTok = Math.max(1, Math.ceil(audioBytes / 32))
  void trackApiUsage({
    userId: params.userId ?? null,
    model: params.model,
    feature: params.feature,
    promptTokenCount: promptTok,
    candidatesTokenCount: outTok,
    totalTokenCount: promptTok + outTok,
    curriculumId: params.curriculumId ?? null,
  })
}

function extractAudioFromGeminiResponse(response: unknown): TtsExtracted {
  const candidates = (
    response as {
      candidates?: Array<{
        content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> }
      }>
    }
  )?.candidates
  if (!Array.isArray(candidates)) return null

  for (const candidate of candidates) {
    const parts = candidate?.content?.parts
    if (!Array.isArray(parts)) continue
    for (const part of parts) {
      const data = typeof part?.inlineData?.data === 'string' ? part.inlineData.data : ''
      if (!data) continue
      const mimeType = typeof part?.inlineData?.mimeType === 'string' ? part.inlineData.mimeType : 'audio/wav'
      return { audioBase64: data, mimeType }
    }
  }
  return null
}

async function generateOpenAiTts(params: {
  apiKey: string
  text: string
  voice: string
  instructions: string
}): Promise<TtsExtracted> {
  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: OPENAI_TTS_MODEL,
      voice: params.voice,
      input: params.text,
      instructions: params.instructions,
      format: 'mp3',
    }),
  })
  if (!response.ok) {
    const bodyText = await response.text().catch(() => '')
    throw new Error(`openai-tts-${response.status}:${bodyText.slice(0, 200)}`)
  }
  const audioBuffer = Buffer.from(await response.arrayBuffer())
  if (audioBuffer.length === 0) {
    throw new Error('openai-tts-empty-audio')
  }
  return {
    audioBase64: audioBuffer.toString('base64'),
    mimeType: 'audio/mpeg',
  }
}

async function generateGeminiTts(params: {
  apiKey: string
  prompt: string
  voiceName: StandardEnglishVoiceName
}): Promise<TtsExtracted> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey })
  const response = await ai.models.generateContent({
    model: GEMINI_TTS_MODEL,
    contents: params.prompt,
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: params.voiceName,
          },
        },
      },
    },
  })
  return extractAudioFromGeminiResponse(response)
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getUserForAction('Vui lòng đăng nhập để nghe giọng đọc slide.')
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: 401 })
    }
    const userId = auth.user.id
    const payload = (await request.json()) as Payload
    const normalizedText = normalizeTextForTts(String(payload.text || ''))
    const text = normalizedText.slice(0, MAX_SLIDE_TTS_CHARS).trim()
    if (!text) {
      return NextResponse.json({ error: 'Thiếu câu tiếng Anh cần đọc.' }, { status: 400 })
    }

    const curriculumId = typeof payload.curriculumId === 'string' && payload.curriculumId.trim()
      ? payload.curriculumId.trim()
      : null

    let gender: TeacherGender | null = parseTeacherGender(payload.teacherGender)
    if (!gender && userId && isPgConfigured()) {
      const identity = await fetchTeacherIdentity(userId)
      gender = identity.gender
    }
    if (!gender) {
      return NextResponse.json(
        {
          code: 'TEACHER_GENDER_REQUIRED',
          error: 'Vui lòng chọn giới tính giáo viên (Nam hoặc Nữ) trước khi nghe.',
        },
        { status: 400 }
      )
    }

    const voiceProfile = resolveStandardEnglishVoice(gender)
    const { cacheKey, textHash } = buildTtsCacheKey({
      text,
      voiceName: voiceProfile.voiceName,
      locale: voiceProfile.locale,
      delivery: voiceProfile.delivery,
    })

    if (isPgConfigured()) {
      const cached = await fetchTtsCacheFullPg(cacheKey)
      if (cached?.audio_base64) {
        void incrementLanguageCoachCacheStatPg('tts_hit')
        void touchTtsCachePg(cached.id, new Date().toISOString())
        return NextResponse.json({
          audioBase64: String(cached.audio_base64),
          mimeType: String(cached.mime_type || 'audio/mpeg'),
          cached: true,
          gender,
          voiceName: voiceProfile.voiceName,
          locale: voiceProfile.locale,
        })
      }
      void incrementLanguageCoachCacheStatPg('tts_miss')
    }

    const strictReadPrompt = buildLessonTtsPrompt({
      voiceStyle: teacherVoiceStyle({
        gender,
        locale: voiceProfile.locale,
        languageLabel: voiceProfile.targetLanguage,
      }),
      voiceName: voiceProfile.voiceName,
      teacherGender: gender,
      locale: voiceProfile.locale,
      targetLanguage: voiceProfile.targetLanguage,
      nativeLanguage: 'Vietnamese',
      delivery: voiceProfile.delivery,
      text,
    })

    const openAiApiKey = process.env.OPENAI_API_KEY
    const googleApiKey = process.env.GOOGLE_API_KEY
    const forceGeminiFirst = String(process.env.TTS_PRIMARY_ENGINE || '').trim().toLowerCase() === 'gemini'

    let extracted: TtsExtracted = null
    let sourceModel = OPENAI_TTS_MODEL

    if (openAiApiKey && !forceGeminiFirst) {
      try {
        extracted = await generateOpenAiTts({
          apiKey: openAiApiKey,
          text,
          voice: voiceProfile.openAiVoice,
          instructions: strictReadPrompt,
        })
        if (extracted) {
          sourceModel = OPENAI_TTS_MODEL
          trackSlideTtsUsage({
            userId,
            curriculumId,
            model: OPENAI_TTS_MODEL,
            feature: 'curriculum-english-tts-openai',
            instructionChars: strictReadPrompt.length,
            spokenTextChars: text.length,
            audioBase64: extracted.audioBase64,
          })
        }
      } catch (e) {
        console.warn('[curriculum-english-tts] openai failed, falling back to gemini', e)
      }
    }

    if (!extracted && googleApiKey) {
      try {
        extracted = await generateGeminiTts({
          apiKey: googleApiKey,
          prompt: strictReadPrompt,
          voiceName: voiceProfile.voiceName,
        })
        if (extracted) {
          sourceModel = GEMINI_TTS_MODEL
          trackSlideTtsUsage({
            userId,
            curriculumId,
            model: GEMINI_TTS_MODEL,
            feature: 'curriculum-english-tts-gemini',
            instructionChars: strictReadPrompt.length,
            spokenTextChars: text.length,
            audioBase64: extracted.audioBase64,
          })
        }
      } catch (e) {
        console.warn('[curriculum-english-tts] gemini failed', e)
      }
    }

    if (!extracted && openAiApiKey && forceGeminiFirst) {
      try {
        extracted = await generateOpenAiTts({
          apiKey: openAiApiKey,
          text,
          voice: voiceProfile.openAiVoice,
          instructions: strictReadPrompt,
        })
        if (extracted) {
          sourceModel = OPENAI_TTS_MODEL
          trackSlideTtsUsage({
            userId,
            curriculumId,
            model: OPENAI_TTS_MODEL,
            feature: 'curriculum-english-tts-openai',
            instructionChars: strictReadPrompt.length,
            spokenTextChars: text.length,
            audioBase64: extracted.audioBase64,
          })
        }
      } catch (e) {
        console.warn('[curriculum-english-tts] openai fallback failed', e)
      }
    }

    if (!extracted) {
      return NextResponse.json(
        { error: 'Không tạo được âm thanh lúc này. Vui lòng thử lại sau.' },
        { status: 502 }
      )
    }

    if (isPgConfigured()) {
      const up = await upsertTtsCachePg({
        cacheKey,
        textHash,
        voiceName: voiceProfile.voiceName,
        locale: voiceProfile.locale,
        mimeType: extracted.mimeType || 'audio/mpeg',
        audioBase64: extracted.audioBase64,
        sourceModel,
        nowIso: new Date().toISOString(),
      })
      if (!up.ok) {
        console.warn('[curriculum-english-tts] cache upsert failed', up.message)
      }
    }

    return NextResponse.json({
      audioBase64: extracted.audioBase64,
      mimeType: extracted.mimeType || 'audio/mpeg',
      cached: false,
      gender,
      voiceName: voiceProfile.voiceName,
      locale: voiceProfile.locale,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Lỗi không xác định.'
    console.error('[curriculum-english-tts]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
