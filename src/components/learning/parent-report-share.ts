'use client'

import type { StudentReportRow } from '@/lib/learning/report-metrics'

export function buildParentZaloReportText(input: {
  className: string
  subjectLabel: string
  lessonLabel: string
  student: StudentReportRow
}): string {
  const { className, subjectLabel, lessonLabel, student } = input
  const statusText =
    student.status === 'mastered'
      ? 'Nắm vững kiến thức'
      : student.status === 'needs_support'
        ? 'Cần củng cố thêm'
        : student.status === 'in_progress'
          ? 'Đang ôn dở'
          : 'Chưa ôn bài'

  const strongConcepts = student.conceptMastery
    .filter((c) => c.mastery != null && c.mastery >= 80)
    .map((c) => c.title)
  const weakConcepts = student.conceptMastery
    .filter((c) => c.mastery != null && c.mastery < 70)
    .map((c) => c.title)

  const lines = [
    `BÁO CÁO ÔN TẬP — ${className}${subjectLabel ? ` (${subjectLabel})` : ''}`,
    `Học sinh: ${student.name}`,
    `Nội dung: ${lessonLabel}`,
    `Đánh giá: ${statusText}${student.bestStars > 0 ? ` (${'★'.repeat(student.bestStars)})` : ''}`,
  ]

  if (student.firstTryTotal > 0) {
    lines.push(
      `Đúng ngay lần đầu: ${student.firstTryCorrect}/${student.firstTryTotal} câu (${student.firstTryAccuracy ?? 0}%)`
    )
  }
  if (strongConcepts.length > 0) {
    lines.push(`Phần đã nắm chắc: ${strongConcepts.join(', ')}`)
  }
  if (weakConcepts.length > 0) {
    lines.push(`Phần cần ôn thêm ở nhà: ${weakConcepts.join(', ')}`)
  }
  if (student.rushedFlag) {
    lines.push('Lưu ý: Con có làm hơi vội ở vài câu, phụ huynh nhắc con đọc kỹ trước khi chọn nhé.')
  }
  return lines.join('\n')
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur)
      cur = w
    } else {
      cur = test
    }
  }
  if (cur) lines.push(cur)
  return lines
}

/**
 * Vẽ thẻ ảnh báo cáo PNG sắc nét gửi thẳng qua Zalo cho phụ huynh (Canvas thuần, không cần thư viện ngoài).
 */
export function downloadParentReportCardPng(input: {
  className: string
  subjectLabel: string
  lessonLabel: string
  student: StudentReportRow
}) {
  const { className, subjectLabel, lessonLabel, student } = input
  const width = 840
  const concepts = student.conceptMastery.slice(0, 5)
  const height = 390 + concepts.length * 46
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Nền sáng gọn đẹp
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, width, height)

  // Khung header gradient
  const grad = ctx.createLinearGradient(0, 0, width, 130)
  grad.addColorStop(0, '#0284c7')
  grad.addColorStop(1, '#059669')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, 128)

  ctx.fillStyle = '#e0f2fe'
  ctx.font = '600 16px system-ui, -apple-system, sans-serif'
  ctx.fillText(
    `BÁO CÁO ÔN TẬP · ${className.toUpperCase()}${subjectLabel ? ` · ${subjectLabel.toUpperCase()}` : ''}`,
    36,
    42
  )

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 30px system-ui, -apple-system, sans-serif'
  ctx.fillText(student.name, 36, 82)

  ctx.fillStyle = '#ecfdf5'
  ctx.font = '500 16px system-ui, -apple-system, sans-serif'
  const lessonLines = wrapLines(ctx, lessonLabel, width - 72)
  ctx.fillText(lessonLines[0] ?? lessonLabel, 36, 110)

  // 3 thẻ KPI
  const statusLabel =
    student.status === 'mastered'
      ? 'Nắm vững'
      : student.status === 'needs_support'
        ? 'Cần củng cố'
        : student.status === 'in_progress'
          ? 'Đang ôn dở'
          : 'Chưa ôn'
  const statusColor =
    student.status === 'mastered'
      ? '#059669'
      : student.status === 'needs_support'
        ? '#e11d48'
        : '#d97706'

  const kpis = [
    { label: 'Mức độ nắm bài', value: statusLabel, color: statusColor },
    {
      label: 'Đúng ngay lần đầu',
      value:
        student.firstTryTotal > 0
          ? `${student.firstTryCorrect}/${student.firstTryTotal} (${student.firstTryAccuracy ?? 0}%)`
          : '—',
      color: '#0f172a',
    },
    {
      label: 'Đánh giá sao',
      value: student.bestStars > 0 ? `${'★'.repeat(student.bestStars)}${'☆'.repeat(3 - student.bestStars)}` : 'Chưa xong',
      color: '#d97706',
    },
  ]

  kpis.forEach((k, idx) => {
    const x = 36 + idx * 260
    const y = 152
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(x, y, 244, 84, 14)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#64748b'
    ctx.font = '600 13px system-ui, -apple-system, sans-serif'
    ctx.fillText(k.label, x + 16, y + 28)

    ctx.fillStyle = k.color
    ctx.font = '800 22px system-ui, -apple-system, sans-serif'
    ctx.fillText(k.value, x + 16, y + 62)
  })

  // Danh sách mức nắm từng khái niệm
  ctx.fillStyle = '#0f172a'
  ctx.font = '700 16px system-ui, -apple-system, sans-serif'
  ctx.fillText('Chi tiết theo từng khái niệm trọng tâm:', 36, 274)

  concepts.forEach((c, idx) => {
    const y = 296 + idx * 46
    const score = c.mastery ?? 0
    ctx.fillStyle = '#334155'
    ctx.font = '600 14px system-ui, -apple-system, sans-serif'
    ctx.fillText(c.title.slice(0, 58), 36, y + 14)

    ctx.fillStyle = '#475569'
    ctx.font = '700 14px system-ui, -apple-system, sans-serif'
    ctx.fillText(c.mastery != null ? `${score}%` : 'Chưa làm', width - 96, y + 14)

    ctx.fillStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.roundRect(36, y + 22, width - 72, 10, 5)
    ctx.fill()

    if (score > 0) {
      ctx.fillStyle = score >= 80 ? '#10b981' : score >= 55 ? '#f59e0b' : '#f43f5e'
      ctx.beginPath()
      ctx.roundRect(36, y + 22, Math.max(12, Math.round(((width - 72) * score) / 100)), 10, 5)
      ctx.fill()
    }
  })

  // Footer
  ctx.fillStyle = '#94a3b8'
  ctx.font = '500 12px system-ui, -apple-system, sans-serif'
  ctx.fillText(`NanoAI Education · Ngày xuất ${new Date().toLocaleDateString('vi-VN')}`, 36, height - 22)

  const link = document.createElement('a')
  const safeName = student.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase()
  link.download = `bao-cao-on-tap-${safeName || 'hoc-sinh'}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}
