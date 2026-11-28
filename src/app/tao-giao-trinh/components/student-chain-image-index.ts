/**
 * Chọn chỉ số ảnh trái khi cột phải học sinh ở chế độ Chuỗi slide.
 * Giống logic giáo viên: thẻ slide đầu tiên còn đáy dưới đường đọc gần đỉnh khung.
 */
export function pickChainImageSlideIndex(
  cards: Array<{ index: number; top: number; bottom: number }>,
  lineY: number,
): number | null {
  const sorted = cards
    .filter((card) => Number.isFinite(card.index) && card.bottom - card.top > 1)
    .sort((a, b) => a.top - b.top || a.index - b.index)
  for (const card of sorted) {
    if (card.bottom <= lineY + 8) continue
    return card.index
  }
  return null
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
