import {
  isGradedStepType,
  type ConceptCardStep,
  type LearningPathJson,
  type LearningStep,
  type StudentSiblingMcq,
} from './path-schema'

export type StudentAnswerPayload =
  | { kind: 'ack' }
  | { kind: 'hook'; selectedIndex: number }
  | { kind: 'mcq'; selectedIndex: number }
  | { kind: 'true_false'; answer: boolean }
  | { kind: 'fill_blank'; word: string }
  | { kind: 'match_pairs'; pairs: Array<{ left: string; right: string }> }
  | { kind: 'order_steps'; order: string[] }
  | { kind: 'categorize'; assignments: Array<{ text: string; categoryIndex: number }> }
  | { kind: 'sibling'; selectedIndex: number }

export type GradeStepResult = {
  correct: boolean
  isGraded: boolean
  /** Chỉ trả lời giải đầy đủ khi trả lời đúng (hoặc bước không chấm điểm) để không lộ đáp án trước khi làm lại. */
  explanation: string
  /** Gợi ý / mẹo nhớ hiển thị khi trả lời sai để học sinh tự làm lại câu đó. */
  altExplanation?: string
  /** Thống kê phần đã đúng (vd: "Đã ghép đúng 2/4 cặp") cho các trò chơi nhiều mục. */
  partialSummary?: string
  /** Chỉ trả về khi đúng (tránh lộ đáp án lúc học sinh cần làm lại). */
  correctPayload?: Record<string, unknown>
  conceptHint?: {
    heading: string
    body: string
    example?: string
  }
  sibling?: StudentSiblingMcq
}

function normText(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase()
}

function findConceptHint(
  path: LearningPathJson,
  conceptKey: string
): { heading: string; body: string; example?: string } | undefined {
  const card = path.steps.find(
    (s): s is ConceptCardStep => s.type === 'concept_card' && s.conceptKey === conceptKey
  )
  if (card) {
    return {
      heading: card.heading,
      body: card.body,
      example: card.example,
    }
  }
  const concept = path.concepts.find((c) => c.key === conceptKey)
  if (concept) {
    return {
      heading: concept.title,
      body: concept.summary,
    }
  }
  return undefined
}

