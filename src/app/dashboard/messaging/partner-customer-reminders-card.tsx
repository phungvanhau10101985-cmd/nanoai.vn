'use client'

import { useEffect, useState, useTransition } from 'react'
import {
  getPartnerCustomerReminderSettingsAction,
  previewPartnerCustomerRemindersAction,
  savePartnerCustomerReminderSettingsAction,
} from './email-actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import type { Dictionary } from '@/lib/i18n/dictionaries'

export function PartnerCustomerRemindersCard({
  partnerId,
  t,
}: {
  partnerId: string
  t: Dictionary['partnerMessagingEmail']
}) {
  const { toast } = useToast()
  const [pending, startTransition] = useTransition()
  const [loaded, setLoaded] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [percent, setPercent] = useState(10)
  const [maxAmount, setMaxAmount] = useState(150_000)
  const [preview, setPreview] = useState('')

  useEffect(() => {
    if (!partnerId) return
    let active = true
    void getPartnerCustomerReminderSettingsAction(partnerId).then((res) => {
      if (!active || !('settings' in res) || !res.settings) return
      setEnabled(res.settings.enabled)
      setPercent(res.settings.depositOfferPercent)
      setMaxAmount(res.settings.depositOfferMaxAmount)
      setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [partnerId])

  function save() {
    startTransition(async () => {
      const res = await savePartnerCustomerReminderSettingsAction({
        partnerId,
        enabled,
        depositOfferPercent: percent,
        depositOfferMaxAmount: maxAmount,
      })
      if ('error' in res) toast({ variant: 'destructive', title: t.errorGeneric })
      else toast({ title: t.saved })
    })
  }

  function showPreview() {
    startTransition(async () => {
      const res = await previewPartnerCustomerRemindersAction(partnerId)
      if ('error' in res) {
        toast({ variant: 'destructive', title: t.errorGeneric })
        return
      }
      setPreview(
        t.reminderPreviewResult
          .replace('{cart}', String(res.cart))
          .replace('{deposit}', String(res.deposit))
          .replace('{backlog}', String(res.backlog))
      )
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.reminderTitle}</CardTitle>
        <CardDescription>{t.reminderHint}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            disabled={!loaded}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          {t.reminderEnabled}
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="reminder-percent">{t.reminderPercent}</Label>
            <Input
              id="reminder-percent"
              type="number"
              min={0}
              max={15}
              value={percent}
              onChange={(e) => setPercent(Number(e.target.value))}
            />
          </div>
          <div>
            <Label htmlFor="reminder-max">{t.reminderMax}</Label>
            <Input
              id="reminder-max"
              type="number"
              min={0}
              step={10_000}
              value={maxAmount}
              onChange={(e) => setMaxAmount(Number(e.target.value))}
            />
          </div>
        </div>
        {preview ? <p className="text-sm">{preview}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={save} disabled={pending || !loaded}>
            {t.reminderSave}
          </Button>
          <Button size="sm" variant="outline" onClick={showPreview} disabled={pending || !loaded}>
            {t.reminderPreview}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
