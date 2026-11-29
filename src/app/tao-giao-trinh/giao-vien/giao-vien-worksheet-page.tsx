'use client'

import { readWebLocaleFromDocumentCookie } from '@/lib/i18n/read-web-locale-cookie'

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { useSearchParams, useParams } from 'next/navigation'
import { RotateCcw, LayoutGrid, Square, Sparkles, Edit3, Plus, Save, FileText, FileEdit, History, Maximize2, MonitorPlay, X, ClipboardList, Flag, Presentation, MoreVertical, Trash2, Eye, EyeOff, Keyboard, KeyboardOff, Pause, Play, Target, ChevronLeft, ChevronRight, Tv } from 'lucide-react'
import { cn } from '@/lib/utils'
import { canSplitBlockAtQuiz, splitContentWithEmbeds, splitBlockContentAtQuizBoundary, parseQuizData, parseContentEmbeds, ContentEmbed, type EmbedType } from '../components/content-embed'
import { AnswerScanLaunch, scanQuestionsFromSlide } from '@/components/lop/answer-scan-launch'
import { openDetachedTeacherSlideWindow } from '@/lib/tao-giao-trinh/teacher-slide-window'
import { parseContentToBlocks } from '../lib/curriculum-to-slides'
import { parseWorksheetToSlides, questionsToSlides, examReviewQuestionsToSlides, type ExamReviewQuestionInput } from '@/lib/worksheet-to-slides'
import { latexToReadable } from '../lib/latex-to-readable'
import { buildSpatialGeoGebraUrl } from '../lib/geogebra-spatial'
import { SlideProposalDialog } from '../components/slide-proposal-dialog'
import { SlideProposalVote } from '../components/slide-proposal-vote'
import { PersonalHistorySheet } from '../components/personal-history-sheet'
import { SlideEditHistorySheet } from '../components/slide-edit-history-sheet'
import { PresentationControlBar } from '../components/presentation-control-bar'
import { TeacherPhoneAutoPlayPicker } from '../components/teacher-phone-autoplay-picker'
import { TeacherPhoneSandTimerPicker } from '../components/teacher-phone-sand-timer-picker'
import { TeacherPhoneRemoteDialog } from '../components/teacher-phone-remote-dialog'
import { StudentDisplayShareDialog, TeacherWorkspaceNotice, FullSlideToggleButton } from '../components/teacher-workspace-notice'
import { ExpandedImageNav, ExpandedImageStage, expandedGalleryImageUrl, useExpandedImageSwipe } from '../components/expanded-image-nav'
import { TeacherWhiteboardCanvas, type WhiteboardLivePointer } from '../components/teacher-whiteboard-canvas'
import { clientPointForWhiteboardPointer, isWhiteboardWireType } from '../lib/teacher-whiteboard'
import {
  asBoolRecord,
  asNumberRecord,
  isReviewTypingHeartbeat,
  mergeReviewTypingReveal,
  useReviewSlidePhoneBoard,
} from './use-review-slide-phone-board'
import { WorksheetTeacherReviewGate } from './worksheet-teacher-review-gate'
import { WorksheetAnswerTypedBody } from '../components/worksheet-answer-typed-body'
import { POINTER_PROSE_ROOT_ATTR, SLIDE_SYNC_MARKDOWN_CLASS } from '../components/slide-sync-markdown-classes'
import { bindLatestPointerFrame, VirtualMouseOverlay, type VirtualMouseController } from '../components/virtual-mouse-overlay'
import { AnswerTypingPositionPopover } from '../components/answer-typing-position-popover'
import {
  distributeGlobalRevealAcrossSlide,
  findFirstSequentialSolutionBlockIndex,
  globalRevealedSegmentsOnSlide,
  slideSolutionSegmentsGlobalTotal,
  typableSolutionBlockIndices,
  worksheetAnswerSegmentCount,
} from '@/app/tao-giao-trinh/lib/worksheet-answer-segments'
import { getOrCreatePresentationSyncId, getPresentationBroadcastChannelName } from '../lib/presentation-broadcast'
import { getStudentSlideWindowConfig, isPathMatchingStudentSlideKind, moveWindowToExternalScreen, shareStudentWindowOnExternalDisplay, studentSlideUrlWithSync } from '../lib/student-slide-window'
import { TEACHER_SLIDE_WINDOW_TARGET_NAME } from '@/lib/tao-giao-trinh/teacher-slide-window'
import { QuizPopupDialog } from '../components/quiz-popup-dialog'
import { getSlideProposalsForCurriculum, resetPersonalToOriginal, saveSlidesToCurriculum, saveUserCustomizedSlides, saveWorksheetContent } from '../actions'
import { parseWorksheetIntoBlocks, replaceBlockInMarkdown } from '../lib/worksheet-parse-questions'
import { resolveWorksheetEditBlockGlobalIndex } from '../lib/worksheet-slide-to-block-index'
import { toEditableBlockContent } from '../lib/worksheet-editable-block-content'
import { WorksheetEditSectionPopup } from '../components/worksheet-edit-section-popup'
import { CURRICULUM_UI_CREDITS, formatCurriculumCredits } from '../lib/curriculum-credit-costs'
import { coalesceEssayParts, formatEssayEditText, getEssayProblem, getEssaySolution, getThinkingGuide, normalizeSolutionToStr } from '../lib/worksheet-content-json'
import { useToast } from '@/hooks/use-toast'
import { Toaster } from '@/components/ui/toaster'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { detectAppleSlideDevice, useAppleSlideShell } from '../lib/apple-slide-shell'

type VisualCell = { visualEmbed?: string; imageUrl?: string }
type SlideItem = {
  title: string
  blocks?: Array<{ header?: string; content?: string }>
  teacherNotes?: string
  content?: string
  imageUrl?: string
  visualEmbed?: string
  visualLayout?: 1 | 2 | 4
  visualCells?: VisualCell[]
  visualInput1?: string
  visualInput2?: string
  visualInput3?: string
  visualInput4?: string
}

const DARK_GRADIENTS = [
  'linear-gradient(160deg, #1e3a5f 0%, #0f172a 50%)',
  'linear-gradient(160deg, #312e81 0%, #1e1b4b 50%)',
  'linear-gradient(160deg, #1e3a5f 0%, #0f172a 50%)',
  'linear-gradient(160deg, #1e3a5f 0%, #0c4a6e 50%)',
]
const QUIZ_DIFFICULTIES = ['easy', 'medium', 'hard'] as const

function objectPositionFractions(value: string): { x: number; y: number } {
  const parts = value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const first = parts[0] || 'center'
  const second = parts[1]
  const axis = (token: string): number => {
    if (token === 'left' || token === 'top') return 0
    if (token === 'right' || token === 'bottom') return 1
    if (token === 'center') return 0.5
    if (token.endsWith('%')) {
      const n = Number.parseFloat(token)
      return Number.isFinite(n) ? Math.min(1, Math.max(0, n / 100)) : 0.5
    }
    return 0.5
  }
  if (!second) {
    if (first === 'top' || first === 'bottom') return { x: 0.5, y: axis(first) }
    if (first === 'left' || first === 'right') return { x: axis(first), y: 0.5 }
    return { x: axis(first), y: 0.5 }
  }
  return { x: axis(first), y: axis(second) }
}

/** Vùng bitmap thực sự nhìn thấy. object-contain căn giữa và object-bottom dùng cùng một hệ tọa độ. */
function getVisibleImageBounds(img: HTMLImageElement): { left: number; top: number; width: number; height: number } {
  const rect = img.getBoundingClientRect()
  const nw = img.naturalWidth || rect.width
  const nh = img.naturalHeight || rect.height
  if (nw <= 0 || nh <= 0 || rect.width <= 0 || rect.height <= 0) {
    return { left: rect.left, top: rect.top, width: Math.max(0, rect.width), height: Math.max(0, rect.height) }
  }
  let fit = 'contain'
  let pos = '50% 50%'
  try {
    const style = window.getComputedStyle(img)
    fit = style.objectFit || 'contain'
    pos = style.objectPosition || '50% 50%'
  } catch { /* ignore */ }
  if (fit === 'fill') return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
  const scale = fit === 'cover'
    ? Math.max(rect.width / nw, rect.height / nh)
    : Math.min(rect.width / nw, rect.height / nh)
  const dw = nw * scale
  const dh = nh * scale
  const frac = objectPositionFractions(pos)
  return {
    left: rect.left + (rect.width - dw) * frac.x,
    top: rect.top + (rect.height - dh) * frac.y,
    width: dw,
    height: dh,
  }
}

function getSlideVisualInputs(slide: SlideItem): string[] {
  return [slide.visualInput1, slide.visualInput2, slide.visualInput3, slide.visualInput4]
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
}

function buildVisualMarkerFromRawInput(rawInput: string, domainConstraint?: string | null): string | null {
  const raw = String(rawInput || '').trim()
  if (!raw) return null

  const markerMatch = raw.match(/^\[(geogebra|desmos|youtube|phet|maps|image|audio|quiz|code|latex|plot):\s*([^\]]+)\]$/i)
  if (markerMatch?.[1] && markerMatch?.[2]) return `[${markerMatch[1].toLowerCase()}:${markerMatch[2].trim()}]`

  const mdImage = raw.match(/!\[[^\]]*\]\((https?:\/\/[^\s)]+|data:image\/[^\s)]+)\)/i)?.[1]
  const url = mdImage || raw.match(/(https?:\/\/[^\s]+|data:image\/[^\s]+)/i)?.[1]
  if (url) {
    const u = url.trim()
    if (/geogebra\.org/i.test(u)) return `[geogebra:${u}]`
    if (/desmos\.com/i.test(u)) return `[desmos:${u}]`
    if (/(youtube\.com|youtu\.be)/i.test(u)) return `[youtube:${u}]`
    if (/phet\.colorado\.edu/i.test(u)) return `[phet:${u}]`
    if (/\.(mp3|wav|ogg|m4a)(\?.*)?$/i.test(u)) return `[audio:${u}]`
    if (/^data:image\//i.test(u) || /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(u)) return `[image:${u}]`
    if (/(google\.[^/]+\/maps|goo\.gl\/maps)/i.test(u)) return `[maps:${u}]`
    return `[maps:${u}]`
  }

  const spatialUrl = buildSpatialGeoGebraUrl(raw)
  if (spatialUrl) return `[geogebra:${spatialUrl}]`

  const items = extractMultiplePlotExpressions(raw)
  if (items.length === 0) return null
  if (items.length === 1) return `[geogebra:${buildGeoGebraUrl(items[0].expr, items[0].domain ?? domainConstraint)}]`
  return `[geogebra:${buildGeoGebraUrlMultiple(items, domainConstraint)}]`
}

/** Tách nhiều hàm + điều kiện. Sau dấu phẩy, nếu không phải hàm số thì là điều kiện của hàm đứng trước. VD: "y=x^2, x>=0, y=2x, x>0" */
function extractMultiplePlotExpressions(raw: string): Array<{ expr: string; domain: string | null }> {
  const parts = String(raw || '').split(',').map((p) => p.trim()).filter(Boolean)
  const result: Array<{ expr: string; domain: string | null }> = []
  const domainRe = /^[xXtT]\s*(>=|<=|>|<|≥|≤)\s*-?\d+(?:[.,]\d+)?$/i
  for (const part of parts) {
    const compact = part.replace(/\s+/g, '').replace(/≥/g, '>=').replace(/≤/g, '<=')
    if (domainRe.test(compact)) {
      if (result.length > 0) result[result.length - 1].domain = compact
      continue
    }
    const expr = normalizePlotExprCandidate(part)
    if (expr) result.push({ expr, domain: null })
  }
  return result
}

function buildGeoGebraUrlMultiple(items: Array<{ expr: string; domain: string | null }>, fallbackDomain?: string | null): string {
  const names = ['f', 'g', 'h', 'i', 'j', 'k']
  const cmds = items.slice(0, names.length).map((item, i) => {
    const normalized = item.expr.replace(/\s+/g, '').replace(/\|([^|]+)\|/g, 'abs($1)')
    const domain = item.domain ?? (i === 0 ? fallbackDomain : null)
    const rhs = domain ? `If(${domain},${normalized})` : normalized
    return `${names[i]}(x)=${rhs}`
  })
  const command = cmds.join(';')
  return `https://www.geogebra.org/calculator?command=${encodeURIComponent(command)}`
}

function getVisualCellsFromInputs(slide: SlideItem): { layout: 1 | 2 | 4; cells: VisualCell[] } | null {
  const inputs = getSlideVisualInputs(slide)
  if (inputs.length === 0) return null
  // Với dữ liệu nhập tay ở 4 ô, chỉ lấy miền xác định từ chính các ô này
  // để tránh nội dung mô tả trong slide làm "lọc miền" sai khi vẽ realtime.
  const domainConstraint = parseDomainConstraintFromSource(inputs.join('\n'))
  const parsedCells = inputs.map((raw) => {
    const marker = buildVisualMarkerFromRawInput(raw, domainConstraint)
    return marker ? ({ visualEmbed: marker } as VisualCell) : ({} as VisualCell)
  })
  const layout: 1 | 2 | 4 = inputs.length >= 3 ? 4 : inputs.length === 2 ? 2 : 1
  const numCells = layout === 1 ? 1 : layout === 2 ? 2 : 4
  const cells = [...parsedCells.slice(0, numCells)]
  while (cells.length < numCells) cells.push({})
  return { layout, cells }
}

function extractPlotExpressionFromSlide(slide: SlideItem): string | null {
  const source = `${slide.title}\n${slide.content ?? ''}\n${(slide.blocks ?? []).map((b) => `${b.header ?? ''}\n${b.content ?? ''}`).join('\n')}\n${getSlideVisualInputs(slide).join('\n')}`
  const candidates: string[] = []
  const pushMatches = (re: RegExp) => {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(source)) !== null) {
      const part = String(m?.[1] ?? '').trim()
      if (part) candidates.push(part)
      if (!re.global) break
    }
  }

  // Ưu tiên dạng hàm đầy đủ như s(t)=..., f(x)=...
  pushMatches(/\b[a-zA-Z]\s*\(\s*[xt]\s*\)\s*=\s*([^\n]{2,180})/gi)
  pushMatches(/y\s*=\s*f\s*\(\s*[xt]\s*\)\s*=\s*([^\n]{2,180})/gi)
  pushMatches(/y\s*=\s*([^\n]{2,180})/gi)

  const scored = candidates
    .map((raw) => normalizePlotExprCandidate(raw))
    .filter((v): v is string => !!v)
    .map((expr) => {
      let score = Math.min(expr.length, 80)
      if (/[+\-*/]/.test(expr)) score += 20
      if (/\^/.test(expr)) score += 14
      if (/\d/.test(expr)) score += 8
      if (/\(/.test(expr)) score += 4
      return { expr, score }
    })
    .sort((a, b) => b.score - a.score)

  return scored[0]?.expr ?? null
}

function normalizePlotExprCandidate(raw: string): string | null {
  const rawTrim = String(raw || '').trim()
  // Chỉ cho phép parse khi input có dạng công thức rõ ràng:
  // - y=..., f(x)=..., s(t)=...
  // - hoặc bắt đầu trực tiếp bằng ký hiệu toán (x, t, số, (, |, +, -)
  if (!/^(?:y\s*=|[a-zA-Z]\s*\(\s*[xt]\s*\)\s*=|[xXtT0-9(|+\-])/i.test(rawTrim)) return null

  let s = String(raw || '')
    .replace(/^\s*y\s*=\s*f\s*\(\s*[xt]\s*\)\s*=\s*/i, '')
    .replace(/^\s*(?:y|[a-zA-Z]\s*\(\s*[xt]\s*\))\s*=\s*/i, '')
    // Bỏ miền xác định gắn cuối biểu thức, ví dụ: (t >= 0), (x ≤ 2)
    .replace(/\(\s*[xXtT]\s*(?:>=|<=|>|<|≥|≤)\s*[-+]?\d+(?:[.,]\d+)?\s*\)\s*$/u, '')
    .replace(/\(\s*(hình|hinh|figure|fig)\b[^)]*\)/gi, '')
    .replace(/\.\s*[A-Za-z\u00C0-\u024F].*$/u, '')
    // Cắt phần mô tả tiếng Việt/Anh ở cuối (tránh "trên" -> t bị nhận thành biến),
    // nhưng KHÔNG cắt các biểu thức ngắn kiểu "- x".
    .replace(/\s+[a-zA-Z\u00C0-\u024F]{2,}[a-zA-Z0-9\u00C0-\u024F\s,;:.\-()]*$/u, '')
    // Giữ số thập phân dạng Việt: 24,5 -> 24.5
    .replace(/(\d)\s*,\s*(\d)/g, '$1.$2')
    // Chỉ cắt mô tả theo dấu câu không ảnh hưởng số thập phân
    .replace(/[;!?].*$/, '')
    .replace(/[∣｜❘│┃¦]/g, '|')
    .replace(/−/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '')
    .replace(/х/gi, 'x')
  const superscriptMap: Record<string, string> = {
    '⁰': '0',
    '¹': '1',
    '²': '2',
    '³': '3',
    '⁴': '4',
    '⁵': '5',
    '⁶': '6',
    '⁷': '7',
    '⁸': '8',
    '⁹': '9',
  }
  for (const [k, v] of Object.entries(superscriptMap)) {
    s = s.replace(new RegExp(k, 'g'), `^${v}`)
  }
  const leadingMath = s.match(/^[0-9A-Za-z+\-*/^().|√π]+/)?.[0] ?? ''
  s = leadingMath.toLowerCase().replace(/(?<![a-z])t(?![a-z])/g, 'x')
  while (/[+\-*/^.(]$/.test(s)) s = s.slice(0, -1)
  if (!/[xX]/.test(s)) return null
  if (!/^[0-9xX+\-*/^().|√πa-zA-Z]+$/.test(s)) return null
  return s
}

function parseDomainConstraintFromSource(rawSource: string): string | null {
  const source = String(rawSource || '')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, ' ')

  const explicit = source.match(/(?:^|[\s,(])([xXtT])\s*(>=|<=|>|<)\s*(-?\d+(?:[.,]\d+)?)/)
  if (explicit?.[1] && explicit[2] && explicit[3]) {
    const v = explicit[1].toLowerCase() === 't' ? 'x' : explicit[1].toLowerCase()
    const n = explicit[3].replace(',', '.')
    return `${v}${explicit[2]}${n}`
  }

  // Ví dụ: "(-∞; 0)" -> x<0, "(1; +∞)" -> x>1
  const intervalLeftInfinite = source.match(/\(\s*-\s*∞\s*[;,]\s*([+-]?\d+(?:[.,]\d+)?)\s*\)/i)
  if (intervalLeftInfinite?.[1]) return `x<${intervalLeftInfinite[1].replace(',', '.')}`
  const intervalRightInfinite = source.match(/\(\s*([+-]?\d+(?:[.,]\d+)?)\s*[;,]\s*\+?\s*∞\s*\)/i)
  if (intervalRightInfinite?.[1]) return `x>${intervalRightInfinite[1].replace(',', '.')}`

  return null
}

function toUnicodeMathExpression(expr: string): string {
  const superscriptMap: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
    '-': '⁻',
  }
  let out = String(expr || '').replace(/\^(-?\d+)/g, (_, p1: string) => {
    const sup = p1.split('').map((ch) => superscriptMap[ch] ?? ch).join('')
    return sup
  })
  out = out
    .replace(/\*/g, '·')
    .replace(/\+/g, ' + ')
    .replace(/-/g, ' - ')
    .replace(/=/g, ' = ')
    .replace(/\s+/g, ' ')
    .trim()
  return out
}

function detectDomainConstraintFromSlide(slide: SlideItem): string | null {
  const source = `${slide.title}\n${slide.content ?? ''}\n${(slide.blocks ?? []).map((b) => `${b.header ?? ''}\n${b.content ?? ''}`).join('\n')}\n${getSlideVisualInputs(slide).join('\n')}`
  return parseDomainConstraintFromSource(source)
}

function buildGeoGebraUrl(expr: string, domainConstraint?: string | null): string {
  const normalized = expr
    .replace(/\s+/g, '')
    // GeoGebra ổn định hơn với abs(x) so với ký pháp |x| từ SGK
    .replace(/\|([^|]+)\|/g, 'abs($1)')
  const rhs = domainConstraint ? `If(${domainConstraint},${normalized})` : normalized
  return `https://www.geogebra.org/calculator?command=${encodeURIComponent(`f(x)=${rhs}`)}`
}

function getAutoGeoGebraSuggestion(slide: SlideItem): { marker: string } | null {
  const inputCells = getVisualCellsFromInputs(slide)
  if (inputCells?.cells[0]?.visualEmbed) return { marker: inputCells.cells[0].visualEmbed }
  const expr = extractPlotExpressionFromSlide(slide)
  if (!expr) return null
  const domain = detectDomainConstraintFromSlide(slide)
  const url = buildGeoGebraUrl(expr, domain)
  return { marker: `[geogebra:${url}]` }
}

/** Trích visual cells từ nội dung slide (blocks, title, content) – dùng cho phiếu bài tập khi không có visualInputs/visualCells. */
function getVisualCellsFromSlideContent(slide: SlideItem): { layout: 1 | 2 | 4; cells: VisualCell[] } | null {
  const content = `${slide.title ?? ''}\n${slide.content ?? ''}\n${(slide.blocks ?? []).map((b) => `${b.header ?? ''}\n${b.content ?? ''}`).join('\n')}`
  const embeds = parseContentEmbeds(content)
  const mdImageRe = /!\[[^\]]*\]\((https?:\/\/[^\s)]+|data:image\/[^\s)]+)\)/gi
  const mdImages: Array<{ url: string; index: number }> = []
  let m: RegExpExecArray | null
  mdImageRe.lastIndex = 0
  while ((m = mdImageRe.exec(content)) !== null) {
    mdImages.push({ url: m[1].trim(), index: m.index })
  }
  const items: Array<{ cell: VisualCell; index: number }> = []
  for (const e of embeds) {
    if (e.type === 'quiz' || e.type === 'code') continue
    items.push({ cell: { visualEmbed: e.rawMarker }, index: e.index })
  }
  for (const { url, index } of mdImages) {
    items.push({ cell: { visualEmbed: `[image:${url}]` }, index })
  }
  if (items.length === 0) return null
  items.sort((a, b) => a.index - b.index)
  const cells = items.map((x) => x.cell)
  const layout: 1 | 2 | 4 = cells.length >= 3 ? 4 : cells.length === 2 ? 2 : 1
  const numCells = layout === 1 ? 1 : layout === 2 ? 2 : 4
  const result: VisualCell[] = [...cells.slice(0, numCells)]
  while (result.length < numCells) result.push({})
  return { layout, cells: result }
}

function isVisualInputTemplateText(value: string): boolean {
  const v = String(value || '').trim().toLowerCase()
  if (!v) return true
  if (/^(?:(?:ô|o|0|field)\s*)?[1-4]\s*:/.test(v)) {
    return true
  }
  if (/^y\s*=\s*x(?:\^?2|²)?$/.test(v)) return true
  if (/^y\s*=\s*f\(\s*x\s*\)$/.test(v)) return true
  if (/^y\s*=\s*g\(\s*x\s*\)$/.test(v)) return true
  if (/^x\s*(>=|>|<=|<)\s*0$/.test(v)) return true
  return false
}

function hasMeaningfulVisualInputs(slide: SlideItem | undefined | null): boolean {
  if (!slide) return false
  return [slide.visualInput1, slide.visualInput2, slide.visualInput3, slide.visualInput4]
    .some((v) => !isVisualInputTemplateText(String(v ?? '')))
}

function normalizeSlideVisualInputs(slide: SlideItem): SlideItem {
  const sanitize = (v: unknown): string => {
    const text = String(v ?? '').trim()
    if (isVisualInputTemplateText(text)) return ''
    return text
  }
  return {
    ...slide,
    visualInput1: sanitize(slide.visualInput1),
    visualInput2: sanitize(slide.visualInput2),
    visualInput3: sanitize(slide.visualInput3),
    visualInput4: sanitize(slide.visualInput4),
  }
}

function getVisualCells(slide: SlideItem): { layout: 1 | 2 | 4; cells: VisualCell[] } {
  const fromInputs = getVisualCellsFromInputs(slide)
  if (fromInputs) return fromInputs
  const layout = slide.visualLayout ?? 1
  const numCells = layout === 1 ? 1 : layout === 2 ? 2 : 4
  const autoGeo = getAutoGeoGebraSuggestion(slide)
  if (slide.visualCells && slide.visualCells.length >= numCells) {
    const cells = slide.visualCells.slice(0, numCells)
    if (cells.some((c) => c.visualEmbed || c.imageUrl)) {
      return { layout, cells }
    }
  }
  if (slide.visualEmbed || slide.imageUrl) {
    const cell: VisualCell = slide.visualEmbed ? { visualEmbed: slide.visualEmbed } : { imageUrl: slide.imageUrl! }
    return { layout: 1, cells: [cell] }
  }
  const fromContent = getVisualCellsFromSlideContent(slide)
  if (fromContent) return fromContent
  if (autoGeo) {
    return { layout: 1, cells: [{ visualEmbed: autoGeo.marker }] }
  }
  return { layout, cells: Array.from({ length: numCells }, () => ({})) }
}

type UiLocale = 'vi' | 'en' | 'zh' | 'ja' | 'ko'
function getWebLocaleFromCookie(): UiLocale {
  if (typeof document === 'undefined') return 'vi'
  const cookieValue = readWebLocaleFromDocumentCookie()
  if (cookieValue === 'en' || cookieValue === 'zh' || cookieValue === 'ja' || cookieValue === 'ko') return cookieValue
  return 'vi'
}

