import assert from 'node:assert/strict'
import test from 'node:test'
import { resolvePartnerSiteOgImage } from './partner-site-seo-metadata'

test('shop share image uses the shop logo or favicon, never the NanoAI card', () => {
  assert.equal(
    resolvePartnerSiteOgImage({
      image: 'https://cdn.example/shop-logo.png',
      faviconUrl: 'https://cdn.example/fav.png',
      origin: 'https://gudo.vn',
      siteSlug: 'gudo',
      customDomain: true,
    }),
    'https://cdn.example/shop-logo.png'
  )
  assert.equal(
    resolvePartnerSiteOgImage({
      image: '',
      faviconUrl: 'https://cdn.example/fav.png',
      origin: 'https://gudo.vn',
      siteSlug: 'gudo',
      customDomain: true,
    }),
    'https://cdn.example/fav.png'
  )
  assert.equal(
    resolvePartnerSiteOgImage({
      image: 'https://nanoai.vn/og-image.png',
      faviconUrl: null,
      origin: 'https://gudo.vn',
      siteSlug: 'gudo',
      customDomain: true,
    }),
    'https://gudo.vn/favicon.png'
  )
  assert.equal(
    resolvePartnerSiteOgImage({
      image: null,
      faviconUrl: null,
      origin: 'https://nanoai.vn',
      siteSlug: 'gudo',
      customDomain: false,
    }),
    'https://nanoai.vn/site/gudo/favicon.png'
  )
})
