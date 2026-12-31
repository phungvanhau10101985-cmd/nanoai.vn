import assert from 'node:assert/strict'
import test from 'node:test'
import type { Json } from '@/types/database.types'
import { depositTiersFromGuidance, finalizeDepositReply } from './partner-ai-deposit-amount'
import { classifyNotOrderAsk, inboundTextDoubtsDeposit } from './partner-ai-order-ask-scope'
import { zaloContactFromShopGuidance } from './partner-ai-phone-lead'
import { buildShopOwnerAnswer, productOriginFromRow, shopLeadDaysFromGuidance } from './partner-ai-shop-answer-rules'
import { sayWhenShopReopens, shopHoursFromGuidance, shopHoursPromptNote, shopReopensAt } from './partner-ai-shop-hours'
import { withShopReopenTime } from './partner-ai-shop-hours-run'
import {
  appendMissingLinks,
  buildShopPolicyNote,
  clearanceDaysFromGuidance,
  dropUnfoundedPromises,
  edgeSizes,
  inboundTextAsksShopZalo,
  mentionedEdgeSize,
  shippingFeeFromGuidance,
  shopPolicyTopics,
} from './partner-ai-shop-policy'
import { resolveShopPolicyContext, withShopWebPrice } from './partner-ai-shop-policy-run'
import {
  parseShopWebClearance,
  parseShopWebSale,
  salePriceOn,
  shopWebApiBase,
  shopWebSaleIsActive,
  webSalePromptNote,
} from './partner-shop-web-price'

const OLD_GUIDANCE =
  'Khách được xem hàng trước khi nhận và thanh toán phần còn lại khi nhận hàng (COD). Mọi đơn đều đặt cọc: đơn dưới 1.400.000đ chuyển trước 20%; đơn từ 1.400.000đ trở lên chuyển trước 30%. Hàng thường về tay trong 6–12 ngày, trừ trường hợp bất thường. Hàng sai hình thì trả lại tiền cọc. Không vừa size thì hỗ trợ đổi size 1 lần. Cần hỗ trợ, liên hệ Zalo hoặc gọi trong giờ hành chính số 0900000009.'
const GUIDANCE = `${OLD_GUIDANCE}
Giờ làm việc: 8h00–16h30, thứ 2 đến thứ 7, nghỉ Chủ Nhật và ngày lễ.
Phí giao hàng: đơn từ 500.000đ được miễn phí giao hàng, đơn dưới 500.000đ thì phí giao hàng 30.000đ (tính trên tiền hàng sau giảm giá).
Đổi size: 1 lần, trong 7 ngày kể từ khi nhận hàng, hàng còn nguyên nhãn mác; khách chịu phí gửi hai chiều khoảng 60.000đ. Đổi size vì hàng lỗi hoặc shop gửi nhầm thì shop chịu phí.
Khách chọn size nhỏ nhất hoặc size lớn nhất của mẫu mà không vừa thì chỉ đổi được sang mẫu giá cao hơn và trừ 40% giá trị sản phẩm ban đầu.
Lý do phải cọc: hàng gửi từ kho ở nước ngoài, shop phải trả trước tiền hàng, cước và phí. Shop có đăng ký kinh doanh từ năm 2018. Xem lý do đặt cọc tại https://shop.example/coc và uy tín của shop tại https://shop.example/uy-tin
Shop chỉ bán online, không có cửa hàng để ghé. Địa chỉ trên web là trụ sở, không có hàng để xem ở đó.
Hàng thanh lý (kho sale) có sẵn trong kho Việt Nam, giao 2–5 ngày làm việc: khách vào https://shop.example/kho-sale để lọc theo size rồi đặt trên web. Hàng khác là hàng đặt, về trong 6–12 ngày làm việc.`

const at = (local: string) => Date.parse(`${local}:00+07:00`)
const note = (text: string, extra: Partial<Parameters<typeof buildShopPolicyNote>[0]> = {}) =>
  buildShopPolicyNote({ text, guidance: GUIDANCE, recentShopBodies: [], ...extra })

