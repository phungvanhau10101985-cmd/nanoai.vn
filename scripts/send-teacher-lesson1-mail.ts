/**
 * Gửi thư mở tiết 1 cho thầy cô đã tạo giáo trình trước đợt thư 02/12/2026.
 * Giáo viên mới không nhận thư này — họ nhận mail khi tài liệu giáo trình soạn xong.
 * Một thư mỗi 2 phút. Link /giao-trinh/may-tinh đăng nhập và mở đúng tiết trên màn giáo viên.
 *
 *   npx tsx scripts/send-teacher-lesson1-mail.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { config } from 'dotenv'
import { redisGet } from '../src/lib/cache/redis'
import { createPhoneRemoteSession } from '../src/lib/curriculum/phone-remote-store'
import { sendSmtpMail } from '../src/lib/email/smtp'
import { pgQuery } from '../src/lib/db/pg-query'

const cwd = process.cwd()
if (existsSync(resolve(cwd, '.env'))) config({ path: resolve(cwd, '.env') })
if (existsSync(resolve(cwd, '.env.local'))) config({ path: resolve(cwd, '.env.local'), override: true })

const GAP_MS = 2 * 60 * 1000
const LEDGER = resolve(cwd, 'tmp/teacher-lesson1-mail-sent.json')
const LOCK = resolve(cwd, 'tmp/teacher-lesson1-mail.lock')
const ORIGIN = 'https://nanoai.vn'
/** Chỉ thầy cô đã có giáo trình trước lúc bắt đầu đợt thư 02/12/2026 12:10 +07. */
const EXISTING_TEACHER_CUTOFF = '2026-12-02T05:10:00.000Z'
const MAX_SNAPSHOT = 1_400_000

type TeacherRow = {
  user_id: string
  email: string
  full_name: string
  curriculum_id: string
  topic: string
  subject_id: string
  grade_level_id: string
  lesson_title: string
  lesson_markdown: string
  slides_json: unknown
  created_at: string
}

type SlimSlide = {
  title: string
  blocks: Array<{ header: string; content: string }>
  content: string
  teacherNotes: string
  imageUrl?: string
  assistantImage?: { imageUrl: string; summary: string }
}

function log(message: string) {
  console.log(`[teacher-lesson1-mail] ${new Date().toISOString()} ${message}`)
}

function maskEmail(email: string): string {
  const [name, domain] = email.split('@')
  const head = (name || '').slice(0, 1)
  return `${head}***@${domain || '?'}`
}

function sleep(ms: number) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

function readLedger(): Set<string> {
  try {
    const raw = JSON.parse(readFileSync(LEDGER, 'utf8')) as { sent?: string[] }
    return new Set(Array.isArray(raw.sent) ? raw.sent : [])
  } catch {
    return new Set()
  }
}

function writeLedger(sent: Set<string>) {
  mkdirSync(dirname(LEDGER), { recursive: true })
  writeFileSync(LEDGER, JSON.stringify({ sent: [...sent] }, null, 2))
}

function takeLock() {
  mkdirSync(dirname(LOCK), { recursive: true })
  if (existsSync(LOCK)) {
    const pid = Number(readFileSync(LOCK, 'utf8').trim())
    if (pid > 0) {
      try {
        process.kill(pid, 0)
        throw new Error(`Đang có tiến trình gửi thư pid ${pid}`)
      } catch (error) {
        if (error instanceof Error && error.message.includes('Đang có tiến trình')) throw error
      }
    }
  }
  writeFileSync(LOCK, String(process.pid))
}

