import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildOrderRequestWithoutProductReply,
  finalizeOrderRequestReply,
  inboundTextAsksShopToOrder,
  inboundTextLooksLikeDeliveryAddress,
  missingOrderPhonePromptNote,
  orderRequestContext,
  orderRequestPromptNote,
  planOrderRequest,
} from '@/lib/messaging/partner-ai-order-request'

const PHONE = '0900000001'
const NOW = Date.parse('2026-12-28T10:00:00Z')
const GUIDANCE = 'Giảm giá trên web chỉ áp dụng khi khách tự đặt hàng trên web.'
const line = (body: string, raw_payload: unknown = null, direction = 'inbound', minutesAgo = 5) => ({
  direction,
  body,
  raw_payload,
  created_at: new Date(NOW - minutesAgo * 60_000).toISOString(),
})
const plan = (text: string, prior: ReturnType<typeof line>[] = []) =>
  planOrderRequest({ text, prior, shopDial: '0911111111', now: NOW })

test('nhận ra địa chỉ nhận hàng khách hay gửi', () => {
  for (const text of [
    `Toà Nhà S3, Khu Đô Thị Mẫu - xã Xuân Quan, huyện Văn Giang, tỉnh Hưng Yên. ĐT: ${PHONE}`,
    `số nhà 1 dường 4 khu dân cư Mẫu hoa mai thủ đức tphcm ${PHONE} nhé cao 1/55 nặng 55 kg lấy sai L`,
    `12/3 hoa mai f7 đà lạt ${PHONE}`,
    `Chọn màu be, gửi về chị A ${PHONE} chung cư Mẫu Dĩ an Bình Dương`,
    'Chung cư mẫu plaza, đường trương văn bang, phường tam thắng, hồ chí minh',
    'so nha 5 duong le loi phuong 3 quan 1 tphcm',
  ]) assert.equal(inboundTextLooksLikeDeliveryAddress(text), true, text)
})

test('không nhầm câu hỏi hay size, quần, số cân thành địa chỉ', () => {
  for (const text of [
    'Cho chị quần size 38 màu đen',
    'tôi ở Phú Thọ địa chỉ của shop ở HN để tôi đến mua',
    'Shop có địa chỉ HN không shop',
    'A thấy shop ở sơn tây hà nội , cho a địa chỉ anh qua mua thử trực tiếp luôn',
    'Ship về Hà Nội mất mấy ngày',
    'cao 1m72 nặng 76kg mặc size nào',
  ]) assert.equal(inboundTextLooksLikeDeliveryAddress(text), false, text)
})

test('khách chốt mua kèm số, địa chỉ thì ghi lại', () => {
  assert.deepEqual(plan(`12/3 hoa mai f7 đà lạt ${PHONE}`), { phones: [PHONE], hasAddress: true })
  assert.deepEqual(plan(`Chị muốn mua bạn liên hệ ĐT ${PHONE} nhé`), { phones: [PHONE], hasAddress: false })
  assert.deepEqual(plan(PHONE, [line('Mình đặt mầu kaki sao ko đặt đc nhỉ')]), { phones: [PHONE], hasAddress: false })
})

test('số và địa chỉ gửi ở hai tin khác nhau', () => {
  assert.deepEqual(plan('so nha 5 duong le loi phuong 3 quan 1 tphcm', [line(`lấy cho chị cái này ${PHONE}`)]), {
    phones: [PHONE],
    hasAddress: true,
  })
})

test('chỉ để số xin tư vấn, số của shop, số tra đơn cũ thì giữ luồng cũ', () => {
  assert.equal(plan(PHONE, [line('Kết bạn zalo')]), null)
  assert.equal(plan('mình gọi 0911111111 để mua mà thuê bao'), null)
  assert.equal(plan('Đặt cho chị nhé', [line(PHONE, { partner_ai_route_intent: 'policy_or_order_support' })]), null)
  assert.equal(plan('Đặt cho chị nhé', [line(`mua, số ${PHONE}`, null, 'inbound', 60 * 30)]), null)
})

test('đã báo rồi thì tin sau không báo lại, trừ khi khách gửi thêm số, địa chỉ', () => {
  const done = line(`Chị mua, ${PHONE}`, { order_request: { phones: [PHONE], has_address: false, emailed: true } })
  assert.equal(plan('Chị lấy size L nhé', [done]), null)
  assert.equal(plan('số nhà 5 đường Lê Lợi, phường 3, quận 1', [done])?.hasAddress, true)
})

const saved = { order_request: { phones: [PHONE], has_address: true, emailed: true } }

