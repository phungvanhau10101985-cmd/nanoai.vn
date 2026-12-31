import { lookupPartnerWarrantyPublicFromPg } from '@/lib/db/messaging-partner-warranty-pg'
import type { WebLocale } from '@/lib/i18n/config'
import {
  buildAiConsultationBlockFromBusinessProfile,
  type PartnerSiteBusinessProfile,
} from '@/lib/partner-website/shop/partner-site-business-profile'

export type MachineryEngineeringIntentKind =
  | 'warranty_or_repair'
  | 'b2b_rfq_quote'
  | 'spare_parts_match'
  | 'technical_spec_sizing'
  | 'general_machinery'

const WARRANTY_RE =
  /\b(bảo\s*hành|bao\s*hanh|kích\s*hoạt\s*bh|tra\s*cứu\s*bh|sửa\s*chữa|bảo\s*dưỡng|bảo\s*trì|máy\s*lỗi|báo\s*lỗi|serial|s\/n|sn-[a-z0-9-]+|bh-\d{8}-[a-z0-9]+|warranty)\b/i

const B2B_QUOTE_RE =
  /\b(báo\s*giá|bao\s*gia|xin\s*giá\s*sỉ|giá\s*đại\s*lý|hóa\s*đơn\s*đỏ|xuất\s*vat|thuế\s*vat|co\/cq|chứng\s*chỉ\s*xuất\s*xứ|hợp\s*đồng|dự\s*án|thầu|quotation|rfq)\b/i

const SPARE_PARTS_RE =
  /\b(phụ\s*tùng|linh\s*kiện|vật\s*tư\s*tiêu\s*hao|thay\s*thế|bép\s*cắt|điện\s*cực|mảnh\s*chip|dao\s*tiện|đá\s*cắt|chổi\s*than|vòng\s*bi|bạc\s*đạn|lọc\s*dầu|lọc\s*khí|lắp\s*vừa)\b/i

const TECH_SPEC_RE =
  /\b(1\s*pha|3\s*pha|220\s*v|380\s*v|công\s*suất|kw|hp|ngựa|áp\s*suất|bar|mpa|lưu\s*lượng|vòng\/phút|rpm|mô[\s-]*men|n\.m|dày\s*\d+\s*(?:ly|mm)|thông\s*số|datasheet|catalog|bản\s*vẽ)\b/i

export function detectMachineryEngineeringIntent(customerText: string): MachineryEngineeringIntentKind {
  const text = String(customerText ?? '').trim()
  if (!text) return 'general_machinery'
  if (WARRANTY_RE.test(text)) return 'warranty_or_repair'
  if (B2B_QUOTE_RE.test(text)) return 'b2b_rfq_quote'
  if (SPARE_PARTS_RE.test(text)) return 'spare_parts_match'
  if (TECH_SPEC_RE.test(text)) return 'technical_spec_sizing'
  return 'general_machinery'
}

/** Extract Serial (`SN-...`), Ticket (`BH-...`) or Vietnamese phone number from chat message. */
export function extractMachineryWarrantyLookupKey(customerText: string): string | null {
  const text = String(customerText ?? '')
  const serialMatch = text.match(/\b(SN-[A-Z0-9-]{4,24}|BH-\d{8}-[A-Z0-9]{3,10})\b/i)
  if (serialMatch?.[1]) return serialMatch[1].toUpperCase()
  const phoneMatch = text.match(/(?:\+?84|0)[\s.-]*\d[\d\s.-]{7,12}\d/)
  if (phoneMatch?.[0]) {
    const digits = phoneMatch[0].replace(/\D+/g, '')
    if (digits.length >= 9 && digits.length <= 12) return digits
  }
  return null
}

/**
 * Direct factual warranty lookup helper for machinery AI assistant / chat tools.
 */
export async function lookupMachineryWarrantySummaryForChat(
  partnerId: string,
  customerText: string
): Promise<string | null> {
  const key = extractMachineryWarrantyLookupKey(customerText)
  if (!key) return null
  const found = await lookupPartnerWarrantyPublicFromPg(partnerId, key)
  if (found.cards.length === 0 && found.tickets.length === 0) return null

  const lines: string[] = []
  for (const c of found.cards.slice(0, 3)) {
    const exp = c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('vi-VN') : 'Chưa kích hoạt'
    const rem =
      c.remainingDays != null && c.remainingDays > 0
        ? `còn ${c.remainingDays} ngày`
        : c.status
    lines.push(
      `• Máy: ${c.productName} | Serial: ${c.serialNumber} | Hạn BH: ${exp} (${rem})`
    )
  }
  for (const tk of found.tickets.slice(0, 3)) {
    lines.push(
      `• Phiếu KT #${tk.ticketCode} (${tk.productName}): Trạng thái [${tk.status}]${tk.diagnosisNote ? ` — Chẩn đoán: ${tk.diagnosisNote}` : ''}`
    )
  }
  return lines.join('\n')
}

