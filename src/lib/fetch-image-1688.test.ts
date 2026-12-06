import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchImageWith1688Bypass } from '@/lib/fetch-image-1688'
import { installOutboundGuardsForTests, resetOutboundGuardsForTests } from '@/lib/security/safe-outbound-url'

function usePublicImageTransport(body: Uint8Array<ArrayBuffer>, headers: Record<string, string>) {
  installOutboundGuardsForTests({
    lookup: async () => [{ address: '93.184.216.34', family: 4 }],
    transport: async () => new Response(body, { status: 200, headers }),
  })
}

test('storefront image fetch rejects declared payloads above its byte budget', async () => {
  usePublicImageTransport(new Uint8Array([0xff, 0xd8, 0xff]), {
    'content-type': 'image/jpeg',
    'content-length': '1000',
  })
  try {
    await assert.rejects(
      fetchImageWith1688Bypass('https://example.com/large.jpg', { maxBytes: 100 }),
      /vượt giới hạn/
    )
  } finally {
    resetOutboundGuardsForTests()
  }
})

test('storefront image fetch rejects streamed payloads above its byte budget', async () => {
  usePublicImageTransport(new Uint8Array(256).fill(1), { 'content-type': 'image/jpeg' })
  try {
    await assert.rejects(
      fetchImageWith1688Bypass('https://example.com/large.jpg', { maxBytes: 100 }),
      /vượt giới hạn/
    )
  } finally {
    resetOutboundGuardsForTests()
  }
})
