/**
 * Chọn chỉ số ảnh trái khi cột phải học sinh ở chế độ Chuỗi slide.
 * Lấy thẻ đang chứa điểm đọc (gần đỉnh khung) — không giữ slide cũ khi thẻ còn dài
 * nhưng tiêu đề slide sau đã vào vùng nhìn.
 */
export function pickChainImageSlideIndex(
  cards: Array<{ index: number; top: number; bottom: number }>,
  lineY: number,
): number | null {
  const sorted = cards
    .filter((card) => Number.isFinite(card.index) && card.bottom - card.top > 1)
    .sort((a, b) => a.top - b.top || a.index - b.index)
  if (sorted.length === 0) return null

  for (const card of sorted) {
    if (card.top <= lineY && card.bottom > lineY) return card.index
  }

  let active: number | null = null
  for (const card of sorted) {
    if (card.top <= lineY + 8) active = card.index
    else break
  }
  if (active != null) return active

  return sorted[0]?.index ?? null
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
