/**
 * Pure URL detector (browser-safe, zero Node imports) for Sapo.vn / Bizweb data feed links.
 * Supports:
 * - Storefront JSON feeds: https://<shop>/products.json, https://<shop>/collections/all/products.json
 * - XML/RSS/Atom feeds: Google Products Feed / Facebook Product Feed (incl. *.sapoapps.vn)
 */

const EXCLUDED_REST_HOSTS = new Set([
  '188.com.vn',
  'www.188.com.vn',
  'vp8.vn',
  'www.vp8.vn',
])

const FEED_QUERY_OR_PATH_RE = /google-?shopping|google-?feed|facebook-?feed|sapo-?feed|product-?feed/i

export function isSapoFeedCatalogUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl ?? '').trim()
  if (!trimmed) return false
  let u: URL
  try {
    u = new URL(trimmed)
  } catch {
    return false
  }
  if (u.protocol !== 'https:') return false
  const host = u.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost')) return false
  if (/^127\./.test(host) || host === '0.0.0.0') return false
  if (/^10\./.test(host)) return false
  if (/^192\.168\./.test(host)) return false
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return false
  if (EXCLUDED_REST_HOSTS.has(host)) return false

  const pathLower = u.pathname.toLowerCase()
  if (pathLower.includes('/api/v1/products')) return false

  if (pathLower.endsWith('/products.json')) return true
  if (/\.(xml|rss|atom)$/.test(pathLower)) return true
  if (host.endsWith('.sapoapps.vn') || host.endsWith('.mysapo.net')) return true
  if (FEED_QUERY_OR_PATH_RE.test(pathLower) || FEED_QUERY_OR_PATH_RE.test(u.search)) return true

  return false
}
