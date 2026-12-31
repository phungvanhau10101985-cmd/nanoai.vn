/**
 * Đọc ảnh khách gửi cho shop thời trang khi ảnh chưa khớp chắc mẫu nào:
 * ảnh chụp trang mẫu của shop, trang giỏ hàng, trang đơn hàng, Zalo báo đầy bạn bè, hay ảnh món đồ.
 * Phần này chỉ gồm luật và câu chữ; gọi AI đọc ảnh và tìm kho nằm ở partner-ai-shop-photo-run.ts.
 */
import { clearanceOnlySize } from '@/lib/messaging/partner-ai-product-list'

export type ShopPhotoKind =
  | 'product'
  | 'shop_page'
  | 'cart'
  | 'order'
  | 'zalo_full'
  | 'item_label'
  | 'other'

export type ShopPhotoBox = { top: number; left: number; bottom: number; right: number }

export type ShopPhotoReading = {
  kind: ShopPhotoKind
  /** Tên mẫu in trên ảnh chụp màn hình, rỗng khi ảnh không có chữ tên. */
  productName: string
  orderCode: string
  /** Khung ảnh món đồ trong ảnh chụp màn hình, tính theo phần nghìn. */
  box: ShopPhotoBox | null
}

const KINDS: ShopPhotoKind[] = ['product', 'shop_page', 'cart', 'order', 'zalo_full', 'item_label', 'other']

export const SHOP_PHOTO_READ_PROMPT = [
  'A customer sent this image to a Vietnamese fashion shop chat. Read it and return strict JSON only:',
  '{"kind":"","productName":"","orderCode":"","productBox":[top,left,bottom,right]}',
  'kind is exactly one of:',
  '"zalo_full": a Zalo screen saying a friend request cannot be sent because the friend list is full ("Danh sách bạn bè của người này đã đầy").',
  '"cart": a shopping cart or checkout page: a delivery address, ticked items, "Đặt hàng" button, order not placed yet.',
  '"order": an order that already exists: an order code such as DH1234, order detail, order list, delivery timeline, deposit confirmation email.',
  '"shop_page": a screenshot of a web page or app showing one product for sale (photo, name, price or buy buttons around it).',
  '"product": a photo of clothes, shoes, a bag or another item, without a web page around it.',
  '"item_label": a close-up of a label, size tag, printed number or a defect on an item the customer already holds.',
  '"other": anything else, such as a chat screenshot or a document.',
  'productName: the main product title printed on a shop_page or cart, copied exactly in full, else "".',
  'orderCode: only a code of the form DH plus digits, else "". A coupon such as WELCOME188 is not an order code.',
  'productBox: the box, in 0-1000 image coordinates, of the whole largest product photograph: from edge to edge of that photograph,',
  'keeping its own background and model, leaving out the status bar, page header, banners, thumbnails, text and buttons around it.',
  'Use [] when there is no product photograph.',
].join('\n')

function boxFromRaw(raw: unknown): ShopPhotoBox | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null
  const [top, left, bottom, right] = raw.map((v) => Math.min(1000, Math.max(0, Number(v))))
  if (![top, left, bottom, right].every((v) => Number.isFinite(v))) return null
  if (bottom - top < 80 || right - left < 80) return null
  return { top, left, bottom, right }
}

