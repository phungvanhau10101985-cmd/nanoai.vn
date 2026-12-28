import { partnerAdminOrderMerchandiseTotal } from '@/lib/messaging/partner-admin-orders-lifecycle'
import { NextRequest, NextResponse } from 'next/server'
import { isVaultError } from '@/lib/security/secret-vault'
import { createHash } from 'node:crypto'
import { deliverUserNotificationPg } from '@/lib/notifications/deliver-user-notification-pg'
import { authorizePartnerSePayWebhook, verifySePayWebhookAuth } from '@/lib/sepay-webhook-auth'
import { CREDIT_UNIT_PRICE_VND } from '@/lib/credit-unit-price'
import { sepayIpnDisposition } from '@/lib/sepay-ipn'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import {
  getSepayWebhookHmacSecretFromPg,
  sepayCompletePendingCreditPayment,
  sepayFindPaymentByTransactionId,
  sepayFindPendingPaymentMatch,
} from '@/lib/db/payments-repo'
import {
  completeByokPlanPayment,
  sepayFindByokPaymentByTransactionId,
  sepayFindPendingByokPaymentMatch,
} from '@/lib/db/user-ai-api-key-billing-pg'
import {
  completeWeddingGuestPackPayment,
  sepayFindPendingWeddingGuestPackPaymentMatch,
  sepayFindWeddingGuestPackPaymentByTransactionId,
} from '@/lib/db/wedding-guest-pack-pg'
import {
  fetchPartnerOrderByIdForPartnerFromPg,
  fetchPartnerOrderByPaymentReferenceFromPg,
  fetchPartnerPaymentSettingsFromPg,
  patchPartnerOrderDepositExceptionFromPg,
  updatePartnerOrderPaymentVerificationFromPg,
} from '@/lib/db/messaging-partner-orders-pg'
import { canTransitionPartnerOrderPayment } from '@/lib/messaging/fulfillment/order-lifecycle-transition'
import { runPartnerOrderLifecycleHook } from '@/lib/messaging/fulfillment/order-lifecycle-hook'
import {
  emailCustomerOrderPaymentManualReview,
  emailCustomerOrderPaymentVerified,
} from '@/lib/messaging/partner-order-customer-email'
import { insertMessagePg } from '@/lib/db/customer-care-pg'
import { insertPartnerOrderEventFromPg } from '@/lib/db/messaging-partner-orders-pg'
import { fetchMessagingPartnersByIdsFromPg } from '@/lib/db/messaging-partners-pg'
import { queuePartnerOrderGoogleSheetsSync } from '@/lib/messaging/partner-order-google-sheets-sync'
import { emitPartnerOutboundPaymentPaid } from '@/lib/messaging/partner-outbound-webhook-emit'
import { sendPartnerMetaPurchaseCapiOnPaymentConfirmed } from '@/lib/tracking/meta-purchase-after-order'
import { sendWeddingGuestPackPurchaseCapi } from '@/lib/tracking/wedding-purchase-capi'
import { sendPlatformPaidPurchaseCapi } from '@/lib/tracking/platform-paid-purchase-capi'
import { sendWeddingGuestPackPurchaseTikTok } from '@/lib/tracking/wedding-purchase-tiktok'
import {
  notifyPartnerOwnerPaymentNeedsReview,
  notifyPartnerOwnerPaymentVerified,
} from '@/lib/messaging/partner-admin-notifications'
import {
  claimPartnerPaymentWebhookEventFromPg,
  completePartnerPaymentWebhookEventFromPg,
  failPartnerPaymentWebhookEventFromPg,
  partnerPaymentWebhookEventId,
  runPartnerPaymentWebhookEffectOnceFromPg,
} from '@/lib/db/messaging-partner-payment-webhook-events-pg'

type SePayBody = Record<string, string | number | boolean | null | undefined>

const missingPaymentWarned = new Set<string>()

