'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Copy, Loader2, Play } from 'lucide-react'
import type { Json } from '@/types/database.types'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { MessageImagePreviewDialog } from '@/components/messaging/message-image-preview-dialog'
import { MessageVideoFullscreenDialog } from '@/components/messaging/message-video-fullscreen-dialog'
import { aiProductCardsFromPayload, type PartnerAiProductCard } from '@/lib/messaging/partner-ai-product-cards'
import { youtubeThumbnailUrl } from '@/lib/messaging/guest-product-video'
import { enrichPaymentDisplayFromQrUrl } from '@/lib/messaging/payment-qr-display-enrich'
import { isSepayStyleOrderPayment } from '@/lib/messaging/sepay-order-ui'
import { sepayQrUrlForDownload } from '@/lib/sepay-qr'
import { QrPayOpenBank } from '@/components/qr-pay-open-bank'
import {
  bankTransferMemoFromPaymentReference,
  displayShopOrderCode,
} from '@/lib/messaging/shop-payment-reference'
import { MessageTextWithLinks } from '@/components/messaging/message-text-with-links'
import { resolveExternalImageDisplayUrl } from '@/lib/external-image-url'
import { guestChatSameOriginImageSrc } from '@/lib/messaging/guest-chat-image-src'
import { nextShopImageRetrySrc } from '@/lib/partner-website/shop/inventory-shop-detail'
import { itFeatureOpenButtonsFromPayload } from '@/lib/messaging/partner-ai-it-feature-link-reply'
import { humanZaloButtonFromPayload } from '@/lib/messaging/partner-ai-human-zalo-button'
import { openGuestProductDetailUrl } from '@/lib/messaging/open-guest-product-url'
import { ShopCdnImg } from '@/components/ui/shop-cdn-img'

/** Gỡ hậu tố «(BIN …)» còn sót từ bản cũ. */
function displayBankName(raw: string): string {
  return raw.replace(/\s*\(BIN\s+\d+\)\s*$/i, '').trim() || raw.trim()
}

type Row = { id?: string; body: string; raw_payload: Json | null }
type VisionCandidateCard = {
  name: string
  image_url: string
  product_url?: string
  price_hint?: string
  sku?: string
  inventory_id?: string
}

