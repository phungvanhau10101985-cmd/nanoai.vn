import assert from 'node:assert/strict'
import test from 'node:test'
import { vipomallApiDetailToProductData } from '@/lib/messaging/listing-import/vipomall-api'
import {
  asksProductAttribute,
  buildProductSourceInfo,
  emptyProductSourceInfo,
  formatProductSourceInfoForPrompt,
  mergeProductSourceInfo,
  parseProductSourceInfo,
  productSourcePromptLines,
  sourceDescriptionLines,
  sourceImageLines,
} from './source-info'

const attr = (attribute_name: string, ...attribute_value_list: string[]) => ({ attribute_name, attribute_value_list })
const sku = (size: string, sizeSrc: string, weight: number, box: number[] = [0, 0, 0]) => ({
  sku_id: size,
  price: 50,
  stock: 10,
  weight,
  length: box[0],
  width: box[1],
  height: box[2],
  sku_prop_list: [
    { prop_name: 'Màu sắc', original_prop_name: '颜色', value_name: 'Đen', original_value_name: '黑色' },
    { prop_name: 'Kích cỡ', original_prop_name: '尺码', value_name: size, original_value_name: sizeSrc },
  ],
})

/** Rút gọn từ phản hồi thật của Vipomall. */
const detail = {
  product_name: 'Quần thể thao lót nỉ',
  original_product_name: '加绒运动裤',
  description: '<p>跟高：10.5CM左右</p><p>有需要定制的老板联系客服</p><img src="https://cbu01.alicdn.com/img/a.jpg">',
  main_img_url_list: ['https://cbu01.alicdn.com/img/main.jpg'],
  product_attribute_list: [
    attr('Chất liệu vải', 'Nylon 89%'),
    attr('Trọng lượng', '0.64kg'),
    attr('Trọng lượng cả bì', '1'),
    attr('Xuất xứ', 'Ôn Châu, Chiết Giang'),
    attr('Nguồn hàng chuyên xuất khẩu xuyên biên giới', 'Có'),
    attr('Chất liệu lớp lót', 'Khác'),
    attr('Có lót nỉ hay không', 'Có'),
    attr('Kích cỡ', 'M-90-120 jin', 'L-120-140 jin'),
  ],
  product_sku_info_list: [
    sku('M-90-120 jin', 'M-90-120斤', 0.92, [44, 36, 4.5]),
    sku('L【đề xuất 120–140 cân Trung Quốc】', 'L【建议120-140斤】', 1.1, [44, 36, 4.5]),
  ],
}

const build = () => {
  const productData = vipomallApiDetailToProductData(detail, 'https://vipomall.vn/san-pham/1', '1', 10)
  const info = buildProductSourceInfo({
    platform: 'vipomall',
    raw: detail,
    productData,
    sourceUrl: 'https://vipomall.vn/san-pham/1?platform_type=10',
    origin: 'import',
  })
  assert.ok(info)
  return { info, productData }
}

test('cào hàng: giữ đủ thông số, cân nặng mã hàng và size đã ra kg', () => {
  const { info, productData } = build()
  assert.equal(info.attributes.length, 8)
  assert.deepEqual(info.skus.map((s) => s.weight_kg), [0.92, 1.1])
  assert.deepEqual(info.skus[0].package_cm, [44, 36, 4.5])
  assert.match(info.skus[0].label, /M-45-60 kg/)
  assert.ok((productData.sizes as string[]).every((s) => !/Trung Quốc|jin|斤/.test(s)))
  assert.deepEqual(info.description, ['跟高：10.5CM左右'])
})

test('AI chỉ đọc thông số của sản phẩm, không thấy xuất xứ, nguồn hàng, size gốc, giá trị trống', () => {
  const lines = productSourcePromptLines(build().info, 'quần này nặng bao nhiêu')
  assert.equal(lines[0], 'Cân nặng: khoảng 0,92-1,1 kg, tính cả bao bì')
  assert.equal(lines[1], 'Trọng lượng: 0,64 kg')
  const all = lines.join('\n')
  assert.match(all, /Chất liệu vải: Nylon 89%/)
  assert.match(all, /Có lót nỉ hay không: Có/)
  assert.match(all, /Trọng lượng cả bì: 1 kg \(tính cả bao bì\)/)
  assert.doesNotMatch(all, /Chiết Giang|xuyên biên giới|jin|Khác|44|4\.5/)
})

