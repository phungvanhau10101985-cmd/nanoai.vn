import http from 'node:http'
import https from 'node:https'
import { lookup as dnsLookup } from 'node:dns/promises'
import { BlockList, isIP, type LookupFunction } from 'node:net'

/**
 * Chặn SSRF khi server tự tải URL khách đưa.
 * Chỉ http/https cổng 80/443, không địa chỉ nội bộ / metadata, không đi theo redirect vào mạng riêng.
 * Kết nối ghim đúng IP đã kiểm tra (chống DNS đổi giữa lúc phân giải và lúc nối).
 */

export class OutboundUrlBlockedError extends Error {
  constructor() {
    super('URL không hợp lệ')
    this.name = 'OutboundUrlBlockedError'
  }
}

const blocked = new BlockList()

function block4(subnet: string, prefix: number) {
  blocked.addSubnet(subnet, prefix, 'ipv4')
}
function block6(subnet: string, prefix: number) {
  blocked.addSubnet(subnet, prefix, 'ipv6')
}

block4('0.0.0.0', 8)
block4('10.0.0.0', 8)
block4('100.64.0.0', 10)
block4('127.0.0.0', 8)
block4('169.254.0.0', 16)
block4('172.16.0.0', 12)
block4('192.0.0.0', 24)
block4('192.0.2.0', 24)
block4('192.168.0.0', 16)
block4('198.18.0.0', 15)
block4('198.51.100.0', 24)
block4('203.0.113.0', 24)
block4('224.0.0.0', 4)
block4('240.0.0.0', 4)
block6('::', 128)
block6('::1', 128)
block6('::', 96)
block6('::ffff:0:0:0', 96)
block6('64:ff9b::', 96)
block6('64:ff9b:1::', 48)
block6('100::', 64)
block6('2001::', 32)
block6('2001:db8::', 32)
block6('2002::', 16)
block6('fc00::', 7)
block6('fe80::', 10)
block6('fec0::', 10)
block6('ff00::', 8)

const BLOCKED_HOST =
  /^(?:localhost|metadata(?:\.google)?\.internal|metadata\.goog)$/i

export type ResolvedOutbound = {
  href: string
  hostname: string
  address: string
  family: 4 | 6
}

type LookupResult = { address: string; family: number }

type OutboundLookup = (hostname: string) => Promise<LookupResult[]>

let lookupImpl: OutboundLookup = async (hostname) => dnsLookup(hostname, { all: true, verbatim: true })

type OutboundTransport = (target: ResolvedOutbound, init: RequestInit) => Promise<Response>

let transportImpl: OutboundTransport = connectPinnedOutbound

export function installOutboundGuardsForTests(opts: {
  lookup?: OutboundLookup
  transport?: OutboundTransport
}) {
  if (opts.lookup) lookupImpl = opts.lookup
  if (opts.transport) transportImpl = opts.transport
}

export function resetOutboundGuardsForTests() {
  lookupImpl = async (hostname) => dnsLookup(hostname, { all: true, verbatim: true })
  transportImpl = connectPinnedOutbound
}

export function isBlockedIpAddress(address: string): boolean {
  const raw = address.trim().toLowerCase()
  if (!raw) return true
  const mapped = raw.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)
  if (mapped) return blocked.check(mapped[1], 'ipv4')
  const kind = isIP(raw)
  if (kind === 4) return blocked.check(raw, 'ipv4')
  if (kind === 6) return blocked.check(raw, 'ipv6')
  return true
}

function hostNameBlocked(hostname: string): boolean {
  const host = hostname.replace(/\.$/, '').toLowerCase()
  if (!host || host === '0' || host === '::') return true
  if (BLOCKED_HOST.test(host)) return true
  if (
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan')
  ) {
    return true
  }
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true
  return false
}

export type DescribeOutboundOptions = {
  requireHttps?: boolean
}

