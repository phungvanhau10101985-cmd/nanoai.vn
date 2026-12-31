import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogFieldsFromExternalProduct } from '@/lib/messaging/partner-inventory-catalog-188'
import {
  isSapoFeedCatalogUrl,
  mapSapoJsonProductToExternalProduct,
  normalizeSapoFeedUrl,
  parseSapoXmlFeedToExternalProducts,
} from '@/lib/messaging/partner-inventory-sapo-feed'

test('isSapoFeedCatalogUrl detects Sapo JSON/XML feeds and excludes 188/vp8/private URLs', () => {
  assert.equal(isSapoFeedCatalogUrl('https://chamchamshop.com/products.json'), true)
  assert.equal(isSapoFeedCatalogUrl('https://chamchamshop.com/collections/all/products.json'), true)
  assert.equal(isSapoFeedCatalogUrl('https://google-feed.sapoapps.vn/api/feed?alias=chamcham-shop'), true)
  assert.equal(isSapoFeedCatalogUrl('https://chamcham-shop.mysapo.net/'), true)
  assert.equal(isSapoFeedCatalogUrl('https://shop.example.com/feed.xml'), true)
  assert.equal(isSapoFeedCatalogUrl('https://shop.example.com/google-shopping.rss'), true)
  assert.equal(isSapoFeedCatalogUrl('https://shop.example.com/atom.atom'), true)
  assert.equal(isSapoFeedCatalogUrl('https://shop.example.com/export?type=google-feed'), true)

  // Excluded REST endpoints & unsafe URLs
  assert.equal(isSapoFeedCatalogUrl('https://188.com.vn/api/v1/products/'), false)
  assert.equal(isSapoFeedCatalogUrl('https://www.188.com.vn/api/v1/products/list/full'), false)
  assert.equal(isSapoFeedCatalogUrl('https://vp8.vn/api/v1/products'), false)
  assert.equal(isSapoFeedCatalogUrl('https://other.example.com/api/v1/products'), false)
  assert.equal(isSapoFeedCatalogUrl('http://chamchamshop.com/products.json'), false)
  assert.equal(isSapoFeedCatalogUrl('https://localhost/products.json'), false)
  assert.equal(isSapoFeedCatalogUrl('https://192.168.1.10/products.json'), false)
  assert.equal(isSapoFeedCatalogUrl('https://10.0.0.5/products.json'), false)
  assert.equal(isSapoFeedCatalogUrl('https://172.16.5.2/products.json'), false)
  assert.equal(isSapoFeedCatalogUrl(''), false)
})

test('normalizeSapoFeedUrl rewrites bare *.mysapo.net root to /products.json', () => {
  const u = normalizeSapoFeedUrl('https://chamcham-shop.mysapo.net/')
  assert.ok(u)
  assert.equal(u.toString(), 'https://chamcham-shop.mysapo.net/products.json')
  assert.equal(normalizeSapoFeedUrl('http://chamcham-shop.mysapo.net/'), null)
})

