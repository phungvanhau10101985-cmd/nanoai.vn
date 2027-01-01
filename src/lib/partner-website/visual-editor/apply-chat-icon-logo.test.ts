import { describe, expect, it } from 'vitest'
import { isEphemeralStudioResultUrl } from '@/lib/messaging/guest-chat-image'
import {
  applyChatIconLogoToHtml,
  applyChatIconLogoToProject,
  clearChatIconLogoInHtml,
  clearChatIconLogoInProject,
  firstShopLogoSrcInHtml,
  stampChatLogoFallbackInHtml,
} from './apply-chat-icon-logo'

const ICON = 'https://cdn.example.com/chat-icon.png'
const NEXT = 'https://cdn.example.com/chat-icon-2.png'

describe('apply-chat-icon-logo', () => {
  it('updates existing Chat mua img and stamps shared flag', () => {
    const html = `<button type="button" data-pw-chrome-btn="chat" data-nanoai-open-chat>
    <span class="pw-chrome-icon-wrap">
      <img class="pw-chrome-chat-logo" src="https://cdn.example.com/old.png" alt="" />
    </span>
  </button>`
    const next = applyChatIconLogoToHtml(html, ICON)
    expect(next).toContain('src="https://cdn.example.com/chat-icon.png"')
    expect(next).toContain('data-pw-chat-icon-logo="1"')
    expect(next).not.toContain('old.png')
  })

  it('inserts img when Chat mua only has svg', () => {
    const html = `<button type="button" class="pw-chat-open" data-pw-chrome-btn="chat">
    <span class="pw-chrome-icon-wrap"><svg viewBox="0 0 24 24"></svg></span>
  </button>`
    const next = applyChatIconLogoToHtml(html, ICON)
    expect(next).toContain('pw-chrome-chat-logo')
    expect(next).toContain('src="https://cdn.example.com/chat-icon.png"')
    expect(next).not.toContain('<svg')
    expect(next).toContain('data-pw-chat-icon-logo="1"')
  })

  it('leaves shop logo and other chrome alone', () => {
    const html = `<a class="pw-brand"><img class="pw-logo" src="https://cdn.example.com/shop.png" alt="Shop"/></a>
  <a data-pw-chrome-btn="chat-zalo"><span class="pw-chrome-icon-wrap"><svg></svg></span></a>`
    expect(applyChatIconLogoToHtml(html, ICON)).toBe(html)
  })

  it('stamps every device HTML file from one source', () => {
    const project = applyChatIconLogoToProject(
      {
        entryPath: 'index.html',
        files: [
          {
            path: 'index.html',
            kind: 'html',
            content: `<button data-pw-chrome-btn="chat"><span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="https://old/d.png"/></span></button>`,
          },
          {
            path: 'index.tablet.html',
            kind: 'html',
            content: `<button data-pw-chrome-btn="chat"><span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="https://old/t.png"/></span></button>`,
          },
          {
            path: 'index.mobile.html',
            kind: 'html',
            content: `<button data-pw-chrome-btn="chat"><span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="https://old/m.png"/></span></button>`,
          },
        ],
      },
      NEXT
    )
    for (const f of project.files) {
      expect(f.content).toContain('chat-icon-2.png')
      expect(f.content).toContain('data-pw-chat-icon-logo="1"')
      expect(f.content).not.toContain('old/')
    }
  })

  it('reads the header logo src and stamps a chat-logo fallback', () => {
    const html = `<a class="pw-brand" data-pw-logo-slot="header"><img class="pw-logo" src="https://cdn.example.com/shop.png" alt=""/></a>
  <button data-pw-chrome-btn="chat"><span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="https://cdn.example.com/results/u/studio_logo_1.png"/></span></button>`
    expect(firstShopLogoSrcInHtml(html)).toBe('https://cdn.example.com/shop.png')
    const next = stampChatLogoFallbackInHtml(html, 'https://cdn.example.com/shop.png')
    expect(next).toContain('data-pw-chat-logo-fallback="https://cdn.example.com/shop.png"')
    expect(next).toContain('studio_logo_1.png')
  })

  it('treats Hub Studio results paths as ephemeral', () => {
    expect(
      isEphemeralStudioResultUrl(
        'https://cdn.nanoai.vn/results/ef34291c-0b83-49c1-b390-4ab50df32e9d/studio_logo_1789088224176.png'
      )
    ).toBe(true)
    expect(isEphemeralStudioResultUrl('https://cdn.nanoai.vn/messaging-partner/p/logo.png')).toBe(false)
  })

  it('clears Chat mua img and restores default SVG without touching shop logo', () => {
    const html = `<a class="pw-brand"><img class="pw-logo" src="https://cdn.example.com/shop.png" alt="Shop"/></a>
  <button type="button" data-pw-chrome-btn="chat" data-pw-chat-icon-logo="1">
    <span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="${ICON}" data-pw-chat-logo-fallback="https://cdn.example.com/shop.png" alt="" /><span class="pw-cart-badge" hidden>0</span></span>
  </button>`
    const cleared = clearChatIconLogoInHtml(html)
    expect(cleared).not.toContain('pw-chrome-chat-logo')
    expect(cleared).not.toContain(ICON)
    expect(cleared).not.toContain('data-pw-chat-icon-logo')
    expect(cleared).toContain('<svg class="pw-shop-nav-icon"')
    expect(cleared).toContain('pw-cart-badge')
    expect(cleared).toContain('https://cdn.example.com/shop.png')
  })

  it('clears chat icon across every device HTML file in a project', () => {
    const project = clearChatIconLogoInProject({
      entryPath: 'index.html',
      files: [
        {
          path: 'index.html',
          kind: 'html',
          content: `<button data-pw-chrome-btn="chat" data-pw-chat-icon-logo="1"><span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="${ICON}"/></span></button>`,
        },
        {
          path: 'index.mobile.html',
          kind: 'html',
          content: `<button data-pw-chrome-btn="chat" data-pw-chat-icon-logo="1"><span class="pw-chrome-icon-wrap"><img class="pw-chrome-chat-logo" src="${ICON}"/></span></button>`,
        },
      ],
    })
    for (const f of project.files) {
      expect(f.content).not.toContain('pw-chrome-chat-logo')
      expect(f.content).not.toContain(ICON)
      expect(f.content).not.toContain('data-pw-chat-icon-logo')
      expect(f.content).toContain('<svg class="pw-shop-nav-icon"')
    }
  })
})
