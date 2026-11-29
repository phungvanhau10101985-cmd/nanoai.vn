import { describe, expect, it } from 'vitest'
import {
  canPickChromeGlyph,
  chromeGlyphCatalogJs,
  chromeGlyphsForKind,
  chromeGlyphSvg,
  defaultChromeGlyph,
  normalizeChromeGlyph,
  repairChromeGlyphPathsInHtml,
} from './chrome-widget-icons'

describe('chrome widget icons', () => {
  it('offers several glyphs for shop feature buttons', () => {
    expect(canPickChromeGlyph('home')).toBe(true)
    expect(canPickChromeGlyph('back')).toBe(true)
    expect(canPickChromeGlyph('cart')).toBe(true)
    expect(canPickChromeGlyph('categories')).toBe(true)
    expect(chromeGlyphsForKind('home').length).toBeGreaterThanOrEqual(4)
    expect(chromeGlyphsForKind('account').length).toBeGreaterThanOrEqual(4)
    expect(defaultChromeGlyph('home')).toBe('home')
    expect(defaultChromeGlyph('back')).toBe('chevron-left')
    expect(canPickChromeGlyph('loyalty')).toBe(true)
    expect(canPickChromeGlyph('affiliate')).toBe(true)
    expect(canPickChromeGlyph('affiliate-bank')).toBe(true)
    expect(defaultChromeGlyph('affiliate')).toBe('users')
  })

  it('does not swap Chat mua / Zalo / Facebook / search cluster icons', () => {
    expect(canPickChromeGlyph('chat')).toBe(false)
    expect(canPickChromeGlyph('chat-zalo')).toBe(false)
    expect(canPickChromeGlyph('chat-facebook')).toBe(false)
    expect(canPickChromeGlyph('chat-instagram')).toBe(false)
    expect(canPickChromeGlyph('chat-whatsapp')).toBe(false)
    expect(canPickChromeGlyph('search')).toBe(false)
    expect(canPickChromeGlyph('search-image')).toBe(false)
  })

  it('normalizes unknown glyphs to the kind default', () => {
    expect(normalizeChromeGlyph('cart', 'nope')).toBe('cart')
    expect(normalizeChromeGlyph('cart', 'bag')).toBe('bag')
    expect(normalizeChromeGlyph('chat', 'heart')).toBe('')
  })

  it('emits sized svg without emoji', () => {
    const svg = chromeGlyphSvg('home')
    expect(svg).toContain('viewBox="0 0 24 24"')
    expect(svg).toContain('width="20"')
    expect(svg).not.toContain('🏠')
  })

  it('exports a JS catalog for the editor script', () => {
    const js = chromeGlyphCatalogJs()
    expect(js).toContain('"home"')
    expect(js).toContain('"home-door"')
    expect(js).toContain('"kinds"')
    expect(js).toContain('0-3,.5-4.5')
    expect(js).not.toContain('0-3 .5-4.5')
  })

  it('restores a glued heart and try-on spark from the glyph id', () => {
    const html = [
      '<a data-pw-chrome-btn="wishlist" data-pw-chrome-glyph="heart">',
      '<span class="pw-chrome-icon-wrap"><svg class="pw-shop-nav-icon" viewBox="0 0 24 24">',
      '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3.5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
      '</svg></span>Yêu thích</a>',
      '<button data-pw-chrome-btn="try-on" data-pw-chrome-glyph="spark">',
      '<span class="pw-chrome-icon-wrap"><svg class="pw-shop-nav-icon" viewBox="0 0 24 24">',
      '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1.963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0.964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
      '</svg></span>Thử đồ AI</button>',
    ].join('')
    const next = repairChromeGlyphPathsInHtml(html)
    expect(next).toContain('0-3,.5-4.5')
    expect(next).not.toContain('0-3.5-4.5')
    expect(next).toContain('1,.963')
    expect(next).toContain('0,.964')
    expect(next).not.toContain('1.963')
    expect(next).not.toContain('0.964')
    expect(next).toContain('M20 3v4')
    expect(repairChromeGlyphPathsInHtml(next)).toBe(next)
  })
})
