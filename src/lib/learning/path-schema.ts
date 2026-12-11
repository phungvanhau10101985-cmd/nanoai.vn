import { z } from 'zod'

export const LEARNING_STEP_TYPES = [
  'hook',
  'concept_card',
  'mcq',
  'true_false',
  'fill_blank',
  'match_pairs',
  'order_steps',
  'categorize',
  'recap',
] as const

export type LearningStepType = (typeof LEARNING_STEP_TYPES)[number]

export const LearningConceptSchema = z.object({
  key: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(400),
})

export type LearningConcept = z.infer<typeof LearningConceptSchema>

/** Câu hỏi "anh em" cùng khái niệm để học sinh làm lại khi trả lời sai. */
export const SiblingMcqSchema = z.object({
  question: z.string().trim().min(1).max(600),
  options: z.array(z.string().trim().min(1).max(260)).min(2).max(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1).max(600),
})

export type SiblingMcq = z.infer<typeof SiblingMcqSchema>

const StepBaseSchema = z.object({
  id: z.string().trim().min(1).max(80),
  conceptKey: z.string().trim().min(1).max(64),
  stage: z.enum(['warmup', 'learn', 'practice', 'boss', 'recap']).optional(),
})

export const HookStepSchema = StepBaseSchema.extend({
  type: z.literal('hook'),
  prompt: z.string().trim().min(1).max(600),
  options: z.array(z.string().trim().min(1).max(220)).min(2).max(4),
  reveal: z.string().trim().min(1).max(600),
})

export const ConceptCardStepSchema = StepBaseSchema.extend({
  type: z.literal('concept_card'),
  heading: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(900),
  bullets: z.array(z.string().trim().min(1).max(240)).max(5).optional(),
  example: z.string().trim().max(500).optional(),
  imageUrl: z.string().trim().max(1000).optional(),
})

export const McqStepSchema = StepBaseSchema.extend({
  type: z.literal('mcq'),
  question: z.string().trim().min(1).max(600),
  options: z.array(z.string().trim().min(1).max(260)).min(2).max(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1).max(600),
  altExplanation: z.string().trim().max(600).optional(),
  sibling: SiblingMcqSchema.optional(),
})

export const TrueFalseStepSchema = StepBaseSchema.extend({
  type: z.literal('true_false'),
  statement: z.string().trim().min(1).max(500),
  correctAnswer: z.boolean(),
  explanation: z.string().trim().min(1).max(600),
  altExplanation: z.string().trim().max(600).optional(),
  sibling: SiblingMcqSchema.optional(),
})

export const FillBlankStepSchema = StepBaseSchema.extend({
  type: z.literal('fill_blank'),
  prompt: z.string().trim().min(1).max(260),
  /** Câu chứa chỗ trống `___` */
  sentence: z.string().trim().min(1).max(500),
  /** Danh sách từ gợi ý (bao gồm đáp án đúng và 2-4 từ nhiễu) */
  wordBank: z.array(z.string().trim().min(1).max(120)).min(2).max(8),
  correctWord: z.string().trim().min(1).max(120),
  explanation: z.string().trim().min(1).max(600),
  altExplanation: z.string().trim().max(600).optional(),
  sibling: SiblingMcqSchema.optional(),
})

export const MatchPairsStepSchema = StepBaseSchema.extend({
  type: z.literal('match_pairs'),
  prompt: z.string().trim().min(1).max(260),
  pairs: z
    .array(
      z.object({
        left: z.string().trim().min(1).max(180),
        right: z.string().trim().min(1).max(240),
      })
    )
    .min(2)
    .max(6),
  explanation: z.string().trim().min(1).max(600),
  altExplanation: z.string().trim().max(600).optional(),
})

export const OrderStepsStepSchema = StepBaseSchema.extend({
  type: z.literal('order_steps'),
  prompt: z.string().trim().min(1).max(260),
  /** Mảng các mục theo ĐÚNG thứ tự chuẩn */
  correctOrder: z.array(z.string().trim().min(1).max(220)).min(3).max(6),
  explanation: z.string().trim().min(1).max(600),
  altExplanation: z.string().trim().max(600).optional(),
})

export const CategorizeStepSchema = StepBaseSchema.extend({
  type: z.literal('categorize'),
  prompt: z.string().trim().min(1).max(260),
  categories: z.array(z.string().trim().min(1).max(80)).min(2).max(3),
  items: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(180),
        categoryIndex: z.number().int().min(0).max(2),
      })
    )
    .min(3)
    .max(8),
  explanation: z.string().trim().min(1).max(600),
  altExplanation: z.string().trim().max(600).optional(),
})

