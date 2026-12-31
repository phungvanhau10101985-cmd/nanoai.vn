import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildShopUnreachableReply,
  dropUnreachableShopDial,
  inboundTextSaysShopUnreachable,
  planShopUnreachable,
  shopReportedUnreachable,
} from '@/lib/messaging/partner-ai-shop-unreachable'

const DIAL = '0911111111'
const PHONE = '0900000001'
const NOW = Date.parse('2026-12-31T10:00:00Z')
const line = (direction: string, body: string, raw_payload?: unknown, minutes = 5) => ({
  direction,
  body,
  raw_payload,
  created_at: new Date(NOW - minutes * 60_000).toISOString(),
})
const plan = (text: string, prior: ReturnType<typeof line>[] = [], more: Partial<Parameters<typeof planShopUnreachable>[0]> = {}) =>
  planShopUnreachable({ text, prior, inboundWithDigits: [], shopDial: DIAL, orderCode: null, now: NOW, ...more })

test('nhận ra khách không liên lạc được', () => {
  for (const text of [
    'Tôi gọi số trên ko dc',
    'mình gọi số 0911 111 111 thấy thuê bao',
    'Đã nhắn nhưng ko aiu trả lờig',
    'Mình gọi số điện thoại của cửa hàng không được',
    'Minh liên lạc số điện thoại ko đc',
    'Ko liên lạc đc bạn nhé',
    'Bán hàng gì mà gọi không được nt cũng không',
    'Em điện zalo chị không được chị ơi',
    'Sdt ko điện được nhắn tin ko ai trả lời làm sao sop',
    'gọi mãi không nghe máy',
    'Nhắn zalo chưa thấy ai trả lời',
  ])
    assert.equal(inboundTextSaysShopUnreachable(text), true, text)
})

test('chuyện khác thì không nhận', () => {
  for (const text of [
    'Tôi mua hàng nhưng không nhận được OTP',
    'Đặt mua hàng ko được',
    'gọi cho mình được không',
    'Không cần gọi được đâu, nhắn đây thôi',
    'Chưa thấy shop phản hồi là đã đặt hàng thành công',
    'đăng nhập zalo không được',
    'Sao k để nhận hàng rồi trả tiền',
    'Áo này giặt máy được không',
    '',
  ])
    assert.equal(inboundTextSaysShopUnreachable(text), false, text)
})

test('chưa có số thì xin số, có rồi thì thôi; không lấy số của shop làm số khách', () => {
  const first = plan(`gọi ${DIAL} thuê bao`)!
  assert.deepEqual([first.phones, first.needKnown], [[], false])
  const ask = buildShopUnreachableReply({ plan: first, emailed: true, lastShopBody: 'Chị nhắn Zalo nhé' })
  assert.match(ask, /Chị cho em xin số điện thoại và việc cần shop giúp/)
  assert.doesNotMatch(ask, new RegExp(DIAL))
  const known = plan('gọi không được', [line('inbound', 'mình muốn đổi size đôi giày')], { inboundWithDigits: [`số ${PHONE}`] })!
  const reply = buildShopUnreachableReply({ plan: known, emailed: true, lastShopBody: null })
  assert.match(reply, new RegExp(`shop gọi lại số ${PHONE} cho anh/chị ạ\\.$`))
})

test('có mã đơn thì gọi theo số trên đơn, không xin lại', () => {
  const reply = buildShopUnreachableReply({ plan: plan('gọi không được', [], { orderCode: 'DH9006' })!, emailed: true, lastShopBody: 'chị' })
  assert.match(reply, /gọi lại chị theo số trên đơn DH9006/)
})

test('email chưa đi thì không hứa có người gọi', () => {
  for (const digits of [[], [PHONE]]) {
    const reply = buildShopUnreachableReply({ plan: plan('gọi không được', [], { inboundWithDigits: digits })!, emailed: false, lastShopBody: null })
    assert.doesNotMatch(reply, /đã báo nhân viên|gọi lại/)
  }
})

test('khách gửi số ngay sau khi được xin', () => {
  const asked = line('outbound', 'x', { shop_unreachable: true })
  const answer = plan(PHONE, [line('inbound', 'gọi không được'), asked])!
  assert.deepEqual([answer.phoneReply, answer.phones], [true, [PHONE]])
  assert.match(buildShopUnreachableReply({ plan: answer, emailed: true, lastShopBody: 'chị' }), new RegExp(`^Dạ em ghi lại số ${PHONE} rồi`))
  assert.equal(plan(PHONE, [asked, line('outbound', 'câu khác')]), null)
  assert.equal(plan(PHONE), null)
})

test('sau khi báo thì không đọc lại số shop trong 24 giờ', () => {
  const marked = { shop_unreachable: true }
  assert.equal(shopReportedUnreachable([line('outbound', 'x', marked)], NOW), true)
  assert.equal(shopReportedUnreachable([line('outbound', 'x', marked, 60 * 30)], NOW), false)
  const message = 'Dạ đổi size được 1 lần ạ. Chị nhắn Zalo hoặc gọi shop số 0911 111 111 nhé.'
  assert.equal(dropUnreachableShopDial(message, true, DIAL), 'Dạ đổi size được 1 lần ạ.')
  assert.equal(dropUnreachableShopDial(message, false, DIAL), message)
  assert.match(dropUnreachableShopDial('Chị gọi 0911.111.111 nhé.', true, DIAL), /nhân viên đã được báo và sẽ liên hệ lại chị/)
})

test('khách nhắc lại hoặc cần thêm việc: báo thêm nhân viên, không lặp câu cũ, không đọc số shop', () => {
  const told = line('outbound', 'chị', { shop_unreachable: true })
  const again = plan('Sao vẫn không ai gọi cho chị', [told], { orderCode: 'DH9006' })!
  assert.equal(again.again, 'complaint')
  assert.match(
    buildShopUnreachableReply({ plan: again, emailed: true, lastShopBody: 'chị' }),
    /^Dạ em xin lỗi vì chị phải chờ ạ\. Em đã báo thêm cho nhân viên/
  )
  const change = plan('Vậy giờ mình đổi mẫu kiểu gì', [told], { orderCode: 'DH9006', needsStaff: true })!
  assert.equal(change.again, 'request')
  assert.equal(plan('Vậy giờ mình đổi mẫu kiểu gì', [told]), null)
  assert.equal(plan('Vậy giờ mình đổi mẫu kiểu gì', [], { needsStaff: true }), null)
})
