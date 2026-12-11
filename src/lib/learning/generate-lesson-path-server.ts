import { createHash } from 'crypto'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { fetchReviewSlidesJsonPg } from '@/lib/db/class-taught-lessons-pg'
import { fetchClassNameByIdPg } from '@/lib/db/classes-pg'
import {
  ensureReviewAssignmentForTaughtLessonPg,
  fetchPublishedLearningPathPg,
  fetchPublishedSharedPathBySourceHashPg,
  upsertSharedLearningPathPg,
  type StoredLearningPathRow,
} from '@/lib/db/learning-path-pg'
import { hasRecentUserNotificationFromPg } from '@/lib/db/notifications-repo'
import { pgQuery } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import { GEMINI_25_FLASH_NO_THINKING, GEMINI_25_PRO } from '@/lib/gemini-config'
import { reviewMarkdownFromSlides, reviewSlidesFromStoredJson } from '@/lib/lop/review-lesson-slides'
import { deliverUserNotificationPg } from '@/lib/notifications/deliver-user-notification-pg'
import { bindCurriculumApiCost, trackFromUsageMetadata } from '@/lib/track-ai-usage'
import { buildGenerateLearningPathPrompt } from './generate-path-prompt'
import { parseAndNormalizeLearningPath } from './path-schema'
import { verifyAndFixLearningPathAnswers } from './verify-path-answers'

export type EnsureSharedPathResult =
  | { ok: true; path: StoredLearningPathRow; generatedNow: boolean }
  | { ok: false; reason: 'db_unconfigured' | 'no_slides' | 'missing_api_key' | 'ai_failed' | 'save_failed' }

// Chống gọi AI trùng nếu 2 request cùng kích tạo cho 1 tiết tại cùng thời điểm
const inFlightSharedGenerations = new Map<string, Promise<EnsureSharedPathResult>>()

async function runEnsureSharedLearningPath(input: {
  curriculumId: string
  lessonNo: number
  actorUserId: string
}): Promise<EnsureSharedPathResult> {
  if (!isPgConfigured()) return { ok: false, reason: 'db_unconfigured' }

  const lessonNo = Math.floor(input.lessonNo)
  const existing = await fetchPublishedLearningPathPg(input.curriculumId, lessonNo, input.actorUserId)
  if (existing) {
    return { ok: true, path: existing, generatedNow: false }
  }

  const storedSlides = await fetchReviewSlidesJsonPg(input.curriculumId, lessonNo)
  const slides = reviewSlidesFromStoredJson(storedSlides.slidesJson)
  if (slides.length === 0) {
    return { ok: false, reason: 'no_slides' }
  }

  const apiKey = process.env.GOOGLE_API_KEY
  if (!apiKey) {
    return { ok: false, reason: 'missing_api_key' }
  }

  bindCurriculumApiCost(input.curriculumId)
  const slideMarkdown = reviewMarkdownFromSlides(slides)
  const slideImages = slides
    .filter((s) => typeof s.imageUrl === 'string' && s.imageUrl.trim().length > 0)
    .map((s) => ({ slideTitle: s.title || 'Minh họa', imageUrl: String(s.imageUrl).trim() }))
  const sourceHash = createHash('sha256').update(slideMarkdown, 'utf8').digest('hex').slice(0, 24)

  // Tái sử dụng cache chéo theo `source_hash` nếu slide giống hệt một tiết đã xuất bản
  const hashHit = await fetchPublishedSharedPathBySourceHashPg(sourceHash)
  if (hashHit) {
    const cloned = await upsertSharedLearningPathPg({
      curriculumId: input.curriculumId,
      lessonNo,
      pathJson: hashHit.pathJson,
      sourceHash,
      createdBy: input.actorUserId,
      status: 'published',
    })
    if (cloned) return { ok: true, path: cloned, generatedNow: false }
  }

  const fallbackTitle =
    storedSlides.lessonTitle || storedSlides.topic || `Ôn tập Tiết ${lessonNo}`

  const prompt = buildGenerateLearningPathPrompt({
    topic: storedSlides.topic,
    lessonTitle: storedSlides.lessonTitle,
    lessonNo,
    slideMarkdown,
    slideImages,
  })

  const genAI = new GoogleGenerativeAI(apiKey)
  let parsed = null as ReturnType<typeof parseAndNormalizeLearningPath>

  try {
    const flash = genAI.getGenerativeModel({
      ...GEMINI_25_FLASH_NO_THINKING,
      generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
    })
    const res = await flash.generateContent(prompt)
    void trackFromUsageMetadata(
      res.response.usageMetadata,
      GEMINI_25_FLASH_NO_THINKING.model,
      'learning-path-auto-generate-flash',
      input.actorUserId
    )
    parsed = parseAndNormalizeLearningPath(res.response.text() ?? '', fallbackTitle)
  } catch (err) {
    console.error('[ensureSharedLearningPath] flash failed', err)
  }

  if (!parsed) {
    try {
      const pro = genAI.getGenerativeModel({
        ...GEMINI_25_PRO,
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      })
      const retry = await pro.generateContent(
        `${prompt}\n\nBẮT BUỘC trả về duy nhất 1 object JSON đúng schema (concepts + steps). Không markdown.`
      )
      void trackFromUsageMetadata(
        retry.response.usageMetadata,
        GEMINI_25_PRO.model,
        'learning-path-auto-generate-pro-fallback',
        input.actorUserId
      )
      parsed = parseAndNormalizeLearningPath(retry.response.text() ?? '', fallbackTitle)
    } catch (err) {
      console.error('[ensureSharedLearningPath] pro fallback failed', err)
    }
  }

  if (!parsed) return { ok: false, reason: 'ai_failed' }

  const verifiedPath = await verifyAndFixLearningPathAnswers({
    path: parsed,
    slideMarkdown,
    apiKey,
    userId: input.actorUserId,
  })

  const saved = await upsertSharedLearningPathPg({
    curriculumId: input.curriculumId,
    lessonNo,
    pathJson: verifiedPath,
    sourceHash,
    createdBy: input.actorUserId,
    status: 'published',
  })

  if (!saved) return { ok: false, reason: 'save_failed' }
  return { ok: true, path: saved, generatedNow: true }
}

