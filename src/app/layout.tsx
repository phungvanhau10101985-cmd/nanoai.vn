import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

/** Layout dùng headers() + children dùng cookies() — bắt buộc dynamic để tránh lỗi Suspense boundary (Next 14.2). */
export const dynamic = "force-dynamic";
import Script from "next/script";
import { loadAdminIntegrationsValueJsonByKey } from "@/lib/db/admin-integrations-settings-pg";
import { normalizeGoogleAdsConversionLabel } from "@/lib/partner-website/shop/normalize-ads-conversion-label";
import { metaClickIdHeadBootstrapJs } from "@/lib/tracking/meta-click-ids";
import { ensureMetaPixelAutomaticMatching } from "@/lib/tracking/meta-pixel-automatic-matching";
import { platformMetaPixelInitArgsJs } from "@/lib/partner-website/shop/partner-site-meta-advanced-matching";
import { fetchMessagingPartnerBySlugFromPg } from "@/lib/db/messaging-partners-pg";
import { isPgConfigured } from "@/lib/db/pool";
import { headers } from "next/headers";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { DepositCreditProvider } from "@/components/deposit-credit-context";
import { buildMetadata, buildJsonLdWebApplication, buildJsonLdOrganization, SITE_URL, SITE_NAME } from "@/lib/seo";
import { getBunnyPublicBase } from "@/lib/bunny-cdn-url";
import { JsonLd } from "@/components/seo-json-ld";
import {
  readLoginNextFromHeaders,
  isStudioEmbedFromPathWithQuery,
  readPartnerCustomDomainFromHeaders,
  readPartnerSiteSlugFromHeaders,
  partnerSiteSlugFromPathname,
} from '@/lib/auth/app-request-headers'
import { StudioEmbedLinkBridge } from '@/components/layout/studio-embed-link-bridge'
import { getCurrentWebLocale, getServerDictionary } from '@/lib/i18n/server'
import { clientDictionaryScriptSrc } from '@/lib/i18n/client-dictionary-script'
import { FloatingChatWidget } from '@/components/messaging/floating-chat-widget'
import { ScrollTopButton } from '@/components/layout/scroll-top-button'
import { parseSiteChatEmbed } from '@/lib/messaging/parse-site-chat-embed'
import { isReservedMessagingGuestSlug } from '@/lib/messaging/reserved-guest-slugs'
import { PlatformServiceWorkerRegistration } from '@/components/pwa/platform-service-worker-registration'
import {
  buildPartnerSiteNativeNavigationScript,
  PARTNER_SITE_NATIVE_NAV_SCRIPT_ID,
} from '@/lib/partner-website/shop/partner-site-account-native-navigation'
import {
  buildPartnerSiteImageSearchPageBootScript,
  PW_IMAGE_SEARCH_BOOT_SCRIPT_ID,
} from '@/lib/partner-website/shop/partner-site-image-search-page-boot'
import {
  buildPartnerShopGoogleTagInstall,
  buildPartnerShopGtmInstall,
  buildPartnerShopMetaPixelInstall,
  buildPartnerShopTiktokPixelInstall,
  type PartnerShopGoogleTagInstall,
  type PartnerShopGtmInstall,
  type PartnerShopMetaPixelInstall,
  type PartnerShopTiktokPixelInstall,
} from '@/lib/partner-website/shop/build-shop-tracking-head-snippets'
import { loadPartnerShopGoogleTagIdsBySlug } from '@/lib/partner-website/shop/load-partner-shop-google-tag-ids'
import { isPlatformAppHostname } from '@/lib/messaging/partner-custom-domain-platform-host'
import { resolveActivePartnerCustomDomainByHostPg } from '@/lib/db/messaging-partner-custom-domains-pg'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'
import {
  loadPartnerShopLiveBrandTheme,
  partnerShopLiveIconBust,
} from '@/lib/partner-website/promotions/partner-sale-icon-live'
import { buildPartnerShopFaviconMetadataIcons } from '@/lib/partner-website/shop/inject-partner-shop-favicon'
import { partnerSitePwaManifestPath } from '@/lib/partner-website/shop/partner-site-pwa'
import { shopBrowserChromeColor } from '@/lib/partner-website/template/partner-website-theme-tokens'
import { partnerShopDocumentVerification } from '@/lib/partner-website/shop/sanitize-partner-shop-custom-embed'
import { weddingDesignViewportBootScript } from '@/lib/wedding/wedding-design-viewport'
import { weddingCreateSourceBootstrapJs } from '@/lib/wedding/wedding-create-source'
import { WeddingCreateSourceCapture } from '@/components/wedding/wedding-create-source-capture'
import {
  AnalyticsTracker,
  CreditFeatureAccessGuard,
  InstallPrompt,
  MobileBottomBar,
  PushNotificationPrompt,
  ReferralCapture,
  ReferralClaimRunner,
  SwUpdateReload,
} from '@/components/layout/deferred-shell-widgets'
import { MobileKeyboardPin } from '@/components/mobile/mobile-keyboard-pin'
import { GuestCreationSync } from '@/components/guest-creations/guest-creation-sync'
const GA_MEASUREMENT_ID = "G-1KZ2PKX887";
const INTEGRATIONS_KEY = "admin_integrations_config";

