/**
 * Ảnh trái của chuỗi slide (giáo viên và học sinh).
 * Chỉ đổi sang ảnh của một slide khi ít nhất 60% dữ liệu slide đó đang nằm trong khung cột phải.
 * Slide cao hơn khung thì không hiện đủ 60% cùng lúc: đủ điều kiện khi dữ liệu slide đó phủ ít nhất 60% khung.
 */
export const CHAIN_IMAGE_VISIBLE_RATIO = 0.6

export type ChainImageCardBox = {
  index: number
  top: number
  bottom: number
}

export function pickChainImageSlideIndex(
  cards: ChainImageCardBox[],
  paneTop: number,
  paneBottom: number,
): number | null {
  const paneHeight = paneBottom - paneTop
  if (!(paneHeight > 1)) return null
  const measured = cards
    .map((card) => {
      const height = card.bottom - card.top
      if (!Number.isFinite(card.index) || !(height > 1)) return null
      const shown = Math.min(card.bottom, paneBottom) - Math.max(card.top, paneTop)
      const visible = shown > 0 ? shown : 0
      return {
        index: card.index,
        top: card.top,
        ratio: visible / height,
        share: visible / paneHeight,
      }
    })
    .filter((card): card is { index: number; top: number; ratio: number; share: number } => !!card)
    .sort((a, b) => a.top - b.top || a.index - b.index)
  if (measured.length === 0) return null
  const qualified = measured.filter(
    (card) => card.ratio >= CHAIN_IMAGE_VISIBLE_RATIO || card.share >= CHAIN_IMAGE_VISIBLE_RATIO,
  )
  if (qualified.length === 0) return null
  return qualified[qualified.length - 1]?.index ?? null
}

/** Slide đơn: ảnh trái luôn theo slide đang chiếu. */
export function resolveStudentImageSlideIndex(input: {
  markdownAll: boolean
  currentIndex: number
  chainImageSlideIndex: number
  galleryLength: number
}): number {
  const max = Math.max(0, input.galleryLength - 1)
  const raw = input.markdownAll ? input.chainImageSlideIndex : input.currentIndex
  return Math.max(0, Math.min(raw, max))
}
