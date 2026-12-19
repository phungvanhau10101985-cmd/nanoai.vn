/* eslint-disable-next-line @typescript-eslint/ban-ts-comment -- toàn file: giảm nhiễu strict trên action giáo trình lớn */
// @ts-nocheck — service-role + bảng giáo trình khiến hàng trăm chỗ inference strict; giữ một file action lớn ổn định.
'use server'
import { normalizeTopicForSearch } from './lib/topic-normalize'
import { normalizeCurriculumInput, parseCurriculumLessonNumber } from './lib/curriculum-input-normalize'
import { enqueueOfficialQuestionBankSeed } from '@/lib/db/official-question-bank-pg'
import { enqueueLessonMaterialJobs } from '@/lib/db/prepare-lesson-materials-pg'
import { ensureSharedLearningPathForLessonServer } from '@/lib/learning/generate-lesson-path-server'
import { gradeLevelLabel } from './lib/curriculum-subjects'
import { isEnglishCurriculumSubject } from '@/lib/english-coach/standard-english-voices'
import { isValidBookIsbn, normalizeBookIsbn } from './lib/book-isbn'
import {
  curriculumMarkdownIsOriginalBody,
  curriculumOriginalLessonRules,
  stampCurriculumOriginalBody,
  stripCurriculumOriginalBodyMarker,
} from './lib/curriculum-original-body'
import { applyCurriculumMathMarks, curriculumMarkdownForStudents } from './lib/curriculum-math-check'
import {
  LESSON_SLIDES_PER_LESSON,
  buildLessonSlidesFromPieces,
  fitLessonSlidesToExactCount,
} from './lib/lesson-slide-count'
import { repairThenMarkLessonMarkdown } from './lib/curriculum-math-repair'
import { randomUUID } from 'crypto'
import { headers } from 'next/headers'
import { getUserForCreditAction } from '@/lib/auth'
import { recordedCurriculumBuyerSource } from '@/lib/curriculum/curriculum-buyer-source'
import { beginFeatureTrial } from '@/lib/feature-trial-start'
import { getProfileRoleWithFallback } from '@/lib/db/read-user-dashboard-pg'
import { INTERNAL_LESSON_SLIDES_TOKEN } from '@/lib/curriculum/internal-worker-token'
import { assertStepUp, STEP_UP_REQUIRED } from '@/lib/auth/step-up-guard'
import { isPgConfigured } from '@/lib/db/pool'
import { attachTeacherCurriculum } from '@/lib/curriculum/attach-opened-curriculum'
import {
  deleteWorksheetSlideEditHistoryOlderThanPg,
  runClearCurriculumDerivedDataPg,
  fetchUserCustomizedSlidesJsonForCurriculumPg,
  fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg,
  fetchWorksheetCurriculumLessonSlidesRowsForLessonPg,
  fetchWorksheetSlideEditHistoryRecentPg,
  fetchWorksheetSlidesContentJsonForCurriculumPg,
  fetchWorksheetSlidesOriginalContentJsonPg,
  fetchWorksheetSlidesRowMetaAndJsonPg,
  insertWorksheetSlideEditHistoryPg,
  replaceWorksheetCurriculumLessonsPg,
  saveWorksheetCurriculumLessonSlidesCacheRowPg,
  fetchHiddenCurriculumIdsForUserPg,
  fetchUserOpenedCurriculaRowsPg,
  upsertUserHiddenCurriculumPg,
  updateUserCustomizedSlidesJsonPg,
  upsertUserCustomizedSlidesPg,
  insertUserCustomizedSlidesHistoryPg,
  deleteUserCustomizedSlidesHistoryOlderThanPg,
  listUserCustomizedSlidesHistoryRecentPg,
  fetchUserCustomizedSlidesHistoryByIdPg,
  updateWorksheetSlidesContentByCurriculumPg,
  updateWorksheetSlidesOriginalContentJsonPg,
  upsertWorksheetSlidesRowPg,
  fetchWorksheetCurriculumRowByIdPg,
  fetchWorksheetCurriculumUserIdPg,
  listOwnCurriculaPg,
  fetchCurriculaByIdsPg,
  fetchTextbookLessonsForTitleMapPg,
  listCurriculaForExamPg,
  listTextbookLessonsPg,
  fetchTextbookLessonTitleByOrderPg,
  insertTextbookLessonFromImageIfMissingPg,
  fetchCurriculaForCreateDuplicateCheckPg,
  insertWorksheetCurriculumPg,
  updateWorksheetCurriculumSavePg,
  updateWorksheetCurriculumContentMarkdownOnlyPg,
  deleteWorksheetCurriculumByIdPg,
  fetchCurriculumContentTopicByIdPg,
  findTopicCurriculumByNormalizedKeyPg,
  findCurriculumTextbookExactMatchPg,
  updateWorksheetCurriculumTopicAndContentPg,
  insertWorksheetCurriculumAdminReviewPg,
  fetchWorksheetCurriculumLessonsForMetaPg,
  fetchWorksheetCurriculumNumLessonsPg,
  fetchWorksheetCurriculumMarkdownAndNumLessonsPg,
  curriculumBillsEachNewAiPg,
} from '@/lib/db/tao-giao-trinh-curriculum-pg'
import {
  insertSlideEditProposalPg,
  fetchSlideProposalForDeletePg,
  deleteSlideProposalByIdPg,
  upsertSlideEditVotePg,
  fetchSlideProposalVoteSummaryPg,
  fetchSlideProposalForApplyPg,
  fetchSlideProposalForForcePg,
  updateSlideProposalApprovedPg,
  updateSlideProposalRejectedPg,
  listSlideProposalsForCurriculumPg,
  listSlideEditVotesForUserPg,
  listSlideProposalsForAdminPg,
} from '@/lib/db/slide-edit-proposals-pg'
import {
  listCurriculumEditReviewsForAdminPg,
  fetchCurriculumEditReviewByIdPg,
  updateCurriculumEditReviewAfterAdminPg,
} from '@/lib/db/curriculum-edit-reviews-pg'
import {
  fetchLatestWorksheetIdQuestionIdsByCurriculumFromPg,
  fetchWorksheetQuestionIdTypeRowsFromPg,
  fetchWorksheetQuestionsFullByIdsFromPg,
  fetchWorksheetSheetFullByIdFromPg,
  fetchWorksheetSheetMetaForSaveFromPg,
  fetchWorksheetSheetsByCurriculumFromPg,
  insertWorksheetQuestionEditedFromPg,
  insertWorksheetSheetFromCreateFromPg,
  listWorksheetSheetsFromPg,
  updateWorksheetSheetMarkdownQuestionIdsFromPg,
} from '@/lib/db/worksheet-pg'
import {
  acknowledgeQuestionsPg,
  acknowledgedQuestionIdsPg,
  fetchQuestionReviewRowsPg,
  listSheetsContainingQuestionPg,
  personalBodiesForUser,
  pendingQuestionReview,
  previewQuestionBody,
  proposalsFromRows,
  recordQuestionEditPg,
  reviewCountForQuestion,
  sameQuestionContent,
  voteQuestionReviewPg,
  worksheetTeacherReviewRoundKey,
} from '@/lib/db/worksheet-question-review-pg'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { GEMINI_25_FLASH_NO_THINKING, GEMINI_25_PRO } from '@/lib/gemini-config'
import { CurriculumApiFeature, trackCurriculumGeminiResult } from '@/lib/curriculum-api-usage'
import { bindCurriculumApiCost, trackApiUsage } from '@/lib/track-ai-usage'
import {
  buildDeepSeekCompletionBody,
  DEEPSEEK_CHAT_COMPLETIONS_URL,
  resolveDeepSeekVerifyModel,
} from '@/lib/deepseek-api'
import { questionsToMarkdown } from './lib/questions-to-markdown'
import { parseWorksheetIntoBlocks } from './lib/worksheet-parse-questions'
import { blocksToContentJson } from './lib/markdown-to-questions'
import type { SlideInfographic } from './lib/slide-infographic'
import { keepSlideInk, mergeStoredSlideImages, useSharedSlideImages as withSharedSlideImages } from './lib/slide-infographic'
import { publishSharedSlideImages } from './lib/persist-shared-slide-image'
import {
  buildLessonChunksFromSlides,
  parseStoredCurriculumSlidesJson,
  serializeStoredCurriculumSlidesJson,
  type CurriculumLessonChunk,
} from './lib/curriculum-slides-json'
import { CURRICULUM_UI_CREDITS } from './lib/curriculum-credit-costs'
import {
  CURRICULUM_AI_CHARGE_TYPES,
  isCurriculumAiCreditsDisabled,
  LESSON_SLIDE_GENERATE_CREDIT_COST,
  readUserCreditBalance,
  spendCurriculumAiCredits,
} from '@/lib/curriculum-ai-credits'
import {
  applyCurriculumAiCharge,
  buildLessonSlidesArtifactKey,
  chargeCurriculumFullPrice,
  estimateCurriculumAiPrecheckAmount,
  readCurriculumDailyBodyQuota,
} from '@/lib/curriculum-ai-charge-policy'

async function buyerSourceForForm(raw: unknown) {
  let referer = ''
  try {
    referer = (await headers()).get('referer') || ''
  } catch {
    referer = ''
  }
  return recordedCurriculumBuyerSource(raw, referer)
}

function normalizeLooseChar(ch: string): string {
  if (/\s/u.test(ch)) return ' '
  if (ch === '−' || ch === '–' || ch === '—') return '-'
  if (ch === '≥') return '>='
  if (ch === '≤') return '<='
  if (ch === '→') return '->'
  return ch
}

function buildLooseTextIndex(raw: string): { text: string; map: number[] } {
  const src = String(raw ?? '')
  const map: number[] = []
  let out = ''
  let prevSpace = false
  for (let i = 0; i < src.length; i += 1) {
    const normalized = normalizeLooseChar(src[i])
    for (const c of normalized) {
      const isSpace = c === ' '
      if (isSpace) {
        if (prevSpace) continue
        prevSpace = true
      } else {
        prevSpace = false
      }
      out += c
      map.push(i)
    }
  }
  let start = 0
  while (start < out.length && out[start] === ' ') start += 1
  let end = out.length - 1
  while (end >= start && out[end] === ' ') end -= 1
  if (start > end) return { text: '', map: [] }
  return { text: out.slice(start, end + 1), map: map.slice(start, end + 1) }
}

function findLooseRange(haystack: string, needle: string): { start: number; end: number } | null {
  const n = String(needle ?? '').trim()
  if (!n) return null
  const hay = buildLooseTextIndex(haystack)
  const nee = buildLooseTextIndex(n)
  if (!hay.text || !nee.text) return null
  const at = hay.text.indexOf(nee.text)
  if (at < 0) return null
  const endAt = at + nee.text.length - 1
  if (at >= hay.map.length || endAt >= hay.map.length) return null
  const start = hay.map[at]
  const end = hay.map[endAt] + 1
  return { start, end }
}

/** Khi client không gửi curriculumInfographic (undefined), giữ bản đã lưu — tránh lưu slide làm mất infographic. */
async function mergeInfographicForSharedSave(
  curriculumId: string,
  incoming: SlideInfographic | undefined
): Promise<SlideInfographic | undefined> {
  if (incoming !== undefined) return incoming
  if (!isPgConfigured()) return undefined
  const row = await fetchWorksheetSlidesContentJsonForCurriculumPg(curriculumId)
  if (!row?.content_json) return undefined
  return parseStoredCurriculumSlidesJson(row.content_json).curriculumInfographic
}

async function mergeInfographicForPersonalSave(
  userId: string,
  curriculumId: string,
  incoming: SlideInfographic | undefined
): Promise<SlideInfographic | undefined> {
  if (incoming !== undefined) return incoming
  if (!isPgConfigured()) return undefined
  const row = await fetchUserCustomizedSlidesJsonForCurriculumPg(userId, curriculumId)
  if (!row?.slides_json) return undefined
  return parseStoredCurriculumSlidesJson(row.slides_json).curriculumInfographic
}

/** Slide lưu DB (worksheet_slides / user_customized_slides) — giữ khớp client payload */
type WorksheetSlideRow = {
  title: string
  blocks: Array<{ header: string; content: string }>
  imageUrl?: string
  visualEmbed?: string
  visualLayout?: 1 | 2 | 4
  visualCells?: Array<{ visualEmbed?: string; imageUrl?: string }>
  visualInput1?: string
  visualInput2?: string
  visualInput3?: string
  visualInput4?: string
  teacherNotes?: string
  assistantImage?: SlideInfographic
}

type CurriculumLessonRow = {
  lesson_no: number
  lesson_title: string
  lesson_markdown: string
  lesson_json?: unknown
}

function normalizeLessonRows(rows: CurriculumLessonRow[] | null | undefined): CurriculumLessonRow[] {
  if (!Array.isArray(rows) || rows.length === 0) return []
  return rows
    .filter((r) => Number.isFinite(Number(r.lesson_no)) && Number(r.lesson_no) > 0)
    .map((r) => ({
      lesson_no: Math.floor(Number(r.lesson_no)),
      lesson_title: String(r.lesson_title ?? '').trim(),
      lesson_markdown: String(r.lesson_markdown ?? '').trim(),
      lesson_json: r.lesson_json,
    }))
    .filter((r) => r.lesson_markdown.length > 0)
    .sort((a, b) => a.lesson_no - b.lesson_no)
}

