/** Modal "Chọn lớp để lên lớp" trên trang giáo trình. */

export type TeachClassDialogPhase = 'closed' | 'loading' | 'choosing'

export type TeachClassDialogState = {
  phase: TeachClassDialogPhase
  generation: number
}

export type TeachClassDialogEvent =
  | { type: 'start' }
  | { type: 'classes-ready'; generation: number }
  | { type: 'empty-or-failed'; generation: number }
  | { type: 'dismiss'; generation: number }

export function initialTeachClassDialogState(): TeachClassDialogState {
  return { phase: 'closed', generation: 0 }
}

export function reduceTeachClassDialog(
  state: TeachClassDialogState,
  event: TeachClassDialogEvent,
): TeachClassDialogState {
  switch (event.type) {
    case 'start':
      return { phase: 'loading', generation: state.generation + 1 }
    case 'classes-ready':
      if (event.generation !== state.generation || state.phase !== 'loading') return state
      return { phase: 'choosing', generation: state.generation }
    case 'empty-or-failed':
      if (event.generation !== state.generation || state.phase !== 'loading') return state
      return { phase: 'closed', generation: state.generation }
    case 'dismiss':
      if (event.generation !== state.generation || state.phase === 'closed') return state
      return { phase: 'closed', generation: state.generation }
    default:
      return state
  }
}

/** Hiện modal khi đang tải lớp hoặc đang chọn lớp. Slide mở sau khi chọn lớp, lúc đó phase là closed. */
export function isTeachClassDialogOpen(state: TeachClassDialogState): boolean {
  return state.phase === 'loading' || state.phase === 'choosing'
}
