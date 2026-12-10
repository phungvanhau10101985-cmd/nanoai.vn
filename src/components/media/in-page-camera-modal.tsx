'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Loader2, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type Props = {
  open: boolean
  title: string
  hint: string
  captureLabel: string
  cancelLabel: string
  switchCameraLabel?: string
  fallbackNativeLabel?: string
  onCapture: (file: File) => void
  onFallbackNative?: () => void
  onClose: () => void
}

/**
 * Chụp ảnh trực tiếp trong trang bằng getUserMedia để học sinh không phải rời tab thi
 * (tránh kích hoạt visibilitychange / pagehide trên điện thoại).
 */
export function InPageCameraModal({
  open,
  title,
  hint,
  captureLabel,
  cancelLabel,
  switchCameraLabel = 'Đổi camera',
  fallbackNativeLabel = 'Dùng máy ảnh mặc định',
  onCapture,
  onFallbackNative,
  onClose,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [starting, setStarting] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [ready, setReady] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const stopStream = useCallback(() => {
    const stream = streamRef.current
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop()
        } catch {
          /* ignore */
        }
      }
      streamRef.current = null
    }
    const video = videoRef.current
    if (video) {
      try {
        video.srcObject = null
      } catch {
        /* ignore */
      }
    }
    setReady(false)
  }, [])

  useEffect(() => {
    if (!open) {
      stopStream()
      setErrorMsg(null)
      setStarting(false)
      setCapturing(false)
      return
    }
    let cancelled = false
    const startCamera = async () => {
      stopStream()
      setErrorMsg(null)
      setStarting(true)
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStarting(false)
        setErrorMsg('Trình duyệt không hỗ trợ mở camera trực tiếp trong trang.')
        return
      }
      const tryConstraints: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        },
        {
          video: { facingMode },
          audio: false,
        },
        {
          video: true,
          audio: false,
        },
      ]
      let acquired: MediaStream | null = null
      let lastErr: unknown = null
      for (const constraints of tryConstraints) {
        try {
          acquired = await navigator.mediaDevices.getUserMedia(constraints)
          break
        } catch (err) {
          lastErr = err
          const name = err instanceof DOMException ? err.name : ''
          if (name === 'NotAllowedError' || name === 'SecurityError') {
            break
          }
        }
      }
      if (cancelled) {
        if (acquired) {
          for (const t of acquired.getTracks()) {
            try { t.stop() } catch { /* ignore */ }
          }
        }
        return
      }
      if (!acquired) {
        setStarting(false)
        const name = lastErr instanceof DOMException ? lastErr.name : ''
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setErrorMsg('Chưa được cấp quyền máy ảnh. Hãy cho phép quyền camera hoặc dùng máy ảnh mặc định bên dưới.')
        } else {
          setErrorMsg('Không mở được máy ảnh trực tiếp trên thiết bị này. Bạn có thể dùng máy ảnh mặc định bên dưới.')
        }
        return
      }
      streamRef.current = acquired
      const video = videoRef.current
      if (video) {
        video.srcObject = acquired
        try {
          await video.play()
        } catch {
          /* autoplay may start via onLoadedMetadata */
        }
      }
      setStarting(false)
      setReady(true)
    }
    void startCamera()
    return () => {
      cancelled = true
      stopStream()
    }
  }, [open, facingMode, stopStream])

  const handleCapture = useCallback(() => {
    const video = videoRef.current
    if (!video || capturing) return
    const w = video.videoWidth || 0
    const h = video.videoHeight || 0
    if (w < 16 || h < 16) {
      setErrorMsg('Máy ảnh chưa sẵn sàng, vui lòng thử lại sau 1 giây.')
      return
    }
    setCapturing(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        setCapturing(false)
        setErrorMsg('Không tạo được ảnh từ máy ảnh.')
        return
      }
      ctx.drawImage(video, 0, 0, w, h)
      canvas.toBlob(
        (blob) => {
          setCapturing(false)
          if (!blob || blob.size <= 0) {
            setErrorMsg('Không lưu được ảnh vừa chụp. Vui lòng thử lại.')
            return
          }
          const file = new File([blob], `essay-camera-${Date.now()}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          })
          stopStream()
          onCapture(file)
        },
        'image/jpeg',
        0.9
      )
    } catch {
      setCapturing(false)
      setErrorMsg('Không chụp được ảnh. Vui lòng thử lại.')
    }
  }, [capturing, onCapture, stopStream])

  const handleFallback = useCallback(() => {
    stopStream()
    onClose()
    onFallbackNative?.()
  }, [onClose, onFallbackNative, stopStream])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          stopStream()
          onClose()
        }
      }}
    >
      <DialogContent className="max-w-lg w-[calc(100vw-1rem)] p-3 sm:p-5 gap-3">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Camera className="h-4 w-4 shrink-0" aria-hidden />
            {title}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            {hint}
          </DialogDescription>
        </DialogHeader>

        <div className="relative w-full aspect-[3/4] max-h-[60dvh] overflow-hidden rounded-lg bg-black flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={() => setReady(true)}
            className="h-full w-full object-cover"
          />
          {starting ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-white text-xs">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>Đang mở máy ảnh…</span>
            </div>
          ) : null}
          {errorMsg ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 p-4 text-center text-white text-xs leading-relaxed">
              <p>{errorMsg}</p>
              {onFallbackNative ? (
                <Button type="button" size="sm" variant="secondary" onClick={handleFallback}>
                  <Camera className="h-3.5 w-3.5 mr-1.5" />
                  {fallbackNativeLabel}
                </Button>
              ) : null}
            </div>
          ) : null}
          {ready && !errorMsg ? (
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              title={switchCameraLabel}
              aria-label={switchCameraLabel}
              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-black/75"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{switchCameraLabel}</span>
            </button>
          ) : null}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                stopStream()
                onClose()
              }}
            >
              <X className="h-4 w-4 mr-1" />
              {cancelLabel}
            </Button>
            {onFallbackNative && !errorMsg ? (
              <Button type="button" variant="ghost" size="sm" onClick={handleFallback} className="text-xs px-2">
                {fallbackNativeLabel}
              </Button>
            ) : null}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={!ready || starting || capturing || Boolean(errorMsg)}
            onClick={handleCapture}
          >
            {capturing ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Camera className="h-4 w-4 mr-1.5" />
            )}
            {captureLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
