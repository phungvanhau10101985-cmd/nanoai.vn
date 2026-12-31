import assert from 'node:assert/strict'
import test from 'node:test'
import { bindPartnerShopBusinessProfileInHtml } from '@/lib/partner-website/shop/bind-partner-business-profile-html'
import { buildShopPublicOrganizationJsonLd } from '@/lib/partner-website/shop/build-shop-visual-seo-head'
import {
  computeBusinessProfileCompleteness,
  interpolateBusinessProfileTokens,
  mergeBusinessProfileIntoAiConsultationContext,
  normalizePartnerSiteBusinessProfile,
  suggestedBusinessPresetForIndustry,
} from '@/lib/partner-website/shop/partner-site-business-profile'
import { DEFAULT_PARTNER_WEBSITE_THEME } from '@/lib/partner-website/template/partner-website-template-types'

test('normalizePartnerSiteBusinessProfile sanitizes fields, URLs, branches, and trust badges', () => {
  const preset = suggestedBusinessPresetForIndustry('machinery', 'vi', 'Đại Phát Tech')
  const profile = normalizePartnerSiteBusinessProfile(
    {
      ...preset,
      displayName: '  Cơ Khí Đại Phát  ',
      legalCompanyName: 'CÔNG TY TNHH CƠ KHÍ ĐẠI PHÁT',
      taxCode: '0316888999',
      hotlineSales: '0909 111 222',
      hotlineTechnical: '0909 333 444',
      contactEmail: 'sales@daiphat.vn',
      headquartersAddress: 'Số 18 KCN Tân Bình, TP.HCM',
      warehousePickupAddress: 'Kho K2 Quốc Lộ 1A, Q.12, TP.HCM',
      warrantyCenterAddress: 'Trạm BH Số 18 KCN Tân Bình, TP.HCM',
      zaloUrl: 'zalo.me/0909111222',
      moitGovUrl: 'online.gov.vn/Home/WebDetails/99999',
      bankName: 'Vietcombank',
      bankAccountNo: '0071008889999',
      bankAccountHolder: 'CONG TY TNHH CO KHI DAI PHAT',
      branches: [
        {
          name: 'Chi nhánh Hà Nội',
          address: 'KCN Ngọc Hồi, Thanh Trì, Hà Nội',
          phone: '0912 555 666',
          mapUrl: 'maps.app.goo.gl/demo123',
        },
      ],
    },
    'machinery'
  )

  assert.equal(profile.displayName, 'Cơ Khí Đại Phát')
  assert.equal(profile.zaloUrl, 'https://zalo.me/0909111222')
  assert.equal(profile.moitGovUrl, 'https://online.gov.vn/Home/WebDetails/99999')
  assert.equal(profile.branches.length, 1)
  assert.equal(profile.branches[0]?.mapUrl, 'https://maps.app.goo.gl/demo123')
  assert.equal(profile.trustBadges.length, 4)

  const completeness = computeBusinessProfileCompleteness(profile)
  assert.equal(completeness.percent, 100)
  assert.equal(completeness.missingHints.length, 0)
})

test('interpolateBusinessProfileTokens & mergeBusinessProfileIntoAiConsultationContext work idempotently', () => {
  const profile = normalizePartnerSiteBusinessProfile(
    {
      displayName: 'Cơ Khí Đại Phát',
      legalCompanyName: 'CÔNG TY TNHH CƠ KHÍ ĐẠI PHÁT',
      taxCode: '0316888999',
      hotlineSales: '0909111222',
      hotlineTechnical: '0909333444',
      headquartersAddress: 'Số 18 KCN Tân Bình, TP.HCM',
      bankName: 'ACB',
      bankAccountNo: '88889999',
      bankAccountHolder: 'CTY DAI PHAT',
      syncToAiContext: true,
    },
    'machinery'
  )

  const cmsText =
    'Đơn vị {{legal_name}} (MST: {{tax_code}}) trụ sở tại {{address_hq}}. Liên hệ {{hotline_sales}} hoặc KT {{hotline_tech}}. Thanh toán: {{bank_info}}.'
  const rendered = interpolateBusinessProfileTokens(cmsText, profile)
  assert.ok(rendered.includes('CÔNG TY TNHH CƠ KHÍ ĐẠI PHÁT'))
  assert.ok(rendered.includes('0316888999'))
  assert.ok(rendered.includes('ACB — STK: 88889999'))

  const firstMerge = mergeBusinessProfileIntoAiConsultationContext('Ghi chú riêng của chủ shop.', profile)
  const secondMerge = mergeBusinessProfileIntoAiConsultationContext(firstMerge, {
    ...profile,
    hotlineSales: '0988777666',
  })
  assert.ok(secondMerge.includes('Ghi chú riêng của chủ shop.'))
  assert.ok(secondMerge.includes('0988777666'))
  assert.ok(!secondMerge.includes('0909111222'), 'Old auto block replaced cleanly without duplication')
})

