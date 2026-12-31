import assert from 'node:assert/strict'
import test from 'node:test'
import {
  enforceFashionSizeRecommendation,
  extractKnownCustomerFitInfo,
  fashionSizeRecommendationPrompt,
  finalizeFashionSizeCustomerMessage,
  formatKnownCustomerFitPromptBlock,
  resolveFashionSizeRecommendation,
  sizeSignalTextFromRecentInbound,
} from './fashion-size-recommendation'

const CF2717_SIZES = [
  '170/M (55-62.5kg)',
  '175/L (62.5-70kg)',
  '180/XL (70-77.5kg)',
  '185/2XL (77.5-85kg)',
]

test('Cf2717: 168 cm and 72 kg deterministically resolves to XL', () => {
  const result = resolveFashionSizeRecommendation('Mình cao 168cm, nặng 72kg mặc size gì?', CF2717_SIZES)
  assert.equal(result.status, 'exact')
  assert.equal(result.heightCm, 168)
  assert.equal(result.weightKg, 72)
  assert.equal(result.recommendedSize, 'XL')
})

test('shared range edge is reported as boundary instead of guessed', () => {
  const result = resolveFashionSizeRecommendation('70kg mặc size nào?', CF2717_SIZES)
  assert.equal(result.status, 'boundary')
  assert.deepEqual(result.candidateSizes, ['L', 'XL'])
  assert.equal(result.recommendedSize, null)
})

test('post-processing replaces a conflicting AI size with the authoritative result', () => {
  const result = resolveFashionSizeRecommendation('168cm 72kg', CF2717_SIZES)
  assert.equal(
    enforceFashionSizeRecommendation('Dạ chị mặc size L sẽ vừa ạ.', result),
    'Dạ chị mặc size XL sẽ vừa ạ.'
  )
})

test('Chinese jin ranges are converted before matching', () => {
  const result = resolveFashionSizeRecommendation('Em nặng 52kg', ['M (90-105)', 'L (105-120)'])
  assert.equal(result.status, 'exact')
  assert.equal(result.source, 'product')
  assert.equal(result.recommendedSize, 'M')
})

const JACKET_MESSAGE =
  'Cao 1 m7, 87 kg. Kích thước thực tế của mình vòng ngực 112, bụng 105, ngang vai 51.5, tay 63'

