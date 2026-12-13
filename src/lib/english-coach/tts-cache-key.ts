import { createHash } from 'crypto'

export type TtsCacheDelivery = '' | 'explain' | 'model' | 'reply'

export function normalizeTextForTts(input: string): string {
  return String(input || '')
    .replace(/\*\*/g, '')
    .replace(/[_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Normalize only for cache key; do not alter spoken text content. */
export function normalizeTextForTtsCacheKey(input: string): string {
  return String(input || '')
    .normalize('NFKC')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([([{])\s+/g, '$1')
    .replace(/\s+([)\]}])/g, '$1')
    .trim()
}

export function normalizeTtsDelivery(delivery?: string | null): TtsCacheDelivery {
  const tone = String(delivery || '').trim()
  if (tone === 'explain' || tone === 'model' || tone === 'reply') return tone
  return ''
}

export function buildTtsCacheKey(params: {
  text: string
  voiceName: string
  locale: string
  delivery?: string | null
}): { cacheKey: string; textHash: string; cacheKeyText: string } {
  const cacheKeyText = normalizeTextForTtsCacheKey(params.text)
  const textHash = createHash('sha256').update(cacheKeyText).digest('hex')
  const tone = normalizeTtsDelivery(params.delivery)
  const normalizedLocale = String(params.locale || '').trim() || 'en-US'
  const keyRaw = tone
    ? `${textHash}::${params.voiceName}::${normalizedLocale}::${tone}`
    : `${textHash}::${params.voiceName}::${normalizedLocale}`
  const cacheKey = createHash('sha256').update(keyRaw).digest('hex')
  return { cacheKey, textHash, cacheKeyText }
}
