'use client'

import { useEffect } from 'react'
import {
  isDesktopForDetachedStudio,
  isDetachableCurriculumHref,
  isRunningInDetachedStudioWindow,
  openDetachedTeachingStudioWindow,
} from '@/lib/tao-giao-trinh/teacher-slide-window'

/**
 * Gắn trong Header (chỉ khi người dùng đã đăng nhập, không phải khách).
 * Trên máy tính Desktop: khi bấm vào bất kỳ link `/giao-trinh` nào (Trang chủ, Sidebar, Lớp học...),
 * gọi `window.open(..., 'popup=yes')` ngay trong sự kiện click để trình duyệt bung thành
 * một cửa sổ trình chiếu độc lập có thể kéo tự do trên màn hình máy tính mà không bị chặn popup.
 */
export function CurriculumDetachedWindowBridge() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.self !== window.top) return

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if (!isDesktopForDetachedStudio()) return
      if (isRunningInDetachedStudioWindow()) return

      const target = e.target as HTMLElement | null
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!anchor) return
      if (anchor.hasAttribute('download')) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.dataset.noDetach === '1') return

      const rawHref = anchor.getAttribute('href') || ''
      if (!isDetachableCurriculumHref(rawHref, window.location.origin)) return

      const win = openDetachedTeachingStudioWindow(anchor.href)
      if (win) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  return null
}
