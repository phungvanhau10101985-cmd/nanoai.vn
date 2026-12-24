'use client'

import { useEffect, useRef } from 'react'
import {
  isCurriculumBehaviorSectionKey,
  type CurriculumBehaviorSectionKey,
  type CurriculumBehaviorSurface,
} from '@/lib/curriculum/curriculum-behavior'

const BEHAVIOR_API_URL = '/api/giao-trinh/behavior'
const SESSION_STORAGE_PREFIX = 'nanoai-curriculum-behavior-session:v1:'
const HEARTBEAT_INTERVAL_MS = 20_000
const TICK_INTERVAL_MS = 1_000
const IDLE_TIMEOUT_MS = 10 * 60_000
const SECTION_DEDUPE_MS = 1_500

const recentSectionAt = new Map<string, number>()

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function readStoredSessionId(curriculumId: string): string | null {
  if (typeof window === 'undefined' || !curriculumId) return null
  try {
    const val = window.sessionStorage.getItem(`${SESSION_STORAGE_PREFIX}${curriculumId}`)?.trim()
    return val || null
  } catch {
    return null
  }
}

function writeStoredSessionId(curriculumId: string, sessionId: string | null): void {
  if (typeof window === 'undefined' || !curriculumId) return
  try {
    const key = `${SESSION_STORAGE_PREFIX}${curriculumId}`
    if (sessionId) window.sessionStorage.setItem(key, sessionId)
    else window.sessionStorage.removeItem(key)
  } catch {
    /* ignore storage errors */
  }
}

function sendBehaviorPayload(payload: Record<string, unknown>, preferBeacon = false): void {
  if (typeof window === 'undefined') return
  const raw = JSON.stringify(payload)
  if (preferBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([raw], { type: 'application/json' })
      if (navigator.sendBeacon(BEHAVIOR_API_URL, blob)) return
    } catch {
      /* fallback to fetch */
    }
  }
  try {
    void fetch(BEHAVIOR_API_URL, {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: preferBeacon,
      headers: { 'content-type': 'application/json' },
      body: raw,
    }).catch(() => undefined)
  } catch {
    /* fail-silent */
  }
}

/**
 * Ghi nhận giáo viên mở một mục bên trong giáo trình.
 * Tự gắn vào sessionId của giáo trình đang mở (kể cả khi đang ở trong iframe overlay).
 */
export function trackCurriculumSectionOpen(input: {
  curriculumId: string | null | undefined
  sectionKey: CurriculumBehaviorSectionKey
  lessonNo?: number | null
  sessionId?: string | null
}): void {
  if (typeof window === 'undefined') return
  const curriculumId = String(input.curriculumId ?? '').trim()
  if (!curriculumId || !isCurriculumBehaviorSectionKey(input.sectionKey)) return

  const lessonNo =
    typeof input.lessonNo === 'number' && Number.isFinite(input.lessonNo) && input.lessonNo >= 1
      ? Math.floor(input.lessonNo)
      : null

  const dedupeKey = `${curriculumId}:${input.sectionKey}:${lessonNo ?? ''}`
  const now = Date.now()
  const prev = recentSectionAt.get(dedupeKey) ?? 0
  if (now - prev < SECTION_DEDUPE_MS) return
  recentSectionAt.set(dedupeKey, now)
  if (recentSectionAt.size > 120) {
    recentSectionAt.clear()
    recentSectionAt.set(dedupeKey, now)
  }

  const sessionId = input.sessionId?.trim() || readStoredSessionId(curriculumId)
  sendBehaviorPayload({
    type: 'section',
    curriculumId,
    sectionKey: input.sectionKey,
    lessonNo,
    ...(sessionId ? { sessionId } : {}),
  })
}

export function useCurriculumBehaviorSession(input: {
  curriculumId: string | null | undefined
  surface: CurriculumBehaviorSurface
  enabled?: boolean
  onlyTopLevel?: boolean
  lessonNo?: number | null
  initialSection?: CurriculumBehaviorSectionKey | null
}): void {
  const curriculumId = String(input.curriculumId ?? '').trim()
  const enabled = Boolean(input.enabled !== false && curriculumId)
  const onlyTopLevel = Boolean(input.onlyTopLevel)
  const surface = input.surface
  const initialSection = input.initialSection ?? null
  const lessonNoRef = useRef<number | null>(
    typeof input.lessonNo === 'number' && Number.isFinite(input.lessonNo) && input.lessonNo >= 1
      ? Math.floor(input.lessonNo)
      : null,
  )

  useEffect(() => {
    lessonNoRef.current =
      typeof input.lessonNo === 'number' && Number.isFinite(input.lessonNo) && input.lessonNo >= 1
        ? Math.floor(input.lessonNo)
        : null
  }, [input.lessonNo])

  useEffect(() => {
    if (!enabled || !curriculumId || typeof window === 'undefined') return
    if (onlyTopLevel && window.self !== window.top) return

    const sessionId = generateUuidV4()
    writeStoredSessionId(curriculumId, sessionId)

    let lastInteractionAt = Date.now()
    let pendingSeconds = 0
    let ended = false

    const markActive = () => {
      lastInteractionAt = Date.now()
    }

    const flush = (kind: 'heartbeat' | 'end', preferBeacon: boolean) => {
      if (ended) return
      const delta = Math.max(0, Math.min(60, Math.round(pendingSeconds)))
      if (kind === 'heartbeat' && delta <= 0) return
      pendingSeconds = 0
      if (kind === 'end') ended = true
      sendBehaviorPayload(
        {
          type: kind,
          sessionId,
          curriculumId,
          surface,
          deltaSeconds: delta,
          lessonNo: lessonNoRef.current,
        },
        preferBeacon,
      )
    }

    sendBehaviorPayload({
      type: 'start',
      sessionId,
      curriculumId,
      surface,
      lessonNo: lessonNoRef.current,
      initialSection,
    })

    const tickTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastInteractionAt > IDLE_TIMEOUT_MS) return
      pendingSeconds += 1
    }, TICK_INTERVAL_MS)

    const heartbeatTimer = window.setInterval(() => {
      flush('heartbeat', false)
    }, HEARTBEAT_INTERVAL_MS)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flush('heartbeat', true)
      } else {
        markActive()
      }
    }

    const onPageHide = () => {
      flush('end', true)
    }

    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'mousemove',
      'wheel',
      'touchstart',
      'scroll',
    ]
    for (const evt of activityEvents) {
      window.addEventListener(evt, markActive, { passive: true })
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('beforeunload', onPageHide)

    return () => {
      window.clearInterval(tickTimer)
      window.clearInterval(heartbeatTimer)
      for (const evt of activityEvents) {
        window.removeEventListener(evt, markActive)
      }
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('beforeunload', onPageHide)
      flush('end', true)
      if (readStoredSessionId(curriculumId) === sessionId) {
        writeStoredSessionId(curriculumId, null)
      }
    }
  }, [enabled, onlyTopLevel, curriculumId, surface, initialSection])
}
