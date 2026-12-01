import { AsyncLocalStorage } from 'node:async_hooks'
import fs from 'fs'
import os from 'os'
import path from 'path'

import { pgQuery } from '@/lib/db/pg-query'
import { isSmtpConfigured, sendSmtpMail } from '@/lib/email/smtp'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const pauseBypass = new AsyncLocalStorage<true>()

export class AiApiStopped extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AiApiStopped'
  }
}

export function isAiApiStopped(error: unknown): boolean {
  return error instanceof AiApiStopped || (error instanceof Error && error.name === 'AiApiStopped')
}

type OpenIssue = { detail: string; sent_at: string; paused_at?: string }

function statePath(): string {
  return path.join(os.tmpdir(), 'nanoai-ai-run-alerts.json')
}

function loadOpen(): Record<string, OpenIssue> {
  try {
    const data = JSON.parse(fs.readFileSync(statePath(), 'utf8')) as { open?: Record<string, OpenIssue> }
    return data.open && typeof data.open === 'object' ? data.open : {}
  } catch {
    return {}
  }
}

function saveOpen(open: Record<string, OpenIssue>): void {
  fs.writeFileSync(statePath(), JSON.stringify({ open }))
}

function due(sentAt: string, now: number): boolean {
  const sent = Date.parse(sentAt || '')
  if (!Number.isFinite(sent)) return true
  return now - sent >= DAY_MS
}

export function aiPauseActive(stamp: string, now = Date.now()): boolean {
  const sent = Date.parse(stamp || '')
  if (!Number.isFinite(sent)) return false
  return now - sent < HOUR_MS
}

function pauseStamp(row: OpenIssue | undefined): string {
  return row?.paused_at || row?.sent_at || ''
}

export function aiWriteBypassesPause(): boolean {
  return pauseBypass.getStore() === true
}

export function withPausedAiWrite<T>(fn: () => Promise<T>): Promise<T> {
  return pauseBypass.run(true, fn)
}

function sameAi(needle: string, name: string): boolean {
  const left = needle.trim().toLowerCase()
  const right = name.trim().toLowerCase()
  if (!left) return true
  if (left.includes(right) || right.includes(left)) return true
  return ['gemini', 'openai', 'deepseek', 'vision'].some((token) => left.includes(token) && right.includes(token))
}

function redact(detail: string): string {
  return detail
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[key]')
    .replace(/sk-[A-Za-z0-9]{10,}/g, '[key]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [key]')
}

export type AiFailureKind = 'credit' | 'billing' | 'missing_key' | 'auth' | 'quota' | 'other'

export type AiFailure = {
  provider: string
  kind: AiFailureKind
  headline: string
  action: string
  sentence: string
}

function providerLabel(model: string, detail: string): string {
  const named = (model || '').trim()
  const blob = `${named} ${detail}`.toLowerCase()
  if (blob.includes('openai') || blob.includes('platform.openai.com')) {
    if (blob.includes('gpt image') || blob.includes('/images') || blob.includes('images/edits')) return 'OpenAI GPT Image'
    return 'OpenAI'
  }
  if (blob.includes('deepseek')) return 'DeepSeek'
  if (blob.includes('google vision') || blob.includes('cloud vision') || blob.includes('vision api') || blob.includes('vision ocr')) {
    return 'Google Vision'
  }
  const gemini = blob.match(/gemini[-0-9.a-z]*/)?.[0]
  if (blob.includes('gemini') || blob.includes('generativelanguage') || blob.includes('ai.studio') || blob.includes('ai.google')) {
    if (gemini && gemini !== 'gemini') return `Gemini (${gemini})`
    return 'Gemini'
  }
  return named || 'AI'
}

function providerSentence(detail: string): string {
  const raw = (detail || '').trim()
  const match = raw.match(/"message"\s*:\s*"((?:\\.|[^"\\])*)"/)
  if (!match) return raw.slice(0, 500)
  try {
    return String(JSON.parse(`"${match[1]}"`)).trim().slice(0, 500) || raw.slice(0, 500)
  } catch {
    return match[1].slice(0, 500)
  }
}

