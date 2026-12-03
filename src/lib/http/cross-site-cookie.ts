/**
 * Chat shop mở trong iframe khác origin (188.com.vn → nanoai.vn).
 * SameSite=Lax không được trình duyệt gửi trong iframe đó, nên mỗi lần gửi tin thành một hội thoại mới
 * và widget vẫn thấy khung trống. HTTPS dùng SameSite=None + Partitioned (CHIPS) để cookie chỉ đi với đúng trang nhúng.
 */
export function embeddableCookieFlags(secure: boolean): {
  secure: boolean
  sameSite: 'none' | 'lax'
  partitioned?: true
} {
  if (!secure) return { secure: false, sameSite: 'lax' }
  return { secure: true, sameSite: 'none', partitioned: true }
}

export function requestIsHttps(request: { nextUrl: { protocol: string }; headers: { get(name: string): string | null } }): boolean {
  if (request.nextUrl.protocol === 'https:') return true
  const forwarded = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  return forwarded === 'https'
}
