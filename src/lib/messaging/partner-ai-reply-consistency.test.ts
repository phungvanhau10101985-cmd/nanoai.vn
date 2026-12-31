import assert from 'node:assert/strict'
import test from 'node:test'
import {
  appendNoReturnSizeNotice,
  applyCustomerAddress,
  noReturnSizesFromInventory,
  noReturnSizesPromptNote,
  resolveCustomerAddress,
  rewriteReadyStockClaim,
} from './partner-ai-reply-consistency'

const GUIDANCE = 'Hàng thường về tay trong 6–12 ngày, trừ trường hợp bất thường.'
const stock = (text: string) => rewriteReadyStockClaim(text, GUIDANCE)

test('hàng đặt thì không nói có sẵn', () => {
  assert.equal(stock('Size 37 shop có sẵn, chị đi đúng size 37 là vừa ạ.'), 'Size 37 shop vẫn nhận đặt, chị đi đúng size 37 là vừa ạ.')
  assert.equal(stock('Màu nâu có sẵn ạ, cùng với đen và đỏ.'), 'Màu nâu vẫn nhận đặt ạ, cùng với đen và đỏ.')
  assert.equal(stock('Áo này đang có sẵn, giá 7.030.000đ.'), 'Áo này vẫn nhận đặt, giá 7.030.000đ.')
  assert.equal(stock('Giá 7.030.000đ, hiện có sẵn hàng.'), 'Giá 7.030.000đ, vẫn nhận đặt.')
  assert.equal(stock('Giá 3.120.000đ, hiện có sẵn màu xanh lam.'), 'Giá 3.120.000đ, hiện có màu xanh lam.')
  assert.equal(stock('Size 40 có sẵn trong danh sách size.'), 'Size 40 có trong danh sách size.')
  assert.equal(stock('Chị đi size 40 là vừa đúng size có sẵn ạ.'), 'Chị đi size 40 là vừa đúng size shop có ạ.')
  assert.equal(stock('Mẫu này màu đen hiện shop có sẵn để đặt ạ.'), 'Mẫu này màu đen hiện shop vẫn nhận đặt ạ.')
})

test('câu nói đúng về hàng có sẵn thì giữ nguyên', () => {
  for (const text of [
    'Hàng về tay khoảng 6–12 ngày, chưa có sẵn ngay tại Việt Nam.',
    'Cọc 30%, không phân biệt hàng có sẵn hay phải order.',
    'Ảnh mặt sau thì em chưa có sẵn để gửi ngay.',
    'Chị cần size nào để em xem có sẵn không?',
    'Gửi em ảnh để em kiểm tra size có sẵn cho mình nhé.',
  ]) {
    assert.equal(stock(text), text)
  }
  assert.equal(rewriteReadyStockClaim('Size 37 shop có sẵn.', 'Giao trong ngày.'), 'Size 37 shop có sẵn.')
})

test('nhận ra size kho ghi không đổi trả', () => {
  assert.deepEqual(noReturnSizesFromInventory(['S', 'M', 'Tùy chỉnh, không thể trả lại']), { custom: true, labels: [] })
  assert.deepEqual(noReturnSizesFromInventory(['34', '39', '40 không hoàn lại và không trao đổi', '33 không đổi trả']), {
    custom: false,
    labels: ['40', '33'],
  })
  assert.deepEqual(noReturnSizesFromInventory(['32Không trả lại hoặc trao đổi', 'Cỡ 43 (tùy chỉnh không trả lại)']).labels, ['32', '43'])
  assert.deepEqual(noReturnSizesFromInventory(['40', '40 không đổi trả']).labels, [])
  assert.deepEqual(noReturnSizesFromInventory(['S', '40 đặt làm', 'SamsungS25Ultra']), { custom: false, labels: [] })
  assert.equal(noReturnSizesPromptNote(['S', 'M']), '')
  assert.equal(noReturnSizesPromptNote(null), '')
  assert.match(noReturnSizesPromptNote(['S', 'Tùy chỉnh mà không trả lại']), /size tùy chỉnh.*không đổi trả/)
})

