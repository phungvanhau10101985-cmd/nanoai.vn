import assert from 'node:assert/strict'
import test from 'node:test'
import {
  fashionSizeRecommendationPrompt,
  finalizeFashionSizeCustomerMessage,
  resolveFashionSizeRecommendation,
} from './fashion-size-recommendation'
import { readProductWeightChart } from './fashion-size-weight-chart'

const A8324 = ['170/M(50-60 kg)', '175/L(60-70 kg)', '180/XL(70-78 kg)', '185/2XL(78-85 kg)']
const T2123 = ['S (80 - 110 cân)', 'M (100 - 130 cân)', 'L (125 - 145 cân)', 'XL (140 - 165 cân)']
const B1163 = ['54/185 [Đề nghị 75-83 kg]', '56/190 [Đề nghị 83-90 kg]', '58/195 [Đề nghị 90-98 kg]']
const COAT = { name: 'Áo khoác nam dáng dài', categoryL1: 'Thời trang Nam' }

test('cân nặng nằm giữa hai size của mẫu thì chốt size lớn hơn', () => {
  for (const [text, sizes, size, others] of [
    ['cao 168 cm, cân nặng 70 kg', A8324, 'XL', ['L']],
    ['1m65, 70kg mặc sz gì', T2123, 'XL', ['L']],
    ['Cao 177 nặng 90 ký sai nào vừa shop', B1163, '58/195', ['56/190']],
  ] as const) {
    const result = resolveFashionSizeRecommendation(text, [...sizes], COAT)
    assert.equal(result.betweenPick?.size, size)
    assert.deepEqual(result.betweenPick?.others, others)
    assert.equal(result.askUsualSize, false)
    const prompt = fashionSizeRecommendationPrompt(result)
    assert.ok(prompt.includes(`Shop chốt luôn size ${size}`))
    assert.match(prompt, /không vừa được đổi size 1 lần/)
    assert.doesNotMatch(prompt, /Không chốt một size/)
  }
})

test('ba size chồng nhau thì lấy size kế trên size nhỏ nhất', () => {
  const sizes = ['XL(140-160)', '2XL(150-170)', '3XL(160-190)', 'L(130-140)']
  const pick = resolveFashionSizeRecommendation('80kg', sizes, COAT).betweenPick
  assert.equal(pick?.size, '2XL')
  assert.deepEqual(pick?.others, ['XL', '3XL'])
})

test('mẫu không có bảng thì chốt size lớn hơn theo chuẩn tham khảo', () => {
  const result = resolveFashionSizeRecommendation('63kg mặc size nào', ['S', 'M', 'L', 'XL'], COAT)
  assert.equal(result.betweenPick?.size, 'L')
  assert.match(fashionSizeRecommendationPrompt(result), /nói rõ là tham khảo/)
  assert.equal(
    finalizeFashionSizeCustomerMessage('Anh cho em chiều cao, cân nặng (kg) và size áo anh hay mặc để em chốt size đúng nhé.', result),
    'Với 63 kg thì anh lấy size L cho thoải mái nhé, tham khảo theo chuẩn size số đông.'
  )
  // Size lớn hơn không có trong mẫu thì lấy size nhỏ cũng khớp.
  assert.equal(resolveFashionSizeRecommendation('nặng 72kg', ['S', 'M', 'L'], COAT).betweenPick?.size, 'L')
  // Cả hai size đều không có trong mẫu thì không chốt.
  assert.equal(resolveFashionSizeRecommendation('1m80 nặng 82 kg', ['S', 'M'], COAT).betweenPick, undefined)
})

test('khách nói size hay mặc thì theo size đó', () => {
  const result = resolveFashionSizeRecommendation('cao 168 cm, nặng 70 kg\nanh hay mặc size L', A8324, COAT)
  assert.equal(result.recommendedSize, 'L')
  assert.equal(result.betweenPick, undefined)
})

test('cân nặng không nằm giữa hai size thì vẫn như cũ', () => {
  const result = resolveFashionSizeRecommendation('168cm 72kg', A8324, COAT)
  assert.equal(result.recommendedSize, 'XL')
  assert.equal(result.betweenPick, undefined)
  assert.equal(result.askUsualSize, true)
})

test('AI hỏi lại, quên chốt hoặc khuyên size nhỏ hơn thì đưa về size đã chọn', () => {
  const result = resolveFashionSizeRecommendation('cao 168 cm, cân nặng 70 kg', A8324, COAT)
  const send = (ai: string) => finalizeFashionSizeCustomerMessage(ai, result)
  assert.equal(send('Anh hay mặc size gì để em chốt size chuẩn cho anh nhé?'), 'Với 70 kg thì anh lấy size XL cho thoải mái nhé.')
  assert.equal(send('Dạ anh lấy size L là vừa ạ.'), 'Dạ anh lấy size XL là vừa ạ.')
  assert.equal(send('Áo lót lông vũ, giữ ấm tốt.'), 'Với 70 kg thì mình lấy size XL cho thoải mái nhé. Áo lót lông vũ, giữ ấm tốt.')
  for (const ok of [
    'Với 70 kg anh lấy size XL nhé, không vừa được đổi size 1 lần.',
    '70 kg nằm giữa size L và XL, anh lấy size XL cho thoải mái.',
    'Size L dành cho 60–70 kg anh nhé.',
    'Anh mặc size L sẽ hơi chật.',
  ]) {
    assert.equal(send(ok), ok)
  }
})

test('tin mới không hỏi size thì không tự chèn câu chốt size', () => {
  const result = resolveFashionSizeRecommendation('nặng 70 kg\nchất lượng cao không', A8324, COAT)
  assert.equal(finalizeFashionSizeCustomerMessage('Áo lót lông vũ, giữ ấm tốt.', result), 'Áo lót lông vũ, giữ ấm tốt.')
})

test('«4x L», «2 X L» cách chữ không bị đọc thành L; «dưới 120 kg» là cân Trung Quốc', () => {
  const chart = readProductWeightChart(['M (90 - 105 cân)', 'L (105 - 120 cân)', 'XL (120 - 140 cân)', 'Nữ 2 X L (đề nghị 140 - 160 cân)', '4x L 180-200 cân'])
  assert.deepEqual(chart?.map((row) => row.size), ['M', 'L', 'XL', 'XXL', '4XL'])
  const upTo = readProductWeightChart(['L-[60-68 kg được đề xuất]', '2XL-[Đề xuất 75-83 kg]', 'M-[Khuyến nghị dưới 120 kg]'])
  assert.deepEqual(upTo?.find((row) => row.size === 'M'), { size: 'M', minKg: 0, maxKg: 60 })
})
