/**
 * Worker xử lý worksheet jobs – chạy ngầm, không phụ thuộc client.
 * Chạy: npm run worker
 * PM2: pm2 start "npm run worker" --name worksheet-worker
 * Cần: DATABASE_URL, GOOGLE_API_KEY (trong .env.local hoặc .env)
 */
import { config } from 'dotenv'
import { resolve } from 'path'
// Load .env rồi .env.local (.env.local ghi đè)
config({ path: resolve(process.cwd(), '.env') })
config({ path: resolve(process.cwd(), '.env.local') })

import { isPgConfigured } from '../src/lib/db/pool'
import {
  claimNextWorksheetJobPg,
  markStaleWorksheetJobsProcessingPg,
  updateWorksheetJobCompletedPg,
  updateWorksheetJobFailedPg,
} from '../src/lib/db/worksheet-jobs-pg'
import { runParseSgk } from '../src/lib/worksheet-job/parse-sgk-handler'
import { runSolveSgkEssays } from '../src/lib/worksheet-job/solve-sgk-essays-handler'
import { OFFICIAL_QUESTION_BANK_MAX_ATTEMPTS } from '../src/app/tao-giao-trinh/lib/official-question-bank'
import {
  failStuckOfficialQuestionBankSeedsPg,
  markOfficialQuestionBankSeedDone,
  markOfficialQuestionBankSeedFailed,
  requeueOfficialQuestionBankSeed,
} from '../src/lib/db/official-question-bank-pg'
import { runOfficialQuestionBankSeed } from '../src/lib/worksheet-job/official-question-bank-seed'
import { runPrepareLessonMaterials } from '../src/lib/worksheet-job/prepare-lesson-materials'
import { runLessonSlideImages } from '../src/lib/worksheet-job/lesson-slide-images'
import { LESSON_SLIDE_IMAGE_MAX_ATTEMPTS } from '../src/lib/worksheet-job/lesson-slide-image-plan'
import {
  enqueueLessonSlideImages,
  enqueueNextMissingLessonSlides,
  enqueueNextMissingQuestionBank,
  enqueueNextMissingSlideImages,
  requeueStaleLessonSlideImage,
} from '../src/lib/db/lesson-slide-images-pg'
import { runStepByStep } from '../src/lib/worksheet-job/step-by-step-handler'
import { notifyWorksheetJobOutcome } from '../src/lib/notifications/notify-job-events'
import { notifyTeacherCurriculumMaterialsComplete } from '../src/lib/notifications/notify-curriculum-materials-complete'
import { ensureSharedLearningPathForLessonServer } from '../src/lib/learning/generate-lesson-path-server'

const POLL_INTERVAL_MS = 5000
const JOB_TIMEOUT_MS = 30 * 60 * 1000 // 30 phút

function requirePg() {
  if (!isPgConfigured()) {
    throw new Error(
      'Thiếu DATABASE_URL. Tạo .env.local từ .env.example và cấu hình kết nối Postgres.'
    )
  }
}