function getQuizCount(blocks: SlideItem['blocks']): number {
  return (Array.isArray(blocks) ? blocks : []).reduce((acc, b) => acc + (b.content?.match(/\[quiz:/g)?.length ?? 0), 0)
}

/** Tách giáo trình thành các section theo ## hoặc ### */
function splitCurriculumSections(content: string): string[] {
  const parts = content.split(/\n(?=#{2,3}\s)/)
  return parts.filter((s) => s.trim())
}

/** Chuẩn hóa text để so khớp (bỏ markdown, khoảng trắng thừa) */
function normalizeForMatch(s: string): string {
  return s
    .replace(/\s+/g, ' ')
    .replace(/\*\*/g, '')
    .replace(/\[[^\]]+\]/g, '')
    .trim()
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const asArray = <T,>(value: T[] | null | undefined): T[] => (Array.isArray(value) ? value : [])

/** Tìm các đoạn khớp trong section – trả về [start, end) trong text gốc, dùng regex linh hoạt khoảng trắng */
function getMatchRangesInSection(section: string, slideTexts: string[]): Array<[number, number]> {
  const ranges: Array<[number, number]> = []

  for (const blockText of slideTexts) {
    const norm = normalizeForMatch(blockText)
    if (norm.length < 10) continue
    for (const len of [80, 50, 30, 20]) {
      const chunk = norm.slice(0, len)
      if (chunk.length < 12) break
      const words = chunk.split(/\s+/).filter(Boolean)
      if (words.length < 3) continue
      try {
        const pattern = words.map(escapeRegex).join('\\s+')
        const re = new RegExp(pattern, 'i')
        const m = section.match(re)
        if (m && m.index != null) {
          ranges.push([m.index, m.index + m[0].length])
          break
        }
      } catch {
        /* ignore invalid regex */
      }
    }
  }

  if (ranges.length === 0) return []
  ranges.sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = [ranges[0]]
  for (let i = 1; i < ranges.length; i++) {
    const [a, b] = merged[merged.length - 1]
    const [c, d] = ranges[i]
    if (c <= b + 5) merged[merged.length - 1] = [a, Math.max(b, d)]
    else merged.push([c, d])
  }
  return merged
}

/** Tìm index section tương ứng slide – chỉ khớp khi có ký tự trùng trong nội dung */
function getSectionIndexForSlide(sections: string[], slides: SlideItem[], currentIndex: number): number {
  const slide = slides[currentIndex]
  if (!slide) return Math.min(currentIndex, Math.max(0, sections.length - 1))

  const blocks = Array.isArray(slide.blocks) && slide.blocks.length > 0 ? slide.blocks : (slide.content ? parseContentToBlocks(slide.content) : [])
  const slideTexts = blocks.length > 0
    ? blocks.map((b) => (b?.content ?? '').trim()).filter(Boolean)
    : slide.content
      ? [slide.content.trim()]
      : []

  if (slideTexts.length === 0) {
    const title = slide.title?.trim()
    if (title) {
      for (let i = 0; i < sections.length; i++) {
        const sectionNorm = normalizeForMatch(sections[i])
        const titleNorm = normalizeForMatch(title)
        if (sectionNorm.includes(titleNorm) || titleNorm.includes(sectionNorm)) return i
      }
    }
    return Math.min(currentIndex, Math.max(0, sections.length - 1))
  }

  let bestIndex = -1
  let bestScore = 0

  for (let i = 0; i < sections.length; i++) {
    const sectionNorm = normalizeForMatch(sections[i])
    if (!sectionNorm) continue

    let score = 0
    for (const blockText of slideTexts) {
      const norm = normalizeForMatch(blockText)
      if (norm.length < 5) continue
      let chunkMatched = false
      for (const len of [100, 60, 40, 20]) {
        const chunk = norm.slice(0, len)
        if (chunk.length >= 15 && sectionNorm.includes(chunk)) {
          score += len * 2
          chunkMatched = true
          break
        }
      }
      if (!chunkMatched) {
        const words = norm.split(/\s+/).filter((w) => w.length > 2)
        const matchCount = words.filter((w) => sectionNorm.includes(w)).length
        if (matchCount >= 3) score += matchCount
      }
    }

    if (score > bestScore) {
      bestScore = score
      bestIndex = i
    }
  }

  if (bestIndex >= 0 && bestScore > 0) return bestIndex
  return Math.min(currentIndex, Math.max(0, sections.length - 1))
}

/** Trình chiếu giáo viên — chỉ phiếu bài tập (`?worksheetId=`). Tách file khỏi giáo trình (`giao-vien-curriculum-page.tsx`). */
export default function GiaoVienWorksheetPage() {
  const searchParams = useSearchParams()
  const params = useParams<{ code?: string }>()
  const worksheetId = searchParams?.get('worksheetId')
  const examCodeRaw = (searchParams?.get('examCode') || (typeof params?.code === 'string' ? params.code : '') || '').trim()
  const examCode = examCodeRaw.toUpperCase()
  /** Điện thoại đã quét QR: cùng phiên với máy chiếu, không mở thêm cửa sổ học sinh. */
  const phoneFollowerId = (searchParams?.get('phone') || '').trim()
  /** Cùng UI trình chiếu / HS như phiếu bài tập — gồm cả chữa bài đề thi (`examCode` hoặc `/giao-vien/de-thi/[code]`). */
  const isWorksheetSlideMode = Boolean(worksheetId?.trim()) || Boolean(examCode)
  const [examLoadError, setExamLoadError] = useState<string | null>(null)
  /** Một tab GV = một kênh BroadcastChannel riêng — tránh hai cửa sổ HS nhận lẫn dữ liệu. */
  const [presentationSyncId] = useState(() => getOrCreatePresentationSyncId('teacher-worksheet'))
  const [content, setContent] = useState('')
  const [topic, setTopic] = useState('')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [slideTitles, setSlideTitles] = useState<string[]>([])
  const [slides, setSlides] = useState<SlideItem[]>([])
  const [teacherTimerSeconds, setTeacherTimerSeconds] = useState(0)
  const [teacherTimerRunning, setTeacherTimerRunning] = useState(false)
  const [notesValue, setNotesValue] = useState('')
  const [notesDirty, setNotesDirty] = useState(false)
  const [visualInputsDirty, setVisualInputsDirty] = useState(false)
  const [slideViewMode, setSlideViewMode] = useState<'single' | 'triple'>('single')
  /** Điều khiển từ xa chế độ cột phải học sinh (một slide / cả khóa) — đồng bộ postMessage + curriculum-data */
  const [studentCurriculumRemoteMode, setStudentCurriculumRemoteMode] = useState<'single-slide' | 'markdown-all'>('single-slide')
  const [splitAtBlock, setSplitAtBlock] = useState<number | null>(null)
  const [curriculumId, setCurriculumId] = useState<string | null>(null)
  const [quizGenLoading, setQuizGenLoading] = useState<number | null>(null)
  const [quizDifficultyPopoverSlide, setQuizDifficultyPopoverSlide] = useState<number | null>(null)
  const [quizReportLoading, setQuizReportLoading] = useState<string | null>(null)
  const { toast } = useToast()
  const [proposals, setProposals] = useState<Array<{ id: string; slide_index: number; block_index: number; segment_type?: string; proposed_text: string; proposed_header?: string | null; original_text?: string | null; status: string; agree_count: number; disagree_count: number; proposed_by?: string | null; myVote?: 'agree' | 'disagree' }>>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [proposalDialog, setProposalDialog] = useState<{ open: boolean; slideIndex: number; blockIndex: number; type: 'edit' | 'add'; originalContent?: string; blockHeader?: string } | null>(null)
  const [slideMode, setSlideMode] = useState<'original' | 'shared' | 'personal' | null>(null)
  const [personalViewSubMode, setPersonalViewSubMode] = useState<'current' | 'original'>('current')
  const [hasOriginalSlides, setHasOriginalSlides] = useState(false)
  const [editingBlock, setEditingBlock] = useState<{ slideIndex: number; blockIndex: number } | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [editingHeader, setEditingHeader] = useState<{ slideIndex: number; blockIndex: number } | null>(null)
  const [editingHeaderValue, setEditingHeaderValue] = useState('')
  const [editingTitle, setEditingTitle] = useState<number | null>(null)
  const [editingTitleValue, setEditingTitleValue] = useState('')
  const [uiLocale, setUiLocale] = useState<UiLocale>('vi')
  const [resetLoading, setResetLoading] = useState(false)
  const [saveAsPersonalLoading, setSaveAsPersonalLoading] = useState(false)
  const [personalHistoryOpen, setPersonalHistoryOpen] = useState(false)
  const [sharedHistoryOpen, setSharedHistoryOpen] = useState(false)
  const [worksheetLoading, setWorksheetLoading] = useState(
    () => Boolean(examCode) || Boolean(worksheetId?.trim())
  )
  /** Markdown phiếu (khớp API / lưu DB) — dùng map slide → block và popup sửa câu */
  const [worksheetMarkdownSource, setWorksheetMarkdownSource] = useState('')
  const [worksheetQuestionTypes, setWorksheetQuestionTypes] = useState<string[]>([])
  const [gvWorksheetEditFilter, setGvWorksheetEditFilter] = useState<'quiz' | 'essay' | null>(null)
  const [gvWorksheetEditBlockIndex, setGvWorksheetEditBlockIndex] = useState<number | null>(null)
  const [gvWorksheetEditBlockContent, setGvWorksheetEditBlockContent] = useState('')
  const [gvWorksheetEditSaving, setGvWorksheetEditSaving] = useState(false)
  const [leftPanelMode, setLeftPanelMode] = useState<'curriculum' | 'slide' | 'visual' | 'whiteboard'>('curriculum')
  const [fullSlide, setFullSlide] = useState(false)
  const fullSlideRef = useRef(false)
  fullSlideRef.current = fullSlide
  useEffect(() => {
    if (leftPanelMode === 'slide') setLeftPanelMode('curriculum')
  }, [leftPanelMode])
  const [visualFullscreenOpen, setVisualFullscreenOpen] = useState(false)
  const [teacherExpandedCellIndex, setTeacherExpandedCellIndex] = useState<number | null>(null)
  const [quizPopupOpen, setQuizPopupOpen] = useState(false)
  const [quizSessionData, setQuizSessionData] = useState<Record<string, { sessionCode: string; quizDurationSeconds: number }>>({})
  const [quizSessionSettings, setQuizSessionSettings] = useState<Record<string, { quizDurationSeconds: number; autoRevealOnTimerEnd: boolean }>>({})
  const studentMouseRef = useRef<VirtualMouseController | null>(null)
  /** Phiếu bài tập: ẩn/hiện đáp án từng câu trên giao diện học sinh. Key: "slideIndex-blockIndex", default true */
  const [answerVisibility, setAnswerVisibility] = useState<Record<string, boolean>>({})
  /** Phiếu bài tập: tạm dừng / tiếp tục gõ (độc lập ẩn/hiện trên màn HS). Key: "slideIndex-blockIndex" */
  const [answerTypingPaused, setAnswerTypingPaused] = useState<Record<string, boolean>>({})
  /** Phiếu: một công tắc — gõ đề bài + gõ lời giải (segment) cùng bật/tắt; từng khối lời giải vẫn có “Gõ block” riêng. */
  const [worksheetTypingEffectsGloballyEnabled, setWorksheetTypingEffectsGloballyEnabled] = useState(true)
  /** Gõ segment lời giải — từng khóa `slideIndex-blockIndex`, mặc định true. */
  const [answerTypingSegmentsPerBlock, setAnswerTypingSegmentsPerBlock] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!worksheetId?.trim() && !examCode) return
    setAnswerTypingSegmentsPerBlock((prev) => {
      const next = { ...prev }
      let changed = false
      const valid = new Set<string>()
      slides.forEach((s, si) => {
        const blks = s.blocks ?? []
        blks.forEach((b, bi) => {
          const isAnswerBlock = Boolean((b as { isAnswer?: boolean }).isAnswer)
          if (!isAnswerBlock) return
          const k = `${si}-${bi}`
          valid.add(k)
          if (next[k] === undefined) {
            next[k] = true
            changed = true
          }
        })
      })
      for (const k of Object.keys(next)) {
        if (!valid.has(k)) {
          delete next[k]
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [slides, worksheetId, examCode])

  const answerTypingEnabled = useMemo(() => {
    if (!worksheetId?.trim() && !examCode) return {} as Record<string, boolean>
    const m: Record<string, boolean> = {}
    slides.forEach((s, si) => {
      const blks = s.blocks ?? []
      blks.forEach((b, bi) => {
        if (worksheetAnswerSegmentCount(b.content ?? '') <= 0) return
        const k = `${si}-${bi}`
        const isAns = Boolean((b as { isAnswer?: boolean }).isAnswer)
        m[k] = isAns
          ? worksheetTypingEffectsGloballyEnabled && answerTypingSegmentsPerBlock[k] !== false
          : worksheetTypingEffectsGloballyEnabled
      })
    })
    return m
  }, [slides, worksheetId, examCode, answerTypingSegmentsPerBlock, worksheetTypingEffectsGloballyEnabled])

  /** Tốc độ gõ segment nội dung (ms) — khác tốc độ "Viết" tiêu đề trên thanh */
  const [answerTypingSpeedMs, setAnswerTypingSpeedMs] = useState(55)
  /** Phiếu bài tập: số segment đã hiển thị cho học sinh (đồng bộ slide HS + màu trên GV). Key: "slideIndex-blockIndex" */
  const [answerRevealProgress, setAnswerRevealProgress] = useState<Record<string, number>>({})
  /** Giá trị pause mới nhất — effect đổi slide đọc qua ref (không deps `answerTypingPaused` để tránh reset tiến độ khi bấm Tạm dừng). */
  const answerTypingPausedRef = useRef<Record<string, boolean>>({})
  answerTypingPausedRef.current = answerTypingPaused

  /** Block lời giải đang tới lượt gõ (cùng logic interval) — chỉ block này hiện bút khi `reveal === 0`. */
  const sequentialSolutionLeaderBlockIndex = useMemo(() => {
    if (!((worksheetId || examCode || curriculumId))) return null
    const slide = slides[currentIndex]
    const blks = slide?.blocks
    if (!blks?.length) return null
    return findFirstSequentialSolutionBlockIndex(blks, currentIndex, {
      worksheetPresentation: isWorksheetSlideMode,
      hasCurriculumSegmentTyping: !!curriculumId,
      reveal: answerRevealProgress,
      typingEnabled: answerTypingEnabled,
      typingPaused: answerTypingPaused,
      answerVisibility,
    })
  }, [
    worksheetId,
    examCode,
    isWorksheetSlideMode,
    curriculumId,
    slides,
    currentIndex,
    answerRevealProgress,
    answerTypingEnabled,
    answerTypingPaused,
    answerVisibility,
  ])
  /** Slide đang mở dialog chỉnh tiến độ gõ (áp dụng cả slide, nhiều block). */
  const [answerRevealJumpPopoverSlideIndex, setAnswerRevealJumpPopoverSlideIndex] = useState<number | null>(null)
  const [answerRevealJumpDraft, setAnswerRevealJumpDraft] = useState(0)
  const pauseBeforeAnswerRevealPopoverRef = useRef<{ keys: string[]; snapshot: Record<string, boolean> } | null>(null)
  const answerRevealJumpAnchorRef = useRef<HTMLElement | null>(null)

  const answerRevealJumpOpts = useMemo(
    () => ({
      worksheetPresentation: isWorksheetSlideMode,
      hasCurriculumSegmentTyping: !!curriculumId,
    }),
    [isWorksheetSlideMode, curriculumId]
  )

  const answerRevealJumpSlideSegmentTotal = useMemo(() => {
    const si = answerRevealJumpPopoverSlideIndex
    if (si == null) return 0
    const blks = slides[si]?.blocks ?? []
    return slideSolutionSegmentsGlobalTotal(blks, answerRevealJumpOpts)
  }, [answerRevealJumpPopoverSlideIndex, slides, answerRevealJumpOpts])

  const answerRevealJumpPreviewByBlock = useMemo(() => {
    if (answerRevealJumpPopoverSlideIndex == null) return null
    const blks = slides[answerRevealJumpPopoverSlideIndex]?.blocks ?? []
    if (!blks.length) return null
    return distributeGlobalRevealAcrossSlide(
      answerRevealJumpDraft,
      blks,
      answerRevealJumpPopoverSlideIndex,
      answerRevealJumpOpts
    )
  }, [answerRevealJumpPopoverSlideIndex, answerRevealJumpDraft, slides, answerRevealJumpOpts])

  const closeAnswerRevealJumpDialog = useCallback(() => {
    const saved = pauseBeforeAnswerRevealPopoverRef.current
    if (saved) {
      setAnswerTypingPaused((prev) => {
        const next = { ...prev }
        for (const k of saved.keys) {
          if (saved.snapshot[k]) next[k] = true
          else delete next[k]
        }
        return next
      })
      pauseBeforeAnswerRevealPopoverRef.current = null
    }
    answerRevealJumpAnchorRef.current = null
    setAnswerRevealJumpPopoverSlideIndex(null)
  }, [])

  const openAnswerRevealJumpForSlide = useCallback(
    (slideIdx: number, anchorEl: HTMLElement | null) => {
      answerRevealJumpAnchorRef.current = anchorEl
      const slide = slides[slideIdx]
      const blks = slide?.blocks ?? []
      const keys = typableSolutionBlockIndices(blks, answerRevealJumpOpts).map((bi) => `${slideIdx}-${bi}`)
      if (keys.length === 0) return
      setAnswerTypingPaused((prev) => {
        const snapshot: Record<string, boolean> = {}
        for (const k of keys) {
          snapshot[k] = prev[k] === true
        }
        pauseBeforeAnswerRevealPopoverRef.current = { keys, snapshot }
        const next = { ...prev }
        for (const k of keys) {
          next[k] = true
        }
        return next
      })
      setAnswerRevealJumpDraft(globalRevealedSegmentsOnSlide(blks, slideIdx, answerRevealProgress, answerRevealJumpOpts))
      setAnswerRevealJumpPopoverSlideIndex(slideIdx)
    },
    [slides, answerRevealProgress, answerRevealJumpOpts]
  )

  /** Thanh gõ phiếu: gõ đề + lời giải từng phần. */
  function renderSlideLevelTypingToolbar(
    slideIndex: number,
    blks: Array<{ header?: string; content?: string; isAnswer?: boolean }>,
    density: 'comfortable' | 'compact'
  ): React.ReactNode {
    if (!worksheetId?.trim() && !examCode) return null
    if (slideIndex < 0 || slideIndex >= slides.length) return null

    const compact = density === 'compact'
    const btn = compact
      ? 'text-[10px] px-1.5 py-0.5 rounded bg-slate-600/50 hover:bg-slate-600/70 text-slate-300 flex items-center gap-0.5 disabled:opacity-40 disabled:pointer-events-none'
      : 'text-[11px] px-2 py-1 rounded-md bg-slate-600/50 hover:bg-slate-600/70 text-slate-300 hover:text-white transition-colors flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none'
    const iconSz = compact ? 'h-3 w-3' : 'h-3.5 w-3.5'
    const wrapCls = compact
      ? 'flex flex-wrap items-center gap-1 rounded-md border border-amber-500/25 bg-slate-900/40 px-1.5 py-1'
      : 'flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/30 bg-slate-900/80 px-2 py-1.5'

    const typableIdx = typableSolutionBlockIndices(blks, answerRevealJumpOpts)
    const typableKeys = typableIdx.map((bi) => `${slideIndex}-${bi}`)

    if (blks.length === 0) return null
    const showSolutionTypingControls = typableKeys.length > 0

    const typingEffectsOn = worksheetTypingEffectsGloballyEnabled
    const anySolutionTypingOn =
      typableKeys.length > 0 && typableKeys.some((k) => answerTypingEnabled[k] !== false)
    const slidePaused = typableKeys.length > 0 && typableKeys.every((k) => answerTypingPaused[k] === true)
    const allAnswersHidden =
      isWorksheetSlideMode && typableKeys.length > 0 && typableKeys.every((k) => answerVisibility[k] === false)
    const progressDisabled = allAnswersHidden

    return (
      <div className={wrapCls}>
        <span
          className={
            compact
              ? 'w-full text-[9px] font-medium uppercase tracking-wide text-amber-200/80'
              : 'w-full text-[10px] font-medium text-amber-200/85 sm:w-auto'
          }
        >
          {tr(
            'Điều chỉnh gõ (đề bài + lời giải)',
            'Typing: question + solutions',
            '打字：题目与解答',
            '入力：設問＋解答',
            '타이핑: 문제+풀이'
          )}
        </span>
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => {
              setWorksheetTypingEffectsGloballyEnabled((v) => !v)
              setAnswerTypingPaused({})
            }}
            className={btn}
            title={
              typingEffectsOn
                ? tr(
                    'Tắt gõ đề bài và gõ lời giải (đề hiện ngay; lời giải hiện ngay theo từng khối đã bật)',
                    'Turn off typing for both question and solutions (instant stem; solutions follow per-block settings when re-enabled)',
                    '关闭题目与解答打字（题目立即显示；重新开启后解答按各块设置）',
                    '設問と解答のタイピングをオフ（設問は即表示。再開後はブロック設定に従う）',
                    '지문과 풀이 타이핑 끄기(지문 즉시 표시. 다시 켤 때 블록 설정 따름)'
                  )
                : tr(
                    'Bật gõ đề bài và gõ lời giải (theo tốc độ và tiến độ bên dưới)',
                    'Turn on typing for question and solutions (use speed and progress controls below)',
                    '开启题目与解答打字（使用下方速度与进度）',
                    '設問と解答のタイピングをオン（下の速度・進捗で調整）',
                    '지문·풀이 타이핑 켜기(아래 속도·진행으로 조절)'
                  )
            }
          >
            {typingEffectsOn ? <KeyboardOff className={iconSz} /> : <Keyboard className={iconSz} />}
            {typingEffectsOn
              ? compact
                ? tr('Tắt gõ', 'Typing off', '关打字', 'OFF', '끔')
                : tr('Tắt chế độ gõ', 'Typing off', '关闭打字', 'タイピングOFF', '타이핑 끔')
              : compact
                ? tr('Bật gõ', 'Typing on', '开打字', 'ON', '켬')
                : tr('Bật chế độ gõ', 'Typing on', '开启打字', 'タイピングON', '타이핑 켬')}
          </button>
          {showSolutionTypingControls ? (
            <>
              <button
                type="button"
                disabled={!anySolutionTypingOn || allAnswersHidden}
                onClick={() => {
                  const nextPaused = !slidePaused
                  setAnswerTypingPaused((prev) => {
                    const n = { ...prev }
                    for (const k of typableKeys) {
                      if (nextPaused) n[k] = true
                      else delete n[k]
                    }
                    return n
                  })
                }}
                className={btn}
                title={
                  slidePaused
                    ? tr('Gõ tiếp (đồng bộ học sinh)', 'Resume typing (sync to students)', '继续打字（同步学生）', '入力再開（生徒に同期）', '입력 재개 (학생 동기화)')
                    : tr('Tạm dừng gõ (đồng bộ học sinh)', 'Pause typing (sync to students)', '暂停打字（同步学生）', '一時停止（生徒に同期）', '입력 일시정지 (학생 동기화)')
                }
              >
                {slidePaused ? <Play className={iconSz} /> : <Pause className={iconSz} />}
                {slidePaused
                  ? compact
                    ? tr('Tiếp', 'Resume', '继续', '再開', '재개')
                    : tr('Gõ tiếp', 'Resume', '继续', '再開', '재개')
                  : compact
                    ? tr('Dừng', 'Pause', '暂停', '停止', '정지')
                    : tr('Tạm dừng', 'Pause', '暂停', '停止', '일시정지')}
              </button>
              <button
                type="button"
                disabled={progressDisabled}
                onClick={(e) => openAnswerRevealJumpForSlide(slideIndex, e.currentTarget)}
                className={btn}
                title={tr(
                  'Tạm dừng gõ và chỉnh tiến độ cả slide (segment); kéo thanh xem màu trên lời giải; Áp dụng để đồng bộ học sinh',
                  'Pause typing and adjust progress for the whole slide; drag slider to preview; Apply syncs to students',
                  '暂停打字并调整整页进度；拖动滑块预览；应用后同步学生',
                  '入力を止めてスライド全体の進捗を調整。スライダーでプレビュー。適用で生徒に同期',
                  '입력을 멈추고 슬라이드 전체 진행 조정. 슬라이더로 미리보기. 적용 시 학생 동기화'
                )}
              >
                <Target className={iconSz} />
                {compact ? tr('Tiến độ', 'Pos.', '进度', '位置', '진행') : tr('Tiến độ gõ', 'Position', '打字位置', '位置', '위치')}
              </button>
              <label
                className={['flex cursor-pointer items-center gap-1 text-slate-400', compact ? 'text-[9px]' : 'text-[10px]'].join(' ')}
                title={tr('Tốc độ gõ lời giải (ms mỗi ký tự)', 'Typing speed (ms per character)', '打字速度（毫秒/字符）', '入力速度（文字あたりms）', '타이핑 속도(ms/글자)')}
              >
                <span className="shrink-0">{tr('Tốc độ', 'Speed', '速度', '速度', '속도')}</span>
                <input
                  type="range"
                  min={15}
                  max={180}
                  step={5}
                  value={Math.min(180, Math.max(15, answerTypingSpeedMs))}
                  onChange={(e) => setAnswerTypingSpeedMs(Number(e.target.value))}
                  className={compact ? 'h-1 w-14 accent-amber-400 cursor-pointer' : 'h-1.5 w-[72px] accent-amber-400 cursor-pointer'}
                />
                <span className={['tabular-nums text-slate-300 shrink-0', compact ? 'w-7 text-[9px]' : 'w-8'].join(' ')}>{answerTypingSpeedMs}ms</span>
              </label>
            </>
          ) : null}
        </div>
      </div>
    )
  }

  const prevSlideModeRef = useRef<string | null>(null)
  const studentViewWindowRef = useRef<Window | null>(null)
  const currentIndexRef = useRef(0)
  const typingDriverRef = useRef(!phoneFollowerId)
  const typingClaimedRef = useRef(false)
  const typingHeartbeatTimerRef = useRef<number | null>(null)
  const suppressTypingPublishRef = useRef(false)
  const timerHostRef = useRef(!phoneFollowerId)
  const answerRevealProgressRef = useRef<Record<string, number>>({})
  const answerVisibilityRef = useRef<Record<string, boolean>>({})
  const answerTypingEnabledRef = useRef<Record<string, boolean>>({})
  const answerTypingSpeedMsRef = useRef(55)
  const phoneDeliverRef = useRef<(msg: Record<string, unknown>) => void>(() => {})
  const phoneApplyRef = useRef<(msg: Record<string, unknown>) => void>(() => {})
  const phoneSnapshotRef = useRef<() => Record<string, unknown>>(() => ({}))
  const phoneOnSnapshotRef = useRef<(snap: Record<string, unknown>, index: number, takeBoard: boolean) => void>(() => {})
  const phoneOnIndexRef = useRef<(index: number) => void>(() => {})
  const phonePaneAppliedRef = useRef(false)
  const projectorPendingRef = useRef(false)
  const [studentDisplayShare, setStudentDisplayShare] = useState<'shared' | 'no-display' | null>(null)
  const projectorBusyRef = useRef(false)
  const flushPendingProjectorRef = useRef<(w: Window | null) => void>(() => {})
  const [studentViewOpened, setStudentViewOpened] = useState(false)
  /** Nút QR điện thoại chỉ bật sau khi giao diện học sinh tải xong. */
  const [studentViewerReady, setStudentViewerReady] = useState(false)
  /** Slide index trước lần đổi `currentIndex` — kế thừa trạng thái tạm dừng gõ sang slide sau. */
  const prevSlideIndexForTypingPauseRef = useRef<number | null>(null)
  /** Đổi phiếu/giáo trình → không kế thừa pause từ tài liệu cũ. */
  const lastTypingDocKeyRef = useRef<string>('')
  const [remoteAutoPlay, setRemoteAutoPlay] = useState(false)
  const [remoteAutoPlayIntervalMs, setRemoteAutoPlayIntervalMs] = useState(5000)
  const syncSeqRef = useRef(1)
  const syncChannelRef = useRef<BroadcastChannel | null>(null)
  const hasHydratedFromCurriculumRef = useRef(false)
  const slidesRef = useRef<SlideItem[]>([])
  const visualAutoFillBlockedRef = useRef<Record<number, { visualInput1?: boolean; visualInput2?: boolean; visualInput3?: boolean; visualInput4?: boolean }>>({})
  const visualAutoFillInitializedRef = useRef<Record<number, boolean>>({})
  const visualManualEditedRef = useRef<Record<number, boolean>>({})
  const visualInputPersistTimeoutRef = useRef<number | null>(null)
  const quizPopupScrollApplyingRef = useRef(false)
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([])
  const firstMatchRef = useRef<HTMLElement | null>(null)
  const teacherVisualFrameRef = useRef<HTMLDivElement | null>(null)
  /** Cột phải — vùng cuộn nội dung slide (chế độ 1 slide); map chuột ảo HS */
  const teacherSlideContentPaneRef = useRef<HTMLDivElement | null>(null)
  const teacherSlideContentLayoutRef = useRef<HTMLDivElement | null>(null)
  const teacherSlidePointerSyncRef = useRef<HTMLDivElement | null>(null)
  const teacherVisualOverlayRef = useRef<HTMLDivElement | null>(null)
  const [viewportW, setViewportW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280))
  const [stableLayoutWidth, setStableLayoutWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280))
  useEffect(() => {
    const sync = () => {
      const next = detectAppleSlideDevice() === 'other'
        ? window.innerWidth
        : Math.round(window.visualViewport?.width || window.innerWidth)
      setViewportW(next)
    }
    sync()
    window.addEventListener('resize', sync)
    window.visualViewport?.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    return () => {
      window.removeEventListener('resize', sync)
      window.visualViewport?.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
    }
  }, [])
  useEffect(() => {
    // Keep the widest seen width so shrinking only clips the left side.
    setStableLayoutWidth((prev) => (viewportW > prev ? viewportW : prev))
  }, [viewportW])
  /** iPhone/iPad: layout chạm. Windows giữ mốc 768 và neo phải. */
  const apple = useAppleSlideShell()
  /** Dưới 768px, iPhone/iPad, hoặc điện thoại vừa quét mã: cùng khung với slide giáo trình. Desktop không có ?phone= thì giữ hai cột. */
  const narrowTeacherLayout = viewportW < 768 || apple.ios || Boolean(phoneFollowerId)
  // Giao diện giáo viên neo về bên phải: khi thu nhỏ chỉ ẩn dần phần bên trái.
  const currentVisualHasAny = useMemo(() => {
    const s = slides[currentIndex]
    if (!s) return false
    const { cells } = getVisualCells(s)
    return cells.some((c) => c.visualEmbed || c.imageUrl)
  }, [slides, currentIndex])

  const tr = useCallback((vi: string, en: string, zh: string, ja: string, ko: string) => {
    if (uiLocale === 'en') return en
    if (uiLocale === 'zh') return zh
    if (uiLocale === 'ja') return ja
    if (uiLocale === 'ko') return ko
    return vi
  }, [uiLocale])

  const slideQuizGenCreditSuffix = useMemo(
    () => ` (${formatCurriculumCredits(CURRICULUM_UI_CREDITS.slideGenerateQuiz)} ${tr('credits', 'credits', '积分', 'クレジット', '크레딧')})`,
    [tr]
  )

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.name = TEACHER_SLIDE_WINDOW_TARGET_NAME
    }
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (worksheetId && topic) {
      document.title = `${topic} – ${tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')}`
    } else if (examCode && topic) {
      document.title = `${topic} – ${tr('Chữa bài đề thi', 'Exam review', '试卷讲评', '試験解説', '시험 해설')}`
    } else if (topic) {
      document.title = `${topic} – ${tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')}`
    }
  }, [worksheetId, examCode, topic, tr])

  /** Phiếu bài tập: khi có worksheetId trong URL, fetch và load slides. Điện thoại lấy bản máy chiếu. */
  useEffect(() => {
    if (phoneFollowerId) return
    if (!worksheetId?.trim()) {
      setWorksheetMarkdownSource('')
      setWorksheetQuestionTypes([])
      return
    }
    setWorksheetLoading(true)
    let cancelled = false
    fetch(`/api/worksheet/${encodeURIComponent(worksheetId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        setWorksheetLoading(false)
        if (data.error) return
        const markdown = data.content_markdown ?? ''
        const t = data.topic ?? 'Phiếu bài tập'
        const questions = Array.isArray(data.questions) ? data.questions : null
        const qTypes = Array.isArray(data.questions)
          ? (data.questions as Array<{ type?: string }>).map((q) => q.type ?? '')
          : []
        setWorksheetMarkdownSource(markdown)
        setWorksheetQuestionTypes(qTypes)
        const aiSlides = questions?.length
          ? questionsToSlides(questions)
          : parseWorksheetToSlides(markdown)
        const readable = latexToReadable(markdown)
        const sl = aiSlides.map((s) => ({
          title: s.title,
          blocks: s.blocks ?? [],
          teacherNotes: '',
          content: s.blocks?.map((b) => `${b.header ? `### ${b.header}\n` : ''}${b.content}`).join('\n\n') ?? '',
        }))
        setContent(readable)
        setTopic(t)
        setSlideTitles(sl.map((s) => s.title))
        setSlides(sl)
        slidesRef.current = sl
        setCurrentIndex(0)
        const initVis: Record<string, boolean> = {}
        sl.forEach((s, si) => {
          (s.blocks ?? []).forEach((b, bi) => {
            if ((b as { isAnswer?: boolean }).isAnswer) initVis[`${si}-${bi}`] = true
          })
        })
        setAnswerVisibility(initVis)
        setAnswerRevealProgress({})
        setAnswerTypingPaused({})
        setCurriculumId(null)
        setSlideMode('original')
        setHasOriginalSlides(true)
        hasHydratedFromCurriculumRef.current = true
      })
      .catch(() => { setWorksheetLoading(false) })
    return () => { cancelled = true }
  }, [worksheetId, phoneFollowerId])

  /** Chữa bài đề thi — cùng pipeline slide như phiếu bài tập (parse → blocks có isAnswer). */
  useEffect(() => {
    if (phoneFollowerId) return
    if (worksheetId?.trim()) return
    if (!examCode) {
      setExamLoadError(null)
      return
    }
    setWorksheetLoading(true)
    setExamLoadError(null)
    let cancelled = false
    fetch(`/api/exam-session/${encodeURIComponent(examCode)}/review`, { cache: 'no-store' })
      .then((r) => r.json())
      .then(
        (data: {
          error?: string
          title?: string
          practiceHomework?: boolean
          questions?: ExamReviewQuestionInput[]
        }) => {
        if (cancelled) return
        setWorksheetLoading(false)
        if (data.error) {
          setExamLoadError(String(data.error))
          return
        }
        const questions = Array.isArray(data.questions) ? data.questions : []
        if (questions.length === 0) {
          setExamLoadError(tr('Đề thi chưa có câu hỏi.', 'This exam has no questions.', '试卷还没有题目。', '試験に問題がありません。', '시험에 문제가 없습니다.'))
          return
        }
        const isHw = data.practiceHomework === true
        const title =
          String(data.title ?? '').trim()
          || (isHw
            ? `${tr('Bài tập về nhà', 'Homework', '家庭作业', '宿題', '숙제')} ${examCode}`
            : `${tr('Đề thi', 'Exam', '试卷', '試験', '시험')} ${examCode}`)
        const aiSlides = examReviewQuestionsToSlides(questions)
        const markdown = questions
          .map((q) => {
            const opts = Array.isArray(q.options) ? q.options : []
            const head = [`## Câu ${q.index}`, String(q.questionText ?? '').trim()]
            const optLines = opts.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`)
            return [...head, ...optLines].filter(Boolean).join('\n')
          })
          .join('\n\n')
        const readable = latexToReadable(markdown)
        const sl = aiSlides.map((s) => ({
          title: s.title,
          blocks: s.blocks ?? [],
          teacherNotes: '',
          content: s.blocks?.map((b) => `${b.header ? `### ${b.header}\n` : ''}${b.content}`).join('\n\n') ?? '',
        }))
        setContent(readable)
        setTopic(title)
        setSlideTitles(sl.map((s) => s.title))
        setSlides(sl)
        slidesRef.current = sl
        setCurrentIndex(0)
        const initVis: Record<string, boolean> = {}
        sl.forEach((s, si) => {
          (s.blocks ?? []).forEach((b, bi) => {
            if ((b as { isAnswer?: boolean }).isAnswer) initVis[`${si}-${bi}`] = true
          })
        })
        setAnswerVisibility(initVis)
        setAnswerRevealProgress({})
        setAnswerTypingPaused({})
        setWorksheetQuestionTypes(questions.map(() => 'exam'))
        setCurriculumId(null)
        setSlideMode('original')
        setHasOriginalSlides(true)
        hasHydratedFromCurriculumRef.current = true
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setWorksheetLoading(false)
          const detail = err instanceof Error ? err.message.trim() : ''
          setExamLoadError(detail || tr('Không tải được đề thi.', 'Could not load exam.', '无法加载试卷。', '試験を読み込めません。', '시험을 불러올 수 없습니다.'))
        }
      })
    return () => {
      cancelled = true
    }
  }, [worksheetId, examCode, tr, phoneFollowerId])

  useEffect(() => {
    const syncStudentWindowState = () => {
      const w = studentViewWindowRef.current
      const alive = !!(w && !w.closed)
      if (!alive) {
        if (w && w.closed) setStudentViewerReady(false)
        studentViewWindowRef.current = null
        setStudentViewOpened(false)
        return
      }
      setStudentViewOpened(true)
      try {
        const kind = isWorksheetSlideMode ? 'worksheet' : 'curriculum'
        const path = w.location.pathname || ''
        const syncOk = new URLSearchParams(w.location.search || '').get('sync') === presentationSyncId
        if (isPathMatchingStudentSlideKind(path, kind) && syncOk && w.document.readyState === 'complete') {
          setStudentViewerReady(true)
        }
      } catch {
        /* đang chuyển trang, chưa đọc được document học sinh */
      }
    }
    syncStudentWindowState()
    const id = window.setInterval(syncStudentWindowState, 800)
    return () => window.clearInterval(id)
  }, [isWorksheetSlideMode, presentationSyncId])

  const requestCurriculum = useCallback(() => {
    if (window.opener) window.opener.postMessage({ type: 'request-curriculum' }, window.location.origin)
  }, [])

  const slideSig = `${slides[currentIndex]?.title ?? ''}:${(slides[currentIndex]?.blocks ?? []).map((b) => (b.content ?? '').length).join(',')}`
  const phoneSnapshotKey = [
    currentIndex,
    slides.length,
    content.length,
    topic,
    leftPanelMode,
    teacherTimerRunning ? 1 : 0,
    remoteAutoPlay ? 1 : 0,
    slideSig,
  ].join('|')
  phoneDeliverRef.current = (msg) => {
    const payload = { ...msg, __syncSeq: syncSeqRef.current++ }
    try {
      const w = studentViewWindowRef.current
      if (w && !w.closed) w.postMessage(payload, window.location.origin)
    } catch {
      /* ignore */
    }
    try {
      syncChannelRef.current?.postMessage(payload)
    } catch {
      /* ignore */
    }
  }
  const phoneBoard = useReviewSlidePhoneBoard({
    phoneFollowerId,
    tr,
    deliverRef: phoneDeliverRef,
    applyRef: phoneApplyRef,
    snapshotRef: phoneSnapshotRef,
    onSnapshotRef: phoneOnSnapshotRef,
    onIndexRef: phoneOnIndexRef,
    snapshotKey: phoneSnapshotKey,
  })
  useEffect(() => {
    if (!studentViewerReady) phoneBoard.setPhoneRemoteOpen(false)
  }, [studentViewerReady, phoneBoard.setPhoneRemoteOpen])
  useEffect(() => {
    if (phoneFollowerId) return
    const onAsk = (data: { type?: string } | null) => {
      if (data?.type === 'student-request-phone-remote') phoneBoard.armPhoneSession()
    }
    const onMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      onAsk(event.data)
    }
    window.addEventListener('message', onMsg)
    let channel: BroadcastChannel | null = null
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(getPresentationBroadcastChannelName(presentationSyncId))
      channel.addEventListener('message', (event) => onAsk(event.data))
    }
    return () => {
      window.removeEventListener('message', onMsg)
      channel?.close()
    }
  }, [phoneFollowerId, presentationSyncId, phoneBoard.armPhoneSession])
  const sendToStudentView = useCallback((msg: Record<string, unknown>) => {
    phoneBoard.routeOutgoing(msg)
  }, [phoneBoard.routeOutgoing])
  const toggleFullSlide = useCallback(() => {
    setFullSlide((current) => {
      const next = !current
      fullSlideRef.current = next
      sendToStudentView({ type: 'presentation-full-slide', full: next })
      return next
    })
  }, [sendToStudentView])

  const sendTeacherTimer = useCallback((action: 'teacher-timer-start' | 'teacher-timer-stop' | 'teacher-timer-reset') => {
    timerHostRef.current = true
    if (action === 'teacher-timer-start') setTeacherTimerRunning(true)
    else if (action === 'teacher-timer-stop') setTeacherTimerRunning(false)
    else if (action === 'teacher-timer-reset') { setTeacherTimerRunning(false); setTeacherTimerSeconds(0) }
    if (window.opener) window.opener.postMessage({ type: action }, window.location.origin)
    sendToStudentView({ type: action })
  }, [sendToStudentView])

  useEffect(() => {
    if (!teacherTimerRunning) return
    const linked = Boolean(phoneBoard.phoneSessionId || phoneFollowerId)
    if (linked && !timerHostRef.current) return
    const id = window.setInterval(() => setTeacherTimerSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [teacherTimerRunning, phoneBoard.phoneSessionId, phoneFollowerId])

  const toStudentSlidePayload = useCallback((s: SlideItem, slideIndex: number) => {
    const normalized = getVisualCells(s)
    const hasVisualFromInputs = normalized.cells.some((c) => c.visualEmbed || c.imageUrl)
    const blocks = s.blocks ?? []
    const filterSolutionForStudent = (b: (typeof blocks)[number], bi: number) => {
      const isAnswer = (b as { isAnswer?: boolean }).isAnswer
      if (!isAnswer) return b
      const key = `${slideIndex}-${bi}`
      const visible = answerVisibility[key] !== false
      if (!visible) {
        return { ...b, content: '', studentAnswerHidden: true as const }
      }
      return { ...b, studentAnswerHidden: false as const }
    }
    const filteredBlocks = isWorksheetSlideMode
      ? blocks.map((b, bi) => {
          return filterSolutionForStudent(b, bi)
        })
      : blocks
    return {
      title: s.title,
      blocks: filteredBlocks,
      teacherNotes: s.teacherNotes ?? '',
      imageUrl: hasVisualFromInputs ? undefined : s.imageUrl,
      visualEmbed: s.visualEmbed,
      visualLayout: normalized.layout,
      visualCells: normalized.cells,
      visualInput1: s.visualInput1,
      visualInput2: s.visualInput2,
      visualInput3: s.visualInput3,
      visualInput4: s.visualInput4,
    }
  }, [isWorksheetSlideMode, answerVisibility])

  const sendCurriculumDataToStudent = useCallback((slidesToSend: SlideItem[], currentIndexOverride?: number) => {
    const idx = typeof currentIndexOverride === 'number' ? currentIndexOverride : currentIndex
    const payload = {
      type: 'curriculum-data',
      fullSlide: fullSlideRef.current,
      content,
      topic,
      currentIndex: Math.max(0, Math.min(idx, slidesToSend.length - 1)),
      curriculumId: curriculumId ?? null,
      scanExamCode: examCode || null,
      scanWorksheetId: examCode ? null : (worksheetId || null),
      slideMode: slideMode ?? null,
      personalViewSubMode,
      hasOriginalSlides,
      slides: slidesToSend.map((s, i) => toStudentSlidePayload(s, i)),
      teacherTimerSeconds,
      teacherTimerRunning,
      worksheetId: isWorksheetSlideMode,
      worksheetAnswerReveal: (worksheetId || examCode || curriculumId) ? answerRevealProgress : undefined,
      worksheetAnswerTypingEnabled: (worksheetId || examCode || curriculumId) ? answerTypingEnabled : undefined,
      worksheetStemTypingEnabled: (worksheetId || examCode) ? worksheetTypingEffectsGloballyEnabled : undefined,
      teacherSlideLeftPane: leftPanelMode === 'whiteboard' ? 'whiteboard' : 'visual',
      ...(!(worksheetId || examCode) ? { studentCurriculumRightMode: studentCurriculumRemoteMode } : {}),
    }
    try {
      const w = studentViewWindowRef.current
      if (w && !w.closed) w.postMessage(payload, window.location.origin)
    } catch {
      /* ignore */
    }
    try {
      syncChannelRef.current?.postMessage(payload)
    } catch {
      /* ignore */
    }
  }, [content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, teacherTimerSeconds, teacherTimerRunning, toStudentSlidePayload, worksheetId, examCode, isWorksheetSlideMode, answerRevealProgress, answerTypingEnabled, worksheetTypingEffectsGloballyEnabled, studentCurriculumRemoteMode, leftPanelMode])

  /** Phiếu / giáo trình (đã lưu): khi ẩn/hiện đáp án hoặc bật/tắt chế độ gõ, gửi lại dữ liệu sang học sinh */
  useEffect(() => {
    if (!((worksheetId || examCode || curriculumId)) || !studentViewOpened) return
    sendCurriculumDataToStudent(slides, currentIndex)
  }, [answerVisibility, answerTypingEnabled, worksheetTypingEffectsGloballyEnabled, worksheetId, examCode, curriculumId, studentViewOpened, slides, currentIndex, sendCurriculumDataToStudent])

  /** Đổi slide → reset tiến độ gõ; giữ tạm dừng nếu slide vừa rời đang tạm dừng cả slide (đồng bộ nút Pause). */
  useEffect(() => {
    if (!(worksheetId || examCode) && !curriculumId) return

    const docKey = `${worksheetId ?? ''}:${examCode ?? ''}:${curriculumId ?? ''}`
    if (lastTypingDocKeyRef.current !== docKey) {
      lastTypingDocKeyRef.current = docKey
      prevSlideIndexForTypingPauseRef.current = null
    }

    const prevIdx = prevSlideIndexForTypingPauseRef.current
    if (prevIdx !== null && prevIdx === currentIndex) {
      return
    }

    const sl = slides
    const paused = answerTypingPausedRef.current
    let carryPause = false
    if (prevIdx != null && prevIdx >= 0 && prevIdx < sl.length) {
      const prevSlide = sl[prevIdx]
      const prevBlks = prevSlide?.blocks ?? []
      const prevTypable = typableSolutionBlockIndices(prevBlks, answerRevealJumpOpts).map((bi) => `${prevIdx}-${bi}`)
      if (prevTypable.length > 0) {
        carryPause = prevTypable.every((k) => paused[k] === true)
      }
    }

    if (!phoneFollowerId || typingClaimedRef.current) {
      setAnswerRevealProgress({})
    }
    if (carryPause) {
      const s = sl[currentIndex]
      const blks = s?.blocks ?? []
      const keys = typableSolutionBlockIndices(blks, answerRevealJumpOpts).map((bi) => `${currentIndex}-${bi}`)
      const seed: Record<string, boolean> = {}
      for (const k of keys) seed[k] = true
      setAnswerTypingPaused(keys.length > 0 ? seed : {})
    } else {
      setAnswerTypingPaused({})
    }
    setAnswerRevealJumpPopoverSlideIndex(null)
    answerRevealJumpAnchorRef.current = null
    pauseBeforeAnswerRevealPopoverRef.current = null

    prevSlideIndexForTypingPauseRef.current = currentIndex
    // Chỉ chạy khi đổi slide / đổi phiên: `slides` lấy từ closure render này (không liệt kê trong deps để tránh reset khi chỉ sửa nội dung).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- slides chỉ cần đúng khi currentIndex/worksheetId/curriculumId đổi
  }, [currentIndex, worksheetId, examCode, curriculumId])


  /** Tăng segment hiển thị cho HS (GV màn hình đồng bộ tiến độ gõ) */
  useEffect(() => {
    if (!(worksheetId || examCode) && !curriculumId) return
    const ms = Math.max(15, answerTypingSpeedMs)
    const id = window.setInterval(() => {
      setAnswerRevealProgress((prev) => {
        const slide = slides[currentIndex]
        if (!slide?.blocks?.length) return prev

        const next = { ...prev }
        // Một tick chỉ +1 segment cho **một** block: block đầu tiên (trên xuống) chưa gõ xong.
        // Tránh slide ghép nhiều block gõ song song hàng loạt.
        let targetBi = -1
        for (let bi = 0; bi < slide.blocks.length; bi++) {
          const b = slide.blocks[bi]
          const shouldTypeBySegments = worksheetId || examCode
            ? worksheetAnswerSegmentCount(b.content ?? '') > 0
            : !!curriculumId
          if (!shouldTypeBySegments) continue
          const key = `${currentIndex}-${bi}`
          if (answerVisibility[key] === false) continue
          if (answerTypingPaused[key] === true) break
          const typingOn = answerTypingEnabled[key] !== false
          if (!typingOn) continue
          const total = worksheetAnswerSegmentCount(b.content ?? '')
          const cur = next[key] ?? 0
          if (cur < total) {
            targetBi = bi
            break
          }
        }
        if (targetBi < 0) return prev
        const tKey = `${currentIndex}-${targetBi}`
        const tCur = next[tKey] ?? 0
        next[tKey] = tCur + 1
        return next
      })
    }, ms)
    return () => window.clearInterval(id)
  }, [worksheetId, examCode, curriculumId, answerTypingSpeedMs, currentIndex, slides, answerVisibility, answerTypingEnabled, answerTypingPaused])

  /** Nhịp gõ chạy trên từng máy. Mạng chỉ hiệu chỉnh thưa và gửi lệnh bấm. */
  useEffect(() => {
    if (!(worksheetId || examCode)) return
    if (!typingDriverRef.current) return
    const linked = Boolean(phoneBoard.phoneSessionId || phoneFollowerId)
    if (!studentViewOpened && !linked) return
    if (typingHeartbeatTimerRef.current != null) return
    typingHeartbeatTimerRef.current = window.setTimeout(() => {
      typingHeartbeatTimerRef.current = null
      if (!typingDriverRef.current) return
      sendToStudentView({
        type: 'worksheet-answer-reveal',
        worksheetAnswerReveal: answerRevealProgressRef.current,
        worksheetAnswerTypingPaused: answerTypingPausedRef.current,
        worksheetAnswerTypingEnabled: answerTypingEnabledRef.current,
        answerVisibility: answerVisibilityRef.current,
        typingSpeedMs: answerTypingSpeedMsRef.current,
        typingOn: worksheetTypingEffectsGloballyEnabled,
        currentIndex: currentIndexRef.current,
        control: false,
        typingExact: false,
      })
    }, 280)
  }, [answerRevealProgress, answerTypingPaused, answerVisibility, answerTypingEnabled, answerTypingSpeedMs, worksheetTypingEffectsGloballyEnabled, currentIndex, worksheetId, examCode, studentViewOpened, phoneBoard.phoneSessionId, phoneFollowerId, sendToStudentView])

  useEffect(() => {
    if (!(worksheetId || examCode)) return
    if (suppressTypingPublishRef.current) {
      suppressTypingPublishRef.current = false
      return
    }
    const linked = Boolean(phoneBoard.phoneSessionId || phoneFollowerId)
    if (!studentViewOpened && !linked) return
    typingDriverRef.current = true
    sendToStudentView({
      type: 'worksheet-answer-reveal',
      worksheetAnswerReveal: answerRevealProgressRef.current,
      worksheetAnswerTypingPaused: answerTypingPausedRef.current,
      worksheetAnswerTypingEnabled: answerTypingEnabledRef.current,
      answerVisibility: answerVisibilityRef.current,
      typingSpeedMs: answerTypingSpeedMsRef.current,
      typingOn: worksheetTypingEffectsGloballyEnabled,
      currentIndex: currentIndexRef.current,
      control: true,
      typingExact: false,
    })
  }, [answerTypingPaused, answerVisibility, answerTypingEnabled, answerTypingSpeedMs, worksheetTypingEffectsGloballyEnabled, worksheetId, examCode, studentViewOpened, phoneBoard.phoneSessionId, phoneFollowerId, sendToStudentView])

  /** Đồng bộ định kỳ sang học sinh khi cửa sổ mở – đảm bảo visual (đồ thị từ ô nhập) luôn cập nhật */
  useEffect(() => {
    if (!studentViewOpened || slides.length === 0) return
    const id = window.setInterval(() => sendCurriculumDataToStudent(slides, currentIndex), 2000)
    return () => window.clearInterval(id)
  }, [studentViewOpened, slides, currentIndex, sendCurriculumDataToStudent])

  const commitCurrentSlideDraft = useCallback(() => {
    if (!slides.length) return { nextSlides: slides, changed: false }
    const slideIndex = currentIndex
    const currentSlide = slides[slideIndex]
    if (!currentSlide) return { nextSlides: slides, changed: false }
    const hasInlineDraft =
      editingTitle === slideIndex ||
      editingHeader?.slideIndex === slideIndex ||
      editingBlock?.slideIndex === slideIndex ||
      notesDirty ||
      visualInputsDirty
    if (!hasInlineDraft) return { nextSlides: slides, changed: false }

    let changed = false
    let titleChanged = false
    let blocksChanged = false
    let notesChanged = false
    let nextSlide = currentSlide

    if (editingTitle === slideIndex && editingTitleValue !== (currentSlide.title ?? '')) {
      nextSlide = { ...nextSlide, title: editingTitleValue }
      changed = true
      titleChanged = true
    }

    const baseBlocks = Array.isArray(nextSlide.blocks) ? nextSlide.blocks : (nextSlide.content ? parseContentToBlocks(nextSlide.content) : [])
    let updatedBlocks = baseBlocks
    const ensureBlocksCopy = () => {
      if (updatedBlocks === baseBlocks) updatedBlocks = baseBlocks.map((b) => ({ ...b }))
    }

    if (editingHeader?.slideIndex === slideIndex) {
      const bi = editingHeader.blockIndex
      if (bi >= 0 && bi < updatedBlocks.length && (updatedBlocks[bi]?.header ?? '') !== editingHeaderValue) {
        ensureBlocksCopy()
        updatedBlocks[bi] = { ...updatedBlocks[bi], header: editingHeaderValue }
        changed = true
        blocksChanged = true
      }
    }

    if (editingBlock?.slideIndex === slideIndex) {
      const bi = editingBlock.blockIndex
      if (bi >= 0 && bi < updatedBlocks.length && (updatedBlocks[bi]?.content ?? '') !== editingValue) {
        ensureBlocksCopy()
        updatedBlocks[bi] = { ...updatedBlocks[bi], content: editingValue }
        changed = true
        blocksChanged = true
      }
    }

    if (blocksChanged) {
      nextSlide = { ...nextSlide, blocks: updatedBlocks, content: '' }
    }

    if (notesDirty && (nextSlide.teacherNotes ?? '') !== notesValue) {
      nextSlide = { ...nextSlide, teacherNotes: notesValue }
      changed = true
      notesChanged = true
    }

    if (!changed) {
      if (visualInputsDirty && curriculumId) void persistSlidesRef.current(slides)
      if (visualInputsDirty) setVisualInputsDirty(false)
      return { nextSlides: slides, changed: false }
    }

    const nextSlides = slides.map((s, i) => (i === slideIndex ? nextSlide : s))
    setSlides(nextSlides)
    if (curriculumId) void persistSlidesRef.current(nextSlides)

    if (titleChanged && window.opener) {
      window.opener.postMessage({ type: 'update-slide-title', slideIndex, title: nextSlide.title ?? '' }, window.location.origin)
    }
    if (blocksChanged && window.opener) {
      window.opener.postMessage({ type: 'update-slide-blocks', slideIndex, blocks: updatedBlocks }, window.location.origin)
    }
    if (notesChanged && window.opener) {
      window.opener.postMessage({ type: 'update-notes', slideIndex, teacherNotes: notesValue }, window.location.origin)
    }
    sendCurriculumDataToStudent(nextSlides, slideIndex)

    if (editingTitle === slideIndex) setEditingTitle(null)
    if (editingHeader?.slideIndex === slideIndex) setEditingHeader(null)
    if (editingBlock?.slideIndex === slideIndex) setEditingBlock(null)
    if (notesChanged) setNotesDirty(false)
    if (visualInputsDirty) setVisualInputsDirty(false)

    return { nextSlides, changed: true }
  }, [
    slides,
    currentIndex,
    editingTitle,
    editingTitleValue,
    editingHeader,
    editingHeaderValue,
    editingBlock,
    editingValue,
    notesValue,
    notesDirty,
    visualInputsDirty,
    curriculumId,
    sendCurriculumDataToStudent,
  ])

  const sendSlideControl = useCallback((action: 'slide-prev' | 'slide-next') => {
    commitCurrentSlideDraft()
    const nextIndex = action === 'slide-next'
      ? Math.min(currentIndex + 1, slides.length - 1)
      : Math.max(currentIndex - 1, 0)
    phoneBoard.holdSlide(nextIndex)
    typingClaimedRef.current = true
    typingDriverRef.current = true
    setCurrentIndex(nextIndex)
    if (window.opener) window.opener.postMessage({ type: action }, window.location.origin)
    sendToStudentView({ type: 'slide-go', index: nextIndex })
  }, [commitCurrentSlideDraft, currentIndex, slides.length, phoneBoard.holdSlide, sendToStudentView])
  const goExpandedImage = useCallback((direction: -1 | 1) => {
    setTeacherExpandedCellIndex(null)
    sendSlideControl(direction > 0 ? 'slide-next' : 'slide-prev')
  }, [sendSlideControl])
  const expandedImageSwipe = useExpandedImageSwipe(
    () => goExpandedImage(-1),
    () => goExpandedImage(1),
  )

  useEffect(() => {
    const linked = Boolean(phoneBoard.phoneSessionId || phoneFollowerId)
    if (!studentViewOpened && !linked) return
    if (linked && !timerHostRef.current) return
    sendToStudentView({ type: 'teacher-timer-sync', seconds: teacherTimerSeconds, running: teacherTimerRunning })
  }, [studentViewOpened, phoneBoard.phoneSessionId, phoneFollowerId, teacherTimerSeconds, teacherTimerRunning, sendToStudentView])

  useEffect(() => {
    if (!studentViewOpened && !phoneBoard.phoneSessionId && !phoneFollowerId) return
    const pane = leftPanelMode === 'whiteboard' ? 'whiteboard' : 'visual'
    sendToStudentView({
      type: 'student-curriculum-left-pane',
      pane,
      panel: leftPanelMode === 'whiteboard' ? 'whiteboard' : leftPanelMode,
    })
    if (leftPanelMode !== 'whiteboard') return
    const wb = phoneBoard.whiteboardStateRef.current
    sendToStudentView({ type: 'whiteboard-sync', objects: wb.objects, camera: wb.camera, grid: wb.grid })
  }, [studentViewOpened, leftPanelMode, phoneBoard.phoneSessionId, phoneFollowerId, phoneBoard.whiteboardStateRef, sendToStudentView])

  const persistSlidesRef = useRef<(s: SlideItem[]) => Promise<void>>(async () => {})
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())
  const lastRequestedSaveIdRef = useRef(0)
  useEffect(() => {
    persistSlidesRef.current = async (updatedSlides: SlideItem[]) => {
      if (!curriculumId || updatedSlides.length === 0) return
      const requestId = ++lastRequestedSaveIdRef.current
      const payload = updatedSlides.map((s) => ({
        title: s.title,
        blocks: (s.blocks || []).map((b) => ({ header: b.header ?? 'Nội dung', content: b.content ?? '' })),
        imageUrl: s.imageUrl,
        visualEmbed: s.visualEmbed,
        visualLayout: s.visualLayout,
        visualCells: s.visualCells,
        visualInput1: s.visualInput1,
        visualInput2: s.visualInput2,
        visualInput3: s.visualInput3,
        visualInput4: s.visualInput4,
        teacherNotes: s.teacherNotes,
      }))
      saveQueueRef.current = saveQueueRef.current
        .catch(() => {})
        .then(async () => {
          // Bỏ qua request cũ; luôn ưu tiên snapshot mới nhất.
          if (requestId !== lastRequestedSaveIdRef.current) return
          if (slideMode === 'personal' || slideMode === 'original') {
            const r = await saveUserCustomizedSlides({ curriculumId, slides: payload })
            if (r?.error) toast({ title: tr('Lỗi lưu', 'Save error', '保存错误', '保存エラー', '저장 오류'), description: r.error, variant: 'destructive' })
            else { toast({ title: tr('Đã lưu', 'Saved', '已保存', '保存しました', '저장됨'), duration: 1500 }) }
          } else if (slideMode === 'shared' || !slideMode) {
            const r = await saveSlidesToCurriculum({ curriculumId, topic: topic || 'Bài giảng', subjectId: 'toan', gradeLevelId: 'lop-6', slides: payload })
            if (r?.error) toast({ title: tr('Lỗi lưu', 'Save error', '保存错误', '保存エラー', '저장 오류'), description: r.error, variant: 'destructive' })
            else { toast({ title: tr('Đã lưu', 'Saved', '已保存', '保存しました', '저장됨'), duration: 1500 }) }
          }
        })
      await saveQueueRef.current
    }
  }, [curriculumId, slideMode, topic, toast, tr])
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(getPresentationBroadcastChannelName(presentationSyncId))
    syncChannelRef.current = channel
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'student-viewer-ready') {
        setStudentViewerReady(true)
        flushPendingProjectorRef.current(studentViewWindowRef.current)
        return
      }
      if (event.data?.type === 'presentation-full-slide' && typeof event.data.full === 'boolean') {
        if (event.data.full === fullSlideRef.current) return
        fullSlideRef.current = event.data.full
        setFullSlide(event.data.full)
        sendToStudentView({ type: 'presentation-full-slide', full: event.data.full })
        return
      }
      if (event.data?.type !== 'request-curriculum' || !content) return
      channel.postMessage({
        type: 'curriculum-data',
        fullSlide: fullSlideRef.current,
        content,
        topic,
        currentIndex,
        curriculumId: curriculumId ?? null,
        scanExamCode: examCode || null,
        scanWorksheetId: examCode ? null : (worksheetId || null),
        slideMode: slideMode ?? null,
        personalViewSubMode,
        hasOriginalSlides,
        slides: slides.map((s, i) => toStudentSlidePayload(s, i)),
        teacherTimerSeconds,
        teacherTimerRunning,
        worksheetId: isWorksheetSlideMode,
        worksheetAnswerReveal: (worksheetId || examCode || curriculumId) ? answerRevealProgress : undefined,
        worksheetAnswerTypingEnabled: (worksheetId || examCode || curriculumId) ? answerTypingEnabled : undefined,
        worksheetStemTypingEnabled: (worksheetId || examCode) ? worksheetTypingEffectsGloballyEnabled : undefined,
      teacherSlideLeftPane: leftPanelMode === 'whiteboard' ? 'whiteboard' : 'visual',
        ...(!(worksheetId || examCode) ? { studentCurriculumRightMode: studentCurriculumRemoteMode } : {}),
      })
      channel.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' })
      channel.postMessage({ type: 'presentation-full-slide', full: fullSlideRef.current })
      channel.postMessage({ type: 'set-auto-play', value: remoteAutoPlay })
      channel.postMessage({ type: 'set-auto-play-interval', ms: remoteAutoPlayIntervalMs })
      if (visualFullscreenOpen)
        channel.postMessage({
          type: 'visual-fullscreen-open',
          cellIndex: typeof teacherExpandedCellIndex === 'number' ? teacherExpandedCellIndex : undefined,
        })
      else channel.postMessage({ type: 'visual-fullscreen-close' })
      channel.postMessage({ type: 'quiz-popup-open', value: quizPopupOpen })
      if (quizPopupOpen) {
        const scrollEl = document.querySelector('[data-quiz-popup-scroll]') as HTMLElement | null
        if (scrollEl) channel.postMessage({ type: 'quiz-popup-scroll', scrollTop: scrollEl.scrollTop })
      }
      Object.entries(quizSessionData).forEach(([key, data]) => {
        const [si, bi] = key.split('-').map(Number)
        if (!isNaN(si) && !isNaN(bi)) channel.postMessage({ type: 'quiz-session-code', slideIndex: si, blockIndex: bi, sessionCode: data.sessionCode, quizDurationSeconds: data.quizDurationSeconds })
      })
      Object.entries(quizSessionSettings).forEach(([key, settings]) => {
        const [si, bi] = key.split('-').map(Number)
        if (!isNaN(si) && !isNaN(bi)) channel.postMessage({ type: 'quiz-session-settings', slideIndex: si, blockIndex: bi, quizDurationSeconds: settings.quizDurationSeconds, autoRevealOnTimerEnd: settings.autoRevealOnTimerEnd })
      })
    }
    channel.addEventListener('message', onMessage)
    return () => {
      channel.removeEventListener('message', onMessage)
      channel.close()
      if (syncChannelRef.current === channel) syncChannelRef.current = null
    }
  }, [presentationSyncId, content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, slides, teacherTimerSeconds, teacherTimerRunning, remoteAutoPlay, remoteAutoPlayIntervalMs, visualFullscreenOpen, teacherExpandedCellIndex, quizPopupOpen, quizSessionData, quizSessionSettings, toStudentSlidePayload, worksheetId, examCode, isWorksheetSlideMode, answerRevealProgress, answerTypingEnabled, worksheetTypingEffectsGloballyEnabled, studentCurriculumRemoteMode, leftPanelMode])

  const openTeacherVisualFullscreen = useCallback((cellIndex?: number) => {
    setTeacherExpandedCellIndex(typeof cellIndex === 'number' ? cellIndex : null)
    setVisualFullscreenOpen(true)
    const { url: baseSlideUrl, windowName } = getStudentSlideWindowConfig(isWorksheetSlideMode)
    const urlWithSync = studentSlideUrlWithSync(baseSlideUrl, presentationSyncId)
    const kind = isWorksheetSlideMode ? 'worksheet' : 'curriculum'
    const sw = typeof screen !== 'undefined' ? screen.availWidth || 1920 : 1920
    const sh = typeof screen !== 'undefined' ? screen.availHeight || 1080 : 1080
    const features = `width=${sw},height=${sh},left=0,top=0,scrollbars=no,resizable=yes`
    let targetWin: Window | null = studentViewWindowRef.current
    if (!targetWin || targetWin.closed) targetWin = window.open('', windowName)
    if (targetWin && !targetWin.closed) {
      try {
        const path = targetWin.location.pathname || ''
        const syncOk = new URLSearchParams(targetWin.location.search || '').get('sync') === presentationSyncId
        if (isPathMatchingStudentSlideKind(path, kind) && syncOk) targetWin.focus()
        else targetWin.location.href = urlWithSync
      } catch {
        targetWin = window.open(urlWithSync, windowName, features)
      }
    } else {
      targetWin = window.open(urlWithSync, windowName, features)
    }
    if (targetWin) {
      studentViewWindowRef.current = targetWin
      try { targetWin.focus() } catch { /* ignore */ }
      const focusRetry = () => { try { targetWin?.focus() } catch { /* ignore */ } }
      setTimeout(focusRetry, 50)
      setTimeout(focusRetry, 150)
    }
    const pushVisualOpen = () => {
      if (!targetWin || targetWin.closed) return
      try {
        targetWin.postMessage(
          {
            type: 'curriculum-data',
            fullSlide: fullSlideRef.current,
            content,
            topic,
            currentIndex,
            curriculumId: curriculumId ?? null,
            scanExamCode: examCode || null,
            scanWorksheetId: examCode ? null : (worksheetId || null),
            slideMode: slideMode ?? null,
            personalViewSubMode,
            hasOriginalSlides,
            slides: slides.map(toStudentSlidePayload),
            teacherTimerSeconds,
            teacherTimerRunning,
            worksheetId: isWorksheetSlideMode,
            worksheetAnswerReveal: (worksheetId || examCode || curriculumId) ? answerRevealProgress : undefined,
            worksheetAnswerTypingEnabled: (worksheetId || examCode || curriculumId) ? answerTypingEnabled : undefined,
            worksheetStemTypingEnabled: (worksheetId || examCode) ? worksheetTypingEffectsGloballyEnabled : undefined,
      teacherSlideLeftPane: leftPanelMode === 'whiteboard' ? 'whiteboard' : 'visual',
            ...(!(worksheetId || examCode) ? { studentCurriculumRightMode: studentCurriculumRemoteMode } : {}),
          },
          window.location.origin
        )
        targetWin.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' }, window.location.origin)
        targetWin.postMessage({ type: 'visual-fullscreen-open', cellIndex: typeof cellIndex === 'number' ? cellIndex : undefined }, window.location.origin)
      } catch {
        /* ignore */
      }
    }
    pushVisualOpen()
    setTimeout(pushVisualOpen, 150)
    setTimeout(pushVisualOpen, 700)
    const openMsg = { type: 'visual-fullscreen-open', cellIndex: typeof cellIndex === 'number' ? cellIndex : undefined } as const
    sendToStudentView({ type: 'presentation-mode', mode: 'slide-interaction' })
    sendToStudentView(openMsg)
    setTimeout(() => {
      sendToStudentView({ type: 'presentation-mode', mode: 'slide-interaction' })
      sendToStudentView(openMsg)
    }, 120)
    setTimeout(() => {
      sendToStudentView({ type: 'presentation-mode', mode: 'slide-interaction' })
      sendToStudentView(openMsg)
    }, 650)
  }, [sendToStudentView, content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, slides, teacherTimerSeconds, teacherTimerRunning, worksheetId, examCode, isWorksheetSlideMode, answerRevealProgress, answerTypingEnabled, worksheetTypingEffectsGloballyEnabled, toStudentSlidePayload, presentationSyncId, studentCurriculumRemoteMode, leftPanelMode])

  const closeTeacherVisualFullscreen = useCallback(() => {
    setVisualFullscreenOpen(false)
    setTeacherExpandedCellIndex(null)
    sendToStudentView({ type: 'visual-fullscreen-close' })
  }, [sendToStudentView])

  useEffect(() => {
    sendToStudentView({ type: 'quiz-popup-open', value: quizPopupOpen })
  }, [quizPopupOpen, sendToStudentView])

  useEffect(() => {
    if (!quizPopupOpen) studentMouseRef.current?.hide()
  }, [quizPopupOpen])

  const openQuizPopupFresh = useCallback(() => {
    setQuizSessionData((prev) => {
      const next = { ...prev }
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${currentIndex}-`)) delete next[k]
      }
      return next
    })
    setQuizSessionSettings((prev) => {
      const next = { ...prev }
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${currentIndex}-`)) delete next[k]
      }
      return next
    })
    sendToStudentView({ type: 'quiz-session-reset-slide', slideIndex: currentIndex })
    setQuizPopupOpen(true)
  }, [currentIndex, sendToStudentView])

  useEffect(() => {
    if (!quizPopupOpen) return
    let cancelled = false
    let throttleId: ReturnType<typeof setTimeout> | null = null
    let lastSent = 0
    const THROTTLE_MS = 80
    let scrollEl: HTMLElement | null = null
    let attached = false
    const sendScroll = () => {
      if (!scrollEl || cancelled) return
      if (quizPopupScrollApplyingRef.current) return
      const now = Date.now()
      if (now - lastSent < THROTTLE_MS) {
        if (throttleId == null) {
          throttleId = setTimeout(() => {
            throttleId = null
            lastSent = Date.now()
            if (cancelled || !scrollEl || quizPopupScrollApplyingRef.current) return
            sendToStudentView({ type: 'quiz-popup-scroll', scrollTop: scrollEl!.scrollTop })
          }, THROTTLE_MS - (now - lastSent))
        }
        return
      }
      lastSent = now
      sendToStudentView({ type: 'quiz-popup-scroll', scrollTop: scrollEl!.scrollTop })
    }
    const attach = () => {
      if (cancelled || attached) return
      const el = document.querySelector('[data-quiz-popup-scroll]') as HTMLElement | null
      if (!el) return
      scrollEl = el
      attached = true
      sendScroll()
      el.addEventListener('scroll', sendScroll, { passive: true })
    }
    attach()
    const t1 = setTimeout(attach, 50)
    const t2 = setTimeout(attach, 150)
    const t3 = setTimeout(attach, 400)
    return () => {
      cancelled = true
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
      if (throttleId != null) clearTimeout(throttleId)
      if (scrollEl) scrollEl.removeEventListener('scroll', sendScroll)
    }
  }, [quizPopupOpen, sendToStudentView])

  useEffect(() => {
    const getQuizPopupRect = () => {
      const el = document.querySelector('[data-quiz-popup]')
      return el ? (el as HTMLElement).getBoundingClientRect() : null
    }
    const sendPointerMove = (e: MouseEvent | PointerEvent) => {
      try {
        const anchor = (e.target as HTMLElement | null)?.closest('[data-pointer-sync-id]') as HTMLElement | null
        const id = anchor?.getAttribute('data-pointer-sync-id') || ''
        if (id.startsWith('ctrl-')) {
          const rect = anchor!.getBoundingClientRect()
          if (rect.width > 0 && rect.height > 0) {
            sendToStudentView({
              type: 'mouse-pos',
              syncAnchor: id,
              relX: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
              relY: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
            })
            return
          }
        }
      } catch { /* ignore */ }
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      if (quizPopupOpen) {
        const rect = getQuizPopupRect()
        if (rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          const relX = rect.right - e.clientX
          const relY = e.clientY - rect.top
          sendToStudentView({ type: 'mouse-pos', quizPopup: true, relX, relY })
          return
        }
      }
      if (visualFullscreenOpen && teacherVisualFrameRef.current) {
        const frame = teacherVisualFrameRef.current
        const children = Array.from(frame.children) as HTMLElement[]
        let sent = false
        for (let i = 0; i < children.length; i++) {
          const cell = children[i]
          const rect = cell.getBoundingClientRect()
          if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
            const img = cell.querySelector('img')
            if (img?.complete && img.naturalWidth > 0) {
              const vis = getVisibleImageBounds(img)
              const cx = vis.left + vis.width / 2
              const cy = vis.top + vis.height / 2
              const dx = e.clientX - cx
              const dy = e.clientY - cy
              sendToStudentView({
                type: 'mouse-pos',
                visualFrame: true,
                imageCenter: true,
                cellIndex: i,
                dxFromCenter: dx,
                dyFromCenter: dy,
                visW: vis.width,
                visH: vis.height,
              })
            } else {
              const cx = rect.left + rect.width / 2
              const cy = rect.top + rect.height / 2
              sendToStudentView({
                type: 'mouse-pos',
                visualFrame: true,
                imageCenter: true,
                cellIndex: i,
                dxFromCenter: e.clientX - cx,
                dyFromCenter: e.clientY - cy,
                visW: rect.width,
                visH: rect.height,
              })
            }
            sent = true
            break
          }
        }
        if (!sent) {
          const overlay = teacherVisualOverlayRef.current
          const rect = overlay ? overlay.getBoundingClientRect() : frame.getBoundingClientRect()
          const relXRaw = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5
          const relYRaw = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5
          const relX = Math.max(0, Math.min(1, relXRaw))
          const relY = Math.max(0, Math.min(1, relYRaw))
          sendToStudentView({ type: 'mouse-pos', visualFrame: true, overlayRel: !!overlay, relX, relY })
        }
      } else {
        if (teacherSlideContentPaneRef.current && slideViewMode === 'single') {
          const scrollEl = teacherSlideContentPaneRef.current
          const sr = scrollEl.getBoundingClientRect()
          if (e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom) {
            const syncEl = teacherSlidePointerSyncRef.current
            if (syncEl) {
              const pr = syncEl.getBoundingClientRect()
              if (pr.width > 0 && pr.height > 0) {
                const inside =
                  e.clientX >= pr.left &&
                  e.clientX <= pr.right &&
                  e.clientY >= pr.top &&
                  e.clientY <= pr.bottom
                if (inside) {
                  let targetRect = pr
                  let pointerSlideIndex: number | undefined
                  let pointerBlockIndex: number | undefined
                  const proseRoot = (document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[])
                    .map((el) => el.closest('[data-pointer-prose-root]') as HTMLElement | null)
                    .find((el): el is HTMLElement => !!el && syncEl.contains(el))
                  if (proseRoot) {
                    const rr = proseRoot.getBoundingClientRect()
                    if (rr.width > 0 && rr.height > 0) {
                      targetRect = rr
                      const slideRaw = proseRoot.getAttribute('data-slide-index')
                      const blockRaw = proseRoot.getAttribute('data-block-index')
                      const parsedSlide = slideRaw != null ? Number(slideRaw) : Number.NaN
                      const parsedBlock = blockRaw != null ? Number(blockRaw) : Number.NaN
                      if (Number.isFinite(parsedSlide)) pointerSlideIndex = parsedSlide
                      if (Number.isFinite(parsedBlock)) pointerBlockIndex = parsedBlock
                    }
                  }
                  const relX = (e.clientX - targetRect.left) / targetRect.width
                  const relY = (e.clientY - targetRect.top) / targetRect.height
                  sendToStudentView({
                    type: 'mouse-pos',
                    slideContentPane: true,
                    slidePointerBody: true,
                    pointerProseBlock: pointerSlideIndex != null && pointerBlockIndex != null,
                    pointerSlideIndex,
                    pointerBlockIndex,
                    relX: Math.max(0, Math.min(1, relX)),
                    relY: Math.max(0, Math.min(1, relY)),
                  })
                  return
                }
              }
            }
            const layoutEl = teacherSlideContentLayoutRef.current
            if (layoutEl) {
              const lr = layoutEl.getBoundingClientRect()
              if (lr.width > 0 && lr.height > 0) {
                const relX = (e.clientX - lr.left) / lr.width
                const relY = (e.clientY - lr.top) / lr.height
                sendToStudentView({
                  type: 'mouse-pos',
                  slideContentPane: true,
                  slidePointerBody: false,
                  relX: Math.max(0, Math.min(1, relX)),
                  relY: Math.max(0, Math.min(1, relY)),
                })
                return
              }
            }
          }
        }
        sendToStudentView({
          type: 'mouse-pos',
          normX: Math.max(0, Math.min(1, e.clientX / w)),
          normY: Math.max(0, Math.min(1, e.clientY / h)),
          xrPx: Math.max(0, w - e.clientX),
          yPx: Math.max(0, Math.min(h, e.clientY)),
        })
      }
    }
    const sendPointerClick = (e: MouseEvent) => {
      const clickTarget = e.target as HTMLElement | null
      const syncEl = clickTarget?.closest('[data-pointer-sync-id]') as HTMLElement | null
      const syncId = syncEl?.getAttribute('data-pointer-sync-id') || ''
      if (syncId.startsWith('ctrl-')) {
        const rect = syncEl!.getBoundingClientRect()
        sendToStudentView({
          type: 'control-press',
          syncAnchor: syncId,
          relX: rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0.5,
          relY: rect.height > 0 ? Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) : 0.5,
        })
        return
      }
      if (clickTarget?.closest('[data-control="xem-học-sinh"]')) return
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      if (quizPopupOpen) {
        const rect = getQuizPopupRect()
        if (rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          const relX = rect.right - e.clientX
          const relY = e.clientY - rect.top
          sendToStudentView({ type: 'mouse-click', quizPopup: true, relX, relY })
          return
        }
      }
      if (visualFullscreenOpen && teacherVisualFrameRef.current) {
        const frame = teacherVisualFrameRef.current
        const children = Array.from(frame.children) as HTMLElement[]
        let sent = false
        for (let i = 0; i < children.length; i++) {
          const cell = children[i]
          const rect = cell.getBoundingClientRect()
          if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
            const img = cell.querySelector('img')
            if (img?.complete && img.naturalWidth > 0) {
              const vis = getVisibleImageBounds(img)
              const cx = vis.left + vis.width / 2
              const cy = vis.top + vis.height / 2
              sendToStudentView({
                type: 'mouse-click',
                visualFrame: true,
                imageCenter: true,
                cellIndex: i,
                dxFromCenter: e.clientX - cx,
                dyFromCenter: e.clientY - cy,
                visW: vis.width,
                visH: vis.height,
              })
            } else {
              const cx = rect.left + rect.width / 2
              const cy = rect.top + rect.height / 2
              sendToStudentView({
                type: 'mouse-click',
                visualFrame: true,
                imageCenter: true,
                cellIndex: i,
                dxFromCenter: e.clientX - cx,
                dyFromCenter: e.clientY - cy,
                visW: rect.width,
                visH: rect.height,
              })
            }
            sent = true
            break
          }
        }
        if (!sent) {
          const overlay = teacherVisualOverlayRef.current
          const rect = overlay ? overlay.getBoundingClientRect() : frame.getBoundingClientRect()
          const relXRaw = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5
          const relYRaw = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5
          const relX = Math.max(0, Math.min(1, relXRaw))
          const relY = Math.max(0, Math.min(1, relYRaw))
          sendToStudentView({ type: 'mouse-click', visualFrame: true, overlayRel: !!overlay, relX, relY })
        }
      } else {
        if (teacherSlideContentPaneRef.current && slideViewMode === 'single') {
          const scrollEl = teacherSlideContentPaneRef.current
          const sr = scrollEl.getBoundingClientRect()
          if (e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom) {
            const syncEl = teacherSlidePointerSyncRef.current
            if (syncEl) {
              const pr = syncEl.getBoundingClientRect()
              if (pr.width > 0 && pr.height > 0) {
                const inside =
                  e.clientX >= pr.left &&
                  e.clientX <= pr.right &&
                  e.clientY >= pr.top &&
                  e.clientY <= pr.bottom
                if (inside) {
                  let targetRect = pr
                  let pointerSlideIndex: number | undefined
                  let pointerBlockIndex: number | undefined
                  const proseRoot = (document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[])
                    .map((el) => el.closest('[data-pointer-prose-root]') as HTMLElement | null)
                    .find((el): el is HTMLElement => !!el && syncEl.contains(el))
                  if (proseRoot) {
                    const rr = proseRoot.getBoundingClientRect()
                    if (rr.width > 0 && rr.height > 0) {
                      targetRect = rr
                      const slideRaw = proseRoot.getAttribute('data-slide-index')
                      const blockRaw = proseRoot.getAttribute('data-block-index')
                      const parsedSlide = slideRaw != null ? Number(slideRaw) : Number.NaN
                      const parsedBlock = blockRaw != null ? Number(blockRaw) : Number.NaN
                      if (Number.isFinite(parsedSlide)) pointerSlideIndex = parsedSlide
                      if (Number.isFinite(parsedBlock)) pointerBlockIndex = parsedBlock
                    }
                  }
                  const relX = (e.clientX - targetRect.left) / targetRect.width
                  const relY = (e.clientY - targetRect.top) / targetRect.height
                  sendToStudentView({
                    type: 'mouse-click',
                    slideContentPane: true,
                    slidePointerBody: true,
                    pointerProseBlock: pointerSlideIndex != null && pointerBlockIndex != null,
                    pointerSlideIndex,
                    pointerBlockIndex,
                    relX: Math.max(0, Math.min(1, relX)),
                    relY: Math.max(0, Math.min(1, relY)),
                  })
                  return
                }
              }
            }
            const layoutEl = teacherSlideContentLayoutRef.current
            if (layoutEl) {
              const lr = layoutEl.getBoundingClientRect()
              if (lr.width > 0 && lr.height > 0) {
                const relX = (e.clientX - lr.left) / lr.width
                const relY = (e.clientY - lr.top) / lr.height
                sendToStudentView({
                  type: 'mouse-click',
                  slideContentPane: true,
                  slidePointerBody: false,
                  relX: Math.max(0, Math.min(1, relX)),
                  relY: Math.max(0, Math.min(1, relY)),
                })
                return
              }
            }
          }
        }
        sendToStudentView({
          type: 'mouse-click',
          normX: Math.max(0, Math.min(1, e.clientX / w)),
          normY: Math.max(0, Math.min(1, e.clientY / h)),
          xrPx: Math.max(0, w - e.clientX),
          yPx: Math.max(0, Math.min(h, e.clientY)),
        })
      }
    }
    const handlePointerMove = bindLatestPointerFrame(sendPointerMove)
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('mousedown', sendPointerClick)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('mousedown', sendPointerClick)
    }
  }, [sendToStudentView, visualFullscreenOpen, quizPopupOpen, slideViewMode])

  useEffect(() => {
    if (!studentViewOpened) return
    if (slideViewMode !== 'single') return
    const el = teacherSlidePointerSyncRef.current ?? teacherSlideContentLayoutRef.current
    if (!el) return
    const emit = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      if (w > 0) sendToStudentView({ type: 'slide-content-layout', layoutW: w })
    }
    emit()
    const ro = new ResizeObserver(() => emit())
    ro.observe(el)
    return () => ro.disconnect()
  }, [studentViewOpened, slideViewMode, sendToStudentView, currentIndex])

  /** Cuộn bài tập (1 slide) → học sinh giữ cùng mốc chữ, không lệch vì bộ gõ chỉ có bên giáo viên. */
  useEffect(() => {
    if (!studentViewOpened || slideViewMode !== 'single') return
    const scrollEl = teacherSlideContentPaneRef.current
    if (!scrollEl) return
    const readAnchor = (): Record<string, unknown> => {
      const paneRect = scrollEl.getBoundingClientRect()
      const line = paneRect.top + scrollEl.clientTop + 1
      const midX = paneRect.left + Math.min(scrollEl.clientWidth * 0.5, Math.max(24, scrollEl.clientWidth - 28))
      const relOf = (el: HTMLElement) => {
        const r = el.getBoundingClientRect()
        if (r.height < 1) return 0
        return (line - r.top) / r.height
      }
      const pack = (el: HTMLElement): Record<string, unknown> | null => {
        const rel = relOf(el)
        if (el.hasAttribute('data-pointer-prose-root')) {
          const slideIndex = Number(el.getAttribute('data-slide-index'))
          const blockIndex = Number(el.getAttribute('data-block-index'))
          if (Number.isFinite(slideIndex) && Number.isFinite(blockIndex)) {
            return { type: 'chain-pane-scroll', anchor: 'prose', slideIndex, blockIndex, rel }
          }
        }
        if (el.hasAttribute('data-pointer-sync-id')) {
          const syncId = el.getAttribute('data-pointer-sync-id') || ''
          if (/^slide-[\w-]+$/.test(syncId)) {
            return { type: 'chain-pane-scroll', anchor: 'sync', syncId, rel }
          }
        }
        return null
      }
      const fromPoint = () => {
        const stack = document.elementsFromPoint(midX, Math.min(line + 1, paneRect.bottom - 2))
        for (const node of stack) {
          if (!(node instanceof HTMLElement) || !scrollEl.contains(node)) continue
          if (node.closest('[data-teacher-chrome]')) continue
          const sync = node.closest('[data-pointer-sync-id]') as HTMLElement | null
          if (sync && scrollEl.contains(sync)) {
            const packed = pack(sync)
            if (packed) return packed
          }
          const prose = node.closest('[data-pointer-prose-root]') as HTMLElement | null
          if (prose && scrollEl.contains(prose)) {
            const packed = pack(prose)
            if (packed) return packed
          }
        }
        return null
      }
      const hit = fromPoint()
      if (hit) return hit
      let nextTop = Infinity
      let nextEl: HTMLElement | null = null
      scrollEl.querySelectorAll('[data-pointer-sync-id], [data-pointer-prose-root]').forEach((node) => {
        const el = node as HTMLElement
        if (el.closest('[data-teacher-chrome]')) return
        const top = el.getBoundingClientRect().top
        if (top >= line - 1 && top < nextTop) {
          nextTop = top
          nextEl = el
        }
      })
      if (nextEl) {
        const packed = pack(nextEl)
        if (packed) return packed
      }
      const layout = teacherSlideContentLayoutRef.current
      if (layout && scrollEl.contains(layout)) {
        const r = layout.getBoundingClientRect()
        if (r.height > 1) {
          const rel = r.bottom <= line ? 1 : (line - r.top) / r.height
          return { type: 'chain-pane-scroll', anchor: 'layout', rel }
        }
      }
      return { type: 'chain-pane-scroll', anchor: 'start', rel: 0 }
    }
    let timer: number | null = null
    let lastSent = 0
    const emit = () => {
      const now = Date.now()
      const wait = 32 - (now - lastSent)
      const fire = () => {
        lastSent = Date.now()
        timer = null
        sendToStudentView(readAnchor())
      }
      if (wait <= 0) {
        if (timer != null) {
          window.clearTimeout(timer)
          timer = null
        }
        fire()
        return
      }
      if (timer != null) return
      timer = window.setTimeout(fire, wait)
    }
    emit()
    const retrySoon = window.setTimeout(emit, 140)
    const retryLater = window.setTimeout(emit, 420)
    scrollEl.addEventListener('scroll', emit, { passive: true })
    const ro = new ResizeObserver(() => emit())
    ro.observe(scrollEl)
    const content = scrollEl.firstElementChild
    if (content) ro.observe(content)
    return () => {
      window.clearTimeout(retrySoon)
      window.clearTimeout(retryLater)
      if (timer != null) window.clearTimeout(timer)
      scrollEl.removeEventListener('scroll', emit)
      ro.disconnect()
    }
  }, [studentViewOpened, slideViewMode, currentIndex, slides.length, sendToStudentView])

  const studentSlideWindowIsLive = useCallback((w: Window | null): w is Window => {
    if (!w || w.closed) return false
    try {
      const kind = isWorksheetSlideMode ? 'worksheet' : 'curriculum'
      const path = w.location.pathname || ''
      const syncOk = new URLSearchParams(w.location.search || '').get('sync') === presentationSyncId
      return isPathMatchingStudentSlideKind(path, kind) && syncOk && w.document.readyState === 'complete'
    } catch {
      return false
    }
  }, [isWorksheetSlideMode, presentationSyncId])

  const activateStudentProjector = useCallback((w: Window) => {
    if (!w || w.closed) return
    if (projectorBusyRef.current) return
    projectorBusyRef.current = true
    window.setTimeout(() => {
      projectorBusyRef.current = false
    }, 1500)
    studentViewWindowRef.current = w
    setStudentViewOpened(true)
    try { w.focus() } catch { /* ignore */ }
    try {
      w.postMessage({ type: 'request-projector-mode' }, window.location.origin)
    } catch { /* ignore */ }
    void moveWindowToExternalScreen(w).catch(() => {})
  }, [])

  const flushPendingProjector = useCallback((w: Window | null) => {
    if (!projectorPendingRef.current) return
    if (!w || w.closed) return
    projectorPendingRef.current = false
    activateStudentProjector(w)
  }, [activateStudentProjector])
  flushPendingProjectorRef.current = flushPendingProjector

  const openStudentView = useCallback(() => {
    if (typeof window === 'undefined') return
    const sw = typeof screen !== 'undefined' ? screen.availWidth || 1920 : 1920
    const sh = typeof screen !== 'undefined' ? screen.availHeight || 1080 : 1080
    const features = `width=${sw},height=${sh},left=0,top=0,scrollbars=no,resizable=yes`
    const { url: baseSlideUrl, windowName } = getStudentSlideWindowConfig(isWorksheetSlideMode)
    const urlWithSync = studentSlideUrlWithSync(baseSlideUrl, presentationSyncId)
    const kind = isWorksheetSlideMode ? 'worksheet' : 'curriculum'
    let targetWin: Window | null = null
    try {
      targetWin = window.open('', windowName)
    } catch {
      targetWin = null
    }
    if (!targetWin || targetWin.closed) {
      targetWin = window.open(urlWithSync, windowName, features)
    }
    if (!targetWin) {
      setStudentViewOpened(false)
      setStudentViewerReady(false)
      phoneBoard.setPhoneRemoteOpen(false)
      projectorPendingRef.current = false
      toast({
        title: tr('Không mở được giao diện học sinh', 'Cannot open student view', '无法打开学生界面', '生徒画面を開けません', '학생 화면을 열 수 없습니다'),
        description: tr('Trình duyệt đã chặn popup hoặc quyền focus cửa sổ.', 'Popup or window-focus permission was blocked by browser.', '浏览器阻止了弹窗或窗口聚焦权限。', 'ブラウザがポップアップまたはフォーカス権限をブロックしました。', '브라우저가 팝업 또는 창 포커스 권한을 차단했습니다.'),
        variant: 'destructive',
      })
      return
    }
    studentViewWindowRef.current = targetWin
    setStudentViewOpened(true)

    // Cùng phương thức với chiều Học sinh -> Giáo viên:
    // dùng named window trước, nếu sai URL thì điều hướng một lần.
    let navigated = false
    try {
      const path = targetWin.location.pathname || ''
      const syncOk = new URLSearchParams(targetWin.location.search || '').get('sync') === presentationSyncId
      if (!isPathMatchingStudentSlideKind(path, kind) || !syncOk) {
        targetWin.location.href = urlWithSync
        navigated = true
      }
    } catch {
      /* ignore access errors */
    }

    try {
      targetWin.focus()
    } catch {
      toast({
        title: tr('Đã mở nhưng chưa focus được', 'Opened but cannot focus yet', '已打开但暂时无法聚焦', '開けましたがフォーカスできません', '열었지만 아직 포커스할 수 없습니다'),
        description: tr('Bạn có thể chọn cửa sổ học sinh trên taskbar để chuyển ngay.', 'Use taskbar to bring student window to front immediately.', '请在任务栏选择学生窗口以立即切换。', 'タスクバーから生徒ウィンドウを選択してください。', '작업 표시줄에서 학생 창을 선택해 바로 전환하세요.'),
      })
    }

    const sendState = () => {
      try {
        if (targetWin.closed) return
        targetWin.postMessage(
          {
            type: 'curriculum-data',
            fullSlide: fullSlideRef.current,
            content,
            topic,
            currentIndex,
            curriculumId: curriculumId ?? null,
            scanExamCode: examCode || null,
            scanWorksheetId: examCode ? null : (worksheetId || null),
            slideMode: slideMode ?? null,
            personalViewSubMode,
            hasOriginalSlides,
            slides: slides.map(toStudentSlidePayload),
            teacherTimerSeconds,
            teacherTimerRunning,
            worksheetId: isWorksheetSlideMode,
            worksheetAnswerReveal: (worksheetId || examCode || curriculumId) ? answerRevealProgress : undefined,
            worksheetAnswerTypingEnabled: (worksheetId || examCode || curriculumId) ? answerTypingEnabled : undefined,
            worksheetStemTypingEnabled: (worksheetId || examCode) ? worksheetTypingEffectsGloballyEnabled : undefined,
      teacherSlideLeftPane: leftPanelMode === 'whiteboard' ? 'whiteboard' : 'visual',
            ...(!(worksheetId || examCode) ? { studentCurriculumRightMode: studentCurriculumRemoteMode } : {}),
          },
          window.location.origin
        )
        targetWin.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' }, window.location.origin)
        targetWin.postMessage({ type: 'slide-go', index: currentIndex }, window.location.origin)
        if (visualFullscreenOpen) {
          targetWin.postMessage(
            {
              type: 'visual-fullscreen-open',
              cellIndex: typeof teacherExpandedCellIndex === 'number' ? teacherExpandedCellIndex : undefined,
            },
            window.location.origin
          )
        } else {
          targetWin.postMessage({ type: 'visual-fullscreen-close' }, window.location.origin)
        }
        targetWin.postMessage({ type: 'teacher-timer-sync', seconds: teacherTimerSeconds, running: teacherTimerRunning }, window.location.origin)
      } catch {
        /* ignore postMessage errors */
      }
    }
    sendState()
    setTimeout(sendState, 300)
    if (!navigated) flushPendingProjector(targetWin)
  }, [content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, slides, teacherTimerSeconds, teacherTimerRunning, visualFullscreenOpen, teacherExpandedCellIndex, toast, tr, worksheetId, examCode, isWorksheetSlideMode, answerRevealProgress, answerTypingEnabled, worksheetTypingEffectsGloballyEnabled, toStudentSlidePayload, presentationSyncId, studentCurriculumRemoteMode, leftPanelMode, flushPendingProjector])

  const shareStudentWindowToDisplay = useCallback(async () => {
    let target = studentViewWindowRef.current
    if (!target || target.closed) {
      openStudentView()
      target = studentViewWindowRef.current
    }
    const result = await shareStudentWindowOnExternalDisplay(target)
    setStudentDisplayShare(result)
  }, [openStudentView])

  const startStudentProjector = useCallback(() => {
    const existing = studentViewWindowRef.current
    if (studentSlideWindowIsLive(existing)) {
      projectorPendingRef.current = false
      activateStudentProjector(existing)
      return
    }
    projectorPendingRef.current = true
    openStudentView()
  }, [studentSlideWindowIsLive, activateStudentProjector, openStudentView])

  const showAnswerBoard = useCallback((href: string) => {
    if (phoneFollowerId) {
      void fetch('/api/giao-trinh/phone-remote/command', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        keepalive: true,
        body: JSON.stringify({ id: phoneFollowerId, commands: [{ type: 'answer-card-show', href }] }),
      }).catch(() => {})
      return
    }
    const existing = studentViewWindowRef.current
    if (existing && !existing.closed) {
      existing.location.href = href
      try { existing.focus() } catch { /* ignore */ }
      return
    }
    const opened = openDetachedTeacherSlideWindow(href)
    if (opened) studentViewWindowRef.current = opened
  }, [phoneFollowerId])

  const studentAutoOpenedRef = useRef(false)
  useEffect(() => {
    if (studentAutoOpenedRef.current) return
    if (searchParams?.get('hocsinh') !== '1') return
    if (!worksheetId || slides.length === 0) return
    studentAutoOpenedRef.current = true
    openStudentView()
  }, [searchParams, worksheetId, slides.length, openStudentView])

  const viewOpenedStudentView = useCallback(() => {
    if (typeof window === 'undefined') return
    const { windowName } = getStudentSlideWindowConfig(isWorksheetSlideMode)
    let targetWin: Window | null = null
    try {
      targetWin = window.open('', windowName)
    } catch {
      targetWin = studentViewWindowRef.current
    }
    if (!targetWin || targetWin.closed) {
      studentViewWindowRef.current = null
      setStudentViewOpened(false)
      setStudentViewerReady(false)
      phoneBoard.setPhoneRemoteOpen(false)
      toast({
        title: tr('Chưa có giao diện học sinh đang mở', 'Student view is not open yet', '学生界面尚未打开', '生徒画面はまだ開いていません', '학생 화면이 아직 열려 있지 않습니다'),
        description: tr('Hãy bấm "Mở giao diện học sinh" để mở lần đầu.', 'Click "Open student interface" for the first launch.', '请点击“打开学生界面”进行首次打开。', '初回は「生徒画面を開く」を押してください。', '처음에는 "학생 인터페이스 열기"를 눌러 주세요.'),
      })
      return
    }
    studentViewWindowRef.current = targetWin
    setStudentViewOpened(true)
    try {
      targetWin.focus()
    } catch {
      toast({
        title: tr('Đã tìm thấy cửa sổ học sinh', 'Student window found', '已找到学生窗口', '生徒ウィンドウを検出しました', '학생 창을 찾았습니다'),
        description: tr('Trình duyệt chưa cho phép focus ngay. Bạn có thể chọn cửa sổ trên taskbar.', 'Browser did not allow immediate focus. You can select it from taskbar.', '浏览器暂未允许立即聚焦。可在任务栏选择该窗口。', 'ブラウザが即時フォーカスを許可しませんでした。タスクバーから選択できます。', '브라우저가 즉시 포커스를 허용하지 않았습니다. 작업 표시줄에서 선택하세요.'),
      })
    }
  }, [toast, tr, isWorksheetSlideMode])

  const updateCurrentSlideVisualInput = useCallback((key: 'visualInput1' | 'visualInput2' | 'visualInput3' | 'visualInput4', value: string) => {
    visualManualEditedRef.current[currentIndex] = true
    visualAutoFillInitializedRef.current[currentIndex] = true
    if (key !== 'visualInput4' && String(value ?? '').trim().length === 0) {
      const current = visualAutoFillBlockedRef.current[currentIndex] ?? {}
      visualAutoFillBlockedRef.current[currentIndex] = { ...current, [key]: true }
    }
    setVisualInputsDirty(true)
    setSlides((prev) => {
      const next = prev.map((s, i) => (i === currentIndex ? { ...s, [key]: value } : s))
      slidesRef.current = next
      sendCurriculumDataToStudent(next, currentIndex)
      return next
    })
    // Đang gõ thì không lưu ngay; nếu có lần lưu chờ trước đó thì hủy.
    if (visualInputPersistTimeoutRef.current != null) {
      window.clearTimeout(visualInputPersistTimeoutRef.current)
      visualInputPersistTimeoutRef.current = null
    }
  }, [currentIndex, sendCurriculumDataToStudent])

  const handlePasteImageToVisualInput = useCallback(
    (key: 'visualInput1' | 'visualInput2' | 'visualInput3' | 'visualInput4', e: React.ClipboardEvent<HTMLInputElement>) => {
      const items = Array.from(e.clipboardData?.items ?? [])
      const imageItem = items.find((it) => it.kind === 'file' && it.type.startsWith('image/'))
      if (!imageItem) return
      const file = imageItem.getAsFile()
      if (!file) return
      e.preventDefault()
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: tr('Ảnh quá lớn', 'Image too large', '图片过大', '画像が大きすぎます', '이미지가 너무 큽니다'),
          description: tr('Vui lòng dán ảnh dưới 5MB.', 'Please paste an image under 5MB.', '请粘贴小于 5MB 的图片。', '5MB 未満の画像を貼り付けてください。', '5MB 미만 이미지를 붙여넣어 주세요.'),
          variant: 'destructive',
        })
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = String(reader.result ?? '')
        if (!dataUrl.startsWith('data:image/')) return
        updateCurrentSlideVisualInput(key, dataUrl)
        toast({
          title: tr('Đã dán ảnh vào ô Visual', 'Image pasted to Visual field', '已粘贴图片到可视化字段', 'Visual欄に画像を貼り付けました', 'Visual 칸에 이미지 붙여넣기 완료'),
          duration: 1500,
        })
      }
      reader.readAsDataURL(file)
    },
    [toast, tr, updateCurrentSlideVisualInput]
  )

  const persistCurrentVisualInputs = useCallback(() => {
    if (!curriculumId) return
    if (visualInputPersistTimeoutRef.current != null) {
      window.clearTimeout(visualInputPersistTimeoutRef.current)
    }
    // Rời ô xong chờ một chút rồi mới lưu để tránh nháy khi đang thao tác liên tiếp.
    visualInputPersistTimeoutRef.current = window.setTimeout(() => {
      visualInputPersistTimeoutRef.current = null
      setVisualInputsDirty(false)
      void persistSlidesRef.current(slidesRef.current)
    }, 1800)
  }, [curriculumId])

  const sendNotesToParent = useCallback((value: string) => {
    if (window.opener) window.opener.postMessage({ type: 'update-notes', slideIndex: currentIndex, teacherNotes: value }, window.location.origin)
  }, [currentIndex])

  const sendMergeSlides = useCallback((index: number) => {
    if (index < 0 || index >= slides.length - 1) return
    const a = slides[index]
    const b = slides[index + 1]
    const merged: SlideItem = {
      ...a,
      blocks: [...(a.blocks || []), ...(b.blocks || [])],
      teacherNotes: (a.teacherNotes || '') + (b.teacherNotes ? '\n\n' + b.teacherNotes : ''),
    }
    const next = [...slides.slice(0, index), merged, ...slides.slice(index + 2)]
    const nextCurrentIndex = currentIndex === index + 1 ? index : currentIndex > index + 1 ? currentIndex - 1 : currentIndex

    setSlides(next)
    setCurrentIndex(nextCurrentIndex)
    if (curriculumId) void persistSlidesRef.current(next)
    if (window.opener) window.opener.postMessage({ type: 'merge-slides', index }, window.location.origin)
    try {
      const w = studentViewWindowRef.current
      if (w && !w.closed) w.postMessage({ type: 'merge-slides', index }, window.location.origin)
    } catch { /* ignore */ }
    // Đồng bộ full state sau khi gộp để giao diện học sinh không bị lệch slide.
    sendCurriculumDataToStudent(next, nextCurrentIndex)
    toast({ title: tr('Đã gộp 2 slide', 'Merged 2 slides', '已合并2张幻灯片', '2スライドを結合', '2개 슬라이드 병합'), duration: 1500 })
  }, [slides, currentIndex, curriculumId, sendCurriculumDataToStudent, toast, tr])

  const sendSplitSlide = useCallback((index: number, splitAtBlock: number) => {
    const s = slides[index]
    const blks = Array.isArray(s?.blocks) ? s.blocks : (s?.content ? parseContentToBlocks(s.content) : [])
    let firstBlocks: typeof blks
    let secondBlocks: typeof blks
    let secondHeader: string
    if (splitAtBlock === -1 && blks.length === 1) {
      const singleBlock = blks[0]
      const content = singleBlock?.content ?? ''
      const split = splitBlockContentAtQuizBoundary(content)
      if (!split) return
      firstBlocks = [{ header: singleBlock?.header ?? 'Nội dung', content: split.before }]
      secondBlocks = [{ header: singleBlock?.header ?? s.title, content: split.after }]
      secondHeader = singleBlock?.header ?? s.title
    } else if (splitAtBlock >= 0 && splitAtBlock < blks.length - 1) {
      firstBlocks = blks.slice(0, splitAtBlock + 1)
      secondBlocks = blks.slice(splitAtBlock + 1)
      secondHeader = secondBlocks[0]?.header ?? s.title
    } else {
      return
    }
    const slide1: SlideItem = {
      ...s,
      blocks: firstBlocks,
    }
    const slide2: SlideItem = {
      ...s,
      title: secondHeader,
      blocks: secondBlocks,
      teacherNotes: '',
      imageUrl: undefined,
      visualEmbed: undefined,
      visualLayout: undefined,
      visualCells: undefined,
    }
    const next = [...slides.slice(0, index), slide1, slide2, ...slides.slice(index + 1)]
    const nextCurrentIndex = currentIndex > index ? currentIndex + 1 : currentIndex

    setSlides(next)
    setCurrentIndex(nextCurrentIndex)
    if (curriculumId) void persistSlidesRef.current(next)
    if (window.opener) window.opener.postMessage({ type: 'split-slide', index, splitAtBlock }, window.location.origin)
    try {
      const w = studentViewWindowRef.current
      if (w && !w.closed) w.postMessage({ type: 'split-slide', index, splitAtBlock }, window.location.origin)
    } catch { /* ignore */ }
    // Đồng bộ full state sau khi tách để giao diện học sinh cập nhật đúng danh sách slide.
    sendCurriculumDataToStudent(next, nextCurrentIndex)
    setSplitAtBlock(null)
    toast({ title: tr('Đã tách slide', 'Split slide', '已拆分幻灯片', 'スライドを分割', '슬라이드 분할'), duration: 1500 })
  }, [slides, currentIndex, curriculumId, sendCurriculumDataToStudent, toast, tr])

  /** splitAtBlock: -1 = tách tại ranh giới quiz (khi 1 block có quiz + nội dung sau) */
  const sendSplitAtQuiz = useCallback((index: number) => {
    sendSplitSlide(index, -1)
  }, [sendSplitSlide])

  const handleGenerateQuiz = useCallback(async (slideIndex: number, difficulty: 'easy' | 'medium' | 'hard' = 'medium') => {
    const s = slides[slideIndex]
    if (!s) return
    setQuizGenLoading(slideIndex)
    setQuizDifficultyPopoverSlide(null)
    try {
      const blocks = s.blocks ?? parseContentToBlocks((s as { content?: string }).content ?? '')
      const existingCount = getQuizCount(blocks)
      if (existingCount >= 1) return
      const body = {
        curriculumId,
        title: s.title,
        content: blocks.map((b) => b?.content ?? '').join('\n\n'),
        blocks: blocks.map((b) => ({ header: b?.header, content: b?.content ?? '' })),
        difficulty,
        lessonContext: {
          topic,
          allSlideTitles: slides.map((sl) => sl.title || 'Slide'),
          currentSlideIndex: slideIndex,
          totalSlides: slides.length,
        },
      }
      const res = await fetch('/api/slide-generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.markers?.length) return
      const markers = (data.markers as string[]).slice(0, 1)
      if (markers.length === 0) return
      const markerText = markers.join('\n\n')
      const newBlocks = blocks.length > 0 ? blocks.map((b) => ({ ...b })) : [{ header: 'Trắc nghiệm', content: '' }]
      const last = newBlocks[newBlocks.length - 1]
      newBlocks[newBlocks.length - 1] = { ...last, content: last.content ? last.content + '\n\n' + markerText : markerText }
      if (window.opener) {
        window.opener.postMessage({ type: 'update-slide-blocks', slideIndex, blocks: newBlocks }, window.location.origin)
      }
      const updated = slides.map((sl, i) => (i === slideIndex ? { ...sl, blocks: newBlocks } : sl))
      setSlides(updated)
      if (curriculumId) void persistSlidesRef.current(updated)
      sendCurriculumDataToStudent(updated)
    } finally {
      setQuizGenLoading(null)
    }
  }, [slides, topic, curriculumId, sendCurriculumDataToStudent])

  const sendUpdateSlideBlocks = useCallback((slideIndex: number, blocks: Array<{ header?: string; content?: string }>) => {
    if (window.opener) window.opener.postMessage({ type: 'update-slide-blocks', slideIndex, blocks }, window.location.origin)
  }, [])

  const updateSlideBlocksAndPersist = useCallback((slideIndex: number, newBlocks: Array<{ header?: string; content?: string }>, contentOverride?: string) => {
    const updated = slides.map((sl, i) =>
      i === slideIndex ? { ...sl, blocks: newBlocks, ...(contentOverride !== undefined ? { content: contentOverride } : {}) } : sl
    )
    setSlides(updated)
    if (curriculumId) void persistSlidesRef.current(updated)
    sendUpdateSlideBlocks(slideIndex, newBlocks)
    sendCurriculumDataToStudent(updated)
  }, [slides, curriculumId, sendUpdateSlideBlocks, sendCurriculumDataToStudent])

  const handleRemoveEmbed = useCallback((slideIndex: number, blockIndex: number, rawMarker: string) => {
    const s = slides[slideIndex]
    if (!s) return
    const blks = s.blocks ?? (s.content ? parseContentToBlocks(s.content) : [])
    const bl = blks[blockIndex]
    const rawContent = bl?.content ?? (blockIndex === 0 && s.content ? s.content : '')
    if (!rawContent?.includes(rawMarker)) return
    const newContent = rawContent.replace(rawMarker, '')
    const newBlocks = blks.length > 0
      ? blks.map((b, j) => (j === blockIndex ? { ...b, content: newContent } : b))
      : parseContentToBlocks(newContent)
    const updated = slides.map((sl, i) => (i === slideIndex ? { ...sl, blocks: newBlocks, content: blks.length === 0 ? newContent : undefined } : sl))
    setSlides(updated)
    if (curriculumId) void persistSlidesRef.current(updated)
    sendUpdateSlideBlocks(slideIndex, newBlocks)
    sendCurriculumDataToStudent(updated)
    toast({ title: tr('Đã xóa nội dung chèn', 'Embed removed', '已删除嵌入内容', '埋め込みを削除', '삽입 내용 삭제됨'), duration: 1500 })
  }, [slides, curriculumId, sendUpdateSlideBlocks, sendCurriculumDataToStudent, toast, tr])

  const gvWorksheetEditBlocks = useMemo(
    () => parseWorksheetIntoBlocks(worksheetMarkdownSource),
    [worksheetMarkdownSource]
  )

  const resetGvWorksheetEdit = useCallback(() => {
    setGvWorksheetEditFilter(null)
    setGvWorksheetEditBlockIndex(null)
    setGvWorksheetEditBlockContent('')
  }, [])

  const reloadWorksheetSlidesAfterSave = useCallback(async () => {
    const id = worksheetId?.trim()
    if (!id) return
    const r = await fetch(`/api/worksheet/${encodeURIComponent(id)}`)
    const data = await r.json().catch(() => ({}))
    if (data.error) return
    const markdown = data.content_markdown ?? ''
    const qTypes = Array.isArray(data.questions)
      ? (data.questions as Array<{ type?: string }>).map((q) => q.type ?? '')
      : []
    setWorksheetMarkdownSource(markdown)
    setWorksheetQuestionTypes(qTypes)
    const questions = Array.isArray(data.questions) ? data.questions : null
    const aiSlides = questions?.length ? questionsToSlides(questions) : parseWorksheetToSlides(markdown)
    const readable = latexToReadable(markdown)
    const sl = aiSlides.map((s) => ({
      title: s.title,
      blocks: s.blocks ?? [],
      teacherNotes: '',
      content: s.blocks?.map((b) => `${b.header ? `### ${b.header}\n` : ''}${b.content}`).join('\n\n') ?? '',
    }))
    setContent(readable)
    setSlides(sl)
    slidesRef.current = sl
    /* useEffect theo slides + sendCurriculumDataToStudent sẽ đẩy sang HS sau render (content đồng bộ) */
  }, [worksheetId])

  const loadGvWorksheetEditorAtGlobalIndex = useCallback(
    async (globalIdx: number) => {
      const id = worksheetId?.trim()
      if (!id || !worksheetMarkdownSource.trim()) return
      const blocks = parseWorksheetIntoBlocks(worksheetMarkdownSource)
      const block = blocks[globalIdx]
      if (!block) return
      setGvWorksheetEditFilter(block.type)
      setGvWorksheetEditBlockIndex(globalIdx)
      let nextContent = toEditableBlockContent(block.content, block.type === 'essay' ? 'essay' : 'quiz')
      try {
        const res = await fetch(`/api/worksheet/${encodeURIComponent(id)}`)
        const data = await res.json().catch(() => ({}))
        const list = Array.isArray(data?.questions) ? (data.questions as Array<{ type?: string; content_json?: unknown }>) : []
        const sameTypeIdx = blocks.slice(0, globalIdx + 1).filter((b2) => b2.type === block.type).length - 1
        const row = list.filter((q) => q?.type === block.type)[sameTypeIdx]
        if (row && block.type === 'essay') {
          const heading = (nextContent.match(/^([^\n]*Bài\s+\d+[^\n]*)/i)?.[1] ?? '').trim()
          const parts = coalesceEssayParts(
            latexToReadable(getEssayProblem(row.content_json) || ''),
            normalizeSolutionToStr(getEssaySolution(row.content_json))
          )
          nextContent = formatEssayEditText({
            heading,
            problem: parts.problem,
            thinkingGuide: getThinkingGuide(row.content_json),
            solution: parts.solution,
          })
        }
      } catch {
        /* giữ markdown */
      }
      setGvWorksheetEditBlockContent(nextContent)
    },
    [worksheetId, worksheetMarkdownSource]
  )

  const openWorksheetBlockEditorFromSlide = useCallback(
    async (slideIndex: number) => {
      const id = worksheetId?.trim()
      if (!id || !worksheetMarkdownSource.trim()) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: tr('Chưa có dữ liệu phiếu bài tập.', 'No worksheet data.', '无练习数据。', 'ワークシートがありません。', '워크시트 데이터 없음'),
          variant: 'destructive',
        })
        return
      }
      const slide = slides[slideIndex]
      const slideText = slide ? (slide.blocks ?? []).map((bl) => bl.content ?? '').join('\n\n') : ''
      const globalIdx = resolveWorksheetEditBlockGlobalIndex(worksheetMarkdownSource, slideIndex, worksheetQuestionTypes, slideText)
      if (globalIdx == null) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: tr(
            'Không xác định được câu tương ứng trong phiếu.',
            'Could not map this slide to a worksheet question.',
            '无法将此页对应到练习中的题目。',
            'このスライドをワークシートの問題に対応付けできません。',
            '슬라이드를 워크시트 문항과 매칭할 수 없습니다.',
          ),
          variant: 'destructive',
        })
        return
      }
      await loadGvWorksheetEditorAtGlobalIndex(globalIdx)
    },
    [worksheetId, worksheetMarkdownSource, worksheetQuestionTypes, slides, toast, tr, loadGvWorksheetEditorAtGlobalIndex]
  )

  const handleGvSaveWorksheetBlockEdit = useCallback(
    async () => {
      const id = worksheetId?.trim()
      const blockIdx = gvWorksheetEditBlockIndex
      if (!id || blockIdx == null || blockIdx < 0 || blockIdx >= gvWorksheetEditBlocks.length) return
      const block = gvWorksheetEditBlocks[blockIdx]
      const edited = gvWorksheetEditBlockContent
      if (!edited || edited.trim().length < 3) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: tr('Nội dung câu quá ngắn.', 'Question content is too short.', '题目内容太短。', '問題の内容が短すぎます。', '문제 내용이 너무 짧습니다.'),
          variant: 'destructive',
        })
        return
      }
      if (worksheetMarkdownSource.slice(block.startOffset, block.endOffset) === edited) {
        resetGvWorksheetEdit()
        return
      }
      setGvWorksheetEditSaving(true)
      try {
        const newMarkdown = replaceBlockInMarkdown(worksheetMarkdownSource, block, edited)
        const fd = new FormData()
        fd.append('worksheetId', id)
        fd.append('contentMarkdown', newMarkdown)
        const saveRes = await saveWorksheetContent(fd)
        if (saveRes?.error) {
          toast({
            title: tr('Lỗi lưu phiếu', 'Save worksheet failed', '保存练习失败', 'ワークシート保存失敗', '워크시트 저장 실패'),
            description: saveRes.error,
            variant: 'destructive',
          })
          return
        }
        resetGvWorksheetEdit()
        toast({
          title: tr('Đã lưu', 'Saved', '已保存', '保存しました', '저장됨'),
          description: saveRes.personal
            ? tr(
                'Đã lưu bản sửa của bạn. Bạn dùng ngay bản này. Người sau xem cả bản gốc và bản sửa. 7 lần đúng liên tiếp thì thay bản gốc bằng bản sửa. 7 lần sai liên tiếp thì giữ bản gốc và bỏ bản sửa.',
                'Saved your edit. You use it now. Later people can read both versions. 7 correct votes in a row replace the original with the edit. 7 wrong votes in a row keep the original and drop the edit.',
                '已保存你的修改。你现在就用这一版。后面的人可以看原版和修改版。连续 7 次判对则用修改版替换原版。连续 7 次判错则保留原版并丢掉修改。',
                '修正版を保存しました。今すぐこの版を使います。後の人は元の版と修正版を読めます。正しい票が7回続くと修正版が原本になります。誤りの票が7回続くと原本を残し修正版を捨てます。',
                '수정본을 저장했습니다. 지금 이 버전을 씁니다. 다음 사람은 원본과 수정본을 함께 봅니다. 맞음이 7번 연속이면 수정본이 원본이 됩니다. 틀림이 7번 연속이면 원본을 유지하고 수정본을 버립니다.'
              )
            : tr('Đã lưu câu mới vào phiếu chung.', 'Saved the new question to the shared sheet.', '新题目已保存到共用练习。', '新しい問題を共有シートに保存しました。', '새 문제를 공유 시트에 저장했습니다.'),
        })
        await reloadWorksheetSlidesAfterSave()
      } finally {
        setGvWorksheetEditSaving(false)
      }
    },
    [
      worksheetId,
      gvWorksheetEditBlockIndex,
      gvWorksheetEditBlockContent,
      gvWorksheetEditBlocks,
      worksheetMarkdownSource,
      toast,
      tr,
      resetGvWorksheetEdit,
      reloadWorksheetSlidesAfterSave,
    ]
  )

  const reportQuizWrong = useCallback(async (opts: {
    curriculumId: string
    slideIndex: number
    blockIndex: number
    quizMarker: string
    slideTitle: string
    slideContent: string
  }) => {
    const key = `${opts.curriculumId}-${opts.slideIndex}-${opts.blockIndex}-${opts.quizMarker.slice(0, 30)}`
    setQuizReportLoading(key)
    try {
      const res = await fetch('/api/slide-quiz-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          curriculumId: opts.curriculumId,
          slideIndex: opts.slideIndex,
          blockIndex: opts.blockIndex,
          quizMarker: opts.quizMarker,
          slideTitle: opts.slideTitle,
          slideContent: opts.slideContent,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: data?.error ?? String(res.status), variant: 'destructive' })
        return
      }
      if (data.action === 'replaced' && data.newMarker) {
        const s = slides[opts.slideIndex]
        const blks = s?.blocks ?? (s?.content ? parseContentToBlocks(s.content) : [])
        const block = blks[opts.blockIndex]
        const rawContent = block?.content ?? (opts.blockIndex === 0 && s?.content ? s.content : '')
        if (rawContent?.includes(opts.quizMarker)) {
          const newContent = rawContent.replace(opts.quizMarker, data.newMarker)
          const newBlocks = blks.length > 0
            ? blks.map((b, j) => (j === opts.blockIndex ? { ...b, content: newContent } : b))
            : parseContentToBlocks(newContent)
          updateSlideBlocksAndPersist(opts.slideIndex, newBlocks, blks.length === 0 ? newContent : undefined)
        }
        toast({ title: tr('Đã thay câu mới', 'Replaced with new question', '已替换为新题目', '新しい問題に置き換えました', '새 문제로 교체됨'), description: data.reasoning?.slice(0, 120), duration: 4000 })
      } else if (data.action === 'kept') {
        toast({ title: tr('AI đã kiểm tra', 'AI checked', 'AI已检查', 'AIが確認しました', 'AI 확인됨'), description: data.reasoning?.slice(0, 120) ?? tr('Câu hỏi đúng theo nội dung. Vui lòng xem lại.', 'Question is correct. Please review.', '题目正确。请复查。', '問題は正しいです。再確認してください。', '문제가 맞습니다. 다시 확인해 주세요.'), duration: 4000 })
      } else if (data.action === 'admin_pending') {
        toast({ title: tr('Đã gửi admin', 'Sent to admin', '已发送给管理员', '管理者に送信しました', '관리자에게 전송됨'), description: data.message ?? '', duration: 3000 })
      }
    } finally {
      setQuizReportLoading(null)
    }
  }, [slides, toast, tr, updateSlideBlocksAndPersist])

  useEffect(() => {
    const syncLocale = () => setUiLocale(getWebLocaleFromCookie())
    syncLocale()
    const timer = window.setInterval(syncLocale, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    requestCurriculum()
    const t1 = setTimeout(requestCurriculum, 500)
    const t2 = setTimeout(requestCurriculum, 1500)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [requestCurriculum])

  useEffect(() => {
    visualAutoFillBlockedRef.current = {}
    visualAutoFillInitializedRef.current = {}
    visualManualEditedRef.current = {}
  }, [curriculumId])

  useEffect(() => {
    return () => {
      if (visualInputPersistTimeoutRef.current != null) {
        window.clearTimeout(visualInputPersistTimeoutRef.current)
        visualInputPersistTimeoutRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (leftPanelMode !== 'visual') return
    const currentSlide = slides[currentIndex]
    const hasMeaningful = hasMeaningfulVisualInputs(currentSlide)
    if (visualAutoFillInitializedRef.current[currentIndex] && hasMeaningful) return
    if (visualManualEditedRef.current[currentIndex] && hasMeaningful) return
    let didUpdate = false
    setSlides((prev) => {
      const s = prev[currentIndex]
      if (!s) return prev
      const hasAnyVisualInput = hasMeaningfulVisualInputs(s)
      if (hasAnyVisualInput) {
        visualAutoFillInitializedRef.current[currentIndex] = true
        return prev
      }

      const sourceNoInputs: SlideItem = {
        ...s,
        visualInput1: '',
        visualInput2: '',
        visualInput3: '',
        visualInput4: '',
      }
      const expr = extractPlotExpressionFromSlide(sourceNoInputs)
      const domain = detectDomainConstraintFromSlide(sourceNoInputs)
      const preferredInputs: string[] = []
      if (expr) preferredInputs.push(toUnicodeMathExpression(`y=${expr}`))
      if (domain) preferredInputs.push(domain)

      const blocked = visualAutoFillBlockedRef.current[currentIndex] ?? {}

      let changed = false
      const nextSlide: SlideItem = {
        ...s,
        visualInput1: isVisualInputTemplateText(String(s.visualInput1 ?? '')) ? '' : s.visualInput1,
        visualInput2: isVisualInputTemplateText(String(s.visualInput2 ?? '')) ? '' : s.visualInput2,
        visualInput3: isVisualInputTemplateText(String(s.visualInput3 ?? '')) ? '' : s.visualInput3,
        visualInput4: isVisualInputTemplateText(String(s.visualInput4 ?? '')) ? '' : s.visualInput4,
      }
      if (preferredInputs.length > 0) {
        const currentVal = String(nextSlide.visualInput1 ?? '').trim()
        if ((!currentVal || isVisualInputTemplateText(currentVal)) && !blocked.visualInput1) {
          nextSlide.visualInput1 = preferredInputs.join(', ')
          changed = true
        }
      }
      if (!changed) return prev

      didUpdate = true
      visualAutoFillInitializedRef.current[currentIndex] = true
      const next = prev.map((item, idx) => (idx === currentIndex ? nextSlide : item))
      queueMicrotask(() => sendCurriculumDataToStudent(next, currentIndex))
      return next
    })
    if (!didUpdate) visualAutoFillInitializedRef.current[currentIndex] = true
    if (didUpdate) setVisualInputsDirty(true)
  }, [leftPanelMode, currentIndex, slides, sendCurriculumDataToStudent])

  useEffect(() => {
    if (!curriculumId) return
    getSlideProposalsForCurriculum(curriculumId).then((res) => {
      if (res?.success && res.items) {
        setProposals(res.items)
        setCurrentUserId(res.currentUserId ?? null)
      } else {
        setProposals([])
      }
    })
  }, [curriculumId])

  const hasShownResolvedRef = useRef<string | null>(null)
  useEffect(() => {
    if (!curriculumId) return
    if (hasShownResolvedRef.current === curriculumId) return
    fetch(`/api/slide-quiz-report?curriculumId=${encodeURIComponent(curriculumId)}&resolved=1`)
      .then((res) => res.json())
      .then((data) => {
        const items = data?.items ?? []
        if (items.length > 0) {
          hasShownResolvedRef.current = curriculumId
          toast({
            title: tr('Báo cáo đã được xử lý', 'Report resolved', '报告已处理', '報告は処理されました', '신고 처리됨'),
            description: tr(
              `Admin đã xử lý ${items.length} báo cáo câu hỏi sai của bạn. Vui lòng xem lại slide.`,
              `Admin has resolved ${items.length} of your quiz reports. Please review the slides.`,
              `管理员已处理您的${items.length}个题目报告。请复查幻灯片。`,
              `管理者が${items.length}件の報告を処理しました。スライドを確認してください。`,
              `관리자가 ${items.length}건의 신고를 처리했습니다. 슬라이드를 확인해 주세요.`
            ),
            duration: 6000,
          })
        }
      })
      .catch(() => {})
  }, [curriculumId, toast, tr])

  currentIndexRef.current = currentIndex
  answerRevealProgressRef.current = answerRevealProgress
  answerVisibilityRef.current = answerVisibility
  answerTypingEnabledRef.current = answerTypingEnabled
  answerTypingSpeedMsRef.current = answerTypingSpeedMs
  phoneSnapshotRef.current = () => ({
    phoneSurface: examCode ? 'exam' : 'worksheet',
    worksheetId: worksheetId ?? '',
    examCode,
    content,
    topic,
    currentIndex,
    curriculumId,
    slideMode,
    personalViewSubMode,
    hasOriginalSlides,
    slides,
    leftPanelMode,
    fullSlide,
    whiteboard: phoneBoard.boardSnapshot(),
    teacherTimerSeconds,
    teacherTimerRunning,
    remoteAutoPlay,
    remoteAutoPlayIntervalMs,
    answerRevealProgress,
    answerTypingPaused,
    answerVisibility,
    worksheetTypingEffectsGloballyEnabled,
    answerTypingSpeedMs,
  })
  phoneOnIndexRef.current = (index) => {
    const max = Math.max(0, slidesRef.current.length - 1)
    const idx = Math.max(0, Math.min(Math.floor(index), max))
    if (idx !== currentIndexRef.current) setCurrentIndex(idx)
  }
  phoneOnSnapshotRef.current = (snap, index) => {
    const sl = Array.isArray(snap.slides) ? (snap.slides as SlideItem[]) : []
    const sanitized = sl.map((s) => normalizeSlideVisualInputs(s))
    const incomingContent = typeof snap.content === 'string' ? snap.content : ''
    if (!incomingContent.trim() && sanitized.length === 0) {
      setWorksheetLoading(false)
      return
    }
    setContent(incomingContent.trim() ? incomingContent : (typeof snap.topic === 'string' && snap.topic.trim() ? snap.topic : ' '))
    setTopic(typeof snap.topic === 'string' ? snap.topic : '')
    setSlideTitles(sanitized.map((s) => s?.title ?? ''))
    setSlides(sanitized)
    slidesRef.current = sanitized
    setWorksheetLoading(false)
    setExamLoadError(null)
    hasHydratedFromCurriculumRef.current = true
    const max = Math.max(0, sanitized.length - 1)
    setCurrentIndex(Math.max(0, Math.min(Math.floor(index) || 0, max)))
    if (typeof snap.curriculumId === 'string') setCurriculumId(snap.curriculumId)
    const mode = snap.slideMode === 'personal' || snap.slideMode === 'shared' || snap.slideMode === 'original' ? snap.slideMode : 'original'
    setSlideMode(mode)
    setPersonalViewSubMode(snap.personalViewSubMode === 'original' ? 'original' : 'current')
    setHasOriginalSlides(Boolean(snap.hasOriginalSlides))
    if (!phonePaneAppliedRef.current && (snap.leftPanelMode === 'whiteboard' || snap.leftPanelMode === 'visual' || snap.leftPanelMode === 'curriculum')) {
      phonePaneAppliedRef.current = true
      setLeftPanelMode(snap.leftPanelMode)
    }
    if (typeof snap.fullSlide === 'boolean') setFullSlide(snap.fullSlide)
    if (typeof snap.remoteAutoPlay === 'boolean') setRemoteAutoPlay(snap.remoteAutoPlay)
    if (typeof snap.remoteAutoPlayIntervalMs === 'number' && snap.remoteAutoPlayIntervalMs >= 1000) {
      setRemoteAutoPlayIntervalMs(snap.remoteAutoPlayIntervalMs)
    }
    if (typeof snap.teacherTimerSeconds === 'number') setTeacherTimerSeconds(Math.max(0, Math.floor(snap.teacherTimerSeconds)))
    if (typeof snap.teacherTimerRunning === 'boolean') setTeacherTimerRunning(snap.teacherTimerRunning)
    if (typeof snap.worksheetTypingEffectsGloballyEnabled === 'boolean') {
      setWorksheetTypingEffectsGloballyEnabled(snap.worksheetTypingEffectsGloballyEnabled)
    }
    const snapReveal = asNumberRecord(snap.answerRevealProgress)
    if (snapReveal) setAnswerRevealProgress(snapReveal)
    const snapPaused = asBoolRecord(snap.answerTypingPaused)
    if (snapPaused) setAnswerTypingPaused(snapPaused)
    const snapVisible = asBoolRecord(snap.answerVisibility)
    if (snapVisible) setAnswerVisibility(snapVisible)
    if (typeof snap.answerTypingSpeedMs === 'number' && snap.answerTypingSpeedMs >= 15 && snap.answerTypingSpeedMs <= 180) {
      setAnswerTypingSpeedMs(snap.answerTypingSpeedMs)
    }
  }
  phoneApplyRef.current = (msg) => {
    const type = typeof msg.type === 'string' ? msg.type : ''
    if (type === 'answer-card-show') {
      const href = typeof msg.href === 'string' ? msg.href : ''
      if (!phoneFollowerId && href.startsWith('/lop/') && !href.includes('://')) {
        const existing = studentViewWindowRef.current
        if (existing && !existing.closed) {
          existing.location.href = href
          try { existing.focus() } catch { /* ignore */ }
        } else {
          const opened = openDetachedTeacherSlideWindow(href)
          if (opened) studentViewWindowRef.current = opened
        }
      }
      return
    }
    const source = typeof msg.typingSource === 'string' ? msg.typingSource : ''
    const fromSelf = source !== '' && source === phoneBoard.clientIdRef.current
    const fromOther = source !== '' && source !== phoneBoard.clientIdRef.current
    const typingHeartbeat = isReviewTypingHeartbeat(msg)
    const keepTyping = type === 'mouse-pos' || type === 'mouse-click' || type === 'chain-pane-scroll' || type.startsWith('whiteboard-')
    if (fromOther && !typingHeartbeat && !keepTyping) typingDriverRef.current = false
    const relayStudent = () => {
      if (!phoneFollowerId) phoneDeliverRef.current(msg)
    }
    if (fromSelf) return
    if (type === 'mouse-pos' || type === 'mouse-click') {
      const click = type === 'mouse-click'
      if (msg.hide === true) {
        studentMouseRef.current?.hide()
      } else {
        let point: { x: number; y: number } | null = null
        if (msg.whiteboard === true) {
          point = clientPointForWhiteboardPointer(
            {
              boardChrome: msg.boardChrome === true,
              relX: typeof msg.relX === 'number' ? msg.relX : undefined,
              relY: typeof msg.relY === 'number' ? msg.relY : undefined,
              worldX: typeof msg.worldX === 'number' ? msg.worldX : undefined,
              worldY: typeof msg.worldY === 'number' ? msg.worldY : undefined,
            },
            phoneBoard.whiteboardStateRef.current.camera,
          )
        } else if (typeof msg.syncAnchor === 'string' && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
          const el = document.querySelector(`[data-pointer-sync-id="${CSS.escape(msg.syncAnchor)}"]`) as HTMLElement | null
          const rect = el?.getBoundingClientRect()
          if (rect && rect.width > 0 && rect.height > 0) point = { x: rect.left + msg.relX * rect.width, y: rect.top + msg.relY * rect.height }
        } else if (msg.quizPopup === true && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
          const el = document.querySelector('[data-quiz-popup]') as HTMLElement | null
          const rect = el?.getBoundingClientRect()
          if (rect) point = { x: rect.right - msg.relX, y: rect.top + msg.relY }
        } else if (msg.slideContentPane === true && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
          const el = teacherSlideContentLayoutRef.current ?? teacherSlidePointerSyncRef.current
          const rect = el?.getBoundingClientRect()
          if (rect && rect.width > 0 && rect.height > 0) point = { x: rect.left + msg.relX * rect.width, y: rect.top + msg.relY * rect.height }
        } else if (
          msg.visualFrame === true &&
          msg.imageCenter === true &&
          typeof msg.dxFromCenter === 'number' &&
          typeof msg.dyFromCenter === 'number' &&
          typeof msg.visW === 'number' &&
          typeof msg.visH === 'number'
        ) {
          const img = teacherVisualFrameRef.current?.querySelector('img') ?? null
          if (img && img.complete && img.naturalWidth > 0) {
            const vis = getVisibleImageBounds(img)
            const scaleX = vis.width / (msg.visW || 1)
            const scaleY = vis.height / (msg.visH || 1)
            point = {
              x: vis.left + vis.width / 2 + msg.dxFromCenter * scaleX,
              y: vis.top + vis.height / 2 + msg.dyFromCenter * scaleY,
            }
          }
        } else if (msg.visualFrame === true && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
          const rect = teacherVisualFrameRef.current?.getBoundingClientRect()
          if (rect && rect.width > 0 && rect.height > 0) point = { x: rect.left + msg.relX * rect.width, y: rect.top + msg.relY * rect.height }
        } else if (typeof msg.x === 'number' && typeof msg.y === 'number') {
          point = { x: msg.x * (window.innerWidth || 1), y: msg.y * (window.innerHeight || 1) }
        }
        if (point) {
          studentMouseRef.current?.moveTo(point.x, point.y, click ? { snap: true } : undefined)
          if (click) studentMouseRef.current?.pulseClick(point.x, point.y)
        }
      }
      relayStudent()
      return
    }
    if (type === 'worksheet-answer-reveal') {
      const exact = msg.control === true && msg.typingExact === true
      const paused = asBoolRecord(msg.worksheetAnswerTypingPaused)
      const markRemote = () => { suppressTypingPublishRef.current = true }
      if (msg.control === true) {
        typingDriverRef.current = false
        markRemote()
        if (typeof msg.typingOn === 'boolean') setWorksheetTypingEffectsGloballyEnabled(msg.typingOn)
        if (paused) setAnswerTypingPaused(paused)
        const visible = asBoolRecord(msg.answerVisibility)
        if (visible) setAnswerVisibility(visible)
        if (typeof msg.typingSpeedMs === 'number' && msg.typingSpeedMs >= 15 && msg.typingSpeedMs <= 180) {
          setAnswerTypingSpeedMs(msg.typingSpeedMs)
        }
      } else if (typingDriverRef.current) {
        return
      } else if (paused && Object.values(paused).some(Boolean)) {
        markRemote()
        setAnswerTypingPaused(paused)
      }
      const reveal = asNumberRecord(msg.worksheetAnswerReveal)
      if (reveal && (msg.control === true || !Object.values(answerTypingPausedRef.current).some(Boolean))) {
        setAnswerRevealProgress((prev) => mergeReviewTypingReveal(prev, reveal, exact))
      }
      relayStudent()
      return
    }
    if (type === 'slide-go' && typeof msg.index === 'number') {
      const max = Math.max(0, slidesRef.current.length - 1)
      const idx = Math.max(0, Math.min(Math.floor(msg.index), max))
      phoneBoard.holdSlide(idx)
      phoneBoard.markApplyingShared()
      setCurrentIndex(idx)
      relayStudent()
    } else if (type === 'set-auto-play') {
      setRemoteAutoPlay(Boolean(msg.value))
      relayStudent()
    } else if (type === 'set-auto-play-interval' && typeof msg.ms === 'number') {
      setRemoteAutoPlayIntervalMs(msg.ms)
      relayStudent()
    } else if (type === 'teacher-timer-start' || type === 'teacher-timer-stop' || type === 'teacher-timer-reset' || type === 'teacher-timer-sync') {
      timerHostRef.current = false
      if (type === 'teacher-timer-start') setTeacherTimerRunning(true)
      else if (type === 'teacher-timer-stop' || type === 'teacher-timer-reset') {
        setTeacherTimerRunning(false)
        if (type === 'teacher-timer-reset') setTeacherTimerSeconds(0)
      } else {
        if (typeof msg.seconds === 'number' && Number.isFinite(msg.seconds)) setTeacherTimerSeconds(Math.max(0, Math.floor(msg.seconds)))
        if (typeof msg.running === 'boolean') setTeacherTimerRunning(msg.running)
      }
      relayStudent()
    } else if (type === 'student-curriculum-left-pane') {
      const panel = msg.panel
      if (panel === 'whiteboard') setLeftPanelMode('whiteboard')
      else if (panel === 'visual') setLeftPanelMode('visual')
      else if (panel === 'curriculum' || panel === 'slide') setLeftPanelMode('curriculum')
      else if (msg.pane === 'whiteboard') setLeftPanelMode('whiteboard')
      else if (msg.pane === 'visual') setLeftPanelMode('visual')
      relayStudent()
    } else if (type === 'presentation-full-slide') {
      setFullSlide(msg.full === true)
      relayStudent()
    } else if (type === 'visual-fullscreen-open') {
      setTeacherExpandedCellIndex(typeof msg.cellIndex === 'number' ? msg.cellIndex : null)
      setVisualFullscreenOpen(true)
      relayStudent()
    } else if (type === 'visual-fullscreen-close') {
      setVisualFullscreenOpen(false)
      setTeacherExpandedCellIndex(null)
      relayStudent()
    } else if (type === 'quiz-popup-open' && typeof msg.value === 'boolean') {
      if (msg.value) openQuizPopupFresh()
      else setQuizPopupOpen(false)
      relayStudent()
    } else if (type === 'whiteboard-sim' && typeof msg.sim === 'number' && Number.isFinite(msg.sim)) {
      phoneBoard.followFigureSim(msg.sim)
      relayStudent()
    } else if (isWhiteboardWireType(type)) {
      const incoming = msg.object as { kind?: unknown; params?: { run?: unknown; clock?: unknown; shift?: unknown; tune?: unknown } } | undefined
      if (type === 'whiteboard-upsert' && incoming && incoming.kind === 'figure') {
        phoneBoard.figureSimHostRef.current = false
      }
      phoneBoard.applyRemoteBoard(msg)
      relayStudent()
    } else {
      relayStudent()
    }
  }

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      if (e.data?.type === 'student-viewer-ready') {
        const src = e.source
        if (src && src !== window && typeof (src as Window).closed === 'boolean' && !(src as Window).closed) {
          studentViewWindowRef.current = src as Window
          setStudentViewOpened(true)
        }
        setStudentViewerReady(true)
        flushPendingProjectorRef.current(studentViewWindowRef.current)
      }
      if (e.data?.type === 'request-curriculum' && e.source && content) {
        try {
          const src = e.source as Window
          src.postMessage(
            {
              type: 'curriculum-data',
              fullSlide: fullSlideRef.current,
              content,
              topic,
              currentIndex,
              curriculumId: curriculumId ?? null,
              scanExamCode: examCode || null,
              scanWorksheetId: examCode ? null : (worksheetId || null),
              slideMode: slideMode ?? null,
              personalViewSubMode,
              hasOriginalSlides,
              slides: slides.map(toStudentSlidePayload),
              teacherTimerSeconds,
              teacherTimerRunning,
              worksheetId: isWorksheetSlideMode,
              worksheetAnswerReveal: (worksheetId || examCode || curriculumId) ? answerRevealProgress : undefined,
              worksheetAnswerTypingEnabled: (worksheetId || examCode || curriculumId) ? answerTypingEnabled : undefined,
              worksheetStemTypingEnabled: (worksheetId || examCode) ? worksheetTypingEffectsGloballyEnabled : undefined,
      teacherSlideLeftPane: leftPanelMode === 'whiteboard' ? 'whiteboard' : 'visual',
              ...(!(worksheetId || examCode) ? { studentCurriculumRightMode: studentCurriculumRemoteMode } : {}),
            },
            window.location.origin
          )
          src.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' }, window.location.origin)
          src.postMessage({ type: 'presentation-full-slide', full: fullSlideRef.current }, window.location.origin)
          const pane = leftPanelMode === 'whiteboard' ? 'whiteboard' : 'visual'
          src.postMessage({ type: 'student-curriculum-left-pane', pane }, window.location.origin)
          if (leftPanelMode === 'whiteboard') {
            const wb = phoneBoard.whiteboardStateRef.current
            src.postMessage({ type: 'whiteboard-sync', objects: wb.objects, camera: wb.camera, grid: wb.grid }, window.location.origin)
          }
        } catch {
          /* ignore */
        }
      }
      if (e.data?.type === 'teacher-focus-request') {
        try {
          window.focus()
        } catch {
          /* ignore */
        }
      }
      if (e.data?.type === 'visual-fullscreen-open' && e.data?.fromStudent && e.source === studentViewWindowRef.current) {
        setVisualFullscreenOpen(true)
        setTeacherExpandedCellIndex(typeof e.data?.cellIndex === 'number' ? e.data.cellIndex : null)
      }
      if (e.data?.type === 'visual-fullscreen-close') {
        setVisualFullscreenOpen(false)
        if (e.data?.returnTeacher) {
          try {
            window.focus()
          } catch {
            /* ignore */
          }
        }
      }
      if (e.data?.type === 'slide-go' && typeof e.data?.index === 'number' && e.source === studentViewWindowRef.current) {
        const idx = Math.max(0, Math.min(e.data.index, slides.length - 1))
        commitCurrentSlideDraft()
        phoneBoard.holdSlide(idx)
        phoneBoard.markApplyingShared()
        setCurrentIndex(idx)
        phoneBoard.queueOtherTeacher({ type: 'slide-go', index: idx })
      }
      if (e.data?.type === 'student-curriculum-left-pane-changed' && e.source === studentViewWindowRef.current) {
        if (e.data.pane === 'whiteboard') setLeftPanelMode('whiteboard')
        else if (e.data.pane === 'visual') setLeftPanelMode('visual')
      }
      if (
        e.data?.type === 'student-curriculum-right-mode-changed' &&
        (e.data?.mode === 'markdown-all' || e.data?.mode === 'single-slide') &&
        e.source === studentViewWindowRef.current
      ) {
        setStudentCurriculumRemoteMode(e.data.mode)
      }
      if (e.data?.type === 'presentation-full-slide' && typeof e.data.full === 'boolean' && e.source === studentViewWindowRef.current) {
        if (e.data.full !== fullSlideRef.current) {
          fullSlideRef.current = e.data.full
          setFullSlide(e.data.full)
          sendToStudentView({ type: 'presentation-full-slide', full: e.data.full })
        }
      }
      if (e.data?.type === 'quiz-popup-open' && typeof e.data?.value === 'boolean' && e.source === studentViewWindowRef.current) {
        if (e.data.value) {
          openQuizPopupFresh()
        } else {
          setQuizPopupOpen(false)
        }
        if (e.data.value && typeof e.data?.scrollTop === 'number') {
          const el = document.querySelector('[data-quiz-popup-scroll]') as HTMLElement | null
          if (el) {
            quizPopupScrollApplyingRef.current = true
            el.scrollTop = e.data.scrollTop
            setTimeout(() => { quizPopupScrollApplyingRef.current = false }, 80)
          }
        }
      }
      if (e.data?.type === 'quiz-popup-scroll' && e.data?.fromStudent && typeof e.data?.scrollTop === 'number' && e.source === studentViewWindowRef.current && quizPopupOpen) {
        const scrollTop = e.data.scrollTop
        const el = document.querySelector('[data-quiz-popup-scroll]') as HTMLElement | null
        if (el && Math.abs(el.scrollTop - scrollTop) > 2) {
          quizPopupScrollApplyingRef.current = true
          el.scrollTop = scrollTop
          setTimeout(() => { quizPopupScrollApplyingRef.current = false }, 80)
        }
      }
      if ((e.data?.type === 'mouse-pos' || e.data?.type === 'mouse-click') && e.data?.fromStudent && e.source === studentViewWindowRef.current) {
        const click = e.data.type === 'mouse-click'
        if (e.data.whiteboard === true) {
          if (e.data.hide === true) studentMouseRef.current?.hide()
          else {
            const point = clientPointForWhiteboardPointer(
              {
                boardChrome: e.data.boardChrome === true,
                relX: typeof e.data.relX === 'number' ? e.data.relX : undefined,
                relY: typeof e.data.relY === 'number' ? e.data.relY : undefined,
                worldX: typeof e.data.worldX === 'number' ? e.data.worldX : undefined,
                worldY: typeof e.data.worldY === 'number' ? e.data.worldY : undefined,
              },
              phoneBoard.whiteboardStateRef.current.camera,
            )
            if (point) {
              studentMouseRef.current?.moveTo(point.x, point.y, click ? { snap: true } : undefined)
              if (click) studentMouseRef.current?.pulseClick(point.x, point.y)
            }
          }
        } else if (e.data?.quizPopup && typeof e.data?.relX === 'number' && typeof e.data?.relY === 'number') {
          const el = document.querySelector('[data-quiz-popup]')
          const rect = el ? (el as HTMLElement).getBoundingClientRect() : null
          if (rect) {
            studentMouseRef.current?.moveTo(rect.right - e.data.relX, rect.top + e.data.relY)
          }
        } else if (typeof e.data?.x === 'number' && typeof e.data?.y === 'number') {
          const w = window.innerWidth || 1
          const h = window.innerHeight || 1
          studentMouseRef.current?.moveTo(e.data.x * w, e.data.y * h)
        }
        phoneBoard.queueOtherTeacher(e.data)
      }
      if (e.data?.type === 'curriculum-data') {
        // Chữa bài đề thi tự tải từ API. Tin curriculum-data (slideMode trống) từ cửa sổ khác sẽ xóa nội dung vừa tải.
        if (examCode && !worksheetId?.trim()) return
        const incomingCurriculumId = typeof e.data.curriculumId === 'string' ? e.data.curriculumId : null
        const sl = Array.isArray(e.data.slides) ? e.data.slides : []

        setContent(e.data.content ?? '')
        setTopic(e.data.topic ?? '')
        setCurrentIndex(e.data.currentIndex ?? 0)
        setCurriculumId(incomingCurriculumId)
        const mode = e.data.slideMode === 'personal' || e.data.slideMode === 'shared' || e.data.slideMode === 'original' ? e.data.slideMode : null
        setSlideMode(mode)
        if (mode === null) {
          setSlideTitles([])
          setSlides([])
          slidesRef.current = []
          hasHydratedFromCurriculumRef.current = false
          return
        }
        if ((mode === 'personal' || mode === 'shared') && prevSlideModeRef.current !== mode) setSlideViewMode('single')
        prevSlideModeRef.current = mode
        setPersonalViewSubMode(e.data.personalViewSubMode === 'original' || e.data.personalViewSubMode === 'current' ? e.data.personalViewSubMode : 'current')
        setHasOriginalSlides(Boolean(e.data.hasOriginalSlides))
        const sanitizedSlides = sl.map((s: SlideItem) => normalizeSlideVisualInputs(s))
        setSlideTitles(sanitizedSlides.map((s: SlideItem) => s?.title ?? ''))
        setSlides(sanitizedSlides)
        slidesRef.current = sanitizedSlides
        hasHydratedFromCurriculumRef.current = true
        sanitizedSlides.forEach((s: SlideItem, i: number) => {
          const hasAny = [s?.visualInput1, s?.visualInput2, s?.visualInput3, s?.visualInput4]
            .some((v) => !isVisualInputTemplateText(String(v ?? '')))
          if (hasAny) visualAutoFillInitializedRef.current[i] = true
        })
        setTeacherTimerSeconds(typeof e.data.teacherTimerSeconds === 'number' ? e.data.teacherTimerSeconds : 0)
        setTeacherTimerRunning(Boolean(e.data.teacherTimerRunning))
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, slides, teacherTimerSeconds, teacherTimerRunning, quizPopupOpen, openQuizPopupFresh, worksheetId, examCode, isWorksheetSlideMode, answerRevealProgress, answerTypingEnabled, worksheetTypingEffectsGloballyEnabled, toStudentSlidePayload, studentCurriculumRemoteMode, leftPanelMode, commitCurrentSlideDraft])

  useEffect(() => {
    slidesRef.current = slides
  }, [slides])

  useEffect(() => {
    // Chuyển slide thì lưu ngay phần visual đang chỉnh (không chờ blur timeout).
    if (curriculumId && visualInputsDirty) {
      if (visualInputPersistTimeoutRef.current != null) {
        window.clearTimeout(visualInputPersistTimeoutRef.current)
        visualInputPersistTimeoutRef.current = null
      }
      void persistSlidesRef.current(slidesRef.current)
    }
    setNotesValue(slides[currentIndex]?.teacherNotes ?? '')
    setNotesDirty(false)
    setVisualInputsDirty(false)
    setSplitAtBlock(null)
  }, [currentIndex, slides, curriculumId, visualInputsDirty])

  const handleBlur = useCallback(() => {
    setNotesDirty(false)
    setSlides((prev) => {
      const next = prev.map((s, i) => (i === currentIndex ? { ...s, teacherNotes: notesValue } : s))
      if (curriculumId) void persistSlidesRef.current(next)
      return next
    })
    sendNotesToParent(notesValue)
  }, [notesValue, currentIndex, curriculumId, sendNotesToParent])

  const refreshProposals = useCallback(() => {
    if (!curriculumId) return
    getSlideProposalsForCurriculum(curriculumId).then((res) => {
      if (res?.success && res.items) {
        setProposals(res.items)
        setCurrentUserId(res.currentUserId ?? null)
      }
    })
  }, [curriculumId])

  const sendUpdateSlideTitle = useCallback((slideIndex: number, title: string) => {
    if (window.opener) window.opener.postMessage({ type: 'update-slide-title', slideIndex, title }, window.location.origin)
  }, [])

  const sendPersonalViewSubMode = useCallback((value: 'current' | 'original') => {
    if (window.opener) window.opener.postMessage({ type: 'set-personal-view-submode', value }, window.location.origin)
    setPersonalViewSubMode(value)
  }, [])

  const sendSaveNow = useCallback(() => {
    if (window.opener) {
      window.opener.postMessage({ type: 'save-slides-now' }, window.location.origin)
    } else if (curriculumId && slides.length > 0) {
      void persistSlidesRef.current(slides)
    }
  }, [curriculumId, slides])

  const sendRefreshPersonalAfterReset = useCallback(() => {
    if (window.opener) window.opener.postMessage({ type: 'refresh-personal-after-reset' }, window.location.origin)
  }, [])

  const handleResetToOriginal = useCallback(async () => {
    if (!curriculumId) return
    setResetLoading(true)
    try {
      const res = await resetPersonalToOriginal(curriculumId)
      if (res?.success) {
        sendRefreshPersonalAfterReset()
        setPersonalViewSubMode('current')
        sendPersonalViewSubMode('current')
        setSlides((prev) => prev)
      } else {
        alert(res?.error ?? tr('Reset thất bại', 'Reset failed', '重置失败', 'リセット失敗', '리셋 실패'))
      }
    } finally {
      setResetLoading(false)
    }
  }, [curriculumId, sendRefreshPersonalAfterReset, sendPersonalViewSubMode, tr])

  const handleSaveAsPersonal = useCallback(async () => {
    if (!curriculumId || slides.length === 0) return
    setSaveAsPersonalLoading(true)
    try {
      const payload = slides.map((s) => ({
        title: s.title ?? '',
        blocks: (s.blocks ?? []).map((b) => ({ header: b?.header ?? '', content: b?.content ?? '' })),
        teacherNotes: s.teacherNotes ?? '',
        imageUrl: s.imageUrl,
        visualEmbed: s.visualEmbed,
        visualLayout: s.visualLayout,
        visualCells: s.visualCells,
      }))
      const r = await saveUserCustomizedSlides({ curriculumId, slides: payload })
      if (r?.error) {
        toast({ title: tr('Lỗi lưu', 'Save error', '保存错误', '保存エラー', '저장 오류'), description: r.error, variant: 'destructive' })
      } else {
        toast({ title: tr('Đã lưu làm bản dùng riêng', 'Saved as personal version', '已保存为个人版', '個人版として保存しました', '개인 버전으로 저장됨'), duration: 1500 })
        sendRefreshPersonalAfterReset()
      }
    } finally {
      setSaveAsPersonalLoading(false)
    }
  }, [curriculumId, slides, toast, tr, sendRefreshPersonalAfterReset])

  useEffect(() => {
    setEditingBlock(null)
    setEditingHeader(null)
    setEditingTitle(null)
  }, [currentIndex])

  const sections = content ? splitCurriculumSections(content) : []
  const highlightIndex = getSectionIndexForSlide(sections, slides, currentIndex)

  const slide = slides[currentIndex]

  const slideTextsForMatch = (() => {
    if (!slide) return []
    const blocks = slide.blocks ?? (slide.content ? parseContentToBlocks(slide.content) : [])
    const fromBlocks = blocks.map((b) => (b?.content ?? '').trim()).filter(Boolean)
    if (fromBlocks.length > 0) return fromBlocks
    return slide.content ? [slide.content.trim()] : []
  })()
  const tripleIdxPrev = currentIndex - 1
  const tripleIdxCur = currentIndex
  const tripleIdxNext = currentIndex + 1

  useEffect(() => {
    if (sections.length === 0 || leftPanelMode !== 'curriculum') return
    const el = firstMatchRef.current ?? sectionRefs.current[highlightIndex]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [currentIndex, content, sections.length, highlightIndex, leftPanelMode])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  useEffect(() => {
    if (!visualFullscreenOpen) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const tag = (el?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || el?.isContentEditable) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        goExpandedImage(e.key === 'ArrowRight' ? 1 : -1)
        return
      }
      if (e.key === 'Escape') closeTeacherVisualFullscreen()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visualFullscreenOpen, closeTeacherVisualFullscreen, goExpandedImage])

  const renderPhoneReviewDock = () => {
    if (!narrowTeacherLayout || !content || slides.length === 0) return null
    const slide = slides[currentIndex]
    const blks = !slide ? [] : (Array.isArray(slide.blocks) && slide.blocks.length ? slide.blocks : slide.content ? parseContentToBlocks(slide.content ?? '') : [])
    const typableKeys = typableSolutionBlockIndices(blks, answerRevealJumpOpts).map((bi) => `${currentIndex}-${bi}`)
    const typingOn = worksheetTypingEffectsGloballyEnabled
    const slidePaused = typableKeys.length > 0 && typableKeys.every((k) => answerTypingPaused[k] === true)
    const dockBtn = 'flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border px-2 text-[11px] font-medium'
    const idle = 'border-white/35 bg-white/10 text-white'
    const on = 'border-amber-400/70 bg-amber-500/25 text-amber-100'
    return (
      <div
        data-control="phone-teacher-dock"
        className="flex shrink-0 items-center gap-1 overflow-x-auto border-t border-slate-800 bg-slate-950 px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <TeacherPhoneAutoPlayPicker
          running={remoteAutoPlay}
          intervalSeconds={remoteAutoPlayIntervalMs / 1000}
          className={cn(dockBtn, remoteAutoPlay ? on : idle)}
          onStop={() => {
            setRemoteAutoPlay(false)
            sendToStudentView({ type: 'set-auto-play', value: false })
          }}
          onStartSeconds={(seconds) => {
            const ms = seconds * 1000
            setRemoteAutoPlayIntervalMs(ms)
            setRemoteAutoPlay(true)
            sendToStudentView({ type: 'set-auto-play-interval', ms })
            sendToStudentView({ type: 'set-auto-play', value: true })
          }}
          tr={tr}
        />
        <button
          type="button"
          className={cn(dockBtn, typingOn ? on : idle)}
          onClick={() => {
            setWorksheetTypingEffectsGloballyEnabled((v) => !v)
            setAnswerTypingPaused({})
          }}
        >
          {typingOn ? tr('Tắt gõ', 'Typing off', '关打字', 'OFF', '끔') : tr('Bật gõ', 'Typing on', '开打字', 'ON', '켬')}
        </button>
        <button
          type="button"
          disabled={!typingOn || typableKeys.length === 0}
          className={cn(dockBtn, idle, 'disabled:opacity-40')}
          onClick={() => {
            const nextPaused = !slidePaused
            setAnswerTypingPaused((prev) => {
              const n = { ...prev }
              for (const k of typableKeys) {
                if (nextPaused) n[k] = true
                else delete n[k]
              }
              return n
            })
          }}
        >
          {slidePaused ? tr('Gõ tiếp', 'Resume', '继续', '再開', '재개') : tr('Tạm dừng', 'Pause', '暂停', '停止', '일시정지')}
        </button>
        <FullSlideToggleButton
          full={fullSlide}
          onClick={toggleFullSlide}
          tr={tr}
          className={cn(dockBtn, fullSlide ? on : idle)}
        />
      </div>
    )
  }

  return (
    <div key={apple.ios ? 'apple-ios' : apple.mac ? 'apple-mac' : 'win'} {...apple.shellProps} className={cn('fixed inset-0 z-50 flex w-screen flex-col items-stretch overflow-x-hidden bg-slate-950 text-white', narrowTeacherLayout ? '!bottom-auto !h-dvh !max-h-dvh overflow-hidden' : 'h-screen', !narrowTeacherLayout && apple.mac ? 'overflow-hidden' : !narrowTeacherLayout ? 'overflow-y-auto' : '')}>
      <TeacherPhoneRemoteDialog
        open={phoneBoard.phoneRemoteOpen}
        loginUrl={phoneBoard.phoneLoginUrl}
        error={phoneBoard.phoneRemoteError}
        busy={phoneBoard.phoneRemoteBusy}
        onClose={() => phoneBoard.setPhoneRemoteOpen(false)}
        tr={tr}
      />
      {worksheetId && !worksheetLoading && worksheetMarkdownSource.trim() ? (
        <WorksheetTeacherReviewGate
          worksheetId={worksheetId}
          markdown={worksheetMarkdownSource}
          tr={tr}
          onReloadSlides={reloadWorksheetSlidesAfterSave}
        />
      ) : null}
      {narrowTeacherLayout && content ? (
        <style>{`
          [data-teacher-phone-slide] [data-pointer-prose-root],
          [data-teacher-phone-slide] [data-pointer-prose-root] p,
          [data-teacher-phone-slide] [data-pointer-prose-root] li {
            font-size: 13px !important;
            line-height: 1.45 !important;
          }
          [data-teacher-phone-slide] h2 {
            font-size: 15px !important;
            margin-bottom: 0.35rem !important;
          }
        `}</style>
      ) : null}
      {/* Layout neo phải: thu nhỏ tới đâu chỉ bị cắt phần bên trái tới đó */}
      <div
        className={cn('flex flex-1 flex-col min-h-0 w-full', narrowTeacherLayout ? 'overflow-hidden' : 'shrink-0')}
      >
      {/* Thanh điều khiển đặt trên cùng. Điện thoại dùng hàng gọn và hàng dưới. */}
      <div className={narrowTeacherLayout ? 'hidden' : 'shrink-0 border-b border-slate-700/80 bg-slate-900/80 backdrop-blur-sm'}>
        <PresentationControlBar
          variant="teacher"
          tr={tr}
          currentIndex={currentIndex}
          totalSlides={slideTitles.length || slides.length}
          teacherTimerSeconds={teacherTimerSeconds}
          teacherTimerRunning={teacherTimerRunning}
          onTeacherTimerStart={() => sendTeacherTimer('teacher-timer-start')}
          onTeacherTimerStop={() => sendTeacherTimer('teacher-timer-stop')}
          onTeacherTimerReset={() => sendTeacherTimer('teacher-timer-reset')}
          teacherTimerInteractive
          curriculumId={curriculumId ?? undefined}
          autoPlay={remoteAutoPlay}
          onAutoPlayToggle={() => { setRemoteAutoPlay((v) => !v); sendToStudentView({ type: 'set-auto-play', value: !remoteAutoPlay }) }}
          autoPlayIntervalMs={remoteAutoPlayIntervalMs}
          onAutoPlayIntervalChange={(ms) => { setRemoteAutoPlayIntervalMs(ms); sendToStudentView({ type: 'set-auto-play-interval', ms }) }}
          sandTimerSeconds={0}
          sandTimerRunning={false}
          onSandTimerStart={(sec) => sendToStudentView({ type: 'sand-timer-start', seconds: sec })}
          onPrev={() => sendSlideControl('slide-prev')}
          onNext={() => sendSlideControl('slide-next')}
          slideViewMode={slideViewMode}
          onSlideViewModeChange={(m) => setSlideViewMode(m)}
          onOpenStudentView={!phoneFollowerId && slides.length > 0 ? openStudentView : undefined}
          onPhoneControl={!phoneFollowerId && slides.length > 0 ? () => phoneBoard.setPhoneRemoteOpen(true) : undefined}
          onShareStudentDisplay={apple.ios ? undefined : () => { void shareStudentWindowToDisplay() }}
          hideIndex
          hideInsert
          hideTeacherLeftButtons
          phoneTeacher={apple.ios}
          hideSlideNav={apple.ios}
          appleMacBar={apple.mac}
        />
      </div>
      {examCode ? (
        <AnswerScanLaunch
          examCode={examCode}
          phoneMode={Boolean(phoneFollowerId)}
          tone="dark"
          onShowStudent={showAnswerBoard}
          className="shrink-0 border-b border-slate-700/80 bg-slate-900/80 px-3 py-1.5"
        />
      ) : null}

      <header className="shrink-0 border-b border-slate-700/80 bg-slate-900/80 backdrop-blur-sm flex flex-col">
        {/* Hàng thông tin – mobile: wrap, desktop: flex-nowrap */}
        <div className={cn('px-3 md:px-5 py-2 flex items-center gap-2 md:gap-3 min-w-0 overflow-x-auto', narrowTeacherLayout ? 'flex-nowrap justify-start py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'flex-wrap justify-end md:flex-nowrap landscape:flex-nowrap')}>
          <div className={cn('flex items-center gap-2 md:gap-3 shrink-0 min-w-max', narrowTeacherLayout ? 'flex-nowrap' : 'flex-wrap md:flex-nowrap landscape:flex-nowrap')}>
            {narrowTeacherLayout ? (
              <div className="flex shrink-0 items-center overflow-hidden rounded-lg border border-slate-500/70 bg-slate-800/50">
                <button
                  type="button"
                  onClick={() => setLeftPanelMode('curriculum')}
                  className={cn('h-7 px-2 text-[11px] font-medium', leftPanelMode === 'curriculum' ? 'bg-amber-500/30 text-amber-100' : 'text-slate-200')}
                >
                  {examCode && !worksheetId
                    ? tr('Đề thi', 'Exam', '试卷', '試験', '시험')
                    : tr('Phiếu', 'Sheet', '练习', '用紙', '학습지')}
                </button>
                <button
                  type="button"
                  onClick={() => setLeftPanelMode('visual')}
                  className={cn('h-7 border-l border-slate-600/70 px-2 text-[11px] font-medium', leftPanelMode === 'visual' ? 'bg-violet-500/30 text-violet-100' : 'text-slate-200')}
                >
                  {tr('Visual', 'Visual', '视觉', 'ビジュアル', '비주얼')}
                </button>
                <button
                  type="button"
                  onClick={() => setLeftPanelMode('whiteboard')}
                  className={cn('h-7 border-l border-slate-600/70 px-2 text-[11px] font-medium', leftPanelMode === 'whiteboard' ? 'bg-sky-500/30 text-sky-100' : 'text-slate-200')}
                >
                  {tr('Bảng trắng', 'Whiteboard', '白板', 'ホワイトボード', '화이트보드')}
                </button>
              </div>
            ) : null}
            {narrowTeacherLayout ? null : (
              <span className="text-xs md:text-sm font-medium tabular-nums shrink-0 text-slate-300">{currentIndex + 1}/{slideTitles.length || slides.length}</span>
            )}
            {narrowTeacherLayout ? (
              <TeacherPhoneSandTimerPicker
                tr={tr}
                elapsedSeconds={teacherTimerSeconds}
                elapsedRunning={teacherTimerRunning}
                onElapsedStart={() => sendTeacherTimer('teacher-timer-start')}
                onElapsedStop={() => sendTeacherTimer('teacher-timer-stop')}
                onElapsedReset={() => sendTeacherTimer('teacher-timer-reset')}
                onStartMinutes={(minutes) => sendToStudentView({ type: 'sand-timer-start', seconds: minutes * 60 })}
              />
            ) : null}
            <h1 className="text-sm md:text-base font-semibold text-amber-400/95 tracking-tight">
              {worksheetId
                ? tr('Phiếu bài tập + Ghi chú', 'Worksheet + Notes', '练习+备注', 'ワークシート+メモ', '워크시트+메모')
                : examCode
                  ? tr('Chữa bài đề thi + Ghi chú', 'Exam review + Notes', '试卷讲评+备注', '試験解説+メモ', '시험 해설+메모')
                  : tr('Giáo trình + Ghi chú', 'Curriculum + Notes', '课程+备注', 'カリキュラム+メモ', '교육과정+메모')}
            </h1>
            {(slideMode || slideMode === null) && slides.length > 0 && (
              <span className={['text-xs font-medium px-2.5 py-1 rounded-md', slideMode === 'personal' ? 'bg-violet-500/25 text-violet-200 border border-violet-400/40' : 'bg-amber-500/25 text-amber-200 border border-amber-400/40'].join(' ')}>
                {slideMode === 'personal' ? tr('Bản riêng', 'Personal', '个人版', '個人版', '개인') : tr('Bản chung', 'Shared', '共享版', '共有版', '공유')}
              </span>
            )}
            {!curriculumId && !worksheetId && !examCode && slides.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded bg-slate-600/40 text-amber-200/90" title={tr('Lưu giáo trình vào kho để sửa và đề xuất', 'Save curriculum to edit and propose', '保存课程以编辑和建议', '保存して編集・提案', '저장 후 편집·제안')}>
                {tr('Lưu giáo trình vào kho', 'Save to library', '保存到库', '保存して利用', '저장 후 사용')}
              </span>
            )}
            {worksheetId && slides.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded bg-slate-600/40 text-amber-200/90" title={tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')}>
                {tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')}
              </span>
            )}
            {examCode && !worksheetId && slides.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded bg-slate-600/40 text-amber-200/90" title={tr('Chữa bài đề thi', 'Exam review', '试卷讲评', '試験解説', '시험 해설')}>
                {tr('Chữa bài đề thi', 'Exam review', '试卷讲评', '試験解説', '시험 해설')}
              </span>
            )}
            {slideMode === 'personal' && (
              <div className="flex items-center gap-2">
                {hasOriginalSlides && (
                  <div className="flex rounded-lg border border-slate-600/60 overflow-hidden bg-slate-800/40">
                    <button type="button" onClick={() => sendPersonalViewSubMode('current')} className={['px-2.5 py-1.5 text-xs font-medium transition-colors flex items-center gap-1', personalViewSubMode === 'current' ? 'bg-violet-500/30 text-violet-200 border-r border-slate-600/60' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'].join(' ')} title={tr('Bản bạn đang chỉnh sửa', 'Your edited version', '您编辑的版本', '編集中の版', '편집 중인 버전')}>
                      <FileEdit className="h-3.5 w-3.5" />
                      {tr('Bản hiện tại', 'Current', '当前', '現在', '현재')}
                    </button>
                    <button type="button" onClick={() => sendPersonalViewSubMode('original')} className={['px-2.5 py-1.5 text-xs font-medium transition-colors flex items-center gap-1', personalViewSubMode === 'original' ? 'bg-slate-600/50 text-slate-200' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'].join(' ')} title={tr('Bản gốc AI tạo', 'Original AI version', 'AI原始版本', 'AIオリジナル', 'AI 원본')}>
                      <FileText className="h-3.5 w-3.5" />
                      {tr('Bản gốc', 'Original', '原版', 'オリジナル', '원본')}
                    </button>
                  </div>
                )}
                {curriculumId && personalViewSubMode === 'current' && (
                  <button type="button" onClick={sendSaveNow} className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 hover:bg-emerald-500/35 flex items-center gap-1.5 transition-colors" title={tr('Lưu bản riêng', 'Save personal version', '保存个人版本', '個人版を保存', '개인 버전 저장')}>
                    <Save className="h-3.5 w-3.5" />
                    {tr('Lưu', 'Save', '保存', '保存', '저장')}
                  </button>
                )}
                {curriculumId && personalViewSubMode === 'original' && (
                  <button type="button" onClick={() => void handleResetToOriginal()} disabled={resetLoading} className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-amber-500/25 text-amber-200 border border-amber-400/40 hover:bg-amber-500/35 flex items-center gap-1.5 transition-colors disabled:opacity-50" title={tr('Reset bản riêng về bản gốc', 'Reset personal to original', '将个人版重置为原版', '原版にリセット', '원본으로 리셋')}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    {resetLoading ? tr('Đang reset...', 'Resetting...', '重置中...', 'リセット中...', '리셋 중...') : tr('Reset về bản gốc', 'Reset to original', '重置为原版', '原版にリセット', '원본으로 리셋')}
                  </button>
                )}
                {curriculumId && slideMode === 'personal' && (
                  <button type="button" onClick={() => setPersonalHistoryOpen(true)} className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-600/40 text-slate-200 border border-slate-500/50 hover:bg-slate-600/60 flex items-center gap-1.5 transition-colors" title={tr('Lịch sử bản riêng', 'Personal history', '个人历史', '個人履歴', '개인 기록')}>
                    <History className="h-3.5 w-3.5" />
                    {tr('Lịch sử', 'History', '历史', '履歴', '기록')}
                  </button>
                )}
              </div>
            )}
            {slideMode === 'shared' && curriculumId && (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => void handleSaveAsPersonal()} disabled={saveAsPersonalLoading} className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-violet-500/25 text-violet-200 border border-violet-400/40 hover:bg-violet-500/35 flex items-center gap-1.5 transition-colors disabled:opacity-50" title={tr('Lưu bản chung làm bản dùng riêng', 'Save shared as personal version', '将共享版保存为个人版', '共有版を個人版として保存', '공유 버전을 개인 버전으로 저장')}>
                  <Save className="h-3.5 w-3.5" />
                  {saveAsPersonalLoading ? tr('Đang lưu...', 'Saving...', '保存中...', '保存中...', '저장 중...') : tr('Lưu làm bản dùng riêng', 'Save as personal', '保存为个人版', '個人版として保存', '개인 버전으로 저장')}
                </button>
                <button type="button" onClick={() => setSharedHistoryOpen(true)} className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-600/40 text-slate-200 border border-slate-500/50 hover:bg-slate-600/60 flex items-center gap-1.5 transition-colors" title={tr('Lịch sử chỉnh sửa bản chung', 'Shared version edit history', '共享版本编辑历史', '共有版の編集履歴', '공유 버전 편집 기록')}>
                  <History className="h-3.5 w-3.5" />
                  {tr('Lịch sử', 'History', '历史', '履歴', '기록')}
                </button>
              </div>
            )}
            {topic && !narrowTeacherLayout ? <span className="text-slate-400 text-sm truncate max-w-[min(100vw-6rem,240px)] md:max-w-[180px]" title={topic}>{topic}</span> : null}
          </div>
        </div>
      </header>

      {!content ? (
        <div className="flex-1 flex items-center justify-center p-4 md:p-8 bg-slate-900/30">
          <div className="text-center space-y-4 md:space-y-6 max-w-sm px-2">
            {phoneFollowerId ? (
              <p className="text-slate-400 text-sm">{phoneBoard.phoneRemoteError || tr('Đang mở bảng điều khiển trên điện thoại...', 'Opening the phone remote...', '正在打开手机操控...', 'スマホ操作を開いています...', '휴대폰 조작 화면을 여는 중...')}</p>
            ) : worksheetLoading ? (
              <p className="text-slate-400 text-sm">
                {examCode && !worksheetId
                  ? tr('Đang tải đề thi...', 'Loading exam...', '正在加载试卷...', '試験を読み込み中...', '시험 로딩 중...')
                  : tr('Đang tải phiếu bài tập...', 'Loading worksheet...', '正在加载练习...', 'ワークシートを読み込み中...', '워크시트 로딩 중...')}
              </p>
            ) : worksheetId ? (
              <p className="text-slate-400 text-sm">{tr('Không tải được phiếu bài tập.', 'Could not load worksheet.', '无法加载练习。', 'ワークシートを読み込めません。', '워크시트를 불러올 수 없습니다.')}</p>
            ) : examCode ? (
              <p className="text-slate-400 text-sm">{examLoadError ?? tr('Không tải được đề thi.', 'Could not load exam.', '无法加载试卷。', '試験を読み込めません。', '시험을 불러올 수 없습니다.')}</p>
            ) : (
              <>
                <p className="text-slate-400 text-sm leading-relaxed">{tr('Mở giáo trình từ trang Tạo giáo trình (bấm "Xem slide" hoặc "Xem giáo trình").', 'Open curriculum from Create curriculum page (click "View slides" or "View curriculum").', '从创建课程页面打开课程（点击"查看幻灯片"或"查看课程"）。', '作成ページからカリキュラムを開く（「スライド表示」または「カリキュラムを見る」をクリック）。', '교육과정 생성 페이지에서 열기 ("슬라이드 보기" 또는 "교육과정 보기" 클릭).')}</p>
                <button type="button" onClick={requestCurriculum} className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 font-medium text-sm transition-colors shadow-lg shadow-amber-500/20">
                  {tr('Tải giáo trình', 'Load curriculum', '加载课程', 'カリキュラムを読み込む', '교육과정 로드')}
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div
          className={cn(
            'flex-1 flex min-h-0 isolate w-full',
            narrowTeacherLayout
              ? 'flex-col overflow-hidden'
              : apple.mac
                ? 'shrink-0 w-full min-w-0 flex-row overflow-hidden'
                : 'shrink-0 flex-row justify-end overflow-hidden'
          )}
        >
          <div
            className={cn('flex min-h-0', narrowTeacherLayout ? 'w-full min-h-0 flex-1 flex-col' : 'h-full shrink-0', !narrowTeacherLayout && apple.mac ? 'w-full min-w-0' : !narrowTeacherLayout ? 'h-full' : '')}
            style={
              narrowTeacherLayout
                ? undefined
                : apple.mac
                  ? { width: '100%', minWidth: 0, maxWidth: '100%' }
                  : {
                      width: stableLayoutWidth,
                      minWidth: Math.max(stableLayoutWidth, leftPanelMode === 'visual' ? 1200 : 1280),
                    }
            }
          >
          <div
            className={cn(
              'flex min-h-0 flex-col overflow-hidden isolate bg-slate-900/20 border-slate-700/60',
              narrowTeacherLayout
                ? cn('w-full min-h-0 flex-[1.85] basis-0 border-b border-r-0', fullSlide && 'hidden')
                : 'shrink-0 border-r',
              !narrowTeacherLayout && (fullSlide ? 'hidden' : leftPanelMode === 'visual' ? 'w-[45%]' : 'w-1/2'),
              apple.mac && 'min-w-0'
            )}
          >
            <div className={cn('h-12 px-3 md:px-4 text-slate-400 text-xs font-medium uppercase tracking-wider border-b border-slate-700/60 bg-slate-900/30 shrink-0 flex items-center justify-between gap-2 overflow-x-auto overflow-y-hidden', narrowTeacherLayout && 'hidden')}>
              <span>
                {worksheetId
                  ? tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')
                  : examCode
                    ? tr('Chữa bài đề thi', 'Exam review', '试卷讲评', '試験解説', '시험 해설')
                    : tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')}
              </span>
              <div
                className={cn(
                  'flex items-center gap-2 mr-[1px] shrink-0',
                  !narrowTeacherLayout && leftPanelMode === 'curriculum' && '-translate-x-[66px]',
                  !narrowTeacherLayout && leftPanelMode === 'visual' && 'translate-x-[20px]'
                )}
              >
                <div className="flex rounded-lg border border-slate-600/80 overflow-hidden bg-slate-800/50">
                  <button type="button" onClick={() => setLeftPanelMode('curriculum')} className={['px-3 py-1.5 text-[11px] font-medium transition-colors h-8 flex items-center', leftPanelMode === 'curriculum' ? 'bg-amber-500/30 text-amber-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'].join(' ')}>
                    {worksheetId
                      ? tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')
                      : examCode
                        ? tr('Chữa bài đề thi', 'Exam review', '试卷讲评', '試験解説', '시험 해설')
                        : tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')}
                  </button>
                  <button type="button" onClick={() => setLeftPanelMode('visual')} className={['px-3 py-1.5 text-[11px] font-medium transition-colors h-8 flex items-center', (leftPanelMode as string) === 'visual' ? 'bg-amber-500/30 text-amber-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'].join(' ')}>
                    {tr('Visual', 'Visual', '视觉', 'ビジュアル', '비주얼')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftPanelMode('whiteboard')}
                    className={['px-3 py-1.5 text-[11px] font-medium transition-colors h-8 flex items-center border-l border-slate-600/70', leftPanelMode === 'whiteboard' ? 'bg-sky-500/30 text-sky-200' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'].join(' ')}
                  >
                    {tr('Bảng trắng', 'Whiteboard', '白板', 'ホワイトボード', '화이트보드')}
                  </button>
                  {currentVisualHasAny && (
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); openTeacherVisualFullscreen() }}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); openTeacherVisualFullscreen() }}
                      className={cn(
                        'py-1.5 text-[11px] text-slate-200 hover:bg-slate-700/50 border-l border-slate-600/70 h-8 flex items-center',
                        leftPanelMode === 'curriculum' ? 'px-2.5' : 'px-3'
                      )}
                      title={tr('Mở rộng tất cả', 'Expand all', '展开全部', 'すべて展開', '모두 확장')}
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button type="button" className="px-3 py-1.5 text-slate-300/60 border-l border-slate-600/40 h-8 flex items-center cursor-default" title={tr('Luồng chèn đã tắt', 'Insert flow disabled', '插入流程已禁用', '挿入フローは無効', '삽입 흐름 비활성화')}>
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
            <div className={cn('flex-1 overflow-y-scroll overflow-x-hidden overscroll-y-contain p-4 space-y-3 pr-2 scroll-smooth min-h-0 text-left', (leftPanelMode === 'visual' || leftPanelMode === 'whiteboard') && 'p-0 pr-0 space-y-0 overflow-hidden')}>
              {leftPanelMode === 'whiteboard' ? (
                <div className="h-full min-h-0">
                  <TeacherWhiteboardCanvas
                    state={phoneBoard.whiteboardState}
                    onStateChange={phoneBoard.commitWhiteboard}
                    onBroadcast={(msg) => sendToStudentView(msg as unknown as Record<string, unknown>)}
                    simHost={phoneBoard.figureSimHost}
                    followedSimRef={phoneBoard.followedFigureSimRef}
                    onSim={phoneBoard.publishFigureSim}
                    onClaimSim={phoneBoard.claimFigureSim}
                    onLivePointer={(point: WhiteboardLivePointer | null) => {
                      studentMouseRef.current?.hide()
                      if (!point) {
                        sendToStudentView({ type: 'mouse-pos', whiteboard: true, hide: true })
                        return
                      }
                      sendToStudentView({
                        type: point.click ? 'mouse-click' : 'mouse-pos',
                        whiteboard: true,
                        boardChrome: point.boardChrome === true,
                        relX: point.relX,
                        relY: point.relY,
                        worldX: point.worldX,
                        worldY: point.worldY,
                      })
                    }}
                    tr={tr}
                  />
                </div>
              ) : leftPanelMode === 'visual' ? (
                (() => {
                  const s = slides[currentIndex]
                  if (!s) return <p className="text-slate-500 text-sm">{tr('Không có slide', 'No slide', '无幻灯片', 'スライドなし', '슬라이드 없음')}</p>
                  const { layout, cells } = getVisualCells(s)
                  const slideNum = currentIndex + 1
                  const gradient = DARK_GRADIENTS[currentIndex % DARK_GRADIENTS.length]
                  const infographicStableBackground = 'linear-gradient(180deg, #0b1220 0%, #0f172a 100%)'
                  const visualUsesFourCellData = layout === 4 && cells.some((c) => c.visualEmbed || c.imageUrl)
                  const gridClass =
                    layout === 2 ? 'grid min-h-0 grid-rows-2 gap-1' : layout === 4 ? 'grid min-h-0 grid-cols-2 grid-rows-2 gap-1' : ''
                  return (
                    <div
                      className="h-full w-full relative overflow-hidden"
                      style={{ background: visualUsesFourCellData ? infographicStableBackground : gradient }}
                    >
                      <div className="absolute top-4 left-4 w-9 h-9 rounded-full bg-red-500 flex items-center justify-center text-white font-bold text-sm shadow-lg z-10">
                        {slideNum}
                      </div>
                      <div className={cn('absolute inset-0 min-h-0 pt-14 pb-4 px-4', layout === 1 ? 'flex flex-col' : gridClass)}>
                        {layout === 1 ? (
                          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-white/10 bg-black/30">
                            <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-mono">
                              {slideNum}-1
                            </span>
                            {cells[0]?.visualEmbed ? (
                              (() => {
                                const embeds = parseContentEmbeds(cells[0].visualEmbed)
                                const first = embeds[0]
                                if (!first) return <div className="min-h-0 flex-1" />
                                return (
                                  <div className="flex min-h-0 flex-1 flex-col">
                                    <ContentEmbed type={first.type} urlOrId={first.urlOrId} tr={tr} hideQuiz fill className="!my-0 !rounded-lg !border-0" />
                                  </div>
                                )
                              })()
                            ) : cells[0]?.imageUrl ? (
                              <div className="flex h-full min-h-0 w-full items-center justify-center">
                                {/* eslint-disable-next-line @next/next/no-img-element -- slide visual imageUrl is dynamic/remote */}
                                <img src={cells[0].imageUrl} alt="" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                              </div>
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><div className="w-8 h-8 rounded bg-white/5" /></div>
                            )}
                          </div>
                        ) : (
                          <>
                            {cells.map((cell, idx) => (
                              <div key={idx} className="group relative flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-white/10 bg-black/30">
                                <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-mono">
                                  {slideNum}-{idx + 1}
                                </span>
                                {(cell.visualEmbed || cell.imageUrl) && (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); openTeacherVisualFullscreen(idx) }}
                                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); openTeacherVisualFullscreen(idx) }}
                                    className="absolute top-2 right-2 z-20 flex h-9 w-9 items-center justify-center rounded-md border border-white/40 bg-black/85 text-white shadow-md ring-1 ring-black/30 transition-colors hover:border-white/55 hover:bg-black"
                                    title={tr('Mở rộng ô này', 'Expand this cell', '展开此格', 'このセルを展開', '이 셀 확장')}
                                    aria-label={tr('Mở rộng ô này', 'Expand this cell', '展开此格', 'このセルを展開', '이 셀 확장')}
                                  >
                                    <Maximize2 className="h-4 w-4 shrink-0" aria-hidden />
                                  </button>
                                )}
                                {cell.visualEmbed ? (
                                  (() => {
                                    const embeds = parseContentEmbeds(cell.visualEmbed)
                                    const first = embeds[0]
                                    if (!first) return <div className="min-h-0 flex-1" />
                                    return (
                                      <div className="flex min-h-0 flex-1 flex-col">
                                        <ContentEmbed type={first.type} urlOrId={first.urlOrId} tr={tr} hideQuiz fill className="!my-0 !rounded-lg !border-0" />
                                      </div>
                                    )
                                  })()
                                ) : cell.imageUrl ? (
                                  <div className="flex min-h-0 flex-1 items-center justify-center">
                                    {/* eslint-disable-next-line @next/next/no-img-element -- slide visual imageUrl is dynamic/remote */}
                                    <img src={cell.imageUrl} alt="" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                                  </div>
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center"><div className="w-8 h-8 rounded bg-white/5" /></div>
                                )}
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                  )
                })()
              ) : sections.length > 0 ? (
                (() => {
                  let isFirstMatch = true
                  return sections.map((section, i) => {
                    const ranges = getMatchRangesInSection(section, slideTextsForMatch)
                    const hasMatch = ranges.length > 0
                    const parts: React.ReactNode[] = []
                    let lastEnd = 0
                    for (const [s, e] of ranges) {
                      if (s > lastEnd) parts.push(section.slice(lastEnd, s))
                      parts.push(
                        <mark
                          key={`${i}-${s}`}
                          ref={isFirstMatch ? firstMatchRef : undefined}
                          className="bg-amber-400/40 text-amber-100 rounded px-0.5"
                        >
                          {section.slice(s, e)}
                        </mark>
                      )
                      if (isFirstMatch) isFirstMatch = false
                      lastEnd = e
                    }
                    if (lastEnd < section.length) parts.push(section.slice(lastEnd))
                    return (
                      <div
                        key={i}
                        ref={(el) => { sectionRefs.current[i] = el }}
                        className={[
                          'rounded-xl p-4 whitespace-pre-wrap break-words text-sm font-sans leading-relaxed transition-all duration-200 min-w-0 text-left',
                          hasMatch ? 'bg-amber-500/10 ring-1 ring-amber-400/40' : i === highlightIndex ? 'bg-amber-500/15 ring-2 ring-amber-400/60 shadow-lg shadow-amber-500/5' : 'bg-slate-800/50 opacity-75 hover:opacity-100 hover:bg-slate-800/70',
                        ].join(' ')}
                      >
                        <pre className="text-slate-200/95 text-[13px] whitespace-pre-wrap break-words min-w-0 text-left">
                          {parts.length > 0 ? parts : section}
                        </pre>
                      </div>
                    )
                  })
                })()
              ) : (
                <pre className="whitespace-pre-wrap break-words min-w-0 text-left text-slate-200/95 text-sm font-sans leading-relaxed bg-slate-800/50 rounded-xl p-4">{content}</pre>
              )}
            </div>
          </div>

          {/* Phải: Slide – desktop giữ tỷ lệ; mobile: full width phía dưới */}
          <div
            className={cn(
              'flex min-h-0 flex-col overflow-hidden isolate',
              narrowTeacherLayout
                ? 'w-full min-h-0 flex-1 basis-0'
                : fullSlide
                  ? 'w-full'
                  : leftPanelMode === 'visual' ? 'w-[55%]' : 'w-1/2',
              !narrowTeacherLayout && 'shrink-0',
              apple.mac && 'min-w-0'
            )}
          >
            <div className={cn('flex h-12 shrink-0 items-center justify-between gap-2 overflow-hidden border-b border-slate-700/60 bg-slate-900/30 px-3 text-xs font-medium uppercase tracking-wider text-slate-400 md:h-14 md:px-4', narrowTeacherLayout && 'hidden')}>
              <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
                {!worksheetId && !examCode && slides.length > 0 ? (
                  <div className="flex shrink-0 items-center gap-1 md:gap-1.5" data-control="gv-remote-student-curriculum-mode">
                    <button
                      type="button"
                      onClick={() => {
                        setStudentCurriculumRemoteMode('markdown-all')
                        sendToStudentView({ type: 'student-curriculum-right-mode', mode: 'markdown-all' })
                      }}
                      className={cn(
                        'flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium normal-case tracking-normal transition-colors md:h-9 md:px-3',
                        studentCurriculumRemoteMode === 'markdown-all'
                          ? 'border-emerald-400/80 bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/45'
                          : 'border-slate-600/80 bg-slate-800/50 text-slate-300 hover:bg-slate-700/55'
                      )}
                      title={tr(
                        'HS: chế độ chuỗi slide — giống nút «Chuỗi slide» trên cửa sổ học sinh',
                        'Student: slide-sequence mode — same as “Slide sequence” on student window',
                        '学生：连续幻灯片模式 — 与学生端「连续幻灯片」相同',
                        '生徒：スライド連続モード — 生徒画面の「スライド連続」と同じ',
                        '학생: 슬라이드 연속 모드 — 학생 창의 «슬라이드 연속»과 동일'
                      )}
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 md:h-4 md:w-4" />
                      {tr('Chuỗi slide', 'Slide sequence', '连续幻灯片', 'スライド連続', '슬라이드 연속')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStudentCurriculumRemoteMode('single-slide')
                        sendToStudentView({ type: 'student-curriculum-right-mode', mode: 'single-slide' })
                      }}
                      className={cn(
                        'flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium normal-case tracking-normal transition-colors md:h-9 md:px-3',
                        studentCurriculumRemoteMode === 'single-slide'
                          ? 'border-amber-400/80 bg-amber-500/30 text-amber-200 ring-1 ring-amber-400/45'
                          : 'border-slate-600/80 bg-slate-800/50 text-slate-300 hover:bg-slate-700/55'
                      )}
                      title={tr(
                        'HS: một slide — giống nút «Slide đơn» trên cửa sổ học sinh',
                        'Student: single-slide mode — same as “Single slide” on student window',
                        '学生：单张模式 — 与学生端「单张幻灯片」相同',
                        '生徒：1枚モード — 生徒画面の「1枚のスライド」と同じ',
                        '학생: 한 장 모드 — 학생 창의 «슬라이드 한 장»과 동일'
                      )}
                    >
                      <Square className="h-3.5 w-3.5 shrink-0 md:h-4 md:w-4" />
                      {tr('Slide đơn', 'Single slide', '单张幻灯片', '1枚のスライド', '슬라이드 한 장')}
                    </button>
                  </div>
                ) : null}
                <FullSlideToggleButton
                  full={fullSlide}
                  onClick={toggleFullSlide}
                  tr={tr}
                  className={cn(
                    'flex h-8 shrink-0 items-center rounded-lg border px-2.5 text-xs font-medium normal-case tracking-normal md:h-9 md:px-3',
                    fullSlide
                      ? 'border-sky-400/80 bg-sky-500/25 text-sky-100'
                      : 'border-slate-500/80 bg-slate-800/70 text-slate-100'
                  )}
                />
              </div>
              <div data-control="slide-mode-xem-hoc-sinh" className={cn('flex rounded-lg border border-slate-600/80 overflow-hidden bg-slate-800/50 shrink-0', apple.ios && 'w-full')}>
                <button type="button" onClick={() => setSlideViewMode('single')} className={cn('px-2.5 py-1.5 text-xs font-medium transition-colors', slideViewMode === 'single' ? 'bg-amber-500/30 text-amber-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50')} title="1 slide"><Square className="h-3.5 w-3.5 inline mr-1" />1</button>
                <button type="button" onClick={() => setSlideViewMode('triple')} className={cn('px-2.5 py-1.5 text-xs font-medium transition-colors', slideViewMode === 'triple' ? 'bg-amber-500/30 text-amber-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50')} title="3 slide"><LayoutGrid className="h-3.5 w-3.5 inline mr-1" />3</button>
                <button
                  data-control="xem-học-sinh"
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (slides.length <= 0) return
                    if (studentViewOpened) viewOpenedStudentView()
                    else openStudentView()
                  }}
                  disabled={slides.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/25 border-l border-slate-600/70 text-emerald-300 hover:bg-emerald-500/35 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium shrink-0 h-9"
                  title={studentViewOpened
                    ? tr('Xem lại cửa sổ học sinh đã mở', 'View opened student window', '查看已打开的学生窗口', '開いている生徒ウィンドウを表示', '열려 있는 학생 창 보기')
                    : tr('Mở giao diện học sinh', 'Open student interface', '打开学生界面', '生徒画面を開く', '학생 인터페이스 열기')}
                >
                  <Presentation className="h-4 w-4" />
                  {apple.ios
                    ? tr('Học sinh', 'Students', '学生', '生徒', '학생')
                    : studentViewOpened
                      ? tr('Xem giao diện học sinh', 'View student interface', '查看学生界面', '生徒画面を見る', '학생 인터페이스 보기')
                      : tr('Mở giao diện học sinh', 'Open student interface', '打开学生界面', '生徒画面を開く', '학생 인터페이스 열기')}
                </button>
              </div>
            </div>
            {slideViewMode === 'single' ? (
              <>
              {(() => {
                const slide = slides[currentIndex]
                const slideBlocks = !slide
                  ? []
                  : Array.isArray(slide.blocks) && slide.blocks.length
                    ? slide.blocks
                    : slide.content
                      ? parseContentToBlocks(slide.content ?? '')
                      : []
                const typingBar = !narrowTeacherLayout && slideBlocks.length > 0 ? renderSlideLevelTypingToolbar(currentIndex, slideBlocks, 'comfortable') : null
                if (!typingBar) return null
                return (
                  <div data-teacher-chrome className="shrink-0 border-b border-slate-700/60 bg-slate-950 px-3 py-2">
                    {typingBar}
                  </div>
                )
              })()}
              <div ref={teacherSlideContentPaneRef} data-teacher-phone-slide={narrowTeacherLayout ? '' : undefined} className={cn('flex min-h-0 flex-1 items-start justify-start overflow-y-auto overflow-x-hidden overscroll-y-contain', narrowTeacherLayout ? 'px-2 py-1' : 'p-2 md:p-3')}>
                {(() => {
                  const s = slides[currentIndex]
                  const blks = !s ? [] : (Array.isArray(s.blocks) && s.blocks.length ? s.blocks : s.content ? parseContentToBlocks(s.content ?? '') : [])
                  const showDirectEdit = Boolean(curriculumId && slideMode === 'personal' && personalViewSubMode === 'current')
                  return (
                    <div className="w-full flex flex-col gap-2 items-stretch text-left">
                      {slideMode === 'personal' && personalViewSubMode === 'current' && !curriculumId && (
                        <div className="rounded-lg bg-violet-500/15 border border-violet-400/30 px-4 py-2 text-sm text-violet-200">
                          {tr('Lưu giáo trình vào kho để sửa bản riêng.', 'Save curriculum to library to edit personal version.', '保存课程到库以编辑个人版。', 'カリキュラムを保存して個人版を編集。', '교육과정 저장 후 개인 버전 편집.')}
                        </div>
                      )}
                      <div className="w-full rounded-xl bg-amber-500/10 ring-2 ring-amber-400/40 border border-amber-400/30 p-2.5 shadow-lg flex flex-col">
                        <div ref={teacherSlideContentLayoutRef} className="w-full min-w-0 flex flex-col">
                        <div className="flex items-center justify-between gap-1.5 mb-2 flex-wrap shrink-0">
                          {editingTitle === currentIndex ? (
                            <div className="flex-1 flex gap-2 items-center flex-wrap min-w-0">
                              <input value={editingTitleValue} onChange={(e) => setEditingTitleValue(e.target.value)} className="min-w-[140px] flex-1 rounded-lg border border-slate-600 bg-slate-700/80 px-3 py-2 font-bold text-amber-300 text-xl focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 md:text-2xl lg:text-3xl landscape:text-2xl" placeholder={tr('Tiêu đề slide', 'Slide title', '幻灯片标题', 'スライドタイトル', '슬라이드 제목')} />
                              <button type="button" onClick={() => { setSlides((prev) => { const next = prev.map((sl, j) => j === currentIndex ? { ...sl, title: editingTitleValue } : sl); if (curriculumId) void persistSlidesRef.current(next); return next }); sendUpdateSlideTitle(currentIndex, editingTitleValue); setEditingTitle(null) }} className="text-xs font-medium text-emerald-400 hover:text-emerald-300 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                              <button type="button" onClick={() => setEditingTitle(null)} className="text-xs text-slate-400 hover:text-slate-300 px-2 py-1.5">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                            </div>
                          ) : (
                            <>
                              <div data-pointer-sync-id={`slide-title-${currentIndex}`} className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1 pr-2">
                                <span className="shrink-0 text-sm font-medium tabular-nums text-slate-400">
                                  {currentIndex + 1}/{slides.length}
                                </span>
                                <h2 className="m-0 min-w-0 max-w-full flex-1 break-words text-xl font-bold leading-tight text-amber-300 md:text-2xl lg:text-3xl landscape:text-2xl">
                                  {s?.title ?? ''}
                                </h2>
                              </div>
                              <div data-teacher-chrome className="flex shrink-0 flex-wrap items-center gap-2">
                                {(curriculumId || worksheetId) && ((slideMode === 'personal' && personalViewSubMode === 'current') || slideMode === 'shared' || slideMode === 'original') && (currentIndex > 0 || currentIndex < slides.length - 1) && (
                                  <button
                                    type="button"
                                    onClick={() => setSlideViewMode('triple')}
                                    className="text-[11px] text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25"
                                    title={tr(
                                      'Mở xem 3 slide cạnh nhau để tách hoặc gộp',
                                      'Open 3-slide view to split or merge',
                                      '打开三联幻灯片视图以拆分或合并',
                                      '分割・結合用に3枚表示を開く',
                                      '분할·병합을 위해 3장 보기'
                                    )}
                                  >
                                    {tr('Tách/Gộp slide', 'Split / merge slide', '拆分/合并幻灯片', '分割・結合', '분할/병합 슬라이드')}
                                  </button>
                                )}
                                {showDirectEdit && (
                                  <button type="button" onClick={() => { setEditingTitle(currentIndex); setEditingTitleValue(s?.title ?? '') }} className="text-xs text-slate-400 hover:text-amber-400 px-2 py-1 rounded-md hover:bg-slate-700/50 transition-colors">{tr('Sửa tiêu đề', 'Edit title', '编辑标题', 'タイトル編集', '제목 편집')}</button>
                                )}
                                {editingTitle !== currentIndex && (
                                  getQuizCount(blks) < 1 ? (
                                    <Popover open={quizDifficultyPopoverSlide === currentIndex} onOpenChange={(o) => setQuizDifficultyPopoverSlide(o ? currentIndex : null)}>
                                      <PopoverTrigger asChild>
                                        <button
                                          type="button"
                                          disabled={quizGenLoading !== null}
                                          className="text-xs text-violet-400 hover:text-violet-300 px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-400/30 flex items-center gap-1.5 transition-colors disabled:opacity-50"
                                          title={tr('Tạo câu hỏi trắc nghiệm', 'Generate quiz', '生成测验', 'クイズ作成', '퀴즈 생성')}
                                        >
                                          <Sparkles className="h-3.5 w-3.5" />
                                          {quizGenLoading === currentIndex ? (
                                            tr('Đang tạo...', 'Creating...', '创建中...', '作成中...', '생성 중...')
                                          ) : (
                                            <>
                                              {tr('Tạo câu hỏi', 'Add quiz', '添加测验', 'クイズ追加', '퀴즈 추가')}
                                              {slideQuizGenCreditSuffix}
                                            </>
                                          )}
                                        </button>
                                      </PopoverTrigger>
                                      <PopoverContent className="w-48 p-2" align="start">
                                        <p className="text-xs font-medium text-foreground mb-2">{tr('Chọn độ khó', 'Select difficulty', '选择难度', '難易度を選択', '난이도 선택')}</p>
                                        <div className="flex flex-col gap-1">
                                          {QUIZ_DIFFICULTIES.map((d) => (
                                            <button
                                              key={d}
                                              type="button"
                                              onClick={() => void handleGenerateQuiz(currentIndex, d)}
                                              className={`text-left text-sm font-medium px-2.5 py-2 rounded-md transition-colors ${
                                                d === 'easy'
                                                  ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                                                  : d === 'medium'
                                                    ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
                                                    : 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                                              }`}
                                            >
                                              {d === 'easy' ? tr('Dễ', 'Easy', '简单', '易しい', '쉬움') : d === 'medium' ? tr('Trung bình', 'Medium', '中等', '普通', '보통') : tr('Khó', 'Hard', '困难', '難しい', '어려움')}
                                            </button>
                                          ))}
                                        </div>
                                      </PopoverContent>
                                    </Popover>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={openQuizPopupFresh}
                                      className="text-xs text-violet-400 hover:text-violet-300 px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-400/30 flex items-center gap-1.5 transition-colors"
                                      title={tr('Xem câu hỏi trắc nghiệm', 'View quiz', '查看测验', 'クイズを見る', '퀴즈 보기')}
                                    >
                                      <ClipboardList className="h-3.5 w-3.5" />
                                      {tr('Xem câu hỏi', 'View quiz', '查看测验', 'クイズを見る', '퀴즈 보기')}
                                    </button>
                                  )
                                )}
                              </div>
                            </>
                          )}
                        </div>
                        <div ref={teacherSlidePointerSyncRef} className="w-full min-w-0">
                        {blks.length > 0 ? (
                          <div className="space-y-2 min-h-0">
                            {blks.map((b, i) => {
                              const blockProposals = proposals.filter((p) => p.slide_index === currentIndex && p.block_index === i)
                              const isEditing = editingBlock?.slideIndex === currentIndex && editingBlock?.blockIndex === i
                              const isEditingHeader = editingHeader?.slideIndex === currentIndex && editingHeader?.blockIndex === i
                              const isBảnChung = slideMode === 'shared' || slideMode === 'original' || slideMode === null
                              const showProposalUi = Boolean((curriculumId || worksheetId) && isBảnChung)
                              const showDirectEdit = Boolean(curriculumId && slideMode === 'personal' && personalViewSubMode === 'current')
                              const showSolutionTypingToolbar =
                                (isWorksheetSlideMode && !!(b as { isAnswer?: boolean }).isAnswer) ||
                                (!isWorksheetSlideMode && !!curriculumId)
                              const useWorksheetStemOrAnswerTypedBody =
                                isWorksheetSlideMode && worksheetAnswerSegmentCount(b.content ?? '') > 0
                              return (
                                <div key={i} className="rounded-lg bg-slate-800/60 p-2.5 border border-slate-600/60 hover:border-slate-500/50 transition-colors">
                                    {isEditingHeader ? (
                                    <div className="mb-2 flex gap-1.5 flex-wrap">
                                      <input value={editingHeaderValue} onChange={(e) => setEditingHeaderValue(e.target.value)} className="flex-1 min-w-[120px] rounded-lg bg-slate-700/80 px-3 py-2 text-amber-300 text-xs font-bold border border-slate-600 focus:border-amber-500/50" placeholder={tr('Tiêu đề block', 'Block header', '块标题', 'ブロックタイトル', '블록 제목')} />
                                      <button type="button" onClick={() => {
                                        const newBlocks = blks.map((bl, j) => j === i ? { ...bl, header: editingHeaderValue } : bl)
                                        updateSlideBlocksAndPersist(currentIndex, newBlocks)
                                        setEditingHeader(null)
                                      }} className="text-xs font-medium text-emerald-400 px-3 py-1.5 rounded-lg bg-emerald-500/20">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                                      <button type="button" onClick={() => setEditingHeader(null)} className="text-xs text-slate-400 hover:text-slate-300 px-2 py-1.5">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                                    </div>
                                  ) : (
                                    (b.header || (b as { isAnswer?: boolean }).isAnswer || (!!curriculumId && !worksheetId && !examCode)) && (
                                      <div className="flex flex-wrap items-center gap-1.5 mb-2">
                                        <div className="text-amber-300/95 font-bold text-xs">{b.header || tr('Đáp án', 'Answer', '答案', '解答', '정답')}</div>
                                        {isWorksheetSlideMode && showSolutionTypingToolbar && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const key = `${currentIndex}-${i}`
                                              setAnswerVisibility((prev) => ({ ...prev, [key]: !(prev[key] !== false) }))
                                            }}
                                            className="text-[11px] px-2 py-1 rounded-md bg-slate-600/50 hover:bg-slate-600/70 text-slate-300 hover:text-white transition-colors flex items-center gap-1"
                                            title={answerVisibility[`${currentIndex}-${i}`] !== false ? tr('Ẩn đáp án trên màn hình học sinh và tạm dừng hiệu ứng gõ lời giải', 'Hide answer on student view and pause typing', '在学生界面隐藏答案并暂停打字', '生徒画面で解答を非表示・タイピング一時停止', '학생 화면에서 정답 숨기기 및 타이핑 일시정지') : tr('Hiện đáp án trên màn hình học sinh và tiếp tục gõ lời giải', 'Show answer on student view and resume typing', '在学生界面显示答案并继续打字', '生徒画面で解答を表示・タイピング再開', '학생 화면에서 정답 표시 및 타이핑 재개')}
                                          >
                                            {answerVisibility[`${currentIndex}-${i}`] !== false ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                                            {answerVisibility[`${currentIndex}-${i}`] !== false ? tr('Ẩn', 'Hide', '隐藏', '非表示', '숨김') : tr('Hiện', 'Show', '显示', '表示', '표시')}
                                          </button>
                                        )}
                                        {showSolutionTypingToolbar && isWorksheetSlideMode && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const key = `${currentIndex}-${i}`
                                              setAnswerTypingSegmentsPerBlock((prev) => {
                                                const next = { ...prev }
                                                next[key] = !(next[key] !== false)
                                                return next
                                              })
                                            }}
                                            className="text-[11px] px-2 py-1 rounded-md bg-slate-600/50 hover:bg-slate-600/70 text-slate-300 hover:text-white transition-colors flex items-center gap-1"
                                            title={
                                              answerTypingSegmentsPerBlock[`${currentIndex}-${i}`] !== false
                                                ? tr(
                                                    'Tắt gõ segment cho khối này (lời giải / nội dung block)',
                                                    'Turn off segment typing for this block',
                                                    '关闭此块的逐段打字',
                                                    'このブロックのセグメント入力をオフ',
                                                    '이 블록 세그먼트 타이핑 끄기'
                                                  )
                                                : tr(
                                                    'Bật gõ segment cho khối này',
                                                    'Turn on segment typing for this block',
                                                    '开启此块的逐段打字',
                                                    'このブロックのセグメント入力をオン',
                                                    '이 블록 세그먼트 타이핑 켜기'
                                                  )
                                            }
                                          >
                                            {answerTypingEnabled[`${currentIndex}-${i}`] !== false ? (
                                              <KeyboardOff className="h-3.5 w-3.5" />
                                            ) : (
                                              <Keyboard className="h-3.5 w-3.5" />
                                            )}
                                            {answerTypingEnabled[`${currentIndex}-${i}`] !== false
                                              ? tr('Gõ block', 'Type block', '块打字', 'ブロック', '블록')
                                              : tr('Tắt block', 'Block off', '块关', 'OFF', '끔')}
                                          </button>
                                        )}
                                        {showDirectEdit && (
                                          <button type="button" onClick={() => { setEditingHeader({ slideIndex: currentIndex, blockIndex: i }); setEditingHeaderValue(b.header ?? '') }} className="text-[11px] text-slate-400 hover:text-amber-400 px-1.5 py-0.5 rounded hover:bg-slate-700/50 transition-colors">{tr('Sửa', 'Edit', '编辑', '編集', '편집')}</button>
                                        )}
                                      </div>
                                    )
                                  )}
                                  {isEditing ? (
                                    <div className="space-y-2">
                                      <textarea value={editingValue} onChange={(e) => setEditingValue(e.target.value)} className="w-full rounded-lg bg-slate-700/80 p-2.5 text-slate-200 text-base md:text-lg min-h-[80px] border border-slate-600 focus:border-amber-500/40 resize-y" placeholder={tr('Nội dung block...', 'Block content...', '块内容...', 'ブロック内容...', '블록 내용...')} />
                                      <div className="flex gap-2">
                                        <button type="button" onClick={() => {
                                          const newBlocks = blks.map((bl, j) => j === i ? { ...bl, content: editingValue } : bl)
                                          updateSlideBlocksAndPersist(currentIndex, newBlocks)
                                          setEditingBlock(null)
                                        }} className="text-xs font-medium text-emerald-400 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                                        <button type="button" onClick={() => setEditingBlock(null)} className="text-xs text-slate-400 hover:text-slate-300 px-2 py-1.5">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      {useWorksheetStemOrAnswerTypedBody || showSolutionTypingToolbar ? (
                                        <WorksheetAnswerTypedBody
                                          content={b.content ?? ''}
                                          typingEnabled={answerTypingEnabled[`${currentIndex}-${i}`] !== false}
                                          typingPaused={
                                            (b as { isAnswer?: boolean }).isAnswer
                                              ? answerVisibility[`${currentIndex}-${i}`] === false ||
                                                answerTypingPaused[`${currentIndex}-${i}`] === true
                                              : answerTypingPaused[`${currentIndex}-${i}`] === true
                                          }
                                          revealedSegments={answerRevealProgress[`${currentIndex}-${i}`] ?? 0}
                                          isSequentialTypingLeader={sequentialSolutionLeaderBlockIndex === i}
                                          revealPreviewSegments={
                                            answerRevealJumpPopoverSlideIndex === currentIndex && answerRevealJumpPreviewByBlock
                                              ? answerRevealJumpPreviewByBlock[`${currentIndex}-${i}`]
                                              : undefined
                                          }
                                          tr={tr}
                                          worksheetId={isWorksheetSlideMode}
                                          curriculumId={curriculumId}
                                          slideIndex={currentIndex}
                                          blockIndex={i}
                                          slideTitle={s?.title ?? ''}
                                          slideContentForReport={(blks ?? []).map((bl) => (bl.header ? `### ${bl.header}\n\n` : '') + (bl.content ?? '')).join('\n\n')}
                                          showDirectEdit={showDirectEdit}
                                          showProposalUi={showProposalUi}
                                          quizReportLoading={!!quizReportLoading}
                                          onRemoveEmbed={handleRemoveEmbed}
                                          onEditBlock={() => {
                                            setEditingBlock({ slideIndex: currentIndex, blockIndex: i })
                                            setEditingValue(b.content ?? '')
                                          }}
                                          onProposeEdit={() => {
                                            if (!worksheetId) {
                                              setProposalDialog({ open: true, slideIndex: currentIndex, blockIndex: i, type: 'edit', originalContent: b.content, blockHeader: b.header })
                                            }
                                          }}
                                          onProposeAdd={() => {
                                            if (!worksheetId) {
                                              setProposalDialog({ open: true, slideIndex: currentIndex, blockIndex: i, type: 'add', blockHeader: b.header })
                                            }
                                          }}
                                          reportQuizWrong={reportQuizWrong}
                                          worksheetBlocksProposalDisabled={isWorksheetSlideMode}
                                          showWorksheetMarkdownEdit={!!worksheetId}
                                          onEditWorksheetMarkdown={() => void openWorksheetBlockEditorFromSlide(currentIndex)}
                                        />
                                      ) : (
                                        <>
                                          <div
                                            {...{ [POINTER_PROSE_ROOT_ATTR]: '' }}
                                            data-slide-index={currentIndex}
                                            data-block-index={i}
                                            className={cn(SLIDE_SYNC_MARKDOWN_CLASS, 'text-slate-200/95')}
                                          >
                                            {asArray(splitContentWithEmbeds(b.content ?? '')).map((p, j) => {
                                              if (p.type === 'text') return p.value ? <span key={j}>{p.value}</span> : null
                                              if (p.type === 'embed' && p.embedType === 'quiz') {
                                                const q = parseQuizData(p.urlOrId)
                                                if (!q) return null
                                                const hideAns = isWorksheetSlideMode
                                                return (
                                                  <div key={j} className="rounded-lg bg-violet-500/15 border border-violet-400/30 p-2.5">
                                                    <div className="text-violet-200 font-medium text-xs mb-1.5">{tr('Câu hỏi trắc nghiệm', 'Quiz question', '测验题', 'クイズ', '퀴즈')}</div>
                                                    <p className="text-slate-200/95 text-base md:text-lg mb-2">{q.question}</p>
                                                    <div className="space-y-1">
                                                      {q.options.map((opt, k) => (
                                                        <div key={k} className={['text-sm md:text-base pl-2 border-l-2', !hideAns && k === q.correctIndex ? 'border-emerald-400 text-emerald-300' : 'border-slate-600 text-slate-300'].join(' ')}>
                                                          {String.fromCharCode(65 + k)}. {hideAns ? String(opt).replace(/\s*\(Đáp án đúng\)\s*/gi, '').trim() || opt : opt}
                                                          {!hideAns && k === q.correctIndex && <span className="ml-1.5 text-emerald-400/80 text-[10px]">({tr('Đáp án đúng', 'Correct', '正确', '正解', '정답')})</span>}
                                                        </div>
                                                      ))}
                                                    </div>
                                                  </div>
                                                )
                                              }
                                              if (p.type === 'embed') {
                                                const ep = p as { type: 'embed'; embedType: EmbedType; urlOrId: string; rawMarker: string }
                                                return (
                                                  <div key={j} className="rounded-lg overflow-hidden border border-slate-600/60 relative group">
                                                    <ContentEmbed type={ep.embedType} urlOrId={ep.urlOrId} width={280} height={160} tr={tr} />
                                                    {curriculumId && (showDirectEdit || showProposalUi) && (
                                                      <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                          <button type="button" className="absolute top-1.5 right-1.5 p-1.5 rounded-md bg-slate-800/95 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-600/60 z-[100] shadow-lg">
                                                            <MoreVertical className="h-3.5 w-3.5" />
                                                          </button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" sideOffset={10} className="z-[120]">
                                                          <DropdownMenuItem onSelect={() => handleRemoveEmbed(currentIndex, i, ep.rawMarker)} className="text-rose-600 focus:text-rose-600 dark:text-rose-400 cursor-pointer gap-3">
                                                            <Trash2 className="h-4 w-4 shrink-0" />
                                                            {tr('Xóa', 'Delete', '删除', '削除', '삭제')}
                                                          </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                      </DropdownMenu>
                                                    )}
                                                  </div>
                                                )
                                              }
                                              return null
                                            })}
                                          </div>
                                          <div className="mt-2 flex flex-wrap gap-1.5">
                                            {(curriculumId || worksheetId) && asArray(splitContentWithEmbeds(b.content ?? '')).some((p) => p.type === 'embed' && p.embedType === 'quiz') && (
                                              asArray(splitContentWithEmbeds(b.content ?? '')).filter((p): p is { type: 'embed'; embedType: 'quiz'; urlOrId: string; rawMarker: string } => p.type === 'embed' && p.embedType === 'quiz').map((p, qIdx) => (
                                                <button
                                                  key={qIdx}
                                                  type="button"
                                                  disabled={!!quizReportLoading || !!worksheetId || !!examCode}
                                                  title={(worksheetId || examCode) ? tr('Chỉ cho giáo trình đã lưu', 'Only for saved curriculum', '仅限已保存课程', '保存済みカリキュラムのみ', '저장된 교육과정만') : undefined}
                                                  onClick={() => curriculumId && reportQuizWrong({
                                                    curriculumId,
                                                    slideIndex: currentIndex,
                                                    blockIndex: i,
                                                    quizMarker: p.rawMarker,
                                                    slideTitle: s?.title ?? '',
                                                    slideContent: (blks ?? []).map((bl) => (bl.header ? `### ${bl.header}\n\n` : '') + (bl.content ?? '')).join('\n\n'),
                                                  })}
                                                  className={cn('text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 transition-colors', curriculumId ? 'text-rose-300 hover:text-rose-200 bg-rose-500/20 border border-rose-400/30 disabled:opacity-50' : 'text-rose-400/60 bg-rose-500/10 border border-rose-400/20 cursor-not-allowed opacity-60')}
                                                >
                                                  <Flag className="h-3.5 w-3.5" />
                                                  {tr('Báo câu hỏi sai', 'Report wrong question', '报告题目错误', '問題が間違っていると報告', '문제 오류 신고')}
                                                </button>
                                              ))
                                            )}
                                            {showDirectEdit && (
                                              <button type="button" onClick={() => { setEditingBlock({ slideIndex: currentIndex, blockIndex: i }); setEditingValue(b.content ?? '') }} className="text-xs font-medium text-violet-300 hover:text-violet-200 px-2 py-1 rounded-lg bg-violet-500/20 border border-violet-400/30 flex items-center gap-1 transition-colors">
                                                <Edit3 className="h-3.5 w-3.5" />
                                                {tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                              </button>
                                            )}
                                            {showProposalUi && worksheetId && (
                                              <button
                                                type="button"
                                                onClick={() => void openWorksheetBlockEditorFromSlide(currentIndex)}
                                                className="text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 text-amber-300 hover:text-amber-200 bg-amber-500/20 border border-amber-400/30 transition-colors"
                                              >
                                                <Edit3 className="h-3.5 w-3.5" />
                                                {tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                              </button>
                                            )}
                                            {showProposalUi && !worksheetId && (
                                              <>
                                                <button type="button" disabled={false} onClick={() => setProposalDialog({ open: true, slideIndex: currentIndex, blockIndex: i, type: 'add', blockHeader: b.header })} className={cn('text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1', curriculumId ? 'text-emerald-300 hover:text-emerald-200 bg-emerald-500/20 border border-emerald-400/30' : 'text-emerald-400/60 bg-emerald-500/10 border border-emerald-400/20 cursor-not-allowed opacity-60')}>
                                                  <Plus className="h-3.5 w-3.5" />{tr('Đề xuất bổ sung', 'Propose addition', '建议补充', '追加提案', '추가 제안')}
                                                </button>
                                              </>
                                            )}
                                          </div>
                                        </>
                                      )}
                                      {blockProposals.length > 0 && (
                                        <div className="mt-2 space-y-1.5">
                                          {blockProposals.map((p) => (
                                            <SlideProposalVote key={p.id} proposal={p} currentUserId={currentUserId} tr={tr} onVoted={refreshProposals} onDeleted={refreshProposals} />
                                          ))}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                              )
                            })}
                            {slideMode === 'personal' && personalViewSubMode === 'current' && curriculumId && (
                              <button type="button" onClick={() => {
                                const newBlocks = [...blks, { header: tr('Nội dung', 'Content', '内容', '内容', '내용'), content: '' }]
                                updateSlideBlocksAndPersist(currentIndex, newBlocks)
                              }} className="w-full py-2 rounded-lg border-2 border-dashed border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-400/60 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors">
                                <Plus className="h-3.5 w-3.5" />
                                {tr('Thêm ý', 'Add point', '添加要点', '追加', '의견 추가')}
                              </button>
                            )}
                          </div>
                        ) : s?.content ? (
                          <div className="space-y-2">
                            <div className="rounded-lg bg-slate-800/60 p-2.5 border border-slate-600/60">
                              {(editingBlock?.slideIndex === currentIndex && editingBlock?.blockIndex === 0) ? (
                                <div className="space-y-2">
                                  <textarea value={editingValue} onChange={(e) => setEditingValue(e.target.value)} className="w-full rounded bg-slate-700 p-2 text-slate-200 text-base md:text-lg min-h-[80px]" />
                                  <div className="flex gap-2">
                                    <button type="button" onClick={() => {
                                      const newBlocks = parseContentToBlocks(editingValue)
                                      updateSlideBlocksAndPersist(currentIndex, newBlocks, '')
                                      setEditingBlock(null)
                                    }} className="text-xs text-emerald-400 px-2 py-1">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                                    <button type="button" onClick={() => setEditingBlock(null)} className="text-xs text-slate-400">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div
                                    {...{ [POINTER_PROSE_ROOT_ATTR]: '' }}
                                    data-slide-index={currentIndex}
                                    data-block-index={0}
                                    className={cn(SLIDE_SYNC_MARKDOWN_CLASS, 'text-slate-200')}
                                  >
                                    {asArray(splitContentWithEmbeds(s.content ?? '')).map((p, j) => {
                                      if (p.type === 'text') return p.value ? <span key={j}>{p.value}</span> : null
                                      if (p.type === 'embed' && p.embedType === 'quiz') {
                                        const q = parseQuizData(p.urlOrId)
                                        if (!q) return null
                                        const hideAns = isWorksheetSlideMode
                                        return (
                                          <div key={j} className="rounded-lg bg-violet-500/15 border border-violet-400/30 p-2.5">
                                            <div className="text-violet-200 font-medium text-xs mb-1.5">{tr('Câu hỏi trắc nghiệm', 'Quiz question', '测验题', 'クイズ', '퀴즈')}</div>
                                            <p className="text-slate-200/95 text-base md:text-lg mb-2">{q.question}</p>
                                            <div className="space-y-1">
                                              {q.options.map((opt, k) => (
                                                <div key={k} className={['text-sm md:text-base pl-2 border-l-2', !hideAns && k === q.correctIndex ? 'border-emerald-400 text-emerald-300' : 'border-slate-600 text-slate-300'].join(' ')}>
                                                  {String.fromCharCode(65 + k)}. {hideAns ? String(opt).replace(/\s*\(Đáp án đúng\)\s*/gi, '').trim() || opt : opt}
                                                  {!hideAns && k === q.correctIndex && <span className="ml-1.5 text-emerald-400/80 text-[10px]">({tr('Đáp án đúng', 'Correct', '正确', '正解', '정답')})</span>}
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        )
                                      }
                                      if (p.type === 'embed') {
                                        const ep = p as { type: 'embed'; embedType: EmbedType; urlOrId: string; rawMarker: string }
                                        return (
                                          <div key={j} className="rounded-lg overflow-hidden border border-slate-600/60 relative group">
                                            <ContentEmbed type={ep.embedType} urlOrId={ep.urlOrId} width={280} height={160} tr={tr} />
                                            {curriculumId && (slideMode === 'personal' && personalViewSubMode === 'current' || slideMode === 'shared' || slideMode === 'original' || slideMode === null) && (
                                              <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                  <button type="button" className="absolute top-1.5 right-1.5 p-1.5 rounded-md bg-slate-800/95 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-600/60 z-[100] shadow-lg">
                                                    <MoreVertical className="h-3.5 w-3.5" />
                                                  </button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" sideOffset={10} className="z-[120]">
                                                  <DropdownMenuItem onSelect={() => handleRemoveEmbed(currentIndex, 0, ep.rawMarker)} className="text-rose-600 focus:text-rose-600 dark:text-rose-400 cursor-pointer gap-3">
                                                    <Trash2 className="h-4 w-4 shrink-0" />
                                                    {tr('Xóa', 'Delete', '删除', '削除', '삭제')}
                                                  </DropdownMenuItem>
                                                </DropdownMenuContent>
                                              </DropdownMenu>
                                            )}
                                          </div>
                                        )
                                      }
                                      return null
                                    })}
                                  </div>
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {(curriculumId || worksheetId) && asArray(splitContentWithEmbeds(s.content ?? '')).filter((p): p is { type: 'embed'; embedType: 'quiz'; urlOrId: string; rawMarker: string } => p.type === 'embed' && p.embedType === 'quiz').map((p, qIdx) => (
                                      <button
                                        key={qIdx}
                                        type="button"
                                        disabled={!!quizReportLoading || !!worksheetId || !!examCode}
                                        title={(worksheetId || examCode) ? tr('Chỉ cho giáo trình đã lưu', 'Only for saved curriculum', '仅限已保存课程', '保存済みカリキュラムのみ', '저장된 교육과정만') : undefined}
                                        onClick={() => curriculumId && reportQuizWrong({
                                          curriculumId,
                                          slideIndex: currentIndex,
                                          blockIndex: 0,
                                          quizMarker: p.rawMarker,
                                          slideTitle: s?.title ?? '',
                                          slideContent: s.content ?? '',
                                        })}
                                        className={cn('text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 transition-colors', curriculumId ? 'text-rose-300 hover:text-rose-200 bg-rose-500/20 border border-rose-400/30 disabled:opacity-50' : 'text-rose-400/60 bg-rose-500/10 border border-rose-400/20 cursor-not-allowed opacity-60')}
                                      >
                                        <Flag className="h-3.5 w-3.5" />
                                        {tr('Báo câu hỏi sai', 'Report wrong question', '报告题目错误', '問題が間違っていると報告', '문제 오류 신고')}
                                      </button>
                                    ))}
                                    {slideMode === 'personal' && personalViewSubMode === 'current' && curriculumId && (
                                      <button type="button" onClick={() => { setEditingBlock({ slideIndex: currentIndex, blockIndex: 0 }); setEditingValue(s.content ?? '') }} className="text-xs font-medium text-violet-300 hover:text-violet-200 px-2 py-1 rounded-lg bg-violet-500/20 border border-violet-400/30 flex items-center gap-1">
                                        <Edit3 className="h-3.5 w-3.5" />{tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                      </button>
                                    )}
                                    {(slideMode === 'shared' || slideMode === 'original' || slideMode === null) && (curriculumId || worksheetId) && worksheetId && (
                                      <button
                                        type="button"
                                        onClick={() => void openWorksheetBlockEditorFromSlide(currentIndex)}
                                        className="text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 text-amber-300 hover:text-amber-200 bg-amber-500/20 border border-amber-400/30 transition-colors"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                        {tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                      </button>
                                    )}
                                    {(slideMode === 'shared' || slideMode === 'original' || slideMode === null) && curriculumId && !worksheetId && (
                                      <>
                                        <button type="button" onClick={() => setProposalDialog({ open: true, slideIndex: currentIndex, blockIndex: 0, type: 'add' })} className={cn('text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1', 'text-emerald-300 hover:text-emerald-200 bg-emerald-500/20 border border-emerald-400/30')}>
                                          <Plus className="h-3.5 w-3.5" />{tr('Đề xuất bổ sung', 'Propose addition', '建议补充', '追加提案', '추가 제안')}
                                        </button>
                                      </>
                                    )}
                                  </div>
                                  {proposals.filter((p) => p.slide_index === currentIndex && p.block_index === 0).map((p) => (
                                    <SlideProposalVote key={p.id} proposal={p} currentUserId={currentUserId} tr={tr} onVoted={refreshProposals} onDeleted={refreshProposals} />
                                  ))}
                                </>
                              )}
                            </div>
                            {slideMode === 'personal' && personalViewSubMode === 'current' && curriculumId && (
                              <button type="button" onClick={() => {
                                const newBlocks = [...parseContentToBlocks(s.content ?? ''), { header: tr('Nội dung', 'Content', '内容', '内容', '내용'), content: '' }]
                                updateSlideBlocksAndPersist(currentIndex, newBlocks, '')
                              }} className="w-full py-2 rounded-lg border-2 border-dashed border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/15 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors">
                                <Plus className="h-3.5 w-3.5" />{tr('Thêm ý', 'Add point', '添加要点', '追加', '의견 추가')}
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="text-slate-500 text-sm py-2">{tr('Không có nội dung', 'No content', '无内容', 'コンテンツなし', '내용 없음')}</p>
                        )}
                        </div>
                        </div>
                        {(curriculumId || worksheetId) && leftPanelMode === 'visual' && (
                          <div className="mt-2 rounded-lg border border-cyan-400/30 bg-cyan-500/10 p-2.5 space-y-2">
                            <div className="text-[11px] text-cyan-200/90">
                              {tr(
                                'Dữ liệu Visual theo slide (4 ô): dán công thức 2D (y=x^2 hoặc y=f(x), y=g(x) nhiều đồ thị) hoặc hình 3D (z=x^2+y^2, x^2+y^2+z^2=1, điểm (1,2,3), link geogebra.org/3d và geogebra.org/calculator), link YouTube/Desmos/PhET/Maps, link ảnh/audio, markdown ảnh ![](url), marker [geogebra:], [youtube:], [image:]... hoặc dán trực tiếp ảnh chụp màn hình bằng Ctrl+V.',
                                'Per-slide visual data (4 fields): paste a 2D formula (y=x^2 or y=f(x), y=g(x) for multiple graphs) or a 3D figure (z=x^2+y^2, x^2+y^2+z^2=1, point (1,2,3), geogebra.org/3d and geogebra.org/calculator links), YouTube/Desmos/PhET/Maps links, image/audio links, markdown image ![](url), markers like [geogebra:], [youtube:], [image:]... or paste screenshots directly with Ctrl+V.',
                                '每张幻灯片可视化数据（4项）：可粘贴二维公式 (y=x^2) 或三维图形 (z=x^2+y^2、x^2+y^2+z^2=1、点 (1,2,3)、geogebra.org/3d 与 geogebra.org/calculator 链接)、YouTube/Desmos/PhET/Maps 链接、图片/音频链接、Markdown 图片 ![](url)、[geogebra:]、[youtube:]、[image:] 等标记，或使用 Ctrl+V 直接粘贴截图。',
                                'スライド別Visualデータ（4項目）：2Dの式 (y=x^2) または3D図 (z=x^2+y^2、x^2+y^2+z^2=1、点 (1,2,3)、geogebra.org/3d と geogebra.org/calculator のURL)、YouTube/Desmos/PhET/Maps のURL、画像/音声URL、Markdown画像 ![](url)、[geogebra:] [youtube:] [image:] などのマーカーに加え、Ctrl+V でスクリーンショットを直接貼り付けできます。',
                                '슬라이드별 비주얼 데이터(4칸): 2D 수식(y=x^2) 또는 3D 도형(z=x^2+y^2, x^2+y^2+z^2=1, 점 (1,2,3), geogebra.org/3d 및 geogebra.org/calculator 링크), YouTube/Desmos/PhET/Maps 링크, 이미지/오디오 링크, 마크다운 이미지 ![](url), [geogebra:] [youtube:] [image:] 마커 또는 Ctrl+V로 스크린샷을 직접 붙여넣을 수 있습니다.'
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={s?.visualInput1 ?? ''}
                                onChange={(e) => updateCurrentSlideVisualInput('visualInput1', e.target.value)}
                                onPaste={(e) => handlePasteImageToVisualInput('visualInput1', e)}
                                onBlur={persistCurrentVisualInputs}
                                placeholder={tr('Ô 1: link/dữ liệu cần chèn', 'Field 1: embed link/data', '字段1：要插入的链接/数据', '項目1: 埋め込みリンク/データ', '칸1: 삽입할 링크/데이터')}
                                className="w-full rounded-md bg-slate-700/70 px-2.5 py-2 text-xs text-slate-100 border border-slate-600 focus:border-cyan-400/60"
                              />
                              <input
                                value={s?.visualInput2 ?? ''}
                                onChange={(e) => updateCurrentSlideVisualInput('visualInput2', e.target.value)}
                                onPaste={(e) => handlePasteImageToVisualInput('visualInput2', e)}
                                onBlur={persistCurrentVisualInputs}
                                placeholder={tr('Ô 2: link/dữ liệu cần chèn', 'Field 2: embed link/data', '字段2：要插入的链接/数据', '項目2: 埋め込みリンク/データ', '칸2: 삽입할 링크/데이터')}
                                className="w-full rounded-md bg-slate-700/70 px-2.5 py-2 text-xs text-slate-100 border border-slate-600 focus:border-cyan-400/60"
                              />
                              <input
                                value={s?.visualInput3 ?? ''}
                                onChange={(e) => updateCurrentSlideVisualInput('visualInput3', e.target.value)}
                                onPaste={(e) => handlePasteImageToVisualInput('visualInput3', e)}
                                onBlur={persistCurrentVisualInputs}
                                placeholder={tr('Ô 3: link/dữ liệu cần chèn', 'Field 3: embed link/data', '字段3：要插入的链接/数据', '項目3: 埋め込みリンク/データ', '칸3: 삽입할 링크/데이터')}
                                className="w-full rounded-md bg-slate-700/70 px-2.5 py-2 text-xs text-slate-100 border border-slate-600 focus:border-cyan-400/60"
                              />
                              <input
                                value={s?.visualInput4 ?? ''}
                                onChange={(e) => updateCurrentSlideVisualInput('visualInput4', e.target.value)}
                                onPaste={(e) => handlePasteImageToVisualInput('visualInput4', e)}
                                onBlur={persistCurrentVisualInputs}
                                placeholder={tr('Ô 4: link/dữ liệu cần chèn', 'Field 4: embed link/data', '字段4：要插入的链接/数据', '項目4: 埋め込みリンク/データ', '칸4: 삽입할 링크/데이터')}
                                className="w-full rounded-md bg-slate-700/70 px-2.5 py-2 text-xs text-slate-100 border border-slate-600 focus:border-cyan-400/60"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="w-full rounded-lg bg-slate-800/50 p-3 border border-slate-600/60 shrink-0">
                        <label className="block text-amber-300/95 font-medium mb-1.5 text-sm">{tr('Ghi chú', 'Notes', '备注', 'メモ', '메모')}</label>
                        <textarea value={notesValue} onChange={(e) => { setNotesValue(e.target.value); setNotesDirty(true) }} onBlur={handleBlur} placeholder={tr('Gợi ý câu hỏi, ví dụ...', 'Question hints, examples...', '问题提示、示例...', '質問のヒント、例...', '질문 힌트, 예시...')} className="w-full rounded-lg bg-slate-700/60 p-3 min-h-[64px] max-h-[120px] text-slate-200 placeholder-slate-500 border border-slate-600 focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 text-sm resize-y transition-colors" />
                      </div>
                    </div>
                  )
                })()}
              </div>
              </>
            ) : (
            <div className="flex-1 min-h-0 flex flex-col gap-1.5 p-3 overflow-hidden">
              {([tripleIdxPrev, tripleIdxCur, tripleIdxNext] as const).map((idx, step) => {
                const isCurrent = step === 1
                const label = `Slide ${idx + 1}`
                const s = slides[idx]
                const blks = !s ? [] : (Array.isArray(s.blocks) && s.blocks.length ? s.blocks : s.content ? parseContentToBlocks(s.content ?? '') : [])
                const canGo = idx >= 0 && idx < slides.length && idx !== currentIndex
                return (
                  <div
                    key={`${idx}-${currentIndex}`}
                    className={[
                      'rounded-lg border p-2 min-h-0 flex-1 flex flex-col transition-all overflow-hidden',
                      isCurrent ? 'bg-amber-500/10 ring-2 ring-amber-400/50 border-amber-400/40 shadow-lg' : 'bg-slate-800/40 border-slate-600/60 opacity-90 hover:opacity-95',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1 shrink-0 flex-wrap">
                      <span className={['truncate', isCurrent ? 'text-amber-300 font-bold text-base md:text-lg' : 'text-slate-500 text-xs font-medium'].join(' ')}>
                        {idx >= 0 && idx < slides.length ? `${idx + 1}/${slides.length} ${s?.title ?? ''}` : label} {isCurrent && `· ${label}`}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {canGo && (
                          <button type="button" onClick={() => window.opener?.postMessage({ type: 'slide-go', index: idx }, window.location.origin)} className="text-[11px] text-amber-400 hover:text-amber-300 px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 transition-colors">
                            {tr('Chuyển đến', 'Go to', '转到', '移動', '이동')}
                          </button>
                        )}
                        {isCurrent && idx > 0 && (
                          <button type="button" onClick={() => sendMergeSlides(idx - 1)} className="text-[11px] text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25" title={tr('Gộp slide trước', 'Merge prev', '合并上一张', '前を結合', '이전 병합')}>
                            {tr('Gộp trước', 'Merge prev', '合并前', '前を結合', '이전 병합')}
                          </button>
                        )}
                        {isCurrent && idx >= 0 && idx < slides.length - 1 && (
                          <button type="button" onClick={() => sendMergeSlides(idx)} className="text-[11px] text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25" title={tr('Gộp slide sau', 'Merge next', '合并下一张', '次を結合', '다음 병합')}>
                            {tr('Gộp sau', 'Merge next', '合并后', '次を結合', '다음 병합')}
                          </button>
                        )}
                        {isCurrent && (
                          getQuizCount(blks) < 1 ? (
                            <Popover open={quizDifficultyPopoverSlide === idx} onOpenChange={(o) => setQuizDifficultyPopoverSlide(o ? idx : null)}>
                              <PopoverTrigger asChild>
                                <button
                                  type="button"
                                  disabled={quizGenLoading !== null}
                                  className="text-xs text-violet-400 hover:text-violet-300 px-1.5 py-0.5 rounded bg-slate-700/50 flex items-center gap-1"
                                  title={tr('Tạo câu hỏi trắc nghiệm', 'Generate quiz', '生成测验', 'クイズ作成', '퀴즈 생성')}
                                >
                                  <Sparkles className="h-3 w-3" />
                                  {quizGenLoading === idx ? (
                                    tr('Đang tạo...', 'Creating...', '创建中...', '作成中...', '생성 중...')
                                  ) : (
                                    <>
                                      {tr('Tạo câu hỏi', 'Add quiz', '添加测验', 'クイズ追加', '퀴즈 추가')}
                                      {slideQuizGenCreditSuffix}
                                    </>
                                  )}
                                </button>
                              </PopoverTrigger>
                              <PopoverContent className="w-48 p-2" align="start">
                                <p className="text-xs font-medium text-foreground mb-2">{tr('Chọn độ khó', 'Select difficulty', '选择难度', '難易度を選択', '난이도 선택')}</p>
                                <div className="flex flex-col gap-1">
                                  {QUIZ_DIFFICULTIES.map((d) => (
                                    <button
                                      key={d}
                                      type="button"
                                      onClick={() => void handleGenerateQuiz(idx, d)}
                                      className={`text-left text-sm font-medium px-2.5 py-2 rounded-md transition-colors ${
                                        d === 'easy'
                                          ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                                          : d === 'medium'
                                            ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
                                            : 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                                      }`}
                                    >
                                      {d === 'easy' ? tr('Dễ', 'Easy', '简单', '易しい', '쉬움') : d === 'medium' ? tr('Trung bình', 'Medium', '中等', '普通', '보통') : tr('Khó', 'Hard', '困难', '難しい', '어려움')}
                                    </button>
                                  ))}
                                </div>
                              </PopoverContent>
                            </Popover>
                          ) : (
                            <button
                              type="button"
                              onClick={openQuizPopupFresh}
                              className="text-xs text-violet-400 hover:text-violet-300 px-1.5 py-0.5 rounded bg-slate-700/50 flex items-center gap-1"
                              title={tr('Xem câu hỏi trắc nghiệm', 'View quiz', '查看测验', 'クイズを見る', '퀴즈 보기')}
                            >
                              <ClipboardList className="h-3 w-3" />
                              {tr('Xem câu hỏi', 'View quiz', '查看测验', 'クイズを見る', '퀴즈 보기')}
                            </button>
                          )
                        )}
                        {isCurrent && (blks.length >= 2 || (blks.length === 1 && canSplitBlockAtQuiz(blks[0]?.content ?? ''))) && (
                          splitAtBlock !== null && splitAtBlock >= 0 ? (
                            <span className="flex items-center gap-1">
                              <select value={splitAtBlock} onChange={(e) => setSplitAtBlock(Number(e.target.value))} className="text-xs bg-slate-700 text-slate-200 rounded px-1 py-0.5 border border-slate-600">
                                {blks.slice(0, -1).map((_, i) => (
                                  <option key={i} value={i}>Sau block {i + 1}</option>
                                ))}
                              </select>
                              <button type="button" onClick={() => sendSplitSlide(idx, splitAtBlock)} className="text-xs text-amber-400 hover:text-amber-300">Tách</button>
                              <button type="button" onClick={() => setSplitAtBlock(null)} className="text-xs text-slate-400">Hủy</button>
                            </span>
                          ) : blks.length === 1 && canSplitBlockAtQuiz(blks[0]?.content ?? '') ? (
                            <button type="button" onClick={() => sendSplitAtQuiz(idx)} className="text-xs text-amber-400 hover:text-amber-300 px-1.5 py-0.5 rounded bg-slate-700/50" title="Tách slide tại ranh giới câu hỏi trắc nghiệm">
                              Tách tại câu hỏi
                            </button>
                          ) : (
                            <button type="button" onClick={() => setSplitAtBlock(0)} className="text-xs text-amber-400 hover:text-amber-300 px-1.5 py-0.5 rounded bg-slate-700/50" title="Tách slide tại ranh giới block">
                              Tách slide
                            </button>
                          )
                        )}
                      </div>
                    </div>
                    {blks.length > 0 ? (
                      <div data-teacher-chrome className="mb-1 shrink-0">
                        {renderSlideLevelTypingToolbar(idx, blks, 'compact')}
                      </div>
                    ) : null}
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1 text-base md:text-lg">
                      {blks.length > 0 ? (
                        <>
                          {blks.map((b, i) => {
                          const blockProposals = isCurrent && curriculumId ? proposals.filter((p) => p.slide_index === idx && p.block_index === i) : []
                          const isEditing = isCurrent && editingBlock?.slideIndex === idx && editingBlock?.blockIndex === i
                        const isBảnChung = slideMode === 'shared' || slideMode === 'original' || slideMode === null
                        const showProposalUi = Boolean(isCurrent && (curriculumId || worksheetId) && isBảnChung)
                        const showDirectEdit = Boolean(isCurrent && curriculumId && slideMode === 'personal' && personalViewSubMode === 'current')
                        const showSolutionTypingToolbar =
                          (isWorksheetSlideMode && !!(b as { isAnswer?: boolean }).isAnswer) ||
                          (!isWorksheetSlideMode && !!curriculumId)
                          return (
                            <div key={i} className="rounded-lg bg-slate-800/50 p-2 border border-slate-600/50">
                              {(b.header || (b as { isAnswer?: boolean }).isAnswer || (!!curriculumId && !worksheetId && !examCode)) && (
                                <div className="flex flex-wrap items-center gap-1 mb-0.5">
                                  <span className="text-amber-300/90 font-bold text-xs">{b.header || tr('Đáp án', 'Answer', '答案', '解答', '정답')}</span>
                                  {isWorksheetSlideMode && showSolutionTypingToolbar && (
                                    <button type="button" onClick={() => setAnswerVisibility((prev) => ({ ...prev, [`${idx}-${i}`]: !(prev[`${idx}-${i}`] !== false) }))} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-600/50 hover:bg-slate-600/70 text-slate-300 flex items-center gap-0.5" title={answerVisibility[`${idx}-${i}`] !== false ? tr('Ẩn đáp án trên màn hình học sinh và tạm dừng hiệu ứng gõ lời giải', 'Hide answer on student view and pause typing', '在学生界面隐藏答案并暂停打字', '生徒画面で解答を非表示・タイピング一時停止', '학생 화면에서 정답 숨기기 및 타이핑 일시정지') : tr('Hiện đáp án trên màn hình học sinh và tiếp tục gõ lời giải', 'Show answer on student view and resume typing', '在学生界面显示答案并继续打字', '生徒画面で解答を表示・タイピング再開', '학생 화면에서 정답 표시 및 타이핑 재개')}>
                                      {answerVisibility[`${idx}-${i}`] !== false ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                                      {answerVisibility[`${idx}-${i}`] !== false ? tr('Ẩn', 'Hide', '隐藏', '非表示', '숨김') : tr('Hiện', 'Show', '显示', '表示', '표시')}
                                    </button>
                                  )}
                                  {showSolutionTypingToolbar && isWorksheetSlideMode && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const key = `${idx}-${i}`
                                        setAnswerTypingSegmentsPerBlock((prev) => {
                                          const next = { ...prev }
                                          next[key] = !(next[key] !== false)
                                          return next
                                        })
                                      }}
                                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-600/50 hover:bg-slate-600/70 text-slate-300 flex items-center gap-0.5"
                                      title={
                                        answerTypingSegmentsPerBlock[`${idx}-${i}`] !== false
                                          ? tr(
                                              'Tắt gõ segment cho khối này',
                                              'Turn off segment typing for this block',
                                              '关闭此块的逐段打字',
                                              'このブロックのセグメント入力をオフ',
                                              '이 블록 세그먼트 타이핑 끄기'
                                            )
                                          : tr(
                                              'Bật gõ segment cho khối này',
                                              'Turn on segment typing for this block',
                                              '开启此块的逐段打字',
                                              'このブロックのセグメント入力をオン',
                                              '이 블록 세그먼트 타이핑 켜기'
                                            )
                                      }
                                    >
                                      {answerTypingEnabled[`${idx}-${i}`] !== false ? <KeyboardOff className="h-3 w-3" /> : <Keyboard className="h-3 w-3" />}
                                    </button>
                                  )}
                                </div>
                              )}
                              {isEditing ? (
                                <div className="space-y-1">
                                  <textarea value={editingValue} onChange={(e) => setEditingValue(e.target.value)} className="w-full rounded bg-slate-700 p-1.5 text-slate-200 text-xs min-h-[60px]" />
                                  <div className="flex gap-1">
                                    <button type="button" onClick={() => {
                                      const newBlocks = blks.map((bl, j) => j === i ? { ...bl, content: editingValue } : bl)
                                      updateSlideBlocksAndPersist(idx, newBlocks)
                                      setEditingBlock(null)
                                    }} className="text-[10px] text-emerald-400">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                                    <button type="button" onClick={() => setEditingBlock(null)} className="text-[10px] text-slate-400">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div className="text-slate-200 text-sm md:text-base whitespace-pre-wrap break-words leading-relaxed min-w-0 text-left space-y-1 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1">
                                    {asArray(splitContentWithEmbeds(b.content ?? '')).map((p, j) => {
                                      if (p.type === 'text') return p.value ? <span key={j} className="line-clamp-4">{p.value}</span> : null
                                      if (p.type === 'embed' && p.embedType === 'quiz') {
                                        const q = parseQuizData(p.urlOrId)
                                        if (!q) return null
                                        return (
                                          <div key={j} className="rounded bg-violet-500/15 border border-violet-400/30 p-1.5">
                                            <div className="text-violet-200 font-medium text-xs mb-0.5">{tr('Câu hỏi trắc nghiệm', 'Quiz', '测验', 'クイズ', '퀴즈')}</div>
                                            <p className="text-slate-200/95 text-sm md:text-base line-clamp-2">{q.question}</p>
                                          </div>
                                        )
                                      }
                                      if (p.type === 'embed') {
                                        return (
                                          <div key={j} className="rounded overflow-hidden border border-slate-600/60">
                                            <ContentEmbed type={p.embedType} urlOrId={p.urlOrId} width={200} height={120} tr={tr} />
                                          </div>
                                        )
                                      }
                                      return null
                                    })}
                                  </div>
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {(curriculumId || worksheetId) && asArray(splitContentWithEmbeds(b.content ?? '')).filter((p): p is { type: 'embed'; embedType: 'quiz'; urlOrId: string; rawMarker: string } => p.type === 'embed' && p.embedType === 'quiz').map((p, qIdx) => (
                                      <button key={qIdx} type="button" disabled={!!quizReportLoading || !!worksheetId || !!examCode} title={(worksheetId || examCode) ? tr('Chỉ cho giáo trình đã lưu', 'Only for saved curriculum', '仅限已保存课程', '保存済みカリキュラムのみ', '저장된 교육과정만') : undefined} onClick={() => curriculumId && reportQuizWrong({ curriculumId, slideIndex: idx, blockIndex: i, quizMarker: p.rawMarker, slideTitle: s?.title ?? '', slideContent: (blks ?? []).map((bl) => (bl.header ? `### ${bl.header}\n\n` : '') + (bl.content ?? '')).join('\n\n') })} className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded flex items-center gap-0.5', curriculumId ? 'text-rose-300 hover:text-rose-200 bg-rose-500/20 disabled:opacity-50' : 'text-rose-400/60 bg-rose-500/10 cursor-not-allowed opacity-60')}>
                                        <Flag className="h-2.5 w-2.5" />{tr('Báo sai', 'Report wrong', '报告错误', '誤り報告', '오류 신고')}
                                      </button>
                                    ))}
                                    {showDirectEdit && (
                                      <button type="button" onClick={() => { setEditingBlock({ slideIndex: idx, blockIndex: i }); setEditingValue(b.content ?? '') }} className="text-[10px] font-medium text-violet-300 hover:text-violet-200 px-1.5 py-0.5 rounded bg-violet-500/20 flex items-center gap-0.5">
                                        <Edit3 className="h-2.5 w-2.5" />{tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                      </button>
                                    )}
                                    {showProposalUi && worksheetId && (
                                      <button
                                        type="button"
                                        onClick={() => void openWorksheetBlockEditorFromSlide(idx)}
                                        className="text-[10px] font-medium px-1.5 py-0.5 rounded flex items-center gap-0.5 text-amber-300 hover:text-amber-200 bg-amber-500/20"
                                      >
                                        <Edit3 className="h-2.5 w-2.5" />
                                        {tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                      </button>
                                    )}
                                    {showProposalUi && !worksheetId && (
                                      <>
                                        <button type="button" onClick={() => setProposalDialog({ open: true, slideIndex: idx, blockIndex: i, type: 'add', blockHeader: b.header })} className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded flex items-center gap-0.5', curriculumId ? 'text-emerald-300 hover:text-emerald-200 bg-emerald-500/20' : 'text-emerald-400/60 bg-emerald-500/10 cursor-not-allowed opacity-60')}>
                                          <Plus className="h-2.5 w-2.5" />{tr('Đề xuất thêm', 'Propose add', '建议添加', '追加提案', '추가 제안')}
                                        </button>
                                      </>
                                    )}
                                  </div>
                                  {blockProposals.map((p) => (
                                    <SlideProposalVote key={p.id} proposal={p} currentUserId={currentUserId} tr={tr} onVoted={refreshProposals} onDeleted={refreshProposals} />
                                  ))}
                                </>
                              )}
                            </div>
                          )
                        })}
                        </>
                      ) : null}
                      {blks.length > 0 && isCurrent && slideMode === 'personal' && personalViewSubMode === 'current' && curriculumId && (
                        <button type="button" onClick={() => {
                          const newBlocks = [...blks, { header: tr('Nội dung', 'Content', '内容', '内容', '내용'), content: '' }]
                          updateSlideBlocksAndPersist(idx, newBlocks)
                        }} className="w-full py-1.5 rounded border border-dashed border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/15 text-[10px] font-medium flex items-center justify-center gap-1 transition-colors">
                          <Plus className="h-2.5 w-2.5" />{tr('Thêm ý', 'Add', '添加', '追加', '추가')}
                        </button>
                      )}
                      {blks.length === 0 ? (s?.content ? (
                        <div className="rounded-lg bg-slate-800/50 p-2 border border-slate-600/50">
                          {(isCurrent && editingBlock?.slideIndex === idx && editingBlock?.blockIndex === 0) ? (
                            <div className="space-y-1">
                              <textarea value={editingValue} onChange={(e) => setEditingValue(e.target.value)} className="w-full rounded bg-slate-700 p-1.5 text-slate-200 text-xs min-h-[50px]" />
                              <div className="flex gap-1">
                                <button type="button" onClick={() => {
                                  const newBlocks = parseContentToBlocks(editingValue)
                                  updateSlideBlocksAndPersist(idx, newBlocks, '')
                                  setEditingBlock(null)
                                }} className="text-[10px] text-emerald-400">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                                <button type="button" onClick={() => setEditingBlock(null)} className="text-[10px] text-slate-400">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="text-slate-200 text-sm md:text-base whitespace-pre-wrap break-words leading-relaxed min-w-0 text-left space-y-1 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1">
                                {asArray(splitContentWithEmbeds(s.content ?? '')).map((p, j) => {
                                  if (p.type === 'text') return p.value ? <span key={j} className="line-clamp-4">{p.value}</span> : null
                                  if (p.type === 'embed' && p.embedType === 'quiz') {
                                    const q = parseQuizData(p.urlOrId)
                                    if (!q) return null
                                    return (
                                      <div key={j} className="rounded bg-violet-500/15 border border-violet-400/30 p-1.5">
                                        <div className="text-violet-200 font-medium text-xs mb-0.5">{tr('Câu hỏi trắc nghiệm', 'Quiz', '测验', 'クイズ', '퀴즈')}</div>
                                        <p className="text-slate-200/95 text-sm md:text-base line-clamp-2">{q.question}</p>
                                      </div>
                                    )
                                  }
                                  if (p.type === 'embed') {
                                    return (
                                      <div key={j} className="rounded overflow-hidden border border-slate-600/60">
                                        <ContentEmbed type={p.embedType} urlOrId={p.urlOrId} width={200} height={120} tr={tr} />
                                      </div>
                                    )
                                  }
                                  return null
                                })}
                              </div>
                              {isCurrent && (curriculumId || worksheetId) && asArray(splitContentWithEmbeds(s.content ?? '')).filter((p): p is { type: 'embed'; embedType: 'quiz'; urlOrId: string; rawMarker: string } => p.type === 'embed' && p.embedType === 'quiz').map((p, qIdx) => (
                                <button key={qIdx} type="button" disabled={!!quizReportLoading || !!worksheetId || !!examCode} title={(worksheetId || examCode) ? tr('Chỉ cho giáo trình đã lưu', 'Only for saved curriculum', '仅限已保存课程', '保存済みカリキュラムのみ', '저장된 교육과정만') : undefined} onClick={() => curriculumId && reportQuizWrong({ curriculumId, slideIndex: idx, blockIndex: 0, quizMarker: p.rawMarker, slideTitle: s?.title ?? '', slideContent: s.content ?? '' })} className={cn('text-[10px] px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-rose-500/50 mt-1', curriculumId ? 'text-rose-400 hover:text-rose-300 bg-slate-700/50 disabled:opacity-50' : 'text-rose-400/60 bg-slate-700/30 cursor-not-allowed opacity-60')}>
                                  <Flag className="h-2.5 w-2.5" />{tr('Báo sai', 'Report wrong', '报告错误', '誤り報告', '오류 신고')}
                                </button>
                              ))}
                              {isCurrent && slideMode === 'personal' && personalViewSubMode === 'current' && curriculumId && (
                                <div className="mt-1">
                                  <button type="button" onClick={() => { setEditingBlock({ slideIndex: idx, blockIndex: 0 }); setEditingValue(s.content ?? '') }} className="text-[10px] text-violet-400 hover:text-violet-300 px-1.5 py-0.5 rounded bg-slate-700/50 flex items-center gap-0.5 border border-violet-500/50">
                                    <Edit3 className="h-2.5 w-2.5" />{tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                  </button>
                                </div>
                              )}
                              {isCurrent && (slideMode === 'shared' || slideMode === 'original' || slideMode === null) && worksheetId && (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void openWorksheetBlockEditorFromSlide(idx)}
                                    className="text-[10px] px-1.5 py-0.5 rounded flex items-center gap-0.5 text-amber-400 hover:text-amber-300 bg-slate-700/50 border border-amber-500/50"
                                  >
                                    <Edit3 className="h-2.5 w-2.5" />
                                    {tr('Sửa', 'Edit', '编辑', '編集', '편집')}
                                  </button>
                                </div>
                              )}
                              {isCurrent && (slideMode === 'shared' || slideMode === 'original' || slideMode === null) && curriculumId && !worksheetId && !examCode && (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  <button type="button" onClick={() => setProposalDialog({ open: true, slideIndex: idx, blockIndex: 0, type: 'add' })} className="text-[10px] px-1.5 py-0.5 rounded flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 bg-slate-700/50 border border-emerald-500/50">
                                    <Plus className="h-2.5 w-2.5" />{tr('Đề xuất bổ sung', 'Propose addition', '建议补充', '追加提案', '추가 제안')}
                                  </button>
                                </div>
                              )}
                              {proposals.filter((p) => p.slide_index === idx && p.block_index === 0).map((p) => (
                                <SlideProposalVote key={p.id} proposal={p} currentUserId={currentUserId} tr={tr} onVoted={refreshProposals} onDeleted={refreshProposals} />
                              ))}
                            </>
                          )}
                        </div>
                      ) : (
                        <p className="text-slate-500 text-xs">{tr('Không có nội dung', 'No content', '无内容', 'コンテンツなし', '내용 없음')}</p>
                      )) : null}
                      {blks.length === 0 && s?.content && isCurrent && slideMode === 'personal' && personalViewSubMode === 'current' && curriculumId && (
                        <button type="button" onClick={() => {
                          const newBlocks = [...parseContentToBlocks(s.content ?? ''), { header: tr('Nội dung', 'Content', '内容', '内容', '내용'), content: '' }]
                          updateSlideBlocksAndPersist(idx, newBlocks, '')
                        }} className="w-full py-1 rounded border border-dashed border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10 text-[10px] flex items-center justify-center gap-0.5 mt-0.5">
                          <Plus className="h-3 w-3" />{tr('Thêm ý', 'Add point', '添加要点', '追加', '의견 추가')}
                        </button>
                      )}
                    </div>
                    {isCurrent && (
                      <div className="mt-1.5 pt-1.5 border-t border-slate-600/60 shrink-0">
                        <label className="block text-amber-300/90 font-medium text-[10px] mb-0.5">{tr('Ghi chú', 'Notes', '备注', 'メモ', '메모')}</label>
                        <textarea
                          value={notesValue}
                          onChange={(e) => { setNotesValue(e.target.value); setNotesDirty(true) }}
                          onBlur={handleBlur}
                          placeholder={tr('Gợi ý câu hỏi, ví dụ...', 'Question hints, examples...', '问题提示、示例...', '質問のヒント、例...', '질문 힌트, 예시...')}
                          className="w-full rounded bg-slate-700/50 p-1.5 min-h-[36px] max-h-[64px] text-slate-200 placeholder-slate-500 border border-slate-600 focus:border-amber-500/50 text-xs resize-y transition-colors"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
              </div>
            )}
          </div>
        </div>
        </div>
      )}
      {renderPhoneReviewDock()}
      {narrowTeacherLayout && content ? (
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-700 bg-slate-950 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-control="len-tivi"
            onClick={() => { void shareStudentWindowToDisplay() }}
            className="flex h-11 min-w-0 shrink items-center justify-center gap-1 rounded-xl bg-violet-600 px-2.5 text-sm font-semibold text-white"
            title={tr(
              'Chia sẻ đúng cửa sổ học sinh lên tivi hoặc máy chiếu. Không chia sẻ cửa sổ khác.',
              'Share only the student window to a TV or projector. No other window is shared.',
              '只把学生窗口分享到电视或投影仪，不分享其他窗口。',
              '生徒のウィンドウだけをテレビまたはプロジェクターに共有します。他のウィンドウは共有しません。',
              '학생 창만 TV나 프로젝터로 공유합니다. 다른 창은 공유하지 않습니다.'
            )}
          >
            <Tv className="h-4 w-4 shrink-0" />
            <span className="truncate">{tr('Lên tivi', 'To TV', '投到电视', 'テレビへ', 'TV로')}</span>
          </button>
          <button
            type="button"
            data-control="prev"
            onClick={() => sendSlideControl('slide-prev')}
            disabled={currentIndex <= 0}
            className="flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-amber-400 px-3 text-sm font-semibold text-slate-900 disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            {tr('Trước', 'Back', '上一张', '前へ', '이전')}
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-center text-xs font-semibold tabular-nums text-slate-200">
              {tr('Slide', 'Slide', '幻灯片', 'スライド', '슬라이드')} {currentIndex + 1}/{slideTitles.length || slides.length}
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-700" aria-hidden>
              <div
                className="h-full rounded-full bg-amber-400"
                style={{ width: `${(slideTitles.length || slides.length) ? ((currentIndex + 1) / (slideTitles.length || slides.length)) * 100 : 0}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            data-control="next"
            onClick={() => sendSlideControl('slide-next')}
            disabled={currentIndex >= (slideTitles.length || slides.length) - 1}
            className="flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-amber-400 px-3 text-sm font-semibold text-slate-900 disabled:opacity-35"
          >
            {tr('Tiếp', 'Next', '下一张', '次へ', '다음')}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      ) : null}
      </div>
      {proposalDialog && curriculumId && (
        <SlideProposalDialog
          open={proposalDialog.open}
          onOpenChange={(open) => !open && setProposalDialog(null)}
          curriculumId={curriculumId}
          slideIndex={proposalDialog.slideIndex}
          blockIndex={proposalDialog.blockIndex}
          segmentType={proposalDialog.type}
          originalContent={proposalDialog.originalContent}
          blockHeader={proposalDialog.blockHeader}
          tr={tr}
          onSuccess={async () => {
            await refreshProposals()
            requestCurriculum()
          }}
        />
      )}
      <PersonalHistorySheet
        open={personalHistoryOpen}
        onOpenChange={setPersonalHistoryOpen}
        curriculumId={curriculumId}
        tr={tr}
        onRestored={sendRefreshPersonalAfterReset}
      />
      <SlideEditHistorySheet
        open={sharedHistoryOpen}
        onOpenChange={setSharedHistoryOpen}
        curriculumId={curriculumId}
        tr={tr}
      />
      {visualFullscreenOpen && leftPanelMode === 'visual' && slides[currentIndex] && (() => {
        const s = slides[currentIndex]
        const { layout, cells } = getVisualCells(s)
        const hasAny = cells.some((cell) => cell.visualEmbed || cell.imageUrl)
        const showSingleCell = teacherExpandedCellIndex != null && layout > 1
        const displayCells = showSingleCell && cells[teacherExpandedCellIndex] ? [cells[teacherExpandedCellIndex]] : cells
        const displayIndices = showSingleCell && teacherExpandedCellIndex != null ? [teacherExpandedCellIndex] : cells.map((_, i) => i)
        const gridClass =
          !showSingleCell && layout === 2
            ? 'grid min-h-0 grid-rows-2 gap-2'
            : !showSingleCell && layout === 4
              ? 'grid min-h-0 grid-cols-2 grid-rows-2 gap-2'
              : ''
        const emptyImageLabel = tr('Slide này chưa có ảnh', 'This slide has no image', '这张幻灯片没有图片', 'このスライドに画像はありません', '이 슬라이드에는 이미지가 없습니다')
        const galleryUrls = slides.map((item) => {
          const visual = getVisualCells(item)
          return expandedGalleryImageUrl(visual.layout, visual.cells[0])
        })
        const gallery = Boolean(galleryUrls[currentIndex])
        return (
          <div ref={teacherVisualOverlayRef} className="fixed inset-0 z-[105] flex min-h-0 flex-col bg-black">
            <div className="z-20 flex h-12 w-full shrink-0 items-center justify-between gap-2 bg-black/80 px-3 sm:h-14 sm:px-4">
              <span className="min-w-0 truncate text-sm text-white/80">{currentIndex + 1}/{slides.length} {s.title}</span>
              <button
                type="button"
                onClick={closeTeacherVisualFullscreen}
                className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-white/20 px-3 text-sm font-medium text-white transition-colors hover:bg-white/30 sm:px-4"
                title={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
              >
                <X className="h-5 w-5" />
                <span className="hidden sm:inline">{tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}</span>
              </button>
            </div>
            <div
              className="relative flex min-h-0 flex-1 flex-col"
              {...expandedImageSwipe}
            >
            <div
              className="flex min-h-0 flex-1 flex-col px-2 pb-2 sm:px-4 sm:pb-4"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeTeacherVisualFullscreen()
              }}
            >
                <div
                  ref={teacherVisualFrameRef}
                  className={cn(
                    'flex min-h-0 w-full flex-1 overflow-hidden min-w-0',
                    showSingleCell || layout === 1 ? 'flex-col gap-4' : gridClass
                  )}
                  onClick={(e) => e.stopPropagation()}
                >
                {gallery ? (
                  <ExpandedImageStage urls={galleryUrls} index={currentIndex} emptyLabel={emptyImageLabel} />
                ) : hasAny ? displayCells.map((cell, i) => {
                  const cellFillClass =
                    showSingleCell || layout === 1 ? 'min-h-0 w-full flex-1 basis-0' : 'h-full min-h-0 min-w-0'
                  return (
                  <div
                    key={displayIndices[i] ?? i}
                    className={cn('relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/30', cellFillClass)}
                  >
                    {cell.visualEmbed ? (
                      (() => {
                        const embeds = parseContentEmbeds(cell.visualEmbed)
                        const first = embeds[0]
                        if (!first) return <div className="min-h-0 flex-1 basis-0" />
                        return (
                          <div className="flex min-h-0 flex-1 basis-0 flex-col">
                            <ContentEmbed type={first.type} urlOrId={first.urlOrId} tr={tr} hideQuiz fill className="!my-0 !rounded-xl !border-0" />
                          </div>
                        )
                      })()
                    ) : cell.imageUrl ? (
                      <div className="flex min-h-0 flex-1 basis-0 items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element -- slide visual imageUrl is dynamic/remote */}
                        <img src={cell.imageUrl} alt="" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                      </div>
                    ) : (
                      <div className="min-h-0 flex-1 basis-0 bg-white/5" />
                    )}
                  </div>
                  )
                }) : (
                  <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-white/70">
                    {tr('Slide này chưa có ảnh', 'This slide has no image', '这张幻灯片没有图片', 'このスライドに画像はありません', '이 슬라이드에는 이미지가 없습니다')}
                  </div>
                )}
                </div>
            </div>
            <ExpandedImageNav
              index={currentIndex}
              count={slides.length}
              onPrev={() => goExpandedImage(-1)}
              onNext={() => goExpandedImage(1)}
              tr={tr}
            />
            </div>
          </div>
        )
      })()}
      {slides[currentIndex] && (
        <QuizPopupDialog
          open={quizPopupOpen}
          onOpenChange={(open) => {
            setQuizPopupOpen(open)
            setQuizSessionData((prev) => {
              const next = { ...prev }
              for (const k of Object.keys(next)) {
                if (k.startsWith(`${currentIndex}-`)) delete next[k]
              }
              return next
            })
            setQuizSessionSettings((prev) => {
              const next = { ...prev }
              for (const k of Object.keys(next)) {
                if (k.startsWith(`${currentIndex}-`)) delete next[k]
              }
              return next
            })
            sendToStudentView({ type: 'quiz-session-reset-slide', slideIndex: currentIndex })
          }}
          slide={slides[currentIndex]}
          slideIndex={currentIndex}
          curriculumId={curriculumId ?? undefined}
          tr={tr}
          teacherMode
          quizSessionCodes={Object.fromEntries(Object.entries(quizSessionData).map(([k, v]) => [k, v.sessionCode]))}
          quizSessionTimers={{
            ...Object.fromEntries(Object.entries(quizSessionSettings).map(([k, v]) => [k, v.quizDurationSeconds])),
            ...Object.fromEntries(Object.entries(quizSessionData).map(([k, v]) => [k, v.quizDurationSeconds])),
          }}
          quizSessionAutoReveal={Object.fromEntries(Object.entries(quizSessionSettings).map(([k, v]) => [k, v.autoRevealOnTimerEnd]))}
          onQuizSettingsChange={(si, bi, settings) => {
            const key = `${si}-${bi}`
            let changed = false
            setQuizSessionSettings((prev) => {
              const cur = prev[key]
              if (cur && cur.quizDurationSeconds === settings.quizDurationSeconds && cur.autoRevealOnTimerEnd === settings.autoRevealOnTimerEnd) {
                return prev
              }
              changed = true
              return { ...prev, [key]: settings }
            })
            if (!changed) return
            sendToStudentView({ type: 'quiz-session-settings', slideIndex: si, blockIndex: bi, quizDurationSeconds: settings.quizDurationSeconds, autoRevealOnTimerEnd: settings.autoRevealOnTimerEnd })
          }}
          onQuizSessionCreated={(si, bi, code, quizDurationSeconds) => {
            const key = `${si}-${bi}`
            const data = { sessionCode: code, quizDurationSeconds: quizDurationSeconds ?? 60 }
            setQuizSessionData((prev) => ({ ...prev, [key]: data }))
            sendToStudentView({ type: 'quiz-session-code', slideIndex: si, blockIndex: bi, sessionCode: code, quizDurationSeconds: data.quizDurationSeconds })
          }}
          renderScan={!examCode && slides[currentIndex] ? (questionIndex) => (
            <AnswerScanLaunch
              presentation="code"
              worksheetId={worksheetId || undefined}
              curriculumId={!worksheetId ? curriculumId ?? undefined : undefined}
              questions={scanQuestionsFromSlide(slides[currentIndex])}
              questionIndex={questionIndex}
              phoneMode={Boolean(phoneFollowerId)}
              onShowStudent={showAnswerBoard}
            />
          ) : undefined}
        />
      )}
      <VirtualMouseOverlay variant="remote-student" controllerRef={studentMouseRef} />
      {gvWorksheetEditFilter && worksheetId && (
        <WorksheetEditSectionPopup
          open={true}
          onClose={resetGvWorksheetEdit}
          worksheetId={worksheetId}
          filter={gvWorksheetEditFilter}
          blocks={gvWorksheetEditBlocks}
          blockIndex={gvWorksheetEditBlockIndex}
          blockContent={gvWorksheetEditBlockContent}
          onBlockContentChange={setGvWorksheetEditBlockContent}
          onSelectBlock={(idx) => void loadGvWorksheetEditorAtGlobalIndex(idx)}
          onCancelEdit={resetGvWorksheetEdit}
          onSave={() => void handleGvSaveWorksheetBlockEdit()}
          saving={gvWorksheetEditSaving}
          saveDisabled={
            !worksheetId?.trim() ||
            gvWorksheetEditBlockContent.trim() ===
              (gvWorksheetEditBlockIndex != null && gvWorksheetEditBlocks[gvWorksheetEditBlockIndex]
                ? toEditableBlockContent(
                    gvWorksheetEditBlocks[gvWorksheetEditBlockIndex].content,
                    gvWorksheetEditBlocks[gvWorksheetEditBlockIndex].type === 'essay' ? 'essay' : 'quiz',
                  )
                : ''
              ).trim()
          }
          tr={tr}
        />
      )}
      <AnswerTypingPositionPopover
        open={answerRevealJumpPopoverSlideIndex !== null}
        onOpenChange={(o) => {
          if (!o) closeAnswerRevealJumpDialog()
        }}
        anchorRef={answerRevealJumpAnchorRef}
        totalSegments={answerRevealJumpSlideSegmentTotal}
        draft={answerRevealJumpDraft}
        onDraftChange={setAnswerRevealJumpDraft}
        disabled={false}
        onApply={(n) => {
          const si = answerRevealJumpPopoverSlideIndex
          if (si == null) return
          const blks = slides[si]?.blocks ?? []
          const distributed = distributeGlobalRevealAcrossSlide(n, blks, si, answerRevealJumpOpts)
          setAnswerRevealProgress((prev) => ({ ...prev, ...distributed }))
        }}
        tr={tr}
      />
      <Toaster />
      <StudentDisplayShareDialog
        result={studentDisplayShare}
        onClose={() => setStudentDisplayShare(null)}
        tr={tr}
      />
      <TeacherWorkspaceNotice
        ready={!phoneFollowerId && !narrowTeacherLayout && !!content && slides.length > 0}
        onOpenStudent={() => {
          if (slides.length <= 0) return
          if (studentViewOpened) viewOpenedStudentView()
          else openStudentView()
        }}
        onProjectStudent={() => startStudentProjector()}
        tr={tr}
      />
      {narrowTeacherLayout ? null : (
      <button
        type="button"
        onClick={() => startStudentProjector()}
        title={tr(
          'Bật trình chiếu cho cửa sổ học sinh (toàn màn hình cho máy chiếu)',
          'Enable projector mode on student window (fullscreen for projector)',
          '在学生窗口开启投影（全屏适配投影仪）',
          '生徒画面で投影モード（フルスクリーン）',
          '학생 화면 투영 모드 (전체 화면)'
        )}
        className="fixed bottom-3 right-3 z-[120] inline-flex items-center gap-2 rounded-lg border border-white/20 bg-violet-700/90 px-3 py-2 text-xs font-semibold text-white shadow-xl hover:bg-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-300 print:hidden"
      >
        <MonitorPlay className="h-4 w-4" />
        <span className="hidden sm:inline">{tr('Trình chiếu HS', 'Project to student', '投影至学生', '生徒画面投影', '학생 화면 투영')}</span>
      </button>
      )}
    </div>
  )
}

