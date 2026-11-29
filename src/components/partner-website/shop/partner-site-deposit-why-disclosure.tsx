'use client'

import { useId, useState } from 'react'
import type { WebLocale } from '@/lib/i18n/config'
import { getWhyDepositCopy } from '@/lib/partner-website/shop/why-deposit-copy'

type Props = {
  locale: WebLocale
  href: string
  mode: 'partial' | 'full'
}

function plain(text: string): string {
  return text.replace(/\*\*/g, '')
}

/** Accordion «Vì sao cần đặt cọc?» dưới QR, cùng vai trò 188 WhyDepositDisclosure. */
export function PartnerSiteDepositWhyDisclosure({ locale, href, mode }: Props) {
  const copy = getWhyDepositCopy(locale)
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const partialLine = mode === 'full' ? plain(copy.sectionPartialP2) : copy.sectionFeesP2

  return (
    <div className={open ? 'pw-shop-deposit-why-box is-open' : 'pw-shop-deposit-why-box'}>
      <button
        type="button"
        className="pw-shop-deposit-why-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() =>
          setOpen((value) => {
            const next = !value
            if (next && typeof window !== 'undefined') {
              const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag
              gtag?.('event', 'deposit_why_open', { inline: true })
            }
            return next
          })
        }
      >
        <span>{copy.askButton}</span>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      {open ? (
        <div id={panelId} className="pw-shop-deposit-why-panel">
          <p>{copy.sectionWarehouseP2}</p>
          <p>{copy.sectionFeesP1}</p>
          <p>{copy.sectionHoldP2}</p>
          <p>{partialLine}</p>
          <a href={href}>{copy.readFullPolicy}</a>
        </div>
      ) : null}
    </div>
  )
}
