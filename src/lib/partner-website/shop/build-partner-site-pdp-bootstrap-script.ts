import type { WebLocale } from '@/lib/i18n/config'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import { partnerSiteLoginPath, partnerSiteProductApiPath } from '@/lib/partner-website/shop/partner-site-shop-paths'
import {
  PW_SHOP_CARD_IMG_JS,
  PW_SHOP_HIDE_BROKEN_PDP_IMGS_JS,
  PW_SHOP_PDP_PAGE_SRC_JS,
} from '@/lib/partner-website/shop/inventory-shop-detail'
import { PW_REVEAL_PDP_GALLERY_MAIN_JS } from '@/lib/partner-website/shop/reveal-pdp-gallery-main'
import { PW_PDP_HERO_SWIPE_JS } from '@/lib/partner-website/shop/pdp-hero-swipe'
import { PW_ENSURE_GUEST_BROWSER_SESSION_JS } from '@/lib/partner-website/shop/partner-site-guest-browser-session'
import { PW_SHOP_LIVE_UI_OFF_FN } from '@/lib/partner-website/shop/pw-shop-live-ui-off'
import { PW_SHOP_NATIVE_TRACK_JS } from '@/lib/partner-website/shop/build-partner-site-shop-tracking-bridge-script'
import { PW_SITE_SALE_CARD_CSS, PW_SITE_SALE_VIEW_JS, partnerSiteSaleCopy } from '@/lib/partner-website/promotions/partner-site-sale-display'
import { listingPricePrefixRuntimeJs } from '@/lib/messaging/listing-import/per-sku-listing-price'
import {
  PW_PDP_HELPFUL_THUMB_ICON,
  PW_PDP_REVIEW_QA_ICON,
  PW_PDP_REVIEW_STAR_ICON,
  PW_PDP_RQ_CLOSE_ICON,
} from '@/lib/partner-website/shop/partner-site-pdp-review-qa'

/**
 * Live PDP fields on the shared visual shell. Sửa nhanh strips this script;
 * public pages also get a server bind — this keeps inventory current after load.
 * Reviews / Q&A / size-color hydrate from `/api/site/{slug}/products/{id}/*`.
 */
