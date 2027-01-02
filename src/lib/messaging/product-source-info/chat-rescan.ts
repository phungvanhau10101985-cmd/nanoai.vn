import { asksProductAttribute } from './source-info'

export type ChatSourceRescan = {
  inventoryId: string
  url: string
  /** Khối thông tin nguồn đang có trong prompt, rỗng khi sản phẩm chưa có. */
  currentBlock: string
}

/** Đặt `PARTNER_AI_SOURCE_RESCAN=0` để tắt việc chat tự mở trang nguồn. */
export function chatSourceRescanEnabled(): boolean {
  return process.env.PARTNER_AI_SOURCE_RESCAN?.trim() !== '0'
}

/** Chỉ gắn khi sản phẩm còn quét lại được. AI tự báo thiếu gì, chắc hơn là dò chữ trong câu trả lời. */
export const SOURCE_RESCAN_PROMPT_NOTE = `
Nếu khách hỏi một đặc điểm của chính sản phẩm (chất liệu, số đo, cân nặng sản phẩm, ngăn túi, phụ kiện, công dụng, cách dùng…) mà dữ liệu ở trên không ghi, thêm vào JSON trường "missing_info" với vài chữ nêu điều còn thiếu, message vẫn viết như bình thường. Không thêm trường này khi dữ liệu đã có, hoặc khi khách hỏi giá, khuyến mãi, còn hàng, size nên mặc, giao hàng, cọc, đổi trả, nơi sản xuất.`

const MISSING_INFO_FIELD_RE = /"missing_info"\s*:\s*"((?:\\.|[^"\\])*)"/iu
const NOTHING_MISSING_RE = /^(?:|không|khong|no|none|null|n\/a|-+)$/iu
const SAYS_MISSING_RE =
  /(?:chưa|không)\s+(?:\p{L}+\s+){0,3}(?:ghi|rõ|có\s+(?:thông tin|dữ liệu|số đo|số liệu)|nắm được|cập nhật)(?!\p{L})/iu

/** Câu trả lời của AI có báo thiếu đúng đặc điểm khách đang hỏi không. */
export function replyMissesProductInfo(llmText: string, customerText: string): boolean {
  const flagged = MISSING_INFO_FIELD_RE.exec(llmText)?.[1]?.trim()
  if (flagged !== undefined && !NOTHING_MISSING_RE.test(flagged)) return true
  return asksProductAttribute(customerText) && SAYS_MISSING_RE.test(llmText)
}

const LATEST_MESSAGE_MARK = '\n\nTin nhắn mới nhất của khách:\n'

/** Thay khối thông tin nguồn trong prompt bằng bản vừa quét, để AI trả lời lại câu khách đang chờ. */
export function promptWithRescannedInfo(user: string, rescan: ChatSourceRescan, block: string): string {
  const base = user.replace(SOURCE_RESCAN_PROMPT_NOTE, () => '')
  if (rescan.currentBlock && base.includes(rescan.currentBlock)) {
    return base.replace(rescan.currentBlock, () => block)
  }
  const at = base.lastIndexOf(LATEST_MESSAGE_MARK)
  return at < 0 ? `${base}${block}` : `${base.slice(0, at)}${block}${base.slice(at)}`
}
