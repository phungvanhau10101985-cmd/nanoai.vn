'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { uploadPartnerImageFile } from '@/components/partner-website/partner-website-asset-panel'
import type { WebLocale } from '@/lib/i18n/config'
import type { PartnerWebsiteRow } from '@/lib/partner-website/partner-website-types'
import {
  BUSINESS_PROFILE_TEMPLATE_TOKENS,
  computeBusinessProfileCompleteness,
  createEmptyPartnerSiteBusinessProfile,
  normalizePartnerSiteBusinessProfile,
  suggestedBusinessPresetForIndustry,
  type PartnerBusinessBranch,
  type PartnerBusinessTrustBadge,
  type PartnerIndustryKey,
  type PartnerSiteBusinessProfile,
} from '@/lib/partner-website/shop/partner-site-business-profile'
import { cn } from '@/lib/utils'

type ProfileTabKey = 'identity' | 'contacts' | 'locations' | 'commercial' | 'warranty_ship' | 'trust_tokens'

type Props = {
  locale: WebLocale
  partnerId: string
  siteSlug?: string
  sectionId?: string
  onToast?: (message: string, variant?: 'default' | 'destructive') => void
  onWebsiteRefresh?: (website: PartnerWebsiteRow) => void
}

const TABS: Array<{
  key: ProfileTabKey
  label: string
  icon: typeof Building2
}> = [
  { key: 'identity', label: '1. Pháp nhân & Thương hiệu', icon: Building2 },
  { key: 'contacts', label: '2. Tổng đài, Email & MXH', icon: Phone },
  { key: 'locations', label: '3. Địa chỉ & Chi nhánh', icon: MapPin },
  { key: 'commercial', label: '4. Báo giá B2B, VAT & Ngân hàng', icon: CreditCard },
  { key: 'warranty_ship', label: '5. Vận chuyển, Bảo hành & Tem QR', icon: ShieldCheck },
  { key: 'trust_tokens', label: '6. Cam kết USP & Biến tự động', icon: Sparkles },
]

