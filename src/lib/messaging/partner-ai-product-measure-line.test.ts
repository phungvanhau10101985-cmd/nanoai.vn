import assert from 'node:assert/strict'
import test from 'node:test'
import { hiddenProductMeasureText } from './partner-ai-product-measure-line'

const note = (specs: Record<string, string>, extra = '') =>
  JSON.stringify({ product_info: { name: 'x'.repeat(700), extra }, specifications: specs })
const hidden = (specs: Record<string, string>, visible = '') => hiddenProductMeasureText({ consult_note: note(specs) }, visible)

test('túi U4015: lấy đúng dòng kích thước nằm sau đoạn AI đọc được', () => {
  const consult_note = note({
    thong_so_kich_thuoc_vi:
      'Kích thước: khoảng 20×15×8 cm (dài × rộng × cao) – tùy biến thể.\nChất liệu: da bò thật (crazy horse).\nDây đeo: có thể điều chỉnh.',
  })
  assert.equal(
    hiddenProductMeasureText({ consult_note }, consult_note.slice(0, 700)),
    'Kích thước: khoảng 20×15×8 cm (dài × rộng × cao) – tùy biến thể'
  )
})

test('AI đã đọc được dòng đó thì không đưa thêm', () => {
  const consult_note = JSON.stringify({ specifications: { thong_so_kich_thuoc_vi: 'Kích thước: khoảng 25×18×5 cm\nMột ngăn' } })
  assert.equal(hiddenProductMeasureText({ consult_note }, consult_note.slice(0, 700)), '')
})

test('giày: cao gót, đế; thiếu trong dòng kích thước thì lấy từ mục cao gót', () => {
  assert.equal(
    hidden({ thong_so_kich_thuoc_vi: 'Miệng nông, mũi tròn\nGót thô cao ~8–10 cm, đế platform ~2–3 cm\nSize: 34–42', heel_height: 'Gót khoảng 8–10 cm' }),
    'Gót thô cao ~8–10 cm (cao gót này đã tính cả đế platform ~2–3 cm)'
  )
  assert.equal(hidden({ heel_height: '6-8 cm' }), 'Cao gót/đế: 6-8 cm')
  assert.equal(hidden({ heel_height: '6-8 cm' }, 'heel_height":"6-8 cm"'), '')
  assert.equal(hidden({ heel_height: 'Đế bệt' }), '')
})

test('cao gót và đế trước: ghi rõ đã gồm để AI không cộng thành số khác', () => {
  assert.equal(
    hidden({ thong_so_kich_thuoc_vi: 'Chiều cao gót: 13 cm\nĐế platform: khoảng 3,5 cm\nForm mũi: vuông' }),
    'Chiều cao gót: 13 cm (cao gót này đã tính cả Đế platform: khoảng 3,5 cm)'
  )
  assert.equal(
    hidden({ thong_so_kich_thuoc_vi: 'Đế platform dày ~3–4 cm\nGót vuông cao ~8–10 cm' }),
    'Đế platform dày ~3–4 cm; Gót vuông cao ~8–10 cm (cao gót đã tính cả đế trước)'
  )
  const total = 'Đế platform dày ~4 cm, gót vuông cao ~4 cm, tổng chiều cao gót ~8 cm'
  assert.equal(hidden({ thong_so_kich_thuoc_vi: total }), total)
  // Phần độn bên trong là số cộng thêm thật, không đụng vào.
  assert.equal(hidden({ heel_height: 'Gót 9cm, đế tăng chiều cao 5cm' }), 'Gót 9cm, đế tăng chiều cao 5cm')
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Đế dày ~5–6 cm' }), 'Đế dày ~5–6 cm')
})

test('ghi chú bị cắt ở 2000 ký tự thì lấy từ thông tin sản phẩm, ghi chú cụt vẫn đọc được', () => {
  const specs = { specifications: { thong_so_kich_thuoc_vi: 'Chiều dài áo: 65–80 cm; Cổ bẻ' } }
  assert.equal(hiddenProductMeasureText({ consult_note: '{"variants":{"sizes":"M', product_info_json: specs }, ''), 'Chiều dài áo: 65–80 cm')
  assert.equal(
    hiddenProductMeasureText({ consult_note: '{"specifications":{"thong_so_kich_thuoc_vi":"Chiều dài áo: 65–80 cm\\nCổ b' }, ''),
    'Chiều dài áo: 65–80 cm'
  )
})

test('bỏ kích thước hộp, gói hàng, mức chống nước và dòng tự ghi là ước lượng', () => {
  for (const line of [
    'Kích thước đóng gói: 34×20×12 cm',
    'Kích thước hộp: 35×20×12 cm',
    'Khối lượng đóng gói: 33,5 × 23,5 × 12 cm',
    'Chiều dài hộp: 34.5 cm, rộng 20 cm',
    'Chỉ số chống nước: 5000 mm',
    'Kích thước: khoảng 18x10x5 cm – ước tính từ hình',
    'Sai số kích thước: 1–3 cm',
  ])
    assert.equal(hidden({ thong_so_kich_thuoc_vi: line }), '', line)
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Kích thước: 18×10×5 cm (dạng hộp cứng)' }), 'Kích thước: 18×10×5 cm (dạng hộp cứng)')
})

test('cân nặng người mặc và chiều dài bàn chân đã có bảng riêng, không đưa ở đây', () => {
  assert.equal(
    hidden({ thong_so_kich_thuoc_vi: 'Size M (dưới 130 kg), L (dưới 145 kg); dài áo 80-100 cm; tay dài' }),
    'dài áo 80-100 cm'
  )
  assert.equal(hidden({ thong_so_kich_thuoc_vi: '170/110: Cao 165-175cm, nặng 100-115kg' }), '')
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Size: 35–43 (tương ứng chiều dài chân khoảng 22,5–27,5 cm)' }), '')
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Size 40 – dài bàn chân ~250 mm' }), '')
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Chiều dài chân váy: 78 cm' }), 'Chiều dài chân váy: 78 cm')
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Bốn bánh: tổng dài 143 cm, nặng ~3 kg' }), 'Bốn bánh: tổng dài 143 cm, nặng ~3 kg')
})

test('mẫu không ghi số đo, ghi chú thường hoặc trống thì không thêm gì', () => {
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Form giày Mary Jane\nĐế dày, gót thô\nSize: 35–43' }), '')
  assert.equal(hiddenProductMeasureText({ consult_note: 'Túi dài 20 cm' }, ''), '')
  assert.equal(hiddenProductMeasureText({ consult_note: null, product_info_json: null }, ''), '')
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Chiều dài đầm: ngang gối (midi)\nCổ tròn' }), 'Chiều dài đầm: ngang gối (midi)')
})

test('túi: kèm dòng đựng được gì, nhưng không có số đo thì không thêm', () => {
  assert.equal(
    hidden({ thong_so_kich_thuoc_vi: 'Kích thước: khoảng 20×12×5 cm\nNơ bướm kim loại\nPhù hợp đựng điện thoại, son, thẻ' }),
    'Kích thước: khoảng 20×12×5 cm; Phù hợp đựng điện thoại, son, thẻ'
  )
  assert.equal(hidden({ thong_so_kich_thuoc_vi: 'Phù hợp đựng điện thoại, son, thẻ' }), '')
})

test('dài quá thì dừng ở ý trọn vẹn', () => {
  const out = hidden({ thong_so_kich_thuoc_vi: Array.from({ length: 30 }, (_, i) => `Mẫu ${i}: dài ${50 + i} cm, rộng 20 cm`).join('\n') })
  assert.ok(out.length <= 420 && out.endsWith('rộng 20 cm'))
})
