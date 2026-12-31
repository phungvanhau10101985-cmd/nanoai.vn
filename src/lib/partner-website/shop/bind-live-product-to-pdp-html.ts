/**
 * PDP visual HTML is one shared shell per device. Live inventory (images, name,
 * price, sku, description, sizes, colors) is rebound onto locked fields so every
 * product keeps its own content while buttons/layout stay in sync.
 */

import { colorsHaveTieredPrices, listingPricePrefix } from '@/lib/messaging/listing-import/per-sku-listing-price'
import type { WebLocale } from '@/lib/i18n/config'
import {
  formatPartnerShopMoneyVnd,
  isPartnerFlashSaleActive,
  resolvePartnerEffectiveUnitPrice,
} from '@/lib/partner-website/shop/partner-shop-flash-sale'
import {
  formatPartnerSaleCountdownCompact,
  partnerSiteSaleCopy,
  partnerSiteSaleCountdownPrefix,
  partnerSiteSaleExpectedPriceText,
  partnerSiteSaleProgramName,
  partnerSiteSaleSaveText,
  resolvePartnerBirthdayOfferFace,
  resolvePartnerProductSaleFace,
  type PartnerSiteSalePricing,
} from '@/lib/partner-website/promotions/partner-site-sale-display'
import {
  rewritePdpHtmlImagesForPage,
  shopCardDisplaySrc,
  shopPdpDisplaySrc,
  shopPdpImageKey,
  shopPdpPageSrc,
} from '@/lib/partner-website/shop/inventory-shop-detail'
import type { VisualDeviceVariant } from '@/lib/partner-website/visual-editor/visual-editor-pages'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import {
  buildPartnerPdpMerchantFacts,
  renderPartnerPdpMerchantFactsHtml,
} from '@/lib/partner-website/shop/partner-site-pdp-merchant-facts'
import { partnerSiteProductMetaDescription } from '@/lib/partner-website/shop/partner-site-product-jsonld'
import {
  buildOutfitProductsSectionHtml,
  isOutfitCatalogOpenTag,
  outfitCardHtml,
  type OutfitProductCard,
} from '@/lib/partner-website/shop/outfit-products'
import {
  buildRelatedProductsSectionHtml,
  isRelatedCatalogOpenTag,
  relatedCardHtml,
  relatedListingHref,
} from '@/lib/partner-website/shop/related-products'
import { listingCardFavHtml } from '@/lib/partner-website/shop/listing-card-html'
import { ensurePartnerSitePdpBottomNavInHtml } from '@/lib/partner-website/shop/build-partner-site-header-html'
import { partnerSiteHomePath } from '@/lib/partner-website/shop/partner-site-shop-paths'
import { PW_EL, PW_REGION } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import {
  partnerHasProductSizes,
  resolvePartnerSizeGuideKind,
  sanitizePartnerSizeGuideImageUrl,
} from '@/lib/partner-website/shop/partner-site-size-guide'
import { ensurePartnerPdpSizeGuideModalInHtml } from '@/lib/partner-website/shop/partner-site-size-guide-html'
import {
  pdpAttrGridHtml,
  pdpDescriptionBodyHtml,
  pdpProductInfoHtml,
  displayablePdpText,
} from '@/lib/partner-website/shop/pdp-product-info-html'
import {
  canonicalizePdpReviewQaGridInHtml,
  pdpReviewQaEmptySampleInner,
  replacePdpReviewQaSampleInners,
  stampPdpReviewQaCounts,
} from '@/lib/partner-website/shop/partner-site-pdp-review-qa'
import {
  applyMachineryIndustryPdpTransform,
  type PartnerPriceTier,
  type PartnerPricingMode,
  type PartnerShippingProfile,
  type PartnerTechnicalAttachment,
  type PartnerVatMode,
} from '@/lib/partner-website/shop/partner-shop-tier-pricing'

export type LivePdpBindColor = {
  name: string
  img?: string | null
  price?: number | null
  price_cny?: number | null
  sku?: string | null
  sku_code?: string | null
}

export type LivePdpBindReview = {
  name: string
  rating?: number
  body: string
  title?: string | null
  imageUrls?: string[] | null
  merchantReply?: string | null
  merchantReplyBy?: string | null
  usefulCount?: number | null
}

export type LivePdpBindQuestion = {
  asker: string
  body: string
  answer?: string | null
  answerBy?: string | null
  answerType?: 'admin' | 'buyer' | null
}

export type LivePdpBindRelated = {
  id: string
  name: string
  imageUrl: string
  priceHint?: string | null
  /** Đường dẫn PDP của SP tương tự — build bằng `partnerSiteProductPath`. */
  detailPath?: string | null
}

export type LivePdpBindCrumb = {
  name: string
  href?: string | null
}

export type LivePdpBindProduct = {
  id: string
  name: string
  sku?: string | null
  description?: string | null
  detailDescription?: string | null
  consultNote?: string | null
  priceHint?: string | null
  priceAmount?: number | null
  salePriceAmount?: number | null
  saleStartsAt?: string | null
  saleEndsAt?: string | null
  isClearance?: boolean
  siteSalePhase?: 'off' | 'teaser' | 'active' | null
  siteSalePercent?: number | null
  siteSaleExpectedPrice?: number | null
  siteSale?: PartnerSiteSalePricing | null
  birthdayOfferPercent?: number | null
  birthdayOfferEndsAt?: string | null
  birthdayOffer?: { percent?: number | null; countdownTo?: string | null } | null
  imageUrl?: string | null
  galleryImages?: string[] | null
  detailImages?: string[] | null
  materialImageUrl?: string | null
  realUseImageUrls?: string[] | null
  productVideoUrl?: string | null
  sizeGuideImageUrl?: string | null
  depositPolicy?: boolean | null
  stockQty?: number | null
  /** Raw feed rule. Wins over stockQty so null stock stays in stock. */
  inStock?: boolean | null
  /** null/undefined = fee unknown, omit the fee phrase. 0 = free. */
  shippingFeeAmount?: number | null
  sizes?: string[] | null
  colors?: LivePdpBindColor[] | null
  brandName?: string | null
  origin?: string | null
  material?: string | null
  style?: string | null
  occasion?: string | null
  weight?: string | null
  features?: string[] | null
  chineseName?: string | null
  colorSummary?: string | null
  likesCount?: number | null
  purchasesCount?: number | null
  reviewsCount?: number | null
  questionsCount?: number | null
  ratingScore?: number | null
  productInfo?: Record<string, unknown> | null
  categoryL1?: string | null
  categoryL2?: string | null
  categoryL3?: string | null
  /** Catalogue id (cột `id` feed) — ViewContent `content_ids`, giống 188 `product_id`. */
  remarketingId?: string | null
  reviews?: LivePdpBindReview[] | null
  questions?: LivePdpBindQuestion[] | null
  relatedProducts?: LivePdpBindRelated[] | null
  outfitTitle?: string | null
  outfitSlots?: Array<{
    id: string
    label: string
    listingHref?: string | null
    items: OutfitProductCard[]
  }> | null
  breadcrumb?: LivePdpBindCrumb[] | null
  categoryId?: string | null
  categoryPath?: string | null
  industryKey?: string | null
  pricingMode?: PartnerPricingMode | null
  unitLabel?: string | null
  minOrderQty?: number | null
  orderStepQty?: number | null
  priceTiers?: PartnerPriceTier[] | null
  vatMode?: PartnerVatMode | null
  warrantyMonths?: number | null
  warrantyTerms?: string | null
  shippingProfile?: PartnerShippingProfile | null
  powerSpec?: string | null
  attachments?: PartnerTechnicalAttachment[] | null
  compatibleSkus?: string[] | null
}

function escAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

function rewriteFavoriteButtonLikeCount(buttonHtml: string, likes: number, locale: WebLocale): string {
  const nText = escText(String(likes))
  const closeAt = buttonHtml.lastIndexOf('</button>')
  if (closeAt < 0) return buttonHtml
  const gt = buttonHtml.indexOf('>')
  if (gt < 0) return buttonHtml
  let open = buttonHtml.slice(0, gt + 1)
  const inner = buttonHtml.slice(gt + 1, closeAt)
  if (/\bdata-pw-like-base=/.test(open)) {
    open = open.replace(/\bdata-pw-like-base=["'][^"']*["']/, `data-pw-like-base="${likes}"`)
  } else {
    open = open.replace(/>$/, ` data-pw-like-base="${likes}">`)
  }
  if (/\bdata-pw-like-count\b/i.test(inner)) {
    return `${open}${inner.replace(/(<[^>]*\bdata-pw-like-count\b[^>]*>)[\s\S]*?(<\/)/i, `$1${nText}$2`)}</button>`
  }
  if (/<svg[\s>]/i.test(inner)) {
    const svg = inner.match(/<svg[\s\S]*?<\/svg>/i)?.[0] || ''
    const label = escText(getPartnerSiteShopCopy(locale).pdpStickyLikeLabel)
    return `${open}${svg}<span class="pw-pdp-like-copy"><span>${label}</span><span class="pw-pdp-like-count" data-pw-like-count>${nText}</span></span></button>`
  }
  return `${open}♡ ${nText}</button>`
}

