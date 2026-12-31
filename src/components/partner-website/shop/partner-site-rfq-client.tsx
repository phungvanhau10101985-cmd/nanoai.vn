'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { WebLocale } from '@/lib/i18n/config'
import { partnerSiteHref } from '@/lib/messaging/partner-custom-domain-site-path'
import type { PartnerSiteBusinessProfile } from '@/lib/partner-website/shop/partner-site-business-profile'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'

export type RfqInitialLine = {
  inventoryId?: string | null
  sku: string
  productName: string
  unitLabel: string
  quantity: number
  imageUrl?: string
}

type RfqCopy = {
  badge: string
  title: string
  subtitle: string
  itemsHeading: string
  addLineBtn: string
  removeLineBtn: string
  colSku: string
  colName: string
  colUnit: string
  colQty: string
  contactHeading: string
  customerName: string
  customerPhone: string
  customerEmail: string
  companyName: string
  companyTaxCode: string
  companyAddress: string
  vatLabel: string
  noteLabel: string
  submitBtn: string
  submittingBtn: string
  successTitle: string
  successDesc: string
  openQuoteBtn: string
  backShopBtn: string
}

const COPY: Record<WebLocale, RfqCopy> = {
  vi: {
    badge: 'BÁO GIÁ DOANH NGHIỆP & DỰ ÁN (B2B / RFQ)',
    title: 'Gửi Yêu cầu Báo giá Máy móc & Vật tư Công nghiệp',
    subtitle:
      'Nhận bảng báo giá chính thức (PDF khổ A4 có VAT, thời gian giao hàng, điều khoản đặt cọc & bảo hành điện tử theo Serial) từ bộ phận Kinh doanh Kỹ thuật.',
    itemsHeading: '1. Danh mục máy móc / vật tư cần báo giá',
    addLineBtn: '+ Thêm dòng thiết bị / vật tư',
    removeLineBtn: 'Xóa',
    colSku: 'Mã Model / SKU',
    colName: 'Tên máy móc / Vật tư & Quy cách yêu cầu *',
    colUnit: 'ĐVT',
    colQty: 'Số lượng',
    contactHeading: '2. Thông tin người nhận & Xuất hóa đơn công ty (VAT)',
    customerName: 'Họ tên người liên hệ *',
    customerPhone: 'Số điện thoại / Zalo *',
    customerEmail: 'Email nhận file Báo giá PDF',
    companyName: 'Tên Công ty / Nhà xưởng',
    companyTaxCode: 'Mã số thuế (MST)',
    companyAddress: 'Địa chỉ giao hàng / lắp đặt',
    vatLabel: 'Thuế suất VAT dự kiến',
    noteLabel: 'Yêu cầu kỹ thuật (điện áp 220V/380V, tiến độ giao, yêu cầu CO/CQ, lắp đặt...)',
    submitBtn: 'Gửi yêu cầu nhận Báo giá ngay',
    submittingBtn: 'Đang khởi tạo hồ sơ báo giá...',
    successTitle: 'Đã tiếp nhận Yêu cầu Báo giá thành công!',
    successDesc:
      'Hồ sơ báo giá của quý khách đã được khởi tạo. Kỹ sư kinh doanh sẽ cập nhật đơn giá ưu đãi nhất và liên hệ xác nhận nhanh.',
    openQuoteBtn: 'Mở trang Báo giá trực tuyến & In PDF',
    backShopBtn: 'Tiếp tục xem sản phẩm',
  },
  en: {
    badge: 'CORPORATE & PROJECT QUOTATION (B2B / RFQ)',
    title: 'Request Official Machinery & MRO Supplies Quotation',
    subtitle:
      'Receive an itemized A4 PDF corporate quotation including VAT, lead time, deposit terms, and electronic serial warranty.',
    itemsHeading: '1. Requested Equipment & Supplies List',
    addLineBtn: '+ Add line item',
    removeLineBtn: 'Remove',
    colSku: 'Model / SKU',
    colName: 'Product Name & Technical Specification *',
    colUnit: 'Unit',
    colQty: 'Qty',
    contactHeading: '2. Contact & Corporate Billing Details (VAT)',
    customerName: 'Contact Name *',
    customerPhone: 'Phone / WhatsApp / Zalo *',
    customerEmail: 'Email for PDF Quotation',
    companyName: 'Company / Workshop Name',
    companyTaxCode: 'Tax ID (VAT Number)',
    companyAddress: 'Delivery / Installation Address',
    vatLabel: 'Requested VAT Rate',
    noteLabel: 'Technical Notes (220V/380V power, CO/CQ certificates, onsite setup, deadline...)',
    submitBtn: 'Submit Quotation Request',
    submittingBtn: 'Submitting RFQ...',
    successTitle: 'Quotation Request Received!',
    successDesc:
      'Your RFQ record has been generated. Our sales engineering team will finalize pricing and notify you shortly.',
    openQuoteBtn: 'Open Online Quotation & Print PDF',
    backShopBtn: 'Continue Browsing Catalog',
  },
  zh: {
    badge: '企业与项目正式询价 (B2B / RFQ)',
    title: '申请机械设备与工业物料正式报价单',
    subtitle: '获取含增值税、交货期、定金条款及序列号电子保修的A4标准PDF正式报价单。',
    itemsHeading: '1. 询价设备与物料清单',
    addLineBtn: '+ 添加设备/物料行',
    removeLineBtn: '删除',
    colSku: '型号 / SKU',
    colName: '设备/物料名称及规格要求 *',
    colUnit: '单位',
    colQty: '数量',
    contactHeading: '2. 联系人与企业开票信息',
    customerName: '联系人姓名 *',
    customerPhone: '联系电话 *',
    customerEmail: '接收PDF报价单邮箱',
    companyName: '公司 / 工厂名称',
    companyTaxCode: '税号',
    companyAddress: '交货 / 安装地址',
    vatLabel: '增值税率',
    noteLabel: '技术备注（220V/380V电压、原厂证明、到厂安装调试等要求）',
    submitBtn: '提交询价申请',
    submittingBtn: '正在生成询价单...',
    successTitle: '询价单提交成功！',
    successDesc: '您的询价档案已创建，销售工程师将尽快核定最优批发价格并与您确认。',
    openQuoteBtn: '打开在线报价单 & 打印PDF',
    backShopBtn: '继续浏览商品',
  },
  ja: {
    badge: '法人・プロジェクト見積依頼 (B2B / RFQ)',
    title: '機械設備・工業資材 正式見積依頼フォーム',
    subtitle: '消費税・納期・手付金条件・シリアル電子保証を明記したA4公式PDF見積書を発行いたします。',
    itemsHeading: '1. お見積り希望機材・資材リスト',
    addLineBtn: '+ 明細行を追加',
    removeLineBtn: '削除',
    colSku: '型式 / SKU',
    colName: '品名・要求仕様 *',
    colUnit: '単位',
    colQty: '数量',
    contactHeading: '2. ご担当者様・法人請求先情報',
    customerName: 'ご担当者名 *',
    customerPhone: '電話番号 *',
    customerEmail: 'PDF見積書送付先メール',
    companyName: '貴社名・工場名',
    companyTaxCode: '税務番号',
    companyAddress: '納品・据付先ご住所',
    vatLabel: '税率設定',
    noteLabel: '技術要望（単相220V/三相380V、検査成績書、据付試運転など）',
    submitBtn: '見積依頼を送信する',
    submittingBtn: '送信中...',
    successTitle: 'お見積り依頼を受け付けました',
    successDesc: '見積レコードが作成されました。担当エンジニアより単価確定後ご連絡いたします。',
    openQuoteBtn: 'オンライン見積書・PDF印刷を開く',
    backShopBtn: '商品一覧へ戻る',
  },
  ko: {
    badge: '기업 및 프로젝트 공식 견적 요청 (B2B / RFQ)',
    title: '기계 설비 · 산업자재 공식 견적 요청',
    subtitle: '부가세, 납기, 계약금 조건 및 시리얼 전자보증이 포함된 A4 공식 PDF 견적서를 받아보세요.',
    itemsHeading: '1. 견적 요청 장비 및 자재 목록',
    addLineBtn: '+ 품목 행 추가',
    removeLineBtn: '삭제',
    colSku: '모델 / SKU',
    colName: '품명 및 요구 사양 *',
    colUnit: '단위',
    colQty: '수량',
    contactHeading: '2. 담당자 및 사업자 세금계산서 정보',
    customerName: '담당자 성함 *',
    customerPhone: '연락처 *',
    customerEmail: 'PDF 견적서 수신 이메일',
    companyName: '회사 / 공장명',
    companyTaxCode: '사업자등록번호',
    companyAddress: '납품 / 설치 주소',
    vatLabel: '부가세율',
    noteLabel: '기술 요청사항 (220V/380V 전원, 성적서, 현장 설치 등)',
    submitBtn: '공식 견적 요청 보내기',
    submittingBtn: '견적 요청 접수 중...',
    successTitle: '견적 요청이 정상 접수되었습니다!',
    successDesc: '견적 문서가 생성되었습니다. 기술 영업팀에서 단가 확정 후 신속히 안내해 드립니다.',
    openQuoteBtn: '온라인 견적서 열기 & PDF 인쇄',
    backShopBtn: '상품 계속 보기',
  },
}

