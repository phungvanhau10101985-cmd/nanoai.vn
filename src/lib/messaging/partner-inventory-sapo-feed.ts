/**
 * Sapo.vn / Bizweb data feed connector for NanoAI external catalog sync.
 * Supports:
 * 1) Storefront JSON feed: https://<shop>/products.json (and /collections/<slug>/products.json)
 * 2) XML RSS 2.0 / Atom product feed (Google Products Feed / Facebook Product Feed)
 *
 * Outputs normalized external product objects compatible with DEFAULT_188_INVENTORY_FIELD_MAPPING
 * and catalogFieldsFromExternalProduct without altering existing 188/vp8 REST sync behavior.
 */

import { readSafeOutboundBuffer, safeOutboundFetch } from '@/lib/security/safe-outbound-url'
import { isSapoFeedCatalogUrl } from '@/lib/messaging/partner-inventory-sapo-feed-url'

export { isSapoFeedCatalogUrl }

const SAPO_FEED_MAX_BYTES = 40 * 1024 * 1024
const SAPO_JSON_PAGE_LIMIT = 250
const DEFAULT_FETCH_TIMEOUT_MS = 45_000
const DEFAULT_JOB_TIMEOUT_MS = 540_000
const DEFAULT_MAX_PRODUCTS = 50_000

