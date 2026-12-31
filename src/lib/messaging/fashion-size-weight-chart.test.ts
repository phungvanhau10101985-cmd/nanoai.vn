import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  enforceFashionSizeRecommendation,
  extractKnownCustomerFitInfo,
  fashionSizeRecommendationPrompt,
  resolveFashionSizeRecommendation,
} from '@/lib/messaging/fashion-size-recommendation'
import { readProductWeightChart, sizeLabelsWithKgForAi } from '@/lib/messaging/fashion-size-weight-chart'

const T9514 = ['2XL【150-170】', '3XL【170-190】', '4XL【190-220】', 'L【110-130】', 'M【90-110】', 'XL【130-150】']
const X7809 = ['170/M【Đề xuất 47.5-60kg 】', '175/L【Đề xuất 60-70kg 】', '180/XL【Khuyến nghị 70-80kg 】', '185/2XL【Khuyến nghị 80-90kg 】']
const W0924 = ['S 95-105 kg', 'M 105-115 kg', 'L 115-130 kg', 'XL 130-150 kg', '2XL 150-170 kg', '3XL 170-185 kg']
const X6951 = ['S (Cân nặng tham chiếu 80-90)', 'M (Cân nặng tham chiếu 91-100)', 'L (Cân nặng tham chiếu 101-110)', 'XL (Cân nặng tham chiếu 111-120)']
const Z7850 = ['M (cân nặng đề nghị 80 - 100 cân)', 'L (cân nặng đề nghị 100 - 115 cân)', 'XL (cân nặng đề nghị 115 - 135 cân)']

const sizeFor = (kg: number, sizes: string[], name = 'Áo khoác nam') =>
  resolveFashionSizeRecommendation(`mình nặng ${kg}kg mặc size gì`, sizes, { name, categoryL1: 'Thời trang Nam' })

test('8 ca thật từng khuyên lệch bảng của mẫu', () => {
  const cases: [string, number, string[], string][] = [
    ['T9514', 82, T9514, 'XXL'],
    ['X7809', 82, X7809, 'XXL'],
    ['W0924', 79, W0924, 'XXL'],
    ['L2473', 74, T9514, 'XL'],
    ['X6951', 58, X6951, 'XL'],
    ['E2080', 58, T9514, 'L'],
    ['N5175', 60, T9514, 'L'],
    ['Z7850', 60, Z7850, 'XL'],
  ]
  for (const [sku, kg, sizes, expected] of cases) {
    const result = sizeFor(kg, sizes)
    assert.equal(result.source, 'product', sku)
    assert.equal(result.status, 'exact', sku)
    assert.equal(result.recommendedSize, expected, sku)
  }
})

test('dặn AI đúng số kg của mẫu, không đọc số cân Trung Quốc', () => {
  const prompt = fashionSizeRecommendationPrompt(sizeFor(79, W0924))
  assert.match(prompt, /size 2XL dành cho 75–85 kg/)
  assert.doesNotMatch(prompt, /150|170/)
  assert.deepEqual(sizeLabelsWithKgForAi(W0924).slice(0, 2), ['S 47.5-52.5 kg', 'M 52.5-57.5 kg'])
  assert.deepEqual(sizeLabelsWithKgForAi(['170/M(50-60 kg)', '175/L(60-70 kg)']), ['170/M(50-60 kg)', '175/L(60-70 kg)'])
  assert.deepEqual(sizeLabelsWithKgForAi(['M', 'L', 'Size tùy chỉnh']), ['M', 'L', 'Size tùy chỉnh'])
})

test('kg thật thì giữ nguyên, không chia đôi', () => {
  assert.deepEqual(readProductWeightChart(['3XL vừa với 85-95kg', '4XL 95-105kg', '5XL 105-115kg']), [
    { size: '3XL', minKg: 85, maxKg: 95 },
    { size: '4XL', minKg: 95, maxKg: 105 },
    { size: '5XL', minKg: 105, maxKg: 115 },
  ])
})

test('các kiểu ghi khác trong kho', () => {
  const read = (sizes: string[]) => (readProductWeightChart(sizes) ?? []).map((r) => `${r.size}:${r.minKg}-${r.maxKg}`)
  assert.deepEqual(read(['M90-105jin, 2jin=1kg)', 'L105-115jin, 2jin=1kg)']), ['M:45-52.5', 'L:52.5-57.5'])
  assert.deepEqual(read(['XS (cân nặng đề nghị trong vòng 85 cân)', 'S (cân nặng đề nghị 85 - 95 cân)']), ['XS:0-42.5', 'S:42.5-47.5'])
  assert.deepEqual(read(['2XL [130 kg-150 kg]', '3XL [150 kg-160 kg]']), ['XXL:65-75', '3XL:75-80'])
  assert.deepEqual(read(['48/170 【Khuyến nghị 50-60 kg 】', '50/175 【đề nghị 60-68 kg 】']), ['48/170:50-60', '50/175:60-68'])
  assert.deepEqual(read(['M thích hợp cho 100-62.5kg', 'L thích hợp cho 125- 72.5kg']), ['M:50-62.5', 'L:62.5-72.5'])
  assert.deepEqual(read(['175/L（ 62.5-70kg ）', '180/XL ( 7-77.5kg )']), ['L:62.5-70', 'XL:70-77.5'])
  assert.deepEqual(read(['4XL (khuyến nghị 185-205)', 'L (khuyến nghị 50-62.5kg )', 'XL (khuyến nghị 62.5-72.5kg )']).slice(0, 1), ['4XL:92.5-102.5'])
})

