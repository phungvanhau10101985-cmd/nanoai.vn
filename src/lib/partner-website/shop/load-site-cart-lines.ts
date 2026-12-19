import { cookies } from 'next/headers'
import { getEmailSessionUser } from '@/lib/auth/email-session-user'
import { fetchMessagingGuestCartFromPg } from '@/lib/db/messaging-guest-cart-pg'
import {
  MESSAGING_GUEST_ACCOUNT_COOKIE,
  MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY,
} from '@/lib/messaging/guest-account-session'
import { provenGuestIdFromCookieValues } from '@/lib/messaging/guest-capability'
import { parseSiteCartLines, type SiteCartLine } from '@/lib/partner-website/shop/cart-line-utils'

/** RSC first paint for giỏ — chỉ tin cookie HttpOnly đã ký HMAC, không tin cookie sync không ký. */
export async function loadSiteCartLinesForRequest(partnerId: string): Promise<SiteCartLine[] | null> {
  const user = await getEmailSessionUser()
  const jar = cookies()
  const guestAccount =
    provenGuestIdFromCookieValues(
      jar.get(MESSAGING_GUEST_ACCOUNT_COOKIE)?.value,
      jar.get(MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY)?.value
    ) || ''
  const accountKey = guestAccount || user?.id?.trim() || ''
  if (!accountKey) return null
  const raw = await fetchMessagingGuestCartFromPg({ partnerId, accountKey })
  return parseSiteCartLines(raw)
}
