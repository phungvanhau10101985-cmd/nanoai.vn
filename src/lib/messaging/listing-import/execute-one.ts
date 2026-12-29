import {
  insertListingImportDraftFromPg,
  updateListingImportDraftFromPg,
} from '@/lib/db/messaging-partner-listing-import-pg'
import { fetchPartnerAllowAutoCreateCategoriesFromPg } from '@/lib/db/messaging-partner-category-auto-create-pg'
import {
  extract1688OfferId,
  extractTaobaoTmallItemId,
  normalizeProductImportUrl,
  parseTPrefixedItemId,
} from '@/lib/messaging/listing-import/import-source-ids'
import {
  extractPandamallDetail,
  extractVipomallOfferId,
  inferListingImportSource,
} from '@/lib/messaging/listing-import/listing-import-urls'
import { applyListingImportColorTranslation } from '@/lib/messaging/listing-import/listing-import-color-translate'
import { applyListingImportRatingGroups } from '@/lib/messaging/listing-import/listing-import-rating-groups'
import { applyListingImportTaxonomy } from '@/lib/messaging/listing-import/listing-import-taxonomy'
import { compactListingImportProductInfoForWeb } from '@/lib/messaging/listing-import/listing-import-product-info-compact'
import { normalizeListingProductDataImageUrls } from '@/lib/messaging/listing-import/listing-import-alicdn-urls'
import { reapplyListingLocaleOverlay } from '@/lib/messaging/listing-import/listing-import-body-specs'
import { applyListingYearSanitizeToProductData } from '@/lib/messaging/listing-import/listing-import-year-sanitize'
import { applyVnKgToScrapedSizes } from '@/lib/messaging/listing-import/size-weight-vn'
import { scrapePandamallForImport } from '@/lib/messaging/listing-import/pandamall-scraper'
import { stampScrapedCostCny } from '@/lib/messaging/listing-import/import-cost'
import { mergeListingOverlayIntoProductData, preferListingChineseName } from '@/lib/messaging/listing-import/scrape-common'
import {
  findMajorWorldBrandInFields,
  findMajorWorldBrandInProductData,
  listingImportMajorBrandBlockMessage,
} from '@/lib/messaging/listing-import/listing-import-major-brand'
import { scrapeVipomallForImport } from '@/lib/messaging/listing-import/vipomall-scraper'
import { CATEGORY_AUTO_CREATE_DISABLED, CATEGORY_AUTO_CREATE_DISABLED_MESSAGE } from '@/lib/partner-website/category/partner-category-auto-create-copy'

function resolveOfferId(source: 'vipomall' | 'pandamall', url: string): string {
  if (source === 'pandamall') {
    return extractPandamallDetail(url)?.itemId || extract1688OfferId(url) || parseTPrefixedItemId(url) || extractTaobaoTmallItemId(url) || ''
  }
  return (
    extractVipomallOfferId(url) ||
    parseTPrefixedItemId(url) ||
    extractTaobaoTmallItemId(url) ||
    extract1688OfferId(url) ||
    ''
  )
}

