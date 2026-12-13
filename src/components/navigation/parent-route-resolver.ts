/**
 * Xác định trang cha (cấp trên trực tiếp) của URL hiện tại để mọi nút "Quay lại"
 * luôn đi ngược lên đúng cây điều hướng của trang hiện tại, thay vì phụ thuộc
 * lịch sử duyệt (`window.history.back()`) dễ nhảy sang trang vừa ghé trước đó.
 */

function normalizePathname(rawPath: string): string {
  const trimmed = String(rawPath ?? '').trim()
  if (!trimmed || trimmed === '/') return '/'
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  const cleaned = withSlash.replace(/\/+$/, '')
  return cleaned || '/'
}

function buildSubjectScopeQuery(params: URLSearchParams): string {
  const subject = params.get('subject')?.trim()
  const teacher = params.get('teacher')?.trim()
  if (!subject || !teacher) return ''
  const out = new URLSearchParams()
  out.set('subject', subject)
  out.set('teacher', teacher)
  return `?${out.toString()}`
}

/**
 * Suy ra URL trang cha từ `pathname` và `search` hiện tại khi component không truyền `parentHref` tường minh.
 */
export function resolveStructuralParentHref(currentPathname: string, currentSearch = ''): string {
  const path = normalizePathname(currentPathname)
  const params = new URLSearchParams(currentSearch.startsWith('?') ? currentSearch.slice(1) : currentSearch)
  const segments = path === '/' ? [] : path.slice(1).split('/')

  if (segments.length === 0) return '/'

  // Nhóm /lop/...
  if (segments[0] === 'lop') {
    if (segments.length === 1) return '/'

    const second = segments[1]
    if (second === 'tao' || second === 'tham-gia' || second === 'chon-vao' || second === 'vao' || second === 'quet-the') {
      if (second === 'tham-gia' && (params.has('way') || params.has('code'))) {
        return '/lop/tham-gia'
      }
      return '/lop'
    }

    const classId = encodeURIComponent(decodeURIComponent(second))
    const scope = buildSubjectScopeQuery(params)

    // /lop/:id?subject=...&teacher=... -> /lop/:id (tổng quan lớp)
    // /lop/:id -> /lop (danh sách lớp)
    if (segments.length === 2) {
      return scope ? `/lop/${classId}` : '/lop'
    }

    const section = segments[2]

    // /lop/:id/on-bai/<subpage> -> /lop/:id/on-bai?subject=...&teacher=...
    if (section === 'on-bai' && segments.length >= 4) {
      return `/lop/${classId}/on-bai${scope}`
    }

    // /lop/:id/bai-thi/:sessionId -> /lop/:id/bai-thi?subject=...&teacher=...
    if (section === 'bai-thi' && segments.length >= 4) {
      return `/lop/${classId}/bai-thi${scope}`
    }

    // /lop/:id/bang-diem/:sessionId -> /lop/:id/bai-thi/:sessionId?subject=...&teacher=...
    if (section === 'bang-diem' && segments.length >= 4) {
      const sessionId = encodeURIComponent(decodeURIComponent(segments[3]))
      return `/lop/${classId}/bai-thi/${sessionId}${scope}`
    }

    // /lop/:id/tro-choi/:gameId -> /lop/:id/tro-choi?subject=...&teacher=...
    if (section === 'tro-choi' && segments.length >= 4) {
      return `/lop/${classId}/tro-choi${scope}`
    }

    // /lop/:id/the-tra-loi/<subpage> -> /lop/:id/the-tra-loi?subject=...&teacher=...
    if (section === 'the-tra-loi' && segments.length >= 4) {
      return `/lop/${classId}/the-tra-loi${scope}`
    }

    // /lop/:id/<section> (on-bai, giao-trinh, hoc-sinh, bai-thi, tro-choi, diem, phieu-bai-tap, gan-phieu, ...)
    // -> /lop/:id?subject=...&teacher=... (nếu đang trong môn) hoặc /lop/:id
    return `/lop/${classId}${scope}`
  }

  // Nhóm /giao-trinh/lo-trinh hoặc /tao-giao-trinh/lo-trinh
  if ((segments[0] === 'giao-trinh' || segments[0] === 'tao-giao-trinh') && segments[1] === 'lo-trinh') {
    const classId = params.get('classId')?.trim()
    const subject = params.get('subject')?.trim()
    const teacher = params.get('teacher')?.trim()
    if (classId && subject && teacher) {
      const q = new URLSearchParams({ subject, teacher })
      return `/lop/${encodeURIComponent(classId)}/on-bai?${q.toString()}`
    }
    return '/giao-trinh'
  }

  // /tao-bai-thi hoặc /tao-bai-tap-ve-nha mở từ một lớp cụ thể
  if (segments[0] === 'tao-bai-thi' || segments[0] === 'tao-bai-tap-ve-nha') {
    const classId = params.get('classId')?.trim()
    if (classId) {
      return `/lop/${encodeURIComponent(classId)}`
    }
    return '/'
  }

  // /phieu-bai-tap/:id/ket-qua hoặc /lam-bai
  if (segments[0] === 'phieu-bai-tap' && segments.length >= 3) {
    const classId = params.get('classId')?.trim()
    if (classId) {
      return `/lop/${encodeURIComponent(classId)}/phieu-bai-tap`
    }
    return '/lop'
  }

  // Quy tắc chung: bỏ 1 phân đoạn cuối để lên đúng trang cha trực tiếp
  if (segments.length > 1) {
    return `/${segments.slice(0, -1).join('/')}`
  }

  return '/'
}

