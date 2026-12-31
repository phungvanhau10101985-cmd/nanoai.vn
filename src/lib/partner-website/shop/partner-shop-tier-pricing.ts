import type { WebLocale } from '@/lib/i18n/config'
import { partnerSiteHref } from '@/lib/messaging/partner-custom-domain-site-path'
import { escapeAttr, escapeHtml } from '@/lib/packaging/mockup-share-html'
import { formatPartnerShopMoneyVnd } from '@/lib/partner-website/shop/partner-shop-flash-sale'

export type PartnerPricingMode = 'fixed' | 'quote_only' | 'hybrid'
export type PartnerVatMode = 'excluded' | 'included_8' | 'included_10' | 'none'
export type PartnerShippingProfile = 'standard' | 'heavy_freight'

export type PartnerPriceTier = {
  minQty: number
  unitPrice: number
}

export type PartnerTechnicalAttachment = {
  kind: 'catalog' | 'manual' | 'drawing' | 'cert'
  title: string
  url: string
}

export function normalizePartnerPricingMode(raw: unknown): PartnerPricingMode {
  const v = String(raw ?? '').trim().toLowerCase()
  if (v === 'quote_only' || v === 'hybrid') return v
  return 'fixed'
}

export function normalizePartnerVatMode(raw: unknown): PartnerVatMode {
  const v = String(raw ?? '').trim().toLowerCase()
  if (v === 'excluded' || v === 'included_8' || v === 'included_10') return v
  return 'none'
}

export function normalizePartnerShippingProfile(raw: unknown): PartnerShippingProfile {
  const v = String(raw ?? '').trim().toLowerCase()
  return v === 'heavy_freight' ? 'heavy_freight' : 'standard'
}

export function parsePartnerPriceTiers(raw: unknown, fallbackMeta?: unknown): PartnerPriceTier[] {
  const source =
    Array.isArray(raw) && raw.length > 0
      ? raw
      : fallbackMeta && typeof fallbackMeta === 'object' && !Array.isArray(fallbackMeta)
        ? (fallbackMeta as Record<string, unknown>).priceTiers
        : null
  if (!Array.isArray(source)) return []
  const cleaned: PartnerPriceTier[] = []
  for (const item of source) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const minQty = Math.floor(Number(rec.minQty ?? rec.min_qty))
    const unitPrice = Math.round(Number(rec.unitPrice ?? rec.unit_price))
    if (Number.isFinite(minQty) && minQty >= 2 && Number.isFinite(unitPrice) && unitPrice > 0) {
      cleaned.push({ minQty, unitPrice })
    }
  }
  cleaned.sort((a, b) => a.minQty - b.minQty)
  const deduped: PartnerPriceTier[] = []
  for (const tier of cleaned) {
    const prev = deduped[deduped.length - 1]
    if (prev && prev.minQty === tier.minQty) {
      prev.unitPrice = Math.min(prev.unitPrice, tier.unitPrice)
    } else {
      deduped.push({ ...tier })
    }
  }
  return deduped.slice(0, 12)
}

/** Returns the best wholesale unit price matching `quantity`, or `null` if no tier applies. */
export function resolvePartnerTierUnitPrice(
  tiers: PartnerPriceTier[] | null | undefined,
  quantity: number
): number | null {
  if (!Array.isArray(tiers) || tiers.length === 0) return null
  const qty = Math.max(1, Math.floor(Number(quantity) || 1))
  let matched: number | null = null
  for (const tier of tiers) {
    if (qty >= tier.minQty && tier.unitPrice > 0) {
      matched = matched == null ? tier.unitPrice : Math.min(matched, tier.unitPrice)
    }
  }
  return matched
}

export function parsePartnerTechnicalAttachments(
  raw: unknown,
  fallbackMeta?: unknown
): PartnerTechnicalAttachment[] {
  const source =
    Array.isArray(raw) && raw.length > 0
      ? raw
      : fallbackMeta && typeof fallbackMeta === 'object' && !Array.isArray(fallbackMeta)
        ? (fallbackMeta as Record<string, unknown>).attachments
        : null
  if (!Array.isArray(source)) return []
  const out: PartnerTechnicalAttachment[] = []
  for (const item of source) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const title = String(rec.title ?? '').trim()
    const url = String(rec.url ?? '').trim()
    if (!title || !url) continue
    const rawKind = String(rec.kind ?? 'catalog').trim().toLowerCase()
    const kind: PartnerTechnicalAttachment['kind'] =
      rawKind === 'manual' || rawKind === 'drawing' || rawKind === 'cert' ? rawKind : 'catalog'
    out.push({ kind, title, url })
  }
  return out.slice(0, 12)
}