/**
 * Industry-isolated system prompt directive for `industry_key = 'machinery'`.
 * Never uses fashion clothing sizing, height/weight, or virtual try-on instructions.
 */
export function buildMachineryEngineeringSystemDirective(input: {
  brandName: string
  siteSlug?: string | null
  locale?: WebLocale
  intent?: MachineryEngineeringIntentKind
  businessProfile?: PartnerSiteBusinessProfile | null
}): string {
  const slug = String(input.siteSlug ?? '').trim()
  const rfqPath = slug ? `/site/${slug}/rfq` : '/rfq'
  const warrantyPath = slug ? `/site/${slug}/warranty` : '/warranty'
  const intent = input.intent ?? 'general_machinery'

  const base = [
    `[NGỮ CẢNH NGÀNH CƠ KHÍ – MÁY MÓC – VẬT TƯ CÔNG NGHIỆP (${input.brandName})]`,
    `- Bạn là Kỹ sư Tư vấn Kỹ thuật & Kinh doanh B2B/B2C chuyên ngành cơ khí, máy móc thiết bị và vật tư công nghiệp.`,
    `- TUYỆT ĐỐI KHÔNG dùng thuật ngữ thời trang (không hỏi chiều cao, cân nặng, số đo quần áo, màu da, không mời Thử đồ ảo).`,
    `- CHỈ tư vấn thông số kỹ thuật (điện áp 1 pha 220V / 3 pha 380V, công suất kW/HP, áp suất, quy cách, vật liệu gia công, đơn vị tính, bậc giá sỉ, thời hạn bảo hành) dựa trên dữ liệu kho thật; tuyệt đối không tự bịa thông số máy.`,
    `- Nếu sản phẩm có chế độ "Liên hệ báo giá" hoặc khách cần mua số lượng lớn / xuất hóa đơn VAT / chứng từ CO-CQ: mời khách để lại Số điện thoại / Zalo + Tên công ty hoặc gửi yêu cầu tại ${rfqPath} để nhận Bảng báo giá PDF đóng dấu.`,
    `- Nếu khách hỏi tra cứu bảo hành, kích hoạt Serial hoặc báo lỗi máy hỏng: xin Số Serial (S/N) hoặc SĐT mua hàng và hướng dẫn cổng bảo hành điện tử ${warrantyPath}.`,
  ]

  if (intent === 'technical_spec_sizing') {
    base.push(
      `- Ưu tiên làm rõ điều kiện xưởng của khách: nguồn điện sẵn có (1 pha 220V hay 3 pha 380V), vật liệu & chiều dày gia công, tần suất làm việc (dân dụng/công trình hay chạy xưởng liên tục) để chọn đúng công suất máy.`
    )
  } else if (intent === 'spare_parts_match') {
    base.push(
      `- Khách đang tìm phụ tùng thay thế hoặc vật tư tiêu hao: kiểm tra kỹ Mã Model máy hoặc quy cách chuẩn (đường kính cốt, lỗ bép, mã ISO mảnh dao, cỡ ren) để gợi ý đúng phụ tùng tương thích và thông báo bậc giá sỉ khi mua theo hộp/thùng.`
    )
  } else if (intent === 'b2b_rfq_quote') {
    base.push(
      `- Khách có nhu cầu Báo giá B2B / VAT / Dự án: xác nhận danh mục mã hàng + số lượng, xin SĐT/Zalo & Mã số thuế công ty và cung cấp link lập báo giá nhanh ${rfqPath}.`
    )
  } else if (intent === 'warranty_or_repair') {
    base.push(
      `- Khách cần hỗ trợ Bảo hành / Sửa chữa kỹ thuật: ghi nhận triệu chứng lỗi, xin mã Serial (S/N) hoặc SĐT đặt hàng, hướng dẫn quay video/chụp ảnh tem máy gửi tại ${warrantyPath} để kỹ thuật viên xử lý theo quy trình 7 bước.`
    )
  }

  if (input.businessProfile) {
    const profileBlock = buildAiConsultationBlockFromBusinessProfile(
      input.businessProfile,
      input.brandName
    )
    if (profileBlock) base.push(profileBlock)
  }

  return base.join('\n')
}
