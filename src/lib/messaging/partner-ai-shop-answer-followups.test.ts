import assert from 'node:assert/strict'
import test from 'node:test'
import {
  fashionSizeRecommendationPrompt,
  finalizeFashionSizeCustomerMessage,
  resolveFashionSizeRecommendation,
} from './fashion-size-recommendation'
import {
  buildOrderChangeAnswer,
  buildViNoExactPhotoMatchReply,
  finalizeProductMeasureReply,
  inboundTextAsksProductMeasure,
  inboundTextAsksToChangePlacedOrder,
  shopAnswerRulesPromptNote,
} from './partner-ai-shop-answer-rules'
import { orderLooksFinished } from './partner-order-lateness'

const GUIDANCE =
  'Không vừa size thì hỗ trợ đổi size 1 lần. Cần hỗ trợ, liên hệ Zalo hoặc gọi trong giờ hành chính số 0912 345 678.'

test('đổi màu, đổi mẫu cho đơn đã đặt thì chuyển Zalo, không hứa đổi được', () => {
  for (const [text, hasOrder] of [
    ['Alo shop ơi mình đổi màu được ko? Mình mới đặt áo khoác', false],
    ['vậy đổi cho tôi sang mẫu này nhé', false],
    ['Đổi sang màu trắng', true],
    ['đổi giúp mình đơn DH9004 qua màu đen', false],
  ] as const) {
    assert.equal(inboundTextAsksToChangePlacedOrder(text, hasOrder), true, text)
  }
  const answer = buildOrderChangeAnswer({ guidance: GUIDANCE, orderCode: 'DH9004' })
  assert.match(answer?.body ?? '', /0912345678.*mã đơn DH9004/)
  assert.doesNotMatch(answer?.body ?? '', /đổi được ạ|chỉ hỗ trợ đổi size/)
  assert.equal(buildOrderChangeAnswer({ guidance: '' }), null)
})

test('đổi size, hỏi chính sách, hàng đã nhận, xem mẫu khác vẫn theo luồng cũ', () => {
  for (const text of [
    'Mình muốn đổi size M dc ko',
    'Mình mua mẫu này size L.gio muôn đổi size m bạn ạ mẫu t9514',
    'Mình mua 1 áo khoac rộng quá.muốn đổi sang kiểu khác dc ko',
    'nếu mua về không thích thì đổi mẫu khác được không',
    'có được hoàn, đổi trả hàng k?',
    'Về thử ko vừa đổi lại nha',
    'đổi sang mẫu khác cho chị xem',
  ]) {
    assert.equal(inboundTextAsksToChangePlacedOrder(text, true), false, text)
  }
  assert.equal(inboundTextAsksToChangePlacedOrder('Đổi sang màu trắng', false), false)
  assert.equal(orderLooksFinished('delivered Đã nhận hàng'), true)
  assert.equal(orderLooksFinished('processing Đang xử lý'), false)
})

test('ảnh chưa khớp mẫu nào thì nói thẳng, ảnh sau không lặp nguyên câu', () => {
  const first = buildViNoExactPhotoMatchReply(
    'áo',
    'anh',
    'Anh chọn giúp em 1 mẫu trước, em báo giá và tư vấn chi tiết ngay ạ.',
    false
  )
  assert.equal(
    first,
    'Em chưa thấy đúng mẫu áo trong ảnh, đây là vài mẫu gần giống để anh tham khảo. Nếu đúng mẫu nào thì anh chọn giúp em, em báo giá và tư vấn chi tiết ngay ạ.'
  )
  const second = buildViNoExactPhotoMatchReply('áo', 'anh', '', true)
  assert.notEqual(second, first)
  assert.match(second, /mã hoặc link/)
})

