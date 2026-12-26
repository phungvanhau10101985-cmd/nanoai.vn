import { shopHostBlocksBackground } from '@/lib/cron/shop-host-pressure'
import { fetchPartnerIdsSyncedCatalogTodayVnFromPg } from '@/lib/db/messaging-partner-inventory-external-sync-pg'
import { fetchActivePartnerInventoryScanRowsFromPg } from '@/lib/db/messaging-partner-inventory-pg'
import { isPgConfigured } from '@/lib/db/pool'
import { syncPartnerInventoryEmbeddings } from '@/lib/messaging/partner-inventory-embedding'
import { syncPartnerInventoryTextEmbeddings } from '@/lib/messaging/partner-inventory-text-embedding'

const PARTNERS_PER_RUN = Math.max(
  1,
  Math.min(20, parseInt(process.env.MESSAGING_INVENTORY_EMBED_CRON_PARTNERS_PER_RUN || '12', 10) || 12)
)
const PARTNER_SCAN_ROWS = Math.max(
  200,
  Math.min(100000, parseInt(process.env.MESSAGING_INVENTORY_EMBED_CRON_SCAN_ROWS || '5000', 10) || 5000)
)
const LIMIT_PER_PARTNER = Math.max(
  20,
  Math.min(1000, parseInt(process.env.MESSAGING_INVENTORY_EMBED_CRON_LIMIT_PER_PARTNER || '200', 10) || 200)
)
const RUN_TIME_BUDGET_MS = 540_000
const EMBED_CRON_STALE_MS = 12 * 60 * 1000

type EmbedCronGlobal = typeof globalThis & {
  __messagingInventoryEmbedCronRunning?: boolean
  __messagingInventoryEmbedCronStartedAt?: number
}

export type InventoryEmbedBackfillResult = {
  status: number
  body: Record<string, unknown>
}

export type InventoryEmbedBackfillOptions = {
  /** Tổng thời gian tối đa cho một lượt chạy (ms). Mặc định 540s. */
  timeBudgetMs?: number
  /** Số SP tối đa mỗi batch ảnh/chữ của một shop. Mặc định theo env (200). */
  limitPerPartner?: number
  /** Giới hạn số batch mỗi shop trong một lượt để chia đều giữa nhiều shop (round-robin). */
  maxBatchesPerPartner?: number
  /** Bỏ qua / dừng sớm khi CPU hoặc RAM máy chủ chạm ngưỡng nền (85%). */
  stopWhenHostBusy?: boolean
}

/** Quyết định vòng lặp có chạy tiếp batch kế tiếp cho cùng 1 shop hay dừng lại. */
export function shouldContinuePartnerEmbedLoop(input: {
  syncedInBatch: number
  batchesDone: number
  maxBatchesPerPartner?: number
  elapsedMs: number
  timeBudgetMs: number
  hostBusy?: boolean
}): boolean {
  if (input.syncedInBatch <= 0) return false
  if (input.hostBusy) return false
  if (input.elapsedMs >= input.timeBudgetMs) return false
  if (input.maxBatchesPerPartner && input.batchesDone >= input.maxBatchesPerPartner) return false
  return true
}

async function collectPartnerIds(): Promise<string[] | null> {
  const todaySynced = await fetchPartnerIdsSyncedCatalogTodayVnFromPg(PARTNERS_PER_RUN)
  const inventoryRows = await fetchActivePartnerInventoryScanRowsFromPg(PARTNER_SCAN_ROWS)
  if (inventoryRows === null && todaySynced.length === 0) return null

  const uniquePartnerIds: string[] = []
  const seen = new Set<string>()
  for (const pid of todaySynced) {
    if (!pid || seen.has(pid)) continue
    seen.add(pid)
    uniquePartnerIds.push(pid)
    if (uniquePartnerIds.length >= PARTNERS_PER_RUN) return uniquePartnerIds
  }
  for (const row of inventoryRows ?? []) {
    const pid = String(row.partner_id ?? '').trim()
    if (!pid || seen.has(pid)) continue
    seen.add(pid)
    uniquePartnerIds.push(pid)
    if (uniquePartnerIds.length >= PARTNERS_PER_RUN) break
  }
  return uniquePartnerIds
}

