import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyProductSourceInfo } from './source-info'
import { rescanProductSource, rescanProductSourceWithin, type RescanDeps } from './rescan'

const raw = {
  product_name: 'Áo',
  product_attribute_list: [{ attribute_name: 'Chất liệu', attribute_value_list: ['Len'] }],
  product_sku_info_list: [],
}
const productData = { gallery: ['https://a/1.jpg', 'https://a/2.jpg'], images: ['https://a/1.jpg', 'https://a/3.jpg'] }

function fakeDeps(over: Partial<RescanDeps> = {}) {
  const log: string[] = []
  const deps: RescanDeps = {
    claim: async () => {
      log.push('claim')
      return { specs_done: false, ocr_done: false, source_info_json: null }
    },
    save: async (_p, _i, info, marks) => {
      log.push(`save ${Object.entries(marks).filter(([, done]) => done).map(([name]) => name).join('+') || 'chưa đủ'}`)
      return info
    },
    fail: async (_p, _i, status) => {
      log.push(`fail ${status}`)
    },
    scrape: async (platform) => {
      log.push(`scrape ${platform}`)
      return { raw, productData }
    },
    readImages: async (urls) => {
      log.push(`ocr ${urls.map((url) => url.slice(-5)).join(',')}`)
      return { images: urls.map((url) => ({ url, lines: [`chữ ${url.slice(-5)}`] })), failed: 0 }
    },
    ...over,
  }
  return { deps, log }
}
const input = (inventoryId: string) => ({ partnerId: 'p', inventoryId, url: 'https://detail.1688.com/offer/671840628870.html' })

test('quét xong: đọc mỗi ảnh một lần, lưu và đánh dấu đã quét lại', async () => {
  const { deps, log } = fakeDeps()
  const result = await rescanProductSource(input('1'), deps)
  assert.equal(result.status, 'done')
  assert.deepEqual(result.info?.images.map((i) => i.url), ['https://a/1.jpg', 'https://a/2.jpg', 'https://a/3.jpg'])
  assert.deepEqual(log, ['claim', 'scrape vipomall', 'ocr 1.jpg,2.jpg,3.jpg', 'save specsDone+ocrDone+rescanned'])
})

test('đã quét hoặc đang quét nơi khác thì không mở trang', async () => {
  const { deps, log } = fakeDeps({ claim: async () => null })
  assert.equal((await rescanProductSource(input('2'), deps)).status, 'skipped')
  assert.deepEqual(log, [])
})

test('hai khách hỏi cùng lúc chỉ quét một lần', async () => {
  const { deps, log } = fakeDeps()
  const [a, b] = await Promise.all([rescanProductSource(input('3'), deps), rescanProductSource(input('3'), deps)])
  assert.equal(a, b)
  assert.equal(log.filter((l) => l === 'claim').length, 1)
})

test('đang quét 3 sản phẩm thì sản phẩm thứ tư để lần sau, không giành lượt', async () => {
  const { deps, log } = fakeDeps()
  const results = await Promise.all(['a', 'b', 'c', 'd'].map((id) => rescanProductSource(input(id), deps)))
  assert.deepEqual(results.map((r) => r.status), ['done', 'done', 'done', 'skipped'])
  assert.equal(log.filter((l) => l === 'claim').length, 3)
  assert.equal((await rescanProductSource(input('d'), deps)).status, 'done')
})

test('Vipomall không có mã: xếp hàng cho tiến trình nền, không đánh dấu đã quét', async () => {
  const { deps, log } = fakeDeps({
    scrape: async () => {
      throw new Error('Fail!')
    },
  })
  const result = await rescanProductSource(input('4'), deps)
  assert.equal(result.status, 'queued')
  assert.deepEqual(log, ['claim', 'fail queued'])
})

test('đã đủ chữ ảnh thì chỉ lấy thông số, không OCR lại', async () => {
  const { deps, log } = fakeDeps({ claim: async () => ({ specs_done: false, ocr_done: true, source_info_json: null }) })
  assert.equal((await rescanProductSource(input('5'), deps)).status, 'done')
  assert.deepEqual(log, ['scrape vipomall', 'save specsDone+ocrDone+rescanned'])
})

