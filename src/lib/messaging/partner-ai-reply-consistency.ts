import { shopLeadDaysFromGuidance } from '@/lib/messaging/partner-ai-shop-answer-rules'

/**
 * Chốt lại tin AI của shop thời trang trước khi gửi: không nói «có sẵn» với hàng đặt,
 * nói rõ size kho ghi không đổi trả, và giữ một cách xưng hô khi khách chưa khai giới tính.
 */
export type CustomerAddress = 'anh' | 'chị'

const L = '[^\\p{L}\\p{N}]'

/** Shop hàng đặt (có ghi số ngày hàng về): «size 37 shop có sẵn» → «size 37 shop vẫn nhận đặt». */
export function rewriteReadyStockClaim(message: string, guidance: string | null | undefined): string {
  if (!shopLeadDaysFromGuidance(guidance)) return message
  return message.replace(/[^.!?\n]+[.!?\n]*/gu, (sentence) => {
    if (/(?:không|chưa|hàng|xem|phân biệt)\s+(?:\p{L}+\s+)?có\s+sẵn|có\s+sẵn\s+(?:không|ko|hay|tại|ở|để\s+gửi)|kiểm\s+tra[^,.]{0,20}có\s+sẵn/iu.test(sentence)) {
      return sentence
    }
    return sentence
      .replace(/((?:đúng|các|những)\s+(?:size|màu|mẫu))\s+có\s+sẵn/giu, '$1 shop có')
      .replace(
        /(?:(?:hiện\s+)?(?:đang|vẫn|còn)\s+|hiện\s+)?có\s+sẵn(?:\s+hàng)?(?=\s*(?:[.,;:!?)\n—–-]|$)|\s+(?:ạ|nhé|nha|rồi|cho|để\s+đặt|(?:anh|chị)\s+nhé)(?!\p{L}))/giu,
        'vẫn nhận đặt'
      )
      .replace(/vẫn nhận đặt\s+để\s+đặt/giu, 'vẫn nhận đặt')
      .replace(/(^|[^\p{L}])(c)ó\s+sẵn(?=\s)/giu, (_m, left: string, c: string) => `${left}${c}ó`)
  })
}

const NO_RETURN_RE =
  /không\s*(?:thể\s*|được\s*|chấp\s*nhận\s*|hỗ\s*trợ\s*|áp\s*dụng\s*|nhận\s*)*(?:đổi|trả(?!\s*(?:lại\s*)?(?:tiền\s*)?cọc)|hoàn|trao\s*đổi)/iu
const CUSTOM_SIZE_RE = /t[uù][yỳ]\s*chỉnh|tuỳ\s*chỉnh/iu

/** Size kho ghi không đổi trả: size tùy chỉnh, và size số/chữ chỉ có bản không đổi trả. */
export function noReturnSizesFromInventory(sizes: readonly string[] | null | undefined): {
  custom: boolean
  labels: string[]
} {
  const all = (sizes ?? []).map((size) => String(size ?? '').trim()).filter(Boolean)
  const plain = new Set(all.filter((size) => !NO_RETURN_RE.test(size)).map((size) => size.toUpperCase()))
  const labels = new Set<string>()
  let custom = false
  for (const size of all) {
    if (!NO_RETURN_RE.test(size)) continue
    const label = size.match(/^(?:(?:size|cỡ)\s*)?(\d{2}(?:[.,]5)?|\d?X{0,3}[SL]|M)(?![\p{L}\d]*\d)(?=\P{L}|không)/iu)?.[1]
    if (label) {
      if (!plain.has(label.toUpperCase())) labels.add(label.toUpperCase())
    } else if (CUSTOM_SIZE_RE.test(size)) custom = true
  }
  return { custom, labels: [...labels] }
}

export function noReturnSizesPromptNote(sizes: readonly string[] | null | undefined): string {
  const { custom, labels } = noReturnSizesFromInventory(sizes)
  const names = [...labels.map((label) => `size ${label}`), ...(custom ? ['size tùy chỉnh'] : [])]
  if (!names.length) return ''
  return `\n\n[Size không đổi trả]\n- Kho ghi ${names.join(', ')} của mẫu này không đổi trả được. Không tự mời và không tự nhắc các size này. Chỉ khi khách hỏi mẫu có size nào, hoặc chọn đúng size đó, thì nói rõ không đổi trả được và không hứa đổi size.`
}

/** AI nhắc tới size không đổi trả mà quên nói thì thêm một câu. */
export function appendNoReturnSizeNotice(message: string, sizes: readonly string[] | null | undefined): string {
  const { custom, labels } = noReturnSizesFromInventory(sizes)
  if ((!custom && !labels.length) || NO_RETURN_RE.test(message)) return message
  const named = labels.filter((label) =>
    new RegExp(`(?:^|${L})(?:size|sz|cỡ)\\s*${label}(?!\\s*[–—-]\\s*\\d)(?=${L}|$)`, 'iu').test(message)
  )
  const names = [...named.map((label) => `size ${label}`), ...(custom && CUSTOM_SIZE_RE.test(message) ? ['size tùy chỉnh'] : [])]
  if (!names.length) return message
  const body = message.trimEnd()
  const text = names.join(' và ')
  return `${body}${/[.!?]$/.test(body) ? '' : '.'} Riêng ${text} của mẫu này là hàng đặt riêng, không đổi trả được ạ.`
}

