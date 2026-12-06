import assert from 'node:assert/strict'
import test from 'node:test'
import {
  injectPartnerShopReadOnlyRuntimeScriptsIntoHtml,
  injectPartnerShopRuntimeScriptsIntoHtml,
  stampPartnerShopEditorHooksInHtml,
} from '@/lib/partner-website/shop/inject-partner-shop-runtime-scripts'
import { buildPartnerSiteSearchBootstrapScript } from '@/lib/partner-website/shop/build-partner-site-search-bootstrap-script'
import { buildPartnerSiteChromeToggleBootstrapScript } from '@/lib/partner-website/shop/build-partner-site-chrome-toggle-bootstrap-script'
import { expandPartnerShopHashedRuntimesForTest } from '@/lib/partner-website/shop/pw-shop-hashed-runtime'

test('runtime scripts stamp data-pw-facet on listing filter selects', () => {
  const html =
    '<html><body data-pw-page="listing"><div data-pw-region="filters">' +
    '<select><option value="">Size</option></select>' +
    '<select><option value="">Style</option></select>' +
    '<select><option value="">Color</option></select>' +
    '<input type="number"/>' +
    '<input type="number"/>' +
    '</div><section data-pw-catalog></section></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, { siteSlug: 'demo-shop', locale: 'vi' })
  assert.match(out, /data-pw-facet="size"/)
  assert.match(out, /data-pw-facet="style"/)
  assert.match(out, /data-pw-facet="color"/)
  assert.match(out, /data-pw-facet="min_price"/)
  assert.match(out, /listingParamsFromUrl/)
  assert.match(out, /facets=1/)
})

