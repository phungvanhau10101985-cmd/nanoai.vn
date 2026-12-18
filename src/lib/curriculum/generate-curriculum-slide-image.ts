import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai'
import sharp from 'sharp'
import { GEMINI_25_FLASH_NO_THINKING } from '@/lib/gemini-config'
import { bindCurriculumApiCost, trackFromUsageMetadata } from '@/lib/track-ai-usage'
import { bunnyStorageConfigured, uploadTryOnImagePublic } from '@/lib/storage/try-on-public-upload'
import { ensureBunnyWritableBeforeImageModel } from '@/lib/storage/partner-bunny-cdn'
import { randomUUID } from 'crypto'
import { CURRICULUM_AI_CHARGE_TYPES, readUserCreditBalance } from '@/lib/curriculum-ai-credits'
import {
  applyCurriculumAiCharge,
  buildInfographicArtifactKey,
  chargeCurriculumFullPrice,
  estimateCurriculumAiPrecheckAmount,
  type ApplyCurriculumAiChargeResult,
} from '@/lib/curriculum-ai-charge-policy'
import { isPgConfigured } from '@/lib/db/pool'
import { acquirePgAdvisoryLock, PgAdvisoryLockTimeoutError } from '@/lib/db/pg-advisory-lock'
import { pgQueryOne } from '@/lib/db/pg-query'
import { imageEngineCredit, parseGptImageQuality } from '@/lib/ai/image-engine'
import { generateGptImage } from '@/lib/ai/gpt-image'
import { withTransientGeminiRetry } from '@/lib/ai/gemini-transient'
import { parseFlashJson } from '@/lib/curriculum/infographic-flash-json'
import { slideImageGradeStylePrompt } from '@/app/tao-giao-trinh/lib/slide-image-grade-style'
import {
  SLIDE_IMAGE_FLAT_2D_AXES,
  SLIDE_IMAGE_FLAT_2D_FORBID,
  SLIDE_IMAGE_SPATIAL_AXES,
  SLIDE_IMAGE_SPATIAL_FORBID,
} from '@/app/tao-giao-trinh/lib/slide-image-axes'
import { persistGeneratedCurriculumImage } from '@/app/tao-giao-trinh/lib/persist-shared-slide-image'
import { parseStoredCurriculumSlidesJson } from '@/app/tao-giao-trinh/lib/curriculum-slides-json'
import type { SlideInfographic } from '@/app/tao-giao-trinh/lib/slide-infographic'
import { fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg, fetchWorksheetSlidesRowMetaAndJsonPg } from '@/lib/db/tao-giao-trinh-curriculum-pg'
import { isEnglishCurriculumSubject } from '@/lib/english-coach/standard-english-voices'

const MAX_SLIDE_TEXT = 28000
const INFOGRAPHIC_TARGET_BYTES = 820 * 1024
const INFOGRAPHIC_MAX_DIMENSION = 2048
const toTenths = (value: number) => Math.round(value * 10)

const OUTPUT_LOCALES = new Set(['vi', 'en', 'zh', 'ja', 'ko'])

const OUTPUT_LANGUAGE_NAME = {
  vi: 'Vietnamese',
  en: 'English',
  zh: 'Chinese',
  ja: 'Japanese',
  ko: 'Korean',
} as const

const FLASH_INSTRUCTION = `You are an assistant for teachers. Given the full lesson / curriculum text (all slides combined), output ONLY valid JSON (no markdown fences) with keys:
- "summary": string, KEY KNOWLEDGE only. 4–8 very short lines separated by newline. Each line is one formula or one concept name (about 2–8 words) a student must remember. When OUTPUT_LANGUAGE is Vietnamese (vi), EVERY title and concept line MUST be BILINGUAL with Vietnamese PRIMARY first and concise British English (en-GB) SECONDARY right after in parentheses or after " / " (for example: "Tọa độ trung điểm / Midpoint Coordinates", "Quang hợp (Photosynthesis)"). Do not write learning objectives, lesson goals, "students will be able to", teaching advice, checklists, or long sentences.
- "mermaid": string, valid Mermaid diagram code (prefer flowchart TD). Max ~900 characters. No HTML. Node labels are short concept names or formulas (2–6 words); when OUTPUT_LANGUAGE is Vietnamese (vi), format each node label bilingually with Vietnamese primary + short British English secondary (e.g. "Trung điểm / Midpoint"). Do not put learning objectives, paragraphs, or checklist text in nodes.

The diagram maps the main formulas and how they relate across the whole lesson. Keep mathematical notation as symbols.`

