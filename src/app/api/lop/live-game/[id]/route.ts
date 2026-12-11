import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import {
  fetchLiveGameStateForTeacherPg,
  updateLiveGamePhasePg,
} from '@/lib/db/live-game-pg'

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
    const view = await fetchLiveGameStateForTeacherPg(id, auth.user.id)
    if (!view) return NextResponse.json({ error: 'Không tìm thấy phòng chơi.' }, { status: 404 })
    return NextResponse.json({ view })
  } catch (e) {
    console.error('[api/lop/live-game/[id]] GET', e)
    return NextResponse.json({ error: 'Lỗi tải phòng chơi.' }, { status: 500 })
  }
}

export async function PATCH(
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
    const body = await req.json().catch(() => ({}))
    const action = body?.action
    if (
      action !== 'start_question' &&
      action !== 'reveal' &&
      action !== 'next_question' &&
      action !== 'rescue_all' &&
      action !== 'end_game'
    ) {
      return NextResponse.json({ error: 'Hành động không hợp lệ.' }, { status: 400 })
    }

    const view = await updateLiveGamePhasePg({
      gameId: id,
      teacherId: auth.user.id,
      action,
    })
    if (!view) return NextResponse.json({ error: 'Không cập nhật được phòng chơi.' }, { status: 404 })
    return NextResponse.json({ view })
  } catch (e) {
    console.error('[api/lop/live-game/[id]] PATCH', e)
    return NextResponse.json({ error: 'Lỗi điều khiển phòng chơi.' }, { status: 500 })
  }
}
