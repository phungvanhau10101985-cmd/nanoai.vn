'use client'

import PartnerPurchaseOpsPanel from '@/components/messaging/purchase-ops/PartnerPurchaseOpsPanel'
import type { WebLocale } from '@/lib/i18n/config'

type Props = {
  partnerId: string
  locale?: WebLocale
}

/**
 * Thay thế giao diện «Hàng chờ gửi» đơn giản bằng đầy đủ 100% tính năng & UI/UX
 * «Quản lý đơn đặt và gửi» đồng bộ từ 188.com.vn (cô lập theo từng partnerId).
 */
export function PartnerShipQueuePanel({ partnerId }: Props) {
  return <PartnerPurchaseOpsPanel partnerId={partnerId} />
}
