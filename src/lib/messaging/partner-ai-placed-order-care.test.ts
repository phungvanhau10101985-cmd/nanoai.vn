import assert from 'node:assert/strict'
import test from 'node:test'
import { classifyNotOrderAsk } from './partner-ai-order-ask-scope'
import {
  classifyPlacedOrderAsk,
  compareClaimWithOrder,
  customsReply,
  deliveryTrouble,
  deliveryTroubleLine,
  depositReply,
  inboundTextAsksCancelOrRefund,
  inboundTextGivesDeliveryContact,
  inboundTextGivesOrderIdentity,
  inboundTextSaysOutOfStockAfterOrder,
  mismatchReply,
  orderIssueFromPayload,
  orderNotFoundReply,
  outOfStockReply,
  placedOrderPromptNote,
  placedOrderStage,
  threadOrderIssue,
  policyLineForMixedAsk,
  sameAsOrderReply,
  shortOrderSize,
  sizeChangeReply,
  textLooksLikeTransferProof,
  wantedSizeFromText,
} from './partner-ai-placed-order-care'
import { shopMessageAskedForOrderLookupId } from './partner-ai-inbound'
import { formatShippingLookupCustomerReply, type PartnerShippingLookupHit } from './partner-shipping-lookup'

const DIAL = '0912345678'
const GUIDANCE = 'Được xem hàng trước khi nhận. Không vừa size thì hỗ trợ đổi size 1 lần.'
const ITEM = { product_name: 'Giày lười nam', selected_size: '37', selected_color_name: 'Như ảnh (3)', product_sku: 'T0001', quantity: 1 }
const HIT: PartnerShippingLookupHit = {
  query: 'DH9001',
  queryType: 'order_code',
  isLatestOrder: false,
  trackingNumber: 'H90000001',
  shippingProvider: 'EMS',
  orderCode: 'DH9001',
  status: 'processing',
  statusLabel: 'Đang xử lý',
  paymentStatusLabel: 'Đã đặt cọc',
  shippingMethod: '',
  items: [ITEM],
  emsStatus: '',
  emsEvents: [],
  createdAt: '2026-12-21T03:00:00Z',
  httpStatus: 200,
}
const SHIPPING = { ...HIT, status: 'shipping', statusLabel: 'Đang giao hàng' }
const event = (description: string, tracedAt = '2026-12-30T18:54:38') => ({ description, address: '', tracedAt })
const FAILED = event('EMH - Phát không thành công (Attempted / Unsuccessful delivery) (100000: Bưu cục mẫu)')

test('câu hỏi chính sách, câu nói về mẫu không bị coi là hỏi đơn', () => {
  for (const text of [
    'muốn đổi size có mất phí k',
    'muốn đổi size vẫn ok chứ',
    'Vậy với đơn này giao tới phường mẫu hồ chí minh tổng chi phí bn. Cọc bn',
    'làm sao xác nhận là đã cọc e ?',
    'Thôi hàng chưa nhận mà chuyển 30% đễ lừa mất tiền lắm ko chơi thế được đâu',
  ]) {
    assert.equal(classifyNotOrderAsk(text), 'policy', text)
  }
  for (const text of [
    'À quên bạn bảo chiều cao cân nặng đã gửi thì là size M',
    '2 mẫu áo trên hướng dẫn chọn size khác nhau. áo đen tôi đã mua là size L (trên áo ghi: 170/88A)',
    'bình thường tôi sẽ chọn L như áo đen đã mua',
    'Chị đã đặt hôm quá rồi nhưng sợ khg vừa laptop của chị',
  ]) {
    assert.equal(classifyNotOrderAsk(text), 'product', text)
  }
  for (const text of [
    'Đã mua và muốn đổi size',
    'muốn đổi size có mất phí k, đơn DH9001',
    'tôi đã nhận hàng và cần đổi size',
    'Tôi đã cọc 780k cho đơn hàng',
    'Mình đã đặt hàng và đặt cọc',
    'sao đến giờ chưa giao đơn hàng cho anh',
    'Tôi đặt 1 đôi giày từ 12/12 mà 11 ngày vẫn chưa nhận được hàng',
    'Shop kiểm tra giúp đơn hàng của mình có sự cố gì mà quá hạn giao hàng rồi mình vẫn chưa nhận được hàng vậy?',
    'áo mình đặt nhận rồi nhưng bị chật thì đổi size như thế nào',
  ]) {
    assert.equal(classifyNotOrderAsk(text), null, text)
  }
})

