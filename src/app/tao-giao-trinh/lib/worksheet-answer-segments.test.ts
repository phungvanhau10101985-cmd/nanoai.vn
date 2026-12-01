import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  activeRevealGap,
  healSequentialReveal,
  runTypingClockTick,
  typingCursorPhase,
} from './worksheet-answer-segments'

const opts = {
  worksheetPresentation: false,
  hasCurriculumSegmentTyping: true,
  numberedTitle: false,
  activeBlockIndex: 0,
}

const slide = {
  title: 'Tieu de',
  blocks: [{ header: 'Vi du', content: 'Noi dung ben duoi' }],
}

describe('thứ tự gõ tiêu đề rồi nội dung', () => {
  it('kéo nội dung về 0 khi tiêu đề chưa xong', () => {
    const healed = healSequentialReveal({ '0-title': 3, '0-0': 10 }, slide, 0, opts)
    assert.equal(healed['0-title'], 3)
    assert.equal(healed['0-0'], undefined)
  })

  it('chỉ đo khoảng cách của phần đang gõ', () => {
    const gap = activeRevealGap(
      { '0-title': 3 },
      { '0-title': 7, '0-0': 12 },
      slide,
      0,
      opts
    )
    assert.equal(gap, 4)
  })

  it('một nhịp không gõ xuống dưới khi tiêu đề còn thiếu', () => {
    const next = runTypingClockTick(
      { '0-title': 3, '0-0': 8 },
      { '0-title': 7, '0-0': 12 },
      slide,
      0,
      opts,
      1
    )
    assert.equal(next['0-title'], 4)
    assert.equal(next['0-0'], undefined)
    assert.equal(typingCursorPhase(slide, 0, next, opts), '0-title')
  })

  it('chậm nhiều thì gõ nhanh hơn nhưng vẫn ở tiêu đề', () => {
    const next = runTypingClockTick(
      { '0-title': 0, '0-0': 4 },
      { '0-title': 7, '0-0': 12 },
      slide,
      0,
      opts,
      1
    )
    assert.equal(next['0-title'], 2)
    assert.equal(next['0-0'], undefined)
  })

  it('hết tiêu đề thì chưa gõ nội dung trong cùng nhịp', () => {
    const next = runTypingClockTick(
      { '0-title': 'Tieu de'.length - 1 },
      null,
      slide,
      0,
      opts,
      2
    )
    assert.equal(next['0-title'], 'Tieu de'.length)
    assert.equal(next['0-0'], undefined)
    assert.equal(typingCursorPhase(slide, 0, next, opts), '0-0:header')
  })

  it('gõ tiêu đề khối xong mới tới nội dung', () => {
    const doneTitle = { '0-title': 'Tieu de'.length }
    const headerPhase = typingCursorPhase(slide, 0, doneTitle, opts)
    assert.equal(headerPhase, '0-0:header')
    const afterHeader = { ...doneTitle, '0-0': 'Vi du'.length }
    assert.equal(typingCursorPhase(slide, 0, afterHeader, opts), '0-0:content')
  })
})
