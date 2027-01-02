/**
 * Ghép ô chữ OCR thành từng dòng để bảng size còn nguyên hàng: «M | 72 | 97 | 59.5».
 * OCR trả từng ô riêng, đọc rời thì mất nhãn M/L và không biết số nào của size nào.
 */

import { formatKgNumber, jinTextToKg, wearerWeightUnit } from './source-weight'

export type SourceOcrBlock = { text: string; bbox: [number, number, number, number] }

type Cell = { text: string; x0: number; x1: number; y0: number; y1: number }

const CJK_CHAR_RE = /^[\u3400-\u9fff]$/
/** Đầu cột số đo, đứng riêng từng chữ là đúng ý: «宽 | 高 | 厚». */
const DIMENSION_CHAR_RE = /^[长宽高厚深大中小]$/u
const WEARER_RE = /体\s*重|斤数|cân nặng (?:phù hợp|đề xuất|người mặc)|body\s*weight/iu
const HEIGHT_RE = /身\s*高|chiều cao (?:phù hợp|người mặc)|(?:^|[^\p{L}])height/iu
const KG_RE = /公斤|千克|(?:^|[^\p{L}])kgs?(?!\p{L})/iu
const JIN_RE = /斤/u
const NUM_RE = /\d+(?:\.\d+)?/g
/** «重量 1.3»: cân nặng sản phẩm không kèm đơn vị thì không đoán. */
const BARE_PRODUCT_WEIGHT_RE = /(?:净重|毛重|重量)[^\d]{0,6}\d+(?:\.\d+)?\s*(?:左右|约)?\s*$/u

function numbersIn(text: string): number[] {
  return [...text.matchAll(NUM_RE)].map((m) => Number(m[0]))
}

const TABLE_TOKEN_RE = /^(?:\d?x{0,5}[sml]|均码|\d+(?:\.\d+)?(?:[-~]\d+(?:\.\d+)?)?)$/iu

/** Ảnh ghép hay cho «XL 80.5 107» chung một ô: tách lại từng ô, chia chiều ngang theo số ký tự. */
function splitTableTokens(cell: Cell): Cell[] {
  const tokens = cell.text.split(' ')
  if (tokens.length < 2 || !tokens.every((token) => TABLE_TOKEN_RE.test(token))) return [cell]
  const perChar = (cell.x1 - cell.x0) / cell.text.length
  let at = 0
  return tokens.map((token) => {
    const x0 = cell.x0 + at * perChar
    at += token.length + 1
    return { ...cell, text: token, x0, x1: x0 + token.length * perChar }
  })
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0)
const heightOf = (c: Cell) => Math.max(1, c.y1 - c.y0)

/**
 * Trong bảng số, OCR ảnh ghép hay đọc thừa một số «ma» cao gấp rưỡi chữ thật, đè lên ô đúng («777» trên «72»,
 * «品» trên «35»), hoặc một mẩu của ô đúng nằm lệch lên nó («5» trên «85»): bỏ đi. Không có ô đúng bên dưới («3727») thì giá trị thật đã mất: ghi «?», giữ chỗ cho khỏi lệch cột.
 */
