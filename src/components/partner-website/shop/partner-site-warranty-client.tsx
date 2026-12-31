'use client'

import { useCallback, useEffect, useState } from 'react'
import type { PartnerWarrantyCardRow, PartnerWarrantyTicketRow } from '@/lib/db/messaging-partner-warranty-pg'
import {
  PARTNER_WARRANTY_TICKET_STEPS,
  type PartnerWarrantyTicketStatus,
} from '@/lib/messaging/partner-warranty-ticket-steps'
import type { WebLocale } from '@/lib/i18n/config'
import type { PartnerSiteBusinessProfile } from '@/lib/partner-website/shop/partner-site-business-profile'

type WarrantyCopy = {
  badge: string
  title: string
  subtitle: string
  tabLookup: string
  tabActivate: string
  tabTicket: string
  searchPlaceholder: string
  searchBtn: string
  searchingBtn: string
  emptyResult: string
  cardActive: string
  cardReady: string
  cardExpired: string
  cardVoided: string
  serialLabel: string
  customerLabel: string
  activatedLabel: string
  expiresLabel: string
  remainingDaysLabel: string
  nextMaintLabel: string
  requestRepairBtn: string
  ticketsHeading: string
  activateHeading: string
  activateDesc: string
  activateBtn: string
  ticketHeading: string
  ticketDesc: string
  submitTicketBtn: string
}

