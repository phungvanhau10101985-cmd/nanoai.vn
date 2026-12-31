import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { fetchMessagingPartnerContactChannelsFromPg } from '@/lib/db/messaging-partners-pg'
import { fetchPartnerQuotationByTokenFromPg } from '@/lib/db/messaging-partner-quotations-pg'
import { normalizePartnerSiteContactChannels } from '@/lib/partner-website/shop/partner-site-contact-channels'
import { buildPartnerSiteMetadata } from '@/lib/partner-website/shop/partner-site-seo-metadata'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'
import { partnerSiteTrackingFromPublicRow } from '@/lib/partner-website/shop/partner-site-tracking-from-site'
import { liveVisualHomeChromeShellProps } from '@/lib/partner-website/shop/live-visual-home-chrome'
import { PartnerSiteShopShell } from '@/components/partner-website/shop/partner-site-shop-shell'
import { PartnerSiteQuotationViewClient } from '@/components/partner-website/shop/partner-site-quotation-view-client'
import { readVisualPreviewDevice, type PartnerSiteSearchParams } from '@/components/partner-website/shop/partner-site-visual-html-screen'
import { PW_PAGE } from '@/lib/partner-website/visual-editor/pw-ui-contract'

type Props = {
  params: Promise<{ slug: string; token: string }>
  searchParams?: PartnerSiteSearchParams
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, token } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return { title: 'Quotation', robots: { index: false } }
  const quote = await fetchPartnerQuotationByTokenFromPg(shop.partnerId, token)
  return buildPartnerSiteMetadata({
    siteSlug: shop.site.siteSlug,
    siteName: shop.site.title,
    title: quote ? `Báo giá ${quote.quoteNumber} — ${shop.site.title}` : shop.site.title,
    description: shop.site.partnerDisplayName,
    path: `/quote/${token}`,
    noIndex: true,
  })
}

export const dynamic = 'force-dynamic'

export default async function PartnerSiteQuotationViewPage({ params, searchParams }: Props) {
  const { slug, token } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) notFound()
  const [quotation, contactRaw, device] = await Promise.all([
    fetchPartnerQuotationByTokenFromPg(shop.partnerId, token),
    fetchMessagingPartnerContactChannelsFromPg(shop.partnerId).catch(() => null),
    readVisualPreviewDevice(searchParams),
  ])
  if (!quotation) notFound()
  const phone = contactRaw ? normalizePartnerSiteContactChannels(contactRaw).phone || null : null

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
      pageKind={PW_PAGE.info}
      {...(await liveVisualHomeChromeShellProps(shop.site, device))}
    >
      <PartnerSiteQuotationViewClient
        siteSlug={shop.site.siteSlug}
        shopName={shop.site.partnerDisplayName || shop.site.title}
        shopLogoUrl={shop.site.logoUrl}
        shopPhone={shop.businessProfile.hotlineSales || phone}
        businessProfile={shop.businessProfile}
        locale={shop.site.locale}
        quotation={quotation}
      />
    </PartnerSiteShopShell>
  )
}
