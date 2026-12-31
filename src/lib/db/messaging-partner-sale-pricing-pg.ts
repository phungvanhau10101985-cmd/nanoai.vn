import { isPgConfigured } from '@/lib/db/pool'
import { pgQuery } from '@/lib/db/pg-query'
import { fetchPartnerSaleCalendarConfigFromPg, type PartnerSaleCalendarConfig } from '@/lib/db/messaging-partner-sale-calendar-pg'
import { resolvePartnerStorefrontSaleCalendarFromPg } from '@/lib/db/messaging-partner-feature-test-pg'
import { mergeColorPriceFields, storedVariantListPrice } from '@/lib/messaging/listing-import/per-sku-listing-price'
import { parseVndFromPriceHint } from '@/lib/partner-website/shop/cart-line-utils'
import { resolvePartnerEffectiveUnitPrice } from '@/lib/partner-website/shop/partner-shop-flash-sale'
import {
  parsePartnerPriceTiers,
  resolvePartnerTierUnitPrice,
} from '@/lib/partner-website/shop/partner-shop-tier-pricing'
import { applyPartnerSiteSalePrice, type PartnerSaleCalendarState } from '@/lib/partner-website/promotions/partner-sale-calendar'
import {
  applyPartnerFlashSaleUnitPrice,
  getPartnerFlashSaleAssignmentFromPg,
  partnerFlashSalePercentForLine,
} from '@/lib/db/messaging-partner-flash-sale-pg'
import { partnerFlashSaleIdentityKey } from '@/lib/partner-website/promotions/partner-flash-sale'
import type { PartnerSalePriceKind, PartnerSalePriceLine } from '@/lib/partner-website/promotions/partner-sale-pricing'

type InventoryPriceDbRow = {
  id: string
  price_amount: string | number | null
  price_hint: string
  sale_price_amount: string | number | null
  sale_starts_at: unknown
  sale_ends_at: unknown
  is_clearance: boolean
  colors_json?: unknown
  product_info_json?: unknown
  catalog_colors?: unknown
  price_tiers_json?: unknown
  product_studio_meta?: unknown
}

type GoogleLockDbRow = {
  inventory_id: string
  locked_unit_price: string | number
  expires_at: unknown
}

function money(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0
}

