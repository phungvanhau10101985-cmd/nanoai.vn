'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import type { ComponentType, ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import { useRegisterStepUpShop, useStepUpOtp } from '@/components/auth/step-up-otp-provider'
import { isStepUpRequiredError } from '@/lib/auth/step-up-otp-shared'
import type { MessagingPartnerDashboardRow } from '@/lib/db/messaging-partners-pg'
import type { PartnerMemberRow } from '@/lib/db/messaging-partner-members-pg'
import { getDictionary, type Dictionary } from '@/lib/i18n/dictionaries'
import type { PartnerStaffPermKey, PartnerStaffPermissionMap } from '@/lib/messaging/partner-staff-permissions'
import {
  partnerStaffHasAnyPerm,
  WEBSITE_CHILD_PERMS,
} from '@/lib/messaging/partner-staff-permissions'
import type { Database as AppDatabase } from '@/types/database.types'
import {
  cancelMessagingWorkspaceDeletionSchedule,
  confirmMessagingWorkspaceDeletionWithOtp,
  createMessagingWorkspaceProfile,
  getMessagingWorkspaceGoogleSheetsSettings,
  getMessagingWorkspaceLoyaltySettings,
  getMessagingWorkspacePaymentSettings,
  getPartnerChannelStatus,
  listMyMessagingPartners,
  inviteMessagingPartnerStaffByEmail,
  listMessagingPartnerStaffForOwner,
  removeMessagingPartnerStaffMember,
  requestMessagingWorkspaceDeletionOtp,
  saveMessagingWorkspaceGoogleSheetsSettings,
  saveMessagingWorkspaceLoyaltySettings,
  saveMessagingWorkspacePaymentSettings,
  savePartnerFacebookChannel,
  savePartnerZaloChannel,
  unlinkPartnerFacebookPage,
  updateMessagingPartnerStaffMemberPermissions,
  updateMessagingWorkspaceProfile,
  getPartnerMessagingFacebookMeta,
  savePartnerMessagingFacebookMeta,
  savePartnerMessagingGa4,
  savePartnerMessagingGoogleAds,
  savePartnerMessagingGoogleCustomerReviews,
  savePartnerMessagingTiktokPixel,
  savePartnerMessagingGtmContainer,
  savePartnerMessagingDefaultCurrency,
  getPartnerMessagingShopTrackingExtras,
  savePartnerMessagingShopTrackingExtras,
} from '@/app/dashboard/messaging/actions'
import { PARTNER_SHOP_CURRENCIES } from '@/lib/partner-website/shop/partner-shop-currency'
import {
  normalizeFacebookDomainVerification,
  normalizeGoogleMerchantCenterVerify,
  normalizeGoogleSearchConsoleVerify,
} from '@/lib/partner-website/shop/normalize-ads-conversion-label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PartnerAiSettingsPanel } from '@/app/dashboard/messaging/partner-ai-settings-panel'
import { PartnerShopShippingOpsPanel } from '@/app/dashboard/messaging/partner-shop-shipping-ops-panel'
import { PartnerShopGoLivePanel } from '@/app/dashboard/messaging/partner-shop-go-live-panel'
import { PartnerShopIsolationPanel } from '@/app/dashboard/messaging/partner-shop-isolation-panel'
import { PartnerShopProvinceFeesPanel } from '@/app/dashboard/messaging/partner-shop-province-fees-panel'
import { PartnerCustomDomainSettingsCard } from '@/app/dashboard/messaging/partner-custom-domain-settings-card'
import { PartnerShopSitemapCard } from '@/components/messaging/partner-shop-sitemap-card'
import { PartnerApiIntegrationWorkspace } from '@/components/integration/partner-api-integration-workspace'
import { PartnerSiteLoginGuide } from '@/components/integration/partner-site-login-guide'
import { API_KEYS_HUB_COPY } from '@/lib/integration/api-keys-hub-copy'
import {
  buildPartnerWebsiteAdminNavItems,
  isPartnerWebsiteAdminSectionId,
  requestPartnerWebsiteShowPreview,
  stripPartnerWebsiteVisualEditActiveParam,
  type PartnerWebsiteAdminSectionId,
} from '@/lib/partner-website/partner-website-admin-nav'
import { getPartnerWebsiteCopy } from '@/lib/i18n/partner-website-copy'
import { partnerShippingOpsCopy } from '@/lib/i18n/partner-shipping-ops-copy'
import { PartnerWebsiteLogosPanel } from '@/components/partner-website/partner-website-logos-panel'
import type { PartnerWebsiteRow } from '@/lib/partner-website/partner-website-types'
import { isMarketingEligibleIndustry } from '@/lib/messaging/partner-marketing-segment'
import { MessagingDashboardNavLinks } from '@/app/dashboard/messaging/messaging-dashboard-nav-links'
import {
  Bell,
  Bot,
  Building2,
  ClipboardList,
  Filter,
  Image,
  ShieldCheck,
  Wand2,
  FileSearch,
  CreditCard,
  ExternalLink,
  Globe,
  Handshake,
  Database,
  ListChecks,
  Loader2,
  Mail,
  Megaphone,
  Menu,
  Package,
  Palette,
  Plug,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Table,
  TrendingUp,
  Trophy,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { WebLocale } from '@/lib/i18n/config'
import { settingsDataRoleCopy } from '@/lib/messaging/settings-data-role'
import { SettingsDataRoleBox, SettingsDataRoleLegend } from '@/components/messaging/settings-data-role'

const INDUSTRY_OPTIONS = [
  { value: 'fashion', label: 'Mua sắm trực tuyến' },
  { value: 'machinery', label: 'Cơ khí – Máy móc – Vật tư công nghiệp' },
  { value: 'hotel', label: 'Khach san' },
  { value: 'food', label: 'Quan an' },
  { value: 'it', label: 'Công nghệ thông tin' },
  { value: 'other', label: 'Nganh khac' },
] as const

function industrySelectValue(key: string): (typeof INDUSTRY_OPTIONS)[number]['value'] {
  if (key === 'machinery' || key === 'hotel' || key === 'food' || key === 'other' || key === 'it') return key
  return 'fashion'
}

type ChannelSnap = {
  facebookPageId: string | null
  facebookPages: string[]
  facebookHasToken: boolean
  facebookHasVerify: boolean
  zaloConfigured: boolean
}

type LoyaltyTierDraft = {
  id?: string | null
  tierCode: string
  tierName: string
  minSpend6Months: string
  discountPercent: string
  sortOrder: number
  isActive: boolean
}

type MessagingPartnerDbRow = AppDatabase['public']['Tables']['messaging_partners']['Row']

function withOwnerDashboardAccess(row: MessagingPartnerDbRow): MessagingPartnerDashboardRow {
  return { ...row, dashboard_access: 'owner', staff_permissions: null }
}

function partnerAllowsPerm(p: MessagingPartnerDashboardRow | null | undefined, k: PartnerStaffPermKey): boolean {
  if (!p) return false
  if (p.dashboard_access === 'owner') return true
  return Boolean(p.staff_permissions?.[k])
}

function partnerCanAiSettingsPanel(p: MessagingPartnerDashboardRow | null | undefined): boolean {
  if (!p) return false
  if (p.dashboard_access === 'owner') return true
  return Boolean(p.staff_permissions?.ai_settings)
}

function partnerCanAiUsagePanel(p: MessagingPartnerDashboardRow | null | undefined): boolean {
  if (!p) return false
  if (p.dashboard_access === 'owner') return true
  return Boolean(p.staff_permissions?.usage_reports)
}

function partnerCanOrdersHub(p: MessagingPartnerDashboardRow | null | undefined): boolean {
  if (!p) return false
  if (p.industry_key === 'hotel') return false
  if (p.dashboard_access === 'owner') return true
  return Boolean(p.staff_permissions?.orders)
}

function partnerCanMarketingHub(p: MessagingPartnerDashboardRow | null | undefined): boolean {
  if (!p) return false
  if (!isMarketingEligibleIndustry(p.industry_key)) return false
  if (p.dashboard_access === 'owner') return true
  return Boolean(p.staff_permissions?.marketing_campaigns)
}

function partnerCanAffiliateHub(p: MessagingPartnerDashboardRow | null | undefined): boolean {
  if (!p) return false
  if (p.dashboard_access === 'owner') return true
  return Boolean(p.staff_permissions?.marketing_campaigns)
}

function partnerCanEmailHub(p: MessagingPartnerDashboardRow | null | undefined): boolean {
  if (!p) return false
  if (p.dashboard_access === 'owner') return true
  return Boolean(p.staff_permissions?.email_management)
}

function partnerCanAnyWebsite(p: MessagingPartnerDashboardRow | null | undefined): boolean {
  if (!p) return false
  if (p.dashboard_access === 'owner') return true
  if (!p.staff_permissions) return false
  return partnerStaffHasAnyPerm(p.staff_permissions, WEBSITE_CHILD_PERMS)
}

function websiteSectionPerm(sectionId: string): PartnerStaffPermKey | null {
  switch (sectionId) {
    case 'partner-website-editor':
    case 'partner-website-business-profile':
      return 'website_editor'
    case 'partner-website-quotations':
    case 'partner-website-warranty':
      return 'orders'
    case 'partner-website-categories':
      return 'website_categories'
    case 'partner-website-reviews-qa':
      return 'website_reviews'
    case 'partner-website-customers':
      return 'website_customers'
    case 'partner-website-static-pages':
      return 'website_static_pages'
    case 'partner-website-promotions':
      return 'website_promotions'
    case 'partner-website-holiday-theme':
      return 'website_promotions'
    case 'partner-website-landings':
      return 'website_landings'
    case 'partner-website-floating-cta':
      return 'website_floating_cta'
    case 'partner-website-leads':
      return 'website_leads'
    case 'partner-website-search-aliases':
      return 'inventory_search_aliases'
    default:
      return null
  }
}

const SETTINGS_SIDEBAR_SURFACE = 'bg-zinc-700 text-white dark:bg-zinc-800'

function settingsSidebarNavItemClass(active: boolean): string {
  return cn(
    'flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-white transition-colors lg:px-2.5 lg:py-1.5',
    active ? 'bg-white/20 font-medium' : 'text-white/90 hover:bg-white/10 hover:text-white'
  )
}

function scrollMessagingSettingsToPageTop() {
  if (typeof window === 'undefined') return
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
}
type T = Dictionary['partnerMessaging']
type TAi = Dictionary['partnerMessagingAi']

function SettingsBlock({
  id,
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  id?: string
  icon: ComponentType<{ className?: string }>
  title: string
  description?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section
      id={id}
      className={cn('scroll-mt-4 space-y-2', className)}
      aria-labelledby={id ? `${id}-title` : undefined}
    >
      <div className="flex items-start gap-2.5">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300"
          aria-hidden
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={id ? `${id}-title` : undefined} className="text-sm font-semibold leading-snug tracking-tight sm:text-base">
            {title}
          </h2>
          {description ? <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

const MESSAGING_SETTINGS_SECTION_IDS = [
  'go-live',
  'isolation',
  'workspace',
  'brand',
  'inventory',
  'inventory-studio',
  'inventory-listing-import',
  'inventory-source-stock',
  'inventory-open-sync',
  'inventory-image-loc',
  'listing-facet-cache',
  'search-cache',
  'channels',
  'domains',
  'analytics-catalog-feeds',
  'analytics-ads',
  'payment',
  'shipping',
  'sheets',
  'loyalty',
  'api',
  'ai',
  'ai-usage',
] as const

type MessagingSettingsSectionId = (typeof MESSAGING_SETTINGS_SECTION_IDS)[number]
const OPERATIONS_SECTION_IDS = ['hub-notifications', 'hub-marketing', 'hub-affiliate', 'hub-orders', 'hub-profit', 'hub-ship-queue', 'hub-ems', 'hub-email'] as const
type OperationsSectionId = (typeof OPERATIONS_SECTION_IDS)[number]
type SettingsPageSectionId = MessagingSettingsSectionId | PartnerWebsiteAdminSectionId | OperationsSectionId

function isOperationsSectionId(value: string | null | undefined): value is OperationsSectionId {
  return Boolean(value && (OPERATIONS_SECTION_IDS as readonly string[]).includes(value))
}

function isKnownSettingsPageSectionId(value: string | null | undefined): value is SettingsPageSectionId {
  if (!value) return false
  return (
    (MESSAGING_SETTINGS_SECTION_IDS as readonly string[]).includes(value) ||
    isPartnerWebsiteAdminSectionId(value) ||
    isOperationsSectionId(value)
  )
}

function liveSettingsSearchParams(): URLSearchParams {
  if (typeof window === 'undefined') return new URLSearchParams()
  return new URLSearchParams(window.location.search)
}

function normalizeSettingsSectionParam(value: string | null): SettingsPageSectionId | null {
  if (
    value === 'analytics' ||
    value === 'analytics-meta' ||
    value === 'analytics-google-merchant' ||
    value === 'analytics-tiktok-catalog'
  ) {
    return 'analytics-catalog-feeds'
  }
  if (value === 'notifications') return 'hub-notifications'
  if (value === 'marketing') return 'hub-marketing'
  if (value === 'affiliate') return 'hub-affiliate'
  if (value === 'orders') return 'hub-orders'
  if (value === 'email') return 'hub-email'
  if (value != null && (MESSAGING_SETTINGS_SECTION_IDS as readonly string[]).includes(value)) {
    return value as MessagingSettingsSectionId
  }
  if (value === 'partner-website-capabilities') {
    return 'partner-website-editor'
  }
  if (value === 'partner-website-logos') return 'brand'
  if (value === 'promotions') return 'partner-website-promotions'
  if (isPartnerWebsiteAdminSectionId(value)) return value
  if (isOperationsSectionId(value)) return value
  return null
}

const sectionLoading = (
  <div className="flex min-h-[8rem] items-center justify-center rounded-xl border border-border/70 bg-card/80">
    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden />
  </div>
)

const PartnerWebsiteDashboardClient = dynamic(
  () =>
    import('@/app/dashboard/messaging/website/partner-website-dashboard-client').then(
      (mod) => mod.PartnerWebsiteDashboardClient
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerNotificationsClient = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-notifications-client').then(
      (mod) => mod.PartnerNotificationsClient
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerAffiliateAdminPanel = dynamic(
  () =>
    import('@/components/partner-website/partner-affiliate-admin-panel').then(
      (mod) => mod.PartnerAffiliateAdminPanel
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerMarketingCampaignsClient = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-marketing-campaigns-client').then(
      (mod) => mod.PartnerMarketingCampaignsClient
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerEmailManagementClient = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-email-management-client').then(
      (mod) => mod.PartnerEmailManagementClient
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerOrderProfitPanel = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-order-profit-panel').then(
      (mod) => mod.PartnerOrderProfitPanel
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerShipQueuePanel = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-ship-queue-panel').then(
      (mod) => mod.PartnerShipQueuePanel
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerMessagingOrdersClient = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-messaging-orders-client').then(
      (mod) => mod.PartnerMessagingOrdersClient
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerListingImportCard = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-listing-import-card').then(
      (mod) => mod.PartnerListingImportCard
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerSourceStockCheckCard = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-source-stock-check-card').then(
      (mod) => mod.PartnerSourceStockCheckCard
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerImageLocalizationCard = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-image-localization-card').then(
      (mod) => mod.PartnerImageLocalizationCard
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerCounterfeitReport = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-counterfeit-report').then(
      (mod) => mod.PartnerCounterfeitReport
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerInventoryExternalSyncCard = dynamic(
  () =>
    import('@/app/dashboard/messaging/partner-inventory-external-sync-card').then(
      (mod) => mod.PartnerInventoryExternalSyncCard
    ),
  { ssr: false, loading: () => sectionLoading }
)

const ProductStudioManualDialog = dynamic(
  () =>
    import('@/components/partner-website/product-studio/product-studio-manual-dialog').then(
      (mod) => mod.ProductStudioManualDialog
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerWebsiteSearchAliasesPanel = dynamic(
  () =>
    import('@/components/partner-website/partner-website-search-aliases-panel').then(
      (mod) => mod.PartnerWebsiteSearchAliasesPanel
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerListingFacetCachePanel = dynamic(
  () =>
    import('@/components/partner-website/partner-listing-facet-cache-panel').then(
      (mod) => mod.PartnerListingFacetCachePanel
    ),
  { ssr: false, loading: () => sectionLoading }
)

const PartnerSearchCachePanel = dynamic(
  () =>
    import('@/components/partner-website/partner-search-cache-panel').then(
      (mod) => mod.PartnerSearchCachePanel
    ),
  { ssr: false, loading: () => sectionLoading }
)

const LOYALTY_COPY: Record<WebLocale, {
  title: string
  hint: string
  enabled: string
  spendDays: string
  cap: string
  code: string
  name: string
  minimumSpend: string
  discount: string
  active: string
  addTier: string
  loading: string
  save: string
}> = {
  vi: { title: 'Cấu hình khách hàng thân thiết theo shop', hint: 'Mặc định L1–L5 theo chi tiêu 6 tháng. Giảm giá được lưu trên đơn hàng.', enabled: 'Bật hạng thành viên cho shop này', spendDays: 'Số ngày tính chi tiêu', cap: 'Trần tổng giảm giá (%)', code: 'Mã', name: 'Tên', minimumSpend: 'Chi tiêu tối thiểu', discount: 'Giảm (%)', active: 'Bật', addTier: 'Thêm hạng', loading: 'Đang tải...', save: 'Lưu hạng thành viên' },
  en: { title: 'Shop loyalty settings', hint: 'Default L1–L5 tiers use six-month spend. Discounts are saved on each order.', enabled: 'Enable membership tiers for this shop', spendDays: 'Spend window (days)', cap: 'Total discount cap (%)', code: 'Code', name: 'Name', minimumSpend: 'Minimum spend', discount: 'Discount (%)', active: 'Active', addTier: 'Add tier', loading: 'Loading...', save: 'Save membership tiers' },
  zh: { title: '店铺会员设置', hint: '默认 L1–L5 按六个月消费计算，折扣会保存到订单中。', enabled: '启用此店铺的会员等级', spendDays: '消费统计天数', cap: '总折扣上限（%）', code: '代码', name: '名称', minimumSpend: '最低消费', discount: '折扣（%）', active: '启用', addTier: '添加等级', loading: '加载中...', save: '保存会员等级' },
  ja: { title: 'ショップのロイヤルティ設定', hint: '既定の L1～L5 は6か月の購入額で計算し、割引は注文に保存されます。', enabled: 'このショップで会員ランクを有効にする', spendDays: '購入額の集計日数', cap: '合計割引上限（%）', code: 'コード', name: '名称', minimumSpend: '最低購入額', discount: '割引（%）', active: '有効', addTier: 'ランクを追加', loading: '読み込み中...', save: '会員ランクを保存' },
  ko: { title: '샵 로열티 설정', hint: '기본 L1–L5 등급은 최근 6개월 구매액을 사용하며 할인은 주문에 저장됩니다.', enabled: '이 샵의 회원 등급 사용', spendDays: '구매액 집계 일수', cap: '총 할인 한도(%)', code: '코드', name: '이름', minimumSpend: '최소 구매액', discount: '할인(%)', active: '사용', addTier: '등급 추가', loading: '불러오는 중...', save: '회원 등급 저장' },
}

export function PartnerMessagingSettingsClient({
  initialPartners,
  locale,
  t,
  tAi,
  partnerAiLlmModel,
  appOrigin,
}: {
  initialPartners: MessagingPartnerDashboardRow[]
  locale: WebLocale
  t: T
  tAi: TAi
  partnerAiLlmModel: string
  /** Request origin from the server page — used for absolute URLs so SSR matches hydration. */
  appOrigin: string
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryPartnerId = searchParams.get('partner')
  const { toast } = useToast()
  const { runWithStepUp } = useStepUpOtp()
  const roleCopy = settingsDataRoleCopy(t)
  const [partners, setPartners] = useState<MessagingPartnerDashboardRow[]>(initialPartners)
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(() => {
    if (queryPartnerId && initialPartners.some((p) => p.id === queryPartnerId)) return queryPartnerId
    return initialPartners[0]?.id ?? null
  })
  useRegisterStepUpShop(selectedPartnerId)
  const [workspaceName, setWorkspaceName] = useState('')
  const [workspaceBrandName, setWorkspaceBrandName] = useState('')
  const [workspaceIndustry, setWorkspaceIndustry] = useState<'fashion' | 'hotel' | 'food' | 'machinery' | 'it' | 'other'>('fashion')
  const [workspaceLogoUrl, setWorkspaceLogoUrl] = useState('')
  const [fbPageId, setFbPageId] = useState('')
  const [fbToken, setFbToken] = useState('')
  const [fbVerify, setFbVerify] = useState('')
  const [zaloSec, setZaloSec] = useState('')
  const [zaloTok, setZaloTok] = useState('')
  const [fbPendingPages, setFbPendingPages] = useState<Array<{ id: string; name: string; pictureUrl?: string | null }>>([])
  const [fbSelectedPageIds, setFbSelectedPageIds] = useState<string[]>([])
  const [fbPageQuery, setFbPageQuery] = useState('')
  const [fbPagePickerOpen, setFbPagePickerOpen] = useState(false)
  const [fbPagePicking, setFbPagePicking] = useState(false)
  const [pending, startTransition] = useTransition()
  const [logoUploading, setLogoUploading] = useState(false)
  const [channelSnap, setChannelSnap] = useState<ChannelSnap | null>(null)
  const [showAddWorkspace, setShowAddWorkspace] = useState(false)
  const [paymentBankName, setPaymentBankName] = useState('')
  const [paymentAccountNumber, setPaymentAccountNumber] = useState('')
  const [paymentAccountHolder, setPaymentAccountHolder] = useState('')
  const [paymentNotifyEmail, setPaymentNotifyEmail] = useState('')
  const [paymentDepositMode, setPaymentDepositMode] = useState<'none' | 'percent' | 'fixed_amount'>('percent')
  const [paymentDepositPercent, setPaymentDepositPercent] = useState('30')
  const [paymentDepositAmount, setPaymentDepositAmount] = useState('0')
  const [paymentHighUnitPriceThreshold, setPaymentHighUnitPriceThreshold] = useState('3000000')
  const [paymentHighUnitPriceMinPercent, setPaymentHighUnitPriceMinPercent] = useState('30')
  const [paymentMinDepositAmount, setPaymentMinDepositAmount] = useState('100000')
  const [paymentRequireProof, setPaymentRequireProof] = useState(true)
  const [paymentSePayEnabled, setPaymentSePayEnabled] = useState(false)
  const [paymentSePayBankCode, setPaymentSePayBankCode] = useState('')
  const [paymentSePayAccountNumber, setPaymentSePayAccountNumber] = useState('')
  const [paymentSePayQrTemplate, setPaymentSePayQrTemplate] = useState<'compact' | 'qronly'>('compact')
  const [paymentSePayWebhookToken, setPaymentSePayWebhookToken] = useState('')
  const [paymentSePaySecretKey, setPaymentSePaySecretKey] = useState('')
  const [paymentSePaySecretConfigured, setPaymentSePaySecretConfigured] = useState(false)
  const [paymentSePaySecretLast4, setPaymentSePaySecretLast4] = useState('')
  const [paymentSePayWebhookUrl, setPaymentSePayWebhookUrl] = useState('')
  // W1.7 — phí ship + ví điện tử (QR thủ công, giống cơ chế nhập tay của ngân hàng ở trên).
  const [paymentShippingFeeAmount, setPaymentShippingFeeAmount] = useState('0')
  const [paymentShippingFreeThreshold, setPaymentShippingFreeThreshold] = useState('')
  const [paymentEwalletEnabled, setPaymentEwalletEnabled] = useState(false)
  const [paymentEwalletProviderLabel, setPaymentEwalletProviderLabel] = useState('')
  const [paymentEwalletAccountName, setPaymentEwalletAccountName] = useState('')
  const [paymentEwalletAccountNumber, setPaymentEwalletAccountNumber] = useState('')
  const [paymentEwalletQrUrl, setPaymentEwalletQrUrl] = useState('')
  const [metaPixelId, setMetaPixelId] = useState('')
  const [metaCapiToken, setMetaCapiToken] = useState('')
  const [metaCapiConfigured, setMetaCapiConfigured] = useState(false)
  const [shopGa4MeasurementId, setShopGa4MeasurementId] = useState('')
  const [googleAdsId, setGoogleAdsId] = useState('')
  const [gcrMerchantId, setGcrMerchantId] = useState('')
  const [tiktokPixelId, setTiktokPixelId] = useState('')
  const [gtmContainerId, setGtmContainerId] = useState('')
  const [adsConversionPdp, setAdsConversionPdp] = useState('')
  const [adsConversionAddToCart, setAdsConversionAddToCart] = useState('')
  const [adsConversionBeginCheckout, setAdsConversionBeginCheckout] = useState('')
  const [adsConversionDepositPage, setAdsConversionDepositPage] = useState('')
  const [adsConversionPurchase, setAdsConversionPurchase] = useState('')
  const [searchConsoleVerify, setSearchConsoleVerify] = useState('')
  const [merchantCenterVerify, setMerchantCenterVerify] = useState('')
  const [facebookDomainVerify, setFacebookDomainVerify] = useState('')
  const [customEmbedHeadHtml, setCustomEmbedHeadHtml] = useState('')
  const [customEmbedBodyOpenHtml, setCustomEmbedBodyOpenHtml] = useState('')
  const [customEmbedBodyCloseHtml, setCustomEmbedBodyCloseHtml] = useState('')
  const [facebookChatPageId, setFacebookChatPageId] = useState('')
  const [zaloOaId, setZaloOaId] = useState('')
  const [zaloPersonalUrl, setZaloPersonalUrl] = useState('')
  const [zaloOpen, setZaloOpen] = useState<'personal' | 'oa'>('personal')
  const [zaloFloatEnabled, setZaloFloatEnabled] = useState(true)
  const [zaloCustomHtml, setZaloCustomHtml] = useState('')
  const [tiktokEventsApiToken, setTiktokEventsApiToken] = useState('')
  const [tiktokEventsApiConfigured, setTiktokEventsApiConfigured] = useState(false)
  const [defaultCurrency, setDefaultCurrency] = useState('VND')
  const [paymentShippingCarrierLabel, setPaymentShippingCarrierLabel] = useState('')
  const [gsEnabled, setGsEnabled] = useState(false)
  const [gsSpreadsheetId, setGsSpreadsheetId] = useState('')
  const [gsSheetName, setGsSheetName] = useState('Don hang')
  const [gsHasServiceAccount, setGsHasServiceAccount] = useState(false)
  const [gsServerFallback, setGsServerFallback] = useState(false)
  const [gsSyncCredentialsReady, setGsSyncCredentialsReady] = useState(false)
  const [gsServiceAccountJsonDraft, setGsServiceAccountJsonDraft] = useState('')
  const [paymentAutoSaveStatus, setPaymentAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const paymentHydratingRef = useRef(false)
  const paymentLastSavedSnapshotRef = useRef('')
  const paymentAutoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(true)
  const [loyaltySpendWindowDays, setLoyaltySpendWindowDays] = useState('180')
  const [loyaltyMaxTotalDiscountPercent, setLoyaltyMaxTotalDiscountPercent] = useState('30')
  const [loyaltyTiers, setLoyaltyTiers] = useState<LoyaltyTierDraft[]>([])
  const [loyaltyLoading, setLoyaltyLoading] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteOtpStep, setDeleteOtpStep] = useState<'send' | 'confirm'>('send')
  const [deleteOtpInput, setDeleteOtpInput] = useState('')
  const [staffInviteEmail, setStaffInviteEmail] = useState('')
  const [staffRows, setStaffRows] = useState<PartnerMemberRow[]>([])
  const [staffDraftPerm, setStaffDraftPerm] = useState<Record<string, PartnerStaffPermissionMap>>({})
  const [websitePublicUrl, setWebsitePublicUrl] = useState<string | null>(null)
  const [websiteHasProject, setWebsiteHasProject] = useState(false)
  const [websiteSiteSlug, setWebsiteSiteSlug] = useState<string | null>(null)
  const [websitePublished, setWebsitePublished] = useState(false)
  const [websiteLoading, setWebsiteLoading] = useState(false)
  const [brandWebsite, setBrandWebsite] = useState<PartnerWebsiteRow | null>(null)

  const selectedPartner = useMemo(
    () => partners.find((p) => p.id === selectedPartnerId) ?? null,
    [partners, selectedPartnerId]
  )
  const apiHubPartners = useMemo(
    () =>
      partners.map((p) => ({
        id: p.id,
        display_name: p.display_name,
        slug: p.slug,
        logo_url: p.logo_url ?? null,
        embed_key: p.embed_key ?? '',
      })),
    [partners]
  )
  const isOwnerSelected = selectedPartner?.dashboard_access === 'owner'
  const canShippingOps = Boolean(selectedPartnerId && partnerAllowsPerm(selectedPartner, 'orders_shipping'))
  const sectionParam = searchParams.get('section')
  const normalizedSectionParam = normalizeSettingsSectionParam(sectionParam)
  const [activeSection, setActiveSection] = useState<SettingsPageSectionId>(() =>
    normalizedSectionParam ?? 'workspace'
  )
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  useEffect(() => {
    if (!mobileNavOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }
    const onResize = () => {
      if (window.matchMedia('(min-width: 1024px)').matches) setMobileNavOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onResize)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onResize)
    }
  }, [mobileNavOpen])

  const tWeb = useMemo(() => getPartnerWebsiteCopy(locale), [locale])
  const dict = useMemo(() => getDictionary(locale), [locale])
  const loyaltyT = LOYALTY_COPY[locale] ?? LOYALTY_COPY.en

  const settingsNavItems = useMemo(() => {
    const items: Array<{
      id: MessagingSettingsSectionId
      group: 'shop' | 'sales' | 'connect' | 'customers' | 'ai'
      label: string
      icon: ComponentType<{ className?: string }>
      visible: boolean
    }> = [
      {
        id: 'go-live' as const,
        group: 'shop',
        label: t.settingsNavGoLive,
        icon: ListChecks,
        visible: Boolean(selectedPartnerId),
      },
      {
        id: 'isolation' as const,
        group: 'shop',
        label: t.settingsNavIsolation,
        icon: ShieldCheck,
        visible: Boolean(selectedPartnerId),
      },
      { id: 'workspace', group: 'shop', label: t.settingsNavWorkspace, icon: Building2, visible: true },
      {
        id: 'brand',
        group: 'shop',
        label: t.teamPermWorkspaceBranding,
        icon: Palette,
        visible: Boolean(selectedPartnerId && partnerAllowsPerm(selectedPartner, 'workspace_branding')),
      },
      { id: 'payment', group: 'sales', label: t.settingsNavPayment, icon: CreditCard, visible: isOwnerSelected },
      { id: 'shipping', group: 'sales', label: t.settingsNavShipping, icon: Truck, visible: canShippingOps },
      {
        id: 'channels',
        group: 'connect',
        label: t.channelsSection,
        icon: Share2,
        visible: partnerAllowsPerm(selectedPartner, 'integrations_channels'),
      },
      {
        id: 'domains',
        group: 'connect',
        label: t.settingsNavCustomDomain,
        icon: Globe,
        visible: isOwnerSelected,
      },
      {
        id: 'analytics-catalog-feeds',
        group: 'connect',
        label: t.settingsNavAnalyticsMeta,
        icon: Database,
        visible: partnerAllowsPerm(selectedPartner, 'analytics_catalog'),
      },
      {
        id: 'analytics-ads',
        group: 'connect',
        label: t.settingsNavAnalyticsAds,
        icon: TrendingUp,
        visible: partnerAllowsPerm(selectedPartner, 'analytics_ads'),
      },
      { id: 'api', group: 'connect', label: t.messagingSettingsApiHubCardTitle, icon: Plug, visible: isOwnerSelected },
      { id: 'sheets', group: 'connect', label: t.settingsNavSheets, icon: Table, visible: isOwnerSelected },
      { id: 'loyalty', group: 'sales', label: t.settingsNavLoyalty, icon: Trophy, visible: isOwnerSelected },
      {
        id: 'ai',
        group: 'ai',
        label: tAi.panelTitle,
        icon: Bot,
        visible: Boolean(selectedPartnerId && partnerCanAiSettingsPanel(selectedPartner)),
      },
      {
        id: 'ai-usage',
        group: 'ai',
        label: t.settingsNavAiUsage,
        icon: Bot,
        visible: Boolean(selectedPartnerId && partnerCanAiUsagePanel(selectedPartner)),
      },
    ]
    return items
  }, [isOwnerSelected, selectedPartner, selectedPartnerId, t, tAi])

  const inventorySidebarItems = useMemo(() => {
    const allow = (key: PartnerStaffPermKey) => Boolean(selectedPartnerId && partnerAllowsPerm(selectedPartner, key))
    return [
      { id: 'inventory' as const, label: t.settingsNavInventoryCatalog, icon: Package, visible: allow('inventory_products') },
      { id: 'inventory-studio' as const, label: t.settingsNavInventoryStudio, icon: Wand2, visible: allow('inventory_studio') },
      { id: 'inventory-listing-import' as const, label: tAi.listingImportTitle, icon: FileSearch, visible: allow('inventory_listing_import') },
      { id: 'inventory-source-stock' as const, label: tAi.sourceStockTitle, icon: ShieldCheck, visible: allow('inventory_source_stock') },
      { id: 'inventory-open-sync' as const, label: tAi.inventoryExternalSyncTitle, icon: RefreshCw, visible: allow('inventory_open_sync') },
      { id: 'inventory-image-loc' as const, label: tAi.imageLocTitle, icon: Image, visible: allow('inventory_image_loc') },
      {
        id: 'partner-website-search-aliases' as const,
        label: tWeb.searchAliasesPanelTitle,
        icon: Search,
        visible: allow('inventory_search_aliases'),
      },
      { id: 'listing-facet-cache' as const, label: t.settingsNavListingFacetCache, icon: Filter, visible: allow('inventory_facet_cache') },
      { id: 'search-cache' as const, label: t.settingsNavSearchCache, icon: Database, visible: allow('inventory_search_cache') },
    ]
  }, [selectedPartner, selectedPartnerId, t, tAi, tWeb.searchAliasesPanelTitle])

  const visibleSettingsSections = useMemo(
    () => settingsNavItems.filter((item) => item.visible).map((item) => item.id),
    [settingsNavItems]
  )

  const settingsWebsiteNavItems = useMemo(() => {
    return buildPartnerWebsiteAdminNavItems(tWeb, t.settingsNavWebsiteEditor).map((item) => {
      const perm = websiteSectionPerm(item.sectionId)
      return {
        ...item,
        visible: Boolean(selectedPartnerId && perm && partnerAllowsPerm(selectedPartner, perm)),
      }
    })
  }, [selectedPartner, selectedPartnerId, t.settingsNavWebsiteEditor, tWeb])

  const visibleWebsiteSectionIds = useMemo(
    () => settingsWebsiteNavItems.filter((item) => item.visible).map((item) => item.sectionId),
    [settingsWebsiteNavItems]
  )

  const settingsOperationsNavItems = useMemo(() => {
    return [
      {
        id: 'hub-orders' as const,
        label: t.messagingOrdersLink,
        icon: ClipboardList,
        visible: Boolean(selectedPartnerId && partnerCanOrdersHub(selectedPartner)),
      },
      {
        id: 'hub-profit' as const,
        label: t.messagingProfitLink,
        icon: TrendingUp,
        visible: Boolean(selectedPartnerId && partnerAllowsPerm(selectedPartner, 'orders_profit')),
      },
      {
        id: 'hub-ship-queue' as const,
        label: t.messagingShipQueueLink,
        icon: Truck,
        visible: Boolean(selectedPartnerId && partnerAllowsPerm(selectedPartner, 'orders_profit')),
      },
      {
        id: 'hub-ems' as const,
        label: t.settingsNavEmsOps,
        icon: Package,
        visible: Boolean(selectedPartnerId && partnerAllowsPerm(selectedPartner, 'orders_ems')),
      },
      {
        id: 'hub-notifications' as const,
        label: t.notificationsLink,
        icon: Bell,
        visible: Boolean(
          selectedPartnerId &&
            selectedPartner &&
            selectedPartner.industry_key !== 'hotel' &&
            partnerAllowsPerm(selectedPartner, 'notifications')
        ),
      },
      {
        id: 'hub-marketing' as const,
        label: t.marketingCampaignsLink,
        icon: Megaphone,
        visible: Boolean(selectedPartnerId && partnerCanMarketingHub(selectedPartner)),
      },
      {
        id: 'hub-affiliate' as const,
        label: t.settingsNavAffiliate,
        icon: Handshake,
        visible: Boolean(selectedPartnerId && partnerCanAffiliateHub(selectedPartner)),
      },
      {
        id: 'hub-email' as const,
        label: t.emailManagementLink,
        icon: Mail,
        visible: Boolean(selectedPartnerId && partnerCanEmailHub(selectedPartner)),
      },
    ]
  }, [selectedPartner, selectedPartnerId, t])

  const visibleOperationsSectionIds = useMemo(
    () => settingsOperationsNavItems.filter((item) => item.visible).map((item) => item.id),
    [settingsOperationsNavItems]
  )

  const visibleInventorySectionIds = useMemo(
    () => inventorySidebarItems.filter((item) => item.visible).map((item) => item.id as SettingsPageSectionId),
    [inventorySidebarItems]
  )

  const allVisibleSectionIds = useMemo((): SettingsPageSectionId[] => {
    return [
      ...visibleSettingsSections,
      ...visibleInventorySectionIds,
      ...visibleWebsiteSectionIds,
      ...visibleOperationsSectionIds,
    ]
  }, [visibleSettingsSections, visibleInventorySectionIds, visibleWebsiteSectionIds, visibleOperationsSectionIds])

  const sidebarGroups = useMemo(() => {
    const fromSettings = (group: 'shop' | 'sales' | 'connect' | 'customers' | 'ai') =>
      settingsNavItems
        .filter((item) => item.group === group)
        .map((item) => ({
          id: item.id as SettingsPageSectionId,
          label: item.label,
          icon: item.icon,
          visible: item.visible,
        }))
    return [
      { id: 'operations', title: t.settingsNavOperationsTitle, items: settingsOperationsNavItems },
      { id: 'shop', title: t.settingsNavShopTitle, items: fromSettings('shop') },
      { id: 'inventory', title: t.settingsNavInventoryGroupTitle, items: inventorySidebarItems },
      { id: 'sales', title: t.settingsNavSalesTitle, items: fromSettings('sales') },
      {
        id: 'customers',
        title: t.settingsNavCustomersTitle,
        items: [
          ...settingsWebsiteNavItems
            .filter(
              (item) =>
                item.sectionId === 'partner-website-customers' || item.sectionId === 'partner-website-leads'
            )
            .map((item) => ({
              id: item.sectionId as SettingsPageSectionId,
              label: item.label,
              icon: item.icon,
              visible: item.visible,
            })),
          ...fromSettings('customers'),
        ],
      },
      {
        id: 'website',
        title: t.settingsNavWebsiteTitle,
        items: settingsWebsiteNavItems
          .filter(
            (item) =>
              item.sectionId !== 'partner-website-customers' && item.sectionId !== 'partner-website-leads'
          )
          .map((item) => ({
            id: item.sectionId as SettingsPageSectionId,
            label: item.label,
            icon: item.icon,
            visible: item.visible,
          })),
      },
      { id: 'connect', title: t.settingsNavConnectTitle, items: fromSettings('connect') },
      { id: 'ai', title: t.settingsNavAiGroupTitle, items: fromSettings('ai') },
    ]
  }, [inventorySidebarItems, settingsNavItems, settingsOperationsNavItems, settingsWebsiteNavItems, t])

  const refreshWebsitePublicUrl = useCallback(async () => {
    if (!selectedPartnerId || !partnerCanAnyWebsite(selectedPartner)) {
      setWebsitePublicUrl(null)
      setWebsiteHasProject(false)
      setWebsiteSiteSlug(null)
      setWebsitePublished(false)
      setWebsiteLoading(false)
      return
    }
    setWebsiteLoading(true)
    try {
      const res = await fetch(
        `/api/messaging/partner-website/${encodeURIComponent(selectedPartnerId)}?locale=${encodeURIComponent(locale)}`
      )
      const json = (await res.json().catch(() => ({}))) as {
        website?: { siteSlug?: string; isPublished?: boolean } | null
        publicUrl?: string | null
      }
      if (res.ok && json.website) {
        setWebsiteHasProject(true)
        setWebsiteSiteSlug(json.website.siteSlug?.trim() || null)
        setWebsitePublished(Boolean(json.website.isPublished))
        setWebsitePublicUrl(json.publicUrl?.trim() || null)
      } else {
        setWebsiteHasProject(false)
        setWebsiteSiteSlug(null)
        setWebsitePublished(false)
        setWebsitePublicUrl(null)
      }
    } catch {
      setWebsiteHasProject(false)
      setWebsiteSiteSlug(null)
      setWebsitePublished(false)
      setWebsitePublicUrl(null)
    } finally {
      setWebsiteLoading(false)
    }
  }, [locale, selectedPartner, selectedPartnerId])

  useEffect(() => {
    void refreshWebsitePublicUrl()
  }, [refreshWebsitePublicUrl])

  useEffect(() => {
    if (activeSection !== 'brand' || !selectedPartnerId || !partnerAllowsPerm(selectedPartner, 'workspace_branding')) {
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch(
          `/api/messaging/partner-website/${encodeURIComponent(selectedPartnerId)}?locale=${encodeURIComponent(locale)}`
        )
        const json = (await res.json().catch(() => ({}))) as { website?: PartnerWebsiteRow | null }
        if (!cancelled) setBrandWebsite(res.ok ? json.website ?? null : null)
      } catch {
        if (!cancelled) setBrandWebsite(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [activeSection, locale, selectedPartner, selectedPartnerId])

  const writeSettingsSearch = useCallback((mutate: (params: URLSearchParams) => void) => {
    if (typeof window === 'undefined') return
    const next = liveSettingsSearchParams()
    mutate(next)
    const qs = next.toString()
    const path = window.location.pathname
    const href = qs ? `${path}?${qs}` : path
    const current = `${path}${window.location.search}`
    if (current === href) return
    // Keep Next.js history.state. `router.replace` re-renders the settings RSC
    // (page reads searchParams) and aborts in-flight Server Actions — Kho hàng
    // then stays at 0 SP until Ctrl+F5.
    window.history.replaceState(window.history.state, '', `${href}${window.location.hash}`)
  }, [])

  const selectSettingsSection = useCallback((sectionId: SettingsPageSectionId) => {
    setActiveSection(sectionId)
    writeSettingsSearch((next) => {
      next.set('section', sectionId)
      if (sectionId === 'partner-website-editor') {
        stripPartnerWebsiteVisualEditActiveParam(next)
      }
    })
    if (sectionId === 'partner-website-editor') {
      requestPartnerWebsiteShowPreview()
    }
    requestAnimationFrame(scrollMessagingSettingsToPageTop)
  }, [writeSettingsSearch])

  useEffect(() => {
    if (sectionParam !== 'partner-website-logos') return
    selectSettingsSection('brand')
  }, [sectionParam, selectSettingsSection])

  useEffect(() => {
    if (sectionParam !== 'promotions') return
    setActiveSection('partner-website-promotions')
    writeSettingsSearch((next) => {
      next.set('section', 'partner-website-promotions')
    })
    if (typeof window !== 'undefined' && window.location.hash !== '#partner-website-birthday') {
      window.location.hash = 'partner-website-birthday'
    }
  }, [sectionParam, writeSettingsSearch])

  useEffect(() => {
    if (normalizedSectionParam === activeSection) return
    if (!isKnownSettingsPageSectionId(activeSection)) return
    if (activeSection === 'workspace' && !normalizedSectionParam) return
    writeSettingsSearch((next) => {
      next.set('section', activeSection)
    })
  }, [activeSection, normalizedSectionParam, writeSettingsSearch])

  useEffect(() => {
    if (!selectedPartner) return
    if (allVisibleSectionIds.includes(activeSection)) return
    if (isKnownSettingsPageSectionId(activeSection)) return
    if (allVisibleSectionIds.length === 0) return
    const fallback = allVisibleSectionIds[0] ?? 'workspace'
    if (fallback === activeSection) return
    setActiveSection(fallback)
    writeSettingsSearch((next) => {
      next.set('section', fallback)
    })
  }, [activeSection, allVisibleSectionIds, selectedPartner, writeSettingsSearch])

  const facebookConnectHref = useMemo(() => {
    if (!selectedPartnerId) return '#'
    return `/api/integrations/facebook/messenger/connect?partnerId=${encodeURIComponent(selectedPartnerId)}`
  }, [selectedPartnerId])

  const fbPendingFiltered = useMemo(() => {
    const q = fbPageQuery.trim().toLocaleLowerCase('vi')
    if (!q) return fbPendingPages
    return fbPendingPages.filter((page) => `${page.name} ${page.id}`.toLocaleLowerCase('vi').includes(q))
  }, [fbPageQuery, fbPendingPages])
  const fbFilteredAllSelected =
    fbPendingFiltered.length > 0 && fbPendingFiltered.every((page) => fbSelectedPageIds.includes(page.id))

  const catalogFeedUrls = useMemo(() => {
    const s = selectedPartner?.slug?.trim()
    const k = selectedPartner?.embed_key?.trim()
    if (!s || !k || !appOrigin.trim()) {
      return { facebook: '', googleMerchant: '', tiktok: '' }
    }
    const origin = appOrigin.replace(/\/$/, '')
    const base = `${origin}/api/messaging/catalog/${encodeURIComponent(s)}`
    const q = `?key=${encodeURIComponent(k)}`
    return {
      facebook: `${base}/facebook-feed${q}`,
      googleMerchant: `${base}/google-merchant-feed${q}`,
      tiktok: `${base}/tiktok-feed${q}`,
    }
  }, [appOrigin, selectedPartner?.slug, selectedPartner?.embed_key])
  const facebookCatalogFeedUrl = catalogFeedUrls.facebook
  const googleMerchantCatalogFeedUrl = catalogFeedUrls.googleMerchant
  const tiktokCatalogFeedUrl = catalogFeedUrls.tiktok

  const setSelectedPartnerAndPersist = useCallback(
    (partnerId: string | null) => {
      setSelectedPartnerId(partnerId)
      const live = liveSettingsSearchParams()
      if (!partnerId) {
        if (!live.has('partner')) return
        writeSettingsSearch((next) => {
          next.delete('partner')
        })
        return
      }
      if (live.get('partner') === partnerId) return
      writeSettingsSearch((next) => {
        next.set('partner', partnerId)
      })
    },
    [writeSettingsSearch]
  )

  useEffect(() => {
    if (partners.length === 0) return
    if (selectedPartnerId && partners.some((p) => p.id === selectedPartnerId)) return
    const fallback = queryPartnerId && partners.some((p) => p.id === queryPartnerId) ? queryPartnerId : partners[0]?.id ?? null
    if (fallback !== selectedPartnerId) setSelectedPartnerId(fallback)
  }, [partners, queryPartnerId, selectedPartnerId])

  const loadChannelStatus = useCallback(() => {
    if (!selectedPartnerId) {
      setChannelSnap(null)
      return
    }
    void (async () => {
      const res = await getPartnerChannelStatus(selectedPartnerId)
      if ('error' in res && res.error) return
      if ('facebookPageId' in res) {
        const facebookPages = Array.isArray(res.facebookPages)
          ? res.facebookPages.map((id) => String(id || '').trim()).filter(Boolean)
          : res.facebookPageId
            ? [res.facebookPageId]
            : []
        setChannelSnap({
          facebookPageId: res.facebookPageId ?? null,
          facebookPages,
          facebookHasToken: Boolean(res.facebookHasToken),
          facebookHasVerify: Boolean(res.facebookHasVerify),
          zaloConfigured: Boolean(res.zaloConfigured),
        })
        setFbPageId(res.facebookPageId ?? '')
      }
    })()
  }, [selectedPartnerId])

  const loadFacebookPendingPages = useCallback(async (partnerId: string) => {
    const res = await fetch(
      `/api/integrations/facebook/messenger/pending-pages?partnerId=${encodeURIComponent(partnerId)}`,
      {
        method: 'GET',
        credentials: 'same-origin',
      }
    )
    const data = (await res.json().catch(() => null)) as {
      pages?: Array<{ id: string; name: string; pictureUrl?: string | null }>
    } | null
    const pages = Array.isArray(data?.pages) ? data.pages : []
    setFbPendingPages(pages)
    setFbSelectedPageIds(pages.length === 1 ? [pages[0].id] : [])
    setFbPageQuery('')
    setFbPagePickerOpen(true)
    return pages.length
  }, [])

  useEffect(() => {
    const status = liveSettingsSearchParams().get('fb_oauth')
    if (!status) return
    if (status === 'pick-page' && !selectedPartnerId) return
    const cur = partners.find((p) => p.id === selectedPartnerId) ?? null
    if (!partnerAllowsPerm(cur, 'integrations_channels')) {
      writeSettingsSearch((next) => {
        next.delete('fb_oauth')
      })
      return
    }
    const statusText: Record<string, { title: string; destructive?: boolean }> = {
      ok: { title: 'Da ket noi Facebook Page thanh cong.' },
      'subscribed-warn': { title: 'Da luu Page token, nhung subscribe webhook chua thanh cong.' },
      'missing-config': {
        title: 'Chưa có Facebook App ID. Thêm FACEBOOK_MESSENGER_APP_ID và FACEBOOK_MESSENGER_APP_SECRET vào .env.local rồi mở lại dev.',
        destructive: true,
      },
      'missing-code': { title: 'Facebook khong tra ma uy quyen.', destructive: true },
      'invalid-state': { title: 'Phien uy quyen het han hoac khong hop le.', destructive: true },
      'invalid-partner': { title: 'Workspace khong hop le.', destructive: true },
      unauthorized: { title: 'Vui long dang nhap lai.', destructive: true },
      forbidden: { title: 'Ban khong co quyen ket noi workspace nay.', destructive: true },
      'exchange-failed': { title: 'Khong doi duoc access token tu Facebook.', destructive: true },
      'no-page-access': { title: t.fbPickPagesEmpty, destructive: true },
      'save-failed': { title: 'Khong luu duoc kenh Facebook vao he thong.', destructive: true },
    }
    const mapped = status === 'pick-page' ? null : statusText[status] || { title: 'Ket noi Facebook that bai.', destructive: true }
    if (status === 'pick-page' && selectedPartnerId) {
      void loadFacebookPendingPages(selectedPartnerId)
    } else if (mapped) {
      toast({ title: mapped.title, variant: mapped.destructive ? 'destructive' : undefined })
      if (!mapped.destructive) loadChannelStatus()
    }
    writeSettingsSearch((next) => {
      next.delete('fb_oauth')
    })
  }, [loadChannelStatus, loadFacebookPendingPages, partners, selectedPartnerId, t.fbPickPagesEmpty, toast, writeSettingsSearch])

  const refreshPartners = useCallback(() => {
    startTransition(async () => {
      const res = await listMyMessagingPartners()
      if ('error' in res && res.error) {
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      if ('rows' in res) {
        const next = res.rows ?? []
        setPartners(next)
        if (!selectedPartnerId && next[0]) setSelectedPartnerAndPersist(next[0].id)
      }
    })
  }, [selectedPartnerId, setSelectedPartnerAndPersist, toast])

  const loadStaffRowsForOwner = useCallback(async (partnerId: string) => {
    const res = await listMessagingPartnerStaffForOwner(partnerId)
    if ('error' in res && res.error) return
    const rows = 'rows' in res ? (res.rows ?? []) : []
    setStaffRows(rows)
    const d: Record<string, PartnerStaffPermissionMap> = {}
    for (const r of rows) d[r.member_user_id] = { ...r.permissions }
    setStaffDraftPerm(d)
  }, [])

  useEffect(() => {
    if (!selectedPartnerId) {
      setStaffRows([])
      setStaffDraftPerm({})
      setStaffInviteEmail('')
      return
    }
    const p = partners.find((x) => x.id === selectedPartnerId)
    if (!p || p.dashboard_access !== 'owner') {
      setStaffRows([])
      setStaffDraftPerm({})
      return
    }
    void loadStaffRowsForOwner(selectedPartnerId)
  }, [selectedPartnerId, partners, loadStaffRowsForOwner])

  useEffect(() => {
    setFbToken('')
    setFbVerify('')
    setZaloSec('')
    setZaloTok('')
    const cur = partners.find((p) => p.id === selectedPartnerId) ?? null
    if (!partnerAllowsPerm(cur, 'integrations_channels')) {
      setChannelSnap(null)
      return
    }
    loadChannelStatus()
  }, [selectedPartnerId, loadChannelStatus, partners])

  useEffect(() => {
    const cur = partners.find((p) => p.id === selectedPartnerId) ?? null
    if (!cur) return
    setWorkspaceName(cur.display_name || '')
    setWorkspaceBrandName(cur.brand_name || cur.display_name || '')
    setWorkspaceIndustry(cur.industry_key || 'fashion')
    setWorkspaceLogoUrl(cur.logo_url || '')
    setMetaPixelId((cur.facebook_pixel_id ?? '').trim())
    setMetaCapiToken('')
    setShopGa4MeasurementId((cur.ga4_measurement_id ?? '').trim())
    setGoogleAdsId((cur.google_ads_id ?? '').trim())
    setGcrMerchantId(
      cur.google_customer_reviews_merchant_id != null && cur.google_customer_reviews_merchant_id > 0
        ? String(cur.google_customer_reviews_merchant_id)
        : ''
    )
    setTiktokPixelId((cur.tiktok_pixel_id ?? '').trim())
    setGtmContainerId((cur.gtm_container_id ?? '').trim())
    setDefaultCurrency(String(cur.default_currency ?? 'VND').trim().toUpperCase() || 'VND')
  }, [partners, selectedPartnerId])

  useEffect(() => {
    if (!selectedPartnerId) {
      setMetaCapiConfigured(false)
      return
    }
    const cur = partners.find((p) => p.id === selectedPartnerId) ?? null
    if (!partnerAllowsPerm(cur, 'analytics_ads')) {
      setMetaCapiConfigured(false)
      return
    }
    void (async () => {
      const res = await getPartnerMessagingFacebookMeta(selectedPartnerId)
      if ('error' in res && res.error) return
      if ('capiConfigured' in res) setMetaCapiConfigured(Boolean(res.capiConfigured))
      if ('pixelId' in res) setMetaPixelId((res.pixelId ?? '').trim())
    })()
  }, [selectedPartnerId, partners])

  useEffect(() => {
    if (!selectedPartnerId) {
      setTiktokEventsApiConfigured(false)
      return
    }
    const cur = partners.find((p) => p.id === selectedPartnerId) ?? null
    if (!partnerAllowsPerm(cur, 'analytics_ads')) {
      setTiktokEventsApiConfigured(false)
      return
    }
    void (async () => {
      const res = await getPartnerMessagingShopTrackingExtras(selectedPartnerId)
      if ('error' in res && res.error) return
      setAdsConversionPdp((res.adsConversionPdp ?? '').trim())
      setAdsConversionAddToCart((res.adsConversionAddToCart ?? '').trim())
      setAdsConversionBeginCheckout((res.adsConversionBeginCheckout ?? '').trim())
      setAdsConversionDepositPage((res.adsConversionDepositPage ?? '').trim())
      setAdsConversionPurchase((res.adsConversionPurchase ?? '').trim())
      setSearchConsoleVerify((res.googleSearchConsoleVerify ?? '').trim())
      setMerchantCenterVerify((res.googleMerchantCenterVerify ?? '').trim())
      setFacebookDomainVerify((res.facebookDomainVerification ?? '').trim())
      setCustomEmbedHeadHtml(res.customEmbedHeadHtml ?? '')
      setCustomEmbedBodyOpenHtml(res.customEmbedBodyOpenHtml ?? '')
      setCustomEmbedBodyCloseHtml(res.customEmbedBodyCloseHtml ?? '')
      setFacebookChatPageId((res.facebookChatPageId ?? '').trim())
      setZaloOaId((res.zaloOaId ?? '').trim())
      setZaloPersonalUrl((res.zaloPersonalUrl ?? '').trim())
      setZaloOpen(res.zaloOpen === 'oa' ? 'oa' : 'personal')
      setZaloFloatEnabled(res.zaloFloatEnabled !== false)
      setZaloCustomHtml(res.zaloCustomHtml ?? '')
      setTiktokEventsApiConfigured(Boolean(res.tiktokEventsApiConfigured))
      setTiktokEventsApiToken('')
    })()
  }, [selectedPartnerId, partners])

  const loadPaymentSettings = useCallback(() => {
    if (!selectedPartnerId) return
    paymentHydratingRef.current = true
    void (async () => {
      try {
        const res = await getMessagingWorkspacePaymentSettings(selectedPartnerId)
        if ('error' in res && res.error) return
        if ('settings' in res && res.settings) {
          setPaymentBankName(res.settings.bank_name || '')
          setPaymentAccountNumber(res.settings.account_number || '')
          setPaymentAccountHolder(res.settings.account_holder || '')
          setPaymentNotifyEmail(res.settings.notify_email || '')
          setPaymentDepositMode(res.settings.default_deposit_mode === 'fixed_amount' ? 'fixed_amount' : 'percent')
          setPaymentDepositPercent(String(Math.max(0, Math.min(100, Math.round(Number(res.settings.default_deposit_percent) || 0)))))
          setPaymentDepositAmount(String(Math.max(0, Math.round(Number(res.settings.default_deposit_amount) || 0))))
          setPaymentHighUnitPriceThreshold(
            String(Math.max(0, Math.round(Number(res.settings.high_unit_price_deposit_threshold_vnd ?? 3000000) || 0)))
          )
          setPaymentHighUnitPriceMinPercent(
            String(Math.max(0, Math.min(100, Math.round(Number(res.settings.high_unit_price_min_deposit_percent ?? 30) || 0))))
          )
          setPaymentMinDepositAmount(
            String(Math.max(100000, Math.round(Number(res.settings.min_deposit_amount_vnd ?? 100000) || 0)))
          )
          setPaymentRequireProof(res.settings.require_payment_proof !== false)
          setPaymentSePayEnabled(Boolean(res.settings.sepay_enabled))
          setPaymentSePayBankCode(res.settings.sepay_bank_code || '')
          setPaymentSePayAccountNumber(res.settings.sepay_account_number || '')
          setPaymentSePayQrTemplate(res.settings.sepay_qr_template === 'qronly' ? 'qronly' : 'compact')
          setPaymentSePayWebhookToken(res.settings.sepay_webhook_token || '')
          setPaymentSePaySecretKey('')
          setPaymentSePaySecretConfigured(Boolean(res.settings.sepay_secret_configured))
          setPaymentSePaySecretLast4(res.settings.sepay_secret_last4 || '')
          setPaymentShippingFeeAmount(String(Math.max(0, Math.round(Number(res.settings.shipping_fee_amount) || 0))))
          setPaymentShippingFreeThreshold(
            res.settings.shipping_free_threshold_amount == null
              ? ''
              : String(Math.max(0, Math.round(Number(res.settings.shipping_free_threshold_amount) || 0)))
          )
          setPaymentEwalletEnabled(Boolean(res.settings.ewallet_enabled))
          setPaymentEwalletProviderLabel(res.settings.ewallet_provider_label || '')
          setPaymentEwalletAccountName(res.settings.ewallet_account_name || '')
          setPaymentEwalletAccountNumber(res.settings.ewallet_account_number || '')
          setPaymentEwalletQrUrl(res.settings.ewallet_qr_url || '')
          setPaymentShippingCarrierLabel(res.settings.shipping_carrier_label || '')
          paymentLastSavedSnapshotRef.current = JSON.stringify({
            partnerId: selectedPartnerId,
            bankName: res.settings.bank_name || '',
            accountNumber: res.settings.account_number || '',
            accountHolder: res.settings.account_holder || '',
            notifyEmail: res.settings.notify_email || '',
            defaultDepositPercent: Math.max(0, Math.min(100, Math.round(Number(res.settings.default_deposit_percent) || 0))),
            defaultDepositMode: res.settings.default_deposit_mode === 'fixed_amount' ? 'fixed_amount' : 'percent',
            defaultDepositAmount: Math.max(0, Math.round(Number(res.settings.default_deposit_amount) || 0)),
            highUnitPriceDepositThresholdVnd: Math.max(
              0,
              Math.round(Number(res.settings.high_unit_price_deposit_threshold_vnd ?? 3000000) || 0)
            ),
            highUnitPriceMinDepositPercent: Math.max(
              0,
              Math.min(100, Math.round(Number(res.settings.high_unit_price_min_deposit_percent ?? 30) || 0))
            ),
            minDepositAmountVnd: Math.max(100000, Math.round(Number(res.settings.min_deposit_amount_vnd ?? 100000) || 0)),
            requirePaymentProof: res.settings.require_payment_proof !== false,
            sepayEnabled: Boolean(res.settings.sepay_enabled),
            sepayBankCode: res.settings.sepay_bank_code || '',
            sepayAccountNumber: res.settings.sepay_account_number || '',
            sepayQrTemplate: res.settings.sepay_qr_template === 'qronly' ? 'qronly' : 'compact',
            sepayWebhookToken: res.settings.sepay_webhook_token || '',
            sepaySecretKey: '',
            shippingFeeAmount: Math.max(0, Math.round(Number(res.settings.shipping_fee_amount) || 0)),
            shippingFreeThresholdAmount:
              res.settings.shipping_free_threshold_amount == null
                ? null
                : Math.max(0, Math.round(Number(res.settings.shipping_free_threshold_amount) || 0)),
            ewalletEnabled: Boolean(res.settings.ewallet_enabled),
            ewalletProviderLabel: res.settings.ewallet_provider_label || '',
            ewalletAccountName: res.settings.ewallet_account_name || '',
            ewalletAccountNumber: res.settings.ewallet_account_number || '',
            ewalletQrUrl: res.settings.ewallet_qr_url || '',
            shippingCarrierLabel: res.settings.shipping_carrier_label || '',
          })
          setPaymentAutoSaveStatus('idle')
        }
      } finally {
        paymentHydratingRef.current = false
      }
    })()
  }, [selectedPartnerId])

  useEffect(() => {
    if (!selectedPartnerId) return
    const p = partners.find((x) => x.id === selectedPartnerId)
    if (!p || p.dashboard_access !== 'owner') return
    loadPaymentSettings()
  }, [loadPaymentSettings, partners, selectedPartnerId])

  useEffect(() => {
    if (!selectedPartnerId) {
      setLoyaltyTiers([])
      return
    }
    const p = partners.find((x) => x.id === selectedPartnerId)
    if (!p || p.dashboard_access !== 'owner') {
      setLoyaltyTiers([])
      return
    }
    setLoyaltyLoading(true)
    void (async () => {
      try {
        const res = await getMessagingWorkspaceLoyaltySettings(selectedPartnerId)
        if ('error' in res && res.error) return
        if ('settings' in res && 'tiers' in res) {
          setLoyaltyEnabled(res.settings.enabled !== false)
          setLoyaltySpendWindowDays(String(res.settings.spend_window_days || 180))
          setLoyaltyMaxTotalDiscountPercent(String(res.settings.max_total_discount_percent || 30))
          setLoyaltyTiers(
            res.tiers.map((tier) => ({
              id: tier.id,
              tierCode: tier.tier_code,
              tierName: tier.tier_name,
              minSpend6Months: String(Math.max(0, Math.round(Number(tier.min_spend_6_months) || 0))),
              discountPercent: String(Math.max(0, Number(tier.discount_percent) || 0)),
              sortOrder: Math.max(0, Math.floor(Number(tier.sort_order) || 0)),
              isActive: tier.is_active !== false,
            }))
          )
        }
      } finally {
        setLoyaltyLoading(false)
      }
    })()
  }, [selectedPartnerId, partners])

  useEffect(() => {
    if (!selectedPartnerId) {
      setGsHasServiceAccount(false)
      setGsServerFallback(false)
      setGsSyncCredentialsReady(false)
      return
    }
    const p = partners.find((x) => x.id === selectedPartnerId)
    if (!p || p.dashboard_access !== 'owner') {
      setGsHasServiceAccount(false)
      setGsServerFallback(false)
      setGsSyncCredentialsReady(false)
      return
    }
    void (async () => {
      const res = await getMessagingWorkspaceGoogleSheetsSettings(selectedPartnerId)
      if ('error' in res && res.error) return
      if ('settings' in res && res.settings) {
        setGsEnabled(Boolean(res.settings.enabled))
        setGsSpreadsheetId(res.settings.spreadsheetId ?? '')
        setGsSheetName((res.settings.sheetName ?? '').trim() || 'Don hang')
        setGsHasServiceAccount(Boolean(res.hasServiceAccount))
        setGsServerFallback(Boolean(res.serverFallbackAvailable))
        setGsSyncCredentialsReady(Boolean(res.syncCredentialsReady))
        setGsServiceAccountJsonDraft('')
      }
    })()
  }, [selectedPartnerId, partners])

  useEffect(() => {
    if (!selectedPartnerId) {
      setPaymentSePayWebhookUrl('')
      return
    }
    const po = partners.find((x) => x.id === selectedPartnerId)
    if (!po || po.dashboard_access !== 'owner') {
      setPaymentSePayWebhookUrl('')
      return
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    setPaymentSePayWebhookUrl(
      `${origin}/api/sepay-webhook?partner=${selectedPartnerId}&token=${paymentSePayWebhookToken || '<token>'}`
    )
  }, [paymentSePayWebhookToken, partners, selectedPartnerId])

  const createWs = () => {
    if (!workspaceName.trim() || !workspaceBrandName.trim()) return
    startTransition(async () => {
      const res = await createMessagingWorkspaceProfile({
        displayName: workspaceName.trim(),
        brandName: workspaceBrandName.trim(),
        industryKey: workspaceIndustry,
        logoUrl: workspaceLogoUrl.trim(),
      })
      if ('error' in res && res.error) {
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      if ('partner' in res && res.partner) {
        setWorkspaceName('')
        setWorkspaceBrandName('')
        setWorkspaceIndustry('fashion')
        setWorkspaceLogoUrl('')
        setPartners((p) => [withOwnerDashboardAccess(res.partner as MessagingPartnerDbRow), ...p])
        setSelectedPartnerAndPersist(res.partner.id)
        setShowAddWorkspace(false)
        toast({ title: t.saveOk })
      }
    })
  }

  const saveWorkspaceProfile = () => {
    if (!selectedPartnerId || !workspaceName.trim() || !workspaceBrandName.trim()) return
    startTransition(async () => {
      const ok = await persistWorkspaceProfile({ silent: false })
      if (!ok) return
    })
  }

  const persistWorkspaceProfile = async (opts?: { logoUrl?: string; silent?: boolean }): Promise<boolean> => {
    if (!selectedPartnerId || !workspaceName.trim() || !workspaceBrandName.trim()) return false
    const keepExistingLogo = brandWebsite
      ? String(selectedPartner?.logo_url || workspaceLogoUrl || '').trim()
      : workspaceLogoUrl.trim()
    const res = await updateMessagingWorkspaceProfile({
      partnerId: selectedPartnerId,
      displayName: workspaceName.trim(),
      brandName: workspaceBrandName.trim(),
      industryKey: workspaceIndustry,
      logoUrl: (opts?.logoUrl ?? keepExistingLogo).trim(),
    })
    if ('error' in res && res.error) {
      if (!opts?.silent) toast({ title: res.error, variant: 'destructive' })
      return false
    }
    if ('partner' in res && res.partner) {
      const base = res.partner as MessagingPartnerDbRow
      setPartners((prev) =>
        prev.map((x) =>
          x.id === base.id ? { ...base, dashboard_access: x.dashboard_access, staff_permissions: x.staff_permissions } : x
        )
      )
      setWorkspaceLogoUrl(base.logo_url ?? '')
      if (!opts?.silent) toast({ title: t.saveOk })
      return true
    }
    return false
  }

  const staffPermGroups = useMemo(
    (): Array<{ title: string; items: Array<{ key: PartnerStaffPermKey; label: string }> }> => [
      { title: t.teamPermInbox, items: [{ key: 'inbox', label: t.teamPermInbox }] },
      {
        title: t.settingsNavShopTitle,
        items: [{ key: 'workspace_branding', label: t.teamPermWorkspaceBranding }],
      },
      {
        title: t.settingsNavInventoryGroupTitle,
        items: [
          { key: 'inventory_products', label: t.settingsNavInventoryCatalog },
          { key: 'inventory_studio', label: t.settingsNavInventoryStudio },
          { key: 'inventory_listing_import', label: tAi.listingImportTitle },
          { key: 'inventory_source_stock', label: tAi.sourceStockTitle },
          { key: 'inventory_open_sync', label: tAi.inventoryExternalSyncTitle },
          { key: 'inventory_image_loc', label: tAi.imageLocTitle },
          { key: 'inventory_search_aliases', label: tWeb.searchAliasesPanelTitle },
          { key: 'inventory_facet_cache', label: t.settingsNavListingFacetCache },
          { key: 'inventory_search_cache', label: t.settingsNavSearchCache },
        ],
      },
      {
        title: t.settingsNavSalesTitle,
        items: [{ key: 'orders_shipping', label: t.settingsNavShipping }],
      },
      {
        title: t.settingsNavOperationsTitle,
        items: [
          { key: 'orders', label: t.messagingOrdersLink },
          { key: 'orders_profit', label: t.messagingProfitLink },
          { key: 'orders_ems', label: t.settingsNavEmsOps },
          { key: 'notifications', label: t.notificationsLink },
          { key: 'marketing_campaigns', label: t.marketingCampaignsLink },
          { key: 'email_management', label: t.emailManagementLink },
        ],
      },
      {
        title: t.settingsNavCustomersTitle,
        items: [
          { key: 'website_customers', label: tWeb.customersTitle },
          { key: 'website_leads', label: tWeb.leadsPanelTitle },
        ],
      },
      {
        title: t.settingsNavWebsiteTitle,
        items: [
          { key: 'website_editor', label: t.settingsNavWebsiteEditor },
          { key: 'website_categories', label: tWeb.categoriesTitle },
          { key: 'website_reviews', label: tWeb.reviewsAdminTitle },
          { key: 'website_static_pages', label: tWeb.staticPagesTitle },
          { key: 'website_promotions', label: tWeb.promotionsTitle },
          { key: 'website_landings', label: tWeb.lpPanelTitle },
          { key: 'website_floating_cta', label: tWeb.floatingCtaPanelTitle },
        ],
      },
      {
        title: t.settingsNavConnectTitle,
        items: [
          { key: 'integrations_channels', label: t.channelsSection },
          { key: 'analytics_catalog', label: t.settingsNavAnalyticsMeta },
          { key: 'analytics_ads', label: t.settingsNavAnalyticsAds },
        ],
      },
      {
        title: t.settingsNavAiGroupTitle,
        items: [
          { key: 'ai_settings', label: tAi.panelTitle },
          { key: 'usage_reports', label: t.settingsNavAiUsage },
        ],
      },
    ],
    [t, tAi, tWeb]
  )

  const inviteStaffByEmailAction = () => {
    if (!selectedPartnerId || !isOwnerSelected || !staffInviteEmail.trim()) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        inviteMessagingPartnerStaffByEmail(selectedPartnerId, staffInviteEmail.trim())
      )
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        const e = res.error
        if (e === 'INVALID_EMAIL') toast({ title: t.teamInviteErrorBadEmail, variant: 'destructive' })
        else if (e === 'USER_NOT_FOUND') toast({ title: t.teamInviteErrorNotFound, variant: 'destructive' })
        else if (e === 'INVITE_OWNER' || e === 'INVITE_OWNER_ACCOUNT')
          toast({ title: t.teamInviteErrorOwner, variant: 'destructive' })
        else toast({ title: String(e), variant: 'destructive' })
        return
      }
      toast({ title: res && 'emailSent' in res && res.emailSent === false ? t.teamInviteOkEmailFailed : t.teamInviteOk })
      setStaffInviteEmail('')
      await loadStaffRowsForOwner(selectedPartnerId)
    })
  }

  const saveStaffPermissionsForMember = (memberUserId: string) => {
    if (!selectedPartnerId || !isOwnerSelected) return
    const draft = staffDraftPerm[memberUserId]
    if (!draft) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        updateMessagingPartnerStaffMemberPermissions({
          partnerId: selectedPartnerId,
          memberUserId,
          permissions: draft,
        })
      )
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        toast({ title: String(res.error), variant: 'destructive' })
        return
      }
      toast({ title: t.saveOk })
      await loadStaffRowsForOwner(selectedPartnerId)
    })
  }

  const removeStaffMember = (memberUserId: string) => {
    if (!selectedPartnerId || !isOwnerSelected) return
    if (typeof window !== 'undefined' && !window.confirm(t.teamRemoveMemberConfirm)) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        removeMessagingPartnerStaffMember(selectedPartnerId, memberUserId)
      )
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        toast({ title: String(res.error), variant: 'destructive' })
        return
      }
      toast({ title: t.saveOk })
      await loadStaffRowsForOwner(selectedPartnerId)
    })
  }

  const toggleStaffDraftPerm = (memberUserId: string, key: PartnerStaffPermKey, value: boolean) => {
    setStaffDraftPerm((prev) => {
      const cur =
        prev[memberUserId] ?? staffRows.find((r) => r.member_user_id === memberUserId)?.permissions ?? null
      if (!cur) return prev
      return { ...prev, [memberUserId]: { ...cur, [key]: value } }
    })
  }

  const uploadLogoFile = async (file: File) => {
    if (!selectedPartnerId) return
    if (!file || file.size <= 0) return
    const isImage = /^image\//i.test(file.type || '')
    if (!isImage) {
      toast({ title: 'Chi chap nhan file anh.', variant: 'destructive' })
      return
    }
    setLogoUploading(true)
    try {
      const fd = new FormData()
      fd.set('partnerId', selectedPartnerId)
      fd.set('file', file)
      const res = await fetch('/api/messaging/partner/image', {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
      const data = (await res.json().catch(() => null)) as { publicUrl?: string; error?: string } | null
      if (!res.ok || !data?.publicUrl) {
        toast({ title: data?.error || 'Upload logo that bai.', variant: 'destructive' })
        return
      }
      setWorkspaceLogoUrl(data.publicUrl)
      startTransition(async () => {
        const ok = await persistWorkspaceProfile({ logoUrl: data.publicUrl, silent: true })
        if (ok) toast({ title: 'Da tai len va luu logo cho shop.' })
        else toast({ title: 'Da tai logo nhung chua luu duoc vao shop.', variant: 'destructive' })
      })
    } catch {
      toast({ title: 'Upload logo that bai.', variant: 'destructive' })
    } finally {
      setLogoUploading(false)
    }
  }

  const autoSaveLogoUrl = () => {
    if (!selectedPartnerId) return
    const logo = workspaceLogoUrl.trim()
    if (!logo) return
    startTransition(async () => {
      await persistWorkspaceProfile({ logoUrl: logo, silent: true })
    })
  }

  const openDeleteWorkspaceDialog = () => {
    if (!selectedPartnerId || selectedPartner?.purge_at) return
    setDeleteOtpStep('send')
    setDeleteOtpInput('')
    setDeleteDialogOpen(true)
  }

  const sendDeleteOtp = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await requestMessagingWorkspaceDeletionOtp(selectedPartnerId)
      if ('error' in res && res.error) {
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      toast({ title: t.deleteWorkspaceOtpSentToast })
      setDeleteOtpStep('confirm')
    })
  }

  const confirmDeleteWorkspaceWithOtp = () => {
    if (!selectedPartnerId) return
    const otp = deleteOtpInput.replace(/\D/g, '').trim()
    if (otp.length !== 6) {
      toast({ title: 'Nhap du 6 so OTP.', variant: 'destructive' })
      return
    }
    startTransition(async () => {
      const res = await confirmMessagingWorkspaceDeletionWithOtp(selectedPartnerId, otp)
      if ('error' in res && res.error) {
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      if ('purge_at' in res && res.purge_at) {
        setPartners((prev) =>
          prev.map((p) => (p.id === selectedPartnerId ? { ...p, purge_at: res.purge_at } : p))
        )
      }
      setDeleteDialogOpen(false)
      setDeleteOtpInput('')
      toast({
        title:
          'Da len lich xoa workspace. Shop khong nhan tin khach cho den khi hoan tat hoac ban huy lich.',
      })
      router.refresh()
    })
  }

  const cancelScheduledDeletion = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await cancelMessagingWorkspaceDeletionSchedule(selectedPartnerId)
      if ('error' in res && res.error) {
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      setPartners((prev) =>
        prev.map((p) => (p.id === selectedPartnerId ? { ...p, purge_at: null, deletion_requested_at: null } : p))
      )
      toast({ title: t.deleteWorkspaceScheduleCancelled })
      router.refresh()
    })
  }

  const saveFb = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        savePartnerFacebookChannel(selectedPartnerId, fbPageId, fbToken, fbVerify)
      )
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      toast({ title: t.saveOk })
      loadChannelStatus()
    })
  }

  const confirmFacebookPendingPage = () => {
    if (!selectedPartnerId || fbSelectedPageIds.length < 1 || fbPagePicking) return
    setFbPagePicking(true)
    void (async () => {
      try {
        const res = await fetch('/api/integrations/facebook/messenger/select-page', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            partnerId: selectedPartnerId,
            pageIds: fbSelectedPageIds,
          }),
        })
        const data = (await res.json().catch(() => null)) as {
          status?: string
          error?: string
          connected?: number
          warned?: number
          failed?: number
        } | null
        if (!res.ok) {
          toast({ title: data?.error || 'Khong luu duoc Facebook Page da chon.', variant: 'destructive' })
          return
        }
        const failed = Number(data?.failed || 0)
        const linked = Number(data?.connected || 0) + Number(data?.warned || 0)
        if (failed > 0) {
          toast({
            title: t.fbConnectPartial.replace('{ok}', String(linked)).replace('{fail}', String(failed)),
          })
          loadChannelStatus()
          return
        }
        if (data?.status === 'subscribed-warn') {
          toast({ title: 'Da luu Page token, nhung subscribe webhook chua thanh cong.' })
        } else {
          toast({ title: 'Da ket noi Facebook Page thanh cong.' })
        }
        setFbPagePickerOpen(false)
        setFbPendingPages([])
        setFbSelectedPageIds([])
        setFbPageQuery('')
        loadChannelStatus()
      } finally {
        setFbPagePicking(false)
      }
    })()
  }

  const unlinkFacebookPage = (pageId: string) => {
    if (!selectedPartnerId || pending) return
    startTransition(async () => {
      const res = await runWithStepUp(() => unlinkPartnerFacebookPage(selectedPartnerId, pageId))
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      toast({ title: t.saveOk })
      loadChannelStatus()
    })
  }

  const saveZl = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        savePartnerZaloChannel(selectedPartnerId, zaloSec, zaloTok)
      )
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      toast({ title: t.saveOk })
      loadChannelStatus()
    })
  }

  const saveMetaConsult = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        savePartnerMessagingFacebookMeta(selectedPartnerId, {
          pixelId: metaPixelId,
          capiToken: metaCapiToken,
        })
      )
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        if (res.error === 'INVALID_FACEBOOK_PIXEL_ID') {
          toast({ title: t.shopFacebookPixelInvalidToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      if ('pixelId' in res) setMetaPixelId(res.pixelId ?? '')
      setMetaCapiToken('')
      const snap = await getPartnerMessagingFacebookMeta(selectedPartnerId)
      if ('capiConfigured' in snap) setMetaCapiConfigured(Boolean(snap.capiConfigured))
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const saveShopGa4 = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await savePartnerMessagingGa4(selectedPartnerId, shopGa4MeasurementId)
      if ('error' in res && res.error) {
        if (res.error === 'INVALID_GA4_ID') {
          toast({ title: t.shopGa4InvalidIdToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      const nextId = shopGa4MeasurementId.trim() || null
      setPartners((prev) =>
        prev.map((p) => (p.id === selectedPartnerId ? { ...p, ga4_measurement_id: nextId } : p))
      )
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const saveGoogleAds = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await savePartnerMessagingGoogleAds(selectedPartnerId, googleAdsId)
      if ('error' in res && res.error) {
        if (res.error === 'INVALID_GOOGLE_ADS_ID') {
          toast({ title: t.shopGoogleAdsInvalidIdToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      const nextId = googleAdsId.trim().toUpperCase() || null
      setPartners((prev) =>
        prev.map((p) => (p.id === selectedPartnerId ? { ...p, google_ads_id: nextId } : p))
      )
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const saveGoogleCustomerReviews = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await savePartnerMessagingGoogleCustomerReviews(selectedPartnerId, gcrMerchantId)
      if ('error' in res && res.error) {
        if (res.error === 'INVALID_GCR_MERCHANT_ID') {
          toast({ title: t.shopGcrInvalidIdToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      const parsed = Number(gcrMerchantId.trim())
      const nextId = Number.isInteger(parsed) && parsed > 0 ? parsed : null
      setPartners((prev) =>
        prev.map((p) =>
          p.id === selectedPartnerId ? { ...p, google_customer_reviews_merchant_id: nextId } : p
        )
      )
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const saveTiktokPixel = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await savePartnerMessagingTiktokPixel(selectedPartnerId, tiktokPixelId)
      if ('error' in res && res.error) {
        if (res.error === 'INVALID_TIKTOK_PIXEL_ID') {
          toast({ title: t.shopTiktokPixelInvalidIdToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      const nextId = tiktokPixelId.trim() || null
      setPartners((prev) =>
        prev.map((p) => (p.id === selectedPartnerId ? { ...p, tiktok_pixel_id: nextId } : p))
      )
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const saveGtmContainer = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await savePartnerMessagingGtmContainer(selectedPartnerId, gtmContainerId)
      if ('error' in res && res.error) {
        if (res.error === 'INVALID_GTM_CONTAINER_ID') {
          toast({ title: t.shopGtmContainerInvalidIdToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      const nextId = gtmContainerId.trim() || null
      setPartners((prev) =>
        prev.map((p) => (p.id === selectedPartnerId ? { ...p, gtm_container_id: nextId } : p))
      )
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const saveShopTrackingExtras = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const run = () =>
        savePartnerMessagingShopTrackingExtras(selectedPartnerId, {
          adsConversionPdp,
          adsConversionAddToCart,
          adsConversionBeginCheckout,
          adsConversionDepositPage,
          adsConversionPurchase,
          googleSearchConsoleVerify: searchConsoleVerify,
          googleMerchantCenterVerify: merchantCenterVerify,
          facebookDomainVerification: facebookDomainVerify,
          customEmbedHeadHtml,
          customEmbedBodyOpenHtml,
          customEmbedBodyCloseHtml,
          facebookChatPageId,
          zaloOaId,
          zaloPersonalUrl,
          zaloOpen,
          zaloFloatEnabled,
          zaloCustomHtml,
          tiktokEventsApiToken,
        })
      const res = tiktokEventsApiToken.trim() ? await runWithStepUp(run) : await run()
      if ('error' in res && res.error) {
        if (isStepUpRequiredError(res)) return
        if (res.error === 'INVALID_ADS_CONVERSION_LABEL') {
          toast({ title: t.shopAdsConversionInvalidToast, variant: 'destructive' })
          return
        }
        if (res.error === 'INVALID_VERIFY_TOKEN') {
          toast({ title: t.shopVerifyInvalidToast, variant: 'destructive' })
          return
        }
        if (res.error === 'INVALID_CHAT_WIDGET') {
          toast({ title: t.shopChatWidgetsInvalidToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      setTiktokEventsApiToken('')
      if (tiktokEventsApiToken.trim()) setTiktokEventsApiConfigured(true)
      setSearchConsoleVerify(normalizeGoogleSearchConsoleVerify(searchConsoleVerify) ?? '')
      setMerchantCenterVerify(normalizeGoogleMerchantCenterVerify(merchantCenterVerify) ?? '')
      setFacebookDomainVerify(normalizeFacebookDomainVerification(facebookDomainVerify) ?? '')
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const saveDefaultCurrency = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await savePartnerMessagingDefaultCurrency(selectedPartnerId, defaultCurrency)
      if ('error' in res && res.error) {
        if (res.error === 'INVALID_CURRENCY') {
          toast({ title: t.shopDefaultCurrencyInvalidToast, variant: 'destructive' })
          return
        }
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      setPartners((prev) =>
        prev.map((p) =>
          p.id === selectedPartnerId ? { ...p, default_currency: defaultCurrency.toUpperCase() } : p
        )
      )
      toast({ title: t.saveOk })
      router.refresh()
    })
  }

  const copyCatalogFeedUrl = useCallback(
    (url: string, copiedToast: string) => {
      if (!url) return
      void navigator.clipboard.writeText(url).then(() => {
        toast({ title: copiedToast })
      })
    },
    [toast]
  )
  const copyFacebookCatalogFeedUrl = useCallback(() => {
    copyCatalogFeedUrl(facebookCatalogFeedUrl, t.facebookCatalogFeedCopiedToast)
  }, [copyCatalogFeedUrl, facebookCatalogFeedUrl, t.facebookCatalogFeedCopiedToast])
  const copyGoogleMerchantCatalogFeedUrl = useCallback(() => {
    copyCatalogFeedUrl(googleMerchantCatalogFeedUrl, t.googleMerchantCatalogFeedCopiedToast)
  }, [copyCatalogFeedUrl, googleMerchantCatalogFeedUrl, t.googleMerchantCatalogFeedCopiedToast])
  const copyTiktokCatalogFeedUrl = useCallback(() => {
    copyCatalogFeedUrl(tiktokCatalogFeedUrl, t.tiktokCatalogFeedCopiedToast)
  }, [copyCatalogFeedUrl, tiktokCatalogFeedUrl, t.tiktokCatalogFeedCopiedToast])

  const paymentSnapshot = useCallback(
    (partnerId: string, secretOverride?: string) =>
      JSON.stringify({
        partnerId,
        bankName: paymentBankName,
        accountNumber: paymentAccountNumber,
        accountHolder: paymentAccountHolder,
        notifyEmail: paymentNotifyEmail,
        defaultDepositPercent: Math.max(0, Math.min(100, Math.round(Number(paymentDepositPercent) || 0))),
        defaultDepositMode: paymentDepositMode,
        defaultDepositAmount: Math.max(0, Math.round(Number(paymentDepositAmount) || 0)),
        highUnitPriceDepositThresholdVnd: Math.max(0, Math.round(Number(paymentHighUnitPriceThreshold) || 0)),
        highUnitPriceMinDepositPercent: Math.max(0, Math.min(100, Math.round(Number(paymentHighUnitPriceMinPercent) || 0))),
        minDepositAmountVnd: Math.max(100000, Math.round(Number(paymentMinDepositAmount) || 0)),
        requirePaymentProof: paymentRequireProof,
        sepayEnabled: paymentSePayEnabled,
        sepayBankCode: paymentSePayBankCode,
        sepayAccountNumber: paymentSePayAccountNumber,
        sepayQrTemplate: paymentSePayQrTemplate,
        sepayWebhookToken: paymentSePayWebhookToken,
        sepaySecretKey: secretOverride !== undefined ? secretOverride : paymentSePaySecretKey,
        shippingFeeAmount: Math.max(0, Math.round(Number(paymentShippingFeeAmount) || 0)),
        shippingFreeThresholdAmount:
          paymentShippingFreeThreshold.trim() === '' ? null : Math.max(0, Math.round(Number(paymentShippingFreeThreshold) || 0)),
        ewalletEnabled: paymentEwalletEnabled,
        ewalletProviderLabel: paymentEwalletProviderLabel,
        ewalletAccountName: paymentEwalletAccountName,
        ewalletAccountNumber: paymentEwalletAccountNumber,
        ewalletQrUrl: paymentEwalletQrUrl,
        shippingCarrierLabel: paymentShippingCarrierLabel,
      }),
    [
      paymentAccountHolder,
      paymentAccountNumber,
      paymentBankName,
      paymentDepositAmount,
      paymentDepositMode,
      paymentDepositPercent,
      paymentHighUnitPriceMinPercent,
      paymentHighUnitPriceThreshold,
      paymentMinDepositAmount,
      paymentNotifyEmail,
      paymentRequireProof,
      paymentSePayAccountNumber,
      paymentSePayBankCode,
      paymentSePayEnabled,
      paymentSePayQrTemplate,
      paymentSePaySecretKey,
      paymentSePayWebhookToken,
      paymentShippingFeeAmount,
      paymentShippingFreeThreshold,
      paymentEwalletEnabled,
      paymentEwalletProviderLabel,
      paymentEwalletAccountName,
      paymentEwalletAccountNumber,
      paymentEwalletQrUrl,
      paymentShippingCarrierLabel,
    ]
  )

  const persistPaymentSettings = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!selectedPartnerId) return
      const res = await runWithStepUp(() =>
        saveMessagingWorkspacePaymentSettings({
          partnerId: selectedPartnerId,
          bankName: paymentBankName,
          bankBin: '',
          accountNumber: paymentAccountNumber,
          accountHolder: paymentAccountHolder,
          defaultDepositPercent: Math.max(0, Math.min(100, Math.round(Number(paymentDepositPercent) || 0))),
          defaultDepositMode: paymentDepositMode,
          defaultDepositAmount: Math.max(0, Math.round(Number(paymentDepositAmount) || 0)),
          highUnitPriceDepositThresholdVnd: Math.max(0, Math.round(Number(paymentHighUnitPriceThreshold) || 0)),
          highUnitPriceMinDepositPercent: Math.max(
            0,
            Math.min(100, Math.round(Number(paymentHighUnitPriceMinPercent) || 0))
          ),
          minDepositAmountVnd: Math.max(100000, Math.round(Number(paymentMinDepositAmount) || 0)),
          notifyEmail: paymentNotifyEmail,
          requirePaymentProof: paymentRequireProof,
          sepayEnabled: paymentSePayEnabled,
          sepayBankCode: paymentSePayBankCode,
          sepayAccountNumber: paymentSePayAccountNumber,
          sepayQrTemplate: paymentSePayQrTemplate,
          sepayWebhookToken: paymentSePayWebhookToken,
          sepaySecretKey: paymentSePaySecretKey,
          shippingFeeAmount: Math.max(0, Math.round(Number(paymentShippingFeeAmount) || 0)),
          shippingFreeThresholdAmount:
            paymentShippingFreeThreshold.trim() === '' ? null : Math.max(0, Math.round(Number(paymentShippingFreeThreshold) || 0)),
          ewalletEnabled: paymentEwalletEnabled,
          ewalletProviderLabel: paymentEwalletProviderLabel,
          ewalletAccountName: paymentEwalletAccountName,
          ewalletAccountNumber: paymentEwalletAccountNumber,
          ewalletQrUrl: paymentEwalletQrUrl,
          shippingCarrierLabel: paymentShippingCarrierLabel,
        })
      )
      if ('error' in res && res.error) {
        setPaymentAutoSaveStatus('error')
        if (!opts?.silent && !isStepUpRequiredError(res)) toast({ title: res.error, variant: 'destructive' })
        if (isStepUpRequiredError(res) && !opts?.silent) setPaymentAutoSaveStatus('error')
        return
      }
      const savedSecret = paymentSePaySecretKey.trim()
      if (savedSecret) {
        setPaymentSePaySecretConfigured(true)
        setPaymentSePaySecretLast4(savedSecret.slice(-4))
        setPaymentSePaySecretKey('')
      }
      paymentLastSavedSnapshotRef.current = paymentSnapshot(selectedPartnerId, '')
      setPaymentAutoSaveStatus('saved')
      if (!opts?.silent) toast({ title: 'Da luu cai dat thanh toan.' })
    },
    [
      paymentAccountHolder,
      paymentAccountNumber,
      paymentBankName,
      paymentDepositAmount,
      paymentDepositMode,
      paymentDepositPercent,
      paymentHighUnitPriceMinPercent,
      paymentHighUnitPriceThreshold,
      paymentMinDepositAmount,
      paymentNotifyEmail,
      paymentRequireProof,
      paymentSePayAccountNumber,
      paymentSePayBankCode,
      paymentSePayEnabled,
      paymentSePayQrTemplate,
      paymentSePaySecretKey,
      paymentSePayWebhookToken,
      paymentShippingFeeAmount,
      paymentShippingFreeThreshold,
      paymentEwalletEnabled,
      paymentEwalletProviderLabel,
      paymentEwalletAccountName,
      paymentEwalletAccountNumber,
      paymentEwalletQrUrl,
      paymentShippingCarrierLabel,
      paymentSnapshot,
      runWithStepUp,
      selectedPartnerId,
      toast,
    ]
  )

  const savePaymentSettings = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      await persistPaymentSettings()
    })
  }

  const updateLoyaltyTier = (idx: number, patch: Partial<LoyaltyTierDraft>) => {
    setLoyaltyTiers((rows) => rows.map((row, i) => (i === idx ? { ...row, ...patch } : row)))
  }

  const addLoyaltyTier = () => {
    setLoyaltyTiers((rows) => [
      ...rows,
      {
        tierCode: `L${rows.length + 1}`,
        tierName: `L${rows.length + 1}`,
        minSpend6Months: '0',
        discountPercent: '0',
        sortOrder: rows.length,
        isActive: true,
      },
    ])
  }

  const saveLoyaltySettings = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await saveMessagingWorkspaceLoyaltySettings({
        partnerId: selectedPartnerId,
        enabled: loyaltyEnabled,
        spendWindowDays: Math.max(30, Math.min(730, Math.floor(Number(loyaltySpendWindowDays) || 180))),
        maxTotalDiscountPercent: Math.max(0, Math.min(100, Number(loyaltyMaxTotalDiscountPercent) || 0)),
        tiers: loyaltyTiers.map((tier, idx) => ({
          id: tier.id ?? null,
          tierCode: tier.tierCode,
          tierName: tier.tierName,
          minSpend6Months: Math.max(0, Math.round(Number(tier.minSpend6Months) || 0)),
          discountPercent: Math.max(0, Math.min(100, Number(tier.discountPercent) || 0)),
          sortOrder: idx,
          isActive: tier.isActive !== false,
        })),
      })
      if ('error' in res && res.error) {
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      toast({ title: 'Đã lưu cấu hình hạng thành viên.' })
      router.refresh()
    })
  }

  const saveGoogleSheetsSettings = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        saveMessagingWorkspaceGoogleSheetsSettings({
          partnerId: selectedPartnerId,
          enabled: gsEnabled,
          spreadsheetIdOrUrl: gsSpreadsheetId,
          sheetName: gsSheetName,
          ...(gsServiceAccountJsonDraft.trim()
            ? { serviceAccountJson: gsServiceAccountJsonDraft }
            : {}),
        })
      )
      if ('error' in res && res.error) {
        if (!isStepUpRequiredError(res)) toast({ title: res.error, variant: 'destructive' })
        return
      }
      setGsServiceAccountJsonDraft('')
      toast({ title: t.saveOk })
      router.refresh()
      const snap = await getMessagingWorkspaceGoogleSheetsSettings(selectedPartnerId)
      if ('settings' in snap && snap.settings) {
        setGsHasServiceAccount(Boolean(snap.hasServiceAccount))
        setGsServerFallback(Boolean(snap.serverFallbackAvailable))
        setGsSyncCredentialsReady(Boolean(snap.syncCredentialsReady))
      }
    })
  }

  const clearGoogleSheetsServiceAccount = () => {
    if (!selectedPartnerId) return
    startTransition(async () => {
      const res = await runWithStepUp(() =>
        saveMessagingWorkspaceGoogleSheetsSettings({
          partnerId: selectedPartnerId,
          enabled: gsEnabled,
          spreadsheetIdOrUrl: gsSpreadsheetId,
          sheetName: gsSheetName,
          clearServiceAccountJson: true,
        })
      )
      if ('error' in res && res.error) {
        if (!isStepUpRequiredError(res)) toast({ title: res.error, variant: 'destructive' })
        return
      }
      setGsServiceAccountJsonDraft('')
      toast({ title: t.saveOk })
      router.refresh()
      const snap = await getMessagingWorkspaceGoogleSheetsSettings(selectedPartnerId)
      if ('settings' in snap && snap.settings) {
        setGsHasServiceAccount(Boolean(snap.hasServiceAccount))
        setGsServerFallback(Boolean(snap.serverFallbackAvailable))
        setGsSyncCredentialsReady(Boolean(snap.syncCredentialsReady))
      }
    })
  }

  useEffect(() => {
    if (activeSection !== 'payment') return
    if (!selectedPartnerId || !isOwnerSelected || paymentHydratingRef.current) return
    const nextSnapshot = paymentSnapshot(selectedPartnerId)
    if (nextSnapshot === paymentLastSavedSnapshotRef.current) return
    if (paymentAutoSaveTimerRef.current) clearTimeout(paymentAutoSaveTimerRef.current)
    setPaymentAutoSaveStatus('saving')
    paymentAutoSaveTimerRef.current = setTimeout(() => {
      void persistPaymentSettings({ silent: true })
    }, 900)
    return () => {
      if (paymentAutoSaveTimerRef.current) clearTimeout(paymentAutoSaveTimerRef.current)
    }
  }, [activeSection, isOwnerSelected, paymentSnapshot, persistPaymentSettings, selectedPartnerId])

  useEffect(() => {
    return () => {
      if (paymentAutoSaveTimerRef.current) clearTimeout(paymentAutoSaveTimerRef.current)
    }
  }, [])

  const copySePayWebhookUrl = async () => {
    if (!paymentSePayWebhookUrl) return
    try {
      await navigator.clipboard.writeText(paymentSePayWebhookUrl)
      toast({ title: 'Đã copy webhook URL.' })
    } catch {
      toast({ title: 'Không copy được webhook URL.', variant: 'destructive' })
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <Dialog open={fbPagePickerOpen} onOpenChange={setFbPagePickerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.fbPickPagesTitle}</DialogTitle>
            <DialogDescription>{t.fbPickPagesDesc}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              className="h-9 text-sm"
              value={fbPageQuery}
              onChange={(e) => setFbPageQuery(e.target.value)}
              placeholder={t.fbPickPagesSearch}
            />
            {fbPendingPages.length > 1 ? (
              <label className="flex items-center gap-2 text-xs font-medium">
                <Checkbox
                  checked={fbFilteredAllSelected}
                  onCheckedChange={(checked) => {
                    const ids = fbPendingFiltered.map((page) => page.id)
                    setFbSelectedPageIds((prev) => {
                      if (checked === true) return [...new Set([...prev, ...ids])]
                      return prev.filter((id) => !ids.includes(id))
                    })
                  }}
                />
                {t.fbPickPagesSelectAll}
              </label>
            ) : null}
            <div className="max-h-80 space-y-1 overflow-y-auto rounded-md border border-border/70 p-1">
              {fbPendingFiltered.length < 1 ? (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t.fbPickPagesEmpty}</p>
              ) : (
                fbPendingFiltered.map((page) => {
                  const checked = fbSelectedPageIds.includes(page.id)
                  return (
                    <label
                      key={page.id}
                      className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/60"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(next) => {
                          setFbSelectedPageIds((prev) =>
                            next === true ? [...new Set([...prev, page.id])] : prev.filter((id) => id !== page.id)
                          )
                        }}
                      />
                      {page.pictureUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={page.pictureUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1877F2] text-sm font-semibold text-white">
                          {(page.name || 'F').slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{page.name || page.id}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{page.id}</span>
                      </span>
                    </label>
                  )
                })
              )}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFbPagePickerOpen(false)
                setFbPendingPages([])
                setFbSelectedPageIds([])
                setFbPageQuery('')
              }}
              disabled={fbPagePicking}
            >
              {t.fbPickPagesLater}
            </Button>
            <Button
              type="button"
              onClick={confirmFacebookPendingPage}
              disabled={fbPagePicking || fbSelectedPageIds.length < 1}
            >
              {fbPagePicking
                ? t.fbPickPagesConnecting
                : `${t.fbPickPagesConnect}${fbSelectedPageIds.length > 0 ? ` (${fbSelectedPageIds.length})` : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.deleteWorkspaceButton}</DialogTitle>
            <DialogDescription className="text-left">{t.deleteWorkspaceOtpIntro}</DialogDescription>
          </DialogHeader>
          {deleteOtpStep === 'send' ? (
            <DialogFooter className="gap-2 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                {t.cancelAddWorkspace}
              </Button>
              <Button type="button" onClick={sendDeleteOtp} disabled={pending}>
                {t.deleteWorkspaceOtpSend}
              </Button>
            </DialogFooter>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium" htmlFor="ws-del-otp-settings">
                  {t.deleteWorkspaceOtpLabel}
                </label>
                <Input
                  id="ws-del-otp-settings"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={deleteOtpInput}
                  onChange={(e) => setDeleteOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                />
              </div>
              <DialogFooter className="gap-2 sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setDeleteOtpStep('send')}>
                  {t.deleteWorkspaceOtpSend}
                </Button>
                <Button type="button" variant="destructive" onClick={confirmDeleteWorkspaceWithOtp} disabled={pending}>
                  {t.deleteWorkspaceOtpConfirm}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <header className="sticky top-[var(--site-header-height,3rem)] z-40 flex items-center gap-2 rounded-xl border border-border/70 bg-card/95 px-3 py-2 shadow-sm backdrop-blur-md sm:px-4 md:top-[var(--site-header-height,3.5rem)] lg:h-14">
        {partners.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 shrink-0 lg:hidden"
            aria-label={dict.menu.openMenu}
            aria-expanded={mobileNavOpen}
            aria-controls="shop-admin-sidebar"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="h-5 w-5" aria-hidden />
          </Button>
        ) : null}
        <h1 className="flex min-w-0 shrink-0 items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
          <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400 sm:flex">
            <Settings className="h-4 w-4" aria-hidden />
          </span>
          <span className="truncate leading-snug">{t.messagingSettingsPageTitle}</span>
        </h1>
        {partners.length > 0 ? (
          <Select
            value={selectedPartnerId ?? undefined}
            onValueChange={(v) => setSelectedPartnerAndPersist(v)}
          >
            <SelectTrigger
              className="h-8 min-w-0 max-w-[16rem] flex-1 bg-background text-sm sm:max-w-xs"
              aria-label={t.settingsHeaderShopSelect}
            >
              <SelectValue placeholder={t.settingsHeaderShopSelect} />
            </SelectTrigger>
            <SelectContent>
              {partners.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.display_name} ({p.industry_key || 'fashion'})
                  {p.dashboard_access === 'staff' ? ` — ${t.badgeStaffWorkspace}` : ''}
                  {p.purge_at ? ' — chờ xóa' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={refreshPartners}
            disabled={pending}
            aria-label={t.refresh}
            title={t.refresh}
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
          </Button>
          {selectedPartnerId && partnerCanAnyWebsite(selectedPartner) ? (
            websiteLoading ? (
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-2.5" disabled>
                <Globe className="h-3.5 w-3.5 animate-pulse" aria-hidden />
                <span className="hidden sm:inline">…</span>
              </Button>
            ) : websitePublicUrl ? (
              <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 px-2.5">
                <a href={websitePublicUrl} target="_blank" rel="noopener noreferrer">
                  <Globe className="h-3.5 w-3.5" aria-hidden />
                  <span className="hidden sm:inline">{t.settingsOpenWebsiteButton}</span>
                  <ExternalLink className="h-3 w-3 opacity-70" aria-hidden />
                </a>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5"
                onClick={() => selectSettingsSection('partner-website-editor')}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden />
                <span className="hidden sm:inline">
                  {websiteHasProject ? t.settingsManageWebsiteButton : t.settingsCreateWebsiteButton}
                </span>
              </Button>
            )
          ) : null}
          <div className="hidden lg:flex lg:items-center lg:gap-2">
            <MessagingDashboardNavLinks
              inboxLabel={t.goToInbox}
              settingsLabel={t.messagingSettingsLink}
              ordersLabel={t.messagingOrdersLink}
              analyticsLabel={t.messagingAnalyticsLink}
              active="settings"
              partnerId={selectedPartnerId ?? undefined}
            />
            <Button variant="outline" size="sm" className="h-8" asChild>
              <Link href="/dashboard">{dict.menu.dashboard}</Link>
            </Button>
          </div>
        </div>
      </header>

      {partners.length === 0 ? (
        <>
        <Card className="border-violet-200/80 bg-violet-50/50 shadow-sm dark:border-violet-900/50 dark:bg-violet-950/25">
          <CardHeader className="px-4 py-3 pb-2">
            <CardTitle className="text-base">{t.customerCareShopSetupGuideTitle}</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
              {t.customerCareShopSetupGuideBody}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70 shadow-sm">
          <CardHeader className="px-4 py-3 pb-2">
            <CardTitle className="text-base">{t.createWorkspace}</CardTitle>
            <CardDescription className="text-xs">{t.cardDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 px-4 pb-4 pt-0">
            <div className="space-y-2">
              <Label htmlFor="ws-name-settings">{t.workspaceNameLabel}</Label>
              <Input
                id="ws-name-settings"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder={t.workspaceNameLabel}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ws-brand-settings">Ten thuong hieu</Label>
              <Input
                id="ws-brand-settings"
                value={workspaceBrandName}
                onChange={(e) => setWorkspaceBrandName(e.target.value)}
                placeholder="Ten thuong hieu"
              />
            </div>
            <div className="space-y-2">
              <Label>Nganh hang</Label>
              <Select value={industrySelectValue(workspaceIndustry)} onValueChange={(v) => setWorkspaceIndustry(v as typeof workspaceIndustry)}>
                <SelectTrigger className="h-10 w-full bg-background">
                  <SelectValue placeholder="Nganh hang" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRY_OPTIONS.map((it) => (
                    <SelectItem key={it.value} value={it.value}>
                      {it.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ws-logo-settings">Logo URL</Label>
              <Input
                id="ws-logo-settings"
                value={workspaceLogoUrl}
                onChange={(e) => setWorkspaceLogoUrl(e.target.value)}
                onBlur={autoSaveLogoUrl}
                placeholder="https://..."
              />
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" aria-hidden />
                  {logoUploading ? 'Dang tai logo...' : 'Upload anh logo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={logoUploading || !selectedPartnerId}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      e.currentTarget.value = ''
                      if (f) void uploadLogoFile(f)
                    }}
                  />
                </label>
                <p className="text-[11px] text-muted-foreground">Nhap link hoac upload file anh deu duoc.</p>
              </div>
            </div>
            <Button type="button" onClick={createWs} disabled={pending || !workspaceName.trim()}>
              {t.createButton}
            </Button>
          </CardContent>
        </Card>
        </>
      ) : (
        <>
        {mobileNavOpen ? (
          <button
            type="button"
            className="fixed inset-0 z-[70] m-0 bg-black/45 backdrop-blur-[1px] lg:hidden"
            aria-label={t.settingsCloseSidebar}
            onClick={() => setMobileNavOpen(false)}
          />
        ) : null}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-3">
          <aside
            id="shop-admin-sidebar"
            className={cn(
              'fixed inset-y-0 left-0 z-[80] flex h-[100svh] max-h-[100svh] w-[min(18.5rem,calc(100vw-2.5rem))] flex-col overflow-hidden border-white/10 shadow-xl transition-transform duration-200 ease-out',
              'lg:sticky lg:inset-auto lg:left-auto lg:top-[calc(var(--site-header-height,3.5rem)+4.25rem)] lg:z-20 lg:h-auto lg:max-h-[calc(100dvh-var(--site-header-height,3.5rem)-5.25rem)] lg:shrink-0 lg:self-start lg:translate-x-0 lg:rounded-xl lg:border lg:border-border/70 lg:shadow-none',
              mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
              SETTINGS_SIDEBAR_SURFACE,
              activeSection === 'partner-website-editor' ? 'lg:w-48' : 'lg:w-56 xl:w-60'
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-3 lg:px-2 lg:py-2">
              <p className="min-w-0 truncate text-base font-bold text-white lg:px-2 lg:text-[11px] lg:font-semibold lg:uppercase lg:tracking-wide lg:text-white/70">
                {t.settingsSidebarTitle}
              </p>
              <button
                type="button"
                className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white lg:hidden"
                aria-label={t.settingsCloseSidebar}
                onClick={() => setMobileNavOpen(false)}
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <nav
              className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-2 py-3 pb-6 lg:py-2 lg:pb-4"
              aria-label={t.settingsSidebarTitle}
            >
              {sidebarGroups.map((group) => {
                const items = group.items.filter((item) => item.visible)
                if (items.length === 0) return null
                return (
                  <div key={group.id} className="mb-3 last:mb-1">
                    <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/55">
                      {group.title}
                    </p>
                    <div className="flex flex-col gap-0.5">
                      {items.map((item) => {
                        const NavIcon = item.icon
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              selectSettingsSection(item.id)
                              setMobileNavOpen(false)
                            }}
                            className={settingsSidebarNavItemClass(activeSection === item.id)}
                            aria-current={activeSection === item.id ? 'page' : undefined}
                          >
                            <NavIcon className="h-4 w-4 shrink-0" aria-hidden />
                            <span className="truncate">{item.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </nav>
            <div className="shrink-0 space-y-0.5 border-t border-white/10 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
              <Link
                href={`/dashboard/messaging/inbox${selectedPartnerId ? `?partner=${encodeURIComponent(selectedPartnerId)}` : ''}`}
                onClick={() => setMobileNavOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm text-white/90 hover:bg-white/10 hover:text-white"
              >
                {t.goToInbox}
              </Link>
              <Link
                href={`/dashboard/messaging/analytics${selectedPartnerId ? `?partner=${encodeURIComponent(selectedPartnerId)}` : ''}`}
                onClick={() => setMobileNavOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm text-white/90 hover:bg-white/10 hover:text-white"
              >
                {t.messagingAnalyticsLink}
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMobileNavOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm text-white/90 hover:bg-white/10 hover:text-white"
              >
                {dict.menu.dashboard}
              </Link>
            </div>
          </aside>
          <div
            className={cn(
              'min-w-0 flex-1 rounded-xl border border-border/70 bg-white dark:bg-zinc-950',
              activeSection === 'partner-website-editor'
                ? 'flex min-h-0 flex-col p-2 sm:p-3'
                : activeSection === 'hub-orders' || activeSection === 'hub-profit' || activeSection === 'hub-ship-queue' || activeSection === 'hub-ems'
                  ? 'min-w-0 overflow-x-hidden p-3 sm:p-4 lg:p-5'
                  : 'p-3 sm:p-4 lg:p-5'
            )}
          >
          {(MESSAGING_SETTINGS_SECTION_IDS as readonly string[]).includes(activeSection) ? (
            <SettingsDataRoleLegend copy={roleCopy} />
          ) : null}
          {activeSection === 'go-live' && selectedPartnerId ? (
          <SettingsBlock
            id="messaging-go-live"
            icon={ListChecks}
            title={t.settingsNavGoLive}
            description={t.settingsNavGoLiveDesc}
          >
            <PartnerShopGoLivePanel
              partnerId={selectedPartnerId}
              locale={locale}
              onOpenSection={(sectionId) => {
                if (isKnownSettingsPageSectionId(sectionId)) selectSettingsSection(sectionId)
              }}
            />
          </SettingsBlock>
          ) : null}

          {activeSection === 'isolation' && selectedPartnerId ? (
          <SettingsBlock
            id="messaging-isolation"
            icon={ShieldCheck}
            title={t.settingsNavIsolation}
            description={t.settingsNavIsolationDesc}
          >
            <PartnerShopIsolationPanel
              partnerId={selectedPartnerId}
              locale={locale}
              onOpenSection={(sectionId) => {
                if (isKnownSettingsPageSectionId(sectionId)) selectSettingsSection(sectionId)
              }}
            />
          </SettingsBlock>
          ) : null}

          {activeSection === 'workspace' ? (
          <SettingsBlock
            id="messaging-workspace"
            icon={Building2}
            title={t.settingsNavWorkspace}
            description={t.cardDescription}
          >
            {selectedPartner?.purge_at ? (
              <div className="rounded-lg border border-amber-500/50 bg-amber-50/90 px-3 py-2 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex-1">{t.deleteWorkspaceScheduledBanner}</p>
                  {isOwnerSelected ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0 border-amber-700/40"
                      onClick={cancelScheduledDeletion}
                      disabled={pending}
                    >
                      {t.deleteWorkspaceCancelSchedule}
                    </Button>
                  ) : (
                    <p className="max-w-[16rem] text-[11px] text-muted-foreground sm:text-xs">{t.teamStaffRestrictedNote}</p>
                  )}
                </div>
              </div>
            ) : null}

            <Card className="border-border/70 shadow-sm">
              <CardContent className="flex flex-col gap-3 px-4 py-3">
                <Select
                  value={selectedPartnerId ?? undefined}
                  onValueChange={(v) => setSelectedPartnerAndPersist(v)}
                >
                  <SelectTrigger className="h-10 w-full bg-background">
                    <SelectValue placeholder={t.workspaceLabel} />
                  </SelectTrigger>
                  <SelectContent>
                    {partners.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.display_name} ({p.industry_key || 'fashion'})
                        {p.dashboard_access === 'staff' ? ` — ${t.badgeStaffWorkspace}` : ''}
                        {p.purge_at ? ' — chờ xóa' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedPartner?.dashboard_access === 'staff' ? (
                  <p className="text-xs text-muted-foreground">{t.teamStaffRestrictedNote}</p>
                ) : null}
                {isOwnerSelected ? (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => setShowAddWorkspace((v) => !v)}>
                      {t.addAnotherWorkspace}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={openDeleteWorkspaceDialog}
                      disabled={pending || !selectedPartnerId || Boolean(selectedPartner?.purge_at)}
                      className="gap-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      {t.deleteWorkspaceButton}
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {isOwnerSelected && selectedPartnerId ? (
              <Card className="border-border/70 shadow-sm">
                <CardHeader className="px-4 py-3 pb-2">
                  <CardTitle className="text-sm font-medium">{t.teamStaffSectionTitle}</CardTitle>
                  <CardDescription className="text-xs">{t.teamStaffSectionHint}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 px-4 pb-4 pt-0">
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[12rem] flex-1 space-y-1.5">
                      <Label htmlFor="staff-invite-email">{t.teamInviteEmailLabel}</Label>
                      <Input
                        id="staff-invite-email"
                        type="email"
                        autoComplete="email"
                        value={staffInviteEmail}
                        onChange={(e) => setStaffInviteEmail(e.target.value)}
                        placeholder={t.teamInviteEmailPlaceholder}
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={inviteStaffByEmailAction}
                      disabled={pending || !staffInviteEmail.trim()}
                      className="shrink-0"
                    >
                      {t.teamInviteButton}
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">{t.teamStaffListTitle}</p>
                    {staffRows.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">—</p>
                    ) : (
                      staffRows.map((sm) => (
                        <div key={sm.id} className="rounded-md border border-border/70 p-3">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <p className="break-all font-mono text-xs">{sm.member_email ?? sm.member_user_id}</p>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => removeStaffMember(sm.member_user_id)}
                            >
                              {t.teamRemoveMember}
                            </Button>
                          </div>
                          <div className="space-y-3">
                            {staffPermGroups.map((group) => (
                              <div key={group.title}>
                                {group.items.length > 1 || group.items[0]?.label !== group.title ? (
                                  <p className="mb-1 text-[11px] font-medium text-foreground">{group.title}</p>
                                ) : null}
                                <div className="grid gap-1.5 sm:grid-cols-2">
                                  {group.items.map((item) => (
                                    <label
                                      key={item.key}
                                      className="flex items-center gap-2 text-[11px] text-muted-foreground"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={Boolean(
                                          staffDraftPerm[sm.member_user_id]?.[item.key] ?? sm.permissions[item.key]
                                        )}
                                        onChange={(e) =>
                                          toggleStaffDraftPerm(sm.member_user_id, item.key, e.target.checked)
                                        }
                                      />
                                      <span>{item.label}</span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="mt-2"
                            onClick={() => saveStaffPermissionsForMember(sm.member_user_id)}
                            disabled={pending}
                          >
                            {t.teamSavePermissions}
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : null}

          {isOwnerSelected && showAddWorkspace ? (
            <Card className="border-dashed border-violet-300/60 bg-violet-50/20 dark:border-violet-800/50 dark:bg-violet-950/10">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm">{t.addAnotherWorkspace}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <div className="space-y-2">
                  <Label htmlFor="ws-name-extra">{t.workspaceNameLabel}</Label>
                  <Input
                    id="ws-name-extra"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder={t.workspaceNameLabel}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ws-brand-extra">Ten thuong hieu</Label>
                  <Input
                    id="ws-brand-extra"
                    value={workspaceBrandName}
                    onChange={(e) => setWorkspaceBrandName(e.target.value)}
                    placeholder="Ten thuong hieu"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nganh hang</Label>
                  <Select value={industrySelectValue(workspaceIndustry)} onValueChange={(v) => setWorkspaceIndustry(v as typeof workspaceIndustry)}>
                    <SelectTrigger className="h-10 w-full bg-background">
                      <SelectValue placeholder="Nganh hang" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDUSTRY_OPTIONS.map((it) => (
                        <SelectItem key={it.value} value={it.value}>
                          {it.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ws-logo-extra">Logo URL</Label>
                  <Input
                    id="ws-logo-extra"
                    value={workspaceLogoUrl}
                    onChange={(e) => setWorkspaceLogoUrl(e.target.value)}
                    onBlur={autoSaveLogoUrl}
                    placeholder="https://..."
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                      <Upload className="h-3.5 w-3.5" aria-hidden />
                      {logoUploading ? 'Dang tai logo...' : 'Upload anh logo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={logoUploading || !selectedPartnerId}
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          e.currentTarget.value = ''
                          if (f) void uploadLogoFile(f)
                        }}
                      />
                    </label>
                    <p className="text-[11px] text-muted-foreground">Nhap link hoac upload file anh deu duoc.</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={createWs} disabled={pending || !workspaceName.trim() || !workspaceBrandName.trim()}>
                    {t.createButton}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddWorkspace(false)}>
                    {t.cancelAddWorkspace}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
          </SettingsBlock>
          ) : null}

          {activeSection === 'brand' && selectedPartnerId && partnerAllowsPerm(selectedPartner, 'workspace_branding') ? (
            <SettingsBlock
              id="messaging-brand"
              icon={Palette}
              title={t.teamPermWorkspaceBranding}
              description={t.settingsNavBrandDesc}
            >
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Chi tiết shop</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="ws-name-main">{t.workspaceNameLabel}</Label>
                    <Input
                      id="ws-name-main"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder={t.workspaceNameLabel}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ws-brand-main">Ten thuong hieu</Label>
                    <Input
                      id="ws-brand-main"
                      value={workspaceBrandName}
                      onChange={(e) => setWorkspaceBrandName(e.target.value)}
                      placeholder="Ten thuong hieu"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Nganh hang</Label>
                    <Select value={industrySelectValue(workspaceIndustry)} onValueChange={(v) => setWorkspaceIndustry(v as typeof workspaceIndustry)}>
                      <SelectTrigger className="h-10 w-full bg-background">
                        <SelectValue placeholder="Nganh hang" />
                      </SelectTrigger>
                      <SelectContent>
                        {INDUSTRY_OPTIONS.map((it) => (
                          <SelectItem key={it.value} value={it.value}>
                            {it.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ws-currency-main">{t.shopDefaultCurrencyLabel}</Label>
                    <Select value={defaultCurrency} onValueChange={setDefaultCurrency}>
                      <SelectTrigger id="ws-currency-main" className="h-10 w-full bg-background">
                        <SelectValue placeholder="VND" />
                      </SelectTrigger>
                      <SelectContent>
                        {PARTNER_SHOP_CURRENCIES.map((code) => (
                          <SelectItem key={code} value={code}>
                            {code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">{t.shopDefaultCurrencyHint}</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={saveDefaultCurrency}
                      disabled={pending || !selectedPartnerId || !isOwnerSelected}
                    >
                      {t.shopDefaultCurrencySaveButton}
                    </Button>
                  </div>
                  {brandWebsite ? null : (
                  <div className="space-y-2">
                    <Label htmlFor="ws-logo-main">Logo URL</Label>
                    <Input
                      id="ws-logo-main"
                      value={workspaceLogoUrl}
                      onChange={(e) => setWorkspaceLogoUrl(e.target.value)}
                      onBlur={autoSaveLogoUrl}
                      placeholder="https://..."
                    />
                    <div className="flex items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                        <Upload className="h-3.5 w-3.5" aria-hidden />
                        {logoUploading ? 'Dang tai logo...' : 'Upload anh logo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={logoUploading || !selectedPartnerId}
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.currentTarget.value = ''
                            if (f) void uploadLogoFile(f)
                          }}
                        />
                      </label>
                      <p className="text-[11px] text-muted-foreground">Nhap link hoac upload file anh deu duoc.</p>
                    </div>
                  </div>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <Button
                    type="button"
                    onClick={saveWorkspaceProfile}
                    disabled={pending || !selectedPartnerId || !workspaceName.trim() || !workspaceBrandName.trim()}
                  >
                    Luu thong tin shop
                  </Button>
                </div>
              </CardContent>
            </Card>
            <PartnerWebsiteLogosPanel
                locale={locale}
                website={brandWebsite}
                partnerId={selectedPartnerId}
                shopTitle={workspaceBrandName || brandWebsite?.title || selectedPartner?.brand_name || ''}
                sectionId="messaging-brand-logos"
                embedded
                onToast={(message, variant) =>
                  toast({ title: message, variant: variant === 'destructive' ? 'destructive' : 'default' })
                }
                onWebsiteRefresh={(website) => setBrandWebsite(website)}
              />
            </SettingsBlock>
          ) : null}

          {activeSection === 'inventory' && selectedPartnerId && partnerAllowsPerm(selectedPartner, 'inventory_products') ? (
            <div id="messaging-inventory" className="scroll-mt-4">
              <PartnerAiSettingsPanel
                key={`${selectedPartnerId}-inventory`}
                partnerId={selectedPartnerId}
                partnerChatSlug={selectedPartner?.slug?.trim() ?? ''}
                locale={locale}
                t={tAi}
                saveOkMessage={t.saveOk}
                aiModelId={partnerAiLlmModel}
                panelMode="inventory-only"
                panelTitle={t.settingsNavInventoryCatalog}
                panelDescription={t.settingsNavInventoryDesc}
              />
            </div>
          ) : null}

          {activeSection === 'inventory-studio' && selectedPartnerId && partnerAllowsPerm(selectedPartner, 'inventory_studio') ? (
            <SettingsBlock
              id="messaging-inventory-studio"
              icon={Wand2}
              title={t.settingsNavInventoryStudio}
              description={t.settingsNavInventoryStudioDesc}
            >
              <Card className="border-border/70 shadow-sm">
                <CardContent className="px-4 py-4">
                  <ProductStudioManualDialog
                    partnerId={selectedPartnerId}
                    t={tAi}
                    onPublished={() => toast({ title: t.saveOk })}
                  />
                </CardContent>
              </Card>
            </SettingsBlock>
          ) : null}

          {activeSection === 'inventory-listing-import' &&
          selectedPartnerId &&
          partnerAllowsPerm(selectedPartner, 'inventory_listing_import') ? (
            <div id="messaging-listing-import" className="scroll-mt-4">
              <PartnerListingImportCard partnerId={selectedPartnerId} t={tAi} />
            </div>
          ) : null}

          {activeSection === 'inventory-source-stock' &&
          selectedPartnerId &&
          partnerAllowsPerm(selectedPartner, 'inventory_source_stock') ? (
            <div id="messaging-source-stock" className="scroll-mt-4">
              <PartnerSourceStockCheckCard partnerId={selectedPartnerId} siteSlug={websiteSiteSlug} t={tAi} />
            </div>
          ) : null}

          {activeSection === 'inventory-open-sync' &&
          selectedPartnerId &&
          partnerAllowsPerm(selectedPartner, 'inventory_open_sync') ? (
            <div id="messaging-open-sync" className="scroll-mt-4">
              <PartnerInventoryExternalSyncCard
                partnerId={selectedPartnerId}
                t={tAi}
                toast={(opts) => toast({ title: opts.title, description: opts.description, variant: opts.variant })}
              />
            </div>
          ) : null}

          {activeSection === 'inventory-image-loc' &&
          selectedPartnerId &&
          partnerAllowsPerm(selectedPartner, 'inventory_image_loc') ? (
            <div id="messaging-image-loc" className="scroll-mt-4 space-y-4">
              <PartnerCounterfeitReport partnerId={selectedPartnerId} />
              <PartnerImageLocalizationCard partnerId={selectedPartnerId} t={tAi} />
            </div>
          ) : null}

          {activeSection === 'partner-website-search-aliases' &&
          selectedPartnerId &&
          partnerAllowsPerm(selectedPartner, 'inventory_search_aliases') ? (
            <div id="messaging-search-aliases" className="scroll-mt-4">
              <PartnerWebsiteSearchAliasesPanel
                locale={locale}
                t={tWeb}
                partnerId={selectedPartnerId}
                onToast={(message, variant) =>
                  toast({ title: message, variant: variant === 'destructive' ? 'destructive' : 'default' })
                }
              />
            </div>
          ) : null}

          {activeSection === 'listing-facet-cache' &&
          selectedPartnerId &&
          partnerAllowsPerm(selectedPartner, 'inventory_facet_cache') ? (
            <div id="messaging-listing-facet-cache" className="scroll-mt-4">
              <PartnerListingFacetCachePanel
                t={tWeb}
                partnerId={selectedPartnerId}
                locale={locale}
                onToast={(message, variant) =>
                  toast({ title: message, variant: variant === 'destructive' ? 'destructive' : 'default' })
                }
              />
            </div>
          ) : null}

          {activeSection === 'search-cache' && selectedPartnerId && partnerAllowsPerm(selectedPartner, 'inventory_search_cache') ? (
            <div id="messaging-search-cache" className="scroll-mt-4">
              <PartnerSearchCachePanel
                t={tWeb}
                partnerId={selectedPartnerId}
                locale={locale}
                onToast={(message, variant) =>
                  toast({ title: message, variant: variant === 'destructive' ? 'destructive' : 'default' })
                }
              />
            </div>
          ) : null}

          {activeSection === 'channels' && partnerAllowsPerm(selectedPartner, 'integrations_channels') ? (
          <SettingsBlock
            id="messaging-channels"
            icon={Share2}
            title={t.channelsSection}
            description={t.channelsSectionDesc}
          >
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="px-4 py-3 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Facebook &amp; Zalo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pb-4 pt-0">
              {(channelSnap?.facebookPages.length ?? 0) > 0 ? (
                <div className="space-y-1">
                  <p className="text-xs font-medium">{t.fbConnectedHeading}</p>
                  <ul className="space-y-1">
                    {channelSnap?.facebookPages.map((pageId) => (
                      <li key={pageId} className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>{t.fbLinkedLine.replace('{pageId}', pageId)}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={pending}
                          onClick={() => unlinkFacebookPage(pageId)}
                        >
                          {t.fbUnlinkPage}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {channelSnap?.zaloConfigured ? <p className="text-xs text-muted-foreground">{t.zaloLinkedLine}</p> : null}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="rounded-md border border-border/70 bg-muted/20 p-2.5 text-xs">
                    <p className="mb-2 text-muted-foreground">{t.fbLoginHint}</p>
                    <Button asChild type="button" size="sm" disabled={!selectedPartnerId || pending} className="bg-[#1877F2] text-white hover:bg-[#166fe5]">
                      <a href={facebookConnectHref}>{t.fbLoginWithFacebook}</a>
                    </Button>
                  </div>
                  <details className="rounded-md border border-border/70 p-2.5">
                    <summary className="cursor-pointer text-xs font-medium">{t.fbManualTokenToggle}</summary>
                    <div className="mt-2 space-y-2">
                  <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                    <Label className="text-xs font-medium">{t.fbPageId}</Label>
                    <Input
                      className="h-9 text-sm"
                      value={fbPageId}
                      onChange={(e) => setFbPageId(e.target.value)}
                      placeholder={t.fbPageId}
                    />
                    <Label className="text-xs font-medium">{t.fbPageToken}</Label>
                    <Input
                      className="h-9 text-sm"
                      value={fbToken}
                      onChange={(e) => setFbToken(e.target.value)}
                      placeholder={t.fbPageToken}
                      type="password"
                    />
                  </SettingsDataRoleBox>
                  <SettingsDataRoleBox role="issued" copy={roleCopy}>
                    <Label className="text-xs font-medium">{t.fbVerifyToken}</Label>
                    <Input
                      className="h-9 text-sm"
                      value={fbVerify}
                      onChange={(e) => setFbVerify(e.target.value)}
                      placeholder={t.fbVerifyToken}
                    />
                  </SettingsDataRoleBox>
                  <Button type="button" size="sm" className="mt-1" onClick={saveFb} disabled={pending}>
                    {t.saveFacebook}
                  </Button>
                    </div>
                  </details>
                </div>
                <SettingsDataRoleBox role="inbound" copy={roleCopy} className="space-y-2">
                  <Label className="text-xs font-medium">{t.zaloSecret}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={zaloSec}
                    onChange={(e) => setZaloSec(e.target.value)}
                    placeholder={t.zaloSecret}
                    type="password"
                  />
                  <Label className="text-xs font-medium">{t.zaloToken}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={zaloTok}
                    onChange={(e) => setZaloTok(e.target.value)}
                    placeholder={t.zaloToken}
                    type="password"
                  />
                  <Button type="button" size="sm" className="mt-1" onClick={saveZl} disabled={pending}>
                    {t.saveZalo}
                  </Button>
                </SettingsDataRoleBox>
              </div>
            </CardContent>
          </Card>
          </SettingsBlock>
          ) : null}

          {activeSection === 'domains' && isOwnerSelected && selectedPartnerId ? (
            <SettingsBlock
              id="messaging-domains"
              icon={Globe}
              title={t.customDomainSectionTitle}
              description={t.customDomainSectionDesc}
            >
              <PartnerCustomDomainSettingsCard
                key={selectedPartnerId}
                partnerId={selectedPartnerId}
                partnerSlug={selectedPartner?.slug?.trim() ?? ''}
                siteSlug={websiteSiteSlug}
                sitePublished={websitePublished}
                t={t}
                saveOkMessage={t.saveOk}
                onDomainChanged={() => void refreshWebsitePublicUrl()}
              />
            </SettingsBlock>
          ) : null}

          {activeSection === 'analytics-catalog-feeds' && partnerAllowsPerm(selectedPartner, 'analytics_catalog') ? (
          <SettingsBlock
            id="messaging-catalog-feeds"
            icon={Database}
            title={t.settingsNavAnalyticsMeta}
            description={t.settingsNavAnalyticsMetaDesc}
          >
            <p className="text-[11px] text-muted-foreground leading-relaxed">{t.catalogFeedsPageHint}</p>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.facebookCatalogFeedTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{t.facebookCatalogFeedHint}</p>
                {facebookCatalogFeedUrl ? (
                  <SettingsDataRoleBox role="issued" copy={roleCopy}>
                    <Input readOnly className="h-9 font-mono text-[11px]" value={facebookCatalogFeedUrl} />
                    <Button type="button" size="sm" variant="outline" onClick={copyFacebookCatalogFeedUrl}>
                      {t.facebookCatalogFeedCopyButton}
                    </Button>
                  </SettingsDataRoleBox>
                ) : (
                  <p className="text-[11px] text-muted-foreground">—</p>
                )}
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.googleMerchantCatalogFeedTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{t.googleMerchantCatalogFeedHint}</p>
                {googleMerchantCatalogFeedUrl ? (
                  <SettingsDataRoleBox role="issued" copy={roleCopy}>
                    <Input readOnly className="h-9 font-mono text-[11px]" value={googleMerchantCatalogFeedUrl} />
                    <Button type="button" size="sm" variant="outline" onClick={copyGoogleMerchantCatalogFeedUrl}>
                      {t.googleMerchantCatalogFeedCopyButton}
                    </Button>
                  </SettingsDataRoleBox>
                ) : (
                  <p className="text-[11px] text-muted-foreground">—</p>
                )}
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.tiktokCatalogFeedTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{t.tiktokCatalogFeedHint}</p>
                {tiktokCatalogFeedUrl ? (
                  <SettingsDataRoleBox role="issued" copy={roleCopy}>
                    <Input readOnly className="h-9 font-mono text-[11px]" value={tiktokCatalogFeedUrl} />
                    <Button type="button" size="sm" variant="outline" onClick={copyTiktokCatalogFeedUrl}>
                      {t.tiktokCatalogFeedCopyButton}
                    </Button>
                  </SettingsDataRoleBox>
                ) : (
                  <p className="text-[11px] text-muted-foreground">—</p>
                )}
              </CardContent>
            </Card>
            {selectedPartnerId ? (
              <PartnerShopSitemapCard
                partnerId={selectedPartnerId}
                partnerSlug={selectedPartner?.slug}
                siteSlug={websiteSiteSlug}
                sitePublished={websitePublished}
                publicUrl={websitePublicUrl}
                appOrigin={appOrigin}
                t={t}
                roleCopy={roleCopy}
              />
            ) : null}
          </SettingsBlock>
          ) : null}

          {activeSection === 'analytics-ads' && partnerAllowsPerm(selectedPartner, 'analytics_ads') ? (
          <SettingsBlock
            id="messaging-ads-analytics"
            icon={TrendingUp}
            title={t.settingsNavAnalyticsAds}
            description={t.settingsNavAnalyticsAdsDesc}
          >
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Meta Pixel &amp; Conversions API</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.facebookPixelLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={metaPixelId}
                    onChange={(e) => setMetaPixelId(e.target.value)}
                    placeholder={t.facebookPixelPlaceholder}
                    autoComplete="off"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopFacebookPixelHint}</p>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label className="text-xs font-medium">{t.metaConsultCapiTokenLabel}</Label>
                    {metaCapiConfigured ? (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-900 dark:text-emerald-100">
                        {t.metaConsultCapiConfiguredBadge}
                      </span>
                    ) : null}
                  </div>
                  <Input
                    className="h-9 text-sm"
                    value={metaCapiToken}
                    onChange={(e) => setMetaCapiToken(e.target.value)}
                    placeholder={t.metaConsultCapiTokenPlaceholder}
                    type="password"
                    autoComplete="new-password"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopFacebookCapiHint}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {metaCapiConfigured ? t.metaConsultCapiSavedHint : t.credentialsKeepHint}
                  </p>
                </div>
                </SettingsDataRoleBox>
                {!isOwnerSelected ? (
                  <p className="text-[11px] text-muted-foreground">{t.integrationsAnalyticsOwnerOnly}</p>
                ) : null}
                <Button type="button" size="sm" onClick={saveMetaConsult} disabled={pending || !selectedPartnerId || !isOwnerSelected}>
                  {t.metaConsultSaveButton}
                </Button>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Google Analytics 4</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.shopGa4MeasurementLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={shopGa4MeasurementId}
                    onChange={(e) => setShopGa4MeasurementId(e.target.value)}
                    placeholder={t.shopGa4MeasurementPlaceholder}
                    autoComplete="off"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopGa4MeasurementHint}</p>
                </div>
                </SettingsDataRoleBox>
                {!isOwnerSelected ? (
                  <p className="text-[11px] text-muted-foreground">{t.integrationsAnalyticsOwnerOnly}</p>
                ) : null}
                <Button type="button" size="sm" onClick={saveShopGa4} disabled={pending || !selectedPartnerId || !isOwnerSelected}>
                  {t.shopGa4SaveButton}
                </Button>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Google Ads</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.shopGoogleAdsIdLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={googleAdsId}
                    onChange={(e) => setGoogleAdsId(e.target.value)}
                    placeholder={t.shopGoogleAdsIdPlaceholder}
                    autoComplete="off"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopGoogleAdsIdHint}</p>
                </div>
                </SettingsDataRoleBox>
                {!isOwnerSelected ? (
                  <p className="text-[11px] text-muted-foreground">{t.integrationsAnalyticsOwnerOnly}</p>
                ) : null}
                <Button type="button" size="sm" onClick={saveGoogleAds} disabled={pending || !selectedPartnerId || !isOwnerSelected}>
                  {t.shopGoogleAdsSaveButton}
                </Button>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Google Customer Reviews</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.shopGcrMerchantIdLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={gcrMerchantId}
                    onChange={(e) => setGcrMerchantId(e.target.value)}
                    placeholder={t.shopGcrMerchantIdPlaceholder}
                    autoComplete="off"
                    inputMode="numeric"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopGcrMerchantIdHint}</p>
                </div>
                </SettingsDataRoleBox>
                {!isOwnerSelected ? (
                  <p className="text-[11px] text-muted-foreground">{t.integrationsAnalyticsOwnerOnly}</p>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  onClick={saveGoogleCustomerReviews}
                  disabled={pending || !selectedPartnerId || !isOwnerSelected}
                >
                  {t.shopGcrSaveButton}
                </Button>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">TikTok Ads</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.shopTiktokPixelLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={tiktokPixelId}
                    onChange={(e) => setTiktokPixelId(e.target.value)}
                    placeholder={t.shopTiktokPixelPlaceholder}
                    autoComplete="off"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopTiktokPixelHint}</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.shopTiktokEventsTokenLabel}</Label>
                  {tiktokEventsApiConfigured ? (
                    <p className="text-[11px] text-emerald-700">{t.shopTiktokEventsTokenConfiguredBadge}</p>
                  ) : null}
                  <Input
                    className="h-9 text-sm"
                    value={tiktokEventsApiToken}
                    onChange={(e) => setTiktokEventsApiToken(e.target.value)}
                    placeholder={t.shopTiktokEventsTokenPlaceholder}
                    autoComplete="off"
                    type="password"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopTiktokEventsTokenHint}</p>
                  <p className="text-[11px] text-muted-foreground">{t.shopTiktokEventsTokenSavedHint}</p>
                </div>
                </SettingsDataRoleBox>
                {!isOwnerSelected ? (
                  <p className="text-[11px] text-muted-foreground">{t.integrationsAnalyticsOwnerOnly}</p>
                ) : null}
                <Button type="button" size="sm" onClick={saveTiktokPixel} disabled={pending || !selectedPartnerId || !isOwnerSelected}>
                  {t.shopTiktokPixelSaveButton}
                </Button>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Google Tag Manager</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.shopGtmContainerLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={gtmContainerId}
                    onChange={(e) => setGtmContainerId(e.target.value)}
                    placeholder={t.shopGtmContainerPlaceholder}
                    autoComplete="off"
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopGtmContainerHint}</p>
                </div>
                </SettingsDataRoleBox>
                {!isOwnerSelected ? (
                  <p className="text-[11px] text-muted-foreground">{t.integrationsAnalyticsOwnerOnly}</p>
                ) : null}
                <Button type="button" size="sm" onClick={saveGtmContainer} disabled={pending || !selectedPartnerId || !isOwnerSelected}>
                  {t.shopGtmContainerSaveButton}
                </Button>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.shopAdsConversionLabelsTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{t.shopAdsConversionLabelsHint}</p>
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                  <div className="grid gap-3 md:grid-cols-2">
                    {(
                      [
                        [t.shopAdsConversionPdpLabel, adsConversionPdp, setAdsConversionPdp],
                        [t.shopAdsConversionAddToCartLabel, adsConversionAddToCart, setAdsConversionAddToCart],
                        [t.shopAdsConversionBeginCheckoutLabel, adsConversionBeginCheckout, setAdsConversionBeginCheckout],
                        [t.shopAdsConversionDepositPageLabel, adsConversionDepositPage, setAdsConversionDepositPage],
                        [t.shopAdsConversionPurchaseLabel, adsConversionPurchase, setAdsConversionPurchase],
                      ] as const
                    ).map(([label, value, setter]) => (
                      <div key={label} className="space-y-2">
                        <Label className="text-xs font-medium">{label}</Label>
                        <Input
                          className="h-9 text-sm font-mono"
                          value={value}
                          onChange={(e) => setter(e.target.value)}
                          placeholder={t.shopAdsConversionPlaceholder}
                          autoComplete="off"
                        />
                      </div>
                    ))}
                  </div>
                </SettingsDataRoleBox>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.shopVerifyTagsTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{t.shopVerifyTagsHint}</p>
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopSearchConsoleVerifyLabel}</Label>
                      <Input
                        className="h-9 text-sm font-mono"
                        value={searchConsoleVerify}
                        onChange={(e) => setSearchConsoleVerify(e.target.value)}
                        placeholder={t.shopVerifyPlaceholder}
                        autoComplete="off"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopMerchantCenterVerifyLabel}</Label>
                      <Input
                        className="h-9 text-sm font-mono"
                        value={merchantCenterVerify}
                        onChange={(e) => setMerchantCenterVerify(e.target.value)}
                        placeholder={t.shopVerifyPlaceholder}
                        autoComplete="off"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopFacebookDomainVerifyLabel}</Label>
                      <Input
                        className="h-9 text-sm font-mono"
                        value={facebookDomainVerify}
                        onChange={(e) => setFacebookDomainVerify(e.target.value)}
                        placeholder={t.shopVerifyPlaceholder}
                        autoComplete="off"
                      />
                    </div>
                  </div>
                </SettingsDataRoleBox>
              </CardContent>
            </Card>
            {selectedPartnerId ? (
              <PartnerShopSitemapCard
                partnerId={selectedPartnerId}
                partnerSlug={selectedPartner?.slug}
                siteSlug={websiteSiteSlug}
                sitePublished={websitePublished}
                publicUrl={websitePublicUrl}
                appOrigin={appOrigin}
                t={t}
                roleCopy={roleCopy}
              />
            ) : null}
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.shopChatWidgetsTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{t.shopChatWidgetsHint}</p>
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3 rounded-md border border-border/70 bg-background px-3 py-2">
                      <div className="space-y-1">
                        <Label htmlFor="zalo-float-enabled" className="text-xs font-medium">
                          {t.shopZaloFloatLabel}
                        </Label>
                        <p className="text-[11px] text-muted-foreground">{t.shopZaloFloatHint}</p>
                      </div>
                      <Switch
                        id="zalo-float-enabled"
                        checked={zaloFloatEnabled}
                        onCheckedChange={setZaloFloatEnabled}
                        aria-label={t.shopZaloFloatLabel}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopZaloOpenLabel}</Label>
                      <Select value={zaloOpen} onValueChange={(v) => setZaloOpen(v === 'oa' ? 'oa' : 'personal')}>
                        <SelectTrigger className="h-9 w-full bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="personal">{t.shopZaloOpenPersonal}</SelectItem>
                          <SelectItem value="oa">{t.shopZaloOpenOa}</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-muted-foreground">
                        {zaloOpen === 'personal' ? t.shopZaloOpenPersonalHint : t.shopZaloOpenOaHint}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopFacebookChatPageLabel}</Label>
                      <Input
                        className="h-9 text-sm font-mono"
                        value={facebookChatPageId}
                        onChange={(e) => setFacebookChatPageId(e.target.value)}
                        placeholder={t.shopFacebookChatPagePlaceholder}
                        autoComplete="off"
                        inputMode="numeric"
                      />
                      <p className="text-[11px] text-muted-foreground">{t.shopFacebookChatPageHint}</p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopZaloOaLabel}</Label>
                      <Input
                        className="h-9 text-sm font-mono"
                        value={zaloOaId}
                        onChange={(e) => setZaloOaId(e.target.value)}
                        placeholder={t.shopZaloOaPlaceholder}
                        autoComplete="off"
                        inputMode="numeric"
                      />
                      <p className="text-[11px] text-muted-foreground">{t.shopZaloOaHint}</p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopZaloPersonalLabel}</Label>
                      <Input
                        className="h-9 text-sm"
                        value={zaloPersonalUrl}
                        onChange={(e) => setZaloPersonalUrl(e.target.value)}
                        placeholder={t.shopZaloPersonalPlaceholder}
                        autoComplete="off"
                      />
                      <p className="text-[11px] text-muted-foreground">{t.shopZaloPersonalHint}</p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopZaloCustomHtmlLabel}</Label>
                      <Textarea
                        className="min-h-[88px] font-mono text-[11px]"
                        value={zaloCustomHtml}
                        onChange={(e) => setZaloCustomHtml(e.target.value)}
                        placeholder={t.shopZaloCustomHtmlHint}
                      />
                    </div>
                  </div>
                </SettingsDataRoleBox>
              </CardContent>
            </Card>
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.shopCustomHtmlTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{t.shopCustomHtmlHint}</p>
                <SettingsDataRoleBox role="inbound" copy={roleCopy}>
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopCustomHtmlHeadLabel}</Label>
                      <Textarea
                        className="min-h-[88px] font-mono text-[11px]"
                        value={customEmbedHeadHtml}
                        onChange={(e) => setCustomEmbedHeadHtml(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopCustomHtmlBodyOpenLabel}</Label>
                      <Textarea
                        className="min-h-[88px] font-mono text-[11px]"
                        value={customEmbedBodyOpenHtml}
                        onChange={(e) => setCustomEmbedBodyOpenHtml(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">{t.shopCustomHtmlBodyCloseLabel}</Label>
                      <Textarea
                        className="min-h-[88px] font-mono text-[11px]"
                        value={customEmbedBodyCloseHtml}
                        onChange={(e) => setCustomEmbedBodyCloseHtml(e.target.value)}
                      />
                    </div>
                  </div>
                </SettingsDataRoleBox>
                {!isOwnerSelected ? (
                  <p className="text-[11px] text-muted-foreground">{t.integrationsAnalyticsOwnerOnly}</p>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  onClick={saveShopTrackingExtras}
                  disabled={pending || !selectedPartnerId || !isOwnerSelected}
                >
                  {t.shopTrackingExtrasSaveButton}
                </Button>
              </CardContent>
            </Card>
          </SettingsBlock>
          ) : null}

          {activeSection === 'payment' && isOwnerSelected ? (
          <SettingsBlock
            id="messaging-payment"
            icon={CreditCard}
            title={t.settingsNavPayment}
            description={t.settingsNavPaymentDesc}
          >
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="px-4 py-3 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Chuyển khoản &amp; đặt cọc</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pb-4 pt-0">
              <div className="grid gap-3 md:grid-cols-2">
                <SettingsDataRoleBox role="inbound" copy={roleCopy} className="md:col-span-2 grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Ngan hang</Label>
                  <Input className="h-9 text-sm" value={paymentBankName} onChange={(e) => setPaymentBankName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">So tai khoan nhan tien</Label>
                  <Input
                    className="h-9 text-sm"
                    value={paymentAccountNumber}
                    onChange={(e) => setPaymentAccountNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Chu tai khoan</Label>
                  <Input className="h-9 text-sm" value={paymentAccountHolder} onChange={(e) => setPaymentAccountHolder(e.target.value)} />
                </div>
                </SettingsDataRoleBox>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Email nhan thong bao don moi</Label>
                  <Input className="h-9 text-sm" value={paymentNotifyEmail} onChange={(e) => setPaymentNotifyEmail(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Kieu dat coc mac dinh</Label>
                  <Select
                    value={paymentDepositMode}
                    onValueChange={(v) => setPaymentDepositMode(v === 'fixed_amount' ? 'fixed_amount' : 'percent')}
                  >
                    <SelectTrigger className="h-9 w-full bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Dat coc theo % don hang</SelectItem>
                      <SelectItem value="fixed_amount">Dat coc theo so tien tuy y</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {paymentDepositMode === 'percent' ? (
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Cọc đơn dưới mốc (%) (0-100)</Label>
                    <Input
                      className="h-9 text-sm"
                      value={paymentDepositPercent}
                      onChange={(e) => setPaymentDepositPercent(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                      placeholder="Vi du: 30"
                    />
                  </div>
                ) : null}
                {paymentDepositMode === 'fixed_amount' ? (
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Dat coc so tien co dinh (VND)</Label>
                    <Input
                      className="h-9 text-sm"
                      value={paymentDepositAmount}
                      onChange={(e) => setPaymentDepositAmount(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                      placeholder="Vi du: 200000"
                    />
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.paymentHighUnitPriceThresholdLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={paymentHighUnitPriceThreshold}
                    onChange={(e) => setPaymentHighUnitPriceThreshold(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                    placeholder="3000000"
                    inputMode="numeric"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.paymentHighUnitPriceMinPercentLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={paymentHighUnitPriceMinPercent}
                    onChange={(e) => setPaymentHighUnitPriceMinPercent(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                    placeholder="30"
                    inputMode="numeric"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Cọc tối thiểu (đ)</Label>
                  <Input
                    className="h-9 text-sm"
                    value={paymentMinDepositAmount}
                    onChange={(e) => setPaymentMinDepositAmount(e.target.value.replace(/[^\d]/g, '').slice(0, 9))}
                    placeholder="100000"
                    inputMode="numeric"
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">{t.paymentHighUnitPriceDepositHint}</p>
              <p className="text-[11px] text-muted-foreground">
                Bật hay tắt cọc nằm ở từng sản phẩm (cột Cần đặt cọc). Đơn dưới mốc dùng % «Cọc đơn dưới mốc». Đơn từ mốc dùng đúng % «Cọc đơn từ mốc». Nếu tiền theo % thấp hơn cọc tối thiểu thì lấy cọc tối thiểu, nhưng không vượt tiền hàng. Cọc tối thiểu không thấp hơn 100.000đ.
              </p>
              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={paymentRequireProof}
                  onChange={(e) => setPaymentRequireProof(e.target.checked)}
                />
                Bat buoc khach gui anh chung tu chuyen khoan de AI doi chieu
              </label>
              <div className="space-y-3 border-t border-border/60 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SePay (qr.sepay.vn)</p>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <p className="mb-2 text-xs text-muted-foreground">Tùy chọn — QR qua SePay khi đã điền đủ biến.</p>
                <label className="mb-2 inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={paymentSePayEnabled}
                    onChange={(e) => setPaymentSePayEnabled(e.target.checked)}
                  />
                  Uu tien tao QR theo SePay neu shop da dien du bien
                </label>
                <div className="grid gap-3 md:grid-cols-2">
                  <SettingsDataRoleBox role="inbound" copy={roleCopy} className="md:col-span-2 grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">SePay bank code</Label>
                    <Input
                      className="h-9 text-sm"
                      value={paymentSePayBankCode}
                      onChange={(e) => setPaymentSePayBankCode(e.target.value)}
                      placeholder="MBBank / ACB / ..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">So tai khoan nhan tien (cai dat tren SePay)</Label>
                    <Input
                      className="h-9 text-sm"
                      value={paymentSePayAccountNumber}
                      onChange={(e) => setPaymentSePayAccountNumber(e.target.value)}
                      placeholder="Nhap so tai khoan nhan tien tren SePay"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Label className="text-xs font-medium">{t.sepayHmacLabel}</Label>
                      {paymentSePaySecretConfigured ? (
                        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-900 dark:text-emerald-100">
                          {t.sepayHmacConfiguredBadge}
                        </span>
                      ) : null}
                    </div>
                    <Input
                      className="h-9 font-mono text-sm"
                      value={paymentSePaySecretKey}
                      onChange={(e) => setPaymentSePaySecretKey(e.target.value)}
                      type="password"
                      autoComplete="new-password"
                      placeholder={t.sepayHmacPlaceholder}
                    />
                    <p className="text-[11px] text-muted-foreground">{t.sepayHmacHint}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {paymentSePaySecretConfigured
                        ? t.sepayHmacSavedHint.replace('{last4}', paymentSePaySecretLast4 || '????')
                        : t.sepayHmacKeepHint}
                    </p>
                  </div>
                  </SettingsDataRoleBox>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">SePay QR template</Label>
                    <Select
                      value={paymentSePayQrTemplate}
                      onValueChange={(v) => setPaymentSePayQrTemplate(v === 'qronly' ? 'qronly' : 'compact')}
                    >
                      <SelectTrigger className="h-9 w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="compact">compact</SelectItem>
                        <SelectItem value="qronly">qronly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <SettingsDataRoleBox role="issued" copy={roleCopy} className="md:col-span-2">
                    <Label className="text-xs font-medium">Webhook token (shop)</Label>
                    <Input
                      className="h-9 text-sm"
                      value={paymentSePayWebhookToken}
                      readOnly
                    />
                    <p className="text-[11px] text-muted-foreground">Token duoc tao tu dong theo tung shop va khong cho sua tay.</p>
                    <p className="text-[11px] text-muted-foreground break-all">
                      Webhook URL cho shop:
                      {selectedPartnerId ? ` ${paymentSePayWebhookUrl}` : ' (chon workspace)'}
                    </p>
                    <Button type="button" size="sm" variant="outline" onClick={copySePayWebhookUrl} disabled={!selectedPartnerId}>
                      Copy webhook URL
                    </Button>
                  </SettingsDataRoleBox>
                </div>
                {paymentSePayEnabled &&
                (!paymentSePayBankCode.trim() || !paymentSePayAccountNumber.trim() || !paymentSePayWebhookToken.trim()) ? (
                  <p className="mt-2 rounded-md border border-red-300 bg-red-50 px-2 py-1 text-[11px] text-red-700">
                    SePay đang bật nhưng thiếu biến bắt buộc (bank code / account / webhook token). Hệ thống sẽ fallback về QR thường.
                  </p>
                ) : null}
                <p className="text-[11px] text-muted-foreground">
                  Neu thieu bien SePay, he thong tu dong fallback ve QR thuong hien tai.
                </p>
              </div>
              </div>
              <div className="space-y-3 border-t border-border/60 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ví điện tử (QR thủ công)</p>
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                  <p className="mb-2 text-xs text-muted-foreground">
                    Tùy chọn — cho khách quét QR ví điện tử (Momo/ZaloPay/...) để trả cọc thay vì chuyển khoản ngân hàng. Khách tự
                    nhập số tiền khi chuyển (QR tĩnh, không nhúng sẵn số tiền), sau đó gửi ảnh biên lai để xác nhận thủ công.
                  </p>
                  <label className="mb-2 inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={paymentEwalletEnabled}
                      onChange={(e) => setPaymentEwalletEnabled(e.target.checked)}
                    />
                    Cho phép khách chọn thanh toán qua ví điện tử
                  </label>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">Tên ví điện tử</Label>
                      <Input
                        className="h-9 text-sm"
                        value={paymentEwalletProviderLabel}
                        onChange={(e) => setPaymentEwalletProviderLabel(e.target.value)}
                        placeholder="Momo / ZaloPay / ViettelPay..."
                      />
                    </div>
                    <SettingsDataRoleBox role="inbound" copy={roleCopy} className="md:col-span-2 grid gap-3 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">Số điện thoại / số tài khoản ví</Label>
                      <Input
                        className="h-9 text-sm"
                        value={paymentEwalletAccountNumber}
                        onChange={(e) => setPaymentEwalletAccountNumber(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">Chủ ví</Label>
                      <Input
                        className="h-9 text-sm"
                        value={paymentEwalletAccountName}
                        onChange={(e) => setPaymentEwalletAccountName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">URL ảnh QR ví điện tử</Label>
                      <Input
                        className="h-9 text-sm"
                        value={paymentEwalletQrUrl}
                        onChange={(e) => setPaymentEwalletQrUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                    </SettingsDataRoleBox>
                  </div>
                  {paymentEwalletEnabled && !paymentEwalletQrUrl.trim() ? (
                    <p className="mt-2 rounded-md border border-red-300 bg-red-50 px-2 py-1 text-[11px] text-red-700">
                      Đang bật ví điện tử nhưng chưa có ảnh QR — khách sẽ không chọn được phương thức này cho tới khi bạn dán URL ảnh QR.
                    </p>
                  ) : null}
                  {paymentEwalletQrUrl.trim() ? (
                    <img
                      src={paymentEwalletQrUrl.trim()}
                      alt="QR ví điện tử"
                      className="mt-2 h-32 w-32 rounded-md border border-border/60 object-contain bg-white"
                    />
                  ) : null}
                </div>
              </div>
              <Button type="button" size="sm" onClick={savePaymentSettings} disabled={pending || !selectedPartnerId}>
                Luu cai dat thanh toan
              </Button>
              <p className="text-[11px] text-muted-foreground">
                {paymentAutoSaveStatus === 'saving'
                  ? 'Dang tu luu cai dat thanh toan...'
                  : paymentAutoSaveStatus === 'saved'
                    ? 'Da tu luu cai dat thanh toan.'
                    : paymentAutoSaveStatus === 'error'
                      ? 'Tu luu that bai, vui long bam "Luu cai dat thanh toan".'
                      : 'Cai dat thanh toan se duoc tu dong luu.'}
              </p>
            </CardContent>
          </Card>
          </SettingsBlock>
          ) : null}

          {activeSection === 'shipping' && canShippingOps ? (
          <SettingsBlock
            id="messaging-shipping"
            icon={Truck}
            title={t.settingsNavShipping}
            description={t.settingsNavShippingDesc}
          >
            <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 px-4 py-3">
              <p className="text-sm font-medium">{partnerShippingOpsCopy(locale).shopPartTitle}</p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">{partnerShippingOpsCopy(locale).shopPartHint}</p>
            </div>
            {isOwnerSelected ? (
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{t.settingsNavShippingFeeTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">{partnerShippingOpsCopy(locale).flatFeeLabel}</Label>
                    <Input
                      className="h-9 text-sm"
                      value={paymentShippingFeeAmount}
                      onChange={(e) => setPaymentShippingFeeAmount(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                      placeholder="0"
                    />
                    <p className="text-[11px] text-muted-foreground">{partnerShippingOpsCopy(locale).flatFeeHint}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Miễn phí ship từ đơn (VND, để trống = không áp dụng)</Label>
                    <Input
                      className="h-9 text-sm"
                      value={paymentShippingFreeThreshold}
                      onChange={(e) => setPaymentShippingFreeThreshold(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                      placeholder="Vi du: 500000"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t.shopShippingCarrierLabel}</Label>
                  <Input
                    className="h-9 text-sm"
                    value={paymentShippingCarrierLabel}
                    onChange={(e) => setPaymentShippingCarrierLabel(e.target.value.slice(0, 80))}
                    placeholder={t.shopShippingCarrierPlaceholder}
                  />
                  <p className="text-[11px] text-muted-foreground">{t.shopShippingCarrierHint}</p>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Phí ship hiển thị riêng cho khách lúc checkout, không tính vào giá trị đơn dùng để đặt cọc/tích điểm.
                </p>
                <Button type="button" size="sm" onClick={savePaymentSettings} disabled={pending || !selectedPartnerId}>
                  {t.settingsNavShippingSaveFee}
                </Button>
              </CardContent>
            </Card>
            ) : null}
            {selectedPartnerId ? (
              <PartnerShopProvinceFeesPanel
                partnerId={selectedPartnerId}
                locale={locale}
                canEdit={isOwnerSelected}
              />
            ) : null}
            {selectedPartnerId && isOwnerSelected ? (
              <PartnerAiSettingsPanel
                key={`${selectedPartnerId}-shipping-return`}
                partnerId={selectedPartnerId}
                partnerChatSlug={selectedPartner?.slug?.trim() ?? ''}
                locale={locale}
                t={tAi}
                saveOkMessage={t.saveOk}
                aiModelId={partnerAiLlmModel}
                panelMode="shipping-only"
                shippingSections="return-address"
                panelTitle={tAi.afterSalesReturnAddressLabel}
                panelDescription={tAi.afterSalesReturnAddressHint}
              />
            ) : null}
            {selectedPartnerId ? (
              <PartnerShopShippingOpsPanel partnerId={selectedPartnerId} locale={locale} />
            ) : null}
            {isOwnerSelected && selectedPartnerId ? (
              <>
                <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 px-4 py-3">
                  <p className="text-sm font-medium">{partnerShippingOpsCopy(locale).lookupPartTitle}</p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">{partnerShippingOpsCopy(locale).lookupPartHint}</p>
                </div>
                <PartnerAiSettingsPanel
                  key={`${selectedPartnerId}-shipping-lookup`}
                  partnerId={selectedPartnerId}
                  partnerChatSlug={selectedPartner?.slug?.trim() ?? ''}
                  locale={locale}
                  t={tAi}
                  saveOkMessage={t.saveOk}
                  aiModelId={partnerAiLlmModel}
                  panelMode="shipping-only"
                  shippingSections="lookup"
                  panelTitle={tAi.shippingLookupTitle}
                  panelDescription={tAi.shippingLookupHint}
                />
              </>
            ) : null}
          </SettingsBlock>
          ) : null}

          {activeSection === 'sheets' && isOwnerSelected ? (
          <SettingsBlock
            id="messaging-sheets"
            icon={Table}
            title={t.settingsNavSheets}
            description={t.settingsNavSheetsDesc}
          >
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Table className="h-4 w-4 shrink-0" aria-hidden />
                  Google Sheet — đồng bộ đơn hàng
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Mỗi khi đơn được tạo/cập nhật (checkout, thanh toán, giao hàng), hệ thống ghi hoặc cập nhật một dòng trên
                  Google Sheet của shop. Tạo <strong>service account</strong> trên Google Cloud, bật <strong>Google Sheets API</strong>, tải file
                  JSON key — <strong>dán nguyên nội dung vào ô bên dưới</strong> (lưu theo từng workspace). Trong Google Sheet, bấm Share và thêm
                  email <em>client_email</em> trong JSON với quyền <strong>Editor</strong>. Không cần sửa mã nguồn ứng dụng.
                </p>
                {gsServerFallback ? (
                  <p className="text-[11px] text-muted-foreground rounded-md border border-border/70 bg-muted/30 px-2 py-1.5">
                    Host có thể cấu thêm fallback chung (tùy chọn); shop vẫn ưu tiên JSON đã dán ở đây.
                  </p>
                ) : null}
                {gsEnabled && !gsSyncCredentialsReady && !gsServiceAccountJsonDraft.trim() ? (
                  <p className="rounded-md border border-amber-300/80 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
                    Chưa có JSON service account cho shop này — đồng bộ sẽ không chạy. Dán file JSON vào ô «Service account
                    JSON» rồi lưu (hoặc nhờ quản trị host bật fallback).
                  </p>
                ) : null}
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={gsEnabled}
                    onChange={(e) => setGsEnabled(e.target.checked)}
                    disabled={!selectedPartnerId}
                  />
                  Bật ghi đơn lên Google Sheet cho workspace này
                </label>
                <div className="grid gap-3 md:grid-cols-2">
                  <SettingsDataRoleBox role="inbound" copy={roleCopy} className="space-y-2 md:col-span-2">
                    <Label className="text-xs font-medium">Link hoặc ID Google Sheet</Label>
                    <Input
                      className="h-9 text-sm font-mono"
                      value={gsSpreadsheetId}
                      onChange={(e) => setGsSpreadsheetId(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      autoComplete="off"
                    />
                  </SettingsDataRoleBox>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Tên tab (sheet)</Label>
                    <Input
                      className="h-9 text-sm"
                      value={gsSheetName}
                      onChange={(e) => setGsSheetName(e.target.value)}
                      placeholder="Don hang"
                      autoComplete="off"
                    />
                  </div>
                </div>
                <SettingsDataRoleBox role="inbound" copy={roleCopy} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label className="text-xs font-medium">Service account JSON (Google Cloud)</Label>
                    {gsHasServiceAccount ? (
                      <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">Đã lưu key</span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">Chưa lưu</span>
                    )}
                  </div>
                  <Textarea
                    className="min-h-[120px] font-mono text-[11px] leading-snug"
                    value={gsServiceAccountJsonDraft}
                    onChange={(e) => setGsServiceAccountJsonDraft(e.target.value)}
                    placeholder='Dán toàn bộ nội dung file .json (có "client_email", "private_key"). Để trống khi lưu = giữ key cũ.'
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={clearGoogleSheetsServiceAccount}
                      disabled={pending || !selectedPartnerId || !gsHasServiceAccount}
                    >
                      Gỡ JSON đã lưu
                    </Button>
                  </div>
                </SettingsDataRoleBox>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={saveGoogleSheetsSettings}
                  disabled={pending || !selectedPartnerId}
                >
                  Lưu cài đặt Google Sheet
                </Button>
              </CardContent>
            </Card>
          </SettingsBlock>
          ) : null}

          {activeSection === 'loyalty' && isOwnerSelected ? (
          <SettingsBlock
            id="messaging-loyalty"
            icon={Trophy}
            title={t.settingsNavLoyalty}
            description={t.settingsNavLoyaltyDesc}
          >
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="px-4 py-3 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{loyaltyT.title}</CardTitle>
                <CardDescription className="text-xs">
                  {loyaltyT.hint}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4 pt-0">
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={loyaltyEnabled}
                    onChange={(e) => setLoyaltyEnabled(e.target.checked)}
                  />
                  {loyaltyT.enabled}
                </label>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">{loyaltyT.spendDays}</Label>
                    <Input
                      className="h-9 text-sm"
                      value={loyaltySpendWindowDays}
                      onChange={(e) => setLoyaltySpendWindowDays(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                      placeholder="180"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">{loyaltyT.cap}</Label>
                    <Input
                      className="h-9 text-sm"
                      value={loyaltyMaxTotalDiscountPercent}
                      onChange={(e) => setLoyaltyMaxTotalDiscountPercent(e.target.value.replace(/[^\d.]/g, '').slice(0, 6))}
                      placeholder="30"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="grid grid-cols-[0.7fr_1fr_1.3fr_1fr_0.6fr] gap-2 text-[11px] font-medium text-muted-foreground">
                    <span>{loyaltyT.code}</span>
                    <span>{loyaltyT.name}</span>
                    <span>{loyaltyT.minimumSpend}</span>
                    <span>{loyaltyT.discount}</span>
                    <span>{loyaltyT.active}</span>
                  </div>
                  {loyaltyTiers.map((tier, idx) => (
                    <div key={tier.id ?? idx} className="grid grid-cols-[0.7fr_1fr_1.3fr_1fr_0.6fr] gap-2">
                      <Input
                        className="h-9 text-sm"
                        value={tier.tierCode}
                        onChange={(e) => updateLoyaltyTier(idx, { tierCode: e.target.value.toUpperCase().slice(0, 24) })}
                      />
                      <Input
                        className="h-9 text-sm"
                        value={tier.tierName}
                        onChange={(e) => updateLoyaltyTier(idx, { tierName: e.target.value.slice(0, 80) })}
                      />
                      <Input
                        className="h-9 text-sm"
                        value={tier.minSpend6Months}
                        onChange={(e) => updateLoyaltyTier(idx, { minSpend6Months: e.target.value.replace(/[^\d]/g, '').slice(0, 14) })}
                      />
                      <Input
                        className="h-9 text-sm"
                        value={tier.discountPercent}
                        onChange={(e) => updateLoyaltyTier(idx, { discountPercent: e.target.value.replace(/[^\d.]/g, '').slice(0, 6) })}
                      />
                      <label className="flex h-9 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={tier.isActive}
                          onChange={(e) => updateLoyaltyTier(idx, { isActive: e.target.checked })}
                        />
                      </label>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={addLoyaltyTier} disabled={pending || loyaltyLoading}>
                    {loyaltyT.addTier}
                  </Button>
                  <Button type="button" size="sm" onClick={saveLoyaltySettings} disabled={pending || loyaltyLoading || !selectedPartnerId}>
                    {loyaltyLoading ? loyaltyT.loading : loyaltyT.save}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </SettingsBlock>
          ) : null}

          {activeSection === 'api' && isOwnerSelected ? (
          <SettingsBlock
            id="messaging-api"
            icon={Plug}
            title={t.messagingSettingsApiHubCardTitle}
            description={t.messagingSettingsApiHubCardBody}
          >
            {selectedPartnerId ? (
              <div className="space-y-3">
                <PartnerApiIntegrationWorkspace
                  key={`api-hub-${selectedPartnerId}`}
                  partners={apiHubPartners}
                  initialSelectedPartnerId={selectedPartnerId}
                  baseUrl={appOrigin}
                  locale={locale}
                  hidePartnerPicker
                  embedded
                  betweenKeysAndGuide={
                    <Card>
                      <CardHeader className="px-4 py-3 pb-2">
                        <CardTitle className="text-base">{API_KEYS_HUB_COPY[locale].ruleTitle}</CardTitle>
                        <CardDescription className="text-sm leading-relaxed">
                          {API_KEYS_HUB_COPY[locale].partnerRuleBody}
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  }
                />
                <PartnerSiteLoginGuide
                  key={`site-login-${selectedPartnerId}`}
                  baseUrl={appOrigin}
                  locale={locale}
                  partners={apiHubPartners}
                  initialSelectedPartnerId={selectedPartnerId}
                  embedded
                  hidePartnerPicker
                />
              </div>
            ) : (
              <Card className="border-border/70 shadow-sm">
                <CardHeader className="px-4 py-3 pb-2">
                  <CardTitle className="text-sm font-medium">{t.messagingSettingsApiHubCardTitle}</CardTitle>
                </CardHeader>
              </Card>
            )}
          </SettingsBlock>
          ) : null}

          {activeSection === 'ai' && selectedPartnerId && partnerCanAiSettingsPanel(selectedPartner) ? (
            <div id="messaging-ai" className="scroll-mt-4">
              <PartnerAiSettingsPanel
                key={`${selectedPartnerId}-ai`}
                partnerId={selectedPartnerId}
                partnerChatSlug={selectedPartner?.slug?.trim() ?? ''}
                locale={locale}
                t={tAi}
                saveOkMessage={t.saveOk}
                aiModelId={partnerAiLlmModel}
                panelMode="ai-only"
              />
            </div>
          ) : null}

          {activeSection === 'ai-usage' && selectedPartnerId && partnerCanAiUsagePanel(selectedPartner) ? (
            <div id="messaging-ai-usage" className="scroll-mt-4">
              <PartnerAiSettingsPanel
                key={`${selectedPartnerId}-ai-usage`}
                partnerId={selectedPartnerId}
                partnerChatSlug={selectedPartner?.slug?.trim() ?? ''}
                locale={locale}
                t={tAi}
                saveOkMessage={t.saveOk}
                aiModelId={partnerAiLlmModel}
                panelMode="usage-only"
                panelTitle={t.settingsNavAiUsage}
                panelDescription={t.settingsNavAiUsageDesc}
              />
            </div>
          ) : null}

          {isPartnerWebsiteAdminSectionId(activeSection) &&
          activeSection !== 'partner-website-search-aliases' &&
          selectedPartner &&
          partnerAllowsPerm(selectedPartner, websiteSectionPerm(activeSection) ?? 'website_editor') ? (
            <div id="partner-website-admin" className="flex min-h-0 min-w-0 flex-1 flex-col scroll-mt-4">
              <PartnerWebsiteDashboardClient
                key={selectedPartner.id}
                locale={locale}
                partners={[selectedPartner]}
                initialWebsites={{}}
                initialPartnerId={selectedPartner.id}
                hidePartnerPicker
                lockedPartnerSlug={selectedPartner.slug}
                embeddedSectionId={activeSection}
                navLabels={{
                  inbox: t.goToInbox,
                  orders: t.messagingOrdersLink,
                  marketing: t.marketingCampaignsLink,
                  settings: t.messagingSettingsLink,
                  website: t.messagingWebsiteLink,
                }}
              />
            </div>
          ) : null}

          {activeSection === 'hub-notifications' && selectedPartnerId && selectedPartner ? (
            <div id="messaging-notifications" className="scroll-mt-4">
              <PartnerNotificationsClient
                key={selectedPartnerId}
                initialPartners={[selectedPartner]}
                t={dict.partnerMessagingNotifications}
                locale={locale}
                lockedPartnerId={selectedPartnerId}
                hidePartnerPicker
              />
            </div>
          ) : null}

          {activeSection === 'hub-affiliate' && selectedPartnerId && partnerCanAffiliateHub(selectedPartner) ? (
            <div id="messaging-affiliate" className="scroll-mt-4">
              <PartnerAffiliateAdminPanel
                key={selectedPartnerId}
                partnerId={selectedPartnerId}
                locale={locale}
                onToast={(message, variant) =>
                  toast({ title: message, variant: variant === 'destructive' ? 'destructive' : 'default' })
                }
              />
            </div>
          ) : null}

          {activeSection === 'hub-marketing' && selectedPartnerId && partnerCanMarketingHub(selectedPartner) ? (
            <div id="messaging-marketing" className="scroll-mt-4">
              <PartnerMarketingCampaignsClient
                key={selectedPartnerId}
                initialPartners={[selectedPartner!]}
                marketingT={dict.partnerMessagingMarketing}
                locale={locale}
                lockedPartnerId={selectedPartnerId}
                hidePartnerPicker
              />
            </div>
          ) : null}

          {activeSection === 'hub-email' && selectedPartnerId && partnerCanEmailHub(selectedPartner) ? (
            <div id="messaging-email" className="scroll-mt-4">
              <PartnerEmailManagementClient
                key={selectedPartnerId}
                initialPartners={[selectedPartner!]}
                t={dict.partnerMessagingEmail}
                lockedPartnerId={selectedPartnerId}
              />
            </div>
          ) : null}

          {activeSection === 'hub-profit' && selectedPartnerId && partnerCanOrdersHub(selectedPartner) ? (
            <div id="messaging-profit" className="min-w-0 scroll-mt-4">
              <PartnerOrderProfitPanel key={selectedPartnerId} partnerId={selectedPartnerId} locale={locale} />
            </div>
          ) : null}

          {activeSection === 'hub-ship-queue' && selectedPartnerId && partnerAllowsPerm(selectedPartner, 'orders_profit') ? (
            <div id="messaging-ship-queue" className="min-w-0 scroll-mt-4">
              <PartnerShipQueuePanel key={selectedPartnerId} partnerId={selectedPartnerId} locale={locale} />
            </div>
          ) : null}

          {activeSection === 'hub-orders' && selectedPartnerId && partnerCanOrdersHub(selectedPartner) ? (
            <div id="messaging-orders" className="min-w-0 scroll-mt-4">
              <PartnerMessagingOrdersClient
                key={selectedPartnerId}
                initialPartners={[selectedPartner!]}
                ordersT={dict.partnerMessagingOrders}
                locale={locale}
                lockedPartnerId={selectedPartnerId}
                hidePartnerPicker
                websitePublicUrl={websitePublicUrl}
              />
            </div>
          ) : null}

          {activeSection === 'hub-ems' && selectedPartnerId && partnerCanOrdersHub(selectedPartner) ? (
            <div id="messaging-ems-ops" className="min-w-0 scroll-mt-4">
              <SettingsBlock
                id="messaging-ems-ops-block"
                icon={Package}
                title={t.settingsNavEmsOps}
                description={t.settingsNavEmsOpsDesc}
              >
                <PartnerShopShippingOpsPanel partnerId={selectedPartnerId} locale={locale} />
              </SettingsBlock>
            </div>
          ) : null}
          </div>
        </div>
        </>
      )}
    </div>
  )
}
