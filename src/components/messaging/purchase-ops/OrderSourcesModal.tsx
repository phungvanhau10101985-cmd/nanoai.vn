'use client'

import { useCallback, useEffect, useState } from 'react'
import type { PurchaseOpsApi } from '@/lib/messaging/purchase-ops/client-api'
import type { ExternalOrderSourceOut } from '@/lib/messaging/purchase-ops/types'
import { formatDateTimeVn } from './utils'

type Props = {
  open: boolean
  api: PurchaseOpsApi
  onClose: () => void
  onChanged: () => void
  onNotify: (kind: 'ok' | 'err', msg: string) => void
}

export default function OrderSourcesModal({ open, api, onClose, onChanged, onNotify }: Props) {
  const [sources, setSources] = useState<ExternalOrderSourceOut[]>([])
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.listOrderSources()
      setSources(res.items)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Không tải được nguồn đơn')
    } finally {
      setLoading(false)
    }
  }, [api, onNotify])

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  if (!open) return null

  const handleAdd = async () => {
    if (!url.trim()) return
    setBusyId('new')
    try {
      await api.createOrderSource({ name: name.trim() || 'Nguồn đơn ngoài', url: url.trim() })
      setName('')
      setUrl('')
      await load()
      onChanged()
      onNotify('ok', 'Đã thêm kết nối nguồn đơn.')
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Lỗi thêm nguồn đơn')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3">
          <div>
            <h3 className="text-base font-bold text-gray-900">Kết nối nguồn đơn</h3>
            <p className="text-xs text-gray-500">Đồng bộ đơn đã cọc từ shop ngoài qua cổng xuất chuẩn.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:grid-cols-12">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên nguồn (vd: Shop A)"
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm sm:col-span-4 focus:border-[#ea580c] focus:outline-none"
            />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="URL cổng xuất (https://...)"
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm sm:col-span-6 focus:border-[#ea580c] focus:outline-none"
            />
            <button
              type="button"
              disabled={busyId === 'new' || !url.trim()}
              onClick={() => void handleAdd()}
              className="rounded-lg bg-[#ea580c] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#c2410c] disabled:opacity-50 sm:col-span-2"
            >
              Thêm
            </button>
          </div>

          {loading ? <p className="text-sm text-gray-500">Đang tải danh sách nguồn…</p> : null}
          {!loading && sources.length === 0 ? (
            <p className="text-sm text-gray-500">Chưa có nguồn đơn nào được kết nối.</p>
          ) : null}

          <div className="space-y-2.5">
            {sources.map((src) => (
              <div key={src.id} className="rounded-lg border border-gray-200 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{src.name}</p>
                    <p className="font-mono text-[11px] text-gray-500">{src.url_masked}</p>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      Đồng bộ gần nhất: {formatDateTimeVn(src.last_synced_at)}{' '}
                      {src.last_ok === true ? <span className="font-semibold text-emerald-700">· OK</span> : null}
                      {src.last_ok === false ? <span className="font-semibold text-red-600">· Lỗi: {src.last_error}</span> : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === src.id}
                      onClick={async () => {
                        setBusyId(src.id)
                        try {
                          const r = await api.syncOrderSource(src.id)
                          onNotify(r.ok ? 'ok' : 'err', r.message)
                          await load()
                          onChanged()
                        } finally {
                          setBusyId(null)
                        }
                      }}
                      className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      Kéo đơn
                    </button>
                    <button
                      type="button"
                      disabled={busyId === src.id}
                      onClick={async () => {
                        setBusyId(src.id)
                        try {
                          const r = await api.pushOrderSourceFulfillment(src.id)
                          onNotify(r.ok ? 'ok' : 'err', r.message)
                          await load()
                        } finally {
                          setBusyId(null)
                        }
                      }}
                      className="rounded border border-orange-200 bg-orange-50 px-2.5 py-1 font-semibold text-[#ea580c] hover:bg-orange-100"
                    >
                      Đẩy TT gửi
                    </button>
                    <button
                      type="button"
                      disabled={busyId === src.id}
                      onClick={async () => {
                        setBusyId(src.id)
                        try {
                          await api.deleteOrderSource(src.id)
                          await load()
                          onChanged()
                        } finally {
                          setBusyId(null)
                        }
                      }}
                      className="rounded border border-red-200 px-2.5 py-1 font-semibold text-red-600 hover:bg-red-50"
                    >
                      Gỡ
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
