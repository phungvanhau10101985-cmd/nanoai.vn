import type { WebLocale } from '@/lib/i18n/config'

export type PartnerIndustryKey = 'fashion' | 'hotel' | 'food' | 'machinery' | 'it' | 'other' | null

export type PartnerBusinessBranch = {
  id: string
  name: string
  address: string
  phone: string
  hours: string
  mapUrl: string
}

export type PartnerBusinessTrustBadge = {
  title: string
  subtitle: string
}

/**
 * Hồ sơ Doanh nghiệp & Cá nhân hóa Website dùng chung mọi shop (`One Engine — All Sites`).
 * Admin tự nhập 100% trong Quản trị; engine tự động đồng bộ ra Header/Topbar, Footer, Trang chủ,
 * PDP, Giỏ hàng, Báo giá B2B PDF A4, Cổng Bảo hành Serial & Tem QR, 15+ Trang thông tin tĩnh,
 * SEO Schema Organization và Ngữ cảnh AI Tư vấn.
 */
export type PartnerSiteBusinessProfile = {
  // 1. Định danh Thương hiệu & Pháp nhân
  displayName: string
  shortBrandName: string
  slogan: string
  legalCompanyName: string
  taxCode: string
  businessLicenseInfo: string
  legalRepresentative: string
  representativeTitle: string
  companyStampUrl: string
  moitGovUrl: string
  foundedYear: string
  shortIntro: string

  // 2. Tổng đài, Email & Mạng xã hội
  hotlineSales: string
  hotlineTechnical: string
  hotlineCustomerCare: string
  contactEmail: string
  accountingEmail: string
  workingHours: string
  zaloUrl: string
  messengerUrl: string
  facebookPageUrl: string
  youtubeUrl: string
  tiktokUrl: string
  instagramUrl: string
  googleMapsUrl: string

  // 3. Hệ thống Địa chỉ & Chi nhánh
  headquartersAddress: string
  showroomAddress: string
  warehousePickupAddress: string
  warrantyCenterAddress: string
  branches: PartnerBusinessBranch[]

  // 4. Báo giá B2B, Hóa đơn VAT & Tài khoản Ngân hàng công bố
  vatInvoiceEnabled: boolean
  defaultVatPercent: number
  vatPolicyNote: string
  bankName: string
  bankAccountNo: string
  bankAccountHolder: string
  bankBranch: string
  quotationValidDays: number
  quotationTermsText: string
  rfqBannerTitle: string
  rfqBannerSubtitle: string

  // 5. Vận chuyển, Bảo hành & Tem QR
  heavyFreightEnabled: boolean
  shippingPolicySummary: string
  warrantyCenterName: string
  warrantyDefaultMonths: number
  warrantyPolicyBullets: string[]
  qrStickerFooterText: string

  // 6. 4 Cam kết Uy tín (USP Badges) & Đồng bộ AI
  trustBadges: PartnerBusinessTrustBadge[]
  syncToAiContext: boolean
}

function cleanText(raw: unknown, maxLen = 300): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return ''
  return String(raw)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen)
}

function cleanMultiline(raw: unknown, maxLen = 2500): string {
  if (typeof raw !== 'string') return ''
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen)
}

