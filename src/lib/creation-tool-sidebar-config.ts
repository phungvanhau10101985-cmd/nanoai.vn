/**
 * Sidebar trái cho các trang “tạo”: nút quay lại, menu cùng nhóm / giáo trình, công cụ phổ biến.
 */
import type { ToolKey } from '@/lib/i18n/dictionaries'
import { NAV_GROUPS } from '@/lib/nav-config'

export type CreationRelatedItem = { href: string; labelKey: ToolKey }

const CURRICULUM_PLAN_LINK: CreationRelatedItem = { href: '/account/plan', labelKey: 'curriculum_plan' }
const STUDENT_PLAN_LINK: CreationRelatedItem = { href: '/account/plan', labelKey: 'student_study_package' }

const CURRICULUM_RELATED: Record<string, CreationRelatedItem[]> = {
  '/tao-bai-thi': [
    { href: '/giao-trinh', labelKey: 'my_curricula' },
    CURRICULUM_PLAN_LINK,
    { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
    { href: '/tro-choi', labelKey: 'classroom_game' },
    { href: '/ho-tro-lam-bai', labelKey: 'homework_help' },
    { href: '/gia-su-ai', labelKey: 'ai_tutor' },
    { href: '/lop', labelKey: 'classes' },
  ],
  '/tao-bai-tap-ve-nha': [
    { href: '/giao-trinh', labelKey: 'my_curricula' },
    CURRICULUM_PLAN_LINK,
    { href: '/tao-bai-thi', labelKey: 'online_exam' },
    { href: '/tro-choi', labelKey: 'classroom_game' },
    { href: '/ho-tro-lam-bai', labelKey: 'homework_help' },
    { href: '/gia-su-ai', labelKey: 'ai_tutor' },
    { href: '/lop', labelKey: 'classes' },
  ],
  '/tao-giao-trinh': [
    { href: '/giao-trinh', labelKey: 'my_curricula' },
    CURRICULUM_PLAN_LINK,
    { href: '/tao-bai-thi', labelKey: 'online_exam' },
    { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
    { href: '/tro-choi', labelKey: 'classroom_game' },
    { href: '/lop', labelKey: 'classes' },
  ],
  '/giao-trinh': [
    { href: '/tao-giao-trinh', labelKey: 'create_curriculum' },
    CURRICULUM_PLAN_LINK,
    { href: '/tao-bai-thi', labelKey: 'online_exam' },
    { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
    { href: '/tro-choi', labelKey: 'classroom_game' },
    { href: '/lop', labelKey: 'classes' },
  ],
  '/tro-choi': [
    { href: '/lop', labelKey: 'classes' },
    { href: '/giao-trinh', labelKey: 'my_curricula' },
    CURRICULUM_PLAN_LINK,
    { href: '/tao-bai-thi', labelKey: 'online_exam' },
    { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
  ],
  '/lop/tao': [
    { href: '/lop', labelKey: 'classes' },
    { href: '/giao-trinh', labelKey: 'my_curricula' },
    CURRICULUM_PLAN_LINK,
    { href: '/tao-bai-thi', labelKey: 'online_exam' },
    { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
    { href: '/tro-choi', labelKey: 'classroom_game' },
  ],
  '/lop': [
    { href: '/giao-trinh', labelKey: 'my_curricula' },
    CURRICULUM_PLAN_LINK,
    { href: '/tao-bai-thi', labelKey: 'online_exam' },
    { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
    { href: '/tro-choi', labelKey: 'classroom_game' },
  ],
  '/ho-tro-lam-bai': [
    STUDENT_PLAN_LINK,
    { href: '/gia-su-ai', labelKey: 'ai_tutor' },
    { href: '/lop', labelKey: 'classes' },
  ],
  '/gia-su-ai': [
    STUDENT_PLAN_LINK,
    { href: '/ho-tro-lam-bai', labelKey: 'homework_help' },
    { href: '/lop', labelKey: 'classes' },
  ],
}

/** Menu liên quan cho trang bài tập về nhà theo lớp `/lop/[id]/gan-phieu`. */
export const GAN_PHIEU_RELATED: CreationRelatedItem[] = [
  { href: '/giao-trinh', labelKey: 'my_curricula' },
  CURRICULUM_PLAN_LINK,
  { href: '/tao-bai-thi', labelKey: 'online_exam' },
  { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
  { href: '/tro-choi', labelKey: 'classroom_game' },
  { href: '/lop', labelKey: 'classes' },
]

function normalizePath(path: string) {
  const p = path.replace(/\/$/, '') || '/'
  return p
}

function siblingsFromNav(path: string): CreationRelatedItem[] {
  for (const group of NAV_GROUPS) {
    for (const link of group.links) {
      if (link.href === path) {
        return group.links.filter((l) => l.href !== path).map((l) => ({ href: l.href, labelKey: l.labelKey }))
      }
      if (link.subLinks) {
        for (const sub of link.subLinks) {
          if (sub.href === path) {
            return link.subLinks
              .filter((s) => s.href !== path)
              .map((s) => ({ href: s.href, labelKey: s.labelKey }))
          }
        }
      }
    }
  }
  return []
}

/**
 * Liên quan chặt (giáo trình, lớp, hỗ trợ làm bài). Không gồm cả nhóm nav lớn.
 * Picker desktop dùng hàm này để không kéo mọi công cụ cùng mục lên trên.
 */
export function getExplicitCreationRelatedLinks(currentHref: string): CreationRelatedItem[] {
  const path = normalizePath(currentHref)
  if (CURRICULUM_RELATED[path]) return CURRICULUM_RELATED[path]
  if (path === '/cai-dat-hien-thi-ket-qua-anh') {
    return [
      { href: '/thu-do-online', labelKey: 'try_on' },
      { href: '/phuc-dung-anh', labelKey: 'restore_image' },
      { href: '/lam-net-anh', labelKey: 'enhance_image' },
      { href: '/lam-dep-anh', labelKey: 'beautify_image' },
    ]
  }
  /** HS làm bài thi online — menu liên quan (lớp, giáo trình). */
  if (path.startsWith('/lam-bai/')) {
    return [
      { href: '/lop', labelKey: 'classes' },
      { href: '/giao-trinh', labelKey: 'my_curricula' },
      CURRICULUM_PLAN_LINK,
      { href: '/tao-bai-thi', labelKey: 'online_exam' },
      { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
      { href: '/ho-tro-lam-bai', labelKey: 'homework_help' },
      { href: '/gia-su-ai', labelKey: 'ai_tutor' },
    ]
  }
  /** Trang xem phiếu / lời giải /phieu-bai-tap/[id] */
  if (path.startsWith('/phieu-bai-tap/')) {
    return [
      { href: '/giao-trinh', labelKey: 'my_curricula' },
      CURRICULUM_PLAN_LINK,
      { href: '/tao-bai-thi', labelKey: 'online_exam' },
      { href: '/tao-bai-tap-ve-nha', labelKey: 'homework_online' },
      { href: '/lop', labelKey: 'classes' },
    ]
  }
  /** Chi tiết lớp /lop/[id] — cùng menu liên quan với /lop */
  if (
    path.startsWith('/lop/') &&
    path !== '/lop/tao' &&
    path !== '/lop/tham-gia'
  ) {
    return CURRICULUM_RELATED['/lop'] ?? []
  }
  return []
}

export function getCreationRelatedLinks(currentHref: string): CreationRelatedItem[] {
  const explicit = getExplicitCreationRelatedLinks(currentHref)
  if (explicit.length > 0) return explicit
  return siblingsFromNav(normalizePath(currentHref))
}

/** Công cụ nhiều người dùng — hiển thị dưới cùng sidebar. */
export const CREATION_SIDEBAR_POPULAR_LINKS: CreationRelatedItem[] = [
  { href: '/thu-do-online', labelKey: 'try_on' },
  { href: '/tao-anh-tu-chu', labelKey: 'text_to_image' },
  { href: '/tao-infographic-tu-sach', labelKey: 'infographic_from_book' },
  { href: '/du-anh-tu-phac-thao', labelKey: 'sketch_to_image' },
  { href: '/xoa-nen-png', labelKey: 'remove_bg_png' },
  { href: '/phuc-dung-anh', labelKey: 'restore_image' },
  { href: '/dich-anh-tai-lieu', labelKey: 'translate_document_image' },
  { href: '/cai-dat-hien-thi-ket-qua-anh', labelKey: 'image_result_display' },
  { href: '/hoc-tieng-anh-ai', labelKey: 'ai_language_learning' },
  { href: '/hoc-tieng-viet', labelKey: 'ai_learn_vietnamese' },
  { href: '/hoc-tieng-trung', labelKey: 'ai_learn_chinese' },
  { href: '/hoc-tieng-nhat', labelKey: 'ai_learn_japanese' },
  { href: '/hoc-tieng-han', labelKey: 'ai_learn_korean' },
  { href: '/ghi-am-bao-cao-cuoc-hop', labelKey: 'meeting_recorder_report' },
]
