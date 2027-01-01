import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import { aiFailureIsTemporary, aiIsPaused, aiPauseRetryAt, nextTemporaryPause, notifyAiDown } from './ai-run-alert'
import { installAiFetchGuard } from './install-ai-fetch-guard'

const DEEPSEEK = 'https://api.deepseek.com/chat/completions'
const NO_MONEY = 'HTTP 402 {"error":{"message":"Insufficient Balance"}}'
const MIN = 60_000

describe('nghỉ ngắn khi AI lỗi tạm thời', () => {
  it('tách lỗi thử lại được với hết tiền, sai khóa', () => {
    for (const detail of ['fetch failed', 'HTTP 500 lỗi', 'HTTP 503 overloaded', 'HTTP 429 Too Many Requests']) {
      assert.equal(aiFailureIsTemporary(detail), true, detail)
    }
    for (const detail of [
      NO_MONEY,
      'HTTP 401 invalid api key',
      'HTTP 403 forbidden',
      'HTTP 429 {"error":{"code":"insufficient_quota"}}',
      'HTTP 429 Your prepayment credits are depleted.',
    ]) {
      assert.equal(aiFailureIsTemporary(detail), false, detail)
    }
  })

  it('giãn dần tới 15 phút, chỉ email khi lỗi dai dẳng và một lần', () => {
    let now = Date.parse('2026-12-31T12:00:00Z')
    let row: Parameters<typeof nextTemporaryPause>[0]
    const pauses: number[] = []
    const mails: boolean[] = []
    for (let i = 0; i < 7; i++) {
      const next = nextTemporaryPause(row, 'fetch failed', now)
      assert.ok(next)
      row = next.row
      pauses.push(row.pause_ms || 0)
      mails.push(next.mail)
      now += row.pause_ms || 0
    }
    assert.deepEqual(pauses, [1_000, 30_000, 2 * MIN, 5 * MIN, 15 * MIN, 15 * MIN, 15 * MIN])
    assert.deepEqual(mails, [false, false, false, false, true, false, false])
  })

  it('nhiều lượt lỗi cùng lúc chỉ tính một lần; lâu không lỗi thì đếm lại', () => {
    const now = Date.parse('2026-12-31T12:00:00Z')
    const first = nextTemporaryPause(undefined, 'fetch failed', now)
    assert.equal(nextTemporaryPause(first?.row, 'fetch failed', now + 200), null)
    assert.equal(nextTemporaryPause(first?.row, 'fetch failed', now + 2 * 60 * MIN)?.row.fails, 1)
  })

  it('gọi dồn quá nhanh thì nghỉ 30 giây và email ngay một lần', () => {
    const now = Date.parse('2026-12-31T12:00:00Z')
    const first = nextTemporaryPause(undefined, 'HTTP 429 Too Many Requests', now)
    assert.deepEqual([first?.row.pause_ms, first?.mail], [30_000, true])
    const second = nextTemporaryPause(first?.row, 'HTTP 429 Too Many Requests', now + 30_000)
    assert.deepEqual([second?.row.pause_ms, second?.mail], [2 * MIN, false])
  })

  it('lỗi mạng không rút ngắn lần nghỉ vì hết tiền', () => {
    const now = Date.parse('2026-12-31T12:00:00Z')
    const at = new Date(now).toISOString()
    assert.equal(nextTemporaryPause({ detail: NO_MONEY, sent_at: at, paused_at: at }, 'fetch failed', now + 10 * MIN), null)
  })
})

describe('fetch guard', () => {
  const realFetch = globalThis.fetch
  const oldEnv = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR, SMTP_HOST: process.env.SMTP_HOST }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nanoai-ai-pause-'))
  let reply: () => Promise<Response>
  let calls = 0
  const post = () => fetch(DEEPSEEK, { method: 'POST', body: '{}' })

  before(() => {
    process.env.TEMP = process.env.TMP = process.env.TMPDIR = dir
    delete process.env.SMTP_HOST
    globalThis.fetch = (async () => {
      calls += 1
      return reply()
    }) as typeof fetch
    installAiFetchGuard()
  })
  beforeEach(() => {
    calls = 0
    fs.rmSync(path.join(dir, 'nanoai-ai-run-alerts.json'), { force: true })
  })
  after(() => {
    globalThis.fetch = realFetch
    for (const [key, value] of Object.entries(oldEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('rớt mạng một lần thì lượt gọi lại sau 1,5 giây chạy được', async () => {
    reply = async () => {
      throw new TypeError('fetch failed')
    }
    await assert.rejects(post(), /AI_API_STOPPED DeepSeek: fetch failed/)
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    reply = async () => new Response('{}', { status: 200 })
    assert.equal((await post()).status, 200)
    assert.equal(calls, 2)
    assert.equal(aiIsPaused('deepseek'), false)
  })

  it('hết tiền thì dừng 1 giờ, không gọi tiếp', async () => {
    reply = async () => new Response('{"error":{"message":"Insufficient Balance"}}', { status: 402 })
    await assert.rejects(post(), /HTTP 402/)
    await assert.rejects(post(), /đang dừng/)
    assert.equal(calls, 1)
    assert.ok(Date.parse(aiPauseRetryAt('deepseek')) - Date.now() > 59 * MIN)
  })

  it('đã email vì lỗi mạng mà sau đó hết tiền thì vẫn báo hết tiền', async () => {
    const file = path.join(dir, 'nanoai-ai-run-alerts.json')
    const sent = new Date(Date.now() - 2 * 60 * MIN).toISOString()
    const row = { detail: 'fetch failed', sent_at: sent, paused_at: sent, pause_ms: 15 * MIN, fails: 5, temporary_mail: true }
    fs.writeFileSync(file, JSON.stringify({ open: { DeepSeek: row } }))
    await notifyAiDown('DeepSeek', NO_MONEY)
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')).open.DeepSeek
    assert.notEqual(saved.sent_at, sent)
    assert.equal(saved.pause_ms, undefined)
  })
})