const SLIDE_FLASH_INSTRUCTION = `You are an assistant for teachers. Given ONE slide (one idea only), output ONLY valid JSON (no markdown fences) with keys:
- "summary": string. These are the main points a teaching-assistant picture will write on the illustration. When OUTPUT_LANGUAGE is Vietnamese (vi), EVERY readable title and label MUST be BILINGUAL with VIETNAMESE as the PRIMARY text (first) and concise BRITISH ENGLISH (en-GB) as the SECONDARY text (right after " / " or in parentheses, e.g. "Trung điểm / Midpoint"). Line 1 is the bilingual slide title. Each following line is one main point of THIS slide only: a short rule, a formula, or the key names and numbers, about 2–12 words. Use the slide's own words. Do not copy a full sentence, a spoken line such as "các em nhìn ảnh", or a paragraph. Do not invent a title, a formula, a point, or a result the slide does not state. If the slide asks and does not give the answer, list the given data, not a solved answer.
- "mermaid": string, a tiny flowchart or one comparison, max ~400 characters. Node labels are the same concise main points (bilingual Vietnamese primary + short British English secondary when OUTPUT_LANGUAGE is vi), 2–6 words. Do not invent facts that are not in the slide.`

const SLIDE_IMAGE_INSTRUCTION_PREFIX = `Create ONE bilingual teaching-assistant picture (16:9) for this one slide. The student reads the slide beside it. This picture helps that slide: an illustration combined with the main points of the same slide.

COMBINE in one frame:
- One illustration of what the slide is teaching: the people, objects, number line, axes, table, groups, or marks in the example. Make the illustration large.
- The main points written on that same illustration in TWO LANGUAGES (Vietnamese PRIMARY in larger bold type + concise British English SECONDARY subtitle right underneath or in parentheses): the title, the short rule or formula, and the label of each point or vector the slide states, placed beside that point or arrow.
${SLIDE_IMAGE_FLAT_2D_AXES}
${SLIDE_IMAGE_SPATIAL_AXES}
- Large type, high contrast. No watermark.

DO NOT INCLUDE:
${SLIDE_IMAGE_SPATIAL_FORBID}
${SLIDE_IMAGE_FLAT_2D_FORBID}
- Do not paste the slide's full sentences. Only the main points, on the illustration.
- Do not print a spoken line such as "các em nhìn ảnh", "quan sát ảnh", or "phân tích cho cô".
- Do not make a picture with no words, and do not make a page of text with no illustration.
- Do not invent a formula, a point, a label, or a result the slide does not state. If the slide asks and does not give the answer, draw the given data, not a solved answer.
- No second scene, no second title, no objectives, no checklists, no fine print.
- Do not render raw Mermaid code or syntax as text.`

const IMAGE_INSTRUCTION_PREFIX = `Create ONE bilingual student knowledge-summary poster (16:9, classroom projection). It is a visual cheat-sheet: a student should understand the lesson's core ideas at a glance and read every word easily from a seat.

LAYOUT:
- One large bilingual title (Vietnamese primary, larger bold; concise British English secondary subtitle directly underneath).
- 3 to 5 big cards. Each card has a short bilingual heading (Vietnamese primary + concise English secondary), one large formula or a simple diagram, and at most one short bilingual label.
- Generous whitespace, high contrast, large type. Harmonious colors, clean modern look. No watermark.

DO NOT INCLUDE:
- No "Mục tiêu", "Objectives", "Learning goals", "Ghi nhớ", "Remember", goals column, or checklist of lesson aims.
- No paragraphs, numbered essay lists, fine print, footnotes, or tiny captions.
- Do not render raw Mermaid code or syntax as text.`

const ENGLISH_FLASH_INSTRUCTION = `You are an assistant for English teachers. Given the full English lesson / curriculum text (all slides combined), output ONLY valid JSON (no markdown fences) with keys:
- "summary": string, KEY KNOWLEDGE only. 4–8 very short lines separated by newline. Each line is one grammar pattern, vocabulary group, or concept name (about 2–8 words) a student must remember. EVERY title and concept line MUST be BILINGUAL with BRITISH ENGLISH (en-GB) PRIMARY first and concise VIETNAMESE SECONDARY subtitle right after in parentheses or after " / " (for example: "Present Simple Tense / Thì hiện tại đơn", "Daily Routines (Thói quen hằng ngày)"). Never put Vietnamese before English. Do not write learning objectives, lesson goals, "students will be able to", teaching advice, checklists, or long sentences.
- "mermaid": string, valid Mermaid diagram code (prefer flowchart TD). Max ~900 characters. No HTML. Node labels are short concept names or patterns (2–6 words), formatted bilingually with BRITISH ENGLISH primary + short VIETNAMESE secondary subtitle (e.g. "Present Simple / Hiện tại đơn"). Do not put learning objectives, paragraphs, or checklist text in nodes.

The diagram maps the main English structures/concepts and how they relate across the whole lesson.`