test('ô ngữ cảnh thêm chính sách mới không làm lệch mức cọc, số Zalo, số ngày giao', () => {
  assert.deepEqual(depositTiersFromGuidance(GUIDANCE), depositTiersFromGuidance(OLD_GUIDANCE))
  assert.deepEqual(zaloContactFromShopGuidance(GUIDANCE), zaloContactFromShopGuidance(OLD_GUIDANCE))
  assert.deepEqual(shopLeadDaysFromGuidance(GUIDANCE), { min: 6, max: 12 })
  assert.deepEqual(shippingFeeFromGuidance(GUIDANCE), { freeFrom: 500_000, fee: 30_000 })
  assert.equal(clearanceDaysFromGuidance(GUIDANCE), '2–5 ngày làm việc')
  assert.deepEqual(shopHoursFromGuidance(GUIDANCE), { openMin: 480, closeMin: 990, fromDay: 2, toDay: 7 })
})

test('ô chưa ghi thì không thêm con số nào', () => {
  assert.equal(shopHoursFromGuidance(OLD_GUIDANCE), null)
  assert.equal(shippingFeeFromGuidance(OLD_GUIDANCE), null)
  for (const text of ['ko vừa đổi size có mất phí ko', 'tại sao phải cọc', 'shop ở đâu', 'mình cần gấp', 'phí ship bao nhiêu']) {
    assert.deepEqual(note(text, { guidance: OLD_GUIDANCE }), { notes: [], links: [] }, text)
  }
})

test('hỏi đổi size: đủ phí, 7 ngày, nhãn mác, lỗi thì shop chịu', () => {
  const [line] = note('ko vừa có hỗ trợ đổi size k shop và có mất phí ship k?').notes
  assert.match(line, /7 ngày.*nhãn mác.*60\.000đ.*shop chịu phí/)
  assert.doesNotMatch(line, /40%/)
})

test('size nhỏ nhất, lớn nhất: báo trước quy định khi hỏi đổi hoặc khi chốt mua', () => {
  assert.deepEqual(edgeSizes(['XL', 'S', 'M', '2XL']), { smallest: 'S', largest: '2XL' })
  assert.deepEqual(edgeSizes(['175/88A', '180/92A', '185/96A']), { smallest: '175', largest: '185' })
  assert.equal(edgeSizes(['Freesize']), null)
  assert.equal(edgeSizes(['S', 'M', 'tùy chỉnh']), null)
  assert.equal(mentionedEdgeSize('lấy size M', ['S', 'M', 'L']), null)
  assert.equal(mentionedEdgeSize('chốt size L', ['S', 'M', 'L']), 'L (lớn nhất)')
  assert.equal(mentionedEdgeSize('chốt size L', ['S', 'M', 'L', 'XL']), null)
  const sizes = ['175', '180', '185']
  assert.match(note('Đây là sire nhỏ nhất bên shop nếu k vừa thì đổi như nào shop', { sizes }).notes.join(), /size 175 \(nhỏ nhất\).*40%/)
  assert.match(note('mình lấy size 185', { sizes, buying: true }).notes.join(), /185 \(lớn nhất\)/)
  assert.deepEqual(note('mình lấy size 185', { sizes, buying: true, recentShopBodies: ['… trừ 40% giá trị'] }).notes, [])
  assert.deepEqual(note('size 185 có màu gì', { sizes }).notes, [])
})

