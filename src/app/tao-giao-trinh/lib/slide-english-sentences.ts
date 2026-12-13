/**
 * Trích xuất câu/cụm tiếng Anh cần đọc và từ tiếng Anh khi bấm trên slide bài giảng.
 * Thuần chuỗi/DOM, không mutate cấu trúc text của slide để giữ nguyên đồng bộ con trỏ.
 */

const VIETNAMESE_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i

const EMBED_MARKER_RE = /\[(?:quiz|image|youtube|geogebra|audio|video|chart|embed):[^\]]*\]/gi

/** Các từ tiếng Việt không dấu phổ biến — tránh bấm nhầm tiếng Việt hoặc tách nhầm tiêu đề. */
const COMMON_UNACCENTED_VI_WORDS = new Set([
  'va', 'la', 'cua', 'cho', 'trong', 'nhu', 'khi', 'ma', 'em', 'co', 'anh', 'chi',
  'ba', 'me', 'con', 'ban', 'toi', 'cau', 'tu', 'bai', 'tap', 'xem', 'lam', 'noi',
  'viet', 'doc', 'nghe', 'hoc', 'lop', 'sau', 'nay', 'kia', 'thi', 'voi', 'mot',
  'hai', 'bon', 'nam', 'bay', 'tam', 'chin', 'muoi', 'khong', 'duoc', 'hay', 'nen',
  'rat', 'nhieu', 'it', 'moi', 'cu', 'lon', 'nho', 'dep', 'xau', 'nhanh', 'cham',
  'dung', 'sai', 'hoi', 'tra', 'loi', 'vi', 'du', 'chu', 'y', 'ghi', 'nho', 'muc',
  'tieu', 'phan', 'tiet', 'tuan', 'ngay', 'thang', 'truoc', 'giua', 'tren', 'duoi',
  'ngoai', 'canh', 'cung', 'nhau', 'hoac', 'nhung', 'neu', 'de', 'roi', 'dang', 'da',
  'se', 'chua', 'vua', 'xong', 'them', 'bot', 'lai', 'di', 've', 'ra', 'vao', 'len',
  'xuong', 'qua', 'sang', 'tai', 'theo', 'bang', 'tuong', 'ung', 'thuong', 'gap',
  'chinh', 'phu', 'sau', 'day', 'kia', 'nao', 'sao', 'dau', 'ai', 'gi',
])

const GRAMMAR_FORMULA_RE =
  /^(?:s|sub|subject|o|obj|v|v1|v2|v3|v-ing|ving|v-ed|ved|adj|adv|n|np|prep|aux|be|do|does|did|have|has|had|will|would|can|could|may|might|must|should|to-v|to v)(?:\s*(?:\+|\/|\(|\)|->|→|=)\s*(?:s|sub|subject|o|obj|v|v1|v2|v3|v-ing|ving|v-ed|ved|adj|adv|n|np|prep|aux|be|do|does|did|have|has|had|will|would|can|could|may|might|must|should|not|to-v|to v|s\/es|es|ed|ing|\.\.\.))+$/i

const HEADING_NOISE_RE =
  /^(?:unit|lesson|part|section|activity|exercise|task|grammar|vocabulary|pronunciation|reading|writing|listening|speaking|warm[\s-]?up|practice|homework|review|summary|example|examples|note|notes|tip|tips|dialogue|conversation)\s*\d*[:.\-–—]?$/i

const SPEAKER_PREFIX_RE =
  /^(?:[A-Z]|Student\s*\d*|Teacher|Boy|Girl|Man|Woman|Interviewer|Guest|Host|Waiter|Customer|Doctor|Patient|Nam|Lan|Minh|Mai|Hoa|Linh|Hung|An|Binh|Tom|Anna|John|Mary|Lisa|Mark|Ben|Kate|Peter|Sarah)\s*:\s*/

function hasVietnameseDiacritic(text: string): boolean {
  return VIETNAMESE_DIACRITIC_RE.test(text)
}

