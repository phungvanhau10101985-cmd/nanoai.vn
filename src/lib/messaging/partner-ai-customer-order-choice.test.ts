import assert from 'node:assert/strict'
import test from 'node:test'
import {
  finalizeFashionSizeCustomerMessage,
  resolveFashionSizeRecommendation,
} from '@/lib/messaging/fashion-size-recommendation'
import {
  buildPhotoPickBeforeBuyReply,
  customerSizeChoice,
  customerSizeChoicePrompt,
  lastShopLineAwaitingPhotoPick,
  releaseSizeForCustomerChoice,
} from '@/lib/messaging/partner-ai-customer-order-choice'

const sizes = ['S', 'M', 'L', 'XL', 'XXL', 'Tùy chỉnh, không thể trả lại']
const said = 'nhé moitj cái màu xanh này nhé cao 1/55 nặng 55 kg lấy sai L cho chị là vừa'
const rec = resolveFashionSizeRecommendation(said, sizes, {
  name: 'Váy dạ hội nữ đuôi cá',
  categoryL1: 'Thời trang Nữ',
  knownWeightKg: 55,
})
const choose = (text: string, list = sizes) => customerSizeChoice(text, list, rec)

test('khách tự chốt size L: giữ size L, không tự đổi sang size theo cân nặng', () => {
  assert.equal(rec.recommendedSize, 'M')
  const choice = choose(said)
  assert.deepEqual(choice, { chosen: 'L', suggested: 'M' })
  assert.match(customerSizeChoicePrompt(choice!), /Cấm tự đổi đơn sang size M/)
  const reply = 'Chị lấy size L màu xanh, giá 1.520.000đ. Theo số đo thì size M vừa hơn, chị thích rộng thì giữ size L nhé.'
  assert.equal(finalizeFashionSizeCustomerMessage(reply, releaseSizeForCustomerChoice(rec)), reply)
})

test('các cách chốt size khác', () => {
  assert.equal(choose('anh lấy size L màu đen nhé')?.chosen, 'L')
  assert.equal(choose('Cho mình đặt 1 cái màu xanh navy size 2XL nhé')?.chosen, 'XXL')
  assert.equal(choose('chốt cho chị cỡ XL', ['170/M', '175/L', '180/XL'])?.chosen, 'XL')
})

test('mẫu có bảng cân nặng: khách vẫn được chọn size khác bảng', () => {
  const table = ['S (42,5–52,5 kg)', 'M (53–62,5 kg)', 'L (62,5–72,5 kg)']
  const text = 'chị nặng 55kg, lấy size L nhé'
  const byTable = resolveFashionSizeRecommendation(text, table, { name: 'Áo phao nữ', categoryL1: 'Thời trang Nữ' })
  const choice = customerSizeChoice(text, table, byTable)
  assert.equal(choice?.chosen, 'L')
  assert.match(choice!.suggested, /^M/)
})

test('đang hỏi, đổi size, trùng size máy tính hoặc mẫu không có size đó: giữ luồng cũ', () => {
  for (const text of [
    'lấy size L được không',
    'mua size L hay M',
    'vậy lấy size L có rộng ko',
    'anh lấy size M nhé',
    'không lấy size L nhé',
    'áo đen tôi đã mua là size L',
    'Mình muốn đổi lấy size XXL',
    'đặt size 3XL nhé',
    'mình lấy size 42 nhé',
    'nên chọn size L em nhỉ',
    'cao 1m55 nặng 55kg',
  ]) assert.equal(choose(text), null, text)
  assert.equal(customerSizeChoice(said, sizes, null), null)
})

test('gửi ảnh chưa chọn mẫu mà nhắn mua: hỏi mẫu nào', () => {
  const pick = {
    direction: 'outbound',
    body: 'Em tìm thêm vài mẫu giày để chị tham khảo. Chị chọn giúp em 1 mẫu trước.',
    raw_payload: { vision_pick_required: true, vision_candidates: [{ sku: 'E2486' }] },
  }
  const buy = { direction: 'inbound', body: 'Tôi muốn mua đôi này nhé', raw_payload: null }
  assert.equal(lastShopLineAwaitingPhotoPick([pick, buy]), pick)
  assert.match(buildPhotoPickBeforeBuyReply(pick.body), /^Dạ chị muốn mua mẫu nào trong các mẫu em vừa gửi ạ\? Chị bấm “Mua ngay”/)
  const answered = { direction: 'outbound', body: 'Mẫu E2486 giá 680.000đ.', raw_payload: { source: 'ai_llm' } }
  assert.equal(lastShopLineAwaitingPhotoPick([pick, buy, answered, buy]), null)
  assert.equal(lastShopLineAwaitingPhotoPick(null), null)
})