test('runtime scripts wire search, camera, cart badges, chat, and category APIs onto visual HTML', () => {
  const html =
    '<!DOCTYPE html><html data-pw-paper="white"><body data-pw-page="product"><header></header>' +
    '<main><section data-pw-catalog></section><section data-pw-outfit="1"></section>' +
    '<section data-pw-personalize="recommended"></section><section data-pw-personalize-banner="birthday"></section>' +
    '<section data-pw-slider="1"></section><section data-pw-region="pdp-info"></section></main></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, {
    siteSlug: '188-com-vn-rl56',
    locale: 'vi',
  })
  assert.match(out, /data-pw-search-bootstrap/)
  assert.match(out, /\/site\/188-com-vn-rl56\/search/)
  assert.match(out, /\/site\/188-com-vn-rl56\/tim-kiem/)
  assert.match(out, /\/site\/188-com-vn-rl56\/tim-theo-anh/)
  assert.match(out, /\/api\/site\/188-com-vn-rl56\/search\/history/)
  assert.match(out, /data-pw-shop-actions-bootstrap/)
  assert.match(out, /pwShopTrack\('add_to_cart'/)
  assert.match(out, /\/personalization\/favorites\?idsOnly=1/)
  assert.match(out, /\/personalization\/recently-viewed\?idsOnly=1/)
  assert.match(out, /countOnly=1/)
  assert.doesNotMatch(out, /\/personalization\/favorites\?limit=48/)
  assert.doesNotMatch(out, /\/personalization\/recently-viewed\?limit=48/)
  assert.match(out, /data-pw-birth-gender-prompt-bootstrap/)
  assert.match(out, /Nhận ưu đãi sinh nhật/)
  assert.match(out, /data-pw-buy/)
  assert.match(out, /data-pw-catalog-bootstrap/)
  assert.match(out, /function saleView\(p\)/)
  assert.match(out, /p\.salePriceAmount==null/)
  assert.match(out, /sale<=0\|\|sale>=list/)
  assert.match(out, /pw-badge-sale/)
  assert.match(out, /sắp diễn ra/)
  assert.match(out, /data-pw-sale-calendar-banner/)
  assert.match(out, /__pwReactShopChrome/)
  assert.match(out, /dropScriptSaleBanners/)
  assert.match(out, /data-pw-sale-until/)
  assert.match(out, /\.pw-sale-chip\[data-pw-sale-countdown\]/)
  assert.match(out, /pwSaleSetText/)
  assert.match(out, /pwSaleMoSkip/)
  assert.doesNotMatch(out, /el\.setAttribute\('data-pw-sale-countdown'/)
  assert.doesNotMatch(out, /querySelectorAll\('\[data-pw-sale-countdown\]'\)/)
  assert.match(out, /page==='home'\)return true/)
  assert.match(out, /page==='landing'\)return false/)
  assert.doesNotMatch(out, /page==='home'\|\|page==='landing'\)return false/)
  assert.match(out, /data-pw-inline-visual-root/)
  assert.match(out, /pw_site_sale_banner_/)
  assert.match(out, /data-pw-live-chrome/)
  assert.doesNotMatch(out, /sale<0\|\|sale>=list/)
  assert.match(out, /pw-price-compare/)
  assert.match(out, /data-pw-outfit-bootstrap/)
  assert.match(out, /\/api\/site\/188-com-vn-rl56\/products\/outfit/)
  assert.match(out, /data-pw-personalization-bootstrap/)
  assert.match(out, /function pwEnsureGuestSessionId/)
  assert.match(out, /ACCOUNT_HDR='x-guest-account-id'/)
  assert.match(out, /\/api\/site\/188-com-vn-rl56\/personalization/)
  assert.match(out, /kind==='flash-sale'\)return '\/flash-sale'/)
  assert.match(out, /paintFlashHead/)
  assert.match(out, /Kết thúc lượt sau/)
  assert.match(out, /data-pw-cohort-hint/)
  assert.match(out, /data-pw-rec-actions/)
  assert.match(out, /data-pw-rec-picker/)
  assert.match(out, /cohort_mode/)
  assert.match(out, /Cập nhật ngày sinh/)
  assert.match(out, /Cá nhân hóa/)
  assert.match(out, /Đề xuất/)
  assert.match(out, /Hôm nay bạn muốn xem gì/)
  assert.match(out, /pw-rec-fav/)
  assert.match(out, /renderRecommendedCard/)
  assert.match(out, /pw-product-card-hit[\s\S]*'\+fav\+'<\/article>/)
  assert.doesNotMatch(out, /<\/a>'\+fav\+'<div class="pw-product-card-body"/)
  assert.match(out, /\/site\/188-com-vn-rl56\/account\/edit-profile/)
  assert.match(out, /\/site\/188-com-vn-rl56\/goi-y-tuoi-gioi/)
  assert.match(out, /var HELP_PATH=/)
  assert.match(out, /sameShopOnly=1/)
  assert.match(out, /\/featured-categories\?limit=/)
  assert.match(out, /hydrateFeatured/)
  assert.match(out, /isCategoryListingPage/)
  assert.match(out, /hideFeaturedOnCategoryListing/)
  assert.match(out, /data-pw-listing-category/)
  assert.match(out, /querySelector\('\[data-pw-inline-visual-root\]'\)/)
  assert.match(out, /ensureFeaturedMarquee/)
  assert.match(out, /pwEnsureFeaturedMarquees/)
  assert.match(out, /syncFeaturedMarqueeClone/)
  assert.match(out, /data-pw-featured-live/)
  assert.match(out, /data-pw-featured-count/)
  assert.match(out, /featuredLiveComplete/)
  assert.match(out, /ensureFeaturedMarquee\(el\)/)
  assert.match(out, /data-pw-featured-clone/)
  assert.match(out, /FEATURED_LIMIT=16/)
  assert.match(out, /paintFeaturedCard/)
  assert.match(out, /shopImg\(tile\)/)
  assert.match(out, /cards\.indexOf\(card\)/)
  assert.doesNotMatch(out, /seen\[card\]/)
  assert.match(out, /categoryName/)
  assert.match(out, /data-pw-seed-name/)
  assert.match(out, /section\.pw-categories/)
  assert.match(out, /pw-cat-card/)
  assert.match(out, /pwShopLiveUiOff/)
  assert.match(out, /data-pw-pdp-bootstrap/)
  assert.match(out, /data-pw-pdp-slot="flash"/)
  assert.match(out, /\/reviews/)
  assert.match(out, /\/questions/)
  assert.match(out, /\/options/)
  assert.match(out, /data-pw-chat-bridge/)
  assert.match(out, /data-pw-chrome-toggle-bootstrap/)
  assert.match(out, /isPlacedCatBtn/)
  assert.match(out, /transferCatBox/)
  assert.match(out, /var props=\['position','inset','left','top','right','bottom','z-index'\]/)
  assert.doesNotMatch(out, /var props=\[[^\]]*'transform'[^\]]*\]/)
  assert.match(out, /bindCatPanelHover/)
  assert.match(out, /Math\.min\(720/)
  assert.match(out, /\/api\/site\/188-com-vn-rl56\/categories/)
  assert.match(out, /data-pw-seo-row/)
  assert.match(out, /fillSeoRow/)
  assert.match(out, /splitNavTree/)
  assert.match(out, /hydratePersonalizedNav/)
  assert.match(out, /takeRecentViewNavPills/)
  assert.match(out, /nav_pills/)
  assert.match(out, /data-pw-personalize-nav/)
  assert.match(out, /\/featured-categories\?limit=20/)
  assert.match(out, /pwShopInflight/)
  assert.match(out, /hydrateCatsInFlight/)
  assert.match(out, /FEATURED_FETCH_LIMIT=20/)
  assert.doesNotMatch(out, /header\.pw-header,\[data-pw-region="header"\]\.pw-header/)
  assert.match(out, /data-pw-slider-bootstrap/)
  assert.match(out, /data-pw-slide-wait/)
  assert.match(out, /data-pw-paper-tile-bootstrap/)
  assert.match(out, /data-pw-paper-tile/)
  assert.match(out, /data-pw-marketing-banner-bootstrap/)
  assert.match(out, /data-pw-marketing-banner-css/)
  assert.match(out, /<style data-pw-marketing-banner-css>[\s\S]*<\/style>\s*<\/head>/)
  assert.match(out, /\/api\/site\/188-com-vn-rl56\/marketing-banners/)
  assert.match(out, /data-pw-personalize-banner="birthday"/)
  assert.match(out, /var WAIT=6500/)
  assert.match(out, /var host=firstHost\(nodes\)/)
  assert.match(out, /data-pw-banner-live','off'/)
  assert.match(out, /data-pw-promo-carousel/)
  assert.match(out, /shopBannerImg/)
  assert.match(out, /__pwPromoTimer/)
  assert.match(out, /function boot\(\)/)
  assert.match(out, /live==='1'\|\|live==='off'/)
  assert.match(out, /insertAdjacentElement\('afterend'/)
  assert.doesNotMatch(out, /kind==='sale-calendar'\?'sale':kind/)
})

test('runtime scripts omit page-specific heavy bootstraps when their hooks are absent', () => {
  const out = injectPartnerShopRuntimeScriptsIntoHtml(
    '<!DOCTYPE html><html><head><style>[data-pw-pdp-slot]{display:none}.pw-pdp{color:red}' +
      '[data-pw-catalog]{display:grid}</style></head><body><header><form data-pw-search-form></form></header><main><p>Info</p></main>' +
      '<nav class="pw-pdp-sticky-nav" data-pw-chrome-kit="dock"></nav></body></html>',
    { siteSlug: 'plain-shop', locale: 'en' }
  )
  assert.doesNotMatch(out, /data-pw-catalog-bootstrap/)
  assert.doesNotMatch(out, /data-pw-outfit-bootstrap/)
  assert.doesNotMatch(out, /data-pw-personalization-bootstrap/)
  assert.doesNotMatch(out, /data-pw-pdp-bootstrap/)
  assert.doesNotMatch(out, /data-pw-marketing-banner-bootstrap/)
  assert.doesNotMatch(out, /data-pw-slider-bootstrap/)
  assert.doesNotMatch(out, /data-pw-paper-tile-bootstrap/)
  assert.match(out, /data-pw-search-bootstrap/)
  assert.match(out, /data-pw-shop-actions-bootstrap/)
})

test('live catalog hides saved demo cards before first paint and clears them before API hydration', () => {
  const html =
    '<!DOCTYPE html><html><head></head><body><main>' +
    '<section data-pw-catalog><div data-pw-grid><article data-pw-el="card">demo cũ</article></div></section>' +
    '</main></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, {
    siteSlug: 'demo-shop',
    locale: 'vi',
  })
  assert.match(out, /data-pw-live-products="loading"/)
  assert.match(out, /data-pw-catalog-first-paint-css/)
  assert.match(out, /\[data-pw-live-products="loading"\] \[data-pw-grid\]\{visibility:hidden!important\}/)
  assert.match(out, /\[data-pw-live-products="loading"\] \[data-pw-grid\] \*\{visibility:hidden!important\}/)
  assert.match(out, /grid\.innerHTML=''/)
  assert.match(out, /setAttribute\('data-pw-live-products','ready'\)/)
  assert.doesNotMatch(out, /else if\(grid\.children\.length\)/)
})

