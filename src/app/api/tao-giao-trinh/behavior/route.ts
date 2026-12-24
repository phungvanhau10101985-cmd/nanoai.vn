import { NextResponse } from 'next/server'
import { getUserOrBypass } from '@/lib/auth'
import { isRateLimited } from '@/lib/api/simple-ip-rate-limit'
import { isGuestTrialEmail } from '@/lib/guest-credit-trial'
import { parseCurriculumBehaviorPayload } from '@/lib/curriculum/curriculum-behavior'
import {
  recordCurriculumBehaviorSectionPg,
  recordCurriculumBehaviorStartPg,
  recordCurriculumBehaviorTickPg,
} from '@/lib/db/curriculum-behavior-pg'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const user = await getUserOrBypass()
  if (!user?.id || isGuestTrialEmail(user.email)) {
    return NextResponse.json({ ok: true, ignored: true })
  }

  if (isRateLimited(`curriculum-behavior:${user.id}`, 180, 60_000)) {
    return NextResponse.json({ ok: true, throttled: true })
  }

  let body: unknown
  try {
    const raw = await req.text()
    if (!raw || raw.length > 4096) {
      return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 })
    }
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 })
  }

  const parsed = parseCurriculumBehaviorPayload(body)
  if (!parsed) {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 })
  }

  switch (parsed.type) {
    case 'start':
      await recordCurriculumBehaviorStartPg({
        userId: user.id,
        sessionId: parsed.sessionId,
        curriculumId: parsed.curriculumId,
        surface: parsed.surface,
        lessonNo: parsed.lessonNo,
        initialSection: parsed.initialSection,
      })
      return NextResponse.json({ ok: true })
    case 'heartbeat':
    case 'end':
      await recordCurriculumBehaviorTickPg({
        userId: user.id,
        sessionId: parsed.sessionId,
        curriculumId: parsed.curriculumId,
        surface: parsed.surface,
        deltaSeconds: parsed.deltaSeconds,
        lessonNo: parsed.lessonNo,
        ended: parsed.type === 'end',
      })
      return NextResponse.json({ ok: true })
    case 'section':
      await recordCurriculumBehaviorSectionPg({
        userId: user.id,
        sessionId: parsed.sessionId,
        curriculumId: parsed.curriculumId,
        sectionKey: parsed.sectionKey,
        lessonNo: parsed.lessonNo,
      })
      return NextResponse.json({ ok: true })
  }
}
