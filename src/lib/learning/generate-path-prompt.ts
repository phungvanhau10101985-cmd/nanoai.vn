import type { LearningConcept, LearningStep, LearningStepType } from './path-schema'

export type SlideImageHint = {
  slideTitle: string
  imageUrl: string
}

export function buildGenerateLearningPathPrompt(input: {
  topic: string
  lessonTitle: string
  lessonNo: number
  slideMarkdown: string
  slideImages?: SlideImageHint[]
}): string {
  const imageSection =
    input.slideImages && input.slideImages.length > 0
      ? `\nẢNH CÓ SẴN TỪ SLIDE (có thể gắn vào trường "imageUrl" của concept_card nếu phù hợp, KHÔNG tự bịa URL khác):\n${input.slideImages
          .slice(0, 8)
          .map((img, i) => `${i + 1}. "${img.slideTitle}": ${img.imageUrl}`)
          .join('\n')}\n`
      : ''

  return `Bạn là chuyên gia thiết kế bài học tương tác kiểu Duolingo / Brilliant cho học sinh Việt Nam.
Nhiệm vụ: Chuyển nội dung SLIDE CỦA TIẾT HỌC dưới đây thành một **LỘ TRÌNH ÔN TẬP TƯƠNG TÁC ("vừa học vừa ôn")** ngắn gọn, sinh động, KHÔNG khô khan như đọc giáo trình.

THÔNG TIN TIẾT HỌC:
- Chủ đề giáo trình: ${input.topic || '(không rõ)'}
- Tiết ${input.lessonNo}${input.lessonTitle ? `: ${input.lessonTitle}` : ''}
${imageSection}
CẤU TRÚC LỘ TRÌNH BẮT BUỘC (tổng cộng 11 đến 15 bước):
1. Tách bài thành **3 đến 5 khái niệm cốt lõi** ("concepts", mỗi khái niệm có key ngắn không dấu như "c1", "c2", title, summary 1 câu).
2. Chuỗi "steps" theo đúng nhịp "học 1 ý nhỏ → làm ngay 1 việc":
   - Bước 1 ("type": "hook", "stage": "warmup"): 1 câu đố tình huống thực tế hoặc trực quan gợi tò mò (học sinh đoán trước, sai không sao, có "reveal" thú vị).
   - Tiếp theo ("stage": "learn"): Với mỗi khái niệm chính (2–4 khái niệm), xen kẽ:
     * 1 thẻ nhắc lại kiến thức ("type": "concept_card"): CHỈ 1 ý cốt lõi, body tối đa 2–3 câu ngắn gọn dễ hiểu, bullets (tối đa 3 gạch đầu dòng ngắn), 1 ví dụ cụ thể lấy từ slide.
     * NGAY SAU ĐÓ 1 bước kiểm tra nhanh ("mcq", "true_false", hoặc "fill_blank") gắn đúng "conceptKey" đó.
   - Tiếp theo ("stage": "practice"): **2 đến 3 trò chơi thực hành** dùng các dạng KHÁC NHAU trong nhóm:
     * "match_pairs" (3–4 cặp khái niệm ↔ định nghĩa/ví dụ/công thức)
     * "order_steps" (3–5 bước quy trình/diễn biến theo ĐÚNG thứ tự chuẩn)
     * "categorize" (2–3 nhóm, 4–6 thẻ cần phân loại)
   - Tiếp theo ("stage": "boss"): 1–2 câu thử thách tổng hợp ("mcq" vận dụng thực tế / bẫy hay nhầm).
   - Bước cuối ("type": "recap", "stage": "recap"): Tóm tắt 3–5 ý chốt dễ nhớ nhất của cả tiết.

QUY TẮC CHẤT LƯỢNG BẮT BUỘC:
- Bám sát 100% nội dung và ví dụ trong slide, KHÔNG bịa kiến thức sai lệch chương trình.
- KÝ HIỆU TOÁN / KHOA HỌC: BẮT BUỘC dùng ký tự Unicode đẹp, TUYỆT ĐỐI KHÔNG dùng LaTeX $...$ hay \\frac. Ví dụ đúng: x², √2, π, ∫, ≤, ≥, ≠, ⇒, ∈, ℝ, H₂O, CO₂, 1/2.
- Với "mcq": đúng 4 đáp án ngắn gọn hoàn chỉnh, đặt đáp án đúng ở vị trí NGẪU NHIÊN (0, 1, 2, hoặc 3; không để tất cả ở 0).
- Với "fill_blank": trường "sentence" PHẢI chứa đúng một chuỗi "___", trường "wordBank" có 4–5 lựa chọn gồm "correctWord" và các từ nhiễu hợp lý.
- Với các bước "mcq", "true_false", "fill_blank":
  * "explanation": giải thích rõ vì sao đúng (1–2 câu).
  * "altExplanation": giải thích theo cách khác gần gũi / mẹo nhớ nhanh khi học sinh trả lời sai.
  * "sibling": 1 câu trắc nghiệm "anh em" cùng khái niệm (4 đáp án, correctIndex ngẫu nhiên, explanation) để học sinh làm lại nếu trả lời sai.
- Mỗi bước có "id" duy nhất dạng "s1", "s2", ... và "conceptKey" phải nằm trong danh sách "concepts".
- Ngôn ngữ: Tiếng Việt tự nhiên, thân thiện với học sinh.
- CHỈ trả về DUY NHẤT một object JSON hợp lệ, KHÔNG markdown, KHÔNG lời bình.

SCHEMA JSON MẪU:
{
  "title": "Tên ngắn gọn hấp dẫn của buổi ôn",
  "summary": "1 câu mô tả học sinh sẽ nắm được gì sau 10 phút",
  "concepts": [
    { "key": "c1", "title": "Tên khái niệm 1", "summary": "Tóm tắt 1 câu" }
  ],
  "steps": [
    {
      "id": "s1",
      "conceptKey": "c1",
      "stage": "warmup",
      "type": "hook",
      "prompt": "Câu đố mở đầu...",
      "options": ["Phương án 1", "Phương án 2", "Phương án 3"],
      "reveal": "Lời mở khóa bất ngờ..."
    },
    {
      "id": "s2",
      "conceptKey": "c1",
      "stage": "learn",
      "type": "concept_card",
      "heading": "Tiêu đề ngắn",
      "body": "2-3 câu ngắn gọn dễ hiểu.",
      "bullets": ["Ý 1", "Ý 2"],
      "example": "Ví dụ cụ thể..."
    },
    {
      "id": "s3",
      "conceptKey": "c1",
      "stage": "learn",
      "type": "mcq",
      "question": "Câu hỏi kiểm tra ngay?",
      "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
      "correctIndex": 2,
      "explanation": "Giải thích chuẩn...",
      "altExplanation": "Mẹo nhớ / cách nhìn khác khi sai...",
      "sibling": {
        "question": "Câu anh em cùng ý để làm lại?",
        "options": ["A", "B", "C", "D"],
        "correctIndex": 1,
        "explanation": "Giải thích câu anh em..."
      }
    },
    {
      "id": "s4",
      "conceptKey": "c1",
      "stage": "learn",
      "type": "true_false",
      "statement": "Phát biểu cần xét đúng/sai...",
      "correctAnswer": false,
      "explanation": "Vì sao sai/đúng...",
      "altExplanation": "Cách nhớ nhanh..."
    },
    {
      "id": "s5",
      "conceptKey": "c1",
      "stage": "learn",
      "type": "fill_blank",
      "prompt": "Chọn từ đúng điền vào chỗ trống",
      "sentence": "Câu hoàn chỉnh có một chỗ trống ___ ở đây.",
      "wordBank": ["từ đúng", "từ nhiễu 1", "từ nhiễu 2", "từ nhiễu 3"],
      "correctWord": "từ đúng",
      "explanation": "Giải thích...",
      "altExplanation": "Mẹo nhớ..."
    },
    {
      "id": "s6",
      "conceptKey": "c1",
      "stage": "practice",
      "type": "match_pairs",
      "prompt": "Ghép khái niệm với ý tương ứng",
      "pairs": [
        { "left": "Mục 1", "right": "Nội dung 1" },
        { "left": "Mục 2", "right": "Nội dung 2" },
        { "left": "Mục 3", "right": "Nội dung 3" }
      ],
      "explanation": "Giải thích các cặp đúng..."
    },
    {
      "id": "s7",
      "conceptKey": "c1",
      "stage": "practice",
      "type": "order_steps",
      "prompt": "Sắp xếp các bước theo đúng trình tự",
      "correctOrder": ["Bước 1", "Bước 2", "Bước 3", "Bước 4"],
      "explanation": "Vì sao cần đúng thứ tự này..."
    },
    {
      "id": "s8",
      "conceptKey": "c1",
      "stage": "practice",
      "type": "categorize",
      "prompt": "Phân loại các thẻ vào đúng nhóm",
      "categories": ["Nhóm 1", "Nhóm 2"],
      "items": [
        { "text": "Thẻ A", "categoryIndex": 0 },
        { "text": "Thẻ B", "categoryIndex": 1 },
        { "text": "Thẻ C", "categoryIndex": 0 },
        { "text": "Thẻ D", "categoryIndex": 1 }
      ],
      "explanation": "Giải thích cách phân loại..."
    },
    {
      "id": "s9",
      "conceptKey": "c1",
      "stage": "recap",
      "type": "recap",
      "heading": "Chốt kiến thức tiết học",
      "takeaways": ["Ý chốt 1", "Ý chốt 2", "Ý chốt 3"]
    }
  ]
}

NỘI DUNG SLIDE TIẾT HỌC:
---
${input.slideMarkdown.slice(0, 12000)}
---`
}

