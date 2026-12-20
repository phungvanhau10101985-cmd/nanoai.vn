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

export type KnownFitGuardInput = {
  heightCm?: number | null
  weightKg?: number | null
  usualApparelSize?: string | null
  shoeSizeEu?: string | null
}

const FIT_ASK_VERB_SOURCE =
  '(?:cho\\s+(?:em|shop)\\s*(?:bi[eế]t|xin|th[eê]m)?|đ[eể]\\s*l[aạ]i|nh[aắ]n\\s*(?:gi[uú]p\\s*)?(?:em|shop)|g[uử]i\\s*(?:gi[uú]p\\s*)?(?:em|shop)|cung\\s*c[aấ]p|b[aá]o\\s*(?:gi[uú]p\\s*)?(?:em|shop))'
const FIT_ASK_PRONOUN_SOURCE = '(?:anh\\/ch[iị]|anh|ch[iị]|b[aạ]n|m[iì]nh)'
const FIT_HEIGHT_TERM_RE = /(?:chi[eề]u\s*cao|cao\s*bao\s*nhi[eê]u)/iu
const FIT_WEIGHT_TERM_RE = /(?:c[aâ]n\s*n[aặ]ng|n[aặ]ng\s*bao\s*nhi[eê]u)/iu
const FIT_ASK_CUE_RE = new RegExp(
  `${FIT_ASK_VERB_SOURCE}|cao\\s*bao\\s*nhi[eê]u|n[aặ]ng\\s*bao\\s*nhi[eê]u`,
  'iu'
)
const FIT_TRAILING_HW_ASK_RE = new RegExp(
  `(?:\\s*[—–-]\\s*|\\s*[,;]\\s*(?:n[eê]n\\s+|v[aậ]y\\s+)?)(?:${FIT_ASK_PRONOUN_SOURCE}\\s+)?(?:${FIT_ASK_VERB_SOURCE}|(?:${FIT_ASK_PRONOUN_SOURCE}\\s+)?(?:cao|n[aặ]ng)\\s*bao\\s*nhi[eê]u)[^.!?\\n]*(?:chi[eề]u\\s*cao|c[aâ]n\\s*n[aặ]ng|cao\\s*bao\\s*nhi[eê]u|n[aặ]ng\\s*bao\\s*nhi[eê]u)[^.!?\\n]*[.!?]?$`,
  'iu'
)
const USUAL_SIZE_ASK_CORE_RE =
  /(?:(?:hay|th(?:ường|uong))\s*m[aặ]c|m[aặ]c)\s*(?:size|sz|c[ơỡ])\s*(?:g[iì]|n[aà]o|bao\s*nhi[eê]u)/iu
const USUAL_SIZE_TRAILING_ASK_RE = new RegExp(
  `(?:\\s*[—–-]\\s*|\\s*[,;]\\s*(?:v[aà]\\s+|n[eê]n\\s+)?)(?:${FIT_ASK_PRONOUN_SOURCE}\\s+)?(?:(?:hay|th(?:ường|uong))\\s*m[aặ]c|m[aặ]c)\\s*(?:size|sz|c[ơỡ])\\s*(?:g[iì]|n[aà]o|bao\\s*nhi[eê]u)[^.!?\\n]*[.!?]?$`,
  'iu'
)
const SHOE_SIZE_DIRECT_ASK_RE =
  /(?:(?:th(?:ường|uong)|hay)?\s*đi\s*(?:size|sz|c[ơỡ])(?:\s*(?:gi[aà]y|d[eé]p))?\s*(?:bao\s*nhi[eê]u|n[aà]o|g[iì])|(?:cho\s+(?:em|shop)\s*(?:bi[eế]t|xin)|nh[aắ]n\s*(?:em|shop))[^.!?\n]*(?:size|sz|c[ơỡ])\s*(?:gi[aà]y|d[eé]p|ch[aâ]n))/iu
const SHOE_SIZE_TRAILING_ASK_RE = new RegExp(
  `(?:\\s*[—–-]\\s*|\\s*[,;]\\s*(?:n[eê]n\\s+)?)(?:${FIT_ASK_PRONOUN_SOURCE}\\s+)?(?:(?:th(?:ường|uong)|hay)?\\s*đi\\s*(?:size|sz|c[ơỡ])(?:\\s*(?:gi[aà]y|d[eé]p))?\\s*(?:bao\\s*nhi[eê]u|n[aà]o|g[iì])|${FIT_ASK_VERB_SOURCE}[^.!?\\n]*(?:size|sz|c[ơỡ])\\s*(?:gi[aà]y|d[eé]p|ch[aâ]n))[^.!?\\n]*[.!?]?$`,
  'iu'
)

function isHeightOnlySizeList(sizes: string[] | null | undefined): boolean {
  if (!Array.isArray(sizes) || sizes.length < 2) return false
  return sizes.every((raw) => {
    const t = String(raw ?? '').trim()
    if (!/^\d{3}$/.test(t)) return false
    const n = Number(t)
    return n >= 140 && n <= 230
  })
}

