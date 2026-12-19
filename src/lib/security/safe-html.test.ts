import assert from 'node:assert/strict'
import test from 'node:test'
import { safeJsonForInlineScript, sanitizePdpDescriptionHtml } from '@/lib/security/safe-html'
import { sanitizeLoginNext } from '@/lib/auth/sanitize-login-next'
import { buildTryOnEncodedPath } from '@/lib/storage/try-on-public-upload'

test('safeJsonForInlineScript escapes closing script breakout characters', () => {
  const out = safeJsonForInlineScript({ name: '</script><script>alert(1)</script>' })
  assert.equal(out.includes('</script>'), false)
  assert.equal(out.includes('\\u003c/script\\u003e'), true)
})

test('sanitizePdpDescriptionHtml keeps formatting tags and removes XSS vectors', () => {
  const dirty =
    '<p>Hello <strong>World</strong></p>' +
    '<script>alert(1)</script>' +
    '<img/src="https://cdn.example/a.jpg"/onerror="alert(1)">' +
    '<svg onload=alert(1)><a href="javascript:alert(1)">bad</a></svg>' +
    '<a href="https://shop.example/p" target="_blank">ok</a>' +
    '<a href="&#106;avascript:alert(1)">entity-bad</a>'
  const clean = sanitizePdpDescriptionHtml(dirty)
  assert.match(clean, /<p>Hello <strong>World<\/strong><\/p>/)
  assert.match(clean, /<img src="https:\/\/cdn\.example\/a\.jpg" loading="lazy" decoding="async" \/>/)
  assert.match(clean, /<a href="https:\/\/shop\.example\/p" target="_blank" rel="noopener noreferrer">ok<\/a>/)
  assert.equal(clean.includes('<script'), false)
  assert.equal(clean.includes('onerror'), false)
  assert.equal(clean.includes('<svg'), false)
  assert.equal(clean.includes('javascript:'), false)
})

test('sanitizeLoginNext blocks control-character protocol-relative redirect bypasses', () => {
  assert.equal(sanitizeLoginNext('/dashboard/orders?tab=1'), '/dashboard/orders?tab=1')
  assert.equal(sanitizeLoginNext('//evil.example'), '/dashboard')
  assert.equal(sanitizeLoginNext('/\t/evil.example'), '/dashboard')
  assert.equal(sanitizeLoginNext('/\n/evil.example'), '/dashboard')
  assert.equal(sanitizeLoginNext('/\\evil.example'), '/dashboard')
})

test('buildTryOnEncodedPath rejects traversal segments', () => {
  assert.equal(buildTryOnEncodedPath('english-coach-history/u1/s1/m1.wav'), 'english-coach-history/u1/s1/m1.wav')
  assert.throws(() => buildTryOnEncodedPath('english-coach-history/u1/../../results/victim.png'))
  assert.throws(() => buildTryOnEncodedPath('a\\b\\c'))
  assert.throws(() => buildTryOnEncodedPath(''))
})