test('nhận ra khách xin sửa size và size muốn đổi', () => {
  for (const [text, wanted] of [
    ['Bên e đổi size dum chị di', null],
    ['Bên em xử lí  đổi size trước khi gởi về dum c', null],
    ['Hi vọng đổi size dum chị trước khi lên đơn', null],
    ['Không ý chị đặt rồi mà nhầm size giờ đổi qua dum chị size 39', '39'],
    ['Mình muốn đổi size XL lấy XXL thì đổi như nào ạ', 'XXL'],
    ['đổi sang size 29, mã đơn là DH9001', '29'],
    ['a đổi side 85', '85'],
    ['mình muốn đổi cái rộng hơn', null],
  ] as const) {
    assert.deepEqual(classifyPlacedOrderAsk(text), { kind: 'size_change', wanted }, text)
  }
  assert.deepEqual(classifyPlacedOrderAsk('Sửa đơn dum c với'), { kind: 'edit' })
  for (const text of [
    'Có hỗ trợ đổi size không ạ',
    'nếu đổi size khi nhận có được không nhỉ',
    'Mình cần đôi này cỡ 42',
    'Shop cho xin tt dài rộng chân để đi được đôi này size 35 và 36 nhé',
    '1m65, 70kg mặc sz gì',
  ]) {
    assert.equal(classifyPlacedOrderAsk(text), null, text)
  }
  assert.equal(wantedSizeFromText('39 nhé', { bare: true }), '39')
  assert.equal(wantedSizeFromText('39 nhé'), null)
  assert.equal(wantedSizeFromText('size 60kg'), null)
  assert.equal(shortOrderSize('30 【Vòng eo 2 feet 3 】'), '30')
  assert.equal(shortOrderSize('M (100 - 130 cân)'), 'M')
  assert.equal(shortOrderSize('Khóa vàng dây đen'), null)
})

test('trả lời sửa size theo bước của đơn, chỉ nói đã báo khi email đi', () => {
  const base = { orderCode: 'DH9001', items: [ITEM], wanted: '39', exchangeOnce: true, dial: DIAL }
  const before = sizeChangeReply({ ...base, stage: 'processing', notified: true })
  assert.match(before, /DH9001.*từ size 37 sang size 39.*báo nhân viên.*còn kịp đổi trước khi gửi/)
  assert.match(sizeChangeReply({ ...base, stage: 'shipping', notified: true }), /đã gửi đi rồi/)
  assert.match(sizeChangeReply({ ...base, stage: 'received', notified: true }), /đổi size 1 lần.*hướng dẫn chị gửi đổi/)
  const failed = sizeChangeReply({ ...base, stage: 'processing', notified: false })
  assert.doesNotMatch(failed, /báo nhân viên/)
  assert.match(failed, /0912345678.*DH9001/)
  assert.match(sizeChangeReply({ ...base, stage: 'processing', notified: true, repeated: true }), /báo nhân viên shop rồi/)
})

test('khách nói khác hệ thống: nói rõ đang lệch, không nhận ghi nhầm', () => {
  const claim = (text: string) => {
    const ask = classifyPlacedOrderAsk(text)
    assert.equal(ask?.kind, 'claim', text)
    return ask as Extract<typeof ask, { kind: 'claim' }>
  }
  assert.deepEqual(compareClaimWithOrder(claim('Ko c đặt size 39 màu nâu'), [ITEM]), { size: 'differs', color: null })
  assert.deepEqual(compareClaimWithOrder(claim('Ko phải size 37'), [ITEM]), { size: 'differs', color: null })
  assert.equal(compareClaimWithOrder(claim('Size 38 mà'), [ITEM]).size, 'differs')
  assert.equal(compareClaimWithOrder(claim('NÂU SIZE 39'), [ITEM]).size, 'differs')
  const purple = { ...ITEM, selected_size: '20inch', selected_color_name: 'tím lấp lánh' }
  assert.equal(compareClaimWithOrder(claim('Mình có gửi email để chú ý shop là Màu tím lấp lánh'), [purple]).color, 'same')
  assert.equal(compareClaimWithOrder(claim('chị đặt màu đen mà'), [purple]).color, 'differs')
  assert.match(sameAsOrderReply('DH9001', [purple]), /màu tím lấp lánh, đúng như chị nhắn/)
  const reply = mismatchReply({ orderCode: 'DH9001', items: [ITEM], said: 'size 38', notified: true, dial: DIAL })
  assert.match(reply, /đang ghi size 37.*khác với chị nói là size 38.*đã báo nhân viên/)
  assert.doesNotMatch(reply, /nhầm/)
  for (const text of ['do cái tên sản phầm lúc nào cũng có vàng lấp lánh nên dễ nhầm', 'còn size 39 không', 'mẫu này có màu nâu không', 'mình cao 1m60 mặc size M được không']) {
    assert.equal(classifyPlacedOrderAsk(text), null, text)
  }
})

