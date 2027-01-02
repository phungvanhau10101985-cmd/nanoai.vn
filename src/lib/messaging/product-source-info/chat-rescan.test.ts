import assert from 'node:assert/strict'
import test from 'node:test'
import { promptWithRescannedInfo, replyMissesProductInfo, SOURCE_RESCAN_PROMPT_NOTE } from './chat-rescan'
import { resolveProductSourceUrl } from './source-url'
import { parsePartnerAiLlmStructured } from '@/lib/messaging/partner-ai-product-cards'

test('AI báo thiếu qua trường missing_info', () => {
  const reply = '{"message":"Dạ em xem lại ạ","products":[],"missing_info":"cân nặng áo"}'
  assert.equal(replyMissesProductInfo(reply, 'áo này sao vậy'), true)
  assert.equal(replyMissesProductInfo('{"message":"Dạ 0,9 kg ạ","products":[],"missing_info":""}', 'áo nặng bao nhiêu'), false)
  assert.equal(replyMissesProductInfo('{"message":"Dạ 0,9 kg ạ","products":[],"missing_info":"không"}', 'áo nặng bao nhiêu'), false)
  // Trường thêm không lọt vào tin gửi khách.
  assert.deepEqual(parsePartnerAiLlmStructured(reply), { message: 'Dạ em xem lại ạ', products: [] })
})

test('AI quên trường đó: câu trả lời nói chưa ghi cũng tính là thiếu, chỉ khi khách hỏi đặc điểm sản phẩm', () => {
  const missing = '{"message":"Dạ mẫu này chưa ghi cân nặng ạ","products":[]}'
  assert.equal(replyMissesProductInfo(missing, 'áo nặng bao nhiêu vậy'), true)
  assert.equal(replyMissesProductInfo('{"message":"Dạ shop không có thông tin về chất lót ạ","products":[]}', 'lót chất gì'), true)
  assert.equal(replyMissesProductInfo('{"message":"Dạ em chưa rõ đơn nào ạ","products":[]}', 'đơn của mình đâu rồi'), false)
  assert.equal(replyMissesProductInfo('{"message":"Dạ áo nặng khoảng 0,9 kg ạ","products":[]}', 'áo nặng bao nhiêu'), false)
})

test('đưa thông tin vừa quét vào prompt: thay khối cũ hoặc chèn trước tin của khách', () => {
  const rescan = { inventoryId: 'i', url: 'u', currentBlock: '' }
  const user = `KHO\n\n\nTin nhắn mới nhất của khách:\nnặng bao nhiêu${SOURCE_RESCAN_PROMPT_NOTE}`
  assert.equal(promptWithRescannedInfo(user, rescan, '\n\n[MỚI $1]'), 'KHO\n\n\n[MỚI $1]\n\nTin nhắn mới nhất của khách:\nnặng bao nhiêu')
  const withOld = 'KHO\n\n[CŨ]\n\nTin nhắn mới nhất của khách:\nx'
  assert.equal(
    promptWithRescannedInfo(withOld, { ...rescan, currentBlock: '\n\n[CŨ]' }, '\n\n[MỚI]'),
    'KHO\n\n[MỚI]\n\nTin nhắn mới nhất của khách:\nx'
  )
})

test('link trang nguồn: lấy link gốc, không có thì theo mã A…/T…, mã tự đặt thì bỏ', () => {
  const link = 'https://detail.1688.com/offer/671840628870.html'
  assert.equal(resolveProductSourceUrl({ link_default: link, product_url: 'https://188.com.vn/p/x' }), link)
  assert.equal(resolveProductSourceUrl({ link_default: '', product_url: link }), link)
  assert.equal(resolveProductSourceUrl({ remarketing_id: 'A671840628870a188KHE1' }), link)
  assert.match(String(resolveProductSourceUrl({ remarketing_id: 'T678901234567' })), /taobao\.com\/item\.htm\?id=678901234567/)
  assert.equal(resolveProductSourceUrl({ product_url: 'https://188.com.vn/p/x', remarketing_id: 'KHE3400/S/6' }), null)
  assert.equal(resolveProductSourceUrl({ remarketing_id: 'A123' }), null)
  assert.equal(resolveProductSourceUrl({}), null)
})
