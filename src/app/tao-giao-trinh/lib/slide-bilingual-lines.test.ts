import assert from 'node:assert/strict'
import test from 'node:test'
import {
  parseBilingualVisualLines,
  slidesHaveNativeBilingual,
  splitBilingualTitle,
  stripBilingualEnglishFromSlides,
} from './slide-bilingual-lines'

test('phân cặp đúng dòng Việt và dòng Anh tương ứng trên slide Toán song ngữ', () => {
  const text = [
    'Trong mặt phẳng Oxy, nếu A(x_A; y_A), B(x_B; y_B) thì trung điểm M của AB có tọa độ M((x_A + x_B)/2; (y_A + y_B)/2).',
    'In the Oxy plane, if A(x_A; y_A), B(x_B; y_B), then the midpoint M of AB has coordinates M((x_A + x_B)/2; (y_A + y_B)/2).',
    'Trọng tâm G của tam giác ABC với C(x_C; y_C) có tọa độ G((x_A + x_B + x_C)/3; (y_A + y_B + y_C)/3).',
    'The centroid G of triangle ABC with C(x_C; y_C) has coordinates G((x_A + x_B + x_C)/3; (y_A + y_B + y_C)/3).',
  ].join('\n')

  const lines = parseBilingualVisualLines(text)
  assert.equal(lines.length, 4)

  // Cặp 1
  assert.equal(lines[0].kind, 'vi')
  assert.equal(lines[0].startsNewPair, false)
  assert.equal(lines[0].pairedWithAboveVi, false)
  assert.equal(lines[0].charStart, 0)

  assert.equal(lines[1].kind, 'en')
  assert.equal(lines[1].startsNewPair, false)
  assert.equal(lines[1].pairedWithAboveVi, true)
  assert.equal(lines[1].charStart, lines[0].charLength + 1)
  assert.ok(lines[1].speakText?.startsWith('In the Oxy plane'))

  // Cặp 2 bắt đầu nhóm mới tách biệt với cặp 1
  assert.equal(lines[2].kind, 'vi')
  assert.equal(lines[2].startsNewPair, true)
  assert.equal(lines[2].pairedWithAboveVi, false)

  assert.equal(lines[3].kind, 'en')
  assert.equal(lines[3].startsNewPair, false)
  assert.equal(lines[3].pairedWithAboveVi, true)
  assert.ok(lines[3].speakText?.startsWith('The centroid G of triangle ABC'))
})

test('tách tiêu đề song ngữ Việt — Anh chuẩn', () => {
  assert.deepEqual(splitBilingualTitle('Quy tắc — Rule'), { vi: 'Quy tắc', en: 'Rule' })
  assert.equal(splitBilingualTitle('Quy tắc tính tọa độ'), null)
})

test('tự nhận diện slide mới đã tạo sẵn Song ngữ vs slide cũ chỉ có Tiếng Việt', () => {
  const bilingualSlides = [
    {
      title: 'Tọa độ trung điểm — Midpoint Coordinates',
      blocks: [
        {
          header: 'Quy tắc — Rule',
          content: 'Trung điểm M của AB có tọa độ M((x_A + x_B)/2; (y_A + y_B)/2).\nThe midpoint M of AB has coordinates M((x_A + x_B)/2; (y_A + y_B)/2).',
        },
      ],
    },
  ]
  const viOnlySlides = [
    {
      title: 'Tọa độ trung điểm',
      blocks: [
        {
          header: 'Quy tắc',
          content: 'Trung điểm M của AB có tọa độ M((x_A + x_B)/2; (y_A + y_B)/2).',
        },
      ],
    },
  ]
  assert.equal(slidesHaveNativeBilingual(bilingualSlides), true)
  assert.equal(slidesHaveNativeBilingual(viOnlySlides), false)

  const stripped = stripBilingualEnglishFromSlides(bilingualSlides)
  assert.equal(stripped[0].title, 'Tọa độ trung điểm')
  assert.equal(stripped[0].blocks?.[0].header, 'Quy tắc')
  assert.equal(stripped[0].blocks?.[0].content, 'Trung điểm M của AB có tọa độ M((x_A + x_B)/2; (y_A + y_B)/2).')
})
