/**
 * Shared HTML / inline-script sanitization helpers (no regex blacklists for rich HTML).
 */

/** Safely serialize data for embedding inside `<script>` tags (prevents `</script>` breakout & U+2028/U+2029). */
export function safeJsonForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function escapeAttrValue(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function decodeNumericAndBasicEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);?/gi, (_m, hex: string) => {
      const cp = parseInt(hex, 16)
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ''
    })
    .replace(/&#(\d+);?/g, (_m, dec: string) => {
      const cp = parseInt(dec, 10)
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ''
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&amp;/gi, '&')
}

export function isSafeHttpOrRelativeUrl(raw: string, allowMailTel = false): boolean {
  const decoded = decodeNumericAndBasicEntities(String(raw ?? ''))
    .replace(/[\u0000-\u0020\u007f]+/g, '')
    .trim()
  if (!decoded) return false
  if (decoded.startsWith('//')) return false
  if (decoded.startsWith('/') || decoded.startsWith('#') || decoded.startsWith('?')) return true
  const lower = decoded.toLowerCase()
  if (lower.startsWith('https://') || lower.startsWith('http://')) return true
  if (allowMailTel && (lower.startsWith('mailto:') || lower.startsWith('tel:'))) return true
  return false
}

const PDP_ALLOWED_TAGS = new Set([
  'p', 'br', 'div', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'blockquote', 'hr', 'a', 'img', 'figure', 'figcaption', 'small', 'sub', 'sup', 'pre', 'code',
])
const PDP_VOID_TAGS = new Set(['br', 'hr', 'img'])
const PDP_DROP_CONTENT_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'textarea', 'title', 'noscript'])

const PDP_ALLOWED_ATTRS: Record<string, Set<string>> = {
  '*': new Set(['class', 'title', 'dir', 'lang']),
  a: new Set(['href', 'target', 'rel']),
  img: new Set(['src', 'alt', 'width', 'height', 'loading', 'decoding']),
  th: new Set(['colspan', 'rowspan']),
  td: new Set(['colspan', 'rowspan']),
}

function parseSafeAttributes(tagName: string, rawAttrs: string): string {
  const globalSet = PDP_ALLOWED_ATTRS['*']
  const tagSet = PDP_ALLOWED_ATTRS[tagName]
  const out: string[] = []
  let hasLoading = false
  let hasDecoding = false
  let hasRel = false
  let targetBlank = false

  // Parse attributes with any whitespace or `/` separator and quoted/unquoted values.
  const attrRe = /([a-zA-Z][a-zA-Z0-9:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let m: RegExpExecArray | null
  while ((m = attrRe.exec(rawAttrs))) {
    const attrName = m[1].toLowerCase()
    if (attrName.startsWith('on')) continue
    if (!globalSet.has(attrName) && (!tagSet || !tagSet.has(attrName))) continue
    const rawVal = m[2] ?? m[3] ?? m[4] ?? ''
    if (attrName === 'href') {
      if (!isSafeHttpOrRelativeUrl(rawVal, true)) continue
    } else if (attrName === 'src') {
      if (!isSafeHttpOrRelativeUrl(rawVal, false)) continue
    } else if (attrName === 'target') {
      const t = rawVal.trim().toLowerCase()
      if (t !== '_blank' && t !== '_self') continue
      if (t === '_blank') targetBlank = true
    } else if (attrName === 'width' || attrName === 'height' || attrName === 'colspan' || attrName === 'rowspan') {
      if (!/^\d{1,5}(?:px|%)?$/i.test(rawVal.trim())) continue
    } else if (attrName === 'loading') {
      if (rawVal.trim().toLowerCase() !== 'lazy' && rawVal.trim().toLowerCase() !== 'eager') continue
      hasLoading = true
    } else if (attrName === 'decoding') {
      if (rawVal.trim().toLowerCase() !== 'async' && rawVal.trim().toLowerCase() !== 'auto') continue
      hasDecoding = true
    } else if (attrName === 'rel') {
      hasRel = true
    }
    out.push(`${attrName}="${escapeAttrValue(rawVal)}"`)
  }

  if (tagName === 'img') {
    if (!hasLoading) out.push('loading="lazy"')
    if (!hasDecoding) out.push('decoding="async"')
  }
  if (tagName === 'a' && targetBlank && !hasRel) {
    out.push('rel="noopener noreferrer"')
  }
  return out.length ? ` ${out.join(' ')}` : ''
}

/**
 * Allowlist HTML sanitizer for product descriptions (pro_content / rich text).
 * Strips all active content (`<script>`, `<style>`, `<iframe>`, `<svg>`, `on*`, `javascript:`).
 */
export function sanitizePdpDescriptionHtml(raw: string): string {
  const input = String(raw ?? '')
  if (!input) return ''

  // First remove HTML comments to prevent comment-based parser differentials.
  const noComments = input.replace(/<!--[\s\S]*?-->/g, '')
  const result: string[] = []
  let i = 0
  let dropTag: string | null = null

  while (i < noComments.length) {
    const lt = noComments.indexOf('<', i)
    if (lt === -1) {
      if (!dropTag) {
        result.push(escapeTextNode(noComments.slice(i)))
      }
      break
    }
    if (lt > i && !dropTag) {
      result.push(escapeTextNode(noComments.slice(i, lt)))
    }
    let gt = -1
    let quote: '"' | "'" | '' = ''
    for (let j = lt + 1; j < noComments.length; j += 1) {
      const ch = noComments[j]
      if (quote) {
        if (ch === quote) quote = ''
      } else if (ch === '"' || ch === "'") {
        quote = ch
      } else if (ch === '>') {
        gt = j
        break
      }
    }
    if (gt === -1) {
      if (!dropTag) result.push(escapeTextNode(noComments.slice(lt)))
      break
    }
    const token = noComments.slice(lt + 1, gt).trim()
    i = gt + 1

    const closeMatch = /^\/\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(token)
    if (closeMatch) {
      const name = closeMatch[1].toLowerCase()
      if (dropTag) {
        if (name === dropTag) dropTag = null
        continue
      }
      if (PDP_ALLOWED_TAGS.has(name) && !PDP_VOID_TAGS.has(name)) {
        result.push(`</${name}>`)
      }
      continue
    }

    const openMatch = /^([a-zA-Z][a-zA-Z0-9:-]*)([\s\S]*)$/.exec(token)
    if (!openMatch) continue
    const name = openMatch[1].toLowerCase()
    const rawRest = openMatch[2].replace(/\/\s*$/, '')

    if (dropTag) continue
    if (PDP_DROP_CONTENT_TAGS.has(name)) {
      if (!token.endsWith('/')) dropTag = name
      continue
    }
    if (!PDP_ALLOWED_TAGS.has(name)) continue

    const attrs = parseSafeAttributes(name, rawRest)
    result.push(PDP_VOID_TAGS.has(name) ? `<${name}${attrs} />` : `<${name}${attrs}>`)
  }

  return result.join('')
}

function escapeTextNode(text: string): string {
  return text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
