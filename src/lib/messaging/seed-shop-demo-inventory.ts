import {
  assignInventoryToCategoryFromPg,
  fetchPartnerCategoryByPathFromPg,
  insertPartnerCategoryFromPg,
} from '@/lib/db/messaging-partner-categories-pg'
import {
  applyPartnerInventoryCatalogPatchFromPg,
  countPartnerInventoryFromPg,
  fetchPartnerInventorySkusFromPg,
  insertPartnerInventoryShopDemoFromPg,
} from '@/lib/db/messaging-partner-inventory-pg'
import { isPgConfigured } from '@/lib/db/pool'
import { pgQueryOne } from '@/lib/db/pg-query'
import {
  SHOP_DEMO_PRODUCTS,
  isShoppingShopIndustry,
  shopDemoSkuList,
  type ShopDemoProduct,
} from '@/lib/messaging/shop-demo-catalog'
import {
  MACHINERY_DEMO_PRODUCTS,
  machineryDemoSkuList,
  machineryDemoToCatalogPatch,
  type MachineryDemoProduct,
} from '@/lib/messaging/shop-demo-catalog-machinery'
import {
  shopDemoCategoryL3,
  shopDemoProductToCatalog188Fields,
} from '@/lib/messaging/shop-demo-catalog-188'
import type { PartnerCategoryNameI18n } from '@/lib/partner-website/category/partner-category-types'

export type SeedShopDemoInventoryResult = {
  ok: boolean
  inserted: number
  skipped: number
  error?: string
}

function categoryNameI18n(vi: string, en: string): PartnerCategoryNameI18n {
  return { vi, en, zh: en, ja: en, ko: en }
}

async function ensureDemoCategory(
  partnerId: string,
  slug: string,
  name: string,
  nameEn: string,
  sortOrder: number
): Promise<string | null> {
  const existingRoot = await fetchPartnerCategoryByPathFromPg(partnerId, slug, { activeOnly: false })
  if (existingRoot) return existingRoot.id

  const created = await insertPartnerCategoryFromPg({
    partnerId,
    parentId: null,
    slug,
    name,
    nameI18n: categoryNameI18n(name, nameEn),
    sortOrder,
    isActive: true,
  })
  if (created.ok) return created.row.id
  if (created.error === 'duplicate_path' || created.error === 'duplicate_slug') {
    const again = await fetchPartnerCategoryByPathFromPg(partnerId, slug, { activeOnly: false })
    return again?.id ?? null
  }
  return null
}

async function ensureDemoCategoryChild(
  partnerId: string,
  parentId: string,
  parentSlug: string,
  slug: string,
  name: string,
  nameEn: string,
  sortOrder: number
): Promise<string | null> {
  const fullPath = `${parentSlug}/${slug}`
  const existing = await fetchPartnerCategoryByPathFromPg(partnerId, fullPath, { activeOnly: false })
  if (existing) return existing.id

  const created = await insertPartnerCategoryFromPg({
    partnerId,
    parentId,
    slug,
    name,
    nameI18n: categoryNameI18n(name, nameEn),
    sortOrder,
    isActive: true,
  })
  if (created.ok) return created.row.id
  if (created.error === 'duplicate_path' || created.error === 'duplicate_slug') {
    const again = await fetchPartnerCategoryByPathFromPg(partnerId, fullPath, { activeOnly: false })
    return again?.id ?? null
  }
  return null
}

async function categoryIdForDemoProduct(partnerId: string, product: ShopDemoProduct): Promise<string | null> {
  const parentId = await ensureDemoCategory(
    partnerId,
    product.category.parent.slug,
    product.category.parent.name,
    product.category.parent.nameEn,
    0
  )
  if (!parentId) return null
  const childId = await ensureDemoCategoryChild(
    partnerId,
    parentId,
    product.category.parent.slug,
    product.category.child.slug,
    product.category.child.name,
    product.category.child.nameEn,
    0
  )
  if (!childId) return null
  const l3 = shopDemoCategoryL3(product)
  return ensureDemoCategoryChild(
    partnerId,
    childId,
    `${product.category.parent.slug}/${product.category.child.slug}`,
    l3.slug,
    l3.name,
    l3.nameEn,
    0
  )
}

async function categoryIdForMachineryDemoProduct(
  partnerId: string,
  product: MachineryDemoProduct
): Promise<string | null> {
  const parentId = await ensureDemoCategory(
    partnerId,
    product.category.l1.slug,
    product.category.l1.name,
    product.category.l1.nameEn,
    0
  )
  if (!parentId) return null
  const childId = await ensureDemoCategoryChild(
    partnerId,
    parentId,
    product.category.l1.slug,
    product.category.l2.slug,
    product.category.l2.name,
    product.category.l2.nameEn,
    0
  )
  if (!childId) return null
  return ensureDemoCategoryChild(
    partnerId,
    childId,
    `${product.category.l1.slug}/${product.category.l2.slug}`,
    product.category.l3.slug,
    product.category.l3.name,
    product.category.l3.nameEn,
    0
  )
}

