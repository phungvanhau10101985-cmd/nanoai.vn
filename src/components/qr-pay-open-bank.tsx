'use client'
/* eslint-disable @next/next/no-img-element -- bank app icons and VietQR are external CDN urls */

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Smartphone } from 'lucide-react'
import type { WebLocale } from '@/lib/i18n/config'
import { readWebLocaleFromDocumentCookie } from '@/lib/i18n/read-web-locale-cookie'
import {
  QR_PAY_OPEN_APPS,
  buildVietQrAppPayUrl,
  detectQrPayPlatform,
  resolveQrPayTransfer,
  vietQrBankAppIconUrl,
  type QrPayPlatform,
  type QrPayTransfer,
} from '@/lib/sepay-qr'

const PREVIEW_COUNT = 6

type Copy = {
  openBank: string
  payViaBank: string
  foundQr: string
  openApp: string
  open: string
  more: string
  less: string
  close: string
  sheetHint: string
  cannotOpen: string
  depositWord: string
  contentWord: string
  footnote: string
}

const COPY: Record<WebLocale, Copy> = {
  vi: {
    openBank: 'Mở ngân hàng',
    payViaBank: 'Thanh toán cọc qua ngân hàng',
    foundQr: 'Đã tìm thấy mã QR – Chọn phương thức thanh toán',
    openApp: 'Mở ứng dụng',
    open: 'Mở',
    more: 'Xem thêm ngân hàng',
    less: 'Thu gọn',
    close: 'Đóng',
    sheetHint: 'Bấm Mở để app nhận đúng mã QR này: số tiền và nội dung đã điền, chỉ cần đăng nhập rồi xác nhận.',
    cannotOpen: 'Không mở được',
    depositWord: 'Cọc',
    contentWord: 'nội dung',
    footnote:
      'Nút Mở gửi mã QR sang app, không chỉ mở trang chủ ngân hàng. Vietcombank, Agribank và MoMo không nhận link này — hãy quét mã QR phía trên. Kiểm tra số tiền và nội dung trước khi xác nhận.',
  },
  en: {
    openBank: 'Open a bank app',
    payViaBank: 'Pay the deposit in a bank app',
    foundQr: 'QR found — choose how to pay',
    openApp: 'Open an app',
    open: 'Open',
    more: 'More banks',
    less: 'Show less',
    close: 'Close',
    sheetHint: 'Open sends this QR to the app with the amount and memo filled in. Sign in, then confirm.',
    cannotOpen: 'Cannot open',
    depositWord: 'Deposit',
    contentWord: 'memo',
    footnote:
      'Open sends the QR to the app, not just the bank home screen. Vietcombank, Agribank, and MoMo do not accept this link — scan the QR above. Check the amount and memo before you confirm.',
  },
  zh: {
    openBank: '打开银行应用',
    payViaBank: '用银行应用支付定金',
    foundQr: '已找到二维码 — 选择支付方式',
    openApp: '打开应用',
    open: '打开',
    more: '更多银行',
    less: '收起',
    close: '关闭',
    sheetHint: '点「打开」会把这张二维码交给应用，金额和备注已填好。登录后确认即可。',
    cannotOpen: '无法打开',
    depositWord: '定金',
    contentWord: '备注',
    footnote: '「打开」会把二维码发给应用，而不是只打开银行首页。Vietcombank、Agribank 和 MoMo 不支持此链接，请扫描上方二维码。确认前请核对金额和备注。',
  },
  ja: {
    openBank: '銀行アプリを開く',
    payViaBank: '銀行アプリでデポジットを支払う',
    foundQr: 'QRを検出 — 支払い方法を選択',
    openApp: 'アプリを開く',
    open: '開く',
    more: '他の銀行',
    less: '閉じる',
    close: '閉じる',
    sheetHint: '「開く」でこのQRがアプリに渡ります。金額と内容は入力済みです。ログインして確認してください。',
    cannotOpen: '開けません',
    depositWord: 'デポジット',
    contentWord: '内容',
    footnote:
      '「開く」は銀行のホームではなくQRをアプリへ送ります。Vietcombank、Agribank、MoMoはこのリンクに対応していません。上のQRを読み取り、金額と内容を確認してから確定してください。',
  },
  ko: {
    openBank: '은행 앱 열기',
    payViaBank: '은행 앱으로 보증금 결제',
    foundQr: 'QR을 찾았습니다 — 결제 수단 선택',
    openApp: '앱 열기',
    open: '열기',
    more: '은행 더 보기',
    less: '접기',
    close: '닫기',
    sheetHint: '열기를 누르면 이 QR이 앱으로 전달되고 금액과 내용이 채워집니다. 로그인한 뒤 확인하세요.',
    cannotOpen: '열 수 없음',
    depositWord: '보증금',
    contentWord: '내용',
    footnote:
      '열기는 은행 홈이 아니라 QR을 앱으로 보냅니다. Vietcombank, Agribank, MoMo는 이 링크를 받지 않습니다. 위 QR을 스캔하고 금액과 내용을 확인한 뒤 확정하세요.',
  },
}

