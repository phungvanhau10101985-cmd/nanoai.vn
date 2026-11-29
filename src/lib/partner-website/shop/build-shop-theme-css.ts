import {
  DEFAULT_PARTNER_WEBSITE_THEME,
  type PartnerWebsiteTheme,
} from '@/lib/partner-website/template/partner-website-template-types'
import {
  buildThemeCssVarBlock,
  upsertShopBrowserThemeColorInHtml,
} from '@/lib/partner-website/template/partner-website-theme-tokens'
import { PARTNER_SHOP_CHROME_FLOAT_CSS } from '@/lib/partner-website/shop/chrome-float-widgets'
import { PW_OUTFIT_CSS } from '@/lib/partner-website/shop/outfit-products-css'
import { PW_RELATED_CSS } from '@/lib/partner-website/shop/related-products-css'
import { PW_LISTING_HEAD_CSS } from '@/lib/partner-website/shop/listing-head'
import { buildPartnerSiteAccountPanelCss } from '@/lib/partner-website/shop/build-partner-site-header-html'
import { PW_SCENE_HEAD_Z, PW_SCENE_TOPBAR_Z } from '@/lib/partner-website/visual-editor/pw-scene'
import {
  pwScaledFhdDesktopMediaQuery,
  pwUnlockedBelowLaptopMediaQuery,
  pwUnlockedTabletMediaQuery,
} from '@/lib/partner-website/visual-editor/pw-coordinate-space'
import { PW_CART_ADDED_MODAL_CSS } from '@/lib/partner-website/shop/partner-site-cart-added-modal'
import { PW_LISTING_FACET_PICKER_CSS } from '@/lib/partner-website/shop/partner-site-listing-facet-picker'
import { PW_BIRTH_GENDER_PROMPT_CSS } from '@/lib/partner-website/shop/partner-site-birth-gender-prompt'
import { PW_PWA_INSTALL_PROMPT_CSS } from '@/lib/partner-website/shop/partner-site-pwa-install-prompt'
import { PW_PRODUCT_VARIANT_MODAL_CSS } from '@/lib/partner-website/shop/partner-site-product-variant-modal'
import { PW_SITE_SALE_CARD_CSS } from '@/lib/partner-website/promotions/partner-site-sale-display'
import { PARTNER_CATEGORY_MEGA_LAYOUT_CSS } from '@/lib/partner-website/shop/partner-site-category-mega-menu'
import { PW_RECOMMENDED_GRID_FACE_CSS } from '@/lib/partner-website/shop/pw-recommended-grid-face'
import { PW_FLASH_SALE_GRID_FACE_CSS } from '@/lib/partner-website/shop/pw-flash-sale-grid-face'
import {
  buildMarketplaceLookCss,
  htmlHasMarketplaceLook,
  isMarketplaceLook,
  resolvePartnerWebsiteLook,
  stampPartnerWebsiteLookInHtml,
} from '@/lib/partner-website/shop/marketplace-shop-look-css'
import { buildShopLookCss } from '@/lib/partner-website/shop/shop-look-css'
import { PW_SHOP_CART_PAGE_CSS } from '@/lib/partner-website/shop/partner-site-cart-page-css'
import { PW_SHOP_ACCOUNT_COMMERCE_POLISH_CSS } from '@/lib/partner-website/shop/partner-site-account-commerce-polish-css'
import { PW_SHOP_FOOTER_FIT_CSS } from '@/lib/partner-website/shop/partner-site-footer-fit-css'
import { PW_SHOP_ORDER_STATUS_TABS_CSS } from '@/lib/partner-website/shop/partner-site-order-status-tabs-css'
import { PW_DEPOSIT_FACE_CSS } from '@/lib/partner-website/shop/partner-site-deposit-face-css'
import {
  PW_CHROME_BTN_MIN_H,
  PW_CHROME_H_VAR,
  PW_CHROME_TEXT_ONLY_HIDE_ICON_CSS,
  PW_CHROME_ICON_ONLY_HIDE_LABEL_CSS,
  PW_CHROME_TOKEN_VARS_CSS,
  PW_CHROME_W_VAR,
  PW_STOCK_CHROME_EDIT_CSS,
  PW_CHROME_LABELED_MIN_W_CSS,
  PW_CHROME_ICON_CIRCLE_CSS,
  PW_CHROME_ICON_SQUARE_CSS,
  PW_CHROME_LABEL_FACE_CSS,
  PW_CHROME_FACE_EXTRAS_CSS,
  PW_CHROME_LABEL_BELOW_CSS,
} from '@/lib/partner-website/visual-editor/chrome-widgets'

/**
 * Colors + chrome for HTML factory classes (`pw-header`, `pw-topbar`, …).
 * Visual PDP / listing inject this — they are not wrapped in the React shop shell
 * that already styles `pw-shop-header`.
 */
export function buildPartnerSiteHtmlChromeCss(): string {
  return `html,body{margin:0;color:var(--pw-text);background:var(--pw-bg)}
a{color:inherit;text-decoration:none}
.pw-container{max-width:var(--pw-block-w,var(--pw-content,1200px));margin:0 auto;padding:0 var(--pw-page-gutter,20px);box-sizing:border-box}
.pw-topbar{background:var(--pw-primary);color:#fff;font-size:12px;position:relative;z-index:${PW_SCENE_TOPBAR_Z};}
.pw-topbar-inner{display:flex;justify-content:flex-end;align-items:center;gap:18px;max-width:var(--pw-content,1200px);width:100%;margin:0 auto;padding:8px var(--pw-chrome-inset,60px);box-sizing:border-box}
.pw-topbar a,.pw-topbar button{color:#fff;text-decoration:none;background:none;border:none;cursor:pointer;font:inherit;padding:0}
.pw-slogan,[data-pw-el="slogan"].pw-slogan{margin-right:auto;min-width:0;max-width:min(52%,420px);font-size:12px;font-weight:600;letter-spacing:.02em;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:inherit}
.pw-slogan:empty,[data-pw-el="slogan"].pw-slogan:empty,.pw-slogan[hidden],[data-pw-el="slogan"].pw-slogan[hidden]{display:none!important}
.pw-header{background:#fff;border-bottom:1px solid var(--pw-border,#f3f4f6);position:sticky;top:0;z-index:${PW_SCENE_HEAD_Z};overflow:visible}
.pw-header-main{display:flex;align-items:center;gap:12px;padding:14px var(--pw-chrome-inset,60px)}
.pw-brand-cluster{position:relative;display:flex;align-items:center;gap:10px;flex-shrink:0}
.pw-brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;width:max-content;max-width:100%;min-width:0;color:var(--pw-primary)}
.pw-logo{height:36px;width:auto;object-fit:contain}
.pw-wordmark{font-weight:800;font-size:1.15rem;color:var(--pw-primary);white-space:nowrap}
.pw-cat-btn:not([data-pw-chrome-added]){display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border:1px solid var(--pw-border,#e5e7eb);border-radius:999px;background:#fff;color:#374151;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
.pw-cat-btn svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2}
.pw-cat-panel{display:none;position:absolute;left:0;top:calc(100% + 8px);z-index:60;min-width:200px;padding:8px;background:#fff;border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.12)}
.pw-cat-panel.is-open{display:grid;gap:2px}
.pw-cat-panel.is-open.pw-cat-mega,.pw-shop-cat-panel.is-open.pw-cat-mega,[data-pw-cat-panel].is-open.pw-cat-mega{display:block;min-width:0;max-width:calc(var(--pw-scene-w,100vw) - 16px);padding:0;overflow:hidden}
.pw-cat-mega-root,.pw-cat-mega-cols{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:200px;min-width:0}
.pw-cat-mega-l1{background:var(--pw-surface,#f9fafb);border-right:1px solid var(--pw-border,#e5e7eb);padding:10px;max-height:min(70vh,420px);overflow:auto;display:grid;gap:4px;align-content:start;min-width:220px;width:220px}
.pw-cat-mega-l23{padding:12px;max-height:min(70vh,420px);overflow-x:hidden;overflow-y:auto;min-width:0}
.pw-cat-mega-l2-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px 16px;min-width:0}
.pw-cat-mega-l2{display:block;font-size:12px;font-weight:700;color:var(--pw-text,#111827);margin-bottom:4px;white-space:normal;text-transform:none;letter-spacing:0;overflow-wrap:anywhere}
.pw-cat-mega-l3{display:block;font-size:11px;font-weight:500;color:var(--pw-muted,#6b7280);padding:2px 0;white-space:normal;text-transform:lowercase;letter-spacing:0;overflow-wrap:anywhere}
.pw-cat-mega-hint{margin:0;font-size:12px;color:var(--pw-muted,#6b7280)}
.pw-cat-mega-kho{max-width:28rem}
.pw-cat-mega-kho-title{margin:0 0 6px;font-size:13px;font-weight:700;color:var(--pw-text,#111827)}
.pw-cat-mega-kho-blurb{margin:0;font-size:12px;line-height:1.55;color:var(--pw-muted,#6b7280)}
.pw-cat-mega-kho-more{display:inline-block;margin-top:10px;font-size:12px;font-weight:600;color:var(--pw-primary);text-decoration:none}
.pw-cat-mega-kho-more:hover{color:var(--pw-accent);text-decoration:underline}
.pw-cat-mega-sale{display:block;padding:10px 12px;border-top:1px solid var(--pw-border,#e5e7eb);font-weight:700}
.pw-cat-mega-l1 a.is-active{background:color-mix(in srgb,var(--pw-primary) 12%,#fff);color:var(--pw-primary)}
.pw-cat-panel a{display:block;padding:10px 12px;border-radius:8px;font-size:13px;font-weight:700;color:#374151;text-decoration:none}
.pw-cat-panel a:hover,.pw-shop-cat-panel a:hover,[data-pw-cat-panel] a:hover,
.pw-cat-mega-l2:hover,.pw-cat-mega-l3:hover{background:var(--pw-surface);color:var(--pw-primary)!important}
.pw-cat-panel .pw-cat-mega-kho-more,.pw-shop-cat-panel .pw-cat-mega-kho-more,[data-pw-cat-panel] .pw-cat-mega-kho-more{display:inline-block;padding:0;border-radius:0;font-size:12px;font-weight:600;color:var(--pw-primary);background:transparent}
.pw-cat-panel .pw-cat-mega-kho-more:hover,.pw-shop-cat-panel .pw-cat-mega-kho-more:hover,[data-pw-cat-panel] .pw-cat-mega-kho-more:hover{background:transparent;color:var(--pw-accent)!important;text-decoration:underline}
.pw-header-search{flex:1 1 0%;min-width:72px;min-height:36px;max-width:100%;width:auto;margin:0;position:relative;z-index:1}
.pw-search-form{display:flex;align-items:stretch;width:100%;border:2px solid var(--pw-primary);border-radius:999px;overflow:hidden;background:#fff}
.pw-search-form input[type="search"]{flex:1;min-width:0;border:none;outline:none;padding:10px 8px;font:inherit;background:transparent;color:#111827}
.pw-shop-search-compose,.pw-search-compose{flex:1;min-width:0;display:flex;align-items:center;padding:10px 8px;text-decoration:none;color:#111827;overflow:hidden}
.pw-shop-search-compose span,.pw-search-compose span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#6b7280}
.pw-shop-search-compose .pw-shop-search-compose-q{color:#111827}
.pw-shop-main-compose{padding:0;margin:0;min-height:100dvh;overflow:visible}
.pw-search-default-icon,.pw-shop-search-default-icon{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:18px;margin-left:10px;color:#9ca3af;pointer-events:none}
.pw-search-default-icon svg,.pw-shop-search-default-icon svg{width:16px;height:16px;display:block}
.pw-search-image-btn{border:none;background:transparent;padding:0;cursor:pointer;font-size:0;line-height:1;color:var(--pw-primary)}
.pw-search-submit{border:none;background:var(--pw-primary);color:#fff;font-weight:800;font-size:12px;letter-spacing:.04em;text-transform:uppercase;padding:0 16px;cursor:pointer;white-space:nowrap;display:inline-flex;flex-direction:row;align-items:center;justify-content:center;text-decoration:none}
.pw-search-form .pw-search-submit::before,.pw-search-form .pw-shop-search-submit::before,.pw-shop-search-form .pw-search-submit::before,.pw-shop-search-form .pw-shop-search-submit::before{content:none;display:none}
.pw-search-submit:has(svg)::before,.pw-shop-search-submit:has(svg)::before{content:none;display:none}
.pw-seo-row{display:flex;flex-wrap:nowrap;align-items:center;gap:14px;overflow-x:auto;overflow-y:hidden;max-width:var(--pw-content,1200px);width:100%;margin:0 auto;padding:4px 16px 8px;box-sizing:border-box;-webkit-overflow-scrolling:touch;scrollbar-width:none}
.pw-seo-row::-webkit-scrollbar{display:none}
.pw-seo-row:empty,[data-pw-seo-row]:empty{display:none}
.pw-seo-row a{flex:0 0 auto;white-space:nowrap;font-size:12px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--pw-muted,#6b7280);text-decoration:none}
.pw-seo-row a:hover{color:var(--pw-primary)}
.pw-nav-main{display:none;justify-content:center;align-items:center;gap:18px;flex-wrap:nowrap;overflow:visible;padding:0 0 12px;position:relative}
.pw-nav-pills-host{position:relative;display:block;width:100%}
.pw-nav-row-scroll{display:flex;flex-wrap:nowrap;justify-content:flex-start;align-items:center;gap:inherit;width:max-content;max-width:100%;margin-left:auto;margin-right:auto;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;scrollbar-width:none}
.pw-nav-row-scroll::-webkit-scrollbar{display:none}
.pw-nav-pill{position:relative;display:inline-flex;align-items:center;flex:0 0 auto;gap:2px}
.pw-nav-chevron{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:none;background:transparent;color:inherit;cursor:pointer;font-size:10px;line-height:1}
.pw-nav-flyout-bar{position:absolute;left:0;right:0;top:100%;z-index:80;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px 16px;max-height:min(60vh,420px);overflow-x:hidden;overflow-y:auto;padding:12px 16px;background:#fff;border:1px solid var(--pw-border,#e5e7eb);border-radius:0 0 12px 12px;box-shadow:0 12px 32px rgba(15,23,42,.12);text-align:left;width:100%;max-width:100%;box-sizing:border-box}
.pw-nav-flyout-bar[hidden]{display:none!important}
.pw-nav-main a,.pw-nav-main button{text-decoration:none;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#374151;background:none;border:none;cursor:pointer;padding:0;white-space:nowrap;flex:0 0 auto;transition:color .15s ease}
.pw-nav-main>a:hover,.pw-nav-main .pw-nav-row-scroll>a:hover,.pw-nav-main .pw-nav-pill>a:hover,.pw-nav-main .pw-nav-pill>button:hover,.pw-nav-main .pw-nav-pill:hover>a,.pw-nav-main .pw-nav-pill:hover>button{color:#374151}
.pw-nav-flyout-bar a:hover,.pw-nav-flyout-bar button:hover{color:var(--pw-primary)}
.pw-header-actions{margin-left:auto;display:flex;align-items:center;gap:10px}
${buildPartnerSiteAccountPanelCss()}
.pw-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:999px;border:none;background:transparent;color:#374151;text-decoration:none;cursor:pointer;position:relative}
.pw-footer{background:var(--pw-footer,#fff);color:var(--pw-footer-ink,var(--pw-text,#111827));border-top:1px solid var(--pw-border,#e5e7eb);padding:16px 0 4px;margin-top:16px}
.pw-bottom-nav{display:none}
@media (min-width:900px){
  .pw-nav-main{display:flex}
}
@media (min-width:1280px){
  .pw-bottom-nav{display:none}
}
@media (max-width:899px){
  .pw-topbar{display:none}
  .pw-header{background:var(--pw-primary);border:none;box-shadow:0 6px 18px color-mix(in srgb, var(--pw-primary) 35%, transparent)}
  .pw-wordmark,.pw-brand{color:#fff}
  .pw-header-actions .pw-icon-btn:not([data-pw-chrome-float]),.pw-header-actions .pw-account-btn,.pw-header .pw-account-btn{color:#fff}
  .pw-cat-btn:not([data-pw-chrome-added]){width:34px;height:34px;padding:0;justify-content:center;border:1.5px solid rgba(255,255,255,.55);background:rgba(255,255,255,.16);color:#fff}
  .pw-cat-btn:not([data-pw-chrome-added])>span:not(.pw-chrome-icon-wrap){display:none}
  .pw-cat-btn:not([data-pw-chrome-style="text"]):not(.pw-chrome-link) .pw-chrome-icon-wrap{display:inline-flex;width:16px;height:16px}
  .pw-cat-btn:not([data-pw-chrome-style="text"]):not(.pw-chrome-link) svg{display:block;width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2}
  .pw-search-form{border:none;height:36px;background:#fff;box-shadow:0 2px 8px rgba(15,23,42,.10)}
}
@media ${pwUnlockedBelowLaptopMediaQuery()}{
  .pw-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:${PW_SCENE_HEAD_Z};display:flex;flex-wrap:nowrap;justify-content:space-around;align-items:stretch;background:#fff;border-top:1px solid var(--pw-border,#e5e7eb);padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
  .pw-bottom-nav a{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:var(--pw-chrome-label,13px);font-weight:600;color:#6b7280;padding:6px 2px;text-decoration:none}
  .pw-bottom-nav a.is-active{color:var(--pw-primary)}
  .pw-bottom-nav svg{width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};max-width:${PW_CHROME_W_VAR};max-height:${PW_CHROME_H_VAR};stroke:currentColor;fill:none}
}
@media ${pwScaledFhdDesktopMediaQuery()}{
  .pw-bottom-nav{display:none}
}
${PW_CART_ADDED_MODAL_CSS}
${PW_LISTING_FACET_PICKER_CSS}
${PW_BIRTH_GENDER_PROMPT_CSS}
${PW_PWA_INSTALL_PROMPT_CSS}
${PW_PRODUCT_VARIANT_MODAL_CSS}
${PARTNER_CATEGORY_MEGA_LAYOUT_CSS}`
}

/** Every cart surface: 3-col lines, money never clipped, voucher/address/actions stay inside the viewport. */
const PW_SHOP_CART_COMPACT_LAYOUT_CSS = `.pw-shop-cart,.pw-shop-cart *{box-sizing:border-box}
.pw-shop-cart,.pw-shop-cart-layout,.pw-shop-cart-list,.pw-shop-cart-summary,.pw-shop-cart-promo,.pw-shop-cart .pw-shop-form,.pw-shop-cart .pw-shop-address-pick{min-width:0;max-width:100%;width:100%}
.pw-shop-cart-row{grid-template-columns:22px 64px minmax(0,1fr);align-items:start;gap:10px;padding:10px;min-width:0;max-width:100%}
.pw-shop-cart-row img,.pw-shop-cart-product-media{width:64px;height:64px}
.pw-shop-cart-product-media img{width:100%;height:100%}
.pw-shop-cart-row-main{min-width:0}
.pw-shop-cart-row-main strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pw-shop-cart-line-expected,.pw-shop-cart-line-save,.pw-shop-cart-line-count{max-width:100%;overflow-wrap:anywhere}
.pw-shop-cart-line-total-wrap{grid-column:1/-1;min-width:0;width:100%;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:baseline;gap:4px 10px;padding-top:8px;margin-top:2px;border-top:1px solid var(--pw-border);text-align:right}
.pw-shop-cart-row[data-pw-cart-qty="1"] .pw-shop-cart-line-total-wrap{display:none}
.pw-shop-cart-line-total{margin-left:auto;white-space:normal;overflow-wrap:anywhere}
.pw-shop-cart-row-tools{justify-content:space-between;width:100%}
.pw-shop-cart-select-all{padding:8px 10px;font-size:13px;gap:8px;flex-wrap:wrap}
.pw-shop-cart-discount-breakdown p:not(.pw-shop-cart-section):not(.pw-shop-cart-saved):not(.pw-shop-cart-cap-meter):not(.pw-shop-cart-promo-msg){display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:baseline;flex-wrap:unset}
.pw-shop-cart-discount-breakdown p span{min-width:0;flex:unset;overflow-wrap:anywhere}
.pw-shop-cart-discount-breakdown p strong{flex:unset;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.pw-shop-cart-saved,.pw-shop-cart-cap-meter,.pw-shop-cart-deposit-note,.pw-shop-cart-grand,.pw-shop-cart p.pw-shop-muted{display:block;white-space:normal;overflow-wrap:anywhere}
.pw-shop-cart-summary{padding:12px 10px;min-width:0;max-width:100%;overflow-x:visible}
.pw-shop-cart-summary .pw-shop-form,.pw-shop-cart-summary .pw-shop-form input:not([type="checkbox"]):not([type="radio"]),.pw-shop-cart-summary .pw-shop-form textarea,.pw-shop-cart-summary .pw-shop-form select,.pw-shop-cart-summary .pw-shop-btn{max-width:100%;width:100%;min-width:0;justify-content:center}
.pw-shop-cart-promo-row{display:grid;grid-template-columns:1fr;gap:8px;width:100%}
.pw-shop-cart-promo-row input,.pw-shop-cart-promo-row .pw-shop-btn,.pw-shop-cart-promo-row .pw-shop-price{width:100%;min-width:0;overflow-wrap:anywhere}
.pw-shop-cart-wallet>label,.pw-shop-cart-affiliate-wallet label{min-width:0;max-width:100%}
.pw-shop-cart-wallet>label span,.pw-shop-cart-affiliate-wallet span{min-width:0;overflow-wrap:anywhere;word-break:break-word}
.pw-shop-cart .pw-shop-address-pick-item{min-width:0;max-width:100%}
.pw-shop-cart .pw-shop-address-pick-item input{flex-shrink:0;margin-top:3px}
.pw-shop-cart .pw-shop-address-pick-item>span{min-width:0;overflow-wrap:anywhere;word-break:break-word}
.pw-shop-cart-summary .pw-shop-address-form-actions{display:grid;grid-template-columns:1fr;width:100%;margin-top:8px}
.pw-shop-cart-summary .pw-shop-address-form-actions .pw-shop-btn{width:100%;white-space:normal;text-align:center}
.pw-shop-cart-actions{flex-direction:column}
.pw-shop-cart-actions .pw-shop-btn{width:100%;flex:none}
.pw-shop-cart h1{font-size:1.2rem}
.pw-shop-cart-chip{white-space:normal;line-height:1.25;max-width:100%}
.pw-shop-account-content:has(.pw-shop-cart){padding:8px 0 12px;border-radius:12px;overflow-x:visible}
.pw-shop-main:has(.pw-shop-cart){padding-left:var(--pw-page-gutter,4px);padding-right:var(--pw-page-gutter,4px);padding-bottom:calc(24px + 80px);overflow-x:visible}
@media(min-width:1280px){.pw-shop-cart-promo-row{grid-template-columns:minmax(0,1fr) max-content}.pw-shop-cart-promo-row .pw-shop-btn{width:auto;min-width:max-content;white-space:nowrap}.pw-shop-cart-summary .pw-shop-address-form-actions{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.pw-shop-cart-actions{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);flex-direction:unset}.pw-shop-cart-actions .pw-shop-btn,.pw-shop-cart-actions a.pw-shop-btn{width:100%;white-space:nowrap}}`