test('bưu tá giao hụt: nói ngày giờ, xin số và giờ nhận, không «yên tâm chờ»', () => {
  const trouble = deliveryTrouble({ ...SHIPPING, emsEvents: [FAILED] })
  assert.deepEqual(trouble, { kind: 'delivery_failed', when: '18:54 ngày 30/12' })
  const line = deliveryTroubleLine(trouble!, 'DH9001', { notified: true, dial: DIAL })
  const reply = formatShippingLookupCustomerReply({ ...SHIPPING, emsEvents: [FAILED] }, 'vi', line)
  assert.match(reply, /18:54 ngày 30\/12.*số điện thoại đang dùng và giờ/)
  assert.doesNotMatch(reply, /yên tâm/)
  /** Khách trả lời số thì không bị đem đi tra đơn. */
  assert.equal(shopMessageAskedForOrderLookupId(line), false)
  assert.equal(deliveryTrouble({ ...SHIPPING, emsEvents: [event('Chuyển hoàn (Return)'), FAILED] })?.kind, 'returning')
  assert.equal(deliveryTrouble({ ...SHIPPING, emsEvents: [event('EDG - Đã giao bưu tá phát'), FAILED] }), null)
  assert.equal(deliveryTrouble({ ...SHIPPING, emsStatus: 'Chưa phát được. Người nhận không có nhà' })?.kind, 'delivery_failed')
  assert.equal(deliveryTrouble({ ...SHIPPING, status: 'delivered', statusLabel: 'Đã nhận hàng', emsEvents: [FAILED] }), null)
  assert.equal(inboundTextGivesDeliveryContact('0900000001 sau 5h chiều nhé'), true)
  assert.equal(inboundTextGivesDeliveryContact('cảm ơn shop'), false)
})

test('đơn chờ cọc: chỉ chỗ quét QR, đã chuyển thì xin ảnh', () => {
  const wait = { orderCode: 'DH9001', items: [ITEM], depositAmount: 437400, dial: DIAL }
  const guide = depositReply({ ...wait, paid: false, notified: false })
  assert.match(guide, /437\.400đ/)
  assert.match(guide, /Đơn hàng.*Thanh toán đặt cọc.*QR/)
  assert.doesNotMatch(guide, /báo nhân viên shop kiểm tra/)
  assert.match(depositReply({ ...wait, paid: true, notified: true }), /vẫn đang chờ cọc.*đã báo nhân viên.*ảnh chuyển khoản/)
  const again = { ...wait, paid: true, notified: true, repeated: true }
  assert.match(depositReply(again), /gửi giúp em ảnh chuyển khoản/)
  assert.doesNotMatch(depositReply({ ...again, proofSent: true }), /gửi giúp em ảnh/)
  assert.equal(placedOrderStage({ ...HIT, status: 'waiting_deposit', statusLabel: 'Chờ đặt cọc' }), 'waiting_deposit')
  for (const text of ['Lúc ck mình ko note mã đơn hàng', 'Đã cọc nhé', 'Mình vừa cọc đơn hàng áo nhưng quên ghi mã', 'Mình có đặt cọc rồi ạ']) {
    assert.equal(classifyPlacedOrderAsk(text)?.kind, 'paid', text)
  }
  for (const text of ['cho nên chị muốn xem hàng mới thanh toán', 'Mặc vừa mới nhận và thanh toán đúng ko shop ?', 'chưa cọc']) {
    assert.notEqual(classifyPlacedOrderAsk(text)?.kind, 'paid', text)
  }
  assert.equal(textLooksLikeTransferProof('Giao dịch thành công\n190.000 VND'), true)
  assert.equal(textLooksLikeTransferProof('Size L 100% cotton'), false)
})

test('không thấy đơn: xin tên, ngày đặt; vẫn nhận số điện thoại khác', () => {
  const reply = orderNotFoundReply({ code: 'DH9009', byPhone: false, notified: true, dial: DIAL })
  assert.match(reply, /chưa tìm thấy đơn DH9009.*tên người nhận và ngày đặt/)
  assert.equal(shopMessageAskedForOrderLookupId(reply), true)
  assert.doesNotMatch(orderNotFoundReply({ code: null, byPhone: true, notified: false, dial: DIAL }), /đã báo/)
  for (const text of ['Nguyễn Thị Mẫu', 'tên Mẫu, đặt hôm 20/12', 'chị đặt tuần trước']) assert.equal(inboundTextGivesOrderIdentity(text), true, text)
  for (const text of ['mẫu này giá bao nhiêu', 'cảm ơn shop']) assert.equal(inboundTextGivesOrderIdentity(text), false, text)
})

