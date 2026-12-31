'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import {
  DATE_BASIS_LABELS,
  dateBasisForFilterKey,
  dateBasisLabel,
  tagDateBasis,
} from '@/lib/messaging/purchase-ops/purchase-date-basis'
import type {
  AdminOrderSearchMode,
  DepositedNoEmsReceivable,
  EmsDispatchDateGroup,
  ExternalOrderSourceOut,
  PurchaseAdminOrder,
  PurchaseGoogleSheetStatus,
  PurchaseOrderTagOption,
  PurchaseStage,
} from '@/lib/messaging/purchase-ops/types'
import AdminOrderDetailModal from './AdminOrderDetailModal'
import EmsDispatchModal from './EmsDispatchModal'
import ExternalOrderModal from './ExternalOrderModal'
import OrderImageSearchButton from './OrderImageSearchButton'
import OrderSourcesModal from './OrderSourcesModal'
import PurchaseScanBar from './PurchaseScanBar'
import PurchaseSheetTable from './PurchaseSheetTable'
import { downloadBlobFile, formatVnd } from './utils'

type Props = {
  partnerId: string
}

const PAGE_SIZE = 50

type PillDef = {
  key: PurchaseStage | 'all'
  label: string
  badge?: string
  activeCls: string
  idleCls: string
  badgeCls?: string
}

const ROW1_PILLS: PillDef[] = [
  {
    key: 'all_orders',
    label: 'Tất cả đơn',
    activeCls: 'bg-gray-900 text-white border-gray-900',
    idleCls: 'bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200',
  },
  {
    key: 'all',
    label: 'Tất cả chưa gửi',
    activeCls: 'bg-amber-600 text-white border-amber-600',
    idleCls: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100',
  },
  {
    key: 'need_purchase',
    label: 'Chưa đặt hàng',
    activeCls: 'bg-orange-600 text-white border-orange-600',
    idleCls: 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100',
  },
  {
    key: 'purchased',
    label: 'Đã đặt',
    badge: '1',
    activeCls: 'bg-blue-700 text-white border-blue-700',
    idleCls: 'bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100',
    badgeCls: 'bg-blue-600 text-white',
  },
  {
    key: 'has_tq_order',
    label: 'Có mã đơn TQ',
    activeCls: 'bg-sky-700 text-white border-sky-700',
    idleCls: 'bg-sky-50 text-sky-900 border-sky-300 hover:bg-sky-100',
  },
  {
    key: 'no_tq_order',
    label: 'Chưa có mã đơn TQ',
    activeCls: 'bg-yellow-600 text-white border-yellow-600',
    idleCls: 'bg-yellow-50 text-yellow-900 border-yellow-300 hover:bg-yellow-100',
  },
  {
    key: 'no_tracking',
    label: 'Chưa có mã VC',
    activeCls: 'bg-amber-700 text-white border-amber-700',
    idleCls: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100',
  },
  {
    key: 'has_tracking',
    label: 'Đã có mã VC',
    activeCls: 'bg-teal-700 text-white border-teal-700',
    idleCls: 'bg-teal-50 text-teal-900 border-teal-300 hover:bg-teal-100',
  },
  {
    key: 'waiting_arrival',
    label: 'Chờ hàng về',
    activeCls: 'bg-cyan-700 text-white border-cyan-700',
    idleCls: 'bg-cyan-50 text-cyan-900 border-cyan-300 hover:bg-cyan-100',
  },
  {
    key: 'ready_to_ship',
    label: 'Đủ hàng – chờ gửi',
    badge: '2',
    activeCls: 'bg-emerald-700 text-white border-emerald-700',
    idleCls: 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100',
    badgeCls: 'bg-emerald-600 text-white',
  },
  {
    key: 'shipped',
    label: 'Đã gửi',
    badge: '3',
    activeCls: 'bg-slate-800 text-white border-slate-800',
    idleCls: 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200',
    badgeCls: 'bg-slate-600 text-white',
  },
]

const CONFLICTING_STAGES: Record<string, string[]> = {
  all_orders: ['all', 'shipped', 'returned'],
  all: ['all_orders', 'shipped', 'returned'],
  shipped: ['all_orders', 'all', 'need_purchase', 'purchased', 'has_tq_order', 'no_tq_order', 'no_tracking', 'has_tracking', 'waiting_arrival', 'ready_to_ship', 'returned'],
  returned: ['all_orders', 'all', 'need_purchase', 'purchased', 'has_tq_order', 'no_tq_order', 'no_tracking', 'has_tracking', 'waiting_arrival', 'ready_to_ship', 'shipped'],
  has_tq_order: ['no_tq_order'],
  no_tq_order: ['has_tq_order'],
  has_tracking: ['no_tracking'],
  no_tracking: ['has_tracking'],
}