export async function describeSafeOutboundUrl(
  raw: string,
  options?: DescribeOutboundOptions
): Promise<ResolvedOutbound> {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new OutboundUrlBlockedError()
  }
  if (url.username || url.password) throw new OutboundUrlBlockedError()
  if (options?.requireHttps) {
    if (url.protocol !== 'https:') throw new OutboundUrlBlockedError()
    if (url.port && url.port !== '443') throw new OutboundUrlBlockedError()
  } else {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new OutboundUrlBlockedError()
    if (url.port && url.port !== '80' && url.port !== '443') throw new OutboundUrlBlockedError()
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '')
  if (hostNameBlocked(hostname)) throw new OutboundUrlBlockedError()

  const literal = isIP(hostname)
  let records: LookupResult[]
  if (literal) {
    records = [{ address: hostname, family: literal }]
  } else {
    try {
      records = await lookupImpl(hostname)
    } catch {
      throw new OutboundUrlBlockedError()
    }
  }
  if (!records.length || records.some((row) => isBlockedIpAddress(row.address))) {
    throw new OutboundUrlBlockedError()
  }
  const first = records[0]
  const family = first.family === 6 ? 6 : 4
  return { href: url.toString(), hostname, address: first.address, family }
}

function pinnedLookup(address: string, family: 4 | 6): LookupFunction {
  return ((hostname, options, callback) => {
    const cb = typeof options === 'function' ? options : callback
    const all = typeof options === 'object' && options !== null && 'all' in options && Boolean(options.all)
    if (all) {
      cb(null, [{ address, family }])
      return
    }
    cb(null, address, family)
  }) as LookupFunction
}

function headerPairs(init: RequestInit): Record<string, string> {
  const out: Record<string, string> = {}
  const headers = new Headers(init.headers)
  headers.forEach((value, key) => {
    if (key.toLowerCase() === 'host') return
    out[key] = value
  })
  return out
}

const DEFAULT_SOCKET_TIMEOUT_MS = 15_000

function normalizeOutboundBody(body: RequestInit['body']): Buffer | null {
  if (body == null) return null
  if (typeof body === 'string') return Buffer.from(body, 'utf8')
  if (Buffer.isBuffer(body)) return body
  if (body instanceof Uint8Array) return Buffer.from(body.buffer, body.byteOffset, body.byteLength)
  if (body instanceof ArrayBuffer) return Buffer.from(body)
  if (body instanceof URLSearchParams) return Buffer.from(body.toString(), 'utf8')
  throw new Error('Unsupported outbound request body type')
}

export function connectPinnedOutbound(
  target: ResolvedOutbound,
  init: RequestInit & { timeoutMs?: number }
): Promise<Response> {
  const url = new URL(target.href)
  const lib = url.protocol === 'https:' ? https : http
  const method = (init.method || 'GET').toUpperCase()
  const bodyBuf = normalizeOutboundBody(init.body)
  const headersObj = headerPairs(init)
  if (bodyBuf && !Object.keys(headersObj).some((k) => k.toLowerCase() === 'content-length')) {
    headersObj['Content-Length'] = String(bodyBuf.byteLength)
  }
  const timeoutMs =
    typeof init.timeoutMs === 'number' && Number.isFinite(init.timeoutMs) && init.timeoutMs > 0
      ? Math.min(120_000, Math.max(1_000, init.timeoutMs))
      : DEFAULT_SOCKET_TIMEOUT_MS
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        protocol: url.protocol,
        hostname: target.hostname,
        servername: target.hostname,
        port: url.port || undefined,
        method,
        path: `${url.pathname}${url.search}`,
        headers: headersObj,
        lookup: pinnedLookup(target.address, target.family),
        timeout: timeoutMs,
      },
      (incoming) => {
        const headers = new Headers()
        for (const [key, value] of Object.entries(incoming.headers)) {
          if (value == null) continue
          if (Array.isArray(value)) {
            for (const item of value) headers.append(key, item)
          } else {
            headers.append(key, value)
          }
        }
        const statusCode = incoming.statusCode || 502
        if (method === 'HEAD' || statusCode === 204 || statusCode === 304) {
          incoming.resume()
          resolve(new Response(null, { status: statusCode, headers }))
          return
        }
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            incoming.on('data', (chunk: Buffer | string) => {
              const bytes = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
              controller.enqueue(new Uint8Array(bytes))
            })
            incoming.on('end', () => controller.close())
            incoming.on('error', (err) => controller.error(err))
          },
          cancel() {
            incoming.destroy()
          },
        })
        resolve(new Response(stream, { status: statusCode, headers }))
      }
    )
    const fail = (err: unknown) => {
      req.destroy()
      reject(err instanceof Error ? err : new Error('Không tải được tài nguyên'))
    }
    req.on('error', fail)
    req.on('timeout', () => fail(new Error('Hết thời gian kết nối')))
    if (init.signal) {
      if (init.signal.aborted) {
        fail(init.signal.reason instanceof Error ? init.signal.reason : new Error('Kết nối đã bị hủy'))
        return
      }
      init.signal.addEventListener('abort', () => fail(new Error('Kết nối đã bị hủy')), { once: true })
    }
    if (bodyBuf && bodyBuf.byteLength > 0) {
      req.write(bodyBuf)
    }
    req.end()
  })
}

