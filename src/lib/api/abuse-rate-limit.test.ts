import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ABUSE_API_LIMIT_PER_MINUTE,
  ABUSE_HUB_CHAT_LIMIT_PER_MINUTE,
  abuseClientIp,
  abuseRateLimitMessage,
  resetAbuseBucketsForTests,
  takeAbuseSlot,
} from '@/lib/api/abuse-rate-limit'

const NOW = 1_700_000_000_000

test('api limit matches 188: 98 per minute, then 429', () => {
  resetAbuseBucketsForTests()
  for (let i = 0; i < ABUSE_API_LIMIT_PER_MINUTE; i += 1) {
    const slot = takeAbuseSlot({ ip: '203.0.113.10', path: '/api/auth/me', method: 'GET', now: NOW })
    assert.equal(slot.ok, true)
  }
  const blocked = takeAbuseSlot({ ip: '203.0.113.10', path: '/api/auth/me', method: 'GET', now: NOW })
  assert.equal(blocked.ok, false)
  if (!blocked.ok) assert.ok(blocked.retryAfterSec >= 1)
  const other = takeAbuseSlot({ ip: '203.0.113.11', path: '/api/auth/me', method: 'GET', now: NOW })
  assert.equal(other.ok, true)
})

test('hub chat post is tighter than the general api cap', () => {
  resetAbuseBucketsForTests()
  for (let i = 0; i < ABUSE_HUB_CHAT_LIMIT_PER_MINUTE; i += 1) {
    const slot = takeAbuseSlot({ ip: '198.51.100.8', path: '/api/hub-chat', method: 'POST', now: NOW })
    assert.equal(slot.ok, true)
  }
  const blocked = takeAbuseSlot({ ip: '198.51.100.8', path: '/api/hub-chat', method: 'POST', now: NOW })
  assert.equal(blocked.ok, false)
  const getStillOk = takeAbuseSlot({ ip: '198.51.100.8', path: '/api/hub-chat', method: 'GET', now: NOW })
  assert.equal(getStillOk.ok, true)
})

test('options, pages, and loopback are not limited', () => {
  resetAbuseBucketsForTests()
  for (let i = 0; i < 120; i += 1) {
    assert.equal(takeAbuseSlot({ ip: '203.0.113.10', path: '/api/hub-chat', method: 'OPTIONS', now: NOW }).ok, true)
    assert.equal(takeAbuseSlot({ ip: '203.0.113.10', path: '/', method: 'GET', now: NOW }).ok, true)
    assert.equal(takeAbuseSlot({ ip: '127.0.0.1', path: '/api/hub-chat', method: 'POST', now: NOW }).ok, true)
    assert.equal(takeAbuseSlot({ ip: '', path: '/api/hub-chat', method: 'POST', now: NOW }).ok, true)
  }
})

test('client ip prefers the address nginx wrote', () => {
  const headers = {
    get(name: string) {
      const map: Record<string, string> = {
        'x-real-ip': '203.0.113.5',
        'cf-connecting-ip': '198.51.100.9',
        'x-forwarded-for': '198.51.100.1, 10.0.0.1',
      }
      return map[name] ?? null
    },
  }
  assert.equal(abuseClientIp(headers), '203.0.113.5')
  assert.equal(abuseRateLimitMessage('en'), 'You are doing that too fast. Please try again shortly.')
  assert.equal(abuseRateLimitMessage('zh'), '操作过于频繁，请稍后再试。')
  assert.equal(abuseRateLimitMessage('ja').includes('操作'), true)
  assert.equal(abuseRateLimitMessage('ko').includes('요청'), true)
  assert.equal(abuseRateLimitMessage('vi').includes('quá nhanh'), true)
})