test('mapSapoJsonProductToExternalProduct maps ChamCham M390 Sapo JSON cleanly and passes catalogFieldsFromExternalProduct', () => {
  const sample = {
    id: 101385062,
    name: 'Mã M390: Áo len dài tay Hengcai Sheep Thu/Đông mới dành cho nữ',
    alias: 'ma-m390-ao-len-dai-tay-hengcai-sheep-thudong-moi-danh-cho-nu',
    vendor: 'nhập khẩu',
    product_type: 'Áo len nữ',
    price: 390000,
    price_min: 390000,
    price_max: 390000,
    available: true,
    featured_image: '//bizweb.dktcdn.net/100/403/511/products/o1cn01qxuimn20omcjqafnu-1089816840.jpg?v=1',
    images: [
      '//bizweb.dktcdn.net/100/403/511/products/o1cn01qxuimn20omcjqafnu-1089816840.jpg?v=1',
      'https://bizweb.dktcdn.net/100/403/511/products/o1cn01hvlvok20omckpputt-1089816840.jpg?v=1',
    ],
    options: [
      { name: 'Chọn màu', position: 1 },
      { name: 'Chọn size', position: 2 },
    ],
    variants: [
      {
        id: 245427124,
        sku: 'm390-1',
        price: 390000,
        options: ['cam', 'S'],
        inventory_quantity: 0,
        featured_image: {
          src: '//bizweb.dktcdn.net/100/403/511/products/cam.jpg',
        },
        available: true,
      },
      {
        id: 245427125,
        sku: 'm390-2',
        price: 390000,
        options: ['cam', 'M'],
        inventory_quantity: 0,
        featured_image: {
          src: '//bizweb.dktcdn.net/100/403/511/products/cam.jpg',
        },
        available: true,
      },
      {
        id: 245427126,
        sku: 'm390-3',
        price: 410000,
        options: ['đỏ', 'S'],
        inventory_quantity: 0,
        featured_image: {
          src: 'https://bizweb.dktcdn.net/100/403/511/products/do.jpg',
        },
        available: true,
      },
    ],
    url: '/ma-m390-ao-len-dai-tay-hengcai-sheep-thudong-moi-danh-cho-nu',
  }

  const mapped = mapSapoJsonProductToExternalProduct(sample, 'https://chamchamshop.com')
  assert.ok(mapped)
  assert.equal(mapped.product_id, '101385062')
  assert.equal(mapped.code, 'm390-1')
  assert.equal(mapped.name, sample.name)
  assert.equal(mapped.price, 390000)
  assert.equal(mapped.available, 100)
  assert.equal(
    mapped.slug,
    'https://chamchamshop.com/ma-m390-ao-len-dai-tay-hengcai-sheep-thudong-moi-danh-cho-nu'
  )
  assert.equal(mapped.main_image, 'https://bizweb.dktcdn.net/100/403/511/products/o1cn01qxuimn20omcjqafnu-1089816840.jpg?v=1')
  assert.deepEqual(mapped.sizes, ['S', 'M'])
  const colors = mapped.colors as Array<{ name: string; img: string; price?: number; sku?: string }>
  assert.equal(colors.length, 2)
  assert.equal(colors[0].name, 'cam')
  assert.equal(colors[0].img, 'https://bizweb.dktcdn.net/100/403/511/products/cam.jpg')
  assert.equal(colors[1].name, 'đỏ')
  assert.equal(colors[1].img, 'https://bizweb.dktcdn.net/100/403/511/products/do.jpg')
  assert.equal(mapped.pro_lower_price, '390000')
  assert.equal(mapped.pro_high_price, '410000')
  assert.deepEqual((mapped.product_info as Record<string, unknown>).variant_skus, [
    'm390-1',
    'm390-2',
    'm390-3',
  ])

  const catalog = catalogFieldsFromExternalProduct(mapped)
  assert.ok(catalog)
  assert.deepEqual(catalog.sizes, ['S', 'M'])
  assert.equal(catalog.colors.length, 2)
  assert.equal(catalog.gallery_urls.length, 4)
  assert.equal(catalog.catalog_json.link_default, mapped.slug)
})

