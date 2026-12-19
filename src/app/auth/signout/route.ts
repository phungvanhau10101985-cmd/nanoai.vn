import { NextResponse } from 'next/server'
import { clearEmailSessionCookie } from '@/lib/auth/email-session-token'
import { getPublicAppUrlForServer } from '@/lib/auth/public-app-url'
import { embeddableCookieFlags } from '@/lib/http/cross-site-cookie'
import {
  MESSAGING_GUEST_ACCOUNT_COOKIE,
  MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY,
  MESSAGING_GUEST_ACCOUNT_SYNC_COOKIE,
} from '@/lib/messaging/guest-account-session'

export async function POST(request: Request) {
  await clearEmailSessionCookie()
  const base = getPublicAppUrlForServer(request).replace(/\/$/, '')
  const res = NextResponse.redirect(`${base}/`)
  const isProd = process.env.NODE_ENV === 'production'
  const clearHttpOnly = { path: '/', httpOnly: true, maxAge: 0, ...embeddableCookieFlags(isProd) }
  const clearSync = { path: '/', httpOnly: false, maxAge: 0, ...embeddableCookieFlags(isProd) }
  res.cookies.set(MESSAGING_GUEST_ACCOUNT_COOKIE, '', clearHttpOnly)
  res.cookies.set(MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY, '', clearHttpOnly)
  res.cookies.set(MESSAGING_GUEST_ACCOUNT_SYNC_COOKIE, '', clearSync)
  return res
}