function cleanTableNumbers(cells: readonly Cell[]): Cell[] {
  const numbers = cells.filter((c) => /^\d+(?:\.\d+)?$/.test(c.text))
  if (numbers.length < 8) return [...cells]
  const typical = numbers.map(heightOf).sort((x, y) => x - y)[Math.floor(numbers.length / 2)]
  const normal = numbers.filter((c) => heightOf(c) < typical * 1.3)
  return cells.flatMap((cell) => {
    const digits = /^\d{1,4}$/.test(cell.text)
    if (!digits && !/^\D$/u.test(cell.text)) return [cell]
    if (digits && heightOf(cell) < typical * 1.3) {
      const fragment = normal.some(
        (c) =>
          c.text.length > cell.text.length &&
          c.text.includes(cell.text) &&
          overlap(c.x0, c.x1, cell.x0, cell.x1) >= (cell.x1 - cell.x0) * 0.8 &&
          overlap(c.y0, c.y1, cell.y0, cell.y1) > 0
      )
      return fragment ? [] : [cell]
    }
    const column = normal.filter((c) => overlap(c.x0, c.x1, cell.x0, cell.x1) > Math.min(c.x1 - c.x0, cell.x1 - cell.x0) * 0.5)
    if (column.some((c) => overlap(c.y0, c.y1, cell.y0, cell.y1) >= heightOf(c) * 0.5)) return []
    if (!digits || heightOf(cell) < typical * 1.6 || heightOf(cell) > typical * 3) return [cell]
    const middle = (cell.y0 + cell.y1) / 2
    if (!column.some((c) => c.y1 < middle) || !column.some((c) => c.y0 > middle)) return [cell]
    const lost = { ...cell, text: '?', y0: middle - typical / 2, y1: middle + typical / 2 }
    // Sát ngay ô đúng thì hàng đó không thiếu số nào.
    return column.some((c) => overlap(c.y0, c.y1, lost.y0, lost.y1) > -typical * 0.3) ? [] : [lost]
  })
}

function groupRows(blocks: readonly SourceOcrBlock[]): Cell[][] {
  const raw = blocks
    .map((b) => ({
      text: String(b.text || '').replace(/\s+/g, ' ').trim(),
      x0: Math.min(b.bbox[0], b.bbox[2]),
      x1: Math.max(b.bbox[0], b.bbox[2]),
      y0: Math.min(b.bbox[1], b.bbox[3]),
      y1: Math.max(b.bbox[1], b.bbox[3]),
    }))
    .filter((c) => c.text)
  const cells = cleanTableNumbers(raw.flatMap(splitTableTokens))
    .sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1) || a.x0 - b.x0)
  const rows: Cell[][] = []
  for (const cell of cells) {
    const h = Math.max(1, cell.y1 - cell.y0)
    let best: Cell[] | null = null
    for (let i = rows.length - 1; i >= 0 && i >= rows.length - 4; i -= 1) {
      const ref = rows[i][0]
      const refH = Math.max(1, ref.y1 - ref.y0)
      if (Math.max(h, refH) > Math.min(h, refH) * 2.5) continue
      const overlap = Math.min(cell.y1, ref.y1) - Math.max(cell.y0, ref.y0)
      const collides = rows[i].some((c) => Math.min(c.x1, cell.x1) - Math.max(c.x0, cell.x0) > Math.min(c.x1 - c.x0, cell.x1 - cell.x0) * 0.5)
      if (overlap >= Math.min(h, refH) * 0.5 && !collides) {
        best = rows[i]
        break
      }
    }
    if (best) best.push(cell)
    else rows.push([cell])
  }
  for (const row of rows) row.sort((a, b) => a.x0 - b.x0)
  return rows
}

/** «名 | 称 | 手提包»: nhãn bị tách từng chữ thì nối lại. */
function mergeSplitLabels(row: Cell[]): Cell[] {
  const out: Cell[] = []
  let splitLabel = false
  for (const cell of row) {
    const last = out[out.length - 1]
    const single = CJK_CHAR_RE.test(cell.text) && !DIMENSION_CHAR_RE.test(cell.text)
    if (last && single && splitLabel) {
      last.text += cell.text
      last.x1 = cell.x1
      continue
    }
    splitLabel = single
    out.push({ ...cell })
  }
  return out
}

function scaleNumbers(text: string, unit: 'kg' | 'jin'): string {
  return text.replace(NUM_RE, (n) => formatKgNumber(unit === 'jin' ? Number(n) / 2 : Number(n)))
}

function relabelKg(label: string): string {
  return `${label.replace(/[(（/]?\s*(?:市斤|斤数|斤|kgs?|公斤|千克)\s*[)）]?/giu, '').trim() || '体重'}(kg)`
}

