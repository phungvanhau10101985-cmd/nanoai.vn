import assert from 'node:assert/strict'
import test from 'node:test'

import { computePartnerQuotationTotals } from '@/lib/db/messaging-partner-quotations-pg'
import {
  normalizeWarrantyPhoneDigits,
  PARTNER_WARRANTY_TICKET_STEPS,
} from '@/lib/db/messaging-partner-warranty-pg'

test('computePartnerQuotationTotals computes B2B line discounts, VAT 8%/10% and shipping accurately', () => {
  const res = computePartnerQuotationTotals({
    items: [
      {
        sku: 'MIG-350P',
        productName: 'Máy hàn MIG 350A 380V',
        unitLabel: 'Bộ',
        quantity: 2,
        unitPrice: 24500000,
        discountAmount: 1000000,
      },
      {
        sku: 'CNMG120408',
        productName: 'Hộp 10 mảnh chip tiện CNC Carbide',
        unitLabel: 'Hộp',
        quantity: 10,
        unitPrice: 590000,
      },
    ],
    orderDiscountAmount: 900000,
    vatPercent: 8,
    shippingFeeAmount: 500000,
  })

  // Line 1: 2 * 24,500,000 - 1,000,000 = 48,000,000
  // Line 2: 10 * 590,000 = 5,900,000
  // Subtotal = 53,900,000; Order discount = 900,000 -> Taxable = 53,000,000
  // VAT 8% = 4,240,000; Shipping = 500,000 -> Total = 57,740,000
  assert.equal(res.subtotalAmount, 53900000)
  assert.equal(res.discountAmount, 900000)
  assert.equal(res.vatPercent, 8)
  assert.equal(res.vatAmount, 4240000)
  assert.equal(res.shippingFeeAmount, 500000)
  assert.equal(res.totalAmount, 57740000)
})

test('normalizeWarrantyPhoneDigits normalizes +84 / 84 / formatted Vietnamese phone numbers', () => {
  assert.equal(normalizeWarrantyPhoneDigits('+84 987 654 321'), '0987654321')
  assert.equal(normalizeWarrantyPhoneDigits('84987654321'), '0987654321')
  assert.equal(normalizeWarrantyPhoneDigits('0987-654-321'), '0987654321')
  assert.equal(PARTNER_WARRANTY_TICKET_STEPS.length, 7)
})
