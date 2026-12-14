import type { FigureLabel } from './figures'

export type WhiteboardMapPresetId =
  | 'terrain'
  | 'history_clean'
  | 'blank_quiz'
  | 'hybrid'
  | 'satellite'
  | 'roadmap'

export type GoogleMapsBaseTypeId = 'terrain' | 'roadmap' | 'satellite' | 'hybrid'

export type GoogleMapJsStyleRule = {
  featureType?: string
  elementType?: string
  stylers: Array<Record<string, string | number>>
}

export type OpenTileLayerSpec = {
  /** Mẫu URL có {z}, {x}, {y} và tuỳ chọn {s} (a|b|c). */
  urlTemplate: string
  subdomains?: readonly string[]
  alpha: number
  maxNativeZoom: number
}

export type WhiteboardMapPreset = {
  id: WhiteboardMapPresetId
  label: FigureLabel
  hint: FigureLabel
  mapTypeId: GoogleMapsBaseTypeId
  jsStyles: GoogleMapJsStyleRule[]
  staticStyles: string[]
  /** Các lớp bản đồ mở miễn phí (CORS *, chạy ngay không cần Google API Key). */
  openLayers: readonly OpenTileLayerSpec[]
  /** Nền mặc định khi đang tải ô bản đồ. */
  bgFill: string
  /** Có phải nền vệ tinh tối màu hay không (để chọn màu chữ chủ quyền nổi rõ). */
  darkBase?: boolean
}

