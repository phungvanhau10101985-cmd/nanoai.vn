import { syncCurriculumIntoMatchingClasses } from '@/lib/db/class-teacher-curricula-pg'
import { isPgConfigured } from '@/lib/db/pool'
import {
  deleteUserHiddenCurriculumPg,
  fetchWorksheetCurriculumRowByIdPg,
  upsertUserOpenedCurriculumPg,
} from '@/lib/db/tao-giao-trinh-curriculum-pg'
import { isValidUuidString } from '@/lib/validate-uuid'

export type AttachTeacherCurriculumOptions = {
  userId: string
  curriculumId: string
  openedAtIso?: string
  buyerSource?: { source: string; detail: string } | null
  skipExistenceCheck?: boolean
}

/**
 * Gắn ngay một giáo trình vào tài khoản giáo viên:
 * bỏ ẩn nếu từng ẩn, ghi nhận đã mở trong `user_opened_curricula`,
 * rồi đồng bộ vào mọi lớp cùng môn và cùng khối mà giáo viên đang dạy.
 */
export async function attachTeacherCurriculum(
  opts: AttachTeacherCurriculumOptions,
): Promise<{ error?: string }> {
  const accountId = opts.userId.trim()
  const id = opts.curriculumId.trim()
  if (!isValidUuidString(accountId) || !isValidUuidString(id)) {
    return { error: 'Mã giáo trình không hợp lệ.' }
  }
  if (!isPgConfigured()) return { error: 'DATABASE_URL is not set' }

  if (!opts.skipExistenceCheck) {
    const row = await fetchWorksheetCurriculumRowByIdPg(id)
    if (!row) return { error: 'Không tìm thấy giáo trình.' }
  }

  const unhide = await deleteUserHiddenCurriculumPg(accountId, id)
  if (unhide.error) return { error: unhide.error }

  const openedAt = opts.openedAtIso?.trim() || new Date().toISOString()
  const opened = await upsertUserOpenedCurriculumPg(accountId, id, openedAt, opts.buyerSource ?? null)
  if (opened.error) return { error: opened.error }

  await syncCurriculumIntoMatchingClasses({ teacherId: accountId, curriculumId: id })
  return {}
}

/**
 * Gắn một giáo trình có sẵn vào danh sách của tài khoản:
 * bỏ ẩn nếu từng ẩn, ghi lần mở, rồi đưa vào các lớp cùng môn và cùng khối.
 */
export async function attachOpenedCurriculumToAccount(
  userId: string,
  curriculumId: string,
): Promise<{ error?: string }> {
  return attachTeacherCurriculum({ userId, curriculumId })
}