function releaseLock() {
  try {
    if (existsSync(LOCK) && readFileSync(LOCK, 'utf8').trim() === String(process.pid)) {
      writeFileSync(LOCK, '')
    }
  } catch {
    /* khóa đã nhả */
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function asSlides(raw: unknown): unknown[] {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  if (Array.isArray(value)) return value
  if (value && typeof value === 'object' && Array.isArray((value as { slides?: unknown }).slides)) {
    return (value as { slides: unknown[] }).slides
  }
  return []
}

function slimSlide(raw: unknown): SlimSlide | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const blocksRaw = Array.isArray(row.blocks) ? row.blocks : []
  const blocks = blocksRaw.slice(0, 8).map((block) => {
    const item = block && typeof block === 'object' ? (block as Record<string, unknown>) : {}
    return {
      header: String(item.header ?? '').slice(0, 180),
      content: String(item.content ?? '').slice(0, 2500),
    }
  })
  const assistant = row.assistantImage && typeof row.assistantImage === 'object'
    ? (row.assistantImage as Record<string, unknown>)
    : null
  const imageUrl = typeof assistant?.imageUrl === 'string' ? assistant.imageUrl.trim().slice(0, 500) : ''
  const ownImage = typeof row.imageUrl === 'string' ? row.imageUrl.trim().slice(0, 500) : ''
  return {
    title: String(row.title ?? '').slice(0, 240),
    blocks,
    content: String(row.content ?? '').slice(0, 4000),
    teacherNotes: String(row.teacherNotes ?? '').slice(0, 800),
    ...(ownImage ? { imageUrl: ownImage } : {}),
    ...(imageUrl ? { assistantImage: { imageUrl, summary: String(assistant?.summary ?? '').slice(0, 280) } } : {}),
  }
}

function lessonSnapshot(row: TeacherRow): Record<string, unknown> | null {
  const slides = asSlides(row.slides_json).map(slimSlide).filter((slide): slide is SlimSlide => Boolean(slide?.title || slide?.content || slide?.blocks.length))
  const title = row.lesson_title.trim()
  const markdown = row.lesson_markdown.trim()
  const heading = title ? `### Tiết 1: ${title}` : '### Tiết 1'
  const content = (markdown || heading).slice(0, 80_000)
  if (!content.trim() && slides.length === 0) return null
  const topic = row.topic.trim() || title || 'Giáo trình'
  const hasImage = slides.some((slide) => slide.assistantImage?.imageUrl)
  const snapshot: Record<string, unknown> = {
    content,
    topic,
    curriculumId: row.curriculum_id,
    lessonNo: 1,
    subjectId: row.subject_id.trim(),
    gradeLevelId: row.grade_level_id.trim(),
    slideMode: 'shared',
    slides,
    currentIndex: 0,
    leftPanelMode: hasImage ? 'visual' : 'slide',
    infographicSourceView: hasImage ? 'slide' : 'visual',
    studentCurriculumRemoteMode: 'markdown-all',
    hasOriginalSlides: slides.length > 0,
    personalViewSubMode: 'current',
  }
  if (JSON.stringify(snapshot).length > MAX_SNAPSHOT) {
    snapshot.slides = slides.slice(0, 8).map((slide) => ({
      title: slide.title,
      content: slide.content.slice(0, 800),
      blocks: slide.blocks.slice(0, 3),
      ...(slide.assistantImage ? { assistantImage: slide.assistantImage } : {}),
    }))
    snapshot.content = content.slice(0, 12_000)
  }
  if (JSON.stringify(snapshot).length > MAX_SNAPSHOT) return null
  return snapshot
}

function publicOrigin(): string {
  const raw = (
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    ORIGIN
  ).trim()
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  const host = withScheme.split('://')[1]?.split('/')[0] || 'nanoai.vn'
  return `https://${host}`.replace(/\/$/, '')
}

function mailCopy(row: TeacherRow, link: string): { subject: string; text: string; html: string } {
  const name = row.full_name.trim().replace(/[\r\n]+/g, ' ').slice(0, 80)
  const topic = (row.topic.trim() || row.lesson_title.trim() || 'giáo trình của thầy cô').replace(/[\r\n]+/g, ' ')
  const lessonTitle = row.lesson_title.trim().replace(/[\r\n]+/g, ' ')
  const lessonBit = lessonTitle && lessonTitle !== topic ? ` Tiết 1: ${lessonTitle}.` : ' Tiết 1 đã soạn xong.'
  const hello = name ? `Chào ${name},` : 'Chào thầy cô,'
  const subjectTopic = topic.length > 42 ? `${topic.slice(0, 41)}…` : topic
  const subject = `Mở tiết 1 «${subjectTopic}» — dạy được ngay`
  const text = [
    hello,
    '',
    `Giáo trình «${topic}» của thầy cô đã sẵn sàng.${lessonBit}`,
    'Bấm link là vào thẳng tiết học trên màn giáo viên, không cần tìm lại trong kho.',
    '',
    link,
    '',
    'Mở ra là chiếu được slide cho lớp ngay trong tiết này.',
    'Link gắn với tài khoản của thầy cô. Xin đừng chuyển tiếp.',
    '',
    'NanoAI',
  ].join('\n')
  const html = `<!doctype html>
<html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a;">
<div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;padding:28px 24px;">
<p style="margin:0 0 12px;font-size:16px;">${escapeHtml(hello)}</p>
<p style="margin:0 0 8px;font-size:16px;line-height:1.55;">Giáo trình <strong>${escapeHtml(topic)}</strong> của thầy cô đã sẵn sàng.${escapeHtml(lessonBit)}</p>
<p style="margin:0 0 22px;font-size:16px;line-height:1.55;">Bấm nút là vào thẳng tiết học trên màn giáo viên, không cần tìm lại trong kho. Mở ra là chiếu được slide cho lớp ngay trong tiết này.</p>
<p style="margin:0 0 22px;"><a href="${escapeHtml(link)}" style="display:inline-block;background:#f59e0b;color:#111827;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px;">Mở tiết 1</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">Link gắn với tài khoản của thầy cô. Xin đừng chuyển tiếp.<br>NanoAI</p>
</div>
</body></html>`
  return { subject, text, html }
}

async function loadTeachers(): Promise<TeacherRow[]> {
  return pgQuery<TeacherRow>(
    `select u.id::text as user_id,
            u.email,
            coalesce(nullif(trim(p.full_name), ''), '') as full_name,
            c.id::text as curriculum_id,
            coalesce(c.topic, '') as topic,
            coalesce(c.subject_id, '') as subject_id,
            coalesce(c.grade_level_id, '') as grade_level_id,
            coalesce(l.lesson_title, '') as lesson_title,
            coalesce(l.lesson_markdown, '') as lesson_markdown,
            s.slides_json,
            c.created_at::text as created_at
     from public.worksheet_curricula c
     join auth.users u on u.id = c.user_id
     left join public.profiles p on p.id = u.id
     left join public.worksheet_curriculum_lessons l
       on l.curriculum_id = c.id and l.lesson_no = 1
     left join public.worksheet_curriculum_lesson_slides s
       on s.curriculum_id = c.id and s.lesson_no = 1 and s.mode = 'shared' and s.user_id is null
     where u.email ~* '^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$'
       and exists (
         select 1
         from public.worksheet_curricula older
         where older.user_id = c.user_id
           and older.created_at < $1::timestamptz
       )
     order by c.created_at desc`,
    [EXISTING_TEACHER_CUTOFF]
  )
}

function pickOnePerTeacher(rows: TeacherRow[]): Array<{ row: TeacherRow; snapshot: Record<string, unknown> }> {
  const seen = new Set<string>()
  const out: Array<{ row: TeacherRow; snapshot: Record<string, unknown> }> = []
  for (const row of rows) {
    const email = row.email.trim().toLowerCase()
    if (!email || seen.has(row.user_id) || seen.has(email)) continue
    const snapshot = lessonSnapshot(row)
    if (!snapshot) continue
    seen.add(row.user_id)
    seen.add(email)
    out.push({ row: { ...row, email }, snapshot })
  }
  return out
}

async function openLessonLink(row: TeacherRow, snapshot: Record<string, unknown>): Promise<string> {
  const created = await createPhoneRemoteSession({
    userId: row.user_id,
    email: row.email,
    snapshot,
    index: 0,
  })
  if ('error' in created) throw new Error('Bài quá lớn, không tạo được link tiết học.')
  const stored = await redisGet(`gtr:phone-remote:${created.id}`)
  if (!stored || !stored.includes(row.user_id)) throw new Error('Không ghi được phiên mở tiết lên Redis.')
  return `${publicOrigin()}/giao-trinh/may-tinh?k=${created.id}.${created.secret}`
}

async function proveLinkOpensLesson(link: string): Promise<void> {
  const opened = await fetch(link, { redirect: 'manual' })
  const location = opened.headers.get('location') || ''
  if (opened.status < 300 || opened.status >= 400 || !location.includes('/giao-trinh/giao-vien?may=')) {
    throw new Error(`Link tiết không chuyển vào màn giáo viên (HTTP ${opened.status}).`)
  }
  const jar = typeof opened.headers.getSetCookie === 'function'
    ? opened.headers.getSetCookie().map((line) => line.split(';')[0]).filter(Boolean).join('; ')
    : ''
  if (!jar) throw new Error('Link tiết không đăng nhập được tài khoản giáo viên.')
  const deskId = new URL(location, ORIGIN).searchParams.get('may') || ''
  const snapRes = await fetch(`${ORIGIN}/api/giao-trinh/phone-remote?id=${encodeURIComponent(deskId)}`, {
    headers: { cookie: jar },
  })
  const snap = await snapRes.json().catch(() => null) as { ok?: boolean; snapshot?: { content?: string; slides?: unknown[] } } | null
  const hasLesson = Boolean(snap?.ok && (String(snap.snapshot?.content ?? '').trim() || (snap.snapshot?.slides?.length ?? 0) > 0))
  if (!hasLesson) throw new Error('Màn giáo viên không nhận được tiết 1.')
}

async function main() {
  takeLock()
  const sent = readLedger()
  const queue = pickOnePerTeacher(await loadTeachers()).filter((item) => !sent.has(item.row.user_id))
  log(`Còn ${queue.length} thầy cô chưa gửi.`)
  if (queue.length === 0) return
  let proved = false
  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i]
    const label = maskEmail(item.row.email)
    try {
      const link = await openLessonLink(item.row, item.snapshot)
      if (!proved) {
        await proveLinkOpensLesson(link)
        proved = true
        log('Đã kiểm tra link đầu: đăng nhập và mở được tiết 1.')
      }
      const copy = mailCopy(item.row, link)
      const result = await sendSmtpMail({
        to: item.row.email,
        subject: copy.subject,
        text: copy.text,
        html: copy.html,
        fromName: 'NanoAI',
      })
      if (!result.ok) throw new Error(result.error)
      sent.add(item.row.user_id)
      writeLedger(sent)
      log(`Đã gửi ${i + 1}/${queue.length} ${label}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      log(`Lỗi ${label}: ${message}`)
      if (!proved) throw error
    }
    if (i < queue.length - 1) {
      log('Chờ 2 phút trước thư tiếp theo.')
      await sleep(GAP_MS)
    }
  }
  log(`Xong. Đã gửi ${sent.size} thầy cô.`)
}

main()
  .catch((error) => {
    log(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
  .finally(() => {
    releaseLock()
    process.exit(process.exitCode ?? 0)
  })
