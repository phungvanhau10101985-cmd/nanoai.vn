import test from 'node:test'
import assert from 'node:assert/strict'
import {
  VERSION_TOKEN,
  buildSearchText,
  likeGroups,
  normalizeText,
  partialMinScore,
  removeVietnameseAccents,
} from './order-item-search'

test('normalizeText unifies Vietnamese tone placement', () => {
  assert.equal(normalizeText('Hòa khỏe thủy'), 'hoà khoẻ thuỷ')
})

test('removeVietnameseAccents strips diacritics and đ', () => {
  assert.equal(removeVietnameseAccents('Áo khoác đỏ đậm'), 'Ao khoac do dam')
})

test('buildSearchText indexes type, color, size and accent-free tokens', () => {
  const txt = buildSearchText({
    productName: 'Áo khoác nữ dáng dài',
    selectedColor: 'Đen',
    selectedSize: 'XXL【55-60kg】',
  })
  assert.ok(txt.startsWith(VERSION_TOKEN))
  assert.ok(txt.includes('t:áo'))
  assert.ok(txt.includes('~t:ao'))
  assert.ok(txt.includes('c:đen'))
  assert.ok(txt.includes('~c:den'))
  assert.ok(txt.includes('s:2xl'))
})

test('likeGroups builds expected groups for descriptive query', () => {
  const groups = likeGroups('áo khoác nữ màu đen size xxl')
  assert.equal(groups.length, 5)
  assert.ok(groups[3]!.some((p) => p.includes('c:đen')))
  assert.ok(groups[4]!.some((p) => p.includes('s:2xl')))
})

test('likeGroups supports prefix matching on last token and ignoreAccents', () => {
  const groups = likeGroups('ao khoac tr', { prefixLast: true, ignoreAccents: true })
  assert.equal(groups.length, 3)
  assert.ok(groups[2]!.some((p) => p.includes('tr%')))
})

test('partialMinScore scales correctly', () => {
  assert.equal(partialMinScore(1), null)
  assert.equal(partialMinScore(2), null)
  assert.equal(partialMinScore(3), 2)
  assert.equal(partialMinScore(5), 3)
})