test('only product grid hosts get the loading stamp, not banner or catalog-lock attributes', () => {
  const out = injectPartnerShopRuntimeScriptsIntoHtml(
    '<!DOCTYPE html><html><head></head><body><main>' +
      '<section data-pw-personalize-banner="promo"><div data-pw-slide="0"></div></section>' +
      '<section data-pw-catalog><div data-pw-grid data-pw-catalog-lock="1"><article>demo</article></div></section>' +
      '</main></body></html>',
    { siteSlug: 'demo-shop', locale: 'vi' }
  )
  assert.doesNotMatch(out, /data-pw-personalize-banner="promo" data-pw-live-products/)
  assert.equal((out.match(/<section[^>]*data-pw-live-products="loading"/g) || []).length, 1)
  assert.equal((out.match(/<div[^>]*data-pw-live-products="loading"/g) || []).length, 0)
})

test('home personalization grids also hide and clear stale demo products before live data', () => {
  const out = injectPartnerShopRuntimeScriptsIntoHtml(
    '<!DOCTYPE html><html><head></head><body><main>' +
      '<section data-pw-personalize="recently-viewed"><div data-pw-grid><article>demo cũ</article></div></section>' +
      '<section data-pw-personalize="recommended"><div data-pw-grid><article>demo cũ</article></div></section>' +
      '<section data-pw-personalize="flash-sale"><div data-pw-grid><article>demo cũ</article></div></section>' +
      '</main></body></html>',
    { siteSlug: 'demo-shop', locale: 'vi' }
  )
  assert.equal((out.match(/<section[^>]*data-pw-live-products="loading"/g) || []).length, 3)
  assert.match(out, /data-pw-personalization-bootstrap/)
  assert.match(out, /function revealLiveProducts\(el\)/)
  assert.match(out, /getAttribute\('data-pw-live-products'\)==='loading'\)grid\.innerHTML=''/)
})

