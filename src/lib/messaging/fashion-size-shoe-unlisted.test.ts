import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  fashionSizeRecommendationPrompt,
  finalizeFashionSizeCustomerMessage,
  resolveFashionSizeRecommendation,
} from '@/lib/messaging/fashion-size-recommendation'

const L1365 = ['32', '45', '46', '47']
const L1348 = ['34', '38', '39', '40', '41', '42', '43', '44']
const N9160 = ['34', '35']
const FULL = ['37', '38', '39', '40', '41', '42', '43', '44']

function reply(customer: string, sizes: string[], ai: string): string {
  return finalizeFashionSizeCustomerMessage(ai, resolveFashionSizeRecommendation(customer, sizes, { name: 'Giày da nam' }))
}

test('L1365: hỏi size 41 mẫu không có thì nói thẳng, không báo nhận đặt', () => {
  const out = reply(
    'Size 41 còn hàng không shop',
    L1365,
    'size 41 bên em vẫn nhận đặt anh nhé, mẫu này có màu đen và nâu (nâu nhạt, nâu đậm). Giày da bóng, đế cao khoảng 3cm, giá 1.000.000đ. Anh bấm "Mua ngay" trên thẻ để chọn size 41 và màu ưng ý nhé.'
  )
  assert.equal(
    out,
    'Dạ mẫu này không có cỡ 41, hiện chỉ có size 32, 45–47 ạ. Mẫu này có màu đen và nâu (nâu nhạt, nâu đậm). Giày da bóng, đế cao khoảng 3cm, giá 1.000.000đ.'
  )
})

test('N9160: AI đã nói chưa có size 37 thì giữ nguyên câu', () => {
  const ai =
    'Mẫu N9160 này hiện chỉ có size 34–35, chưa có size 37 chị ạ. Chị có muốn em xem thử mẫu boot khác có size 37 không?'
  assert.equal(reply('Còn size 37 ko shop', N9160, ai), ai)
})

test('L1348: khách thấy web không có size 36 thì không cãi là có', () => {
  const out = reply(
    'thấy trên shop không có size 36 ạ',
    L1348,
    'Mẫu L1348 bên em có size 36, anh cứ bấm vào ô chọn size trên thẻ là thấy ạ. Anh bấm "Mua ngay" trên thẻ để chọn size 36 và đặt luôn nhé.'
  )
  assert.match(out, /^Dạ mẫu này không có cỡ 36, hiện chỉ có size 34, 38–44 ạ\./)
  assert.doesNotMatch(out, /có size 36|chọn size 36/)
})

test('size đứt quãng không viết thành khoảng liền', () => {
  assert.equal(reply('giá sao', L1348, 'Có 3 màu, size 34–44, giá 1.220.000đ ạ.'), 'Có 3 màu, size 34, 38–44, giá 1.220.000đ ạ.')
  assert.equal(reply('giá sao', L1348, 'Có size từ 34 đến 44 ạ.'), 'Có size 34, 38–44 ạ.')
  assert.equal(reply('có size 45 không', L1365, 'Dạ có size 45, mẫu có size 32–47 ạ.'), 'Dạ có size 45, mẫu có size 32, 45–47 ạ.')
  const prompt = fashionSizeRecommendationPrompt(resolveFashionSizeRecommendation('giá sao', L1365, { name: 'Giày' }))
  assert.match(prompt, /chỉ có size 32, 45–47\./)
})

test('câu tiếng Việt chỉ có chữ dấu kép vẫn được sửa', () => {
  assert.equal(reply('size 41 còn không', L1365, 'Vậy chị lấy size 41 nhé.'), 'Dạ mẫu này không có cỡ 41, hiện chỉ có size 32, 45–47 ạ.')
})

test('đủ size thì câu trả lời giữ nguyên', () => {
  const ai = 'Dạ size 41 còn anh nhé, mẫu có size 37–44.'
  assert.equal(reply('size 41 còn không', FULL, ai), ai)
  assert.equal(reply('giá sao', FULL, 'Giá 900.000đ, size 37–44 ạ.'), 'Giá 900.000đ, size 37–44 ạ.')
})

test('khách nói hay đi size 41 mà mẫu không có thì không dặn AI chốt size 41', () => {
  for (const text of ['mình hay đi size 41', '41', 'size 41 nhé']) {
    const result = resolveFashionSizeRecommendation(text, L1365, { name: 'Giày da nam' })
    assert.equal(result.recommendedSize, null, text)
    assert.equal(result.unlistedShoe?.asked, '41', text)
    assert.match(fashionSizeRecommendationPrompt(result), /KHÔNG có size 41, chỉ có size 32, 45–47/)
  }
  const listed = resolveFashionSizeRecommendation('mình hay đi size 41', FULL, { name: 'Giày da nam' })
  assert.equal(listed.recommendedSize, '41')
  assert.equal(listed.preferUsualSize, true)
})

test('mẫu chỉ còn một size: hỏi size khác thì nói không có', () => {
  assert.equal(reply('có size 41 không', ['38'], 'Dạ còn hàng anh nhé.'), 'Dạ mẫu này không có cỡ 41, hiện chỉ có size 38 ạ.')
  assert.equal(reply('có size 38 không', ['38'], 'Dạ có size 38 ạ.'), 'Dạ có size 38 ạ.')
})

test('khách hỏi sang size khác thì theo size mới nhất', () => {
  const result = resolveFashionSizeRecommendation('size 41 còn không\nsize 45 thì sao', L1365, { name: 'Giày' })
  assert.equal(result.recommendedSize, '45')
  assert.equal(result.unlistedShoe, undefined)
})

test('không có sẵn nhưng nhận đặt vẫn là báo sai', () => {
  assert.equal(
    reply('có size 45 không', FULL, 'Mẫu này không có sẵn size 45, nhận đặt về 6–12 ngày anh nhé.'),
    'Dạ mẫu này không có cỡ 45, hiện chỉ có size 37–44 ạ.'
  )
  assert.equal(reply('lấy size 40, 41 được không', L1365, 'Dạ size 40, 41 đều có anh nhé.'), 'Dạ mẫu này không có cỡ 40, 41, hiện chỉ có size 32, 45–47 ạ.')
})

test('nhận đặt các size đang có thì giữ', () => {
  const ai = 'Dạ mẫu này chưa có size 41, chỉ có size 32, 45, 46, 47 ạ. Bên em nhận đặt các size này, 6–12 ngày anh nhé.'
  assert.equal(reply('size 41 có không', L1365, ai), ai)
})

test('áo quần size chữ và số chiều cao không đổi', () => {
  const ao = resolveFashionSizeRecommendation('mình hay mặc size L', ['M', 'L', 'XL'], { name: 'Áo khoác nam' })
  assert.equal(ao.recommendedSize, 'L')
  assert.equal(ao.unlistedShoe, undefined)
})
