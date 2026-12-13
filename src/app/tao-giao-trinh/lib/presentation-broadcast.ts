/**
 * Đồng bộ trình chiếu GV ↔ HS qua BroadcastChannel.
 * Tên kênh cố định cho mọi tab → hai cửa sổ HS / hai tab GV cùng lúc bị “nhảy loạn”.
 * Mỗi tab GV có một `syncId` (query `?sync=` trên URL HS); kênh = `PREFIX + syncId`.
 */
export const PRESENTATION_SYNC_QUERY_KEY = 'sync' as const

/** Kênh legacy (không có ?sync=) — chỉ để tương thích bookmark cũ; nên tránh mở nhiều HS cùng lúc. */
export const LEGACY_PRESENTATION_BROADCAST_CHANNEL = 'tao-giao-trinh-sync' as const

const SCOPED_PREFIX = `${LEGACY_PRESENTATION_BROADCAST_CHANNEL}:` as const

export function getPresentationBroadcastChannelName(syncId: string | null | undefined): string {
  const s = typeof syncId === 'string' ? syncId.trim() : ''
  if (s.length > 0) return `${SCOPED_PREFIX}${s}`
  return LEGACY_PRESENTATION_BROADCAST_CHANNEL
}

/** Tạo id ổn định cho một tab (client-only). */
export function createPresentationSyncId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `p${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

/**
 * Ổn định `syncId` theo từng tab browser.
 * - Cùng tab: reload/remount vẫn giữ nguyên id => cửa sổ HS không bị rớt kênh.
 * - Khác tab: sessionStorage tách biệt => mỗi tab vẫn có id riêng.
 */
export function getOrCreatePresentationSyncId(scope = 'default'): string {
  if (typeof window === 'undefined') return createPresentationSyncId()
  const safeScope = String(scope || 'default').trim() || 'default'
  const key = `tao-giao-trinh:sync-id:${safeScope}`
  try {
    const existing = window.sessionStorage.getItem(key)?.trim()
    if (existing) return existing
    const next = createPresentationSyncId()
    window.sessionStorage.setItem(key, next)
    return next
  } catch {
    return createPresentationSyncId()
  }
}

const SYNC_SNAPSHOT_PREFIX = 'tao-giao-trinh:sync-snap:'
const SYNC_SNAPSHOT_MAX_BYTES = 900_000
const SYNC_SNAPSHOT_TTL_MS = 2 * 60 * 60 * 1000

/**
 * Lưu nhanh bản chụp payload đồng bộ mới nhất theo `syncId` trong localStorage (cùng trình duyệt)
 * để cửa sổ học sinh mở/reload lên là hiển thị slide ngay lập tức (<16ms), không bị kẹt màn chờ.
 */
export function savePresentationSyncSnapshot(
  syncId: string | null | undefined,
  payload: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return
  const safeId = typeof syncId === 'string' ? syncId.trim() : ''
  if (!safeId) return
  try {
    const raw = JSON.stringify({ savedAt: Date.now(), payload })
    if (raw.length > SYNC_SNAPSHOT_MAX_BYTES) return
    const key = `${SYNC_SNAPSHOT_PREFIX}${safeId}`
    window.localStorage.setItem(key, raw)
    // Dọn snapshot cũ quá hạn để không đầy localStorage
    const now = Date.now()
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const k = window.localStorage.key(i)
      if (!k || !k.startsWith(SYNC_SNAPSHOT_PREFIX) || k === key) continue
      try {
        const parsed = JSON.parse(window.localStorage.getItem(k) || '') as { savedAt?: number }
        if (!parsed?.savedAt || now - parsed.savedAt > SYNC_SNAPSHOT_TTL_MS) {
          window.localStorage.removeItem(k)
        }
      } catch {
        window.localStorage.removeItem(k)
      }
    }
  } catch {
    /* bỏ qua khi trình duyệt chặn storage hoặc hết quota */
  }
}

/** Đọc bản chụp đồng bộ gần nhất cho cửa sổ học sinh (nếu còn hạn). */
export function readPresentationSyncSnapshot<T = Record<string, unknown>>(
  syncId: string | null | undefined,
  maxAgeMs = SYNC_SNAPSHOT_TTL_MS
): T | null {
  if (typeof window === 'undefined') return null
  const safeId = typeof syncId === 'string' ? syncId.trim() : ''
  if (!safeId) return null
  try {
    const raw = window.localStorage.getItem(`${SYNC_SNAPSHOT_PREFIX}${safeId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { savedAt?: number; payload?: T }
    if (!parsed?.payload || typeof parsed.payload !== 'object') return null
    if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > maxAgeMs) {
      window.localStorage.removeItem(`${SYNC_SNAPSHOT_PREFIX}${safeId}`)
      return null
    }
    return parsed.payload
  } catch {
    return null
  }
}
