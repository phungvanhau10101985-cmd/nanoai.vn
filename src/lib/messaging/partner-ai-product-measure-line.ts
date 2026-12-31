/**
 * AI chỉ đọc 900 ký tự đầu của mô tả và 700 ký tự đầu của ghi chú. Dòng kích thước thường nằm sau đó,
 * nên AI báo «chưa ghi số đo» dù mẫu có ghi. File này lấy riêng phần số đo bị cắt để đưa cho AI.
 */

export type ProductMeasureSource = {
  consult_note?: string | null
  product_info_json?: unknown
}

const MEASURE_RE = /\d\s*(?:cm|mm|m|inch|lít)(?![\p{L}\d])|\d\s*[x×*]\s*\d/iu
const LENGTH_IN_WORDS_RE = /chiều (?:dài|cao|rộng)[^:]{0,20}:\s*\p{L}/iu
/** Túi đựng được gì: đi kèm số đo để AI khỏi tự đoán «điện thoại không vừa». */
const HOLDS_RE = /(?<!\p{L})đựng(?!\p{L})/iu
/** Kích thước hộp, gói hàng không phải của sản phẩm. */
const PACKING_RE = /(?:đóng gói|bao gói|bao bì)|^[-•\s]*(?:(?:kích thước|kích cỡ|thể tích|khối lượng|quy cách)\s+)?(?:gói|hộp|thùng|kiện)(?!\p{L})|(?:chiều )?dài hộp/iu
const WATERPROOF_RE = /chống (?:thấm|nước)/iu
/** Đổi chiều dài bàn chân ra size đã có một bảng riêng (fashion-size-foot-length). */
const FOOT_RE = /(?:dài|cỡ)\s+(?:bàn\s+)?chân(?!\s*(?:váy|quần))|(?<!\p{L})chân dài/iu
/** Dòng tự ghi là đoán thì không đưa cho AI đọc như số thật. */
const GUESSED_RE = /ước lượng|ước tính|ước đoán|(?:không|chưa) có số đo/iu
const TOLERANCE_RE = /sai số/iu
const HEEL_RE = /gót|đế/iu
const MAX_CHARS = 420

const HEEL_CM_RE = /gót[^;]*?\d\s*cm/iu
const FRONT_SOLE_RE =
  /\s*(?:[,;+]|(?:và|kèm|cộng)(?!\p{L}))\s*((?:(?:chiều cao|độ dày|phần)\s+)?(?:đế\s+(?:dày\s+)?(?:phía\s+)?(?:trước|platform|nền tảng)|platform)(?:[^,;()+]|,(?=\d))*?\d\s*cm)/iu
const FRONT_SOLE_CM_RE = /(?:đế (?:phía )?trước|platform)[^;,]{0,30}?\d\s*cm/iu

/** Cao gót đo từ gót xuống đất, đã gồm đế trước. Ghi rời hai số thì AI cộng lại thành sai chiều cao. */
function markFrontSoleInsideHeel(text: string): string {
  const heel = text.match(HEEL_CM_RE)
  // Dòng đã ghi sẵn tổng chiều cao thì để nguyên.
  if (!heel || /(?<!\p{L})tổng(?!\p{L})/iu.test(text)) return text
  const end = (heel.index ?? 0) + heel[0].length
  const marked = text.slice(0, end) + text.slice(end).replace(FRONT_SOLE_RE, ' (cao gót này đã tính cả $1)')
  if (marked !== text || !FRONT_SOLE_CM_RE.test(text)) return marked
  return `${text} (cao gót đã tính cả đế trước)`
}

/** Cân nặng người mặc theo size đã có bảng riêng (fashion-size-weight-chart), số ở đây có khi là 斤. */
function mentionsWearerWeight(clause: string): boolean {
  if (/cân nặng/iu.test(clause)) return true
  return [...clause.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:kg|ký|斤|jin)(?!\p{L})/giu)].some((m) => Number(m[1].replace(',', '.')) >= 20)
}

function jsonStringField(raw: string, key: string): string {
  const m = raw.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)`))
  if (!m) return ''
  return m[1].replace(/\\[nr]/g, '\n').replace(/\\"/g, '"').replace(/\\\//g, '/').replace(/\\+$/, '')
}

function specificationField(row: ProductMeasureSource, key: string): string {
  const info = row.product_info_json
  const specs = info && typeof info === 'object' ? (info as { specifications?: unknown }).specifications : null
  const value = specs && typeof specs === 'object' ? (specs as Record<string, unknown>)[key] : null
  if (typeof value === 'string' && value.trim()) return value.trim()
  return jsonStringField(String(row.consult_note ?? ''), key).trim()
}

/** Số đo của sản phẩm mà phần AI đọc được (`visibleText`) không có. Không thiếu gì thì trả về chuỗi rỗng. */
export function hiddenProductMeasureText(row: ProductMeasureSource, visibleText: string): string {
  const clauses = specificationField(row, 'thong_so_kich_thuoc_vi')
    .split(/\n|;|\.\s+(?=\p{Lu})/u)
    .map((s) => s.replace(/^[-•\s]+/, '').replace(/[\s.,]+$/, ''))
    .filter(
      (s) =>
        (MEASURE_RE.test(s) || LENGTH_IN_WORDS_RE.test(s) || HOLDS_RE.test(s)) &&
        !PACKING_RE.test(s) &&
        !WATERPROOF_RE.test(s) &&
        !FOOT_RE.test(s) &&
        !GUESSED_RE.test(s) &&
        !mentionsWearerWeight(s)
    )
  const heel = specificationField(row, 'heel_height')
  if (/\d/.test(heel) && !clauses.some((s) => HEEL_RE.test(s) && MEASURE_RE.test(s))) {
    clauses.push(HEEL_RE.test(heel) ? heel : `Cao gót/đế: ${heel}`)
  }
  const hidden = clauses.filter((s) => !visibleText.includes(s) && !(s.startsWith('Cao gót/đế: ') && visibleText.includes(heel)))
  if (!hidden.some((s) => !TOLERANCE_RE.test(s) && (MEASURE_RE.test(s) || LENGTH_IN_WORDS_RE.test(s) || s === heel || s.startsWith('Cao gót/đế: ')))) return ''
  let out = ''
  for (const s of hidden) {
    const next = out ? `${out}; ${s}` : s
    if (next.length > MAX_CHARS) break
    out = next
  }
  return markFrontSoleInsideHeel(out)
}
