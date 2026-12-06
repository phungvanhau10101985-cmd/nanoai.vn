import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { curriculumMaterialsCompleteMailCopy } from './notify-curriculum-materials-complete'

describe('curriculumMaterialsCompleteMailCopy', () => {
  it('ghi tên, chủ đề và nút mở giáo trình', () => {
    const copy = curriculumMaterialsCompleteMailCopy({
      fullName: 'Nguyễn Lan',
      topic: 'Cô Tô',
      link: 'https://nanoai.vn/giao-trinh?openCurriculum=abc',
    })
    assert.match(copy.subject, /Cô Tô/)
    assert.match(copy.text, /Chào Nguyễn Lan/)
    assert.match(copy.text, /https:\/\/nanoai\.vn\/giao-trinh\?openCurriculum=abc/)
    assert.match(copy.html, /Mở giáo trình/)
    assert.match(copy.html, /https:\/\/nanoai\.vn\/giao-trinh\?openCurriculum=abc/)
  })

  it('không có tên thì chào thầy cô', () => {
    const copy = curriculumMaterialsCompleteMailCopy({
      fullName: '  ',
      topic: '',
      link: 'https://nanoai.vn/giao-trinh?openCurriculum=x',
    })
    assert.match(copy.text, /Chào thầy cô/)
    assert.match(copy.subject, /giáo trình của thầy cô/)
  })
})
