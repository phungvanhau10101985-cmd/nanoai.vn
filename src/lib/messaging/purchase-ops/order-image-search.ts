/**
 * Tìm đơn bằng ảnh / theo nghĩa câu mô tả (Gemini Embedding).
 * Port 1:1 từ 188-com-vn/backend/app/services/order_image_search.py, cô lập theo partner_id.
 */
import sharp from 'sharp'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { clipGeminiError, geminiJsonHeaders, geminiModelUrl } from '@/lib/ai/gemini-http'
import { fetchRemoteImageForCatalog } from '@/lib/fetch-image-1688'

const MODEL = process.env.GEMINI_IMAGE_EMBED_MODEL?.trim() || 'gemini-embedding-2-preview'
const DIM = 768
const IMAGE_SIDE = 512
export const MODEL_VERSION = `${MODEL}:${DIM}:${IMAGE_SIDE}`

const MAX_ATTEMPTS = 4
const RETRY_AFTER_MS = 60 * 60 * 1000
const SYNC_ON_SEARCH_BATCH = 24
export const MAX_RESULTS = 300
export const MIN_RESULTS = 20
export const IMAGE_SCORE_MARGIN = 0.20
export const TEXT_SCORE_MARGIN = 0.06

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '').trim()
}

export function isOrderImageSearchConfigured(): boolean {
  return Boolean(getGeminiApiKey())
}

function normalizeVector(values: number[]): Float32Array {
  const arr = new Float32Array(values.length)
  let sumSq = 0
  for (let i = 0; i < values.length; i += 1) {
    const v = Number(values[i]) || 0
    arr[i] = v
    sumSq += v * v
  }
  const norm = Math.sqrt(sumSq)
  if (!norm || values.length !== DIM) {
    throw new Error('Gemini trả vector không hợp lệ')
  }
  for (let i = 0; i < arr.length; i += 1) arr[i] = arr[i]! / norm
  return arr
}

async function embedPart(part: Record<string, unknown>, retries = 2): Promise<Float32Array> {
  const apiKey = getGeminiApiKey()
  if (!apiKey) throw new Error('Chưa cấu hình GEMINI_API_KEY trên server.')
  const url = geminiModelUrl(MODEL, 'embedContent')
  let lastDetail = ''
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: geminiJsonHeaders(apiKey),
        body: JSON.stringify({ content: { parts: [part] }, outputDimensionality: DIM }),
        signal: AbortSignal.timeout(25_000),
      })
      if (res.ok) {
        const json = (await res.json()) as { embedding?: { values?: number[] } }
        const vals = json?.embedding?.values
        if (!Array.isArray(vals)) throw new Error('Gemini trả vector trống')
        return normalizeVector(vals)
      }
      const text = await res.text().catch(() => '')
      lastDetail = `HTTP ${res.status}: ${clipGeminiError(text, apiKey, 200)}`
      if (res.status === 400 && 'inlineData' in part) {
        throw new RangeError(lastDetail)
      }
      if (res.status !== 429 && res.status < 500) break
    } catch (err) {
      if (err instanceof RangeError) throw err
      lastDetail = err instanceof Error ? err.message : String(err)
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
    }
  }
  throw new Error(lastDetail || 'Gemini tạm thời không phản hồi')
}

export async function embedOrderImageBytes(raw: Buffer): Promise<Float32Array> {
  let jpeg: Buffer
  try {
    jpeg = await sharp(raw)
      .rotate()
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .resize({ width: IMAGE_SIDE, height: IMAGE_SIDE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer()
  } catch {
    throw new RangeError('File không phải ảnh đọc được')
  }
  return embedPart({
    inlineData: {
      mimeType: 'image/jpeg',
      data: jpeg.toString('base64'),
    },
  })
}

export async function embedOrderSearchText(text: string): Promise<Float32Array> {
  return embedPart({ text })
}

function vectorToBuffer(vec: Float32Array): Buffer {
  return Buffer.from(vec.buffer, vec.byteOffset, vec.byteLength)
}

function bufferToVector(buf: Buffer | Uint8Array): Float32Array {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf)
  const out = new Float32Array(DIM)
  for (let i = 0; i < DIM; i += 1) {
    out[i] = bytes.readFloatLE(i * 4)
  }
  return out
}

function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0
  for (let i = 0; i < DIM; i += 1) sum += a[i]! * b[i]!
  return sum
}

