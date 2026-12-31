import assert from 'node:assert/strict'
import test from 'node:test'

import {
  footLengthCmFromText,
  footLengthWithoutProductPrompt,
  shoeSizeForFootLength,
} from './fashion-size-foot-length'
import {
  extractKnownCustomerFitInfo,
  fashionSizeRecommendationPrompt,
  finalizeFashionSizeCustomerMessage,
  resolveFashionSizeRecommendation,
  sizeSignalTextFromRecentInbound,
} from './fashion-size-recommendation'
import {
  SIZE_GUIDE_SHOE_FEMALE_ROWS,
  SIZE_GUIDE_SHOE_MALE_ROWS,
} from '@/lib/partner-website/shop/partner-site-size-guide'

const MEN = { name: 'Giày Tây Buộc Dây Nam Da Bóng', categoryL1: 'Giày dép Nam' }
const WOMEN = { name: 'Giày búp bê nữ mũi tròn', categoryL1: 'Giày dép Nữ' }
const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i))
const A1669 = run(38, 45)
const pick = (text: string, sizes: string[], context: object = MEN) => resolveFashionSizeRecommendation(text, sizes, context)

test('đổi đúng từng dòng bảng size giày trên web, nam và nữ ra cùng số', () => {
  for (const [cm, size] of [...SIZE_GUIDE_SHOE_MALE_ROWS, ...SIZE_GUIDE_SHOE_FEMALE_ROWS]) {
    for (const edge of cm.split('–')) assert.equal(shoeSizeForFootLength(Number(edge.replace(',', '.'))), size, `${edge} cm`)
  }
  assert.equal(shoeSizeForFootLength(30), null)
  assert.equal(shoeSizeForFootLength(19), '30')
})

test('đọc chiều dài chân trong tin thật', () => {
  const cases: Array<[string, number]> = [
    ['Bàn chân dài 25,5cm đi size nào', 25.5],
    ['Tớ thường đi 39, chân khoảng 24cm', 24],
    ['255mm', 255 / 10],
    ['chân mình 240mm thì đi size 40 à shp', 24],
    ['Chân 23.2 nên đi 37 hay 38', 23.2],
    ['chiều dài chân tôi 25.5 là mua số mấy', 25.5],
    ['Chân mình nhỏ có thể đặt hàng sr nhỏ không -dài chân 22 à', 22],
    ['chân mình bé dài tầm 23cm, theo bảng size mẫu này thì là 38', 23],
    ['Chân dài 25cm ngang 9cm thì chọn size nào', 25],
    ['cỡ chân 24cm', 24],
    ['chân em có 23cm', 23],
    ['chân dài 25-25,5cm', 25.5],
    ['chan dai 25 ruoi', 25.5],
  ]
  for (const [text, cm] of cases) assert.equal(footLengthCmFromText(text), cm, text)
})

test('không nhầm số đo khác thành chiều dài bàn chân', () => {
  for (const text of [
    'vòng bắp chân 35cm',
    'cổ chân 23cm có vừa không',
    'boot vòng ống chân 30 cm',
    'chân váy dài 30cm',
    'Em chụp hình giày cao gót 22 cm cho coi',
    'Mình cần chiều cao từ 20cm trở lên',
    'chân đi size 38',
    'cao 168 nặng 70kg',
    'dài 30 cm, rộng 20 cm',
    'giày này 250k đúng không',
  ]) {
    assert.equal(footLengthCmFromText(text), null, text)
  }
})

test('A1669 và L1365: chân 25,5 cm là size 41, mẫu không có thì nói không có', () => {
  const a = pick('Bàn chân dài 25,5 cm', A1669)
  assert.equal(a.status, 'exact')
  assert.equal(a.recommendedSize, '41')
  const prompt = fashionSizeRecommendationPrompt(a)
  assert.match(prompt, /chân 25,5 cm là size 41/)
  assert.match(prompt, /đổi size 1 lần/)

  const l = pick('Bàn chân dài 25,5cm đi size nào', ['32', '45', '46', '47'])
  assert.equal(l.recommendedSize, null)
  assert.match(fashionSizeRecommendationPrompt(l), /KHÔNG có size 41, chỉ có size 32, 45–47/)
  const said = finalizeFashionSizeCustomerMessage('Chân dài 25,5cm thì anh đi size 41 là vừa nhé.', l)
  assert.equal(said, 'Dạ mẫu này không có size 41, hiện chỉ có size 32, 45–47 ạ. Theo bảng size của shop thì chân 25,5 cm tương đương size 41.')
  assert.equal(
    finalizeFashionSizeCustomerMessage('Chân dài 25,5cm thì anh đi size 41 là vừa, nhưng mẫu L1365 này không có size 41 anh ạ.', l),
    'Chân 25,5 cm tương đương size 41 theo bảng size của shop, nhưng mẫu L1365 này không có size 41 anh ạ.'
  )
  const v = finalizeFashionSizeCustomerMessage(
    'Chân 28 cm thường tương ứng size 44–45, mà mẫu này có size tới 45 nên anh vẫn chọn được ạ. Giày bám sân tốt.',
    pick('Chân anh 28 cm', run(35, 45))
  )
  assert.equal(v, 'Dạ mẫu này không có size 46, hiện chỉ có size 35–45 ạ. Theo bảng size của shop thì chân 28 cm tương đương size 46. Giày bám sân tốt.')
})

