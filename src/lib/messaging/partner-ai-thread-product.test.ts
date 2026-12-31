import assert from 'node:assert/strict'
import test from 'node:test'
import type { Json } from '@/types/database.types'
import {
  applyThreadProductRecheck,
  buildPhoneLeadReply,
  buildThreadProductRecheckPrompt,
  customerAnswersFitPartly,
  dropHeldFitQuestion,
  fitAlreadyAskedForSku,
  intentWorthRecheck,
  linesWithSamePhone,
  listedSkuByOrdinal,
  pageProductAnchorsIntent,
  pageSkuFromLandingUrl,
  parseThreadProductRecheck,
  phoneLeadReachedStaff,
  photoSentAfterTalkedProduct,
  recentTalkedSku,
  shouldHoldFitQuestion,
  spacedProductSku,
  textIsOnlyPhoneContact,
  threadHasOtherProductHints,
  threadProductPayload,
  threadProductPromptNote,
  type ThreadLine,
  type ThreadProduct,
} from './partner-ai-thread-product'
import { customerMessageAsksSpecificPhotoAngleDetail } from './partner-inventory-real-use-image'

const created_at = '2026-01-01T00:00:00.000Z'
const card = (sku: string) => ({ name: sku, sku, image_url: 'https://a.example/x.jpg', product_url: `https://a.example/${sku}` })
const shop = (body: string, ...skus: string[]): ThreadLine => ({
  direction: 'outbound',
  body,
  created_at,
  raw_payload: skus.length ? ({ ai_product_cards: skus.map(card) } as unknown as Json) : null,
})
const khach = (body: string, sku?: string): ThreadLine => ({
  direction: 'inbound',
  body,
  created_at,
  raw_payload: sku ? { page_context: { sku, source: 'widget_page' } } : null,
})
const product = (from: 'talk' | 'page'): ThreadProduct => ({
  row: { sku: 'X1001', name: 'Áo khoác phao nam', category_l1: 'Thời trang nam', category_l2: 'Áo khoác', category_l3: null },
  from,
})

test('mã mẫu ở trang lấy từ địa chỉ khung chat', () => {
  const url = 'https://nanoai.example/messaging/p/shop?embed=1&ctx_sku=X1001&ctx_source=widget_page'
  assert.equal(pageSkuFromLandingUrl(url), 'X1001')
  assert.equal(pageSkuFromLandingUrl(url.replace('widget_page', 'image_nearest_visual')), null)
  assert.equal(pageSkuFromLandingUrl('https://nanoai.example/messaging/p/shop?embed=1'), null)
  assert.equal(pageSkuFromLandingUrl(null), null)
})

test('mẫu đang nói là mẫu gần nhất phía trên', () => {
  assert.equal(recentTalkedSku([khach('tư vấn', 'X1001'), shop('Mẫu này đẹp', 'X1001'), khach('mẫu này', 'X1002')]), 'X1002')
  assert.equal(recentTalkedSku([shop('Mẫu này đẹp', 'X1001'), shop('Thêm mẫu', 'X1003', 'X1004')]), 'X1001')
  assert.equal(recentTalkedSku([khach('alo'), shop('Dạ em nghe')]), null)
})

test('có ảnh khách gửi hoặc nhiều mẫu thì không lấy mẫu ở trang', () => {
  assert.equal(threadHasOtherProductHints([khach('📷'), shop('Dạ')]), true)
  assert.equal(threadHasOtherProductHints([shop('Vài mẫu', 'X1001', 'X1002')]), true)
  assert.equal(threadHasOtherProductHints([khach('alo'), shop('Dạ em nghe')]), false)
  assert.equal(photoSentAfterTalkedProduct([shop('Mẫu này', 'X1001'), khach('📷'), shop('Ảnh chưa rõ')]), true)
  assert.equal(photoSentAfterTalkedProduct([khach('📷'), shop('Mẫu này', 'X1001')]), false)
  assert.equal(photoSentAfterTalkedProduct([khach('📷 Mình quan tâm mẫu này "X1001"', 'X1001')]), false)
})

test('«mẫu đầu tiên» là mẫu trong danh sách shop vừa gửi', () => {
  const prior = [khach('tư vấn', 'X1001'), shop('Vài mẫu', 'X1002', 'X1003', 'X1004'), khach('đẹp nhỉ')]
  const pick = (text: string, lines = prior) => listedSkuByOrdinal(lines, text)
  assert.equal(pick('Mình thích mẫu đầu tiên đấy'), 'X1002')
  assert.equal(pick('đôi thứ hai giá bao nhiêu'), 'X1003')
  assert.equal(pick('mẫu áo số 3 còn size L không'), 'X1004')
  assert.equal(pick('cái cuối cùng'), 'X1004')
  assert.equal(pick('mẫu thứ 9'), null)
  assert.equal(pick('mẫu đầu tiên và mẫu thứ hai'), null)
  for (const text of ['Tôi muốn mua áo 2 dây', 'lần đầu tiên mua ở shop', 'áo size số 2', 'có mấy màu', 'giày số 39 còn không']) {
    assert.equal(pick(text), null, text)
  }
  assert.equal(pick('mẫu đầu tiên', [...prior, shop('Mẫu này', 'X1005')]), null)
  assert.equal(pick('mẫu đầu tiên', [khach('📷'), shop('Dạ')]), null)
})