test('shop báo hết hàng sau khi đặt: mời Zalo, không nói gì về hoàn cọc', () => {
  for (const text of [
    'mình cọc mẫu này rồi nhưng được gọi điện báo hết hàng đề nghị đổi sang mẫu khác hoặc hoàn tiền nên mình mới đổi sang mẫu trên',
    'Mình có đặt đơn này nhưng thấy báo ko có hàng mà chưa thấy nhắn tin lại vào zalo để chọn mẫu khác',
    'Shop có quyền báo hết sz thì KH cug có thể báo huỷ ma',
    'Tại sao hàng về mới báo k có sz đề KH còn chủ động chứ',
  ]) {
    assert.equal(inboundTextSaysOutOfStockAfterOrder(text), true, text)
  }
  for (const text of ['mẫu này hết hàng chưa shop', 'hết size L rồi à', 'khi nào có hàng báo mình nhé']) {
    assert.equal(inboundTextSaysOutOfStockAfterOrder(text), false, text)
  }
  assert.doesNotMatch(outOfStockReply(DIAL, null), /cọc|hoàn/)
})

test('hỏi cửa khẩu: nói bước này bắt buộc, kèm ngày dự kiến', () => {
  for (const text of ['sao đơn hàng của mình làm thủ tục ở cửa khẩu tuần rồi mà chưa thông quan vậy?', 'hiện đơn hàng đang thấy làm thông quan từ hôm 11/12']) {
    assert.equal(classifyPlacedOrderAsk(text)?.kind, 'customs', text)
  }
  assert.match(customsReply({ ...HIT, currentStepKey: 'at_customs' }, 'Khoảng 28/12–5/1 ạ.'), /Trung Quốc.*cửa khẩu.*DH9001 đang ở bước này\.\nKhoảng 28\/12/)
})

test('một tin hỏi đơn kèm hỏi đổi size: trả lời thêm chính sách shop có ghi', () => {
  const text = 'Shop kiểm tra mình hoàn thành đơn chưa nhỉ, nếu đổi size khi nhận có được không nhỉ'
  assert.match(policyLineForMixedAsk(text, GUIDANCE) ?? '', /đổi size 1 lần/)
  assert.equal(policyLineForMixedAsk(text, ''), null)
  assert.equal(policyLineForMixedAsk('đơn DH9001 tới đâu rồi', GUIDANCE), null)
  assert.equal(inboundTextAsksCancelOrRefund('nếu như không giao hàng được thì hủy đơn trả lại tiền cọc cho mình'), true)
  assert.equal(inboundTextAsksCancelOrRefund('đơn tới đâu rồi'), false)
})

test('ghi chú cho AI đọc đúng đơn, không hứa thay shop', () => {
  assert.equal(placedOrderPromptNote(null, null), '')
  const order = { order_code: 'DH9001', status_label: 'Đang xử lý', items: [ITEM] }
  assert.match(placedOrderPromptNote(order, null), /DH9001.*size 37[\s\S]*Cấm nói em ghi nhầm[\s\S]*Chưa báo nhân viên/)
  const issue = orderIssueFromPayload({ order_issue: { kind: 'size_change', order_code: 'DH9001', wanted: '39', notified: true } })
  assert.match(placedOrderPromptNote(order, issue), /đã báo nhân viên shop/)
  assert.equal(orderIssueFromPayload({ order_issue: { kind: 'x' } }), null)
  const deposit = { order_issue: { kind: 'deposit', order_code: 'DH9001', awaiting: 'proof', notified: false } }
  const told = { order_issue: { kind: 'mismatch', order_code: 'DH9001', wanted: '39', color: 'nâu', notified: true } }
  assert.equal(threadOrderIssue([null, told, {}, deposit], 'DH9001')?.color, 'nâu')
  assert.equal(threadOrderIssue([told], 'DH9002'), null)
  const missing = threadOrderIssue([{ order_issue: { kind: 'not_found', order_code: '', notified: true } }], null)
  assert.match(placedOrderPromptNote(null, missing), /chưa tìm thấy đơn, em đã báo nhân viên/)
})
