import {
  isGradedStepType,
  sanitizeStepForStudent,
  type LearningConcept,
  type LearningPathJson,
  type LearningStep,
  type StudentLearningStep,
} from './path-schema'

export type StudentSessionMode = 'first_review' | 'spaced_review'

export type BuiltStudentSession = {
  mode: StudentSessionMode
  title: string
  summary?: string
  concepts: LearningConcept[]
  steps: StudentLearningStep[]
  totalGradedSteps: number
}

/**
 * Dựng danh sách bước cho học sinh từ lộ trình đã lưu:
 * - `first_review` (lần ôn đầu sau buổi dạy): đi đủ các bước (câu đố mở đầu → thẻ nhắc lại xen kẽ kiểm tra → thực hành → thử thách → tóm tắt).
 * - `spaced_review` (các lần ôn sau): bỏ thẻ kiến thức (chỉ hiện như gợi ý khi trả lời sai), đi thẳng vào câu hỏi + thực hành + tóm tắt.
 */
export function selectSessionSteps(
  path: LearningPathJson,
  mode: StudentSessionMode
): LearningStep[] {
  if (mode === 'first_review') {
    return path.steps
  }
  const filtered = path.steps.filter((s) => s.type !== 'concept_card' && s.type !== 'hook')
  return filtered.length >= 2 ? filtered : path.steps
}

export function buildStudentSession(
  path: LearningPathJson,
  mode: StudentSessionMode,
  seedSuffix: string
): BuiltStudentSession {
  const selected = selectSessionSteps(path, mode)
  const steps = selected.map((step) => sanitizeStepForStudent(step, seedSuffix))
  const totalGradedSteps = selected.filter((s) => isGradedStepType(s.type)).length
  return {
    mode,
    title: path.title,
    summary: path.summary,
    concepts: path.concepts,
    steps,
    totalGradedSteps,
  }
}
