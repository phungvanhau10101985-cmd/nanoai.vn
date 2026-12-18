import { NextRequest, NextResponse } from 'next/server'
import { getUserForCreditAction } from '@/lib/auth'
import { generateCurriculumSlideImage } from '@/lib/curriculum/generate-curriculum-slide-image'

export async function POST(req: NextRequest) {
  let body: {
    curriculumId?: string
    subjectId?: string | null
    topic?: string
    lessonText?: string
    outputLocale?: string
    scope?: 'curriculum' | 'lesson' | 'slide'
    lessonNo?: number
    slideIndex?: number
    regenerate?: boolean
    imageEngine?: string | null
    gptQuality?: string | null
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: 'Body JSON không hợp lệ.' }, { status: 400 })
  }

  const auth = await getUserForCreditAction('Vui lòng đăng nhập.')
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: 401 })
  }

  const result = await generateCurriculumSlideImage({
    userId: auth.user.id,
    curriculumId: typeof body.curriculumId === 'string' ? body.curriculumId : '',
    subjectId: typeof body.subjectId === 'string' ? body.subjectId : null,
    topic: body.topic,
    lessonText: body.lessonText,
    outputLocale: body.outputLocale,
    scope: body.scope,
    lessonNo: body.lessonNo,
    slideIndex: body.slideIndex,
    regenerate: body.regenerate,
    imageEngine: body.imageEngine,
    gptQuality: body.gptQuality,
  })
  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        code: result.code,
        balance: result.balance,
        required: result.required,
        dailyQuota: result.dailyQuota,
      },
      { status: result.status }
    )
  }
  return NextResponse.json({
    success: true,
    creditsCharged: result.creditsCharged,
    chargeReason: result.chargeReason,
    dailyQuota: result.dailyQuota,
    infographic: result.infographic,
    alreadyStored: result.alreadyStored === true,
  })
}
