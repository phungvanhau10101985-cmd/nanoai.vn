import { sanitizeLoginNext } from '@/lib/auth/sanitize-login-next'

export const ALLOWED_CURRICULUM_RETURN_QUERY_KEYS = [
  'tab',
  'openCurriculum',
  'lesson',
  'classId',
  'subject',
  'grade',
  'view',
] as const

const TEACHER_EDUCATION_PATH_PREFIXES = [
  '/giao-trinh',
  '/tao-giao-trinh',
  '/lop',
  '/tao-bai-thi',
  '/tao-bai-tap-ve-nha',
  '/tro-choi',
] as const

function firstQueryValue(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return String(v[0] ?? '').trim()
  return String(v ?? '').trim()
}

/**
 * Giữ lại các tham số điều hướng quan trọng (tab, openCurriculum, lesson, classId, subject, grade, view)
 * khi giáo viên chưa đăng nhập bấm Đăng nhập từ LadiPage giáo trình.
 */
export function buildCurriculumLoginReturnPath(
  basePath: string,
  searchParams?: Record<string, string | string[] | undefined>
): string {
  const cleanBase = basePath.trim() || '/giao-trinh'
  if (!searchParams) return sanitizeLoginNext(cleanBase)

  const q = new URLSearchParams()
  for (const key of ALLOWED_CURRICULUM_RETURN_QUERY_KEYS) {
    const val = firstQueryValue(searchParams[key])
    if (val) q.set(key, val)
  }
  const qs = q.toString()
  return sanitizeLoginNext(qs ? `${cleanBase}?${qs}` : cleanBase)
}

/**
 * Nhận diện đường dẫn sau đăng nhập thuộc cụm giáo dục / giáo viên để hiển thị ngữ cảnh thân thiện trên /auth/login.
 */
export function isTeacherEducationLoginTarget(nextPath: string | null | undefined): boolean {
  const normalized = sanitizeLoginNext(nextPath)
  const pathname = (normalized.split(/[?#]/, 1)[0] || '/').replace(/\/+$/, '') || '/'
  return TEACHER_EDUCATION_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Nội dung email gửi tự động cho giáo viên khi họ để lại email trên trang mobile lead để nhận link mở trên máy tính.
 */
export function buildCurriculumMobileLeadTeacherMail(input: {
  name: string
  subject: string
  appOrigin: string
}): { subject: string; text: string; html: string } {
  const origin = input.appOrigin.trim().replace(/\/+$/, '') || 'https://nanoai.vn'
  const link = `${origin}/giao-trinh`
  const safeName = input.name.trim() || 'Thầy/Cô'
  const safeSubject = input.subject.trim() || 'giảng dạy'

  const emailSubject = 'Link mở Phòng Giáo Trình AI trên máy tính — NanoAI'
  const text = [
    `Chào ${safeName},`,
    '',
    `Đây là link mở Phòng Giáo Trình AI trên máy tính (laptop/PC) để hỗ trợ môn ${safeSubject}:`,
    link,
    '',
    '• Miễn phí 2 bài giáo trình SGK mới mỗi ngày (không cần mật khẩu, đăng nhập bằng Google hoặc Email OTP).',
    '• Có sẵn slide theo tiết, 2 màn giáo viên & học sinh tách riêng, đồ thị, thí nghiệm PhET và phiếu bài tập.',
    '',
    'Trân trọng,',
    'NanoAI Giáo Trình',
  ].join('\n')

  const html = `
<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827;max-width:560px">
  <p>Chào <b>${escapeHtml(safeName)}</b>,</p>
  <p>Đây là link mở <b>Phòng Giáo Trình AI</b> trên máy tính (laptop/PC) để hỗ trợ môn <b>${escapeHtml(safeSubject)}</b>:</p>
  <p style="margin:20px 0">
    <a href="${escapeHtml(link)}" style="display:inline-block;background:#5b3cc4;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">
      Mở Giáo trình AI trên máy tính
    </a>
  </p>
  <p style="font-size:13px;color:#4b5563">Hoặc copy đường dẫn: <a href="${escapeHtml(link)}" style="color:#5b3cc4">${escapeHtml(link)}</a></p>
  <ul style="font-size:14px;color:#374151;padding-left:20px">
    <li>Miễn phí <b>2 bài giáo trình SGK mới mỗi ngày</b> (đăng nhập Google hoặc Email OTP, không cần mật khẩu).</li>
    <li>Có sẵn slide theo tiết, 2 màn giáo viên &amp; học sinh tách riêng, đồ thị, thí nghiệm PhET và phiếu bài tập.</li>
  </ul>
  <p style="font-size:13px;color:#6b7280;margin-top:24px">Trân trọng,<br/>NanoAI Giáo Trình</p>
</div>`.trim()

  return { subject: emailSubject, text, html }
}
