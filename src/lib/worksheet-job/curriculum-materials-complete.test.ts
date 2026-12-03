import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  curriculumLessonMaterialsComplete,
  curriculumMaterialsPackageComplete,
} from './curriculum-materials-complete'

const readySlide = {
  title: 'Đạo hàm',
  blocks: [{ header: 'Quy tắc', content: 'Đạo hàm của tổng bằng tổng các đạo hàm.' }],
  assistantImage: { imageUrl: 'https://cdn.example/a.webp' },
}

describe('curriculumMaterialsPackageComplete', () => {
  it('đủ tiết, đủ ảnh, không còn job thì hoàn thiện', () => {
    const slidesByLesson = new Map([
      [1, [readySlide]],
      [2, [{ title: 'Ngắn' }]],
    ])
    assert.equal(
      curriculumMaterialsPackageComplete({
        lessonNos: [1, 2],
        slidesByLesson,
        plannedLessonCount: 2,
        pendingMaterialJobs: 0,
      }),
      true
    )
  })

  it('còn slide chờ chữ, chờ ảnh, thiếu tiết, hoặc job đang chạy thì chưa xong', () => {
    const waitingImage = {
      title: 'Đạo hàm',
      blocks: [{ header: 'Quy tắc', content: 'Đạo hàm của tổng bằng tổng các đạo hàm.' }],
    }
    assert.equal(curriculumLessonMaterialsComplete([waitingImage]), false)
    assert.equal(curriculumLessonMaterialsComplete([{ ...readySlide, teacherNotes: 'pending-lesson-slides' }]), false)
    assert.equal(curriculumLessonMaterialsComplete([]), false)

    const slidesByLesson = new Map<number, typeof readySlide[]>([[1, [readySlide]]])
    assert.equal(
      curriculumMaterialsPackageComplete({
        lessonNos: [1],
        slidesByLesson,
        plannedLessonCount: 3,
        pendingMaterialJobs: 0,
      }),
      false
    )
    assert.equal(
      curriculumMaterialsPackageComplete({
        lessonNos: [1],
        slidesByLesson,
        plannedLessonCount: 1,
        pendingMaterialJobs: 1,
      }),
      false
    )
    assert.equal(
      curriculumMaterialsPackageComplete({
        lessonNos: [],
        slidesByLesson,
        plannedLessonCount: null,
        pendingMaterialJobs: 0,
      }),
      false
    )
  })
})
