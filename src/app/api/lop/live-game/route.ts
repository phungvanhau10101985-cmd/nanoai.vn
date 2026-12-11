import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { loadClassDetailPayload } from '@/lib/lop/load-class-detail-payload'
import { teacherCanSaveCurriculumPg } from '@/lib/db/class-teacher-curricula-pg'
import { lessonIsAvailableInClassPg } from '@/lib/db/class-taught-lessons-pg'
import { fetchPublishedLearningPathPg } from '@/lib/db/learning-path-pg'
import { ensureSharedLearningPathForLessonServer } from '@/lib/learning/generate-lesson-path-server'
import { createLiveGamePg, type LiveGameKind } from '@/lib/db/live-game-pg'

export const maxDuration = 120

export async function POST(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const classId = typeof body?.classId === 'string' ? body.classId.trim() : ''
    let pathId = typeof body?.pathId === 'string' ? body.pathId.trim() : ''
    const subjectId = typeof body?.subjectId === 'string' ? body.subjectId.trim() : ''
    const curriculumId = typeof body?.curriculumId === 'string' ? body.curriculumId.trim() : ''
    const lessonNo = Math.floor(Number(body?.lessonNo ?? 0))
    const gameKind: LiveGameKind =
      body?.gameKind === 'golden_bell' || body?.gameKind === 'team_battle'
        ? body.gameKind
        : 'speed_quiz'

    if (!classId) {
      return NextResponse.json(
        { error: 'Vui lòng chọn lớp (bắt buộc) để gắn cho trò chơi.' },
        { status: 400 }
      )
    }
    if (!pathId && (!curriculumId || lessonNo < 1)) {
      return NextResponse.json({ error: 'Thiếu tiết học để mở trò chơi.' }, { status: 400 })
    }

    const payload = await loadClassDetailPayload(classId, auth.user.id)
    if (!payload?.isTeacher) {
      return NextResponse.json({ error: 'Chỉ giáo viên lớp mới mở được trò chơi.' }, { status: 403 })
    }

    // Nếu tiết chưa có sẵn lộ trình ôn xuất bản → tự động chuẩn bị từ cache chung hoặc AI ngay khi mở game
    if (!pathId && curriculumId && lessonNo >= 1) {
      const canAccess =
        (subjectId
          ? await lessonIsAvailableInClassPg({
              classId,
              teacherId: auth.user.id,
              subjectId,
              curriculumId,
              lessonNo,
              gradeLevelId: payload.cls.grade_level_id,
            })
          : false) || (await teacherCanSaveCurriculumPg(auth.user.id, curriculumId))

      if (!canAccess) {
        return NextResponse.json({ error: 'Tiết học không thuộc môn của lớp này.' }, { status: 403 })
      }

      const existing = await fetchPublishedLearningPathPg(curriculumId, lessonNo, auth.user.id)
      if (existing) {
        pathId = existing.id
      } else {
        const ensured = await ensureSharedLearningPathForLessonServer({
          curriculumId,
          lessonNo,
          actorUserId: auth.user.id,
        })
        if (!ensured.ok) {
          return NextResponse.json(
            { error: 'Chưa tạo được bộ câu hỏi từ giáo trình này. Thử tạo bài ôn trong mục Ôn bài trước nhé.' },
            { status: 400 }
          )
        }
        pathId = ensured.path.id
      }
    }

    const created = await createLiveGamePg({
      classId,
      teacherId: auth.user.id,
      pathId,
      gameKind,
    })
    if ('error' in created) {
      return NextResponse.json({ error: created.error }, { status: 400 })
    }
    return NextResponse.json(created)
  } catch (e) {
    console.error('[api/lop/live-game] POST', e)
    return NextResponse.json({ error: 'Không mở được phòng chơi.' }, { status: 500 })
  }
}
