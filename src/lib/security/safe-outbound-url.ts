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
block6('fc00::', 7)
block6('fe80::', 10)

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

export async function describeSafeOutboundUrl(raw: string): Promise<ResolvedOutbound> {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new OutboundUrlBlockedError()
  }
  if (url.username || url.password) throw new OutboundUrlBlockedError()
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new OutboundUrlBlockedError()
  if (url.port && url.port !== '80' && url.port !== '443') throw new OutboundUrlBlockedError()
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

export function connectPinnedOutbound(target: ResolvedOutbound, init: RequestInit): Promise<Response> {
  const url = new URL(target.href)
  const lib = url.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        protocol: url.protocol,
        hostname: target.hostname,
        servername: target.hostname,
        port: url.port || undefined,
        method: 'GET',
        path: `${url.pathname}${url.search}`,
        headers: headerPairs(init),
        lookup: pinnedLookup(target.address, target.family),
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
        resolve(new Response(stream, { status: incoming.statusCode || 502, headers }))
      }
    )
    const fail = (err: unknown) => {
      req.destroy()
      reject(err instanceof Error ? err : new Error('Không tải được ảnh'))
    }
    req.on('error', fail)
    req.on('timeout', () => fail(new Error('Không tải được ảnh')))
    if (init.signal) {
      if (init.signal.aborted) {
        fail(init.signal.reason instanceof Error ? init.signal.reason : new Error('Không tải được ảnh'))
        return
      }
      init.signal.addEventListener('abort', () => fail(new Error('Không tải được ảnh')), { once: true })
    }
    req.end()
  })
}

const MAX_REDIRECTS = 3

export async function safeOutboundFetch(raw: string, init: RequestInit = {}, hops = 0): Promise<Response> {
  if (hops > MAX_REDIRECTS) throw new OutboundUrlBlockedError()
  const target = await describeSafeOutboundUrl(raw)
  const res = await transportImpl(target, init)
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get('location')
    await res.body?.cancel().catch(() => undefined)
    if (!loc) throw new OutboundUrlBlockedError()
    const next = new URL(loc, target.href).toString()
    return safeOutboundFetch(next, init, hops + 1)
  }
  return res
}
