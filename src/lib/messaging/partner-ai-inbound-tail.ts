/**
 * Khách nhắn liền mấy tin: AI đọc hết. Giờ của tin cuối đọc ra bị cắt phần micro giây nên câu truy vấn
 * «tới hết tin cuối» bỏ sót chính tin đó, AI chỉ thấy các câu trước.
 */
export function withTriggerInTail<T extends { id: string }>(tail: T[] | null, trigger: T): T[] | null {
  return tail?.length && !tail.some((row) => row.id === trigger.id) ? [...tail, trigger] : tail
}
