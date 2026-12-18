'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { Volume2, Square, Loader2, BookOpen, BookmarkPlus, Check, UserRound, Search } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { TeacherGender } from '@/lib/lop/teacher-public-name'
import { isEnglishCurriculumSubject, STANDARD_ENGLISH_LOCALE } from '@/lib/english-coach/standard-english-voices'
import {
  extractEnglishSpeakableSegments,
  extractEnglishWordAtPoint,
  extractEnglishWordHitAtPoint,
} from '../lib/slide-english-sentences'
import { parseBilingualVisualLines, type BilingualPrimaryLang } from '../lib/slide-bilingual-lines'
import { slideMarkdownToHtml } from './slide-markdown-to-html'
import { AnimatedCharReveal } from './animated-char-reveal'

type WordSenseItem = {
  gloss: string
  exampleTarget: string
  exampleNative: string
}

export type WordLookupData = {
  word: string
  contextSentence: string
  partOfSpeech: string
  meaning: string
  pronunciation: string
  exampleTarget: string
  exampleNative: string
  senses: WordSenseItem[]
  usageLevel?: string
  importanceScore?: number
  contextSensitive?: boolean
  cached?: boolean
}

export type SyncedWordLookupState = {
  open: boolean
  loading: boolean
  error: string | null
  data: WordLookupData | null
}

export type SyncedWordHoverState =
  | {
      slideIndex: number
      blockIndex: number
      lineIndex: number
      start: number
      end: number
    }
  | {
      pointerSyncId: string
      start: number
      end: number
    }
  | null

export type SyncedAudioPlaybackState = {
  loadingKey: string | null
  playingKey: string | null
}

type SlideEnglishAssistContextValue = {
  enabled: boolean
  primaryLang: BilingualPrimaryLang
  wordLookupEnabled: boolean
  toggleWordLookup: () => void
  teacherGender: TeacherGender | null
  authenticated: boolean
  playingKey: string | null
  loadingKey: string | null
  speakEnglish: (text: string) => Promise<void>
  stopAudio: () => void
  openGenderPicker: () => void
  lookupWord: (word: string, contextSentence: string) => Promise<void>
  emitWordHoverSync: (hover: SyncedWordHoverState) => void
  handleProseClick: (e: ReactMouseEvent<HTMLElement>) => void
}

const SlideEnglishAssistContext = createContext<SlideEnglishAssistContextValue | null>(null)

const VIETNAMESE_DIACRITIC_TITLE_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i

/**
 * Xác định khoảng ký tự tiếng Anh trong tiêu đề slide / tiêu đề mục:
 * - "1. Tọa độ ... — Coordinates ..." → phần sau dấu "—"
 * - "1. Present Simple — Thì hiện tại đơn" → phần trước dấu "—"
 * - "1. Present Simple Tense" → toàn bộ tiêu đề
 * Trả về `null` nếu tiêu đề chỉ có tiếng Việt.
 */
function englishRangeInHeading(fullText: string): { start: number; end: number } | null {
  const text = String(fullText || '')
  if (!text.trim()) return null
  for (const sep of [' — ', ' – ']) {
    const idx = text.indexOf(sep)
    if (idx >= 0) {
      const left = text.slice(0, idx)
      const right = text.slice(idx + sep.length)
      const leftHasVi = VIETNAMESE_DIACRITIC_TITLE_RE.test(left)
      const rightHasVi = VIETNAMESE_DIACRITIC_TITLE_RE.test(right)
      if (right.trim() && !rightHasVi && /[A-Za-z]{2,}/.test(right)) {
        return { start: idx + sep.length, end: text.length }
      }
      if (left.trim() && !leftHasVi && /[A-Za-z]{2,}/.test(left)) {
        return { start: 0, end: idx }
      }
    }
  }
  if (!VIETNAMESE_DIACRITIC_TITLE_RE.test(text) && /[A-Za-z]{2,}/.test(text)) {
    return { start: 0, end: text.length }
  }
  return null
}

const HEADING_SYNC_SELECTOR =
  '[data-pointer-sync-id^="slide-title-"], [data-pointer-sync-id^="slide-block-header-"]'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** UUID cố định cho sổ từ cá nhân từ slide khi không có curriculumId UUID hợp lệ. */
const FALLBACK_SLIDE_VOCAB_SESSION_ID = '00000000-0000-4000-8000-00000000e101'

function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

function pcm16MonoToWavBlob(pcmBytes: Uint8Array, sampleRate = 24000): Blob {
  const numChannels = 1
  const bitsPerSample = 16
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8
  const blockAlign = (numChannels * bitsPerSample) / 8
  const dataSize = pcmBytes.byteLength
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitsPerSample, true)
  writeAscii(36, 'data')
  view.setUint32(40, dataSize, true)
  new Uint8Array(buffer, 44).set(pcmBytes)
  return new Blob([buffer], { type: 'audio/wav' })
}

function audioBlobFromBase64(audioBase64: string, mimeType: string): Blob {
  const bytes = base64ToUint8Array(audioBase64)
  const mime = String(mimeType || '').toLowerCase()
  const playable =
    mime.includes('audio/mpeg') ||
    mime.includes('audio/mp3') ||
    mime.includes('audio/wav') ||
    mime.includes('audio/wave') ||
    mime.includes('audio/ogg') ||
    mime.includes('audio/aac') ||
    mime.includes('audio/flac')
  if (playable) {
    return new Blob([bytes as BlobPart], { type: mimeType || 'audio/mpeg' })
  }
  return pcm16MonoToWavBlob(bytes, 24000)
}

export function useSlideEnglishAssist(): SlideEnglishAssistContextValue | null {
  return useContext(SlideEnglishAssistContext)
}

