import { ensureSharedLessonSlidesForUser } from '@/app/tao-giao-trinh/actions'

export type PrepareLessonMaterialsResult = {
  lessonNo: number
  slideCount: number
  error: string
}

/** Soạn slide chữ dùng chung của một tiết để lần mở sau đọc bản đã lưu. */
export async function runPrepareLessonMaterials(
  userId: string,
  curriculumId: string,
  lessonNo: number
): Promise<PrepareLessonMaterialsResult> {
  const prepared = await ensureSharedLessonSlidesForUser(userId, curriculumId, lessonNo)
  if (!prepared || !('success' in prepared) || !prepared.success || !Array.isArray(prepared.slides)) {
    const error = prepared && 'error' in prepared ? String(prepared.error || '') : 'Không tạo được slide chữ của tiết.'
    return { lessonNo, slideCount: 0, error }
  }
  return { lessonNo, slideCount: prepared.slides.length, error: '' }
}