function cleanUrl(raw: unknown, maxLen = 600): string {
  const s = cleanText(raw, maxLen)
  if (!s) return ''
  if (/^https?:\/\//i.test(s) || /^\/(?!\/)/.test(s)) return s
  if (/^(zalo\.me|m\.me|facebook\.com|fb\.com|youtube\.com|youtu\.be|tiktok\.com|instagram\.com|maps\.app\.goo\.gl|goo\.gl\/maps|online\.gov\.vn|www\.)/i.test(s)) {
    return `https://${s}`
  }
  return ''
}

function cleanInt(raw: unknown, fallback: number, min: number, max: number): number {
  const n = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

export function createEmptyPartnerSiteBusinessProfile(
  industryKey: PartnerIndustryKey = null
): PartnerSiteBusinessProfile {
  const isMachinery = industryKey === 'machinery'
  return {
    displayName: '',
    shortBrandName: '',
    slogan: '',
    legalCompanyName: '',
    taxCode: '',
    businessLicenseInfo: '',
    legalRepresentative: '',
    representativeTitle: '',
    companyStampUrl: '',
    moitGovUrl: '',
    foundedYear: '',
    shortIntro: '',

    hotlineSales: '',
    hotlineTechnical: '',
    hotlineCustomerCare: '',
    contactEmail: '',
    accountingEmail: '',
    workingHours: '',
    zaloUrl: '',
    messengerUrl: '',
    facebookPageUrl: '',
    youtubeUrl: '',
    tiktokUrl: '',
    instagramUrl: '',
    googleMapsUrl: '',

    headquartersAddress: '',
    showroomAddress: '',
    warehousePickupAddress: '',
    warrantyCenterAddress: '',
    branches: [],

    vatInvoiceEnabled: true,
    defaultVatPercent: isMachinery ? 10 : 8,
    vatPolicyNote: '',
    bankName: '',
    bankAccountNo: '',
    bankAccountHolder: '',
    bankBranch: '',
    quotationValidDays: 15,
    quotationTermsText: '',
    rfqBannerTitle: '',
    rfqBannerSubtitle: '',

    heavyFreightEnabled: isMachinery,
    shippingPolicySummary: '',
    warrantyCenterName: '',
    warrantyDefaultMonths: 12,
    warrantyPolicyBullets: [],
    qrStickerFooterText: '',

    trustBadges: [],
    syncToAiContext: true,
  }
}

export function normalizePartnerSiteBusinessProfile(
  raw: unknown,
  industryKey: PartnerIndustryKey = null
): PartnerSiteBusinessProfile {
  const defaults = createEmptyPartnerSiteBusinessProfile(industryKey)
  if (!raw || typeof raw !== 'object') return defaults
  const o = raw as Record<string, unknown>

  const branches: PartnerBusinessBranch[] = Array.isArray(o.branches)
    ? o.branches
        .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
        .slice(0, 20)
        .map((b, idx) => ({
          id: cleanText(b.id, 64) || `branch-${idx + 1}`,
          name: cleanText(b.name, 140),
          address: cleanText(b.address, 300),
          phone: cleanText(b.phone, 40),
          hours: cleanText(b.hours, 120),
          mapUrl: cleanUrl(b.mapUrl, 600),
        }))
        .filter((b) => Boolean(b.name || b.address))
    : []

  const warrantyPolicyBullets: string[] = Array.isArray(o.warrantyPolicyBullets)
    ? o.warrantyPolicyBullets
        .map((line) => cleanText(line, 260))
        .filter(Boolean)
        .slice(0, 12)
    : typeof o.warrantyPolicyBullets === 'string'
      ? o.warrantyPolicyBullets
          .split(/\r?\n/)
          .map((line) => cleanText(line.replace(/^[-•*]\s*/, ''), 260))
          .filter(Boolean)
          .slice(0, 12)
      : []

  const trustBadges: PartnerBusinessTrustBadge[] = Array.isArray(o.trustBadges)
    ? o.trustBadges
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 4)
        .map((item) => ({
          title: cleanText(item.title, 90),
          subtitle: cleanText(item.subtitle, 160),
        }))
        .filter((item) => Boolean(item.title))
    : []

  return {
    displayName: cleanText(o.displayName, 140),
    shortBrandName: cleanText(o.shortBrandName, 80),
    slogan: cleanText(o.slogan, 80),
    legalCompanyName: cleanText(o.legalCompanyName, 200),
    taxCode: cleanText(o.taxCode, 40),
    businessLicenseInfo: cleanText(o.businessLicenseInfo, 240),
    legalRepresentative: cleanText(o.legalRepresentative, 120),
    representativeTitle: cleanText(o.representativeTitle, 120),
    companyStampUrl: cleanUrl(o.companyStampUrl, 600),
    moitGovUrl: cleanUrl(o.moitGovUrl, 600),
    foundedYear: cleanText(o.foundedYear, 16),
    shortIntro: cleanMultiline(o.shortIntro, 800),

    hotlineSales: cleanText(o.hotlineSales, 40),
    hotlineTechnical: cleanText(o.hotlineTechnical, 40),
    hotlineCustomerCare: cleanText(o.hotlineCustomerCare, 40),
    contactEmail: cleanText(o.contactEmail, 160),
    accountingEmail: cleanText(o.accountingEmail, 160),
    workingHours: cleanText(o.workingHours, 160),
    zaloUrl: cleanUrl(o.zaloUrl, 500),
    messengerUrl: cleanUrl(o.messengerUrl, 500),
    facebookPageUrl: cleanUrl(o.facebookPageUrl, 500),
    youtubeUrl: cleanUrl(o.youtubeUrl, 500),
    tiktokUrl: cleanUrl(o.tiktokUrl, 500),
    instagramUrl: cleanUrl(o.instagramUrl, 500),
    googleMapsUrl: cleanUrl(o.googleMapsUrl, 600),

    headquartersAddress: cleanText(o.headquartersAddress, 320),
    showroomAddress: cleanText(o.showroomAddress, 320),
    warehousePickupAddress: cleanText(o.warehousePickupAddress, 320),
    warrantyCenterAddress: cleanText(o.warrantyCenterAddress, 320),
    branches,

    vatInvoiceEnabled: typeof o.vatInvoiceEnabled === 'boolean' ? o.vatInvoiceEnabled : defaults.vatInvoiceEnabled,
    defaultVatPercent: cleanInt(o.defaultVatPercent, defaults.defaultVatPercent, 0, 20),
    vatPolicyNote: cleanText(o.vatPolicyNote, 300),
    bankName: cleanText(o.bankName, 140),
    bankAccountNo: cleanText(o.bankAccountNo, 60),
    bankAccountHolder: cleanText(o.bankAccountHolder, 140),
    bankBranch: cleanText(o.bankBranch, 160),
    quotationValidDays: cleanInt(o.quotationValidDays, defaults.quotationValidDays, 1, 180),
    quotationTermsText: cleanMultiline(o.quotationTermsText, 2400),
    rfqBannerTitle: cleanText(o.rfqBannerTitle, 180),
    rfqBannerSubtitle: cleanText(o.rfqBannerSubtitle, 360),

    heavyFreightEnabled:
      typeof o.heavyFreightEnabled === 'boolean' ? o.heavyFreightEnabled : defaults.heavyFreightEnabled,
    shippingPolicySummary: cleanMultiline(o.shippingPolicySummary, 800),
    warrantyCenterName: cleanText(o.warrantyCenterName, 180),
    warrantyDefaultMonths: cleanInt(o.warrantyDefaultMonths, defaults.warrantyDefaultMonths, 0, 120),
    warrantyPolicyBullets,
    qrStickerFooterText: cleanText(o.qrStickerFooterText, 120),

    trustBadges,
    syncToAiContext: typeof o.syncToAiContext === 'boolean' ? o.syncToAiContext : true,
  }
}

export function partnerSiteBusinessProfileHasAnyData(
  profile: PartnerSiteBusinessProfile | null | undefined
): boolean {
  if (!profile) return false
  return Boolean(
    profile.legalCompanyName ||
      profile.taxCode ||
      profile.hotlineSales ||
      profile.hotlineTechnical ||
      profile.contactEmail ||
      profile.headquartersAddress ||
      profile.showroomAddress ||
      profile.warehousePickupAddress ||
      profile.warrantyCenterAddress ||
      profile.workingHours ||
      profile.bankAccountNo ||
      profile.trustBadges.length > 0 ||
      profile.branches.length > 0
  )
}

export function suggestedBusinessPresetForIndustry(
  industryKey: PartnerIndustryKey,
  locale: WebLocale = 'vi',
  shopTitle = ''
): Partial<PartnerSiteBusinessProfile> {
  void locale
  const brand = shopTitle.trim() || 'Doanh nghiệp của bạn'
  if (industryKey === 'machinery') {
    return {
      workingHours: 'Thứ 2 – Thứ 7: 07:30 – 17:30 (Hỗ trợ kỹ thuật trực tuyến ngoài giờ)',
      representativeTitle: 'Phòng Kinh doanh & Kỹ thuật',
      vatInvoiceEnabled: true,
      defaultVatPercent: 10,
      vatPolicyNote: 'Xuất hóa đơn GTGT (VAT) điện tử hợp lệ kèm chứng từ CO/CQ theo lô hàng.',
      heavyFreightEnabled: true,
      quotationValidDays: 15,
      quotationTermsText: [
        'Hàng mới 100%, chính hãng, đầy đủ tài liệu kỹ thuật và chứng nhận xuất xứ / chất lượng (CO/CQ).',
        'Bảo hành điện tử chính hãng theo số Serial máy dán mã QR trên thân thiết bị.',
        'Giao hàng toàn quốc qua chuyển phát nhanh, xe tải công ty hoặc gửi chành xe theo yêu cầu.',
        'Thanh toán chuyển khoản theo tài khoản công ty hoặc đặt cọc đơn hàng theo thỏa thuận.',
      ].join('\n'),
      shippingPolicySummary:
        'Vật tư nhỏ gọn giao chuyển phát nhanh toàn quốc. Máy công nghiệp nặng hỗ trợ giao xe tải / xe nâng hạ tận xưởng hoặc gửi chành xe liên tỉnh.',
      warrantyCenterName: `Trung tâm Bảo hành & Kỹ thuật ${brand}`,
      warrantyDefaultMonths: 12,
      warrantyPolicyBullets: [
        'Bảo hành miễn phí lỗi kỹ thuật từ nhà sản xuất trong thời hạn Serial còn hiệu lực.',
        'Hỗ trợ kỹ sư chẩn đoán lỗi từ xa qua Video/Zalo trong vòng 30 phút làm việc.',
        'Cung cấp đầy đủ bo mạch, phụ tùng và vật tư tiêu hao thay thế chính hãng trọn đời máy.',
      ],
      qrStickerFooterText: 'Quét QR tra cứu & kích hoạt BH điện tử',
      trustBadges: [
        { title: 'Chứng từ CO/CQ & VAT', subtitle: 'Xuất hóa đơn GTGT đầy đủ cho công ty' },
        { title: 'Bảo hành điện tử Serial', subtitle: 'Tra cứu & kích hoạt QR chính hãng' },
        { title: 'Kỹ sư tư vấn 1-1', subtitle: 'Chọn đúng công suất, điện áp & lắp đặt' },
        { title: 'Giao toàn quốc & Hàng nặng', subtitle: 'Chuyển phát nhanh, chành xe & tận xưởng' },
      ],
    }
  }

  if (industryKey === 'it') {
    return {
      workingHours: 'Thứ 2 – Thứ 7: 08:30 – 18:00 (Ticket hỗ trợ kỹ thuật 24/7)',
      representativeTitle: 'Giám đốc Kinh doanh Giải pháp',
      vatInvoiceEnabled: true,
      defaultVatPercent: 8,
      quotationValidDays: 14,
      quotationTermsText: [
        'Bàn giao tài khoản / bản quyền / thiết bị chính hãng đúng cấu hình cam kết.',
        'Hỗ trợ triển khai kỹ thuật, hướng dẫn vận hành và SLA bảo hành theo gói dịch vụ.',
        'Xuất hóa đơn GTGT điện tử ngay sau khi nghiệm thu / thanh toán.',
      ].join('\n'),
      trustBadges: [
        { title: 'Chính hãng & Bản quyền', subtitle: 'Hợp đồng & hóa đơn VAT minh bạch' },
        { title: 'Triển khai nhanh chóng', subtitle: 'Kỹ sư cài đặt & bàn giao tận tâm' },
        { title: 'Hỗ trợ kỹ thuật 24/7', subtitle: ' Xử lý sự cố từ xa & tại chỗ kịp thời' },
        { title: 'Bảo mật dữ liệu', subtitle: 'Tuân thủ tiêu chuẩn an toàn thông tin' },
      ],
    }
  }

  if (industryKey === 'food') {
    return {
      workingHours: 'Mở cửa mỗi ngày: 08:00 – 22:00',
      vatInvoiceEnabled: true,
      defaultVatPercent: 8,
      heavyFreightEnabled: false,
      shippingPolicySummary: 'Giao nóng tận nơi nội thành nhanh chóng; đóng gói giữ nhiệt an toàn vệ sinh thực phẩm.',
      trustBadges: [
        { title: 'Nguyên liệu tươi sạch', subtitle: 'Tuyển chọn nguồn gốc rõ ràng mỗi ngày' },
        { title: 'An toàn vệ sinh ATTP', subtitle: 'Chế biến sạch, đóng gói chuẩn tiêu chuẩn' },
        { title: 'Giao nóng nhanh chóng', subtitle: 'Giữ trọn hương vị khi tới tay bạn' },
        { title: 'Đặt tiệc & Xuất VAT', subtitle: 'Ưu đãi đoàn thể, công ty & sự kiện' },
      ],
    }
  }

  return {
    workingHours: 'Mở cửa mỗi ngày: 08:30 – 21:30',
    representativeTitle: 'Đại diện Cửa hàng / Công ty',
    vatInvoiceEnabled: true,
    defaultVatPercent: 8,
    heavyFreightEnabled: false,
    shippingPolicySummary: 'Giao hàng toàn quốc, kiểm tra đơn trực tuyến và hỗ trợ đổi trả minh bạch theo chính sách shop.',
    warrantyPolicyBullets: [
      'Cam kết sản phẩm đúng mô tả và hình ảnh thực tế tại cửa hàng.',
      'Hỗ trợ đổi size / đổi mới nhanh chóng nếu phát sinh lỗi từ nhà sản xuất.',
      'Chăm sóc khách hàng tận tâm qua Hotline, Zalo và Chat trực tuyến trên web.',
    ],
    trustBadges: [
      { title: 'Cam kết chính hãng', subtitle: 'Kiểm định chất lượng kỹ trước khi gửi' },
      { title: 'Giao hàng toàn quốc', subtitle: 'Đóng gói cẩn thận, theo dõi mã vận đơn' },
      { title: 'Đổi trả minh bạch', subtitle: 'Hỗ trợ nhanh chóng theo chính sách shop' },
      { title: 'Tư vấn tận tâm', subtitle: 'Phản hồi nhanh qua Chat, Zalo & Hotline' },
    ],
  }
}

export function computeBusinessProfileCompleteness(profile: PartnerSiteBusinessProfile): {
  percent: number
  filledCount: number
  totalCount: number
  missingHints: string[]
} {
  const checks: Array<{ ok: boolean; hint: string }> = [
    { ok: Boolean(profile.displayName || profile.shortBrandName), hint: 'Tên hiển thị thương hiệu' },
    { ok: Boolean(profile.legalCompanyName), hint: 'Tên pháp nhân Công ty / Hộ kinh doanh' },
    { ok: Boolean(profile.taxCode), hint: 'Mã số thuế / ĐKKD' },
    { ok: Boolean(profile.hotlineSales), hint: 'Hotline Kinh doanh / Mua hàng' },
    { ok: Boolean(profile.contactEmail), hint: 'Email liên hệ' },
    { ok: Boolean(profile.workingHours), hint: 'Giờ mở cửa / làm việc' },
    { ok: Boolean(profile.headquartersAddress || profile.showroomAddress), hint: 'Địa chỉ Trụ sở / Showroom' },
    { ok: Boolean(profile.warrantyCenterAddress || profile.warehousePickupAddress), hint: 'Địa chỉ Kho / Trạm bảo hành' },
    { ok: Boolean(profile.bankName && profile.bankAccountNo), hint: 'Tài khoản ngân hàng trên Báo giá / Thanh toán' },
    { ok: Boolean(profile.trustBadges.length >= 3), hint: '4 ô Cam kết uy tín trên Trang chủ' },
  ]
  const filledCount = checks.filter((c) => c.ok).length
  const totalCount = checks.length
  const percent = Math.round((filledCount / totalCount) * 100)
  return {
    percent,
    filledCount,
    totalCount,
    missingHints: checks.filter((c) => !c.ok).map((c) => c.hint),
  }
}

export const BUSINESS_PROFILE_TEMPLATE_TOKENS: ReadonlyArray<{
  token: string
  label: string
  getValue: (p: PartnerSiteBusinessProfile, fallbackShopName?: string) => string
}> = [
  {
    token: '{{shop_name}}',
    label: 'Tên hiển thị Website / Shop',
    getValue: (p, fb) => p.displayName || p.shortBrandName || fb || '',
  },
  {
    token: '{{legal_name}}',
    label: 'Tên pháp nhân Công ty / HKD',
    getValue: (p, fb) => p.legalCompanyName || p.displayName || fb || '',
  },
  {
    token: '{{tax_code}}',
    label: 'Mã số thuế / ĐKKD',
    getValue: (p) => p.taxCode,
  },
  {
    token: '{{hotline_sales}}',
    label: 'Hotline Kinh doanh',
    getValue: (p) => p.hotlineSales,
  },
  {
    token: '{{hotline_tech}}',
    label: 'Hotline Kỹ thuật / Bảo hành',
    getValue: (p) => p.hotlineTechnical || p.hotlineSales,
  },
  {
    token: '{{email}}',
    label: 'Email liên hệ',
    getValue: (p) => p.contactEmail,
  },
  {
    token: '{{accounting_email}}',
    label: 'Email kế toán (VAT)',
    getValue: (p) => p.accountingEmail || p.contactEmail,
  },
  {
    token: '{{working_hours}}',
    label: 'Giờ làm việc',
    getValue: (p) => p.workingHours,
  },
  {
    token: '{{address_hq}}',
    label: 'Địa chỉ Trụ sở chính',
    getValue: (p) => p.headquartersAddress || p.showroomAddress,
  },
  {
    token: '{{address_showroom}}',
    label: 'Địa chỉ Showroom / Cửa hàng',
    getValue: (p) => p.showroomAddress || p.headquartersAddress,
  },
  {
    token: '{{address_warehouse}}',
    label: 'Địa chỉ Kho nhận hàng',
    getValue: (p) => p.warehousePickupAddress || p.showroomAddress || p.headquartersAddress,
  },
  {
    token: '{{address_warranty}}',
    label: 'Địa chỉ Trạm Bảo hành',
    getValue: (p) => p.warrantyCenterAddress || p.headquartersAddress,
  },
  {
    token: '{{bank_info}}',
    label: 'Thông tin Tài khoản Ngân hàng',
    getValue: (p) =>
      [p.bankName, p.bankAccountNo ? `STK: ${p.bankAccountNo}` : '', p.bankAccountHolder ? `Chủ TK: ${p.bankAccountHolder}` : '', p.bankBranch]
        .filter(Boolean)
        .join(' — '),
  },
]

export function interpolateBusinessProfileTokens(
  text: string,
  profile: PartnerSiteBusinessProfile | null | undefined,
  fallbackShopName = ''
): string {
  if (!text || !text.includes('{{')) return text
  const p = profile ?? createEmptyPartnerSiteBusinessProfile()
  let out = text
  for (const entry of BUSINESS_PROFILE_TEMPLATE_TOKENS) {
    if (!out.includes(entry.token)) continue
    const val = entry.getValue(p, fallbackShopName).trim()
    if (val) {
      out = out.split(entry.token).join(val)
    }
  }
  return out
}

const AI_PROFILE_BLOCK_START = '<!-- [AUTO_BUSINESS_PROFILE_START] -->'
const AI_PROFILE_BLOCK_END = '<!-- [AUTO_BUSINESS_PROFILE_END] -->'

export function buildAiConsultationBlockFromBusinessProfile(
  profile: PartnerSiteBusinessProfile,
  fallbackShopName = ''
): string {
  const lines: string[] = []
  const brand = profile.displayName || profile.shortBrandName || fallbackShopName
  if (brand) lines.push(`- Tên thương hiệu / Website: ${brand}`)
  if (profile.legalCompanyName) lines.push(`- Đơn vị pháp lý: ${profile.legalCompanyName}`)
  if (profile.taxCode) lines.push(`- Mã số thuế / ĐKKD: ${profile.taxCode}`)
  if (profile.shortIntro) lines.push(`- Giới thiệu đơn vị: ${profile.shortIntro}`)
  if (profile.hotlineSales) lines.push(`- Hotline Kinh doanh / Đặt hàng: ${profile.hotlineSales}`)
  if (profile.hotlineTechnical) lines.push(`- Hotline Kỹ thuật / Bảo hành: ${profile.hotlineTechnical}`)
  if (profile.hotlineCustomerCare) lines.push(`- Hotline CSKH: ${profile.hotlineCustomerCare}`)
  if (profile.contactEmail) lines.push(`- Email liên hệ: ${profile.contactEmail}`)
  if (profile.workingHours) lines.push(`- Giờ làm việc: ${profile.workingHours}`)
  if (profile.headquartersAddress) lines.push(`- Địa chỉ Trụ sở chính: ${profile.headquartersAddress}`)
  if (profile.showroomAddress) lines.push(`- Địa chỉ Showroom / Cửa hàng: ${profile.showroomAddress}`)
  if (profile.warehousePickupAddress) lines.push(`- Địa chỉ Kho xuất / nhận hàng: ${profile.warehousePickupAddress}`)
  if (profile.warrantyCenterAddress) {
    lines.push(
      `- Địa chỉ Trạm Bảo hành${profile.warrantyCenterName ? ` (${profile.warrantyCenterName})` : ''}: ${profile.warrantyCenterAddress}`
    )
  }
  if (profile.branches.length > 0) {
    lines.push(
      `- Chi nhánh / Điểm giao dịch: ${profile.branches
        .map((b) => `${b.name} (${b.address}${b.phone ? ` - ĐT: ${b.phone}` : ''})`)
        .join('; ')}`
    )
  }
  lines.push(
    `- Hóa đơn đỏ VAT: ${profile.vatInvoiceEnabled ? `Có hỗ trợ xuất hóa đơn VAT (mặc định ${profile.defaultVatPercent}%)${profile.vatPolicyNote ? ` — ${profile.vatPolicyNote}` : ''}` : 'Hiện chưa xuất hóa đơn GTGT'}`
  )
  if (profile.bankName && profile.bankAccountNo) {
    lines.push(
      `- Tài khoản thanh toán công ty: ${profile.bankName} — STK ${profile.bankAccountNo}${profile.bankAccountHolder ? ` — Chủ TK: ${profile.bankAccountHolder}` : ''}`
    )
  }
  if (profile.shippingPolicySummary) lines.push(`- Chính sách vận chuyển: ${profile.shippingPolicySummary}`)
  if (profile.warrantyPolicyBullets.length > 0) {
    lines.push(`- Chính sách bảo hành: ${profile.warrantyPolicyBullets.join(' | ')}`)
  }
  if (lines.length === 0) return ''
  return `${AI_PROFILE_BLOCK_START}\n[THÔNG TIN CHÍNH THỨC CỦA ĐƠN VỊ DO ADMIN CẬP NHẬT]\n${lines.join('\n')}\n${AI_PROFILE_BLOCK_END}`
}

export function mergeBusinessProfileIntoAiConsultationContext(
  existingContext: string | null | undefined,
  profile: PartnerSiteBusinessProfile,
  fallbackShopName = ''
): string {
  const base = String(existingContext ?? '')
  const stripped = base
    .replace(
      new RegExp(
        `${AI_PROFILE_BLOCK_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${AI_PROFILE_BLOCK_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
        'g'
      ),
      ''
    )
    .trim()
  if (!profile.syncToAiContext) return stripped
  const block = buildAiConsultationBlockFromBusinessProfile(profile, fallbackShopName)
  if (!block) return stripped
  return stripped ? `${stripped}\n\n${block}` : block
}