const MAX_REDIRECTS = 3

export type SafeOutboundFetchOptions = RequestInit & {
  maxRedirects?: number
  requireHttps?: boolean
  timeoutMs?: number
}

function stripSensitiveHeadersForCrossOrigin(init: SafeOutboundFetchOptions): SafeOutboundFetchOptions {
  if (!init.headers) return init
  const h = new Headers(init.headers)
  h.delete('authorization')
  h.delete('cookie')
  return { ...init, headers: h }
}

export async function safeOutboundFetch(
  raw: string,
  init: SafeOutboundFetchOptions = {},
  hops = 0
): Promise<Response> {
  const maxRedirects =
    typeof init.maxRedirects === 'number' && Number.isFinite(init.maxRedirects)
      ? Math.max(0, Math.min(MAX_REDIRECTS, Math.floor(init.maxRedirects)))
      : MAX_REDIRECTS
  if (hops > maxRedirects) throw new OutboundUrlBlockedError()
  const target = await describeSafeOutboundUrl(raw, { requireHttps: init.requireHttps })
  const res = await transportImpl(target, init)
  if (res.status >= 300 && res.status < 400) {
    if (maxRedirects === 0) return res
    const loc = res.headers.get('location')
    await res.body?.cancel().catch(() => undefined)
    if (!loc || hops >= maxRedirects) throw new OutboundUrlBlockedError()
    const nextUrl = new URL(loc, target.href)
    const prevUrl = new URL(target.href)
    const nextInit: SafeOutboundFetchOptions =
      nextUrl.origin !== prevUrl.origin ? stripSensitiveHeadersForCrossOrigin(init) : init
    return safeOutboundFetch(nextUrl.toString(), nextInit, hops + 1)
  }
  return res
}

export class OutboundResponseTooLargeError extends Error {
  constructor() {
    super('Tệp tải về vượt quá giới hạn kích thước cho phép')
    this.name = 'OutboundResponseTooLargeError'
  }
}

/** Đọc response stream có giới hạn byte cứng (tránh OOM khi server đích trả body khổng lồ). */
export async function readSafeOutboundBuffer(res: Response, maxBytes: number): Promise<Buffer> {
  const contentLength = Number(res.headers.get('content-length') || '0')
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    await res.body?.cancel().catch(() => undefined)
    throw new OutboundResponseTooLargeError()
  }
  if (!res.body) {
    const ab = await res.arrayBuffer()
    if (ab.byteLength > maxBytes) throw new OutboundResponseTooLargeError()
    return Buffer.from(ab)
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        throw new OutboundResponseTooLargeError()
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)), total)
}
