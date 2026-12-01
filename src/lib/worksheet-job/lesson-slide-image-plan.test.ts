import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { slideNeedsServerImage, slidePlainTextForImage } from './lesson-slide-image-plan'

describe('slideNeedsServerImage', () => {
  it('bỏ slide đã có ảnh, slide chờ chữ, và slide quá ngắn', () => {
    const ready = {
      title: 'Đạo hàm',
      blocks: [{ header: 'Quy tắc', content: 'Đạo hàm của tổng bằng tổng các đạo hàm.' }],
    }
    assert.equal(slideNeedsServerImage(ready), true)
    assert.equal(slideNeedsServerImage({ ...ready, assistantImage: { imageUrl: 'https://cdn.example/a.webp' } }), false)
    assert.equal(slideNeedsServerImage({ ...ready, teacherNotes: 'pending-lesson-slides' }), false)
    assert.equal(slideNeedsServerImage({ title: 'Ngắn' }), false)
    assert.ok(slidePlainTextForImage(ready).includes('Đạo hàm của tổng'))
  })
})
