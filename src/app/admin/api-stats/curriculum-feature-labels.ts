import { CurriculumApiFeature } from '@/lib/curriculum-api-usage'

/** Nhãn mô tả bước xử lý (admin — báo cáo giáo trình). */
export const CURRICULUM_API_STATS_FEATURE_LABELS: Record<string, string> = {
  [CurriculumApiFeature.fromImage]: 'Tạo giáo trình từ ảnh SGK (vision Pro)',
  [CurriculumApiFeature.slidesFromMarkdown]: 'Sinh slide từ markdown giáo trình (Flash)',
  [CurriculumApiFeature.fromPaste]: 'Tạo giáo trình từ nội dung dán (+ ảnh nếu có)',
  [CurriculumApiFeature.lessonSlidesGenerate]: 'Sinh slide theo từng tiết (Gemini Flash)',
  [CurriculumApiFeature.editCheckFull]: 'Kiểm tra sửa giáo trình — toàn bài (2× Flash)',
  [CurriculumApiFeature.editCheckRegion]: 'Kiểm tra sửa giáo trình — vùng so sánh (2× Flash)',
  [CurriculumApiFeature.createFromForm]: 'Tạo giáo trình từ form (chủ đề / SGK, Pro)',
  [CurriculumApiFeature.lessonTopicsExtract]: 'Trích chủ đề bài học (lesson_topics, Flash)',
  [CurriculumApiFeature.topicRerank]: 'Xếp hạng lại chủ đề trùng (topic rerank, Flash)',
  [CurriculumApiFeature.slideProposalVerify]: 'Duyệt đề xuất sửa slide (Pro)',
  [CurriculumApiFeature.isbnFromImage]: 'ISBN từ ảnh bìa (vision)',
  'curriculum-slide-infographic': 'Infographic cho slide giáo trình',
  'curriculum-slide-deepseek-verify': 'Duyệt sửa slide — DeepSeek (song song Pro)',
  'curriculum-from-image-openai-fallback': 'Tạo giáo trình từ ảnh — fallback OpenAI',
  'curriculum-english-tts-openai': 'Đọc câu tiếng Anh trên slide (OpenAI TTS)',
  'curriculum-english-tts-gemini': 'Đọc câu tiếng Anh trên slide (Gemini TTS)',
  'curriculum-bilingual-slides-generate': 'Chuyển slide sang Song ngữ Việt–Anh (Mức 2, Flash)',
}

export function buildCurriculumFeatureLabelsForLogs(features: Iterable<string>): Record<string, string> {
  const out: Record<string, string> = { ...CURRICULUM_API_STATS_FEATURE_LABELS }
  for (const f of features) {
    if (!out[f]) out[f] = f.replace(/^curriculum-/, '').replace(/-/g, ' ')
  }
  return out
}
