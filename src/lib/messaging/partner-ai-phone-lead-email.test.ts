import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recentCustomerLines } from '@/lib/messaging/partner-ai-order-request'
import { composeShopChatEmail, phoneLeadSubject } from '@/lib/messaging/partner-ai-phone-lead'

test('tiêu đề ghi rõ việc gì, kèm mã đơn hoặc mã mẫu', () => {
  assert.equal(phoneLeadSubject('consult', 'B5831'), 'Khách để lại số, cần tư vấn: B5831')
  assert.equal(phoneLeadSubject('consult', null), 'Khách để lại số, cần tư vấn')
  assert.equal(phoneLeadSubject('order', 'DH9003'), 'Khách hỏi đơn DH9003')
  assert.equal(phoneLeadSubject('order', null), 'Khách hỏi đơn hàng, để lại số')
  assert.equal(phoneLeadSubject('support', null), 'Khách cần hỗ trợ, để lại số')
})

test('thư có số khách, câu khách nhắn, nút mở cuộc chat và không chèn được mã HTML', () => {
  const { text, html } = composeShopChatEmail({
    shopName: 'Shop',
    partnerId: 'p1',
    conversationId: 'c1',
    intro: ['Số khách: 0900000001'],
    customerLines: ['Mẫu này <b>còn</b> không', ' '],
    outro: [],
  })
  assert.match(text, /Số khách: 0900000001\n\nKhách nhắn:\n- Mẫu này <b>còn<\/b> không\n/)
  assert.match(text, /Mở cuộc chat: \S+partner=p1&conversation=c1/)
  assert.match(html, /&lt;b&gt;còn/)
  assert.match(html, /<a href="[^"]+conversation=c1"[^>]*>Mở cuộc chat<\/a>/)
})

test('chỉ lấy lời khách trong 24 giờ, tối đa 8 tin', () => {
  const now = Date.parse('2026-12-31T10:00:00Z')
  const at = (hours: number) => new Date(now - hours * 3_600_000).toISOString()
  const lines = [
    { direction: 'inbound', body: 'cũ', created_at: at(30) },
    { direction: 'outbound', body: 'shop', created_at: at(2) },
    ...Array.from({ length: 10 }, (_, i) => ({ direction: 'inbound', body: `tin ${i}`, created_at: at(1) })),
  ]
  assert.deepEqual(recentCustomerLines(lines.slice(0, 4), now), ['tin 0', 'tin 1'])
  assert.equal(recentCustomerLines(lines, now).length, 8)
})
