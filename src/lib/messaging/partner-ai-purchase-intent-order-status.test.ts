import assert from 'node:assert/strict'
import test from 'node:test'
import {
  customerRequiresCombinationLock,
  inboundTextLooksLikeAfterSalesNotCheckout,
  inboundTextLooksLikeDepositPolicyAsk,
  inboundTextLooksLikeLeadTimePolicyAsk,
  inboundTextLooksLikeOrderStatusAsk,
  inboundTextLooksLikePolicyRefundOrCancelAsk,
  inboundTextLooksLikePurchasePickListIntent,
  inboundTextLooksLikeShopPolicyAsk,
  inboundTextLooksLikeSizeExchangePolicyAsk,
  inboundTextRefersToCurrentPageProduct,
  inventoryTextHasCombinationLock,
  sanitizePolicyReplyFacts,
} from './partner-ai-purchase-intent'

test('refund/cancel policy is not order-status lookup', () => {
  const refund = 'Đặt cọc rồi khi nhận hàng ko ưng mà hủy có đc hoàn lại tiền ko'
  assert.equal(inboundTextLooksLikePolicyRefundOrCancelAsk(refund), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk(refund), false)
  assert.equal(inboundTextLooksLikeAfterSalesNotCheckout(refund), true)
  assert.equal(inboundTextLooksLikePurchasePickListIntent(refund), false)
})

test('return-goods phrase is policy, order-check phrase is not', () => {
  assert.equal(inboundTextLooksLikePolicyRefundOrCancelAsk('shop ơi cho em trả hàng'), true)
  assert.equal(inboundTextLooksLikePolicyRefundOrCancelAsk('em muon tra hang'), true)
  assert.equal(inboundTextLooksLikePolicyRefundOrCancelAsk('Kiểm tra hàng giúp em'), false)
  assert.equal(inboundTextLooksLikePolicyRefundOrCancelAsk('kiem tra hang dum anh'), false)
})

test('order tracking phrases still open shipping lookup', () => {
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Đơn DH393 gửi chưa shop'), true)
  assert.equal(
    inboundTextLooksLikeOrderStatusAsk(
      'Kiểm tra hộ mình sdt của mình là 0369597965 kiểm tra đơn của mình gưit đến đâu rồi'
    ),
    true
  )
  assert.equal(inboundTextLooksLikeOrderStatusAsk('DH493'), true)
})

test('purchase pick list unchanged', () => {
  assert.equal(inboundTextLooksLikePurchasePickListIntent('cho mình đặt hàng'), true)
  assert.equal(inboundTextLooksLikePurchasePickListIntent('Đơn DH393 gửi chưa shop'), false)
})