export function parsePartnerCompatibleSkus(raw: unknown, fallbackMeta?: unknown): string[] {
  const source =
    Array.isArray(raw) && raw.length > 0
      ? raw
      : fallbackMeta && typeof fallbackMeta === 'object' && !Array.isArray(fallbackMeta)
        ? (fallbackMeta as Record<string, unknown>).compatibleSkus
        : null
  if (!Array.isArray(source)) return []
  return [...new Set(source.map((s) => String(s ?? '').trim()).filter(Boolean))].slice(0, 24)
}

type MachineryPdpCopy = {
  quoteOnlyPrice: string
  quoteOnlySub: string
  requestQuoteBtn: string
  requestBulkQuoteBtn: string
  consultEngineerBtn: string
  configVariantLabel: string
  specOptionLabel: string
  tierTableTitle: string
  tierQtyHeader: string
  tierUnitHeader: string
  moqNotice: string
  vatExcluded: string
  vatIncluded8: string
  vatIncluded10: string
  warrantyBadge: string
  warrantyCheckLink: string
  heavyFreightBadge: string
  docsSectionTitle: string
  compatiblePartsTitle: string
}

const MACHINERY_PDP_COPY: Record<WebLocale, MachineryPdpCopy> = {
  vi: {
    quoteOnlyPrice: 'Liên hệ báo giá',
    quoteOnlySub: 'Báo giá chính xác theo cấu hình máy, số lượng & địa điểm giao lắp',
    requestQuoteBtn: 'Yêu cầu báo giá ngay (RFQ)',
    requestBulkQuoteBtn: 'Xin báo giá công ty / Dự án (VAT)',
    consultEngineerBtn: 'Chat Kỹ sư tư vấn',
    configVariantLabel: 'Phân loại / Cấu hình máy',
    specOptionLabel: 'Quy cách / Thông số kỹ thuật',
    tierTableTitle: 'Bảng giá sỉ theo số lượng (tự động áp dụng khi đặt)',
    tierQtyHeader: 'Số lượng đặt',
    tierUnitHeader: 'Đơn giá ưu đãi',
    moqNotice: 'Số lượng đặt tối thiểu: {n} {unit}',
    vatExcluded: 'Giá chưa gồm VAT',
    vatIncluded8: 'Đã gồm VAT 8%',
    vatIncluded10: 'Đã gồm VAT 10%',
    warrantyBadge: 'Bảo hành điện tử {n} tháng theo Serial',
    warrantyCheckLink: 'Tra cứu BH',
    heavyFreightBadge: 'Hỗ trợ vận tải hàng nặng / Chành xe / Giao lắp tận xưởng',
    docsSectionTitle: 'Tài liệu kỹ thuật, Bản vẽ & Chứng từ (Tải về)',
    compatiblePartsTitle: 'Phụ tùng thay thế & Vật tư dùng kèm máy này',
  },
  en: {
    quoteOnlyPrice: 'Contact for Quote',
    quoteOnlySub: 'Custom quotation based on configuration, quantity & installation site',
    requestQuoteBtn: 'Request Quotation Now (RFQ)',
    requestBulkQuoteBtn: 'Request Corporate / Project Quote (VAT)',
    consultEngineerBtn: 'Chat with Engineer',
    configVariantLabel: 'Configuration / Model Variant',
    specOptionLabel: 'Technical Specification / Size',
    tierTableTitle: 'Volume Wholesale Pricing (auto-applied in cart)',
    tierQtyHeader: 'Order Quantity',
    tierUnitHeader: 'Unit Price',
    moqNotice: 'Minimum order quantity: {n} {unit}',
    vatExcluded: 'Excl. VAT',
    vatIncluded8: 'Incl. 8% VAT',
    vatIncluded10: 'Incl. 10% VAT',
    warrantyBadge: '{n}-Month Electronic Serial Warranty',
    warrantyCheckLink: 'Verify Warranty',
    heavyFreightBadge: 'Heavy Freight / Carrier / Onsite Installation Available',
    docsSectionTitle: 'Technical Datasheets, Manuals & Certificates',
    compatiblePartsTitle: 'Compatible Spare Parts & Consumables',
  },
  zh: {
    quoteOnlyPrice: '联系询价',
    quoteOnlySub: '根据设备配置、采购数量与安装地点提供正式报价',
    requestQuoteBtn: '立即申请报价 (RFQ)',
    requestBulkQuoteBtn: '申请企业含税报价单',
    consultEngineerBtn: '咨询技术工程师',
    configVariantLabel: '型号 / 设备配置',
    specOptionLabel: '规格 / 技术参数',
    tierTableTitle: '批量采购阶梯价（加入购物车自动计算）',
    tierQtyHeader: '采购数量',
    tierUnitHeader: '优惠单价',
    moqNotice: '最小起订量：{n} {unit}',
    vatExcluded: '不含增值税',
    vatIncluded8: '含 8% 增值税',
    vatIncluded10: '含 10% 增值税',
    warrantyBadge: '序列号电子保修 {n} 个月',
    warrantyCheckLink: '保修查询',
    heavyFreightBadge: '支持重货专线物流 / 送货到厂安装',
    docsSectionTitle: '技术手册、图纸与资质文件下载',
    compatiblePartsTitle: '适用备品备件与配套耗材',
  },
  ja: {
    quoteOnlyPrice: 'お見積り対応',
    quoteOnlySub: '仕様構成・数量・搬入先に応じた正式見積書を発行します',
    requestQuoteBtn: '見積を依頼する (RFQ)',
    requestBulkQuoteBtn: '法人・大口見積依頼（請求書対応）',
    consultEngineerBtn: '技術者にチャット相談',
    configVariantLabel: '構成・モデル仕様',
    specOptionLabel: '規格・技術サイズ',
    tierTableTitle: '数量別ボリューム価格（カートで自動適用）',
    tierQtyHeader: '注文数量',
    tierUnitHeader: '単価',
    moqNotice: '最小注文数量：{n} {unit}',
    vatExcluded: '税抜価格',
    vatIncluded8: '税込（8%）',
    vatIncluded10: '税込（10%）',
    warrantyBadge: 'シリアル電子保証 {n}ヶ月',
    warrantyCheckLink: '保証照会',
    heavyFreightBadge: '重量物配送・チャーター便・工場据付対応',
    docsSectionTitle: '技術カタログ・取扱説明書・図面ダウンロード',
    compatiblePartsTitle: '適合スペアパーツ・推奨消耗品',
  },
  ko: {
    quoteOnlyPrice: '견적 문의',
    quoteOnlySub: '장비 사양, 수량 및 설치 현장에 맞춘 공식 견적서 제공',
    requestQuoteBtn: '즉시 견적 요청 (RFQ)',
    requestBulkQuoteBtn: '기업 / 대량 구매 견적 요청 (VAT)',
    consultEngineerBtn: '엔지니어 기술 상담',
    configVariantLabel: '모델 / 장비 구성',
    specOptionLabel: '규격 / 기술 사양',
    tierTableTitle: '수량별 도매 단가표 (장바구니 자동 적용)',
    tierQtyHeader: '주문 수량',
    tierUnitHeader: '우대 단가',
    moqNotice: '최소 주문 수량: {n} {unit}',
    vatExcluded: '부가세 별도',
    vatIncluded8: '부가세 8% 포함',
    vatIncluded10: '부가세 10% 포함',
    warrantyBadge: '시리얼 전자보증 {n}개월',
    warrantyCheckLink: '보증 조회',
    heavyFreightBadge: '중량 화물 / 노선 화물 / 현장 설치 지원',
    docsSectionTitle: '기술 카탈로그 · 매뉴얼 · 도면 다운로드',
    compatiblePartsTitle: '호환 교체 부품 및 전용 소모품',
  },
}

