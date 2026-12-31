import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  extractKnownCustomerFitInfo,
  fashionSizeRecommendationPrompt,
  finalizeFashionSizeCustomerMessage,
  formatKnownCustomerFitPromptBlock,
  resolveFashionSizeRecommendation,
} from '@/lib/messaging/fashion-size-recommendation'
import { findUnlistedUsualSize } from '@/lib/messaging/fashion-size-usual-unlisted'

const A8366 = ['170/M', '175/L', '180/XL', '185/XXL', '190/XXXL', '195/XXXXL']
const C7830 = ['M', 'L', 'XL', 'XXL']

const resolve = (customer: string, sizes: string[]) =>
  resolveFashionSizeRecommendation(customer, sizes, { name: 'Áo khoác nam' })
const reply = (customer: string, sizes: string[], ai: string) =>
  finalizeFashionSizeCustomerMessage(ai, resolve(customer, sizes))

test('A8366: hay mặc S mà mẫu từ M thì nói không có S, báo M', () => {
  const prompt = fashionSizeRecommendationPrompt(resolve('Mình hay mặc size S', A8366))
  assert.match(prompt, /KHÔNG có size S.*gần nhất đang có là M \(lớn hơn 1 cỡ/)
  assert.doesNotMatch(prompt, /chốt đúng size S/)
  assert.equal(
    reply('Mình hay mặc size S', A8366, 'Anh hay mặc size S thì đi đúng size S là vừa ạ. Mẫu có màu đen.'),
    'Dạ mẫu này không có size S, size gần nhất đang có là M ạ. Mẫu có màu đen.'
  )
})

test('C7830: khách chốt 3XL mà mẫu tới XXL thì không mời lấy 3XL', () => {
  assert.equal(
    reply('Thế cứ 3XL cho chị', C7830, 'Vậy chị lấy 3XL cho rộng rãi thoải mái nhé, mẫu này lót bông dày, dáng dài giữ ấm tốt.'),
    'Dạ mẫu này không có size 3XL, size gần nhất đang có là XXL ạ. Mẫu này lót bông dày, dáng dài giữ ấm tốt.'
  )
})

test('AI đã nói không có thì giữ nguyên câu', () => {
  const ai = 'Mẫu này không có size S anh ạ, size gần nhất là M, mặc sẽ rộng hơn một chút.'
  assert.equal(reply('Mình hay mặc size S', A8366, ai), ai)
})

test('đọc đúng các kiểu shop ghi size, không báo nhầm là không có', () => {
  assert.equal(findUnlistedUsualSize('4XL', A8366, true), null)
  assert.equal(findUnlistedUsualSize('3XL', ['M/170', '3 XXL'], true), null)
  assert.equal(findUnlistedUsualSize('M', ['M90-105jin, 2jin=1kg)', 'L105-115jin'], true), null)
  assert.equal(findUnlistedUsualSize('L', ['S/M(36-39)', 'M/L(40-43)'], true), null)
  assert.equal(findUnlistedUsualSize('XXL', ['XL/180', 'Đề xuất 2XL/185 160-175Jin'], true), null)
  assert.equal(findUnlistedUsualSize('L', [], true), null)
  assert.equal(findUnlistedUsualSize('L', ['Bạc 925'], true), null)
  assert.equal(findUnlistedUsualSize('S', ['M', 'Kích thước tùy chỉnh'], true), null)
})

test('size có trong mẫu thì vẫn chốt đúng size hay mặc', () => {
  const result = resolve('Mình hay mặc size L', A8366)
  assert.equal(result.preferUsualSize, true)
  assert.equal(result.recommendedSize, 'L')
  const ai = 'Anh đi đúng size L là vừa ạ.'
  assert.equal(reply('Mình hay mặc size L', A8366, ai), ai)
})

test('muốn rộng hơn mà mẫu hết size lớn hơn', () => {
  assert.equal(
    reply('mình hay mặc size XXL, muốn rộng hơn', C7830, 'Anh lên 3XL cho rộng ạ.'),
    'Dạ mẫu này không có size 3XL, size gần nhất đang có là XXL ạ.'
  )
})

test('mẫu một cỡ hoặc size số thì không chốt size chữ', () => {
  assert.equal(reply('mình hay mặc L', ['Một size'], 'Chị đi đúng size L là vừa ạ.'), 'Dạ mẫu này chỉ có một cỡ chung, không có size L riêng ạ.')
  assert.equal(
    reply('thường mặc size xl shop', ['26', '27', '30', '31'], 'Chị đi đúng size XL là vừa ạ.'),
    'Dạ mẫu này không có size XL, đang có size 26, 27, 30, 31 ạ.'
  )
})

test('đã có cân nặng và bảng kg của mẫu thì báo theo bảng, không theo size gần nhất', () => {
  const sizes = ['M (45-52kg)', 'L (53-60kg)', 'XL (61-70kg)']
  const result = resolve('mình hay mặc size S\nnặng 65kg', sizes)
  assert.equal(result.unlistedUsual?.byMeasure, 'XL')
  assert.match(fashionSizeRecommendationPrompt(result), /KHÔNG có size S.*hợp size XL/)
})

test('câu hỏi sau vẫn nhớ mẫu không có size khách mặc', () => {
  const known = extractKnownCustomerFitInfo(['Mình hay mặc size S', 'chất liệu gì'])
  assert.match(formatKnownCustomerFitPromptBlock(known, { isShoes: false, isBag: false, sizes: A8366 }), /không có size S, gần nhất là M/)
  assert.doesNotMatch(formatKnownCustomerFitPromptBlock(known, { isShoes: false, isBag: false, sizes: ['S', 'M'] }), /không có size/)
})