test('Sửa nhanh keeps catalog seed cards visible for authoring', () => {
  const out = injectPartnerShopReadOnlyRuntimeScriptsIntoHtml(
    '<!DOCTYPE html><html><head></head><body><section data-pw-catalog><div data-pw-grid>demo</div></section></body></html>',
    { siteSlug: 'demo-shop', locale: 'vi' }
  )
  assert.doesNotMatch(out, /data-pw-live-products="loading"/)
  assert.doesNotMatch(out, /data-pw-catalog-first-paint-css/)
})

test('injected storefront runtime scripts remain valid JavaScript', () => {
  const out = injectPartnerShopRuntimeScriptsIntoHtml(
    '<!DOCTYPE html><html><body><main></main></body></html>',
    { siteSlug: 'sale-parity-shop', locale: 'en' }
  )
  const scripts = [...out.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  assert.ok(scripts.length > 0)
  for (const script of scripts) {
    assert.doesNotThrow(() => new Function(script[1] ?? ''))
  }
})

test('editor stamp keeps chrome hooks and strips live API bootstraps', () => {
  const html =
    '<!DOCTYPE html><html><body>' +
    '<button class="pw-cat-btn">Danh mục</button>' +
    '<script data-pw-chrome-toggle-bootstrap>window.__liveCat=1</script>' +
    '<script data-pw-slider-bootstrap>window.__liveSlider=1</script>' +
    '<script data-pw-paper-tile-bootstrap>window.__livePaperTile=1</script>' +
    '<script data-pw-search-bootstrap>window.__liveSearch=1</script>' +
    '<script data-pw-lp-buy>window.__liveBuy=1</script>' +
    '<script data-pw-marketing-banner-bootstrap>window.__liveBanner=1</script>' +
    '<style data-pw-marketing-banner-css>.x{}</style>' +
    '<script id="pw-logo-home-link">window.__liveLogo=1</script>' +
    '</body></html>'
  const out = stampPartnerShopEditorHooksInHtml(html, { siteSlug: '188-shop' })
  assert.match(out, /data-pw-cat-toggle/)
  assert.doesNotMatch(out, /data-pw-chrome-toggle-bootstrap/)
  assert.doesNotMatch(out, /data-pw-slider-bootstrap/)
  assert.doesNotMatch(out, /window\.__liveSlider=1/)
  assert.doesNotMatch(out, /data-pw-paper-tile-bootstrap/)
  assert.doesNotMatch(out, /data-pw-search-bootstrap/)
  assert.doesNotMatch(out, /data-pw-personalization-bootstrap/)
  assert.doesNotMatch(out, /data-pw-birth-gender-prompt-bootstrap/)
  assert.doesNotMatch(out, /data-pw-marketing-banner-bootstrap/)
  assert.doesNotMatch(out, /data-pw-marketing-banner-css/)
  assert.doesNotMatch(out, /data-pw-lp-buy/)
  assert.doesNotMatch(out, /id="pw-logo-home-link"/)
  assert.doesNotMatch(out, /window\.__liveCat=1/)
  assert.doesNotMatch(out, /window\.__liveBuy=1/)
})

test('runtime scripts stamp leftover chrome-btn hrefs to the current shop slug', () => {
  const html =
    '<!DOCTYPE html><html><body>' +
    '<a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>' +
    '<a data-pw-chrome-btn="account" href="/account">TK</a>' +
    '<a data-pw-chrome-btn="wishlist" href="/wishlist">YT</a>' +
    '<a data-pw-chrome-btn="login" href="/login">Login</a>' +
    '<button class="pw-search-image-btn">Cam</button>' +
    '<button class="pw-cat-btn">Danh mục</button>' +
    '</body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, { siteSlug: '188-shop', locale: 'vi' })
  assert.match(out, /data-pw-chrome-btn="cart"[^>]*href="\/site\/188-shop\/cart"/)
  assert.match(out, /data-pw-chrome-btn="account"[^>]*href="\/site\/188-shop\/account"/)
  assert.match(out, /data-pw-chrome-btn="wishlist"[^>]*href="\/site\/188-shop\/wishlist"/)
  assert.match(out, /data-pw-chrome-btn="login"[^>]*href="\/site\/188-shop\/login"/)
  assert.match(out, /pw-search-image-btn[^>]*data-pw-image-search/)
  assert.match(out, /pw-cat-btn[^>]*data-pw-cat-toggle/)
  assert.match(out, /pw-cat-btn[^>]*data-pw-el="cat-toggle"/)
})

test('runtime scripts replace stale bootstraps so a new shop still gets current APIs', () => {
  const html =
    '<!DOCTYPE html><html><body><p>shop</p>' +
    '<script data-pw-search-bootstrap>window.__oldSearch=1</script></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, { siteSlug: 'hotel-shop', locale: 'vi' })
  assert.equal(out.includes('window.__oldSearch=1'), false)
  assert.match(out, /\/site\/hotel-shop\/search/)
  assert.equal(out.split('data-pw-search-bootstrap').length, 2)
})

test('runtime scripts do not duplicate bootstraps on a second inject', () => {
  const html = '<!DOCTYPE html><html><body><p>shop</p></body></html>'
  const once = injectPartnerShopRuntimeScriptsIntoHtml(html, { siteSlug: '188-shop', locale: 'vi' })
  const twice = injectPartnerShopRuntimeScriptsIntoHtml(once, { siteSlug: '188-shop', locale: 'vi' })
  assert.equal(twice.split('data-pw-search-bootstrap').length, 2)
  assert.equal(twice.split('data-pw-chrome-toggle-bootstrap').length, 2)
  assert.equal(twice.split('data-pw-chat-bridge').length, 2)
  assert.equal(twice.split('data-pw-cdn-image-retry').length, 2)
  assert.match(once, /__pwShopCdnImgRetry/)
})

test('runtime scripts replace a stale chat bridge and stamp Chat mua open attrs', () => {
  const html =
    '<!DOCTYPE html><html><body><button data-pw-chrome-btn="chat">Tư vấn</button>' +
    '<script data-pw-chat-bridge>window.__oldChatBridge=1</script></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, { siteSlug: '188-shop', locale: 'vi' })
  assert.equal(out.includes('window.__oldChatBridge=1'), false)
  assert.equal(out.split('data-pw-chat-bridge').length, 2)
  assert.match(out, /data-pw-chrome-btn="chat"[^>]*data-nanoai-open-chat/)
  assert.match(out, /window\.postMessage\(msg,'\*'\)/)
})

test('search bootstrap opens an image-search popover like 188 (paste / drop / choose file)', () => {
  const s = buildPartnerSiteSearchBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /querySelectorAll\(imageBtnSel\(\)\)/)
  assert.match(s, /pw-image-search-popover/)
  assert.match(s, /data-pw-image-choose/)
  assert.match(s, /Tìm theo ảnh/)
  assert.match(s, /Chọn ảnh từ máy/)
  assert.match(s, /data-pw-image-drop/)
  assert.match(s, /IMAGE_PATH/)
  assert.match(s, /\/site\/188-shop\/tim-theo-anh/)
  assert.match(s, /storePendingAndGo/)
  assert.match(s, /pw_pending_image_v1/)
  assert.match(s, /\/api\/fetch-image\?url=/)
  assert.match(s, /KHO_SALE_PATH/)
  assert.match(s, /data-pw-image-pop-react/)
  assert.doesNotMatch(s, /pw-search-results/)
  assert.match(s, /pwShopLiveUiOff/)
})

