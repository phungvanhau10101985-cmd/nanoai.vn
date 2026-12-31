import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveShopPolicyContext } from '@/lib/messaging/partner-ai-shop-policy-run'
import {
  inboundAsksDiscount,
  parseShopWebMember,
  shopToldMember,
  webOfferPromptNote,
  withPhoneOrderOfferNote,
} from '@/lib/messaging/partner-ai-web-member'

const TIERS = [
  { min_spend: '0.00', discount_percent: 0, description: 'trong 6 tháng liên tiếp' },
  { min_spend: '10000000.00', discount_percent: 8, description: 'trong 6 tháng liên tiếp' },
  { min_spend: '3000000.00', discount_percent: 3, description: 'trong 6 tháng liên tiếp' },
]

test('đọc hạng khách hàng thân quen từ web, bỏ hạng chưa giảm', () => {
  assert.deepEqual(parseShopWebMember(TIERS), {
    tiers: [{ minSpend: 3_000_000, percent: 3 }, { minSpend: 10_000_000, percent: 8 }],
    months: 6,
  })
  assert.equal(parseShopWebMember([TIERS[0]]), null)
  assert.equal(parseShopWebMember({ error: 'x' }), null)
  assert.equal(parseShopWebMember(null), null)
})

test('nhận ra câu hỏi giảm giá, không nhầm câu hỏi giá thường', () => {
  for (const text of ['Có giảm giá không', 'Sale ko', 'giảm 15% đi shop', 'có ctrinh khuyến mãi ko', 'khách quen có được giảm không', 'đặt qua zalo có được giảm không', 'bớt chút đi em', 'thành viên được gì']) {
    assert.equal(inboundAsksDiscount(text), true, text)
  }
  for (const text of ['giá bao nhiêu', 'áo này màu gì', 'mặc có giảm cân không', 'đi 5 km có đau chân không', 'zalo shop số mấy', '']) {
    assert.equal(inboundAsksDiscount(text), false, text)
  }
})

test('lời dặn AI: chỉ trên web, mức thân quen lấy từ web, không nhắc lại, không hứa đơn đầu', () => {
  const member = parseShopWebMember(TIERS)
  const asked = webOfferPromptNote({ member, asked: true, told: false })
  assert.match(asked, /chỉ có khi khách tự đặt trên web/)
  assert.match(asked, /mua đủ 3 triệu trong 6 tháng thì các đơn sau được giảm 3%, mua nhiều hơn giảm tới 8% \(từ 10 triệu\)/)
  assert.match(asked, /Cấm nói đơn đầu tiên/)
  const priceOnly = webOfferPromptNote({ member, asked: false, told: false })
  assert.match(priceOnly, /khách hàng thân quen/)
  assert.doesNotMatch(priceOnly, /3 triệu/)
  assert.doesNotMatch(webOfferPromptNote({ member, asked: false, told: true }), /thân quen/)
  assert.doesNotMatch(webOfferPromptNote({ member: null, asked: true, told: false }), /thân quen/)
  assert.equal(shopToldMember(['Chị thành khách hàng thân quen ạ.']), true)
  assert.equal(shopToldMember(['Giá 900.000đ ạ.']), false)
})

test('mời để số lúc có ưu đãi thì nói đơn gọi điện không được giảm', () => {
  assert.equal(
    withPhoneOrderOfferNote('Hoặc anh để lại số điện thoại, trong giờ hành chính nhân viên gọi chốt đơn giúp anh ạ.'),
    'Hoặc anh để lại số điện thoại, trong giờ hành chính nhân viên gọi chốt đơn giúp anh, nhưng đơn gọi điện không có ưu đãi của web ạ.'
  )
  assert.equal(withPhoneOrderOfferNote('Anh bấm “Mua ngay” ạ.'), 'Anh bấm “Mua ngay” ạ.')
})

test('ghi chú chỉ có khi hỏi giảm giá hoặc web có đợt giảm', async () => {
  const original = globalThis.fetch
  const day = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)
  const run = (host: string, sale: boolean, text: string, told: string[] = []) => {
    globalThis.fetch = (async (url: string | URL | Request) =>
      new Response(
        JSON.stringify(
          String(url).includes('loyalty/tiers')
            ? TIERS
            : sale
              ? { enabled: true, event_label: 'Sale thử', discount_percent: 6, active_start_at: `${day}T00:00:00+07:00`, active_end_at: `${day}T23:59:59+07:00` }
              : { enabled: false }
        ),
        { status: 200 }
      )) as typeof fetch
    return resolveShopPolicyContext({
      text,
      guidance: null,
      lookupUrl: host ? `https://${host}/api/v1/shipping/lookup` : null,
      row: { sku: 'X1001', name: 'Áo A', price_hint: '900.000đ' },
      deposit: null,
      recentShopBodies: told,
      buying: false,
      hasOrder: false,
      staffTold: false,
    })
  }
  try {
    const plain = await run('khong-sale.example', false, 'chất vải dày không')
    assert.doesNotMatch(plain.promptNote, /thân quen|chỉ có khi khách tự đặt/)
    assert.equal(plain.webOffer, false)
    const asked = await run('khong-sale.example', false, 'có giảm giá không')
    assert.match(asked.promptNote, /không có đợt giảm giá chung/)
    assert.match(asked.promptNote, /mua đủ 3 triệu/)
    assert.equal(asked.volatile, true)
    assert.equal(asked.webOffer, true)
    const during = await run('dang-sale.example', true, 'chất vải dày không')
    assert.match(during.promptNote, /đang có Sale thử/)
    assert.match(during.promptNote, /khách hàng thân quen/)
    assert.equal(during.webOffer, true)
    const again = await run('dang-sale.example', true, 'chất vải dày không', ['Chị thành khách hàng thân quen ạ.'])
    assert.doesNotMatch(again.promptNote, /thân quen/)
    const inChat = await run('', true, 'có giảm giá không')
    assert.doesNotMatch(inChat.promptNote, /thân quen/)
    assert.equal(inChat.webOffer, false)
  } finally {
    globalThis.fetch = original
  }
})
