'use server'

import { getUserForCreditAction } from '@/lib/auth'
import { assertStepUp, STEP_UP_REQUIRED } from '@/lib/auth/step-up-guard'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQueryOne } from '@/lib/db/pg-query'
import {
  deleteOrderExportFromPg,
  fetchOrderExportSettingsFromPg,
  rotateOrderExportTokenFromPg,
  setOrderExportEnabledFromPg,
} from '@/lib/db/messaging-partner-order-export-pg'
import { isValidUuidString } from '@/lib/validate-uuid'

/** Cổng xuất đơn đã cọc — chỉ chủ shop. Hợp đồng: contracts/deposited-orders-export-v1.md */

async function ownerGate(partnerId: string): Promise<{ userId: string } | { error: string }> {
  const auth = await getUserForCreditAction()
  if ('error' in auth) return { error: auth.error }
  const userId = auth.user.id
  if (!isValidUuidString(userId) || !isValidUuidString(partnerId)) return { error: 'Forbidden.' }
  if (!isPgConfigured()) return { error: 'DATABASE_URL is not set.' }
  try {
    const row = await pgQueryOne<{ id: string }>(
      `select id::text from public.messaging_partners where id = $1::uuid and owner_user_id = $2::uuid limit 1`,
      [partnerId, userId]
    )
    if (row) return { userId }
  } catch (e) {
    console.warn('[order-export ownerGate]', e)
  }
  return { error: 'Forbidden.' }
}

async function ownerWithStepUp(partnerId: string) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return gate
  const step = await assertStepUp(gate.userId, 'account')
  if ('error' in step) return { error: STEP_UP_REQUIRED }
  return gate
}

export async function getPartnerOrderExportStatus(partnerId: string) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return { error: gate.error }
  const s = await fetchOrderExportSettingsFromPg(partnerId)
  return {
    ok: true as const,
    configured: Boolean(s),
    enabled: Boolean(s?.is_enabled),
    tokenHint: s?.token_hint ?? '',
    canReveal: Boolean(s?.token),
    rotatedAt: s?.rotated_at ?? null,
    lastAccessAt: s?.last_access_at ?? null,
  }
}

/** Trả token để ghép link (cần xác thực lại như xem khoá API). */
export async function revealPartnerOrderExportToken(partnerId: string) {
  const gate = await ownerWithStepUp(partnerId)
  if ('error' in gate) return { error: gate.error }
  const s = await fetchOrderExportSettingsFromPg(partnerId)
  if (!s?.token) return { error: 'Không xem lại được link cũ — hãy tạo link mới.' }
  return { ok: true as const, token: s.token }
}

export async function rotatePartnerOrderExportToken(partnerId: string) {
  const gate = await ownerWithStepUp(partnerId)
  if ('error' in gate) return { error: gate.error }
  const token = await rotateOrderExportTokenFromPg(partnerId)
  if (!token) return { error: 'Không tạo được link. Kiểm tra đã chạy migration cổng xuất đơn chưa.' }
  return { ok: true as const, token }
}

export async function setPartnerOrderExportEnabled(partnerId: string, enabled: boolean) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return { error: gate.error }
  const ok = await setOrderExportEnabledFromPg(partnerId, Boolean(enabled))
  if (!ok) return { error: 'Chưa có link — hãy tạo link trước.' }
  return { ok: true as const }
}

export async function deletePartnerOrderExport(partnerId: string) {
  const gate = await ownerWithStepUp(partnerId)
  if ('error' in gate) return { error: gate.error }
  const ok = await deleteOrderExportFromPg(partnerId)
  if (!ok) return { error: 'Không xoá được link.' }
  return { ok: true as const }
}