test('câu trả lời: nhắc lại, báo nhân viên gọi, nói rõ đơn chưa tạo', () => {
  const context = orderRequestContext(saved, [], NOW)
  const out = finalizeOrderRequestReply({
    message: `Em ghi mẫu B4392 màu xanh, size L, giao Thủ Đức, số ${PHONE} cho chị ạ. Em đã lên đơn cho chị. Chị bấm “Mua ngay” trên thẻ nhé.`,
    context,
    guidance: GUIDANCE,
    shopDial: '0911111111',
  })
  assert.match(out, /^Em ghi mẫu B4392 màu xanh, size L/)
  assert.doesNotMatch(out, /đã lên đơn|trên thẻ/)
  assert.match(out, /đã báo nhân viên, trong giờ hành chính shop gọi số 0900000001 để chốt đơn với chị/)
  assert.match(out, /Đơn hiện chưa được tạo; chị tự đặt trên web bằng nút “Mua ngay” thì mới có giảm giá của web\./)
})

test('câu hỏi phần còn thiếu nằm cuối tin', () => {
  const out = finalizeOrderRequestReply({
    message: `Em ghi mẫu B4392, số ${PHONE} cho chị ạ. Chị lấy size nào ạ?`,
    context: orderRequestContext(saved, [], NOW),
    guidance: null,
    shopDial: null,
  })
  assert.match(out, /Đơn hiện chưa được tạo\.\n\nChị lấy size nào ạ\?$/)
})

test('email chưa gửi được thì không hứa nhân viên gọi', () => {
  const context = orderRequestContext({ order_request: { phones: [PHONE], has_address: true, emailed: false } }, [], NOW)
  const out = finalizeOrderRequestReply({ message: 'Em ghi size L cho anh ạ.', context, guidance: null, shopDial: '0911111111' })
  assert.doesNotMatch(out, /báo nhân viên|shop gọi/)
  assert.match(out, /Anh nhắn giúp Zalo shop số 0911111111/)
})

test('tin sau khi đã báo: có ghi chú cho AI, không gắn lại câu cố định', () => {
  const context = orderRequestContext(null, [line('x', saved)], NOW)
  assert.equal(context?.justRecorded, false)
  assert.match(orderRequestPromptNote(context), /Không nhắc bấm Mua ngay/)
  assert.equal(finalizeOrderRequestReply({ message: 'Dạ có ạ.', context, guidance: null, shopDial: null }), 'Dạ có ạ.')
  assert.equal(orderRequestContext(null, [line('x', saved, 'inbound', 60 * 30)], NOW), null)
  assert.equal(orderRequestPromptNote(null), '')
})

test('có địa chỉ mà chưa có số thì xin số', () => {
  const address = 'số nhà 5 đường Lê Lợi, phường 3, quận 1'
  assert.match(missingOrderPhonePromptNote(address, true, null), /Xin số điện thoại/)
  assert.equal(missingOrderPhonePromptNote(address, false, null), '')
})

test('chưa rõ mẫu nào thì xin mã mẫu', () => {
  const out = buildOrderRequestWithoutProductReply({
    request: { phones: [PHONE], has_address: false, emailed: true, has_product: false },
    guidance: null,
    lastShopBody: 'Anh chọn giúp em 1 mẫu trước nhé.',
    shopDial: null,
  })
  assert.match(out, /Anh cho em xin mã mẫu, màu và size/)
})

test('nhờ shop lên đơn ngay trong tin, kể cả khi hỏi kèm hoặc bấm mua không được', () => {
  const asks = (text: string, cannotOrderOnWeb = false) =>
    inboundTextAsksShopToOrder({ text, shopDial: '0911111111', cannotOrderOnWeb })
  assert.equal(asks(`Lấy cho chị 2 cái size M, giao số 5 đường Mẫu, phường 3, quận 1, sđt ${PHONE}. Bao lâu có hàng em?`), true)
  assert.equal(asks(`Chị bấm mua ko được, lấy size 38, sđt ${PHONE}`, true), true)
  assert.equal(asks('Chị bấm mua ko được', true), false)
  assert.equal(asks('Chị gọi 0911111111 mà bấm mua ko được', true), false)
  assert.equal(asks(`Đơn chị đặt giao số 5 đường Mẫu, phường 3, quận 1 tới đâu rồi, sđt ${PHONE}`), false)
  assert.equal(asks(`Hôm nay tôi đã nhận đơn, giày sai size. Số 5 đường Mẫu, phường 3, quận 1, ${PHONE}`), false)
  assert.equal(asks(`Hqua tôi có đặt mẫu áo này, sđt ${PHONE}, giao 5 Phố Mẫu, P. Cửa Nam HN, chưa thấy gửi tk`), false)
})

test('lần trước chưa rõ mẫu, khách gửi mã thì báo lại', () => {
  const done = line(PHONE, { order_request: { phones: [PHONE], has_address: false, emailed: true, has_product: false } })
  const again = (namesProduct: boolean) =>
    planOrderRequest({ text: 'L4761 màu xanh nhé', prior: [done], shopDial: null, namesProduct, now: NOW })
  assert.deepEqual(again(true), { phones: [PHONE], hasAddress: false })
  assert.equal(again(false), null)
})

test('đưa lời khách đã nhắn cho AI để không hỏi lại màu, size', () => {
  const note = orderRequestPromptNote(orderRequestContext(saved, [line('Chị lấy màu be')], NOW))
  assert.match(note, /- Chị lấy màu be/)
  assert.match(note, /cấm hỏi lại/)
})
