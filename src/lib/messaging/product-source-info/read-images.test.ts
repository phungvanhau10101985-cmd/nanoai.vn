import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { mergeImageLocOcrBatch } from '@/lib/messaging/image-localization/batch-ocr'
import { readSourceImages, type ReadImagesDeps } from './read-images'

const picture = (width: number, height = 200) =>
  sharp({ create: { width, height, channels: 3, background: '#eeeeee' } }).jpeg().toBuffer()
const urls = (n: number) => Array.from({ length: n }, (_, i) => `https://a/${i + 1}.jpg`)

function deps(over: Partial<ReadImagesDeps> = {}) {
  const calls: boolean[] = []
  const base: ReadImagesDeps = {
    download: () => picture(600),
    // Mỗi ảnh cao 200, cách nhau 10: ảnh thứ i nằm ở y = i * 210.
    ocr: async (_bytes, merged) => {
      calls.push(merged)
      return Array.from({ length: merged ? 10 : 1 }, (_, i) => ({
        text: `面料 棉${i}`,
        bbox: [20, i * 210 + 40, 200, i * 210 + 70] as [number, number, number, number],
      }))
    },
    merge: mergeImageLocOcrBatch,
    ...over,
  }
  return { deps: base, calls }
}

test('23 ảnh chỉ tốn 3 lượt OCR, chữ về đúng ảnh của nó', async () => {
  const { deps: d, calls } = deps()
  const result = await readSourceImages(urls(23), d)
  assert.deepEqual(calls, [true, true, true])
  assert.equal(result.failed, 0)
  assert.equal(result.images.length, 23)
  assert.deepEqual(result.images[0], { url: 'https://a/1.jpg', lines: ['面料 棉0'] })
  assert.deepEqual(result.images[12], { url: 'https://a/13.jpg', lines: ['面料 棉2'] })
})

test('ảnh chết, ảnh quá nhỏ bỏ qua; lỗi mạng tính là chưa đọc', async () => {
  const { deps: d } = deps({
    download: async (url) => {
      if (url.endsWith('/1.jpg')) throw new Error('HTTP 404')
      if (url.endsWith('/2.jpg')) return picture(120)
      if (url.endsWith('/3.jpg')) return Buffer.from('không phải ảnh')
      if (url.endsWith('/4.jpg')) throw new Error('The operation was aborted due to timeout')
      return picture(600)
    },
  })
  const result = await readSourceImages(urls(6), d)
  assert.equal(result.failed, 1)
  assert.deepEqual(result.images.map((image) => image.url), ['https://a/5.jpg', 'https://a/6.jpg'])
})

test('ghép không được thì đọc lẻ từng ảnh', async () => {
  const { deps: d, calls } = deps({
    merge: async () => {
      throw new Error('Input image exceeds pixel limit')
    },
  })
  const result = await readSourceImages(urls(3), d)
  assert.deepEqual(calls, [false, false, false])
  assert.equal(result.images.length, 3)
  assert.equal(result.failed, 0)
})

test('OCR lỗi: cả lô tính là chưa đọc, không gọi lại từng ảnh', async () => {
  let calls = 0
  const { deps: d } = deps({
    ocr: async () => {
      calls += 1
      throw new Error('Vision 503')
    },
  })
  const result = await readSourceImages(urls(4), d)
  assert.deepEqual(result, { images: [], failed: 4 })
  assert.equal(calls, 1)
})
