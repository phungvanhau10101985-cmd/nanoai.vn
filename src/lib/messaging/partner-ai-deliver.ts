import type { Database, Json } from '@/types/database.types'
import { insertMessage } from '@/lib/customer-care/conversation-service'
import { sendFacebookMessengerImageUrl, sendFacebookMessengerText } from '@/lib/customer-care/facebook-messenger'
import { sendZaloOaText } from '@/lib/customer-care/zalo-oa'
import { buildPartnerMediaPayload, partnerMediaPayloadToJson } from '@/lib/messaging/guest-chat-image'
import {
  buildMaterialDetailImageChatCaption,
  type PartnerMaterialDetailFollowup,
} from '@/lib/messaging/partner-inventory-material-detail-image'
import type { PartnerRealUseImageFollowup } from '@/lib/messaging/partner-inventory-real-use-image'
import { getFacebookSendToken, getZaloSendToken } from '@/lib/messaging/partner-channels-db'
import {
  automatedReplyNextChunkDelayMs,
  splitAutomatedReplyIntoChunks,
} from '@/lib/messaging/partner-ai-split-reply'
import { withHandoffPhoneAsk } from '@/lib/messaging/partner-ai-handoff-phone'
import { withShopReopenTime } from '@/lib/messaging/partner-ai-shop-hours-run'
import { withPartnerAiReplyContinuation } from '@/lib/messaging/partner-ai-typing-continuation'
import {
  maybeEmailCustomerOfflineShopReply,
  resolveCustomerEmailForConversation,
} from '@/lib/messaging/partner-reply-offline-customer-email'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

type SettingsRow = Database['public']['Tables']['messaging_partner_ai_settings']['Row']
type ConvRow = Database['public']['Tables']['customer_care_conversations']['Row']

function mergeAutomatedOutboundPayload(
  rawPayload: Json,
  realUseFollowup: PartnerRealUseImageFollowup | null | undefined,
  materialFollowup?: PartnerMaterialDetailFollowup | null
): Json {
  const follow = realUseFollowup ?? materialFollowup
  const inv = follow?.inventoryId?.trim()
  const url = follow?.publicUrl?.trim()
  if (!follow || !inv || !url) {
    return rawPayload
  }
  const base =
    rawPayload !== null && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? ({ ...(rawPayload as Record<string, unknown>) } as Record<string, unknown>)
      : ({} as Record<string, unknown>)
  base.partner_ai_image_followup = {
    kind: realUseFollowup ? ('real_use' as const) : ('material' as const),
    inventory_id: inv,
    ...(realUseFollowup ? { slot: realUseFollowup.slot } : {}),
  }
  return base as Json
}