export async function executeOneListingImport(input: {
  partnerId: string
  url: string
  source?: string | null
  overlay?: Record<string, unknown> | null
}): Promise<{
  ok: boolean
  job_id?: string
  draft_id?: string
  draft_status?: string
  message?: string
  errors?: string[]
  error?: string
}> {
  const sourceUrl = normalizeProductImportUrl((input.url || '').trim())
  if (sourceUrl.length < 10) {
    return { ok: false, error: 'URL quá ngắn sau khi chuẩn hoá.' }
  }
  const source = inferListingImportSource(sourceUrl, input.source)
  const offerId = resolveOfferId(source, sourceUrl)
  const jobId = crypto.randomUUID()
  const draft = await insertListingImportDraftFromPg({
    partnerId: input.partnerId,
    jobId,
    source,
    sourceUrl,
    sourceOfferId: offerId || null,
  })
  if (!draft) {
    return { ok: false, error: 'Không tạo được nháp import.' }
  }

  const taxonomyFailMessage = CATEGORY_AUTO_CREATE_DISABLED_MESSAGE

  try {
    const blockBrand = async (brand: string) => {
      const message = listingImportMajorBrandBlockMessage(brand)
      await updateListingImportDraftFromPg(input.partnerId, draft.id, {
        status: 'error',
        message,
        errors: [message],
        finished: true,
      })
      return {
        ok: false as const,
        job_id: jobId,
        draft_id: draft.id,
        draft_status: 'error' as const,
        error: message,
        message,
        errors: [message],
      }
    }

    const preBrand = findMajorWorldBrandInFields([
      input.overlay?.chinese_name,
      input.overlay?.shop_name_chinese,
      input.overlay?.title,
      input.overlay?.name,
    ])
    if (preBrand) return await blockBrand(preBrand)

    const allowCreate = await fetchPartnerAllowAutoCreateCategoriesFromPg(input.partnerId)

    await updateListingImportDraftFromPg(input.partnerId, draft.id, {
      status: 'running',
      message: 'Đang cào dữ liệu…',
    })

    const scraped =
      source === 'pandamall'
        ? await scrapePandamallForImport(sourceUrl, input.partnerId)
        : await scrapeVipomallForImport(sourceUrl, input.partnerId)
    const productData = { ...scraped.productData }
    applyVnKgToScrapedSizes(productData)
    mergeListingOverlayIntoProductData(productData, input.overlay)
    const scrapedBrand = findMajorWorldBrandInProductData(productData)
    if (scrapedBrand) return await blockBrand(scrapedBrand)
    stampScrapedCostCny(productData)
    preferListingChineseName(productData)
    const warnings = [...(scraped.warnings || [])]
    try {
      await applyListingImportColorTranslation(productData, warnings)
    } catch (e) {
      warnings.push(`color_translate: ${e instanceof Error ? e.message : String(e)}`)
    }
    let taxonomyOk = true
    try {
      const tax = await applyListingImportTaxonomy(input.partnerId, productData, warnings, { allowCreate })
      if (!tax.ok) taxonomyOk = false
    } catch (e) {
      warnings.push(`taxonomy: ${e instanceof Error ? e.message : String(e)}`)
      if (!allowCreate) taxonomyOk = false
    }
    if (!taxonomyOk) {
      compactListingImportProductInfoForWeb(productData)
      normalizeListingProductDataImageUrls(productData)
      await updateListingImportDraftFromPg(input.partnerId, draft.id, {
        status: 'error',
        message: taxonomyFailMessage,
        errors: [CATEGORY_AUTO_CREATE_DISABLED],
        warnings,
        productData,
        finished: true,
      })
      return {
        ok: false,
        job_id: jobId,
        draft_id: draft.id,
        draft_status: 'error',
        error: CATEGORY_AUTO_CREATE_DISABLED,
        message: taxonomyFailMessage,
        errors: [CATEGORY_AUTO_CREATE_DISABLED],
      }
    }
    reapplyListingLocaleOverlay(productData, input.overlay)
    applyListingYearSanitizeToProductData(productData)
    try {
      await applyListingImportRatingGroups(productData, warnings, { partnerId: input.partnerId })
    } catch (e) {
      warnings.push(`import_groups: ${e instanceof Error ? e.message : String(e)}`)
    }
    compactListingImportProductInfoForWeb(productData)
    normalizeListingProductDataImageUrls(productData)
    const updated = await updateListingImportDraftFromPg(input.partnerId, draft.id, {
      status: 'done',
      message: 'OK',
      warnings,
      errors: [],
      rawPayload: scraped.raw,
      productData,
      finished: true,
    })
    return {
      ok: true,
      job_id: jobId,
      draft_id: draft.id,
      draft_status: updated?.status || 'done',
      message: updated?.message || 'OK',
      errors: [],
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    await updateListingImportDraftFromPg(input.partnerId, draft.id, {
      status: 'error',
      message: msg,
      errors: [msg],
      finished: true,
    })
    return {
      ok: false,
      job_id: jobId,
      draft_id: draft.id,
      draft_status: 'error',
      error: msg,
      message: msg,
    }
  }
}
