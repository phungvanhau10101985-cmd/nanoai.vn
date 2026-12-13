import type { TeacherGender } from '@/lib/lop/teacher-public-name'

export type StandardEnglishVoiceName = 'Orus' | 'Kore'
export type StandardEnglishOpenAiVoice = 'onyx' | 'nova'

export type StandardEnglishVoiceProfile = {
  gender: TeacherGender
  voiceName: StandardEnglishVoiceName
  openAiVoice: StandardEnglishOpenAiVoice
  locale: 'en-GB'
  delivery: 'model'
  targetLanguage: 'English'
}

/** Chuẩn tiếng Anh Anh-Anh (en-GB) dùng chung giữa Slide giáo trình & Học ngoại ngữ. */
export const STANDARD_ENGLISH_LOCALE = 'en-GB' as const
export const STANDARD_ENGLISH_DELIVERY = 'model' as const

/**
 * Một giọng nam duy nhất cho giáo viên nam, một giọng nữ duy nhất cho giáo viên nữ.
 * Khóa cứng cặp voiceName + locale + delivery để tối đa tỷ lệ hit cache `language_coach_tts_cache`.
 */
export const STANDARD_ENGLISH_VOICE_BY_GENDER: Record<TeacherGender, StandardEnglishVoiceProfile> = {
  male: {
    gender: 'male',
    voiceName: 'Orus',
    openAiVoice: 'onyx',
    locale: STANDARD_ENGLISH_LOCALE,
    delivery: STANDARD_ENGLISH_DELIVERY,
    targetLanguage: 'English',
  },
  female: {
    gender: 'female',
    voiceName: 'Kore',
    openAiVoice: 'nova',
    locale: STANDARD_ENGLISH_LOCALE,
    delivery: STANDARD_ENGLISH_DELIVERY,
    targetLanguage: 'English',
  },
}

export function resolveStandardEnglishVoice(gender: TeacherGender): StandardEnglishVoiceProfile {
  return STANDARD_ENGLISH_VOICE_BY_GENDER[gender]
}

export function isEnglishCurriculumSubject(subjectId?: string | null): boolean {
  const normalized = String(subjectId ?? '').trim().toLowerCase()
  if (!normalized) return false
  return (
    normalized === 'tieng-anh' ||
    normalized === 'english' ||
    normalized === 'en' ||
    normalized === 'tiếng anh' ||
    normalized.startsWith('tieng-anh-') ||
    normalized.includes('tieng-anh') ||
    normalized.includes('tiếng anh') ||
    normalized.includes('english')
  )
}
