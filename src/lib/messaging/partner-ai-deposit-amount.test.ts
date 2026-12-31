import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildDepositContext,
  depositPromptNote,
  depositQuantityFromText,
  finalizeDepositReply,
} from './partner-ai-deposit-amount'

const GUIDANCE =
  'Mọi đơn đều đặt cọc. Tiền cọc một phần tính trên giá trị hàng sau giảm giá (không gồm phí giao hàng): đơn dưới 1.400.000đ chuyển trước 20%; đơn từ 1.400.000đ trở lên chuyển trước 30%.'

const context = (price: string, sku = 'B7204', threadBodies: string[] = [], product_info_json: unknown = null) =>
  buildDepositContext({ row: { sku, price_hint: price, product_info_json }, threadBodies })
const note = (price: string, text = 'cọc bao nhiêu', guidance = GUIDANCE) =>
  depositPromptNote({ guidance, deposit: context(price), text })
const check = (message: string, price = '1.070.000đ', customerText = 'cọc bao nhiêu', threadBodies: string[] = []) =>
  finalizeDepositReply({ message, guidance: GUIDANCE, deposit: context(price, 'B7204', threadBodies), customerText })

test('ca thật B7204: 1.070.000đ là cọc 20% 214.000đ, không phải 30% 321.000đ', () => {
  assert.equal(
    check('Giá 1.070.000đ, đơn này cọc trước 30% (321.000đ), phần còn lại thanh toán khi nhận hàng.'),
    'Giá 1.070.000đ, đơn này cọc trước 20% (214.000đ), phần còn lại thanh toán khi nhận hàng.'
  )
})

test('ca thật T1442: mẫu 1.550.000đ mà nói mốc dưới 1.400.000đ cọc 20%', () => {
  assert.equal(
    check('Đơn dưới 1.400.000đ cần chuyển trước 20% tiền cọc, phần còn lại thanh toán khi nhận hàng.', '1.550.000đ'),
    'Mẫu này giá 1.550.000đ cần chuyển trước 30% (465.000đ) tiền cọc, phần còn lại thanh toán khi nhận hàng.'
  )
})

test('sửa cả số còn lại khi số cọc sai', () => {
  assert.equal(
    check('Túi giá 1.090.000đ, chị cọc trước 30% là 327.000đ, khi nhận thanh toán nốt 763.000đ.', '1.090.000đ'),
    'Túi giá 1.090.000đ, chị cọc trước 20% là 218.000đ, khi nhận thanh toán nốt 872.000đ.'
  )
})

test('câu kể cả hai mốc mà tính sai: giữ hai mốc, nói lại đúng số của mẫu', () => {
  assert.equal(
    check('Giá 1.070.000đ. Đơn dưới 1.400.000đ cọc 20%, từ 1.400.000đ trở lên cọc 30% (321.000đ).'),
    'Giá 1.070.000đ. Đơn dưới 1.400.000đ cọc 20%, từ 1.400.000đ trở lên cọc 30%. Mẫu này giá 1.070.000đ nên cọc 214.000đ ạ.'
  )
})

test('câu đúng giữ nguyên từng chữ', () => {
  const same: Array<[string, string, string?, string[]?]> = [
    ['Đơn 1.140.000đ bên em cọc trước 20% (228.000đ), phần còn lại anh thanh toán khi nhận hàng.', '1.140.000đ'],
    ['Đơn từ 1.400.000đ bên em nhận cọc trước 30% (khoảng 456.000đ), phần còn lại thanh toán khi nhận hàng.', '1.520.000đ'],
    ['Đơn nào cũng đặt cọc trước: đơn dưới 1.400.000đ cọc 20% (mẫu này 920.000đ nên cọc 184.000đ).', '920.000đ'],
    ['Đơn dưới 1.400.000đ cọc trước 20%, từ 1.400.000đ trở lên cọc 30% (tính trên giá sau giảm).', '950.000đ'],
    ['Mọi đơn đều cọc trước 20% (đơn dưới 1.400.000đ) hoặc 30% (từ 1.400.000đ).', '950.000đ'],
    ['Chị cọc trước 20% là 218.000đ, khi nhận thanh toán nốt 872.000đ cộng phí giao hàng.', '1.090.000đ'],
    ['Chị cũng có thể chọn thanh toán trước 100% gồm cả phí giao hàng khi đặt cọc ạ.', '1.090.000đ'],
    // Giá sau giảm khách đọc trên web.
    ['Giá 1.024.000đ là giá sau giảm, cọc 20% tính trên giá này là 204.800đ, thanh toán nốt 819.200đ.', '1.090.000đ'],
    ['Dạ cọc 204.800đ ạ.', '1.090.000đ', 'vậy cọc bao nhiêu', ['Sao web giảm giá từ 1090 còn 1024 mà e']],
    // Hai cái thì tính trên tổng tiền hàng.
    ['Hai cái là 2.140.000đ, cọc trước 30% là 642.000đ.', '1.070.000đ', 'mua 2 cái cọc bao nhiêu'],
    ['Đơn từ 1.400.000đ cọc trước 30%, phần còn lại trả khi nhận.', '1.070.000đ', 'mình lấy 2 cái'],
    // Đơn đã đặt thì theo đơn, không theo mẫu đang xem.
    ['Dạ em đã nhận cọc 2.000.000đ cho đơn DH9001 ạ.', '1.070.000đ'],
    ['Đơn DH9002 cọc 224.000đ ạ.', '1.550.000đ'],
    ['Mẫu này giá 1.070.000đ, ship 30.000đ ạ.', '1.070.000đ'],
  ]
  for (const [message, price, text, thread] of same) assert.equal(check(message, price, text, thread), message)
})

