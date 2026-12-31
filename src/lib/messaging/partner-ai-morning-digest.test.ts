import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DigestMessageRow } from '@/lib/db/messaging-shop-digest-pg'
import { composeMorningDigest, morningDigestWindow, pickDigestItems } from '@/lib/messaging/partner-ai-morning-digest'
import { guestOpeningGreeting, showsOpeningGreeting } from '@/lib/messaging/guest-opening-greeting'

/** Giờ Việt Nam. */
const vn = (y: number, m: number, d: number, h: number, min = 0) => Date.UTC(y, m - 1, d, h - 7, min)
const since = (now: number, hours: Parameters<typeof morningDigestWindow>[0] = null) =>
  morningDigestWindow(hours, now)?.since.getTime() ?? null

test('8h sáng ngày làm việc, tính từ 8h ngày làm việc trước', () => {
  assert.equal(since(vn(2026, 12, 30, 7, 59)), null)
  assert.equal(since(vn(2026, 12, 30, 8)), vn(2026, 12, 29, 8))
  assert.equal(since(vn(2026, 12, 30, 11)), null)
  assert.equal(morningDigestWindow(null, vn(2026, 12, 30, 8))?.dayKey, '2026-12-30')
  /** Chủ nhật nghỉ, thứ 2 gom từ thứ 7. */
  assert.equal(since(vn(2026, 12, 27, 8)), null)
  assert.equal(since(vn(2026, 12, 28, 8)), vn(2026, 12, 26, 8))
  /** 1/1 nghỉ, thứ 7 gom từ thứ 5. */
  assert.equal(since(vn(2027, 1, 1, 8)), null)
  assert.equal(since(vn(2027, 1, 2, 8)), vn(2026, 12, 31, 8))
  assert.equal(since(vn(2027, 1, 2, 8), { openMin: 480, closeMin: 1020, fromDay: 2, toDay: 6 }), null)
})

const row = (conversationId: string, at: number, body: string, over: Partial<DigestMessageRow> = {}): DigestMessageRow => ({
  conversationId, customerName: '', at, inbound: true, staff: false, body, intent: '', sku: '', ...over,
})
const staff = (conversationId: string, at: number) => row(conversationId, at, 'Dạ vâng', { inbound: false, staff: true })

test('gom khách để số, việc đã báo, khách muốn mua; nhân viên đã nhắn sau đó thì thôi', () => {
  const items = pickDigestItems({
    shopDial: '0912000009',
    shopName: 'Shop A',
    messages: [
      row('mua', 1, 'mình lấy màu đen', { intent: 'purchase_or_order', sku: 'X1001' }),
      row('so', 2, 'gọi mình 0912000001 nhé', { customerName: 'Lan' }),
      row('xong', 3, 'số mình 0912000002'),
      staff('xong', 4),
      row('bao', 5, 'đơn DH9001 sao lâu vậy'),
      row('dat-roi', 6, 'chốt mẫu này', { intent: 'purchase_or_order' }),
      row('dat-roi', 7, 'mình đặt hàng rồi nhé'),
      row('hoi', 8, 'có size M không'),
      staff('lai', 9),
      row('lai', 10, 'số em 0912000003'),
      row('zalo-shop', 11, 'gọi 0912000009 không được'),
    ],
    reports: [
      { conversationId: 'bao', at: 5, subject: 'Shop A — Đơn DH9001 quá hạn, khách đang hỏi' },
      { conversationId: 'xong', at: 3, subject: 'Shop A — Khách để lại số, cần tư vấn' },
    ],
  })
  assert.deepEqual(items.map((i) => `${i.kind}:${i.conversationId}`), ['phone:lai', 'phone:so', 'reported:bao', 'buying:mua'])
  assert.deepEqual(items[2].reported, ['Đơn DH9001 quá hạn, khách đang hỏi'])
  const mail = composeMorningDigest({ items, partnerId: 'p1', shopName: 'Shop A', origin: 'https://example.com/' })
  assert.equal(mail.subject, 'Việc sáng nay: 4 khách (2 để số, 1 chờ trả lời, 1 muốn mua)')
  assert.match(mail.text, /Lan, 0912000001[\s\S]*conversation=so/)
  assert.match(mail.text, /mẫu X1001/)
})

test('lời chào theo trang khách đang mở, không chèn lên trên tin cũ', () => {
  assert.match(guestOpeningGreeting('X1001'), /đang xem mẫu X1001, cần hỏi size/)
  assert.match(guestOpeningGreeting(null), /gửi ảnh cũng được ạ/)
  assert.doesNotMatch(guestOpeningGreeting('<b>x</b>'), /<b>/)
  const at = vn(2026, 12, 31, 9)
  assert.equal(showsOpeningGreeting(at, []), true)
  assert.equal(showsOpeningGreeting(at, [{ created_at: new Date(at + 5000).toISOString() }]), true)
  assert.equal(showsOpeningGreeting(at, [{ created_at: new Date(at - 86_400_000).toISOString() }]), false)
})
