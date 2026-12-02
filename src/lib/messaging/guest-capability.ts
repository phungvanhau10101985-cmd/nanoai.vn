import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto'
import { isValidUuidString } from '@/lib/validate-uuid'

/**
 * Bằng chứng phiên khách. UUID trong header, localStorage hay cookie không HttpOnly
 * không đủ để đọc hồ sơ / ví. Chỉ cookie HttpOnly mang `v1.<uuid>.<hmac>` do server ký.
 */

const INFO = 'guest-browser-capability-v1'
const SALT = 'nanoai-secret-vault-v1'
const TOKEN_RE = /^v1\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/i

function masterKeys(): Buffer[] {
  const current = process.env.CUSTOMER_API_KEY_ENCRYPTION_SECRET?.trim() || ''
  const previous = process.env.CUSTOMER_API_KEY_ENCRYPTION_SECRET_PREVIOUS?.trim() || ''
  const out: Buffer[] = []
  const push = (master: string) => {
    if (master.length < 32) return
    out.push(Buffer.from(hkdfSync('sha256', master, SALT, INFO, 32)))
  }
  push(current)
  if (previous && previous !== current) push(previous)
  return out
}

function macFor(key: Buffer, id: string): Buffer {
  return createHmac('sha256', key).update(id).digest()
}

export function signGuestCapability(id: string): string {
  const uuid = id.trim().toLowerCase()
  if (!isValidUuidString(uuid)) return ''
  const [key] = masterKeys()
  if (!key) return ''
  return `v1.${uuid}.${macFor(key, uuid).toString('base64url')}`
}

export function verifyGuestCapability(token: string | null | undefined): string | null {
  const match = TOKEN_RE.exec(String(token ?? '').trim())
  if (!match) return null
  const uuid = match[1].toLowerCase()
  if (!isValidUuidString(uuid)) return null
  let given: Buffer
  try {
    given = Buffer.from(match[2], 'base64url')
  } catch {
    return null
  }
  for (const key of masterKeys()) {
    const expected = macFor(key, uuid)
    if (given.length === expected.length && timingSafeEqual(given, expected)) return uuid
  }
  return null
}

export function provenGuestIdFromCookieValues(...values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    const id = verifyGuestCapability(value)
    if (id) return id
  }
  return null
}