type DomainVerificationTag = {
  name?: string;
  code?: string;
};

type AdminIntegrationsSettings = {
  googleTagId?: string;
  googleAnalyticsId?: string;
  googleTagManagerId?: string;
  facebookPixelId?: string;
  facebookCapiAccessToken?: string;
  googleAdsId?: string;
  googleAdsViewLabel?: string;
  googleAdsAddToCartLabel?: string;
  googleAdsPurchaseLabel?: string;
  tiktokPixelId?: string;
  webConsoleVerificationTag?: string;
  domainVerificationTags?: DomainVerificationTag[];
  /** Mã nhúng chat (tên mới). */
  chatEmbedCode?: string;
  /** Alias cũ trong JSON đã lưu — vẫn đọc khi chưa migrate. */
  nanoaiEmbedCode?: string;
};

type MetaTagPayload = {
  name?: string;
  property?: string;
  content: string;
};


async function loadAdminIntegrationsSettings(): Promise<AdminIntegrationsSettings> {
  if (!isPgConfigured()) return {};
  const fromPg = await loadAdminIntegrationsValueJsonByKey(INTEGRATIONS_KEY);
  if (fromPg != null && typeof fromPg === "object" && !Array.isArray(fromPg)) {
    return fromPg as AdminIntegrationsSettings;
  }
  return {};
}

function parseMetaTag(raw: string): MetaTagPayload | null {
  const source = raw.trim();
  if (!source) return null;

  const name = source.match(/name\s*=\s*["']([^"']+)["']/i)?.[1]?.trim();
  const property = source.match(/property\s*=\s*["']([^"']+)["']/i)?.[1]?.trim();
  const content = source.match(/content\s*=\s*["']([^"']+)["']/i)?.[1]?.trim();
  if (!content || (!name && !property)) return null;

  return { name, property, content };
}