export function PartnerSiteRfqClient({
  siteSlug,
  locale,
  initialLines,
  initialSource,
  businessProfile = null,
}: {
  siteSlug: string
  locale: WebLocale
  initialLines: RfqInitialLine[]
  initialSource: 'pdp_rfq' | 'cart_rfq' | 'storefront_rfq'
  businessProfile?: PartnerSiteBusinessProfile | null
}) {
  const t = COPY[locale] || COPY.en
  const customDomain = usePartnerSiteCustomDomain()
  const [lines, setLines] = useState<RfqInitialLine[]>(
    initialLines.length > 0
      ? initialLines
      : [{ sku: '', productName: '', unitLabel: 'Cái', quantity: 1 }]
  )
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [companyTaxCode, setCompanyTaxCode] = useState('')
  const [companyAddress, setCompanyAddress] = useState('')
  const [vatPercent, setVatPercent] = useState(businessProfile?.defaultVatPercent ?? 8)
  const [customerNote, setCustomerNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [createdQuote, setCreatedQuote] = useState<{
    quoteNumber: string
    publicToken: string
  } | null>(null)

  function updateLine(idx: number, patch: Partial<RfqInitialLine>) {
    setLines((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const validLines = lines.filter((l) => l.productName.trim() || l.sku.trim())
    if (validLines.length === 0) {
      setError('Vui lòng nhập ít nhất 1 thiết bị hoặc vật tư cần báo giá.')
      return
    }
    setBusy(true)
    try {
      const res = await fetch(`/api/site/${encodeURIComponent(siteSlug)}/quotations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: initialSource,
          customerName,
          customerPhone,
          customerEmail,
          companyName,
          companyTaxCode,
          companyAddress,
          vatPercent,
          customerNote,
          items: validLines,
        }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        error?: string
        quotation?: { quoteNumber: string; publicToken: string }
      }
      if (!res.ok || !json.ok || !json.quotation) {
        setError(json.error || 'Không thể gửi yêu cầu báo giá.')
        return
      }
      setCreatedQuote(json.quotation)
    } catch {
      setError('Lỗi kết nối mạng. Vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  if (createdQuote) {
    const quoteHref = partnerSiteHref(
      siteSlug,
      `/quote/${encodeURIComponent(createdQuote.publicToken)}`,
      customDomain
    )
    const productsHref = partnerSiteHref(siteSlug, '/products', customDomain)
    return (
      <div style={{ maxWidth: 760, margin: '32px auto', padding: '28px 24px', borderRadius: 12, border: '1.5px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#fff)' }}>
        <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 6, background: 'color-mix(in srgb,var(--pw-buy,#ea580c) 14%,transparent)', color: 'var(--pw-buy,#ea580c)', fontSize: 12, fontWeight: 800 }}>
          #{createdQuote.quoteNumber}
        </span>
        <h1 style={{ margin: '12px 0 8px', fontSize: 24, fontWeight: 800 }}>{t.successTitle}</h1>
        <p style={{ margin: '0 0 20px', color: 'var(--pw-muted,#475569)', lineHeight: 1.6 }}>
          {t.successDesc}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <Link
            href={quoteHref}
            className="pw-shop-btn pw-shop-btn-buy"
            style={{ padding: '12px 20px', borderRadius: 8, textDecoration: 'none', fontWeight: 700 }}
          >
            {t.openQuoteBtn}
          </Link>
          <Link
            href={productsHref}
            className="pw-shop-btn pw-shop-btn-outline"
            style={{ padding: '12px 20px', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}
          >
            {t.backShopBtn}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 980, margin: '24px auto 48px', padding: '0 16px' }}>
      <div style={{ marginBottom: 22 }}>
        <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 5, fontSize: 11.5, fontWeight: 800, background: 'color-mix(in srgb,var(--pw-buy,#ea580c) 14%,var(--pw-surface,#f8fafc))', color: 'var(--pw-buy,#ea580c)' }}>
          {t.badge}
        </span>
        <h1 style={{ margin: '8px 0 6px', fontSize: 26, fontWeight: 800 }}>
          {businessProfile?.rfqBannerTitle || t.title}
        </h1>
        <p style={{ margin: 0, color: 'var(--pw-muted,#475569)', fontSize: 14.5 }}>
          {businessProfile?.rfqBannerSubtitle || t.subtitle}
        </p>
        {(businessProfile?.hotlineSales || businessProfile?.contactEmail) ? (
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--pw-text,#0f172a)' }}>
            {businessProfile?.hotlineSales ? (
              <>Hotline Báo giá nhanh: <strong>{businessProfile.hotlineSales}</strong></>
            ) : null}
            {businessProfile?.contactEmail ? (
              <> · Email: <strong>{businessProfile.contactEmail}</strong></>
            ) : null}
          </p>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 22 }}>
        <section style={{ padding: 20, borderRadius: 12, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#fff)' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>{t.itemsHeading}</h2>
          <div style={{ display: 'grid', gap: 10 }}>
            {lines.map((line, idx) => (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(110px,150px) minmax(200px,1fr) 95px 95px auto',
                  gap: 8,
                  alignItems: 'center',
                }}
              >
                <input
                  value={line.sku}
                  onChange={(e) => updateLine(idx, { sku: e.target.value })}
                  placeholder={t.colSku}
                  style={{ padding: '9px 10px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)', fontSize: 13.5 }}
                />
                <input
                  value={line.productName}
                  onChange={(e) => updateLine(idx, { productName: e.target.value })}
                  placeholder={t.colName}
                  required={idx === 0}
                  style={{ padding: '9px 10px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)', fontSize: 13.5 }}
                />
                <input
                  value={line.unitLabel}
                  onChange={(e) => updateLine(idx, { unitLabel: e.target.value })}
                  placeholder={t.colUnit}
                  style={{ padding: '9px 10px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)', fontSize: 13.5 }}
                />
                <input
                  type="number"
                  min={1}
                  value={line.quantity}
                  onChange={(e) => updateLine(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                  placeholder={t.colQty}
                  style={{ padding: '9px 10px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)', fontSize: 13.5 }}
                />
                {lines.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    style={{ padding: '8px 10px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)', background: 'transparent', cursor: 'pointer', fontSize: 12.5 }}
                  >
                    {t.removeLineBtn}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setLines((prev) => [...prev, { sku: '', productName: '', unitLabel: 'Cái', quantity: 1 }])
            }
            style={{ marginTop: 12, padding: '8px 14px', borderRadius: 7, border: '1px dashed var(--pw-primary,#0f172a)', background: 'transparent', color: 'var(--pw-primary,#0f172a)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
          >
            {t.addLineBtn}
          </button>
        </section>

        <section style={{ padding: 20, borderRadius: 12, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#fff)' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>{t.contactHeading}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: 14 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t.customerName}
              <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t.customerPhone}
              <input required type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t.customerEmail}
              <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t.companyName}
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t.companyTaxCode}
              <input value={companyTaxCode} onChange={(e) => setCompanyTaxCode(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t.vatLabel}
              <select value={vatPercent} onChange={(e) => setVatPercent(Number(e.target.value))} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }}>
                <option value={8}>VAT 8%</option>
                <option value={10}>VAT 10%</option>
                <option value={0}>0% / Không xuất VAT</option>
              </select>
            </label>
          </div>
          <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600, marginTop: 14 }}>
            {t.companyAddress}
            <input value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
          </label>
          <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600, marginTop: 14 }}>
            {t.noteLabel}
            <textarea rows={3} value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
          </label>

          {error ? <p style={{ color: '#dc2626', fontWeight: 600, marginTop: 12 }}>{error}</p> : null}

          <div style={{ marginTop: 18 }}>
            <button
              type="submit"
              disabled={busy}
              className="pw-shop-btn pw-shop-btn-buy"
              style={{ padding: '13px 26px', borderRadius: 8, fontSize: 15, fontWeight: 800, cursor: 'pointer', border: 'none' }}
            >
              {busy ? t.submittingBtn : t.submitBtn}
            </button>
          </div>
        </section>
      </form>
    </div>
  )
}
