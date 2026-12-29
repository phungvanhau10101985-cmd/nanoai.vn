import assert from 'node:assert/strict'
import test from 'node:test'
import cases from './size-weight-cases.fixture.json'
import { applyVnKgToScrapedSizes, sizeLabelsToVnKg } from './size-weight-vn'
import { vipomallApiDetailToProductData } from './vipomall-api'

test('real Vipomall labels follow the Chinese original', () => {
  for (const p of cases.products) assert.deepEqual(sizeLabelsToVnKg(p.items), p.kg, p.offer)
})

test('labels without an original are judged per product, and kg is never halved again', () => {
  for (const g of cases.groups) {
    assert.deepEqual(sizeLabelsToVnKg(g.labels.map((label) => ({ label }))), g.kg)
    assert.deepEqual(sizeLabelsToVnKg(g.kg.map((label) => ({ label }))), g.kg)
  }
})

function apiProduct(sizes: [string, string][]) {
  return vipomallApiDetailToProductData(
    {
      product_name: 'Áo',
      product_sku_info_list: sizes.map(([label, original], i) => ({
        sku_id: String(i),
        price: 135,
        stock: 500,
        sku_prop_list: [
          { prop_name: 'Màu sắc', value_name: 'Đen', original_value_name: '黑色' },
          { prop_name: 'Kích cỡ', value_name: label, original_value_name: original },
        ],
      })),
    },
    'https://vipomall.vn/san-pham/810507973447?platform_type=10',
    '810507973447',
    10
  )
}

test('Vipomall API import ends in real kg whether or not the site converted it', () => {
  for (const [m, l] of [
    ['170/M ( 50-60kg )', '175/L ( 60-70kg )'],
    ['170/M ( 100-120 kg )', '175/L ( 120-140 cân )'],
  ]) {
    const product = apiProduct([
      [m, '170/M（100-120斤）'],
      [l, '175/L（120-140斤）'],
    ])
    applyVnKgToScrapedSizes(product)
    const sizes = product.sizes as string[]
    assert.deepEqual(
      sizes.map((s) => s.replace(/ /g, '')),
      ['170/M(50-60kg)', '175/L(60-70kg)']
    )
    const variants = (product.product_info as { variants: { price_pairs: { size: string }[] } }).variants
    assert.deepEqual(new Set(variants.price_pairs.map((p) => p.size)), new Set(sizes))
  }
})

test('two sizes sharing one broken translation stay separate', () => {
  const junk = 'B5-05=giá trị thông số Kd, (cài 2)'
  const product = apiProduct([
    [junk, '185/2XL【推荐155-170斤】'],
    [junk, '195/4XL【推荐185-200斤】'],
  ])
  assert.deepEqual(product.sizes, ['185/2XL【khuyến nghị 77.5-85 kg】', '195/4XL【khuyến nghị 92.5-100 kg】'])
})