function applyDisclosure(body: string, settings: SettingsRow): string {
  if (!settings.append_ai_disclosure) return body.trim()
  const s = settings.disclosure_suffix?.trim()
  if (!s) return body.trim()
  // Legacy default disclosure text should never be shown to end-users.
  if (/automated message from the shop[’']s ai assistant/i.test(s)) return body.trim()
  return `${body.trim()}\n\n${s}`
}

/** Chỉ bản tin cuối mang đủ payload (vd. thẻ SP); các bản trước bỏ `ai_product_cards` để UI không lặp. */
function rawPayloadForSplitChunk(
  full: Json,
  isLast: boolean,
  hasMoreOutbound = false,
  continuationWaitMs = 0
): Json {
  if (isLast) {
    return hasMoreOutbound
      ? withPartnerAiReplyContinuation(full, continuationWaitMs)
      : full
  }
  if (full !== null && typeof full === 'object' && !Array.isArray(full)) {
    const o = { ...(full as Record<string, unknown>) }
    delete o.ai_product_cards
    return withPartnerAiReplyContinuation(o as Json, continuationWaitMs)
  }
  return withPartnerAiReplyContinuation({} as Json, continuationWaitMs)
}

/**
 * Gửi tin outbound tự động (FAQ/AI): lưu DB, đẩy FB/Zalo nếu cần. sender_admin_id = null.
 * Nội dung dài được chia thành nhiều tin ngắt ý (widget/FB/Zalo + DB).
 */
export async function deliverAutomatedPartnerMessage(params: {
  conversation: ConvRow
  settings: SettingsRow
  body: string
  rawPayload: Json
  materialDetailFollowup?: PartnerMaterialDetailFollowup | null
  realUseFollowup?: PartnerRealUseImageFollowup | null
  /** Kiểm tra trước mỗi bong bóng kế tiếp (sau sleep) — trả false để dừng nếu có tin khách mới / job đã bị hủy. */
  shouldContinue?: () => Promise<boolean>
}): Promise<{ error?: string; cancelled?: boolean }> {
  const {
    conversation,
    settings,
    materialDetailFollowup,
    realUseFollowup,
    shouldContinue,
  } = params
  if (!params.body.trim()) return { error: 'Empty body' }
  const reopened = await withShopReopenTime({
    conversationId: conversation.id,
    body: params.body,
    rawPayload: params.rawPayload,
    guidance: settings.product_consultation_context,
  })
  const { body, rawPayload } = await withHandoffPhoneAsk({
    partnerId: conversation.partner_id,
    conversationId: conversation.id,
    ...reopened,
    guidance: settings.product_consultation_context,
    email: () => resolveCustomerEmailForConversation(conversation),
  })
  const base = body.trim()

  const split = splitAutomatedReplyIntoChunks(base)
  if (split.length === 0) return { error: 'Empty body' }

  const withDisclosure = split.map((chunk, i) =>
    i === split.length - 1 ? applyDisclosure(chunk, settings) : chunk.trim()
  )
  const textParts = withDisclosure.map((t) => t.trim()).filter(Boolean)
  if (textParts.length === 0) return { error: 'Empty body' }

  const imageFollowup: PartnerMaterialDetailFollowup | PartnerRealUseImageFollowup | null =
    realUseFollowup?.publicUrl ? realUseFollowup : materialDetailFollowup?.publicUrl ? materialDetailFollowup : null
  const imageKind: 'real_use' | 'material' | null = realUseFollowup?.publicUrl
    ? 'real_use'
    : materialDetailFollowup?.publicUrl
      ? 'material'
      : null

  let outboundTexts = textParts
  if (conversation.channel === 'zalo' && imageFollowup?.publicUrl) {
    const zaloLine =
      imageKind === 'real_use'
        ? `📷 Em gửi ảnh đời thường góc tự nhiên để mình xem sản phẩm chân thực ạ: ${imageFollowup.publicUrl}`
        : `${buildMaterialDetailImageChatCaption(
            materialDetailFollowup ?? {
              inventoryId: '',
              publicUrl: imageFollowup.publicUrl,
              storagePath: '',
              mime: 'image/png',
            }
          )}: ${imageFollowup.publicUrl}`
    const last = outboundTexts[outboundTexts.length - 1]
    outboundTexts = [...outboundTexts.slice(0, -1), `${last}\n\n${zaloLine}`]
  }

  const externalId = conversation.external_thread_id
  if (conversation.channel === 'facebook') {
    let pageToken: string | null = null
    const pageId = conversation.channel_external_ref
    if (pageId) {
      const r = await getFacebookSendToken(conversation.partner_id, pageId)
      if (r.error) return { error: r.error }
      pageToken = r.token ?? null
    }
    if (!pageToken) return { error: 'Facebook Page token missing.' }
    for (let fi = 0; fi < outboundTexts.length; fi++) {
      if (fi > 0) {
        await sleep(automatedReplyNextChunkDelayMs(outboundTexts[fi - 1]))
        if (shouldContinue && !(await shouldContinue())) return { cancelled: true }
      }
      const part = outboundTexts[fi]
      const sent = await sendFacebookMessengerText(externalId, part, pageToken)
      if ('error' in sent) return { error: sent.error }
    }
    if (imageFollowup?.publicUrl) {
      await sleep(automatedReplyNextChunkDelayMs(outboundTexts[outboundTexts.length - 1]))
      if (shouldContinue && !(await shouldContinue())) return { cancelled: true }
      const imgSent = await sendFacebookMessengerImageUrl(externalId, imageFollowup.publicUrl, pageToken)
      if ('error' in imgSent) return { error: imgSent.error }
    }
  } else if (conversation.channel === 'zalo') {
    const r = await getZaloSendToken(conversation.partner_id)
    if (r.error) return { error: r.error }
    const tok = r.token ?? null
    if (!tok) return { error: 'Zalo OA token missing.' }
    for (let zi = 0; zi < outboundTexts.length; zi++) {
      if (zi > 0) {
        await sleep(automatedReplyNextChunkDelayMs(outboundTexts[zi - 1]))
        if (shouldContinue && !(await shouldContinue())) return { cancelled: true }
      }
      const part = outboundTexts[zi]
      const sent = await sendZaloOaText(externalId, part, tok)
      if ('error' in sent) return { error: sent.error }
    }
  }

  const n = outboundTexts.length
  for (let i = 0; i < n; i++) {
    if (
      i > 0 &&
      (conversation.channel === 'widget' || conversation.channel === 'internal')
    ) {
      await sleep(automatedReplyNextChunkDelayMs(outboundTexts[i - 1]))
      if (shouldContinue && !(await shouldContinue())) return { cancelled: true }
    }
    const isLast = i === n - 1
    const imageWillFollowInThread =
      isLast &&
      Boolean(imageFollowup?.publicUrl) &&
      (conversation.channel === 'widget' || conversation.channel === 'internal')
    const continuationWaitMs =
      !isLast || imageWillFollowInThread
        ? automatedReplyNextChunkDelayMs(outboundTexts[i])
        : 0
    const payload = mergeAutomatedOutboundPayload(
      rawPayloadForSplitChunk(
        rawPayload,
        isLast,
        imageWillFollowInThread,
        continuationWaitMs
      ),
      isLast ? realUseFollowup : undefined,
      isLast ? materialDetailFollowup : undefined
    )
    const ins = await insertMessage({
      conversationId: conversation.id,
      direction: 'outbound',
      body: outboundTexts[i],
      rawPayload: payload,
      senderAdminId: null,
    })
    if ('error' in ins) return { error: ins.error }
  }

  if (
    imageFollowup?.publicUrl &&
    (conversation.channel === 'widget' || conversation.channel === 'internal')
  ) {
    await sleep(automatedReplyNextChunkDelayMs(outboundTexts[outboundTexts.length - 1]))
    if (shouldContinue && !(await shouldContinue())) return { cancelled: true }
    const storagePath =
      imageFollowup.storagePath?.trim() ||
      (imageKind === 'real_use'
        ? `real-use-cached/${conversation.partner_id}/${conversation.id}`
        : `material-detail-cached/${conversation.partner_id}/${conversation.id}`)
    const p = buildPartnerMediaPayload(
      imageFollowup.publicUrl,
      storagePath,
      imageFollowup.mime?.trim() || 'image/png'
    )
    const caption =
      imageKind === 'real_use'
        ? '📷 Em gửi ảnh đời thường góc tự nhiên để mình xem sản phẩm chân thực ạ'
        : buildMaterialDetailImageChatCaption(
            materialDetailFollowup ?? {
              inventoryId: '',
              publicUrl: imageFollowup.publicUrl,
              storagePath: '',
              mime: 'image/png',
            }
          )
    const ins2 = await insertMessage({
      conversationId: conversation.id,
      direction: 'outbound',
      body: caption,
      rawPayload: mergeAutomatedOutboundPayload(
        partnerMediaPayloadToJson(p),
        imageKind === 'real_use' ? realUseFollowup : null,
        imageKind === 'material' ? materialDetailFollowup : null
      ),
      senderAdminId: null,
    })
    if ('error' in ins2) return { error: ins2.error }
  }

  if (conversation.channel === 'widget' && outboundTexts.length > 0) {
    void maybeEmailCustomerOfflineShopReply({
      conversation,
      replyBody: outboundTexts[outboundTexts.length - 1] ?? base,
    })
  }

  return {}
}

/** Gửi riêng ảnh chất liệu sau khi tin chữ đã đến khách; không tạo thêm bong bóng chữ chung. */
export async function deliverPartnerMaterialImageFollowup(params: {
  conversation: ConvRow
  followup: PartnerMaterialDetailFollowup
  aiJobId: string
}): Promise<{ error?: string }> {
  const { conversation, followup, aiJobId } = params
  const url = followup.publicUrl.trim()
  const inventoryId = followup.inventoryId.trim()
  if (!url || !inventoryId) return { error: 'Invalid material image followup' }
  const caption = buildMaterialDetailImageChatCaption(followup)

  if (conversation.channel === 'facebook') {
    const pageId = conversation.channel_external_ref
    if (!pageId) return { error: 'Facebook Page token missing.' }
    const token = await getFacebookSendToken(conversation.partner_id, pageId)
    if (token.error) return { error: token.error }
    if (!token.token) return { error: 'Facebook Page token missing.' }
    const sent = await sendFacebookMessengerImageUrl(conversation.external_thread_id, url, token.token)
    if ('error' in sent) return { error: sent.error }
    return {}
  }

  if (conversation.channel === 'zalo') {
    const token = await getZaloSendToken(conversation.partner_id)
    if (token.error) return { error: token.error }
    if (!token.token) return { error: 'Zalo OA token missing.' }
    const sent = await sendZaloOaText(conversation.external_thread_id, `${caption}: ${url}`, token.token)
    return 'error' in sent ? { error: sent.error } : {}
  }

  const storagePath =
    followup.storagePath.trim() ||
    `material-detail-cached/${conversation.partner_id}/${inventoryId}`
  const media = buildPartnerMediaPayload(url, storagePath, followup.mime.trim() || 'image/png')
  const raw = mergeAutomatedOutboundPayload(
    {
      ...(partnerMediaPayloadToJson(media) as Record<string, unknown>),
      partner_ai_job_id: aiJobId,
    } as Json,
    null,
    followup
  )
  const inserted = await insertMessage({
    conversationId: conversation.id,
    direction: 'outbound',
    body: caption,
    rawPayload: raw,
    senderAdminId: null,
  })
  return 'error' in inserted ? { error: inserted.error } : {}
}
