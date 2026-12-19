import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { getUserForAction } from '@/lib/auth'
import { GEMINI_25_FLASH_NO_THINKING } from '@/lib/gemini-config'
import { bindCurriculumApiCost, trackFromUsageMetadata } from '@/lib/track-ai-usage'
import { isEnglishCurriculumSubject } from '@/lib/english-coach/standard-english-voices'
import {
  BILINGUAL_VARIANT_CODE,
  mergeBilingualTextIntoSlides,
  normalizeStoredVariantSlides,
  protectSlideSpecialTokens,
  restoreSlideSpecialTokens,
  type BilingualSlideTextOutput,
  type ProtectedTextBundle,
  type SlideTextInput,
} from '@/app/tao-giao-trinh/lib/slide-bilingual-variant'
import {
  computeSlidesTextSourceHash,
  fetchCurriculumSlideVariantPg,
  isValidCurriculumUuid,
  touchCurriculumSlideVariantUsagePg,
  upsertCurriculumSlideVariantPg,
} from '@/lib/db/curriculum-slide-variants-pg'
import { isPgConfigured } from '@/lib/db/pool'

type Payload = {
  curriculumId?: string | null
  lessonNo?: number
  subjectId?: string | null
  gradeLevelId?: string | null
  topic?: string | null
  slides?: SlideTextInput[]
}

type MaskedSlideEntry = {
  index: number
  title: string
  titleTokens: ProtectedTextBundle['tokens']
  blocks?: Array<{
    header: string
    headerTokens: ProtectedTextBundle['tokens']
    content: string
    contentTokens: ProtectedTextBundle['tokens']
  }>
  content?: string
  contentTokens?: ProtectedTextBundle['tokens']
}

const SLIDE_BATCH_SIZE = 5
const BILINGUAL_FEATURE = 'curriculum-bilingual-slides-generate'

function safeParseJsonArray(raw: string): BilingualSlideTextOutput[] | null {
  const cleaned = String(raw || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()

  const extractFromObj = (parsed: unknown): BilingualSlideTextOutput[] | null => {
    if (Array.isArray(parsed)) return parsed as BilingualSlideTextOutput[]
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { slides?: unknown }).slides)) {
      return (parsed as { slides: BilingualSlideTextOutput[] }).slides
    }
    return null
  }

  try {
    return extractFromObj(JSON.parse(cleaned))
  } catch {
    const startObj = cleaned.indexOf('{')
    const endObj = cleaned.lastIndexOf('}')
    if (startObj >= 0 && endObj > startObj) {
      try {
        const res = extractFromObj(JSON.parse(cleaned.slice(startObj, endObj + 1)))
        if (res) return res
      } catch {
        /* ignore */
      }
    }
    const startArr = cleaned.indexOf('[')
    const endArr = cleaned.lastIndexOf(']')
    if (startArr >= 0 && endArr > startArr) {
      try {
        const res = extractFromObj(JSON.parse(cleaned.slice(startArr, endArr + 1)))
        if (res) return res
      } catch {
        /* ignore */
      }
    }
    return null
  }
}

function buildMaskedEntries(slides: SlideTextInput[]): MaskedSlideEntry[] {
  return slides.map((s, index) => {
    const titleBundle = protectSlideSpecialTokens(String(s.title ?? ''))
    const hasBlocks = Array.isArray(s.blocks) && s.blocks.length > 0
    if (hasBlocks) {
      return {
        index,
        title: titleBundle.masked,
        titleTokens: titleBundle.tokens,
        blocks: s.blocks!.map((b) => {
          const hb = protectSlideSpecialTokens(String(b.header ?? ''))
          const cb = protectSlideSpecialTokens(String(b.content ?? ''))
          return {
            header: hb.masked,
            headerTokens: hb.tokens,
            content: cb.masked,
            contentTokens: cb.tokens,
          }
        }),
      }
    }
    const contentBundle = protectSlideSpecialTokens(String(s.content ?? ''))
    return {
      index,
      title: titleBundle.masked,
      titleTokens: titleBundle.tokens,
      content: contentBundle.masked,
      contentTokens: contentBundle.tokens,
    }
  })
}

