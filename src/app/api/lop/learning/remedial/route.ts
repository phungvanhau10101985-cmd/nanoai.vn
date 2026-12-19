import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchClassNameByIdPg } from '@/lib/db/classes-pg'
import { teacherMayScanClassPg } from '@/lib/db/answer-card-pg'
import { deliverUserNotificationPg } from '@/lib/notifications/deliver-user-notification-pg'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_REMEDIAL_TARGETS = 200

export async function POST(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const classId = typeof body?.classId === 'string' ? body.classId.trim() : ''
    const subjectId = typeof body?.subjectId === 'string' ? body.subjectId.trim() : ''
    const curriculumId = typeof body?.curriculumId === 'string' ? body.curriculumId.trim() : ''
    const pathId = typeof body?.pathId === 'string' ? body.pathId.trim() : ''
    const lessonNo = Math.floor(Number(body?.lessonNo))
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 180) : ''
    const stepIds = Array.isArray(body?.stepIds)
      ? body.stepIds.map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 100)
      : []
    const requestedTargetIds = Array.isArray(body?.targetUserIds)
      ? Array.from(
          new Set(
            body.targetUserIds
              .map((x: unknown) => String(x).trim())
              .filter((id: string) => UUID_RE.test(id))
          )
        ).slice(0, MAX_REMEDIAL_TARGETS)
      : []

    if (
      !UUID_RE.test(classId) ||
      !subjectId ||
      !UUID_RE.test(curriculumId) ||
      !UUID_RE.test(pathId) ||
      !Number.isFinite(lessonNo) ||
      lessonNo < 1 ||
      requestedTargetIds.length === 0
    ) {
      return NextResponse.json({ error: 'Thiếu thông tin giao bài luyện bổ trợ.' }, { status: 400 })
    }

    const canTeach = await teacherMayScanClassPg(classId, auth.user.id)
    if (canTeach !== true) {
      return NextResponse.json({ error: 'Chỉ giáo viên của lớp mới có quyền giao bài luyện bổ trợ.' }, { status: 403 })
    }

    const memberRows = await pgQuery<{ user_id: string }>(
      `select user_id::text as user_id
       from public.class_members
       where class_id = $1::uuid and user_id = any($2::uuid[])`,
      [classId, requestedTargetIds]
    )
    const targetUserIds = memberRows.map((r) => r.user_id)
    if (targetUserIds.length === 0) {
      return NextResponse.json({ error: 'Không có học sinh hợp lệ thuộc lớp này.' }, { status: 400 })
    }

    const row = await pgQueryOne<{ id: string }>(
      `insert into public.class_remedial_assignments
         (class_id, teacher_id, subject_id, curriculum_id, lesson_no, path_id, title, step_ids, target_user_ids)
       values ($1::uuid, $2::uuid, $3, $4::uuid, $5::int, $6::uuid, $7, $8::jsonb, $9::jsonb)
       returning id::text`,
      [
        classId,
        auth.user.id,
        subjectId,
        curriculumId,
        lessonNo,
        pathId,
        title || `Luyện bổ trợ Tiết ${lessonNo}`,
        JSON.stringify(stepIds),
        JSON.stringify(targetUserIds),
      ]
    )
    if (!row) {
      return NextResponse.json({ error: 'Không tạo được bài luyện bổ trợ.' }, { status: 500 })
    }

    const className = (await fetchClassNameByIdPg(classId))?.trim() || 'Lớp học'
    const playUrl = `/lop/${encodeURIComponent(classId)}/on-bai/luyen-them/${encodeURIComponent(row.id)}?subject=${encodeURIComponent(subjectId)}&teacher=${encodeURIComponent(auth.user.id)}`

    await Promise.allSettled(
      targetUserIds.map((uid: string) =>
        deliverUserNotificationPg({
          user_id: uid,
          type: 'learning_remedial_assigned',
          title: `Thầy cô gửi bài luyện thêm · Tiết ${lessonNo}`,
          body: `${className}: "${title || `Luyện bổ trợ Tiết ${lessonNo}`}" — Ôn ngắn vài câu để chắc phần còn nhầm nhé!`,
          meta: {
            skip_email: true,
            push_url: playUrl,
            remedial_id: row.id,
          },
        })
      )
    )

    return NextResponse.json({ ok: true, id: row.id, targetCount: targetUserIds.length })
  } catch (e) {
    console.error('[api/lop/learning/remedial] POST', e)
    return NextResponse.json({ error: 'Lỗi khi giao bài luyện bổ trợ.' }, { status: 500 })
  }
}
