import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildShopOwnerAnswer,
  classifyShopOwnerAnswer,
  shopAnswerRulesPromptNote,
  shopLeadDaysFromGuidance,
  withShopLeadDays,
} from './partner-ai-shop-answer-rules'
import {
  activeOrderTiming,
  formatOrderTimingLine,
  formatOrderWaitReply,
  inboundTextAsksHowLongForPlacedOrder,
} from './partner-order-lateness'
import { formatShippingLookupCustomerReply, type PartnerShippingLookupHit } from './partner-shipping-lookup'

const GUIDANCE =
  'Khách được xem hàng trước khi nhận và thanh toán phần còn lại khi nhận hàng (COD). Mọi đơn đều đặt cọc: đơn dưới 1.400.000đ chuyển trước 20%; đơn từ 1.400.000đ trở lên chuyển trước 30%. Hàng thường về tay trong 6–12 ngày, trừ trường hợp bất thường. Cần hỗ trợ, liên hệ Zalo hoặc gọi trong giờ hành chính số 0912 345 678.'

test('khách không đặt được trên web hoặc kẹt email', () => {
  for (const text of [
    'Mình đặt mầu kaki sao ko đặt đc nhỉ',
    'Sao minh vào đặt mua hàng k dc',
    'chị bấm ko được',
    'Đặt mua hàng ko được',
    'Muốn mua,mà đặt Hoài đó đc đầu,toàn bắt nhập email kí ah,mệt quá',
    'Ko có gmail mà muốn mua thì sao đây s',
    'Ấn vào mua nhưng email của mình ko nhận tn dc vì máy hết dung lượng . Mua kiểu nàycphucws tạp quá',
    'Bấm mua rồi. Đặt địa chỉ rồi  chưa thấy báo lại đã mua hàng',
    'mình ấn rồi k biết đã đk chưa shop kt giúp mình với',
  ]) {
    assert.equal(classifyShopOwnerAnswer(text), 'checkout_stuck', text)
  }
  const answer = buildShopOwnerAnswer({ text: 'chị bấm ko được', guidance: GUIDANCE })
  assert.match(answer?.body ?? '', /Zalo hoặc gọi shop số 0912345678/)
  assert.doesNotMatch(answer?.body ?? '', /Mua ngay|địa chỉ/)
  assert.equal(answer?.zaloHref, 'https://zalo.me/84912345678')
})

test('câu thường không bị coi là kẹt đặt hàng', () => {
  for (const text of [
    'mua rồi mặc không được thì đổi được không',
    'mua 1 đôi được không',
    'đặt hàng ko được xem hàng à',
    'mình đặt 10 ngày chưa gửi hàng cho mình ah',
    'Đặt cọc bao nhiêu vậy? Mình ở Hải phòng thì bao giờ có hàng?',
    'Phai cọc tiền á',
    'size xl màu xanh rêu',
    'Giờ đặt ở hcm khi nào có hàng',
    'Mình muốn đổi size M dc ko',
    'em có size 40 không',
  ]) {
    assert.equal(classifyShopOwnerAnswer(text), null, text)
  }
})

test('hỏi có cần email không', () => {
  assert.equal(classifyShopOwnerAnswer('đặt hàng có cần email không'), 'email_required')
  assert.match(
    buildShopOwnerAnswer({ text: 'đặt hàng có cần email không', guidance: GUIDANCE })?.body ?? '',
    /cần đăng nhập bằng email/
  )
  assert.equal(
    buildShopOwnerAnswer({ text: 'đặt hàng có cần email không', guidance: GUIDANCE, loginRequired: false }),
    null
  )
})

