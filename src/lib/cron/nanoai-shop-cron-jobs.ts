import { ANSWER_CARD_SHOT_RETENTION_DAYS, purgeExpiredAnswerCardShotsPg } from '@/lib/db/answer-card-pg'
import { purgeStaleWidgetAutoOpeningConversationsPg } from '@/lib/db/customer-care-pg'
import { isPgConfigured } from '@/lib/db/pool'
import { emailUnsolvedHomeworkDigest } from '@/lib/homework-help/homework-help-unsolved'
import {
  runInventoryEmbedBackfill,
  type InventoryEmbedBackfillOptions,
} from '@/lib/messaging/inventory-embed-backfill-cron'
import { runIncrementalExternalCatalogCatchupJobs } from '@/lib/messaging/partner-inventory-external-catalog-sync'
import { runPartnerOrderFulfillmentCron } from '@/lib/messaging/fulfillment/order-fulfillment-service'
import { tickOpenCounterfeitBatches } from '@/lib/messaging/image-localization/counterfeit-report'
import { sweepImageLocProbes } from '@/lib/messaging/image-localization/probe-run'
import { resumeImageLocalizationAfterRestart } from '@/lib/messaging/image-localization/job-runtime'
import { resumeListingImportQueuesAfterRestart } from '@/lib/messaging/listing-import/listing-import-queue'
import { runMessagingPartnerAiJobBatch } from '@/lib/messaging/partner-ai-run-jobs'
import { runPartnerBirthdayPromoBatchAll } from '@/lib/messaging/partner-birthday-promo-batch'
import { runPartnerMarketingCampaignBatch } from '@/lib/messaging/partner-marketing-run-jobs'
import { runPartnerOrderReviewReminderBatch } from '@/lib/messaging/partner-order-review-reminder'
import { runPartnerPromotionMaintenance } from '@/lib/messaging/partner-promotion-auto-grant'
import { runPartnerCustomDomainSslWorker } from '@/lib/messaging/partner-custom-domain-ssl-worker'
import { runQueuedProductSourceRescan } from '@/lib/messaging/product-source-info/rescan'
import { resumeSourceStockAfterRestart } from '@/lib/messaging/source-stock-check/worker'
import { processPendingBunnyDeletesFromPg } from '@/lib/db/messaging-partner-pending-bunny-deletes-pg'
import { bunnyDeleteOnProductDeleteEnabled } from '@/lib/messaging/inventory-bunny-delete'
import { partnerBunnyAccountConfigured, provisionMissingPartnerBunnyCdns } from '@/lib/storage/partner-bunny-cdn'
import { sendDueMorningDigests } from '@/lib/messaging/partner-ai-morning-digest-run'
import { runLadipageOnViewBatch } from '@/lib/partner-website/landing/ladipage-on-view'
import { ensureDailyPartnerMarketingBanners } from '@/lib/partner-website/promotions/partner-marketing-banner-cron'
import { warmPublishedShopOutfitPicks } from '@/lib/partner-website/shop/pdp-outfit-suggestions'
import { endShopHeavy, noteShopHeavyWaiting, tryBeginShopHeavy } from '@/lib/cron/shop-heavy-slot'

export { runCustomerNotificationCron } from '@/lib/cron/customer-notification-cron'
export { runLogoCleanupCron } from '@/lib/cron/logo-cleanup-cron'
export { runWeddingReminderCron } from '@/lib/cron/wedding-reminder-cron'

function dbSkipped() {
  return { skipped: 'no-db' as const }
}

export async function runPartnerAiCron() {
  if (!isPgConfigured()) return dbSkipped()
  const stats = await runMessagingPartnerAiJobBatch(15)
  const prunedAutoOpeningConversations = await purgeStaleWidgetAutoOpeningConversationsPg(30, 500)
  const morningDigests = await sendDueMorningDigests()
  return { ...stats, prunedAutoOpeningConversations, ...(morningDigests ? { morningDigests } : {}) }
}

export async function runListingImportResumeCron() {
  if (!isPgConfigured()) return dbSkipped()
  return resumeListingImportQueuesAfterRestart()
}

export async function runSourceStockResumeCron() {
  if (!isPgConfigured()) return dbSkipped()
  return resumeSourceStockAfterRestart()
}

/** Mỗi phút mở PandaMall cho tối đa một mã mà chat không lấy được từ Vipomall. */
export async function runSourceRescanCron() {
  if (!isPgConfigured()) return dbSkipped()
  return runQueuedProductSourceRescan()
}

