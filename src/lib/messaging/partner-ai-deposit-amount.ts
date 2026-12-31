import { PARTNER_MIN_DEPOSIT_VND } from '@/lib/messaging/partner-deposit-amount'

/**
 * Tiền cọc do máy tính theo giá mẫu và mức cọc trong ô ngữ cảnh shop, AI chỉ đọc lại.
 * AI từng tự tính sai: B7204 giá 1.070.000đ báo cọc 30% là 321.000đ, đúng ra 20% là 214.000đ.
 */
export type DepositContext = {
  sku: string | null
  /** Các mức giá của mẫu, từ thấp lên cao. Nhiều mức khi giá khác nhau theo màu hoặc size. */
  prices: DepositPrice[]
  /** Số tiền đã nhắc trong cuộc chat (vd. giá sau giảm khách đọc trên web). AI dựa vào các số này thì không coi là sai. */
  threadAmounts: number[]
  /** Giá sau giảm khách đọc trên web («giảm từ 1090 còn 1024»). Không nhắc thì null. */
  salePrice: number | null
  /** Giá web đang bán, khác giá gốc: hàng thanh lý hoặc đang trong đợt giảm. Tiền cọc tính theo giá này. */
  webPrice?: number | null
}

type DepositPrice = { price: number; labels: string[] }
type DepositTiers = { limit: number; below: number; from: number; min: number }

type DepositRow = {
  sku?: string | null
  price_hint?: string | null
  product_info_json?: unknown
}

export function depositTiersFromGuidance(guidance: string | null | undefined): DepositTiers | null {
  const text = String(guidance ?? '')
  const below = text.match(/dưới\s+([\d.]{7,12})\s*đ[^;.\n]{0,40}?(\d{1,2})\s*%/iu)
  const from = text.match(/từ\s+([\d.]{7,12})\s*đ\s*trở\s*lên[^;.\n]{0,40}?(\d{1,2})\s*%/iu)
  if (!below || !from) return null
  const limit = Number(below[1].replace(/\./g, ''))
  if (!limit || limit !== Number(from[1].replace(/\./g, ''))) return null
  const min = text.match(/tối thiểu\s+(\d{1,3}(?:\.\d{3})+)\s*đ/iu)
  return {
    limit,
    below: Number(below[2]),
    from: Number(from[2]),
    min: min ? Number(min[1].replace(/\./g, '')) : PARTNER_MIN_DEPOSIT_VND,
  }
}

/** «1.070.000đ» → 1070000. Khoảng giá hoặc chữ lạ thì null. */
export function singleVndPrice(priceHint: string | null | undefined): number | null {
  const match = String(priceHint ?? '').trim().match(/^(\d{1,3}(?:[.,]\d{3})+|\d{5,9})\s*(?:đ|₫|vnđ|vnd)?$/iu)
  const value = match ? Number(match[1].replace(/[.,]/g, '')) : 0
  return value >= 10_000 ? value : null
}

export function formatVnd(value: number): string {
  return `${String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`
}

function percentFor(total: number, tiers: DepositTiers): number {
  return total < tiers.limit ? tiers.below : tiers.from
}

function depositFor(total: number, tiers: DepositTiers): number {
  return Math.min(total, Math.max(tiers.min, Math.round((total * percentFor(total, tiers)) / 100)))
}

/** Giá theo màu hoặc size khi mẫu có nhiều mức giá. */
function variantPrices(productInfo: unknown): DepositPrice[] {
  const pairs = (productInfo as { variants?: { price_pairs?: unknown } } | null)?.variants?.price_pairs
  if (!Array.isArray(pairs)) return []
  const rows = pairs
    .map((pair) => pair as { price?: unknown; color?: unknown; size?: unknown } | null)
    .map((pair) => ({
      price: Number(pair?.price),
      color: String(pair?.color ?? '').trim(),
      size: String(pair?.size ?? '').trim(),
    }))
    .filter((pair) => pair.price >= 10_000)
  const prices = [...new Set(rows.map((row) => row.price))].sort((a, b) => a - b)
  const splitsBy = (key: 'color' | 'size') =>
    rows.every((row) => row[key] && rows.every((other) => other[key] !== row[key] || other.price === row.price))
  const key = splitsBy('color') ? 'color' : splitsBy('size') ? 'size' : null
  return prices.map((price) => ({
    price,
    labels: key ? [...new Set(rows.filter((row) => row.price === price).map((row) => row[key]))] : [],
  }))
}

