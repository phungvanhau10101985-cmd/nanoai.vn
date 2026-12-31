import { formatVnd, singleVndPrice, type DepositContext } from '@/lib/messaging/partner-ai-deposit-amount'
import { clearanceOnlySize } from '@/lib/messaging/partner-ai-product-list'
import { shopHoursPromptNote } from '@/lib/messaging/partner-ai-shop-hours'
import {
  buildShopPolicyNote,
  clearanceDaysFromGuidance,
  guidanceSentences,
  linksIn,
  promisePromptNote,
  shopPolicyTopics,
} from '@/lib/messaging/partner-ai-shop-policy'
import { inboundAsksDiscount, shopToldMember, webOfferPromptNote } from '@/lib/messaging/partner-ai-web-member'
import {
  fetchShopWebClearance,
  fetchShopWebMember,
  fetchShopWebSale,
  salePriceOn,
  shopWebApiBase,
  shopWebSaleIsActive,
  webSalePromptNote,
  type ShopWebClearanceItem,
} from '@/lib/messaging/partner-shop-web-price'

type PolicyRow = { sku?: string | null; name: string; price_hint?: string | null; is_clearance?: boolean; sizes_json?: unknown }

export type ShopPolicyContext = {
  promptNote: string
  links: string[]
  /** Câu trả lời có giá giảm hoặc điều khách hỏi riêng: không lấy và không lưu câu soạn sẵn theo mã. */
  volatile: boolean
  /** Mẫu đang nói là hàng thanh lý trong kho, được nói «có sẵn». */
  readyStock: boolean
  staffTold: boolean
  /** Web đang giảm giá hoặc khách hỏi giảm giá: nhắc ưu đãi chỉ có khi đặt trên web. */
  webOffer: boolean
  /** Giá thanh lý trên web, để thẻ mẫu hiện đúng giá khách phải trả. */
  webPrice: { sku: string; price: number } | null
}

function itemLabel(item: ShopWebClearanceItem): string {
  const size = item.size && !/^\d$/.test(item.size) ? `size ${item.size}` : ''
  const color = item.color ? `màu ${item.color.replace(/^màu\s+/iu, '').toLocaleLowerCase('vi-VN')}` : ''
  return [[size, color].filter(Boolean).join(' ') || 'một chiếc', `giá trên web ${formatVnd(item.price)}`].join(', ')
}

function clearanceRowNote(input: {
  sku: string
  listed: number | null
  items: ShopWebClearanceItem[] | null
  days: string | null
  link: string | null
}): { note: string; price: number | null } {
  const own = input.items?.find((item) => item.sku.toUpperCase() === input.sku.toUpperCase()) ?? null
  if (input.items && !own) {
    return {
      note: `Mẫu ${input.sku} là hàng thanh lý trong kho, web không còn bán chiếc này. Nói thật là chiếc này có thể đã hết${input.link ? `, mời khách xem hàng thanh lý khác tại ${input.link}` : ''}. Không mời đặt chiếc này.`,
      price: null,
    }
  }
  const cost = own
    ? ` Giá bán trên web ${formatVnd(own.price)}${input.listed && input.listed > own.price ? `, giá gốc ${formatVnd(input.listed)}. Báo cả hai, không báo riêng giá gốc` : ''}.`
    : ' Trên web đang giảm so với giá gốc, giá cuối xem ở trang sản phẩm.'
  return {
    note: `Mẫu ${input.sku} là hàng thanh lý có sẵn trong kho Việt Nam${input.days ? `, giao ${input.days}` : ', giao nhanh hơn hàng đặt'}. Cấm nói mẫu này là hàng đặt hay về theo thời gian của hàng đặt.${cost} Khách đặt trên web.`,
    price: own?.price ?? null,
  }
}

/**
 * Các ý chính sách, giá giảm và giờ làm việc cho đúng câu khách hỏi. `deposit` được sửa tại chỗ
 * khi web đang bán giá khác giá kho, để số tiền cọc tính theo giá khách phải trả.
 */
