import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_PARTNER_WEBSITE_THEME } from '@/lib/partner-website/template/partner-website-template-types'
import { buildDefaultDemoPdpShellHtml } from '@/lib/partner-website/shop/build-default-demo-pdp-shell-html'
import {
  buildPartnerSiteHtmlChromeCss,
  buildPartnerSiteShopThemeCss,
  injectPartnerShopThemeCss,
  PARTNER_SHOP_THEME_STYLE_ID,
} from '@/lib/partner-website/shop/build-shop-theme-css'
import { preparePartnerVisualHtmlForEditor } from '@/lib/partner-website/shop/render-partner-visual-html'

test('shop theme CSS styles profile form selects and recommendation cohort hint', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-shop-form select/)
  assert.match(css, /\.pw-shop-form input\[readonly\]/)
  assert.match(css, /\.pw-cohort-hint/)
  assert.match(css, /\.pw-cohort-hint-cta\{[^}]*background:var\(--pw-buy\)/)
  assert.doesNotMatch(css, /\.pw-cohort-hint[^{]*\{[^}]*#ea580c/)
  assert.match(css, /\.pw-rec-title/)
  assert.match(css, /\.pw-rec-actions/)
  assert.match(css, /\.pw-rec-badge/)
  assert.match(css, /\.pw-rec-fav/)
  assert.match(css, /\.pw-rec-picker/)
  assert.doesNotMatch(css, /\[data-pw-personalize="recommended"\][^{]*\{[^}]*#ea580c/)
})

test('shop theme CSS keeps desktop account nav as a compact left column', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-shop-account-nav-item\.is-active\{background:color-mix\(in srgb,var\(--pw-primary\) 10%,#fff\);color:var\(--pw-primary\);border-left-color:var\(--pw-primary\)/)
  assert.match(css, /\.pw-shop-loyalty-hero\{/)
  assert.match(css, /\.pw-shop-loyalty-bar>span/)
  assert.match(css, /\.pw-shop-affiliate\{/)
  assert.match(css, /\.pw-shop-affiliate-share-bar\{/)
  assert.match(css, /\.pw-shop-cart-affiliate-wallet/)
  assert.match(css, /@media\(min-width:768px\)\{\.pw-shop-account-layout\{flex-direction:row;gap:16px/)
  assert.match(css, /@media\(min-width:1280px\)\{\.pw-shop-account-layout\{gap:24px/)
  assert.match(css, /\.pw-shop-account-nav-item\{[^}]*font-weight:500;font-size:14px;color:#374151/)
  assert.match(css, /\.pw-shop-account-content\{[^}]*background:#fff/)
  assert.match(css, /\.pw-shop-account-hub-mobile\{display:block/)
  assert.match(css, /\.pw-shop-account-content h1,\.pw-shop-account-links h2,\.pw-shop-account-edit h2\{[^}]*font-size:1\.35rem/)
  assert.match(css, /\.pw-shop-account-content \.pw-shop-form label/)
  assert.match(css, /\.pw-shop-order-filters[^{]*\{[^}]*display:flex;flex-wrap:nowrap[^}]*overflow-x:auto/)
  assert.match(css, /\.pw-shop-account-hub-order-row\{[^}]*flex-wrap:nowrap[^}]*overflow-x:auto/)
  assert.match(css, /\.pw-shop-order-filter-chip[^{]*\{[^}]*flex:1 0 auto[^}]*white-space:nowrap/)
  assert.match(css, /\.pw-shop-order-filter-chip\.is-active[^{]*\{[^}]*border-color:var\(--pw-primary\);color:var\(--pw-primary\)/)
  assert.doesNotMatch(css, /\.pw-shop-order-filters[^{]*\{[^}]*display:grid/)
  assert.doesNotMatch(css, /@media\(min-width:768px\)\{\.pw-shop-order-filters\{display:grid/)
  assert.doesNotMatch(css, /@media\(min-width:768px\)\{\.pw-shop-order-filters\{grid-template-columns/)
  assert.match(css, /\.pw-shop-order-card\{[^}]*border-top:3px solid color-mix\(in srgb,var\(--pw-primary\)/)
  assert.match(css, /\.pw-shop-order-card-top\{[^}]*border-bottom:1px solid var\(--pw-border/)
  assert.match(css, /\.pw-shop-order-actions\{[^}]*border-top:1px solid var\(--pw-border/)
  assert.match(css, /@media\(max-width:767px\)\{[\s\S]*\.pw-shop-order-actions\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
  assert.match(css, /\.pw-shop-cart-actions/)
  assert.match(css, /\.pw-shop-deposit-head\{background:linear-gradient\(90deg,var\(--pw-primary\),var\(--pw-accent\)/)
  assert.match(css, /\.pw-shop-deposit-pay\{order:1\}/)
  assert.match(css, /\.pw-shop-deposit-info\{order:2\}/)
  assert.match(css, /@media\(min-width:900px\)\{\.pw-shop-deposit-body\{grid-template-columns:5fr 7fr\}/)
  assert.match(css, /\.pw-shop-deposit-level\{grid-column:1\/-1/)
  assert.match(css, /@media\(min-width:900px\)\{\.pw-shop-deposit-level\{padding:12px 16px\}\.pw-shop-deposit-opts\{flex-direction:row/)
  assert.match(css, /\.pw-shop-deposit-qr > img\{width:min\(86vw,300px\)/)
  assert.match(css, /\.pw-shop-deposit-bank-pay\{[^}]*background:var\(--pw-buy\)/)
  assert.doesNotMatch(css, /\.pw-shop-deposit-qr img\{/)
  assert.match(css, /\.pw-shop-deposit-sepay/)
  assert.match(css, /\.pw-shop-deposit-instruct/)
  assert.match(css, /\.pw-shop-deposit-instruct\{[^}]*color:var\(--pw-primary\)/)
  assert.doesNotMatch(css, /\.pw-shop-account-panel a\.is-header\{[^}]*#2563eb/)
  assert.match(css, /\.pw-shop-footer-col h3\{[^}]*color:inherit/)
  assert.match(css, /\.pw-shop-card\{[^}]*background:var\(--pw-surface/)
  assert.match(css, /\.pw-shop-empty\{/)
  assert.match(css, /\.pw-shop-skel::after/)
  assert.match(css, /\.pw-shop-account-avatar\{/)
  assert.match(css, /\.pw-shop-wallet-card\{/)
  assert.match(css, /\.pw-shop-notif-card\{/)
})

test('shop theme CSS keeps header nav pill hover ink so it stays visible on a primary header', () => {
  const chrome = buildPartnerSiteHtmlChromeCss()
  assert.match(chrome, /\.pw-nav-main>a:hover/)
  assert.match(chrome, /\.pw-nav-main \.pw-nav-row-scroll>a:hover/)
  assert.match(chrome, /color:#374151/)
  assert.doesNotMatch(
    chrome,
    /\.pw-nav-main a:hover,\.pw-nav-main button:hover,\.pw-nav-pill:hover a[^{]*\{color:var\(--pw-primary\)/
  )
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-shop-nav-row>a:hover/)
  assert.match(css, /\.pw-shop-nav-row \.pw-nav-pill:hover>a\{color:#374151/)
  assert.match(css, /\.pw-shop-nav-row \.pw-nav-flyout-bar a:hover\{color:var\(--pw-primary\)/)
})

test('shop theme CSS turns mega L2/L3 hover text to the primary token', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-cat-mega-l2:hover,\.pw-cat-mega-l3:hover\{background:var\(--pw-surface\);color:var\(--pw-primary\)!important\}/)
  assert.match(css, /html \.pw-cat-mega-l2:hover,html \.pw-cat-mega-l3:hover/)
  assert.match(css, /html \.pw-cat-mega-l2:hover[\s\S]*?color:var\(--pw-primary\)!important/)
})

test('shop theme CSS hides leftover icons on text-only chrome widgets', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\[data-pw-chrome-style="text"\] \.pw-chrome-icon-wrap/)
  assert.match(css, /\.pw-chrome-link \.pw-chrome-icon-wrap/)
  assert.match(css, /display:none!important/)
})

test('shop theme CSS hugs labeled chrome buttons around icon and text', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\[data-pw-chrome-style="icon-label-below"\]/)
  assert.match(css, /width:auto!important/)
  assert.match(css, /min-width:0!important/)
  assert.match(css, /--pw-chrome-label:13px/)
  assert.match(css, /\.pw-bottom-nav \.pw-shop-icon-label/)
  assert.match(css, /font-size:var\(--pw-chrome-label,13px\)!important/)
})

test('shop theme CSS keeps dock account gray, not header white', () => {
  const css = buildPartnerSiteHtmlChromeCss()
  assert.match(css, /\.pw-header-actions \.pw-account-btn/)
  assert.doesNotMatch(css, /(?:,|})\s*\.pw-account-btn\{color:#fff/)
})

test('shop theme CSS sizes stock bottom-nav icons from chrome vars', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-bottom-nav svg\{width:var\(--pw-chrome-w/)
  assert.match(css, /\.pw-pdp-sticky svg,.pw-pdp-sticky-nav svg\{width:var\(--pw-chrome-w/)
  assert.doesNotMatch(css, /\.pw-bottom-nav svg\{width:22px/)
  assert.doesNotMatch(css, /\.pw-pdp-sticky svg,.pw-pdp-sticky-nav svg\{width:22px!important/)
  assert.match(css, /\.pw-pdp-sticky-nav svg\{width:17px!important/)
  assert.match(css, /button\.is-fav\[aria-pressed="true"\]/)
  assert.doesNotMatch(css, /\.pw-pdp-sticky-nav button\.is-fav,.pw-pdp-sticky-nav \[data-pw-chrome-btn="favorite-product"\]\{color:#fff\}/)
  assert.doesNotMatch(css, /button\.is-fav svg,.pw-pdp-sticky-nav \[data-pw-chrome-btn="favorite-product"\] svg\{color:#fff/)
  assert.match(css, /button\.is-fav\[aria-pressed="true"\] svg[\s\S]*color:var\(--pw-primary\)/)
  assert.doesNotMatch(css, /\.pw-pdp-sticky-nav button\.is-fav\{color:#e11d48\}/)
})

test('HTML chrome CSS colors the factory header used by visual PDP', () => {
  const css = buildPartnerSiteHtmlChromeCss()
  assert.match(css, /\.pw-topbar\{[^}]*background:var\(--pw-primary\)/)
  assert.match(css, /\.pw-topbar a,\.pw-topbar button\{[^}]*color:#fff/)
  assert.match(css, /\.pw-header\{/)
  assert.match(css, /\.pw-wordmark\{[^}]*color:var\(--pw-primary\)/)
  assert.match(css, /\.pw-search-form\{[^}]*border:2px solid var\(--pw-primary\)/)
  assert.match(css, /\.pw-search-submit\{[^}]*background:var\(--pw-primary\)/)
})

test('shop theme CSS narrows desktop/laptop PDP description so white columns match the header', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(
    css,
    /html\[data-pw-edit-device="desktop"\] \.pw-shop-product-detail,html\[data-pw-edit-device="laptop"\] \.pw-shop-product-detail/
  )
  assert.match(css, /html\[data-pw-scene-lock="desktop"\] \.pw-shop-product-detail/)
  assert.match(
    css,
    /\.pw-shop-product-detail\{width:100%;max-width:var\(--pw-content,1200px\);margin-left:auto;margin-right:auto/
  )
})

test('shop theme CSS defaults desktop/laptop PDP detail photos to half the description column', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-pdp-detail-photos\{[^}]*width:50%;max-width:50%/)
  assert.match(
    css,
    /html:not\(\[data-pw-edit-device\]\):not\(\[data-pw-scene-lock\]\) \.pw-pdp-detail-photos\{width:50%;max-width:50%/
  )
  assert.match(css, /max-height:calc\(70vh \/ var\(--pw-scene-zoom,1\)\)/)
  assert.match(css, /html:is\(\[data-pw-edit-device="desktop"\],\[data-pw-edit-device="laptop"\]/)
  assert.match(css, /\.pw-pdp-detail-photos\{[^}]*gap:0/)
  assert.match(css, /\.pw-pdp-detail-photos img\{[^}]*max-width:100%/)
  assert.match(css, /\.pw-pdp-detail-photos img\{[^}]*content-visibility:visible/)
  assert.match(css, /\.pw-pdp-detail-photos img\{[^}]*border-radius:0/)
  assert.match(css, /\.pw-pdp-detail-photos img\{[^}]*border:0/)
  assert.match(css, /\.pw-pdp-detail-photos img\+img\{[^}]*margin-top:-1px/)
  assert.doesNotMatch(css, /\.pw-pdp-detail-photos\{[^}]*gap:16px/)
  assert.match(css, /content-visibility:auto/)
  assert.doesNotMatch(css, /\[data-pw-pdp-slot="material"\][^}]*width:50%/)
})

test('shop theme CSS hides leftover PDP line-total and keeps buy controls in the right column', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-pdp-total,\.pw-pdp-notes/)
  assert.match(css, /display:none!important/)
  assert.match(css, /\.pw-shop-product-layout>\.pw-shop-pdp-info/)
  assert.match(css, /grid-column:2/)
})

test('shop theme CSS gives tablet and laptop distinct polished PDP faces', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(
    css,
    /html\[data-pw-edit-device="tablet"\] \.pw-shop-product-layout[^}]*grid-template-columns:minmax\(0,.88fr\) minmax\(0,1.12fr\);gap:18px/
  )
  assert.match(
    css,
    /html\[data-pw-edit-device="tablet"\] \.pw-shop-pdp-info[^}]*padding:18px[^}]*border-radius:16px/
  )
  assert.match(
    css,
    /html\[data-pw-edit-device="tablet"\] \.pw-pdp-actions-inline[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/
  )
  assert.match(
    css,
    /html\[data-pw-edit-device="laptop"\] \.pw-shop-product-layout[^}]*grid-template-columns:minmax\(0,.94fr\) minmax\(0,1.06fr\);gap:32px/
  )
  assert.match(
    css,
    /html\[data-pw-edit-device="laptop"\] \.pw-pdp-gallery-desktop[^}]*position:sticky[^}]*top:calc\(var\(--pw-sticky-head,72px\) \+ 16px\)/
  )
  assert.match(
    css,
    /html\[data-pw-edit-device="laptop"\] \.pw-shop-pdp-info[^}]*padding:24px[^}]*border-radius:18px/
  )
})

test('shop theme CSS keeps all PDP actions compact on one horizontal row', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-shop-pdp-info>\[data-pw-pdp-option\]\{margin-top:10px!important\}/)
  assert.match(css, /\.pw-shop-pdp-info \.pw-pdp-pill\{[^}]*min-height:32px/)
  assert.match(css, /\.pw-shop-pdp-info>div:has\(>\.pw-pdp-qty\)\{[^}]*grid-template-columns:auto minmax\(0,1fr\)/)
  assert.match(css, /\.pw-pdp-actions-inline\{[^}]*grid-template-columns:minmax\(0,1\.25fr\) minmax\(0,1\.25fr\) repeat\(3,minmax\(0,1fr\)\)!important/)
  assert.match(css, /\.pw-pdp-actions-inline>\.pw-shop-btn\{[^}]*grid-column:auto!important/)
  assert.match(css, /\.pw-pdp-actions-inline>\.pw-shop-btn:nth-child\(-n\+2\)\{[^}]*font-size:11px!important/)
  assert.match(css, /data-pw-edit-device="mobile"\] \.pw-pdp-actions-inline[^}]*display:none!important/)
})

test('shop theme CSS hides mobile PDP color, size, and quantity pickers', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /html\[data-pw-edit-device="mobile"\] \[data-pw-pdp-option="color"\]/)
  assert.match(css, /html\[data-pw-scene-lock="mobile"\] \[data-pw-pdp-option="size"\]/)
  assert.match(css, /\[data-pw-visual-device="mobile"\] \[data-pw-pdp-option="color"\]/)
  assert.match(css, /html\[data-pw-edit-device="mobile"\] \.pw-shop-pdp-info>div:has\(>\.pw-pdp-qty\)/)
  assert.match(
    css,
    /@media\(max-width:767px\)\{html:not\(\[data-pw-edit-device="tablet"\]\):not\(\[data-pw-edit-device="laptop"\]\):not\(\[data-pw-edit-device="desktop"\]\)[\s\S]*\[data-pw-pdp-option="color"\]/
  )
  assert.doesNotMatch(css, /html\[data-pw-edit-device="desktop"\] \[data-pw-pdp-option="color"\][^{]*\{display:none/)
  assert.doesNotMatch(css, /html\[data-pw-edit-device="tablet"\] \[data-pw-pdp-option="size"\][^{]*\{display:none/)
})

test('shop theme CSS hides broken PDP images after retry', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\[data-pw-pdp-img-broken="1"\]\{display:none!important\}/)
  assert.match(css, /\[data-pw-pdp-slot="consult"\]\{display:none!important\}/)
})

test('shop theme CSS lets the stamped device win over @media for PDP gallery', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /html\[data-pw-edit-device="desktop"\] \.pw-pdp-gallery-desktop/)
  assert.match(css, /html\[data-pw-edit-device="mobile"\] \.pw-pdp-hero/)
  assert.match(css, /html\[data-pw-scene-lock="desktop"\] \.pw-pdp-hero/)
  assert.match(css, /\[data-pw-visual-device\]:not\(:has\(\.pw-pdp-gallery-desktop\)\) \.pw-pdp-hero/)
  assert.match(css, /html:not\(:has\(\[data-pw-visual-device\]\)\):not\(:has\(\.pw-pdp-gallery-desktop\)\) \.pw-pdp-hero/)
})

test('shop theme CSS shows the mobile PDP hero full-bleed at the image natural size', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-pdp-hero-img,\.pw-pdp-hero \[data-pw-el="main-image"\]\{[^}]*height:auto!important/)
  assert.match(css, /\.pw-pdp-hero-img,\.pw-pdp-hero \[data-pw-el="main-image"\]\{[^}]*aspect-ratio:auto!important/)
  assert.match(css, /\.pw-pdp-hero-img,\.pw-pdp-hero \[data-pw-el="main-image"\]\{[^}]*object-fit:contain!important/)
  assert.doesNotMatch(css, /\.pw-pdp-hero-img\{[^}]*aspect-ratio:3\/4/)
  assert.doesNotMatch(css, /\.pw-pdp-hero-img\{[^}]*object-fit:cover/)
  assert.match(css, /\.pw-pdp-hero\{display:grid;grid-template-columns:minmax\(0,1fr\);width:calc\(100% \+ 2 \* var\(--pw-page-gutter,4px\)\)/)
  assert.match(css, /html\[data-pw-edit-device="mobile"\] \.pw-pdp-hero,html\[data-pw-scene-lock="mobile"\] \.pw-pdp-hero/)
  assert.match(css, /\.pw-pdp-hero-track\{[^}]*scroll-snap-type:x mandatory/)
  assert.match(css, /\.pw-pdp-hero-track\{[^}]*touch-action:pan-x pan-y/)
  assert.match(css, /\.pw-pdp-hero-slide-img,\.pw-pdp-hero-slide img\{[^}]*height:auto!important/)
  assert.match(css, /\.pw-pdp-hero-slide-img,\.pw-pdp-hero-slide img\{[^}]*object-fit:contain!important/)
  assert.match(css, /\.pw-pdp-hero-slide\[data-pw-hero-kind="video"\]\{[^}]*align-self:stretch/)
  assert.match(
    css,
    /\.pw-pdp-hero-slide\[data-pw-hero-kind="video"\] iframe,[\s\S]*?\{position:absolute;inset:0;[^}]*aspect-ratio:auto!important/
  )
  assert.doesNotMatch(css, /\.pw-pdp-hero-slide iframe,\.pw-pdp-hero-slide video\{[^}]*aspect-ratio:3\/4/)
  assert.match(css, /margin-inline:calc\(-1 \* var\(--pw-page-gutter,4px\)\)/)
  assert.match(css, /scroll-margin-top:calc\(var\(--pw-sticky-head,56px\) \+ 4px\)/)
})

test('shop theme CSS ships HTML chrome alongside React pw-shop-header', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-topbar\{[^}]*background:var\(--pw-primary\)/)
  assert.match(css, /\.pw-shop-header\{/)
  assert.match(css, /\.pw-header\{/)
})

test('shop theme CSS keeps listing filters compact and sticky under the head', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-shop-filters[\s\S]*?top:var\(--pw-sticky-head,56px\)!important/)
  assert.match(css, /\.pw-shop-filter-label\{position:absolute/)
  assert.match(css, /\.pw-shop-filter-clear[\s\S]*?color:var\(--pw-primary\)/)
  assert.match(css, /height:32px/)
  assert.match(css, /\[data-pw-listing-filter-slot\]/)
  assert.match(css, /data-pw-listing-facet-modal/)
  assert.match(css, /data-pw-listing-facet-modal-close/)
  assert.match(css, /html\[data-pw-head-compact="1"\] \.pw-nav-main/)
  assert.doesNotMatch(css, /\.pw-shop-filters label\{display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:600/)
})

test('injecting theme CSS onto the default PDP shell styles the HTML header', () => {
  const html = buildDefaultDemoPdpShellHtml({ locale: 'vi' })
  const out = injectPartnerShopThemeCss(html, {
    ...DEFAULT_PARTNER_WEBSITE_THEME,
    primaryColor: '#0f766e',
  })
  assert.match(out, new RegExp(`id="${PARTNER_SHOP_THEME_STYLE_ID}"`))
  assert.match(out, /\.pw-topbar\{[^}]*background:var\(--pw-primary\)/)
  assert.match(out, /class="pw-header"/)
  assert.match(out, /data-pw-look="shop"/)
  assert.match(out, /<meta name="theme-color" content="#0f766e"\/>/)
  assert.doesNotMatch(out, /theme-color" content="#f97316"/)
})

test('injecting theme CSS keeps marketplace look when HTML already stamped it', () => {
  const html =
    '<!DOCTYPE html><html data-pw-look="marketplace"><head></head><body><header class="pw-header"></header></body></html>'
  const out = injectPartnerShopThemeCss(html, DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(out, /data-pw-look="marketplace"/)
  assert.match(
    out,
    /:is\(html\[data-pw-look="marketplace"\],\.pw-shop\[data-pw-look="marketplace"\](?:,\[data-pw-inline-visual-root\]\[data-pw-look="marketplace"\])?\) \.pw-header/
  )
  assert.match(out, /\.pw-marketplace-trust/)
})

test('Sửa nhanh PDP receives HTML header colors from the shop theme pack', () => {
  const html = buildDefaultDemoPdpShellHtml({ locale: 'vi' })
  const out = preparePartnerVisualHtmlForEditor(html, {
    variant: 'desktop',
    theme: DEFAULT_PARTNER_WEBSITE_THEME,
    pageKey: 'product_detail',
  })
  assert.match(out, new RegExp(`id="${PARTNER_SHOP_THEME_STYLE_ID}"`))
  assert.match(out, /\.pw-topbar\{[^}]*background:var\(--pw-primary\)/)
  assert.match(out, /\.pw-search-submit\{[^}]*background:var\(--pw-primary\)/)
  assert.match(out, /class="pw-header"/)
  assert.match(out, /<meta name="theme-color" content="#f97316"\/>/)
})

test('shop theme CSS hides the live cart dock from 768px up', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /@media\(min-width:768px\)\{/)
  assert.match(css, /html\[data-pw-page="cart"\] \.pw-bottom-nav/)
  assert.match(css, /html\[data-pw-page="cart"\] \.pw-shop-bottom-nav/)
  assert.match(css, /html:has\(\[data-pw-page="cart"\]\) \.pw-bottom-nav/)
})

test('shop theme CSS keeps mobile cart totals on a full-width row, not the 22px checkbox column', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-shop-cart-row\{[^}]*grid-template-columns:22px 64px minmax\(0,1fr\)/)
  assert.match(css, /\.pw-shop-cart-line-total-wrap\{grid-column:1\/-1/)
  assert.match(css, /@media\(min-width:1280px\)\{\.pw-shop-cart-layout\{/)
  assert.match(css, /@media \(min-width:1280px\)\{[\s\S]*\.pw-shop-cart-row\{grid-template-columns:24px 72px minmax\(0,1fr\) minmax\(7\.5rem,auto\)/)
  assert.match(css, /\.pw-shop-cart-row\[data-pw-cart-qty="1"\] \.pw-shop-cart-line-total-wrap\{display:none/)
  assert.doesNotMatch(css, /\.pw-shop-cart-line-total\{grid-column:3;justify-self:end\}/)
})

test('shop theme CSS hides the product category path on mobile', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /html\[data-pw-edit-device="mobile"\] \[data-pw-pdp-slot="breadcrumb"\]/)
  assert.match(css, /html\[data-pw-scene-lock="mobile"\] \[data-pw-pdp-slot="breadcrumb"\]/)
  assert.match(css, /html\[data-pw-edit-device="mobile"\]\[data-pw-page="product"\] \[data-pw-region="breadcrumb"\]/)
  assert.match(
    css,
    /@media \(max-width:767px\)\{html:not\(\[data-pw-edit-device="tablet"\]\):not\(\[data-pw-edit-device="laptop"\]\):not\(\[data-pw-edit-device="desktop"\]\)[\s\S]*\[data-pw-pdp-slot="breadcrumb"\][\s\S]*display:none!important/,
  )
  assert.doesNotMatch(css, /html\[data-pw-edit-device="desktop"\] \[data-pw-pdp-slot="breadcrumb"\]\{display:none/)
  assert.doesNotMatch(css, /html\[data-pw-edit-device="tablet"\] \[data-pw-pdp-slot="breadcrumb"\]\{display:none/)
})

test('shop theme CSS keeps cart summary money and buttons inside the viewport', () => {
  const css = buildPartnerSiteShopThemeCss(DEFAULT_PARTNER_WEBSITE_THEME)
  assert.match(css, /\.pw-shop-cart-kv\{[^}]*grid-template-columns:minmax\(0,1fr\) minmax\(0,max-content\)/)
  assert.match(css, /\.pw-shop-cart-kv-v\{[^}]*white-space:normal!important/)
  assert.match(css, /\.pw-shop-cart input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\),[\s\S]*min-width:0!important/)
  assert.match(css, /\.pw-shop-cart-stack,[\s\S]*flex-direction:column!important/)
  assert.match(css, /\.pw-shop-account-content:has\(\.pw-shop-cart\)\{[^}]*overflow-x:visible!important/)
  assert.match(css, /\.pw-shop-cart-promo-row\{display:flex;flex-direction:column/)
  assert.match(css, /html \.pw-newsletter[\s\S]*flex-direction:column!important/)
  assert.match(css, /html \.pw-newsletter input[\s\S]*min-width:0!important/)
  assert.doesNotMatch(css, /\.pw-shop-cart-summary\{[^}]*overflow-x:clip/)
  assert.doesNotMatch(css, /@media\(min-width:768px\)\{\.pw-shop-cart-actions\{flex-direction:row\}/)
  assert.match(css, /@media \(min-width:1280px\)\{[\s\S]*grid-template-columns:minmax\(0,1fr\) max-content/)
  assert.doesNotMatch(css, /min-width:1600px/)
})
