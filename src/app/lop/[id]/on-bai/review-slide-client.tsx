'use client'

import { useCallback, useMemo, useState } from 'react'
import { Languages, Loader2 } from 'lucide-react'
import { NanoAISlideViewer } from '@/app/tao-giao-trinh/components/nano-ai-slide-viewer'
import { goToPreviousPage } from '@/components/navigation/browser-back-control'
import type { AISlideData } from '@/app/tao-giao-trinh/lib/curriculum-to-slides'
import { tr } from '@/app/tao-giao-trinh/components/xem-slide-student-ui-locale'
import { isEnglishCurriculumSubject } from '@/lib/english-coach/standard-english-voices'
import {
  slidesHaveNativeBilingual,
  stripBilingualEnglishFromSlides,
} from '@/app/tao-giao-trinh/lib/slide-bilingual-lines'
import type { TeacherGender } from '@/lib/lop/teacher-public-name'
import { cn } from '@/lib/utils'

function markdownFromSlides(slides: AISlideData[]): string {
  return slides
    .map((slide) => {
      const body = slide.blocks
        .filter((block) => !block.isAnswer)
        .map((block) => `### ${block.header}\n${block.content}`)
        .join('\n\n')
      return `## ${slide.title}\n\n${body}`
    })
    .join('\n\n')
}

export function ReviewSlideClient({
  slides,
  initialBilingualSlides = null,
  markdown,
  topic,
  backHref,
  locale,
  subjectId,
  gradeLevelId,
  curriculumId,
  lessonNo = 1,
  teacherGender,
}: {
  slides: AISlideData[]
  initialBilingualSlides?: AISlideData[] | null
  markdown: string
  topic: string
  backHref: string
  locale: string
  subjectId?: string
  gradeLevelId?: string
  curriculumId?: string
  lessonNo?: number
  teacherGender?: TeacherGender | null
}) {
  const hasNativeBilingual = useMemo(() => slidesHaveNativeBilingual(slides), [slides])
  const viOnlyFromNative = useMemo(
    () => (hasNativeBilingual ? stripBilingualEnglishFromSlides(slides) : null),
    [hasNativeBilingual, slides]
  )
  const [bilingualSlides, setBilingualSlides] = useState<AISlideData[] | null>(
    hasNativeBilingual ? slides : initialBilingualSlides
  )
  const [bilingualOn, setBilingualOn] = useState(hasNativeBilingual)
  const [loadingBilingual, setLoadingBilingual] = useState(false)
  const [bilingualError, setBilingualError] = useState<string | null>(null)

  const canToggleBilingual = !isEnglishCurriculumSubject(subjectId) && slides.length > 0

  const handleToggleBilingual = useCallback(async () => {
    if (!canToggleBilingual || loadingBilingual) return
    setBilingualError(null)
    if (bilingualOn) {
      setBilingualOn(false)
      return
    }
    if (bilingualSlides && bilingualSlides.length === slides.length) {
      setBilingualOn(true)
      return
    }
    setLoadingBilingual(true)
    try {
      const res = await fetch('/api/curriculum-english/bilingual-slides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          curriculumId: curriculumId ?? null,
          lessonNo,
          subjectId: subjectId ?? null,
          gradeLevelId: gradeLevelId ?? null,
          topic,
          slides,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        slides?: AISlideData[]
        error?: string
      }
      if (!res.ok || !Array.isArray(data.slides) || data.slides.length === 0) {
        setBilingualError(data.error || 'Không tải được Song ngữ Việt Anh.')
        return
      }
      setBilingualSlides(data.slides)
      setBilingualOn(true)
    } catch {
      setBilingualError('Lỗi kết nối khi bật Song ngữ Việt Anh.')
    } finally {
      setLoadingBilingual(false)
    }
  }, [
    bilingualOn,
    bilingualSlides,
    canToggleBilingual,
    curriculumId,
    gradeLevelId,
    lessonNo,
    loadingBilingual,
    slides,
    subjectId,
    topic,
  ])

  const activeSlides = bilingualOn
    ? (bilingualSlides ?? slides)
    : (viOnlyFromNative ?? slides)
  const activeMarkdown = useMemo(
    () => (activeSlides === slides ? markdown : markdownFromSlides(activeSlides)),
    [activeSlides, markdown, slides]
  )

  return (
    <>
      <NanoAISlideViewer
        curriculumMarkdown={activeMarkdown}
        topic={topic}
        onClose={() => goToPreviousPage(backHref)}
        aiSlides={activeSlides}
        curriculumId={curriculumId ?? null}
        subjectId={subjectId}
        gradeLevelId={gradeLevelId}
        initialTeacherGender={teacherGender ?? null}
        forceEnglishAssist={bilingualOn}
        tr={tr.bind(null, locale)}
        initialSlideIndex={0}
        isTeacherView={false}
        worksheetPresentation={false}
      />
      {canToggleBilingual ? (
        <div className="fixed bottom-3 left-3 z-[115] flex flex-col items-start gap-1 print:hidden">
          <button
            type="button"
            role="switch"
            aria-checked={bilingualOn}
            disabled={loadingBilingual}
            onClick={() => void handleToggleBilingual()}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur transition-colors disabled:opacity-60',
              bilingualOn
                ? 'border-emerald-400/70 bg-emerald-600/90 text-white hover:bg-emerald-500'
                : 'border-slate-500/70 bg-slate-900/90 text-slate-100 hover:bg-slate-800'
            )}
          >
            {loadingBilingual ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <Languages className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{loadingBilingual ? 'Đang bật Song ngữ...' : 'Song ngữ Việt Anh'}</span>
            <span
              aria-hidden="true"
              className={cn(
                'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors',
                bilingualOn ? 'bg-emerald-300' : 'bg-slate-600'
              )}
            >
              <span
                className={cn(
                  'inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform',
                  bilingualOn ? 'translate-x-3.5' : 'translate-x-0.5'
                )}
              />
            </span>
          </button>
          {bilingualError ? (
            <span className="rounded bg-rose-950/90 px-2 py-0.5 text-[11px] text-rose-200 shadow">
              {bilingualError}
            </span>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
