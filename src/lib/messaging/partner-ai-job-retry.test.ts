import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PartnerAiJobRow } from '@/lib/db/messaging-partner-ai-jobs-pg'
import { failOrRetryPartnerAiJob, PARTNER_AI_RETRY_MARK } from '@/lib/messaging/partner-ai-job-retry'

function setup(error: string | null, stillRunning = true) {
  const log: string[] = []
  const job = { id: 'j', error } as PartnerAiJobRow
  const run = () =>
    failOrRetryPartnerAiJob(job, 'fetch failed', {
      retry: async (_id, note) => {
        if (stillRunning) log.push(`retry ${note}`)
        return stillRunning
      },
      setStatus: async (_id, patch) => {
        log.push(patch.status)
        return true
      },
      notify: async () => log.push('mail'),
    })
  return { log, run }
}

test('lỗi lần đầu thì hẹn thử lại, chưa báo quản trị', async () => {
  const { log, run } = setup(null)
  assert.equal(await run(), 'retry')
  assert.deepEqual(log, [`retry ${PARTNER_AI_RETRY_MARK} fetch failed`])
})

test('thử lại vẫn lỗi thì báo quản trị', async () => {
  const { log, run } = setup(`${PARTNER_AI_RETRY_MARK} fetch failed`)
  assert.equal(await run(), 'failed')
  assert.deepEqual(log, ['failed', 'mail'])
})

test('lượt đã bị huỷ vì khách nhắn tin mới thì không thử lại, không gửi mail', async () => {
  const { log, run } = setup(null, false)
  assert.equal(await run(), 'failed')
  assert.deepEqual(log, ['failed'])
})