function assertPublicHttpsFeedUrl(urlStr: string): URL | null {
  let u: URL
  try {
    u = new URL(urlStr.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost')) return null
  if (/^127\./.test(host) || host === '0.0.0.0') return null
  if (/^10\./.test(host)) return null
  if (/^192\.168\./.test(host)) return null
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return null
  return u
}

export function normalizeSapoFeedUrl(rawUrl: string): URL | null {
  const u = assertPublicHttpsFeedUrl(rawUrl)
  if (!u) return null
  const host = u.hostname.toLowerCase()
  if (host.endsWith('.mysapo.net') && (u.pathname === '' || u.pathname === '/')) {
    u.pathname = '/products.json'
  }
  return u
}

function normUrl(raw: unknown, origin: string): string {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  if (s.startsWith('//')) return `https:${s}`
  if (/^https?:\/\//i.test(s)) return s
  if (s.startsWith('/') && origin) {
    try {
      return new URL(s, origin).toString()
    } catch {
      return ''
    }
  }
  return ''
}

function toFiniteNumber(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string') {
    const cleaned = raw.trim()
    if (!cleaned) return 0
    // Handle VND strings like "390000 VND", "390,000 VND", "390.000₫", "390000.00"
    const noCurrency = cleaned.replace(/[A-Za-z₫đĐ\s]/g, '')
    if (/^\d{1,3}(\.\d{3})+$/.test(noCurrency)) {
      const n = Number(noCurrency.replace(/\./g, ''))
      return Number.isFinite(n) ? n : 0
    }
    if (/^\d{1,3}(,\d{3})+$/.test(noCurrency)) {
      const n = Number(noCurrency.replace(/,/g, ''))
      return Number.isFinite(n) ? n : 0
    }
    const stripped = noCurrency.replace(/,/g, '')
    const n = Number(stripped)
    return Number.isFinite(n) ? n : 0
  }
  return 0
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const cp = parseInt(hex, 16)
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : ''
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const cp = parseInt(dec, 10)
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : ''
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function extractXmlTagValues(block: string, tagNames: string[]): string[] {
  const out: string[] = []
  for (const tag of tagNames) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'gi')
    let match: RegExpExecArray | null
    while ((match = re.exec(block)) !== null) {
      const val = decodeXmlEntities(match[1] ?? '').trim()
      if (val) out.push(val)
    }
  }
  return out
}

function extractFirstXmlTagValue(block: string, tagNames: string[]): string {
  for (const tag of tagNames) {
    const vals = extractXmlTagValues(block, [tag])
    if (vals.length > 0) return vals[0]
  }
  return ''
}

function extractAtomLinkHref(block: string): string {
  const re = /<link\b([^>]*?)\/?>/gi
  let match: RegExpExecArray | null
  let fallback = ''
  while ((match = re.exec(block)) !== null) {
    const attrs = match[1] ?? ''
    const hrefMatch = /\bhref=["']([^"']+)["']/i.exec(attrs)
    if (!hrefMatch) continue
    const href = decodeXmlEntities(hrefMatch[1]).trim()
    if (!href) continue
    if (/\brel=["']alternate["']/i.test(attrs) || !/\brel=/i.test(attrs)) return href
    if (!fallback) fallback = href
  }
  return fallback
}

const COLOR_OPT_RE = /màu|mau|color|colour|phân loại/i
const SIZE_OPT_RE = /size|kích\s*thước|kích\s*cỡ|cỡ|kich\s*thuoc/i

type NormalizedColor = { name: string; img: string; price?: number; sku?: string }

function imageSrcOf(raw: unknown, origin: string): string {
  if (!raw) return ''
  if (typeof raw === 'string') return normUrl(raw, origin)
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>
    return normUrl(o.src ?? o.url ?? o.img, origin)
  }
  return ''
}

export function mapSapoJsonProductToExternalProduct(
  raw: unknown,
  origin: string
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const p = raw as Record<string, unknown>
  const idRaw = p.id != null ? String(p.id).trim() : ''
  const name = String(p.name ?? p.title ?? '').trim()
  if (!idRaw || !name) return null

  const alias = String(p.alias ?? p.handle ?? '').trim()
  const rawUrl = String(p.url ?? '').trim()
  const fullUrl =
    normUrl(rawUrl, origin) || (alias && origin ? normUrl(`/products/${alias}`, origin) : '')

  const mainImage = imageSrcOf(p.featured_image ?? p.image, origin)
  const imageUrls: string[] = []
  const pushImg = (url: string) => {
    if (url && !imageUrls.includes(url)) imageUrls.push(url)
  }
  pushImg(mainImage)
  if (Array.isArray(p.images)) {
    for (const img of p.images) pushImg(imageSrcOf(img, origin))
  }

  const options = Array.isArray(p.options)
    ? p.options.map((o) =>
        o && typeof o === 'object' && !Array.isArray(o)
          ? String((o as Record<string, unknown>).name ?? '').trim()
          : String(o ?? '').trim()
      )
    : []

  let colorIdx = options.findIndex((o) => COLOR_OPT_RE.test(o))
  let sizeIdx = options.findIndex((o) => SIZE_OPT_RE.test(o))
  if (colorIdx === -1 && sizeIdx === -1) {
    if (options.length >= 2) {
      colorIdx = 0
      sizeIdx = 1
    } else if (options.length === 1) {
      colorIdx = 0
    }
  } else if (colorIdx === -1 && options.length >= 2) {
    colorIdx = sizeIdx === 0 ? 1 : 0
  } else if (sizeIdx === -1 && options.length >= 2) {
    sizeIdx = colorIdx === 0 ? 1 : 0
  }

  const variants = Array.isArray(p.variants) ? p.variants : []
  const colorsByName = new Map<string, NormalizedColor>()
  const sizes: string[] = []
  const variantSkus: string[] = []
  let firstVariantSku = ''
  let qtySum = 0
  let anyVariantAvailable = false
  let minVariantPrice = Number.POSITIVE_INFINITY
  let maxVariantPrice = 0

  for (const rawV of variants) {
    if (!rawV || typeof rawV !== 'object' || Array.isArray(rawV)) continue
    const v = rawV as Record<string, unknown>
    const vSku = String(v.sku ?? '').trim()
    if (vSku) {
      if (!firstVariantSku) firstVariantSku = vSku
      if (!variantSkus.includes(vSku)) variantSkus.push(vSku)
    }
    const vQty = Number(v.inventory_quantity)
    if (Number.isFinite(vQty) && vQty > 0) qtySum += Math.floor(vQty)
    if (v.available === true) anyVariantAvailable = true

    const vPrice = toFiniteNumber(v.price)
    if (vPrice > 0) {
      if (vPrice < minVariantPrice) minVariantPrice = vPrice
      if (vPrice > maxVariantPrice) maxVariantPrice = vPrice
    }

    const vOpts = Array.isArray(v.options)
      ? v.options.map((x) => String(x ?? '').trim())
      : [v.option1, v.option2, v.option3]
          .filter((x) => x != null && String(x).trim() !== '')
          .map((x) => String(x).trim())

    const vImg = imageSrcOf(v.featured_image, origin) || mainImage
    if (vImg) pushImg(vImg)

    if (colorIdx >= 0 && vOpts[colorIdx]) {
      const cName = vOpts[colorIdx]
      if (!colorsByName.has(cName)) {
        const entry: NormalizedColor = { name: cName, img: vImg }
        if (vPrice > 0) entry.price = Math.round(vPrice)
        if (vSku) entry.sku = vSku
        colorsByName.set(cName, entry)
      }
    }
    if (sizeIdx >= 0 && vOpts[sizeIdx]) {
      const sName = vOpts[sizeIdx]
      if (!sizes.includes(sName)) sizes.push(sName)
    }
  }

  const productAvailable = p.available !== false && (variants.length === 0 || anyVariantAvailable || p.available === true)
  const available = qtySum > 0 ? qtySum : productAvailable ? 100 : 0

  const basePrice = toFiniteNumber(p.price ?? p.price_min)
  const resolvedPrice =
    basePrice > 0
      ? Math.round(basePrice)
      : Number.isFinite(minVariantPrice)
        ? Math.round(minVariantPrice)
        : 0

  const code = firstVariantSku || alias || idRaw
  const vendor = String(p.vendor ?? '').trim()
  const productType = String(p.product_type ?? '').trim()
  const rawSummary = String(p.summary ?? p.content ?? p.description ?? '').trim()
  const cleanSummary = rawSummary ? stripHtml(rawSummary).slice(0, 1500) : ''

  const productInfo: Record<string, unknown> = {
    source: 'sapo_feed',
    sku: code,
  }
  if (variantSkus.length > 0) productInfo.variant_skus = variantSkus.slice(0, 60)
  if (vendor) productInfo.vendor = vendor
  if (cleanSummary) productInfo.summary = cleanSummary

  const out: Record<string, unknown> = {
    product_id: idRaw,
    id: idRaw,
    code,
    sku: code,
    name: name.slice(0, 500),
    price: resolvedPrice,
    available,
    sizes,
    colors: Array.from(colorsByName.values()),
    main_image: mainImage || imageUrls[0] || '',
    images: imageUrls,
    slug: fullUrl,
    link_default: fullUrl,
    product_url: fullUrl,
    brand_name: vendor,
    category: productType,
    product_info: productInfo,
    is_active: true,
    is_deleted: false,
  }

  if (Number.isFinite(minVariantPrice) && maxVariantPrice > minVariantPrice) {
    out.pro_lower_price = String(Math.round(minVariantPrice))
    out.pro_high_price = String(Math.round(maxVariantPrice))
  }

  return out
}

type XmlGroupAccum = {
  id: string
  name: string
  description: string
  url: string
  mainImage: string
  images: string[]
  price: number
  available: boolean
  brand: string
  category: string
  colors: Map<string, NormalizedColor>
  sizes: string[]
  skus: string[]
  firstSku: string
}

function isXmlOutOfStock(rawAvailability: string): boolean {
  const s = rawAvailability.trim().toLowerCase()
  return s === 'out of stock' || s === 'out_of_stock' || s === 'discontinued'
}

export function parseSapoXmlFeedToExternalProducts(
  xmlText: string,
  origin: string
): Record<string, unknown>[] {
  const text = String(xmlText ?? '')
  if (!text.trim()) return []

  const blocks: string[] = []
  const itemRe = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi
  let match: RegExpExecArray | null
  while ((match = itemRe.exec(text)) !== null) {
    blocks.push(match[2] ?? '')
  }
  if (blocks.length === 0) return []

  const groups = new Map<string, XmlGroupAccum>()
  const order: string[] = []

  for (const block of blocks) {
    const rawId = extractFirstXmlTagValue(block, ['g:id', 'id'])
    const groupId = extractFirstXmlTagValue(block, ['g:item_group_id', 'item_group_id'])
    const name = extractFirstXmlTagValue(block, ['g:title', 'title'])
    if (!name && !rawId) continue

    const descRaw = extractFirstXmlTagValue(block, ['g:description', 'description', 'summary', 'content'])
    const description = descRaw ? stripHtml(descRaw).slice(0, 1500) : ''

    const linkVal =
      extractFirstXmlTagValue(block, ['g:link', 'link']) || extractAtomLinkHref(block)
    const fullUrl = normUrl(linkVal, origin)

    const mainImg = normUrl(
      extractFirstXmlTagValue(block, ['g:image_link', 'image_link']),
      origin
    )
    const addlImgs = extractXmlTagValues(block, ['g:additional_image_link', 'additional_image_link'])
      .map((u) => normUrl(u, origin))
      .filter(Boolean)

    const salePrice = toFiniteNumber(extractFirstXmlTagValue(block, ['g:sale_price', 'sale_price']))
    const regularPrice = toFiniteNumber(extractFirstXmlTagValue(block, ['g:price', 'price']))
    const price = salePrice > 0 ? Math.round(salePrice) : Math.round(regularPrice)

    const availabilityRaw = extractFirstXmlTagValue(block, ['g:availability', 'availability'])
    const inStock = !isXmlOutOfStock(availabilityRaw)

    const brand = extractFirstXmlTagValue(block, ['g:brand', 'brand'])
    const category = extractFirstXmlTagValue(block, ['g:product_type', 'product_type'])
    const color = extractFirstXmlTagValue(block, ['g:color', 'color'])
    const size = extractFirstXmlTagValue(block, ['g:size', 'size'])
    const sku = extractFirstXmlTagValue(block, ['g:mpn', 'mpn', 'g:sku', 'sku']) || rawId

    const key = groupId || rawId || sku || name
    let acc = groups.get(key)
    if (!acc) {
      acc = {
        id: groupId || rawId || sku || key,
        name: name.slice(0, 500),
        description,
        url: fullUrl,
        mainImage: mainImg,
        images: [],
        price,
        available: inStock,
        brand,
        category,
        colors: new Map<string, NormalizedColor>(),
        sizes: [],
        skus: [],
        firstSku: sku || rawId || key,
      }
      groups.set(key, acc)
      order.push(key)
    } else {
      if (!acc.name && name) acc.name = name.slice(0, 500)
      if (!acc.description && description) acc.description = description
      if (!acc.url && fullUrl) acc.url = fullUrl
      if (!acc.mainImage && mainImg) acc.mainImage = mainImg
      if (acc.price <= 0 && price > 0) acc.price = price
      if (inStock) acc.available = true
      if (!acc.brand && brand) acc.brand = brand
      if (!acc.category && category) acc.category = category
    }

    const pushImg = (u: string) => {
      if (u && !acc.images.includes(u)) acc.images.push(u)
    }
    pushImg(mainImg)
    for (const extra of addlImgs) pushImg(extra)

    if (sku && !acc.skus.includes(sku)) acc.skus.push(sku)
    if (color && !acc.colors.has(color)) {
      const cEntry: NormalizedColor = { name: color, img: mainImg || acc.mainImage }
      if (price > 0) cEntry.price = price
      if (sku) cEntry.sku = sku
      acc.colors.set(color, cEntry)
    }
    if (size && !acc.sizes.includes(size)) acc.sizes.push(size)
  }

  return order.map((k) => {
    const acc = groups.get(k)!
    const productInfo: Record<string, unknown> = {
      source: 'sapo_xml_feed',
      sku: acc.firstSku,
    }
    if (acc.skus.length > 0) productInfo.variant_skus = acc.skus.slice(0, 60)
    if (acc.brand) productInfo.vendor = acc.brand
    if (acc.description) productInfo.summary = acc.description

    return {
      product_id: acc.id,
      id: acc.id,
      code: acc.firstSku,
      sku: acc.firstSku,
      name: acc.name || acc.firstSku,
      price: acc.price,
      available: acc.available ? 100 : 0,
      sizes: acc.sizes,
      colors: Array.from(acc.colors.values()),
      main_image: acc.mainImage || acc.images[0] || '',
      images: acc.images,
      slug: acc.url,
      link_default: acc.url,
      product_url: acc.url,
      brand_name: acc.brand,
      category: acc.category,
      product_info: productInfo,
      is_active: true,
      is_deleted: false,
    }
  })
}

function isLikelyXmlUrl(u: URL): boolean {
  const pathLower = u.pathname.toLowerCase()
  if (/\.(xml|rss|atom)$/.test(pathLower)) return true
  if (/google-?feed|facebook-?feed|google-?shopping|product-?feed/i.test(pathLower)) return true
  return false
}

async function fetchFeedResponse(
  url: URL,
  signal: AbortSignal,
  timeoutMs: number
): Promise<{ contentType: string; text: string }> {
  const res = await safeOutboundFetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json, application/xml, text/xml, application/atom+xml, */*;q=0.5' },
    signal,
    requireHttps: true,
    maxRedirects: 2,
    timeoutMs,
  })
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined)
    throw new Error(`HTTP ${res.status}`)
  }
  const contentType = String(res.headers.get('content-type') ?? '').toLowerCase()
  const buf = await readSafeOutboundBuffer(res, SAPO_FEED_MAX_BYTES)
  return { contentType, text: buf.toString('utf8') }
}

export async function fetchSapoCatalogFeedProducts(
  listUrl: string,
  options?: {
    startPage?: number
    maxPages?: number
    maxProducts?: number
    fetchTimeoutMs?: number
    jobTimeoutMs?: number
  }
): Promise<
  | { ok: true; products: unknown[]; totalPages: number; nextPage: number; completed: boolean }
  | {
      ok: false
      code: 'INVALID_LIST_URL' | 'NOT_JSON_OBJECT' | 'NO_PRODUCTS_ARRAY' | 'FETCH_TIMEOUT' | 'FETCH_FAILED'
      detail?: string
    }
> {
  const base = normalizeSapoFeedUrl(listUrl)
  if (!base) return { ok: false, code: 'INVALID_LIST_URL' }

  const origin = base.origin
  const fetchTimeoutMs = Math.max(10_000, Math.min(120_000, options?.fetchTimeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS))
  const jobTimeoutMs = Math.max(30_000, Math.min(3_500_000, options?.jobTimeoutMs ?? DEFAULT_JOB_TIMEOUT_MS))
  const maxProducts = Math.max(1, Math.min(200_000, options?.maxProducts ?? DEFAULT_MAX_PRODUCTS))
  const startPage = Math.max(1, Math.floor(options?.startPage ?? 1) || 1)
  const maxPages = Math.max(1, Math.floor(options?.maxPages ?? 80) || 80)

  const ac = new AbortController()
  const to = setTimeout(() => ac.abort(), jobTimeoutMs)

  try {
    if (isLikelyXmlUrl(base)) {
      const { text } = await fetchFeedResponse(base, ac.signal, fetchTimeoutMs)
      const parsed = parseSapoXmlFeedToExternalProducts(text, origin).slice(0, maxProducts)
      return { ok: true, products: parsed, totalPages: 1, nextPage: 2, completed: true }
    }

    const products: unknown[] = []
    const seenIds = new Set<string>()
    let page = startPage
    let pagesFetched = 0
    let detectedPageSize = 0
    let completed = false

    while (pagesFetched < maxPages && products.length < maxProducts) {
      const u = new URL(base.toString())
      u.searchParams.set('limit', String(SAPO_JSON_PAGE_LIMIT))
      u.searchParams.set('page', String(page))

      const pageAc = new AbortController()
      const pageTo = setTimeout(() => pageAc.abort(), fetchTimeoutMs)
      const onAbort = () => pageAc.abort()
      ac.signal.addEventListener('abort', onAbort)

      let resp: { contentType: string; text: string }
      try {
        resp = await fetchFeedResponse(u, pageAc.signal, fetchTimeoutMs)
      } finally {
        clearTimeout(pageTo)
        ac.signal.removeEventListener('abort', onAbort)
      }

      const trimmed = resp.text.trimStart()
      if (pagesFetched === 0 && (resp.contentType.includes('xml') || trimmed.startsWith('<'))) {
        const parsed = parseSapoXmlFeedToExternalProducts(resp.text, origin).slice(0, maxProducts)
        return { ok: true, products: parsed, totalPages: 1, nextPage: 2, completed: true }
      }

      let data: unknown
      try {
        data = JSON.parse(resp.text)
      } catch {
        return { ok: false, code: 'NOT_JSON_OBJECT', detail: 'Sapo feed did not return valid JSON or XML.' }
      }

      const root = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null
      if (!root) return { ok: false, code: 'NOT_JSON_OBJECT' }

      const batch = Array.isArray(root.products)
        ? root.products
        : Array.isArray(root.items)
          ? root.items
          : Array.isArray(root.data)
            ? root.data
            : null
      if (!batch) return { ok: false, code: 'NO_PRODUCTS_ARRAY' }

      if (batch.length === 0) {
        completed = true
        break
      }

      if (pagesFetched === 0) {
        detectedPageSize = Math.max(1, batch.length)
      }

      let newOnPage = 0
      for (const rawItem of batch) {
        const mapped = mapSapoJsonProductToExternalProduct(rawItem, origin)
        if (!mapped) continue
        const key = String(mapped.product_id ?? '').trim()
        if (!key || seenIds.has(key)) continue
        seenIds.add(key)
        products.push(mapped)
        newOnPage += 1
        if (products.length >= maxProducts) break
      }

      page += 1
      pagesFetched += 1

      if (newOnPage === 0) {
        completed = true
        break
      }
      if (batch.length < detectedPageSize || batch.length < Math.min(detectedPageSize, SAPO_JSON_PAGE_LIMIT)) {
        completed = true
        break
      }
    }

    const totalPages = completed ? Math.max(1, page - 1) : page
    return {
      ok: true,
      products,
      totalPages,
      nextPage: page,
      completed,
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('abort')) return { ok: false, code: 'FETCH_TIMEOUT' }
    return { ok: false, code: 'FETCH_FAILED', detail: msg.slice(0, 500) }
  } finally {
    clearTimeout(to)
  }
}