function splitLineSentencesPreserveDots(line: string): string[] {
  const out: string[] = []
  let start = 0
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch !== '.' && ch !== '!' && ch !== '?') continue
    if (ch === '.') {
      const prev = i > 0 ? line[i - 1] : ''
      const next = i + 1 < line.length ? line[i + 1] : ''
      if (/\d/.test(prev) && /\d/.test(next)) continue
      if (/[\p{L}\p{N}]/u.test(next)) continue
    }
    let end = i + 1
    while (end < line.length && (line[end] === '.' || line[end] === '!' || line[end] === '?')) {
      end++
    }
    if (end < line.length && !/\s/.test(line[end])) continue
    const piece = line.slice(start, end).trim()
    if (piece) out.push(piece)
    while (end < line.length && /\s/.test(line[end])) end++
    start = end
    i = end - 1
  }
  const tail = line.slice(start).trim()
  if (tail) out.push(tail)
  return out
}

function sentenceAsksAlreadyKnownHW(
  sentence: string,
  hasHeight: boolean,
  hasWeight: boolean,
  isHeightOnlyProduct: boolean
): boolean {
  if (!FIT_ASK_CUE_RE.test(sentence)) return false
  const mentionsHeight = FIT_HEIGHT_TERM_RE.test(sentence)
  const mentionsWeight = FIT_WEIGHT_TERM_RE.test(sentence)
  if (!mentionsHeight && !mentionsWeight) return false
  if (hasHeight && (hasWeight || isHeightOnlyProduct)) return true
  if (mentionsHeight && !mentionsWeight && hasHeight) return true
  if (mentionsWeight && !mentionsHeight && hasWeight) return true
  return false
}

/**
 * Gỡ câu hỏi xin lại chiều cao / cân nặng / size khách hay mặc / size giày
 * khi khách ĐÃ cung cấp thông tin đó trong hội thoại.
 * Không chạm tới câu khẳng định/tư vấn và không bao giờ trả về chuỗi rỗng.
 */
export function stripAlreadyKnownFitQuestions(
  message: string,
  row: FashionFitQuestionRow | null | undefined,
  known: KnownFitGuardInput | null | undefined,
  options?: { sizes?: string[] | null }
): string {
  const raw = String(message ?? '').trim()
  if (!raw || !known) return message
  if (inventoryRowLooksLikeBagAccessory(row)) return message

  const isShoes = inventoryRowLooksLikeShoes(row)
  const hasHeight = known.heightCm != null
  const hasWeight = known.weightKg != null
  const hasUsualApparel = Boolean(known.usualApparelSize && known.usualApparelSize.trim())
  const hasShoeSize = Boolean(known.shoeSizeEu && known.shoeSizeEu.trim())
  if (isShoes && !hasShoeSize) return message
  if (!isShoes && !hasHeight && !hasWeight && !hasUsualApparel) return message

  const isHeightOnlyProduct = !isShoes && isHeightOnlySizeList(options?.sizes)
  let changed = false

  const nextLines = raw.split('\n').map((line) => {
    if (!line.trim()) return ''
    const sentences = splitLineSentencesPreserveDots(line)
    const kept: string[] = []
    for (let sentence of sentences) {
      if (isShoes) {
        if (hasShoeSize) {
          const trimmedTrailing = sentence.replace(SHOE_SIZE_TRAILING_ASK_RE, '').trim()
          if (trimmedTrailing && trimmedTrailing !== sentence && trimmedTrailing.length >= 6) {
            sentence = /[.!?]$/.test(trimmedTrailing) ? trimmedTrailing : `${trimmedTrailing}.`
            changed = true
            kept.push(sentence)
            continue
          }
          if (SHOE_SIZE_DIRECT_ASK_RE.test(sentence)) {
            changed = true
            continue
          }
        }
        kept.push(sentence)
        continue
      }

      if (hasHeight || hasWeight) {
        const trailingMatch = sentence.match(FIT_TRAILING_HW_ASK_RE)
        if (
          trailingMatch &&
          sentenceAsksAlreadyKnownHW(trailingMatch[0], hasHeight, hasWeight, isHeightOnlyProduct)
        ) {
          const trimmedTrailing = sentence.slice(0, trailingMatch.index).trim().replace(/[,;—–-]+\s*$/, '')
          if (trimmedTrailing.length >= 6) {
            sentence = /[.!?]$/.test(trimmedTrailing) ? trimmedTrailing : `${trimmedTrailing}.`
            changed = true
          }
        }
        if (sentenceAsksAlreadyKnownHW(sentence, hasHeight, hasWeight, isHeightOnlyProduct)) {
          changed = true
          continue
        }
      }

      if (hasUsualApparel) {
        const trimmedUsual = sentence.replace(USUAL_SIZE_TRAILING_ASK_RE, '').trim().replace(/[,;—–-]+\s*$/, '')
        if (trimmedUsual && trimmedUsual !== sentence && trimmedUsual.length >= 6) {
          sentence = /[.!?]$/.test(trimmedUsual) ? trimmedUsual : `${trimmedUsual}.`
          changed = true
          kept.push(sentence)
          continue
        }
        if (USUAL_SIZE_ASK_CORE_RE.test(sentence)) {
          changed = true
          continue
        }
      }

      kept.push(sentence)
    }
    return kept.join(' ').trim()
  })

  if (!changed) return message
  const result = nextLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return result.length >= 2 ? result : message
}
