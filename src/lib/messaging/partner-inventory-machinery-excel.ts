import * as XLSX from 'xlsx'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQueryOne } from '@/lib/db/pg-query'
import {
  normalizePartnerPricingMode,
  normalizePartnerShippingProfile,
  normalizePartnerVatMode,
  parsePartnerCompatibleSkus,
  parsePartnerPriceTiers,
  type PartnerPriceTier,
  type PartnerPricingMode,
  type PartnerShippingProfile,
  type PartnerVatMode,
} from '@/lib/partner-website/shop/partner-shop-tier-pricing'

export const MACHINERY_EXCEL_HEADERS_VI = [
  'Mã SKU',
  'Mã Model',
  'Tên máy móc / Vật tư',
  'Thương hiệu',
  'Xuất xứ',
  'Đơn vị tính',
  'Chế độ giá (fixed/quote_only/hybrid)',
  'Giá bán lẻ (VND)',
  'Bậc giá sỉ JSON',
  'Số lượng tối thiểu (MOQ)',
  'Thuế VAT (excluded/included_8/included_10)',
  'Bảo hành (tháng)',
  'Nguồn điện (220v_1p/380v_3p/battery/pneumatic/manual)',
  'Nhóm vận chuyển (standard/heavy_freight)',
  'Tồn kho',
  'Ảnh chính (URL)',
  'SKU Phụ tùng tương thích (phẩy)',
  'Mô tả & Thông số kỹ thuật',
] as const

export type ParsedMachineryExcelRow = {
  sku: string
  modelCode: string
  name: string
  brandName: string
  origin: string
  unitLabel: string
  pricingMode: PartnerPricingMode
  priceAmount: number
  priceTiers: PartnerPriceTier[]
  minOrderQty: number
  vatMode: PartnerVatMode
  warrantyMonths: number
  powerSpec: string
  shippingProfile: PartnerShippingProfile
  stockQty: number
  imageUrl: string
  compatibleSkus: string[]
  description: string
}

export function buildMachineryInventoryExcelTemplateBuffer(): Buffer {
  const sampleRow = [
    'MIG-350P',
    'MIG-350P-380V',
    'Máy hàn MIG công nghiệp 3 pha 380V 350A rùa rời',
    'Jasic WeldPro',
    'Chính hãng CO/CQ',
    'Bộ',
    'hybrid',
    24500000,
    '[{"minQty":2,"unitPrice":23800000},{"minQty":5,"unitPrice":22900000}]',
    1,
    'excluded',
    18,
    '380v_3p',
    'heavy_freight',
    10,
    'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=1200',
    'CUT-107X12-50P,P80-NOZZLE-10SET',
    'Nguồn điện 3 pha 380V, dòng hàn 50-350A, bảo hành điện tử 18 tháng.',
  ]
  const ws = XLSX.utils.aoa_to_sheet([[...MACHINERY_EXCEL_HEADERS_VI], sampleRow])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'machinery_inventory')
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }))
}

export function parseMachineryInventoryExcelBuffer(buffer: Buffer): ParsedMachineryExcelRow[] {
  const wb = XLSX.read(buffer, { type: 'buffer' })
  const firstSheet = wb.SheetNames[0]
  if (!firstSheet) return []
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[firstSheet]!, { header: 1 })
  if (rows.length <= 1) return []

  const out: ParsedMachineryExcelRow[] = []
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]
    if (!Array.isArray(r)) continue
    const sku = String(r[0] ?? '').trim()
    const modelCode = String(r[1] ?? '').trim() || sku
    const name = String(r[2] ?? '').trim()
    if (!sku && !name) continue
    let rawTiers: unknown = []
    const tiersCell = String(r[8] ?? '').trim()
    if (tiersCell.startsWith('[')) {
      try {
        rawTiers = JSON.parse(tiersCell)
      } catch {
        rawTiers = []
      }
    }
    const compatRaw = String(r[16] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    out.push({
      sku: sku || modelCode,
      modelCode,
      name: name || sku,
      brandName: String(r[3] ?? '').trim(),
      origin: String(r[4] ?? '').trim(),
      unitLabel: String(r[5] ?? '').trim() || 'Cái',
      pricingMode: normalizePartnerPricingMode(r[6]),
      priceAmount: Math.max(0, Math.round(Number(r[7] ?? 0) || 0)),
      priceTiers: parsePartnerPriceTiers(rawTiers),
      minOrderQty: Math.max(1, Math.floor(Number(r[9] ?? 1) || 1)),
      vatMode: normalizePartnerVatMode(r[10]),
      warrantyMonths: Math.max(0, Math.floor(Number(r[11] ?? 0) || 0)),
      powerSpec: String(r[12] ?? '').trim(),
      shippingProfile: normalizePartnerShippingProfile(r[13]),
      stockQty: Math.max(0, Math.floor(Number(r[14] ?? 0) || 0)),
      imageUrl: String(r[15] ?? '').trim(),
      compatibleSkus: parsePartnerCompatibleSkus(compatRaw),
      description: String(r[17] ?? '').trim(),
    })
  }
  return out
}

