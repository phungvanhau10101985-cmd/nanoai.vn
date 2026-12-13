import { randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { getUserForAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchReviewSlidesJsonPg } from '@/lib/db/class-taught-lessons-pg'
import { fetchLearningPathByIdPg } from '@/lib/db/learning-path-pg'
import { reviewMarkdownFromSlides, reviewSlidesFromStoredJson } from '@/lib/lop/review-lesson-slides'
import { GEMINI_25_FLASH_NO_THINKING } from '@/lib/gemini-config'
import { bindCurriculumApiCost, trackFromUsageMetadata } from '@/lib/track-ai-usage'
import { CURRICULUM_UI_CREDITS } from '@/app/tao-giao-trinh/lib/curriculum-credit-costs'
import {
  CURRICULUM_AI_CHARGE_TYPES,
  isCurriculumAiCreditsDisabled,
  readUserCreditBalance,
} from '@/lib/curriculum-ai-credits'
import { chargeCurriculumFullPrice } from '@/lib/curriculum-ai-charge-policy'
import { buildSingleStepRegeneratePrompt } from '@/lib/learning/generate-path-prompt'
import {
  LEARNING_STEP_TYPES,
  parseSingleStepFromAi,
  type LearningStepType,
} from '@/lib/learning/path-schema'

export const maxDuration = 60

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    const { id } = await context.params
    const existing = await fetchLearningPathByIdPg(id)
    if (!existing) {
      return NextResponse.json({ error: 'Không tìm thấy lộ trình.' }, { status: 404 })
    }
    if (existing.mode === 'personal' && existing.userId !== auth.user.id) {
      return NextResponse.json({ error: 'Không có quyền thao tác bản riêng này.' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const stepId = typeof body?.stepId === 'string' ? body.stepId.trim() : ''
    const targetTypeRaw = typeof body?.targetType === 'string' ? body.targetType.trim() : ''
    const teacherInstruction =
      typeof body?.instruction === 'string' ? body.instruction.trim().slice(0, 300) : ''

    const currentStep = existing.pathJson.steps.find((s) => s.id === stepId)
    if (!currentStep) {
      return NextResponse.json({ error: 'Không tìm thấy bước cần sinh lại.' }, { status: 404 })
    }

    const targetType = LEARNING_STEP_TYPES.includes(targetTypeRaw as LearningStepType)
      ? (targetTypeRaw as LearningStepType)
      : currentStep.type

    const apiKey = process.env.GOOGLE_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'Thiếu GOOGLE_API_KEY.' }, { status: 500 })
    }

    // Giáo viên chủ động sinh lại 1 bước bằng AI luôn kiểm tra & trừ credit (chỉ trừ sau khi AI sinh thành công)
    const stepCost = CURRICULUM_UI_CREDITS.learningPathRegenerateStep
    if (!isCurriculumAiCreditsDisabled()) {
      const balance = await readUserCreditBalance(auth.user.id)
      if (balance + 1e-9 < stepCost) {
        return NextResponse.json(
          {
            error: `Không đủ credit để sinh lại bước bằng AI (cần ${stepCost} credit).`,
            code: 'INSUFFICIENT_CREDITS',
            balance,
            required: stepCost,
          },
          { status: 402 }
        )
      }
    }

    bindCurriculumApiCost(existing.curriculumId)
    const storedSlides = await fetchReviewSlidesJsonPg(existing.curriculumId, existing.lessonNo)
    const slides = reviewSlidesFromStoredJson(storedSlides.slidesJson)
    const slideMarkdown = reviewMarkdownFromSlides(slides)

    const prompt = buildSingleStepRegeneratePrompt({
      topic: storedSlides.topic,
      lessonTitle: storedSlides.lessonTitle,
      lessonNo: existing.lessonNo,
      slideMarkdown,
      concepts: existing.pathJson.concepts,
      currentStep,
      targetType,
      teacherInstruction: teacherInstruction || undefined,
    })

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({
      ...GEMINI_25_FLASH_NO_THINKING,
      generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
    })
    const res = await model.generateContent(prompt)
    void trackFromUsageMetadata(
      res.response.usageMetadata,
      GEMINI_25_FLASH_NO_THINKING.model,
      'learning-path-regenerate-step',
      auth.user.id
    )

    const nextStep = parseSingleStepFromAi(
      res.response.text() ?? '',
      currentStep.id,
      existing.pathJson.concepts.map((c) => c.key),
      currentStep.conceptKey
    )
    if (!nextStep) {
      return NextResponse.json({ error: 'AI chưa tạo được bước hợp lệ. Thử lại nhé.' }, { status: 502 })
    }

    const chargeResult = await chargeCurriculumFullPrice({
      userId: auth.user.id,
      amount: stepCost,
      chargeType: CURRICULUM_AI_CHARGE_TYPES.learningPathRegenerateStep,
      eventKey: randomUUID(),
      metadata: {
        curriculumId: existing.curriculumId,
        lessonNo: existing.lessonNo,
        pathId: existing.id,
        stepId: currentStep.id,
        targetType,
      },
    })
    if (!chargeResult.ok) {
      return NextResponse.json(
        {
          error:
            chargeResult.code === 'INSUFFICIENT_CREDITS'
              ? `Không đủ credit để sinh lại bước bằng AI (cần ${stepCost} credit).`
              : chargeResult.error,
          code: chargeResult.code,
          balance: chargeResult.balance,
          required: chargeResult.required,
        },
        { status: 402 }
      )
    }

    return NextResponse.json({
      step: nextStep,
      creditsCharged: chargeResult.creditsCharged,
      chargeAmount: chargeResult.amount,
      newBalance: chargeResult.newBalance,
    })
  } catch (e) {
    console.error('[learning-path/[id]/regenerate-step] POST', e)
    return NextResponse.json({ error: 'Lỗi khi sinh lại bước.' }, { status: 500 })
  }
}