test('parseSapoXmlFeedToExternalProducts handles RSS 2.0 grouping and Atom entries', () => {
  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
    <channel>
      <item>
        <g:id>v1</g:id>
        <g:item_group_id>GRP-100</g:item_group_id>
        <g:title><![CDATA[Váy hoa &amp; nơ]]></g:title>
        <g:description><![CDATA[<p>Chất liệu <b>cotton</b> thoáng mát</p>]]></g:description>
        <g:link>https://chamchamshop.com/vay-hoa</g:link>
        <g:image_link>//bizweb.dktcdn.net/100/vay-den.jpg</g:image_link>
        <g:additional_image_link>https://bizweb.dktcdn.net/100/vay-1.jpg</g:additional_image_link>
        <g:price>500,000 VND</g:price>
        <g:sale_price>390.000 VND</g:sale_price>
        <g:availability>in stock</g:availability>
        <g:brand>Chamcham</g:brand>
        <g:product_type>Váy nữ</g:product_type>
        <g:color>Đen</g:color>
        <g:size>S</g:size>
        <g:mpn>VH-DEN-S</g:mpn>
      </item>
      <item>
        <g:id>v2</g:id>
        <g:item_group_id>GRP-100</g:item_group_id>
        <g:title><![CDATA[Váy hoa &amp; nơ]]></g:title>
        <g:link>https://chamchamshop.com/vay-hoa</g:link>
        <g:image_link>https://bizweb.dktcdn.net/100/vay-trang.jpg</g:image_link>
        <g:price>390000 VND</g:price>
        <g:availability>in stock</g:availability>
        <g:color>Trắng</g:color>
        <g:size>M</g:size>
        <g:mpn>VH-TRANG-M</g:mpn>
      </item>
      <item>
        <g:id>solo-99</g:id>
        <g:title>Túi xách mini</g:title>
        <g:link>/tui-xach-mini</g:link>
        <g:image_link>https://bizweb.dktcdn.net/100/tui.jpg</g:image_link>
        <g:price>250000 VND</g:price>
        <g:availability>out of stock</g:availability>
      </item>
    </channel>
  </rss>`

  const parsedRss = parseSapoXmlFeedToExternalProducts(rssXml, 'https://chamchamshop.com')
  assert.equal(parsedRss.length, 2)

  const grouped = parsedRss[0]
  assert.equal(grouped.product_id, 'GRP-100')
  assert.equal(grouped.code, 'VH-DEN-S')
  assert.equal(grouped.price, 390000)
  assert.equal(grouped.available, 100)
  assert.equal(grouped.name, 'Váy hoa & nơ')
  assert.equal((grouped.product_info as Record<string, unknown>).summary, 'Chất liệu cotton thoáng mát')
  assert.deepEqual(grouped.sizes, ['S', 'M'])
  assert.equal((grouped.colors as Array<unknown>).length, 2)
  assert.equal(grouped.main_image, 'https://bizweb.dktcdn.net/100/vay-den.jpg')
  assert.deepEqual(grouped.images, [
    'https://bizweb.dktcdn.net/100/vay-den.jpg',
    'https://bizweb.dktcdn.net/100/vay-1.jpg',
    'https://bizweb.dktcdn.net/100/vay-trang.jpg',
  ])

  const catalog = catalogFieldsFromExternalProduct(grouped)
  assert.ok(catalog)
  assert.equal(catalog.colors.length, 2)
  assert.deepEqual(catalog.sizes, ['S', 'M'])

  const solo = parsedRss[1]
  assert.equal(solo.product_id, 'solo-99')
  assert.equal(solo.slug, 'https://chamchamshop.com/tui-xach-mini')
  assert.equal(solo.available, 0)

  const atomXml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom" xmlns:g="http://base.google.com/ns/1.0">
    <entry>
      <g:id>atom-1</g:id>
      <title>Áo sơ mi lụa</title>
      <link rel="alternate" href="https://chamchamshop.com/ao-so-mi-lua" />
      <g:image_link>https://bizweb.dktcdn.net/100/somi.jpg</g:image_link>
      <g:price>320000 VND</g:price>
      <g:availability>in stock</g:availability>
      <g:color>Kem</g:color>
      <g:size>L</g:size>
    </entry>
  </feed>`

  const parsedAtom = parseSapoXmlFeedToExternalProducts(atomXml, 'https://chamchamshop.com')
  assert.equal(parsedAtom.length, 1)
  assert.equal(parsedAtom[0].product_id, 'atom-1')
  assert.equal(parsedAtom[0].slug, 'https://chamchamshop.com/ao-so-mi-lua')
  assert.equal(parsedAtom[0].price, 320000)
  assert.deepEqual(parsedAtom[0].sizes, ['L'])
})
