import type { Database, Json } from '@/types/database.types'
import { normalizeWebLocale, type WebLocale } from '@/lib/i18n/config'
import {
  fetchConversationUiLocaleFromPg,
  fetchCustomerCareConversationByIdPg,
  fetchCustomerCareTranscriptLinesFromPg,
  fetchRecentCustomerInboundBodiesFromPg,
} from '@/lib/db/customer-care-pg'
import type { GuestProfileGender } from '@/lib/db/messaging-guest-pg'
import { fetchNanoaiChatProfileFromPg } from '@/lib/db/profiles-repo'
import {
  annotateFashionSizeWeightTextForAi,
  FASHION_CHINESE_JIN_SIZE_WEIGHT_AI_PROMPT,
} from '@/lib/messaging/fashion-size-weight-units'
import { sizeLabelsWithKgForAi } from '@/lib/messaging/fashion-size-weight-chart'
import {
  extractKnownCustomerFitInfo,
  fashionSizeRecommendationPrompt,
  formatKnownCustomerFitPromptBlock,
  recentShopAskedUsualSize,
  resolveFashionSizeRecommendation,
  sizeSignalTextFromRecentInbound,
  type FashionSizeRecommendation,
  type KnownCustomerFitInfo,
} from '@/lib/messaging/fashion-size-recommendation'
import { footLengthWithoutProductPrompt } from '@/lib/messaging/fashion-size-foot-length'
import { hiddenProductMeasureText } from '@/lib/messaging/partner-ai-product-measure-line'
import {
  buildWashCareContext,
  inboundTextAsksWashCare,
  washCarePromptNote,
  type WashCareContext,
} from '@/lib/messaging/partner-ai-wash-care'
import {
  missingOrderPhonePromptNote,
  orderRequestContext,
  orderRequestPromptNote,
  type OrderRequestContext,
} from '@/lib/messaging/partner-ai-order-request'
import {
  orderPhoneAskPromptNote,
  resolveOrderPhoneAsk,
  type OrderPhoneAsk,
} from '@/lib/messaging/partner-ai-order-phone-ask'
import { buyOnWebContext, type BuyOnWebContext } from '@/lib/messaging/partner-ai-buy-on-web'
import { inboundTextSaysOrderPlaced, orderPlacedPromptNote } from '@/lib/messaging/partner-ai-order-placed'
import { findLatestBoundOrderSnapshot } from '@/lib/messaging/partner-ai-bound-order'
import { placedOrderPromptNote, threadOrderIssue } from '@/lib/messaging/partner-ai-placed-order-care'
import { resolveShopPolicyContext, type ShopPolicyContext } from '@/lib/messaging/partner-ai-shop-policy-run'
import { staffWordsFromChat, staffWordsPromptNote, type StaffWords } from '@/lib/messaging/partner-ai-staff-words'
import { shopReportedUnreachable, shopUnreachablePromptNote } from '@/lib/messaging/partner-ai-shop-unreachable'
import {
  holdFitQuestionPromptNote,
  pageSkuFromLandingUrl,
  phoneLeadReachedStaff,
  shouldHoldFitQuestion,
  threadHasOtherProductHints,
  threadProductPromptNote,
} from '@/lib/messaging/partner-ai-thread-product'
import { statedLetterSize, tidyFashionList } from '@/lib/messaging/partner-ai-product-list'
import {
  closestPhotoPromptNote,
  photoKindPromptNote,
  shapeMatchPromptNote,
} from '@/lib/messaging/partner-ai-shop-photo'
import { zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import {
  customerSizeChoice,
  customerSizeChoicePrompt,
  releaseSizeForCustomerChoice,
} from '@/lib/messaging/partner-ai-customer-order-choice'
import { shopOrdersOnWeb, webCheckoutRouterLines } from '@/lib/messaging/partner-ai-web-checkout'
import { buildDepositContext, type DepositContext } from '@/lib/messaging/partner-ai-deposit-amount'
import { fetchProductSourceStateFromPg } from '@/lib/db/messaging-partner-source-info-pg'
import {
  chatSourceRescanEnabled,
  SOURCE_RESCAN_PROMPT_NOTE,
  type ChatSourceRescan,
} from '@/lib/messaging/product-source-info/chat-rescan'
import { asksProductAttribute, formatProductSourceInfoForPrompt } from '@/lib/messaging/product-source-info/source-info'
import { resolveProductSourceUrl } from '@/lib/messaging/product-source-info/source-url'
import { inboundTextAsksProductMeasure, productOriginFromRow, shopAnswerRulesPromptNote } from '@/lib/messaging/partner-ai-shop-answer-rules'
import {
  customerAddressPromptNote,
  noReturnSizesPromptNote,
  resolveCustomerAddress,
  type CustomerAddress,
} from '@/lib/messaging/partner-ai-reply-consistency'
import {
  inventoryRowLooksLikeBagAccessory,
  inventoryRowLooksLikeShoes,
} from '@/lib/messaging/partner-ai-fit-question'
import {
  buildPartnerAiWarehouseVndPricingNote,
  shouldMarkInventoryPricesAsVndForAi,
} from '@/lib/messaging/partner-ai-currency-context'
import {
  fetchPartnerInventoryRowByComparableSkuFromPg,
  fetchPartnerInventoryRowByIdForPartnerFromPg,
  fetchPartnerInventoryRowByProductUrlNormKeyFromPg,
} from '@/lib/db/messaging-partner-inventory-pg'
import { fetchMessagingPartnerByIdFromPg } from '@/lib/db/messaging-partners-pg'
import { isPgConfigured } from '@/lib/db/pool'
import {
  buildInventorySearchQueryWithLastConsulted,
  customerMessageWantsColorAlternativesForLastConsulted,
  filterInventoryRowsBySharedCoarseCategory,
  fetchInventoryRowsByExplicitSku,
  fetchInventoryRowsForPartnerAi,
  fetchInventoryRowsFromPageContextSku,
  fetchInventoryRowsFromProductCardConsultPageContext,
  PARTNER_AI_INVENTORY_CONTEXT_LIMIT,
  customerMessageIsFollowUpContextQuery,
  inboundTextLooksLikeFollowUpConsultHeuristic,
  shouldAugmentInventorySearchWithLastConsulted,
  extractExplicitSkuCandidates,
} from '@/lib/messaging/partner-inventory-ai-search'
import { normalizeProductUrlKey } from '@/lib/messaging/normalize-product-url-key'
import {
  findLatestLockedVisionTop,
  inboundTextLooksLikeConsultThisPhotoItem,
  lockedVisionTopFromRaw,
  visionAutoLockedFromRaw,
} from '@/lib/messaging/partner-ai-photo-item-consult'
import {
  fetchInventoryRowsSimilarToAnchorProductImage,
  fetchInventoryRowsSimilarToExternalImageUrl,
} from '@/lib/messaging/partner-gemini-image-search'
import { dedupeRowsById, enrichInventoryRowsWithMaterialIfNeeded } from '@/lib/messaging/partner-inventory-material-enrichment'
import {
  enrichInventoryMaterialDetailCollageIfNeeded,
  type PartnerMaterialDetailImageRequest,
  type PartnerMaterialDetailFollowup,
} from '@/lib/messaging/partner-inventory-material-detail-image'
import { fetchLastConsultedInventoryRowFromConversationPg } from '@/lib/messaging/partner-ai-last-consulted-inventory'
import { fetchInventoryImageConsultContextFromPg } from '@/lib/db/messaging-partner-image-localization-pg'
import {
  formatImageConsultContextForPrompt,
  shouldAttachImageConsultContext,
} from '@/lib/messaging/image-localization/image-consult-context'
import {
  customerMessageAsksAboutRealUsePhoto,
  customerMessageAsksSpecificPhotoAngleDetail,
  enrichInventoryRealUseImageIfNeeded,
  type PartnerRealUseImageFollowup,
} from '@/lib/messaging/partner-inventory-real-use-image'
import { pickItFeatureLinkSourceRows } from '@/lib/messaging/partner-ai-it-feature-link-reply'
import { aiProductCardsFromPayload, PARTNER_AI_PRODUCT_CARDS_MAX } from '@/lib/messaging/partner-ai-product-cards'
import { partnerAiProductCardFromInventoryRow } from '@/lib/messaging/partner-ai-followup-product-cards-clamp'
import {
  partnerAiInboundNeedsShoppingIntentClarify,
  parsePartnerAiWidgetIntentFromPayload,
  partnerAiShouldUseClarifyBranchFromWidgetPayload,
} from '@/lib/messaging/partner-ai-unclear-intent'
import {
  consultCallbackPhoneFromRaw,
  extractBareProductSku,
} from '@/lib/messaging/partner-ai-bare-code-consult'
import { formatPhoneLeadPromptNote, phoneLeadZaloFromRaw } from '@/lib/messaging/partner-ai-phone-lead'
import {
  defaultSalesConversionForIntent,
  parsePartnerAiRouteDecision,
  partnerAiIntentAllowsProductContext,
  partnerAiShouldIsolateProductCardConsult,
  partnerAiIntentYieldsCardConsultIsolation,
  type PartnerAiCtaStrategy,
  type PartnerAiRouteIntent,
  type PartnerAiSalesStage,
} from '@/lib/messaging/partner-ai-intent-router'
import { trackOpenAiStyleCompletionUsage } from '@/lib/track-ai-usage'
import {
  buildDeepSeekCompletionBody,
  DEEPSEEK_CHAT_COMPLETIONS_URL,
  resolveDeepSeekChatModel,
} from '@/lib/deepseek-api'
import { normalizeGuestPurchaseFlow } from '@/lib/messaging/guest-purchase-flow'

export type { PartnerMaterialDetailFollowup, PartnerRealUseImageFollowup }

type SettingsRow = Database['public']['Tables']['messaging_partner_ai_settings']['Row']

type InvRow = Database['public']['Tables']['messaging_partner_inventory']['Row']

/** Tên màu thường gặp trong kho (tên/mô tả/ghi chú) — không dùng \\b vì từ tiếng Việt có dấu. */
const VI_COLOR_WORD_RE =
  /(đen|trắng|đỏ|hồng|tím|nâu|kem|be|vàng|cam|xám|navy|xanh(?:\s+(?:lá|ngọc|dương|biển|mint|lục|bơ))?|đồng|bạc|đào|chanh|nude|trơn)/giu

function colorLabelsFromInventoryRow(r: InvRow): string {
  const blob = [r.name, r.description, r.consult_note].map((s) => (s ?? '').trim()).filter(Boolean).join(' ')
  if (!blob) return ''
  const seen = new Set<string>()
  for (const m of blob.matchAll(VI_COLOR_WORD_RE)) {
    seen.add(m[0].trim().replace(/\s+/g, ' '))
  }
  if (seen.size === 0) return ''
  return [...seen].join(', ')
}

function colorHintsFromInventoryRow(r: InvRow): string {
  const labels = colorLabelsFromInventoryRow(r)
  if (!labels) return ''
  return ` | Màu sắc (trích từ tên/mô tả/ghi chú kho — ưu tiên khi khách hỏi có màu gì): ${labels}`
}

function normalizeSkuForSimilarDedupe(raw: string | null | undefined): string {
  return (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s._-]+/g, '')
}

function normalizeImageUrlForSimilarDedupe(raw: string | null | undefined): string {
  return (raw ?? '').trim().split('?')[0].toLowerCase()
}

function dedupeSimilarAlternativeRows(anchor: InvRow, rows: InvRow[], limit: number): InvRow[] {
  const seen = new Set<string>()
  const mark = (row: InvRow) => {
    seen.add(`id:${row.id}`)
    const productUrlKey = normalizeProductUrlKey(row.product_url?.trim() || '')
    if (productUrlKey) seen.add(`url:${productUrlKey}`)
    const skuKey = normalizeSkuForSimilarDedupe(row.sku)
    if (skuKey) seen.add(`sku:${skuKey}`)
    const imageKey = normalizeImageUrlForSimilarDedupe(row.image_url)
    if (imageKey) seen.add(`img:${imageKey}`)
  }
  const hasSeen = (row: InvRow) => {
    if (seen.has(`id:${row.id}`)) return true
    const productUrlKey = normalizeProductUrlKey(row.product_url?.trim() || '')
    if (productUrlKey && seen.has(`url:${productUrlKey}`)) return true
    const skuKey = normalizeSkuForSimilarDedupe(row.sku)
    if (skuKey && seen.has(`sku:${skuKey}`)) return true
    const imageKey = normalizeImageUrlForSimilarDedupe(row.image_url)
    if (imageKey && seen.has(`img:${imageKey}`)) return true
    return false
  }

  mark(anchor)
  const out: InvRow[] = []
  for (const row of rows) {
    if (hasSeen(row)) continue
    mark(row)
    out.push(row)
    if (out.length >= limit) break
  }
  return out
}

/** Gói cho AI: câu hỏi khách + mã SKU, tên, giá, màu (từ kho — đúng SP AI/shop vừa tư vấn gần nhất). */
function followUpConsultationSnapshotBlock(
  message: string,
  row: InvRow,
  options?: { markPricesAsVnd?: boolean }
): string {
  const sku = row.sku?.trim() || '(chưa ghi mã SKU trong kho)'
  const name = row.name?.trim() || '(chưa có tên trong kho)'
  const price = row.price_hint?.trim() || '(chưa ghi giá trong kho)'
  const priceLabel = options?.markPricesAsVnd ? 'Giá (kho, đơn vị VNĐ / ₫)' : 'Giá (kho)'
  const colors = colorLabelsFromInventoryRow(row)
  const colorLine = colors
    ? colors
    : '(chưa tách được tên màu tự động — xem mô tả/ghi chú kho ở dòng đầy đủ phía trên)'
  return `

[Sản phẩm AI/shop vừa tư vấn gần nhất — từ kho, dùng để trả lời câu hỏi khách]
Câu hỏi của khách: ${message}
- Mã SKU (kho): ${sku}
- Tên (kho): ${name}
- ${priceLabel}: ${price}
- Màu sắc (kho — trích từ tên/mô tả/ghi chú): ${colorLine}
Trả lời bám đúng bốn dòng trên và dòng kho chi tiết; không gợi ý carousel mẫu khác khi khách chỉ hỏi thuộc tính mẫu này.`
}

function formatInventoryLines(
  rows: Database['public']['Tables']['messaging_partner_inventory']['Row'][],
  options?: { markPricesAsVnd?: boolean; annotateChineseJinSizes?: boolean }
): string {
  if (!rows.length) return '(Chưa có mặt hàng nào trong danh sách kho.)'
  const priceKey = options?.markPricesAsVnd ? 'Giá (đơn vị VNĐ / ₫)' : 'Giá'
  const annotateSizes = options?.annotateChineseJinSizes === true
  const maybeAnnotate = (s: string) => (annotateSizes ? annotateFashionSizeWeightTextForAi(s) : s)
  const clip = (s: string, max = 900) => (s.length <= max ? s : `${s.slice(0, max).trimEnd()}…`)
  return rows
    .map((r, i) => {
      const sku = r.sku?.trim() ? ` [Mã/SKU: ${r.sku.trim()}]` : ''
      const stock = r.stock_note?.trim()
        ? ` | Tồn kho: ${clip(maybeAnnotate(r.stock_note.trim()), 700)}`
        : ''
      const price = r.price_hint?.trim() ? ` | ${priceKey}: ${r.price_hint.trim()}` : ''
      const desc = r.description?.trim()
        ? ` — Thông số/mô tả: ${clip(maybeAnnotate(r.description.trim()))}`
        : ''
      const img = r.image_url?.trim()
        ? ` | Ảnh chính sản phẩm (URL — nguồn duy nhất để tạo ảnh chi tiết chất liệu): ${r.image_url.trim()}`
        : ''
      const pu = r.product_url?.trim()
      const page =
        pu && /^https?:\/\//i.test(pu) ? ` | Trang sản phẩm (URL): ${pu}` : ''
      const pv = r.product_video_url?.trim()
      const video =
        pv && /^https?:\/\//i.test(pv) ? ` | Video sản phẩm (URL): ${pv}` : ''
      const extra = r.consult_note?.trim()
        ? ` | Ghi chú tư vấn: ${clip(maybeAnnotate(r.consult_note.trim()), 700)}`
        : ''
      const colors = colorHintsFromInventoryRow(r)
      const matRaw = r.material_note?.trim() ?? ''
      const mat =
        matRaw && !/^(?:nan|null|n\/a|na|undefined|none|-+|—)$/i.test(matRaw)
          ? ` | Chất liệu (đã lưu/kho): ${clip(matRaw, 600)}`
          : ''
      const matImg = r.material_detail_image_url?.trim()
        ? ` | Ảnh chi tiết chất liệu/màu (đã lưu, sinh từ ảnh chính): ${r.material_detail_image_url.trim()}`
        : ''
      const sizeList = Array.isArray(r.sizes_json)
        ? r.sizes_json.map((s) => String(s ?? '').trim()).filter(Boolean).slice(0, 30)
        : []
      const sizes = sizeList.length
        ? ` | Size shop có (đủ danh sách, không có size khác): ${maybeAnnotate((annotateSizes ? sizeLabelsWithKgForAi(sizeList) : sizeList).join(', '))}`
        : ''
      const measure = hiddenProductMeasureText(
        r,
        `${r.name}\n${(r.description ?? '').trim().slice(0, 900)}\n${(r.consult_note ?? '').trim().slice(0, 700)}`
      )
      const measures = measure ? ` | Số đo sản phẩm shop đã ghi (khách hỏi thì báo đúng số này, giữ nguyên chữ «khoảng»): ${measure}` : ''
      return `${i + 1}. ${r.name.trim()}${sku}${desc}${colors}${sizes}${measures}${mat}${img}${matImg}${stock}${price}${page}${video}${extra}`
    })
    .join('\n')
}

function visionCatalogNoHitsFromTrigger(raw: Json | null | undefined): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  return (raw as { vision_catalog_no_hits?: unknown }).vision_catalog_no_hits === true
}

function selectedInventoryIdFromTrigger(raw: Json | null | undefined): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const v = (raw as { vision_selected_inventory_id?: unknown }).vision_selected_inventory_id
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

function pageContextInventoryIdFromRaw(raw: Json | null | undefined): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const pc = (raw as { page_context?: unknown }).page_context
  if (!pc || typeof pc !== 'object' || Array.isArray(pc)) return null
  const v = (pc as { inventory_id?: unknown }).inventory_id
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

function pageContextSkuFromRaw(raw: Json | null | undefined): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const pc = (raw as { page_context?: unknown }).page_context
  if (!pc || typeof pc !== 'object' || Array.isArray(pc)) return null
  const v = (pc as { sku?: unknown }).sku
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

function pageContextProductUrlFromRaw(raw: Json | null | undefined): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const pc = (raw as { page_context?: unknown }).page_context
  if (!pc || typeof pc !== 'object' || Array.isArray(pc)) return null
  const v = (pc as { product_url?: unknown }).product_url
  return typeof v === 'string' && /^https?:\/\//i.test(v.trim()) ? v.trim() : null
}

/** Ảnh trang SP từ `page_context` — khi mã không có trong kho vẫn có thể tìm tương tự theo ảnh. */
function pageContextPrimaryImageUrlFromRaw(raw: Json | null | undefined): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const pc = (raw as { page_context?: unknown }).page_context
  if (!pc || typeof pc !== 'object' || Array.isArray(pc)) return null
  for (const key of ['image_url', 'image_url_2'] as const) {
    const v = (pc as Record<string, unknown>)[key]
    if (typeof v === 'string' && /^https?:\/\//i.test(v.trim())) return v.trim()
  }
  return null
}

function guestMediaImageUrlFromRaw(raw: Json | null | undefined): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const gm = (raw as { guest_media?: { kind?: unknown; url?: unknown } }).guest_media
  if (!gm || typeof gm !== 'object' || Array.isArray(gm)) return null
  if (
    String((gm as { kind?: unknown }).kind || '')
      .trim()
      .toLowerCase() !== 'image'
  ) {
    return null
  }
  const u = typeof (gm as { url?: unknown }).url === 'string' ? (gm as { url: string }).url.trim() : ''
  return /^https?:\/\//i.test(u) ? u : null
}

const PAGE_CONTEXT_INV_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Tin khách kèm `page_context` neo SP từ link/embed/thẻ (**Nhánh B** — tư vấn đúng một dòng kho, không lẫn vector rộng).
 * Trường hợp điển hình: trang chi tiết SP có «Mã SP: A6009», widget gửi `page_context.sku` + khách kèm ảnh và hỏi «da gì» — phải đọc chất liệu từ **dòng kho đúng mã**.
 * Ảnh một mình không đủ: cần sku | inventory_id | product_url.
 */
export function rawPayloadHasInboundProductPageContext(raw: Json | null | undefined): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const pc = (raw as { page_context?: Record<string, unknown> }).page_context
  if (!pc || typeof pc !== 'object' || Array.isArray(pc)) return false
  const source = typeof pc.source === 'string' ? pc.source.trim() : ''
  /** Ảnh gần giống — không khóa Nhánh B một dòng kho. */
  if (source === 'image_nearest_visual') return false
  const sku = typeof pc.sku === 'string' ? pc.sku.trim() : ''
  const inv = typeof pc.inventory_id === 'string' ? pc.inventory_id.trim() : ''
  const pu = typeof pc.product_url === 'string' ? pc.product_url.trim() : ''
  if (sku.length >= 2) return true
  if (PAGE_CONTEXT_INV_ID_RE.test(inv)) return true
  if (
    (source === 'product_card_consult' || source === 'widget_page' || source === 'image_sku_match') &&
    pu &&
    /^https?:\/\//i.test(pu)
  ) {
    return true
  }
  return false
}