test('AI nêu hai size, báo lệch bảng hoặc hỏi lại size hay đi thì đưa về đúng bảng', () => {
  const say = (customer: string, reply: string, sizes = A1669, context: object = MEN) =>
    finalizeFashionSizeCustomerMessage(reply, pick(customer, sizes, context))
  assert.equal(
    say('Chân 25cm mang size nào', 'Chân 25cm thường tương đương size 40–41, mẫu có size 38–45. Anh hay đi size nào để em chốt cho chuẩn?'),
    'Chân 25cm thường tương đương size 40, mẫu có size 38–45.'
  )
  assert.equal(
    say('chân mình 240mm thì đi size 40 à shp', 'Đúng rồi anh, chân 240mm đi size 40 là chuẩn.'),
    'Chân 240mm đi size 38 là chuẩn.'
  )
  assert.equal(
    say('Chân 26,5cm', 'Chân 26,5cm thì anh đi size 43 là vừa ạ. Mẫu có size 36–45, chân bè thì lên size 44.', run(36, 45)),
    'Chân 26,5cm thì anh đi size 43 là vừa ạ. Mẫu có size 36–45, chân bè thì lên size 44.'
  )
  assert.equal(
    say('Chân 23.2 nên đi 37 hay 38', 'Chị thường đi size giày bao nhiêu để em tư vấn size chuẩn nhé?', run(35, 40), WOMEN),
    'Dạ chân 23,2 cm thì chị lấy size 37 theo bảng size của shop nhé.'
  )
})

test('khách nói size đang đi thì theo size đó, có báo thêm size trên bảng', () => {
  const usual = pick('Bàn chân dài 26 cm thì nên chọn size nào ? Tôi đang đi cỡ 41', A1669)
  assert.equal(usual.recommendedSize, '41')
  assert.match(fashionSizeRecommendationPrompt(usual), /đang đi size 41.*theo bảng shop là size 42/)
  assert.equal(pick('Thuong tôi đi 40 và 41 tùy loại giày, chiều dài bàn chân tôi 25cm', A1669).recommendedSize, '40')
  assert.equal(pick('hay mang giày số 37, chiều dài chân của tôi khoảng 23cm', run(34, 40), WOMEN).recommendedSize, '37')
})

test('chân bè, mu cao thì tăng 1 size; «chân bé» không phải chân bè', () => {
  assert.equal(pick('chân dài 25cm, mu chân cao', A1669).recommendedSize, '41')
  assert.equal(pick('chân mình bè, dài chân 25cm', A1669).recommendedSize, '41')
  assert.equal(pick('chân mình bé dài tầm 25cm', A1669).recommendedSize, '40')
  assert.equal(pick('chân không bè, dài chân 25cm', A1669).recommendedSize, '40')
})

test('chân bè: giữ câu nói đúng size trên bảng, chỉ sửa size khuyên lấy', () => {
  const wide = pick('chân dài 25cm mà chân bè thì lấy size mấy', A1669)
  for (const reply of [
    'Chân 25cm theo bảng size shop là size 40, nhưng chân bè nên anh lấy size 41 nhé.',
    'Chân 25cm là size 40, nhưng chân bè thì anh nên lấy size 41 cho thoải mái nhé.',
  ]) {
    assert.equal(finalizeFashionSizeCustomerMessage(reply, wide), reply)
  }
  assert.equal(finalizeFashionSizeCustomerMessage('Anh lấy size 40 nhé.', wide), 'Anh lấy size 41 nhé.')
})

test('chân dài hơn bảng thì không đoán số', () => {
  const big = pick('Chào mình muốn size lớn. Chiều dài chân 30cm', run(38, 48))
  assert.equal(big.status, 'unknown')
  assert.match(fashionSizeRecommendationPrompt(big), /dài hơn bảng.*không tự đoán số/)
})

test('nút size ghi kiểu khác vẫn đọc được', () => {
  const slippers = ['25 thích hợp (35-36 thước)', '26 Phù hợp (37-38 YARD)', '27 thích hợp (39-40 thước)']
  const s = pick('chân mình dài 23,5cm', slippers, { name: 'Dép bông đi trong nhà nữ', categoryL1: 'Giày dép Nữ' })
  assert.equal(s.recommendedSize, '37')
  assert.match(fashionSizeRecommendationPrompt(s), /nút size 26, dành cho chân size 37/)
  const leather = ['Cỡ giày da 39 [chiều dài bàn chân 245]', '40 bằng giày thể thao cỡ 41', '41 Không đổi']
  assert.deepEqual(pick('dài chân 25cm', leather).footSize?.listed, ['39', '40', '41'])
  const kid = { name: 'Giày bóng đá trẻ em cỏ nhân tạo', categoryL1: 'Giày dép trẻ em' }
  assert.equal(pick('dài chân 19cm mà bạn', run(29, 40), kid).recommendedSize, '30')
})

test('chiều dài chân ở tin trước vẫn dùng, nhưng khách hỏi size khác thì theo tin mới', () => {
  const old = 'chân mình dài 25cm'
  const joined = (latest: string) => pick(sizeSignalTextFromRecentInbound(latest, [old, latest]), A1669)
  assert.equal(joined('vậy lấy size nào').recommendedSize, '40')
  assert.equal(joined('có size 44 không').recommendedSize, '44')
  assert.equal(joined('có size 44 không').footSize, undefined)
  assert.equal(extractKnownCustomerFitInfo([old, 'có màu đen không']).shoeSizeEu, '40')
})

test('quần áo và tin không có chiều dài chân giữ nguyên', () => {
  assert.equal(pick('chân dài 25cm', ['S', 'M'], { name: 'Áo thun nam' }).footSize, undefined)
  assert.equal(pick('có size 41 không', A1669).footSize, undefined)
})

test('chưa rõ mẫu nào vẫn báo size theo bảng', () => {
  assert.match(footLengthWithoutProductPrompt('chiều dài chân tôi 25.5 là mua số mấy'), /size 41/)
  assert.equal(footLengthWithoutProductPrompt('25,5cm'), '')
  assert.equal(footLengthWithoutProductPrompt('có giày nam không'), '')
})
