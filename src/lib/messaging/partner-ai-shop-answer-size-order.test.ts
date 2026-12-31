import assert from 'node:assert/strict'
import test from 'node:test'
import {
  dropRepeatedUsualSizeQuestion,
  enforceFashionSizeRecommendation,
  extractKnownCustomerFitInfo,
  recentShopAskedUsualSize,
  resolveFashionSizeRecommendation,
} from './fashion-size-recommendation'
import { buildAfterSalesImageReply } from './partner-ai-after-sales-image'
import {
  inboundTextLooksLikeOrderStatusAsk,
  inboundTextLooksLikeShopPolicyAsk,
} from './partner-ai-purchase-intent'
import { extractShippingLookupQuery } from './partner-shipping-lookup'
import { isSequentialShopOrderCode } from './shop-payment-reference'

const SIZES = ['S', 'M', 'L', 'XL', 'XXL']
const CONTEXT = { name: 'Áo khoác nam', categoryL1: 'Thời trang nam' }

test('«.com» trong link ảnh không phải khách hỏi size M', () => {
  const withUrl = 'Mình quan tâm mẫu này "B4392", shop tư vấn cho mình nhé. https://cdn.188.com/m/B4392.jpg'
  assert.equal(resolveFashionSizeRecommendation(withUrl, SIZES, CONTEXT).recommendedSize, null)
  assert.equal(resolveFashionSizeRecommendation('xem ở 188.com M', SIZES, CONTEXT).recommendedSize, null)
  assert.equal(resolveFashionSizeRecommendation('còn size M không', SIZES, CONTEXT).recommendedSize, 'M')
  assert.equal(resolveFashionSizeRecommendation('co M khong', SIZES, CONTEXT).recommendedSize, 'M')
})

test('không biến «lên size L» và danh sách size thành size đang khuyên', () => {
  const m = resolveFashionSizeRecommendation('mình thường mặc size M', SIZES, CONTEXT)
  assert.equal(m.recommendedSize, 'M')
  assert.equal(
    enforceFashionSizeRecommendation('Anh mặc size L là vừa, thích rộng hơn thì lên size L.', m),
    'Anh mặc size M là vừa, thích rộng hơn thì lên size L.'
  )
  assert.equal(enforceFashionSizeRecommendation('Mẫu này có size S, M, L, XL.', m), 'Mẫu này có size S, M, L, XL.')
  assert.equal(enforceFashionSizeRecommendation('Mẫu này không có size 3XL.', m), 'Mẫu này không có size 3XL.')
})

test('đọc được cách khách ghi chiều cao và size', () => {
  const known = (text: string) => extractKnownCustomerFitInfo([text])
  assert.equal(known('chị cao 1/55 nặng 55 kg').heightCm, 155)
  assert.equal(known('M80 79kg mặc size nào shop ơi').heightCm, 180)
  assert.equal(known('size M 80kg vừa không').heightCm, null)
  assert.equal(known('giao ngày 1/12 nhé').heightCm, null)
  assert.equal(known('tại chị toàn mặc sai L váy').usualApparelSize, 'L')
  assert.equal(known('Thế cứ 3XL cho chị').usualApparelSize, '3XL')
  assert.equal(known('nên lấy XL hay XXL').usualApparelSize, null)
})

test('đã hỏi size hay mặc rồi thì không hỏi lặp', () => {
  assert.equal(recentShopAskedUsualSize(['Anh hay mặc size gì ạ?', 'Dạ có màu đen ạ.']), true)
  assert.equal(recentShopAskedUsualSize(['Dạ có màu đen ạ.']), false)
  const ask = 'Áo có lót lông ấm ạ. Anh cho em biết chiều cao, cân nặng và anh hay mặc size gì nhé.'
  assert.equal(dropRepeatedUsualSizeQuestion(ask, 'áo có lót không'), 'Áo có lót lông ấm ạ.')
  assert.equal(dropRepeatedUsualSizeQuestion(ask, 'mình mặc size nào vừa'), ask)
  assert.equal(
    dropRepeatedUsualSizeQuestion('Mẫu này giá 1.270.000đ ạ. Chị hay mặc size gì ạ?', 'giá sao'),
    'Mẫu này giá 1.270.000đ ạ.'
  )
  assert.equal(dropRepeatedUsualSizeQuestion('Anh hay mặc size gì ạ?', 'alo'), 'Anh hay mặc size gì ạ?')
})

test('mã giảm giá không phải mã đơn', () => {
  for (const code of ['WELCOME188', 'VOUCHER50', 'FREESHIP99']) assert.equal(isSequentialShopOrderCode(code), false, code)
  for (const code of ['188COMVN01', 'GUDOVN263', 'DH9005']) assert.equal(isSequentialShopOrderCode(code), true, code)
  assert.equal(extractShippingLookupQuery('Mã giảm giá WELCOME188', { allowPhone: false }), null)
})

test('ảnh không có đơn khớp thì không nói hàng đang được gửi', () => {
  const reply = (ocrText: string, localShippingStatus: string | null = null) =>
    buildAfterSalesImageReply({
      kind: 'shipping_status_notice',
      caption: 'Chưa thấy shop phản hồi',
      ocrText,
      conversationContext: '',
      uiLocale: 'vi',
      localShippingStatus,
    })
  assert.doesNotMatch(reply('Giỏ hàng WELCOME188'), /đang được gửi|WELCOME188/)
  assert.doesNotMatch(reply('Mã đơn DH9005'), /đang được gửi/)
  assert.match(reply('Mã đơn DH9005'), /DH9005.*chưa tra được/)
  assert.match(reply('Mã đơn DH9005', 'packing'), /đang đóng hàng/)
  assert.match(reply('DH9005 hàng đang được giao'), /hàng đang được gửi/)
})

test('ảnh chat đặt hàng không tự ghi nhận size M', () => {
  for (const caption of ['', 'cho mình đổi size']) {
    const body = buildAfterSalesImageReply({
      kind: 'order_chat_screenshot',
      caption,
      ocrText: 'Mua ngay Tư vấn size XL',
      conversationContext: '',
      uiLocale: 'vi',
    })
    assert.doesNotMatch(body, /size M/)
  }
})

test('hỏi được kiểm tra khi nhận hàng là hỏi chính sách, không đòi mã đơn', () => {
  const ask = 'Hàng này có được kiểm tra trong lúc nhận hàng ko'
  assert.equal(inboundTextLooksLikeShopPolicyAsk(ask), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk(ask), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('kiểm tra giúp đơn DH9005 đã nhận hàng chưa'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('mình chưa nhận được hàng'), true)
})
