import { NextResponse } from 'next/server'
import { EMAIL_SESSION_COOKIE, EMAIL_SESSION_COOKIE_LEGACY } from '@/lib/auth/email-auth-config'
import { createEmailSessionTokenString, getEmailSessionCookieOptions } from '@/lib/auth/email-session-token'
import {
  phoneRemoteBrowserOrigin,
  readLocalPhonePublicOrigin,
} from '@/lib/curriculum/phone-remote-public-origin'
import { computerTeacherReturnPath, redeemPhoneRemoteLogin } from '@/lib/curriculum/phone-remote-store'

export const dynamic = 'force-dynamic'

/** Máy tính mở link từ điện thoại: đăng nhập giáo viên và vào đúng tiết, khung máy tính. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const redeemed = await redeemPhoneRemoteLogin(url.searchParams.get('k') || '')
  if (!redeemed) {
    return new NextResponse('Link máy tính không còn hiệu lực. Tạo link mới trên điện thoại.', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    })
  }
  const token = await createEmailSessionTokenString(redeemed.userId, redeemed.email)
  if (!token) {
    return new NextResponse('Không đăng nhập được tài khoản giáo viên.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    })
  }
  const browserOrigin =
    phoneRemoteBrowserOrigin({
      forwardedHost: req.headers.get('x-forwarded-host'),
      host: req.headers.get('host'),
      forwardedProto: req.headers.get('x-forwarded-proto'),
    }) || (await readLocalPhonePublicOrigin()) || url.origin
  const next = new URL(computerTeacherReturnPath(redeemed.snapshot, redeemed.id), browserOrigin)
  const res = NextResponse.redirect(next)
  const opts = getEmailSessionCookieOptions()
  res.cookies.set(EMAIL_SESSION_COOKIE, token, opts)
  res.cookies.set(EMAIL_SESSION_COOKIE_LEGACY, token, opts)
  return res
}