test('số không phải cân nặng thì không đọc thành bảng cân', () => {
  assert.deepEqual(readProductWeightChart(['L(41-42)', 'M(39-40)', 'S(37-38)']), [])
  assert.equal(readProductWeightChart(['M（56-58cm）']), null)
  assert.equal(readProductWeightChart(['36-55L']), null)
  assert.equal(readProductWeightChart(['25 thích hợp (35-36 thước)', '26 Phù hợp (37-38 YARD)']), null)
  assert.equal(readProductWeightChart(['Chiều dài váy 115 (khuyến nghị là 150-155)', 'Chiều dài váy 120 (khuyến nghị là 156-160)']), null)
  assert.equal(readProductWeightChart(['170/M', '175/L']), null)
})

test('dòng gõ nhầm số không dùng để khuyên khách', () => {
  assert.deepEqual(readProductWeightChart(['170/M（ 50-60kg ）', '175/L (120- 570kg )', '180/XL ( 70-77.5kg )']), [
    { size: 'M', minKg: 50, maxKg: 60 },
    { size: 'XL', minKg: 70, maxKg: 77.5 },
  ])
})

test('hở nửa kg do làm tròn thì lấy size lớn hơn, ngoài bảng thì không đoán', () => {
  assert.equal(sizeFor(45.2, X6951, 'Áo sơ mi nữ').recommendedSize, 'M')
  assert.equal(sizeFor(85, X6951, 'Áo sơ mi nữ').recommendedSize, null)
})

test('mới có chiều cao thì xin cân nặng, không lấy bảng số đông', () => {
  const result = resolveFashionSizeRecommendation('mình cao 1m70', W0924, { name: 'Áo khoác nam', categoryL1: 'Thời trang Nam' })
  assert.equal(result.source, 'product')
  assert.equal(result.recommendedSize, null)
  assert.match(fashionSizeRecommendationPrompt(result), /Xin thêm cân nặng/)
})

test('khách đọc lại nhãn size thì không hiểu là cân nặng của khách', () => {
  const C7402 = ['S 95-110 kg', 'M 110-125 kg', 'L 125-140 kg', '5XL 210-230 kg']
  const quoted = resolveFashionSizeRecommendation('mình thấy để size S 95-110kg', C7402, { name: 'Quần cargo ống thẳng nam' })
  assert.notEqual(quoted.status, 'exact')
  assert.equal(extractKnownCustomerFitInfo(['mình thấy để size S 95-110kg']).weightKg, null)
  assert.equal(resolveFashionSizeRecommendation('mình nặng 56-59kg', C7402, { name: 'Quần cargo ống thẳng nam' }).recommendedSize, 'M')
})

test('khách hỏi size khác cho bao nhiêu kg thì không bị đổi thành size đang khuyên', () => {
  const J4461 = ['M-90-120 kg', 'L-120-140 kg', 'XL-140-160 kg', '2XL-160-180 kg', '3XL-180-200 kg']
  const result = resolveFashionSizeRecommendation('mình nặng 95kg\nsize M cho người bao nhiêu kg', J4461, { name: 'Quần thể thao nam' })
  assert.equal(result.recommendedSize, '3XL')
  const enforce = (ai: string) => enforceFashionSizeRecommendation(ai, result)
  for (const ai of [
    'Size M của mẫu này dành cho người khoảng 45–60 kg anh nhé. Với 95 kg thì anh mặc size 3XL là vừa.',
    'Dạ size M hơi chật, anh lấy size 3XL nhé.',
  ]) {
    assert.equal(enforce(ai), ai)
  }
  assert.equal(enforce('Dạ anh mặc size XL sẽ vừa ạ.'), 'Dạ anh mặc size 3XL sẽ vừa ạ.')
})

test('gọi size đúng chữ trên nút chọn của mẫu', () => {
  const result = sizeFor(79, W0924)
  assert.equal(enforceFashionSizeRecommendation('Anh lấy size 2XL là vừa.', result), 'Anh lấy size 2XL là vừa.')
  assert.equal(enforceFashionSizeRecommendation('Anh lấy size XL là vừa.', result), 'Anh lấy size 2XL là vừa.')
})

test('«90 ký» là cân nặng, không xin lại', () => {
  const B1163 = ['48/170 【Khuyến nghị 50-60 kg 】', '56/190 [Khuyến nghị 83-90 kg]', '58/195 [Khuyến nghị 91-98 kg]']
  const result = resolveFashionSizeRecommendation('Cao 177 näng 90 ký sai nào vừa shop', B1163, { name: 'Áo Khoác Dạ Nam' })
  assert.equal(result.weightKg, 90)
  assert.equal(result.recommendedSize, '56/190')
})

test('quần nam size số vẫn theo luật kg riêng', () => {
  const result = resolveFashionSizeRecommendation('mình nặng 62kg', ['28 phù hợp 50-55kg', '29 phù hợp 55-60kg', '30 phù hợp 60-65kg'], {
    name: 'Quần âu nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.deepEqual(result.numericPants?.sizes, ['30'])
  assert.equal(result.weightChartRow, undefined)
})
