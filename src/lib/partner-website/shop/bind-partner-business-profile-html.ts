import type { WebLocale } from '@/lib/i18n/config'
import { escapeAttr, escapeHtml } from '@/lib/packaging/mockup-share-html'
import {
  interpolateBusinessProfileTokens,
  partnerSiteBusinessProfileHasAnyData,
  type PartnerSiteBusinessProfile,
} from '@/lib/partner-website/shop/partner-site-business-profile'
import type { PartnerWebsiteTheme } from '@/lib/partner-website/template/partner-website-template-types'

export const PW_BUSINESS_STYLE_ID = 'pw-business-profile-css'

type FooterLabels = {
  taxCode: string
  hq: string
  showroom: string
  warehouse: string
  warranty: string
  salesHotline: string
  techHotline: string
  cskhHotline: string
  email: string
  hours: string
  maps: string
}

const LABELS: Record<WebLocale, FooterLabels> = {
  vi: {
    taxCode: 'MST',
    hq: 'Trụ sở',
    showroom: 'Showroom',
    warehouse: 'Kho hàng',
    warranty: 'Trạm BH',
    salesHotline: 'Hotline KD',
    techHotline: 'Kỹ thuật / BH',
    cskhHotline: 'CSKH',
    email: 'Email',
    hours: 'Giờ làm việc',
    maps: 'Bản đồ chỉ đường',
  },
  en: {
    taxCode: 'Tax ID',
    hq: 'HQ',
    showroom: 'Showroom',
    warehouse: 'Warehouse',
    warranty: 'Warranty Center',
    salesHotline: 'Sales Hotline',
    techHotline: 'Tech / Warranty',
    cskhHotline: 'Support',
    email: 'Email',
    hours: 'Hours',
    maps: 'Google Maps',
  },
  zh: {
    taxCode: '税号',
    hq: '总部',
    showroom: '展厅',
    warehouse: '仓库',
    warranty: '保修中心',
    salesHotline: '销售热线',
    techHotline: '技术/保修',
    cskhHotline: '客服',
    email: '邮箱',
    hours: '营业时间',
    maps: '地图导航',
  },
  ja: {
    taxCode: '法人/税番号',
    hq: '本社',
    showroom: 'ショールーム',
    warehouse: '倉庫',
    warranty: '保証窓口',
    salesHotline: '営業直通',
    techHotline: '技術・保証',
    cskhHotline: 'サポート',
    email: 'メール',
    hours: '営業時間',
    maps: '地図を見る',
  },
  ko: {
    taxCode: '사업자번호',
    hq: '본사',
    showroom: '쇼룸',
    warehouse: '출고창고',
    warranty: '보증센터',
    salesHotline: '영업문의',
    techHotline: '기술/보증',
    cskhHotline: '고객센터',
    email: '이메일',
    hours: '영업시간',
    maps: '지도 보기',
  },
}

function telHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '')
  return cleaned ? `tel:${cleaned}` : '#'
}

