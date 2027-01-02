/**
 * Thông tin đầy đủ của sản phẩm ở trang nguồn, lưu ở cột `source_info_json`. Chỉ AI tư vấn đọc,
 * không hiện trên web shop. Có ba nguồn ghi: lúc cào đăng hàng, lúc bản địa hóa ảnh, và lúc chat
 * quét lại vì khách hỏi điều chưa có trong kho.
 */

import { filterImageConsultSourceLine } from '@/lib/messaging/image-localization/image-consult-context'
import { extractCjkAttributePairs } from '@/lib/messaging/listing-import/listing-import-body-specs'
import { ocrBlocksToSourceRows, type SourceOcrBlock } from './ocr-rows'
import { isProductWeightName, jinTextToKg, reliableSkuWeightKg, skuWeightSummary, supplierWeightText } from './source-weight'

export type ProductSourceOrigin = 'import' | 'chat_rescan' | 'localization'
export type ProductSourcePlatform = 'vipomall' | 'pandamall'

export type ProductSourceSku = {
  label: string
  /** Đúng số trang nguồn trả về: kg, tính cả bao bì. */
  weight_kg: number | null
  /** Kích thước gói hàng (cm), không phải kích thước sản phẩm. */
  package_cm: [number, number, number] | null
}

export type ProductSourceInfo = {
  v: 1
  origin: ProductSourceOrigin
  platform: ProductSourcePlatform | null
  source_url: string
  captured_at: string
  title: string
  title_src: string
  sizes: string[]
  attributes: { name: string; value: string }[]
  skus: ProductSourceSku[]
  description: string[]
  images: { url: string; lines: string[] }[]
}

const MAX_ATTRIBUTES = 120
const MAX_SKUS = 200
const MAX_SIZES = 60
const MAX_DESCRIPTION_LINES = 60
const MAX_IMAGES = 120
const MAX_IMAGE_LINES = 60
const MAX_JSON_CHARS = 90_000
export const SOURCE_INFO_PROMPT_MAX_CHARS = 2400

