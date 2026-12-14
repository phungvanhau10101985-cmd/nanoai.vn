import assert from 'node:assert/strict'
import test from 'node:test'
import {
  VIETNAM_SOVEREIGNTY_LANDMARKS,
  buildGoogleStaticMapUrl,
  clampMapLatitude,
  clampMapLongitude,
  clampMapZoom,
  getWhiteboardMapPreset,
  latLngToWorldPixel,
  parseDirectMapLocationInput,
  resolveOpenTileUrl,
  worldPixelToLatLng,
  zoomForBoundingBox,
} from './whiteboard-map'

test('parseDirectMapLocationInput nhận toạ độ trực tiếp và link Google Maps mà không tốn API', () => {
  assert.deepEqual(parseDirectMapLocationInput('21.386, 103.016'), {
    lat: 21.386,
    lng: 103.016,
  })
  assert.deepEqual(
    parseDirectMapLocationInput('https://www.google.com/maps/place/Dien+Bien+Phu/@21.386012,103.016045,13.4z/data=!3m1'),
    {
      lat: 21.386012,
      lng: 103.016045,
      zoom: 13,
    },
  )
  assert.equal(parseDirectMapLocationInput('Điện Biên Phủ'), null)
  assert.equal(parseDirectMapLocationInput('120.5, 105.8'), null)
})

test('Web Mercator latLngToWorldPixel <-> worldPixelToLatLng khứ hồi chính xác và tính zoom bounding box đúng', () => {
  const original = { lat: 21.028511, lng: 105.804817 }
  const px = latLngToWorldPixel(original.lat, original.lng, 12)
  const back = worldPixelToLatLng(px.x, px.y, 12)
  assert.ok(Math.abs(back.lat - original.lat) < 1e-4)
  assert.ok(Math.abs(back.lng - original.lng) < 1e-4)

  const zSmall = zoomForBoundingBox({
    south: 16.7512,
    north: 16.7566,
    west: 107.1867,
    east: 107.1923,
  }, 560, 340)
  assert.ok(zSmall >= 14 && zSmall <= 16)

  const zCountry = zoomForBoundingBox({
    south: 8.5,
    north: 23.4,
    west: 102.1,
    east: 109.5,
  }, 560, 340)
  assert.ok(zCountry >= 4 && zCountry <= 6)
})

test('resolveOpenTileUrl và nhãn chủ quyền Hoàng Sa - Trường Sa đầy đủ', () => {
  const terrain = getWhiteboardMapPreset('terrain')
  const tileUrl = resolveOpenTileUrl(terrain.openLayers[0], 6, 50, 29)
  assert.equal(
    tileUrl,
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/6/29/50',
  )

  const ids = VIETNAM_SOVEREIGNTY_LANDMARKS.map((m) => m.id)
  assert.deepEqual(ids, ['bien_dong', 'hoang_sa', 'truong_sa'])
})

test('buildGoogleStaticMapUrl sinh đúng style cho Lịch sử và Lược đồ câm kèm region=VN, scale=2', () => {
  const historyUrl = new URL(
    buildGoogleStaticMapUrl({
      apiKey: 'test-key',
      lat: 21.386,
      lng: 103.016,
      zoom: 13,
      width: 600,
      height: 400,
      preset: 'history_clean',
      showPin: true,
      language: 'vi',
    }),
  )

  assert.equal(historyUrl.searchParams.get('center'), '21.386,103.016')
  assert.equal(historyUrl.searchParams.get('zoom'), '13')
  assert.equal(historyUrl.searchParams.get('size'), '600x400')
  assert.equal(historyUrl.searchParams.get('scale'), '2')
  assert.equal(historyUrl.searchParams.get('maptype'), 'terrain')
  assert.equal(historyUrl.searchParams.get('region'), 'VN')
  assert.equal(historyUrl.searchParams.get('language'), 'vi')
  assert.equal(historyUrl.searchParams.get('markers'), 'color:red|21.386,103.016')
  assert.deepEqual(historyUrl.searchParams.getAll('style'), [
    'feature:poi|visibility:off',
    'feature:transit|visibility:off',
    'feature:road|visibility:off',
  ])

  const blankUrl = new URL(
    buildGoogleStaticMapUrl({
      apiKey: 'test-key',
      lat: 16.2,
      lng: 107.8,
      zoom: 6,
      width: 900,
      height: 100,
      preset: 'blank_quiz',
      language: 'zh',
    }),
  )
  assert.equal(blankUrl.searchParams.get('size'), '640x160')
  assert.equal(blankUrl.searchParams.get('language'), 'zh-CN')
  assert.ok(blankUrl.searchParams.getAll('style').includes('element:labels|visibility:off'))
  assert.equal(blankUrl.searchParams.get('markers'), null)
})

test('clamp toạ độ và preset mặc định an toàn', () => {
  assert.equal(clampMapLatitude(95), 85)
  assert.equal(clampMapLatitude(-95), -85)
  assert.equal(clampMapLongitude(185), -175)
  assert.equal(clampMapZoom(0), 2)
  assert.equal(clampMapZoom(25), 18)
  assert.equal(getWhiteboardMapPreset('unknown').id, 'terrain')
})
