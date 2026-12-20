import assert from 'node:assert/strict'
import test from 'node:test'
import {
  inventoryRowLooksLikeBagAccessory,
  inventoryRowLooksLikeShoes,
  rewriteShoeHeightWeightFitQuestion,
  sanitizeFashionFitQuestionForBag,
  stripAlreadyKnownFitQuestions,
} from './partner-ai-fit-question'

const shoe = { name: 'Giày tây nam B2902', category_l1: 'Giày dép nam' }
const jacket = { name: 'Áo khoác da nam A5104', category_l1: 'Thời trang nam' }
const dress = { name: 'Đầm ôm body B0217', category_l1: 'Thời trang nữ' }

test('shoe consult asking height and weight becomes usual shoe size', () => {
  const cases = [
    'Anh để lại chiều cao và cân nặng (kg) giúp em để em tư vấn size chuẩn cho anh ạ.',
    'Anh cho em xin chiều cao và cân nặng (kg) để em chốt size chuẩn cho anh nhé.',
    'Anh cho em chiều cao và cân nặng (kg) để em tư vấn size chuẩn nhé.',
    'Anh cho em xin chiều cao và cân nặng để em tư vấn size chuẩn nhất nhé.',
  ]
  for (const body of cases) {
    assert.equal(
      rewriteShoeHeightWeightFitQuestion(body, shoe),
      'Anh thường đi size bao nhiêu để em tư vấn tiếp nhé?'
    )
  }
})

test('heel height in the product sentence stays; only the fit question changes', () => {
  const body =
    'Dạ mẫu B2633 này là giày tây buộc dây nam, đế cao khoảng 3cm. Anh cho em xin chiều cao và cân nặng (kg) để em chốt size chuẩn cho anh nhé.'
  assert.equal(
    rewriteShoeHeightWeightFitQuestion(body, shoe),
    'Dạ mẫu B2633 này là giày tây buộc dây nam, đế cao khoảng 3cm. Anh thường đi size bao nhiêu để em tư vấn tiếp nhé?'
  )
})

test('clothing still asks height and weight', () => {
  const body = 'Anh cho em xin chiều cao và cân nặng để em tư vấn size chuẩn nhất nhé.'
  assert.equal(rewriteShoeHeightWeightFitQuestion(body, jacket), body)
  assert.equal(rewriteShoeHeightWeightFitQuestion(body, dress), body)
})

test('a dress that mentions shoes in the name is not treated as shoes when the name is apparel', () => {
  assert.equal(
    inventoryRowLooksLikeShoes({ name: 'Đầm phối giày cao gót', category_l1: 'Thời trang nữ' }),
    false
  )
})

test('sku-only name uses shoe category', () => {
  assert.equal(inventoryRowLooksLikeShoes({ name: 'B2633', category_l1: 'Giày dép nam' }), true)
  assert.equal(
    rewriteShoeHeightWeightFitQuestion('Chị cho em xin chiều cao và cân nặng (kg) để em chốt size nhé.', {
      name: 'B2633',
      category_l1: 'Giày dép nam',
    }),
    'Chị thường đi size bao nhiêu để em tư vấn tiếp nhé?'
  )
})

test('shoe reply that already asks shoe size is unchanged', () => {
  const body = 'Anh thường đi size bao nhiêu để em tư vấn cho chuẩn ạ?'
  assert.equal(rewriteShoeHeightWeightFitQuestion(body, shoe), body)
})

test('shoes with Vietnamese words containing "vi" or dust-bag notes are never misclassified as bags', () => {
  const shoeWithVi = {
    name: 'Giày cao gót nữ da vi sợi B0857',
    category_l1: 'Giày dép nữ',
    description: 'Thiết kế êm chân vì lót mềm, viền sắc nét, kèm túi chống bụi.',
  }
  assert.equal(inventoryRowLooksLikeBagAccessory(shoeWithVi), false)
  const msg = 'Mẫu này giá 690.000đ ạ. Chị thường đi size giày bao nhiêu để em tư vấn size phù hợp ạ?'
  assert.equal(sanitizeFashionFitQuestionForBag(msg, shoeWithVi), msg)
})

test('apparel with pockets ("túi") is not misclassified as a bag accessory', () => {
  const jacketWithPockets = {
    name: 'Áo khoác kaki nam nhiều túi khóa kéo',
    category_l1: 'Thời trang nam',
    description: 'Có 2 túi sườn tiện lợi.',
  }
  assert.equal(inventoryRowLooksLikeBagAccessory(jacketWithPockets), false)
})

test('real bag or wallet cleanly removes a shoe-size sentence without leaving broken fragments', () => {
  const bag = { name: 'Túi tote nữ da bò công sở A2867', category_l1: 'Túi xách nữ' }
  const wallet = { name: 'Ví nam da ngựa điên S9369', category_l1: 'Ví nam' }
  assert.equal(inventoryRowLooksLikeBagAccessory(bag), true)
  assert.equal(inventoryRowLooksLikeBagAccessory(wallet), true)
  const cleaned = sanitizeFashionFitQuestionForBag(
    'Mẫu túi này giá 750.000đ, da bò mềm bền ạ. Chị thường đi size giày bao nhiêu để em tư vấn size phù hợp ạ?',
    bag
  )
  assert.equal(cleaned, 'Mẫu túi này giá 750.000đ, da bò mềm bền ạ.')
  assert.doesNotMatch(cleaned, /thường đi|size giày/i)
})