const ENGLISH_SLIDE_FLASH_INSTRUCTION = `You are an assistant for English teachers. Given ONE English slide (one idea only), output ONLY valid JSON (no markdown fences) with keys:
- "summary": string. These are the main points a teaching-assistant picture will write on the illustration. EVERY readable title and label MUST be BILINGUAL with BRITISH ENGLISH (en-GB) as the PRIMARY text (first) and concise VIETNAMESE as the SECONDARY subtitle (right after " / " or in parentheses, e.g. "Present Simple Tense / Thì hiện tại đơn", "She goes to school / Cô ấy đi học"). Line 1 is the bilingual slide title (English first, Vietnamese second). Each following line is one main point of THIS slide only: a short rule, structure, vocabulary item, or example, about 2–12 words. Use the slide's own words. Do not copy a full paragraph or a spoken teacher line such as "các em nhìn ảnh" or "look at the picture". Do not invent a title, rule, point, or result the slide does not state. If the slide asks a question without giving the answer, list the given prompt, not a solved answer.
- "mermaid": string, a tiny flowchart or one comparison, max ~400 characters. Node labels are the same concise main points (bilingual British English primary + short Vietnamese secondary subtitle), 2–6 words. Do not invent facts that are not in the slide.`

const ENGLISH_SLIDE_IMAGE_INSTRUCTION_PREFIX = `Create ONE bilingual English-lesson teaching-assistant picture (16:9) for this one slide. The student reads the slide beside it. This picture helps that slide: an illustration combined with the main points of the same slide.

COMBINE in one frame:
- One vivid illustration of what the English slide is teaching: the people, scene, objects, actions, dialogue context, or grammar comparison in the example. Make the illustration large.
- The main points written on that same illustration in TWO LANGUAGES with STRICT VISUAL HIERARCHY: BRITISH ENGLISH (en-GB) is the PRIMARY BIG BOLD text (on top / first) + concise VIETNAMESE is the SECONDARY SUBTITLE in noticeably smaller, lighter type directly underneath or in parentheses (for example: big bold "Present Simple Tense" with smaller subtitle "Thì hiện tại đơn" underneath). Never make Vietnamese larger than or above English.
${SLIDE_IMAGE_FLAT_2D_AXES}
${SLIDE_IMAGE_SPATIAL_AXES}
- Large English type, clean smaller Vietnamese subtitle, high contrast. No watermark.

DO NOT INCLUDE:
${SLIDE_IMAGE_SPATIAL_FORBID}
${SLIDE_IMAGE_FLAT_2D_FORBID}
- Do not paste the slide's full paragraphs. Only the main points, on the illustration.
- Do not print a spoken teacher line such as "các em nhìn ảnh", "quan sát ảnh", or "look at the picture".
- Do not make a picture with no words, and do not make a page of text with no illustration.
- Do not invent a rule, point, label, or answer the slide does not state. If the slide asks without giving the answer, draw the given prompt, not a solved answer.
- No second scene, no second title, no objectives, no checklists, no fine print.
- Do not render raw Mermaid code or syntax as text.`

const ENGLISH_IMAGE_INSTRUCTION_PREFIX = `Create ONE bilingual English-lesson student knowledge-summary poster (16:9, classroom projection). It is a visual cheat-sheet: a student should understand the English lesson's core structures and vocabulary at a glance and read every word easily from a seat.

LAYOUT:
- One large bilingual title: BRITISH ENGLISH (en-GB) PRIMARY in big bold type on top; concise VIETNAMESE secondary subtitle in noticeably smaller clean type directly underneath.
- 3 to 5 big cards. Each card has a short bilingual heading (British English primary big bold + concise Vietnamese smaller subtitle underneath), one key structure/pattern or simple diagram/example, and at most one short bilingual label.
- Generous whitespace, high contrast, large English type, clean smaller Vietnamese subtitles. Harmonious colors, clean modern look. No watermark.

DO NOT INCLUDE:
- No "Mục tiêu", "Objectives", "Learning goals", "Ghi nhớ", "Remember", goals column, or checklist of lesson aims.
- No paragraphs, numbered essay lists, fine print, footnotes, or tiny captions.
- Do not render raw Mermaid code or syntax as text.`