const AMOUNT_RE = /\d{1,3}(?:\.\d{3})+/g

/** Số tiền nhắc trong chat: «1.024.000đ», «1024k», «giảm từ 1090 còn 1024». */
function amountsInText(text: string): number[] {
  const full = (text.match(AMOUNT_RE) ?? []).map((raw) => Number(raw.replace(/\./g, '')))
  const short = [...text.replace(AMOUNT_RE, ' ').matchAll(/(?<![\d.])(\d{3,4})\s*k?(?![\d.])/giu)].map((m) => Number(m[1]) * 1000)
  return [...full, ...short].filter((value) => value >= 100_000)
}

export function buildDepositContext(input: {
  row: DepositRow | null | undefined
  threadBodies: string[]
  customerBodies?: string[]
}): DepositContext {
  const listed = singleVndPrice(input.row?.price_hint)
  const variants = listed ? variantPrices(input.row?.product_info_json) : []
  return {
    sku: input.row?.sku?.trim() || null,
    prices: listed && variants.length > 1 ? variants : listed ? [{ price: listed, labels: [] }] : [],
    threadAmounts: [...new Set(input.threadBodies.flatMap(amountsInText))],
    salePrice:
      (listed &&
        (input.customerBodies ?? [])
          .filter((body) => /(?:web|trang|đang)[^\n]*(?:giảm|giam|sale)|(?:giảm|giam|sale)[^\n]*(?:web|trang)/iu.test(body))
          .flatMap(amountsInText)
          .filter((value) => value < listed && value >= listed * 0.7)
          .at(-1)) ||
      null,
  }
}

/** Khách nói mua mấy cái. Không nói thì 1. «cả hai mẫu» thì 0: không biết tổng tiền. */
export function depositQuantityFromText(raw: string): number {
  const text = String(raw ?? '').toLocaleLowerCase('vi-VN')
  if (/(?<![\p{L}\d.])(?:hai|ba|2|3)\s*mẫu|cả\s+(?:hai|ba|2|3)(?!\p{L})/iu.test(text)) return 0
  const words: Record<string, number> = { hai: 2, ba: 3, bốn: 4, năm: 5 }
  const match = text.match(
    /(?<![\p{L}\d.])(\d|hai|ba|bốn|năm)\s*(?:cái|chiếc|áo|đôi|bộ|quần|váy|đầm|túi|sản phẩm|sp|cai|chiec|doi)(?!\p{L})/iu
  )
  if (!match) return 1
  return words[match[1]] ?? (Number(match[1]) || 1)
}

function amountPhrase(price: number, tiers: DepositTiers): string {
  const deposit = depositFor(price, tiers)
  const percent = percentFor(price, tiers)
  return Math.round((price * percent) / 100) < deposit
    ? `cọc ${formatVnd(deposit)} (mức tối thiểu, vì ${percent}% chưa tới ${formatVnd(tiers.min)})`
    : `cọc ${percent}% là ${formatVnd(deposit)}`
}

/** Câu đưa cho AI: số tiền cọc đã tính sẵn. Không có mức cọc hoặc chưa rõ giá thì rỗng. */
export function depositPromptNote(input: {
  guidance: string | null | undefined
  deposit: DepositContext
  text: string
}): string {
  const tiers = depositTiersFromGuidance(input.guidance)
  const { prices, sku } = input.deposit
  // Khách nói về đơn đã đặt thì tiền cọc theo đơn, không theo giá mẫu.
  if (!tiers || !prices.length || /(?<!\p{L})(?:DH|ĐH)\s*\d{3,}/iu.test(input.text)) return ''
  const name = sku ? `mẫu ${sku}` : 'mẫu này'
  const tail = `Đọc đúng số này, không tự tính, không dùng tỷ lệ khác, không kể lại cả hai mức cọc. Khách đọc giá sau giảm trên web thì tính theo giá đó.`
  if (prices.length > 1) {
    const shown = prices.length <= 4 ? prices : [prices[0], prices[prices.length - 1]]
    const parts = shown.map(({ price, labels }) => {
      const label = labels.length && labels.length <= 4 ? ` (${labels.join(', ')})` : ''
      return `giá ${formatVnd(price)}${label} thì ${amountPhrase(price, tiers)}`
    })
    return `Nếu nhắc tiền cọc cho 1 sản phẩm ${name}, giá khác nhau theo màu hoặc size: ${parts.join('; ')}. Khách chưa chọn thì nói cả các mức này. ${tail}`
  }
  const price = prices[0].price
  const quantity = depositQuantityFromText(input.text)
  const many =
    quantity > 1
      ? ` Khách hỏi ${quantity} cái: tiền hàng ${formatVnd(price * quantity)}, ${amountPhrase(price * quantity, tiers)}.`
      : ''
  const sale = input.deposit.salePrice
  const saleNote = sale ? ` Khách nói giá sau giảm trên web ${formatVnd(sale)}: ${amountPhrase(sale, tiers)}, nói kèm số này.` : ''
  return `Nếu nhắc tiền cọc cho 1 sản phẩm này: ${sku ? `${name}, ` : ''}giá ${formatVnd(price)}, ${amountPhrase(price, tiers)}.${many}${saleNote} ${tail}`
}

