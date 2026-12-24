import { isReservedMessagingGuestSlug } from '@/lib/messaging/reserved-guest-slugs'

const SITE_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/

const RESERVED_SITE_SLUGS = new Set([
  'site',
  'share',
  'api',
  'dashboard',
  'admin',
  'messaging',
  'hospitality',
  'auth',
  'login',
  'signup',
  'www',
])

export function normalizePartnerWebsiteSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64)
    .replace(/^-+|-+$/g, '')
}

export function validatePartnerWebsiteSlug(slug: string): string | null {
  const s = normalizePartnerWebsiteSlug(slug)
  if (!s || s.length < 2) return 'Slug must be at least 2 characters.'
  if (!SITE_SLUG_RE.test(s)) return 'Slug may only use lowercase letters, numbers, and hyphens.'
  if (RESERVED_SITE_SLUGS.has(s) || isReservedMessagingGuestSlug(s)) return 'This slug is reserved.'
  return null
}

export function partnerWebsitePublicPath(slug: string): string {
  return `/site/${encodeURIComponent(slug)}`
}

const LANDING_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/

export function normalizePartnerLandingSlug(raw: string): string {
  return normalizePartnerWebsiteSlug(raw)
}

export function validatePartnerLandingSlug(slug: string): string | null {
  if (slug.trim().length > 64) return 'Slug must be at most 64 characters.'
  const s = normalizePartnerLandingSlug(slug)
  if (!s || s.length < 2) return 'Slug must be at least 2 characters.'
  if (!LANDING_SLUG_RE.test(s)) return 'Slug may only use lowercase letters, numbers, and hyphens.'
  if (s === 'lp' || s === 'products' || s === 'cart' || s === 'orders') return 'This slug is reserved.'
  return null
}
