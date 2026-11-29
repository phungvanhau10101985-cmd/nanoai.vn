/**
 * Cỡ chữ chiếu theo biến --slide-* (cùng một bậc trên GV và HS).
 * Không theo chiều rộng cửa sổ, không bật kerning — chuột ảo cần cùng chỗ xuống dòng.
 * Chuỗi class viết liền để Tailwind nhìn thấy đủ tên.
 */
export const SLIDE_SYNC_MARKDOWN_CLASS =
  'box-border w-full max-w-full min-w-0 text-left text-[length:var(--slide-body,24px)] font-[number:var(--slide-weight,600)] leading-[var(--slide-leading,1.55)] tracking-[0.01em] [font-kerning:none] [font-variant-ligatures:none] whitespace-pre-wrap break-words space-y-3 [&_p]:my-0 [&_p]:text-[length:var(--slide-body,24px)] [&_p]:font-[number:var(--slide-weight,600)] [&_p]:leading-[var(--slide-leading,1.55)] [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_li]:text-[length:var(--slide-body,24px)] [&_li]:font-[number:var(--slide-weight,600)] [&_li]:leading-[var(--slide-leading,1.55)]'

export const POINTER_PROSE_ROOT_ATTR = 'data-pointer-prose-root'

/** Khung slide GV và HS dùng chung — chuột ảo lấy tỷ lệ trong khung này, không tính nút riêng của giáo viên. */
export const SLIDE_POINTER_CHAIN_CARD_CLASS = 'box-border rounded-xl border p-5'
export const SLIDE_POINTER_CHAIN_TITLE_CLASS = 'mb-3 box-border w-full max-w-full break-words text-[length:var(--slide-title,32px)] font-bold leading-tight tracking-tight [font-kerning:none]'
export const SLIDE_POINTER_CHAIN_BLOCKS_CLASS = 'space-y-5'
export const SLIDE_POINTER_CHAIN_BLOCK_CLASS = 'border-t pt-4 first:border-t-0 first:pt-0'
export const SLIDE_POINTER_CHAIN_HEADER_CLASS = 'mb-2 text-[length:var(--slide-header,20px)] font-[number:var(--slide-header-weight,700)] leading-snug tracking-normal [font-kerning:none]'

export const SLIDE_POINTER_SINGLE_TITLE_CLASS =
  'mb-4 w-full break-words text-[length:var(--slide-title,32px)] font-bold leading-tight tracking-tight [font-kerning:none]'
export const SLIDE_POINTER_SINGLE_BLOCKS_CLASS = 'space-y-5'
/** overflow-clip: bo góc vẫn cắt, nhưng không lập khung cuộn — overflow-hidden làm thẻ nháy mỗi ký tự trên Windows. */
export const SLIDE_POINTER_SINGLE_BLOCK_CLASS = 'relative overflow-clip rounded-lg border'
export const SLIDE_POINTER_SINGLE_HEADER_CLASS =
  'flex min-h-12 items-center gap-2 border-b px-4 py-3 text-[length:var(--slide-header,20px)] font-[number:var(--slide-header-weight,700)] leading-snug tracking-normal [font-kerning:none]'
export const SLIDE_POINTER_SINGLE_BODY_CLASS = 'p-4'