export function gradeLearningStep(
  path: LearningPathJson,
  step: LearningStep,
  payload: StudentAnswerPayload
): GradeStepResult {
  if (payload.kind === 'sibling') {
    const sibling = 'sibling' in step ? step.sibling : undefined
    if (!sibling) {
      return {
        correct: true,
        isGraded: false,
        explanation: 'Đã hoàn thành câu ôn lại.',
      }
    }
    const correct = payload.selectedIndex === sibling.correctIndex
    return {
      correct,
      isGraded: true,
      explanation: correct ? sibling.explanation : '',
      altExplanation: correct ? undefined : 'Đọc kỹ lại câu hỏi và thử chọn phương án khác nhé.',
      correctPayload: correct ? { correctIndex: sibling.correctIndex } : undefined,
      conceptHint: correct ? undefined : findConceptHint(path, step.conceptKey),
    }
  }

  switch (step.type) {
    case 'concept_card':
    case 'recap':
      return {
        correct: true,
        isGraded: false,
        explanation: '',
      }

    case 'hook':
      return {
        correct: true,
        isGraded: false,
        explanation: step.reveal,
      }

    case 'mcq': {
      const selected = payload.kind === 'mcq' ? payload.selectedIndex : -1
      const correct = selected === step.correctIndex
      return {
        correct,
        isGraded: isGradedStepType(step.type),
        explanation: correct ? step.explanation : '',
        altExplanation: correct
          ? undefined
          : step.altExplanation || 'Đọc kỹ lại câu hỏi và đối chiếu với gợi ý kiến thức bên dưới để chọn lại nhé.',
        correctPayload: correct ? { correctIndex: step.correctIndex } : undefined,
        conceptHint: correct ? undefined : findConceptHint(path, step.conceptKey),
      }
    }

    case 'true_false': {
      const ans = payload.kind === 'true_false' ? payload.answer : null
      const correct = ans === step.correctAnswer
      return {
        correct,
        isGraded: isGradedStepType(step.type),
        explanation: correct ? step.explanation : '',
        altExplanation: correct
          ? undefined
          : step.altExplanation || 'Xem kỹ lại ý chính của phát biểu rồi chọn lại Đúng hoặc Sai nhé.',
        correctPayload: correct ? { correctAnswer: step.correctAnswer } : undefined,
        conceptHint: correct ? undefined : findConceptHint(path, step.conceptKey),
      }
    }

    case 'fill_blank': {
      const word = payload.kind === 'fill_blank' ? payload.word : ''
      const correct = normText(word) === normText(step.correctWord)
      return {
        correct,
        isGraded: isGradedStepType(step.type),
        explanation: correct ? step.explanation : '',
        altExplanation: correct
          ? undefined
          : step.altExplanation || 'Đọc lại cả câu xem từ nào khớp nghĩa và ngữ cảnh nhất nhé.',
        correctPayload: correct ? { correctWord: step.correctWord } : undefined,
        conceptHint: correct ? undefined : findConceptHint(path, step.conceptKey),
      }
    }

    case 'match_pairs': {
      const submitted = payload.kind === 'match_pairs' ? payload.pairs : []
      const expectedMap = new Map(step.pairs.map((p) => [normText(p.left), normText(p.right)]))
      let matched = 0
      const seenLeft = new Set<string>()
      for (const pair of submitted) {
        const l = normText(pair.left)
        if (seenLeft.has(l)) continue
        seenLeft.add(l)
        if (expectedMap.get(l) === normText(pair.right)) {
          matched++
        }
      }
      const total = step.pairs.length
      const correct = submitted.length === total && matched === total
      return {
        correct,
        isGraded: isGradedStepType(step.type),
        explanation: correct ? step.explanation : '',
        altExplanation: correct
          ? undefined
          : step.altExplanation || 'Chạm vào cặp chưa chắc để tháo ra và ghép lại nhé.',
        partialSummary: correct ? undefined : `Bạn đã ghép đúng ${matched}/${total} cặp.`,
        correctPayload: correct ? { pairs: step.pairs } : undefined,
        conceptHint: correct ? undefined : findConceptHint(path, step.conceptKey),
      }
    }

    case 'order_steps': {
      const submitted = payload.kind === 'order_steps' ? payload.order : []
      const total = step.correctOrder.length
      let rightPos = 0
      for (let i = 0; i < total; i++) {
        if (submitted[i] != null && normText(submitted[i]) === normText(step.correctOrder[i])) {
          rightPos++
        }
      }
      const correct = submitted.length === total && rightPos === total
      return {
        correct,
        isGraded: isGradedStepType(step.type),
        explanation: correct ? step.explanation : '',
        altExplanation: correct
          ? undefined
          : step.altExplanation || 'Xem bước nào cần làm trước làm sau rồi bấm mũi tên chỉnh lại thứ tự nhé.',
        partialSummary: correct ? undefined : `Đang đúng vị trí ${rightPos}/${total} bước.`,
        correctPayload: correct ? { correctOrder: step.correctOrder } : undefined,
        conceptHint: correct ? undefined : findConceptHint(path, step.conceptKey),
      }
    }

    case 'categorize': {
      const submitted = payload.kind === 'categorize' ? payload.assignments : []
      const expectedMap = new Map(step.items.map((it) => [normText(it.text), it.categoryIndex]))
      let matched = 0
      const seen = new Set<string>()
      for (const row of submitted) {
        const key = normText(row.text)
        if (seen.has(key)) continue
        seen.add(key)
        if (expectedMap.get(key) === row.categoryIndex) {
          matched++
        }
      }
      const total = step.items.length
      const correct = submitted.length === total && matched === total
      return {
        correct,
        isGraded: isGradedStepType(step.type),
        explanation: correct ? step.explanation : '',
        altExplanation: correct
          ? undefined
          : step.altExplanation || 'Chạm vào thẻ muốn đổi nhóm để rút ra rồi xếp lại vào nhóm đúng nhé.',
        partialSummary: correct ? undefined : `Bạn đã phân loại đúng ${matched}/${total} thẻ.`,
        correctPayload: correct ? { items: step.items } : undefined,
        conceptHint: correct ? undefined : findConceptHint(path, step.conceptKey),
      }
    }
  }
}