function injectBusinessProfileCss(html: string): string {
  const css = [
    '.pw-business-topbar{display:inline-flex;align-items:center;flex-wrap:wrap;gap:10px;font-size:12px;line-height:1.35;margin-left:auto}',
    '.pw-business-topbar a{color:inherit;text-decoration:none;font-weight:700}',
    '.pw-business-topbar a:hover{text-decoration:underline}',
    '.pw-shop-footer-business{margin:10px 0 12px;padding:10px 0;border-top:1px solid rgba(17,24,39,.12);font-size:12.5px;line-height:1.55;color:#111827!important}',
    '.pw-shop-footer-business p{margin:3px 0;color:#111827!important;word-break:break-word}',
    '.pw-shop-footer-business strong{font-weight:700;color:#111827!important}',
    '.pw-shop-footer-business a{color:#111827!important;text-decoration:underline;text-underline-offset:2px;font-weight:600}',
    '.pw-shop-footer-socials{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
    '.pw-shop-footer-socials a{display:inline-flex;align-items:center;padding:3px 8px;border-radius:999px;border:1px solid rgba(17,24,39,.22);font-size:11.5px;font-weight:600;text-decoration:none!important;color:#111827!important;background:rgba(255,255,255,.55)}',
    '.pw-business-info-card{margin:18px 0;padding:16px 18px;border-radius:10px;border:1px solid var(--pw-border,#cbd5e1);background:var(--pw-surface,#f8fafc);font-size:14px;line-height:1.65;color:var(--pw-text,#0f172a)}',
    '.pw-business-info-card h2{margin:0 0 8px;font-size:16px;font-weight:800}',
    '.pw-business-info-card p{margin:4px 0}',
    '.pw-business-info-card ul{margin:6px 0 0 18px;padding:0}',
    '.pw-business-branch-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:10px}',
    '.pw-business-branch-item{padding:12px;border-radius:8px;border:1px solid var(--pw-border,#cbd5e1);background:#fff}',
  ].join('')
  const tag = `<style id="${PW_BUSINESS_STYLE_ID}">${css}</style>`
  const existingRe = new RegExp(
    `<style\\b[^>]*\\bid=["']${PW_BUSINESS_STYLE_ID}["'][^>]*>[\\s\\S]*?<\\/style>`,
    'gi'
  )
  if (existingRe.test(html)) return html.replace(existingRe, tag)
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${tag}\n</head>`)
  return `${tag}\n${html}`
}

function buildTopbarBusinessStripHtml(
  p: PartnerSiteBusinessProfile,
  locale: WebLocale
): string {
  const l = LABELS[locale] || LABELS.vi
  const parts: string[] = []
  if (p.hotlineSales) {
    parts.push(
      `<span>${escapeHtml(l.salesHotline)}: <a href="${escapeAttr(telHref(p.hotlineSales))}">${escapeHtml(p.hotlineSales)}</a></span>`
    )
  }
  if (p.hotlineTechnical && p.hotlineTechnical !== p.hotlineSales) {
    parts.push(
      `<span>${escapeHtml(l.techHotline)}: <a href="${escapeAttr(telHref(p.hotlineTechnical))}">${escapeHtml(p.hotlineTechnical)}</a></span>`
    )
  }
  if (p.workingHours) {
    parts.push(`<span>${escapeHtml(p.workingHours)}</span>`)
  }
  if (parts.length === 0) return ''
  return `<span class="pw-business-topbar" data-pw-business-topbar="1">${parts.join('<span aria-hidden="true">·</span>')}</span>`
}

function buildFooterBusinessBlockHtml(
  p: PartnerSiteBusinessProfile,
  locale: WebLocale
): string {
  const l = LABELS[locale] || LABELS.vi
  const lines: string[] = []

  if (p.legalCompanyName) {
    lines.push(`<p><strong>${escapeHtml(p.legalCompanyName)}</strong></p>`)
  }
  if (p.taxCode || p.businessLicenseInfo) {
    const taxChunks = [
      p.taxCode ? `${escapeHtml(l.taxCode)}: <strong>${escapeHtml(p.taxCode)}</strong>` : '',
      p.businessLicenseInfo ? escapeHtml(p.businessLicenseInfo) : '',
    ].filter(Boolean)
    lines.push(`<p>${taxChunks.join(' · ')}</p>`)
  }
  if (p.shortIntro) {
    lines.push(`<p>${escapeHtml(p.shortIntro)}</p>`)
  }
  if (p.headquartersAddress) {
    lines.push(`<p><strong>${escapeHtml(l.hq)}:</strong> ${escapeHtml(p.headquartersAddress)}</p>`)
  }
  if (p.showroomAddress && p.showroomAddress !== p.headquartersAddress) {
    lines.push(`<p><strong>${escapeHtml(l.showroom)}:</strong> ${escapeHtml(p.showroomAddress)}</p>`)
  }
  if (p.warehousePickupAddress && p.warehousePickupAddress !== p.headquartersAddress) {
    lines.push(`<p><strong>${escapeHtml(l.warehouse)}:</strong> ${escapeHtml(p.warehousePickupAddress)}</p>`)
  }
  if (
    p.warrantyCenterAddress &&
    p.warrantyCenterAddress !== p.headquartersAddress &&
    p.warrantyCenterAddress !== p.warehousePickupAddress
  ) {
    lines.push(`<p><strong>${escapeHtml(l.warranty)}:</strong> ${escapeHtml(p.warrantyCenterAddress)}</p>`)
  }

  const phones: string[] = []
  if (p.hotlineSales) {
    phones.push(
      `<strong>${escapeHtml(l.salesHotline)}:</strong> <a href="${escapeAttr(telHref(p.hotlineSales))}">${escapeHtml(p.hotlineSales)}</a>`
    )
  }
  if (p.hotlineTechnical && p.hotlineTechnical !== p.hotlineSales) {
    phones.push(
      `<strong>${escapeHtml(l.techHotline)}:</strong> <a href="${escapeAttr(telHref(p.hotlineTechnical))}">${escapeHtml(p.hotlineTechnical)}</a>`
    )
  }
  if (p.hotlineCustomerCare) {
    phones.push(
      `<strong>${escapeHtml(l.cskhHotline)}:</strong> <a href="${escapeAttr(telHref(p.hotlineCustomerCare))}">${escapeHtml(p.hotlineCustomerCare)}</a>`
    )
  }
  if (phones.length > 0) {
    lines.push(`<p>${phones.join(' · ')}</p>`)
  }

  const emailAndHours: string[] = []
  if (p.contactEmail) {
    emailAndHours.push(
      `<strong>${escapeHtml(l.email)}:</strong> <a href="mailto:${escapeAttr(p.contactEmail)}">${escapeHtml(p.contactEmail)}</a>`
    )
  }
  if (p.workingHours) {
    emailAndHours.push(`<strong>${escapeHtml(l.hours)}:</strong> ${escapeHtml(p.workingHours)}`)
  }
  if (emailAndHours.length > 0) {
    lines.push(`<p>${emailAndHours.join(' · ')}</p>`)
  }

  const socials: Array<{ label: string; url: string }> = [
    ...(p.zaloUrl ? [{ label: 'Zalo', url: p.zaloUrl }] : []),
    ...(p.facebookPageUrl ? [{ label: 'Facebook', url: p.facebookPageUrl }] : []),
    ...(p.youtubeUrl ? [{ label: 'YouTube', url: p.youtubeUrl }] : []),
    ...(p.tiktokUrl ? [{ label: 'TikTok', url: p.tiktokUrl }] : []),
    ...(p.instagramUrl ? [{ label: 'Instagram', url: p.instagramUrl }] : []),
    ...(p.googleMapsUrl ? [{ label: `📍 ${l.maps}`, url: p.googleMapsUrl }] : []),
  ]
  if (socials.length > 0) {
    const linksHtml = socials
      .map(
        (s) =>
          `<a href="${escapeAttr(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)}</a>`
      )
      .join('')
    lines.push(`<div class="pw-shop-footer-socials">${linksHtml}</div>`)
  }

  if (lines.length === 0) return ''
  return `<div class="pw-shop-footer-business" data-pw-business-footer="1">${lines.join('')}</div>`
}