/**
 * Đảm bảo tiết học đã có lộ trình ôn tập tương tác (dùng cache `shared` trước, chưa có thì AI tạo 1 lần rồi lưu `shared`).
 * Có khóa in-flight theo `(curriculumId, lessonNo)` để không gọi AI trùng.
 */
export async function ensureSharedLearningPathForLessonServer(input: {
  curriculumId: string
  lessonNo: number
  actorUserId: string
}): Promise<EnsureSharedPathResult> {
  const key = `${input.curriculumId}:${Math.floor(input.lessonNo)}`
  const existingPromise = inFlightSharedGenerations.get(key)
  if (existingPromise) return existingPromise

  const job = runEnsureSharedLearningPath(input).finally(() => {
    inFlightSharedGenerations.delete(key)
  })
  inFlightSharedGenerations.set(key, job)
  return job
}

/**
 * Gửi thông báo trong app (+ Web Push nếu có) cho giáo viên và học sinh trong lớp khi bài ôn tương tác đã sẵn sàng.
 */
export async function notifyClassLearningReviewReady(input: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
  path: StoredLearningPathRow
  notifyStudents: boolean
}): Promise<void> {
  if (!isPgConfigured()) return

  const lessonNo = Math.floor(input.lessonNo)
  const dedupKey = `${input.classId}:${input.curriculumId}:${lessonNo}`
  const [classNameRaw, memberRows] = await Promise.all([
    fetchClassNameByIdPg(input.classId),
    input.notifyStudents
      ? pgQuery<{ user_id: string }>(
          `select distinct m.user_id::text as user_id
           from public.class_members m
           where m.class_id = $1::uuid
             and m.user_id <> $2::uuid
             and not exists (
               select 1 from public.class_subjects s
               where s.class_id = m.class_id and s.teacher_id = m.user_id
             )`,
          [input.classId, input.teacherId]
        )
      : Promise.resolve([]),
  ])

  const className = classNameRaw?.trim() || 'Lớp học'
  const pathTitle = input.path.pathJson.title || `Tiết ${lessonNo}`
  const conceptCount = input.path.pathJson.concepts.length
  const stepCount = input.path.pathJson.steps.length

  // 1. Thông báo cho giáo viên (bấm vào mở thẳng trang Báo cáo học lực của tiết)
  const reportUrl = `/lop/${encodeURIComponent(input.classId)}/on-bai/bao-cao?subject=${encodeURIComponent(input.subjectId)}&teacher=${encodeURIComponent(input.teacherId)}&curriculum=${encodeURIComponent(input.curriculumId)}&lesson=${lessonNo}`
  const teacherAlreadyNotified = await hasRecentUserNotificationFromPg({
    userId: input.teacherId,
    type: 'learning_review_ready_teacher',
    metaKey: 'lesson_review_key',
    metaValue: dedupKey,
    withinMinutes: 60,
  })
  if (!teacherAlreadyNotified) {
    await deliverUserNotificationPg({
      user_id: input.teacherId,
      type: 'learning_review_ready_teacher',
      title: `Bài ôn Tiết ${lessonNo} đã sẵn sàng (${className})`,
      body: `"${pathTitle}" (${conceptCount} khái niệm, ${stepCount} bước) đã mở cho lớp. Bấm để xem báo cáo học lực hoặc chỉnh sửa nội dung.`,
      meta: {
        skip_email: true,
        push_url: reportUrl,
        lesson_review_key: dedupKey,
        class_id: input.classId,
        curriculum_id: input.curriculumId,
        lesson_no: lessonNo,
      },
    })
  }

  // 2. Thông báo cho toàn bộ học sinh trong lớp (bấm vào mở thẳng màn hình Ôn tương tác)
  if (!input.notifyStudents || memberRows.length === 0) return
  const studentPlayUrl = `/lop/${encodeURIComponent(input.classId)}/on-bai/hoc?subject=${encodeURIComponent(input.subjectId)}&teacher=${encodeURIComponent(input.teacherId)}&curriculum=${encodeURIComponent(input.curriculumId)}&lesson=${lessonNo}`

  await Promise.allSettled(
    memberRows.map(async (m) => {
      const already = await hasRecentUserNotificationFromPg({
        userId: m.user_id,
        type: 'learning_review_ready_student',
        metaKey: 'lesson_review_key',
        metaValue: dedupKey,
        withinMinutes: 60,
      })
      if (already) return
      await deliverUserNotificationPg({
        user_id: m.user_id,
        type: 'learning_review_ready_student',
        title: `Có bài ôn tương tác mới · Tiết ${lessonNo}`,
        body: `${className}: "${pathTitle}" — Ôn nhanh qua thẻ kiến thức và trò chơi ngay nhé!`,
        meta: {
          skip_email: true,
          push_url: studentPlayUrl,
          lesson_review_key: dedupKey,
          class_id: input.classId,
          curriculum_id: input.curriculumId,
          lesson_no: lessonNo,
        },
      })
    })
  )
}

