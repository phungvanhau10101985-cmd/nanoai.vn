import type { Database, Json } from '@/types/database.types'
import {
  fetchCustomerCareConversationByIdPg,
  fetchCustomerCareMessageByIdPg,
  fetchInboundTailForPartnerAiJobPg,
  hasAutoOutboundAfterTriggerPg,
  hasHumanOutboundAfterTriggerPg,
  hasPartnerAiMaterialImageForJobPg,
} from '@/lib/db/customer-care-pg'
import { fetchMessagingPartnerAiSettingsFullFromPg } from '@/lib/db/messaging-partner-ai-settings-pg'
import {
  claimPartnerAiJobProcessingPg,
  fetchPendingJobsDueFromPg,
  partnerAiJobIsStillProcessingPg,
  updatePartnerAiJobStatusPg,
} from '@/lib/db/messaging-partner-ai-jobs-pg'
import { withPausedAiWrite } from '@/lib/ai/ai-run-alert'
import { isPgConfigured } from '@/lib/db/pool'
import { latestInboundTextForPartnerAi } from '@/lib/messaging/guest-chat-image'
import { sanitizeFashionSizeWeightMessageForCustomer } from '@/lib/messaging/fashion-size-weight-units'
import {
  rewriteShoeHeightWeightFitQuestion,
  sanitizeFashionFitQuestionForBag,
  stripAlreadyKnownFitQuestions,
} from '@/lib/messaging/partner-ai-fit-question'
import { customerAnswersFitPartly, dropHeldFitQuestion } from '@/lib/messaging/partner-ai-thread-product'
import { finalizeProductMeasureReply } from '@/lib/messaging/partner-ai-shop-answer-rules'
import { finalizeOrderRequestReply } from '@/lib/messaging/partner-ai-order-request'
import { finalizeOrderPhoneAsk } from '@/lib/messaging/partner-ai-order-phone-ask'
import { planProductListReply } from '@/lib/messaging/partner-ai-product-list-run'
import { photoMatchedByShape, shapeMatchOpening } from '@/lib/messaging/partner-ai-shop-photo'
import { finalizeOrderPlacedReply } from '@/lib/messaging/partner-ai-order-placed'
import { dropUnreachableShopDial } from '@/lib/messaging/partner-ai-shop-unreachable'
import { zaloContactFromShopGuidance } from '@/lib/messaging/partner-ai-phone-lead'
import { withShopWebPrice } from '@/lib/messaging/partner-ai-shop-policy-run'
import { failOrRetryPartnerAiJob, isRetriedPartnerAiJob } from '@/lib/messaging/partner-ai-job-retry'
import { withPhoneOrderOfferNote } from '@/lib/messaging/partner-ai-web-member'
import { withBuyOnWebLine } from '@/lib/messaging/partner-ai-buy-on-web'
import { withTriggerInTail } from '@/lib/messaging/partner-ai-inbound-tail'
import { releaseStaffHold } from '@/lib/messaging/partner-ai-staff-hold-run'
import { fixStaffShippingReply } from '@/lib/messaging/partner-ai-staff-words'
import { appendMissingLinks, dropUnfoundedPromises } from '@/lib/messaging/partner-ai-shop-policy'
import { kickShopAdminEmailRetry } from '@/lib/messaging/partner-shop-admin-email'
import { rewriteInChatOrderClaim } from '@/lib/messaging/partner-ai-web-checkout'
import { finalizeDepositReply } from '@/lib/messaging/partner-ai-deposit-amount'
import { finalizeWashCareReply } from '@/lib/messaging/partner-ai-wash-care'
import {
  appendNoReturnSizeNotice,
  applyCustomerAddress,
  rewriteReadyStockClaim,
} from '@/lib/messaging/partner-ai-reply-consistency'
import {
  dropRepeatedUsualSizeQuestion,
  finalizeFashionSizeCustomerMessage,
} from '@/lib/messaging/fashion-size-recommendation'
import {
  customerRequiresCombinationLock,
  inboundTextLooksLikeShopPolicyAsk,
  inventoryTextHasCombinationLock,
  sanitizePolicyReplyFacts,
} from '@/lib/messaging/partner-ai-purchase-intent'
import {
  buildPartnerAiContext,
  deepseekPartnerChat,
  rawPayloadIsProductCardConsult,
  type DeepseekPartnerChatResult,
} from '@/lib/messaging/partner-ai-llm'
import {
  promptWithRescannedInfo,
  replyMissesProductInfo,
  type ChatSourceRescan,
} from '@/lib/messaging/product-source-info/chat-rescan'
import { prefetchProductSource, rescanProductSourceWithin } from '@/lib/messaging/product-source-info/rescan'
import { formatProductSourceInfoForPrompt } from '@/lib/messaging/product-source-info/source-info'
import {
  fetchGuestGenderForPartnerConsultCachePg,
  fetchSafeSkuIsolatedProductConsultCacheFromPg,
  upsertSafeSkuIsolatedProductConsultCachePg,
} from '@/lib/db/partner-product-consult-cache-pg'
import {
  deliverAutomatedPartnerMessage,
  deliverPartnerMaterialImageFollowup,
} from '@/lib/messaging/partner-ai-deliver'
import { generateInventoryMaterialDetailFollowupById } from '@/lib/messaging/partner-inventory-material-detail-image'
import { getPublicAppUrlForServer } from '@/lib/auth/public-app-url'
import {
  absoluteSharedFeatureHref,
  isFeatureChatPause,
  resolveSharedFeatureOpen,
  resolveStudyHelpMenu,
} from '@/lib/hub-chat/shared-feature-open'
import {
  composeItFeatureConsultMessage,
  loadItFeatureProductContext,
  loadItFeatureProducts,
} from '@/lib/messaging/partner-ai-it-feature-product'
import { enforceConfiguredGenderAddressing } from '@/lib/messaging/partner-ai-gender-addressing'
import type { PartnerAiProductCard } from '@/lib/messaging/partner-ai-product-cards'
import { enrichPartnerAiProductCardsWithInventoryVideoFromPg } from '@/lib/messaging/partner-ai-product-cards-enrich-pg'
import {
  clampProductCardsToLastConsultedRow,
  partnerAiProductCardFromInventoryRow,
} from '@/lib/messaging/partner-ai-followup-product-cards-clamp'
import { parsePartnerAiLlmStructured } from '@/lib/messaging/partner-ai-product-cards'
import { insertPartnerAiTokenUsage } from '@/lib/messaging/partner-ai-token-usage'
import { resolveDeepSeekChatModel } from '@/lib/deepseek-api'
import { DEFAULT_WEB_LOCALE, normalizeWebLocale, type WebLocale } from '@/lib/i18n/config'
import { getDictionary } from '@/lib/i18n/dictionaries'
import {
  parsePartnerAiRouteDecision,
  partnerAiIntentAllowsProductContext,
} from '@/lib/messaging/partner-ai-intent-router'

