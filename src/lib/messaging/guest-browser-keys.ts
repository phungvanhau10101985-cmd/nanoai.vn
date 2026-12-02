/**
 * Tên cookie, header và localStorage của khách.
 * File này không ký và không đọc secret — an toàn trong bundle trình duyệt.
 */

export const MESSAGING_GUEST_ACCOUNT_COOKIE = 'app_guest_account_id'
export const MESSAGING_GUEST_ACCOUNT_COOKIE_LEGACY = 'nanoai_guest_account_id'
/** Không HttpOnly — đồng bộ ref khi localStorage bị WebKit xóa (iOS). */
export const MESSAGING_GUEST_ACCOUNT_SYNC_COOKIE = 'app_guest_account_sync'
export const MESSAGING_GUEST_ACCOUNT_HEADER = 'x-guest-account-id'
export const MESSAGING_GUEST_ACCOUNT_STORAGE_KEY = 'app_guest_account_id'
export const MESSAGING_GUEST_ACCOUNT_STORAGE_KEY_LEGACY = 'nanoai_guest_account_id'

export const MESSAGING_GUEST_SESSION_COOKIE = 'app_guest_session_id'
export const MESSAGING_GUEST_SESSION_COOKIE_LEGACY = 'nanoai_guest_session_id'
/** Cookie JS đọc được để giữ id trên iOS. Không dùng làm bằng chứng đăng nhập. */
export const MESSAGING_GUEST_SESSION_SYNC_COOKIE = 'app_guest_session_sync'
export const MESSAGING_GUEST_SESSION_HEADER = 'x-guest-session-id'
export const MESSAGING_GUEST_SESSION_STORAGE_KEY = 'app_guest_session_id'
export const MESSAGING_GUEST_SESSION_STORAGE_KEY_LEGACY = 'nanoai_guest_session_id'