function failureKind(text: string): AiFailureKind {
  const raw = (text || '').toLowerCase()
  if (
    [
      'credit_balance_exhausted',
      'no credits remaining',
      'credits are depleted',
      'prepayment credits',
      'insufficient_quota',
      'insufficient quota',
      'insufficient balance',
      'insufficient credit',
      '余额不足',
      '欠费',
      '账户余额',
    ].some((token) => raw.includes(token))
  ) {
    return 'credit'
  }
  if (
    ['thiếu ', 'missing ', 'chưa cấu hình', 'not configured'].some((token) => raw.includes(token)) &&
    (raw.includes('key') || raw.includes('api_key'))
  ) {
    return 'missing_key'
  }
  if (
    ['billing_disabled', 'billing not enabled', 'payment required', 'chưa bật billing'].some((token) => raw.includes(token)) ||
    raw.includes(' 402') ||
    raw.startsWith('http 402')
  ) {
    return 'billing'
  }
  if (
    ['invalid api key', 'unauthorized', 'authentication failed', 'permission_denied', 'api key not valid'].some((token) =>
      raw.includes(token)
    ) ||
    raw.includes(' 401') ||
    raw.startsWith('http 401')
  ) {
    return 'auth'
  }
  if (
    ['quota exceeded', 'rate limit', 'resource_exhausted', 'resource exhausted', 'too many requests', 'limit exceeded'].some(
      (token) => raw.includes(token)
    ) ||
    raw.includes(' 429') ||
    raw.startsWith('http 429')
  ) {
    return 'quota'
  }
  return 'other'
}

function accountName(provider: string): string {
  if (provider.startsWith('OpenAI')) return 'OpenAI'
  if (provider.startsWith('Gemini')) return 'Gemini'
  return provider
}

export function describeAiFailure(model: string, detail: string): AiFailure {
  const provider = providerLabel(model, detail)
  const account = accountName(provider)
  const kind = failureKind(`${model}\n${detail}`)
  const sentence = providerSentence(detail)
  if (kind === 'credit') {
    return { provider, kind, headline: `${provider} hết credit`, action: `Nạp credit cho ${account} rồi chạy lại.`, sentence }
  }
  if (kind === 'billing') {
    return { provider, kind, headline: `${provider} chưa bật billing`, action: `Bật billing của ${account} rồi chạy lại.`, sentence }
  }
  if (kind === 'missing_key') {
    return { provider, kind, headline: `${provider} thiếu API key`, action: `Thêm API key của ${account} rồi chạy lại.`, sentence }
  }
  if (kind === 'auth') {
    return { provider, kind, headline: `${provider} sai API key`, action: `Sửa API key của ${account} rồi chạy lại.`, sentence }
  }
  if (kind === 'quota') {
    return {
      provider,
      kind,
      headline: `${provider} bị giới hạn quota`,
      action: `Đợi hết giới hạn hoặc tăng quota ${account} rồi chạy lại.`,
      sentence,
    }
  }
  return {
    provider,
    kind,
    headline: `${provider} không gọi được`,
    action: `Job dừng gọi ${provider} và tự thử lại sau 1 giờ.`,
    sentence,
  }
}

const sending = new Set<string>()

export function aiIsPaused(namePart = ''): boolean {
  const needle = namePart.trim().toLowerCase()
  const now = Date.now()
  return Object.entries(loadOpen()).some(([name, row]) => {
    if (needle && !sameAi(needle, name)) return false
    return aiPauseActive(pauseStamp(row), now)
  })
}

export function failureShouldAutoResume(kind: string, detail: string): boolean {
  if ((kind || '').trim().toLowerCase() !== 'other') return false
  const text = (detail || '').toLowerCase()
  if (text.includes('gpt_image_failed') || text.includes('gemini_review_failed')) return false
  if (text.includes('mực loang vẫn còn sau')) return false
  return true
}

export function formatPauseRetryLocal(namePart = ''): string {
  const raw = aiPauseRetryAt(namePart)
  if (!raw) return ''
  const stamp = new Date(raw)
  if (Number.isNaN(stamp.getTime())) return ''
  const local = new Date(stamp.getTime() + 7 * 60 * 60 * 1000)
  const hh = String(local.getUTCHours()).padStart(2, '0')
  const mm = String(local.getUTCMinutes()).padStart(2, '0')
  const dd = String(local.getUTCDate()).padStart(2, '0')
  const mo = String(local.getUTCMonth() + 1).padStart(2, '0')
  return `${hh}:${mm} ${dd}/${mo}`
}

const PAUSE_NEEDLES = ['openai', 'gemini', 'deepseek', 'vision'] as const

export function aiWaitStillBlocked(message: string): boolean {
  const text = (message || '').toLowerCase()
  const named = PAUSE_NEEDLES.filter((needle) => text.includes(needle))
  if (!named.length) return aiIsPaused('')
  return named.some((needle) => aiIsPaused(needle))
}