function buildLessonMarkdownForDisplay(row: CurriculumLessonRow): string {
  const raw = String(row.lesson_markdown ?? '').trim()
  const title = String(row.lesson_title ?? '').trim()
  const lessonNo = Math.max(1, Math.floor(Number(row.lesson_no) || 1))
  if (!raw) return title ? `### Tiết ${lessonNo}: ${title}` : `### Tiết ${lessonNo}`
  if (/^#{2,3}\s*ti[eế]t\b/im.test(raw)) return raw
  const heading = title ? `### Tiết ${lessonNo}: ${title}` : `### Tiết ${lessonNo}`
  return `${heading}\n\n${raw}`
}

type LessonOutlineAIItem = {
  lessonNo: number
  title: string
  markdown: string
}

function parseLessonOutlineFromUnknown(raw: unknown, expectedLessonCount: number): LessonOutlineAIItem[] {
  const parsed = raw as { lessons?: Array<{ lessonNo?: number; title?: string; markdown?: string }> }
  const rows = (parsed.lessons ?? [])
    .map((r) => ({
      lessonNo: Math.floor(Number(r.lessonNo || 0)),
      title: String(r.title || '').trim(),
      markdown: String(r.markdown || '').trim(),
    }))
    .filter((r) => Number.isFinite(r.lessonNo) && r.lessonNo > 0 && r.markdown.length > 0)
    .sort((a, b) => a.lessonNo - b.lessonNo)
  const expected = Math.max(1, Math.floor(expectedLessonCount || 1))
  if (expected > 1 && rows.length < expected) return []
  return rows
}

function parseLessonOutlineFromJsonRaw(raw: string, expectedLessonCount: number): LessonOutlineAIItem[] {
  try {
    const cleaned = cleanAiJsonText(raw)
    if (!cleaned) return []
    return parseLessonOutlineFromUnknown(JSON.parse(cleaned), expectedLessonCount)
  } catch {
    return []
  }
}

function composeCurriculumMarkdownFromLessonOutline(items: LessonOutlineAIItem[]): string {
  if (!Array.isArray(items) || items.length === 0) return ''
  const parts = items
    .map((item, idx) => {
      const lessonNo = Math.max(1, Math.floor(Number(item.lessonNo) || idx + 1))
      const title = String(item.title || '').trim()
      const raw = normalizeLessonMarkdownText(String(item.markdown || ''))
      const heading = title ? `### Tiết ${lessonNo}: ${title}` : `### Tiết ${lessonNo}`
      if (!raw) return heading
      if (/^#{2,3}\s*ti[eế]t\b/im.test(raw)) return raw
      return `${heading}\n\n${raw}`
    })
    .filter((x) => x.trim().length > 0)
  return parts.join('\n\n')
}

async function buildLessonOutlineByAI(params: {
  markdown: string
  expectedLessonCount: number
  userId?: string | null
}): Promise<LessonOutlineAIItem[]> {
  const apiKey = process.env.GOOGLE_API_KEY?.trim()
  if (!apiKey) return []
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({
    ...GEMINI_25_FLASH_NO_THINKING,
    generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
  })
  const prompt = `Tách giáo trình sau thành JSON theo từng tiết.
Mỗi phần tử lesson phải có:
- lessonNo: số tiết (1..n)
- title: tiêu đề ngắn
- markdown: nội dung đầy đủ của riêng tiết đó (markdown)

Yêu cầu:
- Không bỏ sót nội dung.
- Không trộn nội dung giữa các tiết.
- Giữ nguyên dòng <!-- check ... -->, <!-- curriculum-math-teacher-ok -->, khối <!-- curriculum-math-fail -->, câu «Bài này AI viết sai, cần tính lại.» và câu «Bài này code chưa kiểm được, giáo viên cần xem.»
- Ưu tiên đúng theo heading "### Tiết X".
- Số tiết kỳ vọng: ${Math.max(1, Math.floor(params.expectedLessonCount || 1))}
- Chỉ trả về JSON hợp lệ theo dạng:
{"lessons":[{"lessonNo":1,"title":"...","markdown":"..."}]}

Nội dung:
---
${params.markdown.slice(0, 120000)}
---`
  try {
    const result = await model.generateContent(prompt)
    trackCurriculumGeminiResult(result, GEMINI_25_FLASH_NO_THINKING.model, CurriculumApiFeature.createFromForm, params.userId ?? null)
    const text = result.response.text()?.trim() || ''
    if (!text) return []
    return parseLessonOutlineFromUnknown(JSON.parse(text), params.expectedLessonCount)
  } catch {
    return []
  }
}

async function buildLessonOutlineDirectByAI(params: {
  prompt: string
  expectedLessonCount: number
  userId?: string | null
}): Promise<LessonOutlineAIItem[]> {
  const apiKey = process.env.GOOGLE_API_KEY?.trim()
  if (!apiKey) return []
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({
    ...GEMINI_25_PRO,
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
  })
  try {
    const result = await model.generateContent(params.prompt)
    trackCurriculumGeminiResult(result, GEMINI_25_PRO.model, CurriculumApiFeature.createFromForm, params.userId ?? null)
    const text = cleanAiJsonText(result.response.text() || '')
    if (!text) return []
    return parseLessonOutlineFromUnknown(JSON.parse(text), params.expectedLessonCount)
  } catch {
    return []
  }
}

async function upsertCurriculumLessonRows(curriculumId: string, lessons: LessonOutlineAIItem[]): Promise<void> {
  if (!curriculumId || lessons.length === 0) return
  if (!isPgConfigured()) {
    console.warn('[upsertCurriculumLessonRows] Skipped: DATABASE_URL not set')
    return
  }
  await replaceWorksheetCurriculumLessonsPg(curriculumId, lessons)
}

function cleanAiJsonText(raw: string): string {
  return String(raw || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

function normalizeLessonMarkdownText(text: string): string {
  return String(text || '')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function shouldDropTeacherPlanLine(line: string): boolean {
  const raw = String(line || '').trim()
  if (!raw) return false
  if (/^t[aạ]ch\s*\/\s*g[oộ]p\s*slide\b/i.test(raw)) return true
  if (/^t[aạ]o\s+c[aâ]u\s+h[oỏ]i\b/i.test(raw)) return true
  if (/^(gv|gi[aá]o\s*vi[eê]n)\s*[:\-]/i.test(raw)) return true
  if (/^(hs|h[oọ]c\s*sinh)\s*[:\-]/i.test(raw)) return true
  if (/^(y[eê]u\s*c[aầ]u\s*hs|y[eê]u\s*c[aầ]u\s*h[oọ]c\s*sinh)\b/i.test(raw)) return true
  if (/^h[đd]\s*\d+\b/i.test(raw)) return true
  if (/^ho[aạ]t\s*[đd][oộ]ng\s*\d+\b/i.test(raw)) return true
  if (/^(kh[oơ]i\s*đ[oộ]ng|h[iì]nh\s*th[aà]nh\s*ki[eế]n\s*th[uứ]c|luy[eệ]n\s*t[aậ]p|v[aậ]n\s*d[uụ]ng)\s*\(\s*\d+\s*ph[uú]t\s*\)/i.test(raw)) return true
  if (/^\d+\.\s*(kh[oơ]i\s*đ[oộ]ng|h[iì]nh\s*th[aà]nh\s*ki[eế]n\s*th[uứ]c|luy[eệ]n\s*t[aậ]p|v[aậ]n\s*d[uụ]ng)\s*\(\s*\d+\s*ph[uú]t\s*\)/i.test(raw)) return true
  if (/^h[đd]\d+\s*\(\s*sgk\s*trang\s*\d+/i.test(raw)) return true
  return false
}

function sanitizeStudentFacingText(text: string): string {
  const lines = curriculumMarkdownForStudents(String(text || '')).replace(/\r/g, '').split('\n')
  const kept = lines.filter((line) => !shouldDropTeacherPlanLine(line))
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

function buildLessonSlidesFallback(
  lessonTitle: string,
  lessonMarkdown: string,
  subjectId?: string | null
): WorksheetSlideRow[] {
  const normalized = sanitizeStudentFacingText(normalizeLessonMarkdownText(lessonMarkdown))
  if (!normalized) return []
  const pieces = normalized
    .split(/\n{2,}/)
    .map((p) => p.replace(/^[-*]\s+/gm, '').trim())
    .filter((p) => p.length > 0)
  const isEnglishSubject = isEnglishCurriculumSubject(subjectId)
  return buildLessonSlidesFromPieces(
    lessonTitle,
    pieces,
    isEnglishSubject
      ? { defaultHeader: 'Content', continuationSuffix: '(cont.)', defaultLessonTitle: 'Lesson' }
      : undefined
  )
}

function lessonSlideTextLength(slides: WorksheetSlideRow[]): number {
  return slides.reduce((sum, slide) => sum + slide.blocks.reduce((n, block) => n + block.content.length, 0), 0)
}

async function generateSlidesForLessonByAI(params: {
  lessonTitle: string
  lessonMarkdown: string
  subjectId?: string | null
  gradeLevelId?: string | null
  userId?: string | null
}): Promise<{
  slides: WorksheetSlideRow[]
  source: 'ai-first-pass' | 'ai-retry-pass' | 'fallback-empty' | 'fallback-error' | 'no-api-key'
}> {
  const apiKey = process.env.GOOGLE_API_KEY?.trim()
  if (!apiKey) return { slides: [], source: 'no-api-key' }
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({
    ...GEMINI_25_FLASH_NO_THINKING,
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
  })
  const isEnglishSubject = isEnglishCurriculumSubject(params.subjectId)
  const fitOptions = isEnglishSubject
    ? { defaultHeader: 'Content', continuationSuffix: '(cont.)', defaultLessonTitle: 'Lesson' }
    : undefined
  const bilingualSlideRules = isEnglishSubject
    ? `- ĐÂY LÀ GIÁO TRÌNH MÔN TIẾNG ANH — BẮT BUỘC VIẾT 100% BẰNG TIẾNG ANH ANH-ANH (British English — en-GB) CHO TOÀN BỘ CHỮ CHIẾU TRÊN SLIDE (phù hợp trình độ học sinh ${params.gradeLevelId ? gradeLevelLabel(params.gradeLevelId) : 'phổ thông'}):
  + "title": 100% TIẾNG ANH (ví dụ: "Present Simple Tense", "Vocabulary: Daily Routines", "Pronunciation: /s/ and /z/"). TUYỆT ĐỐI KHÔNG chèn tiếng Việt vào tiêu đề slide.
  + "header" của mỗi block: 100% TIẾNG ANH (ví dụ: "Grammar Rule", "Structure", "Examples", "Vocabulary", "Pronunciation", "Practice", "Remember"). TUYỆT ĐỐI KHÔNG dùng tiêu đề tiếng Việt như "Quy tắc", "Ví dụ", "Nội dung".
  + "content" của mỗi block: 100% TIẾNG ANH ANH-ANH (en-GB) — quy tắc, giải thích ngắn gọn, từ vựng, cấu trúc, ví dụ và câu luyện tập đều viết bằng tiếng Anh rõ ràng, tự nhiên. Đặt MỖI câu / quy tắc / ví dụ trên MỘT DÒNG RIÊNG (cách nhau bằng \\n) để học sinh có thể bấm nghe phát âm từng dòng và bấm từng từ tiếng Anh để tra nghĩa.
  + KHÔNG viết bản dịch hay phụ đề tiếng Việt trong slide mặc định (phụ đề tiếng Việt sẽ được hệ thống bật bổ sung riêng khi giáo viên bật chế độ Song ngữ).`
    : `- BẮT BUỘC TẠO SONG NGỮ VIỆT–ANH NGAY TỪ ĐẦU (Tiếng Việt là CHÍNH, Tiếng Anh Anh-Anh en-GB là PHỤ, phù hợp học sinh ${params.gradeLevelId ? gradeLevelLabel(params.gradeLevelId) : 'phổ thông'}):
  + "title": viết dạng "Tiêu đề tiếng Việt — English Title".
  + "header" của mỗi block: viết dạng "Quy tắc — Rule", "Ví dụ — Example" (Tiếng Việt — English).
  + "content" của mỗi block: với MỖI câu / ý / bước giải tiếng Việt (ngôn ngữ chính, dễ hiểu, bám sát SGK), viết ngay câu dịch tiếng Anh Anh-Anh (en-GB, ngôn ngữ phụ, chuẩn thuật ngữ môn học) ở DÒNG KẾ TIẾP (luân phiên 1 dòng Tiếng Việt rồi 1 dòng Tiếng Anh tương ứng của chính câu đó, cách nhau bằng ký tự xuống dòng \\n).
  + Giữ nguyên 100% số liệu, biến số, ký hiệu toán/lý/hóa và đáp án ở cả hai ngôn ngữ.`
  const slideImageHint = isEnglishSubject
    ? `- Mỗi slide đủ để vẽ một ảnh trợ giảng song ngữ (tiếng Anh chữ to là chính, phụ đề tiếng Việt nhỏ hơn bên dưới) và ra một câu hỏi tình huống từ ví dụ trên slide đó.`
    : `- Mỗi slide đủ để vẽ một ảnh trợ giảng song ngữ Việt–Anh và ra một câu hỏi tình huống từ ví dụ trên slide đó.`
  const slideCountRules = `- Tạo đúng ${LESSON_SLIDES_PER_LESSON} slide, không hơn không kém. Không cắt bớt slide và không bỏ slide.
- ${LESSON_SLIDES_PER_LESSON} slide phải chứa đủ mọi ý của tiết, theo đúng thứ tự giáo trình. Không bỏ ý để vừa số lượng. Không cắt cụt một ý giữa chừng.
- Nếu tiết có hơn ${LESSON_SLIDES_PER_LESSON} ý: gộp các ý liền nhau vào cùng một slide và viết đủ từng ý.
- Nếu tiết có ít hơn ${LESSON_SLIDES_PER_LESSON} ý: tách ý dài thành các phần trọn (quy tắc, ví dụ, bước giải, luyện tập có trong tiết) để đủ ${LESSON_SLIDES_PER_LESSON} slide. Không bịa ý ngoài giáo trình.
${slideImageHint}`
  const jsonSchemaExample = isEnglishSubject
    ? `{"slides":[{"title":"English Slide Title","blocks":[{"header":"Grammar Rule","content":"..."},{"header":"Examples","content":"..."}],"teacherNotes":"Ngã rẽ: ...\\nVì sao: ..."}]}`
    : `{"slides":[{"title":"Tiêu đề tiếng Việt — English Title","blocks":[{"header":"Quy tắc — Rule","content":"..."},{"header":"Ví dụ — Example","content":"..."}],"teacherNotes":"Ngã rẽ: ...\\nVì sao: ..."}]}`
  const retrySchemaExample = isEnglishSubject
    ? `{"slides":[{"title":"English Slide Title","blocks":[{"header":"Key Point","content":"..."}]}]}`
    : `{"slides":[{"title":"Tiêu đề tiếng Việt — English Title","blocks":[{"header":"Nội dung — Content","content":"..."}]}]}`
  const studentSlideStyleRule = isEnglishSubject
    ? `- Slide chiếu cho học sinh: block "Grammar Rule" / "Key Point" / "Vocabulary" nêu quy tắc hoặc kiến thức ngắn gọn bằng tiếng Anh chuẩn Anh-Anh (en-GB); block "Examples" / "Practice" đưa câu ví dụ, hội thoại hoặc bài tập ngắn bằng tiếng Anh (mỗi câu một dòng riêng). Nếu nguồn giáo trình viết lời giải thích bằng tiếng Việt, hãy chuyển sang câu tiếng Anh ngắn gọn, dễ hiểu phù hợp trình độ học sinh.`
    : `- Slide chiếu cho học sinh: "Quy tắc — Rule" là một câu hoặc một công thức (có bản tiếng Anh ngay dòng dưới). "Ví dụ — Example" là một tình huống hoặc một phép tính có số, lấy từ ví dụ giáo trình tự đặt. Nếu ví dụ đó có lời giải thì đưa đủ bước chính (mỗi dòng tiếng Việt kèm 1 dòng tiếng Anh tương ứng ngay bên dưới).`
  const retryBlockRule = isEnglishSubject
    ? `- Mỗi slide có các block bằng tiếng Anh như "Grammar Rule" / "Key Point", "Examples" / "Practice" (100% tiếng Anh cho title, header và content), và teacherNotes dạng "Ngã rẽ: ...\\nVì sao: ...".`
    : `- Mỗi slide có block "Quy tắc — Rule", block "Ví dụ — Example" có số hoặc tình huống, và teacherNotes dạng "Ngã rẽ: ...\\nVì sao: ...".`
  const prompt = `Tạo slide cho đúng MỘT TIẾT học từ markdown dưới đây.
Trả JSON:
${jsonSchemaExample}

Yêu cầu:
${slideCountRules}
${bilingualSlideRules}
- Bám mạch kiến thức của giáo trình tiết đã cho.
${studentSlideStyleRule}
- teacherNotes chỉ để tạo câu hỏi và ảnh, không phải chữ chiếu: một lỗi học sinh hay mắc với đúng ví dụ đó, và một câu vì sao đáp án đúng.
- Không thêm đề, số bài tập, số trang hay lời giải in trong sách.
- Sắp xếp mạch nội dung theo đúng trình tự giáo trình (khởi động -> kiến thức -> luyện tập -> vận dụng nếu có).
- Không đưa lên slide bài nằm trong dấu «Bài này AI viết sai, cần tính lại» hoặc «Bài này code chưa kiểm được, giáo viên cần xem», và không đưa dòng kiểm tra <!-- check ... -->.
- Không đưa lên slide các nhãn/ghi chú kiểu giáo án cho giáo viên: "Hình thành kiến thức (20 phút)", "Hoạt động 1", "HĐ4 (SGK trang ...)", "Yêu cầu HS", "Tách/Gộp slide", "Tạo câu hỏi ... credits", "GV/HS: ...".
- teacherNotes tối đa 280 ký tự.
- Không dùng LaTeX $...$, dùng Unicode dễ đọc.
- Chỉ trả JSON hợp lệ.

Tiêu đề tiết: ${params.lessonTitle || (isEnglishSubject ? 'Lesson' : 'Tiết học')}

Nội dung tiết:
---
${params.lessonMarkdown.slice(0, 90000)}
---`
  const retryPrompt = `Trả về JSON hợp lệ duy nhất theo schema sau:
${retrySchemaExample}

Ràng buộc:
- Chỉ dùng dữ liệu của MỘT tiết bên dưới.
- Không markdown code fence, không giải thích.
${slideCountRules}
${bilingualSlideRules}
${retryBlockRule}
- Các ví dụ có lời giải phải giữ đủ bước lập luận chính.
- Chỉ xuất nội dung phù hợp học sinh nhìn trên màn chiếu; loại bỏ toàn bộ nhãn điều phối tiết học cho giáo viên.
- teacherNotes <= 280 ký tự.

Tiêu đề tiết: ${params.lessonTitle || (isEnglishSubject ? 'Lesson' : 'Tiết học')}
Nội dung tiết:
---
${params.lessonMarkdown.slice(0, 90000)}
---`
  const defaultHeader = isEnglishSubject ? 'Content' : 'Nội dung'
  const parseSlidesFromText = (raw: string): WorksheetSlideRow[] => {
    const text = cleanAiJsonText(raw)
    if (!text) return []
    const parsed = JSON.parse(text) as { slides?: Array<{ title?: string; teacherNotes?: string; blocks?: Array<{ header?: string; content?: string }> }> }
    return (parsed.slides ?? [])
      .map((s) => {
        const title = sanitizeStudentFacingText(String(s.title || 'Slide').trim()) || 'Slide'
        const blocksRaw = Array.isArray(s.blocks) ? s.blocks : []
        const blocks = blocksRaw
          .map((b) => ({
            header: sanitizeStudentFacingText(String(b?.header || defaultHeader).trim()) || defaultHeader,
            content: sanitizeStudentFacingText(String(b?.content || '').trim()),
          }))
          .filter((b) => b.content.length > 0)
        if (blocks.length === 0) return null
        const teacherNotes = sanitizeStudentFacingText(String(s.teacherNotes || '').trim()).slice(0, 280)
        return { title, blocks, ...(teacherNotes ? { teacherNotes } : {}) } as WorksheetSlideRow
      })
      .filter((s): s is WorksheetSlideRow => !!s)
  }
  const readSlides = (raw: string): WorksheetSlideRow[] => {
    try {
      return parseSlidesFromText(raw)
    } catch (err) {
      console.warn('[lesson-slides] parse-failed', err)
      return []
    }
  }
  try {
    const result = await model.generateContent(prompt)
    trackCurriculumGeminiResult(result, GEMINI_25_FLASH_NO_THINKING.model, CurriculumApiFeature.lessonSlidesGenerate, params.userId ?? null)
    let chosen = readSlides(result.response.text() || '')
    let source: 'ai-first-pass' | 'ai-retry-pass' = 'ai-first-pass'
    if (chosen.length !== LESSON_SLIDES_PER_LESSON) {
      console.warn('[lesson-slides] count-mismatch, retrying', {
        lessonTitle: params.lessonTitle,
        markdownLength: params.lessonMarkdown.length,
        slideCount: chosen.length,
        expected: LESSON_SLIDES_PER_LESSON,
      })
      try {
        const retryResult = await model.generateContent(retryPrompt)
        trackCurriculumGeminiResult(retryResult, GEMINI_25_FLASH_NO_THINKING.model, CurriculumApiFeature.lessonSlidesGenerate, params.userId ?? null)
        const secondPass = readSlides(retryResult.response.text() || '')
        if (lessonSlideTextLength(secondPass) > lessonSlideTextLength(chosen)) {
          chosen = secondPass
          source = 'ai-retry-pass'
        }
      } catch (retryErr) {
        console.warn('[lesson-slides] retry-failed', retryErr)
      }
    }
    const fitted = fitLessonSlidesToExactCount(chosen, fitOptions)
    if (fitted.length === LESSON_SLIDES_PER_LESSON) return { slides: fitted, source }
    const fallback = buildLessonSlidesFallback(params.lessonTitle, params.lessonMarkdown, params.subjectId)
    console.warn('[lesson-slides] use-fallback', {
      lessonTitle: params.lessonTitle,
      aiSlides: chosen.length,
      fittedSlides: fitted.length,
      fallbackSlides: fallback.length,
    })
    return { slides: fallback, source: 'fallback-empty' }
  } catch (err) {
    console.warn('[lesson-slides] ai-generate-error-use-fallback', err)
    return {
      slides: buildLessonSlidesFallback(params.lessonTitle, params.lessonMarkdown, params.subjectId),
      source: 'fallback-error',
    }
  }
}

const TEXTBOOK_NAMES: Record<string, string> = {
  'ket-noi-tri-thuc': 'Kết nối tri thức với cuộc sống',
  'canh-dieu': 'Cánh diều',
  'chan-troi-sang-tao': 'Chân trời sáng tạo',
  khac: 'Không chỉ định',
}

const LESSON_TYPE_NAMES: Record<string, string> = {
  'hinh-thanh-kien-thuc': 'Bài hình thành kiến thức mới (Lý thuyết)',
  'luyen-tap': 'Bài luyện tập / Ôn tập',
  'thuc-hanh': 'Bài thực hành',
}

const SUBJECT_NAMES: Record<string, string> = {
  toan: 'Toán học',
  'ngu-van': 'Ngữ văn',
  'tieng-anh': 'Tiếng Anh',
  'vat-ly': 'Vật lý',
  'hoa-hoc': 'Hóa học',
  'sinh-hoc': 'Sinh học',
  'lich-su': 'Lịch sử',
  'dia-ly': 'Địa lý',
  gdcd: 'Giáo dục công dân',
  'tin-hoc': 'Tin học',
  'cong-nghe': 'Công nghệ',
  'am-nhac': 'Âm nhạc',
  'my-thuat': 'Mỹ thuật',
  'the-duc': 'Thể dục',
  khac: 'Khác',
}

/** AI trích tối đa 5 chủ đề từ nội dung giáo trình. */
async function extractLessonTopicsFromContent(
  content: string,
  genAI: GoogleGenerativeAI,
  userId?: string | null
): Promise<string[]> {
  try {
    const prompt = `Trích từ giáo trình dưới đây tối đa 5 chủ đề/kiến thức chính (mỗi topic 1-5 từ, tiếng Việt, cụ thể không chung chung).
Ví dụ: Nguyên hàm, Tích phân, Ứng dụng tích phân, Đạo hàm, Cực trị hàm số.

GIÁO TRÌNH:
---
${content.slice(0, 6000)}
---

Trả về JSON: { "topics": ["topic1", "topic2", ...] }
Chỉ trả về JSON, không markdown.`
    const model = genAI.getGenerativeModel({
      ...GEMINI_25_FLASH_NO_THINKING,
      generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
    })
    const result = await model.generateContent(prompt)
    trackCurriculumGeminiResult(
      result,
      GEMINI_25_FLASH_NO_THINKING.model,
      CurriculumApiFeature.lessonTopicsExtract,
      userId ?? null
    )
    const text = result.response.text()?.trim() || ''
    if (!text) return []
    const parsed = JSON.parse(text) as { topics?: string[] }
    const raw = Array.isArray(parsed?.topics) ? parsed.topics : []
    const normalized = raw
      .map((t) => normalizeTopicForSearch(String(t ?? '').trim()))
      .filter((n) => n.length >= 2)
    return Array.from(new Set(normalized)).slice(0, 5)
  } catch {
    return []
  }
}

/** Gắn ngay giáo trình vào tài khoản giáo viên (bỏ ẩn, ghi user_opened_curricula, đồng bộ vào lớp cùng môn/khối). */
async function bindCurriculumToTeacher(
  userId: string,
  curriculumId: string | null | undefined,
  buyerSource?: { source: string; detail: string } | null
) {
  const id = String(curriculumId ?? '').trim()
  const teacherId = String(userId ?? '').trim()
  if (!id || !teacherId) return
  const res = await attachTeacherCurriculum({
    userId: teacherId,
    curriculumId: id,
    buyerSource: buyerSource ?? null,
    skipExistenceCheck: true,
  })
  if (res.error) {
    console.warn('[tao-giao-trinh] bindCurriculumToTeacher', { teacherId, curriculumId: id, error: res.error })
  }
}

export async function createCurriculum(formData: FormData) {
  if (!formData || typeof formData.get !== 'function') {
    return { error: 'Dữ liệu không hợp lệ. Vui lòng thử lại.' }
  }
  const createMode = ((formData.get('createMode') as string)?.trim() || 'textbook') as 'textbook' | 'topic'
  const topic = (formData.get('topic') as string)?.trim() || ''
  const goals = (formData.get('goals') as string)?.trim() || ''
  const bookIsbnRaw = (formData.get('bookIsbn') as string)?.trim() || ''
  const bookIsbn = normalizeBookIsbn(bookIsbnRaw)

  const n = normalizeCurriculumInput({
    subjectId: formData.get('subjectId') as string,
    gradeLevelId: formData.get('gradeLevelId') as string,
    textbookSetId: formData.get('textbookSetId') as string,
    textbookVolume: formData.get('textbookVolume') as string,
    lessonNumber: formData.get('lessonNumber') as string,
    numLessons: formData.get('numLessons') as string,
    lessonDurationMinutes: formData.get('lessonDurationMinutes') as string,
    lessonTypeId: formData.get('lessonTypeId') as string,
  })

  const { subjectId, gradeLevelId, textbookSetId, textbookVolume: vol, lessonNumber: lessonNum, numLessons: numTiet, lessonDurationMinutes: thoiLuong, lessonTypeId } = n

  const isTopicMode = createMode === 'topic'

  if (isTopicMode) {
    if (!topic || topic.length < 2) {
      return { error: 'Vui lòng nhập chủ đề (ít nhất 2 ký tự).' }
    }
  } else if (!lessonNum) {
    return { error: 'Vui lòng nhập bài số (1–999; có thể 1.5, 2.5…).' }
  }
  if (!isTopicMode && textbookSetId === 'khac') {
    if (!bookIsbn) return { error: 'Vui lòng nhập ISBN cho sách khác NXB.' }
    if (!isValidBookIsbn(bookIsbn)) return { error: 'ISBN không hợp lệ (chấp nhận ISBN-10 hoặc ISBN-13).' }
  }

  const subjectName = SUBJECT_NAMES[subjectId] || subjectId
  const gradeLabel = gradeLevelLabel(gradeLevelId, 'vi')
  const textbookName = TEXTBOOK_NAMES[textbookSetId] || TEXTBOOK_NAMES.khac
  const lessonTypeName = LESSON_TYPE_NAMES[lessonTypeId] || LESSON_TYPE_NAMES['hinh-thanh-kien-thuc']

  const result = await getUserForCreditAction()
  if ('error' in result) return { error: result.error }
  const { user } = result

  if (isTopicMode) {
    const cached = await findTopicModeCacheMatch({
      rawTopic: topic,
      subjectId,
      gradeLevelId,
      lessonTypeId,
      numLessons: numTiet,
      lessonDurationMinutes: thoiLuong,
    })
    if (cached.hit) {
      const buyerSource = await buyerSourceForForm(formData.get('buyerSource'))
      await bindCurriculumToTeacher(user.id, cached.hit.id, buyerSource)
      return {
        success: true,
        curriculumMarkdown: cached.hit.curriculumMarkdown,
        curriculumId: cached.hit.id,
        matched: true,
        creditsCharged: false,
      }
    }
    const topicPrice = CURRICULUM_UI_CREDITS.createOrFromImage
    if (!isCurriculumAiCreditsDisabled()) {
      if (!isPgConfigured()) {
        return { error: 'Máy chủ thiếu DATABASE_URL — không thể kiểm tra/trừ credit.', code: 'BILLING_CONFIG_MISSING' }
      }
      const balance = await readUserCreditBalance(user.id)
      if (balance < topicPrice) {
        return {
          error: 'insufficient_credits',
          code: 'INSUFFICIENT_CREDITS',
          balance,
          required: topicPrice,
        }
      }
    }
  }

  const loadLessonTitleFromDb = async () => {
    if (!lessonNum) return null
    if (!isPgConfigured()) return null
    return fetchTextbookLessonTitleByOrderPg({
      subjectId,
      gradeLevelId,
      textbookSetId,
      lessonOrder: lessonNum,
      textbookVolume: vol,
    })
  }

  let match: { id: string; content_markdown: string } | null = null
  if (!isTopicMode && lessonNum) {
    const pickMatch = (
      existing: Array<{
        id: string
        content_markdown: string
        textbook_volume?: string | null
        lesson_number?: number | string | null
        textbook_isbn?: string | null
      }>
    ) =>
      existing?.find((r) => {
        const rVol = r.textbook_volume
        const rNum = r.lesson_number
        const rNumParsed = parseCurriculumLessonNumber(rNum as string | number | null | undefined)
        const rIsbn = normalizeBookIsbn(r.textbook_isbn)
        const volMatch = (vol ?? '') === (rVol ?? '')
        const numMatch = rNumParsed != null && lessonNum === rNumParsed
        const isbnMatch = textbookSetId !== 'khac' || !bookIsbn || rIsbn === bookIsbn
        return volMatch && numMatch && isbnMatch
      }) ?? null

    if (isPgConfigured()) {
      const existing = await fetchCurriculaForCreateDuplicateCheckPg({
        subjectId,
        gradeLevelId,
        textbookSetId,
        lessonTypeId,
        numLessons: numTiet,
        lessonDurationMinutes: thoiLuong,
        textbookIsbnWhenKhac: textbookSetId === 'khac' ? bookIsbn : null,
      })
      match = pickMatch(existing) as { id: string; content_markdown: string } | null
    }
  }

  if (match) {
    const buyerSource = await buyerSourceForForm(formData.get('buyerSource'))
    await bindCurriculumToTeacher(user.id, match.id, buyerSource)
    return {
      success: true,
      curriculumMarkdown: stripCurriculumOriginalBodyMarker(match.content_markdown),
      curriculumId: match.id,
      matched: true,
    }
  }

  // Tra cứu tên bài từ mục lục SGK trong DB (chỉ mode textbook)
  const lessonTitle: string | null = isTopicMode ? null : await loadLessonTitleFromDb()

  const bookScope = isTopicMode
    ? textbookSetId === 'khac'
      ? 'Phạm vi: chủ đề tự do, không gắn một cuốn SGK cụ thể.'
      : `Phạm vi kiến thức: bộ sách ${textbookName}. Bộ sách chỉ để xác định bài đang dạy, không phải nguồn để chép.`
    : `Bài: ${lessonNum}${lessonTitle ? ` — ${lessonTitle}` : ''}
Bộ sách: ${textbookName}
Phạm vi: dạy đúng kiến thức của bài này. Tên bài và số bài chỉ là nhãn.`

  const directPrompt = `Soạn giáo trình và trả về JSON từng tiết trực tiếp.
Môn: ${subjectName}
Khối lớp: ${gradeLabel}
${isTopicMode ? `Chủ đề: ${topic}` : ''}
Loại bài: ${lessonTypeName}
Thời lượng: ${numTiet} tiết x ${thoiLuong} phút
${goals ? `Mục tiêu bổ sung: ${goals}` : ''}
${bookScope}

${curriculumOriginalLessonRules(thoiLuong, subjectId)}

Chỉ trả JSON hợp lệ:
{"lessons":[{"lessonNo":1,"title":"...","markdown":"..."}]}
`

  const createdCurriculumId = randomUUID()
  bindCurriculumApiCost(createdCurriculumId)
  try {
    const lessonOutline = await buildLessonOutlineDirectByAI({
      prompt: directPrompt,
      expectedLessonCount: numTiet,
      userId: user.id,
    })
    if (lessonOutline.length <= 0) {
      return { error: 'AI chưa trả về JSON theo từng tiết. Vui lòng bấm tạo lại.' }
    }

    const topicFinal = isTopicMode ? topic : (topic.trim() ? topic : (lessonTitle ?? `Bài ${lessonNum}`))
    const markedOutline = []
    for (const item of lessonOutline) {
      markedOutline.push({
        ...item,
        markdown: await repairThenMarkLessonMarkdown(item.markdown, user.id, subjectId),
      })
    }
    const markdownFromLessons = composeCurriculumMarkdownFromLessonOutline(markedOutline)
    if (!markdownFromLessons.trim()) {
      return { error: 'Không thể tổng hợp content_markdown từ JSON theo từng tiết.' }
    }
    const storedMarkdown = stampCurriculumOriginalBody(markdownFromLessons)
    const visibleMarkdown = stripCurriculumOriginalBodyMarker(storedMarkdown)
    const apiKey = process.env.GOOGLE_API_KEY
    let lessonTopics: string[] = []
    if (apiKey) {
      const genAI = new GoogleGenerativeAI(apiKey)
      lessonTopics = await extractLessonTopicsFromContent(markdownFromLessons, genAI, user.id)
    }

    if (!isPgConfigured()) {
      return {
        success: true,
        curriculumMarkdown: visibleMarkdown,
        curriculumId: null,
        saveFailed: 'Thiếu DATABASE_URL — không thể lưu giáo trình vào kho.',
      }
    }

    const buyerSource = await buyerSourceForForm(formData.get('buyerSource'))
    const ins = await insertWorksheetCurriculumPg({
      id: createdCurriculumId,
      userId: user?.id ?? null,
      topic: topicFinal,
      subjectId,
      gradeLevelId,
      textbookSetId: isTopicMode ? 'khac' : textbookSetId,
      textbookVolume: isTopicMode ? null : vol,
      textbookIsbn: isTopicMode ? null : (textbookSetId === 'khac' ? bookIsbn : null),
      lessonNumber: isTopicMode ? null : lessonNum,
      lessonTypeId,
      numLessons: numTiet,
      lessonDurationMinutes: thoiLuong,
      goals: goals.trim() || null,
      contentMarkdown: storedMarkdown,
      lessonTopics: lessonTopics.length >= 1 ? lessonTopics : null,
      createdSource: buyerSource.source,
      createdSourceDetail: buyerSource.detail,
    })
    if ('error' in ins) {
      console.warn('[createCurriculum] Insert failed:', ins.error)
      return { success: true, curriculumMarkdown: visibleMarkdown, curriculumId: null, saveFailed: ins.error }
    }
    const curriculumId = ins.id ?? null
    if (curriculumId) await upsertCurriculumLessonRows(curriculumId, markedOutline)
    if (curriculumId && user?.id) {
      await bindCurriculumToTeacher(user.id, curriculumId, buyerSource)
      const lessonNos = markedOutline.map((item) => item.lessonNo)
      try {
        await enqueueLessonMaterialJobs({ curriculumId, userId: user.id, lessonNos })
      } catch (prepError) {
        console.warn('[createCurriculum] lesson materials', prepError)
      }
      try {
        await enqueueOfficialQuestionBankSeed({ curriculumId, userId: user.id })
      } catch (seedError) {
        console.warn('[createCurriculum] question bank', seedError)
      }
    }
    if (!isTopicMode || isCurriculumAiCreditsDisabled() || !user?.id || !curriculumId) {
      return { success: true, curriculumMarkdown: visibleMarkdown, curriculumId, matched: false, creditsCharged: false }
    }
    const charge = await chargeCurriculumFullPrice({
      userId: user.id,
      amount: CURRICULUM_UI_CREDITS.createOrFromImage,
      chargeType: CURRICULUM_AI_CHARGE_TYPES.topicCreate,
      eventKey: `curriculum_topic:${user.id}:${curriculumId}`,
      metadata: { subjectId, gradeLevelId, topic: topicFinal, curriculumId },
    })
    if (!charge.ok) {
      return {
        success: true,
        curriculumMarkdown: visibleMarkdown,
        curriculumId,
        matched: false,
        creditsCharged: false,
        chargeError: charge.error,
        code: charge.code,
        balance: charge.balance,
        required: charge.required,
      }
    }
    return {
      success: true,
      curriculumMarkdown: visibleMarkdown,
      curriculumId,
      matched: false,
      creditsCharged: charge.creditsCharged,
      newBalance: charge.newBalance,
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { error: `Tạo giáo trình thất bại: ${msg}` }
  }
}

/** Lưu giáo trình vào kho (tạo mới hoặc cập nhật khi có curriculumId).
 * Chuẩn hóa đầu vào trước khi lưu. */
export async function saveCurriculum(formData: FormData) {
  if (!formData || typeof formData.get !== 'function') {
    return { error: 'Dữ liệu không hợp lệ.' }
  }
  const curriculumMarkdownRaw = (formData.get('curriculumMarkdown') as string)?.trim() || ''
  const curriculumMarkdown = stripCurriculumOriginalBodyMarker(curriculumMarkdownRaw)
  const lessonOutlineJsonRaw = (formData.get('lessonOutlineJson') as string)?.trim() || ''
  const topic = (formData.get('topic') as string)?.trim() || ''
  const goals = (formData.get('goals') as string)?.trim() || ''
  const curriculumId = (formData.get('curriculumId') as string)?.trim() || null
  const bookIsbn = normalizeBookIsbn((formData.get('bookIsbn') as string)?.trim() || '')

  const n = normalizeCurriculumInput({
    subjectId: formData.get('subjectId') as string,
    gradeLevelId: formData.get('gradeLevelId') as string,
    textbookSetId: formData.get('textbookSetId') as string,
    textbookVolume: formData.get('textbookVolume') as string,
    lessonNumber: formData.get('lessonNumber') as string,
    numLessons: formData.get('numLessons') as string,
    lessonDurationMinutes: formData.get('lessonDurationMinutes') as string,
    lessonTypeId: formData.get('lessonTypeId') as string,
  })

  const { subjectId, gradeLevelId, textbookSetId, textbookVolume: vol, lessonNumber: lessonNum, numLessons: numTiet, lessonDurationMinutes: thoiLuong, lessonTypeId } = n

  if (!curriculumMarkdown) {
    return { error: 'Thiếu nội dung giáo trình.' }
  }
  // Cho phép lưu theo chủ đề (topic) khi không có bài số – dùng topic làm tiêu đề
  if (!lessonNum && !topic) {
    return { error: 'Thiếu bài số hoặc chủ đề.' }
  }

  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể lưu giáo trình.' }
  }

  const topicFinal = topic || `Bài ${lessonNum}`
  const requestOriginalBody = String(formData.get('bodyPolicy') || '').trim() === 'original-knowledge'
  const submittedOriginalBody = curriculumMarkdownIsOriginalBody(curriculumMarkdownRaw)
  let existingOriginalBody = false
  if (curriculumId) {
    const existing = await fetchCurriculumContentTopicByIdPg(curriculumId)
    existingOriginalBody = curriculumMarkdownIsOriginalBody(existing?.content_markdown)
  }
  const shouldStampOriginalBody = requestOriginalBody || submittedOriginalBody || existingOriginalBody
  const applyBodyPolicy = (markdown: string) =>
    shouldStampOriginalBody ? stampCurriculumOriginalBody(markdown) : stripCurriculumOriginalBodyMarker(markdown)
  if (textbookSetId === 'khac' && lessonNum) {
    if (!bookIsbn) return { error: 'Vui lòng nhập ISBN cho sách khác NXB.' }
    if (!isValidBookIsbn(bookIsbn)) return { error: 'ISBN không hợp lệ (chấp nhận ISBN-10 hoặc ISBN-13).' }
  }

  const presetCurriculumId = curriculumId || randomUUID()
  bindCurriculumApiCost(presetCurriculumId)

  // Chỉ trích lesson_topics khi TẠO MỚI (không có curriculumId) – tránh gọi AI mỗi lần "Lưu thay đổi"
  let lessonTopics: string[] | null = null
  const apiKey = process.env.GOOGLE_API_KEY?.trim()
  if (!curriculumId && apiKey && curriculumMarkdown.length >= 100) {
    const genAI = new GoogleGenerativeAI(apiKey)
    const extracted = await extractLessonTopicsFromContent(curriculumMarkdown, genAI, user.id)
    lessonTopics = extracted.length >= 5 ? extracted : null
  }

  if (curriculumId) {
    const existingOwnerId = await fetchWorksheetCurriculumUserIdPg(curriculumId)
    const callerRole = await getProfileRoleWithFallback(user.id)
    const isAdmin = callerRole === 'admin'
    if (existingOwnerId && existingOwnerId !== user.id && !isAdmin) {
      return { error: 'Bạn không có quyền chỉnh sửa giáo trình này.' }
    }
    const lessonOutline = lessonOutlineJsonRaw
      ? parseLessonOutlineFromJsonRaw(lessonOutlineJsonRaw, numTiet)
      : await buildLessonOutlineByAI({
          markdown: curriculumMarkdown,
          expectedLessonCount: numTiet,
          userId: user.id,
        })
    if (lessonOutline.length <= 0) {
      return { error: 'AI chưa tách được giáo trình JSON theo từng tiết. Vui lòng thử lưu lại.' }
    }
    const markedOutline = lessonOutline.map((item) => ({
      ...item,
      markdown: applyCurriculumMathMarks(item.markdown, { subjectId }),
    }))
    const markdownFromLessons = composeCurriculumMarkdownFromLessonOutline(markedOutline)
    if (!markdownFromLessons.trim()) {
      return { error: 'Không thể tổng hợp content_markdown từ JSON theo từng tiết.' }
    }
    const upd = await updateWorksheetCurriculumSavePg({
      curriculumId,
      ownerUserId: isAdmin ? null : user.id,
      topic: topicFinal,
      subjectId,
      gradeLevelId,
      textbookSetId: lessonNum ? textbookSetId : 'khac',
      textbookVolume: lessonNum ? vol : null,
      textbookIsbn: lessonNum && textbookSetId === 'khac' ? bookIsbn : null,
      lessonNumber: lessonNum,
      lessonTypeId,
      numLessons: numTiet,
      lessonDurationMinutes: thoiLuong,
      goals: goals || null,
      contentMarkdown: applyBodyPolicy(markdownFromLessons),
    })
    if (upd.error) return { error: `Cập nhật thất bại: ${upd.error}` }
    await upsertCurriculumLessonRows(curriculumId, markedOutline)
    if (user?.id) {
      const buyerSource = await buyerSourceForForm(formData.get('buyerSource'))
      await bindCurriculumToTeacher(user.id, curriculumId, buyerSource)
      const lessonNos = markedOutline.map((item) => item.lessonNo)
      try {
        await enqueueLessonMaterialJobs({ curriculumId, userId: user.id, lessonNos })
      } catch (prepError) {
        console.warn('[saveCurriculum] lesson materials', prepError)
      }
      try {
        await enqueueOfficialQuestionBankSeed({ curriculumId, userId: user.id })
      } catch (seedError) {
        console.warn('[saveCurriculum] question bank', seedError)
      }
    }
    return {
      success: true,
      curriculumId,
    }
  }

  let newCurriculumId: string | null = null

  const buyerSource = await buyerSourceForForm(formData.get('buyerSource'))
  const ins = await insertWorksheetCurriculumPg({
    id: presetCurriculumId,
    userId: user?.id ?? null,
    topic: topicFinal,
    subjectId,
    gradeLevelId,
    textbookSetId: lessonNum ? textbookSetId : 'khac',
    textbookVolume: lessonNum ? vol : null,
    textbookIsbn: lessonNum && textbookSetId === 'khac' ? bookIsbn : null,
    lessonNumber: lessonNum,
    lessonTypeId,
    numLessons: numTiet,
    lessonDurationMinutes: thoiLuong,
    goals: goals || null,
    contentMarkdown: applyBodyPolicy(curriculumMarkdown),
    lessonTopics,
    createdSource: buyerSource.source,
    createdSourceDetail: buyerSource.detail,
  })
  if ('error' in ins) return { error: `Lưu thất bại: ${ins.error}` }
  newCurriculumId = ins.id ?? null

  if (newCurriculumId) {
    const lessonOutline = lessonOutlineJsonRaw
      ? parseLessonOutlineFromJsonRaw(lessonOutlineJsonRaw, numTiet)
      : await buildLessonOutlineByAI({
          markdown: curriculumMarkdown,
          expectedLessonCount: numTiet,
          userId: user.id,
        })
    if (lessonOutline.length <= 0) {
      const d = await deleteWorksheetCurriculumByIdPg(newCurriculumId)
      if (d.error) return { error: d.error }
      return { error: 'AI chưa tách được giáo trình JSON theo từng tiết. Vui lòng thử lưu lại.' }
    }
    const markedOutline = lessonOutline.map((item) => ({
      ...item,
      markdown: applyCurriculumMathMarks(item.markdown, { subjectId }),
    }))
    const markdownFromLessons = composeCurriculumMarkdownFromLessonOutline(markedOutline)
    if (!markdownFromLessons.trim()) {
      const d = await deleteWorksheetCurriculumByIdPg(newCurriculumId)
      if (d.error) return { error: d.error }
      return { error: 'Không thể tổng hợp content_markdown từ JSON theo từng tiết.' }
    }
    const u = await updateWorksheetCurriculumContentMarkdownOnlyPg(newCurriculumId, applyBodyPolicy(markdownFromLessons))
    if (u.error) return { error: u.error }
    await upsertCurriculumLessonRows(newCurriculumId, markedOutline)
    if (user?.id) {
      const lessonNos = markedOutline.map((item) => item.lessonNo)
      try {
        await enqueueLessonMaterialJobs({ curriculumId: newCurriculumId, userId: user.id, lessonNos })
      } catch (prepError) {
        console.warn('[saveCurriculum] lesson materials', prepError)
      }
      try {
        await enqueueOfficialQuestionBankSeed({ curriculumId: newCurriculumId, userId: user.id })
      } catch (seedError) {
        console.warn('[saveCurriculum] question bank', seedError)
      }
    }
  }
  await bindCurriculumToTeacher(user.id, newCurriculumId, buyerSource)
  return { success: true, curriculumId: newCurriculumId }
}

/** Lưu số bài + tên bài vào mục lục SGK khi tạo giáo trình từ ảnh – để giáo viên khác nhập đúng số bài là thấy nút Xem giáo trình */
export async function saveTextbookLessonFromImage(opts: {
  subjectId: string
  gradeLevelId: string
  textbookSetId: string
  lessonNumber: number
  lessonTitle: string
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể lưu mục lục SGK.' }
  }

  const { subjectId, gradeLevelId, textbookSetId, lessonNumber, lessonTitle } = opts
  if (!lessonTitle?.trim() || lessonNumber < 1 || lessonNumber > 999.99) return { success: true }

  const title = lessonTitle.trim()
  const titleNormalized = normalizeTopicForSearch(title) || title.toLowerCase().replace(/\s+/g, ' ').trim()

  const r = await insertTextbookLessonFromImageIfMissingPg({
    subjectId,
    gradeLevelId,
    textbookSetId,
    lessonNumber,
    title,
    titleNormalized,
  })
  if (r.error) return { error: r.error }
  return { success: true }
}

/** Khớp đúng khóa đã chuẩn hóa. Không gọi AI. */
async function findTopicModeCacheMatch(opts: {
  rawTopic: string
  subjectId: string
  gradeLevelId: string
  lessonTypeId: string
  numLessons: number
  lessonDurationMinutes: number
}): Promise<{
  hit: { id: string; topic: string; curriculumMarkdown: string } | null
  similarItems: Array<{ id: string; topic: string; score: number }>
}> {
  const topicNormalized = normalizeTopicForSearch(opts.rawTopic)
  if (!topicNormalized || topicNormalized.length < 2 || !isPgConfigured()) {
    return { hit: null, similarItems: [] }
  }
  const row = await findTopicCurriculumByNormalizedKeyPg({
    subjectId: opts.subjectId,
    gradeLevelId: opts.gradeLevelId,
    lessonTypeId: opts.lessonTypeId,
    numLessons: opts.numLessons,
    lessonDurationMinutes: opts.lessonDurationMinutes,
    topicNormalized,
  })
  const markdown = stripCurriculumOriginalBodyMarker(row?.content_markdown)
  if (!row || !markdown) return { hit: null, similarItems: [] }
  return {
    hit: { id: row.id, topic: row.topic, curriculumMarkdown: markdown },
    similarItems: [],
  }
}

/** Kiểm tra DB đã có giáo trình khớp (môn + lớp + bộ sách + tập + loại bài + bài số + số tiết + thời gian) chưa.
 * Chuẩn hóa đầu vào trước khi tra để khớp với DB. */
export async function checkCurriculumExists(opts: {
  subjectId: string
  gradeLevelId: string
  textbookSetId: string
  textbookVolume?: string
  bookIsbn?: string
  lessonNumber?: number
  numLessons: number
  lessonDurationMinutes: number
  lessonTypeId?: string
  createMode?: 'textbook' | 'topic'
  topic?: string
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }

  const normalizedIsbn = normalizeBookIsbn(opts.bookIsbn)
  const n = normalizeCurriculumInput({
    subjectId: opts.subjectId,
    gradeLevelId: opts.gradeLevelId,
    textbookSetId: opts.textbookSetId,
    textbookVolume: opts.textbookVolume,
    lessonNumber: opts.lessonNumber,
    numLessons: opts.numLessons,
    lessonDurationMinutes: opts.lessonDurationMinutes,
    lessonTypeId: opts.lessonTypeId,
  })

  const isTopicMode = opts.createMode === 'topic'
  if (isTopicMode) {
    const found = await findTopicModeCacheMatch({
      rawTopic: String(opts.topic || ''),
      subjectId: n.subjectId,
      gradeLevelId: n.gradeLevelId,
      lessonTypeId: n.lessonTypeId,
      numLessons: n.numLessons,
      lessonDurationMinutes: n.lessonDurationMinutes,
    })
    if (found.hit) {
      return {
        exists: true,
        curriculumId: found.hit.id,
        curriculumMarkdown: found.hit.curriculumMarkdown,
        topic: found.hit.topic,
        similarItems: found.similarItems,
      }
    }
    return { exists: false, similarItems: found.similarItems }
  }

  if (!n.lessonNumber) return { exists: false }

  if (!isPgConfigured()) {
    return { exists: false }
  }

  if (n.textbookSetId === 'khac') {
    if (!normalizedIsbn) return { exists: false }
    if (!isValidBookIsbn(normalizedIsbn)) return { exists: false }
  }
  const row = await findCurriculumTextbookExactMatchPg({
    subjectId: n.subjectId,
    gradeLevelId: n.gradeLevelId,
    textbookSetId: n.textbookSetId,
    lessonTypeId: n.lessonTypeId,
    numLessons: n.numLessons,
    lessonDurationMinutes: n.lessonDurationMinutes,
    lessonNumber: n.lessonNumber,
    textbookVolume: n.textbookVolume,
    textbookIsbnWhenKhac: n.textbookSetId === 'khac' ? normalizedIsbn : null,
  })
  if (row) {
    return {
      exists: true,
      curriculumId: row.id,
      curriculumMarkdown: stripCurriculumOriginalBodyMarker(row.content_markdown),
      topic: row.topic,
    }
  }
  return { exists: false }
}

/** Danh sách bài học chuẩn SGK – để giáo viên chọn, không gõ tay */
export async function listTextbookLessons(opts: {
  subjectId: string
  gradeLevelId: string
  textbookSetId: string
  textbookVolume?: string
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }

  if (!isPgConfigured()) {
    return { success: true, items: [] }
  }

  try {
    const items = await listTextbookLessonsPg(opts)
    return { success: true, items }
  } catch {
    return { success: true, items: [] }
  }
}

/** Không còn dùng AI tạo mục lục – chỉ trả về từ DB. Nút "Làm mới" gọi listTextbookLessons. */
export async function refreshTextbookLessonsByAI(opts: {
  subjectId: string
  gradeLevelId: string
  textbookSetId: string
  textbookVolume?: string
}) {
  return listTextbookLessons(opts)
}

/** Không dùng AI tạo mục lục nữa. Mục lục chỉ lấy từ DB (đã seed hoặc import thủ công). */
export async function fetchTextbookLessonsByAI(opts: {
  subjectId: string
  gradeLevelId: string
  textbookSetId: string
  textbookVolume?: string
}) {
  void opts
  return { error: 'Mục lục không được tạo bằng AI. Vui lòng dùng dữ liệu có sẵn trong DB hoặc import từ nguồn chính thức.' }
}

/** Danh sách giáo trình đã lưu – gồm: (1) giáo trình user tạo, (2) giáo trình user đã mở (kể cả của người khác). Loại trừ user đã ẩn. */
export async function listCurricula(opts?: { subjectId?: string; gradeLevelId?: string; limit?: number }) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải danh sách giáo trình.' }
  }

  const hiddenIds: string[] = []
  if (user?.id) {
    hiddenIds.push(...(await fetchHiddenCurriculumIdsForUserPg(user.id)))
  }

  const limit = Math.min(200, opts?.limit ?? 200)

  type OwnListItem = {
    id: string
    topic: string
    subject_id: string
    grade_level_id: string
    textbook_set_id?: string
    textbook_volume?: string | null
    lesson_number?: number | null
    lesson_type_id?: string
    num_lessons?: number
    lesson_duration_minutes?: number
    created_at: string
  }

  const ownItems: OwnListItem[] = (await listOwnCurriculaPg({
    userId: user.id,
    subjectId: opts?.subjectId,
    gradeLevelId: opts?.gradeLevelId,
    hiddenCurriculumIds: hiddenIds,
    limit,
  })) as OwnListItem[]

  let openedItems: OwnListItem[] = []
  const ownIds = new Set(ownItems.map((c) => c.id))
  if (user?.id) {
    const openedRows = await fetchUserOpenedCurriculaRowsPg(user.id, limit)
    if (openedRows?.length) {
      const openedIds = openedRows.map((r) => r.curriculum_id).filter((id) => !ownIds.has(id) && !hiddenIds.includes(id))
      if (openedIds.length > 0) {
        const openedData = await fetchCurriculaByIdsPg({
          ids: openedIds,
          subjectId: opts?.subjectId,
          gradeLevelId: opts?.gradeLevelId,
        })
        openedItems = (openedData ?? []) as OwnListItem[]
        const openedOrder = new Map(openedRows.map((r) => [r.curriculum_id, r.opened_at]))
        openedItems.sort((a, b) => {
          const ta = openedOrder.get(a.id) ?? ''
          const tb = openedOrder.get(b.id) ?? ''
          return tb.localeCompare(ta)
        })
      }
    }
  }

  const items = [...openedItems, ...ownItems]

  // Bổ sung tên bài từ mục lục SGK cho giáo trình có lesson_number nhưng topic chỉ là "Bài X"
  const needEnrich = items.filter(
    (c) =>
      (c as { lesson_number?: number | null }).lesson_number != null &&
      !(c.topic ?? '').includes(': ')
  ) as Array<{ id: string; topic: string; subject_id: string; grade_level_id: string; textbook_set_id?: string; textbook_volume?: string | null; lesson_number?: number | null }>
  if (needEnrich.length > 0) {
    const lessonOrders = Array.from(new Set(needEnrich.map((c) => c.lesson_number!)))
    const subjectIds = Array.from(new Set(needEnrich.map((c) => c.subject_id)))
    const gradeIds = Array.from(new Set(needEnrich.map((c) => c.grade_level_id)))
    const textbookIds = Array.from(new Set(needEnrich.map((c) => c.textbook_set_id).filter(Boolean) as string[]))
    if (subjectIds.length && gradeIds.length && textbookIds.length) {
      const lessons = await fetchTextbookLessonsForTitleMapPg({
        subjectIds,
        gradeIds,
        textbookIds,
        lessonOrders,
      })

      const titleMap = new Map<string, string>()
      for (const l of lessons ?? []) {
        const vol = l.textbook_volume ?? ''
        const key = `${l.subject_id}|${l.grade_level_id}|${l.textbook_set_id}|${l.lesson_order}|${vol}`
        if (!titleMap.has(key)) titleMap.set(key, l.title)
      }

      for (const c of items) {
        const r = c as { lesson_number?: number | null; textbook_volume?: string | null; textbook_set_id?: string }
        const num = r.lesson_number
        if (num == null || (c.topic ?? '').includes(': ')) continue
        const vol = r.textbook_volume ?? ''
        const key = `${c.subject_id}|${c.grade_level_id}|${r.textbook_set_id ?? ''}|${num}|${vol}`
        const title = titleMap.get(key)
        if (title) (c as { topic: string }).topic = title
      }
    }
  }

  return { success: true, items }
}

/** Ghi nhận giáo viên đã mở giáo trình – dùng khi load/xem giáo trình trong tao-giao-trinh */
export async function recordCurriculumOpen(curriculumId: string, buyerSource?: unknown) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!user?.id) return { success: true }

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể ghi nhận mở giáo trình.' }
  }

  const openedAt = new Date().toISOString()
  const source = await buyerSourceForForm(buyerSource)
  const r = await attachTeacherCurriculum({
    userId: user.id,
    curriculumId,
    openedAtIso: openedAt,
    buyerSource: source,
    skipExistenceCheck: true,
  })
  if (r.error) return { error: r.error }
  return { success: true }
}

/** Danh sách giáo trình đã mở – hiển thị ở trên cùng khi chọn giáo trình cho bài thi */
export async function listOpenedCurriculaForExam(opts?: { subjectId?: string; gradeLevelId?: string; limit?: number }) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!user?.id) return { success: true, items: [] }

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải danh sách giáo trình đã mở.' }
  }

  const hiddenIds: string[] = await fetchHiddenCurriculumIdsForUserPg(user.id)

  const openedLimit = Math.min(50, opts?.limit ?? 30)
  const openedRows = await fetchUserOpenedCurriculaRowsPg(user.id, openedLimit)
  if (!openedRows?.length) return { success: true, items: [] }

  const curriculumIds = openedRows.map((r) => r.curriculum_id)

  const rows = await fetchCurriculaByIdsPg({
    ids: curriculumIds,
    subjectId: opts?.subjectId,
    gradeLevelId: opts?.gradeLevelId,
    hiddenCurriculumIds: hiddenIds,
  })
  const curricula = rows as Array<
    Record<string, unknown> & {
      id: string
      topic: string
      subject_id: string
      grade_level_id: string
      user_id?: string | null
    }
  >
  if (!curricula.length) return { success: true, items: [] }

  const needEnrich = curricula.filter(
    (c) => (c as { lesson_number?: number | null }).lesson_number != null && !(c.topic ?? '').includes(': ')
  )
  if (needEnrich.length > 0) {
    const lessonOrders = Array.from(new Set(needEnrich.map((c) => (c as { lesson_number?: number }).lesson_number!)))
    const subjectIds = Array.from(new Set(needEnrich.map((c) => c.subject_id)))
    const gradeIds = Array.from(new Set(needEnrich.map((c) => c.grade_level_id)))
    const textbookIds = Array.from(new Set(needEnrich.map((c) => (c as { textbook_set_id?: string }).textbook_set_id).filter(Boolean) as string[]))
    if (subjectIds.length && gradeIds.length && textbookIds.length) {
      const lessons = await fetchTextbookLessonsForTitleMapPg({
        subjectIds,
        gradeIds,
        textbookIds,
        lessonOrders,
      })
      const titleMap = new Map<string, string>()
      for (const l of lessons ?? []) {
        const vol = l.textbook_volume ?? ''
        const key = `${l.subject_id}|${l.grade_level_id}|${l.textbook_set_id}|${l.lesson_order}|${vol}`
        if (!titleMap.has(key)) titleMap.set(key, l.title)
      }
      for (const c of curricula) {
        const r = c as { lesson_number?: number | null; textbook_volume?: string | null; textbook_set_id?: string }
        const num = r.lesson_number
        if (num == null || (c.topic ?? '').includes(': ')) continue
        const vol = r.textbook_volume ?? ''
        const key = `${c.subject_id}|${c.grade_level_id}|${r.textbook_set_id ?? ''}|${num}|${vol}`
        const title = titleMap.get(key)
        if (title) (c as { topic: string }).topic = title
      }
    }
  }

  const ordered = curriculumIds
    .map((id) => curricula.find((c) => c.id === id))
    .filter(Boolean) as typeof curricula
  const enriched = ordered.map((c) => ({
    ...c,
    isOwn: c.user_id === user?.id,
    isOpened: true,
  }))
  return { success: true, items: enriched }
}

