import assert from 'node:assert/strict'
import test from 'node:test'
import { rewriteInChatOrderClaim, webCheckoutRouterLines } from '@/lib/messaging/partner-ai-web-checkout'

const web = { guest_purchase_flow: 'external_cart_url', shop_checkout_login_required: true }
const webNoLogin = { ...web, shop_checkout_login_required: false }
const inChat = { guest_purchase_flow: 'in_chat', shop_checkout_login_required: true }
const LOGIN = 'Đặt trên web cần đăng nhập bằng Google hoặc mã gửi về email ạ.'

test('shop đặt trên web: prompt nêu đủ các bước và cấm nói đặt trong chat', () => {
  const lines = webCheckoutRouterLines(web)!
  assert.match(lines.goal, /mở trang đặt hàng trên web/)
  assert.match(lines.buyNow, /chọn màu, size, số lượng → đăng nhập bằng Google hoặc mã gửi về email → điền địa chỉ nhận hàng → chuyển tiền cọc/)
  assert.match(lines.buyNow, /Cấm nói không cần đăng nhập/)
  assert.doesNotMatch(webCheckoutRouterLines(webNoLogin)!.buyNow, /đăng nhập/)
})

test('shop bán trong chat giữ nguyên prompt và câu trả lời', () => {
  const body = 'Anh không cần đăng nhập đâu, bấm “Mua ngay” trên thẻ để lên đơn trong chat nhé.'
  assert.equal(webCheckoutRouterLines(inChat), null)
  assert.equal(webCheckoutRouterLines({}), null)
  assert.equal(rewriteInChatOrderClaim(body, inChat), body)
})

test('câu thật «lên đơn trong chat» đổi thành đặt hàng trên web', () => {
  const cases: Array<[string, string]> = [
    ['Anh bấm “Mua ngay” trên thẻ để chọn màu, size và lên đơn trong chat nhé.', 'Anh bấm “Mua ngay” trên thẻ để chọn màu, size và đặt hàng trên web nhé.'],
    ['Chị bấm “Mua ngay” để hoàn tất đơn ngay trong chat này ạ.', 'Chị bấm “Mua ngay” để đặt hàng trên web ạ.'],
    ['rồi điền thông tin nhận hàng là lên đơn trong chat luôn.', 'rồi điền thông tin nhận hàng là đặt xong trên web.'],
    ['Anh bấm "Mua ngay" trên thẻ để chốt đơn màu đen size 42 trong chat nhé', 'Anh bấm "Mua ngay" trên thẻ để đặt hàng màu đen size 42 trên web nhé'],
  ]
  for (const [before, after] of cases) assert.equal(rewriteInChatOrderClaim(before, web), after)
})

test('câu không nói cách đặt giữ nguyên từng chữ', () => {
  for (const body of [
    'Em chưa tra được đơn trong chat nên chưa xác nhận được đơn đã lên chưa.',
    'Ảnh mẫu chưa hiện lên trong chat bên em, chị gửi lại giúp em.',
    'Giá 1.140.000đ, cọc 20%. Anh cần gì cứ nhắn em nhé!\n\nHàng về 6–12 ngày.',
    'Đặt qua Zalo thì không cần email, nhưng không có giảm giá của web ạ.',
    'Chuyển khoản không cần tài khoản ngân hàng riêng của shop ạ.',
  ]) assert.equal(rewriteInChatOrderClaim(body, web), body)
})

test('không được nói khỏi cần đăng nhập khi web đòi đăng nhập', () => {
  assert.equal(
    rewriteInChatOrderClaim('Chị có thể đặt hàng không cần đăng nhập, chỉ cần nhập thông tin nhận hàng khi đặt. Hàng về trong 6–12 ngày.', web),
    `${LOGIN} Hàng về trong 6–12 ngày.`
  )
  assert.equal(
    rewriteInChatOrderClaim('Không sao chị, đặt hàng trên web không bắt buộc phải có email.', web),
    LOGIN
  )
  assert.equal(
    rewriteInChatOrderClaim('Anh cứ bấm “Mua ngay” rồi nhập số điện thoại, bên em gọi qua Zalo, không cần email nhận tin cũng được.', web),
    LOGIN
  )
  const free = 'Đặt trên web không cần đăng nhập ạ.'
  assert.equal(rewriteInChatOrderClaim(free, webNoLogin), free)
})
