'use client'

import { useLayoutEffect, type ReactNode } from 'react'
import { resolveShopInboxMobileViewportCss } from '@/lib/messaging/shop-inbox-mobile-viewport'

function isEditableField(node: EventTarget | null): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false
  if (node instanceof HTMLTextAreaElement) return !node.readOnly && !node.disabled
  if (node.isContentEditable && node.getAttribute('contenteditable') !== 'false') return true
  if (!(node instanceof HTMLInputElement) || node.disabled || node.readOnly) return false
  const type = (node.type || 'text').toLowerCase()
  return !['button', 'checkbox', 'radio', 'file', 'submit', 'reset', 'range', 'color', 'image', 'hidden'].includes(type)
}

/** Khóa cuộn document (html/body) để chỉ cuộn trong inbox — tránh thanh trượt cả trang. */
export function MessagingInboxScrollLock({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    const html = document.documentElement
    const body = document.body
    const prevHtmlOverflow = html.style.overflow
    const prevBodyOverflow = body.style.overflow
    const prevHtmlOverscroll = html.style.overscrollBehavior
    const prevBodyOverscroll = body.style.overscrollBehavior
    const prevHeaderHeight = html.style.getPropertyValue('--shop-inbox-header-height')
    const prevViewportHeight = html.style.getPropertyValue('--shop-inbox-viewport-height')
    const prevBottomInset = html.style.getPropertyValue('--shop-inbox-bottom-inset')
    html.dataset.shopInbox = '1'
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'
    body.style.overscrollBehavior = 'none'

    const mq = window.matchMedia('(max-width: 767px)')
    let heightBeforeFocus = window.visualViewport?.height ?? window.innerHeight
    let timers: number[] = []

    const clearTimers = () => {
      timers.forEach((id) => window.clearTimeout(id))
      timers = []
    }

    const syncViewportVars = () => {
      const header = document.querySelector('header[data-nanoai-chrome]')
      const height = header ? Math.ceil(header.getBoundingClientRect().height) : 0
      html.style.setProperty('--shop-inbox-header-height', `${height}px`)

      const vv = window.visualViewport
      const visualHeight = vv?.height ?? window.innerHeight
      const offsetTop = vv?.offsetTop ?? 0
      const active = document.activeElement
      const fieldFocused =
        isEditableField(active) && Boolean(active.closest('[data-shop-inbox-root]'))
      if (!fieldFocused && visualHeight > heightBeforeFocus) {
        heightBeforeFocus = visualHeight
      }

      const next = resolveShopInboxMobileViewportCss({
        mobile: mq.matches,
        layoutHeight: window.innerHeight,
        visualHeight,
        offsetTop,
        heightBeforeFocus,
        fieldFocused,
      })

      if (next.viewportHeightPx != null) {
        html.style.setProperty('--shop-inbox-viewport-height', `${next.viewportHeightPx}px`)
      } else {
        html.style.removeProperty('--shop-inbox-viewport-height')
      }
      if (next.bottomInsetCss != null) {
        html.style.setProperty('--shop-inbox-bottom-inset', next.bottomInsetCss)
      } else {
        html.style.removeProperty('--shop-inbox-bottom-inset')
      }
      if (mq.matches && next.keyboardActive && offsetTop > 0) {
        window.scrollTo(0, 0)
      }
    }

    const scheduleSync = () => {
      clearTimers()
      syncViewportVars()
      for (const delay of [80, 220, 420]) {
        timers.push(window.setTimeout(syncViewportVars, delay))
      }
    }

    const onFocusIn = (event: FocusEvent) => {
      if (!mq.matches || !isEditableField(event.target)) return
      if (!event.target.closest('[data-shop-inbox-root]')) return
      const currentHeight = window.visualViewport?.height ?? window.innerHeight
      if (currentHeight > heightBeforeFocus) heightBeforeFocus = currentHeight
      scheduleSync()
    }

    const onFocusOut = () => {
      if (!mq.matches) return
      scheduleSync()
    }

    const onOrient = () => {
      heightBeforeFocus = window.visualViewport?.height ?? window.innerHeight
      scheduleSync()
    }

    syncViewportVars()
    const header = document.querySelector('header[data-nanoai-chrome]')
    const ro = typeof ResizeObserver !== 'undefined' && header ? new ResizeObserver(syncViewportVars) : null
    if (ro && header) ro.observe(header)
    window.addEventListener('resize', syncViewportVars)
    window.addEventListener('orientationchange', onOrient)
    window.visualViewport?.addEventListener('resize', syncViewportVars)
    window.visualViewport?.addEventListener('scroll', syncViewportVars)
    mq.addEventListener('change', syncViewportVars)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('focusout', onFocusOut, true)

    return () => {
      clearTimers()
      ro?.disconnect()
      window.removeEventListener('resize', syncViewportVars)
      window.removeEventListener('orientationchange', onOrient)
      window.visualViewport?.removeEventListener('resize', syncViewportVars)
      window.visualViewport?.removeEventListener('scroll', syncViewportVars)
      mq.removeEventListener('change', syncViewportVars)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('focusout', onFocusOut, true)
      html.style.overflow = prevHtmlOverflow
      body.style.overflow = prevBodyOverflow
      html.style.overscrollBehavior = prevHtmlOverscroll
      body.style.overscrollBehavior = prevBodyOverscroll
      if (prevHeaderHeight) html.style.setProperty('--shop-inbox-header-height', prevHeaderHeight)
      else html.style.removeProperty('--shop-inbox-header-height')
      if (prevViewportHeight) html.style.setProperty('--shop-inbox-viewport-height', prevViewportHeight)
      else html.style.removeProperty('--shop-inbox-viewport-height')
      if (prevBottomInset) html.style.setProperty('--shop-inbox-bottom-inset', prevBottomInset)
      else html.style.removeProperty('--shop-inbox-bottom-inset')
      delete html.dataset.shopInbox
      delete html.dataset.shopInboxThread
    }
  }, [])

  return <>{children}</>
}
