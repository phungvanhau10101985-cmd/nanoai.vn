import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  finalizeOrderPhoneAsk,
  inboundTextClearlyOrders,
  messageAsksOrderPhone,
  resolveOrderPhoneAsk,
} from '@/lib/messaging/partner-ai-order-phone-ask'
import { planOrderRequest } from '@/lib/messaging/partner-ai-order-request'

const DIAL = '0911111111'
const base = {
  conversationId: 'c',
  text: 'Cho mình đặt 1 cái màu xanh navy xxl nhé',
  eligible: true,
  shopDial: DIAL,
  recent: [],
  history: async () => ({ asked: false, inboundWithDigits: [] as string[] }),
}

test('khách nói rõ muốn đặt', () => {
  for (const text of [
    'Cho mình đặt 1 cái màu xanh navy xxl nhé',
    'Cho mình đặt 1 đôi đen , 1 đôi màu cà phê',
    'Mình muốn mua',
    'bạn ơi mình muôm mua áo này',
    'Lấy màu kaki nhé',
    'Lay màu trắng',
    'Lên đơn cho mình',
    'Chốt dùm em',
    'Mjh dặt mẫu này',
    'Ok vậy tôi lấy cam cộng bông',
    'đấy mình lấy 7377 ấy',
    'Cho mình 1 chiếc size M',
    'Vậy mình đặt 2 cái',
    'Mình muốn đặt màu đỏ, size L, áo nữ. Giá bao nhiêu?',
    'Anh ở HCm, muốn mua thì thế nào?',
    'Ok. Vậy đặt mua áo dạ màu xanh than, size S ( nếu ko vừa thì đổi sang M).',
  ])
    assert.equal(inboundTextClearlyOrders(text), true, text)
})

test('câu hỏi, đã đặt rồi, tự đặt trên web, mới chọn màu: không phải lúc xin số', () => {
  for (const text of [
    'Mua hàng như nào shop',
    'Dat hang kiểu gi e',
    'Ok để mình đặt qua web',
    'mình đã đăt hàng',
    'C ĐẶT RỒI CHUYỂN CỌC RỒI EM',
    'Mình đặt L rồi chắc vẫn ok nhỉ',
    'Như này là mình đặt dc sale đúng k?',
    'Minh sẽ mua 6 chiếc side S làm quà tặng',
    'cho a địa chỉ anh qua mua thử trực tiếp luôn',
    'Mình muốn đổi lấy size XXL',
    'Mua 2 đôi có giảm không',
    'Màu nâu',
    'Size L nhé.',
    'để mình suy nghĩ rồi đặt sau',
    '',
  ])
    assert.equal(inboundTextClearlyOrders(text), false, text)
})

test('chưa có số thì xin, đã xin hoặc đã có số thì thôi', async () => {
  assert.equal(await resolveOrderPhoneAsk(base), 'ask')
  assert.equal(await resolveOrderPhoneAsk({ ...base, text: 'số nhà 5 đường Lê Lợi, phường 3, quận 1' }), 'ask')
  assert.equal(await resolveOrderPhoneAsk({ ...base, eligible: false }), null)
  assert.equal(await resolveOrderPhoneAsk({ ...base, text: 'Màu nâu' }), null)
  const history = (asked: boolean, ...inboundWithDigits: string[]) => async () => ({ asked, inboundWithDigits })
  assert.equal(await resolveOrderPhoneAsk({ ...base, history: history(true) }), 'asked')
  assert.equal(await resolveOrderPhoneAsk({ ...base, history: history(false, 'sđt 0900 000 001') }), null)
  /** Khách nhắc lại số của shop không phải là số của khách. */
  assert.equal(await resolveOrderPhoneAsk({ ...base, history: history(false, `số ${DIAL} gọi không được`) }), 'ask')
  assert.equal(await resolveOrderPhoneAsk({ ...base, history: async () => null }), null)
  const staff = [{ direction: 'outbound', body: 'Chị cho em xin số điện thoại để bên em gọi nhé' }]
  assert.equal(await resolveOrderPhoneAsk({ ...base, recent: staff }), 'asked')
})

test('nhánh hỏi tiếp về mẫu: chỉ xin khi khách nói thẳng muốn mua', async () => {
  const ask = (text: string) => resolveOrderPhoneAsk({ ...base, followUp: true, text })
  assert.equal(await ask('Mình muốn mua màu nâu siZe 43.'), 'ask')
  assert.equal(await ask('Cao 1m75 nặng 68 thì lấy size shop'), null)
  assert.equal(await ask('chị mua túi này để đi tiệc, đi chơi'), null)
  assert.equal(await ask('Anh muốn mua thì mặc size nào?'), null)
})

test('xin số để tra đơn cũ không tính là đã xin số chốt đơn', () => {
  for (const text of [
    'Chị cho em xin mã đơn hoặc số điện thoại đặt hàng để em kiểm tra giúp chị nhé.',
    'Anh cho em xin số điện thoại đặt hàng để em kiểm tra tình trạng đơn nhé',
    'Chị gửi số điện thoại rồi ạ, em ghi nhận nhé',
    'Anh điền tên, số điện thoại và địa chỉ là đặt được ạ',
  ])
    assert.equal(messageAsksOrderPhone(text), false, text)
  assert.equal(messageAsksOrderPhone('Chị để lại số điện thoại và địa chỉ nhận hàng ạ'), true)
})

test('thêm đúng một câu, câu hỏi của AI vẫn đứng cuối', () => {
  const plain = finalizeOrderPhoneAsk('Dạ áo có size XXL. Chị bấm “Mua ngay” trên thẻ để đặt trên web nhé.', 'ask')
  assert.equal(plain.asked, true)
  assert.match(plain.message, /\n\nHoặc chị để lại số điện thoại, trong giờ hành chính nhân viên gọi chốt đơn giúp chị ạ\.$/)
  assert.match(finalizeOrderPhoneAsk('Dạ áo có size XXL ạ.', 'ask').message, /Anh\/chị bấm nút “Mua ngay” để đặt trên web, hoặc để lại số/)
  assert.match(finalizeOrderPhoneAsk('Dạ có màu nâu ạ. Anh lấy size nào?', 'ask').message, /ạ\.\n\n[^\n]+\n\nAnh lấy size nào\?$/)
  const own = 'Chị cho em xin số điện thoại để nhân viên gọi nhé.'
  assert.deepEqual(finalizeOrderPhoneAsk(own, 'ask'), { message: own, asked: true })
  assert.deepEqual(finalizeOrderPhoneAsk('Dạ có ạ.', 'asked'), { message: 'Dạ có ạ.', asked: false })
  assert.deepEqual(finalizeOrderPhoneAsk('Dạ có ạ.', null), { message: 'Dạ có ạ.', asked: false })
})

test('vừa xin số để chốt đơn thì khách chỉ gửi số cũng là nhờ lên đơn', () => {
  const now = Date.parse('2026-12-31T10:00:00Z')
  const at = new Date(now - 60_000).toISOString()
  const prior = [
    { direction: 'inbound', body: 'Cho mình 1 chiếc size M', created_at: at },
    { direction: 'outbound', body: 'x', created_at: at, raw_payload: { order_phone_asked: true } },
  ]
  assert.deepEqual(planOrderRequest({ text: '0900000001', prior, shopDial: DIAL, now })?.phones, ['0900000001'])
  assert.equal(planOrderRequest({ text: '0900000001', prior: prior.slice(0, 1), shopDial: DIAL, now }), null)
})