const PW_SHOP_LOYALTY_CSS = `.pw-shop-account-content:has(.pw-shop-loyalty){padding:0;overflow:hidden}
.pw-shop-account-content:has(.pw-shop-loyalty) .pw-shop-account-back{margin:12px 16px 0}
.pw-shop-account-content:has(.pw-shop-loyalty) .pw-shop-account-admin-banner{margin:12px 16px 0}
.pw-shop-loyalty{display:grid;gap:16px;padding:0 0 8px}
.pw-shop-loyalty-pad{padding:16px 20px}
.pw-shop-loyalty-hero{display:flex;flex-direction:column;align-items:center;gap:14px;padding:22px 16px 36px;text-align:center;color:#fff;background:linear-gradient(135deg,var(--pw-primary),color-mix(in srgb,var(--pw-accent,var(--pw-primary)) 55%,#111827))}
@media(min-width:768px){.pw-shop-loyalty-hero{flex-direction:row;text-align:left;padding:28px 24px 40px;gap:20px}}
.pw-shop-loyalty-hero-badge{width:88px;height:88px;border-radius:999px;display:grid;place-items:center;font-size:1.35rem;font-weight:800;letter-spacing:.02em;color:#fff;border:3px solid rgba(255,255,255,.5);box-shadow:0 10px 28px rgba(15,23,42,.22);flex-shrink:0;background:#64748b}
.pw-shop-loyalty-hero-badge[data-rank="0"]{background:#64748b}
.pw-shop-loyalty-hero-badge[data-rank="1"]{background:#b45309}
.pw-shop-loyalty-hero-badge[data-rank="2"]{background:#475569}
.pw-shop-loyalty-hero-badge[data-rank="3"]{background:#ca8a04}
.pw-shop-loyalty-hero-badge[data-rank="4"]{background:#4f46e5}
.pw-shop-loyalty-kicker{margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.82}
.pw-shop-loyalty-hero h2{margin:0;color:#fff;font-size:1.45rem}
.pw-shop-loyalty-hero-tier{margin:8px 0 0;font-size:15px;opacity:.95}
.pw-shop-loyalty-hero-perk{margin:8px 0 0;display:inline-flex;flex-wrap:wrap;gap:4px;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.16);font-size:13px;font-weight:700}
.pw-shop-loyalty-hero-perk.is-muted{font-weight:500;opacity:.9}
.pw-shop-loyalty-skel .pw-shop-loyalty-hero-badge{background:rgba(255,255,255,.2)}
.pw-shop-loyalty-stats{display:grid;gap:16px;margin:-22px 12px 0;padding:16px;background:#fff;border:1px solid var(--pw-border,#e5e7eb);border-radius:16px;box-shadow:0 10px 28px rgba(15,23,42,.08);position:relative;z-index:1}
@media(min-width:768px){.pw-shop-loyalty-stats{grid-template-columns:1fr 1.35fr;margin:-24px 20px 0;padding:20px;align-items:center}}
.pw-shop-loyalty-stat-label{margin:0;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--pw-muted,#6b7280)}
.pw-shop-loyalty-stat-value{margin:4px 0 2px;font-size:1.55rem;font-weight:800;color:var(--pw-text,#111827);letter-spacing:-.02em}
.pw-shop-loyalty-progress-card{padding:14px 16px;border-radius:12px;background:var(--pw-surface,#f9fafb);border:1px solid var(--pw-border,#f3f4f6)}
.pw-shop-loyalty-remain{margin:0 0 4px;font-size:1.45rem;font-weight:800;letter-spacing:-.02em;color:var(--pw-text,#111827)}
.pw-shop-loyalty-progress-head{display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:600;color:var(--pw-text,#111827);margin-bottom:8px}
.pw-shop-loyalty-bar{height:8px;border-radius:999px;background:#e5e7eb;overflow:hidden;margin-bottom:8px}
.pw-shop-loyalty-bar>span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--pw-primary),var(--pw-buy,var(--pw-primary)))}
.pw-shop-loyalty-cta{display:inline-flex;margin-top:10px;padding:8px 14px;border-radius:999px;background:var(--pw-buy,var(--pw-primary));color:#fff;font-size:13px;font-weight:700;text-decoration:none}
.pw-shop-loyalty-max{margin:0;font-weight:600;color:var(--pw-primary)}
.pw-shop-loyalty-notice{margin:0 12px;padding:14px 16px;border-radius:12px;border:1px solid color-mix(in srgb,var(--pw-primary) 28%,#fff);background:color-mix(in srgb,var(--pw-primary) 8%,#fff)}
.pw-shop-loyalty-notice strong{display:block;margin-bottom:4px;color:var(--pw-primary)}
.pw-shop-loyalty-notice p{margin:0;color:var(--pw-text,#111827);font-size:14px}
.pw-shop-loyalty-medal{width:40px;height:40px;border-radius:999px;display:grid;place-items:center;font-size:11px;font-weight:800;color:#fff;flex-shrink:0;background:#94a3b8}
.pw-shop-loyalty-medal[data-rank="0"]{background:#64748b}
.pw-shop-loyalty-medal[data-rank="1"]{background:#b45309}
.pw-shop-loyalty-medal[data-rank="2"]{background:#475569}
.pw-shop-loyalty-medal[data-rank="3"]{background:#ca8a04}
.pw-shop-loyalty-medal[data-rank="4"]{background:#4f46e5}
.pw-shop-loyalty-table-wrap{margin:0 12px;padding:16px;background:#fff;border:1px solid var(--pw-border,#e5e7eb);border-radius:16px}
@media(min-width:768px){.pw-shop-loyalty-table-wrap{margin:0 20px;padding:20px}}
.pw-shop-loyalty-table-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.pw-shop-loyalty-table-head h3{margin:0;font-size:1.05rem}
.pw-shop-loyalty-shop{font-size:13px;font-weight:700;color:var(--pw-primary);text-decoration:none}
.pw-shop-loyalty-tiers{list-style:none;margin:0;padding:0;display:grid;gap:0;position:relative}
.pw-shop-loyalty-tier{display:grid;grid-template-columns:40px minmax(0,1fr);gap:10px 12px;padding:12px 0;border-bottom:1px solid var(--pw-border,#f3f4f6);position:relative}
.pw-shop-loyalty-tier:last-child{border-bottom:none;padding-bottom:0}
.pw-shop-loyalty-tier:first-child{padding-top:0}
@media(min-width:720px){.pw-shop-loyalty-tier{grid-template-columns:40px minmax(0,1fr) auto;align-items:center}}
.pw-shop-loyalty-tier.is-current{margin:0 -8px;padding-left:8px;padding-right:8px;border-radius:12px;border-bottom-color:transparent;background:color-mix(in srgb,var(--pw-primary) 8%,#fff)}
.pw-shop-loyalty-tier.is-locked{opacity:.62}
.pw-shop-loyalty-tier.is-next{opacity:1}
.pw-shop-loyalty-tier-copy strong{display:block;font-size:14px}
.pw-shop-loyalty-tier-copy .pw-shop-muted{margin:2px 0 0;font-size:12px}
.pw-shop-loyalty-tier-spend{margin:4px 0 0;font-size:13px;font-weight:600;color:#374151}
.pw-shop-loyalty-tier-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
@media(min-width:720px){.pw-shop-loyalty-tier-meta{justify-content:flex-end}}
.pw-shop-loyalty-chip{display:inline-flex;align-items:center;width:max-content;padding:3px 8px;border-radius:999px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--pw-primary) 12%,#fff);color:var(--pw-primary)}
.pw-shop-loyalty-state{font-size:12px;font-weight:700;color:#9ca3af}
.pw-shop-loyalty-state.is-current{color:var(--pw-primary)}
.pw-shop-loyalty-state.is-reached{color:#059669}
.pw-shop-loyalty-state.is-next{color:var(--pw-primary)}
.pw-shop-loyalty-how{margin:0 12px 12px;padding:16px;border-radius:16px;background:var(--pw-surface,#f9fafb);border:1px solid var(--pw-border,#e5e7eb)}
@media(min-width:768px){.pw-shop-loyalty-how{margin:0 20px 16px}}
.pw-shop-loyalty-how h3{margin:0 0 8px;font-size:15px}
.pw-shop-loyalty-how ul{margin:0;padding-left:18px;display:grid;gap:6px;color:#4b5563;font-size:13px;line-height:1.55}
.pw-shop-loyalty-hub{display:flex;align-items:center;gap:12px;margin:0 16px 12px;padding:12px 14px;border-radius:14px;border:1px solid color-mix(in srgb,var(--pw-primary) 28%,#fff);background:color-mix(in srgb,var(--pw-primary) 8%,#fff);text-decoration:none;color:inherit}
@media(min-width:768px){.pw-shop-account-hub-desktop .pw-shop-loyalty-hub{margin:0 0 16px}}
.pw-shop-loyalty-hub-copy{min-width:0;flex:1}
.pw-shop-loyalty-hub-copy strong{display:block;font-size:14px;color:var(--pw-text,#111827)}
.pw-shop-loyalty-hub-copy span{font-size:12px;color:var(--pw-muted,#6b7280)}
.pw-shop-loyalty-hub-go{margin-left:auto;font-size:12px;font-weight:700;color:var(--pw-primary);white-space:nowrap}`

const PW_SHOP_AFFILIATE_CSS = `.pw-shop-affiliate{display:grid;gap:16px}
.pw-shop-affiliate h2{margin:0;font-size:1.35rem;color:var(--pw-text,#111827)}
.pw-shop-affiliate-card{padding:16px;border-radius:16px;border:1px solid var(--pw-border,#e5e7eb);background:#fff;display:grid;gap:10px}
.pw-shop-affiliate-card h3{margin:0;font-size:15px;color:var(--pw-text,#111827)}
.pw-shop-affiliate-card label,.pw-shop-affiliate>label{display:grid;gap:4px;font-size:13px;font-weight:600;color:var(--pw-text,#111827)}
.pw-shop-affiliate input,.pw-shop-affiliate textarea{width:100%;border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;padding:10px 12px;font-size:14px;color:var(--pw-text,#111827);background:#fff}
.pw-shop-affiliate textarea{min-height:88px;resize:vertical}
.pw-shop-affiliate-chip{margin:0;display:inline-flex;width:max-content;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--pw-primary) 12%,#fff);color:var(--pw-primary)}
.pw-shop-affiliate-chip.is-warn{background:#fff7ed;color:#c2410c}
.pw-shop-affiliate-stats{display:grid;gap:12px;grid-template-columns:1fr}
@media(min-width:640px){.pw-shop-affiliate-stats{grid-template-columns:1fr 1fr}}
.pw-shop-affiliate-stats>div{padding:14px;border-radius:14px;border:1px solid var(--pw-border,#e5e7eb);background:var(--pw-surface,#f9fafb)}
.pw-shop-affiliate-stat-label{margin:0;font-size:12px;color:var(--pw-muted,#6b7280)}
.pw-shop-affiliate-stat-value{margin:4px 0 0;font-size:20px;font-weight:800;color:var(--pw-text,#111827)}
.pw-shop-affiliate-actions{display:flex;flex-wrap:wrap;gap:8px}
.pw-shop-affiliate-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.pw-shop-affiliate-list li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;padding:8px 0;border-bottom:1px solid var(--pw-border,#f3f4f6);font-size:13px}
.pw-shop-affiliate-share{display:flex;flex-wrap:wrap;gap:8px}
.pw-shop-affiliate-share a{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--pw-border,#e5e7eb);background:#fff;color:var(--pw-text,#111827);text-decoration:none;font-size:12px;font-weight:700}
.pw-shop-affiliate-share-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:8px 0 12px;padding:8px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--pw-primary) 28%,#fff);background:color-mix(in srgb,var(--pw-primary) 8%,#fff);font-size:12px;color:var(--pw-text,#111827)}
.pw-shop-affiliate-share-bar span{font-weight:700;color:var(--pw-primary)}
.pw-shop-affiliate-share-bar button,.pw-shop-affiliate-share-bar a{background:none;border:none;padding:0;font:inherit;font-weight:700;color:var(--pw-text,#111827);text-decoration:underline;text-underline-offset:2px;cursor:pointer}
.pw-shop-affiliate-share-bar button:hover,.pw-shop-affiliate-share-bar a:hover{color:var(--pw-primary)}
.pw-shop-cart-affiliate-wallet{margin:0 0 12px;padding:12px 14px;border-radius:14px;border:1px solid color-mix(in srgb,var(--pw-primary) 28%,#fff);background:color-mix(in srgb,var(--pw-primary) 8%,#fff)}
.pw-shop-cart-affiliate-wallet label{display:flex;align-items:flex-start;gap:8px;margin:0;font-size:13px;color:var(--pw-text,#111827);cursor:pointer}
.pw-shop-cart-affiliate-wallet input{margin-top:3px;accent-color:var(--pw-primary)}
.pw-shop-cart-affiliate-wallet span{min-width:0;font-size:12px;color:var(--pw-muted,#6b7280);overflow-wrap:anywhere}`

/** Mobile/tablet deposit: stacked QR then bank; % cọc spans under the 3 money cells. */
const PW_SHOP_DEPOSIT_COMPACT_LAYOUT_CSS = `.pw-shop-account-content:has(.pw-shop-deposit){padding:4px 0 12px;border:none;border-radius:0;box-shadow:none;background:transparent}
.pw-shop-deposit{border-radius:0;border-left:none;border-right:none}
.pw-shop-deposit-head{padding:10px 12px}
.pw-shop-deposit-head h1{font-size:16px}
.pw-shop-deposit-money{grid-template-columns:repeat(3,minmax(0,1fr))}
.pw-shop-deposit-money>div:not(.pw-shop-deposit-level){padding:8px 6px;text-align:center;border-right:1px solid var(--pw-border,#e5e7eb)}
.pw-shop-deposit-money>div:nth-child(3){border-right:none}
.pw-shop-deposit-money .v{font-size:13px;line-height:1.2}
.pw-shop-deposit-money-hint,.pw-shop-deposit-instruct,.pw-shop-deposit-qr>.pw-shop-deposit-hint{display:none}
.pw-shop-deposit-level{grid-column:1/-1;padding:8px 10px;text-align:left;background:var(--pw-bg,#fff);border-right:none}
.pw-shop-deposit-reassure{padding:8px 10px 10px}
.pw-shop-deposit-pay,.pw-shop-deposit-info,.pw-shop-deposit-col{padding:10px 12px}
.pw-shop-deposit-qr{padding:10px 8px}
.pw-shop-deposit-qr > img{width:min(86vw,300px)}
.pw-shop-deposit-qr-dl,.pw-shop-deposit-why,.pw-shop-deposit-bank-pay,.pw-shop-deposit-qr-actions,.pw-shop-deposit-why-box{max-width:none}
.pw-shop-deposit-copy .pw-shop-btn{width:100%}
.pw-shop-deposit-memo-row{flex-direction:column;align-items:stretch}
.pw-shop-deposit-extra{padding:8px 12px 12px}
.pw-shop-deposit-opts{flex-direction:column;gap:10px}
.pw-shop-main:has(.pw-shop-deposit){padding-bottom:calc(24px + 80px)}`