export const WHITEBOARD_MAP_PRESETS: readonly WhiteboardMapPreset[] = [
  {
    id: 'terrain',
    label: ['Địa hình (Địa lý)', 'Terrain (Geography)', '地形（地理）', '地形（地理）', '지형 (지리)'],
    hint: [
      'Hiện rõ núi đồi, sông ngòi, độ cao và địa danh',
      'Shows mountains, rivers, elevation, and place names',
      '显示山脉、河流、海拔与地名',
      '山脈・河川・標高・地名を表示',
      '산맥, 강, 고도 및 지명 표시',
    ],
    mapTypeId: 'terrain',
    jsStyles: [
      { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
      { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    ],
    staticStyles: [
      'feature:poi.business|visibility:off',
      'feature:transit|visibility:off',
    ],
    openLayers: [
      {
        urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        alpha: 1,
        maxNativeZoom: 18,
      },
    ],
    bgFill: '#dce8f2',
  },
  {
    id: 'history_clean',
    label: ['Lịch sử (Ẩn hiện đại)', 'History (Clean)', '历史（隐藏现代设施）', '歴史（現代施設を非表示）', '역사 (현대 시설 숨김)'],
    hint: [
      'Địa hình nổi 3D và biên giới, ẩn quán xá & đường hiện đại để vẽ mũi tên chiến dịch',
      '3D terrain relief and borders without modern shops or roads for historical campaigns',
      '3D地形与边界，隐藏现代商铺与道路，便于绘制历史进军路线',
      '3D地形と境界のみを表示し、現代の店舗や道路を非表示',
      '3D 지형과 경계만 표시하고 현대 상점·도로를 숨김',
    ],
    mapTypeId: 'terrain',
    jsStyles: [
      { featureType: 'poi', stylers: [{ visibility: 'off' }] },
      { featureType: 'transit', stylers: [{ visibility: 'off' }] },
      { featureType: 'road', stylers: [{ visibility: 'off' }] },
    ],
    staticStyles: [
      'feature:poi|visibility:off',
      'feature:transit|visibility:off',
      'feature:road|visibility:off',
    ],
    openLayers: [
      {
        urlTemplate: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}@2x.png',
        subdomains: ['a', 'b', 'c'],
        alpha: 1,
        maxNativeZoom: 18,
      },
      {
        urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
        alpha: 0.42,
        maxNativeZoom: 16,
      },
      {
        urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        alpha: 0.9,
        maxNativeZoom: 18,
      },
    ],
    bgFill: '#d8e6f0',
  },
  {
    id: 'blank_quiz',
    label: ['Lược đồ câm (Ẩn chữ)', 'Blank map (No labels)', '空白地图（无文字）', '白地図（文字なし）', '백지도 (글자 숨김)'],
    hint: [
      'Ẩn toàn bộ tên chữ, giữ địa hình & sông ngòi để tự ghi chú hoặc kiểm tra bài',
      'Hides all text labels while keeping terrain and rivers for custom notes or quizzes',
      '隐藏所有文字标签，保留地形与河流，便于自定义标注或测验',
      '文字ラベルをすべて隠し、地形と河川を残す白地図',
      '모든 글자를 숨기고 지형과 강만 남긴 백지도',
    ],
    mapTypeId: 'terrain',
    jsStyles: [
      { elementType: 'labels', stylers: [{ visibility: 'off' }] },
      { featureType: 'poi', stylers: [{ visibility: 'off' }] },
      { featureType: 'transit', stylers: [{ visibility: 'off' }] },
      { featureType: 'road', stylers: [{ visibility: 'off' }] },
    ],
    staticStyles: [
      'element:labels|visibility:off',
      'feature:poi|visibility:off',
      'feature:transit|visibility:off',
      'feature:road|visibility:off',
    ],
    openLayers: [
      {
        urlTemplate: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}@2x.png',
        subdomains: ['a', 'b', 'c'],
        alpha: 1,
        maxNativeZoom: 18,
      },
      {
        urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
        alpha: 0.3,
        maxNativeZoom: 16,
      },
    ],
    bgFill: '#d5e8f4',
  },
  {
    id: 'hybrid',
    label: ['Vệ tinh + Tên', 'Satellite + Labels', '卫星 + 地名', '衛星 + 地名', '위성 + 지명'],
    hint: [
      'Ảnh vệ tinh thực địa kèm biên giới và tên địa danh',
      'Satellite imagery with borders and place labels',
      '带边界与地名的卫星图像',
      '境界線と地名付きの衛星画像',
      '경계선과 지명이 포함된 위성 지도',
    ],
    mapTypeId: 'hybrid',
    jsStyles: [],
    staticStyles: [],
    openLayers: [
      {
        urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        alpha: 1,
        maxNativeZoom: 18,
      },
      {
        urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        alpha: 1,
        maxNativeZoom: 18,
      },
    ],
    bgFill: '#0f2537',
    darkBase: true,
  },
  {
    id: 'satellite',
    label: ['Vệ tinh sạch', 'Clean Satellite', '纯卫星图', '衛星写真のみ', '순수 위성'],
    hint: [
      'Ảnh vệ tinh tự nhiên không kèm chữ',
      'Natural satellite imagery without labels',
      '无文字的自然卫星图像',
      '文字なしの衛星写真',
      '글자 없는 자연 위성 이미지',
    ],
    mapTypeId: 'satellite',
    jsStyles: [],
    staticStyles: [],
    openLayers: [
      {
        urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        alpha: 1,
        maxNativeZoom: 18,
      },
    ],
    bgFill: '#0f2537',
    darkBase: true,
  },
  {
    id: 'roadmap',
    label: ['Hành chính', 'Administrative', '行政地图', '行政地図', '행정 지도'],
    hint: [
      'Bản đồ hành chính rõ ranh giới tỉnh thành, quốc gia',
      'Clear administrative boundaries of provinces and countries',
      '清晰展示省市与国家行政边界',
      '都道府県・国境が見やすい行政地図',
      '행정 구역 및 국경이 선명한 지도',
    ],
    mapTypeId: 'roadmap',
    jsStyles: [
      { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
    ],
    staticStyles: [
      'feature:poi.business|visibility:off',
    ],
    openLayers: [
      {
        urlTemplate: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
        subdomains: ['a', 'b', 'c'],
        alpha: 1,
        maxNativeZoom: 18,
      },
    ],
    bgFill: '#e5eef5',
  },
] as const

export type WhiteboardMapQuickSpot = {
  id: string
  label: FigureLabel
  lat: number
  lng: number
  zoom: number
}

export const WHITEBOARD_MAP_QUICK_SPOTS: readonly WhiteboardMapQuickSpot[] = [
  { id: 'vietnam', label: ['Việt Nam', 'Vietnam', '越南', 'ベトナム', '베트남'], lat: 16.0, lng: 108.2, zoom: 5 },
  { id: 'dien_bien_phu', label: ['Điện Biên Phủ', 'Dien Bien Phu', '奠边府', 'ディエンビエンフー', '디엔비엔푸'], lat: 21.386, lng: 103.016, zoom: 13 },
  { id: 'bach_dang', label: ['Sông Bạch Đằng', 'Bach Dang River', '白藤江', 'バクダン川', '박당강'], lat: 20.916, lng: 106.758, zoom: 12 },
  { id: 'bac_bo', label: ['Đồng bằng Bắc Bộ', 'Red River Delta', '红河三角洲', '紅河デルタ', '홍강 삼각주'], lat: 20.85, lng: 106.05, zoom: 8 },
  { id: 'truong_son', label: ['Quảng Trị • Trường Sơn', 'Quang Tri', '广治', 'クアンチ', '꽝찌'], lat: 16.754, lng: 107.189, zoom: 11 },
  { id: 'dbscl', label: ['ĐBSCL', 'Mekong Delta', '湄公河三角洲', 'メコンデルタ', '메콩 삼각주'], lat: 10.03, lng: 105.78, zoom: 8 },
  { id: 'bien_dong', label: ['Biển Đông • Hoàng Sa • Trường Sa', 'East Sea', '东海', '東海', '동해'], lat: 13.4, lng: 112.2, zoom: 6 },
  { id: 'dong_nam_a', label: ['Đông Nam Á', 'Southeast Asia', '东南亚', '東南アジア', '동남아시아'], lat: 10.5, lng: 108.5, zoom: 4 },
  { id: 'chau_au', label: ['Châu Âu', 'Europe', '欧洲', 'ヨーロッパ', '유럽'], lat: 49.5, lng: 13.5, zoom: 4 },
  { id: 'the_gioi', label: ['Thế giới', 'World', '世界', '世界', '세계'], lat: 20.0, lng: 15.0, zoom: 2 },
] as const

export type SovereigntyLandmark = {
  id: 'hoang_sa' | 'truong_sa' | 'bien_dong'
  kind: 'archipelago' | 'sea'
  lat: number
  lng: number
  minZoom: number
  maxZoom: number
  label: FigureLabel
  /** Các đảo/cụm đảo tiêu biểu để chấm mốc trên cả bản đồ thường lẫn lược đồ câm. */
  islands?: ReadonlyArray<{ lat: number; lng: number }>
}

/**
 * Nhãn chủ quyền biển đảo Việt Nam hiển thị trực tiếp trên bản đồ giáo viên
 * (đồng thời che nhãn tiếng nước ngoài trên các lớp bản đồ quốc tế).
 */
export const VIETNAM_SOVEREIGNTY_LANDMARKS: readonly SovereigntyLandmark[] = [
  {
    id: 'bien_dong',
    kind: 'sea',
    lat: 13.8,
    lng: 112.8,
    minZoom: 4,
    maxZoom: 8,
    label: ['BIỂN ĐÔNG', 'EAST SEA (BIỂN ĐÔNG)', '东海 (BIỂN ĐÔNG)', '東海 (BIỂN ĐÔNG)', '동해 (BIỂN ĐÔNG)'],
  },
  {
    id: 'hoang_sa',
    kind: 'archipelago',
    lat: 16.55,
    lng: 111.95,
    minZoom: 4,
    maxZoom: 13,
    label: [
      'Quần đảo Hoàng Sa (Việt Nam)',
      'Hoàng Sa Archipelago (Vietnam)',
      '黄沙群岛（越南）',
      'ホアンサ諸島（ベトナム）',
      '호앙사 군도 (베트남)',
    ],
    islands: [
      { lat: 16.835, lng: 112.338 }, // Phú Lâm
      { lat: 16.534, lng: 111.615 }, // Hoàng Sa / Lưỡi Liềm
      { lat: 15.785, lng: 111.203 }, // Tri Tôn
    ],
  },
  {
    id: 'truong_sa',
    kind: 'archipelago',
    lat: 9.85,
    lng: 114.15,
    minZoom: 4,
    maxZoom: 13,
    label: [
      'Quần đảo Trường Sa (Việt Nam)',
      'Trường Sa Archipelago (Vietnam)',
      '长沙群岛（越南）',
      'チュオンサ諸島（ベトナム）',
      '쯔엉사 군도 (베트남)',
    ],
    islands: [
      { lat: 8.644, lng: 111.92 }, // Trường Sa Lớn
      { lat: 11.429, lng: 114.332 }, // Song Tử Tây
      { lat: 10.18, lng: 114.365 }, // Nam Yết
      { lat: 9.888, lng: 114.496 }, // Sinh Tồn
    ],
  },
] as const

export const WEB_MERCATOR_TILE_SIZE = 256
const MAX_MERCATOR_LAT = 85.05112878

export function getWhiteboardMapPreset(id: string | null | undefined): WhiteboardMapPreset {
  const found = WHITEBOARD_MAP_PRESETS.find((item) => item.id === id)
  return found ?? WHITEBOARD_MAP_PRESETS[0]
}

export function isWhiteboardMapPresetId(raw: unknown): raw is WhiteboardMapPresetId {
  return typeof raw === 'string' && WHITEBOARD_MAP_PRESETS.some((item) => item.id === raw)
}

export function normalizeGoogleMapsLanguage(probe: string | null | undefined): string {
  const clean = String(probe ?? '').trim().toLowerCase()
  if (clean.startsWith('zh')) return 'zh-CN'
  if (clean.startsWith('ja')) return 'ja'
  if (clean.startsWith('ko')) return 'ko'
  if (clean.startsWith('en')) return 'en'
  return 'vi'
}

export function clampMapLatitude(lat: number): number {
  if (!Number.isFinite(lat)) return 16.0
  return Math.max(-85, Math.min(85, Number(lat.toFixed(6))))
}

export function clampMapLongitude(lng: number): number {
  if (!Number.isFinite(lng)) return 108.2
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180
  return Number(wrapped.toFixed(6))
}

export function clampMapZoom(zoom: number, maxZoom = 18): number {
  if (!Number.isFinite(zoom)) return 5
  return Math.max(2, Math.min(maxZoom, Math.round(zoom)))
}

export function clampStaticMapDimension(px: number, fallback: number): number {
  if (!Number.isFinite(px)) return fallback
  return Math.max(160, Math.min(640, Math.round(px)))
}

/** Đổi (lat, lng) sang toạ độ pixel thế giới Web Mercator ở mức zoom nguyên. */
export function latLngToWorldPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const worldSize = WEB_MERCATOR_TILE_SIZE * Math.pow(2, zoom)
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat))
  const x = ((lng + 180) / 360) * worldSize
  const sinLat = Math.sin((clampedLat * Math.PI) / 180)
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldSize
  return { x, y }
}

