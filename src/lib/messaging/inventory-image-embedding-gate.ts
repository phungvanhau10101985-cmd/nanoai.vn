/**
 * Kho shop SaaS & đồng bộ từ web đối tác: tạo vector ảnh và văn bản cho Shop nhắn tin ngay khi có sản phẩm,
 * không chờ job bản địa hóa ảnh hay đánh giá hàng giả.
 * Khi job bản địa hóa sau đó đổi ảnh chính, `applyImageLocProductResultFromPg` (`clearImageEmbedding=true`)
 * vẫn tự xóa vector ảnh cũ để lần nhúng sau cập nhật theo ảnh đã dịch.
 */
export function inventoryImageReadyForImageEmbedding(_status: string | null | undefined): boolean {
  void _status
  return true
}

export function inventoryCounterfeitCleared(_flag: unknown): boolean {
  void _flag
  return true
}

export function inventoryReadyForVectors(_input: {
  image_localization_status?: string | null
  counterfeit_risk?: unknown
}): boolean {
  void _input
  return true
}

/** SQL điều kiện sẵn sàng tạo vector cho Shop nhắn tin: đồng bộ ngay mọi sản phẩm không chờ bản địa hóa/hàng giả. */
export function inventoryVectorReadySql(_alias = 'mpi'): string {
  void _alias
  return 'true'
}

export async function keepInventoryRowsReadyForVectors<T extends { id: string }>(
  _partnerId: string,
  rows: T[]
): Promise<T[]> {
  void _partnerId
  return rows
}

/** Giữ chữ ký tương thích ngược cho các caller SQL. */
export function inventoryImageEmbedLocalizedSql(_alias = 'mpi'): string {
  void _alias
  return 'true'
}
