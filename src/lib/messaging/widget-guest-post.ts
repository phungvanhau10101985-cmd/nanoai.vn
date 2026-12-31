import { GoogleGenerativeAI } from '@google/generative-ai'
import type { Json } from '@/types/database.types'
import { ensureConversation, insertMessage } from '@/lib/customer-care/conversation-service'
import { handlePartnerInboundForAi } from '@/lib/messaging/partner-ai-inbound'
import { geminiProductSearchFromImageBufferViaVectorDb } from '@/lib/messaging/partner-gemini-image-search'
import {
  buildGuestMediaPayload,
  fetchRemoteProductImageIntoGuestStorage,
  guestMediaPayloadToJson,
  inboundTextForPartnerAi,
  isGuestMessagingStoragePathForPartner,
  mimeFromGuestImagePath,
} from '@/lib/messaging/guest-chat-image'
import { partnerOrPlatformPublicUrl, partnerStorageObjectExists } from '@/lib/storage/partner-bunny-cdn'
import { WIDGET_PRODUCT_VECTOR_PICK_MAX } from '@/lib/messaging/partner-vision-constants'
import {
  customerMessageWantsSimilarCatalogVersusLastConsulted,
  inboundTextLooksLikeFollowUpConsultHeuristic,
} from '@/lib/messaging/partner-inventory-ai-search'
import { productCodesFromImageSignalText } from '@/lib/messaging/partner-ai-photo-item-consult'
import {
  fetchCustomerCareConversationByIdPg,
  fetchLastOutboundCustomerCareMessageBodyPg,
  fetchOutboundPayloadsAndBodiesNewestFirstPg,
  mergeConversationUiLocaleFromPg,
  mergeCustomerCareMessageRawPayloadPatchPg,
  resolveLinkedUserIdForCustomerCarePg,
  touchGuestViewerLastSeenFromPg,
} from '@/lib/db/customer-care-pg'
import { normalizeWebLocale } from '@/lib/i18n/config'
import {
  fetchMessagingPartnerAiEnabledFromPg,
  fetchMessagingPartnerAiSettingsFullFromPg,
} from '@/lib/db/messaging-partner-ai-settings-pg'
import { holdForStaff } from '@/lib/messaging/partner-ai-staff-hold-run'
import { resolveAwaitedDepositProof } from '@/lib/messaging/partner-ai-placed-order-care-run'
import {
  fetchPartnerInventoryPriceHintsByIdsFromPg,
  fetchPartnerInventoryRowByComparableSkuFromPg,
  fetchPartnerInventoryRowByIdForPartnerFromPg,
  fetchPartnerInventoryRowsByIdsInOrderFromPg,
} from '@/lib/db/messaging-partner-inventory-pg'
import { fetchGuestGenderForPartnerConsultCachePg } from '@/lib/db/partner-product-consult-cache-pg'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchMessagingPartnerByIdFromPg, isMessagingPartnerInboundOpen } from '@/lib/db/messaging-partners-pg'
import {
  prepareDeferredGuestPaymentVerification,
  verifyOrderPaymentProof,
  type TransferReceiptOcrResult,
} from '@/lib/messaging/guest-chat-ordering'
import {
  partnerAiRouteDecisionToPayload,
  routeIntentToLegacyWidgetIntent,
  type PartnerAiRouteDecision,
} from '@/lib/messaging/partner-ai-intent-router'
import { partnerAiMessageAloneSuggestsClarifyIntent } from '@/lib/messaging/partner-ai-unclear-intent'
import { classifyWidgetInboundIntent } from '@/lib/messaging/partner-ai-widget-intent-classifier'
import { inboundTextLooksLikePurchasePickListIntent } from '@/lib/messaging/partner-ai-purchase-intent'
import { shouldLockTopVisionMatch } from '@/lib/messaging/partner-ai-photo-item-consult'
import {
  detectAfterSalesGuestImage,
  ocrImageFullText,
  sendAfterSalesGuestImageReply,
  tryResolveOrderProductConsultFromAfterSalesImage,
  captionShouldSkipProductVision,
  type AfterSalesImageDetection,
} from '@/lib/messaging/partner-ai-after-sales-image'
import {
  buildClosestPhotoReply,
  buildShopPhotoNotice,
  captionReportsDefect,
  ocrLooksLikeCheckoutPage,
  PHOTO_CLOSEST_ASK_SCORE,
  strongestPhotoMatchFirst,
  type ShopPhotoCandidate,
  type ShopPhotoKind,
  type ShopPhotoMatch,
  type ShopPhotoNotice,
} from '@/lib/messaging/partner-ai-shop-photo'
import { photoReadPending, resolveShopPhoto, waitForPhotoRead } from '@/lib/messaging/partner-ai-shop-photo-run'
import { formatShippingLookupNeedIdReply } from '@/lib/messaging/partner-shipping-lookup'
import { zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import { buildViNoExactPhotoMatchReply } from '@/lib/messaging/partner-ai-shop-answer-rules'
import { isLikelyVideoOrStreamUrl } from '@/lib/messaging/is-likely-video-url'
import type { GuestProfileGender } from '@/lib/db/messaging-guest-pg'
import { trackFromUsageMetadata } from '@/lib/track-ai-usage'
type GuestVisionCandidatePayload = {
  inventoryId: string
  name: string
  sku: string | null
  image_url: string
  product_url?: string
  price_hint?: string
  score?: number
}

export type WidgetGuestImageBatchItemResult = {
  imageStoragePath: string
  imagePublicUrl: string | null
  messageId: string | null
  productPickCandidates: GuestVisionCandidatePayload[]
  autoSelectedTopCandidate: GuestVisionCandidatePayload | null
  paymentVerificationHandled: boolean
  afterSalesHandled?: boolean
  /** Ảnh màn mã đơn trong một lượt nhiều ảnh — route gom một tin, không trả từng ảnh. */
  pendingAfterSales?: AfterSalesImageDetection | null
  aiEnabled?: boolean
  matchedSource?: 'image_sku_match' | 'image_visual_lock' | 'caption_rank' | 'vector_auto' | null
  inboundForAi?: string | null
  imageCaption?: string | null
  locNorm?: ReturnType<typeof normalizeWebLocale>
}

type ImageProductSignal = {
  productCode: string
  /** Mã đọc được, mã sau «Mã SP», rồi biến thể O/0 — thử lần lượt trên kho. */
  productCodes: string[]
  gender: GuestProfileGender | null
  productType: string | null
}

type CaptionCandidateScore = {
  candidate: GuestVisionCandidatePayload
  score: number
  tokenHits: number
  skuHit: boolean
}

const IMAGE_AUTO_PICK_TOP1_MIN_SCORE = 0.86
const IMAGE_AUTO_PICK_TOP1_MIN_GAP = 0.06
const IMAGE_AUTO_PICK_SINGLE_MIN_SCORE = 0.9

function normalizeDetectedGender(raw: string): GuestProfileGender | null {
  const v = raw.trim().toLowerCase()
  if (!v) return null
  if (v === 'male' || v === 'man' || v === 'men' || v === 'boy' || v === 'nam') return 'male'
  if (v === 'female' || v === 'woman' || v === 'women' || v === 'girl' || v === 'nu' || v === 'nữ')
    return 'female'
  return null
}

function inferGenderFromText(text: string): GuestProfileGender | null {
  const t = text.trim().toLowerCase()
  if (!t || /\bunisex\b/i.test(t)) return null
  const hasMale = /\bnam\b|nam\s*giới|đàn\s*ông|\bmen'?s?\b/i.test(t)
  const hasFemale = /\bnữ\b|phụ\s*nữ|nữ\s*giới|\bwomen'?s?\b|\bladies\b/i.test(t)
  if (hasMale && !hasFemale) return 'male'
  if (hasFemale && !hasMale) return 'female'
  return null
}

const PRODUCT_TYPE_RULES: Array<{ re: RegExp; label: string }> = [
  {
    re: /(?:^|[^\p{L}\p{N}])(?:túi|tui\s+(?:xách|xach|đeo|deo|tote|da|nữ|nu|nam|công\s*sở|cong\s*so|kẹp|kep|mini|lớn|lon|nhỏ|nho)|bag|handbag|tote|crossbody|satchel|clutch)(?=$|[^\p{L}\p{N}])/iu,
    label: 'túi',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:đầm|dam\s*(?:váy|vay|dự\s*tiệc|du\s*tiec|nữ|nu|ôm|om|xòe|xoe|suông|suong|body|maxi)?|dress|gown)(?=$|[^\p{L}\p{N}])/iu,
    label: 'đầm',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:váy|chân\s*váy|chan\s*vay|skirt)(?=$|[^\p{L}\p{N}])/iu,
    label: 'váy',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:áo|ao\s+(?:sơ\s*mi|so\s*mi|khoác|khoac|thun|phông|phong|polo|len|phao|nỉ|ni|vest|blazer|kiểu|kieu|nam|nữ|nu)|shirt|blouse|hoodie|jacket|coat|blazer|sweater|cardigan)(?=$|[^\p{L}\p{N}])/iu,
    label: 'áo',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:quần|quan\s+(?:tây|tay|âu|au|jean|jeans|kaki|short|shorts|dài|dai|đùi|dui|nam|nữ|nu|ống|ong)|pants|trousers|jeans|shorts|leggings?)(?=$|[^\p{L}\p{N}])/iu,
    label: 'quần',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:giày|giay|dày\s+(?:da|nam|nữ|nu|lười|luoi|tây|tay|cao\s*gót|thể\s*thao)|shoes?|sneakers?|loafers?|boots?|heels?)(?=$|[^\p{L}\p{N}])/iu,
    label: 'giày',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:dép|dep\s+(?:lê|le|nam|nữ|nu|da|quai|xỏ|xo)|sandals?|slippers?|flip[- ]?flops?)(?=$|[^\p{L}\p{N}])/iu,
    label: 'dép',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:balo|ba\s*lô|ba\s*lo|backpack)(?=$|[^\p{L}\p{N}])/iu,
    label: 'ba lô',
  },
  {
    re: /(?:^|[^\p{L}\p{N}])(?:ví|vi\s+(?:da|nam|nữ|nu|ngắn|ngan|dài|dai|cầm\s*tay|cam\s*tay|gấp|gap)|wallet|purse)(?=$|[^\p{L}\p{N}])/iu,
    label: 'ví',
  },
]

