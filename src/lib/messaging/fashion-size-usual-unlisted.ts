/**
 * Khách hay mặc (hoặc chốt) một size chữ mà mẫu không có: nói thẳng mẫu không có, báo size gần nhất đang có.
 * Đọc size chữ riêng ở đây vì shop ghi nhiều kiểu: «XXXXL», «3XXL», «M90-105jin», «S/M».
 */
export type UnlistedUsualSize = {
  asked: string
  /** null: mẫu không chia size chữ (một cỡ chung hoặc size số). */
  nearest: string | null
  /** Các size đang có, để kể cho khách. */
  listed: string[]
  oneSize: boolean
  /** Size nằm ngay trong tin mới nhất, không phải nhắc lại từ tin cũ. */
  askedNow: boolean
  /** Size theo bảng số đo của chính mẫu, khi khách đã cho cân nặng; thắng size gần nhất. */
  byMeasure?: string | null
}

const LETTER_SIZE_RE = /(?<![\p{L}])(?:([2-9])\s*X{1,2}L|(X{0,8})L|XS|S|M)(?![\p{L}\p{N}])/giu
const ONE_SIZE_RE = /một\s*size|one\s*size|cỡ\s*chung|duy\s*nhất|free\s*size|均码/iu

function letterRank(size: string): number {
  const n = size.match(/^(\d)XL$/)
  return n ? 3 + Number(n[1]) : ['XS', 'S', 'M', 'L', 'XL', 'XXL'].indexOf(size)
}

export function letterSizesOf(raw: string): string[] {
  const spaced = raw
    .replace(/(?<!\d)(\d{2,3})(?=(?:X|[SML](?!\p{L})))/giu, '$1 ')
    .replace(/(?<!\p{L})(X{0,8}L|S|M)(?=\d)/giu, '$1 ')
    // «4x L», «2 X L»
    .replace(/(?<!\p{L})(X{1,2})\s+(?=L(?!\p{L}))/giu, '$1')
  return [...spaced.matchAll(LETTER_SIZE_RE)].map((match) => {
    const x = match[1] ? Number(match[1]) : match[2]?.length
    if (x === undefined) return match[0].toUpperCase()
    return x === 0 ? 'L' : x === 1 ? 'XL' : x === 2 ? 'XXL' : `${x}XL`
  })
}

