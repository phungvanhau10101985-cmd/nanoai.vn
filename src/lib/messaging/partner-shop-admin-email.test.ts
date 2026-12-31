import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHOP_ADMIN_EMAIL_RETRY_MINUTES, type ShopAdminEmailOutboxRow } from '@/lib/db/messaging-shop-admin-email-outbox-pg'
import {
  deliverShopAdminEmail,
  isQuickRetryMailError,
  lateMailNote,
  resendDueShopAdminEmails,
  type ShopAdminEmail,
} from '@/lib/messaging/partner-shop-admin-email'

const MAIL: ShopAdminEmail = {
  partnerId: 'p',
  conversationId: 'c',
  messageId: 'm',
  groupKey: 'consult:c',
  dedupeKey: 'phone_lead:m',
  recipients: ['a@example.test', 'b@example.test'],
  fromName: 'Shop',
  subject: 'Khách để lại số điện thoại',
  text: 'Số: 0900000001',
  html: '<p>Số: 0900000001</p>',
  sentMark: ['phone_lead_emailed'],
}

/** `answers[to]`: lỗi của từng lần gửi, null là gửi được. Hết danh sách thì gửi được. */
function fakeDeps(answers: Record<string, Array<string | null>>, saved = true, open: { id: string; sentAt: Date } | null = null) {
  const log: string[] = []
  const queued: Array<{ toEmail: string; othersDelivered: boolean }> = []
  const rows: Array<{ dedupeKey: string; subject: string; isFollowup: boolean; sendAt?: Date | null }> = []
  const state = { open }
  return {
    log,
    queued,
    rows,
    state,
    deps: {
      send: async ({ to }: { to: string }) => {
        const error = answers[to]?.shift() ?? null
        log.push(`send ${to} ${error ?? 'ok'}`)
        return error ? { ok: false as const, error } : { ok: true as const }
      },
      enqueue: async (row: {
        toEmail: string
        othersDelivered: boolean
        dedupeKey: string
        subject: string
        isFollowup: boolean
        sendAt?: Date | null
      }) => {
        rows.push({ dedupeKey: row.dedupeKey, subject: row.subject, isFollowup: row.isFollowup, sendAt: row.sendAt })
        queued.push({ toEmail: row.toEmail, othersDelivered: row.othersDelivered })
        return saved
      },
      window: async () => state.open,
      recordSent: async (row: { dedupeKey: string; toEmail: string }) => {
        log.push(`record ${row.dedupeKey} ${row.toEmail}`)
        state.open = state.open ?? { id: 'w', sentAt: new Date('2026-12-31T02:00:00Z') }
      },
      mergePending: async (group: string, keep: string, to: string) => void log.push(`merge ${group} ${keep} ${to}`),
      mark: async (id: string, path: string[]) => void log.push(`mark ${id} ${path.join('.')}`),
      wait: async () => void log.push('wait'),
    },
  }
}

test('gửi được thì mới đặt dấu, và đặt sau khi gửi', async () => {
  const { log, queued, deps } = fakeDeps({})
  assert.deepEqual(await deliverShopAdminEmail(MAIL, deps), { sent: true, queued: false })
  assert.equal(queued.length, 0)
  assert.ok(log.indexOf('mark m phone_lead_emailed') > log.indexOf('send b@example.test ok'))
})

test('mọi hộp thư đều lỗi thì không đặt dấu, xếp hàng gửi lại', async () => {
  const { log, queued, deps } = fakeDeps({ 'a@example.test': ['550 blocked'], 'b@example.test': ['550 blocked'] })
  assert.deepEqual(await deliverShopAdminEmail(MAIL, deps), { sent: false, queued: true })
  assert.equal(log.some((row) => row.startsWith('mark')), false)
  assert.equal(log.includes('wait'), false)
  assert.deepEqual(queued.map((row) => row.othersDelivered), [false, false])
})

test('một hộp lỗi, một hộp được: tính là đã báo, chỉ gửi lại hộp lỗi', async () => {
  const { queued, deps } = fakeDeps({ 'b@example.test': ['421 too many'] })
  assert.deepEqual(await deliverShopAdminEmail(MAIL, deps), { sent: true, queued: true })
  assert.deepEqual(queued, [{ toEmail: 'b@example.test', othersDelivered: true }])
})

test('rớt mạng thoáng qua thì gửi lại ngay một lần', async () => {
  const { log, queued, deps } = fakeDeps({ 'a@example.test': ['read ECONNRESET'] })
  assert.deepEqual(await deliverShopAdminEmail(MAIL, deps), { sent: true, queued: false })
  assert.equal(log.filter((row) => row.startsWith('send a@')).length, 2)
  assert.equal(queued.length, 0)
  assert.equal(isQuickRetryMailError('454 4.7.0 Too many login attempts'), false)
})

test('không cất được thư lỗi thì không nhận là đang chờ gửi lại', async () => {
  const { deps } = fakeDeps({ 'a@example.test': ['550 x'], 'b@example.test': ['550 x'] }, false)
  assert.deepEqual(await deliverShopAdminEmail(MAIL, deps), { sent: false, queued: false })
})