/** Đổi toạ độ pixel thế giới Web Mercator về (lat, lng). */
export function worldPixelToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const worldSize = WEB_MERCATOR_TILE_SIZE * Math.pow(2, zoom)
  const clampedY = Math.max(0, Math.min(worldSize, y))
  const lng = clampMapLongitude((x / worldSize - 0.5) * 360)
  const n = Math.PI - (2 * Math.PI * clampedY) / worldSize
  const lat = clampMapLatitude((180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))))
  return { lat, lng }
}

/** Tính mức zoom nguyên vừa khung nhìn cho một vùng địa lý (bounding box). */
export function zoomForBoundingBox(
  bounds: { north: number; south: number; east: number; west: number },
  viewWidthPx = 560,
  viewHeightPx = 340,
): number {
  const padW = Math.max(160, viewWidthPx - 48)
  const padH = Math.max(120, viewHeightPx - 48)
  for (let z = 16; z >= 2; z -= 1) {
    const nw = latLngToWorldPixel(bounds.north, bounds.west, z)
    const se = latLngToWorldPixel(bounds.south, bounds.east, z)
    const worldSize = WEB_MERCATOR_TILE_SIZE * Math.pow(2, z)
    let dx = se.x - nw.x
    if (dx < 0) dx += worldSize
    const dy = Math.abs(se.y - nw.y)
    if (dx <= padW && dy <= padH) return z
  }
  return 2
}

