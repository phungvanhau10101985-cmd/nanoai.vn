import assert from 'node:assert/strict'
import test from 'node:test'
import { WEB_LOCALES } from '@/lib/i18n/config'
import { DEPOSIT_REASSURE_COPY } from '@/lib/partner-website/shop/deposit-reassure-copy'

test('deposit reassure copy exists for every shop locale', () => {
  for (const locale of WEB_LOCALES) {
    const copy = DEPOSIT_REASSURE_COPY[locale]
    assert.equal(copy.partial.length, 4)
    assert.equal(copy.full.length, 4)
    assert.equal(copy.stepsPartial.length, 4)
    assert.equal(copy.stepsFull.length, 4)
    assert.ok(copy.label)
    assert.ok(copy.note)
    assert.ok(copy.afterTitle)
    for (const line of [...copy.partial, ...copy.full, copy.note, copy.afterTitle, copy.label]) {
      assert.equal(line.trim(), line)
      assert.ok(line.length > 0)
    }
    for (const step of [...copy.stepsPartial, ...copy.stepsFull]) {
      assert.ok(step.title)
      assert.ok(step.detail)
    }
  }
  assert.equal(DEPOSIT_REASSURE_COPY.vi.partial[0], 'Chỉ cọc một phần — còn lại trả khi nhận hàng')
  assert.equal(DEPOSIT_REASSURE_COPY.vi.full[0], 'Cọc đủ, gồm phí ship — không trả thêm khi nhận')
  assert.equal(DEPOSIT_REASSURE_COPY.vi.stepsPartial[3].detail, 'Xem, trả nốt')
  assert.equal(DEPOSIT_REASSURE_COPY.vi.stepsFull[3].detail, 'Xem hàng')
})
