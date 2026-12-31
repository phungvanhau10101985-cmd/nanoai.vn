import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isEmbeddingErrorInCooldown,
  needsImageEmbeddingSync,
} from './partner-inventory-embedding'
import { shouldContinuePartnerEmbedLoop } from './inventory-embed-backfill-cron'
import { incrementalCatalogEndpoint } from './partner-inventory-external-catalog-sync'

const MODEL = process.env.GEMINI_IMAGE_EMBED_MODEL?.trim() || 'gemini-embedding-2-preview'
const DIMS = Math.max(
  128,
  Math.min(3072, parseInt(process.env.GEMINI_IMAGE_EMBED_DIMS || '768', 10) || 768)
)

describe('inventory image embedding error cooldown and sync gating', () => {
  const nowMs = Date.parse('2026-12-26T15:00:00.000Z')
  const baseRow = {
    id: 'row-1',
    partner_id: 'partner-1',
    name: 'Áo vest nữ',
    image_url: 'https://example.com/a.jpg',
    is_active: true,
    image_localization_status: 'skipped',
    image_embedding_json: null as number[] | null,
    image_embedding_vec: null as string | null,
    image_embedding_fingerprint: 'https://example.com/a.jpg\nÁo vest nữ',
    image_embedding_model: MODEL,
    image_embedding_dims: DIMS,
    image_embedding_updated_at: '2026-12-26T14:30:00.000Z',
    image_embedding_error: 'FETCH_OR_EMBED_FAILED',
  }

  it('detects error cooldown window accurately', () => {
    const sixHours = 6 * 60 * 60 * 1000
    assert.equal(isEmbeddingErrorInCooldown('2026-12-26T14:30:00.000Z', nowMs, sixHours), true)
    assert.equal(isEmbeddingErrorInCooldown('2026-12-26T08:00:00.000Z', nowMs, sixHours), false)
    assert.equal(isEmbeddingErrorInCooldown(null, nowMs, sixHours), false)
    assert.equal(isEmbeddingErrorInCooldown('invalid-date', nowMs, sixHours), false)
  })

  it('skips a recently failed 404 image until cooldown passes, unless URL changes or forced', () => {
    assert.equal(needsImageEmbeddingSync(baseRow, false, nowMs), false)
    assert.equal(needsImageEmbeddingSync(baseRow, true, nowMs), true)
    assert.equal(
      needsImageEmbeddingSync(
        { ...baseRow, image_embedding_updated_at: '2026-12-26T07:00:00.000Z' },
        false,
        nowMs
      ),
      true
    )
    assert.equal(
      needsImageEmbeddingSync(
        { ...baseRow, image_url: 'https://example.com/fixed.jpg' },
        false,
        nowMs
      ),
      true
    )
  })

  it('needs sync for a brand-new skipped or pending row without embedding', () => {
    for (const status of ['skipped', 'pending', 'processing', 'failed', '']) {
      assert.equal(
        needsImageEmbeddingSync(
          {
            ...baseRow,
            image_localization_status: status,
            image_embedding_fingerprint: null,
            image_embedding_model: null,
            image_embedding_dims: null,
            image_embedding_updated_at: null,
            image_embedding_error: null,
          },
          false,
          nowMs
        ),
        true
      )
    }
  })

  it('normalizes legacy /list/full URLs to incremental /api/v1/products for both 188.com.vn and vp8.vn', () => {
    assert.equal(
      incrementalCatalogEndpoint('https://188.com.vn/api/v1/products/list/full')?.toString(),
      'https://188.com.vn/api/v1/products'
    )
    assert.equal(
      incrementalCatalogEndpoint('https://vp8.vn/api/v1/products/list/full/')?.toString(),
      'https://vp8.vn/api/v1/products'
    )
    assert.equal(
      incrementalCatalogEndpoint('https://www.vp8.vn/api/v1/products/list/full?limit=1000')?.toString(),
      'https://www.vp8.vn/api/v1/products'
    )
  })
})

describe('inventory embed backfill cron loop control', () => {
  it('stops when a batch makes zero synced progress so permanent 404 errors cannot spin forever', () => {
    assert.equal(
      shouldContinuePartnerEmbedLoop({
        syncedInBatch: 0,
        batchesDone: 1,
        maxBatchesPerPartner: 2,
        elapsedMs: 1_000,
        timeBudgetMs: 120_000,
        hostBusy: false,
      }),
      false
    )
  })

  it('stops when maxBatchesPerPartner, timeBudgetMs, or hostBusy is reached', () => {
    assert.equal(
      shouldContinuePartnerEmbedLoop({
        syncedInBatch: 40,
        batchesDone: 2,
        maxBatchesPerPartner: 2,
        elapsedMs: 30_000,
        timeBudgetMs: 120_000,
        hostBusy: false,
      }),
      false
    )
    assert.equal(
      shouldContinuePartnerEmbedLoop({
        syncedInBatch: 40,
        batchesDone: 1,
        maxBatchesPerPartner: 2,
        elapsedMs: 30_000,
        timeBudgetMs: 120_000,
        hostBusy: true,
      }),
      false
    )
    assert.equal(
      shouldContinuePartnerEmbedLoop({
        syncedInBatch: 40,
        batchesDone: 1,
        maxBatchesPerPartner: 2,
        elapsedMs: 120_000,
        timeBudgetMs: 120_000,
        hostBusy: false,
      }),
      false
    )
  })

  it('continues when progress was made within budget and host is healthy', () => {
    assert.equal(
      shouldContinuePartnerEmbedLoop({
        syncedInBatch: 40,
        batchesDone: 1,
        maxBatchesPerPartner: 2,
        elapsedMs: 30_000,
        timeBudgetMs: 120_000,
        hostBusy: false,
      }),
      true
    )
  })
})
