import type { NextRequest, NextResponse } from 'next/server'
import { EMAIL_SESSION_MAX_AGE_SEC } from '@/lib/auth/email-session-max-age'
import { provenGuestIdFromCookieValues, signGuestCapability } from '@/lib/messaging/guest-capability'
import {
  MESSAGING_GUEST_ACCOUNT_COOKIE,
  MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY,
  MESSAGING_GUEST_ACCOUNT_HEADER,
  MESSAGING_GUEST_ACCOUNT_SYNC_COOKIE,
} from '@/lib/messaging/guest-browser-keys'

export {
  MESSAGING_GUEST_ACCOUNT_COOKIE,
  MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY,
  MESSAGING_GUEST_ACCOUNT_SYNC_COOKIE,
  MESSAGING_GUEST_ACCOUNT_HEADER,
  MESSAGING_GUEST_ACCOUNT_STORAGE_KEY,
  MESSAGING_GUEST_ACCOUNT_STORAGE_KEY_LEGACY,
} from '@/lib/messaging/guest-browser-keys'

/** Chỉ cookie HttpOnly đã ký. Header và cookie sync do JS đọc được không phải bằng chứng. */
export function readGuestAccountIdFromRequest(request: NextRequest): string | null {
  return provenGuestIdFromCookieValues(
    request.cookies.get(MESSAGING_GUEST_ACCOUNT_COOKIE)?.value,
    request.cookies.get(MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY)?.value
  )
}

export function writeGuestAccountCookie(response: NextResponse, request: NextRequest, accountId: string) {
  const proven = signGuestCapability(accountId)
  const opts = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    /** Cùng thời hạn cookie phiên email (`EMAIL_SESSION_MAX_AGE_DAYS`, mặc định ~10 năm). */
    maxAge: EMAIL_SESSION_MAX_AGE_SEC,
  }
  const syncOpts = {
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: EMAIL_SESSION_MAX_AGE_SEC,
  }
  if (proven) {
    response.cookies.set(MESSAGING_GUEST_ACCOUNT_COOKIE, proven, opts)
    response.cookies.set(MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY, proven, opts)
  }
  response.cookies.set(MESSAGING_GUEST_ACCOUNT_SYNC_COOKIE, accountId, syncOpts)
  response.headers.set(MESSAGING_GUEST_ACCOUNT_HEADER, accountId)
}
