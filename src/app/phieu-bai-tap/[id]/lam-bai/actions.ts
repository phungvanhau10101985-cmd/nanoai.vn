'use server'

import { getUserForAction } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { parseWorksheetMarkdown } from '@/lib/parse-worksheet-markdown'
import { worksheetDisplayMarkdownFromDb } from '@/app/tao-giao-trinh/lib/merge-worksheet-content'
import { getServerDictionary } from '@/lib/i18n/server'
import { isPgConfigured } from '@/lib/db/pool'
import { classMemberExistsPg, classWorksheetLinkExistsPg } from '@/lib/db/classes-pg'
import { actingStudentUserId } from '@/lib/lop/lop-viewer'
import {
  fetchWorksheetSheetMinimalByIdFromPg,
  upsertWorksheetSubmissionPg,
} from '@/lib/db/worksheet-pg'

export async function submitWorksheet(
  worksheetId: string,
  classId: string,
  answersJson: { quiz?: Record<string, number>; essay?: Record<string, string> }
) {
  const result = await getUserForAction()
  if ('error' in result) return { error: result.error }
  const { user } = result

  if (!isPgConfigured()) {
    return { error: 'Chưa cấu hình cơ sở dữ liệu.' }
  }

  const actorId = await actingStudentUserId(user.id, classId)
  const memberOk = await classMemberExistsPg(classId, actorId)
  if (memberOk !== true) {
    return { error: 'Bạn chưa tham gia lớp này.' }
  }

  const linkOk = await classWorksheetLinkExistsPg(classId, worksheetId)
  if (linkOk !== true) {
    return { error: 'Phiếu chưa được gán cho lớp.' }
  }

  const wsRow = await fetchWorksheetSheetMinimalByIdFromPg(worksheetId)
  if (!wsRow) return { error: 'Không tìm thấy phiếu bài tập.' }

  const qids = wsRow.question_ids
  const displayMd =
    qids.length > 0
      ? await worksheetDisplayMarkdownFromDb(wsRow.content_markdown ?? '', qids)
      : (wsRow.content_markdown ?? '')
  const parsed = parseWorksheetMarkdown(displayMd)
  if (parsed.quiz.length === 0 && parsed.essay.length === 0) {
    const { t } = getServerDictionary()
    return { error: t.classes.worksheetSubmitNoInteractiveError }
  }

  // Điểm luôn tính lại phía server từ đáp án trong DB — không tin số client gửi lên.
  const quizIn = answersJson?.quiz && typeof answersJson.quiz === 'object' ? answersJson.quiz : {}
  const essayIn = answersJson?.essay && typeof answersJson.essay === 'object' ? answersJson.essay : {}
  const quiz: Record<string, number> = {}
  for (const q of parsed.quiz) {
    const v = (quizIn as Record<string, unknown>)[String(q.index)]
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < q.options.length) {
      quiz[String(q.index)] = v
    }
  }
  const essay: Record<string, string> = {}
  for (const e of parsed.essay) {
    const v = (essayIn as Record<string, unknown>)[String(e.index)]
    if (typeof v === 'string') essay[String(e.index)] = v.slice(0, 20_000)
  }
  const quizScore = parsed.quiz.reduce(
    (acc, q) => acc + (quiz[String(q.index)] === q.correctIndex ? 1 : 0),
    0
  )
  const quizTotal = parsed.quiz.length

  const ok = await upsertWorksheetSubmissionPg({
    worksheetId,
    classId,
    userId: actorId,
    answersJson: { quiz, essay },
    quizScore,
    quizTotal,
  })
  if (ok !== true) {
    return { error: 'Không lưu được bài nộp.' }
  }

  revalidatePath(`/lop/${classId}`)
  revalidatePath(`/lop/${classId}/phieu-bai-tap`)
  revalidatePath(`/phieu-bai-tap/${worksheetId}/ket-qua`)
  return { success: true }
}
