import { GOOGLE_OAUTH_STATE_COOKIE } from '@/lib/auth/google-oauth-config'

export type GoogleOAuthStatePayload = {
  state: string
  next: string
  redirectUri: string
  /** Absolute URL on verified partner shop domain — after Google, handoff back with pw_auth. */
  shopReturnUrl?: string | null
}

export function getGoogleOAuthStateCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production'
  return {
    path: '/',
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    maxAge: 600,
  }
}

export function parseGoogleOAuthStateCookie(raw: string | undefined | null): GoogleOAuthStatePayload | null {
  if (!raw?.trim()) return null
  try {
    const parsed = JSON.parse(raw) as Partial<GoogleOAuthStatePayload>
    const state = String(parsed.state || '').trim()
    const next = String(parsed.next || '/').trim() || '/'
    const redirectUri = String(parsed.redirectUri || '').trim()
    const shopReturnUrl = String(parsed.shopReturnUrl || '').trim() || null
    if (!state) return null
    return { state, next, redirectUri, shopReturnUrl }
  } catch {
    return null
  }
}

export function setGoogleOAuthStateCookie(
  res: { cookies: { set: (name: string, value: string, options: Record<string, unknown>) => void } },
  payload: GoogleOAuthStatePayload
) {
  res.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, JSON.stringify(payload), getGoogleOAuthStateCookieOptions())
}

export function clearGoogleOAuthStateCookie(
  res: { cookies: { set: (name: string, value: string, options: Record<string, unknown>) => void } }
) {
  res.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, '', {
    path: '/',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
  })
}
