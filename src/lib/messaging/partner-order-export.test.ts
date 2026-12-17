import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ORDER_EXPORT_TOKEN_RE,
  exportOrderStatus,
  generateOrderExportToken,
  isOrderReadyForExport,
  hashOrderExportToken,
  mapOrderForExport,
  parseOrderExportQuery,
  type ExportOrderSource,
} from './partner-order-export'

const order: ExportOrderSource = {
  id: '11111111-1111-1111-1111-111111111111',
  payment_reference: '188comvn07',
  status: 'paid_verified',
  shipping_status: 'pending',
  created_at: '2026-12-16T03:10:00.123Z',
  updated_at: new Date('2026-12-16T03:15:00Z'),
  verified_at: '2026-12-16T03:15:00Z',
  customer_name: ' Chị Hòa ',
  customer_phone: '0913284582',
  shipping_address: 'Số 1, Hà Nội',
  note: '',
  subtotal_amount: '1180000.00',
  amount_after_discount: '1080000.00',
  shipping_fee_amount: '30000',
  paid_amount: '300000',
  required_amount: '300000',
  wallet_amount_used: '20000',
  fulfillment_source: 'china',
  product_name: 'Áo legacy',
  product_image_url: '',
  product_url: 'https://detail.1688.com/offer/9.html',
  unit_price: '500000',
  quantity: 2,
  variant_color: 'Đen',
  variant_size: 'XL',
}

describe('partner order export', () => {
  it('maps lines, money and status per contract', () => {
    const out = mapOrderForExport(order, [
      {
        id: 'l1',
        order_id: order.id,
        product_name: 'Áo nam',
        product_image_url: 'https://img/x.jpg',
        product_url: 'https://shop.nanoai.vn/p/ao',
        unit_price: '590000',
        quantity: '2',
        line_subtotal: '1180000',
        variant_color: 'Đen',
        variant_size: '',
        source_url: '',
        product_sku_snapshot: '',
        inventory_sku: 'C0156',
      },
    ])
    assert.equal(out.order_code, '188COMVN07')
    assert.equal(out.status, 'deposit_paid')
    assert.equal(out.created_at, '2026-12-16T03:10:00Z')
    assert.equal(out.customer.name, 'Chị Hòa')
    assert.equal(out.customer.note, null)
    assert.equal(out.subtotal, 1180000)
    assert.equal(out.total_amount, 1110000)
    assert.equal(out.discount_amount, 100000)
    assert.equal(out.deposit_paid, 320000)
    assert.equal(out.remaining_amount, 790000)
    assert.equal(out.items.length, 1)
    assert.equal(out.items[0].sku, 'C0156')
    assert.equal(out.items[0].size, null)
    assert.equal(out.items[0].source_url, null) // link shop NanoAI không phải link TQ
  })

  it('falls back to legacy single-product order', () => {
    const out = mapOrderForExport({ ...order, amount_after_discount: 0, subtotal_amount: 1000000 }, [])
    assert.equal(out.items.length, 1)
    assert.equal(out.items[0].quantity, 2)
    assert.equal(out.items[0].source_url, 'https://detail.1688.com/offer/9.html')
    assert.equal(out.total_amount, 1030000)
  })

  it('status mapping', () => {
    assert.equal(exportOrderStatus('cancelled', 'pending'), 'cancelled')
    assert.equal(exportOrderStatus('paid_verified', 'cancelled'), 'cancelled')
    assert.equal(exportOrderStatus('paid_verified', 'shipping'), 'shipping')
    assert.equal(exportOrderStatus('paid_verified', 'packing'), 'deposit_paid')
    assert.equal(exportOrderStatus('awaiting_payment', 'confirmed', false), 'confirmed')
  })

  it('no-deposit orders are exported as confirmed', () => {
    const noDep = { ...order, status: 'awaiting_payment' as const, required_amount: 0, paid_amount: 0, wallet_amount_used: 0, verified_at: null }
    assert.equal(isOrderReadyForExport(noDep), true)
    assert.equal(isOrderReadyForExport({ status: 'awaiting_payment', required_amount: 300000, paid_amount: 0 }), false)
    assert.equal(isOrderReadyForExport({ status: 'payment_checking', required_amount: 300000, paid_amount: 300000 }), true)
    assert.equal(isOrderReadyForExport({ status: 'cancelled', required_amount: 0, paid_amount: 0 }), false)
    const out = mapOrderForExport(noDep, [])
    assert.equal(out.status, 'confirmed')
    assert.equal(out.deposit_paid, 0)
    assert.equal(out.remaining_amount, out.total_amount)
  })

  it('query parsing', () => {
    const ok = parseOrderExportQuery(new URLSearchParams('updated_since=2026-12-17T09:00:00Z&page=2&limit=50'))
    assert.deepEqual(ok, { ok: true, query: { updatedSince: '2026-12-17T09:00:00.000Z', page: 2, limit: 50 } })
    assert.equal(parseOrderExportQuery(new URLSearchParams('updated_since=2026-12-17')).ok, false)
    assert.equal(parseOrderExportQuery(new URLSearchParams('limit=500')).ok, false)
    assert.equal(parseOrderExportQuery(new URLSearchParams('page=0')).ok, false)
    const def = parseOrderExportQuery(new URLSearchParams(''))
    assert.deepEqual(def, { ok: true, query: { updatedSince: null, page: 1, limit: 100 } })
  })

  it('token', () => {
    const t = generateOrderExportToken()
    assert.match(t, ORDER_EXPORT_TOKEN_RE)
    assert.notEqual(t, generateOrderExportToken())
    assert.equal(hashOrderExportToken(t).length, 64)
    assert.equal(hashOrderExportToken(` ${t} `), hashOrderExportToken(t))
  })
})