test('AI không thấy hạn gửi hàng, tình trạng kho, phân phối, in logo của nhà cung cấp', () => {
  const hidden = [
    ['Thời gian gửi hàng muộn nhất', '3 ngày'],
    ['Thời hạn gửi hàng muộn nhất', '4-7 ngày'],
    ['Tình trạng kho', 'Theo đơn hàng'],
    ['Tình trạng hàng', 'Có'],
    ['Có hỗ trợ tùy chỉnh không', 'Hỗ trợ đặt làm riêng, khắc laser'],
    ['In thêm LOGO', 'Có'],
    ['Gia công theo yêu cầu', 'Có'],
    ['Ngưỡng tham gia phân phối', 'Giao hàng trực tiếp từng sản phẩm'],
    ['Loại hình thương mại quốc tế', 'Xuất khẩu'],
    ['Thị trường tiêu thụ chính', 'Châu Phi / Châu Âu'],
    ['Mùa năm niêm yết', 'Mùa hè năm 2020'],
    ['Mã kiểu dáng', 'K373'],
    ['011', 'Youngor, K-Boxing'],
    ['主要销售地区', '非洲 / 欧洲'],
  ]
  const kept = [
    ['Kiểu dáng', 'Giày lười'],
    ['Quy trình gia công', 'Dệt kim'],
    ['Mùa phù hợp', 'Mùa hè'],
    ['Có mũ trùm đầu', 'Không có mũ trùm'],
    ['适合季节', '冬季'],
  ]
  const info = {
    ...emptyProductSourceInfo('chat_rescan'),
    attributes: [...hidden, ...kept].map(([name, value]) => ({ name, value })),
  }
  assert.deepEqual(productSourcePromptLines(info, 'bao lâu thì gửi hàng'), kept.map(([name, value]) => `${name}: ${value}`))
})

test('dòng đúng câu hỏi lên trước, hàng bảng size đi cùng tiêu đề', () => {
  const info = {
    ...emptyProductSourceInfo('chat_rescan'),
    attributes: [{ name: 'Chức năng', value: 'Chống nhăn' }],
    images: [{ url: 'https://x/1.jpg', lines: ['内里加绒全覆盖', '尺码 | 腰围 | 裤长', 'M | 72 | 101', 'XL | 80.5 | 105'] }],
  }
  assert.deepEqual(productSourcePromptLines(info, 'quần dài bao nhiêu cm').slice(0, 3), ['尺码 | 腰围 | 裤长', 'M | 72 | 101', 'XL | 80.5 | 105'])
  assert.equal(productSourcePromptLines(info, 'có chống nước không')[0], 'Chức năng: Chống nhăn')
  const arrows = { ...info, images: [{ url: 'https://x/2.jpg', lines: ['30cm', '60cm | 60cm', '30*22*10cm'] }] }
  assert.deepEqual(productSourcePromptLines(arrows, 'rộng bao nhiêu'), ['30*22*10cm', 'Chức năng: Chống nhăn'])
  assert.equal(formatProductSourceInfoForPrompt(null, 'x'), '')
  assert.equal(formatProductSourceInfoForPrompt({ images: [] }, 'x'), '')
  assert.match(formatProductSourceInfoForPrompt(info, 'x'), /đã là kg, đọc nguyên, không chia đôi/)
})

test('khối thông tin có giới hạn chữ', () => {
  const info = {
    ...emptyProductSourceInfo('chat_rescan'),
    attributes: Array.from({ length: 120 }, (_, i) => ({ name: `Thông số ${i}`, value: 'x'.repeat(100) })),
  }
  assert.ok(productSourcePromptLines(info, '').join('').length <= 2400)
})

test('ảnh ghép sản phẩm khác kèm giá và ảnh xưởng thì bỏ cả ảnh', () => {
  const block = (text: string, y: number) => ({ text, bbox: [0, y, 300, y + 20] as [number, number, number, number] })
  assert.deepEqual(sourceImageLines([block('女士手提包 真皮', 0), block('¥72 ¥69', 40), block('¥75', 80)]), [])
  assert.deepEqual(sourceImageLines([block('走进工厂', 0), block('厂房面积 2500m²', 40)]), [])
  assert.deepEqual(sourceImageLines([block('更换颜色', 0), block('40*30*33cm', 40)]), [])
  assert.deepEqual(sourceImageLines([block('面料 100%棉', 0), block('KEEP OUT THE COLD', 40), block('583', 80)]), ['面料 100%棉'])
})

test('lời hứa đổi trả, bảo hành, tặng ship của bên bán không lọt vào, «không phai màu» vẫn giữ', () => {
  const block = (text: string, i: number) => ({ text, bbox: [0, i * 40, 300, i * 40 + 20] as [number, number, number, number] })
  const rows = ['质量不满意退颜色不满意退', '赠送运费险', '180天保修!', '桃卿旗舰店', '执行退一赔一', '面料不会退色', '跟高 2.5 厘米'].map(block)
  assert.deepEqual(sourceImageLines(rows), ['面料不会退色', '跟高 2.5 厘米'])
})

