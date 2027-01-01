import type { PartnerOrderLineRow } from '@/lib/db/messaging-partner-orders-pg'

/** Public-safe order line projection for customer account order list & detail views. */
export type PublicPartnerOrderLine = {
  id: string
  product_inventory_id: string | null
  product_name: string
  product_image_url: string
  product_url: string
  unit_price: number
  quantity: number
  line_subtotal: number
  variant_color: string
  variant_size: string
}

export type OrderDisplayItem = {
  key: string
  product_inventory_id: string | null
  product_name: string
  product_image_url: string
  product_url: string
  quantity: number
  variant_color: string
  variant_size: string
}

export function cleanOrderVariantValue(raw: unknown): string {
  const v = String(raw ?? '').trim()
  if (!v) return ''
  if (/^[\s—\-–_]+$/u.test(v)) return ''
  if (/^no\s*size$/i.test(v)) return ''
  return v
}

export function toPublicPartnerOrderLines(
  lines: ReadonlyArray<Partial<PartnerOrderLineRow> | Partial<PublicPartnerOrderLine>> | null | undefined
): PublicPartnerOrderLine[] {
  if (!Array.isArray(lines) || lines.length === 0) return []
  const out: PublicPartnerOrderLine[] = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line || typeof line !== 'object') continue
    const quantity = Math.max(1, Math.min(99, Math.floor(Number(line.quantity) || 1)))
    const unitPrice = Math.max(0, Math.round(Number(line.unit_price) || 0))
    const rawSub = Number(line.line_subtotal)
    const lineSubtotal = Number.isFinite(rawSub) && rawSub >= 0 ? Math.round(rawSub) : unitPrice * quantity
    out.push({
      id: String(line.id ?? '').trim() || `line-${i}`,
      product_inventory_id: String(line.product_inventory_id ?? '').trim() || null,
      product_name: String(line.product_name ?? '').trim(),
      product_image_url: String(line.product_image_url ?? '').trim(),
      product_url: String(line.product_url ?? '').trim(),
      unit_price: unitPrice,
      quantity,
      line_subtotal: lineSubtotal,
      variant_color: String(line.variant_color ?? '').trim(),
      variant_size: String(line.variant_size ?? '').trim(),
    })
  }
  return out
}

function joinUniqueCleanValues(values: ReadonlyArray<unknown>): string {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of values) {
    const cleaned = cleanOrderVariantValue(raw)
    if (!cleaned) continue
    const key = cleaned.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(cleaned)
  }
  return out.join(', ')
}

export function resolveOrderVariantSummary(input: {
  variant_size?: string | null
  variant_color?: string | null
  order_lines?: ReadonlyArray<Pick<PublicPartnerOrderLine, 'variant_size' | 'variant_color'>> | null
}): { size: string; color: string } {
  const lines = Array.isArray(input.order_lines) ? input.order_lines : []
  const lineSize = joinUniqueCleanValues(lines.map((l) => l.variant_size))
  const lineColor = joinUniqueCleanValues(lines.map((l) => l.variant_color))
  return {
    size: lineSize || cleanOrderVariantValue(input.variant_size),
    color: lineColor || cleanOrderVariantValue(input.variant_color),
  }
}

/**
 * Hydrates `variant_size` / `variant_color` when empty on `messaging_partner_orders`
 * (cart checkout writes them only to `messaging_partner_order_lines`) and attaches public lines.
 */
export function hydrateOrderVariantFields<T extends Record<string, unknown>>(
  order: T,
  lines: ReadonlyArray<Partial<PartnerOrderLineRow> | Partial<PublicPartnerOrderLine>> | null | undefined
): T & { order_lines: PublicPartnerOrderLine[]; variant_size: string; variant_color: string } {
  const publicLines = toPublicPartnerOrderLines(lines)
  const existingSize = cleanOrderVariantValue(order.variant_size)
  const existingColor = cleanOrderVariantValue(order.variant_color)
  const summary = resolveOrderVariantSummary({
    variant_size: existingSize,
    variant_color: existingColor,
    order_lines: publicLines,
  })
  return {
    ...order,
    variant_size: existingSize || summary.size,
    variant_color: existingColor || summary.color,
    order_lines: publicLines,
  }
}

export function resolveOrderDisplayItems(input: {
  id?: string | null
  product_inventory_id?: string | null
  product_name?: string | null
  product_image_url?: string | null
  product_url?: string | null
  quantity?: number | null
  variant_color?: string | null
  variant_size?: string | null
  order_lines?: ReadonlyArray<Partial<PublicPartnerOrderLine>> | null
}): OrderDisplayItem[] {
  const lines = toPublicPartnerOrderLines(input.order_lines)
  if (lines.length > 0) {
    return lines.map((line, idx) => ({
      key: line.id || `${input.id ?? 'order'}-${idx}`,
      product_inventory_id: line.product_inventory_id,
      product_name: line.product_name || String(input.product_name ?? '').trim(),
      product_image_url: line.product_image_url || String(input.product_image_url ?? '').trim(),
      product_url: line.product_url || String(input.product_url ?? '').trim(),
      quantity: line.quantity,
      variant_color: cleanOrderVariantValue(line.variant_color) || (lines.length === 1 ? cleanOrderVariantValue(input.variant_color) : ''),
      variant_size: cleanOrderVariantValue(line.variant_size) || (lines.length === 1 ? cleanOrderVariantValue(input.variant_size) : ''),
    }))
  }
  const name = String(input.product_name ?? '').trim()
  const imageUrl = String(input.product_image_url ?? '').trim()
  const color = cleanOrderVariantValue(input.variant_color)
  const size = cleanOrderVariantValue(input.variant_size)
  const qtyNum = Number(input.quantity)
  const quantity = Number.isFinite(qtyNum) && qtyNum > 0 ? Math.floor(qtyNum) : 0
  if (!name && !imageUrl && !color && !size && quantity <= 0) return []
  return [
    {
      key: String(input.id ?? 'order').trim() || 'order-0',
      product_inventory_id: String(input.product_inventory_id ?? '').trim() || null,
      product_name: name,
      product_image_url: imageUrl,
      product_url: String(input.product_url ?? '').trim(),
      quantity,
      variant_color: color,
      variant_size: size,
    },
  ]
}

export function formatOrderVariantMeta(
  item: { variant_color?: string | null; variant_size?: string | null },
  labels: { colorLabel: string; sizeLabel: string }
): string {
  const color = cleanOrderVariantValue(item.variant_color)
  const size = cleanOrderVariantValue(item.variant_size)
  const parts: string[] = []
  if (color) parts.push(`${labels.colorLabel}: ${color}`)
  if (size) parts.push(`${labels.sizeLabel}: ${size}`)
  return parts.join(' · ')
}