/** Thumbnail ô video: khung đầu từ file MP4/WebM (YouTube dùng ảnh ytimg riêng). */
function DirectVideoStripThumbnail({
  src,
  onViolet,
}: {
  src: string
  onViolet: boolean
}) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center ${onViolet ? 'bg-white/10' : 'bg-muted/50'}`}
        aria-hidden
      />
    )
  }

  return (
    <video
      src={src}
      muted
      playsInline
      preload="metadata"
      className="pointer-events-none h-full w-full object-cover"
      onLoadedMetadata={(e) => {
        const el = e.currentTarget
        try {
          const d = el.duration
          const seek =
            Number.isFinite(d) && d > 0 ? Math.min(0.08, Math.max(0.02, d * 0.02)) : 0.05
          el.currentTime = seek
        } catch {
          /* ignore */
        }
      }}
      onError={() => setFailed(true)}
      aria-hidden
    />
  )
}

function formatVndPrice(priceHint: string | undefined): string | null {
  const raw = (priceHint ?? '').trim()
  if (!raw) return null
  const digits = raw.replace(/[^\d]/g, '')
  if (digits.length < 3) return raw
  const n = Number.parseInt(digits, 10)
  if (!Number.isFinite(n)) return raw
  return `${new Intl.NumberFormat('vi-VN').format(n)}đ`
}

function ChatPayloadImage({ src, className }: { src: string; className: string }) {
  const [current, setCurrent] = useState(src)
  useEffect(() => {
    setCurrent(src)
  }, [src])
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={current}
      alt=""
      className={className}
      loading="lazy"
      onError={() => {
        const same = guestChatSameOriginImageSrc(current) || guestChatSameOriginImageSrc(src)
        if (same && same !== current) {
          setCurrent(same)
          return
        }
        const retry = nextShopImageRetrySrc(current)
        if (retry && retry !== current) setCurrent(retry)
      }}
    />
  )
}

function imageUrlFromPayload(raw: Json | null): string | null {
  if (!raw || typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const gm = o.guest_media ?? o.partner_media
  if (!gm || typeof gm !== 'object' || gm === null) return null
  const m = gm as Record<string, unknown>
  if (m.kind !== 'image') return null
  const storagePath = typeof m.storage_path === 'string' ? m.storage_path.trim() : ''
  const url = typeof m.url === 'string' ? m.url.trim() : ''
  return guestChatSameOriginImageSrc(storagePath) || guestChatSameOriginImageSrc(url) || url || null
}

function visionCandidateCardsFromPayload(raw: Json | null): VisionCandidateCard[] {
  if (!raw || typeof raw !== 'object' || raw === null || Array.isArray(raw)) return []
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o.vision_candidates)) return []
  const out: VisionCandidateCard[] = []
  for (const x of o.vision_candidates) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue
    const c = x as Record<string, unknown>
    const inventoryId = typeof c.inventoryId === 'string' ? c.inventoryId.trim() : ''
    const name = typeof c.name === 'string' ? c.name.trim() : ''
    const imageUrl = typeof c.image_url === 'string' ? c.image_url.trim() : ''
    const productUrl = typeof c.product_url === 'string' ? c.product_url.trim() : ''
    const priceHint = typeof c.price_hint === 'string' ? c.price_hint.trim() : ''
    const sku = typeof c.sku === 'string' ? c.sku.trim() : ''
    if (!name || !imageUrl) continue
    out.push({
      name,
      image_url: imageUrl,
      ...(productUrl && /^https?:\/\//i.test(productUrl) ? { product_url: productUrl } : {}),
      ...(priceHint ? { price_hint: priceHint } : {}),
      ...(sku ? { sku } : {}),
      ...(inventoryId ? { inventory_id: inventoryId } : {}),
    })
  }
  return out
}

export type OrderPaymentProofSlot = {
  /** Đơn vừa checkout (gợi ý dưới ô nhập) — không ẩn nút gửi biên lai trên tin cũ. */
  highlightOrderId: string | null
  busyOrderId: string | null
  onPickProof: (orderId: string) => void
  /** Đơn đã đặt cọc / đang đối chiếu (tin SePay, OCR biên lai, …) — ẩn QR trên tin checkout cũ. */
  paidDepositOrderIds?: ReadonlySet<string>
  /** Chỉ tin webhook SePay — dùng cho nội dung gợi ý riêng SePay. */
  sepayWebhookOrderIds?: ReadonlySet<string>
  /** Trang «Đơn hàng của tôi» — `/messaging/my-orders?order=…` (khi không dùng `onViewOrderDetail`). */
  buildOrderDetailHref?: (orderId: string) => string
  /** Ưu tiên: mở chi tiết trong app (vd. modal trong khung nhúng), không cần đăng nhập NanoAI. */
  onViewOrderDetail?: (orderId: string) => void
}

/** Một dòng: nhãn ngắn | giá trị | copy — gọn, ít chiều cao. */
function CompactPaymentField({
  label,
  value,
  copyText,
  monospace,
  onViolet,
}: {
  label: string
  value: ReactNode
  copyText: string
  monospace?: boolean
  onViolet: boolean
}) {
  const { toast } = useToast()
  const copy = async () => {
    const t = copyText.trim()
    if (!t) return
    try {
      await navigator.clipboard.writeText(t)
      toast({ title: 'Đã sao chép' })
    } catch {
      toast({ title: 'Không sao chép được', variant: 'destructive' })
    }
  }
  return (
    <div
      className={`grid grid-cols-[minmax(3.5rem,4.5rem)_minmax(0,1fr)_2rem] items-center gap-x-1.5 border-b py-1 last:border-b-0 sm:grid-cols-[5rem_1fr_2rem] ${
        onViolet ? 'border-white/10 text-white' : 'border-border/50 text-foreground'
      }`}
    >
      <span className={`text-[11px] leading-none sm:text-xs ${onViolet ? 'text-white/70' : 'text-muted-foreground'}`}>
        {label}
      </span>
      <span
        className={`min-w-0 break-words text-sm font-semibold leading-tight sm:text-[15px] ${
          monospace ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={`h-7 w-8 shrink-0 sm:h-8 sm:w-9 ${
          onViolet
            ? 'text-white/90 hover:bg-white/15 hover:text-white'
            : 'hover:text-foreground'
        }`}
        onClick={() => void copy()}
        aria-label={`Sao chép ${label}`}
        title="Sao chép"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden />
      </Button>
    </div>
  )
}

/** Tin checkout cũ vẫn `awaiting_payment` — cần `paidInThread` từ tin hệ thống mới hơn. */
function chatOrderDepositResolved(orderStatus: string, paidInThread: boolean): boolean {
  if (paidInThread) return true
  const s = orderStatus.trim()
  if (!s || s === 'awaiting_payment') return false
  return true
}

function depositResolvedMessage(
  orderStatus: string,
  paidInThread: boolean,
  sepayWebhookOnly: boolean,
  shopBrand: string
): string {
  if (!paidInThread) return ''
  const brand = shopBrand.trim() || 'Shop'
  if (sepayWebhookOnly) {
    return `Đơn đã đặt cọc — ${brand} đã nhận xác nhận thanh toán tự động. Quét lại QR trên app ngân hàng có thể báo đã thanh toán; không cần chuyển thêm.`
  }
  switch (orderStatus.trim()) {
    case 'paid_verified':
      return 'Đơn đã đặt cọc — shop đã xác nhận thanh toán.'
    case 'pending_manual_review':
      return 'Đơn đã đặt cọc — shop đang kiểm tra giao dịch.'
    case 'payment_checking':
      return 'Đơn đang được đối chiếu thanh toán.'
    default:
      return 'Đơn đã đặt cọc — cảm ơn bạn! Shop đã nhận hoặc đang đối chiếu chuyển khoản.'
  }
}

