import assert from 'node:assert/strict'
import test from 'node:test'
import type { Json } from '@/types/database.types'
import {
  asksAboutListJustSent,
  buildProductPickPrompt,
  clearanceOnlySize,
  listCandidates,
  needWithoutGuessedGender,
  parseProductNeed,
  parseProductPick,
  priceRangeText,
  sentProductSkus,
  statedLetterSize,
  textIsBareProductType,
  tidyFashionList,
  type ListLine,
  type ListRow,
  type ProductNeed,
} from './partner-ai-product-list'

const row = (sku: string, name: string, price = '900.000đ'): ListRow => ({
  id: `id-${sku}`,
  sku,
  name,
  description: '',
  material_note: '',
  price_hint: price,
})
const need = (over: Partial<ProductNeed> = {}): ProductNeed => ({
  kind: 'list',
  amongSent: false,
  queries: ['áo phao nữ'],
  gender: 'nữ',
  conditions: [],
  size: '',
  question: '',
  ...over,
})
const shop = (...skus: string[]): ListLine => ({
  direction: 'outbound',
  body: 'Em gửi mẫu',
  created_at: '2026-01-01T00:00:00.000Z',
  raw_payload: {
    ai_product_cards: skus.map((sku) => ({ name: sku, sku, image_url: 'https://a.example/x.jpg', product_url: `https://a.example/${sku}` })),
  } as unknown as Json,
})

test('không gửi lại mẫu đã gửi, bỏ mẫu đang nói và mẫu trùng tên', () => {
  const { all, lastList } = sentProductSkus([shop('X1001', 'X1002'), shop('X1003')])
  assert.deepEqual([...all], ['X1001', 'X1002', 'X1003'])
  assert.deepEqual(lastList, ['X1001', 'X1002'])
  const groups = [
    [row('X1001', 'Áo phao A'), row('X1004', 'Áo phao B'), row('X1005', 'Áo phao B')],
    [row('X1006', 'Áo phao C'), row('X1007', 'Áo phao D')],
  ]
  const pick = (n: ProductNeed) =>
    listCandidates({ groups, sent: all, anchorId: 'id-X1007', need: n, text: 'mẫu khác' }).map((r) => r.sku)
  assert.deepEqual(pick(need()), ['X1006', 'X1004'])
  assert.ok(pick(need({ amongSent: true })).includes('X1001'))
})

test('tìm áo phao không ra phao bơi', () => {
  const rows = [row('X1', 'Áo phao bơi trẻ em'), row('X2', 'Áo khoác phao nữ'), row('X3', 'Phao cứu hộ')]
  assert.deepEqual(tidyFashionList(rows, { text: 'áo phao nữ' }).map((r) => r.sku), ['X2'])
  assert.equal(tidyFashionList(rows, { text: 'áo phao bơi' }).length, 3)
})

test('hàng chỉ còn một size: đúng size mới gửi, chưa biết size thì để cuối', () => {
  const sale = row('X9/L/1', 'Sale Sốc Chỉ size L Váy nữ')
  const usual = row('X2', 'Váy nữ')
  assert.equal(clearanceOnlySize(sale), 'L')
  assert.equal(clearanceOnlySize(usual), null)
  assert.deepEqual(tidyFashionList([sale, usual], { text: 'váy' }).map((r) => r.sku), ['X2', 'X9/L/1'])
  assert.deepEqual(tidyFashionList([sale, usual], { text: 'váy', size: 'M' }).map((r) => r.sku), ['X2'])
  assert.equal(tidyFashionList([sale, usual], { text: 'váy', size: 'l' }).length, 2)
  assert.equal(statedLetterSize('mình mặc size xl nhé'), 'XL')
  assert.equal(statedLetterSize('có mẫu nào không'), '')
})

test('không tự đoán nam hay nữ', () => {
  const guessed = need({ gender: 'nam', queries: ['áo phao nam giữ ấm', 'áo phao giữ ấm'] })
  const free = needWithoutGuessedGender(guessed, ['Mình cần áo giữ ấm đi Trung Quốc'])
  assert.equal(free.gender, '')
  assert.deepEqual(free.queries, ['áo phao giữ ấm'])
  assert.equal(needWithoutGuessedGender(guessed, ['mua cho chồng']).gender, 'nam')
  assert.match(buildProductPickPrompt({ need: free, anchor: null, candidates: [], lines: [], text: 'áo' }).user, /chưa biết nam hay nữ/)
})

test('tin chỉ nêu loại hàng là đủ để tìm mẫu', () => {
  for (const t of ['Quần jin', 'áo gile nam', 'cho mình xem giày lười nữ', 'Tư vấn áo giúp']) assert.equal(textIsBareProductType(t), true, t)
  for (const t of ['áo này giá bao nhiêu', 'quần size nào', 'Mẫu khác', 'chào shop', 'túi đó']) assert.equal(textIsBareProductType(t), false, t)
})

test('hỏi màu, giá ngay sau danh sách là hỏi các mẫu vừa gửi', () => {
  const lines = [shop('X1001', 'X1002')]
  assert.equal(asksAboutListJustSent(lines, 'có màu kem hoặc be ko'), true)
  assert.equal(asksAboutListJustSent(lines, 'mẫu này có màu kem không'), false)
  assert.equal(asksAboutListJustSent(lines, 'mẫu đầu giá bao nhiêu'), false)
  assert.equal(asksAboutListJustSent(lines, '1m60 50kg mặc size nào'), false)
  assert.equal(asksAboutListJustSent([shop('X1001')], 'có màu kem ko'), false)
})

test('đọc điều khách cần', () => {
  const n = parseProductNeed('{"kind":"list","among_sent":false,"queries":["quần jean nam"],"gender":"nam","conditions":["mỏng"],"size":"L"}')
  assert.deepEqual([n?.gender, n?.conditions, n?.size], ['nam', ['mỏng'], 'L'])
  assert.equal(parseProductNeed('{"kind":"list","queries":[]}'), null)
  assert.equal(parseProductNeed('{"kind":"missing"}')?.kind, 'missing')
  assert.equal(parseProductNeed('hỏng'), null)
})

test('khoảng giá do máy tính, số tiền AI tự nghĩ thì bỏ cả câu', () => {
  const rows = [row('X1', 'Áo gile A', '640.000đ'), row('X2', 'Áo gile B', '1.590.000đ')]
  assert.equal(priceRangeText(rows), 'từ 640.000đ đến 1.590.000đ')
  const ok = parseProductPick('{"found":true,"picks":["X1","X2","X8"],"message":"Áo gile giá {KHOANG_GIA} ạ."}', rows)
  assert.equal(ok?.message, 'Áo gile giá từ 640.000đ đến 1.590.000đ ạ.')
  assert.deepEqual(ok?.rows.map((r) => r.sku), ['X1', 'X2'])
  assert.equal(parseProductPick('{"found":true,"picks":["X1"],"message":"Áo gile giá 500.000đ ạ."}', rows), null)
})
