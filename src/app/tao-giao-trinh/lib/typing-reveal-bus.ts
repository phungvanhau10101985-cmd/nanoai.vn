'use client'

import { useSyncExternalStore } from 'react'

/**
 * Số ký tự đã gõ, tách khỏi state của cả trang.
 * Mỗi ký tự chỉ báo cho ô chữ đang gõ, không vẽ lại slide.
 */
type RevealSlice = { count: number; cursor: boolean }

const OFF: RevealSlice = { count: 0, cursor: false }
const sliceCache = new Map<string, RevealSlice>()

function createBus() {
  let progress: Record<string, number> = {}
  let phase = ''
  const listeners = new Set<() => void>()
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getCount(key: string) {
      return progress[key] ?? 0
    },
    getPhase() {
      return phase
    },
    publish(next: Record<string, number>, nextPhase: string) {
      progress = next
      phase = nextPhase
      listeners.forEach((listener) => listener())
    },
  }
}

export const typingRevealBus = createBus()

function sliceOf(key: string | null, phase: string | null, cap: number): RevealSlice {
  if (!key || !phase) return OFF
  const raw = typingRevealBus.getCount(key)
  const count = Math.min(cap, Math.max(0, raw))
  const cursor = typingRevealBus.getPhase() === phase && raw < cap
  const id = `${key}\0${phase}\0${cap}`
  const prev = sliceCache.get(id)
  if (prev && prev.count === count && prev.cursor === cursor) return prev
  const next = { count, cursor }
  sliceCache.set(id, next)
  return next
}

/** `null` khi ô này không theo nhịp gõ trực tiếp. */
export function useLiveReveal(key: string | null, phase: string | null, cap: number): RevealSlice | null {
  const slice = useSyncExternalStore(
    typingRevealBus.subscribe,
    () => sliceOf(key, phase, cap),
    () => sliceOf(key, phase, cap)
  )
  if (!key || !phase) return null
  return slice
}

/** Số segment của một key. `null` khi không truyền key. */
export function useLiveCount(key: string | null): number | null {
  const n = useSyncExternalStore(
    typingRevealBus.subscribe,
    () => (key ? typingRevealBus.getCount(key) : -1),
    () => (key ? typingRevealBus.getCount(key) : -1)
  )
  if (!key) return null
  return n < 0 ? 0 : n
}

export function useLivePhase(): string {
  return useSyncExternalStore(
    typingRevealBus.subscribe,
    () => typingRevealBus.getPhase(),
    () => typingRevealBus.getPhase()
  )
}
