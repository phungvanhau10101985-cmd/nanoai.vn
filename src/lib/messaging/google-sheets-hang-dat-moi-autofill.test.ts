import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  applyHangDatMoiRowUpdate,
  formatHangDatMoiPriceCell,
  HANG_DAT_MOI_COL_AB,
  HANG_DAT_MOI_COL_Q,
  HANG_DAT_MOI_COL_S,
  HANG_DAT_MOI_COL_T,
  HANG_DAT_MOI_COL_U,
  HANG_DAT_MOI_COL_W,
  isBlankOrErrorCell,
  isNanoaiOwnedSkuBase,
  normalizeHangDatMoiPhone,
  parseHangDatMoiOrderSkuBase,
  type ApplyRowUpdateStats,
} from './google-sheets-hang-dat-moi-autofill'

function emptyStats(): ApplyRowUpdateStats {
  return {
    matched: 0,
    skipped_format: 0,
    filled: 0,
    cleared: 0,
    unchanged: 0,
    not_found: 0,
  }
}

describe('google-sheets-hang-dat-moi-autofill (NanoAI independent)', () => {
  it('accepts both 188 (1-letter) and NanoAI shop (2-letter) SKU formats with trailing slash', () => {
    assert.equal(parseHangDatMoiOrderSkuBase('A3239/'), 'A3239')
    assert.equal(parseHangDatMoiOrderSkuBase('C0156/XL/2'), 'C0156')
    assert.equal(parseHangDatMoiOrderSkuBase('Cp4928/'), 'CP4928')
    assert.equal(parseHangDatMoiOrderSkuBase('Cp4928/L/2'), 'CP4928')
    assert.equal(parseHangDatMoiOrderSkuBase('  qa0001/xl/1  '), 'QA0001')
    assert.equal(isNanoaiOwnedSkuBase('CP4928'), true)
    assert.equal(isNanoaiOwnedSkuBase('A3239'), false)
  })

  it('rejects non-matching codes or codes missing slash', () => {
    assert.equal(parseHangDatMoiOrderSkuBase(''), null)
    assert.equal(parseHangDatMoiOrderSkuBase('Cp4928'), null)
    assert.equal(parseHangDatMoiOrderSkuBase('A3239'), null)
    assert.equal(parseHangDatMoiOrderSkuBase('ABC1234/'), null)
    assert.equal(parseHangDatMoiOrderSkuBase('A1079304306958/1'), null)
    assert.equal(parseHangDatMoiOrderSkuBase('ZALO'), null)
  })

  it('formats price from price_amount or price_hint', () => {
    assert.equal(formatHangDatMoiPriceCell(540000, ''), '540000')
    assert.equal(formatHangDatMoiPriceCell('1803000.00', ''), '1803000')
    assert.equal(formatHangDatMoiPriceCell(null, '350.000đ'), '350000')
    assert.equal(formatHangDatMoiPriceCell(null, ''), '')
  })

  it('fills all 5 columns for 2-letter NanoAI SKU and clears when changed to missing 2-letter SKU', () => {
    const updates: Array<{ range: string; values: string[][] }> = []
    const stats = emptyStats()
    applyHangDatMoiRowUpdate({
      tEsc: "'Hàng Đặt Mới'",
      rnum: 9,
      qRaw: 'Cp4928/',
      phoneRaw: '913284582',
      curS: '',
      curT: '',
      curU: '',
      curW: '',
      curAB: '',
      firstPass: false,
      lookupMap: {
        CP4928: {
          sku: 'Cp4928',
          partner_id: 'p1',
          name: 'Áo khoác nam',
          order_codes_by_phone: { '913284582': 'GUDO12' },
          price: '590000',
          link_tq: 'https://detail.1688.com/offer/123.html',
          shop_name_tq: '广州男装',
        },
      },
      updates,
      stats,
    })
    assert.equal(stats.filled, 1)
    assert.deepEqual(updates, [
      { range: "'Hàng Đặt Mới'!S9", values: [['Áo khoác nam']] },
      { range: "'Hàng Đặt Mới'!T9", values: [['GUDO12']] },
      { range: "'Hàng Đặt Mới'!U9", values: [['590000']] },
      { range: "'Hàng Đặt Mới'!W9", values: [['https://detail.1688.com/offer/123.html']] },
      { range: "'Hàng Đặt Mới'!AB9", values: [['广州男装']] },
    ])

    const clearUpdates: Array<{ range: string; values: string[][] }> = []
    const clearStats = emptyStats()
    applyHangDatMoiRowUpdate({
      tEsc: "'Hàng Đặt Mới'",
      rnum: 9,
      qRaw: 'Cp9999/',
      curS: 'Áo khoác nam',
      curT: 'GUDO12',
      curU: '590000',
      curW: '',
      curAB: '',
      firstPass: false,
      lookupMap: {},
      updates: clearUpdates,
      stats: clearStats,
    })
    assert.equal(clearStats.cleared, 1)
    assert.equal(clearUpdates.length, 5)
  })

  it('never overwrites or clears 1-letter 188 SKUs, only backfills blank/error cells if present in NanoAI', () => {
    const updates: Array<{ range: string; values: string[][] }> = []
    const stats = emptyStats()
    // 1-letter SKU not in NanoAI: MUST NOT clear 188 data
    applyHangDatMoiRowUpdate({
      tEsc: "'Hàng Đặt Mới'",
      rnum: 8,
      qRaw: 'A3239/',
      curS: 'Túi Đeo Chéo',
      curT: 'DH2237',
      curU: '1161000',
      curW: 'https://1688.com/a',
      curAB: 'Shop188',
      firstPass: false,
      lookupMap: {},
      updates,
      stats,
    })
    assert.equal(stats.cleared, 0)
    assert.equal(updates.length, 0)

    // 1-letter SKU blank (188 didn't have it), present in NanoAI: backfills blank cells
    const fillUpdates: Array<{ range: string; values: string[][] }> = []
    const fillStats = emptyStats()
    applyHangDatMoiRowUpdate({
      tEsc: "'Hàng Đặt Mới'",
      rnum: 10,
      qRaw: 'A9999/',
      phoneRaw: '0912 983 498',
      curS: '',
      curT: '',
      curU: '#N/A',
      curW: '',
      curAB: '',
      firstPass: false,
      lookupMap: {
        A9999: {
          sku: 'A9999',
          partner_id: 'p1',
          name: 'Túi NanoAI',
          order_codes_by_phone: { '912983498': 'GUDO99' },
          price: '450000',
          link_tq: 'https://1688.com/b',
          shop_name_tq: 'ShopNano',
        },
      },
      updates: fillUpdates,
      stats: fillStats,
    })
    assert.equal(fillStats.filled, 1)
    assert.equal(fillUpdates.length, 5)
    assert.equal(isBlankOrErrorCell('#VALUE!'), true)
    assert.equal(HANG_DAT_MOI_COL_Q, 'Q')
    assert.equal(HANG_DAT_MOI_COL_S, 'S')
    assert.equal(HANG_DAT_MOI_COL_T, 'T')
    assert.equal(HANG_DAT_MOI_COL_U, 'U')
    assert.equal(HANG_DAT_MOI_COL_W, 'W')
    assert.equal(HANG_DAT_MOI_COL_AB, 'AB')
  })
  it('normalizes phones from sheet column M and order customer_phone', () => {
    assert.equal(normalizeHangDatMoiPhone('913284582'), '913284582')
    assert.equal(normalizeHangDatMoiPhone('0913 284 582'), '913284582')
    assert.equal(normalizeHangDatMoiPhone('+84913284582'), '913284582')
    assert.equal(normalizeHangDatMoiPhone('84-913.284.582'), '913284582')
    assert.equal(normalizeHangDatMoiPhone(''), '')
    assert.equal(normalizeHangDatMoiPhone(null), '')
  })

  it('only fills column T when column M phone matches an order phone', () => {
    const item = {
      sku: 'Cp4928',
      partner_id: 'p1',
      name: 'Áo khoác nam',
      order_codes_by_phone: { '913284582': 'GUDO12' },
      price: '590000',
      link_tq: 'https://1688.com/x',
      shop_name_tq: 'Shop',
    }
    const base = {
      tEsc: "'Hàng Đặt Mới'",
      rnum: 5,
      qRaw: 'Cp4928/L/1',
      curS: '',
      curT: '',
      curU: '',
      curW: '',
      curAB: '',
      lookupMap: { CP4928: item },
    }

    // SĐT không khớp → S/U/W/AB vẫn điền, T không điền
    for (const firstPass of [false, true]) {
      const updates: Array<{ range: string; values: string[][] }> = []
      const stats = emptyStats()
      applyHangDatMoiRowUpdate({ ...base, phoneRaw: '0999999999', firstPass, updates, stats })
      assert.equal(stats.filled, 1)
      assert.equal(updates.some((u) => u.range.endsWith('!T5')), false)
      assert.equal(updates.length, 4)
    }

    // M trống → T không điền, và không xóa giá trị T đang có
    const noPhoneUpdates: Array<{ range: string; values: string[][] }> = []
    applyHangDatMoiRowUpdate({
      ...base,
      curT: 'ZALO',
      firstPass: false,
      updates: noPhoneUpdates,
      stats: emptyStats(),
    })
    assert.equal(noPhoneUpdates.some((u) => u.range.endsWith('!T5')), false)

    // SĐT khớp (khác định dạng) → điền T
    const okUpdates: Array<{ range: string; values: string[][] }> = []
    applyHangDatMoiRowUpdate({
      ...base,
      phoneRaw: '+84 913 284 582',
      firstPass: true,
      updates: okUpdates,
      stats: emptyStats(),
    })
    assert.deepEqual(
      okUpdates.find((u) => u.range.endsWith('!T5')),
      { range: "'Hàng Đặt Mới'!T5", values: [['GUDO12']] }
    )
  })
})
