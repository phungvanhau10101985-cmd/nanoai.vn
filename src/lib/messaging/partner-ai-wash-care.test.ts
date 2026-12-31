import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildWashCareContext,
  finalizeWashCareReply,
  inboundTextAsksWashCare,
  materialCareAdvice,
  statedWashCare,
  washCarePromptNote,
} from './partner-ai-wash-care'

const PUFFER = { name: 'Áo Khoác Phao Nam Cotton Dáng Rộng Có Mũ Trùm Đầu', material_note: 'nan', category_l1: 'Thời trang Nam' }
const LAMB = { name: 'Áo khoác da cừu dài nữ', material_note: 'Da cừu thật, lông vũ', category_l1: 'Thời trang Nữ' }
const reply = (message: string, row: Parameters<typeof materialCareAdvice>[0] = PUFFER) =>
  finalizeWashCareReply({ message, care: buildWashCareContext([row], '') })

test('nhận ra khách hỏi giặt, rửa, vệ sinh', () => {
  for (const text of [
    'có giặt máy được không',
    'co giat may dc ko',
    'Đá này giặt máy bình thường đc ko',
    'bộ nhung đen này giặt có bị dính lông không ạ',
    'Có dễ bị bai và xù khi giặt ko ạ',
    'giặt rồi có bị mất phom đứng ko',
    'dép lót lông có rửa nước dc ko ??',
    'túi này vệ sinh thế nào shop',
    'cách bảo quản áo da',
    'áo này có cần ủi không',
  ])
    assert.equal(inboundTextAsksWashCare(text), true, text)
  for (const text of [
    'áo này còn size L không',
    'Mình đã giặt thì áo bị phai màu',
    'Ko phai màu nay',
    'chất vải gì vậy shop',
    'nhà vệ sinh ở đâu',
    'giật mình vì giá',
    'Phai cọc tiền á',
  ])
    assert.equal(inboundTextAsksWashCare(text), false, text)
})

test('dữ liệu mẫu: chỉ lấy câu về giặt, vệ sinh, bỏ cách làm vải ở xưởng', () => {
  assert.equal(
    statedWashCare([{ description: 'Áo khoác phao nam cotton dày dặn, ấm áp. Giá: 1070000đ.', consult_note: '{"product_info":{"sku":"B7204"}}' }]),
    ''
  )
  assert.equal(
    statedWashCare([{ description: 'Da PU mềm. Lưu ý: không giặt máy, chỉ lau nhẹ bằng khăn ẩm. Dễ vệ sinh' }]),
    'Lưu ý: không giặt máy, chỉ lau nhẹ bằng khăn ẩm. Dễ vệ sinh'
  )
  assert.equal(
    statedWashCare([{ product_info_json: { specifications: { note: 'Giữ form tốt\nHướng dẫn giặt: giặt tay hoặc giặt máy nhẹ với túi giặt' } } }]),
    'Hướng dẫn giặt: giặt tay hoặc giặt máy nhẹ với túi giặt'
  )
  for (const description of [
    'Quần cotton giặt mềm, nhẹ và thoáng',
    'Bề mặt vải denim xử lý giặt cát tạo hiệu ứng mài nhẹ',
    'Quần jean nam phong cách giặt nước cổ điển',
    'Vải denim được giặt nước, mài bạc màu',
  ])
    assert.equal(statedWashCare([{ description }]), '', description)
})

test('chưa ghi thì chọn cách giặt theo chất liệu, chất dễ hỏng xét trước', () => {
  const pick = (name: string, material_note = '', category_l1 = 'Thời trang Nữ', description = '') =>
    materialCareAdvice({ name, material_note, category_l1, description })
  const cases: Array<[ReturnType<typeof pick>, RegExp, boolean, boolean]> = [
    [pick('Áo khoác phao nam cotton', 'nan'), /Áo phao bông/, false, false],
    [pick('Áo khoác dáng dài', 'Da cừu thật, lông vũ'), /^Đồ da/, true, true],
    [pick('Áo khoác da nam cổ đứng', 'Da PU'), /^Đồ da|da PU/, true, true],
    [pick('Áo phao lông vũ nữ', ''), /lông vũ/, true, false],
    [pick('Áo măng tô nam', 'Vải lụa tơ tằm, lót polyester'), /giặt khô/, true, false],
    [pick('Váy lụa hai dây', ''), /giặt tay nhẹ/, true, false],
    [pick('Áo len cổ lọ', ''), /len dạ/, true, false],
    [pick('Quần jean nữ ống đứng', 'Vải cotton denim'), /denim/, false, false],
    [pick('Quần dài nam', 'Cotton giặt mềm (washed cotton)'), /cotton/, false, false],
    [pick('Áo gió nam', 'Polyester'), /tổng hợp/, false, false],
    [pick('Váy dạ hội nữ dáng ôm'), /Lần đầu nên lộn trái/, false, false],
    [pick('Dép sandal nữ xỏ ngón', 'EVA', 'Giày dép Nữ'), /^Mẫu này thì lau/, true, true],
    [pick('Bộ đồ nữ cao cấp'), /Lần đầu nên lộn trái/, false, false],
    [pick('Giày cao gót nữ gót thô', 'Da thật (da bò)', 'Giày dép Nữ'), /lau bằng khăn/, true, true],
    [pick('Giày búp bê nữ', 'Da lộn', 'Giày dép Nữ'), /bàn chải mềm theo một chiều/, true, true],
    [pick('Dép bông đi trong nhà', 'Vải bông, đế cao su', 'Giày dép Nữ'), /Phần vải thì giặt tay/, true, false],
  ]
  for (const [advice, text, noMachine, noWater] of cases) {
    assert.match(advice.text, text)
    assert.equal(Boolean(advice.noMachine), noMachine, advice.text)
    assert.equal(Boolean(advice.noWater), noWater, advice.text)
  }
  // «Mềm như lụa», «màu da», «đa dạng» không phải chất liệu.
  assert.match(pick('Áo thun cotton mềm như lụa màu da').text, /cotton/)
  assert.match(pick('Áo sơ mi', '', 'Thời trang Nam', 'Phối đồ đa dạng, vải polyester').text, /tổng hợp/)
})

