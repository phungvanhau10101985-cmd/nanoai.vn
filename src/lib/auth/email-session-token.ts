import { SignJWT } from 'jose'
import { cookies } from 'next/headers'
import {
  EMAIL_SESSION_COOKIE,
  EMAIL_SESSION_COOKIE_LEGACY,
  getPrimaryAuthJwtSecretBytes,
  isEmailAuthEnabled,
} from '@/lib/auth/email-auth-config'
import { EMAIL_SESSION_MAX_AGE_SEC } from '@/lib/auth/email-session-max-age'
import { embeddableCookieFlags } from '@/lib/http/cross-site-cookie'

export { EMAIL_SESSION_MAX_AGE_SEC }

export function getEmailSessionCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production'
  return {
    path: '/',
    httpOnly: true,
    maxAge: EMAIL_SESSION_MAX_AGE_SEC,
    ...embeddableCookieFlags(isProd),
  }
}

export async function createEmailSessionTokenString(userId: string, email: string): Promise<string | null> {
  const secret = getPrimaryAuthJwtSecretBytes()
  if (!secret) return null
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${EMAIL_SESSION_MAX_AGE_SEC}s`)
    .sign(secret)
}

export async function setEmailSessionCookie(userId: string, email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isEmailAuthEnabled()) return { ok: false, error: 'email_auth_disabled' }
  const token = await createEmailSessionTokenString(userId, email)
  if (!token) return { ok: false, error: 'auth_jwt_secret_missing' }
  const opts = getEmailSessionCookieOptions()
  cookies().set(EMAIL_SESSION_COOKIE, token, opts)
  cookies().set(EMAIL_SESSION_COOKIE_LEGACY, token, opts)
  return { ok: true }
}

export async function clearEmailSessionCookie(): Promise<void> {
  try {
    const isProd = process.env.NODE_ENV === 'production'
    const clear = { path: '/', httpOnly: true, maxAge: 0, ...embeddableCookieFlags(isProd) }
    cookies().set(EMAIL_SESSION_COOKIE, '', clear)
    cookies().set(EMAIL_SESSION_COOKIE_LEGACY, '', clear)
  } catch {
    /* ignore */
  }
}