const SELF_VERB =
  'là|cao|nặng|năng|đi|mặc|mang|muốn|cần|mua|lấy|đặt|hay|hơi|toàn|thích|ở|xem|hỏi|chọn|chốt|đang|vừa|mới|đã|thường|thấy|tưởng|ko|không|chưa|xin|tự|bấm|gọi|cảm ơn|tầm|\\d{1,3}\\s*(?:kg|ký|kí|tuổi)'
const NOT_SELF = '(?!\\s+(?:ấy|ta|nhà|trai|gái|em|chồng|rể|dâu|hai|ba|bạn))'

/** Khách tự xưng «chị cao 1m55», «cho anh xem». «Chị ơi», «chị gửi em» là gọi shop nên bỏ qua. */
function selfAddressInText(raw: string): CustomerAddress | null {
  const text = String(raw ?? '').replace(/\[[^\]]*\]/g, ' ').normalize('NFC').toLocaleLowerCase('vi-VN')
  if (/(?:anh|chị)\s+ơi/u.test(text) || /(?:cho|giúp|gửi|với|của)\s+em(?!\s*(?:ơi|\p{L}+\s*ơi))(?=\P{L}|$)/u.test(text)) return null
  const found = new Set<CustomerAddress>()
  for (const who of ['anh', 'chị'] as const) {
    if (
      new RegExp(`(?:^|${L})${who}\\s+(?:${SELF_VERB})(?=${L}|$)`, 'u').test(text) ||
      new RegExp(`(?:^|${L})(?:cho|của|với|giúp|hộ|dùm|dum|tại)\\s+${who}${NOT_SELF}(?=${L}|$)`, 'u').test(text)
    ) {
      found.add(who)
    }
  }
  return found.size === 1 ? [...found][0] : null
}

/** «Anh» chỉ nước Anh, «anh em», «chị em», «anh/chị» không phải lời gọi khách. */
const ADDRESS_WORD_RE = new RegExp(
  `(?<![\\p{L}\\p{N}/])(?<!(?:phong\\s+cách|kiểu|dáng|nước|người|tiếng|gốc|chuẩn|đậm\\s+chất|quý)\\s+)(anh|chị)(?![\\p{L}\\p{N}]|\\s*/|\\s+(?:quốc|em|ấy|trai|gái)(?!\\p{L}))`,
  'giu'
)

function addressInShopText(raw: string): CustomerAddress | null {
  const found = new Set<string>()
  for (const match of String(raw ?? '').normalize('NFC').matchAll(ADDRESS_WORD_RE)) {
    found.add(match[1].toLocaleLowerCase('vi-VN'))
  }
  return found.size === 1 ? ([...found][0] as CustomerAddress) : null
}

function addressFromProduct(product: { name?: string | null; category_l1?: string | null } | null | undefined): CustomerAddress | null {
  const text = `${product?.name ?? ''} | ${product?.category_l1 ?? ''}`.normalize('NFC')
  if (/unisex|cặp đôi|đồ đôi/iu.test(text)) return null
  const male = /(?:^|\P{L})nam(?=\P{L}|$)/iu.test(text)
  const female = /(?:^|\P{L})nữ(?=\P{L}|$)/iu.test(text)
  return male === female ? null : male ? 'anh' : 'chị'
}

/** Khách chưa khai giới tính: theo lời khách tự xưng, rồi theo cách shop đang gọi, rồi theo sản phẩm. */
export function resolveCustomerAddress(input: {
  /** Cũ trước, mới sau. */
  messages: readonly { direction: string; body: string }[]
  latestCustomerMessage?: string | null
  product?: { name?: string | null; category_l1?: string | null } | null
}): CustomerAddress | null {
  const newestFirst = [...input.messages].reverse()
  const own = [
    input.latestCustomerMessage ?? '',
    ...newestFirst.filter((m) => m.direction === 'inbound').map((m) => m.body),
  ]
  for (const text of own) {
    const who = selfAddressInText(text)
    if (who) return who
  }
  for (const m of newestFirst) {
    const who = m.direction === 'outbound' ? addressInShopText(m.body) : null
    if (who) return who
  }
  return addressFromProduct(input.product)
}

export function applyCustomerAddress(message: string, who: CustomerAddress | null | undefined): string {
  if (!who) return message
  return message.normalize('NFC').replace(ADDRESS_WORD_RE, (word) =>
    word[0] === word[0].toLocaleUpperCase('vi-VN') ? who[0].toLocaleUpperCase('vi-VN') + who.slice(1) : who
  )
}

export function customerAddressPromptNote(who: CustomerAddress | null): string {
  return who ? `\n\n[Xưng hô] Cuộc chat này gọi khách là «${who}» trong mọi câu, không đổi giữa chừng.` : ''
}
