import assert from 'node:assert/strict'
import test from 'node:test'
import {
  partnerSiteCheckoutHandoffKey,
  stashPartnerSiteCheckoutHandoff,
  stashPartnerSiteOrderListHandoff,
  readPartnerSiteCheckoutHandoff,
  takePartnerSiteCheckoutHandoff,
} from '@/lib/partner-website/shop/partner-site-checkout-handoff'

test('checkout handoff paints deposit then take clears storage', () => {
  const store = new Map<string, string>()
  const key = partnerSiteCheckoutHandoffKey('demo-shop')
  const g = globalThis as unknown as { window?: { sessionStorage: Storage } }
  const prevWindow = g.window
  g.window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => {},
      key: () => null,
      length: 0,
    },
  }
  try {
    stashPartnerSiteCheckoutHandoff('demo-shop', {
      orderId: 'ord-1',
      order: {
        id: 'ord-1',
        status: 'awaiting_payment',
        required_amount: 150000,
        payment_qr_url: 'https://qr.sepay.vn/img?acc=1',
      },
      payment_display: {
        kind: 'bank',
        bank_name: 'Vietcombank',
        account_number: '123',
        account_holder: 'SHOP',
      },
    })
    const taken = readPartnerSiteCheckoutHandoff('demo-shop', 'ord-1')
    assert.equal(taken?.order.id, 'ord-1')
    assert.equal(taken?.payment_display?.kind, 'bank')
    assert.equal(readPartnerSiteCheckoutHandoff('demo-shop', 'ord-1')?.order.id, 'ord-1')
    const consumed = takePartnerSiteCheckoutHandoff('demo-shop', 'ord-1')
    assert.equal(consumed?.order.id, 'ord-1')
    assert.equal(readPartnerSiteCheckoutHandoff('demo-shop', 'ord-1'), null)
    assert.equal(store.has(key), false)
  } finally {
    g.window = prevWindow
  }
})

test('handoff ignores a different order id', () => {
  const store = new Map<string, string>()
  const g = globalThis as unknown as { window?: { sessionStorage: Storage } }
  const prevWindow = g.window
  g.window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => {},
      key: () => null,
      length: 0,
    },
  }
  try {
    stashPartnerSiteCheckoutHandoff('demo-shop', {
      orderId: 'ord-a',
      order: { id: 'ord-a', status: 'awaiting_payment', required_amount: 1 },
    })
    assert.equal(takePartnerSiteCheckoutHandoff('demo-shop', 'ord-b'), null)
  } finally {
    g.window = prevWindow
  }
})

test('orders list can stash a row for deposit/detail first paint', () => {
  const store = new Map<string, string>()
  const g = globalThis as unknown as { window?: { sessionStorage: Storage } }
  const prevWindow = g.window
  g.window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => {},
      key: () => null,
      length: 0,
    },
  }
  try {
    stashPartnerSiteOrderListHandoff('demo-shop', {
      id: 'ord-list',
      status: 'awaiting_payment',
      required_amount: 60000,
      payment_qr_url: 'https://qr.example/x',
      product_name: 'Áo thun',
    })
    const row = readPartnerSiteCheckoutHandoff('demo-shop', 'ord-list')
    assert.equal(row?.order.product_name, 'Áo thun')
    assert.equal(row?.order.required_amount, 60000)
  } finally {
    g.window = prevWindow
  }
})

test('orders list handoff preserves variant size, color, and order_lines', () => {
  const store = new Map<string, string>()
  const g = globalThis as unknown as { window?: { sessionStorage: Storage } }
  const prevWindow = g.window
  g.window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => {},
      key: () => null,
      length: 0,
    },
  }
  try {
    stashPartnerSiteOrderListHandoff('demo-shop', {
      id: 'ord-size',
      status: 'paid_verified',
      product_name: 'Áo thun',
      variant_color: 'Trắng',
      variant_size: 'L',
      order_lines: [
        {
          id: 'line-1',
          product_name: 'Áo thun',
          quantity: 2,
          variant_color: 'Trắng',
          variant_size: 'L',
        },
      ],
    })
    const row = readPartnerSiteCheckoutHandoff('demo-shop', 'ord-size')
    assert.equal(row?.order.variant_size, 'L')
    assert.equal(row?.order.variant_color, 'Trắng')
    assert.equal(row?.order.order_lines?.[0]?.variant_size, 'L')
  } finally {
    g.window = prevWindow
  }
})
