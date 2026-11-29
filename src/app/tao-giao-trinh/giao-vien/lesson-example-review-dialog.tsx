'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import {
  CURRICULUM_MATH_TEACHER_OK,
  curriculumMarkdownForStudents,
  judgeCurriculumExercise,
  judgeKnowledgeBlock,
  listPresentationSlideReviews,
  replaceCurriculumExercise,
  type CurriculumExerciseReview,
  type CurriculumReviewSlide,
} from '@/app/tao-giao-trinh/lib/curriculum-math-check'
import { getSlideReviewStatsAction, recordSlideReviewAction } from '@/app/tao-giao-trinh/lesson-actions'
import type { SlideReviewStat } from '@/lib/db/slide-content-review-pg'

type Tr = (vi: string, en: string, zh: string, ja: string, ko: string) => string

type Props = {
  markdown: string
  slides?: CurriculumReviewSlide[]
  subjectId: string
  curriculumId?: string | null
  lessonNo?: number | null
  tr: Tr
  onCancel: () => void
  onEdit: (before: string, after: string, slideIndex: number) => void
  onPass: (nextMarkdown: string) => void
  /** Mở từ nút học sinh: slide giáo viên này đã xác nhận một lần thì vào thẳng. */
  skipIfAlreadyConfirmed?: boolean
}

function teacherSettledSlide(stat: SlideReviewStat | undefined) {
  if (!stat) return false
  if (stat.confirmedByMe || stat.proposalAuthorIsMe) return true
  return stat.myVote === 'agree' || stat.myVote === 'reject'
}

export function patchSlidesWithReviewedExercise<T extends {
  title: string
  content?: string
  teacherNotes?: string
  imageUrl?: string
  visualEmbed?: string
  visualCells?: unknown
  blocks?: Array<{ header?: string; content?: string }>
}>(slides: T[], before: string, after: string, slideIndex?: number): T[] {
  const oldStudent = curriculumMarkdownForStudents(before).replace(/\s+/g, ' ').trim()
  const nextStudent = curriculumMarkdownForStudents(after).trim()
  if (!nextStudent) return slides
  const needle = oldStudent.slice(0, 48)
  let found = false
  const next = slides.map((slide) => {
    let slideFound = false
    const blocks = (slide.blocks ?? []).map((block) => {
      const text = String(block.content || '').replace(/\s+/g, ' ')
      if (needle && text.includes(needle)) {
        found = true
        slideFound = true
        return { ...block, content: nextStudent }
      }
      return block
    })
    const raw = String(slide.content || '')
    const contentHit = Boolean(needle && raw.replace(/\s+/g, ' ').includes(needle))
    if (contentHit) {
      found = true
      slideFound = true
    }
    if (!slideFound) return slide
    return {
      ...slide,
      blocks: blocks.length > 0 ? blocks : [{ header: 'Ví dụ', content: nextStudent }],
      content: contentHit ? nextStudent : raw,
    }
  })
  if (found || slideIndex == null || slideIndex < 0 || slideIndex >= next.length) return next
  const current = next[slideIndex]
  const header = current?.blocks?.[0]?.header || 'Nội dung'
  const replaced = [...next]
  replaced[slideIndex] = {
    ...current,
    blocks: [{ header, content: nextStudent }],
    content: nextStudent,
  }
  return replaced
}

function shownSlideText(text: string): string {
  return curriculumMarkdownForStudents(text).trim() || text.trim()
}

