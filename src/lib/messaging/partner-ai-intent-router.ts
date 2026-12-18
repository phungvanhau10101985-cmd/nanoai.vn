export type PartnerAiRouteIntent =
  | 'card_consult_isolated'
  | 'explicit_sku_consult'
  | 'follow_up_current_product'
  | 'new_product_search'
  | 'similar_alternatives'
  | 'purchase_or_order'
  | 'policy_or_order_support'
  | 'clarify'
  | 'pause_or_close'

export type PartnerAiRouteSource = 'hard_rule' | 'ai_classifier' | 'fallback'

export type PartnerAiSalesStage =
  | 'browsing'
  | 'considering'
  | 'objection'
  | 'purchase_ready'
  | 'post_purchase_support'

export type PartnerAiCtaStrategy =
  | 'soft_explore'
  | 'fit_question'
  | 'reassure_then_cta'
  | 'buy_now'
  | 'no_cta'

export type PartnerAiRouteDecision = {
  intent: PartnerAiRouteIntent
  confidence: number
  category?: string | null
  reason?: string | null
  source: PartnerAiRouteSource
  salesStage: PartnerAiSalesStage
  ctaStrategy: PartnerAiCtaStrategy
}

/** Legacy 3-way widget classifier labels kept for old raw_payload/cache compatibility. */
export type PartnerAiWidgetIntent = 'context_reply' | 'clarify' | 'product_search'

const ROUTE_INTENTS: readonly PartnerAiRouteIntent[] = [
  'card_consult_isolated',
  'explicit_sku_consult',
  'follow_up_current_product',
  'new_product_search',
  'similar_alternatives',
  'purchase_or_order',
  'policy_or_order_support',
  'clarify',
  'pause_or_close',
] as const

const SALES_STAGES: readonly PartnerAiSalesStage[] = [
  'browsing',
  'considering',
  'objection',
  'purchase_ready',
  'post_purchase_support',
] as const

const CTA_STRATEGIES: readonly PartnerAiCtaStrategy[] = [
  'soft_explore',
  'fit_question',
  'reassure_then_cta',
  'buy_now',
  'no_cta',
] as const

export function parsePartnerAiRouteIntent(raw: unknown): PartnerAiRouteIntent | null {
  const v = String(raw ?? '').trim()
  return (ROUTE_INTENTS as readonly string[]).includes(v) ? (v as PartnerAiRouteIntent) : null
}

export function parsePartnerAiWidgetIntent(raw: unknown): PartnerAiWidgetIntent | null {
  const v = String(raw ?? '').trim()
  if (v === 'context_reply' || v === 'clarify' || v === 'product_search') return v
  return null
}

export function parsePartnerAiSalesStage(raw: unknown): PartnerAiSalesStage | null {
  const v = String(raw ?? '').trim()
  return (SALES_STAGES as readonly string[]).includes(v) ? (v as PartnerAiSalesStage) : null
}

export function parsePartnerAiCtaStrategy(raw: unknown): PartnerAiCtaStrategy | null {
  const v = String(raw ?? '').trim()
  return (CTA_STRATEGIES as readonly string[]).includes(v) ? (v as PartnerAiCtaStrategy) : null
}

export function legacyWidgetIntentToRouteIntent(intent: PartnerAiWidgetIntent): PartnerAiRouteIntent {
  if (intent === 'context_reply') return 'follow_up_current_product'
  if (intent === 'product_search') return 'new_product_search'
  return 'clarify'
}

export function routeIntentToLegacyWidgetIntent(intent: PartnerAiRouteIntent): PartnerAiWidgetIntent {
  if (intent === 'clarify' || intent === 'pause_or_close') return 'clarify'
  if (
    intent === 'follow_up_current_product' ||
    intent === 'explicit_sku_consult' ||
    intent === 'policy_or_order_support' ||
    intent === 'purchase_or_order'
  ) {
    return 'context_reply'
  }
  return 'product_search'
}