type InvRow = Database['public']['Tables']['messaging_partner_inventory']['Row']
type TriggerRawForVisionRepick = { vision_selected_inventory_id?: string }
type TriggerRawWithVisionSelectedAt = { vision_selected_at?: string }

function sanitizeFashionPartnerAiMessage(
  message: string,
  row: InvRow | null | undefined,
  isFashionPartner: boolean
): string {
  let out = sanitizeFashionFitQuestionForBag(message, row)
  out = rewriteShoeHeightWeightFitQuestion(out, row)
  if (isFashionPartner) out = sanitizeFashionSizeWeightMessageForCustomer(out)
  return out
}

/** Quét lại trang nguồn rồi hỏi AI lần nữa. Không lấy được gì hoặc quá hạn thì null, giữ câu trả lời đầu. */
async function answerAfterSourceRescan(input: {
  partnerId: string
  system: string
  user: string
  question: string
  rescan: ChatSourceRescan
  telemetry: { feature: string; userId: string | null }
}): Promise<(DeepseekPartnerChatResult & { text: string }) | null> {
  try {
    const info = await rescanProductSourceWithin({
      partnerId: input.partnerId,
      inventoryId: input.rescan.inventoryId,
      url: input.rescan.url,
    })
    const block = info ? formatProductSourceInfoForPrompt(info, input.question) : ''
    if (!block || block === input.rescan.currentBlock) return null
    const again = await deepseekPartnerChat(
      input.system,
      promptWithRescannedInfo(input.user, input.rescan, block),
      input.telemetry
    )
    return again.error || !again.text ? null : { ...again, text: again.text }
  } catch (e) {
    console.warn('[partner-ai-run-jobs] source rescan', e)
    return null
  }
}

/** Lỗi mạng hoặc phản hồi rỗng thì gọi lại một lần, để khách không bị bỏ trống. */
function isTransientPartnerLlmError(error: string): boolean {
  return /fetch failed|properties of null|Empty model output|Unexpected (?:end|token)|timeout|ECONN|socket/i.test(error)
}

function hasVisionRepickSelection(raw: Json | null | undefined): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const sid = (raw as TriggerRawForVisionRepick).vision_selected_inventory_id
  return typeof sid === 'string' && sid.trim().length > 0
}

function getVisionSelectedAtEpochMs(raw: Json | null | undefined): number | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const v = (raw as TriggerRawWithVisionSelectedAt).vision_selected_at
  const s = typeof v === 'string' ? v.trim() : ''
  if (!s) return null
  const ms = Date.parse(s)
  return Number.isFinite(ms) ? ms : null
}

function uiLocaleFromConversationMetadata(metadata: Json | null | undefined): string | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null
  const v = (metadata as { ui_locale?: unknown }).ui_locale
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, 24) : null
}

async function setPartnerAiJobStatus(
  jobId: string,
  patch: { status: Database['public']['Tables']['messaging_partner_ai_jobs']['Row']['status']; error?: string | null }
) {
  if (!isPgConfigured()) return
  const ok = await updatePartnerAiJobStatusPg(jobId, {
    status: patch.status,
    error: patch.error ?? null,
  })
  if (!ok) {
    console.warn('[partner-ai-run-jobs] update job status failed', jobId)
  }
}

async function resolveHumanOutboundAfterTrigger(conversationId: string, triggerAtIso: string): Promise<boolean> {
  if (!isPgConfigured()) return false
  const v = await hasHumanOutboundAfterTriggerPg(conversationId, triggerAtIso)
  return v === true
}

async function resolveAutoOutboundAfterTrigger(
  conversationId: string,
  triggerAtIso: string,
  triggerMessageId?: string | null
): Promise<boolean> {
  if (!isPgConfigured()) return false
  const v = await hasAutoOutboundAfterTriggerPg(conversationId, triggerAtIso, triggerMessageId)
  return v === true
}

