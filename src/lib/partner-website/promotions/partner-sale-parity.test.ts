import assert from 'node:assert/strict'
import test from 'node:test'
import { generateKeyPairSync, sign } from 'node:crypto'
import {
  applyPartnerSiteSalePrice,
  defaultPartnerSaleCalendarSettings,
  partnerBirthdayOfferCountdownTo,
  partnerLocalDateEndIso,
  resolvePartnerSaleCalendarState,
} from '@/lib/partner-website/promotions/partner-sale-calendar'
import {
  PARTNER_ORDER_MAX_DISCOUNT_PERCENT,
  nextPartnerSaleRefreshDelayMs,
  partnerCheckoutStackedDiscountAmount,
  resolvePartnerSaleDiscountBreakdown,
} from '@/lib/partner-website/promotions/partner-sale-pricing'
import {
  googleDiscountLockExpiresAt,
  verifyGoogleAutomatedDiscountToken,
} from '@/lib/partner-website/promotions/google-automated-discount'
import {
  birthdayCampaignKey,
  daysUntilNextBirthday,
  isInBirthdayOfferWindow,
  nextBirthdayIsoFromProfileYmd,
} from '@/lib/messaging/birthday-promo-interest-inventory-ids'

test('same-day sale uses odd/even month percentage and T-3 teaser', () => {
  const settings = defaultPartnerSaleCalendarSettings()
  const teaser = resolvePartnerSaleCalendarState({
    settings,
    at: new Date('2026-09-06T05:00:00.000Z'),
  })
  assert.equal(teaser.localDate, '2026-09-06')
  assert.equal(teaser.saleDate, '2026-09-09')
  assert.equal(teaser.phase, 'teaser')
  assert.equal(teaser.discountPercent, 6)
  assert.equal(teaser.eventDate, '2026-09-09')
  assert.ok(teaser.countdownTo)

  const active = resolvePartnerSaleCalendarState({
    settings,
    at: new Date('2026-08-08T05:00:00.000Z'),
  })
  assert.equal(active.phase, 'active')
  assert.equal(active.discountPercent, 8)
  assert.equal(applyPartnerSiteSalePrice(100_000, active), 92_000)
})

test('CMSN offer ends at the end of birthday day in shop timezone', () => {
  assert.equal(partnerLocalDateEndIso('2026-09-09', 'Asia/Ho_Chi_Minh'), '2026-09-09T16:59:59.999Z')
  assert.equal(
    partnerBirthdayOfferCountdownTo({
      birthDateYmd: '2000-09-09',
      timezone: 'Asia/Ho_Chi_Minh',
      now: new Date('2026-09-07T05:00:00.000Z'),
    }),
    '2026-09-09T16:59:59.999Z'
  )
})

test('sale day is clamped to last day for defensive month handling', () => {
  const settings = defaultPartnerSaleCalendarSettings()
  const active = resolvePartnerSaleCalendarState({
    settings: { ...settings, manualSaleDate: '2028-02-29', manualDiscountPercent: 7 },
    at: new Date('2028-02-29T05:00:00.000Z'),
  })
  assert.equal(active.phase, 'active')
  assert.equal(active.discountPercent, 7)
})

test('flash and calendar savings are split but still share the 15 percent budget', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [
      {
        inventoryId: 'flash',
        quantity: 1,
        listUnitPrice: 1_000_000,
        effectiveUnitPrice: 950_000,
        priceKind: 'flash',
        flashPercent: 5,
      },
      {
        inventoryId: 'calendar',
        quantity: 1,
        listUnitPrice: 1_000_000,
        effectiveUnitPrice: 940_000,
        priceKind: 'calendar',
      },
    ],
    birthdayDiscountPercent: 10,
  })
  assert.equal(result.flashSaleDiscountAmount, 50_000)
  assert.equal(result.calendarSaleDiscountAmount, 60_000)
  assert.equal(result.siteSaleDiscountAmount, 110_000)
  assert.equal(result.maxDiscountAmount, 300_000)
  assert.equal(result.birthdayDiscountAmount, 189_000)
  assert.equal(result.amountAfterDiscount, 1_701_000)
})

test('inventory window savings are not labeled as calendar sale', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [
      {
        inventoryId: 'inventory',
        quantity: 1,
        listUnitPrice: 1_000_000,
        effectiveUnitPrice: 900_000,
        priceKind: 'inventory',
      },
    ],
  })
  assert.equal(result.inventorySaleDiscountAmount, 100_000)
  assert.equal(result.calendarSaleDiscountAmount, 0)
  assert.equal(result.flashSaleDiscountAmount, 0)
  assert.equal(result.siteSaleDiscountAmount, 100_000)
})

