import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { applyImageLocResultsToRow, sourceTextFromBatchOcr } from './process-product'
import type { ImageLocPreparedOcr } from './batch-ocr'
import type { ImageProcessResult } from './image-localization-types'

function deleted(url: string): ImageProcessResult {
  return { original_url: url, final_url: null, status: 'deleted', message: 'Xóa theo classifier' }
}

function kept(url: string): ImageProcessResult {
  return { original_url: url, final_url: url, status: 'kept', message: 'Không cần xử lý' }
}

function processed(url: string, next: string): ImageProcessResult {
  return { original_url: url, final_url: next, status: 'processed', message: 'Đã dịch' }
}

describe('applyImageLocResultsToRow cover fallback', () => {
  it('uses the first remaining gallery image when the cover is deleted', () => {
    const patched = applyImageLocResultsToRow(
      {
        image_url: 'https://cdn.example/cover-promo.jpg',
        gallery_urls: ['https://cdn.example/g1.jpg', 'https://cdn.example/g2.jpg'],
      },
      {
        'https://cdn.example/cover-promo.jpg': deleted('https://cdn.example/cover-promo.jpg'),
        'https://cdn.example/g1.jpg': kept('https://cdn.example/g1.jpg'),
        'https://cdn.example/g2.jpg': kept('https://cdn.example/g2.jpg'),
      }
    )
    assert.equal(patched.image_url, 'https://cdn.example/g1.jpg')
    assert.deepEqual(patched.gallery_urls, ['https://cdn.example/g1.jpg', 'https://cdn.example/g2.jpg'])
  })

  it('skips a deleted first gallery image and uses the next kept one', () => {
    const patched = applyImageLocResultsToRow(
      {
        image_url: 'https://cdn.example/cover.jpg',
        gallery_urls: ['https://cdn.example/cover.jpg', 'https://cdn.example/g2.jpg'],
      },
      {
        'https://cdn.example/cover.jpg': deleted('https://cdn.example/cover.jpg'),
        'https://cdn.example/g2.jpg': kept('https://cdn.example/g2.jpg'),
      }
    )
    assert.equal(patched.image_url, 'https://cdn.example/g2.jpg')
    assert.deepEqual(patched.gallery_urls, ['https://cdn.example/g2.jpg'])
  })

  it('keeps a processed cover and does not replace it with gallery', () => {
    const patched = applyImageLocResultsToRow(
      {
        image_url: 'https://cdn.example/cover.jpg',
        gallery_urls: ['https://cdn.example/g1.jpg'],
      },
      {
        'https://cdn.example/cover.jpg': processed(
          'https://cdn.example/cover.jpg',
          'https://cdn.nanoai/localized-cover.jpg'
        ),
        'https://cdn.example/g1.jpg': kept('https://cdn.example/g1.jpg'),
      }
    )
    assert.equal(patched.image_url, 'https://cdn.nanoai/localized-cover.jpg')
  })

  it('leaves cover empty when gallery is also deleted', () => {
    const patched = applyImageLocResultsToRow(
      {
        image_url: 'https://cdn.example/cover.jpg',
        gallery_urls: ['https://cdn.example/g1.jpg'],
      },
      {
        'https://cdn.example/cover.jpg': deleted('https://cdn.example/cover.jpg'),
        'https://cdn.example/g1.jpg': deleted('https://cdn.example/g1.jpg'),
      }
    )
    assert.equal(patched.image_url, '')
    assert.deepEqual(patched.gallery_urls, [])
  })
})

describe('per-product size and laundry localization (no cross-product sharing)', () => {
  it('never fetches or saves shared shop/category sheets across products', () => {
    const src = readFileSync(new URL('./process-product.ts', import.meta.url), 'utf8')
    assert.equal(src.includes('fetchImageLocSheetsFromPg'), false)
    assert.equal(src.includes('saveImageLocSheetsToPg'), false)
    assert.equal(src.includes('resolveStoredImageLocSheet'), false)
  })
})

describe('sourceTextFromBatchOcr', () => {
  const ocr = (url: string): [string, ImageLocPreparedOcr] => [
    url,
    { url, bytes: Buffer.alloc(0), filename: 'a.jpg', blocks: [{ text: '面料 棉', bbox: [0, 0, 90, 20] }] },
  ]
  const early = (url: string, status: 'kept' | 'deleted', message: string) =>
    [url, { original_url: url, final_url: null, status, message }] as const

  it('đọc hết ảnh gốc, chỉ bỏ ảnh chết và ảnh quá nhỏ thì tính là đủ chữ', () => {
    const got = sourceTextFromBatchOcr({
      prepared: new Map([ocr('https://cbu01.alicdn.com/1.jpg')]),
      earlyResults: new Map([
        early('https://cbu01.alicdn.com/2.jpg', 'deleted', 'Ảnh quá nhỏ (100x100), nhỏ hơn 500px'),
        early('https://cbu01.alicdn.com/3.jpg', 'deleted', 'Không tải/đọc được ảnh: HTTP 404'),
      ]),
    })
    assert.deepEqual(got, { images: [{ url: 'https://cbu01.alicdn.com/1.jpg', lines: ['面料 棉'] }], readAll: true })
  })

  it('ảnh đã ở CDN shop, ảnh tải lỗi mạng, hoặc không đọc ảnh nào thì chưa đủ', () => {
    const prepared = new Map([ocr('https://cbu01.alicdn.com/1.jpg')])
    const own = sourceTextFromBatchOcr({ prepared, earlyResults: new Map([early('https://cdn.shop/2.jpg', 'kept', 'Ảnh đã ở CDN shop')]) })
    assert.equal(own.readAll, false)
    assert.equal(own.images.length, 1)
    const timeout = new Map([early('https://cbu01.alicdn.com/2.jpg', 'deleted', 'Không tải/đọc được ảnh: fetch failed')])
    assert.equal(sourceTextFromBatchOcr({ prepared, earlyResults: timeout }).readAll, false)
    assert.equal(sourceTextFromBatchOcr({ prepared: new Map(), earlyResults: new Map() }).readAll, false)
  })

  it('chạy lại bắt buộc trên ảnh đã dịch thì không lấy chữ đó làm chữ gốc', () => {
    const got = sourceTextFromBatchOcr({ prepared: new Map([ocr('https://cdn.shop/1.jpg')]), earlyResults: new Map() }, ['cdn.shop'])
    assert.deepEqual(got, { images: [], readAll: false })
  })
})
