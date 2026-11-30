import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { brandsFromFlag, findCounterfeitOutputFile, nextCounterfeitStep, parseBrandJson } from './counterfeit-gate'

describe('counterfeit gemini json', () => {
  it('reads brand names and an empty list', () => {
    assert.deepEqual(parseBrandJson('{"brands":["Nike"]}'), ['Nike'])
    assert.deepEqual(parseBrandJson('{"brands":[]}'), [])
    assert.equal(parseBrandJson('không phải json'), null)
    assert.deepEqual(brandsFromFlag({ risk: true, brands: ['Nike'] }), ['Nike'])
    assert.deepEqual(brandsFromFlag({ risk: false, brands: ['Nike'] }), [])
  })

  it('reads the generated responses file, not the uploaded input', () => {
    const body = {
      metadata: {
        inputConfig: { fileName: 'files/uploaded-input' },
        output: { responsesFile: 'files/batch-result' },
      },
      response: { responsesFile: 'files/batch-result' },
    }
    assert.equal(nextCounterfeitStep({ pendingClean: 2, nextIndex: 0, queueLength: 10 }), 'partial')
    assert.equal(nextCounterfeitStep({ pendingClean: 0, nextIndex: 10, queueLength: 10 }), 'ready')
    assert.equal(nextCounterfeitStep({ pendingClean: 0, nextIndex: 3, queueLength: 10 }), 'send')
    assert.equal(findCounterfeitOutputFile(body), 'files/batch-result')
    assert.equal(
      findCounterfeitOutputFile({ metadata: { output: { fileName: 'files/batch-result' } } }),
      'files/batch-result'
    )
  })
})