/** Tạo URL tải 1 ô tile từ cấu hình OpenTileLayerSpec. */
export function resolveOpenTileUrl(
  layer: OpenTileLayerSpec,
  z: number,
  x: number,
  y: number,
): string {
  const numTiles = 1 << z
  const wrappedX = ((x % numTiles) + numTiles) % numTiles
  const subs = layer.subdomains
  const sub = subs && subs.length > 0 ? subs[Math.abs(wrappedX + y) % subs.length] : 'a'
  return layer.urlTemplate
    .replace('{s}', sub)
    .replace('{z}', String(z))
    .replace('{x}', String(wrappedX))
    .replace('{y}', String(y))
}

/**
 * Nhận diện toạ độ trực tiếp ("21.386, 103.016") hoặc URL Google Maps có "@lat,lng,13z"
 * để di chuyển bản đồ tức thì không tốn lượt gọi Geocoding API.
 */
export function parseDirectMapLocationInput(
  raw: string,
): { lat: number; lng: number; zoom?: number } | null {
  const text = String(raw ?? '').trim()
  if (!text) return null

  const urlAt = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?)z)?/i)
  if (urlAt) {
    const lat = Number(urlAt[1])
    const lng = Number(urlAt[2])
    const z = urlAt[3] != null ? Number(urlAt[3]) : undefined
    if (Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180) {
      return {
        lat: clampMapLatitude(lat),
        lng: clampMapLongitude(lng),
        ...(z != null && Number.isFinite(z) ? { zoom: clampMapZoom(z) } : {}),
      }
    }
  }

  const pair = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/)
  if (pair) {
    const lat = Number(pair[1])
    const lng = Number(pair[2])
    if (Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180) {
      return { lat: clampMapLatitude(lat), lng: clampMapLongitude(lng) }
    }
  }

  return null
}