export function createPartnerAiRouteDecision(
  intent: PartnerAiRouteIntent,
  input?: {
    confidence?: number
    category?: string | null
    reason?: string | null
    source?: PartnerAiRouteSource
    salesStage?: PartnerAiSalesStage | null
    ctaStrategy?: PartnerAiCtaStrategy | null
  }
): PartnerAiRouteDecision {
  const defaults = defaultSalesConversionForIntent(intent)
  return {
    intent,
    confidence: Math.max(0, Math.min(1, input?.confidence ?? 1)),
    category: input?.category ?? null,
    reason: input?.reason ?? null,
    source: input?.source ?? 'hard_rule',
    salesStage: input?.salesStage ?? defaults.salesStage,
    ctaStrategy: input?.ctaStrategy ?? defaults.ctaStrategy,
  }
}

export function defaultSalesConversionForIntent(intent: PartnerAiRouteIntent): {
  salesStage: PartnerAiSalesStage
  ctaStrategy: PartnerAiCtaStrategy
} {
  if (intent === 'purchase_or_order') return { salesStage: 'purchase_ready', ctaStrategy: 'buy_now' }
  if (intent === 'policy_or_order_support') return { salesStage: 'post_purchase_support', ctaStrategy: 'no_cta' }
  if (intent === 'clarify' || intent === 'pause_or_close') return { salesStage: 'browsing', ctaStrategy: 'no_cta' }
  if (intent === 'new_product_search' || intent === 'similar_alternatives') {
    return { salesStage: 'browsing', ctaStrategy: 'soft_explore' }
  }
  return { salesStage: 'considering', ctaStrategy: 'fit_question' }
}

export function parsePartnerAiRouteDecision(raw: unknown): PartnerAiRouteDecision | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const nested = o.partner_ai_route_decision
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    const n = nested as Record<string, unknown>
    const intent = parsePartnerAiRouteIntent(n.intent)
    if (intent) {
      return createPartnerAiRouteDecision(intent, {
        confidence: typeof n.confidence === 'number' ? n.confidence : Number(n.confidence ?? 1),
        category: typeof n.category === 'string' ? n.category : null,
        reason: typeof n.reason === 'string' ? n.reason : null,
        source:
          n.source === 'hard_rule' || n.source === 'ai_classifier' || n.source === 'fallback'
            ? n.source
            : 'fallback',
        salesStage: parsePartnerAiSalesStage(n.sales_stage ?? n.salesStage),
        ctaStrategy: parsePartnerAiCtaStrategy(n.cta_strategy ?? n.ctaStrategy),
      })
    }
  }

  const directIntent = parsePartnerAiRouteIntent(o.partner_ai_route_intent)
  if (directIntent) {
    return createPartnerAiRouteDecision(directIntent, {
      source: 'fallback',
      salesStage: parsePartnerAiSalesStage(o.partner_ai_sales_stage),
      ctaStrategy: parsePartnerAiCtaStrategy(o.partner_ai_cta_strategy),
    })
  }

  const legacy = parsePartnerAiWidgetIntent(o.partner_ai_widget_intent)
  if (legacy) {
    return createPartnerAiRouteDecision(legacyWidgetIntentToRouteIntent(legacy), {
      source: 'fallback',
      reason: `legacy:${legacy}`,
    })
  }

  return null
}

/**
 * Ý định **không** phải tư vấn đúng 1 SKU — thắng `page_context` / thẻ «Tư vấn».
 * Chính sách, tìm mới, mẫu khác, chốt/đóng: không cô lập 1 dòng kho.
 */
export function partnerAiIntentYieldsCardConsultIsolation(
  intent: PartnerAiRouteIntent | null
): boolean {
  return (
    intent === 'new_product_search' ||
    intent === 'similar_alternatives' ||
    intent === 'policy_or_order_support' ||
    intent === 'purchase_or_order' ||
    intent === 'pause_or_close' ||
    intent === 'clarify'
  )
}