test('chưa rõ mẫu hoặc shop không ghi mức cọc thì không đoán', () => {
  const message = 'Đơn này cọc trước 30% (321.000đ) ạ.'
  assert.equal(finalizeDepositReply({ message, guidance: GUIDANCE, deposit: null, customerText: '' }), message)
  assert.equal(
    finalizeDepositReply({ message, guidance: 'Shop không cần cọc.', deposit: context('1.070.000đ'), customerText: '' }),
    message
  )
  assert.equal(depositPromptNote({ guidance: 'Shop bán online.', deposit: context('1.070.000đ'), text: 'cọc' }), '')
  assert.equal(note(''), '')
  assert.equal(note('1.070.000đ', 'đơn DH9001 cọc chưa'), '')
})

test('ghi chú cho AI: đúng mốc 1.400.000đ, mức tối thiểu, nhiều cái', () => {
  assert.match(note('1.070.000đ'), /mẫu B7204, giá 1\.070\.000đ, cọc 20% là 214\.000đ/)
  assert.match(note('1.399.000đ'), /cọc 20% là 279\.800đ/)
  assert.match(note('1.400.000đ'), /cọc 30% là 420\.000đ/)
  assert.match(note('430.000đ'), /cọc 100\.000đ \(mức tối thiểu/)
  assert.match(note('500.000đ'), /cọc 20% là 100\.000đ/)
  assert.match(note('430.000đ', 'cọc', `${GUIDANCE} Cọc tối thiểu 50.000đ.`), /cọc 20% là 86\.000đ/)
  assert.match(note('1.070.000đ', 'mua 2 cái cọc bao nhiêu'), /Khách hỏi 2 cái: tiền hàng 2\.140\.000đ, cọc 30% là 642\.000đ/)
})

test('giá khác nhau theo màu: đưa số cọc của từng màu', () => {
  const info = {
    variants: {
      price_pairs: [
        { color: 'Đen', size: 'M', price: 1_350_000 },
        { color: 'Đen', size: 'L', price: 1_350_000 },
        { color: 'Hạt dẻ', size: 'M', price: 1_450_000 },
      ],
    },
  }
  const deposit = context('1.350.000đ', 'X7284', [], info)
  const text = depositPromptNote({ guidance: GUIDANCE, deposit, text: 'cọc bao nhiêu' })
  assert.match(text, /giá 1\.350\.000đ \(Đen\) thì cọc 20% là 270\.000đ; giá 1\.450\.000đ \(Hạt dẻ\) thì cọc 30% là 435\.000đ/)
  const reply = 'Màu hạt dẻ giá 1.450.000đ, cọc 30% là 435.000đ ạ.'
  assert.equal(finalizeDepositReply({ message: reply, guidance: GUIDANCE, deposit, customerText: 'màu hạt dẻ' }), reply)
})

test('khách nêu giá sau giảm trên web thì có sẵn số cọc theo giá đó', () => {
  const build = (body: string) =>
    buildDepositContext({ row: { sku: 'I5878', price_hint: '1.090.000đ' }, threadBodies: [body], customerBodies: [body] })
  const sale = build('Sao web giảm giá từ 1090 còn 1024 mà e')
  assert.equal(sale.salePrice, 1_024_000)
  const text = depositPromptNote({ guidance: GUIDANCE, deposit: sale, text: 'vậy cọc bao nhiêu' })
  assert.match(text, /giá 1\.090\.000đ, cọc 20% là 218\.000đ/)
  assert.match(text, /giá sau giảm trên web 1\.024\.000đ: cọc 20% là 204\.800đ/)
  // Khách trả giá thì không phải giá trên web.
  assert.equal(build('giảm cho chị còn 900k nhé').salePrice, null)
  assert.equal(build('mẫu này giá bao nhiêu').salePrice, null)
})

test('số lượng khách nói', () => {
  assert.equal(depositQuantityFromText('mua 2 cái cọc bao nhiêu'), 2)
  assert.equal(depositQuantityFromText('lấy hai áo nhé'), 2)
  assert.equal(depositQuantityFromText('lấy cả hai mẫu'), 0)
  for (const text of ['cọc bao nhiêu', 'đặt 1 cái', 'giày size 38 đôi này', 'cao 1m72 cái này vừa không']) {
    assert.equal(depositQuantityFromText(text), 1, text)
  }
})