test('đã đủ thông số: chỉ OCR những ảnh chưa có chữ', async () => {
  const source_info_json = { ...emptyProductSourceInfo('localization'), images: [{ url: 'http://a/2.jpg?x=1', lines: ['chữ cũ'] }] }
  const { deps, log } = fakeDeps({ claim: async () => ({ specs_done: true, ocr_done: false, source_info_json }) })
  assert.equal((await rescanProductSource(input('5b'), deps)).status, 'done')
  assert.deepEqual(log, ['scrape vipomall', 'ocr 1.jpg,3.jpg', 'save specsDone+ocrDone+rescanned'])
})

test('còn một ảnh đọc lỗi thì lưu phần đã có nhưng không gắn dấu đủ chữ ảnh', async () => {
  const { deps, log } = fakeDeps({
    readImages: async (urls) => ({ images: [{ url: urls[0], lines: ['chữ'] }], failed: 1 }),
  })
  const result = await rescanProductSource(input('6'), deps)
  assert.equal(result.status, 'partial')
  assert.equal(result.info?.attributes.length, 1)
  assert.deepEqual(log, ['claim', 'scrape vipomall', 'save specsDone', 'fail failed'])
})

test('hơn 40 ảnh: đọc hết theo từng đợt rồi mới gắn dấu đủ chữ ảnh', async () => {
  const gallery = Array.from({ length: 61 }, (_, i) => `https://a/${i}.jpg`)
  const rounds: number[] = []
  const { deps, log } = fakeDeps({
    scrape: async () => ({ raw, productData: { gallery } }),
    readImages: async (urls) => {
      rounds.push(urls.length)
      return { images: urls.map((url) => ({ url, lines: ['chữ'] })), failed: 0 }
    },
  })
  const result = await rescanProductSource(input('6b'), deps)
  assert.equal(result.status, 'done')
  assert.deepEqual(rounds, [40, 21])
  assert.equal(result.info?.images.length, 61)
  assert.deepEqual(log, ['claim', 'save specsDone+ocrDone+rescanned'])
})

test('quá nhiều ảnh, còn ảnh chưa đọc thì không gắn dấu đủ chữ ảnh', async () => {
  const gallery = Array.from({ length: 130 }, (_, i) => `https://a/${i}.jpg`)
  const { deps, log } = fakeDeps({ scrape: async () => ({ raw, productData: { gallery } }), readImages: async () => ({ images: [], failed: 0 }) })
  assert.equal((await rescanProductSource(input('6c'), deps)).status, 'partial')
  assert.deepEqual(log, ['claim', 'save specsDone', 'fail failed'])
})

test('trang chỉ có tên và biến thể thì không gắn dấu đủ thông số, nhưng đã quét xong nên không quét nữa', async () => {
  const bare = { product_name: 'Áo', product_attribute_list: [], product_sku_info_list: [{ sku_prop_list: [{ value_name: 'Đen' }] }] }
  const { deps, log } = fakeDeps({ scrape: async () => ({ raw: bare, productData }) })
  assert.equal((await rescanProductSource(input('6b'), deps)).status, 'done')
  assert.equal(log.at(-1), 'save ocrDone+rescanned')
})

test('quá hạn chờ: khách nhận câu trả lời đầu, việc quét vẫn lưu cho lần sau', async () => {
  let saved = false
  const { deps } = fakeDeps({
    readImages: async () => {
      await new Promise((resolve) => setTimeout(resolve, 60))
      return { images: [], failed: 0 }
    },
    save: async (_p, _i, info) => {
      saved = true
      return info
    },
  })
  assert.equal(await rescanProductSourceWithin(input('7'), 10, deps), null)
  assert.equal(saved, false)
  await new Promise((resolve) => setTimeout(resolve, 120))
  assert.equal(saved, true)
})
