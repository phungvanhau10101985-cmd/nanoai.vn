const DEFAULT_AFTER_LOGIN = '/dashboard'

/**
 * Chỉ cho phép đường dẫn nội bộ (pathname + query), tránh open redirect
 * (kể cả bypass bằng ký tự điều khiển ASCII như `/\t/evil.com` hoặc `\`).
 */
export function sanitizeLoginNext(raw: string | null | undefined): string {
  const s = String(raw ?? '').trim()
  if (!s || /[\u0000-\u001f\u007f]/.test(s)) return DEFAULT_AFTER_LOGIN
  if (!s.startsWith('/') || s.startsWith('//')) return DEFAULT_AFTER_LOGIN
  if (s.includes('://') || s.includes('\\')) return DEFAULT_AFTER_LOGIN
  let parsed: URL
  try {
    parsed = new URL(s, 'https://local.invalid')
  } catch {
    return DEFAULT_AFTER_LOGIN
  }
  if (parsed.origin !== 'https://local.invalid') return DEFAULT_AFTER_LOGIN
  const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`
  if (!normalized.startsWith('/') || normalized.startsWith('//')) return DEFAULT_AFTER_LOGIN
  if (
    normalized.startsWith('/auth/login') ||
    normalized.startsWith('/auth/callback') ||
    normalized.startsWith('/auth/auth-code-error') ||
    normalized.startsWith('/auth/force-login')
  ) {
    return DEFAULT_AFTER_LOGIN
  }
  return normalized
}