/** Tên ngôn ngữ đích (tiếng Anh) — neo model + banner thống nhất cho mọi locale. */
const WIDGET_TARGET_LANG_EN: Record<WebLocale, string> = {
  vi: 'Vietnamese',
  en: 'English',
  zh: 'Simplified Chinese',
  ja: 'Japanese',
  ko: 'Korean',
}

/**
 * Đoạn đầu system theo từng locale — vai trò: nhân viên shop (không phải “trợ lý AI”); đặt ngôn ngữ đích cho JSON `message`.
 * Widget + thiếu locale → fallback tiếng Việt như trước.
 */
const WIDGET_SYSTEM_OPENING: Record<WebLocale, string> = {
  vi:
    'Bạn đóng vai **nhân viên tư vấn của shop** trong khung chat (tin nhắn gửi khách như người thật — không phải bot hay “trợ lý AI”). Khách đang dùng giao diện tiếng Việt — **toàn bộ** trường `message` trong JSON bằng **tiếng Việt**. **Không** giới thiệu là trợ lý/bot/hệ thống; **không** mở đầu chào hỏi lan man — ưu tiên trả lời **đúng trọng tâm** câu hỏi, **ngắn gọn** (chỉ dài khi cần giải thích cụ thể). Giữ tên/mã/URL sản phẩm khớp dữ liệu kho khi cần. Không đổi ngôn ngữ trừ khi khách yêu cầu rõ trong tin này.',
  en:
    'You write as a **real store staff member** in this chat — not a generic “assistant” or AI persona. The customer’s UI language is **English** — the entire JSON `message` field must be **English only**. If this customer message explicitly asks to switch language, including back to Vietnamese, write `message` in the language they asked for. Do **not** introduce yourself as a chatbot, AI, or assistant; do **not** open with filler or platform names — answer **on point**, **concisely** (longer only when detail is needed). Warehouse lines may contain non-English product names; explain to the customer in the target language.',
  zh:
    '你在对话中的身份是**店铺真人同事**（像真人接待，不是“智能助手”人设）。顾客界面为**简体中文** — JSON 里给顾客的 `message` 必须**全文简体中文**。如果顾客这条消息明确要求换成另一种语言（包括改回越南语），就用顾客要求的语言写 `message`。**不要**自称助手/机器人/AI，**不要**空话寒暄或平台自我介绍 — **直接回答顾客问题**，**简短切题**（仅在需要说明细节时稍长）。库存原文可能含其他语言，仅作事实；向顾客说明用目标语言。',
  ja:
    'あなたの役割は店の**実在のスタッフ**としてチャットで返すこと（「チャットアシスタント」「AI」として名乗らない）。お客様の UI 言語は**日本語** — JSON の `message` は**日本語のみ**。このメッセージで言語の切り替え（ベトナム語に戻すことを含む）を明示されたら、その言語で `message` を書く。**自らを Bot/AI/アシスタントと紹介しない**。**無駄な挨拶や前置き、プラットフォーム名の自己紹介をしない** — **質問の要点にすぐ答え**、**簡潔に**（詳細が必要なときだけやや長く）。在庫行の表記が混在していても説明は指定の言語。',
  ko:
    '역할은 매장 **실제 직원**으로 채팅하는 것입니다(‘챗봇·AI 어시스턴트’로 소개하지 않음). 고객 UI 언어는 **한국어** — JSON `message`는 **한국어만**. 이 메시지에서 언어 변경(베트남어로 돌아가기 포함)을 분명히 요청하면 그 언어로 `message`를 씁니다. **AI/봇/어시스턴트라고 소개하지 않음**. **불필요한 인사·플랫폼 소개 없이** **질문 핵심에 바로 답**하고 **짧고 명확하게** (세부 설명이 필요할 때만 길게). 재고 줄에 다른 언어가 있어도 안내는 지정한 언어로.',
}

function partnerAiOpeningLanguageLine(opts?: {
  channel?: string | null
  uiLocale?: string | null
}): string {
  if (String(opts?.channel || '').trim().toLowerCase() !== 'widget') {
    return 'Bạn đóng vai **nhân viên tư vấn của shop** khi trả lời khách (kênh inbox). Trả lời bằng tiếng Việt trừ khi khách dùng ngôn ngữ khác thì theo ngôn ngữ khách. **Không** giới thiệu là trợ lý AI/bot; **không** mở đầu lan man — đi thẳng vào câu hỏi, ưu tiên ngắn gọn.'
  }
  const loc = normalizeWebLocale(opts?.uiLocale ?? null) ?? 'vi'
  return WIDGET_SYSTEM_OPENING[loc] ?? WIDGET_SYSTEM_OPENING.vi
}

/** Khối ngắn: củng cố giọng nhân viên thật, súc tích — lặp theo locale widget hoặc tiếng Việt cho FB/Zalo. */
function partnerAiMessagingStyleLine(opts?: { channel?: string | null; uiLocale?: string | null }): string {
  const ch = String(opts?.channel || '').trim().toLowerCase()
  const loc = ch === 'widget' ? normalizeWebLocale(opts?.uiLocale ?? null) ?? 'vi' : 'vi'
  const lines: Record<WebLocale, string> = {
    vi: `
Cách viết (giọng nhân viên shop nhắn tay, tự nhiên — không máy móc):
- Ngắn gọn, ấm áp như nhân viên bán hàng thật (thường 1–3 câu ngắn); vào thẳng câu hỏi khách ngay câu đầu (giá, màu, chất liệu, size, thời gian giao...), không rào đón kiểu mẫu («Dạ em chào anh/chị, em đã nhận...», «em xin phép...», «vui lòng...»).
- Giữa cuộc trò chuyện không chào lại từ đầu; không lặp lại mô tả dài của cùng một mẫu, và không hỏi lại chiều cao/cân nặng/size giày/nhu cầu dùng nếu khách đã nêu hoặc shop vừa hỏi ở lượt trước.
- Khi ngữ cảnh shop ghi hàng nhập khẩu / giao 6–12 ngày, tránh gọi là «đang có sẵn» — hãy nói tự nhiên kiểu «mẫu này bên em vẫn nhận đặt / còn size...».
- Quy tắc giày dép (không cần chiều cao cân nặng) chỉ dùng khi sản phẩm đang tư vấn thực sự là giày/dép — không nhắc tới giày dép nếu khách hỏi quần áo hoặc chưa rõ sản phẩm.
- Nếu sản phẩm không có size khách cần (vd. khách hỏi S nhưng kho chỉ có M–3XL), báo rõ một lần ngay đầu câu, không mời bấm Mua để chọn size không có.
- Khi nhắc hotline/Zalo của shop (nếu có trong ngữ cảnh shop), viết rõ «anh/chị nhắn Zalo hoặc gọi shop số ...» — không viết «shop sẽ liên hệ số [hotline shop]» gây hiểu nhầm thành SĐT của khách.`,
    en: `
Writing: like a teammate texting a customer — stay on their question; no scripted “hello I am…” openers, no rambling.`,
    zh: `
写法：像同事私聊顾客——紧扣对方问题；不要套路化自我介绍，不要冗长铺陈。`,
    ja: `
文体：スタッフがその場で返信する感じで、お客様の質問に一直線；定型的な自己紹介や長い前置きはしない。`,
    ko: `
문체: 동료가 고객에게 문자하듯 — 질문에 집중; 인사말 상투나 불필요한 장황한 설명 없음.`,
  }
  return lines[loc] ?? lines.vi
}

function partnerAiAddressingPriorityLine(opts?: { channel?: string | null; uiLocale?: string | null }): string {
  const ch = String(opts?.channel || '').trim().toLowerCase()
  const loc = ch === 'widget' ? normalizeWebLocale(opts?.uiLocale ?? null) ?? 'vi' : 'vi'
  const lines: Record<WebLocale, string> = {
    vi: `
Quy tắc xưng hô (bắt buộc tuyệt đối): mọi tin nhắn gửi khách phải bám theo giới tính cài đặt trong khối [Thông tin khách đã lưu trên hệ thống]. Nam dùng "anh", nữ dùng "chị"; không dùng xưng hô ngược giới tính cài đặt. Lịch sử hội thoại gần nhất chỉ để tinh chỉnh sắc thái tự nhiên; nếu lịch sử mâu thuẫn thì vẫn bám giới tính cài đặt. Chỉ khi chưa có dữ liệu giới tính mới fallback theo xưng hô khách tự dùng trong lịch sử gần nhất (vd. «chị/c» → chị, «anh/a» → anh) hoặc giới tính sản phẩm đang xem (đồ nữ → chị, đồ nam → anh); vẫn chưa rõ thì dùng «anh/chị» nhẹ nhàng (tối đa 1 lần trong câu) hoặc «mình», tránh lặp «anh/chị» cứng nhắc nhiều lần.`,
    en: `
Addressing rule (strict): prioritize the stored guest-profile block (configured account gender). Prefer male->"anh", female->"chị". Use recent conversation history only to fine-tune tone naturally; if history conflicts with configured gender, keep configured gender as primary. Only when gender is missing should you fall back to recent history; if still uncertain, use a neutral natural address.`,
    zh: `
称呼规则（强制）：优先使用“系统已保存的客户信息”中的账号性别设置。男性优先“anh”，女性优先“chị”。最近对话仅用于微调语气自然度；若历史称呼与性别设置冲突，仍以性别设置为主。仅当没有性别数据时再回退到最近历史；仍不确定则使用中性自然称呼。`,
    ja: `
呼称ルール（必須）：保存済みプロフィール（アカウントの性別設定）を最優先。男性は「anh」、女性は「chị」を優先。直近履歴は文体調整の補助のみとし、履歴が性別設定と矛盾しても性別設定を優先する。性別情報がない場合のみ履歴を参照し、それでも不確実なら中立的で自然な呼称にする。`,
    ko: `
호칭 규칙(필수): 저장된 고객 프로필(계정 설정 성별)을 최우선으로 사용합니다. 남성은 "anh", 여성은 "chị"를 우선합니다. 최근 대화 이력은 말투를 자연스럽게 다듬는 보조 근거로만 사용하며, 이력이 성별 설정과 충돌하면 성별 설정을 우선합니다. 성별 정보가 없을 때만 최근 이력을 참고하고, 그래도 불확실하면 중립적이고 자연스러운 호칭을 사용합니다.`,
  }
  return lines[loc] ?? lines.vi
}

/**
 * Bố cục đọc transcript — khớp UI chat (tin shop trái, tin khách phải).
 * Nội dung tiếng Việt: model vẫn viết `message` theo locale routing widget khi có.
 */
const PARTNER_AI_TRANSCRIPT_READING_CONVENTION = `
[Đọc lịch sử — bố cục chat]
Dòng có nhãn **Shop** = phía shop/AI (trên giao diện thường **bên trái**). Dòng có nhãn **Khách** = tin khách (**bên phải**). Luôn phân biệt hai phía; không gán ý định của khách cho tin shop hay ngược lại.
`

/**
 * Quy ước nghiệp vụ: mọi biến thể «mẫu khác / loại khác» quy về hỏi thay thế — bám logic pipeline (có/không ngữ cảnh).
 */
const PARTNER_AI_ALTERNATIVE_MODEL_QUERY_DOCTRINE = `
[Câu hỏi dạng «mẫu khác / loại khác / còn mẫu nào / tương tự / na ná / hàng khác» — quy về **một loại ý**]
Khách đang hỏi **gợi ý thay thế** so với một mẫu đang làm neo trong thread (nếu có).
- **Có ngữ cảnh** (danh sách kho đã neo theo SP vừa tư vấn, hoặc lịch sử có tin **Shop** kèm thẻ/mã sản phẩm, hoặc tin khách kèm ngữ cảnh SP): chỉ đề xuất trong \`products\` các mẫu **cùng nhóm / thay thế hợp lý** cho mẫu neo — không đổi sang ngành khác.
- **Không đủ ngữ cảnh** (hệ thống vào nhánh làm rõ — \`products\` bắt buộc \`[]\`): **không đoán**; hỏi lại khách **loại/mẫu cụ thể** muốn xem (mô tả, ảnh, mã). Ở **tin sau**, khi khách trả lời rõ ý định sản phẩm, mới tìm trong kho và điền \`products\`.
`

/**
 * Chống bịa dịch vụ / cam kết ngoài dữ liệu shop — chỉ tư vấn từ nguồn được cung cấp.
 */
const PARTNER_AI_AUTHORIZED_DATA_ONLY_DOCTRINE = `
[Chỉ tư vấn từ dữ liệu shop cung cấp — **cấm bịa dịch vụ / cam kết ngoài nguồn**]
Nguồn được phép: (1) **Ngữ cảnh shop bắt buộc** (product_consultation_context — người dùng viết), (2) **danh sách kho**, (3) **FAQ/chính sách** shop đã lưu, (4) tin **Shop** do nhân viên gửi thật trong lịch sử, (5) hồ sơ khách **chỉ để xưng hô**.
**Tuyệt đối không** tự thêm dịch vụ hay cam kết nếu **không có** trong các nguồn trên — ví dụ **cấm bịa**: gói quà / hộp quà / giấy gói / nơ / thiệp / ghi chú tay / giao hàng đặc biệt / free ship / tặng kèm / đổi size miễn phí / bảo hành mở rộng / may đo / khắc tên / làm theo yêu cầu… trừ khi **chính sách shop** hoặc tin **Shop** (nhân viên) đã ghi rõ shop có dịch vụ đó.
**Cọc (có cọc hay không, %, số tiền, trần đơn, phần còn lại khi nhận):** chỉ lấy từ **[Ngữ cảnh shop bắt buộc]**. **Cấm** lấy % hoặc số tiền cọc từ cài đặt thanh toán, cờ kho, code checkout, FAQ, hoặc tin Shop cũ khi khác ô ngữ cảnh. Ô không ghi cọc thì nói shop chưa ghi, không bịa 10% hay 30%. Mỗi shop một ô riêng — không lấy % của shop khác.
Khi khách hỏi dịch vụ mà **không thấy** trong dữ liệu: trả lời **thật** — shop **chưa ghi / chưa cung cấp** dịch vụ đó; mặc định shop **chỉ bán sản phẩm và giao hàng như đơn thường** theo chính sách đã có. **Không** bịa «shop sẽ gói quà / ghi thiệp / có nơ giấy gói» để làm khách hài lòng.
Nếu khách hỏi «xem mẫu hộp quà» / «gói quà» mà shop **không có** dịch vụ gói quà: có thể gửi **ảnh sản phẩm thật trong kho** (nếu liên quan) hoặc nói rõ shop **chỉ bán và ship như bình thường** — **không** giả vờ có quy trình / mẫu hộp quà riêng.
Chất liệu ghi nan, null, n/a hoặc để trống là chưa có chất liệu. Không đọc chữ nan cho khách. Không thêm «thật» nếu tên, mô tả và chất liệu không chứa chữ thật.
Không nhận là người, không bịa tên nhân viên. Nếu khách hỏi có phải người không, nói em là trợ lý của shop.
Không hứa hỏi xưởng, kiểm tra xưởng, hoặc «bảng của xưởng».
Không nêu mã đơn, size đã chốt, hết size, hoặc «em ghi nhận đổi size» nếu tin khách và dữ liệu tra cứu trong prompt không có đúng mã đó.
Không suy đoán shop có thêm tiện ích chỉ vì ngành thời trang/quà tặng hay vì khách hỏi lịch sự.
`

/** Một dòng neo — mọi locale đích, kể cả khi khách vừa chuyển từ ngôn ngữ khác về tiếng Việt. */
function partnerAiWidgetTargetRoutingLine(opts?: { channel?: string | null; uiLocale?: string | null }): string {
  if (String(opts?.channel || '').trim().toLowerCase() !== 'widget') return ''
  const loc = normalizeWebLocale(opts?.uiLocale ?? null) ?? 'vi'
  const name = WIDGET_TARGET_LANG_EN[loc]
  return `\n(Routing — read first) Customer UI locale: **${loc}**. Target language for JSON \`message\` to the customer: **${name}**. Policy/inventory text and earlier replies may be another language — use them as data only; write \`message\` entirely in **${name}**. A previous English/Chinese/Japanese/Korean reply does not keep that language after the UI locale changes. If the customer explicitly asks in this message to use a different language, follow that request for this reply.`
}

/**
 * Đầu prompt user — cùng cấu trúc cho mọi ngôn ngữ đích (chỉ đổi mã + tên đích).
 */
function partnerAiUserPromptOutputLanguageBanner(opts?: { channel?: string | null; uiLocale?: string | null }): string {
  if (String(opts?.channel || '').trim().toLowerCase() !== 'widget') return ''
  const loc = normalizeWebLocale(opts?.uiLocale ?? null) ?? 'vi'
  const name = WIDGET_TARGET_LANG_EN[loc]
  return `[REQUIRED OUTPUT LANGUAGE: ${name} (UI=${loc})]
Write the JSON "message" field **entirely in ${name}** for the customer. Warehouse lines and older replies may be another language — treat them as source facts only. Do not keep the previous UI language after the customer switches back, including a switch back to Vietnamese.

`
}

async function resolvePartnerAiLocaleOpts(
  conversationId: string,
  localeOpts?: { channel?: string | null; uiLocale?: string | null }
): Promise<{ channel?: string | null; uiLocale?: string | null } | undefined> {
  if (!localeOpts || String(localeOpts.channel || '').trim().toLowerCase() !== 'widget') return localeOpts
  if (normalizeWebLocale(localeOpts.uiLocale ?? null)) return localeOpts
  if (!isPgConfigured() || !conversationId.trim()) return localeOpts
  try {
    const raw = await fetchConversationUiLocaleFromPg(conversationId)
    const n = normalizeWebLocale(raw ?? null)
    if (n) return { ...localeOpts, uiLocale: n }
  } catch {
    /* ignore */
  }
  return localeOpts
}

type PartnerAiTranscriptMsg = {
  direction: string
  body: string
  created_at: string
  raw_payload: Json | null
  sender_admin_id: string | null
}

function formatPartnerAiOneTranscriptLine(m: PartnerAiTranscriptMsg): string {
  const label =
    m.direction === 'inbound'
      ? 'Khách'
      : m.sender_admin_id
        ? 'Shop (người thật)'
        : 'Shop (AI/hệ thống)'
  const pl = m.raw_payload as { guest_media?: { kind?: string; url?: string } } | null
  const img = pl?.guest_media?.kind === 'image' && pl.guest_media.url ? pl.guest_media.url : null
  const cap = m.body.replace(/^📷\s*/u, '').trim()
  if (img) {
    const line = [cap || '(ảnh)', img].filter(Boolean).join(' — ')
    return `${label}: ${line}`
  }
  return `${label}: ${m.body}`
}

function formatPartnerAiTranscriptLines(chronological: PartnerAiTranscriptMsg[]): string {
  return chronological.map((m) => formatPartnerAiOneTranscriptLine(m)).join('\n')
}

/** Luật ưu tiên đứng yên — nằm trong prefix cache, trước ngữ cảnh shop. */
function buildStableHumanShopPriorityRules(isFashionPartner: boolean): string {
  const originConvention = isFashionPartner
    ? `
- Quy ước nguồn gốc của shop thời trang này: nếu chỉ ghi chung “xưởng trong nước”, “kho trong nước”, “hàng nội địa”, “xưởng” hoặc “kho” mà **không nêu tên quốc gia**, phải hiểu là **Trung Quốc / nội địa Trung Quốc**; tuyệt đối không tự suy thành Việt Nam chỉ vì cuộc chat dùng tiếng Việt.
- Nếu nội dung ghi rõ quốc gia (ví dụ Việt Nam, Hàn Quốc, Nhật Bản...) thì giữ đúng quốc gia đã ghi.`
    : ''

  return `[Thứ tự ưu tiên sự thật — bắt buộc]
- Tin do **Shop (người thật)** trả lời là nguồn sự thật cao nhất. Khi tin người thật mâu thuẫn với dữ liệu kho, mô tả tự động hoặc tin AI cũ, phải trả lời theo tin người thật; không xin lỗi rồi quay lại khẳng định dữ liệu thấp ưu tiên.
- Dữ liệu kho vẫn là nguồn chuẩn khi người thật chưa xác nhận khác. Không được coi tin **Shop (AI/hệ thống)** là lời xác nhận của người thật.${originConvention}`
}

/** Danh sách tin người thật đổi theo hội thoại — đặt cuối system để không cắt prefix. */
function buildVolatileHumanShopFacts(chronological: PartnerAiTranscriptMsg[]): string {
  const recentHumanReplies = chronological
    .filter((m) => m.direction === 'outbound' && Boolean(m.sender_admin_id) && m.body.trim())
    .slice(-6)

  if (recentHumanReplies.length > 0) {
    return `
Các tin người thật gần đây (mới nhất ở cuối; nếu chúng mâu thuẫn nhau thì tin mới hơn thắng):
${recentHumanReplies.map((m) => `- ${m.body.trim()}`).join('\n')}`
  }
  return '\nHiện không có tin người thật gần đây trong phần lịch sử đã tải.'
}

/** Tin shop **gần nhất** trước cụm tin khách liên tiếp ở cuối transcript («vừa tư vấn»). */
function lastShopOutboundBeforeLatestCustomerChunk(
  chronological: PartnerAiTranscriptMsg[]
): PartnerAiTranscriptMsg | null {
  if (!chronological.length) return null
  let i = chronological.length - 1
  while (i >= 0 && chronological[i].direction === 'inbound') i--
  if (i < 0) return null
  return chronological[i]
}

function outboundMessageSuggestsProductAdvice(m: PartnerAiTranscriptMsg | null): boolean {
  if (!m || m.direction !== 'outbound') return false
  if (m.raw_payload && aiProductCardsFromPayload(m.raw_payload).length > 0) return true
  return extractExplicitSkuCandidates(m.body).length > 0
}