export function normalizeDetectedProductType(raw: string): string | null {
  const t = raw.trim().toLowerCase()
  if (!t) return null
  for (const rule of PRODUCT_TYPE_RULES) {
    if (rule.re.test(t)) return rule.label
  }
  return null
}

function inferProductTypeFromText(text: string): string | null {
  return normalizeDetectedProductType(text)
}

function normalizeIntentTextForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenizeIntentText(text: string): string[] {
  const stop = new Set([
    'ban',
    'shop',
    'cho',
    'minh',
    'em',
    'chi',
    'anh',
    'xin',
    'link',
    'sp',
    'san',
    'pham',
    'voi',
    'nhe',
    'nha',
    'a',
    'ah',
    'la',
    'nay',
    'do',
    'giup',
    'tu',
    'van',
  ])
  return normalizeIntentTextForMatch(text)
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w))
}

function rankVisionCandidatesByCaption(
  candidates: GuestVisionCandidatePayload[],
  caption: string
): {
  ranked: GuestVisionCandidatePayload[]
  preferred: GuestVisionCandidatePayload | null
} {
  const capNorm = normalizeIntentTextForMatch(caption)
  if (!capNorm || candidates.length < 1) return { ranked: candidates, preferred: null }

  const capTokens = tokenizeIntentText(caption)
  const requestedType = inferProductTypeFromText(caption)

  const scored: CaptionCandidateScore[] = candidates.map((candidate) => {
    const nameNorm = normalizeIntentTextForMatch(candidate.name)
    const skuNorm = normalizeIntentTextForMatch(candidate.sku ?? '')
    const candidateType = inferProductTypeFromText(candidate.name)
    let score = (typeof candidate.score === 'number' ? candidate.score : 0) * 2
    let tokenHits = 0
    let skuHit = false

    if (skuNorm && capNorm.includes(skuNorm)) {
      score += 12
      skuHit = true
    }

    for (const token of capTokens) {
      if (nameNorm.includes(token)) {
        score += 1.4
        tokenHits += 1
      }
    }

    if (tokenHits >= 2) score += 2
    if (requestedType && candidateType) {
      score += requestedType === candidateType ? 2 : -1
    }
    if (nameNorm && capNorm.includes(nameNorm)) {
      score += 5
      tokenHits += 2
    }

    return { candidate, score, tokenHits, skuHit }
  })

  scored.sort((a, b) => b.score - a.score)
  const ranked = scored.map((x) => x.candidate)
  const top = scored[0] ?? null
  const second = scored[1] ?? null
  if (!top) return { ranked, preferred: null }

  const clearBySku = top.skuHit
  const clearByText =
    top.tokenHits >= 2 &&
    top.score >= 4 &&
    (!second || top.score - second.score >= 2)

  return { ranked, preferred: clearBySku || clearByText ? top.candidate : null }
}

function shouldAutoPickTopImageCandidate(
  candidates: GuestVisionCandidatePayload[],
  detectedProductType: string | null,
  options?: { ignoreTypeMismatch?: boolean }
): GuestVisionCandidatePayload | null {
  if (!candidates.length) return null
  const top = candidates[0]
  const topScore = typeof top.score === 'number' && Number.isFinite(top.score) ? top.score : null
  if (topScore === null) return null

  const topType = inferProductTypeFromText(top.name)
  if (!options?.ignoreTypeMismatch && detectedProductType && topType && detectedProductType !== topType) return null

  if (candidates.length === 1) {
    return topScore >= IMAGE_AUTO_PICK_SINGLE_MIN_SCORE ? top : null
  }

  const second = candidates[1]
  const secondScore = typeof second?.score === 'number' && Number.isFinite(second.score) ? second.score : null
  if (secondScore === null) {
    return topScore >= IMAGE_AUTO_PICK_SINGLE_MIN_SCORE ? top : null
  }
  const gap = topScore - secondScore
  if (topScore >= IMAGE_AUTO_PICK_TOP1_MIN_SCORE && gap >= IMAGE_AUTO_PICK_TOP1_MIN_GAP) {
    return top
  }
  return null
}

function inferInventoryRowGender(row: {
  name?: string | null
  description?: string | null
  consult_note?: string | null
}): GuestProfileGender | null {
  const blob = `${row.name ?? ''} ${row.description ?? ''} ${row.consult_note ?? ''}`.toLowerCase()
  if (!blob.trim() || /\bunisex\b/i.test(blob)) return null
  const hasMale = /\bnam\b|nam\s*giới|đàn\s*ông|\bmen'?s?\b/i.test(blob)
  const hasFemale = /\bnữ\b|phụ\s*nữ|nữ\s*giới|\bwomen'?s?\b|\bladies\b/i.test(blob)
  if (hasMale && !hasFemale) return 'male'
  if (hasFemale && !hasMale) return 'female'
  return null
}

function buildAddressingHintByProductGender(gender: GuestProfileGender | null): string {
  if (gender === 'female') {
    return '[Addressing rule: Product is female-oriented. In message to customer, use "chị" (or "em/chị"), do NOT call customer "anh".]'
  }
  if (gender === 'male') {
    return '[Addressing rule: Product is male-oriented. In message to customer, use "anh" (or "em/anh"), avoid calling customer "chị".]'
  }
  return ''
}

function inferInventoryRowProductType(row: {
  name?: string | null
  description?: string | null
  consult_note?: string | null
}): string | null {
  return inferProductTypeFromText(`${row.name ?? ''} ${row.description ?? ''} ${row.consult_note ?? ''}`)
}

function genderAffinityScore(
  row: { name?: string | null; description?: string | null; consult_note?: string | null },
  gender: GuestProfileGender
): number {
  const inferred = inferInventoryRowGender(row)
  if (inferred === gender) return 2
  if (inferred === null) return 1
  return -2
}

async function analyzeProductSignalFromImage(
  imageBuffer: Buffer,
  mime: string
): Promise<ImageProductSignal | null> {
  const apiKey = process.env.GOOGLE_API_KEY?.trim()
  if (!apiKey) return null
  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
    const prompt =
      'Read this shop product screenshot. Extract the product code printed after the label "Mã SP" or "SKU", plus gender target and product type.' +
      ' productCode is only a shop SKU: one letter plus 4 digits (O1040) or two letters plus 4 digits (AB1234), keeping letter O distinct from zero.' +
      ' Do not return the label "Mã SP", the site name, or the clock.' +
      ' Return strict JSON only: {"productCode":"", "gender":"male|female|unknown", "productType":""}.' +
      ' If no reliable code, productCode must be empty string.'
    const res = await model.generateContent([
      prompt,
      { inlineData: { data: imageBuffer.toString('base64'), mimeType: mime } },
    ] as never)
    void trackFromUsageMetadata(
      res.response.usageMetadata,
      'gemini-2.5-flash',
      'messaging-widget-product-signal-vision',
      null
    )
    const raw = res.response.text().trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
    const parsed = JSON.parse(raw) as { productCode?: unknown; gender?: unknown; productType?: unknown }
    const rawCode = typeof parsed.productCode === 'string' ? parsed.productCode.trim() : ''
    const productCodes = productCodesFromImageSignalText(rawCode)
    const productCode = productCodes[0] ?? ''
    const gender = typeof parsed.gender === 'string' ? normalizeDetectedGender(parsed.gender) : null
    const productType =
      typeof parsed.productType === 'string' ? normalizeDetectedProductType(parsed.productType) : null
    if (!productCode && !gender && !productType) return null
    return { productCode, productCodes, gender, productType }
  } catch {
    return null
  }
}

function productTypeLabelForLocale(locale: string, productType?: string | null): string {
  const t = productType?.trim() || ''
  if (!t) return locale === 'vi' ? 'sản phẩm' : 'product'
  if (locale === 'vi') return t
  return 'product'
}

