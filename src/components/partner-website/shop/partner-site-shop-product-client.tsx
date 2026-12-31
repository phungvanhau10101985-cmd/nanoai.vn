'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type TouchEvent as ReactTouchEvent, type UIEvent } from 'react'
import type { ProductPurchaseOptions } from '@/lib/messaging/guest-chat-ordering'
import { usePartnerSiteGuestSession } from '@/hooks/use-partner-site-guest-session'
import {
  listingPricePrefix,
  mergeColorPriceFields,
  shopProductForSelectedColor,
  storedVariantListPrice,
} from '@/lib/messaging/listing-import/per-sku-listing-price'
import type { WebLocale } from '@/lib/i18n/config'
import {
  shopProductToCartCard,
  type PartnerSiteShopProduct,
} from '@/lib/partner-website/shop/inventory-to-shop-product'
import { mergeSiteCartLine, type SiteCartLine } from '@/lib/partner-website/shop/cart-line-utils'
import {
  usePartnerSiteChatWidget,
  usePartnerSiteActiveProductRegistrar,
} from '@/components/partner-website/shop/partner-site-chat-widget-provider'
import { productToConsultContext } from '@/lib/partner-website/shop/partner-site-chat-embed'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import {
  buildPartnerPdpMerchantFacts,
  type PartnerPdpMerchantFacts,
} from '@/lib/partner-website/shop/partner-site-pdp-merchant-facts'
import {
  partnerSiteCartPath,
  partnerSiteCategoryPath,
  partnerSiteHomePath,
  partnerSitePersonalizationApiPath,
  partnerSiteProductsPath,
  partnerSiteSizeGuidePath,
  partnerSiteStorefrontProductHref,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { usePartnerSiteShop } from '@/lib/partner-website/shop/partner-site-shop-context'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'
import {
  buildPartnerShopLoginHref,
  getPartnerShopBrowserReturnLocation,
} from '@/lib/partner-website/shop/partner-site-shop-auth-redirect'
import { queuePartnerSitePendingCart } from '@/lib/partner-website/shop/partner-site-pending-cart'
import {
  shopProductToTrackingProduct,
  trackPartnerSiteAddToCart,
  trackPartnerSiteViewItem,
} from '@/lib/partner-website/shop/partner-site-shop-tracking'
import { PartnerSiteAffiliateShareBar } from '@/components/partner-website/shop/partner-site-affiliate-share-bar'
import { PartnerSitePdpShare } from '@/components/partner-website/shop/partner-site-pdp-share'
import { PartnerSiteRelatedProducts } from '@/components/partner-website/shop/partner-site-related-products'
import {
  PartnerSitePdpLadipageBlocks,
  PartnerSitePdpOfferLine,
} from '@/components/partner-website/shop/partner-site-pdp-ladipage-blocks'
import type { PdpLadipageStory } from '@/lib/partner-website/shop/pdp-ladipage-sections'
import {
  formatPartnerShopMoneyVnd,
  isPartnerFlashSaleActive,
} from '@/lib/partner-website/shop/partner-shop-flash-sale'
import {
  formatPartnerSaleMoney,
  partnerSiteSaleCopy,
  partnerSiteSaleExpectedPriceText,
  partnerSiteSaleProgramName,
  partnerSiteSaleSaveText,
  resolvePartnerProductSaleFace,
} from '@/lib/partner-website/promotions/partner-site-sale-display'
import { PartnerSiteBirthdayOfferBlock, PartnerSiteSaleCountdown } from '@/components/partner-website/shop/partner-site-sale-face'
import { PartnerSiteCartAddedModal } from '@/components/partner-website/shop/partner-site-cart-added-modal'
import { CART_ADDED_MODAL_COPY } from '@/lib/partner-website/shop/partner-site-cart-added-modal'
import { PartnerSiteProductReviewsQa } from '@/components/partner-website/shop/partner-site-product-reviews-qa'
import { PartnerSiteProductVariantModal } from '@/components/partner-website/shop/partner-site-product-variant-modal'
import { PartnerSiteSizeGuideModal } from '@/components/partner-website/shop/partner-site-size-guide-modal'
import { resolvePartnerSizeGuideKind, sanitizePartnerSizeGuideImageUrl } from '@/lib/partner-website/shop/partner-site-size-guide'
import { readPdpWideStickyViewport } from '@/lib/partner-website/shop/partner-site-product-variant-modal'
import { revealPdpGalleryMainImage } from '@/lib/partner-website/shop/reveal-pdp-gallery-main'
import { PW_EL, PW_REGION } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import {
  displayablePdpText,
  pdpAttrGridHtml,
  pdpDescriptionBodyHtml,
  pdpProductInfoHtml,
} from '@/lib/partner-website/shop/pdp-product-info-html'
import {
  buildPartnerRfqHref,
  getMachineryPdpCopy,
  renderMachineryAttachmentsHtml,
  renderMachineryPdpB2bMetaHtml,
} from '@/lib/partner-website/shop/partner-shop-tier-pricing'
import {
  nextShopImageRetrySrc,
  rewritePdpHtmlImagesForPage,
  shopPdpDisplaySrc,
  shopPdpImageKey,
  shopPdpPageSrc,
} from '@/lib/partner-website/shop/inventory-shop-detail'

type RatingSummary = { average: number; total: number }

type Props = {
  siteSlug: string
  partnerSlug: string
  locale: WebLocale
  product: PartnerSiteShopProduct
  relatedProducts?: PartnerSiteShopProduct[]
  ratingSummary?: RatingSummary | null
  shippingFreeThreshold?: number | null
  pdpStory?: PdpLadipageStory | null
  offerLine?: string | null
  /** Feed rule from the raw row. Null stock stays in stock. */
  inStock?: boolean
  /** null = fee unknown. 0 = free delivery. */
  shippingFeeAmount?: number | null
}

/** W1.6 — chỉ hiện cảnh báo "sắp hết hàng" khi tồn kho THẤP nhưng > 0, không hiện khi = 0. */
const LOW_STOCK_URGENCY_THRESHOLD = 5
const SWIPE_THRESHOLD_PX = 40

type MediaItem = { kind: 'photo'; url: string } | { kind: 'video'; embedUrl: string; rawUrl: string }

function isYoutubeEmbed(url: string) {
  return /youtube\.com\/watch|youtu\.be\//i.test(url)
}

function toYoutubeEmbed(raw: string): string | null {
  try {
    if (raw.includes('youtu.be/')) {
      const id = raw.split('youtu.be/')[1]?.split(/[?#]/)[0]?.trim()
      return id ? `https://www.youtube.com/embed/${id}` : null
    }
    const id = new URL(raw).searchParams.get('v')?.trim()
    return id ? `https://www.youtube.com/embed/${id}` : null
  } catch {
    return null
  }
}

function IconHome() {
  return (
    <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  )
}

function IconTryOn() {
  return (
    <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
    </svg>
  )
}

function hideBrokenPdpImage(ev: { currentTarget: HTMLImageElement }) {
  const img = ev.currentTarget
  const retry = nextShopImageRetrySrc(img.currentSrc || img.getAttribute('src') || '')
  if (retry && img.getAttribute('data-pw-img-retry') !== '1') {
    img.setAttribute('data-pw-img-retry', '1')
    img.src = retry
    return
  }
  img.setAttribute('data-pw-pdp-img-broken', '1')
  img.hidden = true
  img.style.display = 'none'
  const host = img.closest(
    '[data-pw-el="thumb"],.pw-shop-product-thumb,.pw-pdp-hero-thumbs button,.pw-pdp-color,[data-pw-variant-color]'
  )
  if (host instanceof HTMLElement) {
    host.setAttribute('data-pw-pdp-img-broken', '1')
    host.hidden = true
    host.style.display = 'none'
  }
  const slot = img.closest(
    '[data-pw-pdp-slot="detail-images"],[data-pw-pdp-slot="material"],[data-pw-pdp-slot="real-use"],[data-pw-pdp-slot="size-guide"]'
  )
  if (slot instanceof HTMLElement && !slot.querySelector('img:not([data-pw-pdp-img-broken])')) {
    slot.setAttribute('data-pw-pdp-img-broken', '1')
  }
}

function PartnerSitePdpMerchantFacts({ facts }: { facts: PartnerPdpMerchantFacts }) {
  return (
    <div className="pw-pdp-merchant-facts" data-pw-pdp-slot="merchant-facts">
      <p data-pw-merchant-availability={facts.availability}>{facts.availabilityLabel}</p>
      <p>{facts.note}</p>
      <p>
        {facts.timingLabel} <a href={facts.shippingHref}>{facts.shippingLabel}</a>
      </p>
      <p>
        <a href={facts.returnsHref}>{facts.returnsLabel}</a>
      </p>
    </div>
  )
}

function IconHeart({ filled }: { filled: boolean }) {
  return (
    <svg width={17} height={17} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  )
}

export function PartnerSiteShopProductClient({
  siteSlug,
  partnerSlug,
  locale,
  product,
  relatedProducts = [],
  ratingSummary = null,
  pdpStory = null,
  offerLine = null,
  inStock,
  shippingFeeAmount = null,
}: Props) {
  const t = getPartnerSiteShopCopy(locale)
  const router = useRouter()
  const { openConsult, openTryOn } = usePartnerSiteChatWidget()
  const { setActiveProduct } = usePartnerSiteActiveProductRegistrar()
  const { isAuthenticated, authHeaders, captureFromResponse } = usePartnerSiteGuestSession(siteSlug)
  const { refreshCartCount, tracking } = usePartnerSiteShop()
  const customDomain = usePartnerSiteCustomDomain()
  const [options, setOptions] = useState<ProductPurchaseOptions | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [size, setSize] = useState(product.sizes[0] || '')
  const [color, setColor] = useState(product.colors[0]?.name || '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [cartAdded, setCartAdded] = useState<{
    name: string
    imageUrl?: string | null
    productHref?: string | null
  } | null>(null)
  const [variantModalOpen, setVariantModalOpen] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)
  const [favoriteBusy, setFavoriteBusy] = useState(false)
  const [likesCount, setLikesCount] = useState(() => Math.max(0, Math.round(Number(product.likesCount ?? 0) || 0)))
  const [activeImage, setActiveImage] = useState(
    () => shopPdpPageSrc(product.imageUrl) || product.imageUrl
  )
  const [mediaIndex, setMediaIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxZoomed, setLightboxZoomed] = useState(false)
  const [stickyBuyVisible, setStickyBuyVisible] = useState(false)
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  const [pdpTab, setPdpTab] = useState<'description' | 'specs'>('description')
  const touchStartXRef = useRef<number | null>(null)
  const heroTrackRef = useRef<HTMLDivElement | null>(null)
  const heroScrollFromUser = useRef(false)
  const heroScrollProg = useRef(false)
  const buyActionsRef = useRef<HTMLDivElement | null>(null)
  const colorOptions = mergeColorPriceFields(
    options?.colors?.length ? options.colors : product.colors,
    product.colors
  )
  const priced = shopProductForSelectedColor({ ...product, colors: colorOptions }, color)
  const selectedHasOwnPrice =
    storedVariantListPrice({ colors: colorOptions, productInfo: null, colorName: color }) != null
  const fromPrefix = listingPricePrefix(
    locale,
    product.tieredPrices === true && !selectedHasOwnPrice,
    product.isClearance === true
  )
  const saleFace = resolvePartnerProductSaleFace(priced, locale)
  const saleCopy = partnerSiteSaleCopy(locale)
  const birthdayBlock = (
    <PartnerSiteBirthdayOfferBlock
      locale={locale}
      birthdayOfferPercent={product.birthdayOfferPercent}
      birthdayOfferEndsAt={product.birthdayOfferEndsAt}
      birthdayOffer={product.birthdayOffer}
      isClearance={product.isClearance}
      listUnitPrice={saleFace.listPrice}
      chargedUnitPrice={saleFace.kind === 'teaser' ? saleFace.listPrice : saleFace.displayPrice}
      quantity={quantity}
      siteSalePhase={saleFace.kind === 'teaser' ? 'teaser' : saleFace.kind === 'active' ? 'active' : 'off'}
      className="pw-pdp-birthday-hint"
    />
  )
  const flashActive =
    saleFace.kind === 'active' ||
    isPartnerFlashSaleActive({
      priceAmount: product.priceAmount ?? null,
      salePriceAmount: product.salePriceAmount ?? null,
      saleStartsAt: product.saleStartsAt ?? null,
      saleEndsAt: product.saleEndsAt ?? null,
    })

  const rawDisplay =
    (options?.colors.length ? options.colors : product.colors).find((c) => c.name === color)?.img?.trim() ||
    product.imageUrl
  const fullDisplayImage = shopPdpDisplaySrc(rawDisplay) || rawDisplay
  const displayImage = shopPdpPageSrc(rawDisplay) || fullDisplayImage

  const consultCtx = useMemo(
    () =>
      productToConsultContext({
        id: product.id,
        sku: options?.sku || product.sku,
        imageUrl: product.imageUrl,
        productUrl: product.productUrl,
        galleryImages: product.galleryImages,
      }),
    [options?.sku, product.galleryImages, product.id, product.imageUrl, product.productUrl, product.sku]
  )

  const tryOnCtx = useMemo(
    () =>
      productToConsultContext({
        id: product.id,
        sku: options?.sku || product.sku,
        imageUrl: fullDisplayImage,
        productUrl: product.productUrl,
        galleryImages: product.galleryImages,
      }),
    [fullDisplayImage, options?.sku, product.galleryImages, product.id, product.productUrl, product.sku]
  )

  useEffect(() => {
    setActiveProduct(consultCtx)
    return () => setActiveProduct(null)
  }, [consultCtx, setActiveProduct])

  useEffect(() => {
    setActiveImage(displayImage)
  }, [displayImage])

  useEffect(() => {
    const el = buyActionsRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const wideSticky = () => readPdpWideStickyViewport()
    const paint = (show: boolean) => {
      setStickyBuyVisible(show)
      if (wideSticky() && show) document.documentElement.setAttribute('data-pw-pdp-desktop-sticky', '1')
      else document.documentElement.removeAttribute('data-pw-pdp-desktop-sticky')
    }
    const observer = new IntersectionObserver(
      ([entry]) => paint(wideSticky() ? !entry.isIntersecting : false),
      { root: null, threshold: 0.1 }
    )
    observer.observe(el)
    const onResize = () => {
      if (!wideSticky()) paint(false)
    }
    window.addEventListener('resize', onResize, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      document.documentElement.removeAttribute('data-pw-pdp-desktop-sticky')
    }
  }, [])

  const galleryImages = (product.galleryImages.length ? product.galleryImages : [product.imageUrl])
    .map((url) => shopPdpPageSrc(url))
    .filter(Boolean)
  const galleryFullImages = (product.galleryImages.length ? product.galleryImages : [product.imageUrl])
    .map((url) => shopPdpDisplaySrc(url))
    .filter(Boolean)
  const videoEmbedUrl = (() => {
    const raw = product.productVideoUrl?.trim()
    if (!raw) return null
    if (!isYoutubeEmbed(raw)) return raw
    return toYoutubeEmbed(raw)
  })()

  const mediaItems = useMemo<MediaItem[]>(() => {
    const photos = galleryImages.filter(Boolean)
    const items: MediaItem[] = []
    if (photos[0]) items.push({ kind: 'photo', url: photos[0] })
    if (videoEmbedUrl && product.productVideoUrl) {
      items.push({ kind: 'video', embedUrl: videoEmbedUrl, rawUrl: product.productVideoUrl })
    }
    photos.slice(1).forEach((url) => items.push({ kind: 'photo', url }))
    return items
  }, [galleryImages, product.productVideoUrl, videoEmbedUrl])

  const currentMedia = mediaItems[mediaIndex] ?? mediaItems[0] ?? null
  const photoUrls = mediaItems.filter((m): m is Extract<MediaItem, { kind: 'photo' }> => m.kind === 'photo').map((m) => m.url)

  useEffect(() => {
    if (currentMedia?.kind === 'photo') setActiveImage(currentMedia.url)
  }, [currentMedia])

  function goToMedia(delta: number) {
    if (mediaItems.length < 2) return
    setMediaIndex((idx) => (idx + delta + mediaItems.length) % mediaItems.length)
  }
  useLayoutEffect(() => {
    const el = heroTrackRef.current
    if (!el || mediaItems.length < 2) return
    if (heroScrollFromUser.current) {
      heroScrollFromUser.current = false
      return
    }
    const width = el.clientWidth
    if (width <= 0) return
    const left = mediaIndex * width
    if (Math.abs(el.scrollLeft - left) < 2) return
    heroScrollProg.current = true
    el.scrollTo({ left, behavior: 'smooth' })
    window.setTimeout(() => {
      heroScrollProg.current = false
    }, 450)
  }, [mediaIndex, mediaItems.length])
  function onHeroTrackScroll(event: UIEvent<HTMLDivElement>) {
    if (heroScrollProg.current) return
    const el = event.currentTarget
    const width = el.clientWidth || 1
    const idx = Math.min(mediaItems.length - 1, Math.max(0, Math.round(el.scrollLeft / width)))
    if (idx === mediaIndex) return
    heroScrollFromUser.current = true
    setMediaIndex(idx)
  }
  function handleGalleryTouchStart(e: ReactTouchEvent) {
    touchStartXRef.current = e.touches[0]?.clientX ?? null
  }
  function handleGalleryTouchEnd(e: ReactTouchEvent) {
    const startX = touchStartXRef.current
    touchStartXRef.current = null
    if (startX == null) return
    const dx = (e.changedTouches[0]?.clientX ?? startX) - startX
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return
    goToMedia(dx > 0 ? -1 : 1)
  }

  const detailBody = product.detailDescription.trim() || product.description.trim()
  const showDetailDescription = Boolean(detailBody)
  const detailImageUrls = product.detailImages.map((url) => shopPdpPageSrc(url)).filter(Boolean)
  const materialImageUrl = shopPdpPageSrc(product.materialImageUrl)
  const realUseImageUrls = (product.realUseImageUrls ?? []).map((url) => shopPdpPageSrc(url)).filter(Boolean)
  const attrFields = {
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
  const attrGridHtml = pdpAttrGridHtml(attrFields, t)
  const specsHtml = pdpProductInfoHtml(product.productInfo, locale, t, attrFields)
  const descHtml = rewritePdpHtmlImagesForPage(pdpDescriptionBodyHtml(detailBody))
  const activeFullImage = (() => {
    if (shopPdpImageKey(activeImage) === shopPdpImageKey(displayImage)) return fullDisplayImage
    const index = galleryImages.findIndex(
      (url) => shopPdpImageKey(url) === shopPdpImageKey(activeImage)
    )
    return index >= 0 ? galleryFullImages[index] || activeImage : activeImage
  })()
  const catalogRating = Number(product.ratingScore ?? 0)
  const catalogReviews = Math.max(0, Math.round(Number(product.reviewsCount ?? ratingSummary?.total ?? 0) || 0))
  const catalogSold = Math.max(0, Math.round(Number(product.purchasesCount ?? 0) || 0))
  const catalogLikes = Math.max(0, Math.round(Number(product.likesCount ?? 0) || 0))
  const brandText = displayablePdpText(product.brandName)
  const crumbNames = [product.categoryL1, product.categoryL2, product.categoryL3]
    .map((x) => displayablePdpText(x))
    .filter(Boolean)
  const sizeOptions = options?.sizes?.length ? options.sizes : product.sizes
  const custom = Boolean(customDomain)
  const merchantFacts = buildPartnerPdpMerchantFacts({
    locale,
    siteSlug,
    customDomain: custom,
    stockQty: product.stockQty,
    inStock,
    shippingFeeAmount,
  })
  const sizeGuideKind = resolvePartnerSizeGuideKind({
    categoryPath: product.categoryPath,
    categoryL1: product.categoryL1,
    categoryL2: product.categoryL2,
    categoryL3: product.categoryL3,
    name: product.name,
  })
  const sizeGuideHref = sizeGuideKind
    ? partnerSiteSizeGuidePath(siteSlug, sizeGuideKind, { customDomain: custom })
    : ''
  const sizeGuideImageUrl = sanitizePartnerSizeGuideImageUrl(product.sizeGuideImageUrl, [
    product.materialImageUrl,
    product.imageUrl,
    ...(product.galleryImages || []),
    ...(product.detailImages || []),
    ...(product.realUseImageUrls || []),
    ...(product.colors || []).map((c) => c.img),
  ])

  const unitPrice =
    saleFace.kind === 'teaser'
      ? saleFace.displayPrice
      : saleFace.kind === 'active'
        ? saleFace.displayPrice
        : flashActive && priced.salePriceAmount != null
          ? priced.salePriceAmount
          : priced.priceAmount != null && Number.isFinite(priced.priceAmount)
            ? priced.priceAmount
            : null
  const comparePrice = saleFace.kind === 'active' ? saleFace.comparePrice : saleFace.kind === 'teaser' ? null : (
    flashActive && priced.priceAmount != null && priced.salePriceAmount != null && priced.priceAmount > priced.salePriceAmount
      ? priced.priceAmount
      : null
  )
  const savings = saleFace.kind ? saleFace.savings : comparePrice != null && unitPrice != null ? comparePrice - unitPrice : 0
  const priceLabel = options?.price_hint || product.priceHint
  const productName = options?.name || product.name
  const sku = options?.sku || product.sku
  const homeHref = partnerSiteHomePath(siteSlug, { customDomain: custom })
  const categoryHref = product.categoryPath
    ? partnerSiteCategoryPath(siteSlug, product.categoryPath, { customDomain: custom })
    : partnerSiteProductsPath(siteSlug, { customDomain: custom })

  useEffect(() => {
    void (async () => {
      const res = await fetch(
        `/api/site/${encodeURIComponent(siteSlug)}/products/${encodeURIComponent(product.id)}/options`,
        { cache: 'no-store' }
      )
      const json = (await res.json()) as { options?: ProductPurchaseOptions | null }
      if (json.options) {
        setOptions(json.options)
        if (json.options.sizes[0]) setSize(json.options.sizes[0])
        if (json.options.colors[0]?.name) setColor(json.options.colors[0].name)
      }
    })()
  }, [product.id, siteSlug])

  useEffect(() => {
    const priceHint = options?.price_hint || product.priceHint
    trackPartnerSiteViewItem(tracking, shopProductToTrackingProduct(product, priceHint))
  }, [options?.price_hint, product, tracking])

  useEffect(() => {
    if (!product.id) return
    void fetch(partnerSitePersonalizationApiPath(siteSlug, 'events'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ event: 'view_product', inventory_id: product.id }),
    }).then((res) => {
      captureFromResponse(res)
      if (res.ok) {
        try {
          document.dispatchEvent(new Event('pw-recently-viewed-updated'))
        } catch {
          /* ignore */
        }
      }
    })
  }, [authHeaders, captureFromResponse, product.id, siteSlug])

  useEffect(() => {
    setLikesCount(catalogLikes)
  }, [catalogLikes, product.id])

  useEffect(() => {
    void fetch(partnerSitePersonalizationApiPath(siteSlug, 'favorites?idsOnly=1'), {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
      .then((res) => res.json())
      .then((json: { ids?: string[]; products?: { inventory_id?: string }[] }) => {
        const fromIds = Array.isArray(json.ids) ? json.ids : []
        const fromProducts = (json.products ?? []).map((p) => p.inventory_id).filter(Boolean)
        const ids = [...fromIds, ...fromProducts].map((id) => String(id).toLowerCase())
        setIsFavorite(ids.includes(product.id.toLowerCase()))
      })
      .catch(() => {})
  }, [authHeaders, product.id, siteSlug])

  async function toggleFavorite() {
    if (favoriteBusy) return
    const inflightKey = product.id.trim().toLowerCase()
    const host = window as Window & { __pwFavoriteToggleInFlight?: Partial<Record<string, Promise<unknown>>> }
    host.__pwFavoriteToggleInFlight = host.__pwFavoriteToggleInFlight || {}
    if (host.__pwFavoriteToggleInFlight[inflightKey]) return
    setFavoriteBusy(true)
    const wasFavorite = isFavorite
    const nextFavorite = !wasFavorite
    setIsFavorite(nextFavorite)
    setLikesCount((n) => Math.max(0, n + (nextFavorite ? 1 : -1)))
    const req = (async () => {
      const res = await fetch(partnerSitePersonalizationApiPath(siteSlug, 'events'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ event: 'toggle_favorite', inventory_id: product.id }),
      })
      captureFromResponse(res)
      const json = (await res.json()) as { is_favorite?: boolean; likes_count?: number; ok?: boolean }
      if (!res.ok) {
        setIsFavorite(wasFavorite)
        setLikesCount((n) => Math.max(0, n + (nextFavorite ? -1 : 1)))
        return
      }
      if (typeof json.is_favorite === 'boolean') {
        setIsFavorite(json.is_favorite)
        if (typeof json.likes_count === 'number' && Number.isFinite(json.likes_count)) {
          setLikesCount(Math.max(0, Math.round(json.likes_count)))
        }
      }
    })()
    host.__pwFavoriteToggleInFlight[inflightKey] = req
    try {
      await req
    } finally {
      delete host.__pwFavoriteToggleInFlight[inflightKey]
      setFavoriteBusy(false)
    }
  }

  async function copyProductLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setShareCopied(true)
      window.setTimeout(() => setShareCopied(false), 2000)
    } catch {
      setShareCopied(false)
    }
  }

  function goPurchaseLogin() {
    window.location.assign(
      buildPartnerShopLoginHref(
        siteSlug,
        getPartnerShopBrowserReturnLocation(siteSlug, { customDomain }),
        { customDomain }
      )
    )
  }

  function onInlinePdpCart(redirectToCart: boolean) {
    if (readPdpWideStickyViewport()) {
      void addLine(redirectToCart)
      return
    }
    setVariantModalOpen(true)
  }

  function onStickyPdpCart() {
    setVariantModalOpen(true)
  }

  async function addLine(
    redirectToCart: boolean,
    pick?: { color?: string; size?: string; quantity?: number; imageUrl?: string }
  ) {
    if (busy) return
    const nextColor = pick?.color ?? color
    const nextSize = pick?.size ?? size
    const nextQty = pick?.quantity ?? quantity
    const nextImage = pick?.imageUrl?.trim() || displayImage
    if (!isAuthenticated) {
      queuePartnerSitePendingCart(
        siteSlug,
        {
          inventory_id: product.id,
          name: productName,
          image_url: nextImage,
          product_url: product.productUrl,
          price_hint: options?.price_hint || product.priceHint,
          sku,
          color: nextColor,
          size: nextSize,
          quantity: nextQty,
        },
        { buyNow: redirectToCart }
      )
      goPurchaseLogin()
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const card = shopProductToCartCard({
        ...product,
        priceHint: options?.price_hint || product.priceHint,
        imageUrl: nextImage,
      })
      const line: SiteCartLine = {
        id: crypto.randomUUID(),
        card,
        quantity: Math.max(1, Math.min(99, nextQty)),
        color: nextColor,
        size: nextSize,
        note: '',
        ...(nextColor && nextImage ? { variantLineImages: [nextImage] } : {}),
      }
      const cartRes = await fetch(`/api/messaging/guest/${encodeURIComponent(partnerSlug)}/cart`, {
        credentials: 'same-origin',
        headers: authHeaders(),
      })
      captureFromResponse(cartRes)
      const cartJson = (await cartRes.json()) as { items?: SiteCartLine[] }
      const existing = Array.isArray(cartJson.items) ? cartJson.items : []
      const merged = mergeSiteCartLine(existing, line)
      const saveRes = await fetch(`/api/messaging/guest/${encodeURIComponent(partnerSlug)}/cart`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ items: merged }),
      })
      captureFromResponse(saveRes)
      if (!saveRes.ok) {
        setMessage(t.authFailed)
        return
      }
      await refreshCartCount()
      const priceHint = options?.price_hint || product.priceHint
      trackPartnerSiteAddToCart(
        tracking,
        shopProductToTrackingProduct(product, priceHint),
        line.quantity
      )
      if (redirectToCart) router.push(partnerSiteCartPath(siteSlug, { customDomain }))
      else
        setCartAdded({
          name: productName,
          imageUrl: nextImage,
          productHref: partnerSiteStorefrontProductHref(siteSlug, {
            inventoryId: product.id,
            name: productName,
            productUrl: product.productUrl,
            customDomain,
          }),
        })
    } finally {
      setBusy(false)
    }
  }

  function renderMedia(media: MediaItem | null, opts?: { hero?: boolean; inTrack?: boolean; lazy?: boolean }) {
    if (!media) return null
    const heroClass = opts?.inTrack ? 'pw-pdp-hero-slide-img' : 'pw-pdp-hero-img'
    if (media.kind === 'video') {
      return isYoutubeEmbed(media.rawUrl) ? (
        <iframe
          className={opts?.hero ? heroClass : 'pw-shop-product-video'}
          src={media.embedUrl}
          title={productName}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <video className={opts?.hero ? heroClass : 'pw-shop-product-video'} src={media.embedUrl} controls preload="metadata" />
      )
    }
    const full = opts?.hero ? galleryFullImages[galleryImages.indexOf(media.url)] : ''
    return (
      <img
        className={opts?.hero ? heroClass : 'pw-shop-product-img'}
        src={media.url}
        alt={productName}
        decoding="async"
        fetchPriority={opts?.lazy ? undefined : 'high'}
        loading={opts?.lazy ? 'lazy' : undefined}
        data-pw-el={opts?.inTrack ? undefined : PW_EL.mainImage}
        data-pw-full-src={full || undefined}
        onClick={() => {
          setActiveImage(media.url)
          setLightboxZoomed(false)
          setLightboxOpen(true)
        }}
        onTouchStart={opts?.inTrack ? undefined : handleGalleryTouchStart}
        onTouchEnd={opts?.inTrack ? undefined : handleGalleryTouchEnd}
        onError={hideBrokenPdpImage}
      />
    )
  }

  const qtyStepper = (
    <div className="pw-pdp-qty" data-pw-el={PW_EL.qty}>
      <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="-">
        −
      </button>
      <span>{quantity}</span>
      <button type="button" onClick={() => setQuantity((q) => Math.min(99, q + 1))} aria-label="+">
        +
      </button>
    </div>
  )

  const stickyBar = (
    <div className={`pw-pdp-sticky${stickyBuyVisible ? ' is-visible' : ''}`}>
      <nav className="pw-pdp-sticky-nav" aria-label={t.navHome}>
        <Link href={homeHref}>
          <IconHome />
          <span className="pw-pdp-sticky-copy">
            <span>{t.pdpStickyHomeL1}</span>
            {t.pdpStickyHomeL2 ? <span>{t.pdpStickyHomeL2}</span> : null}
          </span>
        </Link>
        {product.industryKey === 'machinery' ? null : (
          <button type="button" className="is-try" onClick={() => openTryOn(tryOnCtx)}>
            <IconTryOn />
            <span className="pw-pdp-sticky-copy">
              <span>{t.pdpStickyTryOnL1}</span>
              {t.pdpStickyTryOnL2 ? <span>{t.pdpStickyTryOnL2}</span> : null}
            </span>
          </button>
        )}
        <button
          type="button"
          className="is-fav"
          disabled={favoriteBusy}
          onClick={() => void toggleFavorite()}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? t.favoriteRemove : t.favoriteAdd}
          data-pw-el={PW_EL.wishlist}
          data-pw-favorite="1"
          data-pw-pdp-favorite="1"
          data-pw-react-fav="1"
          data-inventory-id={product.id}
        >
          <IconHeart filled={isFavorite} />
          <span className="pw-pdp-like-copy">
            <span>{t.pdpStickyLikeLabel}</span>
            <span className="pw-pdp-like-count" data-pw-like-count>
              {likesCount}
            </span>
          </span>
        </button>
      </nav>
      <div className="pw-pdp-sticky-ctas">
        <button type="button" className="pw-shop-btn pw-shop-btn-cart" disabled={busy} onClick={() => onStickyPdpCart()} data-pw-el={PW_EL.cardCart} data-pw-add-cart data-pw-pdp-add-cart="1">
          {t.pdpAddToCartShort}
        </button>
        <button type="button" className="pw-shop-btn pw-shop-btn-buy" disabled={busy} onClick={() => onStickyPdpCart()} data-pw-el={PW_EL.buy} data-pw-buy data-pw-pdp-buy-now="1">
          {t.pdpBuyNowShort}
        </button>
      </div>
    </div>
  )

  return (
    <div className="pw-pdp" data-inventory-id={product.id} data-pw-page="product">
      {crumbNames.length ? (
        <nav className="pw-shop-breadcrumb" data-pw-region={PW_REGION.breadcrumb} data-pw-pdp-slot="breadcrumb">
          <Link href={homeHref} data-pw-el={PW_EL.link}>
            {t.navHome}
          </Link>
          {crumbNames.map((name) => (
            <span key={name}>
              {' / '}
              <Link href={categoryHref} data-pw-el={PW_EL.crumb}>
                {name}
              </Link>
            </span>
          ))}
          {' / '}
          <span data-pw-el={PW_EL.crumb}>{productName}</span>
        </nav>
      ) : null}
      {pdpStory ? (
        <PartnerSitePdpLadipageBlocks
          part="hero"
          story={pdpStory}
          productName={productName}
          imageUrl={product.imageUrl || ''}
          locale={locale}
          onBuy={() => setVariantModalOpen(true)}
        />
      ) : null}
      <div className="pw-pdp-hero" data-pw-region={PW_REGION.gallery} data-nanoai-cover-image={product.imageUrl || undefined}>
        {mediaItems.length > 1 ? (
          <div
            className="pw-pdp-hero-track"
            data-pw-pdp-hero-track="1"
            ref={heroTrackRef}
            onScroll={onHeroTrackScroll}
          >
            {mediaItems.map((item, i) => (
              <div className="pw-pdp-hero-slide" data-pw-pdp-hero-slide={String(i)} data-pw-hero-kind={item.kind === 'video' ? 'video' : undefined} key={item.kind === 'photo' ? item.url : `video-${i}`}>
                {renderMedia(item, { hero: true, inTrack: true, lazy: i > 0 })}
              </div>
            ))}
          </div>
        ) : null}
        <span className="pw-pdp-share-frame">
          {mediaItems.length > 1 ? null : renderMedia(currentMedia, { hero: true })}
          <PartnerSitePdpShare siteSlug={siteSlug} locale={locale} shareTitle={productName} variant="icon" />
        </span>
        {mediaItems.length > 1 ? (
          <>
            <span className="pw-pdp-hero-count">
              {mediaIndex + 1}/{mediaItems.length}
            </span>
            <div className="pw-pdp-hero-dots">
              {mediaItems.map((item, i) => (
                <span key={item.kind === 'photo' ? item.url : 'video'} className={i === mediaIndex ? 'is-active' : ''} />
              ))}
            </div>
          </>
        ) : null}
        {mediaItems.length > 1 ? (
          <nav className="pw-pdp-hero-thumbs" aria-label={productName}>
            {mediaItems.map((item, i) => (
              <button
                key={item.kind === 'photo' ? item.url : 'video'}
                type="button"
                className={`pw-shop-product-thumb${i === mediaIndex ? ' is-active' : ''}`}
                data-pw-el={PW_EL.thumb}
                onClick={() => {
                  setMediaIndex(i)
                  revealPdpGalleryMainImage()
                }}
              >
                {item.kind === 'photo' ? (
                  <img src={item.url} alt="" loading="lazy" decoding="async" onError={hideBrokenPdpImage} />
                ) : (
                  <span style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', background: '#111', color: '#fff', fontSize: 11 }}>▶</span>
                )}
              </button>
            ))}
            <button type="button" className="pw-pdp-pill" onClick={() => void copyProductLink()}>
              {shareCopied ? t.pdpShareCopied : t.pdpShareCopy}
            </button>
          </nav>
        ) : null}
      </div>

      {pdpStory ? (
        <PartnerSitePdpLadipageBlocks
          part="blurb"
          story={pdpStory}
          productName={productName}
          imageUrl={product.imageUrl || ''}
          locale={locale}
          onBuy={() => setVariantModalOpen(true)}
          sku={sku}
          skuLabel={t.skuLabel}
        />
      ) : null}
      <div className="pw-shop-product-layout">
        <div className="pw-shop-product-gallery pw-pdp-gallery-desktop" data-pw-region={PW_REGION.gallery} data-nanoai-cover-image={product.imageUrl || undefined}>
          {renderMedia(currentMedia?.kind === 'photo' ? currentMedia : { kind: 'photo', url: activeImage })}
          {mediaItems.length > 1 ? (
            <p className="pw-shop-muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
              {t.galleryZoomHint}
            </p>
          ) : null}
          {mediaItems.length > 1 ? (
            <div className="pw-shop-product-thumbs">
              {mediaItems.map((item, i) => (
                <button
                  key={item.kind === 'photo' ? item.url : 'video'}
                  type="button"
                  className={`pw-shop-product-thumb${i === mediaIndex ? ' is-active' : ''}`}
                  data-pw-el={PW_EL.thumb}
                  onClick={() => {
                    setMediaIndex(i)
                    if (item.kind === 'photo') setActiveImage(item.url)
                  }}
                  aria-label={productName}
                >
                  {item.kind === 'photo' ? (
                    <img src={item.url} alt="" loading="lazy" decoding="async" onError={hideBrokenPdpImage} />
                  ) : (
                    <span style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', background: '#111', color: '#fff', fontSize: 11 }}>▶</span>
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="pw-shop-pdp-info pw-pdp-info-pad" data-pw-region={PW_REGION.pdpInfo} data-nanoai-cover-image={product.imageUrl || undefined}>
          <h1 className="pw-pdp-title" data-pw-el={PW_EL.title}>{productName}</h1>
          <PartnerSiteAffiliateShareBar siteSlug={siteSlug} locale={locale} shareTitle={productName} />
          {brandText ? (
            <p className="pw-pdp-brand" data-pw-pdp-slot="brand">
              {t.pdpBrandLabel}: {brandText}
            </p>
          ) : null}
          <div className="pw-pdp-share-line">
            {sku ? (
              <p className="pw-pdp-sku">
                {t.skuLabel}: <strong>{sku}</strong>
              </p>
            ) : (
              <span />
            )}
            <PartnerSitePdpShare siteSlug={siteSlug} locale={locale} shareTitle={productName} variant="actions" />
          </div>
          <div className="pw-pdp-stats" data-pw-pdp-slot="stats">
            <span>
              <span className="pw-pdp-star">★</span>{' '}
              <strong>{Number.isFinite(catalogRating) ? catalogRating.toFixed(1) : '0.0'}</strong>
            </span>
            <span className="pw-pdp-stats-dot">•</span>
            <span>
              <strong>{catalogReviews}</strong> {t.pdpRatingLabel}
            </span>
            <span className="pw-pdp-stats-dot">•</span>
            <span>
              <strong>{catalogSold}</strong> {t.pdpPurchasesLabel}
            </span>
          </div>

          {saleFace.kind ? (
            <div className="pw-pdp-price-card">
              {saleFace.badge ? (
                <span className={`pw-pdp-sale-pill pw-pdp-sale-pill-${saleFace.kind}${saleFace.promoKind ? ` pw-pdp-sale-pill-${saleFace.promoKind}` : ''}`} data-pw-el={PW_EL.badge}>
                  {saleFace.kind === 'teaser' ? '⏳ ' : saleFace.promoKind === 'flash' ? '⚡ ' : saleFace.promoKind === 'clearance' ? '🏷️ ' : '🔥 '}
                  {saleFace.badge}
                </span>
              ) : null}
              {saleFace.countdownTo && saleFace.promoKind !== 'clearance' ? (
                <div
                  className={`pw-pdp-sale-timer pw-pdp-sale-timer-${saleFace.promoKind === 'flash' ? 'flash' : saleFace.kind}`}
                  data-pw-pdp-slot="sale-timer"
                >
                  <PartnerSiteSaleCountdown
                    countdownTo={saleFace.countdownTo}
                    phase={saleFace.kind}
                    locale={locale}
                    eventLabel={saleFace.eventLabel}
                    promoKind={saleFace.promoKind}
                  />
                </div>
              ) : null}
              <p className="pw-pdp-price-kicker">
                {saleFace.kind === 'teaser'
                  ? saleCopy.currentPrice
                  : partnerSiteSaleProgramName(saleFace, locale)}
              </p>
              <p className="pw-shop-price" data-pw-el={PW_EL.price}>
                {fromPrefix}{formatPartnerSaleMoney(saleFace.displayPrice, locale)}
                {saleFace.kind === 'teaser' && saleFace.expectedPrice != null ? (
                  <span className="pw-price-expected" data-pw-el={PW_EL.comparePrice}>
                    {' '}
                    {partnerSiteSaleExpectedPriceText(
                      partnerSiteSaleProgramName(saleFace, locale),
                      saleFace.expectedPrice,
                      locale
                    )}
                  </span>
                ) : saleFace.comparePrice != null ? (
                  <span className="pw-pdp-compare" data-pw-el={PW_EL.comparePrice}>
                    {saleCopy.listPriceLabel} {formatPartnerSaleMoney(saleFace.comparePrice, locale)}
                  </span>
                ) : null}
              </p>
              {saleFace.savings > 0 ? (
                <p className={`pw-pdp-save pw-price-${saleFace.kind === 'teaser' ? 'teaser' : 'save'}`}>
                  {partnerSiteSaleSaveText(saleFace, locale, { surface: 'detail' })}
                </p>
              ) : null}
              {birthdayBlock}
            </div>
          ) : flashActive && product.salePriceAmount != null ? (
            <div className="pw-pdp-price-card">
              <span className="pw-shop-urgency-badge" data-pw-el={PW_EL.badge}>{t.flashSaleBadge}</span>
              <p className="pw-shop-price" data-pw-el={PW_EL.price}>
                {fromPrefix}{formatPartnerShopMoneyVnd(priced.salePriceAmount ?? product.salePriceAmount ?? 0)}
                {comparePrice != null ? (
                  <span className="pw-pdp-compare" data-pw-el={PW_EL.comparePrice}>
                    {formatPartnerShopMoneyVnd(comparePrice)}
                  </span>
                ) : null}
              </p>
              {savings > 0 ? (
                <p className="pw-pdp-save">{t.pdpSavings.replace('{amount}', formatPartnerShopMoneyVnd(savings))}</p>
              ) : null}
              {birthdayBlock}
            </div>
          ) : product.pricingMode === 'quote_only' ? (
            <div className="pw-pdp-price-card">
              <p className="pw-shop-price" data-pw-el={PW_EL.price} style={{ color: 'var(--pw-buy)' }}>
                {getMachineryPdpCopy(locale).quoteOnlyPrice}
              </p>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--pw-muted)' }}>
                {getMachineryPdpCopy(locale).quoteOnlySub}
              </p>
            </div>
          ) : priceLabel ? (
            <div className="pw-pdp-price-card">
              <p className="pw-shop-price" data-pw-el={PW_EL.price}>
                {fromPrefix}
                {unitPrice != null ? formatPartnerShopMoneyVnd(unitPrice) : priceLabel}
                {product.unitLabel ? (
                  <span style={{ fontSize: '0.62em', fontWeight: 600, color: 'var(--pw-muted)', marginLeft: 4 }}>
                    / {product.unitLabel}
                  </span>
                ) : null}
              </p>
              {birthdayBlock}
            </div>
          ) : product.isClearance !== true && (product.birthdayOfferPercent || 0) > 0 ? (
            <div className="pw-pdp-price-card">
              {birthdayBlock}
            </div>
          ) : null}

          {product.industryKey === 'machinery' ? (
            <div
              dangerouslySetInnerHTML={{
                __html: renderMachineryPdpB2bMetaHtml({
                  locale,
                  siteSlug,
                  customDomain: custom,
                  unitLabel: product.unitLabel,
                  minOrderQty: product.minOrderQty,
                  priceTiers: product.priceTiers,
                  vatMode: product.vatMode,
                  warrantyMonths: product.warrantyMonths,
                  shippingProfile: product.shippingProfile,
                }),
              }}
            />
          ) : null}
          {offerLine ? <PartnerSitePdpOfferLine line={offerLine} /> : null}
          <PartnerSitePdpMerchantFacts facts={merchantFacts} />

          {product.stockQty > 0 && product.stockQty <= LOW_STOCK_URGENCY_THRESHOLD ? (
            <span className="pw-shop-urgency-badge" data-pw-el={PW_EL.badge}>
              {t.lowStockUrgency.replace('{n}', String(product.stockQty))}
            </span>
          ) : null}

          {colorOptions.length ? (
            <div style={{ marginTop: 16 }} data-pw-el={PW_EL.variant} data-pw-pdp-option="color">
              <p style={{ fontWeight: 700, margin: '0 0 8px', fontSize: 14 }}>
                {product.industryKey === 'machinery' ? getMachineryPdpCopy(locale).configVariantLabel : t.colorLabel}
              </p>
              <div className="pw-pdp-pills">
                {colorOptions.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className={`pw-pdp-pill pw-pdp-color${color === c.name ? ' is-active' : ''}`}
                    onClick={() => {
                      setColor(c.name)
                      const page = shopPdpPageSrc(c.img) || c.img || ''
                      const idx = mediaItems.findIndex((item) => item.kind === 'photo' && (item.url === page || item.url === c.img))
                      if (idx >= 0) setMediaIndex(idx)
                      revealPdpGalleryMainImage()
                    }}
                  >
                    {c.img ? (
                      <img
                        src={shopPdpPageSrc(c.img) || c.img}
                        data-pw-full-src={shopPdpDisplaySrc(c.img) || undefined}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={hideBrokenPdpImage}
                      />
                    ) : null}
                    <span className="pw-pdp-color-name">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {sizeOptions.length ? (
            <div style={{ marginTop: 16 }} data-pw-el={PW_EL.variant} data-pw-pdp-option="size">
              <p style={{ fontWeight: 700, margin: '0 0 8px', fontSize: 14 }}>
                {product.industryKey === 'machinery' ? getMachineryPdpCopy(locale).specOptionLabel : t.sizeLabel}
              </p>
              <div className="pw-pdp-pills">
                {sizeOptions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`pw-pdp-pill${size === s ? ' is-active' : ''}`}
                    onClick={() => setSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {sizeGuideKind && product.industryKey !== 'machinery' ? (
                <button
                  type="button"
                  className="pw-shop-btn pw-shop-btn-outline"
                  style={{ marginTop: 8, fontSize: 13 }}
                  data-pw-size-guide-open="1"
                  data-pw-size-guide-kind={sizeGuideKind}
                  onClick={() => setSizeGuideOpen(true)}
                >
                  {t.sizeGuideButton}
                </button>
              ) : null}
            </div>
          ) : null}

          <PartnerSiteSizeGuideModal
            open={sizeGuideOpen && Boolean(sizeGuideKind) && sizeOptions.length > 0}
            onClose={() => setSizeGuideOpen(false)}
            locale={locale}
            siteSlug={siteSlug}
            shopName={null}
            customDomain={custom}
            kind={sizeGuideKind}
            title={t.sizeGuideModalTitle}
            closeLabel={t.sizeGuideClose}
            imageUrl={sizeGuideImageUrl}
          />

          <div style={{ marginTop: 16 }}>
            <p style={{ fontWeight: 700, margin: '0 0 8px', fontSize: 14 }}>{t.pdpQtyBuy}</p>
            {qtyStepper}
          </div>

          <div ref={buyActionsRef} className="pw-pdp-actions pw-pdp-actions-inline">
            {product.pricingMode === 'quote_only' ? (
              <Link
                href={buildPartnerRfqHref({
                  siteSlug,
                  customDomain: custom,
                  inventoryId: product.id,
                  sku: product.sku,
                  productName: product.name,
                })}
                className="pw-shop-btn pw-shop-btn-buy"
                data-pw-el={PW_EL.buy}
                data-pw-rfq-cta="1"
              >
                {getMachineryPdpCopy(locale).requestQuoteBtn}
              </Link>
            ) : (
              <>
                <button type="button" className="pw-shop-btn pw-shop-btn-cart" disabled={busy} onClick={() => onInlinePdpCart(false)} data-pw-el={PW_EL.cardCart} data-pw-add-cart data-pw-pdp-add-cart="1">
                  {t.addToCart}
                </button>
                <button type="button" className="pw-shop-btn pw-shop-btn-buy" disabled={busy} onClick={() => onInlinePdpCart(true)} data-pw-el={PW_EL.buy} data-pw-buy data-pw-pdp-buy-now="1">
                  {t.buyNow}
                </button>
                {product.pricingMode === 'hybrid' || (product.industryKey === 'machinery' && (product.priceTiers?.length || 0) > 0) ? (
                  <Link
                    href={buildPartnerRfqHref({
                      siteSlug,
                      customDomain: custom,
                      inventoryId: product.id,
                      sku: product.sku,
                      productName: product.name,
                    })}
                    className="pw-shop-btn pw-shop-btn-outline"
                    data-pw-el={PW_EL.cta}
                    data-pw-rfq-cta="1"
                  >
                    {getMachineryPdpCopy(locale).requestBulkQuoteBtn}
                  </Link>
                ) : null}
              </>
            )}
            <button type="button" className="pw-shop-btn pw-shop-btn-outline" onClick={() => openConsult(consultCtx)} data-pw-el={PW_EL.cta}>
              {product.industryKey === 'machinery' ? getMachineryPdpCopy(locale).consultEngineerBtn : t.consultChat}
            </button>
            {product.industryKey === 'machinery' ? null : (
              <button type="button" className="pw-shop-btn pw-shop-btn-outline" onClick={() => openTryOn(tryOnCtx)} data-pw-el={PW_EL.cta}>
                {t.tryOnLink}
              </button>
            )}
            <button
              type="button"
              className="pw-shop-btn pw-shop-btn-outline"
              disabled={favoriteBusy}
              onClick={() => void toggleFavorite()}
              aria-pressed={isFavorite}
              data-pw-el={PW_EL.wishlist}
              data-pw-favorite="1"
              data-pw-pdp-favorite="1"
              data-pw-react-fav="1"
              data-inventory-id={product.id}
            >
              {isFavorite ? '♥' : '♡'} {likesCount}
            </button>
          </div>
          {message ? <p style={{ marginTop: 12 }}>{message}</p> : null}
          <PartnerSiteProductReviewsQa
            siteSlug={siteSlug}
            inventoryId={product.id}
            locale={locale}
            productName={productName}
            productImage={product.imageUrl || product.galleryImages?.[0]}
            productPrice={`${fromPrefix}${priceLabel || (unitPrice != null ? formatPartnerShopMoneyVnd(unitPrice) : '')}`}
            catalogReviewsCount={product.reviewsCount}
            catalogRatingScore={product.ratingScore}
            catalogQuestionsCount={product.questionsCount}
          />
        </div>
      </div>

      {pdpStory ? (
        <PartnerSitePdpLadipageBlocks
          part="story"
          story={pdpStory}
          productName={productName}
          imageUrl={product.imageUrl || ''}
          locale={locale}
          onBuy={() => setVariantModalOpen(true)}
        />
      ) : null}
      <section className="pw-shop-product-detail" data-pw-region={PW_REGION.pdpInfo}>
        <div className="pw-pdp-tabs" data-pw-pdp-slot="tabs">
          <div className="pw-pdp-tablist" role="tablist">
            <button
              type="button"
              className={`pw-pdp-tab${pdpTab === 'description' ? ' is-active' : ''}`}
              onClick={() => setPdpTab('description')}
            >
              {t.pdpDescTab}
            </button>
            <button
              type="button"
              className={`pw-pdp-tab${pdpTab === 'specs' ? ' is-active' : ''}`}
              onClick={() => setPdpTab('specs')}
            >
              {t.pdpSpecsTab}
            </button>
          </div>
          {product.attachments && product.attachments.length > 0 ? (
            <div
              dangerouslySetInnerHTML={{
                __html: renderMachineryAttachmentsHtml(product.attachments, locale),
              }}
            />
          ) : null}
          {pdpTab === 'description' ? (
            <div className="pw-pdp-tabpanel pw-pdp-tabpanel-desc" style={{ display: 'block' }}>
              {showDetailDescription && descHtml ? (
                <div>
                  <h2>{t.productDescriptionTitle}</h2>
                  <div
                    className="pw-shop-product-detail-body"
                    data-pw-el={PW_EL.desc}
                    dangerouslySetInnerHTML={{ __html: descHtml }}
                  />
                </div>
              ) : null}
              {detailImageUrls.length > 0 ? (
                <div data-pw-pdp-slot="detail-images">
                  <h2>{t.pdpDetailImagesHeading}</h2>
                  <div className="pw-pdp-detail-photos">
                    {detailImageUrls.map((url) => (
                      <img key={url} src={url} alt={product.name} loading="lazy" decoding="async" onError={hideBrokenPdpImage} />
                    ))}
                  </div>
                </div>
              ) : null}
              {attrGridHtml ? <div dangerouslySetInnerHTML={{ __html: attrGridHtml }} /> : null}
              {materialImageUrl ? (
                <div data-pw-pdp-slot="material">
                  <h2>{t.pdpMaterialImagesTitle}</h2>
                  <div className="pw-shop-detail-grid">
                    <img src={materialImageUrl} alt={product.name} loading="lazy" decoding="async" onError={hideBrokenPdpImage} />
                  </div>
                </div>
              ) : null}
              {realUseImageUrls.length > 0 ? (
                <div data-pw-pdp-slot="real-use">
                  <h2>{t.pdpRealUseImagesTitle}</h2>
                  <div className="pw-shop-detail-grid">
                    {realUseImageUrls.map((url) => (
                      <img key={url} src={url} alt={product.name} loading="lazy" decoding="async" onError={hideBrokenPdpImage} />
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div
              className="pw-pdp-tabpanel pw-pdp-tabpanel-specs"
              style={{ display: 'block' }}
              dangerouslySetInnerHTML={{ __html: specsHtml }}
            />
          )}
        </div>
      </section>

      <PartnerSiteRelatedProducts
        siteSlug={siteSlug}
        locale={locale}
        products={relatedProducts}
        categoryPath={product.categoryPath}
        inventoryId={product.id}
      />

      {lightboxOpen ? (
        <div className="pw-shop-lightbox" onClick={() => setLightboxOpen(false)} role="dialog" aria-modal="true">
          <button
            type="button"
            className="pw-shop-lightbox-close"
            onClick={(e) => {
              e.stopPropagation()
              setLightboxOpen(false)
            }}
            aria-label={t.lightboxClose}
          >
            ×
          </button>
          {photoUrls.length > 1 ? (
            <>
              <button
                type="button"
                className="pw-shop-lightbox-nav pw-shop-lightbox-prev"
                onClick={(e) => {
                  e.stopPropagation()
                  goToMedia(-1)
                }}
                aria-label={t.lightboxPrev}
              >
                ‹
              </button>
              <button
                type="button"
                className="pw-shop-lightbox-nav pw-shop-lightbox-next"
                onClick={(e) => {
                  e.stopPropagation()
                  goToMedia(1)
                }}
                aria-label={t.lightboxNext}
              >
                ›
              </button>
            </>
          ) : null}
          <img
            src={lightboxZoomed ? activeFullImage : activeImage}
            alt={productName}
            decoding="async"
            className={lightboxZoomed ? 'is-zoomed' : ''}
            onError={hideBrokenPdpImage}
            onClick={(e) => {
              e.stopPropagation()
              setLightboxZoomed((z) => !z)
            }}
            onTouchStart={handleGalleryTouchStart}
            onTouchEnd={handleGalleryTouchEnd}
          />
          {photoUrls.length > 1 ? (
            <div className="pw-shop-lightbox-dots" onClick={(e) => e.stopPropagation()}>
              {photoUrls.map((url) => (
                <span key={url} className={url === activeImage ? 'is-active' : ''} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {stickyBar}

      <PartnerSiteProductVariantModal
        open={variantModalOpen}
        locale={locale}
        product={{
          name: productName,
          sku,
          imageUrl: displayImage,
          priceHint: priceLabel,
          priceAmount: product.priceAmount,
          salePriceAmount: product.salePriceAmount,
          saleStartsAt: product.saleStartsAt,
          saleEndsAt: product.saleEndsAt,
          isClearance: product.isClearance,
          siteSale: product.siteSale,
          siteSalePhase: product.siteSalePhase,
          siteSalePercent: product.siteSalePercent,
          siteSaleExpectedPrice: product.siteSaleExpectedPrice,
          stockQty: product.stockQty,
          colors: colorOptions,
          sizes: sizeOptions,
        }}
        initialColor={color}
        initialSize={size}
        initialQty={quantity}
        sizeGuideHref={sizeGuideHref}
        onOpenSizeGuide={sizeOptions.length && sizeGuideKind ? () => setSizeGuideOpen(true) : undefined}
        busy={busy}
        onClose={() => setVariantModalOpen(false)}
        onAddToCart={(pick) => {
          setColor(pick.color)
          setSize(pick.size)
          setQuantity(pick.quantity)
          setVariantModalOpen(false)
          void addLine(false, pick)
        }}
        onBuyNow={(pick) => {
          setColor(pick.color)
          setSize(pick.size)
          setQuantity(pick.quantity)
          setVariantModalOpen(false)
          void addLine(true, pick)
        }}
      />
      <PartnerSiteCartAddedModal
        open={Boolean(cartAdded)}
        item={cartAdded}
        cartHref={partnerSiteCartPath(siteSlug, { customDomain })}
        copy={CART_ADDED_MODAL_COPY[locale]}
        onClose={() => setCartAdded(null)}
      />
    </div>
  )
}