export const RecapStepSchema = StepBaseSchema.extend({
  type: z.literal('recap'),
  heading: z.string().trim().min(1).max(160),
  takeaways: z.array(z.string().trim().min(1).max(260)).min(2).max(6),
})

export const LearningStepSchema = z.discriminatedUnion('type', [
  HookStepSchema,
  ConceptCardStepSchema,
  McqStepSchema,
  TrueFalseStepSchema,
  FillBlankStepSchema,
  MatchPairsStepSchema,
  OrderStepsStepSchema,
  CategorizeStepSchema,
  RecapStepSchema,
])

export type LearningStep = z.infer<typeof LearningStepSchema>
export type HookStep = z.infer<typeof HookStepSchema>
export type ConceptCardStep = z.infer<typeof ConceptCardStepSchema>
export type McqStep = z.infer<typeof McqStepSchema>
export type TrueFalseStep = z.infer<typeof TrueFalseStepSchema>
export type FillBlankStep = z.infer<typeof FillBlankStepSchema>
export type MatchPairsStep = z.infer<typeof MatchPairsStepSchema>
export type OrderStepsStep = z.infer<typeof OrderStepsStepSchema>
export type CategorizeStep = z.infer<typeof CategorizeStepSchema>
export type RecapStep = z.infer<typeof RecapStepSchema>

export const LearningPathJsonSchema = z.object({
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(400).optional(),
  concepts: z.array(LearningConceptSchema).min(1).max(8),
  steps: z.array(LearningStepSchema).min(2).max(30),
})

export type LearningPathJson = z.infer<typeof LearningPathJsonSchema>

/** Bản sạch gửi xuống trình duyệt học sinh (tuyệt đối không kèm đáp án đúng). */
export type StudentLearningStep =
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'hook'
      prompt: string
      options: string[]
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'concept_card'
      heading: string
      body: string
      bullets?: string[]
      example?: string
      imageUrl?: string
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'mcq'
      question: string
      options: string[]
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'true_false'
      statement: string
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'fill_blank'
      prompt: string
      sentence: string
      wordBank: string[]
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'match_pairs'
      prompt: string
      leftItems: string[]
      rightItems: string[]
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'order_steps'
      prompt: string
      shuffledItems: string[]
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'categorize'
      prompt: string
      categories: string[]
      items: string[]
    }
  | {
      id: string
      conceptKey: string
      stage?: LearningStep['stage']
      type: 'recap'
      heading: string
      takeaways: string[]
    }

export type StudentSiblingMcq = {
  question: string
  options: string[]
}

/** Xáo trộn có tính xác định theo seed (ổn định giữa các lần tải trang, không lộ đáp án). */
export function deterministicShuffle<T>(items: readonly T[], seedText: string): T[] {
  const arr = [...items]
  if (arr.length <= 1) return arr
  let hash = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const nextRand = () => {
    hash += 0x6d2b79f5
    let t = hash
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  // Với order_steps, tránh trùng y nguyên thứ tự ban đầu nếu có thể
  if (arr.length >= 2 && arr.every((v, idx) => v === items[idx])) {
    const tmp = arr[0]
    arr[0] = arr[1]
    arr[1] = tmp
  }
  return arr
}

export function sanitizeStepForStudent(step: LearningStep, seedSuffix = ''): StudentLearningStep {
  const seed = `${step.id}:${seedSuffix}`
  switch (step.type) {
    case 'hook':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'hook',
        prompt: step.prompt,
        options: step.options,
      }
    case 'concept_card':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'concept_card',
        heading: step.heading,
        body: step.body,
        bullets: step.bullets,
        example: step.example,
        imageUrl: step.imageUrl,
      }
    case 'mcq':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'mcq',
        question: step.question,
        options: step.options,
      }
    case 'true_false':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'true_false',
        statement: step.statement,
      }
    case 'fill_blank':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'fill_blank',
        prompt: step.prompt,
        sentence: step.sentence,
        wordBank: deterministicShuffle(step.wordBank, `${seed}:wb`),
      }
    case 'match_pairs':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'match_pairs',
        prompt: step.prompt,
        leftItems: step.pairs.map((p) => p.left),
        rightItems: deterministicShuffle(
          step.pairs.map((p) => p.right),
          `${seed}:mp`
        ),
      }
    case 'order_steps':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'order_steps',
        prompt: step.prompt,
        shuffledItems: deterministicShuffle(step.correctOrder, `${seed}:os`),
      }
    case 'categorize':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'categorize',
        prompt: step.prompt,
        categories: step.categories,
        items: deterministicShuffle(
          step.items.map((it) => it.text),
          `${seed}:cat`
        ),
      }
    case 'recap':
      return {
        id: step.id,
        conceptKey: step.conceptKey,
        stage: step.stage,
        type: 'recap',
        heading: step.heading,
        takeaways: step.takeaways,
      }
  }
}

