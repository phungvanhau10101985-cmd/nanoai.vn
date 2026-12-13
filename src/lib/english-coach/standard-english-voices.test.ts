import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isEnglishCurriculumSubject,
  resolveStandardEnglishVoice,
  STANDARD_ENGLISH_DELIVERY,
  STANDARD_ENGLISH_LOCALE,
} from './standard-english-voices'
import { buildTtsCacheKey } from './tts-cache-key'

test('một giọng nam Anh-Anh duy nhất cho nam, một giọng nữ Anh-Anh duy nhất cho nữ', () => {
  const male = resolveStandardEnglishVoice('male')
  const female = resolveStandardEnglishVoice('female')

  assert.equal(male.voiceName, 'Orus')
  assert.equal(male.openAiVoice, 'onyx')
  assert.equal(male.locale, 'en-GB')
  assert.equal(male.delivery, 'model')

  assert.equal(female.voiceName, 'Kore')
  assert.equal(female.openAiVoice, 'nova')
  assert.equal(female.locale, 'en-GB')
  assert.equal(female.delivery, 'model')
  assert.equal(STANDARD_ENGLISH_LOCALE, 'en-GB')
  assert.equal(STANDARD_ENGLISH_DELIVERY, 'model')
})

test('khóa cache TTS tách riêng giọng nam/nữ và khớp chuẩn hóa câu giữa slide & học ngoại ngữ', () => {
  const male = resolveStandardEnglishVoice('male')
  const female = resolveStandardEnglishVoice('female')

  const kMale1 = buildTtsCacheKey({
    text: 'She goes to school every morning.',
    voiceName: male.voiceName,
    locale: male.locale,
    delivery: male.delivery,
  })
  const kMale2 = buildTtsCacheKey({
    text: '  She   goes to school every morning.  ',
    voiceName: male.voiceName,
    locale: male.locale,
    delivery: male.delivery,
  })
  const kFemale = buildTtsCacheKey({
    text: 'She goes to school every morning.',
    voiceName: female.voiceName,
    locale: female.locale,
    delivery: female.delivery,
  })

  assert.equal(kMale1.cacheKey, kMale2.cacheKey)
  assert.notEqual(kMale1.cacheKey, kFemale.cacheKey)
})

test('nhận diện đúng môn Tiếng Anh cho slide giáo trình', () => {
  assert.equal(isEnglishCurriculumSubject('tieng-anh'), true)
  assert.equal(isEnglishCurriculumSubject('Tiếng Anh'), true)
  assert.equal(isEnglishCurriculumSubject('english'), true)
  assert.equal(isEnglishCurriculumSubject('toan'), false)
  assert.equal(isEnglishCurriculumSubject('vat-ly'), false)
  assert.equal(isEnglishCurriculumSubject(''), false)
  assert.equal(isEnglishCurriculumSubject(null), false)
})
