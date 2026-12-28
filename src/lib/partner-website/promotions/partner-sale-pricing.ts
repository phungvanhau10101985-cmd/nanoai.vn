export const PARTNER_ORDER_MAX_DISCOUNT_PERCENT = 15

export type PartnerSalePriceKind =
  | 'flash'
  | 'calendar'
  | 'google'
  | 'clearance'
  | 'inventory'
  | 'list'

export type PartnerSalePriceLine = {
  inventoryId: string | null
  quantity: number
  listUnitPrice: number
  effectiveUnitPrice: number
  isClearance?: boolean
  googleDiscountAmount?: number
  /** Source of the charged unit price. Flash vs calendar must not share one cart label. */
  priceKind?: PartnerSalePriceKind
  flashPercent?: number | null
  /** When this line's charged sale ends; cart must re-quote and return to list price. */
  countdownTo?: string | null
}

export type PartnerSaleDiscountInput = {
  lines: PartnerSalePriceLine[]
  voucherDiscountAmount?: number
  birthdayDiscountPercent?: number
  loyaltyDiscountPercent?: number
}

export type PartnerSaleDiscountBreakdown = {
  listSubtotal: number
  effectiveSubtotal: number
  regularListSubtotal: number
  regularEffectiveSubtotal: number
  clearanceSubtotal: number
  /** Flash + calendar + inventory-window residual (non-Google). Kept for order snapshots. */
  siteSaleDiscountAmount: number
  flashSaleDiscountAmount: number
  calendarSaleDiscountAmount: number
  /** Product sale window leftover — not same-day-same-month, not flash. */
  inventorySaleDiscountAmount: number
  googleDiscountAmount: number
  voucherDiscountAmount: number
  birthdayDiscountAmount: number
  loyaltyDiscountAmount: number
  capAdjustmentAmount: number
  totalDiscountAmount: number
  amountAfterDiscount: number
  /** The single extra offer applied on top of sale prices. */
  primaryDiscount: 'voucher' | 'birthday' | 'loyalty' | null
  maxDiscountAmount: number
}

function money(value: number): number {
  return Math.max(0, Math.round(Number.isFinite(value) ? value : 0))
}

export const PARTNER_SALE_REFRESH_AFTER_END_MS = 250
export const PARTNER_SALE_REFRESH_STALE_AFTER_MS = 8_000

/** Keep countdown only while the window is still in the future. */
export function partnerSaleLiveCountdownTo(
  raw: string | null | undefined,
  nowMs = Date.now()
): string | null {
  if (!raw) return null
  const t = Date.parse(String(raw))
  if (!Number.isFinite(t) || t <= nowMs) return null
  return raw
}

/**
 * Delay until the soonest live window ends.
 * A stamp that just ended refreshes once; older past stamps are ignored so
 * the cart does not poll every 250ms after Flash sale (or any window) closes.
 */
export function nextPartnerSaleRefreshDelayMs(
  timestamps: Array<string | null | undefined>,
  nowMs = Date.now()
): number | null {
  let soonest: number | null = null
  let justEnded = false
  for (const raw of timestamps) {
    const t = Date.parse(String(raw || ''))
    if (!Number.isFinite(t)) continue
    if (t <= nowMs) {
      if (nowMs - t < PARTNER_SALE_REFRESH_STALE_AFTER_MS) justEnded = true
      continue
    }
    if (soonest == null || t < soonest) soonest = t
  }
  if (justEnded) return PARTNER_SALE_REFRESH_AFTER_END_MS
  if (soonest == null) return null
  return Math.max(PARTNER_SALE_REFRESH_AFTER_END_MS, Math.min(soonest - nowMs, 2_147_000_000))
}

function percent(value: number | undefined): number {
  return Math.max(0, Math.min(100, Number.isFinite(value) ? Number(value) : 0))
}

/**
 * Pure Sale Parity calculator. Prices supplied by callers have already been
 * revalidated from inventory, sale calendar and Google pv2 locks.
 */
