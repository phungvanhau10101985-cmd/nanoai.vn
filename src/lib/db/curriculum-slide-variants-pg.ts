import { createHash } from 'crypto'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import {
  BILINGUAL_VARIANT_CODE,
  serializeSlidesTextForHash,
  type SlideTextInput,
  type SlideVariantCode,
} from '@/app/tao-giao-trinh/lib/slide-bilingual-variant'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type CurriculumSlideVariantRowPg = {
  id: string
  curriculum_id: string
  lesson_no: number
  variant_code: string
  source_hash: string
  slides_json: unknown
  source_model: string | null
  usage_count: number
}

export function computeSlidesTextSourceHash(slides: SlideTextInput[], modePrefix?: string): string {
  const serialized = serializeSlidesTextForHash(slides)
  const payload = modePrefix ? `${modePrefix}\n${serialized}` : serialized
  return createHash('sha256').update(payload).digest('hex')
}

export function isValidCurriculumUuid(id?: string | null): id is string {
  return typeof id === 'string' && UUID_RE.test(id.trim())
}

export async function fetchCurriculumSlideVariantPg(params: {
  curriculumId: string
  lessonNo: number
  variantCode?: SlideVariantCode
  sourceHash: string
}): Promise<CurriculumSlideVariantRowPg | null> {
  if (!isPgConfigured() || !isValidCurriculumUuid(params.curriculumId)) return null
  const lessonNo = Math.max(1, Math.floor(Number(params.lessonNo) || 1))
  const variantCode = params.variantCode ?? BILINGUAL_VARIANT_CODE
  try {
    return await pgQueryOne<CurriculumSlideVariantRowPg>(
      `select
         id::text as id,
         curriculum_id::text as curriculum_id,
         lesson_no,
         variant_code,
         source_hash,
         slides_json,
         source_model,
         usage_count
       from public.worksheet_curriculum_lesson_slide_variants
       where curriculum_id = $1::uuid
         and lesson_no = $2::int
         and variant_code = $3
         and source_hash = $4
       limit 1`,
      [params.curriculumId.trim(), lessonNo, variantCode, params.sourceHash]
    )
  } catch (e) {
    console.error('[curriculum-slide-variants-pg] fetchCurriculumSlideVariantPg', e)
    return null
  }
}

export async function touchCurriculumSlideVariantUsagePg(id: string): Promise<void> {
  if (!isPgConfigured() || !isValidCurriculumUuid(id)) return
  try {
    await pgQuery(
      `update public.worksheet_curriculum_lesson_slide_variants
       set usage_count = usage_count + 1,
           last_used_at = now(),
           updated_at = now()
       where id = $1::uuid`,
      [id]
    )
  } catch (e) {
    console.warn('[curriculum-slide-variants-pg] touchCurriculumSlideVariantUsagePg', e)
  }
}

export async function upsertCurriculumSlideVariantPg(params: {
  curriculumId: string
  lessonNo: number
  variantCode?: SlideVariantCode
  sourceHash: string
  slidesJson: unknown
  sourceModel?: string | null
  createdBy?: string | null
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!isPgConfigured()) return { ok: false, message: 'Database not configured' }
  if (!isValidCurriculumUuid(params.curriculumId)) {
    return { ok: false, message: 'Invalid curriculumId' }
  }
  const lessonNo = Math.max(1, Math.floor(Number(params.lessonNo) || 1))
  const variantCode = params.variantCode ?? BILINGUAL_VARIANT_CODE
  const createdBy = isValidCurriculumUuid(params.createdBy) ? params.createdBy.trim() : null

  try {
    await pgQuery(
      `insert into public.worksheet_curriculum_lesson_slide_variants (
         curriculum_id,
         lesson_no,
         variant_code,
         source_hash,
         slides_json,
         source_model,
         created_by,
         usage_count,
         last_used_at,
         updated_at
       ) values ($1::uuid, $2::int, $3, $4, $5::jsonb, $6, $7::uuid, 1, now(), now())
       on conflict (curriculum_id, lesson_no, variant_code, source_hash) do update set
         slides_json = excluded.slides_json,
         source_model = coalesce(excluded.source_model, public.worksheet_curriculum_lesson_slide_variants.source_model),
         last_used_at = now(),
         updated_at = now()`,
      [
        params.curriculumId.trim(),
        lessonNo,
        variantCode,
        params.sourceHash,
        JSON.stringify(params.slidesJson),
        params.sourceModel ?? null,
        createdBy,
      ]
    )
    return { ok: true }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[curriculum-slide-variants-pg] upsertCurriculumSlideVariantPg', e)
    return { ok: false, message: msg }
  }
}
