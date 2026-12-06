/**
 * Gửi chuông + mail khi một giáo trình đã soạn xong hết tài liệu.
 *
 *   npx tsx scripts/notify-teacher-curriculum-complete.ts <curriculumId>
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { config } from 'dotenv'
import { notifyTeacherCurriculumMaterialsComplete } from '../src/lib/notifications/notify-curriculum-materials-complete'

const cwd = process.cwd()
if (existsSync(resolve(cwd, '.env'))) config({ path: resolve(cwd, '.env') })
if (existsSync(resolve(cwd, '.env.local'))) config({ path: resolve(cwd, '.env.local'), override: true })

const curriculumId = String(process.argv[2] ?? '').trim()
if (!curriculumId) {
  console.error('Thiếu mã giáo trình.')
  process.exit(1)
}

notifyTeacherCurriculumMaterialsComplete(curriculumId)
  .then((ok) => {
    console.log(ok ? `Đã gửi thông báo giáo trình ${curriculumId}` : `Chưa gửi (chưa đủ tài liệu hoặc đã gửi rồi): ${curriculumId}`)
    process.exit(ok ? 0 : 2)
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  })