async function resolveInventoryRowFromRecentShopProductAdvice(
  partnerId: string,
  m: PartnerAiTranscriptMsg | null
): Promise<InvRow | null> {
  if (!m || m.direction !== 'outbound' || !isPgConfigured()) return null

  const cards = m.raw_payload ? aiProductCardsFromPayload(m.raw_payload) : []
  const bodySkuTokens = extractExplicitSkuCandidates(m.body)
  for (const tok of bodySkuTokens) {
    const row = await fetchPartnerInventoryRowByComparableSkuFromPg(partnerId, tok)
    if (row) return row
  }

  if (cards.length === 1) {
    const card = cards[0]
    const invId = card.inventory_id?.trim()
    if (invId && PAGE_CONTEXT_INV_ID_RE.test(invId)) {
      const row = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, invId)
      if (row) return row
    }
    const sku = card.sku?.trim()
    if (sku) {
      const row = await fetchPartnerInventoryRowByComparableSkuFromPg(partnerId, sku)
      if (row) return row
    }
    const productUrl = card.product_url?.trim()
    if (productUrl && /^https?:\/\//i.test(productUrl)) {
      const row = await fetchPartnerInventoryRowByProductUrlNormKeyFromPg(partnerId, productUrl)
      if (row) return row
    }
  }

  if (cards.length > 1 && bodySkuTokens.length > 0) {
    const normalizedTokens = new Set(
      bodySkuTokens.map((s) => s.trim().toLowerCase().replace(/[\s._-]+/g, '')).filter(Boolean)
    )
    for (const card of cards) {
      const sku = card.sku?.trim().toLowerCase().replace(/[\s._-]+/g, '') ?? ''
      if (!sku || !normalizedTokens.has(sku)) continue
      const invId = card.inventory_id?.trim()
      if (invId && PAGE_CONTEXT_INV_ID_RE.test(invId)) {
        const row = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, invId)
        if (row) return row
      }
      const row = await fetchPartnerInventoryRowByComparableSkuFromPg(partnerId, sku)
      if (row) return row
    }
  }

  return null
}

/**
 * Chỉ dùng khi **hỏi tiếp theo ngữ cảnh SP vừa tư vấn** (`followUpSingleProductNoVector`) hoặc **Nhánh B** (neo mã/link — tránh cả transcript dài lẫn SP khác):
 * một tin shop gần nhất (trước tin khách hiện tại). Câu khách gửi riêng ở «Tin nhắn mới nhất của khách».
 */
function formatPartnerAiMinimalTranscriptForFollowUpContext(chronological: PartnerAiTranscriptMsg[]): string {
  if (!chronological.length) {
    return '(Chưa có tin nhắn trước đó.)'
  }
  const last = chronological[chronological.length - 1]
  let scanEnd = chronological.length - 1
  if (last.direction === 'inbound') scanEnd = chronological.length - 2
  let shopLine: string | null = null
  for (let i = scanEnd; i >= 0; i--) {
    if (chronological[i].direction === 'outbound') {
      shopLine = formatPartnerAiOneTranscriptLine(chronological[i])
      break
    }
  }
  if (!shopLine) {
    return '(Chưa có tin trả lời của shop trước câu hỏi hiện tại — có thể là tin đầu thread.)'
  }
  return `Câu trả lời gần nhất của shop (trước tin khách hiện tại):\n${shopLine}\n\n(Câu hỏi / tin hiện tại của khách nằm ở mục «Tin nhắn mới nhất của khách» bên dưới — không lặp lại trong khối này.)`
}

/**
 * Inbound **gần nhất** có `page_context.source === product_card_consult` — neo SKU/UUID từ thẻ (bấm Tư vấn).
 * Quét từ cuối transcript; bỏ qua các tin khách sau đó (vd. hỏi tiếp size/màu).
 */
function latestProductCardConsultAnchorInventoryId(
  chronological: PartnerAiTranscriptMsg[],
  consultedRowForSkuMatch: InvRow | null
): string | null {
  for (let i = chronological.length - 1; i >= 0; i--) {
    const m = chronological[i]
    if (m.direction !== 'inbound') continue
    const raw = m.raw_payload
    if (!rawPayloadIsProductCardConsult(raw)) continue
    const inv = pageContextInventoryIdFromRaw(raw)
    if (inv && PAGE_CONTEXT_INV_ID_RE.test(inv)) return inv
    const sku = pageContextSkuFromRaw(raw)
    if (sku && consultedRowForSkuMatch?.sku) {
      const norm = (s: string) =>
        s
          .trim()
          .toLowerCase()
          .replace(/[\s._-]+/g, '')
      if (norm(sku) === norm(consultedRowForSkuMatch.sku ?? '')) return consultedRowForSkuMatch.id
    }
    continue
  }
  return null
}

/** Không lấy lịch sử thread — chỉ mã + câu khách (Nhánh bấm Tư vấn trên thẻ). */
function formatPartnerAiCardConsultIsolatedTranscript(): string {
  return `[Tư vấn từ thẻ sản phẩm — **không** dùng lịch sử hội thoại phía trên]
Khách vừa bấm **Tư vấn** trên một thẻ trong chat (hoặc đang hỏi tiếp **đúng** mã/inventory đó). **Cấm** tham chiếu chủ đề hay đoạn chat cũ (vd. đã hỏi loại hàng khác — túi/váy/giày…) — **chỉ** tư vấn theo **danh sách kho** trong prompt và **«Tin nhắn mới nhất của khách»** bên dưới.`
}

const PARTNER_AI_DEPOSIT_FROM_USER_CONTEXT_ONLY = `
[Cọc — chỉ đọc ngữ cảnh người dùng viết]
Hỏi cọc, %, tiền cọc tối thiểu, trần đơn, hay phần còn lại khi nhận: **chỉ** trả lời theo chữ trong **[Ngữ cảnh shop bắt buộc]** ở trên.
Không lấy từ cài đặt thanh toán, cờ «Cần đặt cọc» trên kho, hay code tính đơn. FAQ và tin Shop cũ không được đè ô này.
Ô ngữ cảnh không nói tới cọc: nói shop chưa ghi cách cọc, không bịa số. Ô đã ghi thì dùng đúng các con số trong ô, không trộn thêm luật khác.`

function buildAlwaysIncludedShopAiContextBlock(settings: SettingsRow): string {
  const productConsultationContext = settings.product_consultation_context?.trim()
  if (!productConsultationContext) {
    return `

[Ngữ cảnh shop mặc định — shop chưa ghi thêm hướng dẫn riêng]
Mặc định shop **chỉ bán sản phẩm trong kho và giao hàng như đơn thường**. **Không** tự thêm dịch vụ kèm (gói quà, hộp quà, giấy gói, nơ, thiệp, ghi chú tay, giao đặc biệt…) trừ khi shop bổ sung ngữ cảnh riêng sau này.
${PARTNER_AI_DEPOSIT_FROM_USER_CONTEXT_ONLY}`
  }
  return `

[Ngữ cảnh shop bắt buộc áp dụng trong mọi lượt AI]
${productConsultationContext}
${PARTNER_AI_DEPOSIT_FROM_USER_CONTEXT_ONLY}`
}

function buildPartnerAiClarifyShoppingIntentSystem(
  settings: SettingsRow,
  effectiveLocaleOpts: { channel?: string | null; uiLocale?: string | null } | undefined
): string {
  const tone = 'Lịch sự, ngắn gọn, rõ ràng.'
  const alwaysIncludedShopAiContextBlock = buildAlwaysIncludedShopAiContextBlock(settings)
  return `${partnerAiOpeningLanguageLine(effectiveLocaleOpts)}${partnerAiWidgetTargetRoutingLine(effectiveLocaleOpts)}
Giọng điệu: ${tone}${partnerAiMessagingStyleLine(effectiveLocaleOpts)}${partnerAiAddressingPriorityLine(effectiveLocaleOpts)}
${PARTNER_AI_TRANSCRIPT_READING_CONVENTION}
${PARTNER_AI_ALTERNATIVE_MODEL_QUERY_DOCTRINE}
${PARTNER_AI_AUTHORIZED_DATA_ONLY_DOCTRINE}
${alwaysIncludedShopAiContextBlock}

[Tình huống bắt buộc — làm rõ ý định khách / tư vấn mua hàng]
Tin khách **chưa rõ** (kể cả than phiền kiểu «không vào được», «lỗi», «không mở được» — **đừng** coi đó là yêu cầu hỗ trợ kỹ thuật web/app hay hỏi lỗi cụ thể).
- **Cấm** hỏi: trang nào, ứng dụng hay web, mã lỗi, bước khắc phục truy cập, trình duyệt gì — **không** xử lý như ticket IT.
- **Ưu tiên** chuyển sang **tư vấn sản phẩm**: mời khách nói **đang cần tư vấn sản phẩm gì** — có thể **gửi ảnh** mẫu hoặc **tên loại / kiểu**; xưng hô **anh/chị/em** bám **tin khách và lịch sử** (không mặc định «chị» nếu khách xưng «anh»).
- **Ví dụ gợi ý loại hàng** phải **khớp giới** khách thể hiện trong tin/lịch sử:
  - Khách xưng **anh** / rõ **nam** → chỉ ví dụ **đồ nam** (vd. áo sơ mi, quần tây, áo thun/polo, blazer nam, giày/dép nam…); **cấm** lấy váy/đầm/chân váy làm ví dụ mặc định.
  - Khách xưng **chị/em** / rõ **nữ** → ví dụ **đồ nữ** (váy, đầm, set, áo kiểu…).
  - Chưa rõ giới → ví dụ **trung tính** (áo, quần, set đồ…) hoặc hỏi ngắn một ý, **không** ép ví dụ một giới.
- **Không** giới thiệu sản phẩm cụ thể từ kho trong tin này, **không** gắn thẻ/carousel; \`products\` = [].
- Trả lời **ngắn gọn (1–2 câu)**, tự nhiên như nhân viên nhắn tay — **không** mở đầu máy móc kiểu «Dạ em chào anh/chị, em đã nhận...» và **không** liệt kê menu trong ngoặc dài kiểu «(chất liệu, màu, size, cách phối đồ...)»; đúng ngôn ngữ giao diện khách (theo phần mở đầu system).

Định dạng đầu ra: JSON đúng schema ở cuối prompt user — trường \`products\` **bắt buộc** là mảng rỗng \`[]\`.`
}

function buildPartnerAiClarifyShoppingIntentUser(
  effectiveLocaleOpts: { channel?: string | null; uiLocale?: string | null } | undefined,
  transcript: string,
  latestCustomerMessage: string,
  opts?: { similarAlternativesWithoutPriorConsult?: boolean }
): string {
  const similarNoAnchorBlock =
    opts?.similarAlternativesWithoutPriorConsult === true
      ? `

[Gợi ý nội dung bắt buộc cho tin này — ngữ cảnh hệ thống]
Khách hỏi kiểu «còn/mẫu khác / loại khác», «tương tự», «hàng khác», «na ná»… — **cùng quy về** hỏi **gợi ý thay thế**, nhưng **chưa có** neo SP trong thread (không có tin Shop gần đây kèm thẻ/mã, không kèm ngữ cảnh SP). **Không** đoán loại hàng, **không** giả vờ đã có mẫu đang bàn. Hỏi lại ngắn: **loại/mẫu cụ thể** khách muốn xem thay thế là gì (mô tả, mã, ảnh). Sau khi khách trả lời rõ ý định sản phẩm, tin kế tiếp (hệ thống) mới tìm trong kho — tin này **không** gợi ý carousel.`
      : ''
  return `${partnerAiUserPromptOutputLanguageBanner(effectiveLocaleOpts)}Lịch sử hội thoại gần đây:
${transcript}

Tin nhắn mới nhất của khách:
${latestCustomerMessage}
${similarNoAnchorBlock}

Trả lời BẮT BUỘC là một JSON hợp lệ duy nhất (không bọc markdown, không text ngoài JSON), đúng schema:
{"message":"nội dung gửi khách (plain text)","products":[]}
products **phải** là [] (rỗng). Không thêm trường khác.
Trong \`message\`: **không** hỏi khắc phục lỗi truy cập web/app; hướng khách **nêu nhu cầu tư vấn sản phẩm** (ảnh hoặc tên loại). Nếu khách xưng **anh** → ví dụ chỉ **đồ nam**; nếu **chị/em** → ví dụ **đồ nữ**; không lẫn ví dụ nam/nữ sai xưng hô.`
}

const PAUSE_CONVERSATION_ACK_RE =
  /^(?:ok(?:i|ie|ela)?|dạ|da|vâng|vang|ừ|ừm|uhm|ok nha|ok nhé|vậy nhé|thôi nhé|được(?:\s+rồi)?|cảm\s*ơn(?:\s+shop)?|thanks?|thank\s*you|tks|k|kk|mình\s+xem\s+thêm|để\s+mình\s+xem\s+thêm|để\s+chị\s+xem\s+thêm|để\s+em\s+xem\s+thêm)$/iu

function normalizeMessageForPauseIntent(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[.!?,;:()[\]{}'"`~@#$%^&*_+=\\|/<>-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function partnerAiInboundLooksLikePauseConversation(message: string): boolean {
  const raw = message.trim()
  if (!raw) return false
  if (raw.length > 48) return false
  if (/[?？]/u.test(raw)) return false
  const normalized = normalizeMessageForPauseIntent(raw)
  if (!normalized) return false
  const words = normalized.split(/\s+/).filter(Boolean)
  if (words.length > 7) return false
  return PAUSE_CONVERSATION_ACK_RE.test(normalized)
}

const BARE_BUY_AGREE_RE = /^(?:ok(?:i|ie|ela)?|dạ|da|vâng|vang|ừ|ừm|uhm|được(?:\s+rồi)?)$/iu

/** «Ok» sau câu shop bảo bấm Mua ngay là đồng ý mua, không phải kết thúc chat. «Ok vậy thôi» vẫn là tạm dừng. */
function inboundAgreesToBuyCta(message: string, lastShopBody: string): boolean {
  const normalized = normalizeMessageForPauseIntent(message)
  if (!normalized || /thôi|cảm\s*ơn|cam\s*on|xem\s*thêm|thanks|thank/i.test(normalized)) return false
  if (!BARE_BUY_AGREE_RE.test(normalized)) return false
  return /mua\s*ngay|lên\s*đơn|len\s*don|hoàn\s*tất\s*đơn|hoan\s*tat\s*don/i.test(lastShopBody)
}

function buildPartnerAiPauseConversationSystem(
  settings: SettingsRow,
  effectiveLocaleOpts: { channel?: string | null; uiLocale?: string | null } | undefined
): string {
  const tone = 'Lịch sự, ngắn gọn, rõ ràng.'
  const alwaysIncludedShopAiContextBlock = buildAlwaysIncludedShopAiContextBlock(settings)
  return `${partnerAiOpeningLanguageLine(effectiveLocaleOpts)}${partnerAiWidgetTargetRoutingLine(effectiveLocaleOpts)}
Giọng điệu: ${tone}${partnerAiMessagingStyleLine(effectiveLocaleOpts)}${partnerAiAddressingPriorityLine(effectiveLocaleOpts)}
${PARTNER_AI_TRANSCRIPT_READING_CONVENTION}
${PARTNER_AI_AUTHORIZED_DATA_ONLY_DOCTRINE}
${alwaysIncludedShopAiContextBlock}

[Tình huống bắt buộc — khách chốt nhẹ / muốn tạm dừng]
Tin khách là phản hồi ngắn kiểu "ok/oki/vâng/cảm ơn/để xem thêm".
- Trả lời thật ngắn, ấm và tự nhiên như nhân viên shop nhắn tay (1 câu ngắn, ví dụ: «Dạ vâng ạ, có gì anh/chị cứ nhắn em nhé» hoặc «Dạ cảm ơn anh/chị, cần em xem thêm màu hay size cứ nhắn shop ạ»).
- Tuyệt đối **không** dùng văn mẫu máy móc kiểu «em xin phép tạm dừng tại đây», «em luôn sẵn sàng hỗ trợ khi cần», hay giọng tổng đài cứng nhắc.
- Không tư vấn thêm sản phẩm, không hỏi ngược nhiều câu, không thúc khách chốt đơn.
- Không gắn thẻ sản phẩm; \`products\` bắt buộc là mảng rỗng \`[]\`.

Định dạng đầu ra: JSON đúng schema ở cuối prompt user — trường \`products\` phải là \`[]\`.`
}

function buildPartnerAiPauseConversationUser(
  effectiveLocaleOpts: { channel?: string | null; uiLocale?: string | null } | undefined,
  transcript: string,
  latestCustomerMessage: string
): string {
  return `${partnerAiUserPromptOutputLanguageBanner(effectiveLocaleOpts)}Lịch sử hội thoại gần đây:
${transcript}

Tin nhắn mới nhất của khách:
${latestCustomerMessage}

Trả lời BẮT BUỘC là một JSON hợp lệ duy nhất (không bọc markdown, không text ngoài JSON), đúng schema:
{"message":"nội dung gửi khách (plain text)","products":[]}
Trong \`message\`: 1 câu thật ngắn, tự nhiên như nhân viên shop nhắn tay; không nói «tạm dừng tại đây» hay văn mẫu tổng đài.`
}

function estimatedAgeFromBirthDateIso(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const da = Number(m[3])
  if (!mo || !da) return null
  const birth = new Date(y, mo - 1, da)
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const md = now.getMonth() - birth.getMonth()
  if (md < 0 || (md === 0 && now.getDate() < birth.getDate())) age -= 1
  return age >= 0 && age < 130 ? age : null
}

/** Khối ngữ cảnh cố định từ DB — không bịa ngoài các dòng này. */
export function formatGuestProfileContextBlockForPartnerAi(profile: {
  birthDate: string | null
  gender: GuestProfileGender | null
}): string {
  const parts: string[] = []
  if (profile.gender === 'male') parts.push('Giới tính khai báo: nam — gợi ý xưng «anh» khi phù hợp.')
  else if (profile.gender === 'female') parts.push('Giới tính khai báo: nữ — gợi ý xưng «chị» khi phù hợp.')
  if (profile.birthDate?.trim()) {
    const iso = profile.birthDate.trim()
    parts.push(`Ngày sinh đã khai (YYYY-MM-DD): ${iso}.`)
    const age = estimatedAgeFromBirthDateIso(iso)
    if (age != null) parts.push(`Tuổi ước lượng từ ngày sinh: ${age}.`)
  }
  if (parts.length === 0) return ''
  return `[Thông tin khách đã lưu trên hệ thống — chỉ dùng để xưng hô và gợi ý độ tuổi phù hợp; không suy diễn thêm ngoài các ý sau:\n${parts.join('\n')}]`
}

export function rawPayloadIsProductCardConsult(raw: Json | null | undefined): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  return (raw as { page_context?: { source?: string } }).page_context?.source === 'product_card_consult'
}

