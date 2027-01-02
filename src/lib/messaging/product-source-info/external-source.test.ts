import assert from 'node:assert/strict'
import test from 'node:test'
import { parseExternalProductSource } from './external-source'

const sent = {
  v: 1,
  platform: 'vipomall',
  source_url: 'https://vipomall.vn/san-pham/692229348549?platform_type=10',
  captured_at: '2027-01-02T08:00:00+00:00',
  raw: {
    product_name: 'Quần',
    product_attribute_list: [{ attribute_name: 'Chất liệu', attribute_value_list: ['Nỉ'] }],
    product_sku_info_list: [{ weight: 0.45, sku_prop_list: [{ value_name: 'Đen' }] }],
  },
  sizes: ['M (80-100斤)'],
  images: [
    ['https://a/1.jpg', [['72', 100, 52, 120, 70], ['M', 20, 50, 35, 70], ['面料 棉', 20, 90, 90, 110]]],
    ['javascript:x', [['abc 面料', 1, 1, 2, 2]]],
    ['https://a/2.jpg', [['hỏng']]],
  ],
  specs_done: true,
  ocr_done: true,
}

test('web shop gửi sang: lọc và đổi đơn vị y như NanoAI tự cào, giữ hai dấu', () => {
  const got = parseExternalProductSource(sent)
  assert.equal(got?.specsDone, true)
  assert.equal(got?.ocrDone, true)
  assert.equal(got?.info.captured_at, '2027-01-02T08:00:00.000Z')
  assert.deepEqual(got?.info.attributes, [{ name: 'Chất liệu', value: 'Nỉ' }])
  assert.equal(got?.info.skus[0].weight_kg, 0.45)
  assert.match(got?.info.sizes[0] ?? '', /40-50\s*kg/)
  assert.deepEqual(got?.info.images, [{ url: 'https://a/1.jpg', lines: ['M | 72', '面料 棉'] }])
})

test('chỉ có chữ ảnh: không nhận dấu đủ thông số', () => {
  const got = parseExternalProductSource({ ...sent, platform: null, raw: null })
  assert.equal(got?.specsDone, false)
  assert.equal(got?.ocrDone, true)
  assert.equal(got?.info.platform, null)
  assert.equal(got?.info.images.length, 1)
})

test('báo đủ thông số nhưng không có thuộc tính nào thì không tin', () => {
  const got = parseExternalProductSource({ ...sent, raw: { ...sent.raw, product_attribute_list: [] } })
  assert.equal(got?.specsDone, false)
})

test('dữ liệu lạ hoặc trống thì bỏ qua', () => {
  for (const raw of [undefined, null, '', [], {}, { ...sent, v: 2 }, { ...sent, captured_at: 'hôm qua' }, { v: 1, captured_at: sent.captured_at }]) {
    assert.equal(parseExternalProductSource(raw), null)
  }
})