export function getMachineryPdpCopy(locale: WebLocale): MachineryPdpCopy {
  return MACHINERY_PDP_COPY[locale] || MACHINERY_PDP_COPY.en
}

export function partnerVatBadgeText(vatMode: PartnerVatMode | null | undefined, locale: WebLocale): string {
  const c = getMachineryPdpCopy(locale)
  if (vatMode === 'excluded') return c.vatExcluded
  if (vatMode === 'included_8') return c.vatIncluded8
  if (vatMode === 'included_10') return c.vatIncluded10
  return ''
}

export function buildPartnerRfqHref(input: {
  siteSlug?: string | null
  customDomain?: boolean
  inventoryId?: string | null
  sku?: string | null
  productName?: string | null
}): string {
  const slug = String(input.siteSlug || '').trim()
  const base = slug ? partnerSiteHref(slug, '/rfq', Boolean(input.customDomain)) : '/rfq'
  const qs = new URLSearchParams()
  if (input.inventoryId) qs.set('inventoryId', input.inventoryId)
  if (input.sku) qs.set('sku', input.sku)
  if (input.productName) qs.set('name', input.productName.slice(0, 140))
  const query = qs.toString()
  return query ? `${base}?${query}` : base
}

export function renderMachineryPdpB2bMetaHtml(input: {
  locale: WebLocale
  siteSlug?: string | null
  customDomain?: boolean
  unitLabel?: string | null
  minOrderQty?: number | null
  priceTiers?: PartnerPriceTier[] | null
  vatMode?: PartnerVatMode | null
  warrantyMonths?: number | null
  shippingProfile?: PartnerShippingProfile | null
}): string {
  const copy = getMachineryPdpCopy(input.locale)
  const unit = String(input.unitLabel || '').trim()
  const vatText = partnerVatBadgeText(input.vatMode, input.locale)
  const warrantyMonths = Math.max(0, Math.floor(Number(input.warrantyMonths ?? 0) || 0))
  const moq = Math.max(1, Math.floor(Number(input.minOrderQty ?? 1) || 1))
  const tiers = input.priceTiers ?? []
  const slug = String(input.siteSlug || '').trim()
  const warrantyHref = slug ? partnerSiteHref(slug, '/warranty', Boolean(input.customDomain)) : '/warranty'

  const pills: string[] = []
  if (vatText) {
    pills.push(
      `<span class="pw-mach-meta-pill" style="display:inline-flex;align-items:center;padding:3px 9px;border-radius:5px;font-size:12px;font-weight:700;background:var(--pw-surface,#f8fafc);border:1px solid var(--pw-border,#cbd5e1);color:var(--pw-text,#0f172a)">${escapeHtml(vatText)}</span>`
    )
  }
  if (warrantyMonths > 0) {
    pills.push(
      `<span class="pw-mach-meta-pill" style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:5px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--pw-primary,#0f172a) 8%,var(--pw-surface,#fff));border:1px solid color-mix(in srgb,var(--pw-primary,#0f172a) 22%,var(--pw-border,#cbd5e1));color:var(--pw-primary,#0f172a)">🛡 ${escapeHtml(copy.warrantyBadge.replace('{n}', String(warrantyMonths)))} · <a href="${escapeAttr(warrantyHref)}" style="text-decoration:underline">${escapeHtml(copy.warrantyCheckLink)}</a></span>`
    )
  }
  if (input.shippingProfile === 'heavy_freight') {
    pills.push(
      `<span class="pw-mach-meta-pill" style="display:inline-flex;align-items:center;padding:3px 9px;border-radius:5px;font-size:12px;font-weight:600;background:color-mix(in srgb,var(--pw-buy,#ea580c) 10%,var(--pw-surface,#fff));color:var(--pw-buy,#ea580c)">🚚 ${escapeHtml(copy.heavyFreightBadge)}</span>`
    )
  }
  if (moq > 1) {
    pills.push(
      `<span class="pw-mach-meta-pill" style="display:inline-flex;align-items:center;padding:3px 9px;border-radius:5px;font-size:12px;font-weight:700;background:var(--pw-surface,#f8fafc);border:1px solid var(--pw-border,#cbd5e1)">${escapeHtml(copy.moqNotice.replace('{n}', String(moq)).replace('{unit}', unit))}</span>`
    )
  }

  let tiersHtml = ''
  if (tiers.length > 0) {
    const rows = tiers
      .map((tier) => {
        const qtyLabel = `≥ ${tier.minQty}${unit ? ` ${unit}` : ''}`
        const priceLabel = `${formatPartnerShopMoneyVnd(tier.unitPrice)}${unit ? ` / ${unit}` : ''}`
        return `<tr><td style="padding:6px 10px;border-top:1px solid var(--pw-border,#e2e8f0);font-weight:600">${escapeHtml(qtyLabel)}</td><td style="padding:6px 10px;border-top:1px solid var(--pw-border,#e2e8f0);font-weight:800;color:var(--pw-buy,#ea580c);text-align:right">${escapeHtml(priceLabel)}</td></tr>`
      })
      .join('')
    tiersHtml = `<div class="pw-mach-tier-card" data-pw-machinery-tiers="1" style="margin-top:12px;border:1px solid var(--pw-border,#cbd5e1);border-radius:8px;overflow:hidden;background:var(--pw-surface,#f8fafc)">
      <div style="padding:7px 10px;font-size:12.5px;font-weight:800;background:color-mix(in srgb,var(--pw-primary,#0f172a) 6%,var(--pw-surface,#f8fafc));color:var(--pw-text,#0f172a)">${escapeHtml(copy.tierTableTitle)}</div>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="color:var(--pw-muted,#64748b);font-size:11.5px;text-align:left"><th style="padding:5px 10px">${escapeHtml(copy.tierQtyHeader)}</th><th style="padding:5px 10px;text-align:right">${escapeHtml(copy.tierUnitHeader)}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`
  }

  if (!pills.length && !tiersHtml) return ''
  const pillRow = pills.length
    ? `<div class="pw-mach-meta-pills" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${pills.join('')}</div>`
    : ''
  return `<div class="pw-mach-b2b-box" data-pw-machinery-b2b="1">${pillRow}${tiersHtml}</div>`
}

