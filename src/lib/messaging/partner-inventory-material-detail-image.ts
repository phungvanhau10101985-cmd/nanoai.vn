import type { Database } from '@/types/database.types'
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchImageWith1688Bypass, is1688ImageUrl } from '@/lib/fetch-image-1688'
import {
  fetchPartnerInventoryRowByIdForPartnerFromPg,
  updatePartnerInventoryMaterialDetailImageUrlFromPg,
} from '@/lib/db/messaging-partner-inventory-pg'
import { imageChargeFromForm } from '@/lib/ai/image-engine'
import { runImageContent } from '@/lib/ai/gpt-image'
import { GEMINI_25_FLASH_NO_THINKING, GEMINI_3_PRO_IMAGE } from '@/lib/gemini-config'
import { ensureBunnyWritableBeforeImageModel } from '@/lib/storage/partner-bunny-cdn'
import {
  customerMessageAsksAboutMaterial,
  pickInventoryRowForReferenceImage,
} from '@/lib/messaging/partner-inventory-material-enrichment'
import { uploadPartnerChatImageBuffer } from '@/lib/messaging/guest-chat-image'
import { insertPartnerAiTokenUsage } from '@/lib/messaging/partner-ai-token-usage'
import {
  MATERIAL_QUALITY_INFOGRAPHIC_ASPECT_RATIO,
  buildMaterialQualityInfographicPrompt,
} from '@/lib/partner-website/material-quality-infographic-prompt'
import { trackFromUsageMetadata } from '@/lib/track-ai-usage'

type InvRow = Database['public']['Tables']['messaging_partner_inventory']['Row']

const IMAGE_MODEL = GEMINI_3_PRO_IMAGE.model

function imageLedgerFromUsage(um: { logModel?: string } | undefined): { provider: string; model: string } {
  if (um?.logModel === 'gpt-image-2') return { provider: 'openai', model: 'gpt-image-2' }
  if (um?.logModel === 'NanoAI F1.5K' || um?.logModel === 'NanoAI F2K' || um?.logModel === 'NanoAI F4K') return { provider: 'bfl', model: um.logModel }
  return { provider: 'google', model: IMAGE_MODEL }
}

type ImageEngineChoice = {
  imageEngine?: string | null
  gptQuality?: string | null
}

function pricedEngine(choice?: ImageEngineChoice | null) {
  return imageChargeFromForm(
    {
      get: (name) => {
        if (name === 'imageEngine') return choice?.imageEngine ?? null
        if (name === 'gptQuality') return choice?.gptQuality ?? null
        return null
      },
    },
    0,
  )
}

export type PartnerMaterialDetailFollowup = {
  inventoryId: string
  publicUrl: string
  storagePath: string
  mime: string
  /** Copy ưu điểm chất liệu gửi kèm ảnh trong chat (tăng chuyển đổi). */
  pitchText?: string
}

export type PartnerMaterialDetailImageRequest = {
  inventoryId: string
}

const materialImageInflight = new Map<string, Promise<PartnerMaterialDetailFollowup | null>>()

const INVALID_MATERIAL_PLACEHOLDER_RE = /^(?:nan|null|n\/a|na|undefined|none|-+|—+)$/i

function cleanValidMaterialNote(raw: string | null | undefined): string {
  const s = (raw ?? '').trim()
  if (!s || INVALID_MATERIAL_PLACEHOLDER_RE.test(s)) return ''
  return s
}

export function materialDetailPlanForInventoryRow(row: InvRow): {
  followup: PartnerMaterialDetailFollowup | null
  request: PartnerMaterialDetailImageRequest | null
} {
  const existing = (row.material_detail_image_url ?? '').trim()
  if (/^https?:\/\//i.test(existing)) {
    const material = cleanValidMaterialNote(row.material_note)
    return {
      followup: {
        inventoryId: row.id,
        publicUrl: existing,
        storagePath: '',
        mime: 'image/png',
        pitchText: material ? `Chất liệu: ${material.slice(0, 500)}` : undefined,
      },
      request: null,
    }
  }
  return { followup: null, request: { inventoryId: row.id } }
}

function mergeInventoryTextForPitch(row: InvRow): string {
  return [row.name, cleanValidMaterialNote(row.material_note), row.description, row.consult_note]
    .map((s) => (s ?? '').trim())
    .filter(Boolean)
    .join('\n')
}

