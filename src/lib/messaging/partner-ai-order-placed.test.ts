import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  finalizeOrderPlacedReply,
  inboundTextOnlySaysOrderPlaced,
  inboundTextSaysOrderPlaced,
} from '@/lib/messaging/partner-ai-order-placed'

test('khách chỉ báo đã đặt: đi tra đơn', () => {
  for (const text of ['mình đặt hàng rồi nhé', 'mình đã đăt hàng', 'C ĐẶT RỒI DAO SỚM DÙM CHỊ NHÉ', 'C ĐẶT RỒI CHUYỂN CỌC RỒI EM'])
    assert.equal(inboundTextOnlySaysOrderPlaced(text), true, text)
})

test('đã đặt nhưng đang hỏi size: vẫn trả lời câu hỏi', () => {
  for (const text of ['Mình đặt L rồi chắc vẫn ok nhỉ', 'NÊN C ĐẶT M RỒI']) {
    assert.equal(inboundTextOnlySaysOrderPlaced(text), false, text)
    assert.equal(inboundTextSaysOrderPlaced(text), true, text)
  }
})

test('chưa đặt hoặc muốn đặt thì không tính', () => {
  for (const text of [
    'Cho mình đặt 1 đôi đen',
    'Phải cọc mới mua dc ạ',
    'mình đặt chưa được',
    'xem hàng rồi mới mua',
    'mình muốn đặt thêm 1 đôi rồi thanh toán',
    'Mua hàng như nào shop',
    '',
  ])
    assert.equal(inboundTextSaysOrderPlaced(text), false, text)
})

test('bỏ câu mời bấm Mua ngay, giữ câu trả lời', () => {
  const message = 'Dạ chị 58 kg mặc size M là vừa ạ. Chị bấm “Mua ngay” trên thẻ để đặt nhé.'
  assert.equal(finalizeOrderPlacedReply(message, true), 'Dạ chị 58 kg mặc size M là vừa ạ.')
  assert.equal(finalizeOrderPlacedReply(message, false), message)
  assert.match(finalizeOrderPlacedReply('Chị bấm “Mua ngay” nhé.', true), /^Dạ em cảm ơn chị ạ\. Chị gửi giúp em mã đơn/)
})