test('mô tả chèn nhiều sản phẩm khác: chỉ giữ dòng nhãn và giá trị', () => {
  assert.deepEqual(
    sourceDescriptionLines('<p>新款羽绒服女秋冬</p><p>￥332.00</p><p>￥285.00</p><p>面料：羊毛混纺</p><p>{"a":1}</p><p>null</p>'),
    ['面料：羊毛混纺']
  )
  assert.deepEqual(sourceDescriptionLines(null), [])
})

test('gộp: quét lại thay thông số, chữ ảnh gộp theo từng ảnh; bản địa hóa không xóa thông số', () => {
  const first = build().info
  const fromImages = {
    ...emptyProductSourceInfo('localization'),
    images: [{ url: 'https://cbu01.alicdn.com/img/a.jpg?x=1', lines: ['面料 棉'] }],
  }
  const merged = mergeProductSourceInfo(first, fromImages)
  assert.equal(merged.attributes.length, 8)
  assert.equal(merged.origin, 'import')
  assert.equal(merged.images.length, 1)
  const again = mergeProductSourceInfo(merged, {
    ...first,
    origin: 'chat_rescan',
    images: [
      { url: 'https://cbu01.alicdn.com/img/a.jpg', lines: ['面料 100%棉'] },
      { url: 'https://cbu01.alicdn.com/img/b.jpg', lines: ['M | 72'] },
    ],
  })
  assert.equal(again.origin, 'chat_rescan')
  assert.deepEqual(again.images.map((i) => i.lines[0]), ['面料 100%棉', 'M | 72'])
  assert.deepEqual(parseProductSourceInfo(JSON.parse(JSON.stringify(again))), again)
})

test('PandaMall: lấy cặp nhãn - giá trị từ bảng thông số', () => {
  const info = buildProductSourceInfo({
    platform: 'pandamall',
    raw: { title: 'Áo', info_texts: ['Chất liệu: Cotton', 'Trọng lượng: 1.3斤'], description_text: '袖长：60cm', body_text_sample: '' },
    productData: {},
    sourceUrl: 'https://pandamall.vn/1688/detail/1',
    origin: 'chat_rescan',
  })
  assert.ok(info)
  const lines = productSourcePromptLines(info, 'nặng bao nhiêu')
  assert.ok(lines.includes('Chất liệu: Cotton'))
  assert.ok(lines.includes('Trọng lượng: 0,65 kg'))
  assert.ok(lines.includes('袖长：60cm'))
  assert.equal(buildProductSourceInfo({ platform: 'pandamall', raw: {}, productData: {}, sourceUrl: '', origin: 'import' }), null)
})

test('PandaMall đòi đăng nhập hoặc không hiện sản phẩm thì không lưu gì', () => {
  const login = {
    page_url: 'https://pandamall.vn/login',
    title: 'Dịch vụ mua hộ, vận chuyển hàng Trung giá rẻ, Uy Tín',
    body_text_sample: 'PANDAMALL\nĐăng nhập\nTheo dõi chúng tôi:\nFacebook',
    info_texts: [],
    variant_rows: [],
    gallery_images: [],
    detail_images: [],
    description_text: '',
  }
  const built = (raw: unknown) =>
    buildProductSourceInfo({ platform: 'pandamall', raw, productData: {}, sourceUrl: '', origin: 'chat_rescan' })
  assert.equal(built(login), null)
  assert.equal(built({ ...login, page_url: 'https://pandamall.vn/1688/detail/1' }), null)
  assert.equal(built({ ...login, info_texts: ['Chất liệu: Cotton'] }), null)
})

test('nhận ra câu hỏi về đặc điểm sản phẩm, khớp trọn từ', () => {
  for (const q of ['áo này nặng bao nhiêu kg', 'chất gì vậy shop', 'túi có mấy ngăn', 'có chống nước không', 'giặt máy được không', 'quần dài bao nhiêu'])
    assert.equal(asksProductAttribute(q), true, q)
  for (const q of ['bao giờ có hàng', 'dạ vâng', 'theo mẫu nhé', 'giá bao nhiêu vậy shop', 'ship về Huế mấy ngày']) assert.equal(asksProductAttribute(q), false, q)
})

test('sản phẩm hơn 40 ảnh có chữ thì giữ đủ, không mất ảnh đầu', () => {
  const images = Array.from({ length: 61 }, (_, i) => ({ url: `https://a/${i}.jpg`, lines: [`chữ ${i}`] }))
  const merged = mergeProductSourceInfo(null, { ...emptyProductSourceInfo('chat_rescan'), images })
  assert.equal(merged.images.length, 61)
  assert.deepEqual(merged.images[0].lines, ['chữ 0'])
})
