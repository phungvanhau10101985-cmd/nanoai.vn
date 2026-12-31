/**
 * Tìm sản phẩm trong danh sách đơn theo mô tả: «áo khoác nữ, size xl, màu đen, dài tay».
 * Port 1:1 từ 188-com-vn/backend/app/services/order_item_search.py.
 */
import { pgQuery } from '@/lib/db/pg-query'

export const SEARCH_TEXT_VERSION = 2
export const VERSION_TOKEN = `v:${SEARCH_TEXT_VERSION}`

const WORD_RE = /[\p{L}\p{N}]+/gu
const BRACKET_RE = /[\[(【（{<]/
const SIZE_LETTER_RE = /^(?:xxs|xs|s|m|l|xl|[2-9]xl)$/
const SIZE_ALIASES: Record<string, string> = {
  xxl: '2xl',
  xxxl: '3xl',
  xxxxl: '4xl',
  xxxxxl: '5xl',
}

const TONE_PLACEMENT: Record<string, string> = {
  'òa': 'oà', 'óa': 'oá', 'ỏa': 'oả', 'õa': 'oã', 'ọa': 'oạ',
  'òe': 'oè', 'óe': 'oé', 'ỏe': 'oẻ', 'õe': 'oẽ', 'ọe': 'oẹ',
  'ùy': 'uỳ', 'úy': 'uý', 'ủy': 'uỷ', 'ũy': 'uỹ', 'ụy': 'uỵ',
}
const TONE_RE = new RegExp(Object.keys(TONE_PLACEMENT).join('|'), 'g')

const WORD_ALIASES: Record<string, string> = { jeans: 'jean', sneakers: 'sneaker', boots: 'boot' }
const EXTRA_WORDS: Record<string, string> = { 'đầm': 'váy', thun: 'phông' }

const COLOR_ALIASES: Record<string, string> = {
  black: 'đen', white: 'trắng', red: 'đỏ', blue: 'xanh', green: 'xanh',
  yellow: 'vàng', brown: 'nâu', gray: 'xám', grey: 'xám', ghi: 'xám',
  pink: 'hồng', purple: 'tím', beige: 'be', cream: 'kem', orange: 'cam',
  silver: 'bạc',
}
const COLORS = new Set(['đen', 'trắng', 'đỏ', 'xanh', 'vàng', 'nâu', 'xám', 'hồng', 'tím', 'cam', 'be', 'kem', 'bạc'])
const BARE_COLORS_NO_ACCENT = new Set(['den', 'trang', 'xanh', 'nau', 'xam'])

const TYPE_OF_WORD: Record<string, string[]> = {
  'áo': ['áo'], blazer: ['áo'], hoodie: ['áo'], sweater: ['áo'], cardigan: ['áo'],
  'quần': ['quần'], jean: ['quần'], legging: ['quần'],
  'váy': ['váy'], 'đầm': ['váy', 'đầm'],
  'giày': ['giày'], 'giầy': ['giày'], sneaker: ['giày'], boot: ['giày'], 'bốt': ['giày'],
  'dép': ['dép'], sandal: ['dép', 'giày'], 'guốc': ['dép', 'giày'],
  'túi': ['túi'], clutch: ['túi'], balo: ['balo', 'túi'], 'cặp': ['cặp', 'túi'],
  'ví': ['ví'], 'mũ': ['mũ'], 'nón': ['mũ'], 'khăn': ['khăn'], 'tất': ['tất'], 'vớ': ['tất'],
  'ốp': ['ốp'], 'kính': ['kính'], 'thắt': ['thắt'], 'đồng': ['đồng'],
}

const NO_COLOR_WORDS = new Set(['màu', 'mầu', 'sắc', 'như', 'ảnh', 'hình', 'mẫu', 'một', 'size'])
const SET_WORDS = new Set(['bộ', 'set', 'combo', 'đồ'])

const QUERY_TYPES: Record<string, string> = {
  'áo': 'áo', 'quần': 'quần', 'váy': 'váy', 'đầm': 'đầm', 'giày': 'giày', 'giầy': 'giày', 'dép': 'dép',
  'túi': 'túi', balo: 'balo', 'ví': 'ví', 'mũ': 'mũ', 'nón': 'mũ', 'khăn': 'khăn', 'tất': 'tất', 'vớ': 'tất',
}

export function removeVietnameseAccents(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
}

const QUERY_TYPES_PLAIN: Record<string, string> = Object.fromEntries(
  Object.entries(QUERY_TYPES).map(([k, v]) => [removeVietnameseAccents(k), v]),
)

const QUERY_TYPE_PAIRS: Record<string, string> = {
  'giày|dép': 'giày|dép',
  'giầy|dép': 'giày|dép',
  'túi|xách': 'túi',
  'quần|áo': 'quần|áo',
  'áo|quần': 'áo|quần',
}
const QUERY_TYPE_PAIRS_PLAIN: Record<string, string> = Object.fromEntries(
  Object.entries(QUERY_TYPE_PAIRS).map(([k, v]) => [
    k.split('|').map((w) => removeVietnameseAccents(w)).join('|'),
    v,
  ]),
)

const FILLERS = new Set(['có', 'và', 'loại', 'cái', 'chiếc', 'tìm', 'cần', 'với', 'cho'])
const SIZE_WORDS = new Set(['size', 'sz', 'cỡ'])
const COLOR_WORDS = new Set(['màu', 'mầu'])
const SKIP_SPEC_KEY_RE = /colou?r|size|mau_|màu|variant|price|gia_/i

export function normalizeText(value: unknown): string {
  const s = String(value ?? '').normalize('NFC').toLowerCase()
  return s.replace(TONE_RE, (m) => TONE_PLACEMENT[m] ?? m)
}

function words(value: unknown): string[] {
  const matches = normalizeText(value).match(WORD_RE) ?? []
  return matches.map((w) => WORD_ALIASES[w] ?? w)
}

function sizeWord(word: string): string {
  return SIZE_ALIASES[word] ?? word
}

function colorWord(word: string): string {
  return COLOR_ALIASES[word] ?? word
}

function sizeWords(value: unknown): string[] {
  const raw = String(value ?? '')
  const outside = words(raw.split(BRACKET_RE)[0] ?? '')
  const list = outside.length > 0 ? outside : words(raw)
  return list.map(sizeWord)
}

function* flatten(value: unknown): Iterable<string> {
  if (value && typeof value === 'object') {
    if (Array.isArray(value)) {
      for (const sub of value) yield* flatten(sub)
    } else {
      for (const [key, sub] of Object.entries(value as Record<string, unknown>)) {
        if (!SKIP_SPEC_KEY_RE.test(key)) yield* flatten(sub)
      }
    }
  } else if (value !== null && value !== undefined && typeof value !== 'boolean') {
    yield String(value)
  }
}

function itemTypes(...texts: unknown[]): string[] {
  for (const text of texts) {
    const ws = words(text)
    const found: string[] = []
    for (const w of ws) {
      const types = TYPE_OF_WORD[w]
      if (types) found.push(...types)
    }
    if (found.length > 0) {
      if (ws.slice(0, 2).some((w) => SET_WORDS.has(w))) {
        return Array.from(new Set(found))
      }
      const first = ws.find((w) => w in TYPE_OF_WORD)!
      return [...TYPE_OF_WORD[first]]
    }
  }
  return []
}

function addTokenPair(out: Set<string>, token: string, prefix = ''): void {
  if (!token) return
  out.add(`${prefix}${token}`)
  const plain = removeVietnameseAccents(token)
  if (plain && plain !== token) out.add(`~${prefix}${plain}`)
}

export function buildSearchText(input: {
  productName?: string | null
  selectedColor?: string | null
  selectedSize?: string | null
  productCategory?: string | null
  productSpecs?: unknown
  extraText?: string | null
}): string {
  const tokens = new Set<string>([VERSION_TOKEN])
  const titleWords = words(input.productName)
  const descWords = [
    ...titleWords,
    ...words(input.productCategory),
    ...words(input.extraText),
    ...(input.productSpecs ? Array.from(flatten(input.productSpecs)).flatMap(words) : []),
  ]

  for (const w of descWords) {
    if (w.length < 1) continue
    addTokenPair(tokens, w)
    const extra = EXTRA_WORDS[w]
    if (extra) addTokenPair(tokens, extra)
  }

  for (const t of itemTypes(input.productName, input.productCategory)) {
    addTokenPair(tokens, t, 't:')
  }

  const colorWs = words(input.selectedColor)
    .filter((w) => !NO_COLOR_WORDS.has(w))
    .map(colorWord)
  for (const cw of colorWs) {
    addTokenPair(tokens, cw, 'c:')
    addTokenPair(tokens, cw)
  }

  for (const sw of sizeWords(input.selectedSize)) {
    if (sw) tokens.add(`s:${sw}`)
  }

  return Array.from(tokens).join(' ')
}

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

/**
 * Mỗi nhóm = 1 ý (OR trong nhóm, AND giữa các nhóm).
 * Kết quả trả mảng các pattern LIKE để query trên cột `search_text` (cách nhau bằng dấu cách).
 */
export function likeGroups(
  query: string,
  opts?: { prefixLast?: boolean; ignoreAccents?: boolean },
): string[][] {
  const prefixLast = Boolean(opts?.prefixLast)
  const ignoreAccents = Boolean(opts?.ignoreAccents)
  const ws = words(query)
  if (ws.length === 0) return []

  const groups: string[][] = []
  let i = 0
  let expectColor = false
  let expectSize = false

  while (i < ws.length) {
    const raw = ws[i]!
    if (FILLERS.has(raw)) {
      i += 1
      continue
    }
    if (COLOR_WORDS.has(raw)) {
      expectColor = true
      expectSize = false
      i += 1
      continue
    }
    if (SIZE_WORDS.has(raw)) {
      expectSize = true
      expectColor = false
      i += 1
      continue
    }

    const isLast = i === ws.length - 1
    const usePrefix = prefixLast && isLast && raw.length >= 2

    // Cặp loại hàng: «giày dép», «túi xách»...
    if (i + 1 < ws.length) {
      const next = ws[i + 1]!
      const pairKey = `${raw}|${next}`
      const pairPlain = `${removeVietnameseAccents(raw)}|${removeVietnameseAccents(next)}`
      const matchedPair = QUERY_TYPE_PAIRS[pairKey] ?? (ignoreAccents ? QUERY_TYPE_PAIRS_PLAIN[pairPlain] : undefined)
      if (matchedPair) {
        const pats = matchedPair.split('|').flatMap((t) =>
          ignoreAccents
            ? [`% t:${escapeLike(t)} %`, `% ~t:${escapeLike(removeVietnameseAccents(t))} %`]
            : [`% t:${escapeLike(t)} %`],
        )
        groups.push(Array.from(new Set(pats)))
        i += 2
        expectColor = false
        expectSize = false
        continue
      }
    }

    // Size explicit hoặc kích thước chữ/số.
    if (expectSize || SIZE_LETTER_RE.test(raw) || SIZE_LETTER_RE.test(sizeWord(raw))) {
      const sw = sizeWord(raw)
      if (expectSize || sw !== raw || /^(xxs|xs|xl|[2-9]xl)$/.test(sw)) {
        groups.push([`% s:${escapeLike(sw)} %`])
        i += 1
        expectSize = false
        continue
      }
    }

    // Màu sắc (có từ «màu» đứng trước hoặc màu rõ nghĩa).
    const cw = colorWord(raw)
    const plain = removeVietnameseAccents(cw)
    if (expectColor || COLORS.has(cw) || (ignoreAccents && BARE_COLORS_NO_ACCENT.has(plain))) {
      const pats: string[] = []
      if (usePrefix) {
        pats.push(`% c:${escapeLike(cw)}%`)
        pats.push(`% ${escapeLike(cw)}%`)
        if (ignoreAccents && plain) {
          pats.push(`% ~c:${escapeLike(plain)}%`)
          pats.push(`% ~${escapeLike(plain)}%`)
        }
      } else {
        pats.push(`% c:${escapeLike(cw)} %`)
        if (expectColor) pats.push(`% ${escapeLike(cw)} %`)
        if (ignoreAccents && plain) {
          pats.push(`% ~c:${escapeLike(plain)} %`)
          if (expectColor) pats.push(`% ~${escapeLike(plain)} %`)
        }
      }
      groups.push(Array.from(new Set(pats)))
      i += 1
      expectColor = false
      continue
    }

    // Loại hàng đơn («áo», «quần», «váy», «túi»...).
    const qType = QUERY_TYPES[raw] ?? (ignoreAccents ? QUERY_TYPES_PLAIN[removeVietnameseAccents(raw)] : undefined)
    if (qType && !usePrefix) {
      const pats = [`% t:${escapeLike(qType)} %`, `% ${escapeLike(raw)} %`]
      if (ignoreAccents) {
        const tp = removeVietnameseAccents(qType)
        pats.push(`% ~t:${escapeLike(tp)} %`, `% ~${escapeLike(removeVietnameseAccents(raw))} %`)
      }
      groups.push(Array.from(new Set(pats)))
      i += 1
      continue
    }

    // Từ thường.
    const tokenPlain = removeVietnameseAccents(raw)
    if (usePrefix) {
      const pats = [`% ${escapeLike(raw)}%`, `% c:${escapeLike(raw)}%`, `% t:${escapeLike(raw)}%`]
      if (ignoreAccents && tokenPlain) {
        pats.push(`% ~${escapeLike(tokenPlain)}%`, `% ~c:${escapeLike(tokenPlain)}%`, `% ~t:${escapeLike(tokenPlain)}%`)
      }
      groups.push(Array.from(new Set(pats)))
    } else {
      const pats = [`% ${escapeLike(raw)} %`]
      if (ignoreAccents && tokenPlain) {
        pats.push(`% ~${escapeLike(tokenPlain)} %`, `% ${escapeLike(tokenPlain)} %`)
      }
      groups.push(Array.from(new Set(pats)))
    }
    i += 1
  }

  return groups
}

export function partialMinScore(groupCount: number): number | null {
  if (groupCount < 3) return null
  return Math.max(2, Math.ceil(groupCount * 0.6))
}

/** Lazy backfill `search_text` cho các dòng đơn của 1 partner chưa được chuẩn hóa (phiên bản cũ hoặc null). */
export async function ensurePartnerOrderLinesSearchText(partnerId: string, limit = 500): Promise<number> {
  const rows = await pgQuery<{
    id: string
    product_name: string
    variant_color: string
    variant_size: string
    note: string
    category: string | null
  }>(
    `select l.id, l.product_name, l.variant_color, l.variant_size, l.note,
            coalesce(nullif(btrim(i.category_l3), ''), nullif(btrim(i.category_l2), ''), nullif(btrim(i.category_l1), '')) as category
     from public.messaging_partner_order_lines l
     join public.messaging_partner_orders o on o.id = l.order_id
     left join public.messaging_partner_inventory i on i.id = l.product_inventory_id
     where o.partner_id = $1
       and (l.search_text is null or l.search_text not like $2)
     limit $3`,
    [partnerId, `${VERSION_TOKEN} %`, limit],
  )
  if (rows.length === 0) return 0
  for (const r of rows) {
    const text = buildSearchText({
      productName: r.product_name,
      selectedColor: r.variant_color,
      selectedSize: r.variant_size,
      productCategory: r.category,
      extraText: r.note,
    })
    await pgQuery(`update public.messaging_partner_order_lines set search_text = $1 where id = $2`, [text, r.id])
  }
  return rows.length
}