/** Fashion-orange aligned chrome for React platform shop pages + HTML factory chrome. */
export function buildPartnerSiteShopThemeCss(theme: PartnerWebsiteTheme): string {
  return `:root{
  ${buildThemeCssVarBlock(theme)};
  --pw-content:1200px;
  --pw-chrome-inset:calc(var(--pw-content) * 0.05);
}
${buildPartnerSiteHtmlChromeCss()}
.pw-shop{min-height:100dvh;background:
  radial-gradient(900px 420px at 0% -10%, color-mix(in srgb, var(--pw-primary) 14%, transparent), transparent 55%),
  radial-gradient(700px 360px at 100% 0%, color-mix(in srgb, var(--pw-accent) 12%, transparent), transparent 50%),
  var(--pw-bg);color:var(--pw-text);font-family:var(--pw-font-ui), "Be Vietnam Pro", "Segoe UI", system-ui, -apple-system, sans-serif;line-height:1.6;padding-bottom:72px;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}
.pw-shop h1,.pw-shop h2,.pw-shop-info h1,.pw-shop-brand{font-family:var(--pw-font-display), var(--pw-font-ui), "Be Vietnam Pro", "Segoe UI", sans-serif}
.pw-shop a{color:inherit;text-decoration:none}
.pw-shop-topbar{background:var(--pw-primary);color:#fff;font-size:12px;position:relative;z-index:${PW_SCENE_TOPBAR_Z};}
.pw-shop-topbar-inner{max-width:var(--pw-content);margin:0 auto;padding:8px var(--pw-chrome-inset,60px);display:flex;justify-content:flex-end;gap:16px}
.pw-shop-topbar a,.pw-shop-topbar button{color:#fff;background:none;border:none;cursor:pointer;font:inherit;padding:0}
.pw-shop-header{position:sticky;top:0;z-index:${PW_SCENE_HEAD_Z};background:#fff;border-bottom:1px solid #f3f4f6}
.pw-shop-header-inner{max-width:var(--pw-content);width:100%;margin:0 auto;padding:12px var(--pw-chrome-inset,60px);display:flex;align-items:center;gap:12px;box-sizing:border-box}
.pw-chrome-cat-wrap{position:relative;display:inline-flex;align-items:center}
.pw-shop-brand-cluster{position:relative;display:flex;align-items:center;gap:10px;flex-shrink:0;pointer-events:none}
.pw-shop-brand-cluster > *,.pw-shop-brand-cluster a,.pw-shop-brand-cluster button,.pw-shop-brand-cluster img,.pw-shop-brand-cluster [data-pw-el]{pointer-events:auto}
.pw-shop-cat-btn:not([data-pw-chrome-added]){display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border:1px solid #e5e7eb;border-radius:999px;background:#fff;color:#374151;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
.pw-shop-nav-icon{width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};flex-shrink:0;display:block}
.pw-shop-cat-panel{position:absolute;left:0;top:calc(100% + 8px);z-index:60;min-width:200px;display:none;gap:2px;padding:8px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.12)}
.pw-shop-cat-panel.is-open{display:grid}
.pw-shop-cat-panel.is-open.pw-cat-mega{display:block;min-width:0;max-width:calc(var(--pw-scene-w,100vw) - 16px);padding:0;overflow:hidden}
.pw-shop-cat-panel a{display:block;padding:10px 12px;border-radius:8px;font-size:13px;font-weight:700;color:#374151}
.pw-shop-cat-panel a:hover{background:var(--pw-surface);color:var(--pw-primary)!important}
.pw-shop-cat-panel a.is-sale{color:#374151}
.pw-shop-filters,.pw-shop .pw-shop-filters,.pw-page-filters{position:sticky;top:var(--pw-sticky-head,56px)!important;z-index:40;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:end;padding:6px 0 8px;margin:0 0 12px;background:var(--pw-surface,#f9fafb);border-bottom:1px solid var(--pw-border,#e5e7eb);box-shadow:0 1px 2px rgba(15,23,42,.05)}
@media (min-width:640px){.pw-shop-filters,.pw-shop .pw-shop-filters,.pw-page-filters{display:flex;flex-wrap:wrap;align-items:flex-end;gap:6px;box-shadow:none}}
.pw-shop-filters label,.pw-page-filters label{display:flex;flex-direction:column;gap:0;min-width:0;margin:0}
.pw-shop-filters .pw-shop-filter-label,.pw-page-filters .pw-shop-filter-label{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.pw-shop-filters select,.pw-shop-filters input[type="number"],.pw-page-filters select,.pw-page-filters input[type="number"]{height:32px;border:1px solid var(--pw-border,#d1d5db);border-radius:6px;padding:0 6px;font:inherit;font-size:11px;color:var(--pw-text,#111827);background:#fff;min-width:0;width:100%;box-sizing:border-box}
@media (min-width:640px){
  .pw-shop-filters select,.pw-shop-filters input[type="number"],.pw-page-filters select,.pw-page-filters input[type="number"]{font-size:12px;padding:0 8px}
  .pw-shop-filters select[data-pw-el="facet"],.pw-page-filters select[data-pw-el="facet"]{width:auto;min-width:110px;max-width:200px}
  .pw-shop-filters input[type="number"],.pw-page-filters input[type="number"]{width:120px}
  .pw-shop-filters select[data-pw-el="sort"],.pw-page-filters select[data-pw-el="sort"]{width:auto;min-width:150px}
}
.pw-shop-filters .pw-shop-filter-clear,.pw-page-filters .pw-shop-filter-clear{height:32px;border:none;background:transparent;color:var(--pw-primary);font:inherit;font-size:12px;font-weight:600;padding:0 8px;cursor:pointer;white-space:nowrap;border-radius:6px;align-self:end}
.pw-shop-filters .pw-shop-filter-clear:hover,.pw-page-filters .pw-shop-filter-clear:hover{background:var(--pw-surface,#fff7ed)}
.pw-shop-page-nav{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:20px;justify-content:center}
.pw-shop-page-nav a,.pw-shop-page-nav span{display:inline-flex;min-width:36px;height:36px;align-items:center;justify-content:center;border-radius:8px;border:1px solid var(--pw-border,#e5e7eb);padding:0 10px;font-size:13px;font-weight:600}
.pw-shop-page-nav a.is-current{background:var(--pw-buy);color:#fff;border-color:transparent}
.pw-shop-category-hub{display:grid;gap:14px;grid-template-columns:repeat(2,minmax(0,1fr))}
@media (min-width:768px){.pw-shop-category-hub{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (min-width:1280px){.pw-shop-category-hub{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (min-width:1440px){.pw-shop-category-hub{grid-template-columns:repeat(5,minmax(0,1fr))}}
.pw-shop-logo{height:36px;width:auto;object-fit:contain}
.pw-shop-brand{font-weight:800;font-size:1.1rem;color:var(--pw-primary);white-space:nowrap}
.pw-shop-search-wrap{flex:1 1 0%;min-width:72px;min-height:36px;max-width:100%;width:auto;margin:0;position:relative;z-index:1}
.pw-shop-search-form{display:flex;align-items:stretch;width:100%;border:2px solid var(--pw-primary);border-radius:999px;overflow:hidden;background:#fff}
.pw-shop-search-form input[type="search"]{flex:1;min-width:0;border:none;outline:none;padding:10px 8px;font:inherit;background:transparent;color:#111827}
.pw-shop-search-form input[type="search"]::placeholder{color:#9ca3af}
.pw-shop-search-image{display:inline-flex;align-items:center;justify-content:center;align-self:stretch;height:auto;border:none;background:transparent;padding:0;cursor:pointer;color:var(--pw-primary)}
.pw-shop-search-image .pw-shop-nav-icon{width:18px;height:18px}
.pw-shop-search-submit{display:inline-flex;align-items:center;justify-content:center;gap:4px;border:none;background:var(--pw-primary);color:#fff;font-weight:800;font-size:12px;letter-spacing:.04em;text-transform:uppercase;padding:0 16px;cursor:pointer;white-space:nowrap}
.pw-shop-search-submit-icon{display:none;width:18px;height:18px}
.pw-shop-search-panel{position:absolute;left:0;right:0;top:calc(100% + 8px);z-index:50;background:#fff;border:1px solid #e5e7eb;border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.12);padding:12px;max-height:min(70vh,480px);overflow:auto}
.pw-shop-search-panel-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.pw-shop-search-panel-head button{border:none;background:transparent;font-size:1.25rem;cursor:pointer;line-height:1;color:var(--pw-muted)}
.pw-shop-search-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
@media(min-width:768px){.pw-shop-search-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:1280px){.pw-shop-search-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(min-width:1440px){.pw-shop-search-grid{grid-template-columns:repeat(5,minmax(0,1fr))}}
.pw-shop-search-card{display:flex;flex-direction:column;gap:4px;border-radius:10px;overflow:hidden;border:1px solid #f3f4f6;background:#fff}
.pw-shop-search-card img,.pw-shop-search-ph{width:100%;aspect-ratio:1;object-fit:cover;background:var(--pw-surface);display:block}
.pw-shop-search-name{font-size:12px;font-weight:600;padding:0 8px;line-height:1.3}
.pw-shop-search-card .pw-shop-price{padding:0 8px 8px;font-size:12px}
.pw-shop-header-actions{display:flex;align-items:center;gap:4px;margin-left:auto}
.pw-shop-account-wrap{position:relative}
.pw-shop-account-panel{position:absolute;right:0;left:auto;top:calc(100% + 8px);z-index:60;min-width:220px;display:grid;gap:2px;padding:6px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.12)}
.pw-shop-account-panel a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;font-size:13px;font-weight:600;color:#374151}
.pw-shop-account-panel a:hover{background:var(--pw-surface);color:var(--pw-primary)}
.pw-shop-account-panel a.is-header{background:color-mix(in srgb,var(--pw-primary) 12%,#fff);color:var(--pw-primary);border-left:3px solid var(--pw-primary);border-radius:8px 8px 8px 6px;font-weight:700}
.pw-shop-account-panel a.is-header:hover{background:color-mix(in srgb,var(--pw-primary) 22%,#fff);color:var(--pw-primary)}
.pw-shop-account-panel a.is-accent{background:var(--pw-surface);color:var(--pw-accent);border-left:3px solid var(--pw-primary);border-radius:8px 8px 8px 6px;font-weight:700}
.pw-shop-account-panel a.is-accent:hover{background:var(--pw-surface);color:var(--pw-primary)}
.pw-shop-account-icon{width:18px;height:18px;flex-shrink:0;color:inherit;opacity:.85}
.pw-shop-account-panel a.is-header .pw-shop-account-icon{color:var(--pw-primary)}
.pw-shop-account-panel a.is-accent .pw-shop-account-icon{color:var(--pw-accent)}
.pw-shop-account-summary{margin-top:0;padding:4px 0 8px;border:none;border-radius:0;background:transparent}
.pw-shop-account-greeting{font-size:1.35rem;font-weight:700;margin:0 0 10px;color:var(--pw-text);letter-spacing:-.01em}
.pw-shop-account-layout{display:flex;flex-direction:column;gap:16px;min-width:0;max-width:100%;width:100%}
@media(min-width:768px){.pw-shop-account-layout{flex-direction:row;gap:16px;align-items:flex-start}}
@media(min-width:1280px){.pw-shop-account-layout{gap:24px}}
.pw-shop-account-sidebar{display:none}
@media(min-width:768px){.pw-shop-account-sidebar{display:block;width:200px;flex-shrink:0;position:sticky;top:calc(var(--pw-sticky-head,72px) + 12px)}}
@media(min-width:1280px){.pw-shop-account-sidebar{width:224px}}
.pw-shop-account-nav-kicker{display:none}
.pw-shop-account-nav{background:#fff;border:1px solid var(--pw-border,#f3f4f6);border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.04)}
@media(min-width:768px){.pw-shop-account-nav{max-height:calc(100dvh - var(--pw-sticky-head,72px) - 24px);overflow:auto}}
.pw-shop-account-nav-item{display:flex;align-items:center;gap:12px;padding:12px 16px;border:none;border-left:4px solid transparent;border-radius:0;background:#fff;font-weight:500;font-size:14px;color:#374151;cursor:pointer;width:100%;text-align:left;text-decoration:none;line-height:1.35}
.pw-shop-account-nav-item:hover{background:var(--pw-surface,#f9fafb);color:var(--pw-text,#111827)}
.pw-shop-account-nav-item.is-active{background:color-mix(in srgb,var(--pw-primary) 10%,#fff);color:var(--pw-primary);border-left-color:var(--pw-primary);font-weight:500}
.pw-shop-account-nav-item.is-header.is-active{font-weight:600}
.pw-shop-account-nav-admin{position:sticky;top:0;z-index:2;background:#fff}
.pw-shop-account-nav-item.is-accent{position:static;min-height:48px;background:color-mix(in srgb,var(--pw-primary) 10%,#fff);color:var(--pw-primary);border-bottom:1px solid var(--pw-border,#f3f4f6);font-weight:600}
.pw-shop-account-nav-emoji{width:24px;text-align:center;flex-shrink:0;line-height:1}
.pw-shop-account-nav-ico{display:none}
.pw-shop-account-nav-icon{width:16px;height:16px;flex-shrink:0;opacity:.9}
.pw-shop-account-nav-badge{margin-left:auto;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--pw-buy,var(--pw-primary));color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.pw-shop-account-content{min-width:0;flex:1;background:#fff;border:1px solid var(--pw-border,#e5e7eb);border-radius:16px;padding:16px;box-shadow:0 1px 2px rgba(15,23,42,.04);max-width:100%;overflow-x:visible}
@media(min-width:768px){.pw-shop-account-content{padding:18px;min-height:420px}}
@media(min-width:1280px){.pw-shop-account-content{padding:24px}}
@media(max-width:767px){.pw-shop-account-content:has(.pw-shop-account-hub-mobile){padding:0;border:none;border-radius:0;box-shadow:none}}
.pw-shop-account-admin-banner{display:none}
@media(max-width:767px){.pw-shop-account-content:not(:has(.pw-shop-account-hub-mobile)) .pw-shop-account-admin-banner{display:flex;align-items:center;gap:8px;margin:0 0 12px;min-height:48px;padding:12px 16px;border-radius:12px;border:1px solid color-mix(in srgb,var(--pw-primary) 28%,#fff);background:color-mix(in srgb,var(--pw-primary) 8%,#fff);color:var(--pw-primary);font-weight:600;font-size:15px;text-decoration:none}}
.pw-shop-account-hub-mobile{display:block;background:#fff}
@media(min-width:768px){.pw-shop-account-hub-mobile{display:none}}
.pw-shop-account-hub-desktop{display:none}
@media(min-width:768px){.pw-shop-account-hub-desktop{display:block}}
.pw-shop-account-hub-head{padding:4px 16px 12px;border-bottom:1px solid var(--pw-border,#f3f4f6)}
.pw-shop-account-hub-name{margin:0!important;font-size:16px!important;font-weight:700;line-height:1.25;color:var(--pw-text,#111827);letter-spacing:0}
.pw-shop-account-hub-phone{margin:2px 0 0;font-size:12px;color:var(--pw-muted,#6b7280);font-variant-numeric:tabular-nums}
.pw-shop-account-hub-edit{display:inline-flex;min-height:40px;align-items:center;margin-top:8px;font-size:12px;font-weight:600;color:var(--pw-primary);text-decoration:none}
.pw-shop-account-hub-orders{border-bottom:1px solid var(--pw-border,#f3f4f6);background:color-mix(in srgb,var(--pw-surface,#f9fafb) 80%,#fff);padding:8px}
.pw-shop-account-hub-orders-kicker{margin:0 4px 6px;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--pw-muted,#6b7280)}
.pw-shop-account-hub-order-row{display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;overflow-y:hidden;padding:0 4px 4px;margin:0 -4px;-webkit-overflow-scrolling:touch;scrollbar-width:none;overscroll-behavior-inline:contain}
.pw-shop-account-hub-order-row::-webkit-scrollbar{display:none}
.pw-shop-account-hub-order-chip{flex:0 0 auto;display:flex;align-items:center;gap:6px;min-height:44px;padding:8px 12px;border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.04);text-decoration:none;color:var(--pw-text,#111827)}
.pw-shop-account-hub-order-chip span:first-child{font-size:12px;font-weight:500;line-height:1.25;white-space:nowrap}
.pw-shop-account-hub-order-count,.pw-shop-account-hub-wallet-badge{display:inline-flex;min-width:1.25rem;align-items:center;justify-content:center;border-radius:999px;background:var(--pw-buy,var(--pw-primary));color:#fff;padding:2px 6px;font-size:10px;font-weight:700;line-height:1}
.pw-shop-account-hub-wallet-badge{background:#059669}
.pw-shop-account-hub-list{position:relative;z-index:1}
.pw-shop-account-hub-row{display:flex;width:100%;min-height:48px;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;font-size:14px;color:var(--pw-text,#111827);text-decoration:none;background:#fff;border:none;border-bottom:1px solid #e5e7eb}
.pw-shop-account-hub-row:active{background:var(--pw-surface,#f9fafb)}
.pw-shop-account-hub-row.is-admin{min-height:52px;font-weight:600;color:var(--pw-primary);background:color-mix(in srgb,var(--pw-primary) 10%,#fff)}
.pw-shop-account-hub-chevron{color:#9ca3af;flex-shrink:0}
.pw-shop-account-hub-session{padding:16px;border-top:1px solid #e5e7eb;background:#fafafa}
.pw-shop-account-summary-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.pw-shop-account-summary-head h2{margin:0;font-size:1.25rem;font-weight:700;color:var(--pw-text,#111827)}
.pw-shop-account-dl{display:grid;gap:12px;margin:0}
.pw-shop-account-dl dt{font-size:14px;color:var(--pw-muted,#6b7280)}
.pw-shop-account-dl dd{margin:0;font-weight:500;color:var(--pw-text,#111827)}
.pw-shop-account-summary-links{margin-top:24px;display:grid;gap:12px}
.pw-shop-account-addresses-link{color:var(--pw-primary);font-weight:500;text-decoration:none}
.pw-shop-account-session{margin-top:24px;padding-top:24px;border-top:1px solid var(--pw-border,#f3f4f6)}
.pw-shop-account-hub-session .pw-shop-account-session{margin:0;padding:0;border:none}
.pw-shop-account-session-box{border:1px solid var(--pw-border,#f3f4f6);border-radius:12px;background:color-mix(in srgb,var(--pw-surface,#f9fafb) 90%,#fff);padding:12px;display:grid;gap:8px}
.pw-shop-account-session-kicker{margin:0;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--pw-muted,#6b7280)}
.pw-shop-account-session-btns{display:flex;flex-direction:column;gap:8px}
@media(min-width:640px){.pw-shop-account-session-btns{flex-direction:row;gap:12px}}
.pw-shop-account-session-btns button{flex:1;border-radius:12px;padding:12px 16px;font-size:14px;font-weight:500;background:#fff;cursor:pointer}
.pw-shop-account-session-switch{border:1px solid color-mix(in srgb,var(--pw-primary) 35%,#fff);color:var(--pw-primary)}
.pw-shop-account-session-logout{border:1px solid var(--pw-border,#e5e7eb);color:var(--pw-text,#111827)}
.pw-shop-account-back{display:flex;align-items:center;margin:0 0 12px;font-size:14px;font-weight:500;color:var(--pw-primary);text-decoration:none}
@media(min-width:768px){.pw-shop-account-back{display:none}}
.pw-shop-account-links{margin-top:0}
.pw-shop-account-content h1,.pw-shop-account-links h2,.pw-shop-account-edit h2{font-size:1.35rem;font-weight:700;margin:0 0 8px;text-transform:none;letter-spacing:-.01em;color:var(--pw-text);line-height:1.25}
.pw-shop-account-content .pw-shop-muted,.pw-shop-account-edit .pw-shop-profile-lead{max-width:40rem}
.pw-shop-account-content .pw-shop-form{max-width:36rem;margin-top:18px}
.pw-shop-account-content .pw-shop-form label,.pw-shop-account-content .pw-shop-form-label{font-size:12px;font-weight:600;color:#6b7280}
.pw-shop-account-content .pw-shop-form input,.pw-shop-account-content .pw-shop-form textarea,.pw-shop-account-content .pw-shop-form select{font-size:15px;font-weight:400;border-color:var(--pw-border,#e5e7eb)}
.pw-shop-account-links-grid{display:flex;flex-direction:column;gap:6px}
.pw-shop-account-link-card{display:flex;flex-direction:row;align-items:center;gap:8px;padding:10px 12px;border:1px solid #e5e7eb;border-radius:8px;background:#fff;font-weight:600;font-size:13px;color:#374151;cursor:pointer;width:100%;text-align:left;text-decoration:none}
.pw-shop-account-link-card:hover{border-color:var(--pw-primary);color:var(--pw-primary);background:var(--pw-surface)}
.pw-shop-account-link-card.is-active{border-color:var(--pw-primary);background:var(--pw-primary);color:#fff}
.pw-shop-account-link-card.is-active .pw-shop-account-link-icon{color:#fff;opacity:1}
.pw-shop-account-link-card.is-accent{border-color:var(--pw-primary);background:var(--pw-surface);color:var(--pw-accent)}
.pw-shop-account-link-card.is-accent.is-active{background:var(--pw-accent);color:#fff;border-color:var(--pw-accent)}
.pw-shop-account-admin-cta{margin-top:16px;display:grid;gap:8px;max-width:420px}
.pw-shop-account-admin-cta .pw-shop-btn{width:100%}
.pw-shop-account-link-card.is-logout{margin-top:6px;border-color:#fecaca;color:#b91c1c;background:#fff}
.pw-shop-account-link-card.is-logout:hover{border-color:#f87171;color:#991b1b;background:#fef2f2}
.pw-shop-account-link-card.is-logout .pw-shop-account-link-icon{color:#b91c1c;opacity:1}
.pw-shop-account-link-icon{width:20px;height:20px}
.pw-shop-account-edit{margin-top:0;padding-top:0;border-top:none}
.pw-shop-btn-sm{padding:6px 12px;font-size:12px;min-height:32px;border-radius:8px;font-weight:700}
.pw-shop-account-layout .pw-shop-btn,.pw-shop-cart-actions .pw-shop-btn,.pw-shop-deposit .pw-shop-btn{padding:10px 16px;font-size:13px;min-height:40px;border-radius:8px}
.pw-shop-account-layout .pw-shop-btn-sm,.pw-shop-deposit .pw-shop-btn-sm{padding:6px 12px;font-size:12px;min-height:32px}
.pw-shop-page-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px}
.pw-shop-page-head h1{margin:0}
${PW_SHOP_ORDER_STATUS_TABS_CSS}
.pw-shop-orders-list{list-style:none;padding:0;margin-top:16px;display:grid;gap:16px}
.pw-shop-order-card{overflow:hidden;border:1px solid var(--pw-border,#dbe2ea);border-top:3px solid color-mix(in srgb,var(--pw-primary) 55%,var(--pw-border,#dbe2ea));border-radius:14px;padding:0;background:#fff;box-shadow:0 2px 8px rgba(15,23,42,.07)}
.pw-shop-order-card-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 16px;border-bottom:1px solid var(--pw-border,#e5e7eb);background:color-mix(in srgb,var(--pw-surface,#f8fafc) 82%,#fff)}
.pw-shop-order-card-identity{display:flex;min-width:0;align-items:baseline;gap:7px;flex-wrap:wrap}
.pw-shop-order-card-identity>span{font-size:11px;font-weight:600;color:var(--pw-muted,#6b7280)}
.pw-shop-order-card-identity>strong{font-size:13px;color:var(--pw-text,#111827);overflow-wrap:anywhere}
.pw-shop-order-card-identity>time{font-size:11px;color:var(--pw-muted,#6b7280)}
.pw-shop-order-card-statuses{display:flex;flex:0 0 auto;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap}
.pw-shop-order-status,.pw-shop-order-shipping-status{display:inline-flex;align-items:center;min-height:26px;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:700;line-height:1.1;white-space:nowrap}
.pw-shop-order-status{background:color-mix(in srgb,var(--pw-primary) 12%,#fff);color:var(--pw-primary)}
.pw-shop-order-shipping-status{border:1px solid var(--pw-border,#e5e7eb);background:#fff;color:var(--pw-muted,#4b5563)}
.pw-shop-order-card-head{display:flex;gap:14px;align-items:flex-start;padding:16px}
.pw-shop-order-thumb{width:72px;height:72px;object-fit:cover;border-radius:8px;flex-shrink:0;background:var(--pw-surface)}
.pw-shop-product-hit-media{display:block;flex-shrink:0;line-height:0;border-radius:8px;overflow:hidden}
.pw-shop-order-product{display:flex;align-items:center;gap:12px;margin:8px 0;min-width:0}
.pw-shop-order-product .pw-shop-product-hit-name{flex:1;min-width:0}
.pw-shop-order-card-main .pw-shop-product-hit-name,.pw-shop-deposit-success-card .pw-shop-product-hit-name,.pw-shop-deposit .pw-shop-product-hit-name{color:inherit;text-decoration:none}
.pw-shop-order-card-main .pw-shop-product-hit-name:hover,.pw-shop-deposit-success-card .pw-shop-product-hit-name:hover,.pw-shop-deposit .pw-shop-product-hit-name:hover{color:var(--pw-primary)}
.pw-shop-order-card-main{flex:1;min-width:0}
.pw-shop-order-actions{margin-top:0;padding:12px 16px;display:flex;flex-wrap:wrap;gap:8px;border-top:1px solid var(--pw-border,#e5e7eb);background:color-mix(in srgb,var(--pw-surface,#f8fafc) 55%,#fff)}
@media(max-width:767px){
  .pw-shop-account-content:not(:has(.pw-shop-account-hub-mobile)){padding:12px 10px;border-radius:14px}
  .pw-shop-account-content h1{font-size:1.2rem}
  .pw-shop-orders-list{margin-top:12px;gap:10px}
  .pw-shop-order-card{padding:0;border-top-width:2px}
  .pw-shop-order-card-top{align-items:flex-start;padding:9px 12px}
  .pw-shop-order-card-identity{display:grid;gap:2px}
  .pw-shop-order-card-identity>span{display:none}
  .pw-shop-order-card-statuses{max-width:52%;gap:4px}
  .pw-shop-order-status,.pw-shop-order-shipping-status{min-height:22px;padding:3px 7px;font-size:10px}
  .pw-shop-order-card-head{gap:10px;padding:12px}
  .pw-shop-order-thumb{width:64px;height:64px}
  .pw-shop-order-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:10px 12px}
  .pw-shop-order-actions .pw-shop-btn{width:100%;min-width:0;padding-left:8px;padding-right:8px;white-space:normal;text-align:center;line-height:1.2}
  .pw-shop-order-payment{margin-left:12px;margin-right:12px;margin-bottom:12px}
}
.pw-shop-order-payment{margin-top:12px;padding-top:12px;border-top:1px solid #e5e7eb}
.pw-shop-order-timeline{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.pw-shop-order-timeline li{position:relative;padding-left:22px;color:var(--pw-muted);font-size:13px}
.pw-shop-order-timeline li::before{content:'';position:absolute;left:0;top:5px;width:10px;height:10px;border-radius:999px;background:var(--pw-border)}
.pw-shop-order-timeline li.is-done{color:var(--pw-text);font-weight:600}
.pw-shop-order-timeline li.is-done::before{background:var(--pw-primary)}
.pw-shop-order-timeline li.is-active{color:var(--pw-primary);font-weight:700}
.pw-shop-order-timeline li.is-active::before{background:var(--pw-primary);box-shadow:0 0 0 3px color-mix(in srgb, var(--pw-primary) 25%, transparent)}
.pw-shop-order-timeline-title{display:block}
.pw-shop-order-timeline-when,.pw-shop-order-timeline-note{display:block;margin-top:2px;font-weight:400;font-size:12px;line-height:1.45;color:var(--pw-muted)}
.pw-shop-order-timeline-foot{margin:10px 0 0;font-size:12px;line-height:1.45;color:var(--pw-muted)}
.pw-shop-order-qr{max-width:280px;width:100%;border-radius:8px}
.pw-shop-push-card{margin:0 0 16px;padding:16px 18px;border:1px solid var(--pw-border);border-radius:12px;background:var(--pw-surface)}
.pw-shop-push-card h3{margin:0 0 6px;color:var(--pw-text);font-size:16px}
.pw-shop-address-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px;margin:0 0 16px}
.pw-shop-address-list{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.pw-shop-address-card{margin-top:0;padding:16px 18px;border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;background:#fff;display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px}
.pw-shop-address-card-label{font-weight:700;margin:0 0 6px;color:var(--pw-primary)}
.pw-shop-address-card-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.pw-shop-address-default{display:inline-flex;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:var(--pw-surface);color:var(--pw-primary)}
.pw-shop-address-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.pw-shop-address-actions button{background:none;border:none;padding:0;cursor:pointer;font-size:13px;font-weight:600;color:var(--pw-muted)}
.pw-shop-address-actions button.pw-shop-address-set-default{color:var(--pw-primary)}
.pw-shop-address-actions button.pw-shop-address-delete{color:#dc2626}
.pw-shop-address-form{margin-top:24px;padding:18px;border:1px solid var(--pw-border);border-radius:14px;background:#fff;max-width:44rem}
.pw-shop-address-form h2,.pw-shop-address-modal-card h3{margin:0;font-size:1.2rem;font-weight:700;line-height:1.3;color:var(--pw-text,#111827)}
.pw-shop-address-form-grid{display:grid;gap:14px;container-type:inline-size;container-name:pw-addr}
.pw-shop-address-form-grid-2{display:grid;gap:12px;grid-template-columns:1fr}
.pw-shop-address-form-grid label{display:grid;gap:6px;font-size:13px;font-weight:600;color:#4b5563}
.pw-shop-address-form-grid input:not([type="checkbox"]),.pw-shop-address-form-grid select,.pw-shop-address-form-grid textarea{width:100%;box-sizing:border-box;min-height:44px;padding:12px 14px;border:1px solid #9ca3af;border-radius:10px;font:inherit;font-size:16px;line-height:1.4;color:var(--pw-text,#111827);background:#fff}
.pw-shop-address-form-grid textarea{min-height:4.5rem;resize:vertical}
.pw-shop-address-form-grid input::placeholder,.pw-shop-address-form-grid textarea::placeholder{color:#9ca3af}
.pw-shop-address-form-grid .pw-shop-address-default-check{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:500;color:var(--pw-text,#111827)}
.pw-shop-address-form-grid .pw-shop-address-default-check input{width:18px;height:18px;flex-shrink:0;accent-color:var(--pw-buy)}
.pw-shop-address-form-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;min-width:0;max-width:100%}
.pw-shop-address-form-actions .pw-shop-btn{max-width:100%;box-sizing:border-box}
.pw-shop-address-modal-card .pw-shop-address-form-actions .pw-shop-btn{min-height:44px;padding:12px 18px;font-size:15px}
.pw-shop-address-modal{position:fixed;inset:0;z-index:100050;display:flex;align-items:flex-end;justify-content:center;padding:0;box-sizing:border-box}
.pw-shop-address-modal-backdrop{position:absolute;inset:0;border:0;padding:0;margin:0;background:rgba(15,23,42,.48);cursor:pointer}
.pw-shop-address-modal-card{position:relative;z-index:1;width:100%;max-height:min(92dvh,880px);overflow:auto;padding:18px 16px calc(18px + env(safe-area-inset-bottom,0px));border-radius:16px 16px 0 0;background:#fff;box-shadow:0 -10px 40px rgba(15,23,42,.18)}
.pw-shop-address-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin:0 0 16px}
.pw-shop-address-modal-close{flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;margin:-6px -6px 0 0;border:0;border-radius:10px;background:transparent;color:#6b7280;cursor:pointer}
.pw-shop-address-modal-close:hover{background:#f3f4f6;color:#111827}
.pw-shop-address-modal-close svg{width:20px;height:20px}
@media(min-width:768px){.pw-shop-address-form-grid-2{grid-template-columns:1fr 1fr}.pw-shop-address-form-grid input:not([type="checkbox"]),.pw-shop-address-form-grid select,.pw-shop-address-form-grid textarea{font-size:15px;min-height:46px}.pw-shop-address-modal{align-items:center;padding:24px}.pw-shop-address-modal-card{width:min(680px,94vw);border-radius:16px;padding:28px}}
@media(min-width:1280px){.pw-shop-address-modal-card{width:min(760px,92vw);padding:32px}}
@container pw-addr (max-width:519px){.pw-shop-address-form-grid-2{grid-template-columns:1fr}}
@container pw-addr (min-width:520px){.pw-shop-address-form-grid-2{grid-template-columns:1fr 1fr}}
html[data-pw-edit-device="mobile"] .pw-shop-address-form-grid-2,html[data-pw-scene-lock="mobile"] .pw-shop-address-form-grid-2{grid-template-columns:1fr}
html[data-pw-edit-device="mobile"] .pw-shop-address-modal,html[data-pw-scene-lock="mobile"] .pw-shop-address-modal{align-items:flex-end;padding:0}
html[data-pw-edit-device="mobile"] .pw-shop-address-modal-card,html[data-pw-scene-lock="mobile"] .pw-shop-address-modal-card{width:100%;border-radius:16px 16px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom,0px))}
html[data-pw-edit-device="tablet"] .pw-shop-address-form-grid-2,html[data-pw-scene-lock="tablet"] .pw-shop-address-form-grid-2,html[data-pw-edit-device="laptop"] .pw-shop-address-form-grid-2,html[data-pw-scene-lock="laptop"] .pw-shop-address-form-grid-2,html[data-pw-edit-device="desktop"] .pw-shop-address-form-grid-2,html[data-pw-scene-lock="desktop"] .pw-shop-address-form-grid-2{grid-template-columns:1fr 1fr}
html[data-pw-edit-device="tablet"] .pw-shop-address-modal,html[data-pw-scene-lock="tablet"] .pw-shop-address-modal,html[data-pw-edit-device="laptop"] .pw-shop-address-modal,html[data-pw-scene-lock="laptop"] .pw-shop-address-modal,html[data-pw-edit-device="desktop"] .pw-shop-address-modal,html[data-pw-scene-lock="desktop"] .pw-shop-address-modal{align-items:center;padding:24px}
html[data-pw-edit-device="tablet"] .pw-shop-address-modal-card,html[data-pw-scene-lock="tablet"] .pw-shop-address-modal-card{width:min(640px,94vw);border-radius:16px;padding:24px}
html[data-pw-edit-device="laptop"] .pw-shop-address-modal-card,html[data-pw-scene-lock="laptop"] .pw-shop-address-modal-card,html[data-pw-edit-device="desktop"] .pw-shop-address-modal-card,html[data-pw-scene-lock="desktop"] .pw-shop-address-modal-card{width:min(760px,92vw);border-radius:16px;padding:32px}
.pw-shop-address-pick{display:grid;gap:10px;margin:0 0 16px;min-width:0;max-width:100%}
.pw-shop-address-pick-item{display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid var(--pw-border);border-radius:12px;background:#fff;cursor:pointer;min-width:0;max-width:100%}
.pw-shop-address-pick-item>span{min-width:0;overflow-wrap:anywhere;word-break:break-word}
.pw-shop-address-pick-item.is-on{border-color:var(--pw-primary);box-shadow:0 0 0 1px var(--pw-primary)}
.pw-shop-address-delete-btn{background:#dc2626;color:#fff}
.pw-shop-icon-btn{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:44px;min-height:40px;border-radius:10px;border:none;background:transparent;color:#374151;cursor:pointer;position:relative;font-weight:700;font-size:var(--pw-chrome-label,13px);line-height:1.1;padding:4px 6px;text-decoration:none}
.pw-icon-btn{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;position:relative;text-decoration:none;color:inherit}
${PW_CHROME_TOKEN_VARS_CSS}
${PARTNER_SHOP_CHROME_FLOAT_CSS}
.pw-chrome-icon-wrap{position:relative;display:inline-flex;align-items:center;justify-content:center;width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};flex-shrink:0;overflow:visible}
${PW_CHROME_TEXT_ONLY_HIDE_ICON_CSS}
${PW_CHROME_ICON_ONLY_HIDE_LABEL_CSS}
.pw-shop-header-actions .pw-chrome-icon-only,[data-pw-chrome-btn="chat"].pw-chrome-icon-only,[data-pw-chrome-btn="chat-zalo"].pw-chrome-icon-only,[data-pw-chrome-btn="chat-facebook"].pw-chrome-icon-only{width:auto;height:auto;min-width:0;min-height:0;padding:var(--pw-chrome-pad-y,4px) var(--pw-chrome-pad-x,4px);border-radius:999px;flex-direction:row}
.pw-shop-header-actions .pw-chrome-icon-square,[data-pw-chrome-btn="chat"].pw-chrome-icon-square,[data-pw-chrome-btn="chat-zalo"].pw-chrome-icon-square,[data-pw-chrome-btn="chat-facebook"].pw-chrome-icon-square{border-radius:10px}
.pw-chrome-icon-square .pw-chrome-icon-wrap,.pw-chrome-icon-square .pw-chrome-chat-logo{border-radius:8px}
.pw-shop-header-actions .pw-chrome-icon-circle,[data-pw-chrome-btn="chat"].pw-chrome-icon-circle,[data-pw-chrome-btn="chat-zalo"].pw-chrome-icon-circle,[data-pw-chrome-btn="chat-facebook"].pw-chrome-icon-circle,[data-pw-chrome-btn="topup"].pw-chrome-icon-circle{border-radius:999px}
.pw-chrome-icon-circle .pw-chrome-icon-wrap,.pw-chrome-icon-circle .pw-chrome-chat-logo{border-radius:999px}
.pw-chrome-has-label{flex-direction:column;gap:2px}
.pw-header-actions .pw-chrome-has-label:not(.pw-chrome-label-below):not([data-pw-chrome-style="icon-label-below"]),.pw-shop-header-actions .pw-chrome-has-label:not(.pw-chrome-label-below):not([data-pw-chrome-style="icon-label-below"]),.pw-header-actions .pw-chrome-link,.pw-shop-header-actions .pw-chrome-link,[data-pw-chrome-added].pw-chrome-has-label:not(.pw-chrome-label-below):not([data-pw-chrome-style="icon-label-below"]),[data-pw-chrome-added].pw-chrome-link{flex-direction:row;gap:var(--pw-chrome-gap,6px);min-height:${PW_CHROME_BTN_MIN_H};padding:var(--pw-chrome-pad-y,4px) var(--pw-chrome-pad-x,12px);border-radius:999px;font-size:var(--pw-chrome-label,13px)}
.pw-chrome-label-below,[data-pw-chrome-style="icon-label-below"],[data-pw-chrome-added].pw-chrome-label-below{flex-direction:column;align-items:center;justify-content:center;padding:var(--pw-chrome-pad-y,4px) 6px;border-radius:10px}
.pw-chrome-label-left,[data-pw-chrome-style="icon-label-left"],[data-pw-chrome-added].pw-chrome-label-left{flex-direction:row;align-items:center;justify-content:center}
[data-pw-chrome-btn="chat"] .pw-chrome-icon-wrap,[data-pw-chrome-btn="chat-zalo"] .pw-chrome-icon-wrap,[data-pw-chrome-btn="chat-facebook"] .pw-chrome-icon-wrap{overflow:hidden;border-radius:999px}
.pw-chrome-icon-wrap .pw-chrome-chat-logo{width:100%;height:100%;object-fit:cover;border-radius:999px}
.pw-chrome-has-label .pw-shop-icon-label,.pw-chrome-has-label .pw-chrome-btn-label{display:block;max-width:none;overflow:visible;text-overflow:unset;white-space:nowrap}
.pw-icon-btn svg,.pw-shop-icon-btn svg,.pw-shop-header-actions>a>svg,.pw-header-actions>a>svg{width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};max-width:${PW_CHROME_W_VAR};max-height:${PW_CHROME_H_VAR};flex-shrink:0;display:block;stroke:currentColor;fill:none}
.pw-chrome-icon-wrap svg,[data-pw-chrome-btn] svg,[data-pw-chrome-added] svg{width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};max-width:${PW_CHROME_W_VAR};max-height:${PW_CHROME_H_VAR};flex-shrink:0;display:block}
.pw-shop-icon-label{max-width:none;overflow:visible;text-overflow:unset;white-space:nowrap}
.pw-shop-cart-badge{position:absolute;top:0;right:2px;min-width:16px;height:16px;border-radius:999px;background:var(--pw-primary);color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px}
.pw-cart-badge[hidden],.pw-shop-cart-badge[hidden],[data-pw-chrome-badge][hidden]{display:none!important}
.pw-shop-nav-row{display:none;justify-content:center;align-items:center;gap:22px;flex-wrap:nowrap;overflow:visible;padding:0 24px 14px;max-width:var(--pw-content);margin:0 auto;position:relative}
.pw-shop-nav-row a,.pw-shop-nav-row button{font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#374151;background:none;border:none;cursor:pointer;padding:0;white-space:nowrap;flex:0 0 auto;transition:color .15s ease}
.pw-shop-nav-row a.is-sale,.pw-shop-nav-row a.pw-nav-sale{color:#374151}
.pw-shop-nav-row>a:hover,.pw-shop-nav-row .pw-nav-row-scroll>a:hover,.pw-shop-nav-row .pw-nav-pill>a:hover,.pw-shop-nav-row .pw-nav-pill>button:hover,.pw-shop-nav-row .pw-nav-pill:hover>a{color:#374151}
.pw-shop-nav-row .pw-nav-flyout-bar a:hover{color:var(--pw-primary)}
.pw-shop-main{max-width:var(--pw-content);margin:0 auto;padding:20px var(--pw-page-gutter,16px) 40px}
.pw-shop-main h1{font-size:clamp(1.35rem,2.2vw,1.75rem);font-weight:700;letter-spacing:0;margin:0 0 8px;line-height:1.25;color:var(--pw-text)}
.pw-shop-info h1{margin:0 0 16px;font-size:clamp(1.4rem,2.5vw,1.8rem);font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--pw-primary)}
.pw-shop-info p{margin:0 0 12px;color:var(--pw-text);max-width:720px}
.pw-shop-info ul{margin:0 0 16px;padding-left:1.2rem;color:var(--pw-muted)}
.pw-shop-info details{border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin-bottom:10px;background:#fff}
.pw-shop-info summary{font-weight:700;cursor:pointer}
.pw-pdp-share-frame{position:relative;display:block}
.pw-pdp-share-icon{position:absolute;left:12px;bottom:12px;z-index:3;width:32px;height:32px;padding:0;border:0;border-radius:999px;background:rgba(255,255,255,.88);color:#374151;display:grid;place-items:center;box-shadow:0 1px 4px rgba(15,23,42,.16);cursor:pointer}
.pw-pdp-share-row{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;margin:8px 0}
.pw-pdp-share-btn{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--pw-border,#e5e7eb);background:#fff;color:#374151;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer}
.pw-pdp-share-btn.is-share{border-color:color-mix(in srgb,var(--pw-primary) 35%,#fff);background:color-mix(in srgb,var(--pw-primary) 10%,#fff);color:var(--pw-primary)}
.pw-pdp-share-line{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pw-shop-breadcrumb{font-size:13px;color:#6b7280;margin-bottom:14px}
.pw-shop-breadcrumb a{color:#6b7280;text-decoration:none}
.pw-shop-breadcrumb a:hover{color:var(--pw-primary);text-decoration:underline}
html[data-pw-edit-device="mobile"] [data-pw-pdp-slot="breadcrumb"],html[data-pw-scene-lock="mobile"] [data-pw-pdp-slot="breadcrumb"],[data-pw-inline-visual-root][data-pw-edit-device="mobile"] [data-pw-pdp-slot="breadcrumb"],[data-pw-visual-device="mobile"] [data-pw-pdp-slot="breadcrumb"],html[data-pw-edit-device="mobile"][data-pw-page="product"] [data-pw-region="breadcrumb"],html[data-pw-scene-lock="mobile"][data-pw-page="product"] [data-pw-region="breadcrumb"],html[data-pw-edit-device="mobile"] [data-pw-page="product"] [data-pw-region="breadcrumb"],html[data-pw-scene-lock="mobile"] [data-pw-page="product"] [data-pw-region="breadcrumb"],[data-pw-inline-visual-root][data-pw-edit-device="mobile"][data-pw-page="product"] [data-pw-region="breadcrumb"]{display:none!important}
@media (max-width:767px){html:not([data-pw-edit-device="tablet"]):not([data-pw-edit-device="laptop"]):not([data-pw-edit-device="desktop"]):not([data-pw-scene-lock="tablet"]):not([data-pw-scene-lock="laptop"]):not([data-pw-scene-lock="desktop"]) [data-pw-pdp-slot="breadcrumb"],html:not([data-pw-edit-device="tablet"]):not([data-pw-edit-device="laptop"]):not([data-pw-edit-device="desktop"]):not([data-pw-scene-lock="tablet"]):not([data-pw-scene-lock="laptop"]):not([data-pw-scene-lock="desktop"])[data-pw-page="product"] [data-pw-region="breadcrumb"],html:not([data-pw-edit-device="tablet"]):not([data-pw-edit-device="laptop"]):not([data-pw-edit-device="desktop"]):not([data-pw-scene-lock="tablet"]):not([data-pw-scene-lock="laptop"]):not([data-pw-scene-lock="desktop"]) [data-pw-page="product"] [data-pw-region="breadcrumb"]{display:none!important}}
.pw-shop-category-banner{position:relative;border-radius:14px;overflow:hidden;margin-bottom:16px;min-height:140px;display:flex;align-items:flex-end;background:#f3f4f6}
.pw-shop-category-banner img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pw-shop-category-banner h1{position:relative;margin:0;padding:20px;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.55);font-size:clamp(1.35rem,2.2vw,1.75rem);font-weight:700}
.pw-shop-category-tiles{display:none!important}
html[data-pw-listing-category="1"] [data-pw-featured-categories],
html[data-pw-listing-category="1"] [data-pw-grid-kind="featured-categories"],
html[data-pw-listing-category="1"] .pw-featured-cat,
html[data-pw-listing-category="1"] section.pw-categories,
html[data-pw-listing-category="1"] [data-pw-region="categories"],
html[data-pw-listing-category="1"] .pw-shop-category-hub,
.pw-shop[data-pw-listing-category="1"] [data-pw-featured-categories],
.pw-shop[data-pw-listing-category="1"] .pw-featured-cat,
.pw-shop[data-pw-listing-category="1"] section.pw-categories,
.pw-shop[data-pw-listing-category="1"] [data-pw-region="categories"],
.pw-shop[data-pw-listing-category="1"] .pw-shop-category-hub,
[data-pw-inline-visual-root][data-pw-listing-category="1"] [data-pw-featured-categories],
[data-pw-inline-visual-root][data-pw-listing-category="1"] .pw-featured-cat,
[data-pw-inline-visual-root][data-pw-listing-category="1"] [data-pw-region="categories"],
[data-pw-inline-visual-root][data-pw-listing-category="1"] .pw-shop-category-hub{display:none!important}
.pw-shop-category-tile{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 10px;border:1px solid var(--pw-border,#f3f4f6);border-radius:12px;background:var(--pw-surface,#fff);text-decoration:none;box-shadow:0 2px 8px rgba(15,23,42,.05)}
.pw-shop-category-tile:hover{border-color:var(--pw-primary)}
.pw-shop-category-tile img{width:64px;height:64px;border-radius:50%;object-fit:cover}
.pw-shop-category-tile-placeholder{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,var(--pw-primary),#f3f4f6)}
.pw-shop-category-tile-name{font-size:13px;font-weight:600;color:var(--pw-text);text-align:center}
.pw-shop-category-tile-count{font-size:11px;color:#6b7280}
.pw-shop-grid{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch}
@media(min-width:768px){.pw-shop-grid{gap:14px;grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:1280px){.pw-shop-grid{gap:18px;grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(min-width:1440px){.pw-shop-grid{grid-template-columns:repeat(5,minmax(0,1fr))}}
.pw-shop-card{display:flex;flex-direction:column;height:100%;border:1px solid var(--pw-border,#f3f4f6);border-radius:10px;overflow:hidden;background:var(--pw-surface,#fff);box-shadow:0 4px 14px rgba(15,23,42,.06)}
.pw-shop-card img{width:100%;aspect-ratio:1;object-fit:cover}
.pw-shop-card-body{padding:8px;display:flex;flex-direction:column;flex:1 1 auto;gap:4px}
.pw-shop-card-body h3,.pw-shop-card [data-pw-el="card-name"]{margin:0;font-size:12px;font-weight:500;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word;min-height:2rem;max-height:2rem}
.pw-shop-card-body > .pw-shop-btn,.pw-shop-card-body > [data-pw-el="card-buy"]{display:none!important}
.pw-shop-price{font-weight:800;color:var(--pw-primary)}
.pw-shop-btn{display:inline-flex;align-items:center;justify-content:center;padding:11px 20px;border-radius:8px;border:none;background:var(--pw-primary);color:#fff;font-weight:700;cursor:pointer;text-decoration:none;font-size:14px;line-height:1.35;letter-spacing:0;text-transform:none;font-family:inherit}
.pw-shop-btn:disabled{opacity:.45;cursor:not-allowed;filter:saturate(.75)}
.pw-shop-btn-outline{background:#fff;color:var(--pw-primary);border:2px solid var(--pw-primary)}
.pw-shop-btn-cart{background:var(--pw-cart);color:#fff;border:none}
.pw-shop-btn-buy{background:var(--pw-buy);color:#fff;border:none}
.pw-shop-deposit{max-width:none;margin:0;background:var(--pw-bg,#fff);border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;overflow:hidden;box-shadow:0 2px 10px rgba(15,23,42,.04)}
.pw-shop-deposit-head{background:linear-gradient(90deg,var(--pw-primary),var(--pw-accent));color:#fff;padding:14px 16px}
.pw-shop-deposit .pw-shop-order-product{padding:12px 16px 0}
.pw-shop-deposit-head h1{margin:0;font-size:18px;font-weight:800}
.pw-shop-deposit-head p{margin:4px 0 0;font-size:13px;opacity:.92}
.pw-shop-deposit-money{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--pw-surface,#f8fafc);border-bottom:1px solid var(--pw-border,#e5e7eb)}
.pw-shop-deposit-money>div:not(.pw-shop-deposit-level){padding:10px 10px;text-align:center;border-right:1px solid var(--pw-border,#e5e7eb)}
@media(min-width:900px){.pw-shop-deposit-money>div:not(.pw-shop-deposit-level){padding:12px 14px;text-align:left}}
.pw-shop-deposit-money>div:nth-child(3){border-right:none}
.pw-shop-deposit-money .k{margin:0;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--pw-muted,#6b7280)}
.pw-shop-deposit-money .v{margin:2px 0 0;font-size:18px;font-weight:800;color:var(--pw-text,#111);font-variant-numeric:tabular-nums}
.pw-shop-deposit-money .need{background:color-mix(in srgb, var(--pw-buy) 10%, #fff)}
.pw-shop-deposit-money .need .v{color:var(--pw-buy)}
.pw-shop-deposit-money-hint{margin:2px 0 0;font-size:11px;line-height:1.3;color:var(--pw-muted,#6b7280)}
.pw-shop-deposit-level{grid-column:1/-1;padding:10px 16px;text-align:left;background:var(--pw-bg,#fff);border-top:1px solid var(--pw-border,#e5e7eb);border-right:none}
.pw-shop-deposit-reassure{padding:10px 12px 12px;background:#fff;border-bottom:1px solid var(--pw-border,#e5e7eb)}
.pw-shop-deposit-reassure-card{border-radius:12px;border:1px solid color-mix(in srgb,var(--pw-buy) 22%,#fff);background:linear-gradient(180deg,color-mix(in srgb,var(--pw-buy) 9%,#fff),#fff);padding:10px 12px 12px}
.pw-shop-deposit-reassure-note{margin:8px 0 0;font-size:11px;line-height:1.4;color:var(--pw-muted,#6b7280)}
.pw-shop-deposit-reassure-steps{margin-top:10px;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--pw-buy) 18%,#fff)}
.pw-shop-deposit-reassure-kicker{margin:0 0 8px;font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:color-mix(in srgb,var(--pw-buy) 72%,#111)}
.pw-shop-deposit-steps{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:0;padding:0;list-style:none}
.pw-shop-deposit-steps::before{content:'';position:absolute;left:12.5%;right:12.5%;top:11px;height:1px;background:color-mix(in srgb,var(--pw-buy) 28%,#fff)}
.pw-shop-deposit-steps li{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center}
.pw-shop-deposit-steps .n{width:24px;height:24px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;background:#fff;color:var(--pw-buy);box-shadow:0 0 0 1px color-mix(in srgb,var(--pw-buy) 35%,#fff)}
.pw-shop-deposit-steps li.is-now .n{background:var(--pw-buy);color:#fff;box-shadow:none}
.pw-shop-deposit-steps .t{margin-top:4px;font-size:10px;font-weight:700;line-height:1.2;color:var(--pw-text,#111)}
.pw-shop-deposit-steps .d{margin-top:2px;font-size:10px;line-height:1.2;color:var(--pw-muted,#6b7280)}
@media(max-width:639px){.pw-shop-deposit-steps .d{display:none}}
@media(min-width:768px){
  .pw-shop-deposit-reassure{padding:12px 16px}
  .pw-shop-deposit-reassure-card{padding:12px 16px}
  .pw-shop-deposit-reassure-note{font-size:12px}
  .pw-shop-deposit-steps .t{font-size:12px}
}
.pw-shop-deposit-level .lbl{margin:0 0 8px;font-size:14px;font-weight:700}
@media(min-width:900px){.pw-shop-deposit-level{padding:12px 16px}.pw-shop-deposit-opts{flex-direction:row;flex-wrap:wrap;gap:20px 28px}}
.pw-shop-deposit-body{display:grid;grid-template-columns:1fr}
.pw-shop-deposit-pay{order:1}
.pw-shop-deposit-info{order:2}
@media(min-width:900px){.pw-shop-deposit-body{grid-template-columns:5fr 7fr}.pw-shop-deposit-info{order:1}.pw-shop-deposit-pay{order:2}}
.pw-shop-deposit-col,.pw-shop-deposit-pay,.pw-shop-deposit-info{padding:14px 16px;display:grid;gap:12px;align-content:start}
.pw-shop-deposit-box{border:1px solid var(--pw-border,#e5e7eb);border-radius:10px;padding:12px;background:var(--pw-bg,#fff)}
.pw-shop-deposit-box h2,.pw-shop-deposit-box p.lbl{margin:0 0 8px;font-size:14px;font-weight:700}
.pw-shop-deposit-opts{display:flex;flex-wrap:wrap;gap:16px}
.pw-shop-deposit-opts label{display:flex;align-items:center;gap:8px;font-size:14px;cursor:pointer}
.pw-shop-deposit-opts input,.pw-shop-cart-pay-method input,.pw-shop-address-pick input{accent-color:var(--pw-buy)}
.pw-shop-deposit-sepay{margin:0 0 8px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--pw-primary) 12%,#fff);border:1px solid color-mix(in srgb,var(--pw-primary) 28%,#e5e7eb);font-size:12px;font-weight:700;color:var(--pw-text);font-family:ui-monospace,Menlo,monospace;line-height:1.4}
.pw-shop-deposit-instruct{margin:0;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--pw-primary) 12%,#fff);border:1px solid color-mix(in srgb,var(--pw-primary) 28%,#e5e7eb);font-size:12px;line-height:1.45;color:var(--pw-primary)}
.pw-shop-deposit-row{display:flex;justify-content:space-between;gap:12px;font-size:14px;padding:4px 0}
.pw-shop-deposit-row .k{color:var(--pw-muted,#6b7280)}
.pw-shop-deposit-row .v{font-weight:600;text-align:right;word-break:break-all}
.pw-shop-deposit-memo{font-family:ui-monospace,Menlo,monospace;font-weight:800;background:var(--pw-surface,#f3f4f6);border:1px solid var(--pw-border,#e5e7eb);border-radius:8px;padding:10px 12px;word-break:break-all}
.pw-shop-deposit-transfer{margin-top:4px}
.pw-shop-deposit-copy{margin-top:8px}
.pw-shop-deposit-memo-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.pw-shop-deposit-extra{padding:12px 16px;display:grid;gap:10px;border-top:1px solid var(--pw-border,#e5e7eb)}
.pw-shop-deposit-qr{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px}
.pw-shop-deposit-qr > img{width:min(280px,100%);height:auto;border-radius:8px;background:#fff}
.pw-shop-deposit-qr-need{margin:0;font-size:15px;font-weight:800;color:var(--pw-buy);font-variant-numeric:tabular-nums}
.pw-shop-deposit-bank-pay-wrap{width:100%;align-self:stretch;display:flex;justify-content:center}
.pw-shop-deposit-qr-dl,.pw-shop-deposit-bank-pay{display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;width:100%;max-width:280px;min-height:44px}
.pw-shop-deposit-bank-pay{margin:0;padding:10px 16px;border:none;border-radius:12px;background:var(--pw-buy);color:#fff;font:inherit;font-weight:700;font-size:14px;line-height:1.3;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.pw-shop-deposit-bank-pay:hover{filter:brightness(.96)}
.pw-shop-deposit-bank-pay:focus-visible{outline:2px solid var(--pw-buy);outline-offset:2px}
.pw-shop-deposit-bank-pay svg,.pw-shop-deposit-qr-dl svg,.pw-shop-deposit-zalo svg,.pw-shop-deposit-why-toggle svg{width:16px!important;height:16px!important;max-width:16px!important;max-height:16px!important;flex-shrink:0}
.pw-shop-deposit-qr-note{margin:0;width:100%;max-width:280px;text-align:center;font-size:11px;line-height:1.4;color:var(--pw-muted,#6b7280)}
.pw-shop-deposit-qr-actions{display:flex;width:100%;max-width:280px;gap:8px;align-items:stretch}
.pw-shop-deposit-qr-actions .pw-shop-deposit-qr-dl{flex:1 1 auto;width:auto;max-width:none;min-width:0}
.pw-shop-deposit-zalo{display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid #0068FF;background:#fff;color:#0068FF;font:inherit;font-weight:700;font-size:14px;line-height:1.2;cursor:pointer;flex:0 0 auto;white-space:nowrap}
.pw-shop-deposit-zalo:hover{background:#eff6ff}
.pw-shop-deposit-why-box{width:100%;max-width:280px;border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;background:#fff;text-align:left;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.pw-shop-deposit-why-toggle{display:flex;width:100%;min-height:44px;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border:0;background:#fff;color:#1f2937;font:inherit;font-weight:700;font-size:14px;line-height:1.35;cursor:pointer;text-align:left}
.pw-shop-deposit-why-toggle:hover{background:#f9fafb}
.pw-shop-deposit-why-box.is-open .pw-shop-deposit-why-toggle svg{transform:rotate(180deg)}
.pw-shop-deposit-why-panel{display:grid;gap:8px;padding:4px 12px 12px;border-top:1px solid #f3f4f6}
.pw-shop-deposit-why-panel p{margin:0;font-size:12px;line-height:1.45;color:#4b5563;font-weight:400}
.pw-shop-deposit-why-panel a{font-size:12px;font-weight:700;color:var(--pw-primary);text-decoration:underline}
.pw-shop-deposit-back{display:flex;justify-content:center;padding:12px 16px;border-top:1px solid var(--pw-border,#f3f4f6);background:var(--pw-surface,#f9fafb)}
.pw-shop-deposit-back a{font-size:14px;color:var(--pw-muted,#6b7280);text-underline-offset:2px}
.pw-shop-deposit-why{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;max-width:280px;border-radius:12px;border:1px solid #d1d5db;background:#fff;color:#1f2937;font-weight:700;font-size:14px;line-height:1.35;padding:10px 16px;text-decoration:none;box-shadow:0 1px 2px rgba(0,0,0,.05);text-align:center}
.pw-shop-deposit-why:hover{background:#f9fafb}
.pw-shop-deposit-why:focus-visible{outline:2px solid #9ca3af;outline-offset:2px}
.pw-shop-why-deposit{max-width:42rem;margin:0 auto;padding:16px 12px 32px}
@media(min-width:640px){.pw-shop-why-deposit{padding:32px 16px}}
.pw-shop-why-card{overflow:hidden;border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;background:#fff;box-shadow:0 4px 14px rgba(15,23,42,.08)}
.pw-shop-why-head{background:linear-gradient(90deg,var(--pw-primary),var(--pw-accent));color:#fff;padding:16px}
@media(min-width:768px){.pw-shop-why-head{padding:16px 24px}}
.pw-shop-why-head h1{margin:0;font-size:18px;font-weight:800;line-height:1.25}
@media(min-width:768px){.pw-shop-why-head h1{font-size:20px}}
.pw-shop-why-head p{margin:4px 0 0;font-size:14px;line-height:1.45}
.pw-shop-why-body{padding:16px;display:grid;gap:16px;font-size:14px;line-height:1.65;color:#374151}
@media(min-width:768px){.pw-shop-why-body{padding:20px 24px}}
.pw-shop-why-body h2{margin:0;font-size:14px;font-weight:700;color:#111827}
.pw-shop-why-body p{margin:4px 0 0}
.pw-shop-why-note{border:1px solid #fde68a;background:#fffbeb;border-radius:8px;padding:12px}
.pw-shop-why-foot{border-top:1px solid var(--pw-border,#f3f4f6);background:var(--pw-surface,#f9fafb);padding:16px;display:grid;gap:8px}
@media(min-width:768px){.pw-shop-why-foot{padding:16px 24px}}
.pw-shop-why-foot .pw-shop-btn{width:100%;padding:12px 16px;border-radius:12px}
.pw-shop-why-zalo{background:#0068FF;color:#fff;border:none}
.pw-shop-why-zalo:hover{background:#0057d6}
.pw-shop-why-hours,.pw-shop-why-guide{margin:0;text-align:center;font-size:12px;line-height:1.45;color:#6b7280}
.pw-shop-why-guide a{font-weight:600;color:var(--pw-primary);text-decoration:underline}
.pw-shop-why-toast{display:grid;gap:2px;margin:0;padding:12px 14px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;font-size:14px;color:#111827;text-align:left}
.pw-shop-why-toast strong{font-weight:700}
.pw-shop-deposit-spin{display:inline-block;width:14px;height:14px;border:2px solid var(--pw-border,#d1d5db);border-top-color:var(--pw-primary);border-radius:999px;animation:pw-shop-spin .7s linear infinite}
@keyframes pw-shop-spin{to{transform:rotate(360deg)}}
.pw-shop-deposit-qr-modal{position:fixed;inset:0;z-index:120;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.6);padding:16px}
@media(min-width:640px){.pw-shop-deposit-qr-modal{align-items:center}}
.pw-shop-deposit-qr-modal-card{width:100%;max-width:24rem;border-radius:16px;background:#fff;padding:16px;box-shadow:0 20px 40px rgba(0,0,0,.18);display:grid;gap:12px}
.pw-shop-deposit-qr-modal-card h2{margin:0;text-align:center;font-size:16px;color:#111827}
.pw-shop-deposit-qr-modal-card p{margin:0;text-align:center;font-size:14px;line-height:1.45;color:#4b5563}
.pw-shop-deposit-qr-modal-img{display:flex;justify-content:center;border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;background:var(--pw-surface,#f9fafb);padding:12px}
.pw-shop-deposit-qr-modal-img img{width:min(100%,280px);height:auto}
.pw-shop-deposit-hint{margin:0;font-size:12px;line-height:1.45;color:var(--pw-muted,#6b7280)}
.pw-shop-deposit-success-head{background:linear-gradient(90deg,var(--pw-primary),var(--pw-accent));color:#fff;padding:20px 16px;display:flex;gap:12px;align-items:flex-start}
.pw-shop-deposit-success-head .mark{flex-shrink:0;width:40px!important;height:40px!important;max-width:40px!important;overflow:hidden;border-radius:999px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center}
.pw-shop-deposit-success-head .mark svg{width:22px!important;height:22px!important;max-width:22px!important;max-height:22px!important}
.pw-shop-deposit-success-body{padding:16px;display:grid;gap:12px}
.pw-shop-deposit-success-card{border:1px solid color-mix(in srgb, var(--pw-primary) 25%, #e5e7eb);background:var(--pw-surface,#f0fdf4);border-radius:10px;padding:14px;font-size:14px}
.pw-shop-deposit-gcr{border:1px solid var(--pw-border,#e5e7eb);background:var(--pw-surface,#f8fafc);border-radius:10px;padding:14px;font-size:14px}
.pw-shop-deposit-actions{display:flex;flex-wrap:wrap;gap:8px;padding-top:4px}
.pw-shop-deposit-toast{margin:0 0 12px;padding:12px 14px;border-radius:10px;background:var(--pw-surface,#ecfdf5);border:1px solid color-mix(in srgb, var(--pw-primary) 30%, #e5e7eb);font-size:14px}
.pw-shop-deposit-center{min-height:40vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:12px;padding:24px}
.pw-btn-outline{background:transparent;border-radius:12px;border-style:solid;border-width:2px}
.pw-shop-auth-panel{margin-top:16px;padding:20px;border:1px solid #d1d5db;border-radius:12px;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.05);max-width:480px}
.pw-shop-auth-panel .pw-shop-btn{width:100%;padding:12px 18px}
.pw-shop-auth-panel-intro{margin:0 0 16px;font-size:15px;font-weight:600;color:var(--pw-text);line-height:1.45}
.pw-shop-auth-panel-hint{margin:8px 0 0;font-size:14px;line-height:1.5;color:#4b5563}
.pw-shop-auth-panel-divider{margin:16px 0 12px;font-size:14px;line-height:1.5;color:#4b5563}
.pw-shop-auth-panel-check{display:flex;align-items:flex-start;gap:8px;font-size:14px;line-height:1.45;color:#4b5563;font-weight:500}
.pw-shop-auth-panel-check input{margin-top:3px;flex-shrink:0}
.pw-shop-auth-panel form{display:grid;gap:12px}
.pw-shop-auth-panel-welcome{margin:0 0 4px;font-size:15px;font-weight:700;color:var(--pw-text)}
.pw-shop-btn-google{display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:11px 18px;border:1px solid #d1d5db;border-radius:8px;background:#fff;color:#374151;font-weight:600;font-size:14px;cursor:pointer;font-family:inherit;text-decoration:none}
.pw-shop-btn-google:hover:not(:disabled):not([aria-disabled="true"]){background:#f9fafb;border-color:#9ca3af}
.pw-shop-btn-google:disabled,.pw-shop-btn-google[aria-disabled="true"]{opacity:.45;cursor:not-allowed;pointer-events:none}
.pw-shop-auth-divider{display:flex;align-items:center;gap:12px;margin:4px 0;color:#6b7280;font-size:13px}
.pw-shop-auth-divider::before,.pw-shop-auth-divider::after{content:'';flex:1;height:1px;background:#e5e7eb}
.pw-shop-btn-send-otp{width:100%;background:#fff!important;color:#374151!important;border:1px solid #d1d5db!important;font-weight:600}
.pw-shop-btn-send-otp:hover:not(:disabled){background:#f9fafb!important;border-color:#9ca3af!important;color:#111827!important}
.pw-shop-product-layout{display:grid;gap:24px;grid-template-columns:1fr;align-items:start}
@media(min-width:768px){
  .pw-shop-product-layout{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .pw-shop-product-layout>[data-pw-region="gallery"],.pw-shop-product-layout>.pw-shop-product-gallery,.pw-shop-product-layout>.pw-pdp-gallery-desktop{grid-column:1;grid-row:1}
  .pw-shop-product-layout>.pw-shop-pdp-info,.pw-shop-product-layout>[data-pw-region="pdp-info"]{grid-column:2;grid-row:1}
  .pw-shop-product-layout>[data-pw-el="variant"],.pw-shop-product-layout>[data-pw-pdp-option],.pw-shop-product-layout>[data-pw-el="qty"],.pw-shop-product-layout>.pw-pdp-actions,.pw-shop-product-layout>.pw-pdp-total{grid-column:2}
}
.pw-shop-product-img{width:100%;border-radius:12px;aspect-ratio:1;object-fit:cover;background:var(--pw-surface)}
.pw-shop-product-gallery{display:grid;gap:10px}
.pw-shop-product-thumbs{display:flex;flex-wrap:wrap;gap:8px}
.pw-shop-product-thumb{width:64px;height:64px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:var(--pw-surface);cursor:pointer}
.pw-shop-product-thumb.is-active{border-color:var(--pw-primary)}
.pw-shop-product-thumb img{width:100%;height:100%;object-fit:cover;font-size:0;color:transparent}
.pw-pdp-video-thumb{position:relative;background:#111;color:#fff}
.pw-pdp-video-thumb-play{display:grid;place-items:center;width:100%;height:100%;font-size:16px;line-height:1}
.pw-pdp-hero-video{width:100%;aspect-ratio:3/4;background:#111;overflow:hidden}
.pw-pdp-hero-video[hidden]{display:none!important}
.pw-pdp-hero-video-el,.pw-pdp-hero-video iframe,.pw-pdp-hero-video video{width:100%;height:100%;border:0;display:block;object-fit:contain;background:#111}
.pw-pdp-hero-img.pw-pdp-hero-img-hidden,.pw-shop-product-img.pw-pdp-hero-img-hidden{display:none!important}
[data-pw-pdp-img-broken="1"]{display:none!important}
[data-pw-pdp-slot="consult"]{display:none!important}
.pw-pdp-hero{display:none;position:relative;background:var(--pw-surface)}
.pw-pdp-hero-img,.pw-pdp-hero [data-pw-el="main-image"]{width:100%!important;max-width:100%!important;height:auto!important;max-height:none!important;display:block;aspect-ratio:auto!important;object-fit:contain!important;object-position:center;background:var(--pw-surface);cursor:zoom-in;touch-action:pan-y}
.pw-pdp-hero-img,.pw-pdp-hero-video,.pw-pdp-hero [data-pw-el="main-image"]{grid-column:1;grid-row:1}
.pw-pdp-hero-count,.pw-pdp-hero-dots{grid-column:1;grid-row:1}
.pw-pdp-hero-count{position:absolute;top:12px;right:12px;z-index:1;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font-size:11px;font-weight:600;tabular-nums}
.pw-pdp-hero-dots{position:absolute;left:0;right:0;bottom:12px;z-index:1;display:flex;justify-content:center;gap:6px;pointer-events:none}
.pw-pdp-hero-dots span{width:6px;height:6px;border-radius:999px;background:rgba(255,255,255,.5)}
.pw-pdp-hero-dots span.is-active{width:16px;background:#fff}
.pw-pdp-hero-thumbs{grid-column:1;grid-row:2;display:flex;gap:8px;overflow-x:auto;padding:8px 16px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.pw-pdp-hero-thumbs::-webkit-scrollbar{display:none}
.pw-pdp-hero-track{display:flex;grid-column:1;grid-row:1;width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;touch-action:pan-x pan-y;align-items:flex-start}
.pw-pdp-hero-track::-webkit-scrollbar{display:none}
.pw-pdp-hero-slide{flex:0 0 100%;width:100%;min-width:100%;max-width:100%;scroll-snap-align:start;scroll-snap-stop:always}
.pw-pdp-hero-slide-img,.pw-pdp-hero-slide img{width:100%!important;max-width:100%!important;height:auto!important;max-height:none!important;display:block;aspect-ratio:auto!important;object-fit:contain!important;object-position:center;background:var(--pw-surface);touch-action:pan-x pan-y}
.pw-pdp-hero-slide[data-pw-hero-kind="video"]{align-self:stretch;position:relative;overflow:hidden;min-height:0;height:auto}
.pw-pdp-hero-slide[data-pw-hero-kind="video"] iframe,.pw-pdp-hero-slide[data-pw-hero-kind="video"] video,.pw-pdp-hero-slide[data-pw-hero-kind="video"] .pw-pdp-hero-video{position:absolute;inset:0;width:100%!important;height:100%!important;max-height:100%!important;aspect-ratio:auto!important;display:block;border:0;background:#111;object-fit:contain;touch-action:pan-x pan-y}
.pw-pdp-hero-track .pw-pdp-hero-img{touch-action:pan-x pan-y;height:auto!important;aspect-ratio:auto!important;object-fit:contain!important}
.pw-pdp-hero:has([data-pw-pdp-hero-track])>img.pw-pdp-hero-img,.pw-pdp-hero:has([data-pw-pdp-hero-track])>[data-pw-el="main-image"],.pw-pdp-hero:has([data-pw-pdp-hero-track])>.pw-pdp-share-frame>img,.pw-pdp-hero:has([data-pw-pdp-hero-track])>[data-pw-pdp-hero-video]{display:none!important}
.pw-pdp-hero:has([data-pw-pdp-hero-track])>.pw-pdp-share-frame{grid-column:1;grid-row:1;position:relative;z-index:2;height:0;align-self:end;pointer-events:none}
.pw-pdp-hero:has([data-pw-pdp-hero-track]) .pw-pdp-share-icon{pointer-events:auto}
.pw-pdp-title{margin:0;font-size:1.05rem;font-weight:800;letter-spacing:.01em;line-height:1.35;color:var(--pw-text);text-transform:none}
@media(min-width:768px){.pw-pdp-title{font-size:1.25rem}}
.pw-pdp-brand{margin:6px 0 0;font-size:14px;color:var(--pw-muted)}
.pw-pdp-sku{margin:8px 0 0;font-size:12px;color:var(--pw-muted)}
.pw-pdp-sku strong{color:var(--pw-text);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:600}
.pw-pdp-stats{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:10px 0 0;font-size:13px;color:var(--pw-muted)}
.pw-pdp-stats strong{color:var(--pw-text)}
.pw-pdp-stats-dot{color:var(--pw-border);font-weight:700}
.pw-pdp-star{color:#f59e0b}
.pw-pdp-price-card{margin-top:14px;padding:14px;border-radius:16px;border:1px solid color-mix(in srgb,var(--pw-primary) 18%,var(--pw-border));background:color-mix(in srgb,var(--pw-primary) 8%,#fff)}
.pw-pdp-price-card .pw-shop-price{margin:0;font-size:1.45rem;line-height:1.2}
.pw-pdp-merchant-facts{margin:10px 0 0;font-size:13px;line-height:1.45;color:var(--pw-muted)}
.pw-pdp-merchant-facts p{margin:0 0 6px}
.pw-pdp-merchant-facts a{color:var(--pw-primary);font-weight:600}
.pw-pdp-compare{margin-left:8px;text-decoration:line-through;font-size:1rem;font-weight:600;color:var(--pw-muted)}
.pw-pdp-save{margin:6px 0 0;font-size:12px;font-weight:700;color:#059669}
.pw-pdp-policy{margin-top:14px;padding-top:14px;border-top:1px solid var(--pw-border);font-size:12px;line-height:1.6;color:var(--pw-text)}
.pw-pdp-policy a{color:var(--pw-primary);font-weight:700}
.pw-pdp-policy a:hover{text-decoration:underline}
.pw-pdp-notes{margin:12px 0 0;padding:0 0 0 1.1rem;font-size:12px;color:var(--pw-muted);display:grid;gap:4px}
.pw-pdp-pills{display:flex;flex-wrap:wrap;gap:8px}
.pw-pdp-pill{min-width:44px;min-height:36px;padding:6px 12px;border:1px solid var(--pw-border);border-radius:8px;background:#fff;color:var(--pw-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.pw-pdp-pill.is-active{border-color:var(--pw-primary);color:var(--pw-primary);background:var(--pw-surface);box-shadow:0 0 0 1px var(--pw-primary)}
.pw-pdp-color{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 8px 3px 3px;border-radius:10px;text-align:left}
.pw-pdp-color img{width:44px;height:44px;object-fit:cover;border-radius:6px;display:block;flex:0 0 auto}
.pw-pdp-color-name{font-size:12px;font-weight:600;line-height:1.25;white-space:nowrap}
.pw-pdp-qty{display:flex;align-items:center;gap:8px}
.pw-pdp-qty button{width:32px;height:32px;border:1px solid var(--pw-border);border-radius:8px;background:#fff;color:var(--pw-text);font-size:16px;cursor:pointer}
.pw-pdp-qty button:hover{background:var(--pw-surface)}
.pw-pdp-qty span{min-width:40px;text-align:center;font-weight:700}
.pw-pdp-total,.pw-pdp-notes,.pw-shop-pdp-info>.pw-pdp-policy,.pw-shop-product-layout>.pw-pdp-policy{display:none!important}
.pw-pdp-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.pw-pdp-actions [data-pw-chrome-btn],.pw-pdp-actions .pw-shop-btn{position:relative!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;transform:none!important}
.pw-pdp-actions-inline{display:none}
@media(min-width:768px){.pw-pdp-actions-inline{display:flex}}
html[data-pw-edit-device="desktop"] .pw-shop-product-layout,html[data-pw-edit-device="laptop"] .pw-shop-product-layout,html[data-pw-edit-device="tablet"] .pw-shop-product-layout,html[data-pw-scene-lock="desktop"] .pw-shop-product-layout,html[data-pw-scene-lock="laptop"] .pw-shop-product-layout,html[data-pw-scene-lock="tablet"] .pw-shop-product-layout{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
html[data-pw-edit-device="desktop"] .pw-shop-product-layout>[data-pw-region="gallery"],html[data-pw-edit-device="laptop"] .pw-shop-product-layout>[data-pw-region="gallery"],html[data-pw-edit-device="tablet"] .pw-shop-product-layout>[data-pw-region="gallery"],html[data-pw-scene-lock="desktop"] .pw-shop-product-layout>[data-pw-region="gallery"],html[data-pw-scene-lock="laptop"] .pw-shop-product-layout>[data-pw-region="gallery"],html[data-pw-scene-lock="tablet"] .pw-shop-product-layout>[data-pw-region="gallery"],html[data-pw-edit-device="desktop"] .pw-shop-product-layout>.pw-shop-product-gallery,html[data-pw-edit-device="laptop"] .pw-shop-product-layout>.pw-shop-product-gallery,html[data-pw-edit-device="tablet"] .pw-shop-product-layout>.pw-shop-product-gallery,html[data-pw-scene-lock="desktop"] .pw-shop-product-layout>.pw-shop-product-gallery,html[data-pw-scene-lock="laptop"] .pw-shop-product-layout>.pw-shop-product-gallery,html[data-pw-scene-lock="tablet"] .pw-shop-product-layout>.pw-shop-product-gallery{grid-column:1;grid-row:1}
html[data-pw-edit-device="desktop"] .pw-shop-product-layout>.pw-shop-pdp-info,html[data-pw-edit-device="laptop"] .pw-shop-product-layout>.pw-shop-pdp-info,html[data-pw-edit-device="tablet"] .pw-shop-product-layout>.pw-shop-pdp-info,html[data-pw-scene-lock="desktop"] .pw-shop-product-layout>.pw-shop-pdp-info,html[data-pw-scene-lock="laptop"] .pw-shop-product-layout>.pw-shop-pdp-info,html[data-pw-scene-lock="tablet"] .pw-shop-product-layout>.pw-shop-pdp-info{grid-column:2;grid-row:1}
html[data-pw-edit-device="desktop"] .pw-shop-product-layout>[data-pw-pdp-option],html[data-pw-edit-device="laptop"] .pw-shop-product-layout>[data-pw-pdp-option],html[data-pw-edit-device="tablet"] .pw-shop-product-layout>[data-pw-pdp-option],html[data-pw-scene-lock="desktop"] .pw-shop-product-layout>[data-pw-pdp-option],html[data-pw-scene-lock="laptop"] .pw-shop-product-layout>[data-pw-pdp-option],html[data-pw-scene-lock="tablet"] .pw-shop-product-layout>[data-pw-pdp-option],html[data-pw-edit-device="desktop"] .pw-shop-product-layout>.pw-pdp-actions,html[data-pw-edit-device="laptop"] .pw-shop-product-layout>.pw-pdp-actions,html[data-pw-edit-device="tablet"] .pw-shop-product-layout>.pw-pdp-actions,html[data-pw-scene-lock="desktop"] .pw-shop-product-layout>.pw-pdp-actions,html[data-pw-scene-lock="laptop"] .pw-shop-product-layout>.pw-pdp-actions,html[data-pw-scene-lock="tablet"] .pw-shop-product-layout>.pw-pdp-actions{grid-column:2}
html[data-pw-edit-device="mobile"] .pw-shop-product-layout,html[data-pw-scene-lock="mobile"] .pw-shop-product-layout{grid-template-columns:1fr}
html[data-pw-edit-device="desktop"] .pw-pdp-actions-inline,html[data-pw-edit-device="laptop"] .pw-pdp-actions-inline,html[data-pw-edit-device="tablet"] .pw-pdp-actions-inline,html[data-pw-scene-lock="desktop"] .pw-pdp-actions-inline,html[data-pw-scene-lock="laptop"] .pw-pdp-actions-inline,html[data-pw-scene-lock="tablet"] .pw-pdp-actions-inline{display:flex}
html[data-pw-edit-device="mobile"] .pw-pdp-actions-inline,html[data-pw-scene-lock="mobile"] .pw-pdp-actions-inline{display:none}
html[data-pw-edit-device="tablet"] .pw-shop-product-layout,html[data-pw-scene-lock="tablet"] .pw-shop-product-layout{grid-template-columns:minmax(0,.88fr) minmax(0,1.12fr);gap:18px}
html[data-pw-edit-device="tablet"] .pw-pdp-gallery-desktop,html[data-pw-scene-lock="tablet"] .pw-pdp-gallery-desktop{min-width:0;align-self:start}
html[data-pw-edit-device="tablet"] .pw-pdp-gallery-desktop .pw-shop-product-img,html[data-pw-edit-device="tablet"] .pw-pdp-gallery-desktop [data-pw-el="main-image"],html[data-pw-scene-lock="tablet"] .pw-pdp-gallery-desktop .pw-shop-product-img,html[data-pw-scene-lock="tablet"] .pw-pdp-gallery-desktop [data-pw-el="main-image"]{max-height:56vh;padding:8px;border:1px solid var(--pw-border);border-radius:14px;background:var(--pw-bg);box-sizing:border-box}
html[data-pw-edit-device="tablet"] .pw-shop-product-thumbs,html[data-pw-scene-lock="tablet"] .pw-shop-product-thumbs{flex-wrap:nowrap;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none}
html[data-pw-edit-device="tablet"] .pw-shop-product-thumbs::-webkit-scrollbar,html[data-pw-scene-lock="tablet"] .pw-shop-product-thumbs::-webkit-scrollbar{display:none}
html[data-pw-edit-device="tablet"] .pw-shop-product-thumb,html[data-pw-scene-lock="tablet"] .pw-shop-product-thumb{flex:0 0 56px;width:56px;height:56px}
html[data-pw-edit-device="tablet"] .pw-shop-pdp-info,html[data-pw-scene-lock="tablet"] .pw-shop-pdp-info{min-width:0;padding:18px;border:1px solid var(--pw-border);border-radius:16px;background:var(--pw-bg);box-shadow:0 6px 20px rgba(15,23,42,.06)}
html[data-pw-edit-device="tablet"] .pw-pdp-title,html[data-pw-scene-lock="tablet"] .pw-pdp-title{font-size:1.15rem;line-height:1.4}
html[data-pw-edit-device="tablet"] .pw-pdp-price-card,html[data-pw-scene-lock="tablet"] .pw-pdp-price-card{margin-top:12px;padding:12px;border-radius:12px}
html[data-pw-edit-device="tablet"] .pw-pdp-actions-inline,html[data-pw-scene-lock="tablet"] .pw-pdp-actions-inline{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
html[data-pw-edit-device="tablet"] .pw-pdp-actions-inline>.pw-shop-btn,html[data-pw-scene-lock="tablet"] .pw-pdp-actions-inline>.pw-shop-btn{width:100%;min-width:0;min-height:44px;padding:9px 8px;font-size:12px;white-space:normal}
html[data-pw-edit-device="tablet"] .pw-pdp-actions-inline>.pw-shop-btn:last-child,html[data-pw-scene-lock="tablet"] .pw-pdp-actions-inline>.pw-shop-btn:last-child{grid-column:1/-1}
html[data-pw-edit-device="tablet"] .pw-shop-product-detail,html[data-pw-scene-lock="tablet"] .pw-shop-product-detail{margin-top:28px;gap:24px}
html[data-pw-edit-device="tablet"] .pw-pdp-tabpanel,html[data-pw-scene-lock="tablet"] .pw-pdp-tabpanel{padding:14px}
html[data-pw-edit-device="laptop"] .pw-shop-product-layout,html[data-pw-scene-lock="laptop"] .pw-shop-product-layout{grid-template-columns:minmax(0,.94fr) minmax(0,1.06fr);gap:32px}
html[data-pw-edit-device="laptop"] .pw-pdp-gallery-desktop,html[data-pw-scene-lock="laptop"] .pw-pdp-gallery-desktop{position:sticky;top:calc(var(--pw-sticky-head,72px) + 16px);min-width:0;align-self:start}
html[data-pw-edit-device="laptop"] .pw-pdp-gallery-desktop .pw-shop-product-img,html[data-pw-edit-device="laptop"] .pw-pdp-gallery-desktop [data-pw-el="main-image"],html[data-pw-scene-lock="laptop"] .pw-pdp-gallery-desktop .pw-shop-product-img,html[data-pw-scene-lock="laptop"] .pw-pdp-gallery-desktop [data-pw-el="main-image"]{max-height:66vh;padding:12px;border:1px solid var(--pw-border);border-radius:16px;background:var(--pw-bg);box-sizing:border-box}
html[data-pw-edit-device="laptop"] .pw-shop-product-thumbs,html[data-pw-scene-lock="laptop"] .pw-shop-product-thumbs{flex-wrap:nowrap;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none}
html[data-pw-edit-device="laptop"] .pw-shop-product-thumbs::-webkit-scrollbar,html[data-pw-scene-lock="laptop"] .pw-shop-product-thumbs::-webkit-scrollbar{display:none}
html[data-pw-edit-device="laptop"] .pw-shop-product-thumb,html[data-pw-scene-lock="laptop"] .pw-shop-product-thumb{flex:0 0 64px}
html[data-pw-edit-device="laptop"] .pw-shop-pdp-info,html[data-pw-scene-lock="laptop"] .pw-shop-pdp-info{min-width:0;padding:24px;border:1px solid var(--pw-border);border-radius:18px;background:var(--pw-bg);box-shadow:0 8px 28px rgba(15,23,42,.07)}
html[data-pw-edit-device="laptop"] .pw-pdp-title,html[data-pw-scene-lock="laptop"] .pw-pdp-title{font-size:1.35rem;line-height:1.35}
html[data-pw-edit-device="laptop"] .pw-pdp-price-card,html[data-pw-scene-lock="laptop"] .pw-pdp-price-card{padding:16px}
html[data-pw-edit-device="laptop"] .pw-pdp-actions-inline,html[data-pw-scene-lock="laptop"] .pw-pdp-actions-inline{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
html[data-pw-edit-device="laptop"] .pw-pdp-actions-inline>.pw-shop-btn,html[data-pw-scene-lock="laptop"] .pw-pdp-actions-inline>.pw-shop-btn{width:100%;min-width:0;min-height:46px;padding:10px 12px;white-space:normal}
html[data-pw-edit-device="laptop"] .pw-pdp-actions-inline>.pw-shop-btn:last-child,html[data-pw-scene-lock="laptop"] .pw-pdp-actions-inline>.pw-shop-btn:last-child{grid-column:1/-1}
html[data-pw-edit-device="laptop"] .pw-shop-product-detail,html[data-pw-scene-lock="laptop"] .pw-shop-product-detail{margin-top:36px;gap:28px}
@media ${pwUnlockedTabletMediaQuery()}{html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-layout{grid-template-columns:minmax(0,.88fr) minmax(0,1.12fr);gap:18px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-gallery-desktop .pw-shop-product-img,html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-gallery-desktop [data-pw-el="main-image"]{max-height:56vh;padding:8px;border:1px solid var(--pw-border);border-radius:14px;background:var(--pw-bg);box-sizing:border-box}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-pdp-info{min-width:0;padding:18px;border:1px solid var(--pw-border);border-radius:16px;background:var(--pw-bg);box-shadow:0 6px 20px rgba(15,23,42,.06)}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-actions-inline{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-actions-inline>.pw-shop-btn{width:100%;min-width:0;min-height:44px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-actions-inline>.pw-shop-btn:last-child{grid-column:1/-1}}
@media(min-width:1280px) and (max-width:1439px){html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-layout{grid-template-columns:minmax(0,.94fr) minmax(0,1.06fr);gap:32px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-gallery-desktop{position:sticky;top:calc(var(--pw-sticky-head,72px) + 16px);align-self:start}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-gallery-desktop .pw-shop-product-img,html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-gallery-desktop [data-pw-el="main-image"]{max-height:66vh;padding:12px;border:1px solid var(--pw-border);border-radius:16px;background:var(--pw-bg);box-sizing:border-box}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-pdp-info{min-width:0;padding:24px;border:1px solid var(--pw-border);border-radius:18px;background:var(--pw-bg);box-shadow:0 8px 28px rgba(15,23,42,.07)}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-actions-inline{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-actions-inline>.pw-shop-btn{width:100%;min-width:0;min-height:46px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-actions-inline>.pw-shop-btn:last-child{grid-column:1/-1}}
@media ${pwUnlockedTabletMediaQuery()}{html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-thumbs{flex-wrap:nowrap;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-thumbs::-webkit-scrollbar{display:none}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-thumb{flex:0 0 56px;width:56px;height:56px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-title{font-size:1.15rem;line-height:1.4}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-price-card{margin-top:12px;padding:12px;border-radius:12px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-detail{margin-top:28px;gap:24px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-tabpanel{padding:14px}}
@media(min-width:1280px) and (max-width:1439px){html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-thumbs{flex-wrap:nowrap;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-thumbs::-webkit-scrollbar{display:none}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-thumb{flex:0 0 64px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-title{font-size:1.35rem;line-height:1.35}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-price-card{padding:16px}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-detail{margin-top:36px;gap:28px}}
.pw-shop-pdp-info>[data-pw-pdp-option]{margin-top:10px!important}
.pw-shop-pdp-info>[data-pw-pdp-option]>p{margin:0 0 6px!important;font-size:12px!important;line-height:1.3}
.pw-shop-pdp-info>.pw-pdp-price-card{margin-top:10px;padding:11px 12px;border-radius:12px}
.pw-shop-pdp-info .pw-pdp-pills{gap:6px}
.pw-shop-pdp-info .pw-pdp-pill{min-width:38px;min-height:32px;padding:5px 10px;font-size:12px;border-radius:7px}
.pw-shop-pdp-info .pw-pdp-color{gap:6px;padding:2px 8px 2px 2px;border-radius:8px}
.pw-shop-pdp-info .pw-pdp-color img{width:38px;height:38px;border-radius:5px}
.pw-shop-pdp-info .pw-pdp-color-name{font-size:11px}
.pw-shop-pdp-info [data-pw-pdp-slot="size-guide"]{display:inline-block!important;margin:6px 0 0!important}
.pw-shop-pdp-info [data-pw-pdp-slot="size-guide"] .pw-shop-btn{min-height:32px;padding:5px 12px!important;font-size:11px!important;border-radius:7px}
.pw-shop-pdp-info>div:has(>.pw-pdp-qty){display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:10px 14px;margin-top:10px!important}
.pw-shop-pdp-info>div:has(>.pw-pdp-qty)>p{margin:0!important;font-size:12px!important}
.pw-shop-pdp-info .pw-pdp-qty{gap:5px}
.pw-shop-pdp-info .pw-pdp-qty button{width:28px;height:28px;border-radius:7px;font-size:14px}
.pw-shop-pdp-info .pw-pdp-qty span{min-width:34px;font-size:13px}
@media(min-width:768px){
  html:not([data-pw-edit-device="mobile"]):not([data-pw-scene-lock="mobile"]) .pw-pdp-actions-inline{display:grid!important;grid-template-columns:minmax(0,1.25fr) minmax(0,1.25fr) repeat(3,minmax(0,1fr))!important;gap:6px!important;margin-top:12px!important}
  html:not([data-pw-edit-device="mobile"]):not([data-pw-scene-lock="mobile"]) .pw-pdp-actions-inline>.pw-shop-btn{grid-column:auto!important;width:100%;min-width:0;min-height:36px!important;padding:6px 5px!important;font-size:10px!important;line-height:1.15;white-space:normal}
  html:not([data-pw-edit-device="mobile"]):not([data-pw-scene-lock="mobile"]) .pw-pdp-actions-inline>.pw-shop-btn:nth-child(-n+2){min-height:36px!important;padding:6px 7px!important;font-size:11px!important}
}
html[data-pw-edit-device="mobile"] .pw-pdp-actions-inline,html[data-pw-scene-lock="mobile"] .pw-pdp-actions-inline{display:none!important}
html[data-pw-edit-device="mobile"] [data-pw-pdp-option="color"],html[data-pw-edit-device="mobile"] [data-pw-pdp-option="size"],html[data-pw-scene-lock="mobile"] [data-pw-pdp-option="color"],html[data-pw-scene-lock="mobile"] [data-pw-pdp-option="size"],[data-pw-inline-visual-root][data-pw-edit-device="mobile"] [data-pw-pdp-option="color"],[data-pw-inline-visual-root][data-pw-edit-device="mobile"] [data-pw-pdp-option="size"],[data-pw-visual-device="mobile"] [data-pw-pdp-option="color"],[data-pw-visual-device="mobile"] [data-pw-pdp-option="size"],html[data-pw-edit-device="mobile"] .pw-shop-pdp-info>div:has(>.pw-pdp-qty),html[data-pw-scene-lock="mobile"] .pw-shop-pdp-info>div:has(>.pw-pdp-qty),[data-pw-inline-visual-root][data-pw-edit-device="mobile"] .pw-shop-pdp-info>div:has(>.pw-pdp-qty),[data-pw-visual-device="mobile"] .pw-shop-pdp-info>div:has(>.pw-pdp-qty){display:none!important}
@media(max-width:767px){html:not([data-pw-edit-device="tablet"]):not([data-pw-edit-device="laptop"]):not([data-pw-edit-device="desktop"]):not([data-pw-scene-lock="tablet"]):not([data-pw-scene-lock="laptop"]):not([data-pw-scene-lock="desktop"]) [data-pw-pdp-option="color"],html:not([data-pw-edit-device="tablet"]):not([data-pw-edit-device="laptop"]):not([data-pw-edit-device="desktop"]):not([data-pw-scene-lock="tablet"]):not([data-pw-scene-lock="laptop"]):not([data-pw-scene-lock="desktop"]) [data-pw-pdp-option="size"],html:not([data-pw-edit-device="tablet"]):not([data-pw-edit-device="laptop"]):not([data-pw-edit-device="desktop"]):not([data-pw-scene-lock="tablet"]):not([data-pw-scene-lock="laptop"]):not([data-pw-scene-lock="desktop"]) .pw-shop-pdp-info>div:has(>.pw-pdp-qty){display:none!important}}
.pw-pdp,.pw-shop-product-layout,.pw-shop-main{max-width:100%;box-sizing:border-box}
.pw-pdp-sticky svg,.pw-pdp-sticky-nav svg{width:${PW_CHROME_W_VAR}!important;height:${PW_CHROME_H_VAR}!important;max-width:${PW_CHROME_W_VAR}!important;max-height:${PW_CHROME_H_VAR}!important;flex-shrink:0;display:block}
.pw-pdp-sticky-nav svg{width:17px!important;height:17px!important;max-width:17px!important;max-height:17px!important;display:block!important;margin:0 auto!important;flex-shrink:0!important;align-self:center!important}
.pw-pdp-sticky-nav .pw-chrome-icon-wrap{display:flex!important;align-items:center!important;justify-content:center!important;width:17px!important;height:17px!important;max-width:17px!important;max-height:17px!important;margin:0 auto!important;flex-shrink:0!important}
.pw-pdp-sticky-copy,.pw-pdp-like-copy{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;width:100%;max-width:100%;gap:0;line-height:1.1;text-align:center}
.pw-pdp-sticky-copy>span,.pw-pdp-like-copy>span{display:block;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px;line-height:1.1}
.pw-pdp-like-count{font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.pw-pdp-sticky{display:none}
@media(max-width:767px){
  .pw-shop:has(.pw-pdp){padding-bottom:88px}
  .pw-shop-main:has(.pw-pdp){padding-top:0}
  .pw-pdp-hero{display:grid;grid-template-columns:minmax(0,1fr);width:calc(100% + 2 * var(--pw-page-gutter,4px));max-width:none;margin-inline:calc(-1 * var(--pw-page-gutter,4px));padding-inline:0;box-sizing:border-box}
  #pw-pdp-reviews,#pw-pdp-qa{scroll-margin-top:72px}
  .pw-pdp-gallery-desktop{display:none}
  .pw-pdp-info-pad{padding-inline:16px}
  .pw-pdp-sticky{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:120;align-items:stretch;gap:6px;min-height:52px;padding:4px 6px calc(4px + env(safe-area-inset-bottom,0px));background:#f3f4f6;border-top:1px solid #e5e7eb}
  .pw-pdp-sticky-nav{display:flex;align-items:stretch;justify-content:center;gap:2px;padding-right:6px;margin-right:2px;border-right:1px solid #e5e7eb}
  .pw-pdp-sticky-nav a,.pw-pdp-sticky-nav button{width:44px;flex:0 0 44px;min-width:44px;max-width:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:none;outline:none;box-shadow:none;-webkit-appearance:none;appearance:none;background:transparent;color:#4b5563;font:inherit;font-size:10px;line-height:1.1;text-align:center;cursor:pointer;text-decoration:none;padding:2px 0;box-sizing:border-box}
  .pw-pdp-sticky-nav a.is-try,.pw-pdp-sticky-nav button.is-try,.pw-pdp-sticky-nav a.is-fav,.pw-pdp-sticky-nav button.is-fav{border:none;outline:none;box-shadow:none;background:transparent;-webkit-appearance:none;appearance:none;aspect-ratio:auto}
  .pw-pdp-sticky-nav .is-try .pw-chrome-icon-wrap,.pw-pdp-sticky-nav .is-fav .pw-chrome-icon-wrap{border:none;outline:none;box-shadow:none;background:transparent;border-radius:0}
  .pw-pdp-sticky-nav a.is-try,.pw-pdp-sticky-nav button.is-try{color:var(--pw-primary);font-weight:500}
  .pw-pdp-sticky-nav button.is-fav[aria-pressed="true"],.pw-pdp-sticky-nav button.is-fav.is-active,.pw-pdp-sticky-nav [data-pw-chrome-btn="favorite-product"][aria-pressed="true"]{color:var(--pw-primary)}
  .pw-pdp-sticky-nav button.is-fav[aria-pressed="true"] svg,.pw-pdp-sticky-nav button.is-fav.is-active svg,.pw-pdp-sticky-nav [data-pw-chrome-btn="favorite-product"][aria-pressed="true"] svg{color:var(--pw-primary);fill:currentColor;stroke:currentColor}
  .pw-pdp-sticky-nav .pw-pdp-like-copy{color:#4b5563}
  .pw-pdp-sticky-nav svg{width:17px;height:17px;max-width:17px;max-height:17px;display:block;margin:0 auto;flex-shrink:0}
  .pw-pdp-sticky-ctas{flex:1;min-width:0;display:flex;gap:4px;align-items:stretch}
  .pw-pdp-sticky-ctas .pw-shop-btn{flex:1;padding:0 8px;min-height:44px;font-size:11px;font-weight:600;line-height:1.15;text-transform:uppercase;border-radius:6px;color:#fff}
}
@media(min-width:768px){
  .pw-pdp-sticky.is-visible{display:flex;position:fixed;left:0;right:0;bottom:58px;z-index:120;align-items:stretch;justify-content:center;gap:12px;padding:10px 16px;background:#f3f4f6;border-top:1px solid #e5e7eb;min-height:64px;box-sizing:border-box}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-nav{display:flex;align-items:center;gap:8px}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-nav a,.pw-pdp-sticky.is-visible .pw-pdp-sticky-nav button{width:56px;display:flex;flex-direction:column;align-items:center;gap:2px;border:none;outline:none;box-shadow:none;-webkit-appearance:none;appearance:none;background:transparent;color:#4b5563;font:inherit;font-size:11px;cursor:pointer;text-decoration:none}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-nav a.is-try,.pw-pdp-sticky.is-visible .pw-pdp-sticky-nav button.is-try{color:var(--pw-primary)}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-nav button.is-fav[aria-pressed="true"],.pw-pdp-sticky.is-visible .pw-pdp-sticky-nav button.is-fav.is-active{color:var(--pw-primary)}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-nav button.is-fav[aria-pressed="true"] svg,.pw-pdp-sticky.is-visible .pw-pdp-sticky-nav button.is-fav.is-active svg{fill:currentColor;stroke:currentColor}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-nav svg{width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};max-width:${PW_CHROME_W_VAR};max-height:${PW_CHROME_H_VAR}}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-ctas{display:flex;align-items:stretch;gap:8px}
  .pw-pdp-sticky.is-visible .pw-pdp-sticky-ctas .pw-shop-btn{min-width:160px;min-height:48px;padding:12px 20px;font-size:14px;line-height:1.2;font-weight:600;text-transform:uppercase;border-radius:8px;color:#fff;box-sizing:border-box}
}
@media(min-width:1280px){
  .pw-pdp-sticky.is-visible{bottom:0}
}
html[data-pw-edit-device="desktop"] .pw-pdp-hero,html[data-pw-edit-device="laptop"] .pw-pdp-hero,html[data-pw-edit-device="tablet"] .pw-pdp-hero,html[data-pw-scene-lock="desktop"] .pw-pdp-hero,html[data-pw-scene-lock="laptop"] .pw-pdp-hero,html[data-pw-scene-lock="tablet"] .pw-pdp-hero,[data-pw-visual-device="desktop"] .pw-pdp-hero,[data-pw-visual-device="laptop"] .pw-pdp-hero,[data-pw-visual-device="tablet"] .pw-pdp-hero{display:none}
html[data-pw-edit-device="mobile"] .pw-pdp-hero,html[data-pw-scene-lock="mobile"] .pw-pdp-hero,[data-pw-visual-device="mobile"] .pw-pdp-hero{display:grid;grid-template-columns:minmax(0,1fr);width:calc(100% + 2 * var(--pw-page-gutter,4px));max-width:none;margin-inline:calc(-1 * var(--pw-page-gutter,4px));padding-inline:0;box-sizing:border-box;scroll-margin-top:calc(var(--pw-sticky-head,56px) + 4px)}
html[data-pw-edit-device="desktop"] .pw-pdp-gallery-desktop,html[data-pw-edit-device="laptop"] .pw-pdp-gallery-desktop,html[data-pw-edit-device="tablet"] .pw-pdp-gallery-desktop,html[data-pw-scene-lock="desktop"] .pw-pdp-gallery-desktop,html[data-pw-scene-lock="laptop"] .pw-pdp-gallery-desktop,html[data-pw-scene-lock="tablet"] .pw-pdp-gallery-desktop,[data-pw-visual-device="desktop"] .pw-pdp-gallery-desktop,[data-pw-visual-device="laptop"] .pw-pdp-gallery-desktop,[data-pw-visual-device="tablet"] .pw-pdp-gallery-desktop{display:grid}
html[data-pw-edit-device="mobile"] .pw-pdp-gallery-desktop,html[data-pw-scene-lock="mobile"] .pw-pdp-gallery-desktop,[data-pw-visual-device="mobile"] .pw-pdp-gallery-desktop{display:none}
[data-pw-visual-device]:not(:has(.pw-pdp-gallery-desktop)) .pw-pdp-hero,html:not(:has([data-pw-visual-device])):not(:has(.pw-pdp-gallery-desktop)) .pw-pdp-hero{display:grid;grid-template-columns:minmax(0,1fr)}
[data-pw-visual-device]:not(:has(.pw-pdp-hero)) .pw-pdp-gallery-desktop,html:not(:has([data-pw-visual-device])):not(:has(.pw-pdp-hero)) .pw-pdp-gallery-desktop{display:grid}
.pw-shop-product-detail{margin-top:40px;display:grid;gap:32px}
.pw-shop-product-detail h2{font-size:1.05rem;margin:0 0 12px;color:var(--pw-text)}
.pw-shop-product-detail-body{line-height:1.75;color:var(--pw-text)}
.pw-shop-product-detail-body img{max-width:100%;height:auto}
.pw-pdp-tabs{border:1px solid var(--pw-border);border-radius:12px;background:#fff;overflow:hidden}
.pw-pdp-tabs>input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}
.pw-pdp-tablist{display:flex;border-bottom:1px solid var(--pw-border)}
.pw-pdp-tab{flex:1;min-width:0;padding:12px 16px;font-size:12px;font-weight:600;text-align:center;color:var(--pw-muted);cursor:pointer;border:0;border-bottom:2px solid transparent;background:transparent;font:inherit}
.pw-pdp-tab.is-active,
.pw-pdp-tabs>#pw-pdp-tab-desc:checked~.pw-pdp-tablist label[for="pw-pdp-tab-desc"],
.pw-pdp-tabs>#pw-pdp-tab-specs:checked~.pw-pdp-tablist label[for="pw-pdp-tab-specs"]{color:var(--pw-buy);border-bottom-color:var(--pw-buy);background:color-mix(in srgb,var(--pw-buy) 8%,transparent)}
.pw-pdp-tabpanel{display:none;padding:16px}
.pw-pdp-tabs>#pw-pdp-tab-desc:checked~.pw-pdp-tabpanel-desc,
.pw-pdp-tabs>#pw-pdp-tab-specs:checked~.pw-pdp-tabpanel-specs{display:block}
.pw-pdp-detail-photos{display:flex;flex-direction:column;gap:0;margin-top:8px;min-width:0;max-width:100%;line-height:0;font-size:0}
.pw-pdp-detail-photos img{width:100%;max-width:100%;height:auto;margin:0;border:0;border-radius:0;display:block;background:transparent;box-sizing:border-box;content-visibility:visible;vertical-align:top}
.pw-pdp-detail-photos img+img{margin-top:-1px}
.pw-shop-product-detail-body img,[data-pw-pdp-slot="material"] img,[data-pw-pdp-slot="real-use"] img{content-visibility:auto;contain-intrinsic-size:auto 800px 1000px}
html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-pdp,html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-shop-product-layout,[data-pw-visual-device="desktop"] .pw-pdp,[data-pw-visual-device="laptop"] .pw-pdp{max-width:100%;min-width:0;overflow-x:clip}
html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-pdp-gallery-desktop,[data-pw-visual-device="desktop"] .pw-pdp-gallery-desktop,[data-pw-visual-device="laptop"] .pw-pdp-gallery-desktop{min-width:0;max-width:100%;overflow:hidden}
html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-pdp-gallery-desktop .pw-shop-product-img,html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-pdp-gallery-desktop [data-pw-el="main-image"],[data-pw-visual-device="desktop"] .pw-pdp-gallery-desktop .pw-shop-product-img,[data-pw-visual-device="laptop"] .pw-pdp-gallery-desktop .pw-shop-product-img,[data-pw-visual-device="desktop"] .pw-pdp-gallery-desktop [data-pw-el="main-image"],[data-pw-visual-device="laptop"] .pw-pdp-gallery-desktop [data-pw-el="main-image"]{width:100%;max-width:100%;height:auto!important;max-height:calc(70vh / var(--pw-scene-zoom,1));aspect-ratio:auto!important;object-fit:contain!important;object-position:center top}
html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-pdp-detail-photos,[data-pw-visual-device="desktop"] .pw-pdp-detail-photos,[data-pw-visual-device="laptop"] .pw-pdp-detail-photos{width:50%;max-width:50%;margin-left:auto;margin-right:auto;min-width:0;overflow-x:clip}
html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-shop-product-detail-body img{width:100%;max-width:100%;height:auto;display:block;margin-left:auto;margin-right:auto;border-radius:12px;border:1px solid var(--pw-border);box-sizing:border-box}
html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-pdp-detail-photos img,html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) [data-pw-pdp-slot="detail-images"] .pw-pdp-detail-photos img,[data-pw-visual-device="desktop"] .pw-pdp-detail-photos img,[data-pw-visual-device="laptop"] .pw-pdp-detail-photos img{width:100%;max-width:100%;height:auto;display:block;margin:0 auto;border:0;border-radius:0;box-sizing:border-box;vertical-align:top}
html:is([data-pw-edit-device="desktop"],[data-pw-edit-device="laptop"],[data-pw-scene-lock="desktop"],[data-pw-scene-lock="laptop"]) .pw-pdp-detail-photos img+img,[data-pw-visual-device="desktop"] .pw-pdp-detail-photos img+img,[data-pw-visual-device="laptop"] .pw-pdp-detail-photos img+img{margin-top:-1px}
html[data-pw-edit-device="desktop"] .pw-shop-product-detail,html[data-pw-edit-device="laptop"] .pw-shop-product-detail,html[data-pw-scene-lock="desktop"] .pw-shop-product-detail,html[data-pw-scene-lock="laptop"] .pw-shop-product-detail{width:100%;max-width:var(--pw-content,1200px);margin-left:auto;margin-right:auto;padding-left:var(--pw-page-gutter,20px);padding-right:var(--pw-page-gutter,20px);box-sizing:border-box;overflow-x:clip}
@media(min-width:1280px){html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-detail{width:100%;max-width:var(--pw-content,1200px);margin-left:auto;margin-right:auto;padding-left:var(--pw-page-gutter,20px);padding-right:var(--pw-page-gutter,20px);box-sizing:border-box;overflow-x:clip}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp,html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-layout{max-width:100%;min-width:0;overflow-x:clip}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-gallery-desktop .pw-shop-product-img,html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-gallery-desktop [data-pw-el="main-image"]{width:100%;max-width:100%;height:auto!important;max-height:calc(70vh / var(--pw-scene-zoom,1));aspect-ratio:auto!important;object-fit:contain!important;object-position:center top}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-detail-photos{width:50%;max-width:50%;margin-left:auto;margin-right:auto;min-width:0;overflow-x:clip}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-shop-product-detail-body img{width:100%;max-width:100%;height:auto;display:block;margin-left:auto;margin-right:auto;border-radius:12px;border:1px solid var(--pw-border);box-sizing:border-box}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-detail-photos img{width:100%;max-width:100%;height:auto;display:block;margin:0 auto;border:0;border-radius:0;box-sizing:border-box;vertical-align:top}html:not([data-pw-edit-device]):not([data-pw-scene-lock]) .pw-pdp-detail-photos img+img{margin-top:-1px}}
.pw-pdp-attr-grid,.pw-pdp-spec-grid{display:grid;gap:0 24px;margin-top:16px;font-size:12px}
html[data-pw-edit-device="desktop"] .pw-pdp-attr-grid,html[data-pw-edit-device="laptop"] .pw-pdp-attr-grid,
html[data-pw-scene-lock="desktop"] .pw-pdp-attr-grid,html[data-pw-scene-lock="laptop"] .pw-pdp-attr-grid,
html[data-pw-edit-device="desktop"] .pw-pdp-spec-grid,html[data-pw-edit-device="laptop"] .pw-pdp-spec-grid,
html[data-pw-scene-lock="desktop"] .pw-pdp-spec-grid,html[data-pw-scene-lock="laptop"] .pw-pdp-spec-grid{grid-template-columns:1fr 1fr}
.pw-pdp-attr-grid{padding:16px;border-radius:12px;border:1px solid var(--pw-border);background:var(--pw-surface)}
.pw-pdp-spec-section{margin:0 0 16px}
.pw-pdp-spec-section h4{margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid var(--pw-border);font-size:13px;color:var(--pw-text)}
.pw-pdp-spec-row{display:grid;grid-template-columns:minmax(0,10rem) minmax(0,1fr);gap:12px;padding:6px 0;border-bottom:1px solid var(--pw-border);align-items:baseline}
.pw-pdp-spec-k{color:var(--pw-muted)}
.pw-pdp-spec-v{color:var(--pw-text);font-weight:600;white-space:pre-line;word-break:break-word}
.pw-pdp-spec-nested{line-height:1.5}
.pw-pdp-spec-tree{padding-left:8px;border-left:2px solid var(--pw-border)}
.pw-pdp-spec-block{grid-column:1/-1;padding:6px 0}
.pw-shop-detail-grid{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}
@media(min-width:1280px){.pw-shop-detail-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(min-width:1440px){.pw-shop-detail-grid{grid-template-columns:repeat(5,minmax(0,1fr))}}
.pw-shop-detail-grid img{width:100%;border-radius:10px;aspect-ratio:1;object-fit:cover;background:var(--pw-surface)}
.pw-shop-product-video{width:100%;max-width:720px;border-radius:12px;border:none;aspect-ratio:16/9;background:#0f172a}
.pw-pdp-related-title{margin:0 0 12px;font-size:1rem;font-weight:700;color:var(--pw-text);text-transform:uppercase;letter-spacing:.02em}
.pw-pdp-related-actions{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:16px;flex-wrap:wrap}
.pw-pdp-related-more{display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:#374151;text-decoration:none}
.pw-pdp-related-more:hover{color:var(--pw-primary)}
.pw-pdp-related-more-icon{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:1px solid #d1d5db;border-radius:999px;font-size:14px;line-height:1;flex-shrink:0}
.pw-pdp-related-all{padding:10px 20px;font-size:14px}
.pw-shop-urgency-badge{display:inline-block;margin-top:10px;padding:4px 10px;border-radius:999px;background:#fef2f2;color:#dc2626;font-size:12px;font-weight:700}
.pw-shop-product-img{cursor:zoom-in;touch-action:pan-y}
.pw-shop-lightbox{position:fixed;inset:0;z-index:${PW_SCENE_HEAD_Z + 50};background:rgba(15,23,42,.92);display:flex;align-items:center;justify-content:center;touch-action:pan-y}
.pw-shop-lightbox img{max-width:94vw;max-height:80vh;object-fit:contain;transition:transform .2s ease;cursor:zoom-in;user-select:none}
.pw-shop-lightbox img.is-zoomed{transform:scale(2);cursor:zoom-out}
.pw-shop-lightbox-close{position:absolute;top:16px;right:16px;width:40px;height:40px;border-radius:999px;background:rgba(255,255,255,.15);color:#fff;border:none;font-size:20px;line-height:1;cursor:pointer}
.pw-shop-lightbox-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:999px;background:rgba(255,255,255,.15);color:#fff;border:none;font-size:22px;cursor:pointer}
.pw-shop-lightbox-prev{left:12px}
.pw-shop-lightbox-next{right:12px}
.pw-shop-lightbox-dots{position:absolute;bottom:18px;left:0;right:0;display:flex;justify-content:center;gap:6px}
.pw-shop-lightbox-dots span{width:6px;height:6px;border-radius:999px;background:rgba(255,255,255,.4)}
.pw-shop-lightbox-dots span.is-active{background:#fff}
.pw-shop-sticky-buy{display:none}
.pw-shop-cart-layout{display:grid;gap:20px;min-width:0;max-width:100%;width:100%}
@media(min-width:1280px){.pw-shop-cart-layout{grid-template-columns:minmax(0,1fr) minmax(320px,400px);align-items:start}}
.pw-shop-cart,.pw-shop-cart-list,.pw-shop-cart-summary{min-width:0;max-width:100%}
.pw-shop-cart{overflow-x:visible;max-width:100%}
.pw-shop-cart-select-all{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;padding:10px 12px;border:1px solid var(--pw-border);border-radius:10px;background:var(--pw-surface);min-width:0;flex-wrap:wrap}
.pw-shop-cart-select-all label,.pw-shop-cart-check{display:flex;align-items:center;gap:8px;cursor:pointer}
.pw-shop-cart-select-all input,.pw-shop-cart-check input,.pw-shop-cart-wallet input{accent-color:var(--pw-primary)}
.pw-shop-cart-lines{display:grid;gap:10px}
.pw-shop-cart-row{display:grid;gap:10px;padding:12px;border:1px solid var(--pw-border);border-radius:12px;background:var(--pw-bg);grid-template-columns:22px 64px minmax(0,1fr);align-items:start;box-shadow:0 1px 4px rgba(15,23,42,.04);min-width:0;max-width:100%;box-sizing:border-box}
.pw-shop-cart-row.is-selected{border-color:color-mix(in srgb,var(--pw-primary) 42%,var(--pw-border))}
.pw-shop-cart-row img{width:72px;height:72px;object-fit:cover;border-radius:8px}
.pw-shop-cart-product-media{display:block;width:72px;height:72px;line-height:0;border-radius:8px;overflow:hidden}
.pw-shop-cart-product-media img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit}
.pw-shop-cart-row-main{min-width:0}
.pw-shop-cart-row-main strong{display:block;font-size:14px;line-height:1.35}
.pw-shop-cart-row-main strong a,.pw-shop-product-hit-name{color:inherit;text-decoration:none}
.pw-shop-cart-row-main strong a:hover,.pw-shop-product-hit-name:hover{color:var(--pw-primary)}
.pw-shop-cart-row-main .pw-shop-price,.pw-shop-cart-row-main .pw-shop-muted{margin:2px 0 0;font-size:13px}
.pw-shop-cart-row-tools{display:flex;align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap}
.pw-shop-qty{display:inline-flex;align-items:center;border:1px solid var(--pw-border,#e5e7eb);border-radius:999px;overflow:hidden;background:#fff}
.pw-shop-qty button{width:32px;height:32px;border:none;background:transparent;color:#4b5563;cursor:pointer;font-size:16px;line-height:1}
.pw-shop-qty button:hover:not(:disabled){background:#f9fafb}
.pw-shop-qty button:disabled{opacity:.4;cursor:not-allowed}
.pw-shop-qty span{min-width:28px;text-align:center;font-size:13px;font-weight:700}
.pw-shop-cart-remove{border:none;background:none;padding:0;color:#9ca3af;font-size:12px;font-weight:600;cursor:pointer}
.pw-shop-cart-remove:hover{color:#dc2626}
.pw-shop-cart-line-total{margin:0;font-weight:800;color:var(--pw-buy);white-space:normal;overflow-wrap:anywhere;font-size:14px}
.pw-shop-cart-summary{background:var(--pw-bg);border:1px solid var(--pw-border,#e5e7eb);border-radius:12px;padding:16px;display:grid;gap:10px;box-shadow:0 1px 4px rgba(15,23,42,.04);min-width:0;max-width:100%;box-sizing:border-box;overflow:visible}
@media(min-width:1280px){.pw-shop-cart-summary{position:sticky;top:calc(var(--pw-sticky-head,72px) + 12px)}}
.pw-shop-cart-discount-breakdown{display:grid;gap:6px;padding:10px 0;border-block:1px solid var(--pw-border);min-width:0;max-width:100%}
.pw-shop-cart-discount-breakdown p{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin:0;font-size:13px;align-items:baseline;min-width:0}
.pw-shop-cart-discount-breakdown p span{min-width:0;overflow-wrap:anywhere}
.pw-shop-cart-discount-breakdown p strong{text-align:right;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.pw-shop-cart-discount-breakdown p:not(.is-clearance):not(.pw-shop-cart-cap-meter):not(.pw-shop-cart-promo-msg):not(.pw-shop-cart-section):not(.pw-shop-cart-saved) strong{color:var(--pw-buy)}
.pw-shop-cart-discount-breakdown .is-clearance{padding:8px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;display:grid;gap:6px}
.pw-shop-cart-discount-breakdown .pw-shop-cart-section{display:block;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#6b7280}
.pw-shop-cart-discount-breakdown .is-list strong{color:#9ca3af;font-weight:500;text-decoration:line-through}
.pw-shop-cart-discount-breakdown .is-flash span{color:#e11d48}
.pw-shop-cart-discount-breakdown .is-calendar span{color:#dc2626}
.pw-shop-cart-discount-breakdown .is-birthday span,.pw-shop-cart-discount-breakdown .is-birthday strong{color:#db2777}
.pw-shop-cart-discount-breakdown .is-loyalty span{color:#2563eb}
.pw-shop-cart-discount-breakdown .is-google span{color:#059669}
.pw-shop-cart-discount-breakdown .is-voucher span{color:#047857}
.pw-shop-cart-saved{color:#047857;font-size:12px!important;font-weight:600}
.pw-shop-cart-programs{display:flex;flex-wrap:wrap;gap:6px}
.pw-shop-cart-programs span{display:inline-flex;align-items:center;padding:3px 8px;border-radius:999px;background:var(--pw-surface);border:1px solid var(--pw-border);color:var(--pw-primary);font-size:11px;font-weight:700}
.pw-shop-cart-line-badge{margin-left:6px;padding:2px 6px;border-radius:4px;background:#dc2626;color:#fff;font-size:10px;font-weight:800;letter-spacing:.02em}
.pw-shop-cart-line-chips{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 4px}
.pw-shop-cart-chip{display:inline-flex;align-items:center;padding:2px 6px;border-radius:4px;color:#fff;font-size:10px;font-weight:800;letter-spacing:.02em}
.pw-shop-cart-chip-flash{background:#e11d48}
.pw-shop-cart-chip-calendar{background:#dc2626}
.pw-shop-cart-chip-teaser{background:#f59e0b}
.pw-shop-cart-chip-clearance{background:#b45309}
.pw-shop-cart-chip-google{background:#059669}
.pw-shop-cart-chip-birthday{background:#db2777}
.pw-shop-cart-kicker{display:block;font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#6b7280}
.pw-shop-cart-line-expected{margin:2px 0 0;font-size:12px;font-weight:700;color:#047857}
.pw-shop-cart-line-save{margin:2px 0 0;font-size:11px;font-weight:600;color:#059669}
.pw-shop-cart-line-save.is-teaser{color:#b45309}
.pw-shop-cart-line-save.is-birthday{color:#db2777}
.pw-shop-cart-birthday{margin:6px 0 0}
.pw-shop-cart-birthday-count,.pw-shop-cart-line-count.pw-shop-cart-birthday-count{color:#9d174d}
.pw-shop-cart-line-count{margin:4px 0 0;font-size:11px;font-weight:600;color:#92400e}
.pw-shop-cart-line-total-wrap{min-width:0;text-align:right}
.pw-shop-cart-line-compare{margin:0;font-size:12px;color:#9ca3af;text-decoration:line-through}
.pw-shop-cart-cap-meter{color:var(--pw-muted);font-size:12px!important;font-weight:600}
.pw-shop-cart-promo label{display:block;font-weight:700;margin-bottom:6px;font-size:13px}
.pw-shop-cart-wallet{display:grid;gap:7px;margin-bottom:10px;padding:10px;border:1px solid var(--pw-border);border-radius:9px;background:var(--pw-surface)}
.pw-shop-cart-wallet>label{display:flex;align-items:flex-start;gap:8px;margin:0;font-weight:500;cursor:pointer}
.pw-shop-cart-wallet>label.is-disabled{opacity:.55;cursor:not-allowed}
.pw-shop-cart-wallet>label.is-selected{color:var(--pw-primary)}
.pw-shop-cart-wallet-reason{display:block;margin-top:2px;font-size:11px;font-weight:500;font-style:normal;color:#b45309}
.pw-shop-cart-promo-row{display:flex;flex-direction:column;gap:8px;align-items:stretch;width:100%;min-width:0}
.pw-shop-cart-promo-row input{min-width:0;width:100%;padding:8px 10px;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:14px}
.pw-shop-cart-promo-row .pw-shop-btn{width:100%;white-space:normal;flex-shrink:0}
.pw-shop-cart-promo-msg{margin:6px 0 0;font-size:13px;line-height:1.45}
.pw-shop-cart-promo-msg.is-error{color:#b91c1c;font-weight:600}
.pw-shop-cart-promo-msg.is-warn{color:#b45309;font-weight:600}
.pw-shop-cart-grand{margin:0;font-weight:800;font-size:16px;overflow-wrap:anywhere}
.pw-shop-cart-deposit-note{margin:0;padding:8px 10px;border-radius:8px;background:var(--pw-surface);border:1px solid color-mix(in srgb,var(--pw-primary) 22%,#e5e7eb);font-size:12px;color:var(--pw-text)}
.pw-shop-cart-pay-method p{margin:0 0 6px;font-weight:700;font-size:13px}
.pw-shop-cart-actions{display:flex;flex-direction:column;gap:8px;margin-top:4px;width:100%;min-width:0}
.pw-shop-cart-actions .pw-shop-btn{width:100%;flex:none;white-space:normal}
.pw-shop-cart-summary .pw-shop-form{max-width:none;margin-top:8px;width:100%}
.pw-shop-cart-summary .pw-shop-form input:not([type="checkbox"]):not([type="radio"]),.pw-shop-cart-summary .pw-shop-form textarea,.pw-shop-cart-summary .pw-shop-form select{min-height:44px;padding:12px 14px;font-size:16px;border-radius:10px;width:100%;max-width:100%;box-sizing:border-box}
.pw-shop-cart-summary .pw-shop-form textarea{min-height:5.5rem}
${PW_SHOP_CART_COMPACT_LAYOUT_CSS}
@media(max-width:899px){html:not([data-pw-edit-device]):not([data-pw-scene-lock]){${PW_SHOP_DEPOSIT_COMPACT_LAYOUT_CSS}}}
html[data-pw-edit-device="mobile"],html[data-pw-scene-lock="mobile"],html[data-pw-edit-device="tablet"],html[data-pw-scene-lock="tablet"]{${PW_SHOP_DEPOSIT_COMPACT_LAYOUT_CSS}}
html[data-pw-edit-device="tablet"] .pw-shop-account-content:has(.pw-shop-deposit),html[data-pw-scene-lock="tablet"] .pw-shop-account-content:has(.pw-shop-deposit){padding:12px!important}
html[data-pw-edit-device="tablet"] .pw-shop-deposit,html[data-pw-scene-lock="tablet"] .pw-shop-deposit{border:1px solid var(--pw-border,#e5e7eb);border-radius:14px}
html[data-pw-edit-device="tablet"] .pw-shop-deposit-head,html[data-pw-scene-lock="tablet"] .pw-shop-deposit-head{padding:14px 16px}
html[data-pw-edit-device="tablet"] .pw-shop-deposit-pay,html[data-pw-edit-device="tablet"] .pw-shop-deposit-info,html[data-pw-edit-device="tablet"] .pw-shop-deposit-col,html[data-pw-scene-lock="tablet"] .pw-shop-deposit-pay,html[data-pw-scene-lock="tablet"] .pw-shop-deposit-info,html[data-pw-scene-lock="tablet"] .pw-shop-deposit-col{padding:16px}
html[data-pw-edit-device="tablet"] .pw-shop-deposit-qr > img,html[data-pw-scene-lock="tablet"] .pw-shop-deposit-qr > img{width:min(360px,100%)}
html[data-pw-edit-device="tablet"] .pw-shop-deposit-opts,html[data-pw-scene-lock="tablet"] .pw-shop-deposit-opts{flex-direction:row;flex-wrap:wrap}
.pw-shop-form{display:grid;gap:12px;max-width:480px}
.pw-shop-form label{display:grid;gap:6px;font-size:15px;font-weight:600;color:var(--pw-text)}
.pw-shop-form input:not([type="checkbox"]):not([type="radio"]),.pw-shop-form textarea,.pw-shop-form select{padding:11px 12px;border:1px solid #9ca3af;border-radius:8px;font:inherit;font-size:15px;line-height:1.4;color:var(--pw-text);background:#fff}
.pw-shop-form input::placeholder,.pw-shop-form textarea::placeholder{color:#9ca3af}
.pw-shop-form input[readonly],.pw-shop-form input:read-only{background:#f9fafb;color:#4b5563;cursor:not-allowed}
.pw-shop-form-label{display:block;font-size:15px;font-weight:600;color:var(--pw-text)}
.pw-shop-form-help{margin:4px 0 0;font-size:12px;font-weight:400;line-height:1.45;color:#6b7280}
.pw-shop-profile-lead{margin:8px 0 0;max-width:36rem}
.pw-shop-profile-dob{display:grid;gap:6px}
.pw-shop-dob-row{display:flex;flex-wrap:wrap;gap:8px}
.pw-shop-dob-row .pw-shop-dob-md{flex:1;min-width:7.5rem}
.pw-shop-dob-row .pw-shop-dob-year{width:8rem}
.pw-shop-form-actions{display:flex;flex-wrap:wrap;gap:10px;padding-top:4px}
.pw-cohort-hint{margin:6px 0 10px;font-size:12px;line-height:1.45;color:#4b5563}
.pw-cohort-hint-link{font-weight:700;color:var(--pw-primary)}
.pw-cohort-hint-link:hover{text-decoration:underline}
.pw-cohort-hint-cta{display:inline-flex;align-items:center;border-radius:999px;background:var(--pw-buy);color:#fff;padding:4px 10px;font-size:11px;font-weight:700;white-space:nowrap}
.pw-cohort-hint-cta:hover{filter:brightness(.96);color:#fff}
${PW_RECOMMENDED_GRID_FACE_CSS}
${PW_FLASH_SALE_GRID_FACE_CSS}
.pw-shop-muted{color:#4b5563;font-size:14px;line-height:1.5}
.pw-shop-footer{background:var(--pw-footer,#fff);color:var(--pw-footer-ink,var(--pw-text,#111827));border-top:1px solid var(--pw-border,#e5e7eb);padding:16px 16px 4px;margin-top:16px}
.pw-shop-footer-inner{max-width:var(--pw-content);margin:0 auto;display:grid;gap:12px 20px;grid-template-columns:1fr}
.pw-shop-footer-logo{height:40px;width:auto;max-width:160px;object-fit:contain;margin:0 0 12px;display:block}
.pw-shop-footer .pw-logo-frame .pw-shop-footer-logo,.pw-footer .pw-logo-frame .pw-shop-footer-logo,.pw-shop-footer-logo[data-pw-logo-user-size="1"]{height:100%!important;width:100%!important;max-width:none!important;max-height:none!important}
.pw-shop-footer-brand>a,.pw-shop-footer a:has(>img.pw-shop-footer-logo){display:inline-block;position:relative;transform:translate(var(--pw-logo-x, 0px), var(--pw-logo-y, 0px))}
.pw-shop-footer-brand{overflow:visible}
.pw-shop-footer-name{margin:0 0 8px;font-weight:800;font-size:1.05rem;line-height:1.3;color:inherit;font-family:var(--pw-font-display),var(--pw-font-ui),sans-serif}
.pw-shop-footer-hint{margin:0;max-width:100%;font-size:13px;line-height:1.65;color:inherit;opacity:.78}
.pw-shop-footer-hint[data-pw-el="slogan"]{max-width:100%;white-space:normal;overflow:visible}
.pw-newsletter{display:flex;flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:8px;margin-top:10px;width:100%;max-width:100%;min-width:0}
.pw-newsletter input{flex:none;width:100%;min-width:0;max-width:100%;box-sizing:border-box;border:1px solid var(--pw-border,#e5e7eb);border-radius:6px;padding:10px 12px;font:inherit;background:var(--pw-surface,#f9fafb);color:var(--pw-text,#111827)}
.pw-newsletter button{border:none;background:var(--pw-primary);color:#fff;padding:10px 14px;border-radius:6px;font-weight:800;cursor:pointer;white-space:normal;width:100%;max-width:100%;min-width:0;box-sizing:border-box}
.pw-newsletter [data-pw-newsletter-status]{flex-basis:100%;margin:8px 0 0;font-size:12px;color:var(--pw-muted,#6b7280)}
.pw-shop-footer-col h3{margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:inherit}
.pw-shop-footer-col ul{list-style:none;margin:0;padding:0;display:grid;gap:0}
.pw-shop-footer-col a{display:inline-flex;align-items:center;min-height:0;padding:1px 0;font-size:14px;line-height:1.35;color:inherit;opacity:.88}
.pw-shop-footer-col a:hover{color:var(--pw-primary);opacity:1}
.pw-shop-footer-bar{max-width:var(--pw-content);margin:10px auto 0;padding:8px 0;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 16px;font-size:13px;color:inherit;opacity:.8}
.pw-shop-footer-bar p{margin:0}
.pw-shop-bottom-nav{display:none}
@media(min-width:640px){
  .pw-shop-footer-inner{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pw-shop-footer-brand{grid-column:1/-1}
}
@media(min-width:900px){
  .pw-shop-nav-row{display:flex}
  .pw-shop-header-inner{padding:14px var(--pw-chrome-inset,60px);gap:16px;justify-content:flex-start}
  .pw-shop-search-wrap{flex:1 1 0%;min-width:200px;max-width:100%}
  .pw-shop-header-actions{margin-left:0}
  .pw-shop-topbar-inner{padding:8px var(--pw-chrome-inset,60px)}
  .pw-shop-main{padding:28px 24px 64px}
  .pw-shop-footer{padding:16px 16px 4px;margin-top:16px}
  .pw-shop-footer-inner{grid-template-columns:minmax(0,1.35fr) repeat(4,minmax(0,1fr));gap:12px 20px}
  .pw-shop-footer-brand{grid-column:auto}
  .pw-shop-footer-bar{padding:8px 0}
  .pw-newsletter{flex-direction:row;flex-wrap:wrap;max-width:min(100%,360px);gap:0}
  .pw-newsletter input{flex:1 1 0;width:auto;border-right:none;border-radius:6px 0 0 6px}
  .pw-newsletter button{width:auto;flex:0 0 auto;white-space:nowrap;border-radius:0 6px 6px 0;padding:0 14px}
  .pw-shop-icon-btn{flex-direction:row;gap:6px;min-width:auto;min-height:36px;font-size:13px;padding:0 10px;border-radius:999px}
  .pw-shop-icon-label{max-width:none}
  .pw-shop-cart-badge{top:0;right:0}
}
@media(min-width:1280px){
  .pw-shop{padding-bottom:0}
  .pw-shop-bottom-nav{display:none}
}
@media(max-width:899px){
  .pw-shop-topbar{display:none}
  .pw-shop-header{background:var(--pw-primary);box-shadow:0 6px 18px color-mix(in srgb, var(--pw-primary) 35%, transparent)}
  .pw-shop-header-inner{display:flex;flex-wrap:nowrap;align-items:center;gap:6px;padding:8px 10px}
  .pw-shop-brand-cluster{gap:6px;max-width:90px;min-width:0;width:auto;overflow:visible;position:relative;z-index:50;flex:0 0 auto}
  .pw-shop-header-actions{gap:0;margin-left:auto;width:auto;max-width:none;overflow:visible;flex:0 0 auto}
  .pw-shop-account-wrap{display:none}
  .pw-shop-search-wrap{flex:1 1 0%;min-width:72px;max-width:none;width:auto;margin:0;z-index:1}
  .pw-shop-search-wrap[data-pw-search-width]{flex:1 1 0%;min-width:72px}
  .pw-shop-search-form{width:100%}
  .pw-shop-header a.pw-shop-brand,
  .pw-shop-brand{
    color:#fff;
    font-size:.95rem;
    font-weight:700;
    letter-spacing:0;
    line-height:1.2;
    max-width:none;
    overflow:visible;
    position:relative;
    z-index:50;
  }
  .pw-shop-logo{height:28px;padding:0;background:transparent;border-radius:0;filter:none;position:relative;z-index:90;overflow:visible;object-fit:contain;object-position:left center}
  .pw-logo-frame,.pw-shop-header [data-pw-logo-frame="1"]{padding:0;background:transparent;max-width:none;max-height:none;overflow:hidden}
  .pw-shop-cat-btn:not([data-pw-chrome-added]){
    width:34px;height:34px;padding:0;justify-content:center;
    border:1.5px solid rgba(255,255,255,.55);
    background:rgba(255,255,255,.16);
    color:#fff;flex-shrink:0;
  }
  .pw-shop-cat-btn:not([data-pw-chrome-added]) > span:not(.pw-chrome-icon-wrap){display:none}
  .pw-shop-cat-btn:not([data-pw-chrome-style="text"]):not(.pw-chrome-link) .pw-chrome-icon-wrap{display:inline-flex;width:18px;height:18px}
  .pw-shop-cat-btn:not([data-pw-chrome-style="text"]):not(.pw-chrome-link) svg{display:block;stroke:currentColor;fill:none;stroke-width:2}
  .pw-shop-cat-btn .pw-shop-nav-icon{width:18px;height:18px}
  .pw-shop-search-form{
    border:none;
    height:36px;
    background:#fff;
    box-shadow:0 2px 8px rgba(15,23,42,.10);
  }
  .pw-shop-search-form input[type="search"]{padding:0 8px;font-size:13px;font-weight:500}
  .pw-shop-search-image{background:transparent;padding:0;color:var(--pw-accent)}
  .pw-shop-search-image .pw-shop-nav-icon{width:16px;height:16px}
  .pw-shop-search-submit{min-width:36px;padding:0 10px}
  .pw-shop-search-submit-label{display:none}
  .pw-shop-search-submit-icon{display:block;width:16px;height:16px}
  .pw-shop-header-actions .pw-shop-icon-btn,.pw-shop-header-actions .pw-icon-btn{color:#fff;min-width:32px;min-height:34px;padding:2px}
  .pw-shop-icon-btn .pw-shop-nav-icon{width:20px;height:20px}
  .pw-shop-header-actions .pw-shop-icon-label,.pw-shop-header-actions .pw-chrome-btn-label,.pw-shop-header-actions .pw-chrome-icon-only .pw-shop-icon-label{display:none}
  .pw-shop-header-actions .pw-chrome-has-label .pw-shop-icon-label,.pw-shop-header-actions .pw-chrome-has-label .pw-chrome-btn-label{display:inline;color:inherit;white-space:nowrap}
  .pw-shop-cart-badge{background:#fff;color:var(--pw-primary);top:-2px;right:-2px;box-shadow:0 0 0 1px rgba(255,255,255,.2)}
  .pw-shop-footer{padding:16px 16px 4px;margin-top:16px}
  .pw-shop-footer-bar{padding:8px 0}
}
@media ${pwUnlockedBelowLaptopMediaQuery()}{
  .pw-shop-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:${PW_SCENE_HEAD_Z};display:flex;flex-wrap:nowrap;justify-content:space-around;align-items:stretch;background:#fff;border-top:1px solid #e5e7eb;padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
  .pw-shop-bottom-nav a,.pw-shop-bottom-nav .pw-icon-btn,.pw-shop-bottom-nav .pw-shop-icon-btn{flex:1 1 0;min-width:0;min-height:0;width:auto;height:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:var(--pw-chrome-label,13px);font-weight:600;color:#6b7280;padding:6px 2px;position:relative;background:transparent}
  .pw-shop-bottom-nav a .pw-shop-nav-icon,.pw-shop-bottom-nav a svg{width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};max-width:${PW_CHROME_W_VAR};max-height:${PW_CHROME_H_VAR};stroke:currentColor;fill:none}
  .pw-shop-bottom-nav .pw-chrome-icon-wrap{position:relative;display:inline-flex;flex-direction:row;align-items:center;justify-content:center;width:${PW_CHROME_W_VAR};height:${PW_CHROME_H_VAR};overflow:visible}
  .pw-shop-bottom-nav .pw-shop-icon-label,.pw-shop-bottom-nav .pw-chrome-btn-label,.pw-shop-bottom-nav .pw-shop-nav-label,.pw-shop-bottom-nav>a>span:not(.pw-chrome-icon-wrap):not(.pw-cart-badge):not(.pw-shop-cart-badge){display:block;max-width:100%;white-space:normal;overflow:visible;text-overflow:unset;color:inherit;text-align:center;line-height:1.15;overflow-wrap:break-word;word-break:break-word}
  .pw-shop-bottom-nav a.is-active{color:var(--pw-primary)}
  .pw-shop-bottom-nav .pw-chrome-icon-wrap .pw-shop-cart-badge,.pw-shop-bottom-nav .pw-chrome-icon-wrap .pw-cart-badge{position:absolute;top:-5px;right:-9px;left:auto;bottom:auto;background:var(--pw-primary);color:#fff;box-shadow:none;z-index:2}
  .pw-shop-sticky-buy.is-visible{display:flex;position:fixed;left:0;right:0;bottom:58px;z-index:49;align-items:center;gap:10px;padding:8px 12px;background:#fff;border-top:1px solid #e5e7eb;box-shadow:0 -4px 14px rgba(15,23,42,.08)}
  .pw-shop-sticky-buy img{width:42px;height:42px;border-radius:8px;object-fit:cover;flex-shrink:0;background:var(--pw-surface)}
  .pw-shop-sticky-buy-info{flex:1;min-width:0}
  .pw-shop-sticky-buy-info p{margin:0;font-size:12px;line-height:1.3;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pw-shop-sticky-buy-info p.pw-shop-price{font-size:13px}
  .pw-shop-sticky-buy-actions{display:flex;gap:6px;flex-shrink:0}
  .pw-shop-sticky-buy-actions .pw-shop-btn{padding:9px 12px;font-size:12px}
}
@media ${pwScaledFhdDesktopMediaQuery()}{
  .pw-shop-bottom-nav{display:none}
}
@media(min-width:768px){
  html[data-pw-page="cart"] .pw-bottom-nav,
  html[data-pw-page="cart"] .pw-shop-bottom-nav,
  html[data-pw-page="account"] .pw-bottom-nav,
  html[data-pw-page="account"] .pw-shop-bottom-nav,
  html[data-pw-page="info"] .pw-bottom-nav,
  html[data-pw-page="info"] .pw-shop-bottom-nav,
  html:has([data-pw-page="cart"]) .pw-bottom-nav,
  html:has([data-pw-page="cart"]) .pw-shop-bottom-nav,
  html:has([data-pw-page="account"]) .pw-bottom-nav,
  html:has([data-pw-page="account"]) .pw-shop-bottom-nav,
  html:has([data-pw-page="info"]) .pw-bottom-nav,
  html:has([data-pw-page="info"]) .pw-shop-bottom-nav,
  .pw-shop[data-pw-page="cart"] .pw-bottom-nav,
  .pw-shop[data-pw-page="cart"] .pw-shop-bottom-nav,
  .pw-shop[data-pw-page="account"] .pw-bottom-nav,
  .pw-shop[data-pw-page="account"] .pw-shop-bottom-nav,
  .pw-shop[data-pw-page="info"] .pw-bottom-nav,
  .pw-shop[data-pw-page="info"] .pw-shop-bottom-nav{display:none!important}
  html[data-pw-page="cart"] body,
  html[data-pw-page="account"] body,
  html[data-pw-page="info"] body,
  .pw-shop[data-pw-page="cart"],
  .pw-shop[data-pw-page="account"],
  .pw-shop[data-pw-page="info"]{padding-bottom:0!important}
}
@media(max-width:767px){
  .pw-shop{padding-bottom:72px}
  html:has([data-pw-page="product"]) .pw-shop-bottom-nav:not([data-pw-pdp-bottom]):not([data-pw-chrome-kit="dock"]),
  html:has([data-pw-page="product"]) .pw-bottom-nav:not([data-pw-pdp-bottom]):not([data-pw-chrome-kit="dock"]),
  html[data-pw-page="product"] .pw-shop-bottom-nav:not([data-pw-pdp-bottom]):not([data-pw-chrome-kit="dock"]),
  [data-pw-page="product"] .pw-shop-bottom-nav:not([data-pw-pdp-bottom]):not([data-pw-chrome-kit="dock"]),
  [data-pw-page="product"] .pw-bottom-nav:not([data-pw-pdp-bottom]):not([data-pw-chrome-kit="dock"]){display:none!important}
  .pw-shop-bottom-nav[data-pw-pdp-bottom],.pw-bottom-nav[data-pw-pdp-bottom]{
    justify-content:flex-start;gap:6px;padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px))
  }
  .pw-shop-sticky-buy.is-visible{bottom:0}
}
${PW_STOCK_CHROME_EDIT_CSS}
${PW_CHROME_LABELED_MIN_W_CSS}
${PW_CHROME_LABEL_FACE_CSS}
${PW_CHROME_LABEL_BELOW_CSS}
${PW_CHROME_FACE_EXTRAS_CSS}
${PW_CHROME_ICON_CIRCLE_CSS}
${PW_CHROME_ICON_SQUARE_CSS}
${PW_CHROME_TEXT_ONLY_HIDE_ICON_CSS}
${PW_CHROME_ICON_ONLY_HIDE_LABEL_CSS}
${PW_RELATED_CSS}
${PW_OUTFIT_CSS}
${PW_LISTING_HEAD_CSS}
${PW_SITE_SALE_CARD_CSS}
${PW_SHOP_LOYALTY_CSS}
${PW_SHOP_AFFILIATE_CSS}
.pw-shop-cart-teaser{color:#b45309;font-size:12px;font-weight:600}
.pw-shop-cart-teaser strong{font-weight:800}${isMarketplaceLook(theme) ? `\n${buildMarketplaceLookCss()}` : `\n${buildShopLookCss()}`}
${PW_SHOP_CART_PAGE_CSS}
${PW_SHOP_ACCOUNT_COMMERCE_POLISH_CSS}
${PW_SHOP_FOOTER_FIT_CSS}
${PW_SHOP_ORDER_STATUS_TABS_CSS}
${PW_DEPOSIT_FACE_CSS}`
}

