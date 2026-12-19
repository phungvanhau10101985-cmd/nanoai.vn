import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import {
  connectPinnedOutbound,
  describeSafeOutboundUrl,
  installOutboundGuardsForTests,
  isBlockedIpAddress,
  OutboundUrlBlockedError,
  resetOutboundGuardsForTests,
  safeOutboundFetch,
} from '@/lib/security/safe-outbound-url'

test('private, loopback, and metadata addresses are blocked', () => {
  for (const ip of [
    '127.0.0.1',
    '10.1.2.3',
    '192.168.0.5',
    '172.16.0.9',
    '169.254.169.254',
    '0.0.0.0',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '64:ff9b::169.254.169.254',
    '2002:7f00:0001::',
    'ff02::1',
    'fec0::1',
  ]) {
    assert.equal(isBlockedIpAddress(ip), true, ip)
  }
  assert.equal(isBlockedIpAddress('8.8.8.8'), false)
})

test('literal internal URLs and odd ports never resolve', async () => {
  await assert.rejects(describeSafeOutboundUrl('http://127.0.0.1/latest/meta-data/'), OutboundUrlBlockedError)
  await assert.rejects(describeSafeOutboundUrl('http://169.254.169.254/latest/meta-data/'), OutboundUrlBlockedError)
  await assert.rejects(describeSafeOutboundUrl('http://localhost/cons/icon.png'), OutboundUrlBlockedError)
  await assert.rejects(describeSafeOutboundUrl('http://example.com:8080/a.jpg'), OutboundUrlBlockedError)
  await assert.rejects(describeSafeOutboundUrl('file:///etc/passwd'), OutboundUrlBlockedError)
  await assert.rejects(describeSafeOutboundUrl('http://user:pass@example.com/a.jpg'), OutboundUrlBlockedError)
})

test('a public name that resolves to a private address is blocked', async () => {
  installOutboundGuardsForTests({
    lookup: async () => [{ address: '169.254.169.254', family: 4 }],
  })
  try {
    await assert.rejects(describeSafeOutboundUrl('https://cdn.example/a.jpg'), OutboundUrlBlockedError)
  } finally {
    resetOutboundGuardsForTests()
  }
})

test('pinned connection reaches the checked address and keeps the hostname', async () => {
  const server = http.createServer((req, res) => {
    res.setHeader('x-host', req.headers.host || '')
    res.end('ok')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const port = (server.address() as { port: number }).port
  try {
    const res = await connectPinnedOutbound(
      {
        href: `http://127.0.0.1:${port}/ping`,
        hostname: '127.0.0.1',
        address: '127.0.0.1',
        family: 4,
      },
      { headers: {} }
    )
    assert.equal(res.status, 200)
    assert.equal(await res.text(), 'ok')
    assert.match(res.headers.get('x-host') || '', /^127\.0\.0\.1/)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

test('redirects into the private network are not followed', async () => {
  installOutboundGuardsForTests({
    lookup: async () => [{ address: '93.184.216.34', family: 4 }],
    transport: async () =>
      new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/secret' } }),
  })
  try {
    await assert.rejects(
      safeOutboundFetch('https://cdn.example/a.jpg'),
      OutboundUrlBlockedError
    )
  } finally {
    resetOutboundGuardsForTests()
  }
})
