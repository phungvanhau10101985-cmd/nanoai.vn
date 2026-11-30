import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { normalizeBatchState, releaseStuckBatch } from './counterfeit-report'

describe('normalizeBatchState', () => {
  it('keeps queued ids and named inflight jobs', () => {
    const state = normalizeBatchState({
      queued_ids: ['a', 'a', ''],
      building: { ids: ['b'], started_at: '2026-11-30T00:00:00Z' },
      inflight: [{ name: 'batches/1', sent_ids: ['c'], submitted_at: '2026-11-30T00:00:00Z' }, { name: '' }],
    })
    assert.deepEqual(state.queued_ids, ['a'])
    assert.deepEqual(state.building?.ids, ['b'])
    assert.deepEqual(state.inflight, [{ name: 'batches/1', sent_ids: ['c'], submitted_at: '2026-11-30T00:00:00Z' }])
  })

  it('returns an empty batch for junk', () => {
    assert.deepEqual(normalizeBatchState(null), { queued_ids: [], building: null, inflight: [] })
  })

  it('releases a stuck build, an old batch, and a result that cannot be read', () => {
    const now = Date.parse('2026-11-30T12:00:00Z')
    const state = releaseStuckBatch(
      {
        queued_ids: ['waiting'],
        building: { ids: ['stuck-build'], started_at: '2026-11-30T10:00:00Z' },
        inflight: [
          { name: 'batches/fresh', sent_ids: ['fresh'], submitted_at: '2026-11-30T11:40:00Z' },
          { name: 'batches/old', sent_ids: ['old'], submitted_at: '2026-11-29T10:00:00Z' },
          {
            name: 'batches/unread',
            sent_ids: ['unread'],
            submitted_at: '2026-11-30T11:40:00Z',
            result_failed_at: '2026-11-30T10:00:00Z',
          },
        ],
      },
      now
    )
    assert.deepEqual(state.queued_ids, ['old', 'unread', 'stuck-build', 'waiting'])
    assert.equal(state.building, null)
    assert.deepEqual(state.inflight.map((job) => job.name), ['batches/fresh'])
  })
})