/** null: mẫu có size đó, chưa ghi size, hoặc cách ghi không đủ chắc để nói là không có. */
export function findUnlistedUsualSize(
  asked: string,
  sizes: string[] | null | undefined,
  askedNow: boolean
): UnlistedUsualSize | null {
  const rank = letterRank(asked)
  const raw = (Array.isArray(sizes) ? sizes : []).map((size) => String(size ?? '').trim()).filter(Boolean)
  if (rank < 0 || !raw.length) return null
  const perItem = raw.map(letterSizesOf)
  const letters = [...new Set(perItem.flat())].sort((a, b) => letterRank(a) - letterRank(b))
  if (!letters.length) {
    const oneSize = raw.every((size) => ONE_SIZE_RE.test(size))
    if (!oneSize && !raw.every((size) => /^\d{2,3}(?!\s*(?:inch|cm|mm|m)\b)/iu.test(size))) return null
    const listed = [...new Set(raw.map((size) => size.split(/[【([]|\s/u)[0]))].slice(0, 12)
    return { asked, nearest: null, listed: oneSize ? [] : listed, oneSize, askedNow }
  }
  if (letters.includes(asked) || perItem.some((found) => !found.length)) return null
  const nearest = letters.reduce((best, size) => {
    const gap = Math.abs(letterRank(size) - rank)
    const bestGap = Math.abs(letterRank(best) - rank)
    return gap < bestGap || (gap === bestGap && letterRank(size) > letterRank(best)) ? size : best
  })
  return { asked, nearest, listed: letters, oneSize: false, askedNow }
}

function nearestCompare(info: UnlistedUsualSize): string {
  const gap = letterRank(info.nearest ?? '') - letterRank(info.asked)
  return `${gap > 0 ? 'lớn' : 'nhỏ'} hơn ${Math.abs(gap)} cỡ, mặc sẽ ${gap > 0 ? 'rộng' : 'ôm'} hơn size ${info.asked}`
}

export function unlistedUsualSizeKnownNote(info: UnlistedUsualSize): string {
  return info.nearest
    ? ` (mẫu này không có size ${info.asked}, gần nhất là ${info.nearest})`
    : ` (mẫu này không có size ${info.asked})`
}

export function unlistedUsualSizePrompt(info: UnlistedUsualSize): string {
  const head = `\n\n[Kết quả chọn size — mẫu không có size khách hay mặc]\nKhách cần size ${info.asked}.`
  const ban = `Không nói size ${info.asked} vừa, còn hàng hay nhận đặt, không mời đặt size ${info.asked}.`
  if (info.byMeasure) {
    return `${head} Mẫu này KHÔNG có size ${info.asked}. Theo số đo khách đã cho và bảng size của mẫu thì hợp size ${info.byMeasure}. Nói thẳng mẫu không có size ${info.asked}, rồi tư vấn size ${info.byMeasure} theo số đo. Không hỏi lại số đo đã có. ${ban}`
  }
  if (info.nearest) {
    return `${head} Mẫu này KHÔNG có size ${info.asked}, chỉ có size ${info.listed.join(', ')}. Nói thẳng mẫu không có size ${info.asked}, rồi báo size gần nhất đang có là ${info.nearest} (${nearestCompare(info)}). ${ban}`
  }
  if (info.oneSize) {
    return `${head} Mẫu này chỉ có một cỡ chung, không chia S/M/L. Nói thẳng như vậy, không khẳng định vừa khi chưa có số đo. ${ban}`
  }
  return `${head} Mẫu này KHÔNG chia size S/M/L, chỉ có size ${info.listed.join(', ')}. Nói thẳng mẫu không có size ${info.asked} và kể các size đang có. ${ban}`
}

function notice(info: UnlistedUsualSize): string {
  if (info.byMeasure) return `Dạ mẫu này không có size ${info.asked}, theo số đo thì hợp size ${info.byMeasure} ạ.`
  if (info.nearest) return `Dạ mẫu này không có size ${info.asked}, size gần nhất đang có là ${info.nearest} ạ.`
  if (info.oneSize) return `Dạ mẫu này chỉ có một cỡ chung, không có size ${info.asked} riêng ạ.`
  return `Dạ mẫu này không có size ${info.asked}, đang có size ${info.listed.join(', ')} ạ.`
}

function askedPattern(asked: string): string {
  const n = asked.match(/^(\d)XL$/)
  if (n) return `(?:${n[1]}\\s*X{1,2}L|X{${n[1]}}L)`
  return asked === 'XXL' ? '(?:2\\s*X{1,2}L|XXL)' : asked
}

const WORN_BY_CUSTOMER_RE = /(?:thường|hay|đang|quen)\s*(?:\S+\s+)?mặc|mẫu\s*(?:\S+\s+){0,3}khác/iu
const OFFER_RE =
  /đúng\s*size|(?:chọn|đặt|lấy|chốt|lên)\s*(?:size|cỡ|đơn)|là\s*(?:vừa|đẹp|ổn|chuẩn)|(?:vẫn|còn|đang)\s*(?:có|còn|nhận|hàng)/iu

/** Bỏ vế khuyên hoặc mời đặt size mẫu không có; AI chưa nói là không có thì thêm câu nói thẳng. */
export function rewriteUnlistedUsualSize(message: string, info: UnlistedUsualSize): string {
  if (!/[ăâđêôơưạ-ỹ]/iu.test(message)) return message
  const size = `(?<![\\p{L}\\p{N}])${askedPattern(info.asked)}(?![\\p{L}\\p{N}])`
  const mention = new RegExp(
    `(?<!\\p{L})(?:size|cỡ|sz|mặc|lấy|chọn|chốt|đi)\\s*${size}|${/XL$/.test(info.asked) ? size : '(?!)'}`,
    'iu'
  )
  const says = new RegExp(
    `(?:không|chưa|hết|ko)\\s*(?:còn|có|làm|ra)?\\s*(?:\\S+\\s+){0,2}?(?:size|cỡ|sz)?\\s*(?:${size}|(?:size|cỡ)?\\s*(?:đó|này)(?!\\p{L}))|(?:size|cỡ|sz)\\s*(?:${size}|đó|này)[^,.]*?(?:không\\s*(?:còn|có)|chưa\\s*có|hết)`,
    'iu'
  )
  const split = (part: string): string[] => part.split(/,\s+(?!\d|(?:X{0,8}L|S|M)(?!\p{L}))/iu)
  const parts = message.split(/(?<=[.!?\n])\s+/)
  const alreadySaid =
    parts.flatMap(split).some((clause) => says.test(clause)) ||
    (info.oneSize && /một\s*(?:size|cỡ)|cỡ\s*chung/iu.test(message))
  let dropped = false
  const kept = parts
    .map((part) => {
      const clauses = split(part)
      const left = clauses.filter((clause) => {
        if (!mention.test(clause) || says.test(clause)) return true
        if (WORN_BY_CUSTOMER_RE.test(clause) && !OFFER_RE.test(clause)) return true
        dropped = true
        return false
      })
      if (left.length === clauses.length) return part
      const text = left.join(', ').trim()
      if (!text) return ''
      const closed = /[.!?]$/.test(text) ? text : `${text}${part.trim().match(/[.!?]$/)?.[0] ?? '.'}`
      return closed.charAt(0).toLocaleUpperCase('vi-VN') + closed.slice(1)
    })
    .filter(Boolean)
    .join(' ')
  if (!dropped && (alreadySaid || !info.askedNow)) return message
  if (alreadySaid) return kept || notice(info)
  const rest = kept.replace(/^dạ[,\s]+/iu, '')
  return rest ? `${notice(info)} ${rest.charAt(0).toLocaleUpperCase('vi-VN')}${rest.slice(1)}` : notice(info)
}
