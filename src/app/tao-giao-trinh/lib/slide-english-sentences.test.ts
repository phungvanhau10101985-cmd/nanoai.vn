import assert from 'node:assert/strict'
import test from 'node:test'
import { extractEnglishSpeakableSegments, normalizeClickedEnglishWord } from './slide-english-sentences'

test('trích đúng câu tiếng Anh thuần và bỏ qua dòng tiếng Việt', () => {
  const md = `
- Khởi động: Hãy quan sát bức tranh và trả lời câu hỏi.
- She goes to school every morning.
- What is your favourite subject?
- Ghi chú: Thêm s/es vào động từ ở ngôi thứ ba số ít.
  `
  const items = extractEnglishSpeakableSegments(md)
  assert.deepEqual(items, [
    'She goes to school every morning.',
    'What is your favourite subject?',
  ])
})

test('trích đúng câu tiếng Anh từ dòng song ngữ và ngoặc kép', () => {
  const md = `
- **Hello, how are you?** (Xin chào, bạn khỏe không?)
- Ví dụ: "I have been studying English for three years." (Tôi đã học tiếng Anh được 3 năm.)
- **environment** /ɪnˈvaɪrənmənt/ (n): môi trường
- Cấu trúc: S + V(s/es) + O
  `
  const items = extractEnglishSpeakableSegments(md)
  assert.deepEqual(items, [
    'Hello, how are you?',
    'I have been studying English for three years.',
    'environment',
  ])
})

test('bỏ nhãn người nói trong hội thoại tiếng Anh và bỏ trùng lặp', () => {
  const md = `
- A: Good morning, class!
- B: Good morning, teacher!
- A: Good morning, class!
  `
  const items = extractEnglishSpeakableSegments(md)
  assert.deepEqual(items, [
    'Good morning, class!',
    'Good morning, teacher!',
  ])
})

test('chuẩn hóa từ tiếng Anh khi bấm tra từ và loại từ tiếng Việt không dấu trong câu Việt', () => {
  assert.equal(normalizeClickedEnglishWord("don't", "I don't know."), "don't")
  assert.equal(normalizeClickedEnglishWord('beautiful', 'She is very beautiful.'), 'beautiful')
  assert.equal(normalizeClickedEnglishWord('trong', 'Hãy chọn đáp án đúng trong câu sau.'), null)
  assert.equal(normalizeClickedEnglishWord('environment', 'Từ environment nghĩa là môi trường.'), 'environment')
})

test('nhận diện câu tiếng Anh môn Toán có nhiều dấu + trong biểu thức tọa độ', () => {
  const md = [
    'Trong mặt phẳng Oxy, nếu A(x_A; y_A), B(x_B; y_B) thì trung điểm M của AB có tọa độ M((x_A + x_B)/2; (y_A + y_B)/2).',
    'In the Oxy plane, if A(x_A; y_A), B(x_B; y_B), then the midpoint M of AB has coordinates M((x_A + x_B)/2; (y_A + y_B)/2).',
    'The centroid G of triangle ABC with C(x_C; y_C) has coordinates G((x_A + x_B + x_C)/3; (y_A + y_B + y_C)/3).',
  ].join('\n')
  const items = extractEnglishSpeakableSegments(md)
  assert.equal(items.length, 2)
  assert.match(items[0], /^In the Oxy plane/)
  assert.match(items[1], /^The centroid G of triangle ABC/)
})
