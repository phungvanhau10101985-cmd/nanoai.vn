/** Nhịp sống và ngưỡng rời trang — chỉ bài thi tính điểm. */

export const EXAM_HEARTBEAT_INTERVAL_MS = 10_000
export const EXAM_SIGNAL_LOST_MS = 25_000
export const EXAM_HIDDEN_GRACE_MS = 3_000
/** Thời gian ân hạn tối đa khi học sinh mở hộp chọn ảnh / camera hệ thống để chụp bài tự luận. */
export const EXAM_MEDIA_PICKER_GRACE_MS = 90_000
/** Độ trễ giữ trạng thái picker sau khi quay lại trang (tránh chớp visible→hidden trên Android). */
export const EXAM_MEDIA_PICKER_RETURN_SETTLE_MS = 2_500

export type ExamAutoSubmitReason = 'deadline' | 'hidden' | 'signal_lost'

export function parseExamAutoSubmitReason(value: unknown): ExamAutoSubmitReason | null {
  if (value === 'deadline' || value === 'hidden' || value === 'signal_lost') return value
  return null
}

/** `true` khi lần báo sống cuối đã quá ngưỡng mất tín hiệu. `null` không tính là mất (bài cũ / bài tập). */
export function isExamSignalLost(lastSeenAtIso: string | null | undefined, serverNowMs: number): boolean {
  if (!lastSeenAtIso) return false
  const seen = Date.parse(lastSeenAtIso)
  if (!Number.isFinite(seen)) return false
  return serverNowMs - seen > EXAM_SIGNAL_LOST_MS
}

/** Kiểm tra layout_snapshot của phiên làm bài có ít nhất 1 câu tự luận hay không (không tốn truy vấn DB thêm). */
export function hasEssayQuestionInLayoutSnapshot(layoutSnapshot: unknown): boolean {
  if (!layoutSnapshot || typeof layoutSnapshot !== 'object' || Array.isArray(layoutSnapshot)) return false
  const snap = layoutSnapshot as { questionOrder?: unknown; optionPerms?: unknown }
  if (!Array.isArray(snap.questionOrder) || snap.questionOrder.length === 0) return false
  const perms =
    snap.optionPerms && typeof snap.optionPerms === 'object' && !Array.isArray(snap.optionPerms)
      ? (snap.optionPerms as Record<string, unknown>)
      : {}
  return snap.questionOrder.some((qid) => typeof qid === 'string' && !(qid in perms))
}

/**
 * Độ trễ trước khi tự nộp khi tab chuyển sang `hidden`.
 * - Bình thường: 3 giây (`EXAM_HIDDEN_GRACE_MS`).
 * - Đang mở bộ chọn ảnh / camera bài tự luận: kéo dài tới hết cửa sổ `pickerUntilMs`.
 */
export function resolveExamHiddenSubmitDelayMs(opts: {
  pickerActive: boolean
  pickerUntilMs: number
  nowMs: number
}): number {
  if (!opts.pickerActive || opts.nowMs >= opts.pickerUntilMs) {
    return EXAM_HIDDEN_GRACE_MS
  }
  return Math.max(EXAM_HIDDEN_GRACE_MS, opts.pickerUntilMs - opts.nowMs)
}
