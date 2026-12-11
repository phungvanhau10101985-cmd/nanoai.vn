import { createHash, randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { getUserForAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchReviewSlidesJsonPg } from '@/lib/db/class-taught-lessons-pg'
import {
  fetchLearningPathForTeacherPg,
  fetchPublishedSharedPathBySourceHashPg,
  upsertPersonalLearningPathPg,
  upsertSharedLearningPathPg,
} from '@/lib/db/learning-path-pg'
import { reviewMarkdownFromSlides, reviewSlidesFromStoredJson } from '@/lib/lop/review-lesson-slides'
import { GEMINI_25_FLASH_NO_THINKING, GEMINI_25_PRO } from '@/lib/gemini-config'
import { bindCurriculumApiCost, trackFromUsageMetadata } from '@/lib/track-ai-usage'
import { CURRICULUM_UI_CREDITS } from '@/app/tao-giao-trinh/lib/curriculum-credit-costs'
import { CURRICULUM_AI_CHARGE_TYPES, readUserCreditBalance } from '@/lib/curriculum-ai-credits'
import {
  applyCurriculumAiCharge,
  buildLearningPathArtifactKey,
  resolveCurriculumAiCharge,
} from '@/lib/curriculum-ai-charge-policy'
import { buildGenerateLearningPathPrompt } from '@/lib/learning/generate-path-prompt'
import { parseAndNormalizeLearningPath } from '@/lib/learning/path-schema'
import { verifyAndFixLearningPathAnswers } from '@/lib/learning/verify-path-answers'

export const maxDuration = 120

export async function POST(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })
    const userId = auth.user.id

    const body = await req.json().catch(() => ({}))
    const curriculumId = typeof body?.curriculumId === 'string' ? body.curriculumId.trim() : ''
    const lessonNo = Math.floor(Number(body?.lessonNo))
    const regenerate = Boolean(body?.regenerate)

    if (!curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) {
      return NextResponse.json({ error: 'Thiếu curriculumId hoặc lessonNo.' }, { status: 400 })
    }

    bindCurriculumApiCost(curriculumId)

    // Quy tắc DB trước, AI sau
    const existing = await fetchLearningPathForTeacherPg(curriculumId, lessonNo, userId)
    if (!regenerate && existing.active) {
      return NextResponse.json({
        path: existing.active,
        fromCache: true,
        creditsCharged: false,
      })
    }

    const storedSlides = await fetchReviewSlidesJsonPg(curriculumId, lessonNo)
    const slides = reviewSlidesFromStoredJson(storedSlides.slidesJson)
    if (slides.length === 0) {
      return NextResponse.json(
        { error: 'Tiết học chưa có slide. Hãy tạo slide cho tiết trước khi tạo lộ trình ôn tập.' },
        { status: 400 }
      )
    }

    const slideMarkdown = reviewMarkdownFromSlides(slides)
    const slideImages = slides
      .filter((s) => typeof s.imageUrl === 'string' && s.imageUrl.trim().length > 0)
      .map((s) => ({ slideTitle: s.title || 'Minh họa', imageUrl: String(s.imageUrl).trim() }))
    const sourceHash = createHash('sha256').update(slideMarkdown, 'utf8').digest('hex').slice(0, 24)

    // Nếu không bấm "Tạo lại" và slide trùng khớp 100% một bài ôn đã có trên hệ thống → dùng lại cache (0 credit, 0 AI)
    if (!regenerate) {
      const hashHit = await fetchPublishedSharedPathBySourceHashPg(sourceHash)
      if (hashHit) {
        const cloned = await upsertSharedLearningPathPg({
          curriculumId,
          lessonNo,
          pathJson: hashHit.pathJson,
          sourceHash,
          createdBy: userId,
          status: 'published',
        })
        if (cloned) {
          return NextResponse.json({
            path: cloned,
            fromCache: true,
            creditsCharged: false,
          })
        }
      }
    }

    const apiKey = process.env.GOOGLE_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'Thiếu GOOGLE_API_KEY trên máy chủ.' }, { status: 500 })
    }

    // Kiểm tra credit trước khi gọi AI (chỉ trừ sau khi AI sinh thành công)
    const artifactKey = buildLearningPathArtifactKey(curriculumId, lessonNo)
    const listPrice = CURRICULUM_UI_CREDITS.learningPathRegenerate
    const chargeDecision = await resolveCurriculumAiCharge({
      userId,
      kind: 'learning_path',
      artifactKey,
      listPrice,
      isRegenerate: regenerate,
    })
    if (chargeDecision.action === 'charge') {
      const balance = await readUserCreditBalance(userId)
      if (balance + 1e-9 < chargeDecision.amount) {
        return NextResponse.json(
          {
            error: 'Không đủ credit để tạo lại lộ trình.',
            code: 'INSUFFICIENT_CREDITS',
            balance,
            required: chargeDecision.amount,
          },
          { status: 402 }
        )
      }
    }

    const fallbackTitle =
      storedSlides.lessonTitle || storedSlides.topic || `Ôn tập Tiết ${lessonNo}`
    const prompt = buildGenerateLearningPathPrompt({
      topic: storedSlides.topic,
      lessonTitle: storedSlides.lessonTitle,
      lessonNo,
      slideMarkdown,
      slideImages,
    })

    const genAI = new GoogleGenerativeAI(apiKey)
    const flashModel = genAI.getGenerativeModel({
      ...GEMINI_25_FLASH_NO_THINKING,
      generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
    })

    let parsed = null as ReturnType<typeof parseAndNormalizeLearningPath>
    try {
      const first = await flashModel.generateContent(prompt)
      void trackFromUsageMetadata(
        first.response.usageMetadata,
        GEMINI_25_FLASH_NO_THINKING.model,
        'learning-path-generate-flash',
        userId
      )
      parsed = parseAndNormalizeLearningPath(first.response.text() ?? '', fallbackTitle)
    } catch (err) {
      console.error('[learning-path/generate] flash attempt failed', err)
    }

    // Fallback Pro nếu Flash trả JSON lỗi cấu trúc
    if (!parsed) {
      const proModel = genAI.getGenerativeModel({
        ...GEMINI_25_PRO,
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      })
      const retry = await proModel.generateContent(
        `${prompt}\n\nBẮT BUỘC trả về duy nhất 1 object JSON đúng schema (concepts + steps). Không markdown.`
      )
      void trackFromUsageMetadata(
        retry.response.usageMetadata,
        GEMINI_25_PRO.model,
        'learning-path-generate-pro-fallback',
        userId
      )
      parsed = parseAndNormalizeLearningPath(retry.response.text() ?? '', fallbackTitle)
    }

    if (!parsed) {
      return NextResponse.json(
        { error: 'AI chưa tạo được lộ trình đúng cấu trúc. Vui lòng thử lại.' },
        { status: 502 }
      )
    }

    const verifiedPath = await verifyAndFixLearningPathAnswers({
      path: parsed,
      slideMarkdown,
      apiKey,
      userId,
    })

    // Ghi nhận lần đầu miễn phí hoặc trừ credit tạo lại
    const chargeResult = await applyCurriculumAiCharge({
      userId,
      kind: 'learning_path',
      artifactKey,
      listPrice,
      chargeType: CURRICULUM_AI_CHARGE_TYPES.learningPathGenerate,
      isRegenerate: regenerate,
      eventKey: randomUUID(),
      metadata: { curriculumId, lessonNo, regenerate },
    })
    if (!chargeResult.ok) {
      return NextResponse.json(
        {
          error: chargeResult.error,
          code: chargeResult.code,
          balance: chargeResult.balance,
          required: chargeResult.required,
        },
        { status: 402 }
      )
    }

    // Chưa có bản chung → lưu bản chung (published). Đã có bản chung + GV tạo lại → lưu bản riêng của GV.
    const saved = !existing.shared
      ? await upsertSharedLearningPathPg({
          curriculumId,
          lessonNo,
          pathJson: verifiedPath,
          sourceHash,
          createdBy: userId,
          status: 'published',
        })
      : await upsertPersonalLearningPathPg({
          curriculumId,
          lessonNo,
          userId,
          pathJson: verifiedPath,
          sourceHash,
          status: 'published',
        })

    if (!saved) {
      return NextResponse.json({ error: 'Không lưu được lộ trình vào cơ sở dữ liệu.' }, { status: 500 })
    }

    return NextResponse.json({
      path: saved,
      fromCache: false,
      creditsCharged: chargeResult.creditsCharged,
      chargeAmount: chargeResult.amount,
      newBalance: chargeResult.newBalance,
    })
  } catch (e) {
    console.error('[learning-path/generate] POST', e)
    return NextResponse.json({ error: 'Lỗi hệ thống khi tạo lộ trình ôn tập.' }, { status: 500 })
  }
}
