import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server'
import { readGuestAccountIdFromRequest } from '@/lib/messaging/guest-account-session'
import { readGuestSessionIdFromRequest } from '@/lib/messaging/guest-auth-session'
import { provenGuestIdFromCookieValues, signGuestCapability } from '@/lib/messaging/guest-capability'

const SECRET = 'test-guest-capability-secret-32chars-min'
const ACCOUNT = '11111111-1111-4111-8111-111111111111'
const SESSION = '22222222-2222-4222-8222-222222222222'

function withSecret(fn: () => void) {
  const prev = process.env.CUSTOMER_API_KEY_ENCRYPTION_SECRET
  process.env.CUSTOMER_API_KEY_ENCRYPTION_SECRET = SECRET
  try {
    fn()
  } finally {
    if (prev === undefined) delete process.env.CUSTOMER_API_KEY_ENCRYPTION_SECRET
    else process.env.CUSTOMER_API_KEY_ENCRYPTION_SECRET = prev
  }
}

test('raw uuid header or sync cookie is not a customer credential', () => {
  withSecret(() => {
    const signed = signGuestCapability(ACCOUNT)
    assert.equal(provenGuestIdFromCookieValues(ACCOUNT), null)
    assert.equal(provenGuestIdFromCookieValues(signed), ACCOUNT)

    const forged = new NextRequest('https://shop.test/profile', {
      headers: {
        'x-guest-account-id': ACCOUNT,
        'x-guest-session-id': SESSION,
        cookie: `app_guest_account_sync=${ACCOUNT}; app_guest_session_sync=${SESSION}`,
      },
    })
    assert.equal(readGuestAccountIdFromRequest(forged), null)
    assert.equal(readGuestSessionIdFromRequest(forged), null)

    const other = '33333333-3333-4333-8333-333333333333'
    const proven = new NextRequest('https://shop.test/profile', {
      headers: {
        'x-guest-account-id': other,
        'x-guest-session-id': other,
        cookie: `app_guest_account_id=${signGuestCapability(ACCOUNT)}; app_guest_session_id=${signGuestCapability(SESSION)}`,
      },
    })
    assert.equal(readGuestAccountIdFromRequest(proven), ACCOUNT)
    assert.equal(readGuestSessionIdFromRequest(proven), SESSION)
  })
})
