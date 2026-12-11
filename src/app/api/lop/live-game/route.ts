import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { loadClassDetailPayload } from '@/lib/lop/load-class-detail-payload'
import { createLiveGamePg, type LiveGameKind } from '@/lib/db/live-game-pg'

export async function POST(req: NextRequest) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const classId = typeof body?.classId === 'string' ? body.classId.trim() : ''
    const pathId = typeof body?.pathId === 'string' ? body.pathId.trim() : ''
    const gameKind: LiveGameKind =
      body?.gameKind === 'golden_bell' || body?.gameKind === 'team_battle'
        ? body.gameKind
        : 'speed_quiz'

    if (!classId || !pathId) {
      return NextResponse.json({ error: 'Thiếu lớp hoặc bài ôn.' }, { status: 400 })
    }

    const payload = await loadClassDetailPayload(classId, auth.user.id)
    if (!payload?.isTeacher) {
      return NextResponse.json({ error: 'Chỉ giáo viên lớp mới mở được trò chơi.' }, { status: 403 })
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