type Column = { from: number; to: number; cells: Cell[] }

function columnUnderHeader(rows: Cell[][], rowIndex: number, cellIndex: number): Column {
  const header = rows[rowIndex]
  const cell = header[cellIndex]
  const center = (c: Cell) => (c.x0 + c.x1) / 2
  const from = cellIndex > 0 ? (center(header[cellIndex - 1]) + center(cell)) / 2 : -Infinity
  const to = cellIndex < header.length - 1 ? (center(header[cellIndex + 1]) + center(cell)) / 2 : Infinity
  const cells: Cell[] = []
  let misses = 0
  for (let i = rowIndex + 1; i < rows.length && misses < 2; i += 1) {
    const hit = rows[i].find((c) => center(c) > from && center(c) < to && /\d/.test(c.text) && !/[\u3400-\u9fff]{2,}/.test(c.text))
    if (hit && rows[i].length > 1) cells.push(hit)
    else misses += 1
  }
  return { from, to, cells }
}

/** Hàng hoặc cột cân nặng người mặc: đổi 斤 ra kg, không rõ đơn vị thì bỏ số đi. */
function convertWearerWeights(rows: Cell[][]): void {
  const heights = rows
    .filter((row) => HEIGHT_RE.test(row.map((c) => c.text).join(' ')))
    .flatMap((row) => numbersIn(row.map((c) => c.text).join(' ')))
    .filter((n) => n >= 50 && n <= 210)
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r]
    const at = row.findIndex((c) => WEARER_RE.test(c.text))
    if (at < 0) continue
    const rowText = row.map((c) => c.text).join(' ')
    const label = row[at]
    const ownNumbers = numbersIn(row.slice(at).map((c) => c.text).join(' '))
    if (ownNumbers.length) {
      if (KG_RE.test(rowText)) continue
      // Số đứng liền 斤 thì đổi tại chỗ, không đụng các số khác trong câu.
      if (/\d\s*斤/u.test(rowText)) {
        for (const cell of row) cell.text = jinTextToKg(cell.text)
        continue
      }
      const unit = JIN_RE.test(rowText) ? 'jin' : wearerWeightUnit(ownNumbers, heights)
      if (!unit) {
        row.splice(at)
        continue
      }
      const split = /^(.*?)(\d.*)$/u.exec(label.text)
      label.text = split ? `${relabelKg(split[1])} ${scaleNumbers(split[2], unit)}` : relabelKg(label.text)
      for (const cell of row.slice(at + 1)) cell.text = scaleNumbers(cell.text, unit)
      continue
    }
    const column = columnUnderHeader(rows, r, at)
    if (!column.cells.length || KG_RE.test(label.text)) continue
    const mixed = column.cells.some((c) => KG_RE.test(c.text))
    if (mixed) continue
    const values = column.cells.flatMap((c) => numbersIn(c.text))
    const unit = JIN_RE.test(label.text) || column.cells.some((c) => JIN_RE.test(c.text)) ? 'jin' : wearerWeightUnit(values, heights)
    for (const cell of column.cells) cell.text = unit ? scaleNumbers(cell.text.replace(/市?斤/gu, ''), unit) : '?'
    label.text = unit ? relabelKg(label.text) : `${label.text} (không rõ đơn vị)`
  }
}

/** Dòng chữ của một ảnh, từ trên xuống. Cân nặng đã là kg. */
export function ocrBlocksToSourceRows(blocks: readonly SourceOcrBlock[]): string[] {
  const rows = groupRows(blocks).map(mergeSplitLabels)
  convertWearerWeights(rows)
  return rows
    .map((row) => jinTextToKg(row.map((c) => c.text).join(' | ')).trim())
    .filter((line) => line && !BARE_PRODUCT_WEIGHT_RE.test(line))
}