export function renderMachineryAttachmentsHtml(
  attachments: PartnerTechnicalAttachment[] | null | undefined,
  locale: WebLocale
): string {
  if (!Array.isArray(attachments) || attachments.length === 0) return ''
  const copy = getMachineryPdpCopy(locale)
  const items = attachments
    .map(
      (doc) =>
        `<a class="pw-mach-doc-link" href="${escapeAttr(doc.url)}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-radius:8px;border:1px solid var(--pw-border,#cbd5e1);background:var(--pw-surface,#f8fafc);font-size:13.5px;font-weight:700;color:var(--pw-primary,#0f172a);text-decoration:none">
          <span>📄 ${escapeHtml(doc.title)}</span>
          <span style="font-size:12px;color:var(--pw-buy,#ea580c)">PDF ↗</span>
        </a>`
    )
    .join('')
  return `<div class="pw-mach-docs-section" data-pw-pdp-slot="technical-docs" style="margin:20px 0;padding:16px;border-radius:10px;border:1px solid var(--pw-border,#cbd5e1);background:var(--pw-bg,#fff)">
    <h2 style="margin:0 0 12px;font-size:16px;font-weight:800;color:var(--pw-text,#0f172a)">${escapeHtml(copy.docsSectionTitle)}</h2>
    <div style="display:grid;gap:8px">${items}</div>
  </div>`
}

