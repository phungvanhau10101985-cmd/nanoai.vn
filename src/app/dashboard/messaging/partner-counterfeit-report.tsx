'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { imageLocalizationClient } from '@/lib/messaging/image-localization/image-localization-client'

type Status = 'unchecked' | 'checked' | 'clean' | 'flagged'

const TABS: { id: Status; label: string; hint: string }[] = [
  { id: 'unchecked', label: 'Chưa kiểm tra', hint: 'Chưa có kết quả' },
  { id: 'checked', label: 'Đã chạy', hint: 'Đã có kết quả' },
  { id: 'clean', label: 'Không vấn đề', hint: 'Đã chạy, không thấy logo' },
  { id: 'flagged', label: 'Gắn cờ hàng giả', hint: 'Có logo, không vào nguồn cấp' },
]

function formatCount(value: number | undefined): string {
  return new Intl.NumberFormat('vi-VN').format(value || 0)
}

function formatWhen(iso: string | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

function formatPrice(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('vi-VN').format(value) + 'đ'
}

export function PartnerCounterfeitReport({ partnerId }: { partnerId: string }) {
  const [status, setStatus] = useState<Status>('unchecked')
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof imageLocalizationClient.counterfeitOverview>> | null>(null)
  const [list, setList] = useState<Awaited<ReturnType<typeof imageLocalizationClient.counterfeitReport>> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState<null | 'selected' | 'all'>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadOverview = useCallback(() => {
    return imageLocalizationClient.counterfeitOverview(partnerId).then(setOverview).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Không tải được tiến trình')
    })
  }, [partnerId])

  const loadList = useCallback(() => {
    setLoading(true)
    return imageLocalizationClient
      .counterfeitReport(partnerId, { status, page, q: query })
      .then((res) => {
        setList(res)
        setError(null)
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Không tải được danh sách'))
      .finally(() => setLoading(false))
  }, [partnerId, status, page, query])

  useEffect(() => {
    void loadOverview()
    void loadList()
  }, [loadOverview, loadList])

  const running = Boolean(overview?.batch.running)
  useEffect(() => {
    const timer = window.setInterval(() => void loadOverview(), running ? 15000 : 60000)
    return () => window.clearInterval(timer)
  }, [loadOverview, running])

  useEffect(() => {
    setSelected(new Set())
  }, [status, query, partnerId])

  const items = list?.items || []
  const pageIds = useMemo(() => items.map((item) => item.id), [items])
  const allPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const flagged = status === 'flagged'
  const pages = Math.max(1, Math.ceil((list?.total || 0) / (list?.page_size || 50)))

  async function sendBatch() {
    setSending(true)
    setNotice(null)
    try {
      const res = await imageLocalizationClient.sendCounterfeitBatch(partnerId)
      setNotice(res.message)
      await loadOverview()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không gửi được batch')
    } finally {
      setSending(false)
    }
  }

  async function runDelete() {
    if (!confirm) return
    setDeleting(true)
    try {
      const res = await imageLocalizationClient.deleteCounterfeit(
        partnerId,
        confirm === 'all' ? { all_flagged: true, q: query } : { ids: [...selected] }
      )
      setNotice(`Đã xóa ${formatCount(res.deleted_count)} sản phẩm`)
      setConfirm(null)
      setSelected(new Set())
      setPage(1)
      await Promise.all([loadOverview(), loadList()])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không xóa được')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Báo cáo hàng giả</h2>
        <p className="mt-1 max-w-3xl text-xs sm:text-sm text-muted-foreground">
          Gemini 3.8 Flash đọc logo trên ảnh kho của shop này. Hàng có logo không bản địa hóa và không vào nguồn cấp.
          Kết quả có thể về trong 24 giờ.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {TABS.map((tab) => {
          const value = overview?.counts[tab.id]
          const active = status === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStatus(tab.id)
                setPage(1)
              }}
              className={`rounded-lg border px-3 py-3 text-left ${active ? 'border-foreground bg-background' : 'border-border bg-muted/40'}`}
            >
              <div className="text-xs text-muted-foreground">{tab.label}</div>
              <div className={`mt-1 text-2xl font-semibold ${tab.id === 'flagged' ? 'text-red-700' : ''}`}>
                {overview ? formatCount(value) : '…'}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{tab.hint}</div>
            </button>
          )
        })}
      </div>

      <div className="rounded-lg border border-border p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Tiến trình kiểm tra</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {overview?.batch.running ? 'Đang chạy.' : 'Chưa có batch đang chạy.'} Có thể gửi{' '}
              {formatCount(overview?.counts.batchable)} sản phẩm đang bán, có ảnh, chưa kiểm tra.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void sendBatch()}
            disabled={sending}
            className="rounded-lg bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {sending ? 'Đang xếp hàng…' : 'Gửi batch'}
          </button>
        </div>
        {overview?.batch.paused ? (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Lần gửi tự động vừa lỗi nên đang nghỉ
            {formatWhen(overview.batch.retry_at) ? ` đến ${formatWhen(overview.batch.retry_at)}` : ' khoảng 1 giờ'}.
            Hết giờ hệ thống tự gửi lại. Nút Gửi batch vẫn bấm được.
          </p>
        ) : null}
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <dt className="text-xs text-muted-foreground">Hàng đợi</dt>
            <dd className="font-medium">{formatCount(overview?.batch.queued)} sản phẩm</dd>
          </div>
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <dt className="text-xs text-muted-foreground">Đang dựng file</dt>
            <dd className="font-medium">
              {overview?.batch.building ? `${formatCount(overview.batch.building.product_count)} sản phẩm` : 'Không'}
            </dd>
          </div>
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <dt className="text-xs text-muted-foreground">Batch đang chạy</dt>
            <dd className="font-medium">
              {overview?.batch.inflight.length
                ? `${overview.batch.inflight.length} batch`
                : 'Không'}
            </dd>
          </div>
        </dl>
      </div>

      {notice ? <p className="text-sm text-emerald-800">{notice}</p> : null}
      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}{' '}
          <button type="button" className="font-medium underline" onClick={() => void Promise.all([loadOverview(), loadList()])}>
            Thử lại
          </button>
        </div>
      ) : null}

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setPage(1)
          setQuery(draft.trim())
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="SKU hoặc tên sản phẩm"
          aria-label="Tìm sản phẩm"
          className="w-full max-w-md rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm">
          Tìm
        </button>
      </form>

      {flagged ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Đã chọn {formatCount(selected.size)}</span>
          <button
            type="button"
            disabled={!selected.size || deleting}
            onClick={() => setConfirm('selected')}
            className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 disabled:opacity-40"
          >
            Xóa đã chọn
          </button>
          <button
            type="button"
            disabled={(overview?.counts.flagged || 0) === 0 || deleting}
            onClick={() => setConfirm('all')}
            className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Xóa tất cả
          </button>
        </div>
      ) : null}

      {loading ? <p className="text-sm text-muted-foreground">Đang tải danh sách…</p> : null}
      {!loading && (list?.total || 0) === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          {query ? 'Không có sản phẩm khớp từ khóa trong nhóm này.' : 'Chưa có sản phẩm trong nhóm này.'}
        </p>
      ) : null}
      {!loading && (list?.total || 0) > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground">
              <tr>
                {flagged ? (
                  <th className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={allPage}
                      onChange={() =>
                        setSelected((current) => {
                          const next = new Set(current)
                          if (allPage) pageIds.forEach((id) => next.delete(id))
                          else pageIds.forEach((id) => next.add(id))
                          return next
                        })
                      }
                      aria-label="Chọn tất cả sản phẩm trên trang này"
                    />
                  </th>
                ) : null}
                <th className="px-3 py-2 font-medium">Sản phẩm</th>
                <th className="px-3 py-2 font-medium">Kết quả</th>
                <th className="px-3 py-2 font-medium">Giá</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-border align-top">
                  {flagged ? (
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(item.id)}
                        onChange={() =>
                          setSelected((current) => {
                            const next = new Set(current)
                            if (next.has(item.id)) next.delete(item.id)
                            else next.add(item.id)
                            return next
                          })
                        }
                        aria-label={`Chọn ${item.name || item.sku}`}
                      />
                    </td>
                  ) : null}
                  <td className="px-3 py-3">
                    <div className="font-medium">{item.name || '—'}</div>
                    <div className="text-xs text-muted-foreground">{item.sku || item.id}</div>
                  </td>
                  <td className="px-3 py-3">
                    {item.risk
                      ? item.brands.join(', ') || 'Có logo'
                      : item.checked
                        ? 'Không có vấn đề'
                        : item.in_batch
                          ? 'Đang trong batch'
                          : 'Chưa chạy'}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{formatPrice(item.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {pages > 1 ? (
        <div className="flex items-center gap-2 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded border border-border px-3 py-1 disabled:opacity-40">
            Trước
          </button>
          <span>
            {page}/{pages}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((current) => current + 1)} className="rounded border border-border px-3 py-1 disabled:opacity-40">
            Sau
          </button>
        </div>
      ) : null}

      {confirm ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <p>
            {confirm === 'all'
              ? 'Xóa mọi sản phẩm đang gắn cờ hàng giả trong bộ lọc này?'
              : `Xóa ${formatCount(selected.size)} sản phẩm đã chọn?`}{' '}
            Sản phẩm bị xóa khỏi kho shop. Không hoàn tác.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setConfirm(null)} disabled={deleting} className="rounded-lg border border-border bg-background px-3 py-2">
              Hủy
            </button>
            <button type="button" onClick={() => void runDelete()} disabled={deleting} className="rounded-lg bg-red-700 px-3 py-2 font-medium text-white disabled:opacity-50">
              {deleting ? 'Đang xóa…' : 'Xóa sản phẩm'}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
