import { NextRequest, NextResponse } from 'next/server'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { isPgConfigured } from '@/lib/db/pool'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { fetchLearningPathByIdPg } from '@/lib/db/learning-path-pg'
import { recordPracticeDeckAttemptPg } from '@/lib/db/learning-review-tools-pg'
import { gradeLearningStep, type StudentAnswerPayload } from '@/lib/learning/grade-step'

export async function POST(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const body = await req.json().catch(() => ({}))
    const classId = typeof body?.classId === 'string' ? body.classId.trim() : ''
    const subjectId = typeof body?.subjectId === 'string' ? body.subjectId.trim() : ''
    const teacherId = typeof body?.teacherId === 'string' ? body.teacherId.trim() : ''
    const pathId = typeof body?.pathId === 'string' ? body.pathId.trim() : ''
    const originalStepId = typeof body?.originalStepId === 'string' ? body.originalStepId.trim() : ''
    const practiceMode =
      body?.practiceMode === 'mistakes' ||
      body?.practiceMode === 'due' ||
      body?.practiceMode === 'multi' ||
      body?.practiceMode === 'remedial'
        ? (body.practiceMode as 'mistakes' | 'due' | 'multi' | 'remedial')
        : 'mistakes'
    const payload = body?.payload as StudentAnswerPayload | undefined
    const ms = typeof body?.ms === 'number' && Number.isFinite(body.ms) ? body.ms : null
    const remedialId = typeof body?.remedialId === 'string' ? body.remedialId.trim() : undefined
    const isFinalStep = Boolean(body?.isFinalStep)

    if (!classId || !subjectId || !teacherId || !pathId || !originalStepId || !payload) {
      return NextResponse.json({ error: 'Thiếu dữ liệu chấm bài.' }, { status: 400 })
    }

    const user = await getLopViewer(classId)
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 })

    const access = await loadClassReviewAccess(classId, user.id, subjectId, teacherId)
    if (!access) return NextResponse.json({ error: 'Không có quyền truy cập lớp.' }, { status: 403 })

    const pathRow = await fetchLearningPathByIdPg(pathId)
    if (!pathRow) return NextResponse.json({ error: 'Không tìm thấy bài ôn.' }, { status: 404 })

    const step = pathRow.pathJson.steps.find((s) => s.id === originalStepId)
    if (!step) return NextResponse.json({ error: 'Không tìm thấy câu hỏi.' }, { status: 404 })

    const result = gradeLearningStep(pathRow.pathJson, step, payload)
    const { streak } = await recordPracticeDeckAttemptPg({
      userId: user.id,
      classId,
      pathId: pathRow.id,
      curriculumId: pathRow.curriculumId,
      lessonNo: pathRow.lessonNo,
      originalStepId: step.id,
      conceptKey: step.conceptKey,
      correct: result.correct,
      practiceMode,
      answerJson: payload as unknown as Record<string, unknown>,
      ms,
      remedialId,
      markRemedialCompleted: practiceMode === 'remedial' && isFinalStep && result.correct,
    })

    return NextResponse.json({ result, streak })
  } catch (e) {
    console.error('[lop/learning/practice-answer] POST', e)
    return NextResponse.json({ error: 'Không chấm được câu trả lời.' }, { status: 500 })
  }
}
