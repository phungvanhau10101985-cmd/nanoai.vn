'use client'

import { useCallback, useEffect, useState } from 'react'
import type { PartnerWarrantyCardRow, PartnerWarrantyTicketRow } from '@/lib/db/messaging-partner-warranty-pg'
import {
  PARTNER_WARRANTY_TICKET_STEPS,
  type PartnerWarrantyTicketStatus,
} from '@/lib/messaging/partner-warranty-ticket-steps'
import type { WebLocale } from '@/lib/i18n/config'
import type { PartnerSiteBusinessProfile } from '@/lib/partner-website/shop/partner-site-business-profile'

const STEP_LABELS: Record<PartnerWarrantyTicketStatus, string> = {
  received: '1. Mới tiếp nhận',
  diagnosing: '2. Đang chẩn đoán KT',
  awaiting_approval: '3. Chờ khách duyệt PA',
  repairing: '4. Đang sửa chữa',
  tested_ok: '5. Đã test tải OK',
  returning: '6. Đang gửi trả máy',
  completed: '7. Hoàn tất',
  cancelled: 'Đã hủy',
}

export function PartnerWebsiteWarrantyPanel({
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
  const [cards, setCards] = useState<PartnerWarrantyCardRow[]>([])
  const [tickets, setTickets] = useState<PartnerWarrantyTicketRow[]>([])
  const [businessProfile, setBusinessProfile] = useState<PartnerSiteBusinessProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [showIssueForm, setShowIssueForm] = useState(false)

  // Issue Serial form
  const [productName, setProductName] = useState('')
  const [serialNumber, setSerialNumber] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [orderCode, setOrderCode] = useState('')
  const [warrantyMonths, setWarrantyMonths] = useState(12)
  const [maintDays, setMaintDays] = useState(180)
  const [activateNow, setActivateNow] = useState(true)
  const [issuing, setIssuing] = useState(false)

  // Ticket edit modal
  const [activeTicket, setActiveTicket] = useState<PartnerWarrantyTicketRow | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [res, bpRes] = await Promise.all([
        fetch(`/api/messaging/partners/${encodeURIComponent(partnerId)}/warranty`),
        fetch(`/api/messaging/partners/${encodeURIComponent(partnerId)}/business-profile`).catch(
          () => null
        ),
      ])
      const json = (await res.json()) as {
        cards?: PartnerWarrantyCardRow[]
        tickets?: PartnerWarrantyTicketRow[]
      }
      setCards(json.cards ?? [])
      setTickets(json.tickets ?? [])
      if (bpRes && bpRes.ok) {
        const bpJson = (await bpRes.json().catch(() => null)) as {
          profile?: PartnerSiteBusinessProfile
        } | null
        if (bpJson?.profile) {
          setBusinessProfile(bpJson.profile)
          if (bpJson.profile.warrantyDefaultMonths > 0) {
            setWarrantyMonths(bpJson.profile.warrantyDefaultMonths)
          }
        }
      }
    } finally {
      setLoading(false)
    }
  }, [partnerId])

  useEffect(() => {
    void load()
  }, [load])

  async function handleIssueCard(e: React.FormEvent) {
    e.preventDefault()
    setIssuing(true)
    try {
      const res = await fetch(`/api/messaging/partners/${encodeURIComponent(partnerId)}/warranty`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName,
          serialNumber: serialNumber.trim() || null,
          customerName,
          customerPhone,
          orderCode,
          warrantyMonths,
          maintenanceIntervalDays: maintDays > 0 ? maintDays : null,
          activateNow,
        }),
      })
      const json = (await res.json()) as { ok?: boolean; error?: string; card?: PartnerWarrantyCardRow }
      if (!res.ok || !json.ok) {
        onToast?.(json.error || 'Lỗi cấp thẻ bảo hành', 'destructive')
        return
      }
      onToast?.(`Đã cấp mã Serial bảo hành ${json.card?.serialNumber}!`)
      setProductName('')
      setSerialNumber('')
      setShowIssueForm(false)
      void load()
    } finally {
      setIssuing(false)
    }
  }

  async function saveTicketStep() {
    if (!activeTicket) return
    const res = await fetch(`/api/messaging/partners/${encodeURIComponent(partnerId)}/warranty`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId: activeTicket.id,
        status: activeTicket.status,
        diagnosisNote: activeTicket.diagnosisNote,
        replacedPartsNote: activeTicket.replacedPartsNote,
        technicianName: activeTicket.technicianName,
        returnTrackingCode: activeTicket.returnTrackingCode,
        estimatedCostAmount: activeTicket.estimatedCostAmount,
      }),
    })
    const json = (await res.json()) as { ok?: boolean; error?: string }
    if (!res.ok || !json.ok) {
      onToast?.(json.error || 'Không thể cập nhật phiếu kỹ thuật', 'destructive')
      return
    }
    onToast?.(`Đã cập nhật tiến độ Phiếu #${activeTicket.ticketCode}`)
    setActiveTicket(null)
    void load()
  }

  function printQrSticker(card: PartnerWarrantyCardRow) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nanoai.vn'
    const lookupUrl = siteSlug
      ? `${origin}/site/${siteSlug}/warranty?q=${encodeURIComponent(card.qrLookupToken)}`
      : `${origin}/warranty?q=${encodeURIComponent(card.qrLookupToken)}`
    const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(lookupUrl)}`
    const brandHeader = (
      businessProfile?.shortBrandName ||
      businessProfile?.displayName ||
      'TEM BẢO HÀNH ĐIỆN TỬ'
    ).slice(0, 36)
    const hotlineNote = businessProfile?.hotlineTechnical || businessProfile?.hotlineSales || ''
    const footerHint =
      businessProfile?.qrStickerFooterText || 'Quét QR tra cứu & kích hoạt BH'
    const win = window.open('', '_blank', 'width=460,height=340')
    if (!win) return
    win.document.write(`<!DOCTYPE html><html><head><title>Tem Bảo Hành ${card.serialNumber}</title>
      <style>body{font-family:sans-serif;margin:16px} .tag{display:flex;gap:14px;align-items:center;border:2px solid #0f172a;border-radius:8px;padding:12px;max-width:400px} img{width:110px;height:110px}</style>
      </head><body onload="window.print()">
      <div class="tag">
        <img src="${qrImg}" alt="QR" />
        <div>
          <div style="font-size:11px;font-weight:800;text-transform:uppercase">${brandHeader}</div>
          <div style="font-size:14px;font-weight:900;margin:4px 0">${card.serialNumber}</div>
          <div style="font-size:11.5px">${card.productName.slice(0, 48)}</div>
          <div style="font-size:10.5px;margin-top:4px;color:#334155">BH: ${card.warrantyMonths} tháng · ${footerHint}</div>
          ${hotlineNote ? `<div style="font-size:10.5px;font-weight:700;margin-top:2px">KT/BH: ${hotlineNote}</div>` : ''}
        </div>
      </div></body></html>`)
    win.document.close()
  }

  return (
    <section id={sectionId} className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="text-base font-bold">Bảo hành Điện tử theo Serial, Tem QR & Phiếu Kỹ thuật 7 bước</h3>
          <p className="text-xs text-muted-foreground">
            Cấp Serial & in tem QR dán thân máy, quản lý thời hạn bảo hành, nhắc lịch bảo dưỡng định kỳ và xử lý phiếu sửa chữa.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowIssueForm((v) => !v)}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
          >
            + Cấp Serial / Tem QR Bảo hành
          </button>
          {siteSlug ? (
            <a
              href={`/site/${siteSlug}/warranty`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              Mở cổng /warranty ↗
            </a>
          ) : null}
        </div>
      </div>

      {showIssueForm ? (
        <form onSubmit={handleIssueCard} className="mt-4 grid gap-3 rounded-lg border bg-slate-50 p-4 text-xs sm:grid-cols-3">
          <label className="font-semibold sm:col-span-2">
            Tên Máy móc / Thiết bị *
            <input required value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="VD: Máy hàn MIG-350P 380V" className="mt-1 w-full rounded border bg-white px-2.5 py-1.5" />
          </label>
          <label className="font-semibold">
            Số Serial (Trống = tự sinh)
            <input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} placeholder="SN-2026..." className="mt-1 w-full rounded border bg-white px-2.5 py-1.5" />
          </label>
          <label className="font-semibold">
            Tên Khách hàng / Xưởng
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1 w-full rounded border bg-white px-2.5 py-1.5" />
          </label>
          <label className="font-semibold">
            SĐT Khách hàng
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="mt-1 w-full rounded border bg-white px-2.5 py-1.5" />
          </label>
          <label className="font-semibold">
            Mã đơn hàng
            <input value={orderCode} onChange={(e) => setOrderCode(e.target.value)} className="mt-1 w-full rounded border bg-white px-2.5 py-1.5" />
          </label>
          <label className="font-semibold">
            Hạn bảo hành (tháng)
            <input type="number" min={0} value={warrantyMonths} onChange={(e) => setWarrantyMonths(Number(e.target.value) || 0)} className="mt-1 w-full rounded border bg-white px-2.5 py-1.5" />
          </label>
          <label className="font-semibold">
            Chu kỳ nhắc bảo dưỡng (ngày)
            <input type="number" min={0} value={maintDays} onChange={(e) => setMaintDays(Number(e.target.value) || 0)} className="mt-1 w-full rounded border bg-white px-2.5 py-1.5" />
          </label>
          <label className="flex items-center gap-2 pt-4 font-semibold">
            <input type="checkbox" checked={activateNow} onChange={(e) => setActivateNow(e.target.checked)} />
            Kích hoạt ngay (Bỏ chọn = Tem QR chờ khách quét kích hoạt)
          </label>
          <div className="sm:col-span-3">
            <button type="submit" disabled={issuing} className="rounded bg-orange-600 px-4 py-2 font-bold text-white">
              {issuing ? 'Đang cấp...' : 'Lưu & Tạo Thẻ Bảo hành Serial'}
            </button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <p className="py-5 text-sm text-muted-foreground">Đang tải dữ liệu bảo hành...</p>
      ) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase text-muted-foreground">
              Phiếu Kỹ thuật & Sửa chữa ({tickets.length})
            </h4>
            {tickets.length === 0 ? (
              <p className="text-xs text-muted-foreground">Chưa có phiếu báo lỗi / bảo trì nào.</p>
            ) : (
              <div className="space-y-2">
                {tickets.slice(0, 15).map((tk) => (
                  <div key={tk.id} className="rounded border p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong>#{tk.ticketCode} — {tk.productName}</strong>
                      <span className="rounded bg-orange-100 px-2 py-0.5 font-bold text-orange-800">
                        {STEP_LABELS[tk.status] || tk.status}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      {tk.customerName} ({tk.customerPhone}) · {tk.issueDescription}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTicket({ ...tk })}
                      className="mt-2 rounded bg-slate-900 px-2.5 py-1 font-semibold text-white"
                    >
                      Cập nhật bước kỹ thuật
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold uppercase text-muted-foreground">
              Sổ Serial Máy đã cấp ({cards.length})
            </h4>
            {cards.length === 0 ? (
              <p className="text-xs text-muted-foreground">Chưa có mã Serial nào được cấp.</p>
            ) : (
              <div className="space-y-2">
                {cards.slice(0, 15).map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 rounded border p-3 text-xs">
                    <div>
                      <div className="font-bold">{c.serialNumber} — {c.productName}</div>
                      <div className="text-muted-foreground">
                        {c.customerName || 'Chưa gắn khách'} {c.customerPhone ? `(${c.customerPhone})` : ''} · {c.warrantyMonths} tháng ({c.status})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => printQrSticker(c)}
                      className="shrink-0 rounded border px-2.5 py-1 font-semibold hover:bg-muted"
                    >
                      🖨 In Tem QR
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTicket ? (
        <div className="mt-4 rounded-xl border-2 border-slate-900 bg-slate-50 p-4 text-xs">
          <div className="flex items-center justify-between pb-2">
            <strong>Xử lý Phiếu Kỹ thuật #{activeTicket.ticketCode}</strong>
            <button type="button" onClick={() => setActiveTicket(null)} className="underline">Đóng</button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="font-semibold">
              Bước tiến độ (7 bước)
              <select
                value={activeTicket.status}
                onChange={(e) => setActiveTicket({ ...activeTicket, status: e.target.value as PartnerWarrantyTicketStatus })}
                className="mt-1 w-full rounded border bg-white px-2 py-1.5"
              >
                {[...PARTNER_WARRANTY_TICKET_STEPS, 'cancelled' as const].map((st) => (
                  <option key={st} value={st}>{STEP_LABELS[st]}</option>
                ))}
              </select>
            </label>
            <label className="font-semibold">
              Kỹ thuật viên phụ trách
              <input value={activeTicket.technicianName} onChange={(e) => setActiveTicket({ ...activeTicket, technicianName: e.target.value })} className="mt-1 w-full rounded border bg-white px-2 py-1.5" />
            </label>
            <label className="font-semibold sm:col-span-2">
              Kết quả kiểm tra / Chẩn đoán kỹ thuật
              <input value={activeTicket.diagnosisNote} onChange={(e) => setActiveTicket({ ...activeTicket, diagnosisNote: e.target.value })} className="mt-1 w-full rounded border bg-white px-2 py-1.5" />
            </label>
            <label className="font-semibold">
              Linh kiện thay thế / Vật tư sử dụng
              <input value={activeTicket.replacedPartsNote} onChange={(e) => setActiveTicket({ ...activeTicket, replacedPartsNote: e.target.value })} className="mt-1 w-full rounded border bg-white px-2 py-1.5" />
            </label>
            <label className="font-semibold">
              Mã vận đơn gửi trả máy (nếu có)
              <input value={activeTicket.returnTrackingCode} onChange={(e) => setActiveTicket({ ...activeTicket, returnTrackingCode: e.target.value })} className="mt-1 w-full rounded border bg-white px-2 py-1.5" />
            </label>
          </div>
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => void saveTicketStep()} className="rounded bg-orange-600 px-4 py-1.5 font-bold text-white">
              Lưu cập nhật tiến độ
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
