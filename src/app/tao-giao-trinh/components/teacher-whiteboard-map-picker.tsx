'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, MapPin, Minus, Plus, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { keepEntryFieldInCard, useMobileVisibleFrame } from './use-mobile-visible-frame'
import type { FigureLabel } from '../lib/teacher-whiteboard/figures'
import {
  VIETNAM_SOVEREIGNTY_LANDMARKS,
  WEB_MERCATOR_TILE_SIZE,
  WHITEBOARD_MAP_PRESETS,
  WHITEBOARD_MAP_QUICK_SPOTS,
  clampMapLatitude,
  clampMapLongitude,
  clampMapZoom,
  clampStaticMapDimension,
  getWhiteboardMapPreset,
  latLngToWorldPixel,
  normalizeGoogleMapsLanguage,
  parseDirectMapLocationInput,
  resolveOpenTileUrl,
  worldPixelToLatLng,
  zoomForBoundingBox,
  type GoogleMapJsStyleRule,
  type OpenTileLayerSpec,
  type WhiteboardMapPreset,
  type WhiteboardMapPresetId,
} from '../lib/teacher-whiteboard/whiteboard-map'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

function say(tr: Tr, label: FigureLabel): string {
  return tr(label[0], label[1], label[2], label[3], label[4])
}

type MinimalLatLngLiteral = { lat: number; lng: number }
type MinimalBoundsLiteral = { north: number; south: number; east: number; west: number }

/* ---------------- Tile Cache cho Bản đồ mở & Vệ tinh miễn phí ---------------- */

type TileCacheEntry = {
  status: 'loading' | 'ready' | 'error'
  img: HTMLImageElement
  promise: Promise<void>
}

const TILE_CACHE_MAX = 450
const openTileCache = new Map<string, TileCacheEntry>()
const tileLoadListeners = new Set<() => void>()

function requestOpenTile(url: string): TileCacheEntry {
  const existing = openTileCache.get(url)
  if (existing) return existing

  if (openTileCache.size >= TILE_CACHE_MAX) {
    const oldest = openTileCache.keys().next().value
    if (oldest) openTileCache.delete(oldest)
  }

  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.decoding = 'async'

  const entry: TileCacheEntry = {
    status: 'loading',
    img,
    promise: Promise.resolve(),
  }

  entry.promise = new Promise<void>((resolve) => {
    img.onload = () => {
      entry.status = 'ready'
      tileLoadListeners.forEach((fn) => fn())
      resolve()
    }
    img.onerror = () => {
      entry.status = 'error'
      resolve()
    }
  })

  openTileCache.set(url, entry)
  img.src = url
  return entry
}

function drawOpenTileWithFallback(
  ctx: CanvasRenderingContext2D,
  layer: OpenTileLayerSpec,
  targetZoom: number,
  tx: number,
  ty: number,
  destX: number,
  destY: number,
  pendingPromises?: Promise<void>[],
) {
  const effectiveZ = Math.min(targetZoom, layer.maxNativeZoom)
  const overStep = targetZoom - effectiveZ
  const nativeTx = tx >> overStep
  const nativeTy = ty >> overStep
  const numNative = 1 << effectiveZ
  if (nativeTy < 0 || nativeTy >= numNative) return

  const primaryUrl = resolveOpenTileUrl(layer, effectiveZ, nativeTx, nativeTy)
  const primary = requestOpenTile(primaryUrl)
  if (pendingPromises && primary.status === 'loading') {
    pendingPromises.push(primary.promise)
  }

  if (primary.status === 'ready' && primary.img.naturalWidth > 0) {
    if (overStep === 0) {
      ctx.drawImage(primary.img, destX, destY, WEB_MERCATOR_TILE_SIZE, WEB_MERCATOR_TILE_SIZE)
    } else {
      const scale = 1 << overStep
      const subW = primary.img.naturalWidth / scale
      const subH = primary.img.naturalHeight / scale
      const subX = (tx & (scale - 1)) * subW
      const subY = (ty & (scale - 1)) * subH
      ctx.drawImage(
        primary.img,
        subX,
        subY,
        subW,
        subH,
        destX,
        destY,
        WEB_MERCATOR_TILE_SIZE,
        WEB_MERCATOR_TILE_SIZE,
      )
    }
    return
  }

  // Fallback ô cha đã tải sẵn để không nháy trắng khi đang zoom
  for (let step = overStep + 1; step <= Math.min(targetZoom - 1, overStep + 4); step += 1) {
    const pz = targetZoom - step
    if (pz > layer.maxNativeZoom) continue
    const ptx = tx >> step
    const pty = ty >> step
    const parentUrl = resolveOpenTileUrl(layer, pz, ptx, pty)
    const parent = openTileCache.get(parentUrl)
    if (parent?.status === 'ready' && parent.img.naturalWidth > 0) {
      const scale = 1 << step
      const subW = parent.img.naturalWidth / scale
      const subH = parent.img.naturalHeight / scale
      const subX = (tx & (scale - 1)) * subW
      const subY = (ty & (scale - 1)) * subH
      ctx.drawImage(
        parent.img,
        subX,
        subY,
        subW,
        subH,
        destX,
        destY,
        WEB_MERCATOR_TILE_SIZE,
        WEB_MERCATOR_TILE_SIZE,
      )
      return
    }
  }
}

function fillRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
  ctx.fill()
}

function paintOpenSlippyMap(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  center: MinimalLatLngLiteral,
  zoom: number,
  preset: WhiteboardMapPreset,
  showPin: boolean,
  tr: Tr,
  pendingPromises?: Promise<void>[],
) {
  ctx.fillStyle = preset.bgFill
  ctx.fillRect(0, 0, cssW, cssH)

  const centerPx = latLngToWorldPixel(center.lat, center.lng, zoom)
  const viewLeft = centerPx.x - cssW / 2
  const viewTop = centerPx.y - cssH / 2
  const worldSize = WEB_MERCATOR_TILE_SIZE * Math.pow(2, zoom)
  const numTiles = 1 << zoom

  const minTx = Math.floor(viewLeft / WEB_MERCATOR_TILE_SIZE)
  const maxTx = Math.floor((viewLeft + cssW - 1) / WEB_MERCATOR_TILE_SIZE)
  const minTy = Math.max(0, Math.floor(viewTop / WEB_MERCATOR_TILE_SIZE))
  const maxTy = Math.min(numTiles - 1, Math.floor((viewTop + cssH - 1) / WEB_MERCATOR_TILE_SIZE))

  for (const layer of preset.openLayers) {
    ctx.save()
    ctx.globalAlpha = layer.alpha
    for (let ty = minTy; ty <= maxTy; ty += 1) {
      for (let tx = minTx; tx <= maxTx; tx += 1) {
        const destX = Math.round(tx * WEB_MERCATOR_TILE_SIZE - viewLeft)
        const destY = Math.round(ty * WEB_MERCATOR_TILE_SIZE - viewTop)
        drawOpenTileWithFallback(ctx, layer, zoom, tx, ty, destX, destY, pendingPromises)
      }
    }
    ctx.restore()
  }

  // Vẽ mốc & nhãn chủ quyền Biển Đông - Hoàng Sa - Trường Sa
  const toScreen = (lat: number, lng: number) => {
    const pt = latLngToWorldPixel(lat, lng, zoom)
    let sx = pt.x - viewLeft
    if (sx < -worldSize / 2) sx += worldSize
    if (sx > worldSize / 2) sx -= worldSize
    return { x: sx, y: pt.y - viewTop }
  }

  for (const mark of VIETNAM_SOVEREIGNTY_LANDMARKS) {
    if (zoom < mark.minZoom || zoom > mark.maxZoom) continue

    if (mark.islands) {
      for (const isl of mark.islands) {
        const p = toScreen(isl.lat, isl.lng)
        if (p.x < -20 || p.x > cssW + 20 || p.y < -20 || p.y > cssH + 20) continue
        ctx.save()
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2)
        ctx.fillStyle = '#dc2626'
        ctx.fill()
        ctx.restore()
      }
    }

    // Lược đồ câm chỉ giữ chấm quần đảo để kiểm tra bài, ẩn toàn bộ chữ
    if (preset.id === 'blank_quiz') continue

    const pos = toScreen(mark.lat, mark.lng)
    if (pos.x < -120 || pos.x > cssW + 120 || pos.y < -40 || pos.y > cssH + 40) continue
    const text = say(tr, mark.label)

    ctx.save()
    if (mark.kind === 'sea') {
      const fontSize = zoom >= 6 ? 13 : 11
      ctx.font = `italic 700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`
      const tw = ctx.measureText(text).width
      const pw = tw + 20
      const ph = fontSize + 10
      ctx.fillStyle = preset.darkBase ? 'rgba(12, 34, 56, 0.82)' : 'rgba(206, 232, 248, 0.92)'
      fillRoundedPill(ctx, pos.x - pw / 2, pos.y - ph / 2, pw, ph, ph / 2)
      ctx.fillStyle = preset.darkBase ? '#bae6fd' : '#0369a1'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, pos.x, pos.y + 0.5)
    } else {
      const fontSize = zoom >= 6 ? 11.5 : 10.5
      ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`
      const tw = ctx.measureText(text).width
      const pw = tw + 22
      const ph = fontSize + 9
      const bx = pos.x - pw / 2
      const by = pos.y - ph / 2
      ctx.fillStyle = preset.darkBase ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.94)'
      fillRoundedPill(ctx, bx, by, pw, ph, 7)
      ctx.strokeStyle = preset.darkBase ? 'rgba(248, 113, 113, 0.7)' : 'rgba(220, 38, 38, 0.45)'
      ctx.lineWidth = 1
      ctx.stroke()

      // Chấm đỏ chủ quyền đầu nhãn
      ctx.beginPath()
      ctx.arc(bx + 8, pos.y, 3.2, 0, Math.PI * 2)
      ctx.fillStyle = '#dc2626'
      ctx.fill()

      ctx.fillStyle = preset.darkBase ? '#f8fafc' : '#991b1b'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, bx + 15, pos.y + 0.5)
    }
    ctx.restore()
  }

  // Vẽ ghim tâm nếu giáo viên tích chọn
  if (showPin) {
    const cx = cssW / 2
    const cy = cssH / 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-9, -10, -11, -18, -11, -22)
    ctx.arc(0, -22, 11, Math.PI, 0, false)
    ctx.bezierCurveTo(11, -18, 9, -10, 0, 0)
    ctx.closePath()
    ctx.fillStyle = '#dc2626'
    ctx.fill()
    ctx.lineWidth = 1.8
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(0, -22, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.restore()
  }
}

/* ---------------- Google Maps JS tuỳ chọn (khi server có cấu hình key) ---------------- */

interface MinimalGoogleMapInstance {
  getCenter(): { lat(): number; lng(): number } | undefined
  getZoom(): number | undefined
  setCenter(latLng: MinimalLatLngLiteral): void
  setZoom(zoom: number): void
  fitBounds(bounds: MinimalBoundsLiteral): void
  setOptions(options: { mapTypeId?: string; styles?: GoogleMapJsStyleRule[] }): void
  addListener(eventName: string, handler: () => void): { remove(): void }
}

interface MinimalGoogleMarkerInstance {
  setPosition(latLng: MinimalLatLngLiteral): void
  setMap(map: MinimalGoogleMapInstance | null): void
}

interface MinimalGoogleMapsNamespace {
  Map: new (el: HTMLElement, opts: Record<string, unknown>) => MinimalGoogleMapInstance
  Marker: new (opts: {
    position: MinimalLatLngLiteral
    map: MinimalGoogleMapInstance | null
  }) => MinimalGoogleMarkerInstance
  event: {
    clearInstanceListeners(instance: unknown): void
  }
}

declare global {
  interface Window {
    google?: {
      maps?: MinimalGoogleMapsNamespace
    }
    gm_authFailure?: () => void
  }
}

let mapsScriptPromise: Promise<MinimalGoogleMapsNamespace> | null = null
let mapsScriptLoadedKey = ''
const authFailureSubscribers = new Set<() => void>()

function loadGoogleMapsJsSdk(apiKey: string, language: string): Promise<MinimalGoogleMapsNamespace> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no_window'))
  if (window.google?.maps?.Map && (!mapsScriptLoadedKey || mapsScriptLoadedKey === apiKey)) {
    return Promise.resolve(window.google.maps)
  }
  if (mapsScriptPromise && mapsScriptLoadedKey === apiKey) return mapsScriptPromise

  mapsScriptLoadedKey = apiKey
  window.gm_authFailure = () => {
    authFailureSubscribers.forEach((fn) => fn())
  }

  mapsScriptPromise = new Promise<MinimalGoogleMapsNamespace>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-nanoai-gmaps-sdk="1"]')
    if (existing) {
      if (window.google?.maps?.Map) {
        resolve(window.google.maps)
        return
      }
      existing.addEventListener('load', () => {
        if (window.google?.maps?.Map) resolve(window.google.maps)
        else reject(new Error('maps_sdk_missing'))
      })
      existing.addEventListener('error', () => {
        mapsScriptPromise = null
        reject(new Error('maps_sdk_load_error'))
      })
      return
    }

    const script = document.createElement('script')
    const url = new URL('https://maps.googleapis.com/maps/api/js')
    url.searchParams.set('key', apiKey)
    url.searchParams.set('v', 'weekly')
    url.searchParams.set('region', 'VN')
    url.searchParams.set('language', normalizeGoogleMapsLanguage(language))
    script.src = url.toString()
    script.async = true
    script.defer = true
    script.dataset.nanoaiGmapsSdk = '1'
    script.onload = () => {
      if (window.google?.maps?.Map) resolve(window.google.maps)
      else {
        mapsScriptPromise = null
        reject(new Error('maps_sdk_missing'))
      }
    }
    script.onerror = () => {
      mapsScriptPromise = null
      script.remove()
      reject(new Error('maps_sdk_load_error'))
    }
    document.head.appendChild(script)
  })

  return mapsScriptPromise
}

export type WhiteboardMapPickerProps = {
  tr: Tr
  onInsertBlob: (blob: Blob) => Promise<void>
  onClose: () => void
}

export function WhiteboardMapPicker({ tr, onInsertBlob, onClose }: WhiteboardMapPickerProps) {
  const visibleFrame = useMobileVisibleFrame()
  const langProbe = tr('vi', 'en', 'zh', 'ja', 'ko')

  const openCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const googleContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<MinimalGoogleMapInstance | null>(null)
  const markerRef = useRef<MinimalGoogleMarkerInstance | null>(null)

  const [engine, setEngine] = useState<'open' | 'google'>('open')
  const [browserKey, setBrowserKey] = useState<string>('')
  const [preset, setPreset] = useState<WhiteboardMapPresetId>('terrain')
  const [center, setCenter] = useState<MinimalLatLngLiteral>({ lat: 15.6, lng: 109.2 })
  const [zoom, setZoom] = useState<number>(5)
  const [showPin, setShowPin] = useState<boolean>(false)
  const [tileTick, setTileTick] = useState(0)

  const centerRef = useRef(center)
  centerRef.current = center
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const dragStartRef = useRef<{
    x: number
    y: number
    worldX: number
    worldY: number
    zoom: number
  } | null>(null)
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null)
  const lastWheelAtRef = useRef(0)

  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [inserting, setInserting] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    const bump = () => setTileTick((n) => (n + 1) % 1_000_000)
    tileLoadListeners.add(bump)
    return () => {
      tileLoadListeners.delete(bump)
    }
  }, [])

  // Tự phát hiện nếu server có cấu hình Google Maps API key hợp lệ; mặc định chạy ngay bản đồ mở ('open')
  useEffect(() => {
    let cancelled = false
    fetch('/api/giao-trinh/whiteboard-map?action=config', { method: 'GET', cache: 'no-store' })
      .then((r) => r.json())
      .then((data: { provider?: string; browserKey?: string | null; hasStaticKey?: boolean } | null) => {
        if (cancelled) return
        if (data?.provider === 'google' && data.browserKey && data.hasStaticKey) {
          setBrowserKey(data.browserKey)
          setEngine('google')
        }
      })
      .catch(() => {
        /* Giữ chế độ bản đồ mở miễn phí mặc định */
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Nếu Google Maps key bị lỗi vùng/billing, tự chuyển mượt về bản đồ mở miễn phí
  useEffect(() => {
    const onAuthFail = () => {
      setEngine('open')
    }
    authFailureSubscribers.add(onAuthFail)
    return () => {
      authFailureSubscribers.delete(onAuthFail)
    }
  }, [])

  // Vẽ bản đồ mở trực tiếp lên HTML5 Canvas nét cao (DPR 2x)
  const activePreset = getWhiteboardMapPreset(preset)

  const renderOpenCanvas = useCallback(
    (pendingPromises?: Promise<void>[]) => {
      const canvas = openCanvasRef.current
      if (!canvas) return
      const cssW = Math.max(200, Math.round(canvas.clientWidth || 580))
      const cssH = Math.max(180, Math.round(canvas.clientHeight || 340))
      const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
      const targetW = Math.floor(cssW * dpr)
      const targetH = Math.floor(cssH * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paintOpenSlippyMap(
        ctx,
        cssW,
        cssH,
        centerRef.current,
        zoomRef.current,
        activePreset,
        showPin,
        tr,
        pendingPromises,
      )
    },
    [activePreset, showPin, tr],
  )

  useEffect(() => {
    if (engine !== 'open') return
    renderOpenCanvas()
  }, [engine, center, zoom, preset, showPin, tileTick, renderOpenCanvas])

  useEffect(() => {
    if (engine !== 'open') return
    const canvas = openCanvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => renderOpenCanvas())
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [engine, renderOpenCanvas])

  // Khởi tạo Google Maps JS nếu có key Google
  useEffect(() => {
    if (engine !== 'google' || !browserKey) return
    let disposed = false
    let idleListener: { remove(): void } | null = null

    void loadGoogleMapsJsSdk(browserKey, langProbe)
      .then((gmaps) => {
        if (disposed || !googleContainerRef.current || mapInstanceRef.current) return
        const p = getWhiteboardMapPreset(preset)
        const map = new gmaps.Map(googleContainerRef.current, {
          center,
          zoom,
          mapTypeId: p.mapTypeId,
          styles: p.jsStyles,
          isFractionalZoomEnabled: false,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          rotateControl: false,
          clickableIcons: false,
          gestureHandling: 'greedy',
        })
        mapInstanceRef.current = map
        idleListener = map.addListener('idle', () => {
          const c = map.getCenter()
          const z = map.getZoom()
          if (c) {
            const nextCenter = { lat: clampMapLatitude(c.lat()), lng: clampMapLongitude(c.lng()) }
            setCenter(nextCenter)
            markerRef.current?.setPosition(nextCenter)
          }
          if (typeof z === 'number' && Number.isFinite(z)) {
            const rounded = clampMapZoom(z, 20)
            if (Math.abs(z - rounded) > 0.01) map.setZoom(rounded)
            setZoom(rounded)
          }
        })
      })
      .catch(() => {
        if (!disposed) setEngine('open')
      })

    return () => {
      disposed = true
      idleListener?.remove()
      if (markerRef.current) {
        markerRef.current.setMap(null)
        markerRef.current = null
      }
      if (mapInstanceRef.current && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(mapInstanceRef.current)
      }
      mapInstanceRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, browserKey, langProbe])

  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || engine !== 'google') return
    const nextPreset = getWhiteboardMapPreset(preset)
    map.setOptions({ mapTypeId: nextPreset.mapTypeId, styles: nextPreset.jsStyles })
  }, [preset, engine])

  useEffect(() => {
    const map = mapInstanceRef.current
    const gmaps = window.google?.maps
    if (!map || !gmaps || engine !== 'google') return
    if (showPin) {
      const c = map.getCenter()
      const pos = c ? { lat: c.lat(), lng: c.lng() } : center
      if (!markerRef.current) {
        markerRef.current = new gmaps.Marker({ position: pos, map })
      } else {
        markerRef.current.setPosition(pos)
        markerRef.current.setMap(map)
      }
    } else if (markerRef.current) {
      markerRef.current.setMap(null)
    }
  }, [showPin, center, engine])

  /* ---------------- Điều khiển Pan / Zoom trên cả Desktop & Mobile ---------------- */

  const jumpTo = useCallback((lat: number, lng: number, nextZoom?: number, label?: string) => {
    const cleanLat = clampMapLatitude(lat)
    const cleanLng = clampMapLongitude(lng)
    const cleanZoom = nextZoom != null ? clampMapZoom(nextZoom) : undefined
    setCenter({ lat: cleanLat, lng: cleanLng })
    if (cleanZoom != null) setZoom(cleanZoom)
    setErrorMsg('')
    if (label) setStatusMsg(label)

    const map = mapInstanceRef.current
    if (map) {
      map.setCenter({ lat: cleanLat, lng: cleanLng })
      if (cleanZoom != null) map.setZoom(cleanZoom)
    }
  }, [])

  const adjustZoom = useCallback((delta: number) => {
    const map = mapInstanceRef.current
    const current = map?.getZoom() ?? zoomRef.current
    const next = clampMapZoom(current + delta)
    setZoom(next)
    map?.setZoom(next)
  }, [])

  const onCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointersRef.current.size === 1) {
      const world = latLngToWorldPixel(centerRef.current.lat, centerRef.current.lng, zoomRef.current)
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        worldX: world.x,
        worldY: world.y,
        zoom: zoomRef.current,
      }
      pinchStartRef.current = null
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values())
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y)
      pinchStartRef.current = { dist: Math.max(20, dist), zoom: zoomRef.current }
      dragStartRef.current = null
    }
  }

  const onCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values())
      const dist = Math.max(20, Math.hypot(p2.x - p1.x, p2.y - p1.y))
      const deltaZ = Math.round(Math.log2(dist / pinchStartRef.current.dist))
      const nextZoom = clampMapZoom(pinchStartRef.current.zoom + deltaZ)
      if (nextZoom !== zoomRef.current) {
        setZoom(nextZoom)
      }
      return
    }

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      if (dragStartRef.current.zoom !== zoomRef.current) {
        const world = latLngToWorldPixel(centerRef.current.lat, centerRef.current.lng, zoomRef.current)
        dragStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          worldX: world.x,
          worldY: world.y,
          zoom: zoomRef.current,
        }
      }
      const dx = e.clientX - dragStartRef.current.x
      const dy = e.clientY - dragStartRef.current.y
      const next = worldPixelToLatLng(
        dragStartRef.current.worldX - dx,
        dragStartRef.current.worldY - dy,
        dragStartRef.current.zoom,
      )
      setCenter(next)
    }
  }

  const onCanvasPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values())
      const world = latLngToWorldPixel(centerRef.current.lat, centerRef.current.lng, zoomRef.current)
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        worldX: world.x,
        worldY: world.y,
        zoom: zoomRef.current,
      }
      pinchStartRef.current = null
    } else if (pointersRef.current.size === 0) {
      dragStartRef.current = null
      pinchStartRef.current = null
    }
  }

  const onCanvasWheel = (e: ReactWheelEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const now = Date.now()
    if (now - lastWheelAtRef.current < 130) return
    lastWheelAtRef.current = now

    const delta = e.deltaY < 0 ? 1 : -1
    const oldZoom = zoomRef.current
    const newZoom = clampMapZoom(oldZoom + delta)
    if (newZoom === oldZoom) return

    const rect = e.currentTarget.getBoundingClientRect()
    const offsetX = e.clientX - rect.left - rect.width / 2
    const offsetY = e.clientY - rect.top - rect.height / 2
    const centerPx = latLngToWorldPixel(centerRef.current.lat, centerRef.current.lng, oldZoom)
    const anchorGeo = worldPixelToLatLng(centerPx.x + offsetX, centerPx.y + offsetY, oldZoom)
    const anchorNewPx = latLngToWorldPixel(anchorGeo.lat, anchorGeo.lng, newZoom)
    const nextCenter = worldPixelToLatLng(anchorNewPx.x - offsetX, anchorNewPx.y - offsetY, newZoom)

    setCenter(nextCenter)
    setZoom(newZoom)
  }

  const onCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const oldZoom = zoomRef.current
    const newZoom = clampMapZoom(oldZoom + 1)
    if (newZoom === oldZoom) return
    const rect = e.currentTarget.getBoundingClientRect()
    const offsetX = e.clientX - rect.left - rect.width / 2
    const offsetY = e.clientY - rect.top - rect.height / 2
    const centerPx = latLngToWorldPixel(centerRef.current.lat, centerRef.current.lng, oldZoom)
    const clickedGeo = worldPixelToLatLng(centerPx.x + offsetX, centerPx.y + offsetY, oldZoom)
    setCenter(clickedGeo)
    setZoom(newZoom)
  }

  /* ---------------- Tìm kiếm địa danh ---------------- */

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed || searching) return

    setErrorMsg('')
    setStatusMsg('')

    const direct = parseDirectMapLocationInput(trimmed)
    if (direct) {
      jumpTo(direct.lat, direct.lng, direct.zoom ?? 13, `${direct.lat}, ${direct.lng}`)
      return
    }

    setSearching(true)
    try {
      const res = await fetch(
        `/api/giao-trinh/whiteboard-map?action=geocode&q=${encodeURIComponent(trimmed)}&lang=${encodeURIComponent(langProbe)}`,
        { method: 'GET', cache: 'no-store' },
      )
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        result?: {
          lat: number
          lng: number
          formattedAddress?: string
          viewport?: MinimalBoundsLiteral | null
        }
      } | null

      if (data?.ok && data.result) {
        const { lat, lng, formattedAddress, viewport } = data.result
        if (engine === 'google' && mapInstanceRef.current && viewport) {
          mapInstanceRef.current.fitBounds(viewport)
        } else if (viewport) {
          const boxW = openCanvasRef.current?.clientWidth || 560
          const boxH = openCanvasRef.current?.clientHeight || 340
          const fitZ = zoomForBoundingBox(viewport, boxW, boxH)
          jumpTo(lat, lng, fitZ)
        } else {
          jumpTo(lat, lng, 12)
        }
        setStatusMsg(formattedAddress || trimmed)
        return
      }

      if (data?.error === 'not_found') {
        setErrorMsg(
          tr(
            'Không tìm thấy địa danh này. Thử gõ chi tiết hơn (VD: Điện Biên Phủ, Thành cổ Quảng Trị) hoặc nhập toạ độ.',
            'Place not found. Try a more specific name or coordinates (e.g. 21.386, 103.016).',
            '未找到该地点，请输入更详细的名称或坐标（如 21.386, 103.016）。',
            '場所が見つかりません。より詳しい名前か座標（例: 21.386, 103.016）を入力してください。',
            '장소를 찾을 수 없습니다. 더 자세한 이름이나 좌표(예: 21.386, 103.016)를 입력하세요.',
          ),
        )
        return
      }

      setErrorMsg(
        tr(
          'Không tra cứu được địa danh lúc này, vui lòng thử lại sau ít giây.',
          'Could not look up place right now. Please try again in a few seconds.',
          '暂时无法查询地点，请稍后重试。',
          '現在地名を検索できません。数秒後に再試行してください。',
          '지금 장소를 검색할 수 없습니다. 잠시 후 다시 시도하세요.',
        ),
      )
    } catch {
      setErrorMsg(
        tr(
          'Lỗi kết nối khi tìm địa danh.',
          'Network error while searching place.',
          '搜索地点时网络出错。',
          '場所の検索中に通信エラーが発生しました。',
          '장소 검색 중 네트워크 오류가 발생했습니다.',
        ),
      )
    } finally {
      setSearching(false)
    }
  }

  /* ---------------- Chụp bản đồ nét cao & đưa xuống Bảng trắng ---------------- */

  const captureOpenCanvasBlob = async (): Promise<Blob | null> => {
    const liveCanvas = openCanvasRef.current
    const cssW = Math.max(320, Math.round(liveCanvas?.clientWidth || 580))
    const cssH = Math.max(220, Math.round(liveCanvas?.clientHeight || 350))

    // Đảm bảo toàn bộ ô tile trong khung nhìn đã tải xong trước khi chụp
    const pending: Promise<void>[] = []
    const offscreen = document.createElement('canvas')
    const exportScale = 2
    offscreen.width = cssW * exportScale
    offscreen.height = cssH * exportScale
    const ctx = offscreen.getContext('2d')
    if (!ctx) return null
    ctx.setTransform(exportScale, 0, 0, exportScale, 0, 0)

    paintOpenSlippyMap(
      ctx,
      cssW,
      cssH,
      centerRef.current,
      zoomRef.current,
      activePreset,
      showPin,
      tr,
      pending,
    )

    if (pending.length > 0) {
      await Promise.race([
        Promise.allSettled(pending),
        new Promise<void>((resolve) => setTimeout(resolve, 3500)),
      ])
      ctx.setTransform(exportScale, 0, 0, exportScale, 0, 0)
      paintOpenSlippyMap(
        ctx,
        cssW,
        cssH,
        centerRef.current,
        zoomRef.current,
        activePreset,
        showPin,
        tr,
      )
    }

    return new Promise<Blob | null>((resolve) => {
      offscreen.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    })
  }

  const handleInsert = async () => {
    if (inserting) return
    setInserting(true)
    setErrorMsg('')
    try {
      if (engine === 'google') {
        const map = mapInstanceRef.current
        const liveCenter = map?.getCenter()
        const finalLat = liveCenter ? clampMapLatitude(liveCenter.lat()) : center.lat
        const finalLng = liveCenter ? clampMapLongitude(liveCenter.lng()) : center.lng
        const finalZoom = clampMapZoom(map?.getZoom() ?? zoom, 20)
        const boxEl = googleContainerRef.current
        const width = clampStaticMapDimension(boxEl?.clientWidth || 600, 600)
        const height = clampStaticMapDimension(boxEl?.clientHeight || 380, 380)

        const res = await fetch('/api/giao-trinh/whiteboard-map', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat: finalLat,
            lng: finalLng,
            zoom: finalZoom,
            width,
            height,
            preset,
            showPin,
            language: langProbe,
          }),
        })
        if (res.ok) {
          const blob = await res.blob()
          await onInsertBlob(blob)
          return
        }
        // Nếu Static API bên Google lỗi, tự chuyển sang chụp bản đồ mở
      }

      const blob = await captureOpenCanvasBlob()
      if (!blob) {
        setErrorMsg(
          tr(
            'Không chụp được ảnh bản đồ, vui lòng thử lại.',
            'Could not capture map image, please try again.',
            '无法截取地图图像，请重试。',
            '地図画像をキャプチャできませんでした。再試行してください。',
            '지도 이미지를 캡처할 수 없습니다. 다시 시도하세요.',
          ),
        )
        return
      }
      await onInsertBlob(blob)
    } catch {
      setErrorMsg(
        tr(
          'Lỗi khi chèn bản đồ vào bảng trắng.',
          'Error while inserting map onto whiteboard.',
          '将地图插入白板时出错。',
          'ホワイトボードへの地図挿入中にエラーが発生しました。',
          '화이트보드에 지도를 넣는 중 오류가 발생했습니다.',
        ),
      )
    } finally {
      setInserting(false)
    }
  }

  const pinnedStyle = visibleFrame.narrow
    ? {
        position: 'fixed' as const,
        left: 8,
        right: 8,
        top: visibleFrame.top + 8,
        width: 'auto' as const,
        maxHeight: Math.max(260, visibleFrame.height - 16),
        zIndex: 96,
      }
    : undefined

  const dialogCard = (
    <div
      data-wb-entry
      role="dialog"
      aria-modal="true"
      aria-label={tr('Chèn bản đồ Địa lý - Lịch sử', 'Insert Geography & History Map', '插入地理与历史地图', '地理・歴史地図を挿入', '지리·역사 지도 넣기')}
      className={cn(
        'pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl',
        visibleFrame.narrow
          ? ''
          : 'absolute left-1/2 top-3 z-40 max-h-[calc(100%-6rem)] w-[min(660px,calc(100%-1.5rem))] -translate-x-1/2',
      )}
      style={pinnedStyle}
      onPointerDown={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      onFocusCapture={(event) => {
        const field = event.target
        if (
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        ) {
          keepEntryFieldInCard({ currentTarget: field })
        }
      }}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <MapPin className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
          <p className="truncate text-[13px] font-semibold text-slate-900">
            {tr(
              'Chèn bản đồ vào bảng trắng (Địa lý • Lịch sử)',
              'Insert Map onto Whiteboard (Geography • History)',
              '将地图插入白板（地理 • 历史）',
              'ホワイトボードに地図を挿入（地理・歴史）',
              '화이트보드에 지도 넣기 (지리 • 역사)',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
        {/* Search form */}
        <form onSubmit={(e) => void handleSearch(e)} className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(
                'Tìm địa danh (VD: Điện Biên Phủ, Thành cổ Quảng Trị) hoặc toạ độ...',
                'Search place, coordinates (21.386, 103.016), or paste Google Maps URL...',
                '搜索地名、坐标或粘贴 Google 地图链接...',
                '地名・座標（21.386, 103.016）・Google マップ URL を検索...',
                '지명, 좌표(21.386, 103.016) 또는 Google 지도 링크 입력...',
              )}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 text-base text-slate-900 outline-none focus:border-sky-500 md:h-9 md:text-[12.5px]"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="flex h-10 shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-3.5 text-[12.5px] font-semibold text-white hover:bg-slate-700 disabled:opacity-50 md:h-9 md:px-3 md:text-[12px]"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
            <span>{tr('Tìm', 'Find', '搜索', '検索', '찾기')}</span>
          </button>
        </form>

        {/* Quick Geography / History spots */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {WHITEBOARD_MAP_QUICK_SPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => jumpTo(spot.lat, spot.lng, spot.zoom, say(tr, spot.label))}
              className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11.5px] font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800 md:px-2.5 md:py-1 md:text-[11px]"
            >
              {say(tr, spot.label)}
            </button>
          ))}
        </div>

        {/* Teaching style presets */}
        <div className="space-y-1">
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
            {WHITEBOARD_MAP_PRESETS.map((item) => {
              const active = item.id === preset
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPreset(item.id)}
                  className={cn(
                    'min-h-9 rounded-lg border px-2 py-1.5 text-center text-[11.5px] font-semibold leading-tight transition-colors md:min-h-0 md:text-[11px]',
                    active
                      ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50',
                  )}
                >
                  {say(tr, item.label)}
                </button>
              )
            })}
          </div>
          <p className="text-[11px] text-slate-500">{say(tr, activePreset.hint)}</p>
        </div>

        {/* Interactive Map Viewport */}
        <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-slate-100 select-none">
          {engine === 'open' ? (
            <canvas
              ref={openCanvasRef}
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerUp}
              onWheel={onCanvasWheel}
              onDoubleClick={onCanvasDoubleClick}
              className={cn(
                'block w-full cursor-grab touch-none active:cursor-grabbing',
                visibleFrame.narrow ? 'h-[240px]' : 'h-[340px]',
              )}
            />
          ) : (
            <div
              ref={googleContainerRef}
              className={cn(
                'w-full touch-none',
                visibleFrame.narrow ? 'h-[240px]' : 'h-[340px]',
              )}
            />
          )}

          {/* Subtle center reticle */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900/35 bg-white/30"
          />

          {/* Integer zoom +/- buttons */}
          <div className="absolute bottom-3 right-2.5 z-10 flex flex-col overflow-hidden rounded-lg border border-slate-300 bg-white shadow-md">
            <button
              type="button"
              onClick={() => adjustZoom(1)}
              aria-label={tr('Phóng to bản đồ', 'Zoom in', '放大', '拡大', '확대')}
              className="flex h-9 w-9 items-center justify-center border-b border-slate-200 text-slate-700 hover:bg-slate-100 md:h-8 md:w-8"
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(-1)}
              aria-label={tr('Thu nhỏ bản đồ', 'Zoom out', '缩小', '縮小', '축소')}
              className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100 md:h-8 md:w-8"
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        {errorMsg ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-800">
            {errorMsg}
          </p>
        ) : null}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 text-[12px] text-slate-600 md:text-[11.5px]">
          <label className="flex shrink-0 cursor-pointer select-none items-center gap-1.5 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showPin}
              onChange={(e) => setShowPin(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-600 md:h-3.5 md:w-3.5"
            />
            <span>{tr('Đặt ghim ở tâm', 'Pin center', '中心标针', '中央にピン', '중앙 핀 표시')}</span>
          </label>
          <span className="max-w-[260px] truncate text-[11px] text-slate-500">
            {`Zoom ${zoom} • ${center.lat.toFixed(3)}, ${center.lng.toFixed(3)}`}
            {statusMsg ? ` • ${statusMsg}` : ''}
          </span>
        </div>

        <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3.5 text-[12.5px] font-medium text-slate-700 hover:bg-slate-100 md:h-9 md:px-3 md:text-[12px]"
          >
            {tr('Huỷ', 'Cancel', '取消', 'キャンセル', '취소')}
          </button>
          <button
            type="button"
            disabled={inserting}
            onClick={() => void handleInsert()}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 text-[12.5px] font-semibold text-white shadow-sm hover:bg-sky-500 disabled:opacity-60 sm:flex-initial md:h-9 md:text-[12px]"
          >
            {inserting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
            <span>
              {inserting
                ? tr('Đang chèn...', 'Inserting...', '正在插入...', '挿入中...', '넣는 중...')
                : tr('Chèn vào bảng để vẽ', 'Insert on board to draw', '插入白板以便绘制', 'ボードに挿入して描く', '판에 넣어 그리기')}
            </span>
          </button>
        </div>
      </div>
    </div>
  )

  if (visibleFrame.narrow && typeof document !== 'undefined') {
    return createPortal(
      <div
        className="fixed inset-0 z-[95] bg-black/45 backdrop-blur-[1px]"
        onPointerDown={(event) => {
          event.stopPropagation()
          if (event.target === event.currentTarget) onClose()
        }}
      >
        {dialogCard}
      </div>,
      document.body,
    )
  }

  return dialogCard
}
