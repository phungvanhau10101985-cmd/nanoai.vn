import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  formatSaleEndReminderCopy,
  localHourIn,
  saleEndDueStep,
  saleEndLabel,
  saleEndShouldSend,
  saleEndSubjectKey,
} from './partner-sale-end-reminder-rules'

const TZ = 'Asia/Ho_Chi_Minh'
const END = new Date('2027-01-01T23:59:59.999+07:00')
const at = (hhmm: string) => new Date(`2027-01-01T${hhmm}:00+07:00`)

test('mốc nhắc: còn ≤ 3h lần 1, ≤ 1h lần 2, sát giờ thì thôi', () => {
  assert.equal(saleEndDueStep(END, at('19:00')), null)
  assert.equal(saleEndDueStep(END, at('21:30')), 1)
  assert.equal(saleEndDueStep(END, at('23:10')), 2)
  assert.equal(saleEndDueStep(END, at('23:58')), null)
  assert.equal(saleEndDueStep(END, new Date('2027-01-02T00:10:00+07:00')), null)
})

test('không gửi trùng, lỡ lần 1 thì chỉ gửi lần 2', () => {
  assert.equal(saleEndShouldSend(1, new Set()), true)
  assert.equal(saleEndShouldSend(1, new Set([1])), false)
  assert.equal(saleEndShouldSend(2, new Set([1])), true)
  assert.equal(saleEndShouldSend(2, new Set()), true)
  assert.equal(saleEndShouldSend(1, new Set([2])), false)
  assert.equal(saleEndShouldSend(2, new Set([1, 2])), false)
})

test('khóa nhật ký theo đợt sale + email, giờ địa phương theo múi giờ shop', () => {
  assert.equal(saleEndSubjectKey('calendar:2027-01-01:2027-01-01', ' Lan@X.vn '), 'sale_end:calendar:2027-01-01:2027-01-01:lan@x.vn')
  assert.equal(localHourIn(TZ, at('22:45')), 22)
  assert.equal(saleEndLabel({ endAt: END, now: at('21:00'), timezone: TZ, locale: 'vi' }), '23:59 hôm nay')
  assert.equal(
    saleEndLabel({ endAt: new Date('2027-01-05T23:59:59+07:00'), now: at('21:00'), timezone: TZ, locale: 'vi' }),
    '23:59 ngày 05/01'
  )
})

test('nội dung email lần 1 / lần 2', () => {
  const orders = [{ code: 'NA123', requiredAmount: 282_000 }]
  const first = formatSaleEndReminderCopy({
    locale: 'vi', step: 1, saleLabel: 'Sale 1/1', discountPercent: 6, untilLabel: '23:59 hôm nay', orders,
  })
  assert.match(first.subjectRest, /Sale 1\/1 sắp kết thúc lúc 23:59 hôm nay — đặt cọc đơn NA123/)
  assert.match(first.text, /giảm 6%/)
  assert.match(first.text, /282\.000đ/)
  const last = formatSaleEndReminderCopy({
    locale: 'en', step: 2, saleLabel: 'Sale 1/1', discountPercent: 6, untilLabel: '23:59 today',
    orders: [...orders, { code: 'NA124', requiredAmount: 100_000 }],
  })
  assert.match(last.subjectRest, /Less than 1 hour left!.*NA123, NA124/)
})
