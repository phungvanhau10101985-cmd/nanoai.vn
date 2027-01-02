/**
 * Cân nặng lấy từ trang nguồn (Vipomall, PandaMall) và từ chữ trên ảnh. Tất cả đưa về kg.
 *
 * Đối chiếu trên sản phẩm thật:
 * - `weight` của từng mã hàng trên Vipomall là kg, tính cả bao bì. `0`, `0.001`, hoặc đúng `1` mà
 *   không kèm kích thước gói là số người bán điền cho có.
 * - Cân nặng người mặc theo size là 斤 (jin, «cân Trung Quốc»), 1斤 = 0,5 kg. Trên ảnh bảng size
 *   thường chỉ ghi «体重 90-120» mà không ghi đơn vị.
 */

const NUM = '\\d+(?:[.,]\\d+)?'
const SEP = '[-~–—－～至到]+'
const JIN_UNIT = '(?:市斤|斤|jins?(?![\\p{L}\\d])|cân\\s+(?:Trung\\s+Quốc|TQ)(?!\\p{L}))'

const JIN_RANGE_RE = new RegExp(`(${NUM})\\s*(?:${JIN_UNIT}\\s*)?${SEP}\\s*(${NUM})\\s*${JIN_UNIT}`, 'giu')
const JIN_SINGLE_RE = new RegExp(`(${NUM})\\s*${JIN_UNIT}`, 'giu')

function toNumber(raw: string): number {
  return Number(raw.replace(',', '.'))
}

export function formatKgNumber(kg: number): string {
  const digits = kg < 0.1 ? 3 : 2
  return String(Number(kg.toFixed(digits))).replace('.', ',')
}

/** «85-105斤», «90 jin», «85–105 cân Trung Quốc» → kg. 公斤 và kg giữ nguyên. */
export function jinTextToKg(text: string): string {
  return String(text || '')
    .replace(JIN_RANGE_RE, (_m, a: string, b: string) => `${formatKgNumber(toNumber(a) / 2)}-${formatKgNumber(toNumber(b) / 2)} kg`)
    .replace(JIN_SINGLE_RE, (_m, a: string) => `${formatKgNumber(toNumber(a) / 2)} kg`)
}

export type SourceSkuWeight = {
  weight_kg: number | null
  package_cm: [number, number, number] | null
}

/** Cân nặng mã hàng dùng được để nói với khách. Số điền cho có thì trả về null. */
export function reliableSkuWeightKg(sku: SourceSkuWeight): number | null {
  const kg = sku.weight_kg
  if (kg == null || !Number.isFinite(kg) || kg <= 0.01) return null
  const box = sku.package_cm
  const volume = box ? box[0] * box[1] * box[2] : 0
  if (kg === 1 && !volume) return null
  // Trên 50 kg gần như chắc là gõ nhầm gram, trừ khi gói hàng đủ to.
  if (kg > 50 && (!volume || (kg * 1000) / volume > 2)) return null
  return kg
}

const WEIGHT_NAME_RE = /(?:trọng|khối)\s*lượng|cân nặng|净重|毛重|单重|重量|(?:^|[^\p{L}])weight(?!\p{L})/iu
const NOT_PRODUCT_WEIGHT_RE = /vải|phù hợp|đề xuất|khuyến nghị|người mặc|cơ thể|克重|体重|适合|建议/iu
const GROSS_NAME_RE = /cả bì|bao bì|đóng gói|毛重|gross/iu

export function isProductWeightName(name: string): boolean {
  return WEIGHT_NAME_RE.test(name) && !NOT_PRODUCT_WEIGHT_RE.test(name)
}

type WeightUnit = 'kg' | 'jin' | 'g' | null

function weightUnit(value: string): WeightUnit {
  if (/公斤|千克|(?:^|[^\p{L}])(?:kgs?|kilograms?|ki-?lô(?:gam)?)(?!\p{L})/iu.test(value)) return 'kg'
  if (new RegExp(JIN_UNIT, 'iu').test(value)) return 'jin'
  if (/克|(?:^|[^\p{L}])(?:g|gr|grams?|gam)(?!\p{L})/iu.test(value)) return 'g'
  return null
}

/**
 * Giá trị «Trọng lượng» của trang nguồn → chữ kg, hoặc null khi không chắc đơn vị.
 * Số không kèm đơn vị, và số kg mà trang dịch nhầm từ 斤, đều đối chiếu với cân nặng mã hàng (kg, cả bao bì).
 */
export function supplierWeightText(name: string, value: string, skuWeightsKg: readonly number[]): string | null {
  const nums = [...String(value || '').matchAll(new RegExp(NUM, 'g'))].map((m) => toNumber(m[0])).filter((n) => n > 0)
  if (!nums.length || nums.length > 2) return null
  const top = Math.max(...nums)
  const gross = skuWeightsKg.length ? Math.max(...skuWeightsKg) : null
  let factor: number | null = null
  const unit = weightUnit(value)
  if (unit === 'g') factor = 0.001
  else if (unit === 'jin') factor = 0.5
  else if (unit === 'kg') {
    factor = gross != null && top > gross * 1.5 && top / 2 <= gross * 1.15 ? 0.5 : 1
  } else if (gross != null) {
    const fits = [1, 0.5, 0.001]
      .map((f) => ({ f, ratio: (top * f) / gross }))
      .filter(({ ratio }) => ratio >= 0.5 && ratio <= 1.1)
      .sort((a, b) => Math.abs(1 - a.ratio) - Math.abs(1 - b.ratio))
    factor = fits[0]?.f ?? null
  }
  if (factor == null) return null
  const f = factor
  const kgs = nums.map((n) => n * f)
  if (kgs.some((kg) => kg <= 0.001 || kg > 500)) return null
  const text = `${kgs.map(formatKgNumber).join('-')} kg`
  return GROSS_NAME_RE.test(name) ? `${text} (tính cả bao bì)` : text
}

/** «khoảng 0,92-1,1 kg» từ cân nặng các mã hàng, tính cả bao bì. */
export function skuWeightSummary(skus: readonly SourceSkuWeight[]): string | null {
  const kgs = skus.map(reliableSkuWeightKg).filter((kg): kg is number => kg != null)
  if (!kgs.length) return null
  const min = Math.min(...kgs)
  const max = Math.max(...kgs)
  const text = formatKgNumber(min) === formatKgNumber(max) ? formatKgNumber(min) : `${formatKgNumber(min)}-${formatKgNumber(max)}`
  return `khoảng ${text} kg, tính cả bao bì`
}

/**
 * Đơn vị của dãy cân nặng người mặc khi ảnh không ghi. `heightsCm` là dãy chiều cao cùng bảng, nếu có.
 * Không chắc thì trả về null để bỏ dòng đó, không đoán.
 */
export function wearerWeightUnit(weights: readonly number[], heightsCm: readonly number[] = []): 'kg' | 'jin' | null {
  const nums = weights.filter((n) => Number.isFinite(n) && n > 0)
  if (!nums.length) return null
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const heights = heightsCm.filter((h) => h >= 50 && h <= 210)
  if (heights.length) {
    const m = Math.min(...heights) / 100
    const top = m < 1.4 ? 21 : 29
    const healthy = (kg: number) => kg / (m * m) >= 11.5 && kg / (m * m) <= top
    const asKg = healthy(min)
    const asJin = healthy(min / 2)
    if (asKg !== asJin) return asKg ? 'kg' : 'jin'
  }
  if (min >= 75 || (min >= 70 && max >= 130)) return 'jin'
  if (min >= 38 && max >= 55 && max <= 100) return 'kg'
  return null
}