/** Listing overlay (`.pw-rec-fav`) — not the PDP dock / buy-box like control. */
function isPdpChromeFavoriteButton(buttonHtml: string): boolean {
  if (/\bpw-rec-fav\b/i.test(buttonHtml) || /\bdata-pw-card-favorite\b/i.test(buttonHtml)) return false
  return (
    /\bdata-pw-pdp-favorite\b/i.test(buttonHtml) ||
    /\bdata-pw-chrome-btn\s*=\s*["']favorite-product["']/i.test(buttonHtml)
  )
}

function restoreListingFavoriteButton(buttonHtml: string, locale: WebLocale): string {
  const id = buttonHtml.match(/\bdata-inventory-id=["']([^"']*)["']/i)?.[1] || ''
  return listingCardFavHtml(id, getPartnerSiteShopCopy(locale).favoriteAdd)
}

/** Cập nhật số lượt thích trên nút PDP — không biến tim lưới thành chữ Thích thanh đáy. */
export function applyPdpFavoriteLikeCounts(html: string, likes: number, locale: WebLocale = 'vi'): string {
  const n = Math.max(0, Math.round(Number(likes) || 0))
  return html.replace(
    /(<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)|(<button\b[^>]*\b(?:data-pw-pdp-favorite\s*=|data-pw-chrome-btn\s*=\s*["']favorite-product["']|\bdata-pw-favorite\b)[^>]*>[\s\S]*?<\/button>)/gi,
    (full, skipped: string, button: string) => {
      if (skipped) return full
      const target = button || full
      return isPdpChromeFavoriteButton(target)
        ? rewriteFavoriteButtonLikeCount(target, n, locale)
        : restoreListingFavoriteButton(target, locale)
    }
  )
}

function escText(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
}

function maskHtmlForTagScan(html: string): string {
  return html.replace(
    /<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi,
    (block) => ' '.repeat(block.length)
  )
}

function closingTagIndex(masked: string, from: number, tag: string): number {
  const re = new RegExp(`<${tag}\\b[^>]*>|</${tag}\\s*>`, 'gi')
  re.lastIndex = from
  let depth = 1
  let match: RegExpExecArray | null
  while ((match = re.exec(masked))) {
    if (match[0][1] === '/') {
      depth -= 1
      if (depth === 0) return match.index
      continue
    }
    if (!/\/>$/.test(match[0])) depth += 1
  }
  return -1
}

function replaceRegionBlocks(html: string, region: string, rewrite: (inner: string, open: string) => string): string {
  const masked = maskHtmlForTagScan(html)
  const openRe = new RegExp(
    `<([a-z0-9]+)\\b(?=[^>]*\\bdata-pw-region=["']${region.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'])[^>]*>`,
    'gi'
  )
  const chunks: Array<{ start: number; end: number; next: string }> = []
  let match: RegExpExecArray | null
  while ((match = openRe.exec(masked))) {
    const tag = (match[1] || 'div').toLowerCase()
    const start = match.index
    const openEnd = start + match[0].length
    const close = closingTagIndex(masked, openEnd, tag)
    if (close < 0) continue
    const closeTok = html.slice(close).match(new RegExp(`^</${tag}\\s*>`, 'i'))
    const end = close + (closeTok?.[0].length ?? `</${tag}>`.length)
    openRe.lastIndex = end
    const open = html.slice(start, openEnd)
    const inner = html.slice(openEnd, close)
    chunks.push({ start, end, next: `${rewrite(inner, open)}${html.slice(close, end)}` })
  }
  if (!chunks.length) return html
  let out = ''
  let cursor = 0
  for (const chunk of chunks) {
    out += html.slice(cursor, chunk.start)
    out += chunk.next
    cursor = chunk.end
  }
  return out + html.slice(cursor)
}

const PW_BIND_MASK_OPEN = '\u0000pw-bind-mask-'
const PW_BIND_MASK_CLOSE = '\u0000'

/**
 * Inline `<script>` / `<style>` bodies contain `<` comparisons and attribute
 * strings such as `data-pw-region="gallery"`. Tag regexes below use `[^>]*`,
 * so they can match from a `<` inside JS up to the next `>` and inject an
 * attribute into the middle of the code. Mask those bodies while binding.
 */
function maskInlineCodeBlocks(html: string): { masked: string; blocks: string[] } {
  const blocks: string[] = []
  const masked = html.replace(
    /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    (full) => {
      const index = blocks.push(full) - 1
      return `${PW_BIND_MASK_OPEN}${index}${PW_BIND_MASK_CLOSE}`
    }
  )
  return { masked, blocks }
}

function unmaskInlineCodeBlocks(html: string, blocks: string[]): string {
  if (!blocks.length) return html
  return html.replace(
    new RegExp(`${PW_BIND_MASK_OPEN}(\\d+)${PW_BIND_MASK_CLOSE}`, 'g'),
    (full, raw: string) => blocks[Number(raw)] ?? full
  )
}

function setAttr(attrs: string, name: string, value: string): string {
  const re = new RegExp(`\\s${name}\\s*=\\s*(["'])[\\s\\S]*?\\1`, 'i')
  if (re.test(attrs)) return attrs.replace(re, ` ${name}="${escAttr(value)}"`)
  return `${attrs} ${name}="${escAttr(value)}"`
}

function stampInventoryIdOnTag(open: string, id: string, remarketingId?: string, sku?: string): string {
  let res = open
  if (/\bdata-inventory-id\s*=/.test(res)) {
    res = res.replace(/\bdata-inventory-id\s*=\s*(["'])[^"']*\1/i, `data-inventory-id="${escAttr(id)}"`)
  } else {
    res = res.replace(/>$/, ` data-inventory-id="${escAttr(id)}">`)
  }
  const rid = String(remarketingId || '').trim()
  if (rid) {
    if (/\bdata-remarketing-id\s*=/.test(res)) {
      res = res.replace(/\bdata-remarketing-id\s*=\s*(["'])[^"']*\1/i, `data-remarketing-id="${escAttr(rid)}"`)
    } else {
      res = res.replace(/>$/, ` data-remarketing-id="${escAttr(rid)}">`)
    }
  }
  const s = String(sku || '').trim()
  if (s) {
    if (/\bdata-sku\s*=/.test(res)) {
      res = res.replace(/\bdata-sku\s*=\s*(["'])[^"']*\1/i, `data-sku="${escAttr(s)}"`)
    } else {
      res = res.replace(/>$/, ` data-sku="${escAttr(s)}">`)
    }
  }
  return res
}

function stampPdpServerBoundOnTag(open: string): string {
  if (/\bdata-pw-pdp-server-bound=/.test(open)) return open
  return open.replace(/>$/, ' data-pw-pdp-server-bound="1">')
}

function stripPdpTrackPayload(html: string): string {
  return html.replace(/<script\b[^>]*\bdata-pw-pdp-track=["']1["'][^>]*>[\s\S]*?<\/script>/gi, '')
}

/** JSON trong body (sống sót khi live chỉ nhúng inner HTML). Bootstrap đọc để bắn ViewContent khi không fetch lại. */
function stampPdpTrackPayload(html: string, product: LivePdpBindProduct): string {
  const category = String(product.categoryL3 || product.categoryL2 || product.categoryL1 || '').trim()
  const payload = {
    id: product.id,
    name: product.name,
    sku: String(product.sku || '').trim(),
    remarketingId: String(product.remarketingId || '').trim(),
    priceAmount: product.priceAmount ?? null,
    salePriceAmount: product.salePriceAmount ?? null,
    siteSalePhase: product.siteSalePhase || '',
    priceHint: String(product.priceHint || '').trim(),
    category,
  }
  const json = JSON.stringify(payload).replace(/</g, '\\u003c')
  const tag = `<script type="application/json" data-pw-pdp-track="1">${json}</script>`
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${tag}\n</body>`)
  return `${html}\n${tag}`
}

function replaceElInner(
  html: string,
  el: string,
  nextInner: string | ((inner: string, attrs: string) => string)
): string {
  const re = new RegExp(
    `<([a-z0-9]+)\\b([^>]*\\bdata-pw-el=["']${el.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*)>([\\s\\S]*?)<\\/\\1>`,
    'gi'
  )
  return html.replace(re, (_full, tag: string, attrs: string, inner: string) => {
    const innerNext = typeof nextInner === 'function' ? nextInner(inner, attrs) : nextInner
    return `<${tag}${attrs}>${innerNext}</${tag}>`
  })
}

function productImagePairs(product: LivePdpBindProduct): Array<{ page: string; full: string }> {
  const seen = new Set<string>()
  const out: Array<{ page: string; full: string }> = []
  for (const raw of [product.imageUrl, ...(product.galleryImages ?? [])]) {
    const full = shopPdpDisplaySrc(raw)
    const page = shopPdpPageSrc(raw)
    const key = shopPdpImageKey(full || raw)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (!page) continue
    out.push({ page, full: full || page })
  }
  return out
}

function productImages(product: LivePdpBindProduct): string[] {
  return productImagePairs(product).map((item) => item.page)
}

function productFullImages(product: LivePdpBindProduct): string[] {
  return productImagePairs(product).map((item) => item.full)
}

function pdpHtmlDeviceOf(html: string, fallback?: VisualDeviceVariant | null): VisualDeviceVariant | null {
  const stamped = html.match(
    /\bdata-pw-(?:edit-device|visual-device|scene-lock)=["'](desktop|laptop|tablet|mobile)["']/i
  )?.[1]
  return (stamped as VisualDeviceVariant | undefined) || fallback || null
}

function stampPdpPageImg(
  attrs: string,
  page: string,
  full: string,
  alt: string,
  opts?: { lazy?: boolean }
): string {
  let next = setAttr(attrs, 'src', page)
  next = setAttr(next, 'alt', alt)
  if (full) next = setAttr(next, 'data-pw-full-src', full)
  if (opts?.lazy && !/\bloading=/.test(next)) next += ' loading="lazy"'
  if (!opts?.lazy && !/\bfetchpriority=/.test(next)) next += ' fetchpriority="high"'
  if (!/\bdecoding=/.test(next)) next += ' decoding="async"'
  return next
}

function looksLikeVideoUrl(url: string): boolean {
  return /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(url) || /(?:youtube\.com|youtu\.be|vimeo\.com)\//i.test(url)
}

function toYoutubeEmbedSrc(raw: string): string | null {
  const t = String(raw || '').trim()
  if (!t) return null
  if (/youtu\.be\//i.test(t)) {
    const id = t.split(/youtu\.be\//i)[1]?.split(/[?#]/)[0]?.trim()
    return id ? `https://www.youtube.com/embed/${id}` : null
  }
  if (!/youtube\.com/i.test(t)) return null
  try {
    const id = new URL(t).searchParams.get('v')?.trim()
    return id ? `https://www.youtube.com/embed/${id}` : null
  } catch {
    return null
  }
}

function rewriteClassBlocks(html: string, className: string, rewrite: (inner: string, open: string) => string): string {
  const masked = maskHtmlForTagScan(html)
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const openRe = new RegExp(`<([a-z0-9]+)\\b(?=[^>]*\\bclass=["'][^"']*\\b${escaped}\\b)[^>]*>`, 'gi')
  const chunks: Array<{ start: number; end: number; next: string }> = []
  let match: RegExpExecArray | null
  while ((match = openRe.exec(masked))) {
    const tag = (match[1] || 'div').toLowerCase()
    const start = match.index
    const openEnd = start + match[0].length
    const close = closingTagIndex(masked, openEnd, tag)
    if (close < 0) continue
    const closeTok = html.slice(close).match(new RegExp(`^</${tag}\\s*>`, 'i'))
    const end = close + (closeTok?.[0].length ?? `</${tag}>`.length)
    openRe.lastIndex = end
    const open = html.slice(start, openEnd)
    const inner = html.slice(openEnd, close)
    chunks.push({ start, end, next: `${rewrite(inner, open)}${html.slice(close, end)}` })
  }
  if (!chunks.length) return html
  let out = ''
  let cursor = 0
  for (const chunk of chunks) {
    out += html.slice(cursor, chunk.start)
    out += chunk.next
    cursor = chunk.end
  }
  return out + html.slice(cursor)
}

function deferImgsInHtml(inner: string): string {
  return inner.replace(/<img\b([^>]*)\/?>/gi, (_full, attrs: string) => {
    const srcMatch = attrs.match(/(?:^|\s)src=(["'])([^"']*)\1/i)
    const src = srcMatch?.[2] || ''
    if (!src || src.startsWith('data:') || /\bdata-pw-deferred-src=/.test(attrs)) return `<img${attrs}>`
    const next = `${attrs
      .replace(/(?:^|\s)src=(["'])[^"']*\1/i, ' ')
      .replace(/\s*\/\s*$/, '')
      .trim()} data-pw-deferred-src="${escAttr(src)}"`
    return `<img ${next}>`
  })
}

/** Live/save must never keep parked gallery URLs — Sửa nhanh defers, live binds the same file. */
export function restoreDeferredPdpGalleryMediaInHtml(html: string): string {
  if (!html || !html.includes('data-pw-deferred-src')) return html
  return html.replace(/<img\b([^>]*)\/?>/gi, (_full, attrs: string) => {
    const deferred = attrs.match(/\bdata-pw-deferred-src=(["'])([^"']*)\1/i)
    if (!deferred?.[2]) return `<img${attrs}>`
    let next = setAttr(attrs, 'src', deferred[2])
    next = next.replace(/\s*data-pw-deferred-src=(["'])[^"']*\1/i, '')
    return `<img${next}>`
  })
}

/** Hidden device gallery still downloads `src` in Chrome — park those URLs until save/serve restore. */
function classBlockHasImgSrc(html: string, className: string): boolean {
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(
    `<[a-z0-9]+\\b[^>]*\\bclass=["'][^"']*\\b${escaped}\\b[^>]*>[\\s\\S]*?<img\\b[^>]*\\bsrc=`,
    'i'
  ).test(html)
}

export function deferOffDevicePdpGalleryMedia(
  html: string,
  variant: 'desktop' | 'laptop' | 'tablet' | 'mobile'
): string {
  if (!html.trim()) return html
  const hasHero = classBlockHasImgSrc(html, 'pw-pdp-hero')
  const hasDesktop = classBlockHasImgSrc(html, 'pw-pdp-gallery-desktop')
  if (!hasHero || !hasDesktop) return html
  let out = html
  if (variant !== 'mobile') {
    out = rewriteClassBlocks(out, 'pw-pdp-hero', (inner, open) => `${open}${deferImgsInHtml(inner)}`)
  } else {
    out = rewriteClassBlocks(out, 'pw-pdp-gallery-desktop', (inner, open) => `${open}${deferImgsInHtml(inner)}`)
  }
  return out
}

function productPriceText(product: LivePdpBindProduct, locale: WebLocale = 'vi'): {
  price: string
  compare: string
  expected: boolean
} {
  const face = resolvePartnerProductSaleFace(product, locale)
  const fromPrefix = listingPricePrefix(
    locale,
    colorsHaveTieredPrices(product.colors),
    product.isClearance === true
  )
  const withFrom = (text: string) => (fromPrefix && text ? `${fromPrefix}${text}` : text)
  if (face.kind === 'teaser') {
    return {
      price: withFrom(formatPartnerShopMoneyVnd(face.displayPrice)),
      compare:
        face.expectedPrice != null
          ? partnerSiteSaleExpectedPriceText(
              partnerSiteSaleProgramName(face, locale),
              face.expectedPrice,
              locale
            )
          : '',
      expected: true,
    }
  }
  if (face.kind === 'active') {
    return {
      price: withFrom(formatPartnerShopMoneyVnd(face.displayPrice)),
      compare: face.comparePrice != null ? formatPartnerShopMoneyVnd(face.comparePrice) : '',
      expected: false,
    }
  }
  const effective = resolvePartnerEffectiveUnitPrice({
    priceAmount: product.priceAmount ?? null,
    salePriceAmount: product.salePriceAmount ?? null,
    saleStartsAt: product.saleStartsAt ?? null,
    saleEndsAt: product.saleEndsAt ?? null,
  })
  const price = withFrom(
    effective != null ? formatPartnerShopMoneyVnd(effective) : String(product.priceHint || '').trim()
  )
  const compare =
    effective != null &&
    product.priceAmount != null &&
    Number.isFinite(product.priceAmount) &&
    effective < product.priceAmount
      ? formatPartnerShopMoneyVnd(product.priceAmount)
      : ''
  return { price, compare, expected: false }
}

function thumbButtonHtml(url: string, name: string, full?: string): string {
  const fullAttr = full ? ` data-pw-full-src="${escAttr(full)}"` : ''
  return `<button type="button" class="pw-shop-product-thumb" data-pw-el="${PW_EL.thumb}" aria-label="${escAttr(name)}"><img src="${escAttr(url)}"${fullAttr} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></button>`
}

function stripHidden(attrs: string): string {
  let next = attrs.replace(/\s\bhidden\b(?:=(["'])[^"']*\1)?/gi, '')
  next = next.replace(/\sstyle=(["'])[^"']*display\s*:\s*none;?[^"']*\1/gi, '')
  return next
}

function dropClassBlocks(html: string, className: string): string {
  const masked = maskHtmlForTagScan(html)
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const openRe = new RegExp(`<([a-z0-9]+)\\b(?=[^>]*\\bclass=["'][^"']*\\b${escaped}\\b)[^>]*>`, 'gi')
  const chunks: Array<{ start: number; end: number }> = []
  let match: RegExpExecArray | null
  while ((match = openRe.exec(masked))) {
    const tag = (match[1] || 'div').toLowerCase()
    const start = match.index
    const openEnd = start + match[0].length
    const close = closingTagIndex(masked, openEnd, tag)
    if (close < 0) continue
    const closeTok = html.slice(close).match(new RegExp(`^</${tag}\\s*>`, 'i'))
    const end = close + (closeTok?.[0].length ?? `</${tag}>`.length)
    openRe.lastIndex = end
    chunks.push({ start, end })
  }
  if (!chunks.length) return html
  let out = ''
  let cursor = 0
  for (const chunk of chunks) {
    out += html.slice(cursor, chunk.start)
    cursor = chunk.end
  }
  return out + html.slice(cursor)
}

function stripGalleryVariantLeftovers(inner: string): string {
  let out = dropAttrBlocks(inner, 'data-pw-el', PW_EL.variant)
  out = dropAttrBlocks(out, 'data-pw-pdp-option', 'color')
  return dropAttrBlocks(out, 'data-pw-pdp-option', 'size')
}

/** Generic shop copy / leftover demo line-total — not live inventory. */
function stripPdpBuyBoxBoilerplate(html: string): string {
  let out = html.replace(
    /<p\b[^>]*>[\s\S]*?<\/p>\s*<ul\b[^>]*\bpw-pdp-notes\b[^>]*>[\s\S]*?<\/ul>/gi,
    ''
  )
  out = dropClassBlocks(out, 'pw-pdp-notes')
  out = dropClassBlocks(out, 'pw-pdp-total')
  out = dropClassBlocks(out, 'pw-pdp-policy')
  return out
}

function findBuyBoxBounds(html: string): { openEnd: number; close: number } | null {
  const masked = maskHtmlForTagScan(html)
  const preferred = /<([a-z0-9]+)\b(?=[^>]*\bpw-shop-pdp-info\b)[^>]*>/i.exec(masked)
  const fallback = preferred
    ? null
    : /<([a-z0-9]+)\b(?=[^>]*\bdata-pw-region=["']pdp-info["'])(?![^>]*\bpw-shop-product-detail\b)[^>]*>/i.exec(
        masked
      )
  const match = preferred || fallback
  if (!match) return null
  const tag = (match[1] || 'div').toLowerCase()
  const openEnd = match.index + match[0].length
  const close = closingTagIndex(masked, openEnd, tag)
  if (close < 0) return null
  return { openEnd, close }
}

function collectOptionBlocks(
  html: string
): Array<{ start: number; end: number; kind: 'color' | 'size'; html: string }> {
  const masked = maskHtmlForTagScan(html)
  const openRe = /<([a-z0-9]+)\b(?=[^>]*\bdata-pw-pdp-option=["'](color|size)["'])[^>]*>/gi
  const blocks: Array<{ start: number; end: number; kind: 'color' | 'size'; html: string }> = []
  let match: RegExpExecArray | null
  while ((match = openRe.exec(masked))) {
    const tag = (match[1] || 'div').toLowerCase()
    const kind = (match[2] === 'color' ? 'color' : 'size') as 'color' | 'size'
    const start = match.index
    const openEnd = start + match[0].length
    const close = closingTagIndex(masked, openEnd, tag)
    if (close < 0) continue
    const closeTok = html.slice(close).match(new RegExp(`^</${tag}\\s*>`, 'i'))
    const end = close + (closeTok?.[0].length ?? `</${tag}>`.length)
    openRe.lastIndex = end
    blocks.push({ start, end, kind, html: html.slice(start, end) })
  }
  return blocks
}

function insertHtmlBeforeBuyControls(inner: string, chunk: string): string {
  if (/\bdata-pw-el=["']qty["']/.test(inner)) {
    return inner.replace(/(<([a-z0-9]+)\b[^>]*\bdata-pw-el=["']qty["'][^>]*>)/i, `${chunk}$1`)
  }
  if (/\bpw-pdp-actions\b/.test(inner)) {
    return inner.replace(/(<[^>]*\bpw-pdp-actions\b[^>]*>)/i, `${chunk}$1`)
  }
  return `${inner}${chunk}`
}

/** Color/size that leaked under the gallery (grid sibling or inside thumbs) → buy box. */
function rehomeEscapedPdpOptionsIntoBuyBox(html: string): string {
  const buy = findBuyBoxBounds(html)
  if (!buy) return html
  const blocks = collectOptionBlocks(html)
  if (!blocks.length) return html
  const escaped = blocks.filter((b) => b.start < buy.openEnd || b.start >= buy.close)
  if (!escaped.length) return html
  const buyInner = html.slice(buy.openEnd, buy.close)
  const keep: string[] = []
  const seen = new Set<'color' | 'size'>()
  if (/data-pw-pdp-option=["']color["']/.test(buyInner)) seen.add('color')
  if (/data-pw-pdp-option=["']size["']/.test(buyInner)) seen.add('size')
  for (const block of escaped) {
    if (seen.has(block.kind)) continue
    seen.add(block.kind)
    keep.push(block.html)
  }
  let out = html
  for (const block of [...escaped].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, block.start) + out.slice(block.end)
  }
  if (!keep.length) return out
  const nextBuy = findBuyBoxBounds(out)
  if (!nextBuy) return out
  const nextInner = insertHtmlBeforeBuyControls(out.slice(nextBuy.openEnd, nextBuy.close), keep.join(''))
  return out.slice(0, nextBuy.openEnd) + nextInner + out.slice(nextBuy.close)
}

function rewriteGalleryInner(inner: string, product: LivePdpBindProduct): string {
  const pairs = productImagePairs(product)
  const images = pairs.map((item) => item.page)
  const main = pairs[0]
  const name = product.name || 'Product'
  let out = stripGalleryVariantLeftovers(inner).replace(/<img\b([^>]*)>/gi, (full, attrs: string) => {
    if (/\bdata-pw-el=["']thumb["']/.test(attrs)) return full
    const isMain =
      /\bdata-pw-el=["']main-image["']/.test(attrs) ||
      /\bclass=["'][^"']*\b(?:pw-pdp-hero-img|pw-shop-product-img)\b/.test(attrs)
    if (!isMain || !main) return full
    return `<img${stampPdpPageImg(attrs, main.page, main.full, name)}>`
  })
  if (images.length) {
    out = out.replace(
      /(<span\b[^>]*\bpw-pdp-hero-count\b[^>]*>)([\s\S]*?)(<\/span>)/i,
      `$11/${images.length}$3`
    )
  }
  let thumbIndex = 0
  out = out.replace(
    /<([a-z0-9]+)\b((?=[^>]*(?:\bdata-pw-el=["']thumb["']|\bclass=["'][^"']*\bpw-shop-product-thumb\b))[^>]*)>([\s\S]*?)<\/\1>/gi,
    (full, tag: string, attrs: string, thumbInner: string) => {
      if (/\bdata-pw-pdp-video-thumb\b/.test(attrs)) return full
      const pair = pairs[thumbIndex]
      thumbIndex += 1
      const stampedAttrs = setAttr(attrs, 'data-pw-el', PW_EL.thumb)
      if (!pair) {
        let nextAttrs = setAttr(stampedAttrs, 'hidden', '')
        if (!/\bstyle=/.test(nextAttrs)) nextAttrs += ' style="display:none"'
        const nextInner = thumbInner.replace(/<img\b([^>]*)>/i, (_img, imgAttrs: string) => {
          return `<img${setAttr(setAttr(imgAttrs, 'src', ''), 'alt', '')}>`
        })
        return `<${tag}${nextAttrs}>${nextInner}</${tag}>`
      }
      const nextInner = thumbInner.replace(/<img\b([^>]*)>/i, (_img, imgAttrs: string) => {
        return `<img${stampPdpPageImg(imgAttrs, pair.page, pair.full, name, { lazy: true })}>`
      })
      return `<${tag}${stripHidden(stampedAttrs)}>${nextInner}</${tag}>`
    }
  )
  if (thumbIndex < pairs.length) {
    const extra = pairs.slice(thumbIndex).map((pair) => thumbButtonHtml(pair.page, name, pair.full)).join('')
    const thumbsRe =
      /<(nav|div)\b([^>]*\b(?:pw-pdp-hero-thumbs|pw-shop-product-thumbs)\b[^>]*)>([\s\S]*?)<\/\1>/i
    if (thumbsRe.test(out)) {
      out = out.replace(thumbsRe, (_full, tag: string, attrs: string, thumbsInner: string) => {
        return `<${tag}${attrs}>${thumbsInner}${extra}</${tag}>`
      })
    } else {
      out += `<div class="pw-shop-product-thumbs">${extra}</div>`
    }
  }
  return insertGalleryVideo(ensureGalleryHasVisibleMainImage(out, product), product)
}

function ensureGalleryHasVisibleMainImage(inner: string, product: LivePdpBindProduct): string {
  const main = productImagePairs(product)[0]
  if (!main) return inner
  const hasVisibleMain =
    /<img\b[^>]*(?:\bdata-pw-el=["']main-image["']|\b(?:pw-pdp-hero-img|pw-shop-product-img)\b)[^>]*\bsrc=(["'])[^"']+\1/i.test(
      inner
    ) ||
    /<img\b[^>]*\bsrc=(["'])[^"']+\1[^>]*(?:\bdata-pw-el=["']main-image["']|\b(?:pw-pdp-hero-img|pw-shop-product-img)\b)/i.test(
      inner
    )
  if (hasVisibleMain) return inner
  const name = product.name || 'Product'
  const isHero = /\bpw-pdp-hero-count\b|\bpw-pdp-hero-dots\b|\bpw-pdp-hero-thumbs\b/.test(inner)
  const cls = isHero ? 'pw-pdp-hero-img' : 'pw-shop-product-img'
  const fullAttr = main.full ? ` data-pw-full-src="${escAttr(main.full)}"` : ''
  return `<img class="${cls}" data-pw-el="${PW_EL.mainImage}" src="${escAttr(main.page)}"${fullAttr} alt="${escAttr(name)}" fetchpriority="high" decoding="async" />${inner}`
}

/** Vỏ Sửa nhanh giữ video mẫu. Live phải bỏ hết rồi chỉ gắn video của đúng sản phẩm. */
function stripBakedGalleryVideo(inner: string): string {
  let out = dropAttrBlocks(inner, 'data-pw-hero-kind', 'video')
  out = dropTaggedAttrBlocks(out, 'data-pw-pdp-hero-video')
  return dropTaggedAttrBlocks(out, 'data-pw-pdp-video-thumb')
}

function insertGalleryVideo(inner: string, product: LivePdpBindProduct): string {
  const videoUrl = String(product.productVideoUrl || '').trim()
  let out = stripBakedGalleryVideo(inner)
  if (!videoUrl || !looksLikeVideoUrl(videoUrl)) return out
  const name = product.name || 'Product'
  const yt = toYoutubeEmbedSrc(videoUrl)
  const videoInner = yt
    ? `<iframe class="pw-pdp-hero-video-el" src="${escAttr(yt)}" title="${escAttr(name)}" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen></iframe>`
    : `<video class="pw-pdp-hero-video-el" src="${escAttr(videoUrl)}" controls playsinline preload="none"></video>`
  if (!/data-pw-pdp-hero-video/.test(out)) {
    out = out.replace(
      /(<img\b[^>]*(?:\bdata-pw-el=["']main-image["']|\b(?:pw-pdp-hero-img|pw-shop-product-img)\b)[^>]*>)/i,
      `$1<div class="pw-pdp-hero-video" data-pw-pdp-hero-video hidden>${videoInner}</div>`
    )
  }
  if (!/data-pw-pdp-video-thumb/.test(out)) {
    const videoThumb = `<button type="button" class="pw-shop-product-thumb pw-pdp-video-thumb" data-pw-pdp-video-thumb="1" aria-label="Video"><span class="pw-pdp-video-thumb-play">▶</span></button>`
    if (/data-pw-el=["']thumb["']/.test(out)) {
      out = out.replace(
        /(<([a-z0-9]+)\b[^>]*\bdata-pw-el=["']thumb["'][^>]*>[\s\S]*?<\/\2>)/i,
        `$1${videoThumb}`
      )
    } else {
      const thumbsRe =
        /<(nav|div)\b([^>]*\b(?:pw-pdp-hero-thumbs|pw-shop-product-thumbs)\b[^>]*)>([\s\S]*?)<\/\1>/i
      if (thumbsRe.test(out)) {
        out = out.replace(thumbsRe, (_full, tag: string, attrs: string, thumbsInner: string) => {
          return `<${tag}${attrs}>${thumbsInner}${videoThumb}</${tag}>`
        })
      }
    }
  }
  const mediaCount = productImages(product).length + 1
  out = out.replace(
    /(<span\b[^>]*\bpw-pdp-hero-count\b[^>]*>)([\s\S]*?)(<\/span>)/i,
    `$11/${mediaCount}$3`
  )
  return out
}

function productSizes(product: LivePdpBindProduct): string[] {
  return (product.sizes ?? []).map((s) => String(s || '').trim()).filter(Boolean)
}

function productColors(product: LivePdpBindProduct): LivePdpBindColor[] {
  return (product.colors ?? []).filter((c) => String(c?.name || '').trim())
}

function productCrumbs(product: LivePdpBindProduct, siteSlug?: string | null): LivePdpBindCrumb[] {
  const existing = (product.breadcrumb ?? []).filter((c) => String(c.name || '').trim())
  if (existing.length) return existing
  const listing = relatedListingHref({ siteSlug, categoryPath: product.categoryPath })
  return [product.categoryL1, product.categoryL2, product.categoryL3]
    .map((name) => String(name || '').trim())
    .filter(Boolean)
    .map((name) => ({ name, href: listing !== '#' ? listing : '#' }))
}

function breadcrumbInnerHtml(
  product: LivePdpBindProduct,
  locale: WebLocale,
  siteSlug?: string | null
): string {
  const t = getPartnerSiteShopCopy(locale)
  const name = product.name || 'Product'
  const home = siteSlug ? partnerSiteHomePath(siteSlug) : '#'
  const crumbs = productCrumbs(product, siteSlug)
  return [
    `<a href="${escAttr(home)}" data-pw-el="${PW_EL.link}">${escText(t.navHome)}</a>`,
    ...crumbs.map((c) => `<a href="${escAttr(c.href || '#')}" data-pw-el="${PW_EL.crumb}">${escText(c.name)}</a>`),
    `<span data-pw-el="${PW_EL.crumb}">${escText(name)}</span>`,
  ].join(' / ')
}

function pdpStatsInnerHtml(product: LivePdpBindProduct, locale: WebLocale): string {
  const t = getPartnerSiteShopCopy(locale)
  const rating = Number(product.ratingScore ?? 0)
  const reviews = Math.max(0, Math.round(Number(product.reviewsCount ?? 0) || 0))
  const sold = Math.max(0, Math.round(Number(product.purchasesCount ?? 0) || 0))
  const ratingText = Number.isFinite(rating) ? rating.toFixed(1) : '0.0'
  return `<span><span class="pw-pdp-star">★</span> <strong>${escText(ratingText)}</strong></span><span class="pw-pdp-stats-dot">•</span><span><strong>${escText(String(reviews))}</strong> ${escText(t.pdpRatingLabel)}</span><span class="pw-pdp-stats-dot">•</span><span><strong>${escText(String(sold))}</strong> ${escText(t.pdpPurchasesLabel)}</span>`
}

function pdpBrandHtml(product: LivePdpBindProduct, locale: WebLocale): string {
  const t = getPartnerSiteShopCopy(locale)
  const brand = displayablePdpText(product.brandName)
  if (!brand) return ''
  return `<p class="pw-pdp-brand" data-pw-pdp-slot="brand">${escText(t.pdpBrandLabel)}: ${escText(brand)}</p>`
}

function pdpAttrFieldsOf(product: LivePdpBindProduct) {
  return {
    brandName: product.brandName,
    origin: product.origin,
    material: product.material,
    style: product.style,
    occasion: product.occasion,
    weight: product.weight,
    features: product.features ?? null,
    colorSummary: product.colorSummary,
    categoryL1: product.categoryL1,
    categoryL2: product.categoryL2,
    categoryL3: product.categoryL3,
    stockQty: product.stockQty,
  }
}

export function buildPdpDetailTabsHtml(product: LivePdpBindProduct, locale: WebLocale): string {
  const t = getPartnerSiteShopCopy(locale)
  const name = product.name || 'Product'
  const desc = rewritePdpHtmlImagesForPage(
    pdpDescriptionBodyHtml(String(product.detailDescription || product.description || '').trim())
  )
  const descKeys = new Set(
    [...desc.matchAll(/\b(?:src|data-pw-full-src)=["']([^"']+)["']/gi)].map((m) => shopPdpImageKey(m[1]))
  )
  const details = (product.detailImages ?? [])
    .map((url) => ({ page: shopPdpPageSrc(url), full: shopPdpDisplaySrc(url) }))
    .filter((item) => item.page && !descKeys.has(shopPdpImageKey(item.full || item.page)))
  const detailImgs = details
    .map(
      (item) =>
        `<img src="${escAttr(item.page)}"${item.full ? ` data-pw-full-src="${escAttr(item.full)}"` : ''} alt="${escAttr(name)}" loading="lazy" decoding="async" />`
    )
    .join('')
  const attrGrid = pdpAttrGridHtml(pdpAttrFieldsOf(product), t)
  const specs = pdpProductInfoHtml(product.productInfo, locale, t, pdpAttrFieldsOf(product))
  const descPanel = `<div class="pw-pdp-tabpanel pw-pdp-tabpanel-desc" data-pw-pdp-tabpanel="description">
      ${desc ? `<h2>${escText(t.productDescriptionTitle)}</h2><div class="pw-shop-product-detail-body" data-pw-el="${PW_EL.desc}">${desc}</div>` : ''}
      ${
        detailImgs
          ? `<div data-pw-pdp-slot="detail-images"><h2>${escText(t.pdpDetailImagesHeading)}</h2><div class="pw-pdp-detail-photos">${detailImgs}</div></div>`
          : ''
      }
      ${attrGrid}
    </div>`
  return `<div class="pw-pdp-tabs" data-pw-pdp-slot="tabs">
    <input type="radio" name="pw-pdp-tab" id="pw-pdp-tab-desc" checked hidden />
    <input type="radio" name="pw-pdp-tab" id="pw-pdp-tab-specs" hidden />
    <div class="pw-pdp-tablist" role="tablist">
      <label for="pw-pdp-tab-desc" class="pw-pdp-tab">${escText(t.pdpDescTab)}</label>
      <label for="pw-pdp-tab-specs" class="pw-pdp-tab">${escText(t.pdpSpecsTab)}</label>
    </div>
    ${descPanel}
    <div class="pw-pdp-tabpanel pw-pdp-tabpanel-specs" data-pw-pdp-tabpanel="specifications">${specs}</div>
  </div>`
}

function pdpSizeGuideKindOf(product: LivePdpBindProduct) {
  return resolvePartnerSizeGuideKind({
    categoryPath: product.categoryPath,
    categoryL1: product.categoryL1,
    categoryL2: product.categoryL2,
    categoryL3: product.categoryL3,
    name: product.name,
  })
}

function pdpSizeGuideControlHtml(product: LivePdpBindProduct, locale: WebLocale): string {
  if (!partnerHasProductSizes(product.sizes)) return ''
  const kind = pdpSizeGuideKindOf(product)
  if (!kind) return ''
  const t = getPartnerSiteShopCopy(locale)
  return `<div data-pw-pdp-slot="size-guide" style="margin-top:8px"><button type="button" class="pw-shop-btn pw-shop-btn-outline" style="font-size:13px" data-pw-size-guide-open="1" data-pw-size-guide-kind="${escAttr(kind)}">${escText(t.sizeGuideButton)}</button></div>`
}

function sizeVariantInner(sizes: string[], locale: WebLocale): string {
  const t = getPartnerSiteShopCopy(locale)
  const pills = sizes
    .map(
      (s, i) =>
        `<button type="button" class="pw-pdp-pill${i === 0 ? ' is-active' : ''}" data-pw-pdp-option-value="${escAttr(s)}">${escText(s)}</button>`
    )
    .join('')
  return `<p style="font-weight:700;margin:0 0 8px;font-size:14px">${escText(t.sizeLabel)}</p><div class="pw-pdp-pills">${pills}</div>`
}

function colorVariantInner(colors: LivePdpBindColor[], locale: WebLocale): string {
  const t = getPartnerSiteShopCopy(locale)
  const pills = colors
    .map((c, i) => {
      const name = String(c.name || '').trim()
      const img = shopCardDisplaySrc(c.img)
      const full = shopPdpDisplaySrc(c.img)
      const swatch = img
        ? `<img src="${escAttr(img)}"${full ? ` data-pw-full-src="${escAttr(full)}"` : ''} alt="" loading="lazy" decoding="async" />`
        : ''
      const face = `${swatch}<span class="pw-pdp-color-name">${escText(name)}</span>`
      const price = Math.round(Number(c.price) || 0)
      const priceAttr = price > 0 ? ` data-pw-variant-price="${price}"` : ''
      return `<button type="button" class="pw-pdp-pill pw-pdp-color${i === 0 ? ' is-active' : ''}" data-pw-pdp-option-value="${escAttr(name)}"${priceAttr}>${face}</button>`
    })
    .join('')
  return `<p style="font-weight:700;margin:0 0 8px;font-size:14px">${escText(t.colorLabel)}</p><div class="pw-pdp-pills">${pills}</div>`
}

function replaceAttrBlocks(
  html: string,
  attr: string,
  value: string,
  rewrite: (inner: string, open: string) => string
): string {
  return mutateAttrBlocks(html, attr, value, (inner, open, closeTok) => `${rewrite(inner, open)}${closeTok}`)
}

/** Drop leftover live-media slots from the shared PDP shell so the next product cannot inherit demo photos. */
function dropAttrBlocks(html: string, attr: string, value: string): string {
  return mutateAttrBlocks(html, attr, value, () => '')
}

/** Drop elements that carry `attr` with or without a value (`data-pw-pdp-hero-video`). */
function dropTaggedAttrBlocks(html: string, attr: string): string {
  const masked = maskHtmlForTagScan(html)
  const attrRe = attr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const openRe = new RegExp(`<([a-z0-9]+)\\b(?=[^>]*\\b${attrRe}\\b)[^>]*>`, 'gi')
  const chunks: Array<{ start: number; end: number }> = []
  let match: RegExpExecArray | null
  while ((match = openRe.exec(masked))) {
    const tag = (match[1] || 'div').toLowerCase()
    const start = match.index
    const openEnd = start + match[0].length
    const close = closingTagIndex(masked, openEnd, tag)
    if (close < 0) continue
    const closeTok = html.slice(close).match(new RegExp(`^</${tag}\\s*>`, 'i'))?.[0] ?? `</${tag}>`
    const end = close + closeTok.length
    openRe.lastIndex = end
    chunks.push({ start, end })
  }
  if (!chunks.length) return html
  let out = ''
  let cursor = 0
  for (const chunk of chunks) {
    if (chunk.start < cursor) continue
    out += html.slice(cursor, chunk.start)
    cursor = chunk.end
  }
  return out + html.slice(cursor)
}

function mutateAttrBlocks(
  html: string,
  attr: string,
  value: string,
  next: (inner: string, open: string, closeTok: string) => string
): string {
  const masked = maskHtmlForTagScan(html)
  const attrRe = attr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const valueRe = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const openRe = new RegExp(
    `<([a-z0-9]+)\\b(?=[^>]*\\b${attrRe}=["']${valueRe}["'])[^>]*>`,
    'gi'
  )
  const chunks: Array<{ start: number; end: number; next: string }> = []
  let match: RegExpExecArray | null
  while ((match = openRe.exec(masked))) {
    const tag = (match[1] || 'div').toLowerCase()
    const start = match.index
    const openEnd = start + match[0].length
    const close = closingTagIndex(masked, openEnd, tag)
    if (close < 0) continue
    const closeTok = html.slice(close).match(new RegExp(`^</${tag}\\s*>`, 'i'))?.[0] ?? `</${tag}>`
    const end = close + closeTok.length
    openRe.lastIndex = end
    const open = html.slice(start, openEnd)
    const inner = html.slice(openEnd, close)
    chunks.push({ start, end, next: next(inner, open, closeTok) })
  }
  if (!chunks.length) return html
  let out = ''
  let cursor = 0
  for (const chunk of chunks) {
    out += html.slice(cursor, chunk.start)
    out += chunk.next
    cursor = chunk.end
  }
  return out + html.slice(cursor)
}

function stampPdpOption(open: string, option: 'size' | 'color'): string {
  if (/\bdata-pw-pdp-option=/.test(open)) return open
  return open.replace(/>$/, ` data-pw-pdp-option="${option}">`)
}

function rewriteVariantBlocks(inner: string, product: LivePdpBindProduct, locale: WebLocale): string {
  const sizes = productSizes(product)
  const colors = productColors(product)
  let sizeDone = false
  let colorDone = false
  const out = replaceAttrBlocks(inner, 'data-pw-el', PW_EL.variant, (blockInner, open) => {
    const blob = `${open}${blockInner}`
    const isColor = /pw-pdp-color|data-pw-pdp-option=["']color["']/.test(blob)
    if (isColor) {
      if (!colors.length) return ''
      colorDone = true
      return `${stampPdpOption(open, 'color')}${colorVariantInner(colors, locale)}`
    }
    if (!sizes.length) return ''
    sizeDone = true
      return `${stampPdpOption(open, 'size')}${sizeVariantInner(sizes, locale)}`
  })
  const inject: string[] = []
  if (colors.length && !colorDone) {
    inject.push(
      `<div style="margin-top:16px" data-pw-el="${PW_EL.variant}" data-pw-pdp-option="color">${colorVariantInner(colors, locale)}</div>`
    )
  }
  if (sizes.length && !sizeDone) {
    inject.push(
      `<div style="margin-top:16px" data-pw-el="${PW_EL.variant}" data-pw-pdp-option="size">${sizeVariantInner(sizes, locale)}</div>`
    )
  }
  if (!inject.length) return out
  const isBuyBox =
    /\bdata-pw-el=["'](?:title|price|qty|buy|card-cart)["']/.test(out) ||
    /pw-pdp-title|pw-pdp-actions/.test(out)
  if (!isBuyBox) return out
  const chunk = inject.join('')
  if (/\bdata-pw-el=["']qty["']/.test(out)) {
    return out.replace(/(<([a-z0-9]+)\b[^>]*\bdata-pw-el=["']qty["'][^>]*>)/i, `${chunk}$1`)
  }
  if (/class=["'][^"']*\bpw-pdp-actions\b/.test(out)) {
    return out.replace(/(<[^>]*\bpw-pdp-actions\b[^>]*>)/i, `${chunk}$1`)
  }
  return `${out}${chunk}`
}

function rewritePdpInfoInner(
  inner: string,
  product: LivePdpBindProduct,
  locale: WebLocale,
  opts?: { variants?: boolean }
): string {
  const name = escText(product.name || 'Product')
  const sku = String(product.sku || '').trim()
  const descHtml = pdpDescriptionBodyHtml(String(product.detailDescription || product.description || '').trim())
  const { price, compare, expected } = productPriceText(product, locale)
  let out = replaceElInner(inner, PW_EL.title, name)
  out = out.replace(
    /<(h1)([^>]*\bclass=["'][^"']*\bpw-pdp-title\b[^>]*)>([\s\S]*?)<\/\1>/gi,
    `<$1$2>${name}</$1>`
  )
  const brand = pdpBrandHtml(product, locale)
  if (brand) {
    if (/data-pw-pdp-slot=["']brand["']/.test(out)) {
      out = out.replace(
        /<p\b[^>]*data-pw-pdp-slot=["']brand["'][^>]*>[\s\S]*?<\/p>/i,
        brand
      )
    } else if (/\bpw-pdp-title\b/.test(out)) {
      out = out.replace(
        /(<(h1)[^>]*\bpw-pdp-title\b[^>]*>[\s\S]*?<\/h1>)/i,
        `$1${brand}`
      )
    }
  } else {
    out = out.replace(/<p\b[^>]*data-pw-pdp-slot=["']brand["'][^>]*>[\s\S]*?<\/p>/i, '')
  }
  if (/\bpw-pdp-stats\b/.test(out)) {
    out = out.replace(
      /<(div)([^>]*\bclass=["'][^"']*\bpw-pdp-stats\b[^>]*)>([\s\S]*?)<\/\1>/i,
      `<$1$2>${pdpStatsInnerHtml(product, locale)}</$1>`
    )
  }
  out = replaceElInner(out, PW_EL.sku, escText(sku))
  if (sku) {
    out = out.replace(
      /(<p\b[^>]*\bclass=["'][^"']*\bpw-pdp-sku\b[^>]*>[\s\S]*?<strong[^>]*>)([\s\S]*?)(<\/strong>)/i,
      `$1${escText(sku)}$3`
    )
  } else {
    out = out.replace(
      /(<p\b[^>]*\bclass=["'][^"']*\bpw-pdp-sku\b[^>]*>[\s\S]*?<strong[^>]*>)([\s\S]*?)(<\/strong>)/i,
      '$1$3'
    )
  }
  if (opts?.variants) {
    out = replaceElInner(out, PW_EL.desc, /<[a-z][\s\S]*>/i.test(descHtml) ? '' : descHtml)
  } else {
    out = replaceElInner(out, PW_EL.desc, rewritePdpHtmlImagesForPage(descHtml))
  }
  if (price) {
    out = replaceElInner(out, PW_EL.price, (priceInner) => {
      const compareBlock = priceInner.match(
        /<([a-z0-9]+)\b([^>]*\bdata-pw-el=["']compare-price["'][^>]*)>([\s\S]*?)<\/\1>/i
      )
      if (!compareBlock) return escText(price)
      const tag = compareBlock[1]
      const attrs = compareBlock[2]
      const shownAttrs = expected
        ? setAttr(
            attrs.replace(/\bhidden\b(?:=(["'])[^"']*\1)?/gi, ''),
            'class',
            `${(attrs.match(/\bclass=["']([^"']*)["']/)?.[1] || '').replace(/\bpw-price-expected\b/g, '').trim()} pw-price-expected`.trim()
          )
        : attrs
      const compareHtml = compare
        ? `<${tag}${shownAttrs}>${escText(compare)}</${tag}>`
        : `<${tag}${setAttr(attrs, 'hidden', '')} style="display:none"></${tag}>`
      return `${escText(price)}${compareHtml}`
    })
  }
  if (compare) out = replaceElInner(out, PW_EL.comparePrice, escText(compare))
  if (opts?.variants === false) return out
  return rewriteVariantBlocks(out, product, locale)
}

function reviewCardHtml(review: LivePdpBindReview): string {
  const stars = '★'.repeat(Math.min(5, Math.max(1, Math.round(review.rating || 5))))
  const title = String(review.title || '').trim()
  const photos = (review.imageUrls ?? []).map((url) => String(url || '').trim()).filter(Boolean)
  const photoHtml = photos.length
    ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">${photos
        .map((url) => `<img src="${escAttr(url)}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:8px" />`)
        .join('')}</div>`
    : ''
  const reply = String(review.merchantReply || '').trim()
  const replyHtml = reply
    ? `<div style="margin-top:8px;padding:10px;background:var(--pw-surface);border-radius:8px;font-size:14px"><strong>${escText(review.merchantReplyBy || 'Shop')}:</strong> ${escText(reply)}</div>`
    : ''
  return `<article data-pw-el="${PW_EL.card}"><strong data-pw-el="${PW_EL.cardName}">${escText(review.name)}</strong><span class="pw-pdp-star"> ${stars}</span>${title ? `<p style="font-weight:600;margin:6px 0 2px">${escText(title)}</p>` : ''}<p data-pw-el="${PW_EL.body}">${escText(review.body)}</p>${photoHtml}${replyHtml}</article>`
}

function fillPdpReviewQaSamples(html: string, product: LivePdpBindProduct, locale: WebLocale): string {
  const cleanHtml = canonicalizePdpReviewQaGridInHtml(html, locale)
  const review = (product.reviews ?? []).find((r) => String(r.body || '').trim())
  const reviewInner = review
    ? `<p><span class="pw-pdp-rq-name">${escText(review.name)}</span>${
        String(review.title || '').trim()
          ? `<span class="pw-pdp-rq-title"> ${escText(String(review.title).trim())}</span>`
          : ''
      }</p><p>${escText(review.body)}</p>`
    : pdpReviewQaEmptySampleInner('review', locale)
  const question = (product.questions ?? []).find((q) => String(q.body || '').trim())
  const qaInner = question
    ? `<p><span class="pw-pdp-rq-name">${escText(question.asker)}</span></p><p>${escText(question.body)}</p>`
    : pdpReviewQaEmptySampleInner('qa', locale)
  const reviewsCount = Math.max(
    0,
    Math.round(Number(product.reviewsCount ?? (product.reviews ?? []).length) || 0)
  )
  const questionsCount = Math.max(
    0,
    Math.round(Number(product.questionsCount ?? (product.questions ?? []).length) || 0)
  )
  return stampPdpReviewQaCounts(
    replacePdpReviewQaSampleInners(cleanHtml, reviewInner, qaInner),
    locale,
    {
      reviewsCount,
      ratingScore: product.ratingScore,
      questionsCount,
    }
  )
}

function stampOutfitOpenTag(open: string, product: LivePdpBindProduct): string {
  let out = open
  if (!/\bdata-pw-outfit\s*=/.test(out)) out = out.replace(/>$/, ' data-pw-outfit="1">')
  if (!/\bdata-pw-grid-kind\s*=/.test(out)) out = out.replace(/>$/, ' data-pw-grid-kind="outfit">')
  const firstHref = String(product.outfitSlots?.[0]?.listingHref || '').trim()
  if (firstHref) out = stampOpenAttr(out, 'data-more-href', firstHref)
  return stampOpenAttr(out, 'data-exclude', product.id)
}

function rewriteCatalogOutfitInner(
  inner: string,
  product: LivePdpBindProduct,
  siteSlug?: string | null
): string {
  let out = inner
  const title = String(product.outfitTitle || '').trim()
  if (title) out = replaceElInner(out, PW_EL.sectionTitle, escText(title))
  if (product.outfitSlots == null) return out
  const slots = product.outfitSlots.filter((slot) => String(slot?.id || '').trim())
  if (slots.length) {
    const slotHtml = slots
      .map(
        (slot, i) =>
          `<button type="button" class="pw-outfit-slot${i === 0 ? ' is-active' : ''}" role="tab" data-pw-outfit-slot="${escAttr(slot.id)}" aria-selected="${i === 0 ? 'true' : 'false'}">${escText(slot.label)}</button>`
      )
      .join('')
    out = out.replace(
      /(<([a-z0-9]+)\b[^>]*\bdata-pw-outfit-slots\b[^>]*>)([\s\S]*?)(<\/\2>)/i,
      `$1${slotHtml}$4`
    )
    const moreHref = String(slots[0]?.listingHref || '').trim()
    if (moreHref) {
      out = out.replace(
        /<([a-z0-9]+)\b([^>]*\bdata-pw-el=["']section-more["'][^>]*)>/gi,
        (_full, tag: string, attrs: string) => `<${tag}${setAttr(attrs, 'href', moreHref)}>`
      )
      out = out.replace(
        /<([a-z0-9]+)\b([^>]*\bpw-outfit-all\b[^>]*)>/gi,
        (_full, tag: string, attrs: string) => `<${tag}${setAttr(attrs, 'href', moreHref)}>`
      )
    }
    const items = (slots[0]?.items ?? []).filter((item) => String(item?.id || '').trim()).slice(0, 5)
    out = replaceFirstGridInner(
      out,
      items.map((item) => outfitCardHtml(item, { siteSlug })).join(''),
      'pw-outfit-grid'
    )
  } else {
    out = replaceFirstGridInner(out, '', 'pw-outfit-grid')
  }
  return out
}

function stampRelatedOpenTag(open: string, product: LivePdpBindProduct, siteSlug?: string | null): string {
  let out = open
  if (!/\bdata-pw-related\s*=/.test(out)) out = out.replace(/>$/, ' data-pw-related="1">')
  if (!/\bdata-pw-catalog\b/.test(out)) out = out.replace(/>$/, ' data-pw-catalog>')
  if (!/\bdata-pw-grid-kind\s*=/.test(out)) out = out.replace(/>$/, ' data-pw-grid-kind="related">')
  out = stampOpenAttr(out, 'data-exclude', product.id)
  const categoryId = String(product.categoryId || '').trim()
  if (categoryId) out = stampOpenAttr(out, 'data-category-id', categoryId)
  const moreHref = relatedListingHref({
    siteSlug,
    categoryPath: product.categoryPath,
    inventoryId: product.id,
  })
  if (moreHref && moreHref !== '#') out = stampOpenAttr(out, 'data-more-href', moreHref)
  return out
}

function stampOpenAttr(open: string, name: string, value: string): string {
  const re = new RegExp(`\\s${name}\\s*=\\s*(["'])[\\s\\S]*?\\1`, 'i')
  if (re.test(open)) return open.replace(re, ` ${name}="${escAttr(value)}"`)
  return open.replace(/>$/, ` ${name}="${escAttr(value)}">`)
}

function stampStripGridOpen(open: string, extraClass: 'pw-related-grid' | 'pw-outfit-grid'): string {
  let out = open
  if (/\bclass\s*=/.test(out)) {
    if (!/\bpw-product-grid\b/.test(out)) {
      out = out.replace(/\bclass=(["'])/, 'class=$1pw-product-grid ')
    }
    if (!new RegExp(`\\b${extraClass}\\b`).test(out)) {
      out = out.replace(/\bclass=(["'])/, `class=$1${extraClass} `)
    }
  } else {
    out = out.replace(/>$/, ` class="pw-product-grid ${extraClass}">`)
  }
  out = out.replace(
    /(\sstyle=)(["'])([\s\S]*?)\2/i,
    (_full, attr: string, quote: string, css: string) => {
      const next = css
        .replace(/grid-template-columns\s*:[^;]+;?/gi, '')
        .replace(/display\s*:\s*(flex|block)\s*;?/gi, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/;\s*;/g, ';')
        .trim()
        .replace(/^;|;$/g, '')
      return next ? `${attr}${quote}${next}${quote}` : ''
    }
  )
  return out
}

function replaceFirstGridInner(
  inner: string,
  cards: string,
  extraClass?: 'pw-related-grid' | 'pw-outfit-grid'
): string {
  const re = /<([a-z0-9]+)\b(?=[^>]*\b(?:data-pw-grid|data-pw-el=["']grid["']))[^>]*>/i
  const match = inner.match(re)
  if (!match || match.index == null) return inner
  const tag = match[1]
  const start = match.index
  const open = extraClass ? stampStripGridOpen(match[0], extraClass) : match[0]
  const openEnd = start + match[0].length
  const masked = maskHtmlForTagScan(inner)
  const close = closingTagIndex(masked, openEnd, tag)
  if (close < 0) return inner
  return inner.slice(0, start) + open + cards + inner.slice(close)
}

function replaceRelatedCards(inner: string, cards: string): string {
  const withGrid = replaceFirstGridInner(inner, cards, 'pw-related-grid')
  if (withGrid !== inner) return withGrid
  const title = inner.match(/<([a-z0-9]+)\b[^>]*data-pw-el=["']section-title["'][^>]*>[\s\S]*?<\/\1>/i)?.[0] || ''
  const actions = inner.match(/<([a-z0-9]+)\b[^>]*\bpw-related-actions\b[^>]*>[\s\S]*?<\/\1>/i)?.[0] || ''
  const empty = inner.match(/<([a-z0-9]+)\b[^>]*\bpw-related-empty\b[^>]*>[\s\S]*?<\/\1>/i)?.[0] || ''
  return `${title}<div class="pw-product-grid pw-related-grid" data-pw-el="${PW_EL.grid}" data-pw-grid>${cards}</div>${actions}${empty}`
}

function rewriteCatalogRelatedInner(
  inner: string,
  product: LivePdpBindProduct,
  locale: WebLocale,
  siteSlug?: string | null
): string {
  const t = getPartnerSiteShopCopy(locale)
  let out = replaceElInner(inner, PW_EL.sectionTitle, escText(t.relatedProducts))
  const moreHref = relatedListingHref({
    siteSlug,
    categoryPath: product.categoryPath,
    inventoryId: product.id,
  })
  if (moreHref && moreHref !== '#') {
    out = out.replace(
      /<([a-z0-9]+)\b([^>]*\bdata-pw-el=["']section-more["'][^>]*)>/gi,
      (_full, tag: string, attrs: string) => `<${tag}${setAttr(attrs, 'href', moreHref)}>`
    )
    out = out.replace(
      /<([a-z0-9]+)\b([^>]*\bpw-related-all\b[^>]*)>/gi,
      (_full, tag: string, attrs: string) => `<${tag}${setAttr(attrs, 'href', moreHref)}>`
    )
  }
  if (product.relatedProducts == null) return out
  const items = product.relatedProducts.filter((item) => String(item?.id || '').trim()).slice(0, 5)
  return replaceRelatedCards(
    out,
    items.map((item) => relatedCardHtml(item, { siteSlug })).join('')
  )
}

function rewriteReviewsInner(inner: string, product: LivePdpBindProduct): string {
  const reviews = (product.reviews ?? []).filter((r) => String(r.body || '').trim())
  if (!reviews.length) {
    return replaceElInner(inner, PW_EL.card, '').replace(
      /<([a-z0-9]+)\b([^>]*\bdata-pw-el=["'](?:card-name|body)["'][^>]*)>([\s\S]*?)<\/\1>/gi,
      `<$1$2></$1>`
    )
  }
  let index = 0
  let out = inner.replace(
    /<([a-z0-9]+)\b([^>]*\bdata-pw-el=["']card["'][^>]*)>([\s\S]*?)<\/\1>/gi,
    () => {
      const review = reviews[index]
      index += 1
      return review ? reviewCardHtml(review) : ''
    }
  )
  if (index < reviews.length) {
    out += reviews.slice(index).map(reviewCardHtml).join('')
  }
  return out
}

function stampPdpHosts(html: string, id: string, remarketingId?: string, sku?: string): string {
  let out = html.replace(/<body\b([^>]*)>/i, (full, attrs: string) => {
    if (!/\bdata-pw-page=["']product["']/.test(attrs)) return full
    const stamped = stampInventoryIdOnTag(full, id, remarketingId, sku)
    return /\bdata-pw-pdp-server-bound=/.test(stamped)
      ? stamped
      : stamped.replace(/>$/, ' data-pw-pdp-server-bound="1">')
  })
  out = out.replace(
    /<(div|section|nav|aside)\b([^>]*\b(?:class=["'][^"']*\b(?:pw-pdp|pw-pdp-sticky|pw-shop-pdp-info|pw-shop-product-detail)\b|data-pw-page=["']product["'])[^>]*)>/gi,
    (full) => stampInventoryIdOnTag(full, id, remarketingId, sku)
  )
  out = out.replace(
    /<(button|a)\b([^>]*\b(?:data-pw-pdp-(?:favorite|add-cart|buy-now)\s*=|data-pw-chrome-btn\s*=\s*["']favorite-product["'])[^>]*)>/gi,
    (full) => stampInventoryIdOnTag(full, id, remarketingId, sku)
  )
  return out
}

function hasSlot(html: string, slot: string): boolean {
  return new RegExp(`data-pw-pdp-slot=["']${slot}["']`, 'i').test(html)
}

function insertBeforeMainClose(html: string, chunk: string): string {
  if (/<\/main>/i.test(html)) return html.replace(/<\/main>/i, `${chunk}</main>`)
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${chunk}</body>`)
  return html + chunk
}

function insertAfterOpen(html: string, tagRe: RegExp, chunk: string): string {
  const match = html.match(tagRe)
  if (!match || match.index == null) return html
  const at = match.index + match[0].length
  return html.slice(0, at) + chunk + html.slice(at)
}

function insertPdpMerchantFacts(
  html: string,
  product: LivePdpBindProduct,
  locale: WebLocale,
  siteSlug?: string | null,
  customDomain?: boolean
): string {
  const block = renderPartnerPdpMerchantFactsHtml(
    buildPartnerPdpMerchantFacts({
      locale,
      siteSlug,
      customDomain,
      stockQty: product.stockQty,
      inStock: product.inStock,
      shippingFeeAmount: product.shippingFeeAmount,
    })
  )
  const dropped = dropAttrBlocks(html, 'data-pw-pdp-slot', 'merchant-facts')
  const afterPriceCard = dropped.replace(/(<[^>]*\bpw-pdp-price-card\b[^>]*>[\s\S]*?<\/div>)/i, `$1${block}`)
  if (afterPriceCard !== dropped) return afterPriceCard
  const afterPrice = dropped.replace(
    /(<[^>]*\bdata-pw-el=["']price["'][^>]*>[\s\S]*?<\/[a-z0-9]+>)/i,
    `$1${block}`
  )
  if (afterPrice !== dropped) return afterPrice
  if (/data-pw-region=["']pdp-info["']/i.test(dropped)) {
    return dropped.replace(/(<[^>]*\bdata-pw-region=["']pdp-info["'][^>]*>)/i, `$1${block}`)
  }
  return `${dropped}${block}`
}

function stampNamedMeta(html: string, attr: 'name' | 'property', key: string, content: string): string {
  const safe = escAttr(content)
  const re = new RegExp(`<meta\\b[^>]*\\b${attr}=["']${key}["'][^>]*>`, 'i')
  const tag = html.match(re)?.[0]
  if (!tag) return html
  const next = /\bcontent\s*=/i.test(tag)
    ? tag.replace(/\bcontent\s*=\s*(["'])[\s\S]*?\1/i, `content="${safe}"`)
    : tag.replace(/\/?>$/, ` content="${safe}">`)
  return html.replace(tag, next)
}

function stampPdpMetaDescription(html: string, product: LivePdpBindProduct): string {
  const description = partnerSiteProductMetaDescription({
    name: product.name,
    description: product.description,
  })
  if (!description) return html
  let out = stampNamedMeta(html, 'name', 'description', description)
  out = stampNamedMeta(out, 'property', 'og:description', description)
  out = stampNamedMeta(out, 'name', 'twitter:description', description)
  if (out !== html) return out
  if (/<meta\b[^>]*\bname=["']description["']/i.test(html)) return out
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `<meta name="description" content="${escAttr(description)}"></head>`)
  }
  return html
}

function ensureMissingPdpSlots(
  html: string,
  product: LivePdpBindProduct,
  locale: WebLocale,
  siteSlug?: string | null,
  customDomain?: boolean
): string {
  const t = getPartnerSiteShopCopy(locale)
  const name = product.name || 'Product'
  let out = html
  const crumbs = productCrumbs(product, siteSlug)
  if (crumbs.length && !/data-pw-region=["']breadcrumb["']/.test(out)) {
    const nav = `<nav class="pw-shop-breadcrumb" data-pw-region="${PW_REGION.breadcrumb}" data-pw-pdp-slot="breadcrumb">${breadcrumbInnerHtml(product, locale, siteSlug)}</nav>`
    if (/<main\b/i.test(out)) out = insertAfterOpen(out, /<main\b[^>]*>/i, nav)
    else if (/<body\b/i.test(out)) out = insertAfterOpen(out, /<body\b[^>]*>/i, nav)
    else out = nav + out
  }
  if (!hasSlot(out, 'share')) {
    const share = `<button type="button" class="pw-pdp-pill" data-pw-pdp-slot="share">${escText(t.pdpShareCopy)}</button>`
    if (/<(nav|div)\b[^>]*\b(?:pw-pdp-hero-thumbs|pw-shop-product-thumbs)\b[^>]*>/i.test(out)) {
      out = out.replace(
        /<(nav|div)\b([^>]*\b(?:pw-pdp-hero-thumbs|pw-shop-product-thumbs)\b[^>]*)>/i,
        (full) => `${full}${share}`
      )
    }
  }
  const { price, compare } = productPriceText(product, locale)
  const face = resolvePartnerProductSaleFace(product, locale)
  const flashOn = isPartnerFlashSaleActive({
    priceAmount: product.priceAmount ?? null,
    salePriceAmount: product.salePriceAmount ?? null,
    saleStartsAt: product.saleStartsAt ?? null,
    saleEndsAt: product.saleEndsAt ?? null,
  })
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'flash')
  out = out.replace(
    /<span\b(?=[^>]*\bpw-shop-urgency-badge\b)(?![^>]*data-pw-pdp-slot=["']low-stock["'])[^>]*>[\s\S]*?<\/span>/gi,
    ''
  )
  {
    let lead = ''
    if (face.kind && face.badge) {
      lead += `<span class="pw-pdp-sale-pill pw-pdp-sale-pill-${face.kind}${face.promoKind ? ` pw-pdp-sale-pill-${face.promoKind}` : ''}" data-pw-el="${PW_EL.badge}" data-pw-pdp-slot="flash">${escText(face.badge)}</span>`
    } else if (flashOn) {
      lead += `<span class="pw-shop-urgency-badge" data-pw-el="${PW_EL.badge}" data-pw-pdp-slot="flash">${escText(t.flashSaleBadge)}</span>`
    }
    out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'sale-timer')
    out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'price-kicker')
    out = out.replace(/<p\b[^>]*\bpw-pdp-price-kicker\b[^>]*>[\s\S]*?<\/p>/gi, '')
    if (face.kind && face.countdownTo && face.promoKind !== 'clearance') {
      const prefix = partnerSiteSaleCountdownPrefix(
        { phase: face.kind, promoKind: face.promoKind, eventLabel: face.eventLabel },
        locale
      )
      const timerClass = face.promoKind === 'flash' ? 'flash' : face.kind
      lead += `<div class="pw-pdp-sale-timer pw-pdp-sale-timer-${timerClass}" data-pw-pdp-slot="sale-timer" data-pw-sale-countdown="${escText(face.countdownTo)}" data-pw-sale-phase="${escText(face.kind)}" data-pw-sale-kind="${escText(face.promoKind || '')}" data-pw-sale-label="${escText(face.eventLabel || '')}">⏱ ${escText(prefix)} <span data-pw-sale-hms></span></div>`
    }
    if (face.kind) {
      const kickerText =
        face.kind === 'teaser'
          ? partnerSiteSaleCopy(locale).currentPrice
          : partnerSiteSaleProgramName(face, locale)
      lead += `<p class="pw-pdp-price-kicker" data-pw-pdp-slot="price-kicker">${escText(kickerText)}</p>`
    }
    if (lead) {
      out = out.replace(/(<[^>]*\bpw-pdp-price-card\b[^>]*>)/i, `$1${lead}`)
    }
  }
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'savings')
  out = out.replace(/<p\b[^>]*\bpw-pdp-save\b[^>]*>[\s\S]*?<\/p>/gi, '')
  if (face.kind && face.savings > 0) {
    const saveText = partnerSiteSaleSaveText(face, locale, { surface: 'detail' })
    const save = `<p class="pw-pdp-save pw-price-${face.kind === 'teaser' ? 'teaser' : 'save'}" data-pw-pdp-slot="savings">${escText(saveText)}</p>`
    out = out.replace(/(<[^>]*\bpw-pdp-price-card\b[^>]*>[\s\S]*?<\/div>)/i, `$1${save}`)
  } else if (compare && price && !compare.startsWith('→')) {
    const save = `<p class="pw-pdp-save" data-pw-pdp-slot="savings">${escText(t.pdpSavings.replace('{amount}', compare))}</p>`
    out = out.replace(/(<[^>]*\bpw-pdp-price-card\b[^>]*>[\s\S]*?<\/div>)/i, `$1${save}`)
  }
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'birthday')
  out = out.replace(/<p\b[^>]*\bpw-pdp-birthday-hint\b[^>]*>[\s\S]*?<\/p>/gi, '')
  const birthdayFace = resolvePartnerBirthdayOfferFace({
    locale,
    birthdayOfferPercent: product.birthdayOfferPercent,
    birthdayOfferEndsAt: product.birthdayOfferEndsAt,
    birthdayOffer: product.birthdayOffer,
    isClearance: product.isClearance === true,
    listUnitPrice: face.listPrice,
    chargedUnitPrice: face.kind === 'teaser' ? face.listPrice : face.displayPrice,
    quantity: 1,
    siteSalePhase: face.kind === 'teaser' ? 'teaser' : face.kind === 'active' ? 'active' : 'off',
  })
  if (birthdayFace) {
    const copy = partnerSiteSaleCopy(locale)
    const count = birthdayFace.countdownTo
      ? formatPartnerSaleCountdownCompact(birthdayFace.countdownTo)
      : ''
    const countHtml =
      birthdayFace.countdownTo && count
        ? `<span class="pw-pdp-birthday-count" data-pw-sale-countdown="${escText(birthdayFace.countdownTo)}" data-pw-sale-phase="active" data-pw-sale-kind="birthday">⏱ ${escText(copy.birthdayEndsAfter)} <strong data-pw-sale-hms>${escText(count)}</strong></span>`
        : ''
    const hint = `<p class="pw-pdp-birthday-hint" data-pw-pdp-slot="birthday">${birthdayFace.hint ? `<span>${escText(birthdayFace.hint)}</span>` : ''}${birthdayFace.saveText ? `<span>${escText(birthdayFace.saveText)}</span>` : ''}${countHtml}</p>`
    out = out.replace(/(<[^>]*\bpw-pdp-price-card\b[^>]*>[\s\S]*?<\/div>)/i, `$1${hint}`)
  }
  const stock = Number(product.stockQty ?? 0)
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'low-stock')
  if (stock > 0 && stock <= 5) {
    const badge = `<span class="pw-shop-urgency-badge" data-pw-el="${PW_EL.badge}" data-pw-pdp-slot="low-stock">${escText(t.lowStockUrgency.replace('{n}', String(stock)))}</span>`
    out = out.replace(/(<[^>]*\bpw-pdp-price-card\b[^>]*>[\s\S]*?<\/div>)/i, `$1${badge}`)
  }
  out = insertPdpMerchantFacts(out, product, locale, siteSlug, customDomain)
  if (!/\bpw-pdp-stats\b/.test(out) && /\bpw-pdp-title\b/.test(out)) {
    const stats = `<div class="pw-pdp-stats" data-pw-pdp-slot="stats">${pdpStatsInnerHtml(product, locale)}</div>`
    if (/\bpw-pdp-sku\b/.test(out)) {
      out = out.replace(/(<p\b[^>]*\bpw-pdp-sku\b[^>]*>[\s\S]*?<\/p>)/i, `$1${stats}`)
    } else {
      out = out.replace(/(<(h1)[^>]*\bpw-pdp-title\b[^>]*>[\s\S]*?<\/h1>)/i, `$1${stats}`)
    }
  }
  if (/class=["'][^"']*\bpw-shop-product-detail\b/.test(out)) {
    out = rewriteClassBlocks(out, 'pw-shop-product-detail', (inner, open) => {
      const keepVideo =
        inner.match(/<div\b[^>]*data-pw-pdp-slot=["']video["'][\s\S]*?<\/div>/gi) || []
      return `${open}${buildPdpDetailTabsHtml(product, locale)}${keepVideo.join('')}`
    })
  } else if (!hasSlot(out, 'tabs')) {
    out = insertBeforeMainClose(
      out,
      `<section class="pw-shop-product-detail" data-pw-region="${PW_REGION.pdpInfo}" data-pw-bg-role="pdp-info">${buildPdpDetailTabsHtml(product, locale)}</section>`
    )
  }
  // Shared shell bakes demo dress photos into these slots. Always rebuild from this product.
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'material')
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'real-use')
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'size-guide')
  const sizeGuideBlock = pdpSizeGuideControlHtml(product, locale)
  if (sizeGuideBlock) {
    const withInner = replaceAttrBlocks(out, 'data-pw-pdp-option', 'size', (inner, open) => `${open}${inner}${sizeGuideBlock}`)
    out = withInner !== out ? withInner : out.replace(
      /(<[a-z0-9]+\b[^>]*data-pw-pdp-option=["']size["'][^>]*>)/i,
      `$1${sizeGuideBlock}`
    )
  }
  // Buy-box «Gợi ý tư vấn» ẩn — consult_note chỉ dùng tab Thông tin + chat.
  // Trang chi tiết không hiện chữ tiền cọc. Trang chính sách giữ nguyên.
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'consult')
  out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'deposit')
  const videoUrl = String(product.productVideoUrl || '').trim()
  if (videoUrl && looksLikeVideoUrl(videoUrl) && /data-pw-pdp-video-thumb|data-pw-pdp-hero-video/.test(out)) {
    if (hasSlot(out, 'video')) {
      out = replaceAttrBlocks(out, 'data-pw-pdp-slot', 'video', (inner, open) => {
        const cleared = inner.replace(/\s(?:src|poster)=(["'])[^"']*\1/gi, '')
        const hiddenOpen = /\bhidden\b/.test(open) ? open : open.replace(/>$/, ' hidden style="display:none">')
        return `${hiddenOpen}${cleared}`
      })
    }
  } else if (videoUrl && looksLikeVideoUrl(videoUrl)) {
    const yt = toYoutubeEmbedSrc(videoUrl)
    const video = yt
      ? `<div data-pw-pdp-slot="video"><h2>${escText(t.productVideoTitle)}</h2><iframe class="pw-shop-product-video" src="${escAttr(yt)}" title="${escAttr(name)}" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen></iframe></div>`
      : `<div data-pw-pdp-slot="video"><h2>${escText(t.productVideoTitle)}</h2><video class="pw-shop-product-video" src="${escAttr(videoUrl)}" controls preload="none"></video></div>`
    if (hasSlot(out, 'video')) {
      out = out.replace(/<div\b[^>]*data-pw-pdp-slot=["']video["'][^>]*>[\s\S]*?<\/div>/i, video)
    } else if (/class=["'][^"']*\bpw-shop-product-detail\b/.test(out)) {
      out = out.replace(
        /(<([a-z0-9]+)\b[^>]*\bpw-shop-product-detail\b[^>]*>)([\s\S]*?)(<\/\2>)/i,
        `$1$3${video}$4`
      )
    } else {
      out = insertBeforeMainClose(out, `<section class="pw-shop-product-detail" data-pw-region="${PW_REGION.pdpInfo}">${video}</section>`)
    }
  } else if (hasSlot(out, 'video')) {
    out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'video')
  }
  const material = shopPdpPageSrc(product.materialImageUrl)
  const materialFull = shopPdpDisplaySrc(product.materialImageUrl)
  if (material && !hasSlot(out, 'material')) {
    const fullAttr = materialFull ? ` data-pw-full-src="${escAttr(materialFull)}"` : ''
    const block = `<div data-pw-pdp-slot="material"><h2>${escText(t.pdpMaterialImagesTitle)}</h2><div class="pw-shop-detail-grid"><img src="${escAttr(material)}"${fullAttr} alt="${escAttr(name)}" loading="lazy" decoding="async" /></div></div>`
    if (/class=["'][^"']*\bpw-shop-product-detail\b/.test(out)) {
      out = out.replace(
        /(<([a-z0-9]+)\b[^>]*\bpw-shop-product-detail\b[^>]*>)([\s\S]*?)(<\/\2>)/i,
        `$1$3${block}$4`
      )
    }
  }
  const realUse = (product.realUseImageUrls ?? [])
    .map((u) => ({ page: shopPdpPageSrc(u), full: shopPdpDisplaySrc(u) }))
    .filter((item) => item.page)
  if (realUse.length && !hasSlot(out, 'real-use')) {
    const imgs = realUse
      .map(
        (item) =>
          `<img src="${escAttr(item.page)}"${item.full ? ` data-pw-full-src="${escAttr(item.full)}"` : ''} alt="${escAttr(name)}" loading="lazy" decoding="async" />`
      )
      .join('')
    const block = `<div data-pw-pdp-slot="real-use"><h2>${escText(t.pdpRealUseImagesTitle)}</h2><div class="pw-shop-detail-grid">${imgs}</div></div>`
    if (/class=["'][^"']*\bpw-shop-product-detail\b/.test(out)) {
      out = out.replace(
        /(<([a-z0-9]+)\b[^>]*\bpw-shop-product-detail\b[^>]*>)([\s\S]*?)(<\/\2>)/i,
        `$1$3${block}$4`
      )
    }
  }
  if (
    (product.reviews ?? []).length &&
    !hasSlot(out, 'review-form') &&
    /data-pw-region=["']reviews["']/.test(out) &&
    !/data-pw-rq-grid/.test(out)
  ) {
    const form = `<div data-pw-pdp-slot="review-form" style="margin-top:16px;padding:16px;border:1px solid var(--pw-border);border-radius:12px;display:grid;gap:10px"><p style="margin:0;font-weight:700">${escText(t.reviewsWriteButton)}</p><p class="pw-shop-muted" style="margin:0">${escText(t.reviewsFormRatingLabel)} ★★★★★</p><textarea rows="3" placeholder="${escAttr(t.reviewsFormContentPlaceholder)}"></textarea><button type="button" class="pw-shop-btn pw-shop-btn-outline">${escText(t.reviewsFormSubmit)}</button></div>`
    out = out.replace(
      /(<([a-z0-9]+)\b[^>]*data-pw-region=["']reviews["'][^>]*>)/i,
      `$1${form}`
    )
  }
  const questions = product.questions ?? []
  if (questions.length && !/id=["']pw-pdp-qa["']/.test(out) && !/data-pw-rq-grid/.test(out)) {
    const cards = questions
      .map((q) => {
        const answer = String(q.answer || '').trim()
        const badge = q.answerType === 'buyer' ? t.qaVerifiedBadge : t.qaAdminBadge
        const reply = answer
          ? `<div style="margin-left:16px;margin-top:8px;font-size:14px"><strong>${escText(q.answerBy || 'Shop')}</strong> <span style="font-size:11px;padding:2px 6px;border-radius:999px;background:var(--pw-surface)">${escText(badge)}</span><p style="margin:4px 0 0">${escText(answer)}</p></div>`
          : `<p class="pw-shop-muted" style="margin-left:16px;font-size:13px">${escText(t.qaNoAnswersYet)}</p>`
        return `<article data-pw-el="${PW_EL.card}"><strong data-pw-el="${PW_EL.cardName}">${escText(q.asker)}</strong><p data-pw-el="${PW_EL.body}">${escText(q.body)}</p>${reply}</article>`
      })
      .join('')
    const qa = `<section id="pw-pdp-qa" class="pw-shop-reviews" data-pw-region="${PW_REGION.reviews}" data-pw-pdp-slot="qa"><h2 data-pw-el="${PW_EL.sectionTitle}">${escText(t.qaTitle)}</h2><button type="button" class="pw-shop-btn pw-shop-btn-outline">${escText(t.qaAskButton)}</button><div style="margin-top:20px;display:grid;gap:16px">${cards}</div></section>`
    out = insertBeforeMainClose(out, qa)
  }
  if (!/\bdata-pw-outfit\s*=/.test(out) && !/\bdata-pw-grid-kind\s*=\s*(["']?)outfit\1/.test(out)) {
    const first = product.outfitSlots?.[0]
    const outfit = buildOutfitProductsSectionHtml({
      locale,
      siteSlug,
      cards: first?.items ?? [],
      excludeId: product.id,
      slots: (product.outfitSlots ?? []).map((slot) => slot.id as import('@/lib/partner-website/shop/pdp-outfit-roles').OutfitSlotId),
    })
    out = insertBeforeMainClose(out, outfit)
  }
  if (!/\bdata-pw-related\s*=/.test(out) && !/\bdata-pw-grid-kind\s*=\s*(["']?)related\1/.test(out)) {
    const related = buildRelatedProductsSectionHtml({
      locale,
      siteSlug,
      cards: product.relatedProducts,
      categoryId: product.categoryId,
      categoryPath: product.categoryPath,
      excludeId: product.id,
    })
    out = insertBeforeMainClose(out, related)
  }
  return out
}

function machineSpecRows(product: LivePdpBindProduct): Array<[string, string]> {
  const info = product.productInfo
  const rows: Array<[string, string]> = []
  const bucket =
    info && typeof info === 'object'
      ? (info.specifications ?? info.thong_so ?? info.specs)
      : null
  if (bucket && typeof bucket === 'object' && !Array.isArray(bucket)) {
    for (const [key, value] of Object.entries(bucket as Record<string, unknown>)) {
      if (rows.length >= 4) break
      if (value == null || typeof value === 'object') continue
      const text = String(value).trim()
      if (!text) continue
      rows.push([key.replace(/_/g, ' '), text])
    }
  }
  if (!rows.length && String(product.weight || '').trim()) {
    rows.push(['Weight', String(product.weight).trim()])
  }
  return rows
}

function bindIndustrialPdpExtras(html: string, product: LivePdpBindProduct): string {
  if (!/\bpw-industrial-pdp\b/.test(html)) return html
  let out = html
  if (/data-pw-pdp-slot=["']machine-specs["']/.test(out)) {
    const rows = machineSpecRows(product)
    if (!rows.length) {
      out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'machine-specs')
    } else {
      const body = rows
        .map(([label, value]) => `<p class="pw-ind-spec"><span>${escText(label)}: ${escText(value)}</span></p>`)
        .join('')
      out = replaceAttrBlocks(out, 'data-pw-pdp-slot', 'machine-specs', (inner, open) => {
        const head = inner.match(/<p class="pw-ind-specs-head"[\s\S]*?<\/p>/i)?.[0] || ''
        return `${open}${head}${body}`
      })
    }
  }
  if (/data-pw-pdp-slot=["']lead["']/.test(out)) {
    const raw = String(product.detailDescription || product.description || '')
    const text = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    if (!text) out = dropAttrBlocks(out, 'data-pw-pdp-slot', 'lead')
    else {
      out = replaceAttrBlocks(out, 'data-pw-pdp-slot', 'lead', (_inner, open) => `${open}${escText(text.slice(0, 280))}`)
    }
  }
  return out
}

export function bindLiveProductToPdpHtml(
  html: string,
  product: LivePdpBindProduct | null | undefined,
  opts?: {
    locale?: WebLocale
    siteSlug?: string | null
    device?: VisualDeviceVariant | null
    customDomain?: boolean
  }
): string {
  const source = stripPdpTrackPayload(html.trim())
  const id = String(product?.id || '').trim()
  if (!source || !id || !product) return html
  const locale = opts?.locale || 'vi'
  const siteSlug = opts?.siteSlug
  const remarketingId = String(product?.remarketingId || '').trim()
  const sku = String(product?.sku || '').trim()
  const { masked, blocks } = maskInlineCodeBlocks(source)
  let out = ensurePartnerSitePdpBottomNavInHtml(restoreDeferredPdpGalleryMediaInHtml(masked), {
    locale,
    siteSlug,
    pageKey: 'product_detail',
  })
  out = stampPdpHosts(out, id, remarketingId, sku)
  out = replaceRegionBlocks(out, PW_REGION.breadcrumb, (inner, open) => {
    return `${open}${breadcrumbInnerHtml(product, locale, siteSlug)}`
  })
  out = replaceRegionBlocks(out, PW_REGION.gallery, (inner, open) => {
    return `${stampPdpServerBoundOnTag(stampInventoryIdOnTag(open, id, remarketingId, sku))}${rewriteGalleryInner(inner, product)}`
  })
  out = replaceRegionBlocks(out, PW_REGION.pdpInfo, (inner, open) => {
    const variants = !/\bpw-shop-product-detail\b/.test(open)
    const kind = partnerHasProductSizes(product.sizes) ? pdpSizeGuideKindOf(product) : null
    const stamped = kind
      ? open.replace(/\sdata-pw-size-guide-kind=(["'])[^"']*\1/i, '').replace(/>$/, ` data-pw-size-guide-kind="${escAttr(kind)}">`)
      : open.replace(/\sdata-pw-size-guide-kind=(["'])[^"']*\1/i, '')
    return `${stampPdpServerBoundOnTag(stampInventoryIdOnTag(stamped, id, remarketingId, sku))}${rewritePdpInfoInner(inner, product, locale, { variants })}`
  })
  out = replaceRegionBlocks(out, PW_REGION.reviews, (inner, open) => {
    if (
      /data-pw-rq-grid|pw-pdp-rq-grid/.test(open) ||
      /id=["']pw-pdp-reviews["']/.test(open) ||
      /id=["']pw-pdp-qa["']/.test(open) ||
      /data-pw-pdp-slot=["'](?:qa|reviews-qa)["']/.test(open)
    ) {
      return `${open}${inner}`
    }
    return `${open}${rewriteReviewsInner(inner, product)}`
  })
  out = rehomeEscapedPdpOptionsIntoBuyBox(out)
  out = stripPdpBuyBoxBoilerplate(out)
  out = replaceRegionBlocks(out, PW_REGION.catalog, (inner, open) => {
    if (isOutfitCatalogOpenTag(open)) {
      return `${stampOutfitOpenTag(open, product)}${rewriteCatalogOutfitInner(inner, product, siteSlug)}`
    }
    if (!isRelatedCatalogOpenTag(open)) return `${open}${inner}`
    return `${stampRelatedOpenTag(open, product, siteSlug)}${rewriteCatalogRelatedInner(inner, product, locale, siteSlug)}`
  })
  out = ensureMissingPdpSlots(out, product, locale, siteSlug, Boolean(opts?.customDomain))
  out = stampPdpMetaDescription(out, product)
  const sizeGuideKind = partnerHasProductSizes(product.sizes) ? pdpSizeGuideKindOf(product) : null
  const leftoverSizeGuidePhotos = [
    product.materialImageUrl,
    product.imageUrl,
    ...(product.galleryImages || []),
    ...(product.detailImages || []),
    ...(product.realUseImageUrls || []),
    ...(product.colors || []).map((c) => c.img),
  ]
  const sizeGuideImg = sanitizePartnerSizeGuideImageUrl(product.sizeGuideImageUrl, leftoverSizeGuidePhotos)
  const t = getPartnerSiteShopCopy(locale)
  out = ensurePartnerPdpSizeGuideModalInHtml(out, {
    locale,
    siteSlug,
    hasSizes: Boolean(sizeGuideKind),
    kind: sizeGuideKind,
    closeLabel: t.sizeGuideClose,
    title: t.sizeGuideModalTitle,
    imageUrl: sizeGuideImg,
    leftoverPhotoUrls: leftoverSizeGuidePhotos,
  })
  out = fillPdpReviewQaSamples(out, product, locale)
  out = bindIndustrialPdpExtras(out, product)
  out = applyMachineryIndustryPdpTransform(out, product, {
    locale,
    siteSlug,
    customDomain: Boolean(opts?.customDomain),
  })
  out = stampTryOnContextInHtml(out, product)
  const device = pdpHtmlDeviceOf(out, opts?.device)
  if (device) out = deferOffDevicePdpGalleryMedia(out, device)
  return stampPdpTrackPayload(
    unmaskInlineCodeBlocks(
      applyPdpFavoriteLikeCounts(
        out,
        Math.max(0, Math.round(Number(product.likesCount ?? 0) || 0)),
        locale
      ),
      blocks
    ),
    product
  )
}

function stampProductGatewayAttrs(attrs: string, input: {
  primary: string
  secondary: string
  sku: string
  id: string
  tryOn: boolean
}): string {
  let next = attrs
  if (input.primary) next = setAttr(next, 'data-nanoai-image', input.primary)
  if (input.secondary) next = setAttr(next, 'data-nanoai-image-2', input.secondary)
  if (input.sku) next = setAttr(next, 'data-nanoai-sku', input.sku)
  if (input.id) next = setAttr(next, 'data-nanoai-inventory', input.id)
  if (input.tryOn) {
    if (!/\bdata-nanoai-try-on\b/i.test(next)) next += ' data-nanoai-try-on'
  } else if (!/\bdata-nanoai-consult\b/i.test(next)) {
    next += ' data-nanoai-consult'
  }
  return next
}

function stampTryOnContextInHtml(html: string, product: LivePdpBindProduct): string {
  const images = productFullImages(product).filter((url) => !looksLikeVideoUrl(url))
  const primary = images[0] || ''
  const secondary = images[1] || ''
  const sku = String(product.sku || '').trim()
  const id = String(product.id || '').trim()
  if (!primary && !id) return html
  const ctx = { primary, secondary, sku, id }
  let out = html
  if (primary) {
    out = out.replace(
      /<([a-z0-9]+)\b([^>]*\bdata-pw-region=["'](?:pdp-info|gallery)["'][^>]*)>/gi,
      (_full, tag: string, attrs: string) => `<${tag}${setAttr(attrs, 'data-nanoai-cover-image', primary)}>`
    )
  }
  out = out.replace(
    /<(button|a)\b([^>]*\b(?:data-nanoai-try-on|data-pw-chrome-btn=["']try-on["'])[^>]*)>/gi,
    (_full, tag: string, attrs: string) => `<${tag}${stampProductGatewayAttrs(attrs, { ...ctx, tryOn: true })}>`
  )
  return out.replace(
    /<(button|a)\b([^>]*\b(?:data-nanoai-open-chat|data-pw-chrome-btn=["']chat["'])[^>]*)>/gi,
    (_full, tag: string, attrs: string) => {
      if (/\bdata-pw-chrome-btn=["']chat-(?:zalo|facebook|instagram|whatsapp)["']/i.test(attrs)) {
        return `<${tag}${attrs}>`
      }
      return `<${tag}${stampProductGatewayAttrs(attrs, { ...ctx, tryOn: false })}>`
    }
  )
}