export function isGradedStepType(type: LearningStepType): boolean {
  return (
    type === 'mcq' ||
    type === 'true_false' ||
    type === 'fill_blank' ||
    type === 'match_pairs' ||
    type === 'order_steps' ||
    type === 'categorize'
  )
}

export function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim()
  const match = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i)
  return (match ? match[1] : trimmed).trim()
}

function normalizeStepRecord(
  raw: unknown,
  fallbackIndex: number,
  validConceptKeys: Set<string>,
  defaultConceptKey: string
): LearningStep | null {
  if (!raw || typeof raw !== 'object') return null
  const r = { ...(raw as Record<string, unknown>) }
  const rawType = String(r.type ?? '').trim()
  if (!LEARNING_STEP_TYPES.includes(rawType as LearningStepType)) return null

  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 80) : `step_${fallbackIndex + 1}`
  const conceptKeyRaw = typeof r.conceptKey === 'string' ? r.conceptKey.trim() : ''
  const conceptKey = validConceptKeys.has(conceptKeyRaw) ? conceptKeyRaw : defaultConceptKey

  r.id = id
  r.conceptKey = conceptKey

  // Fix common minor AI glitches before Zod check
  if (rawType === 'mcq') {
    const opts = Array.isArray(r.options) ? r.options.map((x) => String(x ?? '').trim()).filter(Boolean) : []
    r.options = opts.slice(0, 4)
    const idx = Number(r.correctIndex)
    r.correctIndex = Number.isInteger(idx) && idx >= 0 && idx < opts.length ? idx : 0
    if (!r.explanation || !String(r.explanation).trim()) {
      r.explanation = 'Xem lại ý chính của khái niệm để nắm chắc đáp án đúng.'
    }
  } else if (rawType === 'true_false') {
    if (typeof r.correctAnswer === 'string') {
      r.correctAnswer = r.correctAnswer.toLowerCase() === 'true' || r.correctAnswer.toLowerCase() === 'đúng'
    }
    if (!r.explanation || !String(r.explanation).trim()) {
      r.explanation = 'Đối chiếu lại với kiến thức trọng tâm trong bài học.'
    }
  } else if (rawType === 'fill_blank') {
    const correctWord = String(r.correctWord ?? '').trim()
    const wb = Array.isArray(r.wordBank)
      ? Array.from(new Set(r.wordBank.map((x) => String(x ?? '').trim()).filter(Boolean)))
      : []
    if (correctWord && !wb.includes(correctWord)) wb.unshift(correctWord)
    r.wordBank = wb.slice(0, 8)
    r.correctWord = correctWord
    if (typeof r.sentence === 'string' && !r.sentence.includes('___') && correctWord) {
      r.sentence = r.sentence.replace(correctWord, '___')
    }
    if (!r.prompt || !String(r.prompt).trim()) r.prompt = 'Chọn từ thích hợp điền vào chỗ trống'
    if (!r.explanation || !String(r.explanation).trim()) r.explanation = `Từ đúng cần điền là "${correctWord}".`
  } else if (rawType === 'match_pairs') {
    if (!r.prompt || !String(r.prompt).trim()) r.prompt = 'Ghép mỗi mục bên trái với nội dung tương ứng bên phải'
    if (!r.explanation || !String(r.explanation).trim()) r.explanation = 'Các cặp đúng phản ánh mối liên hệ trực tiếp trong bài.'
  } else if (rawType === 'order_steps') {
    if (!r.prompt || !String(r.prompt).trim()) r.prompt = 'Sắp xếp các bước theo đúng thứ tự'
    if (!r.explanation || !String(r.explanation).trim()) r.explanation = 'Thực hiện đúng trình tự giúp tránh sai sót.'
  } else if (rawType === 'categorize') {
    const cats = Array.isArray(r.categories) ? r.categories.map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, 3) : []
    r.categories = cats
    if (Array.isArray(r.items)) {
      r.items = r.items
        .map((it) => {
          if (!it || typeof it !== 'object') return null
          const row = it as Record<string, unknown>
          const text = String(row.text ?? '').trim()
          const cIdx = Number(row.categoryIndex)
          if (!text || !Number.isInteger(cIdx) || cIdx < 0 || cIdx >= cats.length) return null
          return { text, categoryIndex: cIdx }
        })
        .filter(Boolean)
    }
    if (!r.prompt || !String(r.prompt).trim()) r.prompt = 'Phân loại các thẻ vào đúng nhóm'
    if (!r.explanation || !String(r.explanation).trim()) r.explanation = 'Kiểm tra đặc điểm nhận biết của từng nhóm.'
  }

  // Normalize sibling if partially broken
  if ('sibling' in r && r.sibling != null) {
    const sib = SiblingMcqSchema.safeParse(r.sibling)
    if (sib.success && sib.data.correctIndex < sib.data.options.length) {
      r.sibling = sib.data
    } else {
      delete r.sibling
    }
  }

  const parsed = LearningStepSchema.safeParse(r)
  return parsed.success ? parsed.data : null
}