export function PartnerWebsiteBusinessProfilePanel({
  locale,
  partnerId,
  siteSlug,
  sectionId = 'partner-website-business-profile',
  onToast,
  onWebsiteRefresh,
}: Props) {
  const [activeTab, setActiveTab] = useState<ProfileTabKey>('identity')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingStamp, setUploadingStamp] = useState(false)
  const [industryKey, setIndustryKey] = useState<PartnerIndustryKey>(null)
  const [profile, setProfile] = useState<PartnerSiteBusinessProfile>(() =>
    createEmptyPartnerSiteBusinessProfile(null)
  )
  const [warrantyBulletsText, setWarrantyBulletsText] = useState('')
  const [paymentBankHint, setPaymentBankHint] = useState<{
    bankName: string
    bankAccountNo: string
    bankAccountHolder: string
  } | null>(null)
  const stampInputRef = useRef<HTMLInputElement>(null)

  const loadProfile = useCallback(async () => {
    if (!partnerId) return
    setLoading(true)
    try {
      const res = await fetch(
        `/api/messaging/partners/${encodeURIComponent(partnerId)}/business-profile`,
        { credentials: 'same-origin' }
      )
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean
        industryKey?: PartnerIndustryKey
        profile?: PartnerSiteBusinessProfile
        paymentBankHint?: {
          bankName: string
          bankAccountNo: string
          bankAccountHolder: string
        } | null
      } | null
      if (res.ok && json?.ok && json.profile) {
        const ind = json.industryKey ?? null
        const normalized = normalizePartnerSiteBusinessProfile(json.profile, ind)
        setIndustryKey(ind)
        setProfile(normalized)
        setWarrantyBulletsText(normalized.warrantyPolicyBullets.join('\n'))
        setPaymentBankHint(json.paymentBankHint ?? null)
      }
    } finally {
      setLoading(false)
    }
  }, [partnerId])

  useEffect(() => {
    void loadProfile()
  }, [loadProfile])

  const completeness = useMemo(() => computeBusinessProfileCompleteness(profile), [profile])

  function updateField<K extends keyof PartnerSiteBusinessProfile>(
    key: K,
    value: PartnerSiteBusinessProfile[K]
  ) {
    setProfile((prev) => ({ ...prev, [key]: value }))
  }

  function applyIndustrySuggestions(overwriteAll = false) {
    const preset = suggestedBusinessPresetForIndustry(
      industryKey,
      locale,
      profile.displayName || profile.shortBrandName
    )
    setProfile((prev) => {
      const next: PartnerSiteBusinessProfile = {
        ...prev,
        workingHours: overwriteAll || !prev.workingHours ? preset.workingHours ?? prev.workingHours : prev.workingHours,
        representativeTitle:
          overwriteAll || !prev.representativeTitle
            ? preset.representativeTitle ?? prev.representativeTitle
            : prev.representativeTitle,
        vatPolicyNote:
          overwriteAll || !prev.vatPolicyNote ? preset.vatPolicyNote ?? prev.vatPolicyNote : prev.vatPolicyNote,
        quotationTermsText:
          overwriteAll || !prev.quotationTermsText
            ? preset.quotationTermsText ?? prev.quotationTermsText
            : prev.quotationTermsText,
        shippingPolicySummary:
          overwriteAll || !prev.shippingPolicySummary
            ? preset.shippingPolicySummary ?? prev.shippingPolicySummary
            : prev.shippingPolicySummary,
        warrantyCenterName:
          overwriteAll || !prev.warrantyCenterName
            ? preset.warrantyCenterName ?? prev.warrantyCenterName
            : prev.warrantyCenterName,
        qrStickerFooterText:
          overwriteAll || !prev.qrStickerFooterText
            ? preset.qrStickerFooterText ?? prev.qrStickerFooterText
            : prev.qrStickerFooterText,
        trustBadges:
          overwriteAll || prev.trustBadges.length === 0
            ? (preset.trustBadges ?? prev.trustBadges)
            : prev.trustBadges,
        warrantyPolicyBullets:
          overwriteAll || prev.warrantyPolicyBullets.length === 0
            ? (preset.warrantyPolicyBullets ?? prev.warrantyPolicyBullets)
            : prev.warrantyPolicyBullets,
      }
      setWarrantyBulletsText(next.warrantyPolicyBullets.join('\n'))
      return next
    })
    onToast?.('Đã điền nội dung mẫu chuẩn theo ngành vào các mục còn trống. Hãy kiểm tra và bấm Lưu.')
  }

  async function handleStampFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !partnerId) return
    setUploadingStamp(true)
    try {
      const url = await uploadPartnerImageFile(partnerId, file)
      updateField('companyStampUrl', url)
      onToast?.('Đã tải ảnh con dấu / chữ ký lên CDN thành công.')
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : 'Không tải được ảnh con dấu.',
        'destructive'
      )
    } finally {
      setUploadingStamp(false)
    }
  }

  function addBranch() {
    const nextBranch: PartnerBusinessBranch = {
      id: `branch-${Date.now()}`,
      name: `Chi nhánh ${profile.branches.length + 1}`,
      address: '',
      phone: profile.hotlineSales || '',
      hours: profile.workingHours || '',
      mapUrl: '',
    }
    updateField('branches', [...profile.branches, nextBranch])
  }

  function updateBranch(idx: number, patch: Partial<PartnerBusinessBranch>) {
    updateField(
      'branches',
      profile.branches.map((b, i) => (i === idx ? { ...b, ...patch } : b))
    )
  }

  function removeBranch(idx: number) {
    updateField(
      'branches',
      profile.branches.filter((_, i) => i !== idx)
    )
  }

  function ensureFourTrustBadges(): PartnerBusinessTrustBadge[] {
    const preset =
      suggestedBusinessPresetForIndustry(industryKey, locale, profile.displayName).trustBadges ?? []
    return [0, 1, 2, 3].map((idx) => ({
      title: profile.trustBadges[idx]?.title ?? preset[idx]?.title ?? '',
      subtitle: profile.trustBadges[idx]?.subtitle ?? preset[idx]?.subtitle ?? '',
    }))
  }

  function updateTrustBadge(idx: number, patch: Partial<PartnerBusinessTrustBadge>) {
    const current = ensureFourTrustBadges()
    current[idx] = { ...current[idx]!, ...patch }
    updateField('trustBadges', current)
  }

  async function handleSave() {
    if (!partnerId || saving) return
    setSaving(true)
    try {
      const bullets = warrantyBulletsText
        .split(/\r?\n/)
        .map((line) => line.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean)
      const payload: PartnerSiteBusinessProfile = {
        ...profile,
        warrantyPolicyBullets: bullets,
      }
      const res = await fetch(
        `/api/messaging/partners/${encodeURIComponent(partnerId)}/business-profile`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ profile: payload }),
        }
      )
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        profile?: PartnerSiteBusinessProfile
        website?: PartnerWebsiteRow | null
      } | null
      if (!res.ok || !json?.ok || !json.profile) {
        onToast?.(json?.error || 'Không lưu được hồ sơ doanh nghiệp.', 'destructive')
        return
      }
      setProfile(json.profile)
      setWarrantyBulletsText(json.profile.warrantyPolicyBullets.join('\n'))
      if (json.website && onWebsiteRefresh) {
        onWebsiteRefresh(json.website)
      }
      onToast?.('Đã lưu & đồng bộ Hồ sơ Doanh nghiệp ra toàn bộ Website, Báo giá PDF, Bảo hành & AI!')
    } catch {
      onToast?.('Lỗi kết nối khi lưu hồ sơ doanh nghiệp.', 'destructive')
    } finally {
      setSaving(false)
    }
  }

  function copyToken(token: string) {
    void navigator.clipboard?.writeText(token)
    onToast?.(`Đã sao chép biến ${token} — dán vào bất kỳ Trang tĩnh CMS nào để tự động hiển thị thông tin thật.`)
  }

  const badgeRows = ensureFourTrustBadges()

  return (
    <Card id={sectionId} className="scroll-mt-24 border-slate-300 shadow-sm dark:border-slate-700">
      <CardHeader className="border-b border-border/60 bg-slate-50/70 pb-4 dark:bg-slate-900/40">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="h-5 w-5 text-primary" />
                Hồ sơ Doanh nghiệp & Cá nhân hóa Toàn bộ Website
              </CardTitle>
              <Badge variant={completeness.percent >= 80 ? 'default' : 'secondary'} className="text-xs">
                Hoàn thiện {completeness.percent}% ({completeness.filledCount}/{completeness.totalCount})
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Nhập 1 lần tại đây — hệ thống tự động cập nhật đồng bộ ra Thanh đầu trang, Chân trang pháp lý, 4 Cam kết Trang chủ,
              Giỏ hàng VAT, Bảng Báo giá PDF A4, Cổng Bảo hành Serial & Tem QR, 15+ Trang thông tin tĩnh, Schema Google SEO và Kỹ sư AI Tư vấn.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              disabled={loading || saving}
              onClick={() => applyIndustrySuggestions(false)}
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Điền gợi ý mẫu theo ngành
            </Button>
            {siteSlug ? (
              <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                <a href={`/site/${encodeURIComponent(siteSlug)}/company`} target="_blank" rel="noopener noreferrer">
                  Xem trang Pháp nhân
                  <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                </a>
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              className="h-8 text-xs font-semibold"
              disabled={loading || saving}
              onClick={() => void handleSave()}
            >
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-3.5 w-3.5" />
              )}
              Lưu & Đồng bộ Toàn Web
            </Button>
          </div>
        </div>

        {/* Completeness bar */}
        <div className="mt-3 space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${completeness.percent}%` }}
            />
          </div>
          {completeness.missingHints.length > 0 ? (
            <p className="text-[11px] text-muted-foreground">
              Gợi ý bổ sung thêm để web chuyên nghiệp 100%: {completeness.missingHints.slice(0, 4).join(' · ')}
              {completeness.missingHints.length > 4 ? ` (+${completeness.missingHints.length - 4} mục)` : ''}
            </p>
          ) : (
            <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Hồ sơ doanh nghiệp đã đầy đủ 100% tiêu chuẩn thương mại điện tử & B2B!
            </p>
          )}
        </div>

        {/* 6 Tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5 pt-1" role="tablist">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {tab.label}
              </button>
            )
          })}
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang tải Hồ sơ Doanh nghiệp của website...
          </div>
        ) : (
          <div className="space-y-6">
            {activeTab === 'identity' ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Tên hiển thị Website / Thương hiệu *</Label>
                    <Input
                      value={profile.displayName}
                      onChange={(e) => updateField('displayName', e.target.value)}
                      placeholder="VD: CƠ KHÍ & VẬT TƯ ĐẠI PHÁT"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Tên viết tắt (Wordmark trên Header)</Label>
                    <Input
                      value={profile.shortBrandName}
                      onChange={(e) => updateField('shortBrandName', e.target.value)}
                      placeholder="VD: ĐẠI PHÁT TECH"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Năm thành lập</Label>
                    <Input
                      value={profile.foundedYear}
                      onChange={(e) => updateField('foundedYear', e.target.value)}
                      placeholder="VD: 2016"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Slogan Thương hiệu (Hiển thị trên Thanh đầu trang & Chân trang)
                  </Label>
                  <Input
                    value={profile.slogan}
                    maxLength={80}
                    onChange={(e) => updateField('slogan', e.target.value)}
                    placeholder="VD: Thiết bị cơ khí chính hãng — Đủ CO/CQ, VAT & Bảo hành điện tử tận xưởng"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Tên pháp nhân Công ty / Hộ kinh doanh (In trên Báo giá PDF, Hóa đơn & Chân trang)
                    </Label>
                    <Input
                      value={profile.legalCompanyName}
                      onChange={(e) => updateField('legalCompanyName', e.target.value)}
                      placeholder="VD: CÔNG TY TNHH CƠ KHÍ VÀ VẬT TƯ CÔNG NGHIỆP ĐẠI PHÁT"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Mã số thuế / Mã số DN</Label>
                      <Input
                        value={profile.taxCode}
                        onChange={(e) => updateField('taxCode', e.target.value)}
                        placeholder="VD: 0109888999"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Nơi cấp & Ngày cấp ĐKKD</Label>
                      <Input
                        value={profile.businessLicenseInfo}
                        onChange={(e) => updateField('businessLicenseInfo', e.target.value)}
                        placeholder="VD: Sở KH&ĐT cấp ngày 12/05/2020"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Người đại diện / Người ký Báo giá</Label>
                    <Input
                      value={profile.legalRepresentative}
                      onChange={(e) => updateField('legalRepresentative', e.target.value)}
                      placeholder="VD: Nguyễn Văn A"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Chức danh trên Báo giá PDF</Label>
                    <Input
                      value={profile.representativeTitle}
                      onChange={(e) => updateField('representativeTitle', e.target.value)}
                      placeholder="VD: Giám đốc / Phòng Kinh doanh"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Link đã đăng ký Bộ Công Thương (nếu có)</Label>
                    <Input
                      value={profile.moitGovUrl}
                      onChange={(e) => updateField('moitGovUrl', e.target.value)}
                      placeholder="http://online.gov.vn/Home/WebDetails/..."
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-[1fr_280px]">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Giới thiệu ngắn về đơn vị (Hiển thị ở trang Về chúng tôi, Chân trang, SEO & AI)
                    </Label>
                    <Textarea
                      rows={3}
                      value={profile.shortIntro}
                      onChange={(e) => updateField('shortIntro', e.target.value)}
                      placeholder="Nhập 2–3 câu giới thiệu năng lực cung ứng, lĩnh vực chuyên môn, cam kết chất lượng của riêng đơn vị bạn..."
                    />
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-dashed border-border p-3">
                    <Label className="text-xs font-semibold">Ảnh Con dấu / Chữ ký trên Báo giá PDF</Label>
                    <input
                      ref={stampInputRef}
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      className="hidden"
                      onChange={(e) => void handleStampFileChange(e)}
                    />
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        disabled={uploadingStamp}
                        onClick={() => stampInputRef.current?.click()}
                      >
                        {uploadingStamp ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Tải ảnh PNG lên
                      </Button>
                      {profile.companyStampUrl ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-destructive"
                          onClick={() => updateField('companyStampUrl', '')}
                        >
                          Xóa
                        </Button>
                      ) : null}
                    </div>
                    {profile.companyStampUrl ? (
                      <img
                        src={profile.companyStampUrl}
                        alt="Con dấu báo giá"
                        className="mt-2 max-h-16 object-contain"
                      />
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Khuyên dùng ảnh PNG nền trong suốt để in trực tiếp lên góc ký tên Báo giá A4.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'contacts' ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Hotline Kinh doanh / Đặt hàng *</Label>
                    <Input
                      value={profile.hotlineSales}
                      onChange={(e) => updateField('hotlineSales', e.target.value)}
                      placeholder="VD: 0909 123 456"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Hotline Kỹ thuật / Bảo hành (In trên Tem QR & Báo giá)</Label>
                    <Input
                      value={profile.hotlineTechnical}
                      onChange={(e) => updateField('hotlineTechnical', e.target.value)}
                      placeholder="VD: 0909 654 321"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Hotline CSKH / Khiếu nại (Tùy chọn)</Label>
                    <Input
                      value={profile.hotlineCustomerCare}
                      onChange={(e) => updateField('hotlineCustomerCare', e.target.value)}
                      placeholder="VD: 1900 xxxx hoặc để trống"
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Email Kinh doanh / Nhận báo giá RFQ</Label>
                    <Input
                      type="email"
                      value={profile.contactEmail}
                      onChange={(e) => updateField('contactEmail', e.target.value)}
                      placeholder="kinhdoanh@tenmien.vn"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Email Kế toán / Hóa đơn VAT</Label>
                    <Input
                      type="email"
                      value={profile.accountingEmail}
                      onChange={(e) => updateField('accountingEmail', e.target.value)}
                      placeholder="ketoan@tenmien.vn"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Giờ mở cửa / Giờ làm việc</Label>
                    <Input
                      value={profile.workingHours}
                      onChange={(e) => updateField('workingHours', e.target.value)}
                      placeholder="VD: Thứ 2 – Thứ 7: 08:00 – 17:30"
                    />
                  </div>
                </div>

                <div className="border-t border-border/60 pt-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Kênh Chat, Mạng xã hội & Bản đồ chỉ đường (Đồng bộ tự động Nút nổi, Chân trang & Google Schema)
                  </p>
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Link Zalo / Zalo OA</Label>
                      <Input
                        value={profile.zaloUrl}
                        onChange={(e) => updateField('zaloUrl', e.target.value)}
                        placeholder="https://zalo.me/0909123456"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Link Facebook Messenger</Label>
                      <Input
                        value={profile.messengerUrl}
                        onChange={(e) => updateField('messengerUrl', e.target.value)}
                        placeholder="https://m.me/..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Link Fanpage Facebook</Label>
                      <Input
                        value={profile.facebookPageUrl}
                        onChange={(e) => updateField('facebookPageUrl', e.target.value)}
                        placeholder="https://facebook.com/..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Link Kênh YouTube (Video test máy / Review)</Label>
                      <Input
                        value={profile.youtubeUrl}
                        onChange={(e) => updateField('youtubeUrl', e.target.value)}
                        placeholder="https://youtube.com/@..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Link Kênh TikTok</Label>
                      <Input
                        value={profile.tiktokUrl}
                        onChange={(e) => updateField('tiktokUrl', e.target.value)}
                        placeholder="https://tiktok.com/@..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Link Google Maps Chỉ đường</Label>
                      <Input
                        value={profile.googleMapsUrl}
                        onChange={(e) => updateField('googleMapsUrl', e.target.value)}
                        placeholder="https://maps.app.goo.gl/..."
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'locations' ? (
              <div className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Địa chỉ Trụ sở chính / Xuất hóa đơn (In trên Header Báo giá PDF & Chân trang)
                    </Label>
                    <Input
                      value={profile.headquartersAddress}
                      onChange={(e) => updateField('headquartersAddress', e.target.value)}
                      placeholder="VD: Số 18 Khu Công Nghiệp Tân Bình, TP. Hồ Chí Minh"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Địa chỉ Cửa hàng / Showroom trưng bày</Label>
                    <Input
                      value={profile.showroomAddress}
                      onChange={(e) => updateField('showroomAddress', e.target.value)}
                      placeholder="Để trống nếu trùng Trụ sở chính"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Địa chỉ Kho xuất hàng (Hiện trên Giỏ hàng khi khách chọn &ldquo;Nhận tại kho&rdquo;)
                    </Label>
                    <Input
                      value={profile.warehousePickupAddress}
                      onChange={(e) => updateField('warehousePickupAddress', e.target.value)}
                      placeholder="VD: Kho K2 Quốc lộ 1A, Quận 12, TP.HCM"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Địa chỉ Trạm Tiếp nhận Bảo hành & Sửa chữa (Hiện trên Cổng /warranty & AI)
                    </Label>
                    <Input
                      value={profile.warrantyCenterAddress}
                      onChange={(e) => updateField('warrantyCenterAddress', e.target.value)}
                      placeholder="VD: Trạm Kỹ thuật Số 18 KCN Tân Bình, TP.HCM"
                    />
                  </div>
                </div>

                <div className="space-y-3 border-t border-border/60 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Hệ thống Chi nhánh / Điểm giao dịch / Đại lý (Hiển thị trên trang /stores & /contact)
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Thêm bao nhiêu chi nhánh tùy ý để khách dễ tìm điểm mua hàng hoặc gửi bảo hành gần nhất.
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={addBranch}>
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Thêm chi nhánh
                    </Button>
                  </div>

                  {profile.branches.length === 0 ? (
                    <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                      Chưa có chi nhánh phụ. Nếu đơn vị có nhiều cơ sở Miền Bắc / Miền Trung / Miền Nam, bấm &ldquo;Thêm chi nhánh&rdquo;.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {profile.branches.map((b, idx) => (
                        <div
                          key={b.id || idx}
                          className="grid gap-2.5 rounded-lg border border-border bg-muted/20 p-3 md:grid-cols-[1.1fr_1.8fr_0.9fr_1fr_auto]"
                        >
                          <Input
                            value={b.name}
                            onChange={(e) => updateBranch(idx, { name: e.target.value })}
                            placeholder="Tên chi nhánh (VD: CN Hà Nội)"
                            className="h-8 text-xs"
                          />
                          <Input
                            value={b.address}
                            onChange={(e) => updateBranch(idx, { address: e.target.value })}
                            placeholder="Địa chỉ chi tiết"
                            className="h-8 text-xs"
                          />
                          <Input
                            value={b.phone}
                            onChange={(e) => updateBranch(idx, { phone: e.target.value })}
                            placeholder="SĐT chi nhánh"
                            className="h-8 text-xs"
                          />
                          <Input
                            value={b.mapUrl}
                            onChange={(e) => updateBranch(idx, { mapUrl: e.target.value })}
                            placeholder="Link Google Maps"
                            className="h-8 text-xs"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-destructive"
                            onClick={() => removeBranch(idx)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {activeTab === 'commercial' ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-3">
                  <div>
                    <p className="text-sm font-semibold">Cho phép khách yêu cầu xuất Hóa đơn đỏ GTGT (VAT) khi đặt hàng</p>
                    <p className="text-xs text-muted-foreground">
                      Khi bật, Giỏ hàng và trang Báo giá B2B sẽ hiện mục nhập Tên công ty, Mã số thuế, Địa chỉ ĐKKD & Email kế toán.
                    </p>
                  </div>
                  <Switch
                    checked={profile.vatInvoiceEnabled}
                    onCheckedChange={(checked) => updateField('vatInvoiceEnabled', checked)}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Mức thuế VAT mặc định trên Báo giá (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={20}
                      value={profile.defaultVatPercent}
                      onChange={(e) => updateField('defaultVatPercent', Number(e.target.value || 0))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Số ngày hiệu lực mặc định của Báo giá B2B</Label>
                    <Input
                      type="number"
                      min={1}
                      max={180}
                      value={profile.quotationValidDays}
                      onChange={(e) => updateField('quotationValidDays', Number(e.target.value || 15))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Ghi chú chính sách Hóa đơn VAT</Label>
                    <Input
                      value={profile.vatPolicyNote}
                      onChange={(e) => updateField('vatPolicyNote', e.target.value)}
                      placeholder="VD: Xuất hóa đơn VAT điện tử ngay khi bàn giao hàng"
                    />
                  </div>
                </div>

                <div className="space-y-3 rounded-lg border border-border p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Tài khoản Ngân hàng Công bố trên Bảng Báo giá PDF A4 & Trang Hướng dẫn Thanh toán
                      </p>
                    </div>
                    {paymentBankHint ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => {
                          setProfile((prev) => ({
                            ...prev,
                            bankName: paymentBankHint.bankName || prev.bankName,
                            bankAccountNo: paymentBankHint.bankAccountNo || prev.bankAccountNo,
                            bankAccountHolder: paymentBankHint.bankAccountHolder || prev.bankAccountHolder,
                          }))
                          onToast?.('Đã chép thông tin tài khoản từ mục Cài đặt Thanh toán SePay.')
                        }}
                      >
                        Lấy từ Cài đặt Thanh toán SePay
                      </Button>
                    ) : null}
                  </div>
                  <div className="grid gap-3 md:grid-cols-4">
                    <div className="space-y-1">
                      <Label className="text-xs">Tên Ngân hàng</Label>
                      <Input
                        value={profile.bankName}
                        onChange={(e) => updateField('bankName', e.target.value)}
                        placeholder="VD: Vietcombank / ACB / MB"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Số tài khoản</Label>
                      <Input
                        value={profile.bankAccountNo}
                        onChange={(e) => updateField('bankAccountNo', e.target.value)}
                        placeholder="VD: 0071001234567"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Chủ tài khoản</Label>
                      <Input
                        value={profile.bankAccountHolder}
                        onChange={(e) => updateField('bankAccountHolder', e.target.value)}
                        placeholder="VD: CONG TY TNHH CO KHI DAI PHAT"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Chi nhánh (Tùy chọn)</Label>
                      <Input
                        value={profile.bankBranch}
                        onChange={(e) => updateField('bankBranch', e.target.value)}
                        placeholder="VD: CN TP.HCM"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Điều khoản thương mại mặc định in dưới chân Bảng Báo giá PDF A4 (Mỗi dòng 1 điều khoản)
                  </Label>
                  <Textarea
                    rows={4}
                    value={profile.quotationTermsText}
                    onChange={(e) => updateField('quotationTermsText', e.target.value)}
                    placeholder={
                      'Hàng mới 100%, chính hãng, kèm chứng nhận CO/CQ (nếu có).\nBảo hành điện tử chính hãng theo số Serial dán trên máy.\nGiao hàng tận nơi hoặc gửi chành xe toàn quốc.'
                    }
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Tiêu đề tùy chỉnh trên trang Yêu cầu Báo giá (/rfq)</Label>
                    <Input
                      value={profile.rfqBannerTitle}
                      onChange={(e) => updateField('rfqBannerTitle', e.target.value)}
                      placeholder="Để trống để dùng tiêu đề chuẩn hệ thống"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Lời dẫn tùy chỉnh trên trang Yêu cầu Báo giá (/rfq)</Label>
                    <Input
                      value={profile.rfqBannerSubtitle}
                      onChange={(e) => updateField('rfqBannerSubtitle', e.target.value)}
                      placeholder="VD: Phòng Kinh doanh phản hồi bảng báo giá PDF đóng dấu trong 15 phút"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'warranty_ship' ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-3">
                  <div>
                    <p className="text-sm font-semibold">
                      Bật lựa chọn Vận chuyển hàng nặng / Gửi chành xe / Xe cẩu / Nhận tại kho ở Giỏ hàng
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Rất hữu ích cho shop Cơ khí, Máy công nghiệp, Vật liệu xây dựng, Nội thất hoặc Bán sỉ số lượng lớn.
                    </p>
                  </div>
                  <Switch
                    checked={profile.heavyFreightEnabled}
                    onCheckedChange={(checked) => updateField('heavyFreightEnabled', checked)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Tóm tắt Chính sách Giao hàng & Bốc xếp của đơn vị (Hiện trên Giỏ hàng, Trang /shipping & AI)
                  </Label>
                  <Textarea
                    rows={2}
                    value={profile.shippingPolicySummary}
                    onChange={(e) => updateField('shippingPolicySummary', e.target.value)}
                    placeholder="VD: Miễn phí giao nội thành đơn từ 5 triệu; hỗ trợ gửi ra chành xe các tỉnh & lắp đặt hướng dẫn vận hành tận xưởng."
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Tên Trung tâm / Trạm Bảo hành (Hiện trên Cổng /warranty)</Label>
                    <Input
                      value={profile.warrantyCenterName}
                      onChange={(e) => updateField('warrantyCenterName', e.target.value)}
                      placeholder="VD: Trung tâm Bảo hành & Kỹ thuật Đại Phát"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Thời hạn bảo hành mặc định khi cấp Serial mới (Tháng)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={120}
                      value={profile.warrantyDefaultMonths}
                      onChange={(e) => updateField('warrantyDefaultMonths', Number(e.target.value || 12))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Dòng chữ dưới đáy Tem QR dán thân máy</Label>
                    <Input
                      value={profile.qrStickerFooterText}
                      onChange={(e) => updateField('qrStickerFooterText', e.target.value)}
                      placeholder="VD: Quét QR kích hoạt & tra cứu BH chính hãng"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Các điều kiện & Quyền lợi Bảo hành riêng của đơn vị (Mỗi dòng 1 ý — hiện trực tiếp trên Cổng /warranty & /returns)
                  </Label>
                  <Textarea
                    rows={4}
                    value={warrantyBulletsText}
                    onChange={(e) => setWarrantyBulletsText(e.target.value)}
                    placeholder={
                      'Bảo hành chính hãng miễn phí lỗi kỹ thuật từ nhà sản xuất theo hạn Serial.\nHỗ trợ kỹ sư video call chẩn đoán sự cố trong 30 phút.\nCó sẵn linh kiện, bo mạch và phụ tùng thay thế sau thời hạn bảo hành.'
                    }
                  />
                </div>
              </div>
            ) : null}

            {activeTab === 'trust_tokens' ? (
              <div className="space-y-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        4 Ô Cam kết Uy tín / USP hiển thị trên Trang chủ & Trang Sản phẩm
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Tự động cập nhật vào dải 4 ô cam kết trên giao diện của bạn mà không cần mở trình sửa HTML.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => {
                        const preset =
                          suggestedBusinessPresetForIndustry(industryKey, locale, profile.displayName)
                            .trustBadges ?? []
                        updateField('trustBadges', preset)
                      }}
                    >
                      Khôi phục 4 cam kết mẫu theo ngành
                    </Button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {badgeRows.map((badge, idx) => (
                      <div key={idx} className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                        <p className="text-xs font-bold text-foreground">Ô cam kết #{idx + 1}</p>
                        <Input
                          value={badge.title}
                          onChange={(e) => updateTrustBadge(idx, { title: e.target.value })}
                          placeholder="Tiêu đề ngắn (VD: Chứng từ CO/CQ & VAT)"
                          className="h-8 text-xs font-semibold"
                        />
                        <Input
                          value={badge.subtitle}
                          onChange={(e) => updateTrustBadge(idx, { subtitle: e.target.value })}
                          placeholder="Mô tả phụ (VD: Xuất hóa đơn GTGT đầy đủ cho công ty)"
                          className="h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-3">
                  <div>
                    <p className="text-sm font-semibold">Tự động nạp Hồ sơ Doanh nghiệp vào bộ nhớ Kỹ sư / Tư vấn viên AI Chat</p>
                    <p className="text-xs text-muted-foreground">
                      Khi khách hỏi địa chỉ, chi nhánh, MST, xuất hóa đơn VAT, số hotline kỹ thuật hay gửi máy bảo hành ở đâu, AI trả lời chính xác 100% theo dữ liệu bạn nhập ở trên.
                    </p>
                  </div>
                  <Switch
                    checked={profile.syncToAiContext}
                    onCheckedChange={(checked) => updateField('syncToAiContext', checked)}
                  />
                </div>

                <div className="space-y-2.5 rounded-lg border border-dashed border-border p-3.5">
                  <p className="text-xs font-semibold">
                    Biến thông minh dùng trong Trang tĩnh CMS (/about, /privacy, /terms, /shipping...)
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Bấm để sao chép biến rồi dán vào bài viết Trang tĩnh. Sau này bạn đổi SĐT hay Địa chỉ tại Hồ sơ này, toàn bộ bài viết tự động cập nhật theo!
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {BUSINESS_PROFILE_TEMPLATE_TOKENS.map((item) => (
                      <button
                        key={item.token}
                        type="button"
                        onClick={() => copyToken(item.token)}
                        title={item.label}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-mono hover:bg-muted"
                      >
                        <Copy className="h-3 w-3 text-muted-foreground" />
                        <span>{item.token}</span>
                        <span className="font-sans text-muted-foreground">({item.label})</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-4">
              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-1.5 h-4 w-4" />
                )}
                Lưu & Áp dụng Cá nhân hóa Toàn bộ Website
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