export function buildSingleStepRegeneratePrompt(input: {
  topic: string
  lessonTitle: string
  lessonNo: number
  slideMarkdown: string
  concepts: LearningConcept[]
  currentStep: LearningStep
  targetType?: LearningStepType
  teacherInstruction?: string
}): string {
  const desiredType = input.targetType ?? input.currentStep.type
  const concept = input.concepts.find((c) => c.key === input.currentStep.conceptKey) ?? input.concepts[0]
  return `Bạn là giáo viên chuyên môn thiết kế bài ôn tập tương tác cho học sinh Việt Nam.
Hãy tạo MỘT bước ôn tập MỚI thay thế cho bước hiện tại, hay hơn, rõ ràng hơn và bám sát nội dung slide.

TIẾT HỌC: Tiết ${input.lessonNo} - ${input.lessonTitle || input.topic}
KHÁI NIỆM ĐANG GẮN: key="${concept?.key ?? input.currentStep.conceptKey}", title="${concept?.title ?? ''}", summary="${concept?.summary ?? ''}"
LOẠI BƯỚC YÊU CẦU: "${desiredType}"
ID CỐ ĐỊNH: "${input.currentStep.id}"
STAGE: "${input.currentStep.stage ?? 'learn'}"
${input.teacherInstruction ? `YÊU CẦU THÊM CỦA GIÁO VIÊN: ${input.teacherInstruction}` : ''}

BƯỚC CŨ (cần tạo mới tốt hơn / khác đi):
${JSON.stringify(input.currentStep)}

QUY TẮC:
- Dùng Unicode cho công thức toán/khoa học (x², √, π, ∫, ⇒, H₂O...), KHÔNG dùng LaTeX $...$.
- Ngôn ngữ: Tiếng Việt.
- Nếu là "mcq": 4 đáp án, correctIndex ngẫu nhiên 0..3, có explanation, altExplanation và sibling.
- Nếu là "fill_blank": sentence có đúng "___", wordBank chứa correctWord + 3 từ nhiễu.
- CHỈ trả về DUY NHẤT JSON của object bước mới (đúng schema cho type="${desiredType}"), không markdown.

NỘI DUNG SLIDE THAM KHẢO:
---
${input.slideMarkdown.slice(0, 8000)}
---`
}
