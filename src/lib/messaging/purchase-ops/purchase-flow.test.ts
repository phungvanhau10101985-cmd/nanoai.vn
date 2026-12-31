import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_TAG_OPTIONS,
  isIncompleteOrderInfo,
  normalizeCode,
  parseWeightToGrams,
  tagsFromDb,
  tagsToDb,
} from './purchase-flow'
import { formatEmsPhone } from './purchase-ems-dispatch'
import { dateBasisForFilterKey, dateBasisLabel, tagDateBasis } from './purchase-date-basis'

test('normalizeCode strips spaces and uppercases', () => {
  assert.equal(normalizeCode(' yt 7512 345 '), 'YT7512345')
})

test('tagsFromDb and tagsToDb deduplicate and normalize tags', () => {
  const dbVal = tagsToDb(['Sửa COD', 'Đã xác nhận', 'sửa cod', 'Đang đóng hàng'])
  assert.equal(dbVal, ',Sửa COD,Đã xác nhận,Đang đóng hàng,')
  assert.deepEqual(tagsFromDb(dbVal), ['Sửa COD', 'Đã xác nhận', 'Đang đóng hàng'])
  assert.ok(DEFAULT_TAG_OPTIONS.includes('Hàng kho'))
})

test('parseWeightToGrams handles kg, g, Chinese units and ranges', () => {
  assert.equal(parseWeightToGrams('0.8kg'), 800)
  assert.equal(parseWeightToGrams('500-650g'), 650)
  assert.equal(parseWeightToGrams('1.2千克'), 1200)
  assert.equal(parseWeightToGrams('0.6'), 600)
  assert.equal(parseWeightToGrams('450'), 450)
  assert.equal(parseWeightToGrams(''), null)
})

test('isIncompleteOrderInfo detects missing phone or address', () => {
  assert.equal(isIncompleteOrderInfo('', '123 Lê Lợi, Q1'), true)
  assert.equal(isIncompleteOrderInfo('0905107570', 'abc'), true)
  assert.equal(isIncompleteOrderInfo('0905107570', '123 Lê Lợi, Q1'), false)
})

test('formatEmsPhone strips leading 0 and +84', () => {
  assert.equal(formatEmsPhone('0905 107 570'), '905107570')
  assert.equal(formatEmsPhone('+84905107570'), '905107570')
})

test('purchase-date-basis maps stages and tags correctly', () => {
  assert.equal(dateBasisForFilterKey('stage:purchased'), 'purchased')
  assert.equal(dateBasisForFilterKey('stage:shipped'), 'shipped')
  assert.equal(dateBasisForFilterKey(tagDateBasis('Sửa COD')), 'tag:Sửa COD')
  assert.equal(dateBasisLabel('tag:Sửa COD'), 'Ngày gắn tag «Sửa COD»')
})