test('missing product size chart uses the majority reference size', () => {
  const result = resolveFashionSizeRecommendation(JACKET_MESSAGE, [], {
    name: 'Áo khoác da B6127',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(result.source, 'reference')
  assert.equal(result.status, 'exact')
  assert.equal(result.heightCm, 170)
  assert.equal(result.weightKg, 87)
  assert.equal(result.recommendedSize, 'XXL')
  assert.match(fashionSizeRecommendationPrompt(result), /chuẩn tham khảo số đông/)
  assert.match(fashionSizeRecommendationPrompt(result), /hay mặc size gì/)
})

test('product measurement chart wins over the majority reference', () => {
  const result = resolveFashionSizeRecommendation(JACKET_MESSAGE, [], {
    name: 'Áo khoác da B6127',
    categoryL1: 'Thời trang Nam',
    productText: 'Size L ngực 96-102 vai 45-47. Size XL ngực 102-108 vai 47-49. Size XXL ngực 108-114 vai 49-51.',
  })
  assert.equal(result.source, 'product')
  assert.equal(result.recommendedSize, 'XXL')
})

test('reference size snaps to a size the product actually lists', () => {
  const result = resolveFashionSizeRecommendation('Cao 1 m7, 87 kg', ['S', 'M', 'L'], {
    name: 'Áo khoác nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(result.source, 'reference')
  assert.equal(result.referenceSize, 'XXL')
  assert.equal(result.recommendedSize, 'L')
})

test('refusal to guess size is replaced by the reference size and a usual-size question', () => {
  const result = resolveFashionSizeRecommendation(JACKET_MESSAGE, [], {
    name: 'Áo khoác da B6127',
    categoryL1: 'Thời trang Nam',
  })
  const out = finalizeFashionSizeCustomerMessage(
    'Dạ với số đo của anh thì mình chưa có bảng size khớp chắc chắn, nên em không dám chốt bừa size. Em sẽ kiểm tra lại bảng size thực tế của xưởng rồi báo anh.',
    result
  )
  assert.match(out, /size XXL/)
  assert.match(out, /hay mặc size gì/)
  assert.doesNotMatch(out, /không dám chốt|kiểm tra lại bảng size/)
})

test('height-number sizes stay numeric and do not invent S', () => {
  const sizes = ['170', '175', '180', '185', '190', '195']
  const result = resolveFashionSizeRecommendation('Cao 155cm nặng 51kg', sizes, { name: 'Áo sơ mi lụa' })
  assert.equal(result.source, 'product')
  assert.equal(result.status, 'exact')
  assert.equal(result.recommendedSize, '170')
  assert.doesNotMatch(result.recommendedSize ?? '', /^[SMLX]/)
  assert.match(fashionSizeRecommendationPrompt(result), /không phải S\/M\/L/)
  assert.equal(enforceFashionSizeRecommendation('Dạ mặc size S sẽ vừa.', result), 'Dạ mặc size 170 sẽ vừa.')
})

test('dash weight bands do not fall through to a population size', () => {
  const sizes = ['M-90-120kg', 'L-120-140kg', 'XL-140-160kg', '2XL-160-180kg']
  // Nhãn ghi «kg» nhưng là cân Trung Quốc: M 90-120 là 45–60 kg (cùng luật với `size-weight-vn.ts`).
  const result = resolveFashionSizeRecommendation('1m75 nặng 83kg', sizes, { name: 'Áo thun' })
  assert.equal(result.source, 'product')
  assert.equal(result.status, 'exact')
  assert.equal(result.recommendedSize, 'XXL')
  assert.equal(result.weightKg, 83)
  const outOfBand = resolveFashionSizeRecommendation('nặng 100kg', sizes, { name: 'Áo thun' })
  assert.equal(outOfBand.source, 'product')
  assert.equal(outOfBand.status, 'unknown')
  assert.equal(outOfBand.recommendedSize, null)
})

test('shoe size outside the listed range is not converted from foot cm', () => {
  const sizes = ['37', '38', '39', '40', '41', '42', '43', '44']
  const result = resolveFashionSizeRecommendation('Chân 30cm, size 47 được không?', sizes, { name: 'Giày nam' })
  assert.equal(result.source, 'product')
  assert.equal(result.status, 'unknown')
  assert.equal(result.recommendedSize, null)
  assert.ok(result.candidateSizes.includes('37'))
  assert.ok(result.candidateSizes.includes('44'))
  assert.equal(result.candidateSizes.includes('47'), false)
  const out = finalizeFashionSizeCustomerMessage('Dạ size 47 sẽ vừa chân 30cm.', result)
  assert.match(out, /size 37–44/)
  assert.doesNotMatch(out, /size 47/)
})

test('170x80 is read as height and weight', () => {
  const result = resolveFashionSizeRecommendation('170x80', ['L', 'XL', 'XXL', '3XL'], { name: 'Áo khoác' })
  assert.equal(result.heightCm, 170)
  assert.equal(result.weightKg, 80)
})

test('a named listed size is not replaced when the product has no body chart', () => {
  const result = resolveFashionSizeRecommendation('Size 4XL có vừa 1m80 95kg không?', ['M', 'L', 'XL', 'XXL', '3XL', '4XL'], {
    name: 'Áo bomber',
  })
  assert.equal(result.source, 'product')
  assert.equal(result.recommendedSize, '4XL')
  assert.equal(result.status, 'unknown')
  assert.match(fashionSizeRecommendationPrompt(result), /không kết luận vừa/)
})

test('usual worn size overrides the majority reference', () => {
  const result = resolveFashionSizeRecommendation('Cao 1m70 nặng 87kg, mình thường mặc size L', [], {
    name: 'Áo khoác nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(result.preferUsualSize, true)
  assert.equal(result.recommendedSize, 'L')
  assert.equal(result.askUsualSize, false)
  assert.match(fashionSizeRecommendationPrompt(result), /châu Á/)
  assert.match(fashionSizeRecommendationPrompt(result), /size L/)
  assert.doesNotMatch(fashionSizeRecommendationPrompt(result), /hay mặc size gì/)
})

test('a looser fit is one size above the size they usually wear', () => {
  const result = resolveFashionSizeRecommendation('mình hay mặc size L, muốn rộng hơn', ['S', 'M', 'L', 'XL'], {
    name: 'Áo khoác nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(result.preferUsualSize, true)
  assert.equal(result.usualSizeLooser, true)
  assert.equal(result.recommendedSize, 'XL')
})

test('a bare size reply is the size they usually wear', () => {
  const result = resolveFashionSizeRecommendation('XL', [], {
    name: 'Áo khoác nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(result.recommendedSize, 'XL')
  assert.equal(result.preferUsualSize, true)
})

test('asking whether a listed size fits is not treated as the size they wear', () => {
  const result = resolveFashionSizeRecommendation('Size 4XL có vừa 1m80 95kg không?', ['M', 'L', 'XL', 'XXL', '3XL', '4XL'], {
    name: 'Áo bomber',
  })
  assert.equal(result.preferUsualSize, undefined)
  assert.match(fashionSizeRecommendationPrompt(result), /không kết luận vừa/)
})

test('earlier height is kept when the latest line only has weight', () => {
  const text = sizeSignalTextFromRecentInbound('nặng 83kg', ['mình cao 1m75'])
  const result = resolveFashionSizeRecommendation(text, ['M-90-120kg', 'L-120-140kg'], { name: 'Áo' })
  assert.equal(result.heightCm, 175)
  assert.equal(result.weightKg, 83)
  assert.equal(sizeSignalTextFromRecentInbound('giá sao', ['nặng 83kg']), 'giá sao')
})

test('Unicode Vietnamese "size số đông" is never mangled into "size Mố đông"', () => {
  const result = resolveFashionSizeRecommendation('Cao 1m62 nặng 54kg', [], {
    name: 'Áo sơ mi nữ',
    categoryL1: 'Thời trang nữ',
  })
  assert.equal(result.status, 'exact')
  assert.equal(result.recommendedSize, 'M')
  assert.equal(
    enforceFashionSizeRecommendation('Chị tham khảo size M theo chuẩn size số đông ạ.', result),
    'Chị tham khảo size M theo chuẩn size số đông ạ.'
  )
  const finalized = finalizeFashionSizeCustomerMessage(
    'Em chưa có bảng size riêng nên không dám chốt size ạ.',
    result
  )
  assert.match(finalized, /chuẩn size số đông/)
  assert.doesNotMatch(finalized, /size Mố/i)
})

test('usual worn size with "là" ("Áo thun hay mặc là size xxl") is remembered when height/weight is repeated', () => {
  const direct = resolveFashionSizeRecommendation('Áo thun hay mặc là size xxl', ['M', 'L', 'XL', 'XXL'], {
    name: 'Áo khoác phao nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(direct.preferUsualSize, true)
  assert.equal(direct.recommendedSize, 'XXL')
  assert.equal(direct.askUsualSize, false)

  const combined = sizeSignalTextFromRecentInbound('Cao 1m68 nặng 85kg', [
    'Cao 1m68 nặng 85kg',
    'Áo thun hay mặc là size xxl',
  ])
  const afterRepeat = resolveFashionSizeRecommendation(combined, ['M', 'L', 'XL', 'XXL'], {
    name: 'Áo khoác phao nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(afterRepeat.preferUsualSize, true)
  assert.equal(afterRepeat.recommendedSize, 'XXL')
  assert.equal(afterRepeat.askUsualSize, false)
})

test('typo size choice ("nên mặc sizze 2XL hay 3 XL") keeps prior height/weight instead of dropping it', () => {
  const combined = sizeSignalTextFromRecentInbound('nên mặc sizze 2XL hay 3 XL', ['Mình cao 1,7m; nặng 85 kg'])
  const result = resolveFashionSizeRecommendation(combined, ['L', 'XL', 'XXL', '3XL'], {
    name: 'Áo khoác dạ nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(result.heightCm, 170)
  assert.equal(result.weightKg, 85)
  assert.equal(result.recommendedSize, 'XXL')
  assert.equal(result.preferUsualSize, undefined)
})

test('height-only product keeps height size when customer replies "2 xxl" after giving height/weight', () => {
  const combined = sizeSignalTextFromRecentInbound('2 xxl', ['Cao 1,8 nặng 90 kg'])
  const result = resolveFashionSizeRecommendation(combined, ['170', '175', '180', '185', '190', '195'], {
    name: 'Áo khoác phao nam',
    categoryL1: 'Thời trang Nam',
  })
  assert.equal(result.source, 'product')
  assert.equal(result.status, 'exact')
  assert.equal(result.recommendedSize, '180')
  assert.equal(result.askUsualSize, false)
  assert.equal(result.preferUsualSize, undefined)
})

test('extractKnownCustomerFitInfo remembers height, weight, usual size and shoe size across earlier turns', () => {
  const convA8796 = extractKnownCustomerFitInfo([
    'Mình quan tâm mẫu này "A8796", shop tư vấn cho mình nhé.',
    'cao 166 cm, nặng 67kg, thường mặc size M',
    'nhưng tôi định khoác ngoài áo vest',
    'nên cần biết số đo size M hoặc L',
  ])
  assert.deepEqual(convA8796, {
    heightCm: 166,
    weightKg: 67,
    usualApparelSize: 'M',
    shoeSizeEu: null,
  })

  const convB5601 = extractKnownCustomerFitInfo([
    'Tôi cao 1m70',
    '1m70, khoảng 68  kg',
    'Nhưng phải cọc à shop?',
    'Xem video thì lại là cổ bẻ?',
    'Nhưng kiểu trong video và kiểu ảnh chụp đang khác nhau. Vậy kiểu nào đúng shop ơi?',
  ])
  assert.deepEqual(convB5601, {
    heightCm: 170,
    weightKg: 68,
    usualApparelSize: null,
    shoeSizeEu: null,
  })

  const convShoes = extractKnownCustomerFitInfo([
    'Mình quan tâm mẫu này "Ci6693", shop tư vấn cho mình nhé.',
    'S41',
    'De có mềm ko em và đế bao nhieu cm',
  ])
  assert.equal(convShoes.shoeSizeEu, '41')

  const nonShoeNumbers = extractKnownCustomerFitInfo([
    'chị cần túi khoảng 40cm',
    'Tôi cọc 40%',
    'Đế cao 5cm',
  ])
  assert.equal(nonShoeNumbers.shoeSizeEu, null)

  const giftForOther = extractKnownCustomerFitInfo([
    'cao 166 cm, nặng 67kg, thường mặc size M',
    'Mình muốn mua tặng bố mình mẫu này',
  ])
  assert.deepEqual(giftForOther, {
    heightCm: null,
    weightKg: null,
    usualApparelSize: null,
    shoeSizeEu: null,
  })
})

test('height-only product does not inject "Chưa có chiều cao của khách. Hỏi chiều cao." once height is known', () => {
  const sizes = ['170', '175', '180', '185', '190', '195']
  const result = resolveFashionSizeRecommendation('Xem video thì lại là cổ bẻ?', sizes, {
    name: 'Áo khoác dạ nam B5601',
    categoryL1: 'Thời trang nam',
  })
  assert.match(fashionSizeRecommendationPrompt(result), /Chưa có chiều cao/)
  const known = { heightCm: 170, weightKg: 68, usualApparelSize: null, shoeSizeEu: null }
  assert.equal(fashionSizeRecommendationPrompt(result, known), '')
  const block = formatKnownCustomerFitPromptBlock(known, { isShoes: false, isBag: false, sizes })
  assert.match(block, /cao 170 cm, nặng 68 kg/)
  assert.match(block, /cỡ tương ứng 170/)
  assert.match(block, /KHÔNG hỏi lại chiều cao hay cân nặng/)
})

test('catalog measurement or smallest-size questions do not inject personal size override', () => {
  assert.equal(
    sizeSignalTextFromRecentInbound('Sz bé nhất là sz gì ạ', ['172 cm, nặng 69 kg vừa sz gì ạ']),
    'Sz bé nhất là sz gì ạ'
  )
  assert.equal(
    sizeSignalTextFromRecentInbound('nên cần biết số đo size M hoặc L', [
      'cao 166 cm, nặng 67kg, thường mặc size M',
    ]),
    'nên cần biết số đo size M hoặc L'
  )
})