const AMOUNT = String.raw`(\d{1,3}(?:\.\d{3})+)\s*(?:đ|₫|vnđ|vnd|đồng)`
const LEAD = String.raw`(?:(?:là|khoảng|tương đương|tức|bằng|số tiền)\s*|[(=:,]\s*)`
/** «cọc trước 30% (321.000đ)», «cọc 20% là 214.000đ», «cọc 224.000đ». */
const DEPOSIT_AMOUNT_RE = new RegExp(
  String.raw`(?:(?<!\d)(\d{1,2})\s*%([^%\d.;\n]{0,40}?)${LEAD}+|(?:cọc|chuyển trước|trả trước)\s*(?:trước\s*)?(?:tiền\s*)?${LEAD}*)${AMOUNT}`,
  'giu'
)
const NOT_DEPOSIT_GAP_RE = /giá|còn|nốt|phí|ship|tổng|thanh toán|đơn/iu

type Edit = { start: number; end: number; text: string }

function applyEdits(text: string, edits: Edit[]): string {
  return [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((out, edit) => out.slice(0, edit.start) + edit.text + out.slice(edit.end), text)
}

/** Soát số tiền cọc và tỷ lệ cọc AI viết ra. Sai với giá đang nói thì thay bằng số máy tính, đúng thì giữ nguyên từng chữ. */
export function finalizeDepositReply(input: {
  message: string
  guidance: string | null | undefined
  deposit: DepositContext | null | undefined
  customerText: string
}): string {
  const message = input.message
  const tiers = depositTiersFromGuidance(input.guidance)
  if (!tiers || !/cọc|chuyển trước|trả trước/iu.test(message)) return message
  // Đơn đã đặt: tiền cọc theo đơn, không theo giá mẫu đang xem.
  if (/(?:DH|ĐH)\s*\d{3,}|đã\s+(?:\p{L}+\s+){0,3}cọc/iu.test(message)) return message

  const claims = [...message.matchAll(DEPOSIT_AMOUNT_RE)]
    .filter((m) => !m[2] || !NOT_DEPOSIT_GAP_RE.test(m[2].replace(/giá trị (?:đơn )?hàng|giá trị đơn|trên giá(?: này| sau giảm(?: giá)?)?/giu, '')))
    .map((m) => {
      const end = (m.index ?? 0) + m[0].length
      const start = (m.index ?? 0) + m[0].lastIndexOf(m[3])
      return { start, end, from: m.index ?? 0, percent: m[1] ? Number(m[1]) : null, value: Number(m[3].replace(/\./g, '')) }
    })
    .filter((claim) => claim.value !== tiers.limit)

  const prices = input.deposit?.prices.map((item) => item.price) ?? []
  const web = input.deposit?.webPrice ?? null
  const quantity = depositQuantityFromText(input.customerText)
  const stated: number[] = []
  const rest: Array<{ start: number; end: number; value: number }> = []
  for (const m of message.matchAll(new RegExp(AMOUNT, 'giu'))) {
    const start = m.index ?? 0
    const value = Number(m[1].replace(/\./g, ''))
    if (claims.some((claim) => claim.start === start) || value < 50_000) continue
    const before = message.slice(Math.max(0, start - 32), start)
    if (web && value === web) {
      stated.push(value)
      continue
    }
    if (web && /gốc[^.;\d]*$/iu.test(before)) continue
    if (value === tiers.limit && /(?:dưới|từ|trên|mốc)\s*$/iu.test(before)) continue
    if (/(?:còn lại|nốt|còn)[^.;\d]*$/iu.test(before) && !prices.includes(value)) rest.push({ start, end: start + m[0].length, value })
    else if (!/(?:phí|ship|giảm|ưu đãi|tối thiểu)[^.;,\d]*$/iu.test(before)) stated.push(value)
  }
  const statedOnce = [...new Set(stated)]
  const base =
    statedOnce.length === 1 ? statedOnce[0] : prices.length === 1 && quantity === 1 ? prices[0] : null

  const known = [
    ...stated,
    ...rest.map((item) => item.value),
    ...(input.deposit?.threadAmounts ?? []),
    ...prices.flatMap((price) => [1, 2, 3, 4, 5].map((n) => price * n)),
  ]
  // Mẫu nói rõ giá ngay trong câu thì số cọc phải khớp đúng giá đó.
  const accepted = !web && statedOnce.length === 1 && !(quantity !== 1 || prices.length > 1) ? [statedOnce[0]] : known
  const matches = (value: number) => accepted.some((total) => Math.abs(depositFor(total, tiers) - value) <= 1_000)

  const edits: Edit[] = []
  const wrong = claims.filter((claim) => !matches(claim.value))
  const mentionsBothTiers = [tiers.below, tiers.from].every((percent) =>
    new RegExp(String.raw`(?<!\d)${percent}\s*%`).test(message)
  )
  let extra = ''
  if (base) {
    const deposit = depositFor(base, tiers)
    const percent = percentFor(base, tiers)
    for (const claim of wrong) {
      if (mentionsBothTiers && claim.percent !== null && claim.percent !== percent) {
        // «từ 1.400.000đ cọc 30% (321.000đ)»: tỷ lệ là của mốc kia nên chỉ bỏ số, rồi nói số đúng ở câu riêng.
        const percentEnd = message.indexOf('%', claim.from) + 1
        const close = message[claim.end] === ')' ? 1 : 0
        edits.push({ start: percentEnd, end: claim.end + close, text: '' })
        extra = ` Mẫu này giá ${formatVnd(base)} nên cọc ${formatVnd(deposit)} ạ.`
        continue
      }
      edits.push({ start: claim.start, end: claim.end, text: formatVnd(deposit) })
      for (const item of rest) {
        if (Math.abs(base - claim.value - item.value) <= 1_000) {
          edits.push({ start: item.start, end: item.end, text: formatVnd(base - deposit) })
        }
      }
    }
    if (!mentionsBothTiers && quantity === 1 && (prices.includes(base) || !prices.length)) {
      const hasAmount = claims.length > 0
      let fixedPercent = false
      for (const m of message.matchAll(/(?:cọc|chuyển trước|trả trước)[^.;\n%\d]{0,40}(?<!\d)(\d{1,2})\s*%/giu)) {
        if (Number(m[1]) === percent) continue
        const end = (m.index ?? 0) + m[0].length
        edits.push({
          start: end - m[0].length + m[0].lastIndexOf(m[1]),
          end,
          text: `${percent}%${hasAmount ? '' : ` (${formatVnd(deposit)})`}`,
        })
        fixedPercent = true
      }
      if (fixedPercent) {
        const limit = formatVnd(tiers.limit).replace(/\./g, '\\.')
        const condition = new RegExp(String.raw`(?:(đơn)(?: hàng)?\s+)?(?:giá\s+)?(?:từ|dưới)\s+${limit}(?:\s*trở lên)?`, 'giu')
        for (const m of message.matchAll(condition)) {
          const start = m.index ?? 0
          const opens = start === 0 || /[.!?\n]\s*$/.test(message.slice(0, start))
          edits.push({ start, end: start + m[0].length, text: `${opens ? 'Mẫu' : 'mẫu'} này giá ${formatVnd(base)}` })
        }
      }
    }
  }
  if (!edits.length) return message
  const fixed = applyEdits(message, edits)
  return extra ? `${fixed.trimEnd()}${/[.!?…]$/.test(fixed.trimEnd()) ? '' : '.'}${extra}` : fixed
}