function buildViReminderFollowUpFromCustomerText(text: string, address: 'anh' | 'chị' | 'bạn'): string {
  const cap = address.charAt(0).toUpperCase() + address.slice(1)
  const t = text.trim().toLowerCase()
  if (!t) return `${cap} chọn giúp em 1 mẫu trước, em tư vấn ngay theo đúng nhu cầu của ${address}.`
  if (/\bgia\b|giá|bao nhiêu|nhiêu tiền|price/i.test(t)) {
    return `${cap} chọn giúp em 1 mẫu trước, em báo giá và tư vấn chi tiết ngay ạ.`
  }
  if (/bao giờ|khi nào|giao|ship|nhận hàng|giao nhanh|thời gian/i.test(t)) {
    return `${cap} chọn giúp em 1 mẫu trước, em báo thời gian giao cụ thể cho mẫu đó ngay ạ.`
  }
  if (/size|số đo|chiều cao|cân nặng|vừa|form/i.test(t)) {
    return `${cap} chọn giúp em 1 mẫu trước, em tư vấn size chuẩn theo mẫu đó ngay ạ.`
  }
  if (/màu|mau|color|đen|trắng|đỏ|hồng|xanh|nâu|kem|be/i.test(t)) {
    return `${cap} chọn giúp em 1 mẫu trước, em kiểm tra màu và tư vấn mẫu phù hợp ngay ạ.`
  }
  return `${cap} chọn giúp em 1 mẫu trước, em tư vấn chi tiết đúng ý ${address} ngay ạ.`
}

/** Shop thời trang: ảnh chưa khớp đúng mẫu nào thì gửi câu nói thẳng; ảnh sau không lặp nguyên câu. */
async function fashionPhotoReplyState(
  partnerId: string,
  conversationId: string
): Promise<{ alreadySaid: boolean } | null> {
  try {
    const partner = await fetchMessagingPartnerByIdFromPg(partnerId)
    if (partner?.industry_key !== 'fashion') return null
    const recent = await fetchOutboundPayloadsAndBodiesNewestFirstPg(conversationId, 6)
    return {
      alreadySaid: recent.some(
        (row) => (row.raw_payload as { source?: unknown } | null)?.source === 'guest_vision_pick_reminder'
      ),
    }
  } catch (e) {
    console.warn('[widget-guest-post] photo reply state', e)
    return null
  }
}

function buildVisionPickReminder(
  uiLocale?: string | null,
  productGender?: GuestProfileGender | null,
  productType?: string | null,
  customerText?: string | null,
  customerGender?: GuestProfileGender | null,
  fashionShop?: { alreadySaid: boolean } | null
): string {
  const locale = normalizeWebLocale(String(uiLocale ?? '').trim()) ?? 'vi'
  const typeLabel = productTypeLabelForLocale(locale, productType)
  const preferredGender = customerGender ?? productGender ?? null
  const viAddress = preferredGender === 'male' ? 'anh' : preferredGender === 'female' ? 'chị' : 'bạn'
  const viFollow = buildViReminderFollowUpFromCustomerText(customerText ?? '', viAddress)
  if (locale === 'en') {
    return `I found a few ${typeLabel} samples similar to your image. Please tap the one you want advice on.`
  }
  if (locale === 'zh') {
    return '我找到了几款与您图片相似的商品。请先选择您想咨询的款式。'
  }
  if (locale === 'ja') {
    return '画像に近い商品をいくつか見つけました。相談したい商品を選んでください。'
  }
  if (locale === 'ko') {
    return '보내주신 이미지와 비슷한 상품 샘플을 찾았어요. 상담받고 싶은 상품을 먼저 선택해 주세요.'
  }
  if (fashionShop) return buildViNoExactPhotoMatchReply(typeLabel, viAddress, viFollow, fashionShop.alreadySaid)
  return `Em tìm thêm vài mẫu ${typeLabel} để ${viAddress} tham khảo. ${viFollow}`
}

/** Khi ảnh + carousel: khách đã nêu ý mua — gợi ý theo ảnh + hướng dẫn Mua ngay / lên đơn. */
function buildVisionPickPurchaseIntentReminder(
  uiLocale?: string | null,
  productGender?: GuestProfileGender | null,
  customerGender?: GuestProfileGender | null,
  productType?: string | null
): string {
  const locale = normalizeWebLocale(String(uiLocale ?? '').trim()) ?? 'vi'
  const typeLabel = productTypeLabelForLocale(locale, productType)
  const preferredGender = customerGender ?? productGender ?? null
  const viAddress = preferredGender === 'male' ? 'anh' : preferredGender === 'female' ? 'chị' : 'bạn'
  const cap = viAddress.charAt(0).toUpperCase() + viAddress.slice(1)
  if (locale === 'en') {
    return `Below are ${typeLabel} picks close to your photo. Tap **Buy now** to place an order, or **Consult** if you need more help.`
  }
  if (locale === 'zh') {
    return `以下是与您照片相近的${typeLabel}款式。请点击**立即购买**下单，或点**咨询**获取更多帮助。`
  }
  if (locale === 'ja') {
    return `お写真に近い${typeLabel}をいくつかご案内します。**今すぐ購入**で注文するか、**相談**で詳しく聞いてください。`
  }
  if (locale === 'ko') {
    return `보내주신 사진과 비슷한 ${typeLabel}를 모았어요. **바로 구매**로 주문하시거나 **상담**을 눌러 도움을 받으세요.`
  }
  return `Dạ, em gửi ${viAddress} danh sách mẫu ${typeLabel} gần giống ảnh ${viAddress} gửi để tham khảo. ${cap} chọn mẫu ưng ý rồi bấm **Mua ngay** để lên đơn mua hàng, hoặc bấm **Tư vấn** để bên em hỗ trợ thêm ạ.`
}

/** Poll widget: OCR + vision + tin shop sau khi đã lưu ảnh inbound. */
export const GUEST_IMAGE_FOLLOW_UP_TYPING_MS = 75_000

type GuestImageFollowUpContext = {
  partnerId: string
  externalThreadId: string
  linkedUserId?: string | null
  guestAccountId?: string | null
  conversationId: string
  messageId: string
  imagePath: string
  imagePublicUrl: string | null
  mime: string
  text: string
  body: string
  uiLocale?: string | null
  locNorm: ReturnType<typeof normalizeWebLocale>
  isProductCardConsult: boolean
  trustedEmbedProductAnchor: boolean
  deferImageBatchReply: boolean
  pageContextSku: string
  pageContextInventoryId: string
  pageContextHasAny: boolean
  pageContextImageForPayload: string
  pageContextImageUrl2: string
  pageContextProductUrl: string
  pageContextSource: string
  configuredGuestGender: GuestProfileGender | null
  landingSourceUrl?: string | null
}

const PHOTO_SIMILAR_MAX = 6

/** Đọc kỹ ảnh (loại ảnh, cắt món đồ, so với trang đang mở) chỉ cho shop thời trang, khách dùng tiếng Việt. */
async function readsShopPhotos(ctx: GuestImageFollowUpContext): Promise<boolean> {
  if (!isPgConfigured() || (ctx.locNorm ?? 'vi') !== 'vi') return false
  try {
    return (await fetchMessagingPartnerByIdFromPg(ctx.partnerId))?.industry_key === 'fashion'
  } catch {
    return false
  }
}

/** Ảnh Zalo đầy bạn bè, giỏ hàng, nhãn hàng, ảnh chụp chat: trả lời đúng việc trong ảnh. */
async function sendShopPhotoNotice(
  ctx: GuestImageFollowUpContext,
  kind: ShopPhotoNotice | 'order',
  productName: string
): Promise<boolean> {
  const source = `guest_photo_${kind}_reply`
  const recent = await fetchOutboundPayloadsAndBodiesNewestFirstPg(ctx.conversationId, 6)
  const saidBefore = recent.some((row) => (row.raw_payload as { source?: unknown } | null)?.source === source)
  /** Một lượt nhiều ảnh cùng loại chỉ cần một câu. */
  if (saidBefore && ctx.deferImageBatchReply) return true
  const address =
    ctx.configuredGuestGender === 'male' ? 'anh' : ctx.configuredGuestGender === 'female' ? 'chị' : 'anh/chị'
  const settings = await fetchMessagingPartnerAiSettingsFullFromPg(ctx.partnerId)
  const sent = await insertMessage({
    conversationId: ctx.conversationId,
    direction: 'outbound',
    body:
      kind === 'order'
        ? formatShippingLookupNeedIdReply(ctx.uiLocale)
        : buildShopPhotoNotice({
            kind,
            address,
            zaloDial: zaloContactFromShopGuidance(settings?.product_consultation_context).dial,
            productName,
            alreadySaid: saidBefore,
          }),
    rawPayload: { source, trigger_message_id: ctx.messageId } as Json,
  })
  return !('error' in sent)
}

type HeldGuestImage = Omit<GuestImageFollowUpContext, 'externalThreadId' | 'linkedUserId' | 'guestAccountId'>