test('xin ảnh thật thì mời Zalo, không hứa gửi ảnh trong chat', () => {
  for (const text of [
    'Gửi minh xem ảnh thực tế được không',
    'Bạn gửi minh xin ảnh thực tế y mẫu ban đầu được không',
    'Mình có shopee hay ảnh thực tế cho mình xin với',
    'Mình có ảnh chụp thật không gửi chị xem ảnh áo thật',
    'em có ảnh thật ko',
  ]) {
    assert.equal(classifyShopOwnerAnswer(text), 'real_photo', text)
  }
  const body = buildShopOwnerAnswer({ text: 'em có ảnh thật ko', guidance: GUIDANCE })?.body ?? ''
  assert.match(body, /ảnh sản phẩm/)
  assert.doesNotMatch(body, /đính kèm|chụp thực tế/)
  assert.equal(classifyShopOwnerAnswer('có ảnh thật không, size M giá bao nhiêu'), null)
  assert.equal(classifyShopOwnerAnswer('hàng có giống ảnh thật không'), null)
})

test('hỏi nguồn hàng thì nói thẳng hàng đặt từ Trung Quốc', () => {
  for (const text of [
    'Hàng od ha shop',
    'hàng order à',
    'shop bên trung quốc à',
    'Hàng này mình sang Quảng châu lấy về. Xong mới giao cho khách ah?',
    'xuất xứ ở đâu vậy shop',
  ]) {
    assert.equal(classifyShopOwnerAnswer(text), 'origin', text)
  }
  assert.equal(
    buildShopOwnerAnswer({ text: 'hàng order à', guidance: GUIDANCE })?.body,
    'Dạ mẫu này bên em nhận đặt, hàng gửi từ kho ở Trung Quốc về, 6–12 ngày tới tay, được xem hàng trước khi nhận ạ.'
  )
  assert.equal(classifyShopOwnerAnswer('họa tiết kiểu trung quốc đẹp nhỉ'), null)
  assert.equal(classifyShopOwnerAnswer('Thành phần vải thực tế. Độ dày và xuất xứ.'), null)
})

test('shop không ghi Zalo hay thời gian giao thì giữ luồng cũ', () => {
  for (const text of ['chị bấm ko được', 'em có ảnh thật ko', 'hàng order à']) {
    assert.equal(buildShopOwnerAnswer({ text, guidance: '' }), null)
  }
  assert.equal(shopLeadDaysFromGuidance(''), null)
  assert.equal(withShopLeadDays('khoảng 8–12 ngày', null), 'khoảng 8–12 ngày')
  assert.equal(withShopLeadDays('khoảng 8–12 ngày', shopLeadDaysFromGuidance(GUIDANCE)), 'khoảng 6–12 ngày')
})

test('ghi chú prompt: cọc đúng bậc, ship code là COD, không nói khỏi cần email', () => {
  const note = (text: string, priceHint = '1.070.000đ') =>
    shopAnswerRulesPromptNote({ text, guidance: GUIDANCE, loginRequired: true, asksRealPhoto: false, priceHint })
  assert.match(note('cọc bao nhiêu'), /cọc 20% là 214\.000đ/)
  assert.match(note('cọc bao nhiêu', '1.400.000đ'), /cọc 30% là 420\.000đ/)
  assert.doesNotMatch(note('cọc bao nhiêu', '500.000đ - 900.000đ'), /cọc \d+% là/)
  assert.match(note('Ship code không shop'), /Shop có COD/)
  assert.match(note('không cần gmail à'), /Cấm nói không cần email/)
  assert.equal(note('màu gì đẹp', ''), '')
  assert.equal(note('Mình quan tâm mẫu này "B8116", shop tư vấn cho mình nhé.'), '')
})

const HIT: PartnerShippingLookupHit = {
  query: 'DH9005',
  queryType: 'order_code',
  isLatestOrder: false,
  trackingNumber: '',
  shippingProvider: '',
  orderCode: 'DH9005',
  status: 'processing',
  statusLabel: 'Đang xử lý',
  paymentStatusLabel: 'Đã đặt cọc',
  shippingMethod: '',
  items: [],
  emsStatus: '',
  emsEvents: [],
  createdAt: '2026-12-15T18:30:00+00:00',
  httpStatus: 200,
}
const LEAD = { min: 6, max: 12 }

