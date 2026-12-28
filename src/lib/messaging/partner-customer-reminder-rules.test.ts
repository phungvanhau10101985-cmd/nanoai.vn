import assert from 'node:assert/strict'
import test from 'node:test'
import {
  planCartReminder,
  planDepositReminder,
  quoteDepositOffer,
  reminderInSendWindow,
  reminderIsHoldout,
  reminderLastCallDue,
  type ReminderLog,
} from './partner-customer-reminder-rules'
import { formatCartReminderCopy, formatDepositReminderCopy, PARTNER_REMINDER_COPY } from './partner-customer-reminder-copy'

const T0 = new Date('2026-12-01T03:00:00.000Z') // 10:00 VN
const after = (hours: number) => new Date(T0.getTime() + hours * 3600_000)
let nextId = 1
const log = (over: Partial<ReminderLog>): ReminderLog => ({
  id: nextId++,
  subjectKey: 'k',
  step: 1,
  status: 'sent',
  attempts: 1,
  variant: 'none',
  createdAt: T0,
  offerExpiresAt: null,
  offerAmount: 0,
  grantId: null,
  ...over,
})

test('emails go out only from 8:00 to 21:00 Vietnam time', () => {
  assert.equal(reminderInSendWindow(new Date('2026-12-01T00:59:00Z')), false)
  assert.equal(reminderInSendWindow(new Date('2026-12-01T01:00:00Z')), true)
  assert.equal(reminderInSendWindow(new Date('2026-12-01T13:59:00Z')), true)
  assert.equal(reminderInSendWindow(new Date('2026-12-01T14:00:00Z')), false)
})

test('last call that falls at night moves back to 20:00 the evening before', () => {
  const hour = 3600_000
  assert.equal(reminderLastCallDue(new Date('2026-12-02T09:00:00Z'), 6 * hour).toISOString(), '2026-12-02T03:00:00.000Z')
  // 03:00 VN on the 2nd → 20:00 VN on the 1st
  assert.equal(reminderLastCallDue(new Date('2026-12-02T02:00:00Z'), 6 * hour).toISOString(), '2026-12-01T13:00:00.000Z')
  // 22:00 VN on the 1st → 20:00 VN on the 1st
  assert.equal(reminderLastCallDue(new Date('2026-12-01T21:00:00Z'), 6 * hour).toISOString(), '2026-12-01T13:00:00.000Z')
})

test('cart flow runs three steps then stops', () => {
  const plan = (hours: number, logs: ReminderLog[]) =>
    planCartReminder({ identityKey: 'g1', touchedAt: T0, logs, now: after(hours) })
  assert.equal(plan(2, []), null)
  assert.equal(plan(4, [])?.step, 1)
  const l1 = log({ step: 1, createdAt: after(4) })
  assert.equal(plan(5, [l1]), null)
  const second = plan(25, [l1])
  assert.equal(second?.step, 2)
  assert.equal(second?.backlog, false)
  const l2 = log({ step: 2, createdAt: after(25), variant: 'offer', offerExpiresAt: after(73) })
  assert.equal(plan(40, [l1, l2]), null)
  const third = plan(62, [l1, l2])
  assert.equal(third?.step, 3)
  assert.equal(third?.prior?.id, l2.id)
  const l3 = log({ step: 3, subjectKey: third?.subjectKey, createdAt: after(62) })
  assert.equal(plan(65, [l1, l2, l3]), null)
  assert.equal(plan(24 * 20, [l1, l2, l3]), null)
})

test('old carts without a first reminder are backlog, carts older than 30 days are left alone', () => {
  const plan = (hours: number) => planCartReminder({ identityKey: 'g1', touchedAt: T0, logs: [], now: after(hours) })
  assert.deepEqual([plan(24 * 5)?.step, plan(24 * 5)?.backlog], [2, true])
  assert.equal(plan(24 * 31), null)
})

test('deposit flow: 1h, 24h, ~42h, and a single winback after 7 days', () => {
  const plan = (hours: number, logs: ReminderLog[]) =>
    planDepositReminder({ subjectKey: 'dep:1', createdAt: T0, logs, now: after(hours) })
  assert.equal(plan(0.5, []), null)
  assert.equal(plan(1, [])?.step, 1)
  const l1 = log({ step: 1, createdAt: after(1) })
  assert.equal(plan(20, [l1]), null)
  assert.equal(plan(24, [l1])?.step, 2)
  const offer = log({ step: 2, createdAt: after(24), variant: 'offer', offerExpiresAt: after(48) })
  assert.equal(plan(30, [l1, offer]), null)
  assert.equal(plan(42, [l1, offer])?.step, 3)
  assert.equal(plan(49, [l1, offer]), null)
  const noOffer = log({ step: 2, createdAt: after(24) })
  assert.equal(plan(42, [l1, noOffer])?.step, 3)
  assert.deepEqual([plan(24 * 8, [])?.step, plan(24 * 8, [])?.backlog], [9, true])
  assert.equal(plan(24 * 8, [l1]), null)
  assert.equal(plan(24 * 31, []), null)
})