/**
 * Pipeline đầy đủ chạy ngầm khi giáo viên gắn tiết vào lớp:
 * 1) Đảm bảo có lộ trình (cache shared trước, chưa có thì AI tạo + lưu shared).
 * 2) Gắn `path_id` vào bài ôn của lớp.
 * 3) Gửi thông báo cho giáo viên (mở báo cáo học lực) và học sinh (vào ôn ngay).
 */
export async function prepareAndNotifyLessonReviewInBackground(input: {
  classId: string
  teacherId: string
  subjectId: string
  curriculumId: string
  lessonNo: number
}): Promise<void> {
  try {
    const ensured = await ensureSharedLearningPathForLessonServer({
      curriculumId: input.curriculumId,
      lessonNo: input.lessonNo,
      actorUserId: input.teacherId,
    })
    if (!ensured.ok) {
      console.warn('[prepareAndNotifyLessonReview] skipped:', ensured.reason)
      return
    }
    await ensureReviewAssignmentForTaughtLessonPg({
      classId: input.classId,
      teacherId: input.teacherId,
      subjectId: input.subjectId,
      curriculumId: input.curriculumId,
      lessonNo: input.lessonNo,
      pathId: ensured.path.id,
    })
    await notifyClassLearningReviewReady({
      classId: input.classId,
      teacherId: input.teacherId,
      subjectId: input.subjectId,
      curriculumId: input.curriculumId,
      lessonNo: input.lessonNo,
      path: ensured.path,
      notifyStudents: true,
    })
  } catch (err) {
    console.error('[prepareAndNotifyLessonReviewInBackground]', err)
  }
}
