import assert from 'node:assert/strict'
import test from 'node:test'
import { productSourceKey, resolveProductSourceUrl, sourceKeyFromUrl } from './source-url'

test('có mã 1688 hoặc Taobao trong link hoặc mã sản phẩm thì mở được trang nguồn', () => {
  const taobao = 'https://item.taobao.com/item.htm?id=839012345678'
  assert.equal(resolveProductSourceUrl({ link_default: 'https://detail.1688.com/offer/655353817618.html', remarketing_id: 'C7732/XL/1' }), 'https://detail.1688.com/offer/655353817618.html')
  assert.equal(resolveProductSourceUrl({ link_default: 'https://detail.tmall.com/item.htm?id=839012345678&skuId=1' }), taobao)
  assert.equal(resolveProductSourceUrl({ remarketing_id: 'T839012345678' }), taobao)
  assert.equal(resolveProductSourceUrl({ remarketing_id: 'A655353817618a188X99' }), 'https://detail.1688.com/offer/655353817618.html')
})

test('không có mã 1688, Taobao thì không mở trang nguồn nào', () => {
  for (const row of [
    { remarketing_id: 'KHE3400/S/6', link_default: '', product_url: 'https://188.com.vn/products/ao-khoac' },
    { remarketing_id: 'A123', product_url: 'https://shop.vn/a' },
    { remarketing_id: 'SP01', link_default: 'https://shop123.1688.com/page/offerlist.htm' },
    { remarketing_id: 'SP02', link_default: 'https://item.taobao.com/item.htm' },
    { remarketing_id: 'SP03', link_default: 'https://detail.1688.com/offer/abc.html' },
    { remarketing_id: null, link_default: null, product_url: null },
  ]) {
    assert.equal(resolveProductSourceUrl(row), null, JSON.stringify(row))
  }
})

test('đọc mã nguồn từ link Vipomall, PandaMall', () => {
  assert.equal(sourceKeyFromUrl('https://vipomall.vn/san-pham/692229348549?platform_type=10'), 'A692229348549')
  assert.equal(sourceKeyFromUrl('https://vipomall.vn/san-pham/839012345678?platform_type=21'), 'T839012345678')
  assert.equal(sourceKeyFromUrl('https://pandamall.vn/1688/detail/692229348549'), 'A692229348549')
  assert.equal(sourceKeyFromUrl('https://pandamall.vn/taobao/detail/839012345678'), 'T839012345678')
  assert.equal(productSourceKey({ link_default: 'https://detail.1688.com/offer/655353817618.html', remarketing_id: 'A999999999999' }), 'A655353817618')
})