/**
 * Parse và chuẩn hóa JSON lộ trình từ AI (hoặc từ DB).
 * Bỏ qua các bước lỗi cục bộ thay vì làm hỏng toàn bộ lộ trình; đảm bảo ID bước duy nhất.
 */
export function parseAndNormalizeLearningPath(rawInput: unknown, fallbackTitle = 'Ôn bài tương tác'): LearningPathJson | null {
  let obj: unknown = rawInput
  if (typeof rawInput === 'string') {
    try {
      obj = JSON.parse(stripJsonCodeFences(rawInput))
    } catch {
      return null
    }
  }
  if (!obj || typeof obj !== 'object') return null
  const rec = obj as Record<string, unknown>

  const rawConcepts = Array.isArray(rec.concepts) ? rec.concepts : []
  const concepts: LearningConcept[] = []
  const seenKeys = new Set<string>()
  for (let i = 0; i < rawConcepts.length && concepts.length < 8; i++) {
    const c = LearningConceptSchema.safeParse(rawConcepts[i])
    if (c.success && !seenKeys.has(c.data.key)) {
      seenKeys.add(c.data.key)
      concepts.push(c.data)
    }
  }
  if (concepts.length === 0) {
    concepts.push({
      key: 'core',
      title: fallbackTitle,
      summary: 'Kiến thức trọng tâm của tiết học.',
    })
    seenKeys.add('core')
  }

  const defaultKey = concepts[0].key
  const rawSteps = Array.isArray(rec.steps) ? rec.steps : []
  const steps: LearningStep[] = []
  const seenIds = new Set<string>()
  for (let i = 0; i < rawSteps.length && steps.length < 30; i++) {
    const normalized = normalizeStepRecord(rawSteps[i], i, seenKeys, defaultKey)
    if (!normalized) continue
    let uniqueId = normalized.id
    let counter = 2
    while (seenIds.has(uniqueId)) {
      uniqueId = `${normalized.id}_${counter++}`
    }
    seenIds.add(uniqueId)
    steps.push({ ...normalized, id: uniqueId })
  }

  if (steps.length < 2) return null

  const title = typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim().slice(0, 200) : fallbackTitle
  const summary = typeof rec.summary === 'string' && rec.summary.trim() ? rec.summary.trim().slice(0, 400) : undefined

  const validated = LearningPathJsonSchema.safeParse({
    title,
    summary,
    concepts,
    steps,
  })
  return validated.success ? validated.data : null
}

export function parseSingleStepFromAi(
  rawInput: unknown,
  fallbackId: string,
  validConceptKeys: string[],
  defaultConceptKey: string
): LearningStep | null {
  let obj: unknown = rawInput
  if (typeof rawInput === 'string') {
    try {
      obj = JSON.parse(stripJsonCodeFences(rawInput))
    } catch {
      return null
    }
  }
  if (!obj || typeof obj !== 'object') return null
  const candidate = 'step' in (obj as Record<string, unknown>) ? (obj as Record<string, unknown>).step : obj
  const normalized = normalizeStepRecord(
    candidate,
    0,
    new Set(validConceptKeys.length > 0 ? validConceptKeys : [defaultConceptKey]),
    defaultConceptKey
  )
  if (!normalized) return null
  return { ...normalized, id: fallbackId }
}
