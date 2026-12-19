import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { isPgConfigured } from '@/lib/db/pool'
import {
  fetchVocabCacheRowPg,
  incrementWordCacheStatPg,
  touchVocabCacheUsagePg,
  upsertVocabCacheFromWordRoutePg,
} from '@/lib/db/language-coach-vocab-cache-pg'
import { GEMINI_25_FLASH_NO_THINKING } from '@/lib/gemini-config'
import {
  EnglishCoachApiFeature,
  parseCoachUsageContextPayload,
  trackEnglishCoachGeminiResult,
} from '@/lib/english-coach-api-usage'
import { createHash } from 'crypto'
import { fillSharedSentenceReadings, storeSentenceReadingsIfMissing } from '@/lib/coach-reading-db'
import { readingLanguageCode, syncCoachReadings } from '@/lib/coach-reading'
import { updateVocabReadingJsonByLookupPg } from '@/lib/db/language-coach-meaning-examples-fix-pg'

type WordPayload = {
  word?: string
  contextSentence?: string
  targetLanguage?: string
  nativeLanguage?: string
  coachUsageContext?: 'live' | 'preset'
}

type WordMeaningItem = {
  text: string
  pinyin?: string
}

type WordSenseItem = {
  gloss: string
  exampleTarget: string
  exampleNative: string
  examplePinyin?: string
}

type WordExampleItem = {
  targetText: string
  targetPinyin?: string
  nativeText: string
}

type WordResult = {
  partOfSpeech: string
  meaning: string
  pronunciation: string
  exampleTarget: string
  exampleNative: string
  senses: WordSenseItem[]
  meaningItems: WordMeaningItem[]
  exampleItems: WordExampleItem[]
  usageLevel: 'high' | 'medium' | 'low'
  importanceScore: number
  contextSensitive: boolean
}
const wordCacheStats = { hit: 0, miss: 0 }

function tr(input: string): 'vi' | 'en' {
  return String(input || '').toLowerCase().includes('vietnamese') ? 'vi' : 'en'
}

function msg(locale: 'vi' | 'en', vi: string, en: string): string {
  return locale === 'vi' ? vi : en
}

