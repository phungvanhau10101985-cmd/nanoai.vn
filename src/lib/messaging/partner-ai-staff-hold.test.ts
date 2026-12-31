import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withTriggerInTail } from '@/lib/messaging/partner-ai-inbound-tail'
import { planStaffHoldRelease, staffHoldFromPayload, staffHoldUntil, type StaffHoldNote } from '@/lib/messaging/partner-ai-staff-hold'

const MIN = 60_000
const T = Date.UTC(2026, 11, 20, 9, 0)

test('khách nhắn trong 10 phút sau tin nhân viên thì AI nhường tới 10 phút kể từ tin khách', () => {
  const firstInboundAt = T + 2 * MIN
  assert.equal(staffHoldUntil({ staffAt: T, firstInboundAt, now: firstInboundAt }), firstInboundAt + 10 * MIN)
  /** Khách nhắn thêm ở phút thứ 7: vẫn mốc cũ. */
  assert.equal(staffHoldUntil({ staffAt: T, firstInboundAt, now: T + 9 * MIN }), firstInboundAt + 10 * MIN)
  assert.equal(staffHoldUntil({ staffAt: T, firstInboundAt, now: firstInboundAt + 10 * MIN }), null)
})

test('nhân viên nhắn đã lâu, hoặc chưa ai nhắn, thì AI trả lời ngay', () => {
  assert.equal(staffHoldUntil({ staffAt: T, firstInboundAt: T + 11 * MIN, now: T + 11 * MIN }), null)
  assert.equal(staffHoldUntil({ staffAt: null, firstInboundAt: T, now: T }), null)
  assert.equal(staffHoldUntil({ staffAt: T, firstInboundAt: null, now: T }), null)
})

test('hết giờ nhường: đọc ảnh trước, rồi trả lời tin chữ cuối', () => {
  const note = (kind: StaffHoldNote['kind'], id: number): StaffHoldNote => ({ kind, input: { id } })
  const ids = (notes: StaffHoldNote[]) => planStaffHoldRelease(notes).map((n) => n.input.id)
  assert.deepEqual(ids([note('message', 1), note('message', 2)]), [2])
  assert.deepEqual(ids([note('photo', 1), note('message', 2)]), [1, 2])
  assert.deepEqual(ids([note('message', 1), note('photo', 2)]), [2])
  assert.deepEqual(ids([1, 2, 3, 4].map((id) => note('photo', id))), [2, 3, 4])
  assert.deepEqual(ids([]), [])
})

test('khách nhắn liền hai câu: câu cuối bị sót thì thêm lại, một câu thì giữ nguyên', () => {
  const ids = (tail: Array<{ id: string }> | null) => withTriggerInTail(tail, { id: 'b' })?.map((row) => row.id) ?? null
  assert.deepEqual(ids([{ id: 'a' }]), ['a', 'b'])
  assert.deepEqual(ids([{ id: 'a' }, { id: 'b' }]), ['a', 'b'])
  assert.deepEqual(ids([]), [])
  assert.equal(ids(null), null)
})

test('tin đã thả ra không còn là tin đang nhường', () => {
  assert.equal(staffHoldFromPayload({ staff_hold: { released_at: 'x' } }), null)
  assert.equal(staffHoldFromPayload(null), null)
  assert.equal(staffHoldFromPayload({ staff_hold: { kind: 'message', input: { a: 1 }, until: 'x' } })?.kind, 'message')
})
