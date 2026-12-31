import { normalizeCustomerMessageForInventorySearch } from '@/lib/messaging/partner-inventory-message-normalize'

/**
 * Khách hỏi giặt, vệ sinh, ủi: mẫu có ghi thì báo đúng câu ghi, không ghi thì hướng dẫn theo chất liệu
 * sao cho ít hỏng nhất (chủ shop chốt 2026-12-31), không đẩy khách qua Zalo.
 */
export type WashCareContext = {
  /** Các câu về giặt, vệ sinh có trong dữ liệu mẫu. Rỗng là chưa ghi. */
  stated: string
  /** Đang nói về đúng một mẫu. Chưa rõ mẫu thì xin mẫu, không được nói «mẫu này chưa ghi». */
  oneProduct: boolean
  /** Cách giặt an toàn theo chất liệu. Chưa rõ mẫu và khách không nói chất liệu thì null. */
  advice: MaterialCareAdvice | null
}

export type MaterialCareAdvice = {
  text: string
  /** Chất liệu dễ hỏng: AI không được bảo giặt máy. */
  noMachine?: boolean
  /** Da, lông thú: AI không được bảo giặt nước. */
  noWater?: boolean
}

type WashCareRow = {
  name?: string | null
  category_l1?: string | null
  description?: string | null
  consult_note?: string | null
  material_note?: string | null
  product_info_json?: unknown
}

type CareKind = 'machine' | 'hand' | 'dry' | 'water' | 'iron' | 'wipe' | 'easy' | 'durable'

const CARE_KINDS: Array<[CareKind, RegExp]> = [
  ['machine', /giặt[^.,;]{0,18}(?<!\p{L})máy|máy giặt/iu],
  ['hand', /giặt[^.,;]{0,18}(?<!\p{L})tay(?!\p{L})/iu],
  ['dry', /giặt (?:khô|hấp)/iu],
  ['water', /(?:giặt|rửa)\s+(?:với\s+|bằng\s+)?nước|(?:giặt|rửa)\s+(?!máy|tay|khô|hấp)(?:\p{L}+\s+)?(?:được|bình thường|thông thường|thoải mái|riêng|nhẹ)|(?:không|tránh|hạn chế)\s+(?:nên\s+)?giặt/iu],
  ['iron', /(?<!\p{L})ủi(?!\p{L})|là hơi/iu],
  ['wipe', /(?<!\p{L})lau(?!\p{L})|khăn (?:ẩm|mềm|khô)/iu],
  ['easy', /dễ (?:dàng )?(?:giặt|vệ sinh|bảo quản)/iu],
  ['durable', /(?:sau|qua) (?:nhiều lần |mỗi lần |khi )?giặt|(?:không|ít|hạn chế|đỡ) (?:lo )?(?:bị )?(?:bai|xù|phai|co rút|mất (?:phom|form|dáng))/iu],
]
/** Chi tiết khi giặt: phải đúng từng chi tiết có ghi, ghi «túi giặt» không có nghĩa là được khuyên «lộn trái». */
const CARE_DETAIL_RE =
  /nước (?:lạnh|ấm|nóng)|nhiệt độ thấp|lộn (?:mặt )?trái|(?<!\p{L})(?:phơi|sấy|ngâm|vắt)(?!\p{L})|túi giặt|(?:thuốc|chất) tẩy|chà mạnh/giu
const VAGUE_KINDS: ReadonlySet<string> = new Set(['iron', 'easy', 'durable'])

/** «Cotton giặt mềm», «denim giặt đá» là cách làm vải ở xưởng, không phải cách khách giặt. */
const FABRIC_FINISH_RE =
  /(?:xử lý|công nghệ|hiệu ứng|phong cách|kỹ thuật|đã qua|được|denim|jeans?)\s+(?:(?:được|đã|qua|xử lý)\s+)*giặt(?:\s+(?:nước|mềm|cát|đá|cũ|nhẹ|axit|enzym\p{L}*))?(?!\s+(?:máy|tay|khô))|giặt\s+(?:mềm|cát|đá|cũ|axit|enzym\p{L}*)/giu

