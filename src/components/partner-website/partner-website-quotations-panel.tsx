'use client'

import { useCallback, useEffect, useState } from 'react'
import type { PartnerQuotationDetail } from '@/lib/db/messaging-partner-quotations-pg'
import type { WebLocale } from '@/lib/i18n/config'

export function PartnerWebsiteQuotationsPanel({
  partnerId,
  siteSlug,
  locale,
  sectionId,
  onToast,
}: {
  partnerId: string
  siteSlug?: string | null
  locale: WebLocale
  sectionId?: string
  onToast?: (msg: string, variant?: 'default' | 'destructive') => void
}) {
  void locale
  const [quotations, setQuotations] = useState<PartnerQuotationDetail[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<PartnerQuotationDetail | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/messaging/partners/${encodeURIComponent(partnerId)}/quotations`)
      const json = (await res.json()) as { quotations?: PartnerQuotationDetail[] }
      if (Array.isArray(json.quotations)) setQuotations(json.quotations)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [partnerId])

  useEffect(() => {
    void load()
  }, [load])

  async function saveQuote() {
    if (!editing) return
    setSaving(true)
    try {
      const res = await fetch(
        `/api/messaging/partners/${encodeURIComponent(partnerId)}/quotations/${encodeURIComponent(editing.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: editing.status === 'rfq_new' ? 'sent' : editing.status,
            companyName: editing.companyName,
            companyTaxCode: editing.companyTaxCode,
            companyAddress: editing.companyAddress,
            vatPercent: editing.vatPercent,
            discountAmount: editing.discountAmount,
            shippingFeeAmount: editing.shippingFeeAmount,
            depositPercent: editing.depositPercent,
            paymentTerms: editing.paymentTerms,
            deliveryTerms: editing.deliveryTerms,
            warrantyTerms: editing.warrantyTerms,
            adminNote: editing.adminNote,
            items: editing.items,
          }),
        }
      )
      const json = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !json.ok) {
        onToast?.(json.error || 'Lỗi lưu báo giá', 'destructive')
        return
      }
      onToast?.('Đã cập nhật & phát hành Báo giá thành công!')
      setEditing(null)
      void load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <section id={sectionId} className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="text-base font-bold">Báo giá Doanh nghiệp B2B & Yêu cầu Báo giá (RFQ)</h3>
          <p className="text-xs text-muted-foreground">
            Duyệt yêu cầu RFQ từ khách, điền đơn giá sỉ/dự án, cấu hình VAT & xuất link Báo giá PDF khổ A4 chốt cọc 1-click.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-md border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
        >
          Làm mới ({quotations.length})
        </button>
      </div>

      {loading ? (
        <p className="py-6 text-sm text-muted-foreground">Đang tải danh sách báo giá...</p>
      ) : quotations.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          Chưa có yêu cầu báo giá nào. Khách bấm «Yêu cầu báo giá» trên máy móc hoặc Giỏ hàng sẽ hiện ngay tại đây.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {quotations.map((q) => {
            const publicUrl = siteSlug ? `/site/${siteSlug}/quote/${q.publicToken}` : null
            return (
              <div key={q.id} className="rounded-lg border p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold">{q.quoteNumber}</span>
                    <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">
                      {q.status}
                    </span>
                    <span className="ml-2 font-medium">
                      {q.companyName ? `${q.companyName} (${q.customerName})` : q.customerName} — {q.customerPhone}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <strong className="text-orange-600">
                      {q.totalAmount.toLocaleString('vi-VN')}₫ (VAT {q.vatPercent}%)
                    </strong>
                    <button
                      type="button"
                      onClick={() => setEditing(JSON.parse(JSON.stringify(q)) as PartnerQuotationDetail)}
                      className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Chỉnh giá & Duyệt gửi
                    </button>
                    {publicUrl ? (
                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border px-2.5 py-1 text-xs font-semibold hover:bg-muted"
                      >
                        Mở PDF A4 ↗
                      </a>
                    ) : null}
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {q.items.map((it) => `${it.productName} (×${it.quantity} ${it.unitLabel})`).join(' · ')}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {editing ? (
        <div className="mt-5 rounded-xl border-2 border-slate-900 bg-slate-50 p-4 text-sm">
          <div className="flex items-center justify-between pb-3">
            <h4 className="font-bold">Chỉnh sửa & Phát hành Báo giá {editing.quoteNumber}</h4>
            <button type="button" onClick={() => setEditing(null)} className="text-xs underline">
              Đóng
            </button>
          </div>
          <div className="space-y-2">
            {editing.items.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-12 items-center gap-2 rounded border bg-white p-2">
                <div className="col-span-5 font-medium">{item.productName}</div>
                <input
                  className="col-span-2 rounded border px-2 py-1 text-xs"
                  value={item.unitLabel}
                  onChange={(e) => {
                    const next = [...editing.items]
                    next[idx] = { ...item, unitLabel: e.target.value }
                    setEditing({ ...editing, items: next })
                  }}
                />
                <input
                  type="number"
                  min={1}
                  className="col-span-2 rounded border px-2 py-1 text-xs"
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...editing.items]
                    next[idx] = { ...item, quantity: Math.max(1, Number(e.target.value) || 1) }
                    setEditing({ ...editing, items: next })
                  }}
                />
                <input
                  type="number"
                  min={0}
                  className="col-span-3 rounded border px-2 py-1 text-xs font-bold"
                  value={item.unitPrice}
                  placeholder="Đơn giá (VND)"
                  onChange={(e) => {
                    const next = [...editing.items]
                    next[idx] = { ...item, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                    setEditing({ ...editing, items: next })
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="text-xs font-semibold">
              VAT (%)
              <input
                type="number"
                className="mt-1 w-full rounded border bg-white px-2 py-1"
                value={editing.vatPercent}
                onChange={(e) => setEditing({ ...editing, vatPercent: Number(e.target.value) || 0 })}
              />
            </label>
            <label className="text-xs font-semibold">
              Phí vận tải / Lắp đặt (đ)
              <input
                type="number"
                className="mt-1 w-full rounded border bg-white px-2 py-1"
                value={editing.shippingFeeAmount}
                onChange={(e) => setEditing({ ...editing, shippingFeeAmount: Number(e.target.value) || 0 })}
              />
            </label>
            <label className="text-xs font-semibold">
              Chiết khấu tổng (đ)
              <input
                type="number"
                className="mt-1 w-full rounded border bg-white px-2 py-1"
                value={editing.discountAmount}
                onChange={(e) => setEditing({ ...editing, discountAmount: Number(e.target.value) || 0 })}
              />
            </label>
            <label className="text-xs font-semibold">
              Yêu cầu Đặt cọc (%)
              <input
                type="number"
                className="mt-1 w-full rounded border bg-white px-2 py-1"
                value={editing.depositPercent}
                onChange={(e) => setEditing({ ...editing, depositPercent: Number(e.target.value) || 0 })}
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveQuote()}
              className="rounded-md bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700"
            >
              {saving ? 'Đang lưu...' : 'Lưu & Phát hành Báo giá cho khách'}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