test('ngại cọc, sợ lừa: trả lời lý do kèm hai link, không đọc lại mức cọc vừa nói', () => {
  for (const text of [
    'Tại sao phải cọc?',
    'Cọc có lừa đảo không?',
    'Nhưng phải cọc à shop?',
    'không cọc được không',
    'Thôi hàng chưa nhận mà chuyển 30% đễ lừa mất tiền lắm ko chơi thế được đâu',
    'Nhưng bạn biết là giờ lừa đảo nhiều, nên nói đến đặt cọc trước thì k ai dám ck trước đâu',
  ]) {
    assert.equal(inboundTextDoubtsDeposit(text), true, text)
    assert.equal(classifyNotOrderAsk(text), 'policy', text)
  }
  for (const text of [
    'cọc bao nhiêu',
    'Gọi thì không liên lạc được. Đúng là lừa đảo',
    'mình cọc rồi mà chưa thấy hàng, lừa đảo à',
    'DH9001 sao phải cọc',
    'váy lụa có cọc không giặt được',
  ]) {
    assert.equal(inboundTextDoubtsDeposit(text), false, text)
  }
  const first = note('Tại sao phải cọc?')
  assert.deepEqual(first.links, ['https://shop.example/coc', 'https://shop.example/uy-tin'])
  assert.doesNotMatch(first.notes.join(), /vừa nói rồi/)
  assert.match(note('Tại sao phải cọc?', { recentShopBodies: ['Mẫu này cọc 20% là 200.000đ ạ.'] }).notes.join(), /không đọc lại tỷ lệ/)
})

test('hỏi địa chỉ, cần gấp, phí giao, mặc thử', () => {
  assert.match(note('Shop có địa chỉ ở đâu').notes.join(), /không có cửa hàng để ghé.*trụ sở/)
  assert.equal(shopPolicyTopics('giày của hãng nào').has('address'), false)
  assert.equal(shopPolicyTopics('Địa chỉ 11 phố A, nhà em').has('address'), false)
  const fast = note('Mình cần gấp. Giao hàng nhanh bạn ơi')
  assert.match(fast.notes.join(), /2–5 ngày làm việc.*kho-sale/)
  assert.deepEqual(fast.links, ['https://shop.example/kho-sale'])
  assert.deepEqual(note('đơn mình cần gấp', { hasOrder: true }), { notes: [], links: [] })
  assert.equal(shopPolicyTopics('áo nhẹ và gấp gọn được').has('urgent'), false)
  assert.match(note('giá trên đã bao gồm phí ship chưa ạ', { price: 1_440_000 }).notes.join(), /được miễn phí giao hàng\. Cấm/)
  assert.match(note('phí ship bao nhiêu', { price: 450_000 }).notes.join(), /phí giao là 30\.000đ/)
  assert.match(note('nhận hàng có đc mặc thử k ạ').notes.join(), /không có mặc thử/)
  assert.deepEqual(note('trước thứ 5 có thử màu gì đẹp'), { notes: [], links: [] })
})

test('xuất xứ: kho ghi nước nào nói nước đó, không ghi thì chỉ nói kho gửi hàng', () => {
  assert.equal(productOriginFromRow({ product_info: { origin: 'Hàn Quốc' } }), 'Hàn Quốc')
  for (const origin of ['nan', '', null, 'N/A']) assert.equal(productOriginFromRow({ product_info: { origin } }), null)
  const ask = (text: string, origin: string | null) => buildShopOwnerAnswer({ text, guidance: OLD_GUIDANCE, origin })?.body ?? ''
  assert.match(ask('xuất xứ ở đâu vậy shop', 'Hàn Quốc'), /xuất xứ Hàn Quốc/)
  assert.match(ask('xuất xứ ở đâu vậy shop', null), /kho ở Trung Quốc.*chưa ghi nước sản xuất/)
  assert.doesNotMatch(ask('hàng order à', null), /nước sản xuất/)
})

const SALE_RAW = {
  enabled: true,
  phase: 'teaser',
  event_label: 'Sale 1/1',
  discount_percent: 6,
  active_start_at: '2027-01-01T00:00:00+07:00',
  active_end_at: '2027-01-01T23:59:59+07:00',
}

