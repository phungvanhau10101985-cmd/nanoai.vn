import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildMachineryEngineeringSystemDirective,
  detectMachineryEngineeringIntent,
  extractMachineryWarrantyLookupKey,
} from '@/lib/messaging/partner-ai-machinery-consult'
import {
  buildMachineryInventoryExcelTemplateBuffer,
  parseMachineryInventoryExcelBuffer,
} from '@/lib/messaging/partner-inventory-machinery-excel'
import {
  buildPartnerSiteProductJsonLd,
  extractMachineryJsonLdProperties,
} from '@/lib/partner-website/shop/partner-site-product-jsonld'

test('AI engineering consultant classifies technical specs, spare parts, B2B quote and serial warranty', () => {
  assert.equal(
    detectMachineryEngineeringIntent('Xưởng tôi dùng điện 3 pha 380V cần tìm máy hàn công suất 14kVA'),
    'technical_spec_sizing'
  )
  assert.equal(
    detectMachineryEngineeringIntent('Gửi giúp bảng báo giá có xuất VAT và chứng chỉ CO/CQ cho công ty'),
    'b2b_rfq_quote'
  )
  assert.equal(
    detectMachineryEngineeringIntent('Máy cắt Plasma P80 dùng bộ bép cắt và điện cực mã nào lắp vừa?'),
    'spare_parts_match'
  )
  assert.equal(
    detectMachineryEngineeringIntent('Kiểm tra hạn bảo hành máy số serial SN-202612-AB12CD'),
    'warranty_or_repair'
  )
  assert.equal(
    extractMachineryWarrantyLookupKey('Tra giúp máy SN-202612-AB12CD nhé'),
    'SN-202612-AB12CD'
  )
  assert.equal(
    extractMachineryWarrantyLookupKey('SĐT mua máy của anh là +84 912 345 678'),
    '84912345678'
  )

  const directive = buildMachineryEngineeringSystemDirective({
    brandName: 'Cơ Khí Đại Phát',
    siteSlug: 'co-khi-dai-phat',
    intent: 'technical_spec_sizing',
  })
  assert.match(directive, /380V/)
  assert.match(directive, /\/site\/co-khi-dai-phat\/rfq/)
  assert.match(directive, /\/site\/co-khi-dai-phat\/warranty/)
  assert.match(directive, /TUYỆT ĐỐI KHÔNG dùng thuật ngữ thời trang/)
})

test('Industrial Product JSON-LD omits 0đ Offer for quote_only and includes mpn + additionalProperty specs', () => {
  const props = extractMachineryJsonLdProperties({
    specifications: {
      model: 'VSD-15A-11KW',
      power_supply: '3 Pha 380V',
      rated_power: '11 kW (15 HP)',
      warranty_months: 24,
    },
  })
  assert.equal(props.length, 4)

  const quoteSchema = buildPartnerSiteProductJsonLd({
    name: 'Máy nén khí trục vít 15HP',
    url: 'https://cokhi.vn/products/may-nen-khi-15hp',
    sku: 'DEMO-MACH-AIR15HP',
    mpn: 'VSD-15A-11KW',
    brandName: 'PneumaTech',
    sellerName: 'Cơ Khí Đại Phát',
    price: null,
    inStock: true,
    shippingFeeAmount: null,
    returnPolicyUrl: 'https://cokhi.vn/returns',
    additionalProperties: props,
  })

  assert.equal(quoteSchema.mpn, 'VSD-15A-11KW')
  assert.equal(quoteSchema.offers, undefined)
  assert.ok(Array.isArray(quoteSchema.additionalProperty))
  assert.equal((quoteSchema.additionalProperty as unknown[]).length, 4)
})

test('Machinery Excel template round-trips 18 columns with tiered pricing, VAT, warranty & compatible SKUs', () => {
  const buf = buildMachineryInventoryExcelTemplateBuffer()
  const parsed = parseMachineryInventoryExcelBuffer(buf)
  assert.equal(parsed.length, 1)
  const first = parsed[0]!
  assert.equal(first.sku, 'MIG-350P')
  assert.equal(first.modelCode, 'MIG-350P-380V')
  assert.equal(first.pricingMode, 'hybrid')
  assert.equal(first.priceAmount, 24500000)
  assert.equal(first.priceTiers.length, 2)
  assert.equal(first.warrantyMonths, 18)
  assert.equal(first.shippingProfile, 'heavy_freight')
  assert.deepEqual(first.compatibleSkus, ['CUT-107X12-50P', 'P80-NOZZLE-10SET'])
})
