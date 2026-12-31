import { normalizeGuestPurchaseFlow } from '@/lib/messaging/guest-purchase-flow'

/**
 * Shop để nút Mua ngay mở trang đặt hàng trên web (`external_cart_url`, `external_site`).
 * AI từng bảo khách «lên đơn trong chat» và «không cần đăng nhập đâu», trong khi web đòi đăng nhập.
 */
type PurchaseSettings = {
  guest_purchase_flow?: string | null
  shop_checkout_login_required?: boolean | null
}

export function shopOrdersOnWeb(settings: PurchaseSettings): boolean {
  return normalizeGuestPurchaseFlow(settings.guest_purchase_flow) !== 'in_chat'
}

/** Hai dòng CTA và các bước đặt hàng cho shop đặt trên web. Shop bán trong chat thì null, giữ câu cũ. */
export function webCheckoutRouterLines(settings: PurchaseSettings): { goal: string; buyNow: string } | null {
  if (!shopOrdersOnWeb(settings)) return null
  const login = settings.shop_checkout_login_required !== false
  const steps = [
    'bấm “Mua ngay” trên thẻ để mở trang đặt hàng trên web',
    'chọn màu, size, số lượng',
    ...(login ? ['đăng nhập bằng Google hoặc mã gửi về email'] : []),
    'điền địa chỉ nhận hàng',
    'chuyển tiền cọc nếu đơn cần cọc',
  ]
  return {
    goal: 'Mục tiêu là giúp khách đi tới bước **bấm Mua ngay trên thẻ để mở trang đặt hàng trên web** khi phù hợp, nhưng vẫn trả lời đúng câu hỏi trước.',
    buyNow: [
      '- `buy_now`: nếu JSON có `products` khác rỗng, kết tin phải có CTA rõ: **bấm “Mua ngay” trên thẻ để đặt hàng trên web**, màu và size khách chọn ở đó.',
      `- Các bước đặt hàng: ${steps.join(' → ')}. Khách hỏi cách đặt thì nói đủ các bước này trong 1–2 câu. Khách không hỏi cách đặt thì chỉ nói câu CTA ngắn.`,
      `- Chat **không** tạo đơn. Cấm nói lên đơn, đặt hàng hay hoàn tất đơn «trong chat».${
        login
          ? ' Cấm nói không cần đăng nhập hay không cần email. Mã đăng nhập gửi về email, không gửi tin nhắn điện thoại: khách chưa thấy mã thì xem thư rác hoặc đăng nhập bằng Google. Khách không có email hoặc vẫn không đăng nhập được thì mời nhắn Zalo shop để nhân viên lên đơn.'
          : ''
      }`,
    ].join('\n'),
  }
}

const IN_CHAT = String.raw`(?:\s+(?:luôn|ngay|được|trực tiếp))*\s+(?:ở|trong|trên|tại|qua)\s+(?:khung\s+|cửa sổ\s+)?chat(?:\s+này)?(?:\s+(?:luôn|ngay))?(?!\p{L})`
const DONE_IN_CHAT_RE = new RegExp(String.raw`(?<!\p{L})là\s+(?:(?:lên|tạo|hoàn tất|hoàn thành|chốt)\s+đơn(?:\s+hàng)?|xong|đặt(?:\s+hàng)?)${IN_CHAT}`, 'giu')
const ORDER_IN_CHAT_RE = new RegExp(
  String.raw`(?<!\p{L})(?:(?:lên|tạo|hoàn tất|hoàn thành|chốt|đặt)\s+đơn(?:\s+hàng)?|đặt\s+hàng|mua\s+hàng|đặt|mua)${IN_CHAT}`,
  'giu'
)
/** «chốt đơn màu đen size 42 trong chat»: giữ phần màu, size khách đã chọn. */
const ORDER_VARIANT_IN_CHAT_RE = new RegExp(
  String.raw`(?<!\p{L})(?:lên|tạo|hoàn tất|hoàn thành|chốt|đặt)\s+đơn((?:\s+(?:màu|size)(?:\s+[\p{L}\d]+){1,3}?){1,3})${IN_CHAT}`,
  'giu'
)
const NO_LOGIN_RE =
  /không\s+(?:(?:cần|bắt\s*buộc)(?:\s+(?:phải|có|dùng|nhập|đăng\s*ký))*|phải(?:\s+(?:có|dùng|nhập|đăng\s*ký))+)\s+(?:đăng\s*nhập|email|gmail|tài\s*khoản(?!\s+ngân))(?!\p{L})|không\s+phải\s+đăng\s*nhập(?!\p{L})/iu

function splitSentences(line: string): string[] {
  return line.match(/[^.!?]+(?:[.!?]+(?=[\d\p{L}])[^.!?]+)*[.!?]*\s*/gu) ?? [line]
}

/** Soát câu AI viết: đơn đặt trên web, và web đòi đăng nhập thì không được nói khỏi cần. Câu khác giữ nguyên từng chữ. */
export function rewriteInChatOrderClaim(message: string, settings: PurchaseSettings): string {
  if (!shopOrdersOnWeb(settings)) return message
  const onWeb = message
    .replace(DONE_IN_CHAT_RE, 'là đặt xong trên web')
    .replace(ORDER_VARIANT_IN_CHAT_RE, 'đặt hàng$1 trên web')
    .replace(ORDER_IN_CHAT_RE, (match) => (/^\p{Lu}/u.test(match) ? 'Đặt hàng trên web' : 'đặt hàng trên web'))
  if (settings.shop_checkout_login_required === false || !NO_LOGIN_RE.test(onWeb)) return onWeb
  let told = false
  return onWeb
    .split('\n')
    .map((line) =>
      splitSentences(line)
        .map((sentence) => {
          // «Đặt qua Zalo thì không cần email» là đúng, trừ khi câu đó vẫn bảo bấm Mua ngay.
          if (!NO_LOGIN_RE.test(sentence) || (/zalo/iu.test(sentence) && !/mua\s*ngay/iu.test(sentence))) return sentence
          if (told) return ''
          told = true
          return `Đặt trên web cần đăng nhập bằng Google hoặc mã gửi về email ạ.${/\s$/.test(sentence) ? ' ' : ''}`
        })
        .join('')
        .trimEnd()
    )
    .join('\n')
}