export async function upsertMachineryExcelRowsToPg(
  partnerId: string,
  rows: ParsedMachineryExcelRow[]
): Promise<{ upserted: number }> {
  if (!isPgConfigured() || rows.length === 0) return { upserted: 0 }
  let upserted = 0
  for (let i = 0; i < rows.length; i++) {
    const item = rows[i]!
    const priceHint =
      item.pricingMode === 'quote_only'
        ? 'Liên hệ báo giá'
        : `${item.priceAmount.toLocaleString('vi-VN')}đ`
    const existing = await pgQueryOne<{ id: string }>(
      `select id::text from public.messaging_partner_inventory
       where partner_id = $1::uuid and lower(sku) = lower($2) limit 1`,
      [partnerId, item.sku]
    )
    if (existing) {
      await pgQueryOne(
        `update public.messaging_partner_inventory
         set name = $3,
             brand_name = $4,
             origin = $5,
             unit_label = $6,
             pricing_mode = $7,
             price_amount = $8::numeric,
             price_hint = $9,
             price_tiers_json = $10::jsonb,
             min_order_qty = $11,
             vat_mode = $12,
             warranty_months = $13,
             power_spec = $14,
             shipping_profile = $15,
             stock_qty = $16,
             image_url = coalesce(nullif($17, ''), image_url),
             compatible_skus_json = $18::jsonb,
             description = coalesce(nullif($19, ''), description),
             remarketing_id = $20,
             is_active = true,
             updated_at = now()
         where partner_id = $1::uuid and id = $2::uuid returning id`,
        [
          partnerId,
          existing.id,
          item.name,
          item.brandName,
          item.origin,
          item.unitLabel,
          item.pricingMode,
          item.pricingMode === 'quote_only' ? null : item.priceAmount,
          priceHint,
          JSON.stringify(item.priceTiers),
          item.minOrderQty,
          item.vatMode,
          item.warrantyMonths,
          item.powerSpec || null,
          item.shippingProfile,
          item.stockQty,
          item.imageUrl,
          JSON.stringify(item.compatibleSkus),
          item.description,
          item.modelCode,
        ]
      )
    } else {
      await pgQueryOne(
        `insert into public.messaging_partner_inventory (
           partner_id, sku, remarketing_id, name, brand_name, origin,
           unit_label, pricing_mode, price_amount, price_hint, price_tiers_json,
           min_order_qty, vat_mode, warranty_months, power_spec, shipping_profile,
           stock_qty, image_url, compatible_skus_json, description, sort_order, is_active
         ) values (
           $1::uuid, $2, $3, $4, $5, $6,
           $7, $8, $9::numeric, $10, $11::jsonb,
           $12, $13, $14, $15, $16,
           $17, $18, $19::jsonb, $20, $21, true
         ) returning id`,
        [
          partnerId,
          item.sku,
          item.modelCode,
          item.name,
          item.brandName,
          item.origin,
          item.unitLabel,
          item.pricingMode,
          item.pricingMode === 'quote_only' ? null : item.priceAmount,
          priceHint,
          JSON.stringify(item.priceTiers),
          item.minOrderQty,
          item.vatMode,
          item.warrantyMonths,
          item.powerSpec || null,
          item.shippingProfile,
          item.stockQty,
          item.imageUrl || 'https://placehold.co/600x600/f1f5f9/0f172a?text=Machine',
          JSON.stringify(item.compatibleSkus),
          item.description,
          i + 1,
        ]
      )
    }
    upserted += 1
  }
  return { upserted }
}
