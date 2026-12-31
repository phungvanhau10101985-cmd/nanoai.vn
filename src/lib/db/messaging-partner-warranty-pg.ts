import { randomBytes } from 'node:crypto'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'

export type PartnerWarrantyCardStatus = 'ready_to_activate' | 'active' | 'expired' | 'voided'

export type PartnerWarrantyTicketStatus =
  | 'received'
  | 'diagnosing'
  | 'awaiting_approval'
  | 'repairing'
  | 'tested_ok'
  | 'returning'
  | 'completed'
  | 'cancelled'

export const PARTNER_WARRANTY_TICKET_STEPS: readonly PartnerWarrantyTicketStatus[] = [
  'received',
  'diagnosing',
  'awaiting_approval',
  'repairing',
  'tested_ok',
  'returning',
  'completed',
] as const

export type PartnerWarrantyTimelineEntry = {
  status: PartnerWarrantyTicketStatus
  at: string
  note: string
  actor: 'customer' | 'technician' | 'system'
}

export type PartnerWarrantyCardRow = {
  id: string
  partnerId: string
  orderId: string | null
  inventoryId: string | null
  serialNumber: string
  qrLookupToken: string
  productName: string
  sku: string
  modelCode: string
  imageUrl: string
  customerName: string
  customerPhone: string
  customerEmail: string
  orderCode: string
  warrantyMonths: number
  warrantyTerms: string
  maintenanceIntervalDays: number | null
  status: PartnerWarrantyCardStatus
  purchasedAt: string | null
  activatedAt: string | null
  expiresAt: string | null
  nextMaintenanceAt: string | null
  remainingDays: number | null
  notes: string
  createdAt: string
}

