'use server'

import { getUserOrBypass } from '@/lib/auth'
import { loadTeacherStudioBootstrapPg, type StudioBootstrapPayload } from '@/lib/db/teaching-studio-pg'

/** Làm mới danh sách lớp & giáo trình cho Slide Studio ngay sau khi giáo viên vừa tạo giáo trình mới trong lớp phủ. */
export async function refreshTeacherStudioBootstrapAction(): Promise<StudioBootstrapPayload | null> {
  const user = await getUserOrBypass()
  if (!user) return null
  return loadTeacherStudioBootstrapPg(user.id)
}
