import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buyOnWebContext, withBuyOnWebLine, type BuyOnWebContext } from '@/lib/messaging/partner-ai-buy-on-web'

const card = { name: 'Áo khoác', image_url: 'https://shop.example/a.jpg', product_url: 'https://shop.example/p', sku: 'X1001' }
const fresh: BuyOnWebContext = { justTold: false, cardShown: false, policyCard: null }
const line = (message: string, over: Partial<Parameters<typeof withBuyOnWebLine>[0]> = {}) => {
  const out = withBuyOnWebLine({ context: fresh, intent: 'follow_up_current_product', text: 'áo này sao ạ', message, cards: [card], ...over })
  return out.message === message ? '' : out.message.split('\n\n').pop() ?? ''
}
const ctx = (over: Partial<Parameters<typeof buyOnWebContext>[0]> = {}) =>
  buyOnWebContext({ ordersOnWeb: true, hasOrder: false, text: 'áo này sao ạ', lines: [], ...over })

test('hỏi số đo xong vẫn chỉ nút mua cho khách đã biết size', () => {
  const ask = 'Áo len mềm, giá 900.000đ.\n\nAnh cho em biết chiều cao, cân nặng và anh hay mặc size gì để em tư vấn size chuẩn nhé.'
  assert.equal(line(ask), 'Anh biết size rồi thì bấm “Mua ngay” trên thẻ để đặt luôn trên web, hoặc “Xem chi tiết” để xem thêm ảnh ạ.')
  assert.equal(line(ask, { context: { ...fresh, cardShown: true } }), 'Anh biết size rồi thì bấm “Mua ngay” trên thẻ để đặt luôn trên web ạ.')
  assert.match(line('Chị hay mặc size gì để em so thêm cho chắc nhé.'), /^Chị biết size rồi/)
})

test('đã chốt size thì nói rõ size, không thì mời mua chung', () => {
  assert.equal(line('Với 1m70, 68kg thì anh mặc size L là vừa ạ.'), 'Anh bấm “Mua ngay” trên thẻ, chọn size L là đặt được trên web ạ.')
  assert.match(line('Anh mặc size L là vừa, thích rộng thì lấy size XL ạ.'), /ưng mẫu này/)
  assert.match(line('Áo có size M–XL ạ.'), /ưng mẫu này/)
  assert.match(line('Chị cần đựng laptop cỡ bao nhiêu inch để em tư vấn ạ?'), /^Chị ưng mẫu này/)
  assert.match(line('Túi màu hoa anh đào. Chị dùng đi làm hay đi chơi ạ?'), /^Chị ưng/)
})

test('không mời mua khi hết hàng, chưa có size khách cần, phải hỏi nhân viên, nhiều mẫu, hoặc AI đã nhắc', () => {
  for (const message of [
    'Mẫu này hết hàng rồi ạ.',
    'Mẫu này không có màu đỏ ạ.',
    'Shop chưa ghi số đo này, chị nhắn Zalo shop giúp em ạ.',
    'Chị bấm “Mua ngay” trên thẻ để đặt ạ.',
  ]) assert.equal(line(message), '', message)
  assert.equal(line('Áo đẹp ạ.', { cards: [card, card] }), '')
  assert.equal(line('Áo đẹp ạ.', { cards: [] }), '')
  assert.equal(line('Áo đẹp ạ.', { intent: 'pause_or_close' }), '')
  assert.equal(line('Áo đẹp ạ.', { context: null }), '')
  assert.equal(line('Áo đẹp ạ.', { context: { ...fresh, justTold: true } }), '')
})

test('khách đã có đơn, chưa muốn mua, hoặc shop bán trong chat thì thôi', () => {
  assert.ok(ctx())
  assert.equal(ctx({ ordersOnWeb: false }), null)
  assert.equal(ctx({ hasOrder: true }), null)
  for (const text of ['để mình xem đã', 'thôi không mua nữa', 'đơn của mình bao giờ tới', 'mình đặt hàng rồi nhé', 'chưa thấy giao hàng']) {
    assert.equal(ctx({ text }), null, text)
  }
  assert.equal(ctx({ lines: [{ direction: 'inbound', body: 'mình cọc rồi nhé' }] }), null)
})

test('lượt trước vừa chỉ nút mua thì lượt này không nhắc dồn', () => {
  const told = { direction: 'outbound', body: 'Anh bấm “Mua ngay” trên thẻ ạ.', raw_payload: { ai_product_cards: [card] } }
  const plain = { direction: 'outbound', body: 'Áo dày ạ.' }
  const guest = { direction: 'inbound', body: 'dày không' }
  assert.equal(ctx({ lines: [told, guest] })?.justTold, true)
  assert.equal(ctx({ lines: [told, guest] })?.cardShown, true)
  assert.equal(ctx({ lines: [told, guest, plain, guest] })?.justTold, false)
})

test('hỏi cọc, giao hàng trước khi mua: trả lời, kèm thẻ mẫu, bỏ câu đuôi mời Zalo', () => {
  const context = { ...fresh, policyCard: card }
  const ask = (text: string, message: string) =>
    withBuyOnWebLine({ context, intent: 'policy_or_order_support', text, message, cards: [] })
  const out = ask('có phải cọc trước không', 'Dạ có ạ, đơn này cọc 20%. Chị cần hỗ trợ thêm thì nhắn Zalo hoặc gọi shop số 0900 000 009 trong giờ hành chính nhé.')
  assert.equal(out.message, 'Dạ có ạ, đơn này cọc 20%.\n\nAnh/chị ưng mẫu này thì bấm “Mua ngay” trên thẻ để đặt trên web, hoặc “Thêm giỏ” để chọn thêm mẫu khác ạ.')
  assert.deepEqual(out.cards, [card])
  /** AI đã bảo bấm trên thẻ thì kèm thẻ để bấm, giữ nguyên câu. */
  const told = ask('giảm giá không', 'Chị bấm “Mua ngay” trên thẻ để xem ưu đãi ạ.')
  assert.equal(told.message, 'Chị bấm “Mua ngay” trên thẻ để xem ưu đãi ạ.')
  assert.deepEqual(told.cards, [card])
  assert.equal(ask('có phải cọc trước không', 'Chị cho em xin mã đơn để em kiểm tra ạ.').cards.length, 0)
  assert.equal(ask('zalo thì ấn chỗ nào', 'Dạ chị bấm biểu tượng ở góc màn hình ạ.').cards.length, 0)
})