function buildMaterialCollagePrompt(row: InvRow): string {
  return buildMaterialQualityInfographicPrompt({
    productName: row.name,
    material: row.material_note,
    description: row.description,
    consultNote: row.consult_note,
    locale: 'vi',
  })
}

/** Copy ngắn ưu điểm chất liệu — gửi kèm ảnh chi tiết trong chat. */
async function generateMaterialDetailSalesPitch(row: InvRow, partnerId: string): Promise<string | null> {
  const catalog = mergeInventoryTextForPitch(row).trim()
  if (catalog.length < 3) return null
  const key = process.env.GOOGLE_API_KEY?.trim()
  if (!key) return null
  const genAI = new GoogleGenerativeAI(key)
  const model = genAI.getGenerativeModel({ model: GEMINI_25_FLASH_NO_THINKING.model })
  const prompt =
    'Bạn là copywriter thời trang e-commerce. Viết 2–3 câu tiếng Việt ngắn gọn về **ưu điểm chất liệu** của sản phẩm — giọng tư vấn thân thiện (em/shop), giúp khách cảm thấy chất liệu **đáng mua** (mềm, bền, thoáng, sang, dễ phối, giữ form…). ' +
    'Chỉ dựa trên dữ liệu shop bên dưới; không bịa loại vải/chất liệu; không hứa y tế, giảm cân hay hiệu quả tuyệt đối. Có thể thêm 1–2 gạch đầu dòng ngắn (mỗi dòng ≤ 8 từ). Không emoji, không URL.\n\n' +
    `Dữ liệu shop:\n${catalog.slice(0, 1800)}`
  try {
    const result = await model.generateContent([{ text: prompt }] as never)
    const response = result.response
    const um = response.usageMetadata
    void insertPartnerAiTokenUsage({
      partner_id: partnerId,
      provider: 'google',
      model: GEMINI_25_FLASH_NO_THINKING.model,
      prompt_tokens: Math.max(0, um?.promptTokenCount ?? 0),
      completion_tokens: Math.max(0, um?.candidatesTokenCount ?? 0),
      total_tokens: Math.max(0, um?.totalTokenCount ?? 0),
      usage_kind: 'material_infer',
    })
    void trackFromUsageMetadata(
      response.usageMetadata,
      GEMINI_25_FLASH_NO_THINKING.model,
      'partner-inventory-material-pitch',
      null,
      null
    )
    const raw = response
      .text()
      .trim()
      .replace(/^["']|["']$/g, '')
      .slice(0, 900)
    return raw.length > 0 ? raw : null
  } catch (e) {
    console.warn('[material-detail-image] sales pitch gen failed', e)
    return null
  }
}

export function buildMaterialDetailImageChatCaption(followup: PartnerMaterialDetailFollowup): string {
  const pitch = followup.pitchText?.trim()
  const lead = '📷 Chi tiết chất liệu & màu sắc (từ ảnh sản phẩm chính).'
  return pitch ? `${lead}\n\n${pitch}` : lead
}

async function fetchImageAsInlinePart(url: string): Promise<{ mimeType: string; data: string } | null> {
  try {
    let buf: Buffer
    let mime = 'image/jpeg'
    if (is1688ImageUrl(url)) {
      buf = await fetchImageWith1688Bypass(url)
    } else {
      const { readSafeOutboundBuffer, safeOutboundFetch } = await import('@/lib/security/safe-outbound-url')
      const res = await safeOutboundFetch(url, { signal: AbortSignal.timeout(25_000), timeoutMs: 25_000 })
      if (!res.ok) return null
      mime = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg'
      if (!mime.startsWith('image/') || mime === 'image/svg+xml') return null
      buf = await readSafeOutboundBuffer(res, 8 * 1024 * 1024)
    }
    if (!buf?.length || buf.length > 8 * 1024 * 1024) return null
    if (buf[0] === 0x89) mime = 'image/png'
    else if (buf[0] === 0xff && buf[1] === 0xd8) mime = 'image/jpeg'
    else if (buf.toString('ascii', 0, 4) === 'RIFF') mime = 'image/webp'
    return { mimeType: mime, data: buf.toString('base64') }
  } catch (e) {
    console.warn('[material-detail-image] fetch ref failed', url.slice(0, 80), e)
    return null
  }
}

async function generateMaterialDetailCollageBuffer(
  productImageUrl: string,
  row: InvRow,
  choice?: ImageEngineChoice | null,
): Promise<{
  buffer: Buffer
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
  provider: string
  model: string
} | null> {
  const priced = pricedEngine(choice)
  if (priced.error) return null
  const key = process.env.GOOGLE_API_KEY?.trim()
  if (priced.engine === 'gemini' && !key) return null
  const inline = await fetchImageAsInlinePart(productImageUrl)
  if (!inline) return null
  const parts = [
    buildMaterialCollagePrompt(row),
    { inlineData: { mimeType: inline.mimeType, data: inline.data } },
  ]
  let model: ReturnType<GoogleGenerativeAI['getGenerativeModel']> | null = null
  if (priced.engine === 'gemini') {
    const genAI = new GoogleGenerativeAI(key!)
    model = genAI.getGenerativeModel({
      model: IMAGE_MODEL,
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
        imageConfig: { imageSize: '2K', aspectRatio: MATERIAL_QUALITY_INFOGRAPHIC_ASPECT_RATIO },
      },
    })
  }
  const safetySettings = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  ]
  try {
    const genResult = await runImageContent({
      engine: priced.engine,
      gptQuality: priced.gptQuality,
      imageQuality: priced.geminiQuality,
      aspectRatio: MATERIAL_QUALITY_INFOGRAPHIC_ASPECT_RATIO,
      parts,
      gemini: () => model!.generateContent(parts as never, { safetySettings } as never),
    })
    const response = genResult.response
    const um = response.usageMetadata as { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number; logModel?: string } | undefined
    const prompt_tokens = Math.max(0, um?.promptTokenCount ?? 0)
    const completion_tokens = Math.max(0, um?.candidatesTokenCount ?? 0)
    const total_tokens = Math.max(0, um?.totalTokenCount ?? prompt_tokens + completion_tokens)
    const ledger = imageLedgerFromUsage(um)
    const imagePartRes = response.candidates?.[0]?.content?.parts?.find((p) => 'inlineData' in p)
    if (!imagePartRes || !('inlineData' in imagePartRes)) return null
    const buffer = Buffer.from((imagePartRes as { inlineData: { data: string } }).inlineData.data, 'base64')
    await trackFromUsageMetadata(response.usageMetadata, IMAGE_MODEL, 'partner-inventory-material-detail-image', null, '2K')
    return { buffer, prompt_tokens, completion_tokens, total_tokens, provider: ledger.provider, model: ledger.model }
  } catch (e) {
    console.warn('[material-detail-image] gemini image gen failed', e)
    return null
  }
}