function normalizeMeaningOutput(input: string): string {
  const cleaned = String(input || '')
    .replace(/\bNghĩa cốt lõi:\s*/gi, '')
    .replace(/\bCore meaning:\s*/gi, '')
    .replace(/\n?\s*[-•]?\s*(Ví dụ|Example)\s*:\s*[^.\n]*(?:[.\n]|$)/gi, ' ')
    .replace(/\n?\s*[-•]?\s*(Ngữ cảnh hay gặp|Common contexts?)\s*:\s*/gi, ' ')
  return cleaned
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeSenseGloss(input: string): string {
  const raw = String(input || '')
    .replace(/^\s*(nghĩa\s*\d+|sense\s*\d+)\s*[:\-]\s*/i, '')
    .replace(/\b(trong câu này|trong câu hiện tại|in this sentence|in the current context)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  return raw
}

function normalizeSensesForDictionary(input: WordSenseItem[]): WordSenseItem[] {
  const seen = new Set<string>()
  const out: WordSenseItem[] = []
  for (const row of input) {
    const gloss = normalizeSenseGloss(row.gloss)
    const exampleTarget = String(row.exampleTarget || '').trim()
    const exampleNative = String(row.exampleNative || '').trim()
    if (!gloss && !(exampleTarget && exampleNative)) continue
    const key = gloss.toLowerCase()
    if (key && seen.has(key)) continue
    if (key) seen.add(key)
    out.push({
      gloss,
      exampleTarget,
      exampleNative,
      examplePinyin: String(row.examplePinyin || '').trim(),
    })
    if (out.length >= 5) break
  }
  return out
}

function buildMeaningFromSenses(
  senses: WordSenseItem[],
  fallbackMeaning: string
): string {
  const glosses = senses.map((s) => normalizeSenseGloss(s.gloss)).filter(Boolean)
  if (glosses.length === 0) return normalizeMeaningOutput(fallbackMeaning)
  if (glosses.length === 1) return glosses[0]
  return `${glosses[0]}; ${glosses[1]}`
}

function formatMeaningWithWord(word: string, meaning: string, locale: 'vi' | 'en'): string {
  const normalizedWord = String(word || '').trim()
  const normalizedMeaning = String(meaning || '').trim()
  if (!normalizedMeaning) return normalizedWord
  const lower = normalizedMeaning.toLowerCase()
  const wordPrefix = `${normalizedWord.toLowerCase()}:`
  if (lower.startsWith(wordPrefix)) return normalizedMeaning
  if (locale === 'vi') {
    const text = /^là\b/i.test(normalizedMeaning) ? normalizedMeaning : `là ${normalizedMeaning}`
    return `${normalizedWord}: ${text}`
  }
  return `${normalizedWord}: ${normalizedMeaning}`
}

function normalizeLookup(input: string): string {
  return String(input || '').trim().toLowerCase()
}

function hashContextSentence(input: string): string {
  const normalized = String(input || '').trim().toLowerCase()
  if (!normalized) return ''
  return createHash('sha256').update(normalized).digest('hex').slice(0, 40)
}

function logWordCacheStats(word: string) {
  const total = wordCacheStats.hit + wordCacheStats.miss
  const hitRate = total > 0 ? ((wordCacheStats.hit / total) * 100).toFixed(1) : '0.0'
  console.info(`[WORD] "${word}" cache-stats hit=${wordCacheStats.hit} miss=${wordCacheStats.miss} hitRate=${hitRate}%`)
}

/** Zh/ja/ko/th/hi: targetText phải là chữ gốc, không phải romanization. Nếu targetText trông như Latin thì coi là sai format. */
function exampleItemsTargetTextLooksWrong(
  items: Array<{ targetText: string }>,
  targetLanguage: string
): boolean {
  const norm = String(targetLanguage || '').toLowerCase()
  if (!norm.includes('chinese') && !norm.includes('zh') && !norm.includes('mandarin') && !norm.includes('japanese') && !norm.includes('ja') && !norm.includes('korean') && !norm.includes('ko') && !norm.includes('thai') && !norm.includes('th') && !norm.includes('hindi') && !norm.includes('hi')) return false
  const hasNonLatin = (s: string) => /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af\u0e00-\u0e7f\u0900-\u097f]/.test(s)
  for (const item of items) {
    const t = String(item.targetText || '').trim()
    if (!t) continue
    if (!hasNonLatin(t)) return true
  }
  return false
}

function sanitizeExampleItems(input: unknown): WordExampleItem[] {
  if (!Array.isArray(input)) return []
  return input
    .map((row) => ({
      targetText: String((row as { targetText?: unknown })?.targetText || '').trim(),
      targetPinyin: String((row as { targetPinyin?: unknown })?.targetPinyin || '').trim(),
      nativeText: String((row as { nativeText?: unknown })?.nativeText || '').trim(),
    }))
    .filter((row) => row.targetText && row.nativeText)
    .slice(0, 4)
}

function sanitizeSenseItems(input: unknown): WordSenseItem[] {
  if (!Array.isArray(input)) return []
  return input
    .map((row) => ({
      gloss: String((row as { gloss?: unknown })?.gloss || '').trim(),
      exampleTarget: String((row as { exampleTarget?: unknown })?.exampleTarget || '').trim(),
      exampleNative: String((row as { exampleNative?: unknown })?.exampleNative || '').trim(),
      examplePinyin: String((row as { examplePinyin?: unknown })?.examplePinyin || '').trim(),
    }))
    .filter((row) => row.gloss || (row.exampleTarget && row.exampleNative))
    .slice(0, 5)
}

function parseJsonListField(input: unknown): unknown[] {
  if (Array.isArray(input)) return input
  const text = String(input || '').trim()
  if (!text) return []
  try {
    const parsed = JSON.parse(text)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function normalizeUsageLevel(input: unknown): 'high' | 'medium' | 'low' {
  const normalized = String(input || '').trim().toLowerCase()
  if (normalized === 'high' || normalized === 'medium' || normalized === 'low') return normalized
  return 'medium'
}

function normalizeImportanceScore(input: unknown): number {
  const n = Number(input)
  if (!Number.isFinite(n)) return 50
  return Math.min(100, Math.max(0, Math.round(n)))
}

function normalizeContextSensitive(input: unknown): boolean {
  if (typeof input === 'boolean') return input
  const normalized = String(input || '').trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'yes'
}

function safeParse(text: string): WordResult | null {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```/i, '')
    .replace(/```$/i, '')
    .trim()
  const tryParse = (candidate: string): WordResult | null => {
    const parsed = JSON.parse(candidate) as Partial<WordResult>
    const meaning = String(parsed.meaning || '').trim()
    if (!meaning) return null
    const senses = sanitizeSenseItems(parseJsonListField((parsed as { senses?: unknown }).senses))
    const exampleItems = sanitizeExampleItems(parseJsonListField((parsed as { exampleItems?: unknown }).exampleItems))
    const senseExamples = senses
      .map((s) => ({
        targetText: String(s.exampleTarget || '').trim(),
        targetPinyin: '',
        nativeText: String(s.exampleNative || '').trim(),
      }))
      .filter((s) => s.targetText && s.nativeText)
    const fallbackExampleItems =
      exampleItems.length > 0
        ? exampleItems
        : senseExamples.length > 0
          ? senseExamples
        : [{
            targetText: String((parsed as { exampleTarget?: unknown }).exampleTarget || '').trim(),
            targetPinyin: '',
            nativeText: String((parsed as { exampleNative?: unknown }).exampleNative || '').trim(),
          }].filter((row) => row.targetText && row.nativeText)
    return {
      partOfSpeech: String((parsed as { partOfSpeech?: unknown }).partOfSpeech || '').trim(),
      meaning,
      pronunciation: String(parsed.pronunciation || '').trim(),
      exampleTarget: String(parsed.exampleTarget || '').trim(),
      exampleNative: String(parsed.exampleNative || '').trim(),
      senses,
      meaningItems: [],
      exampleItems: fallbackExampleItems,
      usageLevel: normalizeUsageLevel((parsed as { usageLevel?: unknown }).usageLevel),
      importanceScore: normalizeImportanceScore((parsed as { importanceScore?: unknown }).importanceScore),
      contextSensitive: normalizeContextSensitive((parsed as { contextSensitive?: unknown }).contextSensitive),
    }
  }

  try {
    return tryParse(cleaned)
  } catch {
    const firstBrace = cleaned.indexOf('{')
    const lastBrace = cleaned.lastIndexOf('}')
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return tryParse(cleaned.slice(firstBrace, lastBrace + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })
    const payload = (await request.json()) as WordPayload
    const coachCtx = parseCoachUsageContextPayload(payload.coachUsageContext)
    const word = String(payload.word || '').trim()
    const contextSentence = String(payload.contextSentence || '').trim()
    const targetLanguage = String(payload.targetLanguage || 'English').trim()
    const nativeLanguage = String(payload.nativeLanguage || 'Vietnamese').trim()
    const locale = tr(nativeLanguage)

    if (!word) {
      return NextResponse.json({ error: msg(locale, 'Thiếu từ cần giải nghĩa.', 'Missing word to explain.') }, { status: 400 })
    }
    if (!isPgConfigured()) {
      return NextResponse.json({ error: msg(locale, 'Chưa cấu hình cơ sở dữ liệu.', 'Database not configured.') }, { status: 503 })
    }

    // Shared DB-first lookup: reuse meanings saved by any learner first,
    // only call AI when the database does not have this word yet.
    const normalizedWord = normalizeLookup(word)
    const normalizedTarget = normalizeLookup(targetLanguage)
    const normalizedNative = normalizeLookup(nativeLanguage)
    const contextHash = hashContextSentence(contextSentence)
    const cached = await fetchVocabCacheRowPg(normalizedWord, normalizedTarget, normalizedNative)
    if (cached) {
      const cachedExampleItems = sanitizeExampleItems(parseJsonListField(cached.example_items_json))
      const itemsToCheck = cachedExampleItems.length > 0 ? cachedExampleItems : [{ targetText: String(cached.example_target || '').trim() }]
      const cachedSenseItemsRaw = sanitizeSenseItems(parseJsonListField(cached.meaning_items_json))
      const normalizedCachedSensesPreview = normalizeSensesForDictionary(cachedSenseItemsRaw)

      /**
       * Cache cũ thiếu dữ liệu nâng cao (senses + gloss): xảy ra khi:
       * 1) Cache row được tạo TRƯỚC migration `20260225101500_add_structured_word_fields.sql`
       *    (cột `meaning_items_json` chưa tồn tại lúc INSERT → giờ là NULL).
       * 2) AI ở lần save trước đó trả về senses không có `gloss` đầy đủ (prompt cũ).
       *
       * Cả 2 trường hợp đều khiến UI thiếu "Giải nghĩa" sau cache hit. Bypass cache → AI sinh
       * lại đầy đủ → upsert DB row → mọi user sau lookup từ này đều có gloss.
       *
       * Cost: 1 user duy nhất tốn ~22₫ AI để "tự chữa" cache cho mọi user kế tiếp.
       */
      const cachedSensesEmpty = normalizedCachedSensesPreview.length === 0
      const cachedSensesMissingGloss =
        normalizedCachedSensesPreview.length > 0 &&
        normalizedCachedSensesPreview.every((s) => !s.gloss || !s.gloss.trim())
      const cachedNeedsBackfill = cachedSensesEmpty || cachedSensesMissingGloss

      if (exampleItemsTargetTextLooksWrong(itemsToCheck, targetLanguage)) {
        console.info(`[WORD] cache-bypass word="${word}" (targetText is pinyin, need original script)`)
      } else if (cachedNeedsBackfill) {
        console.info(
          `[WORD] cache-bypass word="${word}" (${
            cachedSensesEmpty
              ? 'meaning_items_json empty (legacy row pre-migration)'
              : 'senses missing gloss'
          } — regenerating to backfill)`
        )
      } else {
        wordCacheStats.hit += 1
        void incrementWordCacheStatPg('word_hit')
        const nowTouch = new Date().toISOString()
        void touchVocabCacheUsagePg(cached.id, nowTouch)
        const normalizedCachedSenses = normalizedCachedSensesPreview
        const fallbackMeaning = formatMeaningWithWord(word, buildMeaningFromSenses(
          normalizedCachedSenses,
          String(cached.meaning || '').trim()
        ), locale)
        const fallbackExampleTarget = String(cached.example_target || '').trim() || word
        const fallbackExampleNative = String(cached.example_native || '').trim()
          || msg(locale, `Bạn vừa bấm từ "${word}".`, `You just tapped the word "${word}".`)
        const cachedSenseItems = normalizedCachedSenses.length > 0
          ? normalizedCachedSenses
          : (cachedExampleItems.length > 0
              ? cachedExampleItems.map((ex) => ({
                  gloss: '',
                  exampleTarget: String(ex.targetText || '').trim(),
                  exampleNative: String(ex.nativeText || '').trim(),
                  examplePinyin: String(ex.targetPinyin || '').trim(),
                }))
              : fallbackExampleTarget && fallbackExampleNative
                ? [{ gloss: '', exampleTarget: fallbackExampleTarget, exampleNative: fallbackExampleNative, examplePinyin: '' }]
                : [])
        const [withReadings] = await fillSharedSentenceReadings([{
          targetLanguage,
          senses: cachedSenseItems,
          exampleItems: cachedExampleItems,
        }])
        const senses = withReadings?.senses || cachedSenseItems
        const exampleItems = withReadings?.exampleItems || cachedExampleItems
        if (withReadings?.readingsChanged) {
          void updateVocabReadingJsonByLookupPg({
            normalizedWord,
            normalizedTargetLanguage: normalizedTarget,
            normalizedNativeLanguage: normalizedNative,
            meaningItemsJson: JSON.stringify(senses),
            exampleItemsJson: JSON.stringify(exampleItems),
            updatedAtIso: nowTouch,
          })
        }
        const readingCode = readingLanguageCode(targetLanguage)
        void storeSentenceReadingsIfMissing(readingCode, [
          ...senses.map((sense) => ({ text: sense.exampleTarget, reading: String(sense.examplePinyin || '') })),
          ...exampleItems.map((example) => ({ text: example.targetText, reading: String(example.targetPinyin || '') })),
        ])
        console.info(`[WORD] cache-hit word="${word}"`)
        logWordCacheStats(word)
        return NextResponse.json({
        partOfSpeech: String(cached.part_of_speech || '').trim(),
        meaning: fallbackMeaning,
        pronunciation: String(cached.pronunciation || '').trim() || word,
        exampleTarget: fallbackExampleTarget,
        exampleNative: fallbackExampleNative,
        senses,
        meaningItems: [],
        exampleItems: exampleItems.length > 0
          ? exampleItems
          : [{ targetText: fallbackExampleTarget, nativeText: fallbackExampleNative }],
        pronunciationAudioUrl: String(cached.pronunciation_audio_url || '').trim(),
        usageLevel: normalizeUsageLevel(cached.usage_level),
        importanceScore: normalizeImportanceScore(cached.importance_score),
        contextSensitive: normalizeContextSensitive(cached.is_context_sensitive),
        cached: true,
      })
      }
    }
    wordCacheStats.miss += 1
    void incrementWordCacheStatPg('word_miss')
    console.info(`[WORD] cache-miss word="${word}"`)

    const apiKey = process.env.GOOGLE_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: msg(locale, 'Thiếu GOOGLE_API_KEY.', 'Missing GOOGLE_API_KEY.') }, { status: 500 })
    }

    const prompt = `Bạn là giáo viên ngôn ngữ.
Hãy giải thích từ "${word}" trong ngữ cảnh câu: "${contextSentence || '(không có ngữ cảnh)'}".
Ngôn ngữ mục tiêu (TARGET): ${targetLanguage}.
Ngôn ngữ mẹ đẻ của học sinh (NATIVE): ${nativeLanguage}.

⚠ KHÓA NGÔN NGỮ TUYỆT ĐỐI:
- Mọi nội dung dịch nghĩa / giải thích PHẢI bằng ${nativeLanguage}, KHÔNG bằng tiếng Anh trừ khi nativeLanguage = "English".
- Mọi nội dung "exampleTarget" PHẢI bằng ${targetLanguage}, KHÔNG bằng tiếng Anh trừ khi targetLanguage = "English".
- TUYỆT ĐỐI cấm chèn ngôn ngữ thứ ba ngoài cặp ${targetLanguage} + ${nativeLanguage}.

Yêu cầu:
1) meaning: viết bằng ${nativeLanguage}, kiểu từ điển ngắn gọn nhưng đủ ý để học.
   - Bắt buộc mở đầu theo format: "${word}: ..." (ví dụ: "seafood: là hải sản, động vật biển dùng làm thức ăn.").
   - Ưu tiên nghĩa phổ biến trước, sau đó có thể thêm 1 ý mở rộng ngắn.
   - Tuyệt đối KHÔNG nhắc, trích dẫn, hoặc suy diễn từ câu ngữ cảnh hiện tại "${contextSentence || '(không có ngữ cảnh)'}" trong meaning.
   - Không tạo bất kỳ mục nào dạng "Trong câu hiện tại..." hoặc "Trong câu này...".
   - Văn phong tự nhiên, không lan man; dài khoảng 1-2 câu ngắn.
2) senses: mảng 3-5 mục, mỗi mục **BẮT BUỘC** đủ 3 trường:
   - **gloss (BẮT BUỘC, KHÔNG được rỗng)**: 1 cụm 3-15 chữ ${nativeLanguage} mô tả nghĩa của mục đó (vd "Việc đặt trước chỗ hoặc dịch vụ", "Sự dè dặt, e ngại"). KHÔNG được để trống — nếu thiếu, cả mục bị bỏ.
   - Ưu tiên senses[0] là nghĩa trực tiếp dễ hiểu nhất (ví dụ seafood → "hải sản, động vật biển").
   - exampleTarget (BẮT BUỘC): ví dụ ngắn ở ngôn ngữ mục tiêu, độc lập với câu ngữ cảnh.
   - exampleNative (BẮT BUỘC): bản dịch ví dụ sang ${nativeLanguage}.
   - examplePinyin: pinyin hoặc romaji của exampleTarget, mỗi tiếng cách nhau bằng dấu cách. Ví dụ tiếng Trung: dēng jī kǒu.
3) pronunciation: phiên âm dễ đọc. Nếu ngôn ngữ là tiếng Trung thì dùng pinyin có dấu; tiếng Nhật dùng romaji; tiếng Hàn dùng romanization; tiếng Thái dùng RTGS; tiếng Hindi dùng IAST.
4) partOfSpeech: loại từ ngắn gọn (noun/verb/adj/adv/...).
5) exampleItems: mảng 2-3 ví dụ. QUAN TRỌNG:
   - targetText: PHẢI là chữ gốc (zh=汉字, ja=かな/漢字, ko=한글, th=อักษรไทย, hi=देवनागरी). KHÔNG được dùng pinyin/romaji/romanization cho targetText.
   - targetPinyin: phiên âm Latin (zh=pinyin, ja=romaji, ko=romanization, th=RTGS, hi=IAST).
   - nativeText: bản dịch sang ${nativeLanguage}.
6) exampleTarget: lấy từ exampleItems[0].targetText.
7) exampleNative: lấy từ exampleItems[0].nativeText.
8) usageLevel: mức độ dùng trong giao tiếp hằng ngày, chỉ nhận một trong: "high", "medium", "low".
9) importanceScore: điểm ưu tiên học từ 0-100 (cao = nên học sớm).
10) contextSensitive: true nếu nghĩa thay đổi nhiều theo ngữ cảnh, false nếu nghĩa khá ổn định.

Trả về JSON hợp lệ, không markdown:
{
  "partOfSpeech": "...",
  "meaning": "...",
  "senses": [{"gloss":"...","exampleTarget":"...","exampleNative":"...","examplePinyin":"dēng jī kǒu"}],
  "pronunciation": "...",
  "exampleItems": [{"targetText":"汉字/かな/한글","targetPinyin":"pinyin/romaji","nativeText":"..."}],
  "exampleTarget": "...",
  "exampleNative": "...",
  "usageLevel": "high|medium|low",
  "importanceScore": 0,
  "contextSensitive": false
}`

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel(GEMINI_25_FLASH_NO_THINKING)
    const result = await model.generateContent(prompt)
    trackEnglishCoachGeminiResult(
      result,
      GEMINI_25_FLASH_NO_THINKING.model,
      EnglishCoachApiFeature.word,
      null,
      coachCtx
    )
    const text = result.response.text()?.trim() || ''
    const parsed = safeParse(text)

    if (!parsed) {
      logWordCacheStats(word)
      return NextResponse.json({
        partOfSpeech: '',
        meaning: msg(
          locale,
          `Nghĩa phổ biến của "${word}" đang được cập nhật. Hãy thử lại sau vài giây.`,
          `The common meaning of "${word}" is being updated. Please try again in a few seconds.`
        ),
        pronunciation: word,
        exampleTarget: `I use "${word}" in a sentence.`,
        exampleNative: msg(locale, `Ví dụ dùng từ "${word}" trong câu.`, `An example using "${word}" in a sentence.`),
        senses: [],
        meaningItems: [],
        exampleItems: [
          {
            targetText: `I use "${word}" in a sentence.`,
            nativeText: msg(locale, `Ví dụ dùng từ "${word}" trong câu.`, `An example using "${word}" in a sentence.`),
          },
        ],
        usageLevel: 'medium',
        importanceScore: 50,
        contextSensitive: true,
        cached: false,
      })
    }

    const normalizedExampleItems = sanitizeExampleItems(parsed.exampleItems)
    const normalizedSenses = normalizeSensesForDictionary(sanitizeSenseItems(parsed.senses))
    const senseExamples = normalizedSenses
      .map((s) => ({
        targetText: String(s.exampleTarget || '').trim(),
        targetPinyin: String(s.examplePinyin || '').trim(),
        nativeText: String(s.exampleNative || '').trim(),
      }))
      .filter((s) => s.targetText && s.nativeText)
    const primaryExample = normalizedExampleItems[0] || null
    const completed: WordResult = {
      partOfSpeech: parsed.partOfSpeech || '',
      meaning: formatMeaningWithWord(word, buildMeaningFromSenses(normalizedSenses, parsed.meaning), locale),
      pronunciation: parsed.pronunciation || word,
      exampleTarget: primaryExample?.targetText || parsed.exampleTarget || `I use "${word}" in a sentence.`,
      exampleNative: primaryExample?.nativeText
        || parsed.exampleNative
        || msg(locale, `Ví dụ dùng từ "${word}" trong câu.`, `An example using "${word}" in a sentence.`),
      senses: normalizedSenses,
      meaningItems: [],
      exampleItems: normalizedExampleItems.length > 0
        ? normalizedExampleItems
        : senseExamples.length > 0
          ? senseExamples
        : [{
            targetText: parsed.exampleTarget || `I use "${word}" in a sentence.`,
            nativeText: parsed.exampleNative || msg(locale, `Ví dụ dùng từ "${word}" trong câu.`, `An example using "${word}" in a sentence.`),
          }],
      usageLevel: 'medium',
      importanceScore: 50,
      contextSensitive: true,
    }
    const readingCode = readingLanguageCode(targetLanguage)
    const synced = syncCoachReadings(readingCode, completed.senses, completed.exampleItems)
    completed.senses = synced.senses
    completed.exampleItems = synced.examples

    const nowIso = new Date().toISOString()
    const upsertRes = await upsertVocabCacheFromWordRoutePg({
      word,
      normalizedWord,
      targetLanguage,
      normalizedTargetLanguage: normalizedTarget,
      nativeLanguage,
      normalizedNativeLanguage: normalizedNative,
      contextHash: contextHash || null,
      partOfSpeech: completed.partOfSpeech || null,
      meaning: normalizeMeaningOutput(completed.meaning),
      pronunciation: completed.pronunciation || null,
      exampleTarget: completed.exampleTarget || null,
      exampleNative: completed.exampleNative || null,
      meaningItemsJson: JSON.stringify(completed.senses),
      exampleItemsJson: JSON.stringify(completed.exampleItems),
      usageLevel: completed.usageLevel,
      importanceScore: completed.importanceScore,
      isContextSensitive: completed.contextSensitive,
      sourceModel: 'gemini-2.5-flash',
      nowIso,
    })
    if (!upsertRes.ok) {
      return NextResponse.json({ error: upsertRes.message || 'Không lưu được từ vào cache.' }, { status: 500 })
    }
    void storeSentenceReadingsIfMissing(readingCode, [
      ...completed.senses.map((sense) => ({ text: sense.exampleTarget, reading: String(sense.examplePinyin || '') })),
      ...completed.exampleItems.map((example) => ({ text: example.targetText, reading: String(example.targetPinyin || '') })),
    ])
    logWordCacheStats(word)

    return NextResponse.json({
      ...completed,
      cached: false,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Lỗi không xác định.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

