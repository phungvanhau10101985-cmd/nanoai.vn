import { NextRequest, NextResponse } from 'next/server'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { getUserOrBypass } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { insertLearningStepReportPg } from '@/lib/db/learning-path-pg'

export async function POST(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const body = await req.json().catch(() => ({}))
    const classId = typeof body?.classId === 'string' ? body.classId.trim() : ''
    const pathId = typeof body?.pathId === 'string' ? body.pathId.trim() : ''
    const stepId = typeof body?.stepId === 'string' ? body.stepId.trim() : ''
    const note = typeof body?.note === 'string' ? body.note.trim() : ''

    if (!pathId || !stepId || !note) {
      return NextResponse.json({ error: 'Vui lòng nhập ngắn gọn chỗ bị sai.' }, { status: 400 })
    }

    const user = classId ? await getLopViewer(classId) : await getUserOrBypass()
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 })

    const res = await insertLearningStepReportPg({
      classId: classId || null,
      pathId,
      stepId,
      reporterUserId: user.id,
      note,
    })
    if (!res.ok) {
      return NextResponse.json({ error: 'Không gửi được báo cáo.' }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[lop/learning/report-issue] POST', e)
    return NextResponse.json({ error: 'Lỗi hệ thống khi gửi báo cáo.' }, { status: 500 })
  }
}
