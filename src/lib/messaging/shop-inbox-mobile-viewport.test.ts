import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  resolveShopInboxMobileViewportCss,
  SHOP_INBOX_MOBILE_BOTTOM_NAV_FALLBACK,
} from './shop-inbox-mobile-viewport'

test('desktop inbox does not override mobile viewport height or bottom inset', () => {
  assert.deepEqual(
    resolveShopInboxMobileViewportCss({
      mobile: false,
      layoutHeight: 900,
      visualHeight: 900,
      offsetTop: 0,
      heightBeforeFocus: 900,
      fieldFocused: true,
    }),
    {
      viewportHeightPx: null,
      bottomInsetCss: null,
      keyboardActive: false,
    },
  )
})

test('mobile inbox reserves mobile bottom nav height when keyboard is closed', () => {
  assert.deepEqual(
    resolveShopInboxMobileViewportCss({
      mobile: true,
      layoutHeight: 850,
      visualHeight: 850,
      offsetTop: 0,
      heightBeforeFocus: 850,
      fieldFocused: false,
    }),
    {
      viewportHeightPx: 850,
      bottomInsetCss: SHOP_INBOX_MOBILE_BOTTOM_NAV_FALLBACK,
      keyboardActive: false,
    },
  )
})

test('Android resizes-content keyboard drops bottom inset to 0px and tracks visual height', () => {
  assert.deepEqual(
    resolveShopInboxMobileViewportCss({
      mobile: true,
      layoutHeight: 490,
      visualHeight: 490,
      offsetTop: 0,
      heightBeforeFocus: 850,
      fieldFocused: true,
    }),
    {
      viewportHeightPx: 490,
      bottomInsetCss: '0px',
      keyboardActive: true,
    },
  )
})

test('iOS visualViewport shrink fits inbox above keyboard even when layoutHeight stays tall', () => {
  assert.deepEqual(
    resolveShopInboxMobileViewportCss({
      mobile: true,
      layoutHeight: 844,
      visualHeight: 460,
      offsetTop: 0,
      heightBeforeFocus: 844,
      fieldFocused: true,
    }),
    {
      viewportHeightPx: 460,
      bottomInsetCss: '0px',
      keyboardActive: true,
    },
  )
})

test('focusing reply composer immediately clears bottom nav gap while keyboard animates open', () => {
  assert.deepEqual(
    resolveShopInboxMobileViewportCss({
      mobile: true,
      layoutHeight: 850,
      visualHeight: 850,
      offsetTop: 0,
      heightBeforeFocus: 850,
      fieldFocused: true,
    }),
    {
      viewportHeightPx: 850,
      bottomInsetCss: '0px',
      keyboardActive: true,
    },
  )
})

test('shop inbox opts out of MobileKeyboardPin translateY clipping and binds visual viewport CSS vars', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
  const dashboardLayout = readFileSync(join(root, 'src/app/dashboard/layout.tsx'), 'utf8')
  const scrollLock = readFileSync(
    join(root, 'src/app/dashboard/messaging/messaging-inbox-scroll-lock.tsx'),
    'utf8',
  )
  const inboxClient = readFileSync(
    join(root, 'src/app/dashboard/messaging/partner-messaging-inbox-client.tsx'),
    'utf8',
  )

  assert.match(
    dashboardLayout,
    /max-md:h-\[calc\(var\(--shop-inbox-viewport-height,100dvh\)-var\(--shop-inbox-header-height,3rem\)-var\(--shop-inbox-bottom-inset,4\.75rem\)\)\]/,
  )
  assert.match(
    dashboardLayout,
    /md:h-\[calc\(100dvh-var\(--shop-inbox-header-height,4\.25rem\)\)\]/,
  )
  assert.match(scrollLock, /--shop-inbox-viewport-height/)
  assert.match(scrollLock, /--shop-inbox-bottom-inset/)
  assert.match(scrollLock, /window\.visualViewport/)
  assert.match(inboxClient, /data-shop-inbox-root=""/)
  assert.match(inboxClient, /data-keyboard-manual=""/)
})
