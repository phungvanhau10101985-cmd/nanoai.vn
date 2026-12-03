import assert from 'node:assert/strict'
import test from 'node:test'
import { embeddableCookieFlags } from '@/lib/http/cross-site-cookie'

test('http cookies stay first-party lax', () => {
  assert.deepEqual(embeddableCookieFlags(false), { secure: false, sameSite: 'lax' })
})

test('https cookies can be stored inside a cross-site shop iframe', () => {
  assert.deepEqual(embeddableCookieFlags(true), {
    secure: true,
    sameSite: 'none',
    partitioned: true,
  })
})