test('đợt giảm giá đọc từ web: hôm trước báo ngày, đúng ngày báo cả hai giá, hết ngày thì thôi', () => {
  assert.equal(shopWebApiBase('https://shop.example/api/v1/shipping/lookup'), 'https://shop.example/api/v1')
  assert.equal(shopWebApiBase('http://shop.example/api/v1/shipping/lookup'), null)
  assert.equal(shopWebApiBase('https://shop.example/tra-don'), null)
  const before = at('2026-12-31T20:00')
  const during = at('2027-01-01T09:00')
  const sale = parseShopWebSale(SALE_RAW, before)
  assert.ok(sale)
  assert.equal(salePriceOn(750_000, sale), 705_000)
  assert.equal(shopWebSaleIsActive(sale, before), false)
  assert.equal(shopWebSaleIsActive(sale, during), true)
  assert.match(webSalePromptNote(sale, [750_000], before), /hiện 750\.000đ.*ngày 1\/1\/2027 còn 705\.000đ/)
  assert.match(webSalePromptNote(sale, [750_000], during), /giá gốc 750\.000đ, tự đặt trên web còn 705\.000đ/)
  assert.equal(parseShopWebSale(SALE_RAW, at('2027-01-02T00:01')), null)
  assert.equal(parseShopWebSale({ enabled: true, discount_percent: 0 }, before), null)
  assert.equal(parseShopWebSale('lỗi', before), null)
})

test('hàng thanh lý đọc từ web: đúng mã gốc, đúng giá đang bán', () => {
  const raw = {
    products: [
      { code: 'X1001/40/1', price: 768000, sizes: ['40'], colors: [{ name: 'Màu đen' }] },
      { code: 'X10010/40/1', price: 1, sizes: [], colors: [] },
    ],
  }
  assert.deepEqual(parseShopWebClearance(raw, 'X1001'), [{ sku: 'X1001/40/1', size: '40', color: 'Màu đen', price: 768000 }])
  assert.equal(parseShopWebClearance(null, 'X1001'), null)
})

test('ghi chú theo mẫu: giá thanh lý, giá giảm, tiền cọc theo giá khách phải trả', async () => {
  const original = globalThis.fetch
  globalThis.fetch = (async (url: string | URL | Request) => {
    const body = String(url).includes('sale-calendar')
      ? SALE_RAW
      : { products: [{ code: 'X1001/40/1', price: 768000, sizes: ['40'], colors: [{ name: 'Màu đen' }] }] }
    return new Response(JSON.stringify(body), { status: 200 })
  }) as typeof fetch
  try {
    const run = (text: string, sku: string, now: number) => {
      const deposit = { sku, prices: [{ price: 1_920_000, labels: [] }], threadAmounts: [], salePrice: null as number | null }
      return resolveShopPolicyContext({
        text,
        guidance: GUIDANCE,
        lookupUrl: 'https://shop.example/api/v1/shipping/lookup',
        row: { sku, name: 'Giày A', price_hint: '1.920.000đ' },
        deposit,
        recentShopBodies: [],
        buying: false,
        hasOrder: false,
        staffTold: false,
        now,
      }).then((policy) => ({ policy, deposit }))
    }
    const teaser = Date.now()
    const own = await run('giá bao nhiêu', 'X1001/40/1', teaser)
    assert.match(own.policy.promptNote, /có sẵn trong kho Việt Nam, giao 2–5 ngày làm việc.*768\.000đ, giá gốc 1\.920\.000đ/)
    assert.equal(own.policy.readyStock, true)
    assert.equal(own.deposit.prices[0].price, 768_000)
    assert.deepEqual(own.policy.webPrice, { sku: 'X1001/40/1', price: 768_000 })
    const cards = [{ sku: 'X1001/40/1', price_hint: '1.920.000đ' }, { sku: 'X1001', price_hint: '1.920.000đ' }]
    assert.deepEqual(withShopWebPrice(cards, own.policy.webPrice).map((card) => card.price_hint), ['768.000đ', '1.920.000đ'])
    const gone = await run('giá bao nhiêu', 'X1001/41/1', teaser)
    assert.match(gone.policy.promptNote, /không còn bán chiếc này/)
    const usual = await run('mình cần gấp', 'X1001', teaser)
    assert.match(usual.policy.promptNote, /Riêng mẫu này có sẵn.*size 40 màu đen, giá trên web 768\.000đ/)
    assert.equal(usual.policy.readyStock, false)
    const plain = await run('chất liệu gì vậy', 'X1001', at('2026-12-01T09:00'))
    assert.equal(plain.policy.volatile, false)
    assert.equal(plain.deposit.salePrice, null)
  } finally {
    globalThis.fetch = original
  }
})

