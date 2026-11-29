import assert from 'node:assert/strict'
import test from 'node:test'
import {
  SLIDE_IMAGE_FLAT_2D_AXES,
  SLIDE_IMAGE_FLAT_2D_FORBID,
  SLIDE_IMAGE_SPATIAL_AXES,
  SLIDE_IMAGE_SPATIAL_FORBID,
} from './slide-image-axes'

test('Oxy 2D đặt điểm đúng vạch của nhãn', () => {
  assert.match(SLIDE_IMAGE_FLAT_2D_AXES, /exactly where the vertical line through tick a on Ox crosses the horizontal line through tick b on Oy/)
  assert.match(SLIDE_IMAGE_FLAT_2D_AXES, /same length/)
  assert.match(SLIDE_IMAGE_FLAT_2D_FORBID, /M\(3; 1\)/)
  assert.match(SLIDE_IMAGE_FLAT_2D_FORBID, /Do not invent a tick or a point coordinate/)
})

test('hệ trục không gian giữ nguyên, không ghi số', () => {
  assert.equal(
    SLIDE_IMAGE_SPATIAL_AXES,
    '- A spatial graph (three axes Oxyz, a surface z = f(x, y), a sphere, a line or a point in space): do not fill in coordinates. Three clean rays with arrowheads and only the letters x, y, and z. No tick, no scale, and no number on Ox, Oy, or Oz.'
  )
  assert.equal(
    SLIDE_IMAGE_SPATIAL_FORBID,
    '- On a spatial graph, do not write any number on a coordinate axis. No 0, no 1, no 2, no −1, no tick label, no unit mark, and no coordinate triple such as (1; 2; 3) along Ox, Oy, or Oz. Each axis stays blank except the letter x, y, or z at the arrow. A formula that is a main point may sit beside the figure as text.'
  )
  assert.doesNotMatch(SLIDE_IMAGE_SPATIAL_AXES, /tick a on Ox/)
  assert.doesNotMatch(SLIDE_IMAGE_SPATIAL_FORBID, /M\(3; 1\)/)
})