test('checkout deposit stacked discount excludes Flash already in unit price', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [{
      inventoryId: 'flash-line',
      quantity: 1,
      listUnitPrice: 10_570_000,
      effectiveUnitPrice: 9_935_800,
      priceKind: 'flash',
      flashPercent: 6,
    }],
  })
  assert.equal(result.flashSaleDiscountAmount, 634_200)
  assert.equal(result.amountAfterDiscount, 9_935_800)
  assert.equal(result.totalDiscountAmount, 634_200)
  assert.equal(partnerCheckoutStackedDiscountAmount(result), 0)
})

test('best single offer wins, offers never stack and total is capped at 15 percent', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [
      {
        inventoryId: 'regular',
        quantity: 1,
        listUnitPrice: 1_000_000,
        effectiveUnitPrice: 920_000,
      },
    ],
    voucherDiscountAmount: 65_000,
    birthdayDiscountPercent: 5,
    loyaltyDiscountPercent: 3,
  })
  assert.equal(PARTNER_ORDER_MAX_DISCOUNT_PERCENT, 15)
  assert.equal(result.primaryDiscount, 'voucher')
  assert.equal(result.birthdayDiscountAmount, 0)
  assert.equal(result.siteSaleDiscountAmount, 80_000)
  assert.equal(result.voucherDiscountAmount, 65_000)
  assert.equal(result.loyaltyDiscountAmount, 0)
  assert.equal(result.totalDiscountAmount, 145_000)
  assert.equal(result.amountAfterDiscount, 855_000)
})

test('single offer is cut at the 15 percent cap and a tied voucher is not spent', () => {
  const lines = [
    { inventoryId: 'regular', quantity: 1, listUnitPrice: 1_000_000, effectiveUnitPrice: 920_000 },
  ]
  const capped = resolvePartnerSaleDiscountBreakdown({ lines, voucherDiscountAmount: 100_000 })
  assert.equal(capped.voucherDiscountAmount, 70_000)
  assert.equal(capped.capAdjustmentAmount, 30_000)
  assert.equal(capped.totalDiscountAmount, 150_000)

  const tied = resolvePartnerSaleDiscountBreakdown({
    lines,
    voucherDiscountAmount: 100_000,
    birthdayDiscountPercent: 10,
    loyaltyDiscountPercent: 10,
  })
  assert.equal(tied.primaryDiscount, 'loyalty')
  assert.equal(tied.voucherDiscountAmount, 0)
  assert.equal(tied.birthdayDiscountAmount, 0)
  assert.equal(tied.loyaltyDiscountAmount, 70_000)
  assert.equal(tied.totalDiscountAmount, 150_000)
})

test('birthday beats a weaker voucher and loyalty tier', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [
      { inventoryId: 'regular', quantity: 1, listUnitPrice: 1_000_000, effectiveUnitPrice: 1_000_000 },
    ],
    voucherDiscountAmount: 80_000,
    birthdayDiscountPercent: 10,
    loyaltyDiscountPercent: 5,
  })
  assert.equal(result.primaryDiscount, 'birthday')
  assert.equal(result.totalDiscountAmount, 100_000)
  assert.equal(result.capAdjustmentAmount, 0)
})

test('flash and calendar line savings stay in separate breakdown buckets', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [
      {
        inventoryId: 'flash-line',
        quantity: 2,
        listUnitPrice: 1_000_000,
        effectiveUnitPrice: 950_000,
        priceKind: 'flash',
      },
      {
        inventoryId: 'calendar-line',
        quantity: 1,
        listUnitPrice: 1_000_000,
        effectiveUnitPrice: 920_000,
        priceKind: 'calendar',
      },
    ],
  })
  assert.equal(result.flashSaleDiscountAmount, 100_000)
  assert.equal(result.calendarSaleDiscountAmount, 80_000)
  assert.equal(result.inventorySaleDiscountAmount, 0)
  assert.equal(result.siteSaleDiscountAmount, 180_000)
  assert.equal(result.amountAfterDiscount, 2_820_000)
  assert.equal(
    result.listSubtotal - result.flashSaleDiscountAmount - result.calendarSaleDiscountAmount,
    result.amountAfterDiscount
  )
})

