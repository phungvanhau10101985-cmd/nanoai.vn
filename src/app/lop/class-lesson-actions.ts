'use server'

import { revalidatePath } from 'next/cache'
import { getUserOrBypass } from '@/lib/auth'
import { teacherCanSaveCurriculumPg } from '@/lib/db/class-teacher-curricula-pg'
import { attachTaughtLessonPg, listTeachClassesForSubjectPg, type TeachClassOption } from '@/lib/db/class-taught-lessons-pg'
import { ensureReviewAssignmentForTaughtLessonPg } from '@/lib/db/learning-path-pg'
import { prepareAndNotifyLessonReviewInBackground } from '@/lib/learning/generate-lesson-path-server'
import { tutoringClassFeatureBlock } from '@/lib/db/tutoring-package-pg'

export async function listClassesForTeaching(subjectId: string, gradeLevelId: string): Promise<TeachClassOption[]> {
  const user = await getUserOrBypass()
  if (!user) return []
  return listTeachClassesForSubjectPg(user.id, subjectId, gradeLevelId)
}

export async function attachLessonToClass(input: {
  classId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
}): Promise<{ ok: true } | { ok: false }> {
  const user = await getUserOrBypass()
  if (!user) return { ok: false }
  const allowed = await teacherCanSaveCurriculumPg(user.id, input.curriculumId)
  if (!allowed) return { ok: false }
  if ((await tutoringClassFeatureBlock(input.classId)) !== 'open') return { ok: false }
  const saved = await attachTaughtLessonPg({
    classId: input.classId,
    teacherId: user.id,
    subjectId: input.subjectId,
    curriculumId: input.curriculumId,
    lessonNo: input.lessonNo,
  })
  if (!saved.ok) return { ok: false }
  await ensureReviewAssignmentForTaughtLessonPg({
    classId: input.classId,
    teacherId: user.id,
    subjectId: input.subjectId,
    curriculumId: input.curriculumId,
    lessonNo: input.lessonNo,
  }).catch((err) => {
    console.error('[attachLessonToClass] ensure review assignment', err)
  })
  // Chạy ngầm tạo bài ôn tương tác (dùng cache shared nếu đã có) và gửi thông báo cho cô + học sinh
  void prepareAndNotifyLessonReviewInBackground({
    classId: input.classId,
    teacherId: user.id,
    subjectId: input.subjectId,
    curriculumId: input.curriculumId,
    lessonNo: input.lessonNo,
  })
  revalidatePath(`/lop/${input.classId}`)
  revalidatePath(`/lop/${input.classId}/on-bai`)
  return { ok: true }
}
