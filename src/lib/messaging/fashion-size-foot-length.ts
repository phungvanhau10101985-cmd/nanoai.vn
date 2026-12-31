import {
  SIZE_GUIDE_SHOE_FEMALE_ROWS,
  SIZE_GUIDE_SHOE_KID_ROWS,
  SIZE_GUIDE_SHOE_MALE_ROWS,
} from '@/lib/partner-website/shop/partner-site-size-guide'

/**
 * Khách cho chiều dài bàn chân: đổi ra size giày theo đúng bảng chọn size trên web.
 * Bảng nam và nữ trùng nhau ở mọi size chung nên gộp thành một bảng 34–47.
 */
export type FootSizePick = {
  cm: number
  /** Size nên lấy: theo bảng (đã cộng 1 nếu chân bè), hoặc size khách hay đi. Null khi chân dài hơn bảng. */
  size: string | null
  /** Size trên bảng, chưa cộng thêm. */
  tableSize: string | null
  /** Khách nói rõ size hay đi thì theo size đó. */
  fromUsual: boolean
  /** Chân bè, mu cao, tất dày: hướng dẫn trên web tăng 1 size. */
  sizedUp: boolean
  /** Các size chân mẫu đang có; trống khi mẫu không ghi size số. */
  listed: string[]
  /** Nút size của mẫu ghi kiểu khác: «26 Phù hợp (37-38 YARD)» → «26». */
  button: string | null
  /** Size khác khách nhắc trong tin mới nhất. */
  asked: string | null
  askedNow: boolean
}

const num = (raw: string): number => Number(raw.replace(',', '.'))

const ADULT_ROWS = [
  ...new Map([...SIZE_GUIDE_SHOE_FEMALE_ROWS, ...SIZE_GUIDE_SHOE_MALE_ROWS].map((row) => [row[1], row] as const)).values(),
]
  .map(([cm, size]) => ({ maxCm: num(cm.split('–').pop()!), size }))
  .sort((a, b) => a.maxCm - b.maxCm)

/** Bảng trẻ em ghi «30–31» thì lấy số lớn, bé còn chỗ cử động. */
const KID_ROWS = SIZE_GUIDE_SHOE_KID_ROWS.map(([cm, size]) => ({ maxCm: num(cm), size: size.split('–').pop()! }))

const ADULT_MIN_CM = num(SIZE_GUIDE_SHOE_FEMALE_ROWS[0][0].split('–')[0])

/** Chân dài hơn bảng thì null, không tự đoán. */
export function shoeSizeForFootLength(cm: number, isKid = false): string | null {
  const kid = (isKid || cm < ADULT_MIN_CM) && cm >= 15 ? KID_ROWS.find((row) => cm <= row.maxCm) : undefined
  return (kid ?? ADULT_ROWS.find((row) => cm <= row.maxCm))?.size ?? null
}

function plain(raw: string): string {
  return raw.replace(/https?:\/\/\S+/giu, ' ').normalize('NFC').trim()
}