/** Tin hệ thống sau checkout: QR + STK (raw_payload từ guest-chat-ordering). */
function OrderPaymentPanel({
  raw,
  onViolet,
  orderPaymentProof,
  shopDisplayName = '',
}: {
  raw: Json | null
  onViolet: boolean
  orderPaymentProof?: OrderPaymentProofSlot | null
  /** Tên thương hiệu shop (không dùng tên nhà cung cấp thanh toán). */
  shopDisplayName?: string
}) {
  if (!raw || typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (o.source !== 'system_order' || o.order_payment_timing !== 'pay_now') return null
  const qrUrl = typeof o.order_payment_qr_url === 'string' ? o.order_payment_qr_url.trim() : ''
  if (!qrUrl || !/^https?:\/\//i.test(qrUrl)) return null

  const ref = typeof o.order_payment_reference === 'string' ? o.order_payment_reference.trim() : ''
  // W1.7 — ví điện tử: QR tĩnh merchant tự upload, không có "nội dung CK"/tài khoản ngân hàng.
  const isEwallet = o.order_payment_method === 'ewallet'
  const bankRaw = typeof o.order_bank_name === 'string' ? o.order_bank_name.trim() : ''
  const accRaw = typeof o.order_bank_account === 'string' ? o.order_bank_account.trim() : ''
  const holderRaw = typeof o.order_bank_holder === 'string' ? o.order_bank_holder.trim() : ''
  const enriched = isEwallet
    ? { bank_name: bankRaw, account_number: accRaw, account_holder: holderRaw }
    : enrichPaymentDisplayFromQrUrl(qrUrl, {
        bank_name: bankRaw,
        account_number: accRaw,
        account_holder: holderRaw,
      })
  const bank = displayBankName(enriched.bank_name)
  const acc = enriched.account_number
  const holder = enriched.account_holder
  const ewalletProviderLabel = typeof o.order_ewallet_provider_label === 'string' ? o.order_ewallet_provider_label.trim() : ''
  const ewalletAccountName = typeof o.order_ewallet_account_name === 'string' ? o.order_ewallet_account_name.trim() : ''
  const ewalletAccountNumber = typeof o.order_ewallet_account_number === 'string' ? o.order_ewallet_account_number.trim() : ''
  const reqRaw = o.order_required_amount
  const amount = typeof reqRaw === 'number' && Number.isFinite(reqRaw) ? Math.max(0, Math.round(reqRaw)) : 0
  const orderId = typeof o.order_id === 'string' ? o.order_id.trim() : ''
  const orderStatus = typeof o.order_status === 'string' ? o.order_status.trim() : ''
  const paidInThread = Boolean(orderId && orderPaymentProof?.paidDepositOrderIds?.has(orderId))
  const sepayWebhookOnly = Boolean(orderId && orderPaymentProof?.sepayWebhookOrderIds?.has(orderId))
  const depositDone = chatOrderDepositResolved(orderStatus, paidInThread)
  const isSepay = isSepayStyleOrderPayment({ payment_qr_url: qrUrl, payment_reference: ref })
  const transferMemo = bankTransferMemoFromPaymentReference(ref, isSepay)
  const orderCodeLabel = displayShopOrderCode(ref) || ref
  const shopBrand = shopDisplayName.trim() || 'Shop'
  const showProofCta =
    orderPaymentProof &&
    orderId &&
    orderStatus === 'awaiting_payment' &&
    !paidInThread &&
    !isSepay
  const showSepayDownloadCta =
    orderPaymentProof &&
    orderId &&
    orderStatus === 'awaiting_payment' &&
    !paidInThread &&
    isSepay
  const busyThis = showProofCta && orderPaymentProof.busyOrderId === orderId
  const viewInEmbed = Boolean(orderId && orderPaymentProof && typeof orderPaymentProof.onViewOrderDetail === 'function')
  const detailHref =
    !viewInEmbed && orderPaymentProof?.buildOrderDetailHref && orderId
      ? orderPaymentProof.buildOrderDetailHref(orderId)
      : ''
  const showOrderDetailCta = Boolean(
    orderPaymentProof &&
      orderId &&
      orderStatus === 'awaiting_payment' &&
      (viewInEmbed || Boolean(detailHref))
  )
  const showPaymentActionRow = Boolean(showProofCta || showSepayDownloadCta || showOrderDetailCta)

  return (
    <div
      className={`mt-2 max-w-full rounded-lg border p-2.5 sm:p-3 ${
        depositDone
          ? onViolet
            ? 'border-emerald-400/40 bg-emerald-950/35'
            : 'border-emerald-300/70 bg-emerald-50/90 dark:border-emerald-800/60 dark:bg-emerald-950/30'
          : onViolet
            ? 'border-white/25 bg-white/10'
            : 'border-border/60 bg-muted/25'
      }`}
    >
      <p className={`text-sm font-semibold sm:text-base ${onViolet ? 'text-white' : 'text-foreground'}`}>
        {depositDone ? 'Đã đặt cọc' : isEwallet ? 'Thanh toán ví điện tử' : 'Thanh toán chuyển khoản'}
      </p>
      {depositDone ? (
        <p
          className={`mt-1.5 text-sm leading-snug ${
            onViolet ? 'text-emerald-100' : 'text-emerald-900 dark:text-emerald-100'
          }`}
        >
          {depositResolvedMessage(orderStatus, paidInThread, sepayWebhookOnly, shopBrand)}
        </p>
      ) : null}
      {!depositDone ? (
        <>
      <div className="mt-2 flex justify-center px-0.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- URL VietQR ngoài, domain động */}
        <img
          src={qrUrl}
          alt="Mã QR chuyển khoản thanh toán đơn hàng"
          width={280}
          height={280}
          className={`h-auto w-full max-w-[280px] rounded-md border object-contain ${
            onViolet ? 'border-white/30 bg-white' : 'border-border/60 bg-white'
          }`}
          loading="lazy"
        />
      </div>
      {!isEwallet ? (
        <QrPayOpenBank
          className="mt-2"
          qrUrl={qrUrl}
          accountNumber={acc}
          bankCode={bank}
          amount={amount}
          description={transferMemo}
          accountName={holder}
        />
      ) : null}
      <div
        className={`mt-2 space-y-0 overflow-hidden rounded-md border px-1 sm:px-1.5 ${
          onViolet ? 'border-white/15 bg-black/10' : 'border-border/60 bg-background/50'
        }`}
      >
        {isEwallet ? (
          <>
            {ewalletProviderLabel ? (
              <CompactPaymentField label="Ví điện tử" value={ewalletProviderLabel} copyText={ewalletProviderLabel} onViolet={onViolet} />
            ) : null}
            {ewalletAccountNumber ? (
              <CompactPaymentField label="SĐT/Số TK ví" value={ewalletAccountNumber} copyText={ewalletAccountNumber} monospace onViolet={onViolet} />
            ) : null}
            {ewalletAccountName ? (
              <CompactPaymentField label="Chủ ví" value={ewalletAccountName} copyText={ewalletAccountName} onViolet={onViolet} />
            ) : null}
            {amount > 0 ? (
              <CompactPaymentField
                label="Số tiền"
                value={<>{new Intl.NumberFormat('vi-VN').format(amount)}đ</>}
                copyText={String(amount)}
                monospace
                onViolet={onViolet}
              />
            ) : null}
          </>
        ) : (
          <>
            {bank ? <CompactPaymentField label="Ngân hàng" value={bank} copyText={bank} onViolet={onViolet} /> : null}
            {acc ? (
              <CompactPaymentField label="STK" value={acc} copyText={acc} monospace onViolet={onViolet} />
            ) : null}
            {holder ? (
              <CompactPaymentField label="Chủ TK" value={holder} copyText={holder} onViolet={onViolet} />
            ) : null}
            {amount > 0 ? (
              <CompactPaymentField
                label="Số tiền"
                value={<>{new Intl.NumberFormat('vi-VN').format(amount)}đ</>}
                copyText={String(amount)}
                monospace
                onViolet={onViolet}
              />
            ) : null}
            {transferMemo ? (
              <CompactPaymentField
                label="Nội dung CK"
                value={<span className="font-mono">{transferMemo}</span>}
                copyText={transferMemo}
                monospace
                onViolet={onViolet}
              />
            ) : null}
          </>
        )}
      </div>
      <p className={`mt-1.5 text-[10px] leading-snug sm:text-[11px] ${onViolet ? 'text-white/75' : 'text-muted-foreground'}`}>
        {isEwallet ? (
          <>Quét mã QR bằng app ví điện tử, nhập đúng số tiền rồi gửi ảnh biên lai sau khi chuyển.</>
        ) : isSepay ? (
          <>
            Quét QR rồi nhập đúng «Nội dung CK». {shopBrand} nhận xác nhận tự động —{' '}
            <strong className={onViolet ? 'text-white' : 'text-foreground'}>không cần gửi ảnh biên lai</strong>.
          </>
        ) : (
          <>Quét QR rồi nhập đúng «Nội dung CK» (memo trên app). Có thể quét QR để điền sẵn.</>
        )}
      </p>
        </>
      ) : null}
      {depositDone && orderId && orderPaymentProof?.onViewOrderDetail ? (
        <div className="mt-2">
          <Button
            type="button"
            size="sm"
            className={`h-10 w-full text-sm font-medium ${
              onViolet ? 'border-white/35 bg-white/10 text-white hover:bg-white/18' : ''
            }`}
            variant={onViolet ? 'outline' : 'secondary'}
            onClick={() => orderPaymentProof.onViewOrderDetail!(orderId)}
          >
            Xem chi tiết đơn hàng
          </Button>
        </div>
      ) : depositDone && orderId && detailHref ? (
        <div className="mt-2">
          <Button
            type="button"
            size="sm"
            className={`h-10 w-full text-sm font-medium ${
              onViolet ? 'border-white/35 bg-white/10 text-white hover:bg-white/18' : ''
            }`}
            variant={onViolet ? 'outline' : 'secondary'}
            asChild
          >
            <a
              href={detailHref}
              rel="noopener noreferrer"
              onClick={(e) => {
                e.preventDefault()
                openGuestProductDetailUrl(detailHref)
              }}
            >
              Xem chi tiết đơn hàng
            </a>
          </Button>
        </div>
      ) : null}
      {showPaymentActionRow && orderPaymentProof && !depositDone ? (
        <div className="mt-2 space-y-2">
          <div
            className={`grid gap-1.5 ${
              (showProofCta || showSepayDownloadCta) && showOrderDetailCta ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {showSepayDownloadCta ? (
              <Button
                type="button"
                size="sm"
                className={`h-10 w-full text-sm font-medium ${
                  onViolet
                    ? 'border border-white/35 bg-white/15 text-white hover:bg-white/25'
                    : ''
                }`}
                variant={onViolet ? 'outline' : 'default'}
                asChild
              >
                <a
                  href={sepayQrUrlForDownload(qrUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                >
                  Tải mã QR đơn hàng
                </a>
              </Button>
            ) : showProofCta ? (
              <Button
                type="button"
                size="sm"
                className={`h-10 w-full gap-1.5 text-sm font-medium ${
                  onViolet
                    ? 'border border-white/35 bg-white/15 text-white hover:bg-white/25'
                    : ''
                }`}
                variant={onViolet ? 'outline' : 'default'}
                disabled={Boolean(orderPaymentProof.busyOrderId)}
                onClick={() => orderPaymentProof.onPickProof(orderId)}
              >
                {busyThis ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />
                    Đang tải ảnh và đối chiếu…
                  </>
                ) : (
                  <>Gửi ảnh giao dịch{orderCodeLabel ? ` · ${orderCodeLabel}` : ''}</>
                )}
              </Button>
            ) : null}
            {showOrderDetailCta && viewInEmbed && orderPaymentProof?.onViewOrderDetail ? (
              <Button
                type="button"
                size="sm"
                className={`h-10 w-full text-sm font-medium ${
                  onViolet ? 'border-white/35 bg-white/10 text-white hover:bg-white/18' : ''
                }`}
                variant={onViolet ? 'outline' : 'secondary'}
                onClick={() => orderPaymentProof.onViewOrderDetail!(orderId)}
              >
                Xem chi tiết đơn hàng
              </Button>
            ) : showOrderDetailCta && detailHref ? (
              <Button
                type="button"
                size="sm"
                className={`h-10 w-full text-sm font-medium ${
                  onViolet ? 'border-white/35 bg-white/10 text-white hover:bg-white/18' : ''
                }`}
                variant={onViolet ? 'outline' : 'secondary'}
                asChild
              >
                <a
                  href={detailHref}
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault()
                    openGuestProductDetailUrl(detailHref)
                  }}
                >
                  Xem chi tiết đơn hàng
                </a>
              </Button>
            ) : null}
          </div>
          {showProofCta ? (
            <p className={`text-center text-xs leading-snug sm:text-[13px] ${onViolet ? 'text-white/75' : 'text-muted-foreground'}`}>
              Chỉ dùng nút gửi ảnh cho biên lai đúng mã đơn; không gửi qua ô đính ảnh chat.
            </p>
          ) : showSepayDownloadCta ? (
            <p className={`text-center text-[10px] leading-snug sm:text-[11px] ${onViolet ? 'text-white/75' : 'text-muted-foreground'}`}>
              Tải ảnh QR về máy khi cần — chuyển khoản đúng «Nội dung CK»; {shopBrand} nhận xác nhận tự động.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export type CustomerCareMessageBodyTone = 'default' | 'onViolet'

export type CustomerCareMessageBodyLabels = {
  /** Nút / gợi ý dưới thẻ sản phẩm AI (a11y + hiển thị). */
  productCardOpenProduct: string
  /** Mở trang sản phẩm (luôn phía trên nút tư vấn/mua khi có link). */
  productCardViewDetails?: string
  /** Ô video cạnh ảnh (khi có `product_video_url`). */
  productCardViewVideo?: string
  /** a11y nút đóng dialog video. */
  productCardCloseVideo?: string
  /** Nút mua (cạnh «Tư vấn» trên thẻ SP). */
  productCardBuyProduct?: string
  /** Nút thêm sản phẩm vào giỏ hàng. */
  productCardAddToCart?: string
}

function AiProductCards({
  cards,
  labels,
  onProductCardPick,
  onProductCardBuy,
  onProductCardAddToCart,
  resolveProductDetailHref,
  onPreviewImage,
  onPreviewVideo,
}: {
  cards: PartnerAiProductCard[]
  labels?: CustomerCareMessageBodyLabels
  onProductCardPick?: (card: PartnerAiProductCard) => void
  /** Widget khách: mua ngay (trái) — mở form đặt, không gửi tin tư vấn. */
  onProductCardBuy?: (card: PartnerAiProductCard) => void
  /** Widget khách: thêm sản phẩm vào giỏ hàng. */
  onProductCardAddToCart?: (card: PartnerAiProductCard) => void
  /** PDP shop. Trả chuỗi rỗng khi không được mở link nguồn Trung Quốc. */
  resolveProductDetailHref?: (card: PartnerAiProductCard) => string
  onPreviewImage: (imageUrl: string) => void
  onPreviewVideo: (videoUrl: string) => void
}) {
  /** Mỗi nút một trạng thái — chỉ nút vừa bấm đổi màu. */
  const [tappedBtns, setTappedBtns] = useState(() => new Set<string>())
  const markTapped = (id: string) => {
    setTappedBtns((prev) => new Set(prev).add(id))
  }
  const isTapped = (id: string) => tappedBtns.has(id)

  if (!cards.length) return null

  const consultLabel = labels?.productCardOpenProduct?.trim()
  const buyLabel = labels?.productCardBuyProduct?.trim()
  const addToCartLabel = labels?.productCardAddToCart?.trim()
  const viewDetailsLabel = labels?.productCardViewDetails?.trim() || 'Xem chi tiết'
  const viewVideoLabel = labels?.productCardViewVideo?.trim() || 'Xem video'
  return (
    <div className="-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
      {cards.map((p, idx) => {
        const priceLabel = formatVndPrice(p.price_hint)
        const pickable = typeof onProductCardPick === 'function'
        const sourceHref =
          typeof p.product_url === 'string' && /^https?:\/\//i.test(p.product_url.trim()) ? p.product_url.trim() : ''
        const resolvedDetail = resolveProductDetailHref?.(p)?.trim() ?? ''
        const detailHref = resolveProductDetailHref ? resolvedDetail : sourceHref
        const showDualBuyConsult =
          Boolean(pickable) &&
          Boolean(consultLabel) &&
          Boolean(buyLabel) &&
          Boolean(sourceHref) &&
          typeof onProductCardBuy === 'function'
        const cta = consultLabel
        const ctaAria = cta ? `${p.name}. ${cta}` : p.name
        const detailAria = `${p.name}. ${viewDetailsLabel}`
        const showDetailRow = Boolean(detailHref && viewDetailsLabel)
        const rawVideo = (p.product_video_url ?? '').trim()
        const videoUrl = rawVideo && /^https?:\/\//i.test(rawVideo) ? rawVideo : ''
        const ytThumb = videoUrl ? youtubeThumbnailUrl(videoUrl) : null
        const cardBtnBase = `${idx}::${p.product_url ?? p.name ?? ''}`
        const idDetail = `${cardBtnBase}::detail`
        const idBuy = `${cardBtnBase}::buy`
        const idCart = `${cardBtnBase}::cart`
        const idConsult = `${cardBtnBase}::consult`
        const idCtaOnly = `${cardBtnBase}::cta`
        const displayImageUrl = p.image_url ? resolveExternalImageDisplayUrl(p.image_url) : ''
        return (
          <div
            key={`${idx}-${p.product_url}`}
            className={`${videoUrl ? 'w-[13.25rem]' : 'w-36'} shrink-0 snap-start overflow-hidden rounded-lg border border-border/60 bg-card text-foreground shadow-sm transition-opacity hover:opacity-95`}
            aria-label={pickable ? undefined : showDetailRow ? detailAria : ctaAria}
          >
            <div className="flex gap-1">
              <div className="min-w-0 flex-1">
                {displayImageUrl ? (
                  detailHref ? (
                    <a
                      href={detailHref}
                      rel="noopener noreferrer"
                      className="block w-full outline-none transition-opacity hover:opacity-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      onClick={(ev) => {
                        ev.preventDefault()
                        ev.stopPropagation()
                        openGuestProductDetailUrl(detailHref)
                      }}
                      aria-label={detailAria}
                    >
                      <ShopCdnImg
                        src={displayImageUrl}
                        alt=""
                        className="h-28 w-full bg-muted/30 object-contain"
                        loading="lazy"
                      />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="block w-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      onClick={(ev) => {
                        ev.stopPropagation()
                        onPreviewImage(displayImageUrl)
                      }}
                      aria-label={`Xem ảnh lớn: ${p.name}`}
                    >
                      <ShopCdnImg
                        src={displayImageUrl}
                        alt=""
                        className="h-28 w-full bg-muted/30 object-contain"
                        loading="lazy"
                      />
                    </button>
                  )
                ) : (
                  <div className="h-28 w-full bg-muted/30" />
                )}
              </div>
              {videoUrl ? (
                <button
                  type="button"
                  className="relative h-28 w-[4.25rem] shrink-0 overflow-hidden rounded-md border border-border/60 bg-muted/40 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onPreviewVideo(videoUrl)
                  }}
                  aria-label={`${viewVideoLabel}: ${p.name}`}
                >
                  {ytThumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ytThumb} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <DirectVideoStripThumbnail src={videoUrl} onViolet={false} />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Play className="h-7 w-7 text-white drop-shadow-md" strokeWidth={1.75} aria-hidden />
                  </span>
                </button>
              ) : null}
            </div>
            <div className="flex flex-col gap-1 px-1.5 py-1.5 text-left text-foreground">
              <p
                className="w-full min-w-0 truncate text-[11px] tabular-nums leading-none text-muted-foreground"
                title={priceLabel ?? undefined}
              >
                {priceLabel ?? '\u00a0'}
              </p>
              {showDetailRow ? (
                <a
                  href={detailHref}
                  rel="noopener noreferrer"
                  className={`flex h-8 w-full min-w-0 items-center justify-center rounded-md border px-1 text-[10px] font-semibold leading-snug transition-colors duration-150 active:scale-[0.99] sm:text-[10px] ${
                    isTapped(idDetail)
                      ? 'border-emerald-600/45 bg-emerald-100 !text-emerald-950 ring-1 ring-emerald-500/40 dark:bg-emerald-950/50 dark:!text-emerald-50'
                      : 'border-border/80 bg-background !text-foreground hover:bg-muted/60 hover:!text-foreground'
                  }`}
                  onClick={(ev) => {
                    ev.preventDefault()
                    ev.stopPropagation()
                    openGuestProductDetailUrl(detailHref)
                    markTapped(idDetail)
                  }}
                  aria-label={detailAria}
                  lang="vi"
                >
                  <span className="block w-full text-center leading-snug [overflow-wrap:anywhere]">{viewDetailsLabel}</span>
                </a>
              ) : null}
              {showDualBuyConsult ? (
                <div className={`grid gap-1 ${addToCartLabel && onProductCardAddToCart ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    className={`flex h-8 min-w-0 items-center justify-center rounded-md px-1 text-[10px] font-semibold leading-snug transition-colors duration-150 active:scale-[0.99] sm:text-[10px] ${
                      isTapped(idBuy)
                        ? 'bg-emerald-600 !text-white ring-1 ring-emerald-500/60'
                        : 'bg-primary !text-primary-foreground hover:bg-primary/90'
                    }`}
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onProductCardBuy?.(p)
                      markTapped(idBuy)
                    }}
                    aria-label={`${p.name}. ${buyLabel ?? ''}`}
                    aria-pressed={isTapped(idBuy)}
                    lang="vi"
                  >
                    <span className="block w-full text-center leading-snug [overflow-wrap:anywhere]">{buyLabel}</span>
                  </button>
                  {addToCartLabel && onProductCardAddToCart ? (
                    <button
                      type="button"
                      className={`flex h-8 min-w-0 items-center justify-center rounded-md border px-1 text-[10px] font-semibold leading-snug transition-colors duration-150 active:scale-[0.99] sm:text-[10px] ${
                        isTapped(idCart)
                          ? 'border-emerald-600/45 bg-emerald-100 !text-emerald-950 ring-1 ring-emerald-500/40 dark:bg-emerald-950/50 dark:!text-emerald-50'
                          : 'border-border/80 bg-background !text-foreground hover:bg-muted/60 hover:!text-foreground'
                      }`}
                      onClick={(ev) => {
                        ev.stopPropagation()
                        onProductCardAddToCart?.(p)
                        markTapped(idCart)
                      }}
                      aria-label={`${p.name}. ${addToCartLabel}`}
                      aria-pressed={isTapped(idCart)}
                      lang="vi"
                    >
                      <span className="block w-full text-center leading-snug [overflow-wrap:anywhere]">{addToCartLabel}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={`flex h-8 min-w-0 items-center justify-center rounded-md border px-1 text-[10px] font-semibold leading-snug transition-colors duration-150 active:scale-[0.99] sm:text-[10px] ${
                      isTapped(idConsult)
                        ? 'border-emerald-600/45 bg-emerald-100 !text-emerald-950 ring-1 ring-emerald-500/40 dark:bg-emerald-950/50 dark:!text-emerald-50'
                        : 'border-border/80 bg-background !text-foreground hover:bg-muted/60 hover:!text-foreground'
                    }`}
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onProductCardPick?.(p)
                      markTapped(idConsult)
                    }}
                    aria-label={`${p.name}. ${consultLabel ?? ''}`}
                    aria-pressed={isTapped(idConsult)}
                    lang="vi"
                  >
                    <span className="block w-full text-center leading-snug [overflow-wrap:anywhere]">{consultLabel}</span>
                  </button>
                </div>
              ) : cta && pickable ? (
                <button
                  type="button"
                  className={`flex h-8 w-full min-w-0 items-center justify-center rounded-md px-1 text-[10px] font-semibold leading-snug transition-colors duration-150 active:scale-[0.99] sm:text-[10px] ${
                    isTapped(idCtaOnly)
                      ? 'bg-emerald-600/15 !text-emerald-950 ring-1 ring-emerald-600/35 dark:bg-emerald-500/25 dark:!text-emerald-50'
                      : 'bg-primary/10 !text-primary hover:bg-primary/15 hover:!text-primary'
                  }`}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onProductCardPick?.(p)
                    markTapped(idCtaOnly)
                  }}
                  aria-label={ctaAria}
                  aria-pressed={isTapped(idCtaOnly)}
                  lang="vi"
                >
                  <span className="block w-full text-center leading-snug [overflow-wrap:anywhere]">{cta}</span>
                </button>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Hiển thị nội dung tin (chữ + ảnh khách/shop widget nếu có). */
export function CustomerCareMessageBody({
  row,
  tone = 'default',
  labels,
  onProductCardPick,
  onProductCardBuy,
  onProductCardAddToCart,
  resolveProductDetailHref,
  orderPaymentProof,
  shopDisplayName = '',
  openMessageLinksInSameTab = false,
  showVisionCandidates = false,
  /** Guest chat: tin **khách** chỉ chữ bên phải — carousel `ai_product_cards` / vision map chỉ hiện ở tin **shop** (trái). */
  renderAiProductCarousel = true,
}: {
  row: Row
  tone?: CustomerCareMessageBodyTone
  labels?: CustomerCareMessageBodyLabels
  onProductCardPick?: (card: PartnerAiProductCard) => void
  /** Trang guest: «Mua ngay» (cột trái khi có cặp Mua | Tư vấn). */
  onProductCardBuy?: (card: PartnerAiProductCard) => void
  /** Trang guest: thêm sản phẩm vào giỏ hàng. */
  onProductCardAddToCart?: (card: PartnerAiProductCard) => void
  /** PDP shop cho «Xem chi tiết» / ảnh thẻ. Không trả link 1688 / Taobao / Tmall. */
  resolveProductDetailHref?: (card: PartnerAiProductCard) => string
  /** Trang guest: nút gửi biên lai gắn với đơn trong khối QR. */
  orderPaymentProof?: OrderPaymentProofSlot | null
  /** Tên hiển thị của shop (widget khách). */
  shopDisplayName?: string
  /** Trang `/messaging/p/...`: URL trong tin dùng policy guest (iOS luôn cùng tab; Android/desktop màn rộng tab mới). */
  openMessageLinksInSameTab?: boolean
  /** Hiện thẻ từ `vision_candidates` — chỉ tin **shop** (outbound). Tin khách giữ payload để chọn mẫu, không vẽ carousel (tránh trùng tin nhắc). */
  showVisionCandidates?: boolean
  /** Guest chat: tin **khách** chỉ chữ bên phải — carousel `ai_product_cards` / vision map chỉ hiện ở tin **shop** (trái). */
  renderAiProductCarousel?: boolean
}) {
  const url = imageUrlFromPayload(row.raw_payload)
  const caption = row.body.replace(/^📷\s*/u, '').replace(/^≡ƒô╖\s*/u, '').trim()
  const onViolet = tone === 'onViolet'
  const productCards = aiProductCardsFromPayload(row.raw_payload)
  const featureOpens = itFeatureOpenButtonsFromPayload(row.raw_payload)
  const zaloOpen = humanZaloButtonFromPayload(row.raw_payload)
  const visionCards = showVisionCandidates ? visionCandidateCardsFromPayload(row.raw_payload) : []
  /**
   * `VisionCandidateCard.product_url` là optional, còn `PartnerAiProductCard.product_url` bắt buộc string.
   * Khi vision không có `product_url` (chỉ có ảnh tham khảo), ta map về '' để fit type — UI thẻ vẫn ẩn link ngoài khi rỗng.
   */
  const cardsToRender: PartnerAiProductCard[] =
    productCards.length > 0
      ? productCards
      : visionCards.map((c) => ({ ...c, product_url: c.product_url ?? '' }))
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const [videoLightboxSrc, setVideoLightboxSrc] = useState<string | null>(null)
  const displayUrl = url
    ? guestChatSameOriginImageSrc(url) || resolveExternalImageDisplayUrl(url)
    : null

  return (
    <div
      className={`min-w-0 max-w-full space-y-2 break-words [overflow-wrap:anywhere] ${onViolet ? '[&_a]:text-white/90 [&_img]:border-white/25' : ''}`}
    >
      {displayUrl ? (
        <button
          type="button"
          className="block max-w-sm cursor-zoom-in text-left"
          onClick={(e) => {
            const img = e.currentTarget.querySelector('img')
            setLightboxSrc(img?.currentSrc || displayUrl)
          }}
          aria-label="Xem ảnh lớn"
        >
          <ChatPayloadImage
            src={displayUrl}
            className={`max-h-52 w-full rounded-lg border object-contain ${onViolet ? 'border-white/25 bg-white/10' : 'border-border/60 bg-muted/30'}`}
          />
        </button>
      ) : null}
      {caption ? (
        <MessageTextWithLinks
          text={caption}
          sameTab={openMessageLinksInSameTab}
          className={`whitespace-pre-wrap break-words ${onViolet ? 'text-white' : ''}`}
          linkClassName={
            onViolet
              ? 'break-all text-white/90 underline underline-offset-2 hover:text-white'
              : 'break-all text-primary underline underline-offset-2 hover:text-primary/90'
          }
        />
      ) : null}
      {zaloOpen ? (
        <a
          href={zaloOpen.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center rounded-md bg-[#0068FF] px-3 text-xs font-medium text-white hover:bg-[#0054d1]"
        >
          {zaloOpen.buttonLabel}
        </a>
      ) : null}
      {featureOpens.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {featureOpens.map((featureOpen) => (
            <button
              key={featureOpen.href}
              type="button"
              className="inline-flex h-8 items-center rounded-md bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700"
              onClick={() => openGuestProductDetailUrl(featureOpen.href)}
            >
              {featureOpen.buttonLabel}
            </button>
          ))}
        </div>
      ) : null}
      <OrderPaymentPanel
        raw={row.raw_payload}
        onViolet={onViolet}
        orderPaymentProof={orderPaymentProof}
        shopDisplayName={shopDisplayName}
      />
      {renderAiProductCarousel ? (
        onViolet ? (
          <div className="isolate text-foreground [&_a]:!text-foreground">
            <AiProductCards
              cards={cardsToRender}
              labels={labels}
              onProductCardPick={onProductCardPick}
              onProductCardBuy={onProductCardBuy}
              onProductCardAddToCart={onProductCardAddToCart}
              resolveProductDetailHref={resolveProductDetailHref}
              onPreviewImage={setLightboxSrc}
              onPreviewVideo={setVideoLightboxSrc}
            />
          </div>
        ) : (
          <AiProductCards
            cards={cardsToRender}
            labels={labels}
            onProductCardPick={onProductCardPick}
            onProductCardBuy={onProductCardBuy}
            onProductCardAddToCart={onProductCardAddToCart}
            resolveProductDetailHref={resolveProductDetailHref}
            onPreviewImage={setLightboxSrc}
            onPreviewVideo={setVideoLightboxSrc}
          />
        )
      ) : null}
      {!url && !caption && !(renderAiProductCarousel && cardsToRender.length) && row.body ? (
        <MessageTextWithLinks
          text={row.body}
          sameTab={openMessageLinksInSameTab}
          className={`whitespace-pre-wrap break-words ${onViolet ? 'text-white' : ''}`}
          linkClassName={
            onViolet
              ? 'break-all text-white/90 underline underline-offset-2 hover:text-white'
              : 'break-all text-primary underline underline-offset-2 hover:text-primary/90'
          }
        />
      ) : null}
      <MessageImagePreviewDialog src={lightboxSrc} onOpenChange={(open) => !open && setLightboxSrc(null)} />
      <MessageVideoFullscreenDialog
        src={videoLightboxSrc}
        onOpenChange={(open) => !open && setVideoLightboxSrc(null)}
        closeLabel={labels?.productCardCloseVideo?.trim() || 'Đóng video'}
      />
    </div>
  )
}