export function buildPartnerSitePdpBootstrapScript(input: { siteSlug: string; locale?: WebLocale }): string {
  const slug = input.siteSlug.trim()
  if (!slug) return ''
  const locale: WebLocale = input.locale || 'vi'
  const t = getPartnerSiteShopCopy(locale)
  const apiPrefix = partnerSiteProductApiPath(slug, '__ID__').replace('__ID__', '')
  const eventsApi = `/api/site/${encodeURIComponent(slug)}/personalization/events`
  const loginPath = partnerSiteLoginPath(slug)
  const saleCopy = partnerSiteSaleCopy(locale)
  const copy = {
    locale,
    expectedPrice: saleCopy.expectedPrice,
    expectedSave: saleCopy.expectedSave,
    teaserSave: saleCopy.teaserSave,
    save: saleCopy.save,
    flashName: saleCopy.flashName,
    clearanceName: saleCopy.clearanceName,
    currentPrice: saleCopy.currentPrice,
    countdownStarts: saleCopy.countdownStarts,
    countdownLeft: saleCopy.countdownLeft,
    flashRemaining: saleCopy.flashRemaining,
    teaserFallback: saleCopy.teaserFallback,
    activeFallback: saleCopy.activeFallback,
    birthdayCheckoutHint: saleCopy.birthdayCheckoutHint,
    birthdaySave: saleCopy.birthdaySave,
    birthdayEndsAfter: saleCopy.birthdayEndsAfter,
    sizeLabel: t.sizeLabel,
    colorLabel: t.colorLabel,
    pdpBrandLabel: t.pdpBrandLabel,
    pdpPurchasesLabel: t.pdpPurchasesLabel,
    pdpLikesLabel: t.pdpLikesLabel,
    pdpRatingLabel: t.pdpRatingLabel,
    pdpRatingCountSuffix: t.pdpRatingCountSuffix,
    pdpJumpReviews: t.pdpJumpReviews,
    pdpJumpQa: t.pdpJumpQa,
    reviewsTitle: t.reviewsTitle,
    reviewsTotalSuffix: t.reviewsTotalSuffix,
    reviewsWriteButton: t.reviewsWriteButton,
    reviewsFormRatingLabel: t.reviewsFormRatingLabel,
    reviewsFormContentPlaceholder: t.reviewsFormContentPlaceholder,
    reviewsFormContentLabel: t.reviewsFormContentLabel,
    reviewsFormImagesLabel: t.reviewsFormImagesLabel,
    reviewsFormNote: t.reviewsFormNote,
    reviewsFormAddVideo: t.reviewsFormAddVideo,
    reviewsFormAddPhoto: t.reviewsFormAddPhoto,
    reviewsCloseAria: t.reviewsCloseAria,
    reviewsStarUnit: t.reviewsStarUnit,
    reviewsFormSubmit: t.reviewsFormSubmit,
    reviewsSubmitSuccess: t.reviewsSubmitSuccess,
    reviewsSubmitLoginRequired: t.reviewsSubmitLoginRequired,
    reviewsSubmitAlreadyReviewed: t.reviewsSubmitAlreadyReviewed,
    reviewsSubmitNotEligible: t.reviewsSubmitNotEligible,
    reviewsPurchaseRequired: t.reviewsPurchaseRequired,
    reviewsPurchaseRequiredClose: t.reviewsPurchaseRequiredClose,
    reviewsEmpty: t.reviewsEmpty,
    reviewsLoadMore: t.reviewsLoadMore,
    reviewsUsefulLabel: t.reviewsUsefulLabel,
    reviewsMerchantReplyPrefix: t.reviewsMerchantReplyPrefix,
    qaTitle: t.qaTitle,
    qaAskButton: t.qaAskButton,
    qaFormPlaceholder: t.qaFormPlaceholder,
    qaFormSubmit: t.qaFormSubmit,
    qaSubmitSuccess: t.qaSubmitSuccess,
    qaSubmitLoginRequired: t.qaSubmitLoginRequired,
    qaEmpty: t.qaEmpty,
    qaLoadMore: t.qaLoadMore,
    qaAnswerButton: t.qaAnswerButton,
    qaAnswerFormPlaceholder: t.qaAnswerFormPlaceholder,
    qaAnswerSubmit: t.qaAnswerSubmit,
    qaAnswerNotEligible: t.qaAnswerNotEligible,
    qaAnswerSlotFull: t.qaAnswerSlotFull,
    qaVerifiedBadge: t.qaVerifiedBadge,
    qaAdminBadge: t.qaAdminBadge,
    qaNoAnswersYet: t.qaNoAnswersYet,
    reviewsFromCustomers: t.reviewsFromCustomers,
    reviewsSeeAll: t.reviewsSeeAll,
    reviewsSeeMore: t.reviewsSeeMore,
    reviewsHelpfulCount: t.reviewsHelpfulCount,
    reviewsHelpfulCountLong: t.reviewsHelpfulCountLong,
    reviewsMineHeading: t.reviewsMineHeading,
    reviewsOthersHeading: t.reviewsOthersHeading,
    reviewsCustomersHeading: t.reviewsCustomersHeading,
    reviewsMineBadge: t.reviewsMineBadge,
    qaSeeMore: t.qaSeeMore,
    qaCountSuffix: t.qaCountSuffix,
    qaAskedPrefix: t.qaAskedPrefix,
    qaReplyBuyerOnly: t.qaReplyBuyerOnly,
    qaModalTitle: t.qaModalTitle,
    qaLoginToAsk: t.qaLoginToAsk,
    qaBuyerReplied: t.qaBuyerReplied,
    qaAskTitle: t.qaAskTitle,
    qaLoginBanner: t.qaLoginBanner,
    qaReplyCancel: t.qaReplyCancel,
    qaHelpfulCount: t.qaHelpfulCount,
    qaSeeList: t.qaSeeList,
    qaEmptyHint: t.qaEmptyHint,
    qaReplyLoginRequired: t.qaReplyLoginRequired,
    reviewsVoteLoginRequired: t.reviewsVoteLoginRequired,
    reviewsStarLabel1: t.reviewsStarLabel1,
    reviewsStarLabel2: t.reviewsStarLabel2,
    reviewsStarLabel3: t.reviewsStarLabel3,
    reviewsStarLabel4: t.reviewsStarLabel4,
    reviewsStarLabel5: t.reviewsStarLabel5,
    sizeGuideButton: t.sizeGuideButton,
  }

  return `<script data-pw-pdp-bootstrap>(function(){
if(!document.getElementById('pw-site-sale-css')){var st=document.createElement('style');st.id='pw-site-sale-css';st.textContent=${JSON.stringify(PW_SITE_SALE_CARD_CSS)};document.head.appendChild(st);}
${PW_SHOP_LIVE_UI_OFF_FN};
if(pwShopLiveUiOff())return;
${PW_SHOP_NATIVE_TRACK_JS};
if(!document.querySelector('[data-pw-region="pdp-info"],[data-pw-region="gallery"],.pw-pdp'))return;
${PW_SHOP_CARD_IMG_JS};
${PW_SHOP_PDP_PAGE_SRC_JS};
${PW_REVEAL_PDP_GALLERY_MAIN_JS};
${PW_SHOP_HIDE_BROKEN_PDP_IMGS_JS};
${PW_PDP_HERO_SWIPE_JS};
hideBrokenPdpImgs();
var API_PREFIX=${JSON.stringify(apiPrefix)};
var EVENTS_API=${JSON.stringify(eventsApi)};
var LOGIN_PATH=${JSON.stringify(loginPath)};
var COPY=${JSON.stringify(copy)};
var THUMB_ICON=${JSON.stringify(PW_PDP_HELPFUL_THUMB_ICON)};
var STAR_ICON=${JSON.stringify(PW_PDP_REVIEW_STAR_ICON)};
var QA_ICON=${JSON.stringify(PW_PDP_REVIEW_QA_ICON)};
var CLOSE_ICON=${JSON.stringify(PW_PDP_RQ_CLOSE_ICON)};
var helpfulVotes={};
var catalogReviewTotal=0,catalogReviewScore=0,catalogQaTotal=0;
var REVIEW_PAGE_SIZE=20,SUMMARY_PAGE_SIZE=1;
var SESSION_KEY='app_guest_session_id';
var SESSION_KEY_LEGACY='nanoai_guest_session_id';
var SESSION_HDR='x-guest-session-id';
var ACCOUNT_KEY='app_guest_account_id';
var ACCOUNT_KEY_LEGACY='nanoai_guest_account_id';
var ACCOUNT_HDR='x-guest-account-id';
function readCookie(n){var p=document.cookie.split(';');for(var i=0;i<p.length;i++){var x=p[i].trim().split('=');if(x[0]===n)return decodeURIComponent(x.slice(1).join('=')||'');}return '';}
${PW_ENSURE_GUEST_BROWSER_SESSION_JS}
function sessionId(){return pwEnsureGuestSessionId();}
function accountId(){try{var ls=localStorage.getItem(ACCOUNT_KEY)||localStorage.getItem(ACCOUNT_KEY_LEGACY)||'';if(ls)return ls;}catch(e){}return readCookie('app_guest_account_sync')||readCookie(ACCOUNT_KEY);}
function authHeaders(){var h={'Content-Type':'application/json'};var s=sessionId(),a=accountId();if(s)h[SESSION_HDR]=s;if(a)h[ACCOUNT_HDR]=a;return h;}
function captureSession(res){
  var sid=res.headers.get(SESSION_HDR);if(sid){try{localStorage.setItem(SESSION_KEY,sid);localStorage.setItem(SESSION_KEY_LEGACY,sid);}catch(e){}}
  var aid=res.headers.get(ACCOUNT_HDR);if(aid){try{localStorage.setItem(ACCOUNT_KEY,aid);localStorage.setItem(ACCOUNT_KEY_LEGACY,aid);}catch(e){}}
}
function apiFetch(url,opts){
  opts=opts||{};opts.credentials='same-origin';
  opts.headers=Object.assign({},authHeaders(),opts.headers||{});
  return fetch(url,opts).then(function(r){captureSession(r);return r.json().then(function(j){return {ok:r.ok,status:r.status,j:j};}).catch(function(){return {ok:r.ok,status:r.status,j:{}};});});
}
function trackView(id){
  if(!id)return;
  apiFetch(EVENTS_API,{method:'POST',body:JSON.stringify({event:'view_product',inventory_id:id})}).then(function(res){
    if(res&&res.ok){try{document.dispatchEvent(new Event('pw-recently-viewed-updated'));}catch(e){}}
  }).catch(function(){});
}
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
function money(n){var v=Math.max(0,Math.round(Number(n)||0));try{return new Intl.NumberFormat(COPY.locale==='vi'?'vi-VN':COPY.locale,{style:'currency',currency:'VND',maximumFractionDigits:0}).format(v);}catch(e){return v.toLocaleString()+'₫';}}
${listingPricePrefixRuntimeJs(locale)}
function pdpBirthdayCount(iso){
  if(!iso)return '';
  var t=Date.parse(iso);if(!Number.isFinite(t))return '';
  var d=t-Date.now();if(d<=0)return '';
  var s=Math.floor(d/1000),days=Math.floor(s/86400),h=Math.floor((s%86400)/3600),m=Math.floor((s%3600)/60),sec=s%60;
  var hms=('0'+h).slice(-2)+':'+('0'+m).slice(-2)+':'+('0'+sec).slice(-2);
  return days>0?days+'d '+hms:hms;
}
function paintPdpBirthday(p){
  var card=document.querySelector('.pw-pdp-price-card');
  if(!card||!p)return;
  var slot=card.querySelector('[data-pw-pdp-slot="birthday"]');
  var offer=p.birthdayOffer||window.__pwBirthdayOffer||null;
  var pct=Math.max(0,Math.round(Number(p.birthdayOfferPercent||(offer&&offer.percent)||0)||0));
  var ends=String(p.birthdayOfferEndsAt||(offer&&(offer.countdownTo||offer.endsAt))||'').trim();
  if(p.isClearance===true||!(pct>0)){if(slot)slot.remove();return;}
  var sale=saleView(p);
  var list=Math.max(0,Math.round(Number(p.priceAmount)||0));
  if(!(list>0))list=Math.max(0,Math.round(Number(String(p.priceHint||'').replace(/[^\\d]/g,''))||0));
  var charged=sale&&sale.kind==='active'&&Number(p.salePriceAmount)>0?Math.round(Number(p.salePriceAmount)):list;
  var requested=Math.round(charged*pct/100);
  var cap=Math.round((list||charged)*15/100);
  var lineSave=Math.max(0,(list||charged)-charged);
  var saveAmt=Math.max(0,Math.min(requested,Math.max(0,cap-lineSave)));
  var hint=String(COPY.birthdayCheckoutHint||'').replace('{pct}',String(pct));
  var save=saveAmt?String(COPY.birthdaySave||'').replace('{amount}',money(saveAmt)):'';
  var count=pdpBirthdayCount(ends);
  if(!slot){
    slot=document.createElement('p');
    slot.className='pw-pdp-birthday-hint';
    slot.setAttribute('data-pw-pdp-slot','birthday');
    card.appendChild(slot);
  }
  slot.style.display='';
  slot.innerHTML=(hint?'<span>'+esc(hint)+'</span>':'')+(save?'<span>'+esc(save)+'</span>':'')
    +(count?'<span class="pw-pdp-birthday-count" data-pw-sale-countdown="'+esc(ends)+'" data-pw-sale-phase="active" data-pw-sale-kind="birthday">⏱ '+esc(COPY.birthdayEndsAfter||'')+' <strong data-pw-sale-hms>'+esc(count)+'</strong></span>':'');
}
${PW_SITE_SALE_VIEW_JS}
function productId(){
  var UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function pick(el){
    if(!el||!el.getAttribute)return '';
    var id=(el.getAttribute('data-inventory-id')||el.getAttribute('data-pw-inventory-id')||el.getAttribute('data-nanoai-inventory')||'').trim();
    return UUID.test(id)?id:'';
  }
  var hosts=document.querySelectorAll('[data-pw-region="pdp-info"],[data-pw-region="gallery"],.pw-pdp,[data-pw-pdp-add-cart],[data-pw-pdp-buy-now],[data-nanoai-try-on],[data-nanoai-inventory]');
  for(var i=0;i<hosts.length;i++){
    var el=hosts[i];
    if(el.closest&&el.closest('[data-pw-region="catalog"],[data-pw-related],[data-pw-outfit],.pw-product-card'))continue;
    var id=pick(el);
    if(id)return id;
  }
  var m=String(location.pathname||'').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return m?m[0]:'';
}
function setText(el,text){if(el)el.textContent=text;}
function stampId(el,id){if(el&&el.setAttribute)el.setAttribute('data-inventory-id',id);}
function showPdpImage(img,page,full,alt){
  if(!img||!page)return;
  img.removeAttribute('data-pw-pdp-img-broken');
  img.removeAttribute('data-pw-img-retry');
  img.hidden=false;
  img.style.removeProperty('display');
  img.classList.remove('pw-pdp-hero-img-hidden');
  var host=img.closest&&img.closest('[data-pw-el="thumb"],.pw-shop-product-thumb,.pw-pdp-hero-thumbs button,.pw-pdp-color');
  if(host){
    host.removeAttribute('data-pw-pdp-img-broken');
    host.hidden=false;
    host.style.removeProperty('display');
  }
  if(full)img.setAttribute('data-pw-full-src',full);
  if(alt!=null)img.setAttribute('alt',String(alt));
  img.setAttribute('src',page);
}
function goLogin(hash){
  var loc=location.pathname+(location.search||'')+(hash||location.hash||'');
  location.href=LOGIN_PATH+'?redirect='+encodeURIComponent(loc);
}
function imagesOf(p){
  var out=[],seen={};
  ;(p.galleryImages||[]).concat(p.imageUrl||'').forEach(function(url){
    var u=String(url||'').trim();
    if(!u||seen[u])return;
    seen[u]=1;out.push(u);
  });
  return out;
}
function isTryOnVideo(u){return /\\.(mp4|webm|mov)(\\?|#|$)/i.test(String(u||''));}
function coverImageOf(p){
  var u=String((p&&p.imageUrl)||'').trim();
  if(u&&!isTryOnVideo(u))return shopPdpOrigSrc(u)||u;
  var imgs=imagesOf(p);
  for(var i=0;i<imgs.length;i++){
    if(!isTryOnVideo(imgs[i]))return shopPdpOrigSrc(imgs[i])||imgs[i];
  }
  return '';
}
function stampCoverHosts(cover){
  if(!cover)return;
  document.querySelectorAll('[data-pw-region="pdp-info"],[data-pw-region="gallery"]').forEach(function(el){
    el.setAttribute('data-nanoai-cover-image',cover);
  });
}
function stampProductGatewayEl(el,main,second,sku,id,tryOn){
  if(main)el.setAttribute('data-nanoai-image',main);
  if(second)el.setAttribute('data-nanoai-image-2',second);
  if(sku)el.setAttribute('data-nanoai-sku',sku);
  if(id)el.setAttribute('data-nanoai-inventory',id);
  if(tryOn){
    if(!el.hasAttribute('data-nanoai-try-on'))el.setAttribute('data-nanoai-try-on','');
  }else if(!el.hasAttribute('data-nanoai-consult')){
    el.setAttribute('data-nanoai-consult','');
  }
}
function stampTryOnButtons(p){
  var imgs=imagesOf(p);
  var main='',second='';
  for(var i=0;i<imgs.length;i++){
    if(isTryOnVideo(imgs[i]))continue;
    if(!main){main=imgs[i];continue;}
    if(!second){second=imgs[i];break;}
  }
  var live=document.querySelector('[data-pw-region="gallery"] img[data-pw-el="main-image"],[data-pw-region="gallery"] .pw-pdp-hero-img');
  var liveSrc=pdpImgFullSrc(live);
  if(liveSrc&&!isTryOnVideo(liveSrc))main=shopPdpOrigSrc(liveSrc);
  var sku=String(p.sku||'').trim();
  var id=String(p.id||'').trim();
  var cover=coverImageOf(p);
  stampCoverHosts(cover);
  document.querySelectorAll('[data-nanoai-try-on],[data-pw-chrome-btn="try-on"]').forEach(function(el){
    stampProductGatewayEl(el,main,second,sku,id,true);
  });
  document.querySelectorAll('[data-nanoai-open-chat],[data-pw-chrome-btn="chat"]').forEach(function(el){
    if(el.closest&&el.closest('[data-pw-chrome-btn="chat-zalo"],[data-pw-chrome-btn="chat-facebook"]'))return;
    stampProductGatewayEl(el,cover||main,second,sku,id,false);
  });
}
function readPdpTrackProduct(fallbackId){
  var node=document.querySelector('[data-pw-pdp-track="1"]');
  var p=null;
  if(node){try{p=JSON.parse(node.textContent||'');}catch(e){}}
  if(!p||typeof p!=='object'){
    var info=document.querySelector('[data-pw-region="pdp-info"]');
    var title=info&&info.querySelector('[data-pw-el="title"]');
    var priceEl=info&&info.querySelector('[data-pw-el="price"]');
    var skuEl=(info&&info.querySelector('[data-pw-el="sku"],.pw-pdp-sku'))||document.querySelector('.pw-pdp-sku');
    p={
      id:fallbackId,
      name:title?(title.textContent||'').trim():'',
      priceHint:priceEl?(priceEl.textContent||'').trim():'',
      sku:skuEl?(skuEl.textContent||'').replace(/^SKU:\\s*/i,'').trim():''
    };
  }
  if(!p.id)p.id=fallbackId;
  return p;
}
function trackViewItemPayload(p){
  var pid=String((p&&(p.id||p.inventory_id))||'').trim();
  if(!pid)return;
  if(window.__pwPdpViewItemId===pid)return;
  window.__pwPdpViewItemId=pid;
  try{pwShopTrack('view_item',pwShopTrackProduct(p));}catch(e){}
}
function apply(p){
  var id=String(p.id||'').trim();
  if(!id)return;
  window.__pwPdpLiveProduct=p;
  trackView(id);
  trackViewItemPayload(p);
  stampId(document.body,id);
  document.querySelectorAll('[data-pw-region="pdp-info"],[data-pw-region="gallery"],.pw-pdp,.pw-pdp-sticky,[data-pw-pdp-favorite],[data-pw-pdp-add-cart],[data-pw-pdp-buy-now]').forEach(function(el){stampId(el,id);});
  var name=String(p.name||'Product');
  document.querySelectorAll('[data-pw-region="pdp-info"] [data-pw-el="title"],.pw-pdp-title').forEach(function(el){setText(el,name);});
  var sku=String(p.sku||'').trim();
  if(sku){
    document.querySelectorAll('[data-pw-region="pdp-info"] [data-pw-el="sku"],.pw-pdp-sku strong').forEach(function(el){setText(el,sku);});
  }
  var brand=String(p.brandName||'').trim();
  document.querySelectorAll('[data-pw-pdp-slot="brand"]').forEach(function(el){
    if(!brand){el.style.display='none';return;}
    el.style.display='';
    setText(el,(COPY.pdpBrandLabel||'')+': '+brand);
  });
  var desc=String(p.detailDescription||p.description||'').trim();
  function sanitizeDescHtml(html){
    try{
      var doc=new DOMParser().parseFromString(String(html||''),'text/html');
      doc.querySelectorAll('script,style,iframe,object,embed,svg,math,form,meta,link,base,template').forEach(function(n){n.remove();});
      doc.body.querySelectorAll('*').forEach(function(node){
        Array.prototype.slice.call(node.attributes||[]).forEach(function(attr){
          var n=String(attr.name||'').toLowerCase();
          var v=String(attr.value||'').trim();
          if(n.indexOf('on')===0||n==='srcdoc'){node.removeAttribute(attr.name);return;}
          if((n==='href'||n==='src'||n==='action')&&!/^(?:https?:\\/\\/|\\/(?!\\/)|#|mailto:|tel:)/i.test(v)){node.removeAttribute(attr.name);}
        });
      });
      return doc.body.innerHTML;
    }catch(_){return '';}
  }
  if(desc)document.querySelectorAll('.pw-shop-product-detail-body[data-pw-el="desc"],[data-pw-pdp-tabpanel="description"] [data-pw-el="desc"]').forEach(function(el){
    if(/<[a-z][\s\S]*>/i.test(desc))el.innerHTML=sanitizeDescHtml(typeof rewritePdpHtmlString==='function'?rewritePdpHtmlString(desc):desc);
    else setText(el,desc);
    rewriteDescImgs(el);
  });
  var sale=saleView(p);
  var price=priceFromPrefix(p)+(sale?sale.price:String(p.priceHint||'').trim());
  if(price)document.querySelectorAll('[data-pw-region="pdp-info"] [data-pw-el="price"]').forEach(function(el){
    var compare=el.querySelector('[data-pw-el="compare-price"]');
    if(compare){
      el.childNodes.forEach(function(n){if(n.nodeType===3)n.textContent='';});
      el.insertBefore(document.createTextNode(price),el.firstChild);
      if(sale&&sale.kind==='teaser'){
        compare.textContent='→ '+(sale.expected||'');
        compare.style.display='';
        compare.classList.add('pw-price-expected');
      }else{
        compare.textContent=sale?sale.compare:'';
        compare.style.display=sale&&sale.compare?'':'none';
        compare.classList.remove('pw-price-expected');
      }
    }
    else setText(el,price);
  });
  document.querySelectorAll('[data-pw-pdp-slot="flash"]').forEach(function(el){
    if(!sale||!sale.badge){el.style.display='none';return;}
    el.style.display='';
    el.className=(el.className||'').replace(/pw-pdp-sale-pill\\S*/g,'');
    el.classList.add('pw-pdp-sale-pill','pw-pdp-sale-pill-'+(sale.kind||'active'));
    if(sale.promoKind)el.classList.add('pw-pdp-sale-pill-'+sale.promoKind);
    el.textContent=sale.badge;
  });
  var card=document.querySelector('.pw-pdp-price-card');
  var timer=card&&card.querySelector('[data-pw-pdp-slot="sale-timer"]');
  if(sale&&sale.countdown&&sale.promoKind!=='clearance'){
    var prefix=sale.promoKind==='flash'?String(COPY.flashRemaining||'')
      :String((sale.kind==='active'?COPY.countdownLeft:COPY.countdownStarts)||'').replace('{label}',sale.program||'');
    if(!timer&&card){
      timer=document.createElement('div');
      timer.setAttribute('data-pw-pdp-slot','sale-timer');
      var flashEl=card.querySelector('[data-pw-pdp-slot="flash"]');
      if(flashEl&&flashEl.nextSibling)card.insertBefore(timer,flashEl.nextSibling);
      else if(flashEl)card.appendChild(timer);
      else card.insertBefore(timer,card.firstChild);
    }
    if(timer){
      timer.style.display='';
      timer.className='pw-pdp-sale-timer pw-pdp-sale-timer-'+(sale.promoKind==='flash'?'flash':sale.kind);
      timer.setAttribute('data-pw-sale-countdown',sale.countdown);
      timer.setAttribute('data-pw-sale-phase',sale.kind||'');
      timer.setAttribute('data-pw-sale-kind',sale.promoKind||'');
      timer.setAttribute('data-pw-sale-label',sale.program||'');
      timer.innerHTML='⏱ '+esc(prefix)+' <span data-pw-sale-hms></span>';
    }
  }else if(timer){
    timer.style.display='none';
  }
  var kicker=card&&card.querySelector('[data-pw-pdp-slot="price-kicker"]');
  if(sale){
    if(!kicker&&card){
      kicker=document.createElement('p');
      kicker.className='pw-pdp-price-kicker';
      kicker.setAttribute('data-pw-pdp-slot','price-kicker');
      var after=timer||card.querySelector('[data-pw-pdp-slot="flash"]');
      if(after&&after.nextSibling)card.insertBefore(kicker,after.nextSibling);
      else if(after)card.appendChild(kicker);
      else card.insertBefore(kicker,card.firstChild);
    }
    if(kicker){
      kicker.style.display='';
      kicker.textContent=sale.kind==='teaser'?String(COPY.currentPrice||''):(sale.program||'');
    }
  }else if(kicker){
    kicker.style.display='none';
  }
  document.querySelectorAll('[data-pw-pdp-slot="savings"]').forEach(function(el){
    if(!sale){el.style.display='none';return;}
    el.style.display='';
    el.textContent=sale.kind==='teaser'
      ?(COPY.teaserSave||COPY.expectedSave||'').replace('{program}',sale.program||'').replace('{pct}',String(sale.percent)).replace('{amount}',sale.savings)
      :(COPY.save||'').replace('{program}',sale.program||'').replace('{amount}',sale.savings);
  });
  paintPdpBirthday(p);
  var imgs=imagesOf(p);
  var main=imgs[0]||'';
  if(main){
    document.querySelectorAll('[data-pw-region="gallery"] img[data-pw-el="main-image"],[data-pw-region="gallery"] .pw-pdp-hero-img,[data-pw-region="gallery"] .pw-shop-product-img').forEach(function(img){
      if(!galleryFaceVisible(img))return;
      var page=shopPdpPageSrc(main);
      var full=shopPdpOrigSrc(main);
      showPdpImage(img,page||main,full,name);
    });
  }
  document.querySelectorAll('[data-pw-region="gallery"]').forEach(function(gallery){
    var photoThumbIndex=0;
    gallery.querySelectorAll('[data-pw-el="thumb"],.pw-shop-product-thumb').forEach(function(thumb){
      if(thumb.hasAttribute('data-pw-pdp-video-thumb'))return;
      if(!thumb.hasAttribute('data-pw-el'))thumb.setAttribute('data-pw-el','thumb');
      var url=imgs[photoThumbIndex++];
      if(!galleryFaceVisible(thumb))return;
      if(!url){thumb.hidden=true;thumb.style.display='none';return;}
      thumb.hidden=false;thumb.style.display='';
      var img=thumb.querySelector('img');
      if(img){
        img.setAttribute('src',shopPdpPageSrc(url)||url);
        img.setAttribute('data-pw-full-src',shopPdpOrigSrc(url));
        img.setAttribute('alt',name);
        if(!img.getAttribute('loading'))img.setAttribute('loading','lazy');
      }
    });
  });
  var sold=Math.max(0,Math.round(Number(p.purchasesCount||0))||0);
  var likes=Math.max(0,Math.round(Number(p.likesCount||0))||0);
  var reviews=Math.max(0,Math.round(Number(p.reviewsCount||0))||0);
  var rating=Number(p.ratingScore||0);
  catalogReviewTotal=reviews;
  catalogReviewScore=isFinite(rating)?rating:0;
  catalogQaTotal=Math.max(0,Math.round(Number(p.questionsCount||0))||0);
  var ratingText=isFinite(rating)?Number(rating).toFixed(1):'0.0';
  var statsHtml='<span>🛒 '+esc(COPY.pdpPurchasesLabel)+': <strong>'+esc(String(sold))+'</strong></span>'+
    '<span>♥ '+esc(COPY.pdpLikesLabel)+': <strong data-pw-stat="likes">'+esc(String(likes))+'</strong></span>'+
    '<span><span class="pw-pdp-star">★</span> '+esc(COPY.pdpRatingLabel)+': <strong>'+esc(ratingText)+'/5</strong> ('+esc(String(reviews))+' '+esc(COPY.pdpRatingCountSuffix)+')</span>'+
    '<a href="#pw-pdp-reviews">'+esc(COPY.pdpJumpReviews)+'</a><a href="#pw-pdp-qa">'+esc(COPY.pdpJumpQa)+'</a>';
  document.querySelectorAll('[data-pw-pdp-slot="stats"],.pw-pdp-stats').forEach(function(el){el.innerHTML=statsHtml;});
  paintPdpLikeCounts(likes);
  stampTryOnButtons(p);
  hideBrokenPdpImgs();
  mountPdpHeroSwipeAll();
}
function isListingFavBtn(btn){
  if(!btn||!btn.getAttribute)return false;
  if(btn.getAttribute('data-pw-pdp-favorite')!=null)return false;
  if(btn.classList&&btn.classList.contains('pw-rec-fav'))return true;
  return !!(btn.closest&&btn.closest('.pw-product-card-media,[data-pw-el="card-media"],.pw-product-card,[data-pw-el="card"]'));
}
function paintPdpLikeCounts(likes){
  var n=Math.max(0,Math.round(Number(likes)||0));
  document.querySelectorAll('[data-pw-like-count]').forEach(function(el){
    if(el.closest&&el.closest('.pw-rec-fav,.pw-product-card-media,[data-pw-el="card-media"]'))return;
    el.textContent=String(n);
  });
  document.querySelectorAll('[data-pw-stat="likes"]').forEach(function(el){el.textContent=String(n);});
  document.querySelectorAll('[data-pw-favorite],[data-pw-pdp-favorite],[data-pw-chrome-btn="favorite-product"]').forEach(function(btn){
    if(isListingFavBtn(btn))return;
    btn.setAttribute('data-pw-like-base',String(n));
    if(btn.querySelector&&btn.querySelector('[data-pw-like-count],svg,.pw-pdp-like-copy'))return;
    btn.textContent='♡ '+String(n);
  });
}
function ensureSection(sel,id,region,title,qa){
  var el=document.querySelector(sel);
  if(el){
    if(!el.id)el.id=id;
    if(qa)el.setAttribute('data-pw-pdp-slot','qa');
    return el;
  }
  el=document.createElement('section');
  el.id=id;
  el.className='pw-shop-reviews';
  el.setAttribute('data-pw-region',region);
  if(qa)el.setAttribute('data-pw-pdp-slot','qa');
  el.innerHTML='<h2 data-pw-el="section-title">'+esc(title)+'</h2>';
  var catalog=document.querySelector('[data-pw-region="catalog"]');
  var main=document.querySelector('main')||document.body;
  if(catalog&&catalog.parentNode)catalog.parentNode.insertBefore(el,catalog);
  else main.appendChild(el);
  return el;
}
function stars(n){
  var r=Math.max(0,Math.min(5,Math.round(Number(n)||0))),s='';
  for(var i=1;i<=5;i++)s+=i<=r?'★':'☆';
  return s;
}
function starPicker(value){
  var s='';
  for(var i=1;i<=5;i++){
    s+='<button type="button" data-pw-review-star="'+i+'" aria-label="'+i+'">★</button>';
  }
  return '<div class="pw-pdp-write-stars" data-pw-review-stars="1" data-rating="'+value+'">'+s+'</div>';
}
function starCaption(n){
  var i=Math.max(1,Math.min(5,Math.round(Number(n)||5)));
  var labels=[COPY.reviewsStarLabel1,COPY.reviewsStarLabel2,COPY.reviewsStarLabel3,COPY.reviewsStarLabel4,COPY.reviewsStarLabel5];
  return String(labels[i-1]||'')+' • '+i+' '+String(COPY.reviewsStarUnit||'');
}
function setStarValue(host,n){
  host.setAttribute('data-rating',String(n));
  var btns=host.querySelectorAll('[data-pw-review-star]');
  for(var i=0;i<btns.length;i++)btns[i].style.color=(i+1)<=n?'#f59e0b':'#d1d5db';
  var cap=host.closest('.pw-pdp-write-form')&&host.closest('.pw-pdp-write-form').querySelector('[data-pw-write-star-caption]');
  if(cap)cap.textContent=starCaption(n);
}
function pdpBuyBox(){
  return document.querySelector('.pw-shop-pdp-info')||document.querySelector('[data-pw-region="pdp-info"]:not(.pw-shop-product-detail)');
}
function rehomePdpBuyBox(){
  var info=pdpBuyBox();
  if(!info)return;
  var qty=info.querySelector('[data-pw-el="qty"]');
  var qtyHost=qty&&qty.parentElement&&qty.parentElement!==info?qty.parentElement:qty;
  var actions=info.querySelector('.pw-pdp-actions');
  var before=qtyHost||actions;
  document.querySelectorAll('[data-pw-pdp-option]').forEach(function(block){
    if(info.contains(block))return;
    if(before)info.insertBefore(block,before);
    else info.appendChild(block);
  });
  info.querySelectorAll('.pw-pdp-total,.pw-pdp-notes,.pw-pdp-policy').forEach(function(el){el.remove();});
  document.querySelectorAll('.pw-shop-product-layout > .pw-pdp-total,.pw-pdp > .pw-pdp-total,.pw-shop-product-layout > .pw-pdp-notes,.pw-shop-product-layout > .pw-pdp-policy').forEach(function(el){el.remove();});
}
function paintPills(kind,items){
  rehomePdpBuyBox();
  var info=pdpBuyBox();
  var block=info&&info.querySelector('[data-pw-pdp-option="'+kind+'"]');
  if(!block&&kind==='color'){
    var colorPill=info&&info.querySelector('.pw-pdp-color')||document.querySelector('.pw-pdp-color');
    block=colorPill&&colorPill.closest?colorPill.closest('[data-pw-el="variant"],[data-pw-pdp-option]') :null;
    if(block&&info&&!info.contains(block)){
      var qty=info.querySelector('[data-pw-el="qty"]');
      var qtyHost=qty&&qty.parentElement&&qty.parentElement!==info?qty.parentElement:qty;
      info.insertBefore(block,qtyHost||info.querySelector('.pw-pdp-actions')||null);
    }
  }
  if(!items||!items.length){
    if(block)block.style.display='none';
    return;
  }
  if(!block){
    if(!info)return;
    if(info.querySelector('[data-pw-pdp-option="'+kind+'"]'))return;
    block=document.createElement('div');
    block.setAttribute('data-pw-el','variant');
    block.setAttribute('data-pw-pdp-option',kind);
    block.style.marginTop='16px';
    var qty2=info.querySelector('[data-pw-el="qty"]');
    var qtyHost2=qty2&&qty2.parentElement&&qty2.parentElement!==info?qty2.parentElement:qty2;
    if(qtyHost2)info.insertBefore(block,qtyHost2);
    else info.appendChild(block);
  }
  block.style.display='';
  var label=kind==='color'?COPY.colorLabel:COPY.sizeLabel;
  var pills='';
  for(var i=0;i<items.length;i++){
    var name=String(items[i].name||items[i]||'').trim();
    if(!name)continue;
    var img=String(items[i].img||'').trim();
    var price=Math.round(Number(items[i].price)||0);
    var swatch=img?'<img src="'+esc(shopImg({imageUrl:img}))+'" data-pw-full-src="'+esc(shopPdpOrigSrc(img))+'" alt="" loading="lazy" decoding="async" />':'';
    var face=kind==='color'?swatch+'<span class="pw-pdp-color-name">'+esc(name)+'</span>':(swatch||esc(name));
    pills+='<button type="button" class="pw-pdp-pill'+(kind==='color'?' pw-pdp-color':'')+(i===0?' is-active':'')+'" data-pw-pdp-option-value="'+esc(name)+'"'+(price>0?' data-pw-variant-price="'+price+'"':'')+'>'+face+'</button>';
  }
  var keepGuide=kind==='size'?block.querySelector('[data-pw-pdp-slot="size-guide"]'):null;
  block.innerHTML='<p style="font-weight:700;margin:0 0 8px;font-size:14px">'+esc(label)+'</p><div class="pw-pdp-pills">'+pills+'</div>';
  if(kind==='size'){
    if(keepGuide)block.appendChild(keepGuide);
    else {
      var sgHost=info||pdpBuyBox();
      var sgKind=(sgHost&&sgHost.getAttribute('data-pw-size-guide-kind'))||'';
      if(sgKind&&document.querySelector('[data-pw-size-guide-modal]')){
        var wrap=document.createElement('div');
        wrap.setAttribute('data-pw-pdp-slot','size-guide');
        wrap.style.marginTop='8px';
        wrap.innerHTML='<button type="button" class="pw-shop-btn pw-shop-btn-outline" style="font-size:13px" data-pw-size-guide-open="1" data-pw-size-guide-kind="'+esc(sgKind)+'">'+esc(COPY.sizeGuideButton||'')+'</button>';
        block.appendChild(wrap);
      }
    }
  }
}
function pdpColorPrice(c){return Math.round(Number(c&&c.price)||0);}
function mergePdpColors(prev,next){
  var base=Array.isArray(prev)?prev:[];
  var incoming=Array.isArray(next)?next:[];
  if(!incoming.length)return base;
  var by={};
  for(var i=0;i<base.length;i++){
    var key=String(base[i]&&base[i].name||'').trim().toLowerCase();
    if(key)by[key]=base[i];
  }
  var out=[];
  for(var j=0;j<incoming.length;j++){
    var c=incoming[j]||{};
    var name=String(c.name||'').trim();
    if(!name)continue;
    var old=by[name.toLowerCase()]||null;
    var price=pdpColorPrice(c)||pdpColorPrice(old);
    out.push({name:name,img:String(c.img||(old&&old.img)||''),price:price,sku:String(c.sku||c.sku_code||(old&&(old.sku||old.sku_code))||'')});
  }
  return out;
}
function paintPdpSelectedColorPrice(name){
  var p=window.__pwPdpLiveProduct;
  if(!p||p.isClearance===true)return;
  var key=String(name||'').trim().toLowerCase();
  if(!key||!Array.isArray(p.colors))return;
  var list=0;
  for(var i=0;i<p.colors.length;i++){
    if(String(p.colors[i]&&p.colors[i].name||'').trim().toLowerCase()!==key)continue;
    list=pdpColorPrice(p.colors[i]);
    break;
  }
  if(!(list>0))return;
  var base=Math.round(Number(p.priceAmount)||0);
  var sale=Number(p.salePriceAmount);
  var display=list;
  var compare=0;
  if(Number.isFinite(sale)&&sale>0&&base>0&&sale<base){
    display=Math.round(list*(sale/base));
    compare=list;
  }
  document.querySelectorAll('[data-pw-region="pdp-info"] [data-pw-el="price"]').forEach(function(el){
    var text=money(display);
    var cmp=el.querySelector('[data-pw-el="compare-price"]');
    if(cmp){
      el.childNodes.forEach(function(n){if(n.nodeType===3)n.textContent='';});
      el.insertBefore(document.createTextNode(text),el.firstChild);
      cmp.textContent=compare>0?money(compare):'';
      cmp.style.display=compare>0?'':'none';
      cmp.classList.remove('pw-price-expected');
    }else setText(el,text);
  });
}
function applyOptions(options){
  rehomePdpBuyBox();
  if(!options)return;
  var sizes=Array.isArray(options.sizes)?options.sizes.map(function(s){return {name:String(s||'').trim()};}).filter(function(s){return s.name;}):[];
  var live=window.__pwPdpLiveProduct;
  var colors=[];
  if(Array.isArray(options.colors)&&options.colors.length){
    var stamped=[];
    document.querySelectorAll('[data-pw-pdp-option="color"] .pw-pdp-pill').forEach(function(pill){
      stamped.push({name:String(pill.getAttribute('data-pw-pdp-option-value')||'').trim(),price:Math.round(Number(pill.getAttribute('data-pw-variant-price'))||0)});
    });
    colors=mergePdpColors(stamped,mergePdpColors(live&&live.colors,options.colors.map(function(c){
      return {name:String(c&&c.name||'').trim(),img:String(c&&c.img||'').trim(),price:pdpColorPrice(c),sku:String(c&&(c.sku||c.sku_code)||'')};
    })));
  }
  if(live)live.colors=colors;
  else if(colors.length)window.__pwPdpLiveProduct={colors:colors};
  paintPills('size',sizes);
  paintPills('color',colors);
  var active=document.querySelector('[data-pw-pdp-option="color"] .pw-pdp-pill.is-active');
  if(active)paintPdpSelectedColorPrice(active.getAttribute('data-pw-pdp-option-value')||'');
  hideBrokenPdpImgs();
}
function fmtDate(s){
  try{var d=new Date(s);if(isNaN(d.getTime()))return '';return d.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'});}catch(e){return '';}
}
function loggedIn(){return Boolean(accountId());}
function verifiedBadge(){
  return '<span class="pw-pdp-verified" title="'+esc(COPY.qaVerifiedBadge)+'" role="img" aria-label="'+esc(COPY.qaVerifiedBadge)+'">'
    +'<svg class="pw-pdp-verified-icon" viewBox="0 0 24 24" aria-hidden="true">'
    +'<path fill="#16a34a" d="M12 2 4 5v6.09c0 5.05 3.41 9.76 8.05 11.01.13.04.26.06.4.06.14 0 .27-.02.4-.06 4.64-1.25 8.05-5.96 8.05-11.01V5l-8-3z"/>'
    +'<path fill="#22c55e" d="M12 3.54 5.5 6.02v4.78c0 4.14 2.86 8.18 6.5 9.85 3.64-1.67 6.5-5.71 6.5-9.85V6.02L12 3.54z"/>'
    +'<path fill="none" stroke="#fff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" d="M9.2 11.9 11.4 14.1 15.9 8.6"/>'
    +'</svg><span class="pw-pdp-verified-label">'+esc(COPY.qaVerifiedBadge)+'</span></span>';
}
function helpfulCountTpl(kind,inModal){
  if(kind==='qa')return COPY.qaHelpfulCount;
  return inModal?COPY.reviewsHelpfulCountLong:COPY.reviewsHelpfulCount;
}
function helpfulCountText(kind,n,inModal){
  var count=Math.max(0,Number(n||0)||0);
  if(count<=0)return '';
  return String(helpfulCountTpl(kind,inModal)||'').replace('{n}',String(count));
}
function helpfulVoteKey(kind,id){return kind+':'+id;}
function helpfulSnapshot(kind,id,fallbackN,fallbackVoted){
  var s=helpfulVotes[helpfulVoteKey(kind,id)];
  if(s)return s;
  return {n:Math.max(0,Number(fallbackN||0)||0),voted:Boolean(fallbackVoted)};
}
function paintHelpfulBtn(btn,voted,n){
  if(!btn)return;
  var count=Math.max(0,Number(n||0)||0);
  var kind=btn.hasAttribute('data-pw-qa-vote')?'qa':'review';
  var inModal=Boolean(btn.closest&&btn.closest('[data-pw-rq-modal]'));
  btn.classList.toggle('is-on',Boolean(voted));
  btn.setAttribute('aria-pressed',voted?'true':'false');
  btn.setAttribute('title',COPY.reviewsUsefulLabel||'');
  btn.setAttribute('aria-label',COPY.reviewsUsefulLabel||'');
  var row=btn.closest('.pw-pdp-helpful');
  if(!row){
    row=document.createElement('div');
    row.className='pw-pdp-helpful';
    if(btn.parentNode)btn.parentNode.insertBefore(row,btn);
    row.appendChild(btn);
  }
  var nEl=row.querySelector('[data-pw-helpful-n]');
  if(!nEl){
    nEl=document.createElement('span');
    nEl.className='pw-pdp-helpful-n';
    row.insertBefore(nEl,btn);
  }
  nEl.setAttribute('data-pw-helpful-n',String(count));
  nEl.textContent=helpfulCountText(kind,count,inModal);
  nEl.hidden=count<=0;
  var label=btn.querySelector('.pw-pdp-helpful-label');
  if(!label){
    label=document.createElement('span');
    label.className='pw-pdp-helpful-label';
    btn.appendChild(label);
  }
  label.textContent=COPY.reviewsUsefulLabel||'';
}
function paintHelpfulUi(kind,id,voted,n,busy){
  var count=Math.max(0,Number(n||0)||0);
  helpfulVotes[helpfulVoteKey(kind,id)]={n:count,voted:Boolean(voted)};
  var attr=kind==='qa'?'data-pw-qa-vote':'data-pw-review-vote';
  var nodes=document.querySelectorAll('['+attr+']');
  for(var i=0;i<nodes.length;i++){
    if(nodes[i].getAttribute(attr)!==id)continue;
    paintHelpfulBtn(nodes[i],voted,count);
    if(busy)nodes[i].setAttribute('data-pw-busy','1');
    else nodes[i].removeAttribute('data-pw-busy');
  }
}
function helpfulRow(kind,id,n,voted,inModal,extraHtml){
  var count=Math.max(0,Number(n||0)||0);
  var on=Boolean(voted);
  helpfulVotes[helpfulVoteKey(kind,id)]={n:count,voted:on};
  var countHtml='<span class="pw-pdp-helpful-n" data-pw-helpful-n="'+count+'"'+(count<=0?' hidden':'')+'>'+esc(helpfulCountText(kind,count,inModal))+'</span>';
  return '<div class="pw-pdp-helpful">'+countHtml+(extraHtml||'')+'<button type="button" class="pw-pdp-helpful-btn'+(on?' is-on':'')+'" data-pw-'+kind+'-vote="'+esc(id)+'" aria-pressed="'+(on?'true':'false')+'" title="'+esc(COPY.reviewsUsefulLabel)+'" aria-label="'+esc(COPY.reviewsUsefulLabel)+'">'+THUMB_ICON+'<span class="pw-pdp-helpful-label">'+esc(COPY.reviewsUsefulLabel)+'</span></button></div>';
}
function readHelpfulCountFromDom(btn){
  var row=btn.closest('.pw-pdp-helpful');
  var nEl=row&&row.querySelector('[data-pw-helpful-n]');
  if(nEl)return Number(nEl.getAttribute('data-pw-helpful-n')||nEl.textContent||0)||0;
  var m=String(btn.textContent||'').match(/(\d+)/);
  return m?Number(m[1])||0:0;
}
function toggleHelpfulVote(btn,kind){
  if(!btn)return;
  if(btn.getAttribute('data-pw-busy'))return;
  var itemId=btn.getAttribute(kind==='qa'?'data-pw-qa-vote':'data-pw-review-vote');
  if(!itemId)return;
  var snap=helpfulSnapshot(kind,itemId,readHelpfulCountFromDom(btn),btn.classList.contains('is-on'));
  var wasOn=Boolean(snap.voted);
  var prevN=Number(snap.n||0)||0;
  paintHelpfulUi(kind,itemId,!wasOn,Math.max(0,prevN+(wasOn?-1:1)),true);
  var path=kind==='qa'?'/questions/':'/reviews/';
  apiFetch(API_PREFIX+encodeURIComponent(productId())+path+encodeURIComponent(itemId)+'/vote',{method:'POST'}).then(function(res){
    if(res.status===401){paintHelpfulUi(kind,itemId,wasOn,prevN,false);rqToast(COPY.reviewsVoteLoginRequired);return;}
    if(!res.ok||!res.j||!res.j.ok){paintHelpfulUi(kind,itemId,wasOn,prevN,false);return;}
    paintHelpfulUi(kind,itemId,Boolean(res.j.voted),Number(res.j.usefulCount||0),false);
  }).catch(function(){
    paintHelpfulUi(kind,itemId,wasOn,prevN,false);
  });
}
function emptySample(kind,label){
  var cls=kind==='review'?'pw-pdp-rq-icon-review':'pw-pdp-rq-icon-qa';
  var icon=kind==='review'?STAR_ICON:QA_ICON;
  return '<div class="pw-pdp-rq-empty"><span class="pw-pdp-rq-empty-icon '+cls+'" aria-hidden="true">'+icon+'</span><p class="pw-shop-muted">'+esc(label)+'</p></div>';
}
function splitSlots(answers){
  answers=answers||[];
  function by(slot){for(var i=0;i<answers.length;i++){if(answers[i].replySlot===slot)return answers[i];}return null;}
  var admin=by('admin');
  var userOne=by('user_one');
  var userTwo=by('user_two');
  if(!admin){for(var i=0;i<answers.length;i++){if(answers[i].answerType==='admin'){admin=answers[i];break;}}}
  var buyers=[];
  for(var i=0;i<answers.length;i++){if(answers[i].answerType==='buyer')buyers.push(answers[i]);}
  if(!userOne){for(var i=0;i<buyers.length;i++){if(!userTwo||buyers[i].id!==userTwo.id){userOne=buyers[i];break;}}}
  if(!userTwo){for(var i=0;i<buyers.length;i++){if(!userOne||buyers[i].id!==userOne.id){userTwo=buyers[i];break;}}}
  return {admin:admin,userOne:userOne,userTwo:userTwo};
}
function buyerReplyCount(slots){
  return (slots.userOne&&String(slots.userOne.content||'').trim()?1:0)+(slots.userTwo&&String(slots.userTwo.content||'').trim()?1:0);
}
function slotVerified(q,slots,n){
  var row=n===1?slots.userOne:slots.userTwo;
  if(!row||!String(row.content||'').trim())return false;
  if(row.isVerified||row.verified||row.guestAccountId||row.linkedUserId)return true;
  return Boolean(q.isImported);
}
function reviewCard(r,sample){
  var photos=sample?[]:(r.imageUrls||[]).map(function(u){return String(u||'').trim();}).filter(Boolean);
  var photoHtml=photos.length?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">'+photos.map(function(u){return '<img src="'+esc(shopImg({imageUrl:u}))+'" data-pw-full-src="'+esc(shopPdpOrigSrc(u))+'" alt="" loading="lazy" decoding="async" style="width:72px;height:72px;object-fit:cover;border-radius:8px" />';}).join('')+'</div>':'';
  var reply=String(r.merchantReply||'').trim();
  var replyHtml=reply?'<div class="pw-pdp-rq-reply"><div class="pw-pdp-rq-who"><strong>'+esc(r.merchantReplyBy||'Shop')+'</strong><span class="pw-pdp-rq-meta-side">'+esc(fmtDate(r.merchantReplyAt||r.createdAt))+'</span></div><p style="margin:4px 0 0">'+esc(reply)+'</p></div>':'';
  var title=String(r.title||'').trim();
  var verified=(r.verified===true)||r.guestAccountId||r.linkedUserId||(r.isImported&&String(r.content||'').trim())?verifiedBadge():'';
  var mine=(!sample)&&Boolean(r.isCurrentUser);
  var mineBadge=mine?'<span class="pw-pdp-rq-mine-badge">'+esc(COPY.reviewsMineBadge||'')+'</span>':'';
  var name=esc(r.reviewerName||'')+(sample?':':'');
  var dateHtml=sample
    ?'<span class="pw-shop-muted pw-pdp-rq-date">'+esc(fmtDate(r.createdAt))+'</span>'
    :'<div class="pw-shop-muted pw-pdp-rq-date">'+esc(fmtDate(r.createdAt))+'</div>';
  return '<article class="pw-pdp-rq-item'+(mine?' is-mine':'')+'" data-pw-el="card" data-pw-review-id="'+esc(r.id)+'" id="review-'+esc(r.id)+'">'+mineBadge+'<div class="pw-pdp-rq-item-head"><div><div class="pw-pdp-rq-who"><strong data-pw-el="card-name">'+name+'</strong>'+verified+(sample?dateHtml:'')+'</div>'+(sample?'':dateHtml)+'</div><span class="pw-pdp-star">'+stars(r.rating)+'</span></div>'+(title?'<p class="pw-pdp-rq-title">'+esc(title)+'</p>':'')+'<p data-pw-el="body">'+esc(r.content||'')+'</p>'+photoHtml+replyHtml+helpfulRow('review',r.id,r.usefulCount,r.userHasVoted,!sample)+'</article>';
}
function questionCard(q,sample){
  var slots=splitSlots(q.answers);
  var reply='';
  if(slots.admin&&String(slots.admin.content||'').trim()){
    reply+='<div class="pw-pdp-rq-reply"><div class="pw-pdp-rq-who"><strong>'+esc(slots.admin.responderName||'Shop')+'</strong><span class="pw-pdp-rq-meta-side">'+esc(fmtDate(slots.admin.createdAt))+'</span></div><p style="margin:4px 0 0">'+esc(slots.admin.content||'')+'</p></div>';
  }
  if(slots.userOne&&String(slots.userOne.content||'').trim()){
    reply+='<div class="pw-pdp-rq-reply buyer"><div class="pw-pdp-rq-who"><strong>'+esc(slots.userOne.responderName||'')+'</strong>'+(slotVerified(q,slots,1)?verifiedBadge():'')+'<span class="pw-pdp-rq-meta-side">'+esc(COPY.qaBuyerReplied)+' · '+esc(fmtDate(slots.userOne.createdAt))+'</span></div><p style="margin:4px 0 0">'+esc(slots.userOne.content||'')+'</p></div>';
  }
  if(slots.userTwo&&String(slots.userTwo.content||'').trim()){
    reply+='<div class="pw-pdp-rq-reply buyer"><div class="pw-pdp-rq-who"><strong>'+esc(slots.userTwo.responderName||'')+'</strong>'+(slotVerified(q,slots,2)?verifiedBadge():'')+'<span class="pw-pdp-rq-meta-side">'+esc(COPY.qaBuyerReplied)+' · '+esc(fmtDate(slots.userTwo.createdAt))+'</span></div><p style="margin:4px 0 0">'+esc(slots.userTwo.content||'')+'</p></div>';
  }
  var canReply=buyerReplyCount(slots)<2;
  var ansForm='';
  var sampleReply='';
  if(canReply){
    if(sample){
      sampleReply='<button type="button" class="pw-pdp-qa-reply-link" data-pw-qa-open-reply="'+esc(q.id)+'">'+esc(COPY.qaReplyBuyerOnly)+'</button>';
    } else if(loggedIn()){
      ansForm='<div style="margin-top:8px"><button type="button" class="pw-pdp-qa-reply-link" data-pw-qa-answer-open="'+esc(q.id)+'">'+esc(COPY.qaReplyBuyerOnly)+'</button>'
        +'<div hidden class="pw-pdp-qa-answer-form" data-pw-qa-answer-form="'+esc(q.id)+'"><textarea rows="2" data-pw-qa-answer-body placeholder="'+esc(COPY.qaAnswerFormPlaceholder)+'"></textarea><p data-pw-qa-answer-msg hidden></p>'
        +'<div class="pw-pdp-qa-answer-actions"><button type="button" class="pw-shop-btn" data-pw-qa-answer-submit="'+esc(q.id)+'">'+esc(COPY.qaAnswerSubmit)+'</button>'
        +'<button type="button" class="pw-shop-btn pw-shop-btn-outline" data-pw-qa-answer-cancel="'+esc(q.id)+'">'+esc(COPY.qaReplyCancel)+'</button></div></div></div>';
    }
  }
  return '<article class="pw-pdp-rq-item" data-pw-el="card" data-pw-question-id="'+esc(q.id)+'" id="question-'+esc(q.id)+'"><p style="margin:0"><strong data-pw-el="card-name">'+esc(q.askerName||'')+'</strong> '+esc(COPY.qaAskedPrefix)+' <span data-pw-el="body">'+esc(q.content||'')+'</span></p><div class="pw-shop-muted" style="font-size:12px">'+esc(fmtDate(q.createdAt))+'</div>'+reply+ansForm+helpfulRow('qa',q.id,q.usefulCount,q.userHasVoted,!sample,sampleReply)+'</article>';
}
function closeBtnHtml(){
  return '<button type="button" class="pw-pdp-rq-close" data-pw-rq-close aria-label="'+esc(COPY.reviewsCloseAria||'')+'">'+CLOSE_ICON+'</button>';
}
function ensureDialogLayout(modal,write){
  if(!modal)return;
  var dlg=modal.querySelector('.pw-pdp-rq-dialog');
  if(!dlg){
    dlg=document.createElement('div');
    dlg.className='pw-pdp-rq-dialog'+(write?' pw-pdp-rq-dialog-write':'');
    while(modal.firstChild)dlg.appendChild(modal.firstChild);
    modal.appendChild(dlg);
  }
  dlg.classList.toggle('pw-pdp-rq-dialog-write',Boolean(write));
  var head=dlg.querySelector('.pw-pdp-rq-dialog-head');
  if(head){
    head.querySelectorAll('[data-pw-rq-close]').forEach(function(btn){
      if(!btn.classList.contains('pw-pdp-rq-close')){
        btn.className='pw-pdp-rq-close';
        btn.setAttribute('aria-label',COPY.reviewsCloseAria||'');
        btn.innerHTML=CLOSE_ICON;
      }
    });
  }
  if(dlg.querySelector('.pw-pdp-rq-dialog-body'))return;
  var body=document.createElement('div');
  body.className='pw-pdp-rq-dialog-body';
  var kids=[].slice.call(dlg.children);
  for(var i=0;i<kids.length;i++){
    if(kids[i]===head)continue;
    body.appendChild(kids[i]);
  }
  dlg.appendChild(body);
}
function ensureModal(id,kind){
  var el=document.getElementById(id);
  if(el){
    ensureDialogLayout(el,kind==='write');
    if(el.parentElement!==document.body)document.body.appendChild(el);
    return el;
  }
  el=document.createElement('div');
  el.id=id;
  el.className='pw-pdp-rq-modal';
  el.hidden=true;
  el.setAttribute('data-pw-rq-modal',kind);
  el.setAttribute('role','dialog');
  if(kind==='write'){
    el.innerHTML='<div class="pw-pdp-rq-dialog pw-pdp-rq-dialog-write"><div class="pw-pdp-rq-dialog-head"><strong>'+esc(COPY.reviewsTitle)+'</strong>'+closeBtnHtml()+'</div><div class="pw-pdp-rq-dialog-body" data-pw-pdp-slot="review-form"></div></div>';
  } else if(kind==='qa'){
    el.innerHTML='<div class="pw-pdp-rq-dialog"><div class="pw-pdp-rq-dialog-head"><strong>'+esc(COPY.qaModalTitle)+'</strong>'+closeBtnHtml()+'</div><div class="pw-pdp-rq-dialog-body"><div class="pw-pdp-rq-strip" data-pw-rq-product-strip></div><div data-pw-pdp-slot="qa-form"></div><div class="pw-pdp-rq-list" data-pw-pdp-slot="qa-list"></div></div></div>';
  } else {
    el.innerHTML='<div class="pw-pdp-rq-dialog"><div class="pw-pdp-rq-dialog-head"><strong>'+esc(COPY.reviewsTitle)+'</strong><div class="pw-pdp-rq-dialog-head-actions"><button type="button" class="pw-shop-btn pw-shop-btn-outline" data-pw-rq-open-write="1">'+esc(COPY.reviewsWriteButton)+'</button>'+closeBtnHtml()+'</div></div><div class="pw-pdp-rq-dialog-body"><div class="pw-pdp-rq-strip" data-pw-rq-product-strip></div><div class="pw-pdp-rq-list" data-pw-pdp-slot="review-list"></div></div></div>';
  }
  document.body.appendChild(el);
  return el;
}
function paintProductStrips(){
  var nameEl=document.querySelector('[data-pw-region="pdp-info"] [data-pw-el="title"],.pw-pdp-title');
  var priceEl=document.querySelector('[data-pw-region="pdp-info"] [data-pw-el="price"],.pw-shop-price');
  var img=document.querySelector('[data-pw-region="gallery"] img[data-pw-el="main-image"],[data-pw-region="gallery"] .pw-pdp-hero-img,[data-pw-region="gallery"] .pw-shop-product-img');
  var name=String(nameEl&&nameEl.textContent||'').trim();
  var price=String(priceEl&&priceEl.textContent||'').trim();
  var src=img&&(img.getAttribute('src')||'');
  var html=(src?'<img src="'+esc(src)+'" alt="" />':'')+'<div><strong>'+esc(name)+'</strong>'+(price?'<p class="pw-shop-price" style="margin:0">'+esc(price)+'</p>':'')+'</div>';
  document.querySelectorAll('[data-pw-rq-product-strip]').forEach(function(el){el.innerHTML=html;});
}
function openRqModal(kind){
  if(kind==='reviews'||kind==='qa')paintProductStrips();
  var m=document.querySelector('[data-pw-rq-modal="'+kind+'"]');
  if(m){m.hidden=false;m.removeAttribute('hidden');}
}
function closeRqModal(el){
  if(!el)return;
  el.hidden=true;
}
function closeRqModals(){
  document.querySelectorAll('[data-pw-rq-modal]').forEach(function(m){m.hidden=true;});
}
function rqToast(text){
  if(!text)return;
  var el=document.getElementById('pw-pdp-rq-toast');
  if(!el){
    el=document.createElement('div');
    el.id='pw-pdp-rq-toast';
    el.className='pw-pdp-rq-toast';
    document.body.appendChild(el);
  }
  el.textContent=text;
  el.hidden=false;
  clearTimeout(el._pwT);
  el._pwT=setTimeout(function(){el.hidden=true;},2500);
}
function highlightQuestionId(){
  var m=(location.hash||'').match(/^#question-(.+)$/);
  return m?m[1]:'';
}
function paintNeedBuy(form){
  if(!form)return;
  form.hidden=false;
  form.innerHTML='<div class="pw-pdp-rq-need-buy"><p>'+esc(COPY.reviewsPurchaseRequired||COPY.reviewsSubmitNotEligible||'')+'</p><button type="button" class="pw-shop-btn" data-pw-rq-close>'+esc(COPY.reviewsPurchaseRequiredClose||'OK')+'</button></div>';
}
function paintWriteForm(form){
  if(!form)return;
  form.hidden=false;
  form.innerHTML='<div class="pw-pdp-write-form"><p class="pw-pdp-write-star-caption" data-pw-write-star-caption>'+esc(starCaption(5))+'</p>'+starPicker(5)+'<div><label>'+esc(COPY.reviewsFormContentLabel||'')+'</label><textarea rows="4" data-pw-review-body placeholder="'+esc(COPY.reviewsFormContentPlaceholder)+'"></textarea></div><div><p class="pw-pdp-write-star-caption" style="font-weight:500">'+esc(COPY.reviewsFormImagesLabel||'')+'</p><div class="pw-pdp-write-media"><span>'+esc(COPY.reviewsFormAddVideo||'')+'</span><span>'+esc(COPY.reviewsFormAddPhoto||'')+'</span></div></div><p data-pw-review-msg hidden></p><button type="button" class="pw-shop-btn" data-pw-review-submit>'+esc(COPY.reviewsFormSubmit)+'</button><p class="pw-pdp-write-note">'+esc(COPY.reviewsFormNote||'')+'</p></div>';
  var starsEl=form.querySelector('[data-pw-review-stars]');
  if(starsEl)setStarValue(starsEl,5);
}
function ensureReviewUi(section){
  var modal=ensureModal('pw-pdp-reviews-modal','reviews');
  var write=ensureModal('pw-pdp-write-modal','write');
  var leftover=modal.querySelector('[data-pw-pdp-slot="review-form"]');
  var form=write.querySelector('[data-pw-pdp-slot="review-form"]')||write.querySelector('.pw-pdp-rq-dialog-body');
  if(leftover&&leftover!==form)leftover.hidden=true;
  var list=modal.querySelector('[data-pw-pdp-slot="review-list"]');
  var sample=section.querySelector('[data-pw-rq-review-sample]')||section;
  var countEl=section.querySelector('[data-pw-rq-review-count]');
  var scoreEl=section.querySelector('[data-pw-rq-review-score]');
  var more=modal.querySelector('[data-pw-review-more]');
  if(!more&&list){more=document.createElement('button');more.type='button';more.className='pw-shop-btn pw-shop-btn-outline';more.setAttribute('data-pw-review-more','1');more.textContent=COPY.reviewsLoadMore;more.hidden=true;list.insertAdjacentElement('afterend',more);}
  return {summary:countEl,score:scoreEl,list:list,sample:sample,more:more,form:form,modal:modal,write:write};
}
function ensureQaUi(section){
  var modal=ensureModal('pw-pdp-qa-modal','qa');
  var form=modal.querySelector('[data-pw-pdp-slot="qa-form"]');
  if(form){
    if(loggedIn()){
      form.innerHTML='<div class="pw-pdp-qa-ask-form"><p class="pw-pdp-qa-ask-title">'+esc(COPY.qaAskTitle)+'</p><div class="pw-pdp-qa-ask-form-row"><textarea rows="2" data-pw-qa-body placeholder="'+esc(COPY.qaFormPlaceholder)+'"></textarea><button type="button" class="pw-shop-btn" data-pw-qa-submit>'+esc(COPY.qaFormSubmit)+'</button></div><p data-pw-qa-msg hidden></p></div>';
    } else {
      form.innerHTML='<div class="pw-pdp-qa-login-banner"><p>'+esc(COPY.qaLoginBanner)+'</p><a class="pw-shop-btn" data-pw-qa-login-ask href="#">'+esc(COPY.qaLoginToAsk)+'</a></div>';
    }
  }
  var list=modal.querySelector('[data-pw-pdp-slot="qa-list"]');
  var sample=section.querySelector('[data-pw-rq-qa-sample]')||section;
  var countEl=section.querySelector('[data-pw-rq-qa-count]');
  var more=modal.querySelector('[data-pw-qa-more]');
  if(!more){more=document.createElement('button');more.type='button';more.className='pw-shop-btn pw-shop-btn-outline';more.setAttribute('data-pw-qa-more','1');more.textContent=COPY.qaLoadMore;more.hidden=true;list.insertAdjacentElement('afterend',more);}
  return {list:list,sample:sample,count:countEl,more:more,form:form,modal:modal};
}
function showMsg(el,text){
  if(!el)return;
  el.hidden=!text;
  el.textContent=text||'';
}
function bindLive(id){
  var reviewsPage=1,reviewsTotal=0,questionsPage=1,questionsTotal=0;
  var canReviewLive=false,hasReviewedLive=false;
  var reviewSec=ensureSection('#pw-pdp-reviews,[data-pw-region="reviews"]:not([data-pw-pdp-slot="qa"])','pw-pdp-reviews','reviews',COPY.reviewsTitle,false);
  var qaSec=ensureSection('#pw-pdp-qa,[data-pw-pdp-slot="qa"]','pw-pdp-qa','reviews',COPY.qaTitle,true);
  var reviewUi=ensureReviewUi(reviewSec);
  var qaUi=ensureQaUi(qaSec);
  function nodeLive(el){return !!(el&&el.isConnected);}
  function liveReviewUi(){
    if(nodeLive(reviewUi.sample)&&nodeLive(reviewUi.list)&&nodeLive(reviewUi.summary))return reviewUi;
    reviewSec=ensureSection('#pw-pdp-reviews,[data-pw-region="reviews"]:not([data-pw-pdp-slot="qa"])','pw-pdp-reviews','reviews',COPY.reviewsTitle,false);
    reviewUi=ensureReviewUi(reviewSec);
    return reviewUi;
  }
  function liveQaUi(){
    if(nodeLive(qaUi.sample)&&nodeLive(qaUi.list)&&nodeLive(qaUi.count))return qaUi;
    qaSec=ensureSection('#pw-pdp-qa,[data-pw-pdp-slot="qa"]','pw-pdp-qa','reviews',COPY.qaTitle,true);
    qaUi=ensureQaUi(qaSec);
    return qaUi;
  }
  function paintReviews(rows,append){
    reviewUi=liveReviewUi();
    if(!reviewUi.list)return;
    if(!append)reviewUi.list.innerHTML='';
    if(!rows.length&&!append)reviewUi.list.innerHTML='<p class="pw-shop-muted">'+esc(COPY.reviewsEmpty)+'</p>';
    else if(!append){
      var mine=[],others=[];
      for(var i=0;i<rows.length;i++){
        if(rows[i].isCurrentUser)mine.push(rows[i]);
        else others.push(rows[i]);
      }
      var html='';
      if(mine.length){
        html+='<h3 class="pw-pdp-rq-list-heading">'+esc(COPY.reviewsMineHeading||'')+'</h3>'+mine.map(function(r){return reviewCard(r,false);}).join('');
      }
      if(others.length){
        html+='<h3 class="pw-pdp-rq-list-heading">'+esc(mine.length?COPY.reviewsOthersHeading:COPY.reviewsCustomersHeading||COPY.reviewsOthersHeading||'')+'</h3>';
        html+=others.map(function(r){return reviewCard(r,false);}).join('');
      }
      reviewUi.list.innerHTML=html||'<p class="pw-shop-muted">'+esc(COPY.reviewsEmpty)+'</p>';
    } else reviewUi.list.insertAdjacentHTML('beforeend',rows.map(function(r){return reviewCard(r,false);}).join(''));
    if(reviewUi.sample){
      reviewUi.sample.innerHTML=rows[0]?'<div class="pw-pdp-rq-sample-box">'+reviewCard(rows[0],true)+'</div>':emptySample('review',COPY.reviewsEmpty);
    }
    var reviewCta=reviewSec.querySelector('[data-pw-rq-open-reviews]');
    if(reviewCta)reviewCta.textContent=rows[0]?COPY.reviewsSeeAll:COPY.reviewsSeeMore;
    var reviewCtas=reviewSec.querySelector('.pw-pdp-rq-ctas');
    if(reviewCtas)reviewCtas.classList.toggle('pw-pdp-rq-ctas-empty',!rows[0]);
    reviewUi.more.hidden=reviewUi.list.querySelectorAll('.pw-pdp-rq-item').length>=reviewsTotal;
  }
  function paintQuestions(rows,append){
    qaUi=liveQaUi();
    if(!qaUi.list)return;
    if(!append)qaUi.list.innerHTML='';
    if(!rows.length&&!append)qaUi.list.innerHTML='<p class="pw-shop-muted">'+esc(COPY.qaEmptyHint)+'</p>';
    else qaUi.list.insertAdjacentHTML('beforeend',rows.map(function(q){return questionCard(q,false);}).join(''));
    if(qaUi.sample){
      qaUi.sample.innerHTML=rows[0]?'<div class="pw-pdp-rq-sample-box">'+questionCard(rows[0],true)+'</div>':emptySample('qa',COPY.qaEmpty);
    }
    var qaCta=qaSec.querySelector('[data-pw-rq-open-qa]');
    if(qaCta)qaCta.textContent=rows[0]?COPY.qaSeeMore:COPY.qaSeeList;
    var qaCtas=qaSec.querySelector('.pw-pdp-rq-ctas');
    if(qaCtas){
      qaCtas.classList.toggle('pw-pdp-rq-ctas-empty',!rows[0]);
      qaCtas.classList.toggle('pw-pdp-rq-ctas-wide',Boolean(rows[0]));
    }
    qaUi.more.hidden=qaUi.list.querySelectorAll('.pw-pdp-rq-item').length>=questionsTotal;
  }
  function loadReviews(page,append,pageSize){
    return apiFetch(API_PREFIX+encodeURIComponent(id)+'/reviews?page='+page+'&pageSize='+(pageSize||REVIEW_PAGE_SIZE)).then(function(res){
      reviewUi=liveReviewUi();
      var j=res.j||{};
      reviewsTotal=Number(j.total||0);
      canReviewLive=j.canReview===true;
      hasReviewedLive=j.hasReviewed===true;
      var displayTotal=catalogReviewTotal>0?catalogReviewTotal:reviewsTotal;
      if(reviewUi.summary)reviewUi.summary.textContent=displayTotal+' '+COPY.reviewsTotalSuffix;
      var summary=j.summary;
      var score=catalogReviewScore>0?catalogReviewScore:(summary&&summary.average?summary.average:0);
      if(reviewUi.score)reviewUi.score.textContent=(score?Number(score).toFixed(1):'0.0')+'/5 ★';
      if(hasReviewedLive){
        document.querySelectorAll('[data-pw-rq-open-write]').forEach(function(btn){
          var inList=btn.closest('[data-pw-rq-modal="reviews"]');
          if(inList){btn.hidden=true;btn.textContent=COPY.reviewsWriteButton;return;}
          btn.hidden=false;
          btn.textContent=COPY.reviewsSeeMore;
        });
        if(reviewUi.form)reviewUi.form.hidden=false;
      } else {
        document.querySelectorAll('[data-pw-rq-open-write]').forEach(function(btn){
          btn.hidden=false;
          btn.textContent=COPY.reviewsWriteButton;
        });
      }
      paintReviews(j.reviews||[],append);
    });
  }
  function loadQuestions(page,append,pageSize){
    var hid=highlightQuestionId();
    var qs='?page='+page+'&pageSize='+(pageSize||REVIEW_PAGE_SIZE)+(hid?'&highlight='+encodeURIComponent(hid):'');
    return apiFetch(API_PREFIX+encodeURIComponent(id)+'/questions'+qs).then(function(res){
      qaUi=liveQaUi();
      var j=res.j||{};
      questionsTotal=Number(j.total||0);
      var qaDisplay=catalogQaTotal>0?catalogQaTotal:questionsTotal;
      if(qaUi.count)qaUi.count.textContent=qaDisplay+' '+COPY.qaCountSuffix;
      paintQuestions(j.questions||[],append);
    });
  }
  apiFetch(API_PREFIX+encodeURIComponent(id)+'/options').then(function(res){
    if(res.ok&&res.j&&res.j.options)applyOptions(res.j.options);
  }).catch(function(){});
  loadReviews(1,false,SUMMARY_PAGE_SIZE).catch(function(){});
  loadQuestions(1,false,SUMMARY_PAGE_SIZE).catch(function(){});
  function applyHash(){
    var h=location.hash||'';
    if(h==='#reviews'||h.indexOf('#review-')===0){reviewsPage=1;loadReviews(1,false);openRqModal('reviews');}
    if(h==='#qa'||h.indexOf('#question-')===0){
      questionsPage=1;
      loadQuestions(1,false).then(function(){
        openRqModal('qa');
        var m=h.match(/^#question-(.+)$/);
        if(!m)return;
        setTimeout(function(){
          var el=document.getElementById('question-'+m[1]);
          if(el&&el.scrollIntoView)el.scrollIntoView({block:'start'});
        },200);
      });
    }
  }
  window.addEventListener('hashchange',applyHash);
  applyHash();
  if(!window.__pwRqEscBound){
    window.__pwRqEscBound=1;
    document.addEventListener('keydown',function(ev){
      if(ev.key!=='Escape')return;
      var write=document.querySelector('[data-pw-rq-modal="write"]:not([hidden])');
      if(write){closeRqModal(write);return;}
      var open=document.querySelector('[data-pw-rq-modal]:not([hidden])');
      if(open)closeRqModal(open);
    });
  }
  reviewSec.setAttribute('data-pw-pdp-live','1');
  qaSec.setAttribute('data-pw-pdp-live','1');
  var oldPdpClick=window.__pwPdpClickHandler;
  if(oldPdpClick)document.removeEventListener('click',oldPdpClick,true);
  var onPdpClick=function(ev){
    var t=ev.target;if(!t||!t.closest)return;
    if(!nodeLive(reviewSec)||!nodeLive(reviewUi.sample))reviewUi=liveReviewUi();
    if(!nodeLive(qaSec)||!nodeLive(qaUi.sample))qaUi=liveQaUi();
    var pill=t.closest('[data-pw-pdp-option] .pw-pdp-pill');
    if(pill){
      ev.preventDefault();
      var host=pill.closest('[data-pw-pdp-option]');
      host.querySelectorAll('.pw-pdp-pill').forEach(function(p){p.classList.remove('is-active');});
      pill.classList.add('is-active');
      if(pill.closest('[data-pw-pdp-option="color"]'))paintPdpSelectedColorPrice(pill.getAttribute('data-pw-pdp-option-value')||'');
      var colorHost=pill.closest('[data-pw-pdp-option="color"]');
      var colorImg=colorHost&&pill.querySelector('img');
      var colorSrc=pdpImgFullSrc(colorImg);
      if(colorSrc){
        var colorPage=shopPdpPageSrc(colorSrc);
        var colorFull=shopPdpOrigSrc(colorSrc);
        document.querySelectorAll('[data-pw-region="gallery"] img[data-pw-el="main-image"],[data-pw-region="gallery"] .pw-pdp-hero-img,[data-pw-region="gallery"] .pw-shop-product-img').forEach(function(main){
          if(!galleryFaceVisible(main))return;
          if(main.closest&&main.closest('[data-pw-pdp-hero-track]'))return;
          showPdpImage(main,colorPage||colorSrc,colorFull,pill.getAttribute('data-pw-pdp-option-value')||'');
        });
        pwPdpHeroShowColor(colorPage||colorSrc,colorFull,pill.getAttribute('data-pw-pdp-option-value')||'');
        document.querySelectorAll('[data-nanoai-try-on],[data-pw-chrome-btn="try-on"]').forEach(function(el){
          el.setAttribute('data-nanoai-image',colorFull||colorSrc);
        });
        revealPdpGalleryMainImage();
      }
      return;
    }
    var videoThumb=t.closest('[data-pw-pdp-video-thumb]');
    if(videoThumb){
      ev.preventDefault();
      if(videoThumb.closest('.pw-pdp-hero')&&pwPdpHeroGo(videoThumb)){revealPdpGalleryMainImage();return;}
      document.querySelectorAll('[data-pw-region="gallery"] img[data-pw-el="main-image"],[data-pw-region="gallery"] .pw-pdp-hero-img,[data-pw-region="gallery"] .pw-shop-product-img').forEach(function(img){img.classList.add('pw-pdp-hero-img-hidden');});
      document.querySelectorAll('[data-pw-pdp-hero-video]').forEach(function(el){el.hidden=false;el.removeAttribute('hidden');});
      document.querySelectorAll('[data-pw-region="gallery"] [data-pw-el="thumb"],[data-pw-pdp-video-thumb]').forEach(function(el){el.classList.remove('is-active');});
      videoThumb.classList.add('is-active');
      revealPdpGalleryMainImage();
      return;
    }
    var photoThumb=t.closest('[data-pw-region="gallery"] [data-pw-el="thumb"]');
    if(photoThumb){
      ev.preventDefault();
      if(photoThumb.closest('.pw-pdp-hero')&&pwPdpHeroGo(photoThumb)){revealPdpGalleryMainImage();return;}
      var thumbImg=photoThumb.querySelector('img');
      var src=pdpImgFullSrc(thumbImg);
      if(src){
        var page=shopPdpPageSrc(src);
        var full=shopPdpOrigSrc(src);
        document.querySelectorAll('[data-pw-region="gallery"] img[data-pw-el="main-image"],[data-pw-region="gallery"] .pw-pdp-hero-img,[data-pw-region="gallery"] .pw-shop-product-img').forEach(function(main){
          if(!galleryFaceVisible(main))return;
          showPdpImage(main,page||src,full,thumbImg&&thumbImg.getAttribute('alt')||'');
        });
        document.querySelectorAll('[data-nanoai-try-on],[data-pw-chrome-btn="try-on"]').forEach(function(el){
          el.setAttribute('data-nanoai-image',full||src);
        });
      }
      document.querySelectorAll('[data-pw-pdp-hero-video]').forEach(function(el){el.hidden=true;});
      document.querySelectorAll('[data-pw-region="gallery"] [data-pw-el="thumb"],[data-pw-pdp-video-thumb]').forEach(function(el){el.classList.remove('is-active');});
      photoThumb.classList.add('is-active');
      revealPdpGalleryMainImage();
      return;
    }
    var qtyHost=t.closest('[data-pw-el="qty"]');
    if(qtyHost&&t.closest('button')){
      ev.preventDefault();
      var span=qtyHost.querySelector('span');
      var n=Math.max(1,Number(span&&span.textContent)||1);
      var label=String((t.closest('button').textContent)||'').trim();
      if(label==='−'||label==='-'||label==='–')n=Math.max(1,n-1);
      else n=Math.min(99,n+1);
      if(span)span.textContent=String(n);
      return;
    }
    var star=t.closest('[data-pw-review-star]');
    if(star){
      ev.preventDefault();
      var wrap=star.closest('[data-pw-review-stars]');
      if(wrap)setStarValue(wrap,Number(star.getAttribute('data-pw-review-star'))||5);
      return;
    }
    if(t.closest('[data-pw-rq-close]')||t.getAttribute&&t.getAttribute('data-pw-rq-modal')){
      if(t.closest('[data-pw-rq-close]')||t===t.closest('[data-pw-rq-modal]')){
        ev.preventDefault();
        var host=t.closest('[data-pw-rq-modal]');
        if(host)closeRqModal(host);
        else closeRqModals();
        return;
      }
    }
    if(t.closest('[data-pw-rq-open-reviews]')){
      ev.preventDefault();
      reviewsPage=1;
      if(reviewUi.list)reviewUi.list.hidden=false;
      loadReviews(1,false);openRqModal('reviews');return;
    }
    if(t.closest('[data-pw-rq-open-write]')){
      ev.preventDefault();
      if(hasReviewedLive){
        reviewsPage=1;
        if(reviewUi.list)reviewUi.list.hidden=false;
        loadReviews(1,false);openRqModal('reviews');return;
      }
      openRqModal('write');
      loadReviews(1,false).then(function(){
        var wf=reviewUi.form;
        if(!canReviewLive){paintNeedBuy(wf);return;}
        paintWriteForm(wf);
      });
      return;
    }
    if(t.closest('[data-pw-rq-open-qa]')){ev.preventDefault();questionsPage=1;loadQuestions(1,false);openRqModal('qa');return;}
    var vote=t.closest('[data-pw-review-vote]');
    if(vote){
      ev.preventDefault();
      toggleHelpfulVote(vote,'review');
      return;
    }
    var qvote=t.closest('[data-pw-qa-vote]');
    if(qvote){
      ev.preventDefault();
      toggleHelpfulVote(qvote,'qa');
      return;
    }
    if(t.closest('[data-pw-review-submit]')){
      ev.preventDefault();
      var form=document.querySelector('[data-pw-rq-modal="write"] [data-pw-pdp-slot="review-form"]')||reviewUi.form;
      var body=form&&form.querySelector('[data-pw-review-body]');
      var starsEl=form&&form.querySelector('[data-pw-review-stars]');
      var msg=form&&form.querySelector('[data-pw-review-msg]');
      var content=String(body&&body.value||'').trim();
      if(!content)return;
      var btn=t.closest('button');if(btn)btn.disabled=true;
      apiFetch(API_PREFIX+encodeURIComponent(id)+'/reviews',{method:'POST',body:JSON.stringify({rating:Number(starsEl&&starsEl.getAttribute('data-rating'))||5,content:content,locale:COPY.locale})}).then(function(res){
        var err=res.j&&res.j.error;
        if(res.status===401||err==='login_required'){rqToast(COPY.reviewsSubmitLoginRequired);return;}
        if(err==='already_reviewed'){showMsg(msg,COPY.reviewsSubmitAlreadyReviewed);return;}
        if(err==='not_eligible'){paintNeedBuy(form);return;}
        if(res.ok&&res.j&&res.j.ok){
          showMsg(msg,COPY.reviewsSubmitSuccess);
          if(body)body.value='';
          reviewsPage=1;
          loadReviews(1,false);
          closeRqModal(document.querySelector('[data-pw-rq-modal="write"]'));
          openRqModal('reviews');
        }
      }).finally(function(){if(btn)btn.disabled=false;});
      return;
    }
    if(t.closest('[data-pw-review-more]')){
      ev.preventDefault();
      reviewsPage+=1;
      loadReviews(reviewsPage,true);
      return;
    }
    if(t.closest('[data-pw-qa-submit]')){
      ev.preventDefault();
      var qaForm=document.querySelector('[data-pw-rq-modal="qa"] [data-pw-pdp-slot="qa-form"]')||qaSec.querySelector('[data-pw-pdp-slot="qa-form"]');
      var qaBody=qaForm&&qaForm.querySelector('[data-pw-qa-body]');
      var qaMsg=qaForm&&qaForm.querySelector('[data-pw-qa-msg]');
      var ask=String(qaBody&&qaBody.value||'').trim();
      if(!ask)return;
      var qaBtn=t.closest('button');if(qaBtn)qaBtn.disabled=true;
      apiFetch(API_PREFIX+encodeURIComponent(id)+'/questions',{method:'POST',body:JSON.stringify({content:ask})}).then(function(res){
        var err=res.j&&res.j.error;
        if(res.status===401||err==='login_required'){rqToast(COPY.qaSubmitLoginRequired);return;}
        if(res.ok&&res.j&&res.j.ok){showMsg(qaMsg,COPY.qaSubmitSuccess);if(qaBody)qaBody.value='';questionsPage=1;loadQuestions(1,false);}
      }).finally(function(){if(qaBtn)qaBtn.disabled=false;});
      return;
    }
    if(t.closest('[data-pw-qa-login-ask]')){
      ev.preventDefault();
      goLogin('#qa');
      return;
    }
    var openReply=t.closest('[data-pw-qa-open-reply]');
    if(openReply){
      ev.preventDefault();
      if(!loggedIn()){rqToast(COPY.qaReplyLoginRequired);return;}
      questionsPage=1;
      loadQuestions(1,false);
      openRqModal('qa');
      var openId=openReply.getAttribute('data-pw-qa-open-reply');
      setTimeout(function(){
        var box=document.querySelector('[data-pw-qa-answer-form="'+openId+'"]');
        if(box)box.hidden=false;
        var el=document.getElementById('question-'+openId);
        if(el&&el.scrollIntoView)el.scrollIntoView({block:'start'});
      },80);
      return;
    }
    var openAns=t.closest('[data-pw-qa-answer-open]');
    if(openAns){
      ev.preventDefault();
      if(!loggedIn()){rqToast(COPY.qaReplyLoginRequired);return;}
      var box=document.querySelector('[data-pw-qa-answer-form="'+openAns.getAttribute('data-pw-qa-answer-open')+'"]');
      if(box)box.hidden=!box.hidden;
      return;
    }
    var ansCancel=t.closest('[data-pw-qa-answer-cancel]');
    if(ansCancel){
      ev.preventDefault();
      var cancelForm=document.querySelector('[data-pw-qa-answer-form="'+ansCancel.getAttribute('data-pw-qa-answer-cancel')+'"]');
      if(cancelForm){
        cancelForm.hidden=true;
        var cancelBody=cancelForm.querySelector('[data-pw-qa-answer-body]');
        if(cancelBody)cancelBody.value='';
      }
      return;
    }
    var ansSubmit=t.closest('[data-pw-qa-answer-submit]');
    if(ansSubmit){
      ev.preventDefault();
      var qid=ansSubmit.getAttribute('data-pw-qa-answer-submit');
      var ansForm=document.querySelector('[data-pw-qa-answer-form="'+qid+'"]');
      var ansBody=ansForm&&ansForm.querySelector('[data-pw-qa-answer-body]');
      var ansMsg=ansForm&&ansForm.querySelector('[data-pw-qa-answer-msg]');
      var ans=String(ansBody&&ansBody.value||'').trim();
      if(!ans)return;
      ansSubmit.disabled=true;
      apiFetch(API_PREFIX+encodeURIComponent(id)+'/questions/'+encodeURIComponent(qid)+'/answers',{method:'POST',body:JSON.stringify({content:ans})}).then(function(res){
        var err=res.j&&res.j.error;
        if(res.status===401||err==='login_required'){rqToast(COPY.qaReplyLoginRequired);return;}
        if(err==='not_eligible'){showMsg(ansMsg,COPY.qaAnswerNotEligible);return;}
        if(err==='slot_full'){showMsg(ansMsg,COPY.qaAnswerSlotFull);return;}
        if(res.ok&&res.j&&res.j.ok){if(ansBody)ansBody.value='';if(ansForm)ansForm.hidden=true;questionsPage=1;loadQuestions(1,false);}
      }).finally(function(){ansSubmit.disabled=false;});
      return;
    }
    if(t.closest('[data-pw-qa-more]')){
      ev.preventDefault();
      questionsPage+=1;
      loadQuestions(questionsPage,true);
      return;
    }
  };
  window.__pwPdpClickHandler=onPdpClick;
  document.addEventListener('click',onPdpClick,true);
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
var id=productId();
rehomePdpBuyBox();
bindSizeGuideModal();
mountPdpHeroSwipeAll();
if(!window.__pwPdpHeroSwipeBound){
  window.__pwPdpHeroSwipeBound=1;
  document.addEventListener('pw-shop-visual-ready',function(){mountPdpHeroSwipeAll();});
}
if(!id)return;
trackView(id);
bindLive(id);
if(document.querySelector('[data-pw-pdp-server-bound="1"]')){
  trackViewItemPayload(readPdpTrackProduct(id));
}else{
  fetch(API_PREFIX+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store'}).then(function(r){return r.json();}).then(function(j){
    if(j&&j.product){
      if(j.birthdayOffer){
        j.product.birthdayOffer=j.birthdayOffer;
        if(j.birthdayOffer.percent)j.product.birthdayOfferPercent=j.birthdayOffer.percent;
        j.product.birthdayOfferEndsAt=j.birthdayOffer.countdownTo||j.birthdayOffer.endsAt||j.product.birthdayOfferEndsAt||'';
      }
      apply(j.product);
    }
  }).catch(function(){});
}
})();</script>`
}