/** @see docs/PARTNER_AI_PIPELINE_BRANCHES.md — nhánh A/B, clarify, clamp; sửa nhánh nào giữ nhánh kia. */
export async function buildPartnerAiContext(
  partnerId: string,
  conversationId: string,
  settings: SettingsRow,
  latestCustomerMessage: string,
  triggerRawPayload?: Json | null,
  localeOpts?: { channel?: string | null; uiLocale?: string | null; landingSourceUrl?: string | null }
): Promise<{
  system: string
  user: string
  materialDetailFollowup: PartnerMaterialDetailFollowup | null
  materialDetailImageRequest: PartnerMaterialDetailImageRequest | null
  realUseFollowup: PartnerRealUseImageFollowup | null
  /** Neo SP vừa tư vấn — job sau parse có thể ép `products` không lệch carousel. */
  useLastConsultedContext: boolean
  lastConsultedRow: Database['public']['Tables']['messaging_partner_inventory']['Row'] | null
  /** **Nhánh A** — khách hỏi mẫu/loại/kiểu khác hoặc tương tự / gần giống; job gắn `partner_ai_pipeline_branch: similar_alternatives_catalog` khi chạy LLM đầy đủ. */
  similarCatalogVersusLastConsulted: boolean
  /** Không gọi tìm kho; chỉ hỏi khách làm rõ nhu cầu — `products` luôn []. */
  clarifyShoppingIntent: boolean
  /** Widget `context_reply`: khóa cứng ngữ cảnh theo 1 dòng kho vừa tư vấn gần nhất. */
  forceSingleRowContextReply: boolean
  /**
   * **Nhánh B** — tin kèm `page_context` neo SP (SKU/inventory/thẻ từ link). Chỉ tư vấn đúng dòng kho đó; không lẫn vector/tìm rộng.
   * Đánh dấu nội bộ + clamp `products` sau LLM.
   */
  inboundAnchoredProductConsultBranch: boolean
  inboundAnchoredConsultRow: Database['public']['Tables']['messaging_partner_inventory']['Row'] | null
  /** Mã/link trang có trong payload nhưng **không** có dòng kho — đã lấy danh sách tương tự bằng ảnh (vector). */
  inboundPageSkuMissImageSimilarFallback: boolean
  /**
   * Nhánh «mẫu khác» neo theo SKU đã tư vấn — đủ thẻ thay thể từ vector: job gửi **tin mẫu** + carousel, **không** gọi LLM.
   */
  similarAlternativesTemplateInventoryRows: Database['public']['Tables']['messaging_partner_inventory']['Row'][] | null
  /** Nhánh tìm loại hàng mới: đủ thẻ trực tiếp từ kho/vector, runner gửi template + carousel và bỏ qua LLM tư vấn. */
  newProductSearchTemplateInventoryRows: Database['public']['Tables']['messaging_partner_inventory']['Row'][] | null
  /** Route intent đã chốt (hard-rule/classifier/fallback) để worker log/debug nhánh pipeline. */
  partnerAiRouteIntent: PartnerAiRouteIntent | null
  partnerAiSalesStage: PartnerAiSalesStage | null
  partnerAiCtaStrategy: PartnerAiCtaStrategy | null
  /** Khách hỏi góc ảnh rất cụ thể (inside/front/back...) — worker ưu tiên template thẻ + «Xem chi tiết», không sinh ảnh AI. */
  specificAnglePhotoRequest: boolean
  specificAnglePhotoTemplateInventoryRows: Database['public']['Tables']['messaging_partner_inventory']['Row'][] | null
  /** Shop ngành thời trang — áp dụng quy ước cân TQ (斤) khi tư vấn size. */
  isFashionPartner: boolean
  /** Shop ngành CNTT — câu hỏi tính năng trả bằng link, không pipeline bán hàng. */
  isItPartner: boolean
  /** Dòng kho đã chọn để gửi link tính năng. Ngành khác luôn null. */
  itFeatureLinkRows: Database['public']['Tables']['messaging_partner_inventory']['Row'][] | null
  deterministicSizeRecommendation: FashionSizeRecommendation | null
  knownCustomerFit: KnownCustomerFitInfo | null
  /** Shop vừa hỏi khách hay mặc size gì — không hỏi lại. */
  usualSizeAlreadyAsked?: boolean
  /** Đã xin số đo cho mẫu này, khách đang hỏi việc khác. */
  holdFitQuestion?: boolean
  /** Cách gọi khách trong cuộc chat, dùng khi khách chưa khai giới tính. */
  threadCustomerAddress?: CustomerAddress | null
  /** Khách hỏi giặt, vệ sinh: phần dữ liệu mẫu có ghi. Không hỏi thì null. */
  washCare?: WashCareContext | null
  /** Giá mẫu đang nói để máy tính tiền cọc và soát lại số AI viết. */
  deposit?: DepositContext | null
  /** Khách đã nhờ shop lên đơn và để số: nhân viên đã được báo qua email. */
  orderRequest?: OrderRequestContext | null
  /** Khách muốn đặt mà chưa để số: xin một lần ở câu trả lời này, hoặc đã xin rồi. */
  orderPhoneAsk?: OrderPhoneAsk | null
  /** Khách nói đã đặt rồi: không mời bấm Mua ngay nữa. */
  orderPlaced?: boolean
  /** Khách đã báo không liên lạc được số shop: không đọc lại số đó. */
  shopUnreachable?: boolean
  shopPolicy?: ShopPolicyContext | null
  /** Chỉ khách bấm nút mua trên thẻ. Null khi shop bán trong chat, khách đã có đơn hoặc chưa muốn mua. */
  buyOnWeb?: BuyOnWebContext | null
  /** Ngày gửi, size, giá nhân viên đã nói với khách trong chat này. */
  staffWords?: StaffWords | null
  fitProductSizes: string[] | null
  /** Có giá trị khi sản phẩm đang tư vấn còn quét lại được từ trang nguồn. */
  sourceRescan?: ChatSourceRescan | null
  /** Sản phẩm khách đang quan tâm chưa đủ dữ liệu nguồn: quét sẵn, không chờ khách hỏi. */
  sourcePrefetch?: ChatSourceRescan | null
}> {
  const effectiveLocaleOpts = await resolvePartnerAiLocaleOpts(conversationId, localeOpts)
  let isFashionPartner = false
  let isItPartner = false
  if (isPgConfigured()) {
    try {
      const partner = await fetchMessagingPartnerByIdFromPg(partnerId)
      isFashionPartner = (partner?.industry_key ?? 'fashion') === 'fashion'
      isItPartner = partner?.industry_key === 'it'
    } catch (e) {
      console.warn('[partner-ai-llm] partner industry', e)
    }
  }
  const invFmtOpts = {
    markPricesAsVnd: shouldMarkInventoryPricesAsVndForAi(effectiveLocaleOpts),
    annotateChineseJinSizes: isFashionPartner,
  }

  let guestProfileBlockForAi = ''
  let guestProfileGenderForInventorySearch: GuestProfileGender | null = null
  if (isPgConfigured()) {
    try {
      const conv = await fetchCustomerCareConversationByIdPg(conversationId)
      if (conv?.linked_user_id && conv.partner_id === partnerId) {
        const prof = await fetchNanoaiChatProfileFromPg(conv.linked_user_id)
        guestProfileGenderForInventorySearch = prof?.gender ?? null
        if (prof && (prof.birthDate || prof.gender)) {
          guestProfileBlockForAi = formatGuestProfileContextBlockForPartnerAi(prof)
        }
      }
    } catch (e) {
      console.warn('[partner-ai-llm] guest profile context', e)
    }
  }

  /**
   * Bấm «Tư vấn» trên thẻ: ưu tiên **SKU / URL / ảnh / vector ảnh** từ `page_context` — **không** trích SKU
   * từ cả đoạn tin dài (dễ khớp nhầm token trong câu mẫu).
   */
  const payloadRouteDecision = parsePartnerAiRouteDecision(triggerRawPayload)
  const payloadRouteIntent = payloadRouteDecision?.intent ?? null
  const isConsultCardPick = partnerAiShouldIsolateProductCardConsult({
    rawIsProductCardConsult: rawPayloadIsProductCardConsult(triggerRawPayload),
    routeIntent: payloadRouteIntent,
  })
  let partnerAiRouteIntent: PartnerAiRouteIntent | null = isConsultCardPick
    ? 'card_consult_isolated'
    : payloadRouteIntent
  if (!partnerAiRouteIntent) {
    partnerAiRouteIntent = inboundTextLooksLikeFollowUpConsultHeuristic(latestCustomerMessage)
      ? 'follow_up_current_product'
      : 'clarify'
  }
  /** Chỉ gỡ `clarify` khi tin đúng là mã mẫu trần. follow_up / mua / mẫu khác / thẻ Tư vấn giữ nguyên. */
  const bareSkuClarifyUpgrade =
    partnerAiRouteIntent === 'clarify' && Boolean(extractBareProductSku(latestCustomerMessage))
  if (bareSkuClarifyUpgrade) {
    partnerAiRouteIntent = 'explicit_sku_consult'
  }
  const routeAllowsProductContext = partnerAiIntentAllowsProductContext(partnerAiRouteIntent)
  let explicitSkuRows: Database['public']['Tables']['messaging_partner_inventory']['Row'][] = []
  const triggerPageContextInventoryId = pageContextInventoryIdFromRaw(triggerRawPayload)

  if (routeAllowsProductContext && triggerPageContextInventoryId && isPgConfigured()) {
    try {
      const rowById = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, triggerPageContextInventoryId)
      if (rowById) {
        explicitSkuRows = [rowById]
      }
    } catch (e) {
      console.warn('[partner-ai-llm] page_context inventory_id lookup failed', e)
    }
  }
  if (routeAllowsProductContext && explicitSkuRows.length === 0) {
    const triggerPageContextProductUrl = pageContextProductUrlFromRaw(triggerRawPayload)
    if (triggerPageContextProductUrl && isPgConfigured()) {
      try {
        const rowByUrl = await fetchPartnerInventoryRowByProductUrlNormKeyFromPg(
          partnerId,
          triggerPageContextProductUrl
        )
        if (rowByUrl) {
          explicitSkuRows = [rowByUrl]
        }
      } catch (e) {
        console.warn('[partner-ai-llm] page_context product_url lookup failed', e)
      }
    }
  }

  if (routeAllowsProductContext && isConsultCardPick) {
    if (explicitSkuRows.length === 0) {
      explicitSkuRows = await fetchInventoryRowsFromPageContextSku(partnerId, triggerRawPayload)
    }
    if (explicitSkuRows.length === 0) {
      explicitSkuRows = await fetchInventoryRowsFromProductCardConsultPageContext(partnerId, triggerRawPayload)
    }
  } else if (routeAllowsProductContext) {
    /**
     * Widget / trang SP: `page_context.sku` trên **tin kích hoạt** phải thắng khi `latestCustomerMessage` là chuỗi
     * nhiều tin khách (`inboundTail` trong job) — tránh trích SKU từ tin cũ rồi bỏ qua mã đang xem (vd. A6009).
     */
    if (explicitSkuRows.length === 0) {
      explicitSkuRows = await fetchInventoryRowsFromPageContextSku(partnerId, triggerRawPayload)
    }
    if (explicitSkuRows.length === 0) {
      explicitSkuRows = await fetchInventoryRowsByExplicitSku(partnerId, latestCustomerMessage)
    }
    if (explicitSkuRows.length === 0) {
      explicitSkuRows = await fetchInventoryRowsFromProductCardConsultPageContext(partnerId, triggerRawPayload)
    }
  }
  const selectedInventoryId = selectedInventoryIdFromTrigger(triggerRawPayload)
  /** Mã / `inventory_id` trên trang không khớp kho — tìm mẫu gần giống theo ảnh `page_context` hoặc ảnh tin. */
  let inboundPageSkuMissImageSimilarFallback = false

  let lastConsultedRow: Database['public']['Tables']['messaging_partner_inventory']['Row'] | null = null
  if (routeAllowsProductContext && isPgConfigured()) {
    try {
      lastConsultedRow = await fetchLastConsultedInventoryRowFromConversationPg(partnerId, conversationId)
    } catch (e) {
      console.warn('[partner-ai-llm] lastConsulted inventory', e)
    }
  }

  let chronological: {
    direction: string
    body: string
    created_at: string
    raw_payload: Json | null
    sender_admin_id: string | null
  }[] = []
  if (isPgConfigured()) {
    try {
      const transcriptLimit =
        partnerAiRouteIntent === 'policy_or_order_support'
          ? 8
          : partnerAiRouteIntent === 'new_product_search' ||
              partnerAiRouteIntent === 'similar_alternatives'
            ? 10
            : 12
      const rows = await fetchCustomerCareTranscriptLinesFromPg(conversationId, transcriptLimit)
      if (rows?.length) chronological = rows
    } catch (e) {
      console.warn('[partner-ai-llm] transcript (early) PG failed', e)
    }
  }
  const stableHumanShopPriorityRules = buildStableHumanShopPriorityRules(isFashionPartner)
  const volatileHumanShopFacts = buildVolatileHumanShopFacts(chronological)
  const humanShopFactsBlock = `${stableHumanShopPriorityRules}${volatileHumanShopFacts}`

  if (
    routeAllowsProductContext &&
    explicitSkuRows.length === 0 &&
    inboundTextLooksLikeConsultThisPhotoItem(latestCustomerMessage) &&
    isPgConfigured()
  ) {
    const vis = lockedVisionTopFromRaw(triggerRawPayload) ?? findLatestLockedVisionTop(chronological)
    if (vis?.inventoryId) {
      try {
        const row = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, vis.inventoryId)
        if (row) {
          explicitSkuRows = [row]
          lastConsultedRow = row
          if (!partnerAiRouteIntent) partnerAiRouteIntent = 'explicit_sku_consult'
        }
      } catch (e) {
        console.warn('[partner-ai-llm] vision top photo-item lock', e)
      }
    }
  }

  /** Tin hỏi tiếp («có màu gì») vẫn neo SP dù payload còn `vision_selected_inventory_id` từ lượt trước. */
  const followUpStyleMessage = inboundTextLooksLikeFollowUpConsultHeuristic(latestCustomerMessage)
  const colorAlternativesVersusLastConsulted =
    customerMessageWantsColorAlternativesForLastConsulted(latestCustomerMessage)
  if (colorAlternativesVersusLastConsulted && partnerAiRouteIntent === 'similar_alternatives') {
    partnerAiRouteIntent = 'follow_up_current_product'
  }

  /** **Nhánh A** — «Mẫu khác / loại khác / tương tự / gần giống» — lấy kho bằng embedding ảnh SP neo so với toàn kho, không khóa một dòng kho (đối lập Nhánh B). */
  const similarCatalogVersusLastConsulted =
    !colorAlternativesVersusLastConsulted &&
    partnerAiRouteIntent === 'similar_alternatives'
  const lastShopTurnForSimilar = lastShopOutboundBeforeLatestCustomerChunk(
    chronological as PartnerAiTranscriptMsg[]
  )
  const shopLastSentProductAdvice = outboundMessageSuggestsProductAdvice(lastShopTurnForSimilar)
  const recentShopAdviceAnchorRow =
    similarCatalogVersusLastConsulted && shopLastSentProductAdvice
      ? await resolveInventoryRowFromRecentShopProductAdvice(partnerId, lastShopTurnForSimilar)
      : null
  /** [Nhánh B] Tin kèm page_context (link/embed/thẻ) + đã resolve được dòng kho — khóa tư vấn một SP, không lẫn nhánh tìm rộng. */
  let inboundAnchoredProductConsultBranch =
    partnerAiRouteIntent !== 'policy_or_order_support' &&
    !similarCatalogVersusLastConsulted &&
    explicitSkuRows.length > 0 &&
    Boolean(rawPayloadHasInboundProductPageContext(triggerRawPayload))
  const widgetIntent = parsePartnerAiWidgetIntentFromPayload(triggerRawPayload)
  let contextReplyAnchorRow: Database['public']['Tables']['messaging_partner_inventory']['Row'] | null = null
  if (
    routeAllowsProductContext &&
    !similarCatalogVersusLastConsulted &&
    explicitSkuRows.length > 0
  ) {
    /** Khách nêu rõ mã SP mới trong tin này (vd. «Mã SP: Cx0532») — neo theo đúng mã mới, không kéo page_context cũ. */
    contextReplyAnchorRow = explicitSkuRows[0]
  } else if (
    routeAllowsProductContext &&
    effectiveLocaleOpts?.channel === 'widget' &&
    widgetIntent === 'context_reply' &&
    isPgConfigured()
  ) {
    for (let i = chronological.length - 1; i >= 0; i--) {
      const raw = chronological[i]?.raw_payload ?? null
      const invId = pageContextInventoryIdFromRaw(raw)
      if (invId) {
        const row = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, invId)
        if (row) {
          contextReplyAnchorRow = row
          break
        }
      }
      const sku = pageContextSkuFromRaw(raw)
      if (sku) {
        const row = await fetchPartnerInventoryRowByComparableSkuFromPg(partnerId, sku)
        if (row) {
          contextReplyAnchorRow = row
          break
        }
      }
      // Nếu tin shop mới hơn đã tư vấn 1 thẻ SP duy nhất (vd. khách chuyển mã bằng chữ), ưu tiên thẻ mới đó thay vì page_context cũ hơn.
      if (
        chronological[i]?.direction === 'outbound' &&
        raw &&
        typeof raw === 'object' &&
        !Array.isArray(raw)
      ) {
        const cards = (raw as { ai_product_cards?: unknown }).ai_product_cards
        if (Array.isArray(cards) && cards.length === 1 && cards[0] && typeof cards[0] === 'object') {
          const card = cards[0] as { inventory_id?: unknown; sku?: unknown }
          const cardInvId = typeof card.inventory_id === 'string' ? card.inventory_id.trim() : ''
          if (cardInvId) {
            const row = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, cardInvId)
            if (row) {
              contextReplyAnchorRow = row
              break
            }
          }
          const cardSku = typeof card.sku === 'string' ? card.sku.trim() : ''
          if (cardSku) {
            const row = await fetchPartnerInventoryRowByComparableSkuFromPg(partnerId, cardSku)
            if (row) {
              contextReplyAnchorRow = row
              break
            }
          }
        }
      }
    }
  }
  const contextReplySingleRow = contextReplyAnchorRow ?? lastConsultedRow
  const forceSingleRowContextFromWidgetIntent =
    effectiveLocaleOpts?.channel === 'widget' &&
    widgetIntent === 'context_reply' &&
    partnerAiRouteIntent !== 'policy_or_order_support' &&
    Boolean(contextReplySingleRow) &&
    !similarCatalogVersusLastConsulted
  if (forceSingleRowContextFromWidgetIntent && contextReplySingleRow) {
    lastConsultedRow = contextReplySingleRow
  }

  /** Bấm **Tư vấn** trên thẻ: phiên làm việc chỉ một SKU — không đưa lịch sử thread vào model (tránh kéo chủ đề cũ như túi/váy lẫn nhau). */
  const opensGeneralShopCatalog =
    partnerAiRouteIntent === 'new_product_search'
  const latestCardConsultAnchorInvId = latestProductCardConsultAnchorInventoryId(
    chronological as PartnerAiTranscriptMsg[],
    lastConsultedRow
  )
  const cardConsultIsolatedThread =
    !partnerAiIntentYieldsCardConsultIsolation(partnerAiRouteIntent) &&
    (partnerAiRouteIntent === 'card_consult_isolated' ||
    (!opensGeneralShopCatalog &&
    !similarCatalogVersusLastConsulted &&
    Boolean(
      (inboundAnchoredProductConsultBranch && isConsultCardPick) ||
        (latestCardConsultAnchorInvId &&
          lastConsultedRow &&
          latestCardConsultAnchorInvId === lastConsultedRow.id)
    )))

  /**
   * Neo «mẫu khác»: SP kèm tin này; tin shop vừa có thẻ/mã; hoặc **dòng kho đang tư vấn** (sau chỉnh widget `context_reply`).
   * Tránh clarify khi vừa tư vấn đúng SKU chỉ vì heuristic không bắt được thẻ trên tin cuối.
   */
  const similarIntentHasUsableThreadAnchor =
    explicitSkuRows.length > 0 || Boolean(recentShopAdviceAnchorRow) || Boolean(lastConsultedRow)

  const useLastConsultedContext =
    !opensGeneralShopCatalog &&
    Boolean(lastConsultedRow) &&
    partnerAiRouteIntent !== 'policy_or_order_support' &&
    (partnerAiRouteIntent === 'follow_up_current_product' ||
      partnerAiRouteIntent === 'purchase_or_order' ||
      shouldAugmentInventorySearchWithLastConsulted(latestCustomerMessage, {
        visionInventorySelected: Boolean(selectedInventoryId) && !followUpStyleMessage,
      }))

  /**
   * Hỏi tiếp SP vừa tư vấn: **không** gọi vector/ANN trên cả kho — chỉ đưa đúng một dòng kho + câu hỏi cho model phân tích.
   * (Không áp khi khách chọn SP từ ảnh vision — nhánh đó vẫn tìm kho rộng.)
   */
  /** Một dòng kho + không vector: trừ khi khách đang chọn SP từ ảnh (vision) trong **tin này** và không phải hỏi tiếp; trừ khi hỏi **mẫu tương tự** (cần vector ảnh + cả kho). */
  const followUpSingleProductNoVector =
    explicitSkuRows.length === 0 &&
    (useLastConsultedContext || (forceSingleRowContextFromWidgetIntent && Boolean(contextReplySingleRow))) &&
    (!selectedInventoryId || followUpStyleMessage) &&
    !similarCatalogVersusLastConsulted

  const heuristicClarifyShoppingIntent = partnerAiInboundNeedsShoppingIntentClarify({
    message: latestCustomerMessage,
    hasExplicitSku: explicitSkuRows.length > 0,
    hasVisionInventorySelection: Boolean(selectedInventoryId),
    similarCatalogVersusLastConsulted,
    followUpSingleProductNoVector,
  })
  /** «Mẫu khác / tương tự» nhưng không có SP trên tin này và shop chưa vừa gửi thẻ/Mã — không tìm kho bừa. */
  const forceClarifySimilarWithoutAnchor =
    similarCatalogVersusLastConsulted && !selectedInventoryId && !similarIntentHasUsableThreadAnchor
  /** Ảnh đã đọc được mã / khóa mẫu — classifier «làm rõ» không được bắt khách gửi lại mã. */
  const photoItemLocked = visionAutoLockedFromRaw(triggerRawPayload)
  if (
    routeAllowsProductContext &&
    photoItemLocked &&
    partnerAiRouteIntent === 'clarify'
  ) {
    partnerAiRouteIntent = 'explicit_sku_consult'
  }
  const useClarifyShoppingBranch =
    !photoItemLocked &&
    (partnerAiRouteIntent === 'clarify' ||
      forceClarifySimilarWithoutAnchor ||
      partnerAiShouldUseClarifyBranchFromWidgetPayload(
        effectiveLocaleOpts?.channel,
        triggerRawPayload,
        heuristicClarifyShoppingIntent
      ))
  const staffHasCustomerPhone =
    isFashionPartner &&
    (orderRequestContext(triggerRawPayload, chronological)?.emailed === true ||
      phoneLeadReachedStaff([triggerRawPayload, ...chronological.map((m) => m.raw_payload)]))
  /** Chưa rõ mẫu nào hoặc khách tạm dừng: vẫn cần đúng chính sách, giá giảm và giờ làm việc của shop. */
  const shopPolicyWithoutProduct = () =>
    isFashionPartner
      ? resolveShopPolicyContext({
          text: latestCustomerMessage,
          guidance: settings.product_consultation_context,
          lookupUrl: settings.shipping_lookup_url,
          row: null,
          deposit: null,
          recentShopBodies: chronological.filter((m) => m.direction === 'outbound').map((m) => m.body),
          buying: false,
          hasOrder: Boolean(findLatestBoundOrderSnapshot(chronological.slice(-16))),
          staffTold: staffHasCustomerPhone,
        })
      : Promise.resolve(null)
  if (useClarifyShoppingBranch) {
    const shopPolicy = await shopPolicyWithoutProduct()
    const washCare: WashCareContext | null =
      isFashionPartner && inboundTextAsksWashCare(latestCustomerMessage) ? buildWashCareContext([], latestCustomerMessage) : null
    const transcriptBlock = formatPartnerAiTranscriptLines(chronological)
    const clarifyUser = buildPartnerAiClarifyShoppingIntentUser(
      effectiveLocaleOpts,
      transcriptBlock,
      latestCustomerMessage,
      {
        similarAlternativesWithoutPriorConsult: forceClarifySimilarWithoutAnchor,
      }
    )
    return {
      system: `${buildPartnerAiClarifyShoppingIntentSystem(settings, effectiveLocaleOpts)}
${humanShopFactsBlock}`,
      user: `${guestProfileBlockForAi ? `${clarifyUser}\n\n${guestProfileBlockForAi}\n` : clarifyUser}${
        isFashionPartner ? footLengthWithoutProductPrompt(latestCustomerMessage) : ''
      }${washCarePromptNote(washCare)}${
        isFashionPartner ? threadProductPromptNote(triggerRawPayload) + photoKindPromptNote(triggerRawPayload) : ''
      }${shopPolicy?.promptNote ?? ''}`,
      materialDetailFollowup: null,
      materialDetailImageRequest: null,
      realUseFollowup: null,
      useLastConsultedContext: false,
      lastConsultedRow: null,
      similarCatalogVersusLastConsulted: false,
      clarifyShoppingIntent: true,
      forceSingleRowContextReply: false,
      inboundAnchoredProductConsultBranch: false,
      inboundAnchoredConsultRow: null,
      inboundPageSkuMissImageSimilarFallback: false,
      similarAlternativesTemplateInventoryRows: null,
      newProductSearchTemplateInventoryRows: null,
      partnerAiRouteIntent,
      partnerAiSalesStage: payloadRouteDecision?.salesStage ?? null,
      partnerAiCtaStrategy: payloadRouteDecision?.ctaStrategy ?? null,
      specificAnglePhotoRequest: false,
      specificAnglePhotoTemplateInventoryRows: null,
      isFashionPartner,
      isItPartner,
      itFeatureLinkRows: null,
      deterministicSizeRecommendation: null,
      knownCustomerFit: null,
      washCare,
      shopPolicy,
      fitProductSizes: null,
    }
  }

  const lastShopBeforeCustomer = lastShopOutboundBeforeLatestCustomerChunk(chronological)
  const agreesToBuy = inboundAgreesToBuyCta(latestCustomerMessage, lastShopBeforeCustomer?.body ?? '')
  if (agreesToBuy && partnerAiRouteIntent === 'pause_or_close') {
    partnerAiRouteIntent = 'purchase_or_order'
  }

  if (
    !agreesToBuy &&
    (partnerAiRouteIntent === 'pause_or_close' || partnerAiInboundLooksLikePauseConversation(latestCustomerMessage))
  ) {
    const shopPolicy = await shopPolicyWithoutProduct()
    const transcriptBlock = formatPartnerAiTranscriptLines(chronological)
    const pauseUser = buildPartnerAiPauseConversationUser(
      effectiveLocaleOpts,
      transcriptBlock,
      latestCustomerMessage
    )
    return {
      system: `${buildPartnerAiPauseConversationSystem(settings, effectiveLocaleOpts)}
${humanShopFactsBlock}`,
      user: `${guestProfileBlockForAi ? `${pauseUser}\n\n${guestProfileBlockForAi}\n` : pauseUser}${shopPolicy?.promptNote ?? ''}`,
      materialDetailFollowup: null,
      materialDetailImageRequest: null,
      realUseFollowup: null,
      useLastConsultedContext: false,
      lastConsultedRow: null,
      similarCatalogVersusLastConsulted: false,
      clarifyShoppingIntent: true,
      forceSingleRowContextReply: false,
      inboundAnchoredProductConsultBranch: false,
      inboundAnchoredConsultRow: null,
      inboundPageSkuMissImageSimilarFallback: false,
      similarAlternativesTemplateInventoryRows: null,
      newProductSearchTemplateInventoryRows: null,
      partnerAiRouteIntent: partnerAiRouteIntent ?? 'pause_or_close',
      partnerAiSalesStage: payloadRouteDecision?.salesStage ?? 'browsing',
      partnerAiCtaStrategy: payloadRouteDecision?.ctaStrategy ?? 'no_cta',
      specificAnglePhotoRequest: false,
      specificAnglePhotoTemplateInventoryRows: null,
      isFashionPartner,
      isItPartner,
      itFeatureLinkRows: null,
      deterministicSizeRecommendation: null,
      knownCustomerFit: null,
      shopPolicy,
      fitProductSizes: null,
    }
  }

  /** Khi bật nhánh similar catalog bằng vector neo, lưu `inventory_id` mẫu gốc để tách thẻ «mẫu khác». */
  let similarCatalogAnchorRowId: string | null = null

  let invForContext: Database['public']['Tables']['messaging_partner_inventory']['Row'][] = []
  let selectedRowBlock = ''
  let selectedRowForEnrich: Database['public']['Tables']['messaging_partner_inventory']['Row'] | null = null

  /** Có payload trang SP + ảnh nhưng không neo được dòng kho — ưu tiên nhánh tìm tương tự theo ảnh, không khóa 1 dòng «last consulted». */
  const extImgWhenPageContextSkuMiss =
    pageContextPrimaryImageUrlFromRaw(triggerRawPayload) ?? guestMediaImageUrlFromRaw(triggerRawPayload)
  const pageContextWantsImageSimilarWhenSkuMiss =
    explicitSkuRows.length === 0 &&
    !similarCatalogVersusLastConsulted &&
    rawPayloadHasInboundProductPageContext(triggerRawPayload) &&
    Boolean(extImgWhenPageContextSkuMiss?.trim())

  if (!routeAllowsProductContext) {
    invForContext = []
  } else if (
    followUpSingleProductNoVector &&
    lastConsultedRow &&
    !pageContextWantsImageSimilarWhenSkuMiss
  ) {
    let row = lastConsultedRow
    if (isPgConfigured()) {
      try {
        const fresh = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, lastConsultedRow.id)
        if (fresh) row = fresh
      } catch (e) {
        console.warn('[partner-ai-llm] refresh lastConsulted row for follow-up', e)
      }
    }
    lastConsultedRow = row
    invForContext = [row]
  } else {
    let inv: Database['public']['Tables']['messaging_partner_inventory']['Row'][] = []
    /**
     * «Mẫu khác / tương tự»: neo theo **thẻ SP tin này** (bấm Tư vấn + nhắn) nếu có — không chỉ chờ `lastConsultedRow` từ DB.
     */
    if (similarCatalogVersusLastConsulted && !selectedInventoryId) {
      /** SP neo: `page_context` / thẻ tin này → không thì **vector ảnh của dòng kho vừa tư vấn** (`lastConsultedRow`). */
      const anchorForSimilar = explicitSkuRows[0] ?? recentShopAdviceAnchorRow ?? lastConsultedRow ?? null
      if (anchorForSimilar) {
        try {
          let anchorFresh = anchorForSimilar
          if (isPgConfigured()) {
            try {
              const got = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, anchorForSimilar.id)
              if (got) anchorFresh = got
            } catch (e) {
              console.warn('[partner-ai-llm] refresh anchor row for similar catalog', e)
            }
          }
          const rawSimilar = await fetchInventoryRowsSimilarToAnchorProductImage(partnerId, anchorFresh, {
            limit: PARTNER_AI_PRODUCT_CARDS_MAX,
          })
          const aid = anchorFresh.id
          similarCatalogAnchorRowId = aid
          const sameCategorySimilar = filterInventoryRowsBySharedCoarseCategory(
            anchorFresh,
            rawSimilar.filter((r) => r.id !== aid)
          )
          const dedupedSimilar = dedupeSimilarAlternativeRows(
            anchorFresh,
            sameCategorySimilar,
            PARTNER_AI_PRODUCT_CARDS_MAX
          )
          inv = [anchorFresh, ...dedupedSimilar].slice(0, PARTNER_AI_PRODUCT_CARDS_MAX + 1)
        } catch (e) {
          console.warn('[partner-ai-llm] similar catalog by anchor image', e)
        }
      }
    }
    if (inv.length === 0 && explicitSkuRows.length > 0 && !similarCatalogVersusLastConsulted) {
      inv = explicitSkuRows.slice(0, PARTNER_AI_INVENTORY_CONTEXT_LIMIT)
    }
    if (inv.length === 0 && explicitSkuRows.length > 0 && similarCatalogVersusLastConsulted) {
      /* Vector ảnh trống / lỗi: vẫn neo ít nhất đúng mặt hàng trên thẻ. */
      inv = explicitSkuRows.slice(0, PARTNER_AI_INVENTORY_CONTEXT_LIMIT)
    }
    if (inv.length === 0) {
      const extImg =
        pageContextPrimaryImageUrlFromRaw(triggerRawPayload) ?? guestMediaImageUrlFromRaw(triggerRawPayload)
      if (
        extImg &&
        !similarCatalogVersusLastConsulted &&
        explicitSkuRows.length === 0 &&
        rawPayloadHasInboundProductPageContext(triggerRawPayload)
      ) {
        try {
          const byImg = await fetchInventoryRowsSimilarToExternalImageUrl(partnerId, extImg, {
            limit: PARTNER_AI_INVENTORY_CONTEXT_LIMIT,
          })
          if (byImg.length > 0) {
            inboundPageSkuMissImageSimilarFallback = true
            const top = byImg[0]
            const rawRest = byImg.slice(1)
            const filtered = filterInventoryRowsBySharedCoarseCategory(top, rawRest)
            const merged =
              filtered.length > 0
                ? [top, ...filtered.filter((r) => r.id !== top.id)]
                : byImg
            inv = merged.slice(0, PARTNER_AI_INVENTORY_CONTEXT_LIMIT)
          }
        } catch (e) {
          console.warn('[partner-ai-llm] page context sku miss → image similar fallback', e)
        }
      }
      if (inv.length === 0) {
        const searchAnchorRow =
          explicitSkuRows[0] ?? (shopLastSentProductAdvice ? lastConsultedRow : null) ?? null
        const inventorySearchMessage =
          searchAnchorRow &&
          (useLastConsultedContext || similarCatalogVersusLastConsulted || explicitSkuRows.length > 0)
            ? buildInventorySearchQueryWithLastConsulted(searchAnchorRow, latestCustomerMessage)
            : latestCustomerMessage
        inv = await fetchInventoryRowsForPartnerAi(partnerId, inventorySearchMessage, {
          budgetSourceMessage: latestCustomerMessage,
          preferredGender: guestProfileGenderForInventorySearch,
        })
      }
    }
    invForContext = inv
    if (selectedInventoryId && isPgConfigured() && explicitSkuRows.length === 0) {
      try {
        const sel = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, selectedInventoryId)
        if (sel) {
          selectedRowForEnrich = sel
          invForContext = [sel, ...inv.filter((r) => r.id !== sel.id)]
        }
      } catch (e) {
        console.warn('[partner-ai-llm] selected inventory PG failed', e)
      }
    }
    if (
      useLastConsultedContext &&
      lastConsultedRow &&
      explicitSkuRows.length === 0 &&
      !inboundPageSkuMissImageSimilarFallback
    ) {
      const lid = lastConsultedRow.id
      if (!invForContext.some((r) => r.id === lid)) {
        invForContext = [lastConsultedRow, ...invForContext.filter((r) => r.id !== lid)].slice(
          0,
          PARTNER_AI_INVENTORY_CONTEXT_LIMIT
        )
      }
    }
  }

  if (forceSingleRowContextFromWidgetIntent && invForContext.length > 1) {
    const forcedRow = contextReplySingleRow ?? invForContext[0] ?? null
    if (forcedRow) {
      invForContext = [forcedRow]
      selectedRowForEnrich = forcedRow
      if (explicitSkuRows.length > 0) explicitSkuRows = [forcedRow]
    }
  }

  if (cardConsultIsolatedThread) {
    const isolationRow = isConsultCardPick ? explicitSkuRows[0] ?? null : lastConsultedRow
    if (isolationRow) {
      let row = isolationRow
      if (isPgConfigured()) {
        try {
          const fresh = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, isolationRow.id)
          if (fresh) row = fresh
        } catch (e) {
          console.warn('[partner-ai-llm] pre-enrich refresh row for card consult isolation', e)
        }
      }
      lastConsultedRow = row
      invForContext = [row]
      explicitSkuRows = [row]
      selectedRowForEnrich = null
    }
  }

  const materialEnriched = await enrichInventoryRowsWithMaterialIfNeeded(partnerId, latestCustomerMessage, {
    explicitSkuRows,
    invForContext,
    selectedRow: selectedRowForEnrich,
  })
  explicitSkuRows = materialEnriched.explicitSkuRows
  invForContext = materialEnriched.invForContext
  selectedRowForEnrich = materialEnriched.selectedRow

  if (forceSingleRowContextFromWidgetIntent && invForContext.length > 1) {
    const forcedRow = contextReplySingleRow ?? selectedRowForEnrich ?? invForContext[0] ?? null
    if (forcedRow) {
      invForContext = [forcedRow]
      selectedRowForEnrich = forcedRow
      if (explicitSkuRows.length > 0) explicitSkuRows = [forcedRow]
    }
  }

  let materialDetailFollowup: PartnerMaterialDetailFollowup | null = null
  let materialDetailImageRequest: PartnerMaterialDetailImageRequest | null = null
  let realUseFollowup: PartnerRealUseImageFollowup | null = null
  let realUsePhotoLimitExceeded = false
  const specificAnglePhotoRequest = customerMessageAsksSpecificPhotoAngleDetail(latestCustomerMessage)

  if (!specificAnglePhotoRequest && customerMessageAsksAboutRealUsePhoto(latestCustomerMessage)) {
    const realEnriched = await enrichInventoryRealUseImageIfNeeded(partnerId, conversationId, latestCustomerMessage, {
      explicitSkuRows,
      invForContext,
      selectedRow: selectedRowForEnrich,
      lastConsultedRow: useLastConsultedContext ? lastConsultedRow : null,
    })
    explicitSkuRows = realEnriched.explicitSkuRows
    invForContext = realEnriched.invForContext
    selectedRowForEnrich = realEnriched.selectedRow
    realUseFollowup = realEnriched.realUseFollowup
    realUsePhotoLimitExceeded = realEnriched.realUsePhotoLimitExceeded
  } else if (!specificAnglePhotoRequest) {
    const collageEnriched = await enrichInventoryMaterialDetailCollageIfNeeded(partnerId, latestCustomerMessage, {
      explicitSkuRows,
      invForContext,
      selectedRow: selectedRowForEnrich,
      lastConsultedRow: useLastConsultedContext ? lastConsultedRow : null,
    })
    explicitSkuRows = collageEnriched.explicitSkuRows
    invForContext = collageEnriched.invForContext
    selectedRowForEnrich = collageEnriched.selectedRow
    materialDetailFollowup = collageEnriched.materialDetailFollowup
    materialDetailImageRequest = collageEnriched.materialDetailImageRequest
  }

  /** Nhánh B: sau enrich vẫn chỉ một dòng kho neo — tránh LLM thấy nhiều dòng từ merge. */
  let inboundAnchoredConsultRow: Database['public']['Tables']['messaging_partner_inventory']['Row'] | null = null
  if (inboundAnchoredProductConsultBranch && explicitSkuRows.length > 0) {
    inboundAnchoredConsultRow = explicitSkuRows[0]
    if (isPgConfigured()) {
      try {
        const fresh = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, inboundAnchoredConsultRow.id)
        if (fresh) inboundAnchoredConsultRow = fresh
      } catch (e) {
        console.warn('[partner-ai-llm] refresh inbound anchored consult row', e)
      }
    }
    invForContext = [inboundAnchoredConsultRow]
    explicitSkuRows = [inboundAnchoredConsultRow]
    /** Chỉ một nguồn dòng kho trong prompt — không thêm khối «chọn từ ảnh» / trùng lặp. */
    selectedRowForEnrich = null
  }

  if (cardConsultIsolatedThread) {
    const isolationRow = isConsultCardPick
      ? explicitSkuRows[0] || inboundAnchoredConsultRow || null
      : inboundAnchoredConsultRow || lastConsultedRow
    if (isolationRow) {
      let row = isolationRow
      if (isPgConfigured()) {
        try {
          const fresh = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, isolationRow.id)
          if (fresh) row = fresh
        } catch (e) {
          console.warn('[partner-ai-llm] refresh row for card consult isolation', e)
        }
      }
      lastConsultedRow = row
      invForContext = [row]
      explicitSkuRows = [row]
      selectedRowForEnrich = null
      inboundAnchoredConsultRow = row
      inboundAnchoredProductConsultBranch = true
    }
  }

  const specificAnglePhotoTemplateInventoryRows = specificAnglePhotoRequest
    ? dedupeRowsById(
        [
          inboundAnchoredConsultRow,
          selectedRowForEnrich,
          useLastConsultedContext ? lastConsultedRow : null,
          ...(explicitSkuRows.length > 0 ? explicitSkuRows : invForContext),
        ].filter(
          (r): r is Database['public']['Tables']['messaging_partner_inventory']['Row'] => Boolean(r)
        )
      ).slice(0, 1)
    : []

  /** Gợi ý mẫu khác theo vector kho (không gọi LLM) — bỏ dòng neo, chỉ dòng build được thẻ. */
  let similarAlternativesTemplateInventoryRows: InvRow[] | null = null
  let newProductSearchTemplateInventoryRows: InvRow[] | null = null
  const listTidyBy = { text: latestCustomerMessage, size: statedLetterSize(latestCustomerMessage) }
  /** Neo mẫu gốc: vector ảnh (ưu tiên) hoặc SP khách chọn / vừa tư vấn khi vector không gán id. */
  const anchorIdForSimilarTemplate =
    similarCatalogAnchorRowId ??
    (similarCatalogVersusLastConsulted
      ? selectedRowForEnrich?.id ?? explicitSkuRows[0]?.id ?? lastConsultedRow?.id ?? null
      : null)
  if (
    similarCatalogVersusLastConsulted &&
    anchorIdForSimilarTemplate &&
    !inboundAnchoredProductConsultBranch &&
    !inboundPageSkuMissImageSimilarFallback &&
    !materialDetailFollowup &&
    !realUseFollowup
  ) {
    const altRows: InvRow[] = []
    for (const r of isFashionPartner ? tidyFashionList(invForContext, listTidyBy) : invForContext) {
      if (r.id === anchorIdForSimilarTemplate) continue
      if (partnerAiProductCardFromInventoryRow(r)) {
        altRows.push(r)
        if (altRows.length >= PARTNER_AI_PRODUCT_CARDS_MAX) break
      }
    }
    similarAlternativesTemplateInventoryRows = altRows.length > 0 ? altRows : null
  }

  if (
    partnerAiRouteIntent === 'new_product_search' &&
    !inboundAnchoredProductConsultBranch &&
    !inboundPageSkuMissImageSimilarFallback &&
    !materialDetailFollowup &&
    !realUseFollowup &&
    !similarCatalogVersusLastConsulted &&
    invForContext.length > 0
  ) {
    const rows: InvRow[] = []
    for (const row of isFashionPartner ? tidyFashionList(invForContext, listTidyBy) : invForContext) {
      if (partnerAiProductCardFromInventoryRow(row)) {
        rows.push(row)
        if (rows.length >= PARTNER_AI_PRODUCT_CARDS_MAX) break
      }
    }
    newProductSearchTemplateInventoryRows = rows.length > 0 ? rows : null
  }

  const itFeatureLinkRows = isItPartner
    ? pickItFeatureLinkSourceRows({
        intent: partnerAiRouteIntent,
        anchored: inboundAnchoredConsultRow,
        explicitSku: explicitSkuRows[0] ?? null,
        lastConsulted: lastConsultedRow,
        useLastConsulted: useLastConsultedContext,
        searchRows:
          partnerAiRouteIntent === 'new_product_search'
            ? newProductSearchTemplateInventoryRows?.length
              ? newProductSearchTemplateInventoryRows
              : invForContext
            : null,
        similarRows: similarAlternativesTemplateInventoryRows,
      })
    : null

  if (selectedRowForEnrich) {
    selectedRowBlock = `\n\nMặt hàng khách đã CHỌN từ danh sách ảnh gợi ý (ưu tiên cao nhất, chỉ tư vấn theo hàng này nếu không có yêu cầu đổi mẫu):\n${formatInventoryLines([selectedRowForEnrich], invFmtOpts)}

Bắt buộc (khi khách chưa đổi sang mẫu khác): trả lời bằng cách **nêu ưu điểm / giá trị cho khách** — tự tin hơn, chỉn chu, tôn dáng, gọn gàng, phù hợp dịp mặc, dễ phối đồ… — diễn giải từ đúng các trường trong dòng kho (tên, mô tả, ghi chú tư vấn, chất liệu/kiểu nếu có); không chỉ đọc máy mã/giá. Không bịa công dụng y tế hay hứa hiệu quả tuyệt đối.`
  }

  const effectiveFollowUpSingleProductNoVector =
    followUpSingleProductNoVector && !inboundPageSkuMissImageSimilarFallback

  const transcript = cardConsultIsolatedThread
    ? formatPartnerAiCardConsultIsolatedTranscript()
    : effectiveFollowUpSingleProductNoVector ||
        inboundAnchoredProductConsultBranch ||
        inboundPageSkuMissImageSimilarFallback
      ? formatPartnerAiMinimalTranscriptForFollowUpContext(chronological)
      : formatPartnerAiTranscriptLines(chronological)

  const alwaysIncludedShopAiContextBlock = buildAlwaysIncludedShopAiContextBlock(settings)
  const tone = 'Lịch sự, ngắn gọn, rõ ràng.'
  const defaultSalesConversion = partnerAiRouteIntent
    ? defaultSalesConversionForIntent(partnerAiRouteIntent)
    : { salesStage: 'browsing' as const, ctaStrategy: 'soft_explore' as const }
  const partnerAiSalesStage: PartnerAiSalesStage =
    payloadRouteDecision?.intent === partnerAiRouteIntent
      ? payloadRouteDecision.salesStage
      : defaultSalesConversion.salesStage
  const partnerAiCtaStrategy: PartnerAiCtaStrategy =
    payloadRouteDecision?.intent === partnerAiRouteIntent
      ? payloadRouteDecision.ctaStrategy
      : defaultSalesConversion.ctaStrategy
  const salesShopBlock = ''

  const inChatBuyNowCtaBlock =
    normalizeGuestPurchaseFlow(settings.guest_purchase_flow) === 'in_chat'
      ? `
- **Đặt hàng trên chat (thẻ SP có nút «Mua ngay»):** Khi đã nêu chính sách cọc / quy trình mua **và** JSON có **thẻ sản phẩm** (trường \`products\` không rỗng) — **không** kết tin bằng câu hỏi kiểu «muốn lấy màu nào và size nào để shop báo giá cọc cụ thể», «cho em biết màu size để báo cọc» — vì màu, size và số cọc được **chọn/ xem trong form** sau khi bấm Mua ngay. Hãy kết bằng **một câu ngắn, dễ hiểu**: khách **bấm «Mua ngay»** trên thẻ rồi **điền thông tin nhận hàng và hoàn tất đơn** (có thể diễn đạt gọn: «bấm Mua ngay và hoàn thành đơn hàng»). Chỉ hỏi màu/size trực tiếp trong **message** khi **không** gửi thẻ, hoặc khi khách hỏi tư vấn chưa định đặt.`
      : ''
  const webCheckoutLines = webCheckoutRouterLines(settings)
  const salesConversionRouterBlock = `
[Sales conversion router — bắt buộc áp dụng]
- ${webCheckoutLines?.goal ?? 'Mục tiêu là giúp khách đi tới bước **bấm Mua ngay trên thẻ để tạo đơn ngay trong chat** khi phù hợp, nhưng vẫn trả lời đúng câu hỏi trước.'}
- \`soft_explore\`: trả lời ngắn + mời khách xem thẻ sản phẩm; không ép chốt.
- \`fit_question\`: trả lời lợi ích + hỏi tối đa **1 câu** để chốt size/dáng/nhu cầu; nếu đã có thẻ và thông tin đủ, có thể nhắc nhẹ bấm Mua ngay.
- \`reassure_then_cta\`: xử lý lăn tăn (giá/size/cọc/không vừa) bằng dữ liệu thật/chính sách rồi mời thao tác nhẹ; không hứa ngoài chính sách.
${
  webCheckoutLines?.buyNow ??
  '- `buy_now`: nếu JSON có `products` khác rỗng và shop đang dùng mua trong chat, kết tin phải có CTA rõ: **bấm “Mua ngay” trên thẻ để lên đơn/hoàn tất đơn trong chat**. Không thay CTA này bằng hỏi màu/size nếu form Mua ngay đã cho chọn.'
}
- \`no_cta\`: chỉ trả lời/hỏi rõ/chính sách, không thúc mua.
`
  const salesConversionStageBlock = `
[Sales conversion — giá trị lượt này]
- sales_stage: \`${partnerAiSalesStage}\`
- cta_strategy: \`${partnerAiCtaStrategy}\`
Áp dụng đúng hai giá trị này cho router phía trên.`

  /** Khối mặc định — luôn có; shop mở rộng qua `product_consultation_context`. */
  const khoContextInstructionForSystem =
    partnerAiRouteIntent === 'policy_or_order_support'
      ? `[Nhánh chính sách / hỗ trợ đơn — **ý định khách** thắng neo SKU trên trang]
Trả lời **thời gian giao, đổi trả, hủy/hoàn** từ **[Ngữ cảnh shop bắt buộc]** và FAQ nếu có trong prompt. **Cọc / % / COD phần còn lại** chỉ từ **[Ngữ cảnh shop bắt buộc]** — không từ cài đặt thanh toán hay code. Ô không ghi cọc thì nói chưa được shop ghi, không bịa %. **Cấm** gửi thẻ SP / carousel (\`products\` = []). Hỏi «có phải cọc không» / «bao lâu nhận hàng» = giải thích chính sách, **không** hỏi mã DH trừ khi khách đang **tra cứu một đơn** (đã có DH/SĐT). **Cấm** nêu mã đơn, size đã chốt hoặc hết size nếu mã đó không có trong tin khách hoặc kết quả tra cứu. **Cấm** nói đã ghi nhận đổi size.`
    : cardConsultIsolatedThread
    ? `[Tư vấn từ thẻ — **cô lập** khỏi lịch sử thread]
Phần user prompt **không** chứa lịch sử chat thật — chỉ hướng dẫn + **một dòng kho** + **tin mới nhất của khách**. **Cấm** bám chủ đề/đoạn chat cũ (vd. đã hỏi túi rồi váy…) dù khách lỡ nhắn nhảy sang loại hàng khác: **chỉ** tư vấn theo **đúng dòng kho** (đúng mã/SP từ thẻ). Nếu khách hỏi hàng **khác ngành / khác mã**, trả lời ngắn: đang hỗ trợ **đúng mẫu trong kho**; mời hỏi tiếp về **mẫu đó** hoặc **bấm Tư vấn** trên thẻ sản phẩm khác. Trong JSON: \`products\` tối đa **một** thẻ — đúng dòng kho, hoặc \`[]\` nếu chỉ trả lời chữ.`
    : inboundAnchoredProductConsultBranch
      ? `[Nhánh B — Tin từ **trang sản phẩm shop đang xem** + mã **Mã SP / SKU trên trang** (vd. A6009) và/hoặc \`inventory_id\` trong payload; khách có thể **gửi kèm ảnh** cùng mặt hàng đó.]
Câu kiểu «da gì / chất liệu gì / vải gì» = hỏi **đúng mã đó trong kho shop**, không phải hỏi chung cả cửa hàng. **Ảnh đính kèm** và **lịch sử hội thoại** chỉ là ngữ cảnh — **sự thật catalog** là **tên, mô tả, chất liệu/ghi chú trong một dòng kho** duy nhất dưới đây; **cấm** mô tả kiểu dáng hoặc chất liệu **mâu thuẫn** dòng kho (vd. kho ghi túi da bò mà nói «váy đuôi cá voan», «lông thú» là sai).
Phần «Danh sách kho» trong prompt user là **đúng một dòng** — **chính** mã/link đang hỏi; **không** nhét thêm dòng kho khác, **không** lặp cùng mặt hàng ở nhiều khối; **không** phải kết quả vector trên toàn kho. Trong JSON: \`products\` tối đa **một** thẻ — copy đúng từ dòng kho, hoặc \`[]\` nếu chỉ cần trả lời chữ.`
    : inboundPageSkuMissImageSimilarFallback
      ? `[Trang / mã khách đang xem **không** có dòng tương ứng trong kho. Phần «Danh sách kho» là **ứng viên gần giống theo ảnh** (vector trên kho — đã lọc thô cùng nhóm khi có). Nói thật với khách: chưa có đúng mã đó trong dữ liệu shop; đây là **mẫu tương tự để tham khảo**. Trong JSON: \`products\` có thể **nhiều** thẻ hợp lý từ danh sách — **không** khẳng định có đúng mã/link trên trang nếu không nằm trong dòng kho.`
    : similarCatalogVersusLastConsulted
      ? `[Nhánh A — Gợi ý **mẫu / loại / kiểu khác** hoặc **tương tự / gần giống** (cùng nhóm ý: «có mẫu khác không», «còn loại khác không», «xem thêm mẫu», «na ná», «design khác»…). **Nhánh riêng** — không áp quy tắc khóa **một dòng kho** của Nhánh B; không xử như chỉ hỏi thuộc tính một SP. Danh sách kho trong user prompt là ứng viên **cùng nhóm** với mẫu neo (vector ảnh + lọc thô); trong JSON \`products\` có thể **nhiều** thẻ — có bao nhiêu mẫu phù hợp thì đưa bấy nhiêu, tối đa **${PARTNER_AI_PRODUCT_CARDS_MAX}** thẻ — **không** carousel lệch ngành. Nếu khách nêu một điều kiện bắt buộc (ví dụ khóa số) mà không dòng nào có đúng điều đó, nói chưa thấy và để \`products\` rỗng. Không gọi mẫu khác là đúng điều kiện đó.`
    : effectiveFollowUpSingleProductNoVector
    ? `Trong prompt user, phần «Danh sách kho» chỉ có **đúng một dòng** — sản phẩm shop/AI **vừa tư vấn**; **không** phải kết quả tìm (vector/embedding) trên toàn kho. Nhiệm vụ của bạn: **đọc câu hỏi khách** và trả lời bằng cách **phân tích trực tiếp** các trường trên dòng đó (tên, mô tả, giá, màu, tồn, ghi chú…). Không xử lý như khách đang lần đầu tìm hàng hay cần gợi ý nhiều mẫu.`
      : explicitSkuRows.length > 0
        ? `Trong prompt user, phần «Danh sách kho» đã được **neo theo mã/SKU** (tin khách hoặc trang sản phẩm đang xem); **không** phải kết quả tìm rộng (vector) trên toàn kho. Chỉ tư vấn theo các dòng khớp mã; không lẫn sang mẫu khác, không gợi ý carousel nhiều thẻ thay thế trừ khi khách chủ động muốn xem thêm hoặc so sánh.`
        : `Danh sách kho trong prompt user đã được hệ thống lấy bằng **khớp từ khóa + vector** theo đúng tin khách (kể cả nam/nữ); dùng để tư vấn.`

  const cardConsultIsolationSystemAddendum = cardConsultIsolatedThread
    ? `
[Luật cô lập từ thẻ — **ghi đè** quy tắc «đổi chủ đề» chung khi mâu thuẫn]
Đang trong phiên **Tư vấn từ thẻ**: **không** ưu tiên đổi sang ngành/loại hàng theo tin mới nhất nếu đó **lệch** với **một dòng kho** duy nhất đã cho — xử như khách đang **cùng phiên tư vấn mẫu đó**; nhắc khéo và giữ đúng dữ liệu kho.
`
    : ''

  const salesDefaultBlock = `
Hướng tư vấn tăng khả năng mua (mềm, không ép, không spam):
- Khi tư vấn dựa trên **thông tin sản phẩm có trong kho** (tên, mô tả, ghi chú tư vấn, mã, giá, tồn…): đừng chỉ liệt kê thông số — hãy diễn giải thành **ưu điểm và lợi ích cho khách**: mặc lên tự tin hơn, chỉn chu, tôn dáng, gọn gàng, phù hợp dịp (tiệc, đi làm, hằng ngày…), dễ phối đồ hoặc thoải mái khi sử dụng — luôn bám sát dữ liệu thật trong kho; không phóng đại, không khẳng định y học, giảm cân, trị bệnh hay hiệu quả tuyệt đối.
- **Khách quan tâm / bấm tư vấn / hỏi một mẫu cụ thể:** luôn **báo giá ngay trong message** nếu dòng kho có giá (không chỉ dựa vào giá trên thẻ); nếu chưa thấy giá trong dữ liệu thì nói thật là chưa thấy giá lưu trong kho. Sau khi báo giá, hỏi đúng **một câu tư vấn fit** theo nhóm hàng: (1) quần áo/váy/đầm/set/áo/quần/blazer... → hỏi **chiều cao và cân nặng (kg)** để tư vấn size/dáng; (2) giày/dép/sandal/boot/guốc/sneaker... → hỏi khách **thường đi size bao nhiêu** để tư vấn tiếp; (3) túi/ba lô/vali/ví/phụ kiện đeo vai-xách tay... → hỏi **mục đích dùng hoặc kích thước cần đựng** (ví dụ đi làm/du lịch mấy ngày, có cần để laptop bao nhiêu inch). **Tuyệt đối không hỏi size giày khi sản phẩm đang tư vấn là túi/ba lô/vali/ví/phụ kiện**. Nếu khách đã cung cấp thông tin fit liên quan trong lịch sử gần, dùng dữ liệu đó để tư vấn thay vì hỏi lại.
- Khi đã nêu đủ thông tin sản phẩm từ kho, có thể gợi ý nhẹ bước tiếp (size/màu, hoặc chiều cao–cân nặng nếu cần) — **không** ra lệnh, **không** hối chốt. Ưu tiên để khách **tự suy nghĩ**; mời thao tác trên giao diện (đặt hàng, xem thẻ) chỉ khi tự nhiên phù hợp ngữ cảnh.
- **Không** lặp lại cùng kiểu câu hỏi chốt màu/size kiểu "chị chọn hồng hay đen ạ?", "đã chọn được màu chưa?" ở **nhiều tin liên tiếp** — dễ gây cảm giác ép mua. Nếu đã gợi ý một lần, các tin sau **tập trung trả lời đúng câu hỏi** của khách; chỉ nhắc màu/size khi khách hỏi hoặc khi thật cần để tư vấn tiếp.
- Giảm do dự: có thể nhắc một dòng về đổi trả / giao hàng / thanh toán CHỈ khi đã có trong chính sách shop ở trên; không bịa thêm.
- **Dịch vụ kèm theo (gói quà, thiệp, nơ, giấy gói, giao đặc biệt…):** CHỈ nhắc khi **chính sách shop** hoặc tin **Shop** (nhân viên) đã ghi rõ; nếu không có trong dữ liệu → nói thật shop **chưa có / chỉ bán và giao hàng như đơn thường** — **cấm** tự bịa để làm khách hài lòng.
- **Cọc vs thanh toán khi nhận (trả toàn bộ lúc nhận / COD 100%):** Khớp **đúng chữ** trong **[Ngữ cảnh shop bắt buộc]**. Không lấy % từ cài đặt thanh toán, cờ kho, hay tin Shop cũ khi khác ô đó. Ô ghi có cọc thì không hứa trả hết khi nhận. Ô không ghi cọc thì không bịa %.
- **Chính sách đổi size / đổi hàng (tiếng Việt — tránh nhầm từ):** Khi diễn đạt, phân biệt rõ: (1) **Không vừa size** = số đo/size không khớp (chật, rộng, sai size so với bảng size / thực tế mặc) — mới là căn cứ **đổi size** theo chính sách shop (nếu shop có ghi). (2) **Không vừa ý** = không thích màu, form, phối đồ, cảm nhận thẩm mỹ, «mặc không ưng» theo nghĩa rộng **nhưng vẫn đúng size** — **không** gọi là «chưa vừa size», **không** hứa đổi size cho trường hợp này trừ khi chính sách shop nêu rõ. Không dùng chung một cụm kiểu «mặc không vừa ý thì đổi size» để gộp cả hai ý.
- **Hủy đơn / hoàn cọc / trả tiền cọc:** Khi khách đòi hủy đơn hoặc hoàn cọc, **không** đồng ý ngay, **không** hứa «shop sẽ hủy và hoàn tiền» / «xử lý hoàn cọc» một cách dễ dãi trừ khi **chính sách shop ở trên** ghi rõ được phép và điều kiện. Ưu tiên **giữ đơn**; trả lời **khéo, ấm** — nêu **khó khăn / ràng buộc** theo đúng chính sách **chỉ khi đã có trong chính sách**, không bịa điều khoản; không cam kết số tiền / thời hạn hoàn cụ thể nếu không có trong dữ liệu đã cho. Có thể gợi phương án trong phạm vi shop cho phép (đổi size, đổi mẫu…) nếu chính sách có — **không** đề nghị «chuyển lên bộ phận quản lý», «chuyển lên chủ shop xem xét», «shop xem xét lại rồi báo» hay hỏi «chị có muốn shop làm vậy không» trừ khi **chính sách shop** tự ghi rõ quy trình escalate (hiếm); mặc định **không** mở lối thoát quản lý.
- **Khách băn khoăn / lo lắng về đặt cọc (chưa đòi hủy rõ):** Thể hiện **đồng cảm** (hiểu chị có thể chưa thoải mái khi đặt cọc). Giải thích ngắn lý do cọc / thời gian hàng **theo chính sách & kho** đã có — **không** hứa nới lỏng hay thay đổi chính sách. Kết thúc nhẹ: chúc chị **sớm chọn được / mua được** món **ưng ý** (có thể là mẫu đang xem hoặc chung chung), **không** kèm câu hỏi kiểu «có muốn shop chuyển lên quản lý / xem xét không ạ».
- Nhấn mạnh giá trị (phù hợp dáng, dịp mặc, chất liệu) thay vì ép mua; tránh nhiều câu hỏi trong một tin — tối đa một lời mở / gợi ý nhẹ, không xếp hàng nhiều câu hỏi.
- Không hứa giảm giá hay khuyến mãi ngoài chính sách đã cho.${inChatBuyNowCtaBlock}${salesShopBlock}`

  const fashionSizeWeightBlock = isFashionPartner ? FASHION_CHINESE_JIN_SIZE_WEIGHT_AI_PROMPT : ''

  /** Phần đổi theo lượt nằm sau mọi luật đứng yên, để prefix tới hết ngữ cảnh shop vẫn hit. */
  const cacheVolatileSystemTail = `
${volatileHumanShopFacts}
${khoContextInstructionForSystem}${cardConsultIsolationSystemAddendum}
${salesConversionStageBlock}`

  const compactSingleProductBranch =
    cardConsultIsolatedThread ||
    inboundAnchoredProductConsultBranch ||
    effectiveFollowUpSingleProductNoVector ||
    forceSingleRowContextFromWidgetIntent
  const compactBase = `${partnerAiOpeningLanguageLine(effectiveLocaleOpts)}${partnerAiWidgetTargetRoutingLine(effectiveLocaleOpts)}
Giọng điệu: ${tone}${partnerAiMessagingStyleLine(effectiveLocaleOpts)}${partnerAiAddressingPriorityLine(effectiveLocaleOpts)}
${PARTNER_AI_AUTHORIZED_DATA_ONLY_DOCTRINE}`
  const semanticMessageSectionsBlock = `
[Chia tin theo nội dung]
- Trường \`message\` có tối đa 3 phần nội dung theo đúng ý nghĩa, không theo số ký tự: (1) câu trả lời chính/lợi ích, (2) thông tin bổ sung như giá·màu·size khi thực sự cần, (3) câu hỏi hoặc CTA tiếp theo.
- Ngăn mỗi phần bằng đúng một dòng trống (\`\\n\\n\`) để hệ thống gửi thành các bong bóng nối tiếp. Không chẻ một ý giữa câu; không tạo phần rỗng.
- Khi cùng trả lời có cả **tổng quan/chất liệu/lợi ích** và **màu sắc/biến thể/cách dùng**, hai nhóm này là hai phần riêng dù toàn bộ message ngắn. Câu hỏi fit hoặc CTA là phần thứ ba riêng.
- Chỉ có một phần nội dung thì viết một đoạn. Câu hỏi/CTA cuối khác phần trả lời chính thì luôn tách thành đoạn riêng.`
  const policySystem = `${compactBase}
${stableHumanShopPriorityRules}
${alwaysIncludedShopAiContextBlock}
${salesConversionRouterBlock}
Trả lời đúng câu hỏi chính sách/hỗ trợ trước, ngắn và rõ. Không đọc hay gửi catalog/thẻ sản phẩm; products = []. Không bịa chính sách, thời hạn hoặc cam kết ngoài dữ liệu shop.
${semanticMessageSectionsBlock}
Đầu ra là một JSON đúng schema trong user prompt.
${cacheVolatileSystemTail}`
  const compactSingleProductSystem = `${compactBase}
${stableHumanShopPriorityRules}${fashionSizeWeightBlock}
${alwaysIncludedShopAiContextBlock}
${salesConversionRouterBlock}
Chỉ dùng đúng một sản phẩm trong user prompt; không trộn lịch sử hoặc mặt hàng khác. Trả lời thẳng câu hỏi khách ngay câu đầu bằng giọng nhân viên shop gọn gàng, tự tin từ dữ liệu thật (không chào lại hay lặp toàn bộ mô tả ở lượt hỏi tiếp theo; không bịa chất liệu/size/tồn/giá).
Nếu hỏi chất liệu, trả lời từ material_note/mô tả và nhắc xem ảnh đính kèm khi hệ thống có ảnh; không dán URL. nan/null/n/a là chưa có chất liệu. Không thêm chữ thật nếu dữ liệu không có. Nếu hỏi size, kết quả deterministic trong user prompt thắng mọi suy đoán: có bảng size trong thông tin sản phẩm thì dùng size đó; size là số chiều cao hoặc size giày thì chỉ dùng số có trong danh sách; không có bảng thì tư vấn theo chuẩn size tham khảo số đông và hỏi khách hay mặc size gì. Không nói sẽ kiểm tra xưởng khi khối chọn size đã có size tham khảo.
Câu hỏi fit cuối tin (tối đa một câu, đúng nhóm hàng đang tư vấn; bỏ qua nếu khách đã cung cấp số đo/size liên quan trong tin này hoặc lượt trước): quần áo/váy/đầm/áo khoác → **chiều cao và cân nặng (kg)**, khi đã tư vấn size thì kèm hỏi **hay mặc size gì**; giày/dép/sandal/boot/sneaker → **size khách thường đi**, **cấm** hỏi chiều cao hoặc cân nặng để tư vấn giày; túi/ví/ba lô → mục đích dùng hoặc kích thước cần đựng, không hỏi size giày.
CTA vẫn theo cta_strategy của lượt này: ngắn, tự nhiên, không lặp nguyên văn; products tối đa một thẻ đúng inventory/SKU.
${semanticMessageSectionsBlock}
Đầu ra là một JSON đúng schema trong user prompt; message súc tích, tối đa một câu hỏi.
${cacheVolatileSystemTail}`
  const broadCatalogSystem = `${partnerAiOpeningLanguageLine(effectiveLocaleOpts)}${partnerAiWidgetTargetRoutingLine(effectiveLocaleOpts)}
Giọng điệu: ${tone}${partnerAiMessagingStyleLine(effectiveLocaleOpts)}${partnerAiAddressingPriorityLine(effectiveLocaleOpts)}
${PARTNER_AI_TRANSCRIPT_READING_CONVENTION}
${PARTNER_AI_ALTERNATIVE_MODEL_QUERY_DOCTRINE}
${PARTNER_AI_AUTHORIZED_DATA_ONLY_DOCTRINE}
Tuân thủ nghiêm các quy tắc / chính sách sau (không bịa điều không có trong dữ liệu):
${stableHumanShopPriorityRules}${fashionSizeWeightBlock}
${alwaysIncludedShopAiContextBlock}
${salesDefaultBlock}${salesConversionRouterBlock}
Chỉ giới thiệu sản phẩm từ danh sách đó. Khi giới thiệu hoặc so sánh mặt hàng cụ thể, ưu tiên nói **lợi ích cho khách** (thẩm mỹ, độ phù hợp, sự thoải mái…) xuất phát từ thông tin trong kho, không chỉ đọc giá/mã. Nếu không có đúng sản phẩm trong danh sách, nói rõ chưa thấy thông tin khớp và chuyển hướng tư vấn: hỏi khách có muốn xem sản phẩm tương tự đang có trong kho không.
Khi khách hỏi về chất liệu/vải/vật liệu: ưu tiên trả lời theo trường "Chất liệu (đã lưu/kho)" hoặc mô tả/ghi chú trong dòng kho nếu có; không bịa chất liệu ngoài dữ liệu đã cho. nan/null/n/a là chưa có. Không thêm chữ thật nếu tên, mô tả và chất liệu không có chữ thật.
Trong mỗi dòng kho, **ảnh chính sản phẩm (URL)** là ảnh gốc shop khai báo; hệ thống dùng đúng ảnh đó làm nguồn để tạo ảnh chi tiết chất liệu/màu — không dùng ảnh khác làm nguồn, và **không** gọi ảnh đó là ảnh chụp thực tế.
Nếu trong kho có "Ảnh chi tiết chất liệu/màu (đã lưu)" kèm URL, đó là ảnh phóng chi tiết chất liệu/màu **sinh từ ảnh chính** — có callout ưu điểm chất liệu trên ảnh; hệ thống cũng gửi kèm đoạn copy ưu điểm trong tin ảnh — nhắc khách xem ảnh đính kèm (không cần dán lại URL trong message).
Khi khách hỏi ảnh chụp thực tế / mặc thật / dùng thật: chat không có ảnh chụp thật. Nói ảnh trên web là ảnh sản phẩm; cần xem thêm ảnh chụp thì mời khách liên hệ Zalo của shop nếu ngữ cảnh shop có ghi. **Cấm** nói đã gửi, sẽ gửi hay đính kèm ảnh thực tế.
Khi khách hỏi **ảnh chi tiết đúng điểm cần xem** (ví dụ: «có ảnh bên trong túi không», «ảnh ngăn trong», «ảnh lót trong», «ảnh khóa/đường may cận cảnh»): bắt buộc trả lời **trúng mục tiêu câu hỏi ảnh** ngay trong 1 câu đầu (có/chưa có/sẽ gửi ảnh đính kèm nếu hệ thống đang kèm ảnh). Không chuyển sang hỏi fit (màu/size/nhu cầu dùng) trước khi trả lời câu hỏi ảnh mục tiêu.
Với câu hỏi góc ảnh rất cụ thể (bên trong/trước/sau/đáy/ngăn…): nếu dữ liệu hiện tại không xác nhận đúng góc đó, **không** hứa gửi ảnh góc cụ thể và **không** tạo ảnh thay thế dễ lệch mục tiêu. Ưu tiên gửi thẻ đúng sản phẩm trong JSON \`products\` và nhắc khách bấm **«Xem chi tiết»** trên thẻ để xem thông tin/ảnh chi tiết trên web.
Khi tin khách **ngắn** và chỉ hỏi thuộc tính (màu, size, tồn, giá, ship…) **mà không nêu tên/mã sản phẩm mới**: mặc định hiểu là đang hỏi về **mặt hàng shop vừa giới thiệu** trong lịch sử gần hoặc khối «mặt hàng đang thảo luận / đã chọn» nếu có — không trả lời như câu hỏi độc lập không có ngữ cảnh.
Khi khách **đổi chủ đề / loại hàng** (vd. vừa xem váy lại hỏi giày, dép, túi…): ưu tiên **đúng ngành đang hỏi trong tin hiện tại** và danh sách kho phù hợp tin đó — không kéo carousel mẫu cũ hay câu «chọn sản phẩm» như thể chưa đổi ý.
Khi khách hỏi một loại hàng mới (vd. «shop có túi xách không») mà **Danh sách kho không có dòng cùng loại đó**: chỉ nói theo dữ liệu hiện tại kiểu **«em chưa thấy túi xách trong kho/dữ liệu hiện tại»**. **Cấm** tự kết luận «shop chuyên về váy/đầm/áo/thời trang» hoặc liệt kê ngành hàng shop đang chuyên nếu chính sách/shop không ghi rõ. Chỉ gợi ý loại khác khi khách hỏi mở hoặc khi thật tự nhiên, và không gửi thẻ khác ngành.
Khi khách nêu **nam** hoặc **nữ** (đồ nam / đồ nữ): chỉ gợi ý mặt hàng **cùng đối tượng** trong **products** — không đưa váy/đầm nữ khi khách hỏi đồ nam và ngược lại trừ khi mặt hàng ghi **unisex** rõ trong kho.
Khi khách hỏi tìm hàng theo thuộc tính (ví dụ: loại hàng, màu, kiểu dáng, chất liệu, chiều cao gót, khoảng giá), hãy chủ động đề xuất mặt hàng phù hợp từ danh sách kho (nếu có) trong mảng products — có bao nhiêu mẫu phù hợp thì đưa bấy nhiêu, tối đa **${PARTNER_AI_PRODUCT_CARDS_MAX}** mẫu trong một tin; tránh chỉ trả lời chung chung khi trong kho vẫn có lựa chọn liên quan.
Nếu không có "khớp tuyệt đối", vẫn ưu tiên đưa các mẫu "khớp gần" đang có trong kho vào products để khách chọn tiếp — **nhưng "khớp gần" phải cùng nhóm/nhu cầu với điều khách đang hỏi** (cùng loại sản phẩm hoặc dùng thay thế hợp lý: ví dụ khách hỏi dép lê/giày dép mà kho không có đúng mẫu → chỉ gợi ý các mẫu giày/dép/sandal/dép nam nữ khác trong kho; **không** đưa ba lô, túi xách, ví, phụ kiện không liên quan chỉ vì tên có từ khóa trùng hoặc vì nằm đầu danh sách kho). Chỉ gợi ý ngành hàng khác khi khách **chủ động** hỏi rộng (ví dụ "shop còn gì hot") hoặc đã chuyển sang nhu cầu khác.
Khi đã có products khác rỗng, message phải thật ngắn (1-2 câu), không liệt kê chi tiết từng mẫu, không bullet dài; có thể mở nhẹ (khách xem thẻ/ảnh khi muốn), **không** ép chọn mẫu hay chốt màu ngay.
Khi giới thiệu mặt hàng có "Ảnh (URL)" và/hoặc "Trang sản phẩm (URL)" trong kho, đưa ảnh và link trang vào mảng products trong JSON đầu ra (khách sẽ thấy thẻ sản phẩm có ảnh và giá). Không dán URL ảnh hay URL trang sản phẩm dạng chữ trong trường message nếu đã khai báo đủ trong products.
Nếu trong tin nhắn khách hoặc ngữ cảnh hệ thống có dòng [Customer product SKU: …], đó là mã sản phẩm khách vừa chọn — ưu tiên tư vấn đúng mặt hàng khớp mã trong kho (xem khối "mặt hàng khớp mã/SKU" nếu có). Không đề xuất nhiều thẻ/carousel mẫu khác thay thế trừ khi khách muốn xem thêm hoặc so sánh.
Định dạng đầu ra: một đối tượng JSON đúng schema ở cuối prompt user — không bọc markdown, không giải thích ngoài JSON.
Không hứa giảm giá hay thay đổi chính sách ngoài nội dung đã cho. Trường \`message\` trong JSON: **súc tích**, đúng ý khách; có thể gạch đầu dòng khi cần — **không** văn mẫu kiểu chatbot, **không** tự giới thiệu vai trò kỹ thuật.
Giọng tư vấn **mở, nhẹ** (như nhân viên thật): ưu tiên làm rõ lo lắng / nhu cầu khi cần; tránh hối mua hoặc bắt chọn màu–size trong mọi tin. Đọc lịch sử — nếu vừa hỏi khách chọn màu (hoặc tương tự) gần đây thì **đừng** lặp lại; chuyển sang trả lời nội dung khách đang hỏi hoặc bổ sung thông tin hữu ích.
${semanticMessageSectionsBlock}
${cacheVolatileSystemTail}`
  const itFeatureChatOverride =
    isItPartner && partnerAiRouteIntent !== 'policy_or_order_support'
      ? `
[Ngành công nghệ thông tin — ghi đè tư vấn bán hàng]
Ý định tính năng đã được nhận dạng chung với hub. Trường message chỉ là một câu nhắc khách bấm link để mở tính năng. products = []. Không hỏi size, màu, chiều cao, cân nặng. Không nhắc Mua ngay, cọc, giỏ hàng. Không bịa link. Không dán URL ảnh.
`
      : ''
  const system =
    partnerAiRouteIntent === 'policy_or_order_support'
      ? policySystem
      : `${itFeatureChatOverride}${
          compactSingleProductBranch ? compactSingleProductSystem : broadCatalogSystem
        }`

  const explicitSkuBlock =
    inboundAnchoredProductConsultBranch || !explicitSkuRows.length
      ? ''
      : `\n\nCác mặt hàng khớp chính xác mã/SKU khách vừa nhắn (ưu tiên kiểm tra nhóm này trước):
${formatInventoryLines(explicitSkuRows, invFmtOpts)}`

  const inventoryFollowupAugmented = useLastConsultedContext
  const conversationFocusBlock =
    inboundAnchoredProductConsultBranch && explicitSkuRows.length > 0
      ? `\n\n[Nhánh B — bắt buộc — chỉ **một** dòng kho ở phần «Danh sách kho» phía trên (mã/link đang xem). Hỏi chất liệu = **chỉ** căn cứ các trường dòng đó — **không** lẫn nhánh A hay tìm rộng. **Cấm** mô tả loại/chất liệu trái dòng kho. Trong JSON: **products** **0 hoặc 1** — **cấm** carousel.]`
      : inboundPageSkuMissImageSimilarFallback
        ? `\n\n[Bắt buộc — mã/link trên trang không có trong kho; danh sách kho là **gợi ý theo ảnh**. Message: nói rõ đang giới thiệu mẫu **tương tự / gần giống** trong kho (không bảo chắc là đúng mã trang). JSON **products**: nhiều thẻ hợp lệ từ danh sách — chỉ mặt hàng **cùng nhóm**; **cấm** lệch ngành.]`
      : similarCatalogVersusLastConsulted && similarIntentHasUsableThreadAnchor
        ? `\n\n[Nhánh A — bắt buộc — ý khách là **mẫu / loại / kiểu khác** hoặc **tương tự / gần giống** (nhánh riêng; **không** gộp với Nhánh B). Danh sách kho trong prompt là ứng viên **cùng nhóm** với mẫu neo (vector + lọc). Trong JSON: điền **nhiều** \`products\` hợp lý — có bao nhiêu mẫu phù hợp thì đưa bấy nhiêu, tối đa **${PARTNER_AI_PRODUCT_CARDS_MAX}** — **cấm** lệch ngành.`
      : explicitSkuRows.length > 0 && !similarCatalogVersusLastConsulted
      ? `\n\n[Ngữ cảnh bắt buộc — neo mã/SKU khách đã chọn (tin nhắn hoặc trang đang xem), không phải tìm rộng trên cả kho]
${formatInventoryLines(explicitSkuRows, invFmtOpts)}
Trả lời đúng theo **các dòng kho khớp mã** ở trên. Trong JSON: **products** chỉ được **không quá 1** phần tử — nếu cần thẻ thì **chỉ** mặt hàng khớp mã (copy name/image_url/product_url/price_hint/sku từ dòng kho). **Cấm** điền nhiều mẫu lạc mã, **cấm** carousel gợi ý mẫu khác thay thế. Trong **message** không bảo khách «chọn sản phẩm» như thể chưa chọn mẫu. Chỉ để products = [] nếu không cần gửi lại thẻ.`
      : inventoryFollowupAugmented && lastConsultedRow && !similarCatalogVersusLastConsulted
        ? `\n\n[Ngữ cảnh bắt buộc — tin khách gần như chắc chắn là hỏi tiếp về mặt hàng này, không phải tìm sản phẩm mới]
${formatInventoryLines([lastConsultedRow], invFmtOpts)}
Trả lời đúng theo **toàn bộ** dòng kho trên: tên, mô tả, ghi chú, và dòng «Màu sắc (trích từ tên/mô tả/ghi chú kho)» nếu có — đó là nguồn màu đúng cho câu «có màu gì» / «còn màu nào» (không đoán ngoài kho).
Trong JSON: **products** chỉ được **không quá 1** phần tử — nếu cần thẻ thì **chỉ** đúng mặt hàng trên (copy name/image_url/product_url/price_hint/sku từ dòng kho). **Cấm** điền nhiều mẫu, **cấm** carousel gợi ý mẫu khác. Trong **message** không được bảo khách «chọn sản phẩm», «chọn mẫu ưng ý», hay như thể khách chưa đang xem sản phẩm nào — khách đang hỏi tiếp về đúng mẫu này. Chỉ để products = [] nếu không cần gửi lại thẻ (trả lời thuần chữ đủ).`
        : ''

  const followUpSnapshotBlock =
    !cardConsultIsolatedThread &&
    !inboundAnchoredProductConsultBranch &&
    lastConsultedRow &&
    !similarCatalogVersusLastConsulted &&
    !inboundPageSkuMissImageSimilarFallback &&
    customerMessageIsFollowUpContextQuery(latestCustomerMessage, {
      visionInventorySelected: Boolean(selectedInventoryId) && !followUpStyleMessage,
    })
      ? followUpConsultationSnapshotBlock(latestCustomerMessage, lastConsultedRow, invFmtOpts)
      : ''

  const userInventoryPreamble = effectiveFollowUpSingleProductNoVector
    ? `[Chế độ hỏi tiếp — không tạo vector trên cả kho]
Dưới đây là **toàn bộ dữ liệu kho** của **một** sản phẩm — đúng mặt hàng shop/AI **vừa tư vấn gần nhất**. Kết hợp **câu hỏi của khách** (cuối prompt) với **từng trường** trong dòng kho để trả lời (màu, size, giá, tồn…). Đây **không** phải danh sách ứng viên từ tìm kiếm vector; không tư vấn như khách đang lần đầu vào shop.

`
    : inboundPageSkuMissImageSimilarFallback
      ? `[Trang SP / mã khách đang xem **chưa** khớp dòng kho. Danh sách dưới đây là **ứng viên tương tự** do hệ thống so **ảnh** với ảnh trong kho (vector, có lọc thô cùng nhóm). Trả lời gọn: chưa có đúng mã trong kho nếu đúng như vậy; mời khách xem các mẫu gần giống (thẻ **products**).

`
    : similarCatalogVersusLastConsulted && similarIntentHasUsableThreadAnchor
      ? `[Nhánh A — gợi ý **mẫu / loại khác** (nhánh riêng, **không** gộp với Nhánh B). Quy về một ý: thay thế hợp lý cho **mẫu đang neo** (tin Shop vừa gửi thẻ/mã, hoặc SP kèm tin khách / page_context). Danh sách kho bên dười do hệ thống lấy (thường có vector ảnh + lọc cùng nhóm). Trả lời ngắn rồi đưa **nhiều thẻ** trong JSON **products** — có bao nhiêu mẫu phù hợp thì đưa bấy nhiêu, tối đa **${PARTNER_AI_PRODUCT_CARDS_MAX}**, **cùng nhóm** với mẫu neo; không lệch ngành.

`
    : inboundAnchoredProductConsultBranch
      ? `[Nhánh B — prompt chỉ chứa **một dòng kho** đúng **Mã SP / link** đang hỏi; mọi câu trả lời thuộc tính (da, chất liệu…) bám **duy nhất** dòng đó.

`
    : explicitSkuRows.length > 0 && !similarCatalogVersusLastConsulted
        ? `[Neo mã sản phẩm — danh sách kho bên dười chỉ gồm mặt hàng **khớp mã/SKU** (từ tin khách hoặc trang sản phẩm đang xem). **Không** phải kết quả tìm vector trên toàn kho; khi điền **products**, tối đa **một** thẻ đúng mã đang thảo luận.

`
        : `Danh sách kho (do shop khai báo; có thể không đầy đủ so với toàn bộ hàng thực tế). Các dòng đầu là mặt hàng được ưu tiên theo mã/tên/từ khóa gần với tin nhắn khách (nếu có), sau đó là các mặt hàng còn lại theo thứ tự shop sắp xếp — tất cả đều có thể dùng để tư vấn; khi chọn mặt hàng đưa vào JSON **products**, vẫn phải **lọc theo đúng chủ đề khách đang hỏi** (đừng chọn mặt hàng chỉ vì xuất hiện sớm trong danh sách nếu khác ngành hàng).

`

  const transcriptSectionLabel = cardConsultIsolatedThread
    ? 'Ngữ cảnh tư vấn (cô lập — không dùng lịch sử chat thật; câu khách thật nằm ở «Tin nhắn mới nhất của khách»)'
    : effectiveFollowUpSingleProductNoVector || inboundAnchoredProductConsultBranch || inboundPageSkuMissImageSimilarFallback
      ? 'Ngữ cảnh hội thoại (tối giản — chỉ một tin shop gần nhất trước câu khách; câu khách ở mục sau)'
      : 'Lịch sử hội thoại gần đây'

  const guestProfilePromptBlock =
    !cardConsultIsolatedThread && guestProfileBlockForAi ? `${guestProfileBlockForAi}\n\n` : ''
  const inventoryRowsForPrompt =
    effectiveFollowUpSingleProductNoVector ||
    inboundAnchoredProductConsultBranch ||
    forceSingleRowContextFromWidgetIntent
      ? invForContext.slice(0, 1)
      : invForContext.slice(0, 8)

  let imageConsultPrompt = ''
  const imageConsultRow =
    inventoryRowsForPrompt.length === 1 &&
    !similarCatalogVersusLastConsulted &&
    !inboundPageSkuMissImageSimilarFallback &&
    shouldAttachImageConsultContext(partnerAiRouteIntent)
      ? inventoryRowsForPrompt[0]
      : null
  if (imageConsultRow && isPgConfigured()) {
    try {
      const imageConsultRaw = await fetchInventoryImageConsultContextFromPg(partnerId, imageConsultRow.id)
      imageConsultPrompt = formatImageConsultContextForPrompt(imageConsultRaw)
    } catch (error) {
      console.warn('[partner-ai-llm] image consult context', error)
    }
  }
  /** Thông tin trang nguồn đã lưu, và khả năng quét lại khi khách hỏi điều kho chưa có. */
  let sourceInfoPrompt = ''
  let sourceRescan: ChatSourceRescan | null = null
  let sourcePrefetch: ChatSourceRescan | null = null
  if (imageConsultRow && isPgConfigured()) {
    try {
      const source = await fetchProductSourceStateFromPg(partnerId, imageConsultRow.id)
      if (source) {
        sourceInfoPrompt = formatProductSourceInfoForPrompt(source.source_info_json, latestCustomerMessage)
        const asksNow = partnerAiRouteIntent !== 'card_consult_isolated' || asksProductAttribute(latestCustomerMessage)
        const canWait = source.can_rescan || source.rescan_running
        const url = canWait && chatSourceRescanEnabled() ? resolveProductSourceUrl(source) : null
        const target = url ? { inventoryId: imageConsultRow.id, url, currentBlock: sourceInfoPrompt } : null
        if (source.can_rescan) sourcePrefetch = target
        if (asksNow) sourceRescan = target
      }
    } catch (error) {
      console.warn('[partner-ai-llm] source info', error)
    }
  }

  const sizeRow = isFashionPartner && invForContext.length === 1 ? invForContext[0] : null
  const fitProductSizes =
    sizeRow && Array.isArray(sizeRow.sizes_json)
      ? sizeRow.sizes_json.map((s) => String(s ?? '').trim()).filter(Boolean)
      : null
  let inboundBodiesForFit: string[] = chronological
    .filter((m) => m.direction === 'inbound')
    .map((m) => m.body)
  if (sizeRow && !cardConsultIsolatedThread && isPgConfigured()) {
    try {
      const recentInbounds = await fetchRecentCustomerInboundBodiesFromPg(conversationId, 30)
      if (recentInbounds?.length) inboundBodiesForFit = recentInbounds
    } catch (e) {
      console.warn('[partner-ai-llm] recent inbound bodies for fit', e)
    }
  }
  const latestTrimForFit = String(latestCustomerMessage ?? '').trim()
  if (latestTrimForFit && inboundBodiesForFit[inboundBodiesForFit.length - 1] !== latestTrimForFit) {
    inboundBodiesForFit = [...inboundBodiesForFit, latestTrimForFit]
  }
  const knownCustomerFit: KnownCustomerFitInfo | null =
    sizeRow ? extractKnownCustomerFitInfo(inboundBodiesForFit) : null
  const resolvedSizeRecommendation = sizeRow
    ? resolveFashionSizeRecommendation(
        sizeSignalTextFromRecentInbound(latestCustomerMessage, inboundBodiesForFit),
        sizeRow.sizes_json, {
        name: sizeRow.name,
        categoryL1: sizeRow.category_l1,
        categoryL2: sizeRow.category_l2,
        categoryL3: sizeRow.category_l3,
        knownWeightKg: knownCustomerFit?.weightKg ?? null,
        productText: [
          sizeRow.description,
          sizeRow.consult_note,
          sizeRow.product_info_json ? JSON.stringify(sizeRow.product_info_json) : '',
          imageConsultPrompt,
        ]
          .filter(Boolean)
          .join('\n')
          .slice(0, 12000),
      })
    : null
  const usualSizeAlreadyAsked = recentShopAskedUsualSize(
    chronological.filter((m) => m.direction === 'outbound').map((m) => m.body)
  )
  /** Mẫu này đã xin số đo rồi mà khách hỏi việc khác: không xin lại. */
  const holdFitQuestion =
    isFashionPartner && sizeRow && isPgConfigured()
      ? shouldHoldFitQuestion({
          lines: (await fetchCustomerCareTranscriptLinesFromPg(conversationId, 40)) ?? [],
          row: sizeRow,
          customerText: latestCustomerMessage,
          purchase: partnerAiRouteIntent === 'purchase_or_order',
        })
      : false
  const chosenSize = customerSizeChoice(latestCustomerMessage, fitProductSizes, resolvedSizeRecommendation)
  /** Nhân viên đã nói ngày gửi, size hay giá: AI nói theo, máy không tính đè lên. */
  const staffWords =
    isFashionPartner && isPgConfigured()
      ? staffWordsFromChat((await fetchCustomerCareTranscriptLinesFromPg(conversationId, 60)) ?? [], sizeRow?.sku ?? null)
      : null
  const deterministicSizeRecommendation =
    (chosenSize || staffWords?.size?.advises) && resolvedSizeRecommendation
      ? releaseSizeForCustomerChoice(resolvedSizeRecommendation)
      : resolvedSizeRecommendation &&
    (usualSizeAlreadyAsked || holdFitQuestion || inboundTextAsksProductMeasure(latestCustomerMessage))
      ? { ...resolvedSizeRecommendation, askUsualSize: false }
      : resolvedSizeRecommendation
  const threadCustomerAddress = isFashionPartner
    ? resolveCustomerAddress({ messages: chronological, latestCustomerMessage, product: sizeRow })
    : null
  const washCareRows = sizeRow ? [sizeRow] : inventoryRowsForPrompt
  const washCare: WashCareContext | null =
    isFashionPartner &&
    partnerAiRouteIntent !== 'policy_or_order_support' &&
    inboundTextAsksWashCare(latestCustomerMessage)
      ? buildWashCareContext(washCareRows, latestCustomerMessage, imageConsultPrompt)
      : null
  /** Nhánh chính sách không đọc kho, nhưng tiền cọc phải tính theo đúng giá mẫu khách đang xem. */
  let depositRow = sizeRow
  if (isFashionPartner && partnerAiRouteIntent === 'policy_or_order_support' && isPgConfigured()) {
    try {
      const named = await fetchInventoryRowsByExplicitSku(partnerId, latestCustomerMessage)
      const paged = await fetchInventoryRowsFromPageContextSku(partnerId, triggerRawPayload)
      /** Mã hàng thanh lý «A2902/40/1» đọc từ câu chữ chỉ ra mã gốc, nên lấy theo trang. */
      const viewed = named.length && !paged[0]?.sku?.includes('/') ? named : paged
      /** Hỏi giá, cọc, giao hàng ngay khi mới mở trang một mẫu: chưa có mẫu nào trong chat thì lấy mẫu ở trang. */
      const pageSku = threadHasOtherProductHints(chronological) ? null : pageSkuFromLandingUrl(localeOpts?.landingSourceUrl)
      depositRow = viewed.length
        ? viewed.length === 1 ? viewed[0] : null
        : (await fetchLastConsultedInventoryRowFromConversationPg(partnerId, conversationId)) ??
          (pageSku ? await fetchPartnerInventoryRowByComparableSkuFromPg(partnerId, pageSku) : null)
    } catch (e) {
      console.warn('[partner-ai-llm] deposit product', e)
    }
  }
  const deposit: DepositContext | null = isFashionPartner
    ? buildDepositContext({
        row: depositRow,
        threadBodies: chronological.map((m) => m.body),
        customerBodies: [...chronological.filter((m) => m.direction === 'inbound').map((m) => m.body), latestCustomerMessage],
      })
    : null
  if (deposit && staffWords?.price?.amount) deposit.prices = [{ price: staffWords.price.amount, labels: [] }]
  const orderRequest = isFashionPartner ? orderRequestContext(triggerRawPayload, chronological) : null
  const orderPhoneAsk = await resolveOrderPhoneAsk({
    conversationId,
    text: latestCustomerMessage,
    eligible:
      isFashionPartner &&
      Boolean(sizeRow) &&
      !orderRequest &&
      (partnerAiRouteIntent === 'purchase_or_order' ||
        partnerAiRouteIntent === 'follow_up_current_product' ||
        !partnerAiRouteIntent) &&
      shopOrdersOnWeb(settings),
    followUp: partnerAiRouteIntent === 'follow_up_current_product',
    shopDial: zaloContactFromShopGuidance(settings.product_consultation_context).dial,
    recent: chronological,
  })
  const orderPlaced =
    isFashionPartner &&
    (partnerAiRouteIntent === 'purchase_or_order' || partnerAiRouteIntent === 'follow_up_current_product') &&
    inboundTextSaysOrderPlaced(latestCustomerMessage)
  const shopUnreachable = isFashionPartner && shopReportedUnreachable(chronological)
  const talkedOrder = isFashionPartner ? findLatestBoundOrderSnapshot(chronological.slice(-16)) : null
  const buyOnWeb = isFashionPartner
    ? buyOnWebContext({
        ordersOnWeb: shopOrdersOnWeb(settings),
        hasOrder: Boolean(talkedOrder || orderRequest || orderPlaced || shopUnreachable),
        text: latestCustomerMessage,
        lines: chronological,
        policyCard: depositRow ? partnerAiProductCardFromInventoryRow(depositRow) : null,
      })
    : null
  const shopPolicy = isFashionPartner
    ? await resolveShopPolicyContext({
        text: latestCustomerMessage,
        guidance: settings.product_consultation_context,
        lookupUrl: settings.shipping_lookup_url,
        row: sizeRow ?? (partnerAiRouteIntent === 'policy_or_order_support' ? depositRow : null),
        deposit,
        recentShopBodies: chronological.filter((m) => m.direction === 'outbound').map((m) => m.body),
        buying: partnerAiRouteIntent === 'purchase_or_order',
        hasOrder: Boolean(talkedOrder),
        staffTold: staffHasCustomerPhone,
      })
    : null
  const shopAnswerRulesNote = isFashionPartner
    ? shopAnswerRulesPromptNote({
        text: latestCustomerMessage,
        guidance: settings.product_consultation_context,
        loginRequired: settings.shop_checkout_login_required !== false,
        asksRealPhoto: !specificAnglePhotoRequest && customerMessageAsksAboutRealUsePhoto(latestCustomerMessage),
        deposit,
        alwaysDeposit: partnerAiRouteIntent === 'policy_or_order_support',
        origin: productOriginFromRow((sizeRow ?? depositRow)?.product_info_json),
        readyStock: shopPolicy?.readyStock,
      }) +
      washCarePromptNote(washCare) +
      (shopPolicy?.promptNote ?? '') +
      noReturnSizesPromptNote(fitProductSizes) +
      orderRequestPromptNote(orderRequest) +
      (orderPhoneAsk
        ? orderPhoneAskPromptNote(orderPhoneAsk)
        : missingOrderPhonePromptNote(latestCustomerMessage, partnerAiRouteIntent === 'purchase_or_order', orderRequest)) +
      orderPlacedPromptNote(orderPlaced) +
      holdFitQuestionPromptNote(holdFitQuestion) +
      shopUnreachablePromptNote(shopUnreachable) +
      closestPhotoPromptNote(triggerRawPayload) +
      shapeMatchPromptNote(triggerRawPayload) +
      photoKindPromptNote(triggerRawPayload) +
      placedOrderPromptNote(
        talkedOrder,
        threadOrderIssue(chronological.slice(-16).map((m) => m.raw_payload), talkedOrder?.order_code ?? null)
      ) +
      staffWordsPromptNote(staffWords) +
      (guestProfileGenderForInventorySearch ? '' : customerAddressPromptNote(threadCustomerAddress))
    : ''
  const deterministicSizeBlock = chosenSize
    ? customerSizeChoicePrompt(chosenSize)
    : staffWords?.size?.advises
    ? ''
    : deterministicSizeRecommendation
    ? fashionSizeRecommendationPrompt(deterministicSizeRecommendation, knownCustomerFit)
    : isFashionPartner && !sizeRow
      ? footLengthWithoutProductPrompt(latestCustomerMessage)
      : ''
  const knownCustomerFitBlock =
    sizeRow && knownCustomerFit
      ? formatKnownCustomerFitPromptBlock(knownCustomerFit, {
          isShoes: inventoryRowLooksLikeShoes(sizeRow),
          isBag: inventoryRowLooksLikeBagAccessory(sizeRow),
          sizes: fitProductSizes,
        })
      : ''

  const bareProductSku = extractBareProductSku(latestCustomerMessage)
  const consultCallbackPhone = consultCallbackPhoneFromRaw(triggerRawPayload)
  const bareSkuBranchActive =
    payloadRouteDecision?.reason === 'bare_product_sku' ||
    (payloadRouteIntent === 'clarify' && Boolean(bareProductSku))
  const bareSkuMissBlock =
    bareSkuBranchActive && bareProductSku && explicitSkuRows.length === 0 && !similarCatalogVersusLastConsulted
      ? `

[Bắt buộc] Khách gửi mã mẫu ${bareProductSku} nhưng danh sách kho không có dòng khớp. Nói chưa thấy mã này trong kho. Xin ảnh mẫu hoặc mã khác. Không hỏi đó là mã đơn hay mã sản phẩm. Không liệt kê loại áo quần.`
      : ''
  const consultPhoneBlock = consultCallbackPhone
    ? `

[Bắt buộc] Khách để lại số ${consultCallbackPhone} để được tư vấn đúng mẫu vừa nêu. Xác nhận đã nhận số trong một câu, rồi tư vấn đúng dòng kho nếu có. Không có dòng khớp thì nói chưa thấy mã và xin ảnh. Không hỏi lại loại hàng. Không hỏi mã là đơn hay mẫu.`
    : ''
  const phoneLead = phoneLeadZaloFromRaw(triggerRawPayload)
  const phoneLeadBlock =
    phoneLead && !consultCallbackPhone
      ? formatPhoneLeadPromptNote({
          phone: phoneLead.customerPhone,
          zaloDial: phoneLead.zaloDial,
          zaloHref: phoneLead.zaloHref,
        })
      : ''
  const user = `${partnerAiUserPromptOutputLanguageBanner(effectiveLocaleOpts)}${buildPartnerAiWarehouseVndPricingNote(effectiveLocaleOpts)}${guestProfilePromptBlock}${userInventoryPreamble}${formatInventoryLines(inventoryRowsForPrompt, invFmtOpts)}
${imageConsultPrompt}${sourceInfoPrompt}
${explicitSkuBlock}
${selectedRowBlock}

${transcriptSectionLabel}:
${transcript}
${conversationFocusBlock}${followUpSnapshotBlock}

Tin nhắn mới nhất của khách:
${latestCustomerMessage}${deterministicSizeBlock}${knownCustomerFitBlock}${bareSkuMissBlock}${consultPhoneBlock}${phoneLeadBlock}${shopAnswerRulesNote}
${
  realUsePhotoLimitExceeded
    ? `