function isoTimestamp(value: unknown): string | null {
  if (!value) return null
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString()
  const t = Date.parse(String(value))
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

export type PartnerCheckoutPriceLineInput = {
  inventoryId: string | null
  quantity: number
  fallbackUnitPrice: number
  color?: string | null
  size?: string | null
}

function scaleMoney(amount: number, priorList: number, nextList: number): number {
  if (!(amount > 0) || !(nextList > 0)) return amount
  if (!(priorList > 0) || Math.abs(nextList - priorList) < 1) return amount
  return Math.max(0, Math.round(nextList * (amount / priorList)))
}

export async function resolvePartnerCheckoutPriceLinesFromPg(input: {
  partnerId: string
  accountKey?: string | null
  visitorEmail?: string | null
  lines: PartnerCheckoutPriceLineInput[]
  at?: Date
  saleConfig?: PartnerSaleCalendarConfig | null
  calendarState?: PartnerSaleCalendarState | null
}): Promise<PartnerSalePriceLine[]> {
  const ids = [...new Set(input.lines.map((line) => line.inventoryId).filter((id): id is string => Boolean(id)))]
  if (!isPgConfigured() || ids.length === 0) {
    return input.lines.map((line) => ({
      inventoryId: line.inventoryId,
      quantity: line.quantity,
      listUnitPrice: money(line.fallbackUnitPrice),
      effectiveUnitPrice: money(line.fallbackUnitPrice),
    }))
  }
  const config = input.saleConfig ?? (await fetchPartnerSaleCalendarConfigFromPg(input.partnerId))
  const saleAccountKey = partnerFlashSaleIdentityKey(input.accountKey)
  const [rows, locks, calendarState, flashAssignment] = await Promise.all([
    pgQuery<InventoryPriceDbRow>(
      `select id::text, price_amount, coalesce(price_hint, '') as price_hint,
              sale_price_amount, sale_starts_at, sale_ends_at,
              coalesce(is_clearance, false) as is_clearance,
              colors_json, product_info_json,
              price_tiers_json, product_studio_meta,
              case when jsonb_typeof(catalog_json->'colors') = 'array'
                then catalog_json->'colors' else '[]'::jsonb end as catalog_colors
       from public.messaging_partner_inventory
       where partner_id = $1::uuid and id = any($2::uuid[])`,
      [input.partnerId, ids]
    ).catch((error) => {
      if ((error as { code?: string })?.code !== '42703') throw error
      return pgQuery<InventoryPriceDbRow>(
        `select id::text, price_amount, coalesce(price_hint, '') as price_hint,
                sale_price_amount, sale_starts_at, sale_ends_at,
                false as is_clearance
         from public.messaging_partner_inventory
         where partner_id = $1::uuid and id = any($2::uuid[])`,
        [input.partnerId, ids]
      )
    }),
    saleAccountKey
      ? pgQuery<GoogleLockDbRow>(
          `select inventory_id::text, locked_unit_price, expires_at
           from public.messaging_partner_google_discount_locks
           where partner_id = $1::uuid and account_key = $2 and expires_at > now()
             and inventory_id = any($3::uuid[])`,
          [input.partnerId, saleAccountKey, ids]
        ).catch(() => [])
      : Promise.resolve([]),
    input.calendarState
      ? Promise.resolve(input.calendarState)
      : resolvePartnerStorefrontSaleCalendarFromPg({
          partnerId: input.partnerId,
          visitorEmail: input.visitorEmail,
          settings: config,
          at: input.at,
        }),
    getPartnerFlashSaleAssignmentFromPg({
      partnerId: input.partnerId,
      accountKey: saleAccountKey,
      timezone: config.timezone,
      now: input.at,
      enabled: config.flashSaleEnabled !== false,
      pinInventoryIds: ids,
    }),
  ])
  const byId = new Map(rows.map((row) => [row.id, row]))
  const lockById = new Map(
    locks.map((row) => [
      row.inventory_id,
      { price: money(row.locked_unit_price), expiresAt: isoTimestamp(row.expires_at) },
    ])
  )

  return input.lines.map((line) => {
    const row = line.inventoryId ? byId.get(line.inventoryId) : null
    const fallback = money(line.fallbackUnitPrice)
    const productList =
      money(row?.price_amount) || parseVndFromPriceHint(row?.price_hint || '') || fallback
    const variantColors =
      row && Array.isArray(row.colors_json)
        ? mergeColorPriceFields(
            row.colors_json as { name: string; price?: number }[],
            row.catalog_colors
          )
        : row?.colors_json
    const variantList =
      row && !row.is_clearance
        ? storedVariantListPrice({
            colors: variantColors,
            productInfo: row.product_info_json,
            colorName: line.color || '',
            sizeName: line.size,
          })
        : null
    const listUnitPrice = variantList && variantList > 0 ? variantList : productList
    if (!row) {
      return {
        inventoryId: line.inventoryId,
        quantity: line.quantity,
        listUnitPrice,
        effectiveUnitPrice: fallback || listUnitPrice,
      }
    }
    if (row.is_clearance && config.clearanceEnabled) {
      return {
        inventoryId: row.id,
        quantity: line.quantity,
        listUnitPrice,
        effectiveUnitPrice: Math.max(
          0,
          Math.round(listUnitPrice * (1 - config.clearanceDiscountPercent / 100))
        ),
        isClearance: true,
        priceKind: 'clearance',
      }
    }
    const scaledSale =
      row.sale_price_amount == null
        ? null
        : scaleMoney(money(row.sale_price_amount), productList, listUnitPrice)
    const productSale =
      resolvePartnerEffectiveUnitPrice({
        priceAmount: listUnitPrice,
        salePriceAmount: scaledSale,
        saleStartsAt: row.sale_starts_at ? String(row.sale_starts_at) : null,
        saleEndsAt: row.sale_ends_at ? String(row.sale_ends_at) : null,
      }, input.at?.getTime()) ?? listUnitPrice
    const calendarSale = applyPartnerSiteSalePrice(listUnitPrice, calendarState)
    const regularSale = Math.min(listUnitPrice, productSale, calendarSale)
    const flashPercent = partnerFlashSalePercentForLine(flashAssignment, row.id)
    const nowMs = input.at?.getTime() ?? Date.now()
    const flashActive =
      Boolean(flashPercent) &&
      (!flashAssignment.slot?.endAt || flashAssignment.slot.endAt.getTime() > nowMs)
    const flashSale = applyPartnerFlashSaleUnitPrice({
      listUnitPrice,
      currentEffective: regularSale,
      isClearance: row.is_clearance,
      inventoryId: row.id,
      assignment: flashAssignment,
      now: input.at,
    })
    const googleLock = lockById.get(row.id)
    const googlePrice =
      googleLock?.price == null ? null : scaleMoney(googleLock.price, productList, listUnitPrice)
    const tierPrice = resolvePartnerTierUnitPrice(
      parsePartnerPriceTiers(row.price_tiers_json, row.product_studio_meta),
      line.quantity
    )
    // Parity 188: a valid Google pv2 lock owns line pricing for its 48-hour
    // lifetime; product/calendar/flash sales are not stacked onto that line.
    const preTierEffective =
      googlePrice == null ? flashSale : Math.min(listUnitPrice, googlePrice)
    const effectiveUnitPrice =
      googlePrice == null && tierPrice != null && tierPrice > 0
        ? Math.min(preTierEffective, tierPrice)
        : preTierEffective
    let priceKind: PartnerSalePriceKind = 'list'
    if (googlePrice != null && googlePrice < listUnitPrice) priceKind = 'google'
    else if (flashActive) priceKind = 'flash'
    else if (calendarSale < listUnitPrice && calendarSale <= productSale) priceKind = 'calendar'
    else if (productSale < listUnitPrice) priceKind = 'inventory'
    let countdownTo: string | null = null
    if (priceKind === 'google') countdownTo = googleLock?.expiresAt ?? null
    else if (priceKind === 'flash') countdownTo = isoTimestamp(flashAssignment.slot.endAt)
    else if (priceKind === 'calendar') countdownTo = calendarState.countdownTo
    else if (priceKind === 'inventory') countdownTo = isoTimestamp(row.sale_ends_at)
    return {
      inventoryId: row.id,
      quantity: line.quantity,
      listUnitPrice,
      effectiveUnitPrice,
      googleDiscountAmount:
        googlePrice != null && googlePrice < listUnitPrice ? listUnitPrice - googlePrice : 0,
      priceKind,
      flashPercent: priceKind === 'flash' ? flashPercent : null,
      countdownTo,
    }
  })
}