export function LessonExampleReviewDialog({ markdown, slides, subjectId, curriculumId, lessonNo, tr, onCancel, onEdit, onPass, skipIfAlreadyConfirmed }: Props) {
  const initial = useMemo(
    () => listPresentationSlideReviews(slides, { subjectId }),
    [slides, subjectId]
  )
  const [items, setItems] = useState<CurriculumExerciseReview[]>(initial)
  const [source, setSource] = useState(markdown)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [stats, setStats] = useState<SlideReviewStat[]>([])
  const [pickedThisOpen, setPickedThisOpen] = useState<Set<number>>(() => new Set())
  const slideRefs = useRef<Array<HTMLElement | null>>([])
  const continuedRef = useRef(false)
  const total = items.length
  const slideTexts = items.map((row) => shownSlideText(row.text))

  useEffect(() => {
    if (!curriculumId || !lessonNo || slideTexts.length === 0) return
    let cancelled = false
    void getSlideReviewStatsAction({ curriculumId, lessonNo, slideTexts }).then((result) => {
      if (cancelled || !('stats' in result)) return
      setStats(result.stats)
    })
    return () => {
      cancelled = true
    }
    // Chỉ đọc một lần khi mở bảng. Lượt xác nhận sau cập nhật stats tại chỗ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curriculumId, lessonNo])

  useEffect(() => {
    if (stats.length === 0) return
    setItems((prev) =>
      prev.map((row, index) => {
        const stat = stats[index]
        if (!stat || editingIndex === index) return row
        if (stat.myVote === 'reject') {
          return { ...row, text: stat.sharedText || row.text }
        }
        if (stat.proposalAuthorIsMe || stat.myVote === 'agree') {
          return {
            text: stat.proposalText || stat.adoptedText || row.text,
            status: 'pass',
            message: 'seen',
          }
        }
        if (stat.adoptedText) return { ...row, text: stat.adoptedText }
        if (stat.confirmedByMe) return { ...row, status: 'pass', message: 'seen' }
        return row
      })
    )
  }, [stats, editingIndex])

  useEffect(() => {
    if (!skipIfAlreadyConfirmed || continuedRef.current || stats.length === 0 || stats.length < items.length) return
    if (!stats.slice(0, items.length).every((stat) => teacherSettledSlide(stat))) return
    continuedRef.current = true
    onPass(source)
  }, [skipIfAlreadyConfirmed, stats, items.length, onPass, source])

  const acceptEdit = (index: number, before: string, after: string, verdict: CurriculumExerciseReview) => {
    const nextSource = replaceCurriculumExercise(source, before, after)
    const nextItems = items.map((row, i) => (i === index ? { ...verdict, text: after.trim() } : row))
    setSource(nextSource)
    setItems(nextItems)
    setDraft(after.trim())
    setEditingIndex(verdict.status === 'pass' ? null : index)
    const changed = shownSlideText(before) !== shownSlideText(after)
    const nextTexts = nextItems.map((row) => shownSlideText(row.text))
    if (verdict.status === 'pass' && changed) onEdit(before, after, index)
    if (changed) void remember(index, 'edit', shownSlideText(after), nextTexts)
    else if (verdict.status === 'pass') void remember(index, 'confirm', shownSlideText(after), nextTexts)
  }

  const remember = (index: number, action: 'confirm' | 'edit' | 'agree' | 'reject', slideText: string, texts: string[]) => {
    if (!curriculumId || !lessonNo) return
    void recordSlideReviewAction({
      curriculumId,
      lessonNo,
      slideIndex: index,
      slideText,
      action,
      slideTexts: texts,
    }).then((result) => {
      if ('stats' in result) setStats(result.stats)
    })
  }

  const chooseVersion = (index: number, choice: 'agree' | 'reject') => {
    const stat = stats[index]
    const item = items[index]
    const edited = String(stat?.proposalText || '').trim()
    if (!item || !edited) return
    const original = String(stat?.sharedText || '').trim() || shownSlideText(item.text)
    const next = choice === 'agree' ? edited : original
    const before = shownSlideText(item.text)
    const nextItems = items.map((row, i) => (i === index ? { ...row, text: next, status: 'pass' as const, message: 'seen' } : row))
    setItems(nextItems)
    if (before && next && before !== next) {
      setSource((prev) => replaceCurriculumExercise(prev, before, next))
      onEdit(before, next, index)
    }
    remember(index, choice, edited, nextItems.map((row) => shownSlideText(row.text)))
    setPickedThisOpen((prev) => new Set(prev).add(index))
  }

  const pickAuthorVersion = (index: number, choice: 'edit' | 'original') => {
    const stat = stats[index]
    const item = items[index]
    if (!item || !stat?.proposalText) return
    const next = choice === 'edit'
      ? stat.proposalText.trim()
      : (String(stat.sharedText || '').trim() || shownSlideText(item.text))
    const before = shownSlideText(item.text)
    const nextItems = items.map((row, i) => (i === index ? { ...row, text: next, status: 'pass' as const, message: 'seen' } : row))
    setItems(nextItems)
    if (before && next && before !== shownSlideText(next)) {
      setSource((prev) => replaceCurriculumExercise(prev, before, next))
      onEdit(before, next, index)
    }
    setPickedThisOpen((prev) => new Set(prev).add(index))
  }

  const scrollToNextSlide = (index: number) => {
    const next = slideRefs.current[index + 1]
    if (!next) return
    window.requestAnimationFrame(() => {
      next.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const confirmSlide = (index: number, withTeacherOk: boolean) => {
    const item = items[index]
    if (!item) return
    const shown = curriculumMarkdownForStudents(item.text).trim() || item.text
    const body = withTeacherOk && !shown.includes(CURRICULUM_MATH_TEACHER_OK)
      ? `${shown.trim()}\n${CURRICULUM_MATH_TEACHER_OK}`
      : shown
    const verdict = judgeKnowledgeBlock(body, { subjectId })
    const exercise = judgeCurriculumExercise(body, { subjectId })
    const next = exercise.status === 'wrong' ? exercise : verdict.status === 'wrong' ? verdict : exercise.status === 'pass' && verdict.status === 'unverified' ? verdict : exercise
    if (next.status === 'pass') {
      next.message = 'seen'
      scrollToNextSlide(index)
    }
    acceptEdit(index, item.text, next.text || body, next)
  }

  const saveTeacherEdit = (index: number) => {
    const item = items[index]
    const after = draft.trim()
    if (!item || after.length < 1) return
    const nextSource = replaceCurriculumExercise(source, item.text, after)
    const nextItems = items.map((row, i) =>
      i === index ? { text: after, status: 'pass' as const, message: 'seen' } : row
    )
    setSource(nextSource)
    setItems(nextItems)
    setEditingIndex(null)
    const changed = shownSlideText(item.text) !== shownSlideText(after)
    if (changed) onEdit(item.text, after, index)
    const nextTexts = nextItems.map((row) => shownSlideText(row.text))
    void remember(index, changed ? 'edit' : 'confirm', shownSlideText(after), nextTexts)
    setPickedThisOpen((prev) => new Set(prev).add(index))
  }

  const confirmRead = (index: number) => {
    const item = items[index]
    if (!item || item.status !== 'pass') return
    const nextItems = items.map((row, i) => (i === index ? { ...row, status: 'pass' as const, message: 'seen' } : row))
    setItems(nextItems)
    remember(index, 'confirm', shownSlideText(item.text), nextItems.map((row) => shownSlideText(row.text)))
    scrollToNextSlide(index)
  }

  if (total === 0) return null
  const seenCount = items.filter((row, index) => {
    const stat = stats[index]
    if (stat?.warn && stat.proposalText && !teacherSettledSlide(stat)) return pickedThisOpen.has(index)
    return (row.status === 'pass' && row.message === 'seen') || teacherSettledSlide(stat)
  }).length
  const ready = seenCount === total

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-3 md:p-4">
      <div className="flex h-[min(92vh,920px)] w-full max-w-3xl flex-col rounded-xl border border-slate-600 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-700 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-amber-300">
              {tr('Duyệt slide', 'Review slides', '核对幻灯片', 'スライドを確認', '슬라이드 확인')}
            </p>
            <p className="text-xs text-slate-400">
              {tr(
                `${total} slide. Mỗi giáo viên chỉ xác nhận mỗi slide một lần. Đã xác nhận đúng thì lần sau không hỏi lại.`,
                `${total} slides. Each teacher confirms each slide once. A slide already marked correct is not asked again.`,
                `共 ${total} 张。每位教师每张幻灯片只确认一次。已确认正确的下次不再询问。`,
                `${total}枚。各教師は各スライドを1回だけ確認します。正しいと確認済みなら次回は聞きません。`,
                `슬라이드 ${total}장. 교사마다 슬라이드당 한 번만 확인합니다. 맞다고 확인한 슬라이드는 다시 묻지 않습니다.`
              )}
            </p>
          </div>
          <button type="button" onClick={onCancel} className="rounded-md px-2 py-1 text-sm text-slate-300 hover:bg-slate-800">
            {tr('Đóng', 'Close', '关闭', '閉じる', '닫기')}
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain px-4 py-3">
          {items.map((item, index) => {
            const title = String(slides?.[index]?.title || '').trim() || tr('Slide', 'Slide', '幻灯片', 'スライド', '슬라이드')
            const shown = curriculumMarkdownForStudents(item.text).trim() || item.text
            const editing = editingIndex === index
            const passed = item.status === 'pass'
            const seen = passed && item.message === 'seen'
            const stat = stats[index] ?? {
              confirmCount: 0,
              rejectCount: 0,
              editCount: 0,
              warn: false,
              proposalText: null,
              sharedText: null,
              adoptedText: null,
              proposalAuthorIsMe: false,
              myVote: null,
              confirmedByMe: false,
            }
            const alreadyMine = seen || teacherSettledSlide(stat)
            const mustPickVersion = Boolean(stat.warn && stat.proposalText) && !teacherSettledSlide(stat)
            const pickedNow = pickedThisOpen.has(index)
            return (
              <article
                key={`${index}-${title}`}
                ref={(node) => {
                  slideRefs.current[index] = node
                }}
                className="rounded-lg border border-slate-700 bg-slate-950/70 scroll-mt-3"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-3 py-2">
                  <p className="text-sm font-medium text-amber-200">
                    {index + 1}/{total}. {title}
                  </p>
                  {alreadyMine ? (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-300">
                      <Check className="h-4 w-4" aria-hidden />
                      {tr('Đã xem', 'Seen', '已看', '確認済', '확인함')}
                    </span>
                  ) : passed ? (
                    <span className="shrink-0 text-xs text-slate-400">{tr('Chưa xác nhận', 'Not confirmed', '未确认', '未確認', '미확인')}</span>
                  ) : (
                    <span className={`shrink-0 text-xs font-medium ${item.status === 'wrong' ? 'text-rose-300' : 'text-amber-200'}`}>
                      {item.status === 'wrong'
                        ? tr('Sai, cần sửa', 'Wrong, needs a fix', '错误，需要修改', '誤り。修正が必要', '틀림. 수정 필요')
                        : tr('Chưa kiểm được', 'Not checked yet', '尚未验算', 'まだ検算できない', '아직 검산 불가')}
                    </span>
                  )}
                </div>
                {editing ? (
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    className="min-h-36 w-full border-0 bg-transparent p-3 text-sm leading-relaxed text-slate-100 outline-none"
                    spellCheck={false}
                  />
                ) : stat.warn && stat.proposalText ? (
                  <div className="space-y-3 px-3 py-3">
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                        {stat.proposalAuthorIsMe || stat.myVote === 'agree'
                          ? tr('Đang dùng bản sửa', 'Using the edit', '正在使用修改版', '修正版を使用中', '수정본 사용 중')
                          : tr('Đang dùng bản gốc', 'Using the original', '正在使用原版', '元の版を使用中', '원본 사용 중')}
                      </p>
                      <pre className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
                        {stat.proposalAuthorIsMe || stat.myVote === 'agree' ? stat.proposalText : (stat.sharedText || shown)}
                      </pre>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {stat.proposalAuthorIsMe || stat.myVote === 'agree'
                          ? tr('Bản gốc để đối chiếu', 'Original, for comparison', '原版，供对照', '照合用の元の版', '비교용 원본')
                          : tr('Bản sửa để đối chiếu', 'Edit, for comparison', '修改版，供对照', '照合用の修正版', '비교용 수정본')}
                      </p>
                      <pre className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                        {stat.proposalAuthorIsMe || stat.myVote === 'agree' ? (stat.sharedText || shown) : stat.proposalText}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap px-3 py-3 text-sm leading-relaxed text-slate-200">{shown}</pre>
                )}
                {!passed && item.message ? (
                  <p className="px-3 pb-2 text-xs text-amber-200/90">{item.message}</p>
                ) : null}
                {stat.warn && stat.proposalAuthorIsMe ? (
                  <p className="mx-3 mb-2 rounded-md border border-violet-400/50 bg-violet-500/15 px-3 py-2 text-sm text-violet-100">
                    {tr(
                      'Bạn đang dùng bản vừa sửa. Người sau xem được cả bản gốc và bản sửa. 7 lần đúng liên tiếp thì thay bản gốc bằng bản sửa. 7 lần sai liên tiếp thì giữ gốc và bỏ bản sửa. Một phiếu khác phía thì chuỗi đó đếm lại.',
                      'You are using your edit. Later teachers can read both versions. 7 correct votes in a row replace the original with the edit. 7 wrong votes in a row keep the original and drop the edit. An opposite vote restarts that streak.',
                      '你正在使用刚改的版本。后面的人可以同时看原版和修改版。连续 7 次判对则用修改版替换原版。连续 7 次判错则保留原版并丢掉修改。出现相反的一票，该连续计数重新开始。',
                      '自分の修正版を使用中です。後の人は元の版と修正版の両方を読めます。正しい票が7回続くと修正版が原本になります。誤りの票が7回続くと原本を残し修正版を捨てます。反対の票が入るとその連続は数え直します。',
                      '방금 수정한 버전을 사용 중입니다. 다음 사람은 원본과 수정본을 함께 볼 수 있습니다. 맞음이 7번 연속이면 수정본이 원본이 됩니다. 틀림이 7번 연속이면 원본을 유지하고 수정본을 버립니다. 반대 표가 나오면 그 연속은 다시 셉니다.'
                    )}
                  </p>
                ) : null}
                {stat.warn && stat.proposalText && !stat.proposalAuthorIsMe ? (
                  <div className="mx-3 mb-2 rounded-md border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-sm text-amber-100">
                    <p>
                      {tr(
                        'Đọc cả bản gốc và bản sửa. Đồng ý thì bạn dùng ngay bản sửa. Không đồng ý thì bạn vẫn dùng bản gốc. 7 lần đúng liên tiếp thì thay gốc. 7 lần sai liên tiếp thì giữ gốc và bỏ bản sửa.',
                        'Read both the original and the edit. Agree to use the edit now. Disagree to keep the original. 7 correct votes in a row replace the original. 7 wrong votes in a row keep the original and drop the edit.',
                        '请同时看原版和修改版。同意就立即使用修改版。不同意则继续用原版。连续 7 次判对则替换原版。连续 7 次判错则保留原版并丢掉修改。',
                        '元の版と修正版の両方を読んでください。同意すると修正版をすぐ使います。反対すると元の版のままです。正しい票が7回続くと原本を置き換えます。誤りの票が7回続くと原本を残し修正版を捨てます。',
                        '원본과 수정본을 함께 읽으세요. 동의하면 수정본을 바로 씁니다. 반대하면 원본을 유지합니다. 맞음이 7번 연속이면 원본을 바꿉니다. 틀림이 7번 연속이면 원본을 유지하고 수정본을 버립니다.'
                      )}
                    </p>
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-3 py-2">
                  <p className="text-xs text-slate-300">
                    {tr(
                      `${stat.confirmCount}/7 đúng liên tiếp · ${stat.rejectCount}/7 sai liên tiếp`,
                      `${stat.confirmCount}/7 correct in a row · ${stat.rejectCount}/7 wrong in a row`,
                      `连续判对 ${stat.confirmCount}/7 · 连续判错 ${stat.rejectCount}/7`,
                      `連続で正しい ${stat.confirmCount}/7 · 連続で誤り ${stat.rejectCount}/7`,
                      `연속 맞음 ${stat.confirmCount}/7 · 연속 틀림 ${stat.rejectCount}/7`
                    )}
                    {' · '}
                    {tr(
                      `Sửa ${stat.editCount} lần`,
                      `Edited ${stat.editCount} times`,
                      `修改 ${stat.editCount} 次`,
                      `修正 ${stat.editCount} 回`,
                      `수정 ${stat.editCount}회`
                    )}
                  </p>
                  <div className="flex flex-wrap justify-end gap-2">
                  {mustPickVersion && !editing ? (
                    pickedNow ? (
                      <button
                        type="button"
                        disabled
                        className="cursor-default rounded-md bg-emerald-800 px-3 py-1.5 text-sm font-medium text-emerald-50"
                      >
                        {tr('Đã chọn bản dùng', 'Version chosen', '已选使用版本', '使う版を選択済', '사용할 버전 선택함')}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => (stat.proposalAuthorIsMe ? pickAuthorVersion(index, 'edit') : chooseVersion(index, 'agree'))}
                          className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-600"
                        >
                          {tr('Dùng bản sửa', 'Use the edit', '使用修改版', '修正版を使う', '수정본 사용')}
                        </button>
                        <button
                          type="button"
                          onClick={() => (stat.proposalAuthorIsMe ? pickAuthorVersion(index, 'original') : chooseVersion(index, 'reject'))}
                          className="rounded-md border border-slate-500 px-3 py-1.5 text-sm text-slate-100 hover:bg-slate-800"
                        >
                          {tr('Dùng bản gốc', 'Use the original', '使用原版', '元の版を使う', '원본 사용')}
                        </button>
                      </>
                    )
                  ) : null}
                  {alreadyMine && !editing && !mustPickVersion ? (
                    <button
                      type="button"
                      disabled
                      className="cursor-default rounded-md bg-emerald-800 px-3 py-1.5 text-sm font-medium text-emerald-50"
                    >
                      {tr('Đã xác nhận', 'Confirmed', '已确认', '確認済', '확인함')}
                    </button>
                  ) : null}
                  {editing ? (
                    <button
                      type="button"
                      onClick={() => saveTeacherEdit(index)}
                      className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500"
                    >
                      {tr('Dùng bản này', 'Use this version', '使用此版本', 'この版を使う', '이 버전 사용')}
                    </button>
                  ) : !mustPickVersion && passed && !seen && !stat.confirmedByMe ? (
                    <button
                      type="button"
                      onClick={() => confirmRead(index)}
                      className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500"
                    >
                      {tr('Nội dung đúng', 'Content is correct', '内容正确', '内容は正しい', '내용이 맞음')}
                    </button>
                  ) : !mustPickVersion && !passed && !stat.confirmedByMe ? (
                    <>
                      {item.status === 'unverified' ? (
                        <button
                          type="button"
                          onClick={() => confirmSlide(index, true)}
                          className="rounded-md border border-amber-500/70 px-3 py-1.5 text-sm text-amber-100 hover:bg-amber-500/10"
                        >
                          {tr('Xác nhận nội dung này đúng', 'Confirm this content', '确认这段内容正确', 'この内容は正しい', '이 내용이 맞음')}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(shown)
                          setEditingIndex(index)
                        }}
                        className="rounded-md border border-slate-500 px-3 py-1.5 text-sm text-slate-100 hover:bg-slate-800"
                      >
                        {tr('Sửa', 'Edit', '修改', '修正', '수정')}
                      </button>
                    </>
                  ) : null}
                  {passed && !editing ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(shown)
                        setEditingIndex(index)
                      }}
                      className="rounded-md border border-slate-500 px-3 py-1.5 text-sm text-slate-100 hover:bg-slate-800"
                    >
                      {tr('Sửa', 'Edit', '修改', '修正', '수정')}
                    </button>
                  ) : null}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-700 px-4 py-3">
          <p className="text-xs text-slate-400">
            {ready
              ? tr('Đã duyệt hết slide.', 'Every slide is checked.', '幻灯片已全部核对。', '全スライドを確認しました。', '모든 슬라이드를 확인했습니다.')
              : tr(
                  `Còn ${total - seenCount} slide chưa xác nhận.`,
                  `${total - seenCount} slides are not confirmed yet.`,
                  `还有 ${total - seenCount} 张未确认。`,
                  `未確認が ${total - seenCount} 枚あります。`,
                  `아직 확인하지 않은 슬라이드 ${total - seenCount}장.`
                )}
          </p>
          <button
            type="button"
            disabled={!ready}
            onClick={() => onPass(source)}
            className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {tr('Mở giao diện học sinh', 'Open student view', '打开学生界面', '生徒画面を開く', '학생 화면 열기')}
          </button>
        </div>
      </div>
    </div>
  )
}
