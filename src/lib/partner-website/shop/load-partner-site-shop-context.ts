import { cache } from 'react'
import { withSiteMetaCache } from '@/lib/cache/partner-shop-cache'
import { fetchPartnerSiteBusinessProfileFromPg } from '@/lib/db/partner-site-business-profile-pg'
import { fetchPublishedPartnerWebsiteBySlugPg } from '@/lib/db/messaging-partner-websites-pg'
import { fetchPartnerCapabilitiesForPartnerFromPg } from '@/lib/db/messaging-partners-pg'
import { resolveActiveMessagingPartnerBySlug } from '@/lib/messaging/resolve-active-messaging-partner'
import { extractPartnerWebsiteThemeFromProject } from '@/lib/partner-website/extract-theme-from-project'
import {
  normalizePartnerCapabilities,
  type PartnerCapabilities,
} from '@/lib/partner-website/partner-capabilities'
import {
  createEmptyPartnerSiteBusinessProfile,
  type PartnerSiteBusinessProfile,
} from '@/lib/partner-website/shop/partner-site-business-profile'
import type { PartnerWebsitePublicRow } from '@/lib/partner-website/partner-website-types'

export type PartnerSiteShopContext = {
  site: PartnerWebsitePublicRow
  partnerId: string
  partnerSlug: string
  industryKey: 'fashion' | 'hotel' | 'food' | 'machinery' | 'it' | 'other' | null
  capabilities: PartnerCapabilities
  businessProfile: PartnerSiteBusinessProfile
}

async function loadPartnerSiteShopContextUncached(siteSlug: string): Promise<PartnerSiteShopContext | null> {
  const slug = siteSlug.trim().toLowerCase()
  if (!slug) return null
  // Draft sites must resolve too: studio preview + catalog/cart hooks run before Publish.
  // APIs only need partnerId + theme_json — never pull the whole project_files_json blob.
  const site = await fetchPublishedPartnerWebsiteBySlugPg(slug, {
    allowDraft: true,
    projectFiles: 'none',
  })
  if (!site) return null
  const partner = await resolveActiveMessagingPartnerBySlug(site.partnerSlug)
  if (!partner) return null
  const [capabilities, loadedBusinessProfile] = await Promise.all([
    fetchPartnerCapabilitiesForPartnerFromPg(partner.id, partner.industry_key),
    fetchPartnerSiteBusinessProfileFromPg(partner.id).catch(() => null),
  ])
  const businessProfile =
    loadedBusinessProfile?.profile ??
    site.theme.businessProfile ??
    createEmptyPartnerSiteBusinessProfile(partner.industry_key ?? null)
  // W2.6 — template mode: theme_json là nguồn sự thật (color picker). Project CSS chỉ
  // bổ sung field thiếu; tránh shell bị kẹt màu cũ trong css/main.css.
  const fromCss = extractPartnerWebsiteThemeFromProject(site.project, site.theme)
  const theme =
    site.renderMode === 'template'
      ? {
          ...fromCss,
          ...site.theme,
          logoUrl: site.logoUrl ?? site.theme.logoUrl ?? fromCss.logoUrl ?? null,
          faviconUrl: site.theme.faviconUrl ?? fromCss.faviconUrl ?? null,
          pwaIconUrl: site.theme.pwaIconUrl ?? fromCss.pwaIconUrl ?? null,
          businessProfile,
        }
      : {
          ...fromCss,
          logoUrl: site.logoUrl ?? fromCss.logoUrl ?? null,
          faviconUrl: site.theme.faviconUrl ?? fromCss.faviconUrl ?? null,
          pwaIconUrl: site.theme.pwaIconUrl ?? fromCss.pwaIconUrl ?? null,
          businessProfile,
        }
  return {
    site: {
      ...site,
      theme,
    },
    partnerId: partner.id,
    partnerSlug: site.partnerSlug,
    industryKey: partner.industry_key ?? null,
    capabilities,
    businessProfile,
  }
}

const loadPartnerSiteShopContextCached = cache(loadPartnerSiteShopContextUncached)

export function loadPartnerSiteShopContext(siteSlug: string): Promise<PartnerSiteShopContext | null> {
  const slug = siteSlug.trim().toLowerCase()
  if (!slug) return Promise.resolve(null)
  return withSiteMetaCache({
    slug,
    suffix: 'shop-context',
    load: () => loadPartnerSiteShopContextCached(slug),
  })
}

export async function loadPartnerSiteCapabilities(siteSlug: string): Promise<PartnerCapabilities | null> {
  const ctx = await loadPartnerSiteShopContext(siteSlug)
  return ctx?.capabilities ?? null
}

/** Safe parse when only raw JSON + industry is available (no PG round-trip). */
export function partnerSiteCapabilitiesFromJson(
  raw: unknown,
  industryKey: 'fashion' | 'hotel' | 'food' | 'machinery' | 'it' | 'other' | null
): PartnerCapabilities {
  return normalizePartnerCapabilities(raw, industryKey)
}