export type BackNavigationResolution =
  | { kind: 'close-studio-overlay' }
  | { kind: 'navigate'; href: string }

function samePathAndQuery(aHref: string, bPathname: string, bSearch: string): boolean {
  try {
    const a = new URL(aHref, 'https://nanoai.local')
    const b = new URL(`${normalizePathname(bPathname)}${bSearch}`, 'https://nanoai.local')
    a.searchParams.delete('embed')
    b.searchParams.delete('embed')
    return normalizePathname(a.pathname) === normalizePathname(b.pathname) && a.searchParams.toString() === b.searchParams.toString()
  } catch {
    return false
  }
}

/**
 * Quyết định đích đến cho nút "Quay lại":
 * - Ưu tiên `explicitParentHref` nếu trang đã truyền đúng URL cha (và khác trang hiện tại).
 * - Nếu không truyền (hoặc trùng trang hiện tại), tự tính URL cha theo cấu trúc đường dẫn.
 * - Khi đang ở trong lớp phủ Slide Studio (`isStudioEmbed = true`):
 *   - Nếu đích là `/` hoặc `/dashboard` -> đóng lớp phủ để về thẳng Slide Studio.
 *   - Ngược lại tự giữ `?embed=1` để trang cha mở ngay trong lớp phủ gọn, không lộ shell cũ.
 */
export function resolveBackNavigationTarget(input: {
  currentPathname: string
  currentSearch?: string
  explicitParentHref?: string | null
  isStudioEmbed?: boolean
}): BackNavigationResolution {
  const currentSearch = input.currentSearch ?? ''
  const explicit = String(input.explicitParentHref ?? '').trim()

  let rawTarget = ''
  if (explicit && !samePathAndQuery(explicit, input.currentPathname, currentSearch)) {
    rawTarget = explicit
  } else {
    rawTarget = resolveStructuralParentHref(input.currentPathname, currentSearch)
  }

  let parsed: URL
  try {
    parsed = new URL(rawTarget, 'https://nanoai.local')
  } catch {
    parsed = new URL('/', 'https://nanoai.local')
  }

  const normalizedPath = normalizePathname(parsed.pathname)

  if (input.isStudioEmbed) {
    if (normalizedPath === '/' || normalizedPath === '/dashboard') {
      return { kind: 'close-studio-overlay' }
    }
    if (parsed.searchParams.get('embed') !== '1') {
      parsed.searchParams.set('embed', '1')
    }
  }

  const search = parsed.searchParams.toString()
  const hash = parsed.hash || ''
  return {
    kind: 'navigate',
    href: `${normalizedPath}${search ? `?${search}` : ''}${hash}`,
  }
}