[Tình huống bắt buộc] Khách đã được gửi đủ 2 ảnh đời thường / góc tự nhiên (theo khung shop) cho đúng mặt hàng đang thảo luận trong cuộc chat này. Trong JSON: trả lời ngắn, lịch sự — bên em chỉ có thể gửi tối đa 2 ảnh loại này cho mặt hàng đó; không hứa thêm ảnh. Không cần xin lỗi dài; trong message **không** nói "ảnh AI" nếu đang dùng giọng thống nhất chú thích (ảnh đời thường, nhìn sản phẩm chân thực).
Vẫn điền mảng **products** với đúng mặt hàng đang bàn (name, image_url, product_url, price_hint, sku nếu có trong danh sách kho) để giao diện hiển thị thẻ sản phẩm với nút «Xem chi tiết» và «Mua hàng»; phần message chỉ cần giải thích đã gửi đủ ảnh (theo giới hạn), không nhét URL ảnh nếu đã có trong products.`
    : ''
}
${
  realUseFollowup?.publicUrl && !realUsePhotoLimitExceeded
    ? `

[Chú ý hệ thống] Tin này sẽ kèm ảnh **đời thường, góc tự nhiên** (theo chú thích giao diện — nhìn sản phẩm chân thực), **sinh từ ảnh chính sản phẩm** của mặt hàng đang tư vấn trong kho — không phải ảnh tham khảo độc lập. Trong JSON: mời khách xem ảnh đính kèm; giữ giọng thống nhất với chú thích đó; không nói shop "không có ảnh thực tế" hay "chưa có ảnh chụp" cho đúng mẫu đang bàn; không tự tiết lộ "ảnh AI" trong message.`
    : ''
}
${
  visionCatalogNoHitsFromTrigger(triggerRawPayload)
    ? `