test('search bootstrap does not seed a second camera on /tim-kiem compose', () => {
  const s = buildPartnerSiteSearchBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /function stripComposeImageDupes/)
  assert.match(s, /pw-mobile-search-head/)
  assert.match(s, /if\(onMobileComposePage\(\)\|\|document\.querySelector\('\.pw-mobile-search'\)\)return;/)
  assert.match(s, /var anyBtn=document\.querySelector\('\[data-pw-image-search\], \.pw-search-image-btn, \.pw-shop-search-image'\)/)
  assert.match(s, /data-pw-image-search-fallback/)
  assert.match(s, /data-pw-image-pop-react/)
  assert.doesNotMatch(s, /header \.search, header form/)
  assert.doesNotMatch(s, /document\.querySelector\('header'\)/)
})

test('search bootstrap navigates to /search?q= like 188 home /?q= (no overlay fetch)', () => {
  const s = buildPartnerSiteSearchBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /SEARCH_PATH/)
  assert.match(s, /\/site\/188-shop\/search/)
  assert.match(s, /toPublicPath/)
  assert.match(s, /location\.assign\(dest\)/)
  assert.doesNotMatch(s, /\/api\/site\/188-shop\/search\/text/)
  assert.doesNotMatch(s, /limit','24'/)
})

test('search bootstrap opens /tim-kiem on every device like 188 /tim-kiem', () => {
  const s = buildPartnerSiteSearchBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /COMPOSE_PATH/)
  assert.match(s, /\/site\/188-shop\/tim-kiem/)
  assert.match(s, /isMobileSearchComposeFace/)
  assert.match(s, /goMobileCompose/)
  assert.match(s, /currentSearchQuery/)
  assert.match(s, /paintComposeQuery/)
  assert.match(s, /goMobileCompose\(currentSearchQuery\(\)\)/)
  assert.doesNotMatch(s, /addEventListener\('pointerdown'/)
  assert.match(s, /var dest=toPublicPath\(COMPOSE_PATH\)/)
  assert.match(s, /goShopLocation\(dest\)/)
  assert.match(s, /focusComposeInput/)
  assert.doesNotMatch(s, /pw-mobile-search-overlay/)
  assert.doesNotMatch(s, /pwMobileCompose/)
  assert.doesNotMatch(s, /history\.pushState/)
  assert.doesNotMatch(s, /input\.blur\(\)/)
  assert.doesNotMatch(s, /max-width:767px/)
  assert.match(s, /function goShopLocation\(dest\)\{\s*if\(pwShopLiveUiOff\(\)\)return;/)
  assert.match(s, /function isMobileSearchComposeFace\(\)\{\s*return true;/)
  assert.match(s, /goShopLocation/)
  assert.match(s, /var nested=false/)
  assert.match(s, /location\.assign\(dest\)/)
  assert.match(s, /target='_top'/)
  assert.match(s, /window\.top\.location\.assign/)
  assert.match(s, /pw-search-compose/)
})

test('search bootstrap paints history panel under the search box and keeps guest queries in localStorage', () => {
  const s = buildPartnerSiteSearchBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /HISTORY_API/)
  assert.match(s, /\/api\/site\/188-shop\/search\/history/)
  assert.match(s, /pw-search-history:188-shop/)
  assert.match(s, /data-pw-search-history/)
  assert.match(s, /\.pw-header-search,\.pw-shop-search-wrap/)
  assert.match(s, /openHistory/)
  assert.match(s, /historyLoggedIn/)
  assert.match(s, /readLocalHistory/)
  assert.match(s, /persistHistory/)
  assert.match(s, /__pwSearchMo/)
  assert.match(s, /pwSaleMoSkip/)
  assert.match(s, /Xóa tất cả lịch sử/)
  assert.match(s, /Lịch sử tìm kiếm/)
})

test('chrome toggle bootstrap hydrates the category panel from the public API', () => {
  const s = buildPartnerSiteChromeToggleBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /\/api\/site\/188-shop\/categories/)
  assert.match(s, /data-pw-el="cat-toggle"/)
  assert.match(s, /fillCatPanel/)
  assert.match(s, /normalizeCatBtns/)
  assert.doesNotMatch(s, /ensureCatWrap\(el\)/)
  assert.match(s, /data-pw-cat-hover-wrap/)
  assert.match(s, /normalizeAccountBtns/)
  assert.match(s, /normalizeLoginLinks/)
  assert.match(s, /hydrateLoginIdentity/)
  assert.match(s, /ACCOUNT_CACHE_PREFIX/)
  assert.match(s, /pw-account-cache-v1:/)
  assert.match(s, /readAccountCache/)
  assert.match(s, /writeAccountCache/)
  assert.match(s, /clearAccountCache/)
  assert.match(s, /paintLoginIdentity/)
  assert.match(s, /restoreLoginIdentity/)
  assert.match(s, /PROFILE_API/)
  assert.match(s, /\/api\/site\/188-shop\/personalization\/profile/)
  assert.match(s, /pw-login-avatar/)
  assert.match(s, /data-pw-login-identity/)
  assert.match(s, /stripLoginTextNodes/)
  assert.match(s, /loginHasLeftoverText/)
  assert.match(s, /nodeType===3/)
  assert.match(s, /data-pw-login-name/)
  assert.match(s, /data-pw-chrome-btn="categories"/)
  assert.match(s, /data-pw-chrome-btn="account"/)
  assert.match(s, /fillAccountPanel/)
  assert.match(s, /ACCOUNT_MENU/)
  assert.match(s, /deviceRoot/)
  assert.match(s, /ensureAccountWrap/)
  assert.match(s, /pw-bottom-nav a\[href\$="\/account"\]/)
  assert.match(s, /closest\('\.pw-bottom-nav,\.\pw-shop-bottom-nav'\)/)
  assert.match(s, /data-pw-account-fallback-href/)
  assert.match(s, /navigateAccountLogin/)
  assert.match(s, /expandAccountHref/)
  assert.match(s, /window\.top\.location\.href/)
  assert.match(s, /isAccountSubpathLink/)
  assert.match(s, /handleAccountClick/)
  assert.match(s, /applyLocalAuth/)
  assert.match(s, /function boot\(\)\{[\s\S]*?applyLocalAuth\(\);[\s\S]*?syncCatFace\(\);[\s\S]*?bindToggles\(\)/)
  assert.match(s, /flushPendingCatTap\(\)/)
  assert.match(s, /hydrateAuth\(function\(\)\{bindToggles\(\);\}\)/)
  assert.match(s, /if\(!syncRes\.ok\)/)
  assert.match(s, /clearClientGuestAccount/)
  assert.match(s, /__pwChromeToggleMo/)
  assert.match(s, /bindCatPanelHover/)
  assert.match(s, /Math\.min\(720/)
  assert.match(s, /pwShopLiveUiOff/)
  assert.match(s, /hydratePersonalizedNav/)
  assert.match(s, /pwShopInflightFetch/)
  assert.match(s, /hydrateCatsInFlight/)
  assert.match(s, /fetchFeaturedNavJson/)
  assert.match(s, /loginIdentityFailUntil/)
  assert.match(s, /applyFeaturedNav/)
  assert.match(s, /data-pw-nav-live/)
  assert.match(s, /Promise\.all\(\[catP,navP\]\)/)
  assert.match(s, /nav_pills/)
  assert.doesNotMatch(s, /header\.pw-header,\[data-pw-region="header"\]\.pw-header/)
  // Old bug: srcDoc iframe pathname is not /site/… → bare /account → NanoAI 404.
  assert.doesNotMatch(s, /test\(p\)\)return '\/account'/)
})

test('chrome toggle account login prefers /site/{slug}/account over bare /account', () => {
  const s = buildPartnerSiteChromeToggleBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /ACCOUNT_LOGIN_PATH="\/site\/188-shop\/account"/)
  assert.match(s, /SHOP_LOGIN_PATH="\/site\/188-shop\/login"/)
  assert.match(s, /function shopLoginHref/)
  assert.match(s, /return isLoggedIn\?\(ACCOUNT_LOGIN_PATH\|\|'\/account'\):shopLoginHref\(\)/)
  assert.match(s, /return ACCOUNT_LOGIN_PATH\|\|'\/account'/)
})

