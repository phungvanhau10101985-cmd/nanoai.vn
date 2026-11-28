import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickChainImageSlideIndex, resolveStudentImageSlideIndex } from './student-chain-image-index'

describe('pickChainImageSlideIndex', () => {
  it('picks the first card still below the read line', () => {
    const cards = [
      { index: 0, top: 0, bottom: 100 },
      { index: 1, top: 120, bottom: 220 },
      { index: 2, top: 240, bottom: 340 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 28), 0)
    assert.equal(pickChainImageSlideIndex(cards, 110), 1)
    assert.equal(pickChainImageSlideIndex(cards, 230), 2)
  })

  it('returns null when every card is above the line', () => {
    const cards = [{ index: 0, top: -200, bottom: -20 }]
    assert.equal(pickChainImageSlideIndex(cards, 28), null)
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
