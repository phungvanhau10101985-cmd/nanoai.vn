import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildClosestPhotoReply,
  buildShopPhotoNotice,
  captionReportsDefect,
  closestPhotoAwaitingAnswer,
  cropRectForBox,
  mergePhotoCandidates,
  ocrLooksLikeCheckoutPage,
  pageProductSlugFromLandingUrl,
  parseShopPhotoReading,
  photoMatchedByShape,
  pickShopPhotoProduct,
  sameProductName,
  shapeMatchOpening,
  strongestPhotoMatchFirst,
  textConfirmsClosestPhoto,
  textRejectsClosestPhoto,
  type ShopPhotoCandidate,
} from './partner-ai-shop-photo'

const mau = (sku: string, score?: number, name = `Áo khoác nam ${sku}`): ShopPhotoCandidate => ({
  inventoryId: `id-${sku}`,
  name,
  sku,
  image_url: 'https://a.example/x.jpg',
  score,
})

const chon = (over: Partial<Parameters<typeof pickShopPhotoProduct>[0]>) =>
  pickShopPhotoProduct({
    kind: 'product',
    candidates: [],
    page: null,
    named: null,
    hasProductPhoto: true,
    hasQuestion: false,
    ...over,
  })

test('mẫu giống nhất bị đẩy xuống dưới thì đưa lên đầu, chỉ khi đủ giống', () => {
  assert.deepEqual(strongestPhotoMatchFirst([mau('X1', 0.8), mau('X2', 0.93)]).map((c) => c.sku), ['X2', 'X1'])
  assert.deepEqual(strongestPhotoMatchFirst([mau('X1', 0.7), mau('X2', 0.8)]).map((c) => c.sku), ['X1', 'X2'])
  assert.deepEqual(strongestPhotoMatchFirst([]), [])
})

test('gộp hai lượt tìm lấy điểm cao hơn', () => {
  const merged = mergePhotoCandidates([mau('X1', 0.7), mau('X2', 0.75)], [mau('X1', 0.9)])
  assert.deepEqual(merged.map((c) => [c.sku, c.score]), [['X1', 0.9], ['X2', 0.75]])
})

test('ảnh chụp trang shop: tin mẫu của trang đang mở', () => {
  const candidates = [mau('X1', 0.85), mau('X2', 0.82)]
  assert.equal(chon({ kind: 'shop_page', candidates, page: mau('X2') }).picked?.sku, 'X2')
  assert.equal(chon({ kind: 'shop_page', candidates, page: mau('X2') }).match, 'page')
  assert.equal(chon({ kind: 'shop_page', candidates: [], page: mau('X2'), hasProductPhoto: false }).picked?.sku, 'X2')
})

test('ảnh món đồ khác hẳn trang đang mở thì không lấy mẫu của trang', () => {
  const far = chon({ candidates: [mau('X1', 0.87), mau('X3', 0.76)], page: mau('X2') })
  assert.equal(far.picked, null)
  assert.equal(far.closest?.sku, 'X1')
  assert.equal(chon({ candidates: [mau('X1', 0.92), mau('X2', 0.83)], page: mau('X2') }).picked?.sku, 'X1')
})

test('tên in trên ảnh đúng mẫu nào thì lấy mẫu đó', () => {
  const r = chon({ kind: 'shop_page', candidates: [mau('X1', 0.95)], page: mau('X1'), named: mau('X9') })
  assert.deepEqual([r.picked?.sku, r.match], ['X9', 'name'])
})

test('chỉ giống về hình: hai mẫu sát nhau thì hỏi lại, có câu hỏi kèm thì trả lời theo mẫu giống nhất', () => {
  const near = [mau('X1', 0.89), mau('X2', 0.885)]
  assert.equal(chon({ candidates: near }).picked, null)
  assert.equal(chon({ candidates: near }).closest?.sku, 'X1')
  const asked = chon({ candidates: near, hasQuestion: true })
  assert.deepEqual([asked.picked?.sku, asked.match], ['X1', 'shape'])
  assert.equal(chon({ candidates: [mau('X1', 0.65)], hasQuestion: true }).closest, null)
})

test('mẫu giống nhất là hàng chỉ còn một size thì nói mẫu hàng thường giống gần bằng', () => {
  const single = mau('X1/2XL/1', 0.8, 'Sale Sốc Chỉ size 2XL Áo khoác nam')
  assert.equal(chon({ candidates: [single, mau('X2', 0.78)] }).closest?.sku, 'X2')
  assert.equal(chon({ candidates: [single, mau('X2', 0.71)] }).closest?.sku, 'X1/2XL/1')
})

test('đọc kết quả AI xem ảnh', () => {
  const ok = parseShopPhotoReading('```json\n{"kind":"order","productName":"","orderCode":"#DH900123"}\n```')
  assert.deepEqual([ok?.kind, ok?.orderCode], ['order', 'DH900123'])
  assert.equal(parseShopPhotoReading('{"kind":"cart","orderCode":"WELCOME188"}')?.orderCode, '')
  assert.equal(parseShopPhotoReading('{"kind":"khac"}'), null)
  assert.equal(parseShopPhotoReading('không có'), null)
})

test('cắt ảnh theo khung món đồ', () => {
  assert.deepEqual(cropRectForBox({ top: 200, left: 0, bottom: 700, right: 1000 }, 1000, 2000), {
    left: 0,
    top: 400,
    width: 1000,
    height: 1000,
  })
  assert.equal(cropRectForBox({ top: 0, left: 0, bottom: 1000, right: 1000 }, 1000, 2000), null)
  assert.equal(cropRectForBox(null, 1000, 2000), null)
})