test('shop actions bootstrap hydrates Zalo\/Facebook from contact-channels API', async () => {
  const { buildPartnerSiteShopActionsBootstrapScript } = await import(
    '@/lib/partner-website/shop/build-partner-site-shop-actions-bootstrap-script'
  )
  const s = buildPartnerSiteShopActionsBootstrapScript({ siteSlug: '188-shop', locale: 'vi' })
  assert.match(s, /\/api\/site\/188-shop\/contact-channels/)
  assert.match(s, /\/api\/site\/188-shop\/lead/)
  assert.match(s, /\/api\/site\/188-shop\/promotions\/validate/)
  assert.match(s, /data-pw-chrome-btn="phone"/)
  assert.match(s, /wa.me/)
  assert.match(s, /bindShareLeadCoupon/)
  assert.match(s, /hydrateChromeBadges\(true\)/)
  assert.match(s, /pw-recently-viewed-updated/)
  assert.match(s, /function pwEnsureGuestSessionId/)
  assert.match(s, /pwClearNonCountChromeBadges\(document\)/)
  assert.match(s, /__pwChromeBadgeCache/)
  assert.match(s, /__pwFavoriteIdsCache/)
  assert.match(s, /__pwFavoriteFetchInFlight/)
  assert.match(s, /__pwFavoriteToggleInFlight/)
  assert.match(s, /data-pw-shop-actions-bound/)
  assert.match(s, /data-pw-shop-actions-events/)
  assert.match(s, /data-pw-shop-actions-mo/)
  assert.match(s, /__pwContactChannelsCache/)
  assert.match(s, /__pwContactFetchInFlight/)
  assert.match(s, /__pwAffiliateMeInflight/)
  assert.match(s, /if\(prev===aid\)return/)
  assert.match(s, /function mountAffiliateShareBar/)
  assert.match(s, /data-pw-affiliate-share/)
  assert.doesNotMatch(s, /paintAffiliateShareBarListenersUnused/)
  assert.match(s, /__pwShopHydrating/)
  assert.match(s, /hydrateContactChatLinks\(!!forceNetwork\)/)
  assert.match(s, /hydrateFavoriteButtons\(!!forceNetwork\)/)
  assert.match(s, /pwShopLiveUiOff/)
  assert.match(s, /selectedPdpOption\('size'\)/)
  assert.match(s, /selectedPdpOption\('color'\)/)
  assert.match(s, /selectedPdpQty/)
  assert.match(s, /function paintLikeCount/)
  assert.match(s, /function patchFavoriteCache/)
  assert.match(s, /function favoriteToggleBusy/)
  assert.match(s, /function bumpFavoriteFetchGen/)
  assert.match(s, /applyFavoriteToProduct\(id,next/)
  assert.doesNotMatch(s, /__pwFavoriteIdsCache=null/)
  assert.match(s, /likes_count/)
  assert.match(s, /data-pw-like-count/)
  assert.doesNotMatch(s, /function productCardNavUrl/)
  assert.doesNotMatch(s, /function prefetchProduct/)
  assert.doesNotMatch(s, /rel='prefetch'/)
  assert.doesNotMatch(s, /navigateShop\(dest\)/)
  assert.doesNotMatch(s, /addEventListener\('pointerdown',onPointerDown/)
  assert.match(s, /location\.assign/)
})

test('live runtime injects newsletter subscribe bootstrap when footer form is present', () => {
  const html =
    '<!DOCTYPE html><html><body><footer class="pw-footer"><form class="pw-newsletter" data-pw-newsletter="1"></form></footer></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, { siteSlug: 'demo-shop', locale: 'vi' })
  assert.match(out, /data-pw-newsletter-bootstrap/)
  assert.match(out, /\/api\/site\/demo-shop\/newsletter/)
  const editor = stampPartnerShopEditorHooksInHtml(out, { siteSlug: 'demo-shop' })
  assert.doesNotMatch(editor, /data-pw-newsletter-bootstrap/)
})

test('live runtime injects shop tracking bridge; Sửa nhanh strips it', () => {
  const html = '<!DOCTYPE html><html><body data-pw-page="home"><main></main></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, { siteSlug: 'demo-shop', locale: 'vi' })
  assert.match(out, /data-pw-shop-track-bridge/)
  assert.match(out, /__pwShopTrackEvent/)
  const editor = stampPartnerShopEditorHooksInHtml(out, { siteSlug: 'demo-shop' })
  assert.doesNotMatch(editor, /data-pw-shop-track-bridge/)
  const readOnly = injectPartnerShopReadOnlyRuntimeScriptsIntoHtml(html, { siteSlug: 'demo-shop', locale: 'vi' })
  assert.doesNotMatch(readOnly, /data-pw-shop-track-bridge/)
})

test('live hashed runtimes use defer src; expand restores bootstrap JS for tests', () => {
  const html =
    '<!DOCTYPE html><html><head></head><body data-pw-page="home"><main>' +
    '<section data-pw-catalog><div data-pw-grid></div></section>' +
    '</main></body></html>'
  const out = injectPartnerShopRuntimeScriptsIntoHtml(html, {
    siteSlug: 'demo-shop',
    locale: 'vi',
    hashedRuntimes: true,
  })
  assert.match(out, /src="\/pw-shop-runtime\/catalog\.demo-shop\.vi\.[a-f0-9]{12}\.js"/)
  assert.match(out, /data-pw-cdn-preconnect="1"/)
  assert.doesNotMatch(out, /<script[^>]*data-pw-catalog-bootstrap[^>]*>\s*function /)
  const expanded = expandPartnerShopHashedRuntimesForTest(out)
  assert.match(expanded, /function catalogAlreadySeeded/)
})