test('nhắc size không đổi trả thì nói rõ, một lần', () => {
  const custom = ['S', 'M', 'Tùy chỉnh, không thể trả lại']
  assert.equal(
    appendNoReturnSizeNotice('Mẫu này có size S, M và cả size tùy chỉnh theo số đo nữa chị nhé.', custom),
    'Mẫu này có size S, M và cả size tùy chỉnh theo số đo nữa chị nhé. Riêng size tùy chỉnh của mẫu này là hàng đặt riêng, không đổi trả được ạ.'
  )
  for (const text of ['Mẫu này có size S, M.', 'Có size tùy chỉnh nhưng không đổi trả được ạ.']) {
    assert.equal(appendNoReturnSizeNotice(text, custom), text)
  }
  const shoes = ['39', '40 không đổi trả']
  assert.match(appendNoReturnSizeNotice('Chị đi size 40 là vừa ạ.', shoes), /Riêng size 40 của mẫu này là hàng đặt riêng/)
  const said = 'Size 40 vừa ạ. Lưu ý size 40 không áp dụng đổi trả.'
  assert.equal(appendNoReturnSizeNotice(said, shoes), said)
  assert.equal(appendNoReturnSizeNotice('Chị đi size 39 là vừa ạ.', shoes), 'Chị đi size 39 là vừa ạ.')
  assert.match(appendNoReturnSizeNotice('Size 40 vừa ạ. Khách không nhận thì không trả cọc.', shoes), /không đổi trả được ạ\.$/)
})

const MEN = { name: 'Áo măng tô nam dáng trung', category_l1: 'Thời trang Nam' }
const inbound = (body: string) => ({ direction: 'inbound', body })
const outbound = (body: string) => ({ direction: 'outbound', body })

test('xưng hô: khách tự xưng trước, rồi cách shop đang gọi, rồi sản phẩm', () => {
  assert.equal(resolveCustomerAddress({ messages: [], latestCustomerMessage: 'cho mình số đo áo', product: MEN }), 'anh')
  assert.equal(resolveCustomerAddress({ messages: [outbound('Chị nhắn Zalo shop nhé.')], latestCustomerMessage: 'chất liệu gì', product: MEN }), 'chị')
  assert.equal(
    resolveCustomerAddress({ messages: [inbound('Cho chị xem mẫu này'), outbound('Anh xem nhé')], latestCustomerMessage: 'giá sao', product: MEN }),
    'chị'
  )
  assert.equal(resolveCustomerAddress({ messages: [outbound('Anh/chị nhắn Zalo ạ')], latestCustomerMessage: 'ok' }), null)
  assert.equal(resolveCustomerAddress({ messages: [], product: { name: 'Áo phao Unisex', category_l1: 'Thời trang Nam' } }), null)
})

test('khách gọi shop là chị thì không coi là khách tự xưng', () => {
  for (const text of ['Giày cao gót bán giá bao nhiêu tiền chị ơi', 'Chị cho em sdt nhé', 'mua cho anh trai mặc', 'Đặt hơi lâu chị ạ']) {
    assert.equal(resolveCustomerAddress({ messages: [], latestCustomerMessage: text }), null, text)
  }
  for (const text of ['chị cao 1/55 nặng 55 kg', 'Cho chị xin cỡ M', 'thường chị mang 37', 'chị bấm ko được', 'chị 51kg và 1,55', 'Tư vấn cho chị nhé em', 'có gửi cho chị được không em']) {
    assert.equal(resolveCustomerAddress({ messages: [], latestCustomerMessage: text }), 'chị', text)
  }
})

test('đổi xưng hô nhưng không đụng nước Anh, anh/chị, chị em', () => {
  assert.equal(applyCustomerAddress('Anh cho em biết cân nặng, anh nhé.', 'chị'), 'Chị cho em biết cân nặng, chị nhé.')
  for (const text of ['Áo phong cách Anh Quốc, cổ vest kiểu Anh.', 'Anh/chị nhắn Zalo ạ.', 'Mẫu được chị em ưa chuộng, màu xanh.']) {
    assert.equal(applyCustomerAddress(text, 'chị'), text)
    assert.equal(applyCustomerAddress(text, 'anh'), text)
  }
  assert.equal(applyCustomerAddress('Chị nhé', null), 'Chị nhé')
})
