'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, KeyRound, Link2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { fillAnswerCardText } from '@/lib/lop/answer-card'
import { phoneOpenableUrl } from '@/app/tao-giao-trinh/lib/phone-remote-client'

export function RosterEntryLink({
  path,
  t,
  compact = false,
}: {
  path: string
  t: Dictionary['classes']
  compact?: boolean
}) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)
  const [href, setHref] = useState(path)
  useEffect(() => {
    let cancel = false
    void phoneOpenableUrl(path).then((url) => {
      if (!cancel) setHref(url)
    })
    return () => {
      cancel = true
    }
  }, [path])

  async function copy() {
    const url = await phoneOpenableUrl(path)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      if (compact) {
        toast({ description: `${t.entryLinkCopied}: ${url}` })
        window.setTimeout(() => setCopied(false), 2200)
      }
    } catch {
      setCopied(false)
    }
  }

  if (compact) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 px-2.5 text-xs"
        title={`${t.entryLinkTitle}: ${href}`}
        onClick={() => void copy()}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> : <Link2 className="h-3.5 w-3.5" aria-hidden />}
        <span>{copied ? t.entryLinkCopied : t.entryLinkCopy}</span>
      </Button>
    )
  }

  return (
    <div className="space-y-2 rounded-xl border border-border/70 bg-background/70 p-3">
      <p className="text-sm font-medium text-foreground">{t.entryLinkTitle}</p>
      <p className="text-sm text-muted-foreground">{t.entryLinkHint}</p>
      <p className="break-all font-mono text-xs text-foreground">{href}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
        {copied ? t.entryLinkCopied : t.entryLinkCopy}
      </Button>
    </div>
  )
}

export function RosterReissueButton({
  classId,
  studentCode,
  name,
  t,
  compact = false,
  onReissued,
}: {
  classId: string
  studentCode: string
  name: string
  t: Dictionary['classes']
  compact?: boolean
  onReissued?: (loginCode: string) => void
}) {
  const router = useRouter()
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function reissue() {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const res = await fetch(`/api/lop/${classId}/roster/login-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentCode }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || typeof data?.loginCode !== 'string') {
        if (compact) toast({ variant: 'destructive', description: t.entryReissueFailed })
        else setError(t.entryReissueFailed)
        return
      }
      const doneText = fillAnswerCardText(t.entryReissueDone, { code: data.loginCode, name })
      onReissued?.(data.loginCode)
      if (compact) {
        toast({ description: doneText })
      } else {
        setMessage(doneText)
      }
      router.refresh()
    } catch {
      if (compact) toast({ variant: 'destructive', description: t.entryReissueFailed })
      else setError(t.entryReissueFailed)
    } finally {
      setBusy(false)
    }
  }

  if (compact) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={t.entryReissue}
        className="h-7 gap-1 px-2 text-xs shrink-0"
        disabled={busy}
        onClick={() => void reissue()}
      >
        <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{busy ? '…' : 'Đổi MK'}</span>
      </Button>
    )
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" variant="outline" size="sm" className="h-8" disabled={busy} onClick={() => void reissue()}>
        {busy ? t.entryReissuing : t.entryReissue}
      </Button>
      {message ? <p className="max-w-xs text-right text-xs text-foreground">{message}</p> : null}
      {error ? <p className="max-w-xs text-right text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