test('nói cả giá gốc và giá web thì tiền cọc tính theo giá web', () => {
  const check = (message: string, prices: number[], webPrice: number | null) =>
    finalizeDepositReply({
      message,
      guidance: GUIDANCE,
      deposit: { sku: 'X1001', prices: prices.map((price) => ({ price, labels: [] })), threadAmounts: webPrice ? [webPrice] : [], salePrice: null, webPrice },
      customerText: 'cọc bao nhiêu',
    })
  const clearance = 'Mẫu này đang giảm còn 768.000đ (giá gốc 1.920.000đ), cọc trước 20% là 153.600đ.'
  assert.equal(check(clearance, [768_000], 768_000), clearance)
  assert.match(check('Giá gốc 1.920.000đ, trên web 768.000đ, cọc 30% là 576.000đ.', [768_000], 768_000), /cọc 20% là 153\.600đ/)
  const sale = 'Mẫu này giá gốc 750.000đ, tự đặt trên web còn 705.000đ thì cọc 20% là 141.000đ.'
  assert.equal(check(sale, [750_000], 705_000), sale)
  assert.match(check('Mẫu này giá 1.070.000đ, cọc 30% là 321.000đ.', [1_070_000], null), /20% là 214\.000đ/)
})

test('giờ làm việc: trong giờ giữ nguyên, ngoài giờ nói lúc có người, bỏ qua Chủ Nhật và ngày lễ', () => {
  const hours = shopHoursFromGuidance(GUIDANCE)
  assert.ok(hours)
  assert.equal(shopReopensAt(hours, at('2026-12-30T10:00')), null)
  assert.equal(shopReopensAt(hours, at('2026-12-30T06:00')), '8h sáng nay')
  assert.equal(shopReopensAt(hours, at('2026-12-29T16:30')), '8h sáng mai')
  assert.equal(shopReopensAt(hours, at('2026-12-31T20:00')), '8h thứ 7 (2/1)')
  assert.equal(shopReopensAt(hours, at('2027-01-02T18:00')), '8h thứ 2 (4/1)')
  const say = (text: string, when = '2026-12-29T21:00') => sayWhenShopReopens(text, GUIDANCE, at(when)).message
  assert.equal(
    say('Chị nhắn Zalo hoặc gọi shop số 0900000009 trong giờ hành chính nhé.'),
    'Chị nhắn Zalo hoặc gọi shop số 0900000009 (nhân viên có mặt từ 8h sáng mai) nhé.'
  )
  assert.equal(say('Nhân viên sẽ liên hệ chị trong giờ hành chính ạ.'), 'Nhân viên sẽ liên hệ chị từ 8h sáng mai ạ.')
  assert.equal(say('Dạ vâng. Trong giờ hành chính shop gọi chị ạ.'), 'Dạ vâng. Từ 8h sáng mai shop gọi chị ạ.')
  const inHours = 'Chị nhắn Zalo trong giờ hành chính nhé.'
  assert.equal(say(inHours, '2026-12-29T09:00'), inHours)
  assert.equal(sayWhenShopReopens(inHours, OLD_GUIDANCE, at('2026-12-29T21:00')).message, inHours)
  assert.match(shopHoursPromptNote(GUIDANCE, at('2026-12-29T21:00')), /8h–16h30, thứ 2 đến thứ 7.*ngoài giờ.*8h sáng mai/)
})