function imageTextLanguageLock(locale: keyof typeof OUTPUT_LANGUAGE_NAME, isEnglishSubject = false): string {
  if (isEnglishSubject) {
    return `TEXT ON THE IMAGE (mandatory — BILINGUAL ENGLISH PRIMARY + VIETNAMESE SUBTITLE): This is an English curriculum slide image. Every readable title, card heading, and diagram label MUST display BOTH languages with strict visual hierarchy: BRITISH ENGLISH (en-GB) is PRIMARY (large, bold, prominent, on top/first) and concise VIETNAMESE is the SECONDARY SUBTITLE (noticeably smaller, lighter clean subtitle directly underneath or in parentheses, e.g. large bold "Present Simple Tense" on top with smaller "Thì hiện tại đơn" underneath). NEVER make Vietnamese bigger than or above English. Never omit English on any title or key label, and always include its smaller Vietnamese subtitle. Keep grammar patterns/symbols clean, high-contrast, and easy to read from a classroom seat. Do not print Mermaid syntax, code, objectives panels, or small body text.`
  }
  if (locale === 'vi') {
    return `TEXT ON THE IMAGE (mandatory — BILINGUAL VIETNAMESE PRIMARY + ENGLISH SECONDARY): Every readable title, card heading, and diagram label MUST display BOTH languages with clear visual hierarchy: VIETNAMESE is PRIMARY (larger, bold, first/on top) and concise BRITISH ENGLISH (en-GB) is SECONDARY (slightly smaller clean subtitle right underneath or in parentheses, e.g. "Trung điểm" above "Midpoint"). Never omit either language on titles or key concept labels. Keep mathematical notation as symbols (variables, coordinates, formulas, arrows). Keep every bilingual label concise, large, high-contrast, and easy to read from a classroom seat. Do not print Mermaid syntax, code, objectives panels, or small body text.`
  }
  const name = OUTPUT_LANGUAGE_NAME[locale]
  return `TEXT ON THE IMAGE (mandatory): Every readable word — the title, short headings, and formula labels — must be written in ${name} (with concise British English secondary terms where appropriate), in large type a student can read. Keep mathematical notation as symbols (variables, coordinates, formulas, arrows). Do not print Mermaid syntax or code. Do not add an objectives panel or any small body text.`
}

const SHARP_READ = { sequentialRead: true, limitInputPixels: 32_000_000 } as const
const WEBP_QUALITIES = [84, 78, 72, 66, 60, 54] as const
const RESIZE_SCALES = [1, 0.92, 0.84, 0.76, 0.68] as const

type RawFrame = { data: Buffer; width: number; height: number; channels: 1 | 2 | 3 | 4 }