async function generateBilingualBatch(params: {
  genAI: GoogleGenerativeAI
  batch: MaskedSlideEntry[]
  subjectId: string
  isEnglishSubject: boolean
  gradeLevelId: string
  topic: string
  userId: string | null
  curriculumId: string | null
}): Promise<BilingualSlideTextOutput[]> {
  const inputPayload = params.batch.map((entry) => ({
    title: entry.title,
    ...(entry.blocks
      ? {
          blocks: entry.blocks.map((b) => ({
            header: b.header,
            content: b.content,
          })),
        }
      : { content: entry.content ?? '' }),
  }))

  const prompt = params.isEnglishSubject
    ? `Bạn là chuyên gia sư phạm tiếng Anh cho học sinh Việt Nam (chuẩn tiếng Anh Anh-Anh — British English en-GB).
Nhiệm vụ: Bổ sung **PHỤ ĐỀ TIẾNG VIỆT** cho các slide giáo trình Tiếng Anh dưới đây ở chế độ **SONG NGỮ ANH–VIỆT**, trong đó **TIẾNG ANH (en-GB) luôn là NGÔN NGỮ CHÍNH đứng trước / ở dòng trên**, còn **TIẾNG VIỆT là PHỤ ĐỀ ngắn gọn đứng ngay sau / ở dòng dưới**.

Thông tin bài học:
- Môn học: ${params.subjectId || 'English'}
- Khối lớp: ${params.gradeLevelId || 'Phổ thông'}
- Chủ đề: ${params.topic || 'English Lesson'}

QUY TẮC BẮT BUỘC:
1) Giữ ĐÚNG số lượng slide (${params.batch.length}) và ĐÚNG số lượng blocks trong từng slide theo đúng thứ tự.
2) Với mỗi \`title\`: viết dạng \`English Title — Tiêu đề tiếng Việt\` (tiếng Anh đứng TRƯỚC, phụ đề tiếng Việt đứng SAU dấu \` — \`). Nếu tiêu đề đầu vào có tiếng Việt, hãy chuyển phần tiếng Anh chuẩn Anh-Anh lên TRƯỚC và đặt phụ đề tiếng Việt ở SAU.
3) Với mỗi \`blocks[i].header\`: viết dạng \`English Header — Tiêu đề mục tiếng Việt\` (ví dụ: \`Grammar Rule — Quy tắc ngữ pháp\`, \`Examples — Ví dụ\`, \`Vocabulary — Từ vựng\`, \`Practice — Luyện tập\`). Tiếng Anh BẮT BUỘC đứng TRƯỚC.
4) Với mỗi \`content\` (hoặc \`blocks[i].content\`):
   - Giữ nguyên hoặc chuẩn hóa câu tiếng Anh Anh-Anh (en-GB) ở DÒNG TRÊN (ngôn ngữ chính).
   - Ngay bên dưới MỖI dòng / gạch đầu dòng / quy tắc / câu ví dụ / hội thoại tiếng Anh, đặt bản **phụ đề tiếng Việt** ngắn gọn, tự nhiên, dễ hiểu ở DÒNG KẾ TIẾP (luân phiên 1 dòng Tiếng Anh ở trên, rồi 1 dòng phụ đề Tiếng Việt tương ứng ở ngay dưới, cách nhau bằng \`\\n\`).
   - Nếu slide đầu vào có dòng giải thích tiếng Việt mà chưa có câu tiếng Anh tương ứng, hãy viết câu tiếng Anh chuẩn Anh-Anh ở DÒNG TRÊN trước rồi đặt phụ đề tiếng Việt ở DÒNG DƯỚI để mọi cặp đều đồng nhất thứ tự Anh (chính) → Việt (phụ đề).
   - Không viết nhãn thừa kiểu "(Tiếng Việt: ...)" hay "(Dịch: ...)"; trình bày gọn gàng bằng markdown tối giản (chỉ dùng \`- \`, \`**in đậm**\`, xuống dòng).
5) BẢO TOÀN TUYỆT ĐỐI:
   - Giữ NGUYÊN VẸN mọi mã giữ chỗ dạng \`[[MATH_0]]\`, \`[[EMBED_0]]\`... không được xóa, đổi số, dịch hoặc thay đổi ký tự bên trong.
   - Không thay đổi phiên âm IPA, ký hiệu ngữ pháp, số liệu hay đáp án bài tập.
6) Chỉ trả về JSON hợp lệ theo đúng cấu trúc:
{
  "slides": [
    {
      "title": "English Title — Tiêu đề tiếng Việt",
      "blocks": [{ "header": "English Header — Tiêu đề mục", "content": "English line...\\nPhụ đề tiếng Việt..." }]
    }
  ]
}
(Nếu slide đầu vào chỉ có \`content\` mà không có \`blocks\`, trả về \`{ "title": "...", "content": "..." }\`.)

Dữ liệu slide đầu vào:
${JSON.stringify({ slides: inputPayload })}`
    : `Bạn là chuyên gia sư phạm CLIL (dạy học các môn học tích hợp tiếng Anh như ngôn ngữ thứ hai trong nhà trường Việt Nam).
Nhiệm vụ: Chuyển các slide bài giảng tiếng Việt dưới đây sang dạng **SONG NGỮ VIỆT–ANH ĐẦY ĐỦ (Mức 2)** dùng **tiếng Anh Anh-Anh (British English — en-GB)** chuẩn, tự nhiên, đúng thuật ngữ môn học và phù hợp trình độ học sinh để **cả thầy lẫn trò đều dễ hiểu, dễ dạy ngay trên lớp**.

Thông tin bài học:
- Môn học: ${params.subjectId || 'Phổ thông'}
- Khối lớp: ${params.gradeLevelId || 'Phổ thông'}
- Chủ đề: ${params.topic || 'Bài giảng'}

QUY TẮC BẮT BUỘC:
1) Giữ ĐÚNG số lượng slide (${params.batch.length}) và ĐÚNG số lượng blocks trong từng slide theo đúng thứ tự.
2) Với mỗi \`title\`: viết dạng \`Tiêu đề tiếng Việt — English Title\`.
3) Với mỗi \`blocks[i].header\`: viết dạng \`Tiêu đề mục — English Header\`.
4) Với mỗi \`content\` (hoặc \`blocks[i].content\`):
   - Giữ nguyên ý nghĩa kiến thức tiếng Việt gốc rõ ràng, dễ hiểu cho học sinh Việt Nam.
   - Với MỖI dòng / gạch đầu dòng / định nghĩa / bài tập / ví dụ tiếng Việt, đặt bản dịch tiếng Anh Anh-Anh (British English) tương ứng ngay ở dòng kế tiếp (hoặc ngay sau bằng dấu gạch đầu dòng/dòng riêng), sao cho thầy và trò đọc song song cực kỳ dễ hiểu và học sinh có thể bấm nghe từng câu tiếng Anh hoặc bấm từng từ tiếng Anh để tra nghĩa.
   - Dùng thuật ngữ học thuật chính xác theo môn học (ví dụ Toán: right triangle, hypotenuse, quadratic equation; Vật lý: velocity, refraction; Sinh học: photosynthesis...), câu văn ngắn gọn, rõ ràng, phù hợp lứa tuổi lớp ${params.gradeLevelId || 'học sinh'}.
   - Không viết chú thích thừa kiểu "(Tiếng Anh: ...)" quá dài dòng; trình bày gọn gàng bằng markdown tối giản (chỉ dùng \`- \`, \`**in đậm**\`, xuống dòng).
5) BẢO TOÀN TUYỆT ĐỐI:
   - Giữ NGUYÊN VẸN mọi mã giữ chỗ dạng \`[[MATH_0]]\`, \`[[EMBED_0]]\`... không được xóa, đổi số, dịch hoặc thay đổi ký tự bên trong.
   - Không thay đổi số liệu, đơn vị đo, ký hiệu hóa học, tên biến toán học, tên riêng Việt Nam hoặc đáp án bài tập.
6) Chỉ trả về JSON hợp lệ theo đúng cấu trúc:
{
  "slides": [
    {
      "title": "...",
      "blocks": [{ "header": "...", "content": "..." }]
    }
  ]
}
(Nếu slide đầu vào chỉ có \`content\` mà không có \`blocks\`, trả về \`{ "title": "...", "content": "..." }\`.)

Dữ liệu slide đầu vào:
${JSON.stringify({ slides: inputPayload })}`

  const model = params.genAI.getGenerativeModel({
    ...GEMINI_25_FLASH_NO_THINKING,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.2,
    },
  })

  const result = await model.generateContent(prompt)
  void trackFromUsageMetadata(
    result.response.usageMetadata,
    GEMINI_25_FLASH_NO_THINKING.model,
    BILINGUAL_FEATURE,
    params.userId
  )

  const text = result.response.text()?.trim() || ''
  const parsed = safeParseJsonArray(text)

  return params.batch.map((entry, idx) => {
    const out = parsed?.[idx]
    const title = restoreSlideSpecialTokens(
      typeof out?.title === 'string' && out.title.trim() ? out.title : entry.title,
      entry.titleTokens
    )
    if (entry.blocks) {
      const blocks = entry.blocks.map((b, bi) => {
        const ob = out?.blocks?.[bi]
        return {
          header: restoreSlideSpecialTokens(
            typeof ob?.header === 'string' && ob.header.trim() ? ob.header : b.header,
            b.headerTokens
          ),
          content: restoreSlideSpecialTokens(
            typeof ob?.content === 'string' && ob.content.trim() ? ob.content : b.content,
            b.contentTokens
          ),
        }
      })
      return { title, blocks }
    }
    const content = restoreSlideSpecialTokens(
      typeof out?.content === 'string' && out.content.trim() ? out.content : entry.content ?? '',
      entry.contentTokens ?? []
    )
    return { title, content }
  })
}

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as Payload
    const rawSlides = Array.isArray(payload.slides) ? payload.slides : []
    if (rawSlides.length === 0) {
      return NextResponse.json({ error: 'Không có nội dung slide để chuyển Song ngữ.' }, { status: 400 })
    }

    const subjectId = String(payload.subjectId ?? '').trim()
    const isEnglishSubject = isEnglishCurriculumSubject(subjectId)

    const curriculumId = isValidCurriculumUuid(payload.curriculumId) ? payload.curriculumId.trim() : null
    if (curriculumId) bindCurriculumApiCost(curriculumId)
    const lessonNo = Math.max(1, Math.floor(Number(payload.lessonNo) || 1))
    const gradeLevelId = String(payload.gradeLevelId ?? '').trim()
    const topic = String(payload.topic ?? '').trim()
    const sourceHash = computeSlidesTextSourceHash(rawSlides, isEnglishSubject ? 'en-vi' : undefined)

    // 1) Đọc cache dùng chung từ DB trước — giáo viên & học sinh sau dùng ngay, 0đ AI.
    if (curriculumId && isPgConfigured()) {
      const cachedRow = await fetchCurriculumSlideVariantPg({
        curriculumId,
        lessonNo,
        variantCode: BILINGUAL_VARIANT_CODE,
        sourceHash,
      })
      if (cachedRow) {
        const storedTextSlides = normalizeStoredVariantSlides(cachedRow.slides_json)
        if (storedTextSlides.length === rawSlides.length) {
          void touchCurriculumSlideVariantUsagePg(cachedRow.id)
          const merged = mergeBilingualTextIntoSlides(rawSlides, storedTextSlides)
          return NextResponse.json({
            slides: merged,
            cached: true,
            persisted: true,
            sourceHash,
            variantCode: BILINGUAL_VARIANT_CODE,
          })
        }
      }
    }

    const apiKey = process.env.GOOGLE_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'Thiếu GOOGLE_API_KEY trên máy chủ.' }, { status: 500 })
    }

    const auth = await getUserForAction('Vui lòng đăng nhập để tạo slide song ngữ.')
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: 401 })
    }
    const userId = auth.user.id
    const genAI = new GoogleGenerativeAI(apiKey)

    const maskedEntries = buildMaskedEntries(rawSlides)
    const batches: MaskedSlideEntry[][] = []
    for (let i = 0; i < maskedEntries.length; i += SLIDE_BATCH_SIZE) {
      batches.push(maskedEntries.slice(i, i + SLIDE_BATCH_SIZE))
    }

    // Chạy song song từng batch 5 slide để nhanh và tránh cắt JSON
    const batchResults = await Promise.all(
      batches.map((batch) =>
        generateBilingualBatch({
          genAI,
          batch,
          subjectId,
          isEnglishSubject,
          gradeLevelId,
          topic,
          userId,
          curriculumId,
        })
      )
    )
    const translatedTextSlides = batchResults.flat()
    const mergedSlides = mergeBilingualTextIntoSlides(rawSlides, translatedTextSlides)

    // 2) Luôn lưu DB cache dùng chung cho mọi giáo viên & học sinh sau này.
    let persisted = false
    if (curriculumId && isPgConfigured()) {
      const saved = await upsertCurriculumSlideVariantPg({
        curriculumId,
        lessonNo,
        variantCode: BILINGUAL_VARIANT_CODE,
        sourceHash,
        slidesJson: translatedTextSlides,
        sourceModel: GEMINI_25_FLASH_NO_THINKING.model,
        createdBy: userId,
      })
      persisted = saved.ok
      if (!saved.ok) {
        console.warn('[curriculum-bilingual-slides] failed to persist cache:', saved.message)
      }
    }

    return NextResponse.json({
      slides: mergedSlides,
      cached: false,
      persisted,
      sourceHash,
      variantCode: BILINGUAL_VARIANT_CODE,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Lỗi chuyển đổi Song ngữ Việt–Anh.'
    console.error('[curriculum-bilingual-slides]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
