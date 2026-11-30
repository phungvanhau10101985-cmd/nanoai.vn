import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickChainImageSlideIndex, resolveStudentImageSlideIndex } from './student-chain-image-index'

describe('pickChainImageSlideIndex', () => {
  it('keeps the slide on screen until the next one shows 60% of its data', () => {
    const cards = [
      { index: 0, top: 0, bottom: 400 },
      { index: 1, top: 420, bottom: 620 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 0, 500), 0)
  })

  it('switches when the next slide has 60% of its data inside the pane', () => {
    const cards = [
      { index: 0, top: -80, bottom: 320 },
      { index: 1, top: 340, bottom: 540 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 0, 500), 1)
  })

  it('does not switch for a sliver of the next slide', () => {
    const cards = [
      { index: 0, top: 0, bottom: 480 },
      { index: 1, top: 490, bottom: 690 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 0, 500), 0)
  })

  it('accepts a slide taller than the pane once it covers 60% of the screen', () => {
    const cards = [{ index: 2, top: 0, bottom: 1200 }]
    assert.equal(pickChainImageSlideIndex(cards, 0, 500), 2)
  })

  it('waits until a tall next slide covers 60% of the screen', () => {
    const cards = [
      { index: 0, top: -100, bottom: 300 },
      { index: 1, top: 320, bottom: 1520 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 0, 500), 0)
  })

  it('returns null when no slide has 60% of its data on screen', () => {
    const cards = [
      { index: 0, top: -390, bottom: 10 },
      { index: 1, top: 480, bottom: 680 },
    ]
    assert.equal(pickChainImageSlideIndex(cards, 0, 500), null)
    assert.equal(pickChainImageSlideIndex([], 0, 500), null)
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
