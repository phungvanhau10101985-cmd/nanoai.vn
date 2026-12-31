import { zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import { foldOrderText, inboundTextDoubtsDeposit } from '@/lib/messaging/partner-ai-order-ask-scope'
import { customerAddressWord } from '@/lib/messaging/partner-ai-order-request'

/**
 * Khách hỏi chính sách: máy chọn đúng các câu trong ô ngữ cảnh shop đưa cho AI đọc lại.
 * Mọi con số, đường dẫn đều nằm trong ô đó để chủ shop tự sửa. Ô không ghi thì không thêm gì.
 */
export type ShopPolicyTopic = 'exchange' | 'deposit_doubt' | 'address' | 'urgent' | 'try_on' | 'in_stock' | 'shipping_fee' | 'sale' | 'hours'

const NO = '(?:khong|khg|ko|kg|k|hong|hok|chua)'
const TOPIC_RES: Array<[ShopPolicyTopic, RegExp]> = [
  [
    'exchange',
    new RegExp(
      `\\bdoi (?:size|tra|hang|lai|dc|duoc)\\b|\\b(?:duoc|dc|cho|co) doi\\b|\\b${NO} vua\\b.{0,30}\\b(?:doi|tra|sao|the nao|nhu nao)\\b|\\bdoi (?:sang|qua) (?:size )?(?:\\d|(?:xs|s|m|l|x+l)\\b)`
    ),
  ],
  [
    'address',
    /\b(?:dia chi|cua hang|shop|ben (?:em|minh|ban)|kho)\b.{0,18}\b(?:o dau|cho nao|cho xem)\b|\b(?:xin|co|cho|gui)\b.{0,14}\bdia chi\b|\bdia chi (?:shop|cua hang|ben|o dau|cua shop)\b|^\s*dia chi\s*\??$|\b(?:den|qua|ghe|ra) (?:tan noi |truc tiep |shop |cua hang )?(?:xem|mua|lay|chon|thu)\b|\bxem truc tiep\b|\boffline\b|\bcua hang\b|\bshowroom\b/,
  ],
  [
    'urgent',
    /\bgap\b(?! (?:nguoi|nhan vien|shop|gon|truc|ai|doi))|\b(?:giao|ship|gui|di don|lay|co) (?:hang )?(?:nhanh|som|lien|ngay)\b|\bnhanh nhat\b|\bkip\b|\bhoa toc\b|\blau (?:qua|the|vay)\b|\btrong ngay\b|\b(?:hom nay|ngay mai|mai) (?:co|nhan|giao|lay|can)\b|\btrong ngay mai\b/,
  ],
  ['in_stock', /\bco san\b|\bsan hang\b|\bhang san\b/],
  [
    'shipping_fee',
    /\b(?:phi|tien|cuoc) (?:ship|giao|van chuyen|gui)\b|\bfree ?ship\b|\bmien (?:phi )?ship\b|\bship\b.{0,12}\b(?:bao nhieu|bn|bnhieu|bnhiu|mat phi|tinh phi|phi)\b|\bmien phi (?:ship|giao|van chuyen)\b|\bbao ship\b|\bgom (?:ca )?(?:ship|phi)\b/,
  ],
  [
    'sale',
    new RegExp(
      `\\b(?:giam|sale|khuyen mai|km|uu dai|voucher)\\b|\\bgia\\b|\\bbao nhieu tien\\b|\\bbot (?:cho|gia|chut|ti|duoc|dc|${NO})\\b`
    ),
  ],
  [
    'hours',
    /\bmay gio\b|\bgio (?:lam|hanh chinh|mo cua)\b|\b(?:mo cua|lam viec)\b|\b(?:bay gio|gio nay|toi nay|chu nhat|t7|cn)\b.{0,24}\b(?:goi|zalo|lam|co ai|co nguoi)\b|\b(?:goi|lien he)\b.{0,24}\b(?:bay gio|luc nao|khi nao|luon)\b|\b(?:cho|xin) (?:em |minh |toi |a |c )?(?:sdt|so dien thoai|so dt)\b/,
  ],
]

const TRY_ON_RE = /(?<!\p{L})(?:mặc|mang|đi|được|đc|dc|cho)\s+thử(?!\p{L})|(?<!\p{L})thử\s+(?:được|đc|dc|không|ko|k)(?!\p{L})|(?<!\p{L})thử\s+(?:hàng|đồ|trước|áo|giày|dép|quần|váy|tại)(?!\p{L})|(?<!\p{L})(?:mac|di)\s+thu(?!\p{L})/iu

export function shopPolicyTopics(raw: string): Set<ShopPolicyTopic> {
  const topics = new Set<ShopPolicyTopic>()
  const text = foldOrderText(raw)
  if (!text || text.length > 600) return topics
  /** «của hãng nào» bỏ dấu thành «cua hang», không phải hỏi cửa hàng. */
  const shown = /của\s+(?:\p{L}+\s+)?hãng/iu.test(raw.normalize('NFC')) ? text.replace(/\bcua (?:\w+ )?hang\b/g, '') : text
  for (const [topic, re] of TOPIC_RES) if (re.test(shown)) topics.add(topic)
  if (inboundTextDoubtsDeposit(raw)) topics.add('deposit_doubt')
  if (TRY_ON_RE.test(raw.normalize('NFC'))) topics.add('try_on')
  return topics
}

export function guidanceSentences(guidance: string | null | undefined): string[] {
  return String(guidance ?? '')
    .normalize('NFC')
    .split(/(?<=[.!?])\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

const EDGE_RULE_RE = /size\s+nhỏ\s+nhất|size\s+lớn\s+nhất/iu
const TOPIC_SENTENCE_RE: Partial<Record<ShopPolicyTopic, RegExp>> = {
  exchange: /đổi\s+size|phí\s+gửi\s+hai\s+chiều|(?:hàng\s+)?lỗi[^.]*shop\s+chịu/iu,
  deposit_doubt: /(?:lý\s+do|vì\s+sao|tại\s+sao)[^.]*cọc|đăng\s+ký[^.]*kinh\s+doanh|uy\s+tín|trả\s+lại\s+tiền\s+cọc|xem\s+hàng\s+trước/iu,
  address: /cửa\s+hàng|trụ\s+sở|bán\s+online/iu,
  urgent: /thanh\s+lý|kho\s+sale/iu,
  shipping_fee: /(?:miễn\s+)?phí\s+giao\s+hàng[^.]*\d|\d[^.]*miễn\s+phí\s+giao/iu,
}

function quote(sentences: string[]): string {
  return `«${sentences.join(' ')}»`
}

export function linksIn(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s)»"”,;]+/giu) ?? []
  return [...new Set(found.map((url) => url.replace(/[.!?]+$/, '')))]
}

/** «Miễn phí từ 500.000đ, dưới đó 30.000đ» trong ô ngữ cảnh. */
export function shippingFeeFromGuidance(guidance: string | null | undefined): { freeFrom: number; fee: number } | null {
  const text = String(guidance ?? '').normalize('NFC')
  const money = (raw: string | undefined) => Number(String(raw ?? '').replace(/\./g, '')) || 0
  const freeFrom = money(
    text.match(/từ\s+(\d{1,3}(?:\.\d{3})+)\s*đ[^.;,\n]{0,24}miễn\s+phí\s+giao/iu)?.[1] ??
      text.match(/miễn\s+phí\s+giao[^.;,\n]{0,30}từ\s+(\d{1,3}(?:\.\d{3})+)\s*đ/iu)?.[1]
  )
  const fee = money(text.match(/dưới\s+\d{1,3}(?:\.\d{3})+\s*đ[^.;\n]{0,24}?phí[^.;\n\d]{0,16}(\d{1,3}(?:\.\d{3})+)\s*đ/iu)?.[1])
  return freeFrom && fee ? { freeFrom, fee } : null
}

/** «giao 2–5 ngày làm việc» của hàng thanh lý trong kho. */
export function clearanceDaysFromGuidance(guidance: string | null | undefined): string | null {
  const sentence = guidanceSentences(guidance).find((line) => /thanh\s+lý|kho\s+sale/iu.test(line) && /\d\s*[–—-]\s*\d/.test(line))
  const match = sentence?.match(/(\d{1,2})\s*[–—-]\s*(\d{1,2})\s*ngày(\s+làm\s+việc)?/iu)
  return match ? `${match[1]}–${match[2]} ngày${match[3] ? ' làm việc' : ''}` : null
}

const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL', 'XXXXXL']

function sizeRank(raw: string): number | null {
  const label = raw.trim().toUpperCase().replace(/^(?:SIZE|CỠ)\s*/u, '').match(/^(\d)?(X{0,5})([SML])(?![A-Z\d])|^(\d{2,3}(?:[.,]5)?)(?!\d)/)
  if (!label) return null
  if (label[4]) return Number(label[4].replace(',', '.'))
  const name = label[1] ? 'X'.repeat(Number(label[1])) + label[3] : `${label[2]}${label[3]}`
  const index = LETTERS.indexOf(name)
  return index >= 0 ? index : null
}

function shortSize(raw: string): string {
  return raw.trim().toUpperCase().replace(/^(?:SIZE|CỠ)\s*/u, '').match(/^[\dX]*[SML](?![A-Z\d])|^\d{2,3}(?:[.,]5)?/)?.[0] ?? raw.trim()
}

/** Size nhỏ nhất và lớn nhất của mẫu. Dưới ba size hoặc có size không so được thì null. */
export function edgeSizes(sizes: readonly unknown[] | null | undefined): { smallest: string; largest: string } | null {
  const ranked = (Array.isArray(sizes) ? sizes : [])
    .map((size) => ({ label: String(size ?? '').trim(), rank: sizeRank(String(size ?? '')) }))
    .filter((size) => size.label)
  if (ranked.length < 3 || ranked.some((size) => size.rank === null)) return null
  const sorted = [...ranked].sort((a, b) => Number(a.rank) - Number(b.rank))
  if (Number(sorted[0].rank) < 20 !== Number(sorted[sorted.length - 1].rank) < 20) return null
  return sorted[0].rank === sorted[sorted.length - 1].rank
    ? null
    : { smallest: shortSize(sorted[0].label), largest: shortSize(sorted[sorted.length - 1].label) }
}

/** Khách nói tới size nhỏ nhất hoặc lớn nhất của mẫu. */
export function mentionedEdgeSize(raw: string, sizes: readonly unknown[] | null | undefined): string | null {
  const text = foldOrderText(raw)
  const edges = edgeSizes(sizes)
  if (/\b(?:nho|be) nhat\b/.test(text)) return edges ? `${edges.smallest} (nhỏ nhất)` : 'nhỏ nhất'
  if (/\b(?:lon|to) nhat\b/.test(text)) return edges ? `${edges.largest} (lớn nhất)` : 'lớn nhất'
  if (!edges) return null
  const says = (size: string) =>
    new RegExp(`\\b(?:size|so|lay|chot|chon|mac|di|dat|mua)\\s*(?:size\\s*)?${size.toLowerCase().replace(/[.,]/g, '[.,]')}(?![\\w.,]*\\d|\\w)`).test(text)
  if (says(edges.smallest)) return `${edges.smallest} (nhỏ nhất)`
  return says(edges.largest) ? `${edges.largest} (lớn nhất)` : null
}

export type ShopPolicyNote = {
  notes: string[]
  /** Đường dẫn khách cần nhận được; AI quên thì máy thêm vào cuối câu. */
  links: string[]
}

export function buildShopPolicyNote(input: {
  text: string
  guidance: string | null | undefined
  /** Các tin shop gần nhất, để không đọc lại điều vừa nói. */
  recentShopBodies: string[]
  /** Giá một chiếc của mẫu đang nói, để báo đúng phí giao. */
  price?: number | null
  sizes?: readonly unknown[] | null
  buying?: boolean
  /** Cuộc chat đang nói về một đơn đã đặt: không mời mua hàng giao nhanh. */
  hasOrder?: boolean
}): ShopPolicyNote {
  const topics = shopPolicyTopics(input.text)
  const lines = guidanceSentences(input.guidance)
  const recent = input.recentShopBodies.slice(-3).join('\n')
  const pick = (topic: ShopPolicyTopic) => {
    const re = TOPIC_SENTENCE_RE[topic]
    return re ? lines.filter((line) => re.test(line) && !EDGE_RULE_RE.test(line)) : []
  }
  const notes: string[] = []
  const links: string[] = []
  const edge = mentionedEdgeSize(input.text, input.sizes)
  const edgeRule = lines.filter((line) => EDGE_RULE_RE.test(line))

  if (topics.has('exchange')) {
    const said = pick('exchange')
    if (said.some((line) => /\d+\s*ngày/iu.test(line))) {
      notes.push(
        `Khách hỏi đổi hàng. Nói đủ phí, thời hạn và điều kiện, đúng các ý này của shop: ${quote(said)} Cấm nói shop chưa ghi phí đổi.`
      )
    }
  }
  if (edge && edgeRule.length && (topics.has('exchange') || (input.buying && !/40\s*%/.test(recent)))) {
    notes.push(`Khách nói tới size ${edge} của mẫu. Báo trước một câu ngắn quy định này: ${quote(edgeRule)}`)
  }
  if (topics.has('deposit_doubt')) {
    const said = pick('deposit_doubt')
    if (said.some((line) => /lý\s+do|đăng\s+ký/iu.test(line))) {
      const toldRate = /cọc[^.\n]{0,40}\d{1,2}\s*%|\d{1,2}\s*%[^.\n]{0,40}cọc|cọc[^.\n]{0,24}\d{2,3}\.\d{3}/iu.test(recent)
      notes.push(
        `Khách ngại đặt cọc hoặc sợ bị lừa. Viết 3–5 câu ngắn: một câu hiểu cho nỗi lo của khách, lý do phải cọc, được kiểm hàng trước khi nhận, hàng sai thì trả lại cọc, shop có đăng ký kinh doanh. Dùng đúng các ý này: ${quote(said)}${
          toldRate ? ' Mức cọc vừa nói rồi, không đọc lại tỷ lệ hay số tiền cọc.' : ''
        }`
      )
      links.push(...linksIn(said.join(' ')))
    }
  }
  if (topics.has('address')) {
    const said = pick('address')
    if (said.some((line) => /cửa\s+hàng|trụ\s+sở/iu.test(line))) {
      notes.push(
        `Khách hỏi địa chỉ hoặc muốn xem hàng trực tiếp. Dùng đúng các ý này: ${quote(said)} Khách chưa nhắc tới địa chỉ nào thì chỉ nói shop bán online, không có cửa hàng để ghé.`
      )
    }
  }
  if (topics.has('urgent') && !input.hasOrder) {
    const said = pick('urgent')
    if (said.length) {
      notes.push(
        `Khách quan tâm thời gian hoặc cần nhanh. Nói thật hàng đặt về bao lâu, rồi chỉ cách nhanh hơn theo đúng ý này: ${quote(said)} Không hứa kịp một ngày cụ thể.`
      )
      links.push(...linksIn(said.join(' ')))
    }
  }
  if (topics.has('shipping_fee')) {
    const said = pick('shipping_fee')
    const rule = shippingFeeFromGuidance(input.guidance)
    if (said.length) {
      const forItem =
        rule && input.price
          ? input.price >= rule.freeFrom
            ? ' Mẫu này đủ mức nên được miễn phí giao hàng.'
            : ` Mẫu này mua một chiếc chưa đủ mức nên phí giao là ${String(rule.fee).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ.`
          : ''
      notes.push(`Phí giao hàng, nói đúng ý này: ${quote(said)}${forItem} Cấm nói shop chưa có miễn phí giao hàng.`)
    }
  }
  if (topics.has('try_on') && /xem\s+hàng\s+trước\s+khi\s+nhận/iu.test(String(input.guidance ?? ''))) {
    notes.push(
      'Khách hỏi mặc thử hoặc đi thử lúc nhận hàng. Nói được mở ra kiểm hàng trước khi nhận, shop không có mặc thử rồi mới nhận. Cấm trả lời «được», «đúng rồi» cho ý mặc thử.'
    )
  }
  return { notes, links: [...new Set(links)] }
}

/** AI quên gửi đường dẫn thì thêm vào cuối. Đã có đủ thì giữ nguyên. */
export function appendMissingLinks(message: string, links: string[] | null | undefined): string {
  const missing = (links ?? []).filter((link) => !message.includes(link))
  if (!missing.length || !message.trim() || !/[ạơưđăâê]/iu.test(message)) return message
  const who = customerAddressWord(message)
  return `${message.trimEnd()}\n\n${who.charAt(0).toUpperCase() + who.slice(1)} xem thêm tại đây ạ: ${missing.join(' , ')}`
}

const ZALO_ASK_RES = [
  /\bzalo\b.{0,24}\b(?:cho nao|o dau|the nao|nhu nao|la gi|so nao|so may|bao nhieu|khong|ko|k)\b/,
  /\b(?:xin|cho|co|gui)\b.{0,20}\b(?:so )?zalo\b/,
  /\b(?:ket ban|kb|add)\b.{0,12}\bzalo\b|\bzalo\b.{0,12}\b(?:ket ban|kb)\b/,
  /^(?:shop )?zalo(?: shop)?\s*\??$|\bqua zalo nhan\b/,
  /\b(?:nhan|nt|chat|noi chuyen|trao doi|tu van) (?:qua |tren |bang )?zalo (?:duoc|dc|di|nhe|nha|khong|ko|k)\b/,
]

/** Khách hỏi cách nhắn Zalo cho shop. Để số của mình, kể đã nhắn hoặc than không được thì không vào đây. */
export function inboundTextAsksShopZalo(raw: string): boolean {
  const text = foldOrderText(raw).replace(/\bza ?lo\b|\bzl\b/g, 'zalo')
  if (!text || text.length > 160 || !/\bzalo\b/.test(text)) return false
  if (/(?:\+?84|\b0)(?:3|5|7|8|9)[\d .-]{7,}/.test(text)) return false
  if (/\b(?:da|vua|moi) (?:nhan|nt|ket ban|kb|gui|lien he)\b|\b(?:khong|ko|k|chua) (?:thay|tra loi|rep|ai|ket ban|kb|nhan|lien he|gui|vao)\b/.test(text)) return false
  if (/\b(?:khong|ko|k) (?:co|dung|xai|choi) zalo\b|\bzalo (?:da )?day\b|\bzalo (?:cua )?(?:minh|em|anh|chi|toi|a|c)\b/.test(text)) return false
  return ZALO_ASK_RES.some((re) => re.test(text))
}

export function shopZaloAskReply(href: string): string {
  return `Dạ anh/chị bấm nút Nhắn Zalo bên dưới là nhắn thẳng cho shop, không cần kết bạn ạ. Nhân viên trả lời trong giờ hành chính: ${href}`
}

const ME = '(?:em|bên em|shop|bên shop|nhân viên|bên mình)'
const YOU = '(?:anh\\/chị|anh|chị|mình|bạn|lại)'
const FALSE_CLAIM_RES = [
  /(?:đã|vừa)\s+(?:\p{L}+\s+){0,3}kết\s*bạn|nhận\s+lời\s+kết\s*bạn|(?:sẽ|em)\s+(?:\p{L}+\s+){0,2}kết\s*bạn/iu,
  new RegExp(`(?<!\\p{L})${ME}\\s+(?:\\p{L}+\\s+){0,2}sẽ\\s+(?:chủ\\s+động\\s+)?(?:gọi|liên\\s*hệ|nhắn|alo)(?!\\s+giao)(?!\\p{L})`, 'iu'),
  new RegExp(`(?<!\\p{L})(?:có|còn|về)\\s+(?:hàng|size|sz|mẫu|màu)[^.!?\\n]{0,30}(?<!\\p{L})(?:em|shop|bên em)\\s+(?:sẽ\\s+)?(?:báo|nhắn|gọi|liên\\s*hệ)\\s+(?:cho\\s+)?${YOU}(?!\\p{L})(?:\\s+(?:ngay|liền|luôn|qua))`, 'iu'),
  new RegExp(`(?<!\\p{L})(?:em|shop|bên em)\\s+(?:sẽ\\s+)?(?:báo|nhắn|gọi|liên\\s*hệ)\\s+(?:cho\\s+)?${YOU}\\s+(?:ngay\\s+)?(?:khi|lúc|qua\\s+(?:zalo|email|điện\\s*thoại))(?!\\p{L})`, 'iu'),
  /(?<!\p{L})(?:em|shop|bên em)\s+(?:đã|vừa)\s+(?:nhắn|báo|chuyển|gửi)\s+(?:\p{L}+\s+){0,3}(?:shop|nhân\s*viên|bộ\s*phận|quản\s*(?:lý|trị)|kho)(?!\p{L})/iu,
]

const OFFERS_PHONE_RE = /(?<!\p{L})(?:để\s+lại|cho\s+(?:em|shop)|xin|nhắn|gửi)\s[^.!?]{0,20}(?:số|sđt)(?!\p{L})/iu
const ORDER_NEWS_RE = /(?:khi|lúc)\s+(?:đơn|hàng)[^.!?]{0,20}(?:giao|gửi|về|tới)/iu

/**
 * Bỏ lời AI hứa việc chưa ai làm: kết bạn, hẹn nhân viên gọi, hẹn báo khi có hàng.
 * `staffTold`: email báo quản trị đã đi, lúc đó được nói nhân viên sẽ liên hệ, chỉ cấm nói đã kết bạn.
 */
export function dropUnfoundedPromises(
  message: string,
  input: { guidance: string | null | undefined; staffTold: boolean }
): string {
  if (!/[ạơưđăâê]/iu.test(message)) return message
  let dropped = false
  const lines = message.split('\n').map((line) =>
    line
      .split(/(?<=[.!?])\s+(?=[\p{Lu}“"«])/u)
      .map((sentence) => {
        const hit = (input.staffTold ? FALSE_CLAIM_RES.slice(0, 1) : FALSE_CLAIM_RES).map((re) => re.exec(sentence)).find(Boolean)
        if (!hit) return sentence
        /** Mời để số rồi nhân viên gọi, hoặc báo tình trạng đơn đang đi: đều là việc có thật. */
        const lead = sentence.slice(0, hit.index)
        const claimsFriend = FALSE_CLAIM_RES[0].test(sentence)
        if (!claimsFriend && (OFFERS_PHONE_RE.test(lead) || ORDER_NEWS_RE.test(sentence.slice(hit.index)))) return sentence
        dropped = true
        const comma = Math.max(sentence.lastIndexOf(', ', hit.index), sentence.lastIndexOf('; ', hit.index))
        const before = comma > 0 ? sentence.slice(0, comma).trim() : ''
        return before.split(/\s+/).length >= 4 && !/^(?:khi|lúc|nếu|để)(?!\p{L})/iu.test(before) ? `${before}${/(?<!\p{L})(?:ạ|nhé|nha)$/iu.test(before) ? '.' : ' ạ.'}` : ''
      })
      .filter(Boolean)
      .join(' ')
      .trim()
  )
  if (!dropped) return message
  const kept = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  const who = customerAddressWord(message)
  const cap = who.charAt(0).toUpperCase() + who.slice(1)
  if (kept.split(/\s+/).length >= 8) return kept
  const dial = zaloContactFromShopGuidance(input.guidance).dial
  const next = `${cap} để lại số điện thoại ở đây${dial ? ` hoặc nhắn Zalo shop số ${dial}` : ''}, nhân viên xem rồi trả lời ${who} trong giờ hành chính ạ.`
  return `Dạ ${next.charAt(0).toLowerCase()}${next.slice(1)}`
}

export function promisePromptNote(staffTold: boolean): string {
  return staffTold
    ? 'Khách đã để số và nhân viên shop đã nhận thư báo. Được nói nhân viên sẽ liên hệ trong giờ hành chính, không hẹn giờ cụ thể, không nói đã kết bạn.'
    : 'Không nói đã kết bạn, sẽ kết bạn, sẽ gọi, sẽ nhắn hay sẽ báo khi có hàng. Không nói đã chuyển hay đã báo nhân viên, máy tự thêm câu đó khi thư báo đã gửi.'
}
