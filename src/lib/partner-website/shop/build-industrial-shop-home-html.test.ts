import assert from 'node:assert/strict'
import test from 'node:test'

import { WEB_LOCALES } from '@/lib/i18n/config'
import {
  MACHINERY_DEMO_PRODUCTS,
  machineryDemoSkuList,
  machineryDemoToCatalogPatch,
} from '@/lib/messaging/shop-demo-catalog-machinery'
import { seedShopTemplateVisualWebsite } from '@/lib/partner-website/shop/seed-shop-template-visual-website'
import { buildShopTemplateSampleHtml } from '@/lib/partner-website/template/build-shop-template-sample-html'
import { DEFAULT_PARTNER_WEBSITE_THEME } from '@/lib/partner-website/template/partner-website-template-types'
import { getShopTemplatePreset } from '@/lib/partner-website/template/shop-template-presets'
import { VISUAL_DEVICE_VARIANTS, visualEditorHtmlPath } from '@/lib/partner-website/visual-editor/visual-editor-pages'

test('GD10 industrial-pro seeds all 4 independent devices with full UI contract and B2B/warranty hooks', () => {
  const preset = getShopTemplatePreset('GD10')
  assert.equal(preset.id, 'industrial-pro')
  const theme = { ...DEFAULT_PARTNER_WEBSITE_THEME, ...preset.theme }

  const seeded = seedShopTemplateVisualWebsite({
    project: { entryPath: 'index.html', files: [] },
    theme,
    pages: [],
    locale: 'vi',
    siteSlug: 'co-khi-demo',
    brand: 'Cơ Khí Đại Phát',
    templateId: preset.templateId,
  })

  assert.equal(seeded.changed, true)
  for (const device of VISUAL_DEVICE_VARIANTS) {
    const homePath = visualEditorHtmlPath('home', device)
    const pdpPath = visualEditorHtmlPath('product_detail', device)
    const homeFile = seeded.project.files.find((f) => f.path === homePath)
    const pdpFile = seeded.project.files.find((f) => f.path === pdpPath)
    assert.ok(homeFile && homeFile.content.length > 500, `missing home ${device}`)
    assert.ok(pdpFile && pdpFile.content.length > 500, `missing pdp ${device}`)
    assert.match(homeFile.content, /data-pw-page="home"/)
    assert.match(homeFile.content, /data-pw-look="marketplace"/)
    assert.match(homeFile.content, /data-pw-region="header"/)
    assert.match(homeFile.content, /data-pw-region="footer"/)
    assert.match(homeFile.content, /pw-industrial-b2b-hub/)
    assert.match(homeFile.content, /\/site\/co-khi-demo\/warranty/)
    assert.match(homeFile.content, /\/site\/co-khi-demo\/rfq/)
  }
})

test('GD10 sample preview renders in all 5 locales', () => {
  for (const locale of WEB_LOCALES) {
    const sample = buildShopTemplateSampleHtml({ presetId: 'GD10', locale })
    assert.equal(sample.ok, true, locale)
    if (sample.ok) {
      assert.equal(sample.presetId, 'industrial-pro')
      assert.match(sample.html, /pw-industrial-trust/)
    }
  }
})

test('machinery demo catalog has 9 realistic industrial products (3+3+3) with specs and tiers', () => {
  assert.equal(MACHINERY_DEMO_PRODUCTS.length, 9)
  assert.equal(machineryDemoSkuList().length, 9)
  const byKind = MACHINERY_DEMO_PRODUCTS.reduce<Record<string, number>>((acc, p) => {
    acc[p.kind] = (acc[p.kind] || 0) + 1
    return acc
  }, {})
  assert.deepEqual(byKind, {
    heavy_machinery: 3,
    power_tools: 3,
    industrial_supplies: 3,
  })
  assert.ok(MACHINERY_DEMO_PRODUCTS.some((p) => p.pricingMode === 'quote_only'))
  assert.ok(MACHINERY_DEMO_PRODUCTS.some((p) => p.priceTiers.length >= 2))
  for (const p of MACHINERY_DEMO_PRODUCTS) {
    const patch = machineryDemoToCatalogPatch(p)
    assert.equal(patch.brand_name, p.brandName)
    assert.ok(patch.product_info_json)
  }
})
