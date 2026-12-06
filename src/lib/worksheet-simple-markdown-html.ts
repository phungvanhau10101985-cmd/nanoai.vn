/**
 * Markdown tối giản (##, ###, **đậm**, *nghiêng*) → HTML cho phiếu bài tập.
 * Nội dung phiếu do người dùng/LLM viết: phải escape trước khi gắn thẻ,
 * nếu không `<img onerror=…>` trong câu hỏi sẽ chạy JS trong phiên học sinh.
 */
function escapeWorksheetHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function worksheetMarkdownToHtml(md: string): string {
  const lines = String(md ?? '').split(/\n/)
  const out: string[] = []
  for (const raw of lines) {
    const line = escapeWorksheetHtml(raw)
    if (/^### (.+)$/.test(line)) {
      out.push(`<h3 class="text-base font-semibold mt-4 mb-2">${line.replace(/^### (.+)$/, '$1')}</h3>`)
    } else if (/^## (.+)$/.test(line)) {
      out.push(`<h2 class="text-lg font-semibold mt-6 mb-2">${line.replace(/^## (.+)$/, '$1')}</h2>`)
    } else if (line.trim()) {
      const formatted = line
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
      out.push(`<p class="my-1">${formatted}</p>`)
    } else {
      out.push('<br/>')
    }
  }
  return `<div class="space-y-1">${out.join('')}</div>`
}
