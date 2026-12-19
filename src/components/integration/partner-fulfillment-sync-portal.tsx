'use client'

import { useCallback, useEffect, useState } from 'react'
import { Link2, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import type { FulfillmentSyncStats } from '@/lib/messaging/partner-fulfillment-sync-core'
import {
  connectPartnerFulfillmentSyncSource,
  disconnectPartnerFulfillmentSyncSource,
  getPartnerFulfillmentSyncStatus,
  setPartnerFulfillmentSyncEnabled,
  syncPartnerFulfillmentNow,
} from '@/app/dashboard/api-integration/fulfillment-sync-actions'

type SyncStatusState = {
  configured: boolean
  enabled: boolean
  sourceName: string
  sourceUrlMasked: string
  lastSyncedAt: string | null
  lastOk: boolean | null
  lastError: string | null
  lastStats: FulfillmentSyncStats | null
  lastPushAt: string | null
  lastPushOk: boolean | null
  lastPushError: string | null
}

function fmt(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN')
}

function statsText(s: FulfillmentSyncStats | null): string {
  if (!s) return ''
  const parts = [`nhận ${s.received} đơn`]
  if (s.updated) parts.push(`${s.updated} cập nhật`)
  if (s.ems_imported) parts.push(`${s.ems_imported} vận đơn EMS`)
  if (s.notified) parts.push(`${s.notified} thông báo khách`)
  if (s.errors?.length) parts.push(`${s.errors.length} lỗi`)
  return parts.join(' · ')
}

/**
 * Cổng nhận đồng bộ đơn đã gửi & trạng thái xử lý từ kho/đối tác (vd 188.com.vn → shop NanoAI).
 * Hợp đồng: contracts/partner-fulfillment-sync-v1.md
 */
export function PartnerFulfillmentSyncPortal({ partnerId }: { partnerId: string }) {
  const { toast } = useToast()
  const [status, setStatus] = useState<SyncStatusState | null>(null)
  const [urlInput, setUrlInput] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!partnerId) return
    const res = await getPartnerFulfillmentSyncStatus(partnerId)
    if (!('ok' in res) || !res.ok) return
    setStatus({
      configured: res.configured,
      enabled: res.enabled,
      sourceName: res.sourceName,
      sourceUrlMasked: res.sourceUrlMasked,
      lastSyncedAt: res.lastSyncedAt,
      lastOk: res.lastOk,
      lastError: res.lastError,
      lastStats: res.lastStats,
      lastPushAt: res.lastPushAt,
      lastPushOk: res.lastPushOk,
      lastPushError: res.lastPushError,
    })
  }, [partnerId])

  useEffect(() => {
    setStatus(null)
    setUrlInput('')
    setNameInput('')
    void load()
  }, [load])

  const onConnect = async () => {
    if (!urlInput.trim()) return
    setBusy('connect')
    try {
      const res = await connectPartnerFulfillmentSyncSource(partnerId, {
        sourceUrl: urlInput.trim(),
        sourceName: nameInput.trim() || undefined,
      })
      if ('error' in res) {
        toast({ title: res.error, variant: 'destructive' })
        return
      }
      setUrlInput('')
      setNameInput('')
      await load()
      if (res.pullError) {
        toast({
          title: `Đã lưu cổng ${res.hubName} nhưng lần kéo đầu lỗi: ${res.pullError}`,
          variant: 'destructive',
        })
      } else {
        toast({
          title: `Đã kết nối cổng đơn đã gửi (${res.hubName})`,
          description: statsText(res.stats) || 'Đơn đã gửi sẽ tự cập nhật trạng thái và thông báo cho khách.',
        })
      }
    } finally {
      setBusy(null)
    }
  }

  const onSync = async (full: boolean) => {
    setBusy(full ? 'full' : 'sync')
    try {
      const res = await syncPartnerFulfillmentNow(partnerId, full)
      await load()
      if ('error' in res) {
        toast({ title: res.error, variant: 'destructive' })
      } else {
        toast({
          title: 'Đã đồng bộ đơn đã gửi & trạng thái xử lý',
          description: statsText(res.stats) || 'Không có thay đổi mới.',
        })
      }
    } finally {
      setBusy(null)
    }
  }

  const onToggle = async (next: boolean) => {
    setBusy('toggle')
    try {
      const res = await setPartnerFulfillmentSyncEnabled(partnerId, next)
      if ('error' in res) toast({ title: res.error, variant: 'destructive' })
      await load()
    } finally {
      setBusy(null)
    }
  }

  const onDisconnect = async () => {
    if (!window.confirm('Gỡ link cổng nhận đơn đã gửi? Các đơn và vận đơn đã đồng bộ vẫn giữ nguyên.')) return
    setBusy('delete')
    try {
      const res = await disconnectPartnerFulfillmentSyncSource(partnerId)
      if ('error' in res) toast({ title: res.error, variant: 'destructive' })
      else toast({ title: 'Đã gỡ kết nối cổng đơn đã gửi.' })
      await load()
    } finally {
      setBusy(null)
    }
  }

  if (!partnerId) return null

  return (
    <Card id="partner-fulfillment-sync">
      <CardHeader className="px-4 py-3 pb-2">
        <CardTitle className="text-base">Cổng nhận đơn đã gửi &amp; trạng thái xử lý (2 chiều)</CardTitle>
        <CardDescription>
          Dán link <b>Cổng API đơn đã gửi</b> từ kho đối tác (vd <b>188.com.vn → Quản lý đơn đặt và gửi → Kết nối nguồn
          đơn</b>). Khi kho bấm <b>Gửi hàng EMS</b> hoặc cập nhật đặt TQ / về kho / giao thành công / hoàn / huỷ, đơn
          của shop tự động import sang <b>Vận chuyển EMS</b>, chuyển trạng thái và <b>gửi thông báo cho khách hàng</b>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-4">
        <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://admin.188.com.vn/api/v1/orders/partner-fulfillment/export/fs_…"
            className="font-mono text-xs"
            autoComplete="off"
            spellCheck={false}
          />
          <div className="flex flex-wrap gap-2">
            <Input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Tên kho đối tác (mặc định: 188.com.vn)"
              className="min-w-0 flex-1 text-sm"
            />
            <Button
              type="button"
              disabled={!urlInput.trim() || Boolean(busy)}
              onClick={() => void onConnect()}
            >
              <Link2 className="mr-1 h-4 w-4" />
              {busy === 'connect' ? 'Đang kết nối…' : status?.configured ? 'Cập nhật & kéo ngay' : 'Kết nối & đồng bộ'}
            </Button>
          </div>
        </div>

        {status?.configured ? (
          <div className="space-y-2 rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2">
                  <Switch
                    checked={status.enabled}
                    disabled={Boolean(busy)}
                    onCheckedChange={(v) => void onToggle(Boolean(v))}
                  />
                  <span className="font-medium">
                    {status.sourceName} · {status.enabled ? 'Tự đồng bộ' : 'Tạm dừng'}
                  </span>
                </label>
                <span className="font-mono text-xs text-muted-foreground">{status.sourceUrlMasked}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  disabled={Boolean(busy)}
                  onClick={() => void onSync(false)}
                >
                  <RefreshCw className="mr-1 h-3.5 w-3.5" />
                  {busy === 'sync' ? 'Đang kéo…' : 'Đồng bộ ngay'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={Boolean(busy)}
                  onClick={() => void onSync(true)}
                >
                  {busy === 'full' ? 'Đang kéo hết…' : 'Kéo lại toàn bộ'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  disabled={Boolean(busy)}
                  onClick={() => void onDisconnect()}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Lần kéo định kỳ gần nhất: {fmt(status.lastSyncedAt)}
              {status.lastStats ? ` — ${statsText(status.lastStats)}` : ''}
            </p>
            {status.lastError ? (
              <p className="text-xs text-destructive">Lỗi kéo gần nhất: {status.lastError}</p>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Chưa dán link kéo định kỳ — lưu ý shop vẫn tự động nhận đồng bộ <b>đẩy tức thời</b> từ 188.com.vn qua
            link cổng xuất đơn phía trên ngay khi 188 bấm Gửi hàng EMS.
          </p>
        )}

        {status?.lastPushAt ? (
          <p className="text-xs text-muted-foreground">
            Nhận đẩy tức thời từ kho gần nhất: <b>{fmt(status.lastPushAt)}</b>
            {status.lastPushOk === true ? ' (Thành công)' : ''}
            {status.lastPushOk === false && status.lastPushError ? (
              <span className="text-destructive"> — Lỗi: {status.lastPushError}</span>
            ) : null}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
