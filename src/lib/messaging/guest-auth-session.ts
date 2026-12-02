import type { NextRequest, NextResponse } from 'next/server'
import { EMAIL_SESSION_MAX_AGE_SEC } from '@/lib/auth/email-session-max-age'
import { writeGuestAccountCookie } from '@/lib/messaging/guest-account-session'
import { provenGuestIdFromCookieValues, signGuestCapability } from '@/lib/messaging/guest-capability'
import { isValidMessagingGuestSessionId } from '@/lib/messaging/guest-session-id'

export const MESSAGING_GUEST_SESSION_COOKIE = 'app_guest_session_id'
export const MESSAGING_GUEST_SESSION_COOKIE_LEGACY = 'nanoai_guest_session_id'
/** Cookie JS đọc được để giữ id trên iOS. Không dùng làm bằng chứng đăng nhập. */
export const MESSAGING_GUEST_SESSION_SYNC_COOKIE = 'app_guest_session_sync'
export const MESSAGING_GUEST_SESSION_HEADER = 'x-guest-session-id'

/** Khớp cookie HttpOnly (đồng bộ với localStorage phía client). */
export const MESSAGING_GUEST_SESSION_STORAGE_KEY = 'app_guest_session_id'
export const MESSAGING_GUEST_SESSION_STORAGE_KEY_LEGACY = 'nanoai_guest_session_id'

/** Header không còn là bằng chứng. Giữ hàm để caller cũ không đọc nhầm UUID client tự gửi. */
export function readGuestSessionIdFromHeader(_request: NextRequest): string | null {
  return null
}

export function readGuestSessionIdFromRequest(request: NextRequest): string | null {
  return provenGuestIdFromCookieValues(
    request.cookies.get(MESSAGING_GUEST_SESSION_COOKIE)?.value,
    request.cookies.get(MESSAGING_GUEST_SESSION_COOKIE_LEGACY)?.value
  )
}

/** Cùng cookie HttpOnly đã ký. UUID trần trong header hoặc cookie sync không được nhận. */
export function readLooseGuestSessionIdFromRequest(request: NextRequest): string | null {
  return readGuestSessionIdFromRequest(request)
}

export function readGuestSessionIdFromRequestStrictOrLoose(request: NextRequest): string | null {
  return readGuestSessionIdFromRequest(request)
}

export function createGuestSessionId(): string {
  return crypto.randomUUID()
}

export function writeGuestSessionCookie(response: NextResponse, request: NextRequest, sessionId: string) {
  const proven = signGuestCapability(sessionId)
  const opts = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    /** Đồng bộ với phiên email + guest account (`EMAIL_SESSION_MAX_AGE_DAYS`). */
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
    response.cookies.set(MESSAGING_GUEST_SESSION_COOKIE, proven, opts)
    response.cookies.set(MESSAGING_GUEST_SESSION_COOKIE_LEGACY, proven, opts)
  }
  response.cookies.set(MESSAGING_GUEST_SESSION_SYNC_COOKIE, sessionId, syncOpts)
}

export function writeGuestSessionHeader(response: NextResponse, sessionId: string) {
  response.headers.set(MESSAGING_GUEST_SESSION_HEADER, sessionId)
}

/**
 * Gia hạn cookie phiên (maxAge) và gửi header — client đồng bộ lại localStorage.
 * Gọi cho **mọi** response khi khách ẩn danh đã có session (không chỉ lần tạo mới),
 * tránh mất lịch sử trên iOS/Safari khi WebKit xóa storage nhưng cookie HttpOnly còn.
 */
export function mirrorGuestSessionToClient(response: NextResponse, request: NextRequest, sessionId: string) {
  if (!isValidMessagingGuestSessionId(sessionId)) return
  writeGuestSessionCookie(response, request, sessionId)
  writeGuestSessionHeader(response, sessionId)
}

type GuestIdentityMirrorOpts = {
  newSessionId: string | null
  user?: { id?: string } | null
  effectiveExternalThreadId: string
  effectiveGuestAccountId: string | null
}

/**
 * Đồng bộ cookie + header tài khoản / session khách sau mỗi API thành công.
 */
export function applyGuestIdentityToResponse(
  response: NextResponse,
  request: NextRequest,
  opts: GuestIdentityMirrorOpts
): void {
  const { newSessionId, user, effectiveExternalThreadId, effectiveGuestAccountId } = opts
  if (effectiveGuestAccountId) {
    writeGuestAccountCookie(response, request, effectiveGuestAccountId)
  }
  if (newSessionId) {
    mirrorGuestSessionToClient(response, request, newSessionId)
    return
  }
  if (
    !effectiveGuestAccountId &&
    !user?.id &&
    isValidMessagingGuestSessionId(effectiveExternalThreadId)
  ) {
    mirrorGuestSessionToClient(response, request, effectiveExternalThreadId)
  }
}