test('chỉ xét lại khi chưa rõ ý, hoặc mẫu ở trang bị hiểu là tìm mẫu', () => {
  assert.equal(intentWorthRecheck('clarify', 'talk'), true)
  assert.equal(intentWorthRecheck(null, 'talk'), true)
  assert.equal(intentWorthRecheck('new_product_search', 'page'), true)
  assert.equal(intentWorthRecheck('new_product_search', 'talk'), false)
  assert.equal(intentWorthRecheck('follow_up_current_product', 'talk'), false)
  assert.equal(intentWorthRecheck('policy_or_order_support', 'page'), false)
})

test('đổi quyết định đúng chỗ, còn lại giữ nguyên', () => {
  assert.equal(applyThreadProductRecheck('clarify', 'follow_up_current_product')?.intent, 'follow_up_current_product')
  assert.equal(applyThreadProductRecheck('clarify', 'clarify'), null)
  assert.equal(applyThreadProductRecheck('clarify', null), null)
  assert.equal(applyThreadProductRecheck('new_product_search', 'follow_up_current_product')?.intent, 'follow_up_current_product')
  assert.equal(applyThreadProductRecheck('new_product_search', 'similar_alternatives'), null)
  assert.equal(applyThreadProductRecheck('purchase_or_order', 'clarify'), null)
  assert.equal(parseThreadProductRecheck('{"decision":"follow_up_current_product","reason":"x"}'), 'follow_up_current_product')
  assert.equal(parseThreadProductRecheck('{"decision":"khac"}'), null)
  assert.equal(pageProductAnchorsIntent('new_product_search'), false)
  assert.equal(pageProductAnchorsIntent('purchase_or_order'), true)
})

test('câu hỏi gửi AI có mẫu, loại hàng và tin gần nhất', () => {
  const { user } = buildThreadProductRecheckPrompt({
    product: product('talk'),
    prior: [shop('Anh hay mặc size gì ạ?', 'X1001', 'X1002')],
    text: 'Nam 35 tuổi',
  })
  assert.match(user, /X1001 — Áo khoác phao nam \(loại: Thời trang nam > Áo khoác\)/)
  assert.match(user, /Shop: Anh hay mặc size gì ạ\? \[gửi kèm 2 mẫu: X1001, X1002\]/)
  assert.match(user, /Nam 35 tuổi$/)
})

test('mã mẫu gõ rời', () => {
  assert.equal(spacedProductSku('T 1442'), 'T1442')
  assert.equal(spacedProductSku('m 1650 cao'), null)
  assert.equal(spacedProductSku('T1442'), null)
})

test('dặn AI nhớ mẫu khi khách nói chuyện khác', () => {
  const talk = threadProductPromptNote(threadProductPayload(product('talk')))
  assert.match(talk, /Mẫu đang nói\] X1001/)
  assert.match(talk, /Không hỏi khách muốn xem món gì/)
  assert.match(talk, /Không nói đã kết bạn/)
  assert.match(threadProductPromptNote(threadProductPayload(product('page'))), /cần hỏi gì về mẫu X1001/)
  assert.equal(threadProductPromptNote(null), '')
  assert.equal(threadProductPromptNote({ page_context: { sku: 'X1001' } }), '')
})

test('khách để số: chỉ nói đã chuyển nhân viên khi thư đã đi', () => {
  const told = buildPhoneLeadReply({ phone: '0900000001', staffTold: true, sku: 'X1001', shopDial: '0900000009' })
  assert.match(told, /đã chuyển cho nhân viên shop.*giờ hành chính.*mẫu X1001/)
  assert.doesNotMatch(told, /muốn xem món gì|0900000009/)
  const failed = buildPhoneLeadReply({ phone: '0900000001', staffTold: false, sku: null, shopDial: '0900000009' })
  assert.doesNotMatch(failed, /đã chuyển/)
  assert.match(failed, /Zalo 0900000009/)
  assert.equal(phoneLeadReachedStaff([null, { phone_lead_email_queued: true }]), true)
  assert.equal(phoneLeadReachedStaff([null, { phone_lead_emailed: false }]), false)
  const prior = [khach('sđt 0900 000 001'), khach('0900000002'), shop('Dạ em nhận số 0900000001 rồi')]
  assert.deepEqual(linesWithSamePhone(prior, '+84900000001').map((l) => l.body), ['sđt 0900 000 001'])
  assert.deepEqual(linesWithSamePhone(prior, ''), [])
})