const SHEET_CSS = `
.pw-qr-pay-overlay{position:fixed;inset:0;z-index:10050;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.5)}
@media(min-width:640px){.pw-qr-pay-overlay{align-items:center;padding:16px}}
.pw-qr-pay-sheet{display:flex;flex-direction:column;width:100%;max-width:28rem;max-height:92vh;overflow:hidden;background:#fff;color:#111827;border-radius:16px 16px 0 0;box-shadow:0 20px 40px rgba(0,0,0,.22);font-family:var(--pw-font-ui),"Be Vietnam Pro","Segoe UI",system-ui,sans-serif}
@media(min-width:640px){.pw-qr-pay-sheet{border-radius:16px}}
.pw-qr-pay-head{flex:0 0 auto;padding:8px 16px 12px}
.pw-qr-pay-handle{width:40px;height:4px;margin:0 auto 12px;border-radius:999px;background:#d1d5db}
.pw-qr-pay-title-row{display:flex;align-items:flex-start;gap:12px}
.pw-qr-pay-title{flex:1;margin:0;font-size:17px;font-weight:700;line-height:1.35;color:#111827}
.pw-qr-pay-close{display:flex;width:32px;height:32px;flex:0 0 auto;align-items:center;justify-content:center;border:0;border-radius:999px;background:transparent;color:#6b7280;cursor:pointer}
.pw-qr-pay-close:hover{background:#f3f4f6}
.pw-qr-pay-sub{margin:4px 0 0;font-size:14px;line-height:1.4;color:#4b5563}
.pw-qr-pay-sub strong{color:#111827;font-weight:700}
.pw-qr-pay-memo{font-family:ui-monospace,Menlo,monospace}
.pw-qr-pay-body{min-height:0;flex:1 1 auto;overflow:auto;padding:0 16px 20px}
.pw-qr-pay-qr{display:flex;flex-direction:column;align-items:center;margin-bottom:16px}
.pw-qr-pay-qr-frame{border:1px solid #e5e7eb;border-radius:12px;background:#fff;padding:8px}
.pw-qr-pay-sheet img.pw-qr-pay-sheet-qr{display:block;width:160px!important;height:160px!important;max-width:160px!important;object-fit:contain!important;border:0!important;box-shadow:none!important;border-radius:8px!important;background:#fff}
.pw-qr-pay-hint{margin:8px 0 0;max-width:280px;text-align:center;font-size:12px;line-height:1.4;color:#6b7280}
.pw-qr-pay-apps-label{margin:0 0 4px;font-size:14px;font-weight:700;color:#111827}
.pw-qr-pay-apps{list-style:none;margin:0;padding:0}
.pw-qr-pay-app{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #f3f4f6}
.pw-qr-pay-sheet img.pw-qr-pay-app-icon{display:block;width:40px!important;height:40px!important;min-width:40px!important;max-width:40px!important;flex:0 0 40px;object-fit:cover!important;border:0!important;box-shadow:none!important;border-radius:999px!important;background:#f3f4f6}
.pw-qr-pay-app-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;font-weight:600;color:#111827}
.pw-qr-pay-open{display:inline-flex;align-items:center;justify-content:center;min-width:4.5rem;height:36px;padding:0 12px;border-radius:8px;background:#f3f4f6;color:#1f2937;font-size:14px;font-weight:700;text-decoration:none}
.pw-qr-pay-open:hover{background:#e5e7eb}
.pw-qr-pay-miss{font-size:12px;color:#9ca3af;white-space:nowrap}
.pw-qr-pay-more{display:block;width:100%;margin-top:8px;padding:8px;border:0;background:transparent;color:var(--pw-primary,#047857);font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.pw-qr-pay-note{margin:12px 0 0;font-size:11px;line-height:1.45;color:#6b7280}
.pw-qr-pay-trigger{display:flex;align-items:center;justify-content:center;gap:8px}
`

export type QrPayOpenBankProps = {
  qrUrl?: string | null
  accountNumber?: string | null
  bankCode?: string | null
  amount?: number | null
  description?: string | null
  accountName?: string | null
  locale?: WebLocale | null
  className?: string
  /** Shop deposit uses the buy-color button. Platform pages keep the default label. */
  appearance?: 'platform' | 'shop'
  buttonLabel?: string
}