function bindTrustBadgesInHtml(html: string, p: PartnerSiteBusinessProfile): string {
  if (!p.trustBadges.length || !/\bdata-pw-trust-item=/.test(html)) return html
  let idx = 0
  return html.replace(
    /<div\b([^>]*\bdata-pw-trust-item=["']1["'][^>]*)>([\s\S]*?)<\/div>/gi,
    (full, attrs: string, inner: string) => {
      const badge = p.trustBadges[idx]
      idx += 1
      if (!badge || !badge.title) return full
      let nextInner = inner.replace(
        /<strong\b([^>]*)>[\s\S]*?<\/strong>/i,
        `<strong$1>${escapeHtml(badge.title)}</strong>`
      )
      if (badge.subtitle) {
        nextInner = nextInner.replace(
          /(<strong\b[^>]*>[\s\S]*?<\/strong>\s*<span\b[^>]*>)[\s\S]*?(<\/span>)/i,
          `$1${escapeHtml(badge.subtitle)}$2`
        )
      }
      return `<div${attrs}>${nextInner}</div>`
    }
  )
}

function buildInfoPageProfileCardHtml(
  p: PartnerSiteBusinessProfile,
  pageKeyRaw: string | null | undefined,
  locale: WebLocale
): string {
  const key = String(pageKeyRaw || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
  if (!key) return ''
  const l = LABELS[locale] || LABELS.vi

  if (key === 'company' || key === 'about' || key === 'trust') {
    const rows: string[] = []
    if (p.legalCompanyName) rows.push(`<p><strong>Đơn vị pháp lý:</strong> ${escapeHtml(p.legalCompanyName)}</p>`)
    if (p.taxCode) rows.push(`<p><strong>${escapeHtml(l.taxCode)}:</strong> ${escapeHtml(p.taxCode)}${p.businessLicenseInfo ? ` (${escapeHtml(p.businessLicenseInfo)})` : ''}</p>`)
    if (p.legalRepresentative) {
      rows.push(
        `<p><strong>Đại diện:</strong> ${escapeHtml(p.legalRepresentative)}${p.representativeTitle ? ` — ${escapeHtml(p.representativeTitle)}` : ''}</p>`
      )
    }
    if (p.foundedYear) rows.push(`<p><strong>Năm thành lập:</strong> ${escapeHtml(p.foundedYear)}</p>`)
    if (p.shortIntro) rows.push(`<p>${escapeHtml(p.shortIntro)}</p>`)
    if (p.headquartersAddress) rows.push(`<p><strong>${escapeHtml(l.hq)}:</strong> ${escapeHtml(p.headquartersAddress)}</p>`)
    if (p.hotlineSales) rows.push(`<p><strong>${escapeHtml(l.salesHotline)}:</strong> <a href="${escapeAttr(telHref(p.hotlineSales))}">${escapeHtml(p.hotlineSales)}</a></p>`)
    if (p.contactEmail) rows.push(`<p><strong>${escapeHtml(l.email)}:</strong> <a href="mailto:${escapeAttr(p.contactEmail)}">${escapeHtml(p.contactEmail)}</a></p>`)
    if (!rows.length) return ''
    return `<section class="pw-business-info-card" data-pw-business-info-card="1"><h2>Thông tin Pháp nhân & Đơn vị Vận hành</h2>${rows.join('')}</section>`
  }

  if (key === 'contact') {
    const rows: string[] = []
    if (p.hotlineSales) rows.push(`<p><strong>${escapeHtml(l.salesHotline)}:</strong> <a href="${escapeAttr(telHref(p.hotlineSales))}">${escapeHtml(p.hotlineSales)}</a></p>`)
    if (p.hotlineTechnical) rows.push(`<p><strong>${escapeHtml(l.techHotline)}:</strong> <a href="${escapeAttr(telHref(p.hotlineTechnical))}">${escapeHtml(p.hotlineTechnical)}</a></p>`)
    if (p.hotlineCustomerCare) rows.push(`<p><strong>${escapeHtml(l.cskhHotline)}:</strong> <a href="${escapeAttr(telHref(p.hotlineCustomerCare))}">${escapeHtml(p.hotlineCustomerCare)}</a></p>`)
    if (p.contactEmail) rows.push(`<p><strong>${escapeHtml(l.email)}:</strong> <a href="mailto:${escapeAttr(p.contactEmail)}">${escapeHtml(p.contactEmail)}</a></p>`)
    if (p.workingHours) rows.push(`<p><strong>${escapeHtml(l.hours)}:</strong> ${escapeHtml(p.workingHours)}</p>`)
    if (p.headquartersAddress) rows.push(`<p><strong>${escapeHtml(l.hq)}:</strong> ${escapeHtml(p.headquartersAddress)}</p>`)
    if (p.showroomAddress) rows.push(`<p><strong>${escapeHtml(l.showroom)}:</strong> ${escapeHtml(p.showroomAddress)}</p>`)
    if (p.warehousePickupAddress) rows.push(`<p><strong>${escapeHtml(l.warehouse)}:</strong> ${escapeHtml(p.warehousePickupAddress)}</p>`)
    if (p.warrantyCenterAddress) rows.push(`<p><strong>${escapeHtml(l.warranty)}:</strong> ${escapeHtml(p.warrantyCenterAddress)}</p>`)
    if (p.googleMapsUrl) {
      rows.push(`<p><a href="${escapeAttr(p.googleMapsUrl)}" target="_blank" rel="noopener noreferrer">📍 ${escapeHtml(l.maps)} ↗</a></p>`)
    }
    if (!rows.length) return ''
    return `<section class="pw-business-info-card" data-pw-business-info-card="1"><h2>Thông tin Liên hệ Chính thức</h2>${rows.join('')}</section>`
  }

  if (key === 'stores') {
    const cards: string[] = []
    if (p.headquartersAddress) {
      cards.push(
        `<div class="pw-business-branch-item"><strong>${escapeHtml(l.hq)}</strong><p>${escapeHtml(p.headquartersAddress)}</p>${p.hotlineSales ? `<p>ĐT: ${escapeHtml(p.hotlineSales)}</p>` : ''}</div>`
      )
    }
    if (p.showroomAddress && p.showroomAddress !== p.headquartersAddress) {
      cards.push(
        `<div class="pw-business-branch-item"><strong>${escapeHtml(l.showroom)}</strong><p>${escapeHtml(p.showroomAddress)}</p>${p.hotlineSales ? `<p>ĐT: ${escapeHtml(p.hotlineSales)}</p>` : ''}</div>`
      )
    }
    for (const b of p.branches) {
      cards.push(
        `<div class="pw-business-branch-item"><strong>${escapeHtml(b.name)}</strong><p>${escapeHtml(b.address)}</p>${b.phone ? `<p>ĐT: <a href="${escapeAttr(telHref(b.phone))}">${escapeHtml(b.phone)}</a></p>` : ''}${b.mapUrl ? `<p><a href="${escapeAttr(b.mapUrl)}" target="_blank" rel="noopener noreferrer">📍 Chỉ đường ↗</a></p>` : ''}</div>`
      )
    }
    if (!cards.length) return ''
    return `<section class="pw-business-info-card" data-pw-business-info-card="1"><h2>Hệ thống Trụ sở, Showroom & Chi nhánh</h2><div class="pw-business-branch-grid">${cards.join('')}</div></section>`
  }

  if (key === 'payment' || key === 'how-to-buy') {
    const rows: string[] = []
    if (p.bankName && p.bankAccountNo) {
      rows.push(`<p><strong>Ngân hàng:</strong> ${escapeHtml(p.bankName)}${p.bankBranch ? ` (${escapeHtml(p.bankBranch)})` : ''}</p>`)
      rows.push(`<p><strong>Số tài khoản:</strong> ${escapeHtml(p.bankAccountNo)}</p>`)
      if (p.bankAccountHolder) rows.push(`<p><strong>Chủ tài khoản:</strong> ${escapeHtml(p.bankAccountHolder)}</p>`)
    }
    if (p.vatInvoiceEnabled) {
      rows.push(
        `<p><strong>Hóa đơn GTGT (VAT):</strong> Hỗ trợ xuất hóa đơn VAT${p.vatPolicyNote ? ` — ${escapeHtml(p.vatPolicyNote)}` : ''}</p>`
      )
    }
    if (!rows.length) return ''
    return `<section class="pw-business-info-card" data-pw-business-info-card="1"><h2>Thông tin Thanh toán & Hóa đơn Công ty</h2>${rows.join('')}</section>`
  }

  if (key === 'shipping') {
    const rows: string[] = []
    if (p.shippingPolicySummary) rows.push(`<p>${escapeHtml(p.shippingPolicySummary)}</p>`)
    if (p.warehousePickupAddress) rows.push(`<p><strong>${escapeHtml(l.warehouse)}:</strong> ${escapeHtml(p.warehousePickupAddress)}</p>`)
    if (!rows.length) return ''
    return `<section class="pw-business-info-card" data-pw-business-info-card="1"><h2>Chính sách Giao vận & Kho xuất hàng</h2>${rows.join('')}</section>`
  }

  if (key === 'returns') {
    const rows: string[] = []
    if (p.warrantyCenterName) rows.push(`<p><strong>Đơn vị tiếp nhận:</strong> ${escapeHtml(p.warrantyCenterName)}</p>`)
    if (p.warrantyCenterAddress) rows.push(`<p><strong>${escapeHtml(l.warranty)}:</strong> ${escapeHtml(p.warrantyCenterAddress)}</p>`)
    if (p.hotlineTechnical || p.hotlineSales) {
      const ph = p.hotlineTechnical || p.hotlineSales
      rows.push(`<p><strong>${escapeHtml(l.techHotline)}:</strong> <a href="${escapeAttr(telHref(ph))}">${escapeHtml(ph)}</a></p>`)
    }
    if (p.warrantyPolicyBullets.length > 0) {
      rows.push(`<ul>${p.warrantyPolicyBullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`)
    }
    if (!rows.length) return ''
    return `<section class="pw-business-info-card" data-pw-business-info-card="1"><h2>Chính sách Bảo hành & Tiếp nhận Kỹ thuật</h2>${rows.join('')}</section>`
  }

  return ''
}

export function bindPartnerShopBusinessProfileInHtml(
  html: string,
  theme: PartnerWebsiteTheme | null | undefined,
  locale: WebLocale = 'vi',
  pageKey?: string | null
): string {
  if (!html.trim()) return html
  const profile = theme?.businessProfile
  let next = html.replace(
    /<span\b[^>]*\bdata-pw-business-topbar=["']1["'][^>]*>[\s\S]*?<\/span>/gi,
    ''
  )
  next = next.replace(
    /<div\b[^>]*\bdata-pw-business-footer=["']1["'][^>]*>[\s\S]*?<\/div>/gi,
    ''
  )
  next = next.replace(
    /<section\b[^>]*\bdata-pw-business-info-card=["']1["'][^>]*>[\s\S]*?<\/section>/gi,
    ''
  )
  if (!profile || !partnerSiteBusinessProfileHasAnyData(profile)) {
    return next
  }

  next = interpolateBusinessProfileTokens(next, profile, profile.displayName)

  next = injectBusinessProfileCss(next)

  // 1. Topbar hotline & working hours
  const topbarStrip = buildTopbarBusinessStripHtml(profile, locale)
  if (topbarStrip) {
    const topbarOpen =
      /<(div)\b([^>]*\b(?:pw-topbar-inner|pw-shop-topbar-inner)\b[^>]*)>([\s\S]*?)<\/\1>/i
    if (topbarOpen.test(next)) {
      next = next.replace(topbarOpen, (_f, tag: string, attrs: string, inner: string) => {
        return `<${tag}${attrs}>${inner}${topbarStrip}</${tag}>`
      })
    }
  }

  // 2. Footer legal & contact profile block inside .pw-shop-footer-brand
  const footerBlock = buildFooterBusinessBlockHtml(profile, locale)
  if (footerBlock && /<footer\b/i.test(next)) {
    next = next.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, (footerHtml) => {
      if (/<form\b[^>]*\bpw-newsletter\b/i.test(footerHtml)) {
        return footerHtml.replace(
          /(<form\b[^>]*\bpw-newsletter\b)/i,
          `${footerBlock}\n      $1`
        )
      }
      if (/class=["'][^"']*\bpw-shop-footer-brand\b/i.test(footerHtml)) {
        return footerHtml.replace(
          /(<div\b[^>]*class=["'][^"']*\bpw-shop-footer-brand\b[^>]*>[\s\S]*?)(<\/div>)/i,
          `$1${footerBlock}$2`
        )
      }
      return footerHtml
    })
  }

  // 3. Footer brand display name & MOIT registration link
  if (profile.displayName) {
    next = next.replace(
      /(<p\b[^>]*class=["'][^"']*\bpw-shop-footer-name\b[^"']*["'][^>]*>)[\s\S]*?(<\/p>)/gi,
      `$1${escapeHtml(profile.displayName)}$2`
    )
  }
  if (profile.moitGovUrl) {
    next = next.replace(
      /<a\b([^>]*\bpw-shop-footer-moit\b[^>]*)>/gi,
      (tag) =>
        /\bhref=/i.test(tag)
          ? tag.replace(/\bhref=(["'])[^"']*\1/i, `href="${escapeAttr(profile.moitGovUrl)}"`)
          : `${tag.slice(0, -1)} href="${escapeAttr(profile.moitGovUrl)}">`
    )
  }

  // 4. 4 Trust Badges on Homepage
  next = bindTrustBadgesInHtml(next, profile)

  // 5. Visual Info Pages (company, about, contact, stores, payment, shipping, returns)
  const infoCard = buildInfoPageProfileCardHtml(profile, pageKey, locale)
  if (infoCard) {
    if (/<div\b[^>]*\bdata-pw-info-body=["']1["'][^>]*>/i.test(next)) {
      next = next.replace(
        /(<div\b[^>]*\bdata-pw-info-body=["']1["'][^>]*>)/i,
        `$1\n${infoCard}`
      )
    } else if (/<article\b[^>]*\bpw-shop-info\b[^>]*>/i.test(next)) {
      next = next.replace(
        /(<h1\b[^>]*>[\s\S]*?<\/h1>)/i,
        `$1\n${infoCard}`
      )
    }
  }

  return next
}
