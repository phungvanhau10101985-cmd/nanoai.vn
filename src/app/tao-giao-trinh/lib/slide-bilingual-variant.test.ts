import assert from 'node:assert/strict'
import test from 'node:test'
import {
  mergeBilingualTextIntoSlides,
  protectSlideSpecialTokens,
  restoreSlideSpecialTokens,
  serializeSlidesTextForHash,
} from './slide-bilingual-variant'

test('bảo toàn nguyên vẹn công thức LaTeX và marker embed khi chuyển song ngữ', () => {
  const raw = 'Định lý Py-ta-go: $a^2 + b^2 = c^2$ và công thức $$S = \\frac{1}{2}ab$$\n[quiz:abc123]'
  const { masked, tokens } = protectSlideSpecialTokens(raw)
  assert.doesNotMatch(masked, /\$a\^2/)
  assert.doesNotMatch(masked, /\[quiz:abc123\]/)

  const aiOut =
    'Định lý Py-ta-go: [[MATH_2]] và công thức [[MATH_1]]\nPythagorean theorem: [[MATH_2]] and formula [[MATH_1]]\n[[EMBED_0]]'
  const restored = restoreSlideSpecialTokens(aiOut, tokens)
  assert.match(restored, /\$a\^2 \+ b\^2 = c\^2\$/)
  assert.match(restored, /\$\$S = \\frac\{1\}\{2\}ab\$\$/)
  assert.match(restored, /\[quiz:abc123\]/)
})

test('tự phục hồi marker embed nếu AI lỡ làm rơi khỏi kết quả', () => {
  const raw = 'Quan sát hình vẽ sau:\n[geogebra:xyz]'
  const { tokens } = protectSlideSpecialTokens(raw)
  const restored = restoreSlideSpecialTokens('Quan sát hình vẽ sau:\nObserve the following figure:', tokens)
  assert.match(restored, /\[geogebra:xyz\]/)
})

test('ghép chữ song ngữ giữ nguyên 1-1 ảnh, visualCells và thuộc tính isAnswer của slide gốc', () => {
  const original = [
    {
      title: 'Tam giác vuông',
      imageUrl: 'https://cdn.example.com/tri.png',
      visualLayout: 2 as const,
      blocks: [
        { header: 'Định nghĩa', content: 'Tam giác có một góc vuông.', isAnswer: false },
        { header: 'Đáp án', content: 'Cạnh huyền bằng 5 cm.', isAnswer: true },
      ],
    },
  ]
  const merged = mergeBilingualTextIntoSlides(original, [
    {
      title: 'Tam giác vuông — Right Triangle',
      blocks: [
        {
          header: 'Định nghĩa — Definition',
          content: 'Tam giác có một góc vuông.\nA triangle with one right angle.',
        },
        {
          header: 'Đáp án — Answer',
          content: 'Cạnh huyền bằng 5 cm.\nThe hypotenuse is 5 cm.',
        },
      ],
    },
  ])

  assert.equal(merged.length, 1)
  assert.equal(merged[0].imageUrl, 'https://cdn.example.com/tri.png')
  assert.equal(merged[0].visualLayout, 2)
  assert.equal(merged[0].blocks[1].isAnswer, true)
  assert.equal(merged[0].title, 'Tam giác vuông — Right Triangle')
  assert.match(merged[0].blocks[0].content, /A triangle with one right angle\./)
})

test('hash văn bản bỏ qua thay đổi ảnh minh họa để không làm mất cache song ngữ', () => {
  const s1 = [{ title: 'Bài 1', blocks: [{ header: 'Mục 1', content: 'Nội dung A' }], imageUrl: 'https://a.com/1.png' }]
  const s2 = [{ title: 'Bài 1', blocks: [{ header: 'Mục 1', content: 'Nội dung A' }], imageUrl: 'https://a.com/2.png' }]
  assert.equal(serializeSlidesTextForHash(s1), serializeSlidesTextForHash(s2))
})