async function runMessagingPartnerAiJobBatchUsingPg(
  limit: number
): Promise<{ claimed: number; completed: number; skipped: number; failed: number } | null> {
  const nowIso = new Date().toISOString()
  const jobs = await fetchPendingJobsDueFromPg(nowIso, limit)
  if (jobs === null) return null
  if (!jobs.length) return { claimed: 0, completed: 0, skipped: 0, failed: 0 }

  let completed = 0
  let skipped = 0
  let failed = 0

  for (const job of jobs) {
    const locked = await claimPartnerAiJobProcessingPg(job.id)
    if (!locked) {
      skipped += 1
      continue
    }

    try {
      const triggerFull = await fetchCustomerCareMessageByIdPg(job.trigger_message_id)
      if (!triggerFull) {
        await setPartnerAiJobStatus(job.id, { status: 'failed', error: 'Trigger message missing' })
        failed += 1
        continue
      }

      const triggerAt = triggerFull.created_at
      let inboundForAi = latestInboundTextForPartnerAi(triggerFull.body, triggerFull.raw_payload)
      let effectiveTriggerRawPayloadForAi = triggerFull.raw_payload
      const triggerRoute = parsePartnerAiRouteDecision(triggerFull.raw_payload)
      const allowProductCardTailOverride = partnerAiIntentAllowsProductContext(
        triggerRoute?.intent ?? null
      )
      const inboundTail = withTriggerInTail(await fetchInboundTailForPartnerAiJobPg(job.conversation_id, triggerAt), {
        id: job.trigger_message_id,
        body: triggerFull.body,
        raw_payload: triggerFull.raw_payload,
      })
      if (inboundTail && inboundTail.length > 0) {
        let latestProductCardConsultTail: (typeof inboundTail)[number] | null = null
        for (let i = inboundTail.length - 1; i >= 0; i--) {
          if (rawPayloadIsProductCardConsult(inboundTail[i].raw_payload)) {
            latestProductCardConsultTail = inboundTail[i]
            break
          }
        }
        const parts = inboundTail
          .map((row) => latestInboundTextForPartnerAi(row.body, row.raw_payload))
          .map((s) => s.trim())
          .filter((s) => s.length > 0)
        if (latestProductCardConsultTail && allowProductCardTailOverride) {
          inboundForAi = latestInboundTextForPartnerAi(
            latestProductCardConsultTail.body,
            latestProductCardConsultTail.raw_payload
          ).trim()
          effectiveTriggerRawPayloadForAi = latestProductCardConsultTail.raw_payload
        } else if (parts.length > 0) {
          inboundForAi = parts.join('\n\n')
        }
      }
      const allowRepeatedReplyForVisionPick = hasVisionRepickSelection(triggerFull.raw_payload)
      const visionSelectedAtMs = getVisionSelectedAtEpochMs(triggerFull.raw_payload)
      const jobCreatedAtMs = Date.parse(String(job.created_at ?? ''))
      if (
        allowRepeatedReplyForVisionPick &&
        visionSelectedAtMs !== null &&
        Number.isFinite(jobCreatedAtMs) &&
        jobCreatedAtMs + 30_000 < visionSelectedAtMs
      ) {
        await setPartnerAiJobStatus(job.id, { status: 'cancelled', error: null })
        skipped += 1
        continue
      }

      const hasHuman = await resolveHumanOutboundAfterTrigger(job.conversation_id, triggerAt)
      if (hasHuman) {
        await setPartnerAiJobStatus(job.id, { status: 'cancelled', error: null })
        skipped += 1
        continue
      }

      if (!allowRepeatedReplyForVisionPick) {
        const hasAuto = await resolveAutoOutboundAfterTrigger(
          job.conversation_id,
          triggerAt,
          job.trigger_message_id
        )
        if (hasAuto) {
          await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
          completed += 1
          continue
        }
      }

      const conv = await fetchCustomerCareConversationByIdPg(job.conversation_id)
      if (!conv) {
        await setPartnerAiJobStatus(job.id, { status: 'failed', error: 'Conversation missing' })
        failed += 1
        continue
      }

      const settings = await fetchMessagingPartnerAiSettingsFullFromPg(job.partner_id)

      if (!settings?.enabled) {
        await setPartnerAiJobStatus(job.id, { status: 'cancelled', error: null })
        skipped += 1
        continue
      }
      /** Nhường nhân viên đủ 10 phút mà chưa ai trả lời: cho tin đi lại đúng luồng từ đầu. */
      if (
        await releaseStaffHold(
          { partnerId: job.partner_id, conversationId: job.conversation_id, messageId: job.trigger_message_id },
          triggerFull.raw_payload
        )
      ) {
        await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
        completed += 1
        continue
      }
      const convUiLoc = normalizeWebLocale(uiLocaleFromConversationMetadata(conv.metadata))
      const configuredGender = await fetchGuestGenderForPartnerConsultCachePg(conv.linked_user_id)

      const cacheUiLocale: WebLocale = convUiLoc ?? DEFAULT_WEB_LOCALE

      const listRoute = parsePartnerAiRouteDecision(effectiveTriggerRawPayloadForAi)
      const productList =
        cacheUiLocale === 'vi' &&
        !hasVisionRepickSelection(effectiveTriggerRawPayloadForAi) &&
        !rawPayloadIsProductCardConsult(effectiveTriggerRawPayloadForAi)
          ? await planProductListReply({
              partnerId: job.partner_id,
              conversationId: job.conversation_id,
              messageId: job.trigger_message_id,
              text: inboundForAi,
              rawPayload: effectiveTriggerRawPayloadForAi,
              intent: listRoute?.intent ?? null,
              profileGender: configuredGender,
            })
          : null
      if (productList && listRoute) {
        if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
          skipped += 1
          continue
        }
        const similar = listRoute.intent === 'similar_alternatives'
        const listBody = rewriteReadyStockClaim(
          rewriteInChatOrderClaim(productList.message, settings),
          settings.product_consultation_context
        )
        const dList = await deliverAutomatedPartnerMessage({
          conversation: conv,
          settings,
          body: configuredGender
            ? enforceConfiguredGenderAddressing(listBody, configuredGender)
            : applyCustomerAddress(listBody, productList.address),
          rawPayload: {
            source: similar ? 'similar_catalog_template' : 'product_search_template',
            trigger_message_id: job.trigger_message_id,
            model: null,
            usage: null,
            ai_product_cards: await enrichPartnerAiProductCardsWithInventoryVideoFromPg(
              job.partner_id,
              productList.rows
                .map((row) => partnerAiProductCardFromInventoryRow(row))
                .filter((c): c is PartnerAiProductCard => Boolean(c))
            ),
            product_list: productList.note,
            partner_ai_route_intent: listRoute.intent,
            partner_ai_sales_stage: listRoute.salesStage,
            partner_ai_cta_strategy: listRoute.ctaStrategy,
            partner_ai_pipeline_branch: similar ? 'similar_alternatives_catalog' : 'new_product_search_template',
          } as unknown as Json,
          materialDetailFollowup: null,
          realUseFollowup: null,
          shouldContinue: async () => (await partnerAiJobIsStillProcessingPg(job.id)) !== false,
        })
        if (dList.cancelled) {
          skipped += 1
        } else if (dList.error) {
          await failOrRetryPartnerAiJob(job, dList.error)
          failed += 1
        } else {
          await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
          completed += 1
        }
        continue
      }

      const {
        system,
        user,
        materialDetailFollowup,
        materialDetailImageRequest,
        realUseFollowup,
        useLastConsultedContext,
        lastConsultedRow,
        similarCatalogVersusLastConsulted,
        clarifyShoppingIntent,
        forceSingleRowContextReply,
        inboundAnchoredProductConsultBranch,
        inboundAnchoredConsultRow,
        inboundPageSkuMissImageSimilarFallback,
        similarAlternativesTemplateInventoryRows,
        newProductSearchTemplateInventoryRows,
        partnerAiRouteIntent,
        partnerAiSalesStage,
        partnerAiCtaStrategy,
        specificAnglePhotoRequest,
        specificAnglePhotoTemplateInventoryRows,
        isFashionPartner,
        isItPartner,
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
        sourceRescan,
        sourcePrefetch,
      } = await buildPartnerAiContext(
        job.partner_id,
        job.conversation_id,
        settings,
        inboundForAi,
        effectiveTriggerRawPayloadForAi,
        {
          channel: conv.channel as string | null | undefined,
          uiLocale: convUiLoc,
          landingSourceUrl: triggerFull.landing_source_url,
        }
      )

      /** Biết khách quan tâm sản phẩm nào là quét sẵn ngay, khách hỏi kỹ thì đã có dữ liệu. */
      if (sourcePrefetch) {
        prefetchProductSource({ partnerId: job.partner_id, inventoryId: sourcePrefetch.inventoryId, url: sourcePrefetch.url })
      }

      if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
        skipped += 1
        continue
      }

      if (isItPartner && partnerAiRouteIntent !== 'policy_or_order_support') {
        if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
          skipped += 1
          continue
        }
        const dict = getDictionary(cacheUiLocale)
        const shared = resolveSharedFeatureOpen(inboundForAi, cacheUiLocale)
        const study = shared ? null : resolveStudyHelpMenu(inboundForAi, cacheUiLocale)
        let featureBody = dict.partnerGuestChat.itFeatureLinkClarify
        let featureOpen: {
          kind: 'feature_page' | 'hub'
          href: string
          label: string
          button_label: string
        } | null = null
        let featureOpens: Array<{
          kind: 'feature_page' | 'hub'
          href: string
          label: string
          button_label: string
        }> | null = null
        if (shared) {
          featureBody = shared.message
          featureOpen = {
            kind: shared.open.kind,
            href: absoluteSharedFeatureHref(shared.open.href, getPublicAppUrlForServer()),
            label: shared.open.label,
            button_label: shared.open.buttonLabel,
          }
        } else if (study) {
          featureBody = study.message
          const origin = getPublicAppUrlForServer()
          featureOpens = study.opens.map((open) => ({
            kind: open.kind,
            href: absoluteSharedFeatureHref(open.href, origin),
            label: open.label,
            button_label: open.buttonLabel,
          }))
        } else if (isFeatureChatPause(inboundForAi)) {
          featureBody = dict.partnerGuestChat.itFeatureLinkPause
        }
        const product = featureOpen
          ? await loadItFeatureProductContext({
              partnerId: job.partner_id,
              conversationId: job.conversation_id,
              sourceMessageId: job.trigger_message_id,
              href: featureOpen.href,
            })
          : null
        const studyProducts = featureOpens?.length
          ? await loadItFeatureProducts({
              partnerId: job.partner_id,
              conversationId: job.conversation_id,
              sourceMessageId: job.trigger_message_id,
              hrefs: featureOpens.map((open) => open.href),
            })
          : []
        const consultBody = composeItFeatureConsultMessage({
          products: product ? [product] : studyProducts,
          fallback: featureBody,
          many: Boolean(featureOpens?.length),
          copy: {
            includes: dict.partnerGuestChat.itFeatureConsultIncludes,
            tap: dict.partnerGuestChat.itFeatureConsultTap,
          },
        })
        const rawFeatureLink = {
          source: 'it_feature_link',
          trigger_message_id: job.trigger_message_id,
          model: null,
          usage: null,
          ai_product_cards: [],
          ...(product ? { feature_product: product } : {}),
          ...(featureOpen ? { feature_open: featureOpen } : {}),
          ...(featureOpens ? { feature_opens: featureOpens } : {}),
          ...(partnerAiRouteIntent ? { partner_ai_route_intent: partnerAiRouteIntent } : {}),
          ...(partnerAiSalesStage ? { partner_ai_sales_stage: partnerAiSalesStage } : {}),
          ...(partnerAiCtaStrategy ? { partner_ai_cta_strategy: partnerAiCtaStrategy } : {}),
          partner_ai_pipeline_branch: 'it_feature_link' as const,
        } as unknown as Json
        const dFeature = await deliverAutomatedPartnerMessage({
          conversation: conv,
          settings,
          body: enforceConfiguredGenderAddressing(consultBody, configuredGender),
          rawPayload: rawFeatureLink,
          materialDetailFollowup: null,
          realUseFollowup: null,
        })
        if (dFeature.error) {
          await failOrRetryPartnerAiJob(job, dFeature.error)
          failed += 1
        } else {
          await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
          completed += 1
        }
        continue
      }

      if (
        !clarifyShoppingIntent &&
        specificAnglePhotoRequest &&
        specificAnglePhotoTemplateInventoryRows &&
        specificAnglePhotoTemplateInventoryRows.length > 0 &&
        !materialDetailFollowup &&
        !realUseFollowup
      ) {
        if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
          skipped += 1
          continue
        }
        const dict = getDictionary(cacheUiLocale)
        const cards = specificAnglePhotoTemplateInventoryRows
          .map((row) => partnerAiProductCardFromInventoryRow(row))
          .filter((c): c is PartnerAiProductCard => Boolean(c))
        const productsTemplate = await enrichPartnerAiProductCardsWithInventoryVideoFromPg(job.partner_id, cards)
        const rawAnglePhotoTemplate = {
          source: 'photo_angle_detail_template',
          trigger_message_id: job.trigger_message_id,
          model: null,
          usage: null,
          ai_product_cards: productsTemplate,
          ...(partnerAiRouteIntent ? { partner_ai_route_intent: partnerAiRouteIntent } : {}),
          ...(partnerAiSalesStage ? { partner_ai_sales_stage: partnerAiSalesStage } : {}),
          ...(partnerAiCtaStrategy ? { partner_ai_cta_strategy: partnerAiCtaStrategy } : {}),
          partner_ai_pipeline_branch: 'photo_angle_detail_template' as const,
        } as unknown as Json
        const dTpl = await deliverAutomatedPartnerMessage({
          conversation: conv,
          settings,
          body: enforceConfiguredGenderAddressing(
            dict.partnerGuestChat.photoAngleDetailTemplateMessage,
            configuredGender
          ),
          rawPayload: rawAnglePhotoTemplate,
          materialDetailFollowup: null,
          realUseFollowup: null,
        })
        if (dTpl.error) {
          await failOrRetryPartnerAiJob(job, dTpl.error)
          failed += 1
        } else {
          await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
          completed += 1
        }
        continue
      }

      if (
        !clarifyShoppingIntent &&
        similarAlternativesTemplateInventoryRows &&
        similarAlternativesTemplateInventoryRows.length > 0 &&
        !materialDetailFollowup &&
        !realUseFollowup
      ) {
        if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
          skipped += 1
          continue
        }
        const dict = getDictionary(cacheUiLocale)
        const requiredLock = customerRequiresCombinationLock(inboundForAi)
        const rowsHaveLock = similarAlternativesTemplateInventoryRows.some((row) =>
          inventoryTextHasCombinationLock(
            [row.name, row.description, row.material_note, row.consult_note].filter(Boolean).join(' ')
          )
        )
        const similarMiss = requiredLock && !rowsHaveLock
        const cards = similarMiss
          ? []
          : similarAlternativesTemplateInventoryRows
              .map((row) => partnerAiProductCardFromInventoryRow(row))
              .filter((c): c is PartnerAiProductCard => Boolean(c))
        const productsTemplate = await enrichPartnerAiProductCardsWithInventoryVideoFromPg(job.partner_id, cards)
        const rawSimilarTemplate = {
          source: similarMiss ? 'similar_catalog_constraint_miss' : 'similar_catalog_template',
          trigger_message_id: job.trigger_message_id,
          model: null,
          usage: null,
          ai_product_cards: productsTemplate,
          ...(partnerAiRouteIntent ? { partner_ai_route_intent: partnerAiRouteIntent } : {}),
          ...(partnerAiSalesStage ? { partner_ai_sales_stage: partnerAiSalesStage } : {}),
          ...(partnerAiCtaStrategy ? { partner_ai_cta_strategy: partnerAiCtaStrategy } : {}),
          partner_ai_pipeline_branch: 'similar_alternatives_catalog' as const,
        } as unknown as Json
        const dTpl = await deliverAutomatedPartnerMessage({
          conversation: conv,
          settings,
          body: enforceConfiguredGenderAddressing(
            similarMiss
              ? dict.partnerGuestChat.similarConstraintMissMessage
              : dict.partnerGuestChat.similarAlternativesTemplateMessage,
            configuredGender
          ),
          rawPayload: rawSimilarTemplate,
          materialDetailFollowup: null,
          realUseFollowup: null,
        })
        if (dTpl.error) {
          await failOrRetryPartnerAiJob(job, dTpl.error)
          failed += 1
        } else {
          await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
          completed += 1
        }
        continue
      }

      if (
        !clarifyShoppingIntent &&
        partnerAiRouteIntent === 'new_product_search' &&
        newProductSearchTemplateInventoryRows &&
        newProductSearchTemplateInventoryRows.length > 0 &&
        !materialDetailFollowup &&
        !realUseFollowup
      ) {
        if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
          skipped += 1
          continue
        }
        const dict = getDictionary(cacheUiLocale)
        const cards = newProductSearchTemplateInventoryRows
          .map((row) => partnerAiProductCardFromInventoryRow(row))
          .filter((c): c is PartnerAiProductCard => Boolean(c))
        const productsTemplate = await enrichPartnerAiProductCardsWithInventoryVideoFromPg(job.partner_id, cards)
        const rawProductSearchTemplate = {
          source: 'product_search_template',
          trigger_message_id: job.trigger_message_id,
          model: null,
          usage: null,
          ai_product_cards: productsTemplate,
          ...(partnerAiRouteIntent ? { partner_ai_route_intent: partnerAiRouteIntent } : {}),
          ...(partnerAiSalesStage ? { partner_ai_sales_stage: partnerAiSalesStage } : {}),
          ...(partnerAiCtaStrategy ? { partner_ai_cta_strategy: partnerAiCtaStrategy } : {}),
          partner_ai_pipeline_branch: 'new_product_search_template' as const,
        } as unknown as Json
        const dTpl = await deliverAutomatedPartnerMessage({
          conversation: conv,
          settings,
          body: enforceConfiguredGenderAddressing(
            rewriteInChatOrderClaim(dict.partnerGuestChat.productSearchTemplateMessage, settings),
            configuredGender
          ),
          rawPayload: rawProductSearchTemplate,
          materialDetailFollowup: null,
          realUseFollowup: null,
        })
        if (dTpl.error) {
          await failOrRetryPartnerAiJob(job, dTpl.error)
          failed += 1
        } else {
          await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
          completed += 1
        }
        continue
      }

      if (
        partnerAiRouteIntent === 'card_consult_isolated' &&
        inboundAnchoredConsultRow &&
        configuredGender &&
        !shopPolicy?.volatile &&
        !staffWords &&
        !deterministicSizeRecommendation &&
        !materialDetailFollowup &&
        !realUseFollowup
      ) {
        try {
          const cached = await fetchSafeSkuIsolatedProductConsultCacheFromPg(
            job.partner_id,
            inboundAnchoredConsultRow.id,
            configuredGender,
            cacheUiLocale
          )
          if (cached?.message_text) {
            if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
              skipped += 1
              continue
            }
            let cachedCards = Array.isArray(cached.ai_product_cards)
              ? (cached.ai_product_cards as PartnerAiProductCard[])
              : []
            cachedCards = clampProductCardsToLastConsultedRow(cachedCards, inboundAnchoredConsultRow)
            if (cachedCards.length === 0) {
              const fb = partnerAiProductCardFromInventoryRow(inboundAnchoredConsultRow)
              if (fb) cachedCards = [fb]
            }
            const productsWithVideoCached = await enrichPartnerAiProductCardsWithInventoryVideoFromPg(
              job.partner_id,
              cachedCards
            )
            const rawCached = {
              source: 'ai_llm',
              trigger_message_id: job.trigger_message_id,
              model: 'safe_sku_isolated_product_consult_cache',
              usage: null,
              ai_product_cards: productsWithVideoCached,
              partner_ai_cache: {
                kind: 'sku_isolated_product_consult',
                hit: true,
                version: 'v2',
              },
              ...(partnerAiRouteIntent ? { partner_ai_route_intent: partnerAiRouteIntent } : {}),
              ...(partnerAiSalesStage ? { partner_ai_sales_stage: partnerAiSalesStage } : {}),
              ...(partnerAiCtaStrategy ? { partner_ai_cta_strategy: partnerAiCtaStrategy } : {}),
              partner_ai_pipeline_branch: partnerAiRouteIntent,
            } as unknown as Json
            const cachedClean = sanitizeFashionPartnerAiMessage(
              rewriteInChatOrderClaim(cached.message_text, settings),
              inboundAnchoredConsultRow,
              isFashionPartner
            )
            const cachedMessage = isFashionPartner
              ? rewriteReadyStockClaim(cachedClean, settings.product_consultation_context)
              : cachedClean
            const cachedBody =
              cacheUiLocale === 'vi'
                ? withBuyOnWebLine({
                    context: buyOnWeb,
                    intent: partnerAiRouteIntent,
                    text: inboundForAi,
                    message: cachedMessage,
                    cards: productsWithVideoCached,
                  }).message
                : cachedMessage
            const dCache = await deliverAutomatedPartnerMessage({
              conversation: conv,
              settings,
              body: enforceConfiguredGenderAddressing(cachedBody, configuredGender),
              rawPayload: rawCached,
              materialDetailFollowup: null,
              realUseFollowup: null,
              shouldContinue: async () => (await partnerAiJobIsStillProcessingPg(job.id)) !== false,
            })
            if (dCache.cancelled) {
              skipped += 1
            } else if (dCache.error) {
              await failOrRetryPartnerAiJob(job, dCache.error)
              failed += 1
            } else {
              await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
              completed += 1
            }
            continue
          }
        } catch (e) {
          console.warn('[partner-ai-run-jobs] safe sku isolated cache read', e)
        }
      }

      if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
        skipped += 1
        continue
      }

      const llmTelemetry = {
        feature: 'messaging-partner-ai-job',
        userId: conv.linked_user_id ?? null,
      }
      /** Lượt thử lại phải gọi AI thật, kể cả khi các lượt gọi khác đang tạm dừng vì lần lỗi trước. */
      let llm = isRetriedPartnerAiJob(job)
        ? await withPausedAiWrite(() => deepseekPartnerChat(system, user, llmTelemetry))
        : await deepseekPartnerChat(system, user, llmTelemetry)
      if (llm.error && isTransientPartnerLlmError(llm.error)) {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        llm = await deepseekPartnerChat(system, user, llmTelemetry)
      }
      if (llm.error || !llm.text) {
        await failOrRetryPartnerAiJob(job, llm.error || 'empty llm')
        failed += 1
        continue
      }

      if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
        skipped += 1
        continue
      }

      const model = llm.model?.trim() || resolveDeepSeekChatModel()
      await insertPartnerAiTokenUsage({
        partner_id: job.partner_id,
        provider: 'deepseek',
        model,
        prompt_tokens: llm.usage?.prompt_tokens ?? null,
        completion_tokens: llm.usage?.completion_tokens ?? null,
        total_tokens: llm.usage?.total_tokens ?? null,
        conversation_id: job.conversation_id,
        ai_job_id: job.id,
      })

      /** Khách hỏi điều kho chưa có: mở trang nguồn đọc thông số và chữ trên ảnh, lưu vào kho rồi trả lời lại. */
      if (sourceRescan && replyMissesProductInfo(llm.text, inboundForAi)) {
        const rescanned = await answerAfterSourceRescan({
          partnerId: job.partner_id,
          system,
          user,
          question: inboundForAi,
          rescan: sourceRescan,
          telemetry: llmTelemetry,
        })
        if (rescanned) {
          llm = rescanned
          await insertPartnerAiTokenUsage({
            partner_id: job.partner_id,
            provider: 'deepseek',
            model: rescanned.model?.trim() || model,
            prompt_tokens: rescanned.usage?.prompt_tokens ?? null,
            completion_tokens: rescanned.usage?.completion_tokens ?? null,
            total_tokens: rescanned.usage?.total_tokens ?? null,
            conversation_id: job.conversation_id,
            ai_job_id: job.id,
          })
        }
        if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
          skipped += 1
          continue
        }
      }

      // Không thêm độ trễ «đang gõ» sau khi LLM đã trả lời — API đã tốn thời gian.
      let parsed = parsePartnerAiLlmStructured(llm.text ?? '')
      if (clarifyShoppingIntent || partnerAiRouteIntent === 'policy_or_order_support') {
        parsed = { ...parsed, products: [] }
      }
      if (
        !clarifyShoppingIntent &&
        useLastConsultedContext &&
        lastConsultedRow &&
        !similarCatalogVersusLastConsulted &&
        !inboundPageSkuMissImageSimilarFallback
      ) {
        let nextProducts = parsed.products
        if (nextProducts.length > 0) {
          nextProducts = clampProductCardsToLastConsultedRow(nextProducts, lastConsultedRow)
        }
        if (nextProducts.length === 0) {
          const fb = partnerAiProductCardFromInventoryRow(lastConsultedRow)
          if (fb) nextProducts = [fb]
        }
        parsed = { ...parsed, products: nextProducts }
      }
      if (forceSingleRowContextReply) {
        let nextProducts = parsed.products
        if (lastConsultedRow) {
          nextProducts = clampProductCardsToLastConsultedRow(nextProducts, lastConsultedRow)
          if (nextProducts.length === 0) {
            const fb = partnerAiProductCardFromInventoryRow(lastConsultedRow)
            if (fb) nextProducts = [fb]
          }
        }
        if (nextProducts.length > 1) nextProducts = nextProducts.slice(0, 1)
        parsed = { ...parsed, products: nextProducts }
      }
      /** Nhánh B — neo SP từ link/payload: clamp thẻ về đúng một dòng kho, tách khỏi carousel tìm rộng. */
      if (
        !clarifyShoppingIntent &&
        partnerAiRouteIntent !== 'policy_or_order_support' &&
        inboundAnchoredProductConsultBranch &&
        inboundAnchoredConsultRow
      ) {
        let nextProducts = parsed.products
        nextProducts = clampProductCardsToLastConsultedRow(nextProducts, inboundAnchoredConsultRow)
        if (nextProducts.length === 0) {
          const fb = partnerAiProductCardFromInventoryRow(inboundAnchoredConsultRow)
          if (fb) nextProducts = [fb]
        }
        if (nextProducts.length > 1) nextProducts = nextProducts.slice(0, 1)
        parsed = { ...parsed, products: nextProducts }
      }
      const fitQuestionGuardRow =
        inboundAnchoredConsultRow ??
        (useLastConsultedContext && lastConsultedRow && !similarCatalogVersusLastConsulted
          ? lastConsultedRow
          : null)
      const finalizeAndGuardFitMessage = (rawMessage: string): string => {
        const sanitized = sanitizeFashionPartnerAiMessage(
          rewriteInChatOrderClaim(rawMessage, settings),
          fitQuestionGuardRow,
          isFashionPartner
        )
        const finalized = finalizeFashionSizeCustomerMessage(sanitized, deterministicSizeRecommendation)
        if (!isFashionPartner) return finalized
        const stripped = dropHeldFitQuestion(
          stripAlreadyKnownFitQuestions(finalized, fitQuestionGuardRow, knownCustomerFit, {
            sizes: fitProductSizes,
          }),
          fitQuestionGuardRow,
          Boolean(holdFitQuestion)
        )
        const measured = finalizeProductMeasureReply({
          message: usualSizeAlreadyAsked && !customerAnswersFitPartly(inboundForAi) ? dropRepeatedUsualSizeQuestion(stripped, inboundForAi) : stripped,
          customerText: inboundForAi,
          guidance: settings.product_consultation_context,
          row: fitQuestionGuardRow,
        })
        const cared = finalizeWashCareReply({ message: measured, care: washCare })
        const depositChecked = finalizeDepositReply({
          message: cared,
          guidance: settings.product_consultation_context,
          deposit,
          customerText: inboundForAi,
        })
        const consistent = finalizeOrderRequestReply({
          message: appendNoReturnSizeNotice(
            rewriteReadyStockClaim(
              dropUnfoundedPromises(depositChecked, {
                guidance: settings.product_consultation_context,
                staffTold: shopPolicy?.staffTold === true,
              }),
              shopPolicy?.readyStock ? null : settings.product_consultation_context
            ),
            fitProductSizes
          ),
          context: orderRequest,
          guidance: settings.product_consultation_context,
          shopDial: zaloContactFromShopGuidance(settings.product_consultation_context).dial,
        })
        return configuredGender ? consistent : applyCustomerAddress(consistent, threadCustomerAddress)
      }
      parsed = {
        ...parsed,
        message:
          partnerAiRouteIntent === 'policy_or_order_support'
            ? sanitizePolicyReplyFacts(
                finalizeAndGuardFitMessage(parsed.message),
                `${inboundForAi}\n${user}`
              )
            : finalizeAndGuardFitMessage(parsed.message),
      }
      const phoneAsk = finalizeOrderPhoneAsk(parsed.message, orderPhoneAsk)
      parsed = {
        ...parsed,
        message: dropUnreachableShopDial(
          finalizeOrderPlacedReply(
            shopPolicy?.webOffer ? withPhoneOrderOfferNote(phoneAsk.message) : phoneAsk.message,
            Boolean(orderPlaced)
          ),
          Boolean(shopUnreachable),
          zaloContactFromShopGuidance(settings.product_consultation_context).dial
        ),
        products: orderPlaced ? [] : parsed.products,
      }
      if (
        cacheUiLocale === 'vi' &&
        partnerAiRouteIntent === 'policy_or_order_support' &&
        !inboundTextLooksLikeShopPolicyAsk(inboundForAi)
      ) {
        parsed = { ...parsed, message: fixStaffShippingReply(parsed.message, staffWords) }
      }
      if (cacheUiLocale === 'vi') {
        parsed = { ...parsed, message: appendMissingLinks(parsed.message, shopPolicy?.links) }
      }
      /** Mẫu nhận ra bằng hình, chưa có mã hay tên trên ảnh: nói tên mẫu và hỏi lại cho chắc. */
      const shapeRow = inboundAnchoredConsultRow ?? lastConsultedRow
      if (
        isFashionPartner &&
        cacheUiLocale === 'vi' &&
        shapeRow &&
        !clarifyShoppingIntent &&
        partnerAiRouteIntent !== 'policy_or_order_support' &&
        !similarCatalogVersusLastConsulted &&
        photoMatchedByShape(effectiveTriggerRawPayloadForAi)
      ) {
        const opening = shapeMatchOpening(shapeRow.name, shapeRow.sku)
        if (opening) parsed = { ...parsed, message: `${opening}\n\n${parsed.message}` }
      }
      const staffPriceSku = (inboundAnchoredConsultRow ?? lastConsultedRow)?.sku
      const staffPriceCard =
        staffWords?.price?.amount && staffPriceSku && !similarCatalogVersusLastConsulted
          ? { sku: staffPriceSku, price: staffWords.price.amount }
          : null
      const toBuy =
        cacheUiLocale === 'vi'
          ? withBuyOnWebLine({
              context: buyOnWeb,
              intent: partnerAiRouteIntent,
              text: inboundForAi,
              message: parsed.message,
              cards: parsed.products,
            })
          : { message: parsed.message, cards: parsed.products }
      const productsWithVideo = await enrichPartnerAiProductCardsWithInventoryVideoFromPg(
        job.partner_id,
        withShopWebPrice(toBuy.cards, shopPolicy?.webPrice ?? staffPriceCard)
      )
      const rawLlm = {
        source: 'ai_llm',
        trigger_message_id: job.trigger_message_id,
        model,
        usage: llm.usage ?? null,
        ai_product_cards: productsWithVideo,
        ...(phoneAsk.asked ? { order_phone_asked: true } : {}),
        ...(partnerAiRouteIntent ? { partner_ai_route_intent: partnerAiRouteIntent } : {}),
        ...(partnerAiSalesStage ? { partner_ai_sales_stage: partnerAiSalesStage } : {}),
        ...(partnerAiCtaStrategy ? { partner_ai_cta_strategy: partnerAiCtaStrategy } : {}),
        ...(materialDetailImageRequest
          ? {
              partner_ai_followup_pending: {
                kind: 'material' as const,
                inventory_id: materialDetailImageRequest.inventoryId,
              },
            }
          : {}),
        ...(partnerAiRouteIntent
          ? { partner_ai_pipeline_branch: partnerAiRouteIntent }
          : inboundAnchoredProductConsultBranch
            ? { partner_ai_pipeline_branch: 'inbound_anchored_product_consult' as const }
            : inboundPageSkuMissImageSimilarFallback
              ? { partner_ai_pipeline_branch: 'page_context_image_similar_fallback' as const }
              : similarCatalogVersusLastConsulted
                ? { partner_ai_pipeline_branch: 'similar_alternatives_catalog' as const }
                : {}),
      } as unknown as Json
      if ((await partnerAiJobIsStillProcessingPg(job.id)) === false) {
        skipped += 1
        continue
      }
      const d2 = await deliverAutomatedPartnerMessage({
        conversation: conv,
        settings,
        body: enforceConfiguredGenderAddressing(toBuy.message, configuredGender),
        rawPayload: rawLlm,
        materialDetailFollowup,
        realUseFollowup,
        shouldContinue: async () => (await partnerAiJobIsStillProcessingPg(job.id)) !== false,
      })
      if (d2.cancelled) {
        skipped += 1
      } else if (d2.error) {
        await failOrRetryPartnerAiJob(job, d2.error)
        failed += 1
      } else {
        if (materialDetailImageRequest) {
          const requestedInventoryId = materialDetailImageRequest.inventoryId
          const requiredAnchorId =
            inboundAnchoredConsultRow?.id ??
            (useLastConsultedContext ? lastConsultedRow?.id ?? null : null)
          if (!requiredAnchorId || requiredAnchorId === requestedInventoryId) {
            try {
              const alreadySent = await hasPartnerAiMaterialImageForJobPg(
                job.conversation_id,
                job.id,
                requestedInventoryId
              )
              if (!alreadySent) {
                const generated = await generateInventoryMaterialDetailFollowupById(
                  job.partner_id,
                  requestedInventoryId
                )
                if (generated?.inventoryId === requestedInventoryId) {
                  const imageDelivery = await deliverPartnerMaterialImageFollowup({
                    conversation: conv,
                    followup: generated,
                    aiJobId: job.id,
                  })
                  if (imageDelivery.error) {
                    console.warn('[partner-ai-run-jobs] material image followup delivery', imageDelivery.error)
                  }
                }
              }
            } catch (e) {
              console.warn('[partner-ai-run-jobs] material image background generation', e)
            }
          } else {
            console.warn('[partner-ai-run-jobs] skipped stale material image anchor', {
              requestedInventoryId,
              requiredAnchorId,
            })
          }
        }
        await setPartnerAiJobStatus(job.id, { status: 'done', error: null })
        completed += 1
        if (
          partnerAiRouteIntent === 'card_consult_isolated' &&
          inboundAnchoredConsultRow &&
          configuredGender &&
          // Đang quét sẵn: câu này viết khi chưa có dữ liệu mới, đừng nhớ lại cho khách sau.
          !sourcePrefetch &&
          !shopPolicy?.volatile &&
          !staffWords &&
          !materialDetailFollowup &&
          !realUseFollowup &&
          productsWithVideo.length > 0
        ) {
          void upsertSafeSkuIsolatedProductConsultCachePg({
            partnerId: job.partner_id,
            inventoryId: inboundAnchoredConsultRow.id,
            gender: configuredGender,
            uiLocale: cacheUiLocale,
            messageText: parsed.message,
            aiProductCards: productsWithVideo as unknown as Json,
          })
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'unknown'
      await failOrRetryPartnerAiJob(job, msg)
      failed += 1
    }
  }

  return { claimed: jobs.length, completed, skipped, failed }
}

/** Xử lý batch job AI — chỉ Postgres (`DATABASE_URL`). */
export async function runMessagingPartnerAiJobBatch(
  limit = 12
): Promise<{ claimed: number; completed: number; skipped: number; failed: number }> {
  if (!isPgConfigured()) {
    return { claimed: 0, completed: 0, skipped: 0, failed: 0 }
  }
  kickShopAdminEmailRetry()
  try {
    const pg = await runMessagingPartnerAiJobBatchUsingPg(limit)
    if (pg !== null) return pg
  } catch (e) {
    console.warn('[partner-ai-run-jobs] PG batch failed', e)
  }
  return { claimed: 0, completed: 0, skipped: 0, failed: 0 }
}
