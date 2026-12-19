import { NextRequest, NextResponse } from 'next/server'
import { FORCE_REAL_LOGIN_COOKIE } from '@/lib/auth'
import { sanitizeLoginNext } from '@/lib/auth/sanitize-login-next'

/** Đặt cookie để tắt bypass dev, chuyển sang trang đăng nhập tài khoản thật */
export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get('next')
  const url = new URL('/auth/login', request.url)
  if (next) {
    url.searchParams.set('next', sanitizeLoginNext(next))
  }
  const res = NextResponse.redirect(url)
  res.cookies.set(FORCE_REAL_LOGIN_COOKIE, '1', {
    path: '/',
    maxAge: 60 * 60 * 24,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  })
  return res
}
