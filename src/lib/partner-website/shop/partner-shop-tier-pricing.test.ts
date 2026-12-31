import assert from 'node:assert/strict'
import test from 'node:test'

import { WEB_LOCALES } from '@/lib/i18n/config'
import { bindLiveProductToPdpHtml } from '@/lib/partner-website/shop/bind-live-product-to-pdp-html'
import { buildDefaultDemoPdpShellHtml } from '@/lib/partner-website/shop/build-default-demo-pdp-shell-html'
import { partnerShopFacetDefsForIndustry } from '@/lib/partner-website/shop/partner-shop-industry-facets'
import {
  getMachineryPdpCopy,
  parsePartnerPriceTiers,
  resolvePartnerTierUnitPrice,
} from '@/lib/partner-website/shop/partner-shop-tier-pricing'
import { pdpProductInfoHtml } from '@/lib/partner-website/shop/pdp-product-info-html'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'

test('parsePartnerPriceTiers sorts and resolves wholesale tier unit price by quantity', () => {
  const tiers = parsePartnerPriceTiers([
    { minQty: 20, unitPrice: 530000 },
    { minQty: 5, unitPrice: 590000 },
    { minQty: 50, unitPrice: 485000 },
  ])
  assert.deepEqual(tiers, [
    { minQty: 5, unitPrice: 590000 },
    { minQty: 20, unitPrice: 530000 },
    { minQty: 50, unitPrice: 485000 },
  ])
  assert.equal(resolvePartnerTierUnitPrice(tiers, 1), null)
  assert.equal(resolvePartnerTierUnitPrice(tiers, 4), null)
  assert.equal(resolvePartnerTierUnitPrice(tiers, 5), 590000)
  assert.equal(resolvePartnerTierUnitPrice(tiers, 19), 590000)
  assert.equal(resolvePartnerTierUnitPrice(tiers, 25), 530000)
  assert.equal(resolvePartnerTierUnitPrice(tiers, 100), 485000)
})

test('machinery visual PDP hides Try-On, renders tiered pricing, unit label, warranty link and PDF attachments', () => {
  const shell = buildDefaultDemoPdpShellHtml({
    locale: 'vi',
    siteSlug: 'co-khi-demo',
    variant: 'desktop',
    title: 'Cơ Khí Đại Phát',
  })
  const bound = bindLiveProductToPdpHtml(
    shell,
    {
      id: '11111111-2222-4333-8444-555555555555',
      name: 'Hộp 10 mảnh chip tiện CNC Carbide CNMG120408',
      sku: 'CNMG120408',
      industryKey: 'machinery',
      pricingMode: 'fixed',
      priceAmount: 650000,
      unitLabel: 'Hộp (10 mảnh)',
      minOrderQty: 2,
      vatMode: 'included_8',
      warrantyMonths: 12,
      shippingProfile: 'heavy_freight',
      priceTiers: [
        { minQty: 5, unitPrice: 590000 },
        { minQty: 20, unitPrice: 530000 },
      ],
      attachments: [
        { kind: 'catalog', title: 'Catalog thông số cắt CNMG (PDF)', url: 'https://cdn.example.com/cnmg.pdf' },
      ],
      imageUrl: 'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?w=800',
      galleryImages: ['https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?w=800'],
      colors: [{ name: 'Lớp phủ chuyên Thép', img: null }],
      sizes: ['R0.4', 'R0.8'],
    },
    { locale: 'vi', siteSlug: 'co-khi-demo', device: 'desktop' }
  )

  // Fashion Try-On and Size Guide MUST be completely gone on machinery PDP
  assert.doesNotMatch(bound, /data-nanoai-try-on/)
  assert.doesNotMatch(bound, /data-pw-pdp-slot="size-guide"/)

  // Machinery labels, tiers, unit, warranty & PDF attachments MUST render
  assert.match(bound, /Phân loại \/ Cấu hình máy/)
  assert.match(bound, /Quy cách \/ Thông số kỹ thuật/)
  assert.match(bound, /\/ Hộp \(10 mảnh\)/)
  assert.match(bound, /data-pw-machinery-tiers="1"/)
  assert.match(bound, /590\.000/)
  assert.match(bound, /Bảo hành điện tử 12 tháng/)
  assert.match(bound, /data-pw-pdp-slot="technical-docs"/)
  assert.match(bound, /Catalog thông số cắt CNMG \(PDF\)/)
})

test('machinery quote_only visual PDP replaces 0đ price & Buy button with direct RFQ link', () => {
  const shell = buildDefaultDemoPdpShellHtml({
    locale: 'vi',
    siteSlug: 'co-khi-demo',
    variant: 'mobile',
    title: 'Cơ Khí Đại Phát',
  })
  const bound = bindLiveProductToPdpHtml(
    shell,
    {
      id: '22222222-2222-4333-8444-555555555555',
      name: 'Máy nén khí trục vít 15HP 11kW',
      sku: 'VSD-15A',
      industryKey: 'machinery',
      pricingMode: 'quote_only',
      priceAmount: null,
      priceHint: 'Liên hệ báo giá',
      warrantyMonths: 24,
      imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583eb92d232?w=800',
      galleryImages: ['https://images.unsplash.com/photo-1581092335397-9583eb92d232?w=800'],
    },
    { locale: 'vi', siteSlug: 'co-khi-demo', device: 'mobile' }
  )

  assert.match(bound, /Liên hệ báo giá/)
  assert.match(bound, /data-pw-rfq-cta="1"/)
  assert.match(bound, /\/site\/co-khi-demo\/rfq\?/)
  assert.doesNotMatch(bound, /data-pw-pdp-add-cart="1"/)
})

test('fashion visual PDP remains 100% untouched with Try-On intact', () => {
  const shell = buildDefaultDemoPdpShellHtml({
    locale: 'vi',
    siteSlug: '188-demo',
    variant: 'desktop',
  })
  const bound = bindLiveProductToPdpHtml(
    shell,
    {
      id: '33333333-2222-4333-8444-555555555555',
      name: 'Đầm voan hoa nhí',
      sku: 'O7073',
      industryKey: 'fashion',
      priceAmount: 350000,
      imageUrl: 'https://cdn.example.com/dress.jpg',
      galleryImages: ['https://cdn.example.com/dress.jpg'],
      sizes: ['S', 'M', 'L'],
    },
    { locale: 'vi', siteSlug: '188-demo', device: 'desktop' }
  )

  assert.match(bound, /data-nanoai-try-on/)
  assert.doesNotMatch(bound, /data-pw-machinery-b2b/)
})

test('engineering spec labels and machinery facets exist across all 5 locales', () => {
  assert.equal(partnerShopFacetDefsForIndustry('machinery').length, 3)
  for (const locale of WEB_LOCALES) {
    const copy = getMachineryPdpCopy(locale)
    assert.ok(copy.quoteOnlyPrice.length > 0, locale)
    assert.ok(copy.requestQuoteBtn.length > 0, locale)
    const specHtml = pdpProductInfoHtml(
      {
        specifications: {
          model: 'MIG-350P',
          power_supply: '380V',
          rated_power: '14 kVA',
        },
      },
      locale,
      getPartnerSiteShopCopy(locale),
      {}
    )
    assert.match(specHtml, /MIG-350P/)
    assert.match(specHtml, /380V/)
  }
})