function warnMissingPendingPayment(content: string): void {
  if (missingPaymentWarned.has(content)) return
  if (missingPaymentWarned.size > 400) missingPaymentWarned.clear()
  missingPaymentWarned.add(content)
  console.warn('No pending payment found for content:', content)
}

const toStringValue = (value: SePayBody[string]): string | undefined => {
  if (value === null || value === undefined) return undefined
  return String(value).trim()
}

const toNumberValue = (value: SePayBody[string]): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

const extractTransferContent = (raw?: string) => {
  if (!raw) return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined

  const sevqrMatch = trimmed.match(/SEVQR\s+[A-Z0-9]+/i)
  if (sevqrMatch) {
    return sevqrMatch[0].replace(/\s+/g, ' ').trim().toUpperCase()
  }

  return trimmed.replace(/\s+/g, ' ').trim()
}

const normalizeSePayCode = (code?: string) => {
  if (!code) return undefined
  const cleanedCode = code.trim().toUpperCase()
  if (!cleanedCode) return undefined
  if (cleanedCode.startsWith('SEVQR ')) return cleanedCode
  return `SEVQR ${cleanedCode}`
}

const parseBody = (rawBody: string, contentType: string): SePayBody => {
  if (!rawBody) return {}

  if (contentType.includes('application/json')) {
    return JSON.parse(rawBody) as SePayBody
  }

  const params = new URLSearchParams(rawBody)
  return Object.fromEntries(params.entries())
}

/**
 * Khóa webhook của shop do chủ shop tự đặt. Chỉ shop của admin nền tảng (dùng chung
 * tài khoản ngân hàng với nạp credit) mới được dùng khóa đó cho luồng nạp credit/BYOK.
 * Shop thường mà dùng được khóa của mình ở đây thì tự ký webhook để cộng credit miễn phí.
 */
async function partnerOwnedByPlatformAdmin(partnerId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(partnerId)) return false
  try {
    const row = await pgQueryOne<{ ok: number }>(
      `select 1 as ok
         from public.messaging_partners mp
         join public.profiles p on p.id = mp.owner_user_id
        where mp.id = $1::uuid and p.role = 'admin'
        limit 1`,
      [partnerId]
    )
    return Boolean(row)
  } catch (error) {
    console.error('[sepay-webhook] platform partner lookup failed', error)
    return false
  }
}

/**
 * Tiền nạp credit/BYOK phải vào tài khoản nền tảng (payment_configs). Webhook SePay thật
 * của một shop (qua IP SePay) mà khớp mã nạp credit thì tiền nằm ở tài khoản shop —
 * không được cộng credit nền tảng. Chưa cấu hình hoặc webhook thiếu số TK thì giữ hành vi cũ.
 */
async function receivedOnPlatformAccount(bankAccount: string | undefined): Promise<boolean> {
  const received = String(bankAccount ?? '').replace(/[^\d]/g, '')
  try {
    const rows = await pgQuery<{ bank_account: string | null }>(
      `select bank_account from public.payment_configs`
    )
    const accounts = rows
      .map((r) => String(r.bank_account ?? '').replace(/[^\d]/g, ''))
      .filter((a) => a.length >= 4)
    if (accounts.length === 0) return false
    if (received.length < 4) return false
    return accounts.some((a) => received === a || received.endsWith(a) || a.endsWith(received))
  } catch (error) {
    console.error('[sepay-webhook] payment_configs lookup failed', error)
    return false
  }
}

