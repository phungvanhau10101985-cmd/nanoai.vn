/**
 * Hệ thống hộp Leitner (1..5) cho ôn lặp lại ngắt quãng.
 * Đúng → tăng 1 hộp; Sai → về hộp 1.
 */
export const LEITNER_INTERVAL_DAYS: Record<number, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 14,
}

export type LeitnerState = {
  box: number
  mastery: number
  nextReviewAt: Date
}

export function clampBox(box: number): number {
  if (!Number.isFinite(box)) return 1
  return Math.max(1, Math.min(5, Math.round(box)))
}

export function clampMastery(score: number): number {
  if (!Number.isFinite(score)) return 0
  return Math.max(0, Math.min(100, Math.round(score)))
}

export function computeNextLeitnerState(input: {
  currentBox: number
  currentMastery: number
  correct: boolean
  isSibling?: boolean
  now?: Date
}): LeitnerState {
  const now = input.now ?? new Date()
  const prevBox = clampBox(input.currentBox)
  const prevMastery = clampMastery(input.currentMastery)

  let nextBox: number
  let nextMastery: number

  if (input.correct) {
    if (input.isSibling) {
      // Làm đúng câu "anh em" sau khi sai: giữ hộp 1 nhưng cộng điểm phục hồi nhẹ
      nextBox = prevBox
      nextMastery = clampMastery(Math.max(prevMastery + 10, 35))
    } else {
      nextBox = clampBox(prevBox + 1)
      const delta = prevBox === 1 ? 25 : prevBox === 2 ? 20 : prevBox === 3 ? 15 : 10
      nextMastery = clampMastery(Math.max(prevMastery + delta, nextBox * 20))
    }
  } else {
    nextBox = 1
    nextMastery = clampMastery(prevMastery - 20)
  }

  const days = LEITNER_INTERVAL_DAYS[nextBox] ?? 1
  const nextReviewAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)

  return {
    box: nextBox,
    mastery: nextMastery,
    nextReviewAt,
  }
}

export function computeStars(firstTryCorrect: number, firstTryTotal: number): number {
  if (firstTryTotal <= 0) return 3
  const ratio = firstTryCorrect / firstTryTotal
  if (ratio >= 0.9) return 3
  if (ratio >= 0.7) return 2
  return 1
}