test('bindPartnerShopBusinessProfileInHtml & Organization JSON-LD hydrate Topbar, Footer, Trust Badges, Info Page, and Schema', () => {
  const profile = normalizePartnerSiteBusinessProfile(
    {
      displayName: 'Cơ Khí Đại Phát',
      legalCompanyName: 'CÔNG TY TNHH CƠ KHÍ ĐẠI PHÁT',
      taxCode: '0316888999',
      hotlineSales: '0909111222',
      hotlineTechnical: '0909333444',
      contactEmail: 'info@daiphat.vn',
      workingHours: 'T2-T7: 08:00-17:30',
      headquartersAddress: 'Số 18 KCN Tân Bình, TP.HCM',
      moitGovUrl: 'https://online.gov.vn/Home/WebDetails/12345',
      facebookPageUrl: 'https://facebook.com/cokhidaiphat',
      trustBadges: [
        { title: 'Cam kết riêng #1', subtitle: 'Mô tả riêng #1' },
        { title: 'Cam kết riêng #2', subtitle: 'Mô tả riêng #2' },
      ],
    },
    'machinery'
  )

  const sampleHtml = `<!doctype html><html><head></head><body>
    <div class="pw-topbar-inner"><span class="pw-slogan">Slogan</span></div>
    <section class="pw-marketplace-trust">
      <div class="pw-marketplace-trust-item" data-pw-trust-item="1"><span><strong data-pw-el="title">Cũ 1</strong><span data-pw-el="subtitle">Sub cũ 1</span></span></div>
      <div class="pw-marketplace-trust-item" data-pw-trust-item="1"><span><strong data-pw-el="title">Cũ 2</strong><span data-pw-el="subtitle">Sub cũ 2</span></span></div>
    </section>
    <article class="pw-shop-info"><h1 data-pw-info-title="1">Đơn vị {{legal_name}}</h1><div data-pw-info-body="1"><p>Nội dung</p></div></article>
    <footer class="pw-footer">
      <div class="pw-shop-footer-brand">
        <p class="pw-shop-footer-name">Tên Cũ</p>
        <form class="pw-newsletter"></form>
      </div>
      <a class="pw-shop-footer-moit" href="https://online.gov.vn/">Đã thông báo BCT</a>
    </footer>
  </body></html>`

  const boundOnce = bindPartnerShopBusinessProfileInHtml(
    sampleHtml,
    { ...DEFAULT_PARTNER_WEBSITE_THEME, businessProfile: profile },
    'vi',
    'company'
  )
  // Idempotent on second pass
  const boundTwice = bindPartnerShopBusinessProfileInHtml(
    boundOnce,
    { ...DEFAULT_PARTNER_WEBSITE_THEME, businessProfile: profile },
    'vi',
    'company'
  )

  assert.ok(boundTwice.includes('data-pw-business-topbar="1"'))
  assert.ok(boundTwice.includes('0909111222'))
  assert.ok(boundTwice.includes('CÔNG TY TNHH CƠ KHÍ ĐẠI PHÁT'))
  assert.ok(boundTwice.includes('0316888999'))
  assert.ok(boundTwice.includes('Cam kết riêng #1'))
  assert.ok(boundTwice.includes('Mô tả riêng #2'))
  assert.ok(boundTwice.includes('href="https://online.gov.vn/Home/WebDetails/12345"'))
  assert.ok(boundTwice.includes('data-pw-business-info-card="1"'))
  assert.equal((boundTwice.match(/data-pw-business-footer="1"/g) || []).length, 1)

  const orgLd = buildShopPublicOrganizationJsonLd({
    name: 'Shop',
    url: 'https://nanoai.vn/site/co-khi-vat-tu-pro',
    businessProfile: profile,
  })
  assert.equal(orgLd.legalName, 'CÔNG TY TNHH CƠ KHÍ ĐẠI PHÁT')
  assert.equal(orgLd.taxID, '0316888999')
  assert.equal(orgLd.email, 'info@daiphat.vn')
  assert.ok(Array.isArray(orgLd.contactPoint) && orgLd.contactPoint.length === 2)
  assert.ok(Array.isArray(orgLd.sameAs) && orgLd.sameAs.includes('https://facebook.com/cokhidaiphat'))
})