async function holdGuestImageForStaff(ctx: GuestImageFollowUpContext): Promise<boolean> {
  if ((await fetchMessagingPartnerByIdFromPg(ctx.partnerId))?.industry_key !== 'fashion') return false
  const held: Partial<GuestImageFollowUpContext> = { ...ctx, deferImageBatchReply: false }
  delete held.externalThreadId
  delete held.linkedUserId
  delete held.guestAccountId
  return holdForStaff({
    partnerId: ctx.partnerId,
    conversationId: ctx.conversationId,
    messageId: ctx.messageId,
    note: { kind: 'photo', input: held },
  })
}

/** Hết giờ nhường nhân viên: đọc ảnh và trả lời như lúc khách vừa gửi. */
export async function resumeHeldGuestImage(held: HeldGuestImage): Promise<void> {
  const conv = await fetchCustomerCareConversationByIdPg(held.conversationId)
  if (!conv) return
  await readGuestImage({
    ...held,
    externalThreadId: conv.external_thread_id,
    linkedUserId: conv.linked_user_id,
    guestAccountId: conv.guest_account_id,
  })
}

/** Đánh dấu đọc xong ảnh, kể cả khi lỗi, để tin chữ khách gửi ngay sau ảnh không phải đợi thêm. */
async function readGuestImage(ctx: GuestImageFollowUpContext): Promise<WidgetGuestImageBatchItemResult> {
  try {
    return await processGuestImageFollowUp(ctx)
  } finally {
    await mergeCustomerCareMessageRawPayloadPatchPg(ctx.messageId, { photo_read_at: new Date().toISOString() })
  }
}

