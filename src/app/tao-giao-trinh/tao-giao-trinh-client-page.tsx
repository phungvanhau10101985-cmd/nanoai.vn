'use client'
/* eslint-disable @next/next/no-img-element -- authoring workspace uses dynamic/blob preview images */

import { readWebLocaleFromDocumentCookie } from '@/lib/i18n/read-web-locale-cookie'
import { markExamTeacher } from '@/lib/exam-teacher-mark'
import { openDetachedTeacherSlideWindow } from '@/lib/tao-giao-trinh/teacher-slide-window'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { goToPreviousPage } from '@/components/navigation/browser-back-control'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { Toaster } from '@/components/ui/toaster'
import { Sparkles, Copy, FileDown, RefreshCw, FileSpreadsheet, FolderOpen, BookOpen, FileText, Presentation, Trash2, Upload, Camera, ImageIcon, FileQuestion, ListChecks, ChevronDown, Users, NotebookPen, Link2, CircleHelp, Plus, Gamepad2, Search, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'
import QRCode from 'qrcode'
import { phoneOpenableUrl } from '@/app/tao-giao-trinh/lib/phone-remote-client'
import { latexToReadable } from './lib/latex-to-readable'
import { type SlideVersionChoice } from './components/slide-version-dialog'
import { CurriculumExerciseListDialog } from './components/curriculum-exercise-list-dialog'
import type { AISlideData } from './lib/curriculum-to-slides'
import type { SlideInfographic } from './lib/slide-infographic'
import { SUBJECTS, canonicalGradeLevelId, gradeLevelLabel, isStoredGradeLevelId, TEXTBOOK_SETS } from './lib/curriculum-subjects'
import { GradeLevelOptions } from './lib/grade-level-options'
import ClassSubjectField from '../lop/class-subject-field'
import { CURRICULUM_LESSON_MINUTES, parseCurriculumLessonNumber, formatCurriculumLessonNoDisplay } from './lib/curriculum-input-normalize'
import { isValidBookIsbn, normalizeBookIsbn } from './lib/book-isbn'
import { saveCurriculumToClass } from '@/app/lop/class-curriculum-actions'
import { attachLessonToClass, listClassesForTeaching } from '@/app/lop/class-lesson-actions'
import { TeachClassDialog } from '@/components/lop/teach-class-dialog'
import {
  initialTeachClassDialogState,
  isTeachClassDialogOpen,
  reduceTeachClassDialog,
  type TeachClassDialogEvent,
  type TeachClassDialogState,
} from '@/components/lop/teach-class-dialog-state'
import type { TeachClassOption } from '@/lib/db/class-taught-lessons-pg'
import { createCurriculum, saveCurriculum, saveTextbookLessonFromImage, listCurricula, getCurriculumById, getWorksheetById, getWorksheetsByCurriculumId, deleteCurriculum, saveSlidesToCurriculum, checkCurriculumExists, recordCurriculumOpen, clearCurriculumDerivedData, saveWorksheetContent } from './actions'
import { appendCurriculumBuyerSource, rememberCurriculumBuyerSource } from '@/lib/curriculum/curriculum-buyer-source'
import {
  trackCurriculumSectionOpen,
  useCurriculumBehaviorSession,
} from '@/lib/curriculum/use-curriculum-behavior-tracker'
import { useWorksheetQuestionProposals, WorksheetQuestionCompare } from './components/worksheet-question-proposals'
import {
  ensureCurriculumLessonSlidesPreparedAction,
  getCurriculumLessonMetaAction,
  getCurriculumSlidesByLessonCachedAction,
} from './lesson-actions'
import { extractEditRegions } from './lib/curriculum-region-extract'
import { highlightMatchInCurriculum } from './components/curriculum-edit-sheet'
import { parseWorksheetIntoBlocks, replaceBlockInMarkdown } from './lib/worksheet-parse-questions'
import { mergeContentWithQuestions } from './lib/merge-worksheet-content-pure'
import { toEditableBlockContent } from './lib/worksheet-editable-block-content'
import { WorksheetEditSectionPopup } from './components/worksheet-edit-section-popup'
import { coalesceEssayParts, formatEssayEditText, getEssayProblem, getEssaySolution, getThinkingGuide, normalizeSolutionToStr } from './lib/worksheet-content-json'
import { AIProgressLoader } from '@/components/ai-progress-loader'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSetCreationToolBackHandler } from '@/components/navigation/creation-tool-shell-back'
import { formatSessionIsoDateTime } from '@/lib/datetime/format-session-iso-local'
import { fillI18nTemplate } from '@/lib/i18n/fill-template'
import { DEFAULT_WEB_LOCALE, type WebLocale } from '@/lib/i18n/config'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { useHubPrefill } from '@/lib/hub-chat/use-hub-prefill'
import { HubPlanStepBanner } from '@/components/hub-chat/hub-plan-step-banner'
import { CURRICULUM_UI_CREDITS, formatCurriculumCredits } from './lib/curriculum-credit-costs'
import { WORKSHEET_FREE_PER_SCOPE, quoteSgkExtract, quoteWorksheetQuestionBatch } from './lib/worksheet-ai-quota'
import { AttachExamToClassDialog } from '@/components/exam/attach-exam-to-class-dialog'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { CurriculumLessonChunk } from './lib/curriculum-slides-json'

type UiLocale = 'vi' | 'en' | 'zh' | 'ja' | 'ko'

function matchesDestructiveConfirm(input: string, phrase: string): boolean {
  const norm = (s: string) =>
    s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
  return norm(input) === norm(phrase)
}

const WS_ACTIVE_JOB_KEY = 'worksheet_active_job'

type WsStepKind = 'quiz' | 'essay'
type WsStepRow = { id: string; kind: WsStepKind; count: number; difficulty: string }
type WsCreateReportRow = {
  id: string
  kind: WsStepKind
  difficulty: string
  label: string
  requested: number
  created: number
  status: 'created' | 'failed' | 'skipped'
  reason: string
}

const WS_QUIZ_DIFFS = ['easy', 'medium', 'hard'] as const
const WS_ESSAY_BLOOMS = ['nhan-biet', 'thong-hieu', 'van-dung-thap', 'van-dung-cao', 'thuc-te'] as const

function wsStepDiffs(kind: WsStepKind): readonly string[] {
  return kind === 'quiz' ? WS_QUIZ_DIFFS : WS_ESSAY_BLOOMS
}

function wsStepCap(kind: WsStepKind): number {
  return kind === 'quiz' ? 10 : 6
}

function wsStepBatchMax(kind: WsStepKind): number {
  return kind === 'quiz' ? 20 : 10
}
const LAST_OPENED_CURRICULUM_KEY = 'tao_giao_trinh_last_opened_curriculum_id'
/** Ảnh trang sách gửi lên POST /api/curriculum-from-image — khớp MAX_IMAGES trong route. */
const MAX_CURRICULUM_LESSON_IMAGES = 20

type CurriculumWorksheetListItem = {
  id: string
  topic: string
  subject_id: string
  grade_level_id: string
  content_markdown: string
  created_at: string
}

function compactWorksheetList(items: CurriculumWorksheetListItem[] | null | undefined): CurriculumWorksheetListItem[] {
  if (!Array.isArray(items)) return []
  // Danh sách chỉ dùng cho chọn phiếu; không giữ full markdown của từng phiếu để tránh phình bộ nhớ.
  return items.map((w) => ({
    id: w.id,
    topic: w.topic,
    subject_id: w.subject_id,
    grade_level_id: w.grade_level_id,
    content_markdown: '',
    created_at: w.created_at,
  }))
}

type LessonSlideGroup = {
  id: string
  lessonNo: number
  indices: number[]
}

function lessonChunksToGroups(chunks: CurriculumLessonChunk[] | undefined | null): LessonSlideGroup[] {
  if (!Array.isArray(chunks) || chunks.length === 0) return []
  return chunks
    .filter((c) => Number.isFinite(c.lessonNo) && Number.isFinite(c.startIndex) && Number.isFinite(c.endIndex))
    .map((c) => {
      const start = Math.max(0, Math.floor(c.startIndex))
      const end = Math.max(start, Math.floor(c.endIndex))
      const indices: number[] = []
      for (let i = start; i <= end; i += 1) indices.push(i)
      return { id: `lesson-${c.lessonNo}`, lessonNo: Math.floor(c.lessonNo), indices }
    })
}

function normalizeGradeLevelId(id: string): string {
  return canonicalGradeLevelId(id)
}

const PENDING_LESSON_SLIDES_NOTE = 'pending-lesson-slides'

function getWebLocaleFromCookie(): UiLocale {
  if (typeof document === 'undefined') return 'vi'
  const cookieValue = readWebLocaleFromDocumentCookie()
  if (cookieValue === 'en' || cookieValue === 'zh' || cookieValue === 'ja' || cookieValue === 'ko') return cookieValue
  return 'vi'
}

