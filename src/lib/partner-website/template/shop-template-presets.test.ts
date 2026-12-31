import assert from 'node:assert/strict'
import test from 'node:test'

import {
  getShopTemplatePreset,
  listShopTemplatePresets,
  resolveShopTemplatePresetId,
  shopTemplatePresetHeading,
  SHOP_TEMPLATE_PRESETS,
  suggestedShopTemplatePresetForIndustry,
} from '@/lib/partner-website/template/shop-template-presets'
import { getPartnerWebsiteCopy } from '@/lib/i18n/partner-website-copy'
import { WEB_LOCALES } from '@/lib/i18n/config'

test('every shop preset has a unique short code GD01–GD08 + GD10', () => {
  const codes = SHOP_TEMPLATE_PRESETS.map((p) => p.code)
  assert.deepEqual(codes, ['GD01', 'GD02', 'GD03', 'GD04', 'GD05', 'GD06', 'GD07', 'GD08', 'GD10'])
  assert.equal(new Set(codes).size, codes.length)
  assert.equal(getShopTemplatePreset('fashion-marketplace').code, 'GD03')
  assert.equal(getShopTemplatePreset('fashion-orange').code, 'GD02')
  assert.equal(getShopTemplatePreset('blank-white').code, 'GD08')
  assert.equal(getShopTemplatePreset('industrial-pro').code, 'GD10')
  assert.equal(getShopTemplatePreset('GD10').id, 'industrial-pro')
  assert.equal(getShopTemplatePreset('GD09').id, 'commerce-blue')
  assert.equal(getShopTemplatePreset('industrial-machinery').id, 'commerce-blue')
  assert.equal(suggestedShopTemplatePresetForIndustry('machinery'), 'industrial-pro')
  assert.equal(suggestedShopTemplatePresetForIndustry('it'), 'commerce-blue')
})

test('resolveShopTemplatePresetId accepts id or short code', () => {
  assert.equal(resolveShopTemplatePresetId('GD03'), 'fashion-marketplace')
  assert.equal(resolveShopTemplatePresetId('gd03'), 'fashion-marketplace')
  assert.equal(resolveShopTemplatePresetId('fashion-marketplace'), 'fashion-marketplace')
  assert.equal(resolveShopTemplatePresetId('GD09'), 'commerce-blue')
  assert.equal(resolveShopTemplatePresetId('industrial-machinery'), 'commerce-blue')
  assert.equal(resolveShopTemplatePresetId('landing-v1'), null)
  assert.equal(getShopTemplatePreset('GD01').id, 'commerce-blue')
})

test('shopTemplatePresetHeading shows code then name', () => {
  const preset = listShopTemplatePresets().find((p) => p.code === 'GD03')
  assert.ok(preset)
  assert.equal(shopTemplatePresetHeading(preset, 'vi'), 'GD03 · Sàn mua sắm')
})

test('Sửa nhanh look picker copy exists in every locale', () => {
  for (const locale of WEB_LOCALES) {
    const t = getPartnerWebsiteCopy(locale)
    assert.ok(t.visualEditMenuLook.trim(), locale)
    assert.match(t.visualEditMenuLookHint, /GD01/, locale)
  }
})

test('every preset fills buy/cart/footer in the shared color frame', () => {
  for (const preset of SHOP_TEMPLATE_PRESETS) {
    assert.ok(preset.theme.buyButtonColor, `${preset.code} buy`)
    assert.ok(preset.theme.cartButtonColor, `${preset.code} cart`)
    assert.ok(preset.theme.footerColor, `${preset.code} footer`)
    if (preset.theme.look === 'marketplace') {
      assert.equal(preset.theme.cartButtonColor, preset.theme.primaryColor)
    } else {
      assert.equal(preset.theme.cartButtonColor, '#6b7280')
      assert.equal(preset.theme.buyButtonColor, preset.theme.primaryColor)
    }
    assert.equal(preset.theme.footerColor, '#ffffff')
  }
})