async function resolvePartnerIndustryKeyFromPg(partnerId: string): Promise<string | null> {
  try {
    const row = await pgQueryOne<{ industry_key: string | null }>(
      `select industry_key from public.messaging_partners where id = $1::uuid limit 1`,
      [partnerId]
    )
    return row?.industry_key?.trim().toLowerCase() || null
  } catch {
    return null
  }
}

export function isDemoSeedSupportedIndustry(industryKey: string | null | undefined): boolean {
  const normalized = (industryKey || 'fashion').trim().toLowerCase()
  return isShoppingShopIndustry(normalized) || normalized === 'machinery'
}

export async function seedMachineryDemoInventoryForPartner(
  partnerId: string,
  options: { onlyIfEmpty?: boolean } = {}
): Promise<SeedShopDemoInventoryResult> {
  const pid = partnerId.trim()
  if (!pid) return { ok: false, inserted: 0, skipped: 0, error: 'partnerId required' }
  if (!isPgConfigured()) return { ok: false, inserted: 0, skipped: 0, error: 'db_not_configured' }

  if (options.onlyIfEmpty) {
    const existingCount = await countPartnerInventoryFromPg(pid)
    if (existingCount > 0) return { ok: true, inserted: 0, skipped: MACHINERY_DEMO_PRODUCTS.length }
  }

  const existingSkus = await fetchPartnerInventorySkusFromPg(pid, machineryDemoSkuList())
  let inserted = 0
  let skipped = 0

  for (let i = 0; i < MACHINERY_DEMO_PRODUCTS.length; i++) {
    const product = MACHINERY_DEMO_PRODUCTS[i]
    if (existingSkus.has(product.sku)) {
      skipped += 1
      continue
    }
    const catalog = machineryDemoToCatalogPatch(product)
    const inventoryId = await insertPartnerInventoryShopDemoFromPg(pid, {
      sku: product.sku,
      name: product.name,
      description: product.description,
      priceAmount: product.priceAmount,
      colors: product.variants,
      sizes: product.specsOptions,
      mainImage: product.mainImage,
      galleryUrls: product.galleryUrls,
      detailImageUrls: product.detailImageUrls,
      material: product.material,
      materialDetailImageUrl: product.detailImageUrls[0] || null,
      realUseImageUrl: product.galleryUrls[1] || null,
      realUseImageUrl2: product.galleryUrls[2] || null,
      consultNote: product.consultNote,
      remarketingId: product.modelCode,
      stockQty: product.stockQty,
      sortOrder: i + 1,
      productUrl: '',
      productVideoUrl: '',
      productStudioMeta: {
        demo: true,
        industry: 'machinery',
        modelCode: product.modelCode,
        kind: product.kind,
        pricingMode: product.pricingMode,
        unitLabel: product.unitLabel,
        minOrderQty: product.minOrderQty,
        orderStepQty: product.orderStepQty,
        priceTiers: product.priceTiers,
        vatMode: product.vatMode,
        warrantyMonths: product.warrantyMonths,
        warrantyTerms: product.warrantyTerms,
        maintenanceIntervalDays: product.maintenanceIntervalDays,
        shippingProfile: product.shippingProfile,
        powerSpec: product.powerSpec,
        attachments: product.attachments,
        compatibleSkus: product.compatibleSkus,
      },
    })
    if (!inventoryId) {
      console.warn('[seedMachineryDemoInventoryForPartner] insert failed', product.sku)
      continue
    }
    await applyPartnerInventoryCatalogPatchFromPg([
      {
        id: inventoryId,
        partnerId: pid,
        catalog,
        materialNote: product.material,
      },
    ])
    // Populate Phase 2 structured columns if migration is already applied (best-effort additive)
    try {
      await pgQueryOne(
        `update public.messaging_partner_inventory
         set pricing_mode = $3,
             unit_label = $4,
             min_order_qty = $5,
             order_step_qty = $6,
             price_tiers_json = $7::jsonb,
             vat_mode = $8,
             warranty_months = $9,
             warranty_terms = $10,
             maintenance_interval_days = $11,
             shipping_profile = $12,
             power_spec = $13,
             attachments_json = $14::jsonb,
             compatible_skus_json = $15::jsonb
         where partner_id = $1::uuid and id = $2::uuid
         returning id`,
        [
          pid,
          inventoryId,
          product.pricingMode,
          product.unitLabel,
          product.minOrderQty,
          product.orderStepQty,
          JSON.stringify(product.priceTiers),
          product.vatMode,
          product.warrantyMonths,
          product.warrantyTerms,
          product.maintenanceIntervalDays,
          product.shippingProfile,
          product.powerSpec,
          JSON.stringify(product.attachments),
          JSON.stringify(product.compatibleSkus),
        ]
      )
    } catch {
      // Safe fallback before Phase 2 SQL migration runs
    }
    inserted += 1
    const categoryId = await categoryIdForMachineryDemoProduct(pid, product)
    if (categoryId) {
      await assignInventoryToCategoryFromPg(pid, inventoryId, categoryId, true)
    }
  }

  return { ok: true, inserted, skipped }
}