test('a failed send is retried up to three attempts', () => {
  const plan = (attempts: number) =>
    planDepositReminder({
      subjectKey: 'dep:1',
      createdAt: T0,
      logs: [log({ step: 1, status: 'failed', attempts })],
      now: after(2),
    })
  assert.equal(plan(1)?.step, 1)
  assert.equal(plan(3), null)
})

const order = (id: string, unitPrice: number, listUnitPrice: number | null, over = {}) => ({
  id,
  excluded: false,
  remainingOnDelivery: unitPrice * 0.7,
  lines: [{ quantity: 1, unitPrice, listUnitPrice }],
  ...over,
})

test('deposit offer: 10 percent, one shared 150k cap across split orders', () => {
  const small = quoteDepositOffer({ orders: [order('a', 500_000, 500_000)], percent: 10, maxAmount: 150_000 })
  assert.equal(small.get('a'), 50_000)
  const split = quoteDepositOffer({
    orders: [order('a', 2_000_000, 2_000_000), order('b', 1_000_000, 1_000_000)],
    percent: 10,
    maxAmount: 150_000,
  })
  assert.deepEqual([split.get('a'), split.get('b')], [100_000, 50_000])
})

test('deposit offer ignores sale items and respects the 15 percent cap', () => {
  const sale = quoteDepositOffer({ orders: [order('a', 900_000, 1_000_000)], percent: 10, maxAmount: 150_000 })
  assert.equal(sale.size, 0)
  // list 2.0m, already 260k off → only 40k of the 300k budget is left
  const mixed = quoteDepositOffer({
    orders: [{
      ...order('a', 0, 0),
      remainingOnDelivery: 1_000_000,
      lines: [
        { quantity: 1, unitPrice: 740_000, listUnitPrice: 1_000_000 },
        { quantity: 1, unitPrice: 1_000_000, listUnitPrice: 1_000_000 },
      ],
    }],
    percent: 10,
    maxAmount: 150_000,
  })
  assert.equal(mixed.get('a'), 40_000)
  assert.equal(quoteDepositOffer({ orders: [order('a', 500_000, null)], percent: 10, maxAmount: 150_000 }).size, 0)
})

test('no deposit offer when any order in the purchase already has a discount or is prepaid', () => {
  const quoted = quoteDepositOffer({
    orders: [order('a', 500_000, 500_000), order('b', 500_000, 500_000, { excluded: true })],
    percent: 10,
    maxAmount: 150_000,
  })
  assert.equal(quoted.size, 0)
})

test('holdout group is stable and close to ten percent', () => {
  const emails = Array.from({ length: 4000 }, (_, i) => `khach${i}@example.com`)
  const held = emails.filter((email) => reminderIsHoldout('p1', email))
  assert.ok(held.length > 280 && held.length < 520, String(held.length))
  assert.equal(reminderIsHoldout('p1', ' KHACH1@example.com '), reminderIsHoldout('p1', 'khach1@example.com'))
})

test('copy in every language fills all placeholders', () => {
  for (const locale of Object.keys(PARTNER_REMINDER_COPY) as Array<keyof typeof PARTNER_REMINDER_COPY>) {
    for (const step of [1, 2, 3]) {
      for (const offerAmount of [0, 50_000]) {
        for (const winback of [false, true]) {
          const mail = formatDepositReminderCopy({
            locale,
            step,
            winback,
            orders: [{ code: 'DH1', requiredAmount: 100_000 }],
            offerAmount,
            offerUntil: offerAmount ? after(24) : null,
          })
          assert.doesNotMatch(`${mail.subjectRest}${mail.text}`, /[{}]|undefined/)
          assert.match(mail.subjectRest, /DH1/)
        }
      }
      const cart = formatCartReminderCopy({
        locale,
        step,
        offer: {
          kind: 'offer',
          code: 'CARTSAVE10',
          discountPercent: 10,
          discountAmount: null,
          maxDiscountAmount: 150_000,
          expiresAt: after(48),
          fullPriceOnly: true,
        },
      })
      assert.doesNotMatch(`${cart.subjectRest}${cart.intro}${cart.offerLine}`, /[{}]|undefined/)
      assert.match(cart.offerLine, /CARTSAVE10.*10%.*150\.000đ/)
    }
  }
})
