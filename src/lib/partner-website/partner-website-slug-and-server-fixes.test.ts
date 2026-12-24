import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchGuestAccountEmailByIdPg } from '@/lib/db/messaging-guest-pg'
import {
  normalizePartnerLandingSlug,
  normalizePartnerWebsiteSlug,
  validatePartnerLandingSlug,
} from '@/lib/partner-website/partner-website-slug'
import { uniqueLandingSlugCandidates } from '@/lib/partner-website/product-studio/product-studio-ladipage-bridge'

test('normalizePartnerWebsiteSlug strips trailing hyphen left at the 64-char slice boundary', () => {
  // Exact 63 chars followed by '-extra' so char index 63 is '-'
  const prefix63 = `${'a'.repeat(60)}-bc`
  assert.equal(prefix63.length, 63)
  const slug = normalizePartnerWebsiteSlug(`${prefix63}-extra-words`)
  assert.ok(slug.length <= 64)
  assert.equal(slug.endsWith('-'), false)
  assert.equal(validatePartnerLandingSlug(slug), null)
})

test('validatePartnerLandingSlug rejects raw strings exceeding 64 chars (Postgres slug_len check)', () => {
  const valid64 = `${'a'.repeat(61)}-ok`
  assert.equal(valid64.length, 64)
  assert.equal(validatePartnerLandingSlug(valid64), null)

  const over67 = `${valid64}-lp`
  assert.equal(over67.length, 67)
  assert.notEqual(validatePartnerLandingSlug(over67), null)
  assert.equal(validatePartnerLandingSlug('lp'), 'This slug is reserved.')
})

test('uniqueLandingSlugCandidates keeps all 3 candidates distinct, <= 64 chars, and valid for long product titles', () => {
  const longTitle =
    'Miếng đệm đầu gối dệt kim cashmere mẫu ngắn chống gió giữ ấm cơ bản thời trang mùa đông cao cấp'
  const baseSlug = normalizePartnerLandingSlug(longTitle)
  assert.ok(baseSlug.length <= 64)

  const candidates = uniqueLandingSlugCandidates(longTitle, '9z8y7')
  assert.equal(candidates.length, 3)
  assert.equal(new Set(candidates).size, 3)
  for (const candidate of candidates) {
    assert.ok(candidate.length >= 2 && candidate.length <= 64, `candidate out of bounds: ${candidate}`)
    assert.equal(candidate.endsWith('-'), false, `candidate ends with hyphen: ${candidate}`)
    assert.equal(candidate.includes('--'), false, `candidate has double hyphen: ${candidate}`)
    assert.equal(validatePartnerLandingSlug(candidate), null, `candidate invalid: ${candidate}`)
  }
  assert.equal(candidates[1]?.endsWith('-lp'), true)
  assert.equal(candidates[2]?.endsWith('-9z8y7'), true)
})

test('fetchGuestAccountEmailByIdPg returns null without querying Postgres when given a signed session token v1.uuid.sig', async () => {
  const prevDbUrl = process.env.DATABASE_URL
  process.env.DATABASE_URL = 'postgresql://127.0.0.1:1/unreachable_test_db'
  try {
    const signedToken =
      'v1.1260c487-d406-4ef7-b694-3d8c2be162c0.kt9J0Xl6uW1B9nfj4zGo5a1XxOkiT0z7NYECqhU8Wtc'
    const validPartnerId = '37a7cb4b-1faf-44b7-9265-76f2e8dfe248'
    const res = await fetchGuestAccountEmailByIdPg(validPartnerId, signedToken)
    assert.equal(res, null)

    const resBadPartner = await fetchGuestAccountEmailByIdPg('not-a-uuid', validPartnerId)
    assert.equal(resBadPartner, null)
  } finally {
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = prevDbUrl
  }
})
