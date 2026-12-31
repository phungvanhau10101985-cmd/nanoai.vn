import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { pgQueryOne } from '@/lib/db/pg-query'
import { buildPartnerSiteMetadata } from '@/lib/partner-website/shop/partner-site-seo-metadata'
import { loadPartnerSiteShopContext } from '@/lib/partner-website/shop/load-partner-site-shop-context'
import { loadSiteCartLinesForRequest } from '@/lib/partner-website/shop/load-site-cart-lines'
import { partnerSiteTrackingFromPublicRow } from '@/lib/partner-website/shop/partner-site-tracking-from-site'
import { liveVisualHomeChromeShellProps } from '@/lib/partner-website/shop/live-visual-home-chrome'
import { PartnerSiteShopShell } from '@/components/partner-website/shop/partner-site-shop-shell'
import {
  PartnerSiteRfqClient,
  type RfqInitialLine,
} from '@/components/partner-website/shop/partner-site-rfq-client'
import { readVisualPreviewDevice, type PartnerSiteSearchParams } from '@/components/partner-website/shop/partner-site-visual-html-screen'
import { PW_PAGE } from '@/lib/partner-website/visual-editor/pw-ui-contract'

type Props = {
  params: Promise<{ slug: string }>
  searchParams?: PartnerSiteSearchParams
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) return { title: 'RFQ' }
  return buildPartnerSiteMetadata({
    siteSlug: shop.site.siteSlug,
    siteName: shop.site.title,
    title: `Yêu cầu Báo giá (RFQ) — ${shop.site.title}`,
    description: shop.site.partnerDisplayName,
    path: '/rfq',
  })
}

export const dynamic = 'force-dynamic'

export default async function PartnerSiteRfqPage({ params, searchParams }: Props) {
  const { slug } = await params
  const shop = await loadPartnerSiteShopContext(slug)
  if (!shop) notFound()
  const sp = (await searchParams) ?? {}
  const device = await readVisualPreviewDevice(searchParams)

  const fromCart = String(sp.from ?? '') === 'cart'
  const inventoryId = typeof sp.inventoryId === 'string' ? sp.inventoryId.trim() : ''
  const skuParam = typeof sp.sku === 'string' ? sp.sku.trim() : ''
  const nameParam = typeof sp.name === 'string' ? sp.name.trim() : ''

  const initialLines: RfqInitialLine[] = []
  let initialSource: 'pdp_rfq' | 'cart_rfq' | 'storefront_rfq' = 'storefront_rfq'

  if (fromCart) {
    initialSource = 'cart_rfq'
    const cartLines = await loadSiteCartLinesForRequest(shop.partnerId)
    for (const item of cartLines ?? []) {
      initialLines.push({
        inventoryId: item.card.inventory_id ?? null,
        sku: item.card.sku || '',
        productName: [item.card.name, item.color, item.size].filter(Boolean).join(' — '),
        unitLabel: 'Cái',
        quantity: item.quantity,
        imageUrl: item.card.image_url,
      })
    }
  } else if (inventoryId || skuParam || nameParam) {
    initialSource = 'pdp_rfq'
    const row = inventoryId
      ? await pgQueryOne<{
          id: string
          name: string
          sku: string | null
          unit_label: string | null
          image_url: string
        }>(
          `select id::text, name, sku, unit_label, image_url
           from public.messaging_partner_inventory
           where partner_id = $1::uuid and id::text = $2 limit 1`,
          [shop.partnerId, inventoryId]
        ).catch(() => null)
      : null
    initialLines.push({
      inventoryId: row?.id ?? (inventoryId || null),
      sku: row?.sku || skuParam,
      productName: row?.name || nameParam || 'Thiết bị yêu cầu báo giá',
      unitLabel: row?.unit_label || 'Bộ',
      quantity: 1,
      imageUrl: row?.image_url || '',
    })
  }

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
      <PartnerSiteRfqClient
        siteSlug={shop.site.siteSlug}
        locale={shop.site.locale}
        initialLines={initialLines}
        initialSource={initialSource}
        businessProfile={shop.businessProfile}
      />
    </PartnerSiteShopShell>
  )
}