function stripMarkdownNoise(raw: string): string {
  return String(raw || '')
    .replace(EMBED_MARKER_RE, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\/[^/\n]{1,40}\//g, ' ') // bỏ phiên âm IPA /.../
    .replace(/\s+/g, ' ')
    .trim()
}

function stripVietnameseParentheticals(text: string): string {
  return text
    .replace(/\(([^()]{1,220})\)/g, (full, inner: string) => {
      if (hasVietnameseDiacritic(inner)) return ' '
      // Bỏ từ loại (n), (v), (adj), (adv), (prep)...
      if (/^(?:n|v|adj|adv|prep|conj|pron|interj|phr\.?\s*v|idm|pl|sing|u|c)\.?(?:\s*[,/]\s*(?:n|v|adj|adv|prep|conj|pron)\.?)*$/i.test(inner.trim())) {
        return ' '
      }
      return full
    })
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanCandidateSentence(raw: string): string {
  let s = stripVietnameseParentheticals(raw)
    .replace(/^[\-\*•▪▸►]+\s*/, '')
    .replace(/^\d+[.)]\s*/, '')
    .replace(/^[A-Da-d][.)]\s+/, '')
    .replace(SPEAKER_PREFIX_RE, '')
    .replace(/^["“'‘]+|["”'’]+$/g, '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  // Bỏ dấu hai chấm / gạch ngang thừa ở cuối
  s = s.replace(/[:\-–—]+\s*$/, '').trim()
  return s
}

function isSpeakableEnglishCandidate(candidate: string): boolean {
  if (!candidate || candidate.length < 2 || candidate.length > 400) return false
  if (hasVietnameseDiacritic(candidate)) return false
  if (HEADING_NOISE_RE.test(candidate)) return false
  if (GRAMMAR_FORMULA_RE.test(candidate)) return false
  // Cần có ít nhất 1 từ tiếng Anh hợp lệ (>= 2 chữ cái ASCII)
  const words = candidate.match(/[A-Za-z][A-Za-z'-]*/g) || []
  const realWords = words.filter((w) => w.replace(/[^A-Za-z]/g, '').length >= 2)
  if (realWords.length === 0) return false
  // Tránh công thức thuần như "S + V + O" (ít từ tiếng Anh thật, nhiều dấu +/=),
  // nhưng vẫn cho phép câu tiếng Anh môn Toán/Lý/Hóa có chứa biểu thức toán học.
  const lowercaseWords = realWords.filter((w) => /[a-z]{2,}/.test(w))
  if ((candidate.match(/[+=]/g) || []).length >= 2 && lowercaseWords.length < 4) return false
  // Nếu chỉ là chữ viết tắt toàn HOA (S, V, O, THPT...) -> bỏ trừ từ phổ thông như OK/TV/UK/US/IELTS
  if (realWords.length === 1 && /^[A-Z]{2,6}$/.test(realWords[0]) && !/^(?:OK|TV|UK|US|USA|IELTS|TOEIC|CEO|DIY|FAQ)$/.test(realWords[0])) {
    return false
  }
  // Nếu toàn bộ các từ đều nằm trong danh sách tiếng Việt không dấu (ví dụ 2+ từ như "bai tap")
  if (realWords.length >= 2 && realWords.every((w) => COMMON_UNACCENTED_VI_WORDS.has(w.toLowerCase()))) {
    return false
  }
  return true
}

function extractCandidatesFromLine(rawLine: string): string[] {
  const cleanedLine = stripMarkdownNoise(rawLine)
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[\-\*•▪▸►]+\s*/, '')
    .replace(/^\d+[.)]\s*/, '')
    .trim()
  if (!cleanedLine) return []

  const results: string[] = []

  // 1) Nếu dòng có dấu tiếng Việt, ưu tiên trích các câu tiếng Anh nằm trong ngoặc kép "..." hoặc “...”
  if (hasVietnameseDiacritic(cleanedLine)) {
    const quotedRe = /["“]([^"”]{2,360})["”]/g
    let match: RegExpExecArray | null
    while ((match = quotedRe.exec(cleanedLine)) !== null) {
      const cand = cleanCandidateSentence(match[1])
      if (isSpeakableEnglishCandidate(cand)) results.push(cand)
    }
    if (results.length > 0) return results

    // 2) Tách theo dấu phân tách song ngữ (—, –, ->, →, =>, :, - )
    const splitParts = cleanedLine.split(/\s*(?:→|=>|->|—|–|\s-\s|:\s+)\s*/)
    if (splitParts.length >= 2) {
      for (const part of splitParts) {
        const cand = cleanCandidateSentence(part)
        if (isSpeakableEnglishCandidate(cand)) results.push(cand)
      }
      if (results.length > 0) return results
    }

    // 3) Thử bỏ phần giải thích tiếng Việt trong ngoặc đơn (...) xem phần còn lại có phải tiếng Anh không
    const withoutParen = cleanCandidateSentence(cleanedLine)
    if (isSpeakableEnglishCandidate(withoutParen)) {
      results.push(withoutParen)
    }
    return results
  }

  // 4) Dòng không có dấu tiếng Việt: kiểm tra dạng hội thoại ngắn tách bởi " / " hoặc toàn dòng
  const cand = cleanCandidateSentence(cleanedLine)
  if (isSpeakableEnglishCandidate(cand)) {
    results.push(cand)
  }
  return results
}

/**
 * Trích danh sách các câu/cụm tiếng Anh nên có nút nghe từ nội dung markdown của 1 block slide.
 */
export function extractEnglishSpeakableSegments(rawContent: string, maxItems = 12): string[] {
  if (!rawContent || !rawContent.trim()) return []
  const lines = rawContent.split(/\r?\n/)
  const out: string[] = []
  const seen = new Set<string>()

  for (const line of lines) {
    const candidates = extractCandidatesFromLine(line)
    for (const cand of candidates) {
      const key = cand.toLowerCase().replace(/\s+/g, ' ').trim()
      if (!key || seen.has(key)) continue
      seen.add(key)
      out.push(cand)
      if (out.length >= maxItems) return out
    }
  }
  return out
}

/** Chuẩn hóa 1 token khi bấm vào từ tiếng Anh trên slide. */
export function normalizeClickedEnglishWord(rawWord: string, contextSentence = ''): string | null {
  const trimmed = String(rawWord || '')
    .trim()
    .replace(/^['’\-]+|['’\-]+$/g, '')
    .replace(/’/g, "'")
  if (trimmed.length < 2 || trimmed.length > 36) return null
  if (!/^[A-Za-z]+(?:['-][A-Za-z]+)*$/.test(trimmed)) return null
  // Bỏ ký hiệu hình học/tọa độ như Oxy, Oxyz, AB, BC, ABC (giữ các từ viết tắt tiếng Anh thông dụng)
  if (/^Oxy[z]?$/i.test(trimmed)) return null
  if (/^[A-Z]{2,4}$/.test(trimmed) && !/^(?:OK|TV|UK|US|USA|GPS|DNA|RNA|CPU|RAM|LED|PH|DIY|FAQ)$/.test(trimmed)) {
    return null
  }
  const lower = trimmed.toLowerCase()
  if (hasVietnameseDiacritic(contextSentence) && COMMON_UNACCENTED_VI_WORDS.has(lower)) {
    return null
  }
  return trimmed
}

export type EnglishWordPointHit = {
  word: string
  sentence: string
  node: Text
  start: number
  end: number
}

/**
 * Lấy từ tiếng Anh + vị trí chính xác (Text node + start/end) tại tọa độ chuột bằng Caret API.
 * Kiểm tra bounding rect của từ để di chuột vào khoảng trắng cuối dòng không highlight nhầm từ cuối.
 */
export function extractEnglishWordHitAtPoint(
  doc: Document,
  clientX: number,
  clientY: number,
  boundaryEl: HTMLElement
): EnglishWordPointHit | null {
  let node: Node | null = null
  let offset = 0

  const docWithRange = doc as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
  }

  if (typeof docWithRange.caretRangeFromPoint === 'function') {
    const range = docWithRange.caretRangeFromPoint(clientX, clientY)
    if (range) {
      node = range.startContainer
      offset = range.startOffset
    }
  } else if (typeof docWithRange.caretPositionFromPoint === 'function') {
    const pos = docWithRange.caretPositionFromPoint(clientX, clientY)
    if (pos?.offsetNode) {
      node = pos.offsetNode
      offset = pos.offset
    }
  }

  if (!node || node.nodeType !== Node.TEXT_NODE) return null
  if (!boundaryEl.contains(node)) return null

  const textNode = node as Text
  const text = textNode.data || ''
  if (!text) return null

  const pos = Math.max(0, Math.min(text.length - 1, offset >= text.length ? text.length - 1 : offset))
  const isWordChar = (ch: string) => /[A-Za-z'’\-]/.test(ch)
  const isAnyLetter = (ch: string) => /\p{L}/u.test(ch)

  let idx = pos
  if (!isWordChar(text[idx]) && idx > 0 && isWordChar(text[idx - 1])) {
    idx -= 1
  }
  if (!isWordChar(text[idx])) return null

  let start = idx
  let end = idx + 1
  while (start > 0 && isAnyLetter(text[start - 1])) start -= 1
  while (end < text.length && isAnyLetter(text[end])) end += 1
  // Mở rộng thêm cho apostrophe/hyphen nối giữa chữ cái ASCII (don't, well-known)
  while (start > 1 && /['’\-]/.test(text[start - 1]) && /[A-Za-z]/.test(text[start - 2])) {
    start -= 2
    while (start > 0 && isAnyLetter(text[start - 1])) start -= 1
  }
  while (end + 1 < text.length && /['’\-]/.test(text[end]) && /[A-Za-z]/.test(text[end + 1])) {
    end += 2
    while (end < text.length && isAnyLetter(text[end])) end += 1
  }

  // Bỏ dấu nháy/gạch ngang thừa ở 2 đầu range
  while (start < end && /['’\-]/.test(text[start])) start += 1
  while (end > start && /['’\-]/.test(text[end - 1])) end -= 1

  const rawToken = text.slice(start, end)
  // Nếu token dính ký tự tiếng Việt có dấu -> không phải từ tiếng Anh
  if (hasVietnameseDiacritic(rawToken)) return null

  // Kiểm tra con trỏ thực sự nằm trên hộp chữ của từ (tránh vùng trống bên phải dòng ngắn)
  try {
    const wordRange = doc.createRange()
    wordRange.setStart(textNode, start)
    wordRange.setEnd(textNode, end)
    const rects = Array.from(wordRange.getClientRects())
    const pad = 4
    const insideWord = rects.some(
      (r) =>
        r.width > 0 &&
        r.height > 0 &&
        clientX >= r.left - pad &&
        clientX <= r.right + pad &&
        clientY >= r.top - pad &&
        clientY <= r.bottom + pad
    )
    if (!insideWord) return null
  } catch {
    /* ignore */
  }

  const blockEl = textNode.parentElement?.closest('p, li, h1, h2, h3, h4, div')
  const rawSentence = (blockEl?.textContent || text).replace(/\s+/g, ' ').trim().slice(0, 260)
  const word = normalizeClickedEnglishWord(rawToken, rawSentence)
  if (!word) return null

  return { word, sentence: rawSentence, node: textNode, start, end }
}

/**
 * Lấy từ tiếng Anh và câu ngữ cảnh tại tọa độ click bằng Caret API — không sửa DOM slide.
 */
export function extractEnglishWordAtPoint(
  doc: Document,
  clientX: number,
  clientY: number,
  boundaryEl: HTMLElement
): { word: string; sentence: string } | null {
  const hit = extractEnglishWordHitAtPoint(doc, clientX, clientY, boundaryEl)
  if (!hit) return null
  return { word: hit.word, sentence: hit.sentence }
}
