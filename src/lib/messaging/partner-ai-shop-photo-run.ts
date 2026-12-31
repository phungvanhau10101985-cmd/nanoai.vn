import { GoogleGenerativeAI } from '@google/generative-ai'
import { fetchCustomerCareTranscriptLinesFromPg } from '@/lib/db/customer-care-pg'
import {
  fetchPartnerInventoryRowByComparableSkuFromPg,
  fetchPartnerInventoryRowByIdForPartnerFromPg,
} from '@/lib/db/messaging-partner-inventory-pg'
import { pgQuery } from '@/lib/db/pg-query'
import { geminiProductSearchFromImageBufferViaVectorDb } from '@/lib/messaging/partner-gemini-image-search'
import {
  cropRectForBox,
  mergePhotoCandidates,
  pageProductSlugFromLandingUrl,
  parseShopPhotoReading,
  pickShopPhotoProduct,
  productNameHead,
  sameProductName,
  SHOP_PHOTO_READ_PROMPT,
  type ShopPhotoCandidate,
  type ShopPhotoPick,
  type ShopPhotoReading,
} from '@/lib/messaging/partner-ai-shop-photo'
import { pageSkuFromLandingUrl } from '@/lib/messaging/partner-ai-thread-product'
import { trackFromUsageMetadata } from '@/lib/track-ai-usage'

type StoredRow = {
  id: string
  name?: string | null
  sku?: string | null
  image_url?: string | null
  product_url?: string | null
  price_hint?: string | null
}

export function photoCandidateFromRow(row: StoredRow): ShopPhotoCandidate {
  return {
    inventoryId: row.id,
    name: String(row.name ?? '').trim(),
    sku: row.sku?.trim() || null,
    image_url: String(row.image_url ?? '').trim(),
    ...(row.product_url?.trim() ? { product_url: row.product_url.trim() } : {}),
    ...(row.price_hint?.trim() ? { price_hint: row.price_hint.trim() } : {}),
  }
}

export async function readShopPhoto(buf: Buffer, mime: string): Promise<ShopPhotoReading | null> {
  const apiKey = process.env.GOOGLE_API_KEY?.trim()
  if (!apiKey) return null
  try {
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      } as never,
    })
    const res = await model.generateContent(
      [SHOP_PHOTO_READ_PROMPT, { inlineData: { data: buf.toString('base64'), mimeType: mime } }] as never,
      { timeout: 20_000 }
    )
    void trackFromUsageMetadata(res.response.usageMetadata, 'gemini-2.5-flash', 'messaging-shop-photo-read', null)
    return parseShopPhotoReading(res.response.text())
  } catch (e) {
    console.warn('[shop-photo] read', e instanceof Error ? e.message : e)
    return null
  }
}

async function cropPhoto(buf: Buffer, reading: ShopPhotoReading): Promise<Buffer | null> {
  try {
    const sharp = (await import('sharp')).default
    const upright = await sharp(buf).rotate().toBuffer()
    const meta = await sharp(upright).metadata()
    const rect = cropRectForBox(reading.box, meta.width ?? 0, meta.height ?? 0)
    return rect ? await sharp(upright).extract(rect).jpeg({ quality: 90 }).toBuffer() : null
  } catch (e) {
    console.warn('[shop-photo] crop', e instanceof Error ? e.message : e)
    return null
  }
}

async function pageProduct(partnerId: string, landingUrl: string | null | undefined): Promise<ShopPhotoCandidate | null> {
  const sku = pageSkuFromLandingUrl(landingUrl)
  const bySku = sku ? await fetchPartnerInventoryRowByComparableSkuFromPg(partnerId, sku) : null
  if (bySku) return photoCandidateFromRow(bySku)
  const slug = pageProductSlugFromLandingUrl(landingUrl)
  if (!slug) return null
  const hit = await pgQuery<{ id: string }>(
    `select id from public.messaging_partner_inventory
     where partner_id = $1::uuid and lower(split_part(product_url, '?', 1)) like '%/products/' || $2
     limit 2`,
    [partnerId, slug.replace(/[\\%_]/g, '\\$&')]
  )
  const row = hit.length === 1 ? await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, String(hit[0].id)) : null
  return row ? photoCandidateFromRow(row) : null
}