test('clearance subtotal receives no voucher birthday or loyalty discount', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [
      {
        inventoryId: 'clearance',
        quantity: 1,
        listUnitPrice: 500_000,
        effectiveUnitPrice: 400_000,
        isClearance: true,
      },
    ],
    voucherDiscountAmount: 80_000,
    birthdayDiscountPercent: 10,
    loyaltyDiscountPercent: 10,
  })
  assert.equal(result.clearanceSubtotal, 400_000)
  assert.equal(result.voucherDiscountAmount, 0)
  assert.equal(result.birthdayDiscountAmount, 0)
  assert.equal(result.loyaltyDiscountAmount, 0)
  assert.equal(result.amountAfterDiscount, 400_000)
})

test('Google line savings scale by quantity and consume the 15 percent budget', () => {
  const result = resolvePartnerSaleDiscountBreakdown({
    lines: [{
      inventoryId: 'google-line',
      quantity: 2,
      listUnitPrice: 1_000_000,
      effectiveUnitPrice: 850_000,
      googleDiscountAmount: 150_000,
    }],
    voucherDiscountAmount: 200_000,
    loyaltyDiscountPercent: 10,
  })
  assert.equal(result.googleDiscountAmount, 300_000)
  assert.equal(result.siteSaleDiscountAmount, 0)
  assert.equal(result.voucherDiscountAmount, 0)
  assert.equal(result.loyaltyDiscountAmount, 0)
  assert.equal(result.totalDiscountAmount, 300_000)
})

test('nextPartnerSaleRefreshDelayMs fires when a sale window has ended', () => {
  const now = Date.parse('2026-09-07T04:10:00.000Z')
  assert.equal(nextPartnerSaleRefreshDelayMs(['2026-09-07T05:00:00.000Z'], now), 50 * 60 * 1000)
  assert.equal(nextPartnerSaleRefreshDelayMs(['2026-09-07T04:09:59.000Z'], now), 250)
  assert.equal(nextPartnerSaleRefreshDelayMs([null, ''], now), null)
  assert.equal(nextPartnerSaleRefreshDelayMs(['2026-09-07T04:00:00.000Z'], now), null)
  assert.equal(
    nextPartnerSaleRefreshDelayMs(['2026-09-07T04:00:00.000Z', '2026-09-07T05:00:00.000Z'], now),
    50 * 60 * 1000
  )
  assert.equal(
    nextPartnerSaleRefreshDelayMs(['2026-09-07T04:09:59.000Z', '2026-09-07T05:00:00.000Z'], now),
    250
  )
})

test('Google pv2 ES256 is tenant-offer checked and lock is capped at 48 hours', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const header = Buffer.from(JSON.stringify({ alg: 'ES256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(JSON.stringify({
    p: 850_000,
    pp: 1_000_000,
    c: 'VND',
    o: 'SKU-1',
    m: 'MERCHANT-1',
    exp: 2_000_000_000,
  })).toString('base64url')
  const body = `${header}.${payload}`
  const signature = sign('sha256', Buffer.from(body), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url')
  const token = `${body}.${signature}`
  const verified = verifyGoogleAutomatedDiscountToken({
    token,
    expectedOfferId: 'SKU-1',
    expectedMerchantId: 'MERCHANT-1',
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    nowMs: 1_900_000_000_000,
  })
  assert.equal(verified.price, 850_000)
  assert.throws(() =>
    verifyGoogleAutomatedDiscountToken({
      token,
      expectedOfferId: 'OTHER',
      publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      nowMs: 1_900_000_000_000,
    })
  )
  const now = 1_900_000_000_000
  assert.equal(
    googleDiscountLockExpiresAt(2_000_000_000, 48, now).getTime(),
    now + 48 * 3_600_000
  )
})

test('birthday window includes T-7 through T0 and campaign key changes by birthday year', () => {
  assert.equal(isInBirthdayOfferWindow(7, 7, 1), true)
  assert.equal(isInBirthdayOfferWindow(0, 7, 1), true)
  assert.equal(isInBirthdayOfferWindow(8, 7, 1), false)
  assert.equal(birthdayCampaignKey('2026-01-02'), 'bday_20260102')
  assert.equal(birthdayCampaignKey('2027-01-02'), 'bday_20270102')
  assert.equal(daysUntilNextBirthday('2000-02-29', new Date(2027, 1, 28)), 0)
  assert.equal(nextBirthdayIsoFromProfileYmd('2000-02-29', new Date(2027, 1, 28)), '2027-02-28')
})
