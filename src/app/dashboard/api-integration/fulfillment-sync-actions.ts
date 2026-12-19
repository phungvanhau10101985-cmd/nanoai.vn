'use server'

import { getUserForCreditAction } from '@/lib/auth'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQueryOne } from '@/lib/db/pg-query'
import {
  deletePartnerFulfillmentSyncSourceFromPg,
  fetchPartnerFulfillmentSyncSettingsFromPg,
  setPartnerFulfillmentSyncEnabledFromPg,
  upsertPartnerFulfillmentSyncSourceFromPg,
} from '@/lib/db/messaging-partner-fulfillment-sync-pg'
import {
  pullPartnerFulfillmentFromPortal,
  testPartnerFulfillmentPortalUrl,
} from '@/lib/messaging/partner-fulfillment-sync'
import { isValidUuidString } from '@/lib/validate-uuid'

/** Cổng nhận đơn đã gửi & trạng thái xử lý từ kho/đối tác (vd 188.com.vn → NanoAI). */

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
    console.warn('[fulfillment-sync ownerGate]', e)
  }
  return { error: 'Forbidden.' }
}

export async function getPartnerFulfillmentSyncStatus(partnerId: string) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return { error: gate.error }
  const s = await fetchPartnerFulfillmentSyncSettingsFromPg(partnerId)
  return {
    ok: true as const,
    configured: Boolean(s && s.source_url.trim()),
    enabled: Boolean(s?.is_enabled),
    sourceName: s?.source_name ?? '188.com.vn',
    sourceUrlMasked: s?.source_url_masked ?? '',
    lastSyncedAt: s?.last_synced_at ?? null,
    lastOk: s?.last_ok ?? null,
    lastError: s?.last_error ?? null,
    lastStats: s?.last_stats ?? null,
    lastPushAt: s?.last_push_at ?? null,
    lastPushOk: s?.last_push_ok ?? null,
    lastPushError: s?.last_push_error ?? null,
  }
}

export async function connectPartnerFulfillmentSyncSource(
  partnerId: string,
  input: { sourceUrl: string; sourceName?: string }
) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return { error: gate.error }
  let probe: Awaited<ReturnType<typeof testPartnerFulfillmentPortalUrl>>
  try {
    probe = await testPartnerFulfillmentPortalUrl(input.sourceUrl)
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Không kiểm tra được link cổng đơn đã gửi.' }
  }
  const saved = await upsertPartnerFulfillmentSyncSourceFromPg({
    partnerId,
    sourceUrl: probe.url,
    sourceName: input.sourceName?.trim() || probe.hubName || '188.com.vn',
  })
  if (!saved) return { error: 'Không lưu được cấu hình cổng nhận đơn đã gửi.' }
  const pullRes = await pullPartnerFulfillmentFromPortal({ partnerId, full: true })
  if (!pullRes.ok) {
    return {
      ok: true as const,
      hubName: probe.hubName,
      pullError: pullRes.error,
      stats: null,
    }
  }
  return {
    ok: true as const,
    hubName: probe.hubName,
    pullError: null,
    stats: pullRes.stats,
  }
}

export async function syncPartnerFulfillmentNow(partnerId: string, full = false) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return { error: gate.error }
  const res = await pullPartnerFulfillmentFromPortal({ partnerId, full })
  if (!res.ok) return { error: res.error }
  return { ok: true as const, stats: res.stats }
}

export async function setPartnerFulfillmentSyncEnabled(partnerId: string, enabled: boolean) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return { error: gate.error }
  const ok = await setPartnerFulfillmentSyncEnabledFromPg(partnerId, Boolean(enabled))
  if (!ok) return { error: 'Chưa kết nối link cổng đơn đã gửi.' }
  return { ok: true as const }
}

export async function disconnectPartnerFulfillmentSyncSource(partnerId: string) {
  const gate = await ownerGate(partnerId)
  if ('error' in gate) return { error: gate.error }
  await deletePartnerFulfillmentSyncSourceFromPg(partnerId)
  return { ok: true as const }
}
