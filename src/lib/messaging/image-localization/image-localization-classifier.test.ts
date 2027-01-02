import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { classifyImage, convertJinWeightText, hasSizeTableContext, localBlocksNeedDraw } from './image-localization-classifier'
import { parseBatchTranslationsJson } from './local-pipeline'
import type { ImageLocOcrBlock } from './image-localization-types'
import { collectInventoryImageRefs, uniqueImageUrls } from './collect-image-refs'
import { normalizeImageUrl } from './image-localization-config'

describe('image localization classifier', () => {
  it('deletes images with urgent promo keywords (荐)', () => {
    const out = classifyImage([{ text: '热荐爆款', bbox: [0, 0, 10, 10] }], [], 'https://example.com/a.jpg')
    assert.equal(out.type, 'delete')
    assert.equal(out.details.detected_keyword, '荐')
  })

  it('keeps images without enough Hanzi', () => {
    const out = classifyImage([{ text: 'SKU 12345', bbox: [0, 0, 10, 10] }], [], 'https://example.com/a.jpg')
    assert.equal(out.type, 'keep')
  })

  it('detects a size table', () => {
    const blocks: ImageLocOcrBlock[] = [
      { text: '尺码表', bbox: [0, 0, 20, 10] },
      { text: '胸围', bbox: [0, 12, 20, 20] },
      { text: 'S', bbox: [22, 12, 30, 20] },
      { text: 'M', bbox: [32, 12, 40, 20] },
      { text: 'L', bbox: [42, 12, 50, 20] },
      { text: '50cm', bbox: [0, 22, 20, 30] },
    ]
    assert.equal(hasSizeTableContext(blocks), true)
  })

  it('converts 斤 to kg', () => {
    assert.equal(convertJinWeightText('约 2 斤'), '约 1 kg')
    assert.equal(convertJinWeightText('1.5斤'), '0.75 kg')
    assert.equal(convertJinWeightText('M 85-105斤'), 'M 42.5-52.5 kg')
    assert.equal(convertJinWeightText('90斤~100斤'), '45~50 kg')
    assert.equal(convertJinWeightText('体重45-50公斤'), '体重45-50公斤')
  })

  it('keeps a product banner local when the only overlap is a model code', () => {
    const out = classifyImage(
      [
        { text: 'YONGCHUANG', bbox: [43, 91, 151, 105] },
        { text: '2W31', bbox: [585, 686, 732, 726] },
        { text: '好阀选永创用心来创造50GBN', bbox: [37, 723, 748, 788] },
      ],
      [],
      'https://example.com/valve.jpg'
    )
    assert.equal(out.type, 'local')
  })

  it('uses overlap against the smaller box like 188', () => {
    const out = classifyImage(
      [
        { text: '显瘦显高', bbox: [0, 0, 120, 60] },
        { text: '轻盈舒适', bbox: [20, 10, 80, 40] },
      ],
      [],
      'https://example.com/shoe.jpg'
    )
    assert.equal(out.type, 'gemini')
    assert.ok(Number(out.details.overlap_ratio) > 0.05)
  })

  it('draws size charts and laundry guides instead of deleting them', () => {
    const size = localBlocksNeedDraw([
      { text: '尺码表', bbox: [0, 0, 40, 12] },
      { text: 'S', bbox: [0, 14, 8, 22] },
      { text: 'M', bbox: [10, 14, 18, 22] },
      { text: 'L', bbox: [20, 14, 28, 22] },
      { text: '50cm', bbox: [0, 24, 20, 32] },
    ])
    assert.equal(size.action, 'draw')
    assert.ok(size.blocks.some((block) => block.text === '尺码表'))
    const laundry = localBlocksNeedDraw([
      { text: '洗涤说明', bbox: [0, 0, 80, 16] },
      { text: '手洗', bbox: [0, 20, 40, 32] },
    ])
    assert.equal(laundry.action, 'draw')
  })

  it('ignores isolated one-Hanzi OCR blocks like 188 translator', () => {
    const local = localBlocksNeedDraw([
      { text: '新款女装', bbox: [0, 0, 80, 20] },
      { text: '荐', bbox: [90, 0, 100, 20] },
    ])
    assert.equal(local.action, 'deleted', 'urgent keywords must still win before one-Hanzi filtering')

    const draw = localBlocksNeedDraw(
      [
        { text: '新款女装', bbox: [0, 0, 80, 20] },
        { text: '春', bbox: [90, 0, 100, 20] },
      ],
    )
    assert.equal(draw.action, 'draw')
    assert.deepEqual(draw.blocks.map((block) => block.text), ['新款女装'])
  })

  it('keeps digit+Hanzi unit tokens (100支) and deletes 1688 buyer notices (购买须知)', () => {
    const unit = localBlocksNeedDraw([{ text: '100支', bbox: [10, 10, 100, 45] }])
    assert.equal(unit.action, 'draw')
    assert.equal(unit.blocks.some((b) => b.text === '100支'), true)

    const notice = localBlocksNeedDraw([{ text: '购买须知 平台补贴 买家承担运费', bbox: [10, 10, 300, 60] }])
    assert.equal(notice.action, 'deleted')
  })

  it('avoids false deletes on foot-size spans, SKUs, and benign product/size phrases', () => {
    const benignCases: ImageLocOcrBlock[][] = [
      [{ text: '220225230235240245250', bbox: [10, 10, 300, 40] }, { text: '尺码对照表', bbox: [10, 50, 120, 80] }],
      [{ text: '货号 K2026-1 羊毛面料', bbox: [0, 0, 160, 30] }],
      [{ text: '高性价比羊毛西服', bbox: [0, 0, 160, 30] }],
      [{ text: '秋冬换季必备外套', bbox: [0, 0, 160, 30] }],
      [{ text: '内衬方便换洗', bbox: [0, 0, 160, 30] }],
      [{ text: '推荐体重 50-60kg 尺码推荐', bbox: [0, 0, 200, 30] }],
      [{ text: 'slick 顺滑面料', bbox: [0, 0, 160, 30] }],
    ]
    for (const blocks of benignCases) {
      assert.notEqual(classifyImage(blocks, [], 'https://example.com/good.jpg').type, 'delete')
    }
    const forbiddenCases: ImageLocOcrBlock[][] = [
      [{ text: '2022年新款上市', bbox: [0, 0, 160, 30] }],
      [{ text: '热荐爆款', bbox: [0, 0, 100, 30] }],
      [{ text: '批发价 99', bbox: [0, 0, 100, 30] }],
      [{ text: 'Click here 抢购', bbox: [0, 0, 120, 30] }],
      [{ text: '购买须知 买家承担运费', bbox: [0, 0, 180, 30] }],
    ]
    for (const blocks of forbiddenCases) {
      assert.equal(classifyImage(blocks, [], 'https://example.com/bad.jpg').type, 'delete')
    }
  })

  it('parses batched DeepSeek JSON translations and sanitizes Celsius and decimal spacing', () => {
    const map = parseBatchTranslationsJson(
      '```json\n{"translations":[{"id":0,"text":"Thiết kế ve nhọn 2, 5%"},{"id":1,"text":"Ủi tối đa 110\u2103 □"}]}\n```',
      2
    )
    assert.ok(map)
    assert.equal(map.get(0), 'Thiết kế ve nhọn 2.5%')
    assert.equal(map.get(1), 'Ủi tối đa 110°C')
  })

  it('erases a return-policy cluster and still translates the other Chinese', () => {
    const blocks: ImageLocOcrBlock[] = [
      { text: '商品信息', bbox: [0, 0, 40, 12] },
      { text: '特殊靴子订制都不退换', bbox: [200, 40, 320, 52] },
      { text: '鞋面材质:漆皮', bbox: [0, 80, 120, 96] },
    ]
    const classified = classifyImage(blocks, [], 'https://example.com/boot.jpg')
    assert.notEqual(classified.type, 'delete')
    const local = localBlocksNeedDraw(blocks)
    assert.equal(local.action, 'draw')
    assert.equal(local.blocks.find((block) => block.bbox[1] === 40)?.text, '')
    assert.equal(local.blocks.some((block) => block.text === '商品信息'), true)
    assert.equal(local.blocks.some((block) => block.text.includes('鞋面材质')), true)
  })

  it('still deletes the image when another block has an urgent keyword', () => {
    const local = localBlocksNeedDraw([
      { text: '都不退换', bbox: [0, 0, 40, 12] },
      { text: '热荐爆款', bbox: [0, 20, 80, 32] },
    ])
    assert.equal(local.action, 'deleted')
  })

  it('erases factory lines and still translates the other Chinese', () => {
    const out = localBlocksNeedDraw([
      { text: '源头工厂', bbox: [10, 20, 90, 40] },
      { text: '不易起球', bbox: [10, 80, 90, 100] },
      { text: '杰仕西服源头工厂', bbox: [10, 120, 140, 140] },
    ])
    assert.equal(out.action, 'draw')
    assert.equal(out.blocks.find((block) => block.bbox[1] === 20)?.text, '')
    assert.equal(out.blocks.find((block) => block.text === '不易起球')?.text, '不易起球')
    assert.equal(out.blocks.find((block) => block.bbox[1] === 120)?.text, '杰仕西服')
  })
})

describe('collect inventory image refs', () => {
  it('collects O/P/Q/T-equivalent URLs and unique-normalizes', () => {
    const refs = collectInventoryImageRefs({
      image_url: '//cdn.example/main.jpg',
      colors_json: [{ name: 'red', img: 'https://cdn.example/color.jpg' }],
      gallery_urls: ['https://cdn.example/g1.jpg', 'https://cdn.example/g1.jpg'],
      detail_image_urls: ['https://cdn.example/d1.jpg'],
      material_detail_image_url: 'https://cdn.example/mat.jpg',
    })
    assert.equal(refs.some((r) => r.bucket === 'main_image'), true)
    assert.equal(refs.some((r) => r.bucket === 'colors'), true)
    assert.equal(refs.some((r) => r.bucket === 'gallery'), true)
    assert.equal(refs.some((r) => r.bucket === 'detail'), true)
    assert.equal(refs.some((r) => r.bucket === 'material'), true)
    const urls = uniqueImageUrls(refs, 80)
    assert.equal(urls.includes(normalizeImageUrl('//cdn.example/main.jpg')), true)
    assert.equal(urls.filter((u) => u === 'https://cdn.example/g1.jpg').length, 1)
  })
})