test('tin chỉ có số điện thoại', () => {
  for (const text of ['0900000039', '0900 000 039', 'kb zalo với mình 0900000018', 'Gọi 0900000068 tư vấn giúp tôi', 'Tu vân tui 0900000009', 'sđt của chị 0900.000.018 nhé']) {
    assert.equal(textIsOnlyPhoneContact(text), true, text)
  }
  for (const text of ['size 39', '0900000039 lấy màu đen size 39', 'mẫu này giá bao nhiêu 0900000039', 'alo', '120.000 ship về Hà Nội 0900000039']) {
    assert.equal(textIsOnlyPhoneContact(text), false, text)
  }
})

test('khách mới trả lời một phần số đo thì hỏi nốt', () => {
  assert.equal(customerAnswersFitPartly('Nam 35 tuổi'), true)
  assert.equal(customerAnswersFitPartly('nữ ạ'), true)
  assert.equal(customerAnswersFitPartly('có màu nam không shop?'), false)
  assert.equal(customerAnswersFitPartly('có mấy màu'), false)
})

const ASK = 'Áo có lót lông. Anh cho em biết chiều cao, cân nặng (kg) và anh hay mặc size gì để em tư vấn size nhé.'

test('mỗi mẫu xin số đo một lần', () => {
  const row = { sku: 'X1001', name: 'Áo khoác phao nam', category_l1: 'Áo khoác' }
  const lines = [khach('tư vấn', 'X1001'), shop(ASK, 'X1001')]
  assert.equal(fitAlreadyAskedForSku(lines, 'X1001'), true)
  assert.equal(fitAlreadyAskedForSku(lines, 'X1002'), false)
  assert.equal(fitAlreadyAskedForSku([shop('Với chiều cao 1m70 thì size L vừa ạ.', 'X1001')], 'X1001'), false)
  const hold = (customerText: string, purchase = false) => shouldHoldFitQuestion({ lines, row, customerText, purchase })
  for (const text of ['Mẫu này có khoá kéo ko shop', 'phía sau có xẻ không', 'Khi nào thì hàng về được', 'hình ảnh màu k rõ lắm']) {
    assert.equal(hold(text), true, text)
  }
  for (const text of ['mình mặc size nào', '1m67 thì sao', '65kg', 'side S', 'M', '37', 'có rộng không', 'ko có L hả em']) {
    assert.equal(hold(text), false, text)
  }
  assert.equal(hold('có màu đen không', true), false)
  assert.equal(shouldHoldFitQuestion({ lines, row: { ...row, sku: 'X1002' }, customerText: 'có màu đen không', purchase: false }), false)
})

test('bỏ câu xin số đo lặp, giữ phần trả lời', () => {
  const row = { name: 'Áo khoác phao nam', category_l1: 'Áo khoác' }
  assert.equal(dropHeldFitQuestion(ASK, row, true), 'Áo có lót lông.')
  assert.equal(dropHeldFitQuestion(ASK, row, false), ASK)
  assert.equal(
    dropHeldFitQuestion('Có màu đen chị nhé. Chị thường đi size giày bao nhiêu để em tư vấn size chuẩn cho chị nhé?', { name: 'Giày lười nữ' }, true),
    'Có màu đen chị nhé.'
  )
  assert.equal(
    dropHeldFitQuestion('Mẫu này chưa ghi có xẻ lưng. Chị cho em biết thêm chiều cao và chị hay mặc size gì để em chốt size chuẩn cho chị.', row, true),
    'Mẫu này chưa ghi có xẻ lưng.'
  )
})

test('«bên trong» hỏi phối đồ thì không phải xin ảnh', () => {
  for (const text of [
    'Trường hợp bên trong muốn mặc cái áo vest nữa đc chứ shop?',
    'Cái áo sơ mi bên trong là mẫu nào v nhỉ',
    'mặc áo len bên trong được không',
  ]) {
    assert.equal(customerMessageAsksSpecificPhotoAngleDetail(text), false, text)
  }
  for (const text of [
    'Quay cho xem bên trong và đằng sau',
    'có thể cho chị xem bên trong túi không',
    'Cho mình xem hình lót trong',
    'Chụp giúp mình lớp lót trong, túi áo trong với mặt sau',
    'bên trong túi',
  ]) {
    assert.equal(customerMessageAsksSpecificPhotoAngleDetail(text), true, text)
  }
})