function formatVndAmount(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}₫`
}

/**
 * Nút mở sheet app ngân hàng. Bấm «Mở» mở app và điền sẵn STK, số tiền, nội dung CK.
 * Icon nằm trong sheet, không nằm trong ô QR — CSS ảnh QR không được phình icon.
 * Ẩn khi QR không phải chuyển khoản VietQR/SePay.
 */
export function QrPayOpenBank({
  qrUrl,
  accountNumber,
  bankCode,
  amount,
  description,
  accountName,
  locale,
  className,
  appearance = 'platform',
  buttonLabel,
}: QrPayOpenBankProps) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [platform, setPlatform] = useState<QrPayPlatform>('other')
  const [cookieLocale, setCookieLocale] = useState<WebLocale>('vi')
  useEffect(() => {
    setPlatform(detectQrPayPlatform(navigator.userAgent))
    if (locale) return
    setCookieLocale(readWebLocaleFromDocumentCookie())
  }, [locale])
  useEffect(() => {
    if (!open) {
      setShowAll(false)
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  const copy = COPY[locale || cookieLocale] || COPY.vi
  const transfer = useMemo(
    () =>
      resolveQrPayTransfer({
        qrUrl,
        accountNumber,
        bankCode,
        amount,
        description,
        accountName,
      }),
    [qrUrl, accountNumber, bankCode, amount, description, accountName],
  )
  if (!transfer) return null
  const label = buttonLabel || (appearance === 'shop' ? copy.payViaBank : copy.openBank)
  const triggerClass =
    appearance === 'shop'
      ? 'pw-shop-btn pw-shop-btn-buy pw-shop-deposit-bank-pay'
      : 'pw-qr-pay-trigger h-11 w-full rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700'

  return (
    <div className={[appearance === 'shop' ? 'pw-shop-deposit-bank-pay-wrap' : '', className].filter(Boolean).join(' ') || undefined}>
      <button type="button" className={triggerClass} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {appearance === 'shop' ? null : <Smartphone className="h-4 w-4" aria-hidden />}
        {label}
      </button>
      {open ? createPortal(
        <BankPaySheet
          titleId={titleId}
          closeRef={closeRef}
          copy={copy}
          transfer={transfer}
          platform={platform}
          qrUrl={qrUrl}
          showAll={showAll}
          onToggleAll={() => setShowAll((value) => !value)}
          onClose={() => setOpen(false)}
        />,
        document.body,
      ) : null}
    </div>
  )
}

function BankPaySheet({
  titleId,
  closeRef,
  copy,
  transfer,
  platform,
  qrUrl,
  showAll,
  onToggleAll,
  onClose,
}: {
  titleId: string
  closeRef: RefObject<HTMLButtonElement | null>
  copy: Copy
  transfer: QrPayTransfer
  platform: QrPayPlatform
  qrUrl?: string | null
  showAll: boolean
  onToggleAll: () => void
  onClose: () => void
}) {
  const apps = showAll ? QR_PAY_OPEN_APPS : QR_PAY_OPEN_APPS.slice(0, PREVIEW_COUNT)
  const qr = (qrUrl || '').trim()
  return (
    <div className="pw-qr-pay-overlay" role="presentation" onClick={onClose}>
      <style>{SHEET_CSS}</style>
      <div
        className="pw-qr-pay-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="pw-qr-pay-head">
          <div className="pw-qr-pay-handle" aria-hidden />
          <div className="pw-qr-pay-title-row">
            <h2 id={titleId} className="pw-qr-pay-title">{copy.foundQr}</h2>
            <button ref={closeRef} type="button" className="pw-qr-pay-close" aria-label={copy.close} onClick={onClose}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" width="20" height="20" aria-hidden>
                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </div>
          {transfer.amount > 0 ? (
            <p className="pw-qr-pay-sub">
              {copy.depositWord} <strong>{formatVndAmount(transfer.amount)}</strong>
              {transfer.description ? (
                <>
                  {' '}
                  · {copy.contentWord} <strong className="pw-qr-pay-memo">{transfer.description}</strong>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
        <div className="pw-qr-pay-body">
          {qr ? (
            <div className="pw-qr-pay-qr">
              <div className="pw-qr-pay-qr-frame">
                <img className="pw-qr-pay-sheet-qr" src={qr} alt="" width={160} height={160} />
              </div>
              <p className="pw-qr-pay-hint">{copy.sheetHint}</p>
            </div>
          ) : null}
          <p className="pw-qr-pay-apps-label">{copy.openApp}</p>
          <ul className="pw-qr-pay-apps">
            {apps.map((app) => {
              const href = buildVietQrAppPayUrl(app.appId, transfer, platform)
              return (
                <li key={app.appId} className="pw-qr-pay-app">
                  <img
                    className="pw-qr-pay-app-icon"
                    src={vietQrBankAppIconUrl(app.iconId || app.appId)}
                    alt=""
                    width={40}
                    height={40}
                  />
                  <span className="pw-qr-pay-app-name">{app.name}</span>
                  {href ? (
                    <a className="pw-qr-pay-open" href={href}>{copy.open}</a>
                  ) : (
                    <span className="pw-qr-pay-miss">{copy.cannotOpen}</span>
                  )}
                </li>
              )
            })}
          </ul>
          {QR_PAY_OPEN_APPS.length > PREVIEW_COUNT ? (
            <button type="button" className="pw-qr-pay-more" onClick={onToggleAll}>
              {showAll ? copy.less : copy.more}
            </button>
          ) : null}
          <p className="pw-qr-pay-note">{copy.footnote}</p>
        </div>
      </div>
    </div>
  )
}
