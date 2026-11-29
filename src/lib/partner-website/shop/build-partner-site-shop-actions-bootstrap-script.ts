import type { WebLocale } from '@/lib/i18n/config'
import {
  partnerSiteCartApiPath,
  partnerSiteCartPath,
  partnerSiteContactChannelsApiPath,
  partnerSiteInfoPath,
  partnerSiteLeadApiPath,
  partnerSiteLoginPath,
  partnerSiteNotificationsApiPath,
  partnerSitePersonalizationApiPath,
  partnerSiteProductApiPath,
  partnerSiteProductPath,
  partnerSitePromotionsValidateApiPath,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { partnerSiteAppliedPromoStorageKey } from '@/lib/partner-website/shop/partner-site-applied-promo'
import { PW_CHROME_COUNT_BADGE_RUNTIME_JS } from '@/lib/partner-website/shop/chrome-count-badges'
import { PW_ENSURE_GUEST_BROWSER_SESSION_JS } from '@/lib/partner-website/shop/partner-site-guest-browser-session'
import { PW_SHOP_LIVE_UI_OFF_FN } from '@/lib/partner-website/shop/pw-shop-live-ui-off'
import { PW_SHOP_FRAME_NAV_JS } from '@/lib/partner-website/shop/shop-frame-nav'
import { PW_SHOP_NATIVE_TRACK_JS } from '@/lib/partner-website/shop/build-partner-site-shop-tracking-bridge-script'
import {
  CART_ADDED_MODAL_COPY,
  PW_CART_ADDED_MODAL_RUNTIME_JS,
} from '@/lib/partner-website/shop/partner-site-cart-added-modal'
import {
  PRODUCT_VARIANT_MODAL_COPY,
  PW_PRODUCT_VARIANT_MODAL_RUNTIME_JS,
  type ProductVariantModalCopy,
} from '@/lib/partner-website/shop/partner-site-product-variant-modal'
import {
  partnerSiteSaleCopy,
  PW_SITE_SALE_MO_SKIP_JS,
} from '@/lib/partner-website/promotions/partner-site-sale-display'
import {
  partnerAffiliateAttrDoneKey,
  partnerAffiliateCookieName,
} from '@/lib/partner-website/shop/partner-site-affiliate'

function variantModalCopyKeys(c: ProductVariantModalCopy) {
  return {
    variantTitle: c.title,
    variantSku: c.sku,
    variantSkuShort: c.skuShort,
    variantColor: c.color,
    variantSize: c.size,
    variantQty: c.qty,
    variantLineTotal: c.lineTotal,
    variantStockLeft: c.stockLeft,
    variantStockLeftShort: c.stockLeftShort,
    variantOutOfStock: c.outOfStock,
    variantAdd: c.add,
    variantBuy: c.buy,
    variantClose: c.close,
    variantSizeGuide: c.sizeGuide,
    variantViewImage: c.viewImage,
  }
}

const COPY: Record<
  WebLocale,
  {
    addToCart: string
    addedToCart: string
    favoriteAdd: string
    favoriteRemove: string
    error: string
    shareCopied: string
    shareFailed: string
    couponOk: string
    couponNeedCart: string
    affiliateShareThisPage: string
    affiliateCopy: string
    affiliateShare: string
    cartAddedTitle: string
    cartGoToCart: string
    cartContinueShopping: string
    cartAddedClose: string
    cartAddedTrustLabel: string
    cartAddedTrust: readonly string[]
    variantTitle: string
    variantSku: string
    variantSkuShort: string
    variantColor: string
    variantSize: string
    variantQty: string
    variantLineTotal: string
    variantStockLeft: string
    variantStockLeftShort: string
    variantOutOfStock: string
    variantAdd: string
    variantBuy: string
    variantClose: string
    variantSizeGuide: string
    variantViewImage: string
  }
> = {
  vi: {
    addToCart: 'Thêm vào giỏ',
    addedToCart: 'Đã thêm vào giỏ.',
    ...CART_ADDED_MODAL_COPY.vi,
    ...variantModalCopyKeys(PRODUCT_VARIANT_MODAL_COPY.vi),
    favoriteAdd: 'Thích',
    favoriteRemove: 'Bỏ thích',
    error: 'Không thực hiện được. Thử lại.',
    shareCopied: 'Đã sao chép link.',
    shareFailed: 'Không chia sẻ được.',
    couponOk: 'Đã áp mã. Mở giỏ để xem giảm giá.',
    couponNeedCart: 'Thêm sản phẩm vào giỏ rồi áp mã.',
    affiliateShareThisPage: 'Link giới thiệu trang này',
    affiliateCopy: 'Sao chép',
    affiliateShare: 'Chia sẻ',
  },
  en: {
    addToCart: 'Add to cart',
    addedToCart: 'Added to cart.',
    ...CART_ADDED_MODAL_COPY.en,
    ...variantModalCopyKeys(PRODUCT_VARIANT_MODAL_COPY.en),
    favoriteAdd: 'Favorite',
    favoriteRemove: 'Unfavorite',
    error: 'Action failed. Try again.',
    shareCopied: 'Link copied.',
    shareFailed: 'Could not share.',
    couponOk: 'Code applied. Open the cart to see the discount.',
    couponNeedCart: 'Add items to the cart first.',
    affiliateShareThisPage: 'Referral link for this page',
    affiliateCopy: 'Copy',
    affiliateShare: 'Share',
  },
  zh: {
    addToCart: '加入购物车',
    addedToCart: '已加入购物车。',
    ...CART_ADDED_MODAL_COPY.zh,
    ...variantModalCopyKeys(PRODUCT_VARIANT_MODAL_COPY.zh),
    favoriteAdd: '收藏',
    favoriteRemove: '取消收藏',
    error: '操作失败，请重试。',
    shareCopied: '链接已复制。',
    shareFailed: '无法分享。',
    couponOk: '已应用优惠码，请打开购物车查看。',
    couponNeedCart: '请先把商品加入购物车。',
    affiliateShareThisPage: '本页推荐链接',
    affiliateCopy: '复制',
    affiliateShare: '分享',
  },
  ja: {
    addToCart: 'カートに追加',
    addedToCart: 'カートに追加しました。',
    ...CART_ADDED_MODAL_COPY.ja,
    ...variantModalCopyKeys(PRODUCT_VARIANT_MODAL_COPY.ja),
    favoriteAdd: 'お気に入り',
    favoriteRemove: '解除',
    error: '失敗しました。再試行してください。',
    shareCopied: 'リンクをコピーしました。',
    shareFailed: '共有できませんでした。',
    couponOk: 'コードを適用しました。カートで確認してください。',
    couponNeedCart: '先にカートへ商品を入れてください。',
    affiliateShareThisPage: 'このページの紹介リンク',
    affiliateCopy: 'コピー',
    affiliateShare: '共有',
  },
  ko: {
    addToCart: '장바구니',
    addedToCart: '담았습니다.',
    ...CART_ADDED_MODAL_COPY.ko,
    ...variantModalCopyKeys(PRODUCT_VARIANT_MODAL_COPY.ko),
    favoriteAdd: '찜',
    favoriteRemove: '찜 해제',
    error: '실패했습니다. 다시 시도하세요.',
    shareCopied: '링크를 복사했습니다.',
    shareFailed: '공유하지 못했습니다.',
    couponOk: '코드가 적용되었습니다. 장바구니에서 확인하세요.',
    couponNeedCart: '먼저 장바구니에 상품을 담으세요.',
    affiliateShareThisPage: '이 페이지 추천 링크',
    affiliateCopy: '복사',
    affiliateShare: '공유',
  },
}

/**
 * Same-platform shop: wire [data-pw-add-cart] / [data-pw-buy] / [data-pw-favorite].
 * Listing cards do not get an injected add-to-cart button — PDP buy box / dock only.
 */
export function buildPartnerSiteShopActionsBootstrapScript(input: {
  siteSlug: string
  locale: WebLocale
}): string {
  const slug = input.siteSlug.trim()
  if (!slug) return ''
  const locale = input.locale in COPY ? input.locale : 'en'
  const copy = COPY[locale]
  const cartApi = partnerSiteCartApiPath(slug)
  const eventsApi = partnerSitePersonalizationApiPath(slug, 'events')
  const favApi = `${partnerSitePersonalizationApiPath(slug, 'favorites')}?idsOnly=1`
  const recentApi = `${partnerSitePersonalizationApiPath(slug, 'recently-viewed')}?idsOnly=1`
  const notifApi = partnerSiteNotificationsApiPath(slug, { unread: true })
  const contactApi = partnerSiteContactChannelsApiPath(slug)
  const leadApi = partnerSiteLeadApiPath(slug)
  const couponApi = partnerSitePromotionsValidateApiPath(slug)
  const googleDiscountApi = `/api/site/${encodeURIComponent(slug)}/promotions/google-discount`
  const affiliateApi = `/api/site/${encodeURIComponent(slug)}/affiliate`
  const promoLs = partnerSiteAppliedPromoStorageKey(slug)
  const cartPath = partnerSiteCartPath(slug)
  const loginPath = partnerSiteLoginPath(slug)
  const sizeGuidePath = partnerSiteInfoPath(slug, 'size-guide')
  const productApiPrefix = partnerSiteProductApiPath(slug, '__ID__').replace('__ID__', '')
  const detailPrefix = partnerSiteProductPath(slug, '__ID__').replace('__ID__', '')

  return `<script data-pw-shop-actions-bootstrap>(function(){
${PW_SHOP_LIVE_UI_OFF_FN};
${PW_SHOP_NATIVE_TRACK_JS};
${PW_SITE_SALE_MO_SKIP_JS};
var CART_API=${JSON.stringify(cartApi)};
var EVENTS_API=${JSON.stringify(eventsApi)};
var FAV_API=${JSON.stringify(favApi)};
var RECENT_API=${JSON.stringify(recentApi)};
var NOTIF_API=${JSON.stringify(notifApi)};
var CONTACT_API=${JSON.stringify(contactApi)};
var LEAD_API=${JSON.stringify(leadApi)};
var COUPON_API=${JSON.stringify(couponApi)};
var GOOGLE_DISCOUNT_API=${JSON.stringify(googleDiscountApi)};
var AFFILIATE_API=${JSON.stringify(affiliateApi)};
var PROMO_LS=${JSON.stringify(promoLs)};
var PRODUCT_API_PREFIX=${JSON.stringify(productApiPrefix)};
var CART_PATH=${JSON.stringify(cartPath)};
var LOGIN_PATH=${JSON.stringify(loginPath)};
var SIZE_GUIDE_PATH=${JSON.stringify(sizeGuidePath)};
var DETAIL_PREFIX=${JSON.stringify(detailPrefix)};
var SITE_SLUG=${JSON.stringify(slug)};
var HANDOFF_API=${JSON.stringify(`/api/site/${encodeURIComponent(slug)}/auth/handoff`)};
var PENDING_CART_KEY=${JSON.stringify(`pw_pending_cart_v1:${slug.trim().toLowerCase()}`)};
var COPY=${JSON.stringify(copy)};
var SALE_COPY=${JSON.stringify(partnerSiteSaleCopy(locale))};
var SESSION_KEY='app_guest_session_id';
var SESSION_KEY_LEGACY='nanoai_guest_session_id';
var SESSION_HDR='x-guest-session-id';
var ACCOUNT_KEY='app_guest_account_id';
var ACCOUNT_KEY_LEGACY='nanoai_guest_account_id';
var ACCOUNT_HDR='x-guest-account-id';
var UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function readCookie(n){var p=document.cookie.split(';');for(var i=0;i<p.length;i++){var x=p[i].trim().split('=');if(x[0]===n)return decodeURIComponent(x.slice(1).join('=')||'');}return '';}
${PW_ENSURE_GUEST_BROWSER_SESSION_JS}
function sessionId(){return pwEnsureGuestSessionId();}
function accountId(){try{var ls=localStorage.getItem(ACCOUNT_KEY)||localStorage.getItem(ACCOUNT_KEY_LEGACY)||'';if(ls)return ls;}catch(e){}return readCookie('app_guest_account_sync')||readCookie(ACCOUNT_KEY);}
function authHeaders(){var h={};var s=sessionId(),a=accountId();if(s)h[SESSION_HDR]=s;if(a)h[ACCOUNT_HDR]=a;return h;}
${PW_SHOP_FRAME_NAV_JS}
function pageLocation(){try{var w=pwShopNavWindow();if(w&&w.location&&w.location.href)return w.location;}catch(e){}return location;}
function purchaseLoginHref(){var loc=pageLocation();var base=loc.pathname.indexOf('/site/')===0?LOGIN_PATH:'/login';return base+'?redirect='+encodeURIComponent(loc.pathname+(loc.search||'')+(loc.hash||''));}
function navigateShop(url){try{pwShopNavWindow().location.assign(url);return;}catch(e){}location.assign(url);}
function requirePurchaseLogin(){if(accountId())return false;navigateShop(purchaseLoginHref());return true;}
function readPendingCart(){
  try{
    var raw=sessionStorage.getItem(PENDING_CART_KEY);
    var parsed=raw?JSON.parse(raw):[];
    return Array.isArray(parsed)?parsed:[];
  }catch(e){return [];}
}
function writePendingCart(list){
  try{sessionStorage.setItem(PENDING_CART_KEY,JSON.stringify(list||[]));}catch(e){}
}
function queuePendingCart(product,opts){
  opts=opts||{};
  var id=String(product&&product.inventory_id||'').trim();
  if(!UUID_RE.test(id))return;
  var next={
    inventory_id:id,
    name:String(product.name||'').trim(),
    image_url:String(product.image_url||'').trim(),
    product_url:String(product.product_url||'').trim(),
    price_hint:String(product.price_hint||'').trim(),
    sku:String(product.sku||'').trim(),
    color:String(product.color||'').trim(),
    size:String(product.size||'').trim(),
    quantity:Math.min(99,Math.max(1,Math.round(Number(product.quantity)||1))),
    image_from_color:!!(product.image_from_color||product.imageFromColor),
    buyNow:!!opts.buyNow
  };
  var list=readPendingCart();
  var found=false;
  for(var i=0;i<list.length;i++){
    var it=list[i]||{};
    if(String(it.inventory_id||'')===next.inventory_id&&String(it.color||'')===next.color&&String(it.size||'')===next.size){
      it.quantity=Math.min(99,(Number(it.quantity)||1)+next.quantity);
      if(next.image_url)it.image_url=next.image_url;
      if(next.image_from_color)it.image_from_color=true;
      if(next.buyNow)it.buyNow=true;
      found=true;
      break;
    }
  }
  if(!found)list.push(next);
  writePendingCart(list);
}
function takePendingCart(){
  var list=readPendingCart();
  try{sessionStorage.removeItem(PENDING_CART_KEY);}catch(e){}
  return list;
}
function consumeGoogleHandoff(){
  if(window.__pwAuthHandoffDone)return Promise.resolve(false);
  var sp=new URLSearchParams(location.search);
  var token=(sp.get('pw_auth')||'').trim();
  if(!token)return Promise.resolve(false);
  window.__pwAuthHandoffDone=true;
  return apiFetch(HANDOFF_API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:token})}).then(function(res){
    var aid=res.j&&res.j.accountId;
    if(aid)persistAccount(aid);
    sp.delete('pw_auth');
    sp.delete('meta_complete_registration');
    var nextPath=location.pathname+(sp.toString()?'?'+sp.toString():'')+(location.hash||'');
    try{history.replaceState(null,'',nextPath);}catch(e){}
    return !!(res.ok&&res.j&&res.j.ok);
  }).catch(function(){window.__pwAuthHandoffDone=false;return false;});
}
function captureSession(res){var sid=res.headers.get(SESSION_HDR);if(sid){try{localStorage.setItem(SESSION_KEY,sid);localStorage.setItem(SESSION_KEY_LEGACY,sid);}catch(e){}}}
function persistAccount(aid){
  if(!aid)return;
  var prev='';
  try{prev=localStorage.getItem(ACCOUNT_KEY)||localStorage.getItem(ACCOUNT_KEY_LEGACY)||'';}catch(e){}
  if(prev===aid)return;
  try{localStorage.setItem(ACCOUNT_KEY,aid);localStorage.setItem(ACCOUNT_KEY_LEGACY,aid);}catch(e){}
  window.__pwAffiliateMeAid='';
  window.__pwAffiliateMe=null;
  window.__pwAffiliateMeInflight='';
  try{window.dispatchEvent(new CustomEvent('pw-partner-site-guest-session-change',{detail:{siteSlug:SITE_SLUG}}));}catch(e2){}
}
function apiFetch(url,opts){
  opts=opts||{};opts.credentials='same-origin';
  opts.headers=Object.assign({},authHeaders(),opts.headers||{});
  return fetch(url,opts).then(function(r){
    captureSession(r);
    var aid=r.headers.get(ACCOUNT_HDR);
    if(aid)persistAccount(aid);
    return r.json().then(function(j){return {ok:r.ok,j:j,status:r.status};}).catch(function(){return {ok:r.ok,j:{},status:r.status};});
  });
}
function toast(msg){
  var el=document.getElementById('pw-shop-action-toast');
  if(!el){el=document.createElement('div');el.id='pw-shop-action-toast';el.setAttribute('role','status');el.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;background:#0f172a;color:#fff;padding:10px 16px;border-radius:999px;font:600 13px/1.3 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:0;transition:opacity .2s;pointer-events:none';document.body.appendChild(el);}
  el.textContent=msg;el.style.opacity='1';
  clearTimeout(el._t);el._t=setTimeout(function(){el.style.opacity='0';},2200);
}
function productIdFromHref(href){
  if(!href)return '';
  try{
    var u=new URL(href,location.origin);
    var path=u.pathname||'';
    if(path.indexOf(DETAIL_PREFIX)!==0)return '';
    var id=decodeURIComponent(path.slice(DETAIL_PREFIX.length).split('/')[0]||'');
    return UUID_RE.test(id)?id:'';
  }catch(e){return '';}
}
function captureGoogleDiscount(){
  if(pwShopLiveUiOff())return;
  var token='';
  try{token=(new URL(location.href)).searchParams.get('pv2')||'';}catch(e){}
  if(!token)return;
  var inventoryId=productIdFromHref(location.href)||productIdFromHref(location.pathname);
  if(!inventoryId)return;
  apiFetch(GOOGLE_DISCOUNT_API,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({token:token,inventoryId:inventoryId})
  }).then(function(res){
    if(res.ok)document.dispatchEvent(new CustomEvent('pw-google-discount-locked',{detail:res.j||{}}));
  }).catch(function(){});
}
function captureAffiliate(){
  if(pwShopLiveUiOff())return;
  var cookieName=${JSON.stringify(partnerAffiliateCookieName(slug))};
  var cookieRe=${JSON.stringify(partnerAffiliateCookieName(slug).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))};
  var doneKey=${JSON.stringify(partnerAffiliateAttrDoneKey(slug))};
  var code='';
  try{var u=new URL(location.href);code=u.searchParams.get('ref')||u.searchParams.get('affiliate')||'';}catch(e){}
  code=String(code||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,16);
  if(code){
    try{document.cookie=cookieName+'='+encodeURIComponent(code)+'; path=/; max-age=2592000; SameSite=Lax';}catch(e){}
  }else{
    try{
      var m=document.cookie.match(new RegExp('(?:^|; )'+cookieRe+'=([^;]*)'));
      if(m)code=decodeURIComponent(m[1]||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,16);
    }catch(e){}
  }
  if(!code)return;
  if(!accountId())return;
  try{if(sessionStorage.getItem(doneKey)==='1')return;}catch(e){}
  apiFetch(AFFILIATE_API,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({referralCode:code})
  }).then(function(res){
    if(!res.ok)return;
    try{document.cookie=cookieName+'=; path=/; max-age=0; SameSite=Lax';}catch(e2){}
    try{sessionStorage.setItem(doneKey,'1');}catch(e3){}
  }).catch(function(){});
}
function mountAffiliateShareBar(me){
  if(!me||me.affiliate_status!=='approved'||!me.referral_code)return;
  if(document.querySelector('[data-pw-affiliate-share]'))return;
  var host=document.querySelector('[data-pw-region="pdp-info"] [data-pw-el="title"],.pw-pdp-title,[data-pw-el="title"]');
  if(!host||!host.parentNode)return;
  var code=String(me.referral_code||'').trim().toUpperCase();
  var url=location.href.split('#')[0];
  try{var parsed=new URL(url);parsed.searchParams.set('ref',code);url=parsed.toString();}
  catch(e){url+=(url.indexOf('?')>=0?'&':'?')+'ref='+encodeURIComponent(code);}
  var bar=document.createElement('div');
  bar.setAttribute('data-pw-affiliate-share','1');
  bar.className='pw-shop-affiliate-share-bar';
  bar.innerHTML='<span>'+COPY.affiliateShareThisPage+'</span>'
    +'<button type="button" data-pw-aff-copy="1">'+COPY.affiliateCopy+'</button>'
    +'<button type="button" data-pw-aff-share="1">'+COPY.affiliateShare+'</button>'
    +'<a href="https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url)+'" target="_blank" rel="noreferrer">Facebook</a>'
    +'<a href="https://zalo.me/share?url='+encodeURIComponent(url)+'" target="_blank" rel="noreferrer">Zalo</a>'
    +'<a href="https://t.me/share/url?url='+encodeURIComponent(url)+'" target="_blank" rel="noreferrer">Telegram</a>';
  host.parentNode.insertBefore(bar, host.nextSibling);
  var copyBtn=bar.querySelector('[data-pw-aff-copy]');
  if(copyBtn)copyBtn.addEventListener('click',function(){
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(url).then(function(){toast(COPY.shareCopied);}).catch(function(){toast(COPY.shareFailed);});
    } else toast(COPY.shareFailed);
  });
  var shareBtn=bar.querySelector('[data-pw-aff-share]');
  if(shareBtn)shareBtn.addEventListener('click',function(){
    if(navigator.share){
      navigator.share({title:COPY.affiliateShare,url:url}).catch(function(){});
      return;
    }
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(url).then(function(){toast(COPY.shareCopied);}).catch(function(){toast(COPY.shareFailed);});
    } else toast(COPY.shareFailed);
  });
}
function paintAffiliateShareBar(){
  if(pwShopLiveUiOff())return;
  var page=document.documentElement.getAttribute('data-pw-page')||'';
  if(page!=='product')return;
  var aid=accountId();
  if(!aid)return;
  if(document.querySelector('[data-pw-affiliate-share]'))return;
  if(window.__pwAffiliateMeAid===aid){
    if(window.__pwAffiliateMe)mountAffiliateShareBar(window.__pwAffiliateMe);
    return;
  }
  if(window.__pwAffiliateMeInflight===aid)return;
  window.__pwAffiliateMeInflight=aid;
  apiFetch(AFFILIATE_API).then(function(res){
    if(window.__pwAffiliateMeInflight===aid)window.__pwAffiliateMeInflight='';
    var me=res.j&&res.j.me;
    var approved=!!(me&&me.affiliate_status==='approved'&&me.referral_code);
    window.__pwAffiliateMeAid=aid;
    window.__pwAffiliateMe=approved?me:null;
    if(approved)mountAffiliateShareBar(me);
  }).catch(function(){
    if(window.__pwAffiliateMeInflight===aid)window.__pwAffiliateMeInflight='';
  });
}
function readProductFromEl(el){
  var id=(el.getAttribute('data-inventory-id')||el.getAttribute('data-pw-inventory-id')||'').trim();
  if(!id||!UUID_RE.test(id)){
    var host=el.closest('[data-inventory-id],[data-pw-inventory-id],article,.pw-product-card,.pw-shop-card,[data-pw-region="pdp-info"],.pw-pdp');
    if(host){
      id=(host.getAttribute('data-inventory-id')||host.getAttribute('data-pw-inventory-id')||'').trim();
      if(!id||!UUID_RE.test(id)){
        var a=host.querySelector('a[href*="/products/"]');
        if(a)id=productIdFromHref(a.getAttribute('href'));
      }
    }
  }
  if(!id||!UUID_RE.test(id)){
    var pageHost=document.querySelector('[data-pw-region="pdp-info"][data-inventory-id],.pw-pdp[data-inventory-id],body[data-inventory-id],html[data-inventory-id],[data-pw-page="product"][data-inventory-id],[data-pw-live-dock] [data-inventory-id],[data-nanoai-inventory]');
    if(pageHost){
      id=(pageHost.getAttribute('data-inventory-id')||pageHost.getAttribute('data-pw-inventory-id')||pageHost.getAttribute('data-nanoai-inventory')||'').trim();
    }
  }
  var trkEl=document.querySelector('[data-pw-pdp-track="1"]');
  var trkJson=null;
  if(trkEl){try{trkJson=JSON.parse(trkEl.textContent||'');}catch(e){}}
  if((!id||!UUID_RE.test(id))&&trkJson&&trkJson.id&&UUID_RE.test(trkJson.id)){
    id=trkJson.id;
  }
  if(!id||!UUID_RE.test(id)){
    id=productIdFromHref(location.href)||productIdFromHref(location.pathname);
  }
  if(!id||!UUID_RE.test(id))return null;
  var host2=el.closest('article,.pw-product-card,.pw-shop-card,.pw-pdp,[data-pw-region="pdp-info"]')||el;
  var nameEl=host2.querySelector('h3,h2,h1,.pw-product-name,strong');
  var priceEl=host2.querySelector('.pw-price,.pw-shop-price,[data-pw-el="price"]');
  var imgEl=host2.querySelector('img');
  var linkEl=host2.querySelector('a[href*="/products/"]');
  var productUrl=(linkEl&&linkEl.href)||(DETAIL_PREFIX+id);
  var onPdp=el.closest('[data-pw-region="pdp-info"],.pw-pdp,.pw-pdp-sticky,[data-pw-pdp-add-cart],[data-pw-pdp-buy-now]');
  var remarketingId=(host2.getAttribute('data-remarketing-id')||host2.getAttribute('data-pw-remarketing-id')||el.getAttribute('data-remarketing-id')||(trkJson&&trkJson.remarketingId)||'').trim();
  var sku=(host2.getAttribute('data-sku')||host2.getAttribute('data-nanoai-sku')||el.getAttribute('data-sku')||(trkJson&&trkJson.sku)||'').trim();
  var colorImg=onPdp?selectedPdpColorImage():'';
  return {
    inventory_id:id,
    id:id,
    name:(nameEl&&nameEl.textContent||(trkJson&&trkJson.name)||'Product').trim(),
    price_hint:(trkJson&&trkJson.priceHint)||(priceEl&&priceEl.textContent)||'',
    priceHint:(trkJson&&trkJson.priceHint)||'',
    priceAmount:(trkJson&&trkJson.priceAmount)||0,
    salePriceAmount:(trkJson&&trkJson.salePriceAmount)||0,
    siteSalePhase:(trkJson&&trkJson.siteSalePhase)||'',
    image_url:colorImg||(imgEl&&imgEl.getAttribute('src'))||'',
    image_from_color:!!colorImg,
    product_url:productUrl,
    sku:sku,
    remarketingId:remarketingId,
    remarketing_id:remarketingId,
    size:onPdp?selectedPdpOption('size'):'',
    color:onPdp?selectedPdpOption('color'):'',
    quantity:onPdp?selectedPdpQty():1
  };
}
function selectedPdpColorImage(){
  var block=document.querySelector('[data-pw-pdp-option="color"]');
  if(!block)return '';
  var active=block.querySelector('.pw-pdp-pill.is-active,[data-pw-pdp-option-value].is-active');
  if(!active)return '';
  var img=active.querySelector('img');
  if(!img)return '';
  return variantCartImage(img.getAttribute('data-pw-full-src')||img.getAttribute('src')||'');
}
function selectedPdpOption(kind){
  var block=document.querySelector('[data-pw-pdp-option="'+kind+'"]');
  if(!block)return '';
  var active=block.querySelector('.pw-pdp-pill.is-active,[data-pw-pdp-option-value].is-active');
  if(!active)return '';
  return String(active.getAttribute('data-pw-pdp-option-value')||active.textContent||'').trim();
}
function selectedPdpQty(){
  var host=document.querySelector('[data-pw-region="pdp-info"] [data-pw-el="qty"],.pw-pdp [data-pw-el="qty"]');
  if(!host)return 1;
  var n=Number((host.querySelector('span')&&host.querySelector('span').textContent)||host.getAttribute('data-qty')||1);
  return Math.min(99,Math.max(1,Math.round(n)||1));
}
function uuid(){
  if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0,v=c==='x'?r:(r&0x3|0x8);return v.toString(16);});
}
function cartHttps(url){
  url=String(url||'').trim();
  if(url.indexOf('/api/fetch-image')===0){
    try{
      var inner=decodeURIComponent((url.split('url=')[1]||'').split('&')[0]||'');
      if(/^https?:\\/\\//i.test(inner))url=inner;
    }catch(e){}
  }
  if(url.indexOf('//')===0)url='https:'+url;
  return /^https?:\\/\\//i.test(url)?url:'';
}
function cartColorImage(product, matched, main){
  var picked=cartHttps(product&&product.image_url);
  var fromColor=cartHttps(matched&&matched.img);
  var base=cartHttps(main);
  if(product&&(product.image_from_color||product.imageFromColor)&&picked)return picked;
  if(fromColor)return fromColor;
  return picked||base;
}
function resolveCartCard(product){
  return apiFetch(PRODUCT_API_PREFIX+encodeURIComponent(product.inventory_id)+'?view=buy').then(function(res){
    var p=res.j&&res.j.product;
    if(!res.ok||!p)return null;
    var card={name:p.name||product.name,image_url:cartHttps(product.image_url)||p.imageUrl||'',product_url:p.productUrl||product.product_url,inventory_id:p.id||product.inventory_id};
    if(p.priceHint||product.price_hint)card.price_hint=p.priceHint||product.price_hint;
    card.price_amount=p.priceAmount;
    card.sale_price_amount=p.salePriceAmount;
    var want=String(product.color||'').trim().toLowerCase();
    var matched=null;
    if(want&&Array.isArray(p.colors)){
      for(var ci=0;ci<p.colors.length;ci++){
        var cc=p.colors[ci];
        if(String(cc&&cc.name||'').trim().toLowerCase()!==want)continue;
        matched=cc;
        break;
      }
    }
    if(matched&&p.isClearance!==true){
      var chosen=Math.round(Number(matched.price)||0);
      if(chosen>0){
        var base=Math.round(Number(p.priceAmount)||0);
        card.price_amount=chosen;
        var sale=Number(p.salePriceAmount);
        if(Number.isFinite(sale)&&sale>0&&base>0&&sale<base)card.sale_price_amount=Math.round(chosen*(sale/base));
        else card.sale_price_amount=null;
        try{card.price_hint=new Intl.NumberFormat('vi-VN').format(chosen)+'\\u00a0₫';}catch(e){card.price_hint=String(chosen);}
      }
    }
    var colorImg=cartColorImage(product,matched,p.imageUrl);
    if(colorImg)card.image_url=colorImg;
    if(matched&&matched.sku)card.sku=String(matched.sku);
    if(matched&&!String(product.color||'').trim())product.color=String(matched.name||'');
    card.site_sale_phase=String((p.siteSale&&p.siteSale.phase)||p.siteSalePhase||'');
    if(!card.sku&&(p.sku||product.sku))card.sku=p.sku||product.sku;
    var rmk=p.remarketingId||p.remarketing_id||product.remarketingId||product.remarketing_id;
    if(rmk)card.remarketing_id=String(rmk).replace(/\\s+/g,' ').trim();
    if(!/^https?:\\/\\//i.test(card.image_url)||!/^https?:\\/\\//i.test(card.product_url))return null;
    return card;
  });
}
${PW_CART_ADDED_MODAL_RUNTIME_JS}
function addToCart(product, opts){
  opts=opts||{};
  if(!accountId()){
    if(opts.skipLogin)return Promise.resolve(false);
    queuePendingCart(product,{buyNow:!!(opts.buyNow||opts.silent)});
    requirePurchaseLogin();
    return Promise.resolve(false);
  }
  var addedCard=null;
  return resolveCartCard(product).then(function(card){
    if(!card){toast(COPY.error);return null;}
    addedCard=card;
    return apiFetch(CART_API).then(function(res){
      var items=(res.j&&res.j.items)||[];
      if(!Array.isArray(items))items=[];
      var colorName=String(product.color||'').trim();
      var line={id:uuid(),card:card,quantity:Math.min(99,Math.max(1,Number(product.quantity)||1)),color:colorName,size:String(product.size||''),note:''};
      if(cartHttps(card.image_url))line.variantLineImages=[card.image_url];
      var key=((line.card.product_url||'')+'|'+line.color+'|'+line.size).toLowerCase();
      var found=false;
      for(var i=0;i<items.length;i++){
        var it=items[i];var k=(((it.card&&it.card.product_url)||'')+'|'+(it.color||'')+'|'+(it.size||'')).toLowerCase();
        if(k===key){
          it.quantity=Math.min(99,(Number(it.quantity)||1)+Math.min(99,Math.max(1,Number(product.quantity)||1)));
          if(it.card&&card.image_url)it.card.image_url=card.image_url;
          if(line.variantLineImages)it.variantLineImages=line.variantLineImages;
          if(colorName)it.color=colorName;
          found=true;
          break;
        }
      }
      if(!found)items.push(line);
      return apiFetch(CART_API,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:items})});
    });
  }).then(function(res){
    if(!res)return false;
    if(!res.ok){toast(COPY.error);return false;}
    if(!opts.silent)showCartAddedModal({
      name:addedCard&&addedCard.name||product.name,
      imageUrl:addedCard&&addedCard.image_url||product.image_url,
      inventory_id:(addedCard&&addedCard.inventory_id)||product.inventory_id||''
    });
    try{
      var trackSrc=Object.assign({},product,{
        id:product.id||(addedCard&&addedCard.inventory_id)||product.inventory_id||'',
        name:product.name||(addedCard&&addedCard.name)||'',
        sku:product.sku||(addedCard&&addedCard.sku)||'',
        remarketingId:product.remarketingId||product.remarketing_id||(addedCard&&(addedCard.remarketing_id||addedCard.remarketingId))||'',
        priceAmount:(addedCard?addedCard.price_amount:product.priceAmount)||0,
        priceHint:(addedCard&&addedCard.price_hint)||product.priceHint||product.price_hint||'',
        salePriceAmount:addedCard?addedCard.sale_price_amount:(product.salePriceAmount||0),
        siteSalePhase:(addedCard&&addedCard.site_sale_phase)||product.siteSalePhase||''
      });
      pwShopTrack('add_to_cart',pwShopTrackProduct(trackSrc));
    }catch(e){}
    try{document.dispatchEvent(new CustomEvent('pw-cart-updated'));}catch(e){}
    hydrateChromeBadges(true);
    return true;
  });
}
function flushPendingCart(){
  if(window.__pwPendingCartFlushInFlight)return Promise.resolve();
  if(!accountId())return Promise.resolve();
  var path=(location.pathname||'').replace(/\\/+$/,'')||'/';
  if(path==='/login'||path==='/site/'+SITE_SLUG+'/login')return Promise.resolve();
  var list=readPendingCart();
  if(!list.length)return Promise.resolve();
  window.__pwPendingCartFlushInFlight=true;
  list=takePendingCart();
  if(!list.length){
    window.__pwPendingCartFlushInFlight=false;
    return Promise.resolve();
  }
  var buy=false;
  var last=list[list.length-1];
  var seq=Promise.resolve(true);
  for(var i=0;i<list.length;i++){
    (function(item){
      if(item&&item.buyNow)buy=true;
      seq=seq.then(function(ok){
        return addToCart(item,{silent:true,skipLogin:true}).then(function(next){return ok&&next;});
      });
    })(list[i]);
  }
  return seq.then(function(ok){
    if(!ok){
      window.__pwPendingCartFlushInFlight=false;
      for(var j=0;j<list.length;j++)queuePendingCart(list[j],{buyNow:!!(list[j]&&list[j].buyNow)});
      return;
    }
    if(buy){location.replace(CART_PATH);return;}
    if(last)showCartAddedModal({name:last.name||'',imageUrl:last.image_url||'',inventory_id:last.inventory_id||''});
  });
}
${PW_PRODUCT_VARIANT_MODAL_RUNTIME_JS}
function readLikeBase(btn){
  var n=Number(btn&&btn.getAttribute&&btn.getAttribute('data-pw-like-base'));
  if(isFinite(n)&&n>=0)return Math.round(n);
  var el=btn&&btn.querySelector&&btn.querySelector('[data-pw-like-count]');
  var t=el?Number(String(el.textContent||'').replace(/[^\d.-]/g,'')):NaN;
  return isFinite(t)&&t>=0?Math.round(t):0;
}
function paintLikeCount(n,inventoryId){
  var likes=Math.max(0,Math.round(Number(n)||0));
  var id=String(inventoryId||'').toLowerCase();
  document.querySelectorAll('[data-pw-stat="likes"]').forEach(function(el){el.textContent=String(likes);});
  document.querySelectorAll('[data-pw-favorite],[data-pw-pdp-favorite],[data-pw-chrome-btn="favorite-product"]').forEach(function(btn){
    var p=readProductFromEl(btn);
    if(id&&p&&String(p.inventory_id||'').toLowerCase()!==id)return;
    btn.setAttribute('data-pw-like-base',String(likes));
    var countEl=btn.querySelector&&btn.querySelector('[data-pw-like-count]');
    if(countEl)countEl.textContent=String(likes);
  });
}
function isListingFavBtn(btn){
  if(!btn||!btn.getAttribute)return false;
  if(btn.getAttribute('data-pw-pdp-favorite')!=null)return false;
  if(btn.classList&&btn.classList.contains('pw-rec-fav'))return true;
  if(btn.closest&&btn.closest('.pw-product-card-media,[data-pw-el="card-media"],.pw-product-card,[data-pw-el="card"]'))return true;
  return false;
}
function listingHeartSvg(){
  return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
}
function ensureListingFavFace(btn,on){
  if(btn.getAttribute&&btn.getAttribute('data-pw-react-fav')==='1')return;
  btn.classList.add('pw-rec-fav');
  if(btn.getAttribute('data-pw-chrome-btn')==='favorite-product')btn.removeAttribute('data-pw-chrome-btn');
  btn.setAttribute('aria-label',on?COPY.favoriteRemove:COPY.favoriteAdd);
  btn.innerHTML=listingHeartSvg();
  var svg=btn.querySelector('svg');
  if(svg)svg.setAttribute('fill',on?'currentColor':'none');
}
function applyFavoriteState(btn,on,likes){
  if(!btn)return;
  btn.setAttribute('aria-pressed',on?'true':'false');
  btn.classList.toggle('is-active',!!on);
  if(isListingFavBtn(btn)){
    ensureListingFavFace(btn,on);
    return;
  }
  var svg=btn.querySelector&&btn.querySelector('svg');
  if(svg){
    if(on){
      if(!svg.hasAttribute('data-pw-idle-fill')){
        svg.setAttribute('data-pw-idle-fill', svg.getAttribute('fill')||'none');
      }
      svg.setAttribute('fill','currentColor');
    } else if(svg.hasAttribute('data-pw-idle-fill')){
      svg.setAttribute('fill', svg.getAttribute('data-pw-idle-fill')||'none');
    }
  }
  if(typeof likes==='number'&&isFinite(likes)){
    var n=Math.max(0,Math.round(likes));
    btn.setAttribute('data-pw-like-base',String(n));
    var countEl=btn.querySelector&&btn.querySelector('[data-pw-like-count]');
    if(countEl)countEl.textContent=String(n);
  }
  if(btn.getAttribute&&btn.getAttribute('data-pw-chrome-btn')==='favorite-product')return;
  if(btn.querySelector&&btn.querySelector('.pw-chrome-icon-wrap,svg,[data-pw-like-count]'))return;
  btn.textContent=on?COPY.favoriteRemove:COPY.favoriteAdd;
}
function favoriteToggleBusy(){
  var m=window.__pwFavoriteToggleInFlight;
  if(!m)return false;
  for(var k in m){if(Object.prototype.hasOwnProperty.call(m,k))return true;}
  return false;
}
function bumpFavoriteFetchGen(){
  window.__pwFavoriteFetchGen=(window.__pwFavoriteFetchGen||0)+1;
  return window.__pwFavoriteFetchGen;
}
function patchFavoriteCache(id,on){
  window.__pwFavoriteIdsCache=window.__pwFavoriteIdsCache||{};
  if(on)window.__pwFavoriteIdsCache[id]=1;
  else delete window.__pwFavoriteIdsCache[id];
}
function applyFavoriteToProduct(id,on,likes){
  var all=document.querySelectorAll('[data-pw-favorite],[data-pw-pdp-favorite],[data-pw-chrome-btn="favorite-product"]');
  for(var i=0;i<all.length;i++){
    var p=readProductFromEl(all[i]);
    if(p&&String(p.inventory_id||'').toLowerCase()===id)applyFavoriteState(all[i],on,likes);
  }
  paintLikeCount(likes,id);
  patchFavoriteCache(id,on);
}
function toggleFavorite(product,btn){
  var id=String(product&&product.inventory_id||'').toLowerCase();
  if(!id)return Promise.resolve();
  window.__pwFavoriteToggleInFlight=window.__pwFavoriteToggleInFlight||{};
  if(window.__pwFavoriteToggleInFlight[id])return window.__pwFavoriteToggleInFlight[id];
  var was=btn&&btn.getAttribute&&btn.getAttribute('aria-pressed')==='true';
  var next=!was;
  var base=readLikeBase(btn);
  var optimistic=Math.max(0,base+(next?1:-1));
  bumpFavoriteFetchGen();
  applyFavoriteToProduct(id,next,optimistic);
  if(btn&&!readProductFromEl(btn))applyFavoriteState(btn,next,optimistic);
  var req=apiFetch(EVENTS_API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'toggle_favorite',inventory_id:product.inventory_id})}).then(function(res){
    if(!res.ok){
      applyFavoriteToProduct(id,was,base);
      if(btn&&!readProductFromEl(btn))applyFavoriteState(btn,was,base);
      toast(COPY.error);
      return;
    }
    var on=!!(res.j&&res.j.is_favorite);
    var likes=res.j&&typeof res.j.likes_count==='number'?Math.max(0,Math.round(res.j.likes_count)):optimistic;
    applyFavoriteToProduct(id,on,likes);
    if(btn&&!readProductFromEl(btn))applyFavoriteState(btn,on,likes);
    hydrateChromeBadges(true);
  }).finally(function(){
    if(window.__pwFavoriteToggleInFlight)delete window.__pwFavoriteToggleInFlight[id];
  });
  window.__pwFavoriteToggleInFlight[id]=req;
  return req;
}
function paintFavoriteButtons(ids){
  var btns=document.querySelectorAll('[data-pw-favorite],[data-pw-chrome-btn="favorite-product"]');
  for(var j=0;j<btns.length;j++){
    var p=readProductFromEl(btns[j]);
    applyFavoriteState(btns[j],!!(p&&ids[String(p.inventory_id||'').toLowerCase()]));
  }
}
function hydrateFavoriteButtons(force){
  var btns=document.querySelectorAll('[data-pw-favorite],[data-pw-chrome-btn="favorite-product"]');
  if(!btns.length)return;
  if(favoriteToggleBusy())return;
  if(window.__pwFavoriteIdsCache&&!force){
    paintFavoriteButtons(window.__pwFavoriteIdsCache);
    return;
  }
  if(window.__pwFavoriteFetchInFlight)return;
  window.__pwFavoriteFetchInFlight=true;
  var gen=bumpFavoriteFetchGen();
  apiFetch(FAV_API).then(function(res){
    window.__pwFavoriteFetchInFlight=false;
    if(!res.ok)return;
    var ids={};
    var rawIds=(res.j&&res.j.ids)||[];
    if(rawIds.length){
      for(var i=0;i<rawIds.length;i++){
        var fid=String(rawIds[i]||'').toLowerCase();
        if(fid)ids[fid]=1;
      }
    }else{
      var products=(res.j&&res.j.products)||[];
      for(var p=0;p<products.length;p++){
        var pid=String(products[p]&&products[p].inventory_id||'').toLowerCase();
        if(pid)ids[pid]=1;
      }
    }
    var cache=window.__pwFavoriteIdsCache||{};
    var inflight=window.__pwFavoriteToggleInFlight||{};
    for(var k in inflight){
      if(!Object.prototype.hasOwnProperty.call(inflight,k))continue;
      if(cache[k])ids[k]=1;
      else delete ids[k];
    }
    if(gen!==window.__pwFavoriteFetchGen&&!favoriteToggleBusy()){
      /* stale empty fetch after a completed toggle: keep optimistic ids */
      for(var ck in cache){
        if(Object.prototype.hasOwnProperty.call(cache,ck)&&cache[ck])ids[ck]=1;
      }
    }
    window.__pwFavoriteIdsCache=ids;
    paintFavoriteButtons(ids);
  }).catch(function(){window.__pwFavoriteFetchInFlight=false;});
}
function enhanceCards(){
  var links=document.querySelectorAll('a[href*="/products/"]');
  for(var i=0;i<links.length;i++){
    var a=links[i];
    var id=productIdFromHref(a.getAttribute('href'));
    if(!id)continue;
    var card=a.closest('article,.pw-product-card,.pw-shop-card')||a.parentElement;
    if(!card||card.getAttribute('data-pw-actions-ready')==='1')continue;
    if(card.closest&&card.closest('[data-pw-personalize="recommended"]')){
      card.setAttribute('data-pw-actions-ready','1');
      continue;
    }
    card.setAttribute('data-pw-actions-ready','1');
    card.setAttribute('data-inventory-id',id);
  }
}
if(document.documentElement.getAttribute('data-pw-shop-actions-bound')!=='1'){
  document.documentElement.setAttribute('data-pw-shop-actions-bound','1');
  document.addEventListener('click',function(ev){
    if(pwShopLiveUiOff())return;
    var t=ev.target;if(!t||!t.closest)return;
    var addBtn=t.closest('[data-pw-add-cart],[data-pw-chrome-btn="add-cart"]');
    var buyBtn=t.closest('[data-pw-buy],[data-pw-chrome-btn="buy-now"]');
    if(addBtn){
      ev.preventDefault();ev.stopPropagation();
      var p=readProductFromEl(addBtn);if(!p){toast(COPY.error);return;}
      if(isPdpCartTrigger(addBtn)){openPdpVariantModal(p,'add');return;}
      addBtn.disabled=true;
      addToCart(p).finally(function(){addBtn.disabled=false;});
      return;
    }
    if(buyBtn){
      ev.preventDefault();ev.stopPropagation();
      var pBuy=readProductFromEl(buyBtn);if(!pBuy){toast(COPY.error);return;}
      if(isPdpCartTrigger(buyBtn)){openPdpVariantModal(pBuy,'buy');return;}
      buyBtn.disabled=true;
      addToCart(pBuy,{silent:true}).then(function(ok){
        if(ok) location.href=CART_PATH;
      }).finally(function(){buyBtn.disabled=false;});
      return;
    }
    var favBtn=t.closest('[data-pw-favorite],[data-pw-pdp-favorite],[data-pw-chrome-btn="favorite-product"]');
    if(!favBtn){
      var rec=t.closest('.pw-rec-fav');
      if(rec&&rec.getAttribute&&rec.getAttribute('data-pw-react-fav')==='1')return;
      favBtn=rec;
    }
    if(!favBtn){
      try{
        var topHit=document.elementFromPoint(ev.clientX||0,ev.clientY||0);
        var cardHit=topHit&&topHit.closest&&topHit.closest('a.pw-product-card-hit')&&!topHit.closest('[data-pw-favorite],[data-pw-pdp-favorite],[data-pw-chrome-btn="favorite-product"],.pw-rec-fav');
        var stack=cardHit?[]:(document.elementsFromPoint(ev.clientX||0,ev.clientY||0)||[]);
        for(var fi=0;fi<stack.length;fi++){
          var node=stack[fi];
          if(!node||!node.closest)continue;
          var hitFav=node.closest('[data-pw-favorite],[data-pw-pdp-favorite],[data-pw-chrome-btn="favorite-product"],.pw-rec-fav,.is-fav');
          if(!hitFav)continue;
          if(hitFav.getAttribute&&hitFav.getAttribute('data-pw-react-fav')==='1'){
            ev.preventDefault();ev.stopPropagation();
            if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();
            try{hitFav.click();}catch(_){}
            return;
          }
          favBtn=hitFav;
          break;
        }
      }catch(_){}
    }
    if(favBtn){
      if(favBtn.getAttribute&&favBtn.getAttribute('data-pw-react-fav')==='1')return;
      ev.preventDefault();ev.stopPropagation();
      if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();
      var p2=readProductFromEl(favBtn);if(!p2){toast(COPY.error);return;}
      favBtn.disabled=true;
      toggleFavorite(p2,favBtn).finally(function(){favBtn.disabled=false;});
    }
  },true);
}
function pinChromeIconBadges(){
  var buttons=document.querySelectorAll('[data-pw-chrome-btn],.pw-shop-bottom-nav a,.pw-bottom-nav a,.pw-shop-icon-btn,.pw-icon-btn');
  for(var i=0;i<buttons.length;i++){
    var el=buttons[i];
    var badge=el.querySelector('[data-pw-chrome-badge],.pw-cart-badge,.pw-shop-cart-badge');
    if(!badge)continue;
    var owner=badge.closest('a,button,[data-pw-chrome-btn],.pw-icon-btn,.pw-shop-icon-btn');
    if(owner&&owner!==el)continue;
    var wrap=el.querySelector(':scope > .pw-chrome-icon-wrap');
    if(!wrap){
      var svg=el.querySelector(':scope > svg')||el.querySelector('svg');
      var existing=svg&&svg.closest?svg.closest('.pw-chrome-icon-wrap'):null;
      if(existing&&el.contains(existing))wrap=existing;
    }
    if(!wrap)continue;
    if(badge.parentNode!==wrap)wrap.appendChild(badge);
  }
}
${PW_CHROME_COUNT_BADGE_RUNTIME_JS}
function cartQty(payload){
  if(payload&&typeof payload.count==='number')return Math.max(0,Math.round(Number(payload.count))||0);
  var items=Array.isArray(payload)?payload:payload&&payload.items;
  if(!Array.isArray(items))return 0;
  var n=0;
  for(var i=0;i<items.length;i++) n+=Math.max(0,Number(items[i]&&items[i].quantity)||1);
  return n;
}
function hydrateContactChatLinks(force){
  var zalo=document.querySelectorAll('[data-pw-chrome-btn="chat-zalo"],[data-pw-contact-channel="zalo"]');
  var fb=document.querySelectorAll('[data-pw-chrome-btn="chat-facebook"],[data-pw-contact-channel="facebook"]');
  var ig=document.querySelectorAll('[data-pw-chrome-btn="chat-instagram"],[data-pw-contact-channel="instagram"]');
  var wa=document.querySelectorAll('[data-pw-chrome-btn="chat-whatsapp"],[data-pw-contact-channel="whatsapp"]');
  var phone=document.querySelectorAll('[data-pw-chrome-btn="phone"],[data-pw-contact-channel="phone"]');
  if(!zalo.length&&!fb.length&&!ig.length&&!wa.length&&!phone.length)return;
  function apply(nodes,url,external){
    var i,el;
    for(i=0;i<nodes.length;i++){
      el=nodes[i];
      if(url){
        el.setAttribute('href',url);
        el.removeAttribute('data-pw-contact-pending');
        el.removeAttribute('aria-disabled');
        if(external){
          el.setAttribute('target','_blank');
          el.setAttribute('rel','noopener noreferrer');
        }else{
          el.removeAttribute('target');
          el.removeAttribute('rel');
        }
        el.style.removeProperty('display');
        el.style.removeProperty('pointer-events');
      }else if(el.getAttribute('data-pw-contact-pending')==='1'||!el.getAttribute('href')||el.getAttribute('href')==='#'){
        el.setAttribute('data-pw-contact-pending','1');
        el.setAttribute('aria-disabled','true');
        el.removeAttribute('href');
        el.style.display='none';
        el.style.pointerEvents='none';
      }
    }
  }
  function waHref(raw){
    var d=String(raw||'').replace(/[^0-9]/g,'');
    return d.length>=6?'https://wa.me/'+d:'';
  }
  function telHref(raw){
    var p=String(raw||'').replace(/[^0-9+]/g,'');
    return p.length>=6?'tel:'+p:'';
  }
  function applyChannels(c){
    c=c||{};
    apply(zalo,c.zaloUrl||'',true);
    apply(fb,c.messengerUrl||'',true);
    apply(ig,c.instagramUrl||'',true);
    apply(wa,waHref(c.phone||''),true);
    apply(phone,telHref(c.phone||''),false);
  }
  if(window.__pwContactChannelsCache&&!force){
    applyChannels(window.__pwContactChannelsCache);
    return;
  }
  if(pwShopLiveUiOff()||window.__pwContactFetchInFlight){
    if(window.__pwContactChannelsCache)applyChannels(window.__pwContactChannelsCache);
    return;
  }
  window.__pwContactFetchInFlight=true;
  apiFetch(CONTACT_API).then(function(res){
    window.__pwContactFetchInFlight=false;
    var c=res.ok&&res.j&&res.j.channels?res.j.channels:{};
    window.__pwContactChannelsCache=c;
    applyChannels(c);
  }).catch(function(){
    window.__pwContactFetchInFlight=false;
    applyChannels({});
  });
}
function hoistSizeGuideModal(modal){
  if(!modal||!document.body)return modal;
  if(modal.parentNode!==document.body)document.body.appendChild(modal);
  return modal;
}
function bindSizeGuideModal(){
  hoistSizeGuideModal(document.querySelector('[data-pw-size-guide-modal]'));
  if(window.__pwSizeGuideBound)return;
  window.__pwSizeGuideBound=1;
  document.addEventListener('click',function(e){
    var t=e.target;
    if(!t||!t.closest)return;
    var modal=document.querySelector('[data-pw-size-guide-modal]');
    if(!modal)return;
    hoistSizeGuideModal(modal);
    if(t.closest('[data-pw-size-guide-close]')){
      e.preventDefault();
      modal.setAttribute('hidden','');
      return;
    }
    if(t===modal){
      modal.setAttribute('hidden','');
      return;
    }
    var openBtn=t.closest('[data-pw-size-guide-open],[data-pw-pdp-slot="size-guide"] button,[data-pw-variant-size-guide]');
    if(!openBtn)return;
    e.preventDefault();
    modal.removeAttribute('hidden');
  });
}
function sharePageUrl(cb){
  var base=location.href.split('#')[0];
  function withRef(code){
    if(!code)return base;
    try{var parsed=new URL(base);parsed.searchParams.set('ref',code);return parsed.toString();}
    catch(e){return base+(base.indexOf('?')>=0?'&':'?')+'ref='+encodeURIComponent(code);}
  }
  if(window.__pwShareRef!=null){cb(withRef(window.__pwShareRef));return;}
  if(!accountId()){window.__pwShareRef='';cb(base);return;}
  var aid=accountId();
  if(window.__pwAffiliateMeAid===aid){
    var cached=window.__pwAffiliateMe;
    var cachedCode=cached&&cached.affiliate_status==='approved'?String(cached.referral_code||'').trim().toUpperCase():'';
    window.__pwShareRef=cachedCode;
    cb(withRef(cachedCode));
    return;
  }
  apiFetch(AFFILIATE_API).then(function(res){
    var me=res.j&&res.j.me;
    var code=me&&me.affiliate_status==='approved'?String(me.referral_code||'').trim().toUpperCase():'';
    window.__pwShareRef=code;
    cb(withRef(code));
  }).catch(function(){window.__pwShareRef='';cb(base);});
}
function copyShareUrl(url){
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(function(){toast(COPY.shareCopied);}).catch(function(){toast(COPY.shareFailed);});
    return;
  }
  toast(COPY.shareFailed);
}
function bindShareLeadCoupon(){
  document.querySelectorAll('[data-pw-share],[data-pw-chrome-btn="share"]').forEach(function(el){
    if(el.getAttribute('data-pw-share-bound'))return;
    el.setAttribute('data-pw-share-bound','1');
    el.addEventListener('click',function(e){
      e.preventDefault();
      var mode=el.getAttribute('data-pw-share')||'native';
      sharePageUrl(function(url){
        if(mode==='copy'){copyShareUrl(url);return;}
        if(navigator.share){
          navigator.share({url:url,title:document.title}).catch(function(){});
          return;
        }
        copyShareUrl(url);
      });
    });
  });
  document.querySelectorAll('form[data-pw-lead-form-el],form[data-pw-lead-form],#pw-lead-form').forEach(function(f){
    if(f.getAttribute('data-pw-lead-bound'))return;
    f.setAttribute('data-pw-lead-bound','1');
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var msg=f.querySelector('.pw-form-msg');
      var btn=f.querySelector('button[type=submit]');
      if(btn)btn.disabled=true;
      var fd=new FormData(f);
      apiFetch(f.getAttribute('data-api')||LEAD_API,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          name:fd.get('name')||'',
          phone:fd.get('phone')||'',
          email:fd.get('email')||'',
          message:fd.get('message')||''
        })
      }).then(function(res){
        if(msg){
          msg.hidden=false;
          msg.textContent=res.ok?(f.getAttribute('data-success')||'OK'):((res.j&&res.j.error)||f.getAttribute('data-error')||COPY.error);
          msg.className='pw-form-msg '+(res.ok?'pw-form-ok':'pw-form-err');
        }
        if(res.ok)f.reset();
      }).catch(function(){
        if(msg){msg.hidden=false;msg.textContent=f.getAttribute('data-error')||COPY.error;msg.className='pw-form-msg pw-form-err';}
      }).finally(function(){if(btn)btn.disabled=false;});
    });
  });
  document.querySelectorAll('form[data-pw-coupon-form-el],[data-pw-coupon-form] form').forEach(function(f){
    if(f.getAttribute('data-pw-coupon-bound'))return;
    f.setAttribute('data-pw-coupon-bound','1');
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var msg=f.querySelector('.pw-form-msg');
      var btn=f.querySelector('button[type=submit]');
      var code=String((new FormData(f)).get('code')||'').trim();
      if(!code)return;
      if(btn)btn.disabled=true;
      apiFetch(CART_API).then(function(cartRes){
        var items=(cartRes.ok&&cartRes.j&&cartRes.j.items)||[];
        var lines=[];
        for(var i=0;i<items.length;i++){
          var it=items[i]||{};
          var id=String(it.inventory_id||it.inventoryId||(it.card&&it.card.inventory_id)||'');
          if(id)lines.push({inventoryId:id,lineSubtotal:0});
        }
        if(!lines.length){
          if(msg){msg.hidden=false;msg.textContent=COPY.couponNeedCart;msg.className='pw-form-msg pw-form-err';}
          return null;
        }
        return apiFetch(f.getAttribute('data-api')||COUPON_API,{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({code:code,cartLines:lines})
        });
      }).then(function(res){
        if(!res)return;
        if(res.ok&&res.j&&res.j.ok){
          try{localStorage.setItem(PROMO_LS,JSON.stringify({code:res.j.code||code,name:res.j.name||'',discountAmount:res.j.discountAmount||0}));}catch(errLs){}
          if(msg){msg.hidden=false;msg.textContent=COPY.couponOk;msg.className='pw-form-msg pw-form-ok';}
        }else if(msg){
          msg.hidden=false;
          msg.textContent=(res.j&&res.j.error)||COPY.error;
          msg.className='pw-form-msg pw-form-err';
        }
      }).catch(function(){
        if(msg){msg.hidden=false;msg.textContent=COPY.error;msg.className='pw-form-msg pw-form-err';}
      }).finally(function(){if(btn)btn.disabled=false;});
    });
  });
}
function hydrateChromeBadges(force){
  pinChromeIconBadges();
  pwStampChromeCountKinds(document);
  pwClearNonCountChromeBadges(document);
  if(window.__pwChromeBadgeCache&&!force){
    var c=window.__pwChromeBadgeCache;
    pwSetChromeCountBadgeByKind('cart',c.cart);
    pwSetChromeCountBadgeByKind('wishlist',c.wishlist);
    pwSetChromeCountBadgeByKind('recently-viewed',c.recently);
    pwSetChromeCountBadgeByKind('notifications',c.notifications);
    return;
  }
  var got={cart:0,notifications:0,recently:0,wishlist:0};
  var pending=4;
  function finish(){
    pending-=1;
    if(pending>0)return;
    window.__pwChromeBadgeCache=got;
    if(pwIsAdminChromePreview()&&!got.cart&&!got.notifications&&!got.recently){
      pwApplyDemoChromeCountBadges(document);
    }
  }
  apiFetch(CART_API+(CART_API.indexOf('?')>=0?'&':'?')+'countOnly=1').then(function(res){
    if(res.ok){
      got.cart=cartQty(res.j);
      pwSetChromeCountBadgeByKind('cart',got.cart);
    }
  }).catch(function(){}).then(finish);
  apiFetch(FAV_API).then(function(res){
    if(res.ok){
      got.wishlist=(res.j&&typeof res.j.count==='number')?res.j.count:((res.j&&res.j.products)||[]).length;
      pwSetChromeCountBadgeByKind('wishlist',got.wishlist);
    }
  }).catch(function(){}).then(finish);
  apiFetch(RECENT_API).then(function(res){
    if(res.ok){
      got.recently=(res.j&&typeof res.j.count==='number')?res.j.count:((res.j&&res.j.products)||[]).length;
      pwSetChromeCountBadgeByKind('recently-viewed',got.recently);
    }
  }).catch(function(){}).then(finish);
  apiFetch(NOTIF_API).then(function(res){
    if(res.ok){
      got.notifications=(res.j&&typeof res.j.unreadCount==='number')?res.j.unreadCount:0;
      pwSetChromeCountBadgeByKind('notifications',got.notifications);
    }
  }).catch(function(){}).then(finish);
}
if(document.documentElement.getAttribute('data-pw-shop-actions-events')!=='1'){
  document.documentElement.setAttribute('data-pw-shop-actions-events','1');
  document.addEventListener('pw-cart-updated', function(){hydrateChromeBadges(true);});
  document.addEventListener('pw-shop-notifications-refresh', function(){hydrateChromeBadges(true);});
  document.addEventListener('pw-recently-viewed-updated', function(){hydrateChromeBadges(true);});
  document.addEventListener('pw-partner-site-guest-session-change',function(){captureAffiliate();paintAffiliateShareBar();});
  window.addEventListener('pw-partner-site-guest-session-change',function(){captureAffiliate();paintAffiliateShareBar();});
}
function runHydrate(forceNetwork){
  if(window.__pwShopHydrating)return;
  window.__pwShopHydrating=true;
  try{
    enhanceCards();
    hydrateChromeBadges(!!forceNetwork);
    hydrateContactChatLinks(!!forceNetwork);
    hydrateFavoriteButtons(!!forceNetwork);
    bindShareLeadCoupon();
    paintAffiliateShareBar();
  }finally{
    window.__pwShopHydrating=false;
  }
}
function run(){captureGoogleDiscount();captureAffiliate();paintAffiliateShareBar();bindSizeGuideModal();runHydrate(true);
  consumeGoogleHandoff().then(function(){captureAffiliate();paintAffiliateShareBar();flushPendingCart();});
  if(document.documentElement.getAttribute('data-pw-shop-actions-mo')==='1')return;
  document.documentElement.setAttribute('data-pw-shop-actions-mo','1');
  var moTimer=null;
  var obs=typeof MutationObserver!=='undefined'?new MutationObserver(function(recs){
    if(window.__pwShopHydrating)return;
    if(pwSaleMoSkip(recs))return;
    if(recs&&recs.length){
      var onlyVe=true;
      for(var ri=0;ri<recs.length;ri++){
        var tg=recs[ri].target;
        var el=tg&&(tg.nodeType===1?tg:tg.parentNode);
        if(!el||!el.closest||!el.closest('#nanoai-ve-gap-pluses,.nanoai-ve-ignore,[data-nanoai-ve-ignore]')){onlyVe=false;break;}
      }
      if(onlyVe)return;
    }
    if(moTimer)clearTimeout(moTimer);
    moTimer=setTimeout(function(){
      if(window.__pwShopHydrating)return;
      runHydrate(false);
    },240);
  }):null;
  if(obs)obs.observe(document.documentElement,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();</script>`
}