const ROW: ShopAdminEmailOutboxRow = {
  id: '1',
  partnerId: 'p',
  conversationId: 'c',
  messageId: 'm',
  groupKey: 'consult:c',
  dedupeKey: 'phone_lead:m',
  toEmail: 'a@example.test',
  fromName: 'Shop',
  subject: 'Khách để lại số điện thoại',
  text: 'Số: 0900000001',
  html: '<p>Số</p>',
  sentMark: ['phone_lead_emailed'],
  othersDelivered: false,
  isFollowup: false,
  lastError: '550 x',
  attempts: 1,
  createdAt: new Date('2026-12-31T02:05:00Z'),
}

async function resend(row: ShopAdminEmailOutboxRow, error: string | null) {
  const log: string[] = []
  const texts: string[] = []
  const stats = await resendDueShopAdminEmails({
    claim: async () => [row],
    send: async (mail) => {
      texts.push(mail.text)
      return error ? { ok: false, error } : { ok: true }
    },
    settle: async () => void log.push('settle'),
    mark: async (_id, path) => void log.push(`mark ${path.join('.')}`),
    fail: async (_id, _error, dead) => void log.push(dead ? 'dead' : 'fail'),
    alert: async () => void log.push('alert'),
  })
  return { log, texts, stats }
}

test('gửi lại được thì đặt dấu, thư ghi rõ là tới muộn', async () => {
  const { log, texts, stats } = await resend(ROW, null)
  assert.deepEqual(log, ['settle', 'mark phone_lead_emailed'])
  assert.deepEqual(stats, { sent: 1, failed: 0 })
  assert.match(texts[0], /^Thư này tới muộn .* lúc 09:05 ngày 31\/12\.\n\nSố: 0900000001/)
  assert.match(lateMailNote(new Date('2026-12-31T17:05:00Z')), /00:05 ngày 01\/01/)
})

test('gửi lại vẫn lỗi: báo trang quản trị một lần, hết lượt thì dừng', async () => {
  assert.deepEqual((await resend(ROW, '550 x')).log, ['fail'])
  assert.deepEqual((await resend({ ...ROW, attempts: 2 }, '550 x')).log, ['fail', 'alert'])
  assert.deepEqual((await resend({ ...ROW, attempts: 3 }, '550 x')).log, ['fail'])
  assert.deepEqual((await resend({ ...ROW, attempts: 2, othersDelivered: true }, '550 x')).log, ['fail'])
  const last = SHOP_ADMIN_EMAIL_RETRY_MINUTES.length + 1
  assert.deepEqual((await resend({ ...ROW, attempts: last - 1 }, '550 x')).log, ['fail'])
  assert.deepEqual((await resend({ ...ROW, attempts: last }, '550 x')).log, ['dead'])
})

const WINDOW = { id: 'w1', sentAt: new Date('2026-12-31T02:00:00Z') }

test('cùng khách, cùng việc trong 30 phút: không gửi ngay, gộp thành một thư khi đủ 30 phút', async () => {
  const { log, rows, deps } = fakeDeps({}, true, WINDOW)
  assert.deepEqual(await deliverShopAdminEmail(MAIL, deps), { sent: true, queued: true })
  assert.equal(log.some((row) => row.startsWith('send')), false)
  assert.deepEqual(rows[0], {
    dedupeKey: 'followup:w1',
    subject: 'Khách để lại số điện thoại (khách nhắn thêm)',
    isFollowup: true,
    sendAt: new Date('2026-12-31T02:30:00Z'),
  })
})

test('khách gửi lại đúng số cũ thì không thêm thư', async () => {
  const { log, queued, deps } = fakeDeps({}, true, WINDOW)
  assert.deepEqual(await deliverShopAdminEmail({ ...MAIL, nothingNew: true }, deps), { sent: true, queued: false })
  assert.deepEqual([log, queued], [[], []])
})

test('hai tin gửi sát nhau: tin sau chờ tin trước rồi gộp', async () => {
  const { log, rows, deps } = fakeDeps({})
  await Promise.all([deliverShopAdminEmail(MAIL, deps), deliverShopAdminEmail({ ...MAIL, dedupeKey: 'phone_lead:m2' }, deps)])
  assert.equal(log.filter((row) => row.startsWith('send')).length, 2)
  assert.deepEqual([...new Set(rows.map((row) => row.dedupeKey))], ['followup:w'])
})

test('không cất được thư gộp thì gửi thẳng, không để mất', async () => {
  const { log, deps } = fakeDeps({}, false, WINDOW)
  assert.deepEqual(await deliverShopAdminEmail(MAIL, deps), { sent: true, queued: false })
  assert.equal(log.filter((row) => row.startsWith('send')).length, 2)
})

test('thư gấp luôn đi ngay; thư hỏi đơn chờ 1 phút', async () => {
  const now = fakeDeps({}, true, WINDOW)
  assert.deepEqual(await deliverShopAdminEmail({ ...MAIL, timing: 'now' }, now.deps), { sent: true, queued: false })
  const hold = fakeDeps({})
  assert.deepEqual(await deliverShopAdminEmail({ ...MAIL, timing: 'hold' }, hold.deps), { sent: false, queued: true })
  assert.equal(hold.rows[0].isFollowup, false)
  assert.equal(hold.log.some((row) => row.startsWith('send')), false)
})

test('thư gộp và thư chờ không bị ghi là tới muộn', async () => {
  const merged = await resend({ ...ROW, isFollowup: true, lastError: '' }, null)
  assert.match(merged.texts[0], /^Khách nhắn thêm sau thư trước\./)
  assert.equal((await resend({ ...ROW, lastError: '' }, null)).texts[0], ROW.text)
})
