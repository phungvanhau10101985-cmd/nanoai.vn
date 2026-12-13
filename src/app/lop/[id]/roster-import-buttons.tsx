'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileSpreadsheet, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { fillAnswerCardText } from '@/lib/lop/answer-card'
import type { RosterImportErrorCode } from '@/lib/lop/class-roster'

export function RosterImportButtons({
  classId,
  t,
  compact = false,
  onStatusChange,
}: {
  classId: string
  t: Dictionary['classes']
  compact?: boolean
  onStatusChange?: (status: { message: string; error: string }) => void
}) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function rowMessage(code: RosterImportErrorCode) {
    if (code === 'missing_code' || code === 'missing_code_column') return t.rosterCodeRequired
    if (code === 'bad_code') return t.rosterCodeInvalid
    if (code === 'missing_name') return t.rosterNameInvalid
    return t.rosterBirthInvalid
  }

  async function onFile(file: File) {
    setBusy(true)
    setMessage('')
    setError('')
    onStatusChange?.({ message: '', error: '' })
    try {
      const body = new FormData()
      body.set('file', file)
      const res = await fetch(`/api/lop/${classId}/roster/import`, { method: 'POST', body })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const nextError =
          data?.error === 'missing_code_column'
            ? t.rosterCodeRequired
            : typeof data?.error === 'string' && data.error !== 'file' && data.error !== 'save' && data.error !== 'forbidden'
              ? data.error
              : t.rosterImportFailed
        setError(nextError)
        const issues = Array.isArray(data?.errors) ? data.errors : []
        const nextMessage =
          issues.length > 0
            ? issues
                .map((item: { row?: number; code?: RosterImportErrorCode }) =>
                  fillAnswerCardText(t.rosterRowError, { row: item.row ?? '', message: rowMessage(item.code ?? 'bad_birth') })
                )
                .join('\n')
            : ''
        if (nextMessage) setMessage(nextMessage)
        onStatusChange?.({ message: nextMessage, error: nextError })
        return
      }
      const nextMessage = fillAnswerCardText(t.rosterImportDone, { updated: data?.updated ?? 0, inserted: data?.inserted ?? 0 })
      setMessage(nextMessage)
      const issues = Array.isArray(data?.errors) ? data.errors : []
      const nextError =
        issues.length > 0
          ? issues
              .map((item: { row?: number; code?: RosterImportErrorCode }) =>
                fillAnswerCardText(t.rosterRowError, { row: item.row ?? '', message: rowMessage(item.code ?? 'bad_birth') })
              )
              .join('\n')
          : ''
      if (nextError) setError(nextError)
      onStatusChange?.({ message: nextMessage, error: nextError })
      router.refresh()
    } catch {
      setError(t.rosterImportFailed)
      onStatusChange?.({ message: '', error: t.rosterImportFailed })
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-2.5 text-xs" title={t.rosterImportHint} asChild>
          <a href={`/api/lop/${classId}/roster/template`}>
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{t.rosterTemplate}</span>
          </a>
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-8 gap-1.5 px-2.5 text-xs"
          title={t.rosterImportHint}
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{busy ? t.rosterImporting : t.rosterImport}</span>
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void onFile(file)
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{t.rosterImportHint}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" asChild>
          <a href={`/api/lop/${classId}/roster/template`}>{t.rosterTemplate}</a>
        </Button>
        <Button type="button" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? t.rosterImporting : t.rosterImport}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void onFile(file)
          }}
        />
      </div>
      {message ? <p className="whitespace-pre-line text-sm text-foreground">{message}</p> : null}
      {error ? <p className="whitespace-pre-line text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
