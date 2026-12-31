/**
 * 9 sản phẩm demo chuẩn ngành Cơ khí – Máy móc – Vật tư công nghiệp (`industry_key = 'machinery'`).
 * Gồm: 3 Máy công nghiệp lớn + 3 Máy/Dụng cụ kỹ thuật cầm tay + 3 Vật tư tiêu hao & Phụ tùng thay thế.
 * SKU `DEMO-MACH-*` idempotent: xóa rồi bấm «Tải lại sản phẩm demo» thêm lại đủ cột, không đụng hàng thật.
 */

import type { InventoryCatalog188Fields } from '@/lib/messaging/partner-inventory-catalog-188'

export const MACHINERY_DEMO_SKU_PREFIX = 'DEMO-MACH-'

export type MachineryDemoKind = 'heavy_machinery' | 'power_tools' | 'industrial_supplies'

export type MachineryDemoPriceTier = {
  minQty: number
  unitPrice: number
}

export type MachineryDemoAttachment = {
  kind: 'catalog' | 'manual' | 'drawing' | 'cert'
  title: string
  url: string
}

export type MachineryDemoProduct = {
  kind: MachineryDemoKind
  sku: string
  modelCode: string
  name: string
  brandName: string
  origin: string
  description: string
  consultNote: string
  material: string
  priceAmount: number
  pricingMode: 'fixed' | 'quote_only' | 'hybrid'
  unitLabel: string
  minOrderQty: number
  orderStepQty: number
  priceTiers: MachineryDemoPriceTier[]
  vatMode: 'excluded' | 'included_8' | 'included_10'
  warrantyMonths: number
  warrantyTerms: string
  maintenanceIntervalDays: number | null
  shippingProfile: 'standard' | 'heavy_freight'
  powerSpec: '220v_1p' | '380v_3p' | 'battery' | 'pneumatic' | 'hydraulic' | 'manual'
  depositRequired: boolean
  stockQty: number
  weightLabel: string
  variants: { name: string; img: string }[]
  specsOptions: string[]
  mainImage: string
  galleryUrls: string[]
  detailImageUrls: string[]
  features: string[]
  specifications: Record<string, string | number>
  attachments: MachineryDemoAttachment[]
  compatibleSkus: string[]
  category: {
    l1: { slug: string; name: string; nameEn: string }
    l2: { slug: string; name: string; nameEn: string }
    l3: { slug: string; name: string; nameEn: string }
  }
}

function machSku(code: string): string {
  return `${MACHINERY_DEMO_SKU_PREFIX}${code}`
}

const IMG = {
  welder1: 'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?auto=format&fit=crop&w=1200&q=80',
  welder2: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
  compressor1: 'https://images.unsplash.com/photo-1581092335397-9583eb92d232?auto=format&fit=crop&w=1200&q=80',
  compressor2: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1200&q=80',
  cnc1: 'https://images.unsplash.com/photo-1565439390118-f9780a44d8f2?auto=format&fit=crop&w=1200&q=80',
  cnc2: 'https://images.unsplash.com/photo-1537462715879-360eeb61a0ad?auto=format&fit=crop&w=1200&q=80',
  grinder1: 'https://images.unsplash.com/photo-1572981779307-38b8cabb2407?auto=format&fit=crop&w=1200&q=80',
  drill1: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=1200&q=80',
  wrench1: 'https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=1200&q=80',
  inserts1: 'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1200&q=80',
  disc1: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=80',
  nozzle1: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?auto=format&fit=crop&w=1200&q=80',
}

