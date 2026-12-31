/**
 * Khách xin mẫu khác hoặc tìm loại hàng: đọc cả cuộc chat để biết khách cần gì, tìm theo đúng điều kiện,
 * bỏ mẫu đã gửi, rồi trả lời kèm câu khách hỏi. Phần này chỉ gồm luật và câu chữ;
 * đọc kho và gọi AI nằm ở partner-ai-product-list-run.ts.
 */
import type { Database, Json } from '@/types/database.types'
import { aiProductCardsFromPayload } from '@/lib/messaging/partner-ai-product-cards'

type InvRow = Database['public']['Tables']['messaging_partner_inventory']['Row']
export type ListLine = { direction: string; body: string; created_at: string; raw_payload: Json | null }
export type ListRow = Pick<InvRow, 'id' | 'sku' | 'name' | 'description' | 'material_note' | 'price_hint'> & {
  is_clearance?: boolean
  sizes_json?: unknown
  stock_note?: string | null
  category_l1?: string | null
  category_l2?: string | null
  category_l3?: string | null
}

export type ProductNeed = {
  /** `missing`: khách nói «áo này» mà chưa có mẫu nào. */
  kind: 'list' | 'missing'
  /** Chọn trong các mẫu vừa gửi: «áo nào phồng nhẹ». */
  amongSent: boolean
  queries: string[]
  gender: 'nam' | 'nữ' | 'trẻ em' | ''
  conditions: string[]
  size: string
  question: string
}

