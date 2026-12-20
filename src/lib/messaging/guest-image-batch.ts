import { normalizeWebLocale } from '@/lib/i18n/config'
import type { PartnerAiProductCard } from '@/lib/messaging/partner-ai-product-cards'

export type GuestImageBatchCandidate = {
  inventoryId: string
  name: string
  sku: string | null
  image_url: string
  product_url?: string
  price_hint?: string
  score?: number
}

export type GuestImageBatchItemForPlan = {
  messageId: string | null
  productPickCandidates: GuestImageBatchCandidate[]
  autoSelectedTopCandidate: GuestImageBatchCandidate | null
  paymentVerificationHandled: boolean
  afterSalesHandled?: boolean
  aiEnabled?: boolean
  matchedSource?: 'image_sku_match' | 'image_visual_lock' | 'caption_rank' | 'vector_auto' | null
  inboundForAi?: string | null
  imageCaption?: string | null
  locNorm?: ReturnType<typeof normalizeWebLocale>
}

export type GuestImageBatchPlan =
  | { action: 'none' }
  | {
      action: 'direct_ai_consult'
      triggerItem: GuestImageBatchItemForPlan
      matchedCard: PartnerAiProductCard | null
      totalImages: number
      matchedImageCount: number
    }
  | {
      action: 'batch_summary'
      totalImages: number
      matchedImageCount: number
      unmatchedImageCount: number
      cards: PartnerAiProductCard[]
      usingNearMatches: boolean
    }