export function isSlowReplyError(error: unknown): boolean {
  const seen = new Set<unknown>()
  const walk = (err: unknown): boolean => {
    if (!err || (typeof err !== 'object' && typeof err !== 'string') || seen.has(err)) return false
    if (typeof err === 'string') return /timed out|timeout|aborted/i.test(err)
    seen.add(err)
    const name = 'name' in err ? String((err as { name?: unknown }).name || '') : ''
    const message = 'message' in err ? String((err as { message?: unknown }).message || '') : ''
    const code = 'code' in err ? String((err as { code?: unknown }).code || '') : ''
    const blob = `${name} ${message} ${code}`.toLowerCase()
    if (name === 'AbortError' || blob.includes('timeout') || blob.includes('timed out') || blob.includes('aborted')) {
      return true
    }
    return walk((err as { cause?: unknown }).cause)
  }
  return walk(error)
}

export function aiPauseRetryAt(namePart = ''): string {
  const needle = namePart.trim().toLowerCase()
  const now = Date.now()
  let latest = 0
  for (const [name, row] of Object.entries(loadOpen())) {
    if (needle && !sameAi(needle, name)) continue
    const stamp = pauseStamp(row)
    if (!aiPauseActive(stamp, now)) continue
    const sent = Date.parse(stamp)
    if (!Number.isFinite(sent)) continue
    latest = Math.max(latest, sent + HOUR_MS)
  }
  return latest ? new Date(latest).toISOString() : ''
}

async function adminEmails(): Promise<string[]> {
  const fromEnv = (process.env.ADMIN_ERROR_NOTIFY_EMAIL || '')
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.includes('@'))
  if (fromEnv.length) return Array.from(new Set(fromEnv))
  try {
    const rows = await pgQuery<{ email: string | null }>(
      `select u.email
       from public.profiles p
       join auth.users u on u.id = p.id
       where p.role = 'admin' and coalesce(u.email, '') <> ''`
    )
    return Array.from(new Set(rows.map((row) => String(row.email || '').trim()).filter((email) => email.includes('@'))))
  } catch {
    return []
  }
}

export async function notifyAiDown(model: string, detail: string): Promise<void> {
  const name = (model || 'AI').trim() || 'AI'
  if (sending.has(name)) return
  sending.add(name)
  const message = redact(String(detail || 'Không rõ lỗi').replace(/\s+/g, ' ').slice(0, 800))
  const now = Date.now()
  const open = loadOpen()
  const row = open[name]
  const pausedAt = new Date(now).toISOString()
  if (row && !due(row.sent_at, now)) {
    open[name] = { ...row, detail: message, paused_at: pausedAt }
    saveOpen(open)
    sending.delete(name)
    return
  }
  open[name] = { detail: message, sent_at: pausedAt, paused_at: pausedAt }
  saveOpen(open)
  sending.delete(name)
  if (!isSmtpConfigured()) return
  const recipients = await adminEmails()
  const info = describeAiFailure(name, message)
  const subject = `[nanoai.vn] ${info.headline}`
  const text = [
    `${info.headline}.`,
    '',
    `Dịch vụ: ${info.provider}`,
    `Lỗi từ nhà cung cấp: ${info.sentence}`,
    '',
    info.action,
    'Còn lỗi thì sau 24 giờ gửi lại email này.',
  ].join('\n')
  await Promise.all(recipients.map((to) => sendSmtpMail({ to, subject, text }).catch(() => undefined)))
}

export function markAiOk(model: string): void {
  const name = (model || '').trim()
  if (!name) return
  const open = loadOpen()
  const keys = Object.keys(open).filter((key) => sameAi(name, key))
  if (!keys.length) return
  for (const key of keys) delete open[key]
  saveOpen(open)
}

const DOWN_STATUS = new Set([401, 402, 403, 429])

export function aiHost(url: string): string {
  const raw = url.toLowerCase()
  if (raw.includes('generativelanguage.googleapis.com')) {
    const marker = 'models/'
    const at = raw.indexOf(marker)
    if (at >= 0) {
      const name = raw.slice(at + marker.length).split(':')[0]?.split('/')[0] || ''
      if (name) return name
    }
    return 'Gemini'
  }
  if (raw.includes('api.openai.com')) {
    if (raw.includes('/images')) return 'OpenAI GPT Image'
    return 'OpenAI'
  }
  if (raw.includes('api.deepseek.com')) return 'DeepSeek'
  return ''
}

export function aiStatusStops(status: number): boolean {
  return DOWN_STATUS.has(status) || status >= 500
}