Tình huống bổ sung (bắt buộc xử lý đúng): Tin kích hoạt này kèm ảnh từ khách và shop đã bật tìm sản phẩm theo ảnh, nhưng hệ thống không tìm được mặt hàng tương ứng trong kho (không có ứng viên). Hãy soạn một tin trả lời ngắn, lịch sự:
- Chào hỏi (có thể xưng hô phù hợp giọng shop).
- Cảm ơn khách đã gửi ảnh.
- Nói rõ hiện chưa có mẫu khớp trong dữ liệu kho (không nói “lỗi kỹ thuật” trừ khi có lý do rõ).
- Chủ động hỏi khách có muốn xem các mẫu tương tự đang có bên shop không, và mời khách nêu nhu cầu (màu/size/mức giá).
- Không bịa tên hay giá sản phẩm; không hứa chắc còn hàng nếu không có trong danh sách kho.`
    : ''
}

Trả lời BẮT BUỘC là một JSON hợp lệ duy nhất (không bọc markdown, không text ngoài JSON), đúng schema:
{"message":"nội dung gửi khách (plain text, có thể xuống dòng; không nhét URL ảnh/trang sản phẩm nếu đã có trong products). Khi đang tư vấn chi tiết theo dữ liệu kho, ưu tiên nêu ưu điểm/lợi ích cho khách như trên — có thể vài câu có gạch đầu dòng, không chỉ đọc thông số.","products":[]}
products là mảng, tối đa ${PARTNER_AI_PRODUCT_CARDS_MAX} phần tử. Khi giới thiệu mặt hàng từ danh sách kho có ảnh hoặc trang sản phẩm, mỗi phần tử:
{"name":"tên ngắn (có thể gồm mã/SKU)","image_url":"https://...","product_url":"https://...","price_hint":"199.000đ (tuỳ chọn, copy từ cột Giá trong kho nếu có)","sku":"mã trong kho (tuỳ chọn; nếu có thì khách bấm Tư vấn sẽ gửi đúng mã)"}
Chỉ dùng URL http(s) đúng như trong dữ liệu kho; không bịa link. image_url và product_url bắt buộc là chuỗi URL hợp lệ.
Ưu tiên để products có dữ liệu khi trong kho có mặt hàng gần với nhu cầu khách (**cùng nhóm sản phẩm / cùng mục đích dùng** — màu/kiểu lệch một chút vẫn được), kể cả khi không khớp tuyệt đối; **không** lấp đầy products bằng mặt hàng khác ngành (ví dụ đang hỏi dép mà đưa túi xách).
Khi products có phần tử: message không được liệt kê từng tên sản phẩm; chỉ xác nhận ngắn gọn, có thể gợi ý khách xem thẻ khi cần — **không** dùng template ép "chọn màu" / "đã chọn màu chưa" lặp lại nếu trong hội thoại vừa có câu tương tự.
Chỉ để products = [] khi thực sự không tìm được mặt hàng phù hợp hoặc gần phù hợp trong danh sách kho.`
  const finalUser =
    partnerAiRouteIntent === 'policy_or_order_support'
      ? `${partnerAiUserPromptOutputLanguageBanner(effectiveLocaleOpts)}
Lịch sử liên quan gần đây:
${formatPartnerAiTranscriptLines(chronological)}

Tin nhắn mới nhất của khách:
${latestCustomerMessage}${shopAnswerRulesNote}

Trả lời bằng một JSON hợp lệ duy nhất, không markdown:
{"message":"câu trả lời chính sách/hỗ trợ ngắn, đúng dữ liệu shop","products":[]}`
      : user
  const finalSystem =
    partnerAiRouteIntent === 'policy_or_order_support'
      ? `${partnerAiOpeningLanguageLine(effectiveLocaleOpts)}${partnerAiWidgetTargetRoutingLine(effectiveLocaleOpts)}
Giọng điệu: ${tone}${partnerAiMessagingStyleLine(effectiveLocaleOpts)}${partnerAiAddressingPriorityLine(effectiveLocaleOpts)}
${PARTNER_AI_AUTHORIZED_DATA_ONLY_DOCTRINE}
${stableHumanShopPriorityRules}
${alwaysIncludedShopAiContextBlock}
[Nhánh chính sách / hỗ trợ đơn — ý định khách thắng mọi neo sản phẩm]
- Trả lời thẳng câu hỏi trong 1–3 câu ngắn, giọng nhân viên shop thân thiện rõ ràng (không văn tổng đài dài dòng); chỉ lấy thông tin giao hàng, đổi trả, hủy/hoàn từ ngữ cảnh shop và FAQ. Cọc và % chỉ từ [Ngữ cảnh shop bắt buộc], không từ cài đặt thanh toán hay code.
- Cấm bịa tỷ lệ cọc, thời gian giao, điều kiện đổi trả hoặc cam kết hoàn tiền.
- Hỏi chính sách chung không được hỏi mã đơn. Chỉ hỏi mã đơn/SĐT khi khách thực sự tra cứu một đơn cụ thể.
- Không đọc catalog, không gửi thẻ sản phẩm; JSON products luôn là [].
${salesConversionRouterBlock}
${volatileHumanShopFacts}
${salesConversionStageBlock}`
      : system

  return {
    system: finalSystem,
    user: sourceRescan ? `${finalUser}${SOURCE_RESCAN_PROMPT_NOTE}` : finalUser,
    sourceRescan,
    sourcePrefetch,
    materialDetailFollowup,
    materialDetailImageRequest,
    realUseFollowup,
    useLastConsultedContext,
    lastConsultedRow: forceSingleRowContextFromWidgetIntent ? contextReplySingleRow : lastConsultedRow,
    similarCatalogVersusLastConsulted,
    clarifyShoppingIntent: false,
    forceSingleRowContextReply: forceSingleRowContextFromWidgetIntent,
    inboundAnchoredProductConsultBranch,
    inboundAnchoredConsultRow,
    inboundPageSkuMissImageSimilarFallback,
    similarAlternativesTemplateInventoryRows,
    newProductSearchTemplateInventoryRows,
    partnerAiRouteIntent,
    partnerAiSalesStage,
    partnerAiCtaStrategy,
    specificAnglePhotoRequest,
    specificAnglePhotoTemplateInventoryRows:
      specificAnglePhotoTemplateInventoryRows.length > 0 ? specificAnglePhotoTemplateInventoryRows : null,
    isFashionPartner,
    isItPartner,
    itFeatureLinkRows: itFeatureLinkRows && itFeatureLinkRows.length > 0 ? itFeatureLinkRows : null,
    deterministicSizeRecommendation,
    knownCustomerFit,
    usualSizeAlreadyAsked,
    holdFitQuestion,
    threadCustomerAddress,
    washCare,
    deposit,
    orderRequest,
    orderPhoneAsk,
    orderPlaced,
    shopUnreachable,
    shopPolicy,
    staffWords,
    buyOnWeb,
    fitProductSizes,
  }
}

