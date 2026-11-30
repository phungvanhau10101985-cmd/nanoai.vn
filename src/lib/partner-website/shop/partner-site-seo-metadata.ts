import type { Metadata } from 'next'
import { resolvePartnerSiteAbsoluteUrl } from './partner-site-absolute-url'
import { isPlatformAppHostname } from '@/lib/messaging/partner-custom-domain-platform-host'
import { buildPartnerShopFaviconMetadataIcons } from './inject-partner-shop-favicon'

/**
 * Metadata riêng cho trang shop công khai `/site/{slug}/...` (và alias trên custom domain).
 *
 * Khác `buildMetadata()` (dùng cho trang platform NanoAI) ở 2 điểm quan trọng phát hiện khi audit
 * SEO danh mục/PDP so với 188-com-vn:
 * 1. KHÔNG append " | NanoAI" vào title — mỗi shop là 1 thương hiệu riêng, không phải trang của
 *    nền tảng. Caller tự ghép tên shop vào title nếu cần (category/products page đã làm vậy).
 * 2. Canonical/OG url dùng `resolvePartnerSiteAbsoluteUrl` (đọc header custom domain) thay vì
 *    origin tĩnh của platform — tránh canonical trỏ sai domain khi shop dùng domain riêng.
 * 3. OG image là ảnh shop (sản phẩm, logo, favicon). Không fallback `nanoai.vn/og-image.png`.
 */
export interface PartnerSiteSEOConfig {
  siteSlug: string
  /** Subpath tương đối gốc shop, vd '/', '/products', '/c/ao-thun', '/products/ao-thun-nam-123'. */
  path: string
  title: string
  description: string
  /** Tên hiển thị của shop — dùng cho og:site_name. */
  siteName: string
  noIndex?: boolean
  /** L3 trống: noindex nhưng follow để Google vẫn đi link SP. Mặc định nofollow khi noIndex. */
  followWhenNoIndex?: boolean
  /** Ảnh thật (sản phẩm/danh mục/logo shop). Trống thì dùng favicon shop, không dùng ảnh NanoAI. */
  image?: string | null
  keywords?: string[]
  locale?: string
  type?: 'website' | 'article'
  /** Query canonical đã whitelist (min_price, max_price, page, size, style_tag, sort, color). */
  search?: string
  /** URL favicon tùy chỉnh của shop */
  faviconUrl?: string | null
  /** Token bust cache icon */
  iconBust?: string | null
  /** Icons ghi đè hoàn toàn icons nền tảng NanoAI. */
  icons?: Metadata['icons']
}

function isShopOgImageUrl(value: string): boolean {
  const url = value.trim()
  if (!/^https?:\/\//i.test(url)) return false
  return !/\/og-image\.png(?:$|\?)/i.test(url)
}

/** Ảnh Zalo/Facebook đọc. Shop nào thì ảnh shop đó — không logo nền tảng. */
export function resolvePartnerSiteOgImage(input: {
  image?: string | null
  faviconUrl?: string | null
  origin: string
  siteSlug: string
  customDomain: boolean
}): string {
  const image = String(input.image || '').trim()
  const favicon = String(input.faviconUrl || '').trim()
  if (isShopOgImageUrl(image)) return image
  if (isShopOgImageUrl(favicon)) return favicon
  const origin = input.origin.replace(/\/$/, '')
  const path = input.customDomain
    ? '/favicon.png'
    : `/site/${encodeURIComponent(input.siteSlug)}/favicon.png`
  return `${origin}${path}`
}

export function buildPartnerSiteMetadata(config: PartnerSiteSEOConfig): Metadata {
  const {
    siteSlug,
    path,
    title,
    description,
    siteName,
    noIndex = false,
    followWhenNoIndex = false,
    image,
    keywords = [],
    locale = 'vi_VN',
    type = 'website',
    search,
  } = config

  const urlBase = resolvePartnerSiteAbsoluteUrl(siteSlug, path)
  const url = search ? `${urlBase.split('?')[0]}?${search}` : urlBase
  const origin = (() => {
    try {
      return new URL(url).origin
    } catch {
      return ''
    }
  })()
  const keywordsStr = keywords.length > 0 ? keywords.join(', ') : undefined
  // S0.10 — hreflang self-tag from site locale (vi/en/zh/ja/ko or og locale like vi_VN).
  const hreflang = String(locale || 'vi')
    .trim()
    .toLowerCase()
    .replace(/[_-].*$/, '')
    .replace(/[^a-z]/g, '')
    .slice(0, 8) || 'vi'

  const hostname = (() => {
    try {
      return new URL(origin).hostname
    } catch {
      return ''
    }
  })()
  const customDomain = Boolean(hostname && !isPlatformAppHostname(hostname))
  const resolvedOgImage = resolvePartnerSiteOgImage({
    image,
    faviconUrl: config.faviconUrl,
    origin: origin || `https://${hostname}`,
    siteSlug,
    customDomain,
  })
  const resolvedIcons =
    config.icons ??
    (siteSlug
      ? buildPartnerShopFaviconMetadataIcons({
          siteSlug,
          customDomain,
          faviconUrl: config.faviconUrl,
          logoUrl: image,
          iconBust: config.iconBust,
        })
      : undefined)

  return {
    // absolute: root layout template is `%s | NanoAI` — shop tabs must not show the platform name.
    title: { absolute: title },
    description,
    keywords: keywordsStr,
    metadataBase: new URL(origin),
    icons: resolvedIcons,
    alternates: {
      canonical: url,
      languages: { [hreflang]: url },
    },
    robots: noIndex
      ? {
          index: false,
          follow: followWhenNoIndex,
          googleBot: { index: false, follow: followWhenNoIndex },
        }
      : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
    openGraph: {
      type,
      locale,
      url,
      siteName,
      title,
      description,
      images: [{ url: resolvedOgImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [resolvedOgImage],
    },
  }
}
