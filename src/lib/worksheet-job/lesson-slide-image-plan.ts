/** Slide đủ chữ và chưa có ảnh thì worker tạo ảnh. Slide ngắn hoặc đang chờ chữ thì bỏ qua. */
export const LESSON_SLIDE_IMAGE_MAX_ATTEMPTS = 3

export type LessonSlideImageSource = {
  title?: string
  content?: string
  teacherNotes?: string
  blocks?: Array<{ header?: string; content?: string }>
  assistantImage?: { imageUrl?: string } | null
}

export function slidePlainTextForImage(slide: LessonSlideImageSource): string {
  const parts: string[] = []
  const title = String(slide.title ?? '').trim()
  if (title) parts.push(title)
  for (const block of slide.blocks ?? []) {
    const header = String(block.header ?? '').trim()
    const content = String(block.content ?? '').trim()
    if (header || content) parts.push([header, content].filter(Boolean).join('\n'))
  }
  const content = String(slide.content ?? '').trim()
  if (content) parts.push(content)
  return parts.join('\n\n').trim()
}

export function slideNeedsServerImage(slide: LessonSlideImageSource): boolean {
  if (String(slide.teacherNotes ?? '') === 'pending-lesson-slides') return false
  if (String(slide.assistantImage?.imageUrl ?? '').trim()) return false
  return slidePlainTextForImage(slide).length >= 40
}
