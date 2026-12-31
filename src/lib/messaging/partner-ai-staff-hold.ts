/**
 * Nhân viên vừa nhắn thì AI nhường 10 phút. Quá 10 phút kể từ tin khách mà nhân viên chưa trả lời thì AI trả lời.
 * Khách nhắn thêm trong lúc chờ không làm tính lại từ đầu.
 */
export const STAFF_HOLD_MS = 10 * 60_000

/** Lúc AI được trả lời. Không phải nhường thì null. */
export function staffHoldUntil(input: {
  /** Tin nhân viên gần nhất. */
  staffAt: number | null
  /** Tin khách đầu tiên sau tin đó. */
  firstInboundAt: number | null
  now: number
}): number | null {
  if (!input.staffAt || !input.firstInboundAt) return null
  if (input.firstInboundAt - input.staffAt > STAFF_HOLD_MS) return null
  const until = input.firstInboundAt + STAFF_HOLD_MS
  return input.now < until ? until : null
}

export type StaffHoldNote = { kind: 'message' | 'photo'; input: Record<string, unknown> }

export function staffHoldFromPayload(raw: unknown): StaffHoldNote | null {
  const note = (raw as { staff_hold?: unknown } | null)?.staff_hold as Partial<StaffHoldNote> | undefined
  if (!note || (note.kind !== 'message' && note.kind !== 'photo')) return null
  return note.input && typeof note.input === 'object' ? { kind: note.kind, input: note.input } : null
}

const MAX_HELD_PHOTOS = 3

/** Hết giờ nhường: đọc các ảnh khách gửi trước, rồi trả lời tin chữ cuối nếu tin cuối là chữ. */
export function planStaffHoldRelease(notes: StaffHoldNote[]): StaffHoldNote[] {
  const last = notes.at(-1)
  if (!last) return []
  const photos = notes.filter((note) => note.kind === 'photo').slice(-MAX_HELD_PHOTOS)
  return last.kind === 'photo' ? photos : [...photos, last]
}