const COPY: Record<WebLocale, WarrantyCopy> = {
  vi: {
    badge: 'TRUNG TÂM BẢO HÀNH ĐIỆN TỬ & KỸ THUẬT HẬU MÃI',
    title: 'Tra cứu, Kích hoạt Bảo hành Serial & Gửi Phiếu Kỹ thuật',
    subtitle:
      'Quét mã QR trên thân máy hoặc nhập Số điện thoại / Số Serial (S/N) để kiểm tra thời hạn bảo hành chính hãng, lịch bảo dưỡng định kỳ và theo dõi tiến độ sửa chữa 7 bước.',
    tabLookup: '1. Tra cứu Bảo hành & Tiến độ',
    tabActivate: '2. Kích hoạt Serial mới',
    tabTicket: '3. Báo lỗi / Đặt lịch Bảo trì',
    searchPlaceholder: 'Nhập Số điện thoại mua hàng, Số Serial máy (VD: SN-2026...) hoặc Mã phiếu BH...',
    searchBtn: 'Tra cứu ngay',
    searchingBtn: 'Đang tra cứu...',
    emptyResult: 'Không tìm thấy thẻ bảo hành hoặc phiếu kỹ thuật khớp thông tin vừa nhập.',
    cardActive: 'ĐANG TRONG HẠN BẢO HÀNH',
    cardReady: 'CHỜ KÍCH HOẠT',
    cardExpired: 'HẾT HẠN BẢO HÀNH',
    cardVoided: 'ĐÃ THU HỒI',
    serialLabel: 'Số Serial (S/N)',
    customerLabel: 'Khách hàng',
    activatedLabel: 'Ngày kích hoạt',
    expiresLabel: 'Hạn bảo hành đến',
    remainingDaysLabel: 'Còn lại {n} ngày bảo hành',
    nextMaintLabel: 'Lịch bảo dưỡng định kỳ kế tiếp',
    requestRepairBtn: '🛠 Gửi yêu cầu Bảo hành / Báo lỗi máy này',
    ticketsHeading: 'Lịch sử & Tiến độ Phiếu Kỹ thuật – Bảo hành',
    activateHeading: 'Kích hoạt Bảo hành Điện tử theo Số Serial / Tem QR',
    activateDesc: 'Dành cho máy mua tại đại lý, showroom hoặc vừa nhận bàn giao có dán tem Serial chờ kích hoạt.',
    activateBtn: 'Kích hoạt Bảo hành ngay',
    ticketHeading: 'Gửi Phiếu Báo lỗi Kỹ thuật / Yêu cầu Bảo hành – Bảo dưỡng',
    ticketDesc: 'Kỹ sư trực trạm sẽ tiếp nhận, chẩn đoán từ xa hoặc hướng dẫn gửi máy / cử kỹ thuật xuống xưởng.',
    submitTicketBtn: 'Gửi Phiếu Kỹ thuật',
  },
  en: {
    badge: 'ELECTRONIC SERIAL WARRANTY & TECHNICAL SERVICE PORTAL',
    title: 'Verify Serial Warranty, Activate QR & Submit Service Tickets',
    subtitle:
      'Enter your phone number or machine Serial Number (S/N) to check warranty validity, scheduled maintenance, and 7-step repair progress.',
    tabLookup: '1. Warranty & Repair Lookup',
    tabActivate: '2. Activate New Serial',
    tabTicket: '3. Report Fault / Maintenance',
    searchPlaceholder: 'Enter Phone Number, Machine Serial (e.g. SN-2026...), or Ticket Code...',
    searchBtn: 'Lookup',
    searchingBtn: 'Searching...',
    emptyResult: 'No warranty card or service ticket matched your query.',
    cardActive: 'ACTIVE WARRANTY',
    cardReady: 'READY TO ACTIVATE',
    cardExpired: 'WARRANTY EXPIRED',
    cardVoided: 'VOIDED',
    serialLabel: 'Serial Number (S/N)',
    customerLabel: 'Customer',
    activatedLabel: 'Activated On',
    expiresLabel: 'Valid Until',
    remainingDaysLabel: '{n} days remaining',
    nextMaintLabel: 'Next Scheduled Maintenance',
    requestRepairBtn: '🛠 Submit Service / Warranty Request for this Machine',
    ticketsHeading: 'Technical Service & Repair Tickets',
    activateHeading: 'Activate Electronic Serial Warranty',
    activateDesc: 'Register your newly delivered machine serial number to activate official warranty coverage.',
    activateBtn: 'Activate Warranty Now',
    ticketHeading: 'Submit Technical Fault / Warranty / Maintenance Ticket',
    ticketDesc: 'Attach fault symptoms and photo/video links so our engineers can diagnose promptly.',
    submitTicketBtn: 'Submit Service Ticket',
  },
  zh: {
    badge: '序列号电子保修与技术服务中心',
    title: '保修期查询、新机激活与技术维修工单',
    subtitle: '输入购买手机号或设备序列号（S/N）即可查询电子保修卡、定期保养提醒及7步维修进度。',
    tabLookup: '1. 保修与维修进度查询',
    tabActivate: '2. 新设备序列号激活',
    tabTicket: '3. 故障报修 / 预约保养',
    searchPlaceholder: '输入手机号、设备序列号 (S/N) 或维修工单号...',
    searchBtn: '立即查询',
    searchingBtn: '查询中...',
    emptyResult: '未找到匹配的电子保修卡或维修工单。',
    cardActive: '保修期内',
    cardReady: '待激活',
    cardExpired: '已过保修期',
    cardVoided: '已作废',
    serialLabel: '序列号 (S/N)',
    customerLabel: '客户',
    activatedLabel: '激活日期',
    expiresLabel: '保修截止',
    remainingDaysLabel: '剩余 {n} 天保修',
    nextMaintLabel: '下次定期保养日期',
    requestRepairBtn: '🛠 为此设备提交报修 / 保养申请',
    ticketsHeading: '技术维修与保养工单进度',
    activateHeading: '激活设备序列号电子保修',
    activateDesc: '输入机身铭牌或二维码贴纸上的序列号完成正品保修注册。',
    activateBtn: '立即激活保修',
    ticketHeading: '提交故障报修 / 定期保养工单',
    ticketDesc: '填写故障现象并附上照片/视频链接，技术工程师将尽快响应。',
    submitTicketBtn: '提交技术工单',
  },
  ja: {
    badge: 'シリアル電子保証・技術アフターサービス窓口',
    title: '電子保証照会・シリアル有効化・修理メンテナンス受付',
    subtitle: 'お電話番号または機体シリアル番号（S/N）で保証期間、定期点検予定、7段階の修理進捗をご確認いただけます。',
    tabLookup: '1. 保証・修理進捗の照会',
    tabActivate: '2. 新規シリアル保証登録',
    tabTicket: '3. 故障相談・点検依頼',
    searchPlaceholder: '電話番号、シリアル番号 (S/N)、または受付番号を入力...',
    searchBtn: '照会する',
    searchingBtn: '検索中...',
    emptyResult: '該当する電子保証書または修理受付が見つかりませんでした。',
    cardActive: '保証期間内',
    cardReady: '有効化待ち',
    cardExpired: '保証期間満了',
    cardVoided: '無効',
    serialLabel: 'シリアル番号 (S/N)',
    customerLabel: 'お客様',
    activatedLabel: '保証開始日',
    expiresLabel: '保証満了日',
    remainingDaysLabel: '残り {n} 日',
    nextMaintLabel: '次回推奨メンテナンス日',
    requestRepairBtn: '🛠 この機材の修理・点検を依頼する',
    ticketsHeading: '修理・メンテナンス受付履歴と進捗',
    activateHeading: 'シリアル番号で電子保証を有効化',
    activateDesc: '機体ラベルのシリアル番号とご連絡先を入力して保証を開始します。',
    activateBtn: '保証を有効化する',
    ticketHeading: '技術不具合・保証修理・定期点検の申し込み',
    ticketDesc: '症状や写真・動画URLをご記入ください。担当技術者が迅速に診断いたします。',
    submitTicketBtn: '技術チケットを送信',
  },
  ko: {
    badge: '시리얼 전자보증 및 기술 A/S 센터',
    title: '보증 기간 조회, 정품 등록 및 수리/점검 접수',
    subtitle: '연락처 또는 장비 시리얼 번호(S/N)를 입력하여 보증 기간, 정기 점검 일정 및 7단계 수리 진행 현황을 확인하세요.',
    tabLookup: '1. 보증 및 수리 진행 조회',
    tabActivate: '2. 신규 시리얼 정품 등록',
    tabTicket: '3. 고장 접수 / 정기 점검 신청',
    searchPlaceholder: '연락처, 시리얼 번호(S/N) 또는 A/S 접수번호 입력...',
    searchBtn: '조회하기',
    searchingBtn: '조회 중...',
    emptyResult: '일치하는 전자보증서 또는 A/S 접수 내역이 없습니다.',
    cardActive: '보증 유효',
    cardReady: '활성화 대기',
    cardExpired: '보증 만료',
    cardVoided: '무효',
    serialLabel: '시리얼 번호 (S/N)',
    customerLabel: '고객명',
    activatedLabel: '보증 시작일',
    expiresLabel: '보증 만료일',
    remainingDaysLabel: '잔여 보증 {n}일',
    nextMaintLabel: '다음 정기 점검 예정일',
    requestRepairBtn: '🛠 이 장비 A/S · 점검 신청하기',
    ticketsHeading: '기술 A/S 및 정비 진행 내역',
    activateHeading: '시리얼 전자보증 정품 등록',
    activateDesc: '장비 명판의 시리얼 번호와 연락처를 입력하여 공식 보증을 활성화합니다.',
    activateBtn: '보증 즉시 활성화',
    ticketHeading: '고장 증상 및 보증 수리 · 정기 점검 접수',
    ticketDesc: '이상 증상과 사진/동영상 링크를 남겨주시면 엔지니어가 신속히 진단해 드립니다.',
    submitTicketBtn: '기술 A/S 접수하기',
  },
}

