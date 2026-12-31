import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { fetchRelatedShopProducts, resolveRelatedProductContext } from '@/lib/partner-website/shop/related-products-pg'
import { readPartnerCustomDomainFromHeaders } from '@/lib/auth/app-request-headers'
import { buildMetadata } from '@/lib/seo'
import { buildPartnerSiteMetadata } from '@/lib/partner-website/shop/partner-site-seo-metadata'
import { inventoryRowToShopProduct, inventoryShopDisplayDescription } from '@/lib/partner-website/shop/inventory-to-shop-product'
import { applyPartnerStorefrontSaleFaces, loadPartnerSiteSaleOverlay } from '@/lib/partner-website/promotions/partner-site-sale-attach'
import { peekSiteVisitorAccountKey } from '@/lib/partner-website/shop/partner-site-personalization'
import { getEmailSessionUser } from '@/lib/auth/email-session-user'
import { fetchGuestAccountEmailByIdPg } from '@/lib/db/messaging-guest-pg'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'
import { partnerSiteTrackingFromPublicRow } from '@/lib/partner-website/shop/partner-site-tracking-from-site'
import { outfitSuggestionsToBind } from '@/lib/partner-website/shop/outfit-products'
import { readSavedPartnerOutfitSuggestions } from '@/lib/partner-website/shop/pdp-outfit-suggestions'
import { liveVisualHomeChromeShellProps } from '@/lib/partner-website/shop/live-visual-home-chrome'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import { resolvePartnerShopProductByKey } from '@/lib/partner-website/shop/resolve-partner-shop-product-by-key'
import { buildPartnerSiteProductKey } from '@/lib/partner-website/shop/partner-site-product-slug'
import {
  partnerSiteItFeatureHref,
  partnerSiteProductPath,
  partnerSiteProductsPath,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { resolvePartnerSiteAbsoluteUrl } from '@/lib/partner-website/shop/partner-site-absolute-url'
import { JsonLd } from '@/components/seo-json-ld'
import {
  fetchPartnerProductRatingSummaryFromPg,
  fetchPartnerProductReviewSnippetsFromPg,
} from '@/lib/db/messaging-partner-reviews-pg'
import {
  fetchCategoryIdsForInventoryFromPg,
  fetchPartnerCategoriesFlatFromPg,
  fetchSizeGuideImageUrlForInventoryFromPg,
} from '@/lib/db/messaging-partner-categories-pg'
import { fetchPartnerPaymentSettingsFromPg } from '@/lib/db/messaging-partner-orders-pg'
import { loadPublishedPdpLadipageStory } from '@/lib/partner-website/shop/load-pdp-ladipage'
import { formatPdpOfferLine } from '@/lib/partner-website/shop/pdp-ladipage-copy'
import { buildPdpLadipageFaqJsonLd } from '@/lib/partner-website/shop/pdp-ladipage-sections'
import { resolvePartnerEffectiveUnitPrice } from '@/lib/partner-website/shop/partner-shop-flash-sale'
import { catalogFeedIsInStock } from '@/lib/messaging/catalog-feed-shared'
import {
  buildPartnerSiteProductJsonLd,
  extractMachineryJsonLdProperties,
  partnerSiteProductMetaDescription,
} from '@/lib/partner-website/shop/partner-site-product-jsonld'
import {
  resolvePartnerCategoryAncestors,
  resolvePartnerCategoryDisplayName,
} from '@/lib/partner-website/category/partner-category-types'
import {
  loadPartnerSiteVisualProductDocument,
  PartnerSiteVisualHtmlScreen,
  readVisualPreviewDevice,
  type PartnerSiteSearchParams,
} from '@/components/partner-website/shop/partner-site-visual-html-screen'
import { PW_PAGE } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import {
  loadPartnerShopLiveBrandTheme,
  partnerShopLiveIconBust,
} from '@/lib/partner-website/promotions/partner-sale-icon-live'
import { pgQuery } from '@/lib/db/pg-query'
import { getMachineryPdpCopy } from '@/lib/partner-website/shop/partner-shop-tier-pricing'
import { formatPartnerShopMoneyVnd } from '@/lib/partner-website/shop/partner-shop-flash-sale'

type Props = {
  params: Promise<{ slug: string; inventoryId: string }>
  searchParams?: PartnerSiteSearchParams
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, inventoryId } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) {
    return buildMetadata({
      title: 'Product',
      description: 'Product',
      path: `/site/${slug}/products/${inventoryId}`,
      noIndex: true,
    })
  }
  const row = await resolvePartnerShopProductByKey(shop.partnerId, inventoryId)
  const product = row ? inventoryRowToShopProduct(shop.site.siteSlug, row) : null
  const canonicalKey = row
    ? buildPartnerSiteProductKey(row.name, row.id)
    : inventoryId
  const description = partnerSiteProductMetaDescription({
    name: product?.name,
    description: row ? inventoryShopDisplayDescription(row) : '',
    siteName: shop.site.title,
  })
  const live = await loadPartnerShopLiveBrandTheme({ partnerId: shop.partnerId, theme: shop.site.theme }).catch(() => null)
  const theme = live?.theme || shop.site.theme
  return buildPartnerSiteMetadata({
    siteSlug: shop.site.siteSlug,
    siteName: shop.site.title,
    title: product ? `${product.name} — ${shop.site.title}` : shop.site.title,
    description: description || shop.site.title,
    path: `/products/${canonicalKey}`,
    image: product?.imageUrl,
    faviconUrl: theme.faviconUrl,
    iconBust: partnerShopLiveIconBust(theme, shop.site.logoUrl),
  })
}