/** Danh sách giáo trình cho Tạo bài thi – chỉ giáo trình của giáo viên đang đăng nhập (tự tạo hoặc trong «Giáo trình của tôi»), lọc theo môn/khối. */
export async function listCurriculaForExam(opts?: { subjectId?: string; gradeLevelId?: string; limit?: number }) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải danh sách giáo trình cho bài thi.' }
  }

  const hiddenIds: string[] = []
  if (user?.id) {
    hiddenIds.push(...(await fetchHiddenCurriculumIdsForUserPg(user.id)))
  }

  const limit = Math.min(300, opts?.limit ?? 200)

  type ExamCurriculumRow = {
    id: string
    topic: string
    subject_id: string
    grade_level_id: string
    textbook_set_id?: string
    textbook_volume?: string | null
    lesson_number?: number | null
    user_id?: string | null
    is_opened?: boolean
  }

  const items: ExamCurriculumRow[] = (await listCurriculaForExamPg({
    userId: user?.id ?? null,
    hiddenCurriculumIds: hiddenIds,
    subjectId: opts?.subjectId,
    gradeLevelId: opts?.gradeLevelId,
    limit,
  })) as ExamCurriculumRow[]

  const needEnrich = items.filter(
    (c) => c.lesson_number != null && !(c.topic ?? '').includes(': ')
  )
  if (needEnrich.length > 0) {
    const lessonOrders = Array.from(new Set(needEnrich.map((c) => c.lesson_number!)))
    const subjectIds = Array.from(new Set(needEnrich.map((c) => c.subject_id)))
    const gradeIds = Array.from(new Set(needEnrich.map((c) => c.grade_level_id)))
    const textbookIds = Array.from(new Set(needEnrich.map((c) => c.textbook_set_id).filter(Boolean) as string[]))
    if (subjectIds.length && gradeIds.length && textbookIds.length) {
      const lessons = await fetchTextbookLessonsForTitleMapPg({
        subjectIds,
        gradeIds,
        textbookIds,
        lessonOrders,
      })
      const titleMap = new Map<string, string>()
      for (const l of lessons ?? []) {
        const vol = l.textbook_volume ?? ''
        const key = `${l.subject_id}|${l.grade_level_id}|${l.textbook_set_id}|${l.lesson_order}|${vol}`
        if (!titleMap.has(key)) titleMap.set(key, l.title)
      }
      for (const c of items) {
        const num = c.lesson_number
        if (num == null || (c.topic ?? '').includes(': ')) continue
        const vol = c.textbook_volume ?? ''
        const key = `${c.subject_id}|${c.grade_level_id}|${c.textbook_set_id ?? ''}|${num}|${vol}`
        const title = titleMap.get(key)
        if (title) c.topic = title
      }
    }
  }

  const enriched = items.map((c) => ({
    ...c,
    isOwn: c.user_id === user?.id,
    isOpened: Boolean(c.is_opened),
  }))
  return { success: true, items: enriched }
}

