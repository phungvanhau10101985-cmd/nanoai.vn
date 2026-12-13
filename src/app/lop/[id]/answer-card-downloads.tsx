'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { Download, FileText, QrCode } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { phoneOpenableUrl } from '@/app/tao-giao-trinh/lib/phone-remote-client'
import { fillAnswerCardText } from '@/lib/lop/answer-card'
import { downloadAnswerCardsDocx, downloadAnswerCardsPdf, type AnswerCardExportItem } from '@/lib/lop/answer-card-export'

/** Cùng link mã QR lớp: quét xong chọn Google hoặc mã định danh. */
async function printedClassJoinUrl(joinCode: string): Promise<string> {
  const code = joinCode.trim().toUpperCase()
  if (code.length < 4) return ''
  try {
    const url = await phoneOpenableUrl(`/lop/chon-vao?code=${encodeURIComponent(code)}`)
    return url.startsWith('https://') ? url : ''
  } catch {
    return ''
  }
}

type ExportContextValue = {
  className: string
  schoolName: string
  joinCode: string
  t: Dictionary['classes']
  exporting: string
  error: string
  selected: ReadonlySet<string>
  selectedCount: number
  toggle: (token: string) => void
  selectAll: (tokens: string[]) => void
  clearSelection: () => void
  run: (key: string, task: () => Promise<void>) => Promise<void>
}

const ExportContext = createContext<ExportContextValue | null>(null)

export function useAnswerCardExport() {
  const value = useContext(ExportContext)
  if (!value) throw new Error('Answer card export is outside its list')
  return value
}

function useExportContext() {
  return useAnswerCardExport()
}

export function AnswerCardExportProvider({
  className,
  schoolName = '',
  joinCode = '',
  t,
  children,
}: {
  className: string
  schoolName?: string
  joinCode?: string
  t: Dictionary['classes']
  children: ReactNode
}) {
  const [exporting, setExporting] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Set<string>>(() => new Set())

  function toggle(token: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(token)) next.delete(token)
      else next.add(token)
      return next
    })
  }

  function selectAll(tokens: string[]) {
    setSelected(new Set(tokens))
  }

  function clearSelection() {
    setSelected(new Set())
  }

  async function run(key: string, task: () => Promise<void>) {
    if (exporting) return
    setExporting(key)
    setError('')
    try {
      await task()
    } catch {
      setError(t.answerCardsExportFailed)
    } finally {
      setExporting('')
    }
  }

  return (
    <ExportContext.Provider
      value={{
        className,
        schoolName,
        joinCode,
        t,
        exporting,
        error,
        selected,
        selectedCount: selected.size,
        toggle,
        selectAll,
        clearSelection,
        run,
      }}
    >
      {children}
    </ExportContext.Provider>
  )
}

export function AnswerCardExportError() {
  const { error } = useExportContext()
  if (!error) return null
  return <p className="text-sm text-destructive">{error}</p>
}

function cardsToExport(cards: AnswerCardExportItem[], selected: ReadonlySet<string>) {
  const chosen = cards.filter((card) => selected.has(card.token))
  return chosen.length > 0 ? chosen : cards
}

export function AnswerCardExportHint() {
  const { t, selectedCount } = useExportContext()
  const text =
    selectedCount > 0
      ? fillAnswerCardText(t.answerCardsExportSelectedHint, { n: selectedCount })
      : t.answerCardsExportAllHint
  return <p className="text-sm text-muted-foreground">{text}</p>
}

export function AnswerCardSelectBox({ token, name }: { token: string; name: string }) {
  const { selected, toggle, exporting, t } = useExportContext()
  return (
    <Checkbox
      checked={selected.has(token)}
      disabled={exporting !== ''}
      onCheckedChange={() => toggle(token)}
      aria-label={fillAnswerCardText(t.answerCardsSelectStudent, { name })}
    />
  )
}

function placeLinesFor(className: string, schoolName: string, joinCode: string, t: Dictionary['classes']) {
  const code = joinCode.trim().toUpperCase()
  const classLine = [
    className.trim() ? `${t.answerCardClassLabel} ${className.trim()}` : '',
    code ? `${t.answerCardJoinCodeLabel} ${code}` : '',
  ].filter(Boolean).join(' · ')
  return [classLine, schoolName.trim() ? `${t.schoolLabel} ${schoolName.trim()}` : ''].filter(Boolean)
}

export function AnswerCardClassFileButtons({
  cards,
  compact = false,
}: {
  cards: AnswerCardExportItem[]
  compact?: boolean
}) {
  const { className, schoolName, joinCode, t, exporting, selected, selectedCount, run } = useExportContext()
  const disabled = cards.length === 0 || exporting !== ''
  const exportCards = () => cardsToExport(cards, selected)
  const places = placeLinesFor(className, schoolName, joinCode, t)
  const countSuffix = selectedCount > 0 ? ` (${selectedCount})` : ''
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size={compact ? 'sm' : 'default'}
        className={compact ? 'h-8 gap-1.5 px-2.5 text-xs' : undefined}
        disabled={disabled}
        onClick={() => void run('docx', async () => {
          const joinUrl = await printedClassJoinUrl(joinCode)
          await downloadAnswerCardsDocx(className, exportCards(), t.answerCardFoldHint, places, joinUrl)
        })}
      >
        {compact ? <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
        {exporting === 'docx'
          ? t.answerCardsExporting
          : compact
            ? `QR Word${countSuffix}`
            : t.answerCardsDownloadDocx}
      </Button>
      <Button
        type="button"
        variant={compact ? 'default' : 'default'}
        size={compact ? 'sm' : 'default'}
        className={compact ? 'h-8 gap-1.5 px-2.5 text-xs' : undefined}
        disabled={disabled}
        onClick={() => void run('pdf', async () => {
          const joinUrl = await printedClassJoinUrl(joinCode)
          await downloadAnswerCardsPdf(className, exportCards(), t.answerCardFoldHint, places, joinUrl)
        })}
      >
        {compact ? <Download className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
        {exporting === 'pdf'
          ? t.answerCardsExporting
          : compact
            ? `QR PDF${countSuffix}`
            : t.answerCardsDownloadPdf}
      </Button>
    </div>
  )
}

export function AnswerCardStudentButton({
  card,
  compact = false,
}: {
  card: AnswerCardExportItem
  compact?: boolean
}) {
  const { className, schoolName, joinCode, t, exporting, run } = useExportContext()
  const places = placeLinesFor(className, schoolName, joinCode, t)
  const key = `card-${card.cardNo}`
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      title={t.answerCardsOneQr}
      className={compact ? 'h-7 gap-1 px-2 text-xs shrink-0' : 'h-8 shrink-0'}
      disabled={exporting !== ''}
      onClick={() => void run(key, async () => {
        const joinUrl = await printedClassJoinUrl(joinCode)
        await downloadAnswerCardsPdf(className, [card], t.answerCardFoldHint, places, joinUrl)
      })}
    >
      <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>{exporting === key ? '…' : compact ? 'QR' : t.answerCardsOneQr}</span>
    </Button>
  )
}
