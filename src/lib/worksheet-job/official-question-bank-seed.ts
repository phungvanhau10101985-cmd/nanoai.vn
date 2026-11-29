import { stripCurriculumOriginalBodyMarker } from '@/app/tao-giao-trinh/lib/curriculum-original-body'
import { missingQuestionSlots } from '@/app/tao-giao-trinh/lib/official-question-bank'
import { recordPaidWorksheetQuestion } from '@/lib/db/worksheet-ai-quota-pg'
import {
  fetchOfficialQuestionBankCurriculumPg,
  fetchQuestionDifficultyRowsPg,
} from '@/lib/db/official-question-bank-pg'
import {
  fetchLatestWorksheetSheetByCurriculumIdPg,
  fetchWorksheetQuestionIdsByCurriculumColumnFromPg,
} from '@/lib/db/worksheet-pg'
import { runWorksheetVerifyForSheet } from '@/lib/worksheet-verify/run-worksheet-verify-for-sheet'
import {
  createOneEssay,
  createOneQuiz,
  saveQuestionsOntoCurriculumSheet,
  type StepByStepParams,
} from '@/lib/worksheet-job/step-by-step-handler'

export type OfficialQuestionBankSeedResult = {
  complete: boolean
  created: number
  worksheetId: string | null
  error: string
}

type StoredQuestion = { type: string; difficulty: string | null; content_json: unknown }

function quizPromptRows(rows: StoredQuestion[]): Array<{ question: string; options?: string[] }> {
  return rows
    .filter((row) => row.type === 'quiz')
    .map((row) => {
      const content = row.content_json as { question?: string; options?: string[] } | null
      return {
        question: String(content?.question ?? ''),
        options: Array.isArray(content?.options) ? content.options.slice(0, 4) : [],
      }
    })
    .filter((row) => row.question.trim().length > 0)
}

function essayPromptRows(rows: StoredQuestion[]): string[] {
  return rows
    .filter((row) => row.type === 'essay')
    .map((row) => String((row.content_json as { problem?: string } | null)?.problem ?? '').trim())
    .filter(Boolean)
}

/**
 * Tạo phần còn thiếu của bộ 6 trắc nghiệm + 5 tự luận, mỗi mức tự luận một bài.
 * Không trừ credit. Bộ đếm suất vẫn tăng, nên phần còn lại trong 10 câu miễn phí giáo viên bấm tạo, hết suất thì tính phí.
 */
export async function runOfficialQuestionBankSeed(
  userId: string,
  curriculumId: string
): Promise<OfficialQuestionBankSeedResult> {
  const curriculum = await fetchOfficialQuestionBankCurriculumPg(curriculumId)
  if (!curriculum) return { complete: false, created: 0, worksheetId: null, error: 'Không thấy giáo trình.' }
  const markdown = stripCurriculumOriginalBodyMarker(curriculum.contentMarkdown).trim()
  if (!markdown) return { complete: false, created: 0, worksheetId: null, error: 'Giáo trình chưa có nội dung.' }

  const ownerId = curriculum.userId || userId
  let known = await fetchQuestionDifficultyRowsPg(curriculumId)
  const slots = missingQuestionSlots(known)
  const createdIds: string[] = []
  const errors: string[] = []
  const baseParams: StepByStepParams = {
    curriculumMarkdown: markdown,
    topic: curriculum.topic,
    subjectId: curriculum.subjectId,
    gradeLevelId: curriculum.gradeLevelId,
    curriculumId,
    lessonTopics: curriculum.lessonTopics,
    count: 1,
    difficulty: 'medium',
    createdIn: 'worksheet',
    quizUsageFeature: 'worksheet-seed-quiz-gemini-pro',
    essayUsageFeature: 'worksheet-seed-essay-gemini-pro',
  }

  for (const slot of slots) {
    try {
      const created =
        slot.kind === 'quiz'
          ? await createOneQuiz(ownerId, { ...baseParams, difficulty: slot.difficulty }, quizPromptRows(known), known.length)
          : await createOneEssay(ownerId, { ...baseParams, difficulty: slot.difficulty }, essayPromptRows(known), known.length)
      if (!created?.id) {
        errors.push(`${slot.kind}:${slot.difficulty}`)
        continue
      }
      try {
        await recordPaidWorksheetQuestion(curriculumId, slot.kind)
      } catch (quotaError) {
        console.error('[official-question-bank] quota', quotaError)
      }
      createdIds.push(created.id)
      known = await fetchQuestionDifficultyRowsPg(curriculumId)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      errors.push(`${slot.kind}:${slot.difficulty} ${message}`)
    }
  }

  const allIds = (await fetchWorksheetQuestionIdsByCurriculumColumnFromPg(curriculumId)) ?? createdIds
  const sheet = await fetchLatestWorksheetSheetByCurriculumIdPg(curriculumId)
  const onSheet = new Set((sheet?.question_ids ?? []).filter(Boolean))
  const toAdd = allIds.filter((id) => !onSheet.has(id))
  let worksheetId = sheet?.id ?? null
  if (toAdd.length > 0) {
    const saved = await saveQuestionsOntoCurriculumSheet({
      userId: ownerId,
      curriculumId,
      topic: curriculum.topic,
      subjectId: curriculum.subjectId,
      gradeLevelId: curriculum.gradeLevelId,
      newIds: toAdd,
    })
    worksheetId = saved.worksheetId
  }
  if (worksheetId && (createdIds.length > 0 || toAdd.length > 0)) {
    try {
      await runWorksheetVerifyForSheet(worksheetId, { curriculumMarkdownOverride: markdown })
    } catch (error) {
      console.error('[official-question-bank] verify', error)
    }
  }

  const remaining = missingQuestionSlots(await fetchQuestionDifficultyRowsPg(curriculumId))
  return {
    complete: remaining.length === 0,
    created: createdIds.length,
    worksheetId,
    error: remaining.length === 0 ? '' : errors.join('; ') || 'Chưa đủ bộ câu.',
  }
}