export const MACHINERY_DEMO_PRODUCTS: MachineryDemoProduct[] = [
  {
    kind: 'heavy_machinery',
    sku: machSku('MIG350'),
    modelCode: 'MIG-350P-380V',
    name: 'Máy hàn MIG công nghiệp 3 pha 380V Inverter 350A rùa cấp dây rời',
    brandName: 'Jasic WeldPro',
    origin: 'Trung Quốc (Chính hãng CO/CQ)',
    description:
      'Máy hàn MIG công nghiệp 350A sử dụng nguồn điện 3 pha 380V công nghệ IGBT Inverter tiết kiệm điện, hồ quang ổn định, ít bắn tóe.\n\n' +
      'Thiết kế đầu cấp dây rời 5m–10m thuận tiện cho xưởng kết cấu thép, cơ khí chế tạo bồn bể, đóng tàu và gia công khung nhà xưởng liên tục 3 ca. Trang bị mạch bảo vệ quá nhiệt, quá dòng, cấp bảo vệ IP21S bền bỉ trong môi trường bụi kim loại.',
    consultNote:
      'Yêu cầu xưởng có điện 3 pha 380V. Hàn tốt dây 0.8 - 1.2mm trên thép tấm dày 2.0 - 16mm. Bảo hành điện tử 18 tháng theo Serial.',
    material: 'Vỏ thép sơn tĩnh điện công nghiệp, biến áp đồng nguyên chất',
    priceAmount: 24500000,
    pricingMode: 'hybrid',
    unitLabel: 'Bộ',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [
      { minQty: 2, unitPrice: 23800000 },
      { minQty: 5, unitPrice: 22900000 },
    ],
    vatMode: 'excluded',
    warrantyMonths: 18,
    warrantyTerms: 'Bảo hành bo mạch công suất & biến áp chính 18 tháng; súng hàn và bép hàn là vật tư tiêu hao.',
    maintenanceIntervalDays: 180,
    shippingProfile: 'heavy_freight',
    powerSpec: '380v_3p',
    depositRequired: true,
    stockQty: 12,
    weightLabel: '52000 g',
    variants: [
      { name: 'Trọn bộ cáp 5m + Súng P350', img: IMG.welder1 },
      { name: 'Trọn bộ cáp 10m + Đồng hồ sấy khí CO2', img: IMG.welder2 },
    ],
    specsOptions: ['Dây hàn 0.8–1.0mm', 'Dây hàn 1.2mm'],
    mainImage: IMG.welder1,
    galleryUrls: [IMG.welder1, IMG.welder2, IMG.cnc2],
    detailImageUrls: [IMG.welder2, IMG.cnc2],
    features: [
      'Công nghệ IGBT Inverter dòng hàn thực 350A chu kỳ tải 60%',
      'Đầu cấp dây rời linh hoạt cho kết cấu thép nặng',
      'Chế độ hàn 2T/4T giảm mỏi tay thợ hàn ca dài',
    ],
    specifications: {
      model: 'MIG-350P-380V',
      power_supply: '3 Pha 380V ±15% (50/60Hz)',
      rated_power: '14.2 kVA',
      output_current: '50A – 350A',
      wire_diameter: '0.8 / 1.0 / 1.2 mm',
      protection_class: 'IP21S / Cách điện cấp F',
      dimensions_mm: '610 × 310 × 540 mm',
      net_weight_kg: '52 kg',
      warranty_months: 18,
    },
    attachments: [
      {
        kind: 'catalog',
        title: 'Datasheet thông số kỹ thuật Máy hàn MIG-350P (PDF)',
        url: '/warranty',
      },
      {
        kind: 'manual',
        title: 'Sơ đồ đấu nối điện 3 pha 380V & Hướng dẫn bảo dưỡng (PDF)',
        url: '/warranty',
      },
    ],
    compatibleSkus: [machSku('DISC107'), machSku('P80KIT')],
    category: {
      l1: { slug: 'may-han-cat-kim-loai', name: 'Máy hàn & Cắt kim loại', nameEn: 'Welding & Cutting Machines' },
      l2: { slug: 'may-han-mig-cong-nghiep', name: 'Máy hàn MIG công nghiệp', nameEn: 'Industrial MIG Welders' },
      l3: { slug: 'may-han-mig-380v', name: 'Máy hàn MIG 3 pha 380V', nameEn: '3-Phase 380V MIG Welders' },
    },
  },
  {
    kind: 'heavy_machinery',
    sku: machSku('AIR15HP'),
    modelCode: 'VSD-15A-11KW',
    name: 'Máy nén khí trục vít biến tần nam châm vĩnh cửu 15HP (11kW) 8 Bar',
    brandName: 'PneumaTech Industrial',
    origin: 'Đài Loan (Đầy đủ CO/CQ & Kiểm định bình tích)',
    description:
      'Hệ thống máy nén khí trục vít biến tần 15HP (11kW) tiết kiệm tới 35% điện năng cho nhà xưởng cơ khí CNC, xưởng sơn tĩnh điện, đóng gói tự động.\n\n' +
      'Đầu nén trục vít thế hệ mới độ ồn thấp ≤66dB, màn hình điều khiển cảm ứng PLC thông minh báo lịch thay dầu/lọc tự động. Giá cấu hình linh hoạt theo bình tích áp 300L/500L và máy sấy khí đi kèm.',
    consultNote:
      'Sản phẩm báo giá theo cấu hình trạm khí nén (chỉ máy nén hoặc trọn bộ Bình tích + Máy sấy khí + Bộ lọc đường ống). Hỗ trợ khảo sát & lắp đặt tận xưởng.',
    material: 'Đầu nén gang đúc chính xác cao, động cơ IP54 nam châm vĩnh cửu',
    priceAmount: 0,
    pricingMode: 'quote_only',
    unitLabel: 'Hệ thống',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [],
    vatMode: 'excluded',
    warrantyMonths: 24,
    warrantyTerms: 'Bảo hành đầu nén trục vít 24 tháng, động cơ & biến tần 18 tháng tận nhà máy.',
    maintenanceIntervalDays: 90,
    shippingProfile: 'heavy_freight',
    powerSpec: '380v_3p',
    depositRequired: true,
    stockQty: 5,
    weightLabel: '265000 g',
    variants: [
      { name: 'Máy nén độc lập 11kW (8 Bar)', img: IMG.compressor1 },
      { name: 'Trọn trạm: Máy nén + Bình 500L + Máy sấy khí', img: IMG.compressor2 },
    ],
    specsOptions: ['Áp suất 8 Bar (1.8 m³/phút)', 'Áp suất 12 Bar (1.4 m³/phút)'],
    mainImage: IMG.compressor1,
    galleryUrls: [IMG.compressor1, IMG.compressor2, IMG.cnc1],
    detailImageUrls: [IMG.compressor2, IMG.cnc1],
    features: [
      'Biến tần VSD nam châm vĩnh cửu tiết kiệm 30–35% điện xưởng',
      'Màn hình PLC cảnh báo nhiệt độ & nhắc bảo trì định kỳ 2000h',
      'Hỗ trợ trọn gói hồ sơ kiểm định an toàn bình chịu áp lực',
    ],
    specifications: {
      model: 'VSD-15A-11KW',
      power_supply: '3 Pha 380V / 50Hz',
      rated_power: '11 kW (15 HP)',
      working_pressure: '0.8 MPa (8 Bar) / Tùy chọn 12 Bar',
      air_delivery: '1.82 m³/phút',
      noise_level: '65 ± 2 dB(A)',
      outlet_thread: 'G 3/4 inch',
      dimensions_mm: '1080 × 750 × 1020 mm',
      net_weight_kg: '265 kg',
      warranty_months: 24,
    },
    attachments: [
      {
        kind: 'catalog',
        title: 'Catalog Hệ thống Trạm Khí nén Trục vít VSD Series (PDF)',
        url: '/warranty',
      },
      {
        kind: 'drawing',
        title: 'Bản vẽ bố trí mặt bằng & thông gió phòng máy nén khí (PDF)',
        url: '/warranty',
      },
    ],
    compatibleSkus: [],
    category: {
      l1: { slug: 'khi-nen-thuy-luc', name: 'Khí nén & Thủy lực', nameEn: 'Pneumatics & Hydraulics' },
      l2: { slug: 'may-nen-khi-cong-nghiep', name: 'Máy nén khí công nghiệp', nameEn: 'Industrial Air Compressors' },
      l3: { slug: 'may-nen-khi-truc-vit', name: 'Máy nén khí trục vít', nameEn: 'Rotary Screw Compressors' },
    },
  },
  {
    kind: 'heavy_machinery',
    sku: machSku('CNC1530'),
    modelCode: 'CNC-PLASMA-1530',
    name: 'Máy cắt Plasma CNC bàn nước 1500×3000mm kèm bộ điều khiển chiều cao THC tự động',
    brandName: 'VietMech CNC',
    origin: 'Việt Nam – Linh kiện Đài Loan',
    description:
      'Máy cắt Plasma CNC khổ hữu dụng 1500×3000mm chuyên cắt bản mã kết cấu thép, hoa văn cổng cửa sắt mỹ thuật, mặt bích inox độ chính xác ±0.2mm.\n\n' +
      'Khung thép hộp hàn khử ứng suất chống rung, thanh trượt vuông Hiwin Đài Loan, bộ nâng hạ mỏ cắt tự động THC bám sát tôn cong vênh. Kèm đào tạo chuyển giao phần mềm SheetCam/FastCAM tận xưởng.',
    consultNote:
      'Giá niêm yết gồm khung bàn máy CNC 1530 + tủ điều khiển + nguồn cắt CUT-100. Cần đặt cọc 30% trước khi xuất xưởng & bố trí kỹ thuật đi lắp đặt.',
    material: 'Khung thép chấn hàn công nghiệp, ray trượt vuông Hiwin',
    priceAmount: 68000000,
    pricingMode: 'hybrid',
    unitLabel: 'Hệ thống',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [],
    vatMode: 'excluded',
    warrantyMonths: 24,
    warrantyTerms: 'Bảo hành khung cơ khí & bộ điều khiển CNC 24 tháng, nguồn cắt Plasma 18 tháng.',
    maintenanceIntervalDays: 120,
    shippingProfile: 'heavy_freight',
    powerSpec: '380v_3p',
    depositRequired: true,
    stockQty: 4,
    weightLabel: '680000 g',
    variants: [
      { name: 'Khung CNC 1530 + Nguồn Plasma CUT-100 (cắt ≤20mm)', img: IMG.cnc1 },
      { name: 'Khung CNC 1530 + Nguồn CUT-120 + Mỏ cắt Oxy-Gas', img: IMG.cnc2 },
    ],
    specsOptions: ['Bàn cắt có bể nước chống khói', 'Bàn cắt khô hút khói dưới'],
    mainImage: IMG.cnc1,
    galleryUrls: [IMG.cnc1, IMG.cnc2, IMG.welder2],
    detailImageUrls: [IMG.cnc2, IMG.welder2],
    features: [
      'Khổ cắt tiêu chuẩn 1500×3000mm vừa nguyên tấm tôn công nghiệp',
      'Bộ THC tự động giữ khoảng cách mỏ cắt không lo tôn cong',
      'Kỹ sư lắp đặt, căn chỉnh & dạy vẽ CAD/CAM trực tiếp tại xưởng',
    ],
    specifications: {
      model: 'CNC-PLASMA-1530',
      power_supply: '220V (Điều khiển) + 3 Pha 380V (Nguồn Plasma)',
      working_area: '1500 × 3000 mm',
      cutting_thickness: 'Plasma: 0.8 – 22 mm | Oxy-Gas: 6 – 100 mm',
      travel_speed: '0 – 12.000 mm/phút',
      positioning_accuracy: '± 0.15 mm',
      net_weight_kg: '680 kg',
      warranty_months: 24,
    },
    attachments: [
      {
        kind: 'catalog',
        title: 'Thông số kỹ thuật & Yêu cầu mặt bằng Máy CNC 1530 (PDF)',
        url: '/warranty',
      },
    ],
    compatibleSkus: [machSku('P80KIT'), machSku('DISC107')],
    category: {
      l1: { slug: 'may-gia-cong-co-khi', name: 'Máy gia công cơ khí', nameEn: 'Metalworking Machinery' },
      l2: { slug: 'may-cat-cnc-laser-plasma', name: 'Máy cắt CNC Plasma & Laser', nameEn: 'CNC Plasma & Laser Cutters' },
      l3: { slug: 'may-cat-plasma-cnc', name: 'Máy cắt Plasma CNC', nameEn: 'CNC Plasma Cutting Tables' },
    },
  },
  {
    kind: 'power_tools',
    sku: machSku('AG850'),
    modelCode: 'AG-850S-100',
    name: 'Máy mài góc cầm tay công nghiệp 850W 220V đĩa 100mm ruột đồng chịu tải cao',
    brandName: 'MakTech Pro',
    origin: 'Thái Lan',
    description:
      'Máy mài góc 850W thân nhỏ gọn vừa tay thợ cơ khí Việt Nam, rô-to dây đồng phủ keo chống bụi mạt sắt giúp tăng gấp đôi tuổi thọ khi cắt mài mối hàn liên tục.\n\n' +
      'Hộp nhông hợp kim nhôm đúc tản nhiệt nhanh, tốc độ 11.000 vòng/phút, dùng chung mọi loại đá cắt 100–107mm và đá mài thông dụng.',
    consultNote: 'Điện 1 pha 220V cắm dùng ngay. Có chiết khấu giá sỉ từ 5 máy và 10 máy cho tổ đội công trình.',
    material: 'Vỏ nhựa PA6-GF30 chống va đập, hộp nhông hợp kim nhôm',
    priceAmount: 1150000,
    pricingMode: 'fixed',
    unitLabel: 'Cái',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [
      { minQty: 5, unitPrice: 1080000 },
      { minQty: 10, unitPrice: 990000 },
    ],
    vatMode: 'included_8',
    warrantyMonths: 12,
    warrantyTerms: 'Bảo hành điện tử chính hãng 12 tháng cho rô-to, stato và công tắc.',
    maintenanceIntervalDays: null,
    shippingProfile: 'standard',
    powerSpec: '220v_1p',
    depositRequired: false,
    stockQty: 85,
    weightLabel: '1850 g',
    variants: [
      { name: 'Công tắc trượt hông (AG-850S)', img: IMG.grinder1 },
      { name: 'Công tắc đuôi an toàn (AG-850T)', img: IMG.drill1 },
    ],
    specsOptions: ['Đĩa 100mm (Trục M10)', 'Đĩa 125mm (Trục M14)'],
    mainImage: IMG.grinder1,
    galleryUrls: [IMG.grinder1, IMG.drill1, IMG.disc1],
    detailImageUrls: [IMG.grinder1, IMG.disc1],
    features: [
      'Động cơ 850W phủ giáp bảo vệ chống mạt sắt chập cháy',
      'Thân máy chu vi nhỏ 176mm cầm chắc tay không mỏi',
      'Phụ tùng chổi than, bánh răng có sẵn thay thế nhanh',
    ],
    specifications: {
      model: 'AG-850S-100',
      power_supply: '1 Pha 220V – 50Hz',
      rated_power: '850 W',
      no_load_speed: '11.000 vòng/phút (RPM)',
      disc_diameter: '100 mm (Lỗ cốt 16 mm)',
      spindle_thread: 'M10',
      net_weight_kg: '1.85 kg',
      warranty_months: 12,
    },
    attachments: [],
    compatibleSkus: [machSku('DISC107')],
    category: {
      l1: { slug: 'dung-cu-dien-cam-tay', name: 'Dụng cụ điện & Cầm tay', nameEn: 'Power & Hand Tools' },
      l2: { slug: 'may-mai-may-cat-cam-tay', name: 'Máy mài & Máy cắt cầm tay', nameEn: 'Angle Grinders & Cutters' },
      l3: { slug: 'may-mai-goc-220v', name: 'Máy mài góc 220V', nameEn: '220V Angle Grinders' },
    },
  },
  {
    kind: 'power_tools',
    sku: machSku('MD1200'),
    modelCode: 'MD-38N-1200W',
    name: 'Máy khoan từ đế nam châm điện 1200W khoét lỗ dầm thép Ø12–38mm lực hút 13.500N',
    brandName: 'EuroMag Tool',
    origin: 'Đài Loan',
    description:
      'Máy khoan từ chuyên dụng thi công kết cấu nhà thép tiền chế, cầu đường và đóng tàu. Đế từ điện lực hút cực mạnh 13.500N cho phép khoan ngang, khoan ngược trên dầm chữ H/I an toàn.\n\n' +
      'Hỗ trợ cả mũi khoan từ hợp kim (Ø12–38mm sâu 50mm) và đầu cặp mũi khoan ruột gà (Ø1–13mm), tích hợp bình làm mát tự động xuyên tâm trục chính.',
    consultNote: 'Đi kèm hộp nhựa cứng, dây đai an toàn chống rơi khi làm trên cao và bình tưới nguội.',
    material: 'Thân nhôm đúc nguyên khối, đế từ thép từ tính cao',
    priceAmount: 7850000,
    pricingMode: 'fixed',
    unitLabel: 'Bộ',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [{ minQty: 3, unitPrice: 7450000 }],
    vatMode: 'included_8',
    warrantyMonths: 12,
    warrantyTerms: 'Bảo hành 12 tháng động cơ và cuộn hút đế từ.',
    maintenanceIntervalDays: null,
    shippingProfile: 'standard',
    powerSpec: '220v_1p',
    depositRequired: false,
    stockQty: 22,
    weightLabel: '12500 g',
    variants: [{ name: 'Bộ máy chuẩn Weldon 19.05mm + Đầu mang ranh 13mm', img: IMG.drill1 }],
    specsOptions: ['220V 1 Pha'],
    mainImage: IMG.drill1,
    galleryUrls: [IMG.drill1, IMG.grinder1, IMG.wrench1],
    detailImageUrls: [IMG.drill1],
    features: [
      'Lực hút đế từ 13.500N bám chặt dầm thép từ 8mm trở lên',
      'Làm mát xuyên tâm kéo dài tuổi thọ mũi khoan từ gấp 3 lần',
      'Trọng lượng nhẹ chỉ 12.5kg dễ mang vác leo giàn giáo',
    ],
    specifications: {
      model: 'MD-38N-1200W',
      power_supply: '1 Pha 220V – 50Hz',
      rated_power: '1200 W',
      no_load_speed: '580 vòng/phút',
      annular_cutter_capacity: 'Ø12 – Ø38 mm (Sâu tối đa 50 mm)',
      twist_drill_capacity: 'Ø1.5 – Ø13 mm',
      magnetic_adhesion: '13.500 N',
      shank_type: 'Chuẩn Weldon 19.05 mm (3/4")',
      net_weight_kg: '12.5 kg',
      warranty_months: 12,
    },
    attachments: [],
    compatibleSkus: [],
    category: {
      l1: { slug: 'dung-cu-dien-cam-tay', name: 'Dụng cụ điện & Cầm tay', nameEn: 'Power & Hand Tools' },
      l2: { slug: 'may-khoan-cong-nghiep', name: 'Máy khoan từ & Khoan bàn', nameEn: 'Magnetic & Bench Drills' },
      l3: { slug: 'may-khoan-tu', name: 'Máy khoan từ', nameEn: 'Magnetic Core Drills' },
    },
  },
  {
    kind: 'power_tools',
    sku: machSku('TW200'),
    modelCode: 'TW-12-200NM',
    name: 'Cờ lê lực chỉnh mô-men xoắn cơ khí 1/2 inch dải 40–200 N.m kèm giấy hiệu chuẩn ISO',
    brandName: 'TorqMaster',
    origin: 'Đài Loan',
    description:
      'Cờ lê cân lực 1/2" dải lực 40–200 N.m độ chính xác ±3% đạt chuẩn ISO 6789, phát tiếng "Click" rõ ràng khi đủ lực siết bulong mặt bích, lắp máy công nghiệp và bảo dưỡng ô tô tải.\n\n' +
      'Thân thép hợp kim Cr-V mạ satin chống gỉ, vạch chia khắc laser sắc nét không mờ khi dính dầu mỡ, có khóa vòng chống trượt giá trị cài đặt.',
    consultNote: 'Mỗi cây có số Serial riêng kèm chứng chỉ hiệu chuẩn xuất xưởng.',
    material: 'Thép hợp kim Chrome Vanadium (Cr-V) nhiệt luyện',
    priceAmount: 1680000,
    pricingMode: 'fixed',
    unitLabel: 'Cây',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [{ minQty: 5, unitPrice: 1550000 }],
    vatMode: 'included_8',
    warrantyMonths: 12,
    warrantyTerms: 'Bảo hành cơ cấu cóc 12 tháng theo số Serial trên thân.',
    maintenanceIntervalDays: 365,
    shippingProfile: 'standard',
    powerSpec: 'manual',
    depositRequired: false,
    stockQty: 45,
    weightLabel: '1450 g',
    variants: [{ name: 'Đầu khẩu 1/2" (40–200 N.m)', img: IMG.wrench1 }],
    specsOptions: ['10–60 N.m (3/8")', '40–200 N.m (1/2")', '60–340 N.m (1/2")'],
    mainImage: IMG.wrench1,
    galleryUrls: [IMG.wrench1, IMG.inserts1, IMG.grinder1],
    detailImageUrls: [IMG.wrench1],
    features: [
      'Độ chính xác cao ±3% theo chiều kim đồng hồ chuẩn ISO 6789',
      'Khắc laser kép N.m dễ đọc trong môi trường nhà xưởng thiếu sáng',
      'Đầu bánh cóc 72 răng góc xoay hẹp chỉ 5 độ',
    ],
    specifications: {
      model: 'TW-12-200NM',
      drive_size: '1/2 inch (12.7 mm)',
      torque_range: '40 – 200 N.m (Bước chia 1.0 N.m)',
      accuracy: '± 3% (Kèm chứng nhận hiệu chuẩn)',
      overall_length: '465 mm',
      standard: 'DIN EN ISO 6789-1',
      net_weight_kg: '1.45 kg',
      warranty_months: 12,
    },
    attachments: [],
    compatibleSkus: [],
    category: {
      l1: { slug: 'dung-cu-dien-cam-tay', name: 'Dụng cụ điện & Cầm tay', nameEn: 'Power & Hand Tools' },
      l2: { slug: 'dung-cu-do-co-khi', name: 'Dụng cụ đo & Siết lực', nameEn: 'Measuring & Torque Tools' },
      l3: { slug: 'co-le-luc', name: 'Cờ lê lực (Torque Wrench)', nameEn: 'Torque Wrenches' },
    },
  },
  {
    kind: 'industrial_supplies',
    sku: machSku('CNMG12'),
    modelCode: 'CNMG120408-MA',
    name: 'Hộp 10 mảnh dao tiện CNC hợp kim Carbide phủ CVD/PVD CNMG120408 tiện thép & inox',
    brandName: 'CarbideCut',
    origin: 'Hàn Quốc',
    description:
      'Mảnh chip tiện ngoài/mặt đầu CNMG120408 phủ PVD đa lớp chịu nhiệt cao, bẻ phoi mượt không quấn phoi khi tiện bán tinh và tiện thô thép carbon (C45, S50C), thép hợp kim (SCM440) và inox (SUS304).\n\n' +
      'Đóng gói tiêu chuẩn 10 mảnh/hộp nhựa chống sốc. Áp dụng bảng giá sỉ bậc thang tự động cho xưởng gia công cơ khí chính xác lấy từ 5 hộp và 20 hộp.',
    consultNote: 'Lắp vừa cán tiện ngoài MCLNR / PCLNR 2020K12 hoặc 2525M12. Giá tính trên 1 Hộp (10 mảnh).',
    material: 'Tungsten Carbide siêu mịn phủ TiAlN',
    priceAmount: 650000,
    pricingMode: 'fixed',
    unitLabel: 'Hộp (10 mảnh)',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [
      { minQty: 5, unitPrice: 590000 },
      { minQty: 20, unitPrice: 530000 },
      { minQty: 50, unitPrice: 485000 },
    ],
    vatMode: 'included_8',
    warrantyMonths: 0,
    warrantyTerms: 'Vật tư tiêu hao cắt gọt — đổi mới 100% nếu sai mã hoặc mẻ cạnh trong hộp nguyên niêm phong.',
    maintenanceIntervalDays: null,
    shippingProfile: 'standard',
    powerSpec: 'manual',
    depositRequired: false,
    stockQty: 320,
    weightLabel: '180 g',
    variants: [
      { name: 'Lớp phủ chuyên Thép C45/SCM440 (Vàng)', img: IMG.inserts1 },
      { name: 'Lớp phủ chuyên Inox 304/316 (Tím đồng)', img: IMG.nozzle1 },
    ],
    specsOptions: ['R0.4 (CNMG120404 - Tiện tinh)', 'R0.8 (CNMG120408 - Bán tinh)', 'R1.2 (CNMG120412 - Tiện thô)'],
    mainImage: IMG.inserts1,
    galleryUrls: [IMG.inserts1, IMG.nozzle1, IMG.wrench1],
    detailImageUrls: [IMG.inserts1],
    features: [
      '4 góc cắt hai mặt kinh tế, thoát phoi nhanh không xước bề mặt phôi',
      'Chiết khấu sỉ tự động lên tới 25% khi đặt theo lô cho xưởng CNC',
      'Luôn sẵn kho số lượng lớn giao ngay trong ngày',
    ],
    specifications: {
      model: 'CNMG120408-MA',
      iso_code: 'CNMG 120408',
      workpiece_material: 'Thép P (P15–P35) & Inox M (M15–M25)',
      cutting_speed_vc: '140 – 240 m/phút',
      feed_rate_fn: '0.15 – 0.35 mm/vòng',
      depth_of_cut_ap: '0.8 – 4.0 mm',
      packing_unit: '10 mảnh / Hộp',
    },
    attachments: [],
    compatibleSkus: [],
    category: {
      l1: { slug: 'vat-tu-phu-tung-co-khi', name: 'Vật tư & Phụ tùng cơ khí', nameEn: 'MRO Supplies & Spare Parts' },
      l2: { slug: 'dao-cu-cat-got-cnc', name: 'Dao cụ cắt gọt CNC', nameEn: 'CNC Cutting Tools & Inserts' },
      l3: { slug: 'manh-chip-tien-cnc', name: 'Mảnh chip tiện Carbide', nameEn: 'Carbide Turning Inserts' },
    },
  },
  {
    kind: 'industrial_supplies',
    sku: machSku('DISC107'),
    modelCode: 'CUT-107X12-50P',
    name: 'Hộp 50 viên Đá cắt sắt & inox siêu mỏng 107×1.2×16mm hai lớp lưới sợi thủy tinh an toàn',
    brandName: 'UltraCut Abrasive',
    origin: 'Việt Nam (Công nghệ Đức)',
    description:
      'Đá cắt kim loại siêu mỏng 1.2mm đường kính 107mm giúp mạch cắt ngọt, ít ba-via, không cháy đen mép inox và không làm ghì tải máy mài góc.\n\n' +
      'Gia cường 2 lớp lưới sợi thủy tinh chịu tốc độ vòng quay 15.200 RPM chống vỡ đá an toàn cho thợ cơ khí. Bán nguyên hộp 50 viên, giá sỉ cực tốt từ 10 hộp (1 thùng 400–500 viên).',
    consultNote: 'Lắp vừa mọi máy mài góc cốt 16mm (100mm). Lấy từ 10 hộp tính giá đại lý.',
    material: 'Hạt mài Aluminum Oxide trắng tinh khiết + 2 lớp lưới Fiberglass',
    priceAmount: 325000,
    pricingMode: 'fixed',
    unitLabel: 'Hộp (50 viên)',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [
      { minQty: 10, unitPrice: 285000 },
      { minQty: 30, unitPrice: 255000 },
    ],
    vatMode: 'included_8',
    warrantyMonths: 0,
    warrantyTerms: 'Vật tư tiêu hao — bảo đảm hạt mài khô ráo, không cong vênh.',
    maintenanceIntervalDays: null,
    shippingProfile: 'standard',
    powerSpec: 'manual',
    depositRequired: false,
    stockQty: 500,
    weightLabel: '1400 g',
    variants: [
      { name: 'Xanh lá — Chuyên cắt Inox & Thép mỏng (Hộp 50v)', img: IMG.disc1 },
      { name: 'Đen — Chuyên cắt Sắt hộp & Thép hình (Hộp 50v)', img: IMG.grinder1 },
    ],
    specsOptions: ['107 × 1.2 × 16 mm'],
    mainImage: IMG.disc1,
    galleryUrls: [IMG.disc1, IMG.grinder1],
    detailImageUrls: [IMG.disc1],
    features: [
      'Độ dày 1.2mm cắt nhanh gấp 1.5 lần, ít hao phôi và ít bụi',
      '2 lớp lưới chống văng vỡ đạt chuẩn an toàn EN 12413',
      'Đóng hộp thiếc/nhựa chống ẩm bảo quản lâu tại công trình',
    ],
    specifications: {
      model: 'CUT-107X12-50P',
      dimensions_mm: '107 × 1.2 × 16 mm',
      max_speed: '15.200 RPM (80 m/s)',
      safety_standard: 'MPA / EN 12413',
      packing_unit: '50 viên / Hộp',
    },
    attachments: [],
    compatibleSkus: [machSku('AG850'), machSku('MIG350')],
    category: {
      l1: { slug: 'vat-tu-phu-tung-co-khi', name: 'Vật tư & Phụ tùng cơ khí', nameEn: 'MRO Supplies & Spare Parts' },
      l2: { slug: 'da-cat-vat-tu-mai', name: 'Đá cắt, Đá mài & Nhám', nameEn: 'Cutting Discs & Abrasives' },
      l3: { slug: 'da-cat-sat-inox', name: 'Đá cắt sắt & inox 107mm', nameEn: '107mm Metal Cutting Discs' },
    },
  },
  {
    kind: 'industrial_supplies',
    sku: machSku('P80KIT'),
    modelCode: 'P80-NOZZLE-10SET',
    name: 'Bộ 10 cặp Bép cắt & Điện cực mỏ cắt Plasma P80 đồng đỏ mạ Hafnium chịu dòng 60–100A',
    brandName: 'WeldParts Pro',
    origin: 'Trung Quốc',
    description:
      'Bộ vật tư tiêu hao chuẩn cho mỏ cắt Plasma P80 (dùng trên máy cắt tay CUT-80/100 và máy cắt bàn Plasma CNC 1530). Lõi Hafnium nhập khẩu chịu hồ quang nhiệt độ cao giúp đường cắt thẳng đứng, ít xỉ bám mặt dưới.\n\n' +
      '1 Bộ gồm 10 bép cắt + 10 điện cực. Chọn đúng đường kính lỗ bép (1.1mm / 1.3mm / 1.5mm / 1.7mm) theo chiều dày tôn và dòng cắt.',
    consultNote:
      'Lỗ 1.1mm (cắt tôn 1–5mm, 40–60A); 1.3mm (tôn 5–10mm, 60–80A); 1.5mm (tôn 10–16mm, 80–100A). Phụ tùng tiêu chuẩn cho Máy CNC-1530.',
    material: 'Đồng Tellurium mạ Crom + Lõi Hafnium nguyên chất',
    priceAmount: 280000,
    pricingMode: 'fixed',
    unitLabel: 'Bộ (10 cặp)',
    minOrderQty: 1,
    orderStepQty: 1,
    priceTiers: [
      { minQty: 5, unitPrice: 250000 },
      { minQty: 20, unitPrice: 220000 },
    ],
    vatMode: 'included_8',
    warrantyMonths: 0,
    warrantyTerms: 'Vật tư tiêu hao mỏ cắt Plasma — đổi trả miễn phí nếu nhầm cỡ lỗ bép khi chưa sử dụng.',
    maintenanceIntervalDays: null,
    shippingProfile: 'standard',
    powerSpec: 'manual',
    depositRequired: false,
    stockQty: 240,
    weightLabel: '350 g',
    variants: [{ name: 'Đồng mạ Crom cao cấp cho máy CNC (10 Bép + 10 Điện cực)', img: IMG.nozzle1 }],
    specsOptions: ['Lỗ 1.1mm (40–60A)', 'Lỗ 1.3mm (60–80A)', 'Lỗ 1.5mm (80–100A)', 'Lỗ 1.7mm (100–120A)'],
    mainImage: IMG.nozzle1,
    galleryUrls: [IMG.nozzle1, IMG.cnc1, IMG.inserts1],
    detailImageUrls: [IMG.nozzle1],
    features: [
      'Lõi Hafnium đồng tâm cao cho mạch cắt Plasma CNC vuông góc',
      'Mạ Crom sáng chống bám xỉ kim loại nóng chảy lên đầu bép',
      'Tương thích 100% mỏ cắt P80 tay và mỏ thẳng P80 CNC',
    ],
    specifications: {
      model: 'P80-NOZZLE-10SET',
      torch_compatibility: 'Súng cắt Plasma Panasonic P80 (Tay & CNC)',
      current_rating: '40A – 100A (Tùy đường kính lỗ bép)',
      orifice_sizes: '1.1 mm / 1.3 mm / 1.5 mm / 1.7 mm',
      packing_unit: '10 Bép cắt + 10 Điện cực / Bộ',
    },
    attachments: [],
    compatibleSkus: [machSku('CNC1530'), machSku('MIG350')],
    category: {
      l1: { slug: 'vat-tu-phu-tung-co-khi', name: 'Vật tư & Phụ tùng cơ khí', nameEn: 'MRO Supplies & Spare Parts' },
      l2: { slug: 'phu-tung-may-han-cat', name: 'Phụ tùng máy hàn & cắt', nameEn: 'Welding & Cutting Consumables' },
      l3: { slug: 'bep-cat-dien-cuc-plasma', name: 'Bép cắt & Điện cực Plasma', nameEn: 'Plasma Nozzles & Electrodes' },
    },
  },
]

