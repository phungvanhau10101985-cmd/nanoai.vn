'use client'

import { useCallback, useEffect, useState } from 'react'
import { Copy, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import { useStepUpOtp } from '@/components/auth/step-up-otp-provider'
import { isStepUpRequiredError } from '@/lib/auth/step-up-otp-shared'
import {
  getPartnerOrderExportStatus,
  revealPartnerOrderExportToken,
  rotatePartnerOrderExportToken,
  setPartnerOrderExportEnabled,
} from '@/app/dashboard/api-integration/order-export-actions'

type Status = {
  configured: boolean
  enabled: boolean
  tokenHint: string
  canReveal: boolean
  rotatedAt: string | null
  lastAccessAt: string | null
}

// Không import từ partner-order-export.ts (dùng node:crypto — không chạy trên trình duyệt).
function buildOrderExportUrl(origin: string, token: string): string {
  return `${origin}/api/shop-orders/export/${token}`
}

function fmt(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN')
}

/**
 * Cổng xuất đơn đã cọc: một link bí mật để hệ thống khác (vd 188.com.vn — Quản lý đơn đặt và gửi)
 * kéo đơn khách đã cọc. Hợp đồng: contracts/deposited-orders-export-v1.md
 */
export function PartnerOrderExportPortal({ partnerId, baseUrl }: { partnerId: string; baseUrl: string }) {
  const { toast } = useToast()
  const { runWithStepUp } = useStepUpOtp()
  const [status, setStatus] = useState<Status | null>(null)
  const [link, setLink] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const origin = (baseUrl || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '')

  const load = useCallback(async () => {
    if (!partnerId) return
    const res = await getPartnerOrderExportStatus(partnerId)
    if (!res.ok) return
    setStatus({
      configured: res.configured,
      enabled: res.enabled,
      tokenHint: res.tokenHint,
      canReveal: res.canReveal,
      rotatedAt: res.rotatedAt,
      lastAccessAt: res.lastAccessAt,
    })
  }, [partnerId])

  useEffect(() => {
    setLink(null)
    setStatus(null)
    void load()
  }, [load])

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast({ title: 'Đã sao chép link' })
    } catch {
      /* trình duyệt chặn clipboard */
    }
  }

  const runTokenAction = async (fn: () => Promise<{ ok: true; token: string } | { error: string }>) => {
    setBusy(true)
    try {
      const res = await runWithStepUp(fn)
      if ('error' in res) {
        if (!isStepUpRequiredError(res)) toast({ title: res.error, variant: 'destructive' })
        return
      }
      const url = buildOrderExportUrl(origin, res.token)
      setLink(url)
      await copy(url)
      await load()
    } finally {
      setBusy(false)
    }
  }

  const onRotate = () => {
    if (
      status?.configured &&
      !window.confirm('Tạo link mới? Link cũ ngừng hoạt động ngay — bên đang dùng link cũ phải dán link mới.')
    ) {
      return
    }
    void runTokenAction(() => rotatePartnerOrderExportToken(partnerId))
  }

  const onToggle = async (next: boolean) => {
    setBusy(true)
    try {
      const res = await setPartnerOrderExportEnabled(partnerId, next)
      if ('error' in res) toast({ title: res.error, variant: 'destructive' })
      await load()
    } finally {
      setBusy(false)
    }
  }

  if (!partnerId) return null

  return (
    <Card id="partner-order-export">
      <CardHeader className="px-4 py-3 pb-2">
        <CardTitle className="text-base">Cổng xuất đơn đã cọc / không cần cọc</CardTitle>
        <CardDescription>
          Một link bí mật trả về toàn bộ đơn khách <b>đã cọc</b> hoặc <b>sản phẩm không cần cọc</b> (thông tin
          khách, tiền cọc, sản phẩm, màu, size, link 1688/Taobao). Dán link này vào hệ thống nhận đơn, vd 188.com.vn → Quản lý đơn đặt và gửi → Kết nối
          nguồn đơn. Ai có link đều đọc được đơn của shop — chỉ đưa cho bên tin cậy.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-4">
        {status?.configured ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <Switch checked={status.enabled} disabled={busy} onCheckedChange={(v) => void onToggle(Boolean(v))} />
              <span>{status.enabled ? 'Đang mở' : 'Đang tắt'}</span>
            </label>
            <span className="text-muted-foreground">Link: …/{status.tokenHint}</span>
            <span className="text-muted-foreground">Lần gọi gần nhất: {fmt(status.lastAccessAt)}</span>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có link.</p>
        )}

        {link ? (
          <div className="flex gap-2">
            <Input readOnly value={link} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <Button type="button" variant="outline" size="icon" onClick={() => void copy(link)} aria-label="Sao chép link">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {status?.configured && status.canReveal && !link ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void runTokenAction(() => revealPartnerOrderExportToken(partnerId))}
            >
              Xem &amp; sao chép link
            </Button>
          ) : null}
          <Button type="button" variant={status?.configured ? 'outline' : 'default'} disabled={busy} onClick={onRotate}>
            <RefreshCw className="mr-1 h-4 w-4" />
            {status?.configured ? 'Tạo link mới' : 'Tạo link xuất đơn'}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Bên nhận gọi: <code>GET link?updated_since=…&amp;page=1&amp;limit=100</code> — đơn đã xác nhận cọc hoặc không cần
          cọc (và các đơn đó khi bị huỷ, để bên nhận huỷ theo).
        </p>
      </CardContent>
    </Card>
  )
}