/** Bỏ dấu, giữ nguyên vị trí từng chữ so với `plain`. */
function fold(raw: string): string {
  return plain(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

const LENGTH = '(\\d{2}(?:[.,]\\d{1,2})?|\\d{3})'
const UNIT = '(?:cm|mm|phan|li|xang)'
const NUMBER = `${LENGTH}(?:\\s*(?:cm)?\\s*(?:-|–|den|toi|hoac|hay)\\s*${LENGTH}(?=\\s*${UNIT}))?\\s*(${UNIT}(?:\\s?\\d(?!\\d))?|ruoi)?(?![\\d.,]*\\d)`
/** «chân anh dài tầm 25,5cm», «chân 240mm». Giữa «chân» và số không được có size, gót, cao, ngang. */
const FOOT_RE = new RegExp(
  `(?<![a-z0-9])chan(?![a-z0-9])((?:(?!(?<![a-z])(?:size|sz|co(?=\\s+\\d{2}(?!\\d|[.,]\\d|\\s*cm))|so|di|mang|got|de|cao|ngang|rong|vay|nang|kg)(?![a-z]))[^\\d.!?\\n]){0,40})${NUMBER}(?!\\s*(?:kg|ki|ky|k(?![a-z])|tr|%|t(?![a-z])|tuoi|ngay|doi|mau))`,
  'g'
)
const BARE_RE = new RegExp(`^(?:da\\s+|tam\\s+|khoang\\s+|dai\\s+)*${NUMBER}\\s*(?:a|nhe|nha|shop|em|ban)?\\s*[.!]?$`)
/** Bắp chân, cổ chân, vòng chân, ống chân không phải bàn chân. */
const NOT_FOOT_RE = /(?:bắp|cổ|vòng|ống|cẳng|đùi|bap|vong|ong|cang|dui)\s*$/iu

function lengthCm(first: string, second: string | undefined, unit: string | undefined): number | null {
  const raw = second && num(second) > num(first) ? second : first
  let cm = num(raw)
  if (raw.length === 3 && !/[.,]/.test(raw)) cm /= 10
  const tail = unit?.match(/^cm\s?(\d)$/)
  if (tail) cm += Number(tail[1]) / 10
  else if (unit === 'ruoi') cm += 0.5
  return cm >= 15 && cm <= 33 ? Math.round(cm * 100) / 100 : null
}

/** Chiều dài bàn chân khách nói trong một tin. Tin chỉ có «255mm», «25,5cm» cũng tính. */
export function footLengthCmFromText(raw: string): number | null {
  const original = plain(String(raw ?? ''))
  const text = fold(original)
  let found: number | null = null
  for (const match of text.matchAll(FOOT_RE)) {
    if (NOT_FOOT_RE.test(original.slice(0, match.index))) continue
    found = lengthCm(match[2], match[3], match[4]) ?? found
  }
  if (found != null) return found
  const bare = text.match(BARE_RE)
  if (!bare?.[3] || !/cm|mm/.test(bare[3])) return null
  const cm = lengthCm(bare[1], bare[2], bare[3])
  return cm != null && cm >= 20 ? cm : null
}

const WIDE_RE =
  /chân[^.!?\n\d]{0,12}(?<!không\s)(?<!không\s*bị\s)bè(?!\p{L})|(?<!\p{L})bè\s*(?:chân|ngang)|mu\s*(?:bàn\s*)?(?:chân\s*)?(?:hơi\s*)?(?:cao|dày|dầy)(?!\p{L})|(?:tất|vớ)\s*(?:dày|dầy)(?!\p{L})/iu

const EU = '(3[2-9]|4\\d|50)'
const USUAL_RE = new RegExp(
  `(?<![a-z])(?:thuong|hay|dang|quen|van)\\s+(?:(?:toi|minh|em|anh|chi|a|c)\\s+)?(?:hay\\s+)?(?:di|mang|mac|xai|dung)\\s+(?:la\\s+)?(?:giay\\s+|dep\\s+)?(?:(?:size|sz|co|so)\\s*)?(?:giay\\s+)?${EU}(?:\\s*(?:va|hoac|hay|den|toi|,|-|–|/)\\s*${EU})?(?!\\d|\\s*(?:cm|mm|kg|k(?![a-z])))`,
  'g'
)

/** Size giày khách nói đang đi hoặc hay đi. «nên đi 37 hay đi 38» là câu hỏi, không tính. */
function usualShoeSizes(line: string): string[] {
  const text = fold(line)
  const match = [...text.matchAll(USUAL_RE)].pop()
  if (!match || /\d\s*$/.test(text.slice(0, match.index))) return []
  return [match[1], match[2]].filter(Boolean)
}

/** Size suy từ một tin có chiều dài chân, để không hỏi lại khách đi size nào. */
export function shoeSizeFromFootLine(line: string): string | null {
  const cm = footLengthCmFromText(line)
  if (cm == null) return null
  const table = shoeSizeForFootLength(cm)
  const usual = usualShoeSizes(line)
  if (usual.length && (!table || !usual.includes(table))) return usual[usual.length - 1]
  return table && WIDE_RE.test(plain(line)) ? String(Number(table) + 1) : table
}

type ShoeButton = { sizes: string[]; button: string | null }

/** «40», «Cỡ giày da 39 [chiều dài bàn chân 245]», «38 bằng giày thể thao cỡ 39», «25 thích hợp (35-36 thước)». */
function readShoeButton(raw: string): ShoeButton | null {
  const text = raw.trim()
  const lead = text.match(/^(?:(?:size|cỡ)\s*)?(?:giày\s*(?:da\s*)?(?:cao\s*cấp\s*)?(?:cỡ\s*|size\s*)?)?(\d{2,3})(?!\d)/iu)?.[1]
  if (!lead) return null
  const value = Number(lead)
  if (value >= 32 && value <= 50) {
    const pair = text.match(/^(\d{2})\s*[/-]\s*(\d{2})$/)
    if (pair && Number(pair[2]) === value + 1) return { sizes: [pair[1], pair[2]], button: text }
    return { sizes: [lead], button: null }
  }
  const range = text.slice(text.indexOf(lead) + lead.length).match(/(?<!\d)(\d{2})\s*[-–—]\s*(\d{2})(?!\d)/)
  if (range && Number(range[2]) >= Number(range[1]) && Number(range[2]) - Number(range[1]) <= 2 && Number(range[1]) >= 26) {
    const sizes = []
    for (let n = Number(range[1]); n <= Number(range[2]); n += 1) sizes.push(String(n))
    return { sizes, button: lead }
  }
  return value >= 22 && value < 32 ? { sizes: [lead], button: null } : null
}

export function pickSizeForFootLength(text: string, sizes: string[], isKid: boolean): FootSizePick | null {
  const lines = String(text ?? '').split('\n').filter((line) => line.trim())
  const latest = lines[lines.length - 1] ?? ''
  let at = lines.length - 1
  while (at >= 0 && footLengthCmFromText(lines[at]) == null) at -= 1
  if (at < 0) return null
  const askedNow = at === lines.length - 1
  const usualLine = [...lines].reverse().find((line) => usualShoeSizes(line).length > 0)
  const latestNumber = fold(latest).match(new RegExp(`(?:^|(?<![a-z0-9.,])(?:size|sz|co|so|di|mang|lay|hay|la))\\s*${EU}(?!\\d|\\s*(?:cm|mm|kg))`))?.[1] ?? null
  /** Tin mới hỏi thẳng một size thì để nhánh hỏi size giày trả lời. */
  if (!askedNow && latestNumber && usualLine !== latest) return null

  const cm = footLengthCmFromText(lines[at])!
  const tableSize = shoeSizeForFootLength(cm, isKid)
  const usual = usualLine ? usualShoeSizes(usualLine) : []
  const fromUsual = usual.length > 0 && (!tableSize || !usual.includes(tableSize))
  const sizedUp = !fromUsual && tableSize != null && lines.some((line) => WIDE_RE.test(plain(line)))
  const size = fromUsual ? usual[usual.length - 1] : sizedUp ? String(Number(tableSize) + 1) : tableSize
  const buttons = sizes.map((item) => readShoeButton(String(item ?? ''))).filter((item): item is ShoeButton => item != null)
  const listed = [...new Set(buttons.flatMap((item) => item.sizes))].sort((a, b) => Number(a) - Number(b))
  return {
    cm,
    size,
    tableSize,
    fromUsual,
    sizedUp,
    listed,
    button: (size && buttons.find((item) => item.sizes.includes(size))?.button) || null,
    asked: askedNow && !fromUsual && latestNumber && latestNumber !== size ? latestNumber : null,
    askedNow,
  }
}

export function footSizeIsMissing(pick: FootSizePick): boolean {
  return pick.size != null && pick.listed.length > 0 && !pick.listed.includes(pick.size)
}

const cmText = (cm: number): string => String(cm).replace('.', ',')
const EXCHANGE = 'Nếu ngữ cảnh shop có ghi đổi size 1 lần thì nói thêm: không vừa được đổi size 1 lần.'

export function footLengthPrompt(pick: FootSizePick, listedText: string): string {
  const head = `\n\n[Kết quả chọn size — chiều dài bàn chân, theo bảng size giày của shop]\nChân khách dài ${cmText(pick.cm)} cm.`
  if (!pick.size) {
    return `${head} Bảng size của shop chỉ tới 28,5 cm (size 47), chân khách dài hơn bảng. Nói thẳng như vậy, không tự đoán số.${
      listedText ? ` Mẫu này có size ${listedText}.` : ''
    } Hỏi khách đang đi size bao nhiêu, hoặc mời khách nhắn Zalo shop nếu ngữ cảnh shop có ghi số.`
  }
  const table = pick.tableSize ? ` Bảng chọn size trên web của shop: chân ${cmText(pick.cm)} cm là size ${pick.tableSize}.` : ''
  if (footSizeIsMissing(pick)) {
    return `${head}${table} Khách cần size ${pick.size}. Mẫu này KHÔNG có size ${pick.size}, chỉ có size ${listedText}. Nói thẳng mẫu không có size ${pick.size} và kể đúng các size đang có. Không mời đặt size ${pick.size}, không tự đổi sang size khác, không hỏi khách hay đi size nào.`
  }
  const why = pick.fromUsual
    ? ` Khách nói đang đi size ${pick.size} nên theo size khách đi.${pick.tableSize ? ` Nói thêm theo bảng shop là size ${pick.tableSize} để khách biết.` : ''}`
    : pick.sizedUp
      ? ` Khách chân bè, mu cao hoặc đi tất dày nên tăng 1 size thành size ${pick.size}, nói rõ lý do.`
      : ''
  const has = pick.button ? ` Mẫu này chọn nút size ${pick.button}, dành cho chân size ${pick.size}.` : pick.listed.length ? ` Mẫu này có size ${pick.size}.` : ''
  const asked = pick.asked ? ` Khách đang nghĩ là size ${pick.asked}: nói rõ theo bảng là size ${pick.size}, không nói size ${pick.asked} là đúng.` : ''
  const wide = pick.fromUsual || pick.sizedUp ? '' : ' Được nói thêm: chân bè hoặc đi tất dày thì tăng 1 size.'
  return `${head}${table}${why}${has}${asked} Khuyên đúng size ${pick.size}, chỉ một size. Không tự quy đổi cách khác, không hỏi khách hay đi size nào.${wide} ${EXCHANGE}`
}

/** Khách cho chiều dài chân khi chưa rõ đang hỏi mẫu nào. */
export function footLengthWithoutProductPrompt(text: string): string {
  if (!/(?<![a-z])chan(?![a-z])/.test(fold(text))) return ''
  const pick = pickSizeForFootLength(text, [], false)
  if (!pick) return ''
  return `${footLengthPrompt(pick, '')} Chưa rõ khách hỏi mẫu nào thì vẫn báo size này trước, rồi mới xin mã hoặc ảnh mẫu.`
}

const SHOE = '(?:3[2-9]|4\\d|50)(?![\\p{L}\\p{N}%]|[.,]\\d|\\s*(?:cm|mm|kg|%))'
const MENTION_RE = new RegExp(
  `((?:size|cỡ)\\s*)(${SHOE}(?:\\s*(?:,|/|[-–—]|và|hoặc|hay|đến|tới)\\s*(?:(?:size|cỡ)\\s*)?${SHOE})*)`,
  'giu'
)
const USUAL_QUESTION_RE =
  /(?:thường|hay|đang)\s*(?:đi|mang)\s*(?:giày\s*)?(?:(?:size|cỡ|số)\s*)?(?:giày\s*)?(?:nào|gì|mấy|bao\s*nhiêu|(?:3[2-9]|4\d)[^.!]*(?:không|\?|để\s*em))|(?:thường|hay)\s*(?:đi|mang)\s*để\s*em/iu
const KEEP_RE =
  /(?<!\p{L})(?:nếu|thích|muốn|bè|mu\s*(?:chân\s*)?cao|tất|vớ|không|chưa|hết|(?:anh|chị|mình|bạn)\s*(?:hay|thường|đang|quen)|hỏi)(?!\p{L})/iu
const FIT_LEAD_RE = /(?:đi|mang|lấy|chọn|chốt|nghiêng\s*về|tương\s*ứng|tương\s*đương|hợp|vừa|là|khoảng|đặt)\s*(?:(?:đúng|với|khoảng|về)\s*)*$/iu
const TOO_BIG_OR_SMALL_RE = /^\s*(?:(?:thì|sẽ|là)\s+)*(?:hơi|bị|quá|rộng|chật|lớn|nhỏ|dành)/iu

const upperFirst = (text: string): string => text.charAt(0).toLocaleUpperCase('vi-VN') + text.slice(1)

/** Mẫu không có size theo bảng: bỏ vế gợi ý size khác, vế «vẫn chọn được», câu hỏi lại; nói rõ vì sao mẫu không hợp. */
export function settleMissingFootSize(message: string, pick: FootSizePick, listedText: string): string {
  if (!pick.size || !/[ăâđêôơưạ-ỹ]/iu.test(message)) return message
  const saysMissing = new RegExp(`(?:không|chưa)\\s*(?:còn|có)\\s*(?:sẵn\\s*)?(?:size|cỡ)\\s*${pick.size}(?!\\d)`, 'iu').test(message)
  if (saysMissing) {
    /** Bước sau bỏ vế «đi size 41»; viết lại thành «tương đương» để câu không cụt đầu. */
    return message.replace(
      new RegExp(`(?<!\\p{L})chân(?:\\s+\\p{L}+){0,3}\\s+${cmText(pick.cm).replace(',', '[.,]')}\\s*cm[^,.!?\\n–—]*?(?:size|cỡ)\\s*${pick.size}(?!\\d)[^,.!?\\n–—]*`, 'iu'),
      (said) => `${said.charAt(0)}hân ${cmText(pick.cm)} cm tương đương size ${pick.size} theo bảng size của shop`
    )
  }
  if (!pick.askedNow) return message
  const wrongFit = (clause: string): boolean =>
    /vẫn\s*(?:có|còn|chọn|đặt|nhận)/iu.test(clause) ||
    [...clause.matchAll(MENTION_RE)].some(
      (m) => FIT_LEAD_RE.test(clause.slice(0, m.index)) && !(m[2].match(/\d{2}/g) ?? []).every((item) => item === pick.size)
    )
  const rest = message
    .replace(/^dạ[,\s]+/iu, '')
    .split(/(?<=[.!?\n])\s+/u)
    .map((part) => {
      const clauses = part.split(/,\s+(?!\d)/u)
      const left = clauses.filter((clause) => !USUAL_QUESTION_RE.test(clause) && !wrongFit(clause))
      if (left.length === clauses.length) return part
      const text = left.join(', ').replace(/^(?:và|để|mà|nhưng)\s+/iu, '').trim()
      return text ? upperFirst(/[.!?]$/.test(text) ? text : `${text}.`) : ''
    })
    .filter(Boolean)
    .join(' ')
  const why = pick.fromUsual ? '' : ` Theo bảng size của shop thì chân ${cmText(pick.cm)} cm tương đương size ${pick.size}.`
  return `Dạ mẫu này không có size ${pick.size}, hiện chỉ có size ${listedText} ạ.${why}${rest ? ` ${upperFirst(rest)}` : ''}`
}

/** AI vẫn báo size khác bảng, nêu hai size hoặc hỏi lại size hay đi: đưa về đúng size đã chọn. */
export function settleFootSize(message: string, pick: FootSizePick): string {
  if (!pick.size || !/[ăâđêôơưạ-ỹ]/iu.test(message)) return message
  const size = pick.size
  const accepted = new Set([size, ...(pick.fromUsual && pick.tableSize ? [pick.tableSize] : [])])
  let replaced = false
  const fixClause = (clause: string): string =>
    clause.replace(MENTION_RE, (full, prefix: string, list: string, offset: number) => {
      const said = list.match(/\d{2}/g) ?? []
      if (said.every((item) => accepted.has(item))) return full
      const before = clause.slice(0, offset)
      /** «Chân 25cm là size 40, nhưng chân bè nên lấy 41»: nhắc đúng size trên bảng, chưa phải khuyên lấy. */
      if (pick.sizedUp && said.length === 1 && said[0] === pick.tableSize && !/(?:đi|mang|lấy|chọn|chốt|đặt|nghiêng\s*về)\s*$/iu.test(before)) return full
      const after = clause.slice(offset + full.length)
      const otherCm = [...clause.matchAll(/(\d{2}(?:[.,]\d)?)\s*(?:[-–—]\s*(\d{2}(?:[.,]\d)?)\s*)?cm/giu)].some(
        (m) => num(m[1]) >= 15 && (num(m[1]) !== pick.cm || m[2] != null)
      )
      if (KEEP_RE.test(clause) || TOO_BIG_OR_SMALL_RE.test(after) || otherCm || !FIT_LEAD_RE.test(before)) return full
      replaced = true
      return `${prefix}${size}`
    })
  const kept = message
    .split('\n')
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/u)
        .map((part) => {
          const clauses = part.split(/,\s+(?!\d)/u)
          const before = replaced
          const left = clauses.filter((clause) => !USUAL_QUESTION_RE.test(clause)).map(fixClause)
          const fixed = !before && replaced ? left.filter((clause) => !/^\s*(?:tùy|tuỳ)\s/iu.test(clause)) : left
          if (fixed.length === clauses.length) return fixed.join(', ')
          const text = fixed.join(', ').replace(/^(?:và|để)\s+/iu, '').trim()
          if (!text || /^dạ$/iu.test(text)) return ''
          const closed = /[.!?]$/.test(text) ? text : `${text}.`
          return upperFirst(closed)
        })
        .filter(Boolean)
        .join(' ')
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const honest = !pick.asked ? kept : upperFirst(kept.replace(/^(dạ[,\s]+)?(?:đúng\s*(?:rồi|vậy)?|chuẩn\s*(?:rồi)?)(?:\s*(?:ạ|anh|chị|đó|nhé))*\s*[,.!]\s*/iu, (_m, da?: string) => da ?? ''))
  const says = new RegExp(`(?<!\\d|[.,])${size}(?!\\d|[.,]\\d|\\s*(?:cm|%|kg))`).test(
    honest.replace(new RegExp(`(?<!\\d)\\d{2}\\s*(?:[-–—]|đến|tới)\\s*\\d{2}(?!\\d)`, 'giu'), ' ')
  )
  if (!pick.askedNow || says) return honest || message
  const who = message.match(/(?:^|[^\p{L}])(anh|chị)(?!\/)(?=[^\p{L}]|$)/iu)?.[1].toLowerCase() ?? 'mình'
  const advice = pick.fromUsual
    ? `Dạ ${who} đang đi size ${size} thì lấy size ${size} nhé.`
    : `Dạ chân ${cmText(pick.cm)} cm thì ${who} lấy size ${size} theo bảng size của shop nhé.`
  const rest = honest.replace(/^dạ[,\s]+/iu, '')
  return rest ? `${advice} ${upperFirst(rest)}` : advice
}
