import { parseStoredCurriculumSlidesJson } from '@/app/tao-giao-trinh/lib/curriculum-slides-json'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isSmtpConfigured, sendSmtpMail } from '@/lib/email/smtp'
import { deliverUserNotificationPg } from '@/lib/notifications/deliver-user-notification-pg'
import type { LessonSlideImageSource } from '@/lib/worksheet-job/lesson-slide-image-plan'
import { curriculumMaterialsPackageComplete } from '@/lib/worksheet-job/curriculum-materials-complete'

function topicLabel(topic: string | null): string {
  const text = String(topic ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  return text.length > 120 ? `${text.slice(0, 117)}…` : text
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function publicOrigin(): string {
  const raw = (
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    'https://nanoai.vn'
  ).trim()
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  const host = withScheme.split('://')[1]?.split('/')[0] || 'nanoai.vn'
  return `https://${host}`.replace(/\/$/, '')
}

export function curriculumMaterialsCompleteMailCopy(input: {
  fullName: string
  topic: string
  link: string
}): { subject: string; text: string; html: string } {
  const name = input.fullName.trim().replace(/[\r\n]+/g, ' ').slice(0, 80)
  const topic = (input.topic.trim() || 'giáo trình của thầy cô').replace(/[\r\n]+/g, ' ')
  const hello = name ? `Chào ${name},` : 'Chào thầy cô,'
  const subjectTopic = topic.length > 42 ? `${topic.slice(0, 41)}…` : topic
  const subject = `Giáo trình «${subjectTopic}» đã soạn xong tài liệu`
  const text = [
    hello,
    '',
    `Giáo trình «${topic}» đã hoàn thiện hết slide và ảnh.`,
    'Bấm link để mở giáo trình, đọc lại và chuẩn bị bài giảng.',
    '',
    input.link,
    '',
    'NanoAI',
  ].join('\n')
  const html = `<!doctype html>
<html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a;">
<div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;padding:28px 24px;">
<p style="margin:0 0 12px;font-size:16px;">${escapeHtml(hello)}</p>
<p style="margin:0 0 8px;font-size:16px;line-height:1.55;">Giáo trình <strong>${escapeHtml(topic)}</strong> đã hoàn thiện hết slide và ảnh.</p>
<p style="margin:0 0 22px;font-size:16px;line-height:1.55;">Bấm nút để mở giáo trình, đọc lại và chuẩn bị bài giảng.</p>
<p style="margin:0 0 22px;"><a href="${escapeHtml(input.link)}" style="display:inline-block;background:#f59e0b;color:#111827;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px;">Mở giáo trình</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">NanoAI</p>
</div>
</body></html>`
  return { subject, text, html }
}

async function sendCurriculumMaterialsCompleteMail(input: {
  userId: string
  topic: string
  curriculumId: string
}): Promise<void> {
  if (!isSmtpConfigured()) return
  const profile = await pgQueryOne<{ email: string | null; full_name: string | null }>(
    `select u.email, coalesce(nullif(trim(p.full_name), ''), '') as full_name
     from auth.users u
     left join public.profiles p on p.id = u.id
     where u.id = $1::uuid
     limit 1`,
    [input.userId]
  )
  const email = String(profile?.email ?? '').trim()
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.warn('[notifyTeacherCurriculumMaterialsComplete] no email', { userId: input.userId })
    return
  }
  const link = `${publicOrigin()}/giao-trinh?openCurriculum=${encodeURIComponent(input.curriculumId)}`
  const copy = curriculumMaterialsCompleteMailCopy({
    fullName: String(profile?.full_name ?? ''),
    topic: input.topic,
    link,
  })
  const result = await sendSmtpMail({
    to: email,
    subject: copy.subject,
    text: copy.text,
    html: copy.html,
    fromName: 'NanoAI',
  })
  if (!result.ok) {
    console.warn('[notifyTeacherCurriculumMaterialsComplete] mail', result.error)
  }
}

/**
 * Khi giáo trình vừa đủ slide chữ và ảnh của mọi tiết, báo giáo viên một lần.
 * Lần soạn lại đổi mốc slide thì báo lại.
 */
export async function notifyTeacherCurriculumMaterialsComplete(curriculumId: string): Promise<boolean> {
  const id = curriculumId.trim()
  if (!id || !isPgConfigured()) return false

  try {
    const curriculum = await pgQueryOne<{ user_id: string | null; topic: string | null; num_lessons: number | null }>(
      `select user_id::text as user_id, topic, num_lessons
       from public.worksheet_curricula
       where id = $1::uuid
       limit 1`,
      [id]
    )
    const userId = String(curriculum?.user_id ?? '').trim()
    if (!userId) return false

    const lessonRows = await pgQuery<{ lesson_no: number }>(
      `select lesson_no
       from public.worksheet_curriculum_lessons
       where curriculum_id = $1::uuid
       order by lesson_no asc`,
      [id]
    )
    const slideRows = await pgQuery<{ lesson_no: number; slides_json: unknown }>(
      `select lesson_no, slides_json
       from public.worksheet_curriculum_lesson_slides
       where curriculum_id = $1::uuid
         and mode = 'shared'
         and user_id is null`,
      [id]
    )
    const pending = await pgQueryOne<{ n: number }>(
      `select count(*)::int as n
       from public.worksheet_jobs
       where status in ('pending', 'processing')
         and type in ('prepare_lesson_materials', 'lesson_slide_images')
         and params->>'curriculumId' = $1`,
      [id]
    )
    const stampRow = await pgQueryOne<{ stamp: string | null }>(
      `select floor(extract(epoch from max(updated_at)))::text as stamp
       from public.worksheet_curriculum_lesson_slides
       where curriculum_id = $1::uuid
         and mode = 'shared'
         and user_id is null`,
      [id]
    )

    const slidesByLesson = new Map<number, LessonSlideImageSource[]>()
    for (const row of slideRows) {
      const slides = parseStoredCurriculumSlidesJson(row.slides_json).slides as LessonSlideImageSource[]
      slidesByLesson.set(row.lesson_no, slides)
    }
    const plannedRaw = curriculum?.num_lessons
    const plannedLessonCount = plannedRaw == null ? null : Math.floor(Number(plannedRaw) || 0)
    const complete = curriculumMaterialsPackageComplete({
      lessonNos: lessonRows.map((row) => row.lesson_no),
      slidesByLesson,
      plannedLessonCount: plannedLessonCount != null && plannedLessonCount > 0 ? plannedLessonCount : null,
      pendingMaterialJobs: pending?.n ?? 0,
    })
    if (!complete) return false

    const stamp = String(stampRow?.stamp ?? '').trim()
    if (!stamp) return false

    const topic = topicLabel(curriculum?.topic ?? null)
    const title = 'Giáo trình đã hoàn thiện 100%'
    const body = topic
      ? `«${topic}» đã hoàn thiện hết tài liệu. Mời thầy cô quay lại xem giáo trình và đọc lại để chuẩn bị cho bài giảng tốt nhất.`
      : 'Giáo trình đã hoàn thiện hết tài liệu. Mời thầy cô quay lại xem giáo trình và đọc lại để chuẩn bị cho bài giảng tốt nhất.'

    const noted = await deliverUserNotificationPg({
      user_id: userId,
      type: 'curriculum_materials_complete',
      title,
      body,
      meta: {
        idempotency_key: `curriculum-materials-100:${id}:${stamp}`,
        push_url: `/giao-trinh?openCurriculum=${encodeURIComponent(id)}`,
        curriculum_id: id,
        skip_email: true,
      },
    })
    if (!noted) return false
    await sendCurriculumMaterialsCompleteMail({ userId, topic, curriculumId: id })
    return true
  } catch (error) {
    console.error('[notifyTeacherCurriculumMaterialsComplete]', error)
    return false
  }
}
