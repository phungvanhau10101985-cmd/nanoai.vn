import type { CSSProperties } from 'react'
import { canonicalGradeLevelId } from './curriculum-subjects'

/** Bậc chữ chiếu lớp. Giáo viên và học sinh dùng cùng bậc để xuống dòng khớp nhau. */
export type SlideProjectionBand = 'early' | 'primary' | 'middle' | 'high' | 'higher'

export type SlideProjectionType = {
  body: string
  title: string
  header: string
  leading: string
  weight: string
  headerWeight: string
}

const TYPE: Record<SlideProjectionBand, SlideProjectionType> = {
  /** Mầm non và lớp 1–2: chữ to, nét đậm, nhìn từ cuối lớp. */
  early: { body: '32px', title: '42px', header: '24px', leading: '1.45', weight: '700', headerWeight: '700' },
  /** Tiểu học 3–5. */
  primary: { body: '28px', title: '36px', header: '22px', leading: '1.5', weight: '600', headerWeight: '700' },
  /** THCS. Mặc định khi chưa biết khối. */
  middle: { body: '24px', title: '32px', header: '20px', leading: '1.55', weight: '600', headerWeight: '700' },
  /** THPT và nghề. */
  high: { body: '22px', title: '30px', header: '18px', leading: '1.55', weight: '500', headerWeight: '700' },
  /** Đại học. */
  higher: { body: '21px', title: '28px', header: '17px', leading: '1.6', weight: '500', headerWeight: '700' },
}

export function slideProjectionBand(gradeLevelId: string | null | undefined): SlideProjectionBand {
  const key = canonicalGradeLevelId(String(gradeLevelId ?? '').trim())
  if (!key || key === 'khac') return 'middle'
  if (key.startsWith('nha-tre') || key.startsWith('mau-giao')) return 'early'
  const lop = /^lop-(\d+)$/.exec(key)
  if (lop) {
    const n = Number(lop[1])
    if (n <= 2) return 'early'
    if (n <= 5) return 'primary'
    if (n <= 9) return 'middle'
    return 'high'
  }
  if (key === 'hoc-nghe' || key === 'trung-cap' || key === 'cao-dang') return 'high'
  if (key === 'dai-hoc' || key === 'cao-hoc' || key === 'tien-si') return 'higher'
  return 'middle'
}

export function slideProjectionType(gradeLevelId: string | null | undefined): SlideProjectionType {
  return TYPE[slideProjectionBand(gradeLevelId)]
}

/** Biến chữ dùng chung. Không bật kerning — chuột ảo đếm ký tự theo vị trí thật. */
export function slideProjectionStyle(gradeLevelId: string | null | undefined): CSSProperties {
  const type = slideProjectionType(gradeLevelId)
  return {
    ['--slide-body' as string]: type.body,
    ['--slide-title' as string]: type.title,
    ['--slide-header' as string]: type.header,
    ['--slide-leading' as string]: type.leading,
    ['--slide-weight' as string]: type.weight,
    ['--slide-header-weight' as string]: type.headerWeight,
  }
}
