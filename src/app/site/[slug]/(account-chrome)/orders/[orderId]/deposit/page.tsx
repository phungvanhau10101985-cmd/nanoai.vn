import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { buildMetadata } from '@/lib/seo'
import { loadGuestOrderPageForCookies } from '@/lib/messaging/load-guest-order-page'
import { buildPartnerSiteGuestOrderBootScript } from '@/lib/partner-website/shop/partner-site-guest-order-page-boot'
import { buildPartnerSiteMetadata } from '@/lib/partner-website/shop/partner-site-seo-metadata'
import { fetchMessagingPartnerContactChannelsBySiteSlugFromPg } from '@/lib/db/messaging-partners-pg'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'
import { resolvePartnerShopZaloClickUrl } from '@/lib/partner-website/shop/partner-shop-chat-widgets'
import { PartnerSiteShopDepositClient } from '@/components/partner-website/shop/partner-site-shop-deposit-client'

type Props = {
  params: Promise<{ slug: string; orderId: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, orderId } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) {
    return buildMetadata({
      title: 'Deposit',
      description: 'Deposit',
      path: `/site/${slug}/orders/${orderId}/deposit`,
      noIndex: true,
    })
  }
  return buildPartnerSiteMetadata({
    siteSlug: shop.site.siteSlug,
    siteName: shop.site.title,
    title: `${shop.site.title} — Deposit`,
    description: shop.site.partnerDisplayName,
    path: `/orders/${encodeURIComponent(orderId)}/deposit`,
    noIndex: true,
  })
}

export const dynamic = 'force-dynamic'

export default async function PartnerSiteOrderDepositPage({ params }: Props) {
  const { slug, orderId } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) notFound()
  const id = String(orderId ?? '').trim()
  if (!id) notFound()
  const [initial, channels] = await Promise.all([
    loadGuestOrderPageForCookies(shop.partnerSlug, id),
    fetchMessagingPartnerContactChannelsBySiteSlugFromPg(shop.site.siteSlug),
  ])
  const zaloUrl = resolvePartnerShopZaloClickUrl({
    zaloOpen: shop.site.zaloOpen,
    zaloPersonalUrl: shop.site.zaloPersonalUrl,
    zaloOaId: shop.site.zaloOaId,
    contactZaloUrl: channels?.contact_zalo_url,
  })

  return (
    <>
      {!initial ? (
        <script
          dangerouslySetInnerHTML={{
            __html: buildPartnerSiteGuestOrderBootScript(shop.partnerSlug, id),
          }}
        />
      ) : null}
      <PartnerSiteShopDepositClient
        siteSlug={shop.site.siteSlug}
        partnerSlug={shop.partnerSlug}
        locale={shop.site.locale}
        orderId={id}
        shopTitle={shop.site.title}
        shopName={initial?.partner_display_name || shop.site.partnerDisplayName || shop.site.title}
        initialOrder={initial?.order ?? null}
        initialPaymentDisplay={initial?.payment_display ?? null}
        initialShopPercent={initial?.default_deposit_percent}
        initialMerchantId={initial?.google_customer_reviews_merchant_id ?? null}
        initialSiblings={initial?.sibling_orders ?? []}
        initialShipmentEvents={initial?.shipment_events ?? []}
        initialCatalogItems={initial?.catalog_items ?? []}
        zaloUrl={zaloUrl}
      />
    </>
  )
}
