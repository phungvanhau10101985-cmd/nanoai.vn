import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addressReadNeedsAuth,
  markPartnerShopLoginBounce,
  partnerShopLoginBounceIsHot,
  profileReadNeedsAuth,
  shouldAutoLeaveShopLogin,
} from '@/lib/partner-website/shop/partner-site-shop-auth-loop'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null
    },
    setItem(key: string, value: string) {
      data[key] = value
    },
  }
}

test('login stays put on a stale browser account and right after account sent the visitor here', () => {
  assert.equal(
    shouldAutoLeaveShopLogin({
      serverConfirmedAccount: false,
      pendingHandoff: false,
      bounceHot: false,
    }),
    false
  )
  assert.equal(
    shouldAutoLeaveShopLogin({
      serverConfirmedAccount: true,
      pendingHandoff: false,
      bounceHot: true,
    }),
    false
  )
  assert.equal(
    shouldAutoLeaveShopLogin({
      serverConfirmedAccount: true,
      pendingHandoff: true,
      bounceHot: false,
    }),
    false
  )
  assert.equal(
    shouldAutoLeaveShopLogin({
      serverConfirmedAccount: true,
      pendingHandoff: false,
      bounceHot: false,
    }),
    true
  )
})

test('profile 429 does not demand login; a 200 without email does', () => {
  assert.equal(profileReadNeedsAuth({ status: 429, email: null }), null)
  assert.equal(profileReadNeedsAuth({ status: 503, email: 'a@b.c' }), null)
  assert.equal(profileReadNeedsAuth({ status: 200, email: 'a@b.c' }), false)
  assert.equal(profileReadNeedsAuth({ status: 200, email: '  ' }), true)
  assert.equal(profileReadNeedsAuth({ status: 401, email: 'a@b.c' }), true)
  assert.equal(profileReadNeedsAuth({ status: 200, email: 'a@b.c', requireAuth: true }), true)
  assert.equal(addressReadNeedsAuth(429, true), null)
  assert.equal(addressReadNeedsAuth(401), true)
  assert.equal(addressReadNeedsAuth(200), false)
})

test('bounce flag expires so a later real login can leave /login', () => {
  const storage = memoryStorage()
  const start = 1_000_000
  markPartnerShopLoginBounce(storage, start)
  assert.equal(partnerShopLoginBounceIsHot(storage, start + 1000), true)
  assert.equal(partnerShopLoginBounceIsHot(storage, start + 20_000), false)
})
