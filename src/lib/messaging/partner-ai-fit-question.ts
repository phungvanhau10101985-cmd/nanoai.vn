/**
 * Câu hỏi fit cuối tin tư vấn: quần áo hỏi chiều cao/cân nặng;
 * giày/dép hỏi size đang đi — không dùng chiều cao/cân nặng để chốt size giày.
 */

export type FashionFitQuestionRow = {
  name?: string | null
  category_l1?: string | null
  category_l2?: string | null
  category_l3?: string | null
  style?: string | null
  description?: string | null
  stock_note?: string | null
  consult_note?: string | null
  material_note?: string | null
}

const SHOE_RE =
  /(?:^|[^\p{L}\p{N}])(?:giày|giay|dép|dep|sandal|boots?|sneaker|loafer|guốc|guoc)(?=$|[^\p{L}\p{N}])/iu
const APPAREL_NAME_RE =
  /(?:^|[^\p{L}\p{N}])(?:áo|ao|quần|quan|váy|vay|đầm|dam|blazer|vest|khoác|khoac)(?=$|[^\p{L}\p{N}])/iu
const BAG_ACCESSORY_RE =
  /(?:^|[^\p{L}\p{N}])(?:túi|tui|ba\s*lô|ba\s*lo|balo|backpack|handbag|shoulder\s*bag|crossbody|wallet|ví|vi\s+(?:da|nam|nữ|nu|cầm\s*tay|cam\s*tay|ngắn|ngan|dài|dai|gấp|gap|đựng|dung)|purse|clutch|tote|vali|cặp\s*táp|cap\s*tap)(?=$|[^\p{L}\p{N}])/iu
const HEIGHT_WEIGHT_SENTENCE_RE =
  /[^.!?\n]*chi[eề]u\s*cao(?:\s*\([^)]{0,16}\))?\s*(?:và|va|,)\s*c[aâ]n\s*n[aặ]ng(?:\s*\([^)]{0,16}\))?[^.!?\n]*[.!?]?/giu
const SHOE_SIZE_ASK_RE =
  /(?:size\s*gi[aà]y|th(?:ường|uong)\s*đi\s*size|đi\s*size(?:\s*gi[aà]y)?\s*bao\s*nhi[eê]u|c[ơỡ]\s*gi[aà]y)/iu
const SHOE_SIZE_SENTENCE_RE =
  /[^.!?\n]*(?:size\s*gi[aà]y|th(?:ường|uong)\s*đi\s*size|đi\s*size(?:\s*gi[aà]y)?\s*bao\s*nhi[eê]u|c[ơỡ]\s*gi[aà]y)[^.!?\n]*[.!?]?/giu
const BAG_FIT_FALLBACK_QUESTION =
  'Mình thường dùng mẫu này cho nhu cầu nào để em tư vấn kích thước phù hợp hơn ạ?'

export function inventoryRowLooksLikeShoes(row: FashionFitQuestionRow | null | undefined): boolean {
  if (!row) return false
  const name = String(row.name ?? '')
  const categories = [row.category_l1, row.category_l2, row.category_l3, row.style]
    .map((s) => String(s ?? ''))
    .join(' ')
  const nameIsShoe = SHOE_RE.test(name)
  const nameIsApparel = APPAREL_NAME_RE.test(name)
  if (nameIsApparel) return false
  if (nameIsShoe) return true
  return SHOE_RE.test(categories)
}

/**
 * Túi / ví / ba lô / vali — dùng biên từ Unicode; không nhận nhầm giày/dép hay quần áo
 * (vd. mô tả giày có chữ «vì / viền / túi chống bụi» hoặc «áo khoác có túi»).
 */
export function inventoryRowLooksLikeBagAccessory(
  row: FashionFitQuestionRow | null | undefined
): boolean {
  if (!row) return false
  if (inventoryRowLooksLikeShoes(row)) return false
  const name = String(row.name ?? '').trim()
  if (name && APPAREL_NAME_RE.test(name)) return false
  if (name && BAG_ACCESSORY_RE.test(name)) return true
  const categories = [row.category_l1, row.category_l2, row.category_l3, row.style]
    .map((s) => String(s ?? '').trim())
    .filter(Boolean)
    .join(' ')
  if (categories && BAG_ACCESSORY_RE.test(categories)) return true
  if (name || categories) return false
  const fallback = [row.description, row.consult_note, row.stock_note, row.material_note]
    .map((s) => String(s ?? '').trim())
    .filter(Boolean)
    .join(' ')
  if (!fallback || SHOE_RE.test(fallback) || APPAREL_NAME_RE.test(fallback)) return false
  return BAG_ACCESSORY_RE.test(fallback)
}

/** Túi/ví/ba lô: gỡ câu hỏi size giày (cả câu hoàn chỉnh, không cắt lửng giữa câu). */
export function sanitizeFashionFitQuestionForBag(
  message: string,
  row: FashionFitQuestionRow | null | undefined
): string {
  const raw = String(message ?? '').trim()
  if (!raw || !row) return message
  if (!inventoryRowLooksLikeBagAccessory(row)) return message
  if (!SHOE_SIZE_ASK_RE.test(raw)) return message

  SHOE_SIZE_SENTENCE_RE.lastIndex = 0
  const replaced = raw
    .replace(SHOE_SIZE_SENTENCE_RE, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
  const normalized = replaced.trim().replace(/[,\s]+$/, '')
  if (!normalized) return BAG_FIT_FALLBACK_QUESTION
  if (/[.!?]$/.test(normalized)) return normalized
  return `${normalized}. ${BAG_FIT_FALLBACK_QUESTION}`
}

function shoeSizeFitQuestion(sentence: string): string {
  const match = sentence.match(/(?:^|[^\p{L}])(anh|chị|bạn|mình)(?=[^\p{L}]|$)/iu)
  const word = match?.[1] ?? 'Anh'
  const who = word.charAt(0).toLocaleUpperCase('vi-VN') + word.slice(1)
  return `${who} thường đi size bao nhiêu để em tư vấn tiếp nhé?`
}

/** Giày/dép: đổi câu hỏi chiều cao–cân nặng thành hỏi size đang đi. */
export function rewriteShoeHeightWeightFitQuestion(
  message: string,
  row: FashionFitQuestionRow | null | undefined
): string {
  const raw = String(message ?? '').trim()
  if (!raw || !inventoryRowLooksLikeShoes(row)) return message
  if (!HEIGHT_WEIGHT_SENTENCE_RE.test(raw)) return message
  HEIGHT_WEIGHT_SENTENCE_RE.lastIndex = 0
  let replaced = false
  const next = raw.replace(HEIGHT_WEIGHT_SENTENCE_RE, (sentence) => {
    if (replaced) return ' '
    replaced = true
    return ` ${shoeSizeFitQuestion(sentence)} `
  })
  return next
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.!?])/g, '$1')
    .trim()
}
