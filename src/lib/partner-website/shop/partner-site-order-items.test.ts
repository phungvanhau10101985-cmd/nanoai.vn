import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  cleanOrderVariantValue,
  formatOrderVariantMeta,
  hydrateOrderVariantFields,
  resolveOrderDisplayItems,
  resolveOrderVariantSummary,
  toPublicPartnerOrderLines,
} from './partner-site-order-items'

const LABELS = { colorLabel: 'Màu', sizeLabel: 'Size' }

test('cleanOrderVariantValue filters blanks, dashes, and No size sentinels', () => {
  assert.equal(cleanOrderVariantValue(''), '')
  assert.equal(cleanOrderVariantValue('   '), '')
  assert.equal(cleanOrderVariantValue('—'), '')
  assert.equal(cleanOrderVariantValue('--'), '')
  assert.equal(cleanOrderVariantValue('No size'), '')
  assert.equal(cleanOrderVariantValue('no  size'), '')
  assert.equal(cleanOrderVariantValue('  XL  '), 'XL')
  assert.equal(cleanOrderVariantValue('42'), '42')
})

test('toPublicPartnerOrderLines strips internal fulfillment and source fields', () => {
  const projected = toPublicPartnerOrderLines([
    {
      id: 'line-1',
      order_id: 'ord-1',
      product_inventory_id: 'inv-1',
      product_name: 'Áo khoác gió',
      product_image_url: 'https://cdn.example/a.jpg',
      product_url: 'https://shop.example/products/inv-1',
      unit_price: 250000,
      quantity: 2,
      line_subtotal: 500000,
      variant_color: 'Đen',
      variant_size: 'L',
      variant_image_urls: '',
      note: 'internal note',
      sort_order: 0,
      created_at: '2027-01-01T00:00:00.000Z',
      updated_at: '2027-01-01T00:00:00.000Z',
      fulfillment_source: 'china',
      source_platform: '1688',
      source_url: 'https://detail.1688.com/offer/123.html',
      product_sku_snapshot: 'SKU-1',
      is_warehouse_item: false,
      warehouse_stock_reserved_at: null,
      warehouse_stock_deducted_at: null,
    },
  ])
  assert.equal(projected.length, 1)
  assert.deepEqual(projected[0], {
    id: 'line-1',
    product_inventory_id: 'inv-1',
    product_name: 'Áo khoác gió',
    product_image_url: 'https://cdn.example/a.jpg',
    product_url: 'https://shop.example/products/inv-1',
    unit_price: 250000,
    quantity: 2,
    line_subtotal: 500000,
    variant_color: 'Đen',
    variant_size: 'L',
  })
  assert.equal('fulfillment_source' in projected[0], false)
  assert.equal('source_platform' in projected[0], false)
  assert.equal('source_url' in projected[0], false)
  assert.equal('note' in projected[0], false)
})

test('cart checkout order with empty order.variant_size hydrates size from order_lines', () => {
  const hydrated = hydrateOrderVariantFields(
    {
      id: 'ord-cart-1',
      product_name: 'Giày chạy bộ',
      product_image_url: 'https://cdn.example/shoe.jpg',
      quantity: 1,
      variant_color: '',
      variant_size: '',
    },
    [
      {
        id: 'line-1',
        product_inventory_id: 'inv-shoe',
        product_name: 'Giày chạy bộ',
        product_image_url: 'https://cdn.example/shoe.jpg',
        product_url: '/products/inv-shoe',
        unit_price: 680000,
        quantity: 1,
        line_subtotal: 680000,
        variant_color: 'Trắng',
        variant_size: '42',
      },
    ]
  )

  assert.equal(hydrated.variant_size, '42')
  assert.equal(hydrated.variant_color, 'Trắng')
  assert.equal(hydrated.order_lines.length, 1)

  const items = resolveOrderDisplayItems(hydrated)
  assert.equal(items.length, 1)
  assert.equal(items[0]?.variant_size, '42')
  assert.equal(formatOrderVariantMeta(items[0]!, LABELS), 'Màu: Trắng · Size: 42')
})

test('multi-item cart order preserves distinct sizes per line and deduplicates summary', () => {
  const order = hydrateOrderVariantFields(
    {
      id: 'ord-cart-multi',
      product_name: 'Áo sơ mi',
      quantity: 1,
      variant_color: '',
      variant_size: '',
    },
    [
      {
        id: 'l-1',
        product_name: 'Áo sơ mi',
        quantity: 1,
        variant_color: 'Trắng',
        variant_size: 'M',
      },
      {
        id: 'l-2',
        product_name: 'Quần tây',
        quantity: 2,
        variant_color: 'Đen',
        variant_size: 'L',
      },
      {
        id: 'l-3',
        product_name: 'Áo polo',
        quantity: 1,
        variant_color: 'Trắng',
        variant_size: 'M',
      },
    ]
  )

  assert.equal(order.variant_size, 'M, L')
  assert.equal(order.variant_color, 'Trắng, Đen')
  const items = resolveOrderDisplayItems(order)
  assert.equal(items.length, 3)
  assert.equal(formatOrderVariantMeta(items[0]!, LABELS), 'Màu: Trắng · Size: M')
  assert.equal(formatOrderVariantMeta(items[1]!, LABELS), 'Màu: Đen · Size: L')
  assert.equal(items[1]?.quantity, 2)
})

test('legacy or chat order without order_lines falls back to order.variant_size', () => {
  const summary = resolveOrderVariantSummary({
    variant_color: '',
    variant_size: 'XXL',
    order_lines: [],
  })
  assert.deepEqual(summary, { size: 'XXL', color: '' })

  const items = resolveOrderDisplayItems({
    id: 'ord-legacy',
    product_name: 'Váy midi',
    quantity: 1,
    variant_color: '',
    variant_size: 'XXL',
  })
  assert.equal(items.length, 1)
  assert.equal(formatOrderVariantMeta(items[0]!, LABELS), 'Size: XXL')
})

test('customer account order loaders and views wire order_lines and variant size rendering', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
  const ssrOrders = readFileSync(
    join(root, 'src/lib/partner-website/shop/load-site-orders-for-request.ts'),
    'utf8'
  )
  const apiOrders = readFileSync(
    join(root, 'src/app/api/messaging/guest/[slug]/orders/route.ts'),
    'utf8'
  )
  const detailLoader = readFileSync(
    join(root, 'src/lib/messaging/load-guest-order-page.ts'),
    'utf8'
  )
  const ordersClient = readFileSync(
    join(root, 'src/components/partner-website/shop/partner-site-shop-orders-client.tsx'),
    'utf8'
  )
  const detailClient = readFileSync(
    join(root, 'src/components/partner-website/shop/partner-site-shop-order-detail-client.tsx'),
    'utf8'
  )

  assert.match(ssrOrders, /fetchPartnerOrderLinesMapFromPg/)
  assert.match(ssrOrders, /hydrateOrderVariantFields/)
  assert.match(apiOrders, /fetchPartnerOrderLinesMapFromPg/)
  assert.match(apiOrders, /hydrateOrderVariantFields/)
  assert.match(detailLoader, /fetchPartnerOrderLinesFromPg/)
  assert.match(detailLoader, /hydrateOrderVariantFields/)
  assert.match(detailLoader, /order_lines: publicOrderLines/)
  assert.match(ordersClient, /resolveOrderDisplayItems/)
  assert.match(ordersClient, /formatOrderVariantMeta/)
  assert.match(detailClient, /resolveOrderDisplayItems/)
  assert.match(detailClient, /formatOrderVariantMeta/)
})
