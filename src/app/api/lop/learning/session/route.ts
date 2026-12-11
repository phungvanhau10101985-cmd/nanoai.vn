import { NextRequest, NextResponse } from 'next/server'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { isPgConfigured } from '@/lib/db/pool'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { lessonIsAvailableInClassPg } from '@/lib/db/class-taught-lessons-pg'
import {
  ensureReviewAssignmentForTaughtLessonPg,
  fetchPublishedLearningPathPg,
} from '@/lib/db/learning-path-pg'
import {
  getOrCreateLearningProgressPg,
  listConceptMasteryForLessonPg,
} from '@/lib/db/learning-progress-pg'
import { buildStudentSession, type StudentSessionMode } from '@/lib/learning/build-session'

export async function GET(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const sp = req.nextUrl.searchParams
    const classId = String(sp.get('classId') ?? '').trim()
    const subjectId = String(sp.get('subject') ?? '').trim()
    const teacherId = String(sp.get('teacher') ?? '').trim()
    const curriculumId = String(sp.get('curriculum') ?? '').trim()
    const lessonNo = Math.floor(Number(sp.get('lesson')))

    if (!classId || !subjectId || !teacherId || !curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) {
      return NextResponse.json({ error: 'Thiếu tham số bài ôn.' }, { status: 400 })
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
    if (!published) {
      return NextResponse.json({
        ready: false,
        isTeacher: access.payload.isTeacher,
      })
    }

    const assignment = await ensureReviewAssignmentForTaughtLessonPg({
      classId,
      teacherId,
      subjectId,
      curriculumId,
      lessonNo,
      pathId: published.id,
    })
    if (!assignment) {
      return NextResponse.json({ error: 'Không khởi tạo được bài ôn.' }, { status: 500 })
    }

    const [progress, mastery] = await Promise.all([
      getOrCreateLearningProgressPg(assignment.id, user.id),
      listConceptMasteryForLessonPg(user.id, curriculumId, lessonNo),
    ])

    const modeParam = sp.get('mode')
    const mode: StudentSessionMode =
      modeParam === 'spaced_review' || (modeParam !== 'first_review' && (progress?.completedRuns ?? 0) >= 1)
        ? 'spaced_review'
        : 'first_review'

    const session = buildStudentSession(published.pathJson, mode, `${user.id}:${assignment.id}`)

    return NextResponse.json({
      ready: true,
      assignmentId: assignment.id,
      pathId: published.id,
      session,
      progress,
      mastery,
    })
  } catch (e) {
    console.error('[lop/learning/session] GET', e)
    return NextResponse.json({ error: 'Không tải được phiên ôn tập.' }, { status: 500 })
  }
}
