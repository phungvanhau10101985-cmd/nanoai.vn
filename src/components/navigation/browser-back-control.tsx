'use client'

import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { resolveBackNavigationTarget } from './parent-route-resolver'

/**
 * Quay lại trang cha (cấp trên trực tiếp) của trang hiện tại — KHÔNG dùng `window.history.back()`
 * để tránh nhảy ngược về trang vừa truy cập trước đó.
 */
export function goToPreviousPage(fallbackHref?: string) {
  if (typeof window === 'undefined') return
  const search = window.location.search || ''
  const params = new URLSearchParams(search)
  const isStudioEmbed = params.get('embed') === '1' && window.self !== window.top

  const resolution = resolveBackNavigationTarget({
    currentPathname: window.location.pathname || '/',
    currentSearch: search,
    explicitParentHref: fallbackHref,
    isStudioEmbed,
  })

  if (resolution.kind === 'close-studio-overlay') {
    window.parent.postMessage({ type: 'studio-close-overlay' }, window.location.origin)
    return
  }

  window.location.assign(resolution.href)
}

/** Nút outline + mũi tên — cùng style với shell công cụ tạo ảnh. */
export function BrowserBackButton({
  label,
  className,
  fallbackHref,
}: {
  label: ReactNode
  className?: string
  fallbackHref?: string
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(
        'w-full touch-manipulation justify-start gap-2 lg:w-auto lg:shrink-0',
        className
      )}
      onClick={() => goToPreviousPage(fallbackHref)}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
      {label}
    </Button>
  )
}

/** Kiểu liên kết văn bản (vd. « Quay lại) — điều hướng lên trang cha của trang hiện tại. */
export function BrowserBackTextButton({
  children,
  className,
  fallbackHref,
}: {
  children: ReactNode
  className?: string
  fallbackHref?: string
}) {
  return (
    <button type="button" className={cn(className)} onClick={() => goToPreviousPage(fallbackHref)}>
      {children}
    </button>
  )
}