async function processJob(job: { id: string; user_id: string; type: string; params: Record<string, unknown> }) {
  const { id, user_id, type, params } = job
  const userId = user_id

  try {
    if (type === 'parse_sgk_extract') {
      const p = params as {
        imageUrls?: string[]
        curriculumId?: string | null
        worksheetId?: string | null
        topic?: string
        subjectId?: string
        gradeLevelId?: string
        curriculumMarkdown?: string
      }
      const result = await runParseSgk(
        userId,
        {
          imageUrls: p.imageUrls ?? [],
          curriculumId: p.curriculumId ?? null,
          worksheetId: p.worksheetId ?? null,
          topic: p.topic ?? 'Phiếu bài tập',
          subjectId: p.subjectId ?? 'toan',
          gradeLevelId: p.gradeLevelId ?? 'lop-6',
          curriculumMarkdown: p.curriculumMarkdown ?? '',
        },
        { solveMissingEssaySolutions: false }
      )
      await updateWorksheetJobCompletedPg(id, result)
      await notifyWorksheetJobOutcome({
        userId,
        jobId: id,
        jobType: type,
        success: true,
      })
    } else if (type === 'solve_sgk_essays') {
      const p = params as { worksheetId?: string; curriculumMarkdown?: string }
      const result = await runSolveSgkEssays(userId, {
        worksheetId: p.worksheetId ?? '',
        curriculumMarkdown: p.curriculumMarkdown ?? '',
      })
      await updateWorksheetJobCompletedPg(id, result)
      await notifyWorksheetJobOutcome({
        userId,
        jobId: id,
        jobType: type,
        success: true,
      })
    } else if (type === 'step_by_step_quiz' || type === 'step_by_step_essay') {
      const p = params as {
        curriculumMarkdown?: string
        topic?: string
        subjectId?: string
        gradeLevelId?: string
        curriculumId?: string | null
        lessonTopics?: string[]
        count?: number
        difficulty?: string
        sessionQuizCountByDiff?: Record<string, number>
        sessionEssayCountByBloom?: Record<string, number>
        createdIn?: 'exam' | 'worksheet'
      }
      const result = await runStepByStep(
        userId,
        {
          curriculumMarkdown: p.curriculumMarkdown ?? '',
          topic: p.topic ?? 'Phiếu bài tập',
          subjectId: p.subjectId ?? 'toan',
          gradeLevelId: p.gradeLevelId ?? 'lop-6',
          curriculumId: p.curriculumId ?? null,
          lessonTopics: p.lessonTopics,
          count: p.count ?? 1,
          difficulty: p.difficulty ?? (type === 'step_by_step_quiz' ? 'medium' : 'thong-hieu'),
          sessionQuizCountByDiff: p.sessionQuizCountByDiff,
          sessionEssayCountByBloom: p.sessionEssayCountByBloom,
          createdIn: p.createdIn === 'exam' ? 'exam' : 'worksheet',
        },
        type === 'step_by_step_quiz' ? 'quiz' : 'essay'
      )
      await updateWorksheetJobCompletedPg(id, result)
      await notifyWorksheetJobOutcome({
        userId,
        jobId: id,
        jobType: type,
        success: true,
      })
    } else if (type === 'prepare_lesson_materials') {
      const curriculumId = String(params.curriculumId ?? '').trim()
      const lessonNo = Math.floor(Number(params.lessonNo) || 0)
      if (!curriculumId || lessonNo < 1) throw new Error('Thiếu giáo trình hoặc số tiết để soạn tài liệu.')
      const prepared = await runPrepareLessonMaterials(userId, curriculumId, lessonNo)
      if (prepared.error) throw new Error(prepared.error)
      await updateWorksheetJobCompletedPg(id, prepared)
      await notifyWorksheetJobOutcome({
        userId,
        jobId: id,
        jobType: type,
        success: true,
      })
      try {
        const queuedImages = await enqueueLessonSlideImages({
          curriculumId,
          userId,
          lessonNo,
          attempt: 1,
          followSlides: true,
        })
        if (queuedImages) {
          console.log('[worksheet-worker] queued slide images', { curriculumId, lessonNo })
        }
      } catch (imageQueueError) {
        console.error('[worksheet-worker] queue slide images', imageQueueError)
      }
      // Tự động tạo sẵn bài ôn tương tác + bộ câu hỏi trò chơi lưu cache dùng chung (0 credit)
      try {
        const reviewPath = await ensureSharedLearningPathForLessonServer({
          curriculumId,
          lessonNo,
          actorUserId: userId,
        })
        if (reviewPath.ok) {
          console.log('[worksheet-worker] shared review/game path ready', {
            curriculumId,
            lessonNo,
            generatedNow: reviewPath.generatedNow,
          })
        } else {
          console.warn('[worksheet-worker] shared review/game path skipped', {
            curriculumId,
            lessonNo,
            reason: reviewPath.reason,
          })
        }
      } catch (pathError) {
        console.error('[worksheet-worker] ensure shared review/game path', pathError)
      }
      await notifyTeacherCurriculumMaterialsComplete(curriculumId)
    } else if (type === 'lesson_slide_images') {
      const curriculumId = String(params.curriculumId ?? '').trim()
      const lessonNo = Math.floor(Number(params.lessonNo) || 0)
      const attempt = Math.max(1, Math.floor(Number(params.attempt) || 1))
      if (!curriculumId || lessonNo < 1) throw new Error('Thiếu giáo trình hoặc số tiết để tạo ảnh slide.')
      const images = await runLessonSlideImages(userId, curriculumId, lessonNo)
      if (images.remaining > 0 && images.retry && attempt < LESSON_SLIDE_IMAGE_MAX_ATTEMPTS) {
        const queued = await enqueueLessonSlideImages({
          curriculumId,
          userId,
          lessonNo,
          attempt: attempt + 1,
          followSlides: true,
        })
        await updateWorksheetJobFailedPg(id, images.error || 'Còn slide chưa có ảnh, xếp lại.')
        if (!queued) {
          await notifyWorksheetJobOutcome({
            userId,
            jobId: id,
            jobType: type,
            success: false,
            errorMessage: images.error || 'Không xếp lại được ảnh slide.',
          })
        }
      } else if (images.remaining > 0) {
        await updateWorksheetJobFailedPg(id, images.error || 'Chưa tạo đủ ảnh slide.')
        await notifyWorksheetJobOutcome({
          userId,
          jobId: id,
          jobType: type,
          success: false,
          errorMessage: images.error || 'Chưa tạo đủ ảnh slide.',
        })
      } else {
        await updateWorksheetJobCompletedPg(id, images)
        console.log('[worksheet-worker] slide images done', {
          curriculumId,
          lessonNo,
          created: images.created,
          skipped: images.skipped,
        })
        await notifyTeacherCurriculumMaterialsComplete(curriculumId)
      }
    } else if (type === 'seed_question_bank') {
      const curriculumId = String(params.curriculumId ?? '').trim()
      const attempt = Math.max(1, Math.floor(Number(params.attempt) || 1))
      if (!curriculumId) throw new Error('Thiếu giáo trình để tạo bộ câu.')
      let seeded: Awaited<ReturnType<typeof runOfficialQuestionBankSeed>>
      try {
        seeded = await runOfficialQuestionBankSeed(userId, curriculumId)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        seeded = { complete: false, created: 0, worksheetId: null, error: message }
      }
      if (seeded.complete) {
        await markOfficialQuestionBankSeedDone(curriculumId)
        await updateWorksheetJobCompletedPg(id, seeded)
        await notifyWorksheetJobOutcome({
          userId,
          jobId: id,
          jobType: type,
          success: true,
        })
      } else if (attempt < OFFICIAL_QUESTION_BANK_MAX_ATTEMPTS) {
        const queued = await requeueOfficialQuestionBankSeed({
          curriculumId,
          userId,
          attempt: attempt + 1,
        })
        await updateWorksheetJobFailedPg(id, seeded.error || 'Chưa đủ bộ câu, xếp lại.')
        if (!queued) {
          await markOfficialQuestionBankSeedFailed(curriculumId)
          await notifyWorksheetJobOutcome({
            userId,
            jobId: id,
            jobType: type,
            success: false,
            errorMessage: seeded.error || 'Không xếp lại được bộ câu.',
          })
        }
      } else {
        await markOfficialQuestionBankSeedFailed(curriculumId)
        await updateWorksheetJobFailedPg(id, seeded.error || 'Chưa đủ bộ câu.')
        await notifyWorksheetJobOutcome({
          userId,
          jobId: id,
          jobType: type,
          success: false,
          errorMessage: seeded.error || 'Chưa đủ bộ câu.',
        })
      }
    } else {
      throw new Error(`Job type không hỗ trợ: ${type}`)
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`[worker] Job ${id} failed:`, msg)
    await updateWorksheetJobFailedPg(id, msg)
    await notifyWorksheetJobOutcome({
      userId,
      jobId: id,
      jobType: type,
      success: false,
      errorMessage: msg,
    })
  }
}