function tagPillStyle(tag: string, active: boolean): { cls: string; badgeCls: string } {
  const key = tag.toLowerCase()
  if (key === 'sửa cod') {
    return {
      cls: active ? 'bg-amber-600 text-white border-amber-600' : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100',
      badgeCls: 'bg-amber-600 text-white',
    }
  }
  if (key === 'đã xác nhận') {
    return {
      cls: active ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100',
      badgeCls: 'bg-indigo-600 text-white',
    }
  }
  if (key === 'đang đóng hàng') {
    return {
      cls: active ? 'bg-blue-700 text-white border-blue-700' : 'bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100',
      badgeCls: 'bg-blue-600 text-white',
    }
  }
  if (key === 'chưa đủ thông tin') {
    return {
      cls: active ? 'bg-rose-700 text-white border-rose-700' : 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100',
      badgeCls: 'bg-rose-600 text-white',
    }
  }
  if (key === 'hàng kho') {
    return {
      cls: active ? 'bg-violet-700 text-white border-violet-700' : 'bg-violet-50 text-violet-900 border-violet-300 hover:bg-violet-100',
      badgeCls: 'bg-violet-600 text-white',
    }
  }
  return {
    cls: active ? 'bg-purple-700 text-white border-purple-700' : 'bg-purple-50 text-purple-900 border-purple-300 hover:bg-purple-100',
    badgeCls: 'bg-purple-600 text-white',
  }
}

type VisualMatch = {
  kind: 'image' | 'text'
  label: string
  previewUrl?: string
  itemIds: string[]
  imagesReady: number
  imagesTotal: number
}

async function shrinkSearchImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size < 1_500_000) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
    return blob ? new File([blob], 'search.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}

function vnTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
}

function dateRangeForMode(mode: 'all' | 'day' | 'week' | 'month' | 'range', customFrom: string, customTo: string): { from?: string; to?: string } {
  if (mode === 'all') return {}
  if (mode === 'range') return { from: customFrom || undefined, to: customTo || undefined }
  const today = vnTodayIso()
  if (mode === 'day') return { from: customFrom || today, to: customFrom || today }
  if (mode === 'month') {
    const base = customFrom && /^\d{4}-\d{2}/.test(customFrom) ? customFrom.slice(0, 7) : today.slice(0, 7)
    const [y, m] = base.split('-').map(Number)
    const lastDay = new Date(Date.UTC(y || 2026, m || 1, 0)).getUTCDate()
    return { from: `${base}-01`, to: `${base}-${String(lastDay).padStart(2, '0')}` }
  }
  const ref = customFrom && /^\d{4}-\d{2}-\d{2}$/.test(customFrom) ? customFrom : today
  const [y, m, d] = ref.split('-').map(Number)
  const utc = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1))
  const wd = utc.getUTCDay()
  const monOffset = wd === 0 ? 6 : wd - 1
  const mon = new Date(utc)
  mon.setUTCDate(utc.getUTCDate() - monOffset)
  const sun = new Date(mon)
  sun.setUTCDate(mon.getUTCDate() + 6)
  return { from: mon.toISOString().slice(0, 10), to: sun.toISOString().slice(0, 10) }
}

