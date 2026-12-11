import { NextRequest, NextResponse } from 'next/server'
import { getLopViewer } from '@/lib/lop/lop-viewer'
import { pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import {
  joinAndFetchLiveGameForStudentPg,
  lookupLiveGameByCodePg,
  submitLiveGameAnswerPg,
} from '@/lib/db/live-game-pg'

async function resolveStudentDisplayName(classId: string, userId: string, fallbackEmail?: string | null): Promise<string> {
  const row = await pgQueryOne<{ display_name: string | null }>(
    `select coalesce(
       (select r.display_name from public.class_roster_entries r where r.class_id = $1::uuid and r.user_id = $2::uuid limit 1),
       (select m.member_display_name from public.class_members m where m.class_id = $1::uuid and m.user_id = $2::uuid limit 1),
       (select p.full_name from public.profiles p where p.id = $2::uuid limit 1)
     ) as display_name`,
    [classId, userId]
  ).catch(() => null)
  const name = String(row?.display_name ?? '').trim()
  if (name) return name
  if (fallbackEmail) return fallbackEmail.split('@')[0]
  return 'Học sinh'
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const { code } = await context.params
    const game = await lookupLiveGameByCodePg(code)
    if (!game) {
      return NextResponse.json({ error: 'Không tìm thấy mã phòng chơi này.' }, { status: 404 })
    }

    const user = await getLopViewer(game.classId)
    if (!user) {
      return NextResponse.json(
        { error: 'Cần đăng nhập tài khoản học sinh hoặc vào lớp bằng mã lớp trước.', code: 'LOGIN_REQUIRED', classId: game.classId },
        { status: 401 }
      )
    }

    const customName = req.nextUrl.searchParams.get('name')?.trim().slice(0, 60)
    const displayName =
      customName || (await resolveStudentDisplayName(game.classId, user.id, user.email))

    const view = await joinAndFetchLiveGameForStudentPg({
      joinCode: code,
      userId: user.id,
      displayName,
    })
    if (!view) return NextResponse.json({ error: 'Không vào được phòng chơi.' }, { status: 404 })
    return NextResponse.json({ view })
  } catch (e) {
    console.error('[api/live-game/[code]] GET', e)
    return NextResponse.json({ error: 'Lỗi tải phòng chơi.' }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    if (!isPgConfigured()) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 503 })
    }
    const { code } = await context.params
    const game = await lookupLiveGameByCodePg(code)
    if (!game) {
      return NextResponse.json({ error: 'Không tìm thấy phòng chơi.' }, { status: 404 })
    }
    const user = await getLopViewer(game.classId)
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const choiceIndex = Number(body?.choiceIndex)
    if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 3) {
      return NextResponse.json({ error: 'Đáp án không hợp lệ.' }, { status: 400 })
    }

    const res = await submitLiveGameAnswerPg({
      joinCode: code,
      userId: user.id,
      choiceIndex,
    })
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 })
    }
    return NextResponse.json({ ok: true, alreadyAnswered: Boolean(res.alreadyAnswered) })
  } catch (e) {
    console.error('[api/live-game/[code]] POST', e)
    return NextResponse.json({ error: 'Không gửi được đáp án.' }, { status: 500 })
  }
}