export function machineryDemoSkuList(): string[] {
  return MACHINERY_DEMO_PRODUCTS.map((p) => p.sku)
}

export function machineryDemoToCatalogPatch(product: MachineryDemoProduct): InventoryCatalog188Fields {
  const priceStr =
    product.pricingMode === 'quote_only'
      ? 'Liên hệ báo giá'
      : `${product.priceAmount.toLocaleString('vi-VN')} ₫ / ${product.unitLabel}`
  const productInfo = {
    product_info: {
      sku: product.sku,
      model: product.modelCode,
      display_name_vi: product.name,
      brand: product.brandName,
      origin: product.origin,
      unit_label: product.unitLabel,
      warranty_months: product.warrantyMonths ? `${product.warrantyMonths} tháng` : 'Theo quy định vật tư',
    },
    specifications: {
      ...product.specifications,
      features: product.features,
    },
    variants: {
      colors: product.variants.map((v) => v.name),
      sizes: product.specsOptions,
    },
    target_audience: {
      target_audience_suggestion_vi: product.consultNote,
    },
    market_info: {
      price_vnd_display: priceStr,
      vat_mode: product.vatMode,
      shipping_profile: product.shippingProfile,
    },
  }
  return {
    catalog_json: {
      product_id: product.sku,
      code: product.modelCode,
      origin: product.origin,
      brand_name: product.brandName,
      name: product.name,
      description: product.description,
      price: product.priceAmount,
      shop_name: product.brandName,
      shop_id: 'MACHINERY_DEMO',
      pro_lower_price: String(product.priceAmount),
      pro_high_price: String(product.priceAmount),
      group_rating: 100,
      group_question: 100,
      sizes: product.specsOptions,
      colors: product.variants,
      images: product.galleryUrls,
      gallery: product.detailImageUrls,
      link_default: '',
      video_link: '',
      main_image: product.mainImage,
      likes: 18,
      purchases: product.kind === 'industrial_supplies' ? 145 : 19,
      rating_total: 12,
      question_total: 4,
      rating_point: 4.9,
      available: product.stockQty,
      deposit_require: product.depositRequired,
      category: product.category.l1.name,
      subcategory: product.category.l2.name,
      sub_subcategory: product.category.l3.name,
      raw_category: product.category.l1.name,
      raw_subcategory: product.category.l2.name,
      raw_sub_subcategory: product.category.l3.name,
      material: product.material,
      style: product.powerSpec,
      color: product.variants[0]?.name || '',
      occasion: product.unitLabel,
      features: product.features,
      weight: product.weightLabel,
      product_info: productInfo,
      chinese_name: '',
      shop_name_chinese: '',
      slug: product.sku.toLowerCase(),
      cost_cny: null,
      cost_vnd: null,
    },
    brand_name: product.brandName,
    source_origin: product.origin,
    chinese_name: '',
    deposit_required: product.depositRequired,
    category_l1: product.category.l1.name,
    category_l2: product.category.l2.name,
    category_l3: product.category.l3.name,
    likes_count: 18,
    purchases_count: product.kind === 'industrial_supplies' ? 145 : 19,
    reviews_count: 12,
    questions_count: 4,
    rating_score: 4.9,
    catalog_slug: product.sku.toLowerCase(),
    style: product.powerSpec,
    color_summary: product.variants.map((v) => v.name).join(', '),
    occasion: product.unitLabel,
    weight: product.weightLabel,
    features_json: product.features,
    product_info_json: productInfo,
    source_shop_name: product.brandName,
    source_shop_id: 'MACHINERY_DEMO',
    source_shop_name_chinese: '',
    price_low_hint: String(product.priceAmount),
    price_high_hint: String(product.priceAmount),
    cost_cny: null,
    cost_vnd: null,
    rating_group_id: 100,
    question_group_id: 100,
    sizes: product.specsOptions,
    colors: product.variants,
    gallery_urls: product.galleryUrls,
    detail_image_urls: product.detailImageUrls,
    material_note: product.material,
  }
}
