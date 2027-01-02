import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isProductWeightName,
  jinTextToKg,
  reliableSkuWeightKg,
  skuWeightSummary,
  supplierWeightText,
  wearerWeightUnit,
} from './source-weight'

test('斤, jin và «cân Trung Quốc» ra kg, 公斤 và kg giữ nguyên', () => {
  assert.equal(jinTextToKg('M【体重建议85-105斤】'), 'M【体重建议42,5-52,5 kg】')
  assert.equal(jinTextToKg('M-90-120 jin'), 'M-45-60 kg')
  assert.equal(jinTextToKg('đề xuất 85–105 cân Trung Quốc'), 'đề xuất 42,5-52,5 kg')
  assert.equal(jinTextToKg('90斤-100斤'), '45-50 kg')
  assert.equal(jinTextToKg('约1.5市斤'), '约0,75 kg')
  assert.equal(jinTextToKg('体重45-50公斤'), '体重45-50公斤')
  assert.equal(jinTextToKg('chịu lực 20kg'), 'chịu lực 20kg')
})

test('cân nặng mã hàng: bỏ số người bán điền cho có', () => {
  assert.equal(reliableSkuWeightKg({ weight_kg: 0, package_cm: null }), null)
  assert.equal(reliableSkuWeightKg({ weight_kg: 0.001, package_cm: null }), null)
  assert.equal(reliableSkuWeightKg({ weight_kg: 1, package_cm: null }), null)
  assert.equal(reliableSkuWeightKg({ weight_kg: 1, package_cm: [35, 13, 36] }), 1)
  assert.equal(reliableSkuWeightKg({ weight_kg: 0.35, package_cm: null }), 0.35)
  assert.equal(reliableSkuWeightKg({ weight_kg: 350, package_cm: null }), null)
})

test('tóm tắt cân nặng các mã hàng ghi rõ tính cả bao bì', () => {
  const sku = (weight_kg: number) => ({ weight_kg, package_cm: null })
  assert.equal(skuWeightSummary([sku(0.92), sku(1.1), sku(0)]), 'khoảng 0,92-1,1 kg, tính cả bao bì')
  assert.equal(skuWeightSummary([sku(0.8)]), 'khoảng 0,8 kg, tính cả bao bì')
  assert.equal(skuWeightSummary([sku(1), sku(0.001)]), null)
})

test('thuộc tính trọng lượng: nhận đơn vị, không rõ thì đối chiếu cân nặng mã hàng', () => {
  assert.equal(supplierWeightText('Trọng lượng', '0.64kg', [0.8]), '0,64 kg')
  assert.equal(supplierWeightText('Trọng lượng', '640g', []), '0,64 kg')
  assert.equal(supplierWeightText('重量', '1.3斤', []), '0,65 kg')
  assert.equal(supplierWeightText('Trọng lượng cả bì', '1.3', [1.3]), '1,3 kg (tính cả bao bì)')
  assert.equal(supplierWeightText('Trọng lượng', '1.3', [0.7]), '0,65 kg')
  assert.equal(supplierWeightText('Trọng lượng', '650', [0.7]), '0,65 kg')
  assert.equal(supplierWeightText('Trọng lượng', '1.3', []), null)
  // Trang dịch 斤 thành kg: hàng không thể nặng gần gấp đôi cả gói.
  assert.equal(supplierWeightText('Trọng lượng', '1.3 kg', [0.7]), '0,65 kg')
  assert.equal(supplierWeightText('Trọng lượng', 'xem ảnh', [0.7]), null)
})

test('định lượng vải và cân nặng người mặc không phải cân nặng sản phẩm', () => {
  assert.equal(isProductWeightName('Trọng lượng'), true)
  assert.equal(isProductWeightName('Trọng lượng cả bì'), true)
  assert.equal(isProductWeightName('毛重'), true)
  assert.equal(isProductWeightName('Định lượng'), false)
  assert.equal(isProductWeightName('Hàm lượng thành phần vải chính'), false)
  assert.equal(isProductWeightName('Cân nặng phù hợp'), false)
  assert.equal(isProductWeightName('适合体重'), false)
})

test('đoán đơn vị cân nặng người mặc theo chiều cao, không chắc thì null', () => {
  assert.equal(wearerWeightUnit([90, 120, 220, 250], [160, 200]), 'jin')
  assert.equal(wearerWeightUnit([45, 60, 110], [160, 200]), 'kg')
  assert.equal(wearerWeightUnit([20, 25], [90, 100]), 'jin')
  assert.equal(wearerWeightUnit([12, 15], [90, 100]), 'kg')
  assert.equal(wearerWeightUnit([80, 100]), 'jin')
  assert.equal(wearerWeightUnit([45, 65]), 'kg')
  assert.equal(wearerWeightUnit([20, 30]), null)
  assert.equal(wearerWeightUnit([]), null)
})
