import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  fixStaffShippingReply,
  sayStaffShipping,
  staffShippingForOrder,
  staffWordsFromChat,
  staffWordsPromptNote,
  type StaffTalkLine,
} from '@/lib/messaging/partner-ai-staff-words'

const NOW = Date.UTC(2026, 11, 28, 8, 0)
let tick = 0
const line = (who: 'khach' | 'ai' | 'nv', body: string, raw: StaffTalkLine['raw_payload'] = null): StaffTalkLine => ({
  direction: who === 'khach' ? 'inbound' : 'outbound',
  body,
  created_at: new Date(NOW - 3_600_000 + tick++ * 1000).toISOString(),
  raw_payload: raw,
  sender_admin_id: who === 'nv' ? 'staff-1' : null,
})
const words = (lines: StaffTalkLine[], sku: string | null = null) => staffWordsFromChat(lines, sku, NOW)
const SHIP = 'HÔM NAY BÊN EM GỬI KHOẢNG MẤY NGÀY TỚI ANH CHỊ NHẬN ĐƯỢC Ạ \\'

test('nhân viên đã báo ngày gửi: câu tra đơn theo lời đó, không đọc «Đang xử lý», «6–12 ngày»', () => {
  const said = words([line('khach', 'có cọc nhưng sao ko thấy giao ạ'), line('nv', SHIP)])
  assert.match(said?.shipping?.quote ?? '', /^Hôm nay bên em gửi khoảng mấy ngày tới anh chị nhận được ạ$/)
  const ship = staffShippingForOrder(said, { orderCode: 'DH9001', finished: false })
  assert.ok(ship)
  const out = sayStaffShipping(
    'Dạ em đã tra đơn DH9001 ạ.\nTình trạng: Đang xử lý.\nSản phẩm: Dép bông.\nĐơn đặt ngày 20/12, hàng thường về trong 6–12 ngày làm việc tính từ ngày đặt, tức khoảng 28/12–5/1 ạ.',
    ship
  )
  assert.doesNotMatch(out, /Đang xử lý|6–12/)
  assert.match(out, /DH9001[\s\S]*Dép bông[\s\S]*Nhân viên shop đã nhắn lúc \d+h\d\d ngày 28\/12: «Hôm nay bên em gửi/)
  const wait = sayStaffShipping('Dạ đơn DH9001 hiện ở bước «Đang xử lý» ạ.\nHàng thường về trong 6–12 ngày ạ.', ship)
  assert.match(wait, /^Dạ về đơn DH9001 ạ\.\nNhân viên shop/)
  assert.equal(sayStaffShipping(out, ship), out)
})

test('đơn đã có mã vận đơn, đã giao, hoặc lời nói về đơn khác thì đọc theo hệ thống', () => {
  const said = words([line('nv', 'Đơn DH9001 mai bên em gửi ạ')])
  assert.ok(staffShippingForOrder(said, { orderCode: 'DH9001', finished: false }))
  assert.equal(staffShippingForOrder(said, { orderCode: 'DH9002', finished: false }), null)
  assert.equal(staffShippingForOrder(said, { orderCode: 'DH9001', trackingNumber: 'EE1', finished: false }), null)
  assert.equal(staffShippingForOrder(said, { orderCode: 'DH9001', finished: true }), null)
})

test('câu không phải lịch giao thì bỏ qua', () => {
  for (const body of [
    'E gửi bảng size ạ',
    'Anh gửi hàng về địa chỉ bên em, bên em nhận được sẽ kiểm tra trong 2 ngày',
    'Chị đặt hàng chị đặt cọc giúp e để hệ thống lên đơn ạ',
    'Hôm nào anh nhận được hàng ạ?',
  ]) {
    assert.equal(words([line('nv', body)])?.shipping ?? null, null, body)
  }
  assert.equal(words([line('ai', SHIP)]), null)
  assert.equal(words([line('nv', 'Mai bên em giao ạ', { marketing_campaign_id: 'c' })]), null)
})

test('size và giá nhân viên nói chỉ dùng cho mẫu đang nói', () => {
  const chat = [
    line('khach', '📷 Mình quan tâm mẫu này "X1001", shop tư vấn cho mình nhé.'),
    line('nv', 'Anh mặc size L nhé'),
    line('nv', 'Mẫu này còn 1282k , freeship'),
  ]
  const said = words(chat, 'X1001')
  assert.equal(said?.size?.advises, true)
  assert.equal(said?.price?.amount, 1_282_000)
  assert.match(staffWordsPromptNote(said), /size L[\s\S]*1282k/)
  assert.equal(words(chat, 'X1002'), null)
  assert.equal(words([...chat, line('khach', 'thế X1003 giá sao')]), null)
})

test('«size S bé nhất» là thông tin, không phải chọn size cho khách; tiền cọc không phải giá', () => {
  const said = words([line('nv', 'Dạ size S bé nhất chị nhé'), line('nv', 'Chị cọc trước 100k giúp em ạ')])
  assert.equal(said?.size?.advises, false)
  assert.equal(said?.price, null)
  assert.equal(words([line('nv', 'Anh cao và nặng bao nhiêu em tư vấn size ạ')]), null)
})

test('câu AI tự viết còn đọc khoảng ngày chung thì sửa, không thì để nguyên', () => {
  const said = words([line('nv', SHIP)])
  const fixed = fixStaffShippingReply('Dạ shop đã ghi nhận khoản cọc của chị rồi ạ. Hàng thường về trong 6–12 ngày ạ.', said)
  assert.match(fixed, /^Dạ shop đã ghi nhận khoản cọc của chị rồi ạ\.\nNhân viên shop đã nhắn/)
  assert.equal(fixStaffShippingReply('Dạ hôm nay bên em gửi ạ.', said), 'Dạ hôm nay bên em gửi ạ.')
  assert.equal(fixStaffShippingReply('Hàng về trong 6–12 ngày ạ.', null), 'Hàng về trong 6–12 ngày ạ.')
})