test('đơn quá 12 ngày làm việc: xin lỗi, chỉ nói đã báo nhân viên khi mail gửi được', () => {
  const timing = activeOrderTiming(HIT, LEAD, Date.parse('2026-12-31T03:00:00Z'))
  assert.equal(timing?.orderedLabel, '16/12')
  assert.equal(timing?.late, true)
  assert.match(formatOrderTimingLine(timing!, { shopNotified: true }), /xin lỗi.*đã báo nhân viên/)
  const failed = formatOrderTimingLine(timing!, { shopNotified: false, zaloDial: '0912345678' })
  assert.doesNotMatch(failed, /đã báo/)
  assert.match(failed, /0912345678/)
})

test('ngày làm việc: bỏ chủ nhật và ngày lễ cố định, đơn 16/12 tới 31/12 mới quá hạn', () => {
  const late = (iso: string) => activeOrderTiming(HIT, LEAD, Date.parse(iso))?.late
  assert.equal(late('2026-12-29T03:00:00Z'), false)
  assert.equal(late('2026-12-30T03:00:00Z'), false)
  assert.equal(late('2026-12-31T03:00:00Z'), true)
  /** Đặt 28/12, nghỉ 1/1 và chủ nhật 3/1, 10/1. */
  assert.equal(activeOrderTiming({ ...HIT, createdAt: '2026-12-28T03:00:00Z' }, LEAD, Date.parse('2026-12-29T03:00:00Z'))?.windowLabel, '5/1–12/1')
})

test('đơn chưa quá hạn: tính khoảng nhận hàng từ ngày đặt', () => {
  const now = Date.parse('2026-12-28T03:00:00Z')
  const timing = activeOrderTiming({ ...HIT, createdAt: '2026-12-21T13:21:00Z' }, LEAD, now)
  assert.equal(timing?.late, false)
  const line = formatOrderTimingLine(timing!)
  assert.match(line, /ngày 21\/12.*6–12 ngày làm việc.*28\/12–5\/1/)
  const reply = formatShippingLookupCustomerReply(HIT, 'vi', line)
  assert.match(reply, /28\/12–5\/1/)
  assert.doesNotMatch(reply, /8–12/)
  assert.match(formatOrderWaitReply(HIT, line), /^Dạ đơn DH9005 hiện ở bước «Đang xử lý» ạ\./)
})

test('đơn đã nhận, đã hủy, chưa cọc hoặc không có ngày đặt thì không tính trễ', () => {
  const now = Date.parse('2027-01-20T03:00:00Z')
  for (const patch of [
    { statusLabel: 'Đã nhận hàng' },
    { status: 'delivered', statusLabel: 'Đã giao' },
    { status: 'completed', statusLabel: 'Hoàn thành' },
    { statusLabel: 'Đã hủy' },
    { statusLabel: 'Chờ đặt cọc' },
    { createdAt: '' },
  ]) {
    assert.equal(activeOrderTiming({ ...HIT, ...patch }, LEAD, now), null, JSON.stringify(patch))
  }
  assert.equal(activeOrderTiming(HIT, null, now), null)
})

test('hỏi còn bao lâu trên đơn đã đặt', () => {
  for (const text of [
    'Còn phải chờ lâu ko',
    'sao lâu quá ta',
    'khoảng bao lâu nữa thì hàng mới đến?',
    'Mình muốn hỏi thời gian dự kiến nhận được hàng?',
    'Tính từ ngày đặt đơn, hôm nay là ngày thứ mấy rồi bạn nhỉ',
  ]) {
    assert.equal(inboundTextAsksHowLongForPlacedOrder(text), true, text)
  }
  for (const text of ['mẫu này bao giờ có hàng', 'Giờ đặt ở hcm khi nào có hàng', 'Mình muốn đổi size M dc ko']) {
    assert.equal(inboundTextAsksHowLongForPlacedOrder(text), false, text)
  }
})