export function resolvePartnerSaleDiscountBreakdown(
  input: PartnerSaleDiscountInput
): PartnerSaleDiscountBreakdown {
  let listSubtotal = 0
  let effectiveSubtotal = 0
  let regularListSubtotal = 0
  let regularEffectiveSubtotal = 0
  let clearanceSubtotal = 0
  let googleDiscountAmount = 0
  let flashSaleDiscountAmount = 0
  let calendarSaleDiscountAmount = 0
  let inventorySaleDiscountAmount = 0

  for (const line of input.lines) {
    const quantity = Math.max(1, Math.min(99, Math.floor(line.quantity || 1)))
    const list = money(line.listUnitPrice) * quantity
    const effective = Math.min(list, money(line.effectiveUnitPrice) * quantity)
    listSubtotal += list
    effectiveSubtotal += effective
    if (line.isClearance) {
      clearanceSubtotal += effective
      continue
    }
    regularListSubtotal += list
    regularEffectiveSubtotal += effective
    const lineSaving = Math.max(0, list - effective)
    const googleLine = Math.min(
      lineSaving,
      money(line.googleDiscountAmount ?? 0) * quantity
    )
    googleDiscountAmount += googleLine
    const residual = Math.max(0, lineSaving - googleLine)
    if (residual <= 0) continue
    if (line.priceKind === 'flash') flashSaleDiscountAmount += residual
    else if (line.priceKind === 'calendar') calendarSaleDiscountAmount += residual
    else inventorySaleDiscountAmount += residual
  }

  const priceSaving = Math.max(0, regularListSubtotal - regularEffectiveSubtotal)
  googleDiscountAmount = Math.min(priceSaving, googleDiscountAmount)
  const siteSaleDiscountAmount = Math.max(0, priceSaving - googleDiscountAmount)
  flashSaleDiscountAmount = Math.min(siteSaleDiscountAmount, flashSaleDiscountAmount)
  calendarSaleDiscountAmount = Math.min(
    Math.max(0, siteSaleDiscountAmount - flashSaleDiscountAmount),
    calendarSaleDiscountAmount
  )
  inventorySaleDiscountAmount = Math.max(
    0,
    siteSaleDiscountAmount - flashSaleDiscountAmount - calendarSaleDiscountAmount
  )
  const requestedVoucher = Math.min(regularEffectiveSubtotal, money(input.voucherDiscountAmount ?? 0))
  const requestedBirthday = Math.min(
    regularEffectiveSubtotal,
    money((regularEffectiveSubtotal * percent(input.birthdayDiscountPercent)) / 100)
  )
  const requestedLoyalty = Math.min(
    regularEffectiveSubtotal,
    money((regularEffectiveSubtotal * percent(input.loyaltyDiscountPercent)) / 100)
  )
  const maxDiscountAmount = money(
    (regularListSubtotal * PARTNER_ORDER_MAX_DISCOUNT_PERCENT) / 100
  )
  const nonPriceBudget = Math.max(0, maxDiscountAmount - priceSaving)
  // One offer per order: the best one after the cap. On a tie the automatic offer
  // wins, so a voucher is never spent for nothing.
  const candidates = [
    { kind: 'loyalty' as const, requested: requestedLoyalty },
    { kind: 'birthday' as const, requested: requestedBirthday },
    { kind: 'voucher' as const, requested: requestedVoucher },
  ].map((row) => ({ ...row, applied: Math.min(row.requested, nonPriceBudget) }))
  const best = candidates.reduce((top, row) => (row.applied > top.applied ? row : top))
  const primaryDiscount: PartnerSaleDiscountBreakdown['primaryDiscount'] =
    best.applied > 0 ? best.kind : null
  const loyaltyDiscountAmount = primaryDiscount === 'loyalty' ? best.applied : 0
  const birthdayDiscountAmount = primaryDiscount === 'birthday' ? best.applied : 0
  const voucherDiscountAmount = primaryDiscount === 'voucher' ? best.applied : 0

  const appliedNonPrice = best.applied
  const requestedBest = primaryDiscount
    ? best.requested
    : Math.max(...candidates.map((row) => row.requested))
  const capAdjustmentAmount = Math.max(0, requestedBest - appliedNonPrice)
  const totalDiscountAmount = priceSaving + appliedNonPrice
  const amountAfterDiscount = Math.max(0, effectiveSubtotal - appliedNonPrice)

  return {
    listSubtotal,
    effectiveSubtotal,
    regularListSubtotal,
    regularEffectiveSubtotal,
    clearanceSubtotal,
    siteSaleDiscountAmount,
    flashSaleDiscountAmount,
    calendarSaleDiscountAmount,
    inventorySaleDiscountAmount,
    googleDiscountAmount,
    voucherDiscountAmount,
    birthdayDiscountAmount,
    loyaltyDiscountAmount,
    capAdjustmentAmount,
    totalDiscountAmount,
    amountAfterDiscount,
    primaryDiscount,
    maxDiscountAmount,
  }
}

/**
 * Extra money still stacked on already-sale unit prices (one of voucher / CMSN / loyalty).
 * Flash / calendar / Google are already in `effectiveUnitPrice` — do not feed those
 * into checkout-split `totalDiscount` or deposit is taken from the sale price twice.
 */
export function partnerCheckoutStackedDiscountAmount(
  breakdown: Pick<PartnerSaleDiscountBreakdown, 'effectiveSubtotal' | 'amountAfterDiscount'>
): number {
  return Math.max(0, Math.round(breakdown.effectiveSubtotal - breakdown.amountAfterDiscount))
}
