'use client'

import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { gradeLevelLabel } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import type { TeachClassOption } from '@/lib/db/class-taught-lessons-pg'

export function TeachClassDialog({
  open,
  loading,
  classes,
  locale,
  labels,
  onPick,
  onSkip,
  onDismiss,
}: {
  open: boolean
  loading: boolean
  classes: TeachClassOption[]
  locale: string
  labels: {
    title: string
    lead: string
    autoReviewNote?: string
    loading: string
    empty?: string
    skip: string
  }
  onPick: (classId: string) => void
  onSkip: () => void
  onDismiss?: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) (onDismiss ?? onSkip)() }}>
      <DialogContent className="z-[150] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{labels.lead}</p>
        {labels.autoReviewNote ? (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-300/80 bg-emerald-50/85 px-3 py-2.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-100">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
            <span>{labels.autoReviewNote}</span>
          </div>
        ) : null}
        {loading ? <p className="text-sm text-muted-foreground">{labels.loading}</p> : null}
        {!loading && classes.length === 0 && labels.empty ? (
          <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
            {labels.empty}
          </p>
        ) : null}
        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {classes.map((row) => (
            <Button
              key={row.classId}
              type="button"
              variant="outline"
              className="h-auto w-full justify-start px-3 py-2 text-left"
              onClick={() => onPick(row.classId)}
              disabled={loading}
            >
              <span className="block">
                <span className="block font-semibold">{row.className}</span>
                <span className="block text-xs text-muted-foreground">
                  {[gradeLevelLabel(row.gradeLevelId, locale), row.subjectLabel, row.schoolName].filter(Boolean).join(' · ')}
                </span>
              </span>
            </Button>
          ))}
        </div>
        <Button type="button" variant="ghost" className="w-full" onClick={onSkip} disabled={loading}>
          {labels.skip}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
