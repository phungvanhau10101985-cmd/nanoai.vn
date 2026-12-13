'use client'

import { useEffect } from 'react'

/**
 * Gắn trong layout khi trang đang mở bên trong Overlay của Slide Studio (`?embed=1`).
 * - Giữ `?embed=1` khi giáo viên bấm chuyển trang nội bộ (vd: từ Lớp học -> chi tiết lớp -> Ôn bài).
 * - Khi bấm mở một giáo trình / tiết slide, gửi postMessage về cửa sổ Slide Studio cha
 *   để đóng overlay và mở thẳng tiết slide đó ngay trên màn hình chính.
 */
export function StudioEmbedLinkBridge() {
  useEffect(() => {
    if (typeof window === 'undefined' || window.self === window.top) return

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!anchor) return
      if (anchor.hasAttribute('download')) return
      const rawHref = anchor.getAttribute('href') || ''
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) {
        return
      }

      let url: URL
      try {
        url = new URL(anchor.href, window.location.origin)
      } catch {
        return
      }
      if (url.origin !== window.location.origin) return
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return

      const path = url.pathname.replace(/\/+$/, '') || '/'

      // Chỉ cho phép mở tab ngoài với trang in/mở đề thi độc lập hoặc liên kết không thuộc hệ giáo trình/lớp
      const isPrintExamPaper =
        path.startsWith('/giao-trinh/giao-vien/mo-de') ||
        path.startsWith('/tao-giao-trinh/giao-vien/mo-de')
      if (anchor.target && anchor.target !== '_self') {
        const isTeachingDomain =
          path === '/lop' ||
          path.startsWith('/lop/') ||
          path === '/tro-choi' ||
          path.startsWith('/tro-choi/') ||
          path === '/tao-bai-thi' ||
          path.startsWith('/tao-bai-thi/') ||
          path === '/tao-bai-tap-ve-nha' ||
          path.startsWith('/tao-bai-tap-ve-nha/') ||
          path === '/giao-trinh' ||
          path.startsWith('/giao-trinh/') ||
          path === '/tao-giao-trinh' ||
          path.startsWith('/tao-giao-trinh/')
        if (!isTeachingDomain || isPrintExamPaper) return
      }

      // Bấm link về trang chủ / dashboard từ trong lớp phủ -> đóng lớp phủ về Slide Studio (chỉ dùng nút Home trên Slide)
      if (path === '/' || path === '/dashboard') {
        e.preventDefault()
        e.stopPropagation()
        window.parent.postMessage({ type: 'studio-close-overlay' }, window.location.origin)
        return
      }

      // Nếu link mở thẳng 1 giáo trình hoặc slide giáo viên -> đưa thẳng về Slide Studio cha
      if ((path === '/giao-trinh' || path === '/tao-giao-trinh') && url.searchParams.get('openCurriculum') && url.searchParams.get('embed') !== '1') {
        const curriculumId = (url.searchParams.get('openCurriculum') || '').trim()
        if (curriculumId) {
          e.preventDefault()
          e.stopPropagation()
          const rawLesson = Number(url.searchParams.get('lesson') || '1')
          const lessonNo = Number.isFinite(rawLesson) && rawLesson >= 1 ? Math.floor(rawLesson) : 1
          window.parent.postMessage(
            {
              type: 'studio-open-curriculum',
              curriculumId,
              lessonNo,
              classId: (url.searchParams.get('classId') || '').trim() || undefined,
              subject: (url.searchParams.get('subject') || '').trim() || undefined,
            },
            window.location.origin
          )
          return
        }
      }

      if ((path === '/giao-trinh/giao-vien' || path === '/tao-giao-trinh/giao-vien') && url.searchParams.get('curriculumId') && !url.searchParams.get('worksheetId') && !url.searchParams.get('examCode')) {
        const curriculumId = (url.searchParams.get('curriculumId') || '').trim()
        if (curriculumId) {
          e.preventDefault()
          e.stopPropagation()
          const rawLesson = Number(url.searchParams.get('lesson') || '1')
          const lessonNo = Number.isFinite(rawLesson) && rawLesson >= 1 ? Math.floor(rawLesson) : 1
          window.parent.postMessage(
            {
              type: 'studio-open-curriculum',
              curriculumId,
              lessonNo,
              classId: (url.searchParams.get('classId') || '').trim() || undefined,
              subject: (url.searchParams.get('subject') || '').trim() || undefined,
            },
            window.location.origin
          )
          return
        }
      }

      // Link quay về /giao-trinh thuần (nút "Quay về giáo trình" trên trang Ôn tập / Trò chơi) -> đóng overlay
      if ((path === '/giao-trinh' || path === '/tao-giao-trinh') && !url.searchParams.get('tab') && !url.searchParams.get('classId') && !url.searchParams.get('openCurriculum')) {
        e.preventDefault()
        e.stopPropagation()
        window.parent.postMessage({ type: 'studio-close-overlay' }, window.location.origin)
        return
      }

      // Các link điều hướng nội bộ khác trong overlay: giữ ?embed=1 để không hiện lại Header/Footer
      if (url.searchParams.get('embed') !== '1') {
        url.searchParams.set('embed', '1')
        e.preventDefault()
        e.stopPropagation()
        window.location.assign(`${url.pathname}${url.search}${url.hash}`)
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const active = document.activeElement as HTMLElement | null
      const tag = (active?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || active?.isContentEditable) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      window.parent.postMessage({ type: 'studio-close-overlay' }, window.location.origin)
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return null
}
