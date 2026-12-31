import type { WebLocale } from '@/lib/i18n/config'
import { escapeAttr, escapeHtml } from '@/lib/packaging/mockup-share-html'
import { buildPartnerSitePersonalizationBootstrapScript } from '@/lib/partner-website/shop/build-personalization-bootstrap-script'
import { buildPartnerSiteFooterHtml } from '@/lib/partner-website/shop/build-partner-site-footer-html'
import { buildPartnerSiteHeaderHtml } from '@/lib/partner-website/shop/build-partner-site-header-html'
import {
  buildShopVisualSeoHead,
  buildShopVisualWebsiteJsonLd,
} from '@/lib/partner-website/shop/build-shop-visual-seo-head'
import { buildPartnerShopFaviconHeadLinks } from '@/lib/partner-website/shop/inject-partner-shop-favicon'
import {
  buildMarketplaceLookCss,
  MARKETPLACE_GOOGLE_FONTS_HREF,
  PARTNER_WEBSITE_LOOK_MARKETPLACE,
} from '@/lib/partner-website/shop/marketplace-shop-look-css'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import {
  partnerSiteHref,
} from '@/lib/messaging/partner-custom-domain-site-path'
import {
  partnerSiteKhoSalePath,
  partnerSiteProductsPath,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { PW_PRODUCT_GRID_RULER_CSS } from '@/lib/partner-website/shop/pw-product-grid-ruler'
import { buildThemeCssVarBlock } from '@/lib/partner-website/template/partner-website-theme-tokens'
import type { PartnerWebsiteTheme } from '@/lib/partner-website/template/partner-website-template-types'
import { resolveShopTemplatePresetId } from '@/lib/partner-website/template/shop-template-presets'
import { buildVisualEditorBannerHtml } from '@/lib/partner-website/visual-editor/banner-widgets'
import { buildVisualEditorFeaturedCategoriesHtml } from '@/lib/partner-website/visual-editor/featured-category-widgets'
import { buildVisualEditorProductGridHtml } from '@/lib/partner-website/visual-editor/product-grid-widgets'
import { PW_KIND_SCENE_MEDIA, pwKindSceneAttr } from '@/lib/partner-website/visual-editor/pw-kind-scene'
import { PW_EL, PW_REGION, pwElAttr, pwRegionAttr } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import type { VisualDeviceVariant } from '@/lib/partner-website/visual-editor/visual-editor-pages'

export function isIndustrialTemplateId(templateId: string | null | undefined): boolean {
  return resolveShopTemplatePresetId(templateId) === 'industrial-pro'
}

type IndustrialHomeCopy = {
  seoDescription: string
  skip: string
  featuredTitle: string
  coreMachineryTitle: string
  suppliesPartsTitle: string
  clearanceTitle: string
  recommendedTitle: string
  trust1Title: string
  trust1Sub: string
  trust2Title: string
  trust2Sub: string
  trust3Title: string
  trust3Sub: string
  trust4Title: string
  trust4Sub: string
  b2bHubBadge: string
  b2bHubTitle: string
  b2bHubSubtitle: string
  b2bQuoteCta: string
  b2bWarrantyCta: string
  leadTitle: string
  leadSubtitle: string
}

const INDUSTRIAL_HOME_COPY: Record<WebLocale, IndustrialHomeCopy> = {
  vi: {
    seoDescription:
      'Cơ khí, máy móc công nghiệp, dụng cụ kỹ thuật & vật tư tiêu hao chính hãng — đầy đủ CO/CQ, VAT, báo giá B2B và bảo hành điện tử theo Serial.',
    skip: 'Chuyển tới nội dung chính',
    featuredTitle: 'Danh mục Cơ khí & Vật tư Công nghiệp',
    coreMachineryTitle: 'Máy móc & Thiết bị Chủ lực',
    suppliesPartsTitle: 'Vật tư Tiêu hao, Kim khí & Phụ tùng',
    clearanceTitle: 'Xả kho Máy & Vật tư Giá tốt',
    recommendedTitle: 'Đề xuất kỹ thuật cho xưởng của bạn',
    trust1Title: 'Chứng từ CO/CQ & VAT',
    trust1Sub: 'Xuất hóa đơn GTGT đầy đủ cho công ty',
    trust2Title: 'Bảo hành điện tử Serial',
    trust2Sub: 'Tra cứu & kích hoạt QR chính hãng',
    trust3Title: 'Kỹ sư tư vấn 1-1',
    trust3Sub: 'Chọn đúng công suất, điện áp & lắp đặt',
    trust4Title: 'Giao toàn quốc & Hàng nặng',
    trust4Sub: 'Chuyển phát nhanh, chành xe & tận xưởng',
    b2bHubBadge: 'DỊCH VỤ DOANH NGHIỆP & HẬU MÃI KỸ THUẬT',
    b2bHubTitle: 'Báo giá dự án B2B có VAT & Cổng bảo hành điện tử theo Serial',
    b2bHubSubtitle:
      'Gửi danh mục vật tư/máy móc để nhận bảng báo giá PDF đóng dấu nhanh, hoặc tra cứu thời hạn bảo hành & gửi phiếu kỹ thuật trực tuyến.',
    b2bQuoteCta: 'Yêu cầu báo giá công ty (RFQ)',
    b2bWarrantyCta: 'Tra cứu & Kích hoạt bảo hành',
    leadTitle: 'Đăng ký nhận bảng giá sỉ vật tư & catalog máy mới',
    leadSubtitle: 'Cập nhật chiết khấu đại lý, xưởng cơ khí & tài liệu kỹ thuật định kỳ',
  },
  en: {
    seoDescription:
      'Industrial machinery, power tools, MRO supplies & spare parts — CO/CQ certified, VAT invoicing, B2B quotations, and serial electronic warranty.',
    skip: 'Skip to main content',
    featuredTitle: 'Machinery & Industrial Supply Categories',
    coreMachineryTitle: 'Core Machinery & Workshop Equipment',
    suppliesPartsTitle: 'MRO Consumables, Hardware & Spare Parts',
    clearanceTitle: 'Clearance & Workshop Deals',
    recommendedTitle: 'Recommended Equipment for Your Workshop',
    trust1Title: 'CO/CQ & VAT Invoice',
    trust1Sub: 'Full commercial & tax documentation',
    trust2Title: 'Serial E-Warranty',
    trust2Sub: 'Instant online QR lookup & activation',
    trust3Title: '1-on-1 Engineer Support',
    trust3Sub: 'Power, voltage & installation guidance',
    trust4Title: 'Nationwide Heavy Freight',
    trust4Sub: 'Express parcel, truck freight & onsite setup',
    b2bHubBadge: 'B2B PROCUREMENT & TECHNICAL AFTER-SALES',
    b2bHubTitle: 'Official B2B PDF Quotations & Electronic Serial Warranty Portal',
    b2bHubSubtitle:
      'Request an itemized corporate quotation with VAT, or verify machine serial warranty and submit technical service tickets online.',
    b2bQuoteCta: 'Request B2B Quotation (RFQ)',
    b2bWarrantyCta: 'Check & Activate Warranty',
    leadTitle: 'Subscribe for Wholesale MRO Price Lists & Catalogs',
    leadSubtitle: 'Receive factory distributor discounts and new machinery datasheets',
  },
  zh: {
    seoDescription: '工业机械、五金工具、工业耗材与备件 — 提供原厂证明、增值税发票、B2B报价与序列号电子保修。',
    skip: '跳至主内容',
    featuredTitle: '机械设备与工业物料分类',
    coreMachineryTitle: '核心机械与车间设备',
    suppliesPartsTitle: '工业耗材、五金与备品备件',
    clearanceTitle: '设备与物料特惠清仓',
    recommendedTitle: '为您车间推荐的设备与物料',
    trust1Title: '原厂证书与增值税票',
    trust1Sub: '齐全的企业采购与税务凭证',
    trust2Title: '序列号电子保修',
    trust2Sub: '扫码在线激活与查询保修期',
    trust3Title: '工程师一对一选型',
    trust3Sub: '功率、电压与安装调试指导',
    trust4Title: '全国快运与重货物流',
    trust4Sub: '支持快递、专线物流及送货到厂',
    b2bHubBadge: '企业采购与技术售后服务',
    b2bHubTitle: '企业含税PDF正式报价单 & 序列号电子保修中心',
    b2bHubSubtitle: '提交设备或耗材清单快速获取正式报价单，或通过手机号/序列号查询保修并提交维修工单。',
    b2bQuoteCta: '申请企业报价 (RFQ)',
    b2bWarrantyCta: '保修查询与激活',
    leadTitle: '订阅工业耗材批发价目表与设备手册',
    leadSubtitle: '获取工厂渠道折扣与最新技术资料',
  },
  ja: {
    seoDescription: '工作機械・産業機器・電動工具・工場消耗品（MRO）— 証明書・適格請求書・B2B見積・シリアル電子保証対応。',
    skip: 'メインコンテンツへ移動',
    featuredTitle: '機械・工業資材カテゴリー',
    coreMachineryTitle: '主力工作機械・工場設備',
    suppliesPartsTitle: '消耗品・締結部品・保守パーツ',
    clearanceTitle: '機械・資材アウトレット特価',
    recommendedTitle: '貴社工場におすすめの機材',
    trust1Title: '品質証明・税務請求書',
    trust1Sub: '法人購買向け書類完備',
    trust2Title: 'シリアル電子保証',
    trust2Sub: 'QRで保証期間確認・登録',
    trust3Title: '技術者1対1選定相談',
    trust3Sub: '電源（単相/三相）・出力・据付支援',
    trust4Title: '全国配送・重量物輸送',
    trust4Sub: '宅配便からチャーター・工場搬入まで',
    b2bHubBadge: '法人調達・技術アフターサービス',
    b2bHubTitle: '法人向けPDF見積書発行 ＆ シリアル電子保証ポータル',
    b2bHubSubtitle: '機械・資材リストから公式見積書を即時発行、またはシリアル番号で保証照会・修理依頼が可能です。',
    b2bQuoteCta: '法人見積を依頼 (RFQ)',
    b2bWarrantyCta: '保証照会・有効化',
    leadTitle: '卸売価格表・技術カタログ購読',
    leadSubtitle: '法人割引や新機種データシートをお届けします',
  },
  ko: {
    seoDescription: '공작기계, 산업장비, 전동공구 및 산업자재(MRO) — 정품 인증, 세금계산서, B2B 견적서 및 시리얼 전자보증 지원.',
    skip: '본문으로 건너뛰기',
    featuredTitle: '기계 · 산업자재 카테고리',
    coreMachineryTitle: '주력 산업기계 및 공장 설비',
    suppliesPartsTitle: '소모성 자재 · 금물 · 교체 부품',
    clearanceTitle: '기계 · 자재 특가 할인',
    recommendedTitle: '현장 맞춤 추천 설비 및 부품',
    trust1Title: '성적서 및 세금계산서',
    trust1Sub: '기업 구매용 증빙 서류 완비',
    trust2Title: '시리얼 전자보증',
    trust2Sub: 'QR 조회 및 온라인 정품 등록',
    trust3Title: '엔지니어 1:1 기술상담',
    trust3Sub: '전압(단상/삼상)·용량·설치 안내',
    trust4Title: '전국 배송 및 중량화물',
    trust4Sub: '택배, 화물 노선 및 공장 하차 지원',
    b2bHubBadge: '기업 구매 · 기술 애프터서비스',
    b2bHubTitle: '기업용 PDF 공식 견적서 & 시리얼 전자보증 포털',
    b2bHubSubtitle: '설비 및 자재 목록으로 신속히 공식 견적서를 받거나 시리얼 번호로 보증 조회 및 A/S를 접수하세요.',
    b2bQuoteCta: '기업 견적 요청 (RFQ)',
    b2bWarrantyCta: '보증 조회 · 활성화',
    leadTitle: '도매 단가표 및 기술 카탈로그 구독',
    leadSubtitle: '대리점 할인 혜택과 신규 장비 사양서를 받아보세요',
  },
}

function industrialCopy(locale: WebLocale): IndustrialHomeCopy {
  return INDUSTRIAL_HOME_COPY[locale] || INDUSTRIAL_HOME_COPY.en
}

function retitleSection(html: string, title: string): string {
  return html.replace(/<h2\b([^>]*)>[\s\S]*?<\/h2>/i, `<h2$1>${escapeHtml(title)}</h2>`)
}

function patchSectionOpen(html: string, extra: string): string {
  return html.replace(/<section\b([^>]*)>/i, `<section$1${extra}>`)
}

function setSeeAllHref(html: string, href: string): string {
  return html.replace(
    /(<a\b[^>]*data-pw-el=["']section-more["'][^>]*href=["'])[^"']*(["'])/i,
    `$1${escapeAttr(href)}$2`
  )
}

function catalogBlock(input: {
  kind: 'catalog' | 'recommended' | 'recently-viewed'
  title: string
  siteSlug: string
  locale: WebLocale
  device: VisualDeviceVariant
  extraAttrs?: string
  sort?: string
  seeAllHref?: string
  rows?: number
}): string {
  let html = buildVisualEditorProductGridHtml({
    kind: input.kind,
    siteSlug: input.siteSlug,
    locale: input.locale,
    rows: input.rows ?? 1,
    device: input.device,
  })
  html = retitleSection(html, input.title)
  if (input.sort) {
    html = /\bdata-sort=/.test(html)
      ? html.replace(/\bdata-sort=["'][^"']*["']/, `data-sort="${input.sort}"`)
      : patchSectionOpen(html, ` data-sort="${input.sort}"`)
  }
  if (input.extraAttrs) html = patchSectionOpen(html, input.extraAttrs)
  if (input.seeAllHref) html = setSeeAllHref(html, input.seeAllHref)
  return html
}

function industrialTrustRow(locale: WebLocale): string {
  const copy = industrialCopy(locale)
  const items: Array<{ title: string; sub: string; icon: string }> = [
    {
      title: copy.trust1Title,
      sub: copy.trust1Sub,
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>',
    },
    {
      title: copy.trust2Title,
      sub: copy.trust2Sub,
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    },
    {
      title: copy.trust3Title,
      sub: copy.trust3Sub,
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    },
    {
      title: copy.trust4Title,
      sub: copy.trust4Sub,
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
    },
  ]
  const cards = items
    .map(
      (item) => `<div class="pw-marketplace-trust-item pw-industrial-trust-item" data-pw-trust-item="1">
  <span class="pw-marketplace-trust-icon">${item.icon}</span>
  <span><strong ${pwElAttr(PW_EL.title)}>${escapeHtml(item.title)}</strong><span ${pwElAttr(PW_EL.subtitle)}>${escapeHtml(item.sub)}</span></span>
</div>`
    )
    .join('')
  return `<section class="pw-marketplace-trust pw-industrial-trust" data-pw-trust-bar="1" ${pwRegionAttr(PW_REGION.promo)}${pwKindSceneAttr(PW_KIND_SCENE_MEDIA)} data-pw-bg-role="promo">${cards}</section>`
}

function featuredBlock(input: { siteSlug: string; locale: WebLocale; device: VisualDeviceVariant }): string {
  const title = industrialCopy(input.locale).featuredTitle
  const html = buildVisualEditorFeaturedCategoriesHtml({
    siteSlug: input.siteSlug,
    locale: input.locale,
    rows: 2,
    device: input.device,
  })
  return html.replace(
    '<div class="pw-featured-cat-inner">',
    `<div class="pw-featured-cat-inner"><h2 class="pw-marketplace-block-title" ${pwElAttr(PW_EL.sectionTitle)}>${escapeHtml(title)}</h2>`
  )
}

function industrialB2bWarrantyStrip(input: {
  siteSlug: string
  locale: WebLocale
  device: VisualDeviceVariant
}): string {
  const copy = industrialCopy(input.locale)
  const slug = input.siteSlug.trim()
  const quoteHref = slug ? partnerSiteHref(slug, '/rfq') : '#rfq'
  const warrantyHref = slug ? partnerSiteHref(slug, '/warranty') : '#warranty'
  const isCompact = input.device === 'mobile' || input.device === 'tablet'
  return `<section class="pw-industrial-b2b-hub${isCompact ? ' is-compact' : ''}" ${pwRegionAttr(PW_REGION.promo)} data-pw-bg-role="promo">
  <div class="pw-industrial-b2b-inner" ${pwElAttr(PW_EL.copy)}>
    <div class="pw-industrial-b2b-text">
      <span class="pw-industrial-b2b-badge" ${pwElAttr(PW_EL.badge)}>${escapeHtml(copy.b2bHubBadge)}</span>
      <h2 ${pwElAttr(PW_EL.title)}>${escapeHtml(copy.b2bHubTitle)}</h2>
      <p ${pwElAttr(PW_EL.subtitle)}>${escapeHtml(copy.b2bHubSubtitle)}</p>
    </div>
    <div class="pw-industrial-b2b-actions">
      <a class="pw-industrial-btn-quote" href="${escapeAttr(quoteHref)}" ${pwElAttr(PW_EL.cta)}>${escapeHtml(copy.b2bQuoteCta)}</a>
      <a class="pw-industrial-btn-warranty" href="${escapeAttr(warrantyHref)}" ${pwElAttr(PW_EL.ctaSecondary)}>${escapeHtml(copy.b2bWarrantyCta)}</a>
    </div>
  </div>
</section>`
}

function leadCta(input: { locale: WebLocale }): string {
  const copy = industrialCopy(input.locale)
  const shop = getPartnerSiteShopCopy(input.locale)
  return `<section class="pw-marketplace-cta pw-industrial-cta" ${pwRegionAttr(PW_REGION.form)} data-pw-bg-role="form">
  <h2 ${pwElAttr(PW_EL.title)}>${escapeHtml(copy.leadTitle)}</h2>
  <p ${pwElAttr(PW_EL.subtitle)}>${escapeHtml(copy.leadSubtitle)}</p>
  <form class="pw-newsletter" data-pw-newsletter="1" novalidate>
    <input type="email" name="email" required maxlength="200" placeholder="${escapeAttr(shop.footerNewsletterPlaceholder)}" ${pwElAttr(PW_EL.field)}/>
    <button type="submit" ${pwElAttr(PW_EL.submit)}>${escapeHtml(shop.footerNewsletterSubmit)}</button>
    <p data-pw-newsletter-status hidden></p>
  </form>
</section>`
}

function industrialStyles(theme: PartnerWebsiteTheme, variant: VisualDeviceVariant): string {
  const trustCols =
    variant === 'mobile'
      ? 'repeat(2,minmax(0,1fr))'
      : variant === 'tablet'
        ? 'repeat(2,minmax(0,1fr))'
        : 'repeat(4,minmax(0,1fr))'
  return `:root{
  ${buildThemeCssVarBlock(theme)};
  --pw-content:1240px;
  --pw-chrome-inset:calc(var(--pw-content) * 0.05);
  --pw-font-ui:${theme.fontFamily || '"Be Vietnam Pro","Segoe UI",system-ui,sans-serif'};
  --pw-font-display:${theme.fontFamily || '"Be Vietnam Pro","Segoe UI",system-ui,sans-serif'};
}
*{box-sizing:border-box}
html,body{margin:0}
body{font-family:var(--pw-font-ui);color:var(--pw-text);background:var(--pw-bg);line-height:1.5;font-variant-numeric:tabular-nums}
a{color:inherit;text-decoration:none}
.pw-container{max-width:var(--pw-block-w,var(--pw-content,1240px));margin:0 auto;padding:0 var(--pw-page-gutter,20px)}
.pw-skip{position:absolute;left:-999px;top:8px;z-index:1000;padding:8px 12px;background:var(--pw-primary);color:#fff;border-radius:6px}
.pw-skip:focus{left:12px}
${buildMarketplaceLookCss()}
${PW_PRODUCT_GRID_RULER_CSS}
.pw-industrial-trust{display:grid!important;grid-template-columns:${trustCols};gap:12px;max-width:var(--pw-content,1240px);margin:14px auto;padding:14px 16px;background:var(--pw-surface);border:1px solid var(--pw-border);border-radius:10px}
.pw-industrial-trust-item{display:flex;align-items:flex-start;gap:10px;padding:6px 8px}
.pw-industrial-trust-item .pw-marketplace-trust-icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:8px;background:color-mix(in srgb,var(--pw-buy) 14%,var(--pw-surface));color:var(--pw-buy);flex-shrink:0}
.pw-industrial-trust-item strong{display:block;font-size:13px;font-weight:700;color:var(--pw-text);line-height:1.3}
.pw-industrial-trust-item span span{display:block;font-size:12px;color:var(--pw-muted);margin-top:2px;line-height:1.35}
.pw-industrial-b2b-hub{max-width:var(--pw-content,1240px);margin:20px auto;padding:22px 24px;border-radius:12px;background:var(--pw-surface);border:1.5px solid color-mix(in srgb,var(--pw-primary) 22%,var(--pw-border))}
.pw-industrial-b2b-inner{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}
.pw-industrial-b2b-hub.is-compact{padding:16px}
.pw-industrial-b2b-hub.is-compact .pw-industrial-b2b-inner{flex-direction:column;align-items:stretch}
.pw-industrial-b2b-text{flex:1 1 420px;min-width:0}
.pw-industrial-b2b-badge{display:inline-block;padding:3px 10px;border-radius:4px;font-size:11px;font-weight:800;letter-spacing:.04em;background:color-mix(in srgb,var(--pw-buy) 14%,var(--pw-surface));color:var(--pw-buy);margin-bottom:8px}
.pw-industrial-b2b-text h2{margin:0 0 6px;font-size:19px;font-weight:800;color:var(--pw-text);line-height:1.3}
.pw-industrial-b2b-text p{margin:0;font-size:13.5px;color:var(--pw-muted);line-height:1.5}
.pw-industrial-b2b-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.pw-industrial-b2b-hub.is-compact .pw-industrial-b2b-actions a{flex:1 1 100%;text-align:center}
.pw-industrial-btn-quote{display:inline-flex;align-items:center;justify-content:center;padding:11px 18px;border-radius:8px;font-size:13.5px;font-weight:700;background:var(--pw-buy);color:#fff;transition:opacity .15s}
.pw-industrial-btn-warranty{display:inline-flex;align-items:center;justify-content:center;padding:11px 18px;border-radius:8px;font-size:13.5px;font-weight:700;background:var(--pw-primary);color:#fff;transition:opacity .15s}
.pw-industrial-btn-quote:hover,.pw-industrial-btn-warranty:hover{opacity:.92}`
}

export function buildIndustrialShopHomeHtml(input: {
  variant: VisualDeviceVariant
  locale: WebLocale
  siteSlug: string
  brand: string
  logoUrl?: string | null
  theme: PartnerWebsiteTheme
  chatPath?: string
  samplePreview?: boolean
}): string {
  const locale = input.locale
  const copy = industrialCopy(locale)
  const shop = getPartnerSiteShopCopy(locale)
  const siteSlug = input.siteSlug.trim()
  const logo = input.theme.logoUrl ?? input.logoUrl
  const chrome = buildPartnerSiteHeaderHtml({
    locale,
    title: input.brand,
    logoUrl: logo,
    chatIconLogoUrl: input.theme.chatIconLogoUrl,
    siteSlug: siteSlug || undefined,
    samplePreview: input.samplePreview,
    device: input.variant,
  })
  const productsHref = partnerSiteProductsPath(siteSlug)
  const saleHref = partnerSiteKhoSalePath(siteSlug)
  const slider = buildVisualEditorBannerHtml({
    kind: 'promo',
    siteSlug,
    locale,
  })
  const featured = featuredBlock({ siteSlug, locale, device: input.variant })
  const flashSale = buildVisualEditorProductGridHtml({
    kind: 'flash-sale',
    siteSlug,
    locale,
    device: input.variant,
  })
  const coreMachinery = catalogBlock({
    kind: 'catalog',
    title: copy.coreMachineryTitle,
    siteSlug,
    locale,
    device: input.variant,
    extraAttrs: ' data-new-badge="1" id="pw-grid-core-machinery"',
    sort: 'newest',
    seeAllHref: productsHref,
  })
  const suppliesParts = catalogBlock({
    kind: 'catalog',
    title: copy.suppliesPartsTitle,
    siteSlug,
    locale,
    device: input.variant,
    extraAttrs: ' id="pw-grid-industrial-supplies"',
    seeAllHref: productsHref,
  })
  const clearance = catalogBlock({
    kind: 'catalog',
    title: copy.clearanceTitle,
    siteSlug,
    locale,
    device: input.variant,
    extraAttrs: ' data-sale="1" id="pw-grid-sale"',
    seeAllHref: saleHref,
  })
  const recommended = catalogBlock({
    kind: 'recommended',
    title: copy.recommendedTitle,
    siteSlug,
    locale,
    device: input.variant,
  })
  const recent = catalogBlock({
    kind: 'recently-viewed',
    title: shop.recentlyViewedTitle || shop.navRecentlyViewed,
    siteSlug,
    locale,
    device: input.variant,
  })
  const b2bStrip = industrialB2bWarrantyStrip({
    siteSlug,
    locale,
    device: input.variant,
  })
  const footer = buildPartnerSiteFooterHtml({
    locale,
    siteSlug,
    brand: input.brand,
    logoUrl: logo,
  })
  const personalizationScript = siteSlug
    ? buildPartnerSitePersonalizationBootstrapScript({ siteSlug, locale })
    : ''
  const faviconLink = buildPartnerShopFaviconHeadLinks({
    siteSlug,
    faviconUrl: input.theme.faviconUrl,
    logoUrl: logo,
  })

  return `<!DOCTYPE html>
<html lang="${escapeAttr(locale)}" data-pw-look="${PARTNER_WEBSITE_LOOK_MARKETPLACE}">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
${buildShopVisualSeoHead({
  title: input.brand,
  description: copy.seoDescription,
  locale,
  imageUrl: logo || null,
  themeColor: input.theme.primaryColor,
})}
${faviconLink}
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="${MARKETPLACE_GOOGLE_FONTS_HREF}" rel="stylesheet"/>
<style>${industrialStyles(input.theme, input.variant)}</style>
${buildShopVisualWebsiteJsonLd({
  brand: input.brand,
  locale,
  siteSlug: siteSlug || undefined,
  logoUrl: logo,
  description: copy.seoDescription,
})}
</head>
<body id="top">
<a class="pw-skip" href="#pw-main">${escapeHtml(copy.skip)}</a>
${chrome.header}
<main id="pw-main" class="pw-shop-main pw-marketplace-home-main pw-industrial-home-main" data-pw-scene-root="1" data-pw-scene-origin="content" data-pw-bg-role="content">
${slider}
${industrialTrustRow(locale)}
${featured}
${flashSale}
${coreMachinery}
${b2bStrip}
${suppliesParts}
${clearance}
${recommended}
${recent}
${leadCta({ locale })}
</main>
${footer}
${chrome.bottomNav}
${chrome.scripts}
${personalizationScript}
</body>
</html>`
}
