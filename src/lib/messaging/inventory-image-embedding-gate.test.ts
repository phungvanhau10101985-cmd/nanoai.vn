import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  inventoryCounterfeitCleared,
  inventoryImageEmbedLocalizedSql,
  inventoryImageReadyForImageEmbedding,
  inventoryReadyForVectors,
  inventoryVectorReadySql,
  keepInventoryRowsReadyForVectors,
} from './inventory-image-embedding-gate'

describe('inventory vector embedding syncs immediately without waiting for localization or counterfeit check', () => {
  it('allows products in every localization status', () => {
    for (const st of ['localized', 'skipped', 'pending', 'processing', 'failed', '', null, undefined]) {
      assert.equal(inventoryImageReadyForImageEmbedding(st), true)
    }
  })

  it('keeps SQL predicates open so new SaaS and external products embed immediately', () => {
    assert.equal(inventoryImageEmbedLocalizedSql(), 'true')
    assert.equal(inventoryImageEmbedLocalizedSql(''), 'true')
    assert.equal(inventoryVectorReadySql(), 'true')
    assert.equal(inventoryVectorReadySql(''), 'true')
  })

  it('does not wait for counterfeit check or localization before vectors', async () => {
    assert.equal(inventoryCounterfeitCleared(null), true)
    assert.equal(inventoryCounterfeitCleared({ checked: false }), true)
    assert.equal(inventoryCounterfeitCleared({ checked: true, risk: false }), true)
    assert.equal(
      inventoryReadyForVectors({
        image_localization_status: 'pending',
        counterfeit_risk: null,
      }),
      true
    )
    const sample = [{ id: 'a' }, { id: 'b' }]
    assert.deepEqual(await keepInventoryRowsReadyForVectors('partner-1', sample), sample)
  })
})