export function batchCandidateToCard(c: GuestImageBatchCandidate): PartnerAiProductCard | null {
  const name = c.name.trim()
  const image_url = c.image_url.trim()
  const product_url = c.product_url?.trim() ?? ''
  if (!name || !/^https?:\/\//i.test(image_url) || !/^https?:\/\//i.test(product_url)) return null
  return {
    name,
    image_url,
    product_url,
    ...(c.price_hint?.trim() ? { price_hint: c.price_hint.trim() } : {}),
    ...(c.sku?.trim() ? { sku: c.sku.trim().slice(0, 128) } : {}),
    inventory_id: c.inventoryId,
  }
}

export function dedupeBatchCards(candidates: GuestImageBatchCandidate[]): PartnerAiProductCard[] {
  const seen = new Set<string>()
  const cards: PartnerAiProductCard[] = []
  for (const c of candidates) {
    const key = c.inventoryId || c.sku || `${c.name}|${c.image_url}`
    if (seen.has(key)) continue
    seen.add(key)
    const card = batchCandidateToCard(c)
    if (card) cards.push(card)
    if (cards.length >= 12) break
  }
  return cards
}

function productLineForBatchCard(card: PartnerAiProductCard, index: number): string {
  const sku = card.sku ? ` - ${card.sku}` : ''
  const price = card.price_hint ? ` - ${card.price_hint}` : ''
  return `${index + 1}. ${card.name}${sku}${price}`
}

export function buildImageBatchReplyBody(input: {
  uiLocale?: string | null
  totalImages: number
  matchedImageCount: number
  cards: PartnerAiProductCard[]
  usingNearMatches: boolean
}): string {
  const locale = normalizeWebLocale(input.uiLocale ?? null) ?? 'vi'
  const unmatched = Math.max(0, input.totalImages - input.matchedImageCount)
  const hasCards = input.cards.length > 0
  const productLines = input.cards.slice(0, 4).map(productLineForBatchCard).join('\n')

  if (locale === 'en') {
    if (input.usingNearMatches && !hasCards) {
      return `I received ${input.totalImages} images, but could not identify a clear match in our catalog yet. Please share the product code (SKU) or item type so I can check right away.`
    }
    const intro = input.usingNearMatches
      ? `I received ${input.totalImages} images but could not confirm exact matches, so I’m sending the closest items I found.`
      : unmatched > 0
        ? `I received ${input.totalImages} images: ${input.matchedImageCount} matched items in the shop, while ${unmatched} did not have a clear match yet.`
        : input.cards.length === 1
          ? `I received ${input.totalImages} images and they matched the same item in the shop.`
          : `I received ${input.totalImages} images and matched ${input.cards.length} item(s) in the shop.`
    return [intro, productLines, 'Please tell me which items you want to compare or need size/color advice for.']
      .filter(Boolean)
      .join('\n\n')
  }
  if (locale === 'zh') {
    if (input.usingNearMatches && !hasCards) {
      return `我收到了 ${input.totalImages} 张图片，但暂未在店内目录中识别到明确匹配的商品。请发送商品编号或款式名称，我马上为您查询。`
    }
    const intro = input.usingNearMatches
      ? `我收到了 ${input.totalImages} 张图片，但还不能确认完全匹配的商品，先发送最接近的款式供您参考。`
      : unmatched > 0
        ? `我收到了 ${input.totalImages} 张图片：其中 ${input.matchedImageCount} 张匹配到店内商品，另外 ${unmatched} 张暂未找到明确匹配。`
        : `我收到了 ${input.totalImages} 张图片，并匹配到店内 ${input.cards.length} 个商品。`
    return [intro, productLines, '您想比较哪些款式，或需要尺码/颜色建议，可以直接告诉我。'].filter(Boolean).join('\n\n')
  }
  if (locale === 'ja') {
    if (input.usingNearMatches && !hasCards) {
      return `${input.totalImages} 枚の画像を受け取りましたが、店舗の商品と明確に一致する候補が見つかりませんでした。商品コードまたはアイテム名をお送りいただければすぐ確認します。`
    }
    const intro = input.usingNearMatches
      ? `${input.totalImages} 枚の画像を受け取りましたが、完全一致は確認できないため、近い商品をお送りします。`
      : unmatched > 0
        ? `${input.totalImages} 枚の画像を受け取りました。${input.matchedImageCount} 枚は店舗の商品に一致し、${unmatched} 枚は明確な一致がまだありません。`
        : `${input.totalImages} 枚の画像から、店舗内の ${input.cards.length} 商品に一致しました。`
    return [intro, productLines, '比較したい商品や、サイズ・色の相談があればそのまま送ってください。'].filter(Boolean).join('\n\n')
  }
  if (locale === 'ko') {
    if (input.usingNearMatches && !hasCards) {
      return `이미지 ${input.totalImages}장을 받았지만 매장 상품과 뚜렷하게 일치하는 항목을 찾지 못했어요. 상품 코드나 품목을 알려주시면 바로 확인해 드릴게요.`
    }
    const intro = input.usingNearMatches
      ? `이미지 ${input.totalImages}장을 받았지만 정확한 일치는 확인되지 않아 가장 가까운 상품을 보내드려요.`
      : unmatched > 0
        ? `이미지 ${input.totalImages}장 중 ${input.matchedImageCount}장은 매장 상품과 매칭됐고, ${unmatched}장은 아직 뚜렷한 매칭이 없어요.`
        : `이미지 ${input.totalImages}장에서 매장 상품 ${input.cards.length}개를 찾았어요.`
    return [intro, productLines, '비교하고 싶은 상품이나 사이즈/색상 상담이 필요하면 바로 말씀해 주세요.'].filter(Boolean).join('\n\n')
  }

  if (input.usingNearMatches && !hasCards) {
    return `Em đã nhận ${input.totalImages} ảnh, nhưng chưa nhận diện rõ mẫu khớp trong kho. Anh/chị nhắn giúp em mã sản phẩm hoặc tên loại (áo, quần, giày, túi...) để em kiểm tra ngay ạ.`
  }
  const intro = input.usingNearMatches
    ? `Em đã nhận ${input.totalImages} ảnh, nhưng chưa thấy mẫu khớp chắc trong kho. Em gửi các mẫu gần giống nhất để anh/chị tham khảo ạ.`
    : unmatched > 0
      ? `Em đã nhận ${input.totalImages} ảnh: ${input.matchedImageCount} ảnh khớp được mẫu trong kho, ${unmatched} ảnh còn lại chưa thấy mẫu khớp rõ.`
      : input.cards.length === 1
        ? `Em đã nhận ${input.totalImages} ảnh và các ảnh đang khớp cùng một mẫu trong kho.`
        : `Em đã nhận ${input.totalImages} ảnh và khớp được ${input.cards.length} mẫu trong kho.`
  return [
    intro,
    productLines,
    'Anh/chị muốn em so sánh mẫu nào hoặc tư vấn size/màu cho mẫu nào thì nhắn em ngay ạ.',
  ]
    .filter(Boolean)
    .join('\n\n')
}

function unmatchedItemsLikelySameProduct(
  unmatchedItems: GuestImageBatchItemForPlan[],
  matchedInventoryId: string
): boolean {
  if (!matchedInventoryId || unmatchedItems.length === 0) return false
  return unmatchedItems.every((item) =>
    item.productPickCandidates.slice(0, 12).some((c) => c.inventoryId === matchedInventoryId)
  )
}

/**
 * Quyết định phản hồi cho lượt khách gửi nhiều ảnh:
 * - Nếu tất cả ảnh (hoặc ảnh SKU + ảnh góc khác cùng sản phẩm) quy về ĐÚNG 1 mẫu trong kho → giao cho AI tư vấn thẳng mẫu đó + trả lời caption.
 * - Nếu khớp nhiều mẫu hoặc khớp một phần khác nhau → gửi danh sách thẻ đã khớp (không bỏ sót ảnh khớp SKU).
 * - Nếu không khớp mẫu nào → gửi near-matches khi có thẻ, hoặc xin mã/tên loại khi không có thẻ nào (không hứa gửi mẫu mà rỗng).
 */
export function planGuestImageBatchOutcome(batchItems: GuestImageBatchItemForPlan[]): GuestImageBatchPlan {
  const productBatchItems = batchItems.filter(
    (item) => !item.paymentVerificationHandled && !item.afterSalesHandled
  )
  if (productBatchItems.length === 0) return { action: 'none' }

  const hasAnyAiEnabled = productBatchItems.some((item) => item.aiEnabled !== false)
  if (!hasAnyAiEnabled) return { action: 'none' }

  const matchedItems = productBatchItems.filter((item) => Boolean(item.autoSelectedTopCandidate))
  const unmatchedItems = productBatchItems.filter((item) => !item.autoSelectedTopCandidate)
  const matchedCandidates = matchedItems
    .map((item) => item.autoSelectedTopCandidate)
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
  const uniqueMatchedIds = new Set(
    matchedCandidates.map((c) => c.inventoryId || c.sku || `${c.name}|${c.image_url}`)
  )
  const matchedCards = dedupeBatchCards(matchedCandidates)

  if (uniqueMatchedIds.size === 1 && matchedCandidates.length > 0) {
    const firstMatched = matchedCandidates[0]
    const matchedInvId = firstMatched.inventoryId ?? ''
    const allMatchedSameItem = unmatchedItems.length === 0
    const skuMatchedWithSameProductOtherAngles =
      unmatchedItems.length > 0 &&
      matchedItems.some((item) => item.matchedSource === 'image_sku_match') &&
      unmatchedItemsLikelySameProduct(unmatchedItems, matchedInvId)

    const triggerItem = [...matchedItems].reverse().find((item) => Boolean(item.messageId)) ?? null
    if ((allMatchedSameItem || skuMatchedWithSameProductOtherAngles) && triggerItem) {
      return {
        action: 'direct_ai_consult',
        triggerItem,
        matchedCard: matchedCards[0] ?? null,
        totalImages: productBatchItems.length,
        matchedImageCount: matchedItems.length,
      }
    }
  }

  const usingNearMatches = matchedCards.length === 0
  const candidatesForCards = usingNearMatches
    ? productBatchItems.flatMap((item) => item.productPickCandidates.slice(0, 3))
    : matchedCandidates
  const cards = usingNearMatches ? dedupeBatchCards(candidatesForCards) : matchedCards

  return {
    action: 'batch_summary',
    totalImages: productBatchItems.length,
    matchedImageCount: matchedCards.length > 0 ? matchedItems.length : 0,
    unmatchedImageCount:
      matchedCards.length > 0
        ? Math.max(0, productBatchItems.length - matchedItems.length)
        : productBatchItems.length,
    cards,
    usingNearMatches,
  }
}
