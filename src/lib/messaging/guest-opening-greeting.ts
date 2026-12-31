/** Lời chào khi khách mở khung chat còn trống. Chỉ hiện trên màn hình, không lưu thành tin nhắn. */
export function guestOpeningGreeting(sku: string | null | undefined): string {
  const code = String(sku ?? '').trim()
  return /^[\p{L}\d][\p{L}\d/_-]{1,31}$/u.test(code)
    ? `Dạ shop chào anh/chị ạ. Anh/chị đang xem mẫu ${code}, cần hỏi size, giá hay chất liệu cứ nhắn em nhé.`
    : 'Dạ shop chào anh/chị ạ. Anh/chị cần tìm mẫu nào cứ nhắn em, hoặc gửi ảnh cũng được ạ.'
}

const CLOCK_SLACK_MS = 60_000

/** Đăng nhập xong mà hiện ra các tin cũ thì không chèn lời chào lên trên. */
export function showsOpeningGreeting(openedAt: number, messages: Array<{ created_at: string }>): boolean {
  return messages.every((m) => !(Date.parse(m.created_at) < openedAt - CLOCK_SLACK_MS))
}
