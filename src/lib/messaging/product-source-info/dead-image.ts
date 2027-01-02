/** Ảnh không còn trên máy chủ nguồn, hoặc link không phải ảnh: thử lại cũng vậy. Lỗi mạng, quá giờ thì không tính. */
export function isDeadImageError(message: string): boolean {
  return /HTTP (?:400|404|410)\b|Không phải ảnh|không chứa ảnh|vượt giới hạn/i.test(message)
}