test('ngoài giờ: mời để lại số đúng một lần, chat có số rồi thì không mời', async () => {
  const body = 'Chị nhắn Zalo shop trong giờ hành chính nhé.'
  const send = (history: { asked: boolean; inboundWithDigits: string[] }, text = body, when = '2026-12-29T21:00') =>
    withShopReopenTime({
      conversationId: 'c',
      body: text,
      rawPayload: { source: 'ai_llm' } as Json,
      guidance: GUIDANCE,
      now: at(when),
      history: async () => history,
    })
  const first = await send({ asked: false, inboundWithDigits: [] })
  assert.match(first.body, /Chị để lại số điện thoại ở đây cũng được, em báo nhân viên gọi lại ạ\.$/)
  assert.deepEqual(first.rawPayload, { source: 'ai_llm', order_phone_asked: true })
  assert.doesNotMatch((await send({ asked: true, inboundWithDigits: [] })).body, /để lại số/)
  assert.doesNotMatch((await send({ asked: false, inboundWithDigits: ['sđt em 0900000001'] })).body, /để lại số/)
  assert.equal((await send({ asked: false, inboundWithDigits: [] }, body, '2026-12-29T10:00')).body, body)
})

test('khách hỏi Zalo thì nhận ra; để số, kể đã nhắn hoặc không có Zalo thì không', () => {
  for (const text of ['zalo thì ấn chỗ nào', 'có zalo k b', 'Kết bạn zalo', 'shop có số za lo ko', 'đặt hàng qua zalo ok ko e', 'zalo']) {
    assert.equal(inboundTextAsksShopZalo(text), true, text)
  }
  for (const text of ['Zalo 0900000001', 'Không có zalo', 'đã nhắn zalo đang chờ phản hồi', 'Zalo đã đầy', 'Số zalo của tôi là', 'Em nhắn zalo ko thấy trả lời']) {
    assert.equal(inboundTextAsksShopZalo(text), false, text)
  }
})

test('không nói việc chưa ai làm: kết bạn, hẹn gọi, hẹn báo khi có hàng', () => {
  const clean = (message: string, staffTold = false) => dropUnfoundedPromises(message, { guidance: GUIDANCE, staffTold })
  assert.equal(
    clean('Dạ, em đã nhận lời kết bạn của anh/chị ạ. Anh/chị đang cần tư vấn mẫu nào thì gửi ảnh giúp em nhé.'),
    'Anh/chị đang cần tư vấn mẫu nào thì gửi ảnh giúp em nhé.'
  )
  assert.equal(
    clean('Anh bấm “Mua ngay” trên thẻ để lên đơn, sáng mai trong giờ hành chính bên em sẽ gọi xác nhận đơn cho anh nhé.'),
    'Anh bấm “Mua ngay” trên thẻ để lên đơn ạ.'
  )
  assert.match(clean('Dạ vâng ạ, có size S em báo anh ngay qua Zalo hoặc email nhé.'), /^Dạ anh để lại số điện thoại ở đây hoặc nhắn Zalo/)
  for (const kept of [
    'Hàng về shop sẽ giao tận nhà cho chị, chị được xem hàng trước khi nhận ạ.',
    'Chị cho em chiều cao, cân nặng để em báo size cụ thể nhé.',
    'Chị nhắn Zalo hoặc gọi shop số 0900000009 trong giờ hành chính nhé.',
    'Chị để lại số điện thoại, nhân viên sẽ gọi chốt đơn với chị ạ.',
    'Dạ đơn DH9001 đang xử lý, có gì shop báo chị ngay khi đơn đi giao ạ.',
  ]) {
    assert.equal(clean(kept), kept)
  }
  const told = 'Dạ nhân viên sẽ gọi chị trong giờ hành chính ạ.'
  assert.equal(clean(told, true), told)
  assert.doesNotMatch(clean('Em đã kết bạn với chị rồi ạ. Nhân viên sẽ gọi chị ạ.', true), /kết bạn/)
})

test('AI quên link thì thêm vào cuối, có rồi thì thôi', () => {
  const links = ['https://shop.example/coc']
  assert.match(appendMissingLinks('Dạ chị yên tâm ạ.', links), /Chị xem thêm tại đây ạ: https:\/\/shop\.example\/coc$/)
  assert.equal(appendMissingLinks('Chị xem https://shop.example/coc nhé', links), 'Chị xem https://shop.example/coc nhé')
  assert.equal(appendMissingLinks('Dạ vâng ạ.', []), 'Dạ vâng ạ.')
})