async function embedPartnerUntilDone(
  partnerId: string,
  startedAt: number,
  config: {
    timeBudgetMs: number
    limitPerPartner: number
    maxBatchesPerPartner?: number
    stopWhenHostBusy: boolean
  }
): Promise<{
  ok: boolean
  synced?: number
  failed?: number
  skipped?: number
  error?: string
  batches?: number
}> {
  let synced = 0
  let failed = 0
  let skipped = 0
  let batches = 0
  while (Date.now() - startedAt < config.timeBudgetMs) {
    if (config.stopWhenHostBusy && shopHostBlocksBackground()) break
    const one = await syncPartnerInventoryEmbeddings(partnerId, {
      limit: config.limitPerPartner,
      force: false,
    })
    if (!one.ok) return { ok: false, error: one.error, synced, failed, skipped, batches }
    const oneText = await syncPartnerInventoryTextEmbeddings(partnerId, {
      limit: config.limitPerPartner,
      force: false,
    })
    if (!oneText.ok) return { ok: false, error: oneText.error, synced, failed, skipped, batches }
    batches += 1
    const syncedInBatch = one.synced + oneText.synced
    synced += syncedInBatch
    failed += one.failed + oneText.failed
    skipped += one.skipped + oneText.skipped
    if (
      !shouldContinuePartnerEmbedLoop({
        syncedInBatch,
        batchesDone: batches,
        maxBatchesPerPartner: config.maxBatchesPerPartner,
        elapsedMs: Date.now() - startedAt,
        timeBudgetMs: config.timeBudgetMs,
        hostBusy: config.stopWhenHostBusy && shopHostBlocksBackground(),
      })
    ) {
      break
    }
  }
  return { ok: true, synced, failed, skipped, batches }
}

/** Vector ảnh/chữ. Gọi từ PM2 nanoai-shop-cron hoặc HTTP tay. */
export async function runInventoryEmbedBackfill(
  options?: InventoryEmbedBackfillOptions
): Promise<InventoryEmbedBackfillResult> {
  if (!isPgConfigured()) {
    return { status: 503, body: { error: 'DATABASE_URL not configured — inventory embed cron requires Postgres.' } }
  }

  const stopWhenHostBusy = Boolean(options?.stopWhenHostBusy)
  if (stopWhenHostBusy && shopHostBlocksBackground()) {
    return {
      status: 200,
      body: { ok: true, skipped: true, reason: 'host_busy' },
    }
  }

  const timeBudgetMs = Math.max(
    15_000,
    Math.min(RUN_TIME_BUDGET_MS, Math.floor(options?.timeBudgetMs ?? RUN_TIME_BUDGET_MS))
  )
  const limitPerPartner = Math.max(
    10,
    Math.min(1000, Math.floor(options?.limitPerPartner ?? LIMIT_PER_PARTNER))
  )
  const maxBatchesPerPartner =
    options?.maxBatchesPerPartner && options.maxBatchesPerPartner > 0
      ? Math.floor(options.maxBatchesPerPartner)
      : undefined

  const g = globalThis as EmbedCronGlobal
  const startedAtLock = g.__messagingInventoryEmbedCronStartedAt ?? 0
  if (g.__messagingInventoryEmbedCronRunning && Date.now() - startedAtLock < EMBED_CRON_STALE_MS) {
    return {
      status: 200,
      body: { ok: true, skipped: true, reason: 'already_running', started_at: startedAtLock || null },
    }
  }
  g.__messagingInventoryEmbedCronRunning = true
  g.__messagingInventoryEmbedCronStartedAt = Date.now()
  const startedAt = Date.now()

  try {
    const uniquePartnerIds = await collectPartnerIds()
    if (uniquePartnerIds === null) {
      return { status: 500, body: { error: 'Failed to load inventory partners from database.' } }
    }

    const results: Array<{
      partnerId: string
      ok: boolean
      synced?: number
      failed?: number
      skipped?: number
      error?: string
      batches?: number
    }> = []
    let totalSynced = 0
    let totalFailed = 0
    let totalSkipped = 0

    for (const partnerId of uniquePartnerIds) {
      if (Date.now() - startedAt >= timeBudgetMs) break
      if (stopWhenHostBusy && shopHostBlocksBackground()) break
      const one = await embedPartnerUntilDone(partnerId, startedAt, {
        timeBudgetMs,
        limitPerPartner,
        maxBatchesPerPartner,
        stopWhenHostBusy,
      })
      results.push({ partnerId, ...one })
      totalSynced += one.synced ?? 0
      totalFailed += one.failed ?? 0
      totalSkipped += one.skipped ?? 0
    }

    return {
      status: 200,
      body: {
        ok: true,
        partners_scanned: uniquePartnerIds.length,
        limit_per_batch: limitPerPartner,
        total_synced: totalSynced,
        total_failed: totalFailed,
        total_skipped: totalSkipped,
        results,
      },
    }
  } finally {
    g.__messagingInventoryEmbedCronRunning = false
  }
}
