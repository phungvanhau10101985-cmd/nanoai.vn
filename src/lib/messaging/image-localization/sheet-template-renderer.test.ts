import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import sharp from 'sharp'
import {
  detectIndexBarActiveIndices,
  measureVividPhotoRatio,
  renderSheetTemplateBuffer,
  renderSheetTemplateSvg,
  sanitizeAndValidateSheetDoc,
  templateSheetKinds,
  type SheetTemplateDoc,
} from './sheet-template-renderer'
import type { ImageLocOcrBlock } from './image-localization-types'

async function makeSyntheticIndexBars(scale: number): Promise<{ bytes: Buffer; blocks: ImageLocOcrBlock[] }> {
  const w = Math.round(750 * scale)
  const h = Math.round(500 * scale)
  const specs: Array<[string, string[], number, number, number]> = [
    ['厚度指数', ['偏薄', '适中', '偏厚'], 0, 40, 120],
    ['长度指数', ['短款', '常规', '长款'], 1, 400, 120],
    ['弹力指数', ['无弹', '微弹', '超弹'], 2, 40, 280],
    ['柔软指数', ['偏硬', '适中', '柔软'], 1, 400, 280],
  ]
  const blocks: ImageLocOcrBlock[] = []
  const svgParts: string[] = []
  for (const [key, opts, activeIdx, bx0, by0] of specs) {
    const lx1 = Math.round(bx0 * scale)
    const ly1 = Math.round(by0 * scale)
    const lx2 = Math.round((bx0 + 75) * scale)
    const ly2 = Math.round((by0 + 24) * scale)
    blocks.push({ text: key, bbox: [lx1, ly1, lx2, ly2] })

    const barX1 = Math.round((bx0 + 95) * scale)
    const barX2 = Math.round((bx0 + 305) * scale)
    const barY = Math.round((by0 + 16) * scale)
    const sw = Math.max(2, Math.round(2 * scale))
    svgParts.push(`<line x1="${barX1}" y1="${barY}" x2="${barX2}" y2="${barY}" stroke="#a0a0a0" stroke-width="${sw}"/>`)

    const seg = (barX2 - barX1) / 3
    const tx = Math.round(barX1 + seg * activeIdx + seg * 0.5)
    const triH = Math.max(6, Math.round(10 * scale))
    const triW = Math.max(5, Math.round(8 * scale))
    svgParts.push(
      `<polygon points="${tx},${barY - 2} ${tx - triW},${barY - 2 - triH} ${tx + triW},${barY - 2 - triH}" fill="#1e1e1e"/>`
    )

    const optY1 = Math.round((by0 + 26) * scale)
    const optY2 = Math.round((by0 + 46) * scale)
    opts.forEach((tok, oi) => {
      const ox1 = Math.round(barX1 + seg * oi + 4 * scale)
      const ox2 = Math.round(barX1 + seg * (oi + 1) - 4 * scale)
      blocks.push({ text: tok, bbox: [ox1, optY1, ox2, optY2] })
    })
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#ffffff"/>${svgParts.join('')}</svg>`
  const bytes = await sharp(Buffer.from(svg)).png().toBuffer()
  return { bytes, blocks }
}

describe('sheet template vector renderer', () => {
  it('detects active index bar triangles across resolutions without column bleed', async () => {
    for (const scale of [1, 2]) {
      const { bytes, blocks } = await makeSyntheticIndexBars(scale)
      const detected = await detectIndexBarActiveIndices(bytes, blocks)
      assert.deepEqual(detected, {
        厚度指数: 0,
        长度指数: 1,
        弹力指数: 2,
        柔软指数: 1,
      })
    }
  })

  it('rejects residual Hanzi and missing cm measurements', () => {
    const ocr: ImageLocOcrBlock[] = [{ text: '衣长 72cm', bbox: [0, 0, 80, 20] }]
    const badHanzi = sanitizeAndValidateSheetDoc(
      { title: 'BẢNG SIZE 尺码', specs: [{ label: 'Dài áo', value: '72cm' }] },
      ocr
    )
    assert.equal(badHanzi.doc, null)
    assert.ok(badHanzi.errors.some((e) => e.includes('chữ Hán')))

    const badCm = sanitizeAndValidateSheetDoc(
      { title: 'BẢNG SIZE', specs: [{ label: 'Dài áo', value: '70cm' }] },
      ocr
    )
    assert.equal(badCm.doc, null)
    assert.ok(badCm.errors.some((e) => e.includes('72')))
  })

  it('converts jin to kg, dedupes care notes, and applies CV bar overrides with label fallback', () => {
    const res = sanitizeAndValidateSheetDoc(
      {
        title: 'THÔNG TIN SẢN PHẨM',
        specs: [
          { label: 'Chất liệu:', value: '97, 5% Len □ + 2, 5% Lycra' },
          { label: 'Cân nặng gợi ý', value: '100-120斤 (mẫu 94斤)' },
        ],
        laundry_icons: [
          { icon: 'no_bleach', label: 'Không tẩy trắng' },
          { icon: 'no_bleach', label: 'Không tẩy trắng' },
          { icon: 'iron_110', label: 'Nhiệt độ đế bàn là tối đa 110\u2103' },
          { icon: 'dry_clean', label: 'Giặt khô chuyên nghiệp' },
        ],
        care_notes: [
          'Không tẩy trắng',
          'Hướng dẫn giặt ủi',
          'Không ngâm lâu trong nước xà phòng.',
          'Không ngâm lâu trong nước xà phòng.',
          'Sai số đo tay 1-3cm',
        ],
        index_bars: [
          { label: 'Độ dày', source_key: '', options: ['Mỏng', 'Vừa phải', 'Dày'], active_index: 0 },
          { label: 'Độ mềm', source_key: '柔软指数', options: ['Cứng', 'Vừa', 'Mềm mại'], active_index: 0 },
        ],
        footer_note: 'Sai số đo tay 1-3cm',
      },
      [{ text: '衣长 1-3cm', bbox: [0, 0, 50, 20] }],
      { 厚度指数: 1, 柔软指数: 2 },
      'vi'
    )
    assert.deepEqual(res.errors, [])
    assert.ok(res.doc)
    assert.equal(res.doc.specs[0].value, '97.5% Len + 2.5% Lycra')
    assert.equal(res.doc.specs[1].value, '50-60kg (mẫu 47kg)')
    assert.equal(res.doc.laundry_icons.length, 3)
    assert.equal(res.doc.laundry_icons[1].label, 'Nhiệt độ đế bàn là tối đa 110°C')
    assert.deepEqual(res.doc.care_notes, ['Không ngâm lâu trong nước xà phòng.'])
    assert.equal(res.doc.index_bars[0].active_index, 1)
    assert.equal(res.doc.index_bars[1].active_index, 2)
  })

  it('guards against single-word laundry product photos and measures vivid photo ratio', async () => {
    assert.deepEqual(templateSheetKinds([{ text: '可机洗', bbox: [10, 10, 80, 30] }]), [])

    const vivid = await sharp({
      create: { width: 300, height: 300, channels: 3, background: { r: 210, g: 80, b: 30 } },
    })
      .png()
      .toBuffer()
    assert.ok((await measureVividPhotoRatio(vivid)) > 0.9)

    const whiteSheet = await sharp({
      create: { width: 300, height: 300, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .png()
      .toBuffer()
    assert.equal(await measureVividPhotoRatio(whiteSheet), 0)
  })

  it('renders a full sheet to 1000px crisp JPEG with dynamic spec width and multi-row icons', async () => {
    const doc: SheetTemplateDoc = {
      title: 'BẢNG SIZE & HƯỚNG DẪN GIẶT ỦI',
      subtitle: 'Đơn vị: cm (sai số 1-2cm)',
      specs: [
        { label: 'Định lượng vải siêu dài', value: '520g/m vải len pha cao cấp chống nhăn' },
        { label: 'Chất liệu', value: '70% Len + 27.5% Polyester + 2.5% Lycra' },
      ],
      size_table: {
        headers: ['Size', '46\n165/88A', '48\n170/92A', '50\n175/96A', '52\n180/100A', '54\n185/104A', '56\n190/108A'],
        rows: [
          ['Vai', '43', '44', '45.5', '47', '48.5', '50'],
          ['Ngực', '94', '98', '102', '106', '110', '114'],
        ],
      },
      laundry_icons: [
        { icon: 'no_wash', label: 'Không giặt nước' },
        { icon: 'no_bleach', label: 'Không tẩy' },
        { icon: 'no_tumble_dry', label: 'Không sấy máy' },
        { icon: 'hang_dry', label: 'Treo nơi mát' },
        { icon: 'no_sun', label: 'Tránh nắng gắt' },
        { icon: 'steam_iron', label: 'Ủi hơi nước' },
        { icon: 'dry_clean', label: 'Giặt khô' },
      ],
      care_notes: ['Nên giặt khô định kỳ để giữ phom áo chuẩn.'],
      index_bars: [
        { label: 'Độ dày', options: ['Mỏng', 'Vừa phải', 'Dày'], active_index: 1 },
        { label: 'Độ co giãn', options: ['Không co giãn', 'Co giãn nhẹ', 'Co giãn nhiều'], active_index: 1 },
      ],
      footer_note: 'Thông số đo thực tế có thể chênh lệch 1-2cm tùy phương pháp đo thủ công.',
    }
    const svg = renderSheetTemplateSvg(doc, 'vi')
    assert.ok(svg.includes('BẢNG SIZE &amp; HƯỚNG DẪN GIẶT ỦI'))
    assert.ok(svg.includes('Giặt khô'))
    const jpeg = await renderSheetTemplateBuffer(doc, 'vi')
    const meta = await sharp(jpeg).metadata()
    assert.equal(meta.width, 1000)
    assert.ok((meta.height || 0) >= 560)
  })
})