export const PARTNER_SHOP_THEME_STYLE_ID = 'pw-shop-theme-css'

/** Visual PDP/listing HTML has no React shell — ship the same shop CSS the live storefront uses. */
export function injectPartnerShopThemeCss(html: string, theme?: PartnerWebsiteTheme | null): string {
  const trimmed = html.trim()
  if (!trimmed) return html
  const look = resolvePartnerWebsiteLook(theme, trimmed)
  const marketplace = look === 'marketplace' || isMarketplaceLook(theme) || htmlHasMarketplaceLook(trimmed)
  const source = stampPartnerWebsiteLookInHtml(trimmed, look)
  const resolved =
    marketplace && !isMarketplaceLook(theme)
      ? { ...(theme || DEFAULT_PARTNER_WEBSITE_THEME), look: 'marketplace' as const }
      : { ...(theme || DEFAULT_PARTNER_WEBSITE_THEME), look }
  const css = buildPartnerSiteShopThemeCss(resolved)
  const tag = `<style id="${PARTNER_SHOP_THEME_STYLE_ID}">${css}</style>`
  let replaced = false
  let out = source.replace(
    new RegExp(`<style id="${PARTNER_SHOP_THEME_STYLE_ID}">[\\s\\S]*?<\\/style>`, 'gi'),
    () => {
      if (replaced) return ''
      replaced = true
      return tag
    }
  )
  if (!replaced) {
    if (/<\/head>/i.test(out)) out = out.replace(/<\/head>/i, `${tag}\n</head>`)
    else if (/<html[^>]*>/i.test(out)) out = out.replace(/<html[^>]*>/i, (m) => `${m}\n<head>${tag}</head>`)
    else out = `${tag}\n${out}`
  }
  return upsertShopBrowserThemeColorInHtml(out, resolved)
}