async function processGuestImageFollowUp(
  ctx: GuestImageFollowUpContext
): Promise<WidgetGuestImageBatchItemResult> {
  let productPickCandidates: GuestVisionCandidatePayload[] = []
  let detectedProductGender: GuestProfileGender | null = null
  let detectedProductType: string | null = null
  let imageMatchedInventoryContext: { inventoryId: string; sku: string } | null = null
  let autoSelectedTopCandidate: GuestVisionCandidatePayload | null = null
  let matchedSource: WidgetGuestImageBatchItemResult['matchedSource'] = null
  let imageSkuMatchDirectConsult = false
  let deferredPaymentVerify: { orderId: string; ocr: TransferReceiptOcrResult } | null = null
  let afterSalesPending: AfterSalesImageDetection | null = null
  let paymentVerificationHandled = false
  let afterSalesHandled = false
  let pendingAfterSales: AfterSalesImageDetection | null = null
  let photoKind: ShopPhotoKind | null = null
  let photoMatch: ShopPhotoMatch | null = null
  let photoProductName = ''
  let closestPhoto: ShopPhotoCandidate | null = null
  const imageCaption = ctx.text.trim()
  const linkedUserId = ctx.linkedUserId ?? null

  try {
    if (isPgConfigured() && ctx.imagePublicUrl) {
      const prep = await prepareDeferredGuestPaymentVerification({
        partnerId: ctx.partnerId,
        externalThreadId: ctx.externalThreadId,
        imagePublicUrl: ctx.imagePublicUrl,
      })
      if (prep.defer) {
        deferredPaymentVerify = { orderId: prep.orderId, ocr: prep.ocr }
      }
    }
  } catch (e) {
    console.warn('[widget-guest-post] payment receipt detection', e)
  }

  let aiEnabled = false
  if (isPgConfigured()) {
    const fromPg = await fetchMessagingPartnerAiEnabledFromPg(ctx.partnerId)
    if (fromPg !== null) {
      aiEnabled = fromPg.enabled
    }
  }

  /** Nhân viên vừa nhắn trong chat: AI nhường 10 phút, chưa đọc ảnh. Ảnh chuyển khoản cho đơn thì vẫn đối chiếu ngay. */
  if (aiEnabled && !deferredPaymentVerify && (await holdGuestImageForStaff(ctx))) {
    return {
      imageStoragePath: ctx.imagePath,
      imagePublicUrl: ctx.imagePublicUrl,
      messageId: ctx.messageId,
      productPickCandidates: [],
      autoSelectedTopCandidate: null,
      paymentVerificationHandled: false,
      afterSalesHandled: true,
      aiEnabled,
    }
  }

  /** Shop vừa xin ảnh chuyển cọc: nhận ảnh, báo quản trị, không đem ảnh đi tìm mẫu. */
  try {
    const proofUrl = ctx.imagePublicUrl
    if (aiEnabled && proofUrl && !deferredPaymentVerify && !ctx.isProductCardConsult) {
      const proof = await resolveAwaitedDepositProof({
        partnerId: ctx.partnerId,
        conversationId: ctx.conversationId,
        messageId: ctx.messageId,
        caption: imageCaption,
        guidance: async () => (await fetchMessagingPartnerAiSettingsFullFromPg(ctx.partnerId))?.product_consultation_context,
        readText: () => ocrImageFullText(proofUrl),
      })
      if (proof) {
        const sent = await insertMessage({
          conversationId: ctx.conversationId,
          direction: 'outbound',
          body: proof.body,
          rawPayload: { source: 'guest_after_sales_image_reply', trigger_message_id: ctx.messageId, ...proof.payload } as Json,
        })
        afterSalesHandled = !('error' in sent)
      }
    }
  } catch (e) {
    console.warn('[widget-guest-post] awaited deposit proof', e)
  }

  try {
    if (aiEnabled && ctx.imagePublicUrl && !deferredPaymentVerify && !afterSalesHandled && !ctx.isProductCardConsult) {
      afterSalesPending = await detectAfterSalesGuestImage({
        partnerId: ctx.partnerId,
        externalThreadId: ctx.externalThreadId,
        caption: imageCaption,
        imagePublicUrl: ctx.imagePublicUrl,
      })
    }
  } catch (e) {
    console.warn('[widget-guest-post] after-sales image detect', e)
  }

  const readsPhotos = aiEnabled && !ctx.isProductCardConsult && (await readsShopPhotos(ctx))
  /** Trang giỏ hàng có mã giảm giá WELCOME188 từng bị đọc thành mã đơn. */
  if (
    readsPhotos &&
    afterSalesPending?.kind === 'order_code_screen' &&
    ocrLooksLikeCheckoutPage(afterSalesPending.ocrText)
  ) {
    afterSalesPending = null
    photoKind = 'cart'
  }

  try {
    if (
      aiEnabled &&
      !photoKind &&
      !deferredPaymentVerify &&
      !afterSalesPending &&
      !afterSalesHandled &&
      !ctx.isProductCardConsult &&
      !ctx.trustedEmbedProductAnchor &&
      !captionShouldSkipProductVision(imageCaption)
    ) {
      const src = ctx.imagePublicUrl || (await partnerOrPlatformPublicUrl(ctx.partnerId, ctx.imagePath))
      const imgRes = await fetch(src)
      const buf = imgRes.ok ? Buffer.from(await imgRes.arrayBuffer()) : null
      if (buf) {
        const imageSignal = await analyzeProductSignalFromImage(buf, ctx.mime)
        if (imageSignal?.gender) {
          detectedProductGender = imageSignal.gender
        }
        if (imageSignal?.productType) {
          detectedProductType = imageSignal.productType
        }
        const codesToMatch = imageSignal?.productCodes?.length
          ? imageSignal.productCodes
          : imageSignal?.productCode
            ? [imageSignal.productCode]
            : []
        for (const code of codesToMatch) {
          const matchedBySku = await fetchPartnerInventoryRowByComparableSkuFromPg(ctx.partnerId, code)
          if (!matchedBySku) continue
          const matchedSku = (matchedBySku.sku ?? code).trim().slice(0, 128)
          imageSkuMatchDirectConsult = true
          matchedSource = 'image_sku_match'
          imageMatchedInventoryContext = {
            inventoryId: matchedBySku.id,
            sku: matchedSku,
          }
          autoSelectedTopCandidate = {
            inventoryId: matchedBySku.id,
            name: String(matchedBySku.name ?? '').trim(),
            sku: matchedSku || null,
            image_url: String(matchedBySku.image_url ?? '').trim(),
            ...(matchedBySku.product_url?.trim() ? { product_url: matchedBySku.product_url.trim() } : {}),
            ...(matchedBySku.price_hint?.trim() ? { price_hint: matchedBySku.price_hint.trim() } : {}),
            score: 1,
          }
          detectedProductGender =
            inferInventoryRowGender({
              name: matchedBySku.name,
              description: matchedBySku.description,
              consult_note: matchedBySku.consult_note,
            }) ?? detectedProductGender
          detectedProductType =
            inferInventoryRowProductType({
              name: matchedBySku.name,
              description: matchedBySku.description,
              consult_note: matchedBySku.consult_note,
            }) ?? detectedProductType
          break
        }

        if (!imageSkuMatchDirectConsult) {
          const search = await geminiProductSearchFromImageBufferViaVectorDb(buf, ctx.partnerId, {
            maxResults: WIDGET_PRODUCT_VECTOR_PICK_MAX,
            userId: linkedUserId,
          })
          if (search.error) {
            console.error('[widget-guest-post] image candidate search error', {
              partnerId: ctx.partnerId,
              error: search.error,
            })
          }
          const candidateIds = search.candidates.map((c) => c.inventoryId)
          const priceById = new Map<string, string>()
          if (candidateIds.length > 0 && isPgConfigured()) {
            const priceFromPg = await fetchPartnerInventoryPriceHintsByIdsFromPg(ctx.partnerId, candidateIds)
            if (priceFromPg !== null) {
              for (const [id, hint] of priceFromPg) priceById.set(id, hint)
            }
          }
          productPickCandidates = search.candidates.map((c) => ({
            inventoryId: c.inventoryId,
            name: c.name,
            sku: c.sku,
            image_url: c.image_url,
            ...(c.product_url ? { product_url: c.product_url } : {}),
            ...(c.price_hint?.trim()
              ? { price_hint: c.price_hint.trim() }
              : priceById.get(c.inventoryId)?.trim()
                ? { price_hint: priceById.get(c.inventoryId) }
                : {}),
            ...(typeof c.score === 'number' ? { score: c.score } : {}),
          }))

          if (!detectedProductType && productPickCandidates.length > 0) {
            detectedProductType = inferProductTypeFromText(productPickCandidates[0].name)
          }
          if (!detectedProductGender && productPickCandidates.length > 0) {
            detectedProductGender = inferGenderFromText(productPickCandidates[0].name)
          }

          if (detectedProductGender && productPickCandidates.length > 1 && isPgConfigured()) {
            const rows = await fetchPartnerInventoryRowsByIdsInOrderFromPg(ctx.partnerId, candidateIds)
            const scoreById = new Map<string, number>()
            for (const row of rows ?? []) {
              scoreById.set(
                row.id,
                genderAffinityScore(
                  { name: row.name, description: row.description, consult_note: row.consult_note },
                  detectedProductGender
                )
              )
            }
            productPickCandidates = [...productPickCandidates].sort((a, b) => {
              const sa = scoreById.get(a.inventoryId) ?? 0
              const sb = scoreById.get(b.inventoryId) ?? 0
              if (sb !== sa) return sb - sa
              return (b.score ?? 0) - (a.score ?? 0)
            })
          }
          productPickCandidates = strongestPhotoMatchFirst(productPickCandidates)

          const caption = imageCaption.trim()
          const topVisionScore =
            typeof productPickCandidates[0]?.score === 'number' ? productPickCandidates[0].score : null
          const lockTopPhotoItem = shouldLockTopVisionMatch({ topScore: topVisionScore })
          const holdImageSearchCarouselForPurchaseIntent =
            caption.length > 0 &&
            inboundTextLooksLikePurchasePickListIntent(caption) &&
            !lockTopPhotoItem

          if (lockTopPhotoItem && productPickCandidates[0] && !autoSelectedTopCandidate) {
            autoSelectedTopCandidate = productPickCandidates[0]
            matchedSource = 'image_visual_lock'
            imageMatchedInventoryContext = {
              inventoryId: productPickCandidates[0].inventoryId,
              sku: (productPickCandidates[0].sku ?? '').trim().slice(0, 128),
            }
            detectedProductType =
              detectedProductType ?? inferProductTypeFromText(productPickCandidates[0].name)
          }

          if (readsPhotos && !lockTopPhotoItem) {
            const photo = await resolveShopPhoto({
              partnerId: ctx.partnerId,
              buf,
              mime: ctx.mime,
              candidates: productPickCandidates,
              landingUrl: ctx.landingSourceUrl,
              caption,
              maxResults: WIDGET_PRODUCT_VECTOR_PICK_MAX,
              userId: linkedUserId,
            })
            if (photo) {
              photoKind = photo.reading.kind
              photoProductName = photo.reading.productName
              productPickCandidates = photo.candidates
              closestPhoto = photo.closest
              if (photo.reading.kind === 'order' && photo.reading.orderCode) {
                afterSalesPending = { kind: 'order_code_screen', ocrText: `Mã đơn ${photo.reading.orderCode}` }
              }
              if (photo.picked) {
                photoMatch = photo.match
                autoSelectedTopCandidate = photo.picked
                matchedSource = photo.match === 'shape' ? 'image_visual_lock' : 'image_sku_match'
                imageMatchedInventoryContext = {
                  inventoryId: photo.picked.inventoryId,
                  sku: (photo.picked.sku ?? '').trim().slice(0, 128),
                }
                detectedProductType = inferProductTypeFromText(photo.picked.name) ?? detectedProductType
                detectedProductGender = inferGenderFromText(photo.picked.name) ?? detectedProductGender
              } else if (photo.closest) {
                const { inventoryId } = photo.closest
                productPickCandidates = [
                  photo.closest,
                  ...photo.candidates.filter((c) => c.inventoryId !== inventoryId),
                ].slice(0, PHOTO_SIMILAR_MAX)
              }
            }
          }

          if (caption && productPickCandidates.length > 1 && !lockTopPhotoItem && !autoSelectedTopCandidate) {
            const rerank = rankVisionCandidatesByCaption(productPickCandidates, caption)
            productPickCandidates = rerank.ranked
            if (rerank.preferred && !holdImageSearchCarouselForPurchaseIntent) {
              autoSelectedTopCandidate = rerank.preferred
              matchedSource = 'caption_rank'
              closestPhoto = null
              imageMatchedInventoryContext = {
                inventoryId: rerank.preferred.inventoryId,
                sku: (rerank.preferred.sku ?? '').trim().slice(0, 128),
              }
              detectedProductType = detectedProductType ?? inferProductTypeFromText(rerank.preferred.name)
            }
          }

          if (!holdImageSearchCarouselForPurchaseIntent && !autoSelectedTopCandidate) {
            const vectorAutoByImage =
              shouldAutoPickTopImageCandidate(productPickCandidates, detectedProductType) ??
              (caption
                ? shouldAutoPickTopImageCandidate(productPickCandidates, detectedProductType, {
                    ignoreTypeMismatch: true,
                  })
                : null)
            const topCandidate =
              vectorAutoByImage ??
              shouldAutoPickTopImageCandidate(productPickCandidates, detectedProductType, {
                ignoreTypeMismatch: caption.length > 0,
              })
            if (topCandidate) {
              autoSelectedTopCandidate = topCandidate
              matchedSource = 'vector_auto'
              imageMatchedInventoryContext = {
                inventoryId: topCandidate.inventoryId,
                sku: (topCandidate.sku ?? '').trim().slice(0, 128),
              }
              detectedProductType = detectedProductType ?? inferProductTypeFromText(topCandidate.name)
            }
          }
        }
      }
    }
  } catch (e) {
    console.error('[widget-guest-post] image candidate search', e)
  }

  const visionPatch: Record<string, unknown> = {}
  if (productPickCandidates.length > 0 && !autoSelectedTopCandidate) {
    visionPatch.vision_pick_required = true
    visionPatch.vision_candidates = productPickCandidates
  }
  if (autoSelectedTopCandidate && !imageSkuMatchDirectConsult) {
    visionPatch.vision_auto_selected = true
    visionPatch.vision_selected_inventory_id = autoSelectedTopCandidate.inventoryId
    visionPatch.vision_selected_product_label = `${autoSelectedTopCandidate.name}${
      autoSelectedTopCandidate.sku ? ` (SKU ${autoSelectedTopCandidate.sku})` : ''
    }`
    visionPatch.vision_selected_at = new Date().toISOString()
  }
  if (ctx.pageContextHasAny || imageMatchedInventoryContext) {
    const src =
      ctx.pageContextSource ||
      (imageSkuMatchDirectConsult || photoMatch === 'page' || photoMatch === 'name'
        ? 'image_sku_match'
        : imageMatchedInventoryContext
          ? 'image_visual_lock'
          : '')
    visionPatch.page_context = {
      ...((ctx.pageContextSku || imageMatchedInventoryContext?.sku)
        ? { sku: ctx.pageContextSku || imageMatchedInventoryContext?.sku }
        : {}),
      ...(ctx.pageContextImageForPayload ? { image_url: ctx.pageContextImageForPayload } : {}),
      ...(ctx.pageContextImageUrl2 ? { image_url_2: ctx.pageContextImageUrl2 } : {}),
      ...(src === 'product_card_consult' && ctx.pageContextProductUrl
        ? { product_url: ctx.pageContextProductUrl }
        : {}),
      ...(ctx.pageContextInventoryId || imageMatchedInventoryContext?.inventoryId
        ? { inventory_id: ctx.pageContextInventoryId || imageMatchedInventoryContext?.inventoryId }
        : {}),
      ...(src ? { source: src } : {}),
    }
  }
  if (detectedProductGender) visionPatch.product_gender_intent = detectedProductGender
  if (detectedProductType) visionPatch.product_type_intent = detectedProductType
  if (photoMatch) visionPatch.photo_match = photoMatch
  if (photoKind) visionPatch.photo_kind = photoKind
  if (Object.keys(visionPatch).length > 0) {
    try {
      await mergeCustomerCareMessageRawPayloadPatchPg(ctx.messageId, visionPatch)
    } catch (e) {
      console.warn('[widget-guest-post] patch image analysis payload', e)
    }
  }

  if (deferredPaymentVerify) {
    try {
      const v = await verifyOrderPaymentProof({
        partnerId: ctx.partnerId,
        externalThreadId: ctx.externalThreadId,
        orderId: deferredPaymentVerify.orderId,
        proofImageStoragePath: ctx.imagePath,
        linkedUserId: ctx.linkedUserId,
        guestAccountId: ctx.guestAccountId,
        preReadOcr: deferredPaymentVerify.ocr,
      })
      if ('error' in v) console.warn('[widget-guest-post] verifyOrderPaymentProof', v.error)
      else paymentVerificationHandled = true
    } catch (e) {
      console.warn('[widget-guest-post] verifyOrderPaymentProof', e)
    }
  }

  if (afterSalesPending) {
    try {
      const orderProduct = await tryResolveOrderProductConsultFromAfterSalesImage({
        partnerId: ctx.partnerId,
        conversationId: ctx.conversationId,
        caption: imageCaption,
        detection: afterSalesPending,
      })
      if (orderProduct) {
        await mergeCustomerCareMessageRawPayloadPatchPg(ctx.messageId, {
          page_context: {
            sku: orderProduct.sku,
            inventory_id: orderProduct.inventoryId,
            source: 'product_card_consult',
          },
          order_product_consult: true,
          ...(orderProduct.orderCode ? { order_code: orderProduct.orderCode } : {}),
          ...(orderProduct.orderCode
            ? {
                bound_order: {
                  order_code: orderProduct.orderCode,
                  status: '',
                  status_label: '',
                  payment_status_label: '',
                  items: [
                    {
                      product_name: '',
                      selected_size: '',
                      selected_color_name: '',
                      quantity: 1,
                      product_sku: orderProduct.sku,
                    },
                  ],
                  source: 'order_image',
                  bound_at: new Date().toISOString(),
                },
              }
            : {}),
        })
        imageMatchedInventoryContext = {
          inventoryId: orderProduct.inventoryId,
          sku: orderProduct.sku,
        }
        afterSalesPending = null
      } else if (ctx.deferImageBatchReply && afterSalesPending.kind === 'order_code_screen') {
        afterSalesHandled = true
        pendingAfterSales = afterSalesPending
      } else {
        afterSalesHandled = await sendAfterSalesGuestImageReply({
          partnerId: ctx.partnerId,
          conversationId: ctx.conversationId,
          triggerMessageId: ctx.messageId,
          caption: imageCaption,
          detection: afterSalesPending,
          uiLocale: ctx.uiLocale,
          externalThreadId: ctx.externalThreadId,
        })
      }
    } catch (e) {
      console.warn('[widget-guest-post] after-sales image reply', e)
    }
  }

  /** Ảnh nhãn hàng hay ảnh chụp chat có câu hỏi kèm thì để AI trả lời câu đó. */
  const photoNotice: ShopPhotoNotice | 'order' | null =
    photoKind === 'zalo_full' || photoKind === 'cart' || photoKind === 'order'
      ? photoKind
      : photoKind === 'item_label' && !imageCaption
        ? 'item_label'
        : photoKind === 'item_label' && captionReportsDefect(imageCaption)
        ? 'item_defect'
        : photoKind === 'other' &&
            !imageCaption &&
            !ctx.deferImageBatchReply &&
            !autoSelectedTopCandidate &&
            productPickCandidates.length === 0
          ? 'other'
          : null
  /** Hội thoại đang nói một đơn rồi thì để AI trả lời theo đơn đó, không xin lại mã. */
  const defectOfKnownOrder =
    photoNotice === 'item_defect' &&
    (await fetchOutboundPayloadsAndBodiesNewestFirstPg(ctx.conversationId, 8)).some((row) => /\bDH\d{3,}/i.test(row.body ?? ''))
  if (photoNotice && !defectOfKnownOrder && !afterSalesPending && !afterSalesHandled && !deferredPaymentVerify && !imageMatchedInventoryContext) {
    try {
      afterSalesHandled = await sendShopPhotoNotice(ctx, photoNotice, photoProductName)
    } catch (e) {
      console.warn('[widget-guest-post] photo notice', e)
    }
  }

  const visionPickRequired = productPickCandidates.length > 0 && !autoSelectedTopCandidate
  const shouldSendVisionPickReminder =
    !ctx.deferImageBatchReply && visionPickRequired && !imageSkuMatchDirectConsult

  if (shouldSendVisionPickReminder && !afterSalesHandled) {
    const captionTrim = imageCaption
    const asksClosest = (closestPhoto?.score ?? 0) >= PHOTO_CLOSEST_ASK_SCORE
    const purchaseIntentOnImage =
      captionTrim.length > 0 && !asksClosest && inboundTextLooksLikePurchasePickListIntent(captionTrim)
    const viewer = ctx.configuredGuestGender ?? detectedProductGender
    await insertMessage({
      conversationId: ctx.conversationId,
      direction: 'outbound',
      body: closestPhoto && asksClosest
        ? buildClosestPhotoReply({
            closest: closestPhoto,
            address: viewer === 'male' ? 'anh' : viewer === 'female' ? 'chị' : 'bạn',
            hasSimilar: productPickCandidates.length > 1,
            hasQuestion: captionTrim.length > 0,
          })
        : purchaseIntentOnImage
        ? buildVisionPickPurchaseIntentReminder(
            ctx.uiLocale,
            detectedProductGender,
            ctx.configuredGuestGender,
            detectedProductType
          )
        : buildVisionPickReminder(
            ctx.uiLocale,
            detectedProductGender,
            detectedProductType,
            captionTrim,
            ctx.configuredGuestGender,
            await fashionPhotoReplyState(ctx.partnerId, ctx.conversationId)
          ),
      rawPayload: {
        source: purchaseIntentOnImage
          ? 'guest_vision_pick_purchase_intent_reminder'
          : 'guest_vision_pick_reminder',
        trigger_message_id: ctx.messageId,
        vision_pick_required: true,
        vision_candidates: productPickCandidates,
        ...(closestPhoto?.sku
          ? {
              vision_closest: {
                sku: closestPhoto.sku,
                name: closestPhoto.name.slice(0, 160),
                question: captionTrim.slice(0, 300),
                asked: asksClosest,
              },
            }
          : {}),
      },
    })
  }

  const aiContextSku = ctx.pageContextSku || imageMatchedInventoryContext?.sku || ''
  const aiContextInventoryId = ctx.pageContextInventoryId || imageMatchedInventoryContext?.inventoryId || ''
  const aiContextHints = [
    aiContextSku ? `[Customer product SKU: ${aiContextSku}]` : '',
    aiContextInventoryId ? `[Customer product inventory id: ${aiContextInventoryId}]` : '',
    detectedProductGender ? `[Customer product gender intent: ${detectedProductGender}]` : '',
    detectedProductType ? `[Customer product type intent: ${detectedProductType}]` : '',
    buildAddressingHintByProductGender(detectedProductGender),
  ]
    .filter(Boolean)
    .join('\n')
  const inboundForAi = [inboundTextForPartnerAi(ctx.body, ctx.imagePublicUrl), aiContextHints]
    .filter(Boolean)
    .join('\n')
  if (
    !ctx.deferImageBatchReply &&
    !visionPickRequired &&
    !deferredPaymentVerify &&
    !afterSalesHandled
  ) {
    await handlePartnerInboundForAi({
      partnerId: ctx.partnerId,
      conversationId: ctx.conversationId,
      messageId: ctx.messageId,
      inboundBody: inboundForAi,
      channel: 'widget',
      scheduleAiAfterSeconds: ctx.isProductCardConsult || Boolean(imageMatchedInventoryContext) ? 0 : undefined,
      skipEagerBatchRun: true,
      widgetUiLocale: ctx.locNorm ?? null,
      intentClassifyText: imageCaption ? imageCaption : null,
    })
  }

  return {
    imageStoragePath: ctx.imagePath,
    imagePublicUrl: ctx.imagePublicUrl,
    messageId: ctx.messageId,
    productPickCandidates,
    autoSelectedTopCandidate,
    paymentVerificationHandled,
    afterSalesHandled,
    pendingAfterSales,
    aiEnabled,
    matchedSource,
    inboundForAi,
    imageCaption,
    locNorm: ctx.locNorm,
  }
}