export const dynamic = 'force-dynamic'

export default async function PartnerSiteProductDetailPage({ params, searchParams }: Props) {
  const { slug, inventoryId } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) notFound()

  const [row, device, overlay, accountKey, sessionUser] = await Promise.all([
    resolvePartnerShopProductByKey(shop.partnerId, inventoryId),
    readVisualPreviewDevice(searchParams),
    loadPartnerSiteSaleOverlay(shop.partnerId).catch(() => null),
    peekSiteVisitorAccountKey(),
    getEmailSessionUser(),
  ])
  if (!row) notFound()

  if (shop.industryKey === 'it') {
    const featureHref = partnerSiteItFeatureHref(row.product_url)
    if (featureHref) redirect(featureHref)
  }

  const canonicalKey = buildPartnerSiteProductKey(row.name, row.id)
  if (decodeURIComponent(inventoryId.trim()).toLowerCase() !== canonicalKey.toLowerCase()) {
    const headerStore = headers()
    const onCustomDomain = Boolean(
      readPartnerCustomDomainFromHeaders((name) => headerStore.get(name))
    )
    redirect(
      partnerSiteProductPath(shop.site.siteSlug, row.id, {
        name: row.name,
        customDomain: onCustomDomain,
      })
    )
  }

  const visualDocPromise = loadPartnerSiteVisualProductDocument(shop.site, row.id, device)
  const savedOutfitPromise = readSavedPartnerOutfitSuggestions({
    partnerId: shop.partnerId,
    siteSlug: shop.site.siteSlug,
    inventoryId: row.id,
    locale: shop.site.locale,
  }).catch(() => null)
  const guestEmailPromise = sessionUser?.email?.trim()
    ? Promise.resolve(sessionUser.email.trim().toLowerCase())
    : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(accountKey)
      ? fetchGuestAccountEmailByIdPg(shop.partnerId, accountKey)
          .then((guest) => guest?.emailNormalized ?? null)
          .catch(() => null)
      : Promise.resolve(null)
  const mapped = inventoryRowToShopProduct(shop.site.siteSlug, row, {
    pdp: true,
    industryKey: shop.industryKey,
  })
  if (!mapped) notFound()
  let guestEmail: string | null = null
  const [faced, visualDoc, savedOutfit, ratingSummary, reviewSnippets, paymentSettings] = await Promise.all([
    guestEmailPromise.then((email) => {
      guestEmail = email
      return applyPartnerStorefrontSaleFaces([{ ...mapped, isClearance: row.is_clearance === true }], {
        partnerId: shop.partnerId,
        accountKey,
        linkedUserId: sessionUser?.id ?? null,
        emailNormalized: email,
        overlay,
      })
    }),
    visualDocPromise,
    savedOutfitPromise,
    fetchPartnerProductRatingSummaryFromPg(shop.partnerId, row.id),
    fetchPartnerProductReviewSnippetsFromPg(shop.partnerId, row.id),
    fetchPartnerPaymentSettingsFromPg(shop.partnerId),
  ])
  const product = faced[0]
  if (!product) notFound()
  let outfitBind = outfitSuggestionsToBind(savedOutfit)
  if (shop.industryKey === 'machinery') {
    const compatSkus = product.compatibleSkus ?? []
    if (compatSkus.length > 0) {
      const compatRows = await pgQuery<{
        id: string
        name: string
        sku: string | null
        image_url: string
        price_amount: number | null
        price_hint: string | null
        unit_label: string | null
      }>(
        `select id::text, name, sku, image_url, price_amount, price_hint, unit_label
         from public.messaging_partner_inventory
         where partner_id = $1::uuid and is_active = true and sku = any($2::text[])
         limit 12`,
        [shop.partnerId, compatSkus]
      ).catch(() => [])
      if (compatRows.length > 0) {
        const machCopy = getMachineryPdpCopy(shop.site.locale)
        outfitBind = {
          title: machCopy.compatiblePartsTitle,
          slots: [
            {
              id: 'compatible-parts',
              label: machCopy.compatiblePartsTitle,
              listingHref: partnerSiteProductsPath(shop.site.siteSlug),
              items: compatRows.map((c) => ({
                id: c.id,
                name: c.name,
                imageUrl: c.image_url,
                priceHint:
                  c.price_amount && Number(c.price_amount) > 0
                    ? `${formatPartnerShopMoneyVnd(Number(c.price_amount))}${c.unit_label ? ` / ${c.unit_label}` : ''}`
                    : c.price_hint || '',
                detailPath: partnerSiteProductPath(shop.site.siteSlug, c.id, { name: c.name }),
              })),
            },
          ],
        }
      } else {
        outfitBind = { title: null, slots: [] }
      }
    } else {
      outfitBind = { title: null, slots: [] }
    }
  }
  const inStock = catalogFeedIsInStock({ stock_qty: row.stock_qty ?? null })
  const shippingFeeAmount = paymentSettings ? paymentSettings.shipping_fee_amount : null
  const productUrl = resolvePartnerSiteAbsoluteUrl(shop.site.siteSlug, `/products/${canonicalKey}`)
  const effectivePrice =
    product.pricingMode === 'quote_only'
      ? null
      : resolvePartnerEffectiveUnitPrice({
          priceAmount: product.priceAmount ?? row.price_amount,
          salePriceAmount: product.salePriceAmount ?? row.sale_price_amount ?? null,
          saleStartsAt: product.saleStartsAt ?? row.sale_starts_at ?? null,
          saleEndsAt: product.saleEndsAt ?? row.sale_ends_at ?? null,
        })
  const productJsonLd = buildPartnerSiteProductJsonLd({
    name: product.name,
    description: product.description || inventoryShopDisplayDescription(row),
    images: [product.imageUrl, ...product.galleryImages],
    url: productUrl,
    sku: product.sku,
    mpn: shop.industryKey === 'machinery' ? (product.remarketingId || product.sku) : undefined,
    brandName: (product.brandName || row.brand_name || '').trim(),
    sellerName: shop.site.partnerDisplayName || shop.site.title,
    price: effectivePrice,
    priceCurrency: row.price_currency || 'VND',
    inStock,
    shippingFeeAmount,
    returnPolicyUrl: resolvePartnerSiteAbsoluteUrl(shop.site.siteSlug, '/returns'),
    rating: ratingSummary,
    reviews: reviewSnippets,
    additionalProperties:
      shop.industryKey === 'machinery' ? extractMachineryJsonLdProperties(product.productInfo) : undefined,
  })
  const liveProduct = {
    ...product,
    inStock,
    shippingFeeAmount,
    relatedProducts: [],
    outfitTitle: outfitBind.title,
    outfitSlots: outfitBind.slots,
  }

  if (visualDoc) {
    return (
      <>
        <JsonLd data={productJsonLd} />
        <PartnerSiteVisualHtmlScreen
          site={shop.site}
          html={visualDoc.html}
          device={visualDoc.sourceDevice}
          infoSeo={{ pageKey: 'product_detail' }}
          liveProduct={liveProduct}
        />
      </>
    )
  }

  // React fallback needs the category context to render its initial related
  // products. The visual PDP loads related/outfit grids independently, so do
  // not hold its above-the-fold response on this extra category query.
  const relatedCtx = await resolveRelatedProductContext(shop.partnerId, row.id)
  const relatedProducts = await fetchRelatedShopProducts({
    partnerId: shop.partnerId,
    siteSlug: shop.site.siteSlug,
    excludeId: row.id,
    categoryId: relatedCtx.categoryId,
    limit: 24,
    accountKey,
    linkedUserId: sessionUser?.id ?? null,
    emailNormalized: guestEmail,
    industryKey: shop.industryKey,
  })

  const sizeGuideImageUrl = await fetchSizeGuideImageUrlForInventoryFromPg(shop.partnerId, row.id)
  const productWithGuide = {
    ...product,
    sizeGuideImageUrl,
    categoryId: relatedCtx.categoryId,
    categoryPath: relatedCtx.categoryPath,
  }

  const pdpStory = await loadPublishedPdpLadipageStory(shop.partnerId, row.id).catch(() => null)

  // S0.6 (bổ sung) — BreadcrumbList JSON-LD trên PDP, đối chiếu 188 phát hiện đang thiếu.
  // Dùng danh mục CHÍNH (is_primary) gán cho sản phẩm (W4.2) — nếu SP chưa gán danh mục nào
  // (shop dùng /products phẳng, W4.3) thì bỏ qua, không suy đoán breadcrumb giả.
  const t = getPartnerSiteShopCopy(shop.site.locale)
  const homeUrl = resolvePartnerSiteAbsoluteUrl(shop.site.siteSlug, '/')
  let breadcrumbJsonLd: Record<string, unknown> | null = null
  const categoryLinks = await fetchCategoryIdsForInventoryFromPg(row.id)
  if (categoryLinks && categoryLinks.length > 0) {
    const primaryLink = categoryLinks.find((l) => l.isPrimary) ?? categoryLinks[0]
    const flatCategories = await fetchPartnerCategoriesFlatFromPg(shop.partnerId)
    const primaryCategory = flatCategories?.find((c) => c.id === primaryLink.categoryId) ?? null
    if (primaryCategory && flatCategories) {
      const ancestors = resolvePartnerCategoryAncestors(flatCategories, primaryCategory)
      const chain = [
        ...ancestors.map((a) => ({
          name: resolvePartnerCategoryDisplayName(a, shop.site.locale),
          url: resolvePartnerSiteAbsoluteUrl(shop.site.siteSlug, `/c/${a.path}`),
        })),
        {
          name: resolvePartnerCategoryDisplayName(primaryCategory, shop.site.locale),
          url: resolvePartnerSiteAbsoluteUrl(shop.site.siteSlug, `/c/${primaryCategory.path}`),
        },
      ]
      breadcrumbJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [{ name: t.navHome, url: homeUrl }, ...chain, { name: product.name, url: productUrl }].map(
          (item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })
        ),
      }
    }
  }

  const faqJsonLd = pdpStory ? buildPdpLadipageFaqJsonLd(pdpStory.faq) : null

  const { PartnerSiteShopShell } = await import(
    '@/components/partner-website/shop/partner-site-shop-shell'
  )
  const { PartnerSiteShopProductClient } = await import(
    '@/components/partner-website/shop/partner-site-shop-product-client'
  )
  return (
    <PartnerSiteShopShell
      siteSlug={shop.site.siteSlug}
      partnerSlug={shop.partnerSlug}
      title={shop.site.title}
      logoUrl={shop.site.logoUrl}
      theme={shop.site.theme}
      locale={shop.site.locale}
      chatPath={shop.site.chatPath}
      tracking={partnerSiteTrackingFromPublicRow(shop.site)}
      footerJson={shop.site.footerJson}
      navJson={shop.site.navJson}
      pageKind={PW_PAGE.product}
      {...(await liveVisualHomeChromeShellProps(shop.site, device))}
    >
      <JsonLd data={productJsonLd} />
      {breadcrumbJsonLd ? <JsonLd data={breadcrumbJsonLd} /> : null}
      {faqJsonLd ? <JsonLd data={faqJsonLd} /> : null}
      <PartnerSiteShopProductClient
        siteSlug={shop.site.siteSlug}
        partnerSlug={shop.partnerSlug}
        locale={shop.site.locale}
        product={productWithGuide}
        relatedProducts={relatedProducts}
        ratingSummary={ratingSummary}
        shippingFreeThreshold={paymentSettings?.shipping_free_threshold_amount ?? null}
        pdpStory={pdpStory}
        inStock={inStock}
        shippingFeeAmount={shippingFeeAmount}
        offerLine={
          paymentSettings
            ? formatPdpOfferLine({
                locale: shop.site.locale,
                depositMode: paymentSettings.default_deposit_mode,
                depositPercent: paymentSettings.default_deposit_percent,
                depositAmount: paymentSettings.default_deposit_amount,
                shippingFeeAmount: paymentSettings.shipping_fee_amount,
                includeDeposit: false,
              })
            : null
        }
      />
    </PartnerSiteShopShell>
  )
}
