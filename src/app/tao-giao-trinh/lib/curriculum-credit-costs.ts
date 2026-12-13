/**
 * Giá credits hiển thị trên UI luồng giáo trình / phiếu.
 * Khi bật trừ credit phía server, giữ khớp các giá trị này.
 *
 * ── Quy tắc chung (DB trước, AI sau) ──
 * - Có thể phục vụ từ DB / dữ liệu đã lưu → **không** gọi AI → **không** trừ credit.
 * - Phải gọi AI tạo mới → trừ credit theo mức dưới (server đã gắn spend: xem từng API).
 *
 * Đã gắn trừ server (có miễn phí lần đầu — xem `curriculum-ai-charge-policy`):
 * - `POST /api/curriculum-from-image` ba bộ SGK: 1 credit khi ghi đè / vượt 2 bài mới/ngày
 * - tạo theo chủ đề và sách khác NXB: 1 credit khi không khớp bài đã lưu. Khớp cache thì mở, không trừ, không ăn suất miễn phí trong ngày.
 * - slide theo tiết của ba bộ SGK: 0.5 credit khi tạo lại (lần đầu miễn phí, lần sau dùng cache). Chủ đề và sách khác NXB: lần đầu cũng 0.5 credit.
 * - infographic theo ba bộ SGK: GPT medium 1 credit, high 2 credit khi tạo lại (lần đầu miễn phí). Chủ đề và sách khác NXB: lần đầu cũng trừ đúng giá đó.
 * - tạo từng câu theo ba bộ SGK: 10 trắc nghiệm + 10 tự luận đầu miễn phí, câu thêm 0,2 credit. Bộ tạo ngầm nằm trong suất này. Chủ đề và sách khác NXB: mỗi câu 0,2 credit, không miễn phí.
 * - tách ảnh SGK: một lần miễn phí trên mỗi giáo trình. Tách lại: 1 credit.
 * Chưa gắn spend: curriculum-from-paste, curriculum-edit-check, worksheet-edit-check,
 * worksheet-generate-*, các job phiếu khác — v.v.
 */
export const CURRICULUM_CREDIT_RULES = {
  fromImage: {
    api: 'POST /api/curriculum-from-image',
    chargeWhen: 'Sau khi tạo xong markdown + slide (cùng request); metadata có contentHash.',
  },
} as const

export const CURRICULUM_UI_CREDITS = {
  /** Theo sách: 1 credit khi ghi đè hoặc hết 2 bài miễn phí/ngày. Theo chủ đề: 1 credit khi không khớp cache. */
  createOrFromImage: 1,
  /** Tách lại phiếu từ ảnh SGK. Lần đầu trên giáo trình thì miễn phí. */
  sgkExtractJob: 1,
  /** Mỗi câu trắc nghiệm / tự luận sau 10 câu miễn phí của loại đó trên giáo trình. */
  worksheetQuestion: 0.2,
  /** So sánh 2 AI trước khi áp dụng sửa đoạn (Sửa giáo trình) */
  curriculumEditApply: 1,
  /** Sửa phiếu không trừ credit. Người sửa dùng ngay bản của mình; bản chung đổi sau 7 xác nhận. */
  worksheetEditCheck: 0,
  worksheetEditSave: 0,
  /** Kiểm tra AI cho đề xuất sửa/bổ sung slide (nút "Kiểm tra AI"). */
  slideProposalAICheck: 0.5,
  /** Tạo câu trắc nghiệm trên slide (GV) */
  slideGenerateQuiz: 0.2,
  /** Tạo slide theo 1 tiết (chỉ khi tiết đó chưa có cache) */
  lessonSlideGenerate: 0.5,
  /** Infographic giáo trình, mức mặc định GPT medium. High là 2. POST /api/curriculum-slide-infographic */
  slideInfographic2K: 1,
  /** Tạo lại lộ trình ôn tập tương tác / bộ câu hỏi game cho tiết học (lần đầu tự động miễn phí). */
  learningPathRegenerate: 0.5,
  /** Sinh lại 1 bước trong lộ trình ôn tập bằng AI (giáo viên chủ động tạo lại). */
  learningPathRegenerateStep: 0.2,
} as const

export function formatCurriculumCredits(n: number): string {
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 2 })
}
