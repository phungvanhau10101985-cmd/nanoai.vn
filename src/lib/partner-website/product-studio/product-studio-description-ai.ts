import { deepseekPartnerChat } from '@/lib/messaging/partner-ai-llm'
import type { WebLocale } from '@/lib/i18n/config'
import type { ProductStudioJobPayload } from '@/lib/partner-website/product-studio/product-studio-types'

/**
 * PS.7 — DeepSeek viết mô tả sản phẩm cuối (chỉ gọi khi merchant để trống mô tả lúc publish).
 * Viết theo `locale` shop (không hardcode tiếng Việt như 188) + brand voice = tên shop thật
 * (không hardcode "188.com.vn").
 */

const LOCALE_LANGUAGE_NAME: Record<WebLocale, string> = {
  vi: 'Vietnamese (Tiếng Việt)',
  en: 'English',
  zh: 'Chinese Simplified (简体中文)',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
}

export async function generateProductStudioDescription(
  payload: ProductStudioJobPayload,
  productName: string,
  locale: WebLocale,
  brandName: string,
  industryKey?: string | null
): Promise<string | null> {
  const lang = LOCALE_LANGUAGE_NAME[locale] ?? LOCALE_LANGUAGE_NAME.vi
  const isMachinery =
    industryKey === 'machinery' ||
    /\b(máy\s+hàn|máy\s+nén|máy\s+cắt|máy\s+khoan|máy\s+mài|cnc|380v|220v|cờ\s+lê|vòng\s+bi|mũi\s+khoan|chip\s+tiện)\b/i.test(
      productName
    )
  const attrs = [
    payload.material ? `material/build: ${payload.material}` : '',
    payload.style ? `power/spec: ${payload.style}` : '',
    !isMachinery && payload.gender ? `for: ${payload.gender}` : '',
    payload.sizes?.length ? `${isMachinery ? 'specifications' : 'sizes'}: ${payload.sizes.join(', ')}` : '',
    payload.colors?.length
      ? `${isMachinery ? 'configurations' : 'colors'}: ${payload.colors.map((c) => c.name).join(', ')}`
      : '',
    payload.notes ? `admin note: ${payload.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const system = isMachinery
    ? `You are an industrial machinery & MRO technical copywriter for "${brandName}". Write accurate, authoritative engineering product descriptions using ONLY the facts given — never invent power ratings, certifications, or specs. Do NOT use fashion/apparel words. Write entirely in ${lang}.`
    : `You are an e-commerce copywriter for the online shop "${brandName}". Write honest, persuasive
product descriptions using ONLY the facts given — never invent specs, certifications, or claims. Write
entirely in ${lang}. NEVER mention SKU/internal codes.`
  const user = `Product name: ${productName}
${attrs}

Task: write a product listing description (60-120 words) highlighting the material/style/use-case benefits
naturally, ending with a soft call to action. Plain text only, no markdown, no headings.
Return ONLY the description text.`

  const r = await deepseekPartnerChat(system, user, { feature: 'product-studio-description-ai', userId: null })
  if (r.error || !r.text) {
    console.warn('[product-studio-description-ai] failed', r.error)
    return null
  }
  return r.text.trim().slice(0, 3000)
}