export function parseShopPhotoReading(text: string): ShopPhotoReading | null {
  const body = String(text ?? '')
  const from = body.indexOf('{')
  const to = body.lastIndexOf('}')
  if (from < 0 || to <= from) return null
  try {
    const o = JSON.parse(body.slice(from, to + 1)) as Record<string, unknown>
    const kind = KINDS.find((k) => k === String(o.kind ?? '').trim())
    if (!kind) return null
    const code = String(o.orderCode ?? '').trim().toUpperCase().match(/^#?(DH\d{3,10})$/)?.[1] ?? ''
    return {
      kind,
      productName: String(o.productName ?? '').replace(/\s+/g, ' ').trim().slice(0, 240),
      orderCode: code,
      box: boxFromRaw(o.productBox),
    }
  } catch {
    return null
  }
}

/** Khung cắt theo điểm ảnh; null khi khung gần bằng cả ảnh, cắt cũng không khác gì. */
export function cropRectForBox(
  box: ShopPhotoBox | null,
  width: number,
  height: number
): { left: number; top: number; width: number; height: number } | null {
  if (!box || width < 40 || height < 40) return null
  const left = Math.floor((box.left / 1000) * width)
  const top = Math.floor((box.top / 1000) * height)
  const w = Math.min(width - left, Math.ceil(((box.right - box.left) / 1000) * width))
  const h = Math.min(height - top, Math.ceil(((box.bottom - box.top) / 1000) * height))
  if (w < 60 || h < 60) return null
  if (w * h > width * height * 0.92) return null
  return { left, top, width: w, height: h }
}

export type ShopPhotoCandidate = {
  inventoryId: string
  name: string
  sku: string | null
  image_url: string
  product_url?: string
  price_hint?: string
  score?: number
}

/** `page`, `name`: chắc chắn đúng mẫu. `shape`: chỉ giống về hình, phải hỏi lại khách. */
export type ShopPhotoMatch = 'page' | 'name' | 'shape'

/** Sắp theo giới tính có thể đẩy mẫu giống nhất xuống dưới: đủ giống để chốt thì đưa lên đầu. */
export function strongestPhotoMatchFirst<T extends ShopPhotoCandidate>(list: T[], lockScore = 0.86): T[] {
  const best = list.reduce<T | null>((top, c) => ((c.score ?? 0) > (top?.score ?? 0) ? c : top), null)
  return best && best !== list[0] && (best.score ?? 0) >= lockScore ? [best, ...list.filter((c) => c !== best)] : list
}

/** Gộp hai lượt tìm (cả ảnh, và ảnh đã cắt đúng món đồ): mỗi mẫu lấy điểm cao hơn, giống nhất đứng trước. */
export function mergePhotoCandidates<T extends ShopPhotoCandidate>(whole: T[], cropped: T[]): T[] {
  const best = new Map<string, T>()
  for (const c of [...whole, ...cropped]) {
    const seen = best.get(c.inventoryId)
    if (!seen || (c.score ?? 0) > (seen.score ?? 0)) best.set(c.inventoryId, c)
  }
  return [...best.values()].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
}

function skuKey(raw: string | null | undefined): string {
  return String(raw ?? '').replace(/[\s._-]+/g, '').toUpperCase()
}

/** Khách chụp chính trang mẫu đang mở: điểm mẫu đó được thấp hơn mẫu đầu bao nhiêu mà vẫn tin trang. */
const PAGE_GAP_SCREENSHOT = 0.1
const PAGE_GAP_PHOTO = 0.05
/** Ảnh cắt luôn cho điểm cao hơn ảnh nguyên, nên cần cao hơn 0,86 và phải hơn hẳn mẫu thứ hai. */
const SHAPE_LOCK_SCORE = 0.88
const SHAPE_LOCK_GAP = 0.02
/** Có câu hỏi kèm ảnh thì trả lời luôn theo mẫu giống nhất, miễn đủ giống. */
const SHAPE_WITH_QUESTION_SCORE = 0.8
/** Dưới mức này không dám hỏi «có phải mẫu này không», chỉ nói chưa thấy đúng mẫu. */
export const PHOTO_CLOSEST_ASK_SCORE = 0.78
const PHOTO_CLOSEST_KEEP_SCORE = 0.7

export type ShopPhotoPick<T extends ShopPhotoCandidate> = {
  /** Đủ căn cứ để tư vấn thẳng mẫu này. */
  picked: T | null
  match: ShopPhotoMatch | null
  /** Mẫu giống nhất khi chưa đủ căn cứ. */
  closest: T | null
}

export function pickShopPhotoProduct<T extends ShopPhotoCandidate>(input: {
  kind: ShopPhotoKind
  /** Giống nhất đứng trước. */
  candidates: T[]
  /** Mẫu của trang khách đang mở, nếu có. */
  page: T | null
  /** Mẫu có đúng tên in trên ảnh, nếu có. */
  named: T | null
  hasProductPhoto: boolean
  hasQuestion: boolean
}): ShopPhotoPick<T> {
  const { candidates, page, named } = input
  const top = candidates[0] ?? null
  const topScore = top?.score ?? 0
  const screenshot = input.kind === 'shop_page' || input.kind === 'cart'
  if (named) return { picked: named, match: 'name', closest: null }
  if (page) {
    const found = candidates.find((c) => skuKey(c.sku) === skuKey(page.sku)) ?? null
    const gap = topScore - (found?.score ?? 0)
    if (!input.hasProductPhoto && screenshot) return { picked: page, match: 'page', closest: null }
    if (found && screenshot && gap <= PAGE_GAP_SCREENSHOT) return { picked: found, match: 'page', closest: null }
    if (found && gap <= PAGE_GAP_PHOTO) {
      return (found.score ?? 0) >= 0.8
        ? { picked: found, match: 'page', closest: null }
        : { picked: null, match: null, closest: found }
    }
  }
  if (!top) return { picked: null, match: null, closest: null }
  const lead = topScore - (candidates[1]?.score ?? 0)
  if (topScore >= SHAPE_LOCK_SCORE && lead >= SHAPE_LOCK_GAP) return { picked: top, match: 'shape', closest: null }
  if (input.hasQuestion && topScore >= SHAPE_WITH_QUESTION_SCORE) return { picked: top, match: 'shape', closest: null }
  if (topScore < PHOTO_CLOSEST_KEEP_SCORE) return { picked: null, match: null, closest: null }
  /** Hàng thanh lý chỉ còn một size mà hàng thường giống gần bằng thì nói mẫu hàng thường. */
  const isSingleSize = (c: T) => clearanceOnlySize({ name: c.name, sku: c.sku ?? '' }) !== null
  const usual = isSingleSize(top)
    ? candidates.find((c) => !isSingleSize(c) && topScore - (c.score ?? 0) <= SHAPE_LOCK_GAP * 2)
    : null
  return { picked: null, match: null, closest: usual ?? top }
}

function plainWords(raw: string): string[] {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/** Đầu tên mẫu để tìm trong kho. Tên trên ảnh hay bị cắt bằng dấu ba chấm. */
export function productNameHead(name: string): string | null {
  const clean = name.replace(/(?:\.{2,}|…).*$/u, '').replace(/^[^|]{0,24}\|\s*/u, '').trim()
  const words = clean.split(/\s+/).filter(Boolean)
  if (words.length < 5) return null
  return words.slice(0, 8).join(' ')
}

/** Tên trong kho có đúng là tên in trên ảnh không: gần như mọi chữ đọc được phải nằm trong tên kho, đúng thứ tự đầu. */
export function sameProductName(read: string, stored: string): boolean {
  const a = plainWords(read.replace(/(?:\.{2,}|…).*$/u, '').replace(/^[^|]{0,24}\|\s*/u, ''))
  const b = plainWords(stored)
  /** Tên bị cắt giữa chữ («Dáng Ng...»): chữ cuối chỉ cần là đầu của một chữ trong tên kho. */
  if (/\.{2,}|…/.test(read) && a.length > 5 && !b.includes(a[a.length - 1]) && b.some((w) => w.startsWith(a[a.length - 1]))) a.pop()
  if (a.length < 5 || b.length < 5) return false
  const head = Math.min(5, a.length)
  if (a.slice(0, head).join(' ') !== b.slice(0, head).join(' ')) return false
  const have = new Set(b)
  return a.slice(0, b.length).filter((w) => have.has(w)).length / Math.min(a.length, b.length) >= 0.9
}

/** Đường dẫn trang mẫu khách đang mở, dùng khi địa chỉ khung chat không ghi mã mẫu. */
export function pageProductSlugFromLandingUrl(url: string | null | undefined): string | null {
  try {
    const page = new URL(String(url ?? ''), 'https://x.invalid').searchParams.get('embed_page')
    const slug = page ? new URL(page).pathname.match(/^\/products\/([\w%.-]{6,200})\/?$/)?.[1] : null
    return slug ? decodeURIComponent(slug).toLowerCase() : null
  } catch {
    return null
  }
}

/** Chữ trên ảnh là trang giỏ hàng hay đặt hàng, chưa có mã đơn. Mã giảm giá như WELCOME188 không phải mã đơn. */
export function ocrLooksLikeCheckoutPage(ocr: string): boolean {
  const t = String(ocr ?? '').normalize('NFC')
  if (/(?<![\p{L}\d])[DĐ]H\s?\d{3,}/iu.test(t)) return false
  const signs = [
    /địa\s*chỉ\s*giao\s*hàng/iu,
    /thêm\s*địa\s*chỉ\s*mới/iu,
    /giỏ\s*hàng\s*(?:của\s*bạn|\(?\d|\n)/iu,
    /xóa\s*tất\s*cả/iu,
    /mã\s*giảm\s*giá|chọn\s*mã/iu,
    /tổng\s*thanh\s*toán/iu,
    /phương\s*thức\s*thanh\s*toán/iu,
    /mua\s*sắm\s*tiếp/iu,
  ]
  return signs.filter((re) => re.test(t)).length >= 2
}

/** Tên mẫu gọn để nói trong câu. */
export function shortProductName(name: string): string {
  const head = name.split(/\s+[—–|-]\s+|,/u)[0].replace(/\s+/g, ' ').trim()
  const words = head.split(' ')
  return words.length > 10 ? words.slice(0, 10).join(' ') : head
}

function capital(word: string): string {
  return word.charAt(0).toLocaleUpperCase('vi-VN') + word.slice(1)
}

/** Ảnh chưa chắc đúng mẫu: nói mẫu giống nhất, hỏi lại, rồi vài mẫu tương tự. */
export function buildClosestPhotoReply(input: {
  closest: Pick<ShopPhotoCandidate, 'name' | 'sku' | 'price_hint'>
  address: string
  hasSimilar: boolean
  hasQuestion: boolean
}): string {
  const { address, closest } = input
  const sku = closest.sku?.trim()
  const price = closest.price_hint?.trim()
  const lines = [
    `Em thấy ảnh giống mẫu ${shortProductName(closest.name)}${sku ? ` (mã ${sku})` : ''} nhất${price ? `, giá ${price}` : ''}. Có phải mẫu này không ạ?`,
  ]
  if (input.hasQuestion) lines.push(`${capital(address)} xác nhận giúp em, em trả lời tiếp câu ${address} vừa hỏi ạ.`)
  if (input.hasSimilar) lines.push(`Em gửi kèm vài mẫu tương tự để ${address} so thêm.`)
  return lines.join(' ')
}

/** Câu mở đầu khi tư vấn mẫu nhận ra bằng hình. */
export function shapeMatchOpening(name: string | null | undefined, sku: string | null | undefined): string {
  const label = [shortProductName(String(name ?? '')), sku?.trim() ? `(mã ${sku.trim()})` : ''].filter(Boolean).join(' ')
  return label ? `Em thấy ảnh giống mẫu ${label} nhất, đúng mẫu này không ạ?` : ''
}

/** Tin ảnh này được nhận ra bằng hình, chưa có mã hay tên trên ảnh. */
export function photoMatchedByShape(raw: unknown): boolean {
  const o = raw as { photo_match?: unknown; page_context?: { source?: unknown } } | null
  if (!o || typeof o !== 'object') return false
  if (o.photo_match) return o.photo_match === 'shape'
  return o.page_context?.source === 'image_visual_lock'
}

/** `asked`: đủ giống để shop đã hỏi «có phải mẫu này không». */
export type ClosestPhotoRef = { sku: string; name: string; question: string; asked: boolean }

/** Mẫu giống nhất mà shop vừa hỏi lại khách, chỉ tính tin shop gần nhất. */
export function closestPhotoAwaitingAnswer(
  prior: Array<{ direction: string; raw_payload?: unknown }>
): ClosestPhotoRef | null {
  const last = [...prior].reverse().find((line) => line.direction === 'outbound')
  const saved = (
    last?.raw_payload as { vision_closest?: { sku?: unknown; name?: unknown; question?: unknown; asked?: unknown } } | null | undefined
  )?.vision_closest
  return typeof saved?.sku === 'string' && saved.sku.trim()
    ? {
        sku: saved.sku.trim(),
        name: typeof saved.name === 'string' ? saved.name : '',
        question: typeof saved.question === 'string' ? saved.question : '',
        asked: saved.asked === true,
      }
    : null
}

/** «đúng rồi», «phải ạ»: khách xác nhận đúng mẫu shop vừa hỏi. */
export function textConfirmsClosestPhoto(text: string): boolean {
  return /^\s*(?:dạ\s+|vâng\s+|ừ+m?\s+)?(?:(?:đúng|phải|chuẩn|chính\s+xác)(?:\s+(?:rồi|vậy|nó|mẫu|cái|đôi|chiếc|này|đó|đấy|là))*|vâng|dạ|ừ+m?|ok|oke|yes)(?:\s+(?:ạ|a|em|shop|nhé|nha|đó|đấy))*\s*[.!]*\s*$/iu.test(
    text.normalize('NFC')
  )
}

/** Khách gửi ảnh rồi nhắn tiếp trước khi shop trả lời, và ảnh đó chỉ nhận ra bằng hình. */
export function unansweredShapePhoto(prior: Array<{ direction: string; raw_payload?: unknown }>): boolean {
  const last = [...prior].reverse().find((line) => {
    return line.direction === 'outbound' || Boolean((line.raw_payload as { guest_media?: unknown } | null)?.guest_media)
  })
  return last?.direction === 'inbound' && photoMatchedByShape(last.raw_payload)
}

/** Mẫu nhận ra bằng hình: câu hỏi xác nhận do hệ thống thêm ở đầu, AI không viết lại. */
export function shapeMatchPromptNote(raw: unknown): string {
  return photoMatchedByShape(raw)
    ? `

[Ảnh khách vừa gửi] Shop nhận ra mẫu này theo hình. Hệ thống tự thêm ở đầu câu trả lời: tên, mã mẫu và câu hỏi đúng mẫu này không. Không hỏi lại điều đó, không viết «đúng mẫu trong ảnh», không nhắc lại nguyên tên mẫu ở câu đầu.`
    : ''
}

/** Khách bảo không phải mẫu đó. */
export function textRejectsClosestPhoto(text: string): boolean {
  return /(?<!\p{L})(?:không|ko|k|kg|hông|hem|chưa)\s*(?:phải|đúng)(?!\p{L})|(?<!\p{L})(?:sai|nhầm)\s*(?:mẫu|rồi|mã)|(?<!\p{L})khác\s+(?:mẫu|hẳn|nhau)/iu.test(
    text.normalize('NFC')
  )
}

/** Dặn AI khi khách hỏi tiếp về ảnh mà shop mới nhận ra mẫu giống nhất. */
export function closestPhotoPromptNote(raw: unknown): string {
  const saved = (raw as { photo_closest?: { sku?: unknown; name?: unknown; question?: unknown } } | null)?.photo_closest
  if (typeof saved?.sku !== 'string' || !saved.sku) return ''
  const label = [saved.sku, typeof saved.name === 'string' ? saved.name : ''].filter(Boolean).join(' — ')
  return `

[Ảnh khách vừa gửi] Mẫu giống ảnh nhất trong shop: ${label}
- Câu khách vừa nhắn là hỏi về món trong ảnh. Trả lời theo mẫu ${saved.sku} và nêu rõ tên kèm mã ngay câu đầu, để khách biết đang nói mẫu nào.
- Không nói chưa xem được ảnh, không bảo khách gửi lại ảnh, tên hoặc mã.
- Shop chưa chắc chắn đúng mẫu, nên không viết «đúng mẫu trong ảnh». Khách chưa xác nhận mẫu thì câu đầu viết «Mẫu giống ảnh nhất bên em là …»; khách vừa xác nhận thì không cần.${
    typeof saved.question === 'string' && saved.question
      ? `\n- Khách đã hỏi kèm ảnh: «${saved.question}». Khách vừa xác nhận mẫu hoặc chưa được trả lời thì trả lời luôn câu này.`
      : ''
  }`
}

/** Ảnh không phải ảnh mẫu mà khách có nhắn kèm câu hỏi: để AI trả lời câu đó. */
export function photoKindPromptNote(raw: unknown): string {
  const kind = (raw as { photo_kind?: unknown } | null)?.photo_kind
  if (kind !== 'item_label' && kind !== 'other') return ''
  return `

[Ảnh khách vừa gửi] ${
    kind === 'item_label'
      ? 'Ảnh chụp nhãn, tem hoặc chỗ lỗi trên món khách đang có.'
      : 'Ảnh không chụp mẫu nào của shop (ví dụ ảnh chụp cuộc chat, giấy tờ).'
  } Trả lời đúng câu khách nhắn kèm ảnh, không gửi mẫu tương tự, không nói mẫu nào giống ảnh. Chưa đủ thông tin thì hỏi đúng một điều còn thiếu.`
}

export type ShopPhotoNotice = 'zalo_full' | 'cart' | 'item_label' | 'item_defect' | 'other'

/** Khách báo món đang cầm bị lỗi, chưa nói đơn nào. */
export function captionReportsDefect(caption: string): boolean {
  const t = caption.normalize('NFC')
  if (/\bDH\s*\d{3,}|\d{9,}/i.test(t)) return false
  return /(?<!\p{L})(?:lỗi|loi|rách|bung|sứt|hỏng|hư|ố|bẩn|bong|tróc|gãy|thủng|đứt|phai|sờn|lem)(?!\p{L})/iu.test(t)
}

/** Ảnh không phải ảnh mẫu: trả lời đúng việc trong ảnh, không gửi mẫu tương tự. */
export function buildShopPhotoNotice(input: {
  kind: ShopPhotoNotice
  address: string
  zaloDial: string | null
  productName?: string
  /** Shop vừa gửi đúng câu này rồi. */
  alreadySaid?: boolean
}): string {
  const { address } = input
  const Cap = capital(address)
  if (input.kind === 'zalo_full') {
    if (input.alreadySaid) {
      return `Em nhận được ảnh rồi ạ. ${Cap} để lại số điện thoại ở đây giúp em, trong giờ hành chính nhân viên nhắn Zalo cho ${address} trước ạ.`
    }
    const direct = input.zaloDial ? `mở Zalo số ${input.zaloDial} rồi bấm Nhắn tin` : 'mở Zalo của shop rồi bấm Nhắn tin'
    return `Dạ danh sách bạn bè Zalo của shop đang đầy nên chưa kết bạn được ạ. ${Cap} không cần kết bạn, cứ ${direct} là shop nhận được. Hoặc ${address} để lại số điện thoại ở đây, trong giờ hành chính nhân viên nhắn Zalo cho ${address} trước ạ.`
  }
  if (input.kind === 'cart') {
    const item = input.productName ? ` mẫu ${shortProductName(input.productName)}` : ''
    return `Ảnh ${address} gửi là trang giỏ hàng${item}, nên đơn chưa đặt xong ạ. ${Cap} kiểm tra lại màu, size, địa chỉ rồi kéo xuống cuối trang bấm Đặt hàng. Khi web hiện mã đơn dạng DH kèm bước chuyển cọc là đã đặt được.\n\n${Cap} đã bấm Đặt hàng rồi thì nhắn em mã đơn hoặc số điện thoại đặt hàng để em tra giúp ạ.`
  }
  if (input.kind === 'item_label') {
    return `Em nhận được ảnh chụp trên món hàng rồi ạ. ${Cap} cần em giúp gì với món này, bị chật, rộng hay hàng có lỗi ạ? ${Cap} nhắn kèm mã đơn hoặc số điện thoại đặt hàng để em tra đơn giúp ${address}.`
  }
  if (input.kind === 'item_defect') {
    return `Dạ em xem ảnh rồi ạ, em xin lỗi vì món hàng ${address} nhận bị như vậy. ${Cap} nhắn giúp em mã đơn hoặc số điện thoại đặt hàng, em tra đơn rồi hướng dẫn ${address} cách xử lý ạ.`
  }
  return `Em nhận được ảnh rồi ạ. ${Cap} cần em xem giúp phần nào trong ảnh, ${address} nhắn em một câu là em trả lời ngay ạ.`
}