export async function runImageLocalizationResumeCron() {
  if (!isPgConfigured()) return dbSkipped()
  const out = await resumeImageLocalizationAfterRestart()
  const probes = await sweepImageLocProbes().catch((error) => {
    console.error('[shop-cron] image-localization probe sweep', error)
    return { expired: 0, stale: 0 }
  })
  const counterfeit = await tickOpenCounterfeitBatches().catch((error) => {
    console.error('[shop-cron] counterfeit batch', error)
    return { partners: 0 }
  })
  return { ...out, probes, counterfeit }
}

export async function runBunnyCdnProvisionCron() {
  if (!isPgConfigured()) return dbSkipped()
  if (!partnerBunnyAccountConfigured()) return { skipped: true, reason: 'missing BUNNY_ACCOUNT_API_KEY' }
  const results = await provisionMissingPartnerBunnyCdns(1)
  return {
    count: results.length,
    provisioned: results.filter((row) => row.ok).map((row) => row.slug),
    failed: results.filter((row) => !row.ok).map((row) => ({ slug: row.slug, error: row.error || '' })),
  }
}

export async function runOutfitPicksCron(limit = 6) {
  if (!isPgConfigured()) return dbSkipped()
  const token = tryBeginShopHeavy('outfit')
  if (!token) {
    noteShopHeavyWaiting('outfit', true)
    return { skipped: true, reason: 'busy' as const }
  }
  try {
    const cap = Math.min(6, Math.max(1, Math.floor(limit) || 6))
    return await warmPublishedShopOutfitPicks(cap)
  } finally {
    endShopHeavy(token)
  }
}

export async function runLadipageOnViewCron() {
  if (!isPgConfigured()) return dbSkipped()
  const token = tryBeginShopHeavy('ladipage')
  if (!token) {
    noteShopHeavyWaiting('ladipage', true)
    return { skipped: true, reason: 'busy' as const }
  }
  try {
    return await runLadipageOnViewBatch(1)
  } finally {
    endShopHeavy(token)
  }
}

export async function runMarketingCampaignCron() {
  if (!isPgConfigured()) return dbSkipped()
  return runPartnerMarketingCampaignBatch()
}

export async function runCustomDomainSslCron() {
  return runPartnerCustomDomainSslWorker(5)
}

export async function runBunnyDeleteCron() {
  if (!bunnyDeleteOnProductDeleteEnabled()) {
    return { skipped: true, reason: 'BUNNY_DELETE_ON_PRODUCT_DELETE=false' }
  }
  if (!isPgConfigured()) return dbSkipped()
  try {
    return await processPendingBunnyDeletesFromPg()
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? String((e as { code?: string }).code) : ''
    if (code === '42P01') return { skipped: true, reason: 'table_missing' }
    throw e
  }
}

export async function runMarketingBannersCron(maxGenerate?: number) {
  if (!isPgConfigured()) return dbSkipped()
  return ensureDailyPartnerMarketingBanners({
    maxGenerate: maxGenerate && maxGenerate > 0 ? maxGenerate : undefined,
  })
}

export async function runOrderShipmentCron() {
  if (!isPgConfigured()) return dbSkipped()
  return runPartnerOrderFulfillmentCron()
}

export async function runReviewReminderCron() {
  if (!isPgConfigured()) return dbSkipped()
  return runPartnerOrderReviewReminderBatch()
}

export async function runInventoryEmbedCron(options?: InventoryEmbedBackfillOptions) {
  return runInventoryEmbedBackfill(options)
}

export async function runExternalCatalogCatchupCron() {
  if (!isPgConfigured()) return dbSkipped()
  return runIncrementalExternalCatalogCatchupJobs({
    minAgeMinutes: 4,
    partnersPerRun: 6,
    timeBudgetMs: 120_000,
  })
}

export async function runEmailDailyCron() {
  if (!isPgConfigured()) return dbSkipped()
  const birthday = await runPartnerBirthdayPromoBatchAll()
  const promotions = await runPartnerPromotionMaintenance()
  return { birthday, promotions }
}

export async function runAnswerCardShotPurgeCron() {
  if (!isPgConfigured()) return dbSkipped()
  try {
    const deleted = await purgeExpiredAnswerCardShotsPg()
    return { deleted, retentionDays: ANSWER_CARD_SHOT_RETENTION_DAYS }
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? String((e as { code?: string }).code) : ''
    if (code === '42P01') return { skipped: true, reason: 'table_missing' }
    throw e
  }
}

export async function runHomeworkDigestCron() {
  if (!isPgConfigured()) return dbSkipped()
  return { digest: await emailUnsolvedHomeworkDigest() }
}