/**
 * Gắn 9 sản phẩm demo theo ngành:
 * - `machinery`: 9 SP cơ khí – máy móc – vật tư (`DEMO-MACH-*`)
 * - `fashion` (mặc định): 9 SP thời trang đủ cột catalog 188 (`DEMO-188-*`)
 */
export async function seedShopDemoInventoryForPartner(
  partnerId: string,
  options: { onlyIfEmpty?: boolean; industryKey?: string | null } = {}
): Promise<SeedShopDemoInventoryResult> {
  const pid = partnerId.trim()
  if (!pid) return { ok: false, inserted: 0, skipped: 0, error: 'partnerId required' }
  if (!isPgConfigured()) return { ok: false, inserted: 0, skipped: 0, error: 'db_not_configured' }

  const resolvedIndustry =
    options.industryKey?.trim().toLowerCase() || (await resolvePartnerIndustryKeyFromPg(pid))
  if (resolvedIndustry === 'machinery') {
    return seedMachineryDemoInventoryForPartner(pid, { onlyIfEmpty: options.onlyIfEmpty })
  }

  if (options.onlyIfEmpty) {
    const existingCount = await countPartnerInventoryFromPg(pid)
    if (existingCount > 0) return { ok: true, inserted: 0, skipped: SHOP_DEMO_PRODUCTS.length }
  }

  const existingSkus = await fetchPartnerInventorySkusFromPg(pid, shopDemoSkuList())
  let inserted = 0
  let skipped = 0

  for (let i = 0; i < SHOP_DEMO_PRODUCTS.length; i++) {
    const product = SHOP_DEMO_PRODUCTS[i]
    if (existingSkus.has(product.sku)) {
      skipped += 1
      continue
    }
    const catalog = shopDemoProductToCatalog188Fields(product, SHOP_DEMO_PRODUCTS)
    const inventoryId = await insertPartnerInventoryShopDemoFromPg(pid, {
      sku: product.sku,
      name: product.name,
      description: product.description,
      priceAmount: product.priceAmount,
      colors: product.colors,
      sizes: product.sizes,
      mainImage: product.mainImage,
      galleryUrls: product.galleryUrls,
      detailImageUrls: product.detailImageUrls,
      material: product.material,
      materialDetailImageUrl: product.materialDetailImageUrl,
      realUseImageUrl: product.realUseImageUrl,
      realUseImageUrl2: product.realUseImageUrl2,
      consultNote: product.consultNote,
      remarketingId: product.sourceProductId,
      stockQty: product.stockQty,
      sortOrder: i + 1,
      productUrl: catalog.catalog_json.link_default,
      productVideoUrl: catalog.catalog_json.video_link,
      productStudioMeta: {
        demo: true,
        source: '188.com.vn',
        sourceSku: product.sourceSku,
        sourceProductId: product.sourceProductId,
        kind: product.kind,
      },
    })
    if (!inventoryId) {
      console.warn('[seedShopDemoInventoryForPartner] insert failed', product.sku)
      continue
    }
    await applyPartnerInventoryCatalogPatchFromPg([
      {
        id: inventoryId,
        partnerId: pid,
        catalog,
        materialNote: product.material,
      },
    ])
    inserted += 1
    const categoryId = await categoryIdForDemoProduct(pid, product)
    if (categoryId) {
      await assignInventoryToCategoryFromPg(pid, inventoryId, categoryId, true)
    }
  }

  return { ok: true, inserted, skipped }
}

/** Seed khi tạo workspace/shop mua sắm hoặc cơ khí. Lỗi seed không chặn tạo shop. */
export async function maybeSeedShopDemoInventoryOnCreate(
  partnerId: string,
  industryKey: string | null | undefined
): Promise<void> {
  if (!isDemoSeedSupportedIndustry(industryKey)) return
  try {
    await seedShopDemoInventoryForPartner(partnerId, { industryKey })
  } catch (e) {
    console.warn('[maybeSeedShopDemoInventoryOnCreate]', e)
  }
}

/** Seed khi dựng web shop lần đầu mà kho còn trống (shop cũ tạo trước tính năng này). */
export async function maybeSeedShopDemoInventoryOnWebsiteCreate(
  partnerId: string,
  industryKey: string | null | undefined
): Promise<void> {
  if (!isDemoSeedSupportedIndustry(industryKey)) return
  try {
    await seedShopDemoInventoryForPartner(partnerId, { onlyIfEmpty: true, industryKey })
  } catch (e) {
    console.warn('[maybeSeedShopDemoInventoryOnWebsiteCreate]', e)
  }
}