/** Mẫu có đúng tên in trên ảnh hoặc khách dán vào. Nhiều mẫu trùng tên thì chỉ nhận mẫu cũng có trong kết quả tìm bằng ảnh. */
export async function productByWrittenName(
  partnerId: string,
  readName: string,
  candidates: ShopPhotoCandidate[]
): Promise<ShopPhotoCandidate | null> {
  const head = productNameHead(readName)
  if (!head) return null
  const rows = await pgQuery<StoredRow>(
    `select id, name, sku, image_url, product_url, price_hint from public.messaging_partner_inventory
     where partner_id = $1::uuid and name ilike $2 limit 12`,
    [partnerId, `${head.replace(/[\\%_]/g, '\\$&')}%`]
  )
  const same = rows.filter((row) => sameProductName(readName, String(row.name ?? '')) && !String(row.sku ?? '').includes('/'))
  if (same.length === 1) return photoCandidateFromRow({ ...same[0], id: String(same[0].id) })
  return candidates.find((c) => same.some((row) => String(row.id) === c.inventoryId)) ?? null
}

export type ShopPhotoOutcome = ShopPhotoPick<ShopPhotoCandidate> & {
  reading: ShopPhotoReading
  /** Giống nhất đứng trước. */
  candidates: ShopPhotoCandidate[]
}

/** Ảnh chưa khớp chắc mẫu nào: đọc xem là ảnh gì, cắt đúng món đồ rồi tìm lại, đối chiếu với trang khách đang mở. */
export async function resolveShopPhoto(input: {
  partnerId: string
  buf: Buffer
  mime: string
  candidates: ShopPhotoCandidate[]
  landingUrl: string | null | undefined
  caption: string
  maxResults: number
  userId: string | null
}): Promise<ShopPhotoOutcome | null> {
  const reading = await readShopPhoto(input.buf, input.mime)
  if (!reading) return null
  const none = { picked: null, match: null, closest: null }
  /** «other» mà có ảnh món đồ: ảnh chụp qua ứng dụng chat khác, vẫn tìm mẫu. */
  const looksForProduct =
    reading.kind === 'product' || reading.kind === 'shop_page' || (reading.kind === 'other' && reading.box !== null)
  if (!looksForProduct) return { ...none, reading, candidates: [] }
  const crop = await cropPhoto(input.buf, reading)
  const [again, page] = await Promise.all([
    crop
      ? geminiProductSearchFromImageBufferViaVectorDb(crop, input.partnerId, {
          maxResults: input.maxResults,
          userId: input.userId,
        })
      : null,
    pageProduct(input.partnerId, input.landingUrl),
  ])
  const candidates = mergePhotoCandidates(input.candidates, again?.candidates ?? [])
  const named =
    reading.kind === 'shop_page' && reading.productName
      ? await productByWrittenName(input.partnerId, reading.productName, candidates)
      : null
  const pick = pickShopPhotoProduct({
    kind: reading.kind,
    candidates,
    page,
    named,
    hasProductPhoto: reading.box !== null,
    hasQuestion: input.caption.trim().length > 0,
  })
  return { ...pick, reading, candidates }
}

const PHOTO_READ_WAIT_MS = 45_000
const PHOTO_FRESH_MS = 75_000

/** Khách vừa gửi ảnh và ảnh đó còn đang được đọc. */
export function photoStillBeingRead(
  lines: Array<{ direction: string; created_at: string; raw_payload: unknown }>,
  now: number
): boolean {
  return lines.some((line) => {
    if (line.direction !== 'inbound' || now - Date.parse(line.created_at) > PHOTO_FRESH_MS) return false
    const raw = line.raw_payload as { photo_reading?: unknown; photo_read_at?: unknown } | null
    return raw?.photo_reading === true && !raw.photo_read_at
  })
}

/** Khách gửi ảnh rồi nhắn ngay: đợi đọc xong ảnh để câu trả lời theo đúng ảnh đó. */
export async function waitForPhotoRead(conversationId: string): Promise<void> {
  const until = Date.now() + PHOTO_READ_WAIT_MS
  while (Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    if (!(await photoReadPending(conversationId))) return
  }
}

export async function photoReadPending(conversationId: string): Promise<boolean> {
  return photoStillBeingRead((await fetchCustomerCareTranscriptLinesFromPg(conversationId, 8)) ?? [], Date.now())
}
