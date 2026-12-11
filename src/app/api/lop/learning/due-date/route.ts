import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function PATCH(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const assignmentId = typeof body?.assignmentId === 'string' ? body.assignmentId.trim() : ''
    const dueAtRaw = typeof body?.dueAt === 'string' ? body.dueAt.trim() : ''
    if (!UUID_RE.test(assignmentId)) {
      return NextResponse.json({ error: 'Thiếu assignmentId.' }, { status: 400 })
    }

    let dueAtIso: string | null = null
    if (dueAtRaw) {
      const parsed = new Date(dueAtRaw)
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json({ error: 'Định dạng thời hạn chưa hợp lệ.' }, { status: 400 })
      }
      dueAtIso = parsed.toISOString()
    }

    const updated = await pgQueryOne<{ id: string; due_at: string | null }>(
      `update public.class_learning_assignments
       set due_at = $3::timestamptz
       where id = $1::uuid and teacher_id = $2::uuid
       returning id::text, due_at::text`,
      [assignmentId, auth.user.id, dueAtIso]
    )
    if (!updated) {
      return NextResponse.json({ error: 'Không tìm thấy bài ôn thuộc quyền quản lý của thầy cô.' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, dueAt: updated.due_at })
  } catch (e) {
    console.error('[api/lop/learning/due-date] PATCH', e)
    return NextResponse.json({ error: 'Không cập nhật được thời hạn.' }, { status: 500 })
  }
}