/** Ẩn giáo trình khỏi danh sách của mình (soft delete) – dữ liệu vẫn lưu DB cho giáo viên khác */
export async function deleteCurriculum(id: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể ẩn giáo trình.' }
  }
  const r = await upsertUserHiddenCurriculumPg(user!.id, id)
  if (r.error) return { error: r.error }
  return { success: true }
}

/** Xóa dữ liệu phát sinh của giáo trình trước khi tạo lại (ghi đè): worksheet + slides + lịch sử chỉnh sửa. */
export async function clearCurriculumDerivedData(curriculumId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId) return { error: 'Vui lòng đăng nhập.' }

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể xóa dữ liệu phát sinh.' }
  }
  const ownerId = await fetchWorksheetCurriculumUserIdPg(curriculumId)
  const role = await getProfileRoleWithFallback(userId)
  if (!ownerId || (ownerId !== userId && role !== 'admin')) {
    return { error: 'Bạn không có quyền xóa dữ liệu phát sinh của giáo trình này.' }
  }
  const r = await runClearCurriculumDerivedDataPg(curriculumId)
  if (r.error) return { error: r.error }
  return { success: true }
}

/** Lấy chi tiết giáo trình theo id – cho phép load bất kỳ (kể cả khi match từ giáo viên khác) */
export async function getCurriculumById(id: string, opts?: { skipBind?: boolean }) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải giáo trình.' }
  }
  const row = await fetchWorksheetCurriculumRowByIdPg(id)
  if (!row) return { error: 'Không tìm thấy giáo trình.' }
  if (authResult.user?.id && !opts?.skipBind) {
    await bindCurriculumToTeacher(authResult.user.id, id)
  }
  return {
    success: true,
    curriculum: {
      ...row,
      content_markdown: stripCurriculumOriginalBodyMarker(String(row.content_markdown ?? '')),
    },
  }
}

/** Kiểm tra người dùng hiện tại có phải chủ sở hữu giáo trình không */
export async function isCurriculumOwner(curriculumId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { success: false, isOwner: false }

  if (!isPgConfigured()) {
    return { success: false, isOwner: false }
  }
  const ownerId = await fetchWorksheetCurriculumUserIdPg(curriculumId)
  if (ownerId == null) return { success: false, isOwner: false }
  const isOwner = ownerId === authResult.user?.id
  return { success: true, isOwner: !!isOwner }
}

/** Danh sách phiếu bài tập đã lưu */
export async function listWorksheets(opts?: { subjectId?: string; gradeLevelId?: string; limit?: number }) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải danh sách phiếu bài tập.' }
  }
  const items = await listWorksheetSheetsFromPg(opts)
  return { success: true, items }
}

/** Lấy chi tiết phiếu bài tập theo id */
export async function getWorksheetById(id: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải phiếu bài tập.' }
  }
  const data = await fetchWorksheetSheetFullByIdFromPg(id)
  if (!data) return { error: 'Không tìm thấy phiếu bài tập.' }

  const questionIds = (data.question_ids ?? []) as string[]
  let contentMarkdown = (data.content_markdown ?? '') as string
  if (questionIds.length) {
    const { worksheetDisplayMarkdownFromDb } = await import('./lib/merge-worksheet-content')
    contentMarkdown = await worksheetDisplayMarkdownFromDb(contentMarkdown, questionIds, authResult.user?.id ?? null)
  }
  return { success: true, worksheet: { ...data, content_markdown: contentMarkdown } }
}

/** Lưu phiếu. Câu mới vào bản chung ngay. Câu đã có thì giáo viên sửa tay và dùng ngay bản đó. Người sau xem cả bản gốc và bản sửa. Duyệt thì dùng bản sửa, không duyệt thì giữ bản gốc. Đủ 7 duyệt thì thay bản gốc. Đủ 7 không duyệt thì bỏ bản sửa. Mỗi lần sửa đếm lại. */
export async function saveWorksheetContent(formData: FormData) {
  if (!formData || typeof formData.get !== 'function') {
    return { error: 'Dữ liệu không hợp lệ.' }
  }
  const worksheetId = (formData.get('worksheetId') as string)?.trim() || ''
  const contentMarkdown = (formData.get('contentMarkdown') as string)?.trim() || ''
  if (!worksheetId) return { error: 'Thiếu worksheetId.' }
  if (!contentMarkdown) return { error: 'Nội dung phiếu bài tập không được để trống.' }

  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id ?? null

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể lưu phiếu bài tập.' }
  }

  const ws = await fetchWorksheetSheetMetaForSaveFromPg(worksheetId)
  if (!ws) return { error: 'Không tìm thấy phiếu bài tập.' }

  if (!userId) return { error: 'Vui lòng đăng nhập để lưu phiếu.' }
  const role = await getProfileRoleWithFallback(userId)
  const isSheetOwnerOrAdmin = ws.user_id === userId || role === 'admin'

  const blocks = parseWorksheetIntoBlocks(contentMarkdown)
  const questionIds = (ws.question_ids ?? []) as string[]
  const qRows = questionIds.length > 0 ? await fetchWorksheetQuestionIdTypeRowsFromPg(questionIds) : []
  const ordered = questionIds.map((id) => qRows?.find((r) => r.id === id)).filter(Boolean) as Array<{ id: string; type: string }>
  const toSync = blocksToContentJson(blocks, ordered)
  const sharedRows = questionIds.length > 0 ? await fetchWorksheetQuestionsFullByIdsFromPg(questionIds) : []
  const sharedById = new Map(sharedRows.map((row) => [row.id, row.content_json]))
  const personalById = personalBodiesForUser(await fetchQuestionReviewRowsPg(questionIds), userId)

  const newQuestionIds: string[] = []
  let personal = false
  for (let i = 0; i < toSync.length; i++) {
    const item = toSync[i]
    if (!item?.content_json) continue

    if (item.id) {
      const baseline = personalById.has(item.id) ? personalById.get(item.id) : sharedById.get(item.id)
      if (!sameQuestionContent(baseline, item.content_json)) {
        try {
          await recordQuestionEditPg({ questionId: item.id, userId, body: item.content_json })
        } catch (error) {
          return { error: error instanceof Error ? error.message : 'Không lưu được bản sửa.' }
        }
        personal = true
      }
      newQuestionIds.push(item.id)
    } else {
      if (!isSheetOwnerOrAdmin) {
        return { error: 'Bạn không có quyền sửa cấu trúc phiếu bài tập của người khác.' }
      }
      const ins = await insertWorksheetQuestionEditedFromPg({
        userId: userId ?? ws.user_id ?? null,
        curriculumId: ws.curriculum_id ?? null,
        type: item.type,
        subjectId: ws.subject_id ?? 'toan',
        gradeLevelId: ws.grade_level_id ?? 'lop-6',
        topic: ws.topic ?? null,
        contentJson: item.content_json,
        order: newQuestionIds.length,
      })
      if (ins.error) return { error: ins.error }
      if (ins.id) newQuestionIds.push(ins.id)
    }
  }

  if (!isSheetOwnerOrAdmin) {
    return { success: true, personal }
  }

  const { worksheetDisplayMarkdownFromDb } = await import('./lib/merge-worksheet-content')
  const sharedMarkdown = newQuestionIds.length
    ? await worksheetDisplayMarkdownFromDb('', newQuestionIds)
    : contentMarkdown
  const up = await updateWorksheetSheetMarkdownQuestionIdsFromPg(worksheetId, sharedMarkdown, newQuestionIds)
  if (up.error) return { error: up.error }
  return { success: true, personal }
}

/** Số người đã duyệt và không duyệt câu đang sửa. Mỗi người một phiếu, tính sau lần sửa mới nhất. */
export async function getWorksheetBlockReviewCount(worksheetId: string, blockIndex: number) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { agreeCount: 0, rejectCount: 0, editCount: 0 }
  const userId = authResult.user?.id
  if (!userId || !worksheetId || blockIndex < 0) return { agreeCount: 0, rejectCount: 0, editCount: 0 }
  const ws = await fetchWorksheetSheetMetaForSaveFromPg(worksheetId)
  const ids = ((ws?.question_ids ?? []) as string[]).filter(Boolean)
  const questionId = ids[blockIndex]
  if (!questionId) return { agreeCount: 0, rejectCount: 0, editCount: 0 }
  const rows = await fetchQuestionReviewRowsPg([questionId])
  return reviewCountForQuestion(rows.filter((row) => row.question_id === questionId))
}

export async function listWorksheetQuestionProposals(worksheetId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId || !worksheetId) return { proposals: [] }
  const ws = await fetchWorksheetSheetMetaForSaveFromPg(worksheetId)
  const ids = ((ws?.question_ids ?? []) as string[]).filter(Boolean)
  if (!ids.length) return { proposals: [] }
  const [reviewRows, sharedRows] = await Promise.all([
    fetchQuestionReviewRowsPg(ids),
    fetchWorksheetQuestionsFullByIdsFromPg(ids),
  ])
  const sharedById = new Map(sharedRows.map((row) => [row.id, row.content_json]))
  const sharedMeta = new Map(sharedRows.map((row) => [row.id, row]))
  const { questionBlockMarkdown } = await import('./lib/questions-to-markdown')
  const proposals = proposalsFromRows(reviewRows, userId, sharedById)
  return {
    proposals: proposals.map((item) => {
      const meta = sharedMeta.get(item.questionId)
      const shared = sharedById.get(item.questionId)
      const base = {
        type: meta?.type ?? 'essay',
        difficulty: meta?.difficulty ?? undefined,
        source: meta?.source ?? undefined,
        verified_at: meta?.verified_at ?? null,
      }
      const { editedBody, ...rest } = item
      return {
        ...rest,
        type: meta?.type === 'quiz' ? 'quiz' as const : 'essay' as const,
        originalPreview: previewQuestionBody(shared),
        originalBlock: questionBlockMarkdown({ ...base, content_json: shared }),
        editedBlock: questionBlockMarkdown({ ...base, content_json: editedBody }),
      }
    }),
  }
}