export type MachineryPdpTransformProduct = {
  id: string
  name: string
  sku?: string | null
  industryKey?: string | null
  pricingMode?: PartnerPricingMode | null
  unitLabel?: string | null
  minOrderQty?: number | null
  priceTiers?: PartnerPriceTier[] | null
  vatMode?: PartnerVatMode | null
  warrantyMonths?: number | null
  shippingProfile?: PartnerShippingProfile | null
  attachments?: PartnerTechnicalAttachment[] | null
}

/**
 * Isolated post-processor for visual PDP HTML.
 * ONLY runs when `product.industryKey === 'machinery'` or `product.pricingMode === 'quote_only'`.
 * Guarantees 0 DOM changes on fashion / hotel / food shops.
 */
export function applyMachineryIndustryPdpTransform(
  html: string,
  product: MachineryPdpTransformProduct,
  opts: { locale: WebLocale; siteSlug?: string | null; customDomain?: boolean }
): string {
  const isMachinery = product.industryKey === 'machinery'
  const pricingMode = normalizePartnerPricingMode(product.pricingMode)
  if (!isMachinery && pricingMode === 'fixed') return html

  const copy = getMachineryPdpCopy(opts.locale)
  let out = html

  if (isMachinery) {
    // 1. Strip fashion Try-On buttons (inline buy-box & sticky bottom dock) and fashion size-guide
    out = out.replace(
      /<(button|a)\b[^>]*(?:\bdata-nanoai-try-on\b|\bdata-pw-chrome-btn=["']try-on["']|\bclass=["'][^"']*\bis-try\b[^"']*["'])[^>]*>[\s\S]*?<\/\1>/gi,
      ''
    )
    out = out.replace(
      /<div\b[^>]*\bdata-pw-pdp-slot=["']size-guide["'][^>]*>[\s\S]*?<\/div>/gi,
      ''
    )

    // 2. Rename fashion Color / Size labels to Engineering Configuration / Specification labels
    out = out.replace(
      /(<div\b[^>]*\bdata-pw-pdp-option=["']color["'][^>]*>\s*<p\b[^>]*>)[\s\S]*?(<\/p>)/i,
      `$1${escapeHtml(copy.configVariantLabel)}$2`
    )
    out = out.replace(
      /(<div\b[^>]*\bdata-pw-pdp-option=["']size["'][^>]*>\s*<p\b[^>]*>)[\s\S]*?(<\/p>)/i,
      `$1${escapeHtml(copy.specOptionLabel)}$2`
    )
  }

  const rfqHref = buildPartnerRfqHref({
    siteSlug: opts.siteSlug,
    customDomain: opts.customDomain,
    inventoryId: product.id,
    sku: product.sku,
    productName: product.name,
  })
  const unit = String(product.unitLabel || '').trim()

  // 3. Pricing mode (`quote_only` vs `fixed` / `hybrid` + unit label)
  if (pricingMode === 'quote_only') {
    out = out.replace(
      /(<p\b[^>]*\bclass=["'][^"']*\bpw-shop-price\b[^"']*["'][^>]*>)[\s\S]*?(<\/p>)/i,
      `$1<span class="pw-mach-quote-price" style="color:var(--pw-buy,#ea580c);font-weight:800">${escapeHtml(copy.quoteOnlyPrice)}</span><span style="display:block;font-size:12.5px;font-weight:500;color:var(--pw-muted,#64748b);margin-top:4px">${escapeHtml(copy.quoteOnlySub)}</span>$2`
    )
    // Hide Add-to-cart and swap Buy-Now into direct Request-Quotation CTA
    out = out.replace(
      /<button\b[^>]*\bdata-pw-pdp-add-cart=["']1["'][^>]*>[\s\S]*?<\/button>/gi,
      ''
    )
    out = out.replace(
      /<button\b[^>]*\bdata-pw-pdp-buy-now=["']1["'][^>]*>[\s\S]*?<\/button>/gi,
      `<a href="${escapeAttr(rfqHref)}" class="pw-shop-btn pw-shop-btn-buy" data-pw-el="buy" data-pw-rfq-cta="1" style="text-align:center;text-decoration:none">${escapeHtml(copy.requestQuoteBtn)}</a>`
    )
  } else {
    if (unit) {
      out = out.replace(
        /(<p\b[^>]*\bclass=["'][^"']*\bpw-shop-price\b[^"']*["'][^>]*>[\s\S]*?)(<\/p>)/i,
        `$1 <span class="pw-mach-unit" style="font-size:0.62em;font-weight:600;color:var(--pw-muted,#64748b)">/ ${escapeHtml(unit)}</span>$2`
      )
    }
    if (pricingMode === 'hybrid' || (isMachinery && (product.priceTiers?.length || 0) > 0)) {
      out = out.replace(
        /(<button\b[^>]*\bdata-pw-pdp-buy-now=["']1["'][^>]*>[\s\S]*?<\/button>)/i,
        `$1<a href="${escapeAttr(rfqHref)}" class="pw-shop-btn pw-shop-btn-outline" data-pw-el="cta" data-pw-rfq-cta="1" style="text-align:center;text-decoration:none;border-color:var(--pw-buy,#ea580c);color:var(--pw-buy,#ea580c);font-weight:700">${escapeHtml(copy.requestBulkQuoteBtn)}</a>`
      )
    }
  }

  // 4. Inject B2B Meta & Tiered Wholesale Price Table right after `.pw-pdp-price-card`
  if (isMachinery) {
    const metaHtml = renderMachineryPdpB2bMetaHtml({
      locale: opts.locale,
      siteSlug: opts.siteSlug,
      customDomain: opts.customDomain,
      unitLabel: product.unitLabel,
      minOrderQty: product.minOrderQty,
      priceTiers: product.priceTiers,
      vatMode: product.vatMode,
      warrantyMonths: product.warrantyMonths,
      shippingProfile: product.shippingProfile,
    })
    if (metaHtml && !/data-pw-machinery-b2b=/.test(out)) {
      out = out.replace(
        /(<div\b[^>]*\bclass=["'][^"']*\bpw-pdp-price-card\b[^"']*["'][^>]*>[\s\S]*?<\/div>)/i,
        `$1${metaHtml}`
      )
    }

    // 5. Inject Technical PDF Attachments inside `.pw-shop-product-detail`
    const docsHtml = renderMachineryAttachmentsHtml(product.attachments, opts.locale)
    if (docsHtml && !/data-pw-pdp-slot=["']technical-docs["']/.test(out)) {
      out = out.replace(
        /(<section\b[^>]*\bclass=["'][^"']*\bpw-shop-product-detail\b[^"']*["'][^>]*>)/i,
        `$1${docsHtml}`
      )
    }
  }

  return out
}