export async function resolveShopPolicyContext(input: {
  text: string
  guidance: string | null | undefined
  lookupUrl: string | null | undefined
  row: PolicyRow | null
  deposit: DepositContext | null
  recentShopBodies: string[]
  buying: boolean
  hasOrder: boolean
  /** Email báo quản trị số của khách đã đi. */
  staffTold: boolean
  now?: number
}): Promise<ShopPolicyContext> {
  const now = input.now ?? Date.now()
  const topics = shopPolicyTopics(input.text)
  const base = shopWebApiBase(input.lookupUrl)
  const sku = input.row?.sku?.trim() || ''
  const clearance = Boolean(input.row && sku.includes('/') && clearanceOnlySize({ name: input.row.name, sku, is_clearance: input.row.is_clearance }) !== null)
  const wantsFast = Boolean(sku) && !clearance && !input.hasOrder && (topics.has('urgent') || topics.has('in_stock'))
  const asksDiscount = inboundAsksDiscount(input.text)
  const [web, member, items] = await Promise.all([
    base ? fetchShopWebSale(base) : null,
    base ? fetchShopWebMember(base) : null,
    base && (clearance || wantsFast) ? fetchShopWebClearance(base, sku) : null,
  ])
  const listed = singleVndPrice(input.row?.price_hint)
  const days = clearanceDaysFromGuidance(input.guidance)
  const saleShopLink =
    linksIn(guidanceSentences(input.guidance).filter((line) => /thanh\s+lý|kho\s+sale/iu.test(line)).join(' '))[0] ?? null
  const notes: string[] = []
  let links: string[] = []
  let volatile = topics.size > 0 || asksDiscount
  let price = listed

  if (clearance) {
    const own = clearanceRowNote({ sku, listed, items, days, link: saleShopLink })
    notes.push(own.note)
    volatile = true
    price = own.price
    if (input.deposit && own.price) {
      input.deposit.prices = [{ price: own.price, labels: [] }]
      input.deposit.webPrice = own.price
    }
  } else if (web) {
    const active = shopWebSaleIsActive(web.sale, now)
    const prices = input.deposit?.prices.length ? input.deposit.prices.map((item) => item.price) : listed ? [listed] : []
    if (web.sale && (topics.has('sale') || (active && Boolean(input.row)))) {
      notes.push(webSalePromptNote(web.sale, prices, now))
      volatile = true
    } else if (web.reached && !web.sale && topics.has('sale')) {
      notes.push('Web hiện không có đợt giảm giá chung nào đang chạy hay đã báo trước. Khách hỏi giảm giá thì nói vậy, không đoán ngày.')
    }
    if (web.sale && active && listed) {
      price = salePriceOn(listed, web.sale)
      if (input.deposit) {
        input.deposit.salePrice ??= price
        if (prices.length <= 1) input.deposit.webPrice = price
        input.deposit.threadAmounts.push(...prices.map((item) => salePriceOn(item, web.sale!)))
      }
    }
    if (wantsFast && items?.length) {
      notes.push(
        `Riêng mẫu này có sẵn hàng thanh lý trong kho Việt Nam${days ? `, giao ${days}` : ''}: ${items.slice(0, 5).map(itemLabel).join('; ')}. Khách đặt trên web. Size hoặc màu khác thì là hàng đặt.`
      )
    }
  }

  /** Khách hỏi giảm giá, hoặc đang nhắc tới đợt giảm của web mà trong chat chưa nói về khách hàng thân quen. */
  const told = shopToldMember(input.recentShopBodies)
  const saleShown = !clearance && Boolean(web?.sale) && (topics.has('sale') || (shopWebSaleIsActive(web?.sale, now) && Boolean(input.row)))
  if (base && (asksDiscount || (saleShown && !told))) {
    notes.push(webOfferPromptNote({ member, asked: asksDiscount, told }))
  }

  const policy = buildShopPolicyNote({
    text: input.text,
    guidance: input.guidance,
    recentShopBodies: input.recentShopBodies,
    price,
    sizes: Array.isArray(input.row?.sizes_json) ? input.row.sizes_json : null,
    buying: input.buying,
    hasOrder: input.hasOrder || clearance,
  })
  notes.push(...policy.notes)
  links = policy.links
  if (topics.has('hours')) {
    const hours = shopHoursPromptNote(input.guidance, now)
    if (hours) notes.push(hours)
  }
  notes.push(promisePromptNote(input.staffTold))
  return {
    promptNote: `\n\n[Chính sách và giá của shop, bắt buộc]\n${notes.map((note) => `- ${note}`).join('\n')}`,
    links,
    volatile,
    readyStock: clearance,
    staffTold: input.staffTold,
    webOffer: Boolean(base) && (asksDiscount || (!clearance && shopWebSaleIsActive(web?.sale, now))),
    webPrice: clearance && price ? { sku, price } : null,
  }
}

/** Thẻ hàng thanh lý hiện giá trên web, không hiện giá gốc trong kho chat. */
export function withShopWebPrice<T extends { sku?: string; price_hint?: string }>(
  cards: T[],
  web: ShopPolicyContext['webPrice'] | undefined
): T[] {
  if (!web) return cards
  return cards.map((card) =>
    card.sku?.trim().toUpperCase() === web.sku.toUpperCase() ? { ...card, price_hint: formatVnd(web.price) } : card
  )
}
