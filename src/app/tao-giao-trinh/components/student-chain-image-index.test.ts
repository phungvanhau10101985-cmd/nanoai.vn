import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickChainImageSlideIndex, resolveStudentImageSlideIndex } from './student-chain-image-index'

describe('pickChainImageSlideIndex', () => {
  it('picks the card that contains the read line', () => {
    const cards = [
      { index: 0, top: 0, bottom: 200 },
      { index: 1, top: 220, bottom: 420 },
      { index: 2, top: 440, bottom: 640 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 28), 0)
    assert.equal(pickChainImageSlideIndex(cards, 250), 1)
    assert.equal(pickChainImageSlideIndex(cards, 500), 2)
  })

  it('switches to the next slide once its top reaches the read line', () => {
    // Slide 4 còn dài trong khung, nhưng tiêu đề slide 5 đã lên gần đỉnh.
    const cards = [
      { index: 3, top: -280, bottom: 80 },
      { index: 4, top: 100, bottom: 420 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 120), 4)
  })

  it('keeps the last card that has passed the line when focus is in a gap', () => {
    const cards = [
      { index: 3, top: -40, bottom: 40 },
      { index: 4, top: 160, bottom: 400 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 80), 3)
  })

  it('returns null when there are no usable cards', () => {
    assert.equal(pickChainImageSlideIndex([], 28), null)
  })
})

describe('resolveStudentImageSlideIndex', () => {
  it('follows currentIndex in single-slide mode', () => {
    assert.equal(
      resolveStudentImageSlideIndex({
        markdownAll: false,
        currentIndex: 4,
        chainImageSlideIndex: 1,
        galleryLength: 8,
      }),
      4,
    )
  })

  it('follows chain index in markdown-all mode and clamps', () => {
    assert.equal(
      resolveStudentImageSlideIndex({
        markdownAll: true,
        currentIndex: 7,
        chainImageSlideIndex: 2,
        galleryLength: 8,
      }),
      2,
    )
    assert.equal(
      resolveStudentImageSlideIndex({
        markdownAll: true,
        currentIndex: 7,
        chainImageSlideIndex: 99,
        galleryLength: 8,
      }),
      7,
    )
  })
})
