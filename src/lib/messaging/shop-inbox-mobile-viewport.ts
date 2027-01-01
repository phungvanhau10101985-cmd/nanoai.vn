import { keyboardIsOpen } from '@/lib/mobile/pin-field-above-keyboard'

export const SHOP_INBOX_MOBILE_BOTTOM_NAV_FALLBACK = '4.75rem'

export type ShopInboxMobileViewportCss = {
  viewportHeightPx: number | null
  bottomInsetCss: string | null
  keyboardActive: boolean
}

/**
 * Computes mobile viewport height & bottom inset for `/dashboard/messaging/inbox`.
 * On desktop (`mobile: false`) returns nulls so CSS keeps the default desktop height rule.
 * On mobile with an active input or open virtual keyboard, `bottomInsetCss` drops to `0px`
 * (matching `globals.css` hiding `nav[data-nanoai-chrome]`) and height tracks `visualViewport.height`.
 */
export function resolveShopInboxMobileViewportCss(input: {
  mobile: boolean
  layoutHeight: number
  visualHeight: number
  offsetTop: number
  heightBeforeFocus: number
  fieldFocused: boolean
}): ShopInboxMobileViewportCss {
  if (!input.mobile) {
    return {
      viewportHeightPx: null,
      bottomInsetCss: null,
      keyboardActive: false,
    }
  }
  const rawHeight = input.visualHeight > 0 ? input.visualHeight : input.layoutHeight
  const viewportHeightPx = rawHeight > 0 ? Math.round(rawHeight) : null
  const open = keyboardIsOpen({
    layoutHeight: input.layoutHeight,
    offsetTop: input.offsetTop,
    visualHeight: rawHeight,
    heightBeforeFocus: input.heightBeforeFocus,
  })
  const keyboardActive = input.fieldFocused || open
  return {
    viewportHeightPx,
    bottomInsetCss: keyboardActive ? '0px' : SHOP_INBOX_MOBILE_BOTTOM_NAV_FALLBACK,
    keyboardActive,
  }
}