export type BuildGoogleStaticMapUrlParams = {
  apiKey: string
  lat: number
  lng: number
  zoom: number
  width?: number
  height?: number
  preset?: WhiteboardMapPresetId
  showPin?: boolean
  language?: string
}

export function buildGoogleStaticMapUrl(params: BuildGoogleStaticMapUrlParams): string {
  const preset = getWhiteboardMapPreset(params.preset)
  const lat = clampMapLatitude(params.lat)
  const lng = clampMapLongitude(params.lng)
  const zoom = clampMapZoom(params.zoom, 20)
  const width = clampStaticMapDimension(params.width ?? 600, 600)
  const height = clampStaticMapDimension(params.height ?? 400, 400)
  const language = normalizeGoogleMapsLanguage(params.language)

  const url = new URL('https://maps.googleapis.com/maps/api/staticmap')
  url.searchParams.set('center', `${lat},${lng}`)
  url.searchParams.set('zoom', String(zoom))
  url.searchParams.set('size', `${width}x${height}`)
  url.searchParams.set('scale', '2')
  url.searchParams.set('maptype', preset.mapTypeId)
  url.searchParams.set('language', language)
  url.searchParams.set('region', 'VN')

  for (const rule of preset.staticStyles) {
    url.searchParams.append('style', rule)
  }

  if (params.showPin) {
    url.searchParams.set('markers', `color:red|${lat},${lng}`)
  }

  url.searchParams.set('key', params.apiKey)
  return url.toString()
}
