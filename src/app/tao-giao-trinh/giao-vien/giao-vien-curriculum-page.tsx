'use client'

import { readWebLocaleFromDocumentCookie } from '@/lib/i18n/read-web-locale-cookie'
import { markExamTeacher } from '@/lib/exam-teacher-mark'

import React, { useEffect, useLayoutEffect, useState, useCallback, useRef, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { Sparkles, Edit3, Plus, FileText, Maximize2, Minimize2, X, ClipboardList, ClipboardCheck, Flag, Presentation, MoreVertical, Trash2, Eye, EyeOff, Keyboard, KeyboardOff, Pause, Play, Target, ChevronLeft, ChevronRight, ChevronDown, Tv, FolderOpen, Loader2, Check, Languages } from 'lucide-react'
import { cn } from '@/lib/utils'
import { splitContentWithEmbeds, parseQuizData, parseContentEmbeds, ContentEmbed, type EmbedType } from '../components/content-embed'
import { parseContentToBlocks } from '../lib/curriculum-to-slides'
import { presentationBeatCount, presentationBlocks, stepPresentationBeat } from '../lib/presentation-beat'
import { parseWorksheetToSlides, questionsToSlides } from '@/lib/worksheet-to-slides'
import { latexToReadable } from '../lib/latex-to-readable'
import { buildSpatialGeoGebraUrl } from '../lib/geogebra-spatial'
import { SlideProposalDialog } from '../components/slide-proposal-dialog'
import { SlideProposalVote } from '../components/slide-proposal-vote'
import { PresentationControlBar } from '../components/presentation-control-bar'
import { ScrollableToolbarRail, ToolbarScrollCoachmark } from '../components/scrollable-toolbar-rail'
import { TeacherPhoneSandTimerPicker } from '../components/teacher-phone-sand-timer-picker'
import { TeacherPhoneAutoPlayPicker } from '../components/teacher-phone-autoplay-picker'
import { ComputerLessonLinkDialog, TeacherPhoneRemoteDialog } from '../components/teacher-phone-remote-dialog'
import { StudentDisplayShareDialog, TeacherWorkspaceNotice, FullSlideToggleButton, type StudentTvNotice } from '../components/teacher-workspace-notice'
import { ExpandedImageNav, ExpandedImageStage, expandedGalleryImageUrl, useExpandedImageSwipe } from '../components/expanded-image-nav'
import {
  CurriculumFullscreenOverlay,
  applyCurriculumFullscreenScroll,
  clientPointForCurriculumFullscreenPointer,
  findVisibleCurriculumFsScroller,
  readCurriculumFullscreenScroll,
  type CurriculumFullscreenPayload,
} from '../components/curriculum-fullscreen-overlay'
import { AnswerScanLaunch, scanQuestionsFromSlide } from '@/components/lop/answer-scan-launch'
import { openDetachedTeacherSlideWindow } from '@/lib/tao-giao-trinh/teacher-slide-window'
import { TeacherWhiteboardCanvas, applyRemoteWhiteboard, emptyWhiteboardState, type WhiteboardLivePointer } from '../components/teacher-whiteboard-canvas'
import {
  isTeacherLeftPaneWire,
  isWhiteboardWireType,
  sanitizeSpace3DState,
  sanitizeWhiteboardCamera,
  sanitizeWhiteboardObjects,
  serializeWhiteboardSnapshot,
  teacherSlideLeftPaneFromMode,
  clientPointForWhiteboardPointer,
  type WhiteboardState,
} from '../lib/teacher-whiteboard'
import { createPhoneCommandQueue, phoneOpenableUrl } from '../lib/phone-remote-client'
import { AnimatedCharReveal } from '../components/animated-char-reveal'
import { CurriculumBlockContentWithEmbeds } from '../components/curriculum-block-content-with-embeds'
import { SlideEnglishAssistProvider } from '../components/slide-english-assist'
import {
  slidesHaveNativeBilingual,
  stripBilingualEnglishFromSlides,
  stripBilingualVietnameseFromSlides,
} from '../lib/slide-bilingual-lines'
import { isEnglishCurriculumSubject } from '@/lib/english-coach/standard-english-voices'
import type { TeacherGender } from '@/lib/lop/teacher-public-name'
import { WorksheetAnswerTypedBody } from '../components/worksheet-answer-typed-body'
import {
  POINTER_PROSE_ROOT_ATTR,
  SLIDE_POINTER_CHAIN_BLOCK_CLASS,
  SLIDE_POINTER_CHAIN_BLOCKS_CLASS,
  SLIDE_POINTER_CHAIN_CARD_CLASS,
  SLIDE_POINTER_CHAIN_HEADER_CLASS,
  SLIDE_POINTER_CHAIN_TITLE_CLASS,
  SLIDE_POINTER_SINGLE_BLOCK_CLASS,
  SLIDE_POINTER_SINGLE_BLOCKS_CLASS,
  SLIDE_POINTER_SINGLE_BODY_CLASS,
  SLIDE_POINTER_SINGLE_HEADER_CLASS,
  SLIDE_POINTER_SINGLE_TITLE_CLASS,
  SLIDE_SYNC_MARKDOWN_CLASS,
} from '../components/slide-sync-markdown-classes'
import { slideProjectionStyle } from '../lib/slide-projection-type'
import { clientPointForPointerTextHit, readPointerTextHit } from '../components/slide-pointer-text-hit'
import { revealClientPointInScroller, scrollerContaining } from '../lib/reveal-pointer-in-view'
import { resolvePointerSyncElement } from '../lib/pointer-sync-anchor'
import { pickChainImageSlideIndex } from '../components/student-chain-image-index'
import { bindLatestPointerFrame, VirtualMouseOverlay, type VirtualMouseController } from '../components/virtual-mouse-overlay'
import { AnswerTypingPositionPopover } from '../components/answer-typing-position-popover'
import {
  blockTypingSegmentCount,
  curriculumSlideTitleRevealKey,
  curriculumSlideTitleTypingText,
  curriculumTypingIncludesHeaders,
  distributeGlobalRevealAcrossSlide,
  findFirstSequentialSolutionBlockIndex,
  globalRevealedSegmentsOnSlide,
  healSequentialReveal,
  runTypingClockTick,
  slideSolutionSegmentsGlobalTotal,
  splitBlockTypingReveal,
  typableSolutionBlockIndices,
  typingCursorPhase,
  worksheetAnswerSegmentCount,
} from '@/app/tao-giao-trinh/lib/worksheet-answer-segments'
import { typingRevealBus } from '@/app/tao-giao-trinh/lib/typing-reveal-bus'
import {
  getOrCreatePresentationSyncId,
  getPresentationBroadcastChannelName,
  savePresentationSyncSnapshot,
} from '../lib/presentation-broadcast'
import { getStudentSlideWindowConfig, isPathMatchingStudentSlideKind, onlyOneDisplayConnected, openStudentSlidePopup, openStudentUrlPopup, placeStudentWindowOnDisplay, shareStudentWindowOnExternalDisplay, warmDisplayPermission, STUDENT_WINDOW_NAME_CURRICULUM, STUDENT_WINDOW_TO_TV, STUDENT_WINDOW_TO_TV_RESULT, studentSlideUrlWithSync, studentTvCommandIsLive } from '../lib/student-slide-window'
import { TEACHER_SLIDE_WINDOW_TARGET_NAME } from '@/lib/tao-giao-trinh/teacher-slide-window'
import { QuizPopupDialog } from '../components/quiz-popup-dialog'
import { getCurriculumById, getSlideProposalsForCurriculum, readLessonAssistantImagesAction, saveSlidesToCurriculum, saveUserCustomizedSlides, saveWorksheetContent } from '../actions'
import { parseWorksheetIntoBlocks, replaceBlockInMarkdown } from '../lib/worksheet-parse-questions'
import { resolveWorksheetEditBlockGlobalIndex } from '../lib/worksheet-slide-to-block-index'
import { toEditableBlockContent } from '../lib/worksheet-editable-block-content'
import { WorksheetEditSectionPopup } from '../components/worksheet-edit-section-popup'
import { CURRICULUM_UI_CREDITS, formatCurriculumCredits } from '../lib/curriculum-credit-costs'
import { ImageEnginePicker } from '@/components/ai/image-engine-picker'
import { imageEngineCredit, type GptImageQuality } from '@/lib/ai/image-engine'
import { getInfographicStrokeBucketKey, infographicBrushSizeNorm, sanitizeSlideInk, type SlideInfographic } from '../lib/slide-infographic'
import { planSlideInk, slideInkProgressFromTyping, type SlideInkPenFrame } from '../lib/slide-ink-pen'
/** Một lần tạo ảnh nền cho mỗi tiết trong phiên trang này. Tải lại trang thì chạy tiếp phần còn thiếu. */
const backgroundInfographicJobs = new Set<string>()
const slideImageInflight = new Set<string>()
import {
  applyInfographicToDefaultVisualCells,
  skipInfographicDefaultSwapCurriculumPage,
  visualImageIsCurriculumInfographic,
} from '../lib/default-visual-image'
import { coalesceEssayParts, formatEssayEditText, getEssayProblem, getEssaySolution, getThinkingGuide, normalizeSolutionToStr } from '../lib/worksheet-content-json'
import { useToast } from '@/hooks/use-toast'
import { Toaster } from '@/components/ui/toaster'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ensureCurriculumLessonSlidesPreparedAction, getCurriculumSlidesByLessonCachedAction, getSampleCurriculumLessonSlidesAction, lessonHasOpenSlideEditAction, markTeacherReviewedLessonAction, saveCurriculumLessonInfographicAction, saveReviewedLessonMarkdownAction, teacherHasReviewedLessonAction } from '../lesson-actions'
import { TeachClassDialog } from '@/components/lop/teach-class-dialog'
import { attachLessonToClass, listClassesForTeaching } from '@/app/lop/class-lesson-actions'
import type { TeachClassOption } from '@/lib/db/class-taught-lessons-pg'
import { replaceCurriculumExercise } from '@/app/tao-giao-trinh/lib/curriculum-math-check'
import { LessonExampleReviewDialog, patchSlidesWithReviewedExercise } from './lesson-example-review-dialog'
import { detectAppleSlideDevice, useAppleSlideShell } from '../lib/apple-slide-shell'
import {
  trackCurriculumSectionOpen,
  useCurriculumBehaviorSession,
} from '@/lib/curriculum/use-curriculum-behavior-tracker'

const TEACHER_CURRICULUM_RUNTIME_CACHE_KEY = 'tao-giao-trinh:teacher-curriculum-runtime:v1'
const TEACHER_CAST_COMPUTER_KEY = 'nano-teacher-cast-computer'

/** Cùng đường điện thoại mở sau khi quét QR. */
function teacherPhoneFollowerPath(sessionId: string): string {
  const params = new URLSearchParams()
  params.set('phone', sessionId)
  return `/giao-trinh/giao-vien?${params.toString()}`
}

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
  /** Ảnh trợ giảng của riêng slide này. Không dùng khóa `infographic` — khóa đó bị xóa khi lưu. */
  assistantImage?: SlideInfographic
}

type InfographicSourceView = 'visual' | 'slide' | 'lesson' | 'curriculum'

function isInfographicSourceView(value: unknown): value is InfographicSourceView {
  return value === 'visual' || value === 'slide' || value === 'lesson' || value === 'curriculum'
}

function withoutAutoAddedReviewSlides(slides: SlideItem[]): SlideItem[] {
  return slides.filter((slide) => String(slide.title || '').trim() !== 'Ví dụ đã sửa')
}

type InfographicDrawTool = 'pen' | 'eraser'
type InfographicDrawPoint = { u: number; v: number }
type InfographicDrawStroke = {
  id: string
  tool: InfographicDrawTool
  color: string
  sizeNorm: number
  points: InfographicDrawPoint[]
}

const INFOGRAPHIC_DRAW_COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#ffffff'] as const
const INFOGRAPHIC_MAX_STROKES = 240
const INFOGRAPHIC_MAX_POINTS_PER_STROKE = 2500
const INFOGRAPHIC_MAX_TOTAL_POINTS = 90000
const INFOGRAPHIC_MAX_CANVAS_PIXELS = 2_400_000
const STUDENT_WIRE_SLIDE_CHUNK_SIZE = 2
/** Giữ thêm một cụm trước/sau để slide kế đã có chữ trước khi điện thoại bấm sang. */
const STUDENT_WIRE_SLIDE_CHUNK_RADIUS = 1

function dedupeInfographicStrokesById(strokes: InfographicDrawStroke[]): InfographicDrawStroke[] {
  const byId = new Map<string, InfographicDrawStroke>()
  for (const s of strokes) {
    if (s?.id) byId.set(s.id, s)
  }
  return Array.from(byId.values())
}

function trimInfographicStrokePoints(points: InfographicDrawPoint[]): InfographicDrawPoint[] {
  if (points.length <= INFOGRAPHIC_MAX_POINTS_PER_STROKE) return points
  return points.slice(points.length - INFOGRAPHIC_MAX_POINTS_PER_STROKE)
}

function clampInfographicStroke(stroke: InfographicDrawStroke): InfographicDrawStroke {
  return { ...stroke, points: trimInfographicStrokePoints(stroke.points ?? []) }
}

function limitInfographicStrokeMemory(strokes: InfographicDrawStroke[]): InfographicDrawStroke[] {
  if (!Array.isArray(strokes) || strokes.length <= 0) return []
  const base = strokes.map(clampInfographicStroke)
  let list = base.length > INFOGRAPHIC_MAX_STROKES ? base.slice(base.length - INFOGRAPHIC_MAX_STROKES) : base
  let totalPoints = list.reduce((acc, s) => acc + (s.points?.length ?? 0), 0)
  while (totalPoints > INFOGRAPHIC_MAX_TOTAL_POINTS && list.length > 1) {
    const dropped = list[0]
    totalPoints -= dropped.points?.length ?? 0
    list = list.slice(1)
  }
  return list
}

function foldInfographicStrokesToCurriculumKey(
  map: Record<number, InfographicDrawStroke[]>,
): Record<number, InfographicDrawStroke[]> {
  const normalized: Record<number, InfographicDrawStroke[]> = {}
  for (const [k, list] of Object.entries(map)) {
    const key = Number(k)
    if (!Number.isFinite(key) || !Array.isArray(list)) continue
    normalized[key] = limitInfographicStrokeMemory(dedupeInfographicStrokesById(list))
  }
  return normalized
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

function clamp01(n: number): number {
  if (n < 0) return 0
  if (n > 1) return 1
  return n
}

function densifyStrokePoints(last: InfographicDrawPoint, next: InfographicDrawPoint): InfographicDrawPoint[] {
  const dx = next.u - last.u
  const dy = next.v - last.v
  const dist = Math.hypot(dx, dy)
  const step = 0.003
  const segments = Math.max(1, Math.ceil(dist / step))
  if (segments <= 1) return [{ u: clamp01(next.u), v: clamp01(next.v) }]
  const pts: InfographicDrawPoint[] = []
  for (let i = 1; i <= segments; i += 1) {
    const t = i / segments
    pts.push({
      u: clamp01(last.u + dx * t),
      v: clamp01(last.v + dy * t),
    })
  }
  return pts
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

/** Tab Visual / fullscreen: thay ảnh stock mặc định bằng infographic — giữ embed & ô nhập GV. */
function getVisualCellsForPresentation(
  slide: SlideItem,
  curriculumInfographic: SlideInfographic | undefined | null,
  knownInfographicUrls?: ReadonlyArray<string | undefined | null>,
  preferInfographicImage = false,
): { layout: 1 | 2 | 4; cells: VisualCell[] } {
  const normalizeUrlForCompare = (raw: string): string => {
    const v = String(raw ?? '').trim()
    if (!v) return ''
    try {
      const u = new URL(v)
      return `${u.origin}${u.pathname}`.replace(/\/+$/, '').toLowerCase()
    } catch {
      return v.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase()
    }
  }
  const urlMatchesAny = (candidate: string, list: string[]): boolean => {
    const c = String(candidate ?? '').trim()
    if (!c) return false
    if (list.includes(c)) return true
    const cNorm = normalizeUrlForCompare(c)
    if (!cNorm) return false
    return list.some((x) => normalizeUrlForCompare(x) === cNorm)
  }
  const raw = getVisualCells(slide)
  const infUrl = curriculumInfographic?.imageUrl
  if (preferInfographicImage && infUrl?.trim()) {
    return { layout: 1, cells: [{ imageUrl: infUrl.trim() }] }
  }
  const rawHasAnyVisual = raw.cells.some((c) => String(c.visualEmbed ?? '').trim() || String(c.imageUrl ?? '').trim())
  if (rawHasAnyVisual) {
    // Rule: slide has chart/visual -> always prefer its own visual content.
    return raw
  }
  if (!infUrl?.trim()) return raw
  const known = Array.from(new Set((knownInfographicUrls ?? []).map((u) => String(u ?? '').trim()).filter(Boolean)))
  const skip = known.length > 0 ? false : skipInfographicDefaultSwapCurriculumPage(slide)
  const swapped = applyInfographicToDefaultVisualCells(raw, infUrl, skip) as { layout: 1 | 2 | 4; cells: VisualCell[] }
  const normalized =
    known.length > 0
      ? swapped.cells.map((c) => {
          const imageUrl = String(c.imageUrl ?? '').trim()
          const embedRaw = String(c.visualEmbed ?? '').trim()
          const m = embedRaw.match(/^\[image:\s*(.+)\]$/i)
          const embedUrl = String(m?.[1] ?? '').trim()
          const shouldRemapImageUrl = !!imageUrl && urlMatchesAny(imageUrl, known)
          const shouldRemapEmbedImage = !!embedUrl && urlMatchesAny(embedUrl, known)
          if (!shouldRemapImageUrl && !shouldRemapEmbedImage) return c
          return {
            ...c,
            ...(shouldRemapImageUrl ? { imageUrl: infUrl.trim() } : {}),
            ...(shouldRemapEmbedImage ? { visualEmbed: `[image:${infUrl.trim()}]` } : {}),
          }
        })
      : swapped.cells
  const hasAnyVisual = normalized.some((c) => String(c.visualEmbed ?? '').trim() || String(c.imageUrl ?? '').trim())
  if (hasAnyVisual) return { layout: swapped.layout, cells: normalized }
  return { layout: 1, cells: [{ imageUrl: infUrl.trim() }] }
}

/** Cùng thứ tự ảnh mà lớp trượt của giáo viên đang dùng. Chỉ là URL, gửi đủ mọi slide. */
function expandedSlideGalleryUrl(
  item: SlideItem,
  sourceView: InfographicSourceView,
  lessonUrl: string | undefined,
  curriculumUrl: string | undefined,
  activeInfographic: SlideInfographic | null | undefined,
): string {
  if (sourceView === 'slide') {
    const assistant = String(item.assistantImage?.imageUrl ?? '').trim()
    if (assistant) return assistant
  } else if (sourceView === 'curriculum') {
    const poster = String(curriculumUrl ?? '').trim()
    if (poster) return poster
  } else if (sourceView === 'lesson') {
    const poster = String(lessonUrl ?? '').trim()
    if (poster) return poster
  }
  const visual = getVisualCellsForPresentation(item, activeInfographic, [lessonUrl, curriculumUrl], false)
  return expandedGalleryImageUrl(visual.layout, visual.cells[0])
}

type UiLocale = 'vi' | 'en' | 'zh' | 'ja' | 'ko'
function getWebLocaleFromCookie(): UiLocale {
  if (typeof document === 'undefined') return 'vi'
  const cookieValue = readWebLocaleFromDocumentCookie()
  if (cookieValue === 'en' || cookieValue === 'zh' || cookieValue === 'ja' || cookieValue === 'ko') return cookieValue
  return 'vi'
}

function slidePlainTextForInfographic(s: SlideItem): string {
  const parts: string[] = []
  if (s.title?.trim()) parts.push(s.title.trim())
  for (const b of s.blocks ?? []) {
    const h = (b.header ?? '').trim()
    const c = (b.content ?? '').trim()
    if (h || c) parts.push([h, c].filter(Boolean).join('\n'))
  }
  if (s.content?.trim()) parts.push(s.content.trim())
  return parts.join('\n\n')
}

/** Nội dung cả giáo trình — dùng tạo một infographic cho cả bài học */
function curriculumPlainTextForInfographic(slides: SlideItem[], lessonMarkdown: string, lessonTopic: string): string {
  const fromSlides = slides
    .map((s, i) => {
      const body = slidePlainTextForInfographic(s)
      if (!body.trim()) return ''
      return `--- Slide ${i + 1}: ${s.title || 'Slide'} ---\n${body}`
    })
    .filter(Boolean)
    .join('\n\n')
  const topicLine = lessonTopic.trim() ? `Chủ đề / bài: ${lessonTopic.trim()}\n\n` : ''
  const md = lessonMarkdown.trim()
  if (fromSlides.trim()) return `${topicLine}${fromSlides}`
  if (md) return `${topicLine}${md}`
  return topicLine.trim()
}

function getQuizCount(blocks: SlideItem['blocks']): number {
  return (Array.isArray(blocks) ? blocks : []).reduce((acc, b) => acc + (b.content?.match(/\[quiz:/g)?.length ?? 0), 0)
}

function fastHashText(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function slideWireDigest(slide: SlideItem | undefined): number {
  if (!slide) return 0
  let h = 2166136261
  const mix = (n: number) => {
    h ^= (n >>> 0)
    h = Math.imul(h, 16777619)
  }
  mix(fastHashText(String(slide.title ?? '')))
  mix(fastHashText(String(slide.content ?? '')))
  mix(fastHashText(String(slide.teacherNotes ?? '')))
  mix(fastHashText(String(slide.imageUrl ?? '')))
  mix(fastHashText(String(slide.visualEmbed ?? '')))
  const cells = Array.isArray(slide.visualCells) ? slide.visualCells : []
  mix(cells.length)
  for (const c of cells) {
    mix(fastHashText(String(c?.visualEmbed ?? '')))
    mix(fastHashText(String(c?.imageUrl ?? '')))
  }
  const blocks = Array.isArray(slide.blocks) ? slide.blocks : []
  mix(blocks.length)
  for (const b of blocks) {
    mix(fastHashText(String(b?.header ?? '')))
    mix(fastHashText(String(b?.content ?? '')))
  }
  return h >>> 0
}

function LazyHeavyMount({
  children,
  minHeight = 140,
}: {
  children: React.ReactNode
  minHeight?: number
}) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const node = hostRef.current
    if (!node) return
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }
    let cancelled = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (cancelled) return
        const nextVisible = entries.some((entry) => entry.isIntersecting)
        setIsVisible(nextVisible)
      },
      {
        root: null,
        rootMargin: '220px 0px',
        threshold: 0.01,
      }
    )
    observer.observe(node)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [])

  return (
    <div ref={hostRef} className="w-full h-full">
      {isVisible ? (
        children
      ) : (
        <div
          className="h-full w-full rounded-md border border-white/10 bg-slate-800/25"
          style={{ minHeight }}
          aria-hidden
        />
      )}
    </div>
  )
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

function lessonReviewStorageKey(userId: string, curriculumId: string, lessonNo: number) {
  return `nanoai-lesson-reviewed:v1:${userId}:${curriculumId}:${lessonNo}`
}

function readLessonReviewDone(userId: string | null, curriculumId: string | null, lessonNo: number | null) {
  if (!userId || !curriculumId || !lessonNo || typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(lessonReviewStorageKey(userId, curriculumId, lessonNo)) === '1'
  } catch {
    return false
  }
}

function writeLessonReviewDone(userId: string | null, curriculumId: string | null, lessonNo: number | null) {
  if (!userId || !curriculumId || !lessonNo || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(lessonReviewStorageKey(userId, curriculumId, lessonNo), '1')
  } catch {
    /* bộ nhớ trình duyệt đầy hoặc bị chặn */
  }
}

function asBoolRecord(value: unknown): Record<string, boolean> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const out: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'boolean') out[k] = v
  }
  return out
}

function asNumberRecord(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
  }
  return out
}

function slideDeckTextSig(rows: Array<{ title?: string; blocks?: Array<{ header?: string; content?: string }> }>): string {
  let out = ''
  for (const row of rows) {
    out += `${row?.title ?? ''}\n`
    for (const block of row?.blocks ?? []) out += `${block?.header ?? ''}|${block?.content ?? ''}\n`
    out += '\u0001'
  }
  return out
}

/** Lệnh gõ thường chỉ tiến lên. Bản rỗng hoặc số nhỏ hơn không được kéo chữ về đầu. */
function mergeTypingReveal(
  prev: Record<string, number>,
  incoming: Record<string, number>,
  exact: boolean
): Record<string, number> {
  if (exact) {
    const keys = new Set([...Object.keys(prev), ...Object.keys(incoming)])
    for (const key of keys) {
      if ((prev[key] ?? 0) !== (incoming[key] ?? 0)) return { ...incoming }
    }
    return prev
  }
  const incomingKeys = Object.keys(incoming)
  if (incomingKeys.length === 0) return prev
  let changed = false
  const next = { ...prev }
  for (const key of incomingKeys) {
    const value = incoming[key] ?? 0
    if (value > (next[key] ?? 0)) {
      next[key] = value
      changed = true
    }
  }
  return changed ? next : prev
}

function isTypingHeartbeat(msg: Record<string, unknown>): boolean {
  return msg.type === 'worksheet-answer-reveal' && msg.control !== true
}

/** Điện thoại hoặc máy tính bảng đang xem slide. Máy tính bàn không vào nhánh này. */
function isHandheldLessonScreen(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/Android|iPhone|iPod|iPad|Mobile/i.test(ua)) return true
  return (navigator.platform || '') === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1
}

/** Lệnh phiên, kể cả chuột. Bản giáo trình đầy đủ không đi đường này. */
function sessionCommandReachesOtherTeacher(type: string): boolean {
  return type.startsWith('whiteboard-') || (
    type === 'slide-go' ||
    type === 'set-auto-play' ||
    type === 'set-auto-play-interval' ||
    type === 'teacher-timer-start' ||
    type === 'teacher-timer-stop' ||
    type === 'teacher-timer-reset' ||
    type === 'teacher-timer-sync' ||
    type === 'student-curriculum-right-mode' ||
    type === 'student-curriculum-left-pane' ||
    type === 'presentation-full-slide' ||
    type === 'worksheet-answer-reveal' ||
    type === 'visual-fullscreen-open' ||
    type === 'visual-fullscreen-close' ||
    type === 'infographic-fullscreen-open' ||
    type === 'infographic-fullscreen-close' ||
    type === 'curriculum-fullscreen-open' ||
    type === 'curriculum-fullscreen-close' ||
    type === 'curriculum-fullscreen-scroll' ||
    type === 'presentation-mode' ||
    type === 'infographic-draw-start' ||
    type === 'infographic-draw-point' ||
    type === 'infographic-draw-points' ||
    type === 'infographic-draw-end' ||
    type === 'infographic-draw-undo' ||
    type === 'infographic-draw-clear' ||
    type === 'infographic-draw-sync' ||
    type === 'quiz-popup-open' ||
    type === 'quiz-session-reset-slide' ||
    type === 'english-word-lookup-sync' ||
    type === 'mouse-pos' ||
    type === 'mouse-click' ||
    type === 'chain-pane-scroll' ||
    type === 'slide-ink-pen'
  )
}

function readInfographicStroke(raw: unknown): InfographicDrawStroke | null {
  if (!raw || typeof raw !== 'object') return null
  const stroke = raw as InfographicDrawStroke
  if (typeof stroke.id !== 'string' || !Array.isArray(stroke.points)) return null
  return {
    id: stroke.id,
    tool: stroke.tool === 'eraser' ? 'eraser' : 'pen',
    color: typeof stroke.color === 'string' ? stroke.color : '#ef4444',
    sizeNorm: typeof stroke.sizeNorm === 'number' ? Math.max(0.001, stroke.sizeNorm) : 0.004,
    points: stroke.points.map((p) => ({ u: clamp01(Number(p.u) || 0), v: clamp01(Number(p.v) || 0) })),
  }
}

function teacherChainGapClientPoint(data: Record<string, unknown>): { x: number; y: number; el: HTMLElement } | null {
  const aboveIndex = typeof data.aboveSlideIndex === 'number' ? Math.floor(data.aboveSlideIndex) : NaN
  const belowIndex = typeof data.belowSlideIndex === 'number' ? Math.floor(data.belowSlideIndex) : NaN
  if (!Number.isFinite(aboveIndex) || !Number.isFinite(belowIndex)) return null
  const above = document.getElementById(`teacher-chain-slide-${aboveIndex}`)
  const below = document.getElementById(`teacher-chain-slide-${belowIndex}`)
  if (!(above instanceof HTMLElement) || !(below instanceof HTMLElement)) return null
  const ar = above.getBoundingClientRect()
  const br = below.getBoundingClientRect()
  if (ar.height < 1 || br.height < 1) return null
  const gapRel = typeof data.gapRelY === 'number' ? Math.max(0, Math.min(1, data.gapRelY)) : 0.5
  const relX = typeof data.relX === 'number' ? Math.max(0, Math.min(1, data.relX)) : 0.5
  return {
    x: ar.left + relX * ar.width,
    y: ar.bottom + gapRel * Math.max(0, br.top - ar.bottom),
    el: above,
  }
}

function teacherProseClientPoint(data: Record<string, unknown>): { x: number; y: number; el: HTMLElement } | null {
  if (typeof data.pointerTextOffset !== 'number') return null
  if (typeof data.pointerSlideIndex !== 'number' || typeof data.pointerBlockIndex !== 'number') return null
  const nodes = document.querySelectorAll(
    `[data-pointer-prose-root][data-slide-index="${data.pointerSlideIndex}"][data-block-index="${data.pointerBlockIndex}"]`
  )
  let proseEl: HTMLElement | null = null
  let bestArea = 0
  for (const node of nodes) {
    if (!(node instanceof HTMLElement)) continue
    const rect = node.getBoundingClientRect()
    const area = rect.width * rect.height
    if (area > bestArea) {
      bestArea = area
      proseEl = node
    }
  }
  if (!proseEl) return null
  const point = clientPointForPointerTextHit(proseEl, {
    textOffset: data.pointerTextOffset,
    lineRelX: typeof data.pointerLineRelX === 'number' ? data.pointerLineRelX : 0,
    lineRelY: typeof data.pointerLineRelY === 'number' ? data.pointerLineRelY : 0.5,
  })
  if (!point) return null
  return { x: point.x, y: point.y, el: proseEl }
}

function pausedKeysOnSlide(paused: Record<string, boolean>, slideIndex: number): boolean {
  const prefix = `${slideIndex}-`
  for (const [key, value] of Object.entries(paused)) {
    if (value === true && (key === String(slideIndex) || key.startsWith(prefix))) return true
  }
  return false
}

export type TeacherSlideStudioProps = {
  /** Thanh chọn Lớp / Giáo trình / Tiết + nút mở lớp phủ ở trên cùng Slide Studio. */
  topChrome?: React.ReactNode
  /** ID giáo trình đang được Slide Studio chọn. */
  curriculumId: string | null
  /** Tiết học đang được Slide Studio chọn (1..N). */
  lessonNo: number
  /** Tăng mỗi khi người dùng bấm chọn tiết để ép tải lại kể cả khi thử lại tiết cũ. */
  lessonSwitchNonce?: number
  /** true khi giáo viên mới chưa có giáo trình nào và đang xem giáo trình mẫu (chỉ đọc). */
  isSampleMode?: boolean
  /** true khi lớp phủ Overlay đang mở -> tạm khóa phím tắt slide. */
  keyboardPaused?: boolean
  /** Báo cho thanh Studio trên cùng biết đang tải chuyển sang tiết nào (null = xong). */
  onSwitchingLessonChange?: (lessonNo: number | null) => void
  /** Đồng bộ lớp đang chọn trên thanh Studio sau khi giáo viên chọn lớp để trình chiếu HS. */
  onSelectClassById?: (classId: string) => void
  /** Mở Trò chơi trên lớp dạng lớp phủ trên nền Slide. */
  onOpenGame?: () => void
  /** Mở Ôn tập tương tác dạng lớp phủ trên nền Slide. */
  onOpenReview?: () => void
  /** Đồng bộ ngược số tiết & metadata sau khi load giáo trình. */
  onSyncCurriculumMeta?: (meta: {
    curriculumId: string
    lessonNo: number
    numLessons: number
    topic: string
    subjectId: string
    gradeLevelId: string
  }) => void
  /** Nội dung CTA khi chưa có giáo trình riêng lẫn giáo trình mẫu trong DB. */
  emptyFallback?: React.ReactNode
}

/** Giáo trình — mở từ Tạo giáo trình (`?t=`) hoặc chạy làm lõi trình chiếu của Slide Studio (`/giao-trinh`). Phiếu bài tập: `giao-vien-worksheet-page.tsx`. */
export default function CurriculumViewPage({ studioProps }: { studioProps?: TeacherSlideStudioProps } = {}) {
  const studioPropsRef = useRef<TeacherSlideStudioProps | undefined>(studioProps)
  studioPropsRef.current = studioProps
  const isStudioMode = Boolean(studioProps)
  const studioSampleMode = Boolean(studioProps?.isSampleMode)
  const studioSampleModeRef = useRef(studioSampleMode)
  studioSampleModeRef.current = studioSampleMode
  const studioKeyboardPausedRef = useRef(Boolean(studioProps?.keyboardPaused))
  studioKeyboardPausedRef.current = Boolean(studioProps?.keyboardPaused)
  const studioTargetCurriculumId = (studioProps?.curriculumId || '').trim()
  const studioTargetLessonNo = Math.max(1, Math.floor(Number(studioProps?.lessonNo ?? 1) || 1))
  const studioLessonSwitchNonce = Number(studioProps?.lessonSwitchNonce ?? 0)
  const searchParams = useSearchParams()
  const worksheetId = searchParams?.get('worksheetId')
  const enterClass = searchParams?.get('vao-lop') === '1'
  const [studentGateOpen, setStudentGateOpen] = useState(enterClass)
  const [studentGateWaiting, setStudentGateWaiting] = useState(false)
  const [studentGateSlow, setStudentGateSlow] = useState(false)
  const studentOpenAttemptRef = useRef(false)
  /** Điện thoại đã quét QR, hoặc vừa mở lại sau khi máy tính nhận link: cùng một vai điều khiển. */
  const phoneFollowerId = (searchParams?.get('phone') || '').trim()
  /** Máy tính mở link từ điện thoại. Giữ giao diện giáo viên, nhận lệnh như máy vừa hiện QR. */
  const deskLinkId = (searchParams?.get('may') || '').trim()
  /** Một tab GV = một kênh BroadcastChannel riêng — tránh hai cửa sổ HS nhận lẫn dữ liệu. */
  const [presentationSyncId] = useState(() => getOrCreatePresentationSyncId('teacher-curriculum'))
  useEffect(() => {
    markExamTeacher()
  }, [])
  const [content, setContent] = useState('')
  const [fullCurriculumMarkdown, setFullCurriculumMarkdown] = useState('')
  const [lessonSubjectId, setLessonSubjectId] = useState('')
  const [teacherVoiceGender, setTeacherVoiceGender] = useState<TeacherGender | null>(null)
  const teacherVoiceGenderRef = useRef<TeacherGender | null>(null)
  const [bilingualMode, setBilingualMode] = useState(false)
  const bilingualModeRef = useRef(false)
  const [bilingualLoading, setBilingualLoading] = useState(false)
  const vietnameseSlidesBeforeBilingualRef = useRef<SlideItem[] | null>(null)
  const nativeBilingualSlidesRef = useRef<SlideItem[] | null>(null)
  const hasNativeBilingualRef = useRef(false)
  const [lessonGradeLevelId, setLessonGradeLevelId] = useState('')
  const [exampleReviewOpen, setExampleReviewOpen] = useState(false)
  const [lessonReviewDone, setLessonReviewDone] = useState(false)
  const lessonReviewDoneRef = useRef(false)
  lessonReviewDoneRef.current = lessonReviewDone
  const reviewGateRef = useRef(false)
  const [reviewIsGate, setReviewIsGate] = useState(false)
  const reviewedThisSessionRef = useRef(new Set<string>())
  const fullReviewRef = useRef('')
  const [topic, setTopic] = useState('')
  const [currentIndex, setCurrentIndex] = useState(0)
  /** Đoạn đang chiếu trong slide. 0 là đoạn đầu. Hết đoạn thì nhịp sau mới sang slide khác. */
  const [activeBlockIndex, setActiveBlockIndex] = useState(0)
  const activeBlockIndexRef = useRef(0)
  activeBlockIndexRef.current = activeBlockIndex
  /** Đổi slide có chủ đích thì không kéo đoạn về 0 ở effect. */
  const blockNavRef = useRef(false)
  const [slideTitles, setSlideTitles] = useState<string[]>([])
  const [slides, setSlides] = useState<SlideItem[]>([])
  const isEnglishLessonSubject = isEnglishCurriculumSubject(lessonSubjectId)
  const hasNativeBilingual = useMemo(
    () => !worksheetId && !bilingualMode && slidesHaveNativeBilingual(slides, isEnglishLessonSubject ? 'en' : 'vi'),
    [bilingualMode, isEnglishLessonSubject, slides, worksheetId]
  )
  hasNativeBilingualRef.current = hasNativeBilingual
  /** Một ảnh infographic cho cả giáo trình (không gắn từng slide) */
  const [curriculumInfographic, setCurriculumInfographic] = useState<SlideInfographic | undefined>(undefined)
  const [lessonInfographic, setLessonInfographic] = useState<SlideInfographic | undefined>(undefined)
  const curriculumInfographicRef = useRef<SlideInfographic | undefined>(undefined)
  curriculumInfographicRef.current = curriculumInfographic
  const [teacherTimerSeconds, setTeacherTimerSeconds] = useState(0)
  const [teacherTimerRunning, setTeacherTimerRunning] = useState(false)
  const [notesValue, setNotesValue] = useState('')
  const [notesDirty, setNotesDirty] = useState(false)
  const [visualInputsDirty, setVisualInputsDirty] = useState(false)
  const [slideViewMode, setSlideViewMode] = useState<'single' | 'triple'>('single')
  /** Cột phải giáo trình luôn là chuỗi slide. Bản cũ ghi single-slide được kéo về chuỗi. */
  const [studentCurriculumRemoteMode, setStudentCurriculumRemoteMode] = useState<'single-slide' | 'markdown-all'>('markdown-all')
  const [curriculumId, setCurriculumId] = useState<string | null>(null)
  const beatAtStart = worksheetId || !curriculumId
    ? currentIndex <= 0
    : currentIndex <= 0 && activeBlockIndex <= 0
  const beatAtEnd = worksheetId || !curriculumId
    ? slides.length === 0 || currentIndex >= slides.length - 1
    : slides.length === 0 || (currentIndex >= slides.length - 1 && activeBlockIndex >= presentationBeatCount(slides[currentIndex]) - 1)
  const [topicLesson, setTopicLesson] = useState(false)
  const [curriculumLessonCount, setCurriculumLessonCount] = useState<number | null>(null)
  const [directLessonLoading, setDirectLessonLoading] = useState(false)
  const [switchingLessonNo, setSwitchingLessonNo] = useState<number | null>(null)
  const [attachClassOpen, setAttachClassOpen] = useState(false)
  const [attachClassLoading, setAttachClassLoading] = useState(false)
  const [attachClasses, setAttachClasses] = useState<TeachClassOption[]>([])
  const pendingOpenStudentAfterClassPickRef = useRef(false)
  const [topBarOverflow, setTopBarOverflow] = useState(false)
  const [infoBarOverflow, setInfoBarOverflow] = useState(false)
  const [phoneDockOverflow, setPhoneDockOverflow] = useState(false)
  const [scrollHintShouldNudge, setScrollHintShouldNudge] = useState(false)
  const directHydratedKeyRef = useRef<string>('')
  const lessonLoadSeqRef = useRef(0)
  const loadedCurriculumMetaRef = useRef<{
    curriculumId: string
    fullMd: string
    metaTopic: string
    metaSubj: string
    metaGrade: string
    metaNumLessons: number
    isTopicMode: boolean
  } | null>(null)
  useEffect(() => {
    if (!curriculumId) {
      setCurriculumLessonCount(null)
      return
    }
    let cancelled = false
    void getCurriculumById(curriculumId, { skipBind: studioSampleMode }).then((res) => {
      if (cancelled || !res || !('curriculum' in res) || !res.curriculum) return
      const row = res.curriculum as {
        lesson_number?: number | string | null
        textbook_set_id?: string | null
        num_lessons?: number | string | null
        subject_id?: string | null
        grade_level_id?: string | null
        topic?: string | null
        content_markdown?: string | null
      }
      const lessonNo = row.lesson_number
      setTopicLesson(row.textbook_set_id === 'khac' || lessonNo == null || lessonNo === '')
      const count = Number(row.num_lessons)
      setCurriculumLessonCount(Number.isFinite(count) && count > 0 ? Math.floor(count) : 1)
      if (typeof row.subject_id === 'string' && row.subject_id.trim()) {
        setLessonSubjectId((prev) => prev || row.subject_id!.trim())
      }
      if (typeof row.grade_level_id === 'string' && row.grade_level_id.trim()) {
        setLessonGradeLevelId((prev) => prev || row.grade_level_id!.trim())
      }
      if (typeof row.topic === 'string' && row.topic.trim()) {
        setTopic((prev) => prev || row.topic!.trim())
      }
      if (typeof row.content_markdown === 'string' && row.content_markdown.trim()) {
        setFullCurriculumMarkdown((prev) => prev || row.content_markdown!.trim())
      }
    })
    return () => {
      cancelled = true
    }
  }, [curriculumId, studioSampleMode])
  const [quizGenLoading, setQuizGenLoading] = useState<number | null>(null)
  const [quizDifficultyPopoverSlide, setQuizDifficultyPopoverSlide] = useState<number | null>(null)
  const [quizReportLoading, setQuizReportLoading] = useState<string | null>(null)
  const { toast } = useToast()
  const [proposals, setProposals] = useState<Array<{ id: string; slide_index: number; block_index: number; segment_type?: string; proposed_text: string; proposed_header?: string | null; original_text?: string | null; status: string; agree_count: number; disagree_count: number; proposed_by?: string | null; myVote?: 'agree' | 'disagree' }>>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [proposalDialog, setProposalDialog] = useState<{ open: boolean; slideIndex: number; blockIndex: number; type: 'edit' | 'add'; originalContent?: string; blockHeader?: string } | null>(null)
  const [slideMode, setSlideMode] = useState<'original' | 'shared' | 'personal' | null>(null)
  const [activeLessonNo, setActiveLessonNo] = useState<number | null>(null)
  const [personalViewSubMode, setPersonalViewSubMode] = useState<'current' | 'original'>('current')
  const [hasOriginalSlides, setHasOriginalSlides] = useState(false)
  const [editingBlock, setEditingBlock] = useState<{ slideIndex: number; blockIndex: number } | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [editingHeader, setEditingHeader] = useState<{ slideIndex: number; blockIndex: number } | null>(null)
  const [editingHeaderValue, setEditingHeaderValue] = useState('')
  const [editingTitle, setEditingTitle] = useState<number | null>(null)
  const [editingTitleValue, setEditingTitleValue] = useState('')
  const [uiLocale, setUiLocale] = useState<UiLocale>('vi')
  const uiLocaleRef = useRef<UiLocale>('vi')
  const [worksheetLoading, setWorksheetLoading] = useState(false)
  /** Markdown phiếu (khớp API / lưu DB) — dùng map slide → block và popup sửa câu */
  const [worksheetMarkdownSource, setWorksheetMarkdownSource] = useState('')
  const [worksheetQuestionTypes, setWorksheetQuestionTypes] = useState<string[]>([])
  const [gvWorksheetEditFilter, setGvWorksheetEditFilter] = useState<'quiz' | 'essay' | null>(null)
  const [gvWorksheetEditBlockIndex, setGvWorksheetEditBlockIndex] = useState<number | null>(null)
  const [gvWorksheetEditBlockContent, setGvWorksheetEditBlockContent] = useState('')
  const [gvWorksheetEditSaving, setGvWorksheetEditSaving] = useState(false)
  const [leftPanelMode, setLeftPanelMode] = useState<'curriculum' | 'slide' | 'visual' | 'infographic' | 'whiteboard'>('curriculum')
  const [fullSlide, setFullSlide] = useState(false)
  const fullSlideRef = useRef(false)
  fullSlideRef.current = fullSlide
  const leftPanelModeRef = useRef(leftPanelMode)
  leftPanelModeRef.current = leftPanelMode
  const [whiteboardState, setWhiteboardState] = useState<WhiteboardState>(() => emptyWhiteboardState())
  const whiteboardStateRef = useRef(whiteboardState)
  whiteboardStateRef.current = whiteboardState
  const [whiteboardLinkReady, setWhiteboardLinkReady] = useState(false)
  const [whiteboardSyncTick, setWhiteboardSyncTick] = useState(0)
  const [infographicGenerating, setInfographicGenerating] = useState(false)
  const [lessonInfographicGenerating, setLessonInfographicGenerating] = useState(false)
  const [slideAssistantGenerating, setSlideAssistantGenerating] = useState(false)
  const [infographicGptQuality, setInfographicGptQuality] = useState<GptImageQuality>('medium')
  const runtimeHydratedRef = useRef(false)
  useEffect(() => {
    if (leftPanelMode === 'slide') setLeftPanelMode('curriculum')
  }, [leftPanelMode])
  const [visualFullscreenOpen, setVisualFullscreenOpen] = useState(false)
  /** Điện thoại chỉ nhớ ảnh máy tính đang mở. Không phóng ảnh trên chính máy đó. */
  const [desktopImageOpen, setDesktopImageOpen] = useState(false)
  const studentVisualOpenRef = useRef(false)
  const [infographicFullscreenOpen, setInfographicFullscreenOpen] = useState(false)
  const [whiteboardFullscreenOpen, setWhiteboardFullscreenOpen] = useState(false)
  const whiteboardFullscreenOpenRef = useRef(false)
  whiteboardFullscreenOpenRef.current = whiteboardFullscreenOpen
  const [curriculumFullscreenOpen, setCurriculumFullscreenOpen] = useState(false)
  const curriculumFullscreenOpenRef = useRef(false)
  curriculumFullscreenOpenRef.current = curriculumFullscreenOpen
  const curriculumFsPayloadRef = useRef<CurriculumFullscreenPayload>({ title: '', sections: [], content: '', highlightIndex: -1 })
  const curriculumFsRemoteScrollUntilRef = useRef(0)
  const [teacherExpandedCellIndex, setTeacherExpandedCellIndex] = useState<number | null>(null)
  const [quizPopupOpen, setQuizPopupOpen] = useState(false)
  /** Chuỗi slide: popup xem quiz của một slide đã qua. null = slide đang chiếu (đồng bộ học sinh như cũ). */
  const [quizFocusSlideIndex, setQuizFocusSlideIndex] = useState<number | null>(null)
  const quizPopupMirrorsStudentRef = useRef(true)
  quizPopupMirrorsStudentRef.current = true
  const [quizSessionData, setQuizSessionData] = useState<Record<string, { sessionCode: string; quizDurationSeconds: number }>>({})
  const [quizSessionSettings, setQuizSessionSettings] = useState<Record<string, { quizDurationSeconds: number; autoRevealOnTimerEnd: boolean }>>({})
  const studentMouseRef = useRef<VirtualMouseController | null>(null)
  /** Phiếu bài tập: ẩn/hiện đáp án từng câu trên giao diện học sinh. Key: "slideIndex-blockIndex", default true */
  const [answerVisibility, setAnswerVisibility] = useState<Record<string, boolean>>({})
  /** Phiếu bài tập: tạm dừng / tiếp tục gõ (độc lập ẩn/hiện trên màn HS). Key: "slideIndex-blockIndex" */
  const [answerTypingPaused, setAnswerTypingPaused] = useState<Record<string, boolean>>({})
  /**
   * Bật/tắt hiệu ứng gõ segment (lời giải / nội dung block) — một lựa chọn cho cả phiên,
   * giữ khi chuyển slide.
   */
  const [answerTypingSegmentsGloballyEnabled, setAnswerTypingSegmentsGloballyEnabled] = useState(true)
  const answerTypingEnabled = useMemo(() => {
    if (!worksheetId && !curriculumId) return {} as Record<string, boolean>
    const m: Record<string, boolean> = {}
    slides.forEach((s, si) => {
      const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
      const titleText = curriculumSlideTitleTypingText(si, s.title ?? '', numberedTitle)
      if (!worksheetId && curriculumId && worksheetAnswerSegmentCount(titleText) > 0) {
        m[curriculumSlideTitleRevealKey(si)] = answerTypingSegmentsGloballyEnabled
      }
      const blks = s.blocks ?? []
      blks.forEach((b, bi) => {
        const isAnswerBlock = Boolean((b as { isAnswer?: boolean }).isAnswer)
        const includeKey = worksheetId ? isAnswerBlock : !!curriculumId
        if (!includeKey) return
        m[`${si}-${bi}`] = answerTypingSegmentsGloballyEnabled
      })
    })
    return m
  }, [slides, worksheetId, curriculumId, answerTypingSegmentsGloballyEnabled, studentCurriculumRemoteMode])

  /** Tốc độ gõ segment nội dung (ms) — khác tốc độ "Viết" tiêu đề trên thanh */
  const [answerTypingSpeedMs, setAnswerTypingSpeedMs] = useState(55)
  /** Phiếu bài tập: số segment đã hiển thị cho học sinh (đồng bộ slide HS + màu trên GV). Key: "slideIndex-blockIndex" */
  const [answerRevealProgress, setAnswerRevealProgress] = useState<Record<string, number>>({})
  /** Giá trị pause mới nhất — effect đổi slide đọc qua ref (không deps `answerTypingPaused` để tránh reset tiến độ khi bấm Tạm dừng). */
  const answerTypingPausedRef = useRef<Record<string, boolean>>({})
  answerTypingPausedRef.current = answerTypingPaused
  const answerRevealProgressRef = useRef<Record<string, number>>({})
  const typingAimRef = useRef<Record<string, number> | null>(null)
  const typingPhaseRef = useRef('')
  const commitRevealRef = useRef<(next: Record<string, number>, react: boolean) => void>(() => {})
  const answerTypingOnRef = useRef(answerTypingSegmentsGloballyEnabled)
  answerTypingOnRef.current = answerTypingSegmentsGloballyEnabled
  const answerVisibilityRef = useRef<Record<string, boolean>>({})
  answerVisibilityRef.current = answerVisibility
  const answerTypingSpeedMsRef = useRef(answerTypingSpeedMs)
  answerTypingSpeedMsRef.current = answerTypingSpeedMs
  const answerTypingEnabledRef = useRef(answerTypingEnabled)
  answerTypingEnabledRef.current = answerTypingEnabled
  const typingClientIdRef = useRef(`t${Math.random().toString(36).slice(2, 10)}`)
  const typingClaimedRef = useRef(false)
  const typingDriverRef = useRef(!phoneFollowerId)
  const typingHydratedRef = useRef(false)
  const typingHeartbeatTimerRef = useRef<number | null>(null)
  useEffect(() => {
    if (!phoneFollowerId || typingClaimedRef.current) return
    typingDriverRef.current = false
  }, [phoneFollowerId])

  /** Block lời giải đang tới lượt gõ (cùng logic interval) — chỉ block này hiện bút khi `reveal === 0`. */
  const sequentialSolutionLeaderBlockIndex = useMemo(() => {
    if (!(worksheetId || curriculumId)) return null
    const slide = slides[currentIndex]
    const blks = slide?.blocks
    if (!blks?.length) return null
    const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
    return findFirstSequentialSolutionBlockIndex(blks, currentIndex, {
      worksheetPresentation: !!worksheetId,
      hasCurriculumSegmentTyping: !!curriculumId,
      reveal: answerRevealProgress,
      typingEnabled: answerTypingEnabled,
      typingPaused: answerTypingPaused,
      answerVisibility,
      slideTitle: curriculumSlideTitleTypingText(currentIndex, slide?.title ?? '', numberedTitle),
      activeBlockIndex: worksheetId ? undefined : activeBlockIndex,
    })
  }, [
    worksheetId,
    curriculumId,
    slides,
    currentIndex,
    activeBlockIndex,
    answerRevealProgress,
    answerTypingEnabled,
    answerTypingPaused,
    answerVisibility,
    studentCurriculumRemoteMode,
  ])
  /** Slide đang mở dialog chỉnh tiến độ gõ (áp dụng cả slide, nhiều block). */
  const [answerRevealJumpPopoverSlideIndex, setAnswerRevealJumpPopoverSlideIndex] = useState<number | null>(null)
  const [answerRevealJumpDraft, setAnswerRevealJumpDraft] = useState(0)
  const pauseBeforeAnswerRevealPopoverRef = useRef<{ keys: string[]; snapshot: Record<string, boolean> } | null>(null)
  const answerRevealJumpAnchorRef = useRef<HTMLElement | null>(null)

  const answerRevealJumpOpts = useMemo(
    () => ({
      worksheetPresentation: !!worksheetId,
      hasCurriculumSegmentTyping: !!curriculumId,
    }),
    [worksheetId, curriculumId]
  )

  const answerRevealJumpSlideSegmentTotal = useMemo(() => {
    const si = answerRevealJumpPopoverSlideIndex
    if (si == null) return 0
    const slideRow = slides[si]
    const blks =
      Array.isArray(slideRow?.blocks) && slideRow.blocks.length > 0
        ? slideRow.blocks
        : slideRow?.content
          ? parseContentToBlocks(slideRow.content)
          : []
    const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
    return slideSolutionSegmentsGlobalTotal(
      blks,
      answerRevealJumpOpts,
      curriculumSlideTitleTypingText(si, slideRow?.title ?? '', numberedTitle)
    )
  }, [answerRevealJumpPopoverSlideIndex, slides, answerRevealJumpOpts, worksheetId, studentCurriculumRemoteMode])

  const answerRevealJumpPreviewByBlock = useMemo(() => {
    if (answerRevealJumpPopoverSlideIndex == null) return null
    const slideRow = slides[answerRevealJumpPopoverSlideIndex]
    const blks =
      Array.isArray(slideRow?.blocks) && slideRow.blocks.length > 0
        ? slideRow.blocks
        : slideRow?.content
          ? parseContentToBlocks(slideRow.content)
          : []
    if (!blks.length) return null
    const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
    return distributeGlobalRevealAcrossSlide(
      answerRevealJumpDraft,
      blks,
      answerRevealJumpPopoverSlideIndex,
      answerRevealJumpOpts,
      curriculumSlideTitleTypingText(answerRevealJumpPopoverSlideIndex, slideRow?.title ?? '', numberedTitle)
    )
  }, [answerRevealJumpPopoverSlideIndex, answerRevealJumpDraft, slides, answerRevealJumpOpts, worksheetId, studentCurriculumRemoteMode])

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
      const blks =
        Array.isArray(slide?.blocks) && slide.blocks.length > 0
          ? slide.blocks
          : slide?.content
            ? parseContentToBlocks(slide.content)
            : []
      const keys: string[] = []
      const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
      const titleText = curriculumSlideTitleTypingText(slideIdx, slide?.title ?? '', numberedTitle)
      if (!worksheetId && curriculumId && worksheetAnswerSegmentCount(titleText) > 0) {
        keys.push(curriculumSlideTitleRevealKey(slideIdx))
      }
      keys.push(...typableSolutionBlockIndices(blks, answerRevealJumpOpts).map((bi) => `${slideIdx}-${bi}`))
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
      setAnswerRevealJumpDraft(
        globalRevealedSegmentsOnSlide(blks, slideIdx, answerRevealProgress, answerRevealJumpOpts, titleText)
      )
      setAnswerRevealJumpPopoverSlideIndex(slideIdx)
    },
    [slides, answerRevealProgress, answerRevealJumpOpts, worksheetId, curriculumId, studentCurriculumRemoteMode]
  )

  /** Một thanh điều khiển gõ cho cả slide (không lặp theo từng block). Ẩn/Hiện đáp án vẫn từng block (phiếu). */
  function renderSlideLevelTypingToolbar(
    slideIndex: number,
    blks: Array<{ header?: string; content?: string; isAnswer?: boolean }>,
    density: 'comfortable' | 'compact'
  ): React.ReactNode {
    if (!(worksheetId || curriculumId)) return null
    if (slideIndex < 0 || slideIndex >= slides.length) return null
    const slideHasTypingControls = blks.some(
      (bb) => (!!worksheetId && !!(bb as { isAnswer?: boolean }).isAnswer) || (!worksheetId && !!curriculumId)
    )
    if (!slideHasTypingControls) return null

    const typableIdx = typableSolutionBlockIndices(blks, answerRevealJumpOpts)
    const typableKeys: string[] = []
    const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
    const titleText = curriculumSlideTitleTypingText(slideIndex, slides[slideIndex]?.title ?? '', numberedTitle)
    if (!worksheetId && curriculumId && worksheetAnswerSegmentCount(titleText) > 0) {
      typableKeys.push(curriculumSlideTitleRevealKey(slideIndex))
    }
    typableKeys.push(...typableIdx.map((bi) => `${slideIndex}-${bi}`))
    if (typableKeys.length === 0) return null

    const typingOn = answerTypingEnabled[typableKeys[0]] !== false
    const slidePaused = typableKeys.every((k) => answerTypingPaused[k] === true)
    const allAnswersHidden =
      !!worksheetId && typableKeys.length > 0 && typableKeys.every((k) => answerVisibility[k] === false)
    const progressDisabled = allAnswersHidden

    const compact = density === 'compact'
    const iconSz = compact ? 'h-3 w-3' : 'h-3.5 w-3.5'

    return (
      <div
        data-teacher-chrome
        className="inline-flex min-h-8 flex-wrap items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-1.5 py-1 normal-case tracking-normal"
      >
        <button
          type="button"
          onClick={() => {
            const nextOn = !answerTypingSegmentsGloballyEnabled
            setAnswerTypingSegmentsGloballyEnabled(nextOn)
            setAnswerTypingPaused({})
            publishTypingState(true, { typingOn: nextOn, paused: {} })
          }}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium whitespace-nowrap transition-colors',
            typingOn
              ? 'border-amber-400/45 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
              : 'border-slate-600/70 bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 hover:text-white'
          )}
          title={
            typingOn
              ? tr('Đang bật chế độ gõ — bấm để tắt', 'Typing effect ON — click to turn off', '已开启打字效果 — 点击关闭', 'タイピングON — クリックでOFF', '타이핑 켜짐 — 클릭하여 끄기')
              : tr('Đang tắt chế độ gõ — bấm để bật', 'Typing effect OFF — click to turn on', '已关闭打字效果 — 点击开启', 'タイピングOFF — クリックでON', '타이핑 꺼짐 — 클릭하여 켜기')
          }
        >
          {typingOn ? <Keyboard className={iconSz} /> : <KeyboardOff className={iconSz} />}
          <span>
            {typingOn
              ? tr('Gõ: Bật', 'Typing: On', '打字: 开', '入力: ON', '입력: 켬')
              : tr('Gõ: Tắt', 'Typing: Off', '打字: 关', '入力: OFF', '입력: 끔')}
          </span>
        </button>
        <button
          type="button"
          disabled={!typingOn || allAnswersHidden}
          onClick={() => {
            const nextPaused = !slidePaused
            const n: Record<string, boolean> = { ...answerTypingPaused }
            for (const k of typableKeys) {
              if (nextPaused) n[k] = true
              else delete n[k]
            }
            setAnswerTypingPaused(n)
            publishTypingState(true, { paused: n })
          }}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-40',
            slidePaused
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
              : 'border-slate-600/70 bg-slate-800/80 text-slate-200 hover:bg-slate-700/80 hover:text-white'
          )}
          title={
            slidePaused
              ? tr('Gõ tiếp (đồng bộ học sinh)', 'Resume typing (sync to students)', '继续打字（同步学生）', '入力再開（生徒に同期）', '입력 재개 (학생 동기화)')
              : tr('Tạm dừng gõ (đồng bộ học sinh)', 'Pause typing (sync to students)', '暂停打字（同步学生）', '一時停止（生徒に同期）', '입력 일시정지 (학생 동기화)')
          }
        >
          {slidePaused ? <Play className={iconSz} /> : <Pause className={iconSz} />}
          <span>
            {slidePaused
              ? tr('Gõ tiếp', 'Resume', '继续', '再開', '재개')
              : tr('Tạm dừng', 'Pause', '暂停', '一時停止', '일시정지')}
          </span>
        </button>
        <button
          type="button"
          disabled={progressDisabled}
          onClick={(e) => openAnswerRevealJumpForSlide(slideIndex, e.currentTarget)}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-600/70 bg-slate-800/80 px-2 text-xs font-medium text-amber-200 whitespace-nowrap transition-colors hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-100 disabled:pointer-events-none disabled:opacity-40"
          title={tr(
            'Tạm dừng gõ và chỉnh tiến độ cả slide (segment); kéo thanh xem màu trên lời giải; Áp dụng để đồng bộ học sinh',
            'Pause typing and adjust progress for the whole slide; drag slider to preview; Apply syncs to students',
            '暂停打字并调整整页进度；拖动滑块预览；应用后同步学生',
            '入力を止めてスライド全体の進捗を調整。スライダーでプレビュー。適用で生徒に同期',
            '입력을 멈추고 슬라이드 전체 진행 조정. 슬라이더로 미리보기. 적용 시 학생 동기화'
          )}
        >
          <Target className={iconSz} />
          <span>{tr('Tiến độ gõ', 'Position', '打字位置', '位置', '위치')}</span>
        </button>
        <label
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-slate-700/70 bg-slate-800/50 px-2 text-xs text-slate-300"
          title={tr('Tốc độ gõ lời giải (ms mỗi ký tự)', 'Typing speed (ms per character)', '打字速度（毫秒/字符）', '入力速度（文字あたりms）', '타이핑 속도(ms/글자)')}
        >
          <span className="shrink-0 text-[11px] text-slate-400">{tr('Tốc độ', 'Speed', '速度', '速度', '속도')}</span>
          <input
            type="range"
            min={15}
            max={180}
            step={5}
            value={Math.min(180, Math.max(15, answerTypingSpeedMs))}
            onChange={(e) => setAnswerTypingSpeedMs(Number(e.target.value))}
            className="h-1.5 w-20 accent-amber-400 cursor-pointer"
          />
          <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-slate-200">{answerTypingSpeedMs}ms</span>
        </label>
      </div>
    )
  }

  const [studentCastOnTv, setStudentCastOnTv] = useState(false)

  const prevSlideModeRef = useRef<string | null>(null)
  const studentViewWindowRef = useRef<Window | null>(null)
  /** Nút Trình chiếu HS đang chờ cửa sổ học sinh vừa mở lắng nghe tín hiệu fullscreen. */
  const projectorPendingRef = useRef(false)
  const [studentDisplayShare, setStudentDisplayShare] = useState<StudentTvNotice | null>(null)
  const [computerLinkOpen, setComputerLinkOpen] = useState(false)
  const [computerLinkUrl, setComputerLinkUrl] = useState<string | null>(null)
  const [computerLinkBusy, setComputerLinkBusy] = useState(false)
  const [computerLinkError, setComputerLinkError] = useState('')
  const [computerLinked, setComputerLinked] = useState(false)
  const [castWaitId, setCastWaitId] = useState('')
  const [deskLinkError, setDeskLinkError] = useState('')
  const computerLinkUrlRef = useRef<string | null>(null)
  computerLinkUrlRef.current = computerLinkUrl
  const computerLinkBusyRef = useRef(false)
  const castRedirectRef = useRef(false)
  const deskHydratedRef = useRef(false)
  const openComputerLessonLinkRef = useRef<() => void>(() => {})
  const applyDeskSnapshotRef = useRef<(snap: Record<string, unknown>, index: number) => boolean>(() => false)
  const tvRequestIdRef = useRef('')
  const tvRequestTimerRef = useRef(0)
  const projectorBusyRef = useRef(false)
  const flushPendingProjectorRef = useRef<(w: Window | null) => void>(() => {})
  const [studentViewOpened, setStudentViewOpened] = useState(false)
  useEffect(() => {
    if (!studentViewOpened) setStudentCastOnTv(false)
  }, [studentViewOpened])
  const studentViewOpenedRef = useRef(false)
  studentViewOpenedRef.current = studentViewOpened
  /** Nút QR điện thoại chỉ bật sau khi giao diện học sinh tải xong. Mở cửa sổ giáo viên không bật. */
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
  const slideModeRef = useRef(slideMode)
  slideModeRef.current = slideMode
  const currentIndexRef = useRef(0)
  currentIndexRef.current = currentIndex
  const phoneFollowerIdRef = useRef(phoneFollowerId)
  phoneFollowerIdRef.current = phoneFollowerId
  const phoneBootRef = useRef(Date.now())
  const phoneQueueRef = useRef<ReturnType<typeof createPhoneCommandQueue> | null>(null)
  const sendToStudentViewRef = useRef<(msg: Record<string, unknown>) => void>(() => {})
  const publishSessionCommandRef = useRef<(msg: Record<string, unknown>) => void>(() => {})
  const queueOtherTeacherRef = useRef<(msg: Record<string, unknown>) => void>(() => {})
  const placeRemotePointerRef = useRef<(msg: Record<string, unknown>, click: boolean) => void>(() => {})
  /** Máy vừa bấm đồng hồ là máy đếm. Máy kia chỉ nhận số, không tự cộng. */
  const timerHostRef = useRef(!phoneFollowerId)
  /** Máy vừa bấm chạy hoặc núm rung trên sơ đồ. Máy kia chỉ nhận nhịp. */
  const figureSimHostRef = useRef(!phoneFollowerId)
  const followedFigureSimRef = useRef<number | null>(null)
  const [figureSimHost, setFigureSimHost] = useState(!phoneFollowerId)
  const skipInfographicSyncRef = useRef(false)
  const drawSyncReadyRef = useRef(false)
  /** Lần áp từ máy kia, hoặc bản chụp lúc mở điện thoại, không được gửi ngược. */
  const layoutPaneRef = useRef(false)
  const panePublishReadyRef = useRef(false)
  const presentationBootRef = useRef(false)
  const presentationAnnouncedRef = useRef(false)
  const seenGenRef = useRef(0)
  /** Lệnh slide vừa áp. Bản chỉ số cũ đang bay trên mạng không được kéo lùi slide này. */
  const slideFollowHoldRef = useRef<{ index: number; until: number } | null>(null)
  const seenRevisionRef = useRef(0)
  const seenWhiteboardGenRef = useRef(0)
  const applyingSharedRef = useRef(false)
  const whiteboardRemoteApplyRef = useRef(false)
  const whiteboardDirtyRef = useRef(false)
  const whiteboardPostSigRef = useRef('')
  const whiteboardLinkReadyRef = useRef(false)
  const commitWhiteboardRef = useRef<(next: WhiteboardState) => void>(() => {})
  const applySharedWhiteboardRef = useRef<(raw: unknown) => void>(() => {})
  const chainProgrammaticScrollUntilRef = useRef(0)
  /** Chuột từ máy khác vừa kéo khung nhìn. Lệnh cuộn chuỗi không kéo ngược trong lúc đó. */
  const remotePointerScrollUntilRef = useRef(0)
  /** Máy này vừa cuộn bằng tay. Lệnh cuộn từ máy khác không kéo ngược trong lúc đó. */
  const localChainScrollHostUntilRef = useRef(0)
  const visualAutoFillBlockedRef = useRef<Record<number, { visualInput1?: boolean; visualInput2?: boolean; visualInput3?: boolean; visualInput4?: boolean }>>({})
  const visualAutoFillInitializedRef = useRef<Record<number, boolean>>({})
  const visualManualEditedRef = useRef<Record<number, boolean>>({})
  const visualInputPersistTimeoutRef = useRef<number | null>(null)
  const lastStudentWirePayloadRef = useRef<string>('')
  const lastIncomingCurriculumPayloadRef = useRef<string>('')

  /**
   * Memory rescue (giáo viên):
   * - Tick mỗi 2s đo `performance.memory.usedJSHeapSize`.
   * - Cleanup state nội bộ + phát `nano-slide-memory-pressure` để iframe nhúng tự nghỉ.
   * - Sát ngưỡng nguy hiểm: tự reload tab GV (state đã được sessionStorage cache khôi phục lại đúng slide cũ).
   */
  useEffect(() => {
    if (typeof window === 'undefined') return
    let cancelled = false
    const perfLike = performance as Performance & {
      memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number }
    }
    const reloadedKey = 'nano_teacher_memory_reloaded_at'
    let softCleanupAt = 0
    let warnedAt = 0
    let lastSampledUsed: number | null = null
    let lastSampledAt: number | null = null
    const tick = () => {
      if (cancelled) return
      const used = Number(perfLike.memory?.usedJSHeapSize ?? NaN)
      const limit = Number(perfLike.memory?.jsHeapSizeLimit ?? NaN)
      if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) return
      const ratio = used / limit
      const now = Date.now()

      // Panic detection: heap nhảy nhanh trong 1 nhịp.
      let panicGrowth = false
      if (lastSampledUsed != null && lastSampledAt != null) {
        const dtMs = Math.max(1, now - lastSampledAt)
        const growthMbPerSec = ((used - lastSampledUsed) / dtMs) * 1000 / (1024 * 1024)
        if (growthMbPerSec > 30) panicGrowth = true
      }
      lastSampledUsed = used
      lastSampledAt = now

      if (ratio > 0.5 && now - softCleanupAt > 15_000) {
        softCleanupAt = now
        try {
          lastStudentWirePayloadRef.current = ''
          lastIncomingCurriculumPayloadRef.current = ''
        } catch {
          /* ignore */
        }
      }
      if (ratio > 0.65 || panicGrowth) {
        try {
          window.dispatchEvent(
            new CustomEvent('nano-slide-memory-pressure', { detail: { heapUsed: used, ratio, panicGrowth } })
          )
        } catch {
          /* ignore */
        }
      }
      if (ratio > 0.85 && now - warnedAt > 30_000) {
        warnedAt = now
        try {
          console.warn('[MemoryProbe] teacher heap critical', {
            usedMb: Math.round(used / (1024 * 1024)),
            limitMb: Math.round(limit / (1024 * 1024)),
          })
        } catch {
          /* ignore */
        }
      }

      // Tab GV chỉ reload ở ngưỡng RẤT cao hoặc panic + ratio > 88%; cooldown 60s sau lần reload.
      const lastReloadRaw = Number(window.sessionStorage.getItem(reloadedKey) ?? '0')
      const withinCooldown = Number.isFinite(lastReloadRaw) && now - lastReloadRaw < 60_000
      const shouldReload = !withinCooldown && (ratio > 0.92 || (panicGrowth && ratio > 0.88))
      if (shouldReload) {
        cancelled = true
        try {
          window.sessionStorage.setItem(reloadedKey, String(now))
        } catch {
          /* ignore */
        }
        try {
          window.location.reload()
        } catch {
          /* ignore */
        }
      }
    }
    const id = window.setInterval(tick, 2000)
    tick()
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])
  const quizPopupScrollApplyingRef = useRef(false)
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([])
  const firstMatchRef = useRef<HTMLElement | null>(null)
  const teacherVisualFrameRef = useRef<HTMLDivElement | null>(null)
  const teacherVisualOverlayRef = useRef<HTMLDivElement | null>(null)
  /** Cột trái tab Visual (chưa fullscreen): cùng cấu trúc ô con như fullscreen để map chuột ảo theo ảnh */
  const teacherEmbeddedVisualFrameRef = useRef<HTMLDivElement | null>(null)
  const teacherVisualDrawRootRef = useRef<HTMLDivElement | null>(null)
  /** Ảnh infographic trong tab Infographic (chưa fullscreen) */
  const teacherEmbeddedInfographicImgRef = useRef<HTMLImageElement | null>(null)
  const teacherEmbeddedInfographicStageRef = useRef<HTMLDivElement | null>(null)
  const teacherEmbeddedInfographicCanvasRef = useRef<HTMLCanvasElement | null>(null)
  /** Cột phải — vùng cuộn nội dung slide (chế độ 1 slide); map chuột ảo HS theo tỷ lệ khung */
  const teacherSlideContentPaneRef = useRef<HTMLDivElement | null>(null)
  /** Cột trái (giáo trình / ảnh). Lăn chuột ở đây thì chuỗi slide bên phải cuộn theo. */
  const teacherLeftColumnScrollRef = useRef<HTMLDivElement | null>(null)
  /** Khối nội dung slide (con trực tiếp trong vùng cuộn) — rel chuột theo bbox toàn khối để khớp xuống dòng với HS */
  const teacherSlideContentLayoutRef = useRef<HTMLDivElement | null>(null)
  const applyTeacherChainScrollRef = useRef<(data: Record<string, unknown>) => void>(() => {})
  applyTeacherChainScrollRef.current = (data) => {
    const pane = teacherSlideContentPaneRef.current
    if (!pane || !data || data.gesture !== true) return
    if (Date.now() < localChainScrollHostUntilRef.current) return
    if (Date.now() < remotePointerScrollUntilRef.current) return
    if (data.anchor === 'start') {
      if (Math.abs(pane.scrollTop) <= 1) return
      chainProgrammaticScrollUntilRef.current = Date.now() + 500
      pane.scrollTop = 0
      return
    }
    const rel = Number(data.rel)
    let el: HTMLElement | null = null
    if (data.anchor === 'prose') {
      el = pane.querySelector(
        `[data-pointer-prose-root][data-slide-index="${data.slideIndex}"][data-block-index="${data.blockIndex}"]`
      )
    } else if (data.anchor === 'sync' && typeof data.syncId === 'string' && /^slide-[\w-]+$/.test(data.syncId)) {
      el = pane.querySelector(`[data-pointer-sync-id="${CSS.escape(data.syncId)}"]`)
    } else if (data.anchor === 'card' && typeof data.slideIndex === 'number') {
      el = document.getElementById(`teacher-chain-slide-${data.slideIndex}`)
    } else if (data.anchor === 'layout') {
      el = teacherSlideContentLayoutRef.current
    }
    if (!el || !pane.contains(el)) return
    const rect = el.getBoundingClientRect()
    const line = pane.getBoundingClientRect().top + pane.clientTop + 1
    const usedRel = Number.isFinite(rel) ? rel : 0
    const delta = rect.top - (line - usedRel * rect.height)
    if (Math.abs(delta) < 28) return
    chainProgrammaticScrollUntilRef.current = Date.now() + 500
    pane.scrollTop += delta
  }
  /** Chỉ phần thân slide (sau tiêu đề / toolbar) — map chuột ảo khớp chữ, không gồm toolbar & hàng tiêu đề */
  const teacherSlidePointerSyncRef = useRef<HTMLDivElement | null>(null)
  const teacherInfographicOverlayRef = useRef<HTMLDivElement | null>(null)
  const teacherInfographicOverlayImgRef = useRef<HTMLImageElement | null>(null)
  const teacherInfographicOverlayStageRef = useRef<HTMLDivElement | null>(null)
  const teacherInfographicOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [infographicDrawStrokesBySlide, setInfographicDrawStrokesBySlide] = useState<Record<number, InfographicDrawStroke[]>>({})
  const infographicDrawStrokesRef = useRef(infographicDrawStrokesBySlide)
  infographicDrawStrokesRef.current = infographicDrawStrokesBySlide
  const [infographicDrawTool, setInfographicDrawTool] = useState<InfographicDrawTool>('pen')
  const [infographicDrawBrushPx, setInfographicDrawBrushPx] = useState(4)
  const [infographicDrawColor, setInfographicDrawColor] = useState<string>(INFOGRAPHIC_DRAW_COLORS[0])
  const [infographicSourceView, setInfographicSourceView] = useState<InfographicSourceView>('lesson')
  const infographicSourceViewRef = useRef(infographicSourceView)
  infographicSourceViewRef.current = infographicSourceView
  const [inkPlaying, setInkPlaying] = useState(true)
  const inkFrameRef = useRef<SlideInkPenFrame | null>(null)
  const inkProgressRef = useRef(0)
  const inkDriveRef = useRef(true)
  const inkPlayingRef = useRef(true)
  const inkKeyRef = useRef('')
  const inkFetchKeyRef = useRef('')
  const inkModelRef = useRef({
    enabled: false,
    imageUrl: '',
    lines: [] as Array<{ text: string; x: number; y: number; w: number; h: number }>,
    width: 0,
    height: 0,
    headers: [] as string[],
    segmentIndex: 0,
    segmentCount: 1,
    cumulative: false,
    holdFull: false,
    holdEmpty: false,
  })
  inkPlayingRef.current = inkPlaying
  /** Slide đang nằm ở đầu chuỗi khi cuộn xem nội dung cũ. Ảnh trái mở theo slide này. */
  const [chainImageSlideIndex, setChainImageSlideIndex] = useState(0)
  const chainImageSlideIndexRef = useRef(0)
  chainImageSlideIndexRef.current = chainImageSlideIndex
  const chainImageLockRef = useRef(0)
  const expandedImageWasOpenRef = useRef(false)
  const layoutWireSigRef = useRef('')
  const chainScrollWireRef = useRef<{
    anchor: string
    slideIndex: number | null
    blockIndex: number | null
    syncId: string
    rel: number
  } | null>(null)
  const manualInfographicPinRef = useRef<number | null>(null)
  const keepInfographicPinRef = useRef(false)
  const hasLessonInfographic = Boolean(String(lessonInfographic?.imageUrl ?? '').trim())
  const hasCurriculumInfographic = Boolean(String(curriculumInfographic?.imageUrl ?? '').trim())
  /** Một tiết thì ảnh theo tiết trùng ảnh cả bài — chỉ giữ nút cả bài. */
  const showLessonInfographicAction = curriculumLessonCount !== 1
  const priorityVisualInfographic = useMemo(
    () => (hasLessonInfographic ? lessonInfographic : hasCurriculumInfographic ? curriculumInfographic : undefined),
    [hasLessonInfographic, lessonInfographic, hasCurriculumInfographic, curriculumInfographic]
  )
  const activeVisualInfographic = useMemo(() => {
    if (infographicSourceView === 'visual') return priorityVisualInfographic
    if (infographicSourceView === 'slide') return slides[chainImageSlideIndex]?.assistantImage
    if (infographicSourceView === 'curriculum') return curriculumInfographic
    return lessonInfographic
  }, [infographicSourceView, priorityVisualInfographic, lessonInfographic, curriculumInfographic, slides, chainImageSlideIndex])
  const activeVisualInfographicRenderKey = useMemo(
    () => `${infographicSourceView}:${String(activeVisualInfographic?.imageUrl ?? '')}`,
    [infographicSourceView, activeVisualInfographic?.imageUrl]
  )
  const activeInfographicStrokeKey = useMemo(
    () => getInfographicStrokeBucketKey(activeVisualInfographic?.imageUrl),
    [activeVisualInfographic?.imageUrl]
  )
  const infographicImageCost = useMemo(() => {
    try {
      return imageEngineCredit({
        engine: 'gpt',
        gptQuality: infographicGptQuality === 'high' ? 'high' : 'medium',
        geminiCost: 1,
      })
    } catch {
      return CURRICULUM_UI_CREDITS.slideInfographic2K
    }
  }, [infographicGptQuality])
  const lessonInfographicCostLabel = useMemo(
    () => formatCurriculumCredits(infographicImageCost),
    [infographicImageCost]
  )
  const renderInfographicEnginePicker = (triggerClassName?: string) => (
    <ImageEnginePicker
      locale={uiLocale}
      engine="gpt"
      onEngineChange={() => {}}
      gptQuality={infographicGptQuality === 'high' ? 'high' : 'medium'}
      onGptQualityChange={setInfographicGptQuality}
      gptQualities={['medium', 'high']}
      engines={['gpt']}
      triggerClassName={triggerClassName}
    />
  )
  useEffect(() => {
    setInfographicSourceView((prev) => {
      if (prev === 'visual') {
        if (String(slides[chainImageSlideIndex]?.assistantImage?.imageUrl ?? '').trim()) return 'slide'
        if (hasLessonInfographic) return 'lesson'
        if (hasCurriculumInfographic) return 'curriculum'
        return 'slide'
      }
      if (prev === 'lesson' && !hasLessonInfographic && hasCurriculumInfographic) return 'curriculum'
      if (prev === 'curriculum' && !hasCurriculumInfographic && hasLessonInfographic) return 'lesson'
      return prev
    })
  }, [hasLessonInfographic, hasCurriculumInfographic, slides, chainImageSlideIndex])
  const infographicDrawingRef = useRef<{
    target: 'pane' | 'fullscreen'
    strokeId: string
    slideIndex: number
    pointerId: number
    removeListeners?: () => void
  } | null>(null)
  useEffect(() => {
    if (!curriculumInfographic) return
    setInfographicDrawStrokesBySlide((prev) => foldInfographicStrokesToCurriculumKey(prev))
  }, [curriculumInfographic?.imageUrl])
  const [viewportW, setViewportW] = useState(1280)
  const [stableLayoutWidth, setStableLayoutWidth] = useState(1280)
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
  /** Dưới 768px hoặc điện thoại quét mã: visual phía trên, chữ slide phía dưới, có nút Trước/Tiếp. */
  const narrowTeacherLayout = viewportW < 768 || apple.ios || Boolean(phoneFollowerId)
  const [phoneRemoteOpen, setPhoneRemoteOpen] = useState(false)
  const [phoneSessionId, setPhoneSessionId] = useState<string | null>(null)
  const phoneSessionIdRef = useRef(phoneSessionId)
  phoneSessionIdRef.current = phoneSessionId
  const [phoneLoginUrl, setPhoneLoginUrl] = useState<string | null>(null)
  const phoneLoginUrlRef = useRef<string | null>(null)
  phoneLoginUrlRef.current = phoneLoginUrl
  const [phoneRemoteBusy, setPhoneRemoteBusy] = useState(false)
  const [phoneRemoteError, setPhoneRemoteError] = useState('')
  const [studentPhoneAsk, setStudentPhoneAsk] = useState(0)
  const [phoneLinkReady, setPhoneLinkReady] = useState(false)
  const phoneLinkReadyRef = useRef(false)
  phoneLinkReadyRef.current = phoneLinkReady
  const phoneImageActionsRef = useRef<HTMLDivElement | null>(null)
  const phoneSnapshotRef = useRef<() => Record<string, unknown>>(() => ({}))
  const applyPhoneCommandRef = useRef<(msg: Record<string, unknown>) => void>(() => {})

  // Theo dõi phiên lưu lại (chỉ khi mở trang slide độc lập; khi chạy trong TeachingStudioShell đã đo ở shell)
  useCurriculumBehaviorSession({
    curriculumId: studioSampleMode ? null : curriculumId,
    surface: 'slides',
    enabled: Boolean(curriculumId && !worksheetId && !studioSampleMode && !isStudioMode && !phoneFollowerId),
    lessonNo: activeLessonNo ?? 1,
    initialSection: 'slide_studio',
  })

  // Theo dõi các mục giáo viên mở bên trong màn hình trình chiếu giáo trình
  const behaviorTrackedLeftPaneRef = useRef<string | null>(null)
  const behaviorTrackedPrevRef = useRef({
    phoneRemoteOpen: false,
    bilingualMode: false,
    quizPopupOpen: false,
    exampleReviewOpen: false,
    attachClassOpen: false,
    teacherTimerRunning: false,
    infographicActive: false,
    slideEditActive: false,
  })
  useEffect(() => {
    if (!curriculumId || worksheetId || studioSampleMode) return
    if (behaviorTrackedLeftPaneRef.current === null) {
      behaviorTrackedLeftPaneRef.current = leftPanelMode
      return
    }
    if (behaviorTrackedLeftPaneRef.current === leftPanelMode) return
    behaviorTrackedLeftPaneRef.current = leftPanelMode
    const sectionKey =
      leftPanelMode === 'whiteboard'
        ? 'whiteboard'
        : leftPanelMode === 'infographic'
          ? 'infographic'
          : leftPanelMode === 'visual'
            ? 'visual_panel'
            : 'curriculum_panel'
    trackCurriculumSectionOpen({ curriculumId, sectionKey, lessonNo: activeLessonNo ?? 1 })
  }, [curriculumId, worksheetId, studioSampleMode, leftPanelMode, activeLessonNo])

  useEffect(() => {
    if (!curriculumId || worksheetId || studioSampleMode) return
    const prev = behaviorTrackedPrevRef.current
    const infographicActive = infographicFullscreenOpen || infographicGenerating || lessonInfographicGenerating
    const slideEditActive = Boolean(proposalDialog?.open || editingBlock || editingHeader || editingTitle !== null)
    const lesson = activeLessonNo ?? 1

    if (phoneRemoteOpen && !prev.phoneRemoteOpen) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'phone_remote', lessonNo: lesson })
    }
    if (bilingualMode && !prev.bilingualMode) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'bilingual', lessonNo: lesson })
    }
    if (quizPopupOpen && !prev.quizPopupOpen) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'slide_quiz', lessonNo: lesson })
    }
    if (exampleReviewOpen && !prev.exampleReviewOpen) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'lesson_review_gate', lessonNo: lesson })
    }
    if (attachClassOpen && !prev.attachClassOpen) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'attach_class', lessonNo: lesson })
    }
    if (teacherTimerRunning && !prev.teacherTimerRunning) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'teaching_timer', lessonNo: lesson })
    }
    if (infographicActive && !prev.infographicActive) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'infographic', lessonNo: lesson })
    }
    if (slideEditActive && !prev.slideEditActive) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'slide_edit', lessonNo: lesson })
    }

    behaviorTrackedPrevRef.current = {
      phoneRemoteOpen,
      bilingualMode,
      quizPopupOpen,
      exampleReviewOpen,
      attachClassOpen,
      teacherTimerRunning,
      infographicActive,
      slideEditActive,
    }
  }, [
    curriculumId,
    worksheetId,
    studioSampleMode,
    activeLessonNo,
    phoneRemoteOpen,
    bilingualMode,
    quizPopupOpen,
    exampleReviewOpen,
    attachClassOpen,
    teacherTimerRunning,
    infographicFullscreenOpen,
    infographicGenerating,
    lessonInfographicGenerating,
    proposalDialog?.open,
    editingBlock,
    editingHeader,
    editingTitle,
  ])
  useEffect(() => {
    if (!narrowTeacherLayout) return
    setSlideViewMode('single')
  }, [narrowTeacherLayout])
  // Giao diện giáo viên neo về bên phải: khi thu nhỏ chỉ ẩn dần phần bên trái.
  const currentVisualPresentation = useMemo(() => {
    const s = slides[currentIndex]
    if (!s) return { layout: 1 as 1 | 2 | 4, cells: [] as VisualCell[] }
    return getVisualCellsForPresentation(
      s,
      activeVisualInfographic,
      [lessonInfographic?.imageUrl, curriculumInfographic?.imageUrl],
      infographicSourceView !== 'visual'
    )
  }, [
    slides,
    currentIndex,
    activeVisualInfographic,
    infographicSourceView,
    lessonInfographic?.imageUrl,
    curriculumInfographic?.imageUrl,
  ])
  const currentVisualHasAny = useMemo(
    () => currentVisualPresentation.cells.some((c) => c.visualEmbed || c.imageUrl),
    [currentVisualPresentation]
  )
  const currentVisualShowsInfographic = useMemo(() => {
    if (!activeVisualInfographic?.imageUrl) return false
    return currentVisualPresentation.cells.some(
      (c) => c.imageUrl && visualImageIsCurriculumInfographic(c.imageUrl, activeVisualInfographic)
    )
  }, [currentVisualPresentation, activeVisualInfographic])
  const currentVisualShowsInfographicRef = useRef(false)
  currentVisualShowsInfographicRef.current = currentVisualShowsInfographic

  useEffect(() => {
    if (keepInfographicPinRef.current) keepInfographicPinRef.current = false
    else manualInfographicPinRef.current = null
    chainImageLockRef.current = Date.now() + 750
    setChainImageSlideIndex(currentIndex)
  }, [currentIndex])
  useEffect(() => {
    if (worksheetId) return
    if (manualInfographicPinRef.current === chainImageSlideIndex) return
    if (!String(slides[chainImageSlideIndex]?.assistantImage?.imageUrl ?? '').trim()) return
    if (infographicSourceView !== 'slide') setInfographicSourceView('slide')
  }, [worksheetId, chainImageSlideIndex, slides, infographicSourceView])

  const tr = useCallback((vi: string, en: string, zh: string, ja: string, ko: string) => {
    if (uiLocale === 'en') return en
    if (uiLocale === 'zh') return zh
    if (uiLocale === 'ja') return ja
    if (uiLocale === 'ko') return ko
    return vi
  }, [uiLocale])

  useEffect(() => {
    uiLocaleRef.current = uiLocale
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
    } else if (topic) {
      document.title = `${topic} – ${tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')}`
    }
  }, [worksheetId, topic, tr])

  /** Phiếu bài tập: khi có worksheetId trong URL, fetch và load slides */
  useEffect(() => {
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
        setCurriculumInfographic(undefined)
        setLessonInfographic(undefined)
        hasHydratedFromCurriculumRef.current = true
      })
      .catch(() => { setWorksheetLoading(false) })
    return () => { cancelled = true }
  }, [worksheetId])

  useEffect(() => {
    const syncStudentWindowState = () => {
      const w = studentViewWindowRef.current
      const alive = !!(w && !w.closed)
      if (!alive) {
        if (w && w.closed) {
          setStudentViewerReady(false)
          setPhoneRemoteOpen(false)
        }
        studentViewWindowRef.current = null
        setStudentViewOpened(false)
        return
      }
      setStudentViewOpened(true)
      try {
        const kind = worksheetId ? 'worksheet' : 'curriculum'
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
  }, [worksheetId, presentationSyncId])

  const requestCurriculum = useCallback(() => {
    if (window.opener) window.opener.postMessage({ type: 'request-curriculum' }, window.location.origin)
  }, [])

  useEffect(() => {
    if (worksheetId) return
    if (content.trim().length > 0 || slides.length > 0) return
    if (typeof window === 'undefined') return
    if (runtimeHydratedRef.current) return
    const phoneInUrl = new URLSearchParams(window.location.search).get('phone')
    const deskInUrl = new URLSearchParams(window.location.search).get('may')
    const urlCurrId = (new URLSearchParams(window.location.search).get('curriculumId') || '').trim()
    const urlLessonRaw = Number(new URLSearchParams(window.location.search).get('lesson') || '')
    const urlLessonNo = Number.isFinite(urlLessonRaw) && urlLessonRaw >= 1 ? Math.floor(urlLessonRaw) : null
    if (phoneFollowerId || phoneInUrl || deskInUrl) {
      runtimeHydratedRef.current = true
      return
    }
    runtimeHydratedRef.current = true
    layoutPaneRef.current = true
    applyingSharedRef.current = true
    try {
      const raw = window.sessionStorage.getItem(TEACHER_CURRICULUM_RUNTIME_CACHE_KEY)
      if (!raw) return
      const cached = JSON.parse(raw) as {
        content?: string
        fullCurriculumMarkdown?: string
        topic?: string
        currentIndex?: number
        curriculumId?: string | null
        slideMode?: 'original' | 'shared' | 'personal' | null
        personalViewSubMode?: 'current' | 'original'
        hasOriginalSlides?: boolean
        slides?: SlideItem[]
        teacherTimerSeconds?: number
        teacherTimerRunning?: boolean
        lessonNo?: number | null
        curriculumInfographic?: SlideInfographic | null
        lessonInfographic?: SlideInfographic | null
        leftPanelMode?: 'visual' | 'infographic' | 'whiteboard'
        whiteboard?: { objects?: unknown; camera?: unknown; grid?: unknown }
        slideViewMode?: 'single' | 'triple'
        studentCurriculumRemoteMode?: 'single-slide' | 'markdown-all'
        infographicSourceView?: InfographicSourceView
        infographicDrawStrokesBySlide?: Record<string, InfographicDrawStroke[]>
      }
      // Nếu URL chỉ định rõ curriculumId/lesson khác cache cũ thì bỏ qua cache để tải đúng tiết từ server
      if (urlCurrId && (cached?.curriculumId !== urlCurrId || (urlLessonNo != null && Number(cached?.lessonNo) !== urlLessonNo))) {
        return
      }
      const cachedSlides = withoutAutoAddedReviewSlides(
        Array.isArray(cached?.slides) ? cached.slides.map((s) => normalizeSlideVisualInputs(s)) : []
      )
      const cachedContent = typeof cached?.content === 'string' ? cached.content : ''
      if (cachedContent.trim().length <= 0 && cachedSlides.length <= 0) return
      const safeIndexRaw = Number.isFinite(Number(cached?.currentIndex)) ? Number(cached.currentIndex) : 0
      const safeIndex = Math.max(0, Math.min(safeIndexRaw, Math.max(0, cachedSlides.length - 1)))
      setContent(cachedContent)
      setFullCurriculumMarkdown(typeof cached?.fullCurriculumMarkdown === 'string' ? cached.fullCurriculumMarkdown : '')
      setTopic(typeof cached?.topic === 'string' ? cached.topic : '')
      setCurrentIndex(safeIndex)
      setCurriculumId(typeof cached?.curriculumId === 'string' ? cached.curriculumId : null)
      setSlideMode(
        cached?.slideMode === 'original' || cached?.slideMode === 'shared' || cached?.slideMode === 'personal'
          ? cached.slideMode
          : null
      )
      setPersonalViewSubMode(cached?.personalViewSubMode === 'original' ? 'original' : 'current')
      setHasOriginalSlides(Boolean(cached?.hasOriginalSlides))
      setSlides(cachedSlides)
      slidesRef.current = cachedSlides
      setSlideTitles(cachedSlides.map((s) => s?.title ?? ''))
      setTeacherTimerSeconds(typeof cached?.teacherTimerSeconds === 'number' ? cached.teacherTimerSeconds : 0)
      setTeacherTimerRunning(Boolean(cached?.teacherTimerRunning))
      setActiveLessonNo(Number.isFinite(Number(cached?.lessonNo)) ? Math.max(1, Math.floor(Number(cached?.lessonNo))) : null)
      setCurriculumInfographic(
        cached?.curriculumInfographic && typeof cached.curriculumInfographic.imageUrl === 'string'
          ? cached.curriculumInfographic
          : undefined
      )
      setLessonInfographic(
        cached?.lessonInfographic && typeof cached.lessonInfographic.imageUrl === 'string'
          ? cached.lessonInfographic
          : undefined
      )
      // Khôi phục state UI cũ — không nhảy về tab/visual khác.
      if (cached?.leftPanelMode === 'visual' || cached?.leftPanelMode === 'infographic' || cached?.leftPanelMode === 'whiteboard') {
        setLeftPanelMode(cached.leftPanelMode)
      }
      if (cached?.whiteboard && typeof cached.whiteboard === 'object') {
        const wbCache = cached.whiteboard as { objects?: unknown; camera?: unknown; grid?: unknown; mode?: unknown; space3d?: unknown }
        setWhiteboardState((prev) => ({
          ...prev,
          objects: sanitizeWhiteboardObjects(wbCache.objects),
          camera: sanitizeWhiteboardCamera(wbCache.camera),
          grid: typeof wbCache.grid === 'boolean' ? wbCache.grid : prev.grid,
          ...(wbCache.mode === '3d' || wbCache.mode === '2d' ? { mode: wbCache.mode } : {}),
          ...(wbCache.space3d ? { space3d: sanitizeSpace3DState(wbCache.space3d) } : {}),
          draft: null,
        }))
      }
      if (cached?.slideViewMode === 'single' || cached?.slideViewMode === 'triple') {
        setSlideViewMode('single')
      }
      if (cached?.studentCurriculumRemoteMode === 'markdown-all' || cached?.studentCurriculumRemoteMode === 'single-slide') {
        setStudentCurriculumRemoteMode('markdown-all')
      }
      if (isInfographicSourceView(cached?.infographicSourceView)) {
        setInfographicSourceView(cached.infographicSourceView)
      }
      // Khôi phục nét vẽ infographic - không xóa sau reload.
      if (cached?.infographicDrawStrokesBySlide && typeof cached.infographicDrawStrokesBySlide === 'object') {
        const incoming = cached.infographicDrawStrokesBySlide
        const normalized: Record<number, InfographicDrawStroke[]> = {}
        for (const [k, list] of Object.entries(incoming)) {
          const idx = Number(k)
          if (!Number.isFinite(idx) || !Array.isArray(list)) continue
          normalized[idx] = list
            .filter((s) => s && typeof s.id === 'string' && Array.isArray(s.points))
            .map((s) => ({
              id: s.id,
              tool: s.tool === 'eraser' ? 'eraser' : 'pen',
              color: typeof s.color === 'string' ? s.color : '#ef4444',
              sizeNorm: typeof s.sizeNorm === 'number' ? Math.max(0.001, s.sizeNorm) : 0.004,
              points: s.points.map((p) => ({ u: clamp01(Number(p.u) || 0), v: clamp01(Number(p.v) || 0) })),
            }))
        }
        if (Object.keys(normalized).length > 0) {
          skipInfographicSyncRef.current = true
          setInfographicDrawStrokesBySlide(normalized)
        }
      }
      hasHydratedFromCurriculumRef.current = true
    } catch {
      /* ignore */
    }
  }, [worksheetId, content, slides, phoneFollowerId])

  useEffect(() => {
    if (worksheetId) return
    if (typeof window === 'undefined') return
    if (content.trim().length <= 0 && slides.length <= 0) return
    const id = window.setTimeout(() => {
      try {
        // Lưu đầy đủ tất cả slides để reload không mất dữ liệu (kể cả slide xa).
        // Bỏ qua các trường không cần thiết để giữ kích thước cache hợp lý.
        const cacheSlides = slides
        window.sessionStorage.setItem(
          TEACHER_CURRICULUM_RUNTIME_CACHE_KEY,
          JSON.stringify({
            content,
            // full markdown is very heavy; keep runtime cache lean to avoid memory spikes.
            fullCurriculumMarkdown: '',
            topic,
            currentIndex,
            curriculumId,
            slideMode,
            personalViewSubMode,
            hasOriginalSlides,
            slides: cacheSlides,
            teacherTimerSeconds,
            teacherTimerRunning,
            lessonNo: activeLessonNo,
            curriculumInfographic: curriculumInfographic ?? null,
            lessonInfographic: lessonInfographic ?? null,
            // State UI để khôi phục sau reload do RAM.
            leftPanelMode,
            slideViewMode,
            studentCurriculumRemoteMode,
            infographicSourceView,
            whiteboard: {
              objects: whiteboardState.objects,
              camera: whiteboardState.camera,
              grid: whiteboardState.grid,
              ...(whiteboardState.mode ? { mode: whiteboardState.mode } : {}),
              ...(whiteboardState.space3d ? { space3d: whiteboardState.space3d } : {}),
            },
            // Nét vẽ infographic theo slideKey - không mất sau reload.
            infographicDrawStrokesBySlide,
          })
        )
      } catch {
        /* ignore */
      }
    }, 350)
    return () => window.clearTimeout(id)
  }, [
    worksheetId,
    content,
    topic,
    currentIndex,
    curriculumId,
    slideMode,
    personalViewSubMode,
    hasOriginalSlides,
    slides,
    teacherTimerSeconds,
    teacherTimerRunning,
    activeLessonNo,
    curriculumInfographic,
    lessonInfographic,
    leftPanelMode,
    slideViewMode,
    studentCurriculumRemoteMode,
    infographicSourceView,
    infographicDrawStrokesBySlide,
    whiteboardState.objects,
    whiteboardState.camera,
    whiteboardState.grid,
    whiteboardState.mode,
    whiteboardState.space3d,
  ])

  useEffect(() => {
    if (worksheetId) return
    if (content.trim().length > 0 || slides.length > 0) return
    if (typeof window === 'undefined') return
    if (!window.opener) return
    requestCurriculum()
    const id = window.setInterval(() => requestCurriculum(), 2500)
    return () => window.clearInterval(id)
  }, [worksheetId, content, slides, requestCurriculum])

  const sendTeacherTimer = useCallback((action: 'teacher-timer-start' | 'teacher-timer-stop' | 'teacher-timer-reset') => {
    timerHostRef.current = true
    if (action === 'teacher-timer-start') setTeacherTimerRunning(true)
    else if (action === 'teacher-timer-stop') setTeacherTimerRunning(false)
    else if (action === 'teacher-timer-reset') { setTeacherTimerRunning(false); setTeacherTimerSeconds(0) }
    sendToStudentViewRef.current({ type: action })
  }, [])

  useEffect(() => {
    if (!teacherTimerRunning) return
    const linked = Boolean(phoneSessionId || phoneFollowerId)
    if (linked && !timerHostRef.current) return
    const id = window.setInterval(() => setTeacherTimerSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [teacherTimerRunning, phoneSessionId, phoneFollowerId])

  const deliverStudentWindow = useCallback((msg: Record<string, unknown>) => {
    const payload = { ...msg, __syncSeq: syncSeqRef.current++ }
    let delivered = false
    try {
      const w = studentViewWindowRef.current
      if (w && !w.closed) {
        w.postMessage(payload, window.location.origin)
        delivered = true
      }
    } catch {
      /* fallback sang BroadcastChannel */
    }
    if (!delivered) {
      try {
        syncChannelRef.current?.postMessage(payload)
      } catch {
        /* ignore */
      }
    }
  }, [])

  const sendToStudentView = useCallback((msg: Record<string, unknown>) => {
    const payload: Record<string, unknown> & { typingSource: string; wireId: string } = {
      ...msg,
      typingSource: typeof msg.typingSource === 'string' && msg.typingSource
        ? msg.typingSource
        : typingClientIdRef.current,
      wireId: typeof msg.wireId === 'string' && msg.wireId
        ? msg.wireId
        : `${typingClientIdRef.current}:${syncSeqRef.current++}`,
    }
    if (phoneFollowerIdRef.current) {
      deliverStudentWindow(payload)
      phoneQueueRef.current?.push(payload)
      return
    }
    deliverStudentWindow(payload)
    const type = typeof payload.type === 'string' ? payload.type : ''
    if (phoneSessionIdRef.current && sessionCommandReachesOtherTeacher(type)) {
      phoneQueueRef.current?.push(payload)
    }
  }, [deliverStudentWindow])
  sendToStudentViewRef.current = sendToStudentView

  /** Máy đang bấm gửi một lệnh. Học sinh và máy giáo viên kia cùng nhận lệnh đó. */
  const publishSessionCommand = useCallback((msg: Record<string, unknown>) => {
    sendToStudentView(msg)
  }, [sendToStudentView])
  publishSessionCommandRef.current = publishSessionCommand

  /** Học sinh vừa làm chủ. Máy giáo viên kia nhận, không gửi ngược lại màn học sinh. */
  const queueOtherTeacher = useCallback((msg: Record<string, unknown>) => {
    if (!phoneSessionIdRef.current && !phoneFollowerIdRef.current) return
    phoneQueueRef.current?.push({
      ...msg,
      typingSource: typingClientIdRef.current,
    })
  }, [])
  queueOtherTeacherRef.current = queueOtherTeacher

  const claimTypingDriver = useCallback(() => {
    typingClaimedRef.current = true
    typingDriverRef.current = true
  }, [])
  const toggleFullSlide = useCallback(() => {
    setFullSlide((current) => {
      const next = !current
      fullSlideRef.current = next
      publishSessionCommandRef.current({ type: 'presentation-full-slide', full: next })
      return next
    })
  }, [])

  const buildTypingMessage = useCallback((control: boolean, overrides?: {
    typingOn?: boolean
    paused?: Record<string, boolean>
    reveal?: Record<string, number>
    enabled?: Record<string, boolean>
  }) => {
    const typingOn = overrides?.typingOn ?? answerTypingOnRef.current
    const enabled = overrides?.enabled ?? (
      typingOn === answerTypingOnRef.current
        ? answerTypingEnabledRef.current
        : Object.fromEntries(Object.keys(answerTypingEnabledRef.current).map((k) => [k, typingOn]))
    )
    return {
      type: 'worksheet-answer-reveal',
      worksheetAnswerReveal: overrides?.reveal ?? answerRevealProgressRef.current,
      worksheetAnswerTypingEnabled: enabled,
      worksheetAnswerTypingPaused: overrides?.paused ?? answerTypingPausedRef.current,
      answerVisibility: answerVisibilityRef.current,
      typingSpeedMs: answerTypingSpeedMsRef.current,
      currentIndex: currentIndexRef.current,
      blockIndex: activeBlockIndexRef.current,
      typingOn,
      control,
      typingExact: Boolean(control),
    } as Record<string, unknown>
  }, [])

  const publishTypingState = useCallback((control: boolean, overrides?: {
    typingOn?: boolean
    paused?: Record<string, boolean>
    reveal?: Record<string, number>
    enabled?: Record<string, boolean>
  }) => {
    claimTypingDriver()
    inkDriveRef.current = true
    publishSessionCommand(buildTypingMessage(control, overrides))
  }, [buildTypingMessage, claimTypingDriver, publishSessionCommand])

  const tickPendingByKeyRef = useRef<Record<string, Record<string, unknown> | null>>({})
  const tickTimerByKeyRef = useRef<Record<string, number | null>>({})
  const tickLastSentAtRef = useRef<Record<string, number>>({})
  const sendTickToStudent = useCallback(
    (key: string, msg: Record<string, unknown>, minIntervalMs: number) => {
      const now = Date.now()
      const lastAt = tickLastSentAtRef.current[key] ?? 0
      const dueIn = Math.max(0, minIntervalMs - (now - lastAt))
      const flush = () => {
        tickTimerByKeyRef.current[key] = null
        const pending = tickPendingByKeyRef.current[key]
        if (!pending) return
        tickPendingByKeyRef.current[key] = null
        tickLastSentAtRef.current[key] = Date.now()
        sendToStudentView(pending)
      }
      if (dueIn <= 0 && !tickTimerByKeyRef.current[key]) {
        tickLastSentAtRef.current[key] = now
        sendToStudentView(msg)
        return
      }
      tickPendingByKeyRef.current[key] = msg
      if (tickTimerByKeyRef.current[key]) return
      tickTimerByKeyRef.current[key] = window.setTimeout(flush, Math.max(8, dueIn))
    },
    [sendToStudentView]
  )
  useEffect(() => {
    return () => {
      Object.values(tickTimerByKeyRef.current).forEach((id) => {
        if (typeof id === 'number') window.clearTimeout(id)
      })
      tickTimerByKeyRef.current = {}
      tickPendingByKeyRef.current = {}
    }
  }, [])

  const inkMissingKey = slides.map((slide) => {
    const url = String(slide.assistantImage?.imageUrl ?? '')
    return url && !sanitizeSlideInk(slide.assistantImage) ? url : ''
  }).join('|')
  const inkSlideIndex = infographicSourceView === 'slide' ? chainImageSlideIndex : currentIndex
  const inkSlide = slides[inkSlideIndex]
  const inkPacked = sanitizeSlideInk(inkSlide?.assistantImage)
  const inkSegmentCount = Math.max(1, presentationBeatCount(inkSlide))
  const inkHoldFull = false
  const inkHoldEmpty = false
  inkModelRef.current = {
    enabled: false,
    imageUrl: String(inkSlide?.assistantImage?.imageUrl ?? ''),
    lines: inkPacked?.inkLines ?? [],
    width: inkPacked?.inkWidth ?? 0,
    height: inkPacked?.inkHeight ?? 0,
    headers: presentationBlocks(inkSlide).map((block) => String(block.header ?? '')),
    segmentIndex: inkHoldEmpty ? 0 : inkHoldFull ? inkSegmentCount - 1 : Math.max(0, Math.min(activeBlockIndex, inkSegmentCount - 1)),
    segmentCount: inkSegmentCount,
    cumulative: true,
    holdFull: inkHoldFull,
    holdEmpty: inkHoldEmpty,
  }
  const publishInkFrame = useCallback((frame: SlideInkPenFrame | null, immediate = false) => {
    const msg = { type: 'slide-ink-pen', frame }
    if (immediate) sendToStudentView(msg)
    else sendTickToStudent('slide-ink-pen', msg, 90)
  }, [sendTickToStudent, sendToStudentView])
  const paintInkFrame = useCallback((progress: number, playing: boolean) => {
    const model = inkModelRef.current
    if (!model.enabled || model.lines.length === 0) {
      inkFrameRef.current = null
      return null
    }
    const planned = planSlideInk({
      lines: model.lines,
      width: model.width,
      height: model.height,
      headers: model.headers,
      segmentIndex: model.holdFull ? model.segmentCount - 1 : model.segmentIndex,
      segmentCount: model.segmentCount,
      cumulative: model.cumulative,
      progress: model.holdFull ? 1 : model.holdEmpty ? 0 : progress,
    })
    const frame: SlideInkPenFrame = {
      enabled: true,
      playing: model.holdFull || model.holdEmpty ? false : playing,
      imageUrl: model.imageUrl,
      bands: planned.bands,
      pen: model.holdFull || model.holdEmpty || (!playing && progress >= 1) ? null : planned.pen,
    }
    inkFrameRef.current = frame
    return frame
  }, [])

  useEffect(() => {
    if (!phoneFollowerId) return
    inkDriveRef.current = false
    timerHostRef.current = false
    figureSimHostRef.current = false
    setFigureSimHost(false)
  }, [phoneFollowerId])

  useEffect(() => {
    if (worksheetId || !curriculumId || !activeLessonNo) return
    const mode = slideMode === 'personal' || slideMode === 'original' || slideMode === 'shared' ? slideMode : 'shared'
    let cancel = false
    void readLessonAssistantImagesAction(curriculumId, mode, activeLessonNo).then((res) => {
      if (cancel || !res || !('success' in res) || !res.success) return
      setSlides((prev) => {
        if (!prev.length) return prev
        let changed = false
        const next = prev.map((slide, index) => {
          const incoming = res.images[index]
          if (!incoming?.imageUrl) return slide
          const currentUrl = String(slide.assistantImage?.imageUrl ?? '')
          if (currentUrl && currentUrl !== incoming.imageUrl) return slide
          const currentInk = sanitizeSlideInk(slide.assistantImage)
          const incomingInk = sanitizeSlideInk(incoming)
          if (currentUrl && currentInk && (!incomingInk || currentInk.inkLines.length >= incomingInk.inkLines.length)) return slide
          changed = true
          return {
            ...slide,
            assistantImage: {
              summary: String(incoming.summary ?? slide.assistantImage?.summary ?? ''),
              mermaid: String(incoming.mermaid ?? slide.assistantImage?.mermaid ?? ''),
              imageUrl: incoming.imageUrl,
              generatedAt: String(incoming.generatedAt ?? slide.assistantImage?.generatedAt ?? ''),
              ...(incomingInk ?? currentInk ?? {}),
            },
          }
        })
        return changed ? next : prev
      })
    })
    return () => { cancel = true }
  }, [worksheetId, curriculumId, activeLessonNo, slideMode])

  useEffect(() => {
    if (worksheetId || infographicSourceView !== 'slide') return
    const pending = slides.flatMap((slide, index) => {
      const url = String(slide.assistantImage?.imageUrl ?? '')
      if (!url || sanitizeSlideInk(slide.assistantImage)) return []
      return [{ id: String(index), url }]
    })
    if (!pending.length) return
    const requestKey = pending.map((item) => item.url).join('|')
    if (inkFetchKeyRef.current === requestKey) return
    inkFetchKeyRef.current = requestKey
    let cancel = false
    void fetch('/api/curriculum-slide-ink', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ images: pending }),
    }).then(async (res) => {
      const data = await res.json().catch(() => null)
      if (cancel || !res.ok || !data?.ok || !Array.isArray(data.images)) {
        inkFetchKeyRef.current = ''
        return
      }
      setSlides((prev) => {
        let changed = false
        const next = prev.map((slide, index) => {
          const found = data.images.find((item: { id?: string }) => String(item?.id ?? '') === String(index))
          if (!found || String(slide.assistantImage?.imageUrl ?? '') !== String(found.url ?? '')) return slide
          if (sanitizeSlideInk(slide.assistantImage)) return slide
          changed = true
          return {
            ...slide,
            assistantImage: {
              summary: String(slide.assistantImage?.summary ?? ''),
              mermaid: String(slide.assistantImage?.mermaid ?? ''),
              imageUrl: slide.assistantImage?.imageUrl || String(found.url),
              generatedAt: String(slide.assistantImage?.generatedAt ?? ''),
              inkWidth: Number(found.width),
              inkHeight: Number(found.height),
              inkLines: found.lines,
            },
          }
        })
        if (changed) void persistSlidesRef.current(next, undefined, { quiet: true })
        return changed ? next : prev
      })
    }).catch(() => { inkFetchKeyRef.current = '' })
    return () => { cancel = true }
  }, [worksheetId, infographicSourceView, inkMissingKey])

  useEffect(() => {
    const model = inkModelRef.current
    if (!model.enabled) {
      if (inkKeyRef.current !== 'off') {
        inkFrameRef.current = null
        inkKeyRef.current = 'off'
        publishInkFrame(null, true)
      }
      return
    }
    if (!typingDriverRef.current || !inkDriveRef.current) return
    if (model.lines.length === 0) {
      if (inkFrameRef.current) {
        inkFrameRef.current = null
        publishInkFrame(null, true)
      }
      return
    }
    const slide = slides[currentIndex]
    const blocks = slide?.blocks && slide.blocks.length > 0 ? slide.blocks : presentationBlocks(slide)
    const segment = model.segmentIndex
    const block = blocks[segment]
    const typingOpts = { worksheetPresentation: false, hasCurriculumSegmentTyping: true }
    const numbered = studentCurriculumRemoteMode === 'markdown-all'
    const titleText = curriculumSlideTitleTypingText(currentIndex, slide?.title ?? '', numbered)
    const progress = model.holdFull
      ? 1
      : model.holdEmpty
        ? 0
        : slideInkProgressFromTyping({
            segmentIndex: segment,
            titleTotal: worksheetAnswerSegmentCount(titleText),
            titleRevealed: answerRevealProgress[curriculumSlideTitleRevealKey(currentIndex)] ?? 0,
            blockTotal: block ? blockTypingSegmentCount(block, typingOpts) : 0,
            blockRevealed: answerRevealProgress[`${currentIndex}-${segment}`] ?? 0,
            typingOn: answerTypingSegmentsGloballyEnabled,
          })
    inkProgressRef.current = progress
    const typableKeys: string[] = []
    if (worksheetAnswerSegmentCount(titleText) > 0) typableKeys.push(curriculumSlideTitleRevealKey(currentIndex))
    typableKeys.push(...typableSolutionBlockIndices(blocks, typingOpts).map((bi) => `${currentIndex}-${bi}`))
    const paused = typableKeys.length > 0 && typableKeys.every((key) => answerTypingPaused[key] === true)
    const playing = !paused && answerTypingSegmentsGloballyEnabled && !model.holdFull && !model.holdEmpty && progress < 1
    if (playing !== inkPlayingRef.current) setInkPlaying(playing)
    const frame = paintInkFrame(progress, playing)
    const stamp = [
      model.imageUrl,
      segment,
      model.holdFull ? 1 : 0,
      model.holdEmpty ? 1 : 0,
      paused ? 1 : 0,
      progress >= 1 ? 1 : 0,
    ].join('|')
    const immediate = inkKeyRef.current !== stamp
    inkKeyRef.current = stamp
    publishInkFrame(frame, immediate)
  }, [
    answerRevealProgress,
    answerTypingPaused,
    answerTypingSegmentsGloballyEnabled,
    currentIndex,
    activeBlockIndex,
    inkSlideIndex,
    infographicSourceView,
    inkPacked?.inkLines.length,
    inkSlide?.assistantImage?.imageUrl,
    slides,
    studentCurriculumRemoteMode,
    paintInkFrame,
    publishInkFrame,
  ])

  const upsertInfographicStroke = useCallback((slideIndex: number, stroke: InfographicDrawStroke) => {
    setInfographicDrawStrokesBySlide((prev) => {
      const list = prev[slideIndex] ?? []
      const idx = list.findIndex((s) => s.id === stroke.id)
      const nextList = idx >= 0 ? list.map((s, i) => (i === idx ? stroke : s)) : [...list, stroke]
      const limited = limitInfographicStrokeMemory(nextList)
      const next = { ...prev, [slideIndex]: limited }
      infographicDrawStrokesRef.current = next
      return next
    })
  }, [])

  const appendInfographicStrokePoint = useCallback((slideIndex: number, strokeId: string, point: InfographicDrawPoint) => {
    setInfographicDrawStrokesBySlide((prev) => {
      const list = prev[slideIndex] ?? []
      const idx = list.findIndex((s) => s.id === strokeId)
      if (idx < 0) return prev
      const target = list[idx]
      const last = target.points[target.points.length - 1]
      const appended = last ? densifyStrokePoints(last, point) : [{ u: clamp01(point.u), v: clamp01(point.v) }]
      const nextStroke: InfographicDrawStroke = { ...target, points: [...target.points, ...appended] }
      const nextList = list.map((s, i) => (i === idx ? nextStroke : s))
      const limited = limitInfographicStrokeMemory(nextList)
      return { ...prev, [slideIndex]: limited }
    })
  }, [])

  const appendInfographicStrokePoints = useCallback((slideIndex: number, strokeId: string, points: InfographicDrawPoint[]) => {
    if (!points || points.length === 0) return
    setInfographicDrawStrokesBySlide((prev) => {
      const list = prev[slideIndex] ?? []
      const idx = list.findIndex((s) => s.id === strokeId)
      if (idx < 0) return prev
      const target = list[idx]
      const appended: InfographicDrawPoint[] = []
      let last = target.points[target.points.length - 1]
      for (const pt of points) {
        const normalized = { u: clamp01(pt.u), v: clamp01(pt.v) }
        const dense = last ? densifyStrokePoints(last, normalized) : [normalized]
        appended.push(...dense)
        last = dense[dense.length - 1] ?? normalized
      }
      if (appended.length === 0) return prev
      const nextStroke: InfographicDrawStroke = { ...target, points: [...target.points, ...appended] }
      const nextList = list.map((s, i) => (i === idx ? nextStroke : s))
      const limited = limitInfographicStrokeMemory(nextList)
      return { ...prev, [slideIndex]: limited }
    })
  }, [])

  const clearInfographicStrokes = useCallback((slideIndex: number) => {
    setInfographicDrawStrokesBySlide((prev) => {
      return { ...prev, [slideIndex]: [] }
    })
  }, [])

  const undoInfographicStroke = useCallback((slideIndex: number) => {
    setInfographicDrawStrokesBySlide((prev) => {
      const list = prev[slideIndex] ?? []
      if (list.length <= 0) return prev
      return { ...prev, [slideIndex]: list.slice(0, -1) }
    })
  }, [])

  const getInfographicDrawStage = useCallback((target: 'pane' | 'fullscreen') => {
    let stage = target === 'pane' ? teacherEmbeddedInfographicStageRef.current : teacherInfographicOverlayStageRef.current
    let img = target === 'pane' ? teacherEmbeddedInfographicImgRef.current : teacherInfographicOverlayImgRef.current
    let canvas = target === 'pane' ? teacherEmbeddedInfographicCanvasRef.current : teacherInfographicOverlayCanvasRef.current
    const pickBestStage = (selector: string) => {
      const candidates = Array.from(document.querySelectorAll(selector)) as HTMLDivElement[]
      let best: HTMLDivElement | null = null
      let bestArea = 0
      for (const st of candidates) {
        const rect = st.getBoundingClientRect()
        if (rect.width <= 40 || rect.height <= 40) continue
        const style = window.getComputedStyle(st)
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
        const area = rect.width * rect.height
        if (area > bestArea) {
          best = st
          bestArea = area
        }
      }
      return best
    }
    if (target === 'pane' && (!stage || !img || !canvas)) {
      const fallbackStage = pickBestStage('[data-teacher-infographic-draw-pane-stage]')
      const fallbackImg = fallbackStage?.querySelector('img') as HTMLImageElement | null
      const fallbackCanvas = fallbackStage?.querySelector('[data-teacher-infographic-draw-pane-canvas]') as HTMLCanvasElement | null
      if (fallbackStage && fallbackImg && fallbackCanvas) {
        stage = fallbackStage
        img = fallbackImg
        canvas = fallbackCanvas
        teacherEmbeddedInfographicStageRef.current = fallbackStage
        teacherEmbeddedInfographicImgRef.current = fallbackImg
        teacherEmbeddedInfographicCanvasRef.current = fallbackCanvas
      }
    }
    if (target === 'fullscreen' && (!stage || !img || !canvas)) {
      const fallbackStage = pickBestStage('[data-teacher-infographic-draw-fullscreen-stage]')
      const fallbackImg = fallbackStage?.querySelector('img') as HTMLImageElement | null
      const fallbackCanvas = fallbackStage?.querySelector('canvas') as HTMLCanvasElement | null
      if (fallbackStage && fallbackImg && fallbackCanvas) {
        stage = fallbackStage
        img = fallbackImg
        canvas = fallbackCanvas
        teacherInfographicOverlayStageRef.current = fallbackStage
        teacherInfographicOverlayImgRef.current = fallbackImg
        teacherInfographicOverlayCanvasRef.current = fallbackCanvas
      }
    }
    if (target === 'pane' && stage) {
      const rect = stage.getBoundingClientRect()
      const style = window.getComputedStyle(stage)
      const stageLikelyHidden = rect.width <= 40 || rect.height <= 40 || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0
      if (stageLikelyHidden) {
        const fallbackStage = pickBestStage('[data-teacher-infographic-draw-pane-stage]')
        const fallbackImg = fallbackStage?.querySelector('img') as HTMLImageElement | null
        const fallbackCanvas = fallbackStage?.querySelector('[data-teacher-infographic-draw-pane-canvas]') as HTMLCanvasElement | null
        if (fallbackStage && fallbackImg && fallbackCanvas) {
          stage = fallbackStage
          img = fallbackImg
          canvas = fallbackCanvas
          teacherEmbeddedInfographicStageRef.current = fallbackStage
          teacherEmbeddedInfographicImgRef.current = fallbackImg
          teacherEmbeddedInfographicCanvasRef.current = fallbackCanvas
        }
      }
    }
    if (!stage || !img || !canvas || !img.complete || img.naturalWidth <= 0) return null
    const vis = getVisibleImageBounds(img)
    if (vis.width <= 0 || vis.height <= 0) return null
    return { stage, img, canvas, vis }
  }, [])

  const resolveInfographicDrawPoint = useCallback((target: 'pane' | 'fullscreen', clientX: number, clientY: number) => {
    const st = getInfographicDrawStage(target)
    if (!st) return null
    if (
      clientX < st.vis.left ||
      clientX > st.vis.left + st.vis.width ||
      clientY < st.vis.top ||
      clientY > st.vis.top + st.vis.height
    ) {
      return null
    }
    return {
      u: clamp01((clientX - st.vis.left) / st.vis.width),
      v: clamp01((clientY - st.vis.top) / st.vis.height),
      st,
    }
  }, [getInfographicDrawStage])

  const renderInfographicDrawCanvas = useCallback((target: 'pane' | 'fullscreen') => {
    const strokesFor = (img: HTMLImageElement) => {
      const src = img.getAttribute('src') || ''
      if (!src) return infographicDrawStrokesBySlide[activeInfographicStrokeKey] ?? []
      return infographicDrawStrokesBySlide[getInfographicStrokeBucketKey(src)] ?? []
    }
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
    const clearCanvas = (canvas: HTMLCanvasElement) => {
      if (canvas.width !== 1) canvas.width = 1
      if (canvas.height !== 1) canvas.height = 1
      canvas.style.width = '0px'
      canvas.style.height = '0px'
    }
    const paintOnStage = (stage: HTMLDivElement, img: HTMLImageElement, canvas: HTMLCanvasElement) => {
      if (!img.complete || img.naturalWidth <= 0) return false
      const vis = getVisibleImageBounds(img)
      if (vis.width <= 0 || vis.height <= 0) return false
      const sr = stage.getBoundingClientRect()
      if (sr.width < 2 || sr.height < 2) return false
      const left = vis.left - sr.left
      const top = vis.top - sr.top
      canvas.style.left = `${left}px`
      canvas.style.top = `${top}px`
      canvas.style.width = `${vis.width}px`
      canvas.style.height = `${vis.height}px`
      const rawPixels = Math.max(1, vis.width * vis.height * dpr * dpr)
      const pixelScale = rawPixels > INFOGRAPHIC_MAX_CANVAS_PIXELS
        ? Math.sqrt(INFOGRAPHIC_MAX_CANVAS_PIXELS / rawPixels)
        : 1
      const renderScale = dpr * pixelScale
      const pxW = Math.max(1, Math.round(vis.width * renderScale))
      const pxH = Math.max(1, Math.round(vis.height * renderScale))
      if (canvas.width !== pxW) canvas.width = pxW
      if (canvas.height !== pxH) canvas.height = pxH
      const ctx = canvas.getContext('2d')
      if (!ctx) return false
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.scale(renderScale, renderScale)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (const s of strokesFor(img)) {
        if (!s.points || s.points.length < 1) continue
        ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over'
        ctx.strokeStyle = s.color
        ctx.lineWidth = Math.max(1.5, s.sizeNorm * vis.width)
        ctx.beginPath()
        const p0 = s.points[0]
        const x0 = p0.u * vis.width
        const y0 = p0.v * vis.height
        ctx.moveTo(x0, y0)
        if (s.points.length === 1) {
          ctx.arc(x0, y0, Math.max(0.8, ctx.lineWidth * 0.5), 0, Math.PI * 2)
          ctx.fillStyle = s.tool === 'eraser' ? '#000' : s.color
          ctx.fill()
        } else if (s.points.length === 2) {
          const p1 = s.points[1]
          ctx.lineTo(p1.u * vis.width, p1.v * vis.height)
        } else {
          for (let i = 1; i < s.points.length - 1; i += 1) {
            const p = s.points[i]
            const pn = s.points[i + 1]
            const xc = ((p.u + pn.u) * vis.width) / 2
            const yc = ((p.v + pn.v) * vis.height) / 2
            ctx.quadraticCurveTo(p.u * vis.width, p.v * vis.height, xc, yc)
          }
          const last = s.points[s.points.length - 1]
          const prev = s.points[s.points.length - 2]
          ctx.quadraticCurveTo(prev.u * vis.width, prev.v * vis.height, last.u * vis.width, last.v * vis.height)
        }
        ctx.stroke()
      }
      ctx.restore()
      return true
    }

    if (target === 'pane') {
      const stages = Array.from(document.querySelectorAll('[data-teacher-infographic-draw-pane-stage]')) as HTMLDivElement[]
      let paintedAny = false
      for (const stage of stages) {
        const img = stage.querySelector('img') as HTMLImageElement | null
        const canvas = stage.querySelector('[data-teacher-infographic-draw-pane-canvas]') as HTMLCanvasElement | null
        if (!img || !canvas) continue
        const rect = stage.getBoundingClientRect()
        const style = window.getComputedStyle(stage)
        const isVisible =
          rect.width > 40 &&
          rect.height > 40 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          Number(style.opacity || '1') > 0
        if (!isVisible) {
          clearCanvas(canvas)
          continue
        }
        if (paintOnStage(stage, img, canvas)) paintedAny = true
      }
      return paintedAny
    }

    const st = getInfographicDrawStage(target)
    if (!st) return false
    return paintOnStage(st.stage, st.img, st.canvas)
  }, [getInfographicDrawStage, infographicDrawStrokesBySlide, activeInfographicStrokeKey])

  const startInfographicDrawing = useCallback((target: 'pane' | 'fullscreen', e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeVisualInfographic) return
    e.preventDefault()
    e.stopPropagation()
    infographicDrawingRef.current?.removeListeners?.()
    infographicDrawingRef.current = {
      target,
      strokeId: 'pending',
      slideIndex: activeInfographicStrokeKey,
      pointerId: e.pointerId,
    }
    const touched = e.currentTarget as HTMLDivElement
    const touchedImg = touched.querySelector('img') as HTMLImageElement | null
    const touchedCanvas = touched.querySelector('canvas') as HTMLCanvasElement | null
    const touchedRect = touchedImg && touchedImg.complete && touchedImg.naturalWidth > 0
      ? getVisibleImageBounds(touchedImg)
      : null
    const fromTouch = touchedRect && touchedRect.width > 0 && touchedRect.height > 0
      && e.clientX >= touchedRect.left && e.clientX <= touchedRect.left + touchedRect.width
      && e.clientY >= touchedRect.top && e.clientY <= touchedRect.top + touchedRect.height
      ? {
          u: clamp01((e.clientX - touchedRect.left) / touchedRect.width),
          v: clamp01((e.clientY - touchedRect.top) / touchedRect.height),
        }
      : null
    const point = fromTouch ?? resolveInfographicDrawPoint(target, e.clientX, e.clientY)
    if (!point) {
      infographicDrawingRef.current = null
      return
    }
    if (touchedImg && touchedCanvas) {
      teacherEmbeddedInfographicStageRef.current = touched
      teacherEmbeddedInfographicImgRef.current = touchedImg
      teacherEmbeddedInfographicCanvasRef.current = touchedCanvas
    }
    const strokeId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const sizeNorm = infographicBrushSizeNorm(infographicDrawBrushPx)
    const stroke: InfographicDrawStroke = {
      id: strokeId,
      tool: infographicDrawTool,
      color: infographicDrawColor,
      sizeNorm,
      points: [{ u: point.u, v: point.v }],
    }
    const drawn: InfographicDrawPoint[] = [{ u: point.u, v: point.v }]
    const rememberDrawn = (batch: InfographicDrawPoint[]) => {
      let last = drawn[drawn.length - 1]
      for (const pt of batch) {
        const normalized = { u: clamp01(pt.u), v: clamp01(pt.v) }
        const dense = last ? densifyStrokePoints(last, normalized) : [normalized]
        drawn.push(...dense)
        last = dense[dense.length - 1] ?? normalized
      }
    }
    upsertInfographicStroke(activeInfographicStrokeKey, stroke)
    sendToStudentView({ type: 'mouse-pos', hide: true })
    sendToStudentView({
      type: 'infographic-draw-start',
      slideIndex: activeInfographicStrokeKey,
      imageUrl: activeVisualInfographic?.imageUrl ?? '',
      stroke,
    })
    const toPoints = (ev: PointerEvent, d: { target: 'pane' | 'fullscreen' }): InfographicDrawPoint[] => {
      const samples = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : [ev]
      const points: InfographicDrawPoint[] = []
      for (const sample of samples) {
        const r = resolveInfographicDrawPoint(d.target, sample.clientX, sample.clientY)
        if (!r) continue
        points.push({ u: r.u, v: r.v })
      }
      if (points.length === 0) {
        const r = resolveInfographicDrawPoint(d.target, ev.clientX, ev.clientY)
        if (r) points.push({ u: r.u, v: r.v })
      }
      return points
    }
    const queuedPoints: InfographicDrawPoint[] = []
    let rafId: number | null = null
    const flushQueuedPoints = () => {
      if (queuedPoints.length === 0) return
      const batch = queuedPoints.splice(0, queuedPoints.length)
      rememberDrawn(batch)
      appendInfographicStrokePoints(activeInfographicStrokeKey, strokeId, batch)
      sendToStudentView({
        type: 'infographic-draw-points',
        slideIndex: activeInfographicStrokeKey,
        imageUrl: activeVisualInfographic?.imageUrl ?? '',
        strokeId,
        points: batch,
      })
    }
    const enqueuePoints = (points: InfographicDrawPoint[]) => {
      if (points.length === 0) return
      queuedPoints.push(...points)
      if (rafId != null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        flushQueuedPoints()
      })
    }
    const onMove = (ev: PointerEvent) => {
      const d = infographicDrawingRef.current
      if (!d || d.pointerId !== ev.pointerId) return
      const points = toPoints(ev, d)
      enqueuePoints(points)
    }
    const onEnd = (ev: PointerEvent) => {
      const d = infographicDrawingRef.current
      if (!d || d.pointerId !== ev.pointerId) return
      const points = toPoints(ev, d)
      enqueuePoints(points)
      if (rafId != null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      flushQueuedPoints()
      d.removeListeners?.()
      infographicDrawingRef.current = null
      sendToStudentView({
        type: 'infographic-draw-end',
        slideIndex: activeInfographicStrokeKey,
        imageUrl: activeVisualInfographic?.imageUrl ?? '',
        stroke: {
          id: strokeId,
          tool: infographicDrawTool,
          color: infographicDrawColor,
          sizeNorm,
          points: drawn.slice(-INFOGRAPHIC_MAX_POINTS_PER_STROKE),
        },
      })
    }
    const removeListeners = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerrawupdate' as unknown as keyof WindowEventMap, onMove as unknown as EventListener)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      if (rafId != null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
    }
    const hasPointerRawUpdate = typeof (window as unknown as { onpointerrawupdate?: unknown }).onpointerrawupdate !== 'undefined'
    if (hasPointerRawUpdate) {
      window.addEventListener('pointerrawupdate' as unknown as keyof WindowEventMap, onMove as unknown as EventListener, { passive: true })
    } else {
      window.addEventListener('pointermove', onMove, { passive: true })
    }
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    infographicDrawingRef.current = {
      target,
      strokeId,
      slideIndex: activeInfographicStrokeKey,
      pointerId: e.pointerId,
      removeListeners,
    }
  }, [activeVisualInfographic, resolveInfographicDrawPoint, infographicDrawBrushPx, infographicDrawTool, infographicDrawColor, activeInfographicStrokeKey, upsertInfographicStroke, sendToStudentView, appendInfographicStrokePoints])

  useEffect(() => {
    const clearInactive = () => {
      if (infographicFullscreenOpen) {
        const paneCanvases = Array.from(document.querySelectorAll('[data-teacher-infographic-draw-pane-canvas]')) as HTMLCanvasElement[]
        for (const c of paneCanvases) {
          if (c.width !== 1) c.width = 1
          if (c.height !== 1) c.height = 1
          c.style.width = '0px'
          c.style.height = '0px'
        }
      } else if (!visualFullscreenOpen) {
        const c = teacherInfographicOverlayCanvasRef.current
        if (c) {
          if (c.width !== 1) c.width = 1
          if (c.height !== 1) c.height = 1
          c.style.width = '0px'
          c.style.height = '0px'
        }
      }
    }
    if (infographicFullscreenOpen || visualFullscreenOpen) renderInfographicDrawCanvas('fullscreen')
    else renderInfographicDrawCanvas('pane')
    clearInactive()
    const raf = typeof window !== 'undefined' ? window.requestAnimationFrame(() => {
      if (infographicFullscreenOpen || visualFullscreenOpen) renderInfographicDrawCanvas('fullscreen')
      else renderInfographicDrawCanvas('pane')
      clearInactive()
    }) : 0
    return () => {
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [renderInfographicDrawCanvas, currentIndex, leftPanelMode, infographicFullscreenOpen, visualFullscreenOpen, infographicSourceView, activeVisualInfographic?.imageUrl])

  useEffect(() => {
    // Repaint nhẹ sau đổi slide/tab: đủ để bắt ảnh load chậm nhưng tránh tốn RAM/CPU.
    const timers: Array<ReturnType<typeof setTimeout>> = []
    const run = () => {
      if (infographicFullscreenOpen || visualFullscreenOpen) renderInfographicDrawCanvas('fullscreen')
      else renderInfographicDrawCanvas('pane')
    }
    timers.push(setTimeout(run, 450))
    timers.push(setTimeout(run, 900))
    timers.push(setTimeout(run, 1500))
    return () => {
      for (const id of timers) clearTimeout(id)
    }
  }, [renderInfographicDrawCanvas, currentIndex, leftPanelMode, infographicFullscreenOpen, visualFullscreenOpen, infographicSourceView, activeVisualInfographic?.imageUrl, infographicDrawStrokesBySlide])

  // Ảnh slide từng gắn một thanh vẽ trên mỗi ô. Chỉ giữ thanh đầu trong khung trái.
  useLayoutEffect(() => {
    const root = teacherVisualDrawRootRef.current
    if (!root) return
    const keepSingleDrawToolbar = () => {
      const bars = Array.from(root.querySelectorAll('[data-infographic-toolbar="teacher-pane"]')) as HTMLElement[]
      bars.forEach((el, index) => {
        if (index === 0) el.style.removeProperty('display')
        else el.style.display = 'none'
      })
    }
    keepSingleDrawToolbar()
    const raf = window.requestAnimationFrame(keepSingleDrawToolbar)
    return () => window.cancelAnimationFrame(raf)
  }, [leftPanelMode, infographicSourceView, currentIndex, activeVisualInfographic?.imageUrl, visualFullscreenOpen, infographicFullscreenOpen, slides.length])

  useEffect(() => {
    const binds: Array<() => void> = []
    const ros: ResizeObserver[] = []
    const bind = (target: 'pane' | 'fullscreen', stage: HTMLDivElement | null, img: HTMLImageElement | null) => {
      if (!stage || !img) return
      const redraw = () => renderInfographicDrawCanvas(target)
      const onLoad = () => redraw()
      img.addEventListener('load', onLoad)
      binds.push(() => img.removeEventListener('load', onLoad))
      const ro = new ResizeObserver(redraw)
      ro.observe(stage)
      ro.observe(img)
      ros.push(ro)
    }
    const paneStages = Array.from(document.querySelectorAll('[data-teacher-infographic-draw-pane-stage]')) as HTMLDivElement[]
    for (const stage of paneStages) {
      const img = stage.querySelector('img') as HTMLImageElement | null
      bind('pane', stage, img)
    }
    bind('fullscreen', teacherInfographicOverlayStageRef.current, teacherInfographicOverlayImgRef.current)
    const onResize = () => {
      if (infographicFullscreenOpen || visualFullscreenOpen) renderInfographicDrawCanvas('fullscreen')
      else renderInfographicDrawCanvas('pane')
    }
    window.addEventListener('resize', onResize)
    onResize()
    const raf = typeof window !== 'undefined' ? window.requestAnimationFrame(onResize) : 0
    return () => {
      for (const off of binds) off()
      for (const ro of ros) ro.disconnect()
      window.removeEventListener('resize', onResize)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [renderInfographicDrawCanvas, currentIndex, leftPanelMode, infographicFullscreenOpen, visualFullscreenOpen, infographicSourceView, activeVisualInfographic?.imageUrl])

  useEffect(() => {
    if (skipInfographicSyncRef.current) {
      skipInfographicSyncRef.current = false
      drawSyncReadyRef.current = true
      return
    }
    if (!studentViewOpened && !phoneSessionId && !phoneFollowerId) return
    if (!drawSyncReadyRef.current) {
      drawSyncReadyRef.current = true
      return
    }
    lastStudentWirePayloadRef.current = ''
    const send = () => {
      sendToStudentView({ type: 'infographic-draw-sync', strokesBySlide: infographicDrawStrokesBySlide })
    }
    send()
    const t = window.setTimeout(send, 250)
    return () => window.clearTimeout(t)
  }, [studentViewOpened, phoneSessionId, phoneFollowerId, sendToStudentView, infographicDrawStrokesBySlide])

  useEffect(() => {
    if (worksheetId || phoneFollowerId || slides.length === 0 || presentationBootRef.current) return
    presentationBootRef.current = true
    if (leftPanelMode !== 'curriculum' && leftPanelMode !== 'slide') return
    layoutPaneRef.current = true
    leftPanelModeRef.current = 'visual'
    setLeftPanelMode('visual')
  }, [worksheetId, phoneFollowerId, slides.length, leftPanelMode])

  useEffect(() => {
    if (!presentationBootRef.current || presentationAnnouncedRef.current) return
    if (leftPanelMode !== 'visual') return
    if (!phoneSessionId && !studentViewOpened) return
    presentationAnnouncedRef.current = true
    publishSessionCommand({
      type: 'student-curriculum-left-pane',
      pane: infographicSourceView === 'visual' ? 'visual' : 'infographic',
      panel: 'visual',
      source: infographicSourceView,
    })
  }, [leftPanelMode, phoneSessionId, studentViewOpened, infographicSourceView, publishSessionCommand])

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
    const filteredBlocks = worksheetId
      ? blocks.map((b, bi) => {
          return filterSolutionForStudent(b, bi)
        })
      : blocks
    const assistantUrl = String(s.assistantImage?.imageUrl ?? '').trim()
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
      ...(assistantUrl
        ? {
            assistantImage: {
              summary: String(s.assistantImage?.summary ?? ''),
              mermaid: String(s.assistantImage?.mermaid ?? ''),
              imageUrl: assistantUrl,
              generatedAt: String(s.assistantImage?.generatedAt ?? ''),
            },
          }
        : {}),
    }
  }, [worksheetId, answerVisibility])

  const compactSlidesForStudentWire = useCallback((slidesToSend: SlideItem[], currentIdx: number) => {
    const keepFullTextForAllSlides = studentCurriculumRemoteMode === 'markdown-all'
    const keepFullTextThroughIndex = keepFullTextForAllSlides ? Math.max(0, currentIdx) + 1 : -1
    if (!Array.isArray(slidesToSend) || slidesToSend.length <= 0) return []
    const chunkSize = STUDENT_WIRE_SLIDE_CHUNK_SIZE
    const radius = STUDENT_WIRE_SLIDE_CHUNK_RADIUS
    const currentChunk = Math.floor(Math.max(0, currentIdx) / chunkSize)
    const keepStart = Math.max(0, (currentChunk - radius) * chunkSize)
    const keepEnd = Math.min(slidesToSend.length - 1, ((currentChunk + radius + 1) * chunkSize) - 1)
    return slidesToSend.map((s, i) => {
      if (i >= keepStart && i <= keepEnd) return s
      const keepTextForSlide = keepFullTextForAllSlides && i <= keepFullTextThroughIndex
      return {
        ...s,
        blocks: keepTextForSlide ? s.blocks : undefined,
        content: keepTextForSlide ? s.content : '',
        imageUrl: undefined,
        visualEmbed: undefined,
        visualLayout: undefined,
        visualCells: undefined,
        visualInput1: undefined,
        visualInput2: undefined,
        visualInput3: undefined,
        visualInput4: undefined,
      }
    })
  }, [studentCurriculumRemoteMode])

  const sendCurriculumDataToStudent = useCallback((
    slidesToSend: SlideItem[],
    currentIndexOverride?: number,
    /** Dùng ngay sau tạo infographic (state/ref chưa kịp cập nhật trong microtask) */
    curriculumInfographicWire?: SlideInfographic
  ) => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    const idx = typeof currentIndexOverride === 'number' ? currentIndexOverride : currentIndex
    const wireInfographic =
      curriculumInfographicWire ??
      (infographicSourceView === 'slide' && typeof currentIndexOverride === 'number'
        ? slidesToSend[idx]?.assistantImage
        : activeVisualInfographic)
    const compactedSlides = compactSlidesForStudentWire(slidesToSend, idx)
    const wireSlides = compactedSlides.map((s, i) => toStudentSlidePayload(s, i))
    const slideGalleryUrls = slidesToSend.map((item) => expandedSlideGalleryUrl(
      item,
      infographicSourceView,
      lessonInfographic?.imageUrl,
      curriculumInfographic?.imageUrl,
      wireInfographic,
    ))
    const wireContent = compactedSlides.length > 0 ? '' : content
    const payload = {
      type: 'curriculum-data',
      wireId: `${typingClientIdRef.current}:${syncSeqRef.current++}`,
      __syncSeq: syncSeqRef.current++,
      fullSlide: fullSlideRef.current,
      content: wireContent,
      topic,
      currentIndex: Math.max(0, Math.min(idx, compactedSlides.length - 1)),
      blockIndex: activeBlockIndexRef.current,
      curriculumId: curriculumId ?? null,
      subjectId: lessonSubjectId || null,
      teacherGender: teacherVoiceGenderRef.current,
      englishAssistEnabled: bilingualModeRef.current || hasNativeBilingualRef.current,
      gradeLevelId: lessonGradeLevelId || null,
      slideMode: slideMode ?? null,
      personalViewSubMode,
      hasOriginalSlides,
      slides: wireSlides,
      slideGalleryUrls,
      worksheetId: !!worksheetId,
      ...(!worksheetId
        ? {
            studentCurriculumRightMode: studentCurriculumRemoteMode,
            teacherSlideLeftPane:
              leftPanelMode === 'whiteboard'
                ? 'whiteboard'
                : infographicSourceView === 'slide' && wireInfographic?.imageUrl
                  ? 'infographic'
                  : teacherSlideLeftPaneFromMode(leftPanelMode, currentVisualShowsInfographic),
            curriculumInfographic: wireInfographic ?? null,
          }
        : {}),
      ...(!worksheetId && lessonInfographic ? { lessonInfographic } : {}),
      slideInkPen: inkFrameRef.current,
    }
    if (!worksheetId) {
      savePresentationSyncSnapshot(presentationSyncId, payload)
    }
    const slideDigestKey = wireSlides.map((s) => slideWireDigest(s)).join(',')
    const payloadKey = [
      idx,
      activeBlockIndexRef.current,
      studentCurriculumRemoteMode === 'markdown-all' ? 1 : 0,
      fastHashText(wireContent),
      fastHashText(topic),
      fastHashText(String(curriculumId ?? '')),
      fastHashText(String(slideMode ?? '')),
      fastHashText(personalViewSubMode),
      hasOriginalSlides ? 1 : 0,
      worksheetId ? 1 : 0,
      fastHashText(String(studentCurriculumRemoteMode)),
      fullSlideRef.current ? 1 : 0,
      fastHashText(String(leftPanelMode)),
      infographicSourceView === 'slide' ? 1 : 0,
      currentVisualShowsInfographic ? 1 : 0,
      fastHashText(String(wireInfographic?.imageUrl ?? '')),
      fastHashText(String(lessonInfographic?.imageUrl ?? '')),
      fastHashText(slideGalleryUrls.join('\n')),
      fastHashText(lessonGradeLevelId),
      fastHashText(lessonSubjectId),
      fastHashText(String(teacherVoiceGenderRef.current ?? '')),
      bilingualModeRef.current || hasNativeBilingualRef.current ? 1 : 0,
      slideDigestKey,
    ].join('|')
    if (lastStudentWirePayloadRef.current === payloadKey) return
    lastStudentWirePayloadRef.current = payloadKey
    let delivered = false
    try {
      const w = studentViewWindowRef.current
      if (w && !w.closed) {
        w.postMessage(payload, window.location.origin)
        delivered = true
      }
    } catch {
      /* fallback sang BroadcastChannel */
    }
    if (!delivered) {
      try {
        syncChannelRef.current?.postMessage(payload)
      } catch {
        /* ignore */
      }
    }
  }, [content, topic, currentIndex, curriculumId, lessonGradeLevelId, slideMode, personalViewSubMode, hasOriginalSlides, toStudentSlidePayload, worksheetId, studentCurriculumRemoteMode, activeVisualInfographic, lessonInfographic, curriculumInfographic, leftPanelMode, currentVisualShowsInfographic, compactSlidesForStudentWire, infographicSourceView])

  useEffect(() => {
    if (!studentViewOpened || worksheetId) return
    sendCurriculumDataToStudent(slides, currentIndex)
  }, [
    studentViewOpened,
    worksheetId,
    slides,
    currentIndex,
    infographicSourceView,
    activeVisualInfographic?.imageUrl,
    sendCurriculumDataToStudent,
  ])

  /** Phiếu / giáo trình (đã lưu): khi ẩn/hiện đáp án hoặc bật/tắt chế độ gõ, gửi lại dữ liệu sang học sinh */
  useEffect(() => {
    if (!(worksheetId || curriculumId) || !studentViewOpened) return
    sendCurriculumDataToStudent(slides, currentIndex)
  }, [answerVisibility, answerTypingEnabled, worksheetId, curriculumId, studentViewOpened, slides, currentIndex, sendCurriculumDataToStudent])

  /** Đổi slide → reset tiến độ gõ; giữ tạm dừng nếu slide vừa rời đang tạm dừng cả slide (đồng bộ nút Pause). */
  useEffect(() => {
    if (!worksheetId && !curriculumId) return

    const docKey = `${worksheetId ?? ''}:${curriculumId ?? ''}`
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
      const prevKeys: string[] = []
      const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
      if (!worksheetId && curriculumId && worksheetAnswerSegmentCount(curriculumSlideTitleTypingText(prevIdx, prevSlide?.title ?? '', numberedTitle)) > 0) {
        prevKeys.push(curriculumSlideTitleRevealKey(prevIdx))
      }
      prevKeys.push(...typableSolutionBlockIndices(prevBlks, answerRevealJumpOpts).map((bi) => `${prevIdx}-${bi}`))
      if (prevKeys.length > 0) {
        carryPause = prevKeys.every((k) => paused[k] === true)
      }
    }

    if (!phoneFollowerIdRef.current || typingClaimedRef.current) {
      commitRevealRef.current({}, true)
    }
    if (carryPause) {
      const s = sl[currentIndex]
      const blks = s?.blocks ?? []
      const keys: string[] = []
      const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
      if (!worksheetId && curriculumId && worksheetAnswerSegmentCount(curriculumSlideTitleTypingText(currentIndex, s?.title ?? '', numberedTitle)) > 0) {
        keys.push(curriculumSlideTitleRevealKey(currentIndex))
      }
      keys.push(...typableSolutionBlockIndices(blks, answerRevealJumpOpts).map((bi) => `${currentIndex}-${bi}`))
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
    if (blockNavRef.current) blockNavRef.current = false
    else setActiveBlockIndex(0)
    // Chỉ chạy khi đổi slide / đổi phiên: `slides` lấy từ closure render này (không liệt kê trong deps để tránh reset khi chỉ sửa nội dung).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- slides chỉ cần đúng khi currentIndex/worksheetId/curriculumId đổi
  }, [currentIndex, worksheetId, curriculumId])


  commitRevealRef.current = (next, react) => {
    const index = currentIndexRef.current
    const slide = slidesRef.current[index]
    const opts = {
      worksheetPresentation: !!worksheetId,
      hasCurriculumSegmentTyping: !!curriculumId,
      numberedTitle: !worksheetId && studentCurriculumRemoteMode === 'markdown-all',
      typingEnabled: answerTypingEnabledRef.current,
      typingPaused: answerTypingPausedRef.current,
      answerVisibility: answerVisibilityRef.current,
      activeBlockIndex: worksheetId ? undefined : activeBlockIndexRef.current,
    }
    const healed = healSequentialReveal(next, slide, index, opts)
    answerRevealProgressRef.current = healed
    typingPhaseRef.current = typingCursorPhase(slide, index, healed, opts)
    typingRevealBus.publish(healed, typingPhaseRef.current)
    if (react) setAnswerRevealProgress(healed)
  }

  useEffect(() => {
    if (answerRevealProgress === answerRevealProgressRef.current) return
    commitRevealRef.current(answerRevealProgress, false)
  }, [answerRevealProgress])

  /** Giáo trình: gõ theo khung hình, chỉ vẽ ô chữ đang gõ. Phiếu giữ nhịp cũ. */
  useEffect(() => {
    if (worksheetId || !curriculumId) return
    let raf = 0
    let acc = 0
    let last = performance.now()
    let lastBeat = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden) {
        last = now
        acc = 0
        return
      }
      const speed = Math.max(15, answerTypingSpeedMsRef.current)
      acc += now - last
      last = now
      let budget = 0
      while (acc >= speed && budget < 2) {
        acc -= speed
        budget += 1
      }
      if (acc > speed * 2) acc = speed * 2
      const index = currentIndexRef.current
      const slide = slidesRef.current[index]
      if (!slide || budget === 0) return
      const opts = {
        worksheetPresentation: false as const,
        hasCurriculumSegmentTyping: true,
        numberedTitle: studentCurriculumRemoteMode === 'markdown-all',
        typingEnabled: answerTypingEnabledRef.current,
        typingPaused: answerTypingPausedRef.current,
        answerVisibility: answerVisibilityRef.current,
        activeBlockIndex: activeBlockIndexRef.current,
      }
      const beforePhase = typingPhaseRef.current
      const aim = typingDriverRef.current ? null : typingAimRef.current
      const next = runTypingClockTick(answerRevealProgressRef.current, aim, slide, index, opts, budget)
      if (next !== answerRevealProgressRef.current) {
        commitRevealRef.current(next, false)
        if (typingPhaseRef.current !== beforePhase) setAnswerRevealProgress(answerRevealProgressRef.current)
      }
      const linked = studentViewOpenedRef.current || !!phoneFollowerIdRef.current || !!phoneSessionIdRef.current
      if (linked && typingDriverRef.current && typingPhaseRef.current && now - lastBeat >= 280) {
        lastBeat = now
        publishSessionCommandRef.current(buildTypingMessage(false))
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [worksheetId, curriculumId, studentCurriculumRemoteMode, buildTypingMessage])

  /** Phiếu bài tập trên cùng trang: giữ nhịp setInterval cũ. */
  useEffect(() => {
    if (!worksheetId) return
    const ms = Math.max(15, answerTypingSpeedMs)
    const id = window.setInterval(() => {
      setAnswerRevealProgress((prev) => {
        const slide = slidesRef.current[currentIndexRef.current]
        if (!slide?.blocks?.length) return prev
        const next = { ...prev }
        const typingOpts = { worksheetPresentation: true, hasCurriculumSegmentTyping: !!curriculumId }
        let targetBi = -1
        for (let bi = 0; bi < slide.blocks.length; bi++) {
          const b = slide.blocks[bi]
          if (!Boolean((b as { isAnswer?: boolean }).isAnswer)) continue
          const key = `${currentIndexRef.current}-${bi}`
          if (answerVisibilityRef.current[key] === false) continue
          if (answerTypingPausedRef.current[key] === true) break
          if (answerTypingEnabledRef.current[key] === false) continue
          const total = blockTypingSegmentCount(b, typingOpts)
          const cur = next[key] ?? 0
          if (cur < total) {
            targetBi = bi
            break
          }
        }
        if (targetBi < 0) return prev
        const tKey = `${currentIndexRef.current}-${targetBi}`
        next[tKey] = (next[tKey] ?? 0) + 1
        return next
      })
    }, ms)
    return () => window.clearInterval(id)
  }, [worksheetId, curriculumId, answerTypingSpeedMs])

  /** Nhịp gõ chạy local trên mọi máy. Mạng chỉ gửi hiệu chỉnh ~280ms và lệnh bấm (tạm dừng / bật tắt). */
  useEffect(() => {
    if (!(worksheetId || curriculumId)) return
    if (!typingDriverRef.current) return
    if (!studentViewOpened && !phoneFollowerId && !phoneSessionId) return
    if (typingHeartbeatTimerRef.current != null) return
    typingHeartbeatTimerRef.current = window.setTimeout(() => {
      typingHeartbeatTimerRef.current = null
      if (!typingDriverRef.current) return
      publishSessionCommand(buildTypingMessage(false))
    }, 280)
  }, [answerRevealProgress, answerTypingEnabled, answerTypingPaused, answerVisibility, answerTypingSpeedMs, currentIndex, worksheetId, curriculumId, studentViewOpened, phoneFollowerId, phoneSessionId, buildTypingMessage, publishSessionCommand])
  useEffect(() => {
    return () => {
      if (typingHeartbeatTimerRef.current != null) {
        window.clearTimeout(typingHeartbeatTimerRef.current)
        typingHeartbeatTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const linked = Boolean(phoneSessionId || phoneFollowerId)
    if (!studentViewOpened && !linked) return
    if (linked && !timerHostRef.current) return
    sendTickToStudent(
      'teacher-timer-sync',
      { type: 'teacher-timer-sync', seconds: teacherTimerSeconds, running: teacherTimerRunning },
      220
    )
  }, [studentViewOpened, phoneSessionId, phoneFollowerId, teacherTimerSeconds, teacherTimerRunning, sendTickToStudent])

  /** Phiếu bài tập: đồng bộ theo thay đổi (debounce nhẹ); giáo trình đã đồng bộ ngay ở effect phía trên. */
  useEffect(() => {
    if (!worksheetId || !studentViewOpened || slides.length === 0) return
    const id = window.setTimeout(() => sendCurriculumDataToStudent(slides, currentIndex), 220)
    return () => window.clearTimeout(id)
  }, [worksheetId, studentViewOpened, slides, currentIndex, sendCurriculumDataToStudent])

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
    const direction = action === 'slide-next' ? 1 : -1
    const list = slidesRef.current
    const beatCounts = list.map((s) => presentationBeatCount(s))
    const fromIndex = currentIndexRef.current
    const fromBlock = activeBlockIndexRef.current
    const stepped = worksheetId
      ? {
          index: direction > 0 ? Math.min(fromIndex + 1, Math.max(0, list.length - 1)) : Math.max(fromIndex - 1, 0),
          blockIndex: 0,
        }
      : stepPresentationBeat(fromIndex, fromBlock, direction, beatCounts)
    if (stepped.index === fromIndex && stepped.blockIndex === fromBlock) return
    if (!worksheetId && stepped.index === fromIndex && stepped.blockIndex > fromBlock) {
      const leaving = presentationBlocks(list[fromIndex])[fromBlock]
      if (leaving) {
        const total = blockTypingSegmentCount(leaving, { worksheetPresentation: false, hasCurriculumSegmentTyping: true })
        const key = `${fromIndex}-${fromBlock}`
        const prev = answerRevealProgressRef.current
        if ((prev[key] ?? 0) < total) commitRevealRef.current({ ...prev, [key]: total }, true)
      }
    }
    slideFollowHoldRef.current = { index: stepped.index, until: Date.now() + 900 }
    claimTypingDriver()
    if (stepped.index !== fromIndex) blockNavRef.current = true
    activeBlockIndexRef.current = stepped.blockIndex
    setActiveBlockIndex(stepped.blockIndex)
    setCurrentIndex(stepped.index)
    publishSessionCommand({ type: 'slide-go', index: stepped.index, blockIndex: stepped.blockIndex })
    if (stepped.index !== fromIndex) {
      sendCurriculumDataToStudent(list, stepped.index)
    } else if (!worksheetId && curriculumId) {
      // Cùng slide, chuyển sang đoạn tiếp theo (vd Quy tắc -> Ví dụ): đẩy ngay trạng thái gõ chính xác sang HS
      publishSessionCommand(buildTypingMessage(true, { reveal: answerRevealProgressRef.current }))
    }
    if (window.opener) {
      window.opener.postMessage(
        { type: 'slide-go', index: stepped.index, blockIndex: stepped.blockIndex },
        window.location.origin
      )
    }
  }, [buildTypingMessage, claimTypingDriver, commitCurrentSlideDraft, curriculumId, publishSessionCommand, sendCurriculumDataToStudent, worksheetId])
  const goExpandedImage = useCallback((direction: -1 | 1) => {
    const list = slidesRef.current
    const from = currentIndexRef.current
    const next = Math.max(0, Math.min(Math.max(0, list.length - 1), from + direction))
    if (next === from) return
    commitCurrentSlideDraft()
    slideFollowHoldRef.current = { index: next, until: Date.now() + 1200 }
    claimTypingDriver()
    blockNavRef.current = true
    activeBlockIndexRef.current = 0
    setTeacherExpandedCellIndex(null)
    setActiveBlockIndex(0)
    setCurrentIndex(next)
    publishSessionCommand({ type: 'slide-go', index: next, blockIndex: 0 })
    sendCurriculumDataToStudent(list, next)
  }, [claimTypingDriver, commitCurrentSlideDraft, publishSessionCommand, sendCurriculumDataToStudent])
  const expandedImageSwipe = useExpandedImageSwipe(
    () => goExpandedImage(-1),
    () => goExpandedImage(1),
  )
  const sendSlideControlRef = useRef(sendSlideControl)
  sendSlideControlRef.current = sendSlideControl

  /** Nhịp «Tự chạy» tính theo thời gian mỗi đoạn. Cửa sổ học sinh đang mở vẫn do giáo viên đẩy, để nút không đứng im. */
  useEffect(() => {
    if (worksheetId || !curriculumId || !remoteAutoPlay || slides.length === 0) return
    let startedAt = Date.now()
    let beatKey = ''
    const id = window.setInterval(() => {
      const index = currentIndexRef.current
      const block = activeBlockIndexRef.current
      const key = `${index}:${block}`
      if (key !== beatKey) {
        beatKey = key
        startedAt = Date.now()
      }
      if (Date.now() - startedAt < remoteAutoPlayIntervalMs) return
      sendSlideControlRef.current('slide-next')
      startedAt = Date.now()
    }, 200)
    return () => window.clearInterval(id)
  }, [worksheetId, curriculumId, remoteAutoPlay, remoteAutoPlayIntervalMs, slides.length])

  const persistSlidesRef = useRef<(s: SlideItem[], curriculumInfographicOverride?: SlideInfographic, opts?: { quiet?: boolean }) => Promise<void>>(async () => {})
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())
  const lastRequestedSaveIdRef = useRef(0)
  useEffect(() => {
    persistSlidesRef.current = async (updatedSlides: SlideItem[], curriculumInfographicOverride?: SlideInfographic, opts?: { quiet?: boolean }) => {
      if (!curriculumId || updatedSlides.length === 0) return
      if (updatedSlides.some((slide) => slide.teacherNotes === 'pending-lesson-slides')) return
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
        assistantImage: s.assistantImage?.imageUrl
          ? {
              summary: String(s.assistantImage.summary ?? ''),
              mermaid: String(s.assistantImage.mermaid ?? ''),
              imageUrl: s.assistantImage.imageUrl,
              generatedAt: String(s.assistantImage.generatedAt ?? ''),
              ...(sanitizeSlideInk(s.assistantImage) ?? {}),
            }
          : undefined,
      }))
      const inf = curriculumInfographicOverride !== undefined ? curriculumInfographicOverride : curriculumInfographicRef.current
      saveQueueRef.current = saveQueueRef.current
        .catch(() => {})
        .then(async () => {
          // Bỏ qua request cũ; luôn ưu tiên snapshot mới nhất.
          if (requestId !== lastRequestedSaveIdRef.current) return
          if (slideMode === 'personal' || slideMode === 'original') {
            const r = await saveUserCustomizedSlides({
              curriculumId,
              slides: payload,
              curriculumInfographic: inf,
              lessonNo: activeLessonNo ?? undefined,
              lessonMode: slideMode === 'original' ? 'original' : 'personal',
            })
            if (r?.error) toast({ title: tr('Lỗi lưu', 'Save error', '保存错误', '保存エラー', '저장 오류'), description: r.error, variant: 'destructive' })
            else if (!opts?.quiet) { toast({ title: tr('Đã lưu', 'Saved', '已保存', '保存しました', '저장됨'), duration: 1500 }) }
          } else if (slideMode === 'shared' || !slideMode) {
            const r = await saveSlidesToCurriculum({
              curriculumId,
              topic: topic || 'Bài giảng',
              subjectId: 'toan',
              gradeLevelId: 'lop-6',
              slides: payload,
              curriculumInfographic: inf,
              lessonNo: activeLessonNo ?? undefined,
            })
            if (r?.error) toast({ title: tr('Lỗi lưu', 'Save error', '保存错误', '保存エラー', '저장 오류'), description: r.error, variant: 'destructive' })
            else if (!opts?.quiet) { toast({ title: tr('Đã lưu', 'Saved', '已保存', '保存しました', '저장됨'), duration: 1500 }) }
          }
        })
      await saveQueueRef.current
    }
  }, [curriculumId, slideMode, topic, toast, tr, activeLessonNo])

  const leftWidePanel = leftPanelMode === 'visual' || leftPanelMode === 'infographic' || leftPanelMode === 'whiteboard'

  const generateCurriculumInfographic = useCallback(async (opts?: { quiet?: boolean; force?: boolean }) => {
    const quiet = opts?.quiet === true
    const forceMedium = quiet || opts?.force === true
    if (!curriculumId || worksheetId) return
    if (slides.length === 0) return
    if (quiet && curriculumInfographicRef.current?.imageUrl) return
    const fullMarkdown = String(fullCurriculumMarkdown || '').trim()
    const lessonText = fullMarkdown || curriculumPlainTextForInfographic(slides, content, topic)
    if (lessonText.trim().length < 40) {
      if (quiet) return
      toast({
        title: tr('Nội dung giáo trình quá ngắn', 'Curriculum content too short', '课程内容太短', 'カリキュラムが短すぎます', '교육과정 내용이 너무 짧음'),
        description: tr('Cần đủ nội dung trên các slide hoặc markdown giáo trình.', 'Add more content on slides or in curriculum markdown.', '请在幻灯片或课程 Markdown 中补充内容。', 'スライドまたはMarkdownに十分な内容を追加してください。', '슬라이드나 교육과정 마크다운에 내용을 더 추가하세요.'),
        variant: 'destructive',
      })
      return
    }
    setInfographicGenerating(true)
    const curriculumInfographicExists = Boolean(curriculumInfographic?.imageUrl)
    const curriculumChargeLabel = forceMedium ? '1' : lessonInfographicCostLabel
    if (!quiet) toast({
      title: tr('Chuẩn bị tạo infographic cả bài', 'Preparing curriculum infographic', '准备创建全课信息图', '全体インフォグラフィック作成準備', '전체 인포그래픽 생성 준비'),
      description: curriculumInfographicExists || topicLesson
        ? tr(
            `Tạo ảnh sẽ tốn ${curriculumChargeLabel} credit.`,
            `Creating the image costs ${curriculumChargeLabel} credits.`,
            `生成图片将消耗 ${curriculumChargeLabel} 积分。`,
            `画像の作成で ${curriculumChargeLabel} クレジットを消費します。`,
            `이미지 생성에 ${curriculumChargeLabel} 크레딧이 필요합니다.`
          )
        : tr(
            'Lần đầu cả bài — miễn phí credit.',
            'First time for this curriculum — no credit charge.',
            '全课首次创建——免积分。',
            '全体の初回—クレジット無料。',
            '전체 첫 생성—크레딧 무료.'
          ),
      duration: 1800,
    })
    try {
      const res = await fetch('/api/curriculum-slide-infographic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          curriculumId,
          subjectId: lessonSubjectId || null,
          topic,
          lessonText,
          outputLocale: getWebLocaleFromCookie(),
          scope: 'curriculum',
          regenerate: Boolean(curriculumInfographic?.imageUrl),
          imageEngine: 'gpt',
          gptQuality: forceMedium ? 'medium' : (infographicGptQuality === 'high' ? 'high' : 'medium'),
        }),
      })
      let data: {
        success?: boolean
        infographic?: SlideInfographic
        error?: string
        creditsCharged?: boolean
      }
      try {
        data = (await res.json()) as typeof data
      } catch {
        throw new Error(
          tr('Phản hồi server không hợp lệ.', 'Invalid server response.', '服务器响应无效。', 'サーバーの応答が無効です。', '서버 응답이 올바르지 않습니다.')
        )
      }
      if (!res.ok || !data.success || !data.infographic) {
        throw new Error(
          data.error ||
            tr('Không tạo được infographic', 'Could not create infographic', '无法创建信息图', 'インフォグラフィックを作成できません', '인포그래픽을 만들 수 없음')
        )
      }
      const inf = data.infographic
      setCurriculumInfographic(inf)
      curriculumInfographicRef.current = inf
      queueMicrotask(() => {
        // Truyền inf vào persist vì ref/state có thể chưa khớp trước lần render sau setState
        void persistSlidesRef.current(slidesRef.current, inf)
        sendCurriculumDataToStudent(slidesRef.current, currentIndex, inf)
      })
      if (data.creditsCharged && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('credits-updated'))
      }
      if (!quiet) toast({
        title: tr('Đã tạo infographic', 'Infographic created', '已创建信息图', 'インフォグラフィックを作成しました', '인포그래픽 생성됨'),
        description: data.creditsCharged
          ? tr(
              `Đã trừ ${curriculumChargeLabel} credit.`,
              `Charged ${curriculumChargeLabel} credits.`,
              `已扣除 ${curriculumChargeLabel} 积分。`,
              `${curriculumChargeLabel} クレジットを消費しました。`,
              `${curriculumChargeLabel} 크레딧이 차감되었습니다.`
            )
          : tr(
              'Lần đầu cả bài — không trừ credit.',
              'First time for this curriculum — no credits charged.',
              '全课首次创建——不扣积分。',
              '全体の初回作成—クレジット消費なし。',
              '전체 첫 생성—크레딧 미차감.'
            ),
        duration: 2000,
      })
    } catch (e) {
      if (!quiet) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: e instanceof Error ? e.message : String(e),
          variant: 'destructive',
        })
      }
    } finally {
      setInfographicGenerating(false)
    }
  }, [curriculumId, worksheetId, slides, fullCurriculumMarkdown, content, topic, currentIndex, curriculumInfographic, lessonInfographicCostLabel, toast, tr, sendCurriculumDataToStudent, infographicGptQuality, topicLesson, lessonSubjectId])

  const generateLessonInfographic = useCallback(async (opts?: { quiet?: boolean; force?: boolean }) => {
    const quiet = opts?.quiet === true
    const forceMedium = quiet || opts?.force === true
    if (!curriculumId || worksheetId) return
    if (quiet && lessonInfographic?.imageUrl) return
    if (!activeLessonNo || activeLessonNo <= 0) {
      toast({
        title: tr('Chưa chọn tiết', 'No lesson selected', '尚未选择课时', '授業が未選択です', '차시가 선택되지 않았습니다'),
        description: tr(
          'Vui lòng mở theo từng tiết trước khi tạo infographic theo tiết.',
          'Please open a specific lesson before generating lesson infographic.',
          '请先打开具体课时，再生成该课时信息图。',
          '授業単位で開いてから、その授業のインフォグラフィックを作成してください。',
          '차시를 먼저 연 뒤 해당 차시 인포그래픽을 생성해 주세요.'
        ),
        variant: 'destructive',
      })
      return
    }
    const lessonText = String(content || curriculumPlainTextForInfographic(slides, content, topic)).trim()
    if (lessonText.length < 40) {
      if (quiet) return
      toast({
        title: tr('Nội dung tiết quá ngắn', 'Lesson content too short', '课时内容太短', '授業内容が短すぎます', '차시 내용이 너무 짧음'),
        description: tr(
          'Cần đủ nội dung ở tiết hiện tại để tạo infographic.',
          'Add more lesson content before generating infographic.',
          '请先补充当前课时内容再生成信息图。',
          '先に現在の授業内容を補足してから作成してください。',
          '현재 차시 내용을 보강한 뒤 생성해 주세요.'
        ),
        variant: 'destructive',
      })
      return
    }
    const lessonInfographicExists = Boolean(lessonInfographic?.imageUrl)
    const lessonChargeLabel = forceMedium ? '1' : lessonInfographicCostLabel
    if (!quiet) toast({
      title: tr('Chuẩn bị tạo infographic tiết', 'Preparing lesson infographic', '准备创建课时信息图', '授業インフォグラフィック作成準備', '차시 인포그래픽 생성 준비'),
      description: lessonInfographicExists || topicLesson
        ? tr(
            `Tạo ảnh sẽ tốn ${lessonChargeLabel} credit.`,
            `Creating the image costs ${lessonChargeLabel} credits.`,
            `生成图片将消耗 ${lessonChargeLabel} 积分。`,
            `画像の作成で ${lessonChargeLabel} クレジットを消費します。`,
            `이미지 생성에 ${lessonChargeLabel} 크레딧이 필요합니다.`
          )
        : tr(
            'Lần đầu trong tiết này — miễn phí credit.',
            'First time for this lesson — no credit charge.',
            '本课时首次创建——免积分。',
            'この授業の初回—クレジット無料。',
            '이 차시 첫 생성—크레딧 무료.'
          ),
      duration: 1800,
    })
    setLessonInfographicGenerating(true)
    try {
      const res = await fetch('/api/curriculum-slide-infographic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          curriculumId,
          subjectId: lessonSubjectId || null,
          topic: isEnglishLessonSubject
            ? `${topic || 'English Curriculum'} - Lesson ${activeLessonNo}`
            : `${topic || tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '커리큘럼')} - ${tr('Tiết', 'Lesson', '课时', '授業', '차시')} ${activeLessonNo}`,
          lessonText,
          outputLocale: getWebLocaleFromCookie(),
          scope: 'lesson',
          lessonNo: activeLessonNo,
          regenerate: lessonInfographicExists,
          imageEngine: 'gpt',
          gptQuality: forceMedium ? 'medium' : (infographicGptQuality === 'high' ? 'high' : 'medium'),
        }),
      })
      let data: {
        success?: boolean
        infographic?: SlideInfographic
        error?: string
        creditsCharged?: boolean
      }
      try {
        data = (await res.json()) as typeof data
      } catch {
        throw new Error(
          tr('Phản hồi server không hợp lệ.', 'Invalid server response.', '服务器响应无效。', 'サーバーの応答が無効です。', '서버 응답이 올바르지 않습니다.')
        )
      }
      if (!res.ok || !data.success || !data.infographic) {
        throw new Error(
          data.error ||
            tr('Không tạo được infographic theo tiết', 'Could not create lesson infographic', '无法创建课时信息图', '授業インフォグラフィックを作成できません', '차시 인포그래픽을 만들 수 없음')
        )
      }
      const inf = data.infographic
      const lessonMode: 'shared' | 'original' | 'personal' =
        slideMode === 'original'
          ? 'original'
          : slideMode === 'personal'
            ? (personalViewSubMode === 'original' ? 'original' : 'personal')
            : 'shared'
      const saved = await saveCurriculumLessonInfographicAction(curriculumId, lessonMode, activeLessonNo, inf)
      if (!saved?.success) {
        throw new Error(
          saved?.error ||
            tr('Không lưu được infographic theo tiết', 'Could not save lesson infographic', '无法保存课时信息图', '授業インフォグラフィックを保存できません', '차시 인포그래픽 저장 실패')
        )
      }
      setLessonInfographic(inf)
      sendCurriculumDataToStudent(slidesRef.current, currentIndex, inf)
      if (data.creditsCharged && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('credits-updated'))
      }
      if (!quiet) toast({
        title: tr('Đã tạo infographic theo tiết', 'Lesson infographic created', '已创建课时信息图', '授業インフォグラフィックを作成しました', '차시 인포그래픽 생성됨'),
        description: data.creditsCharged
          ? tr(
              `Đã trừ ${lessonChargeLabel} credit.`,
              `Charged ${lessonChargeLabel} credits.`,
              `已扣除 ${lessonChargeLabel} 积分。`,
              `${lessonChargeLabel} クレジットを消費しました。`,
              `${lessonChargeLabel} 크레딧이 차감되었습니다.`
            )
          : tr(
              'Lần đầu trong tiết này — không trừ credit.',
              'First time for this lesson — no credits charged.',
              '本课时首次创建——不扣积分。',
              'この授業の初回—クレジット消費なし。',
              '이 차시 첫 생성—크레딧 미차감.'
            ),
        duration: 2000,
      })
    } catch (e) {
      if (!quiet) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: e instanceof Error ? e.message : String(e),
          variant: 'destructive',
        })
      }
    } finally {
      setLessonInfographicGenerating(false)
    }
  }, [curriculumId, worksheetId, activeLessonNo, content, slides, topic, tr, toast, lessonInfographicCostLabel, slideMode, personalViewSubMode, sendCurriculumDataToStudent, currentIndex, infographicGptQuality, topicLesson, lessonSubjectId, isEnglishLessonSubject])

  const infographicCostSuffix = useCallback(
    (hasExisting: boolean, costLabel: string) =>
      topicLesson || hasExisting
        ? `(${costLabel} ${tr('credit', 'credits', '积分', 'クレジット', '크레딧')})`
        : tr('(lần đầu — miễn phí)', '(first time — free)', '(首次免费)', '(初回無料)', '(첫 생성 무료)'),
    [tr, topicLesson]
  )

  const infographicActionText = useCallback((kind: 'lesson' | 'curriculum', hasImage: boolean, cost: string) => {
    const suffix = infographicCostSuffix(hasImage, cost)
    if (kind === 'lesson') {
      return tr(
        `${hasImage ? 'Tạo lại' : 'Tạo'} infographic tiết này ${suffix}`,
        `${hasImage ? 'Regenerate' : 'Create'} lesson infographic ${suffix}`,
        `${hasImage ? '重新生成' : '创建'}本课时信息图 ${suffix}`,
        `この授業の情報図を${hasImage ? '再生成' : '作成'} ${suffix}`,
        `이 차시 인포그래픽 ${hasImage ? '다시 만들기' : '만들기'} ${suffix}`
      )
    }
    return tr(
      `${hasImage ? 'Tạo lại' : 'Tạo'} infographic cả bài ${suffix}`,
      `${hasImage ? 'Regenerate' : 'Create'} curriculum infographic ${suffix}`,
      `${hasImage ? '重新生成' : '创建'}全课信息图 ${suffix}`,
      `全体情報図を${hasImage ? '再生成' : '作成'} ${suffix}`,
      `전체 인포그래픽 ${hasImage ? '다시 만들기' : '만들기'} ${suffix}`
    )
  }, [tr, infographicCostSuffix])
  const confirmInfographicAction = useCallback((kind: 'lesson' | 'curriculum', isRegenerate: boolean): boolean => {
    const msg = kind === 'lesson'
      ? isRegenerate
        ? tr(
            'Ảnh infographic theo tiết đã tồn tại. Bạn có chắc muốn tạo lại không?',
            'Lesson infographic already exists. Are you sure you want to regenerate it?',
            '该课时信息图已存在。确定要重新生成吗？',
            'この授業のインフォグラフィックは既に存在します。再生成しますか？',
            '이 차시 인포그래픽이 이미 있습니다. 다시 생성하시겠습니까?'
          )
        : tr(
            'Bạn có chắc muốn tạo infographic cho tiết này không?',
            'Are you sure you want to create infographic for this lesson?',
            '确定要为本课时创建信息图吗？',
            'この授業のインフォグラフィックを作成しますか？',
            '이 차시 인포그래픽을 생성하시겠습니까?'
          )
      : isRegenerate
        ? tr(
            'Ảnh infographic cả bài đã tồn tại. Bạn có chắc muốn tạo lại không?',
            'Curriculum infographic already exists. Are you sure you want to regenerate it?',
            '整课信息图已存在。确定要重新生成吗？',
            '全体インフォグラフィックは既に存在します。再生成しますか？',
            '전체 인포그래픽이 이미 있습니다. 다시 생성하시겠습니까?'
          )
        : tr(
            'Bạn có chắc muốn tạo infographic cả bài không?',
            'Are you sure you want to create curriculum infographic?',
            '确定要创建整课信息图吗？',
            '全体インフォグラフィックを作成しますか？',
            '전체 인포그래픽을 생성하시겠습니까?'
          )
    if (typeof window === 'undefined') return true
    return window.confirm(msg)
  }, [tr])
  const handleGenerateLessonInfographic = useCallback(() => {
    if (!confirmInfographicAction('lesson', hasLessonInfographic)) return
    void generateLessonInfographic()
  }, [hasLessonInfographic, confirmInfographicAction, generateLessonInfographic])
  const handleGenerateCurriculumInfographic = useCallback(() => {
    if (!confirmInfographicAction('curriculum', hasCurriculumInfographic)) return
    void generateCurriculumInfographic()
  }, [hasCurriculumInfographic, confirmInfographicAction, generateCurriculumInfographic])
  const generateSlideAssistant = useCallback(async (opts?: { index?: number; quiet?: boolean; reveal?: boolean; force?: boolean }): Promise<boolean> => {
    const quiet = opts?.quiet === true
    const reveal = opts?.reveal === true
    const forceMedium = quiet || opts?.force === true
    if (!curriculumId || worksheetId) return false
    const slideIndex = typeof opts?.index === 'number' ? opts.index : currentIndexRef.current
    const slide = slidesRef.current[slideIndex]
    if (!slide) return false
    if (slide.teacherNotes === 'pending-lesson-slides') return false
    const existed = Boolean(slide.assistantImage?.imageUrl)
    if (quiet && existed && opts?.force !== true) return true
    const inflightKey = `${curriculumId}:${slideIndex}`
    if (slideImageInflight.has(inflightKey)) return false
    const lessonText = slidePlainTextForInfographic(slide).trim()
    if (lessonText.length < 40) {
      if (quiet) return false
      toast({
        title: tr('Slide còn quá ngắn', 'This slide is too short', '这张幻灯片太短', 'このスライドは短すぎます', '이 슬라이드가 너무 짧습니다'),
        description: tr(
          'Cần một quy tắc và một ví dụ trước khi vẽ ảnh slide.',
          'Add a rule and an example before drawing the slide image.',
          '请先写一条规则和一个例子，再生成幻灯片图。',
          'ルールと例を入れてからスライド画像を作成してください。',
          '규칙과 예시를 넣은 뒤 슬라이드 이미지를 만드세요.'
        ),
        variant: 'destructive',
      })
      return false
    }
    if (!quiet) setSlideAssistantGenerating(true)
    if (!quiet) toast({
      title: tr('Chuẩn bị tạo ảnh slide', 'Preparing slide image', '准备创建幻灯片图', 'スライド画像を作成します', '슬라이드 이미지 생성 준비'),
      description: existed || topicLesson
        ? tr(
            `Tạo ảnh sẽ tốn ${lessonInfographicCostLabel} credit.`,
            `Creating the image costs ${lessonInfographicCostLabel} credits.`,
            `生成图片将消耗 ${lessonInfographicCostLabel} 积分。`,
            `画像の作成で ${lessonInfographicCostLabel} クレジットを消費します。`,
            `이미지 생성에 ${lessonInfographicCostLabel} 크레딧이 필요합니다.`
          )
        : tr(
            'Lần đầu của slide này — miễn phí credit.',
            'First image for this slide — no credit charge.',
            '本幻灯片首次创建——免积分。',
            'このスライドの初回—クレジット無料。',
            '이 슬라이드 첫 생성—크레딧 무료.'
          ),
      duration: 1800,
    })
    slideImageInflight.add(inflightKey)
    try {
      const res = await fetch('/api/curriculum-slide-infographic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          curriculumId,
          subjectId: lessonSubjectId || null,
          topic: slide.title || tr('Slide', 'Slide', '幻灯片', 'スライド', '슬라이드'),
          lessonText,
          outputLocale: getWebLocaleFromCookie(),
          scope: 'slide',
          lessonNo: activeLessonNo && activeLessonNo > 0 ? activeLessonNo : 1,
          slideIndex,
          regenerate: existed,
          imageEngine: 'gpt',
          gptQuality: forceMedium ? 'medium' : (infographicGptQuality === 'high' ? 'high' : 'medium'),
        }),
      })
      let data: { success?: boolean; infographic?: SlideInfographic; error?: string; creditsCharged?: boolean }
      try {
        data = (await res.json()) as typeof data
      } catch {
        throw new Error(tr('Phản hồi server không hợp lệ.', 'Invalid server response.', '服务器响应无效。', 'サーバーの応答が無効です。', '서버 응답이 올바르지 않습니다.'))
      }
      if (!res.ok || !data.success || !data.infographic?.imageUrl) {
        throw new Error(data.error || tr('Không tạo được ảnh slide', 'Could not create the slide image', '无法创建幻灯片图', 'スライド画像を作成できません', '슬라이드 이미지를 만들 수 없음'))
      }
      const inf = data.infographic
      const next = slidesRef.current.map((s, i) => (i === slideIndex ? { ...s, assistantImage: inf } : s))
      slidesRef.current = next
      setSlides(next)
      const viewing = currentIndexRef.current
      const focus = chainImageSlideIndexRef.current
      if ((reveal || !quiet) && (slideIndex === viewing || slideIndex === focus)) {
        manualInfographicPinRef.current = null
        setInfographicSourceView('slide')
        setLeftPanelMode((mode) => (mode === 'whiteboard' ? 'visual' : mode))
      }
      queueMicrotask(() => {
        void persistSlidesRef.current(next)
        const showAt = chainImageSlideIndexRef.current
        sendCurriculumDataToStudent(next, viewing, next[showAt]?.assistantImage)
      })
      if (data.creditsCharged && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('credits-updated'))
      }
      if (!quiet) toast({
        title: tr('Đã tạo ảnh slide', 'Slide image created', '已创建幻灯片图', 'スライド画像を作成しました', '슬라이드 이미지 생성됨'),
        description: data.creditsCharged
          ? tr(
              `Đã trừ ${lessonInfographicCostLabel} credit.`,
              `Charged ${lessonInfographicCostLabel} credits.`,
              `已扣除 ${lessonInfographicCostLabel} 积分。`,
              `${lessonInfographicCostLabel} クレジットを消費しました。`,
              `${lessonInfographicCostLabel} 크레딧이 차감되었습니다.`
            )
          : tr(
              'Lần đầu của slide này — không trừ credit.',
              'First image for this slide — no credits charged.',
              '本幻灯片首次创建——不扣积分。',
              'このスライドの初回—クレジット消費なし。',
              '이 슬라이드 첫 생성—크레딧 미차감.'
            ),
        duration: 2000,
      })
      return true
    } catch (e) {
      if (!quiet) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: e instanceof Error ? e.message : String(e),
          variant: 'destructive',
        })
      }
      return false
    } finally {
      slideImageInflight.delete(inflightKey)
      if (!quiet) setSlideAssistantGenerating(false)
    }
  }, [curriculumId, worksheetId, activeLessonNo, tr, toast, lessonInfographicCostLabel, sendCurriculumDataToStudent, infographicGptQuality, topicLesson, lessonSubjectId])
  const handleSwitchInfographicSource = useCallback((target: InfographicSourceView) => {
    const panel = 'visual' as const
    if (leftPanelMode !== 'visual') setLeftPanelMode(panel)
    manualInfographicPinRef.current = target === 'slide' ? null : chainImageSlideIndex
    setInfographicSourceView(target)
    const targetInfographic =
      target === 'visual'
        ? priorityVisualInfographic
        : target === 'slide'
          ? slides[currentIndex]?.assistantImage
          : target === 'curriculum'
            ? curriculumInfographic
            : lessonInfographic
    publishSessionCommand({
      type: 'student-curriculum-left-pane',
      pane: target === 'visual' ? 'visual' : 'infographic',
      panel,
      source: target,
    })
    if (!worksheetId) {
      sendCurriculumDataToStudent(
        slides,
        currentIndex,
        targetInfographic
      )
    }
    if (target === 'visual' || target === 'slide') return
    if (!curriculumId || !activeLessonNo || activeLessonNo <= 0) return
    if (slideMode !== 'personal') return
    void (async () => {
      // Bản riêng: infographic "cả bài" nằm ở user_customized_slides (mode personal), không phải worksheet_slides (shared).
      const cached = await getCurriculumSlidesByLessonCachedAction(curriculumId, 'personal', activeLessonNo)
      if (!cached?.success) return
      if (target === 'curriculum') {
        const ci =
          typeof (cached as { curriculumInfographic?: unknown }).curriculumInfographic === 'object'
            ? ((cached as { curriculumInfographic?: SlideInfographic }).curriculumInfographic ?? undefined)
            : undefined
        if (ci?.imageUrl) setCurriculumInfographic(ci)
      } else {
        const lessonInf =
          typeof (cached as { lessonInfographic?: unknown }).lessonInfographic === 'object'
            ? ((cached as { lessonInfographic?: SlideInfographic }).lessonInfographic ?? undefined)
            : undefined
        if (lessonInf?.imageUrl) setLessonInfographic(lessonInf)
      }
    })()
  }, [
    worksheetId,
    publishSessionCommand,
    sendCurriculumDataToStudent,
    slides,
    currentIndex,
    chainImageSlideIndex,
    priorityVisualInfographic,
    curriculumInfographic,
    lessonInfographic,
    curriculumId,
    activeLessonNo,
    slideMode,
    leftPanelMode,
  ])
  const handleSlideAssistantClick = useCallback(() => {
    if (slideAssistantGenerating || !curriculumId || worksheetId) return
    const slide = slides[currentIndex]
    if (!slide) return
    const existing = Boolean(slide.assistantImage?.imageUrl)
    const showingSlideImage = leftPanelMode !== 'whiteboard' && infographicSourceView === 'slide'
    if (existing && !showingSlideImage) {
      handleSwitchInfographicSource('slide')
      return
    }
    const msg = existing
      ? tr(
          'Ảnh trợ giảng của slide này đã có. Bạn có chắc muốn tạo lại không?',
          'This slide already has a teaching image. Regenerate it?',
          '这张幻灯片已有助教图。确定要重新生成吗？',
          'このスライドの補助画像は既にあります。再生成しますか？',
          '이 슬라이드 도우미 이미지가 이미 있습니다. 다시 만들까요?'
        )
      : tr(
          'Bạn có chắc muốn tạo ảnh trợ giảng cho slide này không?',
          'Create a teaching image for this slide?',
          '确定要为这张幻灯片创建助教图吗？',
          'このスライドの補助画像を作成しますか？',
          '이 슬라이드의 도우미 이미지를 만들까요?'
        )
    if (typeof window !== 'undefined' && !window.confirm(msg)) return
    void generateSlideAssistant()
  }, [slideAssistantGenerating, curriculumId, worksheetId, slides, currentIndex, infographicSourceView, leftPanelMode, handleSwitchInfographicSource, tr, generateSlideAssistant])
  const handleRegenerateCurrentSlideImage = useCallback(() => {
    if (slideAssistantGenerating || !curriculumId || worksheetId) return
    const slide = slides[currentIndex]
    if (!slide) return
    const existing = Boolean(slide.assistantImage?.imageUrl)
    const msg = existing
      ? tr(
          'Tạo lại ảnh slide này bằng NanoAI 2M (1 credit)?',
          'Regenerate this slide image with NanoAI 2M (1 credit)?',
          '用 NanoAI 2M 重新生成这张幻灯片图（1 积分）？',
          'このスライド画像を NanoAI 2M で再作成しますか（1クレジット）？',
          '이 슬라이드 이미지를 NanoAI 2M으로 다시 만들까요 (1크레딧)?'
        )
      : tr(
          'Tạo ảnh slide này bằng NanoAI 2M. Lần đầu của slide sách giáo khoa không trừ credit.',
          'Create this slide image with NanoAI 2M. The first image of a textbook slide is free.',
          '用 NanoAI 2M 创建这张幻灯片图。教科书幻灯片首次免费。',
          'このスライド画像を NanoAI 2M で作成します。教科書スライドの初回は無料です。',
          '이 슬라이드 이미지를 NanoAI 2M으로 만듭니다. 교과서 슬라이드 첫 생성은 무료입니다.'
        )
    if (typeof window !== 'undefined' && !window.confirm(msg)) return
    void generateSlideAssistant({ index: currentIndex, reveal: true, force: true })
  }, [slideAssistantGenerating, curriculumId, worksheetId, slides, currentIndex, tr, generateSlideAssistant])
  const handleBarLessonInfographic = useCallback(() => {
    if (lessonInfographicGenerating || !activeLessonNo || !curriculumId) return
    const msg = hasLessonInfographic
      ? tr(
          'Tạo lại ảnh tiết này bằng NanoAI 2M (1 credit)?',
          'Regenerate this lesson image with NanoAI 2M (1 credit)?',
          '用 NanoAI 2M 重新生成这张课时图（1 积分）？',
          'この授業画像を NanoAI 2M で再作成しますか（1クレジット）？',
          '이 차시 이미지를 NanoAI 2M으로 다시 만들까요 (1크레딧)?'
        )
      : tr(
          'Tạo ảnh tiết này bằng NanoAI 2M. Lần đầu của tiết sách giáo khoa không trừ credit.',
          'Create this lesson image with NanoAI 2M. The first image of a textbook lesson is free.',
          '用 NanoAI 2M 创建这张课时图。教科书课时首次免费。',
          'この授業画像を NanoAI 2M で作成します。教科書の授業の初回は無料です。',
          '이 차시 이미지를 NanoAI 2M으로 만듭니다. 교과서 차시 첫 생성은 무료입니다.'
        )
    if (typeof window !== 'undefined' && !window.confirm(msg)) return
    void generateLessonInfographic({ force: true })
  }, [lessonInfographicGenerating, activeLessonNo, curriculumId, hasLessonInfographic, tr, generateLessonInfographic])
  const handleBarCurriculumInfographic = useCallback(() => {
    if (infographicGenerating || !curriculumId) return
    const msg = hasCurriculumInfographic
      ? tr(
          'Tạo lại ảnh cả bài bằng NanoAI 2M (1 credit)?',
          'Regenerate the curriculum image with NanoAI 2M (1 credit)?',
          '用 NanoAI 2M 重新生成整课图（1 积分）？',
          '全体画像を NanoAI 2M で再作成しますか（1クレジット）？',
          '전체 이미지를 NanoAI 2M으로 다시 만들까요 (1크레딧)?'
        )
      : tr(
          'Tạo ảnh cả bài bằng NanoAI 2M. Lần đầu của bài sách giáo khoa không trừ credit.',
          'Create the curriculum image with NanoAI 2M. The first image of a textbook curriculum is free.',
          '用 NanoAI 2M 创建整课图。教科书整课首次免费。',
          '全体画像を NanoAI 2M で作成します。教科書の初回は無料です。',
          '전체 이미지를 NanoAI 2M으로 만듭니다. 교과서 첫 생성은 무료입니다.'
        )
    if (typeof window !== 'undefined' && !window.confirm(msg)) return
    void generateCurriculumInfographic({ force: true })
  }, [infographicGenerating, curriculumId, hasCurriculumInfographic, tr, generateCurriculumInfographic])

  const generateSlideAssistantRef = useRef(generateSlideAssistant)
  const generateLessonInfographicRef = useRef(generateLessonInfographic)
  const generateCurriculumInfographicRef = useRef(generateCurriculumInfographic)
  generateSlideAssistantRef.current = generateSlideAssistant
  generateLessonInfographicRef.current = generateLessonInfographic
  generateCurriculumInfographicRef.current = generateCurriculumInfographic
  const curriculumLessonCountRef = useRef(curriculumLessonCount)
  curriculumLessonCountRef.current = curriculumLessonCount
  const lessonSlidesPending = slides.some((slide) => slide.teacherNotes === 'pending-lesson-slides')
  useEffect(() => {
    if (worksheetId || !curriculumId || slides.length === 0 || lessonSlidesPending) return
    const key = `${curriculumId}:${activeLessonNo ?? 0}:${slides.length}:ready`
    if (backgroundInfographicJobs.has(key)) return
    backgroundInfographicJobs.add(key)
    const lessonNo = activeLessonNo
    void (async () => {
      const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))
      if (lessonNo && lessonNo > 0) {
        const mode = slideModeRef.current === 'personal' || slideModeRef.current === 'original' || slideModeRef.current === 'shared'
          ? slideModeRef.current
          : 'shared'
        const saved = await readLessonAssistantImagesAction(curriculumId, mode, lessonNo)
        if (saved && 'success' in saved && saved.success && Array.isArray(saved.images)) {
          const withSaved = slidesRef.current.map((slide, index) => {
            const incoming = saved.images[index]
            if (!incoming?.imageUrl || String(slide.assistantImage?.imageUrl ?? '').trim()) return slide
            return { ...slide, assistantImage: incoming }
          })
          slidesRef.current = withSaved
          setSlides(withSaved)
        }
      }
      if (studioSampleModeRef.current) return
      const paintSlide = async (index: number, reveal: boolean) => {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          if (String(slidesRef.current[index]?.assistantImage?.imageUrl ?? '')) return
          const ok = await generateSlideAssistantRef.current({ index, quiet: true, reveal })
          if (ok || String(slidesRef.current[index]?.assistantImage?.imageUrl ?? '')) return
          if (attempt < 2) await pause(1500 * (attempt + 1))
        }
      }
      await Promise.resolve()
      const first = Math.max(0, Math.min(currentIndexRef.current, Math.max(0, slidesRef.current.length - 1)))
      try {
        await paintSlide(first, true)
        let lessonCount = curriculumLessonCountRef.current
        for (let wait = 0; wait < 8 && lessonCount == null; wait += 1) {
          await pause(500)
          lessonCount = curriculumLessonCountRef.current
        }
        if (lessonCount !== 1 && lessonNo && lessonNo > 0) {
          await generateLessonInfographicRef.current({ quiet: true })
        }
        await generateCurriculumInfographicRef.current({ quiet: true })
        const total = slidesRef.current.length
        for (let i = 0; i < total; i += 1) {
          if (i === first) continue
          await paintSlide(i, false)
        }
      } catch {
        backgroundInfographicJobs.delete(key)
      }
    })()
  }, [worksheetId, curriculumId, activeLessonNo, slides.length, lessonSlidesPending])

  useEffect(() => {
    if (worksheetId || !curriculumId || slides.length === 0 || lessonSlidesPending) return
    const lessonNo = activeLessonNo && activeLessonNo > 0 ? activeLessonNo : 0
    if (!lessonNo) return
    let cancel = false
    const pull = () => {
      const missing = slidesRef.current.some(
        (slide) => slide.teacherNotes !== 'pending-lesson-slides' && !String(slide.assistantImage?.imageUrl ?? '').trim()
      )
      if (!missing) return
      void readLessonAssistantImagesAction(curriculumId, 'shared', lessonNo).then((saved) => {
        if (cancel || !saved || !('success' in saved) || !saved.success || !Array.isArray(saved.images)) return
        const current = slidesRef.current
        let changed = false
        const next = current.map((slide, index) => {
          const incoming = saved.images[index]
          if (!incoming?.imageUrl || String(slide.assistantImage?.imageUrl ?? '').trim()) return slide
          changed = true
          return { ...slide, assistantImage: incoming }
        })
        if (!changed) return
        slidesRef.current = next
        setSlides(next)
      })
    }
    pull()
    const timer = window.setInterval(pull, 8000)
    return () => {
      cancel = true
      window.clearInterval(timer)
    }
  }, [worksheetId, curriculumId, activeLessonNo, slides.length, lessonSlidesPending])

  const openTeacherWhiteboard = useCallback(() => {
    setLeftPanelMode('whiteboard')
    const wb = whiteboardStateRef.current
    publishSessionCommand({ type: 'student-curriculum-left-pane', pane: 'whiteboard' })
    publishSessionCommand({
      type: 'whiteboard-sync',
      ...serializeWhiteboardSnapshot(wb),
    })
  }, [publishSessionCommand])

  const broadcastWhiteboard = useCallback((msg: Record<string, unknown>) => {
    publishSessionCommand(msg)
  }, [publishSessionCommand])
  const claimFigureSim = useCallback(() => {
    figureSimHostRef.current = true
    setFigureSimHost(true)
  }, [])
  const publishFigureSim = useCallback((sim: number) => {
    if (!figureSimHostRef.current) return
    publishSessionCommand({ type: 'whiteboard-sim', sim })
  }, [publishSessionCommand])

  const teacherBroadcastMessageHandlerRef = useRef<(event: MessageEvent, channel: BroadcastChannel) => void>(() => {})
  teacherBroadcastMessageHandlerRef.current = (event: MessageEvent, channel: BroadcastChannel) => {
    if (event.data?.type === 'student-viewer-ready') {
      setStudentViewerReady(true)
      flushPendingProjectorRef.current(studentViewWindowRef.current)
      sendToStudentViewRef.current({
        type: 'infographic-draw-sync',
        strokesBySlide: infographicDrawStrokesRef.current,
      })
      if (!worksheetId && leftPanelMode === 'whiteboard') {
        deliverStudentWindow({ type: 'student-curriculum-left-pane', pane: 'whiteboard' })
      }
      deliverStudentWindow({
        type: 'whiteboard-sync',
        ...serializeWhiteboardSnapshot(whiteboardStateRef.current),
      })
      if (whiteboardFullscreenOpenRef.current) {
        deliverStudentWindow({ type: 'whiteboard-fullscreen-open' })
      } else if (curriculumFullscreenOpenRef.current) {
        const scroller = findVisibleCurriculumFsScroller()
        deliverStudentWindow({
          type: 'curriculum-fullscreen-open',
          ...curriculumFsPayloadRef.current,
          ...(scroller ? { scroll: readCurriculumFullscreenScroll(scroller) } : {}),
        })
      }
      return
    }
    if (event.data?.fromStudent === true && typeof event.data?.type === 'string' && event.data.type.startsWith('infographic-draw-')) {
      window.postMessage(event.data, window.location.origin)
      return
    }
    if (event.data?.type === 'presentation-full-slide' && typeof event.data.full === 'boolean') {
      if (event.data.full === fullSlideRef.current) return
      fullSlideRef.current = event.data.full
      setFullSlide(event.data.full)
      publishSessionCommandRef.current({ type: 'presentation-full-slide', full: event.data.full })
      return
    }
    if (event.data?.type === 'set-auto-play' && typeof event.data?.value === 'boolean') {
      setRemoteAutoPlay(event.data.value)
      return
    }
    if (event.data?.type === 'set-auto-play-interval' && typeof event.data?.ms === 'number' && event.data.ms >= 1000) {
      setRemoteAutoPlayIntervalMs(event.data.ms)
      return
    }
    if (event.data?.type !== 'request-curriculum') return
    if (event.source && event.source !== window) {
      studentViewWindowRef.current = event.source as Window
      setStudentViewOpened(true)
    }
    const compactedSlides = compactSlidesForStudentWire(slides, currentIndex)
    const wireContent = compactedSlides.length > 0 ? '' : content
    channel.postMessage({
      type: 'curriculum-data',
      wireId: `${typingClientIdRef.current}:${syncSeqRef.current++}`,
      __syncSeq: syncSeqRef.current++,
      fullSlide: fullSlideRef.current,
      content: wireContent,
      topic,
      currentIndex,
      blockIndex: activeBlockIndexRef.current,
      curriculumId: curriculumId ?? null,
      subjectId: lessonSubjectId || null,
      teacherGender: teacherVoiceGenderRef.current,
      englishAssistEnabled: bilingualModeRef.current || hasNativeBilingualRef.current,
      gradeLevelId: lessonGradeLevelId || null,
      slideMode: slideMode ?? null,
      personalViewSubMode,
      hasOriginalSlides,
      slides: compactedSlides.map((s, i) => toStudentSlidePayload(s, i)),
      slideGalleryUrls: slides.map((item) => expandedSlideGalleryUrl(
        item,
        infographicSourceView,
        lessonInfographic?.imageUrl,
        curriculumInfographic?.imageUrl,
        activeVisualInfographic,
      )),
      worksheetId: !!worksheetId,
      ...(!worksheetId
        ? {
            studentCurriculumRightMode: studentCurriculumRemoteMode,
            teacherSlideLeftPane: teacherSlideLeftPaneFromMode(leftPanelMode, currentVisualShowsInfographic),
          }
        : {}),
      ...(!worksheetId && activeVisualInfographic ? { curriculumInfographic: activeVisualInfographic } : {}),
      ...(!worksheetId && lessonInfographic ? { lessonInfographic } : {}),
      slideInkPen: inkFrameRef.current,
    })
    if (worksheetId || curriculumId) {
      channel.postMessage({
        type: 'worksheet-answer-reveal',
        worksheetAnswerReveal: answerRevealProgressRef.current,
        worksheetAnswerTypingEnabled: answerTypingEnabledRef.current,
      })
    }
    channel.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' })
    channel.postMessage({ type: 'set-auto-play', value: remoteAutoPlay })
    channel.postMessage({ type: 'set-auto-play-interval', ms: remoteAutoPlayIntervalMs })
    if (visualFullscreenOpen || studentVisualOpenRef.current)
      channel.postMessage({
        type: 'visual-fullscreen-open',
        cellIndex: typeof teacherExpandedCellIndex === 'number' ? teacherExpandedCellIndex : undefined,
      })
    else channel.postMessage({ type: 'visual-fullscreen-close' })
    if (infographicFullscreenOpen) channel.postMessage({ type: 'infographic-fullscreen-open' })
    else channel.postMessage({ type: 'infographic-fullscreen-close' })
    if (whiteboardFullscreenOpenRef.current) channel.postMessage({ type: 'whiteboard-fullscreen-open' })
    else channel.postMessage({ type: 'whiteboard-fullscreen-close' })
    if (curriculumFullscreenOpenRef.current) {
      const scroller = findVisibleCurriculumFsScroller()
      channel.postMessage({
        type: 'curriculum-fullscreen-open',
        ...curriculumFsPayloadRef.current,
        ...(scroller ? { scroll: readCurriculumFullscreenScroll(scroller) } : {}),
      })
    } else {
      channel.postMessage({ type: 'curriculum-fullscreen-close' })
    }
    channel.postMessage({
      type: 'quiz-popup-open',
      value: quizPopupOpen,
      slideIndex: quizFocusSlideIndex ?? currentIndex,
    })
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
    if (!worksheetId && leftPanelMode === 'whiteboard') {
      const wb = whiteboardStateRef.current
      channel.postMessage({ type: 'student-curriculum-left-pane', pane: 'whiteboard' })
      channel.postMessage({ type: 'whiteboard-sync', ...serializeWhiteboardSnapshot(wb) })
    }
    channel.postMessage({ type: 'presentation-full-slide', full: fullSlideRef.current })
  }

  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(getPresentationBroadcastChannelName(presentationSyncId))
    syncChannelRef.current = channel
    const onMessage = (event: MessageEvent) => teacherBroadcastMessageHandlerRef.current(event, channel)
    channel.addEventListener('message', onMessage)
    return () => {
      channel.removeEventListener('message', onMessage)
      channel.close()
      if (syncChannelRef.current === channel) syncChannelRef.current = null
    }
  }, [presentationSyncId])

  const openTeacherVisualFullscreen = useCallback((cellIndex?: number) => {
    setWhiteboardFullscreenOpen(false)
    setCurriculumFullscreenOpen(false)
    sendToStudentView({ type: 'whiteboard-fullscreen-close' })
    sendToStudentView({ type: 'curriculum-fullscreen-close' })
    if (phoneFollowerIdRef.current) {
      setDesktopImageOpen(true)
      setInfographicFullscreenOpen(false)
      setTeacherExpandedCellIndex(typeof cellIndex === 'number' ? cellIndex : null)
      setVisualFullscreenOpen(true)
      sendToStudentView({ type: 'infographic-fullscreen-close' })
      sendToStudentView({ type: 'presentation-mode', mode: 'slide-interaction' })
      sendToStudentView({ type: 'visual-fullscreen-open', cellIndex: typeof cellIndex === 'number' ? cellIndex : undefined })
      return
    }
    studentVisualOpenRef.current = true
    setInfographicFullscreenOpen(false)
    sendToStudentView({ type: 'infographic-fullscreen-close' })
    setTeacherExpandedCellIndex(typeof cellIndex === 'number' ? cellIndex : null)
    setVisualFullscreenOpen(true)
    const { url: baseSlideUrl, windowName } = getStudentSlideWindowConfig(!!worksheetId)
    const urlWithSync = studentSlideUrlWithSync(baseSlideUrl, presentationSyncId)
    const kind = worksheetId ? 'worksheet' : 'curriculum'
    const { win: targetWin } = openStudentSlidePopup({
      existing: studentViewWindowRef.current,
      urlWithSync,
      windowName,
      kind,
      syncId: presentationSyncId,
    })
    if (targetWin) {
      studentViewWindowRef.current = targetWin
      setStudentViewOpened(true)
      try { targetWin.focus() } catch { /* ignore */ }
      const focusRetry = () => { try { targetWin?.focus() } catch { /* ignore */ } }
      setTimeout(focusRetry, 50)
      setTimeout(focusRetry, 150)
    }
    const pushVisualOpen = () => {
      if (!targetWin || targetWin.closed) return
      try {
        sendCurriculumDataToStudent(slides, currentIndex)
        if (worksheetId || curriculumId) {
          targetWin.postMessage(
            {
              type: 'worksheet-answer-reveal',
              worksheetAnswerReveal: answerRevealProgress,
              worksheetAnswerTypingEnabled: answerTypingEnabled,
            },
            window.location.origin
          )
        }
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
  }, [sendToStudentView, sendCurriculumDataToStudent, content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, slides, teacherTimerSeconds, teacherTimerRunning, worksheetId, answerRevealProgress, answerTypingEnabled, toStudentSlidePayload, presentationSyncId, studentCurriculumRemoteMode, activeVisualInfographic, lessonInfographic, leftPanelMode, infographicDrawStrokesBySlide, compactSlidesForStudentWire])

  const closeTeacherVisualFullscreen = useCallback(() => {
    studentVisualOpenRef.current = false
    setDesktopImageOpen(false)
    setVisualFullscreenOpen(false)
    setTeacherExpandedCellIndex(null)
    sendToStudentView({ type: 'visual-fullscreen-close' })
  }, [sendToStudentView])

  const openTeacherInfographicFullscreen = useCallback(() => {
    if (worksheetId) return
    if (!activeVisualInfographic) return
    setWhiteboardFullscreenOpen(false)
    setCurriculumFullscreenOpen(false)
    sendToStudentView({ type: 'whiteboard-fullscreen-close' })
    sendToStudentView({ type: 'curriculum-fullscreen-close' })
    if (phoneFollowerIdRef.current) {
      setVisualFullscreenOpen(false)
      setTeacherExpandedCellIndex(null)
      setInfographicFullscreenOpen(true)
      sendToStudentView({ type: 'visual-fullscreen-close' })
      sendToStudentView({ type: 'presentation-mode', mode: 'slide-interaction' })
      sendToStudentView({ type: 'infographic-fullscreen-open' })
      return
    }
    setVisualFullscreenOpen(false)
    setTeacherExpandedCellIndex(null)
    sendToStudentView({ type: 'visual-fullscreen-close' })
    setInfographicFullscreenOpen(true)
    const { url: baseSlideUrl, windowName } = getStudentSlideWindowConfig(false)
    const urlWithSync = studentSlideUrlWithSync(baseSlideUrl, presentationSyncId)
    const { win: targetWin } = openStudentSlidePopup({
      existing: studentViewWindowRef.current,
      urlWithSync,
      windowName,
      kind: 'curriculum',
      syncId: presentationSyncId,
    })
    if (targetWin) {
      studentViewWindowRef.current = targetWin
      setStudentViewOpened(true)
      try { targetWin.focus() } catch { /* ignore */ }
      const focusRetry = () => { try { targetWin?.focus() } catch { /* ignore */ } }
      setTimeout(focusRetry, 50)
      setTimeout(focusRetry, 150)
    }
    const pushInfographicOpen = () => {
      if (!targetWin || targetWin.closed) return
      try {
        sendCurriculumDataToStudent(slides, currentIndex)
        if (curriculumId) {
          targetWin.postMessage(
            {
              type: 'worksheet-answer-reveal',
              worksheetAnswerReveal: answerRevealProgress,
              worksheetAnswerTypingEnabled: answerTypingEnabled,
            },
            window.location.origin
          )
        }
        targetWin.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' }, window.location.origin)
        targetWin.postMessage({ type: 'infographic-fullscreen-open' }, window.location.origin)
      } catch {
        /* ignore */
      }
    }
    pushInfographicOpen()
    setTimeout(pushInfographicOpen, 150)
    setTimeout(pushInfographicOpen, 700)
    const openMsg = { type: 'infographic-fullscreen-open' } as const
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
  }, [sendToStudentView, sendCurriculumDataToStudent, content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, slides, teacherTimerSeconds, teacherTimerRunning, answerRevealProgress, answerTypingEnabled, toStudentSlidePayload, presentationSyncId, studentCurriculumRemoteMode, worksheetId, activeVisualInfographic, lessonInfographic, leftPanelMode, infographicDrawStrokesBySlide, compactSlidesForStudentWire])

  const closeTeacherInfographicFullscreen = useCallback(() => {
    setInfographicFullscreenOpen(false)
    sendToStudentView({ type: 'infographic-fullscreen-close' })
  }, [sendToStudentView])

  const openTeacherWhiteboardFullscreen = useCallback(() => {
    if (worksheetId) return
    setVisualFullscreenOpen(false)
    setInfographicFullscreenOpen(false)
    setCurriculumFullscreenOpen(false)
    setTeacherExpandedCellIndex(null)
    setLeftPanelMode('whiteboard')
    setWhiteboardFullscreenOpen(true)
    const wb = whiteboardStateRef.current
    sendToStudentView({ type: 'visual-fullscreen-close' })
    sendToStudentView({ type: 'infographic-fullscreen-close' })
    sendToStudentView({ type: 'curriculum-fullscreen-close' })
    sendToStudentView({ type: 'presentation-mode', mode: 'slide-interaction' })
    sendToStudentView({ type: 'student-curriculum-left-pane', pane: 'whiteboard', panel: 'whiteboard' })
    sendToStudentView({ type: 'whiteboard-sync', ...serializeWhiteboardSnapshot(wb) })
    sendToStudentView({ type: 'whiteboard-fullscreen-open' })
    setTimeout(() => {
      if (!whiteboardFullscreenOpenRef.current) return
      sendToStudentView({ type: 'student-curriculum-left-pane', pane: 'whiteboard', panel: 'whiteboard' })
      sendToStudentView({ type: 'whiteboard-fullscreen-open' })
    }, 150)
  }, [worksheetId, sendToStudentView])

  const closeTeacherWhiteboardFullscreen = useCallback(() => {
    setWhiteboardFullscreenOpen(false)
    sendToStudentView({ type: 'whiteboard-fullscreen-close' })
  }, [sendToStudentView])

  const openTeacherCurriculumFullscreen = useCallback(() => {
    setVisualFullscreenOpen(false)
    setInfographicFullscreenOpen(false)
    setWhiteboardFullscreenOpen(false)
    setTeacherExpandedCellIndex(null)
    setCurriculumFullscreenOpen(true)
    const payload = curriculumFsPayloadRef.current
    const openMsg = { type: 'curriculum-fullscreen-open', ...payload }
    sendToStudentView({ type: 'visual-fullscreen-close' })
    sendToStudentView({ type: 'infographic-fullscreen-close' })
    sendToStudentView({ type: 'whiteboard-fullscreen-close' })
    sendToStudentView({ type: 'presentation-mode', mode: 'slide-interaction' })
    sendToStudentView(openMsg)
    setTimeout(() => {
      if (!curriculumFullscreenOpenRef.current) return
      sendToStudentView({ type: 'curriculum-fullscreen-open', ...curriculumFsPayloadRef.current })
    }, 150)
  }, [sendToStudentView])

  const closeTeacherCurriculumFullscreen = useCallback(() => {
    setCurriculumFullscreenOpen(false)
    sendToStudentView({ type: 'curriculum-fullscreen-close' })
  }, [sendToStudentView])

  /** Không tự mở fullscreen khi vào tab Infographic — GV bấm nút mở rộng khi cần. Chỉ đóng khi rời tab tương ứng. */
  useEffect(() => {
    if (worksheetId) return
    if (leftPanelMode !== 'infographic' && infographicFullscreenOpen) {
      closeTeacherInfographicFullscreen()
    }
    if (leftPanelMode !== 'whiteboard' && whiteboardFullscreenOpen) {
      closeTeacherWhiteboardFullscreen()
    }
    if (leftPanelMode !== 'curriculum' && curriculumFullscreenOpen) {
      closeTeacherCurriculumFullscreen()
    }
  }, [worksheetId, leftPanelMode, infographicFullscreenOpen, whiteboardFullscreenOpen, curriculumFullscreenOpen, closeTeacherInfographicFullscreen, closeTeacherWhiteboardFullscreen, closeTeacherCurriculumFullscreen])

  useEffect(() => {
    sendToStudentView({
      type: 'quiz-popup-open',
      value: quizPopupOpen,
      slideIndex: quizFocusSlideIndex ?? currentIndex,
    })
  }, [quizPopupOpen, quizFocusSlideIndex, currentIndex, sendToStudentView])

  useEffect(() => {
    if (!quizPopupOpen) studentMouseRef.current?.hide()
  }, [quizPopupOpen])

  const openQuizPopupFresh = useCallback((slideIndex?: number) => {
    const index = typeof slideIndex === 'number' ? slideIndex : currentIndex
    const mirrorStudent = index === currentIndex
    setQuizFocusSlideIndex(mirrorStudent ? null : index)
    setQuizSessionData((prev) => {
      const next = { ...prev }
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${index}-`)) delete next[k]
      }
      return next
    })
    setQuizSessionSettings((prev) => {
      const next = { ...prev }
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${index}-`)) delete next[k]
      }
      return next
    })
    if (mirrorStudent) sendToStudentView({ type: 'quiz-session-reset-slide', slideIndex: index })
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
            sendTickToStudent('quiz-popup-scroll', { type: 'quiz-popup-scroll', scrollTop: scrollEl!.scrollTop }, 90)
          }, THROTTLE_MS - (now - lastSent))
        }
        return
      }
      lastSent = now
      sendTickToStudent('quiz-popup-scroll', { type: 'quiz-popup-scroll', scrollTop: scrollEl!.scrollTop }, 90)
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
    const readWordLookupPopupPointer = (clientX: number, clientY: number) => {
      const popup = document.querySelector('[data-word-lookup-popup]') as HTMLElement | null
      if (!popup) return null
      const rect = popup.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
        return { outside: true as const }
      }
      const anchorEl = (document.elementsFromPoint(clientX, clientY) as HTMLElement[])
        .map((el) => el.closest('[data-word-lookup-anchor]') as HTMLElement | null)
        .find((el): el is HTMLElement => !!el && popup.contains(el))
      if (anchorEl) {
        const ar = anchorEl.getBoundingClientRect()
        const anchorId = anchorEl.getAttribute('data-word-lookup-anchor') || ''
        if (anchorId && ar.width > 0 && ar.height > 0) {
          return {
            outside: false as const,
            wordLookupPopup: true as const,
            anchorId,
            relX: Math.max(0, Math.min(1, (clientX - ar.left) / ar.width)),
            relY: Math.max(0, Math.min(1, (clientY - ar.top) / ar.height)),
          }
        }
      }
      return {
        outside: false as const,
        wordLookupPopup: true as const,
        relX: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        relY: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
      }
    }
    const readEarlierChainPointer = (clientX: number, clientY: number, scrollEl: HTMLElement) => {
      const prose = (document.elementsFromPoint(clientX, clientY) as HTMLElement[])
        .map((el) => el.closest('[data-pointer-prose-root]') as HTMLElement | null)
        .find((el): el is HTMLElement => !!el && scrollEl.contains(el))
      if (prose) {
        const rr = prose.getBoundingClientRect()
        const pointerSlideIndex = Number(prose.getAttribute('data-slide-index'))
        const pointerBlockIndex = Number(prose.getAttribute('data-block-index'))
        if (rr.width > 0 && rr.height > 0 && Number.isFinite(pointerSlideIndex) && Number.isFinite(pointerBlockIndex)) {
          const textHit = readPointerTextHit(prose, clientX, clientY)
          return {
            slideContentPane: true as const,
            slidePointerBody: true as const,
            pointerProseBlock: true as const,
            pointerSlideIndex,
            pointerBlockIndex,
            relX: Math.max(0, Math.min(1, (clientX - rr.left) / rr.width)),
            relY: Math.max(0, Math.min(1, (clientY - rr.top) / rr.height)),
            ...(textHit
              ? { pointerTextOffset: textHit.textOffset, pointerLineRelX: textHit.lineRelX, pointerLineRelY: textHit.lineRelY }
              : {}),
          }
        }
      }
      const chainCard = (document.elementsFromPoint(clientX, clientY) as HTMLElement[])
        .map((el) => el.closest('[data-teacher-chain-slide]') as HTMLElement | null)
        .find((el): el is HTMLElement => !!el && scrollEl.contains(el))
      if (!chainCard) return null
      const pointerSlideIndex = Number(chainCard.getAttribute('data-teacher-chain-slide'))
      if (!Number.isFinite(pointerSlideIndex)) return null
      const body = chainCard.querySelector(`[data-pointer-slide-body="${pointerSlideIndex}"]`) as HTMLElement | null
      const bodyRect = body?.getBoundingClientRect() ?? null
      const inBody = !!bodyRect && bodyRect.width > 0 && bodyRect.height > 0
        && clientX >= bodyRect.left && clientX <= bodyRect.right
        && clientY >= bodyRect.top && clientY <= bodyRect.bottom
      if (!inBody) {
        const title = chainCard.querySelector(`[data-pointer-sync-id="slide-title-${pointerSlideIndex}"]`) as HTMLElement | null
        const titleRect = title?.getBoundingClientRect()
        const inTitle = !!titleRect && titleRect.width > 0 && titleRect.height > 0
          && clientX >= titleRect.left && clientX <= titleRect.right
          && clientY >= titleRect.top && clientY <= titleRect.bottom
        if (inTitle && titleRect) {
          return {
            syncAnchor: `slide-title-${pointerSlideIndex}`,
            relX: Math.max(0, Math.min(1, (clientX - titleRect.left) / titleRect.width)),
            relY: Math.max(0, Math.min(1, (clientY - titleRect.top) / titleRect.height)),
          }
        }
      }
      const rect = inBody && bodyRect ? bodyRect : chainCard.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      return {
        slideContentPane: true as const,
        slidePointerBody: inBody,
        pointerProseBlock: false as const,
        pointerSlideIndex,
        relX: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        relY: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
      }
    }
    const readChainGapPointer = (clientX: number, clientY: number, scrollEl: HTMLElement) => {
      const cards = Array.from(scrollEl.querySelectorAll('[data-teacher-chain-slide]'))
        .filter((el): el is HTMLElement => el instanceof HTMLElement)
        .map((el) => ({
          index: Number(el.getAttribute('data-teacher-chain-slide')),
          rect: el.getBoundingClientRect(),
        }))
        .filter((card) => Number.isFinite(card.index) && card.rect.width > 8 && card.rect.height > 8)
        .sort((a, b) => a.rect.top - b.rect.top)
      if (cards.length === 0) return null
      const inside = cards.some(
        (card) =>
          clientX >= card.rect.left &&
          clientX <= card.rect.right &&
          clientY >= card.rect.top &&
          clientY <= card.rect.bottom
      )
      if (inside) return null
      let above: (typeof cards)[number] | null = null
      let below: (typeof cards)[number] | null = null
      for (const card of cards) {
        if (card.rect.bottom <= clientY + 0.5) above = card
        else if (!below && card.rect.top >= clientY - 0.5) below = card
      }
      if (!above || !below) return null
      const span = below.rect.top - above.rect.bottom
      const gapRelY = span > 1 ? (clientY - above.rect.bottom) / span : 0.5
      const relX = above.rect.width > 0 ? (clientX - above.rect.left) / above.rect.width : 0.5
      return {
        slideContentPane: true as const,
        chainGap: true as const,
        aboveSlideIndex: above.index,
        belowSlideIndex: below.index,
        gapRelY: Math.max(0, Math.min(1, gapRelY)),
        relX: Math.max(0, Math.min(1, relX)),
        relY: Math.max(0, Math.min(1, gapRelY)),
      }
    }
    const sendPointerMove = (e: MouseEvent | PointerEvent) => {
      studentMouseRef.current?.hide()
      if (infographicDrawingRef.current) return
      const hit = e.target as HTMLElement | null
      // Chỉ chặn bảng trắng và overlay giáo trình toàn màn hình (2 vùng này tự phát tọa độ riêng).
      // Không chặn stage vẽ trên ảnh slide/tiết/cả bài khi chỉ rê chuột (đang vẽ đã được chặn ở infographicDrawingRef phía trên).
      if (hit?.closest?.('[data-teacher-whiteboard], [data-curriculum-fs-overlay]')) return
      // Neo chrome (ctrl-*) chỉ khi chuột thật đang nằm trên đúng ô đó.
      // Trong chuỗi slide, chỗ trống của slide mới nhất không được kéo chuột ảo lên head.
      const pointInClientRect = (x: number, y: number, r: DOMRect) =>
        x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
      const isChromePointerSyncId = (id: string) => id.startsWith('student-mode-') || id.startsWith('ctrl-')
      const slidePane = teacherSlideContentPaneRef.current
      const inSlidePane = !!(slidePane && pointInClientRect(e.clientX, e.clientY, slidePane.getBoundingClientRect()))
      try {
        const hits = document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[]
        const inChainCard = hits.some((el) => {
          const card = el.closest('[data-teacher-chain-slide]') as HTMLElement | null
          return !!card && pointInClientRect(e.clientX, e.clientY, card.getBoundingClientRect())
        })
        const anchor = hits
          .map((el) => el.closest('[data-pointer-sync-id]') as HTMLElement | null)
          .find((el): el is HTMLElement => {
            if (!el) return false
            const id = el.getAttribute('data-pointer-sync-id') || ''
            if (!id) return false
            const rect = el.getBoundingClientRect()
            if (rect.width <= 0 || rect.height <= 0) return false
            if (!pointInClientRect(e.clientX, e.clientY, rect)) return false
            if ((inSlidePane || inChainCard) && isChromePointerSyncId(id)) return false
            if (
              inChainCard &&
              !id.startsWith('slide-title-') &&
              !id.startsWith('slide-block-header-') &&
              !id.startsWith('slide-quiz-view-')
            ) return false
            return true
          })
        if (anchor) {
          const rect = anchor.getBoundingClientRect()
          const id = anchor.getAttribute('data-pointer-sync-id')
          if (id && rect.width > 0 && rect.height > 0) {
            const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
            const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
            sendToStudentView({ type: 'mouse-pos', syncAnchor: id, relX, relY })
            return
          }
        }
      } catch { /* ignore */ }
      try {
        const hit = e.target as HTMLElement | null
        if (hit?.closest?.('[data-teacher-chrome]')) return
      } catch { /* ignore */ }
      const wordPopupPtr = readWordLookupPopupPointer(e.clientX, e.clientY)
      if (wordPopupPtr) {
        if (!wordPopupPtr.outside) {
          sendToStudentView({
            type: 'mouse-pos',
            wordLookupPopup: true,
            ...('anchorId' in wordPopupPtr ? { anchorId: wordPopupPtr.anchorId } : {}),
            relX: wordPopupPtr.relX,
            relY: wordPopupPtr.relY,
          })
        }
        return
      }
      if (quizPopupOpen && quizPopupMirrorsStudentRef.current) {
        const rect = getQuizPopupRect()
        if (rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          const relX = rect.right - e.clientX
          const relY = e.clientY - rect.top
          sendToStudentView( { type: 'mouse-pos', quizPopup: true, relX, relY })
          return
        }
      }
      if (!worksheetId && (leftPanelMode === 'visual' || leftPanelMode === 'infographic')) {
        const elementsAtPoint = document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[]
        const toolbar = elementsAtPoint
          .map((el) => el.closest('[data-infographic-toolbar="teacher-pane"]') as HTMLElement | null)
          .find((el): el is HTMLElement => !!el)
        if (toolbar) {
          const tr = toolbar.getBoundingClientRect()
          const relX = tr.width > 0 ? Math.max(0, Math.min(1, (e.clientX - tr.left) / tr.width)) : 0.5
          const relY = tr.height > 0 ? Math.max(0, Math.min(1, (e.clientY - tr.top) / tr.height)) : 0.5
          const toolbarButtons = Array.from(toolbar.querySelectorAll('button')) as HTMLElement[]
          const hoveredButton = elementsAtPoint
            .map((el) => el.closest('button') as HTMLElement | null)
            .find((el): el is HTMLElement => !!el && toolbar.contains(el))
          const toolbarButtonIndex = hoveredButton ? toolbarButtons.indexOf(hoveredButton) : -1
          const visibleToolbars = (Array.from(document.querySelectorAll('[data-infographic-toolbar="teacher-pane"]')) as HTMLElement[])
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width > 8 && r.height > 8
            })
            .sort((a, b) => {
              const ar = a.getBoundingClientRect()
              const br = b.getBoundingClientRect()
              return ar.top === br.top ? ar.left - br.left : ar.top - br.top
            })
          const toolbarIndex = Math.max(0, visibleToolbars.indexOf(toolbar))
          sendToStudentView( { type: 'mouse-pos', infographicToolbar: true, relX, relY, toolbarIndex, toolbarButtonIndex })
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
            const img =
              (cell.querySelector('[data-expanded-stage-active="1"] img, [data-expanded-image-draw] img') as HTMLImageElement | null)
              ?? cell.querySelector('img')
            if (img?.complete && img.naturalWidth > 0) {
              const vis = getVisibleImageBounds(img)
              const cx = vis.left + vis.width / 2
              const cy = vis.top + vis.height / 2
              const dx = e.clientX - cx
              const dy = e.clientY - cy
              sendToStudentView( {
                type: 'mouse-pos',
                visualFrame: true,
                imageCenter: true,
                cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
                dxFromCenter: dx,
                dyFromCenter: dy,
                visW: vis.width,
                visH: vis.height,
              })
            } else {
              const cx = rect.left + rect.width / 2
              const cy = rect.top + rect.height / 2
              sendToStudentView( {
                type: 'mouse-pos',
                visualFrame: true,
                imageCenter: true,
                cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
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
          sendToStudentView( { type: 'mouse-pos', visualFrame: true, overlayRel: !!overlay, relX, relY })
        }
        return
      }
      if (infographicFullscreenOpen && teacherInfographicOverlayRef.current) {
        const img = teacherInfographicOverlayRef.current.querySelector('img')
        if (img?.complete && img.naturalWidth > 0) {
          const overlayRect = teacherInfographicOverlayRef.current.getBoundingClientRect()
          if (e.clientX >= overlayRect.left && e.clientX <= overlayRect.right && e.clientY >= overlayRect.top && e.clientY <= overlayRect.bottom) {
            const vis = getVisibleImageBounds(img)
            const cx = vis.left + vis.width / 2
            const cy = vis.top + vis.height / 2
            const clampedX = Math.max(vis.left, Math.min(vis.left + vis.width, e.clientX))
            const clampedY = Math.max(vis.top, Math.min(vis.top + vis.height, e.clientY))
            sendToStudentView( {
              type: 'mouse-pos',
              visualFrame: true,
              imageCenter: true,
              cellIndex: -1,
              dxFromCenter: clampedX - cx,
              dyFromCenter: clampedY - cy,
              visW: vis.width,
              visH: vis.height,
            })
            return
          }
        }
      }
      if (!worksheetId && leftPanelMode === 'visual' && teacherEmbeddedVisualFrameRef.current) {
        const frame = teacherEmbeddedVisualFrameRef.current
        const fr = frame.getBoundingClientRect()
        if (e.clientX >= fr.left && e.clientX <= fr.right && e.clientY >= fr.top && e.clientY <= fr.bottom) {
          const children = Array.from(frame.children) as HTMLElement[]
          let sent = false
          for (let i = 0; i < children.length; i++) {
            const cell = children[i]
            const rect = cell.getBoundingClientRect()
            if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
              const cellImg = cell.querySelector('img')
              if (cellImg?.complete && cellImg.naturalWidth > 0) {
                const vis = getVisibleImageBounds(cellImg)
                const cx = vis.left + vis.width / 2
                const cy = vis.top + vis.height / 2
                sendToStudentView( {
                  type: 'mouse-pos',
                  visualFrame: true,
                  imageCenter: true,
                  cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
                  dxFromCenter: e.clientX - cx,
                  dyFromCenter: e.clientY - cy,
                  visW: vis.width,
                  visH: vis.height,
                })
              } else {
                const cx = rect.left + rect.width / 2
                const cy = rect.top + rect.height / 2
                sendToStudentView( {
                  type: 'mouse-pos',
                  visualFrame: true,
                  imageCenter: true,
                  cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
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
            const rect = frame.getBoundingClientRect()
            const relXRaw = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5
            const relYRaw = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5
            const relX = Math.max(0, Math.min(1, relXRaw))
            const relY = Math.max(0, Math.min(1, relYRaw))
            sendToStudentView( { type: 'mouse-pos', visualFrame: true, overlayRel: false, relX, relY })
          }
          return
        }
      }
      if (!worksheetId && leftPanelMode === 'infographic') {
        const toolbar = Array.from(document.querySelectorAll('[data-infographic-toolbar="teacher-pane"]'))
          .find((el) => {
            const r = (el as HTMLElement).getBoundingClientRect()
            return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
          }) as HTMLElement | undefined
        if (toolbar) {
          const tr = toolbar.getBoundingClientRect()
          const relX = tr.width > 0 ? Math.max(0, Math.min(1, (e.clientX - tr.left) / tr.width)) : 0.5
          const relY = tr.height > 0 ? Math.max(0, Math.min(1, (e.clientY - tr.top) / tr.height)) : 0.5
          const visibleToolbars = (Array.from(document.querySelectorAll('[data-infographic-toolbar="teacher-pane"]')) as HTMLElement[])
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width > 8 && r.height > 8
            })
            .sort((a, b) => {
              const ar = a.getBoundingClientRect()
              const br = b.getBoundingClientRect()
              return ar.top === br.top ? ar.left - br.left : ar.top - br.top
            })
          const toolbarIndex = Math.max(0, visibleToolbars.indexOf(toolbar))
          sendToStudentView( { type: 'mouse-pos', infographicToolbar: true, relX, relY, toolbarIndex })
          return
        }
      }
      if (!worksheetId && leftPanelMode === 'infographic' && teacherEmbeddedInfographicImgRef.current) {
        const img = teacherEmbeddedInfographicImgRef.current
        if (img.complete && img.naturalWidth > 0) {
          const stageRect = teacherEmbeddedInfographicStageRef.current?.getBoundingClientRect() ?? img.getBoundingClientRect()
          if (e.clientX >= stageRect.left && e.clientX <= stageRect.right && e.clientY >= stageRect.top && e.clientY <= stageRect.bottom) {
            const vis = getVisibleImageBounds(img)
            const cx = vis.left + vis.width / 2
            const cy = vis.top + vis.height / 2
            const clampedX = Math.max(vis.left, Math.min(vis.left + vis.width, e.clientX))
            const clampedY = Math.max(vis.top, Math.min(vis.top + vis.height, e.clientY))
            sendToStudentView( {
              type: 'mouse-pos',
              visualFrame: true,
              imageCenter: true,
              cellIndex: -1,
              dxFromCenter: clampedX - cx,
              dyFromCenter: clampedY - cy,
              visW: vis.width,
              visH: vis.height,
            })
            return
          }
        }
      }
      if (teacherSlideContentPaneRef.current && slideViewMode === 'single') {
        const scrollEl = teacherSlideContentPaneRef.current
        const sr = scrollEl.getBoundingClientRect()
        if (e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom) {
          const earlier = readEarlierChainPointer(e.clientX, e.clientY, scrollEl)
          if (earlier) {
            sendToStudentView({ type: 'mouse-pos', ...earlier })
            return
          }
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
                const textHit = proseRoot ? readPointerTextHit(proseRoot, e.clientX, e.clientY) : null
                sendToStudentView( {
                  type: 'mouse-pos',
                  slideContentPane: true,
                  slidePointerBody: true,
                  pointerProseBlock: pointerSlideIndex != null && pointerBlockIndex != null,
                  pointerSlideIndex: pointerSlideIndex != null ? pointerSlideIndex : currentIndex,
                  pointerBlockIndex,
                  relX: Math.max(0, Math.min(1, relX)),
                  relY: Math.max(0, Math.min(1, relY)),
                  ...(textHit
                    ? { pointerTextOffset: textHit.textOffset, pointerLineRelX: textHit.lineRelX, pointerLineRelY: textHit.lineRelY }
                    : {}),
                })
                return
              }
            }
          }
          const gap = readChainGapPointer(e.clientX, e.clientY, scrollEl)
          if (gap) {
            sendToStudentView({ type: 'mouse-pos', ...gap })
            return
          }
          const layoutEl = teacherSlideContentLayoutRef.current
          if (layoutEl) {
            const lr = layoutEl.getBoundingClientRect()
            const insideCard =
              lr.width > 0 &&
              lr.height > 0 &&
              e.clientX >= lr.left &&
              e.clientX <= lr.right &&
              e.clientY >= lr.top &&
              e.clientY <= lr.bottom
            if (insideCard) {
              const title = layoutEl.querySelector(`[data-pointer-sync-id="slide-title-${currentIndex}"]`) as HTMLElement | null
              const titleRect = title?.getBoundingClientRect()
              const inTitle = !!titleRect && titleRect.width > 0 && titleRect.height > 0
                && e.clientX >= titleRect.left && e.clientX <= titleRect.right
                && e.clientY >= titleRect.top && e.clientY <= titleRect.bottom
              if (inTitle && titleRect) {
                sendToStudentView({
                  type: 'mouse-pos',
                  syncAnchor: `slide-title-${currentIndex}`,
                  relX: Math.max(0, Math.min(1, (e.clientX - titleRect.left) / titleRect.width)),
                  relY: Math.max(0, Math.min(1, (e.clientY - titleRect.top) / titleRect.height)),
                })
                return
              }
              const relX = (e.clientX - lr.left) / lr.width
              const relY = (e.clientY - lr.top) / lr.height
              sendToStudentView( {
                type: 'mouse-pos',
                slideContentPane: true,
                slidePointerBody: false,
                pointerSlideIndex: currentIndex,
                relX: Math.max(0, Math.min(1, relX)),
                relY: Math.max(0, Math.min(1, relY)),
              })
              return
            }
          }
        }
      }
      return
    }
    const sendPointerClick = (e: MouseEvent) => {
      if (infographicDrawingRef.current) return
      if ((e.target as HTMLElement | null)?.closest?.('[data-teacher-whiteboard], [data-curriculum-fs-overlay]')) return
      const clickTarget = e.target as HTMLElement | null
      const syncEl = clickTarget?.closest('[data-pointer-sync-id]') as HTMLElement | null
      const syncId = syncEl?.getAttribute('data-pointer-sync-id') || ''
      if (syncId.startsWith('slide-quiz-view-') && syncEl) {
        const rect = syncEl.getBoundingClientRect()
        sendToStudentView({
          type: 'mouse-click',
          syncAnchor: syncId,
          relX: rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0.5,
          relY: rect.height > 0 ? Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) : 0.5,
        })
        return
      }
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
      if (clickTarget?.closest('[data-teacher-chrome]')) return
      if (clickTarget?.closest('[data-pointer-sync-id]')) return
      const wordPopupClick = readWordLookupPopupPointer(e.clientX, e.clientY)
      if (wordPopupClick) {
        if (!wordPopupClick.outside) {
          sendToStudentView({
            type: 'mouse-click',
            wordLookupPopup: true,
            ...('anchorId' in wordPopupClick ? { anchorId: wordPopupClick.anchorId } : {}),
            relX: wordPopupClick.relX,
            relY: wordPopupClick.relY,
          })
        }
        return
      }
      if (quizPopupOpen && quizPopupMirrorsStudentRef.current) {
        const rect = getQuizPopupRect()
        if (rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          const relX = rect.right - e.clientX
          const relY = e.clientY - rect.top
          sendToStudentView({ type: 'mouse-click', quizPopup: true, relX, relY })
          return
        }
      }
      if (!worksheetId && (leftPanelMode === 'visual' || leftPanelMode === 'infographic')) {
        const elementsAtPoint = document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[]
        const toolbar = elementsAtPoint
          .map((el) => el.closest('[data-infographic-toolbar="teacher-pane"]') as HTMLElement | null)
          .find((el): el is HTMLElement => !!el)
        if (toolbar) {
          const tr = toolbar.getBoundingClientRect()
          const relX = tr.width > 0 ? Math.max(0, Math.min(1, (e.clientX - tr.left) / tr.width)) : 0.5
          const relY = tr.height > 0 ? Math.max(0, Math.min(1, (e.clientY - tr.top) / tr.height)) : 0.5
          const toolbarButtons = Array.from(toolbar.querySelectorAll('button')) as HTMLElement[]
          const hoveredButton = elementsAtPoint
            .map((el) => el.closest('button') as HTMLElement | null)
            .find((el): el is HTMLElement => !!el && toolbar.contains(el))
          const toolbarButtonIndex = hoveredButton ? toolbarButtons.indexOf(hoveredButton) : -1
          const visibleToolbars = (Array.from(document.querySelectorAll('[data-infographic-toolbar="teacher-pane"]')) as HTMLElement[])
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width > 8 && r.height > 8
            })
            .sort((a, b) => {
              const ar = a.getBoundingClientRect()
              const br = b.getBoundingClientRect()
              return ar.top === br.top ? ar.left - br.left : ar.top - br.top
            })
          const toolbarIndex = Math.max(0, visibleToolbars.indexOf(toolbar))
          sendToStudentView({ type: 'mouse-click', infographicToolbar: true, relX, relY, toolbarIndex, toolbarButtonIndex })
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
            const img =
              (cell.querySelector('[data-expanded-stage-active="1"] img, [data-expanded-image-draw] img') as HTMLImageElement | null)
              ?? cell.querySelector('img')
            if (img?.complete && img.naturalWidth > 0) {
              const vis = getVisibleImageBounds(img)
              const cx = vis.left + vis.width / 2
              const cy = vis.top + vis.height / 2
              sendToStudentView({
                type: 'mouse-click',
                visualFrame: true,
                imageCenter: true,
                cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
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
                cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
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
        return
      }
      if (infographicFullscreenOpen && teacherInfographicOverlayRef.current) {
        const img = teacherInfographicOverlayRef.current.querySelector('img')
        if (img?.complete && img.naturalWidth > 0) {
          const overlayRect = teacherInfographicOverlayRef.current.getBoundingClientRect()
          if (e.clientX >= overlayRect.left && e.clientX <= overlayRect.right && e.clientY >= overlayRect.top && e.clientY <= overlayRect.bottom) {
            const vis = getVisibleImageBounds(img)
            const cx = vis.left + vis.width / 2
            const cy = vis.top + vis.height / 2
            const clampedX = Math.max(vis.left, Math.min(vis.left + vis.width, e.clientX))
            const clampedY = Math.max(vis.top, Math.min(vis.top + vis.height, e.clientY))
            sendToStudentView({
              type: 'mouse-click',
              visualFrame: true,
              imageCenter: true,
              cellIndex: -1,
              dxFromCenter: clampedX - cx,
              dyFromCenter: clampedY - cy,
              visW: vis.width,
              visH: vis.height,
            })
            return
          }
        }
      }
      if (!worksheetId && leftPanelMode === 'visual' && teacherEmbeddedVisualFrameRef.current) {
        const frame = teacherEmbeddedVisualFrameRef.current
        const fr = frame.getBoundingClientRect()
        if (e.clientX >= fr.left && e.clientX <= fr.right && e.clientY >= fr.top && e.clientY <= fr.bottom) {
          const children = Array.from(frame.children) as HTMLElement[]
          let sent = false
          for (let i = 0; i < children.length; i++) {
            const cell = children[i]
            const rect = cell.getBoundingClientRect()
            if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
              const cellImg = cell.querySelector('img')
              if (cellImg?.complete && cellImg.naturalWidth > 0) {
                const vis = getVisibleImageBounds(cellImg)
                const cx = vis.left + vis.width / 2
                const cy = vis.top + vis.height / 2
                sendToStudentView({
                  type: 'mouse-click',
                  visualFrame: true,
                  imageCenter: true,
                  cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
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
                  cellIndex: !worksheetId && currentVisualShowsInfographicRef.current ? -1 : i,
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
            const rect = frame.getBoundingClientRect()
            const relXRaw = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5
            const relYRaw = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5
            const relX = Math.max(0, Math.min(1, relXRaw))
            const relY = Math.max(0, Math.min(1, relYRaw))
            sendToStudentView({ type: 'mouse-click', visualFrame: true, overlayRel: false, relX, relY })
          }
          return
        }
      }
      if (!worksheetId && leftPanelMode === 'infographic') {
        const toolbar = Array.from(document.querySelectorAll('[data-infographic-toolbar="teacher-pane"]'))
          .find((el) => {
            const r = (el as HTMLElement).getBoundingClientRect()
            return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
          }) as HTMLElement | undefined
        if (toolbar) {
          const tr = toolbar.getBoundingClientRect()
          const relX = tr.width > 0 ? Math.max(0, Math.min(1, (e.clientX - tr.left) / tr.width)) : 0.5
          const relY = tr.height > 0 ? Math.max(0, Math.min(1, (e.clientY - tr.top) / tr.height)) : 0.5
          const visibleToolbars = (Array.from(document.querySelectorAll('[data-infographic-toolbar="teacher-pane"]')) as HTMLElement[])
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width > 8 && r.height > 8
            })
            .sort((a, b) => {
              const ar = a.getBoundingClientRect()
              const br = b.getBoundingClientRect()
              return ar.top === br.top ? ar.left - br.left : ar.top - br.top
            })
          const toolbarIndex = Math.max(0, visibleToolbars.indexOf(toolbar))
          sendToStudentView({ type: 'mouse-click', infographicToolbar: true, relX, relY, toolbarIndex })
          return
        }
      }
      if (!worksheetId && leftPanelMode === 'infographic' && teacherEmbeddedInfographicImgRef.current) {
        const img = teacherEmbeddedInfographicImgRef.current
        if (img.complete && img.naturalWidth > 0) {
          const stageRect = teacherEmbeddedInfographicStageRef.current?.getBoundingClientRect() ?? img.getBoundingClientRect()
          if (e.clientX >= stageRect.left && e.clientX <= stageRect.right && e.clientY >= stageRect.top && e.clientY <= stageRect.bottom) {
            const vis = getVisibleImageBounds(img)
            const cx = vis.left + vis.width / 2
            const cy = vis.top + vis.height / 2
            const clampedX = Math.max(vis.left, Math.min(vis.left + vis.width, e.clientX))
            const clampedY = Math.max(vis.top, Math.min(vis.top + vis.height, e.clientY))
            sendToStudentView({
              type: 'mouse-click',
              visualFrame: true,
              imageCenter: true,
              cellIndex: -1,
              dxFromCenter: clampedX - cx,
              dyFromCenter: clampedY - cy,
              visW: vis.width,
              visH: vis.height,
            })
            return
          }
        }
      }
      if (teacherSlideContentPaneRef.current && slideViewMode === 'single') {
        const scrollEl = teacherSlideContentPaneRef.current
        const sr = scrollEl.getBoundingClientRect()
        if (e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom) {
          const earlier = readEarlierChainPointer(e.clientX, e.clientY, scrollEl)
          if (earlier) {
            sendToStudentView({ type: 'mouse-click', ...earlier })
            return
          }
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
                const textHit = proseRoot ? readPointerTextHit(proseRoot, e.clientX, e.clientY) : null
                sendToStudentView({
                  type: 'mouse-click',
                  slideContentPane: true,
                  slidePointerBody: true,
                  pointerProseBlock: pointerSlideIndex != null && pointerBlockIndex != null,
                  pointerSlideIndex,
                  pointerBlockIndex,
                  relX: Math.max(0, Math.min(1, relX)),
                  relY: Math.max(0, Math.min(1, relY)),
                  ...(textHit
                    ? { pointerTextOffset: textHit.textOffset, pointerLineRelX: textHit.lineRelX, pointerLineRelY: textHit.lineRelY }
                    : {}),
                })
                return
              }
            }
          }
          const gap = readChainGapPointer(e.clientX, e.clientY, scrollEl)
          if (gap) {
            sendToStudentView({ type: 'mouse-click', ...gap })
            return
          }
          const layoutEl = teacherSlideContentLayoutRef.current
          if (layoutEl) {
            const lr = layoutEl.getBoundingClientRect()
            const insideCard =
              lr.width > 0 &&
              lr.height > 0 &&
              e.clientX >= lr.left &&
              e.clientX <= lr.right &&
              e.clientY >= lr.top &&
              e.clientY <= lr.bottom
            if (insideCard) {
              const title = layoutEl.querySelector(`[data-pointer-sync-id="slide-title-${currentIndex}"]`) as HTMLElement | null
              const titleRect = title?.getBoundingClientRect()
              const inTitle = !!titleRect && titleRect.width > 0 && titleRect.height > 0
                && e.clientX >= titleRect.left && e.clientX <= titleRect.right
                && e.clientY >= titleRect.top && e.clientY <= titleRect.bottom
              if (inTitle && titleRect) {
                sendToStudentView({
                  type: 'mouse-click',
                  syncAnchor: `slide-title-${currentIndex}`,
                  relX: Math.max(0, Math.min(1, (e.clientX - titleRect.left) / titleRect.width)),
                  relY: Math.max(0, Math.min(1, (e.clientY - titleRect.top) / titleRect.height)),
                })
                return
              }
              const relX = (e.clientX - lr.left) / lr.width
              const relY = (e.clientY - lr.top) / lr.height
              sendToStudentView({
                type: 'mouse-click',
                slideContentPane: true,
                slidePointerBody: false,
                pointerSlideIndex: currentIndex,
                relX: Math.max(0, Math.min(1, relX)),
                relY: Math.max(0, Math.min(1, relY)),
              })
              return
            }
          }
        }
      }
      return
    }
    const handlePointerMove = bindLatestPointerFrame(sendPointerMove)
    let lastTouchClickAt = 0
    const handleTouchPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return
      lastTouchClickAt = Date.now()
      sendPointerClick(e)
    }
    const handleMouseDown = (e: MouseEvent) => {
      if (Date.now() - lastTouchClickAt < 700) return
      sendPointerClick(e)
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handleTouchPointerDown)
    window.addEventListener('mousedown', handleMouseDown)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handleTouchPointerDown)
      window.removeEventListener('mousedown', handleMouseDown)
    }
  }, [sendToStudentView, visualFullscreenOpen, infographicFullscreenOpen, quizPopupOpen, worksheetId, leftPanelMode, activeVisualInfographic, slideViewMode])

  useEffect(() => {
    if (!studentViewOpened) return
    if (phoneFollowerId) return
    if (slideViewMode !== 'single') return
    const el = teacherSlideContentLayoutRef.current
    if (!el) return
    const emit = () => {
      const w = Math.round(el.getBoundingClientRect().width / 8) * 8
      const prose = Array.from(el.querySelectorAll('[data-pointer-prose-root]')).find((node) => {
        if (!(node instanceof HTMLElement)) return false
        const rect = node.getBoundingClientRect()
        return rect.width > 40 && rect.height > 8
      }) as HTMLElement | undefined
      const proseW = prose ? Math.round(prose.clientWidth / 8) * 8 : 0
      if (w > 0) {
        const sig = `${w}|${proseW}`
        if (layoutWireSigRef.current === sig) return
        layoutWireSigRef.current = sig
        sendTickToStudent(
          'slide-content-layout',
          { type: 'slide-content-layout', layoutW: w, proseW },
          120
        )
      }
    }
    emit()
    const ro = new ResizeObserver(() => emit())
    ro.observe(el)
    return () => ro.disconnect()
  }, [studentViewOpened, phoneFollowerId, slideViewMode, sendToStudentView, currentIndex])

  useEffect(() => {
    const wasOpen = expandedImageWasOpenRef.current
    expandedImageWasOpenRef.current = visualFullscreenOpen
    if (visualFullscreenOpen) return
    const alignTop = wasOpen
    const chain = !worksheetId && studentCurriculumRemoteMode === 'markdown-all' && slideViewMode === 'single'
    if (!alignTop && !chain) return
    if (alignTop) {
      chainImageLockRef.current = Date.now() + 900
      setChainImageSlideIndex(currentIndex)
    }
    if (narrowTeacherLayout) chainProgrammaticScrollUntilRef.current = Date.now() + 520
    const scrollToSlide = () => {
      const container = teacherSlideContentPaneRef.current
      if (!container) return
      const el = chain ? document.getElementById(`teacher-chain-slide-${currentIndex}`) : null
      if (!(el instanceof HTMLElement)) {
        if (alignTop) container.scrollTo({ top: 0, behavior: 'auto' })
        return
      }
      const cRect = container.getBoundingClientRect()
      const eRect = el.getBoundingClientRect()
      const elTop = eRect.top - cRect.top + container.scrollTop
      const bias = alignTop ? 8 : Math.max(56, Math.round(container.clientHeight * 0.18))
      const extra = alignTop ? 0 : Math.max(16, Math.min(180, Math.round(eRect.height * 0.1)))
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight)
      chainProgrammaticScrollUntilRef.current = Date.now() + 900
      container.scrollTo({
        top: Math.min(maxScroll, Math.max(0, elTop - bias + extra)),
        behavior: alignTop || narrowTeacherLayout ? 'auto' : 'smooth',
      })
    }
    const timers = [window.setTimeout(scrollToSlide, alignTop ? 0 : 80)]
    if (alignTop) timers.push(window.setTimeout(scrollToSlide, 160))
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [worksheetId, studentCurriculumRemoteMode, slideViewMode, currentIndex, slides.length, narrowTeacherLayout, visualFullscreenOpen])

  useEffect(() => {
    if (slideViewMode !== 'single') return
    if (!studentViewOpened && !phoneFollowerId) return
    const scrollEl = teacherSlideContentPaneRef.current
    if (!scrollEl) return
    const readAnchor = () => {
      const paneRect = scrollEl.getBoundingClientRect()
      const line = paneRect.top + scrollEl.clientTop + 1
      const midX = paneRect.left + Math.min(scrollEl.clientWidth * 0.5, Math.max(24, scrollEl.clientWidth - 28))
      const relOf = (el: HTMLElement) => {
        const r = el.getBoundingClientRect()
        if (r.height < 1) return 0
        return (line - r.top) / r.height
      }
      const pack = (el: HTMLElement) => {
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
        const slideIndex = Number(el.getAttribute('data-teacher-chain-slide'))
        if (Number.isFinite(slideIndex)) {
          return { type: 'chain-pane-scroll', anchor: 'card', slideIndex, rel }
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
          const card = node.closest('[data-teacher-chain-slide]') as HTMLElement | null
          if (card && scrollEl.contains(card)) {
            const packed = pack(card)
            if (packed) return packed
          }
        }
        return null
      }
      const hit = fromPoint()
      if (hit) return hit
      let nextTop = Infinity
      let nextEl: HTMLElement | null = null
      scrollEl.querySelectorAll('[data-pointer-sync-id], [data-teacher-chain-slide]').forEach((node) => {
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
        if (r.bottom > line && r.height > 1) {
          return { type: 'chain-pane-scroll', anchor: 'layout', rel: (line - r.top) / r.height }
        }
      }
      return { type: 'chain-pane-scroll', anchor: 'start', rel: 0 }
    }
    const emit = () => {
      if (Date.now() < chainProgrammaticScrollUntilRef.current) return
      if (Date.now() >= localChainScrollHostUntilRef.current) return
      const msg = readAnchor() as {
        anchor?: string
        slideIndex?: number
        blockIndex?: number
        syncId?: string
        rel?: number
      }
      const anchor = String(msg.anchor ?? '')
      const slideIndex = typeof msg.slideIndex === 'number' ? msg.slideIndex : null
      const blockIndex = typeof msg.blockIndex === 'number' ? msg.blockIndex : null
      const syncId = typeof msg.syncId === 'string' ? msg.syncId : ''
      const rel = typeof msg.rel === 'number' && Number.isFinite(msg.rel) ? msg.rel : 0
      const prev = chainScrollWireRef.current
      const sameAnchor =
        !!prev &&
        prev.anchor === anchor &&
        prev.slideIndex === slideIndex &&
        prev.blockIndex === blockIndex &&
        prev.syncId === syncId
      const relSlack = 0.02
      if (sameAnchor && Math.abs(prev.rel - rel) < relSlack) return
      chainScrollWireRef.current = { anchor, slideIndex, blockIndex, syncId, rel }
      sendTickToStudent('chain-pane-scroll', { ...msg, gesture: true } as Record<string, unknown>, 48)
    }
    let gestureUntil = 0
    const markGesture = () => {
      gestureUntil = Date.now() + 800
    }
    const emitScroll = () => {
      if (Date.now() < chainProgrammaticScrollUntilRef.current) return
      if (Date.now() > gestureUntil) return
      localChainScrollHostUntilRef.current = Date.now() + 1600
      emit()
    }
    scrollEl.addEventListener('wheel', markGesture, { passive: true })
    scrollEl.addEventListener('touchmove', markGesture, { passive: true })
    scrollEl.addEventListener('pointerdown', markGesture)
    scrollEl.addEventListener('keydown', markGesture)
    scrollEl.addEventListener('scroll', emitScroll, { passive: true })
    return () => {
      scrollEl.removeEventListener('wheel', markGesture)
      scrollEl.removeEventListener('touchmove', markGesture)
      scrollEl.removeEventListener('pointerdown', markGesture)
      scrollEl.removeEventListener('keydown', markGesture)
      scrollEl.removeEventListener('scroll', emitScroll)
    }
  }, [studentViewOpened, phoneFollowerId, slideViewMode, studentCurriculumRemoteMode, currentIndex, sendToStudentView])

  useEffect(() => {
    if (worksheetId || studentCurriculumRemoteMode !== 'markdown-all' || slideViewMode !== 'single') return
    const scrollEl = teacherSlideContentPaneRef.current
    if (!scrollEl) return
    const readSlideAtTop = () => {
      if (Date.now() < chainImageLockRef.current) return
      const pane = scrollEl.getBoundingClientRect()
      const cards = (Array.from(scrollEl.querySelectorAll('[data-teacher-chain-slide]')) as HTMLElement[]).map((el) => {
        const rect = el.getBoundingClientRect()
        return {
          index: Number(el.getAttribute('data-teacher-chain-slide')),
          top: rect.top,
          bottom: rect.bottom,
        }
      })
      const found = pickChainImageSlideIndex(cards, pane.top, pane.bottom)
      if (found == null) return
      setChainImageSlideIndex((prev) => (prev === found ? prev : found))
    }
    readSlideAtTop()
    scrollEl.addEventListener('scroll', readSlideAtTop, { passive: true })
    const paneSize = new ResizeObserver(readSlideAtTop)
    paneSize.observe(scrollEl)
    return () => {
      scrollEl.removeEventListener('scroll', readSlideAtTop)
      paneSize.disconnect()
    }
  }, [worksheetId, studentCurriculumRemoteMode, slideViewMode, currentIndex, slides.length])

  useEffect(() => {
    if (worksheetId || studentCurriculumRemoteMode !== 'markdown-all' || slideViewMode !== 'single') return
    const left = teacherLeftColumnScrollRef.current
    const slidePane = teacherSlideContentPaneRef.current
    if (!left || !slidePane) return
    const onWheel = (event: WheelEvent) => {
      if (leftPanelMode === 'whiteboard' || leftPanelMode === 'curriculum') return
      if (slidePane.contains(event.target as Node)) return
      slidePane.scrollTop += event.deltaY
      event.preventDefault()
    }
    let leftScrollFrame = 0
    const onLeftScroll = () => {
      if (leftPanelMode !== 'curriculum') return
      if (Date.now() < chainImageLockRef.current) return
      if (leftScrollFrame) return
      leftScrollFrame = window.requestAnimationFrame(() => {
        leftScrollFrame = 0
        syncLeftCurriculumToChain()
      })
    }
    const syncLeftCurriculumToChain = () => {
      const sectionsNow = content ? splitCurriculumSections(content) : []
      if (sectionsNow.length === 0 || slides.length === 0) return
      const paneTop = left.getBoundingClientRect().top + 8
      let sectionIndex = 0
      let best = Infinity
      sectionRefs.current.forEach((el, i) => {
        if (!el) return
        const dist = Math.abs(el.getBoundingClientRect().top - paneTop)
        if (dist < best) {
          best = dist
          sectionIndex = i
        }
      })
      const limit = Math.max(0, Math.min(currentIndex, slides.length - 1))
      let slideIdx = 0
      let bestDist = Infinity
      for (let i = 0; i <= limit; i += 1) {
        const dist = Math.abs(getSectionIndexForSlide(sectionsNow, slides, i) - sectionIndex)
        if (dist < bestDist) {
          bestDist = dist
          slideIdx = i
        }
      }
      setChainImageSlideIndex((prev) => (prev === slideIdx ? prev : slideIdx))
      const card = document.getElementById(`teacher-chain-slide-${slideIdx}`)
      if (!card) return
      const cRect = slidePane.getBoundingClientRect()
      const eRect = card.getBoundingClientRect()
      const top = eRect.top - cRect.top + slidePane.scrollTop
      const bias = Math.max(56, Math.round(slidePane.clientHeight * 0.18))
      const nextTop = Math.max(0, top - bias)
      if (Math.abs(slidePane.scrollTop - nextTop) < 24) return
      chainImageLockRef.current = Date.now() + 280
      slidePane.scrollTo({ top: nextTop, behavior: 'auto' })
    }
    left.addEventListener('wheel', onWheel, { passive: false })
    left.addEventListener('scroll', onLeftScroll, { passive: true })
    return () => {
      if (leftScrollFrame) window.cancelAnimationFrame(leftScrollFrame)
      left.removeEventListener('wheel', onWheel)
      left.removeEventListener('scroll', onLeftScroll)
    }
  }, [worksheetId, studentCurriculumRemoteMode, slideViewMode, leftPanelMode, content, slides, currentIndex])

  const studentSlideWindowIsLive = useCallback((w: Window | null): w is Window => {
    if (!w || w.closed) return false
    try {
      const kind = worksheetId ? 'worksheet' : 'curriculum'
      const path = w.location.pathname || ''
      const syncOk = new URLSearchParams(w.location.search || '').get('sync') === presentationSyncId
      return isPathMatchingStudentSlideKind(path, kind) && syncOk && w.document.readyState === 'complete'
    } catch {
      return false
    }
  }, [worksheetId, presentationSyncId])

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
    void placeStudentWindowOnDisplay(w).catch(() => {})
    try {
      w.postMessage({ type: 'request-projector-mode' }, window.location.origin)
    } catch { /* ignore */ }
  }, [])

  const flushPendingProjector = useCallback((w: Window | null) => {
    if (!projectorPendingRef.current) return
    if (!w || w.closed) return
    projectorPendingRef.current = false
    activateStudentProjector(w)
  }, [activateStudentProjector])
  flushPendingProjectorRef.current = flushPendingProjector

  const openStudentViewNow = useCallback(() => {
    if (typeof window === 'undefined') return null
    warmDisplayPermission()
    const { url: baseSlideUrl, windowName } = getStudentSlideWindowConfig(!!worksheetId)
    const urlWithSync = studentSlideUrlWithSync(baseSlideUrl, presentationSyncId)
    const kind = worksheetId ? 'worksheet' : 'curriculum'
    const { win: targetWin, navigated } = openStudentSlidePopup({
      existing: studentViewWindowRef.current,
      urlWithSync,
      windowName,
      kind,
      syncId: presentationSyncId,
    })
    if (!targetWin) {
      setStudentViewOpened(false)
      setStudentViewerReady(false)
      setPhoneRemoteOpen(false)
      projectorPendingRef.current = false
      toast({
        title: tr('Không mở được giao diện học sinh', 'Cannot open student view', '无法打开学生界面', '生徒画面を開けません', '학생 화면을 열 수 없습니다'),
        description: tr('Trình duyệt đã chặn popup hoặc quyền focus cửa sổ.', 'Popup or window-focus permission was blocked by browser.', '浏览器阻止了弹窗或窗口聚焦权限。', 'ブラウザがポップアップまたはフォーカス権限をブロックしました。', '브라우저가 팝업 또는 창 포커스 권한을 차단했습니다.'),
        variant: 'destructive',
      })
      return null
    }
    studentViewWindowRef.current = targetWin
    setStudentViewOpened(true)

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
        sendCurriculumDataToStudent(slidesRef.current.length > 0 ? slidesRef.current : slides, currentIndex)
        if (worksheetId || curriculumId) {
          targetWin.postMessage(
            {
              type: 'worksheet-answer-reveal',
              worksheetAnswerReveal: answerRevealProgress,
              worksheetAnswerTypingEnabled: answerTypingEnabled,
              currentIndex,
              blockIndex: activeBlockIndexRef.current,
            },
            window.location.origin
          )
        }
        targetWin.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' }, window.location.origin)
        targetWin.postMessage(
          { type: 'slide-go', index: currentIndex, blockIndex: activeBlockIndexRef.current },
          window.location.origin
        )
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
        if (infographicFullscreenOpen) {
          targetWin.postMessage({ type: 'infographic-fullscreen-open' }, window.location.origin)
        } else {
          targetWin.postMessage({ type: 'infographic-fullscreen-close' }, window.location.origin)
        }
        if (whiteboardFullscreenOpenRef.current) {
          targetWin.postMessage({ type: 'student-curriculum-left-pane', pane: 'whiteboard' }, window.location.origin)
          targetWin.postMessage({ type: 'whiteboard-sync', ...serializeWhiteboardSnapshot(whiteboardStateRef.current) }, window.location.origin)
          targetWin.postMessage({ type: 'whiteboard-fullscreen-open' }, window.location.origin)
        } else {
          targetWin.postMessage({ type: 'whiteboard-fullscreen-close' }, window.location.origin)
        }
        if (curriculumFullscreenOpenRef.current) {
          const scroller = findVisibleCurriculumFsScroller()
          targetWin.postMessage(
            {
              type: 'curriculum-fullscreen-open',
              ...curriculumFsPayloadRef.current,
              ...(scroller ? { scroll: readCurriculumFullscreenScroll(scroller) } : {}),
            },
            window.location.origin
          )
        } else {
          targetWin.postMessage({ type: 'curriculum-fullscreen-close' }, window.location.origin)
        }
        targetWin.postMessage({ type: 'teacher-timer-sync', seconds: teacherTimerSeconds, running: teacherTimerRunning }, window.location.origin)
      } catch {
        /* ignore postMessage errors */
      }
    }
    lastStudentWirePayloadRef.current = ''
    sendState()
    setTimeout(sendState, 300)
    if (!navigated) flushPendingProjector(targetWin)
    return targetWin
  }, [sendCurriculumDataToStudent, content, topic, currentIndex, curriculumId, slideMode, personalViewSubMode, hasOriginalSlides, slides, teacherTimerSeconds, teacherTimerRunning, visualFullscreenOpen, teacherExpandedCellIndex, infographicFullscreenOpen, toast, tr, worksheetId, answerRevealProgress, answerTypingEnabled, toStudentSlidePayload, presentationSyncId, studentCurriculumRemoteMode, activeVisualInfographic, lessonInfographic, leftPanelMode, infographicDrawStrokesBySlide, compactSlidesForStudentWire, flushPendingProjector])

  const shareStudentWindowToDisplay = useCallback(async (opts?: { silent?: boolean }): Promise<'shared' | 'no-display' | 'no-window' | 'failed'> => {
    if (!opts?.silent && curriculumId && !worksheetId && !studioSampleMode) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'tv_cast', lessonNo: activeLessonNo ?? 1 })
    }
    if (onlyOneDisplayConnected()) {
      if (!opts?.silent) setStudentDisplayShare('no-display')
      return 'no-display'
    }
    if (!opts?.silent) {
      warmDisplayPermission()
      setStudentDisplayShare('pending')
    }
    let target = studentViewWindowRef.current
    if (!target || target.closed) target = openStudentViewNow()
    if (!target || target.closed) {
      if (!opts?.silent) setStudentDisplayShare('no-window')
      return 'no-window'
    }
    const placed = await shareStudentWindowOnExternalDisplay(target)
    if (placed === 'shared') {
      setStudentCastOnTv(true)
      try { target.focus() } catch { /* ignore */ }
      try { target.postMessage({ type: 'request-projector-mode', action: 'enter' }, window.location.origin) } catch { /* ignore */ }
    }
    if (!opts?.silent) setStudentDisplayShare(placed)
    return placed
  }, [openStudentViewNow, curriculumId, worksheetId, studioSampleMode, activeLessonNo])

  const requestStudentWindowOnTv = useCallback(() => {
    if (deskLinkId) {
      void shareStudentWindowToDisplay()
      return
    }
    if (!phoneFollowerId) {
      openComputerLessonLinkRef.current()
      return
    }
    const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    tvRequestIdRef.current = requestId
    setStudentDisplayShare('pending')
    window.clearTimeout(tvRequestTimerRef.current)
    tvRequestTimerRef.current = window.setTimeout(() => {
      if (tvRequestIdRef.current !== requestId) return
      tvRequestIdRef.current = ''
      setStudentDisplayShare('failed')
    }, 8000)
    queueOtherTeacher({
      type: STUDENT_WINDOW_TO_TV,
      requestId,
      sentAt: Date.now(),
    })
  }, [deskLinkId, phoneFollowerId, queueOtherTeacher, shareStudentWindowToDisplay])

  useEffect(() => () => { window.clearTimeout(tvRequestTimerRef.current) }, [])

  const reviewLessonKey = curriculumId && activeLessonNo ? `${curriculumId}:${activeLessonNo}` : ''

  useEffect(() => {
    if (worksheetId || !reviewLessonKey || !curriculumId || !activeLessonNo || slides.length === 0) {
      setLessonReviewDone(false)
      return
    }
    const cached = readLessonReviewDone(currentUserId, curriculumId, activeLessonNo)
    const sessionDone = reviewedThisSessionRef.current.has(reviewLessonKey)
    setLessonReviewDone(cached || sessionDone)
    if (!currentUserId) return
    let cancelled = false
    const lessonNo = activeLessonNo
    const slideCount = slides.length
    void teacherHasReviewedLessonAction({ curriculumId, lessonNo, slideCount }).then(async (res) => {
      if (cancelled || !res || !('done' in res)) return
      if (res.done) {
        const pending = await lessonHasOpenSlideEditAction({ curriculumId, lessonNo })
        if (cancelled) return
        writeLessonReviewDone(currentUserId, curriculumId, lessonNo)
        reviewedThisSessionRef.current.add(reviewLessonKey)
        setLessonReviewDone(true)
        if (pending && 'open' in pending && pending.open) return
        if (reviewGateRef.current) {
          reviewGateRef.current = false
          setReviewIsGate(false)
          setExampleReviewOpen(false)
        }
        return
      }
      if (!reviewedThisSessionRef.current.has(reviewLessonKey) && !readLessonReviewDone(currentUserId, curriculumId, lessonNo)) {
        setLessonReviewDone(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [worksheetId, reviewLessonKey, curriculumId, activeLessonNo, slides.length, currentUserId])

  const prepareLessonReview = useCallback(() => {
    const cleaned = withoutAutoAddedReviewSlides(slidesRef.current)
    if (cleaned.length !== slidesRef.current.length) {
      slidesRef.current = cleaned
      setSlides(cleaned)
      setSlideTitles(cleaned.map((slide) => slide.title ?? ''))
      if (curriculumId) void persistSlidesRef.current(cleaned)
    }
    fullReviewRef.current = fullCurriculumMarkdown
  }, [curriculumId, fullCurriculumMarkdown])

  const openLessonReview = useCallback(() => {
    if (worksheetId || slidesRef.current.length === 0) return
    reviewGateRef.current = false
    setReviewIsGate(false)
    prepareLessonReview()
    setExampleReviewOpen(true)
  }, [worksheetId, prepareLessonReview])

  const lessonAlreadyReviewed = useCallback(() => {
    if (lessonReviewDoneRef.current) return true
    if (reviewLessonKey && reviewedThisSessionRef.current.has(reviewLessonKey)) return true
    return readLessonReviewDone(currentUserId, curriculumId, activeLessonNo)
  }, [reviewLessonKey, currentUserId, curriculumId, activeLessonNo])

  const launchStudentWindowAfterGate = useCallback(() => {
    const opened = openStudentViewNow()
    if (!curriculumId || !activeLessonNo) return
    void (async () => {
      const pending = await lessonHasOpenSlideEditAction({ curriculumId, lessonNo: activeLessonNo })
      if (!(pending && 'open' in pending && pending.open)) return
      if (opened && !opened.closed) {
        try { opened.close() } catch { /* ignore */ }
      }
      if (studentViewWindowRef.current === opened) studentViewWindowRef.current = null
      setStudentViewOpened(false)
      setStudentViewerReady(false)
      setPhoneRemoteOpen(false)
      reviewGateRef.current = true
      setReviewIsGate(true)
      prepareLessonReview()
      setExampleReviewOpen(true)
    })()
  }, [openStudentViewNow, curriculumId, activeLessonNo, prepareLessonReview])

  const promptClassBeforeStudentWindow = useCallback(() => {
    if (worksheetId || studioSampleModeRef.current || !curriculumId || !lessonSubjectId || !lessonGradeLevelId) {
      return false
    }
    pendingOpenStudentAfterClassPickRef.current = true
    setAttachClasses([])
    setAttachClassLoading(true)
    setAttachClassOpen(true)
    void listClassesForTeaching(lessonSubjectId, lessonGradeLevelId)
      .then((rows) => {
        setAttachClasses(rows)
      })
      .catch(() => {
        setAttachClasses([])
      })
      .finally(() => {
        setAttachClassLoading(false)
      })
    return true
  }, [worksheetId, curriculumId, lessonSubjectId, lessonGradeLevelId])

  const openStudentView = useCallback(() => {
    if (curriculumId && !worksheetId && !studioSampleMode) {
      trackCurriculumSectionOpen({ curriculumId, sectionKey: 'student_view', lessonNo: activeLessonNo ?? 1 })
    }
    if (worksheetId || slidesRef.current.length === 0) {
      openStudentViewNow()
      return
    }
    if (!lessonAlreadyReviewed()) {
      reviewGateRef.current = true
      setReviewIsGate(true)
      prepareLessonReview()
      setExampleReviewOpen(true)
      return
    }
    if (promptClassBeforeStudentWindow()) return
    launchStudentWindowAfterGate()
  }, [curriculumId, worksheetId, studioSampleMode, activeLessonNo, lessonAlreadyReviewed, prepareLessonReview, openStudentViewNow, promptClassBeforeStudentWindow, launchStudentWindowAfterGate])

  const showAnswerBoard = useCallback(async (href: string) => {
    if (phoneFollowerIdRef.current) {
      const id = phoneFollowerIdRef.current
      await fetch('/api/giao-trinh/phone-remote/command', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        keepalive: true,
        body: JSON.stringify({ id, commands: [{ type: 'answer-card-show', href }] }),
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
  }, [])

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

  const viewOpenedStudentView = useCallback(() => {
    if (typeof window === 'undefined') return
    const targetWin = studentViewWindowRef.current
    if (!targetWin || targetWin.closed) {
      studentViewWindowRef.current = null
      setStudentViewOpened(false)
      setStudentViewerReady(false)
      setPhoneRemoteOpen(false)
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
  }, [toast, tr])

  const sendNotesToParent = useCallback((value: string) => {
    if (window.opener) window.opener.postMessage({ type: 'update-notes', slideIndex: currentIndex, teacherNotes: value }, window.location.origin)
  }, [currentIndex])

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
        teacherNotes: String(s.teacherNotes ?? '').trim(),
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
      if (!res.ok || !data?.markers?.length) {
        if (data?.code === 'INSUFFICIENT_CREDITS') {
          toast({
            title: tr('Không đủ credits', 'Not enough credits', '积分不足', 'クレジット不足', '크레딧 부족'),
            description: tr(
              'Mỗi câu trên slide tính 0,2 credit. Câu này không có bản lưu để dùng lại.',
              'Each slide question costs 0.2 credit. It is not reused from a saved copy.',
              '每道幻灯片题目收取 0.2 积分。这道题不会从已存副本复用。',
              'スライドの問題は1問0.2クレジットです。保存済みからは再利用しません。',
              '슬라이드 문항은 문항당 0.2크레딧입니다. 저장된 복사본으로 재사용하지 않습니다.',
            ),
            variant: 'destructive',
          })
        }
        return
      }
      if (data.creditsCharged && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('credits-updated'))
      }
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
  }, [slides, topic, curriculumId, sendCurriculumDataToStudent, toast, tr])

  const sendUpdateSlideBlocks = useCallback((slideIndex: number, blocks: Array<{ header?: string; content?: string }>) => {
    if (window.opener) window.opener.postMessage({ type: 'update-slide-blocks', slideIndex, blocks }, window.location.origin)
  }, [])

  const updateSlideBlocksAndPersist = useCallback((slideIndex: number, newBlocks: Array<{ header?: string; content?: string }>, contentOverride?: string) => {
    if (bilingualModeRef.current) {
      toast({
        title: isEnglishLessonSubject
          ? tr('Hãy tắt chế độ Song ngữ để chỉnh sửa bản gốc Tiếng Anh.', 'Turn off Bilingual mode before editing the original English slide.', '请先关闭双语模式再编辑英语原稿。', '英語原稿を編集するにはバイリンガル表示をオフにしてください。', '원본 영어 슬라이드를 편집하려면 이중 언어 모드를 꺼주세요.')
          : tr('Hãy tắt chế độ Song ngữ để chỉnh sửa bản gốc Tiếng Việt.', 'Turn off Bilingual mode before editing the original Vietnamese slide.', '请先关闭双语模式再编辑越南语原稿。', 'ベトナム語原稿を編集するにはバイリンガル表示をオフにしてください。', '원본 베트남어 슬라이드를 편집하려면 이중 언어 모드를 꺼주세요.'),
        duration: 2500,
      })
      return
    }
    const updated = slides.map((sl, i) =>
      i === slideIndex ? { ...sl, blocks: newBlocks, ...(contentOverride !== undefined ? { content: contentOverride } : {}) } : sl
    )
    setSlides(updated)
    if (curriculumId) void persistSlidesRef.current(updated)
    sendUpdateSlideBlocks(slideIndex, newBlocks)
    sendCurriculumDataToStudent(updated)
  }, [slides, curriculumId, sendUpdateSlideBlocks, sendCurriculumDataToStudent, toast, tr, isEnglishLessonSubject])

  const handleToggleBilingualMode = useCallback(async () => {
    if (worksheetId || bilingualLoading) return
    const englishPrimary = isEnglishCurriculumSubject(lessonSubjectId)
    const currentlyShowingBilingual = bilingualModeRef.current || hasNativeBilingualRef.current
    if (currentlyShowingBilingual) {
      // Tắt Song ngữ: nếu là slide đã bật bổ sung -> khôi phục bản gốc; nếu là slide có sẵn song ngữ -> ẩn ngôn ngữ phụ.
      if (bilingualModeRef.current && vietnameseSlidesBeforeBilingualRef.current) {
        const original = vietnameseSlidesBeforeBilingualRef.current
        bilingualModeRef.current = false
        setBilingualMode(false)
        vietnameseSlidesBeforeBilingualRef.current = null
        setSlides(original)
        sendCurriculumDataToStudent(original)
        return
      }
      const currentBilingual = slidesRef.current
      if (currentBilingual && currentBilingual.length > 0) {
        nativeBilingualSlidesRef.current = currentBilingual
        const primaryOnly = englishPrimary
          ? stripBilingualVietnameseFromSlides(currentBilingual)
          : stripBilingualEnglishFromSlides(currentBilingual)
        bilingualModeRef.current = false
        hasNativeBilingualRef.current = false
        setBilingualMode(false)
        setSlides(primaryOnly)
        sendCurriculumDataToStudent(primaryOnly)
      }
      return
    }

    // Bật Song ngữ: nếu slide đã có sẵn bản song ngữ trong ref -> bật lại ngay không cần gọi API.
    if (nativeBilingualSlidesRef.current && nativeBilingualSlidesRef.current.length > 0) {
      const restored = nativeBilingualSlidesRef.current
      nativeBilingualSlidesRef.current = null
      bilingualModeRef.current = true
      hasNativeBilingualRef.current = true
      setBilingualMode(true)
      setSlides(restored)
      sendCurriculumDataToStudent(restored)
      return
    }

    // Chưa có song ngữ -> kiểm tra DB cache hoặc tự sinh bổ sung & lưu DB dùng chung.
    const baseSlides = slidesRef.current
    if (!baseSlides || baseSlides.length === 0) return
    setBilingualLoading(true)
    try {
      const res = await fetch('/api/curriculum-english/bilingual-slides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          curriculumId: curriculumId ?? null,
          lessonNo: activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1,
          subjectId: lessonSubjectId || null,
          gradeLevelId: lessonGradeLevelId || null,
          topic,
          slides: baseSlides,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        slides?: SlideItem[]
        cached?: boolean
        persisted?: boolean
        error?: string
      }
      if (!res.ok || !Array.isArray(data.slides) || data.slides.length === 0) {
        toast({
          title:
            data.error ||
            (englishPrimary
              ? tr('Không bật được phụ đề Tiếng Việt cho slide Tiếng Anh.', 'Unable to enable Vietnamese subtitles for English slides.', '无法为英语课件开启越南语字幕。', '英語スライドのベトナム語字幕を有効にできません。', '영어 슬라이드 베트남어 자막을 켤 수 없습니다.')
              : tr('Không chuyển được sang Song ngữ Việt Anh.', 'Unable to switch to Bilingual Vietnamese–English.', '无法切换为越英双语。', 'ベトナム語・英語バイリンガルに切替できません。', '베트남어-영어 이중 언어로 전환할 수 없습니다.')),
          variant: 'destructive',
          duration: 3000,
        })
        return
      }
      vietnameseSlidesBeforeBilingualRef.current = baseSlides
      bilingualModeRef.current = true
      setBilingualMode(true)
      setSlides(data.slides)
      sendCurriculumDataToStudent(data.slides)
      toast({
        title: englishPrimary
          ? data.cached
            ? tr('Đã bật phụ đề Tiếng Việt (từ kho dùng chung)', 'Vietnamese subtitles enabled (from shared cache)', '已开启越南语字幕（来自共享缓存）', 'ベトナム語字幕オン（共有キャッシュ）', '베트남어 자막 켜짐(공유 캐시)')
            : tr('Đã bật & lưu Song ngữ Anh Việt vào kho dùng chung', 'Bilingual EN–VI saved to shared cache', '已开启并保存英越双语至共享库', '英越バイリンガル版を共有DBに保存しました', '영-베 이중 언어 공유 DB 저장 완료')
          : data.cached
            ? tr('Đã bật Song ngữ Việt Anh (từ kho dùng chung)', 'Bilingual mode enabled (from shared cache)', '已开启越英双语（来自共享缓存）', 'バイリンガル表示オン（共有キャッシュ）', '이중 언어 모드 켜짐(공유 캐시)')
            : tr('Đã bật & lưu Song ngữ Việt Anh vào kho dùng chung', 'Bilingual slides saved to shared cache', '已开启并保存双语课件至共享库', 'バイリンガル版を共有DBに保存しました', '이중 언어 슬라이드 공유 DB 저장 완료'),
        duration: 2400,
      })
    } catch {
      toast({
        title: englishPrimary
          ? tr('Lỗi kết nối khi bật phụ đề Tiếng Việt.', 'Network error while enabling Vietnamese subtitles.', '开启越南语字幕时网络出错。', 'ベトナム語字幕の切替中に通信エラーが発生しました。', '베트남어 자막 전환 중 네트워크 오류.')
          : tr('Lỗi kết nối khi bật Song ngữ Việt Anh.', 'Network error while enabling bilingual slides.', '开启双语课件时网络出错。', 'バイリンガル切替中に通信エラーが発生しました。', '이중 언어 전환 중 네트워크 오류.'),
        variant: 'destructive',
        duration: 3000,
      })
    } finally {
      setBilingualLoading(false)
    }
  }, [
    activeLessonNo,
    bilingualLoading,
    curriculumId,
    lessonGradeLevelId,
    lessonSubjectId,
    sendCurriculumDataToStudent,
    toast,
    topic,
    tr,
    worksheetId,
  ])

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
  }, [slides, curriculumId, sendUpdateSlideBlocks, sendCurriculumDataToStudent, toast, tr, isEnglishLessonSubject])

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
    const syncLocale = () => {
      const next = getWebLocaleFromCookie()
      if (next !== uiLocaleRef.current) {
        uiLocaleRef.current = next
        setUiLocale(next)
      }
    }
    syncLocale()
    const onFocus = () => syncLocale()
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncLocale()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    // Fallback poll kept sparse to avoid idle churn.
    const timer = window.setInterval(syncLocale, 15000)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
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

  const teacherWindowMessageHandlerRef = useRef<(e: MessageEvent) => void>(() => {})
  teacherWindowMessageHandlerRef.current = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      if (e.data?.type === 'student-viewer-ready') {
        const src = e.source
        if (src && src !== window && typeof (src as Window).closed === 'boolean' && !(src as Window).closed) {
          studentViewWindowRef.current = src as Window
          setStudentViewOpened(true)
        }
        setStudentViewerReady(true)
        flushPendingProjectorRef.current(studentViewWindowRef.current)
        sendToStudentViewRef.current({
          type: 'infographic-draw-sync',
          strokesBySlide: infographicDrawStrokesRef.current,
        })
        if (!worksheetId && leftPanelMode === 'whiteboard') {
          deliverStudentWindow({ type: 'student-curriculum-left-pane', pane: 'whiteboard' })
        }
        deliverStudentWindow({
          type: 'whiteboard-sync',
          ...serializeWhiteboardSnapshot(whiteboardStateRef.current),
        })
      }
      if (e.data?.type === 'request-curriculum' && e.source) {
        try {
          const src = e.source as Window
          studentViewWindowRef.current = src
          setStudentViewOpened(true)
          const compactedSlides = compactSlidesForStudentWire(slides, currentIndex)
          const wireContent = compactedSlides.length > 0 ? '' : content
          src.postMessage(
            {
              type: 'curriculum-data',
              wireId: `${typingClientIdRef.current}:${syncSeqRef.current++}`,
              __syncSeq: syncSeqRef.current++,
              fullSlide: fullSlideRef.current,
              content: wireContent,
              topic,
              currentIndex,
              blockIndex: activeBlockIndexRef.current,
              curriculumId: curriculumId ?? null,
              subjectId: lessonSubjectId || null,
              teacherGender: teacherVoiceGenderRef.current,
              englishAssistEnabled: bilingualModeRef.current || hasNativeBilingualRef.current,
              gradeLevelId: lessonGradeLevelId || null,
              slideMode: slideMode ?? null,
              personalViewSubMode,
              hasOriginalSlides,
              slides: compactedSlides.map((s, i) => toStudentSlidePayload(s, i)),
              slideGalleryUrls: slides.map((item) => expandedSlideGalleryUrl(
                item,
                infographicSourceView,
                lessonInfographic?.imageUrl,
                curriculumInfographic?.imageUrl,
                activeVisualInfographic,
              )),
              worksheetId: !!worksheetId,
              ...(!worksheetId
                ? {
                    studentCurriculumRightMode: studentCurriculumRemoteMode,
                    teacherSlideLeftPane: teacherSlideLeftPaneFromMode(leftPanelMode, currentVisualShowsInfographic),
                  }
                : {}),
              ...(!worksheetId && activeVisualInfographic ? { curriculumInfographic: activeVisualInfographic } : {}),
              ...(!worksheetId && lessonInfographic ? { lessonInfographic } : {}),
              slideInkPen: inkFrameRef.current,
            },
            window.location.origin
          )
          if (worksheetId || curriculumId) {
            src.postMessage(
              {
                type: 'worksheet-answer-reveal',
                worksheetAnswerReveal: answerRevealProgress,
                worksheetAnswerTypingEnabled: answerTypingEnabled,
              },
              window.location.origin
            )
          }
          src.postMessage({ type: 'presentation-mode', mode: 'slide-interaction' }, window.location.origin)
          if (!worksheetId && leftPanelMode === 'whiteboard') {
            const wb = whiteboardStateRef.current
            src.postMessage({ type: 'student-curriculum-left-pane', pane: 'whiteboard' }, window.location.origin)
            src.postMessage({ type: 'whiteboard-sync', ...serializeWhiteboardSnapshot(wb) }, window.location.origin)
          }
          if (whiteboardFullscreenOpenRef.current) {
            src.postMessage({ type: 'whiteboard-fullscreen-open' }, window.location.origin)
          } else if (curriculumFullscreenOpenRef.current) {
            const scroller = findVisibleCurriculumFsScroller()
            src.postMessage(
              {
                type: 'curriculum-fullscreen-open',
                ...curriculumFsPayloadRef.current,
                ...(scroller ? { scroll: readCurriculumFullscreenScroll(scroller) } : {}),
              },
              window.location.origin
            )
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
        setInfographicFullscreenOpen(false)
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
      if (e.data?.type === 'infographic-fullscreen-open' && e.data?.fromStudent && e.source === studentViewWindowRef.current) {
        setVisualFullscreenOpen(false)
        setTeacherExpandedCellIndex(null)
        setInfographicFullscreenOpen(true)
      }
      if (e.data?.type === 'infographic-fullscreen-close') {
        setInfographicFullscreenOpen(false)
        if (e.data?.returnTeacher) {
          try {
            window.focus()
          } catch {
            /* ignore */
          }
        }
      }
      if (e.data?.type === 'whiteboard-fullscreen-close') {
        setWhiteboardFullscreenOpen(false)
      }
      if (e.data?.type === 'curriculum-fullscreen-close') {
        setCurriculumFullscreenOpen(false)
      }
      if (e.data?.type === 'curriculum-fullscreen-scroll' && e.data?.fromStudent && e.source === studentViewWindowRef.current && curriculumFullscreenOpenRef.current) {
        const scroller = findVisibleCurriculumFsScroller()
        if (scroller) {
          curriculumFsRemoteScrollUntilRef.current = Date.now() + 220
          applyCurriculumFullscreenScroll(scroller, {
            scrollRatio: typeof e.data.scrollRatio === 'number' ? e.data.scrollRatio : undefined,
            sectionIndex: typeof e.data.sectionIndex === 'number' ? e.data.sectionIndex : undefined,
            sectionOffsetPx: typeof e.data.sectionOffsetPx === 'number' ? e.data.sectionOffsetPx : undefined,
          })
        }
      }
      if (e.data?.type === 'infographic-draw-start' && typeof e.data?.slideIndex === 'number' && e.data?.stroke && (e.source === studentViewWindowRef.current || e.data?.fromStudent === true)) {
        const stroke = e.data.stroke as InfographicDrawStroke
        if (stroke && typeof stroke.id === 'string' && Array.isArray(stroke.points)) {
          upsertInfographicStroke(e.data.slideIndex, {
            id: stroke.id,
            tool: stroke.tool === 'eraser' ? 'eraser' : 'pen',
            color: typeof stroke.color === 'string' ? stroke.color : '#ef4444',
            sizeNorm: typeof stroke.sizeNorm === 'number' ? Math.max(0.001, stroke.sizeNorm) : 0.004,
            points: stroke.points.map((p) => ({ u: clamp01(Number(p.u) || 0), v: clamp01(Number(p.v) || 0) })),
          })
          if (e.data.fromStudent === true) publishSessionCommandRef.current({ ...e.data, fromStudent: false })
        }
      }
      if (
        e.data?.type === 'infographic-draw-point' &&
        typeof e.data?.slideIndex === 'number' &&
        typeof e.data?.strokeId === 'string' &&
        e.data?.point &&
        (e.source === studentViewWindowRef.current || e.data?.fromStudent === true)
      ) {
        appendInfographicStrokePoint(e.data.slideIndex, e.data.strokeId, {
          u: clamp01(Number(e.data.point.u) || 0),
          v: clamp01(Number(e.data.point.v) || 0),
        })
        if (e.data.fromStudent === true) publishSessionCommandRef.current({ ...e.data, fromStudent: false })
      }
      if (
        e.data?.type === 'infographic-draw-points' &&
        typeof e.data?.slideIndex === 'number' &&
        typeof e.data?.strokeId === 'string' &&
        Array.isArray(e.data?.points) &&
        (e.source === studentViewWindowRef.current || e.data?.fromStudent === true)
      ) {
        const points = (e.data.points as Array<{ u?: number; v?: number }>).map((p) => ({
          u: clamp01(Number(p?.u) || 0),
          v: clamp01(Number(p?.v) || 0),
        }))
        appendInfographicStrokePoints(e.data.slideIndex, e.data.strokeId, points)
        if (e.data.fromStudent === true) publishSessionCommandRef.current({ ...e.data, fromStudent: false })
      }
      if (e.data?.type === 'infographic-draw-end' && typeof e.data?.slideIndex === 'number' && e.data?.stroke && (e.source === studentViewWindowRef.current || e.data?.fromStudent === true)) {
        const stroke = e.data.stroke as InfographicDrawStroke
        if (stroke && typeof stroke.id === 'string' && Array.isArray(stroke.points)) {
          upsertInfographicStroke(e.data.slideIndex, {
            id: stroke.id,
            tool: stroke.tool === 'eraser' ? 'eraser' : 'pen',
            color: typeof stroke.color === 'string' ? stroke.color : '#ef4444',
            sizeNorm: typeof stroke.sizeNorm === 'number' ? Math.max(0.001, stroke.sizeNorm) : 0.004,
            points: stroke.points.map((p) => ({ u: clamp01(Number(p.u) || 0), v: clamp01(Number(p.v) || 0) })),
          })
          if (e.data.fromStudent === true) publishSessionCommandRef.current({ ...e.data, fromStudent: false })
        }
      }
      if (e.data?.type === 'infographic-draw-clear' && typeof e.data?.slideIndex === 'number' && (e.source === studentViewWindowRef.current || e.data?.fromStudent === true)) {
        clearInfographicStrokes(e.data.slideIndex)
        if (e.data.fromStudent === true) publishSessionCommandRef.current({ ...e.data, fromStudent: false })
      }
      if (e.data?.type === 'infographic-draw-undo' && typeof e.data?.slideIndex === 'number' && (e.source === studentViewWindowRef.current || e.data?.fromStudent === true)) {
        undoInfographicStroke(e.data.slideIndex)
        if (e.data.fromStudent === true) publishSessionCommandRef.current({ ...e.data, fromStudent: false })
      }
      if (e.data?.type === 'infographic-draw-sync' && e.data?.strokesBySlide && e.source === studentViewWindowRef.current) {
        const incoming = e.data.strokesBySlide as Record<string, InfographicDrawStroke[]>
        const normalized: Record<number, InfographicDrawStroke[]> = {}
        for (const [k, list] of Object.entries(incoming ?? {})) {
          const idx = Number(k)
          if (!Number.isFinite(idx) || !Array.isArray(list)) continue
          normalized[idx] = list
            .filter((s) => s && typeof s.id === 'string' && Array.isArray(s.points))
            .map((s) => ({
              id: s.id,
              tool: s.tool === 'eraser' ? 'eraser' : 'pen',
              color: typeof s.color === 'string' ? s.color : '#ef4444',
              sizeNorm: typeof s.sizeNorm === 'number' ? Math.max(0.001, s.sizeNorm) : 0.004,
              points: s.points.map((p) => ({ u: clamp01(Number(p.u) || 0), v: clamp01(Number(p.v) || 0) })),
            }))
        }
        setInfographicDrawStrokesBySlide((prev) => foldInfographicStrokesToCurriculumKey({ ...prev, ...normalized }))
      }
      if (e.data?.type === 'set-auto-play' && typeof e.data?.value === 'boolean' && e.source && e.source !== window) {
        studentViewWindowRef.current = e.source as Window
        setStudentViewOpened(true)
        setRemoteAutoPlay(e.data.value)
        sendToStudentViewRef.current({ type: 'set-auto-play', value: e.data.value })
      }
      if (
        e.data?.type === 'set-auto-play-interval' &&
        typeof e.data?.ms === 'number' &&
        e.data.ms >= 1000 &&
        e.source &&
        e.source !== window
      ) {
        setRemoteAutoPlayIntervalMs(e.data.ms)
        sendToStudentViewRef.current({ type: 'set-auto-play-interval', ms: e.data.ms })
      }
      if (e.data?.type === 'slide-go' && typeof e.data?.index === 'number' && e.source === studentViewWindowRef.current && typeof e.data?.wireId !== 'string') {
        const idx = Math.max(0, Math.min(e.data.index, slides.length - 1))
        const prevIdx = currentIndexRef.current
        const prevBlock = activeBlockIndexRef.current
        const block = typeof e.data.blockIndex === 'number'
          ? Math.max(0, Math.floor(e.data.blockIndex))
          : (idx === prevIdx ? prevBlock : 0)
        slideFollowHoldRef.current = { index: idx, until: Date.now() + 900 }
        commitCurrentSlideDraft()
        if (!worksheetId && idx === prevIdx && block > prevBlock) {
          const leaving = presentationBlocks(slidesRef.current[prevIdx])[prevBlock]
          if (leaving) {
            const total = blockTypingSegmentCount(leaving, { worksheetPresentation: false, hasCurriculumSegmentTyping: true })
            const key = `${prevIdx}-${prevBlock}`
            const prevRev = answerRevealProgressRef.current
            if ((prevRev[key] ?? 0) < total) commitRevealRef.current({ ...prevRev, [key]: total }, true)
          }
        }
        claimTypingDriver()
        if (idx !== prevIdx) blockNavRef.current = true
        activeBlockIndexRef.current = block
        setActiveBlockIndex(block)
        setCurrentIndex(idx)
        publishSessionCommandRef.current({ type: 'slide-go', index: idx, blockIndex: block })
        if (!worksheetId && curriculumId && idx === prevIdx) {
          publishSessionCommandRef.current(buildTypingMessage(true, { reveal: answerRevealProgressRef.current }))
        }
      }
      if (
        e.data?.type === 'student-curriculum-right-mode-changed' &&
        (e.data?.mode === 'markdown-all' || e.data?.mode === 'single-slide') &&
        e.source === studentViewWindowRef.current
      ) {
        setStudentCurriculumRemoteMode('markdown-all')
        publishSessionCommandRef.current({ type: 'student-curriculum-right-mode', mode: 'markdown-all' })
      }
      if (e.data?.type === 'presentation-full-slide' && typeof e.data.full === 'boolean' && e.source === studentViewWindowRef.current) {
        if (e.data.full !== fullSlideRef.current) {
          fullSlideRef.current = e.data.full
          setFullSlide(e.data.full)
          publishSessionCommandRef.current({ type: 'presentation-full-slide', full: e.data.full })
        }
      }
      if (
        !worksheetId &&
        e.data?.type === 'student-curriculum-left-pane-changed' &&
        (e.data?.pane === 'infographic' || e.data?.pane === 'visual' || e.data?.pane === 'whiteboard') &&
        e.source === studentViewWindowRef.current
      ) {
        if (e.data.pane === 'whiteboard') {
          setLeftPanelMode('whiteboard')
        } else if (e.data.pane === 'infographic') {
          manualInfographicPinRef.current = null
          setInfographicSourceView('slide')
          setLeftPanelMode('visual')
        } else {
          manualInfographicPinRef.current = chainImageSlideIndexRef.current
          setInfographicSourceView('visual')
          setLeftPanelMode('visual')
        }
      }
      if (e.data?.type === 'quiz-popup-open' && typeof e.data?.value === 'boolean' && e.source === studentViewWindowRef.current) {
        if (e.data.value) {
          openQuizPopupFresh(typeof e.data.slideIndex === 'number' ? e.data.slideIndex : undefined)
        } else {
          setQuizPopupOpen(false)
          setQuizFocusSlideIndex(null)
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
        placeRemotePointerRef.current(e.data, e.data.type === 'mouse-click')
        queueOtherTeacherRef.current(e.data)
      }
      if (e.data?.type === 'chain-pane-scroll' && e.data?.fromStudent && e.source === studentViewWindowRef.current) {
        applyTeacherChainScrollRef.current(e.data)
        queueOtherTeacherRef.current(e.data)
      }
      if (e.data?.type === 'curriculum-data') {
        // Trong Slide Studio, trang này là nguồn dữ liệu chính — không để tab opener cũ ghi đè lại giáo trình/tiết đang chọn.
        if (studioPropsRef.current && e.source === window.opener) return
        const fromKnownWindow =
          e.source === window.opener || (studentViewWindowRef.current != null && e.source === studentViewWindowRef.current)
        if (!fromKnownWindow) return
        let incomingKey = ''
        try {
          const incomingSlides = Array.isArray(e.data.slides)
            ? (e.data.slides as Array<Record<string, unknown>>)
            : []
          const incomingSlideDigest = incomingSlides
            .map((s) => {
              const blocks = Array.isArray(s.blocks)
                ? s.blocks.length
                : 0
              return [
                fastHashText(String(s.title ?? '')),
                blocks,
                fastHashText(String(s.imageUrl ?? '')),
                fastHashText(String(s.visualEmbed ?? '')),
              ].join(':')
            })
            .join(',')
          incomingKey = [
            'curriculum-data',
            fastHashText(String(e.data.content ?? '')),
            fastHashText(String(e.data.topic ?? '')),
            Number(e.data.currentIndex ?? 0),
            String(e.data.curriculumId ?? ''),
            String(e.data.lessonNo ?? ''),
            String(e.data.slideMode ?? ''),
            String(e.data.personalViewSubMode ?? ''),
            e.data.hasOriginalSlides ? 1 : 0,
            e.data.worksheetId ? 1 : 0,
            String(e.data.studentCurriculumRightMode ?? ''),
            String(e.data.teacherSlideLeftPane ?? ''),
            fastHashText(String(e.data.curriculumInfographic?.imageUrl ?? '')),
            fastHashText(String(e.data.lessonInfographic?.imageUrl ?? '')),
            incomingSlideDigest,
          ].join('|')
        } catch {
          incomingKey = ''
        }
        if (incomingKey && incomingKey === lastIncomingCurriculumPayloadRef.current) return
        if (incomingKey) lastIncomingCurriculumPayloadRef.current = incomingKey

        const incomingCurriculumId = typeof e.data.curriculumId === 'string' ? e.data.curriculumId : null
        const incomingLessonNo = Number.isFinite(Number(e.data.lessonNo))
          ? Math.max(1, Math.floor(Number(e.data.lessonNo)))
          : null
        const sl = Array.isArray(e.data.slides) ? e.data.slides : []
        const incomingContent = typeof e.data.content === 'string' ? e.data.content : ''
        const incomingHasMaterial = incomingContent.trim().length > 0 || sl.length > 0
        const currentHasMaterial = content.trim().length > 0 || slidesRef.current.length > 0
        // Tránh payload rỗng từ tab trung gian làm "rơi" trang GV về màn Tải giáo trình.
        if (!incomingHasMaterial && currentHasMaterial) return

        if (typeof e.data.subjectId === 'string' && e.data.subjectId.trim()) {
          setLessonSubjectId(e.data.subjectId.trim())
        }
        if (typeof e.data.gradeLevelId === 'string' && e.data.gradeLevelId.trim()) {
          setLessonGradeLevelId(e.data.gradeLevelId.trim())
        }
        setContent(incomingContent)
        setFullCurriculumMarkdown(
          typeof e.data.fullCurriculumMarkdown === 'string'
            ? e.data.fullCurriculumMarkdown
            : ''
        )
        setTopic(e.data.topic ?? '')
        if (!phoneSessionIdRef.current && !phoneFollowerIdRef.current) setCurrentIndex(e.data.currentIndex ?? 0)
        setCurriculumId(incomingCurriculumId)
        if (e.data.topicMode === true) setTopicLesson(true)
        else if (e.data.topicMode === false) setTopicLesson(false)
        setActiveLessonNo(incomingLessonNo)
        const mode = e.data.slideMode === 'personal' || e.data.slideMode === 'shared' || e.data.slideMode === 'original' ? e.data.slideMode : null
        setSlideMode(mode)
        if (mode === null) {
          setSlideTitles([])
          setSlides([])
          slidesRef.current = []
          setLessonInfographic(undefined)
          hasHydratedFromCurriculumRef.current = false
          return
        }
        if ((mode === 'personal' || mode === 'shared') && prevSlideModeRef.current !== mode) setSlideViewMode('single')
        prevSlideModeRef.current = mode
        setPersonalViewSubMode(e.data.personalViewSubMode === 'original' || e.data.personalViewSubMode === 'current' ? e.data.personalViewSubMode : 'current')
        setHasOriginalSlides(Boolean(e.data.hasOriginalSlides))
        if (Object.prototype.hasOwnProperty.call(e.data, 'curriculumInfographic')) {
          const ci = e.data.curriculumInfographic as SlideInfographic | null | undefined
          if (ci && typeof ci === 'object' && typeof ci.imageUrl === 'string') setCurriculumInfographic(ci)
          else setCurriculumInfographic(undefined)
        }
        if (Object.prototype.hasOwnProperty.call(e.data, 'lessonInfographic')) {
          const li = e.data.lessonInfographic as SlideInfographic | null | undefined
          if (li && typeof li === 'object' && typeof li.imageUrl === 'string') setLessonInfographic(li)
          else setLessonInfographic(undefined)
        }
        if (Object.prototype.hasOwnProperty.call(e.data ?? {}, 'infographicDrawStrokesBySlide')) {
          const incoming = e.data.infographicDrawStrokesBySlide as Record<string, InfographicDrawStroke[]> | undefined
          const normalized: Record<number, InfographicDrawStroke[]> = {}
          for (const [k, list] of Object.entries(incoming ?? {})) {
            const idx = Number(k)
            if (!Number.isFinite(idx) || !Array.isArray(list)) continue
            normalized[idx] = list
              .filter((s) => s && typeof s.id === 'string' && Array.isArray(s.points))
              .map((s) => ({
                id: s.id,
                tool: s.tool === 'eraser' ? 'eraser' : 'pen',
                color: typeof s.color === 'string' ? s.color : '#ef4444',
                sizeNorm: typeof s.sizeNorm === 'number' ? Math.max(0.001, s.sizeNorm) : 0.004,
                points: s.points.map((p) => ({ u: clamp01(Number(p.u) || 0), v: clamp01(Number(p.v) || 0) })),
              }))
          }
          setInfographicDrawStrokesBySlide((prev) => foldInfographicStrokesToCurriculumKey({ ...prev, ...normalized }))
        }
        const sanitizedSlides = withoutAutoAddedReviewSlides(sl.map((s: SlideItem) => normalizeSlideVisualInputs(s))).map((slide, index) => {
          if (String(slide.assistantImage?.imageUrl ?? '').trim()) return slide
          const prev = slidesRef.current[index]
          if (!prev || String(prev.title ?? '') !== String(slide.title ?? '')) return slide
          if (!String(prev.assistantImage?.imageUrl ?? '').trim()) return slide
          return { ...slide, assistantImage: prev.assistantImage }
        })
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

  useEffect(() => {
    const onMessage = (e: MessageEvent) => teacherWindowMessageHandlerRef.current(e)
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    if (worksheetId) return
    if (layoutPaneRef.current) {
      layoutPaneRef.current = false
      panePublishReadyRef.current = true
      return
    }
    if (!studentViewOpened && !phoneSessionId && !phoneFollowerId) return
    if (!panePublishReadyRef.current) {
      panePublishReadyRef.current = true
      return
    }
    const pane =
      leftPanelMode === 'whiteboard'
        ? 'whiteboard'
        : leftPanelMode === 'curriculum' || leftPanelMode === 'slide'
          ? 'visual'
          : infographicSourceView === 'visual'
            ? teacherSlideLeftPaneFromMode(leftPanelMode, currentVisualShowsInfographic)
            : 'infographic'
    publishSessionCommand({
      type: 'student-curriculum-left-pane',
      pane,
      panel: leftPanelMode,
      source: infographicSourceView,
    })
    if (leftPanelMode === 'whiteboard') {
      const wb = whiteboardStateRef.current
      publishSessionCommand({
        type: 'whiteboard-sync',
        ...serializeWhiteboardSnapshot(wb),
      })
    }
  }, [worksheetId, studentViewOpened, currentVisualShowsInfographic, leftPanelMode, infographicSourceView, phoneSessionId, phoneFollowerId, publishSessionCommand])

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
  const curriculumFsPayload: CurriculumFullscreenPayload = {
    title: topic || (worksheetId ? tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트') : tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')),
    sections,
    content,
    highlightIndex,
    matchRangesBySection: sections.map((section) => getMatchRangesInSection(section, slideTextsForMatch)),
  }
  curriculumFsPayloadRef.current = curriculumFsPayload
  useEffect(() => {
    if (!curriculumFullscreenOpen) return
    const scroller = findVisibleCurriculumFsScroller()
    sendToStudentView({
      type: 'curriculum-fullscreen-open',
      ...curriculumFsPayloadRef.current,
      ...(scroller ? { scroll: readCurriculumFullscreenScroll(scroller) } : {}),
    })
  }, [curriculumFullscreenOpen, currentIndex, content, topic, highlightIndex, sendToStudentView])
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
    if (!visualFullscreenOpen && !infographicFullscreenOpen && !curriculumFullscreenOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (studioKeyboardPausedRef.current) return
      const el = e.target as HTMLElement | null
      const tag = (el?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || el?.isContentEditable) return
      if (visualFullscreenOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        goExpandedImage(e.key === 'ArrowRight' ? 1 : -1)
        return
      }
      if (e.key !== 'Escape') return
      if (visualFullscreenOpen) closeTeacherVisualFullscreen()
      if (infographicFullscreenOpen) closeTeacherInfographicFullscreen()
      if (curriculumFullscreenOpen) closeTeacherCurriculumFullscreen()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visualFullscreenOpen, infographicFullscreenOpen, curriculumFullscreenOpen, closeTeacherVisualFullscreen, closeTeacherInfographicFullscreen, closeTeacherCurriculumFullscreen, goExpandedImage])

  const replaceLessonTextOnce = (haystack: string, from: string, to: string) => replaceCurriculumExercise(haystack, from, to)

  const renderSlideQuizAction = (slideIndex: number, blocks: SlideItem['blocks'], opts?: { fullViewLabel?: boolean }) => {
    if (getQuizCount(blocks) < 1) {
      return (
        <div data-teacher-chrome>
        <Popover open={quizDifficultyPopoverSlide === slideIndex} onOpenChange={(o) => setQuizDifficultyPopoverSlide(o ? slideIndex : null)}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={quizGenLoading !== null}
              onMouseDown={(e) => e.stopPropagation()}
              className="text-xs text-violet-400 hover:text-violet-300 px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-400/30 flex items-center gap-1.5 transition-colors disabled:opacity-50"
              title={tr('Tạo câu hỏi trắc nghiệm', 'Generate quiz', '生成测验', 'クイズ作成', '퀴즈 생성')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {quizGenLoading === slideIndex ? (
                tr('Đang tạo...', 'Creating...', '创建中...', '作成中...', '생성 중...')
              ) : (
                <>
                  {tr('Tạo câu hỏi', 'Add quiz', '添加测验', 'クイズ追加', '퀴즈 추가')}
                  {slideQuizGenCreditSuffix}
                </>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-48 p-2" align="end">
            <p className="text-xs font-medium text-foreground mb-2">{tr('Chọn độ khó', 'Select difficulty', '选择难度', '難易度を選択', '난이도 선택')}</p>
            <div className="flex flex-col gap-1">
              {QUIZ_DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => void handleGenerateQuiz(slideIndex, d)}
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
        </div>
      )
    }
    return (
      <button
        type="button"
        data-pointer-sync-id={`slide-quiz-view-${slideIndex}`}
        onClick={() => openQuizPopupFresh(slideIndex)}
        className="text-xs text-violet-400 hover:text-violet-300 px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-400/30 flex items-center gap-1.5 transition-colors"
        title={tr('Xem câu hỏi trắc nghiệm', 'View quiz', '查看测验', 'クイズを見る', '퀴즈 보기')}
      >
        <ClipboardList className="h-3.5 w-3.5" />
        {opts?.fullViewLabel
          ? tr('Xem câu hỏi trắc nghiệm', 'View quiz', '查看测验', 'クイズを見る', '퀴즈 보기')
          : tr('Xem câu hỏi', 'View quiz', '查看测验', 'クイズを見る', '퀴즈 보기')}
      </button>
    )
  }

  const renderMobileBesideProposal = (slideIndex: number, blocks: SlideItem['blocks']) => {
    if (!narrowTeacherLayout || studentCurriculumRemoteMode !== 'markdown-all') return null
    return renderSlideQuizAction(slideIndex, blocks)
  }

  const renderPhoneTeacherControlBar = () => {
    if (!narrowTeacherLayout || !content || slides.length === 0) return null
    const slide = slides[currentIndex]
    const blks = !slide ? [] : (Array.isArray(slide.blocks) && slide.blocks.length ? slide.blocks : slide.content ? parseContentToBlocks(slide.content ?? '') : [])
    const typableIdx = typableSolutionBlockIndices(blks, answerRevealJumpOpts)
    const typableKeys: string[] = []
    const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
    const titleText = curriculumSlideTitleTypingText(currentIndex, slide?.title ?? '', numberedTitle)
    if (!worksheetId && curriculumId && worksheetAnswerSegmentCount(titleText) > 0) typableKeys.push(curriculumSlideTitleRevealKey(currentIndex))
    typableKeys.push(...typableIdx.map((bi) => `${currentIndex}-${bi}`))
    const typingOn = typableKeys.length > 0 && answerTypingEnabled[typableKeys[0]] !== false
    const slidePaused = typableKeys.length > 0 && typableKeys.every((k) => answerTypingPaused[k] === true)
    const dockBtn = 'flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border px-2 text-[11px] font-medium'
    const idle = 'border-white/35 bg-white/10 text-white'
    const on = 'border-amber-400/70 bg-amber-500/25 text-amber-100'
    return (
      <ScrollableToolbarRail
        className="shrink-0 border-t border-slate-800 bg-slate-950"
        scrollerClassName="px-2 py-1.5"
        fadeFromClass="from-slate-950"
        nudge={scrollHintShouldNudge}
        onOverflowChange={setPhoneDockOverflow}
        stopPropagation
      >
      <div
        data-control="phone-teacher-dock"
        className="flex w-max min-w-full shrink-0 items-center gap-1"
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
            const nextOn = !answerTypingSegmentsGloballyEnabled
            setAnswerTypingSegmentsGloballyEnabled(nextOn)
            setAnswerTypingPaused({})
            publishTypingState(true, { typingOn: nextOn, paused: {} })
          }}
        >
          {typingOn ? tr('Tắt gõ', 'Typing off', '关打字', 'OFF', '끔') : tr('Bật gõ', 'Typing on', '开打字', 'ON', '켬')}
        </button>
        <button
          type="button"
          disabled={!typingOn}
          className={cn(dockBtn, idle, 'disabled:opacity-40')}
          onClick={() => {
            const nextPaused = !slidePaused
            const n: Record<string, boolean> = { ...answerTypingPaused }
            for (const k of typableKeys) {
              if (nextPaused) n[k] = true
              else delete n[k]
            }
            setAnswerTypingPaused(n)
            publishTypingState(true, { paused: n })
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
        <button
          type="button"
          aria-pressed={desktopImageOpen}
          className={cn(dockBtn, desktopImageOpen ? on : idle)}
          onClick={() => {
            const nextOpen = !desktopImageOpen
            setDesktopImageOpen(nextOpen)
            claimTypingDriver()
            const reveal = { ...answerRevealProgressRef.current }
            if (nextOpen) {
              publishSessionCommand({ type: 'infographic-fullscreen-close' })
              publishSessionCommand({ type: 'presentation-mode', mode: 'slide-interaction' })
              publishSessionCommand({ type: 'visual-fullscreen-open', worksheetAnswerReveal: reveal })
            } else {
              publishSessionCommand({ type: 'visual-fullscreen-close', worksheetAnswerReveal: reveal })
            }
          }}
        >
          {desktopImageOpen
            ? tr('Đóng ảnh', 'Close image', '关闭图片', '画像を閉じる', '이미지 닫기')
            : tr('Mở ảnh', 'Open image', '打开图片', '画像を開く', '이미지 열기')}
        </button>
      </div>
      </ScrollableToolbarRail>
    )
  }

  commitWhiteboardRef.current = (next) => {
    whiteboardStateRef.current = next
    if (!whiteboardRemoteApplyRef.current && whiteboardLinkReadyRef.current) whiteboardDirtyRef.current = true
    setWhiteboardState(next)
  }
  applySharedWhiteboardRef.current = (raw) => {
    if (whiteboardDirtyRef.current) return
    if (!raw || typeof raw !== 'object') return
    const src = raw as { objects?: unknown; camera?: unknown; grid?: unknown; mode?: unknown; space3d?: unknown }
    const objects = sanitizeWhiteboardObjects(src.objects)
    const camera = sanitizeWhiteboardCamera(src.camera)
    const grid = typeof src.grid === 'boolean' ? src.grid : whiteboardStateRef.current.grid
    const mode = src.mode === '3d' ? '3d' as const : src.mode === '2d' ? '2d' as const : whiteboardStateRef.current.mode
    const space3d = src.space3d !== undefined ? sanitizeSpace3DState(src.space3d) : whiteboardStateRef.current.space3d
    const payload = { objects, camera, grid, ...(mode ? { mode } : {}), ...(space3d ? { space3d } : {}) }
    let sig = ''
    try {
      sig = JSON.stringify(payload)
    } catch {
      return
    }
    if (sig === whiteboardPostSigRef.current) return
    whiteboardRemoteApplyRef.current = true
    whiteboardPostSigRef.current = sig
    commitWhiteboardRef.current({
      ...whiteboardStateRef.current,
      ...payload,
      draft: whiteboardStateRef.current.draft,
    })
    sendToStudentViewRef.current({
      type: 'whiteboard-sync',
      ...payload,
    })
  }
  const markWhiteboardLinkReady = () => {
    if (whiteboardLinkReadyRef.current) return
    whiteboardLinkReadyRef.current = true
    setWhiteboardLinkReady(true)
  }

  applyDeskSnapshotRef.current = (snap, index) => {
    if (snap.whiteboard) applySharedWhiteboardRef.current(snap.whiteboard)
    markWhiteboardLinkReady()
    const sl = Array.isArray(snap.slides) ? (snap.slides as SlideItem[]) : []
    const sanitized = withoutAutoAddedReviewSlides(sl.map((s) => normalizeSlideVisualInputs(s)))
    const incomingContent = typeof snap.content === 'string' ? snap.content : ''
    if (!incomingContent.trim() && sanitized.length === 0) return false
    setContent(incomingContent)
    setTopic(typeof snap.topic === 'string' ? snap.topic : '')
    if (typeof snap.curriculumId === 'string') setCurriculumId(snap.curriculumId)
    setActiveLessonNo(Number.isFinite(Number(snap.lessonNo)) ? Math.max(1, Math.floor(Number(snap.lessonNo))) : null)
    if (typeof snap.subjectId === 'string' && snap.subjectId.trim()) setLessonSubjectId(snap.subjectId.trim())
    if (typeof snap.gradeLevelId === 'string' && snap.gradeLevelId.trim()) setLessonGradeLevelId(snap.gradeLevelId.trim())
    const mode = snap.slideMode === 'personal' || snap.slideMode === 'shared' || snap.slideMode === 'original' ? snap.slideMode : null
    setSlideMode(mode)
    setPersonalViewSubMode(snap.personalViewSubMode === 'original' ? 'original' : 'current')
    setHasOriginalSlides(Boolean(snap.hasOriginalSlides))
    const ci = snap.curriculumInfographic
    if (ci && typeof ci === 'object' && typeof (ci as SlideInfographic).imageUrl === 'string') {
      setCurriculumInfographic(ci as SlideInfographic)
    }
    const li = snap.lessonInfographic
    if (li && typeof li === 'object' && typeof (li as SlideInfographic).imageUrl === 'string') {
      setLessonInfographic(li as SlideInfographic)
    }
    if (snap.studentCurriculumRightMode === 'markdown-all' || snap.studentCurriculumRightMode === 'single-slide') {
      setStudentCurriculumRemoteMode('markdown-all')
    }
    if (isInfographicSourceView(snap.infographicSourceView)) {
      manualInfographicPinRef.current = snap.infographicSourceView === 'slide' ? null : Math.max(0, Math.floor(index) || 0)
      keepInfographicPinRef.current = snap.infographicSourceView !== 'slide'
      layoutPaneRef.current = true
      setInfographicSourceView(snap.infographicSourceView)
    }
    setSlideTitles(sanitized.map((s) => s?.title ?? ''))
    setSlides(sanitized)
    slidesRef.current = sanitized
    hasHydratedFromCurriculumRef.current = true
    const max = Math.max(0, sanitized.length - 1)
    const idx = Math.max(0, Math.min(Math.floor(index) || 0, max))
    setCurrentIndex(idx)
    if (
      snap.leftPanelMode === 'curriculum' ||
      snap.leftPanelMode === 'slide' ||
      snap.leftPanelMode === 'visual' ||
      snap.leftPanelMode === 'infographic' ||
      snap.leftPanelMode === 'whiteboard'
    ) {
      layoutPaneRef.current = true
      setLeftPanelMode(snap.leftPanelMode)
    }
    if (typeof snap.fullSlide === 'boolean') {
      fullSlideRef.current = snap.fullSlide
      setFullSlide(snap.fullSlide)
    }
    if (typeof snap.remoteAutoPlay === 'boolean') setRemoteAutoPlay(snap.remoteAutoPlay)
    if (typeof snap.remoteAutoPlayIntervalMs === 'number' && snap.remoteAutoPlayIntervalMs >= 1000) {
      setRemoteAutoPlayIntervalMs(snap.remoteAutoPlayIntervalMs)
    }
    if (typeof snap.answerTypingSegmentsGloballyEnabled === 'boolean') {
      setAnswerTypingSegmentsGloballyEnabled(snap.answerTypingSegmentsGloballyEnabled)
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
    typingHydratedRef.current = true
    return true
  }

  phoneSnapshotRef.current = () => ({
    content,
    topic,
    currentIndex,
    curriculumId,
    lessonNo: activeLessonNo,
    subjectId: lessonSubjectId,
    gradeLevelId: lessonGradeLevelId,
    slideMode,
    personalViewSubMode,
    hasOriginalSlides,
    slides,
    slideGalleryUrls: slides.map((item) => expandedSlideGalleryUrl(
      item,
      infographicSourceView,
      lessonInfographic?.imageUrl,
      curriculumInfographic?.imageUrl,
      activeVisualInfographic,
    )),
    curriculumInfographic: curriculumInfographic ?? null,
    lessonInfographic: lessonInfographic ?? null,
    studentCurriculumRightMode: studentCurriculumRemoteMode,
    infographicSourceView,
    leftPanelMode,
    fullSlide,
    whiteboard: serializeWhiteboardSnapshot(whiteboardState),
    teacherTimerSeconds,
    teacherTimerRunning,
    remoteAutoPlay,
    remoteAutoPlayIntervalMs,
    answerRevealProgress,
    answerTypingPaused,
    answerVisibility,
    answerTypingSegmentsGloballyEnabled,
    answerTypingSpeedMs,
  })
  placeRemotePointerRef.current = (msg, click) => {
    if (msg.hide === true) {
      studentMouseRef.current?.hide()
      return
    }
    let point: { x: number; y: number } | null = null
    let anchorEl: HTMLElement | null = null
    if (msg.whiteboard === true) {
      point = clientPointForWhiteboardPointer(
        {
          boardChrome: msg.boardChrome === true,
          space3d: msg.space3d === true,
          dx3d: typeof msg.dx3d === 'number' ? msg.dx3d : undefined,
          dy3d: typeof msg.dy3d === 'number' ? msg.dy3d : undefined,
          relX: typeof msg.relX === 'number' ? msg.relX : undefined,
          relY: typeof msg.relY === 'number' ? msg.relY : undefined,
          worldX: typeof msg.worldX === 'number' ? msg.worldX : undefined,
          worldY: typeof msg.worldY === 'number' ? msg.worldY : undefined,
        },
        whiteboardStateRef.current.camera,
      )
    } else if (msg.curriculumFullscreen === true) {
      const currPt = clientPointForCurriculumFullscreenPointer({
        sectionIndex: typeof msg.sectionIndex === 'number' ? msg.sectionIndex : undefined,
        relX: typeof msg.relX === 'number' ? msg.relX : undefined,
        relY: typeof msg.relY === 'number' ? msg.relY : undefined,
      })
      if (currPt) {
        let rx = currPt.x
        let ry = currPt.y
        if (currPt.anchorEl) {
          const revealed = revealClientPointInScroller(currPt.scroller, rx, ry)
          if (revealed.scrolled) curriculumFsRemoteScrollUntilRef.current = Date.now() + 260
          rx = revealed.x
          ry = revealed.y
        }
        point = { x: rx, y: ry }
      }
    } else if (typeof msg.syncAnchor === 'string' && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
      const el = resolvePointerSyncElement(document, msg.syncAnchor)
      const rect = el?.getBoundingClientRect()
      if (rect && rect.width > 0 && rect.height > 0) {
        point = { x: rect.left + msg.relX * rect.width, y: rect.top + msg.relY * rect.height }
        if (!msg.syncAnchor.startsWith('student-mode-') && !msg.syncAnchor.startsWith('ctrl-')) anchorEl = el
      }
    } else if (msg.quizPopup === true && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
      const el = document.querySelector('[data-quiz-popup]') as HTMLElement | null
      const rect = el?.getBoundingClientRect()
      if (rect) point = { x: rect.right - msg.relX, y: rect.top + msg.relY }
    } else if (msg.slideContentPane === true && typeof msg.relX === 'number' && typeof msg.relY === 'number') {
      const gap = msg.chainGap === true ? teacherChainGapClientPoint(msg) : null
      const prose = gap ? null : teacherProseClientPoint(msg)
      if (gap) {
        point = { x: gap.x, y: gap.y }
        anchorEl = gap.el
      } else if (prose) {
        point = { x: prose.x, y: prose.y }
        anchorEl = prose.el
      } else {
        const el = teacherSlideContentLayoutRef.current ?? teacherSlideContentPaneRef.current
        const rect = el?.getBoundingClientRect()
        if (rect && rect.width > 0 && rect.height > 0) {
          point = { x: rect.left + msg.relX * rect.width, y: rect.top + msg.relY * rect.height }
          if (el && el !== teacherSlideContentPaneRef.current) anchorEl = el
        }
      }
    } else if (
      msg.visualFrame === true &&
      msg.imageCenter === true &&
      typeof msg.dxFromCenter === 'number' &&
      typeof msg.dyFromCenter === 'number' &&
      typeof msg.visW === 'number' &&
      typeof msg.visH === 'number'
    ) {
      const img = msg.cellIndex === -1
        ? teacherEmbeddedInfographicImgRef.current
        : (teacherVisualFrameRef.current ?? teacherEmbeddedVisualFrameRef.current)?.querySelector('img') ?? null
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
      const frame = teacherVisualFrameRef.current ?? teacherEmbeddedVisualFrameRef.current
      const rect = frame?.getBoundingClientRect()
      if (rect && rect.width > 0 && rect.height > 0) {
        point = { x: rect.left + msg.relX * rect.width, y: rect.top + msg.relY * rect.height }
      }
    } else if (typeof msg.x === 'number' && typeof msg.y === 'number') {
      point = { x: msg.x * (window.innerWidth || 1), y: msg.y * (window.innerHeight || 1) }
    }
    if (!point) return
    const scroller = scrollerContaining(anchorEl, [
      teacherSlideContentPaneRef.current,
      teacherLeftColumnScrollRef.current,
    ])
    if (scroller) {
      const prevProgrammatic = chainProgrammaticScrollUntilRef.current
      chainProgrammaticScrollUntilRef.current = Math.max(prevProgrammatic, Date.now() + 450)
      const revealed = revealClientPointInScroller(scroller, point.x, point.y)
      if (revealed.scrolled) remotePointerScrollUntilRef.current = Date.now() + 450
      else chainProgrammaticScrollUntilRef.current = prevProgrammatic
      point = { x: revealed.x, y: revealed.y }
    }
    if (click) {
      studentMouseRef.current?.moveTo(point.x, point.y, { snap: true })
      studentMouseRef.current?.pulseClick(point.x, point.y)
    } else {
      studentMouseRef.current?.moveTo(point.x, point.y)
    }
  }
  applyPhoneCommandRef.current = (msg) => {
    const type = typeof msg.type === 'string' ? msg.type : ''
    if (type === 'answer-card-show') {
      const href = typeof msg.href === 'string' ? msg.href : ''
      if (!phoneFollowerIdRef.current && href.startsWith('/lop/') && !href.includes('://')) {
        const existing = studentViewWindowRef.current
        if (existing && !existing.closed) {
          existing.location.href = href
          try { existing.focus() } catch { /* ignore */ }
        } else {
          const opened = openStudentUrlPopup(href, STUDENT_WINDOW_NAME_CURRICULUM)
          if (opened) studentViewWindowRef.current = opened
        }
      }
      return
    }
    const source = typeof msg.typingSource === 'string' ? msg.typingSource : ''
    const fromSelf = source !== '' && source === typingClientIdRef.current
    const fromOther = source !== '' && source !== typingClientIdRef.current
    const typingHeartbeat = isTypingHeartbeat(msg)
    if (fromOther && !typingHeartbeat && type !== 'mouse-pos' && type !== 'chain-pane-scroll' && type !== STUDENT_WINDOW_TO_TV && type !== STUDENT_WINDOW_TO_TV_RESULT) {
      typingDriverRef.current = false
    }
    const relayStudent = () => {
      deliverStudentWindow(msg)
    }
    if (fromSelf) return
    if (type === STUDENT_WINDOW_TO_TV) {
      if (phoneFollowerIdRef.current || !studentTvCommandIsLive(msg)) return
      const requestId = typeof msg.requestId === 'string' ? msg.requestId : ''
      if (!requestId) return
      void shareStudentWindowToDisplay({ silent: true }).then((result) => {
        queueOtherTeacherRef.current({
          type: STUDENT_WINDOW_TO_TV_RESULT,
          requestId,
          result,
          sentAt: Date.now(),
        })
      }).catch(() => {
        queueOtherTeacherRef.current({
          type: STUDENT_WINDOW_TO_TV_RESULT,
          requestId,
          result: 'failed',
          sentAt: Date.now(),
        })
      })
      return
    }
    if (type === STUDENT_WINDOW_TO_TV_RESULT) {
      if (!phoneFollowerIdRef.current || !studentTvCommandIsLive(msg)) return
      const requestId = typeof msg.requestId === 'string' ? msg.requestId : ''
      if (!requestId || requestId !== tvRequestIdRef.current) return
      tvRequestIdRef.current = ''
      window.clearTimeout(tvRequestTimerRef.current)
      const raw = msg.result
      const next: StudentTvNotice = raw === 'shared' || raw === 'no-display' || raw === 'no-window' || raw === 'failed' || raw === 'no-link'
        ? raw
        : 'no-display'
      setStudentDisplayShare(next)
      return
    }
    if (type === 'chain-pane-scroll') {
      if (msg.gesture !== true) return
      const studentPane = studentViewWindowRef.current
      if (msg.fromStudent === true && studentPane && !studentPane.closed) return
      applyTeacherChainScrollRef.current(msg)
      relayStudent()
      return
    }
    if (type === 'mouse-pos' || type === 'mouse-click') {
      placeRemotePointerRef.current(msg, type === 'mouse-click')
      relayStudent()
      return
    }
    if (type === 'worksheet-answer-reveal') {
      const exact = msg.control === true && msg.typingExact === true
      const paused = asBoolRecord(msg.worksheetAnswerTypingPaused)
      if (msg.control === true) {
        typingDriverRef.current = false
        if (typeof msg.typingOn === 'boolean') setAnswerTypingSegmentsGloballyEnabled(msg.typingOn)
        if (paused) setAnswerTypingPaused(paused)
        const visible = asBoolRecord(msg.answerVisibility)
        if (visible) setAnswerVisibility(visible)
        if (typeof msg.typingSpeedMs === 'number' && msg.typingSpeedMs >= 15 && msg.typingSpeedMs <= 180) {
          setAnswerTypingSpeedMs(msg.typingSpeedMs)
        }
      } else {
        if (typingDriverRef.current) return
        if (paused && Object.values(paused).some(Boolean)) setAnswerTypingPaused(paused)
        if (pausedKeysOnSlide(answerTypingPausedRef.current, currentIndexRef.current)) return
        if (typeof msg.typingSpeedMs === 'number' && msg.typingSpeedMs >= 15 && msg.typingSpeedMs <= 180) {
          setAnswerTypingSpeedMs(msg.typingSpeedMs)
        }
      }
      const reveal = asNumberRecord(msg.worksheetAnswerReveal)
      if (reveal && (msg.control === true || !pausedKeysOnSlide(answerTypingPausedRef.current, currentIndexRef.current))) {
        if (exact) {
          const merged = mergeTypingReveal(answerRevealProgressRef.current, reveal, true)
          typingAimRef.current = merged
          commitRevealRef.current(merged, true)
        } else if (!typingDriverRef.current) {
          typingAimRef.current = reveal
        }
      }
      relayStudent()
      return
    }
    if (type === 'slide-ink-pen') {
      inkDriveRef.current = false
      inkFrameRef.current = null
      relayStudent()
      return
    }
    if (type === 'slide-go' && typeof msg.index === 'number') {
      const max = Math.max(0, slidesRef.current.length - 1)
      const idx = Math.max(0, Math.min(Math.floor(msg.index), max))
      const block = typeof msg.blockIndex === 'number'
        ? Math.max(0, Math.floor(msg.blockIndex))
        : (idx === currentIndexRef.current ? activeBlockIndexRef.current : 0)
      const indexChanged = idx !== currentIndexRef.current
      slideFollowHoldRef.current = { index: idx, until: Date.now() + 900 }
      if (indexChanged) blockNavRef.current = true
      activeBlockIndexRef.current = block
      setActiveBlockIndex(block)
      setCurrentIndex(idx)
      if (indexChanged) sendCurriculumDataToStudent(slidesRef.current, idx)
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
        if (typeof msg.seconds === 'number' && Number.isFinite(msg.seconds)) {
          setTeacherTimerSeconds(Math.max(0, Math.floor(msg.seconds)))
        }
        if (typeof msg.running === 'boolean') setTeacherTimerRunning(msg.running)
      }
      relayStudent()
    } else if (
      type === 'student-curriculum-right-mode' &&
      (msg.mode === 'markdown-all' || msg.mode === 'single-slide')
    ) {
      setStudentCurriculumRemoteMode('markdown-all')
      deliverStudentWindow({ ...msg, type: 'student-curriculum-right-mode', mode: 'markdown-all' })
    } else if (type === 'student-curriculum-left-pane') {
      const nextSource = isInfographicSourceView(msg.source) ? msg.source : infographicSourceViewRef.current
      let nextPanel = leftPanelModeRef.current
      const panel = msg.panel
      if (panel === 'curriculum' || panel === 'slide' || panel === 'visual' || panel === 'infographic' || panel === 'whiteboard') {
        nextPanel = panel
      } else if (msg.pane === 'whiteboard') nextPanel = 'whiteboard'
      else if (msg.pane === 'infographic') nextPanel = 'infographic'
      else if (isTeacherLeftPaneWire(msg.pane)) nextPanel = 'visual'
      if (nextSource !== infographicSourceViewRef.current || nextPanel !== leftPanelModeRef.current) layoutPaneRef.current = true
      if (isInfographicSourceView(msg.source) && msg.source !== infographicSourceViewRef.current) {
        manualInfographicPinRef.current = msg.source === 'slide' ? null : chainImageSlideIndexRef.current
        infographicSourceViewRef.current = msg.source
        setInfographicSourceView(msg.source)
      }
      if (nextPanel !== leftPanelModeRef.current) {
        leftPanelModeRef.current = nextPanel
        setLeftPanelMode(nextPanel)
      }
      relayStudent()
    } else if (type === 'presentation-full-slide') {
      setFullSlide(msg.full === true)
      relayStudent()
    } else if (type === 'visual-fullscreen-open' || type === 'visual-fullscreen-close') {
      const imageOpen = type === 'visual-fullscreen-open'
      studentVisualOpenRef.current = imageOpen
      setDesktopImageOpen(imageOpen)
      if (phoneFollowerIdRef.current) return
      relayStudent()
    } else if (type === 'infographic-fullscreen-open') {
      setVisualFullscreenOpen(false)
      setTeacherExpandedCellIndex(null)
      setInfographicFullscreenOpen(true)
      relayStudent()
    } else if (type === 'infographic-fullscreen-close') {
      setInfographicFullscreenOpen(false)
      relayStudent()
    } else if (type === 'whiteboard-fullscreen-open') {
      setVisualFullscreenOpen(false)
      setInfographicFullscreenOpen(false)
      setCurriculumFullscreenOpen(false)
      setLeftPanelMode('whiteboard')
      setWhiteboardFullscreenOpen(true)
      relayStudent()
    } else if (type === 'whiteboard-fullscreen-close') {
      setWhiteboardFullscreenOpen(false)
      relayStudent()
    } else if (type === 'curriculum-fullscreen-open') {
      setVisualFullscreenOpen(false)
      setInfographicFullscreenOpen(false)
      setWhiteboardFullscreenOpen(false)
      setCurriculumFullscreenOpen(true)
      relayStudent()
    } else if (type === 'curriculum-fullscreen-close') {
      setCurriculumFullscreenOpen(false)
      relayStudent()
    } else if (type === 'curriculum-fullscreen-scroll') {
      const scroller = findVisibleCurriculumFsScroller()
      if (scroller) {
        curriculumFsRemoteScrollUntilRef.current = Date.now() + 220
        applyCurriculumFullscreenScroll(scroller, {
          scrollRatio: typeof msg.scrollRatio === 'number' ? msg.scrollRatio : undefined,
          sectionIndex: typeof msg.sectionIndex === 'number' ? msg.sectionIndex : undefined,
          sectionOffsetPx: typeof msg.sectionOffsetPx === 'number' ? msg.sectionOffsetPx : undefined,
        })
      }
      relayStudent()
    } else if (type === 'english-word-lookup-sync') {
      relayStudent()
    } else if (type === 'infographic-draw-start') {
      const stroke = readInfographicStroke(msg.stroke)
      if (typeof msg.slideIndex === 'number' && stroke) {
        skipInfographicSyncRef.current = true
        upsertInfographicStroke(msg.slideIndex, stroke)
      }
      relayStudent()
    } else if (type === 'infographic-draw-point' && typeof msg.slideIndex === 'number' && typeof msg.strokeId === 'string' && msg.point && typeof msg.point === 'object') {
      const point = msg.point as { u?: unknown; v?: unknown }
      skipInfographicSyncRef.current = true
      appendInfographicStrokePoint(msg.slideIndex, msg.strokeId, {
        u: clamp01(Number(point.u) || 0),
        v: clamp01(Number(point.v) || 0),
      })
      relayStudent()
    } else if (type === 'infographic-draw-points' && typeof msg.slideIndex === 'number' && typeof msg.strokeId === 'string' && Array.isArray(msg.points)) {
      skipInfographicSyncRef.current = true
      appendInfographicStrokePoints(msg.slideIndex, msg.strokeId, (msg.points as Array<{ u?: unknown; v?: unknown }>).map((p) => ({
        u: clamp01(Number(p?.u) || 0),
        v: clamp01(Number(p?.v) || 0),
      })))
      relayStudent()
    } else if (type === 'infographic-draw-undo' && typeof msg.slideIndex === 'number') {
      skipInfographicSyncRef.current = true
      undoInfographicStroke(msg.slideIndex)
      relayStudent()
    } else if (type === 'infographic-draw-clear' && typeof msg.slideIndex === 'number') {
      skipInfographicSyncRef.current = true
      clearInfographicStrokes(msg.slideIndex)
      relayStudent()
    } else if (type === 'infographic-draw-end') {
      const stroke = readInfographicStroke(msg.stroke)
      if (typeof msg.slideIndex === 'number' && stroke) {
        skipInfographicSyncRef.current = true
        upsertInfographicStroke(msg.slideIndex, stroke)
      }
      relayStudent()
      queueMicrotask(() => {
        deliverStudentWindow({
          type: 'infographic-draw-sync',
          strokesBySlide: infographicDrawStrokesRef.current,
          imageUrl: typeof msg.imageUrl === 'string' ? msg.imageUrl : '',
        })
      })
    } else if (type === 'infographic-draw-sync' && msg.strokesBySlide && typeof msg.strokesBySlide === 'object') {
      const incoming = msg.strokesBySlide as Record<string, InfographicDrawStroke[]>
      const normalized: Record<number, InfographicDrawStroke[]> = {}
      for (const [k, list] of Object.entries(incoming)) {
        const idx = Number(k)
        if (!Number.isFinite(idx) || !Array.isArray(list)) continue
        const strokes = list.map((item) => readInfographicStroke(item)).filter((item): item is InfographicDrawStroke => item !== null)
        normalized[idx] = strokes
      }
      skipInfographicSyncRef.current = true
      setInfographicDrawStrokesBySlide((prev) => foldInfographicStrokesToCurriculumKey({ ...prev, ...normalized }))
      relayStudent()
    } else if (type === 'quiz-popup-open' && typeof msg.value === 'boolean') {
      if (msg.value) {
        setQuizFocusSlideIndex(typeof msg.slideIndex === 'number' ? msg.slideIndex : null)
        setQuizPopupOpen(true)
      } else {
        setQuizPopupOpen(false)
        setQuizFocusSlideIndex(null)
      }
      relayStudent()
    } else if (type === 'whiteboard-sim' && typeof msg.sim === 'number' && Number.isFinite(msg.sim)) {
      figureSimHostRef.current = false
      followedFigureSimRef.current = msg.sim
      setFigureSimHost(false)
      relayStudent()
    } else if (isWhiteboardWireType(type)) {
      if (type === 'whiteboard-upsert' && msg.object && typeof msg.object === 'object') {
        const incoming = msg.object as { kind?: unknown; id?: unknown; params?: { run?: unknown; clock?: unknown; shift?: unknown; tune?: unknown } }
        if (incoming.kind === 'figure' && typeof incoming.id === 'string') {
          const prev = whiteboardStateRef.current.objects.find((item) => item.id === incoming.id)
          const prevParams = prev && prev.kind === 'figure' ? prev.params : null
          const nextParams = incoming.params
          const tuneChanged = JSON.stringify(prevParams?.tune ?? []) !== JSON.stringify(nextParams?.tune ?? [])
          const motion = !prevParams
            || prevParams.run !== nextParams?.run
            || prevParams.clock !== nextParams?.clock
            || prevParams.shift !== nextParams?.shift
            || tuneChanged
          if (motion) {
            figureSimHostRef.current = false
            setFigureSimHost(false)
          }
        }
      }
      if (type === 'whiteboard-3d-sync') {
        figureSimHostRef.current = false
        setFigureSimHost(false)
      }
      if (type === 'whiteboard-sync' && whiteboardDirtyRef.current) {
        relayStudent()
        return
      }
      whiteboardRemoteApplyRef.current = true
      const next = applyRemoteWhiteboard(whiteboardStateRef.current, msg)
      if (!whiteboardDirtyRef.current) {
        try {
          whiteboardPostSigRef.current = JSON.stringify(serializeWhiteboardSnapshot(next))
        } catch {
          whiteboardPostSigRef.current = ''
        }
      }
      commitWhiteboardRef.current(next)
      const board = whiteboardStateRef.current
      relayStudent()
      // Đồng bộ nét vẽ. Không đổi cột học sinh sang bảng trắng — chỉ nút Bảng trắng mới làm việc đó.
      if (type !== 'whiteboard-draft' && type !== 'whiteboard-camera' && type !== 'whiteboard-3d-camera') {
        deliverStudentWindow({
          type: 'whiteboard-sync',
          ...serializeWhiteboardSnapshot(board),
        })
      }
    } else {
      relayStudent()
    }
  }

  useEffect(() => {
    const id = phoneFollowerId || phoneSessionId
    if (!id) return
    const queue = createPhoneCommandQueue(id)
    phoneQueueRef.current = queue
    return () => {
      queue.stop()
      if (phoneQueueRef.current === queue) phoneQueueRef.current = null
    }
  }, [phoneFollowerId, phoneSessionId])

  const phoneLessonOnScreen = Boolean(phoneFollowerId && (content.trim() || slides.length > 0))
  useEffect(() => {
    if (!phoneLessonOnScreen || !phoneFollowerId) return
    let stop = false
    const send = () => {
      if (stop) return
      void fetch('/api/giao-trinh/phone-remote', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: phoneFollowerId, phoneReady: true, phoneBoot: phoneBootRef.current }),
      }).catch(() => { /* lần sau */ })
    }
    send()
    const again = window.setTimeout(send, 1200)
    return () => {
      stop = true
      window.clearTimeout(again)
    }
  }, [phoneLessonOnScreen, phoneFollowerId])

  useEffect(() => {
    if (!phoneSessionId || phoneFollowerId || !phoneRemoteOpen) return
    const nonce = Date.now()
    let stop = false
    const arm = () => {
      if (stop) return
      void fetch('/api/giao-trinh/phone-remote', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: phoneSessionId, qrWatch: nonce }),
      }).catch(() => { /* lần sau */ })
    }
    const tick = async () => {
      try {
        const res = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(phoneSessionId)}&live=1`, { credentials: 'same-origin', cache: 'no-store' })
        if (!res.ok || stop) return
        const data = await res.json().catch(() => null)
        if (!data?.ok || stop) return
        if (data.qrWatch !== nonce) {
          arm()
          return
        }
        const at = typeof data.phoneReadyServerAt === 'number' ? data.phoneReadyServerAt : 0
        const watchAt = typeof data.qrWatchAt === 'number' ? data.qrWatchAt : 0
        if (watchAt > 0 && at > watchAt) {
          setPhoneLinkReady(true)
          setPhoneRemoteOpen(false)
          sendToStudentView({ type: 'phone-remote-ready', id: phoneSessionId, phoneReadyServerAt: at })
        }
      } catch {
        /* lần sau kiểm tra tiếp */
      }
    }
    arm()
    void tick()
    const id = window.setInterval(() => { void tick() }, 300)
    return () => {
      stop = true
      window.clearInterval(id)
    }
  }, [phoneSessionId, phoneFollowerId, phoneRemoteOpen, sendToStudentView])

  useEffect(() => {
    if (phoneFollowerId || deskLinkId || typeof window === 'undefined') return
    try {
      if (window.sessionStorage.getItem(TEACHER_CAST_COMPUTER_KEY)) return
      const raw = window.sessionStorage.getItem('nano-teacher-phone-remote')
      if (!raw) return
      const saved = JSON.parse(raw) as { id?: string; loginUrl?: string }
      if (typeof saved.id === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(saved.id)) setPhoneSessionId(saved.id)
      if (typeof saved.loginUrl === 'string' && saved.loginUrl.includes('/giao-trinh/dien-thoai?k=')) {
        void phoneOpenableUrl(saved.loginUrl).then((url) => setPhoneLoginUrl(url))
      }
    } catch {
      /* bỏ bản nhớ hỏng */
    }
  }, [phoneFollowerId, deskLinkId])

  useEffect(() => {
    if (phoneFollowerId || typeof window === 'undefined' || !phoneSessionId) return
    try {
      window.sessionStorage.setItem('nano-teacher-phone-remote', JSON.stringify({
        id: phoneSessionId,
        loginUrl: phoneLoginUrl ?? '',
      }))
    } catch {
      /* tab không lưu được */
    }
  }, [phoneFollowerId, phoneSessionId, phoneLoginUrl])

  useEffect(() => {
    if (phoneFollowerId) return
    const onAsk = (data: { type?: string } | null) => {
      if (data?.type !== 'student-request-phone-remote') return
      if (deskLinkId && phoneSessionIdRef.current) {
        sendToStudentViewRef.current({
          type: 'phone-remote-bind',
          id: phoneSessionIdRef.current,
          phoneReady: phoneLinkReadyRef.current,
        })
        return
      }
      if (phoneSessionIdRef.current && phoneLoginUrlRef.current) {
        sendToStudentViewRef.current({
          type: 'phone-remote-login',
          id: phoneSessionIdRef.current,
          loginUrl: phoneLoginUrlRef.current,
        })
        return
      }
      setStudentPhoneAsk((n) => n + 1)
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
  }, [phoneFollowerId, deskLinkId, presentationSyncId])

  useEffect(() => {
    if (studentPhoneAsk === 0 || !phoneSessionId || !phoneLoginUrl || phoneFollowerId) return
    sendToStudentView({ type: 'phone-remote-login', id: phoneSessionId, loginUrl: phoneLoginUrl })
  }, [studentPhoneAsk, phoneSessionId, phoneLoginUrl, phoneFollowerId, sendToStudentView])

  useEffect(() => {
    if (deskLinkId || (!phoneRemoteOpen && studentPhoneAsk === 0) || phoneLoginUrl || phoneFollowerId) return
    let cancel = false
    setPhoneRemoteBusy(true)
    setPhoneRemoteError('')
    void (async () => {
      try {
        const res = await fetch('/api/giao-trinh/phone-remote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ snapshot: phoneSnapshotRef.current(), index: currentIndexRef.current }),
        })
        const data = await res.json().catch(() => null)
        if (cancel) return
        if (!res.ok || !data?.ok || typeof data.id !== 'string' || typeof data.secret !== 'string') {
          setPhoneRemoteError(res.status === 401
            ? tr('Đăng nhập tài khoản giáo viên rồi tạo mã.', 'Sign in as the teacher, then create the code.', '请先登录教师账号再生成二维码。', '教師アカウントでログインしてからコードを作成してください。', '교사 계정으로 로그인한 뒤 코드를 만드세요.')
            : tr('Không tạo được mã.', 'Could not create the code.', '无法生成二维码。', 'コードを作成できません。', '코드를 만들지 못했습니다.'))
          return
        }
        setPhoneSessionId(data.id)
        const loginUrl = await phoneOpenableUrl(`/giao-trinh/dien-thoai?k=${data.id}.${data.secret}`)
        if (cancel) return
        if (!loginUrl.startsWith('https://')) {
          setPhoneRemoteError(tr('Chưa đọc được đường Cloudflare.', 'The Cloudflare tunnel is not available.', '还没读到 Cloudflare 通道。', 'Cloudflare のトンネルを読めません。', 'Cloudflare 터널을 읽지 못했습니다.'))
          return
        }
        setPhoneLoginUrl(loginUrl)
      } catch {
        if (!cancel) {
          setPhoneRemoteError(tr('Không tạo được mã.', 'Could not create the code.', '无法生成二维码。', 'コードを作成できません。', '코드를 만들지 못했습니다.'))
        }
      } finally {
        if (!cancel) setPhoneRemoteBusy(false)
      }
    })()
    return () => { cancel = true }
  }, [deskLinkId, phoneRemoteOpen, studentPhoneAsk, phoneLoginUrl, phoneFollowerId, tr])

  useEffect(() => {
    if (!phoneSessionId || phoneFollowerId) return
    const send = () => sendToStudentView({ type: 'phone-remote-bind', id: phoneSessionId, phoneReady: phoneLinkReady })
    send()
    const id = window.setInterval(send, 2000)
    return () => window.clearInterval(id)
  }, [phoneSessionId, phoneFollowerId, phoneLinkReady, sendToStudentView])

  useEffect(() => {
    const remoteId = phoneSessionId || phoneFollowerId
    if (!remoteId) return
    let after = 0
    let stop = false
    let priming = true
    let busy = false
    const primedState = new Map<string, Record<string, unknown>>()
    let primedSlide: Record<string, unknown> | null = null
    const rememberHostCommand = (record: Record<string, unknown>) => {
      const commandType = typeof record.type === 'string' ? record.type : ''
      const key = commandType.startsWith('teacher-timer-') ? 'teacher-timer' : commandType
      if (
        key === 'teacher-timer' ||
        key === 'set-auto-play' ||
        key === 'set-auto-play-interval' ||
        key === 'student-curriculum-right-mode' ||
        key === 'student-curriculum-left-pane' ||
        key === 'infographic-draw-sync' ||
        key === 'answer-card-show'
      ) primedState.set(key, record)
    }
    const tick = async () => {
      if (busy || stop) return
      busy = true
      try {
        const res = await fetch(`/api/giao-trinh/phone-remote/command?id=${encodeURIComponent(remoteId)}&after=${after}`, { credentials: 'same-origin' })
        if (!res.ok) return
        const data = await res.json().catch(() => null)
        const list = Array.isArray(data?.commands) ? data.commands : []
        let lastSlide: Record<string, unknown> | null = null
        let lastTyping: Record<string, unknown> | null = null
        let lastTypingControl: Record<string, unknown> | null = null
        const fresh: Record<string, unknown>[] = []
        for (const item of list) {
          if (stop || !item || typeof item !== 'object') continue
          const n = Number((item as { n?: unknown }).n)
          if (Number.isFinite(n)) after = Math.max(after, n)
          const msg = (item as { msg?: unknown }).msg
          if (!msg || typeof msg !== 'object' || Array.isArray(msg)) continue
          const record = msg as Record<string, unknown>
          if (record.type === 'slide-go' && typeof record.index === 'number') lastSlide = record
          else if (record.type === 'worksheet-answer-reveal' && record.control === true) lastTypingControl = record
          else if (record.type === 'worksheet-answer-reveal') lastTyping = record
          else fresh.push(record)
        }
        const boardMsgs: Record<string, unknown>[] = []
        const restMsgs: Record<string, unknown>[] = []
        for (const msg of fresh) {
          const freshType = typeof msg.type === 'string' ? msg.type : ''
          const liveDraw = isWhiteboardWireType(freshType)
            || freshType === 'whiteboard-sim'
            || freshType.startsWith('infographic-draw-')
            || freshType === 'student-curriculum-left-pane'
            || freshType === 'presentation-full-slide'
          if (liveDraw) boardMsgs.push(msg)
          else restMsgs.push(msg)
        }
        for (const msg of boardMsgs) applyPhoneCommandRef.current(msg)
        if (priming) {
          for (const msg of restMsgs) {
            if (studentTvCommandIsLive(msg)) applyPhoneCommandRef.current(msg)
            else rememberHostCommand(msg)
          }
          if (lastSlide) primedSlide = lastSlide
          priming = false
          for (const msg of primedState.values()) applyPhoneCommandRef.current(msg)
          if (primedSlide) applyPhoneCommandRef.current(primedSlide)
          if (lastTyping) applyPhoneCommandRef.current(lastTyping)
          if (lastTypingControl) applyPhoneCommandRef.current(lastTypingControl)
          return
        }
        for (const msg of restMsgs) applyPhoneCommandRef.current(msg)
        if (lastSlide) applyPhoneCommandRef.current(lastSlide)
        if (lastTyping) applyPhoneCommandRef.current(lastTyping)
        if (lastTypingControl) applyPhoneCommandRef.current(lastTypingControl)
      } catch {
        /* mạng chập chờn, lần sau kéo tiếp */
      } finally {
        busy = false
      }
    }
    void tick()
    const id = window.setInterval(() => { void tick() }, 100)
    return () => {
      stop = true
      window.clearInterval(id)
    }
  }, [phoneSessionId, phoneFollowerId])

  useEffect(() => {
    if (phoneFollowerId) return
    if (deskLinkId && !deskHydratedRef.current) return
    const id = phoneSessionId || phoneFollowerId
    if (!id) return
    if (applyingSharedRef.current) {
      applyingSharedRef.current = false
      return
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    const handle = window.setTimeout(() => {
      void fetch('/api/giao-trinh/phone-remote', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          id,
          snapshot: phoneSnapshotRef.current(),
          seenRevision: seenRevisionRef.current,
        }),
      }).then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!data?.ok) return
        if (typeof data.revision === 'number') seenRevisionRef.current = data.revision
        const gen = typeof data.indexGen === 'number' ? data.indexGen : 0
        if (gen > seenGenRef.current && typeof data.index === 'number' && data.index !== currentIndexRef.current) {
          const max = Math.max(0, slidesRef.current.length - 1)
          const idx = Math.max(0, Math.min(Math.floor(data.index), max))
          const held = slideFollowHoldRef.current
          if (held && Date.now() < held.until && idx !== held.index) return
          seenGenRef.current = gen
          applyingSharedRef.current = true
          setCurrentIndex(idx)
        }
      }).catch(() => { /* lần sau */ })
    }, 500)
    return () => window.clearTimeout(handle)
  }, [deskLinkId, phoneSessionId, phoneFollowerId, slides, content, studentCurriculumRemoteMode, leftPanelMode, infographicSourceView, currentIndex, remoteAutoPlay, remoteAutoPlayIntervalMs])

  useEffect(() => {
    if (phoneFollowerId || !phoneSessionId) return
    let cancel = false
    const pull = async () => {
      try {
        const res = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(phoneSessionId)}&live=1`, { credentials: 'same-origin' })
        if (!res.ok || cancel) {
          if (!cancel && res.status === 404) {
            try { window.sessionStorage.removeItem('nano-teacher-phone-remote') } catch { /* ignore */ }
            setPhoneSessionId(null)
            setPhoneLoginUrl(null)
          }
          return
        }
        const data = await res.json().catch(() => null)
        if (!data?.ok || cancel) return
        const gen = typeof data.indexGen === 'number' ? data.indexGen : 0
        const revision = typeof data.revision === 'number' ? data.revision : 0
        const whiteboardGen = typeof data.whiteboardGen === 'number' ? data.whiteboardGen : 0
        if (typeof data.index === 'number' && gen > seenGenRef.current) {
          const max = Math.max(0, slidesRef.current.length - 1)
          const idx = Math.max(0, Math.min(Math.floor(data.index), max))
          const held = slideFollowHoldRef.current
          if (!(held && Date.now() < held.until && idx !== held.index)) {
            seenGenRef.current = gen
            if (idx !== currentIndexRef.current) {
              applyingSharedRef.current = true
              setCurrentIndex(idx)
            }
          }
        }
        if (revision > seenRevisionRef.current || whiteboardGen > seenWhiteboardGenRef.current) {
          const full = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(phoneSessionId)}`, { credentials: 'same-origin' })
          const body = await full.json().catch(() => null)
          if (cancel || !body?.ok || !body.snapshot) return
          seenRevisionRef.current = typeof body.revision === 'number' ? body.revision : revision
          const bodyGen = typeof body.indexGen === 'number' ? body.indexGen : seenGenRef.current
          const indexIsNewer = bodyGen > seenGenRef.current
          if (indexIsNewer) seenGenRef.current = bodyGen
          applyingSharedRef.current = true
          const snap = body.snapshot as Record<string, unknown>
          const sl = Array.isArray(snap.slides) ? (snap.slides as SlideItem[]) : []
          if (sl.length > 0 || (typeof snap.content === 'string' && snap.content.trim())) {
          const sanitized = withoutAutoAddedReviewSlides(sl.map((s) => normalizeSlideVisualInputs(s)))
          if (slideDeckTextSig(sanitized) !== slideDeckTextSig(slidesRef.current)) {
            setSlides(sanitized)
            slidesRef.current = sanitized
            setSlideTitles(sanitized.map((s) => s?.title ?? ''))
          }
          if (typeof snap.content === 'string') setContent(snap.content)
          if (typeof snap.topic === 'string') setTopic(snap.topic)
            if (snap.studentCurriculumRightMode === 'markdown-all' || snap.studentCurriculumRightMode === 'single-slide') {
              setStudentCurriculumRemoteMode('markdown-all')
            }
          }
          if (indexIsNewer && typeof body.index === 'number') {
            const max = Math.max(0, slidesRef.current.length - 1)
            const idx = Math.max(0, Math.min(Math.floor(body.index), max))
            const held = slideFollowHoldRef.current
            if (!(held && Date.now() < held.until && idx !== held.index)) setCurrentIndex(idx)
          }
          if (isInfographicSourceView(snap.infographicSourceView) && snap.infographicSourceView !== infographicSourceViewRef.current) {
            manualInfographicPinRef.current = snap.infographicSourceView === 'slide' ? null : chainImageSlideIndexRef.current
            keepInfographicPinRef.current = snap.infographicSourceView !== 'slide'
            layoutPaneRef.current = true
            setInfographicSourceView(snap.infographicSourceView)
          }
          if (
            snap.leftPanelMode === 'curriculum' ||
            snap.leftPanelMode === 'slide' ||
            snap.leftPanelMode === 'visual' ||
            snap.leftPanelMode === 'infographic' ||
            snap.leftPanelMode === 'whiteboard'
          ) {
            if (snap.leftPanelMode !== leftPanelModeRef.current) {
              layoutPaneRef.current = true
              setLeftPanelMode(snap.leftPanelMode)
            }
          }
          if (typeof snap.fullSlide === 'boolean' && snap.fullSlide !== fullSlideRef.current) {
            fullSlideRef.current = snap.fullSlide
            setFullSlide(snap.fullSlide)
          }
          const incomingBoardGen = typeof body.whiteboardGen === 'number' ? body.whiteboardGen : whiteboardGen
          if (incomingBoardGen > seenWhiteboardGenRef.current) {
            seenWhiteboardGenRef.current = incomingBoardGen
            applySharedWhiteboardRef.current(snap.whiteboard)
          }
          markWhiteboardLinkReady()
        } else {
          markWhiteboardLinkReady()
        }
      } catch {
        /* lần sau */
      }
    }
    void pull()
    const id = window.setInterval(() => { void pull() }, 700)
    return () => {
      cancel = true
      window.clearInterval(id)
    }
  }, [phoneSessionId, phoneFollowerId])

  useEffect(() => {
    whiteboardLinkReadyRef.current = false
    whiteboardDirtyRef.current = false
    whiteboardPostSigRef.current = ''
    seenWhiteboardGenRef.current = 0
    whiteboardRemoteApplyRef.current = false
    setWhiteboardLinkReady(false)
  }, [phoneSessionId, phoneFollowerId])

  useEffect(() => {
    const remoteId = phoneSessionId || phoneFollowerId
    if (!remoteId || !whiteboardLinkReady) return
    if (whiteboardRemoteApplyRef.current) {
      whiteboardRemoteApplyRef.current = false
      if (!whiteboardDirtyRef.current) return
    }
    if (!whiteboardDirtyRef.current) return
    const liveNow = whiteboardStateRef.current
    let sig = ''
    try {
      sig = JSON.stringify(serializeWhiteboardSnapshot(liveNow))
    } catch {
      return
    }
    if (sig === whiteboardPostSigRef.current) return
    let cancel = false
    const handle = window.setTimeout(() => {
      const live = whiteboardStateRef.current
      const body = serializeWhiteboardSnapshot(live)
      let liveSig = ''
      try {
        liveSig = JSON.stringify(body)
      } catch {
        return
      }
      void fetch('/api/giao-trinh/phone-remote', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        keepalive: true,
        body: JSON.stringify({
          id: remoteId,
          whiteboard: body,
          seenRevision: seenRevisionRef.current,
          seenWhiteboardGen: seenWhiteboardGenRef.current,
        }),
      }).then(async (res) => {
        if (cancel) return
        const data = await res.json().catch(() => null)
        if (!data?.ok) return
        if (data.whiteboardApplied === true) {
          if (typeof data.revision === 'number') seenRevisionRef.current = data.revision
          if (typeof data.whiteboardGen === 'number') seenWhiteboardGenRef.current = data.whiteboardGen
          whiteboardPostSigRef.current = liveSig
          try {
            const still = JSON.stringify(serializeWhiteboardSnapshot(whiteboardStateRef.current))
            if (still === liveSig) whiteboardDirtyRef.current = false
          } catch {
            whiteboardDirtyRef.current = false
          }
          return
        }
        if (typeof data.revision === 'number' && data.revision > seenRevisionRef.current) {
          seenRevisionRef.current = data.revision
          setWhiteboardSyncTick((n) => n + 1)
        }
      }).catch(() => { /* lần sau */ })
    }, 220)
    return () => {
      cancel = true
      window.clearTimeout(handle)
    }
  }, [phoneSessionId, phoneFollowerId, whiteboardLinkReady, whiteboardSyncTick, whiteboardState])

  useEffect(() => {
    const flush = () => {
      const id = phoneSessionIdRef.current || phoneFollowerIdRef.current
      if (!id || !whiteboardDirtyRef.current) return
      const live = whiteboardStateRef.current
      void fetch('/api/giao-trinh/phone-remote', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        keepalive: true,
        body: JSON.stringify({
          id,
          whiteboard: serializeWhiteboardSnapshot(live),
          seenRevision: seenRevisionRef.current,
          seenWhiteboardGen: seenWhiteboardGenRef.current,
        }),
      }).catch(() => { /* trang đang đóng */ })
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  useEffect(() => {
    if (!phoneFollowerId) return
    let cancel = false
    const revisionRef = { current: 0 }
    let paneApplied = false
    let sourceApplied = false
    const applySnap = (snap: Record<string, unknown>, index: number, board: boolean) => {
      if (board) applySharedWhiteboardRef.current(snap.whiteboard)
      markWhiteboardLinkReady()
      const sl = Array.isArray(snap.slides) ? (snap.slides as SlideItem[]) : []
      const sanitized = withoutAutoAddedReviewSlides(sl.map((s) => normalizeSlideVisualInputs(s)))
      const incomingContent = typeof snap.content === 'string' ? snap.content : ''
      if (!incomingContent.trim() && sanitized.length === 0) return
      setContent(incomingContent)
      setTopic(typeof snap.topic === 'string' ? snap.topic : '')
      if (typeof snap.curriculumId === 'string') setCurriculumId(snap.curriculumId)
      setActiveLessonNo(Number.isFinite(Number(snap.lessonNo)) ? Math.max(1, Math.floor(Number(snap.lessonNo))) : null)
      if (typeof snap.subjectId === 'string' && snap.subjectId.trim()) setLessonSubjectId(snap.subjectId.trim())
      if (typeof snap.gradeLevelId === 'string' && snap.gradeLevelId.trim()) setLessonGradeLevelId(snap.gradeLevelId.trim())
      const mode = snap.slideMode === 'personal' || snap.slideMode === 'shared' || snap.slideMode === 'original' ? snap.slideMode : null
      setSlideMode(mode)
      setPersonalViewSubMode(snap.personalViewSubMode === 'original' ? 'original' : 'current')
      setHasOriginalSlides(Boolean(snap.hasOriginalSlides))
      const ci = snap.curriculumInfographic
      if (ci && typeof ci === 'object' && typeof (ci as SlideInfographic).imageUrl === 'string') {
        const nextInfo = ci as SlideInfographic
        setCurriculumInfographic((prev) => (prev?.imageUrl === nextInfo.imageUrl ? prev : nextInfo))
      }
      const li = snap.lessonInfographic
      if (li && typeof li === 'object' && typeof (li as SlideInfographic).imageUrl === 'string') {
        const nextLesson = li as SlideInfographic
        setLessonInfographic((prev) => (prev?.imageUrl === nextLesson.imageUrl ? prev : nextLesson))
      }
      if (snap.studentCurriculumRightMode === 'markdown-all' || snap.studentCurriculumRightMode === 'single-slide') {
        setStudentCurriculumRemoteMode('markdown-all')
      }
      if (!sourceApplied && isInfographicSourceView(snap.infographicSourceView)) {
        sourceApplied = true
        manualInfographicPinRef.current =
          snap.infographicSourceView === 'slide' ? null : Math.max(0, Math.floor(index) || 0)
        keepInfographicPinRef.current = snap.infographicSourceView !== 'slide'
        if (snap.infographicSourceView !== infographicSourceView) layoutPaneRef.current = true
        setInfographicSourceView(snap.infographicSourceView)
      }
      if (slideDeckTextSig(sanitized) !== slideDeckTextSig(slidesRef.current)) {
        setSlideTitles(sanitized.map((s) => s?.title ?? ''))
        setSlides(sanitized)
        slidesRef.current = sanitized
      }
      hasHydratedFromCurriculumRef.current = true
      const max = Math.max(0, sanitized.length - 1)
      const idx = Math.max(0, Math.min(Math.floor(index) || 0, max))
      if (idx !== currentIndexRef.current) setCurrentIndex(idx)
      if (
        !paneApplied &&
        (
          snap.leftPanelMode === 'curriculum' ||
          snap.leftPanelMode === 'slide' ||
          snap.leftPanelMode === 'visual' ||
          snap.leftPanelMode === 'infographic' ||
          snap.leftPanelMode === 'whiteboard'
        )
      ) {
        paneApplied = true
        if (snap.leftPanelMode !== leftPanelMode) layoutPaneRef.current = true
        setLeftPanelMode(snap.leftPanelMode)
      }
      if (typeof snap.fullSlide === 'boolean') setFullSlide(snap.fullSlide)
      if (typeof snap.remoteAutoPlay === 'boolean') setRemoteAutoPlay(snap.remoteAutoPlay)
      if (typeof snap.remoteAutoPlayIntervalMs === 'number' && snap.remoteAutoPlayIntervalMs >= 1000) {
        setRemoteAutoPlayIntervalMs(snap.remoteAutoPlayIntervalMs)
      }
      if (typingHydratedRef.current) return
      typingHydratedRef.current = true
      if (typeof snap.answerTypingSegmentsGloballyEnabled === 'boolean') {
        setAnswerTypingSegmentsGloballyEnabled(snap.answerTypingSegmentsGloballyEnabled)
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
    const load = async (live: boolean) => {
      const res = await fetch(
        `/api/giao-trinh/phone-remote?id=${encodeURIComponent(phoneFollowerId)}${live ? '&live=1' : ''}`,
        { credentials: 'same-origin' }
      )
      if (!res.ok) {
        if (!live && !cancel) {
          setPhoneRemoteError(tr(
            'Không mở được bảng điều khiển. Quét lại mã trên máy giáo viên.',
            'Could not open the remote. Scan the code on the teacher computer again.',
            '无法打开操控页。请在教师电脑上重新扫码。',
            '操作画面を開けません。教師のパソコンでコードを読み直してください。',
            '조작 화면을 열 수 없습니다. 교사 컴퓨터에서 코드를 다시 스캔하세요.'
          ))
        }
        return
      }
      const data = await res.json().catch(() => null)
      if (cancel || !data?.ok) return
      setPhoneRemoteError('')
      if (!live && data.snapshot && typeof data.snapshot === 'object') {
        const gen = Number(data.indexGen) || 0
        const rawIndex = Number(data.index) || 0
        const held = slideFollowHoldRef.current
        const blocked = Boolean(held && Date.now() < held.until && rawIndex !== held.index)
        const indexIsNewer = gen > seenGenRef.current && !blocked
        if (indexIsNewer) seenGenRef.current = gen
        const snapIndex = indexIsNewer ? rawIndex : currentIndexRef.current
        const firstLoad = revisionRef.current === 0
        revisionRef.current = Number(data.revision) || 1
        seenRevisionRef.current = revisionRef.current
        const boardGen = Number(data.whiteboardGen) || 0
        const takeBoard = firstLoad || boardGen > seenWhiteboardGenRef.current
        if (boardGen > seenWhiteboardGenRef.current) seenWhiteboardGenRef.current = boardGen
        applySnap(data.snapshot as Record<string, unknown>, snapIndex, takeBoard)
        return
      }
      if (
        live && revisionRef.current > 0 && (
          (typeof data.revision === 'number' && data.revision !== revisionRef.current) ||
          (typeof data.whiteboardGen === 'number' && data.whiteboardGen > seenWhiteboardGenRef.current)
        )
      ) {
        revisionRef.current = data.revision
        void load(false)
        return
      }
      if (live && typeof data.revision === 'number') seenRevisionRef.current = Math.max(seenRevisionRef.current, data.revision)
      if (live && typeof data.indexGen === 'number' && data.indexGen > seenGenRef.current && typeof data.index === 'number') {
        const max = Math.max(0, slidesRef.current.length - 1)
        const idx = Math.max(0, Math.min(Math.floor(data.index), max))
        const held = slideFollowHoldRef.current
        if (!(held && Date.now() < held.until && idx !== held.index)) {
          seenGenRef.current = data.indexGen
          if (idx !== currentIndexRef.current) {
            applyingSharedRef.current = true
            setCurrentIndex(idx)
          }
        }
      }
    }
    void load(false)
    const id = window.setInterval(() => { void load(true) }, 700)
    return () => {
      cancel = true
      window.clearInterval(id)
    }
  }, [phoneFollowerId, tr])

  useEffect(() => {
    if (!enterClass || !studentOpenAttemptRef.current || !studentViewerReady) return
    setStudentGateWaiting(false)
    setStudentGateSlow(false)
    setStudentGateOpen(false)
  }, [enterClass, studentViewerReady])

  useEffect(() => {
    if (!studentGateWaiting || studentViewerReady) return
    const timer = window.setTimeout(() => setStudentGateSlow(true), 20000)
    return () => window.clearTimeout(timer)
  }, [studentGateWaiting, studentViewerReady])

  useEffect(() => {
    if (phoneFollowerId || deskLinkId || typeof window === 'undefined') return
    try {
      const raw = window.sessionStorage.getItem(TEACHER_CAST_COMPUTER_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as { id?: string; loginUrl?: string; linked?: boolean }
      if (typeof saved.id !== 'string' || !/^[A-Za-z0-9_-]{6,40}$/.test(saved.id)) return
      if (saved.linked) {
        window.location.replace(teacherPhoneFollowerPath(saved.id))
        return
      }
      setCastWaitId(saved.id)
      if (typeof saved.loginUrl === 'string' && saved.loginUrl.includes('/giao-trinh/may-tinh?k=')) {
        void phoneOpenableUrl(saved.loginUrl).then((url) => {
          if (!url) return
          computerLinkUrlRef.current = url
          setComputerLinkUrl(url)
        })
      }
    } catch {
      /* bỏ bản nhớ hỏng */
    }
  }, [phoneFollowerId, deskLinkId])

  const openComputerLessonLink = useCallback(() => {
    setComputerLinkOpen(true)
    if (computerLinkUrlRef.current || computerLinkBusyRef.current) return
    computerLinkBusyRef.current = true
    setComputerLinkBusy(true)
    setComputerLinkError('')
    try { window.sessionStorage.removeItem('nano-teacher-phone-remote') } catch { /* bỏ bản máy tính cũ */ }
    setPhoneSessionId(null)
    void (async () => {
      try {
        const res = await fetch('/api/giao-trinh/phone-remote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ snapshot: phoneSnapshotRef.current(), index: currentIndexRef.current }),
        })
        const data = await res.json().catch(() => null)
        if (!res.ok || !data?.ok || typeof data.id !== 'string' || typeof data.secret !== 'string') {
          const tooBig = res.status === 413 || data?.error === 'too_large'
          setComputerLinkError(res.status === 401
            ? tr('Đăng nhập tài khoản giáo viên rồi tạo link.', 'Sign in as the teacher, then create the link.', '请先登录教师账号再生成链接。', '教師アカウントでログインしてからリンクを作成してください。', '교사 계정으로 로그인한 뒤 링크를 만드세요.')
            : tooBig
              ? tr('Bài này lớn quá, chưa tạo được link.', 'This lesson is too large to make a link.', '这一课太大，还不能生成链接。', 'この授業は大きすぎてリンクを作れません。', '이 수업이 너무 커서 링크를 만들지 못합니다.')
              : tr('Không tạo được link.', 'Could not create the link.', '无法生成链接。', 'リンクを作成できません。', '링크를 만들지 못했습니다.'))
          return
        }
        const loginUrl = await phoneOpenableUrl(`/giao-trinh/may-tinh?k=${data.id}.${data.secret}`)
        if (!loginUrl) {
          setComputerLinkError(tr('Không tạo được link.', 'Could not create the link.', '无法生成链接。', 'リンクを作成できません。', '링크를 만들지 못했습니다.'))
          return
        }
        seenRevisionRef.current = 1
        seenGenRef.current = 1
        computerLinkUrlRef.current = loginUrl
        setCastWaitId(data.id)
        setComputerLinkUrl(loginUrl)
        try {
          window.sessionStorage.setItem(TEACHER_CAST_COMPUTER_KEY, JSON.stringify({ id: data.id, loginUrl, linked: false }))
        } catch {
          /* tab không lưu được */
        }
      } catch {
        setComputerLinkError(tr('Không tạo được link.', 'Could not create the link.', '无法生成链接。', 'リンクを作成できません。', '링크를 만들지 못했습니다.'))
      } finally {
        computerLinkBusyRef.current = false
        setComputerLinkBusy(false)
      }
    })()
  }, [tr])
  openComputerLessonLinkRef.current = openComputerLessonLink

  useEffect(() => {
    if (!castWaitId || phoneFollowerId || deskLinkId) return
    const handle = window.setTimeout(() => {
      void (async () => {
        const snap = phoneSnapshotRef.current()
        const hasLesson = (typeof snap.content === 'string' && snap.content.trim().length > 0)
          || (Array.isArray(snap.slides) && snap.slides.length > 0)
        if (!hasLesson) return
        if (seenRevisionRef.current === 0) {
          const live = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(castWaitId)}&live=1`, { credentials: 'same-origin', cache: 'no-store' }).catch(() => null)
          const meta = await live?.json().catch(() => null)
          if (meta?.ok) {
            if (typeof meta.revision === 'number') seenRevisionRef.current = meta.revision
            if (seenGenRef.current === 0 && typeof meta.indexGen === 'number') seenGenRef.current = meta.indexGen
          }
        }
        const res = await fetch('/api/giao-trinh/phone-remote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            id: castWaitId,
            snapshot: phoneSnapshotRef.current(),
            index: currentIndexRef.current,
            seenRevision: seenRevisionRef.current,
            seenGen: seenGenRef.current,
          }),
        }).catch(() => null)
        const data = await res?.json().catch(() => null)
        if (!data?.ok) return
        if (typeof data.revision === 'number') seenRevisionRef.current = data.revision
        if (typeof data.indexGen === 'number') seenGenRef.current = Math.max(seenGenRef.current, data.indexGen)
      })()
    }, 400)
    return () => window.clearTimeout(handle)
  }, [castWaitId, phoneFollowerId, deskLinkId, slides, content, currentIndex, studentCurriculumRemoteMode, leftPanelMode, infographicSourceView, remoteAutoPlay, remoteAutoPlayIntervalMs])

  useEffect(() => {
    if (!castWaitId || phoneFollowerId || deskLinkId) return
    let stop = false
    const tick = async () => {
      try {
        const res = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(castWaitId)}&live=1`, { credentials: 'same-origin', cache: 'no-store' })
        if (!res.ok || stop) return
        const data = await res.json().catch(() => null)
        if (!data?.ok || stop) return
        if (seenRevisionRef.current === 0 && typeof data.revision === 'number') seenRevisionRef.current = data.revision
        if (seenGenRef.current === 0 && typeof data.indexGen === 'number') seenGenRef.current = data.indexGen
        if (data.computerReady !== true || castRedirectRef.current) return
        castRedirectRef.current = true
        stop = true
        setComputerLinkOpen(false)
        setComputerLinked(true)
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const live = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(castWaitId)}&live=1`, {
            credentials: 'same-origin',
            cache: 'no-store',
          }).catch(() => null)
          const meta = await live?.json().catch(() => null)
          if (meta?.ok) {
            if (typeof meta.revision === 'number') seenRevisionRef.current = meta.revision
            if (typeof meta.indexGen === 'number') seenGenRef.current = meta.indexGen
          }
          const saved = await fetch('/api/giao-trinh/phone-remote', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            keepalive: true,
            body: JSON.stringify({
              id: castWaitId,
              snapshot: phoneSnapshotRef.current(),
              index: currentIndexRef.current,
              seenRevision: seenRevisionRef.current,
              seenGen: seenGenRef.current,
            }),
          }).catch(() => null)
          const body = await saved?.json().catch(() => null)
          if (body?.ok) break
        }
        try {
          const raw = window.sessionStorage.getItem(TEACHER_CAST_COMPUTER_KEY)
          const saved = raw ? JSON.parse(raw) as { loginUrl?: string } : {}
          window.sessionStorage.setItem(TEACHER_CAST_COMPUTER_KEY, JSON.stringify({
            id: castWaitId,
            loginUrl: typeof saved.loginUrl === 'string' ? saved.loginUrl : computerLinkUrlRef.current ?? '',
            linked: true,
            toast: true,
          }))
        } catch {
          /* tab không lưu được */
        }
        window.location.replace(teacherPhoneFollowerPath(castWaitId))
      } catch {
        /* lần sau */
      }
    }
    void tick()
    const id = window.setInterval(() => { void tick() }, 700)
    return () => {
      stop = true
      window.clearInterval(id)
    }
  }, [castWaitId, phoneFollowerId, deskLinkId])

  useEffect(() => {
    if (!phoneFollowerId || typeof window === 'undefined') return
    try {
      const raw = window.sessionStorage.getItem(TEACHER_CAST_COMPUTER_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as { id?: string; toast?: boolean; loginUrl?: string; linked?: boolean }
      if (saved.toast !== true || saved.id !== phoneFollowerId) return
      window.sessionStorage.setItem(TEACHER_CAST_COMPUTER_KEY, JSON.stringify({ ...saved, toast: false }))
      toast({
        title: tr(
          'Đã mở trên máy tính thành công',
          'Opened on the computer',
          '已在电脑上打开',
          'パソコンで開きました',
          '컴퓨터에서 열었습니다'
        ),
      })
    } catch {
      /* bỏ bản nhớ hỏng */
    }
  }, [phoneFollowerId, toast, tr])

  useEffect(() => {
    if (!deskLinkId || phoneFollowerId) return
    if (deskHydratedRef.current) return
    let cancel = false
    void (async () => {
      try {
        const res = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(deskLinkId)}`, {
          credentials: 'same-origin',
          cache: 'no-store',
        })
        if (!res.ok || cancel) {
          if (!cancel) {
            setDeskLinkError(tr(
              'Link không còn hiệu lực. Tạo link mới trên điện thoại.',
              'This link is no longer valid. Create a new one on the phone.',
              '链接已失效。请在手机上重新生成。',
              'このリンクは無効です。スマホで新しいリンクを作ってください。',
              '이 링크는 더 이상 유효하지 않습니다. 휴대폰에서 새 링크를 만드세요.'
            ))
          }
          return
        }
        const data = await res.json().catch(() => null)
        if (cancel || !data?.ok || !data.snapshot || typeof data.snapshot !== 'object') {
          if (!cancel) {
            setDeskLinkError(tr(
              'Link không còn hiệu lực. Tạo link mới trên điện thoại.',
              'This link is no longer valid. Create a new one on the phone.',
              '链接已失效。请在手机上重新生成。',
              'このリンクは無効です。スマホで新しいリンクを作ってください。',
              '이 링크는 더 이상 유효하지 않습니다. 휴대폰에서 새 링크를 만드세요.'
            ))
          }
          return
        }
        const snap = data.snapshot as Record<string, unknown>
        const fromSnap = Number(snap.currentIndex)
        const fromRow = Number(data.index)
        const index = Number.isFinite(fromSnap) ? fromSnap : (Number.isFinite(fromRow) ? fromRow : 0)
        if (!applyDeskSnapshotRef.current(snap, index)) {
          if (!cancel) {
            setDeskLinkError(tr(
              'Link không còn hiệu lực. Tạo link mới trên điện thoại.',
              'This link is no longer valid. Create a new one on the phone.',
              '链接已失效。请在手机上重新生成。',
              'このリンクは無効です。スマホで新しいリンクを作ってください。',
              '이 링크는 더 이상 유효하지 않습니다. 휴대폰에서 새 링크를 만드세요.'
            ))
          }
          return
        }
        if (typeof data.revision === 'number') seenRevisionRef.current = data.revision
        if (typeof data.indexGen === 'number') seenGenRef.current = data.indexGen
        if (typeof data.whiteboardGen === 'number') seenWhiteboardGenRef.current = data.whiteboardGen
        await fetch('/api/giao-trinh/phone-remote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ id: deskLinkId, computerReady: true }),
        }).catch(() => { /* điện thoại hỏi lại */ })
        if (cancel) return
        deskHydratedRef.current = true
        setPhoneSessionId(deskLinkId)
      } catch {
        if (!cancel) {
          setDeskLinkError(tr(
            'Chưa mở được tiết trên máy tính. Mở lại link.',
            'The lesson did not open on the computer. Open the link again.',
            '电脑上还没打开这一课。请重新打开链接。',
            'パソコンで授業を開けませんでした。リンクを開き直してください。',
            '컴퓨터에서 수업을 열지 못했습니다. 링크를 다시 여세요.'
          ))
        }
      }
    })()
    return () => { cancel = true }
  }, [deskLinkId, phoneFollowerId, tr])

  useEffect(() => {
    if (!deskLinkId || !phoneSessionId || phoneFollowerId || phoneLinkReady) return
    let stop = false
    const tick = async () => {
      try {
        const res = await fetch(`/api/giao-trinh/phone-remote?id=${encodeURIComponent(deskLinkId)}&live=1`, {
          credentials: 'same-origin',
          cache: 'no-store',
        })
        if (!res.ok || stop) return
        const data = await res.json().catch(() => null)
        if (!data?.ok || data.phoneReady !== true || stop) return
        setPhoneLinkReady(true)
      } catch {
        /* lần sau */
      }
    }
    void tick()
    const id = window.setInterval(() => { void tick() }, 400)
    return () => {
      stop = true
      window.clearInterval(id)
    }
  }, [deskLinkId, phoneSessionId, phoneFollowerId, phoneLinkReady])

  const quizPopupSlideIndex = quizFocusSlideIndex ?? currentIndex

  const loadCurriculumLessonInPlace = useCallback(
    async (
      targetCurriculumId: string,
      targetLessonNo: number,
      preferredMode?: 'shared' | 'original' | 'personal' | null,
      opts?: { samplePreview?: boolean }
    ) => {
      if (!targetCurriculumId || targetLessonNo < 1) return
      bilingualModeRef.current = false
      setBilingualMode(false)
      vietnameseSlidesBeforeBilingualRef.current = null
      nativeBilingualSlidesRef.current = null
      const reqSeq = ++lessonLoadSeqRef.current
      const samplePreview = Boolean(opts?.samplePreview)
      const isInitialEmpty = slidesRef.current.length === 0
      if (isInitialEmpty) setDirectLessonLoading(true)
      setSwitchingLessonNo(targetLessonNo)
      studioPropsRef.current?.onSwitchingLessonChange?.(targetLessonNo)
      let succeeded = false
      try {
        let fullMd = ''
        let metaTopic = ''
        let metaSubj = ''
        let metaGrade = ''
        let metaNumLessons = 1
        let isTopicMode = false

        const cachedMeta =
          loadedCurriculumMetaRef.current?.curriculumId === targetCurriculumId
            ? loadedCurriculumMetaRef.current
            : null
        if (cachedMeta) {
          fullMd = cachedMeta.fullMd
          metaTopic = cachedMeta.metaTopic
          metaSubj = cachedMeta.metaSubj
          metaGrade = cachedMeta.metaGrade
          metaNumLessons = cachedMeta.metaNumLessons
          isTopicMode = cachedMeta.isTopicMode
        } else {
          const metaRes = await getCurriculumById(targetCurriculumId, { skipBind: samplePreview })
          if (reqSeq !== lessonLoadSeqRef.current) return
          if (metaRes && 'curriculum' in metaRes && metaRes.curriculum) {
            const row = metaRes.curriculum as {
              topic?: string | null
              content_markdown?: string | null
              subject_id?: string | null
              grade_level_id?: string | null
              num_lessons?: number | string | null
              lesson_number?: number | string | null
              textbook_set_id?: string | null
            }
            fullMd = typeof row.content_markdown === 'string' ? row.content_markdown.trim() : ''
            metaTopic = typeof row.topic === 'string' ? row.topic.trim() : ''
            metaSubj = typeof row.subject_id === 'string' ? row.subject_id.trim() : ''
            metaGrade = typeof row.grade_level_id === 'string' ? row.grade_level_id.trim() : ''
            const parsedCount = Number(row.num_lessons)
            metaNumLessons = Number.isFinite(parsedCount) && parsedCount > 0 ? Math.floor(parsedCount) : 1
            isTopicMode = row.textbook_set_id === 'khac' || row.lesson_number == null || row.lesson_number === ''
            loadedCurriculumMetaRef.current = {
              curriculumId: targetCurriculumId,
              fullMd,
              metaTopic,
              metaSubj,
              metaGrade,
              metaNumLessons,
              isTopicMode,
            }
          }
        }

        let chosenMode: 'shared' | 'original' | 'personal' = 'shared'
        let res: Awaited<ReturnType<typeof getCurriculumSlidesByLessonCachedAction>> | null = null
        if (samplePreview) {
          const sampleRes = await getSampleCurriculumLessonSlidesAction(targetCurriculumId, targetLessonNo)
          if (reqSeq !== lessonLoadSeqRef.current) return
          if (sampleRes && 'success' in sampleRes && sampleRes.success && Array.isArray(sampleRes.slides) && sampleRes.slides.length > 0) {
            chosenMode = 'shared'
            res = sampleRes
          }
        } else {
          const modeCandidates: Array<'shared' | 'original' | 'personal'> =
            preferredMode === 'personal'
              ? ['personal', 'shared', 'original']
              : preferredMode === 'original'
                ? ['original', 'shared']
                : ['shared', 'original']

          // Nhánh nhanh: đọc thẳng từ DB cache trước (tránh gọi prepare tốn 3-10s khi tiết đã có sẵn slide)
          for (const m of modeCandidates) {
            const attempt = await getCurriculumSlidesByLessonCachedAction(targetCurriculumId, m, targetLessonNo)
            if (reqSeq !== lessonLoadSeqRef.current) return
            if (attempt?.success && Array.isArray(attempt.slides) && attempt.slides.length > 0) {
              chosenMode = m
              res = attempt
              break
            }
          }

          // Nếu chưa có trong cache thì mới gọi prepare rồi đọc lại
          if (!res) {
            await ensureCurriculumLessonSlidesPreparedAction(targetCurriculumId, targetLessonNo)
            if (reqSeq !== lessonLoadSeqRef.current) return
            for (const m of modeCandidates) {
              const attempt = await getCurriculumSlidesByLessonCachedAction(targetCurriculumId, m, targetLessonNo)
              if (reqSeq !== lessonLoadSeqRef.current) return
              if (attempt?.success && Array.isArray(attempt.slides) && attempt.slides.length > 0) {
                chosenMode = m
                res = attempt
                break
              }
            }
          }
        }
        if (reqSeq !== lessonLoadSeqRef.current) return
        if (!res || !res.success || !Array.isArray(res.slides) || res.slides.length === 0) {
          directHydratedKeyRef.current = ''
          toast({
            title: tr(`Chưa tải được slide Tiết ${targetLessonNo}`, `Could not load lesson ${targetLessonNo} slides`, `未能加载第 ${targetLessonNo} 课时幻灯片`, `第${targetLessonNo}時のスライドを読み込めません`, `${targetLessonNo}차시 슬라이드를 불러오지 못했습니다`),
            variant: 'destructive',
          })
          return
        }

        const loadedSlides = withoutAutoAddedReviewSlides(
          (res.slides as SlideItem[]).map((s) => normalizeSlideVisualInputs(s))
        )
        const lessonMd =
          typeof (res as { lessonMarkdown?: unknown }).lessonMarkdown === 'string'
            ? String((res as { lessonMarkdown?: string }).lessonMarkdown || '').trim()
            : ''
        const nextCurriculumInfographic =
          typeof (res as { curriculumInfographic?: unknown }).curriculumInfographic === 'object' &&
          (res as { curriculumInfographic?: SlideInfographic }).curriculumInfographic?.imageUrl
            ? (res as { curriculumInfographic?: SlideInfographic }).curriculumInfographic
            : undefined
        const nextLessonInfographic =
          typeof (res as { lessonInfographic?: unknown }).lessonInfographic === 'object' &&
          (res as { lessonInfographic?: SlideInfographic }).lessonInfographic?.imageUrl
            ? (res as { lessonInfographic?: SlideInfographic }).lessonInfographic
            : undefined

        succeeded = true
        setCurriculumId(targetCurriculumId)
        setActiveLessonNo(targetLessonNo)
        setCurriculumLessonCount(metaNumLessons)
        setTopicLesson(isTopicMode)
        if (metaTopic) setTopic(metaTopic)
        if (metaSubj) setLessonSubjectId(metaSubj)
        if (metaGrade) setLessonGradeLevelId(metaGrade)
        if (fullMd) setFullCurriculumMarkdown(fullMd)
        setContent(lessonMd || fullMd)
        setSlideMode(chosenMode)
        setHasOriginalSlides(true)
        setPersonalViewSubMode('current')
        setSlides(loadedSlides)
        slidesRef.current = loadedSlides
        setSlideTitles(loadedSlides.map((s) => s?.title ?? ''))
        setCurrentIndex(0)
        setActiveBlockIndex(0)
        setCurriculumInfographic(nextCurriculumInfographic)
        setLessonInfographic(nextLessonInfographic)
        hasHydratedFromCurriculumRef.current = true

        studioPropsRef.current?.onSyncCurriculumMeta?.({
          curriculumId: targetCurriculumId,
          lessonNo: targetLessonNo,
          numLessons: metaNumLessons,
          topic: metaTopic,
          subjectId: metaSubj,
          gradeLevelId: metaGrade,
        })

        if (typeof window !== 'undefined' && !studioPropsRef.current) {
          const nextParams = new URLSearchParams(window.location.search)
          nextParams.set('curriculumId', targetCurriculumId)
          nextParams.set('lesson', String(targetLessonNo))
          nextParams.delete('vao-lop')
          window.history.replaceState(null, '', `/giao-trinh/giao-vien?${nextParams.toString()}`)
        }
        sendCurriculumDataToStudent(loadedSlides, 0, nextLessonInfographic ?? nextCurriculumInfographic)
      } catch (err) {
        if (reqSeq !== lessonLoadSeqRef.current) return
        directHydratedKeyRef.current = ''
        toast({
          title: tr(`Lỗi tải Tiết ${targetLessonNo}`, `Error loading lesson ${targetLessonNo}`, `加载第 ${targetLessonNo} 课时出错`, `第${targetLessonNo}時の読み込みエラー`, `${targetLessonNo}차시 로드 오류`),
          description: err instanceof Error ? err.message : undefined,
          variant: 'destructive',
        })
      } finally {
        if (reqSeq === lessonLoadSeqRef.current) {
          setDirectLessonLoading(false)
          setSwitchingLessonNo(null)
          studioPropsRef.current?.onSwitchingLessonChange?.(null)
          if (!succeeded && directHydratedKeyRef.current.includes(`:${targetLessonNo}:`)) {
            directHydratedKeyRef.current = ''
          }
        }
      }
    },
    [sendCurriculumDataToStudent, toast, tr]
  )

  useEffect(() => {
    if (!isStudioMode || worksheetId || phoneFollowerId || deskLinkId) return
    if (!studioTargetCurriculumId) return
    const key = `studio:${studioTargetCurriculumId}:${studioTargetLessonNo}:${studioSampleMode ? 'sample' : 'own'}:${studioLessonSwitchNonce}`
    if (directHydratedKeyRef.current === key) return
    directHydratedKeyRef.current = key
    void loadCurriculumLessonInPlace(
      studioTargetCurriculumId,
      studioTargetLessonNo,
      studioSampleMode ? 'shared' : slideMode,
      { samplePreview: studioSampleMode }
    )
  }, [isStudioMode, studioTargetCurriculumId, studioTargetLessonNo, studioSampleMode, studioLessonSwitchNonce, worksheetId, phoneFollowerId, deskLinkId, slideMode, loadCurriculumLessonInPlace])

  useEffect(() => {
    if (isStudioMode || worksheetId || phoneFollowerId || deskLinkId) return
    const urlCurrId = (searchParams?.get('curriculumId') || '').trim()
    if (!urlCurrId) return
    const rawLesson = Number(searchParams?.get('lesson') || '1')
    const urlLessonNo = Number.isFinite(rawLesson) && rawLesson >= 1 ? Math.floor(rawLesson) : 1
    const key = `${urlCurrId}:${urlLessonNo}`
    if (directHydratedKeyRef.current === key) return
    if (curriculumId === urlCurrId && activeLessonNo === urlLessonNo && slides.length > 0) {
      directHydratedKeyRef.current = key
      return
    }
    directHydratedKeyRef.current = key
    void loadCurriculumLessonInPlace(urlCurrId, urlLessonNo, slideMode)
  }, [isStudioMode, worksheetId, phoneFollowerId, deskLinkId, searchParams, curriculumId, activeLessonNo, slides.length, slideMode, loadCurriculumLessonInPlace])

  const handleAttachClassPickFromSlide = useCallback(
    async (targetClassId: string) => {
      setAttachClassOpen(false)
      const shouldOpenStudent = pendingOpenStudentAfterClassPickRef.current
      pendingOpenStudentAfterClassPickRef.current = false
      // Mở cửa sổ học sinh ĐỒNG BỘ ngay trong user-gesture click chọn lớp để trình duyệt không chặn pop-up
      if (shouldOpenStudent) {
        launchStudentWindowAfterGate()
      }
      studioPropsRef.current?.onSelectClassById?.(targetClassId)
      if (!curriculumId || !lessonSubjectId) return
      const lessonNo = activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1
      const res = await attachLessonToClass({
        classId: targetClassId,
        subjectId: lessonSubjectId,
        curriculumId,
        lessonNo,
      })
      if (res.ok) {
        const picked = attachClasses.find((c) => c.classId === targetClassId)
        toast({
          title: tr('Đã chọn lớp giảng dạy!', 'Class selected for teaching!', '已选择授课班级！', '授業クラスを選択しました！', '수업 학급이 선택되었습니다!'),
          description: tr(
            `Tiết ${lessonNo} đã gắn cho lớp ${picked?.className ?? ''}. Bài ôn tập tương tác đang tự động gửi tới học sinh lớp đó.`,
            `Lesson ${lessonNo} attached to ${picked?.className ?? ''}. Interactive review is being assigned to students.`,
            `第 ${lessonNo} 课时已关联到 ${picked?.className ?? ''}，互动复习将自动发送给该班学生。`,
            `第${lessonNo}時を${picked?.className ?? ''}に割り当てました。復習が自動で配信されます。`,
            `${lessonNo}차시가 ${picked?.className ?? ''}에 연결되어 학생들에게 복습이 자동 배정됩니다.`
          ),
        })
      }
    },
    [curriculumId, lessonSubjectId, activeLessonNo, attachClasses, launchStudentWindowAfterGate, toast, tr]
  )

  const handleSkipAttachClassBeforeStudent = useCallback(() => {
    setAttachClassOpen(false)
    const shouldOpenStudent = pendingOpenStudentAfterClassPickRef.current
    pendingOpenStudentAfterClassPickRef.current = false
    if (shouldOpenStudent) {
      launchStudentWindowAfterGate()
    }
  }, [launchStudentWindowAfterGate])

  const handleDismissAttachClassDialog = useCallback(() => {
    setAttachClassOpen(false)
    pendingOpenStudentAfterClassPickRef.current = false
    projectorPendingRef.current = false
  }, [])

  return (
    <SlideEnglishAssistProvider
      subjectId={lessonSubjectId}
      curriculumId={curriculumId}
      disabled={!!worksheetId}
      forceEnable={bilingualMode || hasNativeBilingual}
      initialTeacherGender={teacherVoiceGender}
      onTeacherGenderChange={(gender) => {
        teacherVoiceGenderRef.current = gender
        setTeacherVoiceGender(gender)
      }}
      onWordLookupSync={(state) => {
        sendToStudentViewRef.current({
          type: 'english-word-lookup-sync',
          wordLookup: state,
        })
      }}
      onWordHoverSync={(hover) => {
        sendToStudentViewRef.current({
          type: 'english-word-hover-sync',
          wordHover: hover,
        })
      }}
      onAudioStateSync={(audioState) => {
        sendToStudentViewRef.current({
          type: 'english-audio-state-sync',
          audioState,
        })
      }}
    >
    <div key={apple.ios ? 'apple-ios' : apple.mac ? 'apple-mac' : 'win'} {...apple.shellProps} className={cn('fixed inset-0 z-50 flex w-screen flex-col items-stretch overflow-x-hidden bg-slate-950 text-white', narrowTeacherLayout ? '!bottom-auto !h-dvh !max-h-dvh overflow-hidden' : 'h-screen', !narrowTeacherLayout && (apple.mac ? 'overflow-hidden' : 'overflow-y-auto'))}>
      {studioProps?.topChrome ?? null}
      {studioProps?.emptyFallback && !studioTargetCurriculumId && slides.length === 0 && !directLessonLoading ? (
        <div className="absolute inset-x-0 bottom-0 top-11 z-[75] flex flex-col bg-slate-950">
          {studioProps.emptyFallback}
        </div>
      ) : null}
      {switchingLessonNo !== null && slides.length > 0 ? (
        <div className="pointer-events-none fixed left-1/2 top-14 z-[110] -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-sky-400/50 bg-slate-900/95 px-4 py-1.5 text-xs font-semibold text-sky-100 shadow-lg backdrop-blur">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
            <span>
              {tr(
                `Đang chuyển sang Tiết ${switchingLessonNo}...`,
                `Switching to Lesson ${switchingLessonNo}...`,
                `正在切换到第 ${switchingLessonNo} 课时...`,
                `第${switchingLessonNo}時へ切替中...`,
                `${switchingLessonNo}차시로 전환 중...`
              )}
            </span>
          </div>
        </div>
      ) : null}
      {directLessonLoading && slides.length === 0 ? (
        <div className="absolute inset-0 z-[80] flex items-center justify-center bg-slate-950/95 px-6 text-center">
          <div className="flex max-w-md flex-col items-center gap-3">
            <Loader2 className="h-10 w-10 animate-spin text-violet-400" />
            <p className="text-xl font-bold text-white">
              {tr(
                `Đang dựng Slide Tiết ${switchingLessonNo ?? 1} kèm học liệu trực quan...`,
                `Preparing Lesson ${switchingLessonNo ?? 1} visual slides...`,
                `正在生成第 ${switchingLessonNo ?? 1} 课时图文幻灯片...`,
                `第${switchingLessonNo ?? 1}時のビジュアルスライドを準備中...`,
                `${switchingLessonNo ?? 1}차시 시각 슬라이드를 준비 중...`
              )}
            </p>
            <p className="text-sm text-slate-300">
              {tr(
                'Vui lòng đợi trong giây lát để mở thẳng giao diện trình chiếu đẹp mắt.',
                'Please wait a moment while we open your visual slide presentation.',
                '请稍候，正在为您直接打开教学幻灯片界面。',
                'プレゼンテーション画面を開くまで少々お待ちください。',
                '수업 슬라이드 화면을 여는 중입니다. 잠시만 기다려 주세요.'
              )}
            </p>
          </div>
        </div>
      ) : null}
      <TeachClassDialog
        open={attachClassOpen}
        loading={attachClassLoading}
        classes={attachClasses}
        locale={uiLocale}
        labels={{
          title: tr(
            `Chọn lớp để dạy Tiết ${activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1}`,
            `Choose a class for Lesson ${activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1}`,
            `选择第 ${activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1} 课时上课班级`,
            `第${activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1}時の授業クラスを選択`,
            `${activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1}차시 수업 학급 선택`
          ),
          lead: tr(
            'Chọn lớp bạn sắp giảng để mở cửa sổ học sinh lên tivi / máy chiếu và tự động lưu tiết dạy cho lớp đó.',
            'Pick the class you are teaching to open the student screen and record this lesson for the class.',
            '选择即将授课的班级，打开学生窗口并自动记录本节课时。',
            '授業するクラスを選んで生徒画面を開き、この時間を自動で記録します。',
            '수업할 학급을 선택하면 학생 창이 열리고 이 차시가 자동으로 연결됩니다.'
          ),
          autoReviewNote: tr(
            'Ghi chú: Chọn lớp sẽ tự động gắn bài ôn tập tương tác của tiết này vào mục Việc cần làm và gửi thông báo cho tất cả học sinh lớp đó.',
            'Note: Selecting a class automatically assigns this lesson’s interactive review as a to-do item and notifies all students in that class.',
            '提示：选择班级后，系统会自动将该课时的互动复习加入待办事项并通知该班全体学生。',
            'メモ：クラスを選ぶと、この時間のインタラクティブ復習が自動的に課題として追加され、クラスの生徒全員に通知されます。',
            '안내: 학급을 선택하면 이 차시의 인터랙티브 복습이 할 일로 자동 배정되고 해당 학급 모든 학생에게 알림이 전송됩니다.'
          ),
          loading: tr('Đang tải danh sách lớp…', 'Loading classes…', '正在加载班级…', 'クラスを読み込み中…', '학급 불러오는 중…'),
          empty: tr(
            'Chưa có lớp cùng khối và môn với giáo trình này. Bạn vẫn có thể mở cửa sổ học sinh ngay bên dưới.',
            'No classes match this grade and subject yet. You can still open the student window below.',
            '暂无同年级同科目的班级，您仍可在下方直接打开学生窗口。',
            '同じ学年・科目のクラスがまだありません。下からそのまま生徒画面を開けます。',
            '같은 학년·과목의 학급이 아직 없습니다. 아래에서 학생 창을 바로 열 수 있습니다.'
          ),
          skip: tr(
            'Không gắn lớp · Chỉ mở cửa sổ học sinh',
            'Skip class · Open student window only',
            '暂不关联班级 · 仅打开学生窗口',
            'クラス未選択で生徒画面を開く',
            '학급 연결 없이 학생 창만 열기'
          ),
        }}
        onPick={(cid) => void handleAttachClassPickFromSlide(cid)}
        onSkip={handleSkipAttachClassBeforeStudent}
        onDismiss={handleDismissAttachClassDialog}
      />
      {enterClass && (slides.length === 0 || lessonSlidesPending) ? (
        <div className="absolute inset-0 z-[80] flex items-center justify-center bg-slate-950 px-6 text-center">
          <div>
            <p className="text-2xl font-semibold">{tr('Đang soạn slide tiết 1', 'Preparing lesson 1 slides', '正在准备第 1 课时幻灯片', '第1時のスライドを準備中', '1차시 슬라이드를 준비 중')}</p>
            <p className="mt-3 text-base text-slate-300">{tr('Giữ cửa sổ này mở. Đừng tắt giữa chừng.', 'Keep this window open. Do not close it yet.', '请保持此窗口打开，不要中途关闭。', 'このウィンドウは開いたままにしてください。', '이 창을 닫지 마세요.')}</p>
          </div>
        </div>
      ) : null}
      {enterClass && studentGateOpen && slides.length > 0 && !lessonSlidesPending ? (
        <div className="absolute inset-0 z-[80] flex items-center justify-center bg-slate-950 px-6">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center text-slate-900 shadow-xl">
            <p className="text-xl font-semibold">
              {studentGateWaiting
                ? tr('Đang mở màn học sinh', 'Opening the student screen', '正在打开学生屏幕', '生徒画面を開いています', '학생 화면을 여는 중')
                : tr('Tiết 1 đã sẵn sàng', 'Lesson 1 is ready', '第 1 课时已准备好', '第1時の準備ができました', '1차시가 준비되었습니다')}
            </p>
            <p className="mt-2 text-sm text-slate-600">
              {studentGateWaiting
                ? tr('Giữ cửa sổ học sinh. Đợi nó hiện slide rồi bạn mới vào màn dạy.', 'Keep the student window open. Wait until its slides appear, then this screen becomes the teacher view.', '请保持学生窗口打开。等幻灯片出现后，此屏幕才进入授课。', '生徒ウィンドウは開いたままに。スライドが出てから、この画面で教えます。', '학생 창을 닫지 마세요. 슬라이드가 나온 뒤에 이 화면에서 수업합니다.')
                : tr('Bấm một lần để mở màn học sinh. Màn đó chiếu cho lớp. Xong bạn mới vào màn dạy.', 'Click once to open the student screen for the class. This window becomes the teacher view after that.', '点一次打开给学生看的屏幕。之后此窗口才进入授课。', '一度押してクラス用の画面を開きます。そのあと、このウィンドウで教えます。', '한 번 눌러 반에 보여줄 화면을 여세요. 그 다음 이 창에서 수업합니다.')}
            </p>
            {studentGateSlow ? (
              <p className="mt-3 text-sm font-medium text-amber-700">
                {tr('Màn học sinh chưa vào kịp. Bấm mở lại và giữ cửa sổ đó.', 'The student screen has not come in yet. Open it again and keep that window.', '学生屏幕还没进来。请再打开并保持该窗口。', '生徒画面がまだ入っていません。もう一度開き、そのウィンドウは残してください。', '학생 화면이 아직 들어오지 않았습니다. 다시 열고 그 창을 유지하세요.')}
              </p>
            ) : null}
            <button
              type="button"
              disabled={studentGateWaiting && !studentGateSlow}
              className="mt-5 h-14 w-full rounded-full bg-violet-600 text-lg font-bold text-white shadow-lg hover:bg-violet-700 disabled:opacity-60"
              onClick={() => {
                setStudentGateSlow(false)
                setStudentGateWaiting(true)
                studentOpenAttemptRef.current = true
                const opened = openStudentViewNow()
                if (!opened) {
                  studentOpenAttemptRef.current = false
                  setStudentGateWaiting(false)
                }
              }}
            >
              {studentGateWaiting && !studentGateSlow
                ? tr('Đang mở...', 'Opening...', '正在打开...', '開いています...', '여는 중...')
                : tr('Mở màn học sinh', 'Open the student screen', '打开学生屏幕', '生徒画面を開く', '학생 화면 열기')}
            </button>
          </div>
        </div>
      ) : null}
      <TeacherPhoneRemoteDialog
        open={phoneRemoteOpen}
        loginUrl={phoneLoginUrl}
        error={phoneRemoteError}
        busy={phoneRemoteBusy}
        onClose={() => setPhoneRemoteOpen(false)}
        tr={tr}
      />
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
      {exampleReviewOpen ? (
        <LessonExampleReviewDialog
          markdown={content}
          slides={slides}
          subjectId={lessonSubjectId || 'toan'}
          curriculumId={curriculumId}
          lessonNo={activeLessonNo}
          tr={tr}
          skipIfAlreadyConfirmed={reviewIsGate}
          onCancel={() => {
            reviewGateRef.current = false
            projectorPendingRef.current = false
            setReviewIsGate(false)
            setExampleReviewOpen(false)
          }}
          onEdit={(before, after, slideIndex) => {
            setContent((prev) => replaceLessonTextOnce(prev, before, after))
            setFullCurriculumMarkdown((prev) => {
              const next = replaceLessonTextOnce(prev, before, after)
              fullReviewRef.current = next
              return next
            })
            setSlides((prev) => {
              const next = patchSlidesWithReviewedExercise(prev, before, after, slideIndex)
              slidesRef.current = next
              setSlideTitles(next.map((slide) => slide.title ?? ''))
              return next
            })
          }}
          onPass={(nextMarkdown) => {
            reviewGateRef.current = false
            setReviewIsGate(false)
            setContent(nextMarkdown)
            const full = fullReviewRef.current.trim() ? fullReviewRef.current : fullCurriculumMarkdown
            setExampleReviewOpen(false)
            if (curriculumId && activeLessonNo) {
              const key = `${curriculumId}:${activeLessonNo}`
              reviewedThisSessionRef.current.add(key)
              writeLessonReviewDone(currentUserId, curriculumId, activeLessonNo)
              setLessonReviewDone(true)
              void markTeacherReviewedLessonAction({ curriculumId, lessonNo: activeLessonNo })
              void saveReviewedLessonMarkdownAction({
                curriculumId,
                lessonNo: activeLessonNo,
                lessonMarkdown: nextMarkdown,
                fullMarkdown: full,
              })
            }
            if (window.opener && !window.opener.closed) {
              window.opener.postMessage(
                {
                  type: 'curriculum-lesson-reviewed',
                  curriculumId,
                  lessonMarkdown: nextMarkdown,
                  fullCurriculumMarkdown: full,
                },
                window.location.origin
              )
            }
            if (!promptClassBeforeStudentWindow()) {
              launchStudentWindowAfterGate()
            }
          }}
        />
      ) : null}
      {/* Layout neo phải: thu nhỏ tới đâu chỉ bị cắt phần bên trái tới đó */}
      <div
        className={cn('flex flex-1 flex-col min-h-0 w-full', narrowTeacherLayout ? 'overflow-hidden' : 'shrink-0')}
      >
      {/* Thanh điều khiển đặt trên cùng. Mobile gom vào thanh nổi cạnh Ảnh cả bài. */}
      <div className={narrowTeacherLayout ? 'hidden' : 'shrink-0 border-b border-slate-700/80 bg-slate-900/80 backdrop-blur-sm'}>
        <ScrollableToolbarRail
          nudge={scrollHintShouldNudge}
          onOverflowChange={setTopBarOverflow}
          fadeFromClass="from-slate-900"
        >
        <PresentationControlBar
          variant="teacher"
          tr={tr}
          leftSlot={
            !worksheetId && !isStudioMode ? (
              <>
                <a
                  href="/giao-trinh?tab=library"
                  className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-500/70 bg-slate-800/90 px-2.5 text-xs font-semibold text-slate-100 whitespace-nowrap transition hover:bg-slate-700"
                  title={tr('Mở kho Giáo trình của tôi', 'Open My Curricula', '打开我的课程库', 'マイカリキュラムを開く', '내 교육과정 열기')}
                >
                  <FolderOpen className="h-4 w-4 shrink-0 text-violet-300" />
                  {tr('Giáo trình của tôi', 'My curricula', '我的课程', 'マイ教材', '내 교육과정')}
                </a>
                {curriculumId ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        disabled={switchingLessonNo !== null}
                        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-600/25 px-2.5 text-xs font-semibold text-sky-100 whitespace-nowrap transition hover:bg-sky-600/40 disabled:opacity-60"
                        title={tr('Chuyển tiết học hoặc xem bản chữ / gắn lớp dạy', 'Switch lesson or view text / attach class', '切换课时或查看教案/关联班级', '授業の切替・本文表示・クラス割当', '차시 전환 / 본문 보기 / 학급 연결')}
                      >
                        {switchingLessonNo !== null ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                        ) : null}
                        <span>
                          {tr('Tiết', 'Lesson', '第', '第', '')}{' '}
                          {activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1}
                          {curriculumLessonCount && curriculumLessonCount > 1 ? `/${curriculumLessonCount}` : ''}
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-80" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="z-[120] min-w-[210px]">
                      {Array.from(
                        { length: Math.max(curriculumLessonCount ?? 1, activeLessonNo ?? 1) },
                        (_, idx) => idx + 1
                      ).map((n) => {
                        const isCurrent = (activeLessonNo ?? 1) === n
                        return (
                          <DropdownMenuItem
                            key={n}
                            disabled={switchingLessonNo !== null}
                            onClick={() => {
                              if (!isCurrent && curriculumId) {
                                void loadCurriculumLessonInPlace(curriculumId, n, slideMode)
                              }
                            }}
                            className="flex items-center justify-between gap-2 text-xs font-medium"
                          >
                            <span>
                              {tr(`Tiết ${n}`, `Lesson ${n}`, `第 ${n} 课时`, `第${n}時`, `${n}차시`)}
                            </span>
                            {isCurrent ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : null}
                          </DropdownMenuItem>
                        )
                      })}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild className="text-xs font-medium">
                        <a href={`/giao-trinh?openCurriculum=${encodeURIComponent(curriculumId)}`}>
                          <FileText className="mr-2 h-3.5 w-3.5 text-violet-600" />
                          {tr('Xem bản chữ & Phiếu bài tập', 'View text & worksheets', '查看文字教案与练习', '本文・ワークシートを見る', '본문 및 활동지 보기')}
                        </a>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </>
            ) : undefined
          }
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
          onSandTimerStart={(sec) => {
            if (curriculumId && !worksheetId && !studioSampleMode) {
              trackCurriculumSectionOpen({ curriculumId, sectionKey: 'teaching_timer', lessonNo: activeLessonNo ?? 1 })
            }
            sendToStudentView({ type: 'sand-timer-start', seconds: sec })
          }}
          onPrev={() => sendSlideControl('slide-prev')}
          onNext={() => sendSlideControl('slide-next')}
          prevDisabled={beatAtStart}
          nextDisabled={beatAtEnd}
          onOpenStudentView={
            !phoneFollowerId && slides.length > 0
              ? () => {
                  if (studentSlideWindowIsLive(studentViewWindowRef.current)) viewOpenedStudentView()
                  else openStudentView()
                }
              : undefined
          }
          onProjectStudent={!phoneFollowerId && slides.length > 0 ? startStudentProjector : undefined}
          isStudentWindowOpen={studentViewOpened}
          isStudentCastActive={studentViewOpened && studentCastOnTv}
          onPhoneControl={!phoneFollowerId && slides.length > 0 ? () => setPhoneRemoteOpen(true) : undefined}
          onOpenClassroomGame={
            studioProps?.onOpenGame
              ? studioProps.onOpenGame
              : curriculumId && !worksheetId
                ? () => {
                    const lessonNo = activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1
                    const returnSlide =
                      typeof window !== 'undefined'
                        ? `${window.location.pathname}${window.location.search}`
                        : ''
                    const q = new URLSearchParams()
                    q.set('curriculum', curriculumId)
                    q.set('lesson', String(lessonNo))
                    if (returnSlide) q.set('returnSlide', returnSlide)
                    window.location.href = `/tro-choi?${q.toString()}`
                  }
                : undefined
          }
          onOpenLessonReview={
            studioProps?.onOpenReview
              ? studioProps.onOpenReview
              : curriculumId && !worksheetId
                ? () => {
                    const lessonNo = activeLessonNo && activeLessonNo >= 1 ? activeLessonNo : 1
                    const returnSlide =
                      typeof window !== 'undefined'
                        ? `${window.location.pathname}${window.location.search}`
                        : ''
                    const q = new URLSearchParams()
                    q.set('curriculum', curriculumId)
                    q.set('lesson', String(lessonNo))
                    if (returnSlide) q.set('returnSlide', returnSlide)
                    window.location.href = `/giao-trinh/lo-trinh?${q.toString()}`
                  }
                : undefined
          }
          onShareStudentDisplay={() => {
            if (isHandheldLessonScreen()) requestStudentWindowOnTv()
            else void shareStudentWindowToDisplay()
          }}
          compactTeacherBar={!narrowTeacherLayout}
          showInlineSlideIndex={!narrowTeacherLayout}
          extraToolsSlot={
            !narrowTeacherLayout && !curriculumId && !worksheetId && slides.length > 0 ? (
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-700/60 text-amber-200/90 whitespace-nowrap" title={tr('Lưu giáo trình vào kho để sửa và đề xuất', 'Save curriculum to edit and propose', '保存课程以编辑和建议', '保存して編集・提案', '저장 후 편집·제안')}>
                {tr('Chưa lưu kho', 'Unsaved', '未保存', '未保存', '미저장')}
              </span>
            ) : undefined
          }
          hideIndex
          hideInsert
          hideTeacherLeftButtons
          phoneTeacher={narrowTeacherLayout}
          appleMacBar={apple.mac}
        />
        </ScrollableToolbarRail>
      </div>
      {narrowTeacherLayout ? (
      <header className="shrink-0 border-b border-slate-700/80 bg-slate-900/80 backdrop-blur-sm flex flex-col">
        {/* Hàng thông tin – mobile & desktop cuộn ngang mượt kèm mũi tên ‹ › khi tràn */}
        <ScrollableToolbarRail
          nudge={scrollHintShouldNudge}
          onOverflowChange={setInfoBarOverflow}
          fadeFromClass="from-slate-900"
          scrollerClassName={cn('px-3 md:px-5', narrowTeacherLayout ? 'py-1.5' : 'py-2')}
        >
        <div className={cn('flex items-center w-max min-w-full', narrowTeacherLayout ? 'gap-1.5 flex-nowrap justify-start' : 'gap-2 md:gap-3 flex-nowrap justify-end')}>
          <div className={cn('flex items-center shrink-0 min-w-max', narrowTeacherLayout ? 'gap-1.5 flex-nowrap' : 'gap-2 md:gap-3 flex-wrap md:flex-nowrap landscape:flex-nowrap')}>
            {!worksheetId && slides.length > 0 ? (() => {
              const bilingualSwitchOn = bilingualMode || hasNativeBilingual
              return (
                <button
                  type="button"
                  role="switch"
                  aria-checked={bilingualSwitchOn}
                  data-teacher-chrome
                  disabled={bilingualLoading}
                  onClick={() => void handleToggleBilingualMode()}
                  title={
                    isEnglishLessonSubject
                      ? bilingualSwitchOn
                        ? tr('Gạt tắt để chỉ hiện Tiếng Anh', 'Turn off to show English only', '关闭仅显示英语', 'オフにして英語のみ表示', '꺼서 영어만 표시')
                        : tr('Gạt bật Song ngữ Anh Việt để hiển thị thêm phụ đề Tiếng Việt', 'Turn on Bilingual EN–VI to show Vietnamese subtitles', '开启英越双语以显示越南语字幕', 'バイリンガルをオンにしてベトナム語字幕を表示', '이중 언어를 켜서 베트남어 자막 표시')
                      : bilingualSwitchOn
                        ? tr('Gạt tắt để chỉ hiện Tiếng Việt', 'Turn off to show Vietnamese only', '关闭仅显示越南语', 'オフにしてベトナム語のみ表示', '꺼서 베트남어만 표시')
                        : tr('Gạt bật Song ngữ Việt Anh (tự động dùng kho chung + nghe Anh-Anh & tra từ)', 'Turn on Bilingual Vietnamese–English (shared cache + British English audio & lookup)', '开启越英双语（共享库+英式朗读与查词）', 'バイリンガルをオン（共有キャッシュ＋英式音声・辞書）', '이중 언어 켜기(공유 캐시 + 영국식 발음/사전)')
                  }
                  className={cn(
                    'inline-flex shrink-0 items-center rounded-lg border font-semibold whitespace-nowrap transition-colors disabled:opacity-60',
                    narrowTeacherLayout ? 'h-7 gap-1 px-1.5 text-[11px]' : 'h-8 gap-2 px-2.5 text-xs',
                    bilingualSwitchOn
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                      : 'border-slate-500/70 bg-slate-800/70 text-slate-300 hover:bg-slate-700/80'
                  )}
                >
                  {bilingualLoading ? (
                    <Loader2 className={cn('animate-spin shrink-0', narrowTeacherLayout ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
                  ) : (
                    <Languages className={cn('shrink-0', narrowTeacherLayout ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
                  )}
                  <span>
                    {narrowTeacherLayout
                      ? bilingualLoading
                        ? '...'
                        : isEnglishLessonSubject
                          ? 'EN·VI'
                          : 'VI·EN'
                      : bilingualLoading
                        ? isEnglishLessonSubject
                          ? tr('Đang bật phụ đề...', 'Enabling subtitles...', '开启字幕中...', '字幕切替中...', '자막 켜는 중...')
                          : tr('Đang bật Song ngữ...', 'Enabling bilingual...', '开启双语中...', 'バイリンガル切替中...', '이중 언어 전환 중...')
                        : isEnglishLessonSubject
                          ? tr('Song ngữ Anh Việt', 'Bilingual EN–VI', '英越双语', '英越バイリンガル', '영-베 이중 언어')
                          : tr('Song ngữ Việt Anh', 'Bilingual VI–EN', '越英双语', 'バイリンガル', '이중 언어')}
                  </span>
                  {narrowTeacherLayout ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-1.5 w-1.5 shrink-0 rounded-full',
                        bilingualSwitchOn ? 'bg-emerald-400' : 'bg-slate-500'
                      )}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors',
                        bilingualSwitchOn ? 'bg-emerald-400' : 'bg-slate-600'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform',
                          bilingualSwitchOn ? 'translate-x-3.5' : 'translate-x-0.5'
                        )}
                      />
                    </span>
                  )}
                </button>
              )
            })() : null}
            {narrowTeacherLayout && !worksheetId ? (
              <div ref={phoneImageActionsRef} className="flex shrink-0 items-center overflow-hidden rounded-lg border border-slate-500/70 bg-slate-800/60">
                {(() => {
                  const onSlideImage = leftPanelMode !== 'whiteboard' && infographicSourceView === 'slide'
                  const showWhiteboardLabel = onSlideImage && !slideAssistantGenerating
                  return (
                    <button
                      type="button"
                      data-teacher-chrome
                      onClick={() => {
                        if (showWhiteboardLabel) {
                          openTeacherWhiteboard()
                          return
                        }
                        const hasSlideImg = Boolean(slides[currentIndex]?.assistantImage?.imageUrl)
                        handleSwitchInfographicSource('slide')
                        if (!hasSlideImg && curriculumId) {
                          handleSlideAssistantClick()
                        }
                      }}
                      disabled={slideAssistantGenerating && !showWhiteboardLabel}
                      className={cn(
                        'h-7 px-2.5 text-[11px] font-semibold transition-colors',
                        showWhiteboardLabel
                          ? 'bg-sky-500/30 text-sky-100 active:bg-sky-500/40'
                          : 'bg-emerald-500/30 text-emerald-100 active:bg-emerald-500/40',
                        slideAssistantGenerating && !showWhiteboardLabel && 'cursor-not-allowed opacity-50'
                      )}
                    >
                      {slideAssistantGenerating
                        ? tr('Đang tạo...', 'Creating...', '生成中...', '作成中...', '생성 중...')
                        : showWhiteboardLabel
                          ? tr('Bảng trắng', 'Whiteboard', '白板', 'ホワイトボード', '화이트보드')
                          : tr('Slide', 'Slide', '幻灯片', 'スライド', '슬라이드')}
                    </button>
                  )
                })()}
                {(() => {
                  const lessonNo = activeLessonNo && activeLessonNo > 0 ? activeLessonNo : 1
                  const lessonLabel = tr(`Ảnh tiết ${lessonNo}`, `Lesson ${lessonNo}`, `课时${lessonNo}`, `授業${lessonNo}`, `${lessonNo}차시`)
                  const curriculumLabel = tr('Ảnh cả bài', 'Whole lesson', '整课图', '全体', '전체')
                  if (!hasLessonInfographic && !hasCurriculumInfographic) return null
                  const both = hasLessonInfographic && hasCurriculumInfographic
                  const showingLesson = leftPanelMode !== 'whiteboard' && infographicSourceView === 'lesson'
                  const showingCurriculum = leftPanelMode !== 'whiteboard' && infographicSourceView === 'curriculum'
                  let label = curriculumLabel
                  let target: 'lesson' | 'curriculum' = 'curriculum'
                  let active = false
                  if (both) {
                    if (showingLesson) {
                      // Đang mở Ảnh tiết X → nút hiện "Ảnh cả bài" để bấm chuyển sang cả bài
                      label = curriculumLabel
                      target = 'curriculum'
                    } else {
                      // Đang mở Ảnh cả bài (hoặc Slide / Bảng trắng) → nút hiện "Ảnh tiết X" theo đúng tiết hiện tại
                      label = lessonLabel
                      target = 'lesson'
                    }
                  } else if (hasLessonInfographic) {
                    label = lessonLabel
                    target = 'lesson'
                    active = showingLesson
                  } else {
                    label = curriculumLabel
                    target = 'curriculum'
                    active = showingCurriculum
                  }
                  return (
                    <button
                      type="button"
                      onClick={() => handleSwitchInfographicSource(target)}
                      className={cn(
                        'h-7 border-l border-slate-600/70 px-2.5 text-[11px] font-medium transition-colors',
                        active
                          ? 'bg-amber-500/30 text-amber-100'
                          : 'text-slate-100 active:bg-slate-700/60'
                      )}
                    >
                      {label}
                    </button>
                  )
                })()}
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
            {narrowTeacherLayout ? null : (
              <h1 className="text-sm md:text-base font-semibold text-amber-400/95 tracking-tight">
                {worksheetId ? tr('Phiếu bài tập + Ghi chú', 'Worksheet + Notes', '练习+备注', 'ワークシート+メモ', '워크시트+메모') : tr('Giáo trình + Ghi chú', 'Curriculum + Notes', '课程+备注', 'カリキュラム+メモ', '교육과정+메모')}
              </h1>
            )}
            {!curriculumId && !worksheetId && slides.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded bg-slate-600/40 text-amber-200/90" title={tr('Lưu giáo trình vào kho để sửa và đề xuất', 'Save curriculum to edit and propose', '保存课程以编辑和建议', '保存して編集・提案', '저장 후 편집·제안')}>
                {tr('Lưu giáo trình vào kho', 'Save to library', '保存到库', '保存して利用', '저장 후 사용')}
              </span>
            )}
            {worksheetId && slides.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded bg-slate-600/40 text-amber-200/90" title={tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')}>
                {tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')}
              </span>
            )}
            {topic && !narrowTeacherLayout ? <span className="text-slate-400 text-sm truncate max-w-[min(100vw-6rem,240px)] md:max-w-[180px]" title={topic}>{topic}</span> : null}
          </div>
        </div>
        </ScrollableToolbarRail>
      </header>
      ) : null}
      <ToolbarScrollCoachmark
        active={topBarOverflow || (narrowTeacherLayout && infoBarOverflow) || phoneDockOverflow}
        narrowLayout={narrowTeacherLayout}
        tr={tr}
        onEligibilityChange={setScrollHintShouldNudge}
      />

      {!content ? (
        <div className="flex-1 flex items-center justify-center p-4 md:p-8 bg-slate-900/30">
          <div className="text-center space-y-4 md:space-y-6 max-w-sm px-2">
            {phoneFollowerId ? (
              <p className="text-slate-400 text-sm">{phoneRemoteError || tr('Đang mở bảng điều khiển trên điện thoại...', 'Opening the phone remote...', '正在打开手机操控...', 'スマホ操作を開いています...', '휴대폰 조작 화면을 여는 중...')}</p>
            ) : deskLinkId ? (
              <p className="text-slate-300 text-sm">{deskLinkError || tr('Đang mở tiết trên máy tính...', 'Opening this lesson on the computer...', '正在电脑上打开这一课...', 'パソコンでこの授業を開いています...', '컴퓨터에서 이 수업을 여는 중...')}</p>
            ) : worksheetLoading ? (
              <p className="text-slate-400 text-sm">{tr('Đang tải phiếu bài tập...', 'Loading worksheet...', '正在加载练习...', 'ワークシートを読み込み中...', '워크시트 로딩 중...')}</p>
            ) : worksheetId ? (
              <p className="text-slate-400 text-sm">{tr('Không tải được phiếu bài tập.', 'Could not load worksheet.', '无法加载练习。', 'ワークシートを読み込めません。', '워크시트를 불러올 수 없습니다.')}</p>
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
            'flex-1 flex min-h-0 w-full',
            !whiteboardFullscreenOpen && 'isolate',
            narrowTeacherLayout ? 'flex-col overflow-hidden' : apple.mac ? 'w-full min-w-0 flex-row overflow-hidden' : 'shrink-0 flex-row justify-end overflow-hidden',
            whiteboardFullscreenOpen && '!overflow-visible'
          )}
        >
          <div
            className={cn(
              'flex min-h-0 min-w-0',
              narrowTeacherLayout ? 'h-full w-full min-h-0 flex-1 flex-col' : apple.mac ? 'h-full w-full min-w-0' : 'h-full shrink-0'
            )}
            style={
              narrowTeacherLayout
                ? undefined
                : apple.mac
                  ? { width: '100%', minWidth: 0, maxWidth: '100%' }
                  : {
                      width: stableLayoutWidth,
                      /* Cố định minWidth theo tab — tránh đổi khi leftWidePanel để cột không giật */
                      minWidth: Math.max(stableLayoutWidth, 1280),
                    }
            }
          >
          <div
            className={cn(
              'min-w-0 flex flex-col bg-slate-900/20 border-slate-700/60',
              !whiteboardFullscreenOpen && 'overflow-hidden isolate',
              narrowTeacherLayout
                ? cn(
                    'w-full border-b border-r-0',
                    leftPanelMode === 'whiteboard' ? 'min-h-0 basis-0 flex-[1.55]' : 'h-auto shrink-0',
                    fullSlide && !whiteboardFullscreenOpen && 'hidden',
                  )
                : 'shrink-0 border-r',
              /* Luôn 50% — không đổi 45%/50% theo tab (nguyên nhân cụm Giáo trình|Infographic|Visual bị nhảy) */
              !narrowTeacherLayout && (fullSlide && !whiteboardFullscreenOpen ? 'hidden' : 'w-1/2')
            )}
          >
            {/* Cùng chiều cao với header cột phải (h-11 md:h-12). w-full + min-w-0: nội dung markdown không làm giãn cột và đẩy cụm tab. */}
            <div className={narrowTeacherLayout ? 'hidden' : 'flex h-11 w-full min-w-0 shrink-0 items-center justify-between gap-2 overflow-hidden border-b border-slate-700/60 bg-slate-900/30 px-3 text-xs font-medium uppercase tracking-wider text-slate-400 md:h-12 md:px-4'}>
              <span className="shrink-0 truncate">{worksheetId ? tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트') : tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')}</span>
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="ml-auto flex shrink-0 rounded-lg border border-slate-600/80 overflow-hidden bg-slate-800/50">
                  <button type="button" onClick={() => setLeftPanelMode('curriculum')} className={['px-3 py-1.5 text-[11px] font-medium transition-colors h-8 flex items-center', leftPanelMode === 'curriculum' ? 'bg-amber-500/30 text-amber-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'].join(' ')}>
                    {worksheetId ? tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트') : tr('Giáo trình', 'Curriculum', '课程', 'カリキュラム', '교육과정')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftPanelMode('visual')}
                    className={[
                      'px-3 py-1.5 text-[11px] font-medium transition-colors h-8 flex items-center border-l border-slate-600/70',
                      (leftPanelMode as string) === 'visual' ? 'bg-amber-500/30 text-amber-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50',
                    ].join(' ')}
                  >
                    {tr('Visual', 'Visual', '视觉', 'ビジュアル', '비주얼')}
                  </button>
                  {worksheetId ? null : (
                    <button
                      type="button"
                      onClick={openTeacherWhiteboard}
                      className={[
                        'px-3 py-1.5 text-[11px] font-medium transition-colors h-8 flex items-center border-l border-slate-600/70',
                        leftPanelMode === 'whiteboard' ? 'bg-sky-500/30 text-sky-200' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50',
                      ].join(' ')}
                    >
                      {tr('Bảng trắng', 'Whiteboard', '白板', 'ホワイトボード', '화이트보드')}
                    </button>
                  )}
                  {(() => {
                    const hasCurriculumText = Boolean(content || sections.length > 0)
                    const canExpandCurriculumLeft =
                      leftPanelMode === 'whiteboard'
                        ? !worksheetId
                        : leftPanelMode === 'curriculum'
                          ? hasCurriculumText
                          : leftPanelMode === 'infographic'
                            ? !worksheetId && !!activeVisualInfographic
                            : currentVisualHasAny || (!worksheetId && !!activeVisualInfographic)
                    const runExpand = () => {
                      if (leftPanelMode === 'whiteboard') {
                        if (!worksheetId) {
                          if (whiteboardFullscreenOpen) closeTeacherWhiteboardFullscreen()
                          else openTeacherWhiteboardFullscreen()
                        }
                        return
                      }
                      if (leftPanelMode === 'curriculum') {
                        if (hasCurriculumText) {
                          if (curriculumFullscreenOpen) closeTeacherCurriculumFullscreen()
                          else openTeacherCurriculumFullscreen()
                        }
                        return
                      }
                      if (leftPanelMode === 'infographic') {
                        if (!worksheetId && activeVisualInfographic) openTeacherInfographicFullscreen()
                        return
                      }
                      if (currentVisualHasAny) openTeacherVisualFullscreen()
                      else if (!worksheetId && activeVisualInfographic) openTeacherInfographicFullscreen()
                    }
                    const expandTitle =
                      leftPanelMode === 'whiteboard'
                        ? tr('Mở rộng Bảng trắng toàn màn hình', 'Whiteboard fullscreen', '白板全屏', 'ホワイトボード全画面', '화이트보드 전체 화면')
                        : leftPanelMode === 'curriculum'
                          ? worksheetId
                            ? tr('Mở rộng Phiếu bài tập toàn màn hình', 'Worksheet fullscreen', '练习全屏', 'ワークシート全画面', '워크시트 전체 화면')
                            : tr('Mở rộng Giáo trình toàn màn hình', 'Curriculum fullscreen', '课程全屏', 'カリキュラム全画面', '교육과정 전체 화면')
                          : leftPanelMode === 'infographic'
                            ? activeVisualInfographic
                              ? tr('Infographic toàn màn hình', 'Infographic fullscreen', '信息图全屏', 'インフォグラフィック全画面', '인포그래픽 전체 화면')
                              : tr('Chưa có infographic', 'No infographic', '尚无信息图', 'インフォグラフィックがありません', '인포그래픽 없음')
                            : currentVisualHasAny
                              ? tr('Mở rộng Visual toàn màn hình', 'Visual fullscreen', '视觉全屏', 'ビジュアル全画面', '비주얼 전체 화면')
                              : !worksheetId && activeVisualInfographic
                                ? tr('Infographic toàn màn hình', 'Infographic fullscreen', '信息图全屏', 'インフォグラフィック全画面', '인포그래픽 전체 화면')
                                : tr('Chưa có nội dung Visual trên slide này', 'No visual content on this slide', '此幻灯片尚无视觉内容', 'このスライドにビジュアルがありません', '이 슬라이드에 비주얼 없음')
                    return (
                      <button
                        type="button"
                        disabled={!canExpandCurriculumLeft}
                        onMouseDown={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                        }}
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          if (canExpandCurriculumLeft) runExpand()
                        }}
                        className={cn(
                          'py-1.5 px-3 text-[11px] border-l border-slate-600/70 h-8 flex items-center shrink-0',
                          canExpandCurriculumLeft
                            ? 'text-slate-200 hover:bg-slate-700/50'
                            : 'text-slate-500 cursor-not-allowed opacity-60'
                        )}
                        title={expandTitle}
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    )
                  })()}
                  <button type="button" className="px-3 py-1.5 text-slate-300/60 border-l border-slate-600/40 h-8 flex items-center cursor-default" title={tr('Luồng chèn đã tắt', 'Insert flow disabled', '插入流程已禁用', '挿入フローは無効', '삽입 흐름 비활성화')}>
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
            <div ref={teacherLeftColumnScrollRef} className={cn('min-w-0 flex-1 overflow-y-scroll overflow-x-hidden overscroll-y-contain p-4 space-y-3 pr-2 scroll-smooth min-h-0 text-left', leftWidePanel && 'p-0 pr-0 space-y-0 overflow-hidden', whiteboardFullscreenOpen && '!overflow-visible')}>
              {leftPanelMode === 'whiteboard' ? (
                <div
                  className={
                    whiteboardFullscreenOpen
                      ? 'fixed inset-0 z-[105] flex min-h-0 flex-col bg-slate-950'
                      : 'flex h-full min-h-0 flex-col'
                  }
                >
                  {whiteboardFullscreenOpen ? (
                    <div
                      data-teacher-chrome
                      className="z-20 flex h-11 w-full shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3 text-white sm:h-12 sm:px-4"
                    >
                      <span className="min-w-0 truncate text-sm font-medium text-sky-200">
                        {tr('Bảng trắng', 'Whiteboard', '白板', 'ホワイトボード', '화이트보드')}
                      </span>
                      <button
                        type="button"
                        onClick={closeTeacherWhiteboardFullscreen}
                        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-xs font-medium text-white transition-colors hover:bg-white/25 sm:text-sm"
                        title={tr('Thu gọn', 'Exit fullscreen', '收起', '閉じる', '닫기')}
                      >
                        <Minimize2 className="h-4 w-4" aria-hidden />
                        <span>{tr('Thu gọn', 'Close', '收起', '閉じる', '닫기')}</span>
                      </button>
                    </div>
                  ) : null}
                  <div className="h-full min-h-0 flex-1">
                    <TeacherWhiteboardCanvas
                      state={whiteboardState}
                      onStateChange={(next) => commitWhiteboardRef.current(next)}
                      onBroadcast={broadcastWhiteboard}
                      simHost={figureSimHost}
                      followedSimRef={followedFigureSimRef}
                      onSim={publishFigureSim}
                      onClaimSim={claimFigureSim}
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
                          space3d: point.space3d === true,
                          dx3d: point.dx3d,
                          dy3d: point.dy3d,
                          relX: point.relX,
                          relY: point.relY,
                          worldX: point.worldX,
                          worldY: point.worldY,
                        })
                      }}
                      gradeLevelId={lessonGradeLevelId}
                      tr={tr}
                    />
                  </div>
                  {false ? (
                    <div
                      className="flex shrink-0 flex-wrap items-center gap-1 border-t border-slate-700 bg-slate-950 px-2 py-1.5"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      {(() => {
                        const slide = slides[currentIndex]
                        const rawBlocks = slide?.blocks
                        const slideBlocks = Array.isArray(rawBlocks) ? rawBlocks ?? [] : []
                        const blks = !slide ? [] : (slideBlocks.length ? slideBlocks : slide.content ? parseContentToBlocks(slide.content ?? '') : [])
                        const typableIdx = typableSolutionBlockIndices(blks, answerRevealJumpOpts)
                        const typableKeys: string[] = []
                        const numberedTitle = studentCurriculumRemoteMode === 'markdown-all'
                        const titleText = curriculumSlideTitleTypingText(currentIndex, slide?.title ?? '', numberedTitle)
                        if (curriculumId && worksheetAnswerSegmentCount(titleText) > 0) typableKeys.push(curriculumSlideTitleRevealKey(currentIndex))
                        typableKeys.push(...typableIdx.map((bi) => `${currentIndex}-${bi}`))
                        const typingOn = typableKeys.length > 0 && answerTypingEnabled[typableKeys[0]] !== false
                        const slidePaused = typableKeys.length > 0 && typableKeys.every((k) => answerTypingPaused[k] === true)
                        const dockBtn = 'flex h-8 shrink-0 items-center rounded-lg border px-2 text-[11px] font-medium'
                        return (
                          <>
                            <TeacherPhoneAutoPlayPicker
                              running={remoteAutoPlay}
                              intervalSeconds={remoteAutoPlayIntervalMs / 1000}
                              className={cn(dockBtn, remoteAutoPlay ? 'border-amber-400/70 bg-amber-500/25 text-amber-100' : 'border-white/25 bg-white/10 text-white')}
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
                              className={cn(dockBtn, typingOn ? 'border-amber-400/70 bg-amber-500/25 text-amber-100' : 'border-white/25 bg-white/10 text-white')}
                              onClick={() => {
                                const nextOn = !answerTypingSegmentsGloballyEnabled
                                setAnswerTypingSegmentsGloballyEnabled(nextOn)
                                setAnswerTypingPaused({})
                                publishTypingState(true, { typingOn: nextOn, paused: {} })
                              }}
                            >
                              {typingOn ? tr('Tắt gõ', 'Typing off', '关打字', 'OFF', '끔') : tr('Bật gõ', 'Typing on', '开打字', 'ON', '켬')}
                            </button>
                            <button
                              type="button"
                              disabled={!typingOn}
                              className={cn(dockBtn, 'border-white/25 bg-white/10 text-white disabled:opacity-40')}
                              onClick={() => {
                                const nextPaused = !slidePaused
                                const n: Record<string, boolean> = { ...answerTypingPaused }
                                for (const k of typableKeys) {
                                  if (nextPaused) n[k] = true
                                  else delete n[k]
                                }
                                setAnswerTypingPaused(n)
                                publishTypingState(true, { paused: n })
                              }}
                            >
                              {slidePaused ? tr('Gõ tiếp', 'Resume', '继续', '再開', '재개') : tr('Tạm dừng', 'Pause', '暂停', '停止', '일시정지')}
                            </button>
                            <FullSlideToggleButton
                              full={fullSlide}
                              onClick={toggleFullSlide}
                              tr={tr}
                              className={cn(dockBtn, 'border-white/25 bg-white/10 text-white')}
                            />
                            {phoneFollowerId ? (
                              <button
                                type="button"
                                aria-pressed={desktopImageOpen}
                                className={cn(dockBtn, desktopImageOpen ? 'border-amber-400/70 bg-amber-500/25 text-amber-100' : 'border-white/25 bg-white/10 text-white')}
                                onClick={() => {
                                  const nextOpen = !desktopImageOpen
                                  setDesktopImageOpen(nextOpen)
                                  claimTypingDriver()
                                  const reveal = { ...answerRevealProgressRef.current }
                                  if (nextOpen) {
                                    publishSessionCommand({ type: 'infographic-fullscreen-close' })
                                    publishSessionCommand({ type: 'presentation-mode', mode: 'slide-interaction' })
                                    publishSessionCommand({ type: 'visual-fullscreen-open', worksheetAnswerReveal: reveal })
                                  } else {
                                    publishSessionCommand({ type: 'visual-fullscreen-close', worksheetAnswerReveal: reveal })
                                  }
                                }}
                              >
                                {desktopImageOpen
                                  ? tr('Đóng ảnh', 'Close image', '关闭图片', '画像を閉じる', '이미지 닫기')
                                  : tr('Mở ảnh', 'Open image', '打开图片', '画像を開く', '이미지 열기')}
                              </button>
                            ) : null}
                          </>
                        )
                      })()}
                    </div>
                  ) : null}
                </div>
              ) : leftPanelMode === 'visual' ? (
                (() => {
                  const s = slides[currentIndex]
                  if (!s) return <p className="text-slate-500 text-sm">{tr('Không có slide', 'No slide', '无幻灯片', 'スライドなし', '슬라이드 없음')}</p>
                  const { layout, cells } = getVisualCellsForPresentation(
                    s,
                    activeVisualInfographic,
                    [lessonInfographic?.imageUrl, curriculumInfographic?.imageUrl],
                    infographicSourceView !== 'visual'
                  )
                  const canGenerateVisualInfographic = !worksheetId && !curriculumInfographic && !!curriculumId
                  const visualInfographicCostLabel = lessonInfographicCostLabel
                  const slideNum = (
                    !worksheetId && studentCurriculumRemoteMode === 'markdown-all' && infographicSourceView === 'slide'
                      ? chainImageSlideIndex
                      : currentIndex
                  ) + 1
                  const slideTotal = slideTitles.length || slides.length
                  const visualCellLabel = (cell: number) => `${slideNum}-${cell}/${slideTotal}`
                  const gradient = DARK_GRADIENTS[currentIndex % DARK_GRADIENTS.length]
                  const infographicStableBackground = 'linear-gradient(180deg, #0b1220 0%, #0f172a 100%)'
                  const visualUsesCurriculumInfographic = cells.some((c) =>
                    c.imageUrl && visualImageIsCurriculumInfographic(c.imageUrl, activeVisualInfographic)
                  )
                  const visualUsesFourCellData = layout === 4 && cells.some((c) => c.visualEmbed || c.imageUrl)
                  const gridClass =
                    layout === 2 ? 'grid min-h-0 grid-rows-2 gap-1' : layout === 4 ? 'grid min-h-0 grid-cols-2 grid-rows-2 gap-1' : ''
                  return (
                    <div
                      key={activeVisualInfographicRenderKey}
                      className="flex h-full w-full min-h-0 flex-col overflow-hidden"
                      style={{
                        background: visualUsesCurriculumInfographic || visualUsesFourCellData ? infographicStableBackground : gradient,
                      }}
                    >
                      {!worksheetId && !narrowTeacherLayout && (
                        <div
                          data-teacher-chrome
                          className="z-20 flex h-8 shrink-0 flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-slate-950 px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">{slideNum}</span>
                          <div className="flex shrink-0 overflow-hidden rounded-md border border-slate-500/70 bg-slate-800/50">
                            <button
                              type="button"
                              onClick={handleSlideAssistantClick}
                              disabled={slideAssistantGenerating || !curriculumId}
                              className={cn(
                                'h-7 px-2.5 text-[11px] font-medium transition-colors',
                                infographicSourceView === 'slide'
                                  ? 'bg-emerald-500/30 text-emerald-100'
                                  : 'text-slate-300 hover:bg-slate-700/50',
                                (slideAssistantGenerating || !curriculumId) && 'cursor-not-allowed opacity-50 hover:bg-transparent'
                              )}
                              title={tr(
                                'Ảnh trợ giảng của slide này. Chưa có thì tạo, đang xem thì tạo lại.',
                                'Teaching image for this slide. Create it if missing, or regenerate while it is showing.',
                                '本幻灯片的助教图。没有则创建，正在查看则重新生成。',
                                'このスライドの補助画像。未作成なら作成、表示中なら再生成。',
                                '이 슬라이드의 도우미 이미지. 없으면 만들고, 보는 중이면 다시 만듭니다.'
                              )}
                            >
                              {slideAssistantGenerating
                                ? tr('Đang tạo...', 'Creating...', '生成中...', '作成中...', '생성 중...')
                                : tr('Ảnh slide', 'Slide image', '幻灯片图', 'スライド画像', '슬라이드 이미지')}
                            </button>
                            <button
                              type="button"
                                onClick={() => handleSwitchInfographicSource('lesson')}
                              disabled={!hasLessonInfographic}
                              className={cn(
                                'h-7 border-l border-slate-600/70 px-2.5 text-[11px] font-medium transition-colors',
                                infographicSourceView === 'lesson'
                                  ? 'bg-amber-500/30 text-amber-200'
                                  : 'text-slate-300 hover:bg-slate-700/50',
                                !hasLessonInfographic && 'cursor-not-allowed opacity-50 hover:bg-transparent'
                              )}
                              title={tr('Hiển thị ảnh infographic theo tiết', 'Show lesson infographic image', '显示课时信息图', '授業インフォグラフィックを表示', '차시 인포그래픽 표시')}
                            >
                              {tr('Ảnh tiết', 'Lesson image', '课时图', '授業画像', '차시 이미지')}
                            </button>
                            <button
                              type="button"
                                onClick={() => handleSwitchInfographicSource('curriculum')}
                              disabled={!hasCurriculumInfographic}
                              className={cn(
                                'h-7 border-l border-slate-600/70 px-2.5 text-[11px] font-medium transition-colors',
                                infographicSourceView === 'curriculum'
                                  ? 'bg-amber-500/30 text-amber-200'
                                  : 'text-slate-300 hover:bg-slate-700/50',
                                !hasCurriculumInfographic && 'cursor-not-allowed opacity-50 hover:bg-transparent'
                              )}
                              title={tr('Hiển thị ảnh infographic cả bài', 'Show curriculum infographic image', '显示全课信息图', '全体インフォグラフィックを表示', '전체 인포그래픽 표시')}
                            >
                              {tr('Ảnh cả bài', 'Curriculum image', '整课图', '全体画像', '전체 이미지')}
                            </button>
                          </div>
                          <div className="ml-auto flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleRegenerateCurrentSlideImage}
                            disabled={slideAssistantGenerating || !curriculumId}
                            title={tr(
                              'Tạo lại ảnh của đúng slide đang mở. Mặc định NanoAI 2M, 1 credit.',
                              'Regenerate the image of the open slide. NanoAI 2M, 1 credit.',
                              '重新生成当前幻灯片的图。默认 NanoAI 2M，1 积分。',
                              '開いているスライドの画像を再作成。NanoAI 2M、1クレジット。',
                              '열린 슬라이드 이미지를 다시 만듭니다. NanoAI 2M, 1크레딧.'
                            )}
                            className="h-7 shrink-0 rounded-md border border-violet-400/40 bg-violet-500/20 px-2 text-[11px] font-semibold text-violet-100 hover:bg-violet-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {slideAssistantGenerating
                              ? tr('Đang tạo...', 'Creating...', '生成中...', '作成中...', '생성 중...')
                              : tr('Tạo lại slide (1)', 'Redo slide (1)', '重做幻灯片 (1)', 'スライド再作成 (1)', '슬라이드 다시 (1)')}
                          </button>
                          {showLessonInfographicAction ? (
                          <button
                            type="button"
                            onClick={handleBarLessonInfographic}
                            disabled={lessonInfographicGenerating || !activeLessonNo || !curriculumId}
                            title={tr(
                              hasLessonInfographic ? 'Tạo lại ảnh của tiết này. NanoAI 2M, 1 credit.' : 'Tạo ảnh tiết này. Lần đầu của tiết sách giáo khoa không trừ credit.',
                              hasLessonInfographic ? 'Regenerate this lesson image. NanoAI 2M, 1 credit.' : 'Create this lesson image. The first textbook lesson image is free.',
                              hasLessonInfographic ? '重新生成本课时的图。NanoAI 2M，1 积分。' : '创建本课时的图。教科书课时首次免费。',
                              hasLessonInfographic ? 'この授業の画像を再作成。NanoAI 2M、1クレジット。' : 'この授業の画像を作成。教科書の初回は無料。',
                              hasLessonInfographic ? '이 차시 이미지를 다시 만듭니다. NanoAI 2M, 1크레딧.' : '이 차시 이미지를 만듭니다. 교과서 첫 생성은 무료.'
                            )}
                            className="h-7 shrink-0 rounded-md border border-cyan-300/60 bg-cyan-500/20 px-2 text-[11px] font-semibold tracking-normal text-cyan-100 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {lessonInfographicGenerating
                              ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                              : tr(hasLessonInfographic ? 'Tạo lại tiết (1)' : 'Tạo tiết', hasLessonInfographic ? 'Redo lesson (1)' : 'New lesson', hasLessonInfographic ? '重做课时 (1)' : '创建课时', hasLessonInfographic ? '授業を再作成 (1)' : '授業を作成', hasLessonInfographic ? '차시 다시 (1)' : '차시 만들기')}
                          </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={handleBarCurriculumInfographic}
                            disabled={infographicGenerating || !curriculumId}
                            title={tr(
                              hasCurriculumInfographic ? 'Tạo lại ảnh cả bài. NanoAI 2M, 1 credit.' : 'Tạo ảnh cả bài. Lần đầu của bài sách giáo khoa không trừ credit.',
                              hasCurriculumInfographic ? 'Regenerate the curriculum image. NanoAI 2M, 1 credit.' : 'Create the curriculum image. The first textbook image is free.',
                              hasCurriculumInfographic ? '重新生成整课图。NanoAI 2M，1 积分。' : '创建整课图。教科书首次免费。',
                              hasCurriculumInfographic ? '全体画像を再作成。NanoAI 2M、1クレジット。' : '全体画像を作成。教科書の初回は無料。',
                              hasCurriculumInfographic ? '전체 이미지를 다시 만듭니다. NanoAI 2M, 1크레딧.' : '전체 이미지를 만듭니다. 교과서 첫 생성은 무료.'
                            )}
                            className="h-7 shrink-0 rounded-md border border-amber-300/60 bg-amber-500/20 px-2 text-[11px] font-semibold tracking-normal text-amber-100 hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {infographicGenerating
                              ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                              : tr(hasCurriculumInfographic ? 'Tạo lại cả bài (1)' : 'Tạo cả bài', hasCurriculumInfographic ? 'Redo curriculum (1)' : 'New curriculum', hasCurriculumInfographic ? '重做全课 (1)' : '创建全课', hasCurriculumInfographic ? '全体を再作成 (1)' : '全体を作成', hasCurriculumInfographic ? '전체 다시 (1)' : '전체 만들기')}
                          </button>
                          </div>
                        </div>
                      )}
                      <div ref={teacherVisualDrawRootRef} className={cn('relative flex min-h-0 flex-col overflow-hidden', narrowTeacherLayout ? 'shrink-0' : 'flex-1')}>
                      <div className={cn('relative min-h-0', narrowTeacherLayout ? 'shrink-0' : 'flex-1 overflow-hidden')}>
                      <div ref={teacherEmbeddedVisualFrameRef} className={cn('min-h-0', narrowTeacherLayout ? 'relative w-full' : 'absolute inset-0', layout === 1 ? 'flex flex-col' : gridClass)}>
                        {layout === 1 ? (
                          <div className={cn('relative flex min-h-0 flex-col overflow-hidden bg-black/30', narrowTeacherLayout ? 'shrink-0' : 'flex-1')}>
                            {narrowTeacherLayout ? null : (
                            <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-mono">
                              {visualCellLabel(1)}
                            </span>
                            )}
                            {cells[0]?.visualEmbed ? (
                              (() => {
                                const embeds = parseContentEmbeds(cells[0].visualEmbed)
                                const first = embeds[0]
                                if (!first) return <div className="min-h-0 flex-1" />
                                return (
                                  <div className="flex min-h-0 flex-1 flex-col">
                                    <LazyHeavyMount minHeight={180}>
                                      <ContentEmbed type={first.type} urlOrId={first.urlOrId} tr={tr} hideQuiz fill className="!my-0 !rounded-lg !border-0" />
                                    </LazyHeavyMount>
                                  </div>
                                )
                              })()
                            ) : cells[0]?.imageUrl ? (
                              visualImageIsCurriculumInfographic(cells[0].imageUrl, activeVisualInfographic) ? (
                                <div className={cn('flex w-full flex-col', narrowTeacherLayout ? 'shrink-0' : 'min-h-0 flex-1')}>
                                <div
                                  data-teacher-infographic-draw-pane-stage
                                  className={cn('relative w-full touch-none', narrowTeacherLayout ? 'h-auto' : 'min-h-0 flex-1')}
                                  onPointerDown={(e) => {
                                    const stage = e.currentTarget as HTMLDivElement
                                    const img = stage.querySelector('img') as HTMLImageElement | null
                                    const canvas = stage.querySelector('canvas') as HTMLCanvasElement | null
                                    if (img && canvas) {
                                      teacherEmbeddedInfographicStageRef.current = stage
                                      teacherEmbeddedInfographicImgRef.current = img
                                      teacherEmbeddedInfographicCanvasRef.current = canvas
                                    }
                                    startInfographicDrawing('pane', e)
                                  }}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element -- curriculum infographic in Visual pane */}
                                  <img
                                    src={cells[0].imageUrl}
                                    alt=""
                                    draggable={false}
                                    onDragStart={(ev) => ev.preventDefault()}
                                    className={cn('select-none', narrowTeacherLayout ? 'relative block h-auto w-full' : 'absolute inset-0 h-full w-full object-contain')}
                                    referrerPolicy="no-referrer"
                                  />
                                  <canvas data-teacher-infographic-draw-pane-canvas className="pointer-events-none absolute" aria-hidden />
                                </div>
                                </div>
                              ) : (
                                <div className="flex h-auto min-h-0 w-full items-center justify-center">
                                  {/* eslint-disable-next-line @next/next/no-img-element -- slide visual imageUrl is dynamic/remote */}
                                  <img src={cells[0].imageUrl} alt="" className={cn('object-contain', narrowTeacherLayout ? 'h-auto max-h-[46dvh] w-full' : 'max-h-full max-w-full')} referrerPolicy="no-referrer" />
                                </div>
                              )
                            ) : (
                              <div className="h-full w-full flex items-center justify-center p-3">
                                {canGenerateVisualInfographic ? (
                                  <div className="flex flex-wrap items-center justify-center gap-2">
                                    {renderInfographicEnginePicker()}
                                    {showLessonInfographicAction ? (
                                    <button
                                      type="button"
                                      disabled={lessonInfographicGenerating || !activeLessonNo}
                                      onClick={handleGenerateLessonInfographic}
                                      className="rounded-lg bg-cyan-500/90 px-3 py-2 text-xs font-medium text-slate-900 hover:bg-cyan-400 disabled:opacity-50 disabled:pointer-events-none"
                                    >
                                      {lessonInfographicGenerating
                                        ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                        : infographicActionText('lesson', hasLessonInfographic, visualInfographicCostLabel)}
                                    </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      disabled={infographicGenerating}
                                      onClick={handleGenerateCurriculumInfographic}
                                      className="rounded-lg bg-amber-500/90 px-3 py-2 text-xs font-medium text-slate-900 hover:bg-amber-400 disabled:opacity-50 disabled:pointer-events-none"
                                    >
                                      {infographicGenerating
                                        ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                        : infographicActionText('curriculum', hasCurriculumInfographic, visualInfographicCostLabel)}
                                    </button>
                                  </div>
                                ) : (
                                  <div className="w-8 h-8 rounded bg-white/5" />
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            {cells.map((cell, idx) => (
                              <div key={idx} className="group relative flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-white/10 bg-black/30">
                                <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-mono">
                                  {visualCellLabel(idx + 1)}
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
                                        <LazyHeavyMount minHeight={180}>
                                          <ContentEmbed type={first.type} urlOrId={first.urlOrId} tr={tr} hideQuiz fill className="!my-0 !rounded-lg !border-0" />
                                        </LazyHeavyMount>
                                      </div>
                                    )
                                  })()
                                ) : cell.imageUrl ? (
                                  visualImageIsCurriculumInfographic(cell.imageUrl, activeVisualInfographic) ? (
                                    <div className="flex min-h-0 w-full flex-1 flex-col">
                                    <div
                                      data-teacher-infographic-draw-pane-stage
                                      className="relative min-h-0 w-full flex-1 touch-none"
                                      onPointerDown={(e) => {
                                        const stage = e.currentTarget as HTMLDivElement
                                        const img = stage.querySelector('img') as HTMLImageElement | null
                                        const canvas = stage.querySelector('canvas') as HTMLCanvasElement | null
                                        if (img && canvas) {
                                          teacherEmbeddedInfographicStageRef.current = stage
                                          teacherEmbeddedInfographicImgRef.current = img
                                          teacherEmbeddedInfographicCanvasRef.current = canvas
                                        }
                                        startInfographicDrawing('pane', e)
                                      }}
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element -- curriculum infographic in Visual pane */}
                                      <img
                                        src={cell.imageUrl}
                                        alt=""
                                        draggable={false}
                                        onDragStart={(ev) => ev.preventDefault()}
                                        className="absolute inset-0 h-full w-full select-none object-contain"
                                        referrerPolicy="no-referrer"
                                      />
                                      <canvas data-teacher-infographic-draw-pane-canvas className="pointer-events-none absolute" aria-hidden />
                                    </div>
                                    </div>
                                  ) : (
                                    <div className="flex min-h-0 flex-1 items-center justify-center">
                                      {/* eslint-disable-next-line @next/next/no-img-element -- slide visual imageUrl is dynamic/remote */}
                                      <img src={cell.imageUrl} alt="" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                                    </div>
                                  )
                                ) : (
                                  <div className="h-full w-full flex items-center justify-center p-2">
                                    {canGenerateVisualInfographic ? (
                                      <div className="flex flex-wrap items-center justify-center gap-2">
                                        {renderInfographicEnginePicker()}
                                        {showLessonInfographicAction ? (
                                        <button
                                          type="button"
                                          disabled={lessonInfographicGenerating || !activeLessonNo}
                                          onClick={handleGenerateLessonInfographic}
                                          className="rounded-md bg-cyan-500/90 px-2 py-1.5 text-[11px] font-medium text-slate-900 hover:bg-cyan-400 disabled:opacity-50 disabled:pointer-events-none"
                                        >
                                          {lessonInfographicGenerating
                                            ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                            : tr('Tạo ảnh tiết này', 'Create lesson image', '创建本课时图片', 'この授業の画像を作成', '이 차시 이미지 만들기')}
                                        </button>
                                        ) : null}
                                        <button
                                          type="button"
                                          disabled={infographicGenerating}
                                          onClick={handleGenerateCurriculumInfographic}
                                          className="rounded-md bg-amber-500/90 px-2 py-1.5 text-[11px] font-medium text-slate-900 hover:bg-amber-400 disabled:opacity-50 disabled:pointer-events-none"
                                        >
                                          {infographicGenerating
                                            ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                            : tr('Tạo ảnh dùng chung', 'Create shared image', '创建共用图片', '共通画像を作成', '공용 이미지 만들기')}
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="w-8 h-8 rounded bg-white/5" />
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                      </div>
                      {visualUsesCurriculumInfographic ? (
                        <div
                          data-infographic-toolbar="teacher-pane"
                          className="z-20 flex w-full shrink-0 flex-nowrap items-center justify-center gap-1 overflow-x-auto border-t border-white/20 bg-black/80 px-2 py-1 text-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button type="button" onClick={() => setInfographicDrawTool('pen')} className={cn('rounded px-2 py-1 text-[11px]', infographicDrawTool === 'pen' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Vẽ', 'Draw', '画笔', '描画', '그리기')}</button>
                          <button type="button" onClick={() => setInfographicDrawTool('eraser')} className={cn('rounded px-2 py-1 text-[11px]', infographicDrawTool === 'eraser' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Tẩy', 'Erase', '橡皮', '消しゴム', '지우기')}</button>
                          <button type="button" onClick={() => setInfographicDrawBrushPx(3)} className={cn('rounded px-2 py-1 text-[11px]', infographicDrawBrushPx === 3 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('S', 'S', '细', '細', '얇게')}</button>
                          <button type="button" onClick={() => setInfographicDrawBrushPx(5)} className={cn('rounded px-2 py-1 text-[11px]', infographicDrawBrushPx === 5 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('M', 'M', '中', '中', '중간')}</button>
                          <button type="button" onClick={() => setInfographicDrawBrushPx(7)} className={cn('rounded px-2 py-1 text-[11px]', infographicDrawBrushPx === 7 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('L', 'L', '粗', '太', '굵게')}</button>
                          {INFOGRAPHIC_DRAW_COLORS.map((color) => (
                            <button key={`gv-pane-${color}`} type="button" onClick={() => setInfographicDrawColor(color)} className={cn('h-3.5 w-3.5 shrink-0 rounded-full border', infographicDrawColor === color ? 'border-white' : 'border-white/40')} style={{ backgroundColor: color }} />
                          ))}
                          <button type="button" onClick={() => { undoInfographicStroke(activeInfographicStrokeKey); sendToStudentView({ type: 'infographic-draw-undo', slideIndex: activeInfographicStrokeKey }) }} className="rounded px-2 py-1 text-[11px] hover:bg-white/15">{tr('Undo', 'Undo', '撤销', '元に戻す', '실행 취소')}</button>
                          <button type="button" onClick={() => { clearInfographicStrokes(activeInfographicStrokeKey); sendToStudentView({ type: 'infographic-draw-clear', slideIndex: activeInfographicStrokeKey }) }} className="rounded px-2 py-1 text-[11px] hover:bg-white/15">{tr('Clear', 'Clear', '清除', 'クリア', '지우기')}</button>
                        </div>
                      ) : null}
                      </div>
                    </div>
                  )
                })()
              ) : leftPanelMode === 'infographic' ? (
                (() => {
                  if (slides.length === 0) return <p className="p-4 text-slate-500 text-sm">{tr('Không có slide', 'No slide', '无幻灯片', 'スライドなし', '슬라이드 없음')}</p>
                  const infographicStableBackground = 'linear-gradient(180deg, #0b1220 0%, #0f172a 100%)'
                  const inf = activeVisualInfographic
                  const costLabel = lessonInfographicCostLabel
                  return (
                    <div className="h-full w-full overflow-y-auto overflow-x-hidden" style={{ background: infographicStableBackground }}>
                      <div className="p-4 space-y-3 text-left">
                        {!inf ? (
                          <div className="rounded-xl border border-white/10 bg-black/25 p-4 space-y-3">
                            <p className="text-sm text-slate-200/90">
                              {showLessonInfographicAction
                                ? tr(
                                    'Ảnh infographic chưa được tạo. Bạn có thể tạo ảnh theo tiết hiện tại hoặc ảnh dùng chung toàn bài.',
                                    'Infographic is not created yet. You can create one for this lesson or a shared one for the whole curriculum.',
                                    '信息图尚未创建。您可以创建当前课时信息图，或创建全课共用信息图。',
                                    'インフォグラフィックは未作成です。現在の授業用または全体共通の画像を作成できます。',
                                    '인포그래픽이 아직 없습니다. 현재 차시용 또는 전체 공용 이미지를 만들 수 있습니다.'
                                  )
                                : tr(
                                    'Ảnh infographic chưa được tạo. Tạo một ảnh cho cả bài.',
                                    'Infographic is not created yet. Create one image for the whole curriculum.',
                                    '信息图尚未创建。请为整课创建一张图。',
                                    'インフォグラフィックは未作成です。全体用の画像を1枚作成できます。',
                                    '인포그래픽이 아직 없습니다. 전체 수업용 이미지를 하나 만드세요.'
                                  )}
                            </p>
                            <p className="text-xs text-slate-400">
                              {showLessonInfographicAction
                                ? tr(
                                    'Lần đầu tạo (theo tiết hoặc cả bài) miễn phí credit; chỉ tạo lại mới trừ credit.',
                                    'First creation (per lesson or whole curriculum) is free; only regenerating costs credits.',
                                    '首次创建（按课时或全课）免积分；仅重新生成扣积分。',
                                    '初回作成（授業単位・全体）は無料。再生成時のみクレジット消費。',
                                    '첫 생성(차시·전체)은 무료. 다시 만들 때만 크레딧 차감.'
                                  )
                                : tr(
                                    'Lần đầu tạo cả bài miễn phí credit; chỉ tạo lại mới trừ credit.',
                                    'The first whole-curriculum image is free; only regenerating costs credits.',
                                    '首次创建整课信息图免积分；仅重新生成扣积分。',
                                    '全体の初回作成は無料。再生成時のみクレジット消費。',
                                    '전체 첫 생성은 무료. 다시 만들 때만 크레딧 차감.'
                                  )}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              {renderInfographicEnginePicker()}
                              {showLessonInfographicAction ? (
                              <button
                                type="button"
                                disabled={!curriculumId || lessonInfographicGenerating || !activeLessonNo}
                                onClick={handleGenerateLessonInfographic}
                                className="w-full sm:w-auto rounded-lg bg-cyan-500/90 px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-cyan-400 disabled:opacity-50 disabled:pointer-events-none"
                              >
                                {lessonInfographicGenerating
                                  ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                  : infographicActionText('lesson', hasLessonInfographic, costLabel)}
                              </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={!curriculumId || infographicGenerating}
                                onClick={handleGenerateCurriculumInfographic}
                                className="w-full sm:w-auto rounded-lg bg-amber-500/90 px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-amber-400 disabled:opacity-50 disabled:pointer-events-none"
                              >
                                {infographicGenerating
                                  ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                  : infographicActionText('curriculum', hasCurriculumInfographic, costLabel)}
                              </button>
                            </div>
                            {!curriculumId && (
                              <p className="text-xs text-amber-200/80">
                                {tr('Lưu giáo trình trước để tạo infographic.', 'Save the curriculum first to generate an infographic.', '请先保存课程再生成信息图。', 'インフォグラフィックを作る前にカリキュラムを保存してください。', '인포그래픽을 만들려면 먼저 교육과정을 저장하세요.')}
                              </p>
                            )}
                          </div>
                        ) : (
                          <>
                            <div
                              key={activeVisualInfographicRenderKey}
                              ref={teacherEmbeddedInfographicStageRef}
                              data-teacher-infographic-draw-pane-stage
                              className="relative flex touch-none items-end justify-center"
                              onPointerDown={(e) => startInfographicDrawing('pane', e)}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element -- remote infographic URL */}
                              <img
                                ref={teacherEmbeddedInfographicImgRef}
                                src={inf.imageUrl}
                                alt=""
                                draggable={false}
                                onDragStart={(ev) => ev.preventDefault()}
                                className="w-full select-none border border-white/10 object-contain object-bottom bg-black/20 max-h-[min(52vh,480px)] touch-none"
                                referrerPolicy="no-referrer"
                              />
                              <canvas ref={teacherEmbeddedInfographicCanvasRef} data-teacher-infographic-draw-pane-canvas className="pointer-events-none absolute" aria-hidden />
                            </div>
                            <div
                              data-infographic-toolbar="teacher-pane"
                              className="z-20 !mt-0 flex w-full flex-wrap items-center justify-center gap-1 border-t border-white/20 bg-black/80 px-2 py-1 text-white"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button type="button" onClick={() => setInfographicDrawTool('pen')} className={cn('rounded px-2 py-1 text-[11px] transition-colors', infographicDrawTool === 'pen' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Vẽ', 'Draw', '画笔', '描画', '그리기')}</button>
                              <button type="button" onClick={() => setInfographicDrawTool('eraser')} className={cn('rounded px-2 py-1 text-[11px] transition-colors', infographicDrawTool === 'eraser' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Tẩy', 'Erase', '橡皮', '消しゴム', '지우기')}</button>
                              <button type="button" onClick={() => setInfographicDrawBrushPx(3)} className={cn('rounded px-2 py-1 text-[11px] transition-colors', infographicDrawBrushPx === 3 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('S', 'S', '细', '細', '얇게')}</button>
                              <button type="button" onClick={() => setInfographicDrawBrushPx(5)} className={cn('rounded px-2 py-1 text-[11px] transition-colors', infographicDrawBrushPx === 5 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('M', 'M', '中', '中', '중간')}</button>
                              <button type="button" onClick={() => setInfographicDrawBrushPx(7)} className={cn('rounded px-2 py-1 text-[11px] transition-colors', infographicDrawBrushPx === 7 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('L', 'L', '粗', '太', '굵게')}</button>
                              <div className="flex items-center gap-1 px-1">
                                {INFOGRAPHIC_DRAW_COLORS.map((color) => (
                                  <button
                                    key={`t-pane-${color}`}
                                    type="button"
                                    onClick={() => setInfographicDrawColor(color)}
                                    className={cn(
                                      'h-3.5 w-3.5 rounded-full border transition-transform',
                                      infographicDrawColor === color ? 'scale-110 border-white' : 'border-white/40 hover:scale-105'
                                    )}
                                    style={{ backgroundColor: color }}
                                    title={tr('Màu nét vẽ', 'Stroke color', '画笔颜色', '描画色', '펜 색상')}
                                  />
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  undoInfographicStroke(activeInfographicStrokeKey)
                                  sendToStudentView({ type: 'infographic-draw-undo', slideIndex: activeInfographicStrokeKey })
                                }}
                                className="rounded px-2 py-1 text-[11px] transition-colors hover:bg-white/15"
                              >
                                {tr('Undo', 'Undo', '撤销', '元に戻す', '실행 취소')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  clearInfographicStrokes(activeInfographicStrokeKey)
                                  sendToStudentView({ type: 'infographic-draw-clear', slideIndex: activeInfographicStrokeKey })
                                }}
                                className="rounded px-2 py-1 text-[11px] transition-colors hover:bg-white/15"
                              >
                                {tr('Clear', 'Clear', '清除', 'クリア', '지우기')}
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              {renderInfographicEnginePicker()}
                              {showLessonInfographicAction ? (
                              <button
                                type="button"
                                disabled={lessonInfographicGenerating || !activeLessonNo || !curriculumId}
                                onClick={handleGenerateLessonInfographic}
                                className="rounded-lg border border-cyan-300/60 bg-cyan-500/20 px-3 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50"
                              >
                                {lessonInfographicGenerating
                                  ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                  : infographicActionText('lesson', hasLessonInfographic, costLabel)}
                              </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={infographicGenerating || !curriculumId}
                                onClick={handleGenerateCurriculumInfographic}
                                className="rounded-lg border border-amber-300/60 bg-amber-500/20 px-3 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/30 disabled:opacity-50"
                              >
                                {infographicGenerating
                                  ? tr('Đang tạo...', 'Generating...', '生成中...', '生成中...', '생성 중...')
                                  : infographicActionText('curriculum', hasCurriculumInfographic, costLabel)}
                              </button>
                            </div>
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
                          'max-w-full min-w-0 overflow-x-auto rounded-xl p-4 whitespace-pre-wrap break-words text-sm font-sans leading-relaxed transition-all duration-200 text-left',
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
                <pre className="max-w-full min-w-0 overflow-x-auto whitespace-pre-wrap break-words text-left text-slate-200/95 text-sm font-sans leading-relaxed bg-slate-800/50 rounded-xl p-4">{content}</pre>
              )}
            </div>
          </div>

          {/* Phải: Slide – desktop giữ tỷ lệ; mobile: full width phía dưới */}
          <div
            className={cn(
              'min-w-0 flex flex-col overflow-hidden isolate',
              narrowTeacherLayout
                ? 'w-full min-h-0 flex-1 basis-0'
                : fullSlide
                  ? 'w-full shrink-0'
                  : 'w-1/2 shrink-0'
            )}
          >
            <div className={narrowTeacherLayout ? 'hidden' : 'flex h-11 shrink-0 items-center justify-between gap-2 overflow-hidden border-b border-slate-700/60 bg-slate-900/30 px-3 text-xs font-medium uppercase tracking-wider text-slate-400 md:h-12 md:px-4'}>
              <div className={cn('flex min-w-0 flex-1 items-center gap-2', narrowTeacherLayout && 'w-auto flex-none')}>
                <FullSlideToggleButton
                  full={fullSlide}
                  onClick={toggleFullSlide}
                  tr={tr}
                  className={cn(
                    'flex h-8 shrink-0 items-center rounded-lg border px-2.5 text-xs font-medium normal-case tracking-normal md:px-3',
                    fullSlide
                      ? 'border-sky-400/80 bg-sky-500/25 text-sky-100'
                      : 'border-slate-500/80 bg-slate-800/70 text-slate-100'
                  )}
                />
                {!worksheetId && slides.length > 0 ? (() => {
                  const bilingualSwitchOn = bilingualMode || hasNativeBilingual
                  return (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={bilingualSwitchOn}
                      data-teacher-chrome
                      disabled={bilingualLoading}
                      onClick={() => void handleToggleBilingualMode()}
                      title={
                        isEnglishLessonSubject
                          ? bilingualSwitchOn
                            ? tr('Gạt tắt để chỉ hiện Tiếng Anh', 'Turn off to show English only', '关闭仅显示英语', 'オフにして英語のみ表示', '꺼서 영어만 표시')
                            : tr('Gạt bật Song ngữ Anh Việt để hiển thị thêm phụ đề Tiếng Việt', 'Turn on Bilingual EN–VI to show Vietnamese subtitles', '开启英越双语以显示越南语字幕', 'バイリンガルをオンにしてベトナム語字幕を表示', '이중 언어를 켜서 베트남어 자막 표시')
                          : bilingualSwitchOn
                            ? tr('Gạt tắt để chỉ hiện Tiếng Việt', 'Turn off to show Vietnamese only', '关闭仅显示越南语', 'オフにしてベトナム語のみ表示', '꺼서 베트남어만 표시')
                            : tr('Gạt bật Song ngữ Việt Anh (tự động dùng kho chung + nghe Anh-Anh & tra từ)', 'Turn on Bilingual Vietnamese–English (shared cache + British English audio & lookup)', '开启越英双语（共享库+英式朗读与查词）', 'バイリンガルをオン（共有キャッシュ＋英式音声・辞書）', '이중 언어 켜기(공유 캐시 + 영국식 발음/사전)')
                      }
                      className={cn(
                        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold normal-case tracking-normal whitespace-nowrap transition-colors disabled:opacity-60',
                        bilingualSwitchOn
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                          : 'border-slate-600/80 bg-slate-800/75 text-slate-300 hover:bg-slate-700/80'
                      )}
                    >
                      {bilingualLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      ) : (
                        <Languages className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {bilingualLoading
                          ? '...'
                          : isEnglishLessonSubject
                            ? tr('Song ngữ EN·VI', 'Bilingual EN·VI', '英越双语', '英越バイリンガル', '이중 언어 EN·VI')
                            : tr('Song ngữ VI·EN', 'Bilingual VI·EN', '越英双语', 'バイリンガル', '이중 언어 VI·EN')}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors',
                          bilingualSwitchOn ? 'bg-emerald-400' : 'bg-slate-600'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-2.5 w-2.5 transform rounded-full bg-white shadow transition-transform',
                            bilingualSwitchOn ? 'translate-x-3' : 'translate-x-0.5'
                          )}
                        />
                      </span>
                    </button>
                  )
                })() : null}
              </div>
              <div data-control="slide-mode-xem-hoc-sinh" className="flex shrink-0 items-center gap-2">
                {phoneFollowerId ? null : (
                  <button
                    data-control="xem-học-sinh"
                    data-teacher-chrome
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (slides.length <= 0) return
                      if (studentSlideWindowIsLive(studentViewWindowRef.current)) viewOpenedStudentView()
                      else openStudentView()
                    }}
                    disabled={slides.length === 0}
                    className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2.5 text-[11px] font-medium normal-case tracking-normal text-emerald-200 transition-colors hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                    title={studentViewOpened
                      ? tr('Xem lại cửa sổ học sinh đã mở', 'View opened student window', '查看已打开的学生窗口', '開いている生徒ウィンドウを表示', '열려 있는 학생 창 보기')
                      : tr('Mở cửa sổ giao diện học sinh', 'Open student interface window', '打开学生界面窗口', '生徒画面ウィンドウを開く', '학생 인터페이스 창 열기')}
                  >
                    <Presentation className="h-3.5 w-3.5 shrink-0" />
                    {studentViewOpened ? (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300 shadow-[0_0_5px_rgba(110,231,183,0.9)]"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span>{tr('Học sinh', 'Students', '学生', '生徒', '학생')}</span>
                  </button>
                )}
                {!worksheetId ? (
                  <button
                    type="button"
                    data-teacher-chrome
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={openLessonReview}
                    disabled={slides.length === 0}
                    className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 text-[11px] font-medium normal-case tracking-normal text-amber-200 transition-colors hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                    title={tr('Duyệt giáo trình', 'Review the lesson', '核对课程', '授業を確認', '교육과정 검토')}
                  >
                    <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                    {tr('Duyệt', 'Review', '核对', '確認', '검토')}
                  </button>
                ) : null}
              </div>
            </div>
              <>
              <div ref={teacherSlideContentPaneRef} data-teacher-phone-slide={narrowTeacherLayout ? '' : undefined} data-slide-projection="" style={slideProjectionStyle(lessonGradeLevelId)} className={cn('flex min-h-0 flex-1 items-start justify-start overflow-y-auto overflow-x-hidden overscroll-y-contain [overflow-anchor:none]', narrowTeacherLayout ? 'px-2 py-1' : 'px-4 py-3')}>
                {(() => {
                  const s = slides[currentIndex]
                  const blks = !s ? [] : (Array.isArray(s.blocks) && s.blocks.length ? s.blocks : s.content ? parseContentToBlocks(s.content ?? '') : [])
                  const showDirectEdit = Boolean(curriculumId && slideMode === 'personal' && personalViewSubMode === 'current')
                  const mirrorChain = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
                  return (
                    <div className="w-full flex flex-col gap-2 items-stretch text-left">
                      <div data-teacher-chrome className="flex flex-col gap-2">
                        {editingTitle === currentIndex ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <input value={editingTitleValue} onChange={(e) => setEditingTitleValue(e.target.value)} className="min-w-[140px] flex-1 rounded-lg border border-slate-600 bg-slate-700/80 px-3 py-2 font-bold text-amber-300 text-base focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30" placeholder={tr('Tiêu đề slide', 'Slide title', '幻灯片标题', 'スライドタイトル', '슬라이드 제목')} />
                            <button type="button" onClick={() => { setSlides((prev) => { const next = prev.map((sl, j) => j === currentIndex ? { ...sl, title: editingTitleValue } : sl); if (curriculumId) void persistSlidesRef.current(next); return next }); sendUpdateSlideTitle(currentIndex, editingTitleValue); setEditingTitle(null) }} className="text-xs font-medium text-emerald-400 hover:text-emerald-300 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                            <button type="button" onClick={() => setEditingTitle(null)} className="text-xs text-slate-400 hover:text-slate-300 px-2 py-1.5">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                          </div>
                        ) : (
                          <div className={cn('flex shrink-0 flex-wrap items-center justify-between gap-2', narrowTeacherLayout && 'hidden')}>
                                <div className="flex flex-wrap items-center gap-2">
                                  {!mirrorChain && blks.length > 0
                                    ? renderSlideLevelTypingToolbar(currentIndex, blks, 'comfortable')
                                    : null}
                                  {showDirectEdit && (
                                    <button type="button" onClick={() => { setEditingTitle(currentIndex); setEditingTitleValue(s?.title ?? '') }} className="text-xs text-slate-400 hover:text-amber-400 px-2 py-1 rounded-md hover:bg-slate-700/50 transition-colors">{tr('Sửa tiêu đề', 'Edit title', '编辑标题', 'タイトル編集', '제목 편집')}</button>
                                  )}
                                </div>
                                {!mirrorChain && editingTitle !== currentIndex && getQuizCount(blks) < 1
                                  ? renderSlideQuizAction(currentIndex, blks)
                                  : null}
                                {!mirrorChain && editingTitle !== currentIndex && getQuizCount(blks) >= 1 ? (
                                  <div className="ml-auto flex justify-end">
                                    {renderSlideQuizAction(currentIndex, blks, { fullViewLabel: true })}
                                  </div>
                                ) : null}
                          </div>
                        )}
                      </div>
                      {mirrorChain && currentIndex > 0 ? (
                        <div className="w-full space-y-6">
                          {slides.slice(0, currentIndex).map((past, si) => {
                            const raw = Array.isArray(past.blocks) && past.blocks.length > 0 ? past.blocks : past.content ? parseContentToBlocks(past.content ?? '') : []
                            const pastBlks = raw.length > 0 && raw.every((b) => !(b.content ?? '').trim()) && (past.content ?? '').trim()
                              ? parseContentToBlocks(past.content ?? '')
                              : raw
                            return (
                              <div key={si} className="w-full">
                              {narrowTeacherLayout ? null : (
                              <div className="mb-1.5 flex flex-wrap items-center justify-end">
                                {renderSlideQuizAction(si, pastBlks)}
                              </div>
                              )}
                              <section
                                id={`teacher-chain-slide-${si}`}
                                data-teacher-chain-slide={si}
                                className={cn(SLIDE_POINTER_CHAIN_CARD_CLASS, 'w-full border-slate-600/50 bg-slate-900/25')}
                              >
                                <h2
                                  data-pointer-sync-id={`slide-title-${si}`}
                                  className={cn(SLIDE_POINTER_CHAIN_TITLE_CLASS, 'text-amber-200/90')}
                                >
                                  {si + 1}. {past.title ?? ''}
                                </h2>
                                <div data-pointer-slide-body={si} className="w-full min-w-0">
                                  {pastBlks.length > 0 ? (
                                    <div className={SLIDE_POINTER_CHAIN_BLOCKS_CLASS}>
                                      {pastBlks.map((b, bi) => (
                                        <div key={bi} className={cn(SLIDE_POINTER_CHAIN_BLOCK_CLASS, 'border-slate-600/45')}>
                                          {(b.header ?? '').trim() ? (
                                            <div
                                              data-pointer-sync-id={`slide-block-header-${si}-${bi}`}
                                              className={cn(SLIDE_POINTER_CHAIN_HEADER_CLASS, 'text-amber-100')}
                                            >
                                              {b.header}
                                            </div>
                                          ) : null}
                                          <CurriculumBlockContentWithEmbeds
                                            content={b.content ?? ''}
                                            pointerSyncSlideIndex={si}
                                            pointerSyncBlockIndex={bi}
                                            tr={tr}
                                            hideQuiz
                                            className="text-slate-50"
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  ) : (past.content ?? '').trim() ? (
                                    <CurriculumBlockContentWithEmbeds
                                      content={past.content ?? ''}
                                      pointerSyncSlideIndex={si}
                                      pointerSyncBlockIndex={0}
                                      tr={tr}
                                      hideQuiz
                                      className="text-slate-50"
                                    />
                                  ) : null}
                                </div>
                                {narrowTeacherLayout ? (
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    {curriculumId && !worksheetId ? (
                                      <button type="button" onClick={() => setProposalDialog({ open: true, slideIndex: si, blockIndex: 0, type: 'add' })} className="text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 text-emerald-300 hover:text-emerald-200 bg-emerald-500/20 border border-emerald-400/30">
                                        <Plus className="h-3.5 w-3.5" />{tr('Đề xuất bổ sung', 'Propose addition', '建议补充', '追加提案', '추가 제안')}
                                      </button>
                                    ) : null}
                                    {renderSlideQuizAction(si, pastBlks)}
                                  </div>
                                ) : null}
                              </section>
                              </div>
                            )
                          })}
                        </div>
                      ) : null}
                      {mirrorChain && editingTitle !== currentIndex && !(narrowTeacherLayout && !!curriculumId && !worksheetId && (slideMode === 'shared' || slideMode === 'original' || slideMode === null)) ? (
                        <div className={cn('mb-1.5 flex flex-wrap items-center justify-between gap-2', currentIndex > 0 && 'mt-6')}>
                          {!narrowTeacherLayout && blks.length > 0
                            ? renderSlideLevelTypingToolbar(currentIndex, blks, 'comfortable')
                            : <span />}
                          <div className="ml-auto flex items-center gap-2">
                            {renderSlideQuizAction(currentIndex, blks)}
                          </div>
                        </div>
                      ) : null}
                      <div
                        id={mirrorChain ? `teacher-chain-slide-${currentIndex}` : undefined}
                        data-teacher-chain-slide={mirrorChain ? currentIndex : undefined}
                        ref={teacherSlideContentLayoutRef}
                        className={cn(
                          'w-full min-w-0',
                          mirrorChain && cn(SLIDE_POINTER_CHAIN_CARD_CLASS, 'border-amber-400/35 bg-slate-900/35'),
                          mirrorChain && currentIndex > 0 && editingTitle === currentIndex && 'mt-6'
                        )}
                      >
                        <h2
                          data-pointer-sync-id={`slide-title-${currentIndex}`}
                          className={cn(
                            mirrorChain ? SLIDE_POINTER_CHAIN_TITLE_CLASS : SLIDE_POINTER_SINGLE_TITLE_CLASS,
                            'text-amber-50'
                          )}
                        >
                          {(() => {
                            const titleText = curriculumSlideTitleTypingText(currentIndex, s?.title ?? '', !!mirrorChain)
                            const titleK = curriculumSlideTitleRevealKey(currentIndex)
                            const titleTypingOn =
                              !!curriculumId &&
                              answerTypingEnabled[titleK] !== false &&
                              worksheetAnswerSegmentCount(titleText) > 0
                            if (!titleTypingOn) return titleText
                            const preview =
                              answerRevealJumpPopoverSlideIndex === currentIndex && answerRevealJumpPreviewByBlock
                                ? answerRevealJumpPreviewByBlock[titleK]
                                : undefined
                            const revealed = answerRevealProgress[titleK] ?? 0
                            return (
                              <AnimatedCharReveal
                                text={titleText}
                                visibleCount={preview ?? revealed}
                                liveKey={preview == null && !worksheetId ? titleK : null}
                                livePhase={preview == null && !worksheetId ? titleK : null}
                                showCursor={sequentialSolutionLeaderBlockIndex === -1}
                                penWhenEmpty={sequentialSolutionLeaderBlockIndex === -1}
                                pendingClassName="text-amber-200/40"
                              />
                            )
                          })()}
                        </h2>
                        <div ref={teacherSlidePointerSyncRef} data-pointer-slide-body={mirrorChain ? currentIndex : undefined} className="w-full min-w-0">
                        {blks.length > 0 ? (
                          <div className={mirrorChain ? SLIDE_POINTER_CHAIN_BLOCKS_CLASS : SLIDE_POINTER_SINGLE_BLOCKS_CLASS}>
                            {blks.map((b, i) => {
                              if (!worksheetId && mirrorChain && i > activeBlockIndex) return null
                              if (!worksheetId && !mirrorChain && i !== activeBlockIndex) return null
                              const blockProposals = proposals.filter((p) => p.slide_index === currentIndex && p.block_index === i)
                              const isEditing = editingBlock?.slideIndex === currentIndex && editingBlock?.blockIndex === i
                              const isEditingHeader = editingHeader?.slideIndex === currentIndex && editingHeader?.blockIndex === i
                              const isBanChung = slideMode === 'shared' || slideMode === 'original' || slideMode === null
                              const showProposalUi = Boolean((curriculumId || worksheetId) && isBanChung)
                              const showDirectEdit = Boolean(curriculumId && slideMode === 'personal' && personalViewSubMode === 'current')
                              const showSolutionTypingToolbar =
                                (!!worksheetId && !!(b as { isAnswer?: boolean }).isAnswer) ||
                                (!worksheetId && !!curriculumId)
                              const blockKey = `${currentIndex}-${i}`
                              const chainOpenedBeat = mirrorChain && !worksheetId && i < activeBlockIndex
                              const headerTypingOpts = {
                                worksheetPresentation: !!worksheetId,
                                hasCurriculumSegmentTyping: !!curriculumId,
                                typingOn: showSolutionTypingToolbar && answerTypingEnabled[blockKey] !== false,
                              }
                              const typeHeaders = curriculumTypingIncludesHeaders(headerTypingOpts)
                              const previewingBlock = answerRevealJumpPopoverSlideIndex === currentIndex && !!answerRevealJumpPreviewByBlock
                              const liveBlock = !worksheetId && !previewingBlock && !chainOpenedBeat && headerTypingOpts.typingOn
                              const headerSplit = splitBlockTypingReveal(
                                b,
                                chainOpenedBeat
                                  ? 1_000_000
                                  : answerRevealJumpPopoverSlideIndex === currentIndex && answerRevealJumpPreviewByBlock
                                    ? answerRevealJumpPreviewByBlock[blockKey]
                                    : answerRevealProgress[blockKey] ?? 0,
                                headerTypingOpts
                              )
                              const headerIsLeader =
                                !chainOpenedBeat &&
                                sequentialSolutionLeaderBlockIndex === i &&
                                headerSplit.headerTotal > 0 &&
                                headerSplit.headerVisible < headerSplit.headerTotal
                              const contentIsLeader =
                                !chainOpenedBeat &&
                                sequentialSolutionLeaderBlockIndex === i &&
                                headerSplit.headerVisible >= headerSplit.headerTotal
                              const headerLabel = (b.header ?? '').trim()
                              return (
                                <div
                                  key={i}
                                  className={cn(
                                    'group relative',
                                    mirrorChain
                                      ? cn(SLIDE_POINTER_CHAIN_BLOCK_CLASS, 'border-slate-600/45')
                                      : cn(SLIDE_POINTER_SINGLE_BLOCK_CLASS, 'border-slate-600/60 bg-slate-800/40')
                                  )}
                                >
                                    {isEditingHeader ? (
                                    <div data-teacher-chrome className="mb-2 flex gap-1.5 flex-wrap">
                                      <input value={editingHeaderValue} onChange={(e) => setEditingHeaderValue(e.target.value)} className="flex-1 min-w-[120px] rounded-lg bg-slate-700/80 px-3 py-2 text-amber-300 text-xs font-bold border border-slate-600 focus:border-amber-500/50" placeholder={tr('Tiêu đề block', 'Block header', '块标题', 'ブロックタイトル', '블록 제목')} />
                                      <button type="button" onClick={() => {
                                        const newBlocks = blks.map((bl, j) => j === i ? { ...bl, header: editingHeaderValue } : bl)
                                        updateSlideBlocksAndPersist(currentIndex, newBlocks)
                                        setEditingHeader(null)
                                      }} className="text-xs font-medium text-emerald-400 px-3 py-1.5 rounded-lg bg-emerald-500/20">{tr('Lưu', 'Save', '保存', '保存', '저장')}</button>
                                      <button type="button" onClick={() => setEditingHeader(null)} className="text-xs text-slate-400 hover:text-slate-300 px-2 py-1.5">{tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}</button>
                                    </div>
                                  ) : (
                                    <>
                                    {(mirrorChain ? !!headerLabel : true) && (
                                      mirrorChain ? (
                                        <div
                                          data-pointer-sync-id={`slide-block-header-${currentIndex}-${i}`}
                                          className={cn(SLIDE_POINTER_CHAIN_HEADER_CLASS, 'text-amber-50')}
                                        >
                                          {headerTypingOpts.typingOn && headerLabel ? (
                                            <AnimatedCharReveal
                                              text={headerLabel}
                                              visibleCount={headerSplit.headerVisible}
                                              liveKey={liveBlock && typeHeaders ? blockKey : null}
                                              livePhase={liveBlock && typeHeaders ? `${blockKey}:header` : null}
                                              showCursor={headerIsLeader}
                                              penWhenEmpty={headerIsLeader}
                                              pendingClassName="text-amber-200/40"
                                            />
                                          ) : (
                                            b.header
                                          )}
                                        </div>
                                      ) : (
                                        <div className={cn(SLIDE_POINTER_SINGLE_HEADER_CLASS, 'border-slate-600/50 text-amber-50')}>
                                          <span data-pointer-sync-id={`slide-block-header-${currentIndex}-${i}`}>
                                            {headerLabel ? (
                                              headerTypingOpts.typingOn ? (
                                                <AnimatedCharReveal
                                                  text={headerLabel}
                                                  visibleCount={headerSplit.headerVisible}
                                                  liveKey={liveBlock && typeHeaders ? blockKey : null}
                                                  livePhase={liveBlock && typeHeaders ? `${blockKey}:header` : null}
                                                  showCursor={headerIsLeader}
                                                  penWhenEmpty={headerIsLeader}
                                                  pendingClassName="text-amber-200/40"
                                                />
                                              ) : (
                                                b.header
                                              )
                                            ) : (
                                              isEnglishLessonSubject ? 'Content' : tr('Nội dung', 'Content', '内容', '内容', '내용')
                                            )}
                                          </span>
                                        </div>
                                      )
                                    )}
                                    {(worksheetId && showSolutionTypingToolbar) || showDirectEdit ? (
                                      <div data-teacher-chrome className="pointer-events-none absolute right-1 top-1 z-10 flex flex-wrap justify-end gap-1 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                                        {worksheetId && showSolutionTypingToolbar && (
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
                                        {showDirectEdit && (
                                          <button type="button" onClick={() => { setEditingHeader({ slideIndex: currentIndex, blockIndex: i }); setEditingHeaderValue(b.header ?? '') }} className="text-[11px] text-slate-400 hover:text-amber-400 px-1.5 py-0.5 rounded hover:bg-slate-700/50 transition-colors">{tr('Sửa', 'Edit', '编辑', '編集', '편집')}</button>
                                        )}
                                      </div>
                                    ) : null}
                                    </>
                                  )}
                                  <div className={mirrorChain ? undefined : SLIDE_POINTER_SINGLE_BODY_CLASS}>
                                  {isEditing ? (
                                    <div data-teacher-chrome className="space-y-2">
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
                                      {showSolutionTypingToolbar ? (
                                        <WorksheetAnswerTypedBody
                                          content={b.content ?? ''}
                                          typingEnabled={answerTypingEnabled[`${currentIndex}-${i}`] !== false}
                                          typingPaused={answerVisibility[`${currentIndex}-${i}`] === false || answerTypingPaused[`${currentIndex}-${i}`] === true}
                                          revealedSegments={headerSplit.contentVisible}
                                          revealKey={liveBlock ? blockKey : null}
                                          headerSegments={typeHeaders ? headerSplit.headerTotal : 0}
                                          isSequentialTypingLeader={contentIsLeader}
                                          revealPreviewSegments={
                                            answerRevealJumpPopoverSlideIndex === currentIndex && answerRevealJumpPreviewByBlock
                                              ? headerSplit.contentVisible
                                              : undefined
                                          }
                                          tr={tr}
                                          worksheetId={!!worksheetId}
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
                                          afterProposeAdd={i === 0 ? renderMobileBesideProposal(currentIndex, blks) : null}
                                          reportQuizWrong={reportQuizWrong}
                                          worksheetBlocksProposalDisabled={!!worksheetId}
                                          showWorksheetMarkdownEdit={!!worksheetId}
                                          onEditWorksheetMarkdown={() => void openWorksheetBlockEditorFromSlide(currentIndex)}
                                        />
                                      ) : (
                                        <>
                                          <div
                                            {...{ [POINTER_PROSE_ROOT_ATTR]: '' }}
                                            data-slide-index={currentIndex}
                                            data-block-index={i}
                                            className={cn(SLIDE_SYNC_MARKDOWN_CLASS, 'text-slate-50')}
                                          >
                                            {asArray(splitContentWithEmbeds(b.content ?? '')).map((p, j) => {
                                              if (p.type === 'text') return p.value ? <span key={j}>{p.value}</span> : null
                                              if (p.type === 'embed' && p.embedType === 'quiz') {
                                                const q = parseQuizData(p.urlOrId)
                                                if (!q) return null
                                                const hideAns = !!worksheetId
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
                                                    <LazyHeavyMount minHeight={160}>
                                                      <ContentEmbed type={ep.embedType} urlOrId={ep.urlOrId} width={280} height={160} tr={tr} />
                                                    </LazyHeavyMount>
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
                                                  disabled={!!quizReportLoading || !!worksheetId}
                                                  title={worksheetId ? tr('Chỉ cho giáo trình đã lưu', 'Only for saved curriculum', '仅限已保存课程', '保存済みカリキュラムのみ', '저장된 교육과정만') : undefined}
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
                                                {i === 0 ? renderMobileBesideProposal(currentIndex, blks) : null}
                                              </>
                                            )}
                                          </div>
                                        </>
                                      )}
                                      {blockProposals.length > 0 && (
                                        <div data-teacher-chrome className="mt-2 space-y-1.5">
                                          {blockProposals.map((p) => (
                                            <SlideProposalVote key={p.id} proposal={p} currentUserId={currentUserId} tr={tr} onVoted={refreshProposals} onDeleted={refreshProposals} />
                                          ))}
                                        </div>
                                      )}
                                    </>
                                  )}
                                  </div>
                                </div>
                              )
                            })}
                            {slideMode === 'personal' && personalViewSubMode === 'current' && curriculumId && (
                              <button data-teacher-chrome type="button" onClick={() => {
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
                                    className={cn(SLIDE_SYNC_MARKDOWN_CLASS, 'text-slate-50')}
                                  >
                                    {asArray(splitContentWithEmbeds(s.content ?? '')).map((p, j) => {
                                      if (p.type === 'text') return p.value ? <span key={j}>{p.value}</span> : null
                                      if (p.type === 'embed' && p.embedType === 'quiz') {
                                        const q = parseQuizData(p.urlOrId)
                                        if (!q) return null
                                        const hideAns = !!worksheetId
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
                                            <LazyHeavyMount minHeight={160}>
                                              <ContentEmbed type={ep.embedType} urlOrId={ep.urlOrId} width={280} height={160} tr={tr} />
                                            </LazyHeavyMount>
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
                                        disabled={!!quizReportLoading || !!worksheetId}
                                        title={worksheetId ? tr('Chỉ cho giáo trình đã lưu', 'Only for saved curriculum', '仅限已保存课程', '保存済みカリキュラムのみ', '저장된 교육과정만') : undefined}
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
                                        {renderMobileBesideProposal(currentIndex, blks)}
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
                      <div data-teacher-chrome className="w-full rounded-lg bg-slate-800/50 p-3 border border-slate-600/60 shrink-0">
                        <label className="block text-amber-300/95 font-medium mb-1.5 text-sm">{tr('Ghi chú', 'Notes', '备注', 'メモ', '메모')}</label>
                        <textarea value={notesValue} onChange={(e) => { setNotesValue(e.target.value); setNotesDirty(true) }} onBlur={handleBlur} placeholder={tr('Gợi ý câu hỏi, ví dụ...', 'Question hints, examples...', '问题提示、示例...', '質問のヒント、例...', '질문 힌트, 예시...')} className="w-full rounded-lg bg-slate-700/60 p-3 min-h-[64px] max-h-[120px] text-slate-200 placeholder-slate-500 border border-slate-600 focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 text-sm resize-y transition-colors" />
                      </div>
                    </div>
                  )
                })()}
              </div>
              </>
          </div>
        </div>
        </div>
      )}
      {renderPhoneTeacherControlBar()}
      {narrowTeacherLayout && content ? (
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-700 bg-slate-950 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-control="len-tivi"
            onClick={requestStudentWindowOnTv}
            className="flex h-11 min-w-0 shrink items-center justify-center gap-1 rounded-xl bg-violet-600 px-2.5 text-sm font-semibold text-white"
            title={tr(
              'Chưa nối máy tính thì mở link giáo viên của tiết này trên máy tính. Đã nối thì đưa giao diện học sinh lên tivi hoặc máy chiếu.',
              'Before the computer is connected, open this lesson’s teacher link on the computer. After that, put the student view on a TV or projector.',
              '电脑未连接时，请在电脑上打开这一课时的教师链接。连接后把学生界面投到电视或投影仪。',
              'パソコン未接続のときは、この授業の教師リンクをパソコンで開きます。接続後は生徒画面をテレビかプロジェクターへ出します。',
              '컴퓨터가 연결되기 전에는 이 차시의 교사 링크를 컴퓨터에서 엽니다. 연결되면 학생 화면을 TV나 프로젝터에 띄웁니다.'
            )}
          >
            <Tv className="h-4 w-4 shrink-0" />
            <span className="truncate">{tr('Lên tivi', 'To TV', '投到电视', 'テレビへ', 'TV로')}</span>
          </button>
          <button
            type="button"
            data-control="prev"
            onClick={() => sendSlideControl('slide-prev')}
            disabled={beatAtStart}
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
            disabled={beatAtEnd}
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
      {visualFullscreenOpen && leftPanelMode === 'visual' && slides[currentIndex] && (() => {
        const s = slides[currentIndex]
        const { layout, cells } = getVisualCellsForPresentation(
          s,
          activeVisualInfographic,
          [lessonInfographic?.imageUrl, curriculumInfographic?.imageUrl],
          infographicSourceView !== 'visual'
        )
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
        const galleryUrls = slides.map((item) => expandedSlideGalleryUrl(
          item,
          infographicSourceView,
          lessonInfographic?.imageUrl,
          curriculumInfographic?.imageUrl,
          activeVisualInfographic,
        ))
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
                  <div className="flex min-h-0 w-full flex-1 flex-col">
                    <div className="relative min-h-0 flex-1">
                      <ExpandedImageStage urls={galleryUrls} index={currentIndex} emptyLabel={emptyImageLabel} />
                      <div
                        data-expanded-image-draw
                        data-teacher-infographic-draw-fullscreen-stage
                        className="absolute inset-0 z-[3] touch-none"
                        ref={(node) => { teacherInfographicOverlayStageRef.current = node }}
                        onPointerDown={(e) => startInfographicDrawing('fullscreen', e)}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- bounds for strokes on the large slide image */}
                        <img
                          ref={(node) => { teacherInfographicOverlayImgRef.current = node }}
                          src={galleryUrls[currentIndex]}
                          alt=""
                          draggable={false}
                          className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain opacity-0"
                          referrerPolicy="no-referrer"
                        />
                        <canvas
                          ref={(node) => { teacherInfographicOverlayCanvasRef.current = node }}
                          className="pointer-events-none absolute"
                          aria-hidden
                        />
                      </div>
                    </div>
                    <div
                      data-expanded-image-draw
                      className="z-30 flex w-full shrink-0 flex-wrap items-center justify-center gap-1.5 border-t border-white/20 bg-black/80 px-2 py-1.5 text-white"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button type="button" onClick={() => setInfographicDrawTool('pen')} className={cn('rounded px-2 py-1 text-xs', infographicDrawTool === 'pen' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Vẽ', 'Draw', '画笔', '描画', '그리기')}</button>
                      <button type="button" onClick={() => setInfographicDrawTool('eraser')} className={cn('rounded px-2 py-1 text-xs', infographicDrawTool === 'eraser' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Tẩy', 'Erase', '橡皮', '消しゴム', '지우기')}</button>
                      <button type="button" onClick={() => setInfographicDrawBrushPx(3)} className={cn('rounded px-2 py-1 text-xs', infographicDrawBrushPx === 3 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Nhỏ', 'S', '细', '細', '얇게')}</button>
                      <button type="button" onClick={() => setInfographicDrawBrushPx(5)} className={cn('rounded px-2 py-1 text-xs', infographicDrawBrushPx === 5 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Vừa', 'M', '中', '中', '중간')}</button>
                      <button type="button" onClick={() => setInfographicDrawBrushPx(7)} className={cn('rounded px-2 py-1 text-xs', infographicDrawBrushPx === 7 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('To', 'L', '粗', '太', '굵게')}</button>
                      <div className="flex items-center gap-1 px-1">
                        {INFOGRAPHIC_DRAW_COLORS.map((color) => (
                          <button
                            key={`expanded-draw-${color}`}
                            type="button"
                            onClick={() => setInfographicDrawColor(color)}
                            className={cn('h-4 w-4 rounded-full border', infographicDrawColor === color ? 'scale-110 border-white' : 'border-white/40')}
                            style={{ backgroundColor: color }}
                            title={tr('Màu nét vẽ', 'Stroke color', '画笔颜色', '描画色', '펜 색상')}
                          />
                        ))}
                      </div>
                      <button type="button" onClick={() => { undoInfographicStroke(activeInfographicStrokeKey); sendToStudentView({ type: 'infographic-draw-undo', slideIndex: activeInfographicStrokeKey }) }} className="rounded px-2 py-1 text-xs hover:bg-white/15">{tr('Undo', 'Undo', '撤销', '元に戻す', '실행 취소')}</button>
                      <button type="button" onClick={() => { clearInfographicStrokes(activeInfographicStrokeKey); sendToStudentView({ type: 'infographic-draw-clear', slideIndex: activeInfographicStrokeKey }) }} className="rounded px-2 py-1 text-xs hover:bg-white/15">{tr('Xóa nét', 'Clear', '清除', 'クリア', '지우기')}</button>
                    </div>
                  </div>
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
                            <LazyHeavyMount minHeight={220}>
                              <ContentEmbed type={first.type} urlOrId={first.urlOrId} tr={tr} hideQuiz fill className="!my-0 !rounded-xl !border-0" />
                            </LazyHeavyMount>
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
      {infographicFullscreenOpen && activeVisualInfographic && (() => {
        const inf = activeVisualInfographic
        return (
          <div ref={teacherInfographicOverlayRef} className="fixed inset-0 z-[105] flex min-h-0 flex-col bg-black">
            <div className="z-20 flex h-14 w-full shrink-0 items-center justify-between bg-black/70 px-4">
              <span className="text-white/80 text-sm">
                {tr('Infographic giáo trình', 'Curriculum infographic', '课程信息图', 'カリキュラムインフォ', '교육과정 인포그래픽')}
              </span>
              <button
                type="button"
                onClick={closeTeacherInfographicFullscreen}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 text-white font-medium transition-colors"
                title={tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
              >
                <X className="h-5 w-5" />
                {tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
              </button>
            </div>
            <div
              className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-4"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeTeacherInfographicFullscreen()
              }}
            >
              <div
                className="flex min-h-0 w-full flex-1 flex-col"
                onClick={(e) => e.stopPropagation()}
              >
              <div
                key={activeVisualInfographicRenderKey}
                ref={teacherInfographicOverlayStageRef}
                data-teacher-infographic-draw-fullscreen-stage
                className="relative flex min-h-0 w-full flex-1 touch-none items-end justify-center"
                onPointerDown={(e) => startInfographicDrawing('fullscreen', e)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- remote infographic URL */}
                <img ref={teacherInfographicOverlayImgRef} src={inf.imageUrl} alt="" draggable={false} onDragStart={(ev) => ev.preventDefault()} className="max-h-full max-w-full select-none object-contain object-bottom touch-none" referrerPolicy="no-referrer" />
                <canvas ref={teacherInfographicOverlayCanvasRef} className="pointer-events-none absolute" aria-hidden />
              </div>
                <div
                  className="z-30 flex w-full shrink-0 flex-wrap items-center justify-center gap-1.5 border-t border-white/20 bg-black/80 px-2 py-1.5 text-white"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button type="button" onClick={() => setInfographicDrawTool('pen')} className={cn('rounded px-2 py-1 text-xs transition-colors', infographicDrawTool === 'pen' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Vẽ', 'Draw', '画笔', '描画', '그리기')}</button>
                  <button type="button" onClick={() => setInfographicDrawTool('eraser')} className={cn('rounded px-2 py-1 text-xs transition-colors', infographicDrawTool === 'eraser' ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Tẩy', 'Erase', '橡皮', '消しゴム', '지우기')}</button>
                  <button type="button" onClick={() => setInfographicDrawBrushPx(3)} className={cn('rounded px-2 py-1 text-xs transition-colors', infographicDrawBrushPx === 3 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Nhỏ', 'S', '细', '細', '얇게')}</button>
                  <button type="button" onClick={() => setInfographicDrawBrushPx(5)} className={cn('rounded px-2 py-1 text-xs transition-colors', infographicDrawBrushPx === 5 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('Vừa', 'M', '中', '中', '중간')}</button>
                  <button type="button" onClick={() => setInfographicDrawBrushPx(7)} className={cn('rounded px-2 py-1 text-xs transition-colors', infographicDrawBrushPx === 7 ? 'bg-white/30' : 'hover:bg-white/15')}>{tr('To', 'L', '粗', '太', '굵게')}</button>
                  <div className="flex items-center gap-1 px-1">
                    {INFOGRAPHIC_DRAW_COLORS.map((color) => (
                      <button
                        key={`t-fsb-${color}`}
                        type="button"
                        onClick={() => setInfographicDrawColor(color)}
                        className={cn(
                          'h-4 w-4 rounded-full border transition-transform',
                          infographicDrawColor === color ? 'scale-110 border-white' : 'border-white/40 hover:scale-105'
                        )}
                        style={{ backgroundColor: color }}
                        title={tr('Màu nét vẽ', 'Stroke color', '画笔颜色', '描画色', '펜 색상')}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      undoInfographicStroke(activeInfographicStrokeKey)
                      sendToStudentView({ type: 'infographic-draw-undo', slideIndex: activeInfographicStrokeKey })
                    }}
                    className="rounded px-2 py-1 text-xs transition-colors hover:bg-white/15"
                  >
                    {tr('Undo', 'Undo', '撤销', '元に戻す', '실행 취소')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearInfographicStrokes(activeInfographicStrokeKey)
                      sendToStudentView({ type: 'infographic-draw-clear', slideIndex: activeInfographicStrokeKey })
                    }}
                    className="rounded px-2 py-1 text-xs transition-colors hover:bg-white/15"
                  >
                    {tr('Xóa nét', 'Clear', '清除', 'クリア', '지우기')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
      {curriculumFullscreenOpen && (
        <CurriculumFullscreenOverlay
          payload={curriculumFsPayload}
          remoteScrollApplyUntilRef={curriculumFsRemoteScrollUntilRef}
          onClose={closeTeacherCurriculumFullscreen}
          onScrollSync={(scroll) => {
            sendToStudentView({ type: 'curriculum-fullscreen-scroll', ...scroll })
          }}
          onLivePointer={(point) => {
            studentMouseRef.current?.hide()
            if (!point) {
              sendToStudentView({ type: 'mouse-pos', curriculumFullscreen: true, hide: true })
              return
            }
            sendToStudentView({
              type: point.click ? 'mouse-click' : 'mouse-pos',
              curriculumFullscreen: true,
              sectionIndex: point.sectionIndex,
              relX: point.relX,
              relY: point.relY,
            })
          }}
          tr={tr}
        />
      )}
      {slides[quizPopupSlideIndex] && (
        <QuizPopupDialog
          open={quizPopupOpen}
          onOpenChange={(open) => {
            const slideIndex = quizFocusSlideIndex ?? currentIndex
            const mirrorStudent = quizFocusSlideIndex == null
            setQuizPopupOpen(open)
            if (!open) setQuizFocusSlideIndex(null)
            setQuizSessionData((prev) => {
              const next = { ...prev }
              for (const k of Object.keys(next)) {
                if (k.startsWith(`${slideIndex}-`)) delete next[k]
              }
              return next
            })
            setQuizSessionSettings((prev) => {
              const next = { ...prev }
              for (const k of Object.keys(next)) {
                if (k.startsWith(`${slideIndex}-`)) delete next[k]
              }
              return next
            })
            if (mirrorStudent) sendToStudentView({ type: 'quiz-session-reset-slide', slideIndex })
          }}
          slide={slides[quizPopupSlideIndex]}
          slideIndex={quizPopupSlideIndex}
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
          renderScan={slides[quizPopupSlideIndex] ? (questionIndex) => (
            <AnswerScanLaunch
              presentation="code"
              curriculumId={curriculumId ?? undefined}
              questions={scanQuestionsFromSlide(slides[quizPopupSlideIndex])}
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
          const slideRow = slides[si]
          const blks =
            Array.isArray(slideRow?.blocks) && slideRow.blocks.length > 0
              ? slideRow.blocks
              : slideRow?.content
                ? parseContentToBlocks(slideRow.content)
                : []
          const numberedTitle = !worksheetId && studentCurriculumRemoteMode === 'markdown-all'
          const distributed = distributeGlobalRevealAcrossSlide(
            n,
            blks,
            si,
            answerRevealJumpOpts,
            curriculumSlideTitleTypingText(si, slideRow?.title ?? '', numberedTitle)
          )
          const nextReveal = { ...answerRevealProgressRef.current, ...distributed }
          commitRevealRef.current(nextReveal, true)
          publishTypingState(true, { reveal: answerRevealProgressRef.current })
        }}
        tr={tr}
      />
      <Toaster />
      <StudentDisplayShareDialog
        result={studentDisplayShare}
        onClose={() => setStudentDisplayShare(null)}
        onProjectHere={!phoneFollowerId && slides.length > 0 ? () => startStudentProjector() : undefined}
        onOpenStudentWindow={
          !phoneFollowerId && slides.length > 0
            ? () => {
                if (studentSlideWindowIsLive(studentViewWindowRef.current)) viewOpenedStudentView()
                else openStudentView()
              }
            : undefined
        }
        tr={tr}
      />
      <ComputerLessonLinkDialog
        open={computerLinkOpen}
        url={computerLinkUrl}
        busy={computerLinkBusy}
        error={computerLinkError}
        linked={computerLinked}
        onClose={() => setComputerLinkOpen(false)}
        tr={tr}
      />
      <TeacherWorkspaceNotice
        ready={!phoneFollowerId && !narrowTeacherLayout && !studioSampleMode && !studioProps?.keyboardPaused && !!content && slides.length > 0}
        onOpenStudent={() => {
          if (slides.length <= 0) return
          if (studentSlideWindowIsLive(studentViewWindowRef.current)) viewOpenedStudentView()
          else openStudentView()
        }}
        onProjectStudent={() => startStudentProjector()}
        onCastToTv={() => {
          if (isHandheldLessonScreen()) requestStudentWindowOnTv()
          else void shareStudentWindowToDisplay()
        }}
        tr={tr}
      />
    </div>
    </SlideEnglishAssistProvider>
  )
}