function messagingGuestSlugFromPathname(pathname: string): string {
  const match = String(pathname || '').match(/^\/messaging\/p\/([^/]+)/)
  if (!match?.[1]) return ''
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

function extractMessagingPartnerSlugFromChatUrl(chatUrl: string): string | null {
  try {
    const u = new URL(chatUrl);
    const m = u.pathname.match(/\/messaging\/p\/([^/]+)/);
    return m?.[1] ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}

function normalizeShopName(title: string): string {
  const cleaned = title
    .replace(/^chat\s+/i, '')
    .replace(/\s+support\s+chat$/i, '')
    .trim()
  return cleaned || 'NanoAI'
}

function normalizeEmbedSrc(src: string, requestOrigin: string): string {
  try {
    const parsed = new URL(src);
    const isLocalHost =
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1";
    if (isLocalHost && requestOrigin) {
      return `${requestOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return src;
  } catch {
    return src;
  }
}

/** Khi chưa có mã nhúng trong admin DB: dùng NEXT_PUBLIC_CHAT_WIDGET_EMBED hoặc NEXT_PUBLIC_CHAT_WIDGET_SLUG (slug phải tồn tại trong messaging partners, nếu không iframe báo 404). */
function envChatEmbedHtml(requestOrigin: string): string {
  const full = process.env.NEXT_PUBLIC_CHAT_WIDGET_EMBED?.trim();
  if (full) return full;
  const slug = process.env.NEXT_PUBLIC_CHAT_WIDGET_SLUG?.trim();
  if (!slug || !requestOrigin) return "";
  const u = `${requestOrigin.replace(/\/$/, "")}/messaging/p/${encodeURIComponent(slug)}?embed=1`;
  return `<iframe src="${u}" title="Chat" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = headers()
  const forwardedHost = headerStore.get('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase()
  const rawHost = forwardedHost || headerStore.get('host')?.split(',')[0]?.trim().toLowerCase() || ''
  const host = rawHost.split(':')[0] ?? ''

  const partnerCustomDomain = readPartnerCustomDomainFromHeaders((name) => headerStore.get(name))
  const isCustomDomain = Boolean(partnerCustomDomain || (host && !isPlatformAppHostname(host)))

  const currentPathWithQuery = readLoginNextFromHeaders((name) => headerStore.get(name))
  const [currentPathname = ''] = currentPathWithQuery.split('?')
  let partnerSiteSlug =
    readPartnerSiteSlugFromHeaders((name) => headerStore.get(name)) ||
    partnerSiteSlugFromPathname(currentPathname)

  if (isCustomDomain && !partnerSiteSlug && host) {
    const row = await resolveActivePartnerCustomDomainByHostPg(host).catch(() => null)
    if (row?.site_slug) {
      partnerSiteSlug = row.site_slug.trim()
    }
  }

  const isShopSurface = isCustomDomain || currentPathname.startsWith('/site/') || Boolean(partnerSiteSlug)

  if (isShopSurface && partnerSiteSlug && !isReservedMessagingGuestSlug(partnerSiteSlug)) {
    const shop = await loadPartnerSiteShopContext(partnerSiteSlug).catch(() => null)
    if (shop) {
      const site = shop.site
      const name = site.title.trim() || site.partnerDisplayName || 'Shop'
      const live = await loadPartnerShopLiveBrandTheme({ partnerId: shop.partnerId, theme: site.theme }).catch(() => null)
      const theme = live?.theme || site.theme
      const icons = buildPartnerShopFaviconMetadataIcons({
        siteSlug: site.siteSlug,
        customDomain: isCustomDomain,
        faviconUrl: theme.faviconUrl,
        logoUrl: site.logoUrl,
        iconBust: partnerShopLiveIconBust(theme, site.logoUrl),
      })
      const verification = partnerShopDocumentVerification({
        googleSearchConsoleVerify: site.googleSearchConsoleVerify,
        googleMerchantCenterVerify: site.googleMerchantCenterVerify,
        facebookDomainVerification: site.facebookDomainVerification,
      })
      return {
        title: {
          default: name,
          template: '%s',
        },
        applicationName: name,
        manifest: partnerSitePwaManifestPath(
          site.siteSlug,
          isCustomDomain,
          shopBrowserChromeColor(theme).slice(1),
          partnerShopLiveIconBust(theme, site.logoUrl)
        ),
        appleWebApp: {
          capable: true,
          statusBarStyle: 'default',
          title: name,
        },
        icons,
        ...(verification ? { verification } : {}),
        other: {
          'mobile-web-app-capable': 'yes',
          'apple-mobile-web-app-capable': 'yes',
          'apple-mobile-web-app-title': name,
        },
      }
    }
  }

  if (isCustomDomain) {
    // Custom domain fallback: NEVER leak NanoAI branding or icons
    return {
      title: {
        default: host,
        template: '%s',
      },
      applicationName: host,
      manifest: `/manifest.webmanifest`,
      icons: {
        icon: [
          { url: '/favicon.ico', type: 'image/x-icon', sizes: '48x48' },
          { url: '/favicon.png', type: 'image/png', sizes: '48x48' },
          { url: '/pwa-icon/96', type: 'image/png', sizes: '96x96' },
          { url: '/pwa-icon/192', type: 'image/png', sizes: '192x192' },
          { url: '/pwa-icon/512', type: 'image/png', sizes: '512x512' },
          { url: '/pwa-icon/32', type: 'image/png', sizes: '32x32' },
        ],
        shortcut: [{ url: '/favicon.ico', type: 'image/x-icon' }],
        apple: [{ url: '/apple-touch-icon.png', type: 'image/png', sizes: '180x180' }],
      },
    }
  }

  // NanoAI platform default metadata
  return {
    ...buildMetadata({
      title: "Sáng tạo không giới hạn cùng AI",
      description: "Thiết kế, thử đồ, chỉnh ảnh và soạn giáo trình với NanoAI. Tin đầu mỗi hội thoại miễn phí. 1 credit = 6.000₫.",
      path: "/",
      keywords: ["NanoAI", "thử đồ online", "thử đồ ảo", "AI thử đồ", "phối đồ", "phục dựng ảnh", "làm nét ảnh", "ghép ảnh"],
    }),
    title: {
      default: "Sáng tạo không giới hạn cùng AI | NanoAI",
      template: "%s | NanoAI",
    },
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "NanoAI",
    },
    formatDetection: {
      telephone: false,
      email: false,
    },
    icons: {
      icon: [
        { url: "/favicon.png", sizes: "32x32", type: "image/png" },
        { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: [{ url: "/favicon.png", type: "image/png" }],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    other: {
      "mobile-web-app-capable": "yes",
      "apple-mobile-web-app-capable": "yes",
      "apple-mobile-web-app-status-bar-style": "default",
      "apple-mobile-web-app-title": "NanoAI",
    },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerStore = headers();
  const forwardedProto = headerStore.get("x-forwarded-proto");
  const forwardedHost = headerStore.get("x-forwarded-host");
  const host = forwardedHost || headerStore.get("host") || "";
  const protocol = forwardedProto || (process.env.NODE_ENV === "development" ? "http" : "https");
  const requestOrigin = host ? `${protocol}://${host}` : "";
  const currentPathWithQuery = readLoginNextFromHeaders((name) => headerStore.get(name));
  const [currentPathname = ""] = currentPathWithQuery.split("?");
  const partnerCustomDomain = readPartnerCustomDomainFromHeaders((name) => headerStore.get(name));
  const partnerSiteSlug =
    readPartnerSiteSlugFromHeaders((name) => headerStore.get(name)) ||
    partnerSiteSlugFromPathname(currentPathname);
  const isMessagingGuestPage = currentPathname.startsWith("/messaging/p/");
  const isWeddingPublicPage =
    currentPathname.startsWith("/thiep-moi-cuoi/") || currentPathname.startsWith("/thiep-mau/");
  const isPartnerWebsitePage =
    currentPathname.startsWith("/site/") || Boolean(partnerCustomDomain);
  const isStudioEmbed = isStudioEmbedFromPathWithQuery(currentPathWithQuery);
  const isTeacherExamPaperPage =
    currentPathname.startsWith("/giao-trinh/giao-vien/mo-de") ||
    currentPathname.startsWith("/tao-giao-trinh/giao-vien/mo-de");
  const isCustomerOwnedSurface =
    isMessagingGuestPage ||
    currentPathname.startsWith("/hospitality/p/") ||
    isWeddingPublicPage ||
    isPartnerWebsitePage;
  /** Trang chat khách / thiệp cưới / website shop: layout tối giản — không Header, Footer, chat widget. */
  const useMinimalEmbedLayout =
    isMessagingGuestPage || isWeddingPublicPage || isPartnerWebsitePage || isTeacherExamPaperPage;

  const settings = isPartnerWebsitePage ? ({} as AdminIntegrationsSettings) : await loadAdminIntegrationsSettings();
  const locale = getCurrentWebLocale()
  const { t } = getServerDictionary()
  const webAppLd = buildJsonLdWebApplication(
    SITE_NAME,
    t.app.defaultDescription,
    SITE_URL
  );
  const orgLd = buildJsonLdOrganization();
  const legacyGoogleTag = String(settings.googleTagId || "").trim();
  const gaRaw = String(settings.googleAnalyticsId || "").trim()
    || (legacyGoogleTag.startsWith("G-") ? legacyGoogleTag : "")
    || GA_MEASUREMENT_ID;
  const gaMeasurementId = /^G-[A-Z0-9-]+$/i.test(gaRaw) ? gaRaw : "";
  const gtmRaw = String(settings.googleTagManagerId || "").trim()
    || (legacyGoogleTag.startsWith("GTM-") ? legacyGoogleTag : "");
  const gtmContainerId = /^GTM-[A-Z0-9-]+$/i.test(gtmRaw) ? gtmRaw : "";
  const facebookPixelRaw = String(settings.facebookPixelId || '').trim()
  const facebookPixelId = /^\d{5,32}$/.test(facebookPixelRaw) ? facebookPixelRaw : ''
  const facebookCapiAccessToken = String(settings.facebookCapiAccessToken || '').trim()
  const googleAdsIdRaw = String(settings.googleAdsId || '').trim().toUpperCase()
  const googleAdsId = /^AW-[A-Z0-9]+$/.test(googleAdsIdRaw) ? googleAdsIdRaw : ''
  const googleAdsLabelsJson = JSON.stringify({
    view: normalizeGoogleAdsConversionLabel(settings.googleAdsViewLabel) || '',
    addToCart: normalizeGoogleAdsConversionLabel(settings.googleAdsAddToCartLabel) || '',
    purchase: normalizeGoogleAdsConversionLabel(settings.googleAdsPurchaseLabel) || '',
  }).replace(/</g, '\\u003c')
  const tiktokPixelIdRaw = String(settings.tiktokPixelId || '').trim()
  const metaTagCandidates = [
    String(settings.webConsoleVerificationTag || ""),
    ...((Array.isArray(settings.domainVerificationTags) ? settings.domainVerificationTags : [])
      .map((item) => String(item?.code || ""))),
  ];
  const metaTags = metaTagCandidates.map(parseMetaTag).filter((item): item is MetaTagPayload => Boolean(item));
  const embedFromDb = String(
    (settings.chatEmbedCode || "").trim() || settings.nanoaiEmbedCode || ""
  ).trim();
  const envEmbedExplicit =
    Boolean(process.env.NEXT_PUBLIC_CHAT_WIDGET_EMBED?.trim()) ||
    Boolean(process.env.NEXT_PUBLIC_CHAT_WIDGET_SLUG?.trim());
  const embedFromEnv = envChatEmbedHtml(requestOrigin);
  const embedIframeRaw = envEmbedExplicit
    ? embedFromEnv || embedFromDb
    : embedFromDb || embedFromEnv;
  const hostedChatIframe = parseSiteChatEmbed(embedIframeRaw);
  const hostedChatUrl = hostedChatIframe
    ? normalizeEmbedSrc(hostedChatIframe.src, requestOrigin)
    : "";

  /** Logo tròn trên nút nổi «Mở chat» (khi đóng); header khi mở: ưu tiên tên shop từ DB, không dùng «NanoAI» mặc định từ title iframe. */
  let widgetLauncherLogoUrl: string | null = null;
  let widgetShopName = normalizeShopName(hostedChatIframe?.title || "");
  // Widget toàn cục (FloatingChatWidget): iframe chat; đơn/giỏ/thử đồ nằm trong khung chat.
  // Nếu admin lỡ cấu hình `chatEmbedCode` trỏ tới một hotel partner thì KHÔNG render widget
  // trên site chính của NanoAI — workspace khách sạn có trải nghiệm/nhúng riêng, và site chính
  // không phải là website của khách chủ khách sạn.
  let globalEmbedIsHotelPartner = false;
  if (hostedChatUrl && isPgConfigured() && !isPartnerWebsitePage) {
    const slug = extractMessagingPartnerSlugFromChatUrl(hostedChatUrl);
    if (slug && !isReservedMessagingGuestSlug(slug)) {
      const row = await fetchMessagingPartnerBySlugFromPg(slug);
      widgetLauncherLogoUrl = row?.logo_url?.trim() || null;
      const dn = row?.display_name?.trim();
      if (dn) widgetShopName = dn;
      if (row?.industry_key === 'hotel') globalEmbedIsHotelPartner = true;
    }
  }

  const widgetText = {
    openLabel:
      locale === 'en'
        ? 'Open chat'
        : locale === 'zh'
          ? '打开聊天'
          : locale === 'ja'
            ? 'チャットを開く'
            : locale === 'ko'
              ? '채팅 열기'
              : 'Mở chat',
    closeLabel:
      locale === 'en'
        ? 'Close'
        : locale === 'zh'
          ? '关闭'
          : locale === 'ja'
            ? '閉じる'
            : locale === 'ko'
              ? '닫기'
              : 'Đóng',
    openFullPageLabel:
      locale === 'en'
        ? 'Open full page'
        : locale === 'zh'
          ? '全页打开'
          : locale === 'ja'
            ? '全画面で開く'
            : locale === 'ko'
              ? '전체 페이지 열기'
              : 'Mở toàn trang',
    languageSelectAriaLabel:
      locale === 'en'
        ? 'Language'
        : locale === 'zh'
          ? '语言'
          : locale === 'ja'
            ? '言語'
            : locale === 'ko'
              ? '언어'
              : 'Ngôn ngữ',
    ordersLabel:
      locale === 'en'
        ? 'Orders'
        : locale === 'zh'
          ? '订单'
          : locale === 'ja'
            ? '注文'
            : locale === 'ko'
              ? '주문'
              : 'Đơn hàng',
    cartLabel:
      locale === 'en'
        ? 'Cart'
        : locale === 'zh'
          ? '购物车'
          : locale === 'ja'
            ? 'カート'
            : locale === 'ko'
              ? '장바구니'
              : 'Giỏ hàng',
  }
  const shouldRenderGlobalChatWidget =
    Boolean(hostedChatIframe && hostedChatUrl) &&
    !globalEmbedIsHotelPartner &&
    !currentPathname.startsWith("/messaging/p/") &&
    !currentPathname.startsWith("/support-chat") &&
    !currentPathname.startsWith("/hospitality/") &&
    !currentPathname.startsWith("/dashboard") &&
    !isWeddingPublicPage;
  const shouldRenderGlobalMetaPixel =
    Boolean(facebookPixelId) &&
    !isCustomerOwnedSurface
  if (shouldRenderGlobalMetaPixel && facebookCapiAccessToken) {
    void ensureMetaPixelAutomaticMatching(facebookPixelId, facebookCapiAccessToken)
  }
  const shouldRenderGlobalGoogleTags = !isCustomerOwnedSurface
  const shouldRenderNanoAiSiteTags = !isCustomerOwnedSurface
  const platformTiktok = shouldRenderNanoAiSiteTags ? buildPartnerShopTiktokPixelInstall(tiktokPixelIdRaw) : null
  const shopGoogleTagSlug = isPartnerWebsitePage
    ? partnerSiteSlug
    : isMessagingGuestPage
      ? messagingGuestSlugFromPathname(currentPathname)
      : ''
  let shopGoogleTag: PartnerShopGoogleTagInstall | null = null
  let shopMetaPixel: PartnerShopMetaPixelInstall | null = null
  let shopTiktokPixel: PartnerShopTiktokPixelInstall | null = null
  let shopGtm: PartnerShopGtmInstall | null = null
  if (shopGoogleTagSlug && !isReservedMessagingGuestSlug(shopGoogleTagSlug)) {
    const ids = await loadPartnerShopGoogleTagIdsBySlug(shopGoogleTagSlug)
    if (ids) {
      shopGoogleTag = buildPartnerShopGoogleTagInstall({
        ga4MeasurementId: ids.ga4MeasurementId,
        googleAdsId: ids.googleAdsId,
      })
      shopMetaPixel = buildPartnerShopMetaPixelInstall(ids.facebookPixelId, shopGoogleTagSlug)
      shopTiktokPixel = buildPartnerShopTiktokPixelInstall(ids.tiktokPixelId)
      // Only load partner-controlled GTM containers on isolated partner custom domains,
      // never on the primary platform origin (prevents tenant GTM Custom HTML XSS on nanoai.vn).
      shopGtm = partnerCustomDomain ? buildPartnerShopGtmInstall(ids.gtmContainerId) : null
    }
  }
  const bunnyCdnOrigin = getBunnyPublicBase()
  const dictionaryScriptSrc = isPartnerWebsitePage ? null : clientDictionaryScriptSrc(locale)

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script id="wedding-create-source" dangerouslySetInnerHTML={{ __html: weddingCreateSourceBootstrapJs() }} />
        {dictionaryScriptSrc ? (
          <Script id="nanoai-dictionary" strategy="beforeInteractive" src={dictionaryScriptSrc} />
        ) : null}
        {isWeddingPublicPage ? (
          <script id="wedding-design-viewport" dangerouslySetInnerHTML={{ __html: weddingDesignViewportBootScript() }} />
        ) : null}
        <link rel="ai-catalog" type="application/json" href="/.well-known/ai-catalog.json" />
        <link rel="ard" type="application/json" href="/.well-known/ard.json" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs.txt" />
        {bunnyCdnOrigin ? <link rel="preconnect" href={bunnyCdnOrigin} crossOrigin="anonymous" /> : null}
        {isPartnerWebsitePage ? (
          <>
            <link rel="preconnect" href="https://img.alicdn.com" crossOrigin="anonymous" />
            <link rel="preconnect" href="https://gw.alicdn.com" crossOrigin="anonymous" />
          </>
        ) : null}
        {isPartnerWebsitePage ? (
          <script
            id="pw-shop-pwa-prompt"
            dangerouslySetInnerHTML={{
              __html:
                'window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__nanoaiShopPwaPrompt=e;});',
            }}
          />
        ) : null}
        {isPartnerWebsitePage && partnerSiteSlug ? (
          <>
            <script
              id={PARTNER_SITE_NATIVE_NAV_SCRIPT_ID}
              dangerouslySetInnerHTML={{
                __html: buildPartnerSiteNativeNavigationScript(partnerSiteSlug),
              }}
            />
            <script
              id={PW_IMAGE_SEARCH_BOOT_SCRIPT_ID}
              dangerouslySetInnerHTML={{
                __html: buildPartnerSiteImageSearchPageBootScript(partnerSiteSlug),
              }}
            />
          </>
        ) : null}
        {shopGoogleTag ? (
          <>
            <script id="pw-shop-gtag" dangerouslySetInnerHTML={{ __html: shopGoogleTag.inlineJs }} />
            <script id={shopGoogleTag.scriptId} async src={shopGoogleTag.src} />
          </>
        ) : null}
        {shopMetaPixel ? (
          <script id="pw-shop-meta-pixel" dangerouslySetInnerHTML={{ __html: shopMetaPixel.inlineJs }} />
        ) : null}
        {shopTiktokPixel ? (
          <script id="pw-shop-tiktok-pixel" dangerouslySetInnerHTML={{ __html: shopTiktokPixel.inlineJs }} />
        ) : null}
        {shopGtm ? (
          <script id="pw-shop-gtm" dangerouslySetInnerHTML={{ __html: shopGtm.inlineJs }} />
        ) : null}
        {shouldRenderNanoAiSiteTags
          ? metaTags.map((tag, index) =>
              tag.name ? (
                <meta key={`meta-name-${index}`} name={tag.name} content={tag.content} />
              ) : (
                <meta key={`meta-property-${index}`} property={tag.property} content={tag.content} />
              )
            )
          : null}
      </head>
      <body
        className={
          isPartnerWebsitePage
            ? 'antialiased min-h-screen safe-area-pb'
            : `${geistSans.variable} ${geistMono.variable} antialiased min-h-screen safe-area-pb`
        }
        suppressHydrationWarning
      >
        <MobileKeyboardPin />
        <WeddingCreateSourceCapture />
        {shopMetaPixel ? (
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              height="1"
              width="1"
              style={{ display: 'none' }}
              alt=""
              src={`https://www.facebook.com/tr?id=${encodeURIComponent(shopMetaPixel.pixelId)}&ev=PageView&noscript=1`}
            />
          </noscript>
        ) : null}
        {shopGtm ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(shopGtm.containerId)}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
            />
          </noscript>
        ) : null}
        {shouldRenderGlobalGoogleTags && gtmContainerId ? (
          <>
            <Script id="google-tag-manager" strategy="afterInteractive">
              {`
                (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
                new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
                j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
                'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
                })(window,document,'script','dataLayer','${gtmContainerId}');
              `}
            </Script>
            <noscript>
              <iframe
                src={`https://www.googletagmanager.com/ns.html?id=${gtmContainerId}`}
                height="0"
                width="0"
                style={{ display: "none", visibility: "hidden" }}
              />
            </noscript>
          </>
        ) : null}
        {shouldRenderGlobalGoogleTags && gaMeasurementId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                var __gaUa = (navigator.userAgent || '').trim();
                var __gaIsLikelyBot = /bot|crawler|spider|facebookexternalhit|facebot|meta-externalagent|meta-externalfetcher|slackbot|whatsapp|telegrambot|twitterbot|linkedinbot|bingbot|googlebot|yandex|duckduckbot|embedly|quora link preview|pinterest|discordbot|applebot/i.test(__gaUa);
                gtag('js', new Date());
                if (!__gaIsLikelyBot) {
                  window.__nanoPlatformGaId='${gaMeasurementId}';
                  gtag('config', '${gaMeasurementId}');
                  ${googleAdsId ? `gtag('config', '${googleAdsId}', { send_page_view: false }); window.__nanoPlatformGoogleAdsId='${googleAdsId}';` : ''}
                  window.__nanoPlatformGoogleAdsLabels=${googleAdsLabelsJson};
                }
              `}
            </Script>
          </>
        ) : null}
        {platformTiktok ? (
          <script id="nano-platform-tiktok-pixel" dangerouslySetInnerHTML={{ __html: platformTiktok.inlineJs }} />
        ) : null}
        {shouldRenderGlobalMetaPixel ? (
          <>
            <Script id="meta-pixel-base" strategy="afterInteractive">
              {`
                ${metaClickIdHeadBootstrapJs()}
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];t=b.createElement(e);t.async=!0;
                t.src=v;s=b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t,s)}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                if (!window.__nanoMetaPixelInited) {
                  fbq('init', ${JSON.stringify(facebookPixelId)}, ${platformMetaPixelInitArgsJs(facebookPixelId)});
                  window.__nanoMetaPixelInited = true;
                }
                if (!window.__nanoMetaPageViewTracked) {
                  fbq('track', 'PageView');
                  window.__nanoMetaPageViewTracked = true;
                }
              `}
            </Script>
            <noscript>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                height="1"
                width="1"
                style={{ display: 'none' }}
                alt=""
                src={`https://www.facebook.com/tr?id=${encodeURIComponent(
                  facebookPixelId
                )}&ev=PageView&noscript=1`}
              />
            </noscript>
          </>
        ) : null}
        {shouldRenderNanoAiSiteTags ? <AnalyticsTracker /> : null}
        <GuestCreationSync />
        {isCustomerOwnedSurface ? null : (
          <>
            <CreditFeatureAccessGuard />
            <ReferralCapture />
            <ReferralClaimRunner />
          </>
        )}
        {shouldRenderNanoAiSiteTags ? (
          <>
            <JsonLd data={webAppLd} />
            <JsonLd data={orgLd} />
          </>
        ) : null}
        {/*
          - Không bọc Header/main trong Suspense: Next 14.2 + Server Component dùng cookies() trong children
            gây "could not finish this Suspense boundary" trên trang chủ và nhiều route.
          - Trang nào cần boundary cho useSearchParams hãy bọc cục bộ trong chính trang đó.
        */}
        {useMinimalEmbedLayout ? (
          <main>{children}</main>
        ) : isStudioEmbed ? (
          <DepositCreditProvider>
            <main data-studio-embed="1" className="min-h-screen">{children}</main>
            <StudioEmbedLinkBridge />
          </DepositCreditProvider>
        ) : (
          <>
            <PlatformServiceWorkerRegistration />
            <Header />
            <DepositCreditProvider>
              <main data-nanoai-shell="" className="pb-16 md:pb-0">{children}</main>
              <Footer />
              <MobileBottomBar />
              <InstallPrompt />
              <PushNotificationPrompt />
              <SwUpdateReload />
              {shouldRenderGlobalChatWidget ? (
                <FloatingChatWidget
                  chatUrl={hostedChatUrl}
                  title={hostedChatIframe?.title || 'Chat widget'}
                  shopName={widgetShopName}
                  launcherLogoUrl={widgetLauncherLogoUrl}
                  loading={hostedChatIframe?.loading || 'lazy'}
                  referrerPolicy={
                    hostedChatIframe?.referrerPolicy as
                      | React.IframeHTMLAttributes<HTMLIFrameElement>['referrerPolicy']
                      | undefined
                  }
                  openLabel={widgetText.openLabel}
                  closeLabel={widgetText.closeLabel}
                  openFullPageLabel={widgetText.openFullPageLabel}
                  languageSelectAriaLabel={widgetText.languageSelectAriaLabel}
                  ordersLabel={widgetText.ordersLabel}
                  cartLabel={widgetText.cartLabel}
                  leaveRoomBelowLauncher
                />
              ) : null}
              <ScrollTopButton />
            </DepositCreditProvider>
          </>
        )}
      </body>
    </html>
  );
}