/**
 * Khi khách hỏi chất liệu: chỉ đọc ảnh collage đã cache. Nếu chưa có, trả một request để worker
 * trả lời chữ trước rồi mới tạo ảnh nền từ đúng `inventory_id`.
 */
export async function enrichInventoryMaterialDetailCollageIfNeeded(
  partnerId: string,
  latestCustomerMessage: string,
  input: {
    explicitSkuRows: InvRow[]
    invForContext: InvRow[]
    selectedRow: InvRow | null
    /** Thẻ sản phẩm AI vừa gửi — neo đúng ảnh chính khi khách hỏi chung. */
    lastConsultedRow: InvRow | null
  }
): Promise<{
  explicitSkuRows: InvRow[]
  invForContext: InvRow[]
  selectedRow: InvRow | null
  materialDetailFollowup: PartnerMaterialDetailFollowup | null
  materialDetailImageRequest: PartnerMaterialDetailImageRequest | null
}> {
  const emptyFollowup = {
    ...input,
    materialDetailFollowup: null as PartnerMaterialDetailFollowup | null,
    materialDetailImageRequest: null as PartnerMaterialDetailImageRequest | null,
  }
  if (!isPgConfigured() || !customerMessageAsksAboutMaterial(latestCustomerMessage)) {
    return emptyFollowup
  }

  const focus = pickInventoryRowForReferenceImage(
    latestCustomerMessage,
    input.explicitSkuRows,
    input.selectedRow,
    input.lastConsultedRow,
    input.invForContext
  )
  if (!focus) return emptyFollowup

  const plan = materialDetailPlanForInventoryRow(focus)
  if (plan.followup) {
    return {
      explicitSkuRows: input.explicitSkuRows,
      invForContext: input.invForContext,
      selectedRow: input.selectedRow,
      materialDetailFollowup: plan.followup,
      materialDetailImageRequest: null,
    }
  }
  return {
    ...emptyFollowup,
    materialDetailImageRequest: plan.request,
  }
}

