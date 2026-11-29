import assert from 'node:assert/strict'
import test from 'node:test'
import { slideProjectionBand, slideProjectionType } from './slide-projection-type'

test('mầm non và lớp 1 chữ to hơn THPT', () => {
  assert.equal(slideProjectionBand('mau-giao-5-6-tuoi'), 'early')
  assert.equal(slideProjectionBand('lop-1'), 'early')
  assert.equal(slideProjectionBand('lop-4'), 'primary')
  assert.equal(slideProjectionBand('lop-8'), 'middle')
  assert.equal(slideProjectionBand('lop-12'), 'high')
  assert.equal(slideProjectionBand('dai-hoc'), 'higher')
  const early = slideProjectionType('lop-1')
  const high = slideProjectionType('lop-12')
  assert.ok(parseInt(early.body, 10) > parseInt(high.body, 10))
  assert.equal(early.weight, '700')
  assert.equal(high.weight, '500')
})

test('không có khối thì dùng cỡ THCS, giáo viên và học sinh cùng số', () => {
  assert.equal(slideProjectionBand(''), 'middle')
  assert.equal(slideProjectionBand('khac'), 'middle')
  assert.deepEqual(slideProjectionType(''), slideProjectionType(null))
  assert.equal(slideProjectionType('tieu-hoc').body, slideProjectionType('lop-1').body)
})
