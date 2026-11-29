/**
 * Luật trục trên ảnh slide.
 * Oxy phẳng: chấm phải đúng vạch. Không gian Oxyz: giữ nguyên, không ghi số trên trục.
 */

export const SLIDE_IMAGE_FLAT_2D_AXES =
  '- A flat 2D graph (one plane, Ox and Oy, such as y = f(x)): Ox is horizontal, Oy is vertical, and they cross at the origin O. One unit on Ox is the same length as one unit on Oy. Ticks are equally spaced: the gap from 0 to 1 equals the gap from 1 to 2 and equals the gap from 0 to −1. Draw the curve and the points the slide states. A point written A(a; b) or A(a, b) is a dot exactly where the vertical line through tick a on Ox crosses the horizontal line through tick b on Oy. A(1; 3) sits one unit to the right of O and three units up, on that crossing, not beside its label and not between two ticks. A segment from A to B starts on A\'s crossing and ends on B\'s crossing. Tick numbers and a point label such as A(1; 3) are allowed only when the slide states those numbers.'

export const SLIDE_IMAGE_SPATIAL_AXES =
  '- A spatial graph (three axes Oxyz, a surface z = f(x, y), a sphere, a line or a point in space): do not fill in coordinates. Three clean rays with arrowheads and only the letters x, y, and z. No tick, no scale, and no number on Ox, Oy, or Oz.'

export const SLIDE_IMAGE_SPATIAL_FORBID =
  '- On a spatial graph, do not write any number on a coordinate axis. No 0, no 1, no 2, no −1, no tick label, no unit mark, and no coordinate triple such as (1; 2; 3) along Ox, Oy, or Oz. Each axis stays blank except the letter x, y, or z at the arrow. A formula that is a main point may sit beside the figure as text.'

export const SLIDE_IMAGE_FLAT_2D_FORBID =
  '- On a flat 2D graph, coordinate numbers are allowed. Do not invent a tick or a point coordinate the slide does not state. Do not write a coordinate that disagrees with the dot: if the label says M(3; 1), the dot is on tick 3 of Ox and tick 1 of Oy.'