test('deposit / lead-time policy is not order-status lookup', () => {
  assert.equal(inboundTextLooksLikeDepositPolicyAsk('Mua phải cọc tiền à?'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Mua phải cọc tiền à?'), false)
  assert.equal(inboundTextLooksLikeShopPolicyAsk('đang hỏi là có phải đặt cọc trước không'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('đang hỏi là có phải đặt cọc trước không'), false)
  assert.equal(
    inboundTextLooksLikeLeadTimePolicyAsk('Nếu như theo shop gửi cỡ bao lâu e mới nhận đc hàng'),
    true
  )
  assert.equal(
    inboundTextLooksLikeOrderStatusAsk('Nếu như theo shop gửi cỡ bao lâu e mới nhận đc hàng'),
    false
  )
  assert.equal(inboundTextLooksLikeLeadTimePolicyAsk('Đơn DH356 khi nào nhận được ạ'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Đơn DH356 khi nào nhận được ạ'), true)
  assert.equal(inboundTextLooksLikeDepositPolicyAsk('em đã cọc rồi shop xác nhận giúp'), false)
})

test('a phone left while buying is not an order lookup', () => {
  assert.equal(inboundTextLooksLikeOrderStatusAsk('SĐT 0912345678'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Kiểm tra đơn sdt 0912345678'), true)
})

test('policy replies drop order codes the customer did not give', () => {
  const invented = sanitizePolicyReplyFacts(
    'Đơn DH317 đã chốt size M và hết size L. Em ghi nhận đổi size.',
    'muốn đổi size L'
  )
  assert.doesNotMatch(invented, /DH317/)
  assert.doesNotMatch(invented, /ghi nhận đổi size/)
  const real = sanitizePolicyReplyFacts('Đơn DH1320 đang giao.', 'mã đơn DH1320')
  assert.match(real, /DH1320/)
})

test('combination-lock request is a required attribute', () => {
  assert.equal(customerRequiresCombinationLock('có mẫu khóa số không'), true)
  assert.equal(inventoryTextHasCombinationLock('Túi da bò'), false)
  assert.equal(inventoryTextHasCombinationLock('Túi khóa số da bò'), true)
})

test('pre-purchase size-exchange questions route to shop policy, not order lookup', () => {
  for (const q of [
    'Có hỗ trợ đổi size không ạ',
    'Khi không vừa có đc đổi size ko shop',
    'Chính sách đổi size bên shop thế nào ạ',
  ]) {
    assert.equal(inboundTextLooksLikeSizeExchangePolicyAsk(q), true)
    assert.equal(inboundTextLooksLikeShopPolicyAsk(q), true)
    assert.equal(inboundTextLooksLikeOrderStatusAsk(q), false)
  }
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Tôi muốn đổi size áo đã mua'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Đơn DH356 muốn đổi size sang XL'), true)
})

test('sending a product photo/sample ("đã gửi mẫu/ảnh") is not an order lookup', () => {
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Tôi đã gửi mẫu r'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Em đã gửi ảnh rồi shop xem giúp'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Em đã gửi tiền cọc rồi'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Đơn của em đã gửi chưa'), true)
})

test('bare SaaS/shop order codes trigger shipping lookup while product SKUs do not', () => {
  assert.equal(inboundTextLooksLikeOrderStatusAsk('GUDOVN263'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('SEVQR GUDOVN263'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('188COMVN01'), true)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('H9441'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('B0857'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Cx3237'), false)
})

test('purchase pick list does not hijack price questions, gift/child context, or stuck-UI messages', () => {
  assert.equal(
    inboundTextLooksLikePurchasePickListIntent('Vậy mình lấy size 42 nhé. Giá sản phẩm ntn bạn ?'),
    false
  )
  assert.equal(
    inboundTextLooksLikePurchasePickListIntent('Shop ơi, mình mua cho con học cấp 3'),
    false
  )
  assert.equal(
    inboundTextLooksLikePurchasePickListIntent('Tôi muốn mua sp này sezi XL mà ko thao tác được'),
    false
  )
  assert.equal(
    inboundTextLooksLikePurchasePickListIntent(
      'Tôi cần side S. Nếu còn thì gửi ngay tôi 1 cái trả tiền trước khi mua cả 5 cái để kiểm tra cho chuẩn.'
    ),
    false
  )
  assert.equal(
    inboundTextLooksLikePurchasePickListIntent(
      'Gửi tên và mã sản phẩm bằng cách bấm ở đâu? Nhớ bán cho mình 1 đôi nhé'
    ),
    false
  )
  assert.equal(inboundTextLooksLikePurchasePickListIntent('mình lấy 2 cái size M'), true)
  assert.equal(inboundTextLooksLikePurchasePickListIntent('chốt 1 bộ màu đen'), true)
  assert.equal(inboundTextLooksLikePurchasePickListIntent('mình đặt mẫu này'), true)
  assert.equal(inboundTextLooksLikePurchasePickListIntent('cho mình lấy size 42 nhé'), true)
})

test('deictic product-page references attach page context while new searches and order queries do not', () => {
  assert.equal(inboundTextRefersToCurrentPageProduct('Cho em hỏi dày này chất liệu gì ạ'), true)
  assert.equal(
    inboundTextRefersToCurrentPageProduct('túi này rộng bao nhiêu có để được laptop 14 inhk không'),
    true
  )
  assert.equal(inboundTextRefersToCurrentPageProduct('1m67, 65 kg, Mẫu này chọn size'), true)
  assert.equal(inboundTextRefersToCurrentPageProduct('sản phẩm này có sẵn ko ạ'), true)
  assert.equal(inboundTextRefersToCurrentPageProduct('có túi nữ không'), false)
  assert.equal(inboundTextRefersToCurrentPageProduct('có mẫu khác tương tự mẫu này không'), false)
  assert.equal(inboundTextRefersToCurrentPageProduct('kiểm tra đơn hàng của mình'), false)
})

test('Vietnamese size/deposit/height replies are not mistaken for order-status lookups', () => {
  assert.equal(inboundTextLooksLikeOrderStatusAsk('size 40'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Tôi cọc 140'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('Thư gửi yc tôi cọc 400'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('cao 175'), false)
  assert.equal(inboundTextLooksLikeOrderStatusAsk('nặng 65'), false)
})

test('sanitizePolicyReplyFacts preserves currency dots, domains, and paragraph breaks', () => {
  const input =
    'Shop 188.COM.VN nhận cọc tối thiểu 100.000đ; đơn từ 3.000.000đ trở lên cọc 30%.\n\nTrên Gudo.vn cũng áp dụng tương tự.'
  const out = sanitizePolicyReplyFacts(input, 'có phải cọc không')
  assert.equal(out, input)
  assert.doesNotMatch(out, /100\. 000|3\. 000|188\. COM|Gudo\. vn/)
})

test('describing bag/clothing usage purpose is not a purchase pick list command', () => {
  assert.equal(
    inboundTextLooksLikePurchasePickListIntent(
      'chị mua túi này để đi tiệc, đi chơi, size nhỏ khoảng 20 đựng điện thoại và một số đồ nhỏ'
    ),
    false
  )
  assert.equal(inboundTextLooksLikeLeadTimePolicyAsk('Hcm bao lâu có hàng shop, ngày 21 được không ạ'), true)
  assert.equal(inboundTextLooksLikeLeadTimePolicyAsk('Hàng có thể về trước noel không'), true)
  assert.equal(inboundTextLooksLikeLeadTimePolicyAsk('size 38 có hàng k'), false)
})