test('nhận ra câu hỏi số đo sản phẩm', () => {
  for (const text of [
    'Đôi này cao mấy cm bạn?',
    'xin chào. xin hỏi: độ cao gót của đôi giày này là bao nhiều?',
    'có kích thước dài, vai, tay của size M ko',
    'áo nặng bnhiu kí ạ',
    'Cho chị xin cỡ M, dài váy và eo bao nhiêu?',
    'Chân ống quần rộng bao nhiêu shop',
    'quần này ống rộng bao nhiêu shop',
    'Xin kích thước mẫu này ạ',
    '175 thi ao co chieu dài là bao nhieu shop',
    'Dài bao nhiêu shop mặc có ôm body không',
    'cần chiều dài , dáng váy',
    'Vậy cho mình số đo áo dài bn cm đi ạ',
  ]) {
    assert.equal(inboundTextAsksProductMeasure(text), true, text)
  }
  for (const text of [
    'cao 1m60 nặng 55kg mặc size nào',
    '96 kg mặc size gì vậy shop',
    'Size to nhất là bao nhiêu',
    'mẫu này vải gì vậy em , giá hơi cao',
    'Áo cardigan len nam cổ V dài tay phong cách công sở',
    'rộng hơn moitj chút tại chị hơi to bụng',
    'có kiểu tương tự nào có bảng số đo ko',
    'cọc bao nhiêu vậy shop',
  ]) {
    assert.equal(inboundTextAsksProductMeasure(text), false, text)
  }
})

test('thiếu số đo: bỏ câu hỏi lại size, mời Zalo để nhân viên đo', () => {
  const shoes = { name: 'Giày cao gót nữ' }
  const pants = { name: 'Quần cargo nam ống thẳng' }
  const heel = finalizeProductMeasureReply({
    message:
      'Mẫu F0394 bên em ghi đế platform cao vừa phải, nhưng thông số chưa ghi con số độ cao gót cụ thể. Chị thường đi size giày bao nhiêu để em tư vấn size phù hợp ạ?',
    customerText: 'độ cao gót của đôi giày này là bao nhiêu?',
    guidance: GUIDANCE,
    row: shoes,
  })
  assert.doesNotMatch(heel, /size giày/)
  assert.match(heel, /Chị nhắn Zalo hoặc gọi shop số 0912345678/)
  const leg = finalizeProductMeasureReply({
    message:
      'Dạ phần số đo chân ống quần bên em chưa thấy ghi trong thông tin sản phẩm.\nAnh cho em biết chiều cao, cân nặng và anh hay mặc size gì để em tư vấn size nhé.',
    customerText: 'Chân ống quần rộng bao nhiêu shop',
    guidance: GUIDANCE,
    row: pants,
  })
  assert.doesNotMatch(leg, /chiều cao|hay mặc/)
  assert.match(leg, /0912345678/)
  const known = 'Áo size M dài 68 cm anh nhé.'
  const args = { message: known, customerText: 'áo dài bao nhiêu', guidance: GUIDANCE, row: { name: 'Áo khoác nam' } }
  assert.equal(finalizeProductMeasureReply(args), known)
  const other = 'Màu đen chưa có ạ. Anh cho em biết chiều cao, cân nặng nhé.'
  assert.equal(finalizeProductMeasureReply({ ...args, message: other, customerText: 'có màu đen không' }), other)
  const note = (text: string) => shopAnswerRulesPromptNote({ text, guidance: GUIDANCE, loginRequired: true, asksRealPhoto: false })
  assert.match(note('Chân ống quần rộng bao nhiêu shop'), /Khách hỏi số đo/)
  assert.equal(note('mẫu này màu gì đẹp'), '')
})

const MEN = { name: 'Quần cargo nam ống thẳng Mỹ', categoryL1: 'Thời trang Nam', categoryL2: 'Quần dài Nam' }
const G1921 = ['28', '29', '30', '31', '32', '33', '34', '36', '38']
const pantsOf = (text: string, sizes = G1921, context: typeof MEN & { knownWeightKg?: number } = MEN) =>
  resolveFashionSizeRecommendation(text, sizes, context).numericPants

test('quần nam size số: quy đổi S 28–29, M 30–31, L 32–33, XL 34–36', () => {
  assert.deepEqual(pantsOf('Sz L tương ứng với sz 30 hay 31 shop')?.sizes, ['32', '33'])
  assert.deepEqual(pantsOf('Sz L\nVì bảng sz là sz số nên kb chọn 30 hay 31')?.sizes, ['32', '33'])
  assert.deepEqual(pantsOf('mình hay mặc size S')?.sizes, ['28', '29'])
  assert.deepEqual(pantsOf('size M')?.sizes, ['30', '31'])
  assert.deepEqual(pantsOf('size XL')?.sizes, ['34', '36'])
  assert.deepEqual(pantsOf('size L', ['30 【Vòng eo 2 feet 3 】', '32 【Vòng eo 2 feet 5 】'])?.sizes, ['32'])
  const result = resolveFashionSizeRecommendation('Sz L tương ứng với sz 30 hay 31 shop', G1921, MEN)
  assert.match(fashionSizeRecommendationPrompt(result), /Size L tương đương khoảng size 32 hoặc 33.*tham khảo/)
})