function formatVnd(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.max(0, Math.round(n)))}đ`
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || ''
    const rawBody = await request.text()
    let body: SePayBody = {}

    try {
      body = parseBody(rawBody, contentType)
    } catch (parseError) {
      console.error('Invalid SePay payload:', parseError)
      return NextResponse.json({ error: 'Invalid payload format' }, { status: 400 })
    }

    console.log('SePay IPN received:', {
      contentType,
      hasAuthorization: Boolean(request.headers.get('authorization')),
      hasSignature: Boolean(request.headers.get('x-sepay-signature') || request.headers.get('signature')),
      transferType: toStringValue(body.transferType || body.transfer_type) || '',
      status: toStringValue(body.status || body.transaction_status) || '',
    })

    const url = new URL(request.url)
    const partnerIdEarly = (url.searchParams.get('partner') || '').trim()
    const tokenEarly = (url.searchParams.get('token') || '').trim()
    const shopPayEarly = partnerIdEarly ? await fetchPartnerPaymentSettingsFromPg(partnerIdEarly) : null
    const shopHmacSecret = (shopPayEarly?.sepay_secret_key ?? '').trim()
    const dbHmacSecret = await getSepayWebhookHmacSecretFromPg()
    const signature =
      request.headers.get('x-sepay-signature') ||
      request.headers.get('signature') ||
      toStringValue(body.signature)

    // 1) Xác thực shop (?partner=&token=) — chỉ mở khóa luồng đơn hàng của chính shop đó.
    let partnerAuthOk = false
    let partnerAuthReason = ''
    if (partnerIdEarly && tokenEarly) {
      const partnerAuth = authorizePartnerSePayWebhook({
        shopWebhookToken: shopPayEarly?.sepay_webhook_token ?? '',
        queryToken: tokenEarly,
        shopHmacSecret,
        platformHmacSecrets: dbHmacSecret ? [dbHmacSecret] : [],
        rawBody,
        signature: signature ?? '',
        timestamp: request.headers.get('x-sepay-timestamp') || '',
      })
      partnerAuthOk = partnerAuth.ok
      if (!partnerAuth.ok) partnerAuthReason = partnerAuth.reason
    }

    // 2) Xác thực nền tảng — bắt buộc cho nạp credit, BYOK và gói khách mời cưới.
    const platformPartner =
      partnerAuthOk && shopHmacSecret ? await partnerOwnedByPlatformAdmin(partnerIdEarly) : false
    const platformHmacSecrets = [dbHmacSecret, platformPartner ? shopHmacSecret : ''].filter(
      (secret): secret is string => Boolean(secret)
    )
    const auth = verifySePayWebhookAuth({
      headers: request.headers,
      searchParams: url.searchParams,
      rawBody,
      remoteIp: request.headers.get('x-real-ip'),
      extraHmacSecrets: platformHmacSecrets,
    })
    // Có ?partner= thì webhook đến từ tài khoản ngân hàng của shop: chỉ shop của admin
    // nền tảng mới được rơi xuống luồng nạp credit/BYOK.
    const platformAuthOk =
      auth.ok && (!partnerIdEarly || platformPartner || (await partnerOwnedByPlatformAdmin(partnerIdEarly)))
    if (!auth.ok && !partnerAuthOk) {
      const reason = partnerIdEarly && tokenEarly ? partnerAuthReason || 'unauthorized' : auth.ok ? '' : auth.reason
      console.warn('SePay webhook rejected:', reason)
      return NextResponse.json({ error: 'unauthorized', reason }, { status: 401 })
    }
    if (auth.ok) {
      console.log('SePay webhook auth via', auth.via)
    }

    const transferType = toStringValue(body.transferType || body.transfer_type)
    const status = toStringValue(body.status || body.transaction_status)?.toLowerCase()
    const disposition = sepayIpnDisposition({ status, transferType })
    if (disposition === 'ignore') {
      console.log('SePay IPN ignored', { status, transferType })
      return NextResponse.json({
        success: true,
        message:
          transferType?.toLowerCase() === 'out'
            ? 'Outgoing transfer ignored'
            : `Transaction status is ${status}, not processing`,
      })
    }
    if (disposition === 'retry') {
      console.log(`Transaction status is not success: ${status}`)
      return NextResponse.json(
        {
          success: false,
          message: `Transaction status is ${status}, not processing`,
        },
        { status: 503 }
      )
    }

    const amountIn = toNumberValue(
      body.amount || body.amount_in || body.total_amount || body.transferAmount || body.transfer_amount
    )
    const transactionContentRaw = toStringValue(
      body.transaction_content || body.content || body.description
    )
    const transactionCode = toStringValue(body.code)
    const transactionContent = extractTransferContent(transactionContentRaw) || normalizeSePayCode(transactionCode)
    const transactionId = toStringValue(
      body.transaction_id || body.order_id || body.payment_id || body.referenceCode || body.id
    )
    const bankAccount = toStringValue(body.bank_account || body.account_number || body.accountNumber)
    const bankName = toStringValue(body.bank_name || body.bank || body.gateway)

    console.log('SePay IPN data:', {
      amountIn,
      transactionContent,
      transactionId,
      bankAccountLast4: bankAccount ? bankAccount.slice(-4) : '',
      bankName,
      status,
    })

    if (!amountIn || amountIn <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }

    if (!transactionContent) {
      return NextResponse.json({ error: 'Invalid transaction content' }, { status: 400 })
    }
    const normalizedContent = transactionContent.trim().toUpperCase()
    const platformFlowsOk = platformAuthOk && (await receivedOnPlatformAccount(bankAccount))
    if (platformAuthOk && !platformFlowsOk) {
      console.warn('SePay webhook: receiving account is not a platform account; skipping credit flows')
    }

    const amountFmt = new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(amountIn)

    if (!isPgConfigured()) {
      return NextResponse.json(
        { error: 'Chưa cấu hình DATABASE_URL (Postgres). Không thể xử lý thanh toán.' },
        { status: 503 }
      )
    }

    if (platformFlowsOk && transactionId) {
      const existingByok = await sepayFindByokPaymentByTransactionId(transactionId)
      if (existingByok?.status === 'completed') {
        return NextResponse.json({
          success: true,
          message: 'BYOK payment already processed',
          data: { paymentId: existingByok.id, paymentType: 'byok_plan' },
        })
      }
      const existing = await sepayFindPaymentByTransactionId(transactionId)
      if (existing?.status === 'completed') {
        return NextResponse.json({
          success: true,
          message: 'Payment already processed',
          data: { paymentId: existing.id },
        })
      }
      try {
        const existingGuestPack = await sepayFindWeddingGuestPackPaymentByTransactionId(transactionId)
        if (existingGuestPack?.status === 'completed') {
          return NextResponse.json({
            success: true,
            message: 'Wedding guest pack payment already processed',
            data: { paymentId: existingGuestPack.id, paymentType: 'wedding_guest_pack' },
          })
        }
      } catch (guestPackLookupError) {
        console.error('Wedding guest pack transaction lookup skipped:', guestPackLookupError)
      }
    }

    const pendingByok = platformFlowsOk
      ? await sepayFindPendingByokPaymentMatch(normalizedContent, amountIn)
      : null
    if (pendingByok) {
      const completed = await completeByokPlanPayment({
        paymentId: pendingByok.id,
        transactionId: transactionId || null,
        normalizedContent,
        sepayData: body as Record<string, unknown>,
      })
      if ('error' in completed) {
        console.error('Failed to complete BYOK plan payment:', completed.error)
        return NextResponse.json({ error: completed.error }, { status: 500 })
      }
      sendPlatformPaidPurchaseCapi({
        request,
        paymentId: pendingByok.id,
        amountVnd: amountIn,
        userId: pendingByok.user_id,
        contentId: 'feature_byok_plan',
        contentName: `Gói API ${pendingByok.plan_id}`,
        eventPath: '/dashboard/customer-api-keys',
      }).catch((error) => {
        console.warn('[sepay-webhook] BYOK Purchase CAPI', error)
      })
      return NextResponse.json({
        success: true,
        message: 'BYOK plan payment processed successfully',
        data: {
          paymentId: pendingByok.id,
          userId: pendingByok.user_id,
          planId: pendingByok.plan_id,
          paymentType: 'byok_plan',
        },
      })
    }

    try {
      const pendingGuestPack = platformFlowsOk
        ? await sepayFindPendingWeddingGuestPackPaymentMatch(normalizedContent, amountIn)
        : null
      if (pendingGuestPack) {
        const completed = await completeWeddingGuestPackPayment({
          paymentId: pendingGuestPack.id,
          transactionId: transactionId || null,
          normalizedContent,
          sepayData: body as Record<string, unknown>,
        })
        if ('error' in completed) {
          console.error('Failed to complete wedding guest pack payment:', completed.error)
          return NextResponse.json({ error: completed.error }, { status: 500 })
        }
        sendWeddingGuestPackPurchaseCapi({
          request,
          paymentId: pendingGuestPack.id,
          packId: pendingGuestPack.pack_id,
          amountVnd: amountIn,
          userId: pendingGuestPack.user_id,
        }).catch((error) => {
          console.warn('[sepay-webhook] Wedding Purchase CAPI', error)
        })
        sendWeddingGuestPackPurchaseTikTok({
          request,
          paymentId: pendingGuestPack.id,
          amountVnd: amountIn,
          userId: pendingGuestPack.user_id,
        }).catch((error) => {
          console.warn('[sepay-webhook] Wedding Purchase TikTok', error)
        })
        return NextResponse.json({
          success: true,
          message: 'Wedding guest pack payment processed successfully',
          data: {
            paymentId: pendingGuestPack.id,
            userId: pendingGuestPack.user_id,
            packId: pendingGuestPack.pack_id,
            paymentType: 'wedding_guest_pack',
          },
        })
      }
    } catch (guestPackMatchError) {
      console.error('Wedding guest pack match skipped:', guestPackMatchError)
    }

    // Nạp credit nền tảng chỉ khi webhook đã qua xác thực nền tảng; khóa shop không đủ.
    const pending = platformFlowsOk
      ? await sepayFindPendingPaymentMatch(normalizedContent, amountIn)
      : null
    // Multi-tenant shop order webhook mode:
    // ?partner=<partnerId>&token=<shopToken>
    // If shop order matched, process order payment directly (independent from wallet top-up flow).
    const partnerId = partnerIdEarly
    const token = tokenEarly
    if (partnerId && token && partnerAuthOk) {
      const providerEventId = partnerPaymentWebhookEventId({ transactionId, rawBody })
      const webhookClaim = await claimPartnerPaymentWebhookEventFromPg({
        partnerId,
        provider: 'sepay',
        providerEventId,
        payloadHash: createHash('sha256').update(rawBody).digest('hex'),
      })
      if (!webhookClaim.claimed || !webhookClaim.eventId || !webhookClaim.claimToken) {
        if (webhookClaim.existingStatus === 'processing') {
          return NextResponse.json(
            {
              success: false,
              message: 'Partner order webhook is still processing; retry later',
              data: { duplicate: true, providerEventId },
            },
            { status: 503 }
          )
        }
        return NextResponse.json({
          success: true,
          message: 'Partner order webhook already processed',
          data: { duplicate: true, providerEventId },
        })
      }
      try {
      const order = await fetchPartnerOrderByPaymentReferenceFromPg(partnerId, normalizedContent)
      if (!order) {
        await failPartnerPaymentWebhookEventFromPg({
          eventId: webhookClaim.eventId,
          claimToken: webhookClaim.claimToken,
          error: 'Order not found for partner webhook.',
        })
        if (!pending) {
          return NextResponse.json({ error: 'Order not found for partner webhook.' }, { status: 404 })
        }
        console.log('SePay shop webhook has no order; crediting platform top-up', normalizedContent)
      } else {
      const partnerRows = await fetchMessagingPartnersByIdsFromPg([partnerId])
      const shopBrand = (partnerRows?.[0]?.display_name ?? '').trim() || 'Shop'
      const expectedAccount = String(order.expected_account_number ?? '').replace(/[^\d]/g, '')
      const receivedAccount = String(bankAccount ?? '').replace(/[^\d]/g, '')
      const accountMatched = expectedAccount ? receivedAccount.includes(expectedAccount) : true
      const amountMatched = amountIn >= Math.round(order.required_amount)
      const nextStatus = accountMatched && amountMatched ? 'paid_verified' : 'pending_manual_review'
      const currentOrder = await fetchPartnerOrderByIdForPartnerFromPg(partnerId, order.id)
      if (!currentOrder) throw new Error('Partner order disappeared before payment transition.')
      if (currentOrder.status === 'paid_verified') {
        await completePartnerPaymentWebhookEventFromPg({
          eventId: webhookClaim.eventId,
          claimToken: webhookClaim.claimToken,
          orderId: currentOrder.id,
        })
        return NextResponse.json({
          success: true,
          message: 'Partner order payment was already verified',
          data: { duplicate: true, orderId: currentOrder.id, providerEventId },
        })
      }
      if (
        !canTransitionPartnerOrderPayment(
          {
            status: currentOrder.status,
            shippingStatus: currentOrder.shipping_status,
          },
          nextStatus
        )
      ) {
        throw new Error('Partner order payment transition rejected.')
      }
      const paymentUpdated = await updatePartnerOrderPaymentVerificationFromPg({
        orderId: order.id,
        status: nextStatus,
        paidAmount: amountIn,
        verifiedNote:
          nextStatus === 'paid_verified'
            ? 'Webhook doi chieu thanh cong.'
            : `Webhook can duyet tay (accountMatched=${String(accountMatched)}, amountMatched=${String(amountMatched)}).`,
        enforceOptimizedTransition: true,
      })
      if (!paymentUpdated) throw new Error('Failed to update partner order payment status.')
      if (nextStatus === 'pending_manual_review') {
        await patchPartnerOrderDepositExceptionFromPg({
          orderId: order.id,
          depositException: true,
          note: `Webhook cần duyệt tay (accountMatched=${String(accountMatched)}, amountMatched=${String(amountMatched)}).`,
        })
      }
      let refreshed = await fetchPartnerOrderByIdForPartnerFromPg(partnerId, order.id)
      const effectiveStatus: 'paid_verified' | 'pending_manual_review' = nextStatus
      let stockReady = true
      if (refreshed && nextStatus === 'paid_verified') {
        const { onPartnerOrderPaidVerifiedFulfillment } = await import(
          '@/lib/messaging/fulfillment/order-fulfillment-service'
        )
        const stockResult = await onPartnerOrderPaidVerifiedFulfillment(refreshed.id)
        stockReady = stockResult.ok
        if (!stockReady) {
          // Keep accepted payment immutable. Fulfillment records the stock
          // exception on its own axis for manual resolution.
          refreshed = await fetchPartnerOrderByIdForPartnerFromPg(partnerId, order.id)
        }
      }
      // Tổng sau mọi ưu đãi (gồm ưu đãi cọc sớm) — đúng số khách còn phải trả khi nhận hàng.
      const subtotal = refreshed ? partnerAdminOrderMerchandiseTotal(refreshed) : 0
      const paidRounded = Math.round(refreshed?.paid_amount ?? amountIn)
      const remainingOnDelivery = Math.max(0, subtotal - paidRounded)
      const refMemo = (refreshed?.payment_reference ?? order.payment_reference).trim()
      const chatBody =
        refreshed
          ? effectiveStatus === 'paid_verified'
            ? `${shopBrand} đã xác nhận thanh toán cho đơn ${refMemo}. Đã nhận: ${formatVnd(amountIn)}. Thanh toán khi nhận hàng: ${formatVnd(remainingOnDelivery)} (tổng đơn ${formatVnd(subtotal)}). Cảm ơn bạn đã đặt hàng!`
            : `${shopBrand} đã nhận ${formatVnd(amountIn)}; đơn ${refMemo} đang chờ kiểm tra thêm. Thanh toán khi nhận hàng (ước tính): ${formatVnd(remainingOnDelivery)} (tổng đơn ${formatVnd(subtotal)}). Cảm ơn bạn đã đặt hàng — shop sẽ cập nhật ngay khi đối chiếu xong.`
          : effectiveStatus === 'paid_verified'
            ? `${shopBrand} da xac nhan thanh toan thanh cong cho don ${order.payment_reference}. Cam on ban da dat hang!`
            : `${shopBrand} da nhan giao dich, don ${order.payment_reference} dang can duyet tay them. Cam on ban — shop se cap nhat sau khi doi chieu.`
      await runPartnerPaymentWebhookEffectOnceFromPg({
        eventId: webhookClaim.eventId,
        effectKey: 'customer_chat',
        run: () => insertMessagePg({
          conversationId: order.conversation_id,
          direction: 'outbound',
          body: chatBody,
          rawPayload: {
            source: 'system_order',
            order_id: order.id,
            order_status: effectiveStatus,
            payment_webhook_source: 'sepay',
            payment_amount_detected: amountIn,
            payment_subtotal: subtotal,
            payment_remaining_on_delivery: remainingOnDelivery,
            payment_receiver_detected: receivedAccount,
          },
        }),
      })
      await runPartnerPaymentWebhookEffectOnceFromPg({
        eventId: webhookClaim.eventId,
        effectKey: 'payment_event',
        run: () => insertPartnerOrderEventFromPg({
          orderId: order.id,
          eventType: 'sepay_webhook_received',
          title: 'Nhan webhook thanh toan',
          detail: `Webhook da vao. So tien ${amountIn}. Ket qua ${effectiveStatus}.`,
          source: 'system',
          metadata: {
            transaction_id: transactionId ?? '',
            transaction_content: normalizedContent,
            bank_account: receivedAccount,
            account_matched: accountMatched,
            amount_matched: amountMatched,
          },
        }),
      })
      await runPartnerPaymentWebhookEffectOnceFromPg({
        eventId: webhookClaim.eventId,
        effectKey: 'customer_notification',
        run: async () => {
          const paySettings = await fetchPartnerPaymentSettingsFromPg(partnerId)
          if (refreshed && paySettings) {
            if (effectiveStatus === 'paid_verified') {
              await emailCustomerOrderPaymentVerified({
                order: refreshed,
                shopNotifyEmail: paySettings.notify_email || '',
              })
            } else {
              await emailCustomerOrderPaymentManualReview({
                order: refreshed,
                shopNotifyEmail: paySettings.notify_email || '',
              })
            }
          }
        },
      })
      await runPartnerPaymentWebhookEffectOnceFromPg({
        eventId: webhookClaim.eventId,
        effectKey: 'owner_notification',
        run: async () => {
          if (!refreshed) return
          if (effectiveStatus === 'paid_verified') {
            await notifyPartnerOwnerPaymentVerified(partnerId, refreshed)
          } else {
            await notifyPartnerOwnerPaymentNeedsReview(partnerId, refreshed)
          }
        },
      })
      queuePartnerOrderGoogleSheetsSync(partnerId, order.id)
      if (refreshed && effectiveStatus === 'paid_verified') {
        if (stockReady) emitPartnerOutboundPaymentPaid(partnerId, refreshed)
        // Purchase CAPI khi trạng thái sang paid_verified («Đã đặt cọc»). Không gửi lúc tạo đơn.
        if (stockReady) {
          sendPartnerMetaPurchaseCapiOnPaymentConfirmed({ partnerId, order: refreshed }).catch((e) =>
            console.warn('[sepay-webhook] Meta CAPI Purchase (paid_verified)', e)
          )
        }
        await runPartnerPaymentWebhookEffectOnceFromPg({
          eventId: webhookClaim.eventId,
          effectKey: 'affiliate_grant',
          run: () =>
            runPartnerOrderLifecycleHook({
              partnerId,
              orderId: refreshed.id,
              event: 'paid',
            }),
        })
      }
      await completePartnerPaymentWebhookEventFromPg({
        eventId: webhookClaim.eventId,
        claimToken: webhookClaim.claimToken,
        orderId: order.id,
      })
      return NextResponse.json({
        success: true,
        message: 'Partner order webhook processed',
        data: {
          orderId: order.id,
          status: effectiveStatus,
          stockReady,
        },
      })
      }
      } catch (error) {
        await failPartnerPaymentWebhookEventFromPg({
          eventId: webhookClaim.eventId,
          claimToken: webhookClaim.claimToken,
          error: error instanceof Error ? error.message : String(error),
        })
        throw error
      }
    }
    if (!pending) {
      warnMissingPendingPayment(normalizedContent)
      return NextResponse.json({ error: 'Pending payment not found' }, { status: 404 })
    }

    const paymentId = pending.id
    const userId = pending.user_id
    const creditsToAdd = Math.floor(amountIn / CREDIT_UNIT_PRICE_VND)
    if (!Number.isFinite(creditsToAdd) || creditsToAdd <= 0) {
      console.error('SePay amount does not convert to credits', { amountIn, paymentId })
      return NextResponse.json({ error: 'Invalid credit amount' }, { status: 400 })
    }
    const settled = await sepayCompletePendingCreditPayment({
      paymentId,
      userId,
      creditsToAdd,
      transactionId: transactionId || null,
      normalizedContent,
      bankAccount: bankAccount ?? null,
      bankName: bankName ?? null,
      sepayData: body as Record<string, unknown>,
    })
    if (!settled.ok) {
      console.error('Error completing credit payment:', settled.error)
      return NextResponse.json({ error: 'Failed to update credits' }, { status: 500 })
    }
    if (settled.already) {
      return NextResponse.json({
        success: true,
        message: 'Payment already processed',
        data: { paymentId },
      })
    }
    const newBalance = settled.newBalance

    console.log(`Payment completed: User ${userId} received ${creditsToAdd} credits (${amountIn} VND)`)
    sendPlatformPaidPurchaseCapi({
      request,
      paymentId,
      amountVnd: amountIn,
      userId,
      contentId: 'feature_wallet_topup',
      contentName: 'Nạp credit',
      eventPath: '/dashboard/deposit',
    }).catch((error) => {
      console.warn('[sepay-webhook] Credit top-up Purchase CAPI', error)
    })

    try {
      await deliverUserNotificationPg({
        user_id: userId,
        type: 'payment_credits_added',
        title: 'Nạp credit thành công',
        body: `Giao dịch đã được xác nhận. Bạn được cộng ${creditsToAdd} credit (số tiền ${amountFmt}). Số dư hiện tại khoảng ${Number.isInteger(newBalance) ? newBalance : newBalance.toFixed(1)} credit. Cảm ơn bạn đã sử dụng NanoAI.`,
        meta: {
          push_url: '/wallet',
          payment_id: paymentId,
          amount_vnd: amountIn,
          credits_added: creditsToAdd,
          balance_after: newBalance,
        },
      })
    } catch (notifyErr) {
      const m = notifyErr instanceof Error ? notifyErr.message : String(notifyErr)
      console.error('[sepay-webhook] notification/email:', m)
    }

    return NextResponse.json({
      success: true,
      message: 'Payment processed successfully',
      data: {
        userId,
        amountIn,
        creditsAdded: creditsToAdd,
        paymentId,
      },
    })

  } catch (error: unknown) {
    console.error('SePay webhook error:', error instanceof Error ? error.message : error)
    const details = isVaultError(error) ? 'secret_unavailable' : undefined
    return NextResponse.json({ error: 'Internal server error', details }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'SePay Webhook endpoint is running',
    instructions: 'Send POST request with SePay webhook data',
    example: {
      amount_in: 6000,
      transaction_content: 'NAPabc123de',
      transaction_id: 'sepay_123456',
      bank_account: '0123456789',
      bank_name: 'MB Bank'
    }
  })
}