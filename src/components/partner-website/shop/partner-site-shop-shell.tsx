'use client'

import {
  Bell,
  ChevronLeft,
  Heart,
  Home,
  Menu,
  MessageCircle,
  Package,
  ShoppingBag,
  UserRound,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, memo } from 'react'
import { PW_LIVE_DOM_DEVICE_JS } from '@/lib/partner-website/shop/infer-live-visual-request-device'
import type { WebLocale } from '@/lib/i18n/config'
import {
  PartnerSiteChatWidgetProvider,
  usePartnerSiteChatWidget,
} from '@/components/partner-website/shop/partner-site-chat-widget-provider'
import {
  PartnerSiteCategoryMegaMenu,
  PartnerSiteCategoryMobileAccordion,
  PartnerSiteCategoryNavPills,
  PartnerSiteCategorySeoRow,
  usePartnerCategoryFineHover,
  usePartnerShopHeadBackFace,
  usePartnerShopMobileCategoryFace,
} from '@/components/partner-website/shop/partner-site-category-mega-menu'
import { PartnerSiteShopSearchBar } from '@/components/partner-website/shop/partner-site-shop-search-bar'
import { PartnerSiteShopTrackingBootstrap } from '@/components/partner-website/shop/partner-site-shop-tracking-bootstrap'
import { PartnerSiteBirthGenderPromptModal } from '@/components/partner-website/shop/partner-site-birth-gender-prompt-modal'
import { PartnerSitePwaInstallPromptModal } from '@/components/partner-website/shop/partner-site-pwa-install-prompt-modal'
import { PartnerSiteLoginChromeLink } from '@/components/partner-website/shop/partner-site-login-chrome-link'
import { PartnerSiteCartAddedModal } from '@/components/partner-website/shop/partner-site-cart-added-modal'
import { ShopCdnImg } from '@/components/ui/shop-cdn-img'
import { CART_ADDED_MODAL_COPY, releasePartnerShopBodyScroll } from '@/lib/partner-website/shop/partner-site-cart-added-modal'
import { PartnerSiteNewsletterForm } from '@/components/partner-website/shop/partner-site-newsletter-form'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import {
  partnerSiteAccountTabPath,
  partnerSiteCartApiPath,
  partnerSiteCartPath,
  partnerSiteCategoriesApiPath,
  partnerSiteInfoPath,
  partnerSiteNotificationsApiPath,
  partnerSiteStorefrontProductHref,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { type PartnerCategoryTreeNode } from '@/lib/partner-website/category/partner-category-types'
import {
  PARTNER_CATEGORY_MEGA_CLOSE_MS,
  splitPartnerCategoryNavTree,
} from '@/lib/partner-website/shop/partner-site-category-mega-menu'
import {
  getPartnerSiteCategoryNavLabels,
  getPartnerSiteShopNavPaths,
} from '@/lib/partner-website/shop/partner-site-shop-nav-config'
import {
  DEFAULT_PARTNER_SITE_FOOTER_LINKS,
  PARTNER_SITE_FOOTER_COLUMN_ORDER,
  groupPartnerSiteFooterLinks,
  normalizePartnerSiteNavLinks,
  resolvePartnerSiteNavHref,
  visibleSortedNavLinks,
  withPartnerSiteFooterLegalLinks,
} from '@/lib/partner-website/shop/partner-site-nav-footer'
import { footerLinkKitKind, PW_FOOTER_KIT_MOIT, PW_FOOTER_MOIT_HREF } from '@/lib/partner-website/shop/partner-site-footer-kit'
import { buildPartnerSiteChromeToggleBootstrapScript } from '@/lib/partner-website/shop/build-partner-site-chrome-toggle-bootstrap-script'
import { buildPartnerSiteSearchBootstrapScript } from '@/lib/partner-website/shop/build-partner-site-search-bootstrap-script'
import { buildPartnerSiteShopActionsBootstrapScript } from '@/lib/partner-website/shop/build-partner-site-shop-actions-bootstrap-script'
import {
  PARTNER_WEBSITE_LOOK_MARKETPLACE,
  resolvePartnerWebsiteLook,
  type PartnerWebsiteLook,
} from '@/lib/partner-website/shop/marketplace-shop-look-css'
import {
  partnerShopLiveCssHref,
  PARTNER_SHOP_LIVE_CSS_LINK_ID,
} from '@/lib/partner-website/shop/partner-shop-live-css-href'
import { buildThemeCssVarBlock, PW_THEME_ROOT_STYLE_ID } from '@/lib/partner-website/template/partner-website-theme-tokens'
import {
  PARTNER_SHOP_CHROME_FLOAT_SCRIPT,
  PW_CHROME_FLOAT_SCRIPT_ID,
} from '@/lib/partner-website/shop/chrome-float-widgets'
import {
  PARTNER_SHOP_LOGO_HOST_SCRIPT,
  PARTNER_SHOP_LOGO_HOST_SCRIPT_ID,
} from '@/lib/partner-website/shop/partner-shop-logo-host-script'
import {
  PARTNER_SHOP_STICK_HEADER_SCRIPT,
  PARTNER_SHOP_STICK_HEADER_SCRIPT_ID,
} from '@/lib/partner-website/shop/stick-header-elements'
import {
  PARTNER_SHOP_STAY_SCROLL_SCRIPT,
  PW_STAY_SCROLL_SCRIPT_ID,
} from '@/lib/partner-website/shop/stay-scroll-elements'
import {
  PARTNER_SHOP_MOBILE_HEADER_LOGO_SCRIPT,
  PARTNER_SHOP_MOBILE_HEADER_LOGO_SCRIPT_ID,
} from '@/lib/partner-website/shop/mobile-header-logo-collapse'
import {
  PARTNER_SHOP_MOBILE_HEAD_BACK_SCRIPT,
  PARTNER_SHOP_MOBILE_HEAD_BACK_SCRIPT_ID,
} from '@/lib/partner-website/shop/mobile-header-back'
import {
  PARTNER_SHOP_LISTING_HEAD_SCRIPT,
  PARTNER_SHOP_LISTING_HEAD_SCRIPT_ID,
  PW_LISTING_FILTER_SLOT_ATTR,
} from '@/lib/partner-website/shop/listing-head'
import {
  PARTNER_SHOP_SCROLL_PIN_SCRIPT,
  PARTNER_SHOP_SCROLL_PIN_SCRIPT_ID,
} from '@/lib/partner-website/shop/partner-site-scroll-pin'
import {
  extractVisualDocumentCssText,
  extractVisualDocumentStyleLinks,
} from '@/lib/partner-website/shop/merge-visual-home-styles'
import type { LiveNavRowItem } from '@/lib/partner-website/shop/featured-categories'
import {
  VISUAL_HOME_CHROME_SPLIT_CSS,
  hasVisualHomeChrome,
  pickVisualHomeChrome,
  visualChromeAfterMain,
  visualChromeBeforeMain,
  type VisualHomeChromeByDevice,
} from '@/lib/partner-website/shop/visual-home-chrome'
import type { PartnerWebsiteTheme } from '@/lib/partner-website/template/partner-website-template-types'
import { applyShopBrowserThemeColorToDocument } from '@/lib/partner-website/template/partner-website-theme-tokens'
import { htmlHasVisibleChromeChatMua } from '@/lib/partner-website/visual-editor/chrome-widgets'
import type { VisualDeviceVariant } from '@/lib/partner-website/visual-editor/visual-device-query'
import type { PartnerSiteShopTrackingConfig } from '@/lib/partner-website/shop/partner-site-shop-tracking-types'
import { usePartnerSiteGuestSession } from '@/hooks/use-partner-site-guest-session'
import { capturePartnerAffiliateReferralOnClient } from '@/lib/partner-website/shop/partner-site-affiliate'
import {
  buildPartnerShopLoginHref,
  getPartnerShopBrowserReturnLocation,
  isPartnerShopLoginPath,
} from '@/lib/partner-website/shop/partner-site-shop-auth-redirect'
import { consumePartnerSiteGoogleAuthHandoffFromWindow } from '@/lib/partner-website/shop/partner-site-google-auth-handoff-client'
import { flushPartnerSitePendingCartAfterAuth } from '@/lib/partner-website/shop/flush-partner-site-pending-cart'
import {
  PartnerSiteShopProvider,
  usePartnerSiteShop,
} from '@/lib/partner-website/shop/partner-site-shop-context'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'
import { PW_EL, PW_LISTING_CATEGORY_ATTR, PW_PAGE, PW_REGION, type PwPageKind } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import { partnerShopSloganFromTheme } from '@/lib/partner-website/shop/partner-site-shop-slogan'
import { rewritePartnerSiteCustomDomainHtmlPaths } from '@/lib/partner-website/shop/rewrite-partner-site-custom-domain-html'
import {
  PARTNER_LIVE_HOIST_HOST_SEL,
  dedupePartnerShopLiveHeaders,
  stripPartnerLiveHoistHosts,
  stripPartnerLiveSaleBanners,
} from '@/lib/partner-website/shop/strip-partner-live-hoist-hosts'
import { PartnerSiteAccountNavLayout } from '@/components/partner-website/shop/partner-site-account-nav-layout'
import { PartnerSiteSaleCalendarBanner } from '@/components/partner-website/shop/partner-site-sale-calendar-banner'
import { PartnerSiteHolidayTheme } from '@/components/partner-website/shop/partner-site-holiday-theme'
import { PartnerSiteContactChannelsFab } from '@/components/partner-website/shop/partner-site-contact-channels-fab'
import { PartnerSiteLiveDeviceCookieSync } from '@/components/partner-website/shop/partner-site-live-device-cookie-sync'
import { partnerSitePageShowsAccountNav } from '@/lib/partner-website/shop/partner-site-account-nav'
import { ensurePartnerPwaInstallListener } from '@/lib/partner-website/shop/partner-site-pwa-install'
import {
  ensurePartnerShopServiceWorkerRegistration,
  PW_SHOP_NOTIFICATIONS_REFRESH_EVENT,
} from '@/lib/partner-website/shop/partner-site-push-subscribe-client'

export type PartnerSiteShopShellProps = {
  siteSlug: string
  partnerSlug: string
  title: string
  logoUrl: string | null
  theme: PartnerWebsiteTheme
  locale: WebLocale
  chatPath: string
  tracking: PartnerSiteShopTrackingConfig
  activeNav?: 'home' | 'products' | 'sale' | 'account' | 'cart' | 'wishlist'
  /** Sửa nhanh — loại trang (home / listing / …). */
  pageKind?: PwPageKind
  /** W2.3 — optional merchant nav/footer overrides. */
  navJson?: unknown | null
  footerJson?: unknown | null
  /** Homepage visual HTML chrome, copied onto every React shop page of that device. */
  visualChromeByDevice?: VisualHomeChromeByDevice | null
  visualChromeStyles?: string
  /** GD03 look from homepage HTML + theme — React pages stamp `.pw-shop`, not only `<html>`. */
  chromeLook?: PartnerWebsiteLook | null
  previewDevice?: VisualDeviceVariant | null
  /** First paint — hàng pill API, không chữ mẫu Thời trang / Túi xách. */
  initialNavRow?: LiveNavRowItem[]
  initialShowNavAll?: boolean
  /** Login stays full-width even though pageKind is account. */
  hideAccountNav?: boolean
  /** Trang soạn tìm kiếm mobile — ẩn header/footer/dock (188 `/tim-kiem`). */
  hideChrome?: boolean
  /** Server pathname — account sidebar active item without `usePathname`. */
  pathname?: string
  /** Live `/c/{path}` — hide leftover featured/hub tiles; keep the product grid. */
  listingCategory?: boolean
  children: React.ReactNode
}

function mountHtmlBootstraps(hostId: string, html: string) {
  if (typeof document === 'undefined') return
  if (document.getElementById(hostId)) return
  const host = document.createElement('div')
  host.id = hostId
  host.setAttribute('hidden', '')
  host.innerHTML = html
  document.body.appendChild(host)
  host.querySelectorAll('script').forEach((old) => {
    const next = document.createElement('script')
    next.textContent = old.textContent
    Array.from(old.attributes).forEach((attr) => next.setAttribute(attr.name, attr.value))
    old.replaceWith(next)
  })
}

function VisualHomeChromeRuntime({
  siteSlug,
  locale,
}: {
  siteSlug: string
  locale: WebLocale
}) {
  useLayoutEffect(() => {
    const win = window as Window & { __pwReactShopChrome?: number }
    win.__pwReactShopChrome = 1
    stripPartnerLiveHoistHosts()
    stripPartnerLiveSaleBanners(document)
    dedupePartnerShopLiveHeaders()
    const sweepHoistedHeads = () => {
      if (document.querySelector(PARTNER_LIVE_HOIST_HOST_SEL)) stripPartnerLiveHoistHosts()
      stripPartnerLiveSaleBanners(document)
      dedupePartnerShopLiveHeaders()
    }
    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver((records) => {
            for (const rec of records) {
              for (const node of rec.addedNodes) {
                if (!(node instanceof Element)) continue
                if (
                  node.matches?.(PARTNER_LIVE_HOIST_HOST_SEL) ||
                  node.querySelector?.(PARTNER_LIVE_HOIST_HOST_SEL)
                ) {
                  sweepHoistedHeads()
                  return
                }
              }
            }
          })
        : null
    mo?.observe(document.body, { childList: true })
    mountHtmlBootstraps(
      `pw-visual-home-chrome-runtime-${siteSlug}`,
      [
        buildPartnerSiteChromeToggleBootstrapScript({ siteSlug, locale }),
        buildPartnerSiteSearchBootstrapScript({ siteSlug, locale }),
        buildPartnerSiteShopActionsBootstrapScript({ siteSlug, locale }),
      ].join('\n')
    )
    const scripts: Array<[string, string]> = [
      [PARTNER_SHOP_LOGO_HOST_SCRIPT_ID, PARTNER_SHOP_LOGO_HOST_SCRIPT],
      [PW_CHROME_FLOAT_SCRIPT_ID, PARTNER_SHOP_CHROME_FLOAT_SCRIPT],
      [PW_STAY_SCROLL_SCRIPT_ID, PARTNER_SHOP_STAY_SCROLL_SCRIPT],
      [PARTNER_SHOP_STICK_HEADER_SCRIPT_ID, PARTNER_SHOP_STICK_HEADER_SCRIPT],
      [PARTNER_SHOP_MOBILE_HEADER_LOGO_SCRIPT_ID, PARTNER_SHOP_MOBILE_HEADER_LOGO_SCRIPT],
      [PARTNER_SHOP_MOBILE_HEAD_BACK_SCRIPT_ID, PARTNER_SHOP_MOBILE_HEAD_BACK_SCRIPT],
      [PARTNER_SHOP_LISTING_HEAD_SCRIPT_ID, PARTNER_SHOP_LISTING_HEAD_SCRIPT],
    ]
    for (const [id, body] of scripts) {
      if (document.getElementById(id)) continue
      const s = document.createElement('script')
      s.id = id
      s.textContent = body
      document.body.appendChild(s)
    }
    return () => {
      mo?.disconnect()
      win.__pwReactShopChrome = 0
    }
  }, [locale, siteSlug])
  return null
}

function visualHomeChromeHtml(
  byDevice: VisualHomeChromeByDevice,
  previewDevice: VisualDeviceVariant | null,
  slot: 'before' | 'after',
  siteSlug: string,
  customDomain: boolean
): { html: string; split: boolean } {
  const slice = (chrome: NonNullable<ReturnType<typeof pickVisualHomeChrome>>) =>
    rewritePartnerSiteCustomDomainHtmlPaths(
      slot === 'before' ? visualChromeBeforeMain(chrome) : visualChromeAfterMain(chrome),
      siteSlug,
      customDomain
    )
  if (previewDevice) {
    const chrome = pickVisualHomeChrome(byDevice, previewDevice)
    return { html: chrome ? slice(chrome) : '', split: false }
  }
  const desk = byDevice.desktop ? slice(byDevice.desktop) : ''
  const lap = byDevice.laptop ? slice(byDevice.laptop) : ''
  const tab = byDevice.tablet ? slice(byDevice.tablet) : ''
  const mob = byDevice.mobile ? slice(byDevice.mobile) : ''
  const parts: string[] = []
  if (desk) parts.push(`<div class="pw-visual-desktop" data-pw-visual-device="desktop">${desk}</div>`)
  if (lap) parts.push(`<div class="pw-visual-laptop" data-pw-visual-device="laptop">${lap}</div>`)
  if (tab) parts.push(`<div class="pw-visual-tablet" data-pw-visual-device="tablet">${tab}</div>`)
  if (mob) parts.push(`<div class="pw-visual-mobile" data-pw-visual-device="mobile">${mob}</div>`)
  return { html: parts.join('\n'), split: parts.length > 1 }
}

function VisualHomeDocumentStyles({ html }: { html: string }) {
  if (!html.trim()) return null
  const css = extractVisualDocumentCssText(html)
  const links = extractVisualDocumentStyleLinks(html)
  if (!css && links.length === 0) return null
  return (
    <>
      {links.map((link) => (
        <link
          key={`${link.rel}:${link.href}`}
          rel={link.rel}
          href={link.href}
          {...(link.as ? { as: link.as } : {})}
          {...(link.crossOrigin ? { crossOrigin: link.crossOrigin } : {})}
          data-pw-home-chrome-css="1"
        />
      ))}
      {css ? <style data-pw-home-chrome-css="1" dangerouslySetInnerHTML={{ __html: css }} /> : null}
    </>
  )
}

const frozenVisualChromeHtml = new Map<string, string>()

function VisualChromeHtmlSlot({ html, freezeKey }: { html: string; freezeKey: string }) {
  const frozen = useRef(html)
  if (html && !frozenVisualChromeHtml.get(freezeKey)) frozenVisualChromeHtml.set(freezeKey, html)
  const kept = frozenVisualChromeHtml.get(freezeKey) || html
  if (!frozen.current && kept) frozen.current = kept
  const markup = frozen.current || kept
  if (!markup) return null
  return (
    <div
      style={{ display: 'contents' }}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}

const VisualChromeHtmlSlotMemo = memo(VisualChromeHtmlSlot)

const VISUAL_HOME_DEVICE_WRAP =
  '.pw-visual-desktop, .pw-visual-laptop, .pw-visual-tablet, .pw-visual-mobile'

function visibleShopHeader(shop: HTMLElement): HTMLElement | null {
  const headers = shop.querySelectorAll<HTMLElement>(
    'header.pw-header, header.pw-shop-header, [data-pw-region="header"]'
  )
  for (const el of headers) {
    const wrap = el.closest(VISUAL_HOME_DEVICE_WRAP)
    if (wrap && getComputedStyle(wrap).display === 'none') continue
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') continue
    if (el.getBoundingClientRect().height <= 0) continue
    return el
  }
  return null
}

function applyStickyHeadOffset(shop: HTMLElement) {
  const header = visibleShopHeader(shop)
  const height = header ? Math.round(header.getBoundingClientRect().height) : 0
  shop.style.setProperty('--pw-sticky-head', `${height}px`)
}

function visualChromeHasVisibleChatMua(byDevice?: VisualHomeChromeByDevice | null): boolean {
  if (!byDevice) return false
  return [byDevice.desktop, byDevice.laptop, byDevice.tablet, byDevice.mobile].some(
    (chrome) =>
      Boolean(chrome) &&
      htmlHasVisibleChromeChatMua(
        `${chrome!.topbar}${chrome!.header}${chrome!.footer}${chrome!.bottomNav}${chrome!.floats}`
      )
  )
}

function PartnerSiteShopShellInner({
  siteSlug,
  title,
  logoUrl,
  theme,
  locale,
  tracking,
  activeNav = 'products',
  pageKind,
  footerJson = null,
  visualChromeByDevice = null,
  visualChromeStyles = '',
  chromeLook = null,
  previewDevice = null,
  hideAccountNav = false,
  hideChrome = false,
  initialNavRow = [],
  initialShowNavAll = false,
  pathname: pathnameProp = '',
  listingCategory = false,
  children,
}: PartnerSiteShopShellProps) {
  const t = getPartnerSiteShopCopy(locale)
  const n = getPartnerSiteCategoryNavLabels(locale)
  const slogan = partnerShopSloganFromTheme(theme)
  const { openChat } = usePartnerSiteChatWidget()
  const customDomain = usePartnerSiteCustomDomain()
  const paths = getPartnerSiteShopNavPaths(siteSlug, customDomain)
  const handleHeadBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back()
      return
    }
    window.location.assign(paths.home)
  }, [paths.home])
  const [loginHref, setLoginHref] = useState(paths.login)
  useEffect(() => {
    setLoginHref(
      buildPartnerShopLoginHref(
        siteSlug,
        getPartnerShopBrowserReturnLocation(siteSlug, { customDomain }),
        { customDomain }
      )
    )
  }, [customDomain, siteSlug])
  const footerLinks = visibleSortedNavLinks(
    withPartnerSiteFooterLegalLinks(normalizePartnerSiteNavLinks(footerJson, DEFAULT_PARTNER_SITE_FOOTER_LINKS))
  )
  const footerGroups = groupPartnerSiteFooterLinks(footerLinks)
  const footerColumnTitle: Record<(typeof PARTNER_SITE_FOOTER_COLUMN_ORDER)[number], string> = {
    shop: t.footerColShop,
    shopping: t.footerColShopping,
    support: t.footerColSupport,
    legal: t.footerColLegal,
  }
  const footerLabel = (hrefKey: string, override?: string | null) => {
    if (override?.trim()) return override.trim()
    const map: Record<string, string> = {
      about: n.about,
      contact: n.contact,
      stores: n.stores,
      lookbook: n.lookbook,
      products: t.navProducts,
      sale: n.sale,
      wishlist: t.navFavorites,
      'size-guide': n.sizeGuide,
      faq: n.faq,
      shipping: n.shipping,
      returns: n.returns,
      payment: n.payment,
      privacy: n.privacy,
      terms: n.terms,
      'how-to-buy': n.howToBuy,
      'brand-origin': n.brandOrigin,
      'reviews-policy': n.reviewsPolicy,
      trust: n.trust,
      company: n.company,
      blog: n.blog,
      home: t.navHome,
      cart: t.navCart,
      orders: t.navOrders,
      account: t.navAccount,
    }
    return map[hrefKey] || hrefKey
  }
  const infoPath = (key: string) =>
    partnerSiteInfoPath(
      siteSlug,
      key as
        | 'about'
        | 'contact'
        | 'faq'
        | 'sale'
        | 'shipping'
        | 'returns'
        | 'privacy'
        | 'terms'
        | 'payment'
        | 'how-to-buy'
        | 'brand-origin'
        | 'reviews-policy'
        | 'trust'
        | 'company'
        | 'thank-you'
        | 'stores'
        | 'lookbook'
        | 'size-guide'
        | 'blog',
      { customDomain }
    )
  const { ready, isAuthenticated, authHeaders, captureFromResponse } = usePartnerSiteGuestSession(siteSlug)
  const { cartCount, setCartCount, registerCartLoader } = usePartnerSiteShop()

  useEffect(() => {
    const run = () => {
      capturePartnerAffiliateReferralOnClient({
        siteSlug,
        authHeaders: ready && isAuthenticated ? authHeaders() : undefined,
      })
    }
    run()
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ siteSlug?: string }>).detail
      if (detail?.siteSlug && detail.siteSlug !== siteSlug.trim().toLowerCase()) return
      run()
    }
    window.addEventListener('pw-partner-site-guest-session-change', onChange)
    return () => window.removeEventListener('pw-partner-site-guest-session-change', onChange)
  }, [authHeaders, isAuthenticated, ready, siteSlug])
  const [pendingCartAdded, setPendingCartAdded] = useState<{
    name: string
    imageUrl?: string | null
    productHref?: string | null
  } | null>(null)
  const [categoryTree, setCategoryTree] = useState<PartnerCategoryTreeNode[] | null>(null)
  const [seoSizeNodes, setSeoSizeNodes] = useState<PartnerCategoryTreeNode[]>([])
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const categoriesRef = useRef<HTMLDivElement | null>(null)
  const categoriesLeaveTimer = useRef<number | null>(null)
  const catGestureAt = useRef(0)
  const catGestureRender = useRef(false)
  const fineHover = usePartnerCategoryFineHover()
  const mobileCatFace = usePartnerShopMobileCategoryFace(previewDevice)
  const headBackFace = usePartnerShopHeadBackFace(previewDevice)

  useLayoutEffect(() => {
    const html = document.documentElement
    if (!previewDevice) return
    html.setAttribute('data-pw-scene-lock', previewDevice)
    return () => {
      if (html.getAttribute('data-pw-scene-lock') === previewDevice) {
        html.removeAttribute('data-pw-scene-lock')
      }
    }
  }, [previewDevice])

  useEffect(() => {
    if (!pageKind) return
    const html = document.documentElement
    html.setAttribute('data-pw-page', pageKind)
    return () => {
      if (html.getAttribute('data-pw-page') === pageKind) {
        html.removeAttribute('data-pw-page')
      }
    }
  }, [pageKind])

  useLayoutEffect(() => {
    const html = document.documentElement
    if (listingCategory) html.setAttribute(PW_LISTING_CATEGORY_ATTR, '1')
    else html.removeAttribute(PW_LISTING_CATEGORY_ATTR)
    return () => {
      if (html.getAttribute(PW_LISTING_CATEGORY_ATTR) === '1') {
        html.removeAttribute(PW_LISTING_CATEGORY_ATTR)
      }
    }
  }, [listingCategory])

  useLayoutEffect(() => {
    const btn = categoriesRef.current?.querySelector<HTMLElement>('[data-pw-chrome-btn="categories"]')
    if (!btn) return
    const win = window as Window & {
      __pwShopToggleCat?: (target: Element | null, x?: number, y?: number) => void
      __pwShopPendingCatTap?: { x: number; y: number; at: number } | null
    }
    const prev = win.__pwShopToggleCat
    const owned = (target: Element | null) => !!target && (target === btn || btn.contains(target))
    win.__pwShopToggleCat = (target, x, y) => {
      const hit =
        target ?? (typeof x === 'number' && typeof y === 'number' ? document.elementFromPoint(x, y) : null)
      if (!owned(hit)) {
        prev?.(target, x, y)
        return
      }
      const now = Date.now()
      if (catGestureAt.current && now - catGestureAt.current < 400) return
      catGestureAt.current = now
      catGestureRender.current = true
      setCategoriesOpen((open) => !open)
    }
    const pending = win.__pwShopPendingCatTap
    if (pending && Date.now() - pending.at < 800) {
      const hit = document.elementFromPoint(pending.x, pending.y)
      if (owned(hit)) {
        win.__pwShopPendingCatTap = null
        catGestureAt.current = Date.now()
        catGestureRender.current = true
        setCategoriesOpen(true)
      }
    }
    return () => {
      if (win.__pwShopToggleCat) win.__pwShopToggleCat = prev
    }
  }, [])

  useLayoutEffect(() => {
    if (!catGestureRender.current) return
    catGestureRender.current = false
    const now = Date.now()
    catGestureAt.current = now
    ;(window as Window & { __pwCatIgnoreClickUntil?: number }).__pwCatIgnoreClickUntil = now + 450
  }, [categoriesOpen])

  useEffect(() => {
    if (!categoriesOpen) return
    const header = categoriesRef.current?.closest('header, .pw-shop-header, .pw-header')
    const top = header ? Math.round(header.getBoundingClientRect().bottom) : 56
    document.documentElement.style.setProperty('--pw-cat-sheet-top', `${top}px`)
  }, [categoriesOpen, mobileCatFace])

  useEffect(() => {
    if (!categoriesOpen) return
    const onPointerDown = (event: MouseEvent) => {
      const wrap = categoriesRef.current
      const target = event.target
      if (wrap && target instanceof Node && wrap.contains(target)) return
      const path = typeof event.composedPath === 'function' ? event.composedPath() : []
      if (wrap && path.includes(wrap)) return
      if (target instanceof Element && target.closest('[data-pw-el="cat-toggle"],[data-pw-cat-toggle],.pw-shop-cat-btn,.pw-cat-btn,[data-pw-chrome-btn="categories"]')) {
        return
      }
      setCategoriesOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCategoriesOpen(false)
    }
    const onNavClose = () => setCategoriesOpen(false)
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pw-shop-close-cat-panels', onNavClose)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pw-shop-close-cat-panels', onNavClose)
    }
  }, [categoriesOpen])

  const loadCartCount = useCallback(async (): Promise<number> => {
    const res = await fetch(partnerSiteCartApiPath(siteSlug, { countOnly: true }), {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
    captureFromResponse(res)
    const json = (await res.json().catch(() => ({}))) as { count?: number; items?: Array<{ quantity?: number }> }
    const count =
      typeof json.count === 'number'
        ? Math.max(0, Math.round(json.count) || 0)
        : Array.isArray(json.items)
          ? json.items.reduce((sum, item) => sum + Math.max(0, Number(item?.quantity) || 1), 0)
          : 0
    setCartCount(count)
    return count
  }, [authHeaders, captureFromResponse, setCartCount, siteSlug])

  useEffect(() => {
    registerCartLoader(loadCartCount)
  }, [loadCartCount, registerCartLoader])

  useLayoutEffect(() => {
    releasePartnerShopBodyScroll()
    if (activeNav === 'cart') setPendingCartAdded(null)
  }, [activeNav])

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (isPartnerShopLoginPath(window.location.pathname, siteSlug)) return
    let cancelled = false
    void (async () => {
      const handed = await consumePartnerSiteGoogleAuthHandoffFromWindow({
        siteSlug,
        authHeaders,
        captureFromResponse,
      })
      if (cancelled) return
      if (!isAuthenticated && !handed) return
      const result = await flushPartnerSitePendingCartAfterAuth({
        siteSlug,
        pathname: window.location.pathname,
        authHeaders,
        captureFromResponse,
      })
      if (cancelled) return
      if (!result.flushed) return
      await loadCartCount()
      if (result.buyNow) {
        window.location.replace(partnerSiteCartPath(siteSlug, { customDomain }))
        return
      }
      if (result.last && activeNav !== 'cart') {
        setPendingCartAdded({
          name: result.last.name || '',
          imageUrl: result.last.image_url,
          productHref: partnerSiteStorefrontProductHref(siteSlug, {
            inventoryId: result.last.inventory_id,
            name: result.last.name,
            productUrl: result.last.product_url,
            customDomain,
          }),
        })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [activeNav, authHeaders, captureFromResponse, customDomain, isAuthenticated, loadCartCount, siteSlug])

  useEffect(() => {
    // The cart screen loads the same payload and updates the shared badge itself.
    // Avoid sending two identical authenticated cart requests during navigation.
    if (!ready || activeNav === 'cart') return
    void loadCartCount().then(() => {
      document.dispatchEvent(new Event('pw-cart-updated'))
    })
  }, [activeNav, loadCartCount, ready])

  useEffect(() => {
    if (!ready || !isAuthenticated) {
      setUnreadNotifications(0)
      return
    }
    let cancelled = false
    const loadUnread = async () => {
      const res = await fetch(partnerSiteNotificationsApiPath(siteSlug, { unread: true }), {
        credentials: 'same-origin',
        headers: authHeaders(),
      })
      captureFromResponse(res)
      const json = (await res.json().catch(() => ({}))) as { unreadCount?: number }
      if (!cancelled) {
        setUnreadNotifications(Math.max(0, Number(json.unreadCount ?? 0) || 0))
        document.dispatchEvent(new Event('pw-shop-notifications-refresh'))
      }
    }
    void loadUnread()
    const id = window.setInterval(() => void loadUnread(), 60_000)
    const onRefresh = () => {
      void loadUnread()
    }
    window.addEventListener(PW_SHOP_NOTIFICATIONS_REFRESH_EVENT, onRefresh)
    return () => {
      cancelled = true
      window.clearInterval(id)
      window.removeEventListener(PW_SHOP_NOTIFICATIONS_REFRESH_EVENT, onRefresh)
    }
  }, [authHeaders, captureFromResponse, isAuthenticated, ready, siteSlug])

  // W5.5 — per-shop SW (never NanoAI public/sw.js) + capture install prompt early.
  useEffect(() => {
    ensurePartnerPwaInstallListener()
    if (!('serviceWorker' in navigator)) return
    void ensurePartnerShopServiceWorkerRegistration(siteSlug, customDomain)
  }, [customDomain, siteSlug])

  // W4.8 — mega menu thật từ cây danh mục (active). Rỗng = shop chưa cấu hình danh mục
  // -> fallback nhãn cố định cũ bên dưới (W4.3, không phá site đang publish).
  useEffect(() => {
    let cancelled = false
    const load = () => {
      fetch(partnerSiteCategoriesApiPath(siteSlug))
        .then((res) => (res.ok ? res.json() : null))
        .then((json: { tree?: PartnerCategoryTreeNode[]; menuTree?: PartnerCategoryTreeNode[]; seoSizes?: PartnerCategoryTreeNode[] } | null) => {
          if (cancelled) return
          const split = splitPartnerCategoryNavTree(json?.tree ?? json?.menuTree ?? [], locale)
          setCategoryTree(split.menuTree)
          setSeoSizeNodes(split.seoSizeNodes)
        })
        .catch(() => {
          if (!cancelled) {
            setCategoryTree([])
            setSeoSizeNodes([])
          }
        })
    }
    const deferNav = pageKind === 'cart' || pageKind === 'account'
    let timer = 0
    if (!deferNav || categoriesOpen) {
      load()
    } else {
      timer = window.setTimeout(load, 1200)
    }
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [categoriesOpen, locale, pageKind, siteSlug])

  const hasCategoryTree = Boolean(categoryTree && categoryTree.length > 0)
  const shopLook = resolvePartnerWebsiteLook(
    theme,
    chromeLook === PARTNER_WEBSITE_LOOK_MARKETPLACE
      ? '<html data-pw-look="marketplace"></html>'
      : undefined
  )
  const useVisualChrome = hasVisualHomeChrome(visualChromeByDevice)
  const visualBeforeHtml = useMemo(
    () =>
      useVisualChrome && visualChromeByDevice
        ? visualHomeChromeHtml(visualChromeByDevice, previewDevice, 'before', siteSlug, customDomain).html
        : '',
    [customDomain, previewDevice, siteSlug, useVisualChrome, visualChromeByDevice]
  )
  const visualAfterHtml = useMemo(
    () =>
      useVisualChrome && visualChromeByDevice
        ? visualHomeChromeHtml(visualChromeByDevice, previewDevice, 'after', siteSlug, customDomain).html
        : '',
    [customDomain, previewDevice, siteSlug, useVisualChrome, visualChromeByDevice]
  )
  useLayoutEffect(() => {
    if (pageKind) document.documentElement.setAttribute('data-pw-page', pageKind)
    if (listingCategory) document.documentElement.setAttribute(PW_LISTING_CATEGORY_ATTR, '1')
    if (document.getElementById(PARTNER_SHOP_LISTING_HEAD_SCRIPT_ID)) return
    const s = document.createElement('script')
    s.id = PARTNER_SHOP_LISTING_HEAD_SCRIPT_ID
    s.textContent = PARTNER_SHOP_LISTING_HEAD_SCRIPT
    document.body.appendChild(s)
  }, [listingCategory, pageKind])
  useLayoutEffect(() => {
    const win = window as Window & { __pwScrollPin?: number }
    if (win.__pwScrollPin) return
    if (document.getElementById(PARTNER_SHOP_SCROLL_PIN_SCRIPT_ID)) return
    const s = document.createElement('script')
    s.id = PARTNER_SHOP_SCROLL_PIN_SCRIPT_ID
    s.textContent = PARTNER_SHOP_SCROLL_PIN_SCRIPT
    document.body.appendChild(s)
  }, [])
  useLayoutEffect(() => {
    const rootLook =
      document.querySelector('[data-pw-inline-visual-root]')?.getAttribute('data-pw-look') ||
      document.querySelector('[data-pw-live-chrome]')?.getAttribute('data-pw-look') ||
      ''
    const look = rootLook === 'marketplace' || rootLook === 'shop' ? rootLook : shopLook
    document.documentElement.setAttribute('data-pw-look', look)
    applyShopBrowserThemeColorToDocument(document, theme)
    return () => {
      if (document.documentElement.getAttribute('data-pw-look') === look) {
        document.documentElement.removeAttribute('data-pw-look')
      }
    }
  }, [shopLook, theme])
  useLayoutEffect(() => {
    const shop = document.querySelector('.pw-shop')
    if (!(shop instanceof HTMLElement)) return
    const apply = () => applyStickyHeadOffset(shop)
    apply()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null
    ro?.observe(shop)
    const header = visibleShopHeader(shop)
    if (header) ro?.observe(header)
    window.addEventListener('resize', apply)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', apply)
    }
  }, [previewDevice, useVisualChrome, visualBeforeHtml])
  return (
    <div
      className="pw-shop"
      data-pw-look={shopLook}
      {...(pageKind ? { 'data-pw-page': pageKind } : {})}
      {...(listingCategory ? { [PW_LISTING_CATEGORY_ATTR]: '1' } : {})}
    >
      <script
        id="pw-react-scene-lock"
        dangerouslySetInnerHTML={{
          __html: previewDevice
            ? `document.documentElement.setAttribute("data-pw-scene-lock",${JSON.stringify(previewDevice)});`
            : `${PW_LIVE_DOM_DEVICE_JS};(function(){var d=document.documentElement;if(d.getAttribute("data-pw-edit-device")||d.getAttribute("data-pw-scene-lock"))return;var key=pwLiveDomDevice();if(key)d.setAttribute("data-pw-scene-lock",key);})();`,
        }}
      />
      <PartnerSiteLiveDeviceCookieSync />
      <PartnerSiteShopTrackingBootstrap tracking={tracking} />
      {hideChrome || hideAccountNav ? null : (
        <>
          <PartnerSiteBirthGenderPromptModal siteSlug={siteSlug} shopTitle={title} locale={locale} />
          <PartnerSitePwaInstallPromptModal siteSlug={siteSlug} shopTitle={title} locale={locale} />
        </>
      )}
      <link id={PARTNER_SHOP_LIVE_CSS_LINK_ID} rel="stylesheet" href={partnerShopLiveCssHref(siteSlug, theme)} />
      <style
        id={PW_THEME_ROOT_STYLE_ID}
        dangerouslySetInnerHTML={{ __html: `:root,html,body,#pw-theme-root{${buildThemeCssVarBlock(theme)}}` }}
      />
      {hideChrome ? (
        <main className="pw-shop-main pw-shop-main-compose">{children}</main>
      ) : (
      <>
      {useVisualChrome ? (
        <>
          <VisualHomeChromeRuntime siteSlug={siteSlug} locale={locale} />
          <VisualHomeDocumentStyles html={visualChromeStyles} />
          <style
            id="pw-visual-home-chrome-split"
            dangerouslySetInnerHTML={{ __html: VISUAL_HOME_CHROME_SPLIT_CSS }}
          />
          {visualBeforeHtml ? (
            <VisualChromeHtmlSlotMemo
              html={visualBeforeHtml}
              freezeKey={`${siteSlug}:${previewDevice || 'auto'}:before`}
            />
          ) : null}
        </>
      ) : (
      <>
      <div className="pw-shop-topbar" data-pw-region={PW_REGION.topbar}>
        <div className="pw-shop-topbar-inner">
          {slogan ? (
            <span className="pw-slogan" data-pw-el={PW_EL.slogan} data-pw-slogan="1">
              {slogan}
            </span>
          ) : null}
          <a href={partnerSiteAccountTabPath(siteSlug, 'contact', { customDomain })} data-pw-el={PW_EL.link}>{n.contact}</a>
          <a href={partnerSiteAccountTabPath(siteSlug, 'wishlist', { customDomain })} data-pw-el={PW_EL.link}>{t.navFavorites}</a>
          <a href={partnerSiteAccountTabPath(siteSlug, 'orders', { customDomain })} data-pw-el={PW_EL.link}>{t.navOrders}</a>
          <PartnerSiteLoginChromeLink
            siteSlug={siteSlug}
            loginHref={loginHref}
            accountHref={paths.account}
            loginLabel={n.login}
          />
        </div>
      </div>

      <header className="pw-shop-header" data-pw-region={PW_REGION.header}>
        <div className="pw-shop-header-inner">
          <div className="pw-shop-brand-cluster">
            {headBackFace && pageKind && pageKind !== PW_PAGE.home ? (
              <button
                type="button"
                className="pw-shop-cat-btn pw-head-back pw-chrome-icon-only"
                data-pw-chrome-btn="back"
                data-pw-head-back="1"
                aria-label={t.navBack}
                onClick={handleHeadBack}
              >
                <span className="pw-chrome-icon-wrap">
                  <ChevronLeft className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
                </span>
                <span className="pw-chrome-btn-label">{t.navBack}</span>
              </button>
            ) : null}
            <div
              className="pw-chrome-cat-wrap"
              ref={categoriesRef}
              onMouseEnter={() => {
                if (!fineHover || mobileCatFace) return
                if (categoriesLeaveTimer.current != null) {
                  window.clearTimeout(categoriesLeaveTimer.current)
                  categoriesLeaveTimer.current = null
                }
                setCategoriesOpen(true)
              }}
              onMouseLeave={() => {
                if (!fineHover || mobileCatFace) return
                if (categoriesLeaveTimer.current != null) window.clearTimeout(categoriesLeaveTimer.current)
                categoriesLeaveTimer.current = window.setTimeout(() => {
                  setCategoriesOpen(false)
                }, PARTNER_CATEGORY_MEGA_CLOSE_MS)
              }}
            >
            <button
              type="button"
              className="pw-shop-cat-btn"
              data-pw-el={PW_EL.catToggle}
              data-pw-chrome-btn="categories"
              data-pw-cat-toggle="1"
              aria-expanded={categoriesOpen}
              aria-controls="pw-shop-cat-panel"
                onClick={(event) => {
                  const win = window as Window & { __pwCatSwallowClick?: number }
                  if (win.__pwCatSwallowClick && event.detail !== 0) {
                    win.__pwCatSwallowClick = 0
                    return
                  }
                  if (catGestureAt.current && Date.now() - catGestureAt.current < 800) {
                    return
                  }
                  if (fineHover && !mobileCatFace && categoriesOpen) return
                  setCategoriesOpen((open) => !open)
                }}
            >
              <Menu className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
              <span>{t.navCategories}</span>
            </button>
            {categoriesOpen && mobileCatFace ? (
              <button
                type="button"
                className="pw-cat-acc-backdrop"
                aria-label={t.cartAddedClose}
                onClick={(event) => {
                  const win = window as Window & { __pwCatIgnoreClickUntil?: number; __pwCatSwallowClick?: number }
                  if (win.__pwCatSwallowClick && event.detail !== 0) {
                    win.__pwCatSwallowClick = 0
                    return
                  }
                  if (win.__pwCatIgnoreClickUntil && Date.now() < win.__pwCatIgnoreClickUntil) {
                    return
                  }
                  setCategoriesOpen(false)
                }}
              />
            ) : null}
            {categoriesOpen ? (
              <nav id="pw-shop-cat-panel" className="pw-shop-cat-panel pw-cat-mega is-open" aria-label={t.navCategories}>
                {hasCategoryTree ? (
                  mobileCatFace ? (
                    <PartnerSiteCategoryMobileAccordion
                      tree={categoryTree!}
                      siteSlug={siteSlug}
                      locale={locale}
                      productsHref={paths.products}
                      saleHref={paths.sale}
                      newArrivalsLabel={n.newArrivals}
                      saleLabel={n.sale}
                      hoverHint={t.categoryMegaHint}
                      customDomain={customDomain}
                      onNavigate={() => setCategoriesOpen(false)}
                      onClose={() => setCategoriesOpen(false)}
                    />
                  ) : (
                  <PartnerSiteCategoryMegaMenu
                    tree={categoryTree!}
                    siteSlug={siteSlug}
                    locale={locale}
                    productsHref={paths.products}
                    saleHref={paths.sale}
                    newArrivalsLabel={n.newArrivals}
                    saleLabel={n.sale}
                    hoverHint={t.categoryMegaHint}
                    customDomain={customDomain}
                    onNavigate={() => setCategoriesOpen(false)}
                  />
                  )
                ) : (
                  <>
                    <a href={paths.products} data-pw-el={PW_EL.navLink} onClick={() => setCategoriesOpen(false)}>
                      {n.newArrivals}
                    </a>
                    <a href={paths.products} data-pw-el={PW_EL.navLink} onClick={() => setCategoriesOpen(false)}>
                      {n.clothing}
                    </a>
                    <a href={paths.products} data-pw-el={PW_EL.navLink} onClick={() => setCategoriesOpen(false)}>
                      {n.bags}
                    </a>
                    <a href={paths.products} data-pw-el={PW_EL.navLink} onClick={() => setCategoriesOpen(false)}>
                      {n.shoes}
                    </a>
                    <a href={paths.products} data-pw-el={PW_EL.navLink} onClick={() => setCategoriesOpen(false)}>
                      {n.accessories}
                    </a>
                    <a href={paths.sale} className="is-sale" data-pw-el={PW_EL.navLink} onClick={() => setCategoriesOpen(false)}>
                      {n.sale}
                    </a>
                  </>
                )}
              </nav>
            ) : null}
            </div>
            {logoUrl ? (
              <a href={paths.home} className="pw-shop-brand">
                <ShopCdnImg className="pw-shop-logo" data-pw-el={PW_EL.logo} src={logoUrl} alt={title} />
                <span className="pw-wordmark" data-pw-el={PW_EL.wordmark}>{title}</span>
              </a>
            ) : (
              <a href={paths.home} className="pw-shop-brand">
                <img
                  className="pw-shop-logo"
                  data-pw-el={PW_EL.logo}
                  data-pw-logo-empty="1"
                  src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                  alt=""
                />
                <span className="pw-wordmark" data-pw-el={PW_EL.wordmark}>{title}</span>
              </a>
            )}
          </div>

          <PartnerSiteShopSearchBar
            siteSlug={siteSlug}
            locale={locale}
            previewDevice={previewDevice}
            shopTitle={title}
          />

          <div className="pw-shop-header-actions">
            <a
              href={paths.account}
              className="pw-shop-icon-btn"
              data-pw-el={PW_EL.account}
              data-pw-chrome-btn="account"
              aria-label={t.navAccount}
              onClick={() => setCategoriesOpen(false)}
            >
              <UserRound className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
              <span className="pw-shop-icon-label">{t.navAccount}</span>
            </a>
            <a
              href={partnerSiteAccountTabPath(siteSlug, 'notifications', { customDomain })}
              className="pw-shop-icon-btn"
              aria-label={t.accountNotifications}
            >
              <Bell className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
              <span className="pw-shop-icon-label">{t.accountNotifications}</span>
              {unreadNotifications > 0 ? (
                <span className="pw-shop-cart-badge">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>
              ) : null}
            </a>
            <a href={partnerSiteAccountTabPath(siteSlug, 'wishlist', { customDomain })} className="pw-shop-icon-btn" aria-label={t.navFavorites}>
              <Heart className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
              <span className="pw-shop-icon-label">{t.navFavorites}</span>
            </a>
            <button
              type="button"
              className="pw-shop-icon-btn pw-chat-open pw-chrome-icon-only"
              data-pw-chrome-btn="chat"
              data-pw-chrome-float="1"
              data-nanoai-open-chat=""
              {...(theme.chatIconLogoUrl ? { 'data-pw-chat-icon-logo': '1' } : {})}
              aria-label={t.navChat}
              onClick={() => openChat()}
            >
              <span className="pw-chrome-icon-wrap">
                {theme.chatIconLogoUrl || logoUrl ? (
                  <img
                    src={theme.chatIconLogoUrl || logoUrl || ''}
                    alt=""
                    className="pw-chrome-chat-logo"
                    width={22}
                    height={22}
                    draggable={false}
                  />
                ) : (
                  <MessageCircle className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
                )}
              </span>
              <span className="pw-shop-icon-label">{t.navChat}</span>
            </button>
            <a href={partnerSiteAccountTabPath(siteSlug, 'cart', { customDomain })} className="pw-shop-icon-btn" data-pw-el={PW_EL.cart} aria-label={t.navCart}>
              <ShoppingBag className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
              <span className="pw-shop-icon-label">{t.navCart}</span>
              {cartCount > 0 ? (
                <span className="pw-shop-cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>
              ) : null}
            </a>
          </div>
        </div>
        <PartnerSiteCategorySeoRow
          nodes={seoSizeNodes}
          siteSlug={siteSlug}
          locale={locale}
          customDomain={customDomain}
          ariaLabel={t.categorySeoRowAria}
        />
        <nav
          className="pw-shop-nav-row"
          data-pw-region={PW_REGION.nav}
          data-pw-personalize-nav="recent-categories"
          {...(initialNavRow.length ? { 'data-pw-nav-live': '1' } : {})}
          aria-label="Shop"
        >
          {initialNavRow.length || hasCategoryTree ? (
            <PartnerSiteCategoryNavPills
              tree={categoryTree || []}
              pills={initialNavRow.length ? initialNavRow : undefined}
              showNavAll={initialNavRow.length ? initialShowNavAll : undefined}
              siteSlug={siteSlug}
              locale={locale}
              productsHref={paths.products}
              saleHref={paths.sale}
              newArrivalsLabel={n.newArrivals}
              saleLabel={n.sale}
              expandLabel={t.categoryExpand}
              collapseLabel={t.categoryCollapse}
              customDomain={customDomain}
            />
          ) : null}
        </nav>
      </header>
      </>
      )}
      <PartnerSiteHolidayTheme siteSlug={siteSlug} locale={locale} />
      <PartnerSiteSaleCalendarBanner
        siteSlug={siteSlug}
        locale={locale}
        pageKind={pageKind}
        hideOnAuth={hideAccountNav}
      />
      {pageKind === PW_PAGE.listing ? (
        <div {...{ [PW_LISTING_FILTER_SLOT_ATTR]: '1' }} className="pw-listing-filter-slot" />
      ) : null}

      <main className="pw-shop-main">
        {partnerSitePageShowsAccountNav(pageKind, { hideAccountNav }) ? (
          <PartnerSiteAccountNavLayout
            siteSlug={siteSlug}
            locale={locale}
            pathname={pathnameProp}
            unreadNotifications={unreadNotifications}
          >
            {children}
          </PartnerSiteAccountNavLayout>
        ) : (
          children
        )}
      </main>

      {useVisualChrome ? (
        visualAfterHtml ? (
          <VisualChromeHtmlSlotMemo
            html={visualAfterHtml}
            freezeKey={`${siteSlug}:${previewDevice || 'auto'}:after`}
          />
        ) : null
      ) : (
      <>
      <footer className="pw-shop-footer" data-pw-region={PW_REGION.footer} data-pw-bg-role="footer" data-pw-token="footer" data-pw-footer="full">
        <div className="pw-shop-footer-inner">
          <div className="pw-shop-footer-brand" data-pw-footer-kit="brand">
            {logoUrl ? (
              <a href={paths.home}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <ShopCdnImg className="pw-shop-footer-logo" data-pw-el={PW_EL.logo} src={logoUrl} alt={title} />
              </a>
            ) : null}
            <p className="pw-shop-footer-name">{title}</p>
            <p className="pw-shop-footer-hint" data-pw-el={PW_EL.slogan} data-pw-slogan="1">
              {slogan || t.footerBrandHint}
            </p>
            <PartnerSiteNewsletterForm siteSlug={siteSlug} locale={locale} />
          </div>
          {PARTNER_SITE_FOOTER_COLUMN_ORDER.map((colId) => {
            const items = footerGroups[colId]
            if (!items.length) return null
            const heading = footerColumnTitle[colId]
            return (
              <nav
                key={colId}
                className="pw-shop-footer-col"
                data-pw-el={PW_EL.col}
                data-pw-footer-kit={`col:${colId}`}
                aria-label={heading}
              >
                <h3>{heading}</h3>
                <ul>
                  {items.map((item) => (
                    <li key={item.id}>
                      <a
                        href={resolvePartnerSiteNavHref(item.hrefKey, paths, infoPath)}
                        data-pw-el={PW_EL.link}
                        data-pw-footer-kit={footerLinkKitKind(item.hrefKey)}
                      >
                        {footerLabel(item.hrefKey, item.labelOverride)}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )
          })}
        </div>
        <div className="pw-shop-footer-bar" data-pw-el={PW_EL.copyright} data-pw-footer-kit="copyright">
          <p>
            {t.footerCopyright
              .replace('{year}', String(new Date().getFullYear()))
              .replace('{shop}', title)}
          </p>
          <p>{t.footerPaymentHint}</p>
          <a
            className="pw-shop-footer-moit"
            href={PW_FOOTER_MOIT_HREF}
            target="_blank"
            rel="noopener noreferrer"
            data-pw-el={PW_EL.link}
            data-pw-footer-kit={PW_FOOTER_KIT_MOIT}
          >
            {t.footerMoitTitle}
          </a>
        </div>
      </footer>

      <nav className="pw-shop-bottom-nav" data-pw-region={PW_REGION.nav} aria-label="Mobile">
          <a href={paths.home} className={activeNav === 'home' ? 'is-active' : undefined} data-pw-el={PW_EL.navLink} data-pw-chrome-btn="home" aria-current={activeNav === 'home' ? 'page' : undefined}>
          <Home className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
          <span>{t.navHome}</span>
        </a>
        <a href={paths.products} className={activeNav === 'products' ? 'is-active' : undefined} data-pw-el={PW_EL.navLink} data-pw-chrome-btn="products" aria-current={activeNav === 'products' ? 'page' : undefined}>
          <Package className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
          <span>{t.navProducts}</span>
        </a>
        <a href={partnerSiteAccountTabPath(siteSlug, 'cart', { customDomain })} className={activeNav === 'cart' ? 'is-active' : undefined} data-pw-el={PW_EL.navLink} data-pw-chrome-btn="cart" aria-current={activeNav === 'cart' ? 'page' : undefined}>
          <ShoppingBag className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
          <span>{t.navCart}</span>
          {cartCount > 0 ? (
            <span className="pw-shop-cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>
          ) : null}
        </a>
        <a href={paths.account} className={activeNav === 'account' ? 'is-active' : undefined} data-pw-el={PW_EL.navLink} data-pw-chrome-btn="account" aria-current={activeNav === 'account' ? 'page' : undefined}>
          <UserRound className="pw-shop-nav-icon" aria-hidden="true" strokeWidth={2.25} />
          <span>{t.navAccount}</span>
        </a>
      </nav>
      </>
      )}

      {!useVisualChrome && theme.floatingCta?.enabled && theme.floatingCta.href ? (
        <a
          href={theme.floatingCta.href}
          className="fixed bottom-[15.5rem] right-3 z-[2147482900] flex max-w-[11rem] items-center gap-2 rounded-full bg-[var(--pw-primary,#f97316)] px-3 py-2.5 text-sm font-semibold text-white shadow-lg md:bottom-[5.5rem] md:right-4"
          style={{ color: '#fff' }}
        >
          {theme.floatingCta.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={theme.floatingCta.imageUrl}
              alt=""
              className="h-8 w-8 shrink-0 rounded-full object-cover"
            />
          ) : null}
          <span className="truncate">{theme.floatingCta.label || 'CTA'}</span>
        </a>
      ) : null}
      {!useVisualChrome ? (
        <PartnerSiteContactChannelsFab
          siteSlug={siteSlug}
          locale={locale}
          hasFloatingCta={Boolean(theme.floatingCta?.enabled && theme.floatingCta.href)}
        />
      ) : null}
      </>
      )}
      <PartnerSiteCartAddedModal
        open={Boolean(pendingCartAdded)}
        item={pendingCartAdded}
        cartHref={partnerSiteCartPath(siteSlug, { customDomain })}
        copy={CART_ADDED_MODAL_COPY[locale]}
        onClose={() => setPendingCartAdded(null)}
      />
    </div>
  )
}

/** Shared storefront chrome: same header, footer, and bottom nav on every page. Only `children` differs. */
export function PartnerSiteShopShell(props: PartnerSiteShopShellProps) {
  return (
    <PartnerSiteChatWidgetProvider
      chatPath={props.chatPath}
      shopName={props.title}
      logoUrl={props.theme.chatIconLogoUrl || props.logoUrl}
      locale={props.locale}
      listenLandingPostMessage
      hideLauncher={
        Boolean(props.hideChrome) || visualChromeHasVisibleChatMua(props.visualChromeByDevice)
      }
    >
      <PartnerSiteShopProvider tracking={props.tracking}>
        <PartnerSiteShopShellInner {...props} />
      </PartnerSiteShopProvider>
    </PartnerSiteChatWidgetProvider>
  )
}