export function SlideEnglishAssistProvider({
  subjectId,
  curriculumId,
  disabled = false,
  forceEnable = false,
  initialTeacherGender = null,
  onTeacherGenderChange,
  onWordLookupSync,
  syncedWordLookup = null,
  onWordHoverSync,
  syncedWordHover = null,
  onAudioStateSync,
  syncedAudioState = null,
  isStudentProjector = false,
  children,
}: {
  subjectId?: string | null
  curriculumId?: string | null
  disabled?: boolean
  /** Bật hỗ trợ nghe + tra từ tiếng Anh ngay cả trên môn khác khi đang ở chế độ Song ngữ Việt–Anh. */
  forceEnable?: boolean
  /** Giới tính giáo viên truyền từ server/sync (ví dụ học sinh xem slide của thầy/cô). */
  initialTeacherGender?: TeacherGender | null
  /** Callback khi giáo viên chọn/lưu giới tính để đồng bộ sang cửa sổ học sinh. */
  onTeacherGenderChange?: (gender: TeacherGender) => void
  /** Giáo viên: đồng bộ trạng thái popup tra từ sang màn hình học sinh. */
  onWordLookupSync?: (state: SyncedWordLookupState) => void
  /** Học sinh: trạng thái popup tra từ được đồng bộ từ màn hình giáo viên. */
  syncedWordLookup?: SyncedWordLookupState | null
  /** Giáo viên: đồng bộ từ tiếng Anh đang di chuột sang màn hình học sinh. */
  onWordHoverSync?: (hover: SyncedWordHoverState) => void
  /** Học sinh: từ tiếng Anh đang được giáo viên di chuột vào. */
  syncedWordHover?: SyncedWordHoverState
  /** Giáo viên: đồng bộ hiệu ứng nút đang tải/đang phát sang màn hình học sinh (chỉ máy GV phát tiếng). */
  onAudioStateSync?: (state: SyncedAudioPlaybackState) => void
  /** Học sinh: trạng thái hiệu ứng nút nghe đồng bộ từ giáo viên (không phát tiếng đúp). */
  syncedAudioState?: SyncedAudioPlaybackState | null
  /** Màn hình chiếu học sinh: tăng kích thước chữ dễ nhìn từ xa, tối giản nút giáo viên. */
  isStudentProjector?: boolean
  children: ReactNode
}) {
  const isEnglishSubject = isEnglishCurriculumSubject(subjectId)
  const primaryLang: BilingualPrimaryLang = isEnglishSubject ? 'en' : 'vi'
  const enabled = !disabled && (Boolean(forceEnable) || isEnglishSubject)
  const [wordLookupEnabled, setWordLookupEnabled] = useState(true)
  const toggleWordLookup = useCallback(() => {
    setWordLookupEnabled((prev) => !prev)
  }, [])
  const [teacherGender, setTeacherGender] = useState<TeacherGender | null>(initialTeacherGender ?? null)
  const [authenticated, setAuthenticated] = useState(false)
  const [genderLoaded, setGenderLoaded] = useState(Boolean(initialTeacherGender))
  const [genderDialogOpen, setGenderDialogOpen] = useState(false)
  const [savingGender, setSavingGender] = useState(false)
  const [genderError, setGenderError] = useState<string | null>(null)

  const [playingKey, setPlayingKey] = useState<string | null>(null)
  const [loadingKey, setLoadingKey] = useState<string | null>(null)
  const [audioError, setAudioError] = useState<string | null>(null)

  const [wordDialogOpen, setWordDialogOpen] = useState(false)
  const [wordLoading, setWordLoading] = useState(false)
  const [wordError, setWordError] = useState<string | null>(null)
  const [wordData, setWordData] = useState<WordLookupData | null>(null)
  const [savingToNotebook, setSavingToNotebook] = useState(false)
  const [savedNotebookWords, setSavedNotebookWords] = useState<Record<string, boolean>>({})

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlsRef = useRef<Map<string, string>>(new Map())
  const pendingSpeakTextRef = useRef<string | null>(null)
  const wordRequestSeqRef = useRef(0)
  const onWordLookupSyncRef = useRef(onWordLookupSync)
  onWordLookupSyncRef.current = onWordLookupSync
  const onWordHoverSyncRef = useRef(onWordHoverSync)
  onWordHoverSyncRef.current = onWordHoverSync
  const onAudioStateSyncRef = useRef(onAudioStateSync)
  onAudioStateSyncRef.current = onAudioStateSync
  const lastHoverSyncKeyRef = useRef<string>('')
  const lastAudioSyncKeyRef = useRef<string>('')

  useEffect(() => {
    const key = `${loadingKey ?? ''}|${playingKey ?? ''}`
    if (key === lastAudioSyncKeyRef.current) return
    lastAudioSyncKeyRef.current = key
    onAudioStateSyncRef.current?.({ loadingKey, playingKey })
  }, [loadingKey, playingKey])

  const displayLoadingKey = loadingKey ?? syncedAudioState?.loadingKey ?? null
  const displayPlayingKey = playingKey ?? syncedAudioState?.playingKey ?? null

  const emitWordLookupSync = useCallback((state: SyncedWordLookupState) => {
    onWordLookupSyncRef.current?.(state)
  }, [])

  const emitWordHoverSync = useCallback((hover: SyncedWordHoverState) => {
    const key = !hover
      ? ''
      : 'pointerSyncId' in hover
        ? `h:${hover.pointerSyncId}:${hover.start}:${hover.end}`
        : `${hover.slideIndex}:${hover.blockIndex}:${hover.lineIndex}:${hover.start}:${hover.end}`
    if (key === lastHoverSyncKeyRef.current) return
    lastHoverSyncKeyRef.current = key
    onWordHoverSyncRef.current?.(hover)
  }, [])

  // Khi tắt chế độ Tra từ bên GV -> xóa ngay highlight trên màn hình học sinh
  useEffect(() => {
    if (!wordLookupEnabled) {
      emitWordHoverSync(null)
    }
  }, [emitWordHoverSync, wordLookupEnabled])

  // Nhận từ đang di chuột từ giáo viên -> đổi màu chính xác từ đó trên màn hình học sinh
  useEffect(() => {
    if (!isStudentProjector) return
    if (!syncedWordHover) {
      clearWordHoverHighlight()
      return
    }
    if ('pointerSyncId' in syncedWordHover) {
      const { pointerSyncId, start, end } = syncedWordHover
      if (!pointerSyncId || end <= start) {
        clearWordHoverHighlight()
        return
      }
      const headingEl = document.querySelector<HTMLElement>(
        `[data-pointer-sync-id="${CSS.escape(pointerSyncId)}"]`
      )
      if (!headingEl) {
        clearWordHoverHighlight()
        return
      }
      const range = buildTextRangeInElement(headingEl, start, end)
      if (!range) {
        clearWordHoverHighlight()
        return
      }
      setWordHoverHighlight(range, 'light')
      return
    }
    const { slideIndex, blockIndex, lineIndex, start, end } = syncedWordHover
    if (end <= start) {
      clearWordHoverHighlight()
      return
    }
    const root = document.querySelector<HTMLElement>(
      `[data-pointer-prose-root][data-slide-index="${slideIndex}"][data-block-index="${blockIndex}"]`
    )
    const lineEl = root?.querySelector<HTMLElement>(`[data-bilingual-line="${lineIndex}"]`)
    if (!lineEl) {
      clearWordHoverHighlight()
      return
    }
    // Không tô màu các chữ chưa gõ ra trên màn hình học sinh
    const visAttr = lineEl.getAttribute('data-bilingual-visible')
    if (visAttr != null) {
      const visNum = Number(visAttr)
      if (Number.isFinite(visNum) && start >= visNum) {
        clearWordHoverHighlight()
        return
      }
    }
    const range = buildTextRangeInElement(lineEl, start, end)
    if (!range) {
      clearWordHoverHighlight()
      return
    }
    setWordHoverHighlight(range, 'light')
  }, [isStudentProjector, syncedWordHover])

  // Nhận trạng thái popup tra từ đồng bộ từ giáo viên (màn hình học sinh)
  useEffect(() => {
    if (!syncedWordLookup) return
    setWordDialogOpen(Boolean(syncedWordLookup.open))
    setWordLoading(Boolean(syncedWordLookup.loading))
    setWordError(syncedWordLookup.error ?? null)
    setWordData(syncedWordLookup.data ?? null)
  }, [syncedWordLookup])

  // Đồng bộ nếu prop initialTeacherGender cập nhật (ví dụ từ sync trình chiếu)
  useEffect(() => {
    if (initialTeacherGender === 'male' || initialTeacherGender === 'female') {
      setTeacherGender(initialTeacherGender)
      setGenderLoaded(true)
    }
  }, [initialTeacherGender])

  // Tải giới tính giáo viên từ DB khi mở slide Tiếng Anh
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetch('/api/profile/teacher-gender', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; gender?: string | null } | null) => {
        if (cancelled || !data) return
        setAuthenticated(Boolean(data.authenticated))
        const dbGender = data.gender === 'male' || data.gender === 'female' ? data.gender : null
        if (!initialTeacherGender && dbGender) {
          setTeacherGender(dbGender)
          onTeacherGenderChange?.(dbGender)
        }
        setGenderLoaded(true)
      })
      .catch(() => {
        if (!cancelled) setGenderLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [enabled, initialTeacherGender, onTeacherGenderChange])

  // Dọn Audio & Object URLs khi unmount
  useEffect(() => {
    const urlMap = objectUrlsRef.current
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
      for (const url of urlMap.values()) {
        URL.revokeObjectURL(url)
      }
      urlMap.clear()
    }
  }, [])

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    setPlayingKey(null)
    setLoadingKey(null)
  }, [])

  const playWithGender = useCallback(
    async (rawText: string, gender: TeacherGender) => {
      const text = rawText.replace(/\s+/g, ' ').trim()
      if (!text) return
      const key = text.toLowerCase()

      if (playingKey === key && audioRef.current) {
        stopAudio()
        return
      }

      stopAudio()
      setAudioError(null)

      const memKey = `${gender}::${STANDARD_ENGLISH_LOCALE}::${key}`
      const playUrl = (url: string) => {
        const audio = new Audio(url)
        audioRef.current = audio
        setPlayingKey(key)
        setLoadingKey(null)
        audio.onended = () => {
          if (audioRef.current === audio) {
            audioRef.current = null
            setPlayingKey(null)
          }
        }
        audio.onerror = () => {
          if (audioRef.current === audio) {
            audioRef.current = null
            setPlayingKey(null)
          }
        }
        audio.play().catch(() => {
          setPlayingKey(null)
          setAudioError('Trình duyệt chặn tự phát âm thanh. Hãy bấm lại nút nghe.')
        })
      }

      const cachedUrl = objectUrlsRef.current.get(memKey)
      if (cachedUrl) {
        playUrl(cachedUrl)
        return
      }

      setLoadingKey(key)
      try {
        const res = await fetch('/api/curriculum-english/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            teacherGender: gender,
            curriculumId: curriculumId ?? null,
          }),
        })
        const data = (await res.json().catch(() => ({}))) as {
          audioBase64?: string
          mimeType?: string
          error?: string
          code?: string
        }
        if (data.code === 'TEACHER_GENDER_REQUIRED') {
          setLoadingKey(null)
          pendingSpeakTextRef.current = text
          setGenderDialogOpen(true)
          return
        }
        if (!res.ok || !data.audioBase64) {
          setLoadingKey(null)
          setAudioError(data.error || 'Không phát được âm thanh lúc này.')
          return
        }
        const blob = audioBlobFromBase64(data.audioBase64, data.mimeType || 'audio/mpeg')
        const url = URL.createObjectURL(blob)
        objectUrlsRef.current.set(memKey, url)
        playUrl(url)
      } catch {
        setLoadingKey(null)
        setAudioError('Lỗi kết nối khi tải giọng đọc.')
      }
    },
    [curriculumId, playingKey, stopAudio]
  )

  const speakEnglish = useCallback(
    async (rawText: string) => {
      const text = rawText.replace(/\s+/g, ' ').trim()
      if (!text) return
      if (!teacherGender) {
        pendingSpeakTextRef.current = text
        setGenderError(null)
        setGenderDialogOpen(true)
        return
      }
      await playWithGender(text, teacherGender)
    },
    [playWithGender, teacherGender]
  )

  const handleSelectTeacherGender = useCallback(
    async (chosen: TeacherGender) => {
      setSavingGender(true)
      setGenderError(null)
      try {
        if (authenticated) {
          const res = await fetch('/api/profile/teacher-gender', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gender: chosen }),
          })
          if (!res.ok) {
            const d = (await res.json().catch(() => ({}))) as { error?: string }
            setGenderError(d.error || 'Không lưu được giới tính giáo viên.')
            setSavingGender(false)
            return
          }
        }
        setTeacherGender(chosen)
        onTeacherGenderChange?.(chosen)
        setGenderDialogOpen(false)
        setSavingGender(false)
        const pending = pendingSpeakTextRef.current
        pendingSpeakTextRef.current = null
        if (pending) {
          void playWithGender(pending, chosen)
        }
      } catch {
        setGenderError('Lỗi mạng khi lưu giới tính.')
        setSavingGender(false)
      }
    },
    [authenticated, onTeacherGenderChange, playWithGender]
  )

  const handleWordDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      setWordDialogOpen(nextOpen)
      if (!nextOpen) {
        emitWordLookupSync({
          open: false,
          loading: false,
          error: null,
          data: null,
        })
      }
    },
    [emitWordLookupSync]
  )

  const lookupWord = useCallback(async (word: string, contextSentence: string) => {
    const cleanWord = word.trim()
    if (!cleanWord) return
    const seq = ++wordRequestSeqRef.current
    const initialData: WordLookupData = {
      word: cleanWord,
      contextSentence,
      partOfSpeech: '',
      meaning: '',
      pronunciation: '',
      exampleTarget: '',
      exampleNative: '',
      senses: [],
    }
    setWordDialogOpen(true)
    setWordLoading(true)
    setWordError(null)
    setWordData(initialData)
    emitWordLookupSync({
      open: true,
      loading: true,
      error: null,
      data: initialData,
    })
    try {
      const res = await fetch('/api/english-coach/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: cleanWord,
          contextSentence,
          targetLanguage: 'English',
          nativeLanguage: 'Vietnamese',
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        partOfSpeech?: string
        meaning?: string
        pronunciation?: string
        exampleTarget?: string
        exampleNative?: string
        senses?: WordSenseItem[]
        usageLevel?: string
        importanceScore?: number
        contextSensitive?: boolean
        cached?: boolean
        error?: string
      }
      if (seq !== wordRequestSeqRef.current) return
      if (!res.ok || !data.meaning) {
        const errMsg = data.error || 'Không tra được nghĩa từ này.'
        setWordError(errMsg)
        setWordLoading(false)
        emitWordLookupSync({
          open: true,
          loading: false,
          error: errMsg,
          data: initialData,
        })
        return
      }
      const resolvedData: WordLookupData = {
        word: cleanWord,
        contextSentence,
        partOfSpeech: String(data.partOfSpeech || ''),
        meaning: String(data.meaning || ''),
        pronunciation: String(data.pronunciation || ''),
        exampleTarget: String(data.exampleTarget || ''),
        exampleNative: String(data.exampleNative || ''),
        senses: Array.isArray(data.senses) ? data.senses.slice(0, 4) : [],
        usageLevel: data.usageLevel,
        importanceScore: data.importanceScore,
        contextSensitive: data.contextSensitive,
        cached: Boolean(data.cached),
      }
      setWordData(resolvedData)
      setWordLoading(false)
      emitWordLookupSync({
        open: true,
        loading: false,
        error: null,
        data: resolvedData,
      })
    } catch {
      if (seq !== wordRequestSeqRef.current) return
      const errMsg = 'Lỗi kết nối khi tra từ.'
      setWordError(errMsg)
      setWordLoading(false)
      emitWordLookupSync({
        open: true,
        loading: false,
        error: errMsg,
        data: initialData,
      })
    }
  }, [emitWordLookupSync])

  const handleSaveWordToNotebook = useCallback(async () => {
    if (!wordData || !authenticated || savingToNotebook) return
    const normKey = wordData.word.toLowerCase()
    if (savedNotebookWords[normKey]) return
    setSavingToNotebook(true)
    try {
      const sessionId =
        curriculumId && UUID_RE.test(curriculumId)
          ? curriculumId
          : FALLBACK_SLIDE_VOCAB_SESSION_ID
      const res = await fetch('/api/english-coach/word-daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          word: wordData.word,
          targetLanguage: 'English',
          nativeLanguage: 'Vietnamese',
          meaning: wordData.meaning,
          pronunciation: wordData.pronunciation,
          exampleTarget: wordData.exampleTarget,
          exampleNative: wordData.exampleNative,
          senses: wordData.senses,
          usageLevel: wordData.usageLevel || 'medium',
          importanceScore: wordData.importanceScore ?? 50,
          contextSensitive: Boolean(wordData.contextSensitive),
          turnIndex: -1,
        }),
      })
      if (res.ok) {
        setSavedNotebookWords((prev) => ({ ...prev, [normKey]: true }))
      }
    } finally {
      setSavingToNotebook(false)
    }
  }, [authenticated, curriculumId, savedNotebookWords, savingToNotebook, wordData])

  const handleProseClick = useCallback(
    (e: ReactMouseEvent<HTMLElement>) => {
      if (!enabled || !wordLookupEnabled) return
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest('button, a, input, textarea, select, [data-teacher-chrome], [data-english-audio-strip]')) {
        return
      }
      // Chỉ cho phép bấm tra từ trong vùng câu tiếng Anh (không tác dụng trên câu tiếng Việt)
      const enZone = target.closest<HTMLElement>('[data-bilingual-en-zone="1"]')
      if (!enZone) return
      const sel = window.getSelection?.()
      if (sel && sel.toString().trim().length > 0) return

      const extracted = extractEnglishWordAtPoint(
        enZone.ownerDocument,
        e.clientX,
        e.clientY,
        enZone
      )
      if (!extracted) return
      e.stopPropagation()
      void lookupWord(extracted.word, extracted.sentence)
    },
    [enabled, lookupWord, wordLookupEnabled]
  )

  const openGenderPicker = useCallback(() => {
    setGenderError(null)
    setGenderDialogOpen(true)
  }, [])

  // Cho phép di chuột đổi màu & bấm tra từ trên phần tiếng Anh của tiêu đề slide và tiêu đề mục (sau dấu "—")
  useEffect(() => {
    if (!enabled || !wordLookupEnabled) return
    let lastHoveredHeading: HTMLElement | null = null
    const tone: 'light' | 'dark' = isStudentProjector ? 'light' : 'dark'

    const clearHeadingHover = () => {
      if (lastHoveredHeading) {
        lastHoveredHeading.style.cursor = ''
        lastHoveredHeading = null
        clearWordHoverHighlight()
        emitWordHoverSync(null)
      }
    }

    const resolveHeadingHit = (targetEl: HTMLElement | null, clientX: number, clientY: number) => {
      if (!targetEl) return null
      if (targetEl.closest('button, a, input, textarea, select, [data-teacher-chrome], [data-english-audio-strip]')) {
        return null
      }
      const headingEl = targetEl.closest<HTMLElement>(HEADING_SYNC_SELECTOR)
      if (!headingEl) return null
      const fullText = headingEl.textContent || ''
      const enRange = englishRangeInHeading(fullText)
      if (!enRange) return null
      const hit = extractEnglishWordHitAtPoint(headingEl.ownerDocument, clientX, clientY, headingEl)
      if (!hit) return null
      const absStart = textOffsetInContainer(headingEl, hit.node, hit.start)
      const absEnd = textOffsetInContainer(headingEl, hit.node, hit.end)
      if (absStart == null || absEnd == null || absStart < enRange.start || absEnd > enRange.end || absEnd <= absStart) return null
      return {
        headingEl,
        pointerSyncId: headingEl.getAttribute('data-pointer-sync-id') || '',
        hit,
        absStart,
        absEnd,
        enSentence: fullText.slice(enRange.start, enRange.end).replace(/\s+/g, ' ').trim(),
      }
    }

    const onMouseMove = (e: MouseEvent) => {
      const targetEl = e.target as HTMLElement | null
      const resolved = resolveHeadingHit(targetEl, e.clientX, e.clientY)
      if (!resolved) {
        clearHeadingHover()
        return
      }
      if (lastHoveredHeading && lastHoveredHeading !== resolved.headingEl) {
        lastHoveredHeading.style.cursor = ''
      }
      lastHoveredHeading = resolved.headingEl
      try {
        const range = resolved.headingEl.ownerDocument.createRange()
        range.setStart(resolved.hit.node, resolved.hit.start)
        range.setEnd(resolved.hit.node, resolved.hit.end)
        setWordHoverHighlight(range, tone)
        resolved.headingEl.style.cursor = 'pointer'
        if (resolved.pointerSyncId) {
          emitWordHoverSync({
            pointerSyncId: resolved.pointerSyncId,
            start: resolved.absStart,
            end: resolved.absEnd,
          })
        }
      } catch {
        clearHeadingHover()
      }
    }

    const onClick = (e: MouseEvent) => {
      const sel = window.getSelection?.()
      if (sel && sel.toString().trim().length > 0) return
      const targetEl = e.target as HTMLElement | null
      const resolved = resolveHeadingHit(targetEl, e.clientX, e.clientY)
      if (!resolved) return
      e.stopPropagation()
      void lookupWord(resolved.hit.word, resolved.enSentence)
    }

    document.addEventListener('mousemove', onMouseMove, true)
    document.addEventListener('click', onClick, true)
    return () => {
      clearHeadingHover()
      document.removeEventListener('mousemove', onMouseMove, true)
      document.removeEventListener('click', onClick, true)
    }
  }, [emitWordHoverSync, enabled, isStudentProjector, lookupWord, wordLookupEnabled])

  const value = useMemo<SlideEnglishAssistContextValue>(
    () => ({
      enabled,
      primaryLang,
      wordLookupEnabled,
      toggleWordLookup,
      teacherGender,
      authenticated,
      playingKey: displayPlayingKey,
      loadingKey: displayLoadingKey,
      speakEnglish,
      stopAudio,
      openGenderPicker,
      lookupWord,
      emitWordHoverSync,
      handleProseClick,
    }),
    [
      authenticated,
      displayLoadingKey,
      displayPlayingKey,
      emitWordHoverSync,
      enabled,
      handleProseClick,
      lookupWord,
      openGenderPicker,
      primaryLang,
      speakEnglish,
      stopAudio,
      teacherGender,
      toggleWordLookup,
      wordLookupEnabled,
    ]
  )

  return (
    <SlideEnglishAssistContext.Provider value={value}>
      {children}

      {(enabled || wordDialogOpen) && (
        <>
          {/* Modal yêu cầu giáo viên điền giới tính trước khi phát âm thanh */}
          <Dialog open={genderDialogOpen} onOpenChange={setGenderDialogOpen}>
            <DialogContent overlayClassName="z-[135]" className="max-w-md z-[140]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <UserRound className="h-5 w-5 text-sky-600" />
                  Chọn giới tính giáo viên (Tiếng Anh Anh-Anh)
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed">
                  Hệ thống dùng <strong>1 giọng nam Anh-Anh chuẩn</strong> cho giáo viên nam và{' '}
                  <strong>1 giọng nữ Anh-Anh chuẩn</strong> cho giáo viên nữ, đồng thời lưu cache dùng lại cho các bài giảng và phần Học ngoại ngữ.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingGender}
                  onClick={() => void handleSelectTeacherGender('male')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 text-center transition-all hover:border-sky-500 hover:bg-sky-50/70 dark:hover:bg-sky-950/30',
                    teacherGender === 'male'
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  )}
                >
                  <span className="text-2xl" aria-hidden="true">👨‍🏫</span>
                  <span className="font-semibold text-sm">Giáo viên Nam</span>
                  <span className="text-xs text-muted-foreground">Giọng nam Anh-Anh chuẩn</span>
                </button>
                <button
                  type="button"
                  disabled={savingGender}
                  onClick={() => void handleSelectTeacherGender('female')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 text-center transition-all hover:border-rose-500 hover:bg-rose-50/70 dark:hover:bg-rose-950/30',
                    teacherGender === 'female'
                      ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  )}
                >
                  <span className="text-2xl" aria-hidden="true">👩‍🏫</span>
                  <span className="font-semibold text-sm">Giáo viên Nữ</span>
                  <span className="text-xs text-muted-foreground">Giọng nữ Anh-Anh chuẩn</span>
                </button>
              </div>
              {savingGender && (
                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground pt-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Đang lưu giới tính vào hồ sơ...
                </div>
              )}
              {genderError && <p className="text-xs text-rose-600 text-center">{genderError}</p>}
              {!genderLoaded && (
                <p className="text-[11px] text-muted-foreground text-center">
                  Bạn chỉ cần chọn một lần duy nhất cho tài khoản của mình.
                </p>
              )}
            </DialogContent>
          </Dialog>

          {/* Popup tra từ tiếng Anh dùng chung kho language_coach_vocab_cache (đồng bộ sang màn hình học sinh) */}
          <Dialog open={wordDialogOpen} onOpenChange={handleWordDialogOpenChange}>
            <DialogContent
              data-word-lookup-popup=""
              overlayClassName="z-[135]"
              className="max-w-xl z-[140]"
            >
              <DialogHeader data-word-lookup-anchor="header">
                <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
                  <BookOpen className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span className="text-xl font-bold tracking-tight">
                    {wordData?.word || 'Tra từ'}
                  </span>
                  {wordData?.partOfSpeech ? (
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {wordData.partOfSpeech}
                    </span>
                  ) : null}
                  {wordData?.pronunciation ? (
                    <span className="text-base font-normal text-sky-700 dark:text-sky-300">
                      /{wordData.pronunciation.replace(/^\/|\/$/g, '')}/
                    </span>
                  ) : null}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Nghĩa tiếng Việt, phiên âm và ví dụ của từ tiếng Anh trên slide.
                </DialogDescription>
              </DialogHeader>

              {wordLoading ? (
                <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  Đang tra từ trong kho từ điển chung...
                </div>
              ) : wordError ? (
                <p className="py-3 text-sm text-rose-600">{wordError}</p>
              ) : wordData ? (
                <div className="space-y-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-word-lookup-anchor="speak-word"
                      data-english-audio-btn="1"
                      className={cn(
                        'h-8 gap-1.5 text-xs transition-all',
                        displayPlayingKey === wordData.word.toLowerCase() &&
                          'border-sky-500 bg-sky-100 text-sky-900 ring-2 ring-sky-400/50 dark:bg-sky-900/50 dark:text-sky-100',
                        displayLoadingKey === wordData.word.toLowerCase() &&
                          'border-sky-400 bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                      )}
                      onClick={() => void speakEnglish(wordData.word)}
                    >
                      {displayLoadingKey === wordData.word.toLowerCase() ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                      ) : displayPlayingKey === wordData.word.toLowerCase() ? (
                        <Square className="h-3 w-3 fill-current text-sky-600 animate-pulse" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                      )}
                      Nghe phát âm ({teacherGender === 'male' ? 'Thầy' : teacherGender === 'female' ? 'Cô' : 'Anh-Anh'})
                    </Button>

                    {authenticated && (
                      <Button
                        type="button"
                        size="sm"
                        variant={savedNotebookWords[wordData.word.toLowerCase()] ? 'secondary' : 'outline'}
                        data-word-lookup-anchor="save-word"
                        className="h-8 gap-1.5 text-xs"
                        disabled={savingToNotebook || savedNotebookWords[wordData.word.toLowerCase()]}
                        onClick={() => void handleSaveWordToNotebook()}
                      >
                        {savedNotebookWords[wordData.word.toLowerCase()] ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Đã lưu vào sổ từ
                          </>
                        ) : savingToNotebook ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Đang lưu...
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5 text-emerald-600" />
                            Lưu vào sổ từ của tôi
                          </>
                        )}
                      </Button>
                    )}

                    <span className="ml-auto text-[11px] text-emerald-700 dark:text-emerald-400">
                      {wordData.cached ? 'Từ kho dùng chung' : 'Đã lưu vào kho dùng chung'}
                    </span>
                  </div>

                  <div
                    data-word-lookup-anchor="meaning"
                    className="rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 p-3"
                  >
                    <p className="text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                      {wordData.meaning}
                    </p>
                  </div>

                  {wordData.senses.length > 0 ? (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {wordData.senses.map((sense, idx) => (
                        <div
                          key={idx}
                          data-word-lookup-anchor={`sense-${idx}`}
                          className="rounded-lg border border-slate-200 dark:border-slate-700/80 p-2.5 space-y-1"
                        >
                          {sense.gloss ? (
                            <p className="font-medium text-xs text-slate-800 dark:text-slate-200">
                              {idx + 1}. {sense.gloss}
                            </p>
                          ) : null}
                          {sense.exampleTarget ? (
                            <div className="flex items-start gap-1.5">
                              <button
                                type="button"
                                data-english-audio-btn="1"
                                onClick={() => void speakEnglish(sense.exampleTarget)}
                                className={cn(
                                  'mt-0.5 shrink-0 rounded p-1 transition-all',
                                  displayPlayingKey === sense.exampleTarget.toLowerCase()
                                    ? 'bg-sky-500 text-white ring-2 ring-sky-300 animate-pulse'
                                    : 'text-sky-600 hover:bg-sky-100 dark:hover:bg-sky-900/40'
                                )}
                                title="Nghe câu ví dụ"
                              >
                                {displayLoadingKey === sense.exampleTarget.toLowerCase() ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : displayPlayingKey === sense.exampleTarget.toLowerCase() ? (
                                  <Square className="h-3 w-3 fill-current" />
                                ) : (
                                  <Volume2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                                  {sense.exampleTarget}
                                </p>
                                {sense.exampleNative ? (
                                  <p className="text-xs text-muted-foreground">{sense.exampleNative}</p>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : wordData.exampleTarget ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 p-2.5 flex items-start gap-2">
                      <button
                        type="button"
                        data-english-audio-btn="1"
                        onClick={() => void speakEnglish(wordData.exampleTarget)}
                        className={cn(
                          'mt-0.5 shrink-0 rounded p-1 transition-all',
                          displayPlayingKey === wordData.exampleTarget.toLowerCase()
                            ? 'bg-sky-500 text-white ring-2 ring-sky-300 animate-pulse'
                            : 'text-sky-600 hover:bg-sky-100 dark:hover:bg-sky-900/40'
                        )}
                        title="Nghe câu ví dụ"
                      >
                        {displayLoadingKey === wordData.exampleTarget.toLowerCase() ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : displayPlayingKey === wordData.exampleTarget.toLowerCase() ? (
                          <Square className="h-3 w-3 fill-current" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <div>
                        <p className="text-xs font-medium">{wordData.exampleTarget}</p>
                        {wordData.exampleNative ? (
                          <p className="text-xs text-muted-foreground">{wordData.exampleNative}</p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {audioError ? <p className="text-xs text-rose-600">{audioError}</p> : null}
            </DialogContent>
          </Dialog>
        </>
      )}
    </SlideEnglishAssistContext.Provider>
  )
}

const HOVER_HIGHLIGHT_LIGHT = 'en-word-hover-light'
const HOVER_HIGHLIGHT_DARK = 'en-word-hover-dark'

function clearWordHoverHighlight(): void {
  if (typeof CSS === 'undefined' || typeof CSS.highlights === 'undefined') return
  CSS.highlights.delete(HOVER_HIGHLIGHT_LIGHT)
  CSS.highlights.delete(HOVER_HIGHLIGHT_DARK)
}

function textOffsetInContainer(container: HTMLElement, targetNode: Text, localOffset: number): number | null {
  const walker = container.ownerDocument.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let acc = 0
  let n: Node | null
  while ((n = walker.nextNode())) {
    const t = n as Text
    if (t.parentElement?.closest('[aria-hidden="true"]')) continue
    if (t === targetNode) return acc + localOffset
    acc += t.data.length
  }
  return null
}

function buildTextRangeInElement(container: HTMLElement, start: number, end: number): Range | null {
  const walker = container.ownerDocument.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let acc = 0
  let startNode: Text | null = null
  let startOff = 0
  let endNode: Text | null = null
  let endOff = 0
  let n: Node | null
  while ((n = walker.nextNode())) {
    const t = n as Text
    if (t.parentElement?.closest('[aria-hidden="true"]')) continue
    const len = t.data.length
    if (!startNode && start >= acc && start < acc + len) {
      startNode = t
      startOff = start - acc
    }
    if (end > acc && end <= acc + len) {
      endNode = t
      endOff = end - acc
      break
    }
    acc += len
  }
  if (!startNode || !endNode) return null
  try {
    const range = container.ownerDocument.createRange()
    range.setStart(startNode, startOff)
    range.setEnd(endNode, endOff)
    return range
  } catch {
    return null
  }
}

function setWordHoverHighlight(range: Range, tone: 'light' | 'dark'): void {
  if (typeof CSS === 'undefined' || typeof CSS.highlights === 'undefined' || typeof Highlight === 'undefined') {
    return
  }
  const activeName = tone === 'dark' ? HOVER_HIGHLIGHT_DARK : HOVER_HIGHLIGHT_LIGHT
  const otherName = tone === 'dark' ? HOVER_HIGHLIGHT_LIGHT : HOVER_HIGHLIGHT_DARK
  CSS.highlights.delete(otherName)
  const hl = new Highlight(range)
  hl.priority = 10
  CSS.highlights.set(activeName, hl)
}

/**
 * Hiển thị văn bản Song ngữ Việt–Anh theo từng cặp trực quan:
 * - Mỗi cặp (Việt + Anh) tách rõ với cặp tiếp theo bằng khoảng thở & vạch mờ (chỉ hiện khi gõ tới).
 * - Thanh xanh + nền nhấn + nhãn `EN` + nút loa của dòng tiếng Anh CHỈ hiển thị khi hiệu ứng gõ đã chạy tới dòng đó.
 * - Khi bật chế độ Tra từ, di chuột lên từ tiếng Anh nào sẽ đổi màu chính xác từ đó qua CSS Custom Highlight API (không sửa DOM).
 */
export function BilingualProseRenderer({
  text,
  tone = 'light',
  visibleCount,
  showCursor = false,
  penWhenEmpty = false,
  pendingClassName,
  viClassName,
}: {
  text: string
  tone?: 'light' | 'dark'
  /** Khi đang gõ từng chữ: số ký tự đã hiện trong `text`. Bỏ trống = hiện tĩnh đầy đủ. */
  visibleCount?: number | null
  showCursor?: boolean
  penWhenEmpty?: boolean
  pendingClassName?: string
  viClassName?: string
}) {
  const assist = useSlideEnglishAssist()
  const primaryLang: BilingualPrimaryLang = assist?.primaryLang ?? 'vi'
  const isEnglishPrimary = primaryLang === 'en'
  const lines = useMemo(() => parseBilingualVisualLines(text, primaryLang), [primaryLang, text])
  const hasPairedSecondary = useMemo(() => lines.some((l) => l.pairedWithAbovePrimary), [lines])
  const isTyping = visibleCount != null
  const wordLookupOn = Boolean(assist?.enabled && assist?.wordLookupEnabled)

  useEffect(() => {
    if (!wordLookupOn) clearWordHoverHighlight()
    return () => {
      clearWordHoverHighlight()
    }
  }, [wordLookupOn])

  const handleLineMouseMove = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>, lineIndex: number, lineVisibleChars: number) => {
      const container = e.currentTarget
      if (!wordLookupOn) {
        container.style.cursor = ''
        clearWordHoverHighlight()
        assist?.emitWordHoverSync(null)
        return
      }
      const target = e.target as HTMLElement | null
      if (target?.closest('button, a, [data-teacher-chrome], [data-english-audio-strip]')) {
        container.style.cursor = ''
        clearWordHoverHighlight()
        assist?.emitWordHoverSync(null)
        return
      }
      const hit = extractEnglishWordHitAtPoint(container.ownerDocument, e.clientX, e.clientY, container)
      // Không đổi màu các chữ chưa gõ (đang ẩn trong suốt trên màn hình học sinh)
      if (!hit || (isTyping && !pendingClassName && hit.start >= lineVisibleChars)) {
        container.style.cursor = ''
        clearWordHoverHighlight()
        assist?.emitWordHoverSync(null)
        return
      }
      try {
        const range = container.ownerDocument.createRange()
        range.setStart(hit.node, hit.start)
        range.setEnd(hit.node, hit.end)
        setWordHoverHighlight(range, tone)
        container.style.cursor = 'pointer'

        const proseRoot = container.closest<HTMLElement>('[data-pointer-prose-root]')
        const slideIndex = Number(proseRoot?.getAttribute('data-slide-index'))
        const blockIndex = Number(proseRoot?.getAttribute('data-block-index'))
        const absStart = textOffsetInContainer(container, hit.node, hit.start)
        const absEnd = textOffsetInContainer(container, hit.node, hit.end)
        if (
          Number.isFinite(slideIndex) &&
          Number.isFinite(blockIndex) &&
          absStart != null &&
          absEnd != null &&
          absEnd > absStart
        ) {
          assist?.emitWordHoverSync({
            slideIndex,
            blockIndex,
            lineIndex,
            start: absStart,
            end: absEnd,
          })
        }
      } catch {
        container.style.cursor = ''
        clearWordHoverHighlight()
        assist?.emitWordHoverSync(null)
      }
    },
    [assist, isTyping, pendingClassName, tone, wordLookupOn]
  )

  const handleLineMouseLeave = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      e.currentTarget.style.cursor = ''
      clearWordHoverHighlight()
      assist?.emitWordHoverSync(null)
    },
    [assist]
  )

  if (lines.length === 0) return null

  return (
    <div className="min-w-0 max-w-full">
      {lines.map((line, idx) => {
        const lineVisible = isTyping
          ? Math.max(0, Math.min(line.charLength, visibleCount - line.charStart))
          : line.charLength
        /** Thanh xanh, nền nhấn, vạch ngăn và nhãn EN CHỈ hiện khi hiệu ứng gõ đã chạy tới dòng này. */
        const lineReached = !isTyping || lineVisible > 0
        const lineShowCursor =
          isTyping &&
          showCursor &&
          (visibleCount >= line.charStart && visibleCount < line.charStart + line.charLength)
        const linePenEmpty = isTyping && penWhenEmpty && idx === 0 && visibleCount === 0

        const speakKey = line.speakText ? line.speakText.toLowerCase() : null
        const isLoading = Boolean(speakKey && assist?.loadingKey === speakKey)
        const isPlaying = Boolean(speakKey && assist?.playingKey === speakKey)

        const isEn = line.kind === 'en'
        const isViSubtitle = isEnglishPrimary && line.kind === 'vi'
        const isSecondaryBox = isEnglishPrimary ? isViSubtitle : isEn
        const showPairDivider = hasPairedSecondary && line.startsNewPair
        const showAudioBtn = Boolean(
          line.speakText &&
            assist?.enabled &&
            !(isEnglishPrimary && line.kind === 'vi' && line.pairedWithAbovePrimary)
        )

        return (
          <div
            key={`${idx}-${line.charStart}`}
            className={cn(
              'transition-colors duration-200',
              showPairDivider &&
                cn(
                  'mt-4 pt-3 border-t',
                  lineReached
                    ? tone === 'dark'
                      ? 'border-slate-700/60'
                      : 'border-slate-200/90'
                    : 'border-transparent'
                ),
              line.pairedWithAbovePrimary && 'mt-1.5',
              !showPairDivider && !line.pairedWithAbovePrimary && idx > 0 && 'mt-2',
              isSecondaryBox &&
                cn(
                  'border-l-[3px] rounded-r-lg pl-3 pr-2',
                  isViSubtitle ? 'py-1' : 'py-1.5',
                  isViSubtitle
                    ? tone === 'dark'
                      ? 'text-amber-100/90'
                      : 'text-slate-700'
                    : tone === 'dark'
                      ? 'text-sky-200'
                      : 'text-sky-900',
                  lineReached
                    ? isViSubtitle
                      ? tone === 'dark'
                        ? 'border-amber-400/75 bg-amber-500/10'
                        : 'border-amber-500/80 bg-amber-50/85'
                      : tone === 'dark'
                        ? 'border-sky-400/85 bg-sky-500/10'
                        : 'border-sky-500 bg-sky-50/90'
                    : 'border-transparent bg-transparent'
                ),
              !isSecondaryBox && (viClassName ?? (tone === 'dark' ? 'text-emerald-200' : 'text-slate-950'))
            )}
          >
            <div className="flex items-start gap-2 min-w-0">
              {isSecondaryBox && (
                <span
                  aria-hidden="true"
                  data-teacher-chrome
                  className={cn(
                    'mt-1 shrink-0 select-none rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase leading-none transition-opacity duration-200',
                    isViSubtitle
                      ? tone === 'dark'
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-400/35'
                        : 'bg-amber-100 text-amber-800 border border-amber-300/80'
                      : tone === 'dark'
                        ? 'bg-sky-400/20 text-sky-200 border border-sky-400/35'
                        : 'bg-sky-100 text-sky-700 border border-sky-300/80',
                    !lineReached && 'opacity-0'
                  )}
                >
                  {isViSubtitle ? 'VI' : 'EN'}
                </span>
              )}

              <div
                data-bilingual-line={idx}
                data-bilingual-en-zone={isEn ? '1' : undefined}
                data-bilingual-visible={isTyping && !pendingClassName ? lineVisible : undefined}
                onMouseMove={isEn && wordLookupOn ? (e) => handleLineMouseMove(e, idx, lineVisible) : undefined}
                onMouseLeave={isEn && wordLookupOn ? handleLineMouseLeave : undefined}
                className={cn(
                  'min-w-0 flex-1',
                  isViSubtitle && 'text-[0.86em] font-normal',
                  !isEnglishPrimary && isEn && 'text-[0.92em] font-medium'
                )}
              >
                {isTyping ? (
                  <AnimatedCharReveal
                    text={line.raw}
                    visibleCount={lineVisible}
                    showCursor={lineShowCursor}
                    penWhenEmpty={linePenEmpty}
                    pendingClassName={pendingClassName}
                  />
                ) : (
                  <div
                    className="min-w-0 max-w-full [&_p:last-child]:mb-0"
                    dangerouslySetInnerHTML={{ __html: slideMarkdownToHtml(line.raw) }}
                  />
                )}
              </div>

              {showAudioBtn ? (
                <button
                  type="button"
                  aria-hidden="true"
                  data-teacher-chrome
                  data-english-audio-strip
                  onClick={(e) => {
                    e.stopPropagation()
                    if (line.speakText) void assist?.speakEnglish(line.speakText)
                  }}
                  title={`Nghe giọng Anh-Anh: ${line.speakText}`}
                  className={cn(
                    'mt-0.5 shrink-0 inline-flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-200 print:hidden',
                    !lineReached && 'opacity-0 pointer-events-none',
                    isPlaying
                      ? tone === 'dark'
                        ? 'border-sky-300 bg-sky-400/35 text-white shadow-sm'
                        : 'border-sky-500 bg-sky-500 text-white shadow-sm'
                      : tone === 'dark'
                        ? 'border-sky-400/40 bg-sky-500/20 text-sky-200 hover:bg-sky-500/35'
                        : 'border-sky-300 bg-white text-sky-700 hover:bg-sky-100 shadow-xs'
                  )}
                >
                  {isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isPlaying ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Thanh tiện ích gọn dưới mỗi block tiếng Anh/Song ngữ:
 * - Hiển thị & đổi giới tính giọng đọc Anh-Anh (Thầy / Cô).
 * - Bật / tắt chế độ bấm từ tiếng Anh để tra nghĩa (tự lưu kho dùng chung).
 * (Mỗi câu tiếng Anh đã có nút loa trực tiếp ngay trên dòng đó nên không lặp lại pill dài.)
 */
export function SlideEnglishBlockAudioStrip({
  content,
  tone = 'light',
}: {
  content: string
  tone?: 'light' | 'dark'
}) {
  const assist = useSlideEnglishAssist()
  const hasEnglish = useMemo(
    () => (assist?.enabled ? extractEnglishSpeakableSegments(content, 1).length > 0 : false),
    [assist?.enabled, content]
  )

  if (!assist?.enabled || !hasEnglish) return null

  const genderLabel =
    assist.teacherGender === 'male'
      ? 'Giọng Thầy (Anh-Anh)'
      : assist.teacherGender === 'female'
        ? 'Giọng Cô (Anh-Anh)'
        : 'Chọn giới tính GV'

  return (
    <div
      data-teacher-chrome
      data-english-audio-strip
      className={cn(
        'mt-3 pt-2 border-t flex flex-wrap items-center gap-2 print:hidden',
        tone === 'dark' ? 'border-slate-700/60' : 'border-slate-200/80'
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          assist.openGenderPicker()
        }}
        title="Đổi hoặc chọn giới tính giáo viên (Nam/Nữ Anh-Anh chuẩn)"
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors',
          tone === 'dark'
            ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
            : 'border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100'
        )}
      >
        <UserRound className="h-3 w-3 shrink-0" />
        <span>{genderLabel}</span>
      </button>

      <button
        type="button"
        role="switch"
        aria-checked={assist.wordLookupEnabled}
        onClick={(e) => {
          e.stopPropagation()
          assist.toggleWordLookup()
        }}
        title="Gạt bật hoặc tắt chế độ bấm trực tiếp vào từ tiếng Anh để tra nghĩa & lưu kho DB dùng chung"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full pl-2.5 pr-1.5 py-0.5 text-[11px] font-medium border transition-colors',
          assist.wordLookupEnabled
            ? tone === 'dark'
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
              : 'border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            : tone === 'dark'
              ? 'border-slate-600 bg-slate-800/70 text-slate-300 hover:bg-slate-700'
              : 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200'
        )}
      >
        <Search className="h-3 w-3 shrink-0" />
        <span>Tra từ</span>
        <span
          aria-hidden="true"
          className={cn(
            'relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors',
            assist.wordLookupEnabled
              ? 'bg-emerald-400'
              : tone === 'dark'
                ? 'bg-slate-600'
                : 'bg-slate-300'
          )}
        >
          <span
            className={cn(
              'inline-block h-2.5 w-2.5 transform rounded-full bg-white shadow transition-transform',
              assist.wordLookupEnabled ? 'translate-x-3' : 'translate-x-0.5'
            )}
          />
        </span>
      </button>

      {assist.wordLookupEnabled ? (
        <span
          className={cn(
            'text-[11px]',
            tone === 'dark' ? 'text-slate-400' : 'text-slate-500'
          )}
        >
          Bấm vào từ tiếng Anh bất kỳ để tra nghĩa &amp; lưu kho chung
        </span>
      ) : null}
    </div>
  )
}