/**
 * Tin inbound từ khách qua widget (trang hosted NanoAI — bắt buộc đăng nhập; hoặc embed API ẩn danh trên site shop).
 * Cho phép chỉ chữ, chỉ ảnh (đã upload), hoặc ảnh + chú thích. Chỉ Postgres cho đếm/AI settings/giá kho.
 */
export async function postWidgetGuestMessage(params: {
  partnerId: string
  externalThreadId: string
  linkedUserId?: string | null
  guestAccountId?: string | null
  customerName: string
  metadata: Json
  /** Ngôn ngữ giao diện khách (vi/en/zh/ja/ko) — lưu vào metadata hội thoại để tin hệ thống đơn hàng đúng ngôn ngữ. */
  uiLocale?: string | null
  text?: string
  imageStoragePath?: string
  /** Batch nhiều ảnh: vẫn lưu/tìm từng ảnh, nhưng route sẽ tự chèn một phản hồi tổng hợp. */
  deferImageBatchReply?: boolean
  /** Tin mở đầu tự động từ link tư vấn (chưa có tương tác nhắn lại). */
  autoOpening?: boolean
  /** URL trang lúc gửi (vd. `window.location.href`) — cột `landing_source_url` cho nguồn traffic / feed Google Facebook. */
  landingSourceUrl?: string | null
  pageContext?: {
    sku?: string
    imageUrl?: string
    /** Ảnh thứ 2 trong gallery trang SP (embed đặt `ctx_image_2`) — ưu tiên sau ảnh kho, trước `ctx_image`. */
    imageUrl2?: string
    productUrl?: string
    /** UUID dòng kho — neo «Tư vấn» trực tiếp, không embed lại ảnh thẻ. */
    inventoryId?: string
    source?: string
  }
}): Promise<
  | {
      ok: true
      shopTyping?: { maxWaitMs: number }
      visionPickRequired?: boolean
      paymentVerificationHandled?: boolean
      afterSalesHandled?: boolean
      conversationId?: string
      messageId?: string | null
      imageBatchItem?: WidgetGuestImageBatchItemResult
      runImageFollowUp?: () => Promise<WidgetGuestImageBatchItemResult>
    }
  | { error: string; requireAuth?: boolean }