function plain(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

function skuKey(raw: string | null | undefined): string {
  return String(raw ?? '').replace(/[\s._-]+/g, '').toUpperCase()
}

/** Mã các mẫu shop đã gửi trong cuộc chat, và mã trong danh sách gần nhất. */
export function sentProductSkus(lines: ListLine[]): { all: Set<string>; lastList: string[] } {
  const all = new Set<string>()
  let lastList: string[] = []
  for (const line of lines) {
    if (line.direction !== 'outbound' || !line.raw_payload) continue
    const cards = aiProductCardsFromPayload(line.raw_payload)
    const looked = (line.raw_payload as { vision_candidates?: unknown }).vision_candidates
    const skus = [...cards, ...(Array.isArray(looked) ? (looked as Array<{ sku?: string | null }>) : [])]
      .map((c) => String(c?.sku ?? '').trim())
      .filter(Boolean)
    for (const sku of skus) all.add(skuKey(sku))
    if (skus.length > 1) lastList = skus
  }
  return { all, lastList }
}

/** Hàng thanh lý chỉ còn một size: size đó, hoặc null khi là hàng thường. */
export function clearanceOnlySize(row: Pick<ListRow, 'name' | 'sku' | 'is_clearance'>): string | null {
  const named = row.name.normalize('NFC').match(/^\s*sale\s+sốc\s+chỉ\s+size\s+([\p{L}\d.]+)/iu)?.[1]
  if (named) return named.toUpperCase()
  const coded = String(row.sku ?? '').match(/^[^/\s]+\/([^/]+)(?:\/|$)/)?.[1]
  if (coded) return coded.toUpperCase()
  return row.is_clearance ? '?' : null
}

/** Áo phao mặc ấm, không phải phao bơi; và hàng một size chỉ đưa lên khi đúng size của khách. */
export function tidyFashionList<T extends Pick<ListRow, 'name' | 'sku' | 'is_clearance'>>(
  rows: T[],
  input: { text: string; size?: string }
): T[] {
  const wantsFloat = /\bboi\b|cuu ho|cuu sinh|phao noi/.test(plain(input.text))
  const dry = wantsFloat
    ? rows
    : rows.filter((row) => !/phao\s*boi|ao boi phao|cuu ho|cuu sinh|luc noi|do boi/.test(plain(row.name)))
  const size = (input.size ?? '').trim().toUpperCase()
  const usual = dry.filter((row) => clearanceOnlySize(row) === null)
  const single = dry.filter((row) => clearanceOnlySize(row) !== null)
  const fits = size ? single.filter((row) => clearanceOnlySize(row) === size) : []
  /** Biết size mà hàng thanh lý khác size thì bỏ; chưa biết size thì để cuối. */
  return [...usual, ...fits, ...(size ? [] : single)]
}

/** Tin chỉ nêu loại hàng («quần jin», «áo gile nam»): đủ để tìm mẫu, không cần hỏi lại. */
export function textIsBareProductType(text: string): boolean {
  const t = plain(text.normalize('NFC')).replace(/[.!?,]+/g, ' ').trim()
  if (t.split(/\s+/).length > 7 || /\b(?:nay|nayf|do|kia|tren|gia|size|bao nhieu|con|mau nao)\b/.test(t)) return false
  return /^(?:(?:tim|can|mua|xem|cho|minh|toi|em|shop|co|muon|tu van)\s+){0,4}(?:mau\s+|kieu\s+|loai\s+)?(?:quan|ao|vay|dam|chan vay|giay|dep|sandal|boot|bot|tui|balo|vali|khan|mu|non|bo vest|vest|set)\s+\p{L}{2,}/u.test(t)
}

/** Shop vừa gửi nhiều mẫu, khách hỏi «có màu be không», «giá bao nhiêu»: hỏi các mẫu đó, không phải mẫu nói từ trước. */
export function asksAboutListJustSent(lines: ListLine[], text: string): boolean {
  const last = [...lines].reverse().find((line) => line.direction === 'outbound')
  if (!last?.raw_payload || aiProductCardsFromPayload(last.raw_payload).length < 2) return false
  const t = text.normalize('NFC')
  if (/(?<!\p{L})(?:này|đó|đấy|kia|ấy|trên|đầu|cuối|thứ|số)(?!\p{L})|\d\s*(?:kg|kí|ký|cm)|\dm\d|[a-z]{1,2}\d{4}/iu.test(t)) return false
  return /(?<!\p{L})(?:màu|mầu|giá|bao\s*nhiêu|chất\s*liệu|vải|size|sz|dài|ngắn|mỏng|dày|đắt|rẻ)(?!\p{L})/iu.test(t)
}

/** Khách tự nói size bằng chữ: «mình mặc L», «size XL». */
export function statedLetterSize(text: string): string {
  return (
    text
      .normalize('NFC')
      .match(/(?:size|sz|cỡ|mặc|side)\s*:?\s*(\d?x{0,4}[sml])(?![\p{L}\d])/iu)?.[1]
      ?.toUpperCase() ?? ''
  )
}

function lineForPrompt(line: ListLine): string {
  const cards = line.direction === 'outbound' && line.raw_payload ? aiProductCardsFromPayload(line.raw_payload) : []
  const names = cards.length
    ? ` [gửi ${cards.length} mẫu: ${cards.slice(0, 6).map((c) => `${c.sku ?? ''} ${c.name}`.trim().slice(0, 70)).join('; ')}]`
    : ''
  return `${line.direction === 'inbound' ? 'Khách' : 'Shop'}: ${line.body.replace(/\s+/g, ' ').trim().slice(0, 280)}${names}`
}

const NEED_SYSTEM = `Bạn đọc hội thoại giữa khách và shop thời trang bán online, rồi ghi lại khách đang cần xem mẫu gì. Chỉ trả về một JSON hợp lệ:
{"kind":"list","among_sent":false,"queries":["..."],"gender":"","conditions":["..."],"size":"","question":""}

- kind: "missing" khi khách nói «áo này», «mẫu này» mà trong hội thoại chưa có mẫu, ảnh hay loại hàng nào để biết là gì. Còn lại là "list".
- among_sent: true chỉ khi khách hỏi trong các mẫu shop vừa gửi, mẫu nào có đặc điểm gì («áo nào phồng nhẹ», «mẫu nào dài nhất»). Khách xin mẫu khác, mẫu thêm hoặc nhờ tư vấn chung thì false.
- queries: 1 đến 3 câu ngắn để tìm trong kho, mỗi câu gồm loại hàng, nam hay nữ, đặc điểm. Dùng cả điều khách nói từ trước: giới tính, dịp mặc, thời tiết, kiểu dáng, và loại hàng của mẫu đang nói nếu khách chỉ bảo «mẫu khác». Sửa lỗi gõ: «quần jin» là quần jean, «phso» là phao, «áo phao» là áo khoác phao mặc ấm. Loại hàng shop có thể ghi bằng từ khác thì thêm câu dùng từ đó. Không đưa cân nặng, giá, mã mẫu vào.
- Khách hỏi món mặc cùng mẫu đang nói («áo mặc cùng váy đó»): tìm món còn lại hợp với mẫu đó, không tìm lại chính loại của mẫu đó và không tìm bộ có sẵn.
- gender: "nam", "nữ", "trẻ em" hoặc "" khi không suy ra được từ lời khách, mẫu đang nói và các mẫu vừa gửi. Khách mua cho người khác thì lấy người mặc. Chưa biết thì để "" và queries không ghi nam hay nữ, không tự đoán.
- conditions: điều khách nói rõ mà mẫu phải có hoặc phải tránh, giữ nguyên ý khách, ví dụ "mỏng", "gót khoảng 3 cm", "màu kem hoặc be", "không làm từ da động vật", "ngắn hơn mẫu A1234", "dưới 1 triệu". Mẫu shop gửi mà khách chê thì ghi điều khách chê. Khách nói size M rộng quá thì ghi "có size nhỏ hơn M", chật thì "có size lớn hơn M". Không tự thêm.
- size: size chữ hoặc số khách nói mình mặc, không có thì "".
- question: câu khách hỏi kèm cần được trả lời, ví dụ "giá bao nhiêu", "có nhiều size không", "có đựng vừa laptop 15 inch không". Chỉ xin xem mẫu thì "".`

export function buildProductNeedPrompt(input: {
  anchor: Pick<ListRow, 'sku' | 'name' | 'price_hint'> | null
  lines: ListLine[]
  text: string
  profileGender: string | null
}): { system: string; user: string } {
  const anchor = input.anchor
    ? `Mẫu đang nói: ${[input.anchor.sku, input.anchor.name, input.anchor.price_hint].filter(Boolean).join(' — ')}`
    : 'Mẫu đang nói: chưa có'
  return {
    system: NEED_SYSTEM,
    user: `${anchor}${input.profileGender ? `\nKhách khai giới tính: ${input.profileGender === 'male' ? 'nam' : 'nữ'}` : ''}

Các tin gần nhất:
${input.lines.slice(-14).map(lineForPrompt).join('\n') || '(chưa có tin nào)'}

Tin mới của khách:
${input.text.trim().slice(0, 1000)}`,
  }
}

function objectFrom(text: string): Record<string, unknown> | null {
  const from = text.indexOf('{')
  const to = text.lastIndexOf('}')
  if (from < 0 || to <= from) return null
  try {
    const parsed: unknown = JSON.parse(text.slice(from, to + 1))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function strings(raw: unknown, max: number, len: number): string[] {
  return (Array.isArray(raw) ? raw : [])
    .map((v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, len) : ''))
    .filter(Boolean)
    .slice(0, max)
}

export function parseProductNeed(text: string): ProductNeed | null {
  const o = objectFrom(text)
  if (!o) return null
  const kind = o.kind === 'missing' ? 'missing' : 'list'
  const queries = strings(o.queries, 3, 160)
  if (kind === 'list' && !queries.length) return null
  const gender = o.gender === 'nam' || o.gender === 'nữ' || o.gender === 'trẻ em' ? o.gender : ''
  return {
    kind,
    amongSent: o.among_sent === true,
    queries,
    gender,
    conditions: strings(o.conditions, 6, 120),
    size: typeof o.size === 'string' ? o.size.trim().slice(0, 12) : '',
    question: typeof o.question === 'string' ? o.question.trim().slice(0, 200) : '',
  }
}

const GENDER_CLUE_RE =
  /(?<!\p{L})(?:nam|nữ|đàn\s+ông|phụ\s+nữ|con\s+trai|con\s+gái|bé|trẻ\s+em|chồng|vợ|bố|ba|mẹ|má|ông|bà|anh|chị|váy|đầm|cao\s+gót|áo\s+dài|bạn\s+(?:trai|gái))(?!\p{L})/iu

/** Không ai nói tới nam hay nữ thì tìm chung, không để AI tự đoán. */
export function needWithoutGuessedGender(need: ProductNeed, clues: string[]): ProductNeed {
  if (!need.gender || clues.some((text) => GENDER_CLUE_RE.test(text.normalize('NFC')))) return need
  const drop = (text: string) => text.normalize('NFC').replace(/(?<!\p{L})(?:nam|nữ)(?!\p{L})/giu, ' ').replace(/\s+/g, ' ').trim()
  return { ...need, gender: '', queries: [...new Set(need.queries.map(drop))].filter(Boolean) }
}

export const LIST_CANDIDATE_MAX = 32
export const LIST_PICK_MAX = 8

/** Mẫu để AI chọn: xen kẽ các lượt tìm, bỏ mẫu đã gửi, bỏ trùng tên. */
export function listCandidates<T extends ListRow>(input: {
  groups: T[][]
  sent: Set<string>
  anchorId: string | null
  need: ProductNeed
  text: string
}): T[] {
  const seen = new Set<string>()
  const mixed: T[] = []
  const longest = Math.max(0, ...input.groups.map((g) => g.length))
  for (let i = 0; i < longest; i += 1) {
    for (const group of input.groups) {
      const row = group[i]
      if (!row || row.id === input.anchorId || seen.has(row.id)) continue
      const name = plain(row.name).replace(/\s+/g, ' ').trim()
      if (seen.has(name)) continue
      if (!input.need.amongSent && input.sent.has(skuKey(row.sku))) continue
      seen.add(row.id).add(name)
      mixed.push(row)
    }
  }
  return tidyFashionList(mixed, {
    text: `${input.text} ${input.need.queries.join(' ')}`,
    size: input.need.size || statedLetterSize(input.text),
  }).slice(0, LIST_CANDIDATE_MAX)
}

function colorsOf(row: ListRow): string {
  try {
    const list: unknown = JSON.parse(String(row.stock_note ?? ''))
    return Array.isArray(list)
      ? list.map((c) => String((c as { name?: unknown })?.name ?? '').trim()).filter(Boolean).slice(0, 8).join('/')
      : ''
  } catch {
    return ''
  }
}

function candidateLine(row: ListRow): string {
  const sizes = Array.isArray(row.sizes_json) ? row.sizes_json.map((s) => String(s ?? '').trim()).filter(Boolean) : []
  const colors = colorsOf(row)
  return [
    String(row.sku ?? '').trim(),
    row.name.trim(),
    row.price_hint?.trim() ? `giá ${row.price_hint.trim()}` : '',
    sizes.length ? `size ${sizes.slice(0, 10).join('/')}` : '',
    colors ? `màu ${colors}` : '',
    row.material_note?.trim() ? `chất liệu ${row.material_note.replace(/\s+/g, ' ').trim().slice(0, 120)}` : '',
    row.description?.trim() ? row.description.replace(/\s+/g, ' ').trim().slice(0, 260) : '',
  ]
    .filter(Boolean)
    .join(' | ')
}

const PICK_SYSTEM = `Bạn là nhân viên shop thời trang bán online, chọn mẫu gửi cho khách và viết tin nhắn đi kèm. Chỉ trả về một JSON hợp lệ:
{"found":true,"picks":["mã"],"message":"..."}

Chọn mẫu:
- Chỉ chọn mã có trong danh sách. Đúng loại hàng và đúng giới tính khách cần, rồi mới xét từng điều kiện theo tên, màu, chất liệu, mô tả của mẫu.
- found: true khi có mẫu đáp ứng đủ các điều kiện; picks chỉ gồm các mẫu đó, 1 đến ${LIST_PICK_MAX} mã, hợp nhất đứng trước. Không thêm mẫu không đạt cho đủ số lượng.
- found: false khi không mẫu nào đủ điều kiện; picks là 1 đến 5 mẫu gần nhất, vẫn đúng loại hàng. Không có mẫu đúng loại hàng thì picks là [].
- Dữ liệu mẫu không ghi điều khách hỏi thì coi là chưa rõ, không coi là đạt.

Viết message, tiếng Việt, 2 đến 4 câu ngắn, xưng em, gọi khách là «anh/chị»:
- Trả lời câu khách hỏi kèm trước, chỉ theo dữ liệu mẫu trong danh sách. Hỏi giá thì viết đúng chữ {KHOANG_GIA} vào chỗ khoảng giá, không tự ghi số tiền. Hỏi size, màu thì nói các size, màu có trong những mẫu đã chọn; khách không hỏi thì không kể size, màu. Điều mẫu không ghi mà khách hỏi thì nói thông tin mẫu chưa ghi. Không dùng chữ «dữ liệu», «danh sách».
- found true: nói các mẫu này hợp ở điểm nào theo điều khách cần. found false: nói thẳng chưa thấy mẫu có đủ điều gì, và các mẫu gửi kèm gần nhất ở điểm nào.
- Câu cuối hỏi đúng một điều giúp chọn mẫu, ví dụ kiểu dáng hoặc màu khách thích. Chưa biết mẫu cho nam hay nữ thì hỏi điều đó. Điều khách đã nói rồi thì không hỏi lại.
- Không liệt kê tên từng mẫu vì khách thấy thẻ mẫu bên dưới, chỉ nhắc mã trong picks khi cần chỉ rõ một mẫu, tối đa 2 mã. Mẫu đang nói không nằm trong các mẫu gửi kèm. Không nhận xét vóc dáng, không nói khách mặc vừa size nào; khách có nêu chiều cao, cân nặng thì nói chọn được mẫu nào em tư vấn size theo mẫu đó. Không nói còn hàng, hết hàng, hàng có sẵn, giảm giá, giao trong mấy ngày. Không mời kết bạn Zalo. Không mở đầu bằng lời chào hay cảm ơn.`

export function buildProductPickPrompt(input: {
  need: ProductNeed
  anchor: Pick<ListRow, 'sku' | 'name' | 'description' | 'material_note' | 'price_hint'> | null
  candidates: ListRow[]
  lines: ListLine[]
  text: string
}): { system: string; user: string } {
  const { need, anchor } = input
  const wants = [
    `Tìm: ${need.queries.join('; ')}`,
    need.gender ? `Người mặc: ${need.gender}` : 'Người mặc: chưa biết nam hay nữ, chọn cả mẫu nam lẫn mẫu nữ và hỏi khách ở câu cuối',
    need.conditions.length ? `Điều kiện khách nói: ${need.conditions.join('; ')}` : 'Khách chưa nêu điều kiện riêng',
    need.size ? `Size khách mặc: ${need.size}` : '',
    need.question ? `Câu khách hỏi kèm: ${need.question}` : '',
  ].filter(Boolean)
  return {
    system: PICK_SYSTEM,
    user: `${wants.join('\n')}
${anchor ? `\nMẫu đang nói để so sánh: ${candidateLine(anchor as ListRow)}\n` : ''}
Các tin gần nhất:
${input.lines.slice(-6).map(lineForPrompt).join('\n') || '(chưa có tin nào)'}

Tin mới của khách: ${input.text.trim().slice(0, 1000)}

Danh sách mẫu ${need.amongSent ? 'shop vừa gửi và vài mẫu gần đó' : 'chưa gửi cho khách'}:
${input.candidates.map(candidateLine).join('\n')}`,
  }
}

function priceNumber(row: ListRow): number | null {
  const digits = String(row.price_hint ?? '').match(/\d{1,3}(?:[.,]\d{3})+/)?.[0]
  return digits ? Number(digits.replace(/\D/g, '')) : null
}

export function priceRangeText(rows: ListRow[]): string {
  const prices = rows.map(priceNumber).filter((n): n is number => n !== null && n > 0)
  if (!prices.length) return 'như trên thẻ mẫu'
  const money = (n: number) => `${n.toLocaleString('vi-VN').replace(/,/g, '.')}đ`
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  return low === high ? money(low) : `từ ${money(low)} đến ${money(high)}`
}

/** AI chỉ được chọn mã có trong danh sách; khoảng giá do máy tính từ đúng các mẫu được chọn. */
export function parseProductPick<T extends ListRow>(
  text: string,
  candidates: T[]
): { rows: T[]; message: string; found: boolean } | null {
  const o = objectFrom(text)
  const written = typeof o?.message === 'string' ? o.message.trim() : ''
  if (!o || written.length < 8 || written.length > 900) return null
  const bySku = new Map(candidates.map((row) => [skuKey(row.sku), row]))
  const rows = [...new Set(strings(o.picks, LIST_PICK_MAX, 128).map(skuKey))]
    .map((sku) => bySku.get(sku))
    .filter((row): row is T => Boolean(row))
  const range = priceRangeText(rows)
  const message = written
    .replace(/\{\s*KHOANG_GIA\s*\}/gi, range)
    .replace(/(?:trong\s+)?(?:khoảng|từ)\s+từ\s+(?=\d)/giu, 'từ ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
  /** Số tiền AI tự viết mà không phải giá mẫu nào được chọn: bỏ cả lượt, dùng cách cũ. */
  const known = new Set(rows.map(priceNumber))
  const said = [...message.matchAll(/\d{1,3}(?:\.\d{3})+(?=\s*(?:đ|vnđ|đồng))/giu)].map((m) => Number(m[0].replace(/\D/g, '')))
  if (said.some((n) => !known.has(n))) return null
  return { rows, message, found: o.found === true }
}

export function missingProductReply(): string {
  return 'Dạ anh/chị gửi giúp em ảnh, link hoặc mã của mẫu đang muốn mua để em xem đúng mẫu, báo giá và size cho anh/chị ạ. Chưa có mẫu cụ thể thì anh/chị nhắn loại hàng cần tìm, em gửi mẫu ngay.'
}
