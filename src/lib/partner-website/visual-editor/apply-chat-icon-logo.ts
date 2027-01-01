import type { PartnerWebsiteProject } from '@/lib/partner-website/partner-website-types'

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function isPersistableChatIconUrl(url: string): boolean {
  return /^https?:\/\//i.test(String(url || '').trim())
}

function unescapeHtmlAttr(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

/** Logo header / ô brand — fallback khi icon Chat mua `results/` 404. */
export function firstShopLogoSrcInHtml(html: string): string {
  if (!html.trim()) return ''
  const patterns = [
    /<img\b[^>]*\bdata-pw-logo-slot=["']header["'][^>]*>/i,
    /<img\b[^>]*\bpw-logo\b[^>]*>/i,
    /<img\b[^>]*\bpw-shop-header-logo\b[^>]*>/i,
  ]
  for (const re of patterns) {
    const tag = html.match(re)?.[0] || ''
    const raw = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1]?.trim() || ''
    const src = unescapeHtmlAttr(raw)
    if (isPersistableChatIconUrl(src)) return src
  }
  return ''
}

function stampFallbackOnChatLogoTag(tag: string, fallback: string): string {
  if (!/\bpw-chrome-chat-logo\b/.test(tag)) return tag
  if (/\bdata-pw-chat-logo-fallback=/.test(tag)) {
    return tag.replace(
      /\bdata-pw-chat-logo-fallback=["'][^"']*["']/i,
      `data-pw-chat-logo-fallback="${fallback}"`
    )
  }
  return tag.replace(/<img\b/i, `<img data-pw-chat-logo-fallback="${fallback}"`)
}

/** Gắn URL dự phòng lên mọi `.pw-chrome-chat-logo` (live `onerror` → logo header). */
export function stampChatLogoFallbackInHtml(html: string, fallbackUrl: string): string {
  const raw = String(fallbackUrl || '').trim()
  if (!isPersistableChatIconUrl(raw) || !html.trim()) return html
  const fallback = escapeHtmlAttr(raw)
  return html.replace(/<img\b[^>]*>/gi, (tag) => stampFallbackOnChatLogoTag(tag, fallback))
}

function replaceChatLogoImgSrc(tag: string, src: string): string {
  if (!/\bpw-chrome-chat-logo\b/.test(tag)) return tag
  return /\bsrc=["']/.test(tag)
    ? tag.replace(/\bsrc=["'][^"']*["']/i, `src="${src}"`)
    : tag.replace(/<img\b/i, `<img src="${src}"`)
}

function stampChatIconAttr(attrs: string): string {
  if (/\bdata-pw-chat-icon-logo=/.test(attrs)) {
    return attrs.replace(/\bdata-pw-chat-icon-logo=["'][^"']*["']/i, 'data-pw-chat-icon-logo="1"')
  }
  return `${attrs} data-pw-chat-icon-logo="1"`
}

function applyChatIconInsideButton(inner: string, src: string): string {
  if (/<img\b[^>]*\bpw-chrome-chat-logo\b/i.test(inner)) {
    return inner.replace(/<img\b[^>]*>/gi, (tag) => replaceChatLogoImgSrc(tag, src))
  }
  if (!/<span\b[^>]*\bpw-chrome-icon-wrap\b/i.test(inner)) return inner
  const img = `<img class="pw-chrome-chat-logo" src="${src}" alt="" width="22" height="22" draggable="false" />`
  return inner.replace(
    /(<span\b[^>]*\bpw-chrome-icon-wrap\b[^>]*>)([\s\S]*?)(<\/span>)/i,
    (_full, open: string, wrapInner: string, close: string) => {
      const cleaned = String(wrapInner).replace(/<svg\b[\s\S]*?<\/svg>/gi, '')
      return `${open}${img}${cleaned}${close}`
    }
  )
}

/** Ghi logo icon Chat mua vào mọi nút `[data-pw-chrome-btn="chat"]` trong HTML. */
export function applyChatIconLogoToHtml(html: string, logoUrl: string): string {
  const logo = String(logoUrl || '').trim()
  if (!isPersistableChatIconUrl(logo) || !html.trim()) return html
  if (!/data-pw-chrome-btn=["']chat["']/.test(html) && !/\bpw-chrome-chat-logo\b/.test(html)) {
    return html
  }
  const src = escapeHtmlAttr(logo)
  let next = html.replace(
    /<(button|a)\b([^>]*\bdata-pw-chrome-btn=["']chat["'][^>]*)>([\s\S]*?)<\/\1>/gi,
    (_full, tag: string, attrs: string, inner: string) =>
      `<${tag}${stampChatIconAttr(attrs)}>${applyChatIconInsideButton(inner, src)}</${tag}>`
  )
  next = next.replace(/<img\b[^>]*>/gi, (tag) => replaceChatLogoImgSrc(tag, src))
  return next
}

const DEFAULT_CHAT_ICON_SVG =
  '<svg class="pw-shop-nav-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></svg>'

function stripChatIconAttr(attrs: string): string {
  return attrs.replace(/\s*\bdata-pw-chat-icon-logo(?:=["'][^"']*["'])?/gi, '')
}

function clearChatIconInsideButton(inner: string): string {
  if (!/<img\b[^>]*\bpw-chrome-chat-logo\b/i.test(inner)) return inner
  if (/<span\b[^>]*\bpw-chrome-icon-wrap\b/i.test(inner)) {
    return inner.replace(
      /(<span\b[^>]*\bpw-chrome-icon-wrap\b[^>]*>)([\s\S]*?)(<\/span>)/i,
      (_full, open: string, wrapInner: string, close: string) => {
        const cleaned = String(wrapInner).replace(/<img\b[^>]*>/gi, (tag) =>
          /\bpw-chrome-chat-logo\b/.test(tag) ? '' : tag
        )
        const withIcon = /<svg\b/i.test(cleaned) ? cleaned : `${DEFAULT_CHAT_ICON_SVG}${cleaned}`
        return `${open}${withIcon}${close}`
      }
    )
  }
  return inner.replace(/<img\b[^>]*>/gi, (tag) =>
    /\bpw-chrome-chat-logo\b/.test(tag) ? DEFAULT_CHAT_ICON_SVG : tag
  )
}

/** Gỡ logo icon Chat mua trong HTML và trả lại icon SVG mặc định. */
export function clearChatIconLogoInHtml(html: string): string {
  if (!html.trim()) return html
  if (
    !/\bpw-chrome-chat-logo\b/.test(html) &&
    !/\bdata-pw-chat-icon-logo\b/.test(html)
  ) {
    return html
  }
  let next = html.replace(
    /<(button|a)\b([^>]*\bdata-pw-chrome-btn=["']chat["'][^>]*)>([\s\S]*?)<\/\1>/gi,
    (_full, tag: string, attrs: string, inner: string) =>
      `<${tag}${stripChatIconAttr(attrs)}>${clearChatIconInsideButton(inner)}</${tag}>`
  )
  next = next.replace(/<img\b[^>]*>/gi, (tag) => (/\bpw-chrome-chat-logo\b/.test(tag) ? '' : tag))
  return next
}

/** Gỡ logo icon Chat mua trên mọi file HTML (desktop / laptop / tablet / mobile). */
export function clearChatIconLogoInProject(project: PartnerWebsiteProject): PartnerWebsiteProject {
  let changed = false
  const files = project.files.map((f) => {
    if (f.kind !== 'html') return f
    const next = clearChatIconLogoInHtml(f.content)
    if (next === f.content) return f
    changed = true
    return { ...f, content: next }
  })
  return changed ? { ...project, files } : project
}

/** Ghi logo icon Chat mua vào mọi file HTML (desktop / laptop / tablet / mobile). */
export function applyChatIconLogoToProject(
  project: PartnerWebsiteProject,
  logoUrl: string
): PartnerWebsiteProject {
  const logo = String(logoUrl || '').trim()
  if (!isPersistableChatIconUrl(logo)) return project
  let changed = false
  const files = project.files.map((f) => {
    if (f.kind !== 'html') return f
    const next = applyChatIconLogoToHtml(f.content, logo)
    if (next === f.content) return f
    changed = true
    return { ...f, content: next }
  })
  return changed ? { ...project, files } : project
}
