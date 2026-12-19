import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { pgQueryOne } from '@/lib/db/pg-query'
import { getProfileRoleWithFallback } from '@/lib/db/read-user-dashboard-pg'
import { isPgConfigured } from '@/lib/db/pool'
import {
  fetchLearningPathByIdPg,
  markClassLearningAssignmentReviewedPg,
  resolveOpenReportsForPathPg,
  upsertPersonalLearningPathPg,
} from '@/lib/db/learning-path-pg'
import { parseAndNormalizeLearningPath } from '@/lib/learning/path-schema'

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    const { id } = await context.params
    const row = await fetchLearningPathByIdPg(id)
    if (!row) {
      return NextResponse.json({ error: 'Không tìm thấy lộ trình.' }, { status: 404 })
    }
    if (row.mode === 'personal' && row.userId !== auth.user.id) {
      return NextResponse.json({ error: 'Không có quyền xem bản riêng này.' }, { status: 403 })
    }
    return NextResponse.json({ path: row })
  } catch (e) {
    console.error('[learning-path/[id]] GET', e)
    return NextResponse.json({ error: 'Lỗi tải lộ trình.' }, { status: 500 })
  }
}

export async function PUT(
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
      return NextResponse.json({ error: 'Không có quyền chỉnh sửa bản riêng của giáo viên khác.' }, { status: 403 })
    }

    const role = await getProfileRoleWithFallback(auth.user.id)
    const isAdmin = role === 'admin'
    const isOwner = existing.userId === auth.user.id
    const isTeacher = isOwner || isAdmin || Boolean(
      await pgQueryOne<{ ok: number }>(
        `select 1 as ok from public.classes where teacher_id = $1::uuid limit 1`,
        [auth.user.id]
      ).catch(() => null)
    )
    if (!isTeacher) {
      return NextResponse.json({ error: 'Chỉ giáo viên hoặc chủ lộ trình mới có quyền duyệt/cập nhật lộ trình.' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))

    // Duyệt nhanh bản đã xuất bản mà không sửa nội dung (không cần tạo bản riêng thừa, 0 credit)
    if (body?.approveOnly === true && existing.status === 'published') {
      await markClassLearningAssignmentReviewedPg({
        teacherId: auth.user.id,
        curriculumId: existing.curriculumId,
        lessonNo: existing.lessonNo,
        pathId: existing.id,
      }).catch(() => {})
      await resolveOpenReportsForPathPg(existing.id).catch(() => {})
      return NextResponse.json({ path: existing, approved: true })
    }

    const normalized = parseAndNormalizeLearningPath(body?.pathJson, existing.pathJson.title)
    if (!normalized) {
      return NextResponse.json(
        { error: 'Nội dung lộ trình chưa hợp lệ (cần ít nhất 1 khái niệm và 2 bước đầy đủ).' },
        { status: 400 }
      )
    }

    const status: 'draft' | 'published' = body?.status === 'draft' ? 'draft' : 'published'

    // Luôn lưu vào bản riêng của giáo viên để không ảnh hưởng giáo viên khác dùng bản chung
    const saved = await upsertPersonalLearningPathPg({
      curriculumId: existing.curriculumId,
      lessonNo: existing.lessonNo,
      userId: auth.user.id,
      pathJson: normalized,
      sourceHash: existing.sourceHash,
      status,
    })

    if (!saved) {
      return NextResponse.json({ error: 'Không lưu được thay đổi.' }, { status: 500 })
    }

    if (status === 'published') {
      await markClassLearningAssignmentReviewedPg({
        teacherId: auth.user.id,
        curriculumId: existing.curriculumId,
        lessonNo: existing.lessonNo,
        pathId: saved.id,
      }).catch(() => {})
    }

    // Đánh dấu các báo cáo lỗi câu của bài ôn này đã được giáo viên xử lý
    await resolveOpenReportsForPathPg(existing.id).catch(() => {})
    if (saved.id !== existing.id) {
      await resolveOpenReportsForPathPg(saved.id).catch(() => {})
    }

    return NextResponse.json({ path: saved, approved: status === 'published' })
  } catch (e) {
    console.error('[learning-path/[id]] PUT', e)
    return NextResponse.json({ error: 'Lỗi lưu lộ trình.' }, { status: 500 })
  }
}
