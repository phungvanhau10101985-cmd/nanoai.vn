/** Tach khoi file pg: trang khach (client) dung danh sach nay, khong duoc keo `pg` vao trinh duyet. */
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
