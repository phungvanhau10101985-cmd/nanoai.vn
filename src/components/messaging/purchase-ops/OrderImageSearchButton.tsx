'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'

type Props = {
  busy: boolean
  onImage: (file: File) => void
}

/**
 * Nút «Tìm bằng ảnh» cạnh ô tìm kiếm trang Quản lý đơn đặt và gửi.
 * Port 1:1 từ 188-com-vn/frontend/components/admin/OrderImageSearchButton.tsx.
 */
export default function OrderImageSearchButton({ busy, onImage }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const boxRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const accept = (file: File | undefined | null) => {
    if (!file || !file.type.startsWith('image/')) return
    setOpen(false)
    onImage(file)
  }

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-full items-center gap-1.5 rounded-lg bg-[#ea580c] px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#c2410c] disabled:opacity-60"
        title="Tìm đơn có sản phẩm giống ảnh (tải lên, kéo thả hoặc Ctrl+V dán ảnh)"
      >
        <Camera className="h-4 w-4" />
        <span>{busy ? 'Đang tìm…' : 'Tìm bằng ảnh'}</span>
      </button>

      {open ? (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            accept(e.dataTransfer.files?.[0])
          }}
          className={`absolute right-0 top-full z-40 mt-1.5 w-72 rounded-xl border-2 border-dashed p-4 text-center shadow-xl ${
            dragging ? 'border-[#ea580c] bg-orange-50' : 'border-gray-300 bg-white'
          }`}
        >
          <p className="text-xs font-semibold text-gray-800">Kéo ảnh vào đây hoặc chọn từ máy</p>
          <p className="mt-1 text-[11px] text-gray-500">Hoặc bấm vào ô tìm kiếm và dán ảnh (Ctrl+V)</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-3 rounded-lg bg-[#ea580c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c2410c]"
          >
            Chọn ảnh
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              accept(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
