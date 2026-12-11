import test from 'node:test'
import assert from 'node:assert/strict'
import { isStudioEmbedFromPathWithQuery } from './app-request-headers'

test('isStudioEmbedFromPathWithQuery detects embed=1 accurately', () => {
  assert.equal(isStudioEmbedFromPathWithQuery('/giao-trinh?embed=1'), true)
  assert.equal(isStudioEmbedFromPathWithQuery('/giao-trinh?tab=create&classId=abc&embed=1'), true)
  assert.equal(isStudioEmbedFromPathWithQuery('/lop/123?subject=toan&embed=1'), true)
  assert.equal(isStudioEmbedFromPathWithQuery('/giao-trinh'), false)
  assert.equal(isStudioEmbedFromPathWithQuery('/giao-trinh?embed=0'), false)
  assert.equal(isStudioEmbedFromPathWithQuery('/giao-trinh?openCurriculum=123'), false)
  assert.equal(isStudioEmbedFromPathWithQuery(''), false)
})
