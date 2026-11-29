import { describe, expect, it } from 'vitest'
import {
  CHROME_KIT_DOCK_ITEMS,
  CHROME_KIT_HEAD_ACTION_ITEMS,
  buildChromeKitFloatHostHtml,
  PARTNER_SHOP_CHROME_KIT_CSS,
  PW_CHROME_KIT_ATTR,
  PW_DOCK_SHOW_ATTR,
  PW_KIT_OFF_ATTR,
  PW_KIT_GAP_ATTR,
  PW_KIT_GAP_DEFAULT,
  PW_KIT_GAP_DEFAULT_COMPACT,
  PW_KIT_GAP_MAX,
  PW_TOPBAR_GAP_DEFAULT,
  PW_TOPBAR_EDGE_SHIFT_CSS,
  PW_KIT_X_ATTR,
  PW_KIT_X_MIN,
  buildChromeKitDockHtml,
  buildChromeKitHeadActionHtml,
  shopDockTryOnHtmlByLocale,
  buildChromeKitTopbarInnerHtml,
  buildChromeKitTopbarItemHtml,
  chromeKitGapDefaultForDevice,
  chromeKitHeadGroup,
  clampChromeKitGap,
  clampChromeKitShift,
  ensurePartnerSiteChromeKitInHtml,
  stripDuplicateHeadKitKindsInHtml,
  stripEscapedHeadChromeLeftoversInHtml,
  isChromeKitPickerKind,
  isMidCanvasFlowChromeKind,
  isPdpDockCtaLocked,
  isPdpDockFaceKind,
  isPdpDockNavKind,
  pinMidCanvasTopChromeInHtml,
  stripAuthorPinScreenInHtml,
  isChromeKitHeadSeatKind,
} from '@/lib/partner-website/shop/partner-site-chrome-kit'
import { buildPartnerSiteHeaderHtml } from '@/lib/partner-website/shop/build-partner-site-header-html'