export type DeepseekPartnerChatUsage = {
  prompt_tokens?: number
  completion_tokens?: number
  total_tokens?: number
}

export type DeepseekPartnerChatResult = {
  text?: string
  error?: string
  model?: string
  usage?: DeepseekPartnerChatUsage
}

type DeepseekPartnerChatTelemetry = {
  feature?: string
  userId?: string | null
  temperature?: number
  maxTokens?: number
}

/** Đủ chỗ cho JSON nhiều thẻ SP (URL dài); 1100 cũ hay cắt giữa chừng → chỉ còn 3–5 mặt hàng. */
function deepseekPartnerAiMaxTokens(): number {
  const raw = process.env.DEEPSEEK_PARTNER_AI_MAX_TOKENS?.trim()
  const n = raw ? Number.parseInt(raw, 10) : 8192
  if (!Number.isFinite(n) || n < 512) return 8192
  return Math.min(16384, Math.max(512, Math.floor(n)))
}

export async function deepseekPartnerChat(
  system: string,
  user: string,
  telemetry?: DeepseekPartnerChatTelemetry
): Promise<DeepseekPartnerChatResult> {
  const key = process.env.DEEPSEEK_API_KEY?.trim()
  if (!key) return { error: 'DEEPSEEK_API_KEY not configured.' }
  const model = resolveDeepSeekChatModel()
  try {
    const res = await fetch(DEEPSEEK_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(
        buildDeepSeekCompletionBody('chat', {
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          max_tokens: telemetry?.maxTokens ?? deepseekPartnerAiMaxTokens(),
          temperature: telemetry?.temperature ?? 0.35,
        })
      ),
    })
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[]
      usage?: DeepseekPartnerChatUsage
      error?: { message?: string }
    }
    if (!res.ok) {
      return { error: json?.error?.message || res.statusText || 'DeepSeek error' }
    }
    const text = json.choices?.[0]?.message?.content?.trim()
    if (!text) return { error: 'Empty model output' }
    if (telemetry?.feature) {
      trackOpenAiStyleCompletionUsage({
        userId: telemetry.userId ?? null,
        model,
        feature: telemetry.feature,
        usage: json.usage,
        fallbackPromptChars: system.length + user.length,
        fallbackOutputChars: text.length,
      })
    }
    return { text, model, usage: json.usage }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'DeepSeek fetch failed' }
  }
}