function splitWorksheetSections(markdown: string): { quiz: string; essay: string } {
  const text = (markdown ?? '').trim()
  if (!text) return { quiz: '', essay: '' }

  const lines = text.split('\n')
  let mode: 'none' | 'quiz' | 'essay' = 'none'
  const quizLines: string[] = []
  const essayLines: string[] = []

  for (const line of lines) {
    const normalized = line.toLowerCase()
    const isHeading = /^#{2,4}\s+/.test(line)
    if (isHeading) {
      if (
        /(trắc nghiệm|quiz|multiple choice)/i.test(normalized) ||
        /^#{2,4}\s*1[\).:\-]/.test(normalized)
      ) {
        mode = 'quiz'
      } else if (
        /(tự luận|thông hiểu|vận dụng|đáp án|lời giải|essay|short answer|solution|answer)/i.test(normalized) ||
        /^#{2,4}\s*[2-9][\).:\-]/.test(normalized)
      ) {
        mode = 'essay'
      }
    }

    if (mode === 'quiz') quizLines.push(line)
    else if (mode === 'essay') essayLines.push(line)
    else {
      // Header/introduction before numbered sections: keep in essay to avoid losing content.
      essayLines.push(line)
    }
  }

  let quiz = quizLines.join('\n').trim()
  let essay = essayLines.join('\n').trim()

  // Fallback: nội dung cũ không có tiêu đề ## Phần trắc nghiệm – tách theo "### Bài"
  if (!quiz && essay && /###\s*Bài\s+\d/i.test(essay)) {
    const idx = essay.search(/###\s*Bài\s+\d/i)
    const before = essay.slice(0, idx).trim()
    const after = essay.slice(idx).trim()
    // Phần trước "### Bài" có dạng trắc nghiệm (1. 2. ... **Đáp án:** A/B/C/D)?
    if (/^\d+\.\s+/m.test(before) && /\*\*Đáp án\*\*:\s*[ABCD]/i.test(before)) {
      quiz = before
      essay = after
    }
  }

  if (!quiz && essay) return { quiz: '', essay }
  if (!essay && quiz) return { quiz, essay: '' }
  return { quiz, essay }
}

function worksheetQuestionIdForBlock(
  blocks: Array<{ type: 'quiz' | 'essay' }>,
  globalIdx: number,
  questionIds: string[],
  questionTypes: Array<'quiz' | 'essay' | ''>
): string {
  const block = blocks[globalIdx]
  if (!block) return ''
  const typed =
    questionTypes.length === questionIds.length &&
    questionTypes.length > 0 &&
    questionTypes.every((item) => item === 'quiz' || item === 'essay')
  if (!typed) return questionIds[globalIdx] ?? ''
  const nth = blocks.slice(0, globalIdx + 1).filter((item) => item.type === block.type).length - 1
  return questionIds.filter((_, index) => questionTypes[index] === block.type)[nth] ?? ''
}

function stripWorksheetAnswerSections(markdown: string): string {
  const text = (markdown ?? '').trim()
  if (!text) return ''
  const lines = text.split('\n')
  const out: string[] = []
  let skippingAnswerSection = false
  for (const line of lines) {
    const normalized = line.toLowerCase()
    const isHeading = /^#{1,6}\s+/.test(line)
    if (isHeading) {
      const isAnswerHeading = /(đáp án|lời giải|answer|solution)/i.test(normalized)
      if (isAnswerHeading) {
        skippingAnswerSection = true
        continue
      }
      skippingAnswerSection = false
    }
    if (skippingAnswerSection) continue
    if (/^\s*\*{0,2}\s*đáp án trắc nghiệm\s*:/i.test(normalized)) continue
    out.push(line)
  }
  return out.join('\n').trim()
}

type Step = 'INPUT' | 'GENERATING' | 'RESULT'

const CURRICULUM_CREATE_FIELD_LABELS = {
  mode: ['Cách tạo', 'Create mode', '创建方式', '作成方法', '생성 방식'],
  topic: ['Chủ đề', 'Topic', '主题', '主題', '주제'],
  subject: ['Môn học', 'Subject', '科目', '科目', '과목'],
  grade: ['Cấp độ', 'Grade level', '年级', '学年', '학년'],
  textbook: ['Bộ sách giáo khoa', 'Textbook set', '教材', '教科書', '교과서'],
  isbn: ['Mã ISBN sách', 'Book ISBN', '教材 ISBN', '書籍ISBN', '교재 ISBN'],
  lessonNumber: ['Bài số', 'Lesson number', '课号', '課番号', '차시 번호'],
  numLessons: ['Số tiết', 'Number of lessons', '课时数', '時限数', '차시 수'],
  images: ['Ảnh trang sách', 'Textbook page image', '教材页面图片', '教科書ページ画像', '교과서 페이지 이미지'],
} as const

type CurriculumCreateFieldKey = keyof typeof CURRICULUM_CREATE_FIELD_LABELS

function curriculumCountField(value: number | null): string {
  return value == null ? '' : String(value)
}

function joinCurriculumCreateFieldLabels(keys: CurriculumCreateFieldKey[], index: 0 | 1 | 2 | 3 | 4): string {
  return keys.map((key) => CURRICULUM_CREATE_FIELD_LABELS[key][index]).join(', ')
}

function WorksheetCreateReport({
  report,
  tr,
  onFillRetry,
}: {
  report: WsCreateReportRow[]
  tr: (vi: string, en: string, zh: string, ja: string, ko: string) => string
  onFillRetry: (rows: WsStepRow[]) => void
}) {
  const made = report.filter((row) => row.created > 0)
  const missed = report.filter((row) => row.status === 'failed' || (row.created > 0 && row.created < row.requested))
  const retry = report.filter((row) => row.created < row.requested)
  const none = tr('Không có.', 'None.', '无。', 'なし。', '없음.')
  const lineOf = (row: WsCreateReportRow, count: number) => `${count} ${row.label}`
  return (
    <div className="max-h-[60vh] space-y-3 overflow-y-auto text-sm">
      <div>
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {tr('Đã tạo', 'Created', '已创建', '作成済み', '생성됨')}
        </p>
        {made.length === 0 ? <p className="text-muted-foreground">{none}</p> : (
          <ul className="list-disc pl-4">
            {made.map((row) => <li key={`made-${row.id}`}>{lineOf(row, row.created)}</li>)}
          </ul>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold text-red-700 dark:text-red-300">
          {tr('Chưa tạo được', 'Not created', '未能创建', '作成できず', '만들지 못함')}
        </p>
        {missed.length === 0 ? <p className="text-muted-foreground">{none}</p> : (
          <ul className="list-disc pl-4">
            {missed.map((row) => (
              <li key={`miss-${row.id}`}>
                {lineOf(row, row.requested - row.created)}
                {row.reason ? ` — ${row.reason}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
          {tr('Cần tạo lại', 'Create again', '需要重做', '再作成', '다시 만들기')}
        </p>
        {retry.length === 0 ? <p className="text-muted-foreground">{none}</p> : (
          <ul className="list-disc pl-4">
            {retry.map((row) => (
              <li key={`retry-${row.id}`}>
                {lineOf(row, row.requested - row.created)}
                {row.status === 'skipped' && row.reason ? ` — ${row.reason}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
      {retry.length > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onFillRetry(retry.map((row) => ({
              id: `retry-${row.kind}-${row.difficulty}`,
              kind: row.kind,
              difficulty: row.difficulty,
              count: row.requested - row.created,
            })))
          }}
        >
          {tr('Điền lại các câu cần tạo', 'Fill in the questions to create again', '填入需要重做的题', '再作成する問題を入れる', '다시 만들 문항 채우기')}
        </Button>
      )}
    </div>
  )
}

export default function TaoGiaoTrinhClientPage({
  initialWebLocale = DEFAULT_WEB_LOCALE,
}: { initialWebLocale?: WebLocale } = {}) {
  const [uiLocale, setUiLocale] = useState<UiLocale>(initialWebLocale as UiLocale)
  const [step, setStep] = useState<Step>('INPUT')
  const [subjectId, setSubjectId] = useState('')
  const [gradeLevelId, setGradeLevelId] = useState('')
  const [textbookSetId, setTextbookSetId] = useState('')
  const [textbookVolume, setTextbookVolume] = useState<string>('')
  const [bookIsbn, setBookIsbn] = useState('')
  const [lessonNumber, setLessonNumber] = useState<string>('')
  const [lessonTypeId, setLessonTypeId] = useState('hinh-thanh-kien-thuc')
  const [topic, setTopic] = useState('')
  const [numLessons, setNumLessons] = useState<number | null>(1)
  const lessonDurationMinutes = CURRICULUM_LESSON_MINUTES
  const [goals, setGoals] = useState('')
  const [curriculumMarkdown, setCurriculumMarkdown] = useState('')
  const [curriculumId, setCurriculumId] = useState<string | null>(null)
  const [worksheetMarkdown, setWorksheetMarkdown] = useState('')
  const worksheetStudentMarkdown = useMemo(
    () => latexToReadable(stripWorksheetAnswerSections(worksheetMarkdown)),
    [worksheetMarkdown]
  )
  const worksheetParts = useMemo(() => splitWorksheetSections(worksheetStudentMarkdown), [worksheetStudentMarkdown])
  const [worksheetId, setWorksheetId] = useState<string | null>(null)
  const [worksheetQuestionIds, setWorksheetQuestionIds] = useState<string[]>([])
  const [worksheetQuestionTypes, setWorksheetQuestionTypes] = useState<Array<'quiz' | 'essay' | ''>>([])
  const reloadOpenWorksheet = useCallback(() => {
    const id = worksheetId?.trim()
    if (!id) return
    void fetch(`/api/worksheet/${encodeURIComponent(id)}`)
      .then((res) => res.json())
      .then((data) => {
        if (typeof data?.content_markdown === 'string' && data.content_markdown) {
          setWorksheetMarkdown(data.content_markdown)
        }
        if (Array.isArray(data?.questionIds)) {
          const ids = data.questionIds.map((item: unknown) => String(item)).filter(Boolean)
          const questions = Array.isArray(data?.questions) ? (data.questions as Array<{ type?: string }>) : []
          setWorksheetQuestionIds(ids)
          setWorksheetQuestionTypes(
            questions.length === ids.length
              ? questions.map((item) => (item?.type === 'quiz' ? 'quiz' : item?.type === 'essay' ? 'essay' : ''))
              : []
          )
        }
      })
      .catch(() => undefined)
  }, [worksheetId])
  const { items: worksheetProposals, vote: voteWorksheetProposal, busyId: worksheetProposalBusyId } =
    useWorksheetQuestionProposals(worksheetId ?? '', reloadOpenWorksheet)
  const worksheetProposalById = useMemo(
    () => new Map(worksheetProposals.map((item) => [item.questionId, item])),
    [worksheetProposals]
  )
  useEffect(() => {
    if (!worksheetId) {
      setWorksheetQuestionIds([])
      setWorksheetQuestionTypes([])
      return
    }
    reloadOpenWorksheet()
  }, [worksheetId, reloadOpenWorksheet])
  const [worksheetVerifyPollUntil, setWorksheetVerifyPollUntil] = useState(0)
  const [showBrowse, setShowBrowse] = useState(true)
  const [curriculaList, setCurriculaList] = useState<
    Array<{
      id: string
      topic: string
      subject_id: string
      grade_level_id: string
      textbook_set_id?: string
      textbook_volume?: string | null
      lesson_number?: number | string | null
      lesson_type_id?: string
      num_lessons?: number
      lesson_duration_minutes?: number
      created_at: string
    }>
  >([])
  const [curriculumWorksheets, setCurriculumWorksheets] = useState<CurriculumWorksheetListItem[]>([])
  const [browseLoading, setBrowseLoading] = useState(false)
  const [browseSubjectFilter, setBrowseSubjectFilter] = useState<string>('')
  const [browseGradeFilter, setBrowseGradeFilter] = useState<string>('')
  const [browseKeyword, setBrowseKeyword] = useState<string>('')
  const [isEmbeddedOverlay, setIsEmbeddedOverlay] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    setIsEmbeddedOverlay(new URLSearchParams(window.location.search).get('embed') === '1')
  }, [])
  const [aiSlides, setAiSlides] = useState<AISlideData[] | null>(null)
  const [curriculumSlides, setCurriculumSlides] = useState<AISlideData[] | null>(null)
  const [slideAnalysisLoading, setSlideAnalysisLoading] = useState(false)
  /** Cửa sổ đã mở. Cờ này chỉ chặn bấm mở trùng trong lúc đổ slide vào cửa sổ đó. */
  const [lessonWindowPreparing, setLessonWindowPreparing] = useState(false)
  const lessonWindowPreparingRef = useRef(false)
  const [exerciseListOpen, setExerciseListOpen] = useState(false)
  const [, setSlideVersionChoice] = useState<SlideVersionChoice | null>(null)
  const slideVersionChoiceRef = useRef<SlideVersionChoice | null>(null)
  const chooseSlideVersion = useCallback((choice: SlideVersionChoice | null) => {
    slideVersionChoiceRef.current = choice
    setSlideVersionChoice(choice)
  }, [])
  const [, setSharedSlides] = useState<AISlideData[] | null>(null)
  const [, setOriginalSlides] = useState<AISlideData[] | null>(null)
  const [, setPersonalSlides] = useState<AISlideData[] | null>(null)
  const [hasOriginalOrSharedVersion, setHasOriginalOrSharedVersion] = useState(false)
  const [lessonSelectOpen, setLessonSelectOpen] = useState(false)
  const [teachDialog, setTeachDialog] = useState<TeachClassDialogState>(initialTeachClassDialogState)
  const teachDialogRef = useRef<TeachClassDialogState>(initialTeachClassDialogState())
  const [teachClassLoading, setTeachClassLoading] = useState(false)
  const [teachClasses, setTeachClasses] = useState<TeachClassOption[]>([])
  const pendingTeachOpenRef = useRef<(() => void) | null>(null)
  const teachOpenOnceRef = useRef(false)
  const applyTeachDialog = useCallback((event: TeachClassDialogEvent) => {
    const prev = teachDialogRef.current
    const next = reduceTeachClassDialog(prev, event)
    if (next === prev) return prev
    teachDialogRef.current = next
    setTeachDialog(next)
    return next
  }, [])
  const [lessonGroups, setLessonGroups] = useState<LessonSlideGroup[]>([])
  const [lessonPreparingGroupId, setLessonPreparingGroupId] = useState<string | null>(null)
  const [lessonPreparingLessonNo, setLessonPreparingLessonNo] = useState<number | null>(null)
  const pendingLessonOpenRef = useRef<{
    slides: AISlideData[] | null
    mode: SlideVersionChoice | null
    infographic?: SlideInfographic
    curriculumId?: string | null
  } | null>(null)
  const activeOpenedSlidesRef = useRef<AISlideData[] | null>(null)
  const activeOpenedLessonMarkdownRef = useRef<string | null>(null)
  const activeOpenedLessonInfographicRef = useRef<SlideInfographic | undefined>(undefined)
  const selectedLessonNoRef = useRef<number | null>(null)
  const openSlidesInFlightRef = useRef(false)
  const versionChooseArmedRef = useRef(false)
  const openSharedLessonRef = useRef<() => void>(() => {})
  const teacherSlideWindowRef = useRef<Window | null>(null)
  const teachWindowRef = useRef<Window | null>(null)
  const launchFirstLessonRef = useRef<(curriculumId: string) => Promise<void>>(async () => {})
  const [teachLaunchPhase, setTeachLaunchPhase] = useState<'off' | 'creating' | 'slides' | 'ready' | 'blocked'>('off')
  const lessonPreparePromiseRef = useRef<Promise<{ success?: boolean; error?: string } | null> | null>(null)
  /** Infographic (một ảnh / giáo trình) theo từng bản lưu — gửi kèm curriculum-data tới cửa sổ GV */
  const [infographicShared, setInfographicShared] = useState<SlideInfographic | undefined>(undefined)
  const [infographicOriginal, setInfographicOriginal] = useState<SlideInfographic | undefined>(undefined)
  const [infographicPersonal, setInfographicPersonal] = useState<SlideInfographic | undefined>(undefined)
  const [curriculumExists, setCurriculumExists] = useState<boolean | null>(null)
  const [existingCurriculumId, setExistingCurriculumId] = useState<string | null>(null)
  const [existingCurriculumTopic, setExistingCurriculumTopic] = useState<string | null>(null)
  const [similarTopicCurricula, setSimilarTopicCurricula] = useState<Array<{ id: string; topic: string; score: number }>>([])
  const [checkLoading, setCheckLoading] = useState(false)
  const [openExistingLoading, setOpenExistingLoading] = useState(false)
  const [overwriteFromExistingLoading, setOverwriteFromExistingLoading] = useState(false)
  const [lastOverwriteAt, setLastOverwriteAt] = useState<string | null>(null)
  const [lessonImages, setLessonImages] = useState<File[]>([])
  const [lessonImageUrl, setLessonImageUrl] = useState('')
  const [lessonImageUrlLoading, setLessonImageUrlLoading] = useState(false)
  const [curriculumHelpTourOpen, setCurriculumHelpTourOpen] = useState(false)
  const [curriculumHelpTourStep, setCurriculumHelpTourStep] = useState(0)
  const lessonImageInputRef = useRef<HTMLInputElement>(null)
  const lessonCameraInputRef = useRef<HTMLInputElement>(null)
  const isbnImageInputRef = useRef<HTMLInputElement>(null)
  const isbnCameraInputRef = useRef<HTMLInputElement>(null)
  const [isbnScanLoading, setIsbnScanLoading] = useState(false)
  const [createMode, setCreateMode] = useState<'textbook' | 'topic' | null>('textbook')
  const [createFieldErrors, setCreateFieldErrors] = useState<CurriculumCreateFieldKey[]>([])
  const [featureSection, setFeatureSection] = useState<'create' | 'library' | 'exam' | 'homework'>('create')
  const [wsStepRows, setWsStepRows] = useState<WsStepRow[]>([
    { id: 'quiz-default', kind: 'quiz', count: 5, difficulty: 'medium' },
    { id: 'essay-default', kind: 'essay', count: 5, difficulty: 'thong-hieu' },
  ])
  const [, setWsStepByStepQuestionIds] = useState<string[]>([])
  const [wsStepByStepLoading, setWsStepByStepLoading] = useState(false)
  const [wsStepByStepStatus, setWsStepByStepStatus] = useState<string>('')
  const [wsCreateReport, setWsCreateReport] = useState<WsCreateReportRow[] | null>(null)
  const [wsStepByStepExpanded, setWsStepByStepExpanded] = useState(false) // Đóng mặc định; mở khi bấm "Tạo từng câu"
  const [wsAiQuota, setWsAiQuota] = useState({
    quizCurriculumCreated: 0,
    essayCurriculumCreated: 0,
    quizUserWaivedToday: 0,
    essayUserWaivedToday: 0,
    sgkCurriculumExtracts: 0,
    sgkUserWaivedToday: 0,
  })
  const [wsAiQuotaNonce, setWsAiQuotaNonce] = useState(0)
  const [wsStepByStepCounts, setWsStepByStepCounts] = useState<{ quiz: Record<string, number>; essay: Record<string, number> } | null>(null)
  const [wsStepByStepSessionCounts, setWsStepByStepSessionCounts] = useState<{ quiz: Record<string, number>; essay: Record<string, number> }>({ quiz: {}, essay: {} })
  /** Mặc định mở khối tạo phiếu từ ảnh SGK khi đã có giáo trình (vẫn chỉ render khi có curriculumMarkdown). */
  const [sgkExpanded, setSgkExpanded] = useState(true)
  const [sgkLoading, setSgkLoading] = useState(false)
  const [sgkImages, setSgkImages] = useState<File[]>([])
  const [examListLoading, setExamListLoading] = useState(false)
  const [examDeletingCode, setExamDeletingCode] = useState<string | null>(null)
  const [homeworkListLoading, setHomeworkListLoading] = useState(false)
  const [homeworkDeletingCode, setHomeworkDeletingCode] = useState<string | null>(null)
  const [createdExamItems, setCreatedExamItems] = useState<Array<{
    id: string
    code: string
    title: string
    status: string
    durationMinutes: number
    totalQuestions: number
    createdAt: string
    examUrl: string
  }>>([])
  const [createdHomeworkItems, setCreatedHomeworkItems] = useState<Array<{
    id: string
    code: string
    title: string
    status: string
    durationMinutes: number
    totalQuestions: number
    createdAt: string
    examUrl: string
  }>>([])
  const [examPreview, setExamPreview] = useState<null | {
    code: string
    title: string
    examUrl: string
    qrDataUrl: string | null
    loadingQr: boolean
    forHomework?: boolean
  }>(null)
  /** Gắn bài thi đã tạo sang lớp khác — cùng dialog như /tao-bai-thi */
  const [examAttachTarget, setExamAttachTarget] = useState<null | { id: string; title: string }>(null)
  const [createdExamDeleteTarget, setCreatedExamDeleteTarget] = useState<null | { code: string; title: string }>(null)
  const [createdExamDeleteConfirmInput, setCreatedExamDeleteConfirmInput] = useState('')
  const sgkSubmitLockRef = useRef(false)
  const wsStepByStepSubmitLockRef = useRef(false)
  const sgkInputRef = useRef<HTMLInputElement>(null)
  const lessonTrimTimeoutRef = useRef<number | null>(null)
  const lessonTrimIdleRef = useRef<number | null>(null)
  const { toast } = useToast()
  useHubPrefill('/tao-giao-trinh', setTopic)
  const handleCreationToolShellBack = useCallback(() => {
    goToPreviousPage('/')
  }, [])
  useSetCreationToolBackHandler(handleCreationToolShellBack)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const host = window.location.hostname
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0'
    if (!isLocalHost) return
    if (!('serviceWorker' in navigator)) return
    void navigator.serviceWorker.getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {})
  }, [])
  const pageHeaderRef = useRef<HTMLDivElement>(null)
  const curriculumInfoCardRef = useRef<HTMLDivElement>(null)
  const curriculumCreateModeRef = useRef<HTMLDivElement>(null)
  const curriculumLessonImageRef = useRef<HTMLDivElement>(null)
  const curriculumActionButtonsRef = useRef<HTMLDivElement>(null)
  const curriculumResultRef = useRef<HTMLDivElement>(null)
  const worksheetSectionRef = useRef<HTMLDivElement>(null)
  const curriculumWorksheetsSectionRef = useRef<HTMLDivElement>(null)
  const hasAutoRestoredCurriculumRef = useRef(false)
  const skipNextResultScrollRef = useRef(false)

  const formatCreatedAt = (iso: string) => {
    try {
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return ''
      const localeMap: Record<UiLocale, string> = { vi: 'vi-VN', en: 'en-GB', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR' }
      return d.toLocaleDateString(localeMap[uiLocale] ?? 'vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      })
    } catch {
      return ''
    }
  }

  const tr = (vi: string, en: string, zh: string, ja: string, ko: string) => {
    if (uiLocale === 'en') return en
    if (uiLocale === 'zh') return zh
    if (uiLocale === 'ja') return ja
    if (uiLocale === 'ko') return ko
    return vi
  }

  const creditsWord = tr('credits', 'credits', '积分', 'クレジット', '크레딧')
  const freeWord = tr('miễn phí', 'free', '免费', '無料', '무료')
  const creditLabel = (n: number) => ` (${formatCurriculumCredits(n)} ${creditsWord})`
  const questionQuotePhrase = (requested: number, curriculumCreated: number) => {
    const quote = quoteWorksheetQuestionBatch({
      requested,
      curriculumCreated,
      hasCurriculum: Boolean(curriculumId),
      allowFree: !(createMode === 'topic' || textbookSetId === 'khac'),
    })
    if (quote.paid <= 0) return freeWord
    if (quote.free <= 0) return `${formatCurriculumCredits(quote.credits)} ${creditsWord}`
    return `${quote.free} ${freeWord} + ${formatCurriculumCredits(quote.credits)} ${creditsWord}`
  }
  const stepKindLabel = (kind: WsStepKind) =>
    kind === 'quiz'
      ? tr('trắc nghiệm', 'quiz', '选择题', 'クイズ', '퀴즈')
      : tr('tự luận', 'essay', '主观题', '記述式', '서술형')
  const stepDiffLabel = (kind: WsStepKind, difficulty: string) => {
    if (kind === 'quiz') {
      if (difficulty === 'easy') return tr('Dễ', 'Easy', '简单', '易', '쉬움')
      if (difficulty === 'hard') return tr('Khó', 'Hard', '困难', '難', '어려움')
      return tr('Trung bình', 'Medium', '中等', '中', '보통')
    }
    if (difficulty === 'nhan-biet') return tr('Nhận biết', 'Recall', '识记', '知識', '인지')
    if (difficulty === 'van-dung-thap') return tr('Vận dụng thấp', 'Apply (low)', '应用（低）', '応用（低）', '적용(하)')
    if (difficulty === 'van-dung-cao') return tr('Vận dụng cao', 'Apply (high)', '应用（高）', '応用（高）', '적용(상)')
    if (difficulty === 'thuc-te') return tr('Thực tế', 'Real-world', '实际', '実践', '실전')
    return tr('Thông hiểu', 'Understand', '理解', '理解', '이해')
  }
  const insufficientCreditDescription = (data: { error?: string; required?: number; balance?: number }) => {
    if (typeof data.required === 'number') {
      const required = formatCurriculumCredits(data.required)
      const balance = formatCurriculumCredits(Number(data.balance) || 0)
      return tr(
        `Cần ${required} credits. Số dư ${balance}.`,
        `Needs ${required} credits. Balance ${balance}.`,
        `需要 ${required} 积分。余额 ${balance}。`,
        `${required} クレジットが必要です。残高 ${balance}。`,
        `${required} 크레딧이 필요합니다. 잔액 ${balance}.`
      )
    }
    return data.error
  }
  const curriculumTourSteps = [
      {
        key: 'info',
        title: tr('Thông tin giáo trình', 'Curriculum info', '课程信息', 'カリキュラム情報', '교육과정 정보'),
        description: tr(
          'Đây là khu nhập thông tin chính để AI tạo giáo trình.',
          'This is the main form area for AI curriculum generation.',
          '这是 AI 创建课程的主信息区。',
          'ここはAIカリキュラム作成の主要入力エリアです。',
          'AI 교육과정 생성을 위한 메인 입력 영역입니다.'
        ),
        ref: curriculumInfoCardRef,
      },
      {
        key: 'mode',
        title: tr('Cách tạo', 'Create mode', '创建方式', '作成方法', '생성 방식'),
        description: tr(
          'Chọn theo SGK hoặc theo chủ đề. Với SGK, bạn cần gửi ảnh trang sách.',
          'Choose textbook mode or topic mode. Textbook mode requires page images.',
          '可选教材模式或主题模式。教材模式需上传书页图片。',
          '教科書モード/主題モードを選択。教科書モードはページ画像が必要です。',
          '교과서 모드 또는 주제 모드를 선택합니다. 교과서 모드는 페이지 이미지가 필요합니다.'
        ),
        ref: curriculumCreateModeRef,
      },
      {
        key: 'upload',
        title: tr('Gửi ảnh bài học', 'Upload lesson image', '上传课程图片', '授業画像アップロード', '수업 이미지 업로드'),
        description: tr(
          'Ô này nhận cả Ctrl+V ảnh và dán link ảnh trực tiếp. Có thể chọn nhiều ảnh hoặc chụp camera.',
          'This field supports both Ctrl+V image and direct image URL paste. You can also choose multiple images or use camera.',
          '此处支持 Ctrl+V 图片与直接粘贴图片链接，也可多选图片或使用相机。',
          'この欄は Ctrl+V 画像貼り付けと画像URL貼り付けの両方に対応。複数選択やカメラ撮影も可能です。',
          '이 영역은 Ctrl+V 이미지와 이미지 URL 붙여넣기를 모두 지원하며, 다중 선택/카메라도 가능합니다.'
        ),
        ref: curriculumLessonImageRef,
      },
      {
        key: 'actions',
        title: tr('Nút tạo/mở giáo trình', 'Create/Open actions', '创建/打开操作', '作成/開く操作', '생성/열기 동작'),
        description: tr(
          'Nếu bài đã có sẵn thì bấm mở. Nếu không khớp, gửi ảnh rồi bấm tạo lại (ghi đè) hoặc tạo mới.',
          'Open existing if lesson matches. Otherwise upload images, then recreate (overwrite) or create new.',
          '若课次匹配可直接打开；不匹配则上传图片后重建（覆盖）或新建。',
          '一致する場合は既存を開き、不一致なら画像アップロード後に再作成（上書き）または新規作成。',
          '일치하면 기존 열기, 불일치하면 이미지 업로드 후 다시 만들기(덮어쓰기) 또는 새로 만들기를 사용하세요.'
        ),
        ref: curriculumActionButtonsRef,
      },
    ]

  const currentCurriculumTourStep = curriculumTourSteps[curriculumHelpTourStep] ?? null

  const startCurriculumHelpTour = () => {
    setFeatureSection('create')
    setStep('INPUT')
    setCreateMode('textbook')
    setCurriculumHelpTourStep(0)
    setCurriculumHelpTourOpen(true)
  }

  useEffect(() => {
    if (!curriculumHelpTourOpen) return
    const target = curriculumTourSteps[curriculumHelpTourStep]?.ref?.current
    if (!target) return
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [curriculumHelpTourOpen, curriculumHelpTourStep])

  type CurriculumDailyQuota = {
    usedToday: number
    limit: number
    remaining: number
    usageDate: string
  }

  type CurriculumAnalyzeSlidesClientData = {
    slides?: unknown
    fromCache?: boolean
    creditsCharged?: boolean
    chargeReason?: string
    chargeError?: string
    dailyQuota?: CurriculumDailyQuota
    error?: string
    balance?: number
    required?: number
  }

  const [dailyAiQuota, setDailyAiQuota] = useState<CurriculumDailyQuota | null>(null)
  /** Ba bộ SGK dùng 2 bài miễn phí/ngày. Chủ đề và sách khác NXB luôn hiện 1 credit khi chưa khớp cache. */
  const chargesLikeTopic = createMode === 'topic' || (createMode === 'textbook' && textbookSetId === 'khac')
  const createLessonCreditSuffix = chargesLikeTopic
    ? curriculumExists === true
      ? ''
      : creditLabel(CURRICULUM_UI_CREDITS.createOrFromImage)
    : dailyAiQuota != null && dailyAiQuota.remaining <= 0
      ? creditLabel(CURRICULUM_UI_CREDITS.createOrFromImage)
      : ''

  const refreshDailyAiQuota = useCallback(async () => {
    try {
      const res = await fetch('/api/account/curriculum-ai-quota', { cache: 'no-store', credentials: 'include' })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data?.dailyQuota) {
        setDailyAiQuota(data.dailyQuota as CurriculumDailyQuota)
      }
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    void refreshDailyAiQuota()
  }, [refreshDailyAiQuota])

  const toastFromImageInsufficientCredits = (data: CurriculumAnalyzeSlidesClientData) => {
    const bal = typeof data.balance === 'number' ? data.balance : null
    const req = typeof data.required === 'number' ? data.required : null
    toast({
      title: tr('Không đủ credit', 'Insufficient credits', '积分不足', 'クレジット不足', '크레딧 부족'),
      description:
        bal !== null && req !== null
          ? tr(
              `Cần ${formatCurriculumCredits(req)} credit để tạo giáo trình từ ảnh (gồm slide khi có); số dư hiện tại ${formatCurriculumCredits(bal)}.`,
              `You need ${formatCurriculumCredits(req)} credits to create curriculum from images (slides included when available); your balance is ${formatCurriculumCredits(bal)}.`,
              `从图片创建课程（含幻灯片，如有）需要 ${formatCurriculumCredits(req)} 积分；当前余额 ${formatCurriculumCredits(bal)}。`,
              `画像からカリキュラム作成（スライド含む・ある場合）に ${formatCurriculumCredits(req)} クレジットが必要です。残高は ${formatCurriculumCredits(bal)} です。`,
              `이미지로 교육과정 생성(슬라이드 포함·있는 경우)에 ${formatCurriculumCredits(req)} 크레딧이 필요합니다. 잔액 ${formatCurriculumCredits(bal)}.`
            )
          : tr(
              'Vui lòng nạp thêm credit để tạo giáo trình từ ảnh.',
              'Please top up credits to create curriculum from images.',
              '请充值积分以从图片创建课程。',
              '画像からカリキュラムを作るにはクレジットを追加してください。',
              '이미지로 교육과정을 만들려면 크레딧을 충전해 주세요.'
            ),
      variant: 'destructive',
    })
  }

  const applyAnalyzeSlidesCreditSideEffects = (data: CurriculumAnalyzeSlidesClientData) => {
    if (data.dailyQuota) setDailyAiQuota(data.dailyQuota)
    if ((data.creditsCharged || data.dailyQuota) && typeof window !== 'undefined') {
      void refreshDailyAiQuota()
    }
    if (data.creditsCharged && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('credits-updated'))
    }
    if (data.chargeError) {
      toast({
        title: tr('Slide đã tạo', 'Slides created', '幻灯片已生成', 'スライドを作成しました', '슬라이드 생성됨'),
        description: tr(
          'Hệ thống có thể chưa cập nhật số dư — vui lòng kiểm tra mục credit hoặc làm mới trang.',
          'Your balance may not have updated — refresh the page or check your credit balance.',
          '余额可能尚未更新——请刷新页面或查看积分。',
          '残高がまだ反映されていない場合があります。ページを更新するか残高を確認してください。',
          '잔액이 아직 반영되지 않았을 수 있습니다. 페이지를 새로 고치거나 잔액을 확인해 주세요.'
        ),
        variant: 'default',
        duration: 5000,
      })
    }
  }

  const examSessionCreatedAtTpl = useMemo(
    () => getDictionary(uiLocale as WebLocale).classes.examSessionCreatedAt,
    [uiLocale]
  )
  const tcClasses = useMemo(() => getDictionary(uiLocale as WebLocale).classes, [uiLocale])
  const examPageCopy = useMemo(() => getDictionary(uiLocale as WebLocale).createExamPage, [uiLocale])

  const displayTopic = topic.trim() || (lessonNumber ? `Bài ${lessonNumber}` : tr('Chủ đề', 'Topic', '主题', '主題', '주제'))

  const loadCreatedExamItems = async () => {
    setExamListLoading(true)
    try {
      const res = await fetch('/api/exam-session/mine?only=exam', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setCreatedExamItems([])
        return
      }
      setCreatedExamItems(Array.isArray(data?.items) ? data.items : [])
    } catch {
      setCreatedExamItems([])
    } finally {
      setExamListLoading(false)
    }
  }

  const loadCreatedHomeworkItems = async () => {
    setHomeworkListLoading(true)
    try {
      const res = await fetch('/api/exam-session/mine?only=homework', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setCreatedHomeworkItems([])
        return
      }
      setCreatedHomeworkItems(Array.isArray(data?.items) ? data.items : [])
    } catch {
      setCreatedHomeworkItems([])
    } finally {
      setHomeworkListLoading(false)
    }
  }

  const runDeleteCreatedExam = async (code: string) => {
    setExamDeletingCode(code)
    try {
      const res = await fetch('/api/exam-session/mine', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: String(data?.error ?? res.statusText),
          variant: 'destructive',
        })
        return
      }
      toast({
        title: tr('Đã xóa', 'Deleted', '已删除', '削除完了', '삭제됨'),
        description: tr('Đã xóa bài thi.', 'Exam deleted.', '测验已删除。', 'テストを削除しました。', '시험을 삭제했습니다.'),
      })
      setCreatedExamDeleteTarget(null)
      setCreatedExamDeleteConfirmInput('')
      void loadCreatedExamItems()
    } catch (e) {
      toast({
        title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
        description: e instanceof Error ? e.message : String(e),
        variant: 'destructive',
      })
    } finally {
      setExamDeletingCode(null)
    }
  }

  const handleOpenExamPreview = async (
    exam: { code: string; title: string; examUrl: string },
    forHomework?: boolean
  ) => {
    const examUrl = await phoneOpenableUrl(exam.examUrl)
    setExamPreview({
      code: exam.code,
      title: exam.title,
      examUrl,
      qrDataUrl: null,
      loadingQr: true,
      forHomework: Boolean(forHomework),
    })
    try {
      const qr = await QRCode.toDataURL(examUrl, { width: 220, margin: 2 })
      setExamPreview({
        code: exam.code,
        title: exam.title,
        examUrl,
        qrDataUrl: qr,
        loadingQr: false,
        forHomework: Boolean(forHomework),
      })
    } catch {
      setExamPreview((prev) => (prev ? { ...prev, loadingQr: false } : prev))
    }
  }

  useEffect(() => {
    const syncLocale = () => setUiLocale(getWebLocaleFromCookie())
    syncLocale()
    const timer = window.setInterval(syncLocale, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (featureSection !== 'exam') return
    void loadCreatedExamItems()
  }, [featureSection])

  useEffect(() => {
    if (featureSection !== 'homework') return
    void loadCreatedHomeworkItems()
  }, [featureSection])

  const handleDeleteCreatedHomework = async (code: string) => {
    const ok = typeof window !== 'undefined'
      ? window.confirm(
          tr(
            'Xóa bài tập về nhà này? Hành động này không thể hoàn tác.',
            'Delete this homework? This action cannot be undone.',
            '确定删除该家庭作业吗？此操作不可撤销。',
            'この宿題を削除しますか？この操作は取り消せません。',
            '이 숙제를 삭제할까요? 이 작업은 되돌릴 수 없습니다.'
          )
        )
      : true
    if (!ok) return
    setHomeworkDeletingCode(code)
    try {
      const res = await fetch('/api/exam-session/mine', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: String(data?.error ?? res.statusText),
          variant: 'destructive',
        })
        return
      }
      toast({
        title: tr('Đã xóa', 'Deleted', '已删除', '削除完了', '삭제됨'),
        description: tr('Đã xóa bài tập về nhà.', 'Homework deleted.', '已删除家庭作业。', '宿題を削除しました。', '숙제를 삭제했습니다.'),
      })
      void loadCreatedHomeworkItems()
    } catch (e) {
      toast({
        title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
        description: e instanceof Error ? e.message : String(e),
        variant: 'destructive',
      })
    } finally {
      setHomeworkDeletingCode(null)
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const previousRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    const timeoutId = window.setTimeout(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    }, 0)
    return () => {
      window.clearTimeout(timeoutId)
      window.history.scrollRestoration = previousRestoration
    }
  }, [])

  useEffect(() => {
    if (step === 'GENERATING' || step === 'RESULT') {
      if (skipNextResultScrollRef.current) {
        skipNextResultScrollRef.current = false
        return
      }
      pageHeaderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [step])

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (curriculumId) {
      localStorage.setItem(LAST_OPENED_CURRICULUM_KEY, curriculumId)
      return
    }
    localStorage.removeItem(LAST_OPENED_CURRICULUM_KEY)
  }, [curriculumId])

  // Poll refetch worksheet sau khi verify-background chạy – để hiện tag [Đã verify]
  useEffect(() => {
    if (!worksheetId || worksheetVerifyPollUntil <= Date.now()) return
    const deadline = worksheetVerifyPollUntil
    let intervalId: ReturnType<typeof setInterval> | null = null
    const doFetch = async () => {
      if (Date.now() >= deadline) {
        setWorksheetVerifyPollUntil(0)
        if (intervalId) clearInterval(intervalId)
        return
      }
      try {
        const res = await fetch(`/api/worksheet/${encodeURIComponent(worksheetId)}`)
        const data = await res.json().catch(() => ({}))
        if (data?.content_markdown) {
          setWorksheetMarkdown(data.content_markdown)
          setCurriculumWorksheets((prev) =>
            prev.some((w) => w.id === worksheetId)
              ? prev.map((w) => (w.id === worksheetId ? { ...w, content_markdown: '' } : w))
              : prev
          )
        }
      } catch {}
    }
    const timeoutId = setTimeout(() => {
      void doFetch()
      intervalId = setInterval(doFetch, 5000)
    }, 2000)
    return () => {
      clearTimeout(timeoutId)
      if (intervalId) clearInterval(intervalId)
    }
  }, [worksheetId, worksheetVerifyPollUntil])

  useEffect(() => {
    if (!wsStepByStepExpanded || !curriculumId) {
      setWsStepByStepCounts(null)
      return
    }
    fetch(`/api/worksheet-question-counts?curriculumId=${encodeURIComponent(curriculumId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.quiz && data.essay) setWsStepByStepCounts({ quiz: data.quiz, essay: data.essay })
        else setWsStepByStepCounts(null)
      })
      .catch(() => setWsStepByStepCounts(null))
  }, [wsStepByStepExpanded, curriculumId])

  useEffect(() => {
    const ac = new AbortController()
    const query = curriculumId ? `?curriculumId=${encodeURIComponent(curriculumId)}` : ''
    fetch(`/api/worksheet-ai-quote${query}`, { signal: ac.signal })
      .then((r) => r.json())
      .then((data) => {
        if (!data?.ok) return
        setWsAiQuota({
          quizCurriculumCreated: Number(data.quizCurriculumCreated) || 0,
          essayCurriculumCreated: Number(data.essayCurriculumCreated) || 0,
          quizUserWaivedToday: Number(data.quizUserWaivedToday) || 0,
          essayUserWaivedToday: Number(data.essayUserWaivedToday) || 0,
          sgkCurriculumExtracts: Number(data.sgkCurriculumExtracts) || 0,
          sgkUserWaivedToday: Number(data.sgkUserWaivedToday) || 0,
        })
      })
      .catch(() => {})
    return () => ac.abort()
  }, [curriculumId, wsAiQuotaNonce])

  useEffect(() => {
    if (wsStepByStepLoading) return
    const quizTotal: Record<string, number> = { easy: 0, medium: 0, hard: 0 }
    const essayTotal: Record<string, number> = { 'nhan-biet': 0, 'thong-hieu': 0, 'van-dung-thap': 0, 'van-dung-cao': 0, 'thuc-te': 0 }
    for (const d of WS_QUIZ_DIFFS) quizTotal[d] = (wsStepByStepCounts?.quiz?.[d] ?? 0) + (wsStepByStepSessionCounts.quiz?.[d] ?? 0)
    for (const d of WS_ESSAY_BLOOMS) essayTotal[d] = (wsStepByStepCounts?.essay?.[d] ?? 0) + (wsStepByStepSessionCounts.essay?.[d] ?? 0)
    setWsStepRows((prev) => {
      const taken = (kind: WsStepKind, difficulty: string, exceptId: string) =>
        prev.some((row) => row.id !== exceptId && row.kind === kind && row.difficulty === difficulty)
      let changed = false
      const next = prev.map((row) => {
        const diffs = wsStepDiffs(row.kind)
        const totals = row.kind === 'quiz' ? quizTotal : essayTotal
        const cap = wsStepCap(row.kind)
        let difficulty = row.difficulty
        const blocked = !diffs.includes(difficulty) || taken(row.kind, difficulty, row.id) || (totals[difficulty] ?? 0) >= cap
        if (blocked) {
          const alt = diffs.find((d) => !taken(row.kind, d, row.id) && (totals[d] ?? 0) < cap)
          if (alt) difficulty = alt
        }
        const slots = Math.max(0, cap - (totals[difficulty] ?? 0))
        const max = Math.min(wsStepBatchMax(row.kind), slots)
        const count = Math.max(0, Math.min(row.count, max))
        if (count !== row.count || difficulty !== row.difficulty) {
          changed = true
          return { ...row, count, difficulty }
        }
        return row
      })
      return changed ? next : prev
    })
  }, [wsStepByStepCounts, wsStepByStepSessionCounts, wsStepByStepLoading])

  useEffect(() => {
    if (!showBrowse) return
    setBrowseLoading(true)
    listCurricula({
      subjectId: browseSubjectFilter || undefined,
      gradeLevelId: browseGradeFilter || undefined,
      limit: 200,
    })
      .then((curRes) => {
        if (curRes && 'items' in curRes) setCurriculaList(curRes.items ?? [])
        else setCurriculaList([])
      })
      .catch(() => setCurriculaList([]))
      .finally(() => setBrowseLoading(false))
  }, [showBrowse, browseSubjectFilter, browseGradeFilter])

  useEffect(() => {
    const clearMatch = () => {
      setCurriculumExists(null)
      setExistingCurriculumId(null)
      setExistingCurriculumTopic(null)
      setSimilarTopicCurricula([])
      setCheckLoading(false)
    }
    if (createMode !== 'textbook' && createMode !== 'topic') {
      clearMatch()
      return
    }
    if (!subjectId || !gradeLevelId || numLessons == null) {
      clearMatch()
      return
    }
    if (createMode === 'topic' && (!topic.trim() || topic.trim().length < 2)) {
      clearMatch()
      return
    }
    const parsedLesson = parseCurriculumLessonNumber(lessonNumber)
    if (createMode === 'textbook' && (parsedLesson == null || !textbookSetId)) {
      clearMatch()
      return
    }
    if (createMode === 'textbook' && textbookSetId === 'khac' && !isValidBookIsbn(bookIsbn)) {
      setCurriculumExists(false)
      setExistingCurriculumId(null)
      setExistingCurriculumTopic(null)
      setCheckLoading(false)
      return
    }
    let cancelled = false
    setCheckLoading(true)
    checkCurriculumExists({
      createMode,
      topic: createMode === 'topic' ? topic.trim() : undefined,
      subjectId,
      gradeLevelId,
      textbookSetId: createMode === 'topic' ? 'khac' : textbookSetId,
      textbookVolume: textbookVolume.trim() || undefined,
      bookIsbn: textbookSetId === 'khac' ? bookIsbn.trim() : undefined,
      lessonNumber: createMode === 'topic' ? undefined : parsedLesson ?? undefined,
      numLessons,
      lessonDurationMinutes,
      lessonTypeId,
    })
      .then((res) => {
        if (cancelled) return
        if (res && 'exists' in res && res.exists) {
          setCurriculumExists(true)
          setExistingCurriculumId(res.curriculumId ?? null)
          setExistingCurriculumTopic(res.topic ?? null)
        } else {
          setCurriculumExists(false)
          setExistingCurriculumId(null)
          setExistingCurriculumTopic(null)
        }
        if (res && 'similarItems' in res && Array.isArray(res.similarItems)) {
          setSimilarTopicCurricula(res.similarItems as Array<{ id: string; topic: string; score: number }>)
        } else {
          setSimilarTopicCurricula([])
        }
      })
      .catch(() => {
        if (!cancelled) {
          // Không khóa nút tạo nếu check tồn tại lỗi mạng/tạm thời.
          setCurriculumExists(false)
          setExistingCurriculumId(null)
          setExistingCurriculumTopic(null)
          setSimilarTopicCurricula([])
        }
      })
      .finally(() => {
        if (!cancelled) setCheckLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [createMode, topic, subjectId, gradeLevelId, textbookSetId, textbookVolume, bookIsbn, lessonNumber, numLessons, lessonDurationMinutes, lessonTypeId])

  const handleSubmitFromImage = async (opts?: { forceOverwrite?: boolean }) => {
    const forceOverwrite = !!opts?.forceOverwrite
    const parsedLesson = parseCurriculumLessonNumber(lessonNumber)
    if (parsedLesson == null || lessonImages.length === 0) return
    if (numLessons == null || !subjectId || !gradeLevelId || !textbookSetId) return
    if (textbookSetId === 'khac' && !isValidBookIsbn(bookIsbn)) {
      toast({
        title: tr('Thiếu thông tin', 'Missing information', '缺少信息', '情報不足', '정보 누락'),
        description: tr(
          'Vui lòng gửi ảnh mã ISBN/barcode trên sách để hệ thống đọc tự động (Gemini).',
          'Please upload a photo of the book ISBN/barcode so the system can read it automatically (Gemini).',
          '请上传教材上的 ISBN/条码照片，由系统自动识别（Gemini）。',
          '書籍のISBN/バーコードの写真をアップロードし、システムが自動読み取り（Gemini）してください。',
          '교재의 ISBN/바코드 사진을 업로드하면 시스템이 자동 인식(Gemini)합니다.'
        ),
        variant: 'destructive',
      })
      return
    }
    setStep('GENERATING')
    setTeachLaunchPhase('creating')
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    try {
      const fd = new FormData()
      for (const img of lessonImages) fd.append('images', img)
      fd.append('subjectId', subjectId)
      fd.append('gradeLevelId', gradeLevelId)
      fd.append('textbookSetId', textbookSetId)
      fd.append('lessonNumber', lessonNumber)
      fd.append('numLessons', curriculumCountField(numLessons))
      fd.append('lessonDurationMinutes', curriculumCountField(lessonDurationMinutes))
      if (textbookVolume.trim()) fd.append('textbookVolume', textbookVolume.trim())
      if (textbookSetId === 'khac' && bookIsbn.trim()) fd.append('bookIsbn', bookIsbn.trim())
      if (forceOverwrite && existingCurriculumId) {
        fd.append('overwriteCurriculumId', existingCurriculumId)
      }
      const res = await fetch('/api/curriculum-from-image', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        cancelTeachLaunch()
        setStep('INPUT')
        if (res.status === 402) {
          toastFromImageInsufficientCredits(data as CurriculumAnalyzeSlidesClientData)
          return
        }
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: data?.error || res.statusText, variant: 'destructive' })
        return
      }
      applyAnalyzeSlidesCreditSideEffects(data as CurriculumAnalyzeSlidesClientData)
      const {
        curriculumMarkdown: md,
        lessonOutline,
        topic: t,
        lessonNumber: extractedNum,
        lessonTitle: extractedTitle,
      } = data
      if (!md) {
        cancelTeachLaunch()
        setStep('INPUT')
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('AI không trả về nội dung.', 'AI did not return content.', 'AI未返回内容。', 'AIがコンテンツを返しませんでした。', 'AI가 내용을 반환하지 않았습니다.'), variant: 'destructive' })
        return
      }
      const fromAi = parseCurriculumLessonNumber(
        typeof extractedNum === 'number' || typeof extractedNum === 'string' ? extractedNum : String(extractedNum ?? '')
      )
      const entered = parseCurriculumLessonNumber(lessonNumber.trim())
      const extractedLessonLabel = fromAi != null ? formatCurriculumLessonNoDisplay(fromAi) : null
      const enteredLabel = entered != null ? formatCurriculumLessonNoDisplay(entered) : null
      if (fromAi != null && entered != null && fromAi !== entered) {
        cancelTeachLaunch()
        setStep('INPUT')
        const mismatchMessage = tr(
          `Ảnh là Bài ${extractedLessonLabel} nhưng bạn nhập Bài ${enteredLabel}. Vui lòng sửa lại số bài đã nhập hoặc upload ảnh đúng với số bài đã nhập.`,
          `Image shows lesson ${extractedLessonLabel} but you entered lesson ${enteredLabel}. Please correct the entered lesson number or upload the correct image for your entered lesson number.`,
          `图片显示第 ${extractedLessonLabel} 课，但您输入的是第 ${enteredLabel} 课。请修改输入课号或上传与输入课号一致的图片。`,
          `画像は${extractedLessonLabel}課ですが、入力は${enteredLabel}課です。入力した課番号を修正するか、入力番号に合う画像をアップロードしてください。`,
          `이미지는 ${extractedLessonLabel}차시인데 입력은 ${enteredLabel}차시입니다. 입력한 차시 번호를 수정하거나 입력 번호와 일치하는 이미지를 업로드해 주세요.`
        )
        setLessonImages([])
        if (lessonImageInputRef.current) lessonImageInputRef.current.value = ''
        window.alert(mismatchMessage)
        return
      }
      const finalNumeric = fromAi ?? entered ?? parsedLesson
      if (finalNumeric == null) {
        cancelTeachLaunch()
        setStep('INPUT')
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Số bài không hợp lệ.', 'Invalid lesson number.', '课号无效。', '課番号が無効です。', '차시 번호가 올바르지 않습니다.'), variant: 'destructive' })
        return
      }
      const finalLessonNum = formatCurriculumLessonNoDisplay(finalNumeric)
      const finalTopic = t || extractedTitle || `Bài ${finalLessonNum}`

      let overwriteCurriculumId: string | null = null
      const checkByExtracted = await checkCurriculumExists({
        createMode: 'textbook',
        subjectId,
        gradeLevelId,
        textbookSetId,
        textbookVolume: textbookVolume.trim() || undefined,
        bookIsbn: textbookSetId === 'khac' ? bookIsbn.trim() : undefined,
        lessonNumber: finalNumeric,
        numLessons,
        lessonDurationMinutes,
        lessonTypeId,
      })
      const existingIdByExtracted =
        checkByExtracted && 'exists' in checkByExtracted && checkByExtracted.exists
          ? (checkByExtracted.curriculumId ?? null)
          : null
      const existingTopicByExtracted =
        checkByExtracted && 'exists' in checkByExtracted && checkByExtracted.exists
          ? (checkByExtracted.topic ?? null)
          : null
      const existingMarkdownByExtracted =
        checkByExtracted && 'exists' in checkByExtracted && checkByExtracted.exists
          ? (checkByExtracted.curriculumMarkdown ?? '')
          : ''

      if (forceOverwrite && existingIdByExtracted) {
        const normalizeForCompare = (s: string) =>
          String(s || '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim()
        if (normalizeForCompare(existingMarkdownByExtracted) === normalizeForCompare(md)) {
          const sameOk = confirm(
            tr(
              'Nội dung mới gần như trùng bản hiện tại. Bạn vẫn muốn ghi đè không?',
              'New content is almost identical to current version. Do you still want to overwrite?',
              '新内容与当前版本几乎一致。仍要覆盖吗？',
              '新しい内容は現行版とほぼ同一です。上書きしますか？',
              '새 내용이 현재 버전과 거의 동일합니다. 그래도 덮어쓸까요?'
            )
          )
          if (!sameOk) {
            cancelTeachLaunch()
            setStep('INPUT')
            return
          }
        }
        const ok = confirm(
          tr(
            'Tạo lại sẽ xóa worksheet/slide/lịch sử chỉnh sửa cũ của giáo trình này trước khi lưu bản mới. Tiếp tục?',
            'Recreate will delete old worksheets/slides/edit history of this curriculum before saving new content. Continue?',
            '重新创建会先删除该课程旧的练习/幻灯片/编辑历史，再保存新内容。继续吗？',
            '再作成すると、このカリキュラムの旧ワークシート/スライド/編集履歴を削除してから新規保存します。続行しますか？',
            '다시 만들기를 진행하면 기존 워크시트/슬라이드/편집 기록을 삭제한 뒤 새 내용으로 저장합니다. 계속할까요?'
          )
        )
        if (!ok) {
          cancelTeachLaunch()
          setStep('INPUT')
          return
        }
        const clearRes = await clearCurriculumDerivedData(existingIdByExtracted)
        if (clearRes?.error) {
          cancelTeachLaunch()
          setStep('INPUT')
          toast({ title: tr('Xóa dữ liệu cũ thất bại', 'Failed to clear old data', '清除旧数据失败', '旧データ削除に失敗', '기존 데이터 삭제 실패'), description: clearRes.error, variant: 'destructive' })
          return
        }
        overwriteCurriculumId = existingIdByExtracted
      }

      setCurriculumMarkdown(md)
      setTopic(finalTopic)
      const saveFd = new FormData()
      saveFd.append('curriculumMarkdown', md)
      saveFd.append('bodyPolicy', 'original-knowledge')
      saveFd.append('topic', finalTopic)
      if (overwriteCurriculumId) saveFd.append('curriculumId', overwriteCurriculumId)
      saveFd.append('subjectId', subjectId)
      saveFd.append('gradeLevelId', gradeLevelId)
      saveFd.append('textbookSetId', textbookSetId)
      saveFd.append('textbookVolume', textbookVolume.trim())
      saveFd.append('lessonNumber', finalLessonNum)
      saveFd.append('lessonTypeId', lessonTypeId)
      saveFd.append('numLessons', curriculumCountField(numLessons))
      saveFd.append('lessonDurationMinutes', curriculumCountField(lessonDurationMinutes))
      saveFd.append('goals', goals)
      saveFd.append('bookIsbn', textbookSetId === 'khac' ? bookIsbn.trim() : '')
      if (Array.isArray(lessonOutline) && lessonOutline.length > 0) {
        saveFd.append('lessonOutlineJson', JSON.stringify({ lessons: lessonOutline }))
      }
      const saveRes = await saveCurriculum(appendCurriculumBuyerSource(saveFd))
      if (saveRes?.success && saveRes.curriculumId) {
        setCurriculumId(saveRes.curriculumId)
        if (!overwriteCurriculumId) {
          await launchFirstLessonRef.current(saveRes.curriculumId)
        } else {
          cancelTeachLaunch()
        }
        setStep('RESULT')
        if (overwriteCurriculumId) setLastOverwriteAt(new Date().toISOString())
        toast({
          title: tr('Thành công!', 'Success!', '成功！', '成功', '성공!'),
          description: overwriteCurriculumId
            ? tr('Đã tạo lại và ghi đè giáo trình cũ theo dữ liệu từ ảnh.', 'Recreated and overwritten existing curriculum using image data.', '已根据图片数据重建并覆盖旧课程。', '画像データに基づき既存カリキュラムを再作成・上書きしました。', '이미지 데이터를 기준으로 기존 교육과정을 다시 만들고 덮어썼습니다.')
            : existingIdByExtracted
              ? tr(`Đã tạo mới theo Bài ${finalLessonNum}. Nếu muốn dùng bản có sẵn "${existingTopicByExtracted ?? ''}" hãy bấm Mở giáo trình có sẵn.`, `Created a new curriculum for lesson ${finalLessonNum}. To use existing "${existingTopicByExtracted ?? ''}", open existing curriculum.`, `已按第 ${finalLessonNum} 课新建。若要使用已有课程“${existingTopicByExtracted ?? ''}”，请点击“打开已有课程”。`, `${finalLessonNum}課として新規作成しました。既存「${existingTopicByExtracted ?? ''}」を使う場合は既存を開いてください。`, `${finalLessonNum}차시 기준으로 새로 생성했습니다. 기존 "${existingTopicByExtracted ?? ''}"를 사용하려면 기존 교육과정을 여세요.`)
              : tr('Giáo trình và giáo án đã tạo từ ảnh.', 'Curriculum and slides created from image.', '已从图片创建课程和教案。', '画像からカリキュラムとスライドを作成しました。', '이미지에서 교육과정과 슬라이드 생성됨.'),
          duration: 3800,
        })
        await saveTextbookLessonFromImage({ subjectId, gradeLevelId, textbookSetId, lessonNumber: finalNumeric, lessonTitle: finalTopic })
        // Không tạo slide ở bước tạo giáo trình.
        // Slide sẽ được tạo theo từng tiết khi giáo viên chọn tiết để mở.
        setCurriculumSlides(null)
      } else {
        cancelTeachLaunch()
        setCurriculumId(null)
        setStep('RESULT')
        toast({ title: tr('Giáo trình đã tạo', 'Curriculum created', '课程已创建', 'カリキュラム作成', '교육과정 생성'), description: saveRes?.error || tr('Chưa lưu vào kho.', 'Not saved to library.', '未保存到库。', 'ライブラリに未保存。', '라이브러리에 미저장.'), variant: 'default' })
      }
    } catch (e) {
      cancelTeachLaunch()
      setStep('INPUT')
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: e instanceof Error ? e.message : String(e), variant: 'destructive' })
    }
  }

  const listMissingCreateFields = useCallback((includeImages: boolean): CurriculumCreateFieldKey[] => {
    const missing: CurriculumCreateFieldKey[] = []
    if (createMode !== 'textbook' && createMode !== 'topic') missing.push('mode')
    if (createMode === 'topic' && topic.trim().length < 2) missing.push('topic')
    if (!subjectId) missing.push('subject')
    if (!gradeLevelId) missing.push('grade')
    if (createMode === 'textbook' && !textbookSetId) missing.push('textbook')
    if (createMode === 'textbook' && textbookSetId === 'khac' && !isValidBookIsbn(bookIsbn)) missing.push('isbn')
    if (createMode === 'textbook' && parseCurriculumLessonNumber(lessonNumber) == null) missing.push('lessonNumber')
    if (numLessons == null || numLessons < 1 || numLessons > 10) missing.push('numLessons')
    if (includeImages && createMode === 'textbook' && lessonImages.length === 0) missing.push('images')
    return missing
  }, [bookIsbn, createMode, gradeLevelId, lessonImages.length, lessonNumber, numLessons, subjectId, textbookSetId, topic])

  const remindMissingCreateFields = useCallback((keys: CurriculumCreateFieldKey[]) => {
    if (keys.length === 0) return
    toast({
      title: tr('Thiếu thông tin', 'Missing information', '缺少信息', '情報不足', '정보 누락'),
      description: tr(
        `Vui lòng chọn hoặc điền: ${joinCurriculumCreateFieldLabels(keys, 0)}.`,
        `Please choose or fill in: ${joinCurriculumCreateFieldLabels(keys, 1)}.`,
        `请选择或填写：${joinCurriculumCreateFieldLabels(keys, 2)}。`,
        `選択または入力してください：${joinCurriculumCreateFieldLabels(keys, 3)}。`,
        `선택하거나 입력해 주세요: ${joinCurriculumCreateFieldLabels(keys, 4)}.`
      ),
      variant: 'destructive',
    })
    curriculumInfoCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [toast, tr])

  const shownCreateFieldErrors = createFieldErrors.filter((key) => listMissingCreateFields(true).includes(key))
  const createFieldErrorClass = (key: CurriculumCreateFieldKey) =>
    shownCreateFieldErrors.includes(key) ? 'border-red-500 ring-1 ring-red-400' : ''

  const handleSubmit = async () => {
    const missing = listMissingCreateFields(true)
    if (missing.length > 0) {
      setCreateFieldErrors(missing)
      remindMissingCreateFields(missing)
      return
    }
    if (!createMode || numLessons == null || !subjectId || !gradeLevelId) return
    if (createMode === 'topic') {
      setStep('GENERATING')
      setTeachLaunchPhase('creating')
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const formData = new FormData()
      formData.append('createMode', 'topic')
      formData.append('subjectId', subjectId)
      formData.append('gradeLevelId', gradeLevelId)
      formData.append('textbookSetId', 'khac')
      formData.append('textbookVolume', '')
      formData.append('topic', topic.trim())
      formData.append('lessonTypeId', lessonTypeId)
      formData.append('numLessons', curriculumCountField(numLessons))
      formData.append('lessonDurationMinutes', curriculumCountField(lessonDurationMinutes))
      formData.append('goals', goals.trim())
      formData.append('bookIsbn', '')
      const result = await createCurriculum(appendCurriculumBuyerSource(formData))
      if (!result.success && result.code === 'INSUFFICIENT_CREDITS') {
        cancelTeachLaunch()
        setStep('INPUT')
        toast({
          title: tr('Không đủ credits', 'Not enough credits', '积分不足', 'クレジット不足', '크레딧 부족'),
          description: insufficientCreditDescription(result),
          variant: 'destructive',
          duration: 5000,
        })
        return
      }
      if (result.error && !result.success) {
        cancelTeachLaunch()
        setStep('INPUT')
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: result.error, variant: 'destructive', duration: 5000 })
        return
      }
      if (result.success && result.curriculumMarkdown) {
        setCurriculumMarkdown(result.curriculumMarkdown)
        setCurriculumId(result.curriculumId ?? null)
        setCurriculumSlides(null)
        if (result.curriculumId) {
          await launchFirstLessonRef.current(result.curriculumId)
        } else {
          cancelTeachLaunch()
        }
        setStep('RESULT')
        if (result.creditsCharged && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('credits-updated'))
        }
        const createdDescription = result.matched
          ? tr(
              'Đã mở giáo trình có sẵn. Không trừ credit.',
              'Opened the saved curriculum. No credit charged.',
              '已打开已有课程。未扣积分。',
              '保存済みの教材を開きました。クレジットは引きません。',
              '저장된 교육과정을 열었습니다. 크레딧은 차감되지 않습니다.',
            )
          : result.creditsCharged
            ? tr(
                `Giáo trình đã được tạo. Đã trừ ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit.`,
                `Curriculum created. Charged ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit.`,
                `课程已创建。已扣 ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} 积分。`,
                `教材を作成しました。${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} クレジットを引きました。`,
                `교육과정을 만들었습니다. ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} 크레딧을 차감했습니다.`,
              )
            : tr('Giáo trình đã được tạo.', 'Curriculum created.', '课程已创建并保存。', 'カリキュラムを作成しました。', '교육과정 생성됨.')
        toast({ title: tr('Thành công!', 'Success!', '成功！', '成功', '성공!'), description: createdDescription, duration: 3000 })
        if (result.chargeError) {
          toast({
            title: tr('Chưa trừ được credit', 'Credit was not charged', '未能扣积分', 'クレジットを引けませんでした', '크레딧을 차감하지 못했습니다'),
            description: result.code === 'INSUFFICIENT_CREDITS'
              ? insufficientCreditDescription(result)
              : tr(
                  'Giáo trình đã lưu. Hãy kiểm tra số dư credit.',
                  'The curriculum was saved. Please check your credit balance.',
                  '课程已保存。请查看积分余额。',
                  '教材は保存済みです。クレジット残高を確認してください。',
                  '교육과정은 저장되었습니다. 크레딧 잔액을 확인해 주세요.',
                ),
            variant: 'destructive',
            duration: 5000,
          })
        }
      }
      return
    }

    if (createMode === 'textbook') {
      await handleSubmitFromImage()
    }
  }

  const handleOverwriteFromExisting = async () => {
    if (!existingCurriculumId) return
    const missing = listMissingCreateFields(true)
    if (missing.length > 0) {
      setCreateFieldErrors(missing)
      remindMissingCreateFields(missing)
      return
    }
    setOverwriteFromExistingLoading(true)
    try {
      await handleSubmitFromImage({ forceOverwrite: true })
    } finally {
      setOverwriteFromExistingLoading(false)
    }
  }

  const handleOpenExistingCurriculum = async () => {
    const missing = listMissingCreateFields(false)
    if (missing.length > 0) {
      setCreateFieldErrors(missing)
      remindMissingCreateFields(missing)
      return
    }
    if (numLessons == null) return
    setTeachLaunchPhase('slides')
    setOpenExistingLoading(true)
    try {
      let targetId = existingCurriculumId
      if (!targetId) {
        const openParsed = parseCurriculumLessonNumber(lessonNumber)
        if (openParsed == null) {
          cancelTeachLaunch()
          toast({
            title: tr('Thiếu thông tin', 'Missing information', '缺少信息', '情報不足', '정보 누락'),
            description: tr('Vui lòng nhập bài số hợp lệ để mở giáo trình có sẵn.', 'Please enter a valid lesson number to open existing curriculum.', '请输入有效课号后再打开已有课程。', '既存カリキュラムを開くには有効な課番号を入力してください。', '기존 교육과정을 열려면 올바른 차시 번호를 입력해 주세요.'),
            variant: 'destructive',
          })
          return
        }
        const found = await checkCurriculumExists({
          createMode: 'textbook',
          subjectId,
          gradeLevelId,
          textbookSetId,
          textbookVolume: textbookVolume.trim() || undefined,
          bookIsbn: textbookSetId === 'khac' ? bookIsbn.trim() : undefined,
          lessonNumber: openParsed,
          numLessons,
          lessonDurationMinutes,
          lessonTypeId,
        })
        if (found && 'exists' in found && found.exists && found.curriculumId) {
          targetId = found.curriculumId
          setExistingCurriculumId(found.curriculumId)
          setExistingCurriculumTopic(found.topic ?? null)
        }
      }
      if (!targetId) {
        cancelTeachLaunch()
        toast({
          title: tr('Không tìm thấy', 'Not found', '未找到', '見つかりません', '찾을 수 없음'),
          description: tr('Chưa tìm thấy giáo trình có sẵn phù hợp.', 'No matching existing curriculum found.', '未找到匹配的已有课程。', '一致する既存カリキュラムが見つかりません。', '일치하는 기존 교육과정을 찾지 못했습니다.'),
          variant: 'destructive',
        })
        return
      }
      await handleLoadCurriculum(targetId)
      await launchFirstLessonRef.current(targetId)
      requestAnimationFrame(() => {
        pageHeaderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    } catch (error) {
      cancelTeachLaunch()
      toast({
        title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      })
    } finally {
      setOpenExistingLoading(false)
    }
  }

  const handleRemoveLessonImage = (index: number) => {
    setLessonImages((prev) => {
      const next = prev.filter((_, i) => i !== index)
      if (next.length <= 0 && lessonImageInputRef.current) lessonImageInputRef.current.value = ''
      return next
    })
  }

  const handleClearLessonImages = () => {
    setLessonImages([])
    setLessonImageUrl('')
    if (lessonImageInputRef.current) lessonImageInputRef.current.value = ''
    if (lessonCameraInputRef.current) lessonCameraInputRef.current.value = ''
  }

  const addLessonImages = (incoming: File[]) => {
    const validIncoming = incoming.filter((f) => f && f.size > 0)
    if (validIncoming.length <= 0) return
    const existingKeys = new Set(lessonImages.map((f) => `${f.name}_${f.size}_${f.lastModified}`))
    const dedupIncoming: File[] = []
    for (const file of validIncoming) {
      const key = `${file.name}_${file.size}_${file.lastModified}`
      if (existingKeys.has(key)) continue
      existingKeys.add(key)
      dedupIncoming.push(file)
    }
    if (dedupIncoming.length <= 0) return
    const merged = [...lessonImages, ...dedupIncoming]
    const capped = merged.slice(0, MAX_CURRICULUM_LESSON_IMAGES)
    setLessonImages(capped)
    if (merged.length > capped.length) {
      toast({
        title: tr('Đã đạt giới hạn ảnh', 'Image limit reached', '已达到图片上限', '画像上限に達しました', '이미지 한도 도달'),
        description: tr(
          `Tối đa ${MAX_CURRICULUM_LESSON_IMAGES} ảnh cho mỗi lần tạo giáo trình.`,
          `Maximum ${MAX_CURRICULUM_LESSON_IMAGES} images per curriculum generation.`,
          `每次创建课程最多 ${MAX_CURRICULUM_LESSON_IMAGES} 张图片。`,
          `1回のカリキュラム作成で最大 ${MAX_CURRICULUM_LESSON_IMAGES} 枚です。`,
          `한 번의 생성에서 최대 ${MAX_CURRICULUM_LESSON_IMAGES}장까지 가능합니다.`
        ),
      })
    }
  }

  const appendLessonImageFromUrl = async (rawUrl: string) => {
    const urlText = rawUrl.trim()
    if (!urlText) return
    let parsed: URL
    try {
      parsed = new URL(urlText)
    } catch {
      toast({
        title: tr('Link ảnh chưa hợp lệ', 'Invalid image link', '图片链接无效', '画像リンクが無効です', '이미지 링크가 유효하지 않습니다'),
        description: tr(
          'Vui lòng nhập link bắt đầu bằng http:// hoặc https://',
          'Please provide a link starting with http:// or https://',
          '请输入以 http:// 或 https:// 开头的链接',
          'http:// または https:// で始まるリンクを入力してください',
          'http:// 또는 https:// 로 시작하는 링크를 입력해 주세요'
        ),
        variant: 'destructive',
      })
      return
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      toast({
        title: tr('Link ảnh chưa hợp lệ', 'Invalid image link', '图片链接无效', '画像リンクが無効です', '이미지 링크가 유효하지 않습니다'),
        description: tr(
          'Chỉ hỗ trợ link http/https.',
          'Only http/https links are supported.',
          '仅支持 http/https 链接。',
          'http/https リンクのみ対応しています。',
          'http/https 링크만 지원합니다.'
        ),
        variant: 'destructive',
      })
      return
    }

    setLessonImageUrlLoading(true)
    try {
      const res = await fetch(parsed.toString())
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const blob = await res.blob()
      if (!blob.type || !blob.type.startsWith('image/')) {
        toast({
          title: tr('Link không phải ảnh', 'Link is not an image', '链接不是图片', 'リンクは画像ではありません', '링크가 이미지가 아닙니다'),
          description: tr(
            'Vui lòng dán link ảnh trực tiếp (.png, .jpg, .webp...).',
            'Please use a direct image URL (.png, .jpg, .webp...).',
            '请使用直接图片链接（.png、.jpg、.webp...）。',
            '直接画像URL（.png、.jpg、.webp...）を使用してください。',
            '직접 이미지 URL(.png, .jpg, .webp...)을 사용해 주세요.'
          ),
          variant: 'destructive',
        })
        return
      }
      const pathName = parsed.pathname.split('/').filter(Boolean).pop() || ''
      const fallbackExt = blob.type.split('/')[1]?.split(';')[0] || 'png'
      const fileName = pathName || `lesson-image-${Date.now()}.${fallbackExt}`
      const file = new File([blob], fileName, { type: blob.type, lastModified: Date.now() })
      addLessonImages([file])
      setLessonImageUrl('')
      toast({
        title: tr('Đã thêm ảnh từ link', 'Image added from link', '已从链接添加图片', 'リンク画像を追加しました', '링크 이미지 추가 완료'),
      })
    } catch (e) {
      toast({
        title: tr('Không tải được ảnh từ link', 'Could not load image from URL', '无法从链接加载图片', 'リンク画像を読み込めません', '링크에서 이미지를 불러오지 못했습니다'),
        description: tr(
          'Link có thể chặn CORS hoặc không cho truy cập trực tiếp. Hãy thử link ảnh trực tiếp khác hoặc dùng nút chọn ảnh.',
          'The URL may block CORS or direct access. Try another direct image URL or upload from device.',
          '该链接可能阻止跨域或直链访问。请尝试其他直链图片，或改用本地上传。',
          'URLがCORSまたは直アクセスを制限している可能性があります。別の直リンク画像か、端末アップロードをお試しください。',
          'URL이 CORS/직접 접근을 막고 있을 수 있습니다. 다른 직접 이미지 링크를 사용하거나 기기 업로드를 이용해 주세요.'
        ),
        variant: 'destructive',
      })
      console.warn('[tao-giao-trinh] append image from url failed', e)
    } finally {
      setLessonImageUrlLoading(false)
    }
  }

  const handlePasteLessonSmartInput = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = Array.from(e.clipboardData?.items ?? [])
    const imageFiles = items
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f))
    if (imageFiles.length > 0) {
      e.preventDefault()
      setLessonImageUrl('')
      addLessonImages(imageFiles)
      toast({
        title: tr('Đã dán ảnh', 'Image pasted', '已粘贴图片', '画像を貼り付けました', '이미지 붙여넣기 완료'),
        description: tr(
          `Đã thêm ${imageFiles.length} ảnh từ clipboard.`,
          `Added ${imageFiles.length} image(s) from clipboard.`,
          `已从剪贴板添加 ${imageFiles.length} 张图片。`,
          `クリップボードから ${imageFiles.length} 枚の画像を追加しました。`,
          `클립보드에서 이미지 ${imageFiles.length}장을 추가했습니다.`
        ),
      })
      return
    }
    const pastedText = e.clipboardData?.getData('text')?.trim() ?? ''
    if (/^https?:\/\//i.test(pastedText)) {
      e.preventDefault()
      setLessonImageUrl(pastedText)
      void appendLessonImageFromUrl(pastedText)
    }
  }

  const handleSubmitLessonImageUrl = (opts?: { silentIfNotUrl?: boolean }) => {
    const urlText = lessonImageUrl.trim()
    if (!urlText || lessonImageUrlLoading) return
    if (!/^https?:\/\//i.test(urlText)) {
      if (opts?.silentIfNotUrl) return
    }
    void appendLessonImageFromUrl(urlText)
  }

  const HelpHint = ({ title, description }: { title: string; description: string }) => (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-violet-300 text-violet-700 hover:bg-violet-100"
          aria-label={title}
          title={title}
        >
          <CircleHelp className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-w-xs">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-700">{description}</p>
      </PopoverContent>
    </Popover>
  )

  const scanIsbnFromImageFile = async (file: File | null | undefined) => {
    if (!file || file.size <= 0) return
    const maxBytes = 8 * 1024 * 1024
    if (file.size > maxBytes) {
      toast({
        title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
        description: tr(
          'Ảnh ISBN quá lớn (tối đa 8MB).',
          'ISBN image too large (max 8MB).',
          'ISBN 图片过大（最大 8MB）。',
          'ISBN画像が大きすぎます（最大8MB）。',
          'ISBN 이미지가 너무 큽니다(최대 8MB).'
        ),
        variant: 'destructive',
      })
      return
    }
    setIsbnScanLoading(true)
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch('/api/textbook-isbn-from-image', { method: 'POST', body: fd })
      const data = (await res.json().catch(() => ({}))) as { error?: string; isbn?: string }
      if (!res.ok) {
        toast({
          title: tr('Không đọc được ISBN', 'Could not read ISBN', '无法读取 ISBN', 'ISBNを読み取れません', 'ISBN을 읽을 수 없음'),
          description:
            data?.error ||
            tr(
              'Thử ảnh khác (mã vạch hoặc dòng ISBN rõ nét).',
              'Try another photo (clear barcode or ISBN line).',
              '请换一张清晰的条码或 ISBN 行照片。',
              '別の写真を試してください（バーコードまたはISBN行がはっきり）。',
              '다른 사진을 시도해 주세요(바코드 또는 ISBN 줄이 선명하게).'
            ),
          variant: 'destructive',
        })
        return
      }
      if (typeof data.isbn === 'string' && data.isbn && isValidBookIsbn(data.isbn)) {
        setBookIsbn(data.isbn)
        toast({
          title: tr('Đã nhận diện ISBN', 'ISBN recognized', '已识别 ISBN', 'ISBNを認識しました', 'ISBN 인식됨'),
          description: data.isbn,
          duration: 2800,
        })
      } else {
        toast({
          title: tr('Không đọc được ISBN', 'Could not read ISBN', '无法读取 ISBN', 'ISBNを読み取れません', 'ISBN을 읽을 수 없음'),
          description: tr(
            'Thử ảnh khác (mã vạch hoặc dòng ISBN rõ nét).',
            'Try another photo (clear barcode or ISBN line).',
            '请换一张清晰的条码或 ISBN 行照片。',
            '別の写真を試してください（バーコードまたはISBN行がはっきり）。',
            '다른 사진을 시도해 주세요(바코드 또는 ISBN 줄이 선명하게).'
          ),
          variant: 'destructive',
        })
      }
    } catch (e) {
      toast({
        title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
        description: e instanceof Error ? e.message : String(e),
        variant: 'destructive',
      })
    } finally {
      setIsbnScanLoading(false)
      if (isbnImageInputRef.current) isbnImageInputRef.current.value = ''
      if (isbnCameraInputRef.current) isbnCameraInputRef.current.value = ''
    }
  }

  const resetWorksheetEditState = () => {
    setWorksheetEditBlockIndex(null)
    setWorksheetEditBlockContent('')
    setWorksheetEditSaving(false)
  }

  const cancelTeachLaunch = () => {
    const opened = teachWindowRef.current
    teachWindowRef.current = null
    if (opened && !opened.closed) {
      try { opened.close() } catch { /* ignore */ }
    }
    setTeachLaunchPhase('off')
  }

  const handleCopy = () => {
    if (curriculumId) trackCurriculumSectionOpen({ curriculumId, sectionKey: 'curriculum_export' })
    navigator.clipboard.writeText(curriculumMarkdown)
    toast({ title: tr('Đã sao chép', 'Copied', '已复制', 'コピーしました', '복사됨'), duration: 2000 })
  }

  const handleDownload = () => {
    if (curriculumId) trackCurriculumSectionOpen({ curriculumId, sectionKey: 'curriculum_export' })
    const blob = new Blob([curriculumMarkdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `giao-trinh-${displayTopic.slice(0, 30).replace(/\s+/g, '-')}.md`
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: tr('Đã tải xuống', 'Downloaded', '已下载', 'ダウンロードしました', '다운로드됨'), duration: 2000 })
  }

  const openGiaoVienWindow = useCallback(
    (
      slidesToUse: AISlideData[] | null,
      mode: SlideVersionChoice | null = null,
      curriculumInfographicSend?: SlideInfographic | undefined,
      lessonMarkdownOverride?: string | null,
      lessonInfographicOverride?: SlideInfographic | undefined,
      existingWindow?: Window | null
    ) => {
      if (!versionChooseArmedRef.current) {
        versionChooseArmedRef.current = true
        if (!slideVersionChoiceRef.current) {
          const next = mode === 'original' || mode === 'shared' || mode === 'personal' ? mode : 'shared'
          chooseSlideVersion(next)
        }
      }
      const slides =
        slidesToUse && slidesToUse.length > 0
          ? slidesToUse.map((s) => ({
              title: s.title,
              blocks: s.blocks ?? [],
              teacherNotes: (s as { teacherNotes?: string }).teacherNotes ?? '',
              imageUrl: s.imageUrl,
              visualEmbed: s.visualEmbed,
              visualLayout: s.visualLayout,
              visualCells: s.visualCells,
              visualInput1: (s as { visualInput1?: string }).visualInput1,
              visualInput2: (s as { visualInput2?: string }).visualInput2,
              visualInput3: (s as { visualInput3?: string }).visualInput3,
              visualInput4: (s as { visualInput4?: string }).visualInput4,
              assistantImage: (s as { assistantImage?: SlideInfographic }).assistantImage?.imageUrl
                ? (s as { assistantImage?: SlideInfographic }).assistantImage
                : undefined,
            }))
          : []
      if (!slides || slides.length <= 0) {
        toast({
          title: tr('Chưa có slide theo tiết', 'No lesson slides yet', '尚无课时幻灯片', '授業スライドがまだありません', '차시 슬라이드가 아직 없습니다'),
          description: tr(
            'Vui lòng chọn tiết để tạo/mở slide của riêng tiết đó.',
            'Please choose a lesson to create/open slides for that lesson only.',
            '请选择课时，仅生成/打开该课时幻灯片。',
            '授業を選択して、その授業のスライドのみ作成/表示してください。',
            '차시를 선택해 해당 차시 슬라이드만 생성/열어 주세요.'
          ),
          variant: 'destructive',
        })
        return
      }
      activeOpenedSlidesRef.current = slides
      activeOpenedLessonMarkdownRef.current = typeof lessonMarkdownOverride === 'string' && lessonMarkdownOverride.trim()
        ? lessonMarkdownOverride.trim()
        : curriculumMarkdown
      activeOpenedLessonInfographicRef.current = lessonInfographicOverride
      const resolvedInfographic =
        curriculumInfographicSend ??
        (mode === 'personal'
          ? (infographicPersonal ?? infographicShared ?? infographicOriginal)
          : mode === 'original'
            ? (infographicOriginal ?? infographicShared ?? infographicPersonal)
            : mode === 'shared'
              ? (infographicShared ?? infographicOriginal ?? infographicPersonal)
              : infographicShared ?? infographicOriginal ?? infographicPersonal)
      const gvParams = new URLSearchParams()
      if (curriculumId) gvParams.set('curriculumId', curriculumId)
      if (selectedLessonNoRef.current && selectedLessonNoRef.current >= 1) {
        gvParams.set('lesson', String(selectedLessonNoRef.current))
      }
      gvParams.set('t', String(Date.now()))
      const w = existingWindow && !existingWindow.closed
        ? existingWindow
        : openDetachedTeacherSlideWindow(`/giao-trinh/giao-vien?${gvParams.toString()}`)
      teacherSlideWindowRef.current = w
      if (w) {
        const send = () => {
          try {
            if (!w.closed) {
              w.postMessage(
                {
                  type: 'curriculum-data',
                  content: activeOpenedLessonMarkdownRef.current ?? curriculumMarkdown,
                  fullCurriculumMarkdown: curriculumMarkdown,
                  lessonNo: selectedLessonNoRef.current ?? null,
                  lessonInfographic: activeOpenedLessonInfographicRef.current ?? null,
                  topic: displayTopic,
                  currentIndex: 0,
                  curriculumId: curriculumId ?? null,
                  topicMode: createMode === 'topic' || textbookSetId === 'khac',
                  subjectId,
                  gradeLevelId,
                  slideMode: mode === 'personal' ? 'personal' : mode === 'shared' ? 'shared' : mode === 'original' ? 'original' : null,
                  personalViewSubMode: 'current',
                  hasOriginalSlides: hasOriginalOrSharedVersion,
                  slides: activeOpenedSlidesRef.current ?? slides,
                  teacherTimerSeconds: 0,
                  teacherTimerRunning: false,
                  ...(resolvedInfographic ? { curriculumInfographic: resolvedInfographic } : {}),
                },
                window.location.origin
              )
            }
          } catch {
            /* ignore */
          }
        }
        setTimeout(send, 200)
        setTimeout(send, 700)
        setTimeout(send, 1600)
        setTimeout(send, 3200)
      }
    },
    [curriculumMarkdown, displayTopic, curriculumId, subjectId, gradeLevelId, hasOriginalOrSharedVersion, infographicShared, infographicOriginal, infographicPersonal, toast, tr, createMode, textbookSetId, chooseSlideVersion]
  )

  const launchFirstLesson = useCallback(async (id: string) => {
    setTeachLaunchPhase('slides')
    selectedLessonNoRef.current = 1
    versionChooseArmedRef.current = true
    chooseSlideVersion('shared')
    try {
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LAST_OPENED_CURRICULUM_KEY, id)
        } catch {
          /* ignore */
        }
        const existingPopup = teachWindowRef.current
        teachWindowRef.current = null
        if (existingPopup && !existingPopup.closed) {
          try { existingPopup.close() } catch { /* ignore */ }
        }
        toast({
          title: tr('Đang mở Slide Tiết 1…', 'Opening Lesson 1 slides…', '正在打开第 1 课时幻灯片…', '第1時のスライドを開いています…', '1차시 슬라이드를 여는 중…'),
          description: tr(
            'Đưa bạn thẳng vào giao diện trình chiếu trực quan có hình ảnh học liệu.',
            'Taking you straight to the visual slide presentation.',
            '正在直接进入图文课件界面。',
            'ビジュアルスライド画面へ移動します。',
            '시각 슬라이드 화면으로 바로 이동합니다.'
          ),
          duration: 3000,
        })
        const urlParams = new URLSearchParams(window.location.search)
        const classIdFromUrl = urlParams.get('classId')?.trim() || ''
        const subjectFromUrl = urlParams.get('subject')?.trim() || ''
        if (window.self !== window.top) {
          window.parent.postMessage(
            {
              type: 'studio-open-curriculum',
              curriculumId: id,
              lessonNo: 1,
              classId: classIdFromUrl || undefined,
              subject: subjectFromUrl || undefined,
            },
            window.location.origin
          )
          return
        }
        const nextParams = new URLSearchParams()
        nextParams.set('openCurriculum', id)
        nextParams.set('lesson', '1')
        if (classIdFromUrl) nextParams.set('classId', classIdFromUrl)
        if (subjectFromUrl) nextParams.set('subject', subjectFromUrl)
        window.location.assign(`/giao-trinh?${nextParams.toString()}`)
      }
    } catch (error) {
      setTeachLaunchPhase('blocked')
      toast({
        title: tr('Chưa mở được tiết 1', 'Could not open lesson 1', '未能打开第 1 课时', '第1時を開けません', '1차시를 열지 못했습니다'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      })
    }
  }, [toast, tr, chooseSlideVersion])
  launchFirstLessonRef.current = launchFirstLesson

  const beginTeachOpen = useCallback((open: () => void): number => {
    const lessonNo = selectedLessonNoRef.current
    const grade = normalizeGradeLevelId(gradeLevelId)
    if (!curriculumId || !subjectId || !lessonNo || !grade) {
      open()
      return teachDialogRef.current.generation
    }
    pendingTeachOpenRef.current = open
    teachOpenOnceRef.current = false
    setTeachClasses([])
    setTeachClassLoading(true)
    const generation = applyTeachDialog({ type: 'start' }).generation
    void listClassesForTeaching(subjectId, grade)
      .then((rows) => {
        if (teachOpenOnceRef.current) return
        if (teachDialogRef.current.generation !== generation) return
        if (rows.length === 0) {
          const prev = teachDialogRef.current
          const after = applyTeachDialog({ type: 'empty-or-failed', generation })
          if (after === prev) return
          teachOpenOnceRef.current = true
          pendingTeachOpenRef.current = null
          setTeachClassLoading(false)
          open()
          return
        }
        const prev = teachDialogRef.current
        const after = applyTeachDialog({ type: 'classes-ready', generation })
        if (after === prev) return
        const preferred = typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('classId')?.trim() ?? ''
          : ''
        const sorted = preferred
          ? [...rows.filter((row) => row.classId === preferred), ...rows.filter((row) => row.classId !== preferred)]
          : rows
        setTeachClasses(sorted)
        setTeachClassLoading(false)
      })
      .catch(() => {
        if (teachOpenOnceRef.current) return
        if (teachDialogRef.current.generation !== generation) return
        const prev = teachDialogRef.current
        const after = applyTeachDialog({ type: 'empty-or-failed', generation })
        if (after === prev) return
        teachOpenOnceRef.current = true
        pendingTeachOpenRef.current = null
        setTeachClassLoading(false)
        open()
      })
    return generation
  }, [applyTeachDialog, curriculumId, subjectId, gradeLevelId])

  const finishTeachOpen = useCallback((classId: string | null) => {
    if (teachOpenOnceRef.current) return
    teachOpenOnceRef.current = true
    const open = pendingTeachOpenRef.current
    pendingTeachOpenRef.current = null
    setTeachClassLoading(false)
    applyTeachDialog({ type: 'dismiss', generation: teachDialogRef.current.generation })
    const lessonNo = selectedLessonNoRef.current
    if (classId && curriculumId && subjectId && lessonNo) {
      void attachLessonToClass({
        classId,
        subjectId,
        curriculumId,
        lessonNo,
      }).then((res) => {
        if (!res.ok) return
        toast({
          description: tr(
            'Đã gắn tiết vào lớp. Học sinh mở lại để ôn.',
            'Lesson attached to the class. Students can review it.',
            '课时已挂到班级。学生可以打开复习。',
            '授業をクラスに付けました。生徒は復習できます。',
            '차시를 수업에 붙였습니다. 학생이 복습할 수 있습니다.'
          ),
        })
      })
    }
    open?.()
  }, [applyTeachDialog, curriculumId, subjectId, toast, tr])

  const clearSlideVersionCaches = useCallback(() => {
    // Giải phóng các mảng version lớn khi không còn cần cho popup chọn phiên bản.
    setSharedSlides(null)
    setOriginalSlides(null)
    setPersonalSlides(null)
  }, [])

  const clearLessonTransientCaches = useCallback(() => {
    pendingLessonOpenRef.current = null
    setLessonGroups([])
  }, [])

  const cancelScheduledLessonTrim = useCallback(() => {
    if (typeof window === 'undefined') return
    if (lessonTrimTimeoutRef.current != null) {
      window.clearTimeout(lessonTrimTimeoutRef.current)
      lessonTrimTimeoutRef.current = null
    }
    if (lessonTrimIdleRef.current != null) {
      const w = window as Window & { cancelIdleCallback?: (id: number) => void }
      if (typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(lessonTrimIdleRef.current)
      }
      lessonTrimIdleRef.current = null
    }
  }, [])

  const scheduleLessonIdleTrim = useCallback(() => {
    if (typeof window === 'undefined') return
    cancelScheduledLessonTrim()
    lessonTrimTimeoutRef.current = window.setTimeout(() => {
      lessonTrimTimeoutRef.current = null
      const runTrim = () => {
        clearLessonTransientCaches()
        clearSlideVersionCaches()
      }
      const w = window as Window & { requestIdleCallback?: (cb: IdleRequestCallback) => number }
      if (typeof w.requestIdleCallback === 'function') {
        lessonTrimIdleRef.current = w.requestIdleCallback(() => {
          lessonTrimIdleRef.current = null
          runTrim()
        })
      } else {
        runTrim()
      }
    }, 1200)
  }, [cancelScheduledLessonTrim, clearLessonTransientCaches, clearSlideVersionCaches])

  useEffect(() => {
    return () => {
      cancelScheduledLessonTrim()
    }
  }, [cancelScheduledLessonTrim])

  const handleLessonSelectOpenChange = useCallback((open: boolean) => {
    setLessonSelectOpen(open)
    if (!open) {
      setLessonPreparingGroupId(null)
      setLessonPreparingLessonNo(null)
      clearLessonTransientCaches()
      clearSlideVersionCaches()
    }
  }, [clearLessonTransientCaches, clearSlideVersionCaches])

  const handleLessonChoose = useCallback(async (groupId: string) => {
    if (lessonPreparingGroupId) return
    const pending = pendingLessonOpenRef.current
    if (!pending) {
      handleLessonSelectOpenChange(false)
      return
    }
    const group = lessonGroups.find((g) => g.id === groupId)
    if (!group || group.indices.length === 0) {
      handleLessonSelectOpenChange(false)
      return
    }
    selectedLessonNoRef.current = group.lessonNo
    if (pending.curriculumId) {
      const curriculumForLesson = pending.curriculumId
      const lessonNo = group.lessonNo
      lessonPreparePromiseRef.current = ensureCurriculumLessonSlidesPreparedAction(curriculumForLesson, lessonNo)
        .then((res) => res ?? null)
        .catch(() => ({ error: 'Không chuẩn bị được slide tiết.' }))
      void Promise.all([
        getCurriculumLessonMetaAction(curriculumForLesson, 'shared'),
        getCurriculumLessonMetaAction(curriculumForLesson, 'personal'),
      ]).then(([sharedMeta, personalMeta]) => {
        setHasOriginalOrSharedVersion(true)
        if (sharedMeta?.success) setInfographicShared(sharedMeta.curriculumInfographic)
        if (personalMeta?.success) setInfographicPersonal(personalMeta.curriculumInfographic)
      })
      setLessonSelectOpen(false)
      // Đóng popup chọn tiết trước, rồi mở chọn lớp ở tick kế tiếp
      // để Radix không nuốt dialog. Chọn lớp xong thì mở bản dùng chung.
      window.setTimeout(() => {
        beginTeachOpen(() => {
          openSharedLessonRef.current()
        })
      }, 0)
      return
    }
    setLessonPreparingGroupId(groupId)
    setLessonPreparingLessonNo(group.lessonNo)
    if (!pending.slides || pending.slides.length === 0) {
        handleLessonSelectOpenChange(false)
      return
    }
    try {
      const selectedSlides = group.indices
        .map((idx) => pending.slides?.[idx] ?? null)
        .filter((s): s is AISlideData => !!s)
      setAiSlides(selectedSlides.length > 0 ? selectedSlides : null)
      openGiaoVienWindow(selectedSlides, pending.mode, pending.infographic)
      setLessonSelectOpen(false)
      scheduleLessonIdleTrim()
    } finally {
      setLessonPreparingGroupId(null)
      setLessonPreparingLessonNo(null)
    }
  }, [lessonGroups, openGiaoVienWindow, handleLessonSelectOpenChange, lessonPreparingGroupId, scheduleLessonIdleTrim, beginTeachOpen, toast, tr])

  const refreshPersonalSlides = useCallback(async () => {
    if (!curriculumId) return
    const res = await getCurriculumLessonMetaAction(curriculumId, 'personal')
    if (res?.success && ((res.totalSlides ?? 0) > 0 || (res.lessonCount ?? 0) > 0)) {
      setInfographicPersonal(res.curriculumInfographic)
      return
    }
    setInfographicPersonal(undefined)
  }, [curriculumId])

  useEffect(() => {
    const handler = async (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      if (e.data?.type === 'refresh-personal-after-reset') {
        void refreshPersonalSlides()
        return
      }
      if (e.data?.type === 'curriculum-lesson-reviewed') {
        const lesson = typeof e.data.lessonMarkdown === 'string' ? e.data.lessonMarkdown : ''
        const full = typeof e.data.fullCurriculumMarkdown === 'string' ? e.data.fullCurriculumMarkdown : ''
        if (full.trim()) setCurriculumMarkdown(full)
        else if (lesson.trim()) setCurriculumMarkdown(lesson)
        if (lesson.trim()) activeOpenedLessonMarkdownRef.current = lesson
        return
      }
      if (e.data?.type !== 'request-curriculum') return
      const target = e.source as Window | null
      if (!target) return
      const slidesToUse = activeOpenedSlidesRef.current ?? aiSlides ?? curriculumSlides ?? null
      const contentForTeacher = activeOpenedLessonMarkdownRef.current ?? curriculumMarkdown
      const versionChoice = slideVersionChoiceRef.current
      const slides =
        curriculumId && versionChoice === null
          ? []
          :
        slidesToUse && slidesToUse.length > 0
          ? slidesToUse.map((s) => ({
              title: s.title,
              blocks: s.blocks ?? [],
              teacherNotes: (s as { teacherNotes?: string }).teacherNotes ?? '',
              imageUrl: s.imageUrl,
              visualEmbed: s.visualEmbed,
              visualLayout: s.visualLayout,
              visualCells: s.visualCells,
              visualInput1: (s as { visualInput1?: string }).visualInput1,
              visualInput2: (s as { visualInput2?: string }).visualInput2,
              visualInput3: (s as { visualInput3?: string }).visualInput3,
              visualInput4: (s as { visualInput4?: string }).visualInput4,
              assistantImage: (s as { assistantImage?: SlideInfographic }).assistantImage?.imageUrl
                ? (s as { assistantImage?: SlideInfographic }).assistantImage
                : undefined,
            }))
          : []
      const requestInfographic =
        versionChoice === 'personal'
          ? (infographicPersonal ?? infographicShared ?? infographicOriginal)
          : versionChoice === 'original'
            ? (infographicOriginal ?? infographicShared ?? infographicPersonal)
            : versionChoice === 'shared'
              ? (infographicShared ?? infographicOriginal ?? infographicPersonal)
              : infographicShared ?? infographicOriginal ?? infographicPersonal
      try {
        target.postMessage(
          {
            type: 'curriculum-data',
            content: contentForTeacher,
            fullCurriculumMarkdown: curriculumMarkdown,
            lessonNo: selectedLessonNoRef.current ?? null,
            lessonInfographic: activeOpenedLessonInfographicRef.current ?? null,
            topic: displayTopic,
            currentIndex: 0,
            curriculumId: curriculumId ?? null,
            topicMode: createMode === 'topic' || textbookSetId === 'khac',
            subjectId,
            gradeLevelId,
            slideMode: versionChoice ?? null,
            personalViewSubMode: 'current',
            hasOriginalSlides: hasOriginalOrSharedVersion,
            slides,
            teacherTimerSeconds: 0,
            teacherTimerRunning: false,
            ...(requestInfographic ? { curriculumInfographic: requestInfographic } : {}),
          },
          window.location.origin
        )
      } catch {
        /* ignore */
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [curriculumMarkdown, displayTopic, curriculumId, subjectId, gradeLevelId, aiSlides, curriculumSlides, hasOriginalOrSharedVersion, refreshPersonalSlides, infographicShared, infographicOriginal, infographicPersonal, createMode, textbookSetId])

  const handleOpenSlides = async () => {
    if (!curriculumMarkdown.trim()) return
    if (openSlidesInFlightRef.current) return
    if (curriculumId) trackCurriculumSectionOpen({ curriculumId, sectionKey: 'slide_studio' })
    openSlidesInFlightRef.current = true
    activeOpenedLessonMarkdownRef.current = null
    selectedLessonNoRef.current = null
    versionChooseArmedRef.current = false
    chooseSlideVersion(null)
    setSlideAnalysisLoading(true)
    try {
      if (curriculumId) {
        const [sharedMeta, originalMeta, personalMeta] = await Promise.all([
          getCurriculumLessonMetaAction(curriculumId, 'shared'),
          getCurriculumLessonMetaAction(curriculumId, 'original'),
          getCurriculumLessonMetaAction(curriculumId, 'personal'),
        ])
        const hasShared = !!(sharedMeta && 'success' in sharedMeta && sharedMeta.success && ((sharedMeta.totalSlides ?? 0) > 0 || (sharedMeta.lessonCount ?? 0) > 0))
        const hasOriginal = !!(originalMeta && 'success' in originalMeta && originalMeta.success && ((originalMeta.totalSlides ?? 0) > 0 || (originalMeta.lessonCount ?? 0) > 0))
        const hasPersonal = !!(personalMeta && 'success' in personalMeta && personalMeta.success && ((personalMeta.totalSlides ?? 0) > 0 || (personalMeta.lessonCount ?? 0) > 0))
        setHasOriginalOrSharedVersion(hasShared || hasOriginal)
        setInfographicShared(hasShared ? sharedMeta.curriculumInfographic : undefined)
        setInfographicOriginal(hasOriginal ? originalMeta.curriculumInfographic : undefined)
        setInfographicPersonal(hasPersonal ? personalMeta.curriculumInfographic : undefined)
        const sharedGroups = hasShared ? lessonChunksToGroups(sharedMeta.lessons) : []
        const originalGroups = hasOriginal ? lessonChunksToGroups(originalMeta.lessons) : []
        const personalGroups = hasPersonal ? lessonChunksToGroups(personalMeta.lessons) : []
        const groups = sharedGroups.length > 0
          ? sharedGroups
          : originalGroups.length > 0
            ? originalGroups
            : personalGroups.length > 0
              ? personalGroups
              : []
        if (groups.length > 0) {
          pendingLessonOpenRef.current = {
            slides: null,
            mode: null,
            curriculumId,
          }
          setLessonGroups(groups)
          setLessonSelectOpen(true)
          return
        }
        toast({
          title: tr(
            'Chưa có dữ liệu tiết để mở',
            'Lesson data is not ready yet',
            '尚未准备好课时数据',
            '授業データがまだ準備できていません',
            '차시 데이터가 아직 준비되지 않았습니다'
          ),
          description: tr(
            'Vui lòng chạy backfill tiết hoặc lưu lại giáo trình để hệ thống tách JSON theo từng tiết.',
            'Please run lesson backfill or save curriculum again to build per-lesson JSON.',
            '请先执行课时回填，或重新保存课程以生成按课时 JSON。',
            '先に授業バックフィルを実行するか、カリキュラムを再保存して授業ごとのJSONを作成してください。',
            '차시 백필을 실행하거나 교육과정을 다시 저장해 차시별 JSON을 생성해 주세요.'
          ),
          variant: 'destructive',
        })
        return
      }
      toast({
        title: tr(
          'Vui lòng lưu giáo trình trước',
          'Please save curriculum first',
          '请先保存课程',
          '先にカリキュラムを保存してください',
          '먼저 교육과정을 저장해 주세요'
        ),
        description: tr(
          'Luồng hiện tại chỉ mở slide theo từng tiết từ dữ liệu DB đã lưu.',
          'Current flow only opens slides by lesson from saved DB data.',
          '当前流程仅支持从已保存的数据库按课时打开幻灯片。',
          '現在のフローは保存済みDBデータから授業単位でのみスライドを開きます。',
          '현재 플로우는 저장된 DB 데이터에서 차시 단위로만 슬라이드를 엽니다.'
        ),
        variant: 'destructive',
      })
    } finally {
      setSlideAnalysisLoading(false)
      openSlidesInFlightRef.current = false
    }
  }

  const openSharedLesson = useCallback(() => {
    versionChooseArmedRef.current = true
    chooseSlideVersion('shared')
    const selectedLessonNo = selectedLessonNoRef.current
    if (!curriculumId || !selectedLessonNo || selectedLessonNo <= 0) {
      toast({
        title: tr('Chưa chọn tiết học', 'Lesson is not selected', '尚未选择课时', '授業が未選択です', '차시가 선택되지 않았습니다'),
        description: tr(
          'Chọn tiết, rồi chọn lớp. Slide mở một bản dùng chung.',
          'Choose a lesson, then a class. Slides open as the one shared version.',
          '请先选择课时，再选择班级。幻灯片打开唯一的共用版本。',
          '授業を選び、次にクラスを選んでください。スライドは共有の1版で開きます。',
          '차시를 고른 뒤 학급을 고르세요. 슬라이드는 공유 버전 하나로 열립니다.'
        ),
        variant: 'destructive',
      })
      return
    }
    if (lessonWindowPreparingRef.current) return
    const popup = openDetachedTeacherSlideWindow('/giao-trinh/giao-vien?t=' + Date.now())
    if (!popup) {
      toast({
        title: tr('Trình duyệt chặn cửa sổ tiết', 'The browser blocked the lesson window', '浏览器拦截了课时窗口', 'ブラウザが授業ウィンドウをブロックしました', '브라우저가 차시 창을 막았습니다'),
        description: tr(
          'Cho phép cửa sổ bật lên rồi bấm mở lại một lần.',
          'Allow pop-ups, then open the lesson once more.',
          '请允许弹出窗口，然后再次打开课时。',
          'ポップアップを許可して、もう一度授業を開いてください。',
          '팝업을 허용한 뒤 차시를 한 번 더 여세요.'
        ),
        variant: 'destructive',
      })
      return
    }
    teacherSlideWindowRef.current = popup
    lessonWindowPreparingRef.current = true
    setLessonWindowPreparing(true)
    const infForChoice = infographicShared ?? infographicOriginal ?? infographicPersonal
    const waitingSlides = [{
      title: tr(`Tiết ${selectedLessonNo}`, `Lesson ${selectedLessonNo}`, `第 ${selectedLessonNo} 课时`, `第${selectedLessonNo}時`, `${selectedLessonNo}차시`),
      blocks: [{
        header: tr('Nội dung', 'Content', '内容', '内容', '내용'),
        content: tr(
          'Đang tạo slide của tiết này.',
          'Creating slides for this lesson.',
          '正在创建本课时幻灯片。',
          'この授業のスライドを作成しています。',
          '이 차시 슬라이드를 만드는 중입니다.'
        ),
      }],
      teacherNotes: PENDING_LESSON_SLIDES_NOTE,
    }] as unknown as AISlideData[]
    openGiaoVienWindow(waitingSlides, 'shared', infForChoice, null, undefined, popup)
    window.setTimeout(() => {
      try {
        if (!popup.closed) popup.focus()
      } catch {
        /* ignore */
      }
    }, 50)
    void (async () => {
      try {
        const readError = (value: unknown) =>
          value && typeof value === 'object' && 'error' in value ? String((value as { error?: unknown }).error ?? '') : ''
        const loadCached = (mode: SlideVersionChoice) => getCurriculumSlidesByLessonCachedAction(curriculumId, mode, selectedLessonNo)
        let mode: SlideVersionChoice = 'shared'
        let res = await loadCached('shared')
        if (!(res?.success && Array.isArray(res.slides) && res.slides.length > 0)) {
          const inflight = lessonPreparePromiseRef.current
          lessonPreparePromiseRef.current = null
          const first = inflight
            ? await inflight
            : await ensureCurriculumLessonSlidesPreparedAction(curriculumId, selectedLessonNo)
          const firstOk = Boolean(first && 'success' in first && first.success)
          if (!firstOk) {
            const retry = await ensureCurriculumLessonSlidesPreparedAction(curriculumId, selectedLessonNo)
            if (!retry || !('success' in retry) || !retry.success) {
              toast({
                title: tr('Chưa tạo được slide của tiết', 'Could not create this lesson’s slides', '未能创建该课时幻灯片', 'この授業のスライドを作成できません', '이 차시 슬라이드를 만들지 못했습니다'),
                description: readError(retry) || readError(first) || undefined,
                variant: 'destructive',
              })
              return
            }
          }
          res = await loadCached('shared')
        }
        if (!(res?.success && Array.isArray(res.slides) && res.slides.length > 0)) {
          mode = 'original'
          res = await loadCached('original')
        }
        if (!(res?.success && Array.isArray(res.slides) && res.slides.length > 0)) {
          toast({
            title: tr('Không mở được tiết đã chọn', 'Cannot open selected lesson', '无法打开所选课时', '選択した授業を開けません', '선택한 차시를 열 수 없습니다'),
            variant: 'destructive',
          })
          return
        }
        chooseSlideVersion(mode)
        console.log('[lesson-open] slide-source', {
          curriculumId,
          lessonNo: selectedLessonNo,
          mode,
          source: String((res as { source?: unknown }).source ?? ''),
          generated: !!(res as { generated?: unknown }).generated,
          slideCount: res.slides.length,
        })
        const curriculumInfographicFromCache =
          typeof (res as { curriculumInfographic?: unknown }).curriculumInfographic === 'object'
            ? ((res as { curriculumInfographic?: SlideInfographic }).curriculumInfographic ?? undefined)
            : undefined
        const lessonInfographic =
          typeof (res as { lessonInfographic?: unknown }).lessonInfographic === 'object'
            ? ((res as { lessonInfographic?: SlideInfographic }).lessonInfographic ?? undefined)
            : undefined
        const lessonMarkdown = typeof (res as { lessonMarkdown?: unknown }).lessonMarkdown === 'string'
          ? String((res as { lessonMarkdown?: string }).lessonMarkdown || '')
          : ''
        const openedSlides = res.slides as AISlideData[]
        setAiSlides(openedSlides)
        openGiaoVienWindow(
          openedSlides,
          mode,
          curriculumInfographicFromCache ?? infForChoice,
          lessonMarkdown || null,
          lessonInfographic,
          popup
        )
        scheduleLessonIdleTrim()
      } catch (e) {
        toast({
          title: tr('Không mở được tiết đã chọn', 'Cannot open selected lesson', '无法打开所选课时', '選択した授業を開けません', '선택한 차시를 열 수 없습니다'),
          description: e instanceof Error ? e.message : undefined,
          variant: 'destructive',
        })
      } finally {
        lessonWindowPreparingRef.current = false
        setLessonWindowPreparing(false)
      }
    })()
    clearSlideVersionCaches()
  }, [curriculumId, chooseSlideVersion, infographicShared, infographicOriginal, infographicPersonal, openGiaoVienWindow, scheduleLessonIdleTrim, toast, tr, clearSlideVersionCaches])
  openSharedLessonRef.current = openSharedLesson

  const handleReset = () => {
    cancelScheduledLessonTrim()
    setStep('INPUT')
    setCurriculumMarkdown('')
    setCurriculumId(null)
    versionChooseArmedRef.current = false
    chooseSlideVersion(null)
    activeOpenedSlidesRef.current = null
    activeOpenedLessonMarkdownRef.current = null
    activeOpenedLessonInfographicRef.current = undefined
    selectedLessonNoRef.current = null
    setCurriculumEditMode(false)
    setEditOriginalText('')
    setEditEditedText('')
    setEditMatchStatus('idle')
    setEditMatchCount(0)
    setEditCompareResult(null)
    setEditCompareErrors([])
    setRegionPreview(null)
    setRegionCharCount(null)
    setRegionCompareResult(null)
    setRegionCheckErrors([])
    setWorksheetMarkdown('')
    setWorksheetId(null)
    resetWorksheetEditState()
    setCurriculumWorksheets([])
    setCurriculumSlides(null)
    setAiSlides(null)
    setSharedSlides(null)
    setOriginalSlides(null)
    setPersonalSlides(null)
    setHasOriginalOrSharedVersion(false)
    setLessonGroups([])
    setInfographicShared(undefined)
    setInfographicOriginal(undefined)
    setInfographicPersonal(undefined)
    setFeatureSection('create')
    setLastOverwriteAt(null)
    setSimilarTopicCurricula([])
    setBookIsbn('')
    setCreateMode('textbook')
    setSubjectId('')
    setGradeLevelId('')
    setTextbookSetId('')
    setTextbookVolume('')
    setTopic('')
    setLessonNumber('')
    setNumLessons(1)
    setGoals('')
    setCreateFieldErrors([])
    setCurriculumExists(null)
    setExistingCurriculumId(null)
    setExistingCurriculumTopic(null)
    setLessonImages([])
    if (lessonImageInputRef.current) lessonImageInputRef.current.value = ''
    try {
      localStorage.removeItem(LAST_OPENED_CURRICULUM_KEY)
    } catch {}
  }

  const [saveCurriculumLoading, setSaveCurriculumLoading] = useState(false)
  const [escalateLoading, setEscalateLoading] = useState(false)
  const [curriculumEditMode, setCurriculumEditMode] = useState(false)

  // Theo dõi phiên lưu lại ở trang bản chữ độc lập (không nhân đôi khi mở trong iframe overlay của Slide Studio)
  useCurriculumBehaviorSession({
    curriculumId,
    surface: 'classic',
    enabled: Boolean(curriculumId && step === 'RESULT'),
    onlyTopLevel: true,
    initialSection: 'text_and_worksheet',
  })

  // Theo dõi các mục giáo viên mở trong bản chữ & phiếu bài tập
  const classicBehaviorPrevRef = useRef({
    curriculumEditMode: false,
    exerciseListOpen: false,
    wsStepByStepExpanded: false,
    sgkLoading: false,
    worksheetId: null as string | null,
    teachDialogOpen: false,
  })
  useEffect(() => {
    const teachDialogOpen = isTeachClassDialogOpen(teachDialog)
    const prev = classicBehaviorPrevRef.current
    if (curriculumId) {
      if (curriculumEditMode && !prev.curriculumEditMode) {
        trackCurriculumSectionOpen({ curriculumId, sectionKey: 'curriculum_edit' })
      }
      if (exerciseListOpen && !prev.exerciseListOpen) {
        trackCurriculumSectionOpen({ curriculumId, sectionKey: 'exercise_list' })
      }
      if (wsStepByStepExpanded && !prev.wsStepByStepExpanded) {
        trackCurriculumSectionOpen({ curriculumId, sectionKey: 'worksheet_step_by_step' })
      }
      if (sgkLoading && !prev.sgkLoading) {
        trackCurriculumSectionOpen({ curriculumId, sectionKey: 'worksheet_sgk' })
      }
      if (worksheetId && worksheetId !== prev.worksheetId) {
        trackCurriculumSectionOpen({ curriculumId, sectionKey: 'worksheet_view' })
      }
      if (teachDialogOpen && !prev.teachDialogOpen) {
        trackCurriculumSectionOpen({ curriculumId, sectionKey: 'attach_class' })
      }
    }
    classicBehaviorPrevRef.current = {
      curriculumEditMode,
      exerciseListOpen,
      wsStepByStepExpanded,
      sgkLoading,
      worksheetId,
      teachDialogOpen,
    }
  }, [
    curriculumId,
    curriculumEditMode,
    exerciseListOpen,
    wsStepByStepExpanded,
    sgkLoading,
    worksheetId,
    teachDialog,
  ])
  const [regionCheckLoading, setRegionCheckLoading] = useState(false)
  const [regionCheckErrors, setRegionCheckErrors] = useState<string[]>([])
  const [regionPreview, setRegionPreview] = useState<{ original: string; edited: string } | null>(null)
  const [regionCharCount, setRegionCharCount] = useState<number | null>(null)
  const [regionCompareResult, setRegionCompareResult] = useState<{
    correctVersion: string
    originalReason: string | null
    editedReason: string | null
    explanation: string
    bothAgree?: boolean
    model1Version?: string
    model2Version?: string
  } | null>(null)
  const [editOriginalText, setEditOriginalText] = useState('')
  const [editEditedText, setEditEditedText] = useState('')
  const [editMatchStatus, setEditMatchStatus] = useState<'idle' | 'found' | 'not_found' | 'multiple'>('idle')
  const [editMatchCount, setEditMatchCount] = useState(0)
  const editMatchIndexRef = useRef<number>(-1)
  const curriculumMatchMarkRef = useRef<HTMLElement | null>(null)
  const [editCompareLoading, setEditCompareLoading] = useState(false)
  const [editCompareResult, setEditCompareResult] = useState<{ correctVersion: string; originalReason: string | null; editedReason: string | null; explanation: string; bothAgree: boolean; reasonSaved: string | null; reasonNotSaved: string | null; model1Version?: string; model2Version?: string } | null>(null)
  const [editCompareErrors, setEditCompareErrors] = useState<string[]>([])
  const [worksheetEditBlockIndex, setWorksheetEditBlockIndex] = useState<number | null>(null)
  const [worksheetEditBlockContent, setWorksheetEditBlockContent] = useState('')
  const [worksheetEditSaving, setWorksheetEditSaving] = useState(false)
  const [worksheetEditFilter, setWorksheetEditFilter] = useState<'quiz' | 'essay' | null>(null)
  const worksheetEditBlocks = useMemo(
    () => parseWorksheetIntoBlocks(worksheetMarkdown),
    [worksheetMarkdown]
  )
  const editCompareTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const prevContentRef = useRef<string>('')
  const regionCheckTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSaveCurriculum = async () => {
    if (!curriculumMarkdown.trim()) return
    setSaveCurriculumLoading(true)
    try {
      const formData = new FormData()
      formData.append('curriculumMarkdown', curriculumMarkdown)
      formData.append('topic', displayTopic)
      if (curriculumId) formData.append('curriculumId', curriculumId)
      formData.append('subjectId', subjectId)
      formData.append('gradeLevelId', gradeLevelId)
      formData.append('textbookSetId', textbookSetId)
      formData.append('textbookVolume', textbookVolume.trim())
      formData.append('lessonNumber', createMode === 'topic' ? '' : lessonNumber.trim())
      formData.append('lessonTypeId', lessonTypeId)
      formData.append('numLessons', curriculumCountField(numLessons))
      formData.append('lessonDurationMinutes', curriculumCountField(lessonDurationMinutes))
      formData.append('goals', goals)
      formData.append('bookIsbn', textbookSetId === 'khac' ? bookIsbn.trim() : '')
      const result = await saveCurriculum(appendCurriculumBuyerSource(formData))
      if (result.error) {
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: result.error, variant: 'destructive' })
      } else if (result.success && result.curriculumId) {
        const newId = result.curriculumId
        setCurriculumId(newId)
        setCurriculumEditMode(false)
        if (curriculumSlides && curriculumSlides.length > 0 && !curriculumId) {
          saveSlidesToCurriculum({ curriculumId: newId, topic: displayTopic, subjectId, gradeLevelId, slides: curriculumSlides }).catch(() => {})
        }
        toast({ title: curriculumId ? tr('Đã cập nhật', 'Updated', '已更新', '更新しました', '업데이트됨') : tr('Đã lưu vào kho', 'Saved to library', '已保存到库', 'ライブラリに保存', '라이브러리에 저장됨'), duration: 2000 })
      }
    } finally {
      setSaveCurriculumLoading(false)
    }
  }

  const runRegionCheck = useCallback(
    async (prevContent: string, newContent: string, cursorPos: number) => {
      const regions = extractEditRegions(prevContent, newContent, cursorPos)
      if (!regions) {
        setRegionCheckLoading(false)
        return
      }
      setRegionPreview({ original: regions.originalRegion, edited: regions.editedRegion })
      setRegionCharCount(regions.charCount)
      setRegionCompareResult(null)
      setRegionCheckLoading(true)
      setRegionCheckErrors([])
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 120000)
      try {
        const res = await fetch('/api/curriculum-edit-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            curriculumId,
            originalRegion: regions.originalRegion,
            editedRegion: regions.editedRegion,
          }),
          signal: controller.signal,
        })
        clearTimeout(timeoutId)
        const data = await res.json().catch(() => ({}))
        const rc = data.regionCompare
        if (rc) {
          const bothAgree = !!data.bothAgree
          setRegionCompareResult({
            correctVersion: rc.correctVersion || 'edited',
            originalReason: rc.originalReason || null,
            editedReason: rc.editedReason || null,
            explanation: rc.explanation || '',
            bothAgree,
          })
          setRegionCheckErrors(Array.isArray(data.errors) ? data.errors : [])
          const useOriginal = rc.correctVersion === 'original'
          if (useOriginal) {
            const corrected = newContent.slice(0, regions.editedStart) + regions.originalRegion + newContent.slice(regions.editedEnd)
            setCurriculumMarkdown(corrected)
            prevContentRef.current = corrected
            setAutoSaveStatus('saving')
            const s = autoSaveStateRef.current
            const topicVal = s.topic.trim() || (s.lessonNumber ? `Bài ${s.lessonNumber}` : '')
            if (topicVal) {
              const formData = new FormData()
              formData.append('curriculumMarkdown', corrected)
              formData.append('topic', topicVal)
              if (s.curriculumId) formData.append('curriculumId', s.curriculumId)
              formData.append('subjectId', s.subjectId)
              formData.append('gradeLevelId', s.gradeLevelId)
              formData.append('textbookSetId', s.textbookSetId)
              formData.append('textbookVolume', s.textbookVolume)
              formData.append('lessonNumber', s.createMode === 'topic' ? '' : s.lessonNumber)
              formData.append('lessonTypeId', s.lessonTypeId)
              formData.append('numLessons', curriculumCountField(s.numLessons))
              formData.append('lessonDurationMinutes', curriculumCountField(s.lessonDurationMinutes))
              formData.append('goals', s.goals)
              formData.append('bookIsbn', s.textbookSetId === 'khac' ? s.bookIsbn.trim() : '')
              const result = await saveCurriculum(appendCurriculumBuyerSource(formData))
              if (result.success && result.curriculumId) {
                setCurriculumId(result.curriculumId)
                if (!s.curriculumId) setCurriculumEditMode(true)
                if (autoSaveTimeoutRef.current) {
                  clearTimeout(autoSaveTimeoutRef.current)
                  autoSaveTimeoutRef.current = null
                }
                toast({
                  title: tr('Đã sửa và lưu', 'Corrected and saved', '已修正并保存', '修正して保存', '수정 후 저장'),
                  description: rc.explanation || tr('AI đã so sánh và lưu bản đúng.', 'AI compared and saved the correct version.', 'AI已比较并保存正确版本。', 'AIが比較して正しい版を保存。', 'AI가 비교 후 올바른 버전 저장.'),
                  duration: 4000,
                })
              }
            }
            setAutoSaveStatus('idle')
          }
        } else if (data.ok) {
          setRegionCheckErrors([])
        } else {
          setRegionCheckErrors(Array.isArray(data.errors) ? data.errors : [])
        }
      } catch (err) {
        setRegionCheckErrors([])
        if (err instanceof Error && err.name === 'AbortError') {
          toast({
            title: tr('Hết thời gian kiểm tra', 'Check timed out', '检查超时', 'タイムアウト', '타임아웃'),
            description: tr('AI phản hồi chậm. Thử sửa lại hoặc bấm Lưu.', 'AI response slow. Try editing again or click Save.', 'AI响应慢。请重试或点击保存。', 'AI応答が遅い。再試行または保存をクリック。', 'AI 응답 지연. 다시 시도하거나 저장 클릭.'),
            variant: 'destructive',
          })
        }
      } finally {
        clearTimeout(timeoutId)
        setRegionCheckLoading(false)
        setRegionCharCount(null)
      }
    },
    [tr, toast, curriculumId]
  )

  const autoSaveStateRef = useRef({
    curriculumMarkdown: '',
    topic: '',
    lessonNumber: '',
    displayTopic: '',
    curriculumId: null as string | null,
    subjectId: '',
    gradeLevelId: '',
    textbookSetId: '',
    textbookVolume: '',
    bookIsbn: '',
    createMode: null as 'textbook' | 'topic' | null,
    lessonTypeId: '',
    numLessons: null as number | null,
    lessonDurationMinutes: CURRICULUM_LESSON_MINUTES,
    goals: '',
  })
  useEffect(() => {
    autoSaveStateRef.current = {
      curriculumMarkdown,
      topic,
      lessonNumber,
      displayTopic,
      curriculumId,
      subjectId,
      gradeLevelId,
      textbookSetId,
      textbookVolume,
      bookIsbn,
      createMode,
      lessonTypeId,
      numLessons,
      lessonDurationMinutes,
      goals,
    }
  })

  const performAutoSave = useCallback(async () => {
    const s = autoSaveStateRef.current
    if (!s.curriculumMarkdown.trim() || s.curriculumMarkdown.length < 30) return
    const topicVal = s.topic.trim() || (s.lessonNumber ? `Bài ${s.lessonNumber}` : '')
    if (!topicVal) return

    setAutoSaveStatus('saving')
    const formData = new FormData()
    formData.append('curriculumMarkdown', s.curriculumMarkdown)
    formData.append('topic', topicVal)
    if (s.curriculumId) formData.append('curriculumId', s.curriculumId)
    formData.append('subjectId', s.subjectId)
    formData.append('gradeLevelId', s.gradeLevelId)
    formData.append('textbookSetId', s.textbookSetId)
    formData.append('textbookVolume', s.textbookVolume)
    formData.append('lessonNumber', s.createMode === 'topic' ? '' : s.lessonNumber)
    formData.append('lessonTypeId', s.lessonTypeId)
    formData.append('numLessons', curriculumCountField(s.numLessons))
    formData.append('lessonDurationMinutes', curriculumCountField(s.lessonDurationMinutes))
    formData.append('goals', s.goals)
    formData.append('bookIsbn', s.textbookSetId === 'khac' ? s.bookIsbn.trim() : '')

    const result = await saveCurriculum(appendCurriculumBuyerSource(formData))
    if (result.error) {
      setAutoSaveStatus('idle')
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: result.error, variant: 'destructive' })
    } else if (result.success && result.curriculumId) {
      setCurriculumId(result.curriculumId)
      if (!s.curriculumId) setCurriculumEditMode(true)
      setAutoSaveStatus('saved')
      toast({ title: tr('Đã lưu tự động', 'Auto-saved', '已自动保存', '自動保存しました', '자동 저장됨'), duration: 1500 })
      setTimeout(() => setAutoSaveStatus('idle'), 2000)
    } else {
      setAutoSaveStatus('idle')
    }
  }, [tr, toast])

  const handleCurriculumChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newVal = e.target.value
      setCurriculumMarkdown(newVal)
      prevContentRef.current = newVal

      if (regionCheckTimeoutRef.current) {
        clearTimeout(regionCheckTimeoutRef.current)
        setRegionCheckLoading(false)
      }
      const canEdit = curriculumEditMode || !curriculumId
      if (!canEdit || newVal.length < 15) return

      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current)
      if (newVal.length >= 30 && step === 'RESULT') {
        autoSaveTimeoutRef.current = setTimeout(() => {
          autoSaveTimeoutRef.current = null
          void performAutoSave()
        }, 1000)
      }
    },
    [curriculumEditMode, curriculumId, runRegionCheck, step, performAutoSave]
  )

  useEffect(() => {
    prevContentRef.current = curriculumMarkdown
    return () => {
      if (regionCheckTimeoutRef.current) clearTimeout(regionCheckTimeoutRef.current)
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current)
      if (editCompareTimeoutRef.current) clearTimeout(editCompareTimeoutRef.current)
    }
  }, [curriculumMarkdown])

  useEffect(() => {
    const t = editOriginalText.trim()
    if (!t || t.length < 3 || !curriculumMarkdown) {
      setEditMatchStatus('idle')
      setEditMatchCount(0)
      editMatchIndexRef.current = -1
      return
    }
    let pos = 0
    const indices: number[] = []
    while ((pos = curriculumMarkdown.indexOf(t, pos)) >= 0) {
      indices.push(pos)
      pos += 1
    }
    if (indices.length === 0) {
      setEditMatchStatus('not_found')
      setEditMatchCount(0)
      editMatchIndexRef.current = -1
    } else if (indices.length === 1) {
      setEditMatchStatus('found')
      setEditMatchCount(1)
      editMatchIndexRef.current = indices[0]
    } else {
      setEditMatchStatus('multiple')
      setEditMatchCount(indices.length)
      editMatchIndexRef.current = -1
    }
  }, [editOriginalText, curriculumMarkdown])

  useEffect(() => {
    if (editMatchStatus !== 'found') return
    const el = curriculumMatchMarkRef.current
    if (!el) return
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
    })
  }, [editMatchStatus, editOriginalText, curriculumMarkdown])

  const handleApplyEditFromSheet = useCallback(
    (originalText: string, editedText: string) => {
      const orig = originalText.trim()
      if (!orig || !curriculumMarkdown.includes(orig)) return
      const idx = curriculumMarkdown.indexOf(orig)
      if (idx < 0) return
      const newContent = curriculumMarkdown.slice(0, idx) + editedText.trim() + curriculumMarkdown.slice(idx + orig.length)
      setCurriculumMarkdown(newContent)
      prevContentRef.current = newContent
      setAutoSaveStatus('saving')
      const formData = new FormData()
      formData.append('curriculumMarkdown', newContent)
      formData.append('topic', displayTopic)
      if (curriculumId) formData.append('curriculumId', curriculumId)
      formData.append('subjectId', subjectId)
      formData.append('gradeLevelId', gradeLevelId)
      formData.append('textbookSetId', textbookSetId)
      formData.append('textbookVolume', textbookVolume.trim())
      formData.append('lessonNumber', createMode === 'topic' ? '' : lessonNumber.trim())
      formData.append('lessonTypeId', lessonTypeId)
      formData.append('numLessons', curriculumCountField(numLessons))
      formData.append('lessonDurationMinutes', curriculumCountField(lessonDurationMinutes))
      formData.append('goals', goals)
      formData.append('bookIsbn', textbookSetId === 'khac' ? bookIsbn.trim() : '')
      saveCurriculum(appendCurriculumBuyerSource(formData)).then((result) => {
        if (result.success && result.curriculumId) {
          setCurriculumId(result.curriculumId)
          setAutoSaveStatus('saved')
          setTimeout(() => setAutoSaveStatus('idle'), 2000)
        } else {
          setAutoSaveStatus('idle')
        }
      })
    },
    [curriculumMarkdown, displayTopic, curriculumId, subjectId, gradeLevelId, textbookSetId, textbookVolume, createMode, lessonNumber, lessonTypeId, numLessons, lessonDurationMinutes, goals, bookIsbn]
  )

  const runEditCompare = useCallback(async () => {
    const orig = editOriginalText.trim()
    const edited = editEditedText.trim()
    if (!orig || orig.length < 5) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Dữ liệu cần sửa quá ngắn.', 'Data to edit is too short.', '要编辑的数据太短。', '編集するデータが短すぎます。', '편집할 데이터가 너무 짧습니다.'), variant: 'destructive' })
      return
    }
    if (editMatchStatus === 'multiple') {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Tìm thấy nhiều đoạn trùng. Gõ thêm nội dung để đoạn cần sửa là duy nhất.', 'Multiple matches found. Add more content so the segment to edit is unique.', '找到多个相同段落。请添加更多内容使要编辑的段落唯一。', '複数一致。編集する段落が一意になるよう内容を追加してください。', '여러 개 일치. 편집할 단락이 고유하도록 내용을 추가하세요.'), variant: 'destructive' })
      return
    }
    if (editMatchStatus !== 'found') {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Không tìm thấy dữ liệu cần sửa trong giáo trình.', 'Data to edit not found in curriculum.', '在课程中未找到要编辑的数据。', '教材内に編集するデータが見つかりません。', '교육과정에서 편집할 데이터를 찾을 수 없습니다.'), variant: 'destructive' })
      return
    }
    if (!edited) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Nhập nội dung sẽ sửa thành.', 'Enter the replacement content.', '请输入替换内容。', '置換後の内容を入力してください。', '대체할 내용을 입력하세요.'), variant: 'destructive' })
      return
    }
    handleApplyEditFromSheet(orig, edited)
    setEditOriginalText('')
    setEditEditedText('')
    setEditMatchStatus('idle')
    setEditMatchCount(0)
    toast({
      title: tr('Đã lưu', 'Saved', '已保存', '保存しました', '저장됨'),
      description: tr(
        'Đã lưu bản sửa của bạn. Bạn dùng ngay bản này. Không gọi AI, không trừ credit. Người sau xem cả bản gốc và bản sửa. 7 lần đúng liên tiếp thì thay bản gốc. 7 lần sai liên tiếp thì giữ bản gốc và bỏ bản sửa.',
        'Your edit is saved and you use it now. No AI call and no credit charge. Later people can read both versions. 7 correct votes in a row replace the original. 7 wrong votes in a row keep the original and drop the edit.',
        '已保存你的修改，你现在就用这一版。不调用 AI，不扣积分。之后的人同时看到原文和修改。连续 7 次判对则用修改替换原文。连续 7 次判错则保留原文并丢弃修改。',
        '修正を保存し、今すぐその版を使います。AIは呼ばず、クレジットも引きません。後の人は元と修正の両方を見ます。連続7回正しいと元を修正に置き換え、連続7回誤りなら元を残して修正を捨てます。',
        '수정본을 저장했고 지금 그 버전을 씁니다. AI를 호출하지 않고 크레딧도 차감하지 않습니다. 이후 사람은 원본과 수정본을 함께 봅니다. 연속 7번 맞으면 원본을 수정본으로 바꾸고, 연속 7번 틀리면 원본을 유지하고 수정본을 버립니다.',
      ),
      duration: 4000,
    })
    setEditCompareLoading(false)
  }, [editOriginalText, editEditedText, editMatchStatus, curriculumMarkdown, curriculumId, handleApplyEditFromSheet, tr, toast])

  const handleSaveWorksheetBlockEdit = useCallback(async () => {
    const blockIdx = worksheetEditBlockIndex
    if (blockIdx == null || blockIdx < 0 || blockIdx >= worksheetEditBlocks.length) return
    const block = worksheetEditBlocks[blockIdx]
    const edited = worksheetEditBlockContent
    if (!worksheetId) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Phiếu bài tập chưa được lưu nên chưa thể sửa.', 'Worksheet is not saved yet, cannot edit now.', '练习尚未保存，暂无法编辑。', 'ワークシート未保存のため編集できません。', '워크시트가 아직 저장되지 않아 수정할 수 없습니다.'), variant: 'destructive' })
      return
    }
    if (!edited || edited.trim().length < 3) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Nội dung câu quá ngắn.', 'Question content is too short.', '题目内容太短。', '問題の内容が短すぎます。', '문제 내용이 너무 짧습니다.'), variant: 'destructive' })
      return
    }
    if (worksheetMarkdown.slice(block.startOffset, block.endOffset) === edited) {
      setWorksheetEditBlockIndex(null)
      setWorksheetEditBlockContent('')
      return
    }

    setWorksheetEditSaving(true)
    try {
      const newMarkdown = replaceBlockInMarkdown(worksheetMarkdown, block, edited)
      const fd = new FormData()
      fd.append('worksheetId', worksheetId)
      fd.append('contentMarkdown', newMarkdown)
      const saveRes = await saveWorksheetContent(fd)
      if (saveRes?.error) {
        toast({ title: tr('Lỗi lưu phiếu', 'Save worksheet failed', '保存练习失败', 'ワークシート保存失敗', '워크시트 저장 실패'), description: saveRes.error, variant: 'destructive' })
        return
      }
      setWorksheetMarkdown(newMarkdown)
      setCurriculumWorksheets((prev) =>
        prev.map((w) => (w.id === worksheetId ? { ...w, content_markdown: '' } : w))
      )
      setWorksheetEditBlockIndex(null)
      setWorksheetEditBlockContent('')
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
    } finally {
      setWorksheetEditSaving(false)
    }
  }, [worksheetEditBlockIndex, worksheetEditBlockContent, worksheetEditBlocks, worksheetMarkdown, worksheetId, tr, toast])

  const handleEscalateToAdmin = async (errorsToSend?: string[]) => {
    const errs = errorsToSend ?? regionCheckErrors
    if (!curriculumMarkdown.trim()) return
    setEscalateLoading(true)
    try {
      const res = await fetch('/api/curriculum-edit-escalate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          curriculumId,
          topic: displayTopic,
          subjectId,
          gradeLevelId,
          textbookSetId,
          textbookVolume: textbookVolume.trim(),
          lessonNumber: createMode === 'topic' ? '' : lessonNumber.trim(),
          lessonTypeId,
          numLessons,
          lessonDurationMinutes,
          goals,
          contentMarkdown: curriculumMarkdown,
          aiErrors: errs,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setCurriculumEditMode(true)
        toast({
          title: tr('Đã gửi admin', 'Sent to admin', '已发送给管理员', '管理者に送信しました', '관리자에게 전송됨'),
          description: tr('Admin sẽ xem xét và phản hồi. Bạn có thể tiếp tục sửa.', 'Admin will review and respond. You can continue editing.', '管理员将审核并回复。您可以继续编辑。', '管理者が確認して返答します。編集を続けられます。', '관리자가 검토 후 답변합니다. 편집을 계속할 수 있습니다.'),
          duration: 4000,
        })
      } else {
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: data?.error || 'Gửi thất bại.', variant: 'destructive' })
      }
    } finally {
      setEscalateLoading(false)
    }
  }

  const handleLoadCurriculum = async (id: string, options?: { skipScroll?: boolean }) => {
    const result = await getCurriculumById(id)
    if (result.error) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: result.error, variant: 'destructive' })
      return
    }
    if (result.success && result.curriculum) {
      const c = result.curriculum as {
        id?: string
        topic?: string
        subject_id?: string
        grade_level_id?: string
        textbook_set_id?: string
        textbook_volume?: string | null
        textbook_isbn?: string | null
        lesson_number?: number | string | null
        lesson_type_id?: string
        num_lessons?: number
        lesson_duration_minutes?: number
        goals?: string
        content_markdown?: string
      }
      setSubjectId(c.subject_id ?? 'toan')
      setGradeLevelId(normalizeGradeLevelId(c.grade_level_id ?? 'lop-12'))
      setTextbookSetId(c.textbook_set_id ?? 'ket-noi-tri-thuc')
      setTextbookVolume(c.textbook_volume ?? '')
      setBookIsbn(normalizeBookIsbn(c.textbook_isbn ?? ''))
      setTopic(c.topic ?? '')
      const loadedLessonNo = parseCurriculumLessonNumber(c.lesson_number ?? '')
      setLessonNumber(loadedLessonNo != null ? formatCurriculumLessonNoDisplay(loadedLessonNo) : '')
      setCreateMode(c.lesson_number != null ? 'textbook' : 'topic')
      setLessonTypeId(c.lesson_type_id ?? 'hinh-thanh-kien-thuc')
      setNumLessons(c.num_lessons ?? 3)
      setGoals(c.goals ?? '')
      setCurriculumMarkdown(c.content_markdown ?? '')
      setCurriculumId(c.id ?? null)
      setCurriculumEditMode(false) // Đóng mặc định; mở khi bấm "Sửa giáo trình"
      setEditOriginalText('')
      setEditEditedText('')
      setEditMatchStatus('idle')
      setEditMatchCount(0)
      setEditCompareResult(null)
      setEditCompareErrors([])
      setRegionPreview(null)
      setRegionCharCount(null)
      setRegionCompareResult(null)
      setRegionCheckErrors([])
      setWorksheetMarkdown('')
      setWorksheetId(null)
      resetWorksheetEditState()
      setStep('RESULT')
      setShowBrowse(false)
      setFeatureSection('create')
      setAiSlides(null)
      markExamTeacher()
      void recordCurriculumOpen(id, rememberCurriculumBuyerSource())
      const wsRes = await getWorksheetsByCurriculumId(id)
      if (wsRes && 'items' in wsRes) setCurriculumWorksheets(compactWorksheetList((wsRes.items ?? []) as CurriculumWorksheetListItem[]))
      else setCurriculumWorksheets([])
      const [sharedMeta, originalMeta, personalMeta] = await Promise.all([
        getCurriculumLessonMetaAction(id, 'shared'),
        getCurriculumLessonMetaAction(id, 'original'),
        getCurriculumLessonMetaAction(id, 'personal'),
      ])
      const hasShared = !!(sharedMeta && 'success' in sharedMeta && sharedMeta.success && ((sharedMeta.totalSlides ?? 0) > 0 || (sharedMeta.lessonCount ?? 0) > 0))
      const hasOriginal = !!(originalMeta && 'success' in originalMeta && originalMeta.success && ((originalMeta.totalSlides ?? 0) > 0 || (originalMeta.lessonCount ?? 0) > 0))
      const hasPersonal = !!(personalMeta && 'success' in personalMeta && personalMeta.success && ((personalMeta.totalSlides ?? 0) > 0 || (personalMeta.lessonCount ?? 0) > 0))
      setHasOriginalOrSharedVersion(hasShared || hasOriginal)
      // Không giữ toàn bộ slide trong bộ nhớ ở bước mở giáo trình.
      setCurriculumSlides(null)
      setInfographicShared(hasShared ? sharedMeta.curriculumInfographic : undefined)
      setInfographicOriginal(hasOriginal ? originalMeta.curriculumInfographic : undefined)
      setInfographicPersonal(hasPersonal ? personalMeta.curriculumInfographic : undefined)
      toast({ title: tr('Đã tải giáo trình', 'Curriculum loaded', '已加载课程', 'カリキュラムを読み込み', '교육과정 로드됨'), duration: 2000 })
      if (!options?.skipScroll) {
        setTimeout(() => {
          pageHeaderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 150)
      }
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (hasAutoRestoredCurriculumRef.current) return
    if (curriculumId || curriculumMarkdown.trim()) return
    hasAutoRestoredCurriculumRef.current = true
    try {
      const params = new URLSearchParams(window.location.search)
      const tabParam = params.get('tab')?.trim()
      const openId = params.get('openCurriculum')?.trim()
      const classId = params.get('classId')?.trim() ?? ''
      const subjectFromClass = params.get('subject')?.trim() ?? ''
      const gradeFromClass = params.get('grade')?.trim() ?? ''
      if (tabParam === 'library') {
        setFeatureSection('library')
        setShowBrowse(true)
        return
      }
      if (tabParam === 'create') {
        setFeatureSection('create')
        if (subjectFromClass && subjectFromClass !== 'khac' && subjectFromClass.length <= 80) {
          setSubjectId(subjectFromClass)
        }
        if (gradeFromClass && isStoredGradeLevelId(gradeFromClass)) {
          setGradeLevelId(gradeFromClass)
        }
        return
      }
      if (openId) {
        skipNextResultScrollRef.current = true
        void handleLoadCurriculum(openId, { skipScroll: true }).then(() => {
          if (classId && subjectFromClass) {
            void saveCurriculumToClass({ classId, subjectId: subjectFromClass, curriculumId: openId })
          }
        })
        return
      }
      if (classId || subjectFromClass) {
        if (subjectFromClass && subjectFromClass !== 'khac' && subjectFromClass.length <= 80) {
          setSubjectId(subjectFromClass)
        }
        if (gradeFromClass && isStoredGradeLevelId(gradeFromClass)) {
          setGradeLevelId(gradeFromClass)
        }
        return
      }
      const savedCurriculumId = localStorage.getItem(LAST_OPENED_CURRICULUM_KEY)?.trim()
      if (!savedCurriculumId) return
      skipNextResultScrollRef.current = true
      void handleLoadCurriculum(savedCurriculumId, { skipScroll: true })
    } catch {}
  }, [curriculumId, curriculumMarkdown, handleLoadCurriculum])

  const [deleteLoadingId, setDeleteLoadingId] = useState<string | null>(null)
  const curriculumTextareaRef = useRef<HTMLTextAreaElement>(null)

  const handleDeleteCurriculum = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    if (!confirm(tr('Xóa giáo trình này? Phiếu bài tập thuộc giáo trình sẽ không bị xóa.', 'Delete this curriculum? Worksheets in it will not be deleted.', '删除此课程？其中的练习不会被删除。', 'このカリキュラムを削除しますか？ワークシートは削除されません。', '이 교육과정을 삭제할까요? 워크시트는 삭제되지 않습니다.'))) return
    setDeleteLoadingId(id)
    const result = await deleteCurriculum(id)
    setDeleteLoadingId(null)
    if (result.error) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: result.error, variant: 'destructive' })
    } else {
      setCurriculaList((prev) => prev.filter((c) => c.id !== id))
      if (curriculumId === id) handleReset()
      toast({ title: tr('Đã xóa giáo trình', 'Curriculum deleted', '课程已删除', 'カリキュラムを削除', '교육과정 삭제됨'), duration: 2000 })
    }
  }

  const handleLoadWorksheetFromCurriculum = async (w: { id: string; topic: string; content_markdown: string }) => {
    // Gọi API để lấy content đã merge lời giải từ worksheet_questions (không cần auth)
    let content = w.content_markdown
    try {
      const res = await fetch(`/api/worksheet/${encodeURIComponent(w.id)}`)
      const data = await res.json().catch(() => ({}))
      if (!data?.error && data?.content_markdown) {
        content = data.content_markdown
        // Merge thêm trên client nếu API trả về questions – đảm bảo lời giải hiển thị trong popup sửa
        const questions = Array.isArray(data.questions) ? data.questions : []
        if (questions.length) content = mergeContentWithQuestions(content, questions)
      }
    } catch {
      const result = await getWorksheetById(w.id)
      if (result.success && result.worksheet) {
        content = (result.worksheet as { content_markdown?: string }).content_markdown ?? content
      }
    }
    setWorksheetMarkdown(content)
    setWorksheetId(w.id)
    resetWorksheetEditState()
  }

  const scrollToWorksheetSection = useCallback(() => {
    if (!worksheetMarkdown && curriculumWorksheets.length > 0) {
      handleLoadWorksheetFromCurriculum(curriculumWorksheets[0])
      setTimeout(() => {
        worksheetSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 150)
    } else if (worksheetSectionRef.current) {
      worksheetSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (curriculumWorksheetsSectionRef.current) {
      curriculumWorksheetsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [worksheetMarkdown, curriculumWorksheets])

  const openAllCurriculumExercises = () => {
    const targetWorksheetId = worksheetId ?? curriculumWorksheets[0]?.id
    if (!targetWorksheetId) {
      toast({
        title: tr('Chưa có phiếu bài tập đã lưu', 'No saved worksheet yet', '尚无已保存的练习', '保存済みワークシートがありません', '저장된 워크시트 없음'),
        description: tr(
          'Lưu phiếu bài tập vào kho giáo trình để mở cửa sổ slide chữa bài.',
          'Save the worksheet to your curriculum to open the review-slide window.',
          '请将练习保存到课程，以打开讲评幻灯片窗口。',
          'カリキュラムにワークシートを保存すると、解説スライドのウィンドウを開けます。',
          '워크시트를 교육과정에 저장하면 해설 슬라이드 창을 열 수 있습니다.',
        ),
        duration: 6000,
      })
      return
    }
    openDetachedTeacherSlideWindow(
      `/giao-trinh/giao-vien?worksheetId=${encodeURIComponent(targetWorksheetId)}&t=${Date.now()}`
    )
  }

  const openPickCurriculumExercises = () => {
    if (!curriculumId) {
      toast({
        title: tr('Cần lưu giáo trình', 'Save curriculum first', '请先保存课程', '先に保存', '교육과정 저장 필요'),
        description: tr(
          'Lưu giáo trình vào kho để xem danh sách câu hỏi và tạo slide chữa bài.',
          'Save to the library to load questions and build review slides.',
          '保存到库后可查看题目并生成讲评幻灯片。',
          'ライブラリに保存すると設問一覧と解説スライド作成ができます。',
          '라이브러리에 저장하면 문항 목록과 해설 슬라이드를 만들 수 있습니다.',
        ),
        duration: 5000,
      })
      return
    }
    setExerciseListOpen(true)
  }

  const pollJobStatus = useCallback(
    async (jobId: string): Promise<{ status: string; result?: Record<string, unknown>; error?: string }> => {
      const res = await fetch(`/api/worksheet-job-status?jobId=${encodeURIComponent(jobId)}`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        return {
          status: 'failed',
          error:
            (typeof data?.error === 'string' && data.error.trim()) ||
            `Không lấy được trạng thái job (HTTP ${res.status}).`,
        }
      }
      if (typeof data?.status !== 'string' || !data.status.trim()) {
        return {
          status: 'failed',
          error: tr(
            'Phản hồi trạng thái job không hợp lệ.',
            'Invalid job status response.',
            '任务状态响应无效。',
            'ジョブ状態レスポンスが無効です。',
            '작업 상태 응답이 유효하지 않습니다.'
          ),
        }
      }
      return { status: data.status, result: data.result, error: data.error }
    },
    [tr]
  )

  const triggerWorksheetVerify = useCallback(
    async (targetWorksheetId: string, markdown: string) => {
      // Verify có thể chạy khá lâu khi phiếu có nhiều câu; poll lâu hơn để UI kịp phản ánh trạng thái [Đã verify].
      setWorksheetVerifyPollUntil(Date.now() + 10 * 60 * 1000)
      try {
        const res = await fetch('/api/worksheet-verify-background', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ worksheetId: targetWorksheetId, curriculumMarkdown: markdown }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || data?.error) {
          toast({
            title: tr('Verify thất bại', 'Verify failed', '校验失败', '検証失敗', '검증 실패'),
            description: data?.error || tr('Không thể chạy verify nền.', 'Could not start background verify.', '无法启动后台校验。', 'バックグラウンド検証を開始できません。', '백그라운드 검증을 시작할 수 없습니다.'),
            variant: 'destructive',
          })
          return
        }
        if (data?.skipped) {
          toast({
            title: tr('Verify bị bỏ qua', 'Verify skipped', '校验已跳过', '検証をスキップ', '검증 건너뜀'),
            description: data?.reason || tr('Thiếu cấu hình verify.', 'Missing verify configuration.', '缺少校验配置。', '検証設定が不足しています。', '검증 설정이 누락되었습니다.'),
            variant: 'destructive',
          })
          return
        }
        // Refetch ngay: API đã đồng bộ tag [Đã verify] từ DB, không cần chờ poll 15s
        try {
          const r = await fetch(`/api/worksheet/${encodeURIComponent(targetWorksheetId)}`)
          const d = await r.json().catch(() => ({}))
          if (d?.content_markdown) {
            setWorksheetMarkdown(d.content_markdown)
            setCurriculumWorksheets((prev) =>
              prev.some((w) => w.id === targetWorksheetId)
                ? prev.map((w) => (w.id === targetWorksheetId ? { ...w, content_markdown: '' } : w))
                : prev
            )
          }
        } catch {
          /* poll effect vẫn tiếp tục */
        }
      } catch {
        toast({
          title: tr('Verify thất bại', 'Verify failed', '校验失败', '検証失敗', '검증 실패'),
          description: tr('Lỗi mạng khi gọi verify nền.', 'Network error while calling background verify.', '调用后台校验时网络错误。', 'バックグラウンド検証呼び出し時にネットワークエラー。', '백그라운드 검증 호출 중 네트워크 오류.'),
          variant: 'destructive',
        })
      }
    },
    [toast, tr]
  )

  const startSolveSgkEssaysJob = useCallback(
    async (targetWorksheetId: string, markdown: string, silent = false) => {
      const res = await fetch('/api/worksheet-solve-sgk-essays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ worksheetId: targetWorksheetId, curriculumMarkdown: markdown }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data?.error) {
        toast({
          title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: data?.error || tr('Không thể tạo job giải tự luận SGK.', 'Could not create SGK essay solving job.', '无法创建 SGK 主观题解题任务。', 'SGK記述式解答ジョブを作成できません。', 'SGK 서술형 풀이 작업을 생성할 수 없습니다.'),
          variant: 'destructive',
        })
        return
      }
      const solveJobId = data?.jobId as string | undefined
      if (!solveJobId) return

      try {
        localStorage.setItem(WS_ACTIVE_JOB_KEY, JSON.stringify({ jobId: solveJobId, type: 'solve_sgk_essays', curriculumId, curriculumMarkdown: markdown }))
      } catch {}

      if (!silent) {
        toast({
          title: tr('Đang giải tự luận SGK', 'Solving SGK essays', '正在解 SGK 主观题', 'SGK記述式を解答中', 'SGK 서술형 풀이 중'),
          description: tr('Hệ thống đang chạy nền từng bài tự luận.', 'Background solving is running for each essay.', '系统正在后台逐题解答主观题。', '記述式をバックグラウンドで順次解答中。', '서술형 문제를 백그라운드에서 순차 풀이 중입니다.'),
          duration: 4000,
        })
      }

      while (true) {
        const st = await pollJobStatus(solveJobId)
        if (st.status === 'completed' && st.result) {
          try { localStorage.removeItem(WS_ACTIVE_JOB_KEY) } catch {}
          const r = st.result as { worksheetId?: string; worksheetMarkdown?: string; solvedCount?: number; totalEssayCount?: number; pendingCount?: number }
          if (r.worksheetMarkdown) setWorksheetMarkdown(r.worksheetMarkdown)
          if (r.worksheetId) {
            setWorksheetId(r.worksheetId)
            void triggerWorksheetVerify(r.worksheetId, markdown)
          }
          if (curriculumId) {
            const wsRes = await getWorksheetsByCurriculumId(curriculumId)
            if (wsRes && 'items' in wsRes) setCurriculumWorksheets(compactWorksheetList((wsRes.items ?? []) as CurriculumWorksheetListItem[]))
          }
          toast({
            title: tr('Đã giải xong tự luận SGK', 'SGK essay solving completed', 'SGK 主观题解答完成', 'SGK記述式の解答完了', 'SGK 서술형 풀이 완료'),
            description: `${tr('Đã giải', 'Solved', '已解答', '解答済み', '풀이 완료')} ${r.solvedCount ?? 0}/${r.totalEssayCount ?? 0} (${tr('còn chờ', 'pending', '待处理', '保留', '대기')}: ${r.pendingCount ?? 0})`,
            duration: 3500,
          })
          break
        }
        if (st.status === 'failed') {
          try { localStorage.removeItem(WS_ACTIVE_JOB_KEY) } catch {}
          toast({
            title: tr('Giải tự luận thất bại', 'Essay solving failed', '主观题解答失败', '記述式解答失敗', '서술형 풀이 실패'),
            description: st.error || tr('Xử lý thất bại', 'Processing failed', '处理失败', '処理失敗', '처리 실패'),
            variant: 'destructive',
          })
          break
        }
        await new Promise((r) => setTimeout(r, 4000))
      }
    },
    [curriculumId, pollJobStatus, toast, tr, triggerWorksheetVerify]
  )

  const resumeJobRanRef = useRef(false)
  // Khôi phục job khi user quay lại trang (đã đóng trước đó)
  useEffect(() => {
    if (typeof window === 'undefined' || resumeJobRanRef.current) return
    try {
      const raw = localStorage.getItem(WS_ACTIVE_JOB_KEY)
      if (!raw) return
      resumeJobRanRef.current = true
      const stored = JSON.parse(raw) as { jobId?: string; type?: string; curriculumId?: string; curriculumMarkdown?: string }
      const jobId = stored?.jobId
      if (!jobId || typeof jobId !== 'string') return
      const jobType = stored?.type ?? 'parse_sgk_extract'
      const storedCurriculumId = stored?.curriculumId ?? null
      const storedCurriculumMarkdown = stored?.curriculumMarkdown ?? ''
      const doResume = async () => {
        if (jobType === 'parse_sgk_extract') setSgkLoading(true)
        else if (jobType === 'step_by_step_quiz' || jobType === 'step_by_step_essay') setWsStepByStepLoading(true)
        while (true) {
          const st = await pollJobStatus(jobId)
          if (st.status === 'completed' && st.result) {
            localStorage.removeItem(WS_ACTIVE_JOB_KEY)
            const r = st.result as { worksheetId?: string; worksheetMarkdown?: string; addedCount?: number; questionIds?: string[]; solvedCount?: number; totalEssayCount?: number; pendingCount?: number }
            setWorksheetMarkdown(r.worksheetMarkdown ?? worksheetMarkdown)
            setWorksheetId(r.worksheetId ?? worksheetId)
            setWsStepByStepQuestionIds(r.questionIds ?? [])
            resetWorksheetEditState()
            if (r.worksheetId) {
              if (jobType === 'solve_sgk_essays') void triggerWorksheetVerify(r.worksheetId, storedCurriculumMarkdown)
              if (jobType === 'parse_sgk_extract') void startSolveSgkEssaysJob(r.worksheetId, storedCurriculumMarkdown, true)
            }
            if (storedCurriculumId) {
              const wsRes = await getWorksheetsByCurriculumId(storedCurriculumId)
              if (wsRes && 'items' in wsRes) setCurriculumWorksheets(compactWorksheetList((wsRes.items ?? []) as CurriculumWorksheetListItem[]))
            }
            setWsStepByStepExpanded(true)
            toast({
              title: tr('Thành công!', 'Success!', '成功！', '成功', '성공!'),
              description: jobType === 'parse_sgk_extract'
                ? tr('Đã thêm', 'Added', '已添加', '追加しました', '추가됨') + ` ${r.addedCount ?? 0} ${tr('câu vào phiếu', 'questions to worksheet', '道题到练习', '問を追加', '문항 추가됨')}`
                : jobType === 'solve_sgk_essays'
                  ? `${tr('Đã giải', 'Solved', '已解答', '解答済み', '풀이 완료')} ${r.solvedCount ?? 0}/${r.totalEssayCount ?? 0}`
                : tr('Phiếu bài tập đã tạo và lưu.', 'Worksheet created and saved.', '练习已创建并保存。', '作成して保存しました。', '생성 후 저장했습니다.'),
              duration: 3000,
            })
            scrollToWorksheetSection()
            break
          }
          if (st.status === 'failed') {
            localStorage.removeItem(WS_ACTIVE_JOB_KEY)
            toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: st.error || tr('Xử lý thất bại', 'Processing failed', '处理失败', '処理失敗', '처리 실패'), variant: 'destructive' })
            break
          }
          await new Promise((r) => setTimeout(r, 3000))
        }
        setSgkLoading(false)
        setWsStepByStepLoading(false)
      }
      void doResume()
    } catch {
      localStorage.removeItem(WS_ACTIVE_JOB_KEY)
    }
  }, [pollJobStatus, startSolveSgkEssaysJob, triggerWorksheetVerify, tr, worksheetId, worksheetMarkdown])

  const handleParseSgk = async () => {
    if (sgkSubmitLockRef.current) return
    if (sgkImages.length === 0) {
      toast({ title: tr('Chọn ảnh', 'Select images', '选择图片', '画像を選択', '이미지 선택'), description: tr('Vui lòng chọn ảnh trang bài tập để nhận dạng dạng bài.', 'Please select an exercise-page photo so the exercise type can be read.', '请选择练习页图片以识别题型。', '問題の型を読むため、練習ページの写真を選んでください。', '문제 유형을 읽도록 연습 페이지 사진을 선택해 주세요.'), variant: 'destructive' })
      return
    }
    if (!curriculumMarkdown.trim()) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Vui lòng tạo giáo trình trước.', 'Please create curriculum first.', '请先创建课程。', '先にカリキュラムを作成してください。', '먼저 교육과정을 만드세요.'), variant: 'destructive' })
      return
    }
    sgkSubmitLockRef.current = true
    setSgkLoading(true)
    const fd = new FormData()
    sgkImages.forEach((f) => fd.append('images', f))
    fd.append('topic', displayTopic)
    fd.append('subjectId', subjectId)
    fd.append('gradeLevelId', gradeLevelId)
    fd.append('curriculumMarkdown', curriculumMarkdown)
    if (curriculumId) fd.append('curriculumId', curriculumId)
    if (worksheetId) fd.append('worksheetId', worksheetId)
    try {
      const res = await fetch('/api/worksheet-extract-sgk', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (data.error) {
        toast({
          title: data.code === 'INSUFFICIENT_CREDITS'
            ? tr('Không đủ credits', 'Not enough credits', '积分不足', 'クレジット不足', '크레딧 부족')
            : tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
          description: data.code === 'INSUFFICIENT_CREDITS' ? insufficientCreditDescription(data) : data.error,
          variant: 'destructive',
        })
        return
      }
      const jobId = data.jobId
      if (!jobId) {
        toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: 'Không nhận được jobId', variant: 'destructive' })
        return
      }
      try {
        localStorage.setItem(WS_ACTIVE_JOB_KEY, JSON.stringify({ jobId, type: 'parse_sgk_extract', curriculumId, curriculumMarkdown }))
      } catch {}
      toast({
        title: tr('Đang xử lý nền', 'Processing in background', '后台处理中', 'バックグラウンド処理中', '백그라운드 처리 중'),
        description: tr('Bạn có thể đóng trang. Quay lại để xem kết quả.', 'You can close the page. Return to see results.', '可关闭页面，稍后查看结果。', 'ページを閉じても大丈夫。後で結果を確認。', '페이지를 닫아도 됩니다. 나중에 결과 확인.'),
        duration: 5000,
      })
      setSgkImages([])
      if (sgkInputRef.current) sgkInputRef.current.value = ''
      while (true) {
        const st = await pollJobStatus(jobId)
        if (st.status === 'completed' && st.result) {
          const r = st.result as { worksheetId?: string; worksheetMarkdown?: string; addedCount?: number }
          try { localStorage.removeItem(WS_ACTIVE_JOB_KEY) } catch {}
          setWorksheetMarkdown(r.worksheetMarkdown ?? worksheetMarkdown)
          setWorksheetId(r.worksheetId ?? worksheetId)
          resetWorksheetEditState()
          if (r.worksheetId) {
            void startSolveSgkEssaysJob(r.worksheetId, curriculumMarkdown)
          }
          if (curriculumId) {
            const wsRes = await getWorksheetsByCurriculumId(curriculumId)
            if (wsRes && 'items' in wsRes) setCurriculumWorksheets(compactWorksheetList((wsRes.items ?? []) as CurriculumWorksheetListItem[]))
          }
          toast({
            title: tr('Thành công!', 'Success!', '成功！', '成功', '성공!'),
            description: tr('Đã tách', 'Extracted', '已提取', '抽出済み', '추출 완료') + ` ${r.addedCount ?? 0} ${tr('câu vào phiếu', 'questions to worksheet', '道题到练习', '問を追加', '문항 추가됨')}`,
            duration: 3000,
          })
          setWsAiQuotaNonce((n) => n + 1)
          scrollToWorksheetSection()
          break
        }
        if (st.status === 'failed') {
          try { localStorage.removeItem(WS_ACTIVE_JOB_KEY) } catch {}
          toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: st.error || tr('Xử lý thất bại', 'Processing failed', '处理失败', '処理失敗', '처리 실패'), variant: 'destructive' })
          break
        }
        await new Promise((r) => setTimeout(r, 3000))
      }
    } finally {
      sgkSubmitLockRef.current = false
      setSgkLoading(false)
    }
  }

  const runCreateStepRows = async () => {
    if (wsStepByStepSubmitLockRef.current) return
    if (!curriculumMarkdown.trim()) {
      toast({ title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'), description: tr('Vui lòng tạo giáo trình trước.', 'Please create curriculum first.', '请先创建课程。', '先にカリキュラムを作成してください。', '먼저 교육과정을 만드세요.'), variant: 'destructive' })
      return
    }
    const quizTotal: Record<string, number> = { easy: 0, medium: 0, hard: 0 }
    const essayTotal: Record<string, number> = { 'nhan-biet': 0, 'thong-hieu': 0, 'van-dung-thap': 0, 'van-dung-cao': 0, 'thuc-te': 0 }
    for (const d of WS_QUIZ_DIFFS) quizTotal[d] = (wsStepByStepCounts?.quiz?.[d] ?? 0) + (wsStepByStepSessionCounts.quiz?.[d] ?? 0)
    for (const d of WS_ESSAY_BLOOMS) essayTotal[d] = (wsStepByStepCounts?.essay?.[d] ?? 0) + (wsStepByStepSessionCounts.essay?.[d] ?? 0)
    const batch = wsStepRows
      .map((row) => {
        const totals = row.kind === 'quiz' ? quizTotal : essayTotal
        const slots = Math.max(0, wsStepCap(row.kind) - (totals[row.difficulty] ?? 0))
        const count = Math.max(0, Math.min(Math.floor(row.count) || 0, wsStepBatchMax(row.kind), slots))
        return { ...row, count }
      })
      .filter((row) => row.count > 0)
    if (batch.length === 0) {
      toast({
        title: tr('Lỗi', 'Error', '错误', 'エラー', '오류'),
        description: tr('Nhập số câu ≥ 1 cho ít nhất một loại.', 'Enter a count ≥ 1 for at least one type.', '至少一种题型的题数≥1。', '少なくとも1種類は1問以上。', '최소 한 유형은 1문항 이상 입력하세요.'),
        variant: 'destructive',
      })
      return
    }
    wsStepByStepSubmitLockRef.current = true
    setWsStepByStepLoading(true)
    setWsStepByStepQuestionIds([])
    let lessonTopics: string[] | undefined
    if (curriculumId) {
      const curRes = await getCurriculumById(curriculumId)
      const c = curRes?.curriculum as { lesson_topics?: string[] } | undefined
      lessonTopics = Array.isArray(c?.lesson_topics) && c.lesson_topics.length >= 1 ? c.lesson_topics : undefined
    }
    const sessionQuiz: Record<string, number> = {
      easy: wsStepByStepSessionCounts.quiz?.easy ?? 0,
      medium: wsStepByStepSessionCounts.quiz?.medium ?? 0,
      hard: wsStepByStepSessionCounts.quiz?.hard ?? 0,
    }
    const sessionEssay: Record<string, number> = {
      'nhan-biet': wsStepByStepSessionCounts.essay?.['nhan-biet'] ?? 0,
      'thong-hieu': wsStepByStepSessionCounts.essay?.['thong-hieu'] ?? 0,
      'van-dung-thap': wsStepByStepSessionCounts.essay?.['van-dung-thap'] ?? 0,
      'van-dung-cao': wsStepByStepSessionCounts.essay?.['van-dung-cao'] ?? 0,
      'thuc-te': wsStepByStepSessionCounts.essay?.['thuc-te'] ?? 0,
    }
    let finished = 0
    let lastWorksheetId: string | null = null
    const report: WsCreateReportRow[] = []
    let stopRest = false
    const notSentReason = tr(
      'Chưa gửi. Cần tạo lại.',
      'Not sent. Create again.',
      '未发送。需要重新创建。',
      '未送信。再作成が必要。',
      '보내지 않음. 다시 만들어야 합니다.'
    )
    try {
      for (let i = 0; i < batch.length; i++) {
        const row = batch[i]
        const label = `${stepKindLabel(row.kind)} ${stepDiffLabel(row.kind, row.difficulty)}`
        const counted = `${row.count} ${label}`
        if (stopRest) {
          report.push({
            id: row.id,
            kind: row.kind,
            difficulty: row.difficulty,
            label,
            requested: row.count,
            created: 0,
            status: 'skipped',
            reason: notSentReason,
          })
          continue
        }
        setWsStepByStepStatus(tr(
          `Đang tạo ${counted} (${i + 1}/${batch.length})...`,
          `Creating ${counted} (${i + 1}/${batch.length})...`,
          `正在创建 ${counted}（${i + 1}/${batch.length}）...`,
          `${counted} を作成中（${i + 1}/${batch.length}）...`,
          `${counted} 생성 중 (${i + 1}/${batch.length})...`
        ))
        const res = await fetch('/api/worksheet-submit-job', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: row.kind === 'quiz' ? 'quiz' : 'essay',
            count: row.count,
            curriculumMarkdown,
            topic: displayTopic,
            subjectId,
            gradeLevelId,
            curriculumId,
            lessonTopics,
            difficulty: row.difficulty,
            sessionQuizCountByDiff: sessionQuiz,
            sessionEssayCountByBloom: sessionEssay,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (data.error) {
          const creditStop = data.code === 'INSUFFICIENT_CREDITS'
          report.push({
            id: row.id,
            kind: row.kind,
            difficulty: row.difficulty,
            label,
            requested: row.count,
            created: 0,
            status: 'failed',
            reason: creditStop ? insufficientCreditDescription(data) || String(data.error || '') : String(data.error),
          })
          if (creditStop) stopRest = true
          continue
        }
        const jobId = data.jobId
        if (!jobId) {
          report.push({
            id: row.id,
            kind: row.kind,
            difficulty: row.difficulty,
            label,
            requested: row.count,
            created: 0,
            status: 'failed',
            reason: tr('Không nhận được job.', 'No job id returned.', '未收到任务编号。', 'ジョブIDが返りませんでした。', '작업 번호를 받지 못했습니다.'),
          })
          continue
        }
        try {
          localStorage.setItem(WS_ACTIVE_JOB_KEY, JSON.stringify({ jobId, type: row.kind === 'quiz' ? 'step_by_step_quiz' : 'step_by_step_essay', curriculumId, curriculumMarkdown }))
        } catch {}
        if (i === 0) {
          toast({
            title: tr('Đang xử lý nền', 'Processing in background', '后台处理中', 'バックグラウンド処理中', '백그라운드 처리 중'),
            description: tr('Bạn có thể đóng trang. Quay lại để xem kết quả.', 'You can close the page. Return to see results.', '可关闭页面，稍后查看结果。', 'ページを閉じても大丈夫。後で結果を確認。', '페이지를 닫아도 됩니다. 나중에 결과 확인.'),
            duration: 5000,
          })
        }
        let outcome: WsCreateReportRow | null = null
        while (true) {
          const st = await pollJobStatus(jobId)
          if (st.status === 'completed' && st.result) {
            try { localStorage.removeItem(WS_ACTIVE_JOB_KEY) } catch {}
            const r = st.result as { worksheetId?: string; worksheetMarkdown?: string; questionIds?: string[] }
            const created = Array.isArray(r.questionIds) ? r.questionIds.length : 0
            setWorksheetMarkdown(r.worksheetMarkdown ?? '')
            setWorksheetId(r.worksheetId ?? null)
            setWsStepByStepQuestionIds(r.questionIds ?? [])
            resetWorksheetEditState()
            lastWorksheetId = r.worksheetId ?? lastWorksheetId
            if (created > 0) {
              if (row.kind === 'quiz') sessionQuiz[row.difficulty] = (sessionQuiz[row.difficulty] ?? 0) + created
              else sessionEssay[row.difficulty] = (sessionEssay[row.difficulty] ?? 0) + created
              setWsStepByStepSessionCounts({ quiz: { ...sessionQuiz }, essay: { ...sessionEssay } })
              finished += 1
            }
            outcome = {
              id: row.id,
              kind: row.kind,
              difficulty: row.difficulty,
              label,
              requested: row.count,
              created,
              status: created > 0 ? 'created' : 'failed',
              reason: created >= row.count
                ? ''
                : created > 0
                  ? tr(
                    `Chỉ tạo được ${created}/${row.count} câu.`,
                    `Only ${created}/${row.count} were created.`,
                    `只创建了 ${created}/${row.count} 题。`,
                    `${row.count}問中${created}問だけ作成されました。`,
                    `${row.count}문항 중 ${created}문항만 만들었습니다.`
                  )
                  : tr('Job xong nhưng không có câu nào.', 'Job finished with no questions.', '任务完成但没有题目。', 'ジョブは完了しましたが問題がありません。', '작업은 끝났지만 문항이 없습니다.'),
            }
            break
          }
          if (st.status === 'failed') {
            try { localStorage.removeItem(WS_ACTIVE_JOB_KEY) } catch {}
            outcome = {
              id: row.id,
              kind: row.kind,
              difficulty: row.difficulty,
              label,
              requested: row.count,
              created: 0,
              status: 'failed',
              reason: st.error || tr('Xử lý thất bại', 'Processing failed', '处理失败', '処理失敗', '처리 실패'),
            }
            break
          }
          await new Promise((resolve) => setTimeout(resolve, 3000))
        }
        if (outcome) report.push(outcome)
      }
      setWsCreateReport(report)
      if (finished > 0) {
        if (lastWorksheetId) void triggerWorksheetVerify(lastWorksheetId, curriculumMarkdown)
        if (curriculumId) {
          const wsRes = await getWorksheetsByCurriculumId(curriculumId)
          if (wsRes && 'items' in wsRes) setCurriculumWorksheets(compactWorksheetList((wsRes.items ?? []) as CurriculumWorksheetListItem[]))
          fetch(`/api/worksheet-question-counts?curriculumId=${encodeURIComponent(curriculumId)}`)
            .then((r) => r.json())
            .then((d) => { if (d.quiz && d.essay) setWsStepByStepCounts({ quiz: d.quiz, essay: d.essay }) })
            .catch(() => {})
        }
        setWsStepByStepExpanded(true)
        setWsStepByStepSessionCounts({ quiz: {}, essay: {} })
        setWsAiQuotaNonce((n) => n + 1)
        scrollToWorksheetSection()
      }
      const made = report.filter((row) => row.created > 0).length
      const missing = report.filter((row) => row.created < row.requested).length
      toast({
        title: missing === 0
          ? tr('Thành công!', 'Success!', '成功！', '成功', '성공!')
          : tr('Báo cáo đã có', 'Report ready', '报告已出', '報告ができました', '보고서가 준비되었습니다'),
        description: tr(
          `Đã tạo ${made} loại. Cần tạo lại ${missing} loại.`,
          `Created ${made} types. ${missing} types need another run.`,
          `已创建 ${made} 种。还有 ${missing} 种需要重做。`,
          `${made}種類を作成。${missing}種類は再作成が必要。`,
          `${made}유형을 만들었습니다. ${missing}유형은 다시 만들어야 합니다.`
        ),
        duration: 6000,
      })
    } finally {
      wsStepByStepSubmitLockRef.current = false
      setWsStepByStepLoading(false)
      setWsStepByStepStatus('')
    }
  }

  const renderWorksheetSection = (type: 'quiz' | 'essay', emptyLabel: string) => {
    const blocks = worksheetEditBlocks
      .map((block, globalIdx) => ({ block, globalIdx }))
      .filter((item) => item.block.type === type)
    if (!blocks.length) return emptyLabel
    return (
      <div className="space-y-3">
        {blocks.map(({ block, globalIdx }) => {
          const questionId = worksheetQuestionIdForBlock(
            worksheetEditBlocks,
            globalIdx,
            worksheetQuestionIds,
            worksheetQuestionTypes
          )
          const proposal = worksheetProposalById.get(questionId)
          if (proposal && (!proposal.type || proposal.type === type)) {
            return (
              <WorksheetQuestionCompare
                key={proposal.questionId}
                item={proposal}
                locale={uiLocale}
                busy={worksheetProposalBusyId === proposal.questionId}
                onVote={(choice) => void voteWorksheetProposal(proposal.questionId, choice)}
              />
            )
          }
          const text = latexToReadable(stripWorksheetAnswerSections(block.content)).trim()
          if (!text) return null
          return (
            <div key={`${type}-${globalIdx}`} className="whitespace-pre-wrap">
              {text}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <>
      <Toaster />
      <Dialog open={wsCreateReport !== null} onOpenChange={(open) => { if (!open) setWsCreateReport(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{tr('Báo cáo lần tạo này', 'This run', '本次创建报告', '今回の作成報告', '이번 생성 보고')}</DialogTitle>
          </DialogHeader>
          {wsCreateReport ? <WorksheetCreateReport report={wsCreateReport} tr={tr} onFillRetry={(rows) => { setWsStepRows(rows); setWsCreateReport(null) }} /> : null}
        </DialogContent>
      </Dialog>
      <TeachClassDialog
        open={isTeachClassDialogOpen(teachDialog)}
        loading={teachClassLoading}
        classes={teachClasses}
        locale={uiLocale}
        labels={{
          title: tr('Chọn lớp để lên lớp', 'Choose a class to teach', '选择上课班级', '授業するクラスを選択', '수업할 학급 선택'),
          lead: tr(
            'Chỉ hiện lớp cùng khối với giáo trình này. Tiết gắn vào môn của cô trong lớp đã chọn. Học sinh mở lại để ôn. Lớp khác đã gắn vẫn giữ.',
            'Only classes in the same grade as this curriculum are listed. The lesson attaches to your subject in the chosen class. Students can review it. Other classes stay attached.',
            '只显示与本课程同一年级的班级。课时挂到所选班级里你的科目。学生可以复习。其他班级仍然保留。',
            'このカリキュラムと同じ学年のクラスだけ表示します。授業は選んだクラスの担当教科に付きます。生徒は復習できます。他のクラスはそのままです。',
            '이 교육과정과 같은 학년의 학급만 표시합니다. 차시는 고른 학급의 담당 과목에 붙습니다. 학생은 복습할 수 있습니다. 다른 학급은 그대로입니다.'
          ),
          loading: tr('Đang tải lớp…', 'Loading classes…', '正在加载班级…', 'クラスを読み込み中…', '학급 불러오는 중…'),
          autoReviewNote: tr(
            'Ghi chú: Chọn lớp sẽ tự động gắn bài ôn tập tương tác của tiết này vào mục Việc cần làm và gửi thông báo cho tất cả học sinh lớp đó.',
            'Note: Selecting a class automatically assigns this lesson’s interactive review as a to-do item and notifies all students in that class.',
            '提示：选择班级后，系统会自动将该课时的互动复习加入待办事项并通知该班全体学生。',
            'メモ：クラスを選ぶと、この時間のインタラクティブ復習が自動的に課題として追加され、クラスの生徒全員に通知されます。',
            '안내: 학급을 선택하면 이 차시의 인터랙티브 복습이 할 일로 자동 배정되고 해당 학급 모든 학생에게 알림이 전송됩니다.'
          ),
          skip: tr('Chỉ mở slide', 'Open slides only', '只打开幻灯片', 'スライドだけ開く', '슬라이드만 열기'),
        }}
        onPick={(classId) => finishTeachOpen(classId)}
        onSkip={() => finishTeachOpen(null)}
      />
      <Dialog open={lessonSelectOpen} onOpenChange={handleLessonSelectOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{tr('Chọn tiết để mở', 'Choose lesson to open', '选择要打开的课时', '開く授業を選択', '열 과차시 선택')}</DialogTitle>
          </DialogHeader>
          <div className="flex items-start gap-2 rounded-xl border border-emerald-300/80 bg-emerald-50/85 px-3 py-2 text-xs leading-relaxed text-emerald-950 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-100">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
            <span>
              {tr(
                'Ghi chú: Khi mở tiết và chọn lớp đang dạy, hệ thống sẽ tự động gắn bài ôn tập tương tác của tiết này cho tất cả học sinh lớp đó.',
                'Note: When you open a lesson and select a class, the interactive review for this lesson is automatically assigned to all students in that class.',
                '提示：打开课时并选择上课班级后，系统会自动将该课时的互动复习布置给该班全体学生。',
                'メモ：授業を開いてクラスを選ぶと、この時間のインタラクティブ復習がそのクラスの生徒全員に自動で割り当てられます。',
                '안내: 차시를 열고 학급을 선택하면 이 차시의 인터랙티브 복습이 해당 학급 모든 학생에게 자동으로 배정됩니다.'
              )}
            </span>
          </div>
          {lessonPreparingGroupId && (
            <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700/80 dark:bg-amber-950/30 dark:text-amber-200">
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>
                {tr(
                  `Đang tải dữ liệu tiết ${lessonPreparingLessonNo ?? ''}. Vui lòng chờ...`,
                  `Loading lesson ${lessonPreparingLessonNo ?? ''} data. Please wait...`,
                  `正在加载第 ${lessonPreparingLessonNo ?? ''} 课时数据，请稍候...`,
                  `${lessonPreparingLessonNo ?? ''}時のデータを読み込み中です。お待ちください...`,
                  `${lessonPreparingLessonNo ?? ''}차시 데이터를 불러오는 중입니다. 잠시만 기다려 주세요...`,
                )}
              </span>
            </div>
          )}
          <div className="max-h-[56vh] space-y-2 overflow-y-auto py-1">
            {lessonGroups.map((group) => (
              <div key={group.id} className="flex items-stretch gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto flex-1 justify-start border-slate-400/80 bg-slate-100 text-slate-900 hover:bg-slate-200 hover:border-slate-500 focus-visible:ring-2 focus-visible:ring-slate-500 px-3 py-2 text-left dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:hover:border-slate-500"
                  onClick={() => handleLessonChoose(group.id)}
                  disabled={!!lessonPreparingGroupId}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-semibold">
                      {tr(
                        `Tiết ${group.lessonNo}`,
                        `Lesson ${group.lessonNo}`,
                        `第 ${group.lessonNo} 课时`,
                        `第${group.lessonNo}時`,
                        `${group.lessonNo}차시`,
                      )}
                    </span>
                    <span className="text-xs text-slate-700 dark:text-slate-300">
                      {tr(
                        lessonPreparingGroupId === group.id
                          ? 'Đang tải...'
                          : `${group.indices.length} slide`,
                        lessonPreparingGroupId === group.id
                          ? 'Loading...'
                          : `${group.indices.length} slides`,
                        lessonPreparingGroupId === group.id
                          ? '加载中...'
                          : `${group.indices.length} 张幻灯片`,
                        lessonPreparingGroupId === group.id
                          ? '読み込み中...'
                          : `${group.indices.length} 枚`,
                        lessonPreparingGroupId === group.id
                          ? '불러오는 중...'
                          : `${group.indices.length} 슬라이드`,
                      )}
                    </span>
                  </div>
                </Button>
                {curriculumId ? (
                  <>
                    <a
                      href={`/giao-trinh/lo-trinh?curriculum=${encodeURIComponent(curriculumId)}&lesson=${group.lessonNo}`}
                      className="inline-flex shrink-0 items-center rounded-md border border-emerald-400/80 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100 dark:hover:bg-emerald-950"
                      title={tr('Lộ trình ôn tập tương tác cho tiết này', 'Interactive review path for this lesson', '本课时互动复习路径', 'この時間のインタラクティブ復習', '이 차시의 인터랙티브 복습')}
                    >
                      {tr('Ôn tương tác', 'Review', '互动复习', '復習', '복습')}
                    </a>
                    <a
                      href={`/tro-choi?curriculum=${encodeURIComponent(curriculumId)}&lesson=${group.lessonNo}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-400/80 bg-rose-50 px-2.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-100 dark:hover:bg-rose-950"
                      title={tr('Mở trò chơi trên lớp cho tiết này (chọn lớp để gắn)', 'Launch classroom game for this lesson (select a class)', '为本课时开启课堂游戏（需选择班级）', 'この時間の授業ゲームを開始（クラス選択）', '이 차시의 수업 게임 시작 (학급 선택)')}
                    >
                      <Gamepad2 className="h-3.5 w-3.5" aria-hidden />
                      {tr('Trò chơi', 'Game', '游戏', 'ゲーム', '게임')}
                    </a>
                  </>
                ) : null}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <CurriculumExerciseListDialog
        open={exerciseListOpen}
        onOpenChange={setExerciseListOpen}
        curriculumId={curriculumId}
        tr={tr}
      />
      <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 md:space-y-6">
        <HubPlanStepBanner />
        <div ref={pageHeaderRef} className="text-center">
          <h1 className="text-xl font-bold text-foreground md:text-2xl">
            {tr('Tạo giáo trình bằng AI', 'AI Curriculum Creator', 'AI 课程创建', 'AI カリキュラム作成', 'AI 교육과정 생성')}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base px-1">
            {tr(
              'Chọn môn học, cấp độ, nhập chủ đề. AI tạo giáo trình chi tiết cho giáo viên.',
              'Select subject, grade level, enter topic. AI creates detailed curriculum for teachers.',
              '选择科目、年级，输入主题。AI 为教师创建详细课程。',
              '科目・学年を選択し、主題を入力。AIが教師向けの詳細カリキュラムを作成。',
              '과목, 학년 선택, 주제 입력. AI가 교사를 위한 상세 교육과정 생성.'
            )}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center max-sm:[&_button]:min-h-10 max-sm:[&_a]:min-h-10 max-sm:[&_button]:w-full max-sm:[&_a]:w-full">
            <Button
              variant={featureSection === 'create' ? 'default' : 'outline'}
              size="sm"
              className="gap-1.5"
              onClick={() => setFeatureSection('create')}
            >
              <Sparkles className="h-4 w-4" />
              {tr('Tạo giáo trình mới', 'Create curriculum', '创建课程', 'カリキュラム作成', '교육과정 생성')}
            </Button>
            <Button
              variant={featureSection === 'library' ? 'default' : 'outline'}
              size="sm"
              className="gap-1.5"
              onClick={() => { setFeatureSection('library'); setShowBrowse(true) }}
            >
              <FolderOpen className="h-4 w-4" />
              {tr('Giáo trình của tôi', 'My curricula', '我的课程', 'マイカリキュラム', '내 교육과정')}
              {curriculaList.length > 0 ? (
                <span className="ml-0.5 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold leading-none text-violet-700 dark:bg-violet-900/60 dark:text-violet-200">
                  {curriculaList.length}
                </span>
              ) : null}
            </Button>
            {!isEmbeddedOverlay ? (
              <>
                <Button variant="outline" size="sm" className="gap-1.5" asChild>
                  <Link href="/lop">
                    <Users className="h-4 w-4" />
                    {tr('Lớp học', 'Classes', '班级管理', 'クラス', '학급')}
                  </Link>
                </Button>
                <Button
                  variant={featureSection === 'exam' ? 'default' : 'outline'}
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setFeatureSection('exam')}
                >
                  <FileQuestion className="h-4 w-4" />
                  {tr('Tạo bài thi', 'Create exam', '创建测验', 'テスト作成', '시험 생성')}
                </Button>
                <Button
                  variant={featureSection === 'homework' ? 'default' : 'outline'}
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setFeatureSection('homework')}
                >
                  <NotebookPen className="h-4 w-4" />
                  {tr('Tạo bài tập về nhà', 'Create homework', '创建家庭作业', '宿題を作成', '숙제 만들기')}
                </Button>
                <Button variant="outline" size="sm" className="gap-1.5 border-rose-300/80 bg-rose-50/70 text-rose-900 hover:bg-rose-100/80 dark:border-rose-700/60 dark:bg-rose-950/35 dark:text-rose-100 dark:hover:bg-rose-950/60" asChild>
                  <Link href="/tro-choi">
                    <Gamepad2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    {tr('Trò chơi trên lớp', 'Classroom games', '课堂游戏', '授業ゲーム', '수업 게임')}
                  </Link>
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {featureSection === 'library' && (
        <Card className="border shadow-sm border-slate-200/80 dark:border-slate-700/50">
          <CardHeader className="py-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-violet-600" />
                {tr('Kho giáo trình', 'Curriculum library', '课程库', 'カリキュラムライブラリ', '교육과정 라이브러리')}
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowBrowse(!showBrowse)}>
                {showBrowse ? tr('Thu gọn', 'Collapse', '收起', '閉じる', '접기') : tr('Xem kho', 'Browse library', '浏览库', 'ライブラリを見る', '라이브러리 보기')}
              </Button>
            </div>
            <CardDescription className="text-xs">
              {tr('Danh sách đầy đủ giáo trình. Lọc theo môn học và lớp bên dưới. Mỗi giáo trình gồm: nội dung, phiếu bài tập, slide bài giảng.', 'Full curriculum list. Filter by subject and grade below. Each curriculum includes: content, worksheets, slides.', '完整课程列表。下方按科目和年级筛选。每个课程包含：内容、练习、幻灯片。', '全カリキュラム一覧。下で科目・学年でフィルター。各カリキュラムに：内容・ワークシート・スライド。', '전체 교육과정 목록. 아래에서 과목·학년으로 필터. 각 교육과정: 내용·워크시트·슬라이드.')}
            </CardDescription>
          </CardHeader>
          {showBrowse && (
            <CardContent className="pt-0 space-y-4">
              {browseLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-8 w-8 text-violet-500 animate-spin" />
                </div>
              ) : (
                <div>
                  <div className="flex flex-wrap items-center gap-2.5 mb-3">
                    <div className="relative min-w-[200px] flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="search"
                        value={browseKeyword}
                        onChange={(e) => setBrowseKeyword(e.target.value)}
                        placeholder={tr(
                          'Tìm nhanh tên giáo trình, chủ đề, số bài…',
                          'Search curriculum name, topic, lesson #…',
                          '搜索课程名称、主题、课号…',
                          '教材名・主題・課番号で検索…',
                          '교육과정명, 주제, 차시 검색…'
                        )}
                        className="h-8 pl-8 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                        {tr('Lọc môn', 'Filter subject', '筛选科目', '科目でフィルター', '과목 필터')}:
                      </label>
                      <select
                        value={browseSubjectFilter}
                        onChange={(e) => setBrowseSubjectFilter(e.target.value)}
                        className="h-8 rounded-md border border-input bg-background px-2 py-1 text-xs min-w-[120px]"
                      >
                        <option value="">{tr('Tất cả', 'All', '全部', 'すべて', '전체')}</option>
                        {SUBJECTS.filter((s) => s.id !== 'khac').map((s) => (
                          <option key={s.id} value={s.id}>
                            {uiLocale === 'en' ? s.labelEn : s.labelVi}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                        {tr('Lọc lớp', 'Filter grade', '筛选年级', '学年でフィルター', '학년 필터')}:
                      </label>
                      <select
                        value={browseGradeFilter}
                        onChange={(e) => setBrowseGradeFilter(e.target.value)}
                        className="h-8 rounded-md border border-input bg-background px-2 py-1 text-xs min-w-[120px]"
                      >
                        <option value="">{tr('Tất cả', 'All', '全部', 'すべて', '전체')}</option>
                        <GradeLevelOptions locale={uiLocale} />
                      </select>
                    </div>
                  </div>
                  {(() => {
                    const kw = browseKeyword.trim().toLowerCase()
                    const visibleCurricula = kw
                      ? curriculaList.filter((c) => {
                          const subjObj = SUBJECTS.find((s) => s.id === c.subject_id)
                          const subjText = subjObj ? (uiLocale === 'en' ? subjObj.labelEn : subjObj.labelVi) : c.subject_id
                          const gradeText = gradeLevelLabel(c.grade_level_id, uiLocale)
                          const lessonText = c.lesson_number != null ? `bài ${c.lesson_number} ${c.lesson_number}` : ''
                          return `${c.topic} ${subjText} ${gradeText} ${lessonText}`.toLowerCase().includes(kw)
                        })
                      : curriculaList
                    return (
                      <>
                        <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" />
                          {tr('Giáo trình', 'Curricula', '课程', 'カリキュラム', '교육과정')} ({visibleCurricula.length})
                          {(browseSubjectFilter || browseGradeFilter || kw) && (
                            <span className="text-muted-foreground/80">
                              — {tr('đang lọc', 'filtered', '已筛选', 'フィルター中', '필터됨')}
                            </span>
                          )}
                        </p>
                        <div className="max-h-[62vh] overflow-y-auto space-y-1.5 rounded-lg border p-2 bg-slate-50/50 dark:bg-slate-900/30">
                          {visibleCurricula.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-6 text-center">
                              {browseSubjectFilter || browseGradeFilter || kw
                                ? tr('Không có giáo trình phù hợp bộ lọc. Thử bỏ lọc hoặc tạo mới.', 'No curricula match filter. Try removing filter or create new.', '没有符合筛选的课程。尝试移除筛选或新建。', 'フィルターに一致するカリキュラムがありません。', '필터에 맞는 교육과정 없음. 필터 해제 또는 새로 만들기.')
                                : tr('Chưa có giáo trình nào. Bấm "Tạo giáo trình mới" để bắt đầu!', 'No curricula yet. Click "Create curriculum" to start!', '暂无课程。点击“创建课程”开始！', 'カリキュラムがありません。新規作成から始めましょう！', '교육과정이 없습니다. 새로 만들기를 눌러 시작하세요!')}
                            </p>
                          ) : (
                            visibleCurricula.map((c) => {
                              const rowLessonNo = parseCurriculumLessonNumber(c.lesson_number ?? '')
                              const rowLessonLabel = rowLessonNo != null ? formatCurriculumLessonNoDisplay(rowLessonNo) : null
                              const subjObj = SUBJECTS.find((s) => s.id === c.subject_id)
                              const subjLabel = subjObj ? (uiLocale === 'en' ? subjObj.labelEn : subjObj.labelVi) : c.subject_id
                              const gradeText = gradeLevelLabel(c.grade_level_id, uiLocale)
                              return (
                              <div
                                key={c.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => void handleLoadCurriculum(c.id)}
                                onKeyDown={(e) => e.key === 'Enter' && void handleLoadCurriculum(c.id)}
                                className="flex flex-wrap sm:flex-nowrap items-center gap-2 group cursor-pointer rounded-lg border border-transparent bg-background/70 px-2 py-2 hover:border-violet-200 hover:bg-violet-50/70 dark:hover:border-violet-800 dark:hover:bg-violet-900/30 transition-colors"
                              >
                                <div className="flex-1 min-w-0 text-left text-sm px-1">
                                  <span className="font-semibold truncate block text-foreground">{c.topic}</span>
                                  <span className="text-xs text-muted-foreground block mt-0.5">
                                    {subjLabel} · {gradeText}
                                    {rowLessonNo != null && rowLessonNo > 0 && rowLessonLabel && (
                                      <span>
                                        {' '}
                                        ·{' '}
                                        {tr(
                                          `Bài ${rowLessonLabel}`,
                                          `Lesson ${rowLessonLabel}`,
                                          `第${rowLessonLabel}课`,
                                          `第${rowLessonLabel}回`,
                                          `${rowLessonLabel}차시`
                                        )}
                                      </span>
                                    )}
                                    {c.num_lessons ? (
                                      <span>
                                        {' '}
                                        · {c.num_lessons} {tr('tiết', 'lessons', '课时', '時限', '차시')}
                                      </span>
                                    ) : null}
                                    {c.created_at && (
                                      <span className="ml-1.5">· {formatCreatedAt(c.created_at)}</span>
                                    )}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="h-8 shrink-0 gap-1 bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-700"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      void launchFirstLessonRef.current(c.id)
                                    }}
                                    title={tr('Mở thẳng Slide Tiết 1', 'Open Lesson 1 slides', '直接打开第 1 课时幻灯片', '第1時のスライドを開く', '1차시 슬라이드 열기')}
                                  >
                                    <Presentation className="h-3.5 w-3.5" />
                                    {tr('Mở Slide', 'Open Slides', '打开幻灯片', 'スライドを開く', '슬라이드 열기')}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 shrink-0 px-2.5 text-xs font-medium"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      void handleLoadCurriculum(c.id)
                                    }}
                                  >
                                    {tr('Bản chữ & Phiếu', 'Text & Sheet', '文字与练习', '本文・シート', '본문·학습지')}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 shrink-0 opacity-60 hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      void handleDeleteCurriculum(e, c.id)
                                    }}
                                    disabled={deleteLoadingId === c.id}
                                    title={tr('Xóa giáo trình', 'Delete curriculum', '删除课程', 'カリキュラムを削除', '교육과정 삭제')}
                                  >
                                    {deleteLoadingId === c.id ? (
                                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </div>
                              </div>
                              )
                            })
                          )}
                        </div>
                      </>
                    )
                  })()}
                </div>
              )}
            </CardContent>
          )}
        </Card>
        )}

        {featureSection === 'create' && step === 'INPUT' && (
          <Card
            ref={curriculumInfoCardRef}
            className={cn(
              'border shadow-sm bg-white/80 backdrop-blur border-violet-200/60',
              curriculumHelpTourOpen && currentCurriculumTourStep?.key === 'info' && 'ring-2 ring-violet-400'
            )}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-violet-600" />
                {tr('Thông tin giáo trình', 'Curriculum info', '课程信息', 'カリキュラム情報', '교육과정 정보')}
                <HelpHint
                  title={tr('Thông tin giáo trình', 'Curriculum info', '课程信息', 'カリキュラム情報', '교육과정 정보')}
                  description={tr(
                    'Nhập đủ thông tin, AI sẽ tạo giáo trình đúng môn/lớp theo chế độ bạn chọn.',
                    'Fill in the required fields and AI will generate curriculum for selected subject/grade.',
                    '填写必要信息后，AI 会按所选科目/年级生成课程。',
                    '必要項目を入力すると、選択した科目/学年に合わせてAIが作成します。',
                    '필수 정보를 입력하면 선택한 과목/학년에 맞춰 AI가 생성합니다.'
                  )}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={startCurriculumHelpTour}
                  className="ml-auto h-7 border-violet-300 text-violet-700 hover:bg-violet-100"
                >
                  <CircleHelp className="mr-1.5 h-3.5 w-3.5" />
                  {tr('Tour', 'Tour', '引导', 'ツアー', '투어')}
                </Button>
              </CardTitle>
              <CardDescription>
                {tr('Chọn môn, lớp. Tạo theo SGK (gửi ảnh sách) hoặc theo chủ đề. AI tạo giáo trình Markdown.', 'Select subject, grade. Create by textbook (upload book images) or by topic. AI generates Markdown curriculum.', '选择科目、年级。按教材（上传教材图片）或主题创建。AI 生成 Markdown 课程。', '科目・学年を選択。教科書（画像アップロード）・主題で作成。AIがMarkdownカリキュラムを生成。', '과목·학년 선택. 교과서(이미지 업로드)·주제로 생성. AI가 Markdown 교육과정 생성.')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {chargesLikeTopic ? (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  {tr(
                    `Chủ đề và sách khác nhà xuất bản trừ ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit khi không khớp bài đã lưu. Khớp thì mở bài đó, không trừ. Slide lần đầu, ảnh infographic và mỗi câu hỏi cũng trừ ngay.`,
                    `Topic lessons and other-publisher books charge ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit when no saved lesson matches. A match opens that lesson with no charge. The first slides, infographics, and every question are charged immediately.`,
                    `按主题和其他出版社教材在没有匹配课程时扣 ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} 积分。匹配则打开且不扣分。首次幻灯片、信息图和每道题也会立即扣分。`,
                    `主題と他社の教科書は、保存済みと一致しないとき ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} クレジットです。一致すれば開くだけで引きません。初回スライド、情報図、各問題も最初から引きます。`,
                    `주제와 다른 출판사 교과서는 저장된 교육과정과 맞지 않으면 ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} 크레딧입니다. 맞으면 열고 차감하지 않습니다. 첫 슬라이드, 인포그래픽, 각 문항도 바로 차감합니다.`,
                  )}
                </p>
              ) : null}
              {dailyAiQuota && !chargesLikeTopic ? (
                <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  {tr(
                    `Hôm nay còn ${dailyAiQuota.remaining}/${dailyAiQuota.limit} bài mới miễn phí AI (lần đầu slide/infographic trong bài cũng miễn phí; tạo lại hoặc từ bài thứ ${dailyAiQuota.limit + 1} trừ credit).`,
                    `Today: ${dailyAiQuota.remaining}/${dailyAiQuota.limit} free new-lesson AI slots left (first slides/infographic per lesson are free; regenerate or lesson #${dailyAiQuota.limit + 1}+ uses credits).`,
                    `今日剩余 ${dailyAiQuota.remaining}/${dailyAiQuota.limit} 个免费新课 AI 名额（课时内首次幻灯片/信息图免费；重新生成或第 ${dailyAiQuota.limit + 1} 课起扣积分）。`,
                    `本日: 無料AI枠 残り${dailyAiQuota.remaining}/${dailyAiQuota.limit}（初回スライド/インフォグラフィック無料・再生成または${dailyAiQuota.limit + 1}本目以降はクレジット）。`,
                    `오늘 무료 AI 신규 ${dailyAiQuota.remaining}/${dailyAiQuota.limit}회 남음(차시별 첫 슬라이드/인포그래픽 무료, 재생성·${dailyAiQuota.limit + 1}번째부터 크레딧).`
                  )}
                </p>
              ) : null}
              <div
                ref={curriculumCreateModeRef}
                className={cn(
                  'space-y-2 rounded-md',
                  curriculumHelpTourOpen && currentCurriculumTourStep?.key === 'mode' && 'ring-2 ring-violet-300',
                  createFieldErrorClass('mode') && 'ring-2 ring-red-400'
                )}
              >
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  {tr('Cách tạo', 'Create mode', '创建方式', '作成方法', '생성 방식')} <span className="text-red-500">*</span>
                  <HelpHint
                    title={tr('Cách tạo', 'Create mode', '创建方式', '作成方法', '생성 방식')}
                    description={tr(
                      'Theo SGK: bám theo bài số + ảnh sách. Theo chủ đề: tạo nhanh theo chủ đề tự do.',
                      'Textbook mode uses lesson number + images. Topic mode is fast generation from a free topic.',
                      '教材模式基于课号+书页图片；主题模式可按自由主题快速生成。',
                      '教科書モードは課番号+画像、主題モードは自由テーマで高速生成です。',
                      '교과서 모드는 차시+이미지, 주제 모드는 자유 주제로 빠르게 생성합니다.'
                    )}
                  />
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={createMode === 'textbook'}
                    onClick={() => {
                      setCreateMode('textbook')
                      setSimilarTopicCurricula([])
                    }}
                    className={cn(
                      'flex flex-col gap-1.5 rounded-xl border-2 p-3 text-left transition',
                      createMode === 'textbook'
                        ? 'border-emerald-500 bg-emerald-50/70 shadow-sm dark:border-emerald-600 dark:bg-emerald-950/35'
                        : 'border-border bg-background hover:border-emerald-300'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-sm font-bold text-foreground">
                        {tr(
                          'Theo Sách Giáo Khoa (Khuyên dùng)',
                          'By textbook (Recommended)',
                          '按教材（推荐）',
                          '教科書（おすすめ）',
                          '교과서(추천)'
                        )}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        {tr(
                          'Miễn phí 2 bài mới/ngày · Có sẵn 0đ',
                          '2 free/day · Cached 0',
                          '每日2篇免费 · 已有0分',
                          '毎日2本無料 · 既存0',
                          '매일 2편 무료 · 기존 0'
                        )}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {tr(
                        'Chọn Môn, Lớp, Bộ sách & Bài số. Có sẵn trong kho → mở ngay không cần ảnh; bài mới → chụp/dán trang sách để AI soạn miễn phí.',
                        'Select subject, grade, textbook & lesson #. Cached lessons open immediately without images; new lessons use book page photos.',
                        '选择科目、年级、教材与课号。已有课程免图直开；新课上传书页即可免费生成。',
                        '科目・学年・教科書・課番号を選択。保存済みは画像不要ですぐ開きます。',
                        '과목, 학년, 교과서, 차시 선택. 저장된 수업은 이미지 없이 바로 열립니다.'
                      )}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-pressed={createMode === 'topic'}
                    onClick={() => {
                      setCreateMode('topic')
                      setSimilarTopicCurricula([])
                      setLessonImages([])
                    }}
                    className={cn(
                      'flex flex-col gap-1.5 rounded-xl border-2 p-3 text-left transition',
                      createMode === 'topic'
                        ? 'border-amber-500 bg-amber-50/70 shadow-sm dark:border-amber-600 dark:bg-amber-950/35'
                        : 'border-border bg-background hover:border-amber-300'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-sm font-bold text-foreground">
                        {tr('Theo Chủ đề tự do', 'By custom topic', '按自由主题', '自由テーマで', '자유 주제로')}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                        {tr(
                          `Khớp kho 0đ · Mới ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit`,
                          `Match 0 · New ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit`,
                          `匹配0 · 新建${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)}积分`,
                          `一致0 · 新規${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)}`,
                          `일치 0 · 신규 ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)}`
                        )}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {tr(
                        'Gõ bất kỳ chủ đề chuyên đề / ôn tập nào — không cần số bài hay ảnh trang sách.',
                        'Enter any topic or review theme — no lesson # or textbook photo required.',
                        '输入任意专题或复习主题 — 无需课号或教材图片。',
                        '任意の単元・復習テーマを入力 — 課番号や写真は不要です。',
                        '원하는 주제나 복습 테마 입력 — 차시·교과서 사진 불필요.'
                      )}
                    </p>
                  </button>
                </div>
              </div>
              {createMode === 'topic' && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tr('Chủ đề', 'Topic', '主题', '主題', '주제')} <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    placeholder={tr('Ví dụ: Nguyên hàm, Tích phân, Phương trình bậc hai...', 'e.g. Antiderivative, Integral, Quadratic equation...', '例如：原函数、积分、一元二次方程...', '例：原始関数、積分、二次方程式...', '예: 부정적분, 적분, 이차방정식...')}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className={cn('bg-white/80', createFieldErrorClass('topic'))}
                  />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">{tr('Môn học', 'Subject', '科目', '科目', '과목')} <span className="text-red-500">*</span></label>
                  <ClassSubjectField
                    id="curriculum-subject"
                    t={tcClasses}
                    locale={uiLocale}
                    value={subjectId}
                    onChange={setSubjectId}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">{tr('Cấp độ', 'Grade level', '年级', '学年', '학년')} <span className="text-red-500">*</span></label>
                  <select
                    value={gradeLevelId}
                    onChange={(e) => setGradeLevelId(e.target.value)}
                    className={cn('w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm', createFieldErrorClass('grade'))}
                  >
                    <option value="">{tr('Chọn cấp độ', 'Select grade', '选择年级', '学年を選択', '학년 선택')}</option>
                    <GradeLevelOptions locale={uiLocale} currentId={gradeLevelId} />
                  </select>
                </div>
              </div>
              {createMode === 'textbook' && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">{tr('Bộ sách giáo khoa', 'Textbook set', '教材', '教科書', '교과서')} <span className="text-red-500">*</span></label>
                  <select
                    value={textbookSetId}
                    onChange={(e) => {
                      const next = e.target.value
                      setTextbookSetId(next)
                      setBookIsbn('')
                    }}
                    className={cn('w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm', createFieldErrorClass('textbook'))}
                  >
                    <option value="">{tr('Chọn bộ sách', 'Select textbook set', '选择教材', '教科書を選択', '교과서 선택')}</option>
                    {TEXTBOOK_SETS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {uiLocale === 'en' ? t.labelEn : t.labelVi}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {createMode === 'textbook' && textbookSetId === 'khac' && (
                <div className={cn('space-y-2 rounded-lg border border-dashed border-amber-300 dark:border-amber-700 p-4 bg-amber-50/40 dark:bg-amber-950/20', createFieldErrorClass('isbn'))}>
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    {tr(
                      'Mã ISBN sách (ảnh mã vạch / số / QR) *',
                      'Book ISBN (barcode / digits / QR photo) *',
                      '教材 ISBN（条码/数字/二维码 照片）*',
                      '書籍ISBN（バーコード・数字・QRの写真）*',
                      '교재 ISBN(바코드·숫자·QR 사진) *'
                    )}
                  </label>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {tr(
                      'ISBN là mã định danh sách (thường 10 hoặc 13 ký tự số), giúp hệ thống khớp đúng cuốn sách trong kho. Bạn không cần gõ tay: gửi một ảnh rõ, hệ thống dùng Gemini 2.5 Flash đọc tự động.',
                      'ISBN identifies the book (usually 10 or 13 digits) so the library matches the correct title. You do not type it: send one clear photo and Gemini 2.5 Flash reads it.',
                      'ISBN 是图书标识（通常为 10 或 13 位数字），用于在书库中准确匹配。无需手输：上传一张清晰照片，系统用 Gemini 2.5 Flash 自动识别。',
                      'ISBNは書籍の識別子（多くは10桁または13桁）で、正しい書籍と照合します。手入力不要：鮮明な写真を1枚送ればGemini 2.5 Flashが読み取ります。',
                      'ISBN은 도서 식별자(보통 10자리 또는 13자리 숫자)로 올바른 책과 매칭합니다. 직접 입력 불필요: 선명한 사진 1장을 올리면 Gemini 2.5 Flash가 읽습니다.'
                    )}
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">
                    {tr('Chụp một trong các vị trí sau (cận cảnh, đủ sáng):', 'Take a close, well-lit photo of one of:', '请任选以下一处（近拍、光线充足）：', '次のいずれかを近接・明るく撮影：', '다음 중 한 곳을 가깝고 밝게 촬영:')}
                  </p>
                  <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1 leading-relaxed">
                    <li>
                      {tr(
                        'Mã vạch thẳng (vạch đen trắng) thường ở mặt sau sách hoặc gáy — đó là mã ISBN dạng vạch.',
                        'The vertical barcode (black bars) on the back cover or spine encodes the ISBN.',
                        '封底或书脊上的竖条黑白条码即 ISBN 条码。',
                        '裏表紙や背の縦バーコード（黒い棒）にISBNが符号化されています。',
                        '뒷표지나 책등의 세로 바코드(검은 막대)에 ISBN이 인코딩되어 있습니다.'
                      )}
                    </li>
                    <li>
                      {tr(
                        'Dòng chữ “ISBN” kèm dãy số (có thể có dấu gạch) ở trang bìa sau hoặc trang bản quyền / colophon.',
                        'The printed line starting with “ISBN” and digits (sometimes with hyphens) on the copyright/imprint page or back cover.',
                        '封底或版权页上印有 “ISBN” 字样及数字（可有连字符）。',
                        '裏表紙や奥付の「ISBN」と数字列（ハイフン付きのことも）。',
                        '뒷표지나 판권면(저작권 페이지)의 "ISBN"과 숫자 줄(하이픈 포함 가능).'
                      )}
                    </li>
                    <li>
                      {tr(
                        'Mã QR in trên bìa sách (trước hoặc sau) nếu NXB có in — chụp rõ khối QR để hệ thống đọc.',
                        'A QR code printed on the cover (front or back) if the publisher added one — frame the QR clearly.',
                        '出版社印在封面（前或后）的二维码 — 请完整拍清二维码区域。',
                        '出版社が表・裏に印刷したQRコードがある場合は、QR全体がはっきり写るように。',
                        '출판사가 앞·뒤 표지에 인쇄한 QR 코드가 있으면 QR 블록 전체가 선명하게 나오게 촬영.'
                      )}
                    </li>
                  </ul>
                  <input
                    ref={isbnImageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void scanIsbnFromImageFile(e.target.files?.[0])}
                  />
                  <input
                    ref={isbnCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => void scanIsbnFromImageFile(e.target.files?.[0])}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isbnScanLoading}
                      onClick={() => isbnImageInputRef.current?.click()}
                      className="border-amber-400 text-amber-900 hover:bg-amber-100 dark:border-amber-600 dark:text-amber-100"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      {isbnScanLoading
                        ? tr('Đang đọc ISBN...', 'Reading ISBN...', '正在识别…', '読み取り中…', '인식 중…')
                        : tr('Chọn ảnh mã sách', 'Choose ISBN photo', '选择 ISBN 照片', 'ISBN写真を選択', 'ISBN 사진 선택')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isbnScanLoading}
                      onClick={() => isbnCameraInputRef.current?.click()}
                      className="border-emerald-400 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-600 dark:text-emerald-100"
                    >
                      <Camera className="h-4 w-4 mr-2" />
                      {tr('Chụp mã sách', 'Capture ISBN', '拍摄 ISBN', 'ISBNを撮影', 'ISBN 촬영')}
                    </Button>
                    {bookIsbn ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isbnScanLoading}
                        onClick={() => setBookIsbn('')}
                      >
                        {tr('Xóa ISBN đã quét', 'Clear scanned ISBN', '清除已扫 ISBN', '読み取りISBNを消去', '스캔 ISBN 지우기')}
                      </Button>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tr('Mã ISBN (tự động)', 'ISBN (auto-filled)', 'ISBN（自动）', 'ISBN（自動）', 'ISBN(자동)')}
                    </label>
                    <Input
                      type="text"
                      readOnly
                      value={bookIsbn}
                      placeholder={tr('Chưa có — gửi ảnh mã sách ở trên', 'None yet — upload ISBN photo above', '尚无 — 请上传上方 ISBN 照片', '未読取 — 上でISBN写真を送信', '없음 — 위에서 ISBN 사진 업로드')}
                      className="w-full h-9 bg-white/80 font-mono text-sm"
                    />
                  </div>
                </div>
              )}
              {createMode === 'textbook' && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tr('Bài số', 'Lesson number', '课号', '課番号', '차시 번호')} <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder={tr(
                      'Nhập số bài (1, 2 hoặc 1.5, 2.5…)',
                      'Lesson no. (1, 2 or 1.5, 2.5…)',
                      '课号（1、2 或 1.5、2.5 等）',
                      '課番号（1、2 または 1.5、2.5 など）',
                      '차시 번호 (1, 2 또는 1.5, 2.5 등)'
                    )}
                    value={lessonNumber}
                    onChange={(e) => setLessonNumber(e.target.value)}
                    className={cn('w-28 h-9 bg-white/80', createFieldErrorClass('lessonNumber'))}
                  />
                </div>
              )}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">{tr('Số tiết (1–10)', 'Lessons (1–10)', '课时 (1–10)', '時限 (1–10)', '차시 (1–10)')} <span className="text-red-500">*</span></label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    placeholder={tr('Chọn', 'Choose', '选择', '選択', '선택')}
                    value={numLessons ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim()
                      if (!raw) {
                        setNumLessons(null)
                        return
                      }
                      const parsed = parseInt(raw, 10)
                      if (!Number.isFinite(parsed)) {
                        setNumLessons(null)
                        return
                      }
                      setNumLessons(Math.min(10, Math.max(1, parsed)))
                    }}
                    className={cn('w-24 bg-white/80', createFieldErrorClass('numLessons'))}
                  />
                  {[1, 2, 3, 4].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNumLessons(preset)}
                      className={cn(
                        'h-9 rounded-lg border px-3 text-xs font-semibold transition',
                        numLessons === preset
                          ? 'border-violet-600 bg-violet-600 text-white shadow-sm'
                          : 'border-input bg-background text-foreground hover:border-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/30'
                      )}
                    >
                      {preset} {tr('tiết', 'lesson', '课时', '時限', '차시')}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {tr('Mỗi tiết 45 phút.', 'Each lesson is 45 minutes.', '每课时 45 分钟。', '1時限は45分です。', '한 차시는 45분입니다.')}
                </p>
              </div>
              {createMode === 'topic' && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">{tr('Mục tiêu bổ sung (tùy chọn)', 'Additional goals (optional)', '补充目标（可选）', '追加目標（任意）', '추가 목표 (선택)')}</label>
                  <Textarea
                    placeholder={tr('Mô tả mục tiêu, yêu cầu đặc biệt...', 'Describe goals, special requirements...', '描述目标、特殊要求...', '目標・特別な要件を記述...', '목표, 특별 요구사항 설명...')}
                    value={goals}
                    onChange={(e) => setGoals(e.target.value)}
                    className="bg-white/80 min-h-[80px] resize-y"
                  />
                </div>
              )}
              {curriculumExists === true && existingCurriculumTopic && createMode === 'textbook' && (
                <div className="space-y-2 rounded-xl border-2 border-emerald-400 dark:border-emerald-700 p-4 bg-emerald-50/80 dark:bg-emerald-950/30">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    {tr('Bài học đã có sẵn trong kho!', 'Lesson available in library!', '课程已存在！', '保存済みのレッスンあり！', '저장된 수업이 있습니다!')}
                  </p>
                  <p className="text-base font-semibold text-emerald-950 dark:text-emerald-100">
                    {existingCurriculumTopic}
                  </p>
                  <p className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-200/90">
                    {tr(
                      'Bài học này đã có sẵn trong kho! Bấm «Mở giáo trình có sẵn» bên dưới để mở ngay Slide (0 credit, không cần gửi ảnh sách). Chỉ gửi ảnh khi bạn muốn tạo lại bản mới ghi đè.',
                      'This lesson is already ready! Click “Open existing curriculum” below to launch slides immediately (0 credits, no book photo needed). Only upload photos if you want to regenerate and overwrite it.',
                      '本课已就绪！点击下方“打开已有课程”即可直开幻灯片（0积分，无需书页图片）。仅在需要覆盖重建时再上传图片。',
                      'この授業は準備済みです！下の「既存カリキュラムを開く」で0クレジット・画像不要で開けます。',
                      '이 수업은 이미 준비되어 있습니다! 아래 «기존 교육과정 열기»로 0크레딧·사진 없이 바로 여세요.'
                    )}
                  </p>
                </div>
              )}
              {createMode === 'topic' && similarTopicCurricula.length > 0 && (
                <div className="space-y-2 rounded-lg border border-amber-300 dark:border-amber-700 p-4 bg-amber-50/60 dark:bg-amber-950/20">
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    {tr('Có giáo trình gần giống chủ đề này:', 'Similar curricula found for this topic:', '发现与该主题相近的课程：', 'この主題に近いカリキュラムがあります：', '이 주제와 유사한 교육과정이 있습니다:')}
                  </p>
                  <div className="space-y-1">
                    {similarTopicCurricula.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void handleLoadCurriculum(item.id)}
                        className="w-full text-left text-sm rounded border border-amber-200 dark:border-amber-800 bg-white/80 dark:bg-slate-900/50 px-3 py-2 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
                      >
                        <div className="font-medium truncate">{item.topic}</div>
                        <div className="text-xs text-muted-foreground">
                          {tr('Độ gần:', 'Similarity:', '相似度：', '類似度：', '유사도:')} {Math.round(item.score * 100)}%
                        </div>
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {tr(
                      `Mở bài gần giống thì không trừ credit. Bấm "Tạo giáo trình" khi chưa khớp cache thì trừ ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit.`,
                      `Opening a similar lesson does not charge. "Create curriculum" charges ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} credit when the cache does not match.`,
                      `打开相近课程不扣分。缓存未匹配时点“创建课程”扣 ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} 积分。`,
                      `近い教材を開いてもクレジットは引きません。キャッシュが一致しないとき「作成」は ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} クレジットです。`,
                      `비슷한 교육과정을 열면 차감되지 않습니다. 캐시가 맞지 않을 때 "교육과정 생성"은 ${formatCurriculumCredits(CURRICULUM_UI_CREDITS.createOrFromImage)} 크레딧입니다.`,
                    )}
                  </p>
                </div>
              )}
              {createMode === 'textbook' && (
              <div
                ref={curriculumLessonImageRef}
                className={cn(
                  'space-y-2 rounded-lg border border-dashed p-4',
                  curriculumExists === true
                    ? 'border-border bg-muted/20'
                    : 'border-violet-300 dark:border-violet-700 bg-violet-50/50 dark:bg-violet-950/20',
                  curriculumHelpTourOpen && currentCurriculumTourStep?.key === 'upload' && 'ring-2 ring-violet-400',
                  createFieldErrorClass('images')
                )}
              >
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <ImageIcon className="h-4 w-4" />
                  {tr('Gửi ảnh bài học', 'Upload lesson image', '上传课程图片', '授業画像をアップロード', '수업 이미지 업로드')}
                  {curriculumExists === true ? (
                    <span className="text-muted-foreground font-normal">
                      ({tr('tùy chọn', 'optional', '可选', '任意', '선택')})
                    </span>
                  ) : (
                    <span className="text-red-500 font-medium">*</span>
                  )}
                  <HelpHint
                    title={tr('Gửi ảnh bài học', 'Upload lesson image', '上传课程图片', '授業画像をアップロード', '수업 이미지 업로드')}
                    description={tr(
                      'Bạn có thể Ctrl+V ảnh, dán link ảnh, chọn nhiều ảnh hoặc chụp bằng camera.',
                      'You can paste image with Ctrl+V, paste image URL, pick multiple images, or capture with camera.',
                      '支持 Ctrl+V 图片、粘贴图片链接、多选图片和相机拍摄。',
                      'Ctrl+V画像貼り付け、画像URL貼り付け、複数選択、カメラ撮影に対応。',
                      'Ctrl+V 이미지, 이미지 URL, 다중 선택, 카메라 촬영을 지원합니다.'
                    )}
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  {curriculumExists === true
                    ? tr(
                        'Gửi ảnh trang sách (chỉ cần khi bạn muốn Tạo lại giáo trình ghi đè bản có sẵn)',
                        'Upload textbook page photos (only needed if you want to regenerate and overwrite the existing lesson)',
                        '上传教材页面照片（仅在需要覆盖重建已有课程时才需要）',
                        '教科書のページ写真（既存を上書きして再作成する場合のみ必要）',
                        '교과서 페이지 사진(기존 수업을 덮어쓰고 다시 만들 때만 필요)'
                      )
                    : tr('Chụp/gửi ảnh trang sách (tối đa 20 ảnh) – bắt buộc. AI lấy sơ đồ, hình minh họa từ ảnh.', 'Upload photo(s) of the textbook page(s) (max 20) – required. AI extracts diagrams, figures from images.', '上传教材页面照片（最多20张）– 必填。AI 从图片提取图表、示意图。', '教科書のページ写真をアップロード（最大20枚）– 必須。AIが画像から図表を抽出。', '교과서 페이지 사진 업로드 (최대 20개) – 필수. AI가 이미지에서 도표·그림 추출.')}
                </p>
                <input
                  ref={lessonImageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? [])
                    addLessonImages(list)
                    if (lessonImageInputRef.current) lessonImageInputRef.current.value = ''
                  }}
                />
                <input
                  ref={lessonCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? [])
                    if (list.length <= 0) return
                    addLessonImages(list)
                    if (lessonCameraInputRef.current) lessonCameraInputRef.current.value = ''
                  }}
                />
                <Input
                  value={lessonImageUrl}
                  onChange={(e) => setLessonImageUrl(e.target.value)}
                  onPaste={handlePasteLessonSmartInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleSubmitLessonImageUrl()
                    }
                  }}
                  onBlur={() => handleSubmitLessonImageUrl({ silentIfNotUrl: true })}
                  placeholder={tr(
                    'Bấm vào ô này rồi Ctrl+V ảnh, hoặc dán link ảnh trực tiếp (https://...)',
                    'Click this field then Ctrl+V image, or paste direct image URL (https://...)',
                    '点击此输入框后 Ctrl+V 图片，或粘贴图片直链（https://...）',
                    'この欄をクリックして Ctrl+V で画像貼り付け、または画像直リンク（https://...）を貼り付け',
                    '이 칸을 클릭 후 Ctrl+V 이미지 붙여넣기, 또는 직접 이미지 URL(https://...) 붙여넣기'
                  )}
                  className="h-9 bg-white/80"
                  disabled={lessonImageUrlLoading}
                />
                {lessonImageUrlLoading ? (
                  <p className="text-xs text-sky-700 dark:text-sky-300">
                    {tr('Đang tải ảnh từ link...', 'Loading image from URL...', '正在从链接加载图片...', 'URLから画像を読み込み中...', 'URL에서 이미지를 불러오는 중...')}
                  </p>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => lessonImageInputRef.current?.click()}
                  className="border-violet-400 text-violet-700 hover:bg-violet-100 dark:border-violet-600 dark:text-violet-300"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {lessonImages.length > 0
                    ? `${tr('Đã chọn', 'Selected', '已选', '選択済み', '선택됨')} ${lessonImages.length} ${tr('ảnh', 'image(s)', '张图片', '枚の画像', '개 이미지')}`
                    : tr('Chọn ảnh, có thể nhiều', 'Choose image(s)', '选择图片（可多选）', '画像を選択（複数可）', '이미지 선택 여러 개')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => lessonCameraInputRef.current?.click()}
                  className="ml-2 border-emerald-400 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-600 dark:text-emerald-300"
                >
                  <Camera className="h-4 w-4 mr-2" />
                  {tr('Chụp bằng camera', 'Capture with camera', '使用相机拍摄', 'カメラで撮影', '카메라로 촬영')}
                </Button>
                {lessonImages.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClearLessonImages}
                    className="ml-2"
                  >
                    {tr('Xóa ảnh đã chọn', 'Clear selected images', '清除已选图片', '選択画像をクリア', '선택 이미지 지우기')}
                  </Button>
                )}
                {lessonImages.length > 0 && (
                  <ul className="text-xs text-muted-foreground mt-2 space-y-1 max-h-24 overflow-y-auto">
                    {lessonImages.map((f, i) => (
                      <li key={i} className="flex items-center justify-between gap-2">
                        <span className="truncate">• {f.name}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveLessonImage(i)}
                          className="shrink-0 text-red-600 hover:text-red-700"
                        >
                          {tr('Xóa', 'Remove', '删除', '削除', '삭제')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              )}
              {createMode === 'textbook' && curriculumExists === true && (
                <p className="w-full text-sm text-red-600 dark:text-red-400">
                  {tr('Nếu tên bài khớp, mở bản có sẵn. Nếu không khớp, gửi ảnh rồi bấm "Tạo lại giáo trình (ghi đè)".', 'If lesson title matches, open existing. If not, upload image then click "Recreate curriculum (overwrite)".', '若课名匹配，请打开已有课程；若不匹配，请上传图片后点击“重建课程（覆盖）”。', '題名が一致すれば既存を開き、不一致なら画像をアップロードして「再作成（上書き）」を押してください。', '제목이 맞으면 기존을 열고, 맞지 않으면 이미지를 업로드한 뒤 "다시 만들기(덮어쓰기)"를 누르세요.')}
                </p>
              )}
              {shownCreateFieldErrors.length > 0 ? (
                <p className="text-sm font-medium text-red-600">
                  {tr(
                    `Vui lòng chọn hoặc điền: ${joinCurriculumCreateFieldLabels(shownCreateFieldErrors, 0)}.`,
                    `Please choose or fill in: ${joinCurriculumCreateFieldLabels(shownCreateFieldErrors, 1)}.`,
                    `请选择或填写：${joinCurriculumCreateFieldLabels(shownCreateFieldErrors, 2)}。`,
                    `選択または入力してください：${joinCurriculumCreateFieldLabels(shownCreateFieldErrors, 3)}。`,
                    `선택하거나 입력해 주세요: ${joinCurriculumCreateFieldLabels(shownCreateFieldErrors, 4)}.`
                  )}
                </p>
              ) : null}
              {createMode === 'textbook' && curriculumExists === true ? (
                <div
                  ref={curriculumActionButtonsRef}
                  className={cn(
                    'grid grid-cols-1 sm:grid-cols-2 gap-2 w-full',
                    curriculumHelpTourOpen && currentCurriculumTourStep?.key === 'actions' && 'ring-2 ring-violet-400 rounded-md p-1'
                  )}
                >
                  <Button
                    type="button"
                    onClick={() => void handleOpenExistingCurriculum()}
                    disabled={openExistingLoading}
                    className="h-14 w-full text-lg font-bold shadow-lg bg-violet-600 text-white hover:bg-violet-700"
                  >
                    {openExistingLoading
                      ? tr('Đang mở...', 'Opening...', '正在打开...', '読み込み中...', '여는 중...')
                      : tr('Mở giáo trình có sẵn', 'Open existing curriculum', '打开已有课程', '既存カリキュラムを開く', '기존 교육과정 열기')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleOverwriteFromExisting()}
                    disabled={
                      overwriteFromExistingLoading ||
                      (step as Step) === 'GENERATING' ||
                      isbnScanLoading
                    }
                    className="w-full border-amber-500 text-amber-800 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-200"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    {overwriteFromExistingLoading
                      ? tr('Đang tạo lại...', 'Recreating...', '正在重建...', '再作成中...', '다시 만드는 중...')
                      : (
                        <>
                          {tr('Tạo lại giáo trình (ghi đè)', 'Recreate curriculum (overwrite)', '重建课程（覆盖）', 'カリキュラム再作成（上書き）', '교육과정 다시 만들기(덮어쓰기)')}
                          {creditLabel(CURRICULUM_UI_CREDITS.createOrFromImage)}
                        </>
                      )}
                  </Button>
                </div>
              ) : (
                <div
                  ref={curriculumActionButtonsRef}
                  className={cn(
                    'w-full',
                    curriculumHelpTourOpen && currentCurriculumTourStep?.key === 'actions' && 'ring-2 ring-violet-400 rounded-md p-1'
                  )}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span>{tr('Bấm một lần. Xong sẽ mở tiết 1.', 'One click. Lesson 1 opens when it is ready.', '点一次。完成后打开第 1 课时。', '一度押すと、できあがり次第第1時が開きます。', '한 번 누르면 1차시가 열립니다.')}</span>
                    <HelpHint
                      title={tr('Nút tạo giáo trình', 'Create curriculum button', '创建课程按钮', 'カリキュラム作成ボタン', '교육과정 생성 버튼')}
                      description={tr(
                        'Khi đủ điều kiện (ảnh + thông tin), bấm nút này để AI tạo giáo trình.',
                        'When requirements are met (images + info), click this button to generate curriculum.',
                        '满足条件（图片+信息）后，点击此按钮生成课程。',
                        '条件（画像+情報）を満たしたら、このボタンで作成します。',
                        '조건(이미지+정보)이 충족되면 이 버튼으로 생성합니다.'
                      )}
                    />
                  </div>
                  <Button
                    data-nano-cart="1"
                    onClick={() => void handleSubmit()}
                    disabled={
                      (step as Step) === 'GENERATING' ||
                      overwriteFromExistingLoading ||
                      isbnScanLoading ||
                      (createMode != null && checkLoading)
                    }
                    className="h-14 w-full text-lg font-bold shadow-lg bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    {createMode === 'topic' ? (
                      <>
                        {tr('Tạo giáo trình', 'Create curriculum', '创建课程', 'カリキュラムを作成', '교육과정 생성')}
                        {createLessonCreditSuffix}
                      </>
                    ) : checkLoading ? (
                      tr('Đang kiểm tra...', 'Checking...', '正在检查...', '確認中...', '확인 중...')
                    ) : (
                      <>
                        {tr('Tạo giáo trình', 'Create curriculum', '创建课程', 'カリキュラムを作成', '교육과정 생성')}
                        {createLessonCreditSuffix}
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {curriculumHelpTourOpen && currentCurriculumTourStep ? (
          <div className="fixed inset-0 z-[80] bg-black/30">
            <div className="absolute inset-x-0 bottom-4 mx-auto w-[min(96vw,540px)] rounded-xl border border-violet-200 bg-white p-4 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold text-violet-800">
                  {tr('Hướng dẫn tạo giáo trình', 'Curriculum guide', '课程创建引导', 'カリキュラムガイド', '교육과정 가이드')}
                </p>
                <button
                  type="button"
                  onClick={() => setCurriculumHelpTourOpen(false)}
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  {tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
                </button>
              </div>
              <p className="text-sm font-semibold text-slate-900">{currentCurriculumTourStep.title}</p>
              <p className="mt-1 text-sm text-slate-700">{currentCurriculumTourStep.description}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {tr('Bước', 'Step', '步骤', 'ステップ', '단계')} {curriculumHelpTourStep + 1}/{curriculumTourSteps.length}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={curriculumHelpTourStep <= 0}
                  onClick={() => setCurriculumHelpTourStep((prev) => Math.max(0, prev - 1))}
                >
                  {tr('Lùi', 'Back', '上一步', '戻る', '이전')}
                </Button>
                {curriculumHelpTourStep >= curriculumTourSteps.length - 1 ? (
                  <Button type="button" size="sm" onClick={() => setCurriculumHelpTourOpen(false)}>
                    {tr('Hoàn tất', 'Done', '完成', '完了', '완료')}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setCurriculumHelpTourStep((prev) => Math.min(curriculumTourSteps.length - 1, prev + 1))}
                  >
                    {tr('Tiếp', 'Next', '下一步', '次へ', '다음')}
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {featureSection === 'create' && (
        <div ref={curriculumResultRef}>
        {step === 'GENERATING' && (
          <AIProgressLoader
            title={teachLaunchPhase === 'slides'
              ? tr('Đang mở tiết 1', 'Opening lesson 1', '正在打开第 1 课时', '第1時を開いています', '1차시를 여는 중')
              : tr('AI đang tạo giáo trình', 'AI is creating curriculum', 'AI 正在创建课程', 'AIがカリキュラムを作成中', 'AI가 교육과정 생성 중')}
            description={teachLaunchPhase === 'slides'
              ? tr('Đã tạo giáo trình xong — đang mở thẳng Slide Tiết 1 kèm hình ảnh học liệu…', 'Curriculum created — opening Lesson 1 visual slides…', '课程已生成，正在直接打开第 1 课时图文幻灯片…', '教材作成完了 — 第1時のビジュアルスライドを開いています…', '교육과정 생성 완료 — 1차시 시각 슬라이드를 바로 여는 중…')
              : tr('AI đang soạn giáo trình và sẽ đưa bạn vào thẳng Slide Tiết 1 ngay khi hoàn tất.', 'AI is creating your curriculum and will take you straight to Lesson 1 slides.', 'AI 正在生成课程，完成后将直接进入第 1 课时幻灯片。', 'AIが教材を作成中です。完了次第、第1時のスライドへ移動します。', 'AI가 교육과정을 생성 중이며 완료 즉시 1차시 슬라이드로 이동합니다.')}
          />
        )}
        {step === 'GENERATING' && teachLaunchPhase === 'blocked' && curriculumId && (
          <Button
            type="button"
            className="mt-4 h-12 w-full text-base font-semibold bg-violet-600 text-white hover:bg-violet-700"
            onClick={() => void launchFirstLessonRef.current(curriculumId)}
          >
            {tr('Mở Slide Tiết 1', 'Open Lesson 1 slides', '打开第 1 课时幻灯片', '第1時のスライドを開く', '1차시 슬라이드 열기')}
          </Button>
        )}

        {(wsStepByStepLoading || sgkLoading) && step === 'RESULT' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-lg px-4">
              {sgkLoading && (
                <AIProgressLoader
                  title={tr('Đang tạo bài tập mới cùng dạng', 'Creating new exercises of the same type', '正在生成同类型新练习', '同じ型の新しい問題を作成中', '같은 유형의 새 문제를 만드는 중')}
                  description={tr('AI đang đọc ảnh và tách từng câu. Vui lòng chờ.', 'AI is reading images and extracting each question. Please wait.', 'AI正在读取图片并逐题提取。请稍候。', 'AIが画像を読み1問ずつ抽出中です。お待ちください。', 'AI가 이미지를 읽고 문항별 추출 중입니다. 잠시만 기다려 주세요.')}
                />
              )}
              {wsStepByStepLoading && !sgkLoading && (
                <AIProgressLoader
                  title={tr('Đang tạo phiếu từng câu', 'Creating worksheet per question', '逐题创建练习', '1問ずつ作成中', '문항별 생성 중')}
                  description={tr('AI đang tạo và kiểm tra từng câu. Vui lòng chờ.', 'AI is creating and verifying each question. Please wait.', 'AI正在逐题创建并验证。请稍候。', 'AIが1問ずつ作成・検証中です。お待ちください。', 'AI가 문항별로 생성 및 검증 중입니다. 잠시만 기다려 주세요.')}
                  customStatus={wsStepByStepStatus || undefined}
                />
              )}
            </div>
          </div>
        )}

        {step === 'RESULT' && teachLaunchPhase === 'ready' && (
          <p className="rounded-lg border border-violet-300 bg-violet-50 px-4 py-3 text-sm font-medium text-violet-900 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-100">
            {tr(
              'Tiết 1 đã mở. Trên cửa sổ giáo viên, bấm «Mở màn học sinh».',
              'Lesson 1 is open. In the teacher window, click “Open the student screen”.',
              '第 1 课时已打开。请在教师窗口点击“打开学生屏幕”。',
              '第1時を開きました。教師ウィンドウで「生徒画面を開く」を押してください。',
              '1차시가 열렸습니다. 교사 창에서 «학생 화면 열기»를 누르세요.'
            )}
          </p>
        )}
        {step === 'RESULT' && teachLaunchPhase === 'blocked' && curriculumId && (
          <Button
            type="button"
            className="h-12 w-full text-base font-semibold bg-violet-600 text-white hover:bg-violet-700"
            onClick={() => void launchFirstLessonRef.current(curriculumId)}
          >
            {tr('Mở tiết 1', 'Open lesson 1', '打开第 1 课时', '第1時を開く', '1차시 열기')}
          </Button>
        )}

        {step === 'RESULT' && (curriculumMarkdown || worksheetMarkdown) && (
          <>
            {curriculumMarkdown && (
            <Card className="border shadow-sm overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  {tr('Giáo trình đã tạo', 'Generated curriculum', '已创建课程', '作成したカリキュラム', '생성된 교육과정')}
                  {lastOverwriteAt && (
                    <span className="text-xs font-normal text-amber-700 dark:text-amber-300">
                      {tr('Đã cập nhật từ ảnh', 'Updated from image', '已由图片更新', '画像から更新済み', '이미지로 업데이트됨')}
                    </span>
                  )}
                  {autoSaveStatus === 'saving' && (
                    <span className="text-xs font-normal text-muted-foreground animate-pulse">
                      {tr('Đang lưu...', 'Saving...', '保存中...', '保存中...', '저장 중...')}
                    </span>
                  )}
                  {autoSaveStatus === 'saved' && (
                    <span className="text-xs font-normal text-emerald-600 dark:text-emerald-400">
                      {tr('Đã lưu', 'Saved', '已保存', '保存済み', '저장됨')}
                    </span>
                  )}
                </CardTitle>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={handleCopy}>
                    <Copy className="h-3.5 w-3.5 mr-1" /> {tr('Sao chép', 'Copy', '复制', 'コピー', '복사')}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDownload}>
                    <FileDown className="h-3.5 w-3.5 mr-1" /> {tr('Tải .md', 'Download .md', '下载 .md', '.md をダウンロード', '.md 다운로드')}
                  </Button>
                  {!curriculumId && (
                    <Button variant="outline" size="sm" onClick={() => void handleSaveCurriculum()} disabled={saveCurriculumLoading} className="border-emerald-400 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-600 dark:text-emerald-300">
                      {saveCurriculumLoading ? tr('Đang lưu...', 'Saving...', '保存中...', '保存中...', '저장 중...') : tr('Lưu vào kho', 'Save to library', '保存到库', 'ライブラリに保存', '라이브러리에 저장')}
                    </Button>
                  )}
                  {curriculumId && !curriculumEditMode && (
                    <Button variant="outline" size="sm" onClick={() => { setCurriculumEditMode(true); setEditOriginalText(''); setEditEditedText(''); setEditMatchStatus('idle'); setEditMatchCount(0); setEditCompareResult(null); setEditCompareErrors([]); setRegionPreview(null); setRegionCharCount(null); setRegionCompareResult(null); setRegionCheckErrors([]) }} className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-300">
                      {tr('Sửa giáo trình', 'Edit curriculum', '编辑课程', '教材を編集', '교육과정 편집')}
                    </Button>
                  )}
                  {curriculumEditMode && (
                    <Button variant="ghost" size="sm" onClick={() => { setCurriculumEditMode(false); setEditOriginalText(''); setEditEditedText(''); setEditMatchStatus('idle'); setEditMatchCount(0); setEditCompareResult(null); setEditCompareErrors([]) }}>
                      {tr('Hủy', 'Cancel', '取消', 'キャンセル', '취소')}
                    </Button>
                  )}
                  <Button variant="default" size="sm" onClick={() => void handleOpenSlides()} disabled={slideAnalysisLoading || lessonWindowPreparing} className="h-9 bg-violet-600 px-3.5 text-sm font-semibold text-white shadow-md hover:bg-violet-700 dark:bg-violet-500 dark:text-white dark:hover:bg-violet-400">
                    <Presentation className="h-3.5 w-3.5 mr-1" />
                    {lessonWindowPreparing
                      ? tr('Đang mở tiết...', 'Opening the lesson...', '正在打开课时...', '授業を開いています...', '차시를 여는 중...')
                      : slideAnalysisLoading
                      ? tr('Đang tải dữ liệu chọn tiết/bản...', 'Loading lesson/version options...', '正在加载课时/版本选项...', '授業/版の選択肢を読み込み中...', '차시/버전 선택 항목 로딩 중...')
                      : tr('Xem slide giáo trình', 'View curriculum slides', '查看课程幻灯片', '授業スライドを表示', '교과 슬라이드 보기')}
                  </Button>
                  {(worksheetMarkdown || curriculumWorksheets.length > 0) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-emerald-400 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-600 dark:text-emerald-300 dark:hover:bg-emerald-950/30 gap-1"
                        >
                          <ListChecks className="h-3.5 w-3.5 shrink-0" />
                          {tr('Xem danh sách bài tập', 'View exercise list', '查看习题列表', '演習一覧', '문제 목록 보기')}
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="z-[1000] max-w-[min(100vw-2rem,22rem)]">
                        <DropdownMenuItem className="cursor-pointer whitespace-normal" onClick={openAllCurriculumExercises}>
                          {tr(
                            'Mở tất cả bài tập',
                            'Open all exercises',
                            '打开全部习题',
                            'すべての演習を開く',
                            '모든 문제 열기',
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer whitespace-normal" onClick={openPickCurriculumExercises}>
                          {tr(
                            'Chọn bài tập để mở',
                            'Pick exercises to open',
                            '选择要打开的习题',
                            '開く演習を選ぶ',
                            '열 문제 선택',
                          )}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSgkExpanded(!sgkExpanded)}
                    disabled={sgkLoading || wsStepByStepLoading}
                    className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-300"
                  >
                    <BookOpen className="h-3.5 w-3.5 mr-1" />
                    {tr('Tạo phiếu bài tập từ ảnh SGK', 'Create worksheet from SGK images', '从教材图片创建练习', 'SGK画像からワークシート作成', 'SGK 이미지로 워크시트 생성')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setWsStepByStepExpanded(!wsStepByStepExpanded)}
                    disabled={wsStepByStepLoading || sgkLoading}
                    className="border-violet-400 text-violet-700 hover:bg-violet-50 dark:border-violet-600 dark:text-violet-300"
                  >
                    <FileQuestion className="h-3.5 w-3.5 mr-1" />
                    {tr('Tạo từng câu', 'Create per question', '逐题创建', '1問ずつ作成', '문항별 생성')}
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={handleReset}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-md"
                  >
                    {tr('Tạo giáo trình mới', 'Create new curriculum', '创建新课程', '新規カリキュラム作成', '새 교육과정 만들기')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {sgkExpanded && curriculumMarkdown && (
                  <div className="mb-4 p-4 rounded-lg border-2 border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
                    <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-200 mb-2 flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      {tr('Tạo phiếu bài tập từ ảnh SGK', 'Create worksheet from SGK images', '从教材图片创建练习', 'SGK画像からワークシート作成', 'SGK 이미지로 워크시트 생성')}
                    </h4>
                    <p className="text-xs text-amber-700/90 dark:text-amber-300/90 mb-3">
                      {tr('Chọn ảnh trang bài tập để AI nhận dạng dạng bài, rồi viết câu mới cùng dạng vào phiếu. Ảnh không được lưu, đề in trong sách không được chép.', 'Select an exercise-page photo so AI can see the exercise type, then write new questions of that type. The photo is not stored and printed questions are not copied.', '选择练习页图片，让 AI 识别题型后编写同类型新题。不保存图片，不抄写书上的题目。', '練習ページの写真を選ぶと、AIが問題の型を読み、同じ型の新しい問題を作ります。写真は保存せず、本の問題は写しません。', '연습 페이지 사진을 고르면 AI가 문제 유형을 읽고 같은 유형의 새 문제를 씁니다. 사진은 저장하지 않고, 책의 문제는 베끼지 않습니다.')}
                    </p>
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        ref={sgkInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? [])
                          setSgkImages((prev) => [...prev, ...files].slice(0, 10))
                        }}
                      />
                      <Button variant="outline" size="sm" onClick={() => sgkInputRef.current?.click()} disabled={sgkLoading} className="border-amber-500">
                        <Upload className="h-3.5 w-3.5 mr-1" />
                        {tr('Chọn ảnh', 'Select images', '选择图片', '画像を選択', '이미지 선택')}
                      </Button>
                      {sgkImages.length > 0 && (
                        <span className="text-xs text-amber-700 dark:text-amber-300">
                          {sgkImages.length} {tr('ảnh', 'images', '张图片', '枚', '개')}
                          <button
                            type="button"
                            onClick={() => {
                              setSgkImages([])
                              if (sgkInputRef.current) sgkInputRef.current.value = ''
                            }}
                            className="ml-1 text-amber-600 hover:underline"
                          >
                            {tr('Xóa', 'Clear', '清除', 'クリア', '지우기')}
                          </button>
                        </span>
                      )}
                      <Button size="sm" onClick={() => void handleParseSgk()} disabled={sgkLoading || sgkImages.length === 0} className="bg-amber-600 hover:bg-amber-700">
                        {sgkLoading ? (
                          tr('Đang tách...', 'Extracting...', '提取中...', '抽出中...', '추출 중...')
                        ) : (
                          <>
                            {tr('Tách và thêm vào phiếu', 'Extract and add to worksheet', '提取并添加到练习', '抽出して追加', '추출 후 추가')}
                            {quoteSgkExtract({
                              curriculumExtracts: wsAiQuota.sgkCurriculumExtracts,
                              hasCurriculum: Boolean(curriculumId),
                            }).waived
                              ? ` (${freeWord})`
                              : creditLabel(CURRICULUM_UI_CREDITS.sgkExtractJob)}
                          </>
                        )}
                      </Button>
                      <p className="basis-full text-xs text-amber-800/80 dark:text-amber-200/80">
                        {tr(
                          'Mỗi giáo trình được tách ảnh SGK miễn phí một lần. Tách lại tính 1 credit.',
                          'Each curriculum gets one free SGK extract. Running it again costs 1 credit.',
                          '每份课程可免费提取一次教材图片。再次提取收取 1 积分。',
                          '各カリキュラムでSGK抽出は1回無料。再実行は1クレジット。',
                          '교육과정마다 SGK 추출은 한 번 무료입니다. 다시 추출하면 1크레딧입니다.'
                        )}
                      </p>
                    </div>
                  </div>
                )}
                {wsStepByStepExpanded && curriculumMarkdown && (() => {
                  const quizTotal: Record<string, number> = { easy: 0, medium: 0, hard: 0 }
                  const essayTotal: Record<string, number> = { 'nhan-biet': 0, 'thong-hieu': 0, 'van-dung-thap': 0, 'van-dung-cao': 0, 'thuc-te': 0 }
                  for (const d of WS_QUIZ_DIFFS) {
                    quizTotal[d] = (wsStepByStepCounts?.quiz?.[d] ?? 0) + (wsStepByStepSessionCounts.quiz?.[d] ?? 0)
                  }
                  for (const d of WS_ESSAY_BLOOMS) {
                    essayTotal[d] = (wsStepByStepCounts?.essay?.[d] ?? 0) + (wsStepByStepSessionCounts.essay?.[d] ?? 0)
                  }
                  const totalsFor = (kind: WsStepKind) => (kind === 'quiz' ? quizTotal : essayTotal)
                  const openDiff = (kind: WsStepKind, exceptId?: string) =>
                    wsStepDiffs(kind).find((d) =>
                      (totalsFor(kind)[d] ?? 0) < wsStepCap(kind)
                      && !wsStepRows.some((row) => row.id !== exceptId && row.kind === kind && row.difficulty === d)
                    )
                  const canAddType = Boolean(openDiff('quiz') || openDiff('essay'))
                  let quizCreatedCursor = wsAiQuota.quizCurriculumCreated
                  let essayCreatedCursor = wsAiQuota.essayCurriculumCreated
                  const planned = wsStepRows.map((row) => {
                    const cap = wsStepCap(row.kind)
                    const slots = Math.max(0, cap - (totalsFor(row.kind)[row.difficulty] ?? 0))
                    const max = Math.min(wsStepBatchMax(row.kind), slots)
                    const count = Math.max(0, Math.min(row.count, max))
                    const created = row.kind === 'quiz' ? quizCreatedCursor : essayCreatedCursor
                    const quote = quoteWorksheetQuestionBatch({
                      requested: count,
                      curriculumCreated: created,
                      hasCurriculum: Boolean(curriculumId),
                      allowFree: !(createMode === 'topic' || textbookSetId === 'khac'),
                    })
                    const phrase = count > 0 ? questionQuotePhrase(count, created) : ''
                    if (row.kind === 'quiz') quizCreatedCursor += count
                    else essayCreatedCursor += count
                    const options = wsStepDiffs(row.kind).filter((d) =>
                      d === row.difficulty
                      || (
                        (totalsFor(row.kind)[d] ?? 0) < cap
                        && !wsStepRows.some((other) => other.id !== row.id && other.kind === row.kind && other.difficulty === d)
                      )
                    )
                    return { ...row, count, max, phrase, quote, options }
                  })
                  const active = planned.filter((row) => row.count > 0)
                  const planLines = active.map((row) => ({
                    id: row.id,
                    text: `${row.count} ${stepKindLabel(row.kind)} ${stepDiffLabel(row.kind, row.difficulty)} — ${row.phrase}`,
                  }))
                  const quizBatchCount = active.filter((row) => row.kind === 'quiz').reduce((sum, row) => sum + row.count, 0)
                  const essayBatchCount = active.filter((row) => row.kind === 'essay').reduce((sum, row) => sum + row.count, 0)
                  const createSummary = [
                    quizBatchCount > 0 ? `${quizBatchCount} ${stepKindLabel('quiz')}` : '',
                    essayBatchCount > 0 ? `${essayBatchCount} ${stepKindLabel('essay')}` : '',
                  ].filter(Boolean).join(' + ')
                  const totalFree = active.reduce((sum, row) => sum + row.quote.free, 0)
                  const totalCredits = Math.round(active.reduce((sum, row) => sum + row.quote.credits, 0) * 100) / 100
                  const totalPhrase = active.length === 0
                    ? ''
                    : totalCredits <= 0
                      ? freeWord
                      : totalFree <= 0
                        ? `${formatCurriculumCredits(totalCredits)} ${creditsWord}`
                        : `${totalFree} ${freeWord} + ${formatCurriculumCredits(totalCredits)} ${creditsWord}`
                  const addStepRow = () => {
                    const quizPick = openDiff('quiz')
                    const essayPick = openDiff('essay')
                    const kind: WsStepKind = quizPick ? 'quiz' : 'essay'
                    const difficulty = quizPick ?? essayPick
                    if (!difficulty) return
                    const slots = Math.max(0, wsStepCap(kind) - (totalsFor(kind)[difficulty] ?? 0))
                    setWsStepRows((prev) => [
                      ...prev,
                      {
                        id: `ws-${Date.now().toString(36)}-${prev.length}`,
                        kind,
                        difficulty,
                        count: Math.min(1, slots) || 1,
                      },
                    ])
                  }
                  return (
                  <div className="mb-4 space-y-3">
                    <p className="text-xs text-violet-600/90 dark:text-violet-400/90">
                      {tr('AI tạo từng câu, kiểm tra từng câu. Chất lượng cao hơn.', 'AI creates each question, verifies each. Higher quality.', 'AI逐题创建并逐题验证。质量更高。', 'AIが1問ずつ作成・検証。品質更高。', 'AI가 문항별 생성·검증. 품질 더 높음.')}
                      {' '}
                      {chargesLikeTopic
                        ? tr(
                            'Bài theo chủ đề và sách khác nhà xuất bản: mỗi câu trắc nghiệm và mỗi bài tự luận đều 0,2 credit. Không có câu miễn phí.',
                            'Topic lessons and other-publisher books: every quiz and every essay costs 0.2 credit. No free questions.',
                            '按主题和其他出版社教材：每道选择题和每道主观题都是 0.2 积分。没有免费题。',
                            '主題の教材と他社の教科書：クイズも記述も1問0.2クレジット。無料の問題はありません。',
                            '주제 교육과정과 다른 출판사 교과서: 퀴즈와 서술형 모두 문항당 0.2크레딧입니다. 무료 문항은 없습니다.',
                          )
                        : tr(
                            `Giáo trình này được ${WORKSHEET_FREE_PER_SCOPE} câu trắc nghiệm và ${WORKSHEET_FREE_PER_SCOPE} bài tự luận miễn phí. Câu thêm 0,2 credit.`,
                            `This curriculum includes ${WORKSHEET_FREE_PER_SCOPE} free quiz questions and ${WORKSHEET_FREE_PER_SCOPE} free essays. Extra questions cost 0.2 credit.`,
                            `本课程含 ${WORKSHEET_FREE_PER_SCOPE} 道免费选择题和 ${WORKSHEET_FREE_PER_SCOPE} 道免费主观题。超出每题 0.2 积分。`,
                            `このカリキュラムはクイズ${WORKSHEET_FREE_PER_SCOPE}問と記述${WORKSHEET_FREE_PER_SCOPE}問が無料。追加は1問0.2クレジット。`,
                            `이 교육과정은 퀴즈 ${WORKSHEET_FREE_PER_SCOPE}문항과 서술형 ${WORKSHEET_FREE_PER_SCOPE}문항이 무료입니다. 추가 문항은 0.2크레딧입니다.`,
                          )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tr(
                        'Thêm từng loại, điền số câu và độ khó. Một lần bấm chạy hết. Xong sẽ báo loại nào đã tạo, loại nào lỗi, loại nào cần tạo lại.',
                        'Add each type, enter the count and difficulty. One click runs every row. The report then lists what was created, what failed, and what to create again.',
                        '添加每种题型，填写题数和难度。一次点击会跑完每一行。完成后会列出已创建、失败和需要重做的题。',
                        '種類を追加し、数と難易度を入れて一度に実行。完了後、作成済み・失敗・再作成が必要なものを報告します。',
                        '유형을 추가하고 문항 수와 난이도를 입력한 뒤 한 번에 실행합니다. 끝나면 생성됨, 실패, 다시 만들 항목을 보고합니다.'
                      )}
                    </p>
                    <div className="space-y-2">
                      {planned.map((row) => (
                        <div
                          key={row.id}
                          className={cn(
                            'rounded-lg border-2 p-3',
                            row.kind === 'quiz'
                              ? 'border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-950/20'
                              : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20'
                          )}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.1fr)_5.5rem_minmax(0,1.5fr)_auto] gap-2 items-end">
                            <div>
                              <label className="text-xs font-medium block mb-1">{tr('Loại câu hỏi', 'Question type', '题型', '問題の種類', '문항 유형')}</label>
                              <select
                                value={row.kind}
                                disabled={wsStepByStepLoading}
                                onChange={(e) => {
                                  const kind = e.target.value === 'essay' ? 'essay' : 'quiz'
                                  setWsStepRows((prev) => prev.map((item) => {
                                    if (item.id !== row.id) return item
                                    const totals = kind === 'quiz' ? quizTotal : essayTotal
                                    const difficulty = wsStepDiffs(kind).find((d) =>
                                      (totals[d] ?? 0) < wsStepCap(kind)
                                      && !prev.some((other) => other.id !== item.id && other.kind === kind && other.difficulty === d)
                                    ) ?? wsStepDiffs(kind)[0]
                                    const slots = Math.max(0, wsStepCap(kind) - (totals[difficulty] ?? 0))
                                    const max = Math.min(wsStepBatchMax(kind), slots)
                                    return { ...item, kind, difficulty, count: Math.min(item.count, max) }
                                  }))
                                }}
                                className="h-8 w-full rounded-md border px-2 text-sm bg-background"
                              >
                                <option value="quiz">{tr('Trắc nghiệm', 'Quiz', '选择题', 'クイズ', '퀴즈')}</option>
                                <option value="essay">{tr('Tự luận', 'Essay', '主观题', '記述式', '서술형')}</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-xs font-medium block mb-1">{tr('Số câu', 'Count', '题数', '問題数', '문항 수')}</label>
                              <Input
                                type="number"
                                min={0}
                                max={row.max}
                                value={row.count}
                                disabled={wsStepByStepLoading || row.max === 0}
                                onChange={(e) => {
                                  const next = Math.max(0, Math.min(Number(e.target.value) || 0, row.max))
                                  setWsStepRows((prev) => prev.map((item) => item.id === row.id ? { ...item, count: next } : item))
                                }}
                                className="h-8"
                              />
                            </div>
                            <div>
                              <label className="text-xs font-medium block mb-1">
                                {row.kind === 'quiz'
                                  ? tr('Độ khó', 'Difficulty', '难度', '難易度', '난이도')
                                  : tr('Dạng bài', 'Question level', '题型层次', '問題レベル', '문항 수준')}
                              </label>
                              <select
                                value={row.difficulty}
                                disabled={wsStepByStepLoading || row.options.length === 0}
                                onChange={(e) => {
                                  const difficulty = e.target.value
                                  setWsStepRows((prev) => prev.map((item) => {
                                    if (item.id !== row.id) return item
                                    const slots = Math.max(0, wsStepCap(item.kind) - (totalsFor(item.kind)[difficulty] ?? 0))
                                    const max = Math.min(wsStepBatchMax(item.kind), slots)
                                    return { ...item, difficulty, count: Math.min(item.count, max) }
                                  }))
                                }}
                                className="h-8 w-full rounded-md border px-2 text-sm bg-background"
                              >
                                {row.options.map((d) => (
                                  <option key={d} value={d}>
                                    {stepDiffLabel(row.kind, d)} ({totalsFor(row.kind)[d] ?? 0}/{wsStepCap(row.kind)})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              disabled={wsStepByStepLoading}
                              title={tr('Xóa loại này', 'Remove this type', '删除此题型', 'この種類を削除', '이 유형 삭제')}
                              onClick={() => setWsStepRows((prev) => prev.filter((item) => item.id !== row.id))}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={addStepRow} disabled={wsStepByStepLoading || !canAddType}>
                      <Plus className="h-4 w-4 mr-1" />
                      {canAddType
                        ? tr('Thêm loại câu hỏi', 'Add question type', '添加题型', '問題タイプを追加', '문항 유형 추가')
                        : tr('Đã thêm hết loại còn chỗ', 'No more open types', '没有更多可用题型', '追加できる種類はありません', '더 추가할 유형이 없습니다')}
                    </Button>
                    {planLines.length > 0 && (
                      <ul className="text-sm space-y-1 rounded-md border bg-background/70 px-3 py-2">
                        {planLines.map((line) => (
                          <li key={line.id}>{line.text}</li>
                        ))}
                      </ul>
                    )}
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => void runCreateStepRows()}
                      disabled={wsStepByStepLoading || active.length === 0}
                      className="bg-violet-600 hover:bg-violet-700"
                    >
                      {wsStepByStepLoading
                        ? tr('Đang tạo...', 'Creating...', '创建中...', '作成中...', '생성 중...')
                        : `${tr('Tạo', 'Create', '创建', '作成', '생성')} ${createSummary}${totalPhrase ? ` (${totalPhrase})` : ''}`}
                    </Button>
                    {wsStepByStepStatus && <p className="text-xs text-violet-600 dark:text-violet-400 animate-pulse">{wsStepByStepStatus}</p>}
                  </div>
                  )
                })()}
                {curriculumId && curriculumEditMode && (
                  <div className="mb-3 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium block mb-1 text-amber-700 dark:text-amber-300">
                          {tr('Dữ liệu cần sửa', 'Data to edit', '要编辑的数据', '編集するデータ', '편집할 데이터')}
                        </label>
                        <Textarea
                          value={editOriginalText}
                          onChange={(e) => {
                            setEditOriginalText(e.target.value)
                            setEditEditedText('')
                            setEditCompareResult(null)
                            setEditCompareErrors([])
                          }}
                          placeholder={tr('Gõ đoạn ngắn để tìm...', 'Type short segment to find...', '输入短段落查找...', '短い段落を入力...', '짧은 단락 입력...')}
                          className="min-h-[60px] text-sm border border-amber-400/80 dark:border-amber-500/80 rounded-md px-2.5 py-2 bg-amber-50/40 dark:bg-amber-950/20"
                          spellCheck={false}
                        />
                        {editMatchStatus === 'found' && (
                          <p className="mt-0.5 text-xs text-emerald-600 dark:text-emerald-400">✓ {tr('Đã tìm thấy 1 đoạn (bôi màu)', 'Found 1 segment (highlighted)', '已找到1段（高亮）', '1箇所見つかりました', '1개 찾음 (강조)')}</p>
                        )}
                        {editMatchStatus === 'multiple' && (
                          <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-400">⚠ {editMatchCount} {tr('đoạn trùng', 'matches', '个相同', '箇所一致', '개 일치')}</p>
                        )}
                        {editMatchStatus === 'not_found' && editOriginalText.trim().length >= 3 && (
                          <p className="mt-0.5 text-xs text-destructive">✗ {tr('Không tìm thấy', 'Not found', '未找到', '見つかりません', '찾을 수 없음')}</p>
                        )}
                      </div>
                      <div>
                        <label className="text-xs font-medium block mb-1 text-emerald-700 dark:text-emerald-300">
                          {tr('Dữ liệu sẽ sửa thành', 'Data to replace with', '将替换为', '置換後', '다음으로 수정')}
                        </label>
                        <Textarea
                          value={editEditedText}
                          onChange={(e) => {
                            setEditEditedText(e.target.value)
                            setEditCompareResult(null)
                            setEditCompareErrors([])
                          }}
                          placeholder={tr('Gõ nội dung mới...', 'Type new content...', '输入新内容...', '新しい内容を入力...', '새 내용 입력...')}
                          className="min-h-[60px] text-sm border border-emerald-400/80 dark:border-emerald-500/80 rounded-md px-2.5 py-2 bg-emerald-50/40 dark:bg-emerald-950/20"
                          spellCheck={false}
                          disabled={editMatchStatus !== 'found' || editMatchCount !== 1}
                        />
                        {(editMatchStatus !== 'found' || editMatchCount !== 1) && (
                          <p className="mt-0.5 text-xs text-muted-foreground">{tr('Tìm thấy 1 đoạn trước', 'Find 1 segment first', '先找到1段', '1箇所見つけてから', '1개 찾은 후')}</p>
                        )}
                      </div>
                    </div>
                    {editCompareLoading && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 animate-pulse">{tr('Đang hỏi 2 AI...', 'Asking 2 AIs...', '正在请2个AI...', '2つのAIに依頼中...', '2개 AI 요청 중...')}</p>
                    )}
                    {editCompareResult && editCompareResult.bothAgree === true && (
                      <div className={`rounded-md border p-2 text-xs ${editCompareResult.correctVersion === 'edited' ? 'border-emerald-400/80 bg-emerald-50/60 dark:bg-emerald-950/20' : 'border-amber-400/80 bg-amber-50/60 dark:bg-amber-950/20'}`}>
                        <span className={`font-medium ${editCompareResult.correctVersion === 'edited' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                          {editCompareResult.correctVersion === 'edited' ? tr('Đã lưu', 'Saved', '已保存', '保存しました', '저장됨') : tr('Chưa lưu – Giữ bản gốc', 'Not saved – Keep original', '未保存–保留原文', '保存せず–元のまま', '저장 안 함–원본 유지')}
                        </span>
                        <span className={`ml-1 ${editCompareResult.correctVersion === 'edited' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                          {editCompareResult.correctVersion === 'edited' ? (editCompareResult.reasonSaved || editCompareResult.explanation || '') : (editCompareResult.reasonNotSaved || editCompareResult.explanation || '')}
                        </span>
                      </div>
                    )}
                    {editCompareResult && editCompareResult.bothAgree === false && (
                      <div className="rounded-md border border-amber-400/80 p-2 bg-amber-50/60 dark:bg-amber-950/20">
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-1">
                          {tr('Mỗi AI ý kiến khác – cần admin', 'Each AI different – admin needed', '各AI意见不同–需管理员', '各AI異なる–管理者必要', '각 AI 다름–관리자 필요')}
                        </p>
                        {(editCompareResult.model1Version || editCompareResult.model2Version) && (
                          <p className="text-[11px] text-amber-600 dark:text-amber-400 mb-1">Gemini Pro: {editCompareResult.model1Version || '–'} · Gemini Flash: {editCompareResult.model2Version || '–'}</p>
                        )}
                        {editCompareErrors.length > 0 && (
                          <ul className="text-xs text-amber-700 dark:text-amber-300 list-disc list-inside mb-2 space-y-0.5">
                            {editCompareErrors.map((err, i) => (
                              <li key={i}>{err}</li>
                            ))}
                          </ul>
                        )}
                        <Button variant="outline" size="sm" onClick={() => void handleEscalateToAdmin(editCompareErrors)} disabled={escalateLoading} className="h-7 text-xs border-amber-500/80">
                          {escalateLoading ? tr('Đang gửi...', 'Sending...', '发送中...', '送信中...', '전송 중...') : tr('Gửi admin xem xét', 'Send to admin', '发送给管理员', '管理者に送信', '관리자 검토 요청')}
                        </Button>
                      </div>
                    )}
                    <Button
                      onClick={() => void runEditCompare()}
                      disabled={editCompareLoading || editMatchStatus !== 'found' || editMatchCount !== 1 || !editEditedText.trim()}
                      className="w-full h-9 text-sm bg-amber-600 hover:bg-amber-700"
                    >
                      {editCompareLoading ? (
                        tr('Đang kiểm tra...', 'Checking...', '正在检查...', '確認中...', '확인 중...')
                      ) : (
                        <>
                          {tr('Áp dụng sửa', 'Apply edit', '应用修改', '編集を適用', '편집 적용')}
                        </>
                      )}
                    </Button>
                  </div>
                )}
                <div className="rounded-md border bg-slate-50 dark:bg-slate-900/50 p-3 overflow-auto max-h-[50vh]">
                  {curriculumId && curriculumEditMode ? (
                    <pre className="w-full min-h-[120px] text-sm font-sans leading-relaxed whitespace-pre-wrap break-words bg-transparent">
                      {(() => {
                        const { parts } = highlightMatchInCurriculum(curriculumMarkdown, editOriginalText)
                        const firstHighlightIndex = parts.findIndex((p) => p.highlight)
                        return parts.map((p, i) =>
                          p.highlight ? (
                            <mark
                              key={i}
                              ref={i === firstHighlightIndex ? (el) => { curriculumMatchMarkRef.current = el } : undefined}
                              className="bg-amber-300/70 dark:bg-amber-500/50 rounded px-0.5"
                            >
                              {p.text}
                            </mark>
                          ) : (
                            <span key={i}>{p.text}</span>
                          )
                        )
                      })()}
                    </pre>
                  ) : (
                    <textarea
                      ref={curriculumTextareaRef}
                      value={curriculumMarkdown}
                      onChange={handleCurriculumChange}
                      readOnly={!!curriculumId && !curriculumEditMode}
                      className={`w-full min-h-[120px] text-sm font-sans leading-relaxed prose prose-slate dark:prose-invert max-w-none bg-transparent border-0 resize-y focus:outline-none focus:ring-0 ${curriculumId && !curriculumEditMode ? 'cursor-not-allowed opacity-95' : ''}`}
                      placeholder={tr('Nội dung giáo trình...', 'Curriculum content...', '课程内容...', 'カリキュラム内容...', '교육과정 내용...')}
                      spellCheck={false}
                      title={curriculumId && !curriculumEditMode ? tr('Bấm "Sửa giáo trình" để chỉnh sửa.', 'Click "Edit curriculum" to edit.', '点击"编辑课程"进行编辑。', '「教材を編集」をクリックして編集。', '"교육과정 편집" 클릭하여 편집.') : undefined}
                    />
                  )}
                </div>
                {!curriculumEditMode && (regionPreview || regionCheckLoading || regionCompareResult) && (
                  <div className="mt-2 rounded-md border border-amber-300/80 dark:border-amber-600/80 bg-amber-50/50 dark:bg-amber-950/20 p-2">
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-200 mb-1">
                      {regionCheckLoading
                        ? regionCharCount != null
                          ? tr(`Đang gửi ~${regionCharCount} ký tự quanh vị trí con trỏ...`, `Sending ~${regionCharCount} chars around cursor...`, `正在发送光标位置~${regionCharCount}字符...`, `カーソル位置~${regionCharCount}文字を送信中...`, `커서 위치 ~${regionCharCount}자 전송 중...`)
                          : tr('Đang kiểm tra đoạn vừa sửa...', 'Checking edited region...', '正在检查编辑区域...', '編集箇所を確認中...', '편집 영역 확인 중...')
                        : tr('Kết quả so sánh AI:', 'AI comparison result:', 'AI比较结果：', 'AI比較結果：', 'AI 비교 결과:')}
                    </p>
                    {regionCompareResult && (
                      <div className="space-y-2 text-sm mb-2">
                        {regionCompareResult.originalReason && (
                          <p className="text-amber-700 dark:text-amber-300">
                            <span className="font-medium">{tr('Bản gốc sai:', 'Original wrong:', '原文错误：', '元が誤り：', '원본 오류:')}</span> {regionCompareResult.originalReason}
                          </p>
                        )}
                        {regionCompareResult.editedReason && (
                          <p className="text-amber-700 dark:text-amber-300">
                            <span className="font-medium">{tr('Bản sửa sai:', 'Edited wrong:', '修改错误：', '編集が誤り：', '수정 오류:')}</span> {regionCompareResult.editedReason}
                          </p>
                        )}
                        {regionCompareResult.explanation && (
                          <p className="text-emerald-700 dark:text-emerald-300 font-medium">
                            {regionCompareResult.explanation}
                          </p>
                        )}
                      </div>
                    )}
                    {regionPreview && (
                      <div className="grid gap-2 text-xs">
                        {regionPreview.original && (
                          <div>
                            <span className="text-muted-foreground">{tr('Gốc:', 'Original:', '原文：', '元：', '원본:')}</span>
                            <pre className="mt-0.5 rounded bg-white/80 dark:bg-black/20 p-2 max-h-20 overflow-y-auto whitespace-pre-wrap break-words">
                              {regionPreview.original.slice(0, 200)}
                              {regionPreview.original.length > 200 ? '...' : ''}
                            </pre>
                          </div>
                        )}
                        <div>
                          <span className="text-muted-foreground">{tr('Mới sửa:', 'Edited:', '修改后：', '編集後：', '수정:')}</span>
                          <pre className="mt-0.5 rounded bg-amber-100/80 dark:bg-amber-900/30 p-2 max-h-20 overflow-y-auto whitespace-pre-wrap break-words">
                            {regionPreview.edited.slice(0, 200)}
                            {regionPreview.edited.length > 200 ? '...' : ''}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {!curriculumEditMode && regionCheckErrors.length > 0 && regionCompareResult?.bothAgree === false && (
                  <div className="mt-2 rounded-md border border-amber-400/80 p-2 bg-amber-50/80 dark:bg-amber-950/30">
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-200 mb-2">
                      {tr('Mỗi AI đưa ra ý kiến khác nhau – cần admin xem xét', 'Each AI gave different opinion – admin review needed', '每个AI意见不同–需管理员审核', '各AIが異なる意見–管理者確認必要', '각 AI가 다른 의견–관리자 검토 필요')}
                    </p>
                    {(regionCompareResult.model1Version || regionCompareResult.model2Version) && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 mb-2">
                        Gemini Pro: {regionCompareResult.model1Version === 'original' ? tr('bản gốc', 'original', '原文', '元', '원본') : regionCompareResult.model1Version === 'edited' ? tr('bản sửa', 'edited', '修改', '編集', '수정') : regionCompareResult.model1Version || '–'} · Gemini Flash: {regionCompareResult.model2Version === 'original' ? tr('bản gốc', 'original', '原文', '元', '원본') : regionCompareResult.model2Version === 'edited' ? tr('bản sửa', 'edited', '修改', '編集', '수정') : regionCompareResult.model2Version || '–'}
                      </p>
                    )}
                    <ul className="text-sm text-amber-700 dark:text-amber-300 list-disc list-inside space-y-1 mb-3">
                      {regionCheckErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleEscalateToAdmin(regionCheckErrors)}
                      disabled={escalateLoading}
                      className="border-amber-500 text-amber-700 hover:bg-amber-100 dark:border-amber-400 dark:text-amber-300 dark:hover:bg-amber-900/50"
                    >
                      {escalateLoading ? tr('Đang gửi...', 'Sending...', '发送中...', '送信中...', '전송 중...') : tr('Gửi admin xem xét', 'Send to admin for review', '发送给管理员审核', '管理者に送信して確認', '관리자에게 검토 요청')}
                    </Button>
                  </div>
                )}
              </CardContent>
              {curriculumWorksheets.length > 0 && (
                <CardContent ref={curriculumWorksheetsSectionRef} className="pt-0 border-t">
                  <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    {tr('Phiếu bài tập thuộc giáo trình', 'Worksheets in this curriculum', '本课程练习', 'このカリキュラムのワークシート', '이 교육과정의 워크시트')} ({curriculumWorksheets.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {curriculumWorksheets.map((w) => (
                      <Button
                        key={w.id}
                        variant={worksheetId === w.id ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => handleLoadWorksheetFromCurriculum(w)}
                        className={worksheetId === w.id ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 mr-1" />
                        {w.topic}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
            )}

            {worksheetMarkdown && (
              <div ref={worksheetSectionRef}>
              <Card className="border shadow-sm border-emerald-200/60">
                <div className="bg-violet-100/80 dark:bg-violet-950/40 px-4 py-2.5 border-b border-violet-300/70 dark:border-violet-700/60">
                  <p className="text-xs sm:text-sm font-medium text-violet-900 dark:text-violet-100">
                    {tr('Phiếu bài tập đã sẵn sàng. Dùng nhóm nút ở góc phải để sao chép hoặc tải file.', 'Worksheet is ready. Use the action buttons on the right to copy or download files.', '练习已就绪。请使用右侧操作按钮复制或下载文件。', 'ワークシートの準備ができました。右側の操作ボタンからコピー/ダウンロードしてください。', '워크시트 준비 완료. 오른쪽 작업 버튼에서 복사/다운로드하세요.')}
                  </p>
                </div>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                    {tr('Phiếu bài tập', 'Worksheet', '练习', 'ワークシート', '워크시트')}
                  </CardTitle>
                  <div className="flex flex-wrap gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-emerald-400 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-600 dark:text-emerald-300 dark:hover:bg-emerald-950/30 gap-1"
                        >
                          <ListChecks className="h-3.5 w-3.5 shrink-0" />
                          {tr('Xem danh sách bài tập', 'View exercise list', '查看习题列表', '演習一覧', '문제 목록 보기')}
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="z-[1000] max-w-[min(100vw-2rem,22rem)]">
                        <DropdownMenuItem className="cursor-pointer whitespace-normal" onClick={openAllCurriculumExercises}>
                          {tr(
                            'Mở tất cả bài tập',
                            'Open all exercises',
                            '打开全部习题',
                            'すべての演習を開く',
                            '모든 문제 열기',
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer whitespace-normal" onClick={openPickCurriculumExercises}>
                          {tr(
                            'Chọn bài tập để mở',
                            'Pick exercises to open',
                            '选择要打开的习题',
                            '開く演習を選ぶ',
                            '열 문제 선택',
                          )}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleReset}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-md"
                    >
                      {tr('Tạo giáo trình mới', 'Create new curriculum', '创建新课程', '新規カリキュラム作成', '새 교육과정 만들기')}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-lg border bg-violet-50/70 dark:bg-violet-950/25 p-3">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                          {tr('Phần trắc nghiệm', 'Quiz section', '选择题部分', 'クイズ部分', '퀴즈 섹션')}
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="shrink-0 h-7 text-xs border-violet-400/60 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/40"
                          onClick={() => {
                            setWorksheetEditFilter('quiz')
                            setWorksheetEditBlockIndex(null)
                            setWorksheetEditBlockContent('')
                          }}
                        >
                          {tr('Sửa trắc nghiệm', 'Edit quiz', '编辑选择题', '選択式を編集', '퀴즈 수정')}
                        </Button>
                      </div>
                      <div
                        role="region"
                        aria-label={tr('Phần trắc nghiệm', 'Quiz section', '选择题部分', 'クイズ部分', '퀴즈 섹션')}
                        className={`w-full min-h-[180px] text-sm font-sans leading-relaxed whitespace-pre-wrap break-words px-2 py-2 rounded-md bg-background/40 dark:bg-background/10 border border-violet-200/50 dark:border-violet-800/40 ${
                          worksheetParts.quiz.trim() ? 'text-foreground' : 'text-muted-foreground italic'
                        }`}
                      >
                        {renderWorksheetSection(
                          'quiz',
                          tr('Chưa có phần trắc nghiệm', 'No quiz section', '暂无选择题部分', 'クイズ部分がありません', '퀴즈 섹션 없음')
                        )}
                      </div>
                    </div>
                    <div className="rounded-lg border bg-emerald-50/70 dark:bg-emerald-950/20 p-3">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          {tr('Phần tự luận', 'Essay section', '主观题部分', '記述式部分', '서술형 섹션')}
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="shrink-0 h-7 text-xs border-emerald-400/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                          onClick={() => {
                            setWorksheetEditFilter('essay')
                            setWorksheetEditBlockIndex(null)
                            setWorksheetEditBlockContent('')
                          }}
                        >
                          {tr('Sửa tự luận', 'Edit essay', '编辑主观题', '記述式を編集', '서술형 수정')}
                        </Button>
                      </div>
                      <div
                        role="region"
                        aria-label={tr('Phần tự luận', 'Essay section', '主观题部分', '記述式部分', '서술형 섹션')}
                        className={`w-full min-h-[180px] text-sm font-sans leading-relaxed whitespace-pre-wrap break-words px-2 py-2 rounded-md bg-background/40 dark:bg-background/10 border border-emerald-200/50 dark:border-emerald-800/40 ${
                          worksheetParts.essay.trim() ? 'text-foreground' : 'text-muted-foreground italic'
                        }`}
                      >
                        {renderWorksheetSection(
                          'essay',
                          tr('Chưa có phần tự luận', 'No essay section', '暂无主观题部分', '記述式部分がありません', '서술형 섹션 없음')
                        )}
                      </div>
                    </div>
                  </div>
                  {/* Popup sửa phiếu – mở ngay khi bấm Sửa trắc nghiệm / Sửa tự luận */}
                  {worksheetEditFilter && (
                    <WorksheetEditSectionPopup
                      open={true}
                      worksheetId={worksheetId ?? ''}
                      onClose={() => {
                        setWorksheetEditFilter(null)
                        setWorksheetEditBlockIndex(null)
                        setWorksheetEditBlockContent('')
                      }}
                      filter={worksheetEditFilter}
                      blocks={worksheetEditBlocks}
                      blockIndex={worksheetEditBlockIndex}
                      blockContent={worksheetEditBlockContent}
                      onBlockContentChange={setWorksheetEditBlockContent}
                      onSelectBlock={async (idx) => {
                        setWorksheetEditBlockIndex(idx)
                        const block = worksheetEditBlocks[idx]
                        let nextContent = toEditableBlockContent(
                          block?.content ?? '',
                          block?.type === 'essay' ? 'essay' : 'quiz'
                        )
                        // Luôn ưu tiên lấy từ DB để tránh popup bị ảnh hưởng bởi markdown render lỗi/lặp.
                        if (worksheetId && block) {
                          try {
                            const res = await fetch(`/api/worksheet/${encodeURIComponent(worksheetId)}`)
                            const data = await res.json().catch(() => ({}))
                            const list = Array.isArray(data?.questions) ? data.questions as Array<{ type?: string; content_json?: unknown }> : []
                            const sameTypeIdx = worksheetEditBlocks.slice(0, idx + 1).filter((b) => b.type === block.type).length - 1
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
                            /* fallback dùng markdown hiện tại */
                          }
                        }
                        setWorksheetEditBlockContent(nextContent)
                      }}
                      onCancelEdit={() => {
                        setWorksheetEditBlockIndex(null)
                        setWorksheetEditBlockContent('')
                      }}
                      onSave={() => void handleSaveWorksheetBlockEdit()}
                      saving={worksheetEditSaving}
                      saveDisabled={
                        !worksheetId ||
                        worksheetEditBlockContent.trim() ===
                          (worksheetEditBlockIndex != null && worksheetEditBlocks[worksheetEditBlockIndex]
                            ? toEditableBlockContent(
                                worksheetEditBlocks[worksheetEditBlockIndex].content,
                                worksheetEditBlocks[worksheetEditBlockIndex].type === 'essay' ? 'essay' : 'quiz'
                              )
                            : ''
                          ).trim()
                      }
                      tr={tr}
                    />
                  )}
                </CardContent>
              </Card>
              </div>
            )}

          </>
        )}
        </div>
        )}

        {featureSection === 'exam' && (
          <Card className="border shadow-sm bg-white/80 backdrop-blur border-violet-200/60">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileQuestion className="h-4 w-4 text-violet-600" />
                {tr('Tạo bài thi theo giáo trình', 'Create exam by curriculum', '按课程创建测验', 'カリキュラム別テスト作成', '교육과정 기반 시험 생성')}
              </CardTitle>
              <CardDescription>
                {tr('Chỉ thay đổi giao diện điều hướng. Logic dữ liệu giữ nguyên như hiện tại.', 'Only navigation UI changed. Data logic stays unchanged.', '仅调整导航界面，数据逻辑保持不变。', 'ナビUIのみ変更し、データロジックは現状維持です。', '탐색 UI만 변경하고 데이터 로직은 유지합니다.')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Link href="/tao-bai-thi">
                  <Button className="gap-2 bg-violet-600 hover:bg-violet-700 text-white">
                    <FileQuestion className="h-4 w-4" />
                    {tr('Mở trang Tạo bài thi', 'Open exam creator', '打开测验创建页面', 'テスト作成ページを開く', '시험 생성 페이지 열기')}
                  </Button>
                </Link>

                <div className="rounded border p-3 space-y-2 bg-background">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">
                      {tr('Danh sách bài thi đã tạo', 'Created exams', '已创建测验', '作成済みテスト', '생성된 시험')}
                    </p>
                    <Button type="button" variant="outline" size="sm" onClick={() => void loadCreatedExamItems()} disabled={examListLoading}>
                      {examListLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      {tr('Làm mới', 'Refresh', '刷新', '更新', '새로고침')}
                    </Button>
                  </div>
                  {examListLoading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      {tr('Đang tải...', 'Loading...', '加载中...', '読み込み中...', '불러오는 중...')}
                    </div>
                  ) : createdExamItems.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {tr('Chưa có bài thi nào.', 'No exams yet.', '暂无测验。', 'まだテストがありません。', '아직 시험이 없습니다.')}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {createdExamItems.map((exam) => (
                        <div key={exam.id} className="rounded border p-2 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{exam.title || tr('Bài thi', 'Exam', '测验', 'テスト', '시험')} - {exam.code}</p>
                            <p className="text-xs text-muted-foreground">
                              {exam.totalQuestions} {tr('câu', 'questions', '题', '問', '문항')} - {exam.durationMinutes} {tr('phút', 'minutes', '分钟', '分', '분')}
                            </p>
                            {(() => {
                              const time = formatSessionIsoDateTime(exam.createdAt, uiLocale as WebLocale)
                              if (!time) return null
                              return (
                                <p className="text-xs text-muted-foreground">
                                  {fillI18nTemplate(examSessionCreatedAtTpl, { time })}
                                </p>
                              )
                            })()}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                openDetachedTeacherSlideWindow(
                                  `/giao-trinh/giao-vien/de-thi/${encodeURIComponent(exam.code)}?t=${Date.now()}`
                                )
                              }
                            >
                              {examPageCopy.review}
                            </Button>
                            <Button type="button" size="sm" asChild>
                              <Link
                                href={`/giao-trinh/giao-vien/mo-de/${encodeURIComponent(exam.code)}`}
                                target="_blank"
                              >
                                {examPageCopy.teacherOpenExam}
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void handleOpenExamPreview({
                                code: exam.code,
                                title: exam.title || tr('Bài thi', 'Exam', '测验', 'テスト', '시험'),
                                examUrl: exam.examUrl,
                              })}
                            >
                              {tr('Mở', 'Open', '打开', '開く', '열기')}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setExamAttachTarget({
                                  id: exam.id,
                                  title: exam.title || tr('Bài thi', 'Exam', '测验', 'テスト', '시험'),
                                })
                              }
                              className="gap-1.5"
                            >
                              <Link2 className="h-3.5 w-3.5" aria-hidden />
                              {tcClasses.examAttachToOtherClassButton}
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                setCreatedExamDeleteTarget({
                                  code: exam.code,
                                  title: exam.title || tr('Bài thi', 'Exam', '测验', 'テスト', '시험'),
                                })
                                setCreatedExamDeleteConfirmInput('')
                              }}
                              disabled={examDeletingCode === exam.code}
                              className="gap-1.5"
                            >
                              {examDeletingCode === exam.code ? (
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              {tr('Xóa', 'Delete', '删除', '削除', '삭제')}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {featureSection === 'homework' && (
          <Card className="border shadow-sm bg-white/80 backdrop-blur border-sky-200/60">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <NotebookPen className="h-4 w-4 text-sky-600" />
                {tr(
                  'Tạo bài tập về nhà theo giáo trình',
                  'Create homework by curriculum',
                  '按课程创建家庭作业',
                  'カリキュラムから宿題を作成',
                  '교육과정 기반 숙제 만들기'
                )}
              </CardTitle>
              <CardDescription>
                {tr(
                  'Giống bài thi. Có chấm điểm. Điểm bài tập không tính vào điểm tổng kết. Gán vào lớp và phiếu như bài thi.',
                  'Same as the exam. It is graded. The homework score is not part of the summary grade. Attach to classes and worksheets like exams.',
                  '与测验相同。有分数。作业分数不计入总评。可像测验一样关联班级与练习单。',
                  'テストと同じです。採点します。宿題の点数は総合成績に入りません。クラスやワークシートへの割当はテストと同様です。',
                  '시험과 같습니다. 채점합니다. 숙제 점수는 총점에 들어가지 않습니다. 학급·워크시트 연결은 시험과 같습니다.'
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Link href="/tao-bai-tap-ve-nha">
                  <Button className="gap-2 bg-sky-600 hover:bg-sky-700 text-white">
                    <NotebookPen className="h-4 w-4" />
                    {tr(
                      'Mở trang Tạo bài tập về nhà',
                      'Open homework creator',
                      '打开家庭作业创建页',
                      '宿題作成ページを開く',
                      '숙제 만들기 페이지 열기'
                    )}
                  </Button>
                </Link>

                <div className="rounded border p-3 space-y-2 bg-background">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">
                      {tr(
                        'Danh sách bài tập về nhà đã tạo',
                        'Created homework',
                        '已创建的家庭作业',
                        '作成した宿題',
                        '만든 숙제'
                      )}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void loadCreatedHomeworkItems()}
                      disabled={homeworkListLoading}
                    >
                      {homeworkListLoading ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      {tr('Làm mới', 'Refresh', '刷新', '更新', '새로고침')}
                    </Button>
                  </div>
                  {homeworkListLoading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      {tr('Đang tải...', 'Loading...', '加载中...', '読み込み中...', '불러오는 중...')}
                    </div>
                  ) : createdHomeworkItems.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {tr(
                        'Chưa có bài tập về nhà nào.',
                        'No homework yet.',
                        '暂无家庭作业。',
                        'まだ宿題がありません。',
                        '아직 숙제가 없습니다.'
                      )}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {createdHomeworkItems.map((row) => (
                        <div key={row.id} className="rounded border p-2 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">
                              {row.title
                                || tr('Bài tập về nhà', 'Homework', '家庭作业', '宿題', '숙제')}{' '}
                              - {row.code}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {row.totalQuestions} {tr('câu', 'questions', '题', '問', '문항')} - {row.durationMinutes}{' '}
                              {tr('phút', 'minutes', '分钟', '分', '분')}
                            </p>
                            {(() => {
                              const time = formatSessionIsoDateTime(row.createdAt, uiLocale as WebLocale)
                              if (!time) return null
                              return (
                                <p className="text-xs text-muted-foreground">
                                  {fillI18nTemplate(examSessionCreatedAtTpl, { time })}
                                </p>
                              )
                            })()}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void handleOpenExamPreview(
                                  {
                                    code: row.code,
                                    title:
                                      row.title
                                      || tr('Bài tập về nhà', 'Homework', '家庭作业', '宿題', '숙제'),
                                    examUrl: row.examUrl,
                                  },
                                  true
                                )
                              }
                            >
                              {tr('Mở', 'Open', '打开', '開く', '열기')}
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => void handleDeleteCreatedHomework(row.code)}
                              disabled={homeworkDeletingCode === row.code}
                              className="gap-1.5"
                            >
                              {homeworkDeletingCode === row.code ? (
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              {tr('Xóa', 'Delete', '删除', '削除', '삭제')}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
      <AlertDialog
        open={createdExamDeleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreatedExamDeleteTarget(null)
            setCreatedExamDeleteConfirmInput('')
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tcClasses.examDeleteConfirmTitle}</AlertDialogTitle>
            {createdExamDeleteTarget ? (
              <>
                <p className="text-sm text-foreground">
                  <span className="font-medium">{createdExamDeleteTarget.title}</span>
                  {createdExamDeleteTarget.code.trim() ? (
                    <>
                      {' '}
                      <span className="font-mono text-muted-foreground">
                        ({createdExamDeleteTarget.code.trim()})
                      </span>
                    </>
                  ) : null}
                </p>
                <AlertDialogDescription>{tcClasses.examDeleteConfirmDescription}</AlertDialogDescription>
              </>
            ) : null}
          </AlertDialogHeader>
          {createdExamDeleteTarget ? (
            <div className="space-y-2 rounded-md border-2 border-border bg-muted/30 p-3">
              <p className="text-sm text-muted-foreground">{tcClasses.examDeleteConfirmTypeHint}</p>
              <p className="rounded-md border-2 border-muted-foreground/50 bg-background px-3 py-2 text-center font-mono text-sm font-semibold text-foreground shadow-sm">
                {tcClasses.examDeleteConfirmPhrase}
              </p>
              <Input
                value={createdExamDeleteConfirmInput}
                onChange={(e) => setCreatedExamDeleteConfirmInput(e.target.value)}
                autoComplete="off"
                autoFocus
                className={cn(
                  'h-10 bg-background font-mono text-sm shadow-sm',
                  'border-2 border-muted-foreground/55',
                  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/50'
                )}
                aria-label={tcClasses.examDeleteConfirmTypeHint}
              />
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={examDeletingCode === createdExamDeleteTarget?.code}>
              {tcClasses.cancelAction}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={
                !createdExamDeleteTarget?.code.trim() ||
                examDeletingCode === createdExamDeleteTarget.code ||
                !matchesDestructiveConfirm(createdExamDeleteConfirmInput, tcClasses.examDeleteConfirmPhrase)
              }
              onClick={() => {
                if (!createdExamDeleteTarget?.code) return
                void runDeleteCreatedExam(createdExamDeleteTarget.code)
              }}
            >
              {examDeletingCode === createdExamDeleteTarget?.code
                ? tcClasses.examDeleting
                : tcClasses.examDeleteConfirmAction}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AttachExamToClassDialog
        open={examAttachTarget !== null}
        onOpenChange={(o) => {
          if (!o) setExamAttachTarget(null)
        }}
        sourceSessionId={examAttachTarget?.id ?? ''}
        examTitle={examAttachTarget?.title}
        tc={tcClasses}
        onSuccess={() => void loadCreatedExamItems()}
      />
      {examPreview && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg border bg-background shadow-xl">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <p className="text-sm font-semibold">
                {examPreview.forHomework
                  ? tr(
                      'Quét mã QR làm bài tập',
                      'Scan QR to do homework',
                      '扫码完成家庭作业',
                      'QRで宿題に取り組む',
                      'QR로 숙제하기'
                    )
                  : tr('Quét mã QR làm bài', 'Scan QR to take exam', '扫码参加测验', 'QRをスキャンして受験', 'QR 스캔으로 시험 응시')}
              </p>
              <Button type="button" variant="ghost" size="sm" onClick={() => setExamPreview(null)}>
                {tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
              </Button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm font-medium">{examPreview.title} - {examPreview.code}</p>
              <div className="rounded border p-3 bg-muted/30 flex items-center justify-center min-h-[240px]">
                {examPreview.loadingQr ? (
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                ) : examPreview.qrDataUrl ? (
                  <img src={examPreview.qrDataUrl} alt="QR exam" className="w-56 h-56" />
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {tr('Không tạo được QR. Dùng link bên dưới.', 'Failed to generate QR. Use link below.', '二维码生成失败，请使用下方链接。', 'QR生成に失敗しました。下記リンクを使用してください。', 'QR 생성 실패. 아래 링크를 사용하세요.')}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Input readOnly value={examPreview.examUrl} className="text-xs font-mono" />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigator.clipboard.writeText(examPreview.examUrl)}
                  >
                    {tr('Copy link', 'Copy link', '复制链接', 'リンクをコピー', '링크 복사')}
                  </Button>
                  <Button type="button" size="sm" variant="outline" asChild>
                    <Link href={examPreview.examUrl} target="_blank">
                      {tr('Mở trên máy này', 'Open on this device', '在本机打开', 'この端末で開く', '이 기기에서 열기')}
                    </Link>
                  </Button>
                  {!examPreview.forHomework ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          openDetachedTeacherSlideWindow(
                            `/giao-trinh/giao-vien/de-thi/${encodeURIComponent(examPreview.code)}?t=${Date.now()}`
                          )
                        }
                      >
                        {examPageCopy.review}
                      </Button>
                      <Button type="button" size="sm" asChild>
                        <Link
                          href={`/giao-trinh/giao-vien/mo-de/${encodeURIComponent(examPreview.code)}`}
                          target="_blank"
                        >
                          {examPageCopy.teacherOpenExam}
                        </Link>
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
