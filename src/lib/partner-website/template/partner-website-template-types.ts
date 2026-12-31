import type { WebLocale } from '@/lib/i18n/config'
import type { PartnerSiteBusinessProfile } from '@/lib/partner-website/shop/partner-site-business-profile'

export type PartnerWebsiteRenderMode = 'legacy' | 'template'

export type PartnerWebsiteTheme = {
  primaryColor: string
  accentColor: string
  backgroundColor: string
  textColor: string
  mutedColor: string
  /** Nút Mua hàng — mặc định = primaryColor. */
  buyButtonColor?: string
  /** Nút Thêm giỏ — mặc định xám phụ trợ. */
  cartButtonColor?: string
  /** Nền nhạt (hover / card wash). */
  surfaceColor?: string
  /** Nền chân trang — `--pw-footer`. */
  footerColor?: string
  borderColor?: string
  fontFamily: string
  /**
   * Visual face for chrome + cards. Seed always stamps `data-pw-look`.
   * `marketplace` = sàn (header `--pw-primary`, nền xám, giá `--pw-buy`).
   * Missing / other = `shop` (fashion-orange, hotel, food, blank).
   */
  look?: 'marketplace' | 'shop'
  logoUrl?: string | null
  /**
   * Favicon tab trình duyệt + `/favicon.ico` trên domain shop.
   * Độc lập logo header / footer / Chat mua. Thiếu thì engine tạo từ logoUrl.
   */
  faviconUrl?: string | null
  /**
   * Ảnh đại diện web app (PWA / apple-touch / icon 192·512). Vuông.
   * Thiếu thì engine lấy faviconUrl rồi logoUrl.
   */
  pwaIconUrl?: string | null
  /**
   * When true, preview/public prefer saved project/htmlSource from visual «Sửa nhanh»
   * instead of re-rendering from template pages.
   */
  useVisualHtml?: boolean
  /** Homepage has a separate mobile «Sửa nhanh» HTML (`index.mobile.html`). */
  useVisualMobileHtml?: boolean
  /** Homepage has a separate tablet «Sửa nhanh» HTML (`index.tablet.html`). */
  useVisualTabletHtml?: boolean
  /** Homepage has a separate laptop «Sửa nhanh» HTML (`index.laptop.html`). */
  useVisualLaptopHtml?: boolean
  /** Non-home pages that have a saved «Sửa nhanh» HTML override in project.files. */
  visualPageKeys?: string[]
  /** Non-home pages with a separate mobile «Sửa nhanh» HTML (`*.mobile.html`). */
  visualMobilePageKeys?: string[]
  /** Non-home pages with a separate tablet «Sửa nhanh» HTML (`*.tablet.html`). */
  visualTabletPageKeys?: string[]
  /** Non-home pages with a separate laptop «Sửa nhanh» HTML (`*.laptop.html`). */
  visualLaptopPageKeys?: string[]
  /** Category paths (`ao-nam`, `thoi-trang/ao`) with desktop «Sửa nhanh» HTML. */
  visualCategoryPaths?: string[]
  /** Category paths with mobile «Sửa nhanh» HTML. */
  visualMobileCategoryPaths?: string[]
  /** Category paths with tablet «Sửa nhanh» HTML. */
  visualTabletCategoryPaths?: string[]
  /** Category paths with laptop «Sửa nhanh» HTML. */
  visualLaptopCategoryPaths?: string[]
  /** Inventory UUIDs with desktop «Sửa nhanh» HTML (per product). */
  visualProductIds?: string[]
  /** Inventory UUIDs with mobile «Sửa nhanh» HTML. */
  visualMobileProductIds?: string[]
  /** Inventory UUIDs with tablet «Sửa nhanh» HTML. */
  visualTabletProductIds?: string[]
  /** Inventory UUIDs with laptop «Sửa nhanh» HTML. */
  visualLaptopProductIds?: string[]
  /** Custom CMS slugs (`/pages/{slug}`) with desktop «Sửa nhanh» HTML. */
  visualCmsSlugs?: string[]
  /** Custom CMS slugs with mobile «Sửa nhanh» HTML. */
  visualMobileCmsSlugs?: string[]
  /** Custom CMS slugs with tablet «Sửa nhanh» HTML. */
  visualTabletCmsSlugs?: string[]
  /** Custom CMS slugs with laptop «Sửa nhanh» HTML. */
  visualLaptopCmsSlugs?: string[]
  /** Sửa nhanh: ẩn nút chat nổi trên web khách. Nút Tư vấn / data-nanoai-open-chat vẫn mở chat. */
  hideChatLauncher?: boolean
  /** Logo icon Chat mua dùng chung mọi máy (desktop / tablet / mobile). Không phải logo shop. */
  chatIconLogoUrl?: string | null
  /**
   * Slogan / tagline shop. Một câu mọi máy. Dashboard Thương hiệu + AI viết lại.
   * Live bind `[data-pw-el="slogan"]` (thanh trên + chân trang).
   */
  slogan?: string | null
  /** Ngành / mặt hàng khách buôn bán — ngữ cảnh cho AI viết slogan. */
  sloganProducts?: string | null
  /** M3.2 — optional fixed bottom-right CTA above chat FAB. */
  floatingCta?: {
    enabled: boolean
    label: string
    href: string
    imageUrl?: string | null
  }
  /** Hồ sơ Doanh nghiệp & Cá nhân hóa Website do Admin tự nhập (đồng bộ Sửa nhanh = Live). */
  businessProfile?: PartnerSiteBusinessProfile | null
}

export type PartnerWebsiteSection = {
  id: string
  type: string
  props: Record<string, unknown>
}

export type PartnerWebsitePage = {
  slug: string
  title: string
  sections: PartnerWebsiteSection[]
}

export type PartnerWebsiteTemplateSite = {
  templateId: string
  theme: PartnerWebsiteTheme
  pages: PartnerWebsitePage[]
}

export type PartnerWebsiteTemplateRenderInput = {
  locale: WebLocale
  title: string
  templateId: string
  theme: PartnerWebsiteTheme
  pages: PartnerWebsitePage[]
  chatPath?: string
  siteSlug?: string
  logoUrl?: string | null
  enabledSectionTypes?: string[]
  /** Public template gallery: full shop chrome + static demo products (no live inventory). */
  samplePreview?: boolean
  /** Seed kit ẩn/hiện theo máy. */
  variant?: 'desktop' | 'laptop' | 'tablet' | 'mobile'
}

export type TemplateSectionEditOp =
  | { op: 'update'; sectionId: string; props: Record<string, unknown> }
  | { op: 'add'; pageSlug: string; type: string; props: Record<string, unknown>; afterSectionId?: string }
  | { op: 'remove'; sectionId: string }
  | { op: 'reorder'; pageSlug: string; sectionIds: string[] }

export type PartnerWebsiteTemplateEditPayload = {
  assistantMessage?: string
  theme?: Partial<PartnerWebsiteTheme>
  sectionOps?: TemplateSectionEditOp[]
}

export const DEFAULT_PARTNER_WEBSITE_THEME: PartnerWebsiteTheme = {
  primaryColor: '#f97316',
  accentColor: '#ea580c',
  backgroundColor: '#ffffff',
  textColor: '#1f2937',
  mutedColor: '#6b7280',
  buyButtonColor: '#f97316',
  cartButtonColor: '#6b7280',
  surfaceColor: '#fff7ed',
  footerColor: '#ffffff',
  borderColor: '#e5e7eb',
  fontFamily:
    '"Be Vietnam Pro", "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  logoUrl: null,
  faviconUrl: null,
}
