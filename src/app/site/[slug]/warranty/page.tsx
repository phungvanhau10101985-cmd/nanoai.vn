import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { buildPartnerSiteMetadata } from '@/lib/partner-website/shop/partner-site-seo-metadata'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'
import { partnerSiteTrackingFromPublicRow } from '@/lib/partner-website/shop/partner-site-tracking-from-site'
import { liveVisualHomeChromeShellProps } from '@/lib/partner-website/shop/live-visual-home-chrome'
import { PartnerSiteShopShell } from '@/components/partner-website/shop/partner-site-shop-shell'
import { PartnerSiteWarrantyClient } from '@/components/partner-website/shop/partner-site-warranty-client'
import { readVisualPreviewDevice, type PartnerSiteSearchParams } from '@/components/partner-website/shop/partner-site-visual-html-screen'
import { PW_PAGE } from '@/lib/partner-website/visual-editor/pw-ui-contract'

type Props = {
  params: Promise<{ slug: string }>
  searchParams?: PartnerSiteSearchParams
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return { title: 'Warranty' }
  return buildPartnerSiteMetadata({
    siteSlug: shop.site.siteSlug,
    siteName: shop.site.title,
    title: `Bảo hành Điện tử & Kỹ thuật — ${shop.site.title}`,
    description: shop.site.partnerDisplayName,
    path: '/warranty',
  })
}

export const dynamic = 'force-dynamic'

export default async function PartnerSiteWarrantyPage({ params, searchParams }: Props) {
  const { slug } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) notFound()
  const sp = (await searchParams) ?? {}
  const device = await readVisualPreviewDevice(searchParams)
  const initialQuery =
    typeof sp.q === 'string'
      ? sp.q.trim()
      : typeof sp.serial === 'string'
        ? sp.serial.trim()
        : ''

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
      <PartnerSiteWarrantyClient
        siteSlug={shop.site.siteSlug}
        locale={shop.site.locale}
        initialQuery={initialQuery}
        businessProfile={shop.businessProfile}
      />
    </PartnerSiteShopShell>
  )
}
