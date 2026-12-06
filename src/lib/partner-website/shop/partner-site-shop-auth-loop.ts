/**
 * Account ↔ login must not replace() each other.
 * A shop account id in localStorage is not a server session. A 429 on profile
 * is not "please sign in". Either one was reloading gudo.vn /account and /login.
 */

export const PARTNER_SHOP_LOGIN_BOUNCE_STORAGE_KEY = 'pw-shop-login-bounce-at'
export const PARTNER_SHOP_LOGIN_BOUNCE_MS = 20_000

export function markPartnerShopLoginBounce(
  storage: Pick<Storage, 'setItem'>,
  now = Date.now()
): void {
  try {
    storage.setItem(PARTNER_SHOP_LOGIN_BOUNCE_STORAGE_KEY, String(now))
  } catch {
    /* private mode */
  }
}

export function partnerShopLoginBounceIsHot(
  storage: Pick<Storage, 'getItem'>,
  now = Date.now(),
  windowMs = PARTNER_SHOP_LOGIN_BOUNCE_MS
): boolean {
  try {
    const raw = Number(storage.getItem(PARTNER_SHOP_LOGIN_BOUNCE_STORAGE_KEY) || '')
    return Number.isFinite(raw) && raw > 0 && now - raw >= 0 && now - raw < windowMs
  } catch {
    return false
  }
}

/** Leave /login only after sync named an account. A fresh bounce from /account stays on the form. */
export function shouldAutoLeaveShopLogin(input: {
  serverConfirmedAccount: boolean
  pendingHandoff: boolean
  bounceHot: boolean
}): boolean {
  return input.serverConfirmedAccount && !input.pendingHandoff && !input.bounceHot
}

/**
 * null = keep the current needsAuth flag (rate limit, 5xx, network).
 * true = this response says the visitor must sign in.
 */
export function profileReadNeedsAuth(input: {
  status: number
  email?: string | null
  requireAuth?: boolean
}): boolean | null {
  if (input.status === 429 || input.status === 0 || input.status >= 500) return null
  if (input.status === 401 || input.requireAuth) return true
  if (input.status !== 200) return null
  return !String(input.email || '').trim()
}

/** 429/5xx must not flip a signed-in address book into a login redirect. */
export function addressReadNeedsAuth(status: number, requireAuth?: boolean): boolean | null {
  if (status === 429 || status === 0 || status >= 500) return null
  if (status === 401 || requireAuth) return true
  return false
}
