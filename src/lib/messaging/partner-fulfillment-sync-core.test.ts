import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PARTNER_FULFILLMENT_SYNC_CONTRACT,
  advanceShipmentEventsForFulfillmentStage,
  buildFulfillmentPortalPageUrl,
  buildPartnerHubNotifyUrl,
  maskFulfillmentPortalUrl,
  parseFulfillmentSyncPayload,
  shouldAdvanceShippingStatus,
  targetShippingStatusForStage,
  validateFulfillmentPortalUrl,
} from './partner-fulfillment-sync-core'
import { buildInitialShipmentEvents } from '@/lib/messaging/fulfillment/order-shipment-timeline'

describe('partner fulfillment sync core (188 → NanoAI)', () => {
  it('parses valid push/pull payload and preserves EMS details', () => {
    const res = parseFulfillmentSyncPayload({
      contract: PARTNER_FULFILLMENT_SYNC_CONTRACT,
      version: 1,
      hub_name: '188.com.vn',
      data: [
        {
          external_order_id: '05fabe20-02b3-4a7f-8e28-5453a049a338',
          partner_order_code: 'gudovn37',
          hub_order_code: 'dh2427',
          fulfillment_stage: 'shipping',
          order_status: 'shipping',
          cod_amount: 452200,
          ems: {
            reference_code: 'h19122601',
            ems_tracking_code: 'eb123456789vn',
            shipping_provider: 'EMS',
            ems_phase: 'posted',
            cod_amount: 452200,
            weight_grams: 850,
          },
          items: [
            {
              sku: 'CI0870',
              product_name: 'Giày bóng đá',
              quantity: 1,
              tq_order_no: 'TQ123',
              tq_tracking_no: 'YT999',
            },
          ],
        },
      ],
    })
    assert.equal(res.ok, true)
    if (!res.ok) return
    assert.equal(res.hubName, '188.com.vn')
    assert.equal(res.items.length, 1)
    assert.equal(res.items[0].partner_order_code, 'GUDOVN37')
    assert.equal(res.items[0].ems?.reference_code, 'H19122601')
    assert.equal(res.items[0].ems?.ems_tracking_code, 'EB123456789VN')
    assert.equal(res.items[0].items[0].tq_tracking_no, 'YT999')
  })

  it('rejects wrong contract or missing data array', () => {
    assert.equal(parseFulfillmentSyncPayload({ contract: 'other', data: [] }).ok, false)
    assert.equal(parseFulfillmentSyncPayload({ contract: PARTNER_FULFILLMENT_SYNC_CONTRACT }).ok, false)
  })

  it('computes monotonic shipping status transitions', () => {
    assert.equal(shouldAdvanceShippingStatus('pending', targetShippingStatusForStage('shipping')), 'shipping')
    assert.equal(shouldAdvanceShippingStatus('confirmed', targetShippingStatusForStage('packing')), 'packing')
    assert.equal(shouldAdvanceShippingStatus('shipping', targetShippingStatusForStage('packing')), null)
    assert.equal(shouldAdvanceShippingStatus('shipping', targetShippingStatusForStage('delivered')), 'delivered')
    assert.equal(shouldAdvanceShippingStatus('confirmed', targetShippingStatusForStage('delivered')), 'delivered')
    assert.equal(shouldAdvanceShippingStatus('confirmed', targetShippingStatusForStage('returned')), 'returned')
    assert.equal(shouldAdvanceShippingStatus('delivered', targetShippingStatusForStage('shipping')), null)
    assert.equal(shouldAdvanceShippingStatus('delivered', targetShippingStatusForStage('returned')), 'returned')
    assert.equal(shouldAdvanceShippingStatus('shipping', targetShippingStatusForStage('cancelled')), 'cancelled')
    assert.equal(shouldAdvanceShippingStatus('cancelled', targetShippingStatusForStage('shipping')), null)
  })

  it('advances China shipment timeline automatically past at_customs on shipping & delivered', () => {
    const initial = buildInitialShipmentEvents({ source: 'china', shopName: 'gudo.vn' })

    const packed = advanceShipmentEventsForFulfillmentStage(initial, 'arrived_vn', 'china')
    assert.equal(packed.changed, true)
    assert.equal(packed.events.find((e) => e.stepKey === 'at_customs')?.status, 'completed')
    assert.equal(packed.events.find((e) => e.stepKey === 'domestic_shipping')?.status, 'active')

    const shipped = advanceShipmentEventsForFulfillmentStage(initial, 'shipping', 'china')
    assert.equal(shipped.changed, true)
    assert.equal(shipped.events.find((e) => e.stepKey === 'at_customs')?.status, 'completed')
    assert.equal(shipped.events.find((e) => e.stepKey === 'domestic_shipping')?.status, 'completed')
    assert.equal(shipped.events.find((e) => e.stepKey === 'awaiting_confirm')?.status, 'active')

    const delivered = advanceShipmentEventsForFulfillmentStage(shipped.events, 'delivered', 'china')
    assert.equal(delivered.changed, true)
    assert.equal(delivered.events.every((e) => e.status === 'completed'), true)

    const cancelled = advanceShipmentEventsForFulfillmentStage(initial, 'cancelled', 'china')
    assert.equal(cancelled.changed, true)
    assert.equal(cancelled.events.find((e) => e.stepKey === 'awaiting_confirm')?.status, 'skipped')
  })

  it('validates, masks, and paginates portal URLs', () => {
    const url = 'https://admin.188.com.vn/api/v1/orders/partner-fulfillment/export/fs_abcdefghijklmnopqrstuvwxyz012345'
    assert.equal(validateFulfillmentPortalUrl(url).ok, true)
    assert.equal(validateFulfillmentPortalUrl('ftp://bad.vn/x').ok, false)
    const prevEnv = process.env.NODE_ENV
    try {
      ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
      assert.equal(validateFulfillmentPortalUrl('https://169.254.169.254/latest').ok, false)
      assert.equal(validateFulfillmentPortalUrl('https://10.0.0.1/api').ok, false)
      assert.equal(validateFulfillmentPortalUrl('https://192.168.1.5/api').ok, false)
      assert.equal(validateFulfillmentPortalUrl('https://127.0.0.1/api').ok, false)
    } finally {
      ;(process.env as Record<string, string | undefined>).NODE_ENV = prevEnv
    }
    const masked = maskFulfillmentPortalUrl(url)
    assert.ok(masked.includes('fs_a…2345') && !masked.includes('abcdefghij'))
    const paged = buildFulfillmentPortalPageUrl(url, { updatedSince: '2026-12-19T01:00:00Z', page: 2, limit: 50 })
    const u = new URL(paged)
    assert.equal(u.searchParams.get('page'), '2')
    assert.equal(u.searchParams.get('limit'), '50')
    assert.equal(u.searchParams.get('updated_since'), '2026-12-19T01:00:00Z')
  })

  it('builds the hub notify URL from the 188 portal link (NanoAI → 188 instant pull)', () => {
    const base = 'https://admin.188.com.vn/api/v1/orders/partner-fulfillment/export/fs_abcdefghijklmnopqrstuvwxyz012345'
    assert.equal(buildPartnerHubNotifyUrl(base), `${base}/notify`)
    assert.equal(buildPartnerHubNotifyUrl(`${base}/?updated_since=2026-12-19T01:00:00Z&page=2`), `${base}/notify`)
    assert.equal(buildPartnerHubNotifyUrl(`${base}/notify`), `${base}/notify`)
    assert.equal(buildPartnerHubNotifyUrl('https://nanoai.vn/api/shop-orders/export/ox_abcdefghijklmnopqrstuvwxyz0123'), null)
    assert.equal(buildPartnerHubNotifyUrl('not a url'), null)
    assert.equal(buildPartnerHubNotifyUrl('ftp://admin.188.com.vn/partner-fulfillment/export/fs_abcdefghijklmnopqrstuvwxyz012345'), null)
  })
})