test('stripAlreadyKnownFitQuestions removes redundant height/weight asks while keeping factual answers intact', () => {
  const knownFull = { heightCm: 166, weightKg: 67, usualApparelSize: 'M', shoeSizeEu: null }

  assert.equal(
    stripAlreadyKnownFitQuestions(
      'Mẫu này dáng dài vừa, cổ chữ V kiểu vest nên khoác ngoài áo vest vẫn gọn và lịch sự, không bị quá dày.\n\nAnh cho em xin chiều cao và cân nặng (kg) để em tư vấn size chuẩn nhé.',
      jacket,
      knownFull
    ),
    'Mẫu này dáng dài vừa, cổ chữ V kiểu vest nên khoác ngoài áo vest vẫn gọn và lịch sự, không bị quá dày.'
  )

  assert.equal(
    stripAlreadyKnownFitQuestions(
      'Mẫu này bên em có size M và L, nhưng kho chưa có bảng số đo chi tiết theo chiều cao/cân nặng nên em chưa thể chốt chính xác vừa hay không.\n\nAnh cho em xin chiều cao, cân nặng (kg) và anh hay mặc size gì để em tư vấn size phù hợp nhé.',
      jacket,
      knownFull
    ),
    'Mẫu này bên em có size M và L, nhưng kho chưa có bảng số đo chi tiết theo chiều cao/cân nặng nên em chưa thể chốt chính xác vừa hay không.'
  )

  const echoFact =
    'Với chiều cao 166 cm, nặng 67 kg và hay mặc size M thì anh đi đúng size M là vừa, mẫu này thiết kế theo form người châu Á nên không cần lên size.'
  assert.equal(stripAlreadyKnownFitQuestions(echoFact, jacket, knownFull), echoFact)
})

test('stripAlreadyKnownFitQuestions cleanly trims trailing ask clauses after dash or comma', () => {
  const knownHW = { heightCm: 170, weightKg: 68, usualApparelSize: null, shoeSizeEu: null }
  const heightSizes = ['170', '175', '180', '185', '190', '195']

  assert.equal(
    stripAlreadyKnownFitQuestions(
      'Mẫu này bên em có size theo chiều cao 170, 175, 180, 185, 190, 195 — anh cho em biết chiều cao và cân nặng (kg) của anh để em chốt size nhé.',
      jacket,
      knownHW,
      { sizes: heightSizes }
    ),
    'Mẫu này bên em có size theo chiều cao 170, 175, 180, 185, 190, 195.'
  )

  assert.equal(
    stripAlreadyKnownFitQuestions(
      'Mẫu K1987 bên em chưa có bảng size chi tiết, nên chị cho em biết chiều cao, cân nặng (kg) và chị hay mặc size gì để em tư vấn size bé nhất phù hợp nhé.',
      dress,
      { heightCm: 172, weightKg: 69, usualApparelSize: null, shoeSizeEu: null }
    ),
    'Mẫu K1987 bên em chưa có bảng size chi tiết.'
  )

  assert.equal(
    stripAlreadyKnownFitQuestions(
      'Size bên em tính theo chiều cao: 170, 175, 180, 185, 190, 195. Anh cho em biết chiều cao và cân nặng (kg) của anh để em chốt size nhé.',
      jacket,
      knownHW,
      { sizes: heightSizes }
    ),
    'Size bên em tính theo chiều cao: 170, 175, 180, 185, 190, 195.'
  )
})

test('stripAlreadyKnownFitQuestions respects partial info, shoes, usual-size, and never returns empty', () => {
  const onlyHeight = { heightCm: 170, weightKg: null, usualApparelSize: null, shoeSizeEu: null }
  const askWeight = 'Anh cao 1m70 mặc vừa gọn. Anh cho em biết cân nặng và hay mặc size gì để em chốt lại cho chắc nhé.'
  assert.equal(
    stripAlreadyKnownFitQuestions(askWeight, jacket, onlyHeight, { sizes: ['M', 'L', 'XL'] }),
    askWeight
  )

  assert.equal(
    stripAlreadyKnownFitQuestions(
      'Đế mềm êm chân, giá 3.220.000đ. Phần chiều cao đế thì bên em chưa có số đo cụ thể.\n\nAnh thường đi size giày bao nhiêu để em tư vấn form cho chuẩn nhé?',
      shoe,
      { heightCm: null, weightKg: null, usualApparelSize: null, shoeSizeEu: '41' }
    ),
    'Đế mềm êm chân, giá 3.220.000đ. Phần chiều cao đế thì bên em chưa có số đo cụ thể.'
  )

  assert.equal(
    stripAlreadyKnownFitQuestions(
      'Mẫu này có giá 1.240.000đ. Anh hay mặc size gì ạ?',
      jacket,
      { heightCm: 166, weightKg: 67, usualApparelSize: 'M', shoeSizeEu: null }
    ),
    'Mẫu này có giá 1.240.000đ.'
  )

  const noKnown = 'Mẫu này giá 1.240.000đ. Anh cho em xin chiều cao và cân nặng (kg) để em tư vấn size chuẩn nhé.'
  assert.equal(stripAlreadyKnownFitQuestions(noKnown, jacket, null), noKnown)

  const onlyQuestion = 'Anh cho em xin chiều cao và cân nặng (kg) để em tư vấn size chuẩn nhé.'
  assert.equal(
    stripAlreadyKnownFitQuestions(onlyQuestion, jacket, {
      heightCm: 166,
      weightKg: 67,
      usualApparelSize: 'M',
      shoeSizeEu: null,
    }),
    onlyQuestion
  )
})
