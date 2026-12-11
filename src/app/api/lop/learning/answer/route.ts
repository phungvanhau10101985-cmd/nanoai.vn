import { NextRequest, NextResponse } from 'next/server'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { isPgConfigured } from '@/lib/db/pool'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { lessonIsAvailableInClassPg } from '@/lib/db/class-taught-lessons-pg'
import {
  ensureReviewAssignmentForTaughtLessonPg,
  fetchPublishedLearningPathPg,
} from '@/lib/db/learning-path-pg'
import { recordStepAttemptAndProgressPg } from '@/lib/db/learning-progress-pg'
import { recordStudentStudyStreakPg } from '@/lib/db/learning-review-tools-pg'
import { selectSessionSteps, type StudentSessionMode } from '@/lib/learning/build-session'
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
    const curriculumId = typeof body?.curriculumId === 'string' ? body.curriculumId.trim() : ''
    const lessonNo = Math.floor(Number(body?.lessonNo))
    const stepId = typeof body?.stepId === 'string' ? body.stepId.trim() : ''
    const mode: StudentSessionMode = body?.mode === 'spaced_review' ? 'spaced_review' : 'first_review'
    const payload = body?.payload as StudentAnswerPayload | undefined
    const ms = typeof body?.ms === 'number' && Number.isFinite(body.ms) ? body.ms : null

    if (
      !classId ||
      !subjectId ||
      !teacherId ||
      !curriculumId ||
      !Number.isFinite(lessonNo) ||
      lessonNo < 1 ||
      !stepId ||
      !payload ||
      typeof payload.kind !== 'string'
    ) {
      return NextResponse.json({ error: 'Dữ liệu gửi lên chưa đầy đủ.' }, { status: 400 })
    }

    const user = await getLopViewer(classId)
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 })

    const access = await loadClassReviewAccess(classId, user.id, subjectId, teacherId)
    if (!access) return NextResponse.json({ error: 'Không có quyền truy cập lớp.' }, { status: 403 })

    const available = await lessonIsAvailableInClassPg({
      classId,
      teacherId,
      subjectId,
      curriculumId,
      lessonNo,
      gradeLevelId: access.payload.cls.grade_level_id,
    })
    if (!available) return NextResponse.json({ error: 'Tiết học không thuộc môn của lớp.' }, { status: 404 })

    const published = await fetchPublishedLearningPathPg(curriculumId, lessonNo, teacherId)
    if (!published) return NextResponse.json({ error: 'Lộ trình chưa sẵn sàng.' }, { status: 404 })

    const assignment = await ensureReviewAssignmentForTaughtLessonPg({
      classId,
      teacherId,
      subjectId,
      curriculumId,
      lessonNo,
      pathId: published.id,
    })
    if (!assignment) return NextResponse.json({ error: 'Không tìm thấy bài ôn.' }, { status: 500 })

    const sessionSteps = selectSessionSteps(published.pathJson, mode)
    const stepIndex = sessionSteps.findIndex((s) => s.id === stepId)
    if (stepIndex < 0) {
      return NextResponse.json({ error: 'Không tìm thấy bước học này.' }, { status: 404 })
    }
    const step = sessionSteps[stepIndex]

    const result = gradeLearningStep(published.pathJson, step, payload)
    const isSibling = payload.kind === 'sibling'
    // Với bước có chấm điểm, chỉ cho tiến sang bước tiếp theo khi đã trả lời ĐÚNG
    const advanceStep = !result.isGraded || result.correct

    const saved = await recordStepAttemptAndProgressPg({
      assignmentId: assignment.id,
      userId: user.id,
      classId,
      curriculumId,
      lessonNo,
      pathId: published.id,
      itemId: step.id,
      conceptKey: step.conceptKey,
      stepIndex,
      totalSteps: sessionSteps.length,
      isGraded: result.isGraded,
      correct: result.correct,
      isSibling,
      advanceStep,
      answerJson: payload,
      ms,
    })

    const streak = await recordStudentStudyStreakPg(
      user.id,
      Boolean(saved.progress?.completedAt && advanceStep && stepIndex + 1 >= sessionSteps.length)
    ).catch(() => null)

    return NextResponse.json({
      result,
      progress: saved.progress,
      conceptMastery: saved.conceptMastery,
      streak,
    })
  } catch (e) {
    console.error('[lop/learning/answer] POST', e)
    return NextResponse.json({ error: 'Không chấm được câu trả lời.' }, { status: 500 })
  }
}