export default function PartnerPurchaseOpsPanel({ partnerId }: Props) {
  const api = useMemo(() => createPurchaseOpsApi(partnerId), [partnerId])

  const [orders, setOrders] = useState<PurchaseAdminOrder[]>([])
  const [filteredTotal, setFilteredTotal] = useState(0)
  const [receivable, setReceivable] = useState<DepositedNoEmsReceivable | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [tagOptions, setTagOptions] = useState<PurchaseOrderTagOption[]>([])
  const [sources, setSources] = useState<ExternalOrderSourceOut[]>([])
  const [sheetStatus, setSheetStatus] = useState<PurchaseGoogleSheetStatus | null>(null)
  const [emsDates, setEmsDates] = useState<EmsDispatchDateGroup[]>([])
  const [selectedEmsDate, setSelectedEmsDate] = useState('')
  const [selectedEmsBatchId, setSelectedEmsBatchId] = useState('')
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')

  const [activeStages, setActiveStages] = useState<string[]>(['all_orders'])
  const [activeTags, setActiveTags] = useState<string[]>([])
  const [shopFilter, setShopFilter] = useState<string | null>(null)
  const [platformFilter, setPlatformFilter] = useState('')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [searchMode, setSearchMode] = useState<AdminOrderSearchMode>('exact')
  const [matchedItemIds, setMatchedItemIds] = useState<ReadonlySet<string>>(new Set())
  const [visualMatch, setVisualMatch] = useState<VisualMatch | null>(null)
  const [visualBusy, setVisualBusy] = useState<'image' | 'text' | null>(null)
  const [dateMode, setDateMode] = useState<'all' | 'day' | 'week' | 'month' | 'range'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [dateBasis, setDateBasis] = useState('confirmed')
  const [page, setPage] = useState(1)

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [syncingSheet, setSyncingSheet] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [emsOpen, setEmsOpen] = useState(false)
  const [externalOpen, setExternalOpen] = useState(false)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [detailOrder, setDetailOrder] = useState<PurchaseAdminOrder | null>(null)
  const [addingTag, setAddingTag] = useState(false)
  const [newTagName, setNewTagName] = useState('')
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null)

  const toastTimer = useRef<number | null>(null)
  const visualAbortRef = useRef<AbortController | null>(null)
  const loadAbortRef = useRef<AbortController | null>(null)

  const notify = useCallback((kind: 'ok' | 'err', msg: string) => {
    setToast({ kind, msg })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3500)
  }, [])

  const channelParams = useMemo(() => {
    if (platformFilter.startsWith('channel:')) return { order_channel: platformFilter.slice(8), external_source_id: undefined }
    if (platformFilter.startsWith('source:')) return { order_channel: undefined, external_source_id: platformFilter.slice(7) }
    return { order_channel: undefined, external_source_id: undefined }
  }, [platformFilter])

  const loadMeta = useCallback(async () => {
    try {
      const [cnt, tags, sh, src, ems] = await Promise.all([
        api.getPurchaseCounts(channelParams),
        api.getTagOptions(),
        api.getSheetStatus().catch(() => null),
        api.listOrderSources().catch(() => ({ items: [] })),
        api.listEmsBatches().catch(() => ({ dates: [] })),
      ])
      setCounts(cnt)
      setTagOptions(tags.options)
      if (sh) setSheetStatus(sh)
      setSources(src.items)
      setEmsDates(ems.dates)
      if (ems.dates.length > 0 && !selectedEmsDate) {
        setSelectedEmsDate(ems.dates[0]!.date)
        setSelectedEmsBatchId(ems.dates[0]!.batches[0]?.id || '')
      }
    } catch {
      // ignore background meta refresh error
    }
  }, [api, channelParams, selectedEmsDate])

  const loadOrders = useCallback(async () => {
    loadAbortRef.current?.abort()
    const ac = new AbortController()
    loadAbortRef.current = ac
    setLoading(true)
    try {
      const range = dateRangeForMode(dateMode, dateFrom, dateTo)
      const isAwaitingAll = activeStages.length === 1 && activeStages[0] === 'all'
      const stageParam = isAwaitingAll ? undefined : activeStages.join(',') || undefined
      const presetParam = isAwaitingAll ? 'awaiting_ship' : undefined

      const data = await api.getAllOrders({
        preset: presetParam,
        purchase_stage: stageParam,
        tag: activeTags.length > 0 ? activeTags.join(',') : undefined,
        shop_name_chinese: shopFilter || undefined,
        order_channel: channelParams.order_channel,
        external_source_id: channelParams.external_source_id,
        date_from: range.from,
        date_to: range.to,
        date_basis: range.from || range.to ? dateBasis : undefined,
        q: appliedSearch || undefined,
        match_item_ids: visualMatch?.itemIds,
        skip: (page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
        signal: ac.signal,
      })
      if (ac.signal.aborted) return
      setOrders(data.items)
      setFilteredTotal(data.pagination.filtered_total)
      setReceivable(data.receivable ?? null)
      setSearchMode(data.search?.mode ?? 'exact')
      setMatchedItemIds(new Set(data.search?.matched_item_ids ?? []))
    } catch (err) {
      if (ac.signal.aborted) return
      notify('err', err instanceof Error ? err.message : 'Không tải được danh sách đơn')
    } finally {
      if (!ac.signal.aborted) setLoading(false)
    }
  }, [
    activeStages,
    activeTags,
    api,
    appliedSearch,
    channelParams,
    dateBasis,
    dateFrom,
    dateMode,
    dateTo,
    notify,
    page,
    shopFilter,
    visualMatch,
  ])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  // Debounce search typing
  useEffect(() => {
    const t = window.setTimeout(() => {
      setAppliedSearch((prev) => {
        if (prev === search.trim()) return prev
        setPage(1)
        return search.trim()
      })
    }, 320)
    return () => window.clearTimeout(t)
  }, [search])

  useEffect(() => {
    const url = visualMatch?.previewUrl
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [visualMatch])

  const clearVisualMatch = useCallback(() => {
    visualAbortRef.current?.abort()
    visualAbortRef.current = null
    setVisualBusy(null)
    setVisualMatch(null)
    setPage(1)
  }, [])

  const runVisualSearch = async (input: { file: File } | { q: string }) => {
    visualAbortRef.current?.abort()
    const ac = new AbortController()
    visualAbortRef.current = ac
    const isImage = 'file' in input
    setVisualBusy(isImage ? 'image' : 'text')
    try {
      const file = isImage ? await shrinkSearchImage(input.file) : undefined
      if (ac.signal.aborted) return
      const res = await api.visualSearchPurchase({
        file,
        q: isImage ? undefined : input.q,
        signal: ac.signal,
      })
      if (ac.signal.aborted) return
      if (res.item_ids.length === 0) {
        notify(
          'err',
          res.images_ready < res.images_total
            ? `Đang chuẩn bị ảnh trong đơn (${res.images_ready}/${res.images_total}), thử lại sau ít phút.`
            : 'Không tìm thấy sản phẩm giống.',
        )
        return
      }
      setVisualMatch({
        kind: isImage ? 'image' : 'text',
        label: isImage ? 'Ảnh đã gửi' : input.q,
        previewUrl: file ? URL.createObjectURL(file) : undefined,
        itemIds: res.item_ids,
        imagesReady: res.images_ready,
        imagesTotal: res.images_total,
      })
      if (!isImage) {
        setSearch('')
        setAppliedSearch('')
      }
      setPage(1)
    } catch (err) {
      if (ac.signal.aborted) return
      notify('err', err instanceof Error ? err.message : 'Không tìm được sản phẩm giống')
    } finally {
      if (visualAbortRef.current === ac) {
        visualAbortRef.current = null
        setVisualBusy(null)
      }
    }
  }

  const toggleStage = (key: string) => {
    setPage(1)
    if (key === 'all_orders' || key === 'all' || key === 'shipped' || key === 'returned') {
      setActiveStages([key])
      setDateBasis(dateBasisForFilterKey(`stage:${key}`))
      return
    }
    setActiveStages((prev) => {
      if (prev.includes(key)) {
        const next = prev.filter((k) => k !== key)
        return next.length > 0 ? next : ['all']
      }
      const conflicts = new Set(CONFLICTING_STAGES[key] ?? [])
      const cleaned = prev.filter((k) => !conflicts.has(k) && k !== 'all_orders' && k !== 'all' && k !== 'shipped' && k !== 'returned')
      setDateBasis(dateBasisForFilterKey(`stage:${key}`))
      return [...cleaned, key]
    })
  }

  const toggleTag = (name: string) => {
    setPage(1)
    setActiveTags((prev) => {
      const exists = prev.includes(name)
      const next = exists ? prev.filter((t) => t !== name) : [...prev, name]
      if (!exists) setDateBasis(tagDateBasis(name))
      return next
    })
  }

  const handleAddTag = async () => {
    const clean = newTagName.trim()
    if (!clean) return
    try {
      const res = await api.addTagOption(clean)
      setTagOptions(res.options)
      setNewTagName('')
      setAddingTag(false)
      notify('ok', `Đã thêm tag cố định «${clean}».`)
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi thêm tag')
    }
  }

  const handleSyncSheet = async () => {
    setSyncingSheet(true)
    try {
      const res = await api.triggerSheetSync()
      notify(res.ok ? 'ok' : 'err', res.message)
      void loadMeta()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi đồng bộ Google Sheet')
    } finally {
      setSyncingSheet(false)
    }
  }

  const handleExportEms = async (format: 'ems' | 'shipping-import') => {
    try {
      const { blob, filename } = await api.exportEmsExcel({
        format,
        batch_id: selectedEmsBatchId || undefined,
        dispatch_date: selectedEmsDate || undefined,
      })
      downloadBlobFile(blob, filename)
      notify('ok', `Đã tải ${filename}`)
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi xuất file EMS')
    }
  }

  const handleExportPurchase = async () => {
    try {
      const range = dateRangeForMode(dateMode, dateFrom, dateTo)
      const isAwaitingAll = activeStages.length === 1 && activeStages[0] === 'all'
      const { blob, filename } = await api.exportPurchaseExcel({
        preset: isAwaitingAll ? 'awaiting_ship' : undefined,
        purchase_stage: isAwaitingAll ? undefined : activeStages.join(',') || undefined,
        tag: activeTags.length > 0 ? activeTags.join(',') : undefined,
        shop_name_chinese: shopFilter || undefined,
        order_channel: channelParams.order_channel,
        external_source_id: channelParams.external_source_id,
        date_from: range.from,
        date_to: range.to,
        date_basis: range.from || range.to ? dateBasis : undefined,
        q: appliedSearch || undefined,
        match_item_ids: visualMatch?.itemIds,
      })
      downloadBlobFile(blob, filename)
      notify('ok', `Đã tải ${filename}`)
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi xuất Excel')
    }
  }

  const patchOrdersLocally = (updated: PurchaseAdminOrder[]) => {
    const map = new Map(updated.map((o) => [o.id, o]))
    setOrders((prev) => prev.map((o) => map.get(o.id) ?? o))
    setDetailOrder((cur) => (cur && map.has(cur.id) ? map.get(cur.id)! : cur))
  }

  const currentEmsBatches = emsDates.find((d) => d.date === selectedEmsDate)?.batches ?? []
  const selectedOrdersList = orders.filter((o) => selectedIds.has(o.id))
  const totalPages = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE))

  return (
    <div className="min-w-0 space-y-3 text-gray-900">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Quản lý đơn đặt và gửi</h2>
          <p className="text-xs text-gray-500">
            Lên đơn → đặt hàng TQ → nhập mã vận chuyển → hàng về ghép đúng khách → gửi. Đơn mới nhất xếp trên.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-emerald-200 bg-emerald-50">
            <a
              href={sheetStatus?.sheet_url || undefined}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!sheetStatus?.sheet_url) {
                  e.preventDefault()
                  notify('err', 'Chưa cấu hình Google Sheet trong mục cài đặt shop.')
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <span className={`h-2 w-2 rounded-full ${sheetStatus?.enabled ? 'bg-emerald-500' : 'bg-gray-400'}`} />
              Google Sheet ↗
            </a>
            <button
              type="button"
              disabled={syncingSheet}
              onClick={() => void handleSyncSheet()}
              className="border-l border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            >
              {syncingSheet ? 'Đang đồng bộ…' : 'Đồng bộ ngay'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSourcesOpen(true)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            Kết nối nguồn đơn
          </button>
          <button
            type="button"
            onClick={() => setExternalOpen(true)}
            className="rounded-lg bg-[#ea580c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c2410c]"
          >
            + Thêm đơn Zalo / FB
          </button>
        </div>
      </div>

      {/* Row 1: Stage pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {ROW1_PILLS.map((pill) => {
          const active = activeStages.includes(pill.key)
          const count = pill.key === 'all' ? counts.awaiting_ship ?? 0 : counts[pill.key] ?? 0
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => toggleStage(pill.key)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                active ? pill.activeCls : pill.idleCls
              }`}
            >
              {pill.badge ? (
                <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-bold ${active ? 'bg-white/25 text-white' : pill.badgeCls}`}>
                  {pill.badge}
                </span>
              ) : null}
              <span>{pill.label}</span>
              <span className="tabular-nums opacity-85">({count})</span>
            </button>
          )
        })}
      </div>

      {/* Row 2: 4 Hết hàng, 5 Đơn hoàn, 6..10 Tags + Custom + Thêm tag */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => toggleStage('out_of_stock')}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
            activeStages.includes('out_of_stock')
              ? 'border-red-600 bg-red-600 text-white'
              : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
          }`}
        >
          <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-bold ${activeStages.includes('out_of_stock') ? 'bg-white/25 text-white' : 'bg-red-500 text-white'}`}>
            4
          </span>
          Hết hàng <span className="tabular-nums">({counts.out_of_stock ?? 0})</span>
        </button>

        <button
          type="button"
          onClick={() => toggleStage('returned')}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
            activeStages.includes('returned')
              ? 'border-rose-700 bg-rose-700 text-white'
              : 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
          }`}
        >
          <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-bold ${activeStages.includes('returned') ? 'bg-white/25 text-white' : 'bg-rose-600 text-white'}`}>
            5
          </span>
          Đơn hoàn <span className="tabular-nums">({counts.returned ?? 0})</span>
        </button>

        {tagOptions.map((opt, idx) => {
          const active = activeTags.includes(opt.name)
          const st = tagPillStyle(opt.name, active)
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => toggleTag(opt.name)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${st.cls}`}
            >
              <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-bold ${active ? 'bg-white/25 text-white' : st.badgeCls}`}>
                {6 + idx}
              </span>
              <span>{opt.name}</span>
              <span className="tabular-nums">({opt.count ?? 0})</span>
            </button>
          )
        })}

        {addingTag ? (
          <div className="inline-flex items-center gap-1">
            <input
              autoFocus
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleAddTag()
                if (e.key === 'Escape') setAddingTag(false)
              }}
              placeholder="Tên tag…"
              className="w-28 rounded border border-[#ea580c] bg-white px-2 py-0.5 text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleAddTag()}
              className="rounded bg-[#ea580c] px-2 py-1 text-[11px] font-semibold text-white"
            >
              Lưu
            </button>
            <button
              type="button"
              onClick={() => setAddingTag(false)}
              className="rounded border border-gray-300 bg-white px-1.5 py-1 text-[11px] text-gray-600"
            >
              ✕
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAddingTag(true)}
            className="rounded-lg border border-dashed border-gray-400 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-[#ea580c] hover:text-[#ea580c]"
          >
            + Thêm tag
          </button>
        )}
      </div>

      {/* EMS & Excel bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs">
        <span className="text-gray-600">
          Toàn bộ đơn đã cọc hoặc không cần cọc (gồm cả đơn chưa gửi và đơn đã gửi), mới nhất lên trên.
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-gray-700">File gửi EMS:</span>
          <select
            value={selectedEmsDate}
            onChange={(e) => {
              const d = e.target.value
              setSelectedEmsDate(d)
              const grp = emsDates.find((x) => x.date === d)
              setSelectedEmsBatchId(grp?.batches[0]?.id || '')
            }}
            className="rounded border border-gray-300 bg-white px-2 py-1 text-xs"
          >
            {emsDates.length === 0 ? <option value="">Chưa có lô EMS</option> : null}
            {emsDates.map((d) => (
              <option key={d.date} value={d.date}>
                {d.label} ({d.parcel_count} gói)
              </option>
            ))}
          </select>
          <select
            value={selectedEmsBatchId}
            onChange={(e) => setSelectedEmsBatchId(e.target.value)}
            className="rounded border border-gray-300 bg-white px-2 py-1 text-xs"
          >
            <option value="">Tất cả đợt trong ngày</option>
            {currentEmsBatches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batch_label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void handleExportEms('ems')}
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            ↓ Xuất file gửi EMS
          </button>
          <button
            type="button"
            onClick={() => void handleExportEms('shipping-import')}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            ↓ Export file import vận chuyển
          </button>
          <select
            value={exportScope}
            onChange={(e) => setExportScope(e.target.value as 'filtered' | 'selected')}
            className="rounded border border-gray-300 bg-white px-2 py-1 text-xs"
          >
            <option value="filtered">Theo bộ lọc đang xem</option>
            <option value="selected">Các đơn đang chọn ({selectedIds.size})</option>
          </select>
          <button
            type="button"
            onClick={() => void handleExportPurchase()}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            ↓ Xuất Excel
          </button>
        </div>
      </div>

      {/* Search bar + AI visual search */}
      <div>
        <div className="flex items-stretch gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onPaste={(e) => {
                const img = Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/'))
                if (!img) return
                e.preventDefault()
                void runVisualSearch({ file: img })
              }}
              placeholder="Gõ mô tả (áo khoác nữ, size xl, màu đen) hoặc mã VC, mã đơn, mã SP, tên, SĐT"
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-20 text-sm focus:border-[#ea580c] focus:outline-none focus:ring-1 focus:ring-[#ea580c]"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setAppliedSearch('')
                  setPage(1)
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-[#ea580c] hover:bg-orange-200"
              >
                Xóa tìm
              </button>
            ) : null}
          </div>
          <OrderImageSearchButton busy={visualBusy === 'image'} onImage={(file) => void runVisualSearch({ file })} />
        </div>

        {visualMatch ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs text-gray-700">
            {visualMatch.previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={visualMatch.previewUrl} alt="Ảnh đang tìm" className="h-9 w-9 rounded object-cover" />
            ) : null}
            <span>
              {visualMatch.kind === 'image' ? 'Đơn có sản phẩm giống ảnh' : `Đơn có sản phẩm gần nghĩa «${visualMatch.label}»`}
              , giống nhất ở trên. Gõ thêm màu, size để lọc tiếp.
              {visualMatch.imagesReady < visualMatch.imagesTotal
                ? ` Mới chuẩn bị xong ${visualMatch.imagesReady}/${visualMatch.imagesTotal} ảnh trong đơn, có thể còn sót.`
                : ''}
            </span>
            <button type="button" onClick={clearVisualMatch} className="font-semibold text-[#ea580c] hover:underline">
              {visualMatch.kind === 'image' ? 'Bỏ tìm theo ảnh' : 'Bỏ tìm theo nghĩa'}
            </button>
          </div>
        ) : null}

        {appliedSearch && !loading && !visualMatch && (searchMode !== 'exact' || filteredTotal === 0) ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-gray-600">
            {filteredTotal > 0 ? (
              <span>
                {searchMode === 'partial'
                  ? 'Không có đơn khớp hết mô tả. Đang hiện các đơn khớp nhiều ý nhất.'
                  : 'Không có đơn khớp đúng dấu. Đang hiện kết quả khi bỏ qua dấu.'}
              </span>
            ) : null}
            {/\p{L}{2,}/u.test(appliedSearch) ? (
              <button
                type="button"
                disabled={visualBusy !== null}
                onClick={() => void runVisualSearch({ q: appliedSearch })}
                className="font-semibold text-[#ea580c] hover:underline disabled:opacity-60"
              >
                {visualBusy === 'text' ? 'Đang tìm theo nghĩa…' : 'Tìm theo nghĩa bằng AI'}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Filter & action toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-100 p-0.5">
            {(
              [
                ['day', 'Ngày'],
                ['week', 'Tuần'],
                ['month', 'Tháng'],
                ['range', 'Khoảng ngày'],
                ['all', 'Tất cả'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setDateMode(k)
                  setPage(1)
                }}
                className={`rounded-md px-2.5 py-1 text-xs transition-colors ${
                  dateMode === k
                    ? 'bg-white font-semibold text-[#ea580c] shadow-sm ring-1 ring-orange-200/80'
                    : 'font-medium text-gray-600 hover:text-gray-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {dateMode !== 'all' ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50/60 px-2 py-0.5">
              <input
                type={dateMode === 'month' ? 'month' : 'date'}
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value)
                  setPage(1)
                }}
                className="rounded border border-gray-200 bg-white px-1.5 py-0.5 text-xs"
              />
              {dateMode === 'range' ? (
                <>
                  <span>–</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value)
                      setPage(1)
                    }}
                    className="rounded border border-gray-200 bg-white px-1.5 py-0.5 text-xs"
                  />
                </>
              ) : null}
              <select
                value={dateBasis}
                onChange={(e) => {
                  setDateBasis(e.target.value)
                  setPage(1)
                }}
                className="max-w-[14rem] bg-transparent py-0.5 text-xs font-semibold text-[#ea580c] focus:outline-none"
              >
                {Object.entries(DATE_BASIS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
                {activeTags.map((t) => (
                  <option key={tagDateBasis(t)} value={tagDateBasis(t)}>
                    {dateBasisLabel(tagDateBasis(t))}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {receivable ? (
            <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-gray-800">
              Cần thu:{' '}
              <strong className="tabular-nums text-gray-900">{formatVnd(receivable.amount_due)} đ</strong>{' '}
              <span className="text-gray-600">({receivable.order_count} đơn)</span>
            </span>
          ) : null}

          {shopFilter ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 font-medium text-[#ea580c]">
              Shop: {shopFilter}
              <button type="button" onClick={() => setShopFilter(null)} className="font-bold">
                ✕
              </button>
            </span>
          ) : null}

          {(activeTags.length > 0 || shopFilter || visualMatch || platformFilter) ? (
            <button
              type="button"
              onClick={() => {
                setActiveTags([])
                setShopFilter(null)
                setPlatformFilter('')
                clearVisualMatch()
                setPage(1)
              }}
              className="font-medium text-gray-500 hover:text-[#ea580c] hover:underline"
            >
              Bỏ lọc
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScanOpen((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
              scanOpen
                ? 'border-[#ea580c] bg-orange-50 text-[#ea580c]'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            Quét hàng về
          </button>

          <select
            value={platformFilter}
            onChange={(e) => {
              setPlatformFilter(e.target.value)
              setPage(1)
            }}
            className={`rounded-lg border px-2 py-1 text-xs font-medium ${
              platformFilter
                ? 'border-[#ea580c] bg-orange-50 text-[#ea580c]'
                : 'border-gray-300 bg-white text-gray-700'
            }`}
          >
            <option value="">Nền tảng: Tất cả nền tảng</option>
            <option value="channel:web">Web shop</option>
            <option value="channel:zalo">Zalo</option>
            <option value="channel:facebook">Facebook</option>
            <option value="channel:other">Khác</option>
            {sources.map((s) => (
              <option key={s.id} value={`source:${s.id}`}>
                Nguồn: {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={selectedOrdersList.length === 0}
            onClick={() => setEmsOpen(true)}
            className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45"
          >
            Gửi hàng EMS{selectedOrdersList.length > 0 ? ` (${selectedOrdersList.length})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setExternalOpen(true)}
            className="rounded-lg border border-[#ea580c] bg-orange-50 px-2.5 py-1 text-xs font-semibold text-[#ea580c] hover:bg-[#ea580c] hover:text-white"
          >
            + Thêm đơn Zalo
          </button>

          <button
            type="button"
            onClick={() => {
              void loadOrders()
              void loadMeta()
            }}
            className="text-xs font-semibold text-[#ea580c] hover:underline"
          >
            Làm mới
          </button>
        </div>
      </div>

      {scanOpen ? (
        <PurchaseScanBar
          api={api}
          onOrdersUpdated={(updated) => {
            patchOrdersLocally(updated)
            void loadMeta()
          }}
          onNotify={notify}
        />
      ) : null}

      {/* Main Table */}
      <div className={loading ? 'opacity-60 transition-opacity' : ''}>
        <PurchaseSheetTable
          orders={orders}
          api={api}
          selectedOrderIds={selectedIds}
          onToggleOrderSelect={(oid) =>
            setSelectedIds((prev) => {
              const next = new Set(prev)
              if (next.has(oid)) next.delete(oid)
              else next.add(oid)
              return next
            })
          }
          onToggleSelectAll={(visibleIds) =>
            setSelectedIds((prev) => {
              const next = new Set(prev)
              const allOn = visibleIds.every((id) => next.has(id))
              for (const id of visibleIds) {
                if (allOn) next.delete(id)
                else next.add(id)
              }
              return next
            })
          }
          searchQuery={search.trim() || appliedSearch}
          matchedItemIds={matchedItemIds}
          tagOptions={tagOptions}
          onFilterShop={(shop) => {
            setShopFilter(shop)
            setPage(1)
          }}
          onFilterSearch={(q) => {
            setSearch(q)
            setAppliedSearch(q)
            setPage(1)
          }}
          onOpenDetail={(o) => setDetailOrder(o)}
          onOrdersChanged={patchOrdersLocally}
          onRefreshAll={() => void loadMeta()}
          onNotify={notify}
          pageOffset={(page - 1) * PAGE_SIZE}
        />
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span>
          Hiển thị {orders.length} / <strong>{filteredTotal}</strong> đơn (trang {page}/{totalPages})
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-gray-300 bg-white px-2.5 py-1 hover:bg-gray-50 disabled:opacity-40"
          >
            ← Trước
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded border border-gray-300 bg-white px-2.5 py-1 hover:bg-gray-50 disabled:opacity-40"
          >
            Sau →
          </button>
        </div>
      </div>

      {/* Modals */}
      <EmsDispatchModal
        open={emsOpen}
        orders={selectedOrdersList}
        api={api}
        onClose={() => setEmsOpen(false)}
        onDispatched={(batchId, msg) => {
          notify('ok', msg)
          setSelectedIds(new Set())
          setSelectedEmsBatchId(batchId)
          void loadOrders()
          void loadMeta()
        }}
        onNotify={notify}
      />

      <ExternalOrderModal
        open={externalOpen}
        api={api}
        onClose={() => setExternalOpen(false)}
        onCreated={(order) => {
          notify('ok', `Đã tạo đơn ${order.order_code}.`)
          void loadOrders()
          void loadMeta()
        }}
        onNotify={notify}
      />

      <OrderSourcesModal
        open={sourcesOpen}
        api={api}
        onClose={() => setSourcesOpen(false)}
        onChanged={() => {
          void loadOrders()
          void loadMeta()
        }}
        onNotify={notify}
      />

      <AdminOrderDetailModal
        order={detailOrder}
        api={api}
        onClose={() => setDetailOrder(null)}
        onUpdated={(u) => {
          patchOrdersLocally([u])
          void loadMeta()
        }}
        onNotify={notify}
      />

      {/* Toast */}
      {toast ? (
        <div
          className={`fixed bottom-4 right-4 z-[120] rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-xl ${
            toast.kind === 'ok' ? 'bg-emerald-600' : 'bg-red-600'
          }`}
        >
          {toast.msg}
        </div>
      ) : null}
    </div>
  )
}