function text(raw: unknown, max: number): string {
  return String(raw ?? '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim()
    .slice(0, max)
}

function record(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
}

function list(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : []
}

function positiveNumber(raw: unknown): number | null {
  if (raw == null || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function emptyProductSourceInfo(origin: ProductSourceOrigin, capturedAt = new Date().toISOString()): ProductSourceInfo {
  return {
    v: 1,
    origin,
    platform: null,
    source_url: '',
    captured_at: capturedAt,
    title: '',
    title_src: '',
    sizes: [],
    attributes: [],
    skus: [],
    description: [],
    images: [],
  }
}

const PRICE_RE = /[¥￥]\s*\d|\d\s*元/u
/** Lời xưởng mời chào, link tải ảnh, thùng hàng: không phải thông tin của sản phẩm. */
const SELLER_TALK_RE =
  /(?:我|本)(?:厂|司|店)|联系客服|客服|定制|贴牌|开税票|增值税|提取码|链接|外贸订单|已售|热卖|推荐|箱规|外箱|装箱|店铺|淘宝|发货|退换|代理|控价|盗图|上架|低价|不低于|https?:/iu
/** Lời hứa của bên bán ở trang nguồn: đổi trả, bảo hành, tặng ship, tên shop. AI đọc vào sẽ tưởng là chính sách của shop mình. */
const SELLER_PROMISE_RE =
  /旗舰店|专卖店|保修|质保|保障|包邮|运费|包退|退款|退货|换货|无理由|退一赔|赔付|不(?:满意|合适|喜欢)退|售后|分销|加盟|品牌简介|好评|差评|赠送|赠品/u
const LABELLED_RE = /^[^:：]{1,16}[:：]\s*\S/u

/** Chữ trong phần mô tả của trang nguồn. Trang chèn nhiều sản phẩm khác kèm giá thì chỉ giữ dòng «nhãn: giá trị». */
export function sourceDescriptionLines(raw: unknown): string[] {
  const plain = String(raw ?? '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(?:p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
  const lines = plain
    .split(/\n/)
    .map((line) => line.replace(/\s+/g, ' ').replace(/^(?:\|\s*)+|(?:\s*\|)+$/g, '').trim())
    .filter((line) => line && !/^[{[\\]/.test(line) && !/^(?:null|nan|undefined)$/i.test(line))
  const showsOtherProducts = lines.filter((line) => PRICE_RE.test(line)).length >= 2
  return cleanLines(lines.filter((line) => !showsOtherProducts || LABELLED_RE.test(line)), MAX_DESCRIPTION_LINES)
}

function cleanLines(lines: readonly string[], max: number): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of lines) {
    if (SELLER_TALK_RE.test(raw) || SELLER_PROMISE_RE.test(raw)) continue
    const line = filterImageConsultSourceLine(jinTextToKg(raw))
    if (!line) continue
    const key = line.toLowerCase().replace(/\s+/g, '')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(line)
    if (out.length >= max) break
  }
  return out
}

const FACTORY_RES = [/走进工厂/u, /厂房/u, /车间/u, /生产线/u, /日产量/u, /验厂/u, /设计打版/u, /原材料质检/u, /成品全检/u, /工厂实拍/u]

/** Dòng chữ của một ảnh chi tiết. Ảnh ghép sản phẩm khác kèm giá và ảnh giới thiệu xưởng thì bỏ cả ảnh. */
export function sourceImageLines(blocks: readonly SourceOcrBlock[]): string[] {
  const rows = ocrBlocksToSourceRows(blocks)
  const all = rows.join('\n')
  if ((all.match(/[¥￥]\s*\d/gu) || []).length >= 2) return []
  if (FACTORY_RES.filter((re) => re.test(all)).length >= 2) return []
  // Ảnh mời đặt theo mẫu: kích thước trong đó không phải của sản phẩm.
  if (/更换(?:颜色|面料|尺寸|五金|LOGO)|来图|来样|打样|支持定制/iu.test(all)) return []
  return cleanLines(rows.filter((row) => !isImageDecoration(row)), MAX_IMAGE_LINES)
}

const MATERIAL_WORD_RE = /cotton|polyester|spandex|nylon|leather|suede|wool|silk|viscose|linen|acrylic|rayon|(?:^|[^a-z])pu(?![a-z])/i

/** Khẩu hiệu tiếng Anh và số trang trí trên ảnh: «KEEP OUT THE COLD», «583». */
function isImageDecoration(row: string): boolean {
  if (/[^\x00-\x7f]/.test(row)) return false
  if (/^\W*\d{1,4}\W*$/.test(row)) return true
  return !/\d/.test(row) && !MATERIAL_WORD_RE.test(row)
}

function vipomallSkus(raw: Record<string, unknown>): ProductSourceSku[] {
  const out: ProductSourceSku[] = []
  for (const item of list(raw.product_sku_info_list)) {
    const sku = record(item)
    if (!sku) continue
    const label = list(sku.sku_prop_list)
      .map((p) => {
        const prop = record(p)
        return text(prop?.original_value_name && /斤/u.test(String(prop.original_value_name)) ? prop.original_value_name : prop?.value_name || prop?.original_value_name, 120)
      })
      .filter(Boolean)
      .join(' / ')
    const box = [sku.length, sku.width, sku.height].map(positiveNumber)
    out.push({
      label: jinTextToKg(label),
      weight_kg: positiveNumber(sku.weight),
      package_cm: box.every((n) => n != null && n > 0) ? (box as [number, number, number]) : null,
    })
    if (out.length >= MAX_SKUS) break
  }
  return out
}

function vipomallAttributes(raw: Record<string, unknown>): { name: string; value: string }[] {
  const out: { name: string; value: string }[] = []
  for (const item of list(raw.product_attribute_list)) {
    const attr = record(item)
    const name = text(attr?.attribute_name, 120)
    const value = list(attr?.attribute_value_list).map((v) => text(v, 200)).filter(Boolean).join(' / ').slice(0, 600)
    if (name && value) out.push({ name, value: jinTextToKg(value) })
    if (out.length >= MAX_ATTRIBUTES) break
  }
  return out
}

function pandamallAttributes(raw: Record<string, unknown>): { name: string; value: string }[] {
  const info = list(raw.info_texts).map((line) => String(line ?? ''))
  const pairs = new Map<string, string>()
  for (const line of info) {
    const m = /^([^:：]{1,60})[:：]\s*(.+)$/u.exec(text(line, 700))
    if (m) pairs.set(m[1].trim(), m[2].trim())
  }
  const body = [raw.body_text_sample, raw.description_text, ...info].map((v) => String(v ?? '')).join('\n')
  for (const [name, value] of Object.entries(extractCjkAttributePairs(body))) {
    if (!pairs.has(name)) pairs.set(name, value)
  }
  return [...pairs]
    .map(([name, value]) => ({ name: text(name, 120), value: jinTextToKg(text(value, 600)) }))
    .filter((a) => a.name && a.value)
    .slice(0, MAX_ATTRIBUTES)
}

/** PandaMall hết phiên thì chuyển sang trang đăng nhập; trang đó chỉ có lời giới thiệu của PandaMall. */
function pandamallShowsProduct(raw: Record<string, unknown>): boolean {
  if (/\/login(?:[/?#]|$)/i.test(String(raw.page_url || ''))) return false
  return (
    [raw.info_texts, raw.variant_rows, raw.gallery_images, raw.detail_images].some((part) => list(part).length > 0) ||
    Boolean(text(raw.description_text, 10))
  )
}

/** Gói dữ liệu cào thô thành thông tin lưu vào sản phẩm. Thuộc tính giữ đủ, lúc đưa cho AI mới lọc. */
export function buildProductSourceInfo(input: {
  platform: ProductSourcePlatform
  raw: unknown
  productData: unknown
  sourceUrl: string
  origin: ProductSourceOrigin
  capturedAt?: string
}): ProductSourceInfo | null {
  const raw = record(input.raw)
  if (!raw) return null
  const pd = record(input.productData) || {}
  const vipo = input.platform === 'vipomall' && Array.isArray(raw.product_attribute_list)
  if (!vipo && input.platform === 'pandamall' && !pandamallShowsProduct(raw)) return null
  const info: ProductSourceInfo = {
    ...emptyProductSourceInfo(input.origin, input.capturedAt),
    platform: input.platform,
    source_url: text(input.sourceUrl, 500),
    title: text(vipo ? raw.product_name : raw.title || raw.meta_title, 500),
    title_src: text(vipo ? raw.original_product_name : '', 500),
    sizes: list(pd.sizes).map((s) => jinTextToKg(text(s, 120))).filter(Boolean).slice(0, MAX_SIZES),
    attributes: vipo ? vipomallAttributes(raw) : pandamallAttributes(raw),
    skus: vipo ? vipomallSkus(raw) : [],
    description: sourceDescriptionLines(vipo ? raw.description : raw.description_text),
  }
  return hasSourceContent(info) ? info : null
}

function hasSourceContent(info: ProductSourceInfo): boolean {
  return Boolean(info.attributes.length || info.skus.length || info.description.length || info.images.length)
}

/** Trang nguồn đã trả bảng thuộc tính của sản phẩm. Chỉ có tên, giá, biến thể thì chưa tính là đủ thông số. */
export function sourceSpecsComplete(info: ProductSourceInfo): boolean {
  return Boolean(info.platform) && info.attributes.length >= (info.platform === 'pandamall' ? 3 : 1)
}

export function parseProductSourceInfo(raw: unknown): ProductSourceInfo | null {
  const o = record(raw)
  if (!o) return null
  const origin = o.origin === 'import' || o.origin === 'localization' ? o.origin : 'chat_rescan'
  const info: ProductSourceInfo = {
    ...emptyProductSourceInfo(origin, text(o.captured_at, 40)),
    platform: o.platform === 'vipomall' || o.platform === 'pandamall' ? o.platform : null,
    source_url: text(o.source_url, 500),
    title: text(o.title, 500),
    title_src: text(o.title_src, 500),
    sizes: list(o.sizes).map((s) => text(s, 120)).filter(Boolean),
    attributes: list(o.attributes)
      .map((a) => ({ name: text(record(a)?.name, 120), value: text(record(a)?.value, 600) }))
      .filter((a) => a.name && a.value),
    skus: list(o.skus).flatMap((item) => {
      const sku = record(item)
      if (!sku) return []
      const box = list(sku.package_cm).map(positiveNumber)
      return [
        {
          label: text(sku.label, 300),
          weight_kg: positiveNumber(sku.weight_kg),
          package_cm: box.length === 3 && box.every((n) => n != null) ? (box as [number, number, number]) : null,
        },
      ]
    }),
    description: list(o.description).map((line) => text(line, 300)).filter(Boolean),
    images: list(o.images).flatMap((item) => {
      const image = record(item)
      const url = text(image?.url, 1000)
      const lines = list(image?.lines).map((line) => text(line, 300)).filter(Boolean)
      return url && lines.length ? [{ url, lines }] : []
    }),
  }
  return hasSourceContent(info) ? info : null
}

/** Cùng một ảnh dù khác http/https hay tham số đuôi. */
export function sourceImageKey(url: string): string {
  return url.split('?')[0].replace(/^https?:/i, '').toLowerCase()
}

/** Gộp bản mới vào bản đã lưu: phần nào bản mới không có thì giữ bản cũ, chữ trên ảnh gộp theo từng ảnh. */
export function mergeProductSourceInfo(previous: unknown, next: ProductSourceInfo): ProductSourceInfo {
  const prev = parseProductSourceInfo(previous)
  const images = new Map<string, { url: string; lines: string[] }>()
  for (const image of [...(prev?.images || []), ...next.images]) {
    if (image.lines.length) images.set(sourceImageKey(image.url), image)
  }
  const fullScan = Boolean(next.platform)
  const merged: ProductSourceInfo = {
    v: 1,
    origin: fullScan || !prev ? next.origin : prev.origin,
    platform: next.platform ?? prev?.platform ?? null,
    source_url: next.source_url || prev?.source_url || '',
    captured_at: next.captured_at,
    title: next.title || prev?.title || '',
    title_src: next.title_src || prev?.title_src || '',
    sizes: next.sizes.length ? next.sizes : prev?.sizes || [],
    attributes: next.attributes.length ? next.attributes : prev?.attributes || [],
    skus: next.skus.length ? next.skus : prev?.skus || [],
    description: next.description.length ? next.description : prev?.description || [],
    images: [...images.values()].slice(-MAX_IMAGES).map((image) => ({ url: image.url, lines: image.lines.slice(0, MAX_IMAGE_LINES) })),
  }
  while (JSON.stringify(merged).length > MAX_JSON_CHARS && (merged.images.length || merged.skus.length)) {
    if (merged.images.length) merged.images.pop()
    else merged.skus = merged.skus.slice(0, Math.floor(merged.skus.length / 2))
  }
  return merged
}

/** Thuộc tính về buôn bán, kho, xưởng, xuất xứ, hoặc đã có ở dòng kho: không đưa cho AI. */
const HIDDEN_ATTRIBUTE_RE =
  /nguồn|nhà máy|xuyên biên giới|xuất khẩu|ngoại thương|thương hiệu|nhãn hiệu|cấp phép|ủy quyền|bằng sáng chế|nền tảng|hạ nguồn|hạ lưu|khu vực|giao hàng|xuất hàng|vận chuyển|bảo hành|đổi trả|trả hàng|hoàn tiền|hậu mãi|sau bán|售后|保修|tồn kho|có sẵn|còn hàng|có hàng|trong kho|hàng hóa|xuất xứ|nơi xuất|nơi sản xuất|kiểm định|kiểm tra chất lượng|báo cáo|mã hàng|mã sản phẩm|số mặt hàng|số hiệu|tên ip|ra mắt|phát hành|màu sắc|^màu$|kích cỡ$|^cỡ|^kích thước$|danh mục|hàng săn|hàng tìm|mua sắm|hạng mục|loại hàng|đơn vị kiểm|đóng gói|thẻ treo|nhãn cổ|品牌|货号|货源|产地|工厂|库存|发货|跨境|颜色|尺码|上市|年份|专利|授权|包装/iu
/**
 * Việc riêng của nhà cung cấp: hạn gửi hàng, tình trạng kho, phân phối, nhận in logo, mã nội bộ.
 * Shop có hạn giao và chính sách riêng nên AI không được đọc các dòng này.
 */
const SUPPLIER_ATTRIBUTE_RE =
  /gửi hàng|tình trạng (?:kho|hàng)|phân phối|cung ứng|thị trường|thương mại|xuất nhập khẩu|doanh nghiệp|tùy chỉnh|tuỳ chỉnh|theo yêu cầu|logo|giám định|niêm yết|^mã kiểu|^mẫu mã$|^kiểm tra$|nhãn treo|thẻ nhãn|^\d+$|下游平台|销售地区|吊牌|领标|定制|代发|贴牌/iu
const EMPTY_VALUE_RE = /^(?:khác(?:\s*\(.*\))?|không|không có|không có gì|mặc định|như hình|vui lòng.*|liên hệ.*|null|nan|n\/a|-+|其他|无|否|见详情|xem chi tiết)\.?$/iu

/** Khớp trọn từ: «eo» không khớp «theo», «da» không khớp «dạ». */
function words(...list: string[]): RegExp {
  return new RegExp(`(?<![\\p{L}\\d])(?:${list.join('|')})(?![\\p{L}\\d])|[多几]重|重量|尺寸|尺码|材质|面料|防水`, 'iu')
}

const TOPICS: { ask: RegExp; line: RegExp }[] = [
  {
    ask: words('nặng', 'nhẹ', 'trọng lượng', 'khối lượng', 'kg', 'ký', 'weight', 'heavy', 'weigh'),
    line: /cân nặng|trọng lượng|khối lượng|重量|净重|毛重|克重|\d\s*(?:kg|g|克)(?!\p{L})|định lượng/iu,
  },
  {
    ask: words(
      'dài', 'rộng', 'ngang', 'cao', 'sâu', 'to', 'số đo', 'kích thước', 'kích cỡ', 'size', 'eo', 'ngực', 'mông', 'vai', 'đùi',
      'tay áo', 'gót', 'đế', 'ống', 'cm', 'đường kính', 'đựng', 'chứa', 'long', 'tall', 'wide', 'big', 'length', 'dimensions?'
    ),
    // Hàng của bảng size («M | 72 | 97») đi cùng hàng tiêu đề của nó.
    line: /(?:^|\| )(?:\d?x{0,5}[sml]|均码|\d{2}码?) \| \d|\d\s*(?:cm|mm)|尺寸|尺码|[衣裤裙袖总]长|[长宽高厚深]度|(?<![\u3400-\u9fff])[长宽高厚深](?![\u3400-\u9fff])|胸围|腰围|臀围|腿围|肩宽|跟高|鞋跟|体重|身高|chiều|độ sâu|độ dày|dung tích|kích thước|gót|đế|size/iu,
  },
  {
    ask: words(
      'chất', 'chất liệu', 'vải', 'da', 'lót', 'cotton', 'len', 'lụa', 'nỉ', 'lông', 'thành phần', 'nhựa', 'kim loại', 'gỗ', 'inox',
      'mềm', 'cứng', 'dày', 'mỏng', 'dầy', 'giãn', 'nhăn', 'xù', 'bai', 'phai', 'material', 'fabric', 'leather'
    ),
    line: /chất liệu|vải|thành phần|hàm lượng|lót|(?<!\p{L})da(?!\p{L})|độ dày|độ cứng|độ mềm|co giãn|định lượng|lông|nhồi|面料|材质|成分|里料|里衬|填充|弹力|棉|皮|绒|厚度|柔软/iu,
  },
  {
    ask: words('nước', 'mưa', 'thấm', 'ẩm', 'thoáng', 'bí', 'trượt', 'ấm', 'nóng', 'lạnh', 'nắng', 'chống', 'chức năng', 'tính năng', 'công dụng', 'waterproof'),
    line: /chức năng|công dụng|chống|giữ ấm|thoáng|防|透气|保暖|吸湿|速干|功能/iu,
  },
  {
    ask: words('ngăn', 'túi', 'khóa', 'khoá', 'dây', 'quai', 'cúc', 'khuy', 'nút', 'mũ', 'cổ', 'bên trong', 'đựng', 'laptop', 'máy tính', 'điện thoại', 'pockets?', 'zipper'),
    line: /ngăn|khóa|dây|quai|khuy|mũ|cổ|túi|拉链|口袋|隔层|内袋|肩带|扣|帽|手机|电脑|可容纳|可放/iu,
  },
  {
    ask: words('giặt', 'ủi', 'là ủi', 'sấy', 'bảo quản', 'vệ sinh', 'lau', 'wash'),
    line: /giặt|vệ sinh|(?<!\p{L})ủi|洗|熨|烘|漂白|晾/iu,
  },
  {
    ask: words('công suất', 'điện', 'điện áp', 'pin', 'sạc', 'w', 'volt', 'dung tích', 'dung lượng', 'lít', 'tốc độ', 'phụ kiện', 'kèm', 'bao gồm', 'trong hộp'),
    line: /công suất|điện|pin|sạc|dung|\d\s*(?:w|v|mah|hz|ml|l)(?!\p{L})|功率|电压|电池|容量|配件|清单/iu,
  },
  {
    ask: words('kiểu', 'dáng', 'form', 'mùa', 'phong cách', 'độ tuổi', 'tuổi', 'nam', 'nữ', 'họa tiết', 'hoạ tiết'),
    line: /kiểu|dáng|mùa|phong cách|dịp|độ tuổi|giới tính|đối tượng|họa tiết|适合|季节|版型|风格/iu,
  },
]

/** Khách có đang hỏi một đặc điểm của sản phẩm (không phải giá, giao hàng, cọc…). */
export function asksProductAttribute(question: string): boolean {
  const q = String(question || '').normalize('NFC')
  return TOPICS.some((topic) => topic.ask.test(q))
}

function usefulAttributes(info: ProductSourceInfo): string[] {
  const skuKgs = info.skus.map(reliableSkuWeightKg).filter((kg): kg is number => kg != null)
  const out: string[] = []
  for (const { name, value } of info.attributes) {
    const yesNo = /^có\s|\skhông\??$/iu.test(name)
    if (isProductWeightName(name)) {
      const weight = supplierWeightText(name, value, skuKgs)
      if (weight) out.push(`${name}: ${weight}`)
      continue
    }
    if (HIDDEN_ATTRIBUTE_RE.test(name) || SUPPLIER_ATTRIBUTE_RE.test(name)) continue
    if (EMPTY_VALUE_RE.test(value) && !yesNo) continue
    out.push(`${name}: ${value}`)
  }
  return out
}

/** «30cm», «60cm | 60cm»: mũi tên trên ảnh, không biết đo chỗ nào nên không đưa cho AI. */
const BARE_LENGTH_RE = /^(?:\d+(?:\.\d+)?\s*(?:cm|mm|厘米)\s*(?:\|\s*)?)+$/iu

/** Các dòng AI được đọc: câu khách đang hỏi liên quan dòng nào thì dòng đó lên trước. */
export function productSourcePromptLines(raw: unknown, question: string, maxChars = SOURCE_INFO_PROMPT_MAX_CHARS): string[] {
  const info = parseProductSourceInfo(raw)
  if (!info) return []
  const lines: string[] = []
  const weight = skuWeightSummary(info.skus)
  if (weight) lines.push(`Cân nặng: ${weight}`)
  lines.push(...usefulAttributes(info), ...info.description, ...info.images.flatMap((image) => image.lines))

  const q = String(question || '').normalize('NFC')
  const topics = TOPICS.filter((topic) => topic.ask.test(q))
  const ranked = [
    ...lines.filter((line) => topics.some((topic) => topic.line.test(line))),
    ...lines.filter((line) => !topics.some((topic) => topic.line.test(line))),
  ]
  const out: string[] = []
  const seen = new Set<string>()
  let chars = 0
  for (const line of ranked) {
    if (BARE_LENGTH_RE.test(line)) continue
    const key = line.toLowerCase().replace(/\s+/g, '')
    if (seen.has(key)) continue
    seen.add(key)
    if (chars + line.length > maxChars) continue
    out.push(line)
    chars += line.length
  }
  return out
}

export function formatProductSourceInfoForPrompt(raw: unknown, question: string): string {
  const lines = productSourcePromptLines(raw, question)
  if (!lines.length) return ''
  return `

[Thông tin chi tiết của đúng mã đang tư vấn]
${lines.map((line) => `- ${line}`).join('\n')}
Cách dùng các dòng trên:
- Khách hỏi điều dòng kho không ghi thì lấy ở đây trả lời thẳng. Hai bên khác nhau thì theo dòng kho.
- Dòng chữ Trung Quốc thì nói lại bằng ngôn ngữ trả lời, không chép chữ Trung Quốc.
- Số cân ở đây đã là kg, đọc nguyên, không chia đôi. Cân nặng có ghi «tính cả bao bì» thì nói kèm đúng ý đó.
- Dòng bảng size có dấu | là các ô cùng hàng, ô đầu là tên size. Không rõ cột là số đo gì thì không đoán. Ô ghi ? là ảnh đọc không rõ, nói chưa chắc số đó.
- Không nhắc trang gốc, xưởng, giá nhập, nơi sản xuất, kích thước hộp hay gói hàng. Đổi trả, bảo hành, phí ship, quà tặng chỉ theo chính sách của shop, không lấy ở đây.
- Điều khách hỏi không có ở cả hai nơi thì nói chưa ghi, không ước lượng.`
}