/** Chỉ các nhánh nghiệp vụ sản phẩm mới được phép đọc SKU/page_context và dựng catalog context. */
export function partnerAiIntentAllowsProductContext(
  intent: PartnerAiRouteIntent | null
): boolean {
  return (
    intent === 'card_consult_isolated' ||
    intent === 'explicit_sku_consult' ||
    intent === 'follow_up_current_product' ||
    intent === 'new_product_search' ||
    intent === 'similar_alternatives' ||
    intent === 'purchase_or_order'
  )
}

/** Hợp nhất classifier + hard rule thành route cuối trước khi bất kỳ nhánh nào đọc catalog/page_context. */
export function resolvePartnerAiFinalRouteDecision(input: {
  classified: PartnerAiRouteDecision | null
  orderStatusAsk: boolean
  policyAsk: boolean
  followUpHeuristic: boolean
  /** Mã mẫu trần hoặc mã kế thừa. Chỉ thay `clarify` / classifier lỗi. Nhánh khác giữ nguyên. */
  explicitProductSku?: string | null
  /** Mã SP gắn sẵn từ `page_context` (bấm chip trang SP / gửi kèm ngữ cảnh SP). Chỉ thay `clarify` / classifier lỗi. */
  anchoredPageContextSku?: string | null
}): PartnerAiRouteDecision {
  if (input.orderStatusAsk || input.policyAsk) {
    return createPartnerAiRouteDecision('policy_or_order_support', {
      source: 'hard_rule',
      reason: input.orderStatusAsk ? 'order_status_lookup' : 'shop_policy_ask',
      confidence: 1,
    })
  }
  const explicitProductSku = input.explicitProductSku?.trim()
  const classifiedIntent = input.classified?.intent ?? null
  if (explicitProductSku && (classifiedIntent === null || classifiedIntent === 'clarify')) {
    return createPartnerAiRouteDecision('explicit_sku_consult', {
      source: 'hard_rule',
      reason: 'bare_product_sku',
      category: explicitProductSku,
      confidence: 1,
    })
  }
  const anchoredPageContextSku = input.anchoredPageContextSku?.trim()
  if (anchoredPageContextSku && (classifiedIntent === null || classifiedIntent === 'clarify')) {
    return createPartnerAiRouteDecision('explicit_sku_consult', {
      source: 'hard_rule',
      reason: 'page_context_sku',
      category: anchoredPageContextSku,
      confidence: 1,
    })
  }
  if (input.classified) return input.classified
  return createPartnerAiRouteDecision(
    input.followUpHeuristic ? 'follow_up_current_product' : 'clarify',
    {
      source: 'fallback',
      reason: 'classifier_unavailable',
      confidence: 0.5,
    }
  )
}

/**
 * Neo thẻ «Tư vấn» chỉ khi khách đang hỏi tiếp đúng SP đó.
 * Ý chính sách / tìm mới / mẫu khác không bị `page_context` cũ đè thành cô lập 1 SKU.
 */
export function partnerAiShouldIsolateProductCardConsult(input: {
  rawIsProductCardConsult: boolean
  routeIntent: PartnerAiRouteIntent | null
}): boolean {
  if (!input.rawIsProductCardConsult) return false
  if (partnerAiIntentYieldsCardConsultIsolation(input.routeIntent)) return false
  return true
}

export function partnerAiRouteDecisionToPayload(
  decision: PartnerAiRouteDecision
): Record<string, unknown> {
  return {
    partner_ai_route_intent: decision.intent,
    partner_ai_sales_stage: decision.salesStage,
    partner_ai_cta_strategy: decision.ctaStrategy,
    partner_ai_route_decision: {
      intent: decision.intent,
      confidence: decision.confidence,
      category: decision.category ?? null,
      reason: decision.reason ?? null,
      source: decision.source,
      sales_stage: decision.salesStage,
      cta_strategy: decision.ctaStrategy,
    },
    partner_ai_widget_intent: routeIntentToLegacyWidgetIntent(decision.intent),
  }
}