const NOT_STATED_RE = /(?:chưa|không)\s+(?:\p{L}+\s+){0,3}?(?:ghi|dám|rõ|chắc|thấy|thông tin|hướng dẫn|dữ liệu)(?!\p{L})/iu

function careKinds(text: string): Set<string> {
  const clean = text.replace(FABRIC_FINISH_RE, ' ')
  return new Set<string>([
    ...CARE_KINDS.filter(([, re]) => re.test(clean)).map(([kind]) => kind),
    ...(clean.toLocaleLowerCase('vi-VN').match(CARE_DETAIL_RE) ?? []),
  ])
}

/** Có nói cách làm cụ thể, không chỉ khen «dễ giặt», «giữ form sau nhiều lần giặt». */
function saysHow(kinds: Set<string>): boolean {
  return [...kinds].some((kind) => !VAGUE_KINDS.has(kind))
}

/** Khách hỏi cách giặt, rửa, vệ sinh, ủi, bảo quản. Khách báo đã giặt rồi bị hỏng thì không vào đây. */
export function inboundTextAsksWashCare(raw: string): boolean {
  const text = normalizeCustomerMessageForInventorySearch(
    String(raw ?? '').replace(/\[[^\]]*\]/g, ' ').replace(/https?:\/\/\S+/gi, ' ')
  )
    .normalize('NFC')
    .toLowerCase()
  if (!text || text.length > 300) return false
  if (/(?<!\p{L})(?:đã|mới|vừa|da|moi|vua)\s+(?:giặt|giat)(?!\p{L})/u.test(text)) return false
  if (/(?<!\p{L})(?:giặt|giat)(?!\p{L})/u.test(text)) return true
  const folded = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
  if (/(?<!\p{L})rửa(?!\p{L})/u.test(text) || /\brua\s+(?:nuoc|duoc|dc)\b/.test(folded)) return true
  if (/(?<!\p{L})ủi(?!\p{L})/u.test(text)) return true
  return /\bcach (?:ve sinh|bao quan)\b|\b(?:ve sinh|bao quan)\s+(?:\S+\s+){0,3}?(?:sao|the nao|nhu nao|kieu gi)\b/.test(folded)
}