describe('partner-site-chrome-kit', () => {
  it('seeds head actions with recently-viewed and hides extras on desktop', () => {
    const html = buildChromeKitHeadActionHtml({ locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(html).toContain('data-pw-chrome-btn="account"')
    expect(html).toContain('data-pw-chrome-btn="recently-viewed"')
    expect(html).toContain('data-pw-chrome-btn="cart"')
    expect(html).toContain(`${PW_CHROME_KIT_ATTR}="1"`)
    expect(html).not.toContain('data-pw-chrome-added="1"')
    expect(html).toContain('data-pw-chrome-btn="chat"')
    expect(html).toMatch(/data-pw-hidden="1"[^>]*data-pw-chrome-btn="chat"|data-pw-chrome-btn="chat"[^>]*data-pw-hidden="1"/)
  })

  it('does not seat Thanh trên text kinds into the Head icon row', () => {
    expect(isChromeKitHeadSeatKind('login')).toBe(false)
    expect(isChromeKitHeadSeatKind('favorites-link')).toBe(false)
    expect(isChromeKitHeadSeatKind('contact', 'text')).toBe(false)
    expect(isChromeKitHeadSeatKind('contact', '')).toBe(false)
    expect(isChromeKitHeadSeatKind('contact', 'icon-label-below')).toBe(true)
    expect(isChromeKitHeadSeatKind('account')).toBe(true)
    expect(isChromeKitHeadSeatKind('recently-viewed')).toBe(true)
    expect(isChromeKitHeadSeatKind('cart')).toBe(true)
    expect(isChromeKitHeadSeatKind('search')).toBe(false)
  })

  it('hides account on mobile head by default', () => {
    const html = buildChromeKitHeadActionHtml({ locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    expect(html).toMatch(/data-pw-hidden="1"[^>]*data-pw-chrome-btn="account"|data-pw-chrome-btn="account"[^>]*data-pw-hidden="1"/)
    expect(html).toMatch(/data-pw-chrome-btn="cart"/)
    expect(html).not.toMatch(/data-pw-chrome-btn="cart"[^>]*data-pw-hidden="1"/)
  })

  it('builds one dock with shop and pdp visibility', () => {
    const html = buildChromeKitDockHtml({ locale: 'vi', siteSlug: 'demo-shop' })
    expect(html).toContain(`${PW_DOCK_SHOW_ATTR}="shop"`)
    expect(html).toContain(`${PW_DOCK_SHOW_ATTR}="pdp"`)
    expect(html).toContain('pw-pdp-sticky-nav')
    expect(html).toContain('pw-pdp-sticky-ctas')
    expect(html).toContain('data-pw-pdp-home="1"')
    expect(html).toContain('data-pw-kit-lock="cta"')
    expect(html).toMatch(/data-pw-chrome-btn="account"[^>]*>[\s\S]*?<svg[\s\S]*?<\/svg>/)
    expect(html).toContain('data-pw-chrome-btn="try-on"')
    expect(html).toContain('data-pw-pdp-nav="1"')
    expect(html).toContain('data-pw-chrome-btn="buy-now"')
    expect(html).toContain('data-pw-pdp-add-cart="1"')
    expect(html).toMatch(/pw-pdp-sticky-copy/)
    expect(CHROME_KIT_DOCK_ITEMS).toHaveLength(16)
    expect(CHROME_KIT_HEAD_ACTION_ITEMS.length).toBeGreaterThanOrEqual(9)
  })

  it('seeds a hidden shop try-on on the dock, separate from the PDP face', () => {
    const html = buildChromeKitDockHtml({ locale: 'vi', siteSlug: 'demo-shop' })
    const nav = html.match(/<div\b[^>]*\bpw-pdp-sticky-nav\b[^>]*>[\s\S]*?<\/div>/i)?.[0] || ''
    const shopChunk = html.slice(0, html.indexOf('pw-pdp-sticky-nav'))
    expect(shopChunk).toMatch(
      /data-pw-chrome-btn="try-on"[^>]*data-pw-dock-show="shop"|data-pw-dock-show="shop"[^>]*data-pw-chrome-btn="try-on"/
    )
    expect(shopChunk).toMatch(
      /data-pw-chrome-btn="try-on"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="try-on"/
    )
    expect(shopChunk).toContain('data-nanoai-try-on')
    expect(nav).toMatch(
      /data-pw-chrome-btn="try-on"[^>]*data-pw-dock-show="pdp"|data-pw-dock-show="pdp"[^>]*data-pw-chrome-btn="try-on"/
    )
    expect(nav).toContain('data-pw-pdp-nav="1"')
    const next = ensurePartnerSiteChromeKitInHtml(
      `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
        <a data-pw-chrome-btn="home" data-pw-dock-show="shop">Home</a>
        <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
          <a data-pw-chrome-btn="home" data-pw-pdp-home="1" data-pw-dock-show="pdp">Home</a>
          <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp" data-pw-pdp-nav="1">Thử</button>
        </div>
      </nav>`,
      { locale: 'vi', siteSlug: 'demo-shop' }
    )
    const nextNav = next.match(/<div\b[^>]*\bpw-pdp-sticky-nav\b[^>]*>[\s\S]*?<\/div>/i)?.[0] || ''
    const nextShop = next.slice(0, next.indexOf('pw-pdp-sticky-nav'))
    expect(nextShop).toMatch(
      /data-pw-chrome-btn="try-on"[^>]*data-pw-dock-show="shop"|data-pw-dock-show="shop"[^>]*data-pw-chrome-btn="try-on"/
    )
    expect(nextNav).toContain('data-pw-chrome-btn="try-on"')
    expect(nextNav).toContain('data-pw-pdp-nav="1"')
  })

  it('exports shop dock try-on html separate from the PDP face', () => {
    const html = shopDockTryOnHtmlByLocale('demo-shop').vi
    expect(html).toMatch(
      /data-pw-chrome-btn="try-on"[^>]*data-pw-dock-show="shop"|data-pw-dock-show="shop"[^>]*data-pw-chrome-btn="try-on"/
    )
    expect(html).toMatch(
      /data-pw-chrome-btn="try-on"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="try-on"/
    )
    expect(html).toContain('data-nanoai-try-on')
    expect(html).not.toContain('data-pw-pdp-nav')
    expect(html).not.toContain('data-pw-dock-show="pdp"')
  })

  it('seeds hidden extra icons in the PDP sticky nav so the left 3 can swap', () => {
    const html = buildChromeKitDockHtml({ locale: 'vi', siteSlug: 'demo-shop' })
    const nav = html.match(/<div\b[^>]*\bpw-pdp-sticky-nav\b[^>]*>[\s\S]*?<\/div>/i)?.[0] || ''
    expect(nav).toContain('data-pw-pdp-home="1"')
    expect(nav).toContain('data-pw-chrome-btn="try-on"')
    expect(nav).toContain('data-pw-chrome-btn="favorite-product"')
    expect(nav).toContain('data-pw-chrome-btn="products"')
    expect(nav).toContain('data-pw-chrome-btn="cart"')
    expect(nav).toContain('data-pw-chrome-btn="account"')
    expect(nav).toContain('data-pw-pdp-nav="1"')
    expect(nav).toMatch(
      /data-pw-chrome-btn="products"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="products"/
    )
    const next = ensurePartnerSiteChromeKitInHtml(
      `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
        <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
          <a data-pw-chrome-btn="home" data-pw-pdp-home="1" data-pw-dock-show="pdp">Home</a>
          <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp">Try</button>
        </div>
        <div class="pw-pdp-sticky-ctas" data-pw-dock-show="pdp">
          <button data-pw-chrome-btn="add-cart" data-pw-kit-lock="cta">Cart</button>
          <button data-pw-chrome-btn="buy-now" data-pw-kit-lock="cta">Buy</button>
        </div>
      </nav>`,
      { locale: 'vi', siteSlug: 'demo-shop' }
    )
    const nextNav = next.match(/<div\b[^>]*\bpw-pdp-sticky-nav\b[^>]*>[\s\S]*?<\/div>/i)?.[0] || ''
    expect(nextNav).toContain('data-pw-chrome-btn="favorite-product"')
    expect(nextNav).toContain('data-pw-chrome-btn="products"')
    expect(nextNav).toContain('data-pw-pdp-nav="1"')
  })

  it('seeds a float kit with Chat mua visible and other icons hidden', () => {
    const html = buildChromeKitFloatHostHtml({ locale: 'vi', siteSlug: 'demo-shop' })
    expect(html).toContain(`${PW_CHROME_KIT_ATTR}="float"`)
    expect(html).toContain('data-pw-float-right="16"')
    expect(html).toContain('data-pw-float-stack-bottom="88"')
    expect(html).toContain('data-pw-float-gap="56"')
    expect(html).toContain('data-pw-float-size="44"')
    expect(html).toContain('--pw-float-size:44px')
    expect(html).toContain('data-pw-chrome-btn="chat"')
    expect(html).toContain('data-pw-chrome-btn="chat-zalo"')
    expect(html).toContain('data-pw-chrome-btn="topup"')
    expect(html).toContain('data-pw-chrome-float="1"')
    expect(html).toContain('data-pw-chrome-style="icon-circle"')
    expect(html).toContain('pw-chrome-icon-circle')
    expect(html).toContain('data-pw-chrome-size="44"')
    expect(html).toMatch(/data-pw-hidden="1"/)
    expect(html).not.toMatch(/data-pw-chrome-btn="chat"[^>]*data-pw-hidden="1"/)
    expect(html).not.toContain('data-pw-chrome-added="1"')
  })

  it('stamps missing kit items onto legacy header without hiding existing cart', () => {
    const legacy = `<header class="pw-header"><div class="pw-header-actions">
      <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
    </div></header>
    <nav class="pw-bottom-nav"><a data-pw-chrome-btn="home" href="/">Home</a></nav>`
    const next = ensurePartnerSiteChromeKitInHtml(legacy, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toContain(`${PW_CHROME_KIT_ATTR}="actions"`)
    expect(next).toContain(`${PW_CHROME_KIT_ATTR}="dock"`)
    expect(next).toContain(`${PW_CHROME_KIT_ATTR}="float"`)
    expect(next).toContain('data-pw-chrome-btn="recently-viewed"')
    expect(next).toContain('data-pw-chrome-btn="try-on"')
    expect(next).toContain('data-pw-chrome-btn="chat-zalo"')
    expect(next).not.toMatch(/data-pw-chrome-btn="cart"[^>]*data-pw-hidden="1"/)
    expect(next).toContain('pw-pdp-sticky-nav')
    expect(next).toContain('data-pw-kit-lock="cta"')
    expect(next).toContain('data-pw-pdp-home="1"')
  })

  it('does not stuff the PDP face into the nested category nav', () => {
    const html = `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
      <a data-pw-chrome-btn="home" data-pw-dock-show="shop" href="/">Trang chủ</a>
      <span class="pw-chrome-cat-wrap">
        <nav class="pw-shop-cat-panel" data-pw-cat-panel="1"><a href="/c/ao">Áo</a></nav>
      </span>
      <a data-pw-chrome-btn="cart" data-pw-dock-show="shop" href="/cart">Giỏ</a>
    </nav>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop' })
    const catStart = next.indexOf('pw-shop-cat-panel')
    const catEnd = next.indexOf('</nav>', catStart)
    const faceAt = next.indexOf('class="pw-pdp-sticky-nav"')
    const ctasAt = next.indexOf('class="pw-pdp-sticky-ctas"')
    expect(catStart).toBeGreaterThan(-1)
    expect(faceAt).toBeGreaterThan(catEnd)
    expect(ctasAt).toBeGreaterThan(catEnd)
    expect(next).toContain('data-pw-kit-lock="cta"')
    expect(next).toContain('data-pw-pdp-home="1"')
    const catChunk = next.slice(catStart, catEnd)
    expect(catChunk).not.toContain('pw-pdp-sticky-nav')
    expect(catChunk).not.toContain('THÊM GIỎ')
  })

  it('keeps the kit PDP face when a leftover pdp-bottom bar sits first', () => {
    const html = `<html><body data-pw-page="product">
<nav class="pw-bottom-nav pw-pdp-sticky" data-pw-pdp-bottom="1">
  <div class="pw-pdp-sticky-nav"><a data-pw-chrome-btn="home">Home leftover</a></div>
  <div class="pw-pdp-sticky-ctas"><button data-pw-chrome-btn="buy-now">Mua leftover</button></div>
</nav>
<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
  <a data-pw-chrome-btn="home" data-pw-dock-show="shop" href="/">Trang chủ</a>
  <a data-pw-chrome-btn="products" data-pw-dock-show="shop" href="/c">Sản phẩm</a>
  <a data-pw-chrome-btn="cart" data-pw-dock-show="shop" href="/cart">Giỏ</a>
</nav>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    expect(next).not.toContain('data-pw-pdp-bottom="1"')
    expect(next).not.toContain('Home leftover')
    expect(next).toContain('data-pw-chrome-kit="dock"')
    expect(next).toContain('pw-pdp-sticky-nav')
    expect(next).toContain('pw-pdp-sticky-ctas')
    expect(next).toContain('data-pw-chrome-btn="try-on"')
    expect(next).toContain('data-pw-chrome-btn="favorite-product"')
    expect(next).toContain('data-pw-kit-lock="cta"')
    expect(next).toContain('data-pw-pdp-home="1"')
  })

  it('rebuilds leftover incomplete PDP nav so Home Try-on Like sit beside the CTAs', () => {
    const html = `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
      <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
        <div class="pw-chrome-cat-wrap">
          <button data-pw-chrome-btn="categories" data-pw-hidden="1" data-pw-dock-show="pdp">Danh mục</button>
        </div>
      </div>
      <div class="pw-pdp-sticky-ctas" data-pw-dock-show="pdp">
        <button data-pw-chrome-btn="add-cart">Thêm giỏ</button>
        <button data-pw-chrome-btn="buy-now">Mua</button>
      </div>
    </nav>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop' })
    const navOpen = next.indexOf('pw-pdp-sticky-nav')
    const home = next.indexOf('data-pw-pdp-home="1"', navOpen)
    const tryOn = next.indexOf('data-pw-chrome-btn="try-on"', navOpen)
    const like = next.indexOf('data-pw-chrome-btn="favorite-product"', navOpen)
    const extra = next.indexOf('data-pw-chrome-btn="products"', navOpen)
    expect(home).toBeGreaterThan(navOpen)
    expect(tryOn).toBeGreaterThan(home)
    expect(like).toBeGreaterThan(tryOn)
    if (extra > navOpen) expect(extra).toBeGreaterThan(like)
    expect(next).toContain('data-pw-kit-lock="cta"')
  })

  it('seeds a shop Home when the dock only has the PDP Home face', () => {
    const html = `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
      <a data-pw-chrome-btn="products" data-pw-dock-show="shop" href="/c">Sản phẩm</a>
      <a data-pw-chrome-btn="cart" data-pw-dock-show="shop" href="/cart">Giỏ</a>
      <a data-pw-chrome-btn="account" data-pw-dock-show="shop" href="/account">Tài khoản</a>
      <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
        <a data-pw-chrome-btn="home" data-pw-pdp-home="1" data-pw-dock-show="pdp">Trang chủ</a>
        <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp">Thử</button>
        <button data-pw-chrome-btn="favorite-product" data-pw-dock-show="pdp">Thích</button>
      </div>
      <div class="pw-pdp-sticky-ctas" data-pw-dock-show="pdp">
        <button data-pw-chrome-btn="add-cart">Thêm giỏ</button>
        <button data-pw-chrome-btn="buy-now">Mua</button>
      </div>
    </nav>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    const shopHome = next.match(
      /<(?:a|button)\b[^>]*data-pw-chrome-btn=["']home["'][^>]*>/gi
    ) || []
    expect(shopHome.some((tag) => /data-pw-dock-show=["']shop["']/.test(tag) && !/data-pw-pdp-home=/.test(tag))).toBe(
      true
    )
    expect(next).toContain('data-pw-pdp-home="1"')
    expect((next.match(/data-pw-chrome-btn="home"/g) || []).length).toBeGreaterThanOrEqual(2)
  })

  it('keeps a visible shop Home as a dock sibling of the PDP face after ensure', () => {
    const html = `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
      <a data-pw-chrome-btn="home" data-pw-chrome-kit="1" data-pw-dock-show="shop" href="/">Trang chủ</a>
      <a data-pw-chrome-btn="notifications" data-pw-chrome-kit="1" data-pw-dock-show="shop" href="/n">Thông báo</a>
      <a data-pw-chrome-btn="account" data-pw-chrome-kit="1" data-pw-dock-show="shop" href="/account">Tài khoản</a>
      <a data-pw-chrome-btn="wishlist" data-pw-chrome-kit="1" data-pw-dock-show="shop" href="/w">Yêu thích</a>
      <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
        <a data-pw-chrome-btn="home" data-pw-pdp-home="1" data-pw-dock-show="pdp">Trang chủ</a>
        <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp">Thử</button>
        <button data-pw-chrome-btn="favorite-product" data-pw-dock-show="pdp">Thích</button>
      </div>
      <div class="pw-pdp-sticky-ctas" data-pw-dock-show="pdp">
        <button data-pw-chrome-btn="add-cart">Thêm giỏ</button>
        <button data-pw-chrome-btn="buy-now">Mua</button>
      </div>
    </nav>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    const dock = next.match(/<nav\b[^>]*data-pw-chrome-kit=["']dock["'][^>]*>[\s\S]*?<\/nav>/i)?.[0] || next
    const shopHomeTags = (dock.match(/<(?:a|button)\b[^>]*data-pw-chrome-btn=["']home["'][^>]*>/gi) || []).filter(
      (tag) => /data-pw-dock-show=["']shop["']/.test(tag) && !/data-pw-pdp-home=/.test(tag)
    )
    const faceAt = dock.indexOf('class="pw-pdp-sticky-nav"')
    const shopHomeAt = dock.indexOf(shopHomeTags[0] || '___missing___')
    expect(shopHomeTags.length).toBeGreaterThanOrEqual(1)
    expect(shopHomeAt).toBeGreaterThanOrEqual(0)
    expect(faceAt).toBeGreaterThan(shopHomeAt)
    expect(shopHomeTags.some((tag) => /data-pw-hidden=["']1["']/.test(tag))).toBe(false)
  })

  it('keeps a single shop Home when the dock already has two shop Homes', () => {
    const html = `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
      <a data-pw-chrome-btn="home" data-pw-dock-show="shop" href="/">Trang chủ</a>
      <a class="pw-icon-btn" data-pw-chrome-btn="home" data-pw-dock-show="shop" href="/">Trang chủ</a>
      <a data-pw-chrome-btn="products" data-pw-dock-show="shop" href="/c">Sản phẩm</a>
      <a data-pw-chrome-btn="cart" data-pw-dock-show="shop" href="/cart">Giỏ</a>
      <a data-pw-chrome-btn="account" data-pw-dock-show="shop" href="/account">Tài khoản</a>
      <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
        <a data-pw-chrome-btn="home" data-pw-pdp-home="1" data-pw-dock-show="pdp">Trang chủ</a>
        <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp">Thử</button>
        <button data-pw-chrome-btn="favorite-product" data-pw-dock-show="pdp">Thích</button>
      </div>
      <div class="pw-pdp-sticky-ctas" data-pw-dock-show="pdp">
        <button data-pw-chrome-btn="add-cart">Thêm giỏ</button>
        <button data-pw-chrome-btn="buy-now">Mua</button>
      </div>
    </nav>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    const dock = next.match(/<nav\b[^>]*data-pw-chrome-kit=["']dock["'][^>]*>[\s\S]*?<\/nav>/i)?.[0] || next
    const shopHomeTags = (dock.match(/<(?:a|button)\b[^>]*data-pw-chrome-btn=["']home["'][^>]*>/gi) || []).filter(
      (tag) => /data-pw-dock-show=["']shop["']/.test(tag) && !/data-pw-pdp-home=/.test(tag)
    )
    expect(shopHomeTags).toHaveLength(1)
    expect(dock).toContain('data-pw-pdp-home="1"')
    expect((dock.match(/data-pw-chrome-btn="home"/g) || []).length).toBe(2)
  })

  it('wraps a flat dock into the 188 PDP face and locks add-cart / buy', () => {
    const html = `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
      <a data-pw-chrome-btn="home" data-pw-dock-show="both" href="/">Trang chủ</a>
      <a data-pw-chrome-btn="products" data-pw-dock-show="shop" href="/c">Sản phẩm</a>
      <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp">Thử</button>
      <button data-pw-chrome-btn="add-cart" data-pw-dock-show="pdp">Thêm giỏ</button>
      <button data-pw-chrome-btn="buy-now" data-pw-dock-show="pdp">Mua</button>
    </nav>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop' })
    expect(next).toContain('pw-pdp-sticky-nav')
    expect(next).toContain('pw-pdp-sticky-ctas')
    expect(next).toContain('data-pw-pdp-home="1"')
    expect(next).toMatch(/data-pw-chrome-btn="add-cart"[^>]*data-pw-kit-lock="cta"|data-pw-kit-lock="cta"[^>]*data-pw-chrome-btn="add-cart"/)
    expect(next).toMatch(/data-pw-chrome-btn="home"[^>]*data-pw-dock-show="shop"|data-pw-dock-show="shop"[^>]*data-pw-chrome-btn="home"/)
    expect(next).not.toMatch(/data-pw-chrome-btn="home"[^>]*data-pw-dock-show="both"/)
  })

  it('absorbs escaped float buttons into an empty kit host instead of reseeding defaults', () => {
    const html = `<!DOCTYPE html><html><body>
<aside data-pw-chrome-kit="float" data-pw-float-right="24" data-pw-float-stack-bottom="100" data-pw-float-gap="60" data-pw-float-size="32"></aside>
<button data-pw-chrome-btn="chat" data-pw-chrome-float="1" data-pw-chrome-kit="1" data-pw-btn-color="#111111" data-pw-chrome-style="icon-circle" style="--pw-btn-color:#111111">Chat</button>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const kit = next.match(/<aside[^>]*data-pw-chrome-kit=["']float["'][^>]*>[\s\S]*?<\/aside>/i)?.[0] || ''
    expect(kit).toContain('data-pw-btn-color="#111111"')
    expect(kit).toContain('--pw-btn-color:#111111')
    expect(kit).toContain('data-pw-float-right="24"')
    expect((next.match(/data-pw-chrome-btn="chat"/g) || []).length).toBe(1)
    expect(next.indexOf('data-pw-btn-color="#111111"')).toBeGreaterThan(next.indexOf('data-pw-chrome-kit="float"'))
  })

  it('moves leftover float Chat mua out of the header into the kit and stamps a header-logo fallback', () => {
    const html = `<!DOCTYPE html><html><body>
<header class="pw-header">
  <a class="pw-brand" data-pw-logo-slot="header"><img class="pw-logo" src="https://cdn.example.com/messaging-partner/p/logo.png" alt=""/></a>
  <nav class="pw-nav-main"><a data-pw-el="nav-link">Hàng mới</a></nav>
  <button type="button" data-pw-chrome-btn="chat" data-pw-chrome-float="1" data-pw-chrome-style="icon-circle">
    <span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="https://cdn.example.com/results/u/studio_logo_1.png" alt=""/></span>
  </button>
</header>
<aside data-pw-chrome-kit="float" data-pw-float-right="16">
  <button type="button" data-pw-chrome-btn="chat" data-pw-chrome-float="1" data-pw-chrome-style="icon-circle">
    <span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="https://cdn.example.com/results/u/studio_logo_1.png" alt=""/></span>
  </button>
</aside>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, {
      locale: 'vi',
      siteSlug: 'demo-shop',
      device: 'desktop',
      chatIconLogoUrl: 'https://cdn.example.com/results/u/studio_logo_1.png',
      logoUrl: 'https://cdn.example.com/messaging-partner/p/logo.png',
    })
    const header = next.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || ''
    const kit = next.match(/<aside[^>]*data-pw-chrome-kit=["']float["'][^>]*>[\s\S]*?<\/aside>/i)?.[0] || ''
    expect(header).not.toMatch(
      /data-pw-chrome-btn="chat"[^>]*data-pw-chrome-float=["']1["']|data-pw-chrome-float=["']1["'][^>]*data-pw-chrome-btn="chat"/
    )
    expect(kit).toContain('data-pw-chrome-btn="chat"')
    expect(kit).toContain('data-pw-chat-logo-fallback="https://cdn.example.com/messaging-partner/p/logo.png"')
    expect((kit.match(/data-pw-chrome-btn="chat"/g) || []).length).toBe(1)
  })

  it('migrates legacy float icons to circles but keeps each button size', () => {
    const html = `<aside data-pw-chrome-kit="float" data-pw-float-right="16" data-pw-float-stack-bottom="88" data-pw-float-gap="56">
      <button data-pw-chrome-btn="chat" data-pw-chrome-float="1" data-pw-chrome-style="icon" data-pw-chrome-size="22" class="pw-chrome-icon-only">Chat</button>
      <a data-pw-chrome-btn="chat-zalo" data-pw-chrome-float="1" data-pw-chrome-style="icon-square" data-pw-chrome-size="48">Zalo</a>
    </aside>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toMatch(/data-pw-chrome-btn="chat"[^>]*data-pw-chrome-style="icon-circle"/)
    expect(next).toMatch(/data-pw-chrome-btn="chat"[^>]*pw-chrome-icon-circle/)
    expect(next).toMatch(/data-pw-chrome-btn="chat-zalo"[^>]*data-pw-chrome-style="icon-square"/)
    expect(next).toMatch(/data-pw-chrome-btn="chat"[^>]*data-pw-chrome-size="22"/)
    expect(next).toMatch(/data-pw-chrome-btn="chat-zalo"[^>]*data-pw-chrome-size="48"/)
    expect(next).toContain('data-pw-chrome-btn="topup"')
  })

  it('does not overwrite saved per-button float sizes when ensuring the kit', () => {
    const html = `<aside data-pw-chrome-kit="float" data-pw-float-right="16" data-pw-float-stack-bottom="88" data-pw-float-gap="56" data-pw-float-size="44">
      <button data-pw-chrome-btn="chat" data-pw-chrome-float="1" data-pw-chrome-style="icon-circle" data-pw-chrome-size="60">Chat</button>
      <a data-pw-chrome-btn="topup" data-pw-chrome-float="1" data-pw-chrome-style="icon-circle" data-pw-chrome-size="28">Top</a>
    </aside>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toMatch(/data-pw-chrome-btn="chat"[^>]*data-pw-chrome-size="60"/)
    expect(next).toMatch(/data-pw-chrome-btn="topup"[^>]*data-pw-chrome-size="28"/)
    expect(next).not.toMatch(/data-pw-chrome-btn="chat"[^>]*data-pw-chrome-size="44"/)
  })

  it('header factory emits kit hosts', () => {
    const { header, bottomNav } = buildPartnerSiteHeaderHtml({
      locale: 'vi',
      title: 'Demo',
      siteSlug: 'demo-shop',
      device: 'desktop',
    })
    expect(header).toContain(`${PW_CHROME_KIT_ATTR}="actions"`)
    expect(header).toContain(`${PW_CHROME_KIT_ATTR}="topbar"`)
    expect(header).toContain(`${PW_KIT_GAP_ATTR}="33"`)
    expect(header).toContain('data-pw-chrome-size="22"')
    expect(header).toContain('data-pw-chrome-btn="recently-viewed"')
    expect(bottomNav).toContain(`${PW_CHROME_KIT_ATTR}="dock"`)
    expect(bottomNav).toContain('data-pw-chrome-btn="add-cart"')
  })

  it('treats chrome buttons as kit-managed in the add picker', () => {
    expect(isChromeKitPickerKind('cart')).toBe(true)
    expect(isChromeKitPickerKind('chat-zalo')).toBe(true)
    expect(isChromeKitPickerKind('topup')).toBe(true)
    expect(isChromeKitPickerKind('back')).toBe(true)
    expect(CHROME_KIT_HEAD_ACTION_ITEMS.some((item) => item.kind === 'back')).toBe(false)
    expect(isChromeKitPickerKind('lead-form')).toBe(false)
    expect(isChromeKitPickerKind('stores')).toBe(false)
    expect(isMidCanvasFlowChromeKind('stores')).toBe(true)
    expect(isMidCanvasFlowChromeKind('wallet')).toBe(true)
    expect(isMidCanvasFlowChromeKind('cart')).toBe(false)
    expect(isMidCanvasFlowChromeKind('chat-zalo')).toBe(false)
    expect(isMidCanvasFlowChromeKind('back')).toBe(false)
    expect(isPdpDockCtaLocked('add-cart')).toBe(true)
    expect(isPdpDockCtaLocked('buy-now')).toBe(true)
    expect(isPdpDockCtaLocked('home')).toBe(false)
    expect(isPdpDockFaceKind('try-on')).toBe(false)
    expect(isPdpDockFaceKind('favorite-product')).toBe(true)
    expect(isPdpDockFaceKind('products')).toBe(false)
    expect(isPdpDockNavKind('home')).toBe(true)
    expect(isPdpDockNavKind('products')).toBe(true)
    expect(isPdpDockNavKind('account')).toBe(true)
    expect(isPdpDockNavKind('add-cart')).toBe(false)
    expect(chromeKitHeadGroup('laptop')).toBe('laptop')
    expect(chromeKitHeadGroup('desktop')).toBe('desktop')
    expect(chromeKitHeadGroup('tablet')).toBe('tablet')
  })

  it('uses icon-below labels on PC head and icon-only on phone', () => {
    const pc = buildChromeKitHeadActionHtml({ locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const laptop = buildChromeKitHeadActionHtml({ locale: 'vi', siteSlug: 'demo-shop', device: 'laptop' })
    expect(pc).toContain('data-pw-chrome-size="22"')
    expect(laptop).toContain('data-pw-chrome-size="22"')
    expect(pc).toContain('data-pw-chrome-style="icon-label-below"')
    expect(laptop).toContain('data-pw-chrome-style="icon-label-below"')
    expect(pc).toMatch(/data-pw-chrome-btn="cart"[^>]*data-pw-chrome-style="icon-label-below"|data-pw-chrome-style="icon-label-below"[^>]*data-pw-chrome-btn="cart"/)
    const mobile = buildChromeKitHeadActionHtml({ locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    expect(mobile).toContain('data-pw-chrome-size="22"')
    expect(mobile).toMatch(/data-pw-chrome-btn="cart"[^>]*pw-chrome-icon-only|pw-chrome-icon-only[^>]*data-pw-chrome-btn="cart"/)
    expect(mobile).not.toMatch(/data-pw-chrome-btn="cart"[^>]*icon-label-below/)
  })

  it('stamps categories as kit in the header factory', () => {
    const { header } = buildPartnerSiteHeaderHtml({
      locale: 'vi',
      title: 'Demo',
      siteSlug: 'demo-shop',
      device: 'desktop',
    })
    expect(header).toMatch(/data-pw-chrome-btn="categories"[^>]*data-pw-chrome-kit="1"|data-pw-chrome-kit="1"[^>]*data-pw-chrome-btn="categories"/)
  })

  it('ships live CSS for dock page visibility', () => {
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '[data-pw-chrome-added="1"][data-pw-chrome-btn]:not([data-pw-chrome-kit]){z-index:400!important}'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '[data-pw-chrome-style="icon-label-below"]:not([data-pw-hidden="1"])'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('[data-pw-page="product"]')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('html:has([data-pw-page="product"])')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain('html:has([data-pw-region="gallery"])')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain('html:has([data-pw-pdp-add-cart])')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('html[data-pw-page="product"]')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('pw-pdp-sticky-nav')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('.pw-pdp-sticky-nav [data-pw-hidden="1"]')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '.pw-bottom-nav[data-pw-chrome-kit="dock"] > [data-pw-hidden="1"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      'html .pw-bottom-nav[data-pw-chrome-kit="dock"] > a[data-pw-hidden="1"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      'html:has([data-pw-chrome-kit="dock"]) nav.pw-pdp-sticky:not([data-pw-chrome-kit])'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '.pw-shop:has([data-pw-chrome-kit="dock"]) nav.pw-pdp-sticky:not([data-pw-chrome-kit])'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain(
      '[data-pw-pdp-bottom] ~ .pw-bottom-nav[data-pw-chrome-kit="dock"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('flex:1 1 0')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toMatch(
      /\.pw-bottom-nav\[data-pw-chrome-kit="dock"\]\{display:flex!important/
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('[data-pw-chrome-kit="float"]{')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('display:contents')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain('flex-direction:column-reverse')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      'html:not([data-pw-page="product"]):not(:has([data-pw-page="product"])) .pw-bottom-nav[data-pw-chrome-kit="dock"] > [data-pw-chrome-btn="home"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '> [data-pw-chrome-btn="home"]:not([data-pw-pdp-home]):not([data-pw-dock-show="pdp"]) ~ [data-pw-chrome-btn="home"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '[data-pw-chrome-kit="dock"] > [data-pw-dock-show="pdp"]:not(.pw-pdp-sticky-nav):not(.pw-pdp-sticky-ctas):not([data-pw-hidden="1"])'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '[data-pw-chrome-kit="dock"] > [data-pw-dock-show="both"]:not(.pw-pdp-sticky-nav):not(.pw-pdp-sticky-ctas):not([data-pw-hidden="1"])'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('.pw-pdp-sticky-nav')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('flex-direction:row!important')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '> a:not([data-pw-dock-show="pdp"]):not([data-pw-dock-show="both"])'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('body > .pw-pdp-sticky-ctas')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('.pw-shop-cat-panel .pw-pdp-sticky-nav')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '.pw-pdp-sticky-ctas:not([data-pw-chrome-kit="dock"] .pw-pdp-sticky-ctas)'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '.pw-pdp-sticky-nav [data-pw-chrome-btn="try-on"] ~ [data-pw-chrome-btn="try-on"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '.pw-pdp-sticky-ctas [data-pw-chrome-btn="add-cart"] ~ [data-pw-chrome-btn="add-cart"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      'html[data-pw-page="product"] header [data-pw-chrome-btn="try-on"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      'html[data-pw-page="product"] header [data-pw-chrome-btn="favorite-product"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      'html[data-pw-page="product"] [data-pw-live-chrome] [data-pw-chrome-btn="try-on"]'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toMatch(
      /\.pw-pdp-sticky-nav \[data-pw-dock-show="pdp"\]:not\(\[data-pw-hidden="1"\]\)\{[^}]*align-items:center!important/
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toMatch(
      /\.pw-pdp-sticky-nav \[data-pw-dock-show="pdp"\]:not\(\[data-pw-hidden="1"\]\)\{[^}]*justify-content:center!important/
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('.pw-pdp-sticky-nav .pw-pdp-sticky-copy>span')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('white-space:nowrap!important')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toMatch(
      /\.pw-pdp-sticky-nav \[data-pw-dock-show="pdp"\]:not\(\[data-pw-hidden="1"\]\)\{[^}]*border:none!important/
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('.pw-pdp-sticky-nav .is-try,.pw-pdp-sticky-nav .is-fav')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '.pw-pdp-sticky-nav .is-try .pw-chrome-icon-wrap,.pw-pdp-sticky-nav .is-fav .pw-chrome-icon-wrap'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain(
      '.pw-pdp-sticky-nav .is-fav{color:#fff!important}'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain(
      '.pw-pdp-sticky-nav .is-fav svg{color:#fff!important;fill:none!important;stroke:currentColor!important}'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(
      '.pw-pdp-sticky-nav .is-fav[aria-pressed="true"] svg{color:var(--pw-primary)!important;fill:currentColor!important;stroke:currentColor!important}'
    )
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain('#e11d48')
  })

  it('drops buy-box duplicate try-on / add-cart from the PDP dock face', () => {
    const html = `<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
      <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
        <button class="is-try" data-pw-chrome-btn="try-on" data-pw-pdp-nav="1" data-pw-dock-show="pdp">Thử đồ</button>
        <button class="pw-shop-btn pw-shop-btn-outline" data-pw-chrome-btn="try-on">Thử đồ AI</button>
        <button class="is-fav" data-pw-chrome-btn="favorite-product" data-pw-pdp-nav="1">Thích</button>
        <button class="pw-shop-btn pw-shop-btn-outline" data-pw-chrome-btn="favorite-product">128</button>
      </div>
      <div class="pw-pdp-sticky-ctas" data-pw-dock-show="pdp">
        <button data-pw-chrome-btn="add-cart" data-pw-kit-lock="cta">Thêm giỏ</button>
        <button class="pw-shop-btn pw-shop-btn-cart" data-pw-chrome-btn="add-cart">Thêm vào giỏ</button>
        <button data-pw-chrome-btn="buy-now" data-pw-kit-lock="cta">Mua hàng</button>
      </div>
    </nav>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop' })
    const navOpen = next.indexOf('pw-pdp-sticky-nav')
    const navChunk = next.slice(navOpen, next.indexOf('pw-pdp-sticky-ctas', navOpen))
    expect(navChunk).toContain('is-try')
    expect(navChunk).not.toContain('Thử đồ AI')
    expect(navChunk).not.toContain('pw-shop-btn-outline')
    expect(next).toContain('data-pw-kit-lock="cta"')
    expect(next).toContain('Thêm giỏ')
    expect((next.match(/data-pw-chrome-btn="add-cart"/g) || []).length).toBe(1)
    expect((next.match(/data-pw-chrome-btn="try-on"/g) || []).filter(() => true).length).toBeGreaterThanOrEqual(1)
    expect(next).not.toContain('Thử đồ AI')
  })

  it('strips leftover in-flow THÊM GIỎ / MUA HÀNG sitting after the footer', () => {
    const html = `<!DOCTYPE html><html><body data-pw-page="product">
<main>pdp</main>
<footer>copy</footer>
<div class="pw-pdp-sticky-ctas">
  <button data-pw-chrome-btn="add-cart">THÊM GIỎ leftover</button>
  <button data-pw-chrome-btn="buy-now">MUA HÀNG leftover</button>
</div>
<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
  <div class="pw-pdp-sticky-nav" data-pw-dock-show="pdp">
    <a data-pw-chrome-btn="home" data-pw-pdp-home="1" data-pw-dock-show="pdp">Trang chủ</a>
    <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp">Thử đồ</button>
    <button data-pw-chrome-btn="favorite-product" data-pw-dock-show="pdp">Thích</button>
  </div>
  <div class="pw-pdp-sticky-ctas" data-pw-dock-show="pdp">
    <button data-pw-chrome-btn="add-cart" data-pw-kit-lock="cta">Thêm giỏ</button>
    <button data-pw-chrome-btn="buy-now" data-pw-kit-lock="cta">Mua hàng</button>
  </div>
</nav>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    expect(next).not.toContain('THÊM GIỎ leftover')
    expect(next).not.toContain('MUA HÀNG leftover')
    expect(next).toContain('data-pw-kit-lock="cta"')
    expect(next.match(/class="pw-pdp-sticky-ctas"/g)?.length).toBe(1)
  })

  it('wraps a flat homepage dock and hoists it out of a device wrapper', () => {
    const html = `<!DOCTYPE html><html><body>
<div class="pw-visual-desktop" data-pw-visual-device="desktop">
<nav class="pw-bottom-nav" data-pw-chrome-kit="dock">
  <a data-pw-chrome-btn="home" data-pw-dock-show="both" href="/">Trang chủ</a>
  <a data-pw-chrome-btn="products" data-pw-dock-show="shop" href="/c">Sản phẩm</a>
  <button data-pw-chrome-btn="try-on" data-pw-dock-show="pdp">Thử</button>
  <button data-pw-chrome-btn="favorite-product" data-pw-dock-show="pdp">Thích</button>
  <button data-pw-chrome-btn="add-cart" data-pw-dock-show="pdp">Thêm giỏ</button>
  <button data-pw-chrome-btn="buy-now" data-pw-dock-show="pdp">Mua</button>
</nav>
<p>mid</p>
</div>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, {
      locale: 'vi',
      siteSlug: 'demo-shop',
      device: 'mobile',
    })
    expect(next).toContain('pw-pdp-sticky-nav')
    expect(next).toContain('pw-pdp-sticky-ctas')
    const afterNav = next.slice(next.toLowerCase().lastIndexOf('</nav>'))
    expect(afterNav.replace(/\s+/g, '')).toMatch(/<\/nav><\/body>/i)
    expect(next).not.toMatch(
      /data-pw-visual-device="desktop"[\s\S]*data-pw-chrome-kit="dock"[\s\S]*<\/div>\s*<\/body>/i
    )
  })

  it('keeps head icon shift in-flow on the actions host', () => {
    expect(clampChromeKitShift(-999)).toBe(PW_KIT_X_MIN)
    expect(clampChromeKitShift(-200)).toBe(-200)
    expect(clampChromeKitShift(12.6)).toBe(13)
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('--pw-kit-x')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('transform:translateX(var(--pw-kit-x, 0px))')
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toContain('margin-right:calc(-1 * var(--pw-kit-x')
    const html = `<header class="pw-header"><div class="pw-header-actions" ${PW_KIT_X_ATTR}="-16">
      <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
    </div></header>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toContain(`${PW_KIT_X_ATTR}="-16"`)
    expect(next).toContain('--pw-kit-x:-16px')
    const fromCssOnly = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions" style="--pw-kit-x:-20px">
        <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' }
    )
    expect(fromCssOnly).toContain(`${PW_KIT_X_ATTR}="-20"`)
    expect(fromCssOnly).toContain('--pw-kit-x:-20px')
  })

  it('keeps head icon gap on the actions host without inventing a default', () => {
    expect(clampChromeKitGap(-4)).toBe(0)
    expect(clampChromeKitGap(12.4)).toBe(12)
    expect(clampChromeKitGap(99)).toBe(PW_KIT_GAP_MAX)
    expect(chromeKitGapDefaultForDevice('desktop')).toBe(PW_KIT_GAP_DEFAULT)
    expect(chromeKitGapDefaultForDevice('laptop')).toBe(33)
    expect(chromeKitGapDefaultForDevice('tablet')).toBe(6)
    expect(chromeKitGapDefaultForDevice('mobile')).toBe(PW_KIT_GAP_DEFAULT_COMPACT)
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain('gap:var(--pw-kit-gap, 33px)')
    const html = `<header class="pw-header"><div class="pw-header-actions" ${PW_KIT_GAP_ATTR}="16">
      <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
    </div></header>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toContain(`${PW_KIT_GAP_ATTR}="16"`)
    expect(next).toContain('--pw-kit-gap:16px')
    const fromCssOnly = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions" style="--pw-kit-gap:8px;--pw-kit-x:-12px">
        <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' }
    )
    expect(fromCssOnly).toContain(`${PW_KIT_GAP_ATTR}="33"`)
    expect(fromCssOnly).toContain('--pw-kit-gap:33px')
    expect(fromCssOnly).toContain(`${PW_KIT_X_ATTR}="-12"`)
    expect(fromCssOnly).toContain('--pw-kit-x:-12px')
    const laptopLegacy = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions" ${PW_KIT_GAP_ATTR}="6">
        <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'laptop' }
    )
    expect(laptopLegacy).toContain(`${PW_KIT_GAP_ATTR}="33"`)
    const tabletGap = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions" ${PW_KIT_GAP_ATTR}="6">
        <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'tablet' }
    )
    expect(tabletGap).toContain(`${PW_KIT_GAP_ATTR}="6"`)
    const zero = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions" ${PW_KIT_GAP_ATTR}="0">
        <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' }
    )
    expect(zero).toContain(`${PW_KIT_GAP_ATTR}="0"`)
    expect(zero).toContain('--pw-kit-gap:0px')
    const untouched = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions">
        <a data-pw-chrome-btn="cart" href="/cart">Giỏ</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' }
    )
    expect(untouched).not.toContain(PW_KIT_GAP_ATTR)
    expect(untouched).not.toContain('--pw-kit-gap')
  })

  it('stamps Thanh trên kit-x / kit-gap on the inner without remapping Head icon rhythm', () => {
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(`gap:var(--pw-kit-gap, ${PW_TOPBAR_GAP_DEFAULT}px)`)
    expect(PARTNER_SHOP_CHROME_KIT_CSS).toContain(PW_TOPBAR_EDGE_SHIFT_CSS)
    expect(PARTNER_SHOP_CHROME_KIT_CSS).not.toMatch(/\.pw-topbar-inner[^{]*\{[^}]*transform:translateX/)
    const html = `<header class="pw-header"><div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner" ${PW_KIT_X_ATTR}="-12" ${PW_KIT_GAP_ATTR}="8">
      <a data-pw-chrome-btn="contact" href="/contact">Liên hệ</a>
    </div></div></header>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const inner = next.match(/<div[^>]*pw-topbar-inner[^>]*>/)?.[0] || ''
    expect(inner).toContain(`${PW_KIT_X_ATTR}="-12"`)
    expect(inner).toContain('--pw-kit-x:-12px')
    expect(inner).toContain(`${PW_KIT_GAP_ATTR}="8"`)
    expect(inner).toContain('--pw-kit-gap:8px')
    expect(inner).not.toContain(`${PW_KIT_GAP_ATTR}="33"`)
    const laptopKeep18 = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner" ${PW_KIT_GAP_ATTR}="18">
        <a data-pw-chrome-btn="contact" href="/contact">Liên hệ</a>
      </div></div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'laptop' }
    )
    const laptopInner = laptopKeep18.match(/<div[^>]*pw-topbar-inner[^>]*>/)?.[0] || ''
    expect(laptopInner).toContain(`${PW_KIT_GAP_ATTR}="18"`)
    expect(laptopInner).not.toContain(`${PW_KIT_GAP_ATTR}="33"`)
  })

  it('releases full-bleed topbar inner onto the icon column and keeps a negative Cách lề', () => {
    const html = `<header class="pw-header"><div class="pw-topbar" data-pw-region="topbar" data-pw-kit-x="-115"><div class="pw-container pw-topbar-inner" style="position: relative !important; width: 100% !important; min-width: 100% !important; max-width: none !important;--pw-kit-x:-115px;--pw-kit-gap:36px" data-pw-kit-x="-115" data-pw-kit-gap="36">
      <a data-pw-chrome-btn="contact" href="/contact">Liên hệ</a>
    </div></div></header>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const inner = next.match(/<div[^>]*pw-topbar-inner[^>]*>/)?.[0] || ''
    expect(inner).not.toMatch(/width:\s*100%/i)
    expect(inner).not.toMatch(/min-width:\s*100%/i)
    expect(inner).not.toMatch(/max-width:\s*none/i)
    expect(inner).toContain('data-pw-kit-x="5"')
    expect(inner).toContain('--pw-kit-x:5px')
    expect(inner).toContain('data-pw-kit-gap="36"')
    const again = ensurePartnerSiteChromeKitInHtml(next, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const innerAgain = again.match(/<div[^>]*pw-topbar-inner[^>]*>/)?.[0] || ''
    expect(innerAgain).toContain('data-pw-kit-x="5"')
    expect(innerAgain).not.toContain('data-pw-kit-x="125"')
    const zero = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner" style="width: 100% !important; min-width: 100% !important; max-width: none !important">
        <a data-pw-chrome-btn="contact" href="/contact">Liên hệ</a>
      </div></div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' }
    )
    const zeroInner = zero.match(/<div[^>]*pw-topbar-inner[^>]*>/)?.[0] || ''
    expect(zeroInner).not.toMatch(/width:\s*100%/i)
    expect(zeroInner).not.toContain('data-pw-kit-x=')
  })

  it('bumps leftover desktop head icon size 26 and 20 to 22 without touching custom or other devices', () => {
    const desktop = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions">
        <a data-pw-chrome-btn="cart" data-pw-chrome-size="26" style="--pw-chrome-size:26px" href="/cart">Giỏ</a>
        <a data-pw-chrome-btn="account" data-pw-chrome-size="24" style="--pw-chrome-size:24px" href="/account">Tài khoản</a>
        <a data-pw-chrome-btn="recently-viewed" data-pw-chrome-size="20" style="--pw-chrome-size:20px" href="/recently-viewed">Vừa xem</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' }
    )
    expect(desktop).toMatch(/data-pw-chrome-btn="cart"[^>]*data-pw-chrome-size="22"/)
    expect(desktop).toMatch(/data-pw-chrome-btn="account"[^>]*data-pw-chrome-size="24"/)
    expect(desktop).toMatch(/data-pw-chrome-btn="recently-viewed"[^>]*data-pw-chrome-size="22"/)
    const laptop = ensurePartnerSiteChromeKitInHtml(
      `<header class="pw-header"><div class="pw-header-actions">
        <a data-pw-chrome-btn="cart" data-pw-chrome-size="18" href="/cart">Giỏ</a>
        <a data-pw-chrome-btn="account" data-pw-chrome-size="24" href="/account">Tài khoản</a>
      </div></header>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'laptop' }
    )
    expect(laptop).toMatch(/data-pw-chrome-btn="cart"[^>]*data-pw-chrome-size="22"/)
    expect(laptop).toMatch(/data-pw-chrome-btn="account"[^>]*data-pw-chrome-size="24"/)
  })

  it('resets leftover drag on in-flow header search so it can sit in the middle', () => {
    const html = `<header class="pw-header"><div class="pw-header-main">
      <div class="pw-brand-cluster"></div>
      <div class="pw-header-search" data-pw-el="search" data-pw-user-move="1" style="flex: 0 0 auto !important; width: 280px !important; max-width: none !important;">
        <form class="pw-search-form"></form>
      </div>
      <div class="pw-header-actions"><a data-pw-chrome-btn="cart" href="/cart">Giỏ</a></div>
    </div></header>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).not.toMatch(/pw-header-search[^>]*data-pw-user-move/)
    expect(next).not.toMatch(/pw-header-search[^>]*width:\s*280px/)
  })

  it('converts leftover header search input into /tim-kiem on desktop too', () => {
    const html = `<html data-pw-edit-device="desktop"><header class="pw-header">
      <div class="pw-header-search" data-pw-el="search">
        <form class="pw-search-form" data-pw-search-form>
          <input data-pw-search type="search" name="q" placeholder="Tìm sản phẩm…"/>
          <button type="button" class="pw-search-image-btn" data-pw-image-search>cam</button>
          <button type="submit" class="pw-search-submit">TÌM</button>
        </form>
        <div data-pw-search-history data-pw-search-history-panel="1" hidden></div>
      </div>
    </header></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, {
      locale: 'vi',
      siteSlug: 'demo-shop',
      device: 'desktop',
    })
    expect(next).toContain('pw-search-compose')
    expect(next).toContain('/site/demo-shop/tim-kiem')
    expect(next).not.toMatch(/data-pw-search type="search"/)
  })

  it('converts leftover mobile header search input into /tim-kiem like 188', () => {
    const html = `<html data-pw-edit-device="mobile"><header class="pw-header">
      <div class="pw-header-search" data-pw-el="search">
        <form class="pw-search-form" data-pw-search-form>
          <input data-pw-search type="search" name="q" placeholder="Tìm sản phẩm…"/>
          <button type="button" class="pw-search-image-btn" data-pw-image-search>cam</button>
          <button type="submit" class="pw-search-submit">TÌM</button>
        </form>
        <div data-pw-search-history data-pw-search-history-panel="1" hidden></div>
      </div>
    </header></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, {
      locale: 'vi',
      siteSlug: 'demo-shop',
      device: 'mobile',
    })
    expect(next).toContain('pw-search-compose')
    expect(next).toContain('/site/demo-shop/tim-kiem')
    expect(next).toContain('target="_top"')
    expect(next).not.toMatch(/data-pw-search type="search"/)
    expect(next).toContain('data-pw-image-search')
  })

  it('strips search compose target=_top when authoring Sửa nhanh', () => {
    const html = `<html data-pw-edit-device="desktop"><header class="pw-header">
      <div class="pw-header-search" data-pw-el="search">
        <a class="pw-search-compose" href="/site/demo-shop/tim-kiem" target="_top"><span>Tìm sản phẩm…</span></a>
      </div>
    </header></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, {
      locale: 'vi',
      siteSlug: 'demo-shop',
      device: 'desktop',
      targetTop: false,
    })
    expect(next).toContain('pw-search-compose')
    expect(next).not.toMatch(/<(?:a)[^>]*(?:pw-search-compose|pw-search-submit)[^>]*target="_top"/i)
    expect(next).not.toMatch(/<(?:a)[^>]*target="_top"[^>]*(?:pw-search-compose|pw-search-submit)/i)
  })

  it('keeps an absolutely placed search box', () => {
    const html = `<header class="pw-header"><div class="pw-header-main">
      <div class="pw-header-search" data-pw-el="search" data-pw-user-move="1" data-pw-placement="scene-absolute" style="width:280px">
        <form class="pw-search-form"></form>
      </div>
    </div></header>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toContain('data-pw-user-move="1"')
    expect(next).toContain('data-pw-placement="scene-absolute"')
    expect(next).toContain('width:280px')
  })

  it('strips escaped Yêu thích and topbar-inner on main but keeps stock topbar', () => {
    const leftover = `<main class="pw-shop-main" data-pw-scene-root="1">
<div class="pw-container pw-topbar-inner" data-pw-coordinate-root="scene" data-pw-placement="scene-absolute" style="position: absolute !important; width: 1440px"></div>
<a href="/site/demo-shop/wishlist" data-pw-el="link" data-pw-chrome-btn="favorites-link" data-pw-device="laptop" data-pw-chrome-count="1" data-pw-chrome-style="text" data-pw-user-move="1" data-pw-chrome-added="1" data-pw-placement="scene-absolute">Yêu thích</a>
<a href="/site/demo-shop/stores" data-pw-chrome-added="1" data-pw-chrome-btn="stores">Cửa hàng</a>
</main>`
    const stripped = stripEscapedHeadChromeLeftoversInHtml(leftover)
    expect(stripped).not.toContain('favorites-link')
    expect(stripped).not.toContain('Yêu thích')
    expect(stripped).not.toContain('pw-topbar-inner')
    expect(stripped).toContain('data-pw-chrome-btn="stores"')
    expect(stripped).toContain('Cửa hàng')

    const stock = `<div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner">
      <a href="/contact" data-pw-el="link" data-pw-chrome-btn="contact">Liên hệ</a>
      <a href="/wishlist" data-pw-el="link" data-pw-chrome-btn="favorites-link">Yêu thích</a>
      <a href="/account" data-pw-el="link" data-pw-chrome-btn="login">Đăng nhập</a>
    </div></div>
    <main><a data-pw-chrome-added="1" data-pw-chrome-btn="login" data-pw-chrome-style="icon-circle">Đăng nhập</a></main>`
    const kept = stripEscapedHeadChromeLeftoversInHtml(stock)
    expect(kept).toContain('data-pw-chrome-btn="favorites-link"')
    expect(kept).toContain('pw-topbar-inner')
    expect(kept).toContain('data-pw-chrome-btn="contact"')
    expect(kept).toMatch(/data-pw-chrome-style="icon-circle"[^>]*>Đăng nhập/)

    const viaEnsure = ensurePartnerSiteChromeKitInHtml(
      `<!DOCTYPE html><html><body>${leftover}<nav class="pw-bottom-nav" data-pw-chrome-kit="dock"></nav></body></html>`,
      { locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' }
    )
    expect(viaEnsure).not.toContain('favorites-link')
    expect(viaEnsure).not.toContain('pw-topbar-inner')
    expect(viaEnsure).toContain('data-pw-chrome-btn="stores"')
  })

  it('strips leftover topbar login and kit cart from listing main but keeps header copies', () => {
    const leftoverLogin =
      '<a data-pw-el="link" class="pw-chrome-link" data-pw-chrome-btn="login" data-pw-chrome-kit="1" data-pw-chrome-style="text" data-pw-chrome-glyph="login" data-pw-chrome-size="22" href="/site/gudo-vn-3f93/account" data-pw-login-identity="1" data-pw-login-name="Phùng Hậu"><img class="pw-login-avatar" src="https://example.test/a.jpg" alt=""><span class="pw-chrome-btn-label">Phùng Hậu</span></a>'
    const leftoverCart =
      '<a data-pw-chrome-btn="cart" data-pw-chrome-kit="1" href="/site/gudo-vn-3f93/cart"><span class="pw-cart-badge pw-shop-cart-badge" data-pw-chrome-badge="">1</span></a>'
    const html = `<header class="pw-header" data-pw-region="header">
      <div class="pw-topbar" data-pw-region="topbar"><div class="pw-topbar-inner">
        <a data-pw-el="link" class="pw-chrome-link" data-pw-chrome-btn="login" data-pw-chrome-kit="1" data-pw-chrome-style="text" href="/account">Phùng Hậu header</a>
      </div></div>
      <div class="pw-header-actions">
        <a data-pw-chrome-btn="cart" data-pw-chrome-kit="1" href="/cart">Giỏ header<span class="pw-cart-badge">2</span></a>
      </div>
    </header>
    <main class="pw-shop-main pw-page-shell" data-pw-scene-root="1">
      <header class="pw-page-head">
        <h1>Túi đeo chéo &amp; bucket Nữ</h1>
        ${leftoverLogin}
        <div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner">
          <a data-pw-el="link" data-pw-chrome-btn="contact" data-pw-chrome-kit="1" data-pw-chrome-style="text">Liên hệ giữa</a>
          ${leftoverCart}
        </div></div>
      </header>
      <a data-pw-chrome-added="1" data-pw-chrome-btn="login" data-pw-chrome-style="icon-circle">Đăng nhập giữa</a>
    </main>`
    const stripped = stripEscapedHeadChromeLeftoversInHtml(html)
    expect(stripped).toContain('Phùng Hậu header')
    expect(stripped).toContain('Giỏ header')
    expect(stripped).toMatch(/data-pw-chrome-style="icon-circle"[^>]*>Đăng nhập giữa/)
    expect(stripped).not.toContain('data-pw-login-name="Phùng Hậu"')
    expect(stripped).not.toContain('pw-shop-cart-badge')
    expect(stripped).not.toContain('Liên hệ giữa')
    expect(stripped).not.toMatch(/pw-page-head[\s\S]*pw-topbar/)
    expect(stripped).toContain('Túi đeo chéo')
  })

  it('drops a duplicate laptop header cart so hide/show lists one Giỏ hàng', () => {
    const html = `<!DOCTYPE html><html><body>
<header class="pw-header">
  <div class="pw-header-actions">
    <a data-pw-chrome-btn="cart" data-pw-chrome-kit="1" data-pw-chrome-style="icon-label-below" href="/cart">Giỏ kit</a>
  </div>
  <div class="pw-header-actions">
    <a data-pw-chrome-btn="cart" data-pw-chrome-style="icon-label-below" href="/cart">Giỏ leftover</a>
  </div>
</header>
<aside data-pw-chrome-kit="float"><a data-pw-chrome-btn="chat" data-pw-chrome-float="1">Chat mua</a></aside>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, {
      locale: 'vi',
      siteSlug: 'demo-shop',
      device: 'laptop',
    })
    const header = next.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || ''
    const actions = header.match(/<div[^>]*pw-header-actions[\s\S]*?<\/div>/i)?.[0] || ''
    expect(actions.match(/data-pw-chrome-btn="cart"/g)).toHaveLength(1)
    expect(header).toContain('Giỏ kit')
    expect(header).not.toContain('Giỏ leftover')
    expect(header.match(/pw-header-actions/g)).toHaveLength(1)
    expect(next).toContain('data-pw-chrome-float="1"')
    expect(next).toContain('Chat mua')
  })

  it('keeps the kit cart when two carts sit in the same header-actions', () => {
    const html = `<header class="pw-header"><div class="pw-header-actions">
      <a data-pw-chrome-btn="cart" href="/cart">Leftover</a>
      <a data-pw-chrome-btn="cart" data-pw-chrome-kit="1" data-pw-chrome-style="icon-label-below" href="/cart">Kit</a>
    </div></header>`
    const next = stripDuplicateHeadKitKindsInHtml(html)
    expect(next.match(/data-pw-chrome-btn="cart"/g)).toHaveLength(1)
    expect(next).toContain('Kit')
    expect(next).not.toContain('Leftover')
  })

  it('does not drop a hidden kit cart in favor of a leftover duplicate', () => {
    const html = `<header class="pw-header"><div class="pw-header-actions">
      <a data-pw-chrome-btn="cart" data-pw-hidden="1" data-pw-chrome-kit="1" href="/cart">Kit ẩn</a>
      <a data-pw-chrome-btn="cart" href="/cart">Leftover hiện</a>
    </div></header>`
    const next = stripDuplicateHeadKitKindsInHtml(html)
    expect(next.match(/data-pw-chrome-btn="cart"/g)).toHaveLength(1)
    expect(next).toContain('Kit ẩn')
    expect(next).not.toContain('Leftover hiện')
  })

  it('strips leftover pin-to-screen but keeps chrome float kit', () => {
    const html = `<!DOCTYPE html><html><body>
<nav><a data-pw-el="nav-link" data-pw-pin-screen="1" data-pw-placement="viewport-fixed" data-pw-fixed-x="12">Khuyến mãi</a></nav>
<aside data-pw-chrome-kit="float"><a data-pw-chrome-btn="chat" data-pw-chrome-float="1" data-pw-pin-screen="1">Chat mua</a></aside>
</body></html>`
    const next = stripAuthorPinScreenInHtml(html)
    expect(next).not.toMatch(/data-pw-el="nav-link"[^>]*data-pw-pin-screen/)
    expect(next).not.toMatch(/data-pw-el="nav-link"[^>]*viewport-fixed/)
    expect(next).toContain('Khuyến mãi')
    expect(next).toContain('data-pw-chrome-float="1"')
    expect(next).toContain('data-pw-pin-screen="1"')

    const viaEnsure = ensurePartnerSiteChromeKitInHtml(html, {
      locale: 'vi',
      siteSlug: 'demo-shop',
      device: 'mobile',
    })
    expect(viaEnsure).not.toMatch(/data-pw-el="nav-link"[^>]*data-pw-pin-screen/)
    expect(viaEnsure).toContain('data-pw-chrome-kit="float"')
  })

  it('pins mid-page store and wallet buttons to the top scene and keeps coordinates', () => {
    const html = `<!DOCTYPE html><html><body>
<main>
<section data-pw-region="banner">Hero</section>
<section data-pw-region="catalog" data-pw-catalog><h2>CÓ THỂ BẠN THÍCH</h2></section>
</main>
<div data-pw-added-chrome-slot="1"><a data-pw-chrome-added="1" data-pw-chrome-btn="stores" data-pw-placement="scene-absolute" data-pw-box-x="12" data-pw-scene="1" data-pw-device="desktop" style="position:absolute;left:80px;top:40px">Cửa hàng</a></div>
<a data-pw-chrome-added="1" data-pw-chrome-btn="wallet" data-pw-user-move="1" style="transform:translate(20px,8px)">Ví quà</a>
</body></html>`
    const next = pinMidCanvasTopChromeInHtml(html)
    expect(next).not.toContain('data-pw-added-chrome-slot="1"')
    expect(next).toContain('data-pw-chrome-btn="stores"')
    expect(next).toContain('data-pw-chrome-btn="wallet"')
    expect(next).toContain('data-pw-placement="scene-absolute"')
    expect(next).toContain('data-pw-box-x="12"')
    expect(next).toContain('data-pw-scene="4"')
    expect(next).not.toContain('data-pw-scene="1"')
    expect(next).not.toContain('data-pw-device="desktop"')
    expect(next).toContain('Cửa hàng')
    expect(next).toContain('Ví quà')
  })

  it('stamps topbar kit and builds text links without device coords', () => {
    const seeded = buildPartnerSiteHeaderHtml({
      locale: 'vi',
      title: 'Demo',
      siteSlug: 'demo-shop',
      device: 'desktop',
    }).header
    expect(seeded).toContain(`${PW_CHROME_KIT_ATTR}="topbar"`)
    expect(seeded).toContain('data-pw-chrome-btn="contact"')
    expect(seeded).toContain('data-pw-chrome-btn="favorites-link"')
    expect(seeded).toContain('data-pw-chrome-btn="login"')
    const factoryInner = buildChromeKitTopbarInnerHtml({ locale: 'vi', siteSlug: 'demo-shop' })
    expect(factoryInner).toContain('data-pw-chrome-btn="faq"')
    expect(factoryInner).toMatch(
      /data-pw-chrome-btn="faq"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="faq"/
    )
    expect(factoryInner).not.toMatch(/data-pw-chrome-btn="contact"[^>]*data-pw-hidden="1"/)

    const html = `<!DOCTYPE html><html><body>
<header class="pw-header">
  <div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner">
    <a href="/contact" data-pw-el="link" data-pw-chrome-btn="contact">Liên hệ</a>
    <a href="/login" data-pw-el="link" data-pw-chrome-btn="login">Đăng nhập</a>
  </div></div>
</header>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toContain(`${PW_CHROME_KIT_ATTR}="topbar"`)
    expect(next).toMatch(/data-pw-chrome-btn="contact"[^>]*data-pw-chrome-kit="1"|data-pw-chrome-kit="1"[^>]*data-pw-chrome-btn="contact"/)
    expect(next).toContain('data-pw-chrome-style="text"')
    expect(next).toContain('data-pw-chrome-btn="favorites-link"')
    expect(next).toMatch(
      /data-pw-chrome-btn="faq"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="faq"/
    )

    const faq = buildChromeKitTopbarItemHtml({ kind: 'faq', locale: 'vi', siteSlug: 'demo-shop' })
    expect(faq).toContain('data-pw-chrome-btn="faq"')
    expect(faq).toContain(`${PW_CHROME_KIT_ATTR}="1"`)
    expect(faq).toContain('data-pw-chrome-style="text"')
    expect(faq).not.toContain('data-pw-chrome-added')
    expect(faq).not.toContain('data-pw-device')
    expect(faq).not.toContain('data-pw-scene')
  })

  it('moves leftover Đăng nhập out of header-actions and keeps one on the topbar', () => {
    const html = `<!DOCTYPE html><html><body>
<header class="pw-header">
  <div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner">
    <a href="/login" data-pw-el="link" data-pw-chrome-btn="login" data-pw-chrome-style="text">Đăng nhập topbar</a>
  </div></div>
  <div class="pw-header-actions">
    <a data-pw-chrome-btn="account" href="/account">Tài khoản</a>
    <a data-pw-chrome-btn="login" data-pw-hidden="1" data-pw-chrome-style="text">Đăng nhập ẩn</a>
    <a data-pw-chrome-btn="login" data-pw-chrome-style="text">Đăng nhập thừa</a>
  </div>
</header>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const header = next.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || ''
    const actions = header.match(/<div[^>]*pw-header-actions[\s\S]*?<\/div>/i)?.[0] || ''
    const topbar = header.match(/<div[^>]*(?:pw-topbar|data-pw-chrome-kit=["']topbar["'])[\s\S]*?<\/div>\s*<\/div>/i)?.[0] || ''
    expect(actions).not.toMatch(/data-pw-chrome-btn="login"/)
    expect(actions).toContain('Tài khoản')
    expect(topbar.match(/data-pw-chrome-btn="login"/g)).toHaveLength(1)
    expect(topbar).toMatch(
      /data-pw-chrome-btn="login"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="login"/
    )
    expect(header).not.toContain('Đăng nhập thừa')
  })

  it('keeps hidden Liên hệ and Yêu thích on the topbar after save/ensure', () => {
    const html = `<!DOCTYPE html><html><body>
<header class="pw-header">
  <div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner">
    <a href="/contact" data-pw-el="link" data-pw-chrome-btn="contact" data-pw-chrome-style="text">Liên hệ topbar</a>
    <a href="/wishlist" data-pw-el="link" data-pw-chrome-btn="favorites-link" data-pw-chrome-style="text">Yêu thích topbar</a>
  </div></div>
  <div class="pw-header-actions">
    <a data-pw-chrome-btn="account" href="/account">Tài khoản</a>
    <a data-pw-chrome-btn="contact" data-pw-hidden="1" data-pw-chrome-style="text">Liên hệ</a>
    <a data-pw-chrome-btn="favorites-link" data-pw-hidden="1" data-pw-chrome-style="text">Yêu thích</a>
  </div>
</header>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const header = next.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || ''
    const actions = header.match(/<div[^>]*pw-header-actions[\s\S]*?<\/div>/i)?.[0] || ''
    expect(actions).not.toMatch(/data-pw-chrome-btn="favorites-link"/)
    expect(actions).not.toMatch(/data-pw-chrome-btn="contact"[^>]*data-pw-chrome-style="text"|data-pw-chrome-style="text"[^>]*data-pw-chrome-btn="contact"/)
    expect(header).toMatch(
      /data-pw-chrome-btn="contact"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="contact"/
    )
    expect(header).toMatch(
      /data-pw-chrome-btn="favorites-link"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="favorites-link"/
    )
    const visibleTopbarContact = /<a[^>]*data-pw-chrome-btn="contact"[^>]*>/gi
    const contactTags = header.match(visibleTopbarContact) || []
    const topbarContactShown = contactTags.filter(
      (tag) => /data-pw-chrome-style="text"/i.test(tag) && !/data-pw-hidden="1"/i.test(tag)
    )
    expect(topbarContactShown).toHaveLength(0)
    const favTags = header.match(/<a[^>]*data-pw-chrome-btn="favorites-link"[^>]*>/gi) || []
    expect(favTags.every((tag) => /data-pw-hidden="1"/i.test(tag))).toBe(true)
  })

  it('does not hide stock topbar Liên hệ when Head only has the default-off icon', () => {
    const html = `<!DOCTYPE html><html><body>
<header class="pw-header">
  <div class="pw-topbar" data-pw-region="topbar"><div class="pw-container pw-topbar-inner">
    <a href="/contact" data-pw-el="link" data-pw-chrome-btn="contact" data-pw-chrome-style="text">Liên hệ</a>
    <a href="/wishlist" data-pw-el="link" data-pw-chrome-btn="favorites-link" data-pw-chrome-style="text">Yêu thích</a>
  </div></div>
  <div class="pw-header-actions">
    <a data-pw-chrome-btn="account" href="/account">Tài khoản</a>
    <a data-pw-chrome-btn="contact" data-pw-hidden="1" data-pw-chrome-style="icon-label-below">Liên hệ</a>
    <a data-pw-chrome-btn="wishlist" data-pw-hidden="1" data-pw-chrome-style="icon-label-below">Yêu thích</a>
  </div>
</header>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    const header = next.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || ''
    const topbar = header.match(/<div[^>]*(?:pw-topbar|data-pw-region=["']topbar["'])[\s\S]*?<div class="pw-container pw-topbar-inner">[\s\S]*?<\/div>\s*<\/div>/i)?.[0] || ''
    expect(topbar).toMatch(/data-pw-chrome-btn="contact"/)
    expect(topbar).not.toMatch(
      /data-pw-chrome-btn="contact"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="contact"/
    )
    expect(topbar).not.toMatch(
      /data-pw-chrome-btn="favorites-link"[^>]*data-pw-hidden="1"|data-pw-hidden="1"[^>]*data-pw-chrome-btn="favorites-link"/
    )
  })

  it('does not reseed Thanh trên after merchant deleted it', () => {
    const html = `<!DOCTYPE html><html><body>
<header class="pw-header" ${PW_KIT_OFF_ATTR}="topbar">
  <div class="pw-header-actions">
    <a data-pw-chrome-btn="account" href="/account">Tài khoản</a>
    <a data-pw-chrome-btn="cart" href="/cart">Giỏ hàng</a>
  </div>
</header>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toContain(`${PW_KIT_OFF_ATTR}="topbar"`)
    expect(next).not.toMatch(/data-pw-chrome-kit=["']topbar["']/)
    expect(next).not.toMatch(/\bpw-topbar\b/)
  })

  it('keeps a hidden Thanh trên host hidden after ensure', () => {
    const html = `<!DOCTYPE html><html><body>
<header class="pw-header" ${PW_KIT_OFF_ATTR}="topbar">
  <div class="pw-topbar" data-pw-region="topbar" data-pw-hidden="1"><div class="pw-container pw-topbar-inner">
    <a href="/contact" data-pw-el="link" data-pw-chrome-btn="contact" data-pw-chrome-style="text" data-pw-hidden="1">Liên hệ</a>
    <a href="/login" data-pw-el="link" data-pw-chrome-btn="login" data-pw-chrome-style="text" data-pw-hidden="1">Đăng nhập</a>
  </div></div>
  <div class="pw-header-actions">
    <a data-pw-chrome-btn="account" href="/account">Tài khoản</a>
  </div>
</header>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'desktop' })
    expect(next).toMatch(
      /<(?:div)[^>]*(?:pw-topbar|data-pw-chrome-kit=["']topbar["'])[^>]*data-pw-hidden="1"|<(?:div)[^>]*data-pw-hidden="1"[^>]*(?:pw-topbar|data-pw-chrome-kit=["']topbar["'])/
    )
    const topbar = next.match(/<div[^>]*(?:pw-topbar|data-pw-region=["']topbar["'])[\s\S]*?<\/div>\s*<\/div>/i)?.[0] || ''
    expect(topbar).toMatch(/data-pw-hidden="1"/)
    const contact = topbar.match(/<a[^>]*data-pw-chrome-btn="contact"[^>]*>/i)?.[0] || ''
    expect(contact).toMatch(/data-pw-hidden="1"/)
  })

  it('restores a dock heart whose path lost the space before .5', () => {
    const html = `<!DOCTYPE html><html><body>
<nav class="pw-bottom-nav" data-pw-region="nav">
  <a data-pw-chrome-btn="wishlist" data-pw-chrome-kit="1" data-pw-chrome-glyph="heart" href="/wishlist">
    <span class="pw-chrome-icon-wrap"><svg class="pw-shop-nav-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3.5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg></span>
    <span>Yêu thích</span>
  </a>
</nav>
</body></html>`
    const next = ensurePartnerSiteChromeKitInHtml(html, { locale: 'vi', siteSlug: 'demo-shop', device: 'mobile' })
    expect(next).toContain('0-3,.5-4.5')
    expect(next).not.toContain('0-3.5-4.5')
  })
})