/** Câu giáo viên này chưa xác nhận. Câu đã duyệt thì không đưa vào danh sách. */
async function buildTeacherReviewItems(userId: string, ids: string[]) {
  if (!ids.length) return { items: [], roundKey: '', viewerId: userId }
  const [reviewRows, sharedRows, ackedIds] = await Promise.all([
    fetchQuestionReviewRowsPg(ids),
    fetchWorksheetQuestionsFullByIdsFromPg(ids),
    acknowledgedQuestionIdsPg(userId, ids),
  ])
  const acked = new Set(ackedIds)
  const sharedById = new Map(sharedRows.map((row) => [row.id, row]))
  const personal = personalBodiesForUser(reviewRows, userId)
  const { questionBlockMarkdown } = await import('./lib/questions-to-markdown')
    const items = ids.filter((questionId) => {
      const mine = reviewRows.filter((row) => row.question_id === questionId)
      const pending = pendingQuestionReview(mine, userId, questionId)
      if (pending) {
        if (pending.authorIsMe || pending.myVote) return false
        return true
      }
      return !acked.has(questionId)
    }).map((questionId) => {
    const index = ids.indexOf(questionId)
    const meta = sharedById.get(questionId)
    const shared = meta?.content_json
    const base = {
      type: meta?.type ?? 'essay',
      difficulty: meta?.difficulty ?? undefined,
      source: meta?.source ?? undefined,
      verified_at: meta?.verified_at ?? null,
    }
    const mine = reviewRows.filter((row) => row.question_id === questionId)
    const pending = pendingQuestionReview(mine, userId, questionId)
    const counts = reviewCountForQuestion(mine)
    const usingIsEdit = Boolean(pending && (pending.authorIsMe || pending.myVote === 'agree'))
    const usingBody = personal.has(questionId) ? personal.get(questionId) : shared
    const otherBody = pending ? (usingIsEdit ? shared : pending.lastEdit.body) : null
    return {
      questionId,
      index,
      type: meta?.type ?? 'essay',
      usingBlock: questionBlockMarkdown({ ...base, content_json: usingBody }),
      otherBlock: otherBody == null ? null : questionBlockMarkdown({ ...base, content_json: otherBody }),
      otherIsOriginal: usingIsEdit,
      agreeCount: pending ? pending.agreeCount : 0,
      rejectCount: pending ? pending.rejectCount : 0,
      editCount: counts.editCount,
      authorIsMe: pending?.authorIsMe ?? false,
      myVote: pending?.myVote ?? null,
      pending: Boolean(pending),
    }
  })
  return { items, roundKey: worksheetTeacherReviewRoundKey(items), viewerId: userId }
}

/** Danh sách câu trước khi mở slide giáo viên. Mỗi câu một bản đang dùng, kèm số phiếu của vòng sửa hiện tại. */
export async function listWorksheetTeacherReview(worksheetId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId || !worksheetId) return { items: [], roundKey: '', viewerId: userId ?? '' }
  const ws = await fetchWorksheetSheetMetaForSaveFromPg(worksheetId)
  const ids = ((ws?.question_ids ?? []) as string[]).filter(Boolean)
  return buildTeacherReviewItems(userId, ids)
}

/** Câu đã chọn trên trang tạo đề mà giáo viên này chưa duyệt. Câu đã duyệt thì bỏ qua. */
export async function listExamTeacherReview(questionIds: string[]) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId) return { items: [], roundKey: '', viewerId: '' }
  const ids = [...new Set(questionIds.map((id) => id.trim()).filter(Boolean))]
  return buildTeacherReviewItems(userId, ids)
}

export async function voteWorksheetQuestion(questionId: string, vote: 'agree' | 'reject') {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId) return { error: 'Vui lòng đăng nhập.' }
  const result = await voteQuestionReviewPg({ questionId, userId, vote })
  if (result.error) return { error: result.error }
  if (result.applied) {
    const { worksheetDisplayMarkdownFromDb } = await import('./lib/merge-worksheet-content')
    const sheets = await listSheetsContainingQuestionPg(questionId)
    for (const sheet of sheets) {
      const ids = (sheet.question_ids ?? []).map(String).filter(Boolean)
      const sharedMarkdown = await worksheetDisplayMarkdownFromDb('', ids)
      await updateWorksheetSheetMarkdownQuestionIdsFromPg(sheet.id, sharedMarkdown, ids)
    }
  }
  return { success: true, applied: result.applied }
}

/** Xác nhận một câu trước khi mở slide. Có bản sửa của người khác thì phiếu đúng/sai đi kèm. Không có lối bỏ qua. */
export async function confirmWorksheetQuestionReview(questionId: string, choice: 'agree' | 'reject' = 'agree') {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId) return { error: 'Vui lòng đăng nhập.' }
  if (!questionId) return { error: 'Thiếu câu cần duyệt.' }
  const rows = await fetchQuestionReviewRowsPg([questionId])
  const pending = pendingQuestionReview(rows, userId, questionId)
  if (choice === 'reject' && (!pending || pending.authorIsMe)) {
    return { error: 'Không có bản sửa để không đồng ý.' }
  }
  if (pending && !pending.authorIsMe && pending.myVote !== choice) {
    const voted = await voteWorksheetQuestion(questionId, choice)
    if (voted && 'error' in voted && voted.error) return { error: voted.error }
  }
  try {
    await acknowledgeQuestionsPg(userId, [questionId])
  } catch (e) {
    console.error('[confirmWorksheetQuestionReview] ack', e)
    return { error: 'Chưa lưu được xác nhận. Thử lại.' }
  }
  return { success: true }
}

/** Một câu trên trang tạo đề: bản đang dùng, bản đối chiếu, số phiếu. Cùng luật 7 phiếu với phiếu bài tập. */
export async function getWorksheetQuestionReviewItem(questionId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId || !questionId) return { error: 'Thiếu câu cần xem.' }
  const [reviewRows, sharedRows, ackedIds] = await Promise.all([
    fetchQuestionReviewRowsPg([questionId]),
    fetchWorksheetQuestionsFullByIdsFromPg([questionId]),
    acknowledgedQuestionIdsPg(userId, [questionId]),
  ])
  const meta = sharedRows[0]
  if (!meta) return { error: 'Không tìm thấy câu.' }
  const shared = meta.content_json
  const mine = reviewRows.filter((row) => row.question_id === questionId)
  const pending = pendingQuestionReview(mine, userId, questionId)
  const counts = reviewCountForQuestion(mine)
  const personal = personalBodiesForUser(reviewRows, userId)
  const usingIsEdit = Boolean(pending && (pending.authorIsMe || pending.myVote === 'agree'))
  const usingBody = personal.has(questionId) ? personal.get(questionId) : shared
  const otherBody = pending ? (usingIsEdit ? shared : pending.lastEdit.body) : null
  const { questionBlockMarkdown } = await import('./lib/questions-to-markdown')
  const base = {
    type: meta.type ?? 'essay',
    difficulty: meta.difficulty ?? undefined,
    source: meta.source ?? undefined,
    verified_at: meta.verified_at ?? null,
  }
  return {
    questionId,
    type: meta.type === 'quiz' ? 'quiz' as const : 'essay' as const,
    usingBlock: questionBlockMarkdown({ ...base, content_json: usingBody }),
    otherBlock: otherBody == null ? null : questionBlockMarkdown({ ...base, content_json: otherBody }),
    otherIsOriginal: usingIsEdit,
    agreeCount: pending ? pending.agreeCount : counts.agreeCount,
    rejectCount: pending ? pending.rejectCount : counts.rejectCount,
    editCount: counts.editCount,
    authorIsMe: pending?.authorIsMe ?? false,
    pending: Boolean(pending),
    confirmedByMe: ackedIds.includes(questionId),
  }
}

/** Sửa một câu đã có. Bản sửa dùng ngay với người sửa. Đủ 7 đúng thì thành bản gốc. Đủ 7 không đồng ý thì bỏ bản sửa. */
export async function saveWorksheetQuestionPersonalEdit(questionId: string, blockMarkdown: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id
  if (!userId) return { error: 'Vui lòng đăng nhập.' }
  const text = blockMarkdown.trim()
  if (text.length < 3) return { error: 'Nội dung câu quá ngắn.' }
  const rows = await fetchWorksheetQuestionsFullByIdsFromPg([questionId])
  const row = rows[0]
  if (!row) return { error: 'Không tìm thấy câu.' }
  const { blockToContentJson } = await import('./lib/markdown-to-questions')
  const contentJson = blockToContentJson({
    index: 0,
    type: row.type === 'quiz' ? 'quiz' : 'essay',
    content: text,
    startOffset: 0,
    endOffset: text.length,
  })
  if (!contentJson || typeof contentJson !== 'object') {
    return { error: 'Chưa đọc được câu vừa sửa. Giữ đầu câu và phần lời giải.' }
  }
  const createdIn = (row.content_json as { createdIn?: unknown } | null)?.createdIn
  const body = createdIn === 'exam' || createdIn === 'worksheet'
    ? { ...(contentJson as Record<string, unknown>), createdIn }
    : contentJson
  const personal = personalBodiesForUser(await fetchQuestionReviewRowsPg([questionId]), userId)
  const baseline = personal.has(questionId) ? personal.get(questionId) : row.content_json
  if (sameQuestionContent(baseline, body)) return { success: true, unchanged: true }
  try {
    await recordQuestionEditPg({ questionId, userId, body })
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Không lưu được bản sửa.' }
  }
  return { success: true }
}

/** Merge câu mới vào phiếu có sẵn: trắc nghiệm nối tiếp trắc nghiệm, tự luận nối tiếp tự luận. */
function mergeQuestionIds(
  existingIds: string[],
  existingTypes: Map<string, string>,
  newIds: string[],
  newTypes: Map<string, string>
): string[] {
  const existingQuizzes = existingIds.filter((id) => existingTypes.get(id) === 'quiz')
  const existingEssays = existingIds.filter((id) => existingTypes.get(id) === 'essay')
  const newQuizzes = newIds.filter((id) => newTypes.get(id) === 'quiz')
  const newEssays = newIds.filter((id) => newTypes.get(id) === 'essay')
  return [...existingQuizzes, ...newQuizzes, ...existingEssays, ...newEssays]
}

/** Tạo phiếu bài tập từ danh sách question_ids (câu đã tạo từng câu, verify).
 * Nếu có curriculumId và phiếu có sẵn: nối vào – trắc nghiệm thêm sau trắc nghiệm, tự luận thêm sau tự luận. */
export async function createWorksheetFromQuestions(formData: FormData) {
  const questionIdsRaw = formData.get('questionIds') as string
  const newQuestionIds = (typeof questionIdsRaw === 'string' ? JSON.parse(questionIdsRaw || '[]') : []) as string[]
  const topic = (formData.get('topic') as string)?.trim() || 'Phiếu bài tập'
  const subjectId = (formData.get('subjectId') as string)?.trim() || 'toan'
  const gradeLevelId = (formData.get('gradeLevelId') as string)?.trim() || 'lop-6'
  const curriculumId = (formData.get('curriculumId') as string)?.trim() || null

  if (!newQuestionIds.length) return { error: 'Chưa có câu hỏi nào.' }

  const auth = await getUserForCreditAction()
  if ('error' in auth) return { error: auth.error }
  const userId = auth.user?.id

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tạo phiếu bài tập.' }
  }

  const newRows = await fetchWorksheetQuestionsFullByIdsFromPg(newQuestionIds)
  const newOrdered = newQuestionIds.map((id) => newRows.find((r) => r.id === id)).filter(Boolean) as Array<{
    id: string
    type: string
    content_json: unknown
    difficulty?: string
  }>
  if (newOrdered.length === 0) return { error: 'Không tìm thấy câu hỏi.' }

  const newTypes: Map<string, string> = new Map(newOrdered.map((r) => [r.id, r.type]))

  let finalIds: string[]
  let contentMarkdown: string

  if (curriculumId) {
    const existingWs = await fetchLatestWorksheetIdQuestionIdsByCurriculumFromPg(curriculumId)
    const existingIds = ((existingWs?.question_ids ?? []) as string[]).filter(Boolean)
    const callerRole = userId ? await getProfileRoleWithFallback(userId) : null
    const canAppendExisting =
      Boolean(existingWs) &&
      (existingWs?.user_id === userId || callerRole === 'admin')
    if (existingIds.length > 0 && existingWs && canAppendExisting) {
      const existingRows = await fetchWorksheetQuestionIdTypeRowsFromPg(existingIds)
      const existingTypes = new Map(existingRows.map((r) => [r.id, r.type]))

      finalIds = mergeQuestionIds(existingIds, existingTypes, newQuestionIds, newTypes)
      const allRows = await fetchWorksheetQuestionsFullByIdsFromPg(finalIds)
      const ordered = finalIds.map((id) => allRows.find((r) => r.id === id)).filter(Boolean) as Array<{
        id: string
        type: string
        content_json: unknown
        difficulty?: string
      }>
      contentMarkdown = questionsToMarkdown(ordered)

      const updateErr = await updateWorksheetSheetMarkdownQuestionIdsFromPg(existingWs.id, contentMarkdown, finalIds)
      if (updateErr.error) return { error: updateErr.error }
      return { success: true, worksheetId: existingWs.id, worksheetMarkdown: contentMarkdown }
    }
  }

  finalIds = newQuestionIds
  contentMarkdown = questionsToMarkdown(newOrdered)

  const row = await insertWorksheetSheetFromCreateFromPg({
    userId: userId ?? null,
    curriculumId: curriculumId || null,
    topic,
    subjectId,
    gradeLevelId,
    contentMarkdown,
    questionIds: finalIds,
  })
  if (row.error) return { error: row.error }
  return { success: true, worksheetId: row.id ?? null, worksheetMarkdown: contentMarkdown }
}

/** Lấy danh sách phiếu bài tập thuộc một giáo trình (kể cả khi match từ giáo viên khác) */
export async function getWorksheetsByCurriculumId(curriculumId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải phiếu bài tập.' }
  }
  const rows = await fetchWorksheetSheetsByCurriculumFromPg(curriculumId)
  const { worksheetDisplayMarkdownFromDb } = await import('./lib/merge-worksheet-content')
  const items = await Promise.all(
    rows.map(async (row) => {
      const qids = (row.question_ids ?? []) as string[]
      const md =
        qids.length > 0
          ? await worksheetDisplayMarkdownFromDb(row.content_markdown ?? '', qids, authResult.user?.id ?? null)
          : (row.content_markdown ?? '')
      const { question_ids: _questionIdsOmit, ...rest } = row as typeof row & { question_ids?: string[] | null }
      void _questionIdsOmit
      return { ...rest, content_markdown: md }
    })
  )
  return { success: true, items }
}

type SlideBlock = { header: string; content: string }
type SlideItem = { title: string; blocks: SlideBlock[]; imageUrl?: string }

const QUIZ_MARKER_RE = /\[quiz:\s*(.+[\x1f|][0-3])\]/gi

/** Trích xuất tất cả marker [quiz:...] từ một slide */
function extractQuizMarkersFromSlide(slide: SlideItem): string[] {
  const markers: string[] = []
  for (const block of slide.blocks ?? []) {
    QUIZ_MARKER_RE.lastIndex = 0
    let m
    while ((m = QUIZ_MARKER_RE.exec(block.content ?? '')) !== null) {
      markers.push(`[quiz:${m[1]}]`)
    }
  }
  return markers
}

