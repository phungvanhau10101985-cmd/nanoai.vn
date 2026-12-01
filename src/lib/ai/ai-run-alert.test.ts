import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  aiHost,
  aiPauseActive,
  aiWriteBypassesPause,
  describeAiFailure,
  failureShouldAutoResume,
  isSlowReplyError,
  withPausedAiWrite,
} from './ai-run-alert'

describe('ai pause window', () => {
  it('holds for one hour and then lets the job try again', () => {
    const now = Date.parse('2026-11-30T12:00:00Z')
    assert.equal(aiPauseActive(new Date(now - 20 * 60 * 1000).toISOString(), now), true)
    assert.equal(aiPauseActive(new Date(now - 61 * 60 * 1000).toISOString(), now), false)
    assert.equal(aiPauseActive('', now), false)
  })

  it('names the service that ran out of credit', () => {
    const openai = describeAiFailure(
      'OpenAI GPT Image',
      'HTTP 429 {"error":{"message":"You have no credits remaining.","code":"credit_balance_exhausted"}}'
    )
    assert.equal(openai.kind, 'credit')
    assert.equal(openai.headline, 'OpenAI GPT Image hết credit')
    assert.equal(openai.action, 'Nạp credit cho OpenAI rồi chạy lại.')

    const gemini = describeAiFailure(
      'gemini-2.5-flash',
      'HTTP 402 {"error":{"code":402,"message":"Your prepayment credits are depleted.","status":"RESOURCE_EXHAUSTED"}}'
    )
    assert.equal(gemini.kind, 'credit')
    assert.equal(gemini.provider, 'Gemini (gemini-2.5-flash)')
    assert.equal(aiHost('https://api.openai.com/v1/images/edits'), 'OpenAI GPT Image')
    assert.equal(aiHost('https://api.openai.com/v1/chat/completions'), 'OpenAI')
    assert.equal(describeAiFailure('DeepSeek', 'Thiếu DEEPSEEK_API_KEY.').headline, 'DeepSeek thiếu API key')
  })

  it('keeps a slow reply from locking and still locks when there is no reply', () => {
    assert.equal(failureShouldAutoResume('other', 'HTTP 500 The server had an error'), true)
    assert.equal(failureShouldAutoResume('credit', 'You have no credits remaining.'), false)
    assert.equal(failureShouldAutoResume('other', 'gpt_image_failed: mực loang'), false)
    assert.equal(isSlowReplyError(Object.assign(new Error('fetch failed'), { cause: { code: 'UND_ERR_BODY_TIMEOUT' } })), true)
    assert.equal(isSlowReplyError(Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNREFUSED' } })), false)
  })

  it('lets an admin write through while the automatic job is paused', async () => {
    assert.equal(aiWriteBypassesPause(), false)
    await withPausedAiWrite(async () => {
      assert.equal(aiWriteBypassesPause(), true)
    })
    assert.equal(aiWriteBypassesPause(), false)
  })
})