async function decodeFittedFrame(source: Buffer | RawFrame, width: number, height: number): Promise<RawFrame> {
  const pipeline = Buffer.isBuffer(source)
    ? sharp(source, SHARP_READ).rotate()
    : sharp(source.data, { raw: { width: source.width, height: source.height, channels: source.channels } })
  const decoded = await pipeline
    .resize({ width, height, fit: 'inside', withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const channels = decoded.info.channels
  if (channels !== 1 && channels !== 2 && channels !== 3 && channels !== 4) {
    throw new Error('Ảnh infographic có số kênh không hỗ trợ.')
  }
  return { data: decoded.data, width: decoded.info.width, height: decoded.info.height, channels }
}

async function encodeFrameWebp(frame: RawFrame, quality: number): Promise<Buffer> {
  return sharp(frame.data, { raw: { width: frame.width, height: frame.height, channels: frame.channels } })
    .webp({ quality, effort: 6, smartSubsample: true })
    .toBuffer()
}

async function compressInfographicForProjection(rawPng: Buffer): Promise<{ buffer: Buffer; ext: 'webp'; contentType: 'image/webp' }> {
  const meta = await sharp(rawPng, SHARP_READ).metadata().catch(() => null)
  const srcW = Math.max(1, Number(meta?.width || INFOGRAPHIC_MAX_DIMENSION))
  const srcH = Math.max(1, Number(meta?.height || Math.round(INFOGRAPHIC_MAX_DIMENSION * 9 / 16)))
  let frame: RawFrame | null = null
  let best: Buffer | null = null

  for (const scale of RESIZE_SCALES) {
    const targetW = Math.max(640, Math.min(INFOGRAPHIC_MAX_DIMENSION, Math.round(srcW * scale)))
    const targetH = Math.max(360, Math.min(INFOGRAPHIC_MAX_DIMENSION, Math.round(srcH * scale)))
    frame = await decodeFittedFrame(frame ?? rawPng, targetW, targetH)
    for (const quality of WEBP_QUALITIES) {
      const out = await encodeFrameWebp(frame, quality)
      if (!best || out.length < best.length) best = out
      if (out.length <= INFOGRAPHIC_TARGET_BYTES) {
        return { buffer: out, ext: 'webp', contentType: 'image/webp' }
      }
    }
  }

  if (!best) throw new Error('Không nén được ảnh infographic.')
  return { buffer: best, ext: 'webp', contentType: 'image/webp' }
}

async function loadCurriculumImageMeta(
  curriculumId: string
): Promise<{ topicLesson: boolean; gradeLevelId: string; subjectId: string }> {
  if (!isPgConfigured()) return { topicLesson: false, gradeLevelId: '', subjectId: '' }
  const row = await pgQueryOne<{
    lesson_number: string | null
    textbook_set_id: string | null
    grade_level_id: string | null
    subject_id: string | null
  }>(
    `select lesson_number::text as lesson_number, textbook_set_id, grade_level_id, subject_id
     from public.worksheet_curricula
     where id = $1::uuid
     limit 1`,
    [curriculumId]
  )
  const topicLesson = Boolean(row) && (row?.textbook_set_id === 'khac' || row?.lesson_number == null || row?.lesson_number === '')
  return {
    topicLesson,
    gradeLevelId: String(row?.grade_level_id ?? '').trim(),
    subjectId: String(row?.subject_id ?? '').trim(),
  }
}

const formatCredits = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

export type GenerateCurriculumSlideImageInput = {
  userId: string
  curriculumId: string
  subjectId?: string | null
  topic?: string
  lessonText?: string
  outputLocale?: string
  scope?: string
  lessonNo?: number
  slideIndex?: number
  regenerate?: boolean
  imageEngine?: string | null
  gptQuality?: string | null
}

export type GenerateCurriculumSlideImageResult =
  | {
      ok: true
      infographic: SlideInfographic
      creditsCharged: boolean
      chargeReason?: ApplyCurriculumAiChargeResult extends { ok: true; chargeReason: infer R } ? R : string
      dailyQuota?: ApplyCurriculumAiChargeResult extends { dailyQuota: infer Q } ? Q : undefined
      alreadyStored?: boolean
    }
  | {
      ok: false
      status: number
      error: string
      code?: string
      balance?: number
      required?: number
      dailyQuota?: ApplyCurriculumAiChargeResult extends { dailyQuota: infer Q } ? Q : undefined
    }

function storedImage(value: unknown): SlideInfographic | null {
  if (!value || typeof value !== 'object') return null
  const image = value as SlideInfographic
  return typeof image.imageUrl === 'string' && image.imageUrl.trim() ? image : null
}

async function readStoredImage(input: {
  curriculumId: string
  userId: string
  scope: 'slide' | 'lesson' | 'curriculum'
  lessonNo?: number
  slideIndex?: number
}): Promise<SlideInfographic | null> {
  if (input.scope === 'curriculum') {
    const row = await fetchWorksheetSlidesRowMetaAndJsonPg(input.curriculumId)
    return storedImage(parseStoredCurriculumSlidesJson(row?.content_json).curriculumInfographic)
  }
  const lessonNo = Math.max(1, Math.floor(Number(input.lessonNo) || 1))
  const row = await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
    input.curriculumId,
    lessonNo,
    'shared',
    input.userId
  )
  const parsed = parseStoredCurriculumSlidesJson(row?.slides_json)
  if (input.scope === 'lesson') return storedImage(parsed.curriculumInfographic)
  const slideIndex = Math.floor(Number(input.slideIndex))
  const slide = parsed.slides[slideIndex]
  if (!slide || typeof slide !== 'object') return null
  return storedImage((slide as { assistantImage?: unknown }).assistantImage)
}

/**
 * Tạo một ảnh giáo trình và ghi URL dùng chung.
 * Ảnh slide của cùng giáo trình chạy lần lượt: request sau chờ request trước, rồi dùng ảnh đã lưu nếu đã có.
 */
export async function generateCurriculumSlideImage(
  input: GenerateCurriculumSlideImageInput
): Promise<GenerateCurriculumSlideImageResult> {
  try {
    const apiKey = process.env.GOOGLE_API_KEY
    if (!apiKey) return { ok: false, status: 500, error: 'Thiếu GOOGLE_API_KEY.' }
    if (!bunnyStorageConfigured()) {
      return {
        ok: false,
        status: 503,
        error: 'Thiếu cấu hình lưu ảnh (Bunny Storage: BUNNY_STORAGE_ZONE, BUNNY_STORAGE_API_KEY, BUNNY_STORAGE_PUBLIC_BASE_URL).',
      }
    }

    const curriculumId = input.curriculumId.trim()
    const topic = String(input.topic ?? '').trim()
    let lessonText = String(input.lessonText ?? '').trim()
    const outputLocale = OUTPUT_LOCALES.has(String(input.outputLocale || '').toLowerCase())
      ? (String(input.outputLocale).toLowerCase() as 'vi' | 'en' | 'zh' | 'ja' | 'ko')
      : 'vi'
    if (!curriculumId) return { ok: false, status: 400, error: 'Thiếu curriculumId.' }
    if (lessonText.length < 40) return { ok: false, status: 400, error: 'Nội dung giáo trình quá ngắn để tạo infographic.' }
    if (lessonText.length > MAX_SLIDE_TEXT) lessonText = lessonText.slice(0, MAX_SLIDE_TEXT)

    const userId = input.userId.trim()
    if (!userId) return { ok: false, status: 401, error: 'Vui lòng đăng nhập.' }
    const scope = input.scope === 'slide' ? 'slide' : input.scope === 'lesson' ? 'lesson' : 'curriculum'
    const lessonNo = scope === 'curriculum' ? undefined : Math.max(1, Math.floor(Number(input.lessonNo) || 1))
    const rawSlideIndex = Number(input.slideIndex)
    if (scope === 'slide' && (!Number.isFinite(rawSlideIndex) || rawSlideIndex < 0 || rawSlideIndex > 200)) {
      return { ok: false, status: 400, error: 'Thiếu số thứ tự slide.' }
    }
    const slideIndex = scope === 'slide' ? Math.floor(rawSlideIndex) : undefined
    const isRegenerate = input.regenerate === true
    const rawEngine = String(input.imageEngine ?? '').trim().toLowerCase()
    const gptQuality = parseGptImageQuality(input.gptQuality)
    if (rawEngine !== 'gpt' || (gptQuality !== 'medium' && gptQuality !== 'high')) {
      return { ok: false, status: 400, error: 'Ảnh tóm tắt chỉ tạo bằng NanoAI 2M hoặc NanoAI 2H.' }
    }

    bindCurriculumApiCost(curriculumId)
    const lockKey = scope === 'slide'
      ? `curriculum-slide-image:${curriculumId}`
      : `curriculum-image:${curriculumId}:${scope}:${lessonNo ?? 0}`
    // Khóa giữ suốt lúc AI vẽ ảnh nhưng không chiếm pool chính của web.
    const imageLock = await acquirePgAdvisoryLock(lockKey)
    try {
      if (!isRegenerate) {
        const existing = await readStoredImage({ curriculumId, userId, scope, lessonNo, slideIndex })
        if (existing) {
          return { ok: true, infographic: existing, creditsCharged: false, alreadyStored: true }
        }
      }

      const listPrice = imageEngineCredit({ engine: 'gpt', gptQuality, geminiCost: 1 })
      const infographicArtifactKey = buildInfographicArtifactKey(curriculumId, scope, lessonNo, slideIndex)
      const infographicKind = scope === 'slide' ? 'infographic_slide' : scope === 'lesson' ? 'infographic_lesson' : 'infographic_curriculum'
      const { topicLesson, gradeLevelId, subjectId: dbSubjectId } = await loadCurriculumImageMeta(curriculumId)
      const effectiveSubjectId = String(input.subjectId ?? '').trim() || dbSubjectId
      const isEnglishSubject = isEnglishCurriculumSubject(effectiveSubjectId)
      const gradeStyle = slideImageGradeStylePrompt(gradeLevelId)
      const requiredPrecheck = topicLesson
        ? listPrice
        : await estimateCurriculumAiPrecheckAmount({
            userId,
            kind: infographicKind,
            artifactKey: infographicArtifactKey,
            listPrice,
            isRegenerate,
          })
      if (requiredPrecheck > 0) {
        let openBal = 0
        try {
          openBal = await readUserCreditBalance(userId)
        } catch {
          return { ok: false, status: 500, error: 'Không đọc được số dư credits.' }
        }
        if (toTenths(openBal) < toTenths(requiredPrecheck)) {
          return {
            ok: false,
            status: 402,
            error: `Không đủ credits. Cần ${formatCredits(requiredPrecheck)} credits, hiện có ${formatCredits(openBal)}.`,
            code: 'INSUFFICIENT_CREDITS',
            balance: openBal,
            required: requiredPrecheck,
          }
        }
      }

      const genAI = new GoogleGenerativeAI(apiKey)
      const flashModel = genAI.getGenerativeModel({
        ...GEMINI_25_FLASH_NO_THINKING,
        generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
      })
      const slideFlashInstruction = isEnglishSubject ? ENGLISH_SLIDE_FLASH_INSTRUCTION : SLIDE_FLASH_INSTRUCTION
      const lessonFlashInstruction = isEnglishSubject ? ENGLISH_FLASH_INSTRUCTION : FLASH_INSTRUCTION
      const flashUser = scope === 'slide'
        ? `OUTPUT_LANGUAGE code: ${outputLocale} (vi=Vietnamese, en=English, zh=Chinese, ja=Japanese, ko=Korean).${isEnglishSubject ? '\nSUBJECT_MODE: English curriculum — British English (en-GB) PRIMARY first, concise Vietnamese subtitle SECONDARY.' : ''}

Slide title: ${topic || '(none)'}

ONE SLIDE ONLY:
${lessonText}

${slideFlashInstruction}`
        : `OUTPUT_LANGUAGE code: ${outputLocale} (vi=Vietnamese, en=English, zh=Chinese, ja=Japanese, ko=Korean).${isEnglishSubject ? '\nSUBJECT_MODE: English curriculum — British English (en-GB) PRIMARY first, concise Vietnamese subtitle SECONDARY.' : ''}

Topic / lesson title: ${topic || '(none)'}

FULL LESSON CONTENT (all slides / sections combined):
${lessonText}

${lessonFlashInstruction}`
      const flashSafety = {
        safetySettings: [
          { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
          { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
          { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
          { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
        ],
      }
      let summary = ''
      let mermaid = ''
      let flashReady = false
      let blocked = false
      let sawText = false
      for (let attempt = 0; attempt < 2 && !flashReady && !blocked; attempt++) {
        const flashPrompt =
          attempt === 0
            ? flashUser
            : `${flashUser}\n\nThe previous reply was not valid JSON. Return ONLY one JSON object with string keys "summary" and "mermaid". Escape every backslash in formulas.`
        let flashResult: Awaited<ReturnType<typeof flashModel.generateContent>>
        try {
          flashResult = await withTransientGeminiRetry(() => flashModel.generateContent(flashPrompt, flashSafety))
        } catch {
          return { ok: false, status: 502, error: 'Không lấy được phản hồi tóm tắt từ AI. Thử lại sau.' }
        }
        void trackFromUsageMetadata(
          flashResult.response.usageMetadata,
          'gemini-2.5-flash',
          'curriculum-slide-infographic',
          userId,
          null
        )
        let flashText = ''
        try {
          flashText = flashResult.response.text()?.trim() ?? ''
        } catch {
          blocked = true
          break
        }
        if (!flashText) continue
        sawText = true
        try {
          ;({ summary, mermaid } = parseFlashJson(flashText))
          flashReady = true
        } catch {
          /* gọi Flash thêm một lần khi JSON thiếu summary hoặc mermaid */
        }
      }
      if (blocked) {
        return {
          ok: false,
          status: 502,
          error: 'Nội dung slide có thể bị chặn an toàn hoặc AI không trả về văn bản. Thử đổi nội dung hoặc thử lại.',
        }
      }
      if (!flashReady) {
        return {
          ok: false,
          status: 502,
          error: sawText
            ? 'AI không trả về cấu trúc infographic hợp lệ. Thử lại.'
            : 'AI không trả về tóm tắt (văn bản rỗng). Thử lại.',
        }
      }

      const languageName = OUTPUT_LANGUAGE_NAME[outputLocale]
      const gradeStyleBlock = gradeStyle ? `\n${gradeStyle}\n` : '\n'
      const slideImagePrefix = isEnglishSubject ? ENGLISH_SLIDE_IMAGE_INSTRUCTION_PREFIX : SLIDE_IMAGE_INSTRUCTION_PREFIX
      const posterImagePrefix = isEnglishSubject ? ENGLISH_IMAGE_INSTRUCTION_PREFIX : IMAGE_INSTRUCTION_PREFIX
      const posterLanguageHint = isEnglishSubject
        ? 'British English (primary, larger bold) with concise Vietnamese subtitle (smaller underneath)'
        : languageName
      const imagePrompt = scope === 'slide'
        ? `${slideImagePrefix}\n${gradeStyleBlock}${imageTextLanguageLock(outputLocale, isEnglishSubject)}\n\nMAIN POINTS TO WRITE ON THE ILLUSTRATION (these lines only, in the slide's own words):\n${summary}\n\nTHIS SLIDE (draw the illustration from here; do not paste these sentences onto the picture):\n${lessonText}\n\nLAYOUT HINT (do not print this code):\n${mermaid}`
        : `${posterImagePrefix}\n${gradeStyleBlock}${imageTextLanguageLock(outputLocale, isEnglishSubject)}\n\nLESSON KNOWLEDGE (show each line as a large structure/formula or a short heading in ${posterLanguageHint}, never as a paragraph or an objectives list):\n${summary}\n\nHOW THE IDEAS CONNECT (layout only; labels stay short and in ${posterLanguageHint}; do not print the diagram code):\n${mermaid}`

      const bunnyReady = await ensureBunnyWritableBeforeImageModel()
      if (!bunnyReady.ok) return { ok: false, status: 503, error: bunnyReady.error }
      let rawPng: Buffer
      try {
        const generated = await generateGptImage({
          prompt: imagePrompt,
          quality: gptQuality,
          aspectRatio: '16:9',
        })
        rawPng = generated.buffer
        void trackFromUsageMetadata(
          generated.usage,
          'gpt-image-2',
          'curriculum-slide-infographic',
          userId,
          generated.usage.logImageSize
        )
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Không tạo được ảnh infographic. Thử lại sau.'
        return { ok: false, status: 502, error: msg }
      }
      if (!rawPng.length) return { ok: false, status: 502, error: 'AI không trả về ảnh infographic hợp lệ.' }

      let resultBuffer = rawPng
      let resultExt: 'png' | 'webp' = 'png'
      let resultContentType: 'image/png' | 'image/webp' = 'image/png'
      try {
        const optimized = await compressInfographicForProjection(rawPng)
        resultBuffer = optimized.buffer
        resultExt = optimized.ext
        resultContentType = optimized.contentType
        rawPng = Buffer.alloc(0)
      } catch (e) {
        console.warn('[curriculum-slide-infographic] projection compress skipped, fallback png:', e)
        resultBuffer = rawPng
      }
      const resultPath = scope === 'slide'
        ? `results/${userId}/curriculum_infographic_${curriculumId}_l${lessonNo ?? 0}_s${slideIndex ?? 0}_${Date.now()}.${resultExt}`
        : `results/${userId}/curriculum_infographic_${curriculumId}_${Date.now()}.${resultExt}`
      let infographicPublicUrl: string
      try {
        const { publicUrl } = await uploadTryOnImagePublic(resultPath, resultBuffer, {
          contentType: resultContentType,
          upsert: true,
        })
        infographicPublicUrl = publicUrl
      } catch (uploadErr) {
        console.error('[curriculum-slide-infographic] upload:', uploadErr)
        return { ok: false, status: 502, error: 'Không upload được ảnh. Thử lại sau.' }
      }

      const infographic: SlideInfographic = {
        summary,
        mermaid,
        imageUrl: infographicPublicUrl,
        generatedAt: new Date().toISOString(),
      }
      const stored = await persistGeneratedCurriculumImage({
        curriculumId,
        userId,
        scope,
        lessonNo,
        slideIndex,
        infographic,
      })
      if (!stored.ok && stored.reason !== 'no-slides') {
        console.error('[curriculum-slide-infographic] persist', stored.error)
        return { ok: false, status: 502, error: 'Đã tạo ảnh nhưng chưa lưu được để dùng lại. Thử lại.' }
      }

      const charge = topicLesson
        ? await chargeCurriculumFullPrice({
            userId,
            amount: listPrice,
            chargeType: CURRICULUM_AI_CHARGE_TYPES.slideInfographic,
            eventKey: `curriculum_infographic:${userId}:${randomUUID()}`,
            metadata: { curriculumId, scope, lessonNo: lessonNo ?? null, slideIndex: slideIndex ?? null, topicLesson: true },
          })
        : await applyCurriculumAiCharge({
            userId,
            kind: infographicKind,
            artifactKey: infographicArtifactKey,
            listPrice,
            chargeType: CURRICULUM_AI_CHARGE_TYPES.slideInfographic,
            isRegenerate,
            eventKey: `curriculum_infographic:${userId}:${randomUUID()}`,
            metadata: { curriculumId, scope, lessonNo: lessonNo ?? null, slideIndex: slideIndex ?? null },
          })
      if (!charge.ok) {
        return {
          ok: false,
          status: 402,
          error: charge.code === 'INSUFFICIENT_CREDITS' ? 'Không đủ credits để hoàn tất.' : charge.error,
          code: charge.code,
          balance: charge.balance,
          required: charge.required,
          dailyQuota: charge.dailyQuota,
        }
      }
      return {
        ok: true,
        infographic,
        creditsCharged: charge.creditsCharged,
        chargeReason: charge.chargeReason,
        dailyQuota: charge.dailyQuota,
      }
    } finally {
      await imageLock.release()
    }
  } catch (e) {
    if (e instanceof PgAdvisoryLockTimeoutError) {
      return { ok: false, status: 503, error: 'Ảnh này đang được tạo ở phiên khác. Thử lại sau ít phút.' }
    }
    const msg = e instanceof Error ? e.message : String(e)
    if (/500|Internal Server Error|Internal error/i.test(msg)) {
      return { ok: false, status: 503, error: 'Hệ thống quá tải. Thử lại sau ít phút hoặc chọn 2K.' }
    }
    return { ok: false, status: 500, error: msg || 'Lỗi tạo infographic.' }
  }
}