export type PartnerWarrantyTicketRow = {
  id: string
  partnerId: string
  warrantyCardId: string | null
  ticketCode: string
  customerName: string
  customerPhone: string
  customerEmail: string
  customerAddress: string
  productName: string
  serialNumber: string
  serviceType: 'warranty' | 'paid_repair' | 'maintenance'
  receiveMode: 'send_to_center' | 'remote_support' | 'onsite_visit'
  status: PartnerWarrantyTicketStatus
  issueDescription: string
  mediaUrls: string[]
  diagnosisNote: string
  resolutionNote: string
  replacedPartsNote: string
  estimatedCostAmount: number
  technicianName: string
  returnTrackingCode: string
  timeline: PartnerWarrantyTimelineEntry[]
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function normalizeWarrantyPhoneDigits(raw: string | null | undefined): string {
  const digits = String(raw ?? '').replace(/\D+/g, '')
  if (!digits) return ''
  if (digits.startsWith('84') && digits.length >= 11) {
    return `0${digits.slice(2)}`
  }
  return digits
}

function isoOrNull(v: unknown): string | null {
  if (!v) return null
  if (v instanceof Date) return v.toISOString()
  const t = Date.parse(String(v))
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

function isoNow(v: unknown): string {
  return isoOrNull(v) || new Date().toISOString()
}

function addMonths(base: Date, months: number): Date {
  const d = new Date(base.getTime())
  d.setMonth(d.getMonth() + Math.max(0, Math.floor(months)))
  return d
}

function generateSerialNumber(prefix = 'SN'): string {
  const d = new Date()
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`
  const rand = randomBytes(3).toString('hex').toUpperCase()
  return `${prefix}-${ym}-${rand}`
}

function generateTicketCode(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const rand = randomBytes(2).toString('hex').toUpperCase()
  return `BH-${ymd}-${rand}`
}

function mapWarrantyCard(r: Record<string, unknown>): PartnerWarrantyCardRow {
  const expiresAt = isoOrNull(r.expires_at)
  let rawStatus = (String(r.status ?? 'active') as PartnerWarrantyCardStatus) || 'active'
  let remainingDays: number | null = null
  if (expiresAt) {
    const diffMs = Date.parse(expiresAt) - Date.now()
    remainingDays = Math.ceil(diffMs / 86400_000)
    if (rawStatus === 'active' && diffMs < 0) {
      rawStatus = 'expired'
    }
  }
  return {
    id: String(r.id),
    partnerId: String(r.partner_id),
    orderId: r.order_id ? String(r.order_id) : null,
    inventoryId: r.inventory_id ? String(r.inventory_id) : null,
    serialNumber: String(r.serial_number ?? ''),
    qrLookupToken: String(r.qr_lookup_token ?? ''),
    productName: String(r.product_name ?? ''),
    sku: String(r.sku ?? ''),
    modelCode: String(r.model_code ?? ''),
    imageUrl: String(r.image_url ?? ''),
    customerName: String(r.customer_name ?? ''),
    customerPhone: String(r.customer_phone ?? ''),
    customerEmail: String(r.customer_email ?? ''),
    orderCode: String(r.order_code ?? ''),
    warrantyMonths: Math.max(0, Math.floor(Number(r.warranty_months ?? 12) || 0)),
    warrantyTerms: String(r.warranty_terms ?? ''),
    maintenanceIntervalDays:
      r.maintenance_interval_days != null ? Math.floor(Number(r.maintenance_interval_days)) : null,
    status: rawStatus,
    purchasedAt: isoOrNull(r.purchased_at),
    activatedAt: isoOrNull(r.activated_at),
    expiresAt,
    nextMaintenanceAt: isoOrNull(r.next_maintenance_at),
    remainingDays,
    notes: String(r.notes ?? ''),
    createdAt: isoNow(r.created_at),
  }
}

function mapWarrantyTicket(r: Record<string, unknown>): PartnerWarrantyTicketRow {
  const media = Array.isArray(r.media_urls_json)
    ? r.media_urls_json.map((x) => String(x ?? '').trim()).filter(Boolean)
    : []
  const timeline = Array.isArray(r.timeline_json)
    ? (r.timeline_json as PartnerWarrantyTimelineEntry[])
    : []
  return {
    id: String(r.id),
    partnerId: String(r.partner_id),
    warrantyCardId: r.warranty_card_id ? String(r.warranty_card_id) : null,
    ticketCode: String(r.ticket_code ?? ''),
    customerName: String(r.customer_name ?? ''),
    customerPhone: String(r.customer_phone ?? ''),
    customerEmail: String(r.customer_email ?? ''),
    customerAddress: String(r.customer_address ?? ''),
    productName: String(r.product_name ?? ''),
    serialNumber: String(r.serial_number ?? ''),
    serviceType:
      r.service_type === 'paid_repair' || r.service_type === 'maintenance'
        ? r.service_type
        : 'warranty',
    receiveMode:
      r.receive_mode === 'remote_support' || r.receive_mode === 'onsite_visit'
        ? r.receive_mode
        : 'send_to_center',
    status: (String(r.status ?? 'received') as PartnerWarrantyTicketStatus) || 'received',
    issueDescription: String(r.issue_description ?? ''),
    mediaUrls: media,
    diagnosisNote: String(r.diagnosis_note ?? ''),
    resolutionNote: String(r.resolution_note ?? ''),
    replacedPartsNote: String(r.replaced_parts_note ?? ''),
    estimatedCostAmount: Math.max(0, Math.round(Number(r.estimated_cost_amount ?? 0) || 0)),
    technicianName: String(r.technician_name ?? ''),
    returnTrackingCode: String(r.return_tracking_code ?? ''),
    timeline,
    resolvedAt: isoOrNull(r.resolved_at),
    createdAt: isoNow(r.created_at),
    updatedAt: isoNow(r.updated_at),
  }
}

export async function issuePartnerWarrantyCardFromPg(input: {
  partnerId: string
  inventoryId?: string | null
  orderId?: string | null
  serialNumber?: string | null
  productName: string
  sku?: string
  modelCode?: string
  imageUrl?: string
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  orderCode?: string
  warrantyMonths?: number
  warrantyTerms?: string
  maintenanceIntervalDays?: number | null
  activateNow?: boolean
  notes?: string
}): Promise<PartnerWarrantyCardRow | null> {
  if (!isPgConfigured()) return null
  const pid = input.partnerId.trim()
  if (!UUID_RE.test(pid)) return null

  const serial = String(input.serialNumber ?? '').trim().toUpperCase() || generateSerialNumber('SN')
  const qrToken = randomBytes(16).toString('hex')
  const months = Math.max(0, Math.min(120, Math.floor(Number(input.warrantyMonths ?? 12) || 12)))
  const activateNow = input.activateNow !== false
  const now = new Date()
  const activatedAt = activateNow ? now.toISOString() : null
  const expiresAt = activateNow && months > 0 ? addMonths(now, months).toISOString() : null
  const maintDays =
    input.maintenanceIntervalDays != null && Number(input.maintenanceIntervalDays) > 0
      ? Math.floor(Number(input.maintenanceIntervalDays))
      : null
  const nextMaint =
    activateNow && maintDays ? new Date(now.getTime() + maintDays * 86400_000).toISOString() : null

  const phone = String(input.customerPhone ?? '').trim()
  const phoneDigits = normalizeWarrantyPhoneDigits(phone)

  const row = await pgQueryOne<Record<string, unknown>>(
    `insert into public.messaging_partner_warranty_cards (
       partner_id, order_id, inventory_id, serial_number, qr_lookup_token,
       product_name, sku, model_code, image_url,
       customer_name, customer_phone, customer_phone_digits, customer_email, order_code,
       warranty_months, warranty_terms, maintenance_interval_days,
       status, purchased_at, activated_at, expires_at, next_maintenance_at, notes
     ) values (
       $1::uuid, $2::uuid, $3::uuid, $4, $5,
       $6, $7, $8, $9,
       $10, $11, $12, $13, $14,
       $15, $16, $17,
       $18, $19::timestamptz, $20::timestamptz, $21::timestamptz, $22::timestamptz, $23
     )
     on conflict (partner_id, serial_number) do update
       set customer_name = coalesce(nullif(excluded.customer_name, ''), messaging_partner_warranty_cards.customer_name),
           customer_phone = coalesce(nullif(excluded.customer_phone, ''), messaging_partner_warranty_cards.customer_phone),
           customer_phone_digits = coalesce(nullif(excluded.customer_phone_digits, ''), messaging_partner_warranty_cards.customer_phone_digits),
           updated_at = now()
     returning *`,
    [
      pid,
      input.orderId && UUID_RE.test(input.orderId) ? input.orderId : null,
      input.inventoryId && UUID_RE.test(input.inventoryId) ? input.inventoryId : null,
      serial,
      qrToken,
      String(input.productName ?? '').trim().slice(0, 300) || 'Thiết bị cơ khí',
      String(input.sku ?? '').trim().slice(0, 120),
      String(input.modelCode ?? '').trim().slice(0, 120),
      String(input.imageUrl ?? '').trim().slice(0, 600),
      String(input.customerName ?? '').trim().slice(0, 180),
      phone.slice(0, 40),
      phoneDigits,
      String(input.customerEmail ?? '').trim().slice(0, 180),
      String(input.orderCode ?? '').trim().slice(0, 80),
      months,
      String(input.warrantyTerms ?? 'Bảo hành điện tử chính hãng theo số Serial máy.').trim(),
      maintDays,
      activateNow ? 'active' : 'ready_to_activate',
      activateNow ? now.toISOString() : null,
      activatedAt,
      expiresAt,
      nextMaint,
      String(input.notes ?? '').trim().slice(0, 1000),
    ]
  )
  return row ? mapWarrantyCard(row) : null
}

export async function lookupPartnerWarrantyPublicFromPg(
  partnerId: string,
  rawQuery: string
): Promise<{ cards: PartnerWarrantyCardRow[]; tickets: PartnerWarrantyTicketRow[] }> {
  if (!isPgConfigured()) return { cards: [], tickets: [] }
  const pid = partnerId.trim()
  const q = String(rawQuery ?? '').trim()
  if (!UUID_RE.test(pid) || q.length < 3) return { cards: [], tickets: [] }

  const phoneDigits = normalizeWarrantyPhoneDigits(q)
  const qLower = q.toLowerCase()

  const cardRows = await pgQuery<Record<string, unknown>>(
    `select * from public.messaging_partner_warranty_cards
     where partner_id = $1::uuid
       and (
         lower(serial_number) = $2
         or qr_lookup_token = $3
         or lower(order_code) = $2
         or ($4 <> '' and length($4) >= 8 and customer_phone_digits = $4)
       )
     order by created_at desc
     limit 25`,
    [pid, qLower, q, phoneDigits]
  )
  const cards = cardRows.map(mapWarrantyCard)
  const cardIds = cards.map((c) => c.id)

  const ticketRows = await pgQuery<Record<string, unknown>>(
    `select * from public.messaging_partner_warranty_tickets
     where partner_id = $1::uuid
       and (
         lower(ticket_code) = $2
         or lower(serial_number) = $2
         or ($3::text <> '' and length($3::text) >= 8 and customer_phone_digits = $3::text)
         or (cardinality($4::uuid[]) > 0 and warranty_card_id = any($4::uuid[]))
       )
     order by created_at desc
     limit 25`,
    [pid, qLower, phoneDigits, cardIds]
  )
  return { cards, tickets: ticketRows.map(mapWarrantyTicket) }
}

export async function activatePartnerWarrantyCardPublicFromPg(input: {
  partnerId: string
  serialOrToken: string
  customerName: string
  customerPhone: string
  customerEmail?: string
}): Promise<{ ok: true; card: PartnerWarrantyCardRow } | { ok: false; error: string }> {
  if (!isPgConfigured()) return { ok: false, error: 'Database not configured' }
  const pid = input.partnerId.trim()
  const key = input.serialOrToken.trim()
  if (!UUID_RE.test(pid) || !key) return { ok: false, error: 'Vui lòng nhập Số Serial máy.' }

  const existing = await pgQueryOne<Record<string, unknown>>(
    `select * from public.messaging_partner_warranty_cards
     where partner_id = $1::uuid
       and (lower(serial_number) = lower($2) or qr_lookup_token = $2)
     limit 1`,
    [pid, key]
  )
  if (!existing) {
    return {
      ok: false,
      error: 'Không tìm thấy Số Serial này trên hệ thống. Vui lòng kiểm tra lại tem máy hoặc liên hệ Hotline kỹ thuật.',
    }
  }
  const mapped = mapWarrantyCard(existing)
  if (mapped.status === 'voided') {
    return { ok: false, error: 'Thẻ bảo hành của số Serial này đã bị thu hồi.' }
  }
  if (mapped.status === 'active' && mapped.activatedAt) {
    return { ok: true, card: mapped }
  }

  const now = new Date()
  const expiresAt = addMonths(now, mapped.warrantyMonths).toISOString()
  const nextMaint = mapped.maintenanceIntervalDays
    ? new Date(now.getTime() + mapped.maintenanceIntervalDays * 86400_000).toISOString()
    : null
  const phone = input.customerPhone.trim()
  const phoneDigits = normalizeWarrantyPhoneDigits(phone)

  const updated = await pgQueryOne<Record<string, unknown>>(
    `update public.messaging_partner_warranty_cards
     set status = 'active',
         customer_name = $3,
         customer_phone = $4,
         customer_phone_digits = $5,
         customer_email = $6,
         purchased_at = coalesce(purchased_at, $7::timestamptz),
         activated_at = $7::timestamptz,
         expires_at = $8::timestamptz,
         next_maintenance_at = $9::timestamptz,
         updated_at = now()
     where partner_id = $1::uuid and id = $2::uuid
     returning *`,
    [
      pid,
      mapped.id,
      input.customerName.trim().slice(0, 180),
      phone.slice(0, 40),
      phoneDigits,
      String(input.customerEmail ?? '').trim().slice(0, 180),
      now.toISOString(),
      expiresAt,
      nextMaint,
    ]
  )
  if (!updated) return { ok: false, error: 'Không thể kích hoạt bảo hành.' }
  return { ok: true, card: mapWarrantyCard(updated) }
}

export async function createPartnerWarrantyTicketPublicFromPg(input: {
  partnerId: string
  serialNumber?: string
  productName: string
  customerName: string
  customerPhone: string
  customerEmail?: string
  customerAddress?: string
  serviceType?: 'warranty' | 'paid_repair' | 'maintenance'
  receiveMode?: 'send_to_center' | 'remote_support' | 'onsite_visit'
  issueDescription: string
  mediaUrls?: string[]
}): Promise<PartnerWarrantyTicketRow | null> {
  if (!isPgConfigured()) return null
  const pid = input.partnerId.trim()
  if (!UUID_RE.test(pid)) return null

  const serial = String(input.serialNumber ?? '').trim().toUpperCase()
  let cardId: string | null = null
  let resolvedProductName = String(input.productName ?? '').trim()
  if (serial) {
    const matchedCard = await pgQueryOne<{ id: string; product_name: string }>(
      `select id::text, product_name from public.messaging_partner_warranty_cards
       where partner_id = $1::uuid and lower(serial_number) = lower($2) limit 1`,
      [pid, serial]
    ).catch(() => null)
    if (matchedCard) {
      cardId = matchedCard.id
      if (!resolvedProductName) resolvedProductName = matchedCard.product_name
    }
  }

  const nowIso = new Date().toISOString()
  const ticketCode = generateTicketCode()
  const phone = input.customerPhone.trim()
  const phoneDigits = normalizeWarrantyPhoneDigits(phone)
  const initialTimeline: PartnerWarrantyTimelineEntry[] = [
    {
      status: 'received',
      at: nowIso,
      note: 'Hệ thống đã tiếp nhận yêu cầu bảo hành / kỹ thuật từ khách hàng.',
      actor: 'customer',
    },
  ]

  const row = await pgQueryOne<Record<string, unknown>>(
    `insert into public.messaging_partner_warranty_tickets (
       partner_id, warranty_card_id, ticket_code,
       customer_name, customer_phone, customer_phone_digits, customer_email, customer_address,
       product_name, serial_number, service_type, receive_mode, status,
       issue_description, media_urls_json, timeline_json
     ) values (
       $1::uuid, $2::uuid, $3,
       $4, $5, $6, $7, $8,
       $9, $10, $11, $12, 'received',
       $13, $14::jsonb, $15::jsonb
     ) returning *`,
    [
      pid,
      cardId,
      ticketCode,
      input.customerName.trim().slice(0, 180),
      phone.slice(0, 40),
      phoneDigits,
      String(input.customerEmail ?? '').trim().slice(0, 180),
      String(input.customerAddress ?? '').trim().slice(0, 400),
      resolvedProductName.slice(0, 300) || 'Thiết bị yêu cầu kỹ thuật',
      serial.slice(0, 120),
      input.serviceType ?? 'warranty',
      input.receiveMode ?? 'send_to_center',
      input.issueDescription.trim().slice(0, 3000),
      JSON.stringify((input.mediaUrls ?? []).map((u) => u.trim()).filter(Boolean).slice(0, 8)),
      JSON.stringify(initialTimeline),
    ]
  )
  return row ? mapWarrantyTicket(row) : null
}

export async function listPartnerWarrantyForAdminFromPg(partnerId: string): Promise<{
  cards: PartnerWarrantyCardRow[]
  tickets: PartnerWarrantyTicketRow[]
}> {
  if (!isPgConfigured()) return { cards: [], tickets: [] }
  const pid = partnerId.trim()
  if (!UUID_RE.test(pid)) return { cards: [], tickets: [] }

  const [cardRows, ticketRows] = await Promise.all([
    pgQuery<Record<string, unknown>>(
      `select * from public.messaging_partner_warranty_cards
       where partner_id = $1::uuid order by created_at desc limit 100`,
      [pid]
    ),
    pgQuery<Record<string, unknown>>(
      `select * from public.messaging_partner_warranty_tickets
       where partner_id = $1::uuid order by created_at desc limit 100`,
      [pid]
    ),
  ])
  return {
    cards: cardRows.map(mapWarrantyCard),
    tickets: ticketRows.map(mapWarrantyTicket),
  }
}

export async function updatePartnerWarrantyTicketForAdminFromPg(input: {
  partnerId: string
  ticketId: string
  status: PartnerWarrantyTicketStatus
  diagnosisNote?: string
  resolutionNote?: string
  replacedPartsNote?: string
  estimatedCostAmount?: number
  technicianName?: string
  returnTrackingCode?: string
  timelineNote?: string
}): Promise<PartnerWarrantyTicketRow | null> {
  if (!isPgConfigured()) return null
  const pid = input.partnerId.trim()
  const tid = input.ticketId.trim()
  if (!UUID_RE.test(pid) || !UUID_RE.test(tid)) return null

  const existing = await pgQueryOne<Record<string, unknown>>(
    `select * from public.messaging_partner_warranty_tickets
     where partner_id = $1::uuid and id = $2::uuid limit 1`,
    [pid, tid]
  )
  if (!existing) return null
  const mapped = mapWarrantyTicket(existing)
  const nowIso = new Date().toISOString()
  const nextTimeline: PartnerWarrantyTimelineEntry[] = [
    ...mapped.timeline,
    {
      status: input.status,
      at: nowIso,
      note:
        input.timelineNote?.trim() ||
        input.resolutionNote?.trim() ||
        input.diagnosisNote?.trim() ||
        `Cập nhật trạng thái kỹ thuật: ${input.status}`,
      actor: 'technician',
    },
  ]
  const resolvedAt = input.status === 'completed' ? nowIso : mapped.resolvedAt

  const row = await pgQueryOne<Record<string, unknown>>(
    `update public.messaging_partner_warranty_tickets
     set status = $3,
         diagnosis_note = $4,
         resolution_note = $5,
         replaced_parts_note = $6,
         estimated_cost_amount = $7::numeric,
         technician_name = $8,
         return_tracking_code = $9,
         timeline_json = $10::jsonb,
         resolved_at = $11::timestamptz,
         updated_at = now()
     where partner_id = $1::uuid and id = $2::uuid
     returning *`,
    [
      pid,
      tid,
      input.status,
      input.diagnosisNote ?? mapped.diagnosisNote,
      input.resolutionNote ?? mapped.resolutionNote,
      input.replacedPartsNote ?? mapped.replacedPartsNote,
      input.estimatedCostAmount != null ? Math.max(0, Math.round(input.estimatedCostAmount)) : mapped.estimatedCostAmount,
      input.technicianName ?? mapped.technicianName,
      input.returnTrackingCode ?? mapped.returnTrackingCode,
      JSON.stringify(nextTimeline),
      resolvedAt,
    ]
  )
  return row ? mapWarrantyTicket(row) : null
}

/** Periodic maintenance due scan for automated reminder cron. */
export async function processDueMaintenanceWarrantyRemindersFromPg(limit = 50): Promise<number> {
  if (!isPgConfigured()) return 0
  const due = await pgQuery<{ id: string; maintenance_interval_days: number | null }>(
    `select id::text, maintenance_interval_days
     from public.messaging_partner_warranty_cards
     where status = 'active'
       and next_maintenance_at is not null
       and next_maintenance_at <= now()
     order by next_maintenance_at asc
     limit $1`,
    [Math.max(1, Math.min(200, limit))]
  )
  let processed = 0
  for (const row of due) {
    const interval = Math.max(30, Math.floor(Number(row.maintenance_interval_days ?? 180) || 180))
    const nextDate = new Date(Date.now() + interval * 86400_000).toISOString()
    await pgQueryOne(
      `update public.messaging_partner_warranty_cards
       set last_maintenance_notified_at = now(),
           next_maintenance_at = $2::timestamptz,
           updated_at = now()
       where id = $1::uuid returning id`,
      [row.id, nextDate]
    )
    processed += 1
  }
  return processed
}