/** Các câu về giặt, vệ sinh mà dữ liệu mẫu có ghi. Câu nói cách làm đứng trước, câu chung chung đứng sau. */
export function statedWashCare(rows: WashCareRow[], extraText = ''): string {
  const raw = rows
    .flatMap((row) => [
      row.description,
      row.consult_note,
      row.product_info_json ? JSON.stringify(row.product_info_json) : '',
      row.material_note,
    ])
    .concat(extraText)
    .join('\n')
  const seen = new Set<string>()
  const methods: string[] = []
  const hints: string[] = []
  for (const part of raw.split(/\\[nr]|[\n|;"]|\.(?!\d)/)) {
    const sentence = part.replace(/^[-•\s]+|[\\\s]+$/g, '')
    const key = sentence.toLowerCase()
    if (!sentence || sentence.length > 240 || [...seen].some((old) => old.includes(key))) continue
    const kinds = careKinds(sentence)
    if (!kinds.size) continue
    seen.add(key)
    ;(saysHow(kinds) ? methods : hints).push(sentence)
  }
  let out = ''
  for (const sentence of [...methods, ...hints]) {
    const next = out ? `${out}. ${sentence}` : sentence
    if (next.length > 360) break
    out = next
  }
  return out
}

const LEATHER_RE = /(?<!giả )(?<!\p{L})da (?:thật|bò|cừu|dê|trâu|heo|lợn|lộn|nappa|cá sấu)|nubuck|(?:chất liệu|bằng) da(?! (?:PU|tổng hợp|nhân tạo|vegan))(?!\p{L})|(?:áo|quần|váy)(?: khoác)? da(?! (?:PU|tổng hợp|nhân tạo))(?!\p{L})/iu
const FAUX_LEATHER_RE = /(?<!\p{L})(?:da PU|PU|giả da|da (?:tổng hợp|nhân tạo|vegan|microfiber))(?!\p{L})/iu

/** Chất liệu dễ hỏng đứng trước: áo cotton lót lụa thì giặt theo lụa. */
const MATERIAL_CARE: Array<[RegExp, MaterialCareAdvice]> = [
  [/(?<!giả )lông (?:thú|chồn|cáo|thỏ)|(?<!giả )lông cừu thật/iu, { text: 'Đồ lông thú thì không giặt nước, giũ bụi, chải nhẹ theo chiều lông, bẩn nhiều thì mang tiệm giặt khô chuyên đồ lông.', noMachine: true, noWater: true }],
  [LEATHER_RE, { text: 'Đồ da thì không giặt nước, không giặt máy, lau bằng khăn mềm hơi ẩm rồi để khô nơi thoáng, tránh nắng gắt, bẩn nhiều thì mang tiệm chuyên giặt đồ da.', noMachine: true, noWater: true }],
  [FAUX_LEATHER_RE, { text: 'Chất da PU thì lau bằng khăn mềm hơi ẩm, để khô nơi thoáng, không giặt máy, không ngâm nước, không ủi nóng để tránh bong tróc.', noMachine: true, noWater: true }],
  [/lông (?:vũ|ngỗng|vịt)/iu, { text: 'Áo lông vũ thì giặt tay nhẹ với nước lạnh và ít nước giặt dịu nhẹ, không vắt xoắn, phơi nơi thoáng rồi vỗ cho lông tơi lại. Bẩn nhiều thì giặt khô ở tiệm.', noMachine: true }],
  [/(?<!\p{L})(?:len|cashmere|wool|dạ(?! hội))(?!\p{L})/iu, { text: 'Chất len dạ thì giặt khô là giữ phom tốt nhất. Giặt ở nhà thì giặt tay nhẹ nước lạnh, không vắt xoắn, phơi nằm ngang nơi thoáng để không giãn.', noMachine: true }],
  [/măng tô|vest|blazer|com ?lê|suit/iu, { text: 'Áo dáng đứng phom thì giặt khô là giữ phom tốt nhất. Giặt ở nhà thì giặt tay nhẹ nước lạnh, không vắt xoắn, treo móc phơi nơi râm mát.', noMachine: true }],
  [/(?<!như )(?<!giống )(?<!\p{L})(?:lụa|tơ tằm|silk|satin|voan|chiffon|ren|nhung)(?!\p{L})/iu, { text: 'Chất này mềm, dễ xước nên giặt tay nhẹ với nước lạnh và nước giặt dịu nhẹ, lộn trái, không ngâm lâu, không vắt xoắn, phơi nơi râm mát.', noMachine: true }],
  [/áo phao|khoác phao|khoác bông|áo bông|trần bông|chần bông/iu, { text: 'Áo phao bông thì giặt tay nhẹ là tốt nhất, giặt máy thì kéo khóa, lộn trái, cho vào túi giặt, để chế độ nhẹ với nước lạnh. Không vắt mạnh, phơi nơi thoáng rồi vỗ cho bông tơi đều.' }],
  [/đính (?:đá|cườm|hạt|ngọc|sequin)|kim sa/iu, { text: 'Mẫu có chi tiết đính nên lộn trái, giặt tay nhẹ với nước lạnh, không chà vào phần đính, phơi nơi râm mát.', noMachine: true }],
  [/denim|(?<!\p{L})jeans?(?!\p{L})|vải bò/iu, { text: 'Chất denim thì lộn trái, giặt riêng mấy lần đầu với nước lạnh, giặt máy để chế độ nhẹ, không dùng thuốc tẩy, phơi nơi râm mát để đỡ phai.' }],
  [/cotton|linen|(?<!\p{L})đũi(?!\p{L})|(?:áo|vải) thun/iu, { text: 'Chất cotton thì lộn trái, giặt máy chế độ nhẹ với nước lạnh, giặt riêng đồ đậm màu, không dùng thuốc tẩy, phơi nơi râm mát để đỡ co và phai.' }],
  [/polyester|nylon|spandex|sợi tổng hợp|vải gió|vải dù/iu, { text: 'Chất vải tổng hợp thì giặt máy chế độ nhẹ với nước lạnh được, không dùng nước nóng, không ủi nóng, phơi nơi thoáng.' }],
]

const SHOE_BAG_RE = /(?<!\p{L})(?:giày|dép|boot|bốt|sandal|guốc|túi (?:xách|đeo|tote|da|nữ|nam)|balo|ba lô|ví|cặp|vali|thắt lưng)(?!\p{L})/iu
const SUEDE_RE = /da lộn|nubuck/iu
const SHOE_BAG_LEATHER: MaterialCareAdvice = { text: 'Mẫu này thì lau bằng khăn mềm hơi ẩm rồi để khô nơi thoáng, không ngâm nước, không giặt máy, tránh nắng gắt để không nứt, bong.', noMachine: true, noWater: true }
const SHOE_BAG_SUEDE: MaterialCareAdvice = { text: 'Chất da lộn thì chải khô bằng bàn chải mềm theo một chiều, không ngâm nước, không giặt máy, lỡ ướt thì thấm khô rồi để nơi thoáng.', noMachine: true, noWater: true }
const SHOE_BAG_CLOTH: MaterialCareAdvice = { text: 'Phần vải thì giặt tay nhẹ bằng bàn chải mềm với nước lạnh, không ngâm lâu, không giặt máy để đế và keo không hỏng, phơi nơi thoáng, tránh nắng gắt.', noMachine: true }
const GARMENT_DEFAULT: MaterialCareAdvice = { text: 'Lần đầu nên lộn trái, giặt tay nhẹ hoặc cho vào túi giặt để máy chế độ nhẹ với nước lạnh, giặt riêng đồ đậm màu, không dùng thuốc tẩy, phơi nơi râm mát.' }

function adviceFromText(text: string, shoeOrBag: boolean): MaterialCareAdvice | null {
  if (shoeOrBag) {
    if (SUEDE_RE.test(text)) return SHOE_BAG_SUEDE
    if (LEATHER_RE.test(text) || FAUX_LEATHER_RE.test(text)) return SHOE_BAG_LEATHER
    return /vải|bông|canvas|cotton|lưới|len|nhung|lông/iu.test(text) ? SHOE_BAG_CLOTH : SHOE_BAG_LEATHER
  }
  return MATERIAL_CARE.find(([re]) => re.test(text))?.[1] ?? null
}

/** Cách giặt ít hỏng nhất theo chất liệu của mẫu. Tên và ô chất liệu đáng tin hơn mô tả nên xét trước. */
export function materialCareAdvice(row: WashCareRow): MaterialCareAdvice {
  const material = String(row.material_note ?? '').trim()
  const main = `${row.name ?? ''}. ${/^(?:nan|null|none|n\/a)$/i.test(material) ? '' : material}`
  const shoeOrBag = /giày|dép|túi|balo|ví/iu.test(row.category_l1 ?? '') || SHOE_BAG_RE.test(String(row.name ?? '').slice(0, 40))
  if (shoeOrBag) return adviceFromText(`${main}. ${row.description ?? ''}`, true) ?? SHOE_BAG_LEATHER
  return adviceFromText(main, false) ?? adviceFromText(String(row.description ?? ''), false) ?? (/phụ kiện|công nghệ|gia dụng|dã ngoại/iu.test(row.category_l1 ?? '') ? SHOE_BAG_LEATHER : GARMENT_DEFAULT)
}

/** Phần giặt của một lượt chat: câu mẫu có ghi và cách giặt theo chất liệu. */
export function buildWashCareContext(rows: WashCareRow[], customerText: string, extraText = ''): WashCareContext {
  if (rows.length === 1) {
    return { stated: statedWashCare(rows, extraText), oneProduct: true, advice: materialCareAdvice(rows[0]) }
  }
  const text = customerText.normalize('NFC')
  return { stated: '', oneProduct: false, advice: SHOE_BAG_RE.test(text) && !LEATHER_RE.test(text) && !/vải|nỉ|bông|lông|PU/iu.test(text) ? null : adviceFromText(text, SHOE_BAG_RE.test(text)) }
}

const FORBIDS_MACHINE_RE = /(?:không|tránh|hạn chế|đừng|chớ)\s+(?:nên\s+|được\s+|thể\s+)?(?:bỏ\s+)?(?:giặt\s+)?(?:bằng\s+)?máy/iu

/** Câu mẫu có ghi luôn thắng chất liệu: ghi giặt máy được thì không cấm giặt máy. */
function limitsFor(care: WashCareContext): { noMachine: boolean; noWater: boolean } {
  const kinds = careKinds(care.stated)
  const forbids = FORBIDS_MACHINE_RE.test(care.stated)
  const allowsMachine = kinds.has('machine') && !forbids
  return {
    noMachine: forbids || (!allowsMachine && Boolean(care.advice?.noMachine)),
    noWater: !allowsMachine && !kinds.has('hand') && Boolean(care.advice?.noWater),
  }
}

export function washCarePromptNote(care: WashCareContext | null): string {
  if (!care) return ''
  const how = saysHow(careKinds(care.stated))
  const rules: string[] = []
  if (care.stated) rules.push(`Dữ liệu mẫu ghi: «${care.stated}». Báo đúng ý đó trước, không nói trái câu này.`)
  if (care.advice) {
    rules.push(
      `${how ? 'Khách cần thêm thì khuyên theo chất liệu' : 'Chủ shop cho phép hướng dẫn theo chất liệu để đồ ít hỏng'}: ${care.advice.text}`
    )
  } else if (!care.stated) {
    rules.push('Chưa rõ mẫu và chất liệu: xin ảnh hoặc mã mẫu để hướng dẫn giặt đúng chất liệu.')
  }
  if (care.advice || care.stated) {
    rules.push(
      'Trả lời câu này trước, rồi mới tới ý khác. Nói 1–2 câu tự nhiên, trả lời thẳng điều khách hỏi (giặt máy được không, có phai, xù, mất phom không). Không nói «shop chưa ghi», không mời Zalo vì chuyện này. Giặt đúng cách thì đỡ phai, đỡ xù, không hứa chắc chắn.'
    )
  }
  return `

[Bắt buộc theo chủ shop: khách hỏi giặt, vệ sinh]
${rules.map((rule) => `- ${rule}`).join('\n')}`
}

function splitSentences(line: string): string[] {
  return line.match(/[^.!?]+(?:[.!?]+(?=\d)[^.!?]+)*[.!?]*\s*/gu) ?? [line]
}

const NEGATED_RE = /không|tránh|đừng|chớ|hạn chế|kiêng|chưa/iu

/** Bỏ lời khuyên dễ làm hỏng đồ và câu đẩy khách qua Zalo. Khách chưa được trả lời thì nói cách giặt máy đã chọn. */
export function finalizeWashCareReply(input: { message: string; care: WashCareContext | null | undefined }): string {
  const { message, care } = input
  if (!care || !/[ạđơưăâê]/iu.test(message)) return message
  const { noMachine, noWater } = limitsFor(care)
  const risky = (sentence: string) =>
    sentence.split(/[,;—]|\s(?:nhưng|vì|còn)\s|(?<!không|chẳng|đừng)\snên\s/iu).some((clause) => {
      if (NEGATED_RE.test(clause)) return false
      return (noMachine && /giặt[^.,;]{0,18}(?<!\p{L})máy|máy giặt/iu.test(clause)) || (noWater && /giặt (?:tay|nước|với nước)|ngâm/iu.test(clause))
    })
  const defers = (sentence: string) =>
    Boolean(care.advice || care.stated) &&
    /giặt|vệ sinh|bảo quản|xưởng|(?<!\p{L})ủi(?!\p{L})/iu.test(sentence) &&
    (/zalo/iu.test(sentence) || NOT_STATED_RE.test(sentence))
  const kept = message
    .split('\n')
    .map((line) =>
      splitSentences(line)
        .filter((sentence) => !risky(sentence) && !defers(sentence))
        .join('')
        .trim()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (splitSentences(kept).some((sentence) => saysHow(careKinds(sentence)))) return kept
  const how = saysHow(careKinds(care.stated))
  const lead = how
    ? `Dạ mẫu này ghi: ${care.stated}.`
    : care.advice
      ? `Dạ ${care.advice.text.charAt(0).toLocaleLowerCase('vi-VN')}${care.advice.text.slice(1, -1)} ạ.`
      : ''
  if (lead) return [lead, kept].filter(Boolean).join('\n')
  return kept || 'Dạ anh/chị gửi em ảnh hoặc mã mẫu, em hướng dẫn giặt đúng chất liệu ạ.'
}