/** Tạo sẵn vector cho một nhóm nhỏ ảnh trong đơn chưa có vector của shop. */
async function warmPartnerOrderImageVectors(partnerId: string, limit = SYNC_ON_SEARCH_BATCH): Promise<void> {
  const retryBefore = new Date(Date.now() - RETRY_AFTER_MS).toISOString()
  const rows = await pgQuery<{ image_url: string }>(
    `select l.product_image_url as image_url
     from public.messaging_partner_order_lines l
     join public.messaging_partner_orders o on o.id = l.order_id
     left join public.messaging_partner_order_image_vectors v on v.image_url = l.product_image_url
     where o.partner_id = $1
       and coalesce(nullif(btrim(l.product_image_url), ''), '') <> ''
       and (
         v.id is null
         or v.model_version <> $2
         or (v.vector is null and v.attempts < $3 and v.updated_at < $4::timestamptz)
       )
     group by l.product_image_url
     order by max(o.created_at) desc
     limit $5`,
    [partnerId, MODEL_VERSION, MAX_ATTEMPTS, retryBefore, limit],
  )
  for (const row of rows) {
    const rawUrl = row.image_url.trim()
    const absUrl = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl
    if (!/^https?:\/\//i.test(absUrl)) {
      await pgQuery(
        `insert into public.messaging_partner_order_image_vectors (image_url, vector, model_version, attempts, error, updated_at)
         values ($1, null, $2, $3, 'URL ảnh không hợp lệ', now())
         on conflict (image_url) do update set vector = null, model_version = excluded.model_version,
           attempts = least($3, messaging_partner_order_image_vectors.attempts + 1),
           error = excluded.error, updated_at = now()`,
        [rawUrl, MODEL_VERSION, MAX_ATTEMPTS],
      )
      continue
    }
    try {
      const fetched = await fetchRemoteImageForCatalog(absUrl)
      if (!fetched?.buf?.length) {
        throw new RangeError('Không tải được ảnh')
      }
      const vec = await embedOrderImageBytes(fetched.buf)
      await pgQuery(
        `insert into public.messaging_partner_order_image_vectors (image_url, vector, model_version, attempts, error, updated_at)
         values ($1, $2, $3, 1, null, now())
         on conflict (image_url) do update set vector = excluded.vector, model_version = excluded.model_version,
           attempts = 1, error = null, updated_at = now()`,
        [rawUrl, vectorToBuffer(vec), MODEL_VERSION],
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300)
      await pgQuery(
        `insert into public.messaging_partner_order_image_vectors (image_url, vector, model_version, attempts, error, updated_at)
         values ($1, null, $2, 1, $3, now())
         on conflict (image_url) do update set vector = null, model_version = excluded.model_version,
           attempts = messaging_partner_order_image_vectors.attempts + 1,
           error = excluded.error, updated_at = now()`,
        [rawUrl, MODEL_VERSION, msg],
      )
    }
  }
}

export async function getPartnerOrderImageVectorProgress(
  partnerId: string,
): Promise<{ ready: number; total: number }> {
  const row = await pgQueryOne<{ ready: string; total: string }>(
    `select
       count(distinct case when v.vector is not null and v.model_version = $2 then l.product_image_url end)::text as ready,
       count(distinct case when coalesce(nullif(btrim(l.product_image_url), ''), '') <> '' then l.product_image_url end)::text as total
     from public.messaging_partner_order_lines l
     join public.messaging_partner_orders o on o.id = l.order_id
     left join public.messaging_partner_order_image_vectors v on v.image_url = l.product_image_url
     where o.partner_id = $1`,
    [partnerId, MODEL_VERSION],
  )
  return {
    ready: Number(row?.ready ?? 0),
    total: Number(row?.total ?? 0),
  }
}

export async function visualSearchPartnerOrderItems(input: {
  partnerId: string
  fileBytes?: Buffer
  queryText?: string
}): Promise<{ item_ids: string[]; images_ready: number; images_total: number }> {
  const isImage = Boolean(input.fileBytes && input.fileBytes.length > 0)
  const queryVec = isImage
    ? await embedOrderImageBytes(input.fileBytes!)
    : await embedOrderSearchText((input.queryText || '').trim())
  await warmPartnerOrderImageVectors(input.partnerId, SYNC_ON_SEARCH_BATCH).catch(() => {})

  const rows = await pgQuery<{ item_id: string; vector: Buffer }>(
    `select l.id as item_id, v.vector
     from public.messaging_partner_order_lines l
     join public.messaging_partner_orders o on o.id = l.order_id
     join public.messaging_partner_order_image_vectors v on v.image_url = l.product_image_url
     where o.partner_id = $1
       and v.vector is not null
       and v.model_version = $2
       and octet_length(v.vector) = $3`,
    [input.partnerId, MODEL_VERSION, DIM * 4],
  )
  const progress = await getPartnerOrderImageVectorProgress(input.partnerId)
  if (rows.length === 0) {
    return { item_ids: [], images_ready: progress.ready, images_total: progress.total }
  }

  const scored = rows.map((r) => ({ id: r.item_id, score: dot(queryVec, bufferToVector(r.vector)) }))
  scored.sort((a, b) => b.score - a.score)
  const margin = isImage ? IMAGE_SCORE_MARGIN : TEXT_SCORE_MARGIN
  const top = scored[0]!.score
  const cutoff = top - margin

  const selected: string[] = []
  for (let i = 0; i < scored.length && selected.length < MAX_RESULTS; i += 1) {
    if (scored[i]!.score >= cutoff || selected.length < MIN_RESULTS) {
      selected.push(scored[i]!.id)
    } else {
      break
    }
  }
  return {
    item_ids: selected,
    images_ready: progress.ready,
    images_total: progress.total,
  }
}
