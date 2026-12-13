import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getUserForAction, getUserOrBypass } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchTeacherIdentity, saveTeacherGenderOnly } from '@/lib/db/teacher-identity-pg'
import { parseTeacherGender } from '@/lib/lop/teacher-public-name'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!isPgConfigured()) {
    return NextResponse.json({ authenticated: false, gender: null, givenName: '' })
  }
  const user = await getUserOrBypass()
  if (!user?.id) {
    return NextResponse.json({ authenticated: false, gender: null, givenName: '' })
  }
  const identity = await fetchTeacherIdentity(user.id)
  return NextResponse.json({
    authenticated: true,
    gender: identity.gender,
    givenName: identity.givenName,
  })
}

export async function PATCH(request: Request) {
  const auth = await getUserForAction()
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: 401 })
  }
  if (!isPgConfigured()) {
    return NextResponse.json({ error: 'Server database is not configured.' }, { status: 503 })
  }
  let body: { gender?: unknown }
  try {
    body = (await request.json()) as { gender?: unknown }
  } catch {
    return NextResponse.json({ error: 'JSON không hợp lệ.' }, { status: 400 })
  }
  const gender = parseTeacherGender(String(body.gender ?? ''))
  if (!gender) {
    return NextResponse.json({ error: 'Vui lòng chọn giới tính Nam hoặc Nữ.' }, { status: 400 })
  }
  const saved = await saveTeacherGenderOnly({
    userId: auth.user.id,
    gender,
  })
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: 500 })
  }
  revalidatePath('/lop')
  return NextResponse.json({ ok: true, gender: saved.gender })
}
