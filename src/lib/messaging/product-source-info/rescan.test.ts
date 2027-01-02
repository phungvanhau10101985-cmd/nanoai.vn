import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyProductSourceInfo } from './source-info'
import { prefetchProductSource, rescanProductSource, rescanProductSourceWithin, type RescanDeps } from './rescan'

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
    state: async () => null,
    ramUsedPct: () => 50,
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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const savedState = (over: { rescan_running: boolean; source_info_json: unknown }) => ({
  rescanned_at: null,
  can_rescan: false,
  link_default: '',
  product_url: '',
  remarketing_id: '',
  ...over,
})
const savedInfo = { ...emptyProductSourceInfo('chat_rescan'), attributes: [{ name: 'Chất liệu', value: 'Len' }] }

test('khách vừa xem sản phẩm thì quét sẵn; hỏi kỹ lúc đang quét thì dùng chung lượt đó', async () => {
  const { deps, log } = fakeDeps({
    readImages: async () => {
      await wait(40)
      return { images: [], failed: 0 }
    },
  })
  prefetchProductSource(input('p1'), deps)
  prefetchProductSource(input('p1'), deps)
  await wait(5)
  const info = await rescanProductSourceWithin(input('p1'), 1_000, deps)
  assert.equal(info?.attributes.length, 1)
  assert.deepEqual(log, ['claim', 'scrape vipomall', 'save specsDone+ocrDone+rescanned'])
})

test('quét sẵn từng sản phẩm một, khách hỏi sản phẩm còn xếp hàng thì được quét ngay', async () => {
  const active = { now: 0, max: 0 }
  const order: string[] = []
  const claimed = new Set<string>()
  const { deps } = fakeDeps({
    claim: async (_p, id) => {
      if (claimed.has(id)) return null
      claimed.add(id)
      order.push(id)
      return { specs_done: false, ocr_done: false, source_info_json: null }
    },
    scrape: async () => {
      active.now += 1
      active.max = Math.max(active.max, active.now)
      await wait(30)
      active.now -= 1
      return { raw, productData }
    },
  })
  for (const id of ['q1', 'q2', 'q3']) prefetchProductSource(input(id), deps)
  await wait(5)
  assert.deepEqual(order, ['q1'])
  assert.ok(await rescanProductSourceWithin(input('q3'), 1_000, deps))
  await wait(120)
  assert.deepEqual(order, ['q1', 'q3', 'q2'])
  assert.equal(active.max, 2)
})

test('máy gần hết RAM thì không quét sẵn, khách hỏi tới vẫn quét', async () => {
  const { deps, log } = fakeDeps({ ramUsedPct: () => 90 })
  prefetchProductSource(input('r1'), deps)
  await wait(10)
  assert.deepEqual(log, [])
  assert.ok(await rescanProductSourceWithin(input('r1'), 1_000, deps))
})

test('quét vừa xong trong lúc AI soạn câu trả lời thì lấy bản đã lưu', async () => {
  const { deps, log } = fakeDeps({
    claim: async () => null,
    state: async () => savedState({ rescan_running: false, source_info_json: savedInfo }),
  })
  const info = await rescanProductSourceWithin(input('s1'), 1_000, deps)
  assert.equal(info?.attributes[0]?.value, 'Len')
  assert.deepEqual(log, [])
})

test('tiến trình khác đang quét thì chờ tới khi xong, quá hạn thì thôi', async () => {
  let polls = 0
  const other = (doneAfter: number): Partial<RescanDeps> => ({
    claim: async () => null,
    state: async () => {
      polls += 1
      return savedState({ rescan_running: polls < doneAfter, source_info_json: polls < doneAfter ? null : savedInfo })
    },
  })
  assert.equal((await rescanProductSourceWithin(input('t1'), 5_000, fakeDeps(other(2)).deps))?.attributes.length, 1)
  polls = 0
  assert.equal(await rescanProductSourceWithin(input('t2'), 20, fakeDeps(other(99)).deps), null)
  const seen = polls
  await wait(1_100)
  assert.equal(polls, seen)
})
