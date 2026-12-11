import { NextRequest, NextResponse } from 'next/server'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { isPgConfigured } from '@/lib/db/pool'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { ensureReviewAssignmentForTaughtLessonPg } from '@/lib/db/learning-path-pg'
import { resetLearningProgressForReplayPg } from '@/lib/db/learning-progress-pg'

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

    if (!classId || !subjectId || !teacherId || !curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) {
      return NextResponse.json({ error: 'Thiếu tham số.' }, { status: 400 })
    }

    const user = await getLopViewer(classId)
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 })

    const access = await loadClassReviewAccess(classId, user.id, subjectId, teacherId)
    if (!access) return NextResponse.json({ error: 'Không có quyền truy cập lớp.' }, { status: 403 })

    const assignment = await ensureReviewAssignmentForTaughtLessonPg({
      classId,
      teacherId,
      subjectId,
      curriculumId,
      lessonNo,
    })
    if (!assignment) return NextResponse.json({ error: 'Không tìm thấy bài ôn.' }, { status: 404 })

    const progress = await resetLearningProgressForReplayPg(assignment.id, user.id)
    return NextResponse.json({ ok: true, progress })
  } catch (e) {
    console.error('[lop/learning/replay] POST', e)
    return NextResponse.json({ error: 'Không đặt lại được lượt ôn.' }, { status: 500 })
  }
}