const STEP_LABELS_VI: Record<PartnerWarrantyTicketStatus, string> = {
  received: '1. Tiếp nhận',
  diagnosing: '2. Chẩn đoán KT',
  awaiting_approval: '3. Báo phương án',
  repairing: '4. Đang sửa chữa',
  tested_ok: '5. Test tải OK',
  returning: '6. Bàn giao trả máy',
  completed: '7. Hoàn tất',
  cancelled: 'Đã hủy',
}

export function PartnerSiteWarrantyClient({
  siteSlug,
  locale,
  initialQuery = '',
  businessProfile = null,
}: {
  siteSlug: string
  locale: WebLocale
  initialQuery?: string
  businessProfile?: PartnerSiteBusinessProfile | null
}) {
  const t = COPY[locale] || COPY.en
  const [tab, setTab] = useState<'lookup' | 'activate' | 'ticket'>('lookup')
  const [query, setQuery] = useState(initialQuery)
  const [busy, setBusy] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cards, setCards] = useState<PartnerWarrantyCardRow[]>([])
  const [tickets, setTickets] = useState<PartnerWarrantyTicketRow[]>([])

  // Activation state
  const [actSerial, setActSerial] = useState(initialQuery)
  const [actName, setActName] = useState('')
  const [actPhone, setActPhone] = useState('')
  const [actEmail, setActEmail] = useState('')

  // Ticket state
  const [tkSerial, setTkSerial] = useState('')
  const [tkProduct, setTkProduct] = useState('')
  const [tkName, setTkName] = useState('')
  const [tkPhone, setTkPhone] = useState('')
  const [tkAddress, setTkAddress] = useState('')
  const [tkServiceType, setTkServiceType] = useState<'warranty' | 'paid_repair' | 'maintenance'>('warranty')
  const [tkReceiveMode, setTkReceiveMode] = useState<'send_to_center' | 'remote_support' | 'onsite_visit'>('send_to_center')
  const [tkIssue, setTkIssue] = useState('')
  const [tkMediaUrl, setTkMediaUrl] = useState('')

  const runLookup = useCallback(
    async (qText: string) => {
      const trimmed = qText.trim()
      if (trimmed.length < 3) return
      setError('')
      setNotice('')
      setBusy(true)
      try {
        const res = await fetch(
          `/api/site/${encodeURIComponent(siteSlug)}/warranty?q=${encodeURIComponent(trimmed)}`
        )
        const json = (await res.json()) as {
          ok?: boolean
          error?: string
          cards?: PartnerWarrantyCardRow[]
          tickets?: PartnerWarrantyTicketRow[]
        }
        if (!res.ok || !json.ok) {
          setError(json.error || 'Lỗi tra cứu bảo hành.')
          return
        }
        setCards(json.cards ?? [])
        setTickets(json.tickets ?? [])
        setSearched(true)
      } catch {
        setError('Lỗi kết nối mạng.')
      } finally {
        setBusy(false)
      }
    },
    [siteSlug]
  )

  useEffect(() => {
    if (initialQuery.trim().length >= 3) {
      void runLookup(initialQuery)
    }
  }, [initialQuery, runLookup])

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const res = await fetch(`/api/site/${encodeURIComponent(siteSlug)}/warranty`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'activate',
          serialNumber: actSerial,
          customerName: actName,
          customerPhone: actPhone,
          customerEmail: actEmail,
        }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        error?: string
        card?: PartnerWarrantyCardRow
      }
      if (!res.ok || !json.ok || !json.card) {
        setError(json.error || 'Không thể kích hoạt bảo hành.')
        return
      }
      setNotice(`Đã kích hoạt thành công bảo hành cho Serial ${json.card.serialNumber}!`)
      setCards([json.card])
      setSearched(true)
      setTab('lookup')
      setQuery(json.card.serialNumber)
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const res = await fetch(`/api/site/${encodeURIComponent(siteSlug)}/warranty`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_ticket',
          serialNumber: tkSerial,
          productName: tkProduct,
          customerName: tkName,
          customerPhone: tkPhone,
          customerAddress: tkAddress,
          serviceType: tkServiceType,
          receiveMode: tkReceiveMode,
          issueDescription: tkIssue,
          mediaUrls: tkMediaUrl.trim() ? [tkMediaUrl.trim()] : [],
        }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        error?: string
        ticket?: PartnerWarrantyTicketRow
      }
      if (!res.ok || !json.ok || !json.ticket) {
        setError(json.error || 'Không thể gửi phiếu kỹ thuật.')
        return
      }
      setNotice(`Đã tiếp nhận Phiếu Kỹ thuật mã #${json.ticket.ticketCode}!`)
      setTickets((prev) => [json.ticket!, ...prev])
      setSearched(true)
      setTab('lookup')
      setQuery(json.ticket.ticketCode)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ maxWidth: 980, margin: '24px auto 56px', padding: '0 16px', fontVariantNumeric: 'tabular-nums' }}>
      <div style={{ marginBottom: 20 }}>
        <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 5, fontSize: 11.5, fontWeight: 800, background: 'color-mix(in srgb,var(--pw-primary,#0f172a) 10%,var(--pw-surface,#f8fafc))', color: 'var(--pw-primary,#0f172a)' }}>
          🛡 {businessProfile?.warrantyCenterName || t.badge}
        </span>
        <h1 style={{ margin: '8px 0 6px', fontSize: 26, fontWeight: 800 }}>{t.title}</h1>
        <p style={{ margin: 0, color: 'var(--pw-muted,#475569)', fontSize: 14.5 }}>{t.subtitle}</p>
        {(businessProfile?.warrantyCenterAddress ||
          businessProfile?.hotlineTechnical ||
          businessProfile?.workingHours ||
          (businessProfile?.warrantyPolicyBullets?.length ?? 0) > 0) ? (
          <div style={{ marginTop: 14, padding: '12px 16px', borderRadius: 10, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)', fontSize: 13.5, lineHeight: 1.55 }}>
            {businessProfile?.warrantyCenterAddress ? (
              <div><strong>📍 Trạm tiếp nhận Bảo hành:</strong> {businessProfile.warrantyCenterAddress}</div>
            ) : null}
            {(businessProfile?.hotlineTechnical || businessProfile?.hotlineSales || businessProfile?.workingHours) ? (
              <div>
                {(businessProfile?.hotlineTechnical || businessProfile?.hotlineSales) ? (
                  <><strong>📞 Hotline Kỹ thuật / Bảo hành:</strong> {businessProfile.hotlineTechnical || businessProfile.hotlineSales}</>
                ) : null}
                {businessProfile?.workingHours ? (
                  <> · <strong>Giờ tiếp nhận:</strong> {businessProfile.workingHours}</>
                ) : null}
              </div>
            ) : null}
            {businessProfile?.warrantyPolicyBullets && businessProfile.warrantyPolicyBullets.length > 0 ? (
              <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: 13, color: 'var(--pw-muted,#475569)' }}>
                {businessProfile.warrantyPolicyBullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20, borderBottom: '1px solid var(--pw-border,#cbd5e1)', paddingBottom: 12 }}>
        {(['lookup', 'activate', 'ticket'] as const).map((key) => {
          const label = key === 'lookup' ? t.tabLookup : key === 'activate' ? t.tabActivate : t.tabTicket
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key)
                setError('')
              }}
              style={{
                padding: '9px 16px',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: 13.5,
                cursor: 'pointer',
                border: active ? 'none' : '1px solid var(--pw-border,#cbd5e1)',
                background: active ? 'var(--pw-primary,#0f172a)' : 'var(--pw-surface,#fff)',
                color: active ? '#fff' : 'var(--pw-text,#0f172a)',
              }}
            >
              {label}
            </button>
          )
        })}
      </div>

      {notice ? (
        <div style={{ marginBottom: 16, padding: '12px 16px', borderRadius: 8, background: '#dcfce7', color: '#166534', fontWeight: 700 }}>
          ✓ {notice}
        </div>
      ) : null}
      {error ? (
        <div style={{ marginBottom: 16, padding: '12px 16px', borderRadius: 8, background: '#fef2f2', color: '#dc2626', fontWeight: 600 }}>
          {error}
        </div>
      ) : null}

      {tab === 'lookup' ? (
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void runLookup(query)
            }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 22 }}
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              style={{ flex: '1 1 320px', padding: '12px 14px', borderRadius: 8, border: '1.5px solid var(--pw-border,#cbd5e1)', fontSize: 14.5 }}
            />
            <button
              type="submit"
              disabled={busy}
              className="pw-shop-btn pw-shop-btn-buy"
              style={{ padding: '12px 24px', borderRadius: 8, fontWeight: 800, border: 'none', cursor: 'pointer' }}
            >
              {busy ? t.searchingBtn : t.searchBtn}
            </button>
          </form>

          {searched && cards.length === 0 && tickets.length === 0 ? (
            <div style={{ padding: 24, borderRadius: 10, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)', textAlign: 'center', color: 'var(--pw-muted,#64748b)' }}>
              {t.emptyResult}
            </div>
          ) : null}

          {cards.length > 0 ? (
            <div style={{ display: 'grid', gap: 16, marginBottom: 28 }}>
              {cards.map((card) => {
                const isActive = card.status === 'active'
                const badgeText =
                  card.status === 'active'
                    ? t.cardActive
                    : card.status === 'ready_to_activate'
                      ? t.cardReady
                      : card.status === 'expired'
                        ? t.cardExpired
                        : t.cardVoided
                return (
                  <div
                    key={card.id}
                    style={{
                      padding: 20,
                      borderRadius: 12,
                      border: `2px solid ${isActive ? '#16a34a' : 'var(--pw-border,#cbd5e1)'}`,
                      background: 'var(--pw-surface,#fff)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                      <span style={{ padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 800, background: isActive ? '#dcfce7' : '#f1f5f9', color: isActive ? '#166534' : '#334155' }}>
                        {badgeText}
                      </span>
                      <span style={{ fontSize: 13.5, fontWeight: 800 }}>
                        {t.serialLabel}: <code style={{ padding: '3px 8px', borderRadius: 5, background: '#0f172a', color: '#fff' }}>{card.serialNumber}</code>
                      </span>
                    </div>
                    <h3 style={{ margin: '4px 0 10px', fontSize: 18, fontWeight: 800 }}>{card.productName}</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10, fontSize: 13.5 }}>
                      {card.customerName ? <div><strong>{t.customerLabel}:</strong> {card.customerName}</div> : null}
                      {card.activatedAt ? <div><strong>{t.activatedLabel}:</strong> {new Date(card.activatedAt).toLocaleDateString('vi-VN')}</div> : null}
                      {card.expiresAt ? <div><strong>{t.expiresLabel}:</strong> {new Date(card.expiresAt).toLocaleDateString('vi-VN')}</div> : null}
                      {card.remainingDays != null && card.remainingDays > 0 ? (
                        <div style={{ color: '#16a34a', fontWeight: 800 }}>
                          ✓ {t.remainingDaysLabel.replace('{n}', String(card.remainingDays))}
                        </div>
                      ) : null}
                      {card.nextMaintenanceAt ? (
                        <div style={{ color: 'var(--pw-buy,#ea580c)', fontWeight: 700 }}>
                          🔧 {t.nextMaintLabel}: {new Date(card.nextMaintenanceAt).toLocaleDateString('vi-VN')}
                        </div>
                      ) : null}
                    </div>
                    {card.warrantyTerms ? (
                      <p style={{ margin: '12px 0 0', paddingTop: 10, borderTop: '1px dashed var(--pw-border,#cbd5e1)', fontSize: 12.5, color: 'var(--pw-muted,#64748b)' }}>
                        {card.warrantyTerms}
                      </p>
                    ) : null}
                    <div style={{ marginTop: 14 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setTkSerial(card.serialNumber)
                          setTkProduct(card.productName)
                          setTkName(card.customerName)
                          setTkPhone(card.customerPhone)
                          setTab('ticket')
                        }}
                        className="pw-shop-btn pw-shop-btn-outline"
                        style={{ padding: '8px 14px', borderRadius: 7, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                      >
                        {t.requestRepairBtn}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}

          {tickets.length > 0 ? (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>{t.ticketsHeading}</h2>
              <div style={{ display: 'grid', gap: 14 }}>
                {tickets.map((tk) => {
                  const activeStepIdx = PARTNER_WARRANTY_TICKET_STEPS.indexOf(tk.status)
                  return (
                    <div key={tk.id} style={{ padding: 18, borderRadius: 12, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#fff)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <strong>Phiếu #{tk.ticketCode} — {tk.productName}</strong>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--pw-buy,#ea580c)' }}>
                          {STEP_LABELS_VI[tk.status] || tk.status}
                        </span>
                      </div>
                      {tk.serialNumber ? <div style={{ fontSize: 12.5, color: 'var(--pw-muted,#64748b)', marginTop: 2 }}>Serial: {tk.serialNumber}</div> : null}

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(105px,1fr))', gap: 6, margin: '14px 0' }}>
                        {PARTNER_WARRANTY_TICKET_STEPS.map((step, idx) => {
                          const done = activeStepIdx >= idx
                          return (
                            <div
                              key={step}
                              style={{
                                padding: '6px 8px',
                                borderRadius: 6,
                                fontSize: 11.5,
                                fontWeight: 700,
                                textAlign: 'center',
                                background: done ? 'var(--pw-primary,#0f172a)' : '#f1f5f9',
                                color: done ? '#fff' : '#64748b',
                              }}
                            >
                              {STEP_LABELS_VI[step]}
                            </div>
                          )
                        })}
                      </div>

                      <p style={{ margin: '8px 0', fontSize: 13.5 }}><strong>Mô tả lỗi:</strong> {tk.issueDescription}</p>
                      {tk.diagnosisNote ? <p style={{ margin: '4px 0', fontSize: 13.5 }}><strong>Chẩn đoán kỹ thuật:</strong> {tk.diagnosisNote}</p> : null}
                      {tk.replacedPartsNote ? <p style={{ margin: '4px 0', fontSize: 13.5 }}><strong>Vật tư / Linh kiện xử lý:</strong> {tk.replacedPartsNote}</p> : null}
                      {tk.returnTrackingCode ? <p style={{ margin: '4px 0', fontSize: 13.5 }}><strong>Mã vận đơn gửi trả:</strong> {tk.returnTrackingCode}</p> : null}
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'activate' ? (
        <form onSubmit={handleActivate} style={{ padding: 22, borderRadius: 12, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#fff)', display: 'grid', gap: 14 }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 800 }}>{t.activateHeading}</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--pw-muted,#64748b)' }}>{t.activateDesc}</p>
          </div>
          <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
            {t.serialLabel} *
            <input required value={actSerial} onChange={(e) => setActSerial(e.target.value)} placeholder="VD: SN-202612-A1B2C3" style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Họ tên / Đơn vị sử dụng *
              <input required value={actName} onChange={(e) => setActName(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Số điện thoại kích hoạt *
              <input required type="tel" value={actPhone} onChange={(e) => setActPhone(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
          </div>
          <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
            Email nhận nhắc lịch bảo dưỡng định kỳ (tuỳ chọn)
            <input type="email" value={actEmail} onChange={(e) => setActEmail(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
          </label>
          <div>
            <button type="submit" disabled={busy} className="pw-shop-btn pw-shop-btn-buy" style={{ padding: '12px 24px', borderRadius: 8, fontWeight: 800, border: 'none', cursor: 'pointer' }}>
              {t.activateBtn}
            </button>
          </div>
        </form>
      ) : null}

      {tab === 'ticket' ? (
        <form onSubmit={handleCreateTicket} style={{ padding: 22, borderRadius: 12, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#fff)', display: 'grid', gap: 14 }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 800 }}>{t.ticketHeading}</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--pw-muted,#64748b)' }}>{t.ticketDesc}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Số Serial máy (nếu có)
              <input value={tkSerial} onChange={(e) => setTkSerial(e.target.value)} placeholder="VD: SN-2026..." style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Tên máy / Model *
              <input required value={tkProduct} onChange={(e) => setTkProduct(e.target.value)} placeholder="VD: Máy hàn MIG-350P 380V" style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Loại yêu cầu kỹ thuật
              <select value={tkServiceType} onChange={(e) => setTkServiceType(e.target.value as 'warranty' | 'paid_repair' | 'maintenance')} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }}>
                <option value="warranty">Bảo hành chính hãng</option>
                <option value="maintenance">Bảo dưỡng / Thay dầu – lọc định kỳ</option>
                <option value="paid_repair">Sửa chữa dịch vụ (máy ngoài / hết hạn BH)</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Hình thức tiếp nhận mong muốn
              <select value={tkReceiveMode} onChange={(e) => setTkReceiveMode(e.target.value as 'send_to_center' | 'remote_support' | 'onsite_visit')} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }}>
                <option value="remote_support">Kỹ sư gọi Video / Zalo hướng dẫn kiểm tra ngay</option>
                <option value="send_to_center">Gửi máy về Trạm Bảo hành</option>
                <option value="onsite_visit">Đặt lịch Kỹ thuật viên xuống tận nhà xưởng</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Họ tên người liên hệ *
              <input required value={tkName} onChange={(e) => setTkName(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
              Số điện thoại / Zalo *
              <input required type="tel" value={tkPhone} onChange={(e) => setTkPhone(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
            </label>
          </div>
          <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
            Địa chỉ xưởng / Địa chỉ nhận trả máy
            <input value={tkAddress} onChange={(e) => setTkAddress(e.target.value)} style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
          </label>
          <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
            Mô tả triệu chứng lỗi / Mã lỗi hiển thị *
            <textarea required rows={3} value={tkIssue} onChange={(e) => setTkIssue(e.target.value)} placeholder="Mô tả hiện tượng máy không lên nguồn, báo đèn quá nhiệt, sụt áp khí..." style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
          </label>
          <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 700 }}>
            Link Ảnh / Video quay hiện tượng lỗi (Google Drive / YouTube / Ảnh — nếu có)
            <input value={tkMediaUrl} onChange={(e) => setTkMediaUrl(e.target.value)} placeholder="https://..." style={{ padding: '10px 12px', borderRadius: 7, border: '1px solid var(--pw-border,#cbd5e1)' }} />
          </label>
          <div>
            <button type="submit" disabled={busy} className="pw-shop-btn pw-shop-btn-buy" style={{ padding: '12px 24px', borderRadius: 8, fontWeight: 800, border: 'none', cursor: 'pointer' }}>
              {t.submitTicketBtn}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