test('so tên trên ảnh với tên trong kho', () => {
  const stored = 'Áo khoác phao nữ da cừu dáng ngắn cổ lông — màu đen'
  assert.equal(sameProductName('Áo Khoác Phao Nữ Da Cừu Dáng Ng...', stored), true)
  assert.equal(sameProductName('Áo Khoác Phao Nữ Da...', stored), true)
  assert.equal(sameProductName('Áo khoác dạ nữ dáng dài cổ vest', stored), false)
  assert.equal(sameProductName('Áo khoác', stored), false)
})

test('đường dẫn trang mẫu khách đang mở', () => {
  const page = encodeURIComponent('https://shop.example/products/ao-khoac-nam-x1001?a=1')
  assert.equal(pageProductSlugFromLandingUrl(`https://a.example/messaging/p/x?embed=1&embed_page=${page}`), 'ao-khoac-nam-x1001')
  assert.equal(pageProductSlugFromLandingUrl('https://a.example/messaging/p/x'), null)
  assert.equal(pageProductSlugFromLandingUrl(null), null)
})

test('nhận ra ảnh trang giỏ hàng, không nhầm trang đơn đã đặt', () => {
  assert.equal(ocrLooksLikeCheckoutPage('Giỏ hàng (2)\nXóa tất cả\nMã giảm giá WELCOME188\nTổng thanh toán'), true)
  assert.equal(ocrLooksLikeCheckoutPage('Đơn hàng DH900123\nĐịa chỉ giao hàng\nTổng thanh toán'), false)
  assert.equal(ocrLooksLikeCheckoutPage('Áo khoác nam 1.000.000đ'), false)
})

test('khách xác nhận hoặc bác mẫu shop vừa hỏi', () => {
  for (const t of ['đúng rồi', 'Đúng rồi ạ', 'phải em', 'vâng ạ', 'ok shop']) assert.equal(textConfirmsClosestPhoto(t), true, t)
  for (const t of ['đúng rồi có size L không', 'không phải', 'mẫu khác', 'ok giá bao nhiêu']) {
    assert.equal(textConfirmsClosestPhoto(t), false, t)
  }
  for (const t of ['không phải mẫu này', 'ko đúng', 'nhầm mẫu rồi']) assert.equal(textRejectsClosestPhoto(t), true, t)
  assert.equal(textRejectsClosestPhoto('có màu đen không'), false)
})

test('nhớ mẫu vừa hỏi lại khách, chỉ khi là tin shop gần nhất', () => {
  const asked = { direction: 'outbound', raw_payload: { vision_closest: { sku: 'X1', name: 'Áo', question: 'giá', asked: true } } }
  assert.deepEqual(closestPhotoAwaitingAnswer([asked, { direction: 'inbound' }]), { sku: 'X1', name: 'Áo', question: 'giá', asked: true })
  assert.equal(closestPhotoAwaitingAnswer([asked, { direction: 'outbound', raw_payload: null }]), null)
})

test('câu hỏi xác nhận mẫu', () => {
  assert.equal(
    buildClosestPhotoReply({
      closest: { name: 'Áo khoác nam cổ bẻ — Đen, Xám', sku: 'X1', price_hint: '900.000đ' },
      address: 'anh',
      hasSimilar: true,
      hasQuestion: false,
    }),
    'Em thấy ảnh giống mẫu Áo khoác nam cổ bẻ (mã X1) nhất, giá 900.000đ. Có phải mẫu này không ạ? Em gửi kèm vài mẫu tương tự để anh so thêm.'
  )
  assert.equal(shapeMatchOpening('Áo khoác nam', 'X1'), 'Em thấy ảnh giống mẫu Áo khoác nam (mã X1) nhất, đúng mẫu này không ạ?')
  assert.equal(shapeMatchOpening('', null), '')
  assert.equal(photoMatchedByShape({ photo_match: 'shape' }), true)
  assert.equal(photoMatchedByShape({ photo_match: 'page', page_context: { source: 'image_visual_lock' } }), false)
  assert.equal(photoMatchedByShape({ page_context: { source: 'widget_page' } }), false)
})

test('ảnh Zalo đầy bạn bè, giỏ hàng, hàng lỗi: trả lời đúng việc trong ảnh', () => {
  const zalo = buildShopPhotoNotice({ kind: 'zalo_full', address: 'chị', zaloDial: '0900000001' })
  assert.match(zalo, /đang đầy/)
  assert.match(zalo, /0900000001 rồi bấm Nhắn tin/)
  assert.doesNotMatch(buildShopPhotoNotice({ kind: 'zalo_full', address: 'chị', zaloDial: null, alreadySaid: true }), /đang đầy/)
  assert.match(buildShopPhotoNotice({ kind: 'cart', address: 'anh', zaloDial: null, productName: 'Áo khoác nam, đen' }), /giỏ hàng mẫu Áo khoác nam, nên đơn chưa đặt xong/)
  assert.match(buildShopPhotoNotice({ kind: 'item_defect', address: 'anh/chị', zaloDial: null }), /mã đơn hoặc số điện thoại/)
})

test('khách báo hàng lỗi kèm ảnh mà chưa nói đơn nào', () => {
  assert.equal(captionReportsDefect('bị lỗi như này thì sao shop'), true)
  assert.equal(captionReportsDefect('áo bị rách'), true)
  assert.equal(captionReportsDefect('DH900123 bị rách'), false)
  assert.equal(captionReportsDefect('size này là bao nhiêu'), false)
})