test('B7204: hướng dẫn theo chất liệu thì giữ nguyên, không đẩy qua Zalo', () => {
  const ok = 'Mẫu áo phao này giặt máy được anh nhé, anh lộn trái, cho vào túi giặt, để chế độ nhẹ với nước lạnh.\nAnh cho em biết chiều cao, cân nặng (kg) để em chốt size nhé.'
  assert.equal(reply(ok), ok)
  const out = reply('Dạ mẫu này shop chưa ghi cách giặt ạ. Anh nhắn Zalo 0912345678 để nhân viên hỏi xưởng giúp anh nhé.')
  assert.doesNotMatch(out, /zalo|chưa ghi|xưởng/i)
  assert.match(out, /^Dạ áo phao bông thì giặt tay nhẹ là tốt nhất, .* ạ\.$/)
})

test('áo da, lông vũ, lụa: AI bảo giặt máy thì bỏ, nói cách an toàn', () => {
  const out = reply('Áo này giặt máy bình thường chị nhé.\nMẫu có màu đen và hạt dẻ.', LAMB)
  assert.match(out, /^Dạ đồ da thì không giặt nước, không giặt máy.*\nMẫu có màu đen và hạt dẻ\.$/)
  const safe = 'Áo da cừu thì không nên giặt máy chị nhé, chị lau bằng khăn mềm hơi ẩm rồi để khô nơi thoáng.'
  assert.equal(reply(safe, LAMB), safe)
  assert.doesNotMatch(reply('Chị giặt tay với nước lạnh nhé. Chị lau khăn ẩm cũng được.', LAMB), /giặt tay/)
})

test('mẫu có ghi thì câu ghi thắng chất liệu', () => {
  const wash = { ...PUFFER, name: 'Váy lụa', description: 'Có thể giặt máy, nhanh khô.' }
  const ok = 'Mẫu này giặt máy được chị nhé, chị để chế độ nhẹ.'
  assert.equal(reply(ok, wash), ok)
  assert.match(washCarePromptNote(buildWashCareContext([wash], '')), /Dữ liệu mẫu ghi: «Có thể giặt máy, nhanh khô»/)
  const wipe = { ...PUFFER, name: 'Quần cotton', description: 'Không giặt máy, chỉ lau nhẹ bằng khăn ẩm.' }
  assert.equal(reply('Mẫu này giặt máy được chị nhé. Chị lau bằng khăn ẩm là sạch ạ.', wipe), 'Chị lau bằng khăn ẩm là sạch ạ.')
  assert.equal(reply('Quần giá 1.130.000đ.', wipe), 'Dạ mẫu này ghi: Không giặt máy, chỉ lau nhẹ bằng khăn ẩm.\nQuần giá 1.130.000đ.')
})

test('AI bỏ qua câu hỏi giặt thì máy trả lời thay', () => {
  assert.match(reply('Quần có size XS–XL, giá 1.130.000đ.', { name: 'Quần jean nữ', material_note: 'Cotton denim' }), /^Dạ chất denim thì lộn trái, .* ạ\.\nQuần có size/)
})

test('ghi chú cho AI: trả lời luôn, không mời Zalo', () => {
  const note = washCarePromptNote(buildWashCareContext([PUFFER], ''))
  assert.match(note, /hướng dẫn theo chất liệu.*Áo phao bông/)
  assert.match(note, /không mời Zalo/)
  assert.equal(washCarePromptNote(null), '')
})

test('chưa rõ mẫu: khách nói chất liệu thì hướng dẫn luôn, không thì xin ảnh', () => {
  assert.match(washCarePromptNote(buildWashCareContext([], 'bộ nhung đen này giặt có bị dính lông không ạ')), /giặt tay nhẹ/)
  assert.match(washCarePromptNote(buildWashCareContext([], 'cách bảo quản áo da')), /đồ da|da thật/i)
  const unknown = buildWashCareContext([], 'có giặt máy được không')
  assert.equal(unknown.advice, null)
  assert.match(washCarePromptNote(unknown), /xin ảnh hoặc mã mẫu/)
  const ask = 'Chị gửi em ảnh hoặc mã mẫu, em xem chất liệu rồi chỉ cách giặt nhé.'
  assert.equal(finalizeWashCareReply({ message: ask, care: unknown }), ask)
})

test('không hỏi giặt hoặc trả lời tiếng khác thì không đụng vào', () => {
  const message = 'Mẫu này giặt máy được anh nhé.'
  assert.equal(finalizeWashCareReply({ message, care: null }), message)
  assert.equal(reply('You can machine wash this.', LAMB), 'You can machine wash this.')
})
