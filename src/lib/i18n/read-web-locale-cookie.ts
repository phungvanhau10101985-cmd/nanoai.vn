import {
  DEFAULT_WEB_LOCALE,
  LOCALE_COOKIE_NAME,
  LOCALE_COOKIE_NAME_LEGACY,
  normalizeWebLocale,
  type WebLocale,
} from '@/lib/i18n/config'

function rawLocaleCookieValues(cookieStr: string, name: string): string[] {
  const out: string[] = []
  for (const part of cookieStr.split(';')) {
    const item = part.trim()
    if (!item.startsWith(`${name}=`)) continue
    const eq = item.indexOf('=')
    if (eq < 0) continue
    const raw = item.slice(eq + 1).trim()
    try {
      out.push(decodeURIComponent(raw))
    } catch {
      out.push(raw)
    }
  }
  return out
}

/** Cookie trùng tên (Secure và không Secure): lấy bản ghi sau, đúng lần chọn vừa rồi kể cả `vi`. */
export function readWebLocaleFromCookieString(cookieStr: string): WebLocale {
  const primary = rawLocaleCookieValues(cookieStr, LOCALE_COOKIE_NAME)
  const legacy = rawLocaleCookieValues(cookieStr, LOCALE_COOKIE_NAME_LEGACY)
  const raw = primary.at(-1) ?? legacy.at(-1)
  return normalizeWebLocale(raw) ?? DEFAULT_WEB_LOCALE
}

/** Gọi từ client: đọc cookie locale (ưu tiên `app_web_locale`, fallback `nanoai_locale`). */
export function readWebLocaleFromDocumentCookie(): WebLocale {
  if (typeof document === 'undefined') return DEFAULT_WEB_LOCALE
  return readWebLocaleFromCookieString(document.cookie)
}

/** Ghi locale và xóa bản cookie cũ khác cờ Secure, để `vi` không bị bản `en` phía trước đè. */
export function writeWebLocaleCookie(locale: WebLocale): void {
  if (typeof document === 'undefined') return
  const secure = location.protocol === 'https:'
  const names = [LOCALE_COOKIE_NAME, LOCALE_COOKIE_NAME_LEGACY]
  for (const name of names) {
    document.cookie = `${name}=; path=/; max-age=0; samesite=lax`
    document.cookie = `${name}=; path=/; max-age=0; samesite=lax; secure`
  }
  const tail = `; path=/; max-age=31536000; samesite=lax${secure ? '; secure' : ''}`
  for (const name of names) {
    document.cookie = `${name}=${encodeURIComponent(locale)}${tail}`
  }
}