/** Áp dụng quiz markers vào slide – thay thế quiz cũ bằng quiz mới, giữ nguyên nội dung khác */
function applyQuizMarkersToSlide(slide: SlideItem, markers: string[]): SlideItem {
  if (markers.length === 0) return slide
  const quizText = markers.join('\n\n')
  const newBlocks = (slide.blocks ?? []).map((b) => ({
    ...b,
    content: (b.content ?? '').replace(/\[quiz:\s*(.+[\x1f|][0-3])\]/gi, '').replace(/\n\s*\n\s*\n/g, '\n\n').trim(),
  })).filter((b) => b.content || b.header)
  if (newBlocks.length > 0) {
    const last = newBlocks[newBlocks.length - 1]
    newBlocks[newBlocks.length - 1] = {
      ...last,
      content: last.content ? last.content + '\n\n' + quizText : quizText,
    }
  } else {
    newBlocks.push({ header: 'Trắc nghiệm', content: quizText })
  }
  return { ...slide, blocks: newBlocks }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RegionCompareLite = {
  correctVersion: 'original' | 'edited' | 'both'
  originalCorrect: boolean
  editedCorrect: boolean
  originalReason: string | null
  editedReason: string | null
  explanation: string
}

const SLIDE_REGION_PROMPT = `So sánh 2 phiên bản nội dung slide dạy học. Chỉ trả về JSON, không giải thích thêm.

ĐOẠN GỐC:
---
{originalRegion}
---

ĐOẠN MỚI SỬA:
---
{editedRegion}
---

JSON:
{"correctVersion":"original"|"edited"|"both","originalCorrect":bool,"editedCorrect":bool,"originalReason":"lý do nếu sai"|null,"editedReason":"lý do nếu sai"|null,"explanation":"tóm tắt 1 câu"}`

function parseRegionCompareLite(text: string): RegionCompareLite | null {
  try {
    const parsed = JSON.parse(text.replace(/```json?\s*/g, '').trim())
    const correctVersion =
      parsed.correctVersion === 'original' || parsed.correctVersion === 'edited' || parsed.correctVersion === 'both'
        ? parsed.correctVersion
        : 'edited'
    return {
      correctVersion,
      originalCorrect: !!parsed.originalCorrect,
      editedCorrect: !!parsed.editedCorrect,
      originalReason: typeof parsed.originalReason === 'string' ? parsed.originalReason : null,
      editedReason: typeof parsed.editedReason === 'string' ? parsed.editedReason : null,
      explanation: typeof parsed.explanation === 'string' ? parsed.explanation.trim() : '',
    }
  } catch {
    return null
  }
}

async function checkSlideRegionWithGemini(
  genAI: GoogleGenerativeAI,
  prompt: string,
  userId?: string | null
): Promise<RegionCompareLite | null> {
  try {
    const model = genAI.getGenerativeModel(GEMINI_25_PRO as { model: 'gemini-2.5-pro' })
    const result = await model.generateContent(prompt)
    trackCurriculumGeminiResult(result, GEMINI_25_PRO.model, CurriculumApiFeature.slideProposalVerify, userId ?? null)
    const text = result.response.text()?.trim() || ''
    return parseRegionCompareLite(text)
  } catch {
    return null
  }
}

async function checkSlideRegionWithDeepSeek(prompt: string, userId?: string | null): Promise<RegionCompareLite | null> {
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY?.trim()
    if (!apiKey) return null
    const model = resolveDeepSeekVerifyModel()
    const res = await fetch(DEEPSEEK_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(
        buildDeepSeekCompletionBody('verify', {
          temperature: 0,
          messages: [
            { role: 'system', content: 'Trả về đúng JSON theo yêu cầu, không markdown.' },
            { role: 'user', content: prompt },
          ],
        })
      ),
    })
    if (!res.ok) return null
    const data = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
    }
    const text = String(data?.choices?.[0]?.message?.content ?? '').trim()
    const u = data.usage
    const sysLen = 48
    const promptEst = Math.ceil((sysLen + prompt.length) / 4)
    const outEst = Math.ceil(text.length / 4) || 1
    const promptTok = u?.prompt_tokens ?? promptEst
    const outTok = u?.completion_tokens ?? outEst
    const totalTok = u?.total_tokens ?? promptTok + outTok
    if (totalTok > 0) {
      void trackApiUsage({
        userId: userId ?? null,
        model,
        feature: 'curriculum-slide-deepseek-verify',
        promptTokenCount: promptTok,
        candidatesTokenCount: outTok,
        totalTokenCount: Math.max(1, totalTok),
      })
    }
    return parseRegionCompareLite(text)
  } catch {
    return null
  }
}

async function verifySlideProposalByAI(params: {
  originalRegion: string
  editedRegion: string
  slideTitle?: string
  blockHeader?: string
  userId?: string | null
}): Promise<{ ok: boolean; reason: string }> {
  const apiKey = process.env.GOOGLE_API_KEY?.trim()
  if (!apiKey) return { ok: false, reason: 'Thiếu GOOGLE_API_KEY.' }

  const original = params.originalRegion.slice(0, 1400)
  const edited = params.editedRegion.slice(0, 1400)
  const contextLine = `Ngữ cảnh slide: title="${params.slideTitle ?? ''}", block="${params.blockHeader ?? ''}".`
  const prompt = `${contextLine}\n${SLIDE_REGION_PROMPT.replace('{originalRegion}', original).replace('{editedRegion}', edited)}`

  const genAI = new GoogleGenerativeAI(apiKey)
  const [r1, r2] = await Promise.all([
    checkSlideRegionWithGemini(genAI, prompt, params.userId ?? null),
    checkSlideRegionWithDeepSeek(prompt, params.userId ?? null),
  ])

  const regionResult = r1 ?? r2
  if (!regionResult) return { ok: false, reason: 'AI không trả về kết quả kiểm tra.' }
  const bothAgree = !r1 || !r2 || r1.correctVersion === r2.correctVersion
  const canSave = bothAgree && regionResult.originalCorrect && regionResult.editedCorrect && regionResult.correctVersion === 'edited'
  if (canSave) return { ok: true, reason: regionResult.explanation || '2 AI đồng ý bản sửa phù hợp.' }
  return {
    ok: false,
    reason:
      regionResult.explanation ||
      regionResult.editedReason ||
      (bothAgree ? 'AI chưa đồng ý bản sửa/bổ sung.' : '2 AI chưa đồng thuận về bản sửa/bổ sung.'),
  }
}

/** Đồng bộ quiz từ sourceSlides sang các bản còn lại (shared, original, personal) */
async function syncQuizAcrossVersions(
  curriculumId: string,
  sourceSlides: SlideItem[],
  opts: {
    userId: string | null
    topic?: string
    subjectId?: string
    gradeLevelId?: string
  }
) {
  const { userId } = opts

  const applyQuizToSlides = (targetSlides: SlideItem[] | null): SlideItem[] | null => {
    if (!targetSlides || targetSlides.length === 0) return targetSlides
    return targetSlides.map((s, i) => {
      const sourceSlide = sourceSlides[i]
      if (!sourceSlide) return s
      const markers = extractQuizMarkersFromSlide(sourceSlide)
      if (markers.length === 0) return s
      return applyQuizMarkersToSlide(s, markers)
    })
  }

  if (isPgConfigured()) {
    const [sharedRow, origRow, personalRow] = await Promise.all([
      fetchWorksheetSlidesRowMetaAndJsonPg(curriculumId),
      fetchWorksheetSlidesOriginalContentJsonPg(curriculumId),
      userId ? fetchUserCustomizedSlidesJsonForCurriculumPg(userId, curriculumId) : Promise.resolve(null),
    ])

    const parsedShared = parseStoredCurriculumSlidesJson(sharedRow?.content_json)
    const parsedOriginal = parseStoredCurriculumSlidesJson(origRow?.content_json)
    const parsedPersonal = parseStoredCurriculumSlidesJson(personalRow?.slides_json)

    const promises: Promise<unknown>[] = []

    const newShared = applyQuizToSlides(parsedShared.slides.length ? (parsedShared.slides as SlideItem[]) : null)
    if (newShared && newShared.length > 0) {
      const contentJson = serializeStoredCurriculumSlidesJson(newShared, parsedShared.curriculumInfographic)
      promises.push(
        updateWorksheetSlidesContentByCurriculumPg({
          curriculumId,
          contentJson,
          topic: opts.topic ?? sharedRow?.topic ?? null,
          subjectId: opts.subjectId ?? sharedRow?.subject_id ?? 'toan',
          gradeLevelId: opts.gradeLevelId ?? sharedRow?.grade_level_id ?? 'lop-6',
        }).then((r) => {
          if (r.error) console.warn('[syncQuizAcrossVersions] worksheet_slides', r.error)
        })
      )
    }

    const newOriginal = applyQuizToSlides(parsedOriginal.slides.length ? (parsedOriginal.slides as SlideItem[]) : null)
    if (newOriginal && newOriginal.length > 0) {
      const contentJson = serializeStoredCurriculumSlidesJson(newOriginal, parsedOriginal.curriculumInfographic)
      promises.push(
        updateWorksheetSlidesOriginalContentJsonPg(curriculumId, contentJson).then((r) => {
          if (r.error) console.warn('[syncQuizAcrossVersions] worksheet_slides_original', r.error)
        })
      )
    }

    const newPersonal = applyQuizToSlides(parsedPersonal.slides.length ? (parsedPersonal.slides as SlideItem[]) : null)
    if (newPersonal && newPersonal.length > 0 && userId) {
      const slidesJson = serializeStoredCurriculumSlidesJson(newPersonal, parsedPersonal.curriculumInfographic)
      promises.push(
        updateUserCustomizedSlidesJsonPg(userId, curriculumId, slidesJson).then((r) => {
          if (r.error) console.warn('[syncQuizAcrossVersions] user_customized_slides', r.error)
        })
      )
    }

    await Promise.all(promises)
    return
  }

  // Đồng bộ marker quiz sang original/personal đã chuyển hết sang Postgres.
}

/** Lưu slide bài giảng AI vào DB (gắn với giáo trình) – bản chung, mọi giáo viên dùng */
export async function saveSlidesToCurriculum(opts: {
  curriculumId: string
  topic: string
  subjectId: string
  gradeLevelId: string
  slides: WorksheetSlideRow[]
  curriculumInfographic?: SlideInfographic
  lessonNo?: number
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể lưu slide bài giảng.' }
  }
  const ownerId = await fetchWorksheetCurriculumUserIdPg(opts.curriculumId)
  const role = await getProfileRoleWithFallback(user.id)
  if (ownerId && ownerId !== user.id && role !== 'admin') {
    return { error: 'Chỉ chủ giáo trình hoặc quản trị viên mới có quyền ghi đè slide dùng chung.' }
  }

  const infographicToStore = await mergeInfographicForSharedSave(opts.curriculumId, opts.curriculumInfographic)
  const safeLessonNoForInk = Number.isFinite(Number(opts.lessonNo)) ? Math.max(1, Math.floor(Number(opts.lessonNo))) : null
  const existingInkSlides = safeLessonNoForInk
    ? parseStoredCurriculumSlidesJson((
        await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(opts.curriculumId, safeLessonNoForInk, 'shared', user.id)
      )?.slides_json).slides as WorksheetSlideRow[]
    : []
  const slidesToStore = keepSlideInk(mergeStoredSlideImages(opts.slides, existingInkSlides), existingInkSlides)
  const contentJson = serializeStoredCurriculumSlidesJson(slidesToStore, infographicToStore)

  const up = await upsertWorksheetSlidesRowPg({
    curriculumId: opts.curriculumId,
    userId: user?.id ?? null,
    topic: opts.topic || null,
    subjectId: opts.subjectId || 'toan',
    gradeLevelId: opts.gradeLevelId || 'lop-6',
    contentJson,
  })
  if (up.error) return { error: up.error }
  const hi = await insertWorksheetSlideEditHistoryPg({
    curriculumId: opts.curriculumId,
    userId: user?.id ?? null,
    slidesJson: contentJson,
  })
  if (hi.error) return { error: hi.error }

  const safeLessonNo = Number.isFinite(Number(opts.lessonNo)) ? Math.max(1, Math.floor(Number(opts.lessonNo))) : null
  if (safeLessonNo) {
    const existingSlidesJson = (
      await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
        opts.curriculumId,
        safeLessonNo,
        'shared',
        user.id
      )
    )?.slides_json
    const existingLessonParsed = parseStoredCurriculumSlidesJson(existingSlidesJson)
    const lessonSlides = keepSlideInk(
      mergeStoredSlideImages(slidesToStore, existingLessonParsed.slides as WorksheetSlideRow[]),
      existingLessonParsed.slides as WorksheetSlideRow[]
    )
    // Chỉ giữ infographic theo tiết trong cache tiết — không copy ảnh cả bài vào envelope tiết.
    const lessonSlidesJson = serializeStoredCurriculumSlidesJson(lessonSlides, existingLessonParsed.curriculumInfographic)
    const cacheSave = await saveLessonSlidesCacheRow({
      curriculumId: opts.curriculumId,
      mode: 'shared',
      lessonNo: safeLessonNo,
      slidesJson: lessonSlidesJson,
      userId: user.id,
    })
    if (cacheSave.error) return { error: cacheSave.error }
    await syncLessonQuizAcrossModes({
      curriculumId: opts.curriculumId,
      lessonNo: safeLessonNo,
      sourceMode: 'shared',
      sourceSlides: opts.slides as SlideItem[],
      userId: user.id,
    })
    const published = await publishSharedSlideImages({
      curriculumId: opts.curriculumId,
      lessonNo: safeLessonNo,
      slides: lessonSlides,
      userId: user.id,
    })
    if (published.error) return { error: published.error }
  }

  try {
    await syncQuizAcrossVersions(opts.curriculumId, opts.slides, {
      userId: user?.id ?? null,
      topic: opts.topic,
      subjectId: opts.subjectId,
      gradeLevelId: opts.gradeLevelId,
    })
  } catch (e) {
    console.warn('[saveSlidesToCurriculum] Quiz sync failed:', e)
  }

  return { success: true }
}

/** Lấy bản gốc slide (AI tạo lần đầu, không bị ghi đè) */
export async function getOriginalSlides(curriculumId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải slide gốc.' }
  }

  const row = await fetchWorksheetSlidesOriginalContentJsonPg(curriculumId)
  if (!row?.content_json) return { success: true, slides: null, curriculumInfographic: undefined }
  const parsed = parseStoredCurriculumSlidesJson(row.content_json)
  const slides = parsed.slides as WorksheetSlideRow[]
  return {
    success: true,
    slides: slides.length > 0 ? slides : null,
    curriculumInfographic: parsed.curriculumInfographic,
  }
}

const SHARED_HISTORY_DAYS = 7

/** Lịch sử chỉnh sửa bản chung – chỉ lấy trong 7 ngày, xóa bản cũ hơn */
export async function getSlideEditHistory(curriculumId: string, limit = 20) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải lịch sử chỉnh sửa slide.' }
  }

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - SHARED_HISTORY_DAYS)

  const items = await fetchWorksheetSlideEditHistoryRecentPg(curriculumId, cutoff.toISOString(), limit)
  void cleanSharedHistoryOlderThan(cutoff)
  return { success: true, items }
}

async function cleanSharedHistoryOlderThan(cutoff: Date) {
  if (!isPgConfigured()) return
  await deleteWorksheetSlideEditHistoryOlderThanPg(cutoff.toISOString())
}

/** Khôi phục bản chung từ lịch sử — đã tắt (chỉ giữ khôi phục bản riêng). */
export async function restoreSharedFromHistory(curriculumId: string, historyId: string) {
  void curriculumId
  void historyId
  return {
    error:
      'Đã tắt khôi phục bản chung. Dùng bản riêng (Lưu bản riêng) và mục Lịch sử để khôi phục phiên bản cá nhân.',
  }
}

type CurriculumSlideModeForLesson = 'shared' | 'original' | 'personal'

async function saveLessonSlidesCacheRow(opts: {
  curriculumId: string
  mode: CurriculumSlideModeForLesson
  lessonNo: number
  slidesJson: unknown
  userId: string
}): Promise<{ success?: true; error?: string }> {
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể lưu cache slide theo tiết.' }
  }
  return saveWorksheetCurriculumLessonSlidesCacheRowPg({
    curriculumId: opts.curriculumId,
    mode: opts.mode,
    lessonNo: opts.lessonNo,
    slidesJson: opts.slidesJson,
    userId: opts.userId,
  })
}

/** Ảnh infographic theo tiết: một URL cho tiết đó, dùng chung giữa shared / personal / original (đọc theo thứ tự ưu tiên). */
async function resolveMergedLessonInfographic(
  userId: string,
  curriculumId: string,
  lessonNo: number
): Promise<SlideInfographic | undefined> {
  if (!isPgConfigured()) return undefined
  const list = await fetchWorksheetCurriculumLessonSlidesRowsForLessonPg(curriculumId, lessonNo)
  const infFromRow = (mode: CurriculumSlideModeForLesson, personalUser: boolean): SlideInfographic | undefined => {
    const r = list.find((x) => x.mode === mode && (personalUser ? x.user_id === userId : x.user_id == null))
    if (!r) return undefined
    return parseStoredCurriculumSlidesJson(r.slides_json).curriculumInfographic
  }
  return infFromRow('shared', false) ?? infFromRow('personal', true) ?? infFromRow('original', false)
}

/** Sau khi lưu ảnh tiết vào một mode, ghi cùng ảnh vào các hàng cache tiết khác (giữ nguyên mảng slide từng hàng). */
async function syncLessonInfographicAcrossLessonModes(
  userId: string,
  curriculumId: string,
  lessonNo: number,
  infographic: SlideInfographic,
  savedMode: CurriculumSlideModeForLesson
): Promise<void> {
  if (!isPgConfigured()) return
  const targets: CurriculumSlideModeForLesson[] = ['shared', 'personal', 'original']
  for (const mode of targets) {
    if (mode === savedMode) continue
    const r = await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(curriculumId, lessonNo, mode, userId)
    const slidesJsonVal = r?.slides_json
    const parsed = parseStoredCurriculumSlidesJson(slidesJsonVal)
    const slides = parsed.slides as WorksheetSlideRow[]
    if (!Array.isArray(slides) || slides.length === 0) continue
    const slidesJson = serializeStoredCurriculumSlidesJson(slides, infographic)
    const save = await saveLessonSlidesCacheRow({
      curriculumId,
      mode,
      lessonNo,
      slidesJson,
      userId,
    })
    if (save.error) {
      console.warn('[lesson-infographic-sync] failed', { curriculumId, lessonNo, mode, error: save.error })
    }
  }
}

async function syncLessonQuizAcrossModes(opts: {
  curriculumId: string
  lessonNo: number
  sourceMode: CurriculumSlideModeForLesson
  sourceSlides: SlideItem[]
  userId: string
}): Promise<void> {
  if (!isPgConfigured()) return
  const applyQuizToSlides = (targetSlides: SlideItem[] | null): SlideItem[] | null => {
    if (!targetSlides || targetSlides.length === 0) return targetSlides
    return targetSlides.map((s, i) => {
      const sourceSlide = opts.sourceSlides[i]
      if (!sourceSlide) return s
      const markers = extractQuizMarkersFromSlide(sourceSlide)
      if (markers.length === 0) return s
      return applyQuizMarkersToSlide(s, markers)
    })
  }

  const targets: CurriculumSlideModeForLesson[] = ['shared', 'original', 'personal']
  for (const mode of targets) {
    if (mode === opts.sourceMode) continue
    const r = await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
      opts.curriculumId,
      opts.lessonNo,
      mode,
      opts.userId
    )
    const slidesJsonVal = r?.slides_json
    const parsed = parseStoredCurriculumSlidesJson(slidesJsonVal)
    const targetSlides = parsed.slides as SlideItem[]
    if (!Array.isArray(targetSlides) || targetSlides.length === 0) continue
    const updated = applyQuizToSlides(targetSlides)
    if (!updated || updated.length === 0) continue
    const updatedJson = serializeStoredCurriculumSlidesJson(updated, parsed.curriculumInfographic)
    const save = await saveLessonSlidesCacheRow({
      curriculumId: opts.curriculumId,
      mode,
      lessonNo: opts.lessonNo,
      slidesJson: updatedJson,
      userId: opts.userId,
    })
    if (save.error) {
      console.warn('[lesson-quiz-sync] failed', {
        curriculumId: opts.curriculumId,
        lessonNo: opts.lessonNo,
        mode,
        error: save.error,
      })
    }
  }
}

async function loadSlidesPayloadByMode(
  userId: string,
  curriculumId: string,
  mode: CurriculumSlideModeForLesson
): Promise<{ slides: WorksheetSlideRow[]; curriculumInfographic?: SlideInfographic; lessonChunks: CurriculumLessonChunk[] }> {
  if (!isPgConfigured()) {
    return { slides: [], lessonChunks: [] }
  }
  if (mode === 'shared') {
    const row = await fetchWorksheetSlidesContentJsonForCurriculumPg(curriculumId)
    const parsed = parseStoredCurriculumSlidesJson(row?.content_json)
    const slides = parsed.slides as WorksheetSlideRow[]
    const lessonChunks = parsed.lessonChunks ?? buildLessonChunksFromSlides(slides)
    return { slides, curriculumInfographic: parsed.curriculumInfographic, lessonChunks }
  }
  if (mode === 'original') {
    const [orig, ws] = await Promise.all([
      fetchWorksheetSlidesOriginalContentJsonPg(curriculumId),
      fetchWorksheetSlidesContentJsonForCurriculumPg(curriculumId),
    ])
    const parsed = parseStoredCurriculumSlidesJson(orig?.content_json)
    const parsedWs = parseStoredCurriculumSlidesJson(ws?.content_json)
    const slides = parsed.slides as WorksheetSlideRow[]
    const lessonChunks = parsed.lessonChunks ?? buildLessonChunksFromSlides(slides)
    const curriculumInfographic = parsedWs.curriculumInfographic ?? parsed.curriculumInfographic
    return { slides, curriculumInfographic, lessonChunks }
  }
  const [us, ws] = await Promise.all([
    fetchUserCustomizedSlidesJsonForCurriculumPg(userId, curriculumId),
    fetchWorksheetSlidesContentJsonForCurriculumPg(curriculumId),
  ])
  const parsed = parseStoredCurriculumSlidesJson(us?.slides_json)
  const parsedWs = parseStoredCurriculumSlidesJson(ws?.content_json)
  const slides = parsed.slides as WorksheetSlideRow[]
  const lessonChunks = parsed.lessonChunks ?? buildLessonChunksFromSlides(slides)
  const curriculumInfographic = parsedWs.curriculumInfographic ?? parsed.curriculumInfographic
  return { slides, curriculumInfographic, lessonChunks }
}

async function loadCurriculumLessonRows(curriculumId: string): Promise<CurriculumLessonRow[]> {
  if (!isPgConfigured()) return []
  const rows = await fetchWorksheetCurriculumLessonsForMetaPg(curriculumId)
  return normalizeLessonRows(rows as CurriculumLessonRow[])
}

async function loadExpectedLessonCount(curriculumId: string): Promise<number> {
  if (!isPgConfigured()) return 1
  const n = await fetchWorksheetCurriculumNumLessonsPg(curriculumId)
  return Math.max(1, Number(n ?? 1) || 1)
}

async function rebuildLessonRowsForCurriculum(curriculumId: string, userId?: string | null): Promise<number> {
  bindCurriculumApiCost(curriculumId)
  let markdown = ''
  let expectedLessonCount = 1
  if (isPgConfigured()) {
    const data = await fetchWorksheetCurriculumMarkdownAndNumLessonsPg(curriculumId)
    markdown = stripCurriculumOriginalBodyMarker(String(data?.content_markdown ?? ''))
    expectedLessonCount = Math.max(1, Number(data?.num_lessons ?? 1) || 1)
  }
  if (!markdown) return 0
  const lessonOutline = await buildLessonOutlineByAI({
    markdown,
    expectedLessonCount,
    userId: userId ?? null,
  })
  if (lessonOutline.length <= 0) return 0
  await upsertCurriculumLessonRows(curriculumId, lessonOutline)
  return lessonOutline.length
}

/** Lấy danh sách tiết đã được chia sẵn trong DB (theo mode). */
export async function getCurriculumLessonMeta(curriculumId: string, mode: CurriculumSlideModeForLesson) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải meta tiết.' }
  }
  const { user } = authResult
  const lessonRows = await loadCurriculumLessonRows(curriculumId)
  const loaded = await loadSlidesPayloadByMode(user.id, curriculumId, mode)
  const lessonsFromRows: CurriculumLessonChunk[] = lessonRows.map((row, idx) => ({
    lessonNo: row.lesson_no,
    startIndex: idx,
    endIndex: idx,
    slideCount: 1,
  }))
  const lessons = lessonsFromRows.length > 0 ? lessonsFromRows : loaded.lessonChunks
  return {
    success: true,
    lessons,
    lessonCount: lessons.length,
    totalSlides: loaded.slides.length,
    curriculumInfographic: loaded.curriculumInfographic,
  }
}

/** Chỉ lấy slide của một tiết để mở nhẹ dữ liệu. */
export async function getCurriculumSlidesByLesson(curriculumId: string, mode: CurriculumSlideModeForLesson, lessonNo: number) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  await bindCurriculumToTeacher(authResult.user.id, curriculumId)
  return loadOrGenerateLessonSlides(authResult.user.id, curriculumId, mode, lessonNo)
}

/** Tạo hoặc đọc slide chữ dùng chung của một tiết. Chỉ worker nội bộ trong tiến trình được gọi (không thể gọi qua HTTP Server Action). */
export async function ensureSharedLessonSlidesForUser(
  userId: string,
  curriculumId: string,
  lessonNo: number,
  internalToken?: symbol
) {
  if (internalToken !== INTERNAL_LESSON_SLIDES_TOKEN) {
    return { error: 'Forbidden' }
  }
  return loadOrGenerateLessonSlides(userId, curriculumId, 'shared', lessonNo)
}

async function loadOrGenerateLessonSlides(
  userId: string,
  curriculumId: string,
  mode: CurriculumSlideModeForLesson,
  lessonNo: number
) {
  bindCurriculumApiCost(curriculumId)
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải slide theo tiết.' }
  }
  const safeLessonNo = Math.max(1, Math.floor(Number(lessonNo) || 1))
  console.log('[lesson-slides] request', { curriculumId, mode, lessonNo: safeLessonNo, userId: userId })

  let lessonRows = await loadCurriculumLessonRows(curriculumId)
  const expectedLessons = await loadExpectedLessonCount(curriculumId)
  if (expectedLessons > 1 && lessonRows.length <= 1) {
    await rebuildLessonRowsForCurriculum(curriculumId, userId)
    lessonRows = await loadCurriculumLessonRows(curriculumId)
  }
  const lesson = lessonRows.find((row) => row.lesson_no === safeLessonNo) ?? null
  if (!lesson?.lesson_markdown) {
    return {
      error:
        'Không tìm thấy nội dung giáo trình của tiết đã chọn. Vui lòng lưu lại giáo trình để hệ thống tạo JSON theo từng tiết.',
    }
  }

  const cache = await loadLessonSlidesCacheByMode(userId, curriculumId, mode, safeLessonNo)
  if (mode === 'shared' && cache.slides.length > 0) {
    const sharedSlides = cache.slides.slice()
    const personal = await loadLessonSlidesCacheByMode(userId, curriculumId, 'personal', safeLessonNo)
    if (personal.slides.length > 0) {
      const merged = withSharedSlideImages(
        sharedSlides.map((slide, index) => personal.slides[index] ?? slide),
        sharedSlides
      )
      cache.slides.splice(0, cache.slides.length, ...merged)
    }
  }
  if (cache.slides.length > 0) {
    console.log('[lesson-slides] cache-hit', { curriculumId, mode, lessonNo: safeLessonNo, slideCount: cache.slides.length })
    return {
      success: true,
      slides: cache.slides,
      lessonNo: safeLessonNo,
      lessonMarkdown: buildLessonMarkdownForDisplay(lesson),
      lessonTitle: lesson.lesson_title ?? '',
      curriculumInfographic: cache.curriculumInfographic,
      lessonInfographic: cache.lessonInfographic,
      generated: false,
      source: 'cache',
    }
  }

  const { acquirePgAdvisoryLock } = await import('@/lib/db/pg-advisory-lock')
  const lockKey = `lesson-slides:${curriculumId}:${mode}:${safeLessonNo}`
  // Khóa giữ suốt lúc AI tạo slide nhưng không chiếm pool chính của web.
  const slideLock = await acquirePgAdvisoryLock(lockKey)
  try {
    const lockedCache = await loadLessonSlidesCacheByMode(userId, curriculumId, mode, safeLessonNo)
    if (lockedCache.slides.length > 0) {
      return {
        success: true,
        slides: lockedCache.slides,
        lessonNo: safeLessonNo,
        lessonMarkdown: buildLessonMarkdownForDisplay(lesson),
        lessonTitle: lesson.lesson_title ?? '',
        curriculumInfographic: lockedCache.curriculumInfographic,
        lessonInfographic: lockedCache.lessonInfographic,
        generated: false,
        source: 'cache',
      }
    }

  if (lesson.lesson_markdown) {
    const slidesArtifactKey = buildLessonSlidesArtifactKey(curriculumId, mode, safeLessonNo)
    const billSlideNow = await curriculumBillsEachNewAiPg(curriculumId)
    const requiredPrecheck = billSlideNow
      ? LESSON_SLIDE_GENERATE_CREDIT_COST
      : await estimateCurriculumAiPrecheckAmount({
          userId: userId,
          kind: 'lesson_slides',
          artifactKey: slidesArtifactKey,
          listPrice: LESSON_SLIDE_GENERATE_CREDIT_COST,
          isRegenerate: false,
        })
    if (requiredPrecheck > 0) {
      const balance = await readUserCreditBalance(userId)
      if (balance < requiredPrecheck) {
        return {
          error: 'insufficient_credits',
          code: 'INSUFFICIENT_CREDITS',
          balance,
          required: requiredPrecheck,
          dailyQuota: await readCurriculumDailyBodyQuota(userId),
        }
      }
    }
    console.log('[lesson-slides] generate-start', {
      curriculumId,
      mode,
      lessonNo: safeLessonNo,
      markdownLength: lesson.lesson_markdown.length,
    })
    const curriculumMeta = await fetchWorksheetCurriculumRowByIdPg(curriculumId).catch(() => null)
    const subjectIdForSlides = typeof curriculumMeta?.subject_id === 'string' ? curriculumMeta.subject_id : null
    const gradeLevelIdForSlides = typeof curriculumMeta?.grade_level_id === 'string' ? curriculumMeta.grade_level_id : null
    const generated = await generateSlidesForLessonByAI({
      lessonTitle: lesson.lesson_title || `Tiết ${safeLessonNo}`,
      lessonMarkdown: curriculumMarkdownForStudents(lesson.lesson_markdown),
      subjectId: subjectIdForSlides,
      gradeLevelId: gradeLevelIdForSlides,
      userId: userId,
    })
    if (generated.slides.length > 0) {
      const slidesJson = serializeStoredCurriculumSlidesJson(generated.slides)
      const cacheSave = await saveLessonSlidesCacheRow({
        curriculumId,
        mode,
        lessonNo: safeLessonNo,
        slidesJson,
        userId: userId,
      })
      if (cacheSave.error) return { error: cacheSave.error }
      const eventKey = [
        'curriculum-lesson-slide-generate',
        userId,
        curriculumId,
        mode,
        String(safeLessonNo),
        Date.now().toString(36),
        Math.random().toString(36).slice(2, 8),
      ].join(':')
      const slideChargeInput = {
        userId: userId,
        amount: LESSON_SLIDE_GENERATE_CREDIT_COST,
        chargeType: CURRICULUM_AI_CHARGE_TYPES.lessonSlideGenerate,
        eventKey,
        metadata: {
          curriculumId,
          mode,
          lessonNo: safeLessonNo,
          slideCount: generated.slides.length,
          source: generated.source,
        },
      }
      const charge = billSlideNow
        ? await chargeCurriculumFullPrice(slideChargeInput)
        : await applyCurriculumAiCharge({
            userId: userId,
            kind: 'lesson_slides',
            artifactKey: slidesArtifactKey,
            listPrice: LESSON_SLIDE_GENERATE_CREDIT_COST,
            chargeType: CURRICULUM_AI_CHARGE_TYPES.lessonSlideGenerate,
            isRegenerate: false,
            eventKey,
            metadata: slideChargeInput.metadata,
          })
      if (!charge.ok) {
        if (charge.code === 'INSUFFICIENT_CREDITS') {
          return {
            error: 'insufficient_credits',
            code: 'INSUFFICIENT_CREDITS',
            balance: charge.balance,
            required: charge.required,
            dailyQuota: charge.dailyQuota,
          }
        }
        return { error: charge.error || 'Không thể trừ credit để tạo slide cho tiết.' }
      }
      console.log('[lesson-slides] generate-done', {
        curriculumId,
        mode,
        lessonNo: safeLessonNo,
        slideCount: generated.slides.length,
        source: generated.source,
      })
      const loaded = await loadSlidesPayloadByMode(userId, curriculumId, mode)
      return {
        success: true,
        slides: generated.slides,
        lessonNo: safeLessonNo,
        lessonMarkdown: buildLessonMarkdownForDisplay(lesson),
        lessonTitle: lesson.lesson_title ?? '',
        curriculumInfographic: loaded.curriculumInfographic,
        generated: true,
        source: generated.source,
        creditsCharged: charge.creditsCharged,
        chargeReason: charge.chargeReason,
        dailyQuota: charge.dailyQuota,
      }
    }
  }

  return {
    error:
      'Không thể tạo slide cho tiết đã chọn. Vui lòng thử lại để AI tạo slide theo tiết.',
  }
  } finally {
    await slideLock.release()
  }
}

async function loadLessonSlidesCacheByMode(
  userId: string,
  curriculumId: string,
  mode: CurriculumSlideModeForLesson,
  lessonNo: number
): Promise<{ slides: WorksheetSlideRow[]; curriculumInfographic?: SlideInfographic; lessonInfographic?: SlideInfographic }> {
  const rowPromise = fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
    curriculumId,
    lessonNo,
    mode,
    userId
  ).then((r) => ({ data: r ? { slides_json: r.slides_json } : null }))

  const [row, loaded, lessonInfographic] = await Promise.all([
    rowPromise,
    loadSlidesPayloadByMode(userId, curriculumId, mode),
    resolveMergedLessonInfographic(userId, curriculumId, lessonNo),
  ])
  const parsed = parseStoredCurriculumSlidesJson(row.data?.slides_json)
  let slides = parsed.slides as WorksheetSlideRow[]
  if (mode !== 'shared' && slides.length > 0) {
    const sharedRow = await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
      curriculumId,
      lessonNo,
      'shared',
      userId
    )
    const sharedSlides = parseStoredCurriculumSlidesJson(sharedRow?.slides_json).slides as WorksheetSlideRow[]
    slides = withSharedSlideImages(slides, sharedSlides)
  }
  return {
    slides,
    curriculumInfographic: loaded.curriculumInfographic,
    lessonInfographic,
  }
}

/** Đọc ảnh trợ giảng đã lưu. Không tạo slide mới. */
export async function readLessonAssistantImagesAction(
  curriculumId: string,
  mode: CurriculumSlideModeForLesson,
  lessonNo: number
) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) return { error: 'Thiếu DATABASE_URL — không thể đọc ảnh slide.' }
  const safeLessonNo = Math.max(1, Math.floor(Number(lessonNo) || 1))
  const { user } = authResult
  const own = await loadLessonSlidesCacheByMode(user.id, curriculumId, mode, safeLessonNo)
  const shared = mode === 'shared'
    ? own
    : await loadLessonSlidesCacheByMode(user.id, curriculumId, 'shared', safeLessonNo)
  const count = Math.max(own.slides.length, shared.slides.length)
  const images: Array<SlideInfographic | null> = []
  for (let i = 0; i < count; i += 1) {
    const fromOwn = own.slides[i]?.assistantImage
    const fromShared = shared.slides[i]?.assistantImage
    images.push(fromShared?.imageUrl ? fromShared : fromOwn?.imageUrl ? fromOwn : null)
  }
  return { success: true as const, images }
}

export async function ensureCurriculumLessonSlidesPrepared(curriculumId: string, lessonNo: number) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  await bindCurriculumToTeacher(user.id, curriculumId)
  const safeLessonNo = Math.max(1, Math.floor(Number(lessonNo) || 1))

  const originalRes = await getCurriculumSlidesByLesson(curriculumId, 'original', safeLessonNo)
  if (!originalRes || !('success' in originalRes) || !originalRes.success || !Array.isArray(originalRes.slides) || originalRes.slides.length <= 0) {
    const originalError = 'error' in (originalRes ?? {}) ? String((originalRes as { error?: unknown }).error ?? '').trim() : ''
    return { error: originalError || 'Không thể chuẩn bị slide gốc của tiết đã chọn.' }
  }
  const originalSlides = originalRes.slides as WorksheetSlideRow[]

  const sharedCache = await loadLessonSlidesCacheByMode(user.id, curriculumId, 'shared', safeLessonNo)
  if (sharedCache.slides.length <= 0) {
    const sharedSave = await saveLessonSlidesCacheRow({
      curriculumId,
      mode: 'shared',
      lessonNo: safeLessonNo,
      slidesJson: serializeStoredCurriculumSlidesJson(originalSlides),
      userId: user.id,
    })
    if (sharedSave.error) return { error: sharedSave.error }
  }

  const personalCache = await loadLessonSlidesCacheByMode(user.id, curriculumId, 'personal', safeLessonNo)
  if (personalCache.slides.length <= 0) {
    const sharedReload = await loadLessonSlidesCacheByMode(user.id, curriculumId, 'shared', safeLessonNo)
    const sourceSlides = sharedReload.slides.length > 0 ? sharedReload.slides : originalSlides
    const sharedOnlySlidesJson = (
      await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
        curriculumId,
        safeLessonNo,
        'shared',
        user.id
      )
    )?.slides_json
    const lessonInfFromSharedEnvelope = parseStoredCurriculumSlidesJson(sharedOnlySlidesJson).curriculumInfographic
    const personalSave = await saveLessonSlidesCacheRow({
      curriculumId,
      mode: 'personal',
      lessonNo: safeLessonNo,
      slidesJson: serializeStoredCurriculumSlidesJson(sourceSlides, lessonInfFromSharedEnvelope),
      userId: user.id,
    })
    if (personalSave.error) return { error: personalSave.error }
  }

  // Chạy ngầm tạo sẵn bài ôn + bộ câu hỏi trò chơi vào cache dùng chung ngay khi tiết đã có slide (0 credit)
  void ensureSharedLearningPathForLessonServer({
    curriculumId,
    lessonNo: safeLessonNo,
    actorUserId: user.id,
  }).catch((err) => console.warn('[ensureCurriculumLessonSlidesPrepared] auto review/game path', err))

  return { success: true, lessonNo: safeLessonNo }
}

export async function getCurriculumSlidesByLessonCached(curriculumId: string, mode: CurriculumSlideModeForLesson, lessonNo: number) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải slide theo tiết.' }
  }
  const { user } = authResult
  await bindCurriculumToTeacher(user.id, curriculumId)
  const safeLessonNo = Math.max(1, Math.floor(Number(lessonNo) || 1))

  const lessonRows = await loadCurriculumLessonRows(curriculumId)
  const lesson = lessonRows.find((row) => row.lesson_no === safeLessonNo) ?? null
  if (!lesson?.lesson_markdown) {
    return { error: 'Không tìm thấy dữ liệu tiết đã chọn.' }
  }
  const cache = await loadLessonSlidesCacheByMode(user.id, curriculumId, mode, safeLessonNo)
  if (cache.slides.length <= 0) {
    return { error: 'Bản đã chọn chưa có dữ liệu slide trong DB.' }
  }
  await beginFeatureTrial(user.id, 'curriculum')
  return {
    success: true,
    slides: cache.slides,
    lessonNo: safeLessonNo,
    lessonMarkdown: buildLessonMarkdownForDisplay(lesson),
    lessonTitle: lesson.lesson_title ?? '',
    curriculumInfographic: cache.curriculumInfographic,
    lessonInfographic: cache.lessonInfographic,
    generated: false,
    source: 'cache',
  }
}

/**
 * Đọc slide tiết mẫu (chỉ đọc): KHÔNG gắn `user_opened_curricula`, KHÔNG bắt đầu trial,
 * KHÔNG tạo bản sao `personal` — dùng cho giáo viên mới chưa có giáo trình nào xem trước Slide Studio.
 */
export async function getSampleCurriculumLessonSlides(curriculumId: string, lessonNo: number) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải giáo trình mẫu.' }
  }
  const { user } = authResult
  const safeLessonNo = Math.max(1, Math.floor(Number(lessonNo) || 1))
  const lessonRows = await loadCurriculumLessonRows(curriculumId)
  const lesson = lessonRows.find((row) => row.lesson_no === safeLessonNo) ?? null
  for (const mode of ['shared', 'original'] as const) {
    const cache = await loadLessonSlidesCacheByMode(user.id, curriculumId, mode, safeLessonNo)
    if (cache.slides.length > 0) {
      return {
        success: true,
        slides: cache.slides,
        lessonNo: safeLessonNo,
        lessonMarkdown: lesson ? buildLessonMarkdownForDisplay(lesson) : '',
        lessonTitle: lesson?.lesson_title ?? '',
        curriculumInfographic: cache.curriculumInfographic,
        lessonInfographic: cache.lessonInfographic,
        generated: false,
        source: 'sample-cache',
      }
    }
  }
  return { error: 'Giáo trình mẫu chưa có sẵn slide.' }
}

export async function saveCurriculumLessonInfographic(opts: {
  curriculumId: string
  mode: CurriculumSlideModeForLesson
  lessonNo: number
  infographic: SlideInfographic
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể lưu infographic theo tiết.' }
  }
  const { user } = authResult
  const safeLessonNo = Math.max(1, Math.floor(Number(opts.lessonNo) || 1))
  const cache = await loadLessonSlidesCacheByMode(user.id, opts.curriculumId, opts.mode, safeLessonNo)
  if (!Array.isArray(cache.slides) || cache.slides.length <= 0) {
    return { error: 'Chưa có dữ liệu slide theo tiết để lưu infographic.' }
  }
  const slidesJson = serializeStoredCurriculumSlidesJson(cache.slides, opts.infographic)
  const save = await saveLessonSlidesCacheRow({
    curriculumId: opts.curriculumId,
    mode: opts.mode,
    lessonNo: safeLessonNo,
    slidesJson,
    userId: user.id,
  })
  if (save.error) return { error: save.error }
  await syncLessonInfographicAcrossLessonModes(user.id, opts.curriculumId, safeLessonNo, opts.infographic, opts.mode)
  return { success: true, lessonNo: safeLessonNo, lessonInfographic: opts.infographic }
}

/** Lưu slide đã chỉnh sửa của giáo viên – chỉ ghi vào user_customized_slides, không đổi worksheet_slides */
export async function saveUserCustomizedSlides(opts: {
  curriculumId: string
  slides: WorksheetSlideRow[]
  curriculumInfographic?: SlideInfographic
  lessonNo?: number
  lessonMode?: 'personal' | 'original'
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể lưu slide đã chỉnh sửa.' }
  }

  const infographicToStore = await mergeInfographicForPersonalSave(user.id, opts.curriculumId, opts.curriculumInfographic)
  const slidesJson = serializeStoredCurriculumSlidesJson(opts.slides, infographicToStore)

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - PERSONAL_HISTORY_DAYS)

  const up = await upsertUserCustomizedSlidesPg(user.id, opts.curriculumId, slidesJson)
  if (up.error) return { error: up.error }
  const hi = await insertUserCustomizedSlidesHistoryPg(user.id, opts.curriculumId, slidesJson)
  if (hi.error) return { error: hi.error }
  const del = await deleteUserCustomizedSlidesHistoryOlderThanPg(user.id, opts.curriculumId, cutoff.toISOString())
  if (del.error) return { error: del.error }

  const safeLessonNo = Number.isFinite(Number(opts.lessonNo)) ? Math.max(1, Math.floor(Number(opts.lessonNo))) : null
  if (safeLessonNo) {
    const lessonMode: 'personal' | 'original' = opts.lessonMode === 'original' ? 'original' : 'personal'
    const existingSlidesJson = (
      await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
        opts.curriculumId,
        safeLessonNo,
        lessonMode,
        user.id
      )
    )?.slides_json
    const existingLessonParsed = parseStoredCurriculumSlidesJson(existingSlidesJson)
    const sharedSlidesJson = (
      await fetchWorksheetCurriculumLessonSlidesJsonForLessonModePg(
        opts.curriculumId,
        safeLessonNo,
        'shared',
        user.id
      )
    )?.slides_json
    const sharedSlides = parseStoredCurriculumSlidesJson(sharedSlidesJson).slides as WorksheetSlideRow[]
    const lessonSlides = keepSlideInk(
      mergeStoredSlideImages(
        mergeStoredSlideImages(opts.slides, existingLessonParsed.slides as WorksheetSlideRow[]),
        sharedSlides
      ),
      existingLessonParsed.slides as WorksheetSlideRow[]
    )
    // Chỉ giữ infographic theo tiết trong cache tiết — không copy ảnh cả bài vào envelope tiết.
    const lessonSlidesJson = serializeStoredCurriculumSlidesJson(
      lessonSlides,
      existingLessonParsed.curriculumInfographic
    )
    const cacheSave = await saveLessonSlidesCacheRow({
      curriculumId: opts.curriculumId,
      mode: lessonMode,
      lessonNo: safeLessonNo,
      slidesJson: lessonSlidesJson,
      userId: user.id,
    })
    if (cacheSave.error) return { error: cacheSave.error }
    await syncLessonQuizAcrossModes({
      curriculumId: opts.curriculumId,
      lessonNo: safeLessonNo,
      sourceMode: lessonMode,
      sourceSlides: opts.slides as SlideItem[],
      userId: user.id,
    })
    const published = await publishSharedSlideImages({
      curriculumId: opts.curriculumId,
      lessonNo: safeLessonNo,
      slides: lessonSlides,
      userId: user.id,
    })
    if (published.error) return { error: published.error }
  }

  try {
    await syncQuizAcrossVersions(opts.curriculumId, opts.slides, {
      userId: user.id,
    })
  } catch (e) {
    console.warn('[saveUserCustomizedSlides] Quiz sync failed:', e)
  }

  return { success: true }
}

const PERSONAL_HISTORY_DAYS = 7

/** Lấy lịch sử bản riêng – các bản đã lưu (trong 7 ngày, sau đó xóa) */
export async function getPersonalSlidesHistory(curriculumId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải lịch sử slide riêng.' }
  }

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - PERSONAL_HISTORY_DAYS)

  const items = await listUserCustomizedSlidesHistoryRecentPg(user.id, curriculumId, cutoff.toISOString(), 20)
  return { success: true, items }
}

/** Reset bản riêng về bản gốc – lưu bản hiện tại vào lịch sử trước */
export async function resetPersonalToOriginal(curriculumId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể reset slide riêng.' }
  }

  const current = await fetchUserCustomizedSlidesJsonForCurriculumPg(user.id, curriculumId)

  const originalRes = await getOriginalSlides(curriculumId)
  if (originalRes?.error || !originalRes?.slides) return { error: 'Không có bản gốc.' }

  if (current?.slides_json) {
    const curParsed = parseStoredCurriculumSlidesJson(current.slides_json)
    if (curParsed.slides.length > 0) {
      const snap = serializeStoredCurriculumSlidesJson(curParsed.slides as WorksheetSlideRow[], curParsed.curriculumInfographic)
      const hi = await insertUserCustomizedSlidesHistoryPg(user.id, curriculumId, snap)
      if (hi.error) return { error: hi.error }
    }
  }

  const resetPayload = serializeStoredCurriculumSlidesJson(originalRes.slides, originalRes.curriculumInfographic)
  const up = await upsertUserCustomizedSlidesPg(user.id, curriculumId, resetPayload)
  if (up.error) return { error: up.error }

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - PERSONAL_HISTORY_DAYS)
  const del = await deleteUserCustomizedSlidesHistoryOlderThanPg(user.id, curriculumId, cutoff.toISOString())
  if (del.error) return { error: del.error }

  return { success: true }
}

/** Khôi phục bản riêng từ lịch sử */
export async function restorePersonalFromHistory(curriculumId: string, historyId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể khôi phục slide riêng.' }
  }

  const data = await fetchUserCustomizedSlidesHistoryByIdPg(historyId, user.id, curriculumId)

  if (!data) return { error: 'Không tìm thấy bản lưu.' }

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - PERSONAL_HISTORY_DAYS)
  if (new Date(data.created_at) < cutoff) return { error: 'Bản lưu đã hết hạn khôi phục (7 ngày).' }

  const up = await upsertUserCustomizedSlidesPg(user.id, curriculumId, data.slides_json)
  if (up.error) return { error: up.error }
  return { success: true }
}

/** Đề xuất sửa/bổ sung slide – đánh dấu đoạn, gõ nội dung đề xuất */
export async function createSlideEditProposal(opts: {
  curriculumId: string
  slideIndex: number
  blockIndex: number
  segmentType: 'edit' | 'add'
  originalText?: string
  proposedText: string
  proposedHeader?: string
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tạo đề xuất sửa slide.' }
  }

  const ins = await insertSlideEditProposalPg({
    curriculumId: opts.curriculumId,
    slideIndex: opts.slideIndex,
    blockIndex: opts.blockIndex,
    segmentType: opts.segmentType,
    originalText: opts.originalText ?? null,
    proposedText: opts.proposedText,
    proposedHeader: opts.segmentType === 'add' ? (opts.proposedHeader ?? 'Nội dung bổ sung') : null,
    proposedBy: user?.id ?? null,
  })
  if ('error' in ins) return { error: ins.error }
  return { success: true, proposalId: ins.id }
}

/** Kiểm tra draft đề xuất sửa/bổ sung slide bằng AI trước khi cho gửi proposal. */
export async function verifySlideEditProposalDraft(opts: {
  curriculumId: string
  slideIndex: number
  blockIndex: number
  segmentType: 'edit' | 'add'
  originalText?: string
  originalBlockContent?: string
  proposedText: string
  proposedHeader?: string
  /** true: trừ credit cho lần kiểm tra AI (nút "Kiểm tra AI"). */
  chargeCredits?: boolean
}) {
  bindCurriculumApiCost(opts.curriculumId)
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể kiểm tra đề xuất slide.' }
  }

  const row = await fetchWorksheetSlidesContentJsonForCurriculumPg(opts.curriculumId)
  const contentJsonRaw = row?.content_json
  const parsed = parseStoredCurriculumSlidesJson(contentJsonRaw)
  const slides = parsed.slides as Array<{ title?: string; blocks?: Array<{ header?: string; content?: string }> }>
  if (!slides.length) return { error: 'Không tìm thấy nội dung slide để kiểm tra AI.' }
  const slide = slides[opts.slideIndex]
  if (!slide) return { error: 'Slide không tồn tại.' }
  const blocks = Array.isArray(slide.blocks) ? slide.blocks : []
  const block = blocks[opts.blockIndex]
  const blockContent = String(block?.content ?? '')
  const blockHeader = String(block?.header ?? '')

  if (opts.chargeCredits === true) {
    if (!isPgConfigured()) return { error: 'Thiếu DATABASE_URL — không thể trừ credit.' }
    const userId = authResult.user.id
    const eventKey = [
      'slide-proposal-verify',
      userId,
      opts.curriculumId,
      String(opts.slideIndex),
      String(opts.blockIndex),
      opts.segmentType,
      Date.now().toString(36),
      Math.random().toString(36).slice(2, 8),
    ].join(':')
    const spend = await spendCurriculumAiCredits({
      userId,
      amount: CURRICULUM_UI_CREDITS.slideProposalAICheck,
      chargeType: CURRICULUM_AI_CHARGE_TYPES.slideProposalVerify,
      eventKey,
      metadata: {
        curriculumId: opts.curriculumId,
        slideIndex: opts.slideIndex,
        blockIndex: opts.blockIndex,
        segmentType: opts.segmentType,
      },
    })
    if (!spend.ok) return { error: spend.error || 'Không thể trừ credit cho lần kiểm tra AI.' }
  }

  if (opts.segmentType === 'edit') {
    const orig = String(opts.originalText ?? '').trim()
    const replacement = String(opts.proposedText ?? '').trim()
    const exactAt = orig ? blockContent.indexOf(orig) : -1
    const looseRange = exactAt >= 0 ? { start: exactAt, end: exactAt + orig.length } : findLooseRange(blockContent, orig)
    const snapshot = String(opts.originalBlockContent ?? '')
    const snapExactAt = orig && snapshot ? snapshot.indexOf(orig) : -1
    const snapLooseRange = snapExactAt >= 0 ? { start: snapExactAt, end: snapExactAt + orig.length } : findLooseRange(snapshot, orig)
    if (!orig || (!looseRange && !snapLooseRange)) {
      return { error: 'Đoạn cần sửa không tồn tại trong block hiện tại.' }
    }
    const base = looseRange ? blockContent : snapshot
    const range = looseRange ?? snapLooseRange!
    const edited = base.slice(0, range.start) + replacement + base.slice(range.end)
    const aiCheck = await verifySlideProposalByAI({
      originalRegion: base,
      editedRegion: edited,
      slideTitle: String(slide.title ?? ''),
      blockHeader,
      userId: authResult.user.id,
    })
    return aiCheck.ok
      ? { ok: true, reason: aiCheck.reason }
      : { ok: false, reason: `Đề xuất sửa chưa đạt: ${aiCheck.reason}` }
  } else {
    const addHeader = String(opts.proposedHeader ?? 'Nội dung bổ sung').trim()
    const addText = String(opts.proposedText ?? '').trim()
    if (!addText) return { error: 'Vui lòng nhập nội dung đề xuất.' }
    const originalRegion = blockContent || '(block trống)'
    const editedRegion = `${originalRegion}\n\n[BLOCK BỔ SUNG]\n${addHeader}\n${addText}`
    const aiCheck = await verifySlideProposalByAI({
      originalRegion,
      editedRegion,
      slideTitle: String(slide.title ?? ''),
      blockHeader: addHeader,
      userId: authResult.user.id,
    })
    return aiCheck.ok
      ? { ok: true, reason: aiCheck.reason }
      : { ok: false, reason: `Đề xuất bổ sung chưa đạt: ${aiCheck.reason}` }
  }
}

/** Giáo viên sửa slide: lưu ngay cho người sửa, không gọi AI, không trừ credit. */
export async function applySlideEditDirect(opts: {
  curriculumId: string
  slideIndex: number
  blockIndex: number
  segmentType: 'edit' | 'add'
  originalText?: string
  originalBlockContent?: string
  proposedText: string
  proposedHeader?: string
}) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const userId = authResult.user?.id ?? null

  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể áp dụng sửa slide.' }
  }
  if (!userId) return { error: 'Vui lòng đăng nhập.' }
  const ownerId = await fetchWorksheetCurriculumUserIdPg(opts.curriculumId)
  const role = await getProfileRoleWithFallback(userId)
  if (ownerId && ownerId !== userId && role !== 'admin') {
    return { error: 'Chỉ chủ giáo trình hoặc quản trị viên mới có quyền sửa trực tiếp slide dùng chung.' }
  }

  const rowMeta = await fetchWorksheetSlidesRowMetaAndJsonPg(opts.curriculumId)
  const slidesRow: SlidesRow | null = rowMeta
    ? {
        content_json: rowMeta.content_json,
        topic: rowMeta.topic ?? null,
        subject_id: rowMeta.subject_id ?? null,
        grade_level_id: rowMeta.grade_level_id ?? null,
      }
    : null
  if (!slidesRow) return { error: 'Không tìm thấy slide dùng chung.' }

  const parsed = parseStoredCurriculumSlidesJson(slidesRow.content_json)
  const slides = parsed.slides as Array<{ title: string; blocks: Array<{ header: string; content: string }>; imageUrl?: string; visualEmbed?: string; visualLayout?: 1 | 2 | 4; visualCells?: Array<{ visualEmbed?: string; imageUrl?: string }> }>
  if (!slides.length) return { error: 'Dữ liệu slide không hợp lệ.' }
  const slide = slides[opts.slideIndex]
  if (!slide) return { error: 'Slide không tồn tại.' }
  const blocks = [...(slide.blocks ?? [])]

  if (opts.segmentType === 'edit') {
    const block = blocks[opts.blockIndex]
    const orig = String(opts.originalText ?? '').trim()
    if (!block || !orig) return { error: 'Không tìm thấy đoạn cần sửa trong block hiện tại.' }
    const content = String(block.content ?? '')
    const exactAt = content.indexOf(orig)
    const looseRange = exactAt >= 0 ? { start: exactAt, end: exactAt + orig.length } : findLooseRange(content, orig)
    const snapshot = String(opts.originalBlockContent ?? '')
    const snapExactAt = orig && snapshot ? snapshot.indexOf(orig) : -1
    const snapLooseRange = snapExactAt >= 0 ? { start: snapExactAt, end: snapExactAt + orig.length } : findLooseRange(snapshot, orig)
    if (!looseRange && !snapLooseRange) return { error: 'Không tìm thấy đoạn cần sửa trong block hiện tại.' }
    const base = looseRange ? content : snapshot
    const range = looseRange ?? snapLooseRange!
    blocks[opts.blockIndex] = {
      ...block,
      content: base.slice(0, range.start) + String(opts.proposedText ?? '').trim() + base.slice(range.end),
    }
  } else {
    const addHeader = String(opts.proposedHeader ?? 'Nội dung bổ sung').trim() || 'Nội dung bổ sung'
    const addText = String(opts.proposedText ?? '').trim()
    if (!addText) return { error: 'Nội dung bổ sung không được để trống.' }
    blocks.splice(Math.min(opts.blockIndex + 1, blocks.length), 0, { header: addHeader, content: addText })
  }

  const newSlides = slides.map((s, i) => (i === opts.slideIndex ? { ...s, blocks } : s))
  const contentJson = serializeStoredCurriculumSlidesJson(newSlides, parsed.curriculumInfographic)

  const up = await updateWorksheetSlidesContentByCurriculumPg({
    curriculumId: opts.curriculumId,
    contentJson,
    topic: slidesRow.topic ?? null,
    subjectId: slidesRow.subject_id ?? 'toan',
    gradeLevelId: slidesRow.grade_level_id ?? 'lop-6',
  })
  if (up.error) return { error: up.error }
  const hi = await insertWorksheetSlideEditHistoryPg({
    curriculumId: opts.curriculumId,
    userId,
    slidesJson: contentJson,
  })
  if (hi.error) return { error: hi.error }

  try {
    await syncQuizAcrossVersions(opts.curriculumId, newSlides, {
      userId,
      topic: slidesRow.topic ?? undefined,
      subjectId: slidesRow.subject_id ?? undefined,
      gradeLevelId: slidesRow.grade_level_id ?? undefined,
    })
  } catch (e) {
    console.warn('[applySlideEditDirect] Quiz sync failed:', e)
  }

  return { success: true, slides: newSlides }
}

/** Xóa đề xuất – chỉ người tạo, khi chưa có ai bình chọn */
export async function deleteSlideProposal(proposalId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể xóa đề xuất.' }
  }

  const p = await fetchSlideProposalForDeletePg(proposalId)
  if (!p) return { error: 'Không tìm thấy đề xuất.' }
  if (p.status !== 'pending') return { error: 'Chỉ xóa được đề xuất đang chờ.' }
  if (p.proposed_by !== user?.id) return { error: 'Chỉ người tạo mới xóa được.' }
  const totalVotes = (p.agree_count ?? 0) + (p.disagree_count ?? 0)
  if (totalVotes > 0) return { error: 'Đã có người bình chọn, không thể xóa.' }
  const del = await deleteSlideProposalByIdPg(proposalId)
  if (del.error) return { error: del.error }
  return { success: true }
}

/** Bỏ phiếu đồng ý/không đồng ý cho đề xuất */
export async function voteOnSlideProposal(proposalId: string, vote: 'agree' | 'disagree') {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const { user } = authResult
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể bỏ phiếu đề xuất.' }
  }

  const uv = await upsertSlideEditVotePg(proposalId, user!.id, vote)
  if (uv.error) return { error: uv.error }

  const applied = await applySlideProposalIfEligible(proposalId)
  if (applied) return { success: true, applied: true }

  const p = await fetchSlideProposalVoteSummaryPg(proposalId)
  if (p && p.status === 'pending' && (p.disagree_count ?? 0) >= 5) {
    await deleteSlideProposalByIdPg(proposalId)
    return { success: true, applied: false, deleted: true }
  }

  return { success: true, applied: false }
}

type SlidesRow = { content_json: unknown; topic: string | null; subject_id: string | null; grade_level_id: string | null }

/** Áp dụng đề xuất khi có >= 5 người đồng ý (Postgres). */
async function applySlideProposalIfEligible(proposalId: string) {
  if (!isPgConfigured()) return null
  const p = await fetchSlideProposalForApplyPg(proposalId)
  if (!p || p.status !== 'pending' || (p.agree_count ?? 0) < 5) return null

  const slidesRowMeta = await fetchWorksheetSlidesRowMetaAndJsonPg(p.curriculum_id)
  if (!slidesRowMeta) return null
  const slidesRow: SlidesRow = {
    content_json: slidesRowMeta.content_json,
    topic: slidesRowMeta.topic ?? null,
    subject_id: slidesRowMeta.subject_id ?? null,
    grade_level_id: slidesRowMeta.grade_level_id ?? null,
  }

  const parsedProp = parseStoredCurriculumSlidesJson(slidesRow.content_json)
  const slidesPg = parsedProp.slides as Array<{
    title: string
    blocks: Array<{ header: string; content: string }>
    imageUrl?: string
    visualEmbed?: string
    visualLayout?: 1 | 2 | 4
    visualCells?: Array<{ visualEmbed?: string; imageUrl?: string }>
  }>
  if (!slidesPg.length) return null

  const slidePg = slidesPg[p.slide_index]
  if (!slidePg) return null

  const blocksPg = [...(slidePg.blocks ?? [])]
  if (p.segment_type === 'edit') {
    const blockPg = blocksPg[p.block_index]
    if (!blockPg || !p.original_text || !blockPg.content.includes(p.original_text)) return null
    const newContent = blockPg.content.replace(p.original_text, p.proposed_text ?? '')
    blocksPg[p.block_index] = { ...blockPg, content: newContent }
  } else {
    const newBlock = { header: p.proposed_header ?? 'Nội dung bổ sung', content: p.proposed_text ?? '' }
    blocksPg.splice(Math.min(p.block_index + 1, blocksPg.length), 0, newBlock)
  }

  const newSlidesPg = slidesPg.map((s, i) => (i === p.slide_index ? { ...s, blocks: blocksPg } : s))
  const contentJsonProp = serializeStoredCurriculumSlidesJson(newSlidesPg, parsedProp.curriculumInfographic)

  const up = await updateWorksheetSlidesContentByCurriculumPg({
    curriculumId: p.curriculum_id,
    contentJson: contentJsonProp,
    topic: slidesRow.topic ?? null,
    subjectId: slidesRow.subject_id ?? 'toan',
    gradeLevelId: slidesRow.grade_level_id ?? 'lop-6',
  })
  if (up.error) return null

  const hi = await insertWorksheetSlideEditHistoryPg({
    curriculumId: p.curriculum_id,
    userId: null,
    slidesJson: contentJsonProp,
  })
  if (hi.error) return null

  const st = await updateSlideProposalApprovedPg(proposalId, new Date().toISOString())
  if (st.error) return null

  try {
    await syncQuizAcrossVersions(p.curriculum_id, newSlidesPg, {
      userId: null,
      topic: slidesRow.topic ?? undefined,
      subjectId: slidesRow.subject_id ?? undefined,
      gradeLevelId: slidesRow.grade_level_id ?? undefined,
    })
  } catch (e) {
    console.warn('[applySlideProposalIfEligible] Quiz sync failed:', e)
  }

  return true
}

/** Lấy đề xuất sửa slide theo curriculum (để hiển thị trong viewer) */
export async function getSlideProposalsForCurriculum(curriculumId: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải đề xuất sửa slide.' }
  }

  const userId = authResult.user.id

  const data = await listSlideProposalsForCurriculumPg(curriculumId)
  const myVotes = await listSlideEditVotesForUserPg(userId)
  const voteMap = new Map(myVotes.map((v) => [v.proposal_id, v.vote]))
  const items = data.map((r) => ({
    ...r,
    curriculum_id: curriculumId,
    proposed_text: r.proposed_text ?? '',
    myVote: voteMap.get(r.id) as 'agree' | 'disagree' | undefined,
  }))
  return { success: true, items, currentUserId: userId || null }
}

/** Admin: danh sách tất cả đề xuất sửa slide */
export async function listSlideProposalsForAdmin(opts?: { status?: string; limit?: number }) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const user = authResult.user
  if (!user?.id) return { error: 'Vui lòng đăng nhập.' }

  const role = await getProfileRoleWithFallback(user.id)
  if (role !== 'admin') return { error: 'Bạn cần quyền admin.' }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải danh sách đề xuất.' }
  }

  const raw = await listSlideProposalsForAdminPg({
    status: opts?.status,
    limit: opts?.limit ?? 100,
  })
  const items = raw.map((r) => ({
    ...r,
    curriculum_id: r.curriculum_id ?? '',
    proposed_text: r.proposed_text ?? '',
  }))
  return { success: true, items }
}

/** Admin: duyệt hoặc từ chối đề xuất (admin có thể duyệt bất kể số phiếu) */
export async function adminReviewSlideProposal(proposalId: string, action: 'approve' | 'reject') {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const user = authResult.user
  if (!user?.id) return { error: 'Vui lòng đăng nhập.' }

  const role = await getProfileRoleWithFallback(user.id)
  if (role !== 'admin') return { error: 'Bạn cần quyền admin.' }
  const step = await assertStepUp(user.id, 'admin')
  if ('error' in step) return { error: STEP_UP_REQUIRED }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể duyệt đề xuất.' }
  }

  if (action === 'approve') {
    const applied = await applySlideProposalIfEligible(proposalId)
    if (!applied) {
      const appliedForce = await applySlideProposalForce(proposalId)
      if (!appliedForce) {
        return { error: 'Không thể áp dụng đề xuất (slide có thể đã bị xóa hoặc cấu trúc không khớp).' }
      }
    }
  } else {
    const u = await updateSlideProposalRejectedPg(proposalId)
    if (u.error) return { error: u.error }
  }

  return { success: true }
}

/** Áp dụng đề xuất (bỏ qua kiểm tra 5 phiếu – dùng khi admin duyệt). */
async function applySlideProposalForce(proposalId: string) {
  if (!isPgConfigured()) return null
  const p = await fetchSlideProposalForForcePg(proposalId)
  if (!p || p.status !== 'pending') return null

  const slidesRowMeta = await fetchWorksheetSlidesRowMetaAndJsonPg(p.curriculum_id)
  if (!slidesRowMeta) return null
  const slidesRow: SlidesRow = {
    content_json: slidesRowMeta.content_json,
    topic: slidesRowMeta.topic ?? null,
    subject_id: slidesRowMeta.subject_id ?? null,
    grade_level_id: slidesRowMeta.grade_level_id ?? null,
  }

  const parsedForce = parseStoredCurriculumSlidesJson(slidesRow.content_json)
  const slidesF = parsedForce.slides as Array<{
    title: string
    blocks: Array<{ header: string; content: string }>
    imageUrl?: string
    visualEmbed?: string
    visualLayout?: 1 | 2 | 4
    visualCells?: Array<{ visualEmbed?: string; imageUrl?: string }>
  }>
  if (!slidesF.length) return null

  const slideF = slidesF[p.slide_index]
  if (!slideF) return null

  const blocksF = [...(slideF.blocks ?? [])]
  if (p.segment_type === 'edit') {
    const blockF = blocksF[p.block_index]
    if (!blockF || !p.original_text || !blockF.content.includes(p.original_text)) return null
    const newContent = blockF.content.replace(p.original_text, p.proposed_text ?? '')
    blocksF[p.block_index] = { ...blockF, content: newContent }
  } else {
    const newBlock = { header: p.proposed_header ?? 'Nội dung bổ sung', content: p.proposed_text ?? '' }
    blocksF.splice(Math.min(p.block_index + 1, blocksF.length), 0, newBlock)
  }

  const newSlidesF = slidesF.map((s, i) => (i === p.slide_index ? { ...s, blocks: blocksF } : s))
  const contentJsonForce = serializeStoredCurriculumSlidesJson(newSlidesF, parsedForce.curriculumInfographic)

  const up = await updateWorksheetSlidesContentByCurriculumPg({
    curriculumId: p.curriculum_id,
    contentJson: contentJsonForce,
    topic: slidesRow.topic ?? null,
    subjectId: slidesRow.subject_id ?? 'toan',
    gradeLevelId: slidesRow.grade_level_id ?? 'lop-6',
  })
  if (up.error) return null

  const hi = await insertWorksheetSlideEditHistoryPg({
    curriculumId: p.curriculum_id,
    userId: null,
    slidesJson: contentJsonForce,
  })
  if (hi.error) return null

  const st = await updateSlideProposalApprovedPg(proposalId, new Date().toISOString())
  if (st.error) return null

  try {
    await syncQuizAcrossVersions(p.curriculum_id, newSlidesF, {
      userId: null,
      topic: slidesRow.topic ?? undefined,
      subjectId: slidesRow.subject_id ?? undefined,
      gradeLevelId: slidesRow.grade_level_id ?? undefined,
    })
  } catch (e) {
    console.warn('[applySlideProposalForce] Quiz sync failed:', e)
  }

  return true
}

/** Admin: danh sách giáo trình giáo viên gửi khi 2 AI báo sai */
export async function listCurriculumEditReviewsForAdmin(opts?: { status?: string; limit?: number }) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const user = authResult.user
  if (!user?.id) return { error: 'Vui lòng đăng nhập.' }

  const role = await getProfileRoleWithFallback(user.id)
  if (role !== 'admin') return { error: 'Bạn cần quyền admin.' }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể tải danh sách gửi lên.' }
  }

  const raw = await listCurriculumEditReviewsForAdminPg({
    status: opts?.status,
    limit: opts?.limit ?? 50,
  })
  const items = raw.map((it) => ({
    ...it,
    ai_errors: Array.isArray(it.ai_errors) ? it.ai_errors : [],
  }))
  return { success: true, items }
}

/** Admin: duyệt hoặc từ chối giáo trình gửi lên */
export async function adminReviewCurriculumEdit(reviewId: string, action: 'approve' | 'reject', adminNote?: string) {
  const authResult = await getUserForCreditAction()
  if ('error' in authResult) return { error: authResult.error }
  const user = authResult.user
  if (!user?.id) return { error: 'Vui lòng đăng nhập.' }

  const role = await getProfileRoleWithFallback(user.id)
  if (role !== 'admin') return { error: 'Bạn cần quyền admin.' }
  const step = await assertStepUp(user.id, 'admin')
  if ('error' in step) return { error: STEP_UP_REQUIRED }
  if (!isPgConfigured()) {
    return { error: 'Thiếu DATABASE_URL — không thể duyệt gửi lên.' }
  }

  const row = await fetchCurriculumEditReviewByIdPg(reviewId)
  if (!row) return { error: 'Không tìm thấy.' }
  if (row.status !== 'pending') return { error: 'Đã xử lý rồi.' }

  const r = {
    curriculum_id: row.curriculum_id,
    user_id: row.user_id,
    topic: row.topic,
    subject_id: row.subject_id,
    grade_level_id: row.grade_level_id,
    textbook_set_id: row.textbook_set_id,
    textbook_volume: row.textbook_volume,
    lesson_number: row.lesson_number,
    lesson_type_id: row.lesson_type_id,
    num_lessons: row.num_lessons,
    lesson_duration_minutes: row.lesson_duration_minutes,
    goals: row.goals,
    content_markdown: row.content_markdown,
  }

  if (action === 'approve') {
    const vol = r.textbook_volume === '1' || r.textbook_volume === '2' ? r.textbook_volume : null
    const existingForPolicy = r.curriculum_id ? await fetchCurriculumContentTopicByIdPg(r.curriculum_id) : null
    const keepOriginalBody =
      curriculumMarkdownIsOriginalBody(existingForPolicy?.content_markdown) ||
      curriculumMarkdownIsOriginalBody(r.content_markdown)
    const reviewedMarkdown = keepOriginalBody
      ? stampCurriculumOriginalBody(r.content_markdown)
      : stripCurriculumOriginalBodyMarker(r.content_markdown)
    if (r.curriculum_id) {
      const upd = await updateWorksheetCurriculumTopicAndContentPg(
        r.curriculum_id,
        r.topic,
        reviewedMarkdown
      )
      if (upd.error) return { error: upd.error }
    } else {
      const ins = await insertWorksheetCurriculumAdminReviewPg({
        userId: r.user_id ?? null,
        topic: r.topic,
        subjectId: r.subject_id,
        gradeLevelId: r.grade_level_id,
        textbookSetId: r.textbook_set_id,
        textbookVolume: vol,
        lessonNumber: r.lesson_number ?? null,
        lessonTypeId: r.lesson_type_id,
        numLessons: r.num_lessons,
        lessonDurationMinutes: r.lesson_duration_minutes,
        goals: r.goals || null,
        contentMarkdown: reviewedMarkdown,
      })
      if (ins.error) return { error: ins.error }
    }
  }

  const dbStatus = action === 'approve' ? 'approved' : 'rejected'
  const reviewedAtIso = new Date().toISOString()
  const u = await updateCurriculumEditReviewAfterAdminPg({
    reviewId,
    status: dbStatus,
    reviewedBy: user.id,
    reviewedAtIso,
    adminNote: adminNote || null,
  })
  if (u.error) return { error: u.error }
  return { success: true }
}
