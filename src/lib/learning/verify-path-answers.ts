import { GoogleGenerativeAI } from '@google/generative-ai'
import { GEMINI_25_FLASH_NO_THINKING } from '@/lib/gemini-config'
import { trackFromUsageMetadata } from '@/lib/track-ai-usage'
import { stripJsonCodeFences, type LearningPathJson } from './path-schema'

/**
 * Bước kiểm tra chéo đáp án bằng Gemini Flash cho các câu hỏi trắc nghiệm / đúng-sai / điền từ
 * trước khi xuất bản lộ trình tự động — đặc biệt quan trọng với Toán / Lý / Hóa.
 * Nếu gọi AI kiểm tra gặp lỗi mạng hoặc JSON không hợp lệ, giữ nguyên bản gốc an toàn.
 */
export async function verifyAndFixLearningPathAnswers(input: {
  path: LearningPathJson
  slideMarkdown: string
  apiKey: string
  userId?: string | null
}): Promise<LearningPathJson> {
  const checkable = input.path.steps
    .filter((s) => s.type === 'mcq' || s.type === 'true_false' || s.type === 'fill_blank')
    .map((s) => {
      if (s.type === 'mcq') {
        return {
          id: s.id,
          type: s.type,
          question: s.question,
          options: s.options,
          correctIndex: s.correctIndex,
          explanation: s.explanation,
        }
      }
      if (s.type === 'true_false') {
        return {
          id: s.id,
          type: s.type,
          statement: s.statement,
          correctAnswer: s.correctAnswer,
          explanation: s.explanation,
        }
      }
      return {
        id: s.id,
        type: s.type,
        sentence: s.sentence,
        wordBank: s.wordBank,
        correctWord: s.correctWord,
        explanation: s.explanation,
      }
    })

  if (checkable.length === 0) return input.path

  const prompt = `Bạn là giáo viên thẩm định chuyên môn. Hãy kiểm tra lại đáp án của từng câu hỏi dưới đây so với nội dung slide và kiến thức chuẩn (đặc biệt tính toán Toán/Lý/Hóa).
CHỈ trả về danh sách những câu BỊ SAI ĐÁP ÁN trong mảng "fixes". Nếu tất cả đều đúng, trả {"fixes": []}.
Không markdown, chỉ JSON hợp lệ theo schema:
{
  "fixes": [
    { "id": "s3", "correctIndex": 2, "explanation": "Lời giải chuẩn ngắn gọn" },
    { "id": "s4", "correctAnswer": false, "explanation": "Lời giải chuẩn ngắn gọn" },
    { "id": "s5", "correctWord": "từ đúng nằm trong wordBank", "explanation": "Lời giải chuẩn ngắn gọn" }
  ]
}

NỘI DUNG SLIDE GỐC:
---
${input.slideMarkdown.slice(0, 7000)}
---

CÁC CÂU CẦN KIỂM TRA:
${JSON.stringify(checkable)}`

  try {
    const genAI = new GoogleGenerativeAI(input.apiKey)
    const model = genAI.getGenerativeModel({
      ...GEMINI_25_FLASH_NO_THINKING,
      generationConfig: { temperature: 0.05, responseMimeType: 'application/json' },
    })
    const res = await model.generateContent(prompt)
    void trackFromUsageMetadata(
      res.response.usageMetadata,
      GEMINI_25_FLASH_NO_THINKING.model,
      'learning-path-verify-answers',
      input.userId ?? null
    )
    const raw = res.response.text()?.trim() ?? ''
    if (!raw) return input.path
    const parsed = JSON.parse(stripJsonCodeFences(raw)) as {
      fixes?: Array<{
        id?: string
        correctIndex?: number
        correctAnswer?: boolean
        correctWord?: string
        explanation?: string
      }>
    }
    if (!Array.isArray(parsed?.fixes) || parsed.fixes.length === 0) {
      return input.path
    }

    const fixById = new Map(
      parsed.fixes
        .filter((f) => typeof f?.id === 'string' && f.id.trim())
        .map((f) => [String(f.id).trim(), f])
    )
    if (fixById.size === 0) return input.path

    const updatedSteps = input.path.steps.map((step) => {
      const fix = fixById.get(step.id)
      if (!fix) return step
      if (
        step.type === 'mcq' &&
        typeof fix.correctIndex === 'number' &&
        Number.isInteger(fix.correctIndex) &&
        fix.correctIndex >= 0 &&
        fix.correctIndex < step.options.length
      ) {
        return {
          ...step,
          correctIndex: fix.correctIndex,
          explanation:
            typeof fix.explanation === 'string' && fix.explanation.trim()
              ? fix.explanation.trim()
              : step.explanation,
        }
      }
      if (step.type === 'true_false' && typeof fix.correctAnswer === 'boolean') {
        return {
          ...step,
          correctAnswer: fix.correctAnswer,
          explanation:
            typeof fix.explanation === 'string' && fix.explanation.trim()
              ? fix.explanation.trim()
              : step.explanation,
        }
      }
      if (
        step.type === 'fill_blank' &&
        typeof fix.correctWord === 'string' &&
        fix.correctWord.trim() &&
        step.wordBank.includes(fix.correctWord.trim())
      ) {
        return {
          ...step,
          correctWord: fix.correctWord.trim(),
          explanation:
            typeof fix.explanation === 'string' && fix.explanation.trim()
              ? fix.explanation.trim()
              : step.explanation,
        }
      }
      return step
    })

    return { ...input.path, steps: updatedSteps }
  } catch (err) {
    console.warn('[verifyAndFixLearningPathAnswers] skipped:', err)
    return input.path
  }
}
