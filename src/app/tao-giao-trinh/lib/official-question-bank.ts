/**
 * Bộ câu tạo ngầm sau khi giáo trình SGK đại trà được lưu.
 * Ba bộ sách GDPT 2018 được dạy đại trà: Kết nối tri thức, Cánh diều, Chân trời sáng tạo.
 * Bài theo chủ đề và sách khác nhà xuất bản không tạo.
 * 6 trắc nghiệm (2 Dễ, 2 Trung bình, 2 Khó) và 5 tự luận, mỗi mức Bloom một bài.
 * Nằm trong 10 câu miễn phí mỗi loại. Không trừ credit. Giáo viên bấm tạo phần còn lại, hết 10 thì tính 0,5 credit.
 */

export const MASS_TEXTBOOK_SET_IDS = ['ket-noi-tri-thuc', 'canh-dieu', 'chan-troi-sang-tao'] as const

export type MassTextbookSetId = (typeof MASS_TEXTBOOK_SET_IDS)[number]

export type QuestionBankKind = 'quiz' | 'essay'

export type QuestionBankPlanItem = {
  kind: QuestionBankKind
  difficulty: string
  count: number
}

export const OFFICIAL_QUESTION_BANK_PLAN: readonly QuestionBankPlanItem[] = [
  { kind: 'quiz', difficulty: 'easy', count: 2 },
  { kind: 'quiz', difficulty: 'medium', count: 2 },
  { kind: 'quiz', difficulty: 'hard', count: 2 },
  { kind: 'essay', difficulty: 'nhan-biet', count: 1 },
  { kind: 'essay', difficulty: 'thong-hieu', count: 1 },
  { kind: 'essay', difficulty: 'van-dung-thap', count: 1 },
  { kind: 'essay', difficulty: 'van-dung-cao', count: 1 },
  { kind: 'essay', difficulty: 'thuc-te', count: 1 },
]

export const OFFICIAL_QUESTION_BANK_MAX_ATTEMPTS = 2

const MASS_TEXTBOOK_SET = new Set<string>(MASS_TEXTBOOK_SET_IDS)

export function isMassTextbookCurriculum(input: {
  textbookSetId: string | null | undefined
  lessonNumber: number | string | null | undefined
}): boolean {
  const setId = String(input.textbookSetId ?? '').trim()
  if (!MASS_TEXTBOOK_SET.has(setId)) return false
  if (input.lessonNumber == null || input.lessonNumber === '') return false
  const n = typeof input.lessonNumber === 'number' ? input.lessonNumber : Number(String(input.lessonNumber).replace(',', '.'))
  return Number.isFinite(n) && n >= 1
}

export type QuestionBankSlot = {
  kind: QuestionBankKind
  difficulty: string
}

export function missingQuestionSlots(
  existing: Array<{ type: string; difficulty: string | null }>,
  plan: readonly QuestionBankPlanItem[] = OFFICIAL_QUESTION_BANK_PLAN
): QuestionBankSlot[] {
  const counts = new Map<string, number>()
  for (const row of existing) {
    const key = `${row.type}:${row.difficulty ?? ''}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const missing: QuestionBankSlot[] = []
  for (const item of plan) {
    const have = counts.get(`${item.kind}:${item.difficulty}`) ?? 0
    const need = Math.max(0, item.count - have)
    for (let i = 0; i < need; i++) missing.push({ kind: item.kind, difficulty: item.difficulty })
  }
  return missing
}