async function generateInventoryMaterialDetailFollowupByIdUncached(
  partnerId: string,
  inventoryId: string,
  choice?: ImageEngineChoice | null,
): Promise<PartnerMaterialDetailFollowup | null> {
  const row = await fetchPartnerInventoryRowByIdForPartnerFromPg(partnerId, inventoryId)
  if (!row) return null
  const existing = (row.material_detail_image_url ?? '').trim()
  if (/^https?:\/\//i.test(existing)) {
    return {
      inventoryId: row.id,
      publicUrl: existing,
      storagePath: '',
      mime: 'image/png',
      pitchText: row.material_note?.trim() ? `Chất liệu: ${row.material_note.trim().slice(0, 500)}` : undefined,
    }
  }
  const src = (row.image_url ?? '').trim()
  if (!/^https?:\/\//i.test(src)) return null
  const bunnyReady = await ensureBunnyWritableBeforeImageModel(partnerId)
  if (!bunnyReady.ok) {
    console.warn('[material-detail-image] bunny probe', bunnyReady.error)
    return null
  }
  const gen = await generateMaterialDetailCollageBuffer(src, row, choice)
  if (!gen?.buffer.length) return null
  const stored = await storeGeneratedMaterialDetailImage(partnerId, row.id, gen)
  if (!stored) return null
  const pitchText = (await generateMaterialDetailSalesPitch(row, partnerId)) ?? undefined
  return {
    inventoryId: row.id,
    publicUrl: stored.publicUrl,
    storagePath: stored.storagePath,
    mime: 'image/png',
    pitchText,
  }
}

/** Một process chỉ tạo một ảnh cho cùng tenant + inventory; DB URL là cache xuyên process. */
export function generateInventoryMaterialDetailFollowupById(
  partnerId: string,
  inventoryId: string,
  choice?: ImageEngineChoice | null,
): Promise<PartnerMaterialDetailFollowup | null> {
  const engineTag = choice?.imageEngine ? `:${choice.imageEngine}:${choice.gptQuality ?? ''}` : ''
  const key = `${partnerId}:${inventoryId}${engineTag}`
  const current = materialImageInflight.get(key)
  if (current) return current
  const pending = generateInventoryMaterialDetailFollowupByIdUncached(partnerId, inventoryId, choice).finally(() => {
    materialImageInflight.delete(key)
  })
  materialImageInflight.set(key, pending)
  return pending
}

async function storeGeneratedMaterialDetailImage(
  partnerId: string,
  inventoryId: string,
  gen: { buffer: Buffer; prompt_tokens: number; completion_tokens: number; total_tokens: number; provider: string; model: string }
): Promise<{ publicUrl: string; storagePath: string } | null> {
  await insertPartnerAiTokenUsage({
    partner_id: partnerId,
    provider: gen.provider,
    model: gen.model,
    prompt_tokens: gen.prompt_tokens,
    completion_tokens: gen.completion_tokens,
    total_tokens: gen.total_tokens,
    usage_kind: 'image_material_detail',
  })
  const up = await uploadPartnerChatImageBuffer(partnerId, gen.buffer, 'image/png')
  if ('error' in up) {
    console.warn('[material-detail-image] upload failed', up.error)
    return null
  }
  const ok = await updatePartnerInventoryMaterialDetailImageUrlFromPg(partnerId, inventoryId, up.publicUrl)
  if (!ok) return null
  return { publicUrl: up.publicUrl.trim(), storagePath: up.path }
}

/** Tạo lại ảnh chất liệu (bỏ cache) — dùng cho thử SKU / đăng SP. */
export async function regenerateInventoryMaterialDetailImage(
  partnerId: string,
  row: InvRow,
  choice?: ImageEngineChoice | null,
): Promise<PartnerMaterialDetailFollowup | null> {
  const src = (row.image_url ?? '').trim()
  if (!/^https?:\/\//i.test(src)) return null
  const bunnyReady = await ensureBunnyWritableBeforeImageModel(partnerId)
  if (!bunnyReady.ok) {
    console.warn('[material-detail-image] bunny probe', bunnyReady.error)
    return null
  }
  const gen = await generateMaterialDetailCollageBuffer(src, row, choice)
  if (!gen?.buffer.length) return null
  const stored = await storeGeneratedMaterialDetailImage(partnerId, row.id, gen)
  if (!stored) return null
  const pitchText = (await generateMaterialDetailSalesPitch(row, partnerId)) ?? undefined
  return {
    inventoryId: row.id,
    publicUrl: stored.publicUrl,
    storagePath: stored.storagePath,
    mime: 'image/png',
    pitchText,
  }
}
