'use client'

import { Fragment } from 'react'

type Token =
  | { kind: 'text'; value: string }
  | { kind: 'sub'; value: string }
  | { kind: 'sup'; value: string }

/**
 * Tách ký hiệu chỉ số dưới/trên phổ biến trong Toán/Lý/Hóa (vd: x_M, x_A, H_2O, CO_2, x^2, 10^{-3})
 * thành token để hiển thị đẹp bằng <sub>/<sup> mà không ảnh hưởng văn bản thường.
 */
export function tokenizeMathText(input: string): Token[] {
  if (!input) return []
  const re =
    /(?<![A-Za-z0-9])([A-Za-zΑ-Ωα-ω])_(?:\{([^}]{1,12})\}|(\d{1,3}|[A-Za-z]\d?))|([A-Za-z])_(\d{1,3})(?!\w)|([A-Za-z0-9)\]])\^(?:\{([^}]{1,12})\}|([+-]?\d{1,3}|[A-Za-z]))/g

  const tokens: Token[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = re.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: input.slice(lastIndex, match.index) })
    }
    if (match[1] !== undefined) {
      tokens.push({ kind: 'text', value: match[1] })
      tokens.push({ kind: 'sub', value: match[2] ?? match[3] ?? '' })
    } else if (match[4] !== undefined) {
      tokens.push({ kind: 'text', value: match[4] })
      tokens.push({ kind: 'sub', value: match[5] ?? '' })
    } else if (match[6] !== undefined) {
      tokens.push({ kind: 'text', value: match[6] })
      tokens.push({ kind: 'sup', value: match[7] ?? match[8] ?? '' })
    }
    lastIndex = re.lastIndex
  }

  if (lastIndex < input.length) {
    tokens.push({ kind: 'text', value: input.slice(lastIndex) })
  }

  return tokens
}

export function countMathTextChars(input: string): number {
  const tokens = tokenizeMathText(input)
  let total = 0
  for (const tok of tokens) total += tok.value.length
  return total
}

export function MathText({
  text,
  maxChars,
  showCursor = false,
}: {
  text: string
  maxChars?: number
  showCursor?: boolean
}) {
  const tokens = tokenizeMathText(text)
  let remaining = maxChars == null ? Number.POSITIVE_INFINITY : Math.max(0, maxChars)

  return (
    <>
      {tokens.map((tok, i) => {
        if (remaining <= 0) return null
        const slice = tok.value.slice(0, remaining)
        remaining -= slice.length
        if (!slice) return null
        if (tok.kind === 'sub') {
          return (
            <sub key={i} className="text-[0.76em] leading-none">
              {slice}
            </sub>
          )
        }
        if (tok.kind === 'sup') {
          return (
            <sup key={i} className="text-[0.76em] leading-none">
              {slice}
            </sup>
          )
        }
        return <Fragment key={i}>{slice}</Fragment>
      })}
      {showCursor ? (
        <span
          aria-hidden
          className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[2px] animate-pulse bg-sky-600 dark:bg-sky-400"
        />
      ) : null}
    </>
  )
}