async function markStaleJobsFailed() {
  const cutoff = new Date(Date.now() - JOB_TIMEOUT_MS).toISOString()
  const timeoutMsg = 'Job timeout (quá 30 phút)'
  const staleRows = await markStaleWorksheetJobsProcessingPg(cutoff, timeoutMsg)

  for (const r of staleRows) {
    if (r.type === 'lesson_slide_images') {
      const requeued = await requeueStaleLessonSlideImage(r.id, r.user_id)
      if (requeued) continue
    }
    await notifyWorksheetJobOutcome({
      userId: r.user_id,
      jobId: r.id,
      jobType: r.type,
      success: false,
      errorMessage: timeoutMsg,
    })
  }
}

async function run() {
  requirePg()
  console.log('[worksheet-worker] Started (Postgres), polling every', POLL_INTERVAL_MS / 1000, 's')

  const loop = async () => {
    try {
      await markStaleJobsFailed()
      await failStuckOfficialQuestionBankSeedsPg()
      try {
        await enqueueNextMissingQuestionBank()
        await enqueueNextMissingLessonSlides()
        await enqueueNextMissingSlideImages()
      } catch (sweepError) {
        console.error('[worksheet-worker] sweep', sweepError)
      }
      const job = await claimNextWorksheetJobPg()
      if (job) {
        console.log('[worksheet-worker] Processing job', job.id, job.type)
        await processJob(job)
      }
    } catch (e) {
      console.error('[worksheet-worker] Error:', e)
    }
    setTimeout(loop, POLL_INTERVAL_MS)
  }

  loop()
}

run().catch((e) => {
  console.error('[worksheet-worker] Fatal:', e)
  process.exit(1)
})