> {
  const isAutoOpening = params.autoOpening === true
  const text = params.text?.trim() ?? ''
  const pageContextSku =
    typeof params.pageContext?.sku === 'string' ? params.pageContext.sku.trim().slice(0, 128) : ''
  const pageContextImageUrlRaw =
    typeof params.pageContext?.imageUrl === 'string' ? params.pageContext.imageUrl.trim() : ''
  const pageContextImageUrl2Raw =
    typeof params.pageContext?.imageUrl2 === 'string' ? params.pageContext.imageUrl2.trim() : ''
  let pageContextImageUrl =
    /^https?:\/\//i.test(pageContextImageUrlRaw) && !isLikelyVideoOrStreamUrl(pageContextImageUrlRaw)
      ? pageContextImageUrlRaw
      : ''
  let pageContextImageUrl2 =
    /^https?:\/\//i.test(pageContextImageUrl2Raw) && !isLikelyVideoOrStreamUrl(pageContextImageUrl2Raw)
      ? pageContextImageUrl2Raw
      : ''
  if (!pageContextImageUrl && pageContextImageUrl2) {
    pageContextImageUrl = pageContextImageUrl2
    pageContextImageUrl2 = ''
  }

  const pageContextProductUrlRaw =
    typeof params.pageContext?.productUrl === 'string' ? params.pageContext.productUrl.trim() : ''
  const pageContextProductUrl = /^https?:\/\//i.test(pageContextProductUrlRaw) ? pageContextProductUrlRaw : ''
  const pageContextInventoryIdRaw =
    typeof params.pageContext?.inventoryId === 'string' ? params.pageContext.inventoryId.trim() : ''
  const pageContextInventoryId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    pageContextInventoryIdRaw
  )
    ? pageContextInventoryIdRaw
    : ''

  /** Kho → ảnh thứ 2 gallery (`ctx_image_2`) → ảnh đầu (`ctx_image`). */
  let pageContextImageUrlForVector = ''
  if (isPgConfigured() && (pageContextInventoryId || pageContextSku)) {
    let row = null as Awaited<ReturnType<typeof fetchPartnerInventoryRowByIdForPartnerFromPg>>
    if (pageContextInventoryId) {
      row = await fetchPartnerInventoryRowByIdForPartnerFromPg(params.partnerId, pageContextInventoryId)
    }
    if (!row && pageContextSku) {
      row = await fetchPartnerInventoryRowByComparableSkuFromPg(params.partnerId, pageContextSku)
    }
    const img = row?.image_url ? String(row.image_url).trim() : ''
    if (img && /^https?:\/\//i.test(img)) pageContextImageUrlForVector = img
  }
  if (!pageContextImageUrlForVector && pageContextImageUrl2) {
    pageContextImageUrlForVector = pageContextImageUrl2
  }
  if (!pageContextImageUrlForVector && pageContextImageUrl) {
    pageContextImageUrlForVector = pageContextImageUrl
  }

  let imagePath = params.imageStoragePath?.trim() ?? ''
  /** Ảnh ngữ cảnh → storage → vector (ảnh kho hoặc — nếu không có SKU/id — `ctx_image` legacy). */
  if (!imagePath && pageContextImageUrlForVector) {
    const ing = await fetchRemoteProductImageIntoGuestStorage(params.partnerId, pageContextImageUrlForVector)
    if ('path' in ing) {
      imagePath = ing.path
    } else {
      console.warn('[widget-guest-post] page context image ingest', ing.error)
    }
  }

  const pageContextImageForPayload = pageContextImageUrlForVector
  const pageContextHasAny =
    Boolean(pageContextSku) ||
    Boolean(pageContextImageUrl) ||
    Boolean(pageContextImageUrl2) ||
    Boolean(pageContextProductUrl) ||
    Boolean(pageContextInventoryId)
  /** Bấm «Tư vấn» trên thẻ SP — ảnh chỉ là ngữ cảnh cho LLM; không chạy vision_pick (tránh chỉ hiển thị carousel, không tư vấn). */
  const isProductCardConsult =
    typeof params.pageContext?.source === 'string' && params.pageContext.source.trim() === 'product_card_consult'
  /** Neo SP từ trang/embed (SKU hoặc UUID kho) — không cho vector/OCR ảnh ghi đè (tránh nhầm mẫu tương tự trong kho). */
  const trustedEmbedProductAnchor = Boolean(pageContextSku) || Boolean(pageContextInventoryId)
  if ((!text && !imagePath && !pageContextHasAny) || text.length > 8000) {
    return { error: 'Invalid message.' }
  }

  if (isPgConfigured()) {
    const gate = await fetchMessagingPartnerByIdFromPg(params.partnerId)
    if (!gate || !isMessagingPartnerInboundOpen(gate)) {
      return { error: 'Shop is not accepting messages.' }
    }
  }

  const linkedUserId = await resolveLinkedUserIdForCustomerCarePg(params.linkedUserId)
  const configuredGuestGender = linkedUserId
    ? await fetchGuestGenderForPartnerConsultCachePg(linkedUserId)
    : null

  let body: string
  let rawPayload: Json | null = null
  let imagePublicUrl: string | null = null
  let imageMime = ''
  /** Gợi ý theo vector (ảnh hoặc chữ) — giống nhau; không lên lịch LLM cho đến khi khách chọn SP. */
  const productPickCandidates: GuestVisionCandidatePayload[] = []

  if (imagePath) {
    if (!isGuestMessagingStoragePathForPartner(imagePath, params.partnerId)) {
      return { error: 'Invalid image path.' }
    }
    const exists = await partnerStorageObjectExists(params.partnerId, imagePath)
    if (!exists) return { error: 'Image not found.' }
    imageMime = mimeFromGuestImagePath(imagePath)
    imagePublicUrl = await partnerOrPlatformPublicUrl(params.partnerId, imagePath)
    const basePayload = guestMediaPayloadToJson(buildGuestMediaPayload(imagePublicUrl, imagePath, imageMime))
    const imageCaption = text.trim()
    const pageContextSource =
      typeof params.pageContext?.source === 'string' ? params.pageContext.source.trim() : ''
    rawPayload = {
      ...(basePayload && typeof basePayload === 'object' ? (basePayload as Record<string, unknown>) : {}),
      ...(imageCaption ? { image_caption: imageCaption } : {}),
      ...(pageContextHasAny
        ? {
            page_context: {
              ...(pageContextSku ? { sku: pageContextSku } : {}),
              ...(pageContextImageForPayload ? { image_url: pageContextImageForPayload } : {}),
              ...(pageContextImageUrl2 ? { image_url_2: pageContextImageUrl2 } : {}),
              ...(pageContextSource === 'product_card_consult' && pageContextProductUrl
                ? { product_url: pageContextProductUrl }
                : {}),
              ...(pageContextInventoryId ? { inventory_id: pageContextInventoryId } : {}),
              ...(pageContextSource ? { source: pageContextSource } : {}),
            },
          }
        : {}),
    } as Json
    body = text ? `📷 ${text}` : '📷'
  } else {
    rawPayload =
      pageContextHasAny
        ? ({
            page_context: {
              ...(pageContextSku ? { sku: pageContextSku } : {}),
              ...(pageContextImageForPayload ? { image_url: pageContextImageForPayload } : {}),
              ...(pageContextImageUrl2 ? { image_url_2: pageContextImageUrl2 } : {}),
              ...(typeof params.pageContext?.source === 'string' &&
              params.pageContext.source === 'product_card_consult' &&
              pageContextProductUrl
                ? { product_url: pageContextProductUrl }
                : {}),
              ...(pageContextInventoryId ? { inventory_id: pageContextInventoryId } : {}),
              ...(typeof params.pageContext?.source === 'string' ? { source: params.pageContext.source } : {}),
            },
          } as Json)
        : null
    body = text || '📦'

    let partnerAiRouteDecisionForPayload: PartnerAiRouteDecision | null = null
    const trimmedText = text.trim()
    const minCharsForVectorPick = 3
    /** Khách đã bấm «Tư vấn» trên thẻ SP — không gắn lại thanh gợi ý vector (tránh lặp UI, vẫn gọi LLM với page_context). */
    const skipTextVectorPick = isProductCardConsult || isAutoOpening
    /** Tin kiểu «có màu gì» — không chạy embedding/vector trên cả kho (tránh vision_pick + lệch luồng hỏi tiếp). Ngoại lệ: «mẫu khác / tương tự» vẫn gợi ý vector để widget có ứng viên. */
    const skipFollowUpStyleVectorPick =
      inboundTextLooksLikeFollowUpConsultHeuristic(trimmedText) &&
      !customerMessageWantsSimilarCatalogVersusLastConsulted(trimmedText)
    /** Heuristic «không rõ ý định» — khi LLM phân loại không chạy hoặc trả null. */
    const skipClarifyIntentVectorHeuristic = partnerAiMessageAloneSuggestsClarifyIntent(trimmedText)
    if (trimmedText.length >= minCharsForVectorPick && !skipTextVectorPick && !skipFollowUpStyleVectorPick) {
      try {
        let aiEnabled = false
        if (isPgConfigured()) {
          const fromPg = await fetchMessagingPartnerAiEnabledFromPg(params.partnerId)
          if (fromPg !== null) aiEnabled = fromPg.enabled
        }
        if (aiEnabled) {
          let allowTextVectorSearch = true
          const convEarly = await ensureConversation({
            partnerId: params.partnerId,
            channel: 'widget',
            externalThreadId: params.externalThreadId,
            customerName: params.customerName,
            linkedUserId,
            guestAccountId: params.guestAccountId ?? null,
            metadata: params.metadata,
          })
          if ('conversationId' in convEarly) {
            const lastShop = await fetchLastOutboundCustomerCareMessageBodyPg(convEarly.conversationId)
            const classified = await classifyWidgetInboundIntent({
              partnerId: params.partnerId,
              customerText: trimmedText,
              lastShopMessage: lastShop,
            })
            if (classified) {
              partnerAiRouteDecisionForPayload = classified
              const legacy = routeIntentToLegacyWidgetIntent(classified.intent)
              if (legacy === 'clarify' || legacy === 'context_reply') allowTextVectorSearch = false
              if (legacy === 'product_search') allowTextVectorSearch = true
            } else {
              allowTextVectorSearch = !skipClarifyIntentVectorHeuristic
            }
          } else {
            allowTextVectorSearch = !skipClarifyIntentVectorHeuristic
          }

          /**
           * Text thường kiểu «shop có túi xách không» phải đi qua AI trả lời ngay.
           * Không biến kết quả semantic text thành `vision_pick_required`, vì như vậy widget sẽ chờ khách chọn
           * một thẻ và **không xếp job AI**. LLM phía sau đã tự search kho và gửi message/products phù hợp.
           */
          void allowTextVectorSearch
        }
      } catch (e) {
        console.error('[widget-guest-post] text vector candidate search', e)
      }
    }

    if (productPickCandidates.length > 0) {
      rawPayload = {
        ...(rawPayload && typeof rawPayload === 'object' ? (rawPayload as Record<string, unknown>) : {}),
        vision_pick_required: true,
        vision_candidates: productPickCandidates,
      } as Json
    }
    if (partnerAiRouteDecisionForPayload) {
      rawPayload = {
        ...(rawPayload && typeof rawPayload === 'object' ? (rawPayload as Record<string, unknown>) : {}),
        ...partnerAiRouteDecisionToPayload(partnerAiRouteDecisionForPayload),
      } as Json
    }
  }

  if (params.autoOpening) {
    rawPayload = {
      ...(rawPayload && typeof rawPayload === 'object' ? (rawPayload as Record<string, unknown>) : {}),
      widget_auto_opening: true,
    } as Json
  }

  /** Tin chữ gửi ngay sau ảnh đợi ảnh đọc xong. Ảnh kèm sẵn mẫu thì không cần đợi. */
  if (imagePath && !isAutoOpening && !pageContextHasAny) {
    rawPayload = {
      ...(rawPayload && typeof rawPayload === 'object' ? (rawPayload as Record<string, unknown>) : {}),
      photo_reading: true,
    } as Json
  }

  const conv = await ensureConversation({
    partnerId: params.partnerId,
    channel: 'widget',
    externalThreadId: params.externalThreadId,
    customerName: params.customerName,
    linkedUserId,
    guestAccountId: params.guestAccountId ?? null,
    metadata: params.metadata,
  })
  if ('error' in conv) return { error: conv.error ?? 'Conversation error.' }
  const conversationId = conv.conversationId
  if (!conversationId) return { error: 'Conversation failed.' }

  const locNorm = normalizeWebLocale(String(params.uiLocale ?? '').trim())
  if (locNorm) {
    await mergeConversationUiLocaleFromPg(conversationId, locNorm)
  }

  void touchGuestViewerLastSeenFromPg(conversationId)

  const ins = await insertMessage({
    conversationId,
    direction: isAutoOpening ? 'outbound' : 'inbound',
    body,
    rawPayload,
    landingSourceUrl: params.landingSourceUrl,
  })
  if ('error' in ins) return { error: ins.error ?? 'Insert failed.' }

  const newMessageId = 'messageId' in ins ? ins.messageId : null
  /** Không ghi «đã tư vấn» ở đây — chỉ khi khách bấm «Tư vấn» (`POST …/consult-product`). Tin mở link kèm ảnh/URL chỉ là ngữ cảnh, chưa coi là đã chọn tư vấn. */

  let shopTyping: { maxWaitMs: number } | undefined
  let runImageFollowUp: (() => Promise<WidgetGuestImageBatchItemResult>) | undefined

  if (newMessageId && imagePath && !isAutoOpening) {
    const followUpCtx: GuestImageFollowUpContext = {
      partnerId: params.partnerId,
      externalThreadId: params.externalThreadId,
      linkedUserId: params.linkedUserId,
      guestAccountId: params.guestAccountId,
      conversationId,
      messageId: newMessageId,
      imagePath,
      imagePublicUrl,
      mime: imageMime,
      text,
      body,
      uiLocale: params.uiLocale,
      locNorm,
      isProductCardConsult,
      trustedEmbedProductAnchor,
      deferImageBatchReply: Boolean(params.deferImageBatchReply),
      pageContextSku,
      pageContextInventoryId,
      pageContextHasAny,
      pageContextImageForPayload,
      pageContextImageUrl2,
      pageContextProductUrl,
      pageContextSource: typeof params.pageContext?.source === 'string' ? params.pageContext.source.trim() : '',
      configuredGuestGender,
      landingSourceUrl: params.landingSourceUrl,
    }
    runImageFollowUp = () => readGuestImage(followUpCtx)
    shopTyping = { maxWaitMs: GUEST_IMAGE_FOLLOW_UP_TYPING_MS }
    if (!params.deferImageBatchReply) {
      void readGuestImage(followUpCtx).catch((e) => {
        console.warn('[widget-guest-post] image follow-up', e)
      })
    }
  } else if (newMessageId && !isAutoOpening) {
    const aiContextHints = [
      pageContextSku ? `[Customer product SKU: ${pageContextSku}]` : '',
      pageContextInventoryId ? `[Customer product inventory id: ${pageContextInventoryId}]` : '',
    ]
      .filter(Boolean)
      .join('\n')
    const inboundForAi = [inboundTextForPartnerAi(body, imagePublicUrl), aiContextHints].filter(Boolean).join('\n')
    const inbound: Parameters<typeof handlePartnerInboundForAi>[0] = {
      partnerId: params.partnerId,
      conversationId,
      messageId: newMessageId,
      inboundBody: inboundForAi,
      channel: 'widget',
      scheduleAiAfterSeconds: isProductCardConsult ? 0 : undefined,
      skipEagerBatchRun: true,
      widgetUiLocale: locNorm ?? null,
      intentClassifyText: text?.trim() ? text.trim() : null,
    }
    if (!pageContextHasAny && isPgConfigured() && (await photoReadPending(conversationId))) {
      shopTyping = { maxWaitMs: GUEST_IMAGE_FOLLOW_UP_TYPING_MS }
      void waitForPhotoRead(conversationId)
        .then(() => handlePartnerInboundForAi(inbound))
        .catch((e) => {
          console.warn('[widget-guest-post] text after photo', e)
        })
    } else {
      const hint = await handlePartnerInboundForAi(inbound)
      if (hint.show) shopTyping = { maxWaitMs: hint.maxWaitMs }
    }
  }

  return {
    ok: true,
    conversationId,
    messageId: newMessageId,
    shopTyping,
    runImageFollowUp,
    imageBatchItem:
      params.deferImageBatchReply && imagePath
        ? {
            imageStoragePath: imagePath,
            imagePublicUrl,
            messageId: newMessageId,
            productPickCandidates: [],
            autoSelectedTopCandidate: null,
            paymentVerificationHandled: false,
          }
        : undefined,
  }
}
