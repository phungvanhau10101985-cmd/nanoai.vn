import { NextRequest, NextResponse } from 'next/server'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { isPgConfigured } from '@/lib/db/pool'
import { loadClassReviewAccess } from '@/lib/lop/class-review-access'
import { lessonIsAvailableInClassPg } from '@/lib/db/class-taught-lessons-pg'
import { ensureReviewAssignmentForTaughtLessonPg } from '@/lib/db/learning-path-pg'
import {
  ensureSharedLearningPathForLessonServer,
  notifyClassLearningReviewReady,
} from '@/lib/learning/generate-lesson-path-server'

export const maxDuration = 120

/**
 * Dự phòng tự động chuẩn bị lộ trình ôn tương tác nếu tiết đã gắn vào lớp nhưng bài ôn đang tạo dở hoặc chưa từng tạo.
 * Chỉ gọi AI 1 lần cho bản dùng chung (`shared`), sau đó mọi lớp khác dùng lại cache.
 */
export async function POST(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ ready: false, reason: 'db_unconfigured' }, { status: 503 })
    }
    const body = await req.json().catch(() => ({}))
    const classId = typeof body?.classId === 'string' ? body.classId.trim() : ''
    const subjectId = typeof body?.subjectId === 'string' ? body.subjectId.trim() : ''
    const teacherId = typeof body?.teacherId === 'string' ? body.teacherId.trim() : ''
    const curriculumId = typeof body?.curriculumId === 'string' ? body.curriculumId.trim() : ''
    const lessonNo = Math.floor(Number(body?.lessonNo))

    if (!classId || !subjectId || !teacherId || !curriculumId || !Number.isFinite(lessonNo) || lessonNo < 1) {
      return NextResponse.json({ ready: false, error: 'Thiếu tham số tiết học.' }, { status: 400 })
    }

    const user = await getLopViewer(classId)
    if (!user) return NextResponse.json({ ready: false, error: 'Chưa đăng nhập.' }, { status: 401 })

    const access = await loadClassReviewAccess(classId, user.id, subjectId, teacherId)
    if (!access) return NextResponse.json({ ready: false, error: 'Không có quyền truy cập lớp.' }, { status: 403 })

    const available = await lessonIsAvailableInClassPg({
      classId,
      teacherId,
      subjectId,
      curriculumId,
      lessonNo,
      gradeLevelId: access.payload.cls.grade_level_id,
    })
    if (!available) return NextResponse.json({ ready: false, error: 'Tiết học không thuộc môn của lớp.' }, { status: 404 })

    const ensured = await ensureSharedLearningPathForLessonServer({
      curriculumId,
      lessonNo,
      actorUserId: teacherId,
    })
    if (!ensured.ok) {
      return NextResponse.json({ ready: false, reason: ensured.reason })
    }

    await ensureReviewAssignmentForTaughtLessonPg({
      classId,
      teacherId,
      subjectId,
      curriculumId,
      lessonNo,
      pathId: ensured.path.id,
    })

    if (ensured.generatedNow) {
      void notifyClassLearningReviewReady({
        classId,
        teacherId,
        subjectId,
        curriculumId,
        lessonNo,
        path: ensured.path,
        notifyStudents: false,
      }).catch((e) => console.error('[lop/learning/ensure] notify teacher', e))
    }

    return NextResponse.json({ ready: true, pathId: ensured.path.id })
  } catch (e) {
    console.error('[lop/learning/ensure] POST', e)
    return NextResponse.json({ ready: false, error: 'Không chuẩn bị được bài ôn.' }, { status: 500 })
  }
}
