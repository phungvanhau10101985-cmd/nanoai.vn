'use client'

import { useLayoutEffect, type ReactNode } from 'react'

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
    html.dataset.shopInbox = '1'
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'
    body.style.overscrollBehavior = 'none'

    const syncHeaderHeight = () => {
      const header = document.querySelector('header[data-nanoai-chrome]')
      const height = header ? Math.ceil(header.getBoundingClientRect().height) : 0
      html.style.setProperty('--shop-inbox-header-height', `${height}px`)
    }
    syncHeaderHeight()
    const header = document.querySelector('header[data-nanoai-chrome]')
    const ro = typeof ResizeObserver !== 'undefined' && header ? new ResizeObserver(syncHeaderHeight) : null
    if (ro && header) ro.observe(header)
    window.addEventListener('resize', syncHeaderHeight)

    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', syncHeaderHeight)
      html.style.overflow = prevHtmlOverflow
      body.style.overflow = prevBodyOverflow
      html.style.overscrollBehavior = prevHtmlOverscroll
      body.style.overscrollBehavior = prevBodyOverscroll
      if (prevHeaderHeight) html.style.setProperty('--shop-inbox-header-height', prevHeaderHeight)
      else html.style.removeProperty('--shop-inbox-header-height')
      delete html.dataset.shopInbox
      delete html.dataset.shopInboxThread
    }
  }, [])

  return <>{children}</>
}
