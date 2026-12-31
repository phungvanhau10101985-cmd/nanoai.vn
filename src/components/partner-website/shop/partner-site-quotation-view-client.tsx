'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { PartnerQuotationDetail } from '@/lib/db/messaging-partner-quotations-pg'
import type { WebLocale } from '@/lib/i18n/config'
import type { PartnerSiteBusinessProfile } from '@/lib/partner-website/shop/partner-site-business-profile'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'
import { formatPartnerShopMoneyVnd } from '@/lib/partner-website/shop/partner-shop-flash-sale'
import {
  partnerSiteOrderDepositPath,
  partnerSiteOrderDetailPath,
} from '@/lib/partner-website/shop/partner-site-shop-paths'

export function PartnerSiteQuotationViewClient({
  siteSlug,
  shopName,
  shopLogoUrl,
  shopPhone,
  businessProfile = null,
  locale,
  quotation,
}: {
  siteSlug: string
  shopName: string
  shopLogoUrl?: string | null
  shopPhone?: string | null
  businessProfile?: PartnerSiteBusinessProfile | null
  locale: WebLocale
  quotation: PartnerQuotationDetail
}) {
  void locale
  const router = useRouter()
  const customDomain = usePartnerSiteCustomDomain()
  const [acceptBusy, setAcceptBusy] = useState(false)
  const [error, setError] = useState('')

  const isPendingPricing = quotation.status === 'rfq_new' || quotation.totalAmount <= 0
  const depositAmount = Math.round((quotation.totalAmount * quotation.depositPercent) / 100)

  async function handleConfirmOrder() {
    setError('')
    setAcceptBusy(true)
    try {
      const res = await fetch(
        `/api/site/${encodeURIComponent(siteSlug)}/quotations/${encodeURIComponent(quotation.publicToken)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      )
      const json = (await res.json()) as {
        ok?: boolean
        error?: string
        orderId?: string
        depositRequired?: boolean
      }
      if (!res.ok || !json.ok || !json.orderId) {
        setError(json.error || 'Không thể chuyển báo giá thành đơn hàng.')
        return
      }
      const nextUrl = json.depositRequired
        ? partnerSiteOrderDepositPath(siteSlug, json.orderId, { customDomain })
        : partnerSiteOrderDetailPath(siteSlug, json.orderId, { customDomain })
      router.push(nextUrl)
    } catch {
      setError('Lỗi kết nối mạng. Vui lòng thử lại.')
    } finally {
      setAcceptBusy(false)
    }
  }

  return (
    <div style={{ maxWidth: 960, margin: '24px auto 56px', padding: '0 16px' }}>
      <style>{`
        @media print {
          header, footer, nav, .pw-no-print, [data-pw-chrome-kit] { display: none !important; }
          body { background: #fff !important; }
          .pw-a4-quote { border: none !important; box-shadow: none !important; margin: 0 !important; padding: 0 !important; max-width: 100% !important; }
        }
      `}</style>

      <div className="pw-no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <span style={{ padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 800, background: isPendingPricing ? '#fef3c7' : '#dcfce7', color: isPendingPricing ? '#92400e' : '#166534' }}>
            {isPendingPricing ? 'Đang chờ Kỹ sư Kinh doanh cập nhật đơn giá' : 'Báo giá chính thức — Sẵn sàng đặt hàng'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => window.print()}
            className="pw-shop-btn pw-shop-btn-outline"
            style={{ padding: '10px 18px', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}
          >
            🖨 In / Lưu Báo giá PDF (Khổ A4)
          </button>
          {!isPendingPricing ? (
            <button
              type="button"
              disabled={acceptBusy}
              onClick={() => void handleConfirmOrder()}
              className="pw-shop-btn pw-shop-btn-buy"
              style={{ padding: '10px 20px', borderRadius: 8, fontWeight: 800, cursor: 'pointer', border: 'none' }}
            >
              {acceptBusy
                ? 'Đang khởi tạo đơn hàng...'
                : quotation.depositPercent > 0
                  ? `✓ Chốt đơn & Đặt cọc ${quotation.depositPercent}% (${formatPartnerShopMoneyVnd(depositAmount)})`
                  : '✓ Xác nhận Đặt hàng theo Báo giá này'}
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="pw-no-print" style={{ padding: '10px 14px', borderRadius: 8, background: '#fef2f2', color: '#dc2626', fontWeight: 600 }}>
          {error}
        </p>
      ) : null}

      <article
        className="pw-a4-quote"
        style={{
          background: '#fff',
          color: '#0f172a',
          border: '1px solid #cbd5e1',
          borderRadius: 10,
          padding: '32px 36px',
          boxShadow: '0 6px 24px rgba(15,23,42,0.06)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: 18, gap: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {shopLogoUrl ? (
              <img src={shopLogoUrl} alt={shopName} style={{ maxHeight: 54, maxWidth: 140, objectFit: 'contain' }} />
            ) : null}
            <div>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, textTransform: 'uppercase' }}>
                {businessProfile?.legalCompanyName || businessProfile?.displayName || shopName}
              </h2>
              {businessProfile?.taxCode ? (
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#334155' }}>
                  Mã số thuế: <strong>{businessProfile.taxCode}</strong>
                  {businessProfile.businessLicenseInfo ? ` · ${businessProfile.businessLicenseInfo}` : ''}
                </p>
              ) : null}
              {businessProfile?.headquartersAddress || businessProfile?.showroomAddress ? (
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#475569' }}>
                  Địa chỉ: {businessProfile.headquartersAddress || businessProfile.showroomAddress}
                </p>
              ) : null}
              {(businessProfile?.hotlineSales || shopPhone || businessProfile?.hotlineTechnical || businessProfile?.contactEmail) ? (
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#475569' }}>
                  {businessProfile?.hotlineSales || shopPhone ? (
                    <>Hotline KD: <strong>{businessProfile?.hotlineSales || shopPhone}</strong></>
                  ) : null}
                  {businessProfile?.hotlineTechnical ? (
                    <> · Kỹ thuật: <strong>{businessProfile.hotlineTechnical}</strong></>
                  ) : null}
                  {businessProfile?.contactEmail ? (
                    <> · Email: <strong>{businessProfile.contactEmail}</strong></>
                  ) : null}
                </p>
              ) : null}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: '#0f172a', letterSpacing: '0.02em' }}>
              BẢNG BÁO GIÁ (QUOTATION)
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>
              Số báo giá: <strong>{quotation.quoteNumber}</strong>
            </p>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#475569' }}>
              Ngày lập: {new Date(quotation.createdAt).toLocaleDateString('vi-VN')}
              {quotation.validUntil ? ` · Hiệu lực đến: ${new Date(quotation.validUntil).toLocaleDateString('vi-VN')}` : ''}
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16, margin: '18px 0', padding: 14, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13.5 }}>
          <div>
            <div><strong>Kính gửi:</strong> {quotation.companyName || quotation.customerName}</div>
            {quotation.companyTaxCode ? <div><strong>Mã số thuế:</strong> {quotation.companyTaxCode}</div> : null}
            {quotation.companyAddress ? <div><strong>Địa chỉ:</strong> {quotation.companyAddress}</div> : null}
          </div>
          <div>
            <div><strong>Người liên hệ:</strong> {quotation.customerName}</div>
            <div><strong>Điện thoại / Zalo:</strong> {quotation.customerPhone}</div>
            {quotation.customerEmail ? <div><strong>Email:</strong> {quotation.customerEmail}</div> : null}
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, marginTop: 12 }}>
          <thead>
            <tr style={{ background: '#0f172a', color: '#fff', textAlign: 'left' }}>
              <th style={{ padding: '9px 10px', width: 42 }}>STT</th>
              <th style={{ padding: '9px 10px' }}>Tên Máy móc / Thiết bị / Vật tư & Quy cách</th>
              <th style={{ padding: '9px 10px', width: 84 }}>ĐVT</th>
              <th style={{ padding: '9px 10px', width: 64, textAlign: 'right' }}>SL</th>
              <th style={{ padding: '9px 10px', width: 130, textAlign: 'right' }}>Đơn giá</th>
              <th style={{ padding: '9px 10px', width: 140, textAlign: 'right' }}>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {quotation.items.map((item, idx) => (
              <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '10px', textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                <td style={{ padding: '10px' }}>
                  <div style={{ fontWeight: 700 }}>{item.productName}</div>
                  {item.sku ? <div style={{ fontSize: 12, color: '#475569' }}>Mã / Model: <strong>{item.sku}</strong>{item.warrantyMonths ? ` · Bảo hành: ${item.warrantyMonths} tháng` : ''}</div> : null}
                  {item.specSummary ? <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{item.specSummary}</div> : null}
                  {item.note ? <div style={{ fontSize: 12, color: '#64748b', fontStyle: 'italic' }}>{item.note}</div> : null}
                </td>
                <td style={{ padding: '10px' }}>{item.unitLabel}</td>
                <td style={{ padding: '10px', textAlign: 'right', fontWeight: 700 }}>{item.quantity}</td>
                <td style={{ padding: '10px', textAlign: 'right' }}>
                  {item.unitPrice > 0 ? formatPartnerShopMoneyVnd(item.unitPrice) : 'Chờ báo giá'}
                </td>
                <td style={{ padding: '10px', textAlign: 'right', fontWeight: 700 }}>
                  {item.lineTotal > 0 ? formatPartnerShopMoneyVnd(item.lineTotal) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <div style={{ width: 340, display: 'grid', gap: 6, fontSize: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Cộng tiền hàng (trước thuế):</span>
              <strong>{formatPartnerShopMoneyVnd(quotation.subtotalAmount)}</strong>
            </div>
            {quotation.discountAmount > 0 ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a' }}>
                <span>Chiết khấu thương mại:</span>
                <strong>−{formatPartnerShopMoneyVnd(quotation.discountAmount)}</strong>
              </div>
            ) : null}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Thuế GTGT (VAT {quotation.vatPercent}%):</span>
              <strong>{formatPartnerShopMoneyVnd(quotation.vatAmount)}</strong>
            </div>
            {quotation.shippingFeeAmount > 0 ? (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Phí vận tải / Lắp đặt tận nơi:</span>
                <strong>{formatPartnerShopMoneyVnd(quotation.shippingFeeAmount)}</strong>
              </div>
            ) : null}
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #0f172a', paddingTop: 8, fontSize: 16, fontWeight: 900 }}>
              <span>TỔNG THANH TOÁN:</span>
              <span style={{ color: '#ea580c' }}>{formatPartnerShopMoneyVnd(quotation.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid #e2e8f0', fontSize: 13, lineHeight: 1.6, color: '#334155' }}>
          <p style={{ margin: '0 0 4px' }}><strong>1. Điều khoản thanh toán:</strong> {quotation.paymentTerms}</p>
          <p style={{ margin: '0 0 4px' }}><strong>2. Giao hàng & Lắp đặt:</strong> {quotation.deliveryTerms}</p>
          <p style={{ margin: '0 0 4px' }}><strong>3. Chính sách bảo hành:</strong> {quotation.warrantyTerms}</p>
          {businessProfile?.quotationTermsText ? (
            <div style={{ marginTop: 6 }}>
              {businessProfile.quotationTermsText
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line, i) => (
                  <p key={i} style={{ margin: '2px 0' }}>• {line}</p>
                ))}
            </div>
          ) : null}
          {businessProfile?.bankName && businessProfile?.bankAccountNo ? (
            <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid #cbd5e1' }}>
              <strong>Thông tin Tài khoản Thanh toán / Đặt cọc:</strong>{' '}
              {businessProfile.bankName}
              {businessProfile.bankBranch ? ` (${businessProfile.bankBranch})` : ''} — STK:{' '}
              <strong>{businessProfile.bankAccountNo}</strong>
              {businessProfile.bankAccountHolder ? ` — Chủ TK: ${businessProfile.bankAccountHolder}` : ''}
            </div>
          ) : null}
          {quotation.adminNote ? <p style={{ margin: '6px 0 0' }}><strong>Ghi chú kỹ thuật:</strong> {quotation.adminNote}</p> : null}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 36, textAlign: 'center', fontSize: 13.5 }}>
          <div>
            <strong>XÁC NHẬN CỦA KHÁCH HÀNG</strong>
            <p style={{ fontSize: 12, color: '#64748b', margin: '4px 0 64px' }}>(Ký, ghi rõ họ tên & đóng dấu)</p>
          </div>
          <div>
            <strong>
              {(businessProfile?.representativeTitle || `ĐẠI DIỆN ${businessProfile?.legalCompanyName || shopName}`).toUpperCase()}
            </strong>
            <p style={{ fontSize: 12, color: '#64748b', margin: '4px 0 8px' }}>(Ký, đóng dấu xác nhận báo giá)</p>
            {businessProfile?.companyStampUrl ? (
              <div style={{ margin: '6px auto', minHeight: 56 }}>
                <img
                  src={businessProfile.companyStampUrl}
                  alt="Con dấu xác nhận"
                  style={{ maxHeight: 68, maxWidth: 160, objectFit: 'contain', margin: '0 auto' }}
                />
              </div>
            ) : (
              <div style={{ height: 56 }} />
            )}
            {businessProfile?.legalRepresentative ? (
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>{businessProfile.legalRepresentative}</p>
            ) : null}
          </div>
        </div>
      </article>
    </div>
  )
}