test('quần nam size số: có cân nặng thì theo số kg quần shop ghi, không theo size chữ', () => {
  assert.deepEqual(pantsOf('1m72 65 kg sz nào shop')?.sizes, ['30', '31'])
  assert.deepEqual(pantsOf('nặng 57 kg mặc size nào')?.sizes, ['29'])
  assert.deepEqual(pantsOf('72kg mặc size gì')?.sizes, ['32'])
  assert.deepEqual(pantsOf('1m72 65 kg\nSz L tương ứng với sz 30 hay 31 shop')?.sizes, ['30', '31'])
  const known = { ...MEN, knownWeightKg: 65 }
  assert.deepEqual(pantsOf('Sz L tương ứng với sz 30 hay 31 shop', G1921, known)?.sizes, ['30', '31'])
  assert.deepEqual(pantsOf('kb chọn 30 hay 31', G1921, known)?.sizes, ['30', '31'])
  assert.deepEqual(pantsOf('còn size 33 không', G1921, known)?.askedNumbers, ['33'])
  assert.equal(pantsOf('còn size 33 không', G1921, known)?.byWeightKg, null)
  assert.equal(pantsOf('quần vải dày hay mỏng', G1921, known), undefined)
  const prompt = fashionSizeRecommendationPrompt(resolveFashionSizeRecommendation('Sz L là 30 hay 31', G1921, known))
  assert.match(prompt, /65 kg, hợp size 30 hoặc 31/)
  const heavy = resolveFashionSizeRecommendation('mình nặng 125 kg', G1921, MEN)
  assert.deepEqual(heavy.numericPants?.sizes, [])
  assert.match(fashionSizeRecommendationPrompt(heavy), /không có size khớp/)
})

test('mẫu tự ghi kg thì dùng kg của mẫu đó, số gõ nhầm thì dùng khoảng chung', () => {
  const own = ['30 phù hợp 55-60 kg', '31 phù hợp 60-65 kg', '32 phù hợp 66-70 kg']
  assert.deepEqual(pantsOf('65 kg mặc size nào', own)?.sizes, ['31'])
  assert.deepEqual(pantsOf('63 kg mặc size nào', ['30 Phù hợp 120-65 kg', '31 Phù hợp 65-70 kg'])?.sizes, ['30'])
})

test('quần nam size số: khách nói thẳng số thì giữ số đó, trên XL không tự đoán', () => {
  const direct = resolveFashionSizeRecommendation('còn size 31 không', G1921, MEN)
  assert.deepEqual(direct.numericPants?.letters, [])
  assert.match(fashionSizeRecommendationPrompt(direct), /size số 31/)
  const big = resolveFashionSizeRecommendation('mình mặc size XXL', G1921, MEN)
  assert.deepEqual(big.numericPants?.sizes, [])
  assert.match(fashionSizeRecommendationPrompt(big), /vòng eo/)
})

test('không áp bảng quần nam cho quần nữ, giày, áo', () => {
  assert.equal(pantsOf('size L', ['26', '27', '30', '31'], { ...MEN, name: 'Quần jean nữ', categoryL1: 'Thời trang Nữ' }), undefined)
  assert.equal(pantsOf('size L', ['39', '40', '41'], { ...MEN, name: 'Giày da nam', categoryL2: 'Giày Nam' }), undefined)
  assert.equal(pantsOf('size L', ['S', 'M', 'L']), undefined)
  assert.equal(pantsOf('quần vải dày hay mỏng'), undefined)
})

test('AI nói «size L» cho quần size số thì thêm số quy đổi', () => {
  const result = resolveFashionSizeRecommendation('1m72 65 kg sz nào shop', G1921, MEN)
  assert.match(
    finalizeFashionSizeCustomerMessage('Anh mặc size L là vừa đẹp ạ.', result),
    /size L là vừa đẹp ạ\. Quần này chọn theo size số, nặng 65 kg hợp size 30 hoặc 31/
  )
  const ok = 'Anh 65 kg hợp size 30 hoặc 31 nhé, không cần lấy size L.'
  assert.equal(finalizeFashionSizeCustomerMessage(ok, result), ok)
})
