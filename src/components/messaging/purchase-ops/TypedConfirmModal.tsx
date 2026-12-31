'use client'

import { useEffect, useState } from 'react'

type Props = {
  open: boolean
  title: string
  description: string
  confirmWord?: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export default function TypedConfirmModal({
  open,
  title,
  description,
  confirmWord = 'OK',
  confirmLabel = 'Xác nhận',
  onConfirm,
  onCancel,
}: Props) {
  const [text, setText] = useState('')

  useEffect(() => {
    if (open) setText('')
  }, [open])

  if (!open) return null
  const ready = text.trim().toUpperCase() === confirmWord.toUpperCase()

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>
        <p className="mt-2 whitespace-pre-line text-sm text-gray-600">{description}</p>
        <div className="mt-4">
          <label className="block text-xs font-medium text-gray-700">
            Nhập <span className="font-mono font-bold text-[#ea580c]">{confirmWord}</span> để xác nhận:
          </label>
          <input
            autoFocus
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && ready) onConfirm()
              if (e.key === 'Escape') onCancel()
            }}
            placeholder={confirmWord}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-[#ea580c] focus:outline-none focus:ring-1 focus:ring-[#ea580c]"
          />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-gray-300 px-3.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={onConfirm}
            className="rounded-lg bg-[#ea580c] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#c2410c] disabled:opacity-40"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
